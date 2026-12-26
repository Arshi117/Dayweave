//! The way to the network, and nothing else goes there. Tests use a fake that writes down what
//! was asked for; the real one is Windows' own HTTP, so the system's proxy and certificates count.

use super::words::Fault;
use std::{
    sync::{
        atomic::{AtomicBool, Ordering},
        Arc,
    },
    time::{Duration, Instant},
};
use url::Url;
use windows::{
    core::{Interface, HRESULT, HSTRING},
    Foundation::Uri,
    Storage::Streams::{Buffer, DataReader, IBuffer, InputStreamOptions, UnicodeEncoding},
    Web::Http::{
        Filters::{HttpBaseProtocolFilter, HttpCacheReadBehavior, HttpCacheWriteBehavior, HttpCookieUsageBehavior},
        HttpClient, HttpCompletionOption, HttpMethod, HttpRequestMessage, HttpStringContent,
    },
};
use windows_future::{AsyncStatus, IAsyncInfo};

/// Ends a piece of work: when its time is up, or when nobody wants the result any more.
#[derive(Clone)]
pub struct Stop {
    flag: Arc<AtomicBool>,
    until: Option<Instant>,
}
impl Stop {
    pub fn after(time: Duration) -> Stop {
        Stop::open().within(time)
    }
    /// Only ends when somebody says so.
    pub fn open() -> Stop {
        Stop { flag: Arc::default(), until: None }
    }
    /// A part of the work that has to be done sooner.
    pub fn within(&self, time: Duration) -> Stop {
        Stop { flag: self.flag.clone(), until: Some(Instant::now() + time) }
    }
    pub fn now(&self) {
        self.flag.store(true, Ordering::Relaxed);
    }
    pub fn check(&self) -> Result<(), Fault> {
        if self.flag.load(Ordering::Relaxed) {
            Err(Fault::Cancelled)
        } else if self.until.is_some_and(|until| Instant::now() >= until) {
            Err(Fault::Slow)
        } else {
            Ok(())
        }
    }
}

