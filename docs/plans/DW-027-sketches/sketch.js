// Made-up data. Today is Wednesday 23 December 2026; the slider sets the clock.
const C = { 高等数学: 0, 数据结构与算法: 1, 概率论与数理统计: 2, 概率论与数理统计习题课: 2, 复习概率论第六章: 2, 大学英语: 3, 英语角: 3, 计算机组成原理: 4, 计算机组成原理实验: 4, 体育: 5, 吉他社排练: 6, 小组讨论: 6, 还书: 6 }
const m = s => { const [h, n] = s.split(':'); return +h * 60 + +n }, hm = v => String(Math.floor(v / 60)).padStart(2, '0') + ':' + String(Math.floor(v % 60)).padStart(2, '0')
const E = (a, b, title, place) => ({ s: m(a), e: m(b), title, place, c: C[title] })
const DAYS = ['一', '二', '三', '四', '五', '六', '日'], TODAY = 2, A = 480, B = 1320
const WEEK = [
  [E('8:00', '9:35', '高等数学', '教学楼 A203'), E('10:00', '11:35', '概率论与数理统计', '教学楼 B102'), E('14:00', '15:35', '数据结构与算法', '机房 2'), E('19:00', '20:30', '吉他社排练', '活动中心')],
  [E('8:00', '9:35', '大学英语', '教学楼 C301'), E('10:00', '11:35', '计算机组成原理', '信息楼 305'), E('16:00', '17:00', '体育', '体育馆')],
  [E('8:00', '9:35', '高等数学', '教学楼 A203'), E('10:00', '11:35', '数据结构与算法', '信息楼 305'), E('14:00', '15:35', '概率论与数理统计习题课', '教学楼 B102'), E('15:00', '16:00', '小组讨论', '图书馆'), E('19:00', '20:30', '复习概率论第六章', '')],
  [E('8:00', '9:35', '大学英语', '教学楼 C301'), E('10:00', '11:35', '计算机组成原理', '信息楼 305'), E('14:00', '17:35', '计算机组成原理实验', '机房 4')],
  [E('8:00', '9:35', '高等数学', '教学楼 A203'), E('10:00', '11:35', '概率论与数理统计', '教学楼 B102'), E('13:00', '13:30', '还书', '图书馆')],
  [E('9:30', '11:30', '英语角', '教学楼 C110')], []
]
const TASKS = [['交概率论作业', '昨天截止', 1], ['数据结构实验报告三：平衡二叉树的插入与删除', '今天截止'], ['准备下周的小组讨论', '周五截止'], ['英语演讲稿第二版', '周六截止'], ['整理课程笔记', '']].map(([title, due, late], id) => ({ id, title, due, late }))
const done = new Set()
const svg = p => `<svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`
const I = { cal: svg('<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>'), more: svg('<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="2.6"/>'), x: svg('<path d="M6 6l12 12M18 6L6 18"/>'), l: svg('<path d="M14 6l-6 6 6 6"/>'), r: svg('<path d="M10 6l6 6-6 6"/>'), plus: svg('<path d="M12 5v14M5 12h14"/>') }
const pct = v => (100 * (v - A)) / (B - A), clampP = v => Math.max(0, Math.min(100, pct(v)))

