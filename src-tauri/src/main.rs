#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use qve_core::tools::{self, Context};
use serde_json::{Value, json};
use tauri::{Manager, State};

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

fn main() {
    tauri::Builder::default()
        .setup(|app| {
            let paths = app.path();
            app.manage(Context {
                settings_file: paths.app_config_dir()?.join("settings.json"),
                fonts_dir: paths.resource_dir()?.join("resources/fonts"),
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            environment_check,
            settings_get,
            settings_set_quarto_path
        ])
        .run(tauri::generate_context!())
        .expect("could not start the application");
}
