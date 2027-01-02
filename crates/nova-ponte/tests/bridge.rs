//! The two sides together: the command line's call reaches the program's handler through a
//! real bridge on 127.0.0.1, and every way it can fail does nothing and says why.

use std::io::{BufRead, BufReader, Write};
use std::net::TcpStream;
use std::path::PathBuf;
use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

use nova_ponte::client::{call, CallError};
use nova_ponte::info;
use nova_ponte::message::{Refusal, Reply};
use nova_ponte::server::Bridge;
use serde_json::json;

fn dir(name: &str) -> PathBuf {
    let d = std::env::temp_dir().join(format!("nova-ponte-it-{name}-{}", std::process::id()));
    let _ = std::fs::remove_dir_all(&d);
    std::fs::create_dir_all(&d).unwrap();
    d
}

const T: Duration = Duration::from_secs(5);

#[test]
fn a_call_reaches_the_program_and_comes_back() {
    let d = dir("roundtrip");
    let seen = Arc::new(Mutex::new(Vec::new()));
    let s = seen.clone();
    let mut b = Bridge::start(&d, Arc::new(move |req| {
        s.lock().unwrap().push(req.clone());
        if req.tool == "add_shape" { Reply::Ok(json!({"ids": ["o1"]})) } else { Reply::Refused(Refusal { code: "unknown_tool".into(), field: None, reason: "no such tool".into() }) }
    }))
    .unwrap();
    assert!(info::path(&d).exists(), "ponte.json is written while the bridge is open");
    assert_eq!(call(&d, 1, "add_shape", json!({"kind":"rect","width":30}), T), Ok(json!({"ids":["o1"]})));
    match call(&d, 2, "fly", json!({}), T) {
        Err(CallError::Refused(r)) => assert_eq!((r.code.as_str(), r.reason.as_str()), ("unknown_tool", "no such tool")),
        other => panic!("{other:?}"),
    }
    let seen = seen.lock().unwrap();
    assert_eq!(seen.len(), 2);
    assert_eq!(seen[0].args, json!({"kind":"rect","width":30}));
    b.close();
    assert!(!info::path(&d).exists(), "ponte.json goes when the bridge closes");
}

#[test]
fn closed_program_does_nothing() {
    let d = dir("closed");
    // no file: the program is closed, or its switch is off
    assert_eq!(call(&d, 1, "add_shape", json!({}), T), Err(CallError::NotOpen));
    // a file left by a program that stopped: nobody listens on its port
    let calls = Arc::new(AtomicUsize::new(0));
    let c = calls.clone();
    let b = Bridge::start(&d, Arc::new(move |_| {
        c.fetch_add(1, Ordering::SeqCst);
        Reply::Ok(json!(null))
    }))
    .unwrap();
    let stale = std::fs::read(info::path(&d)).unwrap();
    drop(b);
    std::fs::write(info::path(&d), stale).unwrap();
    assert_eq!(call(&d, 2, "add_shape", json!({}), T), Err(CallError::NotOpen));
    assert_eq!(calls.load(Ordering::SeqCst), 0, "nothing ran");
}

#[test]
fn a_wrong_key_or_a_browser_reaches_nothing() {
    let d = dir("strangers");
    let calls = Arc::new(AtomicUsize::new(0));
    let c = calls.clone();
    let b = Bridge::start(&d, Arc::new(move |_| {
        c.fetch_add(1, Ordering::SeqCst);
        Reply::Ok(json!(null))
    }))
    .unwrap();
    let port = b.port();
    // a page in a browser trying the port: closed without an answer
    let mut s = TcpStream::connect(("127.0.0.1", port)).unwrap();
    s.write_all(b"GET / HTTP/1.1\r\nHost: localhost\r\n\r\n").unwrap();
    let mut answer = String::new();
    s.set_read_timeout(Some(T)).unwrap();
    let _ = BufReader::new(&s).read_line(&mut answer);
    assert_eq!(answer, "");
    // the right form, the wrong key: refused with the reason
    let mut s = TcpStream::connect(("127.0.0.1", port)).unwrap();
    writeln!(s, "{}", json!({"protocol":1,"key":"0".repeat(64),"id":4,"tool":"add_shape"})).unwrap();
    let mut line = String::new();
    BufReader::new(&s).read_line(&mut line).unwrap();
    let reply = Reply::from_line(line.trim_end(), 4).unwrap();
    assert!(matches!(reply, Reply::Refused(ref r) if r.code == "key"), "{reply:?}");
    assert_eq!(calls.load(Ordering::SeqCst), 0, "nothing ran");
}

#[test]
fn a_new_key_each_time_the_bridge_opens() {
    let d = dir("newkey");
    let h: nova_ponte::server::Handler = Arc::new(|_| Reply::Ok(json!(1)));
    let b1 = Bridge::start(&d, h.clone()).unwrap();
    let k1 = info::read(&d).unwrap().key;
    drop(b1);
    let _b2 = Bridge::start(&d, h).unwrap();
    let k2 = info::read(&d).unwrap().key;
    assert_ne!(k1, k2);
}

#[test]
fn requests_run_one_at_a_time() {
    let d = dir("serial");
    let running = Arc::new(AtomicUsize::new(0));
    let most = Arc::new(AtomicUsize::new(0));
    let (r, m) = (running.clone(), most.clone());
    let _b = Bridge::start(&d, Arc::new(move |_| {
        let now = r.fetch_add(1, Ordering::SeqCst) + 1;
        m.fetch_max(now, Ordering::SeqCst);
        std::thread::sleep(Duration::from_millis(50));
        r.fetch_sub(1, Ordering::SeqCst);
        Reply::Ok(json!(null))
    }))
    .unwrap();
    let threads: Vec<_> = (0..4u64)
        .map(|i| {
            let d = d.clone();
            std::thread::spawn(move || call(&d, i, "x", json!({}), T))
        })
        .collect();
    for t in threads {
        assert!(t.join().unwrap().is_ok());
    }
    assert_eq!(most.load(Ordering::SeqCst), 1);
}

#[test]
fn a_slow_program_is_a_timeout() {
    let d = dir("slow");
    let _b = Bridge::start(&d, Arc::new(|_| {
        std::thread::sleep(Duration::from_millis(800));
        Reply::Ok(json!(null))
    }))
    .unwrap();
    let t0 = Instant::now();
    assert_eq!(call(&d, 1, "count", json!({}), Duration::from_millis(200)), Err(CallError::Timeout));
    assert!(t0.elapsed() < Duration::from_millis(700));
}
