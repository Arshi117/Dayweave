//! The app's own next version (P-17, ADR 0009).
//!
//! What always holds, and what holds it:
//! 1. Nothing is kept or run but a file with the owner's signature, for the version it says it is,
//!    newer than this one: `plugin::Plugin`, tested against the real updater.
//! 2. The page only presses: `Press::read` takes fixed words, never an address, a file or a version.
//! 3. What goes wrong here disturbs nothing else: all of it runs on threads of its own, and the
//!    page and the log get fixed words.
//! 4. Everything outside comes through `Way`, so the tests see all of it and install nothing.
//! 5. With 自动更新 off nothing happens unless somebody presses. On, GitHub answers once a day at
//!    most, and each version is installed by itself once at most (`rule`).
//! 6. By itself it installs only at 退出 and at a start, before anything is shown; never while
//!    Windows shuts down, which could end the installer half way.

pub mod plugin;
mod rule;

use crate::{
    log::{self, Fact},
    sources::Store,
};
use rule::{Known, Next, MINUTE};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::{
    sync::{Arc, Mutex, MutexGuard, PoisonError},
    thread,
    time::Duration,
};

/// The switch, the last answer and what was installed by itself.
const SAVED: &str = "updates.v1.json";
/// The file that waits, and whose it is. The second is written last: without it the first is nothing.
const FILE: &str = "updates/setup.exe";
const KEPT: &str = "updates/kept.v1.json";

/// A version that GitHub says is newer. Its number is only believed once its file was checked.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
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
    /// Whether the file is still the owner's, for this version, and newer than this one.
    fn good(&self, offer: &Offer, file: &[u8]) -> bool;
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
    /// 自动更新.
    Auto(bool),
}
impl Press {
    pub fn read(value: &Value) -> Option<Press> {
        match value.as_str()? {
            "look" => Some(Press::Look),
            "install" => Some(Press::Install),
            "on" => Some(Press::Auto(true)),
            "off" => Some(Press::Auto(false)),
            _ => None,
        }
    }
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(default)]
struct Saved {
    auto: bool,
    looked: Option<i64>,
    /// Written before the installer starts.
    tried: Option<String>,
}
impl Default for Saved {
    fn default() -> Saved {
        Saved { auto: true, looked: None, tried: None }
    }
}
#[derive(Clone, Copy, PartialEq)]
enum Work {
    Look,
    Load,
}
struct State {
    saved: Saved,
    /// What is said while nothing is done that somebody asked for.
    rest: Now,
    /// `true`: somebody pressed for it, so it is shown, and what was loaded is installed at once.
    busy: Option<(Work, bool)>,
    percent: u8,
    offer: Option<Offer>,
    /// The version that waits in `FILE`.
    kept: Option<String>,
    failed: Option<i64>,
    refused: bool,
}
pub struct Updates {
    way: Box<dyn Way>,
    store: Store,
    clock: Box<dyn Fn() -> i64 + Send + Sync>,
    state: Mutex<State>,
    page: Box<dyn Fn(Shown) + Send + Sync>,
}

