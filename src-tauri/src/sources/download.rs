//! What stands behind a calendar link: a calendar, a PDF timetable, or an error with a name.
//! Goes by the content; schools send anything as `application/octet-stream`.

use super::{
    net::{Net, Request, Stop},
    words::Fault,
};
use base64::{engine::general_purpose::STANDARD as BASE64, Engine};
use url::Url;
use windows::Win32::Globalization::{MultiByteToWideChar, MB_ERR_INVALID_CHARS};

#[derive(Clone, Debug, PartialEq)]
pub enum Resource {
    Calendar(String),
    Pdf { name: String, base64: String },
}
#[derive(Clone, Copy, Debug, PartialEq)]
enum Kind {
    Pdf,
    Page,
    Calendar,
    Other,
}
const MB: usize = 1 << 20;

/// An address a calendar may be read from: https (or webcal, which means the same), without a
/// password in it.
pub fn address(text: &str) -> Result<Url, Fault> {
    let text = text.trim();
    if text.encode_utf16().count() > 8192 {
        return Err(Fault::Address);
    }
    let text = match text.get(..7) {
        Some(head) if head.eq_ignore_ascii_case("webcal:") => format!("https:{}", &text[7..]),
        _ => text.to_string(),
    };
    let url = Url::parse(&text).map_err(|_| Fault::Address)?;
    if url.scheme() != "https" || !url.username().is_empty() || url.password().is_some() {
        return Err(Fault::Address);
    }
    let google = matches!(url.host_str(), Some("calendar.google.com" | "www.google.com"));
    if google && !url.path().starts_with("/calendar/ical/") {
        return Err(Fault::GooglePage);
    }
    Ok(url)
}

/// Whether HTML starts here.
fn page_at(text: &str, names: &[&str]) -> bool {
    let Some(rest) = text.strip_prefix('<') else { return false };
    let rest = rest.trim_start();
    let word_ends = |rest: &str| !rest.starts_with(|letter: char| letter.is_ascii_alphanumeric() || letter == '_');
    names.iter().any(|name| {
        let head = rest.get(..name.len()).is_some_and(|head| head.eq_ignore_ascii_case(name));
        head && word_ends(&rest[name.len()..])
    }) || rest.get(..8).is_some_and(|head| head.eq_ignore_ascii_case("!doctype"))
        && rest[8..].trim_start().get(..4).is_some_and(|head| head.eq_ignore_ascii_case("html"))
}
pub fn looks_like_page(text: &str) -> bool {
    text.match_indices('<').any(|(at, _)| page_at(&text[at..], &["html", "head", "body"]))
}
fn kind(bytes: &[u8]) -> Kind {
    let start = &bytes[..bytes.len().min(1024)];
    let start: String = start.strip_prefix(b"\xef\xbb\xbf").unwrap_or(start).iter().map(|byte| *byte as char).collect();
    let start = start.trim_start();
    let pdf = start.match_indices("%PDF-").any(|(at, _)| {
        let version = &start.as_bytes()[at + 5..];
        matches!(version, [major, b'.', minor, ..] if major.is_ascii_digit() && minor.is_ascii_digit())
    });
    if page_at(start, &["html", "head", "body", "form", "script", "?xml"]) {
        Kind::Page
    } else if pdf {
        Kind::Pdf
    } else if start.get(..15).is_some_and(|head| head.eq_ignore_ascii_case("BEGIN:VCALENDAR")) {
        Kind::Calendar
    } else {
        Kind::Other
    }
}
/// UTF-8, or the encoding of old Chinese programs.
pub fn decode(bytes: &[u8]) -> Option<String> {
    let bytes = bytes.strip_prefix(b"\xef\xbb\xbf").unwrap_or(bytes);
    if let Ok(text) = std::str::from_utf8(bytes) {
        return Some(text.to_string());
    }
    const GB18030: u32 = 54936;
    unsafe {
        let length = MultiByteToWideChar(GB18030, MB_ERR_INVALID_CHARS, bytes, None);
        let mut wide = vec![0; length as usize];
        let written = MultiByteToWideChar(GB18030, MB_ERR_INVALID_CHARS, bytes, Some(&mut wide));
        (written > 0).then(|| String::from_utf16(&wide).ok()).flatten()
    }
}

