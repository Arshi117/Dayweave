// ---- pieces ----
Object.assign(G, {
  up: '<path d="M9.4 16.2l4.6-4.6 4.6 4.6"/>',
  tuck: '<path d="M9.4 14h9.2"/>',
  back: '<path d="M10.6 8.6L7.8 11.4l2.8 2.8M8.2 11.4h7a4.1 4.1 0 0 1 0 8.2h-3.4"/>', set: '<path d="M8.4 11h5.4M18 11h1.6M8.4 17h1.6M14.2 17h5.4"/><circle cx="15.9" cy="11" r="2"/><circle cx="12.1" cy="17" r="2"/>',
  sched: '<path d="M19.5 13.4v-2a2.2 2.2 0 0 0-2.2-2.2h-6.6a2.2 2.2 0 0 0-2.2 2.2v5.6a2.2 2.2 0 0 0 2.2 2.2h2.4M8.5 12.8h11M11.8 7.8v2.4M16.2 7.8v2.4M17.8 15.6v5M15.3 18.1h5"/>',
  free: '<rect x="8.4" y="9" width="11.2" height="10.8" rx="2.3"/><path d="M8.4 12.5h11.2M11.6 7.6v2.4M16.4 7.6v2.4M11.8 16l1.6 1.6 2.9-3"/>', top: '<path d="M11.4 8.6h5.2l-.7 4.6 2 2.2H10.1l2-2.2zM14 15.6v4.2"/>',
  file: '<path d="M10 8.4h5.2l3.4 3.4v7.8H10zM15 8.6v3.6h3.4"/>', web: '<circle cx="14" cy="14" r="5.8"/><path d="M8.4 14h11.2M14 8.2c-3.4 3.6-3.4 8 0 11.6M14 8.2c3.4 3.6 3.4 8 0 11.6"/>', again: '<path d="M18.8 11.2A5.6 5.6 0 1 0 19.6 14M19 8.4v3h-3"/>',
  bang: '<path d="M14 9v6M14 18.6h.01"/>', x: '<path d="M10 10l8 8M18 10l-8 8"/>', bin: '<path d="M9 10.4h10M12 10.2V8.6h4v1.6M10.4 10.6l.6 8.6h6l.6-8.6"/>', pen: '<path d="M9.4 18.6l.6-2.8 6.6-6.6 2.2 2.2-6.6 6.6z"/>'
})
const tipOf = e => [e.title, e.s == null ? '全天' : hm(e.s) + ' – ' + hm(e.e), e.place, FROM[e.src || from(e.title)]].filter(Boolean).join('|')
const said = e => tipOf(e).split('|').join('，'), sr = t => `<span class="sr">${t}</span>`
// A long name splits at the colon: the part people look for first, the rest quieter.
const ttl = t => { const k = t.indexOf('：'); return k > 0 ? `${t.slice(0, k)}<small class="sub">${t.slice(k + 1)}</small>` : t }
const mk = (src, glyph, p) => `<i class="mk ${src}">${disc(glyph, p)}</i>`
const part = (e, now) => Math.max(0, Math.min(100, (100 * (now - e.s)) / (e.e - e.s)))
const TODO = [['交概率论作业', '昨天', 1], ['数据结构实验报告三：平衡二叉树的插入与删除', '今天'], ['准备下周的小组讨论', '周五'], ['英语演讲稿第二版', '周六'], ['整理课程笔记', '']]
const LONG = [['交概率论作业', '昨天', 1], ['还实验室钥匙', '周一', 1], ['数据结构实验报告三：平衡二叉树的插入与删除', '今天'], ['给社团发排练通知', '今天'], ['准备下周的小组讨论', '周五'], ['英语演讲稿第二版', '周六'], ['计组课程设计选题', '1 月 4 日'], ['办理寒假留校登记', '1 月 8 日'], ['整理课程笔记', ''], ['看完操作系统网课', '']]
const day = WEEK[TODAY], ev = t => day.find(e => e.title === t)

// ---- S-01 the text in the taskbar: no background of its own, the colour of the taskbar's clock ----
const tbt = (o, at = '') => `<button class="tbt ${o.cls || ''}" ${at} aria-label="${o.both ? o.both.map(([t, end]) => t + '，到 ' + end).join('；') : (o.title + '，' + (o.t || '')).replace(/<[^>]*>/g, '').replace(/，$/, '')}">${o.both ? o.both.slice(0, 2).map(([t, end], i) => `<span><b class="ell">${t}</b><em>到 ${end}${i && o.both.length > 2 ? `，还有 ${o.both.length - 2} 项` : ''}</em></span>`).join('') : `<b class="ell">${o.title}</b>${o.t ? `<em>${o.t}</em>` : ''}`}</button>`
const NOW = { title: '数据结构与算法', t: '到 11:35', p: 44 }, TWO = { both: [['小组讨论', '16:00'], ['概率论与数理统计习题课', '15:35']], p: 20 }
const TEXTS = [
  ['正在上课', NOW], ['两件事同时进行：一行一件', TWO], ['今天的下一项', { title: '概率论与数理统计习题课', t: '14:00 起' }], ['今天结束了，明天有课', { title: '大学英语', t: '明天 08:00 起' }],
  ['今天要交的待办', { title: '还实验室钥匙', t: '今天' }], ['名字太长：末尾省略', { title: '数据结构实验报告三：平衡二叉树的插入与删除', t: '今天' }], ['不再使用', null],
  ['没有安排，或第一次还没读完：不显示文字', { idle: 1 }], ['还没连接日历：点一下就去连接', { title: '连接日历' }], ['不再使用', null], ['更新有问题：文字不变，小图标上多一个红点', { ...NOW, bad: 1 }], ['不再使用', null]
]

