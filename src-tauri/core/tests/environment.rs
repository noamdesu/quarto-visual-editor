//! M0-startup-check and M0-PDF-01-main. Cases with a configured path use Hebrew and
//! Arabic folder names.

use std::fs;
use std::path::{Path, PathBuf};
use std::time::{Duration, Instant};

use qve_core::environment::{self, FONTS};
use qve_core::host::{Host, ToolStatus, Version};
use qve_core::process::{self, PROBE_TIMEOUT};
use qve_core::quarto::{self, Source, Status};
use qve_core::settings::Settings;
use tempfile::TempDir;

const NAMES: [&str; 2] = ["כלי עבודה", "أدوات العمل"];

/// A program that prints `lines` and ends with `code`.
fn program(dir: &Path, name: &str, lines: &[&str], code: i32) -> PathBuf {
    let echo = |line: &&str| {
        if cfg!(windows) {
            format!("echo {line}")
        } else {
            format!("echo '{line}'")
        }
    };
    let mut commands: Vec<String> = lines.iter().map(echo).collect();
    commands.push(if cfg!(windows) {
        format!("exit /b {code}")
    } else {
        format!("exit {code}")
    });
    script(dir, name, &commands)
}

#[cfg(unix)]
fn script(dir: &Path, name: &str, commands: &[String]) -> PathBuf {
    use std::os::unix::fs::PermissionsExt;
    fs::create_dir_all(dir).unwrap();
    let path = dir.join(name);
    // Written by another process. If this one held the file open for writing while a
    // parallel test forked, starting the script could fail with "text file busy".
    let written = std::process::Command::new("sh")
        .args(["-c", "printf '#!/bin/sh\\n%s\\n' \"$2\" > \"$1\"", "sh"])
        .arg(&path)
        .arg(commands.join("\n"))
        .status()
        .unwrap();
    assert!(written.success());
    fs::set_permissions(&path, fs::Permissions::from_mode(0o755)).unwrap();
    path
}

#[cfg(windows)]
fn script(dir: &Path, name: &str, commands: &[String]) -> PathBuf {
    fs::create_dir_all(dir).unwrap();
    let path = dir.join(format!("{name}.cmd"));
    fs::write(&path, format!("@echo off\r\n{}\r\n", commands.join("\r\n"))).unwrap();
    path
}

const NIGHTLY: &str = "2.0.56-nightly.20261229";

fn fake_quarto(dir: &Path, version: &str) -> PathBuf {
    program(dir, "q2", &[&format!("q2 (quarto 2) {version}")], 0)
}

/// Folders where Quarto 2 would look for its tools.
fn host(dirs: &[&Path]) -> Host {
    Host {
        path: Some(std::env::join_paths(dirs).unwrap()),
        ..Host::default()
    }
}

fn configured(path: &Path) -> Settings {
    Settings {
        quarto_path: Some(path.to_path_buf()),
    }
}

fn bundled_fonts() -> PathBuf {
    Path::new(env!("CARGO_MANIFEST_DIR")).join("../resources/fonts")
}

#[test]
fn versions() {
    let v = |text: &str| Version::parse(text).unwrap();
    assert!(v("2.0.56") > v(NIGHTLY), "a release follows its nightlies");
    assert!(v("2.0.57-nightly.20270102") > v("2.0.56"));
    assert!(v("2.0.56-nightly.20261228") < v(NIGHTLY));
    assert!(v("2.0.9") < v(NIGHTLY));
    assert!(v("1.11.10\n") < v(NIGHTLY));
    assert!(v("3.9") < v("3.13"));
    for bad in ["", "2", "banana", "v2.0.56", "99.x.1", "2.0.", "2..1"] {
        assert_eq!(Version::parse(bad), None, "{bad}");
    }
}

#[test]
fn path_detection_uses_the_first_match() {
    for name in NAMES {
        let tmp = TempDir::new().unwrap();
        let [empty, named, second] = ["empty", name, "second"].map(|d| tmp.path().join(d));
        // Quarto 1 is never picked up in place of Quarto 2.
        program(&empty, "quarto", &["1.11.10"], 0);
        let first = fake_quarto(&named, NIGHTLY);
        fake_quarto(&second, "2.1.0");
        let host = host(&[&empty, &named, &second]);
        let q = quarto::check(&Settings::default(), &host, PROBE_TIMEOUT);
        assert_eq!((q.status, q.source), (Status::Ok, Some(Source::Path)));
        assert_eq!(q.path, Some(first));
        assert_eq!(q.version.as_deref(), Some(NIGHTLY));
    }
}

