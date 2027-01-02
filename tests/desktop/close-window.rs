//! Lists the windows of a running app, one id a line. With an id, asks that window to close, as its
//! title bar does. Usage: close-window <process id> [<window id>]
//!
//! Linux doesn't need the process: the app's virtual display, which DISPLAY and XAUTHORITY name, has only that app,
//! and no window manager to ask instead.

#[cfg(any(target_os = "linux", windows))]
const TITLE: &str = "Quarto Visual Editor";

#[cfg(target_os = "linux")]
fn main() {
    use std::ffi::{CStr, c_int, c_long, c_ulong};
    use std::{env, ptr, slice};
    use x11_dl::xlib::{
        ClientMessage, ClientMessageData, Display, False, XClientMessageEvent, XErrorEvent, XEvent,
        Xlib,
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
        EnumWindows, GetWindowTextW, GetWindowThreadProcessId, IsWindowVisible, PostMessageW,
        SC_CLOSE, WM_SYSCOMMAND,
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
    // SAFETY: a window that is gone by now only makes this fail.
    let sent = unsafe { PostMessageW(chosen, WM_SYSCOMMAND, SC_CLOSE as usize, 0) };
    assert_ne!(sent, 0, "could not ask the window to close");
}

#[cfg(not(any(target_os = "linux", windows)))]
fn main() {
    panic!("only for the desktop test on Linux and Windows");
}