// ---- S-02 back ----
const save = (extra = '') => ctl('保存', G.check, 'data-save ' + extra)
const foot = (open = false, o = {}) => `<div class="foot">${ctl('周历', G.cal, `aria-pressed="${open}"`)}${ctl(o.bad ? '设置，有日历没更新' : o.busy ? '设置，正在读取' : '设置', G.set, `aria-pressed="${!!o.src}" ${o.bad ? 'data-dot' : o.busy ? 'data-busy' : ''}`)}</div>`
const row = (e, now, o = {}) => `<button class="row${o.open ? ' openr' : ''}" data-row="${e.id || e.title}" aria-expanded="${!!o.open}">${mk(e.src || from(e.title), hands(e.s))}<b>${e.title}${o.open ? `<small class="under">${hm(e.s)} – ${hm(e.e)}${e.place ? '<br>' + e.place : ''}</small>` : ''}</b><span class="t">${hm(e.s)}</span></button>`
const job = ([t, due, late], o) => `<div class="row job${o === true ? ' hov' : ''}" data-job="${t}" tabindex="0" aria-label="${t}${due ? '，' + due : ''}"><button class="mk todo ctl${o === 'bad' ? ' failed' : ''}" aria-label="${o === 'bad' ? '没存上，再试一次' : '完成'} ${t}" data-tip="${o === 'bad' ? '没存上，再试一次' : '完成'}">${disc(o === 'bad' ? G.again : G.todo)}</button><b class="ell">${t}</b><span class="t due${late ? ' late' : ''}">${due}</span><button class="ctl sched" aria-label="给 ${t} 排时间" data-tip="排时间">${disc(G.sched)}</button></div>`
const lead = (src, glyph, p, title) => `<div class="lead">${mk(src, glyph, p)}<h4>${ttl(title)}</h4></div>`
const run = (e, now, src, end) => { const stop = end || e.e, p = part({ s: e.s, e: stop }, now); return `<div class="run ${src}"><b>${hm(e.s)}</b><i class="prog" role="img" aria-label="已经过去的时间"><i style="width:${p}%"></i>${end ? `<u style="left:${part({ s: e.s, e: end }, e.e)}%"></u>` : ''}</i><b>${hm(stop)}</b></div>` }
// Longer than planned, and into the next one: both on one scale of time. The band is the time they share.
const both = (e, end, next, now) => {
  const k = Math.min(226 / (Math.max(end, next.e) - e.s), 184 / (end - e.s)), px = t => 42 + (t - e.s) * k, src = e.src || from(e.title), x = [px(next.s), px(Math.min(end, next.e))]
  return `<div class="lanes" role="img" aria-label="${hm(e.s)} 到 ${hm(end)}。${next.title} ${hm(next.s)} 开始，重叠 ${Math.min(end, next.e) - next.s} 分钟"><s style="left:${x[0]}px;width:${x[1] - x[0]}px"></s><b style="left:0;top:1px">${hm(e.s)}</b><i class="${src}" style="left:42px;width:${px(end) - 42}px;top:6px;--p:${part({ s: e.s, e: end }, now)}%"></i><b style="left:${px(end) + 7}px;top:1px">${hm(end)}</b><b style="right:${268 - px(next.s) + 7}px;top:25px">${hm(next.s)}</b><i class="${next.src || from(next.title)}" style="left:${px(next.s)}px;width:${px(next.e) - px(next.s)}px;top:30px"></i></div>`
}
const where = (text, acts = '') => `<div class="where"><span>${text}</span>${acts}</div>`
const evActs = on => (on ? ctl('改回原来的时间', G.back) : '') + ctl('完成', G.check) + ctl('延长 15 分钟', '+15')
// Everything that is going on now is drawn the same way, one under the other.
const nowIs = (e, now, end, next) => `<div class="nowb" data-now="${e.id || e.title}">${lead(e.src || from(e.title), hands(e.s), part({ s: e.s, e: end || e.e }, now), e.title)}${next && end > next.s ? both(e, end, next, now) : run(e, now, e.src || from(e.title), end)}${where(e.place || '', evActs(end))}</div>`
const none = `<div class="none" role="img" aria-label="没有安排" data-tip="没有安排">${mk('', G.free)}</div>`
const list = (rows, cls = '') => (rows.length ? `<div class="list ${cls}">${rows.join('')}</div>` : '')
// 收起 is out of the way until the pointer comes to the top edge; the icon and Esc do the same.
const TUCK = ctl('收起', G.tuck, 'data-tuck').replace('class="ctl"', 'class="ctl tuck"'), back = (...parts) => `<div class="panel">${parts.join('')}${TUCK}</div>`
const D = ev('数据结构与算法'), after = now => day.filter(e => e.s > now)
const doneRow = (n, open = false) => `<button class="row fin" aria-expanded="${open}">${mk('', G.check)}<b>已完成</b><span class="t due">${n}</span></button>`
// Unfolded in place: the same press folds it again.
const finRows = l => [doneRow(l.length, true), ...l.map(([t, src]) => `<div class="row find">${mk(src, G.check)}<b class="ell">${t}</b>${ctl('放回去 ' + t, G.back).replace(/data-tip="[^"]*"/, 'data-tip="放回去"')}</div>`)]
const X = (t, id) => ({ ...ev(t), id }), GUITAR = { s: 870, e: 990, title: '吉他社排练', place: '活动中心' }
const base = (mid, bad) => back(nowIs(D, 642), mid, foot(false, { bad })), rest = (o = {}) => list(after(642).map((e, i) => row(e, 642, { open: o.open === i })))
const first0 = f => back(`<div class="list first">${[['school', 'link', '连接日历'], ['own', 'pen', '新建日程']].map(([c, g, t]) => `<button class="row">${mk(c, G[g])}<b>${t}</b>${go}</button>`).join('')}</div>`, f)
const BACKS = [
  ['正在上课', () => base(rest() + list(TODO.map(t => job(t))))],
  ['按了 +15，和下一项撞上：两条时间条错开，叠在一起的那一段就是重叠', () => { const n = { ...ev('复习概率论第六章'), s: 965, e: 1055 }; return back(nowIs(ev('小组讨论'), 958, 975, n), list([row(n, 958)]), list(TODO.slice(1).map(t => job(t))), foot()) }],
  ['两件事同时进行：两件都写全', () => back(nowIs(ev('小组讨论'), 912), nowIs(ev('概率论与数理统计习题课'), 912), list([row(ev('复习概率论第六章'), 912)]), list(TODO.slice(0, 4).map(t => job(t))), foot())],
  ['下一项还没开始', () => { const e = ev('概率论与数理统计习题课'); return back(lead('school', hands(840), null, e.title), where(`<b>14:00</b> 起<br>${e.place}`), list(day.filter(x => x.s > 840).map(x => row(x, 700))), list(TODO.slice(2).map(t => job(t))), foot()) }],
  ['点了一条待办：完整的名称在最上面', () => back(lead('todo', G.todo, null, TODO[1][0]), where('今天', ctl('完成', G.check)), list(day.filter(e => e.s > 760).map(e => row(e, 760))), list(TODO.filter((t, i) => i !== 1).map(t => job(t))), foot())],
  ['待办很多：列表自己滚动', () => base(rest() + list([...LONG.map(t => job(t)), doneRow(3)], 'scroll'))],
  ['点开“已完成”：在下面展开，点弯箭头就放回去；再点一次收起', () => base(rest() + list([job(TODO[3]), ...finRows([['交概率论作业', 'todo'], ['准备下周的小组讨论', 'todo'], ['高等数学', 'school'], ['整理课程笔记', 'todo']])]))],
  ['还没连接日历', () => first0(foot(false))],
  ['更新有问题：只有“设置”上多一个红点', () => base(rest() + list(TODO.map(t => job(t))), true)]
]

