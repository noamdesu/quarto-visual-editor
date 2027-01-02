#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

#[cfg(feature = "desktop-test")]
mod desktop_test;
mod menu;
mod quit;

use std::collections::{HashMap, HashSet};
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use std::sync::atomic::{AtomicBool, AtomicU32, Ordering};

use qve_core::document::from_command_line;
use qve_core::tools::{self, Context};
use serde_json::{Value, json};
use tauri::{AppHandle, Manager, State, WebviewWindow, WebviewWindowBuilder, WindowEvent};
use tauri_plugin_dialog::DialogExt;

/// What the app knows about each open window, by its label.
#[derive(Default)]
struct Windows(Mutex<HashMap<String, WindowState>>);

#[derive(Default)]
struct WindowState {
    /// The document from the command line or the file manager that this window was opened for, until it asks. Or why there is none.
    first: Option<Result<String, String>>,
    /// The files the user chose in this window. It can save and read again only these.
    chosen: HashSet<String>,
    /// A file that is there already and that the system's dialog didn't ask about, because `.qmd`
    /// was added to the name. It is chosen once the window says that the user agreed to replace it.
    offered: Option<String>,
    /// It can ask about unsaved changes, so closing is up to it.
    asks: bool,
}

impl Windows {
    fn with<T>(&self, window: &str, use_state: impl FnOnce(&mut WindowState) -> T) -> T {
        use_state(self.0.lock().unwrap().entry(window.into()).or_default())
    }

    fn check_chosen(&self, window: &WebviewWindow, path: &str) -> Result<(), String> {
        if self.with(window.label(), |state| state.chosen.contains(path)) {
            Ok(())
        } else {
            Err(format!("{path}: this file was not opened here"))
        }
    }
}

// Commands are async so version probes never block the window.

#[tauri::command]
async fn environment_check(context: State<'_, Context>) -> Result<Value, String> {
    tools::call(&context, "environment_check", &Value::Null)
}

#[tauri::command]
async fn settings_get(context: State<'_, Context>) -> Result<Value, String> {
    tools::call(&context, "settings_get", &Value::Null)
}

#[tauri::command]
async fn settings_set_quarto_path(
    context: State<'_, Context>,
    path: Option<String>,
) -> Result<Value, String> {
    tools::call(
        &context,
        "settings_set_quarto_path",
        &json!({ "path": path }),
    )
}

/// The window never names a new file: the user does, in the system's dialog. A `path` from
/// the window is for reading a file again that was opened here.
#[tauri::command]
async fn document_open(
    window: WebviewWindow,
    context: State<'_, Context>,
    windows: State<'_, Windows>,
    path: Option<String>,
) -> Result<Value, String> {
    if let Some(path) = path {
        windows.check_chosen(&window, &path)?;
        return tools::call(&context, "document_open", &json!({ "path": path }));
    }
    match choose(&window, Purpose::Open)? {
        Some(path) => open(&window, &context, &windows, &path),
        None => Ok(Value::Null),
    }
}

/// Opens a document the user chose. From then on, this window may save it.
fn open(
    window: &WebviewWindow,
    context: &Context,
    windows: &Windows,
    path: &str,
) -> Result<Value, String> {
    let document = tools::call(context, "document_open", &json!({ "path": path }))?;
    windows.with(window.label(), |state| state.chosen.insert(path.into()));
    Ok(document)
}

/// Asks in the system's dialog where to save. `current` is the document's present path.
#[tauri::command]
async fn document_save_target(
    window: WebviewWindow,
    context: State<'_, Context>,
    windows: State<'_, Windows>,
    current: Option<String>,
) -> Result<Value, String> {
    if let Some(path) = &current {
        windows.check_chosen(&window, path)?;
    }
    let Some(path) = choose(&window, Purpose::Save(current.as_deref()))? else {
        return Ok(Value::Null);
    };
    let args = json!({ "path": path, "current": current });
    let target = tools::call(&context, "document_save_target", &args)?;
    let path = target["path"].as_str().unwrap_or(&path).to_owned();
    let unasked = target["renamed"] == true && !target["hash"].is_null();
    windows.with(window.label(), |state| {
        if unasked && target["isCurrent"] == false {
            state.offered = Some(path);
        } else {
            state.offered = None;
            state.chosen.insert(path);
        }
    });
    Ok(target)
}

#[tauri::command]
async fn document_save(
    window: WebviewWindow,
    context: State<'_, Context>,
    windows: State<'_, Windows>,
    path: String,
    text: String,
    expected_hash: Option<String>,
    replace: Option<bool>,
) -> Result<Value, String> {
    windows.with(window.label(), |state| {
        let offered = state.offered.take();
        if replace == Some(true) && offered.as_ref() == Some(&path) {
            state.chosen.extend(offered);
        }
    });
    windows.check_chosen(&window, &path)?;
    let args = json!({ "path": path, "text": text, "expectedHash": expected_hash });
    tools::call(&context, "document_save", &args)
}