/// `pdf`: whether a PDF is welcome as well.
pub fn download(net: &dyn Net, from: Url, pdf: bool, stop: &Stop) -> Result<Resource, Fault> {
    let mut url = address(from.as_str())?;
    for _ in 0..5 {
        let accept = if pdf { "text/calendar, application/pdf, */*;q=0.5" } else { "text/calendar" };
        let request = Request {
            most: if pdf { |start| if kind(start) == Kind::Pdf { 20 * MB } else { 8 * MB } } else { |_| 8 * MB },
            ..Request::get(url.clone()).with("Accept", accept).with("User-Agent", "Dayweave/0.1")
        };
        let answer = net.send(&request, stop)?;
        if matches!(answer.status, 301 | 302 | 303 | 307 | 308) {
            let to = answer.header("location").and_then(|to| url.join(to).ok()).ok_or(Fault::Moved)?;
            url = address(to.as_str())?;
            if url.host_str() == Some("accounts.google.com") {
                return Err(Fault::Page);
            }
            continue;
        }
        if !answer.ok() || answer.body.is_empty() && answer.status != 200 {
            return Err(Fault::Http(answer.status));
        }
        let says_page = answer.header("content-type").is_some_and(|kind| kind.to_ascii_lowercase().contains("html"));
        return match kind(&answer.body) {
            Kind::Page => Err(Fault::Page),
            Kind::Other if says_page => Err(Fault::Page),
            Kind::Pdf if pdf => Ok(Resource::Pdf {
                name: pdf_name(answer.header("content-disposition").unwrap_or_default(), &url),
                base64: BASE64.encode(&answer.body),
            }),
            Kind::Calendar => decode(&answer.body).map(Resource::Calendar).ok_or(Fault::Parse),
            _ => Err(Fault::Format),
        };
    }
    Err(Fault::Moved)
}

/// The name the server gives the file, or the last part of its address, never its query: that
/// can be the key to it.
fn pdf_name(disposition: &str, url: &Url) -> String {
    let field = |name: &str| {
        disposition.split(';').find_map(|part| {
            let (own, value) = part.split_once('=')?;
            own.trim().eq_ignore_ascii_case(name).then(|| value.trim().to_string())
        })
    };
    let encoded = field("filename*").and_then(|value| {
        let (kind, name) = value.split_once("''")?;
        kind.eq_ignore_ascii_case("utf-8").then(|| name.to_string())
    });
    let last = || url.path().rsplit('/').next().unwrap_or_default().to_string();
    let name = encoded.or_else(|| field("filename").map(|name| name.trim_matches('"').to_string())).unwrap_or_else(last);
    let name = unescape(&name).unwrap_or(name);
    let bad = |letter: char| letter.is_ascii_control() || r#"<>:"/\|?*"#.contains(letter);
    let name = name.replace(bad, "_");
    let name = super::kinds::cut(name.trim(), 180);
    if name.to_lowercase().ends_with(".pdf") { name.into() } else { "课表.pdf".into() }
}
/// `%E8%AF%BE` as it is meant.
pub fn unescape(text: &str) -> Option<String> {
    let mut bytes = vec![];
    let mut rest = text.as_bytes();
    while let [first, more @ ..] = rest {
        rest = more;
        if *first != b'%' {
            bytes.push(*first);
            continue;
        }
        let digits = std::str::from_utf8(more.get(..2)?).ok()?;
        bytes.push(u8::from_str_radix(digits, 16).ok()?);
        rest = &more[2..];
    }
    String::from_utf8(bytes).ok()
}

#[cfg(test)]
mod tests {
    use super::{super::net::{fake::{answer, Fake}, Response}, *};
    use std::time::Duration;

    const CALENDAR: &str = "BEGIN:VCALENDAR\r\nEND:VCALENDAR";
    fn get(net: &Fake, pdf: bool) -> Result<Resource, Fault> {
        download(net, "https://school.example/export?ticket=secret".parse().unwrap(), pdf, &Stop::after(Duration::from_secs(5)))
    }
    fn with(status: u16, header: (&str, &str), body: &[u8]) -> Result<Response, Fault> {
        Ok(Response { status, headers: vec![(header.0.into(), header.1.into())], body: body.into() })
    }