// ---- S-03 week ----
const NEXT = [
  [E('8:00', '9:35', '高等数学', '教学楼 A203'), E('10:00', '11:35', '概率论与数理统计', '教学楼 B102'), E('14:00', '15:35', '数据结构与算法', '机房 2'), E('19:00', '20:30', '吉他社排练', '活动中心')],
  [E('8:00', '9:35', '大学英语', '教学楼 C301'), E('10:00', '11:35', '计算机组成原理', '信息楼 305'), E('12:10', '12:25', '还书', '图书馆'), E('16:00', '17:00', '体育', '体育馆')],
  [E('8:00', '9:35', '高等数学', '教学楼 A203'), E('10:00', '11:35', '数据结构与算法', '信息楼 305'), E('14:00', '15:35', '概率论与数理统计习题课', '教学楼 B102'), E('14:00', '15:00', '吉他社排练', '活动中心'), E('14:30', '16:00', '小组讨论', '图书馆')],
  [E('8:00', '9:35', '大学英语', '教学楼 C301'), E('10:00', '11:35', '计算机组成原理', '信息楼 305'), E('14:00', '17:35', '计算机组成原理实验', '机房 4'), E('21:00', '21:50', '小组讨论', '线上')], [],
  [E('9:30', '11:30', '英语角', '教学楼 C110')], [E('19:00', '20:30', '复习概率论第六章', '')]
]
const AD = (id, title, d, n = d, src = 'school', more = {}) => ({ id, title, d, n, src, ...more })
const ALLDAY = [[AD('a1', '元旦放假', 4, 6)], [AD('a2', '英语四级报名截止', 3, 3, 'school', { place: '教务网站', notes: '报名后当天缴费才算成功。照片要用近半年的证件照，准考证考前一周打印。' }), AD('a3', '图书馆闭馆', 3, 3, 'school', { place: '主馆' }), AD('a4', '宿舍检查', 3), AD('a5', '校运会', 5, 6)]]
// Days next to each other with the same all-day events are one bar; several on a day are one bar with their number.
const bars = all => { const out = []; for (let d = 0; d < 7; d++) { const l = all.filter(x => x.d <= d && d <= x.n), p = out.at(-1); p && p.l.length === l.length && l.length && p.l.every((x, i) => x === l[i]) ? p.n++ : out.push({ d, n: d, l }) } return out }
const only = (w, f) => w.map(d => d.filter(f))
const d4own = e => ((e.src || from(e.title)) === 'own' ? 'data-own' : '')
// The hints: the first thing of a day that is above or below the page in view.
const peeksOf = (data, a = A) => ({ peek: data.flatMap((d, i) => [['up', d.find(e => e.e <= a)], ['down', d.find(e => e.s >= a + 840)]].filter(x => x[1]).map(([way, e]) => [i, way, hm(e.s), `${e.title}|${hm(e.s)} – ${hm(e.e)}`, e.id])) })
const dayOf = (w, i) => { if (w.mon) return words6(later(w.mon, i)); const n = (w.dates || [21, 22, 23, 24, 25, 26, 27])[i]; return `${n < 10 ? 1 : 12} 月 ${n} 日 周${DAYS[i]}` }
const adays = (w, i, n = i) => (n > i && w.mon ? said6({ d: later(w.mon, i), n: later(w.mon, n) }) : n > i ? `${dayOf(w, i).slice(0, -3)} – ${(w.dates || [21, 22, 23, 24, 25, 26, 27])[n]} 日` : dayOf(w, i))
// One event shows its details; several are a list, and the details of `on` stand beside it: on the right while the list still covers its bar, else on the left.
const allPop = (at, w, i, on) => {
  const { l } = bars(w.all).find(b => b.d === i), p = at(i, w.a ?? A), x0 = p.x + 3, n = l.findIndex(x => x.id === on)
  const acts = x => `${x.src === 'own' ? ctl('改 ' + x.title, G.pen, `data-alter="${x.id}"`).replace(/data-tip="[^"]*"/, 'data-tip="改"') : ''}${ctl(`给 ${x.title} 排时间`, G.sched, `data-d="${i}"`).replace(/data-tip="[^"]*"/, 'data-tip="排时间"')}`
  const one = (x, left, top, cls = '') => `<div class="pop brief allp${cls}" role="dialog" aria-label="${x.title}" style="left:${left}px;top:${top}px;width:250px"><div class="onel"><p><b>${x.title}</b></p>${acts(x)}</div><p>${adays(w, x.d, x.n)}</p>${x.place ? `<p>${x.place}</p>` : ''}${x.src === 'own' ? '' : `<p>${FROM.school}</p>`}${x.notes ? `<div class="desc" tabindex="0">${x.notes}</div>` : ''}</div>`
  if (l.length === 1) return one(l[0], Math.min(x0, 514), 126)
  const r = Math.min(x0, 280), right = r + 220 >= x0 + p.cw - 6, x = right ? r : Math.max(Math.min(x0, 544), 264)
  return `<div class="pop titles" role="dialog" aria-label="${l.length} 项全天" style="left:${x}px;top:126px;width:220px">${l.map(x => `<button${x.src === 'own' ? ` class="moves" data-move="${x.id}"` : ''} aria-expanded="${x.id === on}" data-open="${x.id}"><b>${x.title}</b></button>`).join('')}</div>${n < 0 ? '' : one(l[n], right ? x + 226 : x - 256, 126 + 38 * n, ' aside')}`
}
function week(o = {}) {
  const { data = WEEK, dates = [21, 22, 23, 24, 25, 26, 27], month = '12 <small>月</small>', no = 52, today = TODAY, now = 642, W = 770, status = '', all: items, extra = '', a = A, peek = [], faint = '', gone = '' } = o
  const all = items?.length ? bars(items) : null
  const ups = peek.some(p => p[1] === 'up') ? 26 : 0, downs = peek.some(p => p[1] === 'down') ? 26 : 0, H = (o.H || 504) - (all ? 34 : 0) - ups - downs, y = v => ((v - a) / 840) * H, cw = (W - 52) / 7
  const peeks = way => '<i></i>' + DAYS.map((_, i) => { const p = peek.find(p => p[0] === i && p[1] === way); return `<div class="pk ${way}">${p ? `<button class="peek" data-peek="${p[4] || ''}" aria-label="${p[3].split('|').join('，')}">${way === 'up' ? '↑' : '↓'} ${p[2]}</button>` : ''}</div>` }).join('')
  const at = (d, s) => ({ x: 38 + cw * d, y: 94 + (all ? 34 : 0) + ups + y(s), cw, y0: y })
  return `<div class="week${o.small ? ' small' : ''}" style="width:${W}px"><div class="whead"><h4>${month}</h4>${ctl('上一周', G.l)}${ctl('下一周', G.r)}${today < 0 || today > 6 ? '<button class="pill">今天</button>' : ''}<span class="end">${status}${ctl('新建日程', G.plus)}</span></div>
    <div class="cols"><i></i>${DAYS.map((d, i) => `<div class="dh${i === today ? ' now' : ''}"><small>周${d}</small><b>${i && dates[i] === 1 ? (parseInt(month) % 12) + 1 + '/1' : dates[i]}</b></div>`).join('')}
    ${all ? `<i></i>${all.map(({ d, n, l }) => `<div class="ad" style="grid-column:span ${n - d + 1}">${l.length ? `<button class="ev ${l.every(x => x.src === 'own') ? 'own' : l.some(x => x.src === 'own') ? 'mix' : 'school'}${n < today ? ' past' : ''}${l.length === 1 && l[0].src === 'own' ? ' moves' : ''}${l.length === 1 && (l[0].id === 'new' || (faint && [l[0].id, l[0].title].includes(faint))) ? ' faint' : ''}${gone && (gone === '#' + d || l.some(x => x.id === gone)) ? ' sel' : ''}${l.some(x => x.lit) ? ' drop' : ''}" ${l.length === 1 && l[0].src === 'own' ? `data-move="${l[0].id}" ` : ''}data-all="${d}" aria-label="${l.length > 1 ? l.length + ' 项全天' : l[0].title + '，全天'}"><b class="ell">${l.length > 1 ? l.length + ' 项全天' : l[0].title}</b></button>` : `<button class="adnew" data-add="${d}" tabindex="-1" aria-label="新建全天日程" data-tip="新建全天日程"></button>`}</div>`).join('')}` : ''}
    ${ups ? peeks('up') : ''}<div class="hours" style="height:${H}px">${[2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22].filter(h => h * 60 >= a + 60 && h * 60 <= a + 780).map(h => `<span style="top:${y(h * 60)}px">${h}</span>`).join('')}${a > 0 ? ctl('更早', G.up, 'data-page="-1"') : ''}${a < 600 ? ctl('更晚', G.down, 'data-page="1"') : ''}</div>
    ${data.map((d, i) => `<div class="day" data-col="${i}" style="height:${H}px">${lanes(d).filter(e => e.e > a && e.s < a + 840).map(e => { const top = Math.max(a, e.s), h = Math.max(19, ((Math.min(a + 840, e.e) - top) / 840) * H), k = i < today || (i === today && e.e <= now) ? ' past' : i === today && e.s <= now ? ' on' : '', tight = o.small || e.n > 1 || h < 30, lh = e.n > 2 ? 14 : tight ? 16 : 17
      return `<button class="ev ${e.src || from(e.title)}${k}${h < 24 ? ' short' : tight ? ' half' : ''}${e.n > 2 ? ' third' : ''}${faint && (e.title === faint || e.id === faint) ? ' faint' : ''}${gone && (gone === e.title || gone === e.id) ? ' sel' : ''}${e.bad ? ' unsaved' : ''}${e.lit ? ' drop' : ''}" aria-label="${said(e)}" data-id="${e.id || ''}" ${d4own(e)} data-day="${i}" style="top:${y(top)}px;height:${h - 2}px;left:${(100 * e.k) / e.n}%;width:calc(${100 / e.n}% - ${e.n > 1 ? 1 : 0}px);--p:${k === ' on' ? part(e, now) : 0}%"><b class="cl" style="-webkit-line-clamp:${Math.max(1, Math.floor((h - (tight ? 4 : 12)) / lh))}">${e.title}</b>${d4own(e) ? '<u class="grip"></u>' : ''}</button>` }).join('')}${i === today && now > a && now < a + 840 ? `<i class="tick" style="top:${y(now)}px"></i>` : ''}</div>`).join('')}${downs ? peeks('down') : ''}</div>${extra ? extra(at) : ''}</div>`
}
const info = (e, more = '') => `<p><b>${e.title}</b></p><p>${e.s == null ? e.when : hm(e.s) + ' – ' + hm(e.e)}</p>${e.place ? `<p>${e.place}</p>` : ''}<p>${FROM.school}</p>${more}`
const box = (at, d, s, w, h, body, cls = '', name = '') => { const p = at(d, s), left = p.x + p.cw + 8 + w < 756 ? p.x + p.cw + 6 : p.x - w - 4; return `<div class="pop ${cls}" role="dialog" aria-label="${name}" style="left:${left}px;top:${Math.max(66, Math.min(p.y, 590 - h))}px;width:${w}px">${body}</div>` }
const field = (name, val, o = {}) => `<label class="fld${o.bad ? ' bad' : ''}"${o.w ? ` style="width:${o.w}px"` : ''}><small>${name}</small><input value="${val}" ${o.ph ? `placeholder="${o.ph}"` : ''} aria-label="${name}"></label>`
// ---- a date: one line, and a month to pick it from. `v`: d, n first and last day; open; y, m the month in view; view 'days' or 'months' ----
const TODAY0 = new Date(2026, 11, 23), later = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n), same = (a, b) => a.toDateString() === b.toDateString(), wday = d => (d.getDay() + 6) % 7, monday = d => later(d, -wday(d)), apart = (a, b) => Math.round((b - a) / 864e5)
const words6 = (d, wk = true) => `${d.getFullYear() === 2026 ? '' : d.getFullYear() + ' 年 '}${d.getMonth() + 1} 月 ${d.getDate()} 日${wk ? ' 周' + DAYS[wday(d)] : ''}`
const said6 = v => (same(v.d, v.n) ? words6(v.d) : `${words6(v.d, false)} – ${words6(v.n, false).replace(/^\d+ 年 /, '')}`), chev = svg('<path d="M7 10l5 5 5-5"/>')
const YEARS = Array.from({ length: 101 }, (_, i) => 2000 + i), MONTHS = Array.from({ length: 12 }, (_, i) => i + 1), ROW6 = 30
const wheel6 = (k, name, l, i) => `<div class="wheel" data-wheel="${k}" data-i="${i}" role="spinbutton" tabindex="0" aria-label="${name}" aria-valuenow="${l[i]}" aria-valuetext="${l[i]} ${name}">${l.map((x, n) => `<span data-n="${n}"${n === i ? ' class="on"' : ''}>${x} ${name}</span>`).join('')}</div>`
const month6 = (v, on) => {
  const first = monday(new Date(v.y, v.m, 1)), title = `${v.y} 年 ${v.m + 1} 月`, wheels = v.view === 'months'
  const head = `<div class="mhead">${wheels ? '<i></i>' : ctl('上个月', G.l, 'data-turn="-1"')}<button class="mname" data-months aria-expanded="${wheels}" aria-label="${title}，${wheels ? '回到日期' : '换年月'}"><span>${title}</span>${chev}</button>${wheels ? '<i></i>' : ctl('下个月', G.r, 'data-turn="1"')}</div>`
  if (wheels) return `<div class="month">${head}<div class="wheels">${wheel6('y', '年', YEARS, YEARS.indexOf(v.y))}${wheel6('m', '月', MONTHS, v.m)}</div></div>`
  return `<div class="month" role="group" aria-label="${title}">${head}<div class="mdays">${DAYS.map(t => `<small>${t}</small>`).join('')}${Array.from({ length: 42 }, (_, i) => { const d = later(first, i), at = same(d, v.d) || same(d, v.n); return `<button data-date="${+d}" class="${d.getMonth() === v.m ? '' : 'far'}${same(d, TODAY0) ? ' today' : ''}${d > v.d && d < v.n ? ' mid' : ''}" aria-pressed="${at}" aria-label="${words6(d)}">${d.getDate()}</button>` }).join('')}</div>${on ? `<p class="more7">${same(v.d, v.n) ? '再点一天，就连成几天' : `共 ${apart(v.d, v.n) + 1} 天。再点一次，重新选`}</p>` : ''}</div>`
}
const dateRow = (v, on, bad) => `<div class="date${bad ? ' bad' : ''}"><label class="fld"><small>日期</small><input value="${v.typed ?? said6(v)}" aria-label="日期"></label>${ctl(v.open ? '收起月历' : '打开月历', G.cal, `data-month aria-expanded="${!!v.open}"`)}</div>${v.open ? month6(v, on) : ''}`
const on6 = (m, d, n = d, o = {}) => ({ d: new Date(2026, m - 1, d), n: new Date(2026, m - 1, n), y: 2026, m: m - 1, ...o })
// `v`: the date as above. `o.on`: all day.
const edit = (title, v, a, b, isNew, err = '', ask = false, o = {}) => `${field('名称', title, { bad: err && !title })}<button class="line sw allsw" role="switch" aria-checked="${!!o.on}"><span>全天</span><i></i></button>${dateRow(v, o.on, err.startsWith('日期'))}${o.on ? '' : `<div class="two">${field('开始', a)}${field('结束', b, { bad: err && title && !err.startsWith('日期') })}</div>`}${err ? `<p class="err" role="alert">${err}</p>` : ''}<div class="acts4">${isNew ? '' : ask ? '<button class="main danger">删除</button>' : ctl('删除', G.bin)}<span></span>${ctl('取消', G.x)}${save()}</div>`
const other = { data: NEXT, dates: [28, 29, 30, 31, 1, 2, 3], month: '12 <small>月</small>', no: 53, today: -1 }
const withJob = o => WEEK.map((d, i) => (i === 3 ? [...d, { ...E('19:00', '20:00', '小组讨论', ''), title: '准备下周的小组讨论', ...o }] : d))
const beside = (w, o = {}) => `<div class="pair">${back(nowIs(D, 642), rest(), list(TODO.map(t => job(t))), foot(!o.src, o))}${w}</div>`
const WEEKS = [
  ['本周', () => week()],
  ['别的周：全天、很短、重叠', () => week({ ...other, all: ALLDAY[0] })],
  ['空的一周', () => week({ ...other, data: [[], [], [], [], [], [], []], dates: [18, 19, 20, 21, 22, 23, 24], month: '1 <small>月</small>', no: 3 })],
  ['正在读取：“设置”外圈在转', () => beside(week({ ...other, data: only(NEXT, e => OWN.has(e.title)) }), { busy: true })],
  ['更新有问题：“设置”上多一个红点', () => beside(week(), { bad: true })],
  ['点一节课：标题、时间、地点和它的日历', () => week({ gone: '计算机组成原理实验', extra: at => box(at, 3, 840, 250, 114, info(ev3), 'brief', '计算机组成原理实验') })],
  ['改自己加的', () => week({ gone: '英语角', extra: at => box(at, 5, 570, 244, 262, edit('英语角', on6(12, 26), '09:30', '11:30'), '', '改日程') })],
  ['新建，时间填反了', () => week({ extra: at => { const p = at(4, 1080); return `<div class="ev own faint new" style="left:${p.x + 3}px;top:${p.y}px;width:${p.cw - 6}px;height:34px"></div>` + box(at, 4, 960, 244, 286, edit('看电影', on6(12, 25), '18:00', '17:00', 1, '结束要晚于开始'), '', '新建日程') } })],
  ['把待办拖上去', () => week({ extra: at => { const p = at(3, 1140); return `<div class="ev todo new drop" style="left:${p.x + 3}px;top:${p.y}px;width:${p.cw - 6}px;height:34px"><b>19:00 – 20:00</b></div><div class="held" style="left:${p.x + 46}px;top:${p.y + 24}px">${mk('todo', G.todo)}<b>准备下周的小组讨论</b></div>` } })],
  ['松手就存好了，亮一下', () => week({ data: withJob({ lit: 1 }) })],
  ['没存上：虚线框，点一下再试', () => week({ data: withJob({ bad: 1 }) })],
  ['窗口很小', () => week({ W: 520, H: 336, small: 1 })]
]
const ev3 = WEEK[3].find(e => e.title === '计算机组成原理实验')
OWN.add('准备下周的小组讨论').add('看电影')

