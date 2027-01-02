//! Lists the windows of a running app, one id a line. With an id, asks that window to close, as its
//! title bar does. With more, uses the window's menu: on Windows an item, named by the titles that lead to it, and on
//! Linux one of its shortcuts, which real key events bring to the menu before the page sees them.
//! Usage: native-window <process id> [<window id> [Ctrl+<key> | <menu> <item>]]
//!
//! Linux doesn't need the process: the app's virtual display, which DISPLAY and XAUTHORITY name, has only that app,
//! and no window manager to ask instead.

#[cfg(any(target_os = "linux", windows))]
const TITLE: &str = "Quarto Visual Editor";

#[cfg(target_os = "linux")]
fn main() {
    use std::ffi::{CStr, c_int, c_long, c_uint, c_ulong};
    use std::{env, ptr, slice};
    use x11_dl::keysym::XK_Control_L;
    use x11_dl::xlib::{
        ClientMessage, ClientMessageData, CurrentTime, Display, False, RevertToParent,
        XClientMessageEvent, XErrorEvent, XEvent, Xlib,
    };

    /// A window may be gone by the time it is asked about. Xlib would end the program for that.
    unsafe extern "C" fn ignore(_: *mut Display, _: *mut XErrorEvent) -> c_int {
        0
    }

    let chosen: Option<c_ulong> = env::args().nth(2).map(|id| id.parse().unwrap());
    let x = Xlib::open().unwrap();
    // SAFETY: every pointer passed is null where Xlib allows it, or outlives the call. The lists
    // Xlib returns are read only for the length it gives, and freed by the end of the process.
    unsafe {
        let display = (x.XOpenDisplay)(ptr::null());
        assert!(!display.is_null(), "no X display");
        let atom = |name: &CStr| (x.XInternAtom)(display, name.as_ptr(), False);
        let (protocols, delete) = (atom(c"WM_PROTOCOLS"), atom(c"WM_DELETE_WINDOW"));
        let list = |start: *const c_ulong, length: usize| match length {
            0 => Vec::new(),
            _ => slice::from_raw_parts(start, length).to_vec(),
        };

        let (mut root, mut parent, mut children, mut count) = (0, 0, ptr::null_mut(), 0);
        let top = (x.XDefaultRootWindow)(display);
        (x.XQueryTree)(
            display,
            top,
            &mut root,
            &mut parent,
            &mut children,
            &mut count,
        );
        let usual = (x.XSetErrorHandler)(Some(ignore));
        let mut windows = list(children, count as usize);
        windows.retain(|&window| {
            // GTK keeps a hidden window of its own.
            let mut title = ptr::null_mut();
            if (x.XFetchName)(display, window, &mut title) == 0
                || CStr::from_ptr(title).to_bytes() != TITLE.as_bytes()
            {
                return false;
            }
            let (mut atoms, mut number) = (ptr::null_mut(), 0);
            (x.XGetWMProtocols)(display, window, &mut atoms, &mut number) != 0
                && list(atoms, number as usize).contains(&delete)
        });
        // Every question above waited for its answer, so an error from here on is about the closing itself.
        (x.XSetErrorHandler)(usual);
        let Some(chosen) = chosen else {
            return windows.iter().for_each(|window| println!("{window}"));
        };
        assert!(windows.contains(&chosen), "no window {chosen}");
        if let Some(keys) = env::args().nth(3) {
            let key = keys.strip_prefix("Ctrl+").expect("a shortcut with Ctrl");
            let keyboard = x11_dl::xtest::Xf86vmode::open().unwrap();
            // No window manager gives the window the keyboard.
            (x.XSetInputFocus)(display, chosen, RevertToParent, CurrentTime);
            let code = |keysym| c_uint::from((x.XKeysymToKeycode)(display, keysym));
            let (control, key) = (
                code(c_ulong::from(XK_Control_L)),
                code(c_ulong::from(key.to_lowercase().as_bytes()[0])),
            );
            for (key, down) in [(control, 1), (key, 1), (key, 0), (control, 0)] {
                (keyboard.XTestFakeKeyEvent)(display, key, down, CurrentTime);
            }
            (x.XCloseDisplay)(display); // Sends them.
            return;
        }

        let mut data = ClientMessageData::new();
        data.set_long(0, delete as c_long);
        let mut event = XEvent::from(XClientMessageEvent {
            type_: ClientMessage,
            serial: 0,
            send_event: False,
            display,
            window: chosen,
            message_type: protocols,
            format: 32,
            data,
        });
        (x.XSendEvent)(display, chosen, False, 0, &mut event);
        (x.XCloseDisplay)(display); // Sends it.
    }
}