impl Updates {
    pub fn new(
        way: impl Way + 'static,
        store: Store,
        clock: impl Fn() -> i64 + Send + Sync + 'static,
        page: impl Fn(Shown) + Send + Sync + 'static,
    ) -> Arc<Updates> {
        let saved = match store.look(SAVED) {
            Ok(saved) => saved.and_then(|saved| serde_json::from_value(saved).ok()).unwrap_or_default(),
            // Not to be read now. It may say off.
            Err(_) => Saved { auto: false, ..Saved::default() },
        };
        let state = State {
            saved,
            rest: Now::Unasked,
            busy: None,
            percent: 0,
            offer: None,
            kept: None,
            failed: None,
            refused: false,
        };
        Arc::new(Updates {
            way: Box::new(way),
            store,
            clock: Box::new(clock),
            state: Mutex::new(state),
            page: Box::new(page),
        })
    }
    pub fn shown(&self) -> Shown {
        shown(&self.state())
    }
    pub fn press(self: &Arc<Self>, press: Press) -> Result<(), &'static str> {
        let own = self.clone();
        match press {
            Press::Look if self.begin(Work::Look, true) => work(move || own.look()),
            Press::Install if self.begin(Work::Load, true) => work(move || own.load()),
            Press::Auto(on) => return self.switch(on),
            _ => {}
        }
        Ok(())
    }
    /// At the start, before anything is shown: what was loaded before the app ended some other way
    /// than by 退出. If it can be installed, this does not come back.
    pub fn start(&self) {
        let Some((offer, file)) = self.kept() else { return };
        if !self.way.good(&offer, &file) {
            // Mostly the version that runs now.
            return self.forget();
        }
        self.change(|state| {
            (state.rest, state.kept) = (Now::Found, Some(offer.version.clone()));
            state.offer = Some(offer);
        });
        self.install_kept(true);
    }
    /// At 退出. If there is something to install, this does not come back.
    pub fn leave(&self) {
        self.install_kept(false);
    }
    /// 自动更新, for as long as the app runs.
    pub fn watch(self: &Arc<Self>) {
        let own = self.clone();
        work(move || loop {
            // The first time too: the start belongs to the calendar.
            thread::sleep(Duration::from_millis(2 * MINUTE as u64));
            own.tick();
        });
    }

    fn tick(&self) {
        let known = {
            let state = self.state();
            let wanted = state.offer.as_ref().is_some_and(|offer| Some(&offer.version) != state.kept.as_ref());
            Known {
                auto: state.saved.auto,
                looked: state.saved.looked,
                failed: state.failed,
                wanted: wanted && !state.refused,
            }
        };
        match rule::next(&known, (self.clock)()) {
            Next::Look if self.begin(Work::Look, false) => self.look(),
            Next::Load if self.begin(Work::Load, false) => self.load(),
            _ => {}
        }
    }
    fn switch(&self, on: bool) -> Result<(), &'static str> {
        let mut state = self.state();
        let saved = Saved { auto: on, ..state.saved.clone() };
        self.store.write(SAVED, &saved).map_err(|_| "not saved")?;
        state.saved = saved;
        (self.page)(shown(&state));
        Ok(())
    }
    fn state(&self) -> MutexGuard<'_, State> {
        // A thread that failed leaves whole values behind.
        self.state.lock().unwrap_or_else(PoisonError::into_inner)
    }
    /// The page is told under the lock, so that two changes cannot pass each other.
    fn change(&self, what: impl FnOnce(&mut State)) {
        let mut state = self.state();
        let before = shown(&state);
        what(&mut state);
        let after = shown(&state);
        if after != before {
            (self.page)(after);
        }
    }
    /// `false`: not now. A press while it is done quietly shows it from then on.
    fn begin(&self, work: Work, pressed: bool) -> bool {
        let mut mine = false;
        self.change(|state| match &mut state.busy {
            None if work == Work::Load && state.offer.is_none() => {}
            None => {
                (state.busy, state.percent) = (Some((work, pressed)), 0);
                mine = true;
            }
            // It is about something that was found: that is the answer.
            Some((Work::Load, false)) if pressed && work == Work::Look => state.rest = Now::Found,
            Some((_, shown)) => *shown |= pressed,
        });
        mine
    }
    fn look(&self) {
        let answer = self.way.look();
        if let Err(fault) = answer {
            log::warn("update.look-failed", &[("why", Fact::Word(fault.name()))]);
        }
        let now = (self.clock)();
        if answer == Ok(None) {
            // Taken back, or older than what runs.
            self.forget();
        }
        self.change(|state| {
            let pressed = matches!(state.busy.take(), Some((_, true)));
            state.failed = None;
            if answer == Err(Fault::Unreached) {
                state.failed = Some(now);
            } else {
                state.saved.looked = Some(now);
                // Not saved: known until the app ends.
                let _ = self.store.write(SAVED, &state.saved);
            }
            match answer {
                Ok(offer) => {
                    state.rest = if offer.is_some() { Now::Found } else { Now::Newest };
                    (state.offer, state.refused) = (offer, false);
                }
                Err(fault) if pressed => state.rest = after(fault),
                Err(_) => {}
            }
        });
    }
    fn load(&self) {
        let Some(offer) = self.state().offer.clone() else { return };
        // 更新 for one that waits already.
        if let Some((_, file)) = self.kept().filter(|(kept, _)| kept.version == offer.version) {
            if self.pressed() && self.way.good(&offer, &file) {
                return self.install(&offer, &file);
            }
        }
        let mut step = |percent| self.change(|state| state.percent = percent);
        let file = match self.way.load(&offer, &mut step) {
            Ok(file) => file,
            Err(fault) => return self.failed(fault),
        };
        if !self.pressed() {
            self.keep(&offer, &file);
        }
        // Pressed until now: it is installed at once.
        let mut pressed = false;
        self.change(|state| {
            pressed = matches!(state.busy, Some((_, true)));
            if !pressed {
                state.busy = None;
            }
        });
        if pressed {
            self.install(&offer, &file);
        }
    }
    fn pressed(&self) -> bool {
        matches!(self.state().busy, Some((_, true)))
    }
    fn install(&self, offer: &Offer, file: &[u8]) {
        log::info("update.install", &[]);
        self.failed(self.way.install(offer, file, true));
    }
    /// Shown only to somebody who pressed.
    fn failed(&self, fault: Fault) {
        log::warn("update.failed", &[("why", Fact::Word(fault.name()))]);
        let now = (self.clock)();
        self.change(|state| {
            if matches!(state.busy.take(), Some((_, true))) {
                state.rest = after(fault);
            }
            state.failed = Some(now);
            state.refused = fault == Fault::Refused;
        });
    }

    // ---- the file that waits ----
    fn kept(&self) -> Option<(Offer, Vec<u8>)> {
        let offer = serde_json::from_value(self.store.read(KEPT)?).ok()?;
        Some((offer, self.store.bytes(FILE)?))
    }
    fn keep(&self, offer: &Offer, file: &[u8]) {
        self.forget();
        let kept = self.store.put(FILE, file).and_then(|()| self.store.write(KEPT, offer));
        let now = (self.clock)();
        if kept.is_err() {
            log::warn("update.not-kept", &[]);
        }
        self.change(|state| match kept {
            Ok(()) => (state.kept, state.failed) = (Some(offer.version.clone()), None),
            Err(_) => state.failed = Some(now),
        });
    }
    fn forget(&self) {
        self.change(|state| state.kept = None);
        let _ = self.store.clear(KEPT);
        let _ = self.store.remove(FILE);
    }
    fn install_kept(&self, again: bool) {
        {
            let mut state = self.state();
            if !rule::may_install(state.saved.auto, state.kept.as_deref(), state.saved.tried.as_deref()) {
                return;
            }
            let saved = Saved { tried: state.kept.clone(), ..state.saved.clone() };
            if self.store.write(SAVED, &saved).is_err() {
                return;
            }
            state.saved = saved;
        }
        if let Some((offer, file)) = self.kept() {
            log::info("update.install-kept", &[]);
            let fault = self.way.install(&offer, &file, again);
            log::warn("update.failed", &[("why", Fact::Word(fault.name()))]);
        }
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
    let now = match state.busy {
        Some((Work::Look, true)) => Now::Asking,
        Some((Work::Load, true)) => Now::Loading,
        _ => state.rest,
    };
    let version = state.offer.as_ref().filter(|_| now == Now::Found).map(|offer| offer.version.clone());
    Shown { auto: state.saved.auto, now, version, percent: (now == Now::Loading).then_some(state.percent) }
}

#[cfg(test)]
mod tests;
