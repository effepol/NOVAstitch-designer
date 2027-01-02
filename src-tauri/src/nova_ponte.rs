//! NOVAstitch module p (assistant bridge), desktop side (the human decision-maker, 05/12).
//!
//! With the switch on (Preferences ▸ Assisted) the window calls `nova_ponte_start`: the bridge
//! (crates/nova-ponte) listens on 127.0.0.1 with a new key and writes `ponte.json` in the app's
//! data folder. Each request of `novastitch mcp` that passes the key reaches the window as the
//! event `nova-ponte-request` (`{id, tool, args}`), one at a time; the window does it (or refuses)
//! and answers with `nova_ponte_reply`. A request the window does not answer in time is refused.
//! `nova_ponte_stop` (switch off) and the window closing stop listening and remove `ponte.json`.
//!
//! Consent, the switch, a drag in progress and the tools themselves are the window's
//! (ui/src/nova/assistente): this side only carries requests and replies.

use std::sync::{Arc, Mutex};
use std::time::Duration;

use nova_ponte::message::{Refusal, Reply};
use nova_ponte::server::Bridge;
use nova_ponte::waiters::{reply_from_window, Waiters};
use serde_json::json;
use tauri::{Emitter, Manager, Runtime};

/// The event the window hears for each request.
pub const REQUEST_EVENT: &str = "nova-ponte-request";

/// How long the window may take to answer (`novastitch mcp` waits a little longer).
const WINDOW_LIMIT: Duration = Duration::from_secs(45);

/// The bridge while it is open, and the requests waiting for the window.
#[derive(Default)]
struct Ponte {
    bridge: Mutex<Option<Bridge>>,
    waiters: Arc<Waiters>,
}

impl Ponte {
    fn close(&self) {
        let bridge = self.bridge.lock().unwrap_or_else(|p| p.into_inner()).take();
        self.waiters.refuse_all(&Refusal::new("switch_off", "l'assistente è stato spento / the assistant was switched off"));
        // dropping it stops listening and removes ponte.json
        drop(bridge);
    }
}

/// Called once from the app's setup (lib.rs): keeps the bridge's state, and closes the bridge
/// when the main window goes.
pub fn init(app: &mut tauri::App) -> Result<(), Box<dyn std::error::Error>> {
    app.manage(Ponte::default());
    if let Some(w) = app.get_webview_window("main") {
        let handle = app.handle().clone();
        w.on_window_event(move |e| {
            if matches!(e, tauri::WindowEvent::Destroyed) {
                handle.state::<Ponte>().close();
            }
        });
    }
    Ok(())
}

/// The switch turned on: opens the bridge (already open: nothing changes, the key stays).
#[tauri::command]
pub fn nova_ponte_start<R: Runtime>(app: tauri::AppHandle<R>) -> Result<(), String> {
    let ponte = app.state::<Ponte>();
    let mut slot = ponte.bridge.lock().unwrap_or_else(|p| p.into_inner());
    if slot.is_some() {
        return Ok(());
    }
    let data_dir = app.path().app_config_dir().map_err(|e| e.to_string())?;
    let waiters = ponte.waiters.clone();
    let handle = app.clone();
    let bridge = Bridge::start(
        &data_dir,
        Arc::new(move |req| {
            let (id, rx) = waiters.open();
            if let Err(e) = handle.emit_to("main", REQUEST_EVENT, json!({ "id": id, "tool": req.tool, "args": req.args })) {
                waiters.resolve(id, Reply::Refused(Refusal::new("no_window", format!("la finestra del programma non risponde / the program's window does not answer: {e}"))));
            }
            waiters.wait(id, rx, WINDOW_LIMIT)
        }),
    )?;
    *slot = Some(bridge);
    Ok(())
}

/// The switch turned off: closes the bridge and removes ponte.json; waiting requests are refused.
#[tauri::command]
pub fn nova_ponte_stop<R: Runtime>(app: tauri::AppHandle<R>) -> Result<(), String> {
    app.state::<Ponte>().close();
    Ok(())
}

/// The window gives back the result of request `id`: `{ok: true, result}` or
/// `{ok: false, code, field?, reason}`. A reply nobody waits for any more (too late) is an error.
#[tauri::command]
pub fn nova_ponte_reply<R: Runtime>(app: tauri::AppHandle<R>, id: u64, result: serde_json::Value) -> Result<(), String> {
    if app.state::<Ponte>().waiters.resolve(id, reply_from_window(&result)) {
        Ok(())
    } else {
        Err(format!("request {id}: nobody waits for this reply (it came too late)"))
    }
}

/// The path of `novastitch.exe` for «Copia la configurazione per Claude»: beside the program on
/// Windows (the installer puts it there); `None` elsewhere, or if it is not there (the tab then shows a
/// placeholder the user completes).
#[tauri::command]
pub fn nova_ponte_cli_path<R: Runtime>(_app: tauri::AppHandle<R>) -> Result<Option<String>, String> {
    let program = std::env::current_exe().map_err(|e| e.to_string())?;
    Ok(nova_ponte::dir::cli_beside(std::env::consts::OS, &program).map(|p| p.to_string_lossy().into_owned()))
}
