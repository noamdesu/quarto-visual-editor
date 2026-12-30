//! The tool surface defined in `mcp/tools.json`, dispatched by name.

use std::path::PathBuf;

use serde_json::{Value, json};

use crate::environment;
use crate::host::Host;
use crate::process::PROBE_TIMEOUT;
use crate::settings::Settings;

pub const DEFINITIONS: &str = include_str!("../../../mcp/tools.json");

/// Where this installation keeps its settings and bundled fonts.
#[derive(Debug, Clone)]
pub struct Context {
    pub settings_file: PathBuf,
    pub fonts_dir: PathBuf,
}

/// Definitions of the tools this build implements, in MCP `tools/list` form.
pub fn available() -> Vec<Value> {
    let all: Value = serde_json::from_str(DEFINITIONS).expect("mcp/tools.json is valid JSON");
    all["tools"]
        .as_array()
        .expect("mcp/tools.json has a tools array")
        .iter()
        .filter(|t| t["status"] == "available")
        .map(|t| {
            json!({
                "name": t["name"],
                "description": t["description"],
                "inputSchema": t["inputSchema"],
            })
        })
        .collect()
}

pub fn call(context: &Context, name: &str, args: &Value) -> Result<Value, String> {
    let load = || {
        Settings::load(&context.settings_file)
            .map_err(|e| format!("{}: {e}", context.settings_file.display()))
    };
    match name {
        "environment_check" => {
            let report = environment::check(
                &load()?,
                &context.fonts_dir,
                &Host::from_env(),
                PROBE_TIMEOUT,
            );
            serde_json::to_value(report).map_err(|e| e.to_string())
        }
        "settings_get" => serde_json::to_value(load()?).map_err(|e| e.to_string()),
        "settings_set_quarto_path" => {
            let path = match args.get("path") {
                Some(Value::Null) => None,
                Some(Value::String(text)) => {
                    let path = PathBuf::from(text);
                    if !path.is_absolute() {
                        return Err("path must be absolute".into());
                    }
                    Some(path)
                }
                _ => return Err("path must be a string or null".into()),
            };
            let mut settings = load()?;
            settings.quarto_path = path;
            settings
                .save(&context.settings_file)
                .map_err(|e| format!("{}: {e}", context.settings_file.display()))?;
            serde_json::to_value(settings).map_err(|e| e.to_string())
        }
        _ => Err(format!("unknown tool: {name}")),
    }
}
