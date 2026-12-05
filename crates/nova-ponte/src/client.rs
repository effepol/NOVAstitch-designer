//! The command line's side: one call is one connection, one request line, one reply line.

use std::io::{BufReader, Write};
use std::net::{Ipv4Addr, SocketAddr, TcpStream};
use std::path::Path;
use std::time::Duration;

use serde_json::Value;

use crate::info::{self, ReadError};
use crate::message::{Refusal, Reply, Request};
use crate::{read_line_limited, MAX_LINE};

/// Why a call did not give a result.
#[derive(Debug, PartialEq)]
pub enum CallError {
    /// No bridge: the program is closed, or its switch is off. Nothing was done.
    NotOpen,
    /// The program answered with a refusal (nothing was done).
    Refused(Refusal),
    /// The program did not answer in time (the action may still be done in the program).
    Timeout,
    /// The command line and the program are different versions.
    OtherProtocol(u32),
    /// Anything else (a damaged file, a broken connection).
    Broken(String),
}

/// Sends `tool` with `args` to the open program and waits up to `timeout` for its answer.
pub fn call(data_dir: &Path, id: u64, tool: &str, args: Value, timeout: Duration) -> Result<Value, CallError> {
    let info = match info::read(data_dir) {
        Ok(i) => i,
        Err(ReadError::Missing) => return Err(CallError::NotOpen),
        Err(ReadError::OtherProtocol(p)) => return Err(CallError::OtherProtocol(p)),
        Err(ReadError::Damaged(e)) => return Err(CallError::Broken(format!("{}: {e}", info::path(data_dir).display()))),
    };
    let addr = SocketAddr::from((Ipv4Addr::LOCALHOST, info.port));
    let conn = match TcpStream::connect_timeout(&addr, Duration::from_secs(3)) {
        Ok(c) => c,
        // a file left behind by a program that stopped: nobody listens
        Err(e) if matches!(e.kind(), std::io::ErrorKind::ConnectionRefused | std::io::ErrorKind::TimedOut) => return Err(CallError::NotOpen),
        Err(e) => return Err(CallError::Broken(e.to_string())),
    };
    let broken = |e: std::io::Error| CallError::Broken(e.to_string());
    conn.set_read_timeout(Some(timeout)).map_err(broken)?;
    let mut out = conn.try_clone().map_err(broken)?;
    let req = Request { id, tool: tool.into(), args };
    writeln!(out, "{}", req.to_line(&info.key)).and_then(|_| out.flush()).map_err(broken)?;
    let mut reader = BufReader::new(conn);
    let line = match read_line_limited(&mut reader, MAX_LINE) {
        Ok(Some(l)) => l,
        Ok(None) => return Err(CallError::Broken("the program closed the connection without answering".into())),
        Err(e) if matches!(e.kind(), std::io::ErrorKind::WouldBlock | std::io::ErrorKind::TimedOut) => return Err(CallError::Timeout),
        Err(e) => return Err(broken(e)),
    };
    match Reply::from_line(&line, id).map_err(CallError::Broken)? {
        Reply::Ok(v) => Ok(v),
        Reply::Refused(r) => Err(CallError::Refused(r)),
    }
}
