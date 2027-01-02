// The three pages in both languages. `t(Chinese, English)` keeps the two texts of a sentence side by side.
// The words of help and privacy are the owner's: docs/plans/DW-048-help-privacy-text.md.

/** All that changes with a release. */
export const RELEASE = {
  version: '0.4.1',
  file: 'https://github.com/Arshi117/Dayweave/releases/download/v0.4.1/Dayweave-Setup-0.4.1-x64.exe',
  megabytes: 5,
  notes: 'https://github.com/Arshi117/Dayweave/releases/tag/v0.4.1'
}
const REPO = 'https://github.com/Arshi117/Dayweave'

const shot = (up, name, width, height, alt) =>
  `<picture><source srcset="${up}img/${name}-dark.png" media="(prefers-color-scheme: dark)"><img src="${up}img/${name}-light.png" width="${width}" height="${height}" alt="${alt}"></picture>`
const svg = (size, body, more = '') =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true"${more}>${body}</svg>`
const line = (size, body) => svg(size, body, ' class="line"')

// Our own drawings of what stands in a Windows taskbar.
const ICON = {
  start: svg(
    24,
    '<linearGradient id="st" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#5cc8fa"/><stop offset="1" stop-color="#0a74d6"/></linearGradient><path fill="url(#st)" d="M2.5 3.5a1 1 0 0 1 1-1h7.9v8.9H2.5zM12.6 2.5h7.9a1 1 0 0 1 1 1v7.9h-8.9zM2.5 12.6h8.9v8.9H3.5a1 1 0 0 1-1-1zM12.6 12.6h8.9v7.9a1 1 0 0 1-1 1h-7.9z"/>'
  ),
  files: svg(
    24,
    '<path fill="#d98e04" d="M2 6a2 2 0 0 1 2-2h4.4l2.2 2.2H20a2 2 0 0 1 2 2V12H2z"/><path fill="#fdd35a" d="M2 9.2a1.6 1.6 0 0 1 1.6-1.6h16.8A1.6 1.6 0 0 1 22 9.2v9.2a1.8 1.8 0 0 1-1.8 1.8H3.8A1.8 1.8 0 0 1 2 18.400z"/><path fill="#1f7fe0" d="M7.500 20.200v-3.400a1.600 1.600 0 0 1 1.600-1.600h5.800a1.600 1.600 0 0 1 1.600 1.600v3.400h-2.400v-2.700H9.900v2.700z"/>'
  ),
  notes: svg(
    24,
    '<rect x="4" y="3" width="16" height="18.500" rx="2" fill="#eaf5fd"/><path fill="#3aa0e8" d="M4 5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v2.400H4z"/><path stroke="#7aa6c4" stroke-width="1.200" stroke-linecap="round" d="M7.200 11h9.600M7.200 14h9.600M7.200 17h6"/>'
  ),
  set: svg(
    24,
    '<path fill="#6d7b8a" d="m13.900 2 .6 2.700c.6.200 1.200.500 1.700.800L18.600 4l2.600 2.700-1.500 2.400c.3.500.5 1.100.7 1.700l2.600.6v3.700l-2.700.6c-.2.600-.4 1.100-.7 1.600l1.500 2.400-2.700 2.700-2.300-1.500c-.5.300-1.100.500-1.700.7l-.6 2.400h-3.700l-.6-2.500c-.6-.2-1.200-.4-1.700-.7l-2.300 1.500-2.700-2.700 1.500-2.300c-.3-.5-.5-1.100-.7-1.700L1 15.100v-3.700l2.700-.6c.2-.6.400-1.200.7-1.700L2.900 6.700 5.500 4l2.400 1.500c.5-.3 1.100-.6 1.700-.8L10.200 2z" transform="translate(.9 .7) scale(.92)"/><circle cx="12" cy="12.700" r="3.600" fill="#e9eef3"/>'
  ),
  calc: svg(
    24,
    '<rect x="4" y="2.500" width="16" height="19" rx="2.200" fill="#50616f"/><rect x="6.500" y="5" width="11" height="4" rx=".8" fill="#cfe8f7"/><g fill="#eef3f6"><rect x="6.500" y="11" width="3" height="2.600" rx=".6"/><rect x="10.500" y="11" width="3" height="2.600" rx=".6"/><rect x="6.500" y="15" width="3" height="2.600" rx=".6"/><rect x="10.500" y="15" width="3" height="2.600" rx=".6"/></g><rect x="14.500" y="11" width="3" height="6.600" rx=".6" fill="#3aa0e8"/>'
  ),
  pics: svg(
    24,
    '<rect x="2.500" y="4" width="19" height="16" rx="2.500" fill="#2f8fe6"/><circle cx="16.500" cy="8.800" r="1.900" fill="#fff3c4"/><path fill="#bfe3ff" d="m2.500 17 5.700-6.200 5.300 5.600 2.700-2.700 5.300 4.800A2.500 2.500 0 0 1 19 20H5a2.500 2.500 0 0 1-2.500-2.500z"/>'
  ),
  bin: svg(
    46,
    '<path fill="#eaf4fbd9" stroke="#8fb0c6" stroke-width=".5" d="M5 5.500h14L17.400 21a1.300 1.300 0 0 1-1.300 1H7.900a1.300 1.300 0 0 1-1.300-1z"/><path fill="#ffffffe0" stroke="#8fb0c6" stroke-width=".5" d="M4.300 4.200h15.400v1.700H4.300z"/><path fill="none" stroke="#1f84dc" stroke-width="1.300" stroke-linejoin="round" d="m9.300 15.800 2.700-4.400 2.700 4.400z"/>'
  ),
  search: line(20, '<circle cx="10.500" cy="10.500" r="6.500"/><path d="m15.500 15.500 5 5"/>'),
  tasks: svg(
    24,
    '<rect x="3" y="5" width="13" height="13" rx="2" fill="#8c98a4"/><rect x="8" y="8" width="13" height="12" rx="2" fill="#eef3f7" stroke="#5d6a76" stroke-width="1"/>'
  ),
  up: line(16, '<path d="m5 15 7-7 7 7"/>'),
  wifi: line(
    18,
    '<path d="M2.500 9.500a14 14 0 0 1 19 0M5.800 13.100a9 9 0 0 1 12.400 0M9 16.600a4.400 4.400 0 0 1 6 0"/><circle cx="12" cy="19.300" r=".8"/>'
  ),
  sound: line(
    18,
    '<path d="M3 9.500h3.500L11.500 5v14l-5-4.500H3zM15 9a4.500 4.500 0 0 1 0 6M17.800 6.300a8.300 8.300 0 0 1 0 11.400"/>'
  ),
  power: line(18, '<path d="M12 3v8M7 6.300a7.500 7.500 0 1 0 10 0"/>'),
  cell: line(
    20,
    '<rect x="2" y="7.500" width="17.500" height="9" rx="2.500"/><path d="M21.800 10.800v2.400"/><path d="M5 10.500v3M8 10.500v3M11 10.500v3M14 10.500v3"/>'
  ),
  bell: line(
    17,
    '<path d="M12 3.500a6 6 0 0 0-6 6v4L4.300 17h15.400L18 13.500v-4a6 6 0 0 0-6-6zM9.800 20a2.300 2.300 0 0 0 4.400 0"/>'
  ),
  clock: `<svg class="ring" width="18" height="18" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.6"/><circle class="gone" cx="8" cy="8" r="6.6" pathLength="100" stroke-dasharray="21 100" transform="rotate(-90 8 8)"/><path d="M8 4.7V8l2.3 1.5"/></svg>`
}

