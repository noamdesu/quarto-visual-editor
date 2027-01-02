fn main() {
    // Declaring the commands makes each one need an explicit capability.
    let manifest = tauri_build::AppManifest::new().commands(&[
        "document_open",
        "document_save",
        "document_save_target",
        "environment_check",
        "settings_get",
        "settings_set_quarto_path",
        "window_close",
        "window_open",
        "window_quit",
        "window_ready",
        "window_text_menu",
    ]);
    tauri_build::try_build(tauri_build::Attributes::new().app_manifest(manifest))
        .expect("tauri build script failed");
}
