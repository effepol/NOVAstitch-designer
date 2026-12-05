//! NOVAstitch module p (05/12): `novastitch mcp` is a command of its own (the server an assistant
//! app starts), not the help. Module 0's starting file only says it is not available yet; module p
//! replaces this test with its own when it writes crates/cli/src/mcp.rs.

use std::process::{Command, Stdio};

#[test]
fn mcp_is_a_command_not_the_help() {
    let out = Command::new(env!("CARGO_BIN_EXE_novastitch")).arg("mcp").stdin(Stdio::null()).output().unwrap();
    let err = String::from_utf8_lossy(&out.stderr);
    assert!(!err.contains("USAGE"), "`novastitch mcp` is not shown the help: {err}");
}
