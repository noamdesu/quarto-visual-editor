//! The tool surface defined in `mcp/tools.json`, dispatched by name.

use std::path::{Path, PathBuf};

use serde_json::{Value, json};

use crate::document;
use crate::environment;
use crate::host::Host;
use crate::process::PROBE_TIMEOUT;
use crate::saved;
use crate::settings::Settings;

pub const DEFINITIONS: &str = include_str!("../../../mcp/tools.json");

/// Where this installation keeps its settings, bundled fonts and record of saved files.
#[derive(Debug, Clone)]
pub struct Context {
    pub settings_file: PathBuf,
    pub fonts_dir: PathBuf,
    /// Where saves are recorded. `None` records nothing.
    pub saved_files: Option<PathBuf>,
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
    let load = || Settings::load(&context.settings_file).map_err(|e| at(&context.settings_file, e));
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
                .map_err(|e| at(&context.settings_file, e))?;
            serde_json::to_value(settings).map_err(|e| e.to_string())
        }
        "document_open" => {
            let path = document_path(args)?;
            let opened = document::open(&path).map_err(|e| at(&path, e))?;
            serde_json::to_value(opened).map_err(|e| e.to_string())
        }
        "document_save" => {
            let path = document_path(args)?;
            let expected = match &args["expectedHash"] {
                Value::Null if args.get("expectedHash").is_some() => None,
                _ => Some(text(args, "expectedHash")?),
            };
            let hash =
                document::save(&path, text(args, "text")?, expected).map_err(|e| at(&path, e))?;
            // The document is saved by now, whatever becomes of the record.
            let problem = context.saved_files.as_deref().and_then(|record| {
                let problem = saved::record(record, &path, &hash).err()?;
                Some(at(record, problem))
            });
            Ok(json!({ "hash": hash, "notRecorded": problem }))
        }
        "document_save_target" => {
            let current = args["current"].as_str().map(Path::new);
            let chosen = absolute_path(args)?;
            let target = document::save_target(&chosen, current).map_err(|e| at(&chosen, e))?;
            serde_json::to_value(target).map_err(|e| e.to_string())
        }
        _ => Err(format!("unknown tool: {name}")),
    }
}

fn at(path: &Path, error: std::io::Error) -> String {
    format!("{}: {error}", path.display())
}

fn text<'a>(args: &'a Value, name: &str) -> Result<&'a str, String> {
    args[name]
        .as_str()
        .ok_or_else(|| format!("{name} must be a string"))
}

/// Documents are the only files these tools touch.
fn document_path(args: &Value) -> Result<PathBuf, String> {
    let path = absolute_path(args)?;
    if !document::is_document(&path) {
        return Err(format!("{}: this is not a .qmd file", path.display()));
    }
    Ok(path)
}

fn absolute_path(args: &Value) -> Result<PathBuf, String> {
    let path = PathBuf::from(text(args, "path")?);
    if !path.is_absolute() {
        return Err("path must be absolute".into());
    }
    Ok(path)
}
