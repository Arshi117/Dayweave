//! Microsoft To Do: the user's lists and what is still to be done in those that are chosen.

use super::{
    kinds::{cut, mark, read_list, Task, MOST},
    lock,
    login::{at, plain, Account, Client, Service, Trouble, Turn},
    settle::{settle, Part},
    words::while_last_shows,
    zone::{day_key, read_iso_wall, read_offset, Moment, Zone},
    World,
};
use crate::log::{self, Fact};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::{
    collections::HashSet,
    sync::{Arc, Mutex},
};
use url::Url;

pub const SERVICE: Service = Service {
    page: "https://login.microsoftonline.com/common/oauth2/v2.0/authorize",
    token: "https://login.microsoftonline.com/common/oauth2/v2.0/token",
    scopes: &["https://graph.microsoft.com/Tasks.Read", "offline_access"],
    host: "localhost",
    extra: &[("prompt", "select_account"), ("response_mode", "query")],
    scopes_again: true,
    enough: |scope| {
        let short = |given: &str| given.to_lowercase().trim_start_matches("https://graph.microsoft.com/") == "tasks.read";
        scope.split(' ').any(short)
    },
    file: "microsoft-authorization.json",
};
const CACHE: &str = "microsoft-tasks.json";
const CHOSEN: usize = 20;
const PROVIDER: &str = "microsoft-todo";

#[derive(Clone, Debug, Deserialize, PartialEq, Serialize)]
pub struct List {
    pub id: String,
    pub name: String,
    #[serde(default)]
    pub selected: bool,
}
#[derive(Clone, Debug, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct State {
    pub configured: bool,
    pub connected: bool,
    pub authorizing: bool,
    pub refreshing: bool,
    pub reconnect_required: bool,
    pub lists: Vec<List>,
    pub tasks: Vec<Task>,
    pub last_synced: Option<Moment>,
    pub error: String,
}
pub struct Microsoft {
    world: Arc<World>,
    account: Account,
    state: Mutex<State>,
    /// What was chosen in the old app, until the account is connected again.
    chosen: Mutex<Vec<List>>,
    channel: &'static str,
}

fn words(trouble: Trouble) -> &'static str {
    match trouble {
        Trouble::App => "这个版本连不了微软账号，请更新应用",
        Trouble::Denied | Trouble::Closed => "没有登录成功。学校账号可能需要管理员允许",
        Trouble::Again | Trouble::Http(401) => "要重新登录",
        Trouble::Permission => "登录时请允许读取任务，再登录一次",
        Trouble::TooManyLists | Trouble::TooMuch => "待办太多：最多 20 个清单、5000 项",
        Trouble::Http(403) => "没有权限读取，请检查账号",
        Trouble::Http(400) => "微软没有接受这次读取（400），请再试一次",
        Trouble::Http(404) => "这个清单已经不在了，请去掉它",
        Trouble::Http(429) => "读得太频繁，过一会儿再试",
        Trouble::Http(500..) | Trouble::Slow => "服务器没有回应",
        Trouble::Http(_) => "没读出来",
        Trouble::Unreadable => "微软给的内容读不懂，请再试一次",
        Trouble::LoginSlow => "等得太久了，请重新登录",
        Trouble::Cancelled => "已取消",
        Trouble::Storage => "没存上，请再试一次",
        Trouble::Offline => "没有网络",
    }
}

