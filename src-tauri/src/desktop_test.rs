//! What lets tests/desktop control the app. Nothing of it is in a release build.

#[cfg(not(debug_assertions))]
compile_error!("the feature desktop-test lets other programs control the app: never release it");

use std::path::PathBuf;

use tauri::{Builder, Wry};

/// The test can't drive the system's dialog, so the choice comes from the file this variable names.
pub fn choice() -> Option<Result<Option<PathBuf>, String>> {
    let answer = std::env::var_os("QVE_TEST_CHOICE")?;
    let path = std::fs::read_to_string(answer).map_err(|e| e.to_string());
    Some(path.map(|path| (!path.is_empty()).then(|| path.into())))
}

/// Folders for the app's data and its settings, in place of the usual ones. Windows and macOS
/// have no variables for these.
pub fn folders() -> Option<(PathBuf, PathBuf)> {
    let folder = PathBuf::from(std::env::var_os("QVE_TEST_FOLDER")?);
    Some((folder.join("data"), folder.join("config")))
}

/// Lets the page be reloaded and left after all, so that the test can see that its attempts at it work.
pub fn may_navigate() -> bool {
    std::env::var_os("QVE_TEST_MAY_NAVIGATE").is_some()
}

/// Opens the port through which Edge's driver controls WebView2, for every window. WebView2 has a variable for
/// this, but an app that runs as administrator, as on GitHub, ignores it.
pub fn with_browser_arguments(mut context: tauri::Context) -> tauri::Context {
    if let Ok(arguments) = std::env::var("QVE_TEST_BROWSER_ARGUMENTS") {
        // The first is what every window has without this.
        let usual = "--disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection";
        for window in &mut context.config_mut().app.windows {
            window.additional_browser_args = Some(format!("{usual} {arguments}"));
        }
    }
    context
}

/// Linux and Windows have drivers of their own, which tests/desktop/driver.mjs starts.
#[cfg(not(target_os = "macos"))]
pub fn attach(builder: Builder<Wry>) -> Builder<Wry> {
    builder
}

/// macOS has none. The plugin answers the same requests, once TAURI_WEBDRIVER_PORT names a port.
/// But its keys are only events for the page, which move no caret, so the real ones come from here.
#[cfg(target_os = "macos")]
pub fn attach(builder: Builder<Wry>) -> Builder<Wry> {
    builder
        .plugin(tauri_plugin_wdio_webdriver::init())
        .plugin(macos::input())
}

#[cfg(target_os = "macos")]
mod macos {
    use objc2::rc::Retained;
    use objc2::runtime::AnyObject;
    use objc2::{MainThreadMarker, msg_send};
    use objc2_app_kit::{
        NSApplication, NSEvent, NSEventModifierFlags, NSEventType, NSMenu, NSWindow,
    };
    use objc2_core_graphics::{CGEvent, CGEventFlags};
    use objc2_foundation::{
        NSAppleEventDescriptor, NSAppleEventSendOptions, NSPoint, NSProcessInfo, NSString, NSURL,
    };
    use serde_json::Value;
    use tauri::plugin::{Builder, TauriPlugin};
    use tauri::{AppHandle, Manager, WebviewWindow, Wry};

    /// Reads one action from each line of standard input, as JSON:
    /// `{"window": label, "close": true}`, `{"window": label, "key": {"characters", "code", "flags"}}`,
    /// `{"window": label, "choose": [menu, item]}`, or `{"open": [paths]}`, as Finder does.
    pub fn input() -> TauriPlugin<Wry> {
        Builder::new("desktop-test-input")
            .setup(|app, _| {
                let app = app.clone();
                std::thread::spawn(move || {
                    for line in std::io::stdin().lines().map_while(Result::ok) {
                        act(&app, serde_json::from_str(&line).expect("an action"));
                    }
                });
                Ok(())
            })
            .on_webview_ready(|webview| {
                // WebKit pauses a page that nobody can see, such as one behind another window or a locked
                // screen, and the test has to pass there too.
                webview
                    .with_webview(|page| {
                        let page = page.inner().cast::<AnyObject>();
                        // SAFETY: Tauri gives a valid WKWebView, on the main thread. The first method is private
                        // to WebKit. The others make it look again at whether the page can be seen.
                        unsafe {
                            let _: () = msg_send![page, _setWindowOcclusionDetectionEnabled: false];
                            let _: () = msg_send![page, setHidden: true];
                            let _: () = msg_send![page, setHidden: false];
                            // Hiding took the keyboard from it.
                            let window: *mut AnyObject = msg_send![page, window];
                            let _: bool = msg_send![window, makeFirstResponder: page];
                        }
                    })
                    .expect("the web view");
            })
            .build()
    }

    fn act(app: &AppHandle, action: Value) {
        if let Some(paths) = action["open"].as_array() {
            return open(&paths.iter().filter_map(Value::as_str).collect::<Vec<_>>());
        }
        let label = action["window"].as_str().expect("a window");
        let Some(window) = app.get_webview_window(label) else {
            eprintln!("no window {label} for {action}");
            return;
        };
        app.run_on_main_thread(move || perform(&window, &action))
            .expect("the main thread");
    }

