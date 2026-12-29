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
    /// An answer, but not the list of a version, or not its file.
    Answer,
    /// Not the owner's file for this version, or not to be started.
    Refused,
}
impl Fault {
    fn name(self) -> &'static str {
        match self {
            Fault::Unreached => "unreached",
            Fault::Answer => "answer",
            Fault::Refused => "refused",
        }
    }
}
/// The way to GitHub and to the installer.
pub trait Way: Send + Sync {
    /// The newest version, if it is newer than this one.
    fn look(&self) -> Result<Option<Offer>, Fault>;
    /// Its file, checked; `step` hears how much is there, in percent.
    fn load(&self, offer: &Offer, step: &mut dyn FnMut(u8)) -> Result<Vec<u8>, Fault>;
    /// Checks the file again, ends the app and installs. `again`: and opens the new version.
    /// It only comes back if nothing was started.
    fn install(&self, offer: &Offer, file: &[u8], again: bool) -> Fault;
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
    Loading,
    Failed,
    Refused,
}
#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct Shown {
    auto: bool,
    now: Now,
    #[serde(skip_serializing_if = "Option::is_none")]
    version: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    percent: Option<u8>,
}
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Press {
    /// 检查更新, 重试.
    Look,
    /// 更新.
    Install,
}
impl Press {
    pub fn read(value: &Value) -> Option<Press> {
        match value.as_str()? {
            "look" => Some(Press::Look),
            "install" => Some(Press::Install),
            _ => None,
        }
    }
}

struct State {
    auto: bool,
    now: Now,
    offer: Option<Offer>,
    percent: u8,
}
pub struct Updates {
    way: Box<dyn Way>,
    state: Mutex<State>,
    page: Box<dyn Fn(Shown) + Send + Sync>,
}

impl Updates {
    pub fn new(way: impl Way + 'static, page: impl Fn(Shown) + Send + Sync + 'static) -> Arc<Updates> {
        let state = State { auto: true, now: Now::Unasked, offer: None, percent: 0 };
        Arc::new(Updates { way: Box::new(way), state: Mutex::new(state), page: Box::new(page) })
    }
    pub fn shown(&self) -> Shown {
        shown(&self.state())
    }
    pub fn press(self: &Arc<Self>, press: Press) {
        let own = self.clone();
        match press {
            Press::Look if self.begin(Now::Asking) => work(move || own.look()),
            Press::Install if self.begin(Now::Loading) => work(move || own.install()),
            _ => {}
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
    fn begin(&self, next: Now) -> bool {
        let mut state = self.state();
        let busy = matches!(state.now, Now::Asking | Now::Loading);
        if busy || (next == Now::Loading && state.now != Now::Found) {
            return false;
        }
        (state.now, state.percent) = (next, 0);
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
            Err(fault) => state.now = after(fault),
        });
    }
    fn install(&self) {
        let Some(offer) = self.state().offer.clone() else { return };
        let mut last = 0;
        let mut step = |percent| {
            if percent != last {
                last = percent;
                self.change(|state| state.percent = percent);
            }
        };
        let fault = match self.way.load(&offer, &mut step) {
            Ok(file) => {
                log::info("update.install", &[]);
                self.way.install(&offer, &file, true)
            }
            Err(fault) => fault,
        };
        log::warn("update.install-failed", &[("why", Fact::Word(fault.name()))]);
        self.change(|state| state.now = after(fault));
    }
}
fn work(act: impl FnOnce() + Send + 'static) {
    drop(thread::Builder::new().name("updates".into()).spawn(act));
}
fn after(fault: Fault) -> Now {
    match fault {
        Fault::Unreached | Fault::Answer => Now::Failed,
        Fault::Refused => Now::Refused,
    }
}
fn shown(state: &State) -> Shown {
    let version = state.offer.as_ref().filter(|_| state.now == Now::Found).map(|offer| offer.version.clone());
    Shown { auto: state.auto, now: state.now, version, percent: (state.now == Now::Loading).then_some(state.percent) }
}

#[cfg(test)]
mod tests;
