//! Where the calendar and the tasks come from, and their files (ADR 0002, 0003, 0008).
//!
//! What always holds, and what holds it:
//! 1. A secret (address, token, calendar file) reaches a file only sealed, and never the log or
//!    the page: `store::Secret` cannot be printed or serialized, `log` takes fixed words only.
//! 2. A refresh that fails keeps the last good content, on the page and in its file: content and
//!    file are replaced in one step, after everything was read (`link`, `google`, `microsoft`).
//! 3. What was removed or disconnected does not come back: work that was overtaken is dropped
//!    under the same lock that it would write under (`Link::work`, `Account::if_mine`). Locks are
//!    taken in one order: `telling`, the account's, `viewed`, the shown state's.
//! 4. Nothing is asked of anybody but the links the user added and the accounts they signed in
//!    to, only over https, and never where a redirect or an answer points an authorization
//!    (`download::address`, `net::Net`, `Microsoft::collection`).
//! 5. A sign-in counts only with the word this app gave the browser, once (`login::answer`).
//! 6. Everything outside (network, browser, file window, clock, files, sealing) comes through `World`, so the
//!    tests see all of it and touch nothing real.

mod calendar;
mod chooser;
mod download;
mod google;
mod ics;
mod kinds;
mod link;
mod links;
mod login;
mod microsoft;
mod net;
mod routes;
mod rule;
mod settle;
mod store;
#[cfg(test)]
mod tests;
mod words;
mod zone;

#[cfg(test)]
pub use store::fake::{Folder, Vault as FakeVault};
pub use links::good_id;
pub use store::{Secret, Store, Vault, Windows as WindowsVault};
pub use words::Fault;
pub use zone::iso;

use calendar::Provider;
use login::Client;
use net::Net;
use serde_json::Value;
use std::{
    path::PathBuf,
    sync::{Arc, Mutex, MutexGuard, Once, PoisonError, Weak},
    thread,
    time::{Duration, SystemTime, UNIX_EPOCH},
};
use url::Url;
use zone::{Moment, Zone};

mod names {
    include!(concat!(env!("OUT_DIR"), "/source_names.rs"));
}
use names::event;

/// Everything outside.
pub struct World {
    store: Store,
    net: Box<dyn Net>,
    /// Opens a page in the system's browser.
    browser: Box<dyn Fn(&Url) -> bool + Send + Sync>,
    /// A press on 导入文件: Windows' file window opens or closes.
    file: Box<dyn Fn(bool) -> Result<Option<chooser::Chosen>, ()> + Send + Sync>,
    now: Box<dyn Fn() -> Moment + Send + Sync>,
    zone: fn() -> Zone,
    page: Box<dyn Fn(&'static str, Value) + Send + Sync>,
    telling: Mutex<()>,
}
impl World {
    /// The page hears the state as it is now; two that speak at once cannot pass each other.
    fn tell(&self, channel: &'static str, state: impl FnOnce() -> Value) {
        let _one = lock(&self.telling);
        (self.page)(channel, state());
    }
}
/// A thread that failed leaves whole values behind: each is replaced in one step.
fn lock<T>(what: &Mutex<T>) -> MutexGuard<'_, T> {
    what.lock().unwrap_or_else(PoisonError::into_inner)
}

/// All sources there are.
pub struct Sources {
    /// The one link of the first versions, and the one of TickTick beside it. They keep their old
    /// files; new links go to `links`.
    feed: Arc<link::Link>,
    ticktick: Arc<link::Link>,
    links: Arc<links::Links>,
    google: Arc<google::Google>,
    microsoft: Arc<microsoft::Microsoft>,
    world: Arc<World>,
    loaded: Once,
}
/// The app's registrations at Google and Microsoft. They are not secrets of the user, but are
/// not in the repository either; without the file the accounts say that this version cannot.
#[derive(Default)]
pub struct Clients {
    google: Option<Client>,
    microsoft: Option<Client>,
}
impl Clients {
    pub fn read(file: &[u8]) -> Clients {
        let file: Value = serde_json::from_slice(file).unwrap_or_default();
        let google = &file["google"];
        let (id, microsoft) = (google["clientId"].as_str(), file["microsoftClientId"].as_str());
        let plain = |id: &&str| id.bytes().all(|byte| byte.is_ascii_alphanumeric() || b"-._".contains(&byte));
        Clients {
            google: id.filter(plain).filter(|id| id.ends_with(".apps.googleusercontent.com")).map(|id| Client {
                id: id.into(),
                secret: google["clientSecret"].as_str().map(Secret::new),
            }),
            microsoft: microsoft
                .filter(|id| id.len() == 36 && id.bytes().all(|byte| byte.is_ascii_hexdigit() || byte == b'-'))
                .map(|id| Client { id: id.into(), secret: None }),
        }
    }
}

