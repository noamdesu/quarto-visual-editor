//! MCP server over stdio: one JSON-RPC message per line.
//!
//! Usage: qve-mcp --settings <file> --fonts <dir>

use std::io::{BufRead, Write};
use std::path::PathBuf;

use qve_core::tools::{self, Context};
use serde_json::{Value, json};

const PROTOCOLS: [&str; 3] = ["2025-06-18", "2025-03-26", "2024-11-05"];

fn main() {
    let Some(context) = parse_args() else {
        eprintln!("usage: qve-mcp --settings <file> --fonts <dir>");
        std::process::exit(2);
    };
    let mut out = std::io::stdout().lock();
    for line in std::io::stdin().lock().lines() {
        let Ok(line) = line else { break };
        if line.trim().is_empty() {
            continue;
        }
        let reply = match serde_json::from_str::<Value>(&line) {
            Ok(message) => handle(&context, &message),
            Err(e) => Some(error(Value::Null, -32700, &e.to_string())),
        };
        if let Some(reply) = reply
            && writeln!(out, "{reply}").and_then(|()| out.flush()).is_err()
        {
            break;
        }
    }
}

fn parse_args() -> Option<Context> {
    let mut args = std::env::args_os().skip(1);
    let (mut settings, mut fonts) = (None, None);
    while let Some(flag) = args.next() {
        let value = PathBuf::from(args.next()?);
        match flag.to_str()? {
            "--settings" => settings = Some(value),
            "--fonts" => fonts = Some(value),
            _ => return None,
        }
    }
    Some(Context {
        settings_file: settings?,
        fonts_dir: fonts?,
        // Only what the user saves in the app is theirs. An agent's file must not pass for one.
        saved_files: None,
    })
}

fn error(id: Value, code: i32, message: &str) -> Value {
    json!({ "jsonrpc": "2.0", "id": id, "error": { "code": code, "message": message } })
}

/// Notifications (no id) get no reply.
fn handle(context: &Context, message: &Value) -> Option<Value> {
    let id = message.get("id")?.clone();
    let params = &message["params"];
    let result = match message["method"].as_str().unwrap_or("") {
        "initialize" => {
            let asked = params["protocolVersion"].as_str().unwrap_or("");
            let version = PROTOCOLS
                .iter()
                .find(|p| **p == asked)
                .unwrap_or(&PROTOCOLS[0]);
            json!({
                "protocolVersion": version,
                "capabilities": { "tools": {} },
                "serverInfo": { "name": "quarto-visual-editor", "version": env!("CARGO_PKG_VERSION") },
            })
        }
        "ping" => json!({}),
        "tools/list" => json!({ "tools": tools::available() }),
        "tools/call" => {
            let name = params["name"].as_str().unwrap_or("");
            match tools::call(context, name, &params["arguments"]) {
                Ok(value) => json!({
                    "content": [{ "type": "text", "text": value.to_string() }],
                    "structuredContent": value,
                }),
                Err(text) => json!({
                    "content": [{ "type": "text", "text": text }],
                    "isError": true,
                }),
            }
        }
        _ => return Some(error(id, -32601, "method not found")),
    };
    Some(json!({ "jsonrpc": "2.0", "id": id, "result": result }))
}
