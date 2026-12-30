//! Opening and saving documents through the tool surface.

use std::path::{Path, PathBuf};

use qve_core::tools::{self, Context};
use serde_json::{Value, json};
use tempfile::TempDir;

fn call(name: &str, args: Value) -> Result<Value, String> {
    let context = Context {
        settings_file: "/nonexistent/settings.json".into(),
        fonts_dir: "/nonexistent".into(),
    };
    tools::call(&context, name, &args)
}

fn file(dir: &TempDir, name: &str, bytes: &[u8]) -> PathBuf {
    let path = dir.path().join(name);
    std::fs::create_dir_all(path.parent().unwrap()).unwrap();
    std::fs::write(&path, bytes).unwrap();
    path
}

#[test]
fn opening_returns_the_exact_text_and_its_sha256() {
    let dir = TempDir::new().unwrap();
    for name in ["מחקר/פרק א.qmd", "بحث/فصل١.qmd"] {
        let path = file(
            &dir,
            name,
            "\u{feff}abc\r\nשָׁלוֹם مرحبًا \u{200f}\t \r\n".as_bytes(),
        );
        let opened = call("document_open", json!({ "path": path })).unwrap();
        assert_eq!(opened["path"], json!(path));
        assert_eq!(opened["text"], "\u{feff}abc\r\nשָׁלוֹם مرحبًا \u{200f}\t \r\n");
    }
    // The published SHA-256 test vector for "abc".
    let path = file(&dir, "abc.qmd", b"abc");
    assert_eq!(
        call("document_open", json!({ "path": path })).unwrap()["hash"],
        "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
    );
}

fn open(path: &Path) -> Value {
    call("document_open", json!({ "path": path })).unwrap()
}

#[test]
fn opening_brings_the_metadata_the_document_inherits_outermost_first() {
    for name in ["פרק.qmd", "فصل.qmd"] {
        let dir = TempDir::new().unwrap();
        let inherited = |path: &Path| open(path)["projectMetadata"].clone();
        let path = file(&dir, &format!("a/b/{name}"), b"x");
        assert_eq!(inherited(&path), json!([]));

        // Outside a project, only the document's own folder counts.
        file(&dir, "a/_metadata.yml", b"lang: ur");
        file(&dir, "a/b/_metadata.yaml", b"dir: rtl");
        assert_eq!(inherited(&path), json!(["dir: rtl"]));

        file(&dir, "_quarto.yml", b"lang: fa");
        file(&dir, "a/_quarto.yaml", "lang: he # עברית عربية".as_bytes());
        let layers = json!(["lang: he # עברית عربية", "lang: ur", "dir: rtl"]);
        assert_eq!(inherited(&path), layers, "the nearest project");

        // Of the two spellings Quarto takes .yml. One that can't be read must not keep the document closed.
        file(&dir, "a/_quarto.yml", b"lang: ar");
        file(&dir, "a/_metadata.yml", b"caf\xe9");
        assert_eq!(inherited(&path), json!(["lang: ar", "dir: rtl"]));
    }
}

fn save(path: &Path, text: &Value, expected: &Value) -> Result<Value, String> {
    call(
        "document_save",
        json!({ "path": path, "text": text, "expectedHash": expected }),
    )
}

/// The names of everything in a folder, to catch leftover temporary files.
fn names(dir: &Path) -> Vec<String> {
    let mut names: Vec<String> = std::fs::read_dir(dir)
        .unwrap()
        .map(|e| e.unwrap().file_name().into_string().unwrap())
        .collect();
    names.sort();
    names
}

#[test]
fn every_corpus_file_opens_and_saves_byte_for_byte() {
    let corpus = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../fixtures/corpus");
    let names = names(&corpus);
    assert!(names.len() >= 30, "only {} files", names.len());
    for folder in ["מחקר", "بحث"] {
        let dir = TempDir::new().unwrap();
        for name in &names {
            let original = std::fs::read(corpus.join(name)).unwrap();
            let path = file(&dir, &format!("{folder}/{name}"), &original);
            let opened = open(&path);
            let saved = save(&path, &opened["text"], &opened["hash"]).unwrap();
            assert_eq!(std::fs::read(&path).unwrap(), original, "{name}");
            assert_eq!(saved["hash"], opened["hash"], "{name}");
        }
    }
}

#[test]
fn saving_again_uses_the_hash_the_last_save_returned() {
    let dir = TempDir::new().unwrap();
    let path = file(&dir, "פרק.qmd", "ישן".as_bytes());
    let first = save(&path, &json!("חדש"), &open(&path)["hash"]).unwrap();
    save(&path, &json!("جديد"), &first["hash"]).unwrap();
    assert_eq!(std::fs::read_to_string(&path).unwrap(), "جديد");
    assert_eq!(names(dir.path()), ["פרק.qmd"]);
}

