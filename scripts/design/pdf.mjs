// A made-up timetable as a PDF, laid out the way the recogniser knows (src/shared/pdf-timetable.ts).
// As high for its width as the page the mocks draw.
const PAGE = { width: 842, height: 741 }
const DAYS = '一二三四五六日'

/** Text at places, `y` from the top. The font is one every PDF reader brings along. */
function pdfOf(pages) {
  const hex = text =>
    [...Buffer.from(text, 'utf16le').swap16()].map(byte => byte.toString(16).padStart(2, '0')).join('')
  const objects = ['<< /Type /Catalog /Pages 2 0 R >>', '']
  const add = body => objects.push(body)
  add('<< /Type /Font /Subtype /Type0 /BaseFont /STSong-Light /Encoding /UniGB-UCS2-H /DescendantFonts [4 0 R] >>')
  add(
    '<< /Type /Font /Subtype /CIDFontType0 /BaseFont /STSong-Light /CIDSystemInfo << /Registry (Adobe) /Ordering (GB1) /Supplement 4 >> /DW 1000 /FontDescriptor 5 0 R >>'
  )
  add(
    '<< /Type /FontDescriptor /FontName /STSong-Light /Flags 6 /FontBBox [0 -200 1000 900] /ItalicAngle 0 /Ascent 800 /Descent -200 /CapHeight 700 /StemV 80 >>'
  )
  const kids = pages.map(items => {
    const stream = items
      .map(([text, x, y, size]) => `BT /F1 ${size} Tf ${x} ${PAGE.height - y} Td <${hex(text)}> Tj ET`)
      .join('\n')
    add(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`)
    add(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE.width} ${PAGE.height}] /Resources << /Font << /F1 3 0 R >> >> /Contents ${objects.length} 0 R >>`
    )
    return objects.length + ' 0 R'
  })
  objects[1] = `<< /Type /Pages /Kids [${kids.join(' ')}] /Count ${kids.length} >>`
  let text = '%PDF-1.4\n'
  const offsets = objects.map((body, index) => {
    const at = text.length
    text += `${index + 1} 0 obj\n${body}\nendobj\n`
    return at
  })
  const end = text.length
  text += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`
  text += offsets.map(offset => String(offset).padStart(10, '0') + ' 00000 n \n').join('')
  text += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${end}\n%%EOF`
  return Buffer.from(text, 'latin1').toString('base64')
}

/** `rows`: the mock's six cells for each class. `untimed`: names of classes without a time. */
export function timetable(rows, untimed = []) {
  const step = 103.845,
    first = [],
    second = []
  DAYS.split('').forEach((day, index) => first.push(['星期' + day, 133 + index * step, 74, 12]))
  first.push(['节次', 68.9, 74, 12])
  // Two lessons for each start in the mock; where it leaves the end open, the second has no times.
  const starts = [...new Map(rows.map(row => [row[3], row[4]]))].sort()
  const plus = (clock, minutes) => {
    const at = Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3)) + minutes
    return [Math.floor(at / 60), at % 60].map(part => String(part).padStart(2, '0')).join(':')
  }
  starts.forEach(([start, end], index) => {
    const y = 95 + index * 110
    const lesson = (number, top, times) => {
      first.push([String(number), number < 10 ? 78 : 75, top, 12])
      times.forEach((time, line) => first.push([time, 68.4, top + 14 + 14 * line, 5]))
    }
    lesson(2 * index + 1, y, [start, plus(start, 45)])
    lesson(2 * index + 2, y + 52, end ? [plus(end, -45), end] : [])
  })
  for (const [title, day, weeks, start, , place] of rows) {
    const index = starts.findIndex(([time]) => time === start),
      x = 104 + DAYS.indexOf(day.at(-1)) * step,
      y = 95 + index * 110
    first.push([title + '★', x, y, 6])
    first.push([
      `(${2 * index + 1}-${2 * index + 2}节)${weeks.replace(/([单双])$/, '周($1)').replace(/(\d)$/, '$1周')}`,
      x,
      y + 12,
      5
    ])
    first.push(['/场地:' + place + '/教师:甲', x, y + 24, 5])
  }
  second.push(['其他课程：' + (untimed.map(name => name + '★甲(共8周)').join('；') || '无'), 18, 60, 8])
  return pdfOf([first, second])
}
/** Two pages in which no timetable is found. */
export const plainPdf = () => pdfOf([[['课表', 40, 60, 18]], [['第二页', 40, 60, 18]]])
