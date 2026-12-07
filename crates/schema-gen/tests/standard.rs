//! The schema is the NSD standard's (decision of 04/12): our schema/core.schema.json
//! and schema/nsd.schema.json are byte for byte the ones of effepol/nsd-format,
//! folder schema/, at a fixed commit. A change of the model goes first through a
//! pull request on the standard; then this commit moves forward.
//!
//! The files are fetched with git at the commit below (the CI has the network);
//! NSD_FORMAT_DIR may point to a local checkout instead.

use std::path::{Path, PathBuf};
use std::process::Command;

/// effepol/nsd-format, main with PR #4 (version, threads, objects and nova required, version 1), PR #6 (descriptions name core.schema.json), PR #17 (lettering: TextSpec.letter, glyph, nova), PR #18 (letter from 1; manual start or end), PR #19 (each anyOf alternative declares its field, for strict validators), PR #21 (SplitGroup.underlay; TextSpec.font described) and PR #24 (MachineSettings.sewThrough; trimDistance 10 by default).
pub const NSD_FORMAT_COMMIT: &str = "5286f46e99228c43304c311e4fe7d24313362246";
const NSD_FORMAT_URL: &str = "https://github.com/effepol/nsd-format.git";

fn root() -> PathBuf {
    PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../..")
}

fn git(dir: &Path, args: &[&str]) -> Vec<u8> {
    let out = Command::new("git").current_dir(dir).args(args).output().expect("git runs");
    assert!(out.status.success(), "git {args:?}: {}", String::from_utf8_lossy(&out.stderr));
    out.stdout
}

/// The standard's file at the fixed commit.
fn standard(file: &str) -> Vec<u8> {
    if let Ok(dir) = std::env::var("NSD_FORMAT_DIR") {
        return git(Path::new(&dir), &["show", &format!("{NSD_FORMAT_COMMIT}:schema/{file}")]);
    }
    let dir = std::env::temp_dir().join(format!("nsd-format-{NSD_FORMAT_COMMIT}"));
    if !dir.join(".git").is_dir() || Command::new("git").current_dir(&dir).args(["cat-file", "-e", &format!("{NSD_FORMAT_COMMIT}^{{commit}}")]).status().map(|s| !s.success()).unwrap_or(true) {
        std::fs::create_dir_all(&dir).unwrap();
        git(&dir, &["init", "-q"]);
        git(&dir, &["fetch", "-q", "--depth", "1", NSD_FORMAT_URL, NSD_FORMAT_COMMIT]);
    }
    git(&dir, &["show", &format!("{NSD_FORMAT_COMMIT}:schema/{file}")])
}

#[test]
fn our_two_schemas_are_the_standards() {
    for file in ["core.schema.json", "nsd.schema.json"] {
        let ours = std::fs::read(root().join("schema").join(file)).unwrap_or_else(|e| panic!("schema/{file}: {e}"));
        let theirs = standard(file);
        assert!(
            ours == theirs,
            "schema/{file} differs from effepol/nsd-format {NSD_FORMAT_COMMIT}: a change of the model goes first through a pull request on the standard"
        );
    }
}

#[test]
fn the_identifiers_are_the_standards() {
    assert_eq!(nova_schema_gen::CORE_ID, "urn:nsd:schema:core");
    assert_eq!(nova_schema_gen::CORE_PATH, "schema/core.schema.json");
}
