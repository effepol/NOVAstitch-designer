//! NOVAstitch module p, phase 4, block 1: the connections to the models of the program's own chat.
//!
//! - **Claude**, through Anthropic's API (`https://api.anthropic.com`), with the user's key.
//! - **Ollama**, on the computer (`http://localhost:11434` unless the user says otherwise), no key.
//!
//! Two calls for Preferences ▸ Assistito: [`models`] (the models the user can choose) and [`try_it`]
//! («Prova»: a very short question, and whether the answer came). The chat itself (block 2) is added here
//! later. Errors come back as a [`ChatError`] with a code the window turns into words, in Italian or
//! English, and the provider's own message as the detail: never the key.

use std::time::Duration;

use serde::{Deserialize, Serialize};

mod claude;
mod ollama;
pub mod turn;

pub use claude::{ANTHROPIC_VERSION, CLAUDE_BASE, CLAUDE_DEFAULT_MODEL};
pub use ollama::OLLAMA_BASE;

/// Where the chat's answers come from. OpenAI and Google come next (Architect, 05/12: inside 1.0).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Provider {
    Claude,
    Ollama,
}

impl Provider {
    /// The provider's name in the keychain: `None` when it needs no key.
    pub fn key_name(self) -> Option<&'static str> {
        match self {
            Provider::Claude => Some("anthropic"),
            Provider::Ollama => None,
        }
    }
}

/// A connection as Preferences keep it: the provider, its address (none: the usual one) and the model.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Connection {
    pub provider: Provider,
    #[serde(default)]
    pub base_url: Option<String>,
    #[serde(default)]
    pub model: Option<String>,
}

/// A model the user can choose. `vision` and `tools`: whether it sees images and uses tools (`None`:
/// the provider did not say).
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct ModelInfo {
    pub id: String,
    pub name: String,
    pub vision: Option<bool>,
    pub tools: Option<bool>,
}

/// The answer to «Prova».
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Tried {
    /// The model that answered (the provider's name for it).
    pub model: String,
    /// What it answered (it may be empty: the connection works all the same).
    pub reply: String,
    /// How long it took, in milliseconds.
    pub ms: u64,
}

/// Why a call did not work. `code` is for the window's words; `detail` is the provider's message, if any.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct ChatError {
    pub code: ErrorCode,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub status: Option<u16>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub detail: Option<String>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum ErrorCode {
    /// No key saved for a provider that needs one.
    NoKey,
    /// The provider refused the key (401, 403).
    BadKey,
    /// The address is not an http(s) address.
    BadAddress,
    /// Nothing answers at the address (Ollama not running, no internet).
    Unreachable,
    /// No answer in time.
    Timeout,
    /// The model does not exist (or, in Ollama, is not installed).
    NoModel,
    /// No model chosen.
    NoModelChosen,
    /// Too many requests, or the provider is overloaded (429, 529): try again later.
    Busy,
    /// The provider has no credit left on the account.
    NoCredit,
    /// The model declined to answer.
    Refused,
    /// An answer the program cannot read.
    BadAnswer,
    /// Any other error of the provider, with its status.
    Http,
    /// The system's keychain could not keep or give the key (desktop side).
    Keychain,
}

impl ChatError {
    pub fn new(code: ErrorCode) -> Self {
        Self { code, status: None, detail: None }
    }
    fn with_status(mut self, status: u16) -> Self {
        self.status = Some(status);
        self
    }
    pub fn with_detail(mut self, detail: impl Into<String>) -> Self {
        let d: String = detail.into();
        // the provider's message, short: never a whole page
        self.detail = Some(d.chars().take(300).collect());
        self
    }
}

impl std::fmt::Display for ChatError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        write!(f, "{:?}", self.code)?;
        if let Some(s) = self.status {
            write!(f, " ({s})")?;
        }
        if let Some(d) = &self.detail {
            write!(f, ": {d}")?;
        }
        Ok(())
    }
}

impl std::error::Error for ChatError {}

/// The HTTP client of the chat (reqwest's): one for the whole program.
pub type HttpClient = reqwest::Client;

/// The HTTP client of the chat: one for the whole program.
pub fn client() -> HttpClient {
    reqwest::Client::builder()
        .connect_timeout(Duration::from_secs(10))
        .user_agent(concat!("NOVAstitch-Designer/", env!("CARGO_PKG_VERSION")))
        .build()
        .expect("the chat's HTTP client")
}

/// The question of «Prova»: short, with a short answer.
pub const TRY_QUESTION: &str = "Rispondi solo con la parola: ok";

