//! Signing in to Google and Microsoft in the system's browser (OAuth for desktop apps, PKCE), and
//! asking their services with what comes back. Codes and tokens never reach the page.

use super::{
    lock,
    net::{Request, Response, Stop},
    store::{random, Secret},
    words::Fault,
    World,
};
use crate::language;
use base64::{engine::general_purpose::URL_SAFE_NO_PAD, Engine};
use serde_json::{json, Value};
use sha2::{Digest, Sha256};
use std::{
    io::{ErrorKind, Read, Write},
    net::{TcpListener, TcpStream},
    sync::{Arc, Mutex},
    thread,
    time::{Duration, Instant},
};
use url::Url;

const ASK: Duration = Duration::from_secs(20);
const SIGN_IN: Duration = Duration::from_secs(5 * 60);

/// What can go wrong with an account. Only these reach the page and the log, never the words of a
/// server.
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Trouble {
    /// This app is not known there, or not allowed to ask.
    App,
    Denied,
    /// The school or company does not allow it.
    Closed,
    Again,
    Permission,
    /// More calendars or lists than are read.
    TooManyLists,
    TooMuch,
    Http(u16),
    Unreadable,
    LoginSlow,
    Cancelled,
    Storage,
    Slow,
    Offline,
}
impl Trouble {
    pub fn name(self) -> &'static str {
        match self {
            Trouble::App => "app",
            Trouble::Denied => "denied",
            Trouble::Closed => "closed",
            Trouble::Again => "sign-in-again",
            Trouble::Permission => "permission",
            Trouble::TooManyLists => "too-many-lists",
            Trouble::TooMuch => "too-much",
            Trouble::Http(_) => "http",
            Trouble::Unreadable => "unreadable",
            Trouble::LoginSlow => "login-slow",
            Trouble::Cancelled => "cancelled",
            Trouble::Storage => "storage",
            Trouble::Slow => "slow",
            Trouble::Offline => "offline",
        }
    }
    pub fn status(self) -> i64 {
        match self {
            Trouble::Http(status) => status.into(),
            _ => 0,
        }
    }
    /// Only the user can mend it, by signing in.
    pub fn needs_login(self) -> bool {
        matches!(self, Trouble::Again | Trouble::Http(401))
    }
    fn of(reason: &str, status: u16) -> Trouble {
        match reason {
            "access_denied" => Trouble::Denied,
            "admin_policy_enforced" | "org_internal" => Trouble::Closed,
            "invalid_grant" | "unauthorized" => Trouble::Again,
            "invalid_client" | "deleted_client" | "unauthorized_client" | "accessNotConfigured" | "SERVICE_DISABLED" => {
                Trouble::App
            }
            "insufficient_scope" | "insufficientPermissions" => Trouble::Permission,
            _ => Trouble::Http(status),
        }
    }
}
impl From<Fault> for Trouble {
    fn from(fault: Fault) -> Trouble {
        match fault {
            Fault::Slow => Trouble::Slow,
            Fault::Cancelled => Trouble::Cancelled,
            Fault::TooBig => Trouble::TooMuch,
            Fault::Storage => Trouble::Storage,
            // Their addresses are right, so a name that is not found is a missing network.
            _ => Trouble::Offline,
        }
    }
}

