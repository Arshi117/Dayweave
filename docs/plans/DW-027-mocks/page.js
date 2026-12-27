
// ---- the page ----
const q = new URLSearchParams(location.search), root = document.documentElement, ALL = q.has('all'), pick3 = { v: 0 }
const two = n => String(n).padStart(2, '0')
const fig = ([name, body], i, a, id) => `<figure${id ? ` id="${id}"` : ''}><div class="dw d4">${typeof body === 'function' ? body() : typeof body === 'string' ? body : short(body)}</div><figcaption>${id ? `<b>${id}</b> ` : ''}${name}</figcaption></figure>`
const figs = (pre, a, from = 0) => a.map((f, i) => f[1] === null ? '' : fig(f, i, a, `${pre}.${two(from + i + 1)}`)).join('')
const sec = (id, title, text, body) => `<section class="dir" id="${id}"><h2>${title}</h2><p class="idea">${text}</p>${body}</section>`
const TABS = { week: [WEEKS, i => 'S-03.' + two(i + 1)], pdf: [PDFS, i => 'S-04.P' + (i + 1)], src: [SOURCES, i => 'S-04.' + two(i + 1)] }, FIRST = { src: 1 }
const frame = (k, i) => `<div class="stage"><div class="open"><div class="dw d4">${TABS[k][0][i][1]()}</div></div></div>`
const tabs = k => { const [a, id] = TABS[k]; return ALL ? a.map((w, i) => w[1] === null ? '' : `<h3 id="${id(i)}">${id(i)} ${w[0]}</h3>${frame(k, i)}`).join('') : `<div class="chips" role="tablist">${a.map((w, i) => w[1] === null ? '' : `<button role="tab" id="${id(i)}" data-tab="${k}" data-i="${i}" aria-selected="${i === (FIRST[k] || 0)}">${id(i).slice(5)} ${w[0]}</button>`).join('')}</div><div id="tab-${k}">${frame(k, FIRST[k] || 0)}</div>` }
const places = PLACES.map(([n, t, c, p, w]) => `<figure><div class="mini"><i class="tb"></i><i class="w" style="${w}"></i><i class="p" style="${p}"></i><i class="c" style="${c}"></i></div><p><b>${n}</b><br>${t}</p></figure>`).join('')
const scene = (id, name, inner, o = {}) => `<h3 id="${id}"><b>${id}</b> ${name}</h3><div class="stage"><div class="desk scene" style="height:${o.h || 560}px">${taskbar({ p: 44, on: 1, ...o })}<div class="dw d4 ${o.at || 'corner'}">${inner}</div></div></div>`
const swatch = m => `<div data-mode="${m}" class="d4 sws">${TOKENS.map(([n, v, c]) => `<div class="${c || ''}"><i style="background:var(${v})"></i><span>${n}</span><code data-v="${v}"></code></div>`).join('')}</div>`
document.getElementById('page').innerHTML =
  sec('try', '试用', '这一块是活的。左边第一个开关换 Windows 和 Mac。点小图标，面板就出来；再点面板下方的第二个图标，就到了设置，里面的开关和滑块都是活的。左上角三个文件是假的，可以拖到面板、周历或设置上。Tab、回车、空格和 Esc 也能用。', liveHtml) +
  sec('s1', '入口', '默认是任务栏右下角的一个小图标，和 Wi-Fi、输入法在一排。点一下出来，再点一下收起。想一直看到名称，就在“设置 › 外观”里打开“在任务栏显示文字”，正在做的事会写在任务栏左边，小图标不变。', `<h3>小图标：左边是放大的，右边是实际大小</h3><div class="stage"><div class="states">${figs('S-01', TRAYS, 20)}</div></div>
    ${scene('S-01.26', '点一下小图标：面板立刻出现在右下角', BACKS[0][1]())}
    ${scene('S-01.27', '右键点小图标：和别的应用一样，只有“退出”', `<div class="osmenu" role="menu">${OSMENU}</div>`, { h: 150, at: 'corner osm' })}
    ${scene('S-01.28', '第一次打开：面板自己出来，小图标已经在任务栏上', BACKS[7][1](), { h: 330, p: null })}
    <h3 id="S-01.38"><b>S-01.38</b> 主题只有两种，在“设置 › 外观”里换（<a href="#S-04.29">S-04.29</a>）。没换过时跟着 Windows</h3><div class="stage"><div class="states">${['light', 'dark'].map(m => `<figure><div class="dw"><div class="d4" data-mode="${m}">${back(nowIs(D, 642), foot())}</div></div></figure>`).join('')}</div></div>
    <h3>显示文字：写在任务栏左边，没有底色，不挡图标</h3><p class="note">位置固定，不能拖。小图标还在右边。</p>${SPOTS.map(([n, o], i) => row1('S-01.' + (29 + i), n, o)).join('')}
    ${scene('S-01.37', '点文字：面板在文字上方打开，再点一下收起', BACKS[0][1](), { text: { ...NOW, cls: 'on' }, on: 0, at: 'corner lefty' })}
    <h3>什么时候写什么</h3><div class="stage"><div class="states">${figs('S-01', TEXTS)}</div></div><h3>往哪边展开（蓝色是点的地方）</h3><div class="places">${places}</div>`) +
  sec('s2', '详情', '上面是现在正在进行的，有几件就写几件；中间是今天剩下的；下面是待办。', `<div class="stage"><div class="states tall">${figs('S-02', BACKS)}</div></div>`) +
  sec('s3', '周历', '打开就是 8 点到 22 点，一眼看完。左边一列上下各有一个箭头，点了翻到更早或更晚的一页，再点另一个就回来。没有钟点的全天日程在日期下面一行。点一下日程才显示时间和地点，鼠标经过不弹东西。', tabs('week')) +
  sec('s4', '设置', '点面板左下角第二个图标，它就像周历一样从旁边弹出来，再点一次收回。右上角切换三页：日历、外观、通用，每次先看到日历。更新时间和问题只写在这里，别的地方最多一个红点。', `${tabs('src')}<h3>导入 PDF 课表：左边是原件，右边核对</h3>${tabs('pdf')}<h3>出问题时写什么</h3>${table(['发生了什么', '显示的话'], WORDS)}`) +
  sec('s6', 'Mac', '面板、周历、设置和表单，和 Windows 是同一套，上面写的都算数。不一样的只有这一节里的。想点着看，在“试用”里换成 Mac。', `${scene6('S-06.01', '点一下菜单栏的图标：面板从图标下面出来', BACKS[0][1]())}
    ${scene6('S-06.04', '打开周历：在面板左边，上边对齐', beside(week()), { h: 690 })}
    ${scene6('S-06.05', '打开设置：和周历同一个位置', beside(conn(all5(), adding(), '', { mac: 1 }), { src: 1 }))}
    ${scene6('S-06.07', '第一次打开：面板自己出来', BACKS[7][1](), { h: 260, p: null })}
    ${rows6('S-06.08', '小图标：平时；正在进行；更新有问题；没有安排', [{}, { p: 44 }, { p: 44, bad: 1 }, { idle: 1 }])}
    ${rows6('S-06.03', '显示文字：正在上课；两件事同时进行；下一项；要交的待办；名字太长', [{ p: 44, text: NOW }, { p: 20, text: TWO }, { text: TEXTS[2][1] }, { text: TEXTS[4][1] }, { text: TEXTS[5][1] }])}
    <h3>和 Windows 不一样的地方</h3>${table(['', 'Windows', 'Mac'], DIFF6)}`) +
  sec('flows', '流程', '每件事从头到尾怎么走，走不通时怎么办。编号点了能跳到那一张图。', `<div class="flows">${FLOWS.map(([id, n, steps, bad]) => `<article id="${id}"><h3><b>${id}</b> ${n}</h3><ol>${steps.map(s => `<li>${linkIds(s)}</li>`).join('')}</ol><p><b>走不通时</b> ${linkIds(bad)}</p></article>`).join('')}</div>`) +
  sec('acts', '操作', '每个操作的鼠标做法、键盘做法，和后悔了怎么办。按键写的是 Windows 的，Mac 上不同的几个在<a href="#s6">Mac</a> 那一节。', table(['编号', '操作', '鼠标', '键盘', '后悔了'], ACTS)) +
  sec('motion', '动效', '动只用来说明发生了什么，平时画面不动。前几行在上面的“试用”里能看到，勾选“减少动画”可以对比。', table(['什么时候', '多久', '怎么动', '减少动画时'], MOTION)) +
  sec('sizes', '规范', '照着这里就能做出来。单位是像素，按屏幕缩放之后算。', `<h3>颜色</h3><div class="two4">${swatch('light')}${swatch('dark')}</div><h3>字</h3><div class="types">${TYPES.map(([n, u, s, w]) => `<div><small>${n}</small><span style="font-size:${s}px;font-weight:${w}">数据结构 10:42</span><small>${u}</small></div>`).join('')}</div><h3>尺寸</h3>${table(['部位', '数值'], SIZES)}<h3>图标</h3><div class="dw d4 icons4">${ICONS.map(([g, n]) => `<div>${mk('', G[g])}<span>${n}</span></div>`).join('')}<div>${mk('school', hands(600))}<span>日程，指针是开始时间</span></div><div>${mk('school', hands(600), 44)}<span>正在进行，外圈是过去了多少</span></div></div><h3>应用图标：一根线穿过太阳，白底，一圈很淡的边。小尺寸单独画，线更粗</h3><div class="app6">${[128, 48, 32, 24, 16].map(s => `<figure>${appIcon(s)}${s}</figure>`).join('')}<figure><div class="on6" style="background:#e8ecf0;color:#22272d"><i></i><i></i>${appIcon(24)}<i></i></div>浅色任务栏</figure><figure><div class="on6" style="background:#1b1f24;color:#e6e9ec"><i></i><i></i>${appIcon(24)}<i></i></div>深色任务栏</figure></div>`) +
  sec('a11y', '人人能用', '不用鼠标、看不清颜色、开了放大或关了动画，都能用完所有功能。', table(['情况', '怎么做'], A11Y))