/// The models the user can choose.
pub async fn models(http: &reqwest::Client, conn: &Connection, key: Option<&str>) -> Result<Vec<ModelInfo>, ChatError> {
    match conn.provider {
        Provider::Claude => claude::models(http, &base(conn)?, need_key(key)?).await,
        Provider::Ollama => ollama::models(http, &base(conn)?).await,
    }
}

/// «Prova»: a very short question to the chosen model.
pub async fn try_it(http: &reqwest::Client, conn: &Connection, key: Option<&str>) -> Result<Tried, ChatError> {
    let model = conn.model.as_deref().map(str::trim).filter(|m| !m.is_empty());
    let started = std::time::Instant::now();
    let (model, reply) = match conn.provider {
        Provider::Claude => {
            let model = model.unwrap_or(CLAUDE_DEFAULT_MODEL);
            claude::ask(http, &base(conn)?, need_key(key)?, model, TRY_QUESTION).await?
        }
        Provider::Ollama => {
            let model = model.ok_or_else(|| ChatError::new(ErrorCode::NoModelChosen))?;
            ollama::ask(http, &base(conn)?, model, TRY_QUESTION).await?
        }
    };
    Ok(Tried { model, reply, ms: started.elapsed().as_millis() as u64 })
}

/// One turn of the program's chat (block 2): the conversation so far, the model's answer.
pub async fn turn(http: &reqwest::Client, conn: &Connection, key: Option<&str>, t: &turn::Turn) -> Result<turn::Answer, ChatError> {
    let model = conn.model.as_deref().map(str::trim).filter(|m| !m.is_empty());
    match conn.provider {
        Provider::Claude => claude::turn(http, &base(conn)?, need_key(key)?, model.unwrap_or(CLAUDE_DEFAULT_MODEL), t).await,
        Provider::Ollama => {
            let model = model.ok_or_else(|| ChatError::new(ErrorCode::NoModelChosen))?;
            ollama::turn(http, &base(conn)?, model, t).await
        }
    }
}

fn need_key(key: Option<&str>) -> Result<&str, ChatError> {
    key.map(str::trim).filter(|k| !k.is_empty()).ok_or_else(|| ChatError::new(ErrorCode::NoKey))
}

/// The connection's address, without the final «/»; the usual one when none is given.
fn base(conn: &Connection) -> Result<String, ChatError> {
    let given = conn.base_url.as_deref().map(str::trim).filter(|b| !b.is_empty());
    let b = given.unwrap_or(match conn.provider {
        Provider::Claude => CLAUDE_BASE,
        Provider::Ollama => OLLAMA_BASE,
    });
    let b = b.trim_end_matches('/');
    let ok = (b.starts_with("http://") || b.starts_with("https://")) && reqwest::Url::parse(b).is_ok_and(|u| u.host_str().is_some());
    if !ok {
        return Err(ChatError::new(ErrorCode::BadAddress).with_detail(b));
    }
    Ok(b.to_string())
}

/// A failed request (no HTTP answer) as a [`ChatError`].
fn sent_error(e: reqwest::Error) -> ChatError {
    if e.is_timeout() {
        ChatError::new(ErrorCode::Timeout)
    } else if e.is_connect() || e.is_request() {
        ChatError::new(ErrorCode::Unreachable).with_detail(root_cause(&e))
    } else if e.is_decode() {
        ChatError::new(ErrorCode::BadAnswer).with_detail(root_cause(&e))
    } else {
        ChatError::new(ErrorCode::Unreachable).with_detail(root_cause(&e))
    }
}

fn root_cause(e: &(dyn std::error::Error + 'static)) -> String {
    let mut cur = e;
    while let Some(next) = cur.source() {
        cur = next;
    }
    cur.to_string()
}

/// Reads an answer: the JSON when the status is 2xx, otherwise the error `on_status` makes of it.
async fn read_json(resp: reqwest::Response, on_status: impl Fn(u16, &serde_json::Value, &str) -> ChatError) -> Result<serde_json::Value, ChatError> {
    let status = resp.status().as_u16();
    let text = resp.text().await.map_err(sent_error)?;
    let json: serde_json::Value = serde_json::from_str(&text).unwrap_or(serde_json::Value::Null);
    if (200..300).contains(&status) {
        if json.is_null() {
            return Err(ChatError::new(ErrorCode::BadAnswer).with_detail(text));
        }
        return Ok(json);
    }
    Err(on_status(status, &json, &text))
}

#[cfg(test)]
mod fake;
#[cfg(test)]
mod tests;