#[test]
fn saving_refuses_a_file_that_no_longer_matches() {
    let dir = TempDir::new().unwrap();
    for name in ["פרק.qmd", "فصل.qmd"] {
        let path = file(&dir, name, b"opened");
        let hash = open(&path)["hash"].clone();
        std::fs::write(&path, "שונה مختلف").unwrap();
        let error = save(&path, &json!("mine"), &hash).unwrap_err();
        assert!(error.contains("changed"), "{error}");
        assert_eq!(std::fs::read_to_string(&path).unwrap(), "שונה مختلف");

        // This version can't be opened for a comparison, so the refusal has to say why.
        std::fs::write(&path, b"caf\xe9").unwrap();
        let error = save(&path, &json!("mine"), &hash).unwrap_err();
        assert!(
            error.contains("changed") && error.contains("UTF-8"),
            "{error}"
        );
        assert_eq!(std::fs::read(&path).unwrap(), b"caf\xe9");

        std::fs::remove_file(&path).unwrap();
        let error = save(&path, &json!("mine"), &hash).unwrap_err();
        assert!(error.contains("no longer exists"), "{error}");
        assert!(!path.exists(), "a deleted file must not come back silently");
    }
}

#[test]
fn without_an_expected_hash_saving_only_creates() {
    let dir = TempDir::new().unwrap();
    for name in ["חדש.qmd", "جديد.qmd"] {
        let path = dir.path().join(name);
        save(&path, &json!("ראשון أول"), &Value::Null).unwrap();
        save(&path, &json!("second"), &Value::Null).unwrap_err();
        assert_eq!(std::fs::read_to_string(&path).unwrap(), "ראשון أول");
    }
}

#[test]
fn only_absolute_qmd_text_files_are_touched() {
    let dir = TempDir::new().unwrap();
    let notes = file(&dir, "הערות.txt", b"private");
    let latin1 = file(&dir, "قديم.qmd", b"caf\xe9");
    let folder = dir.path().join("תיקייה.qmd");
    std::fs::create_dir(&folder).unwrap();
    for path in [&notes, &latin1, &folder, Path::new("relative.qmd")] {
        call("document_open", json!({ "path": path })).unwrap_err();
    }
    save(&notes, &json!("x"), &Value::Null).unwrap_err();
    assert_eq!(std::fs::read(&notes).unwrap(), b"private");
}

#[cfg(unix)]
#[test]
fn saving_keeps_permissions_and_links_and_respects_read_only() {
    use std::os::unix::fs::{PermissionsExt, symlink};
    for name in ["פרק.qmd", "فصل.qmd"] {
        let dir = TempDir::new().unwrap();
        let path = file(&dir, &format!("real/{name}"), b"old");
        std::fs::set_permissions(&path, PermissionsExt::from_mode(0o640)).unwrap();
        let link = dir.path().join("קישור.qmd");
        symlink(&path, &link).unwrap();
        save(&link, &json!("new"), &open(&link)["hash"]).unwrap();
        assert!(link.is_symlink());
        assert_eq!(std::fs::read(&path).unwrap(), b"new");
        let mode = || path.metadata().unwrap().permissions().mode() & 0o777;
        assert_eq!(mode(), 0o640);

        std::fs::set_permissions(&path, PermissionsExt::from_mode(0o440)).unwrap();
        save(&path, &json!("newer"), &open(&path)["hash"]).unwrap_err();
        assert_eq!(std::fs::read(&path).unwrap(), b"new");

        // A link to a file that is gone stays a link.
        std::fs::remove_file(&path).unwrap();
        save(&link, &json!("new"), &Value::Null).unwrap_err();
        assert!(link.is_symlink());
    }
}

/// A real failure part way through: the kernel stops the server's writes at 64 KiB.
#[cfg(unix)]
#[test]
fn a_write_that_fails_part_way_leaves_the_previous_file() {
    use std::io::Write;
    use std::os::unix::process::CommandExt;
    use std::process::{Command, Stdio};

    for name in ["פרק.qmd", "فصل.qmd"] {
        let dir = TempDir::new().unwrap();
        let path = file(&dir, name, "המקור الأصل".as_bytes());
        let mut command = Command::new(env!("CARGO_BIN_EXE_qve-mcp"));
        command
            .args(["--settings", "/nonexistent", "--fonts", "/nonexistent"])
            .stdin(Stdio::piped())
            .stdout(Stdio::piped());
        // SAFETY: both calls are async-signal-safe and touch only the child.
        unsafe {
            command.pre_exec(|| {
                let limit = libc::rlimit {
                    rlim_cur: 65536,
                    rlim_max: 65536,
                };
                libc::signal(libc::SIGXFSZ, libc::SIG_IGN);
                libc::setrlimit(libc::RLIMIT_FSIZE, &limit);
                Ok(())
            });
        }
        let mut server = command.spawn().unwrap();
        let request = json!({ "jsonrpc": "2.0", "id": 1, "method": "tools/call", "params": {
            "name": "document_save",
            "arguments": { "path": path, "text": "ש".repeat(100_000), "expectedHash": open(&path)["hash"] },
        } });
        writeln!(server.stdin.take().unwrap(), "{request}").unwrap();
        let out = server.wait_with_output().unwrap();
        let reply: Value = serde_json::from_slice(&out.stdout).unwrap();
        assert_eq!(reply["result"]["isError"], true, "{reply}");
        assert!(reply.to_string().contains("too large"), "{reply}");
        assert_eq!(std::fs::read_to_string(&path).unwrap(), "המקור الأصل");
        assert_eq!(names(dir.path()), [name], "no temporary file is left");
    }
}
