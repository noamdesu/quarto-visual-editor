#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::collections::HashSet;
use std::path::{Path, PathBuf};
use std::sync::Mutex;

use qve_core::tools::{self, Context};
use serde_json::{Value, json};
use tauri::{Manager, State, WebviewWindow};
use tauri_plugin_dialog::DialogExt;

/// The files the user chose in this session. The window can save and read again only these.
#[derive(Default)]
struct SavablePaths(Mutex<HashSet<String>>);

impl SavablePaths {
    fn check(&self, path: &str) -> Result<(), String> {
        if self.0.lock().unwrap().contains(path) {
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
    savable: State<'_, SavablePaths>,
    path: Option<String>,
) -> Result<Value, String> {
    if let Some(path) = path {
        savable.check(&path)?;
        return tools::call(&context, "document_open", &json!({ "path": path }));
    }
    let Some(path) = choose(&window, Purpose::Open)? else {
        return Ok(Value::Null);
    };
    let document = tools::call(&context, "document_open", &json!({ "path": path }))?;
    savable.0.lock().unwrap().insert(path);
    Ok(document)
}

/// Asks in the system's dialog where to save. `current` is the document's present path.
#[tauri::command]
async fn document_save_target(
    window: WebviewWindow,
    context: State<'_, Context>,
    savable: State<'_, SavablePaths>,
    current: Option<String>,
) -> Result<Value, String> {
    if let Some(path) = &current {
        savable.check(path)?;
    }
    let Some(path) = choose(&window, Purpose::Save(current.as_deref()))? else {
        return Ok(Value::Null);
    };
    let args = json!({ "path": path, "current": current });
    let target = tools::call(&context, "document_save_target", &args)?;
    let path = target["path"].as_str().unwrap_or(&path);
    savable.0.lock().unwrap().insert(path.into());
    Ok(target)
}

#[tauri::command]
async fn document_save(
    context: State<'_, Context>,
    savable: State<'_, SavablePaths>,
    path: String,
    text: String,
    expected_hash: Option<String>,
) -> Result<Value, String> {
    savable.check(&path)?;
    let args = json!({ "path": path, "text": text, "expectedHash": expected_hash });
    tools::call(&context, "document_save", &args)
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
    // The desktop test can't drive the system's dialog, so a debug build reads the choice
    // from the file this variable names. Release builds don't contain this.
    #[cfg(debug_assertions)]
    if let Some(answer) = std::env::var_os("QVE_TEST_CHOICE") {
        let path = std::fs::read_to_string(answer).map_err(|e| e.to_string())?;
        return Ok((!path.is_empty()).then(|| path.into()));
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

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            let paths = app.path();
            app.manage(SavablePaths::default());
            app.manage(Context {
                saved_files: Some(paths.app_data_dir()?.join("saved-files.json")),
                settings_file: paths.app_config_dir()?.join("settings.json"),
                fonts_dir: paths.resource_dir()?.join("resources/fonts"),
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            document_open,
            document_save,
            document_save_target,
            environment_check,
            settings_get,
            settings_set_quarto_path
        ])
        .run(tauri::generate_context!())
        .expect("could not start the application");
}
