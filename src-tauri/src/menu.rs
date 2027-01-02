//! The system's menus. Their commands go to the page, which does for them what its buttons do.

use std::sync::Mutex;

use tauri::menu::{
    AboutMetadata, Menu, MenuBuilder, MenuEvent, MenuItem, MenuItemBuilder, SubmenuBuilder,
};
use tauri::{AppHandle, Manager, WebviewWindow, Wry};

/// Cut, Copy, Paste and Select All, for a right click in text. Kept, because Linux shows it only while it exists.
pub struct TextMenu(pub Menu<Wry>);

impl TextMenu {
    pub fn new(app: &AppHandle) -> tauri::Result<Self> {
        let menu = MenuBuilder::new(app).cut().copy().paste().separator();
        menu.select_all().build().map(Self)
    }
}

/// The label of the window that had the focus last, which is the one a command in the menu of macOS is for.
#[derive(Default)]
pub struct LastFocused(Mutex<Option<String>>);

pub fn focused(app: &AppHandle, label: &str) {
    *app.state::<LastFocused>().0.lock().unwrap() = Some(label.into());
}

/// The menu bar. macOS has one for the app. Elsewhere each window has its own, and `window` is its label, which
/// goes into the ids of the items, so that a choice names its window.
pub fn bar(app: &AppHandle, window: Option<&str>) -> tauri::Result<Menu<Wry>> {
    let mac = cfg!(target_os = "macos");
    let item = |command: &str, text: &str, keys: Option<&str>| -> tauri::Result<MenuItem<Wry>> {
        let id = window.map_or(command.into(), |window| format!("{command}@{window}"));
        let item = MenuItemBuilder::with_id(id, text);
        match keys {
            Some(keys) => item.accelerator(format!("CmdOrCtrl+{keys}")),
            None => item,
        }
        .build(app)
    };
    let package = app.package_info();
    let about = Some(AboutMetadata {
        name: Some("Quarto Visual Editor".into()),
        version: Some(package.version.to_string()),
        license: Some("MIT".into()),
        ..Default::default()
    });

    let file = SubmenuBuilder::new(app, "&File")
        .item(&item("new", "&New", Some("N"))?)
        .item(&item("new-window", "New &Window", Some("Shift+N"))?)
        .item(&item("open", "&Open…", Some("O"))?)
        .separator()
        .item(&item("save", "&Save", Some("S"))?)
        .item(&item("save-as", "Save &As…", Some("Shift+S"))?)
        .separator();
    // Windows itself closes a window on Alt+F4.
    let close_keys = (!cfg!(windows)).then_some("W");
    let file = file.item(&item("close", "&Close Window", close_keys)?);
    let file = match () {
        // There it is in the menu with the app's name.
        () if mac => file,
        () if cfg!(windows) => file.item(&item("quit", "E&xit", None)?),
        () => file.item(&item("quit", "&Quit", Some("Q"))?),
    };
    let edit = SubmenuBuilder::new(app, "&Edit")
        .item(&item("undo", "&Undo", Some("Z"))?)
        .item(&item(
            "redo",
            "&Redo",
            Some(if cfg!(windows) { "Y" } else { "Shift+Z" }),
        )?)
        .separator()
        .cut()
        .copy()
        .paste()
        .select_all();
    // On Windows a menu would take AltGr with a digit, which types @ and } on many keyboards. There the page alone listens,
    // and the menu only shows the keys.
    let styled = |command: &str, text: &str, digit: &str| match () {
        () if cfg!(windows) => item(command, &format!("{text}\tCtrl+Alt+{digit}"), None),
        () => item(command, text, Some(&format!("Alt+{digit}"))),
    };
    let style = SubmenuBuilder::new(app, "&Style")
        .item(&styled("normal-text", "&Normal Text", "0")?)
        .separator()
        .item(&styled("heading-1", "Heading &1", "1")?)
        .item(&styled("heading-2", "Heading &2", "2")?)
        .item(&item("heading-3", "Heading &3", None)?)
        .item(&item("heading-4", "Heading &4", None)?)
        .item(&item("heading-5", "Heading &5", None)?)
        .item(&item("heading-6", "Heading &6", None)?)
        .build()?;
    let format = SubmenuBuilder::new(app, "F&ormat")
        .item(&style)
        .separator()
        .item(&item("rtl", "&Right-to-left", Some("Shift+D"))?)
        .item(&item("ltr", "&Left-to-right", Some("Shift+A"))?)
        .item(&item("auto", "&Automatic Direction", None)?)
        .separator()
        .item(&item("language", "Document Lan&guage…", None)?);

    let menu = MenuBuilder::new(app);
    if !mac {
        let help = SubmenuBuilder::new(app, "&Help").about(about).build()?;
        return menu
            .items(&[&file.build()?, &edit.build()?, &format.build()?, &help])
            .build();
    }
    let own = SubmenuBuilder::new(app, &package.name)
        .about(about)
        .separator()
        .services()
        .separator()
        .hide()
        .hide_others()
        .show_all()
        .separator()
        // It asks the app's delegate first, as Quit in the Dock does: see quit.rs.
        .quit();
    let view = SubmenuBuilder::new(app, "View").fullscreen();
    let windows = SubmenuBuilder::with_id(app, tauri::menu::WINDOW_SUBMENU_ID, "Window")
        .minimize()
        .maximize();
    menu.items(&[
        &own.build()?,
        &file.build()?,
        &edit.build()?,
        &format.build()?,
        &view.build()?,
        &windows.build()?,
    ])
    .build()
}

pub fn on_event(app: &AppHandle, event: MenuEvent) {
    let id = event.id().as_ref();
    let (command, window) = match id.split_once('@') {
        Some((command, label)) => (command, app.get_webview_window(label)),
        None => {
            // Not the one with the focus now: another app may have taken it since the key was pressed.
            let last = app.state::<LastFocused>().0.lock().unwrap().clone();
            let window = last.and_then(|label| app.get_webview_window(&label));
            let window = window.filter(|window| !window.is_minimized().unwrap_or(false));
            // All of them may be minimised. The commands that start something still work then.
            let starts = ["new", "new-window", "open"].contains(&id);
            (
                id,
                window.or_else(|| starts.then(|| uncover(app)).flatten()),
            )
        }
    };
    if command == "quit" {
        return crate::quit::start(app);
    }
    let Some(window) = window else { return };
    // A window that is gone by now needs no command.
    let _ = match command {
        "close" => window.close(),
        _ => crate::tell(&window, "menu", command),
    };
}

fn uncover(app: &AppHandle) -> Option<WebviewWindow> {
    let (label, window) = app.webview_windows().into_iter().next()?;
    crate::quit::show(app, &label);
    Some(window)
}
