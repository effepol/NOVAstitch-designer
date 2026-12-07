//! Module p, phase 4, block 2: one turn of the program's chat. The window keeps the conversation in a
//! form of its own, the same for every provider ([`Msg`]); here it becomes Claude's or Ollama's request,
//! and the answer comes back as an [`Answer`]: the text, the tools the model asks for, why it stopped.
//! The loop (tools, «Ferma», at most 30 rounds) is the window's: this side only adds the key and talks.
//!
//! An answer carries `raw`, the provider's own message: the window sends it back as it is in the next
//! turns. Claude needs its thinking blocks back unchanged, and Ollama its tool calls.

use serde::{Deserialize, Serialize};
use serde_json::Value;

/// One turn: the instructions, the tools the model may use, the conversation so far.
#[derive(Debug, Clone, Deserialize)]
pub struct Turn {
    pub system: String,
    pub tools: Vec<ToolSpec>,
    pub messages: Vec<Msg>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct ToolSpec {
    pub name: String,
    pub description: String,
    pub input_schema: Value,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(tag = "role", rename_all = "lowercase")]
pub enum Msg {
    User {
        content: Vec<Part>,
    },
    Assistant {
        #[serde(default)]
        text: String,
        #[serde(default)]
        calls: Vec<Call>,
        /// The provider's own message, sent back as it is.
        #[serde(default)]
        raw: Option<Value>,
    },
    /// The results of the tools of the assistant's message before.
    Tool {
        results: Vec<ToolResult>,
    },
}

#[derive(Debug, Clone, Deserialize)]
#[serde(tag = "type", rename_all = "lowercase")]
pub enum Part {
    Text { text: String },
    Image(Image),
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Image {
    pub mime_type: String,
    pub data: String,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Call {
    pub id: String,
    pub name: String,
    pub args: Value,
}

#[derive(Debug, Clone, Deserialize)]
pub struct ToolResult {
    pub id: String,
    pub name: String,
    /// false: refused or not done (the text says why).
    pub ok: bool,
    pub text: String,
    #[serde(default)]
    pub image: Option<Image>,
}

/// Why the model stopped.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Stop {
    /// The answer is complete.
    End,
    /// It asks for tools (`calls`).
    Tools,
    /// It ran out of room for its answer.
    MaxTokens,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Answer {
    pub text: String,
    pub calls: Vec<Call>,
    pub stop: Stop,
    /// The model that answered.
    pub model: String,
    pub raw: Value,
}
