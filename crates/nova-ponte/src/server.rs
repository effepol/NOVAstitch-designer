//! The app's side: listens on 127.0.0.1 while the switch is on, checks each request line, and
//! hands the good ones to the app (one at a time), which answers with a [`Reply`].

use std::io::{BufReader, Write};
use std::net::{Ipv4Addr, SocketAddr, TcpListener, TcpStream};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::thread::JoinHandle;
use std::time::Duration;

use crate::info::{self, BridgeInfo};
use crate::key::Key;
use crate::message::{parse_request, LineError, Reply, Request};
use crate::{read_line_limited, MAX_LINE, PROTOCOL};

/// How long a connection may take to send its request line.
pub const REQUEST_TIMEOUT: Duration = Duration::from_secs(10);

/// What the app does with a request (it blocks until the answer is ready, or its own time limit).
pub type Handler = Arc<dyn Fn(Request) -> Reply + Send + Sync>;

/// An open bridge. Closing it (or dropping it) stops listening and removes `ponte.json`.
pub struct Bridge {
    addr: SocketAddr,
    key: Key,
    data_dir: PathBuf,
    stop: Arc<AtomicBool>,
    thread: Option<JoinHandle<()>>,
}

impl Bridge {
    /// Opens the bridge: a port on 127.0.0.1 picked by the system, a new key, `ponte.json`
    /// written in `data_dir`. Requests are handled one at a time, in the order they come.
    pub fn start(data_dir: &Path, handler: Handler) -> Result<Bridge, String> {
        let listener = TcpListener::bind((Ipv4Addr::LOCALHOST, 0)).map_err(|e| format!("the bridge cannot listen on 127.0.0.1: {e}"))?;
        let addr = listener.local_addr().map_err(|e| e.to_string())?;
        let key = Key::new()?;
        info::write(data_dir, &BridgeInfo { port: addr.port(), key: key.clone(), pid: std::process::id(), protocol: PROTOCOL })
            .map_err(|e| format!("{}: {e}", info::path(data_dir).display()))?;
        let stop = Arc::new(AtomicBool::new(false));
        let busy = Arc::new(Mutex::new(()));
        let thread = {
            let (stop, key) = (stop.clone(), key.clone());
            std::thread::Builder::new()
                .name("nova-ponte".into())
                .spawn(move || {
                    for conn in listener.incoming() {
                        if stop.load(Ordering::SeqCst) {
                            break;
                        }
                        let Ok(conn) = conn else { continue };
                        let (key, handler, busy) = (key.clone(), handler.clone(), busy.clone());
                        let _ = std::thread::Builder::new().name("nova-ponte-call".into()).spawn(move || serve(conn, &key, &handler, &busy));
                    }
                })
                .map_err(|e| e.to_string())?
        };
        Ok(Bridge { addr, key, data_dir: data_dir.to_path_buf(), stop, thread: Some(thread) })
    }

    pub fn port(&self) -> u16 {
        self.addr.port()
    }

    /// Stops listening and removes `ponte.json` (if it is still this bridge's).
    pub fn close(&mut self) {
        if self.stop.swap(true, Ordering::SeqCst) {
            return;
        }
        info::remove_if_ours(&self.data_dir, &self.key);
        // wake the waiting accept so the thread sees the stop
        let _ = TcpStream::connect_timeout(&self.addr, Duration::from_millis(500));
        if let Some(t) = self.thread.take() {
            let _ = t.join();
        }
    }
}

impl Drop for Bridge {
    fn drop(&mut self) {
        self.close();
    }
}

fn serve(conn: TcpStream, key: &Key, handler: &Handler, busy: &Mutex<()>) {
    // only this computer: the listener is on 127.0.0.1, this is a second look
    if !conn.peer_addr().is_ok_and(|a| a.ip().is_loopback()) {
        return;
    }
    let _ = conn.set_read_timeout(Some(REQUEST_TIMEOUT));
    let Ok(mut out) = conn.try_clone() else { return };
    let mut reader = BufReader::new(conn);
    let Ok(Some(line)) = read_line_limited(&mut reader, MAX_LINE) else { return };
    let (id, reply) = match parse_request(&line, key) {
        Err(LineError::Browser) => return,
        Err(LineError::Refused(id, r)) => (id, Reply::Refused(r)),
        Ok(req) => {
            let id = req.id;
            let _one_at_a_time = busy.lock().unwrap_or_else(|p| p.into_inner());
            (id, handler(req))
        }
    };
    let _ = writeln!(out, "{}", reply.to_line(id));
    let _ = out.flush();
}
