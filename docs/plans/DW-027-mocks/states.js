// ---- States added after checking the mocks against every behaviour in the code. Numbers never change; new ones go last. ----
TEXTS.push(
  ['不再使用', null], ['只剩过期的待办', { title: '交概率论作业', t: '昨天' }], ['没有日期的待办', { title: '整理课程笔记' }], ['不再使用', null],
  ['鼠标移上去：和任务栏的图标一样亮一点', { ...NOW, cls: 'hov' }], ['键盘选中', { ...NOW, cls: 'foc' }], ['按下去', { ...NOW, cls: 'act' }], ['不再使用', null]
)
BACKS.push(
  ['指着一条待办：右边变成“排时间”', () => base(list(TODO.map((t, i) => job(t, i === 2))))],
  ['做完一条：它收进“已完成”', () => base(rest() + list([...TODO.slice(0, 4).map(t => job(t)), doneRow(1)]))],
  ['没存上：待办还在，圈变成“再试一次”', () => base(rest() + list(TODO.map((t, i) => job(t, i === 1 && 'bad'))))],
  ['第一次读取', () => back(lead('', G.cal, null, '正在读取'), foot(false))],
  ['不再使用', null],
  ['明天才有课', () => back(lead('school', hands(480), null, '大学英语'), where('明天 <b>08:00</b> 起<br>教学楼 C301'), list(TODO.slice(3).map(t => job(t))), foot())],
  ['三件事同时进行', () => back(nowIs(ev('小组讨论'), 912), nowIs(GUITAR, 912), nowIs(ev('概率论与数理统计习题课'), 912), list([row(ev('复习概率论第六章'), 912)]), foot())],
  ['待办带钟点', () => back(lead('todo', G.todo, null, '交概率论作业'), where('今天 <b>23:59</b>', ctl('完成', G.check)), list([job(['给社团发排练通知', '今天 18:00']), job(['办理寒假留校登记', '1 月 8 日'])]), foot())],
  ['屏幕矮：上面不动，列表滚动', () => back(nowIs(D, 642), `<div class="scroll low">${rest()}${list(LONG.map(t => job(t)))}</div>`, foot())],
  ['不再使用', null],
  ['点一项日程：在原处展开时间和地点', () => base(rest({ open: 0 }) + list(TODO.slice(0, 3).map(t => job(t))))],
  ['没有安排，也没有待办', () => back(none, foot(false))],
  ['鼠标移到面板最上面：右上角浮出收起', () => base(rest() + list(TODO.slice(0, 3).map(t => job(t)))).replace('class="panel"', 'class="panel near"')],
  ['按了 +15，没有撞上下一项：原来的结束处留一道线', () => back(nowIs(D, 642, 710), rest(), list(TODO.slice(0, 3).map(t => job(t))), foot())]
)
const at2 = (at, d, s, body, dx = 40, dy = 20) => { const p = at(d, s); return `<div class="pop menu" role="menu" style="left:${p.x + dx}px;top:${p.y + dy}px">${body}</div>` }
const mi = (g, t) => `<button class="row" role="menuitem">${mk('', G[g])}<b>${t}</b></button>`
const ghost = (at, d, s, h, src, text, c = '') => { const p = at(d, s); return `<div class="ev ${src} new ${c}" style="left:${p.x + 3}px;top:${p.y}px;width:${p.cw - 6}px;height:${h}px"><b>${text}</b></div>` }
const EARLY = WEEK.map((d, i) => (i === 3 ? [{ ...E('6:30', '7:15', '吉他社排练', ''), title: '晨跑' }, ...d] : i === 4 ? [...d, { ...E('22:10', '24:00', '小组讨论', ''), title: '看电影' }] : i === 5 ? [{ ...E('0:00', '0:30', '小组讨论', ''), title: '看电影' }, ...d] : d))
OWN.add('晨跑').add('看球赛')
// The new item stands in the week already, faint and with an edge, beside what is there.
const planned = (i, a, b, title) => WEEK.map((d, k) => (k === i ? [...d, { ...E(a, b, title, ''), src: 'own' }].sort((x, y) => x.s - y.s) : d)), PLAN = '英语演讲稿第二版'
const dated = (v, o = {}) => week({ data: planned(3, '15:00', '16:00', PLAN), faint: PLAN, ...o, extra: at => box(at, 3, 780, 244, 470, edit(PLAN, on6(12, 24, 24, v), '15:00', '16:00', 1), 'form', '给待办排时间') })
const DINNER = AD('a7', '回家吃饭', 4, 4, 'own'), heldAt = (at, d, top, name = '回家吃饭', src = 'own') => `<div class="held" style="left:${at(d, 480).x + 46}px;top:${top}px">${mk(src, G.cal)}<b>${name}</b></div>`
const homeward = (n, open) => { const all = [...ALLDAY[1].slice(0, 3), { ...AD('new', '回家', 4, n, 'own') }]; return week({ all, extra: at => box(at, 4, 480, 244, 440, edit('回家', on6(12, 25, 21 + n, { open }), '', '', 1, '', false, { on: 1 }), 'form', '新建日程') }) }
const NIGHT = WEEK.map((d, i) => (i === 3 ? [{ ...E('2:00', '3:00', '小组讨论', ''), title: '看球赛', lit: 1 }, ...d] : d))
const busy = WEEK.map(d => d.map(e => (OWN.has(e.title) ? e : { ...e, title: '忙碌', place: '' })))
WEEKS.push(
  ['有更早或更晚的日程', () => week({ data: EARLY, peek: [[3, 'up', '06:30', '晨跑|06:30 – 07:15'], [4, 'down', '22:10', '看电影|22:10 – 次日 00:30'], [5, 'up', '00:00', '看电影|22:10 – 次日 00:30']] })],
  ['点左上角向上的箭头：0 点到 14 点这一页，左下角有箭头回来', () => week({ data: EARLY, a: 0, ...peeksOf(EARLY, 0) })],
  ['拖一段空白来新建', () => week({ extra: at => ghost(at, 4, 960, 70, 'own', '16:00 – 18:00', 'drop') })],
  ['拖动自己加的日程', () => week({ faint: '英语角', extra: at => ghost(at, 5, 840, 70, 'own', '14:00 – 16:00', 'drop') })],
  ['拖下边改结束时间', () => week({ gone: '英语角', extra: at => { const p = at(5, 570); return `<div class="ev own new drop" style="left:${p.x + 3}px;top:${p.y}px;width:${p.cw - 6}px;height:106px"><b>09:30 – 12:30</b><u class="grab"></u></div>` } })],
  ['右键点空白处', () => week({ extra: at => at2(at, 1, 750, mi('plus', '在 12:30 新建')) })],
  ['不再使用', null],
  ['有简介的日程', () => week({ gone: '计算机组成原理实验', extra: at => box(at, 3, 840, 250, 200, info(ev3, `<div class="desc" tabindex="0">本次做多周期 CPU 的数据通路。上课前请先看完实验指导书第三章，把上次的波形图带来；两人一组，自带电脑的同学提前装好仿真软件。迟到十五分钟以上算缺勤，补做安排在第十八周周五下午。</div>`), 'brief', '计算机组成原理实验') })],
  ['全天日程在日期下面一行。点一下：标题、日期、它的日历，和“排时间”', () => { const w = { ...other, all: ALLDAY[0], gone: '#4' }; return week({ ...w, extra: at => allPop(at, w, 4) }) }],
  ['一天有几项全天日程：合成一条，点开是标题，再点一项，它的全部细节在旁边弹出，再点一下收起', () => { const w = { all: ALLDAY[1], gone: '#3' }; return week({ ...w, extra: at => allPop(at, w, 3, 'a2') }) }],
  ['用键盘给待办排时间：表单在选中的那天旁边，周历上先占好位置', () => week({ data: planned(3, '15:00', '16:00', PLAN), faint: PLAN, extra: at => box(at, 3, 660, 244, 262, edit(PLAN, on6(12, 24), '15:00', '16:00', 1), '', '给待办排时间') })],
  ['不再使用', null],
  ['名称是空的', () => week({ extra: at => ghost(at, 4, 960, 34, 'own', '', 'faint') + box(at, 4, 840, 244, 286, edit('', on6(12, 25), '16:00', '17:00', 1, '写个名称'), '', '新建日程') })],
  ['日历只给忙或闲', () => week({ data: busy })],
  ['不再使用', null],
  ['最高时：多出来的高度给格子', () => week({ H: 640 })],
  ['在面板里点“新建日程”：周历弹出来，直接填', () => beside(week({ extra: at => ghost(at, 2, 660, 34, 'own', '', 'faint') + box(at, 2, 660, 244, 262, edit('', on6(12, 23), '11:00', '12:00', 1), '', '新建日程') }))],
  ['点了删除：变成红色，再点一次才删', () => week({ gone: '英语角', extra: at => box(at, 5, 570, 244, 262, edit('英语角', on6(12, 26), '09:30', '11:30', 0, '', true), '', '改日程') })],
  ['存了凌晨 2 点的日程：周历自己翻到那一页，亮一下', () => week({ data: NIGHT, a: 0, ...peeksOf(NIGHT, 0) })],
  ['下次打开还是从 8 点开始，那一天上面写着 ↑ 02:00，点一下就过去', () => week({ data: NIGHT.map(d => d.map(e => ({ ...e, lit: 0 }))), ...peeksOf(NIGHT) })],
  ['点左下角向下的箭头：10 点到 24 点这一页', () => week({ data: EARLY, a: 600, ...peeksOf(EARLY, 600) })],
  ['新建时打开“全天”：点头一天，再点最后一天', () => homeward(6, true)],
  ['存好了：自己加的全天日程是绿色，和课表来的分得开', () => week({ all: [...ALLDAY[1].slice(0, 3), { ...AD('a6', '回家', 4, 6, 'own'), lit: 1 }] })],
  ['很短的日程：横着拖到别的一天就是搬走，竖着拉下边就是改时长', () => week({ faint: '还书', extra: at => ghost(at, 4, 780, 34, 'own', '13:00 – 14:00', 'drop') })],
  ['点开日期：一整个月。圈着的是今天，实心的是选中', () => dated({ open: true })],
  ['点“2026 年 12 月”：上下滑动选年和月', () => dated({ open: true, view: 'months' })],
  ['全天，只选一天：点一下就够，直接保存', () => homeward(4, true)],
  ['窗口矮时点开日期：别的几行先让开，选好就回来', () => week({ W: 520, H: 336, small: 1, data: planned(3, '15:00', '16:00', PLAN), faint: PLAN, extra: at => { const p = at(3, 780); return `<div class="pop form low" role="dialog" aria-label="给待办排时间" style="left:${Math.max(8, p.x - 248)}px;top:62px;width:244px">${edit(PLAN, on6(12, 24, 24, { open: true }), '15:00', '16:00', 1)}</div>` } })],
  ['拖自己加的全天日程：到哪天，那天就先显示放下后的样子', () => week({ all: [...ALLDAY[1], { ...DINNER, d: 1, n: 1, lit: 1 }], extra: at => heldAt(at, 1, 118) })],
  ['拖到下面的格子里：就有了时间，默认 1 小时', () => week({ all: [...ALLDAY[1], DINNER], faint: '回家吃饭', extra: at => ghost(at, 1, 840, 470 / 14 - 2, 'own', '14:00 – 15:00', 'drop') + heldAt(at, 1, at(1, 840).y + 24) })],
  ['把有时间的日程往上拖：就成了那天的全天日程', () => week({ data: WEEK.map(d => d.map(e => (e.title === '英语角' ? { ...e, id: 'up' } : e))), faint: 'up', all: [...ALLDAY[1], { ...AD('a8', '英语角', 1, 1, 'own'), lit: 1 }] })],
  ['日历里来的全天日程拖到格子里：成了自己的日程，原来那条不再显示', () => week({ all: ALLDAY[1], faint: '校运会', extra: at => ghost(at, 1, 840, 470 / 14 - 2, 'own', '14:00 – 15:00', 'drop') + heldAt(at, 1, at(1, 840).y + 24, '校运会', 'school') })]
)
const MANY = [...all5(), ...[['cal', '社团日历'], ['cal', '图书馆讲座'], ['web', 'Google 日历 2'], ['file', '校历.ics'], ['cal', '实习安排'], ['file', '校队训练.ics']].map(([g, n]) => item('school', g, n, g === 'file' ? '文件' : '8 分钟前'))]
const page6 = o => conn(all5(), adding(), '', o)
// The panel beside it changes with the sliders.
const look6 = o => { const v = { tab: 'look', clear: 50, tone: 50, ...o }; return `<div class="d4${tuned(v)}">${beside(page6(v), { src: 1 })}</div>` }
SOURCES.push(
  ['不再使用', null],
  ['改名：在原处改', () => conn(all5({ school: { ren: 1 } }))],
  ['移除前再问一次', () => conn(all5({ file: { msg: say5('里面的 6 项日程也会从周历上消失', '<button class="pill">留着</button><button class="main danger">移除</button>', false) } }))],
  ['刚加好：亮一下', () => conn([item('school', 'cal', '教务日历', '刚刚', { lit: 1 }), S.school(), S.todo()])],
  ['不再使用', null],
  ['选得太多', () => conn([S.school(), S.google({ cals: [...GCAL.slice(0, 4), ...Array.from({ length: 18 }, (_, i) => ['班级日历 ' + (i + 1), i < 17])], msg: say5('最多选 20 个，先去掉一个') })])],
  ['清单没读出来', () => conn([S.school(), S.google({ late: 1, cals: null, msg: say5('没读到日历列表', ctl('重试', G.again)) }, '没读到')])],
  ['这个版本连不了', () => conn([S.school()], adding({ no: 'Google 日历', say: '这个版本连不了 Google，请更新应用，或粘贴日历链接' }))],
  ['已经有 10 个来源：一列自己滚动，不能再加', () => conn(MANY, '<h5>添加</h5><p>最多 10 个，先移除不用的</p>')],
  ['来源里有认不了的内容', () => conn([S.school({ msg: say5('有 2 项重复日程认不了，没有显示', '', false) }), S.todo()])],
  ['正在读文件', () => conn([S.school()], adding({ wait: '导入文件', say: '正在读取' }))],
  ['文件用不了', () => conn([S.school()], adding({ no: '导入文件', say: '这不是日历文件。请选 .ics 或 PDF 课表' }))],
  ['换成新文件', () => conn(all5({ file: { msg: say5('新文件有 8 项日程，原来有 6 项', ctl('取消', G.x) + main5('换掉'), false) } }))],
  ['课表生成好了，导入前看一眼', () => conn([S.school(), S.todo()], lessons())],
  ['日历只给忙或闲：原因写在这里', () => conn([S.school({ msg: say5('这个链接不带课程名称。请在学校日历里改成共享“全部详情”，再复制一次', '', false) }), S.todo()])],
  ['日历超过 5 个：左边一列自己滚动，旁边有拉条', () => conn(MANY.slice(0, 8))],
  ['停在别的页时有日历坏了：“日历”旁边多一个红点', () => conn([S.school(), S.google({ late: 1, cals: null, msg: say5('先显示昨天读到的安排', main5('重新登录')) }, '要重新登录'), S.file(), S.todo()], adding(), '', { tab: 'look', dot: true })],
  ['外观：滑块下面的小竖线是默认位置', () => beside(page6({ tab: 'look' }), { src: 1 })],
  ['两个滑块都拖到头。改过以后才出现“恢复默认”', () => look6({ clear: 100, tone: 100 })],
  ['透明度拖到 0：完全不透明，“颜色浓淡”用不上，变灰', () => look6({ clear: 0 })],
  ['Windows 关掉了透明效果：写明在哪里打开，按一下直接到那一页', () => look6({ clear: 0, off: true })],
  ['通用：语言、两个热键、开机时启动、自动更新、版本', () => beside(page6({ tab: 'more' }), { src: 1 })],
  ['有新版本', () => page6({ tab: 'more', boot: true, news: 'new' })],
  ['正在下载新版本', () => page6({ tab: 'more', boot: true, news: 'get' })],
  ['Windows 不让它开机启动；检查更新没连上', () => page6({ tab: 'more', boot: true, blocked: true, news: 'fail' })],
  ['点“还有 5 项”：在原处展开全部，同一个按钮收起', () => conn([S.school(), S.todo()], exams(true))],
  ['有 80 项：窗口不变高，列表在里面滚动，按月分组，“导入”一直在下面', () => conn([S.school(), S.todo()], term2(true))],
  ['第一个日历就从文件来：看一眼，占整页', () => conn(null, exams())],
  ['占整页时展开整学期：按周分组，滚动，“导入”不用滚到底', () => conn(null, lessons(true))],
  ['把文件拖到设置上：哪一页都行，整块都能接', () => laid(conn([S.school(), S.todo()]))],
  ['把文件拖到面板上：松手后设置自己打开，接着就是 S-04.10', () => laid(BACKS[0][1]())],
  ['已经有 10 个来源：不接，松手什么也不会发生', () => laid(conn(MANY, '<h5>添加</h5><p>最多 10 个，先移除不用的</p>'), true)],
  ['按了“全部同步”：按钮转着，读完的来源先写“刚刚”', () => conn([S.school({}, '刚刚'), S.google({}, '正在读取'), S.file(), S.todo({}, '正在读取')], adding(), '', { sync: true })],
  ['点名称旁边的箭头：这个账号的日历收起来，下次打开还是收着', () => conn(all5({ google: { fold: 1 } }))],
  ['点了热键：按什么就录什么，这里正按住 Ctrl 和 Alt。Esc 或点别处就不改', () => page6({ tab: 'more', rec: 'panel', held: 'Ctrl + Alt' })],
  ['热键没录成：写明为什么；开着的时候被别的程序占了，也写在这里', () => page6({ tab: 'more', said: { panel: '另一个热键已经用了它，换一个', week: 'Ctrl + Alt + D 被别的程序占着，现在按了没用' } })]
)
// Every message the app can show when adding or reading a source, in the words of the new design.
const WORDS = [
  ['链接不完整', '链接不完整，请复制从 https:// 开始的整段'], ['有空格或换行', '链接里有空格，请只粘贴一个链接'], ['HTTP 链接', '只支持 https 链接，也可以下载文件再导入'], ['带账号密码', '链接里带着密码，请换一个不带密码的'], ['普通网页', '这是网页，不是日历链接'],
  ['链接失效', '链接已经失效，请重新复制'], ['没有权限', '没有权限读取，请检查账号'], ['服务器出错', '服务器没有回应，先显示上次的内容'], ['没有网络', '没有网络，先显示上次的内容'], ['登录过期', '要重新登录'],
  ['请求太频繁', '读得太频繁，过一会儿再试'], ['学校限制', '学校没有开放，需要管理员允许'], ['文件太大', '文件太大：日历 8 MB、PDF 20 MB 以内'], ['PDF 打不开', 'PDF 打不开，可能加了密码或超过 30 页'], ['拖进来好几个', '一次放一个文件'], ['已经导入过', '这份文件已经导入过'], ['没存上', '没存上，请再试一次']
]