/// The registration of this app, from `desktop-clients.json`.
#[derive(Clone)]
pub struct Client {
    pub id: String,
    pub secret: Option<Secret>,
}
#[derive(Clone)]
struct Tokens {
    access: Secret,
    refresh: Secret,
    until: i64,
}
/// Where and how one signs in.
pub struct Service {
    pub page: &'static str,
    pub token: &'static str,
    pub scopes: &'static [&'static str],
    /// The app's own address as it is registered there.
    pub host: &'static str,
    pub extra: &'static [(&'static str, &'static str)],
    /// Whether it wants to hear the scopes again with every new token.
    pub scopes_again: bool,
    /// Whether the user allowed what is needed.
    pub enough: fn(&str) -> bool,
    pub file: &'static str,
}
/// A connection: this app, its tokens, and whose turn it is.
pub struct Account {
    world: Arc<World>,
    pub service: &'static Service,
    inner: Mutex<Inner>,
    /// Two parts of one refresh do not both ask for a new token.
    renewing: Mutex<()>,
}
struct Inner {
    client: Option<Client>,
    tokens: Option<Tokens>,
    turn: u64,
    stop: Stop,
}
impl Inner {
    fn next(&mut self) -> Turn {
        self.stop.now();
        self.stop = Stop::open();
        self.turn += 1;
        Turn { number: self.turn, stop: self.stop.clone() }
    }
}
/// One refresh or sign-in. When a newer one begins, everything it still does comes to nothing.
#[derive(Clone)]
pub struct Turn {
    number: u64,
    stop: Stop,
}

impl Account {
    pub fn new(world: Arc<World>, service: &'static Service, client: Option<Client>) -> Account {
        let inner = Inner { client, tokens: None, turn: 0, stop: Stop::open() };
        Account { world, service, inner: Mutex::new(inner), renewing: Mutex::default() }
    }
    pub fn known(&self) -> bool {
        lock(&self.inner).client.is_some()
    }
    pub fn connected(&self) -> bool {
        lock(&self.inner).tokens.is_some()
    }
    /// The authorization of the last time. Its access token is taken as over.
    pub fn load(&self) {
        let store = &self.world.store;
        let saved = store.read(self.service.file).and_then(|file| store.open(&file["encrypted"]));
        let tokens = saved.and_then(|text| {
            let value: Value = serde_json::from_str(text.open()).ok()?;
            let refresh = value["refreshToken"].as_str().filter(|token| !token.is_empty())?;
            Some(Tokens { access: Secret::default(), refresh: Secret::new(refresh), until: 0 })
        });
        let mut inner = lock(&self.inner);
        if inner.client.is_some() {
            inner.tokens = tokens;
        }
    }
    /// Begins a turn if `may` agrees; nothing else can begin or end in between.
    /// `may` and `act` below take the lock of what is shown; it is never held on the way in here.
    pub fn begin(&self, may: impl FnOnce() -> bool) -> Option<Turn> {
        let mut inner = lock(&self.inner);
        may().then(|| inner.next())
    }
    pub fn cancel(&self) {
        lock(&self.inner).stop.now();
    }
    /// Does it only if the turn is still the last one, and nothing can come in between.
    pub fn if_mine<T>(&self, turn: &Turn, act: impl FnOnce() -> Result<T, Trouble>) -> Result<T, Trouble> {
        let inner = lock(&self.inner);
        if inner.turn != turn.number {
            return Err(Trouble::Cancelled);
        }
        act()
    }
    fn keep(&self, inner: &mut Inner, tokens: Tokens) -> Result<(), Trouble> {
        let store = &self.world.store;
        let text = json!({
            "accessToken": tokens.access.open(),
            "refreshToken": tokens.refresh.open(),
            "expiresAt": tokens.until,
        });
        store.write(self.service.file, &json!({ "encrypted": store.seal(&Secret::new(text.to_string()))? }))?;
        inner.tokens = Some(tokens);
        Ok(())
    }
    /// Ends the connection here, with `act` for what was read through it. What comes back can be
    /// given back to the service.
    pub fn forget(&self, act: impl FnOnce() -> Result<(), Fault>) -> (Option<Secret>, Result<(), Fault>) {
        let mut inner = lock(&self.inner);
        inner.next();
        let token = inner.tokens.take().map(|tokens| tokens.refresh);
        let (cleared, done) = (self.world.store.clear(self.service.file), act());
        (token, cleared.and(done))
    }

