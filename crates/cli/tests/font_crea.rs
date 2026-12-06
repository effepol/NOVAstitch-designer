//! NOVAstitch (module 0, for module t; Architect, 06/12): `novastitch font crea`.
//! - Built without the font engine (a plain cargo build or cargo test): a clear message, exit code 1,
//!   nothing written.
//! - Built with it (NOVASTITCH_FONT_CREA, as the cli job of build.yml and the Test workflow do): the font
//!   folder from SVG outlines (font.json, ltr.svg, preview.png, LICENSE, rapporto.txt), exit code 0;
//!   the script's exit codes passed on as they are (1 no licence, nothing written; 2 --rigoroso with
//!   warnings); no Node that works: a clear message.
//! - `convert` never needs Node, either way.

use std::path::{Path, PathBuf};
use std::process::{Command, Output};

fn folder(name: &str) -> PathBuf {
    let d = std::env::temp_dir().join(format!("nova-font-crea-{name}-{}", std::process::id()));
    let _ = std::fs::remove_dir_all(&d);
    std::fs::create_dir_all(&d).unwrap();
    d
}

fn novastitch(dir: &Path, args: &[&str]) -> Command {
    let mut c = Command::new(env!("CARGO_BIN_EXE_novastitch"));
    c.current_dir(dir).args(args);
    c
}

fn text(o: &Output) -> String {
    format!("{}{}", String::from_utf8_lossy(&o.stdout), String::from_utf8_lossy(&o.stderr))
}

const SVG: &str = r##"<svg xmlns="http://www.w3.org/2000/svg" width="20mm" height="20mm" viewBox="0 0 20 20"><rect x="2" y="2" width="16" height="16" fill="#336699"/></svg>"##;

#[test]
fn convert_does_not_need_node() {
    let dir = folder("convert");
    std::fs::write(dir.join("quadro.svg"), SVG).unwrap();
    // no PATH at all: no Node to find
    let out = novastitch(&dir, &["convert", "quadro.svg", "quadro.dst"]).env("PATH", "").env_remove("NOVASTITCH_NODE").output().unwrap();
    assert!(out.status.success(), "convert works without Node: {}", text(&out));
    assert!(dir.join("quadro.dst").metadata().unwrap().len() > 0);
}

#[test]
fn usage_names_font_crea() {
    let out = novastitch(&std::env::temp_dir(), &[]).output().unwrap();
    assert!(text(&out).contains("novastitch font crea --sorgente"), "{}", text(&out));
}

#[cfg(not(font_crea))]
#[test]
fn without_the_engine_font_crea_says_so() {
    let dir = folder("none");
    let out = novastitch(&dir, &["font", "crea", "--sorgente", "x.ttf", "--uscita", "fuori"]).output().unwrap();
    let msg = text(&out);
    assert_eq!(out.status.code(), Some(1), "exit code 1: {msg}");
    assert!(msg.contains("without the font engine") && msg.contains("font crea") && msg.contains("cli-v"), "a clear message: {msg}");
    assert!(!dir.join("fuori").exists(), "nothing written");
}

#[cfg(font_crea)]
mod with_the_engine {
    use super::*;

    /// Outlines of an I and an L, one SVG each (mm, y down), as module k's test k.54.
    fn sources(dir: &Path) -> PathBuf {
        let src = dir.join("contorni");
        std::fs::create_dir_all(&src).unwrap();
        let svg = |d: &str| format!(r#"<svg xmlns="http://www.w3.org/2000/svg" width="100mm" height="100mm" viewBox="0 0 100 100"><path d="{d}" style="fill:#000"/></svg>"#);
        std::fs::write(src.join("I.svg"), svg("M10 10H15V30H10Z")).unwrap();
        std::fs::write(src.join("L.svg"), svg("M10 10H15V25H25V30H10Z")).unwrap();
        src
    }

    const SPEC: &str = r#"{
  "specifiche": 1,
  "nome": "Prova SVG",
  "altezzaMaiuscole": 15,
  "caratteri": ["I", "L"],
  "punto": { "tipo": "satin", "satin": {} },
  "licenza": { "nome": "CC0", "autore": true },
  "lettere": { "L": { "tagli": [[[10, 25], [15, 25]]], "inizio": [12.5, 10], "fine": [25, 27.5] } }
}
"#;

    #[test]
    fn the_font_folder_is_made() {
        let dir = folder("made");
        let src = sources(&dir);
        std::fs::write(dir.join("spec.json"), SPEC).unwrap();
        let out = novastitch(&dir, &["font", "crea", "--sorgente", src.to_str().unwrap(), "--specifiche", "spec.json", "--uscita", "font", "--lingua", "en"]).output().unwrap();
        let msg = text(&out);
        assert_eq!(out.status.code(), Some(0), "exit code 0: {msg}");
        for f in ["font.json", "ltr.svg", "preview.png", "LICENSE", "rapporto.txt"] {
            assert!(dir.join("font").join(f).is_file(), "{f} written: {msg}");
        }
        let json = std::fs::read_to_string(dir.join("font/font.json")).unwrap();
        assert!(json.contains("Prova SVG"), "font.json names the font");
        assert_eq!(std::fs::read_to_string(dir.join("font/rapporto.txt")).unwrap().trim(), String::from_utf8_lossy(&out.stdout).trim(), "the report on stdout too");
    }

    #[test]
    fn the_exit_codes_are_the_scripts() {
        let dir = folder("codes");
        let src = sources(&dir);
        // no licence: 1, nothing written
        let out = novastitch(&dir, &["font", "crea", "--sorgente", src.to_str().unwrap(), "--uscita", "senza", "--lingua", "it"]).output().unwrap();
        let msg = text(&out);
        assert_eq!(out.status.code(), Some(1), "no licence: exit code 1: {msg}");
        assert!(msg.contains("licenza"), "the message says why: {msg}");
        assert!(!dir.join("senza").exists(), "nothing written");
        // warnings (specifications left to their defaults) with --rigoroso: 2, the font written all the same
        std::fs::write(dir.join("poche.json"), r#"{ "licenza": { "nome": "CC0", "autore": true }, "caratteri": ["I", "L"] }"#).unwrap();
        let out = novastitch(&dir, &["font", "crea", "--sorgente", src.to_str().unwrap(), "--specifiche", "poche.json", "--uscita", "rigoroso", "--rigoroso"]).output().unwrap();
        assert_eq!(out.status.code(), Some(2), "--rigoroso with warnings: exit code 2: {}", text(&out));
        assert!(dir.join("rigoroso/font.json").is_file());
    }

    #[test]
    fn without_node_a_clear_message() {
        let dir = folder("nonode");
        let out = novastitch(&dir, &["font", "crea", "--sorgente", "x", "--uscita", "fuori"]).env("NOVASTITCH_NODE", dir.join("no-node")).output().unwrap();
        let msg = text(&out);
        assert_eq!(out.status.code(), Some(1), "{msg}");
        assert!(msg.contains("Node 20 or newer"), "{msg}");
        assert!(!dir.join("fuori").exists());
    }
}
