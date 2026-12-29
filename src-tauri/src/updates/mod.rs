//! The app's own next version (P-17, ADR 0009).
//!
//! What always holds, and what holds it:
//! 1. Nothing is kept or run but a file with the owner's signature, for the version it says it is,
//!    newer than this one: `plugin::Plugin`, tested against the real updater.
//! 2. The page only presses: `Press::read` takes fixed words, never an address, a file or a version.
//! 3. What goes wrong here disturbs nothing else: all of it runs on threads of its own, and the
//!    page and the log get fixed words.
//! 4. Everything outside comes through `Way`, so the tests see all of it and install nothing.

pub mod plugin;

use crate::log::{self, Fact};
use serde::Serialize;
use serde_json::Value;
use std::{
    sync::{Arc, Mutex, MutexGuard, PoisonError},
    thread,
};

/// A version that GitHub says is newer. Its number is only believed once its file was checked.
#[derive(Clone, Debug, PartialEq)]
pub struct Offer {
    pub version: String,
    /// The list as it came, with the address and the signature of the file.
    pub list: Value,
}
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Fault {
    /// Nobody answered.
    Unreached,
    /// An answer, but not the list of a version.
    Answer,
}
impl Fault {
    fn name(self) -> &'static str {
        match self {
            Fault::Unreached => "unreached",
            Fault::Answer => "answer",
        }
    }
}
/// The way to GitHub and to the installer.
pub trait Way: Send + Sync {
    /// The newest version, if it is newer than this one.
    fn look(&self) -> Result<Option<Offer>, Fault>;
}

/// What 通用 says; the words for it are the page's (`Updates` in src/shared/view.ts).
#[derive(Clone, Copy, Debug, PartialEq, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum Now {
    /// Nobody has looked since the app started.
    Unasked,
    Newest,
    Asking,
    Found,
    Failed,
}
#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct Shown {
    auto: bool,
    now: Now,
    #[serde(skip_serializing_if = "Option::is_none")]
    version: Option<String>,
}
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Press {
    /// 检查更新, 重试.
    Look,
}
impl Press {
    pub fn read(value: &Value) -> Option<Press> {
        match value.as_str()? {
            "look" => Some(Press::Look),
            _ => None,
        }
    }
}

struct State {
    auto: bool,
    now: Now,
    offer: Option<Offer>,
}
pub struct Updates {
    way: Box<dyn Way>,
    state: Mutex<State>,
    page: Box<dyn Fn(Shown) + Send + Sync>,
}

impl Updates {
    pub fn new(way: impl Way + 'static, page: impl Fn(Shown) + Send + Sync + 'static) -> Arc<Updates> {
        let state = State { auto: true, now: Now::Unasked, offer: None };
        Arc::new(Updates { way: Box::new(way), state: Mutex::new(state), page: Box::new(page) })
    }
    pub fn shown(&self) -> Shown {
        shown(&self.state())
    }
    pub fn press(self: &Arc<Self>, press: Press) {
        match press {
            Press::Look => {
                if self.begin() {
                    let own = self.clone();
                    drop(thread::Builder::new().name("updates".into()).spawn(move || own.look()));
                }
            }
        }
    }

    fn state(&self) -> MutexGuard<'_, State> {
        // A thread that failed leaves whole values behind.
        self.state.lock().unwrap_or_else(PoisonError::into_inner)
    }
    /// The page is told under the lock, so that two changes cannot pass each other.
    fn change(&self, what: impl FnOnce(&mut State)) {
        let mut state = self.state();
        what(&mut state);
        (self.page)(shown(&state));
    }
    /// `false`: somebody is at it already.
    fn begin(&self) -> bool {
        let mut state = self.state();
        if state.now == Now::Asking {
            return false;
        }
        state.now = Now::Asking;
        (self.page)(shown(&state));
        true
    }
    fn look(&self) {
        let answer = self.way.look();
        if let Err(fault) = answer {
            log::warn("update.look-failed", &[("why", Fact::Word(fault.name()))]);
        }
        self.change(|state| match answer {
            Ok(offer) => {
                state.now = if offer.is_some() { Now::Found } else { Now::Newest };
                state.offer = offer;
            }
            Err(_) => state.now = Now::Failed,
        });
    }
}
fn shown(state: &State) -> Shown {
    let version = state.offer.as_ref().filter(|_| state.now == Now::Found).map(|offer| offer.version.clone());
    Shown { auto: state.auto, now: state.now, version }
}

#[cfg(test)]
mod tests;
