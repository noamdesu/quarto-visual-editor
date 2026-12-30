#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::collections::HashSet;
use std::path::PathBuf;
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
    let Some(path) = choose(&window)? else {
        return Ok(Value::Null);
    };
    let path = path
        .to_str()
        .ok_or("this file's name is not valid Unicode")?;
    let document = tools::call(&context, "document_open", &json!({ "path": path }))?;
    savable.0.lock().unwrap().insert(path.into());
    Ok(document)
}

#[tauri::command]
async fn document_save(
    context: State<'_, Context>,
    savable: State<'_, SavablePaths>,
    path: String,
    text: String,
    expected_hash: String,
) -> Result<Value, String> {
    savable.check(&path)?;
    let args = json!({ "path": path, "text": text, "expectedHash": expected_hash });
    tools::call(&context, "document_save", &args)
}

fn choose(window: &WebviewWindow) -> Result<Option<PathBuf>, String> {
    // The desktop test can't drive the system's dialog, so a debug build reads the choice
    // from the file this variable names. Release builds don't contain this.
    #[cfg(debug_assertions)]
    if let Some(answer) = std::env::var_os("QVE_TEST_CHOICE") {
        let path = std::fs::read_to_string(answer).map_err(|e| e.to_string())?;
        return Ok((!path.is_empty()).then(|| path.into()));
    }
    window
        .dialog()
        .file()
        .set_parent(window)
        .add_filter("Quarto", &["qmd"])
        .blocking_pick_file()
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
                settings_file: paths.app_config_dir()?.join("settings.json"),
                fonts_dir: paths.resource_dir()?.join("resources/fonts"),
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            document_open,
            document_save,
            environment_check,
            settings_get,
            settings_set_quarto_path
        ])
        .run(tauri::generate_context!())
        .expect("could not start the application");
}
