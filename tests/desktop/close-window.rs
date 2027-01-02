//! Asks one window of a running app to close, as its title bar does. Usage: close-window <index>
//!
//! Windows are numbered in the order they were made. The app's virtual display, which DISPLAY and
//! XAUTHORITY name, has no window manager to ask instead.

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

    let index: usize = env::args().nth(1).unwrap().parse().unwrap();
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
                || CStr::from_ptr(title) != c"Quarto Visual Editor"
            {
                return false;
            }
            let (mut atoms, mut number) = (ptr::null_mut(), 0);
            (x.XGetWMProtocols)(display, window, &mut atoms, &mut number) != 0
                && list(atoms, number as usize).contains(&delete)
        });
        // Every question above waited for its answer, so an error from here on is about the closing itself.
        (x.XSetErrorHandler)(usual);
        windows.sort_unstable();

        let mut data = ClientMessageData::new();
        data.set_long(0, delete as c_long);
        let mut event = XEvent::from(XClientMessageEvent {
            type_: ClientMessage,
            serial: 0,
            send_event: False,
            display,
            window: windows[index],
            message_type: protocols,
            format: 32,
            data,
        });
        (x.XSendEvent)(display, windows[index], False, 0, &mut event);
        (x.XCloseDisplay)(display); // Sends it.
    }
}

#[cfg(not(target_os = "linux"))]
fn main() {
    panic!("only for the desktop test, which runs on Linux");
}
