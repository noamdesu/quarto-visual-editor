//! Quitting the app. Every window is asked in turn whether something in it would be lost, and none of them closes
//! before all have agreed, so that Cancel in the last one leaves everything as it was.

use std::sync::Mutex;

use serde::Deserialize;
use tauri::{AppHandle, Manager, WebviewWindow};

use crate::Windows;

#[derive(Default)]
pub struct Quitting(Mutex<State>);

#[derive(Default)]
struct State {
    /// The number of the last attempt.
    attempt: u32,
    /// While the app is quitting: the windows that haven't agreed yet. The last one is being asked.
    left: Option<Vec<String>>,
    /// A window had a question for the user, who could change the others meanwhile. So all are asked once more.
    asked: bool,
}

#[derive(Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Answer {
    Asking,
    Ready,
    Stay,
}

/// Starts asking, unless that is under way.
pub fn start(app: &AppHandle) {
    let quitting = app.state::<Quitting>();
    let current = {
        let mut state = quitting.0.lock().unwrap();
        if state.left.is_none() {
            state.attempt += 1;
            state.asked = false;
            state.left = Some(windows(app));
            None
        } else {
            state.left.as_ref().and_then(|left| left.last().cloned())
        }
    };
    match current {
        Some(label) => show(app, &label),
        None => ask_next(app),
    }
}

/// The windows that can have something to lose: those whose page can ask about it.
fn windows(app: &AppHandle) -> Vec<String> {
    let known = app.state::<Windows>();
    let mut labels: Vec<_> = app.webview_windows().into_keys().collect();
    labels.retain(|label| known.with(label, |state| state.asks));
    labels.sort();
    labels
}

fn show(app: &AppHandle, label: &str) {
    if let Some(window) = app.get_webview_window(label) {
        let _ = window.unminimize();
        let _ = window.set_focus();
    }
}

/// Asks the next window, or ends the app if none is left.
fn ask_next(app: &AppHandle) {
    let quitting = app.state::<Quitting>();
    loop {
        let all = windows(app);
        let (label, attempt) = {
            let mut state = quitting.0.lock().unwrap();
            if state.left.as_ref().is_some_and(Vec::is_empty) && state.asked {
                state.asked = false;
                state.left = Some(all);
            }
            let Some(left) = &state.left else { return };
            (left.last().cloned(), state.attempt)
        };
        let Some(label) = label else {
            return finish(app, true);
        };
        let ask = format!(
            "window.dispatchEvent(new CustomEvent('quit-requested', {{ detail: {attempt} }}))"
        );
        let window = app.get_webview_window(&label);
        if window.is_some_and(|window| window.eval(ask).is_ok()) {
            return;
        }
        agreed(&quitting, &label);
    }
}

/// Takes a window off the list. False if it wasn't the one being asked.
fn agreed(quitting: &Quitting, label: &str) -> bool {
    let mut state = quitting.0.lock().unwrap();
    let Some(left) = &mut state.left else {
        return false;
    };
    let was_asked = left.last().is_some_and(|last| last == label);
    left.retain(|other| other != label);
    was_asked
}

pub fn answer(window: &WebviewWindow, answer: Answer) {
    let app = window.app_handle();
    let quitting = app.state::<Quitting>();
    let label = window.label();
    {
        let mut state = quitting.0.lock().unwrap();
        let asked = state.left.as_ref().and_then(|left| left.last());
        if asked.is_none_or(|asked| asked != label) {
            return;
        }
        state.asked |= matches!(answer, Answer::Asking);
    }
    match answer {
        Answer::Asking => show(app, label),
        Answer::Ready => closed(app, label),
        Answer::Stay => {
            show(app, label);
            finish(app, false);
        }
    }
}

/// A window that is gone has nothing to lose either.
pub fn closed(app: &AppHandle, label: &str) {
    if agreed(&app.state::<Quitting>(), label) {
        ask_next(app);
    }
}

fn finish(app: &AppHandle, quit: bool) {
    app.state::<Quitting>().0.lock().unwrap().left = None;
    #[cfg(target_os = "macos")]
    macos::reply(app, quit);
    #[cfg(not(target_os = "macos"))]
    if quit {
        app.exit(0);
    }
}

/// On macOS Cmd+Q, Quit in the menu, Quit in the Dock and logging out all ask the app's delegate. Tauri's has no answer,
/// which means yes, so it gets one here.
#[cfg(target_os = "macos")]
pub mod macos {
    use std::sync::OnceLock;

    use objc2::runtime::{AnyObject, Imp, Sel};
    use objc2::{MainThreadMarker, ffi, msg_send, sel};
    use objc2_app_kit::{NSApplication, NSApplicationTerminateReply};
    use tauri::AppHandle;

    static APP: OnceLock<AppHandle> = OnceLock::new();

    pub fn listen(app: &AppHandle) {
        let main = MainThreadMarker::new().expect("the main thread");
        if APP.set(app.clone()).is_err() {
            return;
        }
        let answer: unsafe extern "C-unwind" fn(
            *mut AnyObject,
            Sel,
            *mut AnyObject,
        ) -> NSApplicationTerminateReply = should_terminate;
        // SAFETY: Tauri has set the delegate by now. The function has the signature that the types name: an unsigned
        // long from an object, a selector and an object.
        let added = unsafe {
            let delegate: *mut AnyObject =
                msg_send![&*NSApplication::sharedApplication(main), delegate];
            ffi::class_addMethod(
                ffi::object_getClass(delegate).cast_mut(),
                sel!(applicationShouldTerminate:),
                std::mem::transmute::<
                    unsafe extern "C-unwind" fn(
                        *mut AnyObject,
                        Sel,
                        *mut AnyObject,
                    ) -> NSApplicationTerminateReply,
                    Imp,
                >(answer),
                c"Q@:@".as_ptr(),
            )
        };
        assert!(added.as_bool(), "Tauri now answers this itself");
    }

    unsafe extern "C-unwind" fn should_terminate(
        _: *mut AnyObject,
        _: Sel,
        _: *mut AnyObject,
    ) -> NSApplicationTerminateReply {
        let app = APP.get().expect("the app");
        if super::windows(app).is_empty() {
            return NSApplicationTerminateReply::TerminateNow;
        }
        super::start(app);
        NSApplicationTerminateReply::TerminateLater
    }

    pub fn reply(app: &AppHandle, quit: bool) {
        // Always later, so that it can't come before `should_terminate` has returned.
        let _ = app.run_on_main_thread(move || {
            let main = MainThreadMarker::new().expect("the main thread");
            NSApplication::sharedApplication(main).replyToApplicationShouldTerminate(quit);
        });
    }
}
