// The made-up calendars and tasks of src/renderer/src/made-up.ts with English names, for the English page.
const NAMES: Record<string, string> = {
  高等数学: 'Calculus',
  概率论与数理统计: 'Statistics',
  数据结构与算法: 'Data Structures',
  大学英语: 'Academic Writing',
  计算机组成原理: 'Computer Systems',
  体育: 'Sports',
  概率论与数理统计习题课: 'Statistics Tutorial',
  计算机组成原理实验: 'Computer Systems Lab',
  '电影：放映会': 'Film night',
  图书馆闭馆: 'Library closed',
  交实验报告: 'Lab report due',
  选课截止: 'Course choice ends',
  学校课表: 'Timetable',
  课程日历: 'Course calendar',
  '教学楼 A203': 'Main Building A203',
  '教学楼 B102': 'Main Building B102',
  '教学楼 C301': 'Main Building C301',
  '信息楼 305': 'IT Building 305',
  '机房 2': 'Computer Room 2',
  '机房 4': 'Computer Room 4',
  体育馆: 'Sports Hall',
  礼堂: 'Great Hall',
  '第 8 周起在机房 4 上课。\n带上实验报告和学生证，迟到 15 分钟不能进机房。':
    'In Computer Room 4 from week 8 on.\nBring your report and student card.',
  '纸质版交给助教，封面写学号。电子版同时传到课程网站。':
    'Hand the paper copy to the assistant, your student number on the cover. Upload the file to the course site too.',
  吉他社排练: 'Guitar club',
  小组讨论: 'Group meeting',
  还书: 'Return books',
  英语角: 'Language café',
  主日历: 'Main calendar',
  社团活动: 'Clubs',
  生日: 'Birthdays',
  同学共享: 'Shared by a friend',
  任务: 'Tasks',
  购物: 'Shopping',
  交概率论作业: 'Hand in statistics homework',
  '数据结构实验报告三：平衡二叉树的插入与删除': 'Data structures lab report 3: balanced trees',
  准备下周的小组讨论: 'Prepare the next group meeting',
  整理课程笔记: 'Tidy up lecture notes',
  打印准考证: 'Print the exam card',
  还图书馆的书: 'Return the library books'
}
const named = <T>(value: T): T => {
  if (typeof value === 'string') return (NAMES[value] ?? value) as T
  if (Array.isArray(value)) return value.map(named) as T
  if (value && typeof value === 'object')
    return Object.fromEntries(Object.entries(value).map(([key, part]) => [key, named(part)])) as T
  return value
}

const ENTRIES = 'dayweave.entries.v1'
/** The same sources, whatever they answer named in English; the events of one's own too. */
export function inEnglish<T extends object>(sources: T): T {
  localStorage.setItem(ENTRIES, JSON.stringify(named(JSON.parse(localStorage.getItem(ENTRIES) ?? '[]'))))
  return Object.fromEntries(
    Object.entries(sources).map(([key, ask]) => [
      key,
      (...args: unknown[]) => {
        const answer = ask(...args)
        return answer instanceof Promise ? answer.then(named) : answer
      }
    ])
  ) as T
}