// What the card is about at a given minute: same order as the app today.
function model(now) {
  const day = WEEK[TODAY], live = day.filter(e => e.s <= now && now < e.e).sort((a, b) => b.s - a.s)
  const later = day.filter(e => e.s > now), open = TASKS.filter(t => !done.has(t.id)), due = open.find(t => t.due.startsWith('今天'))
  const base = { now, later, open, more: live.length - 1 }
  if (live[0]) return { ...base, kind: 'live', ...live[0], p: (100 * (now - live[0].s)) / (live[0].e - live[0].s), right: '到 ' + hm(live[0].e) }
  if (due) return { ...base, kind: 'task', id: due.id, title: due.title, right: due.due }
  if (later[0]) return { ...base, kind: 'next', ...later[0], right: hm(later[0].s) + ' 开始', when: hm(later[0].s) }
  return { ...base, kind: 'next', ...WEEK[TODAY + 1][0], right: '明天 08:00', when: '08:00', tomorrow: true }
}
const L = { kind: 'live', title: '数据结构与算法', c: 1, p: 44, right: '到 11:35', s: 600, e: 695, now: 642 }
const STATES = [
  ['正在上课', L], ['还没开始', { kind: 'next', title: '概率论与数理统计习题课', c: 2, right: '14:00 开始', when: '14:00', now: 760 }],
  ['今天要交的待办', { kind: 'task', title: '数据结构实验报告三：平衡二叉树的插入与删除', right: '今天截止', now: 760 }],
  ['刚完成', { kind: 'done', title: '数据结构与算法', c: 1, p: 100, right: '完成', when: '10:00', now: 690 }],
  ['今天没有安排了', { kind: 'free', title: '今天没有安排了', right: '', now: 1290 }],
  ['还没连接日历', { kind: 'setup', title: '连接日历', right: '开始使用', now: 642 }],
  ['更新失败，继续显示上次的安排', { ...L, right: '5 小时前更新', stale: true }],
  ['两件事同时进行', { ...L, title: '小组讨论', c: 6, p: 20, right: '另有 1 项', s: 900, e: 960, now: 912 }]
]
const heads = (label, cal = true) => `<div class="phead"><span class="lab">${label}</span><button class="ib${cal ? ' on' : ''}" aria-label="周历">${I.cal}</button><button class="ib" aria-label="更多">${I.more}</button><button class="ib" aria-label="收起">${I.x}</button></div>`
const whead = `<div class="whead"><h4>12 月 21 – 27 日</h4><button class="ib" aria-label="上一周">${I.l}</button><button class="ib" aria-label="下一周">${I.r}</button><button class="txt">今天</button><span class="end"><button class="ib" aria-label="新建">${I.plus}</button><button class="ib" aria-label="关闭周历">${I.x}</button></span></div>`
const word = k => ({ live: '现在', task: '待办', next: '接下来', free: '今天', setup: '' })[k]
const span = x => (x.kind === 'live' ? `${hm(x.s)} – ${hm(x.e)}${x.place ? '，' + x.place : ''}` : x.kind === 'task' ? x.right : `${x.right}${x.place ? '，' + x.place : ''}`)
const acts = x => (x.kind === 'live' ? `<div class="acts"><button>完成</button><button>延长 15 分钟</button></div>` : x.kind === 'task' ? `<div class="acts"><button data-done="${x.id}">完成</button></div>` : '')
const trow = t => `<div class="trow"><button class="box" data-done="${t.id}" aria-label="完成 ${t.title}"></button><p>${t.title}${t.due ? `<small${t.late ? ' class="late"' : ''}>${t.due}</small>` : ''}</p></div>`
const tasks = x => `<div class="sec"><p class="lab">待办，拖到周历上就能排时间</p>${x.open.map(trow).join('')}</div>`
function lanes(day) { let end = 0, group = []; const out = day.map(e => ({ ...e })); const close = () => group.forEach(g => (g.n = Math.max(...group.map(x => x.k)) + 1)); for (const e of out) { if (e.s >= end) { close(); group = []; end = 0 } e.k = 0; while (group.some(g => g.k === e.k && g.e > e.s)) e.k++; group.push(e); end = Math.max(end, e.e) } close(); return out }
const mark = (e, d, now) => (d < TODAY || (d === TODAY && e.e <= now) ? ' past' : d === TODAY && e.s <= now ? ' on' : '')