#[tauri::command]
async fn window_ready(
    window: WebviewWindow,
    context: State<'_, Context>,
    windows: State<'_, Windows>,
) -> Result<Value, String> {
    let first = windows.with(window.label(), |state| {
        state.asks = true;
        state.first.take()
    });
    match first {
        Some(path) => open(&window, &context, &windows, &path?),
        None => Ok(Value::Null),
    }
}

#[tauri::command]
async fn window_open(app: AppHandle) -> Result<(), String> {
    new_window(&app, None).map_err(|e| e.to_string())
}

/// What the page says to `quit-requested`.
#[tauri::command]
async fn window_quit(window: WebviewWindow, answer: quit::Answer) {
    quit::answer(&window, answer);
}

#[tauri::command]
async fn window_text_menu(window: WebviewWindow) -> Result<(), String> {
    let menu = window.state::<menu::TextMenu>();
    window.popup_menu(&menu.0).map_err(|e| e.to_string())
}

#[tauri::command]
async fn window_close(window: WebviewWindow) -> Result<(), String> {
    window.destroy().map_err(|e| e.to_string())
}

/// Opens a window with a label of its own that capabilities/main.json covers. The first is `main`.
fn new_window(app: &AppHandle, first: Option<Result<String, String>>) -> tauri::Result<()> {
    static OPENED: AtomicU32 = AtomicU32::new(1);
    let mut config = app.config().app.windows[0].clone();
    match OPENED.fetch_add(1, Ordering::Relaxed) {
        1 => {}
        number => config.label = format!("main-{number}"),
    }
    let windows = app.state::<Windows>();
    windows.with(&config.label, |state| state.first = first);
    let may_navigate = tauri::is_dev();
    #[cfg(feature = "desktop-test")]
    let may_navigate = may_navigate || desktop_test::may_navigate();
    let loaded = AtomicBool::new(false);
    let window = WebviewWindowBuilder::from_config(app, &config)?
        // The page is loaded once. Reloading it, or opening a dropped file or a link in its place, would lose the
        // document. Vite reloads it during development.
        .on_navigation(move |url| {
            // An engine may start from an empty page.
            let starts = url.scheme() == "about";
            may_navigate || !loaded.fetch_or(!starts, Ordering::Relaxed)
        });
    #[cfg(not(target_os = "macos"))]
    let window = window.menu(menu::bar(app, Some(&config.label))?);
    window.build()?;
    // Another app may keep the focus from it.
    menu::focused(app, &config.label);
    Ok(())
}

/// Opens files from Finder, each in a window of its own. macOS names them in an event, also when they start the app:
/// then it comes before `setup`, which opens their windows.
#[cfg(target_os = "macos")]
fn open_files(app: &AppHandle, urls: Vec<tauri::Url>) {
    let files = urls
        .into_iter()
        .filter_map(|url| url.to_file_path().ok())
        .map(|path| from_command_line(Path::new("/"), path.as_os_str()));
    let early = app.state::<Early>();
    if let Some(early) = &mut *early.0.lock().unwrap() {
        return early.extend(files);
    }
    // Tauri warns that building a window in an event's own callback can deadlock.
    let (app, files) = (app.clone(), files.collect::<Vec<_>>());
    std::thread::spawn(move || {
        for file in files {
            if let Err(error) = new_window(&app, Some(file)) {
                eprintln!("could not open a window: {error}");
            }
        }
    });
}

/// The files that started the app, until `setup` opens them.
struct Early(Mutex<Option<Vec<Result<String, String>>>>);

/// Sends the page an event.
fn tell(window: &WebviewWindow, event: &str, detail: impl Into<Value>) -> tauri::Result<()> {
    let detail = detail.into();
    window.eval(format!(
        "window.dispatchEvent(new CustomEvent('{event}', {{ detail: {detail} }}))"
    ))
}

/// Leaves closing to the window once it can ask about unsaved changes. It answers with `window_close`.
fn on_window_event(window: &tauri::Window, event: &WindowEvent) {
    let windows = window.state::<Windows>();
    match event {
        WindowEvent::CloseRequested { api, .. } => {
            let page = window.get_webview_window(window.label());
            if windows.with(window.label(), |state| state.asks)
                && page.is_some_and(|page| tell(&page, "close-requested", Value::Null).is_ok())
            {
                api.prevent_close();
            }
        }
        WindowEvent::Focused(true) => menu::focused(window.app_handle(), window.label()),
        WindowEvent::Destroyed => {
            windows.0.lock().unwrap().remove(window.label());
            quit::done_with(window.app_handle(), window.label());
        }
        _ => {}
    }
}

