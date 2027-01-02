//! Drives the real qve-mcp binary over stdio.

use std::io::Write;
use std::path::Path;
use std::process::{Command, Stdio};

use qve_core::tools::{self, Context, DEFINITIONS};
use serde_json::{Value, json};

#[test]
fn every_available_tool_is_implemented_and_no_planned_one_is_listed() {
    let tmp = tempfile::TempDir::new().unwrap();
    let context = Context {
        settings_file: tmp.path().join("settings.json"),
        fonts_dir: tmp.path().into(),
        saved_files: None,
    };
    let all: Value = serde_json::from_str(DEFINITIONS).unwrap();
    for tool in all["tools"].as_array().unwrap() {
        let name = tool["name"].as_str().unwrap();
        let result = tools::call(&context, name, &json!({ "path": null }));
        let implemented = result != Err(format!("unknown tool: {name}"));
        assert_eq!(implemented, tool["status"] == "available", "{name}");
    }
}

#[test]
fn stdio_session() {
    let tmp = tempfile::TempDir::new().unwrap();
    let fonts = Path::new(env!("CARGO_MANIFEST_DIR")).join("../resources/fonts");
    let mut server = Command::new(env!("CARGO_BIN_EXE_qve-mcp"))
        .arg("--settings")
        .arg(tmp.path().join("הגדרות/settings.json"))
        .arg("--fonts")
        .arg(fonts)
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .spawn()
        .unwrap();
    // Absolute on every platform, and not there.
    let missing = tmp.path().join("אין").join("quarto");
    let call = |id: u32, name: &str, args: Value| json!({ "jsonrpc": "2.0", "id": id, "method": "tools/call", "params": { "name": name, "arguments": args } });
    let messages = [
        json!({ "jsonrpc": "2.0", "id": 1, "method": "initialize", "params": { "protocolVersion": "2025-03-26" } }),
        json!({ "jsonrpc": "2.0", "method": "notifications/initialized" }),
        json!({ "jsonrpc": "2.0", "id": 2, "method": "tools/list" }),
        call(3, "settings_set_quarto_path", json!({ "path": missing })),
        call(4, "environment_check", json!({})),
        call(5, "settings_set_quarto_path", json!({ "path": "relative" })),
        json!({ "jsonrpc": "2.0", "id": 6, "method": "nope" }),
    ];
    let mut stdin = server.stdin.take().unwrap();
    for message in messages {
        writeln!(stdin, "{message}").unwrap();
    }
    writeln!(stdin, "not json").unwrap();
    drop(stdin);

    let out = server.wait_with_output().unwrap();
    let replies: Vec<Value> = String::from_utf8(out.stdout)
        .unwrap()
        .lines()
        .map(|l| serde_json::from_str(l).unwrap())
        .collect();
    assert_eq!(replies.len(), 7, "the notification gets no reply");
    assert_eq!(replies[0]["result"]["protocolVersion"], "2025-03-26");
    assert_eq!(replies[1]["result"]["tools"].as_array().unwrap().len(), 6);
    assert_eq!(
        replies[2]["result"]["structuredContent"]["quartoPath"],
        json!(missing)
    );
    let report = &replies[3]["result"]["structuredContent"];
    assert_eq!(report["quarto"]["status"], "missing");
    assert_eq!(report["quarto"]["path"], json!(missing));
    assert_eq!(replies[4]["result"]["isError"], true);
    assert_eq!(replies[5]["error"]["code"], -32601);
    assert_eq!(replies[6]["error"]["code"], -32700);
}

/// Uses the real R, with a home folder whose `.Renviron` adds a library and whose
/// `.Rprofile` prints something.
#[test]
fn r_packages_in_a_library_set_by_renviron_are_found() {
    let home = tempfile::TempDir::new().unwrap();
    let library = home.path().join("ספרייה");
    for package in ["knitr", "rmarkdown"] {
        let dir = library.join(package);
        std::fs::create_dir_all(&dir).unwrap();
        let description = format!(
            "Package: {package}\nVersion: 99.1\nBuilt: R 4.0.0; ; 2026-01-01 00:00:00 UTC; unix\n"
        );
        std::fs::write(dir.join("DESCRIPTION"), description).unwrap();
    }
    // R reads a backslash there as an escape, on Windows too.
    let library = library.to_str().unwrap().replace('\\', "/");
    let renviron = format!("R_LIBS_USER='{library}'\n");
    std::fs::write(home.path().join(".Renviron"), renviron).unwrap();
    std::fs::write(home.path().join(".Rprofile"), "cat('welcome\\n')\n").unwrap();

    let mut command = Command::new(env!("CARGO_BIN_EXE_qve-mcp"));
    // Git sets this for its hooks on Windows, to a value with which R there can't read a Hebrew path.
    #[cfg(windows)]
    command.env_remove("LC_CTYPE");
    let mut server = command
        .arg("--settings")
        .arg(home.path().join("settings.json"))
        .arg("--fonts")
        .arg(home.path())
        .env("HOME", home.path())
        .env_remove("R_USER")
        .env_remove("R_LIBS_USER")
        .env_remove("R_ENVIRON_USER")
        .env_remove("R_PROFILE_USER")
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .spawn()
        .unwrap();
    let request = json!({ "jsonrpc": "2.0", "id": 1, "method": "tools/call", "params": { "name": "environment_check" } });
    writeln!(server.stdin.take().unwrap(), "{request}").unwrap();
    let out = server.wait_with_output().unwrap();
    let reply: Value = serde_json::from_slice(&out.stdout).unwrap();
    let r = &reply["result"]["structuredContent"]["r"];
    assert_eq!(r["knitr"], "99.1", "{r}");
    assert_eq!(r["rmarkdown"], "99.1", "{r}");
}