const D1 = {
  card: x => x.kind === 'live' || x.kind === 'done' ? `<div class="card live c${x.c}" style="--p:${x.p}%"><b class="ell">${x.title}</b><span>${x.right}</span></div>`
    : `<div class="card c${x.c ?? ''}">${x.kind === 'task' ? '<i class="box"></i>' : x.kind === 'next' ? '<i class="chip"></i>' : ''}<b class="ell">${x.title}</b><span>${x.right}</span></div>`,
  panel: x => `<div class="panel">${heads(word(x.kind))}<div class="hero c${x.c ?? ''}${x.kind === 'live' ? '' : ' calm'}" style="--p:${x.p || 0}%"><h4>${x.title}</h4><p>${span(x)}</p></div>${acts(x)}
    ${x.later.length ? `<div class="sec"><p class="lab">今天还有</p>${x.later.map(e => `<div class="nx c${e.c}"><i></i><span>${hm(e.s)}</span><b class="ell" style="font-weight:500">${e.title}</b></div>`).join('')}</div>` : ''}${tasks(x)}</div>`,
  week: x => `<div class="week">${whead}<div class="cols"><i></i>${DAYS.map((d, i) => `<div class="dh${i === TODAY ? ' now' : ''}">周${d}<b>${21 + i}</b></div>`).join('')}
    <div class="hours">${[10, 12, 14, 16, 18, 20].map(h => `<span style="top:${pct(h * 60)}%">${h}:00</span>`).join('')}</div>
    ${WEEK.map((day, i) => `<div class="day">${lanes(day).map(e => { const h = ((e.e - e.s) / 840) * 504; return `<div class="ev c${e.c}${mark(e, i, x.now)}" style="top:${pct(e.s)}%;height:${h - 2}px;left:${(100 * e.k) / e.n}%;width:calc(${100 / e.n}% - ${e.n > 1 ? 1 : 0}px);${h < 24 ? 'padding-block:0' : ''}"><b class="cl" style="-webkit-line-clamp:${Math.max(1, Math.floor((h - 8) / 16))}">${e.title}</b>${e.place && h > 54 && e.n < 2 && e.title.length < 13 ? `<span class="ell">${e.place}</span>` : ''}</div>` }).join('')}${i === TODAY && x.now > A && x.now < B ? `<i class="nowtick" style="top:${pct(x.now)}%"></i>` : ''}</div>`).join('')}</div></div>`
}
const hl = (t, p) => `<span class="hl ell" data-t="${t}" style="--p:${p}%">${t}</span>`
const D2 = {
  card: x => { const live = x.kind === 'live' || x.kind === 'done'; const t = live ? hm(x.s ?? 600) : x.when
    return `<div class="card">${x.kind === 'task' ? '<i class="box"></i>' : t ? `<time>${t}</time>` : ''}<span class="st ell">${live ? hl(x.title, x.p) : x.title}</span><span class="r">${x.kind === 'next' ? (x.tomorrow ? '明天' : '接下来') : x.right}</span></div>` },
  panel: x => `<div class="panel">${heads(word(x.kind))}<div class="now2"><h4>${x.kind === 'live' ? hl(x.title, x.p) : `<span style="padding:0 6px">${x.title}</span>`}</h4><p>${span(x)}</p>${acts(x)}</div>
    <div class="rows">${WEEK[TODAY].map(e => `<div class="rw${mark(e, TODAY, x.now)}"><span class="tm">${hm(e.s)}</span><span><b>${e.title}</b></span></div>`).join('')}</div>
    <div class="tasks"><p class="lab">待办，拖到空档里就能排时间</p>${x.open.map(trow).join('')}</div></div>`,
  week: x => `<div class="week">${whead}<div class="ag t2">${WEEK.map((day, i) => { let end = 480; return `<div><div class="adh"><b>${21 + i}</b>${i === TODAY ? '今天' : '周' + DAYS[i]}</div>${day.map(e => { const g = e.s - end; end = Math.max(end, e.e); return (g >= 60 ? `<div class="gap">空到 ${hm(e.s)}</div>` : '') + `<div class="it${mark(e, i, x.now)}"><span class="tm">${hm(e.s)}</span><b>${e.title}</b>${e.place ? `<small>${e.place}</small>` : ''}</div>` }).join('')}${i > 4 || end < 1200 ? `<div class="gap">${day.length ? hm(end) + ' 后都空' : '整天都空'}</div>` : ''}</div>` }).join('')}</div></div>`
}
const rail = (now, ghost) => `<div class="rail">${ghost ? '' : WEEK[TODAY].map(e => `<i class="${e.s <= now && now < e.e ? 'on' : e.e <= now ? 'past' : ''}" style="left:${pct(e.s)}%;width:${pct(e.e) - pct(e.s) - .5}%"></i>`).join('')}${ghost ? '' : `<u style="left:${clampP(now)}%"></u>`}</div>`
const D3 = {
  card: x => `<div class="card"><div><b class="ell">${x.kind === 'done' ? '已完成 ' : ''}${x.title}</b><span class="r${x.stale ? ' late' : ''}">${x.kind === 'done' ? '' : x.right}</span></div>${rail(x.now, x.kind === 'setup')}</div>`,
  panel: x => `<div class="panel">${heads(word(x.kind))}<div class="now3"><h4>${x.title}</h4><p>${span(x)}</p></div><div class="big">${rail(x.now)}<div class="ticks">${[8, 12, 16, 20].map(h => `<span style="left:${pct(h * 60)}%">${h}</span>`).join('')}</div></div>${acts(x)}
    ${x.later.length ? `<div class="sec"><p class="lab">今天还有</p>${x.later.map(e => `<div class="nx"><span>${hm(e.s)}</span><b class="ell" style="font-weight:500">${e.title}</b></div>`).join('')}</div>` : ''}
    ${tasks(x)}</div>`,
  week: x => `<div class="week">${whead}<div class="rowsw"><div class="ticks7">${[8, 10, 12, 14, 16, 18, 20, 22].map(h => `<span style="left:${pct(h * 60)}%">${h}</span>`).join('')}</div>
    ${WEEK.map((day, i) => `<div class="wr${i === TODAY ? ' now' : ''}"><div>周${DAYS[i]}<b>${21 + i}</b></div><div class="lane">${lanes(day).map(e => `<div class="ev${mark(e, i, x.now)}" style="left:${pct(e.s)}%;width:calc(${pct(e.e) - pct(e.s)}% - 3px);top:calc(${(100 * e.k) / e.n}% + 3px);height:calc(${100 / e.n}% - 6px)${e.n > 1 ? ";padding-block:3px" : ""}"><b class="cl" style="-webkit-line-clamp:${e.n > 1 ? 2 : i === TODAY ? 4 : 3}">${e.title}</b>${e.place && e.n < 2 && e.e - e.s >= 60 && (e.title.length < 6 || i === TODAY) ? `<span>${e.place}</span>` : ''}</div>`).join('')}${i === TODAY && x.now > A && x.now < B ? `<i class="nowbar" style="left:${pct(x.now)}%"></i>` : ''}</div></div>`).join('')}</div></div>`
}
// Direction 4. One round mark leads every row; colour only says where an item comes from.
const OWN = new Set(['吉他社排练', '小组讨论', '还书', '英语角', '复习概率论第六章'])
const from = t => (OWN.has(t) ? 'own' : 'school'), FROM = { school: '学校课表', own: '自己加的' }
const G = {
  todo: '<g class="ring"><circle cx="14" cy="14" r="6.6"/><path class="tickmark" d="M11 14.2l2.2 2.2 3.9-4.4"/></g>',
  check: '<path d="M9 14.4l3.4 3.4L19 11"/>', link: '<path d="M14 9v10M9 14h10"/>', moon: '<path d="M18.6 16.2A5.6 5.6 0 1 1 12 9.2a4.6 4.6 0 0 0 6.6 7z"/>',
  cal: '<rect x="8.5" y="9.4" width="11" height="10" rx="2.2"/><path d="M8.5 13h11M11.8 7.8v2.6M16.2 7.8v2.6"/>', more: '<path d="M9.4 14h.01M14 14h.01M18.6 14h.01" stroke-width="2.6"/>',
  down: '<path d="M9.4 12l4.6 4.6 4.6-4.6"/>', l: '<path d="M15.8 9.4L11.2 14l4.6 4.6"/>', r: '<path d="M12.2 9.4l4.6 4.6-4.6 4.6"/>', plus: '<path d="M14 9v10M9 14h10"/>'
}
// A small clock: the hands stand at the start time.
const hands = s => { const at = (turn, len) => `L${(14 + len * Math.sin(turn * 2 * Math.PI)).toFixed(2)} ${(14 - len * Math.cos(turn * 2 * Math.PI)).toFixed(2)}`; return `<path d="M14 14${at((s % 720) / 720, 4.6)}M14 14${at((s % 60) / 60, 7)}"/>` }
const disc = (glyph, p) => `<svg class="disc" viewBox="0 0 28 28" aria-hidden="true"><circle class="face" cx="14" cy="14" r="14"/>${p == null ? '' : `<circle class="arc" cx="14" cy="14" r="12.8" pathLength="100" stroke-dasharray="${Math.max(2, p).toFixed(1)} 100" transform="rotate(-90 14 14)"/>`}<g>${glyph}</g></svg>`
const ctl = (name, glyph, extra = '') => `<button class="ctl" aria-label="${name}" data-tip="${name}" ${extra}>${glyph.startsWith('<') ? disc(glyph) : `<b class="num">${glyph}</b>`}</button>`
const tipOf = e => [e.title, hm(e.s) + ' – ' + hm(e.e), e.place, FROM[from(e.title)]].filter(Boolean).join('|')
const part = (e, now) => (100 * (now - e.s)) / (e.e - e.s)
const beside = x => WEEK[TODAY].filter(e => e.s <= x.now && x.now < e.e && e.title !== x.title)
const DUE = t => (t.due || '').replace('截止', '')
const D4 = {
  card: x => {
    const both = x.kind === 'live' ? beside(x) : [], src = x.kind === 'task' ? 'todo' : x.title === '连接日历' ? 'school' : from(x.title)
    const m = x.kind === 'live' ? disc(hands(x.s), x.p) : x.kind === 'done' ? disc(G.check, 100) : x.kind === 'task' ? disc(G.todo) : x.kind === 'next' ? disc(hands(m4(x.when))) : disc(x.kind === 'free' ? G.moon : G.link)
    const time = x.kind === 'live' ? `<small>到</small> ${hm(x.e)}` : x.kind === 'next' ? `${x.tomorrow ? '<small>明天</small> ' : ''}${x.when} <small>起</small>` : x.kind === 'task' ? x.right.replace('截止', '') : ''
    const tip = x.stale ? x.title + '|连不上日历，先显示 5 小时前的安排' : both[0] ? '同时还有|' + both[0].title + '|到 ' + hm(both[0].e) : x.kind === 'live' || x.kind === 'next' ? [x.title, x.place || '教学楼 B102'].join('|') : x.title
    return `<button class="card ${x.kind}${x.stale ? ' stale' : ''}" data-tip="${x.kind === 'live' && !x.stale && !both[0] ? x.title + '|信息楼 305' : tip}">
      ${both.map(e => `<i class="mk behind ${from(e.title)}">${disc('', part(e, x.now))}</i>`).join('')}<i class="mk ${x.kind === 'free' ? '' : src}">${m}</i><b class="ell">${x.title}</b>
      ${x.kind === 'setup' ? `<i class="go">${svg('<path d="M10 7l5 5-5 5"/>')}</i>` : `<span class="t">${time}${x.stale ? '<em>5 小时前更新</em>' : ''}</span>`}</button>`
  },
  panel: x => {
    const live = x.kind === 'live', task = x.kind === 'task', src = task ? 'todo' : from(x.title), rest = x.open.filter(t => !task || t.id !== x.id)
    const row = e => `<button class="row" data-tip="${tipOf(e)}"><i class="mk ${from(e.title)}">${disc(hands(e.s), e.s <= x.now ? part(e, x.now) : null)}</i><b>${e.title}</b><span class="t">${e.s <= x.now ? '<small>到</small> ' + hm(e.e) : hm(e.s)}</span></button>`
    const later = [...(live ? beside(x) : []), ...x.later.filter(e => e.title !== x.title)]
    return `<div class="panel"><div class="lead"><i class="mk ${src}">${task ? disc(G.todo) : disc(hands(x.s), live ? x.p : null)}</i><h4>${x.title}</h4></div>
      ${live ? `<div class="run ${src}"><b>${hm(x.s)}</b><i class="prog" role="img" aria-label="已经过去的时间"><i style="width:${x.p}%"></i></i><b>${hm(x.e)}</b></div>` : ''}
      <div class="where"><span>${live ? x.place : task ? '<b>今天</b>' : `${x.tomorrow ? '明天 ' : ''}<b>${x.when}</b> 起${x.place ? '<br>' + x.place : ''}`}</span>${live ? ctl('完成', G.check) + ctl('延长 15 分钟', '+15') : task ? ctl('完成', G.check, `data-done="${x.id}"`) : ''}</div>
      ${later.length ? `<div class="list">${later.map(row).join('')}</div>` : ''}
      <div class="list">${rest.map(t => `<div class="row job" tabindex="0" data-tip="${t.title}|拖到周历上，就能排时间"><button class="mk todo ctl" data-done="${t.id}" aria-label="完成 ${t.title}" data-tip="完成">${disc(G.todo)}</button><b>${t.title}</b><span class="t${t.late ? ' late' : ''}">${DUE(t)}</span></div>`).join('')}</div>
      <div class="foot">${ctl('周历', G.cal, 'aria-pressed="true"')}${ctl('更多', G.more)}${ctl('收起', G.down)}</div></div>`
  },
  week: x => `<div class="week"><div class="whead"><h4>12 <small>月</small></h4>${ctl('上一周', G.l)}${ctl('下一周', G.r)}<span class="end">${ctl('新建日程', G.plus)}</span></div>
    <div class="cols"><i></i>${DAYS.map((d, i) => `<div class="dh${i === TODAY ? ' now' : ''}"><small>周${d}</small><b>${21 + i}</b></div>`).join('')}
    <div class="hours">${[10, 12, 14, 16, 18, 20].map(h => `<span style="top:${pct(h * 60)}%">${h}</span>`).join('')}</div>
    ${WEEK.map((day, i) => `<div class="day">${lanes(day).map(e => { const h = ((e.e - e.s) / 840) * 504, k = mark(e, i, x.now); return `<button class="ev ${from(e.title)}${k}${h < 24 ? ' short' : e.n > 1 ? ' half' : ''}" data-tip="${tipOf(e)}" data-side style="top:${pct(e.s)}%;height:${h - 2}px;left:${(100 * e.k) / e.n}%;width:calc(${100 / e.n}% - ${e.n > 1 ? 1 : 0}px);--p:${k === ' on' ? part(e, x.now) : 0}%"><b class="cl" style="-webkit-line-clamp:${Math.max(1, (e.n > 1 ? Math.floor((h - 4) / 16) : Math.floor((h - 12) / 17)))}">${e.title}</b></button>` }).join('')}${i === TODAY && x.now > A && x.now < B ? `<i class="tick" style="top:${pct(x.now)}%"></i>` : ''}</div>`).join('')}</div></div>`
}
const m4 = s => m(s || '8:00')
const IDEA4 = `一块透着桌面的玻璃，卡片、详情和周历是它的三种大小。每一行都以圆标开头：日程是一只小表，指针停在开始的时刻，正在进行时外圈慢慢走满；待办是一个空圈，点一下就完成。颜色只表示来源：<span class="key"><i class="school"></i>课表</span><span class="key"><i class="own"></i>自己加的</span><span class="key"><i class="todo"></i>待办</span>。细节指一下才出现，可以把鼠标移上去试试。`
const SOLID4 = `<h3>没有玻璃效果的电脑：不透明版</h3><div class="stage"><div class="desk short"><div class="taskbar"><i></i><i></i><i></i><i></i><i></i><time></time></div><div class="dw d4 solid" data-part="card" data-d="4"></div></div><div class="open dw d4 solid"><div data-part="panel" data-d="4"></div><div data-part="week" data-d="4"></div></div></div>
  <p class="note">这里的玻璃是网页模仿的，不是系统的真玻璃。<button type="button" id="wall">换一张壁纸</button></p>`
