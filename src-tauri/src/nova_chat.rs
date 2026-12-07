//! NOVAstitch module p, phase 4, block 1 (Architect, 07/12): the program's chat, desktop side.
//!
//! The key of a provider (today Claude's) lives in the system's keychain, never in a file and never in
//! the window: the window can save it, forget it and ask whether there is one, not read it. The calls
//! to the models (crates/nova-chat) start here, with the key taken from the keychain at that moment.
//! Errors go to the window as `{code, status?, detail?}`: the window says them in Italian or English.

use nova_chat::{ChatError, Connection, ErrorCode, ModelInfo, Provider, Tried};
use tauri::{Manager, Runtime};

/// The keychain's service name: one entry per provider (`anthropic`, ...).
const SERVICE: &str = "NOVAstitch Designer";

/// The chat's HTTP client, one for the whole program.
struct Http(nova_chat::HttpClient);

/// Called once from the app's setup (lib.rs).
pub fn init(app: &mut tauri::App) -> Result<(), Box<dyn std::error::Error>> {
    app.manage(Http(nova_chat::client()));
    Ok(())
}

fn keychain_error(e: keyring::Error) -> ChatError {
    ChatError::new(ErrorCode::Keychain).with_detail(e.to_string())
}

fn entry(provider: Provider) -> Result<Option<keyring::Entry>, ChatError> {
    match provider.key_name() {
        Some(name) => keyring::Entry::new(SERVICE, name).map(Some).map_err(keychain_error),
        None => Ok(None),
    }
}

/// The saved key; `None` when there is none (or the provider needs none).
fn saved_key(provider: Provider) -> Result<Option<String>, ChatError> {
    let Some(e) = entry(provider)? else { return Ok(None) };
    match e.get_password() {
        Ok(k) => Ok(Some(k)),
        Err(keyring::Error::NoEntry) => Ok(None),
        Err(err) => Err(keychain_error(err)),
    }
}

/// Whether a key is saved for the provider (the key itself never leaves this side).
#[tauri::command]
pub async fn nova_chat_key_has(provider: Provider) -> Result<bool, ChatError> {
    Ok(saved_key(provider)?.is_some())
}

/// Saves the key in the system's keychain (spaces around it removed). An empty key is refused.
#[tauri::command]
pub async fn nova_chat_key_set(provider: Provider, key: String) -> Result<(), ChatError> {
    let key = key.trim();
    if key.is_empty() {
        return Err(ChatError::new(ErrorCode::NoKey));
    }
    let Some(e) = entry(provider)? else { return Ok(()) };
    e.set_password(key).map_err(keychain_error)
}

/// Removes the key from the keychain (none saved: nothing to do).
#[tauri::command]
pub async fn nova_chat_key_forget(provider: Provider) -> Result<(), ChatError> {
    let Some(e) = entry(provider)? else { return Ok(()) };
    match e.delete_credential() {
        Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
        Err(err) => Err(keychain_error(err)),
    }
}

/// The models the user can choose for the connection.
#[tauri::command]
pub async fn nova_chat_models<R: Runtime>(app: tauri::AppHandle<R>, connection: Connection) -> Result<Vec<ModelInfo>, ChatError> {
    let key = saved_key(connection.provider)?;
    let http = app.state::<Http>().0.clone();
    nova_chat::models(&http, &connection, key.as_deref()).await
}

/// «Prova»: a very short question to the chosen model.
#[tauri::command]
pub async fn nova_chat_try<R: Runtime>(app: tauri::AppHandle<R>, connection: Connection) -> Result<Tried, ChatError> {
    let key = saved_key(connection.provider)?;
    let http = app.state::<Http>().0.clone();
    nova_chat::try_it(&http, &connection, key.as_deref()).await
}