const set = (k, v) => (root.dataset[k] = v), dress = () => { const s = 'solid' in root.dataset; document.querySelectorAll('.d4:not(.tip)').forEach(e => e.classList.toggle('solid', s)); document.getElementById('solid').textContent = s ? '玻璃版' : '不透明版' }
// What a picture needs once it stands in the page: a form with a month stays inside the week, the wheels stand at their row.
const settle = (r = document) => {
  for (const p of r.querySelectorAll('.pop.form')) if (!p.matches('.low')) p.style.top = Math.max(66, Math.min(parseFloat(p.style.top), p.closest('.week').offsetHeight - 16 - p.offsetHeight)) + 'px'
  for (const w of r.querySelectorAll('.wheel')) w.scrollTop = w.dataset.i * ROW6
  for (const l of r.querySelectorAll('.conl.many')) { const end = () => l.classList.toggle('end', l.scrollTop + l.clientHeight >= l.scrollHeight - 24); l.addEventListener('scroll', end); end() }
  for (const b of r.querySelectorAll('[data-to]')) b.setAttribute('aria-pressed', b.dataset.to === root.dataset.mode)
}
const mode = v => { set('mode', v); settle(); document.getElementById('mode').textContent = v === 'dark' ? '浅色' : '深色' }
document.addEventListener('click', e => { const a = e.target.closest('a[href^="#S-"]'); if (a) { const b = document.getElementById(a.hash.slice(1)); if (b?.dataset.tab) b.click() } })
document.addEventListener('click', e => {
  const t = e.target.closest('button'); if (!t) return
  if (t.id === 'mode') { mode(root.dataset.mode === 'dark' ? 'light' : 'dark'); set('wall', root.dataset.mode === 'dark' ? 'dark' : 'bright') }
  if (t.id === 'wall') set('wall', root.dataset.wall === 'dark' ? 'bright' : 'dark')
  if (t.id === 'solid') { if ('solid' in root.dataset) delete root.dataset.solid; else set('solid', ''); live() }
  if (t.dataset.tab) { const k = t.dataset.tab; document.querySelectorAll(`[data-tab=${k}]`).forEach(b => b.setAttribute('aria-selected', b === t)); document.getElementById('tab-' + k).innerHTML = frame(k, +t.dataset.i); dress(); settle() }
  if ('more' in t.dataset) t.setAttribute('aria-expanded', t.previousElementSibling.classList.toggle('all'))
  // The pages of a still picture can be turned, too.
  if (t.dataset.page6) { const w = t.closest('.conn'); for (const b of w.querySelectorAll('[data-page6]')) b.setAttribute('aria-selected', b === t); for (const p of w.querySelectorAll('[data-of]')) p.toggleAttribute('data-off', p.dataset.of !== t.dataset.page6) }
  if (t.role === 'switch') t.setAttribute('aria-checked', t.getAttribute('aria-checked') !== 'true')
})
// The sliders of a still picture change that picture only; those of the trial are in live.js.
document.addEventListener('input', e => { const k = e.target.dataset.key, d = e.target.closest('.d4'); if (!k || e.target.closest('#live')) return; slid(e.target, d); d.classList.add('tuned'); for (const i of d.querySelectorAll('[data-key]')) d.style.setProperty('--' + i.dataset.key, i.value / 100) })
// A made-up desktop is 1144 wide; on a narrower page it shrinks instead of hiding its left or right end.
const fit = () => document.querySelectorAll('.stage > .desk').forEach(d => { const k = Math.min(1, Math.max(0.5, d.parentElement.clientWidth / 1144)); d.style.transform = k < 1 ? `scale(${k})` : ''; d.style.transformOrigin = '0 0'; d.style.marginBottom = d.offsetHeight * (k - 1) + 'px'; d.style.marginRight = 1144 * (k - 1) + 'px' })
addEventListener('resize', fit); fit()
mode(q.get('mode') || 'light'); set('wall', q.get('wall') || (root.dataset.mode === 'dark' ? 'dark' : 'bright')); if (q.has('solid')) set('solid', ''); dress()
for (const c of document.querySelectorAll('code[data-v]')) c.textContent = getComputedStyle(c).getPropertyValue(c.dataset.v).trim()
// Names and details appear beside what is pointed at, focused or pressed.
const tip = document.createElement('div'); tip.className = 'dw d4 tip'; tip.setAttribute('role', 'tooltip'); tip.hidden = true; document.body.append(tip)
let pinned = null
function showTip(el) {
  if (!el) { tip.hidden = true; return }
  const lines = el.dataset.tip.split('|'); tip.replaceChildren(...lines.map((s, i) => Object.assign(document.createElement(i || lines.length === 1 ? 'span' : 'b'), { textContent: s })))
  tip.hidden = false; const r = el.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight, side = 'side' in el.dataset
  const x = side ? (r.right + 8 + w < innerWidth ? r.right + 8 : r.left - 8 - w) : r.left + r.width / 2 - w / 2, y = side ? r.top : r.top - h - 8 < 60 ? r.bottom + 8 : r.top - h - 8
  tip.style.left = Math.max(8, Math.min(innerWidth - w - 8, x)) + 'px'; tip.style.top = Math.max(8, Math.min(innerHeight - h - 8, y)) + 'px'
}
const tipped = e => e.target.closest?.('[data-tip]')
let tipWait; document.addEventListener('pointerover', e => { clearTimeout(tipWait); showTip(null); const t = tipped(e); if (t) tipWait = setTimeout(() => t.isConnected && t.matches(':hover') && showTip(t), 600) })
document.addEventListener('focusin', e => showTip(e.target.matches(':focus-visible') ? tipped(e) : null))
document.addEventListener('focusout', () => { pinned = null; showTip(null) })
document.addEventListener('click', () => { clearTimeout(tipWait); showTip(null) })
document.addEventListener('keydown', e => { if (e.key === 'Escape') { pinned = null; showTip(null) } })
addEventListener('scroll', () => { pinned = null; const f = document.activeElement; showTip(f?.matches('[data-tip]:focus-visible') ? f : null) }, true)

startLive()
if (location.hash.startsWith("#S-")) { const b = document.getElementById(location.hash.slice(1)); b?.click(); b?.scrollIntoView() }