    #[test]
    fn only_safe_addresses_are_read() {
        assert_eq!(address(" webcal://example.com/feed.ics").unwrap().as_str(), "https://example.com/feed.ics");
        for bad in ["file:///secret", "http://example.com", "javascript:alert(1)", "https://user:password@example.com/", "", "字字字"] {
            assert_eq!(address(bad), Err(Fault::Address), "{bad}");
        }
        assert_eq!(address("https://calendar.google.com/calendar/u/0/r"), Err(Fault::GooglePage));
        assert!(address("https://calendar.google.com/calendar/ical/a/basic.ics").is_ok());
        assert!(address(&format!("https://example.com/{}", "a".repeat(8200))).is_err());
    }
    #[test]
    fn a_calendar_counts_by_its_content_and_in_old_chinese_encoding_too() {
        let net = Fake::new(|_| with(200, ("Content-Type", "application/octet-stream"), CALENDAR.as_bytes()));
        assert_eq!(get(&net, false), Ok(Resource::Calendar(CALENDAR.into())));
        assert_eq!(net.asked(), ["GET https://school.example/export?ticket=secret"]);
        // 课表 in GB18030.
        net.now(|_| answer(200, [CALENDAR.as_bytes(), b"\r\nX:\xbf\xce\xb1\xed"].concat()));
        assert_eq!(get(&net, false), Ok(Resource::Calendar(format!("{CALENDAR}\r\nX:课表"))));
        net.now(|_| answer(200, [CALENDAR.as_bytes(), b"\xff\xff"].concat()));
        assert_eq!(get(&net, false), Err(Fault::Parse));
    }
    #[test]
    fn a_page_or_anything_else_is_no_calendar() {
        for page in ["<!DOCTYPE html><p>", "  <html lang=en>", "<?xml version=\"1.0\"?>", "\u{feff}<script>"] {
            let net = Fake::new(move |_| answer(200, page));
            assert_eq!(get(&net, true), Err(Fault::Page), "{page}");
        }
        let net = Fake::new(|_| with(200, ("content-type", "text/HTML"), b"sign in"));
        assert_eq!(get(&net, true), Err(Fault::Page));
        net.now(|_| answer(200, "hello"));
        assert_eq!(get(&net, true), Err(Fault::Format));
        assert!(!looks_like_page("a < b, <headline>"));
        assert!(looks_like_page("text\n< BODY >"));
    }
    #[test]
    fn a_pdf_comes_with_a_name_that_gives_nothing_away() {
        let pdf = b"%PDF-1.7 body";
        let net = Fake::new(move |_| with(200, ("Content-Disposition", "attachment; filename*=UTF-8''%E8%AF%BE%2F1.pdf"), pdf));
        assert_eq!(get(&net, true), Ok(Resource::Pdf { name: "课_1.pdf".into(), base64: BASE64.encode(pdf) }));
        assert_eq!(get(&net, false), Err(Fault::Format));
        net.now(move |_| with(200, ("Content-Disposition", "inline; filename=\"a.pdf\""), pdf));
        assert!(matches!(get(&net, true), Ok(Resource::Pdf { name, .. }) if name == "a.pdf"));
        net.now(move |_| answer(200, pdf));
        assert!(matches!(get(&net, true), Ok(Resource::Pdf { name, .. }) if name == "课表.pdf"));
    }
    #[test]
    fn redirects_are_followed_a_few_times_and_only_to_safe_places() {
        let net = Fake::new(|request| match request.url.path() {
            "/export" => with(302, ("Location", "/file.ics"), b""),
            _ => answer(200, CALENDAR),
        });
        assert!(get(&net, false).is_ok());
        assert_eq!(net.asked().last().unwrap(), "GET https://school.example/file.ics");
        for (to, fault, times) in [
            ("http://school.example/", Fault::Address, 1),
            ("https://accounts.google.com/login", Fault::Page, 1),
            ("https://school.example/again", Fault::Moved, 5),
        ] {
            net.now(move |_| with(301, ("location", to), b""));
            assert_eq!(get(&net, false), Err(fault), "{to}");
            assert_eq!(net.asked().len(), times, "{to}");
        }
        net.now(|_| answer(302, ""));
        assert_eq!(get(&net, false), Err(Fault::Moved));
    }
    #[test]
    fn the_size_has_a_limit_and_a_pdf_may_be_bigger() {
        let big = |start: &str| [start.as_bytes(), &vec![b' '; 9 * MB]].concat();
        let net = Fake::new(move |_| answer(200, big("BEGIN:VCALENDAR")));
        assert_eq!(get(&net, true), Err(Fault::TooBig));
        net.now(move |_| answer(200, big("%PDF-1.4")));
        assert!(get(&net, true).is_ok());
        net.now(|_| answer(404, ""));
        assert_eq!(get(&net, true), Err(Fault::Http(404)));
    }
}
