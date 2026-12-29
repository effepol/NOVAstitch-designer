//! NOVAstitch module p (assistant bridge): the protocol between `novastitch mcp` (the MCP server
//! an assistant app starts, crates/cli/src/mcp.rs) and the open desktop app
//! (src-tauri/src/nova_ponte.rs). No dependency on Tauri: both sides use it.
//!
//! How the two meet (the human decision-maker, 05/12):
//!
//! - with the switch on (Preferences ▸ Assisted), the app listens on 127.0.0.1 only, on a port the
//!   system picks, with a new random key each time ([`server::Bridge::start`]);
//! - port and key are written to `ponte.json` in the app's data folder ([`info`]), readable by the
//!   user only; the file goes when the switch is turned off or the app closes;
//! - `novastitch mcp` reads it for every call and sends one JSON line ([`message`]): key, id, tool,
//!   arguments; the app answers with one JSON line ([`client::call`]);
//! - without the file, or with nobody listening, the call does nothing and says so.
//!
//! The data folder is Tauri's `appConfigDir` (the folder of FONT and varieta/), worked out here
//! without Tauri ([`dir`]); the ASSISTENTE folder with the instructions for the model is in it.

pub mod client;
pub mod dir;
pub mod info;
pub mod key;
pub mod message;
pub mod server;
pub mod waiters;

/// Version of the line protocol: both sides refuse another one.
pub const PROTOCOL: u32 = 1;

/// The longest line either side reads (a design summary can be long; nothing is that long).
pub const MAX_LINE: usize = 4 * 1024 * 1024;

/// Reads one line of at most `max` bytes (without its end of line); None at the end of the stream.
pub fn read_line_limited(r: &mut impl std::io::BufRead, max: usize) -> std::io::Result<Option<String>> {
    let mut buf = Vec::new();
    loop {
        let chunk = r.fill_buf()?;
        if chunk.is_empty() {
            return Ok(if buf.is_empty() { None } else { Some(String::from_utf8_lossy(&buf).into_owned()) });
        }
        if let Some(i) = chunk.iter().position(|&b| b == b'\n') {
            buf.extend_from_slice(&chunk[..i]);
            r.consume(i + 1);
            if buf.last() == Some(&b'\r') {
                buf.pop();
            }
            return Ok(Some(String::from_utf8_lossy(&buf).into_owned()));
        }
        let n = chunk.len();
        buf.extend_from_slice(chunk);
        r.consume(n);
        if buf.len() > max {
            return Err(std::io::Error::new(std::io::ErrorKind::InvalidData, "line too long"));
        }
    }
}

/// A new empty folder for a test (under the system's temporary folder).
#[cfg(test)]
pub(crate) fn test_dir(name: &str) -> std::path::PathBuf {
    let d = std::env::temp_dir().join(format!("nova-ponte-{name}-{}", std::process::id()));
    let _ = std::fs::remove_dir_all(&d);
    std::fs::create_dir_all(&d).unwrap();
    d
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn lines_are_read_whole_and_limited() {
        let mut r = std::io::Cursor::new(b"one\r\ntwo\nthree".to_vec());
        assert_eq!(read_line_limited(&mut r, 100).unwrap().as_deref(), Some("one"));
        assert_eq!(read_line_limited(&mut r, 100).unwrap().as_deref(), Some("two"));
        assert_eq!(read_line_limited(&mut r, 100).unwrap().as_deref(), Some("three"));
        assert_eq!(read_line_limited(&mut r, 100).unwrap(), None);
        let mut long = std::io::BufReader::with_capacity(8, std::io::Cursor::new(vec![b'x'; 100]));
        assert!(read_line_limited(&mut long, 50).is_err());
    }
}