    fn json(&self, request: Request, turn: &Turn) -> Result<Value, Trouble> {
        let answer = self.world.net.send(&request, &turn.stop.within(ASK))?;
        let body = answer.json().filter(Value::is_object);
        if answer.ok() {
            return body.ok_or(Trouble::Unreadable);
        }
        Err(refused(&answer, body.unwrap_or_default()))
    }
    fn access(&self, turn: &Turn) -> Result<Secret, Trouble> {
        let _one = lock(&self.renewing);
        let (client, old) = {
            let inner = lock(&self.inner);
            if inner.turn != turn.number {
                return Err(Trouble::Cancelled);
            }
            match (&inner.client, &inner.tokens) {
                (Some(client), Some(tokens)) => (client.clone(), tokens.clone()),
                _ => return Err(Trouble::Again),
            }
        };
        if old.until > (self.world.now)() + 60_000 {
            return Ok(old.access);
        }
        let mut fields = vec![
            ("client_id", client.id.as_str()),
            ("grant_type", "refresh_token"),
            ("refresh_token", old.refresh.open()),
        ];
        let scopes = self.service.scopes.join(" ");
        if self.service.scopes_again {
            fields.push(("scope", &scopes));
        }
        if let Some(secret) = &client.secret {
            fields.push(("client_secret", secret.open()));
        }
        let answer = self.json(Request::form(at(self.service.token), &fields), turn)?;
        let tokens = self.tokens(&answer, Some(old.refresh))?;
        let access = tokens.access.clone();
        let mut inner = lock(&self.inner);
        if inner.turn != turn.number {
            return Err(Trouble::Cancelled);
        }
        self.keep(&mut inner, tokens)?;
        Ok(access)
    }
    fn tokens(&self, answer: &Value, old: Option<Secret>) -> Result<Tokens, Trouble> {
        let text = |name: &str| answer[name].as_str().filter(|text| !text.is_empty());
        let access = text("access_token").ok_or(Trouble::Unreadable)?;
        let seconds = answer["expires_in"].as_f64().ok_or(Trouble::Unreadable)?;
        let refresh = text("refresh_token").map(Secret::new).or(old).ok_or(Trouble::Again)?;
        Ok(Tokens { access: Secret::new(access), refresh, until: (self.world.now)() + (seconds.max(1.0) * 1000.0) as i64 })
    }
    /// Asks the service with the user's authorization; once more if the token was over early.
    pub fn get(&self, url: &Url, turn: &Turn) -> Result<Value, Trouble> {
        for _ in 0..2 {
            let token = self.access(turn)?;
            let request = Request::get(url.clone())
                .with("Authorization", format!("Bearer {}", token.open()))
                .with("Accept", "application/json");
            match self.json(request, turn) {
                Err(trouble) if trouble.needs_login() => {
                    let mut inner = lock(&self.inner);
                    if let Some(tokens) = inner.tokens.as_mut().filter(|tokens| tokens.access == token) {
                        tokens.until = 0;
                    }
                }
                other => return other,
            }
        }
        Err(Trouble::Again)
    }

