//! NOVAstitch module p (assistant bridge), desktop side. Starting file from module 0 (05/12)
//! with the signatures module p asked for: module p writes its contents. Until then the
//! switch cannot open the bridge and nothing listens.

/// Called once from the app's setup (lib.rs). Module p keeps its state here (app.manage)
/// and closes the bridge when the window closes.
pub fn init(_app: &mut tauri::App) -> Result<(), Box<dyn std::error::Error>> {
    Ok(())
}

/// The switch turned on: opens the bridge.
#[tauri::command]
pub fn nova_ponte_start<R: tauri::Runtime>(_app: tauri::AppHandle<R>) -> Result<(), String> {
    Err("non ancora disponibile".into())
}

/// The switch turned off: closes the bridge and removes ponte.json.
#[tauri::command]
pub fn nova_ponte_stop<R: tauri::Runtime>(_app: tauri::AppHandle<R>) -> Result<(), String> {
    Ok(())
}

/// The window gives back the result of a request.
#[tauri::command]
pub fn nova_ponte_reply<R: tauri::Runtime>(_app: tauri::AppHandle<R>, _id: u64, _result: serde_json::Value) -> Result<(), String> {
    Ok(())
}