/** The desktop of the trial. Its words are Chinese in both languages, as the app's are. */
const desktop = (t, up) => {
  const pin = (icon, name, more = ' disabled') => `<button type="button"${more}>${icon}<span>${name}</span></button>`
  const win = (name, icon, title, body) =>
    `<div class="win" id="win-${name}" role="group" aria-label="${title}" hidden><div class="title">${icon}<span>${title}</span><button type="button" data-do="small" aria-label="${t('最小化', 'Minimize')}">${line(16, '<path d="M5 12h14"/>')}</button><button type="button" data-do="large" aria-label="${t('最大化', 'Maximize')}">${line(16, '<rect x="5" y="5" width="14" height="14" rx="1.500"/>')}</button><button type="button" data-do="close" aria-label="${t('关闭', 'Close')}">${line(16, '<path d="m5.500 5.500 13 13M18.500 5.500l-13 13"/>')}</button></div>${body}</div>`
  return `<div class="desktop" id="desk" role="group" aria-label="${t('试用：Windows 11 桌面，示例日程', 'The trial: a Windows 11 desktop with sample data')}">
<div class="area">
<button type="button" class="bin" data-window="bin">${ICON.bin}<span>${t('回收站', 'Recycle Bin')}</span></button>
${win('files', ICON.files, t('文档', 'Documents'), `<div class="way"><span>‹</span><span class="far">›</span><p>${t('此电脑　›　文档', 'This PC　›　Documents')}</p></div><div class="rows"><ul class="side"><li>${t('主文件夹', 'Home')}</li><li>${t('桌面', 'Desktop')}</li><li>${t('下载', 'Downloads')}</li><li class="on">${t('文档', 'Documents')}</li><li>${t('图片', 'Pictures')}</li></ul><ul class="list"><li class="top"><span>${t('名称', 'Name')}</span><span>${t('修改日期', 'Date modified')}</span></li>${[t('大二下学期', 'Spring term'), t('数据结构实验', 'Data structures lab'), t('小组讨论', 'Group meeting')].map(name => `<li><span>${ICON.files}${name}</span><span>2026/12/28 21:40</span></li>`).join('')}<li><span>${ICON.notes}${t('课程笔记.txt', 'Lecture notes.txt')}</span><span>2026/12/29 16:05</span></li></ul></div>`)}
${win('notes', ICON.notes, t('课程笔记.txt', 'Lecture notes.txt'), `<div class="tools"><span>${t('文件', 'File')}</span><span>${t('编辑', 'Edit')}</span><span>${t('查看', 'View')}</span></div><textarea aria-label="${t('记事本', 'Notepad')}" spellcheck="false">${t('平衡二叉树\n\n插入以后，从下往上找第一个不平衡的结点，再旋转。\n左左：右旋　　右右：左旋\n', 'Balanced trees\n\nAfter an insert, go up to the first node out of balance, then rotate.\nLeft-left: right rotation. Right-right: left rotation.\n')}</textarea>`)}
${win('bin', ICON.bin, t('回收站', 'Recycle Bin'), `<p class="none">${t('此文件夹为空。', 'This folder is empty.')}</p>`)}
<div class="stage" id="stage"><div class="glass p">${shot(up, t('panel-zh', 'panel-en'), 300, 418, t('Dayweave 的面板：正在上数据结构与算法，接下来两件事，四项待办', 'Dayweave’s panel: the class that is on now, two events to come and four to-dos'))}</div><div class="glass s" hidden></div></div>
<div class="fly menu" id="menu" hidden><div class="find">${ICON.search}<span>${t('搜索应用、设置和文档', 'Search for apps, settings and documents')}</span></div><p>${t('已固定', 'Pinned')}</p><div class="pins">${pin(`<img src="${up}img/icon.png" width="32" height="32" alt="">`, 'Dayweave', ' data-dayweave')}${pin(ICON.files, t('文件资源管理器', 'File Explorer'), ' data-window="files"')}${pin(ICON.notes, t('记事本', 'Notepad'), ' data-window="notes"')}${pin(ICON.set, t('设置', 'Settings'))}${pin(ICON.pics, t('照片', 'Photos'))}${pin(ICON.calc, t('计算器', 'Calculator'))}</div><div class="who"><span><i></i>${t('同学', 'Student')}</span>${ICON.power}</div></div>
<div class="fly month" id="month" hidden></div>
</div>
<div class="bar"><button type="button" class="now"><b>${t('数据结构与算法', 'Data Structures')}</b><span>${t('到 11:35', 'until 11:35')}</span></button>
<div class="apps"><button type="button" data-fly="menu" aria-expanded="false" aria-label="${t('开始', 'Start')}">${ICON.start}</button><span class="seek">${ICON.search}${t('搜索', 'Search')}</span><i>${ICON.tasks}</i><button type="button" data-window="files" aria-label="${t('文件资源管理器', 'File Explorer')}">${ICON.files}</button><button type="button" data-window="notes" aria-label="${t('记事本', 'Notepad')}">${ICON.notes}</button></div>
<div class="tray"><i class="sm">${ICON.up}</i><button type="button" class="clock" aria-label="Dayweave" aria-expanded="true">${ICON.clock}</button><i class="sm ime">${t('中', 'ENG')}</i><i class="sm three">${ICON.wifi}${ICON.sound}${ICON.cell}</i><button type="button" class="time" data-fly="month" aria-expanded="false" aria-label="${t('日期和时间', 'Date and time')}"><time>${t('10:20\n2026/12/30', '10:20 AM\n12/30/2026')}</time></button><i class="sm">${ICON.bell}</i></div></div>
</div>`
}