impl Sources {
    /// The real world: this computer's network, browser, clock and zone.
    pub fn start(folder: PathBuf, clients: Clients, page: impl Fn(&'static str, Value) + Send + Sync + 'static) -> Arc<Sources> {
        let now = || SystemTime::now().duration_since(UNIX_EPOCH).map_or(0, |time| time.as_millis() as Moment);
        let sources = Sources::new(
            World {
                store: Store::new(folder, Box::new(WindowsVault)),
                net: Box::new(net::Windows),
                browser: Box::new(open),
                file: Box::new(chooser::press),
                now: Box::new(now),
                zone: Zone::local,
                page: Box::new(page),
                telling: Mutex::default(),
            },
            clients,
        );
        let weak = Arc::downgrade(&sources);
        drop(thread::Builder::new().name("sources".into()).spawn(move || keep_fresh(&weak)));
        sources
    }
    fn new(world: World, clients: Clients) -> Arc<Sources> {
        let world = Arc::new(world);
        let single = |provider: Provider, file: &str, channel: &'static str| {
            let own = world.clone();
            let changed = move |link: &link::Link| own.tell(channel, || serde_json::json!(link.state()));
            Arc::new(link::Link::new(world.clone(), provider, file.into(), None, changed))
        };
        Arc::new(Sources {
            feed: single(Provider::Ical, "calendar-subscription.json", event::SUBSCRIPTION),
            ticktick: single(Provider::TickTick, "ticktick-subscription.json", event::TICK_TICK),
            links: links::Links::new(world.clone(), event::LINKS),
            google: Arc::new(google::Google::new(world.clone(), clients.google, event::GOOGLE)),
            microsoft: Arc::new(microsoft::Microsoft::new(world.clone(), clients.microsoft, event::MICROSOFT)),
            world, loaded: Once::new(),
        })
    }
    /// Reads what was saved, once. Whoever comes while it is being read waits for it.
    fn load(&self) {
        self.loaded.call_once(|| {
            self.feed.load();
            self.ticktick.load();
            self.links.load();
            self.google.load();
            self.microsoft.load();
        });
    }
    /// Asks every source that is due after so many minutes, each on its own, so that a slow one
    /// holds up nobody. TickTick is asked every minute: ticking off there should show here.
    fn refresh(&self, minute: u64) {
        let due = |provider: Provider| minute % if provider == Provider::TickTick { 1 } else { 5 } == 0;
        for link in [self.feed.clone(), self.ticktick.clone()].into_iter().chain(self.links.each()) {
            if link.is_live() && due(link.provider()) {
                work(move || drop(link.refresh()));
            }
        }
        if minute % 5 == 0 && self.google.is_live() {
            let google = self.google.clone();
            work(move || drop(google.refresh()));
        }
        if minute % 5 == 0 && self.microsoft.is_live() {
            let microsoft = self.microsoft.clone();
            work(move || drop(microsoft.refresh()));
        }
    }
}
fn work(act: impl FnOnce() + Send + 'static) {
    drop(thread::Builder::new().name("refresh".into()).spawn(act));
}
fn keep_fresh(sources: &Weak<Sources>) {
    for minute in 0.. {
        let Some(sources) = sources.upgrade() else { return };
        sources.load();
        sources.refresh(minute);
        drop(sources);
        thread::sleep(Duration::from_secs(60));
    }
}
pub fn open(page: &Url) -> bool {
    use windows::{
        core::{w, HSTRING, PCWSTR},
        Win32::{
            System::Com::{CoInitializeEx, COINIT_APARTMENTTHREADED},
            UI::{Shell::ShellExecuteW, WindowsAndMessaging::SW_SHOWNORMAL},
        },
    };
    let page = HSTRING::from(page.as_str());
    // On a thread of its own: Windows wants one it can set up in its way.
    let opened = thread::spawn(move || unsafe {
        let _ = CoInitializeEx(None, COINIT_APARTMENTTHREADED);
        // More than 32 means it was opened.
        ShellExecuteW(None, w!("open"), &page, PCWSTR::null(), PCWSTR::null(), SW_SHOWNORMAL).0 as usize > 32
    });
    opened.join().unwrap_or(false)
}