const DIRS = [
  [1, D1, '色块：每门课一个颜色', '卡片就是课表里的那个色块。上课时整张卡变成这门课的颜色，深色部分表示已经过去的时间；没上课时是白卡，写着几点开始。看颜色就知道是哪门课。', '一眼最醒目；卡片和周历是同一套颜色，整周不用滚动。', '桌面上常驻一块鲜艳的颜色；颜色由课名自动分配，来源多时会比较花。'],
  [2, D2, '荧光笔：像一张划了重点的时刻表', '几乎只有字。时间放大，正在进行的那一项用黄色荧光笔划过，划到哪里就是过了多久。周历是七列文字，不再按时间比例画格子，中间的空档直接写出来。', '最容易读清楚课名、时间和教室；空档一目了然；全局只有一种颜色。', '看不出一节课在一天里的长短比例；拖待办只能放进空档，精确时间要再改。'],
  [3, D3, '日轨：把一整天压成一条线', '卡片底部有一条细线，是今天 8 点到 22 点：灰段是安排，淡掉的已经过去，蓝段是现在这一项，竖线是此刻。周历也用同一条线，一天一行，从左往右看。', '不打开也知道今天还剩什么；颜色安静，最像 Windows 自带的东西。', '横着看的周历需要适应；卡片上的线很细，长短只是大概。'],
  [4, D4, '玻璃：让形状、颜色和数字说话', IDEA4, '字最少，看得出来的都不写；卡片、详情和周历像同一块玻璃；一节课有多长，按比例画出来。', '以后几节课的教室要指一下才出现，圆标也要先认识一下；真玻璃只有较新的 Windows 11 才可能有，还没验证，其他电脑看到的是下面的不透明版。']
]
const time = document.getElementById('time')
const shot = (f, w, alt) => `<img src="../../evidence/dw-027-today/${f}.png" width="${w}" alt="${alt}">`
const NOW = `<section class="dir" id="d0"><h2>现在的界面，问题在哪</h2><div class="probs">
  <figure class="wide">${shot('now-4-calendar', 1100, '现在的周历')}<figcaption><b>周历读不出课名。</b>待办里有一条长标题，整列就被撑宽，课表挤到只剩一半，课名变成“数据结构…”。一屏只看得到 7 个小时，灰色横条比课还显眼。</figcaption></figure>
  <figure>${shot('now-1-card', 316, '正在上课的卡片')}${shot('soon-1-card', 316, '还没开始的卡片')}<figcaption><b>分不清是现在还是等会儿。</b>上面是正在上的课，下面是还没开始的课，只有小图标和一截蓝线不同。那截蓝线本来表示进度，看起来却像边框没画完。</figcaption></figure>
  <figure>${shot('failed-1-card', 316, '更新失败的卡片')}${shot('empty-1-card', 316, '没连接日历的卡片')}<figcaption><b>出了状况也看不出来。</b>上面是更新失败，只有图标变了色。下面还没连接任何日历，却写着“暂时空闲”。</figcaption></figure>
  <figure>${shot('now-2-details', 328, '现在的详情')}<figcaption><b>主次反了。</b>最抢眼的是“完成”，但课到点会自己结束，很少需要点它。上课地点没有显示。</figcaption></figure>
  <figure>${shot('now-6-connections', 328, '现在的连接与导入')}<figcaption><b>出口重复。</b>“完成”和“×”都能离开。四个来源写着四遍“刚刚更新”，同步状态在“更多”里又列了一遍。</figcaption></figure>
</div><p class="idea" style="margin-top:22px">另外，样式里超过一半的字号设定不超过 10px，偏小。下面四个方向都改掉了这些问题，最小字号是 12px，区别在于长什么样、怎么看一周。</p></section>`
document.getElementById('page').innerHTML = NOW + DIRS.map(([n, d, name, idea, good, cost]) => `<section class="dir" id="d${n}"><h2>${n}　${name}</h2><p class="idea">${idea}</p>
  <div class="trade"><p><b>好处</b>　${good}</p><p><b>代价</b>　${cost}</p></div>
  <h3>平时：停在任务栏上</h3><div class="stage"><div class="desk"><div class="docwin">${[62, 96, 90, 97, 74].map(w => `<i style="width:${w}%"></i>`).join('')}</div><div class="taskbar"><i></i><i></i><i></i><i></i><i></i><time></time></div><div class="dw d${n}" data-part="card" data-d="${n}"></div></div></div>
  <h3>点开：详情和周历</h3><div class="stage"><div class="open dw d${n}"><div data-part="panel" data-d="${n}"></div><div data-part="week" data-d="${n}"></div></div></div>
  <h3>卡片的各种情况</h3><div class="stage"><div class="states">${STATES.map(([label, x]) => `<figure><div class="dw d${n}">${d.card(x)}</div><figcaption>${label}</figcaption></figure>`).join('')}</div></div>${n === 4 ? SOLID4 : ''}</section>`).join('')