/** The one frame around all pages. */
function frame(t, page, title, about, body) {
  const en = t(false, true),
    up = en ? '../' : '',
    file = page === 'home' ? '' : page + '.html',
    other = en ? '../' + file || './' : 'en/' + file,
    here = name => (name === page ? ' aria-current="page"' : '')
  return `<!doctype html>
<html lang="${t('zh-CN', 'en')}">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; frame-src 'self'; base-uri 'none'; form-action 'none'">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<title>${title}</title>
<meta name="description" content="${about}">
<meta property="og:title" content="${title}"><meta property="og:description" content="${about}"><meta property="og:type" content="website">
<link rel="canonical" href="https://arshi117.github.io/Dayweave/${en ? 'en/' : ''}${file}">
<link rel="alternate" hreflang="zh-CN" href="https://arshi117.github.io/Dayweave/${file}"><link rel="alternate" hreflang="en" href="https://arshi117.github.io/Dayweave/en/${file}">
<link rel="icon" href="${up}img/icon.png"><link rel="stylesheet" href="${up}site.css">
</head>
<body class="${page}">
<a class="skip" href="#main">${t('跳到正文', 'Skip to content')}</a>
<header class="wrap"><a class="me" href="./"><img src="${up}img/icon.png" width="32" height="32" alt="">Dayweave</a><nav aria-label="${t('页面', 'Pages')}"><a href="help.html"${here('help')}>${t('帮助', 'Help')}</a><a href="privacy.html"${here('privacy')}>${t('隐私', 'Privacy')}</a><a href="${other}" hreflang="${t('en', 'zh-CN')}" lang="${t('en', 'zh-CN')}">${t('English', '中文')}</a></nav></header>
<main id="main">${body(up)}</main>
<footer class="wrap"><a href="${REPO}">GitHub</a><a href="${RELEASE.notes}">${t(`${RELEASE.version} 的变化`, `What’s new in ${RELEASE.version}`)}</a><a href="${REPO}/issues">${t('反馈问题', 'Report a problem')}</a></footer>
${page === 'home' ? `<script src="${up}desk.js" defer></script>` : ''}
</body>
</html>
`
}

