//! Everything the editor does outside the webview. The Tauri commands and the
//! `qve-mcp` server are both thin layers over this crate.

pub mod document;
pub mod environment;
pub mod files;
pub mod host;
pub mod process;
pub mod quarto;
pub mod saved;
pub mod settings;
pub mod tools;
