//! What went wrong, and what the user is told about it. The words come only from here: an error
//! of the network can contain a private address and never reaches the page or the log.

#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Fault {
    // ---- a calendar ----
    Address,
    /// A page of Google Calendar, not its calendar link.
    GooglePage,
    Page,
    Format,
    Parse,
    EveryMinute,
    TooMany,
    TooBig,
    Moved,
    // ---- the way there ----
    Http(u16),
    NoSuchHost,
    NotSafe,
    Offline,
    Slow,
    Cancelled,
    // ---- this computer ----
    Storage,
}
impl Fault {
    /// For the log.
    pub fn name(self) -> &'static str {
        match self {
            Fault::Address => "address",
            Fault::GooglePage => "google-page",
            Fault::Page => "page",
            Fault::Format => "format",
            Fault::Parse => "parse",
            Fault::EveryMinute => "every-minute",
            Fault::TooMany => "too-many",
            Fault::TooBig => "too-big",
            Fault::Moved => "moved",
            Fault::Http(_) => "http",
            Fault::NoSuchHost => "no-such-host",
            Fault::NotSafe => "not-safe",
            Fault::Offline => "offline",
            Fault::Slow => "slow",
            Fault::Cancelled => "cancelled",
            Fault::Storage => "storage",
        }
    }
    pub fn words(self) -> &'static str {
        match self {
            Fault::Address => "链接不完整，请复制从 https:// 开始的整段",
            Fault::GooglePage => "这是网页，不是日历链接。Google 日历请直接登录",
            Fault::Page => "这是网页，不是日历链接",
            Fault::Format => "链接里不是日历，也不是 PDF 课表",
            Fault::Parse => "日历内容读不懂，请重新导出一次",
            Fault::EveryMinute => "日历里有每分钟重复的日程，读不了",
            Fault::TooMany => "日程太多，最多 5000 项",
            Fault::TooBig => "文件太大：日历 8 MB、PDF 20 MB 以内",
            Fault::Http(401 | 403) => "没有权限读取，请检查账号，或下载文件再导入",
            Fault::Moved | Fault::Http(404 | 410) => "链接已经失效，请重新复制",
            Fault::Http(429) => "读得太频繁，过一会儿再试",
            Fault::Slow | Fault::Http(_) => "服务器没有回应",
            Fault::NoSuchHost => "找不到这个网站，请检查链接",
            Fault::NotSafe => "这个网站不安全，请下载文件再导入",
            Fault::Offline => "没有网络",
            Fault::Cancelled => "没读出来",
            Fault::Storage => "没存上，请再试一次",
        }
    }
    /// For a file from this computer.
    pub fn file_words(self) -> &'static str {
        match self {
            Fault::Format | Fault::Page => "这不是日历文件。请选 .ics 或 PDF 课表",
            Fault::Parse => "文件内容读不懂，请重新导出一次",
            other => other.words(),
        }
    }
}
/// Says as well that the last good content stays, where there is nothing for the user to do.
pub fn while_last_shows(words: &str, has_last: bool) -> String {
    let nothing_to_do = matches!(words, "没有网络" | "服务器没有回应" | "没读出来");
    if has_last && nothing_to_do {
        format!("{words}，先显示上次的内容")
    } else {
        words.into()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_words_tell_what_the_user_can_do() {
        for (fault, start) in [
            (Fault::Page, "这是网页"),
            (Fault::Format, "链接里不是日历"),
            (Fault::Http(404), "链接已经失效"),
            (Fault::Http(403), "没有权限"),
            (Fault::Http(500), "服务器没有回应"),
            (Fault::Slow, "服务器没有回应"),
            (Fault::NoSuchHost, "找不到这个网站"),
            (Fault::NotSafe, "这个网站不安全"),
            (Fault::Offline, "没有网络"),
        ] {
            assert!(fault.words().starts_with(start), "{fault:?}");
        }
        assert!(Fault::Format.file_words().starts_with("这不是日历文件"));
        // That the last content stays is said only where there is nothing to do.
        assert_eq!(while_last_shows(Fault::Offline.words(), true), "没有网络，先显示上次的内容");
        assert_eq!(while_last_shows(Fault::Offline.words(), false), "没有网络");
        assert_eq!(while_last_shows(Fault::Http(404).words(), true), Fault::Moved.words());
    }
}