const home = t =>
  frame(
    t,
    'home',
    t('Dayweave · 把此刻，留在眼前。', 'Dayweave · Keep this moment in sight.'),
    t(
      '课表、日历和待办，都在 Windows 任务栏的一个小图标里。',
      'Your timetable, calendars and to-dos behind one small icon in the Windows taskbar.'
    ),
    up => `<section class="hero wrap"><h1>${t('<span>把此刻，</span><span>留在眼前。</span>', '<span>Keep this moment</span> <span>in sight.</span>')}</h1>
<p>${t('<span>课表、日历和待办，</span><span>都在任务栏的一个小图标里。</span>', 'Your timetable, calendars and to-dos behind one small icon in the taskbar.')}</p>
<div class="go"><a class="btn" href="#get">${t('下载 Windows 版', 'Download for Windows')}</a><a class="quiet" href="#try">${t('先试试看', 'Try it first')}</a></div></section>
<section class="try" id="try" aria-label="${t('试用', 'Trial')}">${desktop(t, up)}
<div class="under"><p class="if-live">${t('点时钟旁边的小图标，打开一周，再把待办拖进去。日程是示例。', 'Press the small icon by the clock, open the week, drag a to-do into it. Sample data.')}</p><p class="if-still">${t('在电脑上打开这个网页，就能直接试用。', 'Open this page on a computer to try it.')}</p><button type="button" class="quiet full if-live">${t('全屏试用', 'Full screen')}</button></div></section>
<section class="from wrap"><h2>${t('沿用你的习惯。', 'Keep your habits.')}</h2><ul><li>${t('课表 PDF', 'Timetable PDF')}</li><li>${t('滴答清单', 'TickTick')}</li><li>Microsoft To Do</li><li>${t('Google 日历', 'Google Calendar')}</li><li>${t('iCal 链接和文件', 'iCal links and files')}</li></ul><a class="quiet" href="help.html#connect">${t('怎么连接', 'How to connect them')}</a></section>
<section class="get wrap" id="get"><img src="${up}img/icon.png" width="64" height="64" alt=""><h2>${t('<span>留一小块地方，</span><span>给眼前这一件事。</span>', 'A small place for the one thing at hand.')}</h2>
<a class="btn" href="${RELEASE.file}">${t('下载', 'Download')} Dayweave ${RELEASE.version}</a><p class="sum">${t(`Windows 11，免费，约 ${RELEASE.megabytes} MB。`, `Windows 11, free, about ${RELEASE.megabytes} MB. `)}<a href="help.html#install">${t('怎么安装', 'How to install')}</a></p></section>`
  )