enum Purpose<'a> {
    Open,
    /// The document's present path, where the dialog starts.
    Save(Option<&'a str>),
}

fn choose(window: &WebviewWindow, purpose: Purpose) -> Result<Option<String>, String> {
    let Some(path) = choose_path(window, purpose)? else {
        return Ok(None);
    };
    let path = path.into_os_string().into_string();
    path.map(Some)
        .map_err(|_| "this file's name is not valid Unicode".into())
}

fn choose_path(window: &WebviewWindow, purpose: Purpose) -> Result<Option<PathBuf>, String> {
    #[cfg(feature = "desktop-test")]
    if let Some(choice) = desktop_test::choice() {
        return choice;
    }
    let dialog = window
        .dialog()
        .file()
        .set_parent(window)
        .add_filter("Quarto", &["qmd"]);
    let chosen = match purpose {
        Purpose::Open => dialog.blocking_pick_file(),
        Purpose::Save(current) => {
            let current = current.map(Path::new);
            let name = current.and_then(Path::file_name);
            let name = name.map_or("untitled.qmd".into(), |name| name.to_string_lossy());
            let dialog = dialog.set_file_name(name);
            match current.and_then(Path::parent) {
                Some(folder) => dialog.set_directory(folder),
                None => dialog,
            }
            .blocking_save_file()
        }
    };
    chosen
        .map(|file| file.into_path().map_err(|e| e.to_string()))
        .transpose()
}

/// Any program could start the app with these set, and would then control its windows. Tauri reads the
/// first on Linux, also in release builds, and WebView2 the second on Windows.
#[cfg(not(feature = "desktop-test"))]
fn refuse_control() {
    for name in [
        "TAURI_WEBVIEW_AUTOMATION",
        "WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS",
    ] {
        // SAFETY: nothing else has started yet, so no other thread reads the environment.
        unsafe { std::env::remove_var(name) };
    }
}

fn main() {
    #[cfg(not(feature = "desktop-test"))]
    refuse_control();
    let context = tauri::generate_context!();
    #[cfg(feature = "desktop-test")]
    let context = desktop_test::with_browser_arguments(context);
    let builder = tauri::Builder::default().plugin(tauri_plugin_dialog::init());
    #[cfg(feature = "desktop-test")]
    let builder = desktop_test::attach(builder);
    #[cfg(target_os = "macos")]
    let builder = builder.menu(|app| menu::bar(app, None));
    let app = builder
        .manage(Windows::default())
        .manage(quit::Quitting::default())
        .manage(menu::LastFocused::default())
        .manage(Early(Mutex::new(Some(Vec::new()))))
        .on_menu_event(menu::on_event)
        .setup(|app| {
            let paths = app.path();
            let (data, config) = (paths.app_data_dir()?, paths.app_config_dir()?);
            #[cfg(feature = "desktop-test")]
            let (data, config) = desktop_test::folders().unwrap_or((data, config));
            app.manage(menu::TextMenu::new(app.handle())?);
            app.manage(Context {
                saved_files: Some(data.join("saved-files.json")),
                settings_file: config.join("settings.json"),
                fonts_dir: paths.resource_dir()?.join("resources/fonts"),
            });
            #[cfg(target_os = "macos")]
            quit::macos::listen(app.handle());
            // Every argument is a file, and each opens in a window of its own. Without any there is an empty one.
            let folder = std::env::current_dir().unwrap_or_default();
            let named = std::env::args_os().skip(1);
            let mut files: Vec<_> = named.map(|arg| from_command_line(&folder, &arg)).collect();
            files.extend(
                app.state::<Early>()
                    .0
                    .lock()
                    .unwrap()
                    .take()
                    .into_iter()
                    .flatten(),
            );
            if files.is_empty() {
                new_window(app.handle(), None)?;
            }
            for file in files {
                new_window(app.handle(), Some(file))?;
            }
            Ok(())
        })
        .on_window_event(on_window_event)
        .invoke_handler(tauri::generate_handler![
            document_open,
            document_save,
            document_save_target,
            environment_check,
            settings_get,
            settings_set_quarto_path,
            window_close,
            window_open,
            window_quit,
            window_ready,
            window_text_menu
        ])
        .build(context)
        .expect("could not start the application");
    app.run(|_app, _event| {
        #[cfg(target_os = "macos")]
        if let tauri::RunEvent::Opened { urls } = _event {
            open_files(_app, urls);
        }
    });
}