// ---- S-04 设置: one sheet beside the panel, like the week, with three pages: 日历, 外观, 通用 ----
const go = `<i class="go">${svg('<path d="M10 7l5 5-5 5"/>')}</i>`
const pick = (name, on, note = '') => `<button class="line sw" role="switch" aria-checked="${on}" ${note ? 'disabled' : ''}><span>${name}${note ? `<small>${note}</small>` : ''}</span><i></i></button>`
const act5 = (name, of, g, extra = '') => ctl(name + ' ' + of, g, extra).replace(/data-tip="[^"]*"/, `data-tip="${name}"`)
const paste = (o = {}) => `<div class="paste${o.bad ? ' bad' : ''}"><input type="${o.val ? 'password' : 'text'}" value="${o.val || ''}" placeholder="粘贴日历链接" aria-label="日历链接" ${o.busy ? 'disabled' : ''}>${o.busy ? '' : ctl('添加', G.plus)}</div>${o.bad ? `<p class="err" role="alert">${o.bad}</p>` : ''}`
const WAYS = [['web', 'Google 日历', '用浏览器登录'], ['check', 'Microsoft To Do', '用浏览器登录']]
// The box to drop a file into; a press on it chooses one.
const box6 = o => (o.wait === '导入文件' ? `<div class="box6 busy">${mk('', G.file)}<b>${o.say}</b>${ctl('取消', G.x)}</div>` : `<button class="box6" data-tip=".ics 或 PDF 课表">${mk('', G.file)}<b>导入文件</b></button>`) + no6(o, '导入文件')
const no6 = (o, t) => (o.no === t ? `<p class="err" role="alert">${o.say}</p>` : '')
const adding = (o = {}) => `<h5>添加</h5>${paste(o)}${box6(o)}<div class="list ways">${WAYS.map(([g, t, tip]) => (o.wait === t ? `<div class="row">${mk('', G[g])}<b>${o.say}</b>${ctl('取消', G.x)}</div>` : `<button class="row" data-tip="${tip}">${mk('', G[g])}<b>${t}</b></button>`) + no6(o, t)).join('')}</div>`
// A file held over the panel, the week or 设置: all of it takes the file. `laid` puts this on the last sheet of a picture.
const over6 = full => `<div class="over6${full ? ' full' : ''}" role="status">${mk('', G[full ? 'x' : 'file'])}<b>${full ? '最多 10 个，先移除不用的' : '松手，先看一眼再导入'}</b></div>`
const deskfile = (name, more = '') => `<div class="deskf" ${more}><i></i><span>${name}</span></div>`
const laid = (html, full) => html.replace(/<\/div>\s*$/, over6(full) + deskfile('考试安排.ics', 'style="left:58%;top:58%"') + '</div>')
// What a file holds, before it is taken in: the first three, and all of it in place. A line without a name is the heading of a group.
const line6 = ([t, w]) => (t ? `<div class="row">${w === '待办' ? mk('todo', G.check) : mk('school', hands(m(/\d\d:\d\d/.exec(w)[0])))}<b>${t}<small class="under">${w}</small></b></div>` : `<h6>${w}</h6>`)
const looked = (title, line, items, rest, again = '', open = false) => `<h5>${title}</h5><p>${line}</p><div class="list look${open ? ' all' : ''}"><div class="few">${items.filter(r => r[0]).slice(0, 3).map(line6).join('')}</div><div class="full" tabindex="0" role="group" aria-label="全部">${items.map(line6).join('')}</div></div><button class="rest6" data-more aria-expanded="${open}"><span>${rest}</span><span>收起</span>${chev}</button><div class="acts4">${again}<span></span>${ctl('取消', G.x)}<button class="main">导入</button></div>`
const cals = l => `<div class="cals">${l.map(([n, on, off]) => `<button class="cal5" aria-pressed="${!!on}" ${off ? 'disabled' : ''}>${n}</button>`).join('')}</div>`
const say5 = (text, btn = '', late = true) => `<div class="conm${late ? ' late' : ''}" role="status"><span>${text}</span>${btn}</div>`
const item = (src, g, name, t, o = {}) => `<div class="con${o.lit ? ' lit' : ''}${o.hov ? ' hov' : ''}" data-src="${name}"><div class="conh">${mk(o.off ? '' : src, G[g])}${o.ren ? `<input value="${name}" aria-label="来源名称">${save()}` : `<b class="ell${o.off ? ' dim' : ''}">${name}</b>${o.cals && !o.off ? `<button class="fold5" aria-expanded="${!o.fold}" aria-label="${o.fold ? '展开' : '收起'} ${name}" data-tip="${o.fold ? '展开' : '收起'}">${chev}</button>` : ''}<span class="t soft${o.late ? ' late' : ''}">${t}</span>${o.busy ? '' : `<span class="acts5">${g === 'file' ? act5('换成新文件', name, G.again) : ''}${act5('改名', name, G.pen)}${act5('移除', name, G.bin)}</span><button class="sw" role="switch" aria-checked="${!o.off}" aria-label="在周历上显示 ${name}" data-tip="${o.off ? '显示' : '不显示'}"><i></i></button>`}`}</div>${o.cals && !o.off && !o.fold ? cals(o.cals) : ''}${o.msg || ''}</div>`
const seg = (name, items, attr, on, tab, dot) => `<div class="seg" role="${tab ? 'tablist' : 'group'}" aria-label="${name}">${items.map(([v, t]) => `<button ${tab ? 'role="tab" ' : ''}data-${attr}="${v}" ${tab ? 'aria-selected' : 'aria-pressed'}="${v === on}"${v === dot ? ` data-dot aria-label="${t}，有日历没更新"` : ''}>${t}</button>`).join('')}</div>`
const slide6 = (name, key, v, off) => `<div class="srow${off ? ' gone' : ''}"><span>${name}</span><output>${v}%</output><span class="mid"><input type="range" min="0" max="100" step="2" value="${off ? 0 : v}" style="--v:${off ? 0 : v / 100}" data-key="${key}" aria-label="${name}" ${off ? 'disabled' : ''}></span></div>`
const sw6 = (name, key, on) => `<div class="srow"><span>${name}</span><button class="sw" role="switch" data-sw="${key}" aria-checked="${!!on}" aria-label="${name}"><i></i></button></div>`
const help6 = (title, text) => `<div class="help" role="status"><p><b>${title}</b><span>${text}</span></p><button class="pill" data-system>去打开</button></div>`
const moved = o => o.clear !== 50 || o.tone !== 50, modeNow = () => document.documentElement.dataset.mode || 'light'
// The sliders at work: `.tuned` in mocks.css turns the two numbers, 0 to 1, into the glass and the colours of the text on it.
const tuned = o => (moved(o) ? ` tuned" style="--clear:${o.clear / 100};--tone:${o.tone / 100}` : '')
const looks6 = o => `${sw6(o.mac ? '在菜单栏显示文字' : '在任务栏显示文字', 'words', o.words)}<div class="srow"><span>主题</span>${seg('主题', [['light', '浅色'], ['dark', '深色']], 'to', modeNow())}</div>${slide6('透明度', 'clear', o.clear, o.off)}${slide6('颜色浓淡', 'tone', o.tone, o.off || !o.clear)}${o.off ? (o.mac ? help6('Mac 关掉了透明效果', '在“系统设置 › 辅助功能 › 显示”里，关掉“减弱透明度”') : help6('Windows 关掉了透明效果', '在 Windows 的“设置 › 个性化 › 颜色”里，打开“透明效果”')) : `<div class="undo"><button class="pill" data-undo ${moved(o) ? '' : 'hidden'}>恢复默认</button></div>`}`
const NEWS = { ok: ['已经是最新', '检查更新'], ask: ['正在检查', ''], new: ['有新版本 0.4.0', '更新'], get: ['正在下载 40%', ''], fail: ['没连上，稍后再试', '重试'] }
// A shortcut: a press on it records the next keys. `rec`: which one is recorded; `held`: what is down so far; `said`: what is wrong with it.
const key6 = (name, key, keys, o) => { const on = o.rec === key; return `<div><div class="srow"><span>${name}</span><button class="keys${on ? ' on' : ''}" data-keys="${key}" aria-pressed="${on}" aria-label="${on ? '按下新的热键' : `${name}：${keys}，点一下重新录`}">${on ? o.held || '按下新的热键' : keys}</button></div>${o.said?.[key] ? `<p class="err" role="alert">${o.said[key]}</p>` : ''}</div>` }
const general6 = o => { const [say, btn] = NEWS[o.news || 'ok']; return `<div class="srow"><span>语言</span>${seg('语言', [['zh', '中文'], ['en', 'English']], 'lang', 'zh')}</div>` + key6('打开面板的热键', 'panel', 'Ctrl + Alt + F', o) + key6('打开周历的热键', 'week', 'Ctrl + Alt + D', o) + sw6('开机时启动', 'boot', o.boot && !o.blocked) + (o.blocked ? (o.mac ? help6('Mac 不让它开机启动', '在“系统设置 › 通用 › 登录项”里，打开 Dayweave') : help6('Windows 不让它开机启动', '在 Windows 的“设置 › 应用 › 启动”里，打开 Dayweave')) : '') + sw6('自动更新', 'auto', o.auto ?? true) + `<div class="srow"><span>版本 ${o.ver || '0.3.0'}</span><span class="news${o.news === 'fail' ? ' late' : ''}">${say}</span>${btn ? `<button class="${o.news === 'new' ? 'main' : 'pill'}" data-news>${btn}</button>` : ''}</div>` }
// The three pages lie on one another, so the sheet is as high as the highest and does not jump.
const PAGES6 = [['cal', '日历'], ['look', '外观'], ['more', '通用']]
const conn = (rows, add = adding(), note = '', o = {}) => {
  o = { tab: 'cal', clear: 50, tone: 50, ...o }
  const cal = rows ? `<div class="conns"><div class="conl${rows.length > 5 ? ' many" tabindex="0' : ''}">${note}${rows.join('')}</div><div class="conr">${add}</div></div>` : `<div class="${add.startsWith('<h5>添加') ? 'alone6' : 'look6'}">${add}</div>`
  return `<div class="week conn" role="dialog" aria-label="设置"><div class="whead"><h4>设置</h4><span class="end">${rows && o.tab === 'cal' && !o.files ? ctl(o.sync ? '正在同步' : '全部同步', G.again, o.sync ? 'data-busy' : '') : ''}${seg('设置的三页', PAGES6, 'page6', o.tab, true, o.dot && 'cal')}</span></div><div class="pages">${[['cal', cal], ['look', looks6(o)], ['more', general6(o)]].map(([k, html]) => `<div data-of="${k}" ${o.tab === k ? '' : 'data-off'}>${html}</div>`).join('')}</div></div>`
}
const GCAL = [['主日历', 1], ['社团活动', 1], ['课程提醒', 1], ['生日', 0], ['同学共享（只有忙闲）', 0, 1]], MLIST = [['任务', 1], ['作业', 1], ['购物', 0]]
const S = { school: (o, t = '3 分钟前') => item('school', 'cal', '学校课表', t, o), google: (o, t = '3 分钟前') => item('school', 'web', 'Google 日历', t, { cals: GCAL, ...o }), file: o => item('school', 'file', '考试安排.ics', '文件', o), todo: (o, t = '1 分钟前') => item('todo', 'check', 'Microsoft To Do', t, { cals: MLIST, ...o }) }
const main5 = t => `<button class="main">${t}</button>`, all5 = (o = {}) => [S.school(o.school), S.google(o.google), S.file(o.file), S.todo(o.todo)]
const EXAMS = [['高等数学期末', '1 月 11 日 09:00'], ['大学英语期末', '1 月 12 日 14:00'], ['数据结构与算法期末', '1 月 14 日 09:00']]
const EXAMS2 = [...EXAMS, ['计算机组成原理期末', '1 月 15 日 14:00'], ['概率论与数理统计期末', '1 月 18 日 09:00'], ['体育测试', '1 月 20 日 16:00'], ['打印准考证', '待办'], ['还图书馆的书', '待办']]
const exams = (open, name = '考试安排.ics') => looked(name, '<b>6</b> 项日程，<b>2</b> 条待办', EXAMS2, '还有 5 项', '', open)
// A long file: 78 events and 2 to-dos, by month.
const TERM2 = (() => { const n = ['社团例会', '英语角', '羽毛球训练', '志愿服务', '读书会', '学院讲座'], h = ['19:00', '09:30', '16:00', '14:00', '20:00', '10:00'], o = []; let mo = -1; for (let i = 0; i < 78; i++) { const d = new Date(2027, 1, 22 + Math.floor(i * 1.6)); if (d.getMonth() !== mo) { mo = d.getMonth(); o.push(['', `2027 年 ${mo + 1} 月`]) } o.push([n[i % 6], `${mo + 1} 月 ${d.getDate()} 日 ${h[i % 6]}`]) } return [...o, ['', '待办'], ['交社团总结', '待办'], ['还器材', '待办']] })()
const term2 = open => looked('下学期活动.ics', '<b>78</b> 项日程，<b>2</b> 条待办', TERM2, '还有 77 项', '', open)
const SOURCES = [
  ['还没有日历：只有添加', () => `<div class="pair">${first0(foot(false, { src: 1 }))}${conn(null)}</div>`],
  ['从面板旁边弹出来，先看到“日历”这一页', () => beside(conn(all5()), { src: 1 })],
  ['指着一个来源：右边变成改名和移除', () => conn(all5({ school: { hov: 1 } }))],
  ['刚登录 Google：要看哪些日历，直接点，不用保存', () => conn([S.school(), S.google({ lit: 1, cals: GCAL.map(([n, on, off]) => [n, n === '主日历', off]) }, '刚刚')])],
  ['正在添加', () => conn([item('', 'cal', '新的日历', '正在读取', { busy: 1 }), S.school(), S.todo()], adding({ val: 'xxxxxxxxxxxxxxxxxxxxxxxx', busy: 1 }))],
  ['等浏览器登录', () => conn([S.school(), S.todo()], adding({ wait: 'Google 日历', say: '请在浏览器里登录' }))],
  ['链接不对', () => conn([S.school()], adding({ val: 'xxxxxxxxxxxxxxxxxxxxxxxx', bad: '这是网页链接。请在 TickTick 里复制“订阅到其他日历”的链接' }))],
  ['登录过期、更新失败：原因和按钮就在那一行下面', () => conn([S.school(), S.google({ late: 1, cals: null, msg: say5('先显示昨天读到的安排', main5('重新登录')) }, '要重新登录'), S.todo({ late: 1, cals: null, msg: say5('服务器没有回应，先显示上次的内容', main5('重试')) }, '5 小时前')])],
  ['没有网络', () => conn([S.school({ late: 1 }, '2 小时前'), S.google({ late: 1 }, '2 小时前'), S.file(), S.todo({ late: 1 }, '2 小时前')], adding(), say5('没有网络，先显示上次的内容', ctl('重试', G.again)))],
  ['导入文件前看一眼', () => conn([S.school(), S.todo()], exams())],
  ['关掉显示的来源', () => conn(all5({ file: { off: 1 } }))]
]
const cls6 = [['高等数学', '周一', '1-16', '08:00', '09:35', 'A203'], ['概率论与数理统计', '周一', '1-16', '10:00', '11:35', 'B102'], ['数据结构与算法', '周一', '1-16', '14:00', '15:35', '机房 2'], ['大学英语', '周二', '1-16', '08:00', '09:35', 'C301'], ['计算机组成原理', '周二', '1-12', '10:00', '11:35', '305'], ['体育', '周二', '1-16双', '16:00', '', '体育馆'], ['计算机组成原理实验', '周四', '5-16', '14:00', '17:35', '机房 4']]
const cell = (v, n, bad) => `<input class="${bad === true ? 'bad' : ''}" value="${v}" aria-label="${n}" placeholder="${bad === true ? '补上' : bad ? n : ''}">`
const paper = `<div class="paper"><b>2026 – 2027 学年第一学期课表</b><div class="pg">${['', '一', '二', '三', '四', '五'].map(t => `<i>${t}</i>`).join('')}${[0, 1, 2, 3].map(r => `<i>${2 * r + 1}-${2 * r + 2}</i>` + [0, 1, 2, 3, 4].map(c => { const t = [['高等数学', '大学英语', '高等数学', '大学英语', '高等数学'], ['概率论', '计组', '数据结构', '计组', '概率论'], ['数据结构', '', '习题课', '计组实验', ''], ['', '体育', '', '', '']][r][c]; return `<i class="${t ? 'f' : ''}">${t}</i>` }).join('')).join('')}</div></div>`
const pdf = ({ rows = [], note = '', late, first = '2026-09-07', ok = false, why = '还有 1 处没填', tail = '', blank = false }) => `<div class="week pdf"><div class="whead"><h4>核对课表</h4><span class="end">${field('第 1 周的周一', first, { w: 128, ph: '看校历', bad: !first && !blank })}${ctl('取消', G.x)}<button class="main" ${ok ? '' : `disabled data-tip="${why}"`}>看学期安排</button></span></div>
  <div class="pdfs"><div>${paper}<div class="pgs">${ctl('上一页', G.l)}<span>1 / 2</span>${ctl('下一页', G.r)}</div></div>
  <div>${note ? `<p class="pnote${late ? ' late' : ''}" role="status">${note}</p>` : ''}${rows.length ? `<div class="grid6"><small>课程</small><small>星期</small><small>周次</small><small>开始</small><small>结束</small><small>教室</small>${rows.map(r => r.map((v, i) => cell(v, ['课程', '星期', '周次', '开始', '结束', '教室'][i], v ? false : blank ? 1 : true)).join('')).join('')}</div>` : ''}${tail}</div></div></div>`
