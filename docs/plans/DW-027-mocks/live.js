// ---- #try: the design working, with made-up data. Not app code. ----
const L = { mac: false, now: 642, words: false, open: false, wk: null, view: 'main', done: new Set(), jobs: TODO.map(t => [...t]), fin: [], ext: {}, pick: '', row: '', setp: false, bad: false, rec: '', sel: '', edit: null, menu: null, a: 480, look: 'auto', src: false, tab: 'cal', clear: 50, tone: 50, boot: false, auto: true, news: 'ok', ver: '0.3.0', con: {}, srcs: [{ src: 'school', g: 'cal', name: '学校课表', t: '3 分钟前', key: 'school' }, { src: 'school', g: 'web', name: 'Google 日历', t: '3 分钟前', key: 'google', cals: GCAL.map(c => [...c]) }, { src: 'school', g: 'file', name: '考试安排.ics', t: '文件' }, { src: 'todo', g: 'check', name: 'Microsoft To Do', t: '1 分钟前', key: 'todo', cals: MLIST.map(c => [...c]) }], left: false, px: null, py: null }
let uid = 0
const copy = w => w.map(d => d.map(e => ({ ...e, id: 'e' + ++uid })))
const PAST = { data: copy(NEXT), all: [], dates: [14, 15, 16, 17, 18, 19, 20], month: '12 <small>月</small>', no: 51, today: 7 }, WKS = { '-1': PAST, 0: { data: copy(WEEK), all: [...ALLDAY[1]] }, 1: { ...other, data: copy(NEXT), all: [...ALLDAY[0]] } }
// Any other week is made when it is looked at: the lessons as long as the term lasts, and the own all-day events that reach into it.
const MON0 = monday(TODAY0), SPANS = [{ ...AD('mine', '回家吃饭', 0, 0, 'own'), first: 3, last: 3 }], EMPTY6 = [[], [], [], [], [], [], []], dayNo = d => apart(MON0, d), rel = d => dayNo(d) - 7 * L.wk
const inWeek = (x, k) => (x.first < k * 7 + 7 && x.last >= k * 7 ? [{ ...x, d: Math.max(0, x.first - k * 7), n: Math.min(6, x.last - k * 7) }] : [])
WKS[0].all.push(...inWeek(SPANS[0], 0))
const goWk = k => { L.wk = k; if (WKS[k]) return; const mon = later(MON0, 7 * k), a = mon.getMonth() + 1; WKS[k] = { mon, data: copy(k >= -15 && k <= 2 ? WEEK.map(d => d.filter(e => !OWN.has(e.title))) : EMPTY6), all: SPANS.flatMap(x => inWeek(x, k)), dates: DAYS.map((_, i) => later(mon, i).getDate()), month: `${a} <small>月</small>`, today: k < 0 ? 7 : -1 } }
const hold = '<div class="dw d4" id="live"></div>'
const liveHtml = `<div class="ctrls"><span class="os" role="group" aria-label="系统"><button data-os="win" aria-pressed="true">Windows</button><button data-os="mac" aria-pressed="false">Mac</button></span><label>把时间拖一拖 <input type="range" id="clock" min="0" max="1438" value="642" aria-label="时间"></label><output id="clockv">10:42</output><label><input type="checkbox" id="broken"> 假装有个日历坏了</label><label><input type="checkbox" id="calm"> 减少动画</label><button id="again">重新开始</button></div><div class="stage"><div class="desk big">${taskbar({ live: 1, p: 44 })}${['期末安排.ics', '下学期活动.ics', '作业.docx'].map((n, i) => deskfile(n, `data-drag="${n}" style="left:12px;top:${44 + i * 82}px"`)).join('')}${hold}</div></div>`
const stop = e => L.ext[e.id] || e.e, nowDay = () => WKS[0].data[TODAY].filter(e => !L.done.has(e.id) && seen(e)).sort((a, b) => a.s - b.s)
// Switched off or removed in 设置: gone from the week, the lists and the taskbar.
const hid = key => { const s = L.srcs.find(s => s.key === key); return !s || !!s.off }, seen = e => srcOf(e) !== 'school' || !hid('school'), jobs = () => (hid('todo') ? [] : L.jobs)
const root4 = () => document.getElementById('live'), calmed = () => document.documentElement.dataset.calm != null || matchMedia('(prefers-reduced-motion: reduce)').matches
function liveNow() {
  const d = nowDay(), on = d.filter(e => e.s <= L.now && L.now < stop(e)).sort((a, b) => b.s - a.s), next = d.filter(e => e.s > L.now), picked = jobs().find(j => j[0] === L.pick) || jobs().find(j => j[1] === '今天')
  return { on, next, cur: on[0], job: on.length ? null : L.pick && picked ? picked : next.length ? null : picked }
}
const pt = e => part({ s: e.s, e: stop(e) }, L.now), srcOf = e => e.src || from(e.title)
const macSays = () => { const o = liveSays(); return o && !o.idle ? macText(o) : '' }, liveText = () => { const o = liveSays(); return o ? tbt(o, `aria-expanded="${L.open}"`) : '' }
function liveSays() {
  const { on, next, job: j } = liveNow(), e = next[0]
  if (!on.length && !j && !e && hid('school')) return null
  return on.length > 1 ? { both: on.map(e => [e.title, hm(stop(e))]) } : on.length ? { title: on[0].title, t: '到 ' + hm(stop(on[0])) } : j ? { title: j[0], t: j[1] } : e ? { title: e.title, t: hm(e.s) + ' 起' } : TEXTS[3][1]
}
function liveBack() {
  const { on, next, job } = liveNow(), j = jobs().find(x => x[0] === L.pick) || job, top = on.map(e => nowIs({ ...e, src: srcOf(e) }, L.now, L.ext[e.id], next[0])); let rest = next
  if (j) top.push(`<div class="nowb" ${L.pick ? 'data-pick="' + j[0] + '"' : ''}>${lead('todo', G.todo, null, j[0]).replace('<div class="lead"', L.pick ? `<div class="lead" tabindex="0" role="button" aria-label="收回 ${j[0]}"` : '$&')}${where(j[1] || '', ctl('完成', G.check))}</div>`)
  if (!top.length) { const e = next[0]; rest = next.slice(1); top.push(e ? lead(srcOf(e), hands(e.s), null, e.title) + where(`<b>${hm(e.s)}</b> 起${e.place ? '<br>' + e.place : ''}`) : hid('school') ? none : lead('school', hands(480), null, '大学英语') + where('明天 <b>08:00</b> 起<br>教学楼 C301')) }
  return back(...top, `<div class="scroll live">${list(rest.map(e => row(e, L.now, { open: L.row === e.id })))}${list([...jobs().filter(x => x !== j).map(t => jobRow(t)), ...(!L.fin.length ? [] : L.view === 'fin' ? finRows(L.fin.map(f => [f.name, f.src])) : [doneRow(L.fin.length)])])}</div>`, foot(L.wk !== null, { bad: L.bad, src: L.src }))
}
const jobRow = t => job(t)
const clockOf = v => { const m = /^(\d{1,2})[:：](\d{2})$/.exec(v.trim()); return m && +m[1] * 60 + +m[2] <= 1440 && +m[2] < 60 ? +m[1] * 60 + +m[2] : null }
// 1/15, 1 月 15 日 or 2027-1-15. Without a year: the next one, or one that has just passed.
const read6 = s => { const x = /^\s*(?:(\d{4})\D+)?(\d{1,2})\D+(\d{1,2})\D*$/.exec(s); if (!x) return null; const at = y => new Date(y, x[2] - 1, +x[3]), d = at(+(x[1] || (at(2026) < later(TODAY0, -60) ? 2027 : 2026))); return d.getMonth() === x[2] - 1 ? d : null }
function liveConn() {
  const c = L.con, rows = L.srcs.map(s => {
    const bad = L.bad && s.key === 'google', msg = c.ask === s ? say5(s.key ? '里面的安排也会从周历上消失' : '里面的 6 项日程也会从周历上消失', '<button class="pill">留着</button><button class="main danger">移除</button>', false) : bad ? say5('先显示昨天读到的安排', main5('重新登录')) : ''
    return item(s.src, s.g, s.name, bad ? '要重新登录' : s.t, { ...s, late: bad, cals: bad ? null : s.cals, msg, ren: c.ren === s, lit: c.lit === s })
  })
  if (c.busy) rows.push(item('', 'cal', '新的日历', '正在读取', { busy: 1 }))
  return conn(rows.length ? rows : null, c.look ? FILES[c.look][2]() : rows.length > 9 ? '<h5>添加</h5><p>最多 10 个，先移除不用的</p>' : adding(c), '', { ...L, off: 'solid' in root.dataset, dot: L.bad && L.tab !== 'cal' })
}
// The system's own window to open a file, made up. The PDF steps are pictures only (S-04.P1 to P5): this desktop is too narrow for them.
const FILES = { '期末安排.ics': ['ICS 文件', 'file', () => exams(false, '期末安排.ics')], '下学期活动.ics': ['ICS 文件，80 项', 'file', () => term2(false)], '加了密码的课表.pdf': ['PDF 文件'] }
const chooser = () => `<div class="chooser" role="dialog" aria-label="打开"><div class="ch"><b>打开</b></div><div class="cp">此电脑 › 下载</div>${Object.entries(FILES).map(([n, [t]]) => `<button data-file="${n}" class="cf"><i></i><span>${n}</span><em>${t}</em></button>`).join('')}<div class="cb"><span>日历或课表（*.ics；*.pdf）</span></div></div>`
function takeFile(name) {
  if (!/\.(ics|pdf)$/i.test(name)) { L.con = { no: '导入文件', say: '这不是日历文件。请选 .ics 或 PDF 课表' }; return live() }
  L.con = { wait: '导入文件', say: '正在读取' }; live()
  const c = L.con; setTimeout(() => { if (L.con !== c) return; L.con = L.srcs.some(s => s.name === name) ? { no: '导入文件', say: '这份文件已经导入过' } : FILES[name][2] ? { look: name } : { no: '导入文件', say: 'PDF 打不开，可能加了密码或超过 30 页' }; if (L.src) live() }, 900)
}
const toRow = () => root4().querySelector('button.box6')?.focus({ preventScroll: true })
// A file is let go over the panel, the week or 设置: 设置 opens at 日历 and reads it.
function laidDown(name, many) {
  if (L.srcs.length > 9) return; const was = L.src; Object.assign(L, { wk: null, sel: '', edit: null, menu: null, src: true, tab: 'cal', con: {} })
  if (many) { L.con = { no: '导入文件', say: '一次放一个文件' }; live() } else takeFile(name)
  if (!was) live('week')
}
// A slider moves: its own row, 恢复默认, and 颜色浓淡, which has no use without 透明度.
function slid(i) {
  const p = i.closest('.pages'), [clear, tone] = p.querySelectorAll('[data-key]'), show = (x, v) => { x.value = v; x.style.setProperty('--v', v / 100) }
  show(i, i.value); i.closest('.srow').querySelector('output').textContent = i.value + '%'
  const none = clear.value === '0', row = tone.closest('.srow'); if (none !== tone.disabled) { if (none) row.dataset.kept = tone.value; tone.disabled = none; show(tone, none ? 0 : row.dataset.kept ?? parseInt(row.querySelector('output').textContent)); row.classList.toggle('gone', none) }
  p.querySelector('[data-undo]').hidden = clear.value === '50' && (none || tone.value === '50')
}
// What belongs to the app and not to a calendar: 外观 and 通用.
function pressSet(b) {
  const d = b.dataset
  if (d.page6) { L.tab = d.page6; if (L.con.choose) L.con = {}; return live() }
  // A switch leaves open what is open, with one exception: what was opened from the text goes with the text.
  if (d.sw === 'words') { L.words = !L.words; if (L.words || !L.byText) return live(); L.byText = false; root4().querySelector('.tbt')?.setAttribute('inert', ''); return shut() }
  if (d.sw) { L[d.sw] = !L[d.sw]; return live() }
  // Back on the system's own look it follows the system again.
  if (d.to) { const sys = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'; L.look = d.to === sys ? 'auto' : d.to; mode(d.to); set('wall', d.to === 'dark' ? 'dark' : 'bright'); return live() }
  if (d.keys) { L.rec = L.rec === d.keys ? '' : d.keys; return live() }
  if ('undo' in d) { L.clear = L.tone = 50; return live() }
  if ('system' in d) { delete root.dataset.solid; return live() }
  if ('news' in d) { const get = L.news === 'new'; L.news = get ? 'get' : 'ask'; live(); return void setTimeout(() => { if (get) { Object.assign(L, { news: 'ok', ver: '0.4.0' }); if (L.open) shut() } else { L.news = L.ver === '0.4.0' ? 'ok' : 'new'; if (L.src) live() } }, get ? 1600 : 900) }
}
function pressConn(b, n, t) {
  const c = L.con, s = L.srcs.find(s => s.name === b.closest('.con')?.dataset.src), q = sel => root4().querySelector('.conn ' + sel), done = lit => { L.con = lit ? { lit } : {}; live() }
  const add = s => { L.srcs.push(s); done(s); setTimeout(() => { if (L.con.lit === s) { L.con = {}; if (L.src) live() } }, 1600) }
  if (b.role === 'switch') { s.off = !s.off; return live() }
  if (b.classList.contains('cal5')) { const k = s.cals.find(k => k[0] === t); k[1] = !k[1]; return live() }
  if (b.classList.contains('fold5')) { s.fold = !s.fold; return live() }
  if (n === '全部同步') { L.sync = true; live(); return void setTimeout(() => { L.sync = false; for (const s of L.srcs) if (s.g !== 'file') s.t = '刚刚'; if (L.src) live() }, 900) }
  if (n === '正在同步') return
  if (n.startsWith('改名 ')) { L.con = { ren: s }; live(); return q('[aria-label=来源名称]').select() }
  if (n === '保存') { const v = q('[aria-label=来源名称]').value.trim(); if (v && !L.srcs.some(x => x !== c.ren && x.name === v)) c.ren.name = v; return done() }
  if (n.startsWith('移除 ')) { L.con = c.ask === s ? {} : { ask: s }; return live() }
  if (t === '移除') { L.srcs = L.srcs.filter(x => x !== s); return done() }
  if (t === '重新登录') { L.bad = false; return done() }
  if ('more' in b.dataset) { b.setAttribute('aria-expanded', b.previousElementSibling.classList.toggle('all')); return place() }
  if (t === '导入') return add({ src: 'school', g: 'file', name: c.look, t: '文件' })
  if (n === '添加') { const v = q('[aria-label=日历链接]').value.trim(); if (!v) return q('[aria-label=日历链接]').focus(); if (!/^https:\/\/\S+$/.test(v)) { L.con = { val: v, bad: '链接不完整，请复制从 https:// 开始的整段' }; return live() } L.con = { val: v, busy: 1 }; live(); return void setTimeout(() => L.con.busy && add({ src: 'school', g: 'cal', name: '新的日历', t: '刚刚' }), 900) }
  if (t.startsWith('导入文件') || n.startsWith('换成新文件')) { const shown = c.choose === (n || 1); L.con = shown ? {} : { choose: n || 1 }; live(); if (shown) return n ? undefined : toRow(); return root4().querySelector('.chooser button').focus({ preventScroll: true }) }
  if (b.classList.contains('row')) { L.con = { wait: t, say: '请在浏览器里登录' }; return live() }
  return done() // 取消, 留着
}
// The form's own item stands in the week already, faint, where it would be saved; one that is being changed moves along with its date.
const changed = m => !m.id || !same(m.v.d, m.was.d) || !same(m.v.n, m.was.n)
const allOf = w => { const mv = L.mv, l = w.all.filter(x => x.src === 'own' || !hid('school')).flatMap(x => (x.id === mv?.id ? inWeek({ ...x, ...mv, lit: 1 }, L.wk) : x)).concat(L.up ? [{ ...AD('up', L.up.title, L.up.d, L.up.d, 'own'), lit: 1 }] : []), e = L.edit; if (!e?.all || !changed(e)) return l; return [...l.filter(x => x.id !== e.id), ...inWeek({ ...AD('new', e.title, 0, 0, 'own'), first: dayNo(e.v.d), last: dayNo(e.v.n) }, L.wk)] }
const withNew = data => { const e = L.edit; if (!e || e.all || !changed(e)) return data; const d = rel(e.v.d), s = clockOf(e.sv ?? hm(e.s)), x = clockOf(e.ev ?? hm(e.e)); return data.map((l, i) => { const own = l.filter(y => y.id !== e.id); return i === d && s != null && x > s ? [...own, { id: 'new', title: e.title, s, e: x, place: '', src: 'own' }].sort((p, q) => p.s - q.s) : own }) }
function liveWeek() {
  const w = WKS[L.wk], all = w.data.flat(), e = all.find(x => x.id === L.sel), d = e ? w.data.findIndex(x => x.includes(e)) : 0
  const extra = at => {
    if (L.edit) { const m = L.edit; return box(at, clampN(rel(m.v.d), 0, 6), m.top, 244, 286, edit(m.title, m.v, m.sv ?? hm(m.s), m.ev ?? hm(m.e), !m.id, m.err, m.ask, { on: m.all }), 'form', m.id ? '改日程' : '新建日程') }
    if (L.menu) return at2(at, L.menu.d, L.menu.s, mi('plus', `在 ${hm(L.menu.s)} 新建`), 40, 8)
    if (L.sel[0] === '#') return allPop(at, { ...w, all: allOf(w), a: L.a }, +L.sel.slice(1), L.un)
    return e ? box(at, d, e.s, 250, 114, info(e), 'brief', e.title) : ''
  }
  const data = withNew(w.data.map(d => d.filter(seen)))
  return week({ ...w, all: allOf(w), data, a: L.a, ...peeksOf(data, L.a), now: L.now, extra, faint: L.off || 'new', gone: L.edit?.id || L.sel })
}
const scale4 = () => document.querySelector('.desk.big').getBoundingClientRect().width / 1144, DS = 1144, floor = () => (L.mac ? 692 : 692 - 48), roof = () => (L.mac ? 30 : 0)
// Where the panel is until it is moved. On a Mac under the right end of its item, so that switching the text does not move it.
const under6 = w => { const k = scale4(), d = document.querySelector('.desk.big').getBoundingClientRect(); return clampN((document.getElementById('ti').getBoundingClientRect().right - d.left) / k - 16 - w / 2, 6, DS - 14 - w) }
const rest4 = (h, w = 300) => (L.mac ? { x: under6(w), y: 38 } : { x: L.left ? 14 : DS - 14 - w, y: floor() - 14 - h })
const barItem = on => (on === 'text' && root4().querySelector('.tbt')) || document.getElementById('ti')
function place() {
  const r = root4(), p = r.querySelector('.panel'), wk = r.querySelector('.week'), alone = r.querySelector('.alone')
  if (alone) { const k = scale4(), f = document.querySelector('.desk.big').getBoundingClientRect(), i = barItem(L.setp).getBoundingClientRect(); Object.assign(alone.style, { left: Math.min(DS - 6 - alone.offsetWidth, (L.mac ? i.left - f.left : i.left + i.width / 2 - f.left) / k) + 'px', top: (L.mac ? 34 : floor() - 4 - alone.offsetHeight) + 'px' }) }
  if (!p) return
  // Always at its own place, first above what was pressed.
  const low = floor() - 6, top = roof() + 6, h = Math.min(p.offsetHeight, low - top - 8), own = rest4(h), y = clampN(L.py ?? own.y, top, Math.max(top, low - h)); let x = L.px ?? own.x; const onLeft = x >= 422
  const ww = wk?.offsetWidth; if (wk) x = onLeft ? Math.max(x, ww + 16) : Math.min(x, DS - 316 - ww)
  Object.assign(p.style, { left: x + 'px', top: y + 'px' }); if (!wk) return
  const hh = wk.offsetHeight; Object.assign(wk.style, { left: (onLeft ? x - 10 - ww : x + 310) + 'px', top: Math.max(top, Math.min(low - hh, y > 60 && !L.mac ? y + h - hh : y)) + 'px', '--from': onLeft ? '16px' : '-16px' })
}
// Small windows slide out of what was pressed, and back into it.
const CLIP = { right: ['-22px 0', 'inset(-40px 100% -40px -40px)'], left: ['22px 0', 'inset(-40px -40px -40px 100%)'], down: ['0 -14px', 'inset(-40px -40px 100% -40px)'] }
const slideBox = (el, out) => {
  const from = el.matches('.aside') ? el.closest('.week').querySelector('.titles') : el.closest('.week') ? el.closest('.week').querySelector('.ev.faint') || el.closest('.week').querySelector('.ev.sel') : null, way = el.matches('.titles, .allp:not(.aside)') ? 'down' : from && el.getBoundingClientRect().left < from.getBoundingClientRect().left ? 'left' : 'right', [translate, clipPath] = CLIP[way]
  return el.animate([{ opacity: 0, translate, clipPath }, { opacity: 1, translate: '0 0', clipPath: 'inset(-40px)' }], { duration: out ? 170 : 220, easing: 'cubic-bezier(.2,.75,.25,1)', direction: out ? 'reverse' : 'normal', fill: out ? 'forwards' : 'none' })
}
// The state is already changed when this is called; only the drawing waits for the slide.
function fold(sel, then = live) { const all = [...root4().querySelectorAll(sel)], el = all[0]; if (!el || calmed()) return then(); all.forEach(x => slideBox(x, true)); setTimeout(() => el.isConnected && then(), 170) }
// What moves inside the panel glides from its old place to its new one.
const spots = () => { const p = root4().querySelector('.panel'), m = new Map(); if (!p) return null; const t = p.getBoundingClientRect().top, k = scale4(); for (const e of p.querySelectorAll('[data-job], [data-row], .nowb, .foot, .fin')) m.set(e.dataset.job || e.dataset.pick || e.dataset.row || e.dataset.now || e.className, [(e.getBoundingClientRect().top - t) / k, e]); return { m, top: p.offsetTop, h: p.offsetHeight, p } }
function glide(was) {
  const now = spots(); if (!was || !now || calmed()) return; const o = { duration: 220, easing: 'cubic-bezier(.2,.75,.25,1)' }
  if (was.h !== now.h) now.p.animate([{ top: was.top + 'px', height: was.h + 'px', overflow: 'hidden' }, { top: now.top + 'px', height: now.h + 'px', overflow: 'hidden' }], o)
  for (const [key, [y, el]] of now.m) { const from = was.m.get(key)?.[0]; if (from == null) el.animate([{ opacity: 0 }, { opacity: 1 }], o); else if (Math.abs(from - y) > 1) el.animate([{ translate: `0 ${from - y}px` }, { translate: '0 0' }], o) }
  now.p.querySelector('.openr .under')?.animate([{ opacity: 0, translate: '0 -8px' }, { opacity: 1, translate: '0 0' }], o)
}
const smooth = () => { const was = spots(); live(); glide(was) }
let shown = {}
function live(anim) {
  if (L.edit && !L.edit.fresh) for (const i of root4().querySelectorAll('.pop.form input')) { const k = { 名称: 'title', 开始: 'sv', 结束: 'ev' }[i.getAttribute('aria-label')]; if (k) L.edit[k] = i.value; else if (i.value !== i.defaultValue) L.edit.v.typed = i.value }
  if (L.edit) L.edit.fresh = false
  const r = root4(), keep = document.activeElement?.closest('#live') && (document.activeElement.getAttribute('aria-label') || document.activeElement.textContent), sc = r.querySelector('.scroll')?.scrollTop
  const near = r.querySelector('.panel.near')
  r.innerHTML = (L.open ? liveBack() + (L.wk !== null ? liveWeek() : L.src ? liveConn() : '') : '') + (L.words && !L.mac ? liveText() : '') + (L.setp ? `<div class="osmenu alone" role="menu">${OSMENU}</div>` : '') + (L.open && L.src && L.con.choose ? chooser() : '')
  r.classList.toggle('tuned', moved(L)); r.style.setProperty('--clear', L.clear / 100); r.style.setProperty('--tone', L.tone / 100); settle(r)
  if (near) r.querySelector('.panel')?.classList.add('near')
  place(); if (anim) r.querySelector(anim === 'week' ? '.week' : '.panel')?.classList.add('come')
  const ti = document.getElementById('ti'), { on, cur } = liveNow(); ti.innerHTML = tico({ p: cur ? pt(cur) : null, bad: L.bad, idle: !cur && !liveNow().next.length }) + (L.mac && L.words ? macSays() : ''); ti.classList.toggle('on', L.open || L.setp === 'icon'); ti.title = on.length ? on.map(e => `${e.title}，到 ${hm(stop(e))}`).join('\n') : 'Dayweave'; ti.setAttribute('aria-label', `Dayweave${on.length ? '，' + ti.title.replace('\n', '，') : ''}${L.bad ? '，有日历没更新' : ''}`)
  document.getElementById('clockv').textContent = hm(L.now); document.querySelector('.desk.big time').firstChild.data = hm(L.now); if (L.mac) document.querySelector('.desk.big .macbar time').textContent = '周三 ' + hm(L.now); document.getElementById('broken').checked = L.bad; document.getElementById('clock').value = L.now
  if (sc) { const s = r.querySelector('.scroll'); if (s) s.scrollTop = sc }
  const now = { aside: L.sel?.[0] === '#' ? L.un : '', week: L.edit ? 'e' + (L.edit.id || '') : L.sel ? 's' + L.sel : L.menu ? 'm' : '' }
  if (now.week && now.week !== shown.week && !calmed()) { const el = r.querySelector('.week .pop'); if (el) slideBox(el) }
  if (now.aside && now.aside !== shown.aside && !calmed()) { const el = r.querySelector('.week .aside'); if (el) slideBox(el) }
  shown = now
  if (keep) { const b = [...r.querySelectorAll('button,input,[tabindex]')].find(b => (b.getAttribute('aria-label') || b.textContent) === keep) || (L.last && r.querySelector(`[data-id="${L.last}"]`)) || r.querySelector('.panel .foot button'); b?.focus({ preventScroll: true }) }
  dress(); showTip(null)
}
const flash = id => root4().querySelector(`[data-id="${id}"]`)?.classList.add('fresh')
function leave(what, then) { const els = what === 'week' ? [...root4().querySelectorAll('.week')] : []; if (calmed() || !els.length) return then(); els.forEach(e => e.classList.add('go4')); setTimeout(then, 170) }
const CLOSED = { open: false, wk: null, src: false, con: {}, view: 'main', sel: '', edit: null, menu: null, row: '' }
const home = () => ((L.left && root4().querySelector('.tbt')) || document.getElementById('ti')).focus({ preventScroll: true })
// The panel, and what is open beside it, comes out of what was pressed and goes back into it.
function toIcon(out) {
  if (calmed()) return false; const k = scale4(), i = ((L.left && root4().querySelector('.tbt')) || document.getElementById('ti')).getBoundingClientRect()
  for (const el of root4().querySelectorAll('.panel, .week')) { const b = el.getBoundingClientRect(); el.style.transformOrigin = `${(i.left + i.width / 2 - b.left) / k}px ${(i.top + i.height / 2 - b.top) / k}px`; el.animate([{ opacity: 0, transform: 'scale(.9)' }, { opacity: 1, transform: 'none' }], { duration: out ? 150 : 200, easing: out ? 'cubic-bezier(.6,0,.8,.3)' : 'cubic-bezier(.2,.75,.25,1)', direction: out ? 'reverse' : 'normal', fill: out ? 'forwards' : 'none' }); el.inert = out }
  return true
}
const shut = () => { const slow = toIcon(true); Object.assign(L, CLOSED); const end = () => { if (!L.open) { live(); home() } }; slow ? setTimeout(end, 150) : end() }
// Three pages of 14 hours. The week opens at 8:00 to 22:00, or where now is at night; what was just made or pressed is brought into view.
const PAGES = [0, 480, 600], toA = (s, e) => (s < 480 ? 0 : e > 1320 ? 600 : 480), startAt = () => toA(L.now, L.now), inView = (s, e) => s >= L.a && Math.min(e, s + 60) <= L.a + 840
function flip(to, then = () => {}) {
  if (to == null || to === L.a) return; const way = to > L.a ? 1 : -1; L.a = to; L.sel = ''; L.menu = null; live(); const w = root4().querySelector('.week')
  if (!calmed()) for (const e of w.querySelectorAll('.day > *, .hours > span')) e.animate([{ opacity: 0, translate: `0 ${70 * way}px` }, { opacity: 1, translate: '0 0' }], { duration: 220, easing: 'cubic-bezier(.2,.75,.25,1)' })
  then()
}
const turn = way => { const had = document.activeElement?.closest('[data-page]'); flip(PAGES[PAGES.indexOf(L.a) + way]); if (had) (root4().querySelector(`[data-page="${way}"]`) || root4().querySelector('[data-page]')).focus({ preventScroll: true }) }
const reveal = id => { const f = find(id); if (!f || inView(f.e.s, f.e.e)) return flash(id); flip(toA(f.e.s, f.e.e), () => flash(id)) }
const openWeek = () => { L.src = false; L.con = {}; goWk(0); L.a = startAt(); live('week') }
const shutWeek = () => leave('week', () => { Object.assign(L, { wk: null, src: false, con: {}, sel: '', edit: null, menu: null }); live() })
const find = id => { const w = WKS[L.wk ?? 0], d = w.data.findIndex(x => x.some(e => e.id === id)); return d < 0 ? null : { d, e: w.data[d].find(e => e.id === id), w } }
const put = (d, e) => { const a = WKS[L.wk].data; a[d] = [...a[d], e].sort((p, q) => p.s - q.s) }
const wipe = id => { const i = SPANS.findIndex(x => x.id === id); if (i >= 0) SPANS.splice(i, 1); for (const w of Object.values(WKS)) { w.data = w.data.map(d => d.filter(e => e.id !== id)); w.all = w.all.filter(x => x.id !== id) } }
const cutOut = id => { const f = find(id); f.w.data[f.d] = f.w.data[f.d].filter(e => e.id !== id); return f }
const startEdit = m => { const day = i => later(MON0, 7 * L.wk + i), d = day(m.d), n = day(m.n ?? m.d); L.sel = ''; L.menu = null; L.edit = { top: m.s, ...m, was: { d, n }, v: { d, n, y: d.getFullYear(), m: d.getMonth(), view: 'days', open: false }, fresh: true }; if (!m.all && !inView(m.s, m.e)) L.a = toA(m.s, m.e); live(); root4().querySelector('.pop input')?.focus({ preventScroll: true }) }
// A day is chosen: the week and the form go there. All day, a second day makes it a stretch, and a third starts again.
function toDay(d) {
  const m = L.edit, v = m.v, i = root4().querySelector('.date input'); i.value = i.defaultValue; delete v.typed; if (m.err?.startsWith('日期')) m.err = ''
  Object.assign(v, m.all && same(v.d, v.n) && !same(d, v.d) ? (d < v.d ? { d } : { n: d }) : { d, n: d }, { y: d.getFullYear(), m: d.getMonth(), view: 'days', open: !!m.all }); goWk(Math.floor(dayNo(v.d) / 7)); live()
  ;(root4().querySelector(`.mdays [data-date="${+d}"]`) || root4().querySelector('.date input')).focus({ preventScroll: true })
}
const turnMonth = n => { const v = L.edit.v, d = new Date(v.y, v.m + n, 1); v.y = d.getFullYear(); v.m = d.getMonth(); live() }
// The columns for year and month: a notch or a key moves one row; they can also be dragged or pressed.
function roll(w, i) {
  const v = L.edit?.v, n = clampN(i, 0, w.children.length - 1); if (!v) return; if (n !== +w.dataset.i) { w.children[w.dataset.i].className = ''; w.children[n].className = 'on'; w.dataset.i = n; w.setAttribute('aria-valuenow', parseInt(w.children[n].textContent)); w.setAttribute('aria-valuetext', w.children[n].textContent) }
  w.scrollTo({ top: n * ROW6, behavior: calmed() ? 'instant' : 'smooth' }); if (w.dataset.wheel === 'y') v.y = YEARS[n]; else v.m = n; w.closest('.month').querySelector('.mname span').textContent = `${v.y} 年 ${v.m + 1} 月`
}
function finish(name) { const i = L.jobs.findIndex(j => j[0] === name), j = L.jobs[i]; L.jobs.splice(i, 1); L.fin.unshift({ name, src: 'todo', back: () => L.jobs.splice(i, 0, j) }); if (L.pick === name) L.pick = ''; smooth() }
function saveEdit() {
  const v = n => root4().querySelector(`.pop input[aria-label=${n}]`).value, m = L.edit, title = v('名称').trim(), said = v('日期'), typed = said !== said6(m.v), day = typed && read6(said)
  if (typed && !day) { m.err = '日期写成 1/15 这样'; return live() }
  if (day) { Object.assign(m.v, { d: day, n: day, typed: undefined }); const i = root4().querySelector('.date input'); i.value = i.defaultValue }
  const first = dayNo(m.v.d), last = dayNo(m.v.n), there = () => { wipe(m.id); goWk(Math.floor(first / 7)); L.edit = null }
  if (m.all) {
    m.title = title; m.err = title ? '' : '写个名称'; if (m.err) return live(); there(); const id = m.id || 'e' + ++uid; L.last = id
    SPANS.push({ ...AD(id, title, 0, 0, 'own'), first, last }); for (const k in WKS) WKS[k].all.push(...inWeek(SPANS.at(-1), k))
    const x = WKS[L.wk].all.at(-1)
    return fold('.week .pop', () => { x.lit = 1; live(); setTimeout(() => { delete x.lit; if (L.wk !== null && !L.edit) live() }, 1600) })
  }
  const s = clockOf(v('开始')), e = clockOf(v('结束'))
  Object.assign(m, { title, sv: v('开始'), ev: v('结束'), err: !title ? '写个名称' : s == null || e == null ? '时间写成 14:00 这样' : e <= s ? '结束要晚于开始' : '' }); if (m.err) return live()
  const id = m.id || 'e' + ++uid; L.last = id; there(); put(first - L.wk * 7, { id, title, s, e, place: m.place || '', src: 'own' }); fold('.week .pop', () => { live(); reveal(id) })
}
function press(b) {
  const n = b.getAttribute('aria-label') || '', t = b.textContent.trim(), inNow = b.closest('.nowb'), cur = inNow && liveNow().on.find(e => e.id === inNow.dataset.now)
  if (b.dataset.peek) return reveal(b.dataset.peek)
  if (b.matches('.ev.faint')) { L.edit = null; return fold('.week .pop') } // the form's own item: a second press
  if (b.dataset.page) return turn(+b.dataset.page)
  if ('file' in b.dataset) return takeFile(b.dataset.file)
  if (b.matches('[data-page6], [data-sw], [data-to], [data-undo], [data-system], [data-news]')) return pressSet(b)
  if (!L.edit && b.matches('.allsw, .date *, .month *')) return // the form is on its way out
  if (b.classList.contains('allsw')) { const m = L.edit; Object.assign(m.v, { n: m.v.d, open: !m.all, view: 'days', y: m.v.d.getFullYear(), m: m.v.d.getMonth() }); Object.assign(m, { all: !m.all, err: '', ask: false }); return live() }
  if ('month' in b.dataset) { const v = L.edit.v; Object.assign(v, { open: !v.open, view: 'days', y: v.d.getFullYear(), m: v.d.getMonth() }); return live() }
  if (b.dataset.turn) return turnMonth(+b.dataset.turn)
  if ('months' in b.dataset) { const v = L.edit.v; v.view = v.view === 'months' ? 'days' : 'months'; live(); return root4().querySelector('.mname').focus({ preventScroll: true }) }
  if (b.dataset.date) return toDay(new Date(+b.dataset.date))
  const own1 = x => startEdit({ id: x.id, all: true, d: x.first == null ? x.d : x.first - L.wk * 7, n: x.last == null ? x.n : x.last - L.wk * 7, s: 540, e: 600, top: L.a, title: x.title }), dayAll = d => bars(allOf(WKS[L.wk])).find(x => x.d <= d && d <= x.n).l
  if (b.dataset.add) return startEdit({ all: true, d: +b.dataset.add, n: +b.dataset.add, s: 540, e: 600, top: L.a, title: '' })
  if (b.dataset.open) { if (L.un === b.dataset.open) { L.un = ''; return fold('.week .aside') } L.un = b.dataset.open; return live() } // beside the list, and back
  if (b.dataset.alter) return own1(WKS[L.wk].all.find(x => x.id === b.dataset.alter))
  if (b.dataset.all) { const l = dayAll(+b.dataset.all); if (L.edit && l.some(x => x.id === L.edit.id)) { L.edit = null; return fold('.week .pop') } if (l.length === 1 && l[0].src === 'own') return own1(l[0]) } if (b.dataset.all) { const k = '#' + b.dataset.all; if (L.sel === k) { L.sel = ''; return fold('.week .pop') } L.edit = L.menu = L.un = null; L.sel = k; return live() }
  if (b.dataset.go) { L.setp = false; return L.open ? shut() : live() }
  if (b.closest('.conn')) return pressConn(b, n, t)
  if (n.startsWith('设置')) { if (L.src) return shutWeek(); Object.assign(L, { wk: null, sel: '', edit: null, menu: null, con: {}, src: true, tab: 'cal' }); return live('week') }
  if (b.dataset.row && b.classList.contains('row')) { L.row = L.row === b.dataset.row ? '' : b.dataset.row; return smooth() }
  if (b.closest('.pop') && L.edit) { if (n === '保存') return saveEdit(); if (n === '取消') { L.edit = null; return fold('.week .pop') } if (n === '删除') { L.edit.ask = performance.now(); return live() } if (t === '删除') { if (performance.now() - L.edit.ask < 350) return; const { id } = L.edit; wipe(id); L.edit = null; return fold('.week .pop') } }
  if (b.role === 'menuitem') return startEdit({ d: L.menu.d, s: L.menu.s, e: Math.min(1440, L.menu.s + 60), title: '' })
  if (b.classList.contains('ev')) { const f = find(b.dataset.id); if (!f) return; L.last = f.e.id; if (L.edit?.id === f.e.id || L.sel === f.e.id) { L.edit = null; L.sel = ''; return fold('.week .pop') } if (b.dataset.own != null) return startEdit({ id: f.e.id, d: f.d, s: f.e.s, e: f.e.e, title: f.e.title, place: f.e.place }); L.edit = L.menu = null; L.sel = f.e.id; return live() }
  if (n === '收起') return shut()
  if (n === '周历') return L.wk === null ? openWeek() : shutWeek()
  if (n === '延长 15 分钟') { L.ext[cur.id] = Math.min(1440, stop(cur) + 15); return live() }
  if (n === '改回原来的时间') { delete L.ext[cur.id]; return live() }
  if (n === '完成') { if (!cur) return finish((L.jobs.find(x => x[0] === L.pick) || liveNow().job)[0]); L.done.add(cur.id); L.fin.unshift({ name: cur.title, src: srcOf(cur), back: () => L.done.delete(cur.id) }); return live() }
  if (n.startsWith('完成 ')) return finish(n.slice(3))
  if (n.startsWith('放回去 ')) { const i = L.fin.findIndex(f => f.name === n.slice(4)); L.fin.splice(i, 1)[0].back(); if (!L.fin.length) L.view = 'main'; return live() }
  if (n.startsWith('给 ')) { const name = n.slice(2, -4), d = b.dataset.d ? +b.dataset.d : L.wk ? 0 : TODAY, s = b.dataset.d && (L.wk || d !== TODAY) ? 540 : Math.min(1380, Math.ceil(L.now / 60) * 60); if (L.wk === null) { goWk(0); L.a = startAt(); L.src = false } return startEdit({ d, s, e: s + 60, title: name }) }
  if (b.classList.contains('fin')) { L.view = L.view === 'fin' ? 'main' : 'fin'; return smooth() }
  if (n === '上一周' || n === '下一周') { goWk(L.wk + (n === '上一周' ? -1 : 1)); Object.assign(L, { sel: '', edit: null, menu: null }); return live() }
  if (t === '今天') { Object.assign(L, { wk: 0, a: startAt(), sel: '', edit: null }); return live() }
  if (n === '新建日程' && L.edit && !L.edit.id) { L.edit = null; return fold('.week .pop') }
  if (n === '新建日程') { const s = Math.min(1380, Math.ceil(L.now / 60) * 60); return startEdit({ d: L.wk ? 0 : TODAY, s, e: s + 60, title: '' }) }
}
const snap = v => Math.round(v / 15) * 15, clampN = (v, a, b) => Math.min(b, Math.max(a, v))
function slot(ev) { for (const c of root4().querySelectorAll('.day')) { const r = c.getBoundingClientRect(); if (ev.clientX >= r.left - 3 && ev.clientX < r.right + 3 && ev.clientY > r.top - 10 && ev.clientY < r.bottom + 10) return { d: +c.dataset.col, m: L.a + ((ev.clientY - r.top) / r.height) * 840, r } } return null }
// Above the hours of a day: its head and the all-day row.
function above(ev) { const c = root4().querySelectorAll('.week .day'), top = c[0]?.parentElement.getBoundingClientRect().top; for (const x of c) { const r = x.getBoundingClientRect(); if (ev.clientX >= r.left - 3 && ev.clientX < r.right + 3 && ev.clientY >= top && ev.clientY <= r.top - 10) return +x.dataset.col } return null }
function shade(d, s, e, src) {
  const w = root4().querySelector('.week'), k = scale4(), c = w.querySelectorAll('.day')[d].getBoundingClientRect(), b = w.getBoundingClientRect(); let g = w.querySelector('.ghost'); if (!g) { g = document.createElement('div'); g.append(document.createElement('b')); w.append(g) }
  g.className = `ev ${src} new drop ghost`; g.firstChild.textContent = `${hm(s)} – ${hm(e)}`; Object.assign(g.style, { left: (c.left - b.left) / k + 'px', width: c.width / k + 'px', top: (c.top - b.top + ((s - L.a) / 840) * c.height) / k + 'px', height: Math.max(18, (((e - s) / 840) * c.height) / k - 2) + 'px' })
}
// An item whose form is open is dragged: the form goes along beside it and shows the new day and times. What was typed as the name stays.
function along({ d, s, e }) {
  const m = L.edit, w = root4().querySelector('.week'), el = w.querySelector('.pop.form'), k = scale4(), c = w.querySelectorAll('.day')[d].getBoundingClientRect(), b = w.getBoundingClientRect(); if (!el) return
  const x = (c.left - b.left) / k - 3, cw = c.width / k + 6, day = later(MON0, 7 * L.wk + d), set = (n, v) => { const i = el.querySelector(`input[aria-label=${n}]`); if (i) i.value = i.defaultValue = v }
  Object.assign(el.style, { left: (x + cw + 252 < 756 ? x + cw + 6 : x - 248) + 'px', top: clampN((c.top - b.top + ((s - L.a) / 840) * c.height) / k, 66, 304) + 'px', transition: calmed() ? '' : 'left .16s, top .16s' })
  Object.assign(m, { sv: hm(s), ev: hm(e), top: s, err: '', ask: false }); Object.assign(m.v, { d: day, n: day, y: day.getFullYear(), m: day.getMonth(), typed: undefined }); set('日期', said6(m.v)); set('开始', m.sv); set('结束', m.ev)
}
// The same icon, taken from the taskbar to the menu bar and back: everything it does comes with it.
function setOs(mac) {
  if (mac === L.mac) return; const desk = document.querySelector('.desk.big'), ti = document.getElementById('ti')
  Object.assign(L, CLOSED, { mac, setp: false, left: false, byText: false, px: null, py: null })
  if (mac) { desk.insertAdjacentHTML('afterbegin', `<div class="dw d4 mbar">${bar6('<s></s>')}</div>`); desk.querySelector('.mbar s').replaceWith(ti); ti.className = 'ti macitem' }
  else { desk.querySelector('.taskbar .sys u').after(ti); ti.className = 'ti'; desk.querySelector('.mbar').remove() }
  desk.classList.toggle('mac6', mac); for (const b of document.querySelectorAll('[data-os]')) b.setAttribute('aria-pressed', (b.dataset.os === 'mac') === mac); live()
}
function startLive() {
  const r = root4(); const ti = document.getElementById('ti'); let g = null, skip = false; live()
  const openUp = (key, left = false) => { L.setp = false; L.open = true; L.left = L.byText = left; live(); toIcon(false); if (key) r.querySelector('.panel button')?.focus({ preventScroll: true }) }
  // The system's menu: it comes and goes at once and leaves alone what is open.
  const menu = on => { L.setp = L.setp === on ? false : on; live(); r.querySelector('.alone button')?.focus({ preventScroll: true }) }
  document.addEventListener('pointermove', e => { const p = e.target.closest?.('.panel'); for (const q of document.querySelectorAll('.panel.near')) if (q !== p && !q.closest('.states')) q.classList.remove('near'); if (p && !p.closest('.states')) p.classList.toggle('near', !g && (e.clientY - p.getBoundingClientRect().top) / (p.closest('#live') ? scale4() : 1) < 40) })
  ti.addEventListener('click', e => { if (L.setp) L.setp = false; L.open ? shut() : openUp(!e.detail) })
  ti.addEventListener('contextmenu', e => { e.preventDefault(); menu('icon') })
  document.addEventListener('pointerdown', e => { if (L.setp && !e.target.closest('.alone, #ti, .tbt')) { L.setp = false; r.querySelector('.alone')?.remove(); ti.classList.toggle('on', L.open) } })
  document.addEventListener('pointerdown', () => (skip = false), true)
  // The wallpaper of the trial; presses on the panel and the week never get here.
  document.addEventListener('click', e => { if (!skip && (L.edit || L.sel || L.menu) && e.target.closest('.desk.big') && !e.target.closest('#ti, .tbt')) { Object.assign(L, { edit: null, sel: '', menu: null }); fold('.week .pop') } })
  document.getElementById('broken').addEventListener('change', e => { L.bad = e.target.checked; live() })
  document.getElementById('clock').addEventListener('input', e => { L.now = +e.target.value; live() })
  document.getElementById('calm').addEventListener('change', e => { if (e.target.checked) document.documentElement.dataset.calm = ''; else delete document.documentElement.dataset.calm })
  for (const b of document.querySelectorAll('[data-os]')) b.addEventListener('click', () => setOs(b.dataset.os === 'mac'))
  document.getElementById('again').addEventListener('click', () => location.reload())
  r.addEventListener('dragstart', e => e.preventDefault())
  // A made-up file from the desktop, or a real one from outside: that one is not read, a made-up one stands in for it.
  let file = null
  const sheet = e => document.elementFromPoint(e.clientX, e.clientY)?.closest('#live :is(.panel, .week)'), cover = on => { for (const o of r.querySelectorAll('.over6')) if (o.parentElement !== on) o.remove(); if (on && !on.querySelector('.over6')) on.insertAdjacentHTML('beforeend', over6(L.srcs.length > 9)) }
  const desk = document.querySelector('.desk.big'), endFile = () => { file?.el?.remove(); file = null; cover(null) }
  desk.addEventListener('pointerdown', e => { const f = e.target.closest('[data-drag]'); if (f && !e.button) { e.preventDefault(); file = { f, x: e.clientX, y: e.clientY } } })
  addEventListener('pointermove', e => {
    if (!file) return; if (!file.el) { if (Math.hypot(e.clientX - file.x, e.clientY - file.y) < 4) return; file.el = file.f.cloneNode(true); file.el.classList.add('held7'); document.body.append(file.el) }
    Object.assign(file.el.style, { left: e.clientX - 42 + 'px', top: e.clientY - 24 + 'px' }); cover(sheet(e))
  })
  addEventListener('pointerup', e => { if (!file) return; const name = file.f.dataset.drag, on = file.el && sheet(e); endFile(); if (on) laidDown(name) })
  addEventListener('pointercancel', endFile); addEventListener('keydown', e => { if (e.key === 'Escape' && file) { e.stopPropagation(); endFile() } }, true)
  desk.addEventListener('dragover', e => { e.preventDefault(); const on = sheet(e); e.dataTransfer.dropEffect = on && L.srcs.length < 10 ? 'copy' : 'none'; cover(on) })
  desk.addEventListener('dragleave', e => { if (!desk.contains(e.relatedTarget)) cover(null) })
  desk.addEventListener('drop', e => { e.preventDefault(); const l = e.dataTransfer.files, on = sheet(e); cover(null); if (on && l.length) laidDown(/\.pdf$/i.test(l[0].name) ? '加了密码的课表.pdf' : /\.(ics|ical)$/i.test(l[0].name) ? '期末安排.ics' : l[0].name, l.length > 1) })
  r.addEventListener('input', e => { const k = e.target.dataset.key; if (!k) return; slid(e.target); L[k] = +e.target.value; r.style.setProperty('--' + k, L[k] / 100); r.classList.toggle('tuned', moved(L)) })
  let turned = 0, last = 0, held = null
  r.addEventListener('wheel', e => {
    const w = e.target.closest('.wheel'); if (!w && !e.target.closest('.mdays')) return; e.preventDefault()
    if (e.timeStamp - last > 250) turned = 0; last = e.timeStamp; turned += e.deltaMode ? e.deltaY * 40 : e.deltaY; if (Math.abs(turned) < 60) return
    const n = Math.sign(turned); turned = 0; w ? roll(w, +w.dataset.i + n) : turnMonth(n)
  }, { passive: false })
  r.addEventListener('pointerdown', e => { const w = e.target.closest('.wheel'); if (w && !e.button) { held = { w, y: e.clientY, i: +w.dataset.i, far: 0, n: e.target.dataset.n }; e.preventDefault(); w.focus({ preventScroll: true }) } })
  addEventListener('pointermove', e => { if (!held) return; const d = (held.y - e.clientY) / scale4(); held.far = Math.max(held.far, Math.abs(d)); roll(held.w, held.i + Math.round(d / ROW6)) })
  addEventListener('pointerup', () => { if (held && held.far < 5 && held.n != null) roll(held.w, +held.n); held = null })
  r.addEventListener('click', e => {
    e.stopPropagation(); if (skip) { skip = false; return }
    const b = e.target.closest('button')
    // A press beside the form closes it, and does what it is on. Only what helps to fill it in leaves it open.
    if (L.edit && !e.target.closest('.week .pop') && !b?.matches('.week button, [aria-label="新建日程"], [aria-label^="给 "]')) { L.edit = null; if (!b && !e.target.closest('[data-job], .nowb[data-pick] .lead, .tbt')) return fold('.week .pop') }
    if (e.target.closest('.tbt')) return L.open ? shut() : openUp(!e.detail, true)
    if (b) return press(b)
    const j = e.target.closest('[data-job]'); if (j) { L.pick = j.dataset.job; return smooth() }
    if (e.target.closest('.nowb[data-pick] .lead')) { L.pick = ''; return smooth() }
    if (e.target.closest('.week') && !e.target.closest('.pop') && (L.sel || L.menu)) { L.sel = ''; L.menu = null; fold('.week .pop') }
  })
  for (const x of [r, ti]) x.addEventListener('keydown', e => {
    const w = e.target.closest('.wheel'), page = e.target.closest('[data-page6]'), to = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key]
    if (w && Math.abs(to) === 7) { e.preventDefault(); return roll(w, +w.dataset.i + to / 7) }
    if (page && Math.abs(to) === 1) { e.preventDefault(); const l = [...r.querySelectorAll('[data-page6]')]; L.tab = l[(l.indexOf(page) + to + 3) % 3].dataset.page6; live(); return r.querySelector(`[data-page6=${L.tab}]`).focus({ preventScroll: true }) }
    if (to && e.target.dataset.date) { e.preventDefault(); const d = later(new Date(+e.target.dataset.date), to), v = L.edit.v; if (!r.querySelector(`[data-date="${+d}"]`)) { v.y = d.getFullYear(); v.m = d.getMonth(); live() } return r.querySelector(`[data-date="${+d}"]`).focus({ preventScroll: true }) }
    if (e.key === 'Enter' && e.target.matches('.date input') && e.target.value !== said6(L.edit.v)) { e.preventDefault(); const d = read6(e.target.value); if (d) { L.edit.v.n = L.edit.v.d; if (L.edit.all) L.edit.v.d = L.edit.v.n = d; return toDay(d) } L.edit.err = '日期写成 1/15 这样'; return live() }
    if (e.key === 'Escape' && L.edit?.v.open) { L.edit.v.open = false; live(); return r.querySelector('.date input').focus({ preventScroll: true }) }
    if (/^Page(Up|Down)$/.test(e.key) && L.wk !== null && !L.edit) { e.preventDefault(); L.sel = ''; L.menu = null; return turn(e.key === 'PageUp' ? -1 : 1) }
    const way = { ArrowLeft: [-20, 0], ArrowRight: [20, 0], ArrowUp: [0, -20], ArrowDown: [0, 20] }[e.key], p = r.querySelector('.panel')
    if (way && (e.ctrlKey || (L.mac && e.metaKey)) && p && !e.target.matches('input')) { e.preventDefault(); L.px = clampN(p.offsetLeft + way[0], 6, DS - 306); L.py = clampN(p.offsetTop + way[1], roof() + 6, floor() - 60); return place() }
    if (e.key === 'Escape' && L.setp) { const on = L.setp; L.setp = false; live(); return barItem(on).focus({ preventScroll: true }) }
    if (e.key === 'Enter' && e.target.matches('.conn input')) { e.preventDefault(); return e.target.parentElement.querySelector('button')?.click() }
    if (e.key === 'Enter' && e.target.matches('.pop input')) { e.preventDefault(); return saveEdit() }
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.lead[role=button]')) { e.preventDefault(); return e.target.click() }
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.row.job[data-job]')) { e.preventDefault(); return e.key === ' ' ? finish(e.target.dataset.job) : e.target.click() }
    if (e.key !== 'Escape' || !L.open) return
    if (L.sel?.[0] === '#' && L.un) { const on = L.un; L.un = ''; return fold('.week .aside', () => { live(); r.querySelector(`[data-open="${on}"]`)?.focus({ preventScroll: true }) }) }
    if (L.edit || L.sel || L.menu) { Object.assign(L, { edit: null, sel: '', menu: null }); return fold('.week .pop') }
    if (L.src && Object.keys(L.con).length) { L.con = {}; return live() }
    L.wk !== null || L.src ? shutWeek() : shut()
  })
  r.addEventListener('contextmenu', e => { if (e.target.closest('.tbt')) { e.preventDefault(); return menu('text') } const s = slot(e); if (!s) return; e.preventDefault(); if (e.target.closest('.ev')) return; L.edit = null; L.sel = ''; L.menu = { d: s.d, s: clampN(Math.floor(s.m / 15) * 15, 0, 1380) }; live(); r.querySelector('.menu button')?.focus({ preventScroll: true }) })
  r.addEventListener('pointerdown', e => {
    skip = false; const q = !e.button && e.target.closest('[data-move]'), x = q && (SPANS.find(x => x.id === q.dataset.move) || WKS[L.wk].all.find(x => x.id === q.dataset.move))
    if (x && L.edit?.id !== x.id) { const b = q.getBoundingClientRect(), c = [...r.querySelectorAll('.week .day')].findIndex(c => e.clientX < c.getBoundingClientRect().right + 3 && e.clientX >= b.left); g = { px: e.clientX, py: e.clientY, kind: 'all', x, name: x.title, d: q.dataset.all ? c : +L.sel.slice(1) }; return }
    if (e.button || e.target.closest('input,.pop,.whead,.ad')) return
    const j = e.target.closest('[data-job]'), v = e.target.closest('.day .ev[data-own]'), grip = e.target.closest('.grip'), day = e.target.closest('.day'), base = { px: e.clientX, py: e.clientY }
    if (e.target.closest('.tbt')) return
    if (e.target.closest('.panel') && !e.target.closest('button,[data-job],.scroll')) { const p = r.querySelector('.panel'); g = { ...base, kind: 'panel', x0: p.offsetLeft, y0: p.offsetTop } }
    else if (j && L.wk !== null && !e.target.closest('button')) g = { ...base, kind: 'job', name: j.dataset.job }
    else if (v) { const m = L.edit, faint = v.dataset.id === 'new', s0 = faint && clockOf(m.sv ?? hm(m.s)), f = faint ? { d: rel(m.v.d), e: { id: m.id, s: s0, e: clockOf(m.ev ?? hm(m.e)) } } : find(v.dataset.id); g = { ...base, kind: grip ? 'edge' : 'move', f, off: slot(e).m - f.e.s } }
    else if (day && !e.target.closest('.ev') ) g = { ...base, kind: 'new', at: slot(e) }
  })
  addEventListener('pointermove', e => {
    if (!g) return; if (!g.on && Math.hypot(e.clientX - g.px, e.clientY - g.py) < 4) return
    if (!g.on) { g.on = true; showTip(null); getSelection()?.removeAllRanges(); g.form = g.f && L.edit && L.edit.id === g.f.e.id; if (g.form) { live(); g.old = { ...L.edit, v: { ...L.edit.v } } } if (g.kind !== 'panel' && !g.form && (L.edit || L.sel || L.menu)) { Object.assign(L, { edit: null, sel: '', menu: null }); live() } if (g.kind === 'job' || g.kind === 'all') { g.el = document.createElement('div'); g.el.className = 'dw d4 fly'; g.el.innerHTML = `<div class="held">${g.kind === 'all' ? mk(g.x.src, G.cal) : mk('todo', G.todo)}<b>${g.name}</b></div>`; document.body.append(g.el) } }
    if (g.kind === 'panel') { const k = scale4(); L.px = clampN(g.x0 + (e.clientX - g.px) / k, 6, DS - 306); L.py = clampN(g.y0 + (e.clientY - g.py) / k, roof() + 6, floor() - 60); return place() }
    if (g.el) Object.assign(g.el.style, { left: e.clientX + 12 + 'px', top: e.clientY + 10 + 'px' })
    if (g.kind === 'move' && !g.form) { const d = above(e); if (d !== (L.up?.d ?? null)) { L.up = d === null ? null : { d, title: g.f.e.title }; L.off = d === null ? '' : g.f.e.id; live() } if (d !== null) { g.to = null; return } }
    if (g.kind === 'all' && g.x.src !== 'own' && L.off !== g.x.id) { L.off = g.x.id; live() }
    if (g.kind === 'all' && g.x.src === 'own') { const d = above(e), by = d - g.d, mv = d === null ? null : { id: g.x.id, first: g.x.first + by, last: g.x.last + by }, off = mv ? '' : g.x.id; if (L.mv?.first !== mv?.first || L.off !== off) { L.mv = mv; L.off = off; live() } if (mv) { g.to = null; return } }
    const s = slot(e); g.to = null; if (!s) { r.querySelector('.ghost')?.remove(); return }
    if (g.kind === 'job' || g.kind === 'all') { const a = clampN(snap(s.m), 0, 1425); g.to = { d: s.d, s: a, e: Math.min(1440, a + 60) } }
    // Held at the lower edge: within its day the end changes, over another day all of it moves.
    if (g.kind === 'move' || (g.kind === 'edge' && s.d !== g.f.d)) { const n = g.f.e.e - g.f.e.s, a = clampN(snap(s.m - g.off), 0, 1440 - n); g.to = { d: s.d, s: a, e: a + n } }
    else if (g.kind === 'edge') g.to = { d: g.f.d, s: g.f.e.s, e: clampN(snap(s.m), g.f.e.s + 15, 1440) }
    if (g.kind === 'new') { const a = Math.floor(g.at.m / 15) * 15, b = clampN(snap(s.m), 0, 1440); g.to = { d: g.at.d, s: Math.min(a, b), e: Math.max(a + 15, b) } }
    shade(g.to.d, g.to.s, g.to.e, g.kind === 'job' ? 'todo' : 'own'); if (g.form) along(g.to)
  })
  const undo = k => { L.mv = L.up = null; L.off = ''; if (k.form && L.edit) L.edit = { ...k.old, fresh: true }; live() } // let go outside: the form is as it was
  const stay = () => { live(); const i = r.querySelector('.pop input'); i?.focus({ preventScroll: true }); i?.setSelectionRange(99, 99) }
  const drop = () => {
    if (!g) return; const k = g; g = null; k.el?.remove(); if (!k.on) { if (k.kind === 'new' && !L.edit && !L.sel && !L.menu) { const s = clampN(Math.floor(k.at.m / 60) * 60, 0, 1380); skip = true; setTimeout(() => (skip = false)); startEdit({ d: k.at.d, s, e: s + 60, title: '' }) } return }
    skip = true; setTimeout(() => (skip = false)); 
    if (k.kind === 'panel') { const own = rest4(r.querySelector('.panel').offsetHeight); if (Math.abs(L.py - own.y) < 14 && (L.mac ? [own.x] : [14, DS - 314]).some(x => Math.abs(L.px - x) < 14)) { L.left = !L.mac && L.px < 422; L.px = L.py = null } // back in its own place: opens above what is pressed again
      return place() }
    const back = (from, days) => { if (!from) return false; if (days !== undefined && (days < from.d || days > from.n)) return false; WKS[L.wk].all.push(from); return true }, light = x => { x.lit = 1; live(); setTimeout(() => { delete x.lit; if (L.wk !== null && !L.edit && !g) live() }, 1600) }
    if (L.up) {
      const { d } = L.up, { id, title, from } = k.f.e, first = L.wk * 7 + d; L.up = null; L.off = ''; wipe(id); if (back(from, d)) return light(from)
      SPANS.push({ ...AD(id, title, 0, 0, 'own'), from, first, last: first }); WKS[L.wk].all.push(...inWeek(SPANS.at(-1), L.wk)); return light(WKS[L.wk].all.at(-1))
    }
    if (k.kind === 'all' && k.x.src !== 'own') { L.off = ''; if (!k.to) return live(); const id = 'e' + ++uid; wipe(k.x.id); put(k.to.d, { id, title: k.name, s: k.to.s, e: k.to.e, place: '', src: 'own', from: k.x }); live(); return flash(id) }
    if (k.kind === 'all') {
      const mv = L.mv, { id } = k.x; L.mv = null; L.off = ''
      if (!mv && k.to) { wipe(id); put(k.to.d, { id, title: k.name, s: k.to.s, e: k.to.e, place: '', src: 'own' }); live(); return flash(id) }
      if (!mv || mv.first === k.x.first) return live()
      Object.assign(k.x, mv); for (const n in WKS) WKS[n].all = [...WKS[n].all.filter(x => x.id !== id), ...inWeek(k.x, n)]
      return light(WKS[L.wk].all.find(x => x.id === id))
    }
    if (!k.to) return undo(k)
    if (k.kind === 'new') return startEdit({ ...k.to, title: '' })
    if (k.kind === 'job') { const id = 'e' + ++uid; put(k.to.d, { id, title: k.name, s: k.to.s, e: k.to.e, place: '', src: 'own' }); live(); return flash(id) }
    if (k.form && !k.f.e.id) return stay() // a new one: nothing is saved before the tick
    if (k.form) { const old = Object.values(WKS).flatMap(w => w.data.flat()).find(x => x.id === k.f.e.id), day = L.edit.v.d; wipe(old.id); put(k.to.d, { ...old, s: k.to.s, e: k.to.e, src: 'own' }); L.edit.was = { d: day, n: day }; return stay() }
    const old = cutOut(k.f.e.id); put(k.to.d, { ...old.e, s: k.to.s, e: k.to.e, src: 'own' }); live(); flash(old.e.id)
  }
  addEventListener('pointerup', drop); addEventListener('pointercancel', () => { if (g) { const k = g; g = null; k.el?.remove(); undo(k) } })
}