impl Microsoft {
    pub fn new(world: Arc<World>, client: Option<Client>, channel: &'static str) -> Microsoft {
        let account = Account::new(world.clone(), &SERVICE, client);
        Microsoft { world, account, state: Mutex::default(), chosen: Mutex::default(), channel }
    }
    pub fn state(&self) -> State {
        lock(&self.state).clone()
    }
    fn change(&self, act: impl FnOnce(&mut State)) -> State {
        act(&mut lock(&self.state));
        self.world.tell(self.channel, || json!(self.state()));
        self.state()
    }
    pub fn load(&self) {
        self.account.load();
        let (known, connected) = (self.account.known(), self.account.connected());
        let mut state = lock(&self.state);
        (state.configured, state.connected) = (known, connected);
        let cache = self.world.store.read(CACHE);
        if let (false, Some(cache)) = (connected, &cache) {
            *lock(&self.chosen) = read_list(&cache["lists"], 1000, |_: &List| true);
        }
        if let (true, Some(cache)) = (connected, cache) {
            state.lists = read_list(&cache["lists"], 1000, |_: &List| true);
            state.tasks = read_list(&cache["tasks"], MOST, |task: &Task| task.provider == PROVIDER);
            state.last_synced = cache["lastSynced"].as_i64();
        }
    }
    /// Whether it can be asked without the user.
    pub fn is_live(&self) -> bool {
        let state = lock(&self.state);
        state.connected && !state.reconnect_required
    }
    pub fn connect(&self) -> State {
        let turn = self.account.begin(|| {
            let mut state = lock(&self.state);
            let may = !state.authorizing && state.configured;
            if may {
                (state.authorizing, state.refreshing) = (true, false);
                state.error.clear();
            }
            may
        });
        let Some(turn) = turn else { return self.state() };
        self.change(|_| ());
        let done = self.account.sign_in(&turn).and_then(|()| {
            self.account.if_mine(&turn, || {
                // Another account may have signed in; nothing of the last one stays.
                let lists = std::mem::take(&mut *lock(&self.chosen));
                self.replace(State { configured: true, connected: true, lists, ..Default::default() })
            })
        });
        if let Err(trouble) = done {
            self.report("microsoft.connect-failed", trouble);
            // The last connection, if there is one, goes on as before.
            let _ = self.account.if_mine(&turn, || {
                let mut state = lock(&self.state);
                state.authorizing = false;
                state.error = words(trouble).into();
                Ok(())
            });
            return self.change(|_| ());
        }
        self.refresh()
    }
    pub fn cancel(&self) -> State {
        if lock(&self.state).authorizing {
            self.account.cancel();
        }
        self.state()
    }
    fn report(&self, event: &'static str, trouble: Trouble) {
        log::warn(event, &[("why", Fact::Word(trouble.name())), ("status", Fact::Number(trouble.status()))]);
    }
    /// Saved first: what is shown is also there at the next start.
    fn replace(&self, next: State) -> Result<(), Trouble> {
        let body = json!({ "lists": next.lists, "tasks": next.tasks, "lastSynced": next.last_synced });
        self.world.store.write(CACHE, &body)?;
        *lock(&self.state) = next;
        Ok(())
    }

    /// A whole list. Microsoft gives the address of the next page; it must be the same list, or
    /// the authorization would go somewhere else.
    fn collection(&self, list: Url, turn: &Turn) -> Result<Vec<Value>, Trouble> {
        let mut next = list.clone();
        // Some accounts refuse to give only some of the fields, so whole items are asked for.
        next.set_query(Some("$top=100"));
        let (mut all, mut seen) = (vec![], HashSet::new());
        loop {
            let same = next.origin() == list.origin() && next.path() == list.path();
            if !same || !seen.insert(next.clone()) {
                return Err(Trouble::Unreadable);
            }
            let mut answer = self.account.get(&next, turn)?;
            let Value::Array(items) = answer["value"].take() else { return Err(Trouble::Unreadable) };
            all.extend(items);
            if all.len() > 10_000 || seen.len() > 100 {
                return Err(Trouble::TooMuch);
            }
            match answer["@odata.nextLink"].as_str() {
                Some(link) if !link.is_empty() => next = link.parse().map_err(|_| Trouble::Unreadable)?,
                _ => return Ok(all),
            }
        }
    }
    fn tasks(&self, list: &List, turn: &Turn) -> Result<Vec<Task>, Trouble> {
        let mut url = at("https://graph.microsoft.com/v1.0/me/todo/lists");
        url.path_segments_mut().expect("a path").extend([&list.id, "tasks"]);
        let items = self.collection(url, turn)?;
        let local = (self.world.zone)();
        let open = items.iter().filter(|item| item["status"] != "completed" && item["id"].is_string());
        open.map(|item| task(item, list, &local)).collect()
    }