const addClass = `<button class="row add">${mk('', G.plus)}<b>加一节课</b></button>`
const full6 = cls6.map(r => r.map((v, i) => (i === 4 && !v ? '17:00' : v)))
// The whole term, by week.
const LESSONS = (() => { const o = []; for (let w = 1; w <= 16; w++) { const mon = new Date(2026, 8, 7 + (w - 1) * 7); o.push(['', `第 ${w} 周，${mon.getMonth() + 1} 月 ${mon.getDate()} 日起`]); for (const [n, d, ws, s] of full6) { const [a, b] = ws.replace('双', '').split('-').map(Number); if (w < a || w > b || (ws.endsWith('双') && w % 2)) continue; const x = later(mon, DAYS.indexOf(d[1])); o.push([n, `${x.getMonth() + 1} 月 ${x.getDate()} 日 ${s}`]) } } return o })()
const lessons = open => looked('2026 秋季课表', '<b>16</b> 周，<b>96</b> 节课，<b>1</b> 条待办', [...LESSONS, ['', '待办'], ['形势与政策', '待办']], '还有 93 节', '<button class="pill">回去改</button>', open)
const untimed = `<div class="unt"><p>没有固定时间的课，可以当待办导入</p>${[['形势与政策', true], ['劳动教育', false]].map(([n, on]) => pick(n, on)).join('')}</div>`
const PDFS = [
  ['核对，有一处没认出来', () => pdf({ rows: cls6, tail: addClass })],
  ['正在认课表', () => pdf({ blank: true, note: '正在读第 1 页，共 2 页', first: '', why: '正在读' })],
  ['认不出来，自己填', () => pdf({ blank: true, rows: [['', '', '', '', '', '']], note: '这份课表认不出来，对着左边填就行', late: 1, first: '', why: '先填一节课', tail: addClass })],
  ['还没填第一周，另外有不固定时间的课', () => pdf({ rows: full6, first: '', why: '先填第 1 周的周一', tail: addClass + untimed })],
  ['点了“回去改”：刚才补的 17:00 和改过的都还在', () => pdf({ rows: full6, ok: true, tail: addClass })]
]