    /// The whole way through the browser. Blocks until it is over, five minutes at most.
    pub fn sign_in(&self, turn: &Turn) -> Result<(), Trouble> {
        let client = lock(&self.inner).client.clone().ok_or(Trouble::App)?;
        let server = TcpListener::bind("127.0.0.1:0").map_err(|_| Trouble::Offline)?;
        server.set_nonblocking(true).map_err(|_| Trouble::Offline)?;
        let own = format!("{}:{}", self.service.host, server.local_addr().map_err(|_| Trouble::Offline)?.port());
        let back = format!("http://{own}/oauth2callback");
        let (verifier, state) = (URL_SAFE_NO_PAD.encode(random::<48>()), URL_SAFE_NO_PAD.encode(random::<32>()));
        let mut page = at(self.service.page);
        page.query_pairs_mut()
            .extend_pairs(self.service.extra)
            .append_pair("client_id", &client.id)
            .append_pair("redirect_uri", &back)
            .append_pair("response_type", "code")
            .append_pair("scope", &self.service.scopes.join(" "))
            .append_pair("code_challenge", &URL_SAFE_NO_PAD.encode(Sha256::digest(&verifier)))
            .append_pair("code_challenge_method", "S256")
            .append_pair("state", &state);
        if !(self.world.browser)(&page) {
            return Err(Trouble::Offline);
        }
        let code = wait(&server, &own, &state, &turn.stop.within(SIGN_IN))?;
        // No one else has anything to say to it.
        drop(server);
        let mut fields = vec![
            ("client_id", client.id.as_str()),
            ("code", code.open()),
            ("code_verifier", &verifier),
            ("redirect_uri", &back),
            ("grant_type", "authorization_code"),
        ];
        if let Some(secret) = &client.secret {
            fields.push(("client_secret", secret.open()));
        }
        let answer = self.json(Request::form(at(self.service.token), &fields), turn)?;
        if answer["scope"].as_str().is_some_and(|scope| !(self.service.enough)(scope)) {
            return Err(Trouble::Permission);
        }
        let tokens = self.tokens(&answer, None)?;
        let mut inner = lock(&self.inner);
        if inner.turn != turn.number {
            return Err(Trouble::Cancelled);
        }
        self.keep(&mut inner, tokens)
    }
    /// Tells the service that the authorization is over.
    pub fn revoke(&self, url: &'static str, token: &Secret) -> Result<(), Trouble> {
        let request = Request::form(at(url), &[("token", token.open())]);
        let answer = self.world.net.send(&request, &Stop::after(ASK))?;
        // 400: it was over already.
        if answer.ok() || answer.status == 400 { Ok(()) } else { Err(Trouble::Http(answer.status)) }
    }
}
/// An address that stands in this program.
pub fn at(url: &'static str) -> Url {
    url.parse().expect("an address in the program")
}
fn refused(answer: &Response, body: Value) -> Trouble {
    let error = &body["error"];
    let reason = [error, &error["errors"][0]["reason"], &error["status"]].into_iter().find_map(Value::as_str);
    Trouble::of(reason.unwrap_or_default(), answer.status)
}

