//! NOVAstitch (module 0, request of 25/11): the command is `novastitch`, and
//! its help speaks of `novastitch`, not Filum's `filum`.

use std::process::Command;

#[test]
fn the_command_is_novastitch_and_its_help_says_so() {
    let out = Command::new(env!("CARGO_BIN_EXE_novastitch")).output().unwrap();
    let help = String::from_utf8_lossy(&out.stderr);
    assert!(!out.status.success(), "no command: the help, and a failure");
    // NOVAstitch (contract rev 2208): the version is the build's name, the one in Cargo.toml
    let first = format!("novastitch {} (NOVAstitch Designer)", env!("CARGO_PKG_VERSION"));
    assert!(help.starts_with(&first), "the help names the command and its version: {help}");
    for cmd in ["convert <in> <out>", "info <file>", "optimize <in> <out>", "digitize <image> <out>", "formats", "mcp"] {
        assert!(help.contains(&format!("novastitch {cmd}")), "the help shows `novastitch {cmd}`: {help}");
    }
    assert!(!help.contains("filum "), "no `filum` command in the help: {help}");
}

#[test]
fn the_source_and_the_guide_name_no_filum_command() {
    let src = include_str!("../src/main.rs");
    assert!(!src.lines().filter(|l| l.starts_with("//! ")).any(|l| l.starts_with("//! filum ")), "the examples at the top use `novastitch`");
    let guide = include_str!("../COMMAND-LINE.md");
    assert!(!guide.contains("filum convert") && !guide.contains("filum info") && !guide.contains("filum formats"), "the guide uses `novastitch`");
}

#[test]
fn the_guide_and_the_help_explain_mcp() {
    // NOVAstitch module p (06/12): `novastitch mcp` is in the guide, with what it is for
    let guide = include_str!("../COMMAND-LINE.md");
    assert!(guide.contains("novastitch mcp\n"), "in the guide's list of commands");
    assert!(guide.contains("### mcp"), "a section of its own");
    for what in ["Preferences ▸ Assisted", "ASSISTENTE", "stdin"] {
        assert!(guide.contains(what), "the guide says {what}");
    }
}