    pub fn refresh(&self) -> State {
        let turn = self.account.begin(|| {
            let mut state = lock(&self.state);
            let may = state.connected && !state.authorizing && !state.refreshing;
            if may {
                state.refreshing = true;
                state.error.clear();
            }
            may
        });
        let Some(turn) = turn else { return self.state() };
        self.change(|_| ());
        if let Err(trouble) = self.work(&turn) {
            self.report("microsoft.refresh-failed", trouble);
            let _ = self.account.if_mine(&turn, || {
                let mut state = lock(&self.state);
                state.refreshing = false;
                state.error = while_last_shows(words(trouble), state.last_synced.is_some());
                state.reconnect_required = trouble.needs_login();
                Ok(())
            });
        }
        self.change(|_| ())
    }
    fn work(&self, turn: &Turn) -> Result<(), Trouble> {
        let before = lock(&self.state).lists.clone();
        let items = self.collection(at("https://graph.microsoft.com/v1.0/me/todo/lists"), turn)?;
        let lists: Vec<List> = items
            .iter()
            .filter_map(|item| {
                let id = item["id"].as_str()?;
                let name = cut(item["displayName"].as_str().unwrap_or_default(), 300);
                Some(List {
                    id: id.into(),
                    name: if name.is_empty() { "未命名清单" } else { name }.into(),
                    selected: before.iter().find(|own| own.id == id).is_none_or(|own| own.selected),
                })
            })
            .collect();
        if lists.len() > 1000 {
            return Err(Trouble::TooManyLists);
        }
        self.account.if_mine(turn, || {
            lock(&self.state).lists = lists.clone();
            Ok(())
        })?;
        self.change(|_| ());
        let chosen: Vec<&List> = lists.iter().filter(|list| list.selected).collect();
        if chosen.len() > CHOSEN {
            return Err(Trouble::TooManyLists);
        }
        let mut parts = vec![];
        for list in &chosen {
            parts.push(match self.tasks(list, turn) {
                Ok(tasks) => Part::Loaded(tasks),
                // What concerns the whole account ends the rest.
                Err(why) if why.needs_login() || matches!(why, Trouble::TooMuch | Trouble::Cancelled) => return Err(why),
                Err(why) => {
                    self.report("microsoft.list-failed", why);
                    Part::Failed(format!("{}：{}", list.name, words(why)))
                }
            });
        }
        self.account.if_mine(turn, || {
            let mut next = self.state();
            let old = |at: usize| next.tasks.iter().filter(|task| task.list_id == chosen[at].id).cloned().collect();
            let done = settle(parts, old, next.last_synced, (self.world.now)());
            next.tasks = done.parts.into_iter().flat_map(|part| part.0).collect();
            if next.tasks.len() > MOST {
                return Err(Trouble::TooMuch);
            }
            next.refreshing = false;
            next.reconnect_required = false;
            next.last_synced = done.last_synced;
            next.error = done.errors.first().cloned().unwrap_or_default();
            self.replace(next)
        })
    }
    pub fn select(&self, ids: &[String]) -> State {
        {
            let mut state = lock(&self.state);
            if state.authorizing || state.refreshing {
                return state.clone();
            }
            if ids.len() > CHOSEN {
                drop(state);
                return self.change(|state| state.error = words(Trouble::TooManyLists).into());
            }
            for list in &mut state.lists {
                list.selected = ids.contains(&list.id);
            }
        }
        self.change(|_| ());
        self.refresh()
    }
    /// Microsoft has no way to give an authorization back; it stays listed in the account.
    pub fn disconnect(&self) -> State {
        let (_, cleared) = self.account.forget(|| {
            let mut state = lock(&self.state);
            *state = State { configured: state.configured, ..Default::default() };
            lock(&self.chosen).clear();
            self.world.store.clear(CACHE)
        });
        if cleared.is_err() {
            self.report("microsoft.disconnect-failed", Trouble::Storage);
            lock(&self.state).error = words(Trouble::Storage).into();
        }
        self.change(|_| ())
    }
}

fn task(item: &Value, list: &List, local: &Zone) -> Result<Task, Trouble> {
    let title = cut(item["title"].as_str().unwrap_or_default(), 300);
    Ok(Task {
        id: format!("microsoft-task:{}", mark(&format!("{}:{}", list.id, item["id"].as_str().unwrap_or_default()))),
        title: if title.is_empty() { "未命名任务" } else { title }.into(),
        provider: PROVIDER.into(),
        list_id: list.id.clone(),
        list_name: list.name.clone(),
        description: plain(cut(item["body"]["content"].as_str().unwrap_or_default(), 12_000)),
        due_date: due_day(&item["dueDateTime"], local).ok_or(Trouble::Unreadable)?,
        due_at: None,
    })
}
/// The day here. Microsoft writes a time and the zone it is meant in, often one of its own.
/// `Some(None)`: due on no day; `None`: not to be understood.
pub fn due_day(due: &Value, local: &Zone) -> Option<Option<String>> {
    if due.is_null() {
        return Some(None);
    }
    let text = due["dateTime"].as_str()?;
    if text.len() == 10 {
        return read_iso_wall(&format!("{text}T00:00:00")).map(|_| Some(text.into()));
    }
    let (wall, rest) = read_iso_wall(text)?;
    let name = due["timeZone"].as_str().unwrap_or_default().trim();
    let zone = match rest {
        "Z" => Zone::UTC,
        "" => match name {
            "" => return None,
            "UTC" | "utc" | "GMT" => Zone::UTC,
            name => Zone::named(name).or_else(|| Zone::of_windows(name))?,
        },
        offset => Zone::Fixed(read_offset(offset)?),
    };
    Some(Some(day_key(local.day(zone.moment(wall)))))
}
