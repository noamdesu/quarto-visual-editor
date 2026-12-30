fn main() {
    // Declaring the commands makes each one need an explicit capability.
    let manifest = tauri_build::AppManifest::new().commands(&[
        "document_open",
        "document_save",
        "environment_check",
        "settings_get",
        "settings_set_quarto_path",
    ]);
    tauri_build::try_build(tauri_build::Attributes::new().app_manifest(manifest))
        .expect("tauri build script failed");
}
