//! The app's side, between the bridge and the window: each request waits for the window's
//! reply, up to a time limit; a request the window never answers is refused, never left hanging.

use std::collections::HashMap;
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::mpsc::{self, Receiver, RecvTimeoutError, Sender};
use std::sync::Mutex;
use std::time::Duration;

use serde_json::Value;

use crate::message::{Refusal, Reply};

#[derive(Default)]
pub struct Waiters {
    next: AtomicU64,
    open: Mutex<HashMap<u64, Sender<Reply>>>,
}

impl Waiters {
    pub fn new() -> Waiters {
        Waiters::default()
    }

    /// A new request: its id (for the window) and where its reply arrives.
    pub fn open(&self) -> (u64, Receiver<Reply>) {
        let id = self.next.fetch_add(1, Ordering::SeqCst) + 1;
        let (tx, rx) = mpsc::channel();
        self.open.lock().unwrap_or_else(|p| p.into_inner()).insert(id, tx);
        (id, rx)
    }

    /// The window's reply to request `id`; false if nobody waits for it (late, or unknown).
    pub fn resolve(&self, id: u64, reply: Reply) -> bool {
        let tx = self.open.lock().unwrap_or_else(|p| p.into_inner()).remove(&id);
        tx.is_some_and(|tx| tx.send(reply).is_ok())
    }

    /// Waits for request `id`'s reply up to `limit`; past it the request is refused («timeout»).
    pub fn wait(&self, id: u64, rx: Receiver<Reply>, limit: Duration) -> Reply {
        match rx.recv_timeout(limit) {
            Ok(r) => r,
            Err(RecvTimeoutError::Timeout) | Err(RecvTimeoutError::Disconnected) => {
                self.open.lock().unwrap_or_else(|p| p.into_inner()).remove(&id);
                // a reply that arrived between the timeout and the removal still counts
                rx.try_recv().unwrap_or_else(|_| {
                    Reply::Refused(Refusal::new(
                        "timeout",
                        "il programma non ha risposto in tempo; l'azione potrebbe essere stata fatta comunque / the program did not answer in time; the action may have been done all the same",
                    ))
                })
            }
        }
    }

    /// Every request still waiting is refused with `refusal` (the bridge closes).
    pub fn refuse_all(&self, refusal: &Refusal) {
        let open: Vec<_> = self.open.lock().unwrap_or_else(|p| p.into_inner()).drain().collect();
        for (_, tx) in open {
            let _ = tx.send(Reply::Refused(refusal.clone()));
        }
    }

    pub fn waiting(&self) -> usize {
        self.open.lock().unwrap_or_else(|p| p.into_inner()).len()
    }
}

/// The window's reply as it sends it: `{ok: true, result}` or `{ok: false, code, field?, reason}`.
/// Anything else is a refusal («bad_reply»): a broken window never passes for a success.
pub fn reply_from_window(v: &Value) -> Reply {
    match v["ok"].as_bool() {
        Some(true) => Reply::Ok(v.get("result").cloned().unwrap_or(Value::Null)),
        Some(false) => Reply::Refused(Refusal {
            code: v["code"].as_str().filter(|c| !c.is_empty()).unwrap_or("refused").into(),
            field: v["field"].as_str().map(String::from),
            reason: v["reason"].as_str().unwrap_or("").into(),
        }),
        None => Reply::Refused(Refusal::new("bad_reply", "the program's window gave a reply of the wrong form")),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;
    use std::sync::Arc;

    #[test]
    fn a_reply_reaches_its_request() {
        let w = Arc::new(Waiters::new());
        let (a, ra) = w.open();
        let (b, rb) = w.open();
        assert_ne!(a, b);
        let w2 = w.clone();
        std::thread::spawn(move || {
            assert!(w2.resolve(b, Reply::Ok(json!("b"))));
            assert!(w2.resolve(a, Reply::Ok(json!("a"))));
        });
        assert_eq!(w.wait(a, ra, Duration::from_secs(5)), Reply::Ok(json!("a")));
        assert_eq!(w.wait(b, rb, Duration::from_secs(5)), Reply::Ok(json!("b")));
        assert_eq!(w.waiting(), 0);
    }

    #[test]
    fn no_reply_in_time_is_a_refusal_and_a_late_reply_is_dropped() {
        let w = Waiters::new();
        let (id, rx) = w.open();
        match w.wait(id, rx, Duration::from_millis(20)) {
            Reply::Refused(r) => assert_eq!(r.code, "timeout"),
            other => panic!("{other:?}"),
        }
        assert_eq!(w.waiting(), 0, "nothing left waiting");
        assert!(!w.resolve(id, Reply::Ok(json!(1))), "a late reply finds nobody");
        assert!(!w.resolve(999, Reply::Ok(json!(1))), "nor does an unknown one");
    }

    #[test]
    fn closing_refuses_every_waiting_request() {
        let w = Waiters::new();
        let (a, ra) = w.open();
        w.refuse_all(&Refusal::new("switch_off", "off"));
        match w.wait(a, ra, Duration::from_secs(5)) {
            Reply::Refused(r) => assert_eq!(r.code, "switch_off"),
            other => panic!("{other:?}"),
        }
    }

    #[test]
    fn the_windows_reply_forms() {
        assert_eq!(reply_from_window(&json!({"ok": true, "result": {"ids": ["o1"]}})), Reply::Ok(json!({"ids": ["o1"]})));
        let r = reply_from_window(&json!({"ok": false, "code": "out_of_range", "field": "width", "reason": "0,5–12 mm"}));
        assert_eq!(r, Reply::Refused(Refusal { code: "out_of_range".into(), field: Some("width".into()), reason: "0,5–12 mm".into() }));
        for bad in [json!(null), json!({}), json!({"ok": "yes"}), json!([1])] {
            assert!(matches!(reply_from_window(&bad), Reply::Refused(ref r) if r.code == "bad_reply"), "{bad}");
        }
    }
}