function draw() {
  const x = model(+time.value)
  document.getElementById('timeText').value = hm(x.now)
  document.querySelectorAll('.taskbar time').forEach(el => (el.textContent = hm(x.now)))
  document.querySelectorAll('[data-part]').forEach(el => (el.innerHTML = DIRS[el.dataset.d - 1][1][el.dataset.part](x)))
}
time.addEventListener('input', draw)
document.addEventListener('click', e => { const b = e.target.closest('[data-done]'); if (b) { done.add(+b.dataset.done); draw() } })
const mode = document.getElementById('mode')
const setMode = v => { document.documentElement.dataset.mode = v; mode.textContent = v === 'dark' ? '浅色' : '深色' }
mode.addEventListener('click', () => setMode(document.documentElement.dataset.mode === 'dark' ? 'light' : 'dark'))
const q = new URLSearchParams(location.search); if (q.get('mode')) setMode(q.get('mode')); if (q.get('t')) time.value = q.get('t')
draw()
// Direction 4: names and details appear beside what is pointed at, focused or pressed.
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
document.addEventListener('pointerover', e => pinned || showTip(tipped(e)))
document.addEventListener('focusin', e => showTip(tipped(e)))
document.addEventListener('focusout', () => { pinned = null; showTip(null) })
document.addEventListener('click', e => { pinned = e.target.closest('[data-done]') ? null : tipped(e); showTip(pinned) })
document.addEventListener('keydown', e => { if (e.key === 'Escape') { pinned = null; showTip(null) } })
addEventListener('scroll', () => { pinned = null; showTip(null) }, true)
const setWall = v => (document.documentElement.dataset.wall = v)
document.getElementById('wall').addEventListener('click', () => { const h = document.documentElement; setWall((h.dataset.wall || (h.dataset.mode === 'dark' ? 'dark' : 'bright')) === 'dark' ? 'bright' : 'dark') })
if (q.get('wall')) setWall(q.get('wall'))