#[test]
fn configured_path_wins_and_is_never_silently_replaced() {
    for name in NAMES {
        let tmp = TempDir::new().unwrap();
        let on_path = tmp.path().join("path");
        fake_quarto(&on_path, NIGHTLY);
        let dir = tmp.path().join(name);
        let check = |p: &Path| quarto::check(&configured(p), &host(&[&on_path]), PROBE_TIMEOUT);

        let good = fake_quarto(&dir.join("good"), "2.1.4");
        let q = check(&good);
        assert_eq!((q.status, q.source), (Status::Ok, Some(Source::Configured)));
        assert_eq!(q.version.as_deref(), Some("2.1.4"));

        let plain = dir.join("plain");
        fs::write(&plain, "x").unwrap();
        for (path, status) in [
            (dir.join("missing"), Status::Missing),
            (dir.clone(), Status::Missing),
            (plain, Status::NotExecutable),
            (program(&dir, "other", &["hello"], 0), Status::NotQuarto),
            (program(&dir, "silent", &[], 0), Status::NotQuarto),
            (
                program(&dir, "fails", &["q2 (quarto 2) 2.1.4"], 3),
                Status::Failed,
            ),
            (program(&dir, "one", &["1.11.10"], 0), Status::TooOld),
            (
                fake_quarto(&dir.join("old"), "2.0.56-nightly.20261228"),
                Status::TooOld,
            ),
        ] {
            let q = check(&path);
            assert_eq!(q.status, status, "{}", path.display());
            assert_eq!(q.path, Some(path));
        }
    }
}

#[test]
fn pandoc_and_typst_are_found_where_quarto_looks() {
    for name in NAMES {
        let tmp = TempDir::new().unwrap();
        let bin = tmp.path().join(name);
        let quarto = fake_quarto(&bin, NIGHTLY);
        let check = |host: &Host| {
            environment::check(&configured(&quarto), &bundled_fonts(), host, PROBE_TIMEOUT)
        };

        let env = check(&host(&[&bin]));
        assert_eq!(env.pandoc.status, ToolStatus::NotFound);
        assert_eq!(env.typst.status, ToolStatus::NotFound);
        assert!(!env.can_render, "Quarto 2 supplies neither");

        let pandoc = program(&bin, "pandoc", &["pandoc 3.13", "Features: +lua"], 0);
        program(&bin, "typst", &["typst 0.15.1 (abc)"], 0);
        let env = check(&host(&[&bin]));
        assert_eq!(env.pandoc.path, Some(pandoc));
        assert_eq!(env.pandoc.version.as_deref(), Some("3.13"));
        assert_eq!(env.typst.version.as_deref(), Some("0.15.1"));
        assert!(env.can_render);

        // Quarto's own variables come first, unless they name no file.
        let old = program(&tmp.path().join("old"), "pandoc", &["pandoc 3.9.9"], 0);
        let env = check(&Host {
            pandoc: Some(old.clone().into()),
            typst: Some(tmp.path().join("nowhere").into()),
            ..host(&[&bin])
        });
        assert_eq!(env.pandoc.status, ToolStatus::TooOld);
        assert_eq!(env.pandoc.path, Some(old));
        assert_eq!(env.typst.status, ToolStatus::Ok);
        assert!(!env.can_render);

        program(&bin, "typst", &["typst 0.15.1"], 1);
        assert_eq!(check(&host(&[&bin])).typst.status, ToolStatus::NotWorking);
    }
}

#[test]
fn programs_start_in_the_directory_they_are_given() {
    for name in NAMES {
        let tmp = TempDir::new().unwrap();
        let dir = tmp.path().join(name);
        let here = script(&dir, "here", &["echo x > here.txt".into()]);
        let out = process::run(&here, &[] as &[&str], &dir, PROBE_TIMEOUT).unwrap();
        assert!(out.success, "{}", out.stderr);
        assert!(dir.join("here.txt").exists());
    }
}