// ---- a right click on the icon or on the text: the system's own menu, as every app has ----
const OSMENU = '<button role="menuitem" data-go="quit">退出</button>'

// ---- the icon by the clock, and a made-up taskbar around it ----
const tico = ({ p = null, bad = false, idle = false } = {}) => `<svg class="tico" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.6" opacity="${p == null ? 1 : 0.38}"/>${p == null ? '' : `<circle cx="8" cy="8" r="6.6" pathLength="100" stroke-dasharray="${p} 100" transform="rotate(-90 8 8)"/>`}${idle ? '' : '<path d="M8 4.7V8l2.3 1.5"/>'}${bad ? '<circle class="cut" cx="12.7" cy="12.7" r="4"/><circle class="red" cx="12.7" cy="12.7" r="2.7"/>' : ''}</svg>`
const SYS = ['<path d="M4 10l4-4 4 4"/>', '<path d="M2.6 6.6a8 8 0 0 1 10.8 0M4.6 8.9a5 5 0 0 1 6.8 0M8 11.8h.01"/>', '<path d="M3 6.6h2.2L8 4.2v7.6L5.2 9.4H3zM10.4 6.2a2.6 2.6 0 0 1 0 3.6"/>', '<rect x="6.2" y="2.6" width="3.6" height="6.4" rx="1.8"/><path d="M4.2 7.6a3.8 3.8 0 0 0 7.6 0M8 11.4v2"/>'].map(p => `<svg viewBox="0 0 16 16" aria-hidden="true">${p}</svg>`)
const sys = (o = {}) => `<span class="sys"><u>${SYS[0]}</u><button class="ti${o.on ? ' on' : ''}" ${o.live ? 'id="ti"' : 'tabindex="-1"'} aria-label="Dayweave${o.bad ? '，有日历没更新' : ''}">${tico(o)}</button><u>拼</u><u>${SYS[3]}</u><u>${SYS[1]}</u><u>${SYS[2]}</u><time>${o.time || '10:42'}<br>12/23</time></span>`
// o.apps: how many app icons; o.left: icons on the left; o.sky: the weather button; o.text: what is going on; o.skin: another taskbar colour
const taskbar = (o = {}) => `<div class="taskbar${o.left ? ' left' : ''}${o.sky ? ' sky' : ''}${o.many ? ' many' : ''} ${o.skin || ''}">${o.sky ? '<s>12°<br>多云</s>' : ''}${'<i></i>'.repeat(o.apps || 5)}${o.text ? tbt(o.text, `tabindex="-1" ${o.room ? `style="max-width:${o.room}px"` : ''}`) : ''}${sys(o)}</div>`
const short = o => `<div class="taskbar one">${o.idle ? '' : tbt(o)}<span class="ti">${tico(o)}</span></div>`
const strip = o => `<div class="iconst"><span class="big">${tico(o)}</span><div class="taskbar">${sys(o)}</div>${o.say ? `<span class="ostip">${o.say}</span>` : ''}</div>`
const TRAYS = [
  ['平时：一只小表', () => strip({})], ['正在进行：外圈是过去了多少', () => strip({ p: 44 })], ['更新有问题：多一个红点', () => strip({ p: 44, bad: 1 })], ['没有安排：只剩一个圈', () => strip({ idle: 1 })], ['鼠标停在图标上：Windows 自己的提示', () => strip({ p: 44, on: 1, say: '数据结构与算法，到 11:35' })]
]
const row1 = (id, name, o) => `<h3 id="${id}"><b>${id}</b> ${name}</h3><div class="stage"><div class="desk short">${taskbar({ p: 44, ...o })}</div></div>`
const SPOTS = [
  ['图标在中间：文字固定在最左边', { text: NOW }], ['左边有天气：文字排在天气右边', { text: NOW, sky: 1 }], ['图标靠左：文字排在最后一个图标右边', { text: NOW, left: 1, apps: 8 }], ['开了很多应用：文字变短，不压图标', { text: { title: '概率论与数理统计习题课', t: '到 15:35' }, apps: 22, many: 1, room: 136 }], ['实在放不下：只留小图标', { apps: 26, many: 1 }],
  ['深色任务栏：字变浅', { text: TWO, skin: 'tdark' }], ['浅色任务栏：字变深', { text: TWO, skin: 'tlight' }], ['任务栏用了自己的颜色', { text: TWO, skin: 'tblue' }]
]

