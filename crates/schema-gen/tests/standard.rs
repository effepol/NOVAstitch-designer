//! The schema is the NSD standard's (decision of 04/12): our schema/core.schema.json
//! and schema/nsd.schema.json are byte for byte the ones of effepol/nsd-format,
//! folder schema/, at a fixed commit. A change of the model goes first through a
//! pull request on the standard; then this commit moves forward.
//!
//! The files are fetched with git at the commit below (the CI has the network);
//! NSD_FORMAT_DIR may point to a local checkout instead.

use std::path::{Path, PathBuf};
use std::process::Command;

/// effepol/nsd-format 3d15668, on main: the description of sewnFor says a thread heavier than No. 40 keeps its own
/// factor (board B183, B184), in nsd.schema.json only; fields, examples and validity are the same. Before it (43734bd): an object's nova.sewnFor, the thread its values were written for, and a font's
/// threads with the same nova block as a design's, yarn included (SPEC §6.4, board B176–B181, PR #53), in nsd.schema.json
/// only; core.schema.json is the same. Before it (795420e): the optimizer's visitStep (SPEC §8, contract rev 3025, 3028, PR #52) and a thread's nova.yarn
/// (SPEC §6.3, §6.4), in nsd.schema.json only; core.schema.json is the same. Before it (8403fa0): an object's nova.ext, other programs' data for one object under namespaced keys
/// (SPEC §9, board B145, PR #49), in nsd.schema.json only; core.schema.json is the same. Before it (532c0e3): a font's and an object's noOptimize (contract rev 2756, 2757, PR #48), after a satin
/// column sewn in stretches, span.fromPairs, toPairs, fromAt, toAt (SPEC §8, §16, contract rev 2646, PR #47). Before them
/// (b837102): one commit for both schemas (contract rev 2362). What a font's recipe changed
/// on a piece of a letter, objects[].nova.letterPiece (SPEC §8, contract rev 2524, PR #44), in nsd.schema.json only.
/// Before it (73f0c78) the font files (SPEC §16, contract rev 2522, PR #42), in nsd.schema.json only too. Before it (e71928c) a hoop's cornerRadius in the
/// core, and the default of every optional field (board B103, B105, PR #41). Before that (c63a36e) descriptions only, with
/// the English names of the program (board B84, B86, PR #40). Before that (26681e6) it added the family of a variety
/// preset (SPEC §15, contract rev 2451, PR #36), to nsd.schema.json only, as before it the thread charts, preset type
/// threadChart (rev 2394, PR #35). No longer the twin branch without
/// the presets (designer/salti-senza-preset, ae8c131): nsd.schema.json now has the licence and the presets of a file
/// (SPEC §14–15, rev 2346–2349, PR #30) and the ruler guides nova.guides (SPEC §8, rev 2359, PR #31); core.schema.json
/// is the same as before.
pub const NSD_FORMAT_COMMIT: &str = "3d1566878f5b5ac8e80a7539bcac76bfa0a4fe1d";
const NSD_FORMAT_URL: &str = "https://github.com/effepol/nsd-format.git";

fn root() -> PathBuf {
    PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../..")
}

fn git(dir: &Path, args: &[&str]) -> Vec<u8> {
    let out = Command::new("git").current_dir(dir).args(args).output().expect("git runs");
    assert!(out.status.success(), "git {args:?}: {}", String::from_utf8_lossy(&out.stderr));
    out.stdout
}

/// The standard's file at its fixed commit.
fn standard(file: &str) -> Vec<u8> {
    let commit = NSD_FORMAT_COMMIT;
    if let Ok(dir) = std::env::var("NSD_FORMAT_DIR") {
        return git(Path::new(&dir), &["show", &format!("{commit}:schema/{file}")]);
    }
    let dir = std::env::temp_dir().join(format!("nsd-format-{commit}"));
    if !dir.join(".git").is_dir() || Command::new("git").current_dir(&dir).args(["cat-file", "-e", &format!("{commit}^{{commit}}")]).status().map(|s| !s.success()).unwrap_or(true) {
        std::fs::create_dir_all(&dir).unwrap();
        git(&dir, &["init", "-q"]);
        git(&dir, &["fetch", "-q", "--depth", "1", NSD_FORMAT_URL, commit]);
    }
    git(&dir, &["show", &format!("{commit}:schema/{file}")])
}

#[test]
fn our_two_schemas_are_the_standards() {
    for file in ["core.schema.json", "nsd.schema.json"] {
        let ours = std::fs::read(root().join("schema").join(file)).unwrap_or_else(|e| panic!("schema/{file}: {e}"));
        let theirs = standard(file);
        assert!(
            ours == theirs,
            "schema/{file} differs from effepol/nsd-format {}: a change of the model goes first through a pull request on the standard",
            NSD_FORMAT_COMMIT
        );
    }
}

#[test]
fn the_identifiers_are_the_standards() {
    assert_eq!(nova_schema_gen::CORE_ID, "urn:nsd:schema:core");
    assert_eq!(nova_schema_gen::CORE_PATH, "schema/core.schema.json");
}
