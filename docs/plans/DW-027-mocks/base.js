// Made-up data and marks.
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
const svg = p => `<svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`
function lanes(day) { let end = 0, group = []; const out = day.map(e => ({ ...e })); const close = () => group.forEach(g => (g.n = Math.max(...group.map(x => x.k)) + 1)); for (const e of out) { if (e.s >= end) { close(); group = []; end = 0 } e.k = 0; while (group.some(g => g.k === e.k && g.e > e.s)) e.k++; group.push(e); end = Math.max(end, e.e) } close(); return out }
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