// ---- S-06 Mac: the same panel, week and form; only the bar they come out of is another ----
const macText = o => (o.both ? `<b class="ell">${o.both[0][0]}</b><em>到 ${o.both[0][1]}，还有 ${o.both.length - 1} 项</em>` : `<b class="ell">${o.title}</b>${o.t ? `<em>${o.t}</em>` : ''}`)
const macItem = (o = {}) => `<button class="macitem${o.on ? ' on' : ''}" tabindex="-1" aria-label="Dayweave${o.bad ? '，有日历没更新' : ''}">${tico(o)}${o.text ? macText(o.text) : ''}</button>`
const bar6 = item => `<div class="macbar"><b>Finder</b><span>文件</span><span>编辑</span><i></i>${item}<u>拼</u><u>${SYS[2]}</u><u>${SYS[1]}</u><time>周三 10:42</time></div>`
const scene6 = (id, name, inner, o = {}) => `<h3 id="${id}"><b>${id}</b> ${name}</h3><div class="stage"><div class="desk scene" style="height:${o.h || 560}px"><div class="dw d4 mbar">${bar6(macItem({ p: 44, on: 1, ...o }))}</div><div class="dw d4 drop6 ${o.at || ''}">${inner}</div></div></div>`
const rows6 = (id, name, l) => `<h3 id="${id}"><b>${id}</b> ${name}</h3><div class="stage"><div class="dw d4 bars6">${l.map(o => bar6(macItem(o))).join('')}</div></div>`
const DIFF6 = [
  ['平时在哪', '任务栏右下角的小图标', '右上角菜单栏里的小图标'],
  ['从哪边出来', '从图标往上长，收起时往下缩回去', '从图标往下长，收起时往上缩回去'],
  ['面板的位置', '右下角，离屏幕边和任务栏 14', '图标正下方，离菜单栏 8。打开文字后图标往左移，面板不动'],
  ['周历、设置', '在面板旁边，下边对齐', '在面板旁边，上边对齐'],
  ['打开“在任务栏显示文字”', '写在任务栏左边，两行；点它，面板在左边打开', '开关叫“在菜单栏显示文字”。写在图标右边，一行，最宽 240；点它和点图标一样'],
  ['系统关掉了透明效果', '在“设置 › 个性化 › 颜色”里打开“透明效果”', '在“系统设置 › 辅助功能 › 显示”里关掉“减弱透明度”'],
  ['系统不让开机启动', '在“设置 › 应用 › 启动”里打开 Dayweave', '在“系统设置 › 通用 › 登录项”里打开 Dayweave'],
  ['右键', '鼠标右键，菜单里只有“退出”', '两个手指点一下，或按住 Control 点，菜单一样'],
  ['打开或收起面板', 'Ctrl+Alt+F', 'Command+Option+F'],
  ['打开或关上周历', 'Ctrl+Alt+D', 'Command+Option+D'],
  ['移动面板', 'Ctrl+方向键', 'Command+方向键'],
  ['更早、更晚', 'Page Up、Page Down', 'Fn+↑、Fn+↓'],
  ['改来源的名称', 'F2', 'Fn+F2']
]