/// Waits for the browser to come back with the code. Anybody on this computer can knock here, so
/// only the one that knows `state` is let in, and only once.
fn wait(server: &TcpListener, own: &str, state: &str, stop: &Stop) -> Result<Secret, Trouble> {
    // A browser opens lines it does not use; none of them may hold up the others.
    let mut lines: Vec<(TcpStream, Vec<u8>, Instant)> = vec![];
    loop {
        match stop.check() {
            Err(Fault::Slow) => return Err(Trouble::LoginSlow),
            Err(_) => return Err(Trouble::Cancelled),
            Ok(()) => {}
        }
        while let Ok((line, _)) = server.accept() {
            if lines.len() < 30 && line.set_nonblocking(true).is_ok() {
                lines.push((line, vec![], Instant::now()));
            }
        }
        let mut code = None;
        lines.retain_mut(|(line, heard, since)| {
            let mut room = [0; 4096];
            loop {
                match line.read(&mut room) {
                    Ok(0) => return false,
                    Ok(length) => heard.extend(&room[..length]),
                    Err(error) if error.kind() == ErrorKind::WouldBlock => break,
                    Err(_) => return false,
                }
                if heard.len() > 32_768 {
                    return false;
                }
            }
            if !heard.windows(4).any(|end| end == b"\r\n\r\n") {
                return since.elapsed() < Duration::from_secs(10);
            }
            let (status, words, result) = answer(&String::from_utf8_lossy(heard), own, state);
            // After the first good answer there is no second one.
            if code.is_none() {
                say(line, status, words);
                code = result;
            }
            false
        });
        if let Some(code) = code {
            return code;
        }
        thread::sleep(Duration::from_millis(50));
    }
}
type Came = Option<Result<Secret, Trouble>>;
fn answer(request: &str, own: &str, state: &str) -> (&'static str, &'static str, Came) {
    let mut lines = request.split("\r\n");
    let mut first = lines.next().unwrap_or_default().split(' ');
    let (method, path) = (first.next(), first.next().unwrap_or_default());
    let mut hosts = lines.filter_map(|line| line.split_once(':')).filter(|(name, _)| name.eq_ignore_ascii_case("host"));
    let host = hosts.next().map(|(_, value)| value.trim());
    let url = Url::parse(&format!("http://{own}{path}")).ok().filter(|url| url.path() == "/oauth2callback");
    let (Some("GET"), true, Some(url)) = (method, host == Some(own), url) else {
        return ("404 Not Found", "", None);
    };
    let field = |name: &str| url.query_pairs().find(|(own, _)| own == name).map(|(_, value)| value.into_owned());
    if !same(&field("state").unwrap_or_default(), state) {
        return ("400 Bad Request", "", None);
    }
    let result = match (field("error"), field("code").filter(|code| !code.is_empty())) {
        (None, Some(code)) => Ok(Secret::new(code)),
        (Some(error), _) => Err(match Trouble::of(&error, 0) {
            Trouble::Http(_) => Trouble::Denied,
            trouble => trouble,
        }),
        _ => Err(Trouble::Denied),
    };
    let words = language::pick(match result {
        Ok(_) => ("登录好了。可以关掉这个页面，回到 Dayweave。", "You are signed in. You can close this page and go back to Dayweave."),
        Err(_) => ("没有登录成功，请回到 Dayweave 看原因。", "The sign-in did not work. Dayweave says why."),
    });
    ("200 OK", words, Some(result))
}
/// Takes as long for a near miss as for a far one.
fn same(a: &str, b: &str) -> bool {
    a.len() == b.len() && a.bytes().zip(b.bytes()).fold(0, |all, (a, b)| all | (a ^ b)) == 0
}
fn say(line: &mut TcpStream, status: &str, words: &str) {
    let body = format!("<!doctype html><html lang=\"{}\"><meta charset=\"utf-8\"><title>Dayweave</title><h2>{words}</h2></html>", language::pick(("zh", "en")));
    let head = format!(
        "HTTP/1.1 {status}\r\nContent-Type: text/html; charset=utf-8\r\nContent-Length: {}\r\nCache-Control: no-store\r\n\
         Content-Security-Policy: default-src 'none'\r\nReferrer-Policy: no-referrer\r\nConnection: close\r\n\r\n",
        body.len()
    );
    let _ = line.set_nonblocking(false);
    let _ = line.set_write_timeout(Some(Duration::from_secs(2)));
    let _ = line.write_all((head + &body).as_bytes());
}

/// The text of a little HTML, as calendars and task lists keep their notes.
pub fn plain(html: &str) -> String {
    let mut text = String::with_capacity(html.len());
    let mut rest = html;
    while let Some(at) = rest.find('<') {
        text.push_str(&rest[..at]);
        let Some(end) = rest[at..].find('>') else {
            text.push_str(&rest[at..]);
            rest = "";
            break;
        };
        let tag = rest[at + 1..at + end].trim().trim_end_matches('/').trim_end().to_ascii_lowercase();
        if matches!(tag.as_str(), "br" | "/p" | "/div") {
            text.push('\n');
        }
        rest = &rest[at + end + 1..];
    }
    text.push_str(rest);
    // `&amp;` last, so that `&amp;lt;` stays the text it is.
    let signs = [("&nbsp;", " "), ("&lt;", "<"), ("&gt;", ">"), ("&quot;", "\""), ("&#39;", "'"), ("&amp;", "&")];
    signs.iter().fold(text, |text, (sign, letter)| if text.contains(sign) { text.replace(sign, letter) } else { text })
}