const doc = (t, page, title, about, body) =>
  frame(t, page, title + ' · Dayweave', about, () => `<div class="doc"><h1>${title}</h1>${body}</div>`)
const part = (id, name, text) => `<section id="${id}"><h2>${name}</h2>${text}</section>`
const says = lines => lines.map(line => `<p>${line}</p>`).join('')
const facts = rows => `<dl class="facts">${rows.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>`
const keys = letter => `<kbd>Ctrl</kbd> + <kbd>Alt</kbd> + <kbd>${letter}</kbd>`

const help = t =>
  doc(
    t,
    'help',
    t('帮助', 'Help'),
    t('安装 Dayweave，连接课表、日历和待办。', 'Install Dayweave and connect timetables, calendars and to-dos.'),
    part(
      'install',
      t('安装', 'Install'),
      says([
        t('需要 64 位 Windows 11。', 'You need 64-bit Windows 11.'),
        t(
          '提示“未知发布者”时，点“更多信息”，再点“仍要运行”。',
          'If Windows warns of an unknown publisher, choose “More info”, then “Run anyway”.'
        ),
        t(
          '图标在时钟旁边。看不到就点 ^，把它拖出来。',
          'The icon sits next to the clock. If you don’t see it, click ^ and drag it out.'
        )
      ])
    ) +
      part(
        'connect',
        t('连接（设置 › 日历）', 'Connect <span class="one">(Settings › Calendars)</span>'),
        facts([
          [
            t('课表 PDF', 'Timetable PDF'),
            t('导入，核对，填上第一周的周一。', 'Import it, check it, and enter the Monday of week one.')
          ],
          [t('滴答清单', 'TickTick'), t('粘贴日历订阅链接。', 'Paste the calendar subscription link.')],
          [
            t('Google 日历', 'Google Calendar'),
            t('粘贴“iCal 格式的私密地址”。', 'Paste the “Secret address in iCal format”.')
          ],
          ['Microsoft To Do', t('登录。', 'Sign in.')],
          [
            t('其他日历', 'Other calendars'),
            t('粘贴 iCal 链接，或导入 .ics 文件。', 'Paste an iCal link or import an .ics file.')
          ]
        ])
      ) +
      part(
        'keys',
        t('快捷键', 'Shortcuts'),
        facts([
          [keys('F'), t('面板', 'Panel')],
          [keys('D'), t('一周', 'Week')]
        ])
      )
  )
const privacy = t =>
  doc(
    t,
    'privacy',
    t('隐私', 'Privacy'),
    t(
      '日程留在你的电脑上。我们没有服务器，也看不到。',
      'Your schedule stays on your computer. We have no server and can’t see it.'
    ),
    says([
      t(
        '日程留在你的电脑上。我们没有服务器，也看不到。',
        'Your schedule stays on your computer. We have no server and can’t see it.'
      ),
      t('只读取你的日历，不改动。', 'Dayweave only reads your calendars. It never changes them.'),
      t(
        '链接、登录凭证和导入的文件加密保存，日程和待办不加密。',
        'Links, sign-in credentials and imported files are stored encrypted. Events and tasks are not.'
      ),
      t(
        '每天最多向 GitHub 查一次新版本，可以关掉。',
        'It checks GitHub for a new version at most once a day. You can turn this off.'
      ),
      t('没有统计，没有广告。', 'No statistics, no ads.'),
      t(
        '网站不用 Cookie。它放在 GitHub，GitHub 会记录 IP 地址。',
        'This website uses no cookies. It is hosted on GitHub, which logs IP addresses.'
      )
    ])
  )

/** Every file of the site that is a page, in Chinese at `/` and in English at `/en/`. */
const PAGES = { 'index.html': home, 'help.html': help, 'privacy.html': privacy }
export const pages = Object.entries(PAGES).flatMap(([file, page]) => [
  [file, page(chinese => chinese)],
  ['en/' + file, page((_, english) => english)]
])