    fn perform(window: &WebviewWindow, action: &Value) {
        let main = MainThreadMarker::new().expect("the main thread");
        // SAFETY: Tauri gives a valid NSWindow, which lives as long as `window`, and this is the main thread.
        let window = unsafe { &*window.ns_window().expect("a window").cast::<NSWindow>() };
        if action["close"] == true {
            return window.performClose(None);
        }
        if let Some(titles) = action["choose"].as_array() {
            window.makeKeyAndOrderFront(None);
            let titles: Vec<&str> = titles.iter().map(|title| title.as_str().unwrap()).collect();
            choose(main, &titles);
            // As when another app takes the focus at once. The command is still on its way.
            return window.resignKeyWindow();
        }
        let key = &action["key"];
        let characters = NSString::from_str(key["characters"].as_str().expect("characters"));
        window.makeKeyAndOrderFront(None);
        let code = key["code"].as_u64().expect("a code") as u16;
        let flags = key["flags"].as_u64().expect("flags");
        if flags & CGEventFlags::MaskCommand.0 != 0 {
            return press(main, window, code, CGEventFlags(flags));
        }
        for kind in [NSEventType::KeyDown, NSEventType::KeyUp] {
            let event = NSEvent::keyEventWithType_location_modifierFlags_timestamp_windowNumber_context_characters_charactersIgnoringModifiers_isARepeat_keyCode(
                kind,
                NSPoint::ZERO,
                NSEventModifierFlags(flags as usize),
                NSProcessInfo::processInfo().systemUptime(),
                window.windowNumber(),
                None,
                &characters,
                &characters,
                false,
                code,
            )
            .expect("a key event");
            // As from the keyboard: menus and the input method see it before the page does.
            NSApplication::sharedApplication(main).sendEvent(&event);
        }
    }

    /// Presses a shortcut, by the code of its key. The system works out the characters, as for a keyboard: the menu
    /// takes an event with characters of our own for that of another shortcut when Shift is held.
    fn press(main: MainThreadMarker, window: &NSWindow, code: u16, flags: CGEventFlags) {
        let event = CGEvent::new_keyboard_event(None, code, true).expect("a key event");
        CGEvent::set_flags(Some(&event), flags);
        let event = NSEvent::eventWithCGEvent(&event).expect("a key event");
        // What the system does in the app that is in front: the window comes first, then the menu. This app may be
        // behind another, and then only the menu would get it, and could overtake what was typed.
        if !window.performKeyEquivalent(&event) {
            let menu = NSApplication::sharedApplication(main).mainMenu();
            menu.expect("a menu").performKeyEquivalent(&event);
        }
    }

    /// Chooses an item as a click on it does, by the titles that lead to it.
    fn choose(main: MainThreadMarker, titles: &[&str]) {
        let mut menu: Option<Retained<NSMenu>> = NSApplication::sharedApplication(main).mainMenu();
        for (i, title) in titles.iter().enumerate() {
            let here = menu.take().expect("a menu");
            let at = here.indexOfItemWithTitle(&NSString::from_str(title));
            assert!(at >= 0, "no {title} in the menu");
            if i + 1 == titles.len() {
                return here.performActionForItemAtIndex(at);
            }
            menu = here.itemAtIndex(at).and_then(|item| item.submenu());
        }
    }

    /// Sends the app the event with which the system hands it files from Finder.
    fn open(paths: &[&str]) {
        const fn code(name: &[u8; 4]) -> u32 {
            u32::from_be_bytes(*name)
        }
        let files = NSAppleEventDescriptor::listDescriptor();
        for path in paths {
            let url = NSURL::fileURLWithPath(&NSString::from_str(path));
            let file = NSAppleEventDescriptor::descriptorWithFileURL(&url);
            files.insertDescriptor_atIndex(&file, 0); // 0 means at the end.
        }
        // SAFETY: the types are those of the method: two codes, an object, a 16-bit and a 32-bit number. -1 asks for a new id.
        let event: Retained<NSAppleEventDescriptor> = unsafe {
            msg_send![
                objc2::class!(NSAppleEventDescriptor),
                appleEventWithEventClass: code(b"aevt"),
                eventID: code(b"odoc"),
                targetDescriptor: &*NSAppleEventDescriptor::currentProcessDescriptor(),
                returnID: -1i16,
                transactionID: 0i32,
            ]
        };
        // SAFETY: as above: an object and a code.
        let _: () =
            unsafe { msg_send![&*event, setParamDescriptor: &*files, forKeyword: code(b"----")] };
        // An app that sends itself an event is told that it timed out, though it arrives. The test sees the files open.
        let _ = event.sendEventWithOptions_timeout_error(NSAppleEventSendOptions::NoReply, 1.0);
    }
}