#[cfg(windows)]
fn main() {
    use windows_sys::Win32::Foundation::{HWND, LPARAM};
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        EnumWindows, GetMenu, GetMenuItemCount, GetMenuItemID, GetMenuStringW, GetSubMenu,
        GetWindowTextW, GetWindowThreadProcessId, HMENU, IsWindowVisible, MF_BYPOSITION,
        PostMessageW, SC_CLOSE, WM_COMMAND, WM_SYSCOMMAND,
    };
    use windows_sys::core::BOOL;

    unsafe extern "system" fn add(window: HWND, windows: LPARAM) -> BOOL {
        let mut title = [0; 64];
        // SAFETY: the buffer has the length given, and `windows` is the list below, which outlives the call.
        unsafe {
            let length = GetWindowTextW(window, title.as_mut_ptr(), title.len() as i32);
            if IsWindowVisible(window) != 0
                && String::from_utf16_lossy(&title[..length as usize]) == TITLE
            {
                (*(windows as *mut Vec<HWND>)).push(window);
            }
        }
        1
    }

    let mut args = std::env::args().skip(1);
    let process: u32 = args.next().unwrap().parse().unwrap();
    let mut windows: Vec<HWND> = Vec::new();
    // SAFETY: `add` gets the list only during the call.
    unsafe { EnumWindows(Some(add), &raw mut windows as LPARAM) };
    // Another copy of the app may be open, with someone's work in it.
    windows.retain(|&window| {
        let mut owner = 0;
        // SAFETY: `owner` outlives the call. For a window that is gone it stays 0.
        unsafe { GetWindowThreadProcessId(window, &mut owner) };
        owner == process
    });
    let Some(chosen) = args.next() else {
        return windows
            .iter()
            .for_each(|window| println!("{}", *window as usize));
    };
    let chosen = chosen.parse::<usize>().unwrap() as HWND;
    assert!(windows.contains(&chosen), "no window {chosen:?}");
    if let (Some(menu), Some(item)) = (args.next(), args.next()) {
        /// Where an item is in a menu. `&` marks the letter that chooses it, and a tab comes before its shortcut.
        fn find(menu: HMENU, title: &str) -> i32 {
            // SAFETY: a menu that is gone has no items, and the buffer has the length given.
            (0..unsafe { GetMenuItemCount(menu) })
                .find(|&at| {
                    let mut text = [0; 64];
                    let length = unsafe {
                        GetMenuStringW(menu, at as u32, text.as_mut_ptr(), 64, MF_BYPOSITION)
                    };
                    let text = String::from_utf16_lossy(&text[..length as usize]).replace('&', "");
                    text.split('\t').next() == Some(title)
                })
                .unwrap_or_else(|| panic!("no {title} in the menu"))
        }
        // SAFETY: as above. A command for a window that is gone only fails.
        let sent = unsafe {
            let bar = GetMenu(chosen);
            let menu = GetSubMenu(bar, find(bar, &menu));
            let id = GetMenuItemID(menu, find(menu, &item));
            PostMessageW(chosen, WM_COMMAND, id as usize, 0)
        };
        return assert_ne!(sent, 0, "could not choose {item}");
    }
    // SAFETY: a window that is gone by now only makes this fail.
    let sent = unsafe { PostMessageW(chosen, WM_SYSCOMMAND, SC_CLOSE as usize, 0) };
    assert_ne!(sent, 0, "could not ask the window to close");
}

#[cfg(not(any(target_os = "linux", windows)))]
fn main() {
    panic!("only for the desktop test on Linux and Windows");
}