/// A program that starts another and then hangs. Neither may outlive the time limit.
fn hangs_and_is_stopped(name: &str) {
    let tmp = TempDir::new().unwrap();
    let [started, marker] = ["started", "marker"].map(|n| tmp.path().join(n));
    let [s, m] = [started.display(), marker.display()];
    // Windows has no sleep: n pings take n - 1 seconds.
    let commands = if cfg!(windows) {
        let child = format!(r#"echo x> "{s}" & ping -n 4 127.0.0.1 > nul & echo x> "{m}""#);
        [
            format!(r#"start "" /b cmd /c "{child}""#),
            "ping -n 60 127.0.0.1 > nul".into(),
        ]
    } else {
        [
            format!("(touch '{s}'; sleep 3; touch '{m}') &"),
            "sleep 60".into(),
        ]
    };
    let hang = script(&tmp.path().join(name), "quarto", &commands);
    let start = Instant::now();
    let limit = Duration::from_millis(1500);
    let q = quarto::check(&configured(&hang), &Host::default(), limit);
    assert_eq!(q.status, Status::TimedOut);
    assert!(start.elapsed() < Duration::from_millis(2900));
    assert!(started.exists(), "there was no child to stop");
    std::thread::sleep(Duration::from_millis(2500));
    assert!(!marker.exists(), "a child outlived the timeout");
}

#[test]
fn a_hanging_version_command_is_stopped_with_what_it_started() {
    std::thread::scope(|scope| {
        for name in NAMES {
            scope.spawn(move || hangs_and_is_stopped(name));
        }
    });
    assert_eq!(PROBE_TIMEOUT, Duration::from_secs(5));
}

#[test]
fn missing_tools_are_reported_and_disable_only_rendering() {
    let tmp = TempDir::new().unwrap();
    let empty = host(&[tmp.path()]);
    let env = environment::check(
        &Settings::default(),
        &bundled_fonts(),
        &empty,
        PROBE_TIMEOUT,
    );
    assert_eq!(env.quarto.status, Status::NotFound);
    assert_eq!(env.r.path, None);
    assert!(!env.can_render);

    // R without its packages is found, and the gap is visible.
    program(tmp.path(), "Rscript", &["qve:4.6.1", "qve:1.51", "qve:"], 0);
    let env = environment::check(
        &Settings::default(),
        &bundled_fonts(),
        &empty,
        PROBE_TIMEOUT,
    );
    assert_eq!(env.r.version.as_deref(), Some("4.6.1"));
    assert_eq!(env.r.knitr.as_deref(), Some("1.51"));
    assert_eq!(env.r.rmarkdown, None);
}

#[test]
fn a_missing_or_damaged_font_is_named() {
    let tmp = TempDir::new().unwrap();
    for font in FONTS {
        let to = tmp.path().join(font.file);
        fs::create_dir_all(to.parent().unwrap()).unwrap();
        fs::copy(bundled_fonts().join(font.file), to).unwrap();
    }
    assert!(
        environment::check_fonts(tmp.path())
            .iter()
            .all(|f| f.readable)
    );

    fs::remove_file(
        tmp.path()
            .join("NotoSerifHebrew/NotoSerifHebrew-Regular.ttf"),
    )
    .unwrap();
    fs::write(
        tmp.path().join("NotoNaskhArabic/NotoNaskhArabic-Bold.ttf"),
        "",
    )
    .unwrap();
    let broken: Vec<_> = environment::check_fonts(tmp.path())
        .into_iter()
        .filter(|f| !f.readable)
        .map(|f| f.name)
        .collect();
    assert_eq!(broken, ["Noto Serif Hebrew", "Noto Naskh Arabic Bold"]);

    let bin = tmp.path().join(NAMES[1]);
    let quarto = fake_quarto(&bin, NIGHTLY);
    program(&bin, "pandoc", &["pandoc 3.15"], 0);
    program(&bin, "typst", &["typst 0.15.1"], 0);
    let env = environment::check(
        &configured(&quarto),
        tmp.path(),
        &host(&[&bin]),
        PROBE_TIMEOUT,
    );
    assert!(env.can_render, "a missing font must not block rendering");
}

#[test]
fn settings_persist_and_damage_is_not_overwritten() {
    for name in NAMES {
        let tmp = TempDir::new().unwrap();
        let file = tmp.path().join(name).join("settings.json");
        assert_eq!(Settings::load(&file).unwrap(), Settings::default());
        let settings = configured(&tmp.path().join(name).join("quarto"));
        settings.save(&file).unwrap();
        assert_eq!(Settings::load(&file).unwrap(), settings);
        Settings::default().save(&file).unwrap();
        assert_eq!(Settings::load(&file).unwrap(), Settings::default());
        assert_eq!(fs::read_dir(file.parent().unwrap()).unwrap().count(), 1);

        fs::write(&file, "{ broken").unwrap();
        assert!(Settings::load(&file).is_err());
    }
}
