//! What the page can ask of the sources (names: src/shared/ipc.ts). Every argument is checked
//! here before anything is done with it (ADR 0001).

use super::{
    calendar::Provider,
    kinds::Range,
    names::invoke,
    zone::Moment,
    Sources,
};
use serde::{de::DeserializeOwned, Deserialize, Serialize};
use serde_json::Value;

const WRONG: &str = "not a valid message";

fn read<T: DeserializeOwned>(value: Value, good: impl Fn(&T) -> bool) -> Result<T, String> {
    serde_json::from_value(value).ok().filter(good).ok_or_else(|| WRONG.into())
}
fn range(value: Value) -> Result<Range, String> {
    #[derive(Deserialize)]
    #[serde(deny_unknown_fields)]
    struct Shown {
        from: Moment,
        to: Moment,
    }
    let Shown { from, to } = read(value, |_| true)?;
    Some(Range { from, to }).filter(Range::good).ok_or_else(|| WRONG.into())
}
fn short(text: &str, most: usize) -> bool {
    text.encode_utf16().count() <= most
}
fn ids(value: Value) -> Result<Vec<String>, String> {
    read(value, |ids: &Vec<String>| ids.len() <= 20 && ids.iter().all(|id| short(id, 2000)))
}
fn id(value: Value) -> Result<String, String> {
    read(value, |id: &String| short(id, 100))
}
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct NewLink {
    url: String,
    /// Which program it comes from, as the page knows it by its address.
    provider: String,
}
#[derive(Deserialize)]
#[serde(deny_unknown_fields, rename_all = "camelCase")]
struct NewFile {
    name: String,
    text: String,
    replace_id: Option<String>,
}

impl Sources {
    /// Can take as long as the network does: never call it on the window's thread.
    pub fn answer(&self, channel: &str, value: Value) -> Result<Value, String> {
        fn json(value: impl Serialize) -> Result<Value, String> {
            serde_json::to_value(value).map_err(|_| "no answer".into())
        }
        self.load();
        let Sources { feed, ticktick, links, google, microsoft, .. } = self;
        // These take an argument, all others none.
        match channel {
            invoke::SUBSCRIPTION_RANGE => return json(feed.set_range(range(value)?)),
            invoke::TICK_TICK_RANGE => return json(ticktick.set_range(range(value)?)),
            invoke::GOOGLE_RANGE => return json(google.set_range(range(value)?)),
            invoke::GOOGLE_SELECT => return json(google.select(&ids(value)?)),
            invoke::MICROSOFT_SELECT => return json(microsoft.select(&ids(value)?)),
            invoke::LINKS_ADD => {
                let NewLink { url, provider } = read(value, |link: &NewLink| short(&link.url, 8192))?;
                return json(self.add(&url, Provider::read(&provider).ok_or(WRONG)?));
            }
            invoke::LINKS_REFRESH => return json(links.refresh(&id(value)?)),
            invoke::LINKS_REMOVE => return json(links.remove(&id(value)?)),
            invoke::LINKS_RANGE => return json(links.set_range(range(value)?)),
            invoke::FILE_CHOOSE => {
                let chosen = (self.world.file)(read(value, |_: &bool| true)?);
                return json(chosen.map_err(|()| "not to be read")?);
            }
            invoke::FILE_PREVIEW => {
                let id = |id: &Option<String>| id.as_ref().is_none_or(|id| short(id, 100));
                let NewFile { name, text, replace_id } =
                    read(value, |file: &NewFile| short(&file.name, 1000) && id(&file.replace_id))?;
                return json(links.preview(&name, text, replace_id.as_deref()));
            }
            invoke::FILE_COMMIT => return json(links.commit(&id(value)?)),
            _ if !value.is_null() => return Err(WRONG.into()),
            _ => {}
        }
        match channel {
            invoke::SUBSCRIPTION_STATE => json(feed.state()),
            invoke::SUBSCRIPTION_REFRESH => json(feed.refresh()),
            invoke::SUBSCRIPTION_REMOVE => json(take_away(feed)),
            invoke::TICK_TICK_STATE => json(ticktick.state()),
            invoke::TICK_TICK_REFRESH => json(ticktick.refresh()),
            invoke::TICK_TICK_REMOVE => json(take_away(ticktick)),
            invoke::GOOGLE_STATE => json(google.state()),
            invoke::GOOGLE_CONNECT => json(google.connect()),
            invoke::GOOGLE_CANCEL => json(google.cancel()),
            invoke::GOOGLE_REFRESH => json(google.refresh()),
            invoke::GOOGLE_DISCONNECT => json(google.disconnect()),
            invoke::MICROSOFT_STATE => json(microsoft.state()),
            invoke::MICROSOFT_CONNECT => json(microsoft.connect()),
            invoke::MICROSOFT_CANCEL => json(microsoft.cancel()),
            invoke::MICROSOFT_REFRESH => json(microsoft.refresh()),
            invoke::MICROSOFT_DISCONNECT => json(microsoft.disconnect()),
            invoke::LINKS_STATE => json(links.state()),
            invoke::FILE_CANCEL => {
                links.cancel();
                Ok(Value::Null)
            }
            _ => Err("no such message".into()),
        }
    }
    /// A link that is one of the two old ones is refreshed where it is.
    fn add(&self, link: &str, provider: Provider) -> super::links::State {
        let url = super::download::address(link).ok();
        for (own, id) in [(&self.feed, "legacy"), (&self.ticktick, "ticktick")] {
            if url.as_ref().is_some_and(|url| own.leads_to(url)) {
                let error = own.refresh().error;
                return super::links::State { added_id: Some(id.into()), error, ..self.links.state() };
            }
        }
        self.links.add(link, provider)
    }
}
fn take_away(link: &super::link::Link) -> super::kinds::Snapshot {
    match link.remove() {
        Ok(()) => link.state(),
        Err(_) => super::kinds::Snapshot { error: "没有移除成功，请再试一次".into(), ..link.state() },
    }
}