pub struct Request {
    pub method: &'static str,
    pub url: Url,
    pub headers: Vec<(&'static str, String)>,
    /// The kind of content and the content.
    pub body: Option<(&'static str, String)>,
    /// How much may come back, seeing how it begins.
    pub most: fn(&[u8]) -> usize,
}
impl Request {
    pub fn get(url: Url) -> Request {
        Request { method: "GET", url, headers: vec![], body: None, most: |_| 8 << 20 }
    }
    pub fn form(url: Url, fields: &[(&str, &str)]) -> Request {
        let body = url::form_urlencoded::Serializer::new(String::new()).extend_pairs(fields).finish();
        Request { method: "POST", body: Some(("application/x-www-form-urlencoded", body)), ..Request::get(url) }
    }
    pub fn with(mut self, name: &'static str, value: impl Into<String>) -> Request {
        self.headers.push((name, value.into()));
        self
    }
}
#[derive(Clone, Debug, Default)]
pub struct Response {
    pub status: u16,
    pub headers: Vec<(String, String)>,
    pub body: Vec<u8>,
}
impl Response {
    pub fn header(&self, name: &str) -> Option<&str> {
        self.headers.iter().find(|(own, _)| own.eq_ignore_ascii_case(name)).map(|(_, value)| value.as_str())
    }
    pub fn ok(&self) -> bool {
        (200..300).contains(&self.status)
    }
    pub fn json(&self) -> Option<serde_json::Value> {
        serde_json::from_slice(&self.body).ok()
    }
}
/// Never follows a redirect and never keeps a cookie. An answer of any status is an answer.
pub trait Net: Send + Sync {
    fn send(&self, request: &Request, stop: &Stop) -> Result<Response, Fault>;
}

pub struct Windows;
impl Net for Windows {
    fn send(&self, request: &Request, stop: &Stop) -> Result<Response, Fault> {
        stop.check()?;
        ask(request, stop)
    }
}
fn ask(request: &Request, stop: &Stop) -> Result<Response, Fault> {
    let sent = || -> windows::core::Result<_> {
        let filter = HttpBaseProtocolFilter::new()?;
        filter.SetAllowAutoRedirect(false)?;
        filter.SetAllowUI(false)?;
        filter.SetCookieUsageBehavior(HttpCookieUsageBehavior::NoCookies)?;
        let cache = filter.CacheControl()?;
        cache.SetReadBehavior(HttpCacheReadBehavior::NoCache)?;
        cache.SetWriteBehavior(HttpCacheWriteBehavior::NoCache)?;
        let client = HttpClient::Create(&filter)?;
        let method = HttpMethod::Create(&HSTRING::from(request.method))?;
        let uri = Uri::CreateUri(&HSTRING::from(request.url.as_str()))?;
        let message = HttpRequestMessage::Create(&method, &uri)?;
        let headers = message.Headers()?;
        for (name, value) in &request.headers {
            headers.TryAppendWithoutValidation(&HSTRING::from(*name), &HSTRING::from(value))?;
        }
        if let Some((kind, body)) = &request.body {
            message.SetContent(&HttpStringContent::CreateFromStringWithEncodingAndMediaType(
                &HSTRING::from(body),
                UnicodeEncoding::Utf8,
                &HSTRING::from(*kind),
            )?)?;
        }
        let going = client.SendRequestWithOptionAsync(&message, HttpCompletionOption::ResponseHeadersRead)?;
        Ok((client, going))
    };
    let (_client, going) = sent().map_err(fault)?;
    wait(&going.cast().map_err(fault)?, stop)?;
    let answer = going.GetResults().map_err(fault)?;

    let mut response = Response { status: answer.StatusCode().map_err(fault)?.0 as u16, ..Default::default() };
    let content = answer.Content().map_err(fault)?;
    let own = answer.Headers().map_err(fault)?;
    for pair in &own {
        response.headers.push((pair.Key().map_err(fault)?.to_string(), pair.Value().map_err(fault)?.to_string()));
    }
    for pair in &content.Headers().map_err(fault)? {
        response.headers.push((pair.Key().map_err(fault)?.to_string(), pair.Value().map_err(fault)?.to_string()));
    }
    let opening = content.ReadAsInputStreamAsync().map_err(fault)?;
    wait(&opening.cast().map_err(fault)?, stop)?;
    let stream = opening.GetResults().map_err(fault)?;
    let room = Buffer::Create(1 << 16).map_err(fault)?;
    loop {
        let reading = stream.ReadAsync(&room, 1 << 16, InputStreamOptions::Partial).map_err(fault)?;
        wait(&reading.cast().map_err(fault)?, stop)?;
        let part = bytes(&reading.GetResults().map_err(fault)?).map_err(fault)?;
        if part.is_empty() {
            return Ok(response);
        }
        response.body.extend(part);
        if response.body.len() > (request.most)(&response.body) {
            // What an error says is only looked at, so its beginning is enough.
            return if response.ok() { Err(Fault::TooBig) } else { Ok(response) };
        }
    }
}
fn bytes(part: &IBuffer) -> windows::core::Result<Vec<u8>> {
    let mut bytes = vec![0; part.Length()? as usize];
    DataReader::FromBuffer(part)?.ReadBytes(&mut bytes)?;
    Ok(bytes)
}
/// Waits for Windows, but never longer than the work may take.
fn wait(work: &IAsyncInfo, stop: &Stop) -> Result<(), Fault> {
    loop {
        match work.Status().map_err(fault)? {
            AsyncStatus::Completed => return Ok(()),
            AsyncStatus::Error => return Err(work.ErrorCode().map_or(Fault::Offline, code)),
            AsyncStatus::Canceled => return Err(Fault::Cancelled),
            _ => {}
        }
        if let Err(why) = stop.check() {
            let _ = work.Cancel();
            return Err(why);
        }
        std::thread::sleep(Duration::from_millis(10));
    }
}
fn fault(error: windows::core::Error) -> Fault {
    code(error.code())
}
/// WinINet's codes; what they mean is all that is kept, their texts can name the address.
fn code(code: HRESULT) -> Fault {
    let number = code.0 as u32;
    match number & 0xffff {
        _ if number >> 16 != 0x8007 => Fault::Cancelled,
        12007 => Fault::NoSuchHost,
        12002 => Fault::Slow,
        12037 | 12038 | 12044 | 12045 | 12055 | 12056 | 12057 | 12157 | 12169 | 12170 | 12175 | 12179 => Fault::NotSafe,
        12001..=12199 => Fault::Offline,
        _ => Fault::Cancelled,
    }
}

#[cfg(test)]
pub mod fake {
    use super::*;
    use std::sync::Mutex;

    type Answer = Box<dyn Fn(&Request) -> Result<Response, Fault> + Send + Sync>;
    /// Answers as it is told and remembers what it was asked.
    pub struct Fake {
        answer: Mutex<Arc<Answer>>,
        asked: Mutex<Vec<String>>,
        sent: Mutex<Vec<String>>,
    }
    impl Fake {
        pub fn new(answer: impl Fn(&Request) -> Result<Response, Fault> + Send + Sync + 'static) -> Arc<Fake> {
            Arc::new(Fake { answer: Mutex::new(Arc::new(Box::new(answer))), asked: Mutex::default(), sent: Mutex::default() })
        }
        pub fn now(&self, answer: impl Fn(&Request) -> Result<Response, Fault> + Send + Sync + 'static) {
            *self.answer.lock().unwrap() = Arc::new(Box::new(answer));
        }
        /// `GET https://…`, in order, and forgets them.
        pub fn asked(&self) -> Vec<String> {
            std::mem::take(&mut self.asked.lock().unwrap())
        }
    }
    impl Fake {
        /// What was posted, in order, and forgets it.
        pub fn sent(&self) -> Vec<String> {
            std::mem::take(&mut self.sent.lock().unwrap())
        }
    }
    impl Net for Arc<Fake> {
        fn send(&self, request: &Request, stop: &Stop) -> Result<Response, Fault> {
            (**self).send(request, stop)
        }
    }
    impl Net for Fake {
        fn send(&self, request: &Request, stop: &Stop) -> Result<Response, Fault> {
            stop.check()?;
            self.asked.lock().unwrap().push(format!("{} {}", request.method, request.url));
            self.sent.lock().unwrap().extend(request.body.iter().map(|(_, body)| body.clone()));
            let answer = self.answer.lock().unwrap().clone();
            let response = answer(request)?;
            stop.check()?;
            if response.ok() && response.body.len() > (request.most)(&response.body) {
                return Err(Fault::TooBig);
            }
            Ok(response)
        }
    }
    pub fn answer(status: u16, body: impl Into<Vec<u8>>) -> Result<Response, Fault> {
        Ok(Response { status, headers: vec![], body: body.into() })
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::{io::{Read, Write}, net::TcpListener};

    /// One answer from a server on this computer; what it was asked comes back.
    fn serve(answer: Vec<u8>) -> (Url, std::thread::JoinHandle<String>) {
        let server = TcpListener::bind("127.0.0.1:0").unwrap();
        let url = format!("http://{}/feed?a=%E5%AD%97", server.local_addr().unwrap()).parse().unwrap();
        let asked = std::thread::spawn(move || {
            let (mut line, _) = server.accept().unwrap();
            line.set_read_timeout(Some(Duration::from_millis(300))).unwrap();
            let (mut text, mut room) = (vec![], [0; 4096]);
            while let Ok(length) = line.read(&mut room) {
                text.extend(&room[..length]);
                if length == 0 { break }
            }
            let _ = line.write_all(&answer);
            String::from_utf8_lossy(&text).into_owned()
        });
        (url, asked)
    }
    fn stop() -> Stop {
        Stop::after(Duration::from_secs(10))
    }

    #[test]
    fn a_question_goes_out_as_it_is_and_the_answer_comes_back_whole() {
        let (url, asked) = serve(b"HTTP/1.1 200 OK\r\nContent-Type: text/calendar\r\nX-Own: 1\r\nConnection: close\r\n\r\nBEGIN\r\n\xff".to_vec());
        let request = Request { headers: vec![("Accept", "text/calendar".into())], ..Request::form(url, &[("code", "a b&字")]) };
        let response = Windows.send(&request, &stop()).unwrap();
        assert_eq!((response.status, response.body.as_slice()), (200, &b"BEGIN\r\n\xff"[..]));
        assert_eq!(response.header("content-type"), Some("text/calendar"));
        assert_eq!(response.header("x-own"), Some("1"));
        let asked = asked.join().unwrap();
        assert!(asked.starts_with("POST /feed?a=%E5%AD%97 HTTP/1.1\r\n"), "{asked}");
        assert!(asked.contains("Accept: text/calendar\r\n") && !asked.contains("Cookie"), "{asked}");
        assert!(asked.ends_with("code=a+b%26%E5%AD%97"), "{asked}");
    }
    #[test]
    fn a_redirect_is_an_answer_and_is_not_followed() {
        let (url, asked) = serve(b"HTTP/1.1 302 Found\r\nLocation: http://127.0.0.1:1/x\r\nContent-Length: 0\r\nConnection: close\r\n\r\n".to_vec());
        let response = Windows.send(&Request::get(url), &stop()).unwrap();
        assert_eq!((response.status, response.header("Location")), (302, Some("http://127.0.0.1:1/x")));
        asked.join().unwrap();
    }
    #[test]
    fn too_much_is_an_error_and_a_long_error_is_cut() {
        for (status, too_big) in [("200 OK", true), ("500 No", false)] {
            let head = format!("HTTP/1.1 {status}\r\nConnection: close\r\n\r\n");
            let (url, asked) = serve([head.as_bytes(), &vec![b'a'; 200_000]].concat());
            let answer = Windows.send(&Request { most: |_| 100_000, ..Request::get(url) }, &stop());
            assert_eq!(answer.err(), too_big.then_some(Fault::TooBig));
            asked.join().unwrap();
        }
    }
    #[test]
    fn nobody_there_and_nobody_answering_are_told_apart() {
        let nobody = "http://127.0.0.1:1/".parse().unwrap();
        assert_eq!(Windows.send(&Request::get(nobody), &stop()).err(), Some(Fault::Offline));
        let silent = TcpListener::bind("127.0.0.1:0").unwrap();
        let url: Url = format!("http://{}/", silent.local_addr().unwrap()).parse().unwrap();
        let short = Stop::after(Duration::from_millis(300));
        assert_eq!(Windows.send(&Request::get(url.clone()), &short).err(), Some(Fault::Slow));
        let stop = stop();
        stop.now();
        assert_eq!(Windows.send(&Request::get(url), &stop).err(), Some(Fault::Cancelled));
    }
}
