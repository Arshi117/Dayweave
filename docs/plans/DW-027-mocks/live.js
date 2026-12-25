// ---- #try: the design working, with made-up data. Not app code. ----
const L = { mac: false, now: 642, words: false, open: false, wk: null, view: 'main', done: new Set(), jobs: TODO.map(t => [...t]), fin: [], ext: {}, pick: '', row: '', setp: false, bad: false, sel: '', edit: null, menu: null, a: 480, look: 'auto', src: false, con: {}, srcs: [{ src: 'school', g: 'cal', name: '学校课表', t: '3 分钟前', key: 'school' }, { src: 'school', g: 'web', name: 'Google 日历', t: '3 分钟前', key: 'google', cals: GCAL.map(c => [...c]) }, { src: 'school', g: 'file', name: '考试安排.ics', t: '文件' }, { src: 'todo', g: 'check', name: 'Microsoft To Do', t: '1 分钟前', key: 'todo', cals: MLIST.map(c => [...c]) }], left: false, px: null, py: null }
let uid = 0
const copy = w => w.map(d => d.map(e => ({ ...e, id: 'e' + ++uid })))
const PAST = { data: copy(NEXT), all: [], dates: [14, 15, 16, 17, 18, 19, 20], month: '12 <small>月</small>', no: 51, today: 7 }, WKS = { '-1': PAST, 0: { data: copy(WEEK), all: [...ALLDAY[1]] }, 1: { ...other, data: copy(NEXT), all: [...ALLDAY[0]] } }
const hold = '<div class="dw d4" id="live"></div>'
const liveHtml = `<div class="ctrls"><span class="os" role="group" aria-label="系统"><button data-os="win" aria-pressed="true">Windows</button><button data-os="mac" aria-pressed="false">Mac</button></span><label>把时间拖一拖 <input type="range" id="clock" min="0" max="1438" value="642" aria-label="时间"></label><output id="clockv">10:42</output><label><input type="checkbox" id="broken"> 假装有个日历坏了</label><label><input type="checkbox" id="calm"> 减少动画</label><button id="again">重新开始</button></div><div class="stage"><div class="desk big">${taskbar({ live: 1, p: 44 })}${hold}</div></div>`
const stop = e => L.ext[e.id] || e.e, nowDay = () => WKS[0].data[TODAY].filter(e => !L.done.has(e.id) && seen(e)).sort((a, b) => a.s - b.s)
// Switched off or removed in 日历设置: gone from the week, the lists and the taskbar.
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
  if (L.view === 'fin') return finPage(L.fin.map(f => [f.name, f.src]))
  const { on, next, job } = liveNow(), j = jobs().find(x => x[0] === L.pick) || job, top = on.map(e => nowIs({ ...e, src: srcOf(e) }, L.now, L.ext[e.id])); let rest = next
  if (j) top.push(`<div class="nowb" ${L.pick ? 'data-pick="' + j[0] + '"' : ''}>${lead('todo', G.todo, null, j[0]).replace('<div class="lead"', L.pick ? `<div class="lead" tabindex="0" role="button" aria-label="收回 ${j[0]}"` : '$&')}${where(j[1] || '', ctl('完成', G.check))}</div>`)
  if (!top.length) { const e = next[0]; rest = next.slice(1); top.push(e ? lead(srcOf(e), hands(e.s), null, e.title) + where(`<b>${hm(e.s)}</b> 起${e.place ? '<br>' + e.place : ''}`) : hid('school') ? none : lead('school', hands(480), null, '大学英语') + where('明天 <b>08:00</b> 起<br>教学楼 C301')) }
  const late = Math.max(0, ...on.filter(e => L.ext[e.id]).map(stop)), hit = e => Math.max(0, late - e.s)
  return back(...top, `<div class="scroll live">${list(rest.map(e => row(e, L.now, { open: L.row === e.id, hit: hit(e) })))}${list([...jobs().filter(x => x !== j).map(t => jobRow(t)), ...(L.fin.length ? [doneRow(L.fin.length)] : [])])}</div>`, foot(L.wk !== null, { bad: L.bad, src: L.src, words: L.words }))
}
const jobRow = t => job(t)
const clockOf = v => { const m = /^(\d{1,2})[:：](\d{2})$/.exec(v.trim()); return m && +m[1] * 60 + +m[2] <= 1440 && +m[2] < 60 ? +m[1] * 60 + +m[2] : null }
const dayName = d => { const w = WKS[L.wk], n = w.dates?.[d] ?? 21 + d; return `${n < 10 ? 1 : 12} 月 ${n} 日 周${DAYS[d]}` }
function liveConn() {
  const c = L.con, rows = L.srcs.map(s => {
    const bad = L.bad && s.key === 'google', msg = c.ask === s ? say5(s.key ? '里面的安排也会从周历上消失' : '里面的 6 项日程也会从周历上消失', '<button class="pill">留着</button><button class="main danger">移除</button>', false) : bad ? say5('先显示昨天读到的安排', main5('重新登录')) : ''
    return item(s.src, s.g, s.name, bad ? '要重新登录' : s.t, { ...s, late: bad, cals: bad ? null : s.cals, msg, ren: c.ren === s, lit: c.lit === s })
  })
  if (c.busy) rows.push(item('', 'cal', '新的日历', '正在读取', { busy: 1 }))
  return conn(rows.length ? rows : null, c.look ? looked('期末安排.ics', '<b>6</b> 项日程，<b>2</b> 条待办', EXAMS, '还有 5 项') : adding(c))
}
function pressConn(b, n, t) {
  const c = L.con, s = L.srcs.find(s => s.name === b.closest('.con')?.dataset.src), q = sel => root4().querySelector('.conn ' + sel), done = lit => { L.con = lit ? { lit } : {}; live() }
  const add = s => { L.srcs.push(s); done(s); setTimeout(() => { if (L.con.lit === s) { L.con = {}; if (L.src) live() } }, 1600) }
  if (b.role === 'switch') { s.off = !s.off; return live() }
  if (b.classList.contains('cal5')) { const k = s.cals.find(k => k[0] === t); k[1] = !k[1]; return live() }
  if (n.startsWith('改名 ')) { L.con = { ren: s }; live(); return q('[aria-label=来源名称]').select() }
  if (n === '保存') { const v = q('[aria-label=来源名称]').value.trim(); if (v && !L.srcs.some(x => x !== c.ren && x.name === v)) c.ren.name = v; return done() }
  if (n.startsWith('移除 ')) { L.con = c.ask === s ? {} : { ask: s }; return live() }
  if (t === '移除') { L.srcs = L.srcs.filter(x => x !== s); return done() }
  if (t === '重新登录') { L.bad = false; return done() }
  if (t === '导入') return add({ src: 'school', g: 'file', name: '期末安排.ics', t: '文件' })
  if (n === '添加') { const v = q('[aria-label=日历链接]').value.trim(); if (!v) return q('[aria-label=日历链接]').focus(); if (!/^https:\/\/\S+$/.test(v)) { L.con = { val: v, bad: '链接不完整，请复制从 https:// 开始的整段' }; return live() } L.con = { val: v, busy: 1 }; live(); return void setTimeout(() => L.con.busy && add({ src: 'school', g: 'cal', name: '新的日历', t: '刚刚' }), 900) }
  if (t === '导入文件' || n.startsWith('换成新文件')) { L.con = { look: 1 }; return live() }
  if (b.classList.contains('row')) { L.con = { wait: t, say: '请在浏览器里登录' }; return live() }
  return done() // 取消, 留着
}
const allOf = w => w.all.filter(x => x.src === 'own' || !hid('school'))
function liveWeek() {
  const w = WKS[L.wk], all = w.data.flat(), e = all.find(x => x.id === L.sel), d = e ? w.data.findIndex(x => x.includes(e)) : 0
  const extra = at => {
    if (L.edit) { const m = L.edit; return (m.id || m.all || m.d < 0 || m.d > 6 || m.e <= L.a || m.s >= L.a + 840 ? '' : ghost(at, m.d, m.s, Math.max(18, at(m.d, 0).y0(m.e) - at(m.d, 0).y0(m.s) - 2), 'own', '', 'faint')) + box(at, m.at0, m.top, 244, 286, edit(m.title, '', m.sv ?? hm(m.s), m.ev ?? hm(m.e), !m.id, m.err, m.ask, { on: m.all, w, d: m.d, n: m.all ? m.n : m.d }), '', m.id ? '改日程' : '新建日程') }
    if (L.menu) return at2(at, L.menu.d, L.menu.s, mi('plus', `在 ${hm(L.menu.s)} 新建`), 40, 8)
    if (L.sel[0] === '#') return allPop(at, { ...w, all: allOf(w), a: L.a }, +L.sel.slice(1))
    return e ? box(at, d, e.s, 170, 70, info(e), 'brief', e.title) : ''
  }
  const data = w.data.map(d => d.filter(seen))
  return week({ ...w, all: allOf(w), data, a: L.a, ...peeksOf(data, L.a), now: L.now, extra, gone: L.edit?.id || L.sel })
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
  const from = el.closest('.week') ? el.closest('.week').querySelector('.ev.sel, .ev.new') : null, way = el.matches('.allp') ? 'down' : from && el.getBoundingClientRect().left < from.getBoundingClientRect().left ? 'left' : 'right', [translate, clipPath] = CLIP[way]
  return el.animate([{ opacity: 0, translate, clipPath }, { opacity: 1, translate: '0 0', clipPath: 'inset(-40px)' }], { duration: out ? 170 : 220, easing: 'cubic-bezier(.2,.75,.25,1)', direction: out ? 'reverse' : 'normal', fill: out ? 'forwards' : 'none' })
}
// The state is already changed when this is called; only the drawing waits for the slide.
function fold(sel, then = live) { const el = root4().querySelector(sel); if (!el || calmed()) return then(); slideBox(el, true); setTimeout(() => el.isConnected && then(), 170) }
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
  const typed = L.edit && !L.edit.fresh && [...root4().querySelectorAll('.pop input')]; if (typed?.length) Object.assign(L.edit, { title: typed[0].value }, typed[1] && { sv: typed[1].value, ev: typed[2].value })
  if (L.edit) L.edit.fresh = false
  const r = root4(), lookOn = document.activeElement?.closest('#live [data-look]'), keep = document.activeElement?.closest('#live') && (document.activeElement.getAttribute('aria-label') || document.activeElement.textContent), sc = r.querySelector('.scroll')?.scrollTop
  const near = r.querySelector('.panel.near')
  r.innerHTML = (L.open ? liveBack() + (L.wk !== null ? liveWeek() : L.src ? liveConn() : '') : '') + (L.words && !L.mac ? liveText() : '') + (L.setp ? `<div class="osmenu alone" role="menu">${OSMENU}</div>` : '')
  if (near) r.querySelector('.panel')?.classList.add('near')
  place(); if (anim) r.querySelector(anim === 'week' ? '.week' : '.panel')?.classList.add('come')
  const ti = document.getElementById('ti'), { on, cur } = liveNow(); ti.innerHTML = tico({ p: cur ? pt(cur) : null, bad: L.bad, idle: !cur && !liveNow().next.length }) + (L.mac && L.words ? macSays() : ''); ti.classList.toggle('on', L.open || L.setp === 'icon'); ti.title = on.length ? on.map(e => `${e.title}，到 ${hm(stop(e))}`).join('\n') : 'Dayweave'; ti.setAttribute('aria-label', `Dayweave${on.length ? '，' + ti.title.replace('\n', '，') : ''}${L.bad ? '，有日历没更新' : ''}`)
  document.getElementById('clockv').textContent = hm(L.now); document.querySelector('.desk.big time').firstChild.data = hm(L.now); if (L.mac) document.querySelector('.desk.big .macbar time').textContent = '周三 ' + hm(L.now); document.getElementById('broken').checked = L.bad; document.getElementById('clock').value = L.now
  if (sc) { const s = r.querySelector('.scroll'); if (s) s.scrollTop = sc }
  const now = { week: L.edit ? 'e' + (L.edit.id || '') : L.sel ? 's' + L.sel : L.menu ? 'm' : '' }
  if (now.week && now.week !== shown.week && !calmed()) { const el = r.querySelector('.week .pop'); if (el) slideBox(el) }
  shown = now
  if (lookOn) r.querySelector('[data-look]')?.focus({ preventScroll: true })
  else if (keep) { const b = [...r.querySelectorAll('button,input,[tabindex]')].find(b => (b.getAttribute('aria-label') || b.textContent) === keep) || (L.last && r.querySelector(`[data-id="${L.last}"]`)) || r.querySelector('.panel .foot button'); b?.focus({ preventScroll: true }) }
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
const openWeek = () => { L.src = false; L.con = {}; L.wk = 0; L.a = startAt(); live('week') }
const shutWeek = () => leave('week', () => { Object.assign(L, { wk: null, src: false, con: {}, sel: '', edit: null, menu: null }); live() })
const find = id => { const w = WKS[L.wk ?? 0], d = w.data.findIndex(x => x.some(e => e.id === id)); return d < 0 ? null : { d, e: w.data[d].find(e => e.id === id), w } }
const put = (d, e) => { const a = WKS[L.wk].data; a[d] = [...a[d], e].sort((p, q) => p.s - q.s) }
const wipe = id => { for (const w of Object.values(WKS)) { w.data = w.data.map(d => d.filter(e => e.id !== id)); w.all = w.all.filter(x => x.id !== id) } }
const cutOut = id => { const f = find(id); f.w.data[f.d] = f.w.data[f.d].filter(e => e.id !== id); return f }
const startEdit = m => { L.sel = ''; L.menu = null; L.edit = { n: m.d, at0: m.d, top: m.s, ...m, fresh: true }; if (!m.all && !inView(m.s, m.e)) L.a = toA(m.s, m.e); live(); root4().querySelector('.pop input')?.focus({ preventScroll: true }) }
function finish(name) { const i = L.jobs.findIndex(j => j[0] === name), j = L.jobs[i]; L.jobs.splice(i, 1); L.fin.unshift({ name, src: 'todo', back: () => L.jobs.splice(i, 0, j) }); if (L.pick === name) L.pick = ''; smooth() }
function saveEdit() {
  const v = n => root4().querySelector(`.pop input[aria-label=${n}]`).value, m = L.edit, title = v('名称').trim(), first = L.wk * 7 + m.d, last = L.wk * 7 + m.n, there = () => { wipe(m.id); L.wk = Math.floor(first / 7); L.edit = null }
  if (m.all) {
    m.title = title; m.err = title ? '' : '写个名称'; if (m.err) return live(); there(); const id = m.id || 'e' + ++uid; L.last = id
    for (const k in WKS) if (first < k * 7 + 7 && last >= k * 7) WKS[k].all.push({ ...AD(id, title, Math.max(0, first - k * 7), Math.min(6, last - k * 7), 'own'), first, last })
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
  if (b.dataset.page) return turn(+b.dataset.page)
  if (!L.edit && b.matches('.allsw, .d7, [data-wk]')) return // the form is on its way out
  if (b.classList.contains('allsw')) { const m = L.edit; Object.assign(m, { all: !m.all, n: m.d, err: '', ask: false }); return live() }
  if (b.dataset.d7) { const m = L.edit, i = +b.dataset.d7; Object.assign(m, m.all && m.d === m.n ? { d: Math.min(m.d, i), n: Math.max(m.d, i) } : { d: i, n: i }); return live() }
  // Turning the week while the form is open: the form stays, for a day in another week or a stretch over two.
  if (b.dataset.wk || (L.edit && /^[上下]一周$/.test(n))) { const m = L.edit, k = +b.dataset.wk || (n === '上一周' ? -1 : 1); if (WKS[L.wk + k]) { L.wk += k; m.d -= 7 * k; m.n -= 7 * k; live() } return }
  const own1 = x => startEdit({ id: x.id, all: true, d: x.first == null ? x.d : x.first - L.wk * 7, n: x.last == null ? x.n : x.last - L.wk * 7, s: 540, e: 600, at0: x.d, top: L.a, title: x.title }), dayAll = d => bars(allOf(WKS[L.wk])).find(x => x.d <= d && d <= x.n).l
  if (b.dataset.add) return startEdit({ all: true, d: +b.dataset.add, n: +b.dataset.add, s: 540, e: 600, at0: +b.dataset.add, top: L.a, title: '' })
  if (b.dataset.alter) return own1(WKS[L.wk].all.find(x => x.id === b.dataset.alter))
  if (b.dataset.all) { const l = dayAll(+b.dataset.all); if (L.edit && l.some(x => x.id === L.edit.id)) { L.edit = null; return fold('.week .pop') } if (l.length === 1 && l[0].src === 'own') return own1(l[0]) } if (b.dataset.all) { const k = '#' + b.dataset.all; if (L.sel === k) { L.sel = ''; return fold('.week .pop') } L.edit = L.menu = null; L.sel = k; return live() }
  // Settings switch in place: whatever is open stays open.
  // What was opened from the text goes with the text; what was opened from the icon stays.
  if ('words' in b.dataset) { L.words = !L.words; if (L.words || !L.byText) return live(); L.byText = false; root4().querySelector('.tbt')?.setAttribute('inert', ''); return shut() }
  // Two looks, so every press shows. Back on the system's own look it follows the system again.
  if (b.dataset.look) { const sys = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light', to = document.documentElement.dataset.mode === 'dark' ? 'light' : 'dark'; L.look = to === sys ? 'auto' : to; mode(to); set('wall', to === 'dark' ? 'dark' : 'bright'); return live() }
  if (b.dataset.go) { L.setp = false; return L.open ? shut() : live() }
  if (b.closest('.conn')) return pressConn(b, n, t)
  if (n.startsWith('日历设置')) { if (L.src) return shutWeek(); Object.assign(L, { wk: null, sel: '', edit: null, menu: null, con: {}, src: true }); return live('week') }
  if (b.dataset.row && b.classList.contains('row')) { L.row = L.row === b.dataset.row ? '' : b.dataset.row; return smooth() }
  if (b.closest('.pop') && L.edit) { if (n === '保存') return saveEdit(); if (n === '取消') { L.edit = null; return fold('.week .pop') } if (n === '删除') { L.edit.ask = performance.now(); return live() } if (t === '删除') { if (performance.now() - L.edit.ask < 350) return; const { id } = L.edit; wipe(id); L.edit = null; return fold('.week .pop') } }
  if (b.role === 'menuitem') return startEdit({ d: L.menu.d, s: L.menu.s, e: Math.min(1440, L.menu.s + 60), title: '' })
  if (b.classList.contains('ev')) { const f = find(b.dataset.id); if (!f) return; L.last = f.e.id; if (L.edit?.id === f.e.id || L.sel === f.e.id) { L.edit = null; L.sel = ''; return fold('.week .pop') } if (b.dataset.own != null) return startEdit({ id: f.e.id, d: f.d, s: f.e.s, e: f.e.e, title: f.e.title, place: f.e.place }); L.edit = L.menu = null; L.sel = f.e.id; return live() }
  if (n === '收起') return shut()
  if (n === '周历') return L.wk === null ? openWeek() : shutWeek()
  if (n === '回到详情') { L.view = 'main'; return live() }
  if (n === '延长 15 分钟') { L.ext[cur.id] = Math.min(1440, stop(cur) + 15); return live() }
  if (n === '改回原来的时间') { delete L.ext[cur.id]; return live() }
  if (n === '完成') { if (!cur) return finish((L.jobs.find(x => x[0] === L.pick) || liveNow().job)[0]); L.done.add(cur.id); L.fin.unshift({ name: cur.title, src: srcOf(cur), back: () => L.done.delete(cur.id) }); return live() }
  if (n.startsWith('完成 ')) return finish(n.slice(3))
  if (n.startsWith('放回去 ')) { const i = L.fin.findIndex(f => f.name === n.slice(4)); L.fin.splice(i, 1)[0].back(); if (!L.fin.length) L.view = 'main'; return live() }
  if (n.startsWith('给 ')) { const name = n.slice(2, -4), d = b.dataset.d ? +b.dataset.d : L.wk ? 0 : TODAY, s = b.dataset.d && (L.wk || d !== TODAY) ? 540 : Math.min(1380, Math.ceil(L.now / 60) * 60); if (L.wk === null) { L.wk = 0; L.a = startAt(); L.src = false } return startEdit({ d, s, e: s + 60, title: name }) }
  if (b.classList.contains('fin')) { L.view = 'fin'; return live() }
  if (n === '上一周' || n === '下一周') { const to = L.wk + (n === '上一周' ? -1 : 1); if (WKS[to]) { Object.assign(L, { wk: to, sel: '', edit: null, menu: null }); live() } return }
  if (t === '今天') { Object.assign(L, { wk: 0, a: startAt(), sel: '', edit: null }); return live() }
  if (n === '新建日程' && L.edit && !L.edit.id) { L.edit = null; return fold('.week .pop') }
  if (n === '新建日程') { const s = Math.min(1380, Math.ceil(L.now / 60) * 60); return startEdit({ d: L.wk ? 0 : TODAY, s, e: s + 60, title: '' }) }
}
const snap = v => Math.round(v / 15) * 15, clampN = (v, a, b) => Math.min(b, Math.max(a, v))
function slot(ev) { for (const c of root4().querySelectorAll('.day')) { const r = c.getBoundingClientRect(); if (ev.clientX >= r.left - 3 && ev.clientX < r.right + 3 && ev.clientY > r.top - 10 && ev.clientY < r.bottom + 10) return { d: +c.dataset.col, m: L.a + ((ev.clientY - r.top) / r.height) * 840, r } } return null }
function shade(d, s, e, src) {
  const w = root4().querySelector('.week'), k = scale4(), c = w.querySelectorAll('.day')[d].getBoundingClientRect(), b = w.getBoundingClientRect(); let g = w.querySelector('.ghost'); if (!g) { g = document.createElement('div'); g.append(document.createElement('b')); w.append(g) }
  g.className = `ev ${src} new drop ghost`; g.firstChild.textContent = `${hm(s)} – ${hm(e)}`; Object.assign(g.style, { left: (c.left - b.left) / k + 'px', width: c.width / k + 'px', top: (c.top - b.top + ((s - L.a) / 840) * c.height) / k + 'px', height: Math.max(18, (((e - s) / 840) * c.height) / k - 2) + 'px' })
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
  ti.addEventListener('dblclick', () => { L.open = true; L.byText = false; L.wk = 0; L.a = startAt(); live() })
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
    if (/^Page(Up|Down)$/.test(e.key) && L.wk !== null && !L.edit) { e.preventDefault(); L.sel = ''; L.menu = null; return turn(e.key === 'PageUp' ? -1 : 1) }
    const way = { ArrowLeft: [-20, 0], ArrowRight: [20, 0], ArrowUp: [0, -20], ArrowDown: [0, 20] }[e.key], p = r.querySelector('.panel')
    if (way && (e.ctrlKey || (L.mac && e.metaKey)) && p && !e.target.matches('input')) { e.preventDefault(); L.px = clampN(p.offsetLeft + way[0], 6, DS - 306); L.py = clampN(p.offsetTop + way[1], roof() + 6, floor() - 60); return place() }
    if (e.key === 'Escape' && L.setp) { const on = L.setp; L.setp = false; live(); return barItem(on).focus({ preventScroll: true }) }
    if (e.key === 'Enter' && e.target.matches('.conn input')) { e.preventDefault(); return e.target.parentElement.querySelector('button')?.click() }
    if (e.key === 'Enter' && e.target.matches('.pop input')) { e.preventDefault(); return saveEdit() }
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.lead[role=button]')) { e.preventDefault(); return e.target.click() }
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.row.job[data-job]')) { e.preventDefault(); return e.key === ' ' ? finish(e.target.dataset.job) : e.target.click() }
    if (e.key !== 'Escape' || !L.open) return
    if (L.edit || L.sel || L.menu) { Object.assign(L, { edit: null, sel: '', menu: null }); return fold('.week .pop') }
    if (L.src && Object.keys(L.con).length) { L.con = {}; return live() }
    if (L.view !== 'main') { L.view = 'main'; return live() }
    L.wk !== null || L.src ? shutWeek() : shut()
  })
  r.addEventListener('contextmenu', e => { if (e.target.closest('.tbt')) { e.preventDefault(); return menu('text') } const s = slot(e); if (!s) return; e.preventDefault(); if (e.target.closest('.ev')) return; L.edit = null; L.sel = ''; L.menu = { d: s.d, s: clampN(Math.floor(s.m / 15) * 15, 0, 1380) }; live(); r.querySelector('.menu button')?.focus({ preventScroll: true }) })
  r.addEventListener('pointerdown', e => {
    skip = false; if (e.button || e.target.closest('input,.pop,.whead,.ad')) return
    const j = e.target.closest('[data-job]'), v = e.target.closest('.ev[data-own]'), grip = e.target.closest('.grip'), day = e.target.closest('.day'), base = { px: e.clientX, py: e.clientY }
    if (e.target.closest('.tbt')) return
    if (e.target.closest('.panel') && !e.target.closest('button,[data-job],.scroll')) { const p = r.querySelector('.panel'); g = { ...base, kind: 'panel', x0: p.offsetLeft, y0: p.offsetTop } }
    else if (j && L.wk !== null && !e.target.closest('button')) g = { ...base, kind: 'job', name: j.dataset.job }
    else if (v) { const f = find(v.dataset.id); g = { ...base, kind: grip ? 'edge' : 'move', f, off: slot(e).m - f.e.s } }
    else if (day && !e.target.closest('.ev') ) g = { ...base, kind: 'new', at: slot(e) }
  })
  addEventListener('pointermove', e => {
    if (!g) return; if (!g.on && Math.hypot(e.clientX - g.px, e.clientY - g.py) < 4) return
    if (!g.on) { g.on = true; showTip(null); getSelection()?.removeAllRanges(); if (g.kind === 'new' && (L.edit || L.sel || L.menu)) { Object.assign(L, { edit: null, sel: '', menu: null }); live() } if (g.kind === 'job') { g.el = document.createElement('div'); g.el.className = 'dw d4 fly'; g.el.innerHTML = `<div class="held">${mk('todo', G.todo)}<b>${g.name}</b></div>`; document.body.append(g.el) } }
    if (g.kind === 'panel') { const k = scale4(); L.px = clampN(g.x0 + (e.clientX - g.px) / k, 6, DS - 306); L.py = clampN(g.y0 + (e.clientY - g.py) / k, roof() + 6, floor() - 60); return place() }
    if (g.el) Object.assign(g.el.style, { left: e.clientX + 12 + 'px', top: e.clientY + 10 + 'px' })
    const s = slot(e); g.to = null; if (!s) { r.querySelector('.ghost')?.remove(); return }
    if (g.kind === 'job') { const a = clampN(snap(s.m), 0, 1425); g.to = { d: s.d, s: a, e: Math.min(1440, a + 60) } }
    // Held at the lower edge: within its day the end changes, over another day all of it moves.
    if (g.kind === 'move' || (g.kind === 'edge' && s.d !== g.f.d)) { const n = g.f.e.e - g.f.e.s, a = clampN(snap(s.m - g.off), 0, 1440 - n); g.to = { d: s.d, s: a, e: a + n } }
    else if (g.kind === 'edge') g.to = { d: g.f.d, s: g.f.e.s, e: clampN(snap(s.m), g.f.e.s + 15, 1440) }
    if (g.kind === 'new') { const a = Math.floor(g.at.m / 15) * 15, b = clampN(snap(s.m), 0, 1440); g.to = { d: g.at.d, s: Math.min(a, b), e: Math.max(a + 15, b) } }
    shade(g.to.d, g.to.s, g.to.e, g.kind === 'job' ? 'todo' : 'own')
  })
  const drop = () => {
    if (!g) return; const k = g; g = null; k.el?.remove(); if (!k.on) { if (k.kind === 'new' && !L.edit && !L.sel && !L.menu) { const s = clampN(Math.floor(k.at.m / 60) * 60, 0, 1380); skip = true; startEdit({ d: k.at.d, s, e: s + 60, title: '' }) } return }
    skip = true; setTimeout(() => (skip = false)); 
    if (k.kind === 'panel') { const own = rest4(r.querySelector('.panel').offsetHeight); if (Math.abs(L.py - own.y) < 14 && (L.mac ? [own.x] : [14, DS - 314]).some(x => Math.abs(L.px - x) < 14)) { L.left = !L.mac && L.px < 422; L.px = L.py = null } // back in its own place: opens above what is pressed again
      return place() }
    if (!k.to) return live()
    if (k.kind === 'new') return startEdit({ ...k.to, title: '' })
    if (k.kind === 'job') { const id = 'e' + ++uid; put(k.to.d, { id, title: k.name, s: k.to.s, e: k.to.e, place: '', src: 'own' }); live(); return flash(id) }
    const old = cutOut(k.f.e.id); put(k.to.d, { ...old.e, s: k.to.s, e: k.to.e, src: 'own' }); live(); flash(old.e.id)
  }
  addEventListener('pointerup', drop); addEventListener('pointercancel', () => { if (g) { g.el?.remove(); g = null; live() } })
}
