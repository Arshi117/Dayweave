// Runs inside a page: what it draws, as a list. Used on the mocks and on the app alike, so it
// knows nothing of either: letters, boxes and lines with their places and looks.

/**
 * `root`: the piece to read; places count from its corner. `apart`: parts inside it that are left out.
 * `page`: the name of a window the app has opened. One item for each run of text, each box that is
 * drawn and each line of a glyph.
 */
export function measure({ root: selector, apart = [], page = null }) {
  const doc = page ? window.checks[page].document : document,
    view = doc.defaultView
  const root = [...doc.querySelectorAll(selector)].find(element => element.getClientRects().length)
  if (!root) return null
  const origin = root.getBoundingClientRect(),
    items = []
  const round = value => Math.round(value * 100) / 100
  const rect = box => ({
    x: round(box.left - origin.left),
    y: round(box.top - origin.top),
    width: round(box.right - box.left),
    height: round(box.bottom - box.top)
  })
  const cut = (a, b) => ({
    left: Math.max(a.left, b.left),
    top: Math.max(a.top, b.top),
    right: Math.min(a.right, b.right),
    bottom: Math.min(a.bottom, b.bottom)
  })
  const none = box => box.right - box.left < 0.02 || box.bottom - box.top < 0.02
  // Less than a hundredth cannot be seen; the app uses it to be given the mouse.
  const clear = colour =>
    colour === 'transparent' || Number(/^(?:rgba\(.*, |color\(.*\/ )([\d.]+)\)$/.exec(colour)?.[1] ?? 1) < 0.01
  const px = text => round(parseFloat(text) || 0)
  const classes = element => [...(element.classList ?? [])].join('.')
  const name = element => {
    const own = classes(element) ? '.' + classes(element) : element.localName,
      up = element.parentElement?.closest('[class]')
    return up && element !== root ? `.${classes(up)} ${own}` : own
  }
  /** Rows, sources, popups: each is compared as a whole of its own, wherever it stands. */
  const BLOCKS = '.con, .nowb, .row, .pop, .conh > .acts5',
    blocks = []
  let block = null
  const enter = (element, box) => {
    const own = [...(element.querySelector('h4, b')?.childNodes ?? [])].filter(node => node.nodeType === 3),
      said = own.map(node => node.data).join('') || element.querySelector('input')?.value || ''
    blocks.push({
      kind: 'block',
      name: '.' + [...element.classList].find(word => /^(con|nowb|row|pop|acts5)$/.test(word)),
      key: element.matches('.pop, .acts5') ? '' : said,
      owner: '',
      parent: block,
      rect: rect(box),
      look: {}
    })
    return blocks.length - 1
  }
  /** The row or button a thing belongs to, so that it is not taken for the same thing in another one. */
  const owner = element =>
    (element.closest?.('button, .row, .con, .dh, .ad, .nowb, label, h4')?.textContent ?? '').replace(/\s+/g, '')
  const add = (kind, element, key, box, look, opacity) =>
    items.push({
      block,
      kind,
      name: name(element),
      key,
      owner: owner(element),
      rect: rect(box),
      look: { ...look, opacity }
    })

  const letters = style => ({
    colour: style.color,
    font: style.fontFamily,
    'font size': px(style.fontSize),
    'font weight': style.fontWeight,
    slant: style.fontStyle,
    spacing: px(style.letterSpacing),
    figures: style.fontVariantNumeric,
    line: style.textDecorationLine
  })
  const paint = style => {
    const look = {}
    if (!clear(style.backgroundColor)) look.background = style.backgroundColor
    if (style.backgroundImage !== 'none')
      look.image = [style.backgroundImage, style.backgroundSize, style.backgroundPosition].join(' ')
    if (style.boxShadow !== 'none') look.shadow = style.boxShadow
    if (parseFloat(style.borderTopWidth) || parseFloat(style.borderLeftWidth))
      look.border = [style.borderTopWidth, style.borderTopStyle, style.borderTopColor, style.borderBottomColor].join(
        ' '
      )
    if (style.outlineStyle !== 'none' && parseFloat(style.outlineWidth))
      look.outline = [style.outlineWidth, style.outlineStyle, style.outlineColor, style.outlineOffset].join(' ')
    const mask = style.maskImage || style.webkitMaskImage
    if (mask && mask !== 'none') look.mask = mask
    return look
  }
  /** A corner cannot be rounder than half the box. */
  const corner = (style, box) =>
    round(
      Math.min(
        /%/.test(style.borderTopLeftRadius) ? Infinity : parseFloat(style.borderTopLeftRadius) || 0,
        (box.right - box.left) / 2,
        (box.bottom - box.top) / 2
      )
    )

  function shape(element, opacity) {
    const style = view.getComputedStyle(element),
      stroke = style.stroke !== 'none' && !clear(style.stroke) && parseFloat(style.strokeWidth) > 0,
      fill = style.fill !== 'none' && !clear(style.fill)
    if (!stroke && !fill) return
    const at = ['d', 'cx', 'cy', 'r', 'x', 'y', 'width', 'height', 'rx', 'transform']
      .map(attribute => element.getAttribute(attribute))
      .filter(Boolean)
    // Turned lines are as thick as straight ones.
    const { a = 1, b = 0 } = element.getScreenCTM() ?? {},
      big = Math.hypot(a, b)
    const look = {}
    if (fill) look.fill = style.fill
    if (stroke)
      Object.assign(look, {
        stroke: style.stroke,
        thick: round(parseFloat(style.strokeWidth) * big),
        ends: style.strokeLinecap,
        dashes: style.strokeDasharray
      })
    // Lines without height still have a place.
    const box = element.getBoundingClientRect()
    add('line', element, element.localName + ' ' + at.join(' '), box, look, opacity)
  }

  function text(element, nodes, clip, style, opacity) {
    const range = doc.createRange(),
      said = nodes
        .map(node => node.data)
        .join('')
        .replace(/\s+/g, ' ')
        .trim()
    if (!said) return
    range.setStart(nodes[0], 0)
    range.setEnd(nodes.at(-1), nodes.at(-1).length)
    const lines = [...range.getClientRects()].filter(line => line.width > 0.02)
    if (!lines.length) return
    const box = cut(
      {
        left: Math.min(...lines.map(line => line.left)),
        top: Math.min(...lines.map(line => line.top)),
        right: Math.max(...lines.map(line => line.right)),
        bottom: Math.max(...lines.map(line => line.bottom))
      },
      clip
    )
    if (none(box)) return
    const rows = new Set(lines.map(line => Math.round(line.top))).size
    add('text', element, said, box, { ...letters(style), rows }, opacity)
  }

  function walk(element, clip, opacity) {
    if (apart.some(selector => element.matches(selector))) return
    const style = view.getComputedStyle(element)
    if (style.display === 'none') return
    opacity = round(opacity * Number(style.opacity))
    if (!opacity) return
    const svg = element.namespaceURI !== 'http://www.w3.org/1999/xhtml'
    if (svg) {
      if (element.matches('path, circle, rect, ellipse, line') && style.visibility === 'visible')
        shape(element, opacity)
      for (const child of element.children) walk(child, clip, opacity)
      return
    }
    const box = element.getBoundingClientRect(),
      seen = style.visibility === 'visible' && !none(cut(box, clip))
    if (style.clipPath === 'inset(50%)') return
    const outside = block
    if (seen && element !== root && element.matches(BLOCKS)) block = enter(element, box)
    inside(element, style, box, seen, clip, opacity)
    block = outside
  }

  function inside(element, style, box, seen, clip, opacity) {
    if (seen) {
      const look = paint(style)
      if (element.localName === 'canvas') look.image = 'canvas'
      if (Object.keys(look).length) add('box', element, '', box, { ...look, radius: corner(style, box) }, opacity)
      for (const side of ['::before', '::after']) {
        const more = view.getComputedStyle(element, side)
        if (more.content === 'none' || more.content === 'normal' || more.display === 'none') continue
        const width = parseFloat(more.width) || 0,
          height = parseFloat(more.height) || 0,
          left = box.left + (parseFloat(more.left) || 0),
          top = box.top + (parseFloat(more.top) || 0)
        const place = { left, top, right: left + width, bottom: top + height }
        const words = more.content !== '""'
        items.push({
          block,
          kind: 'box',
          name: name(element) + side,
          key: side + more.content,
          owner: owner(element),
          rect: rect(place),
          look: { ...paint(more), radius: corner(more, place), ...(words ? letters(more) : {}), opacity }
        })
      }
      if (element.localName === 'input' && element.type !== 'file') {
        const empty = !element.value,
          said = empty
            ? element.placeholder
            : element.type === 'password'
              ? '•'.repeat(element.value.length)
              : element.value
        if (said)
          add(
            'text',
            element,
            said,
            {
              left: box.left + parseFloat(style.paddingLeft),
              right: box.right - parseFloat(style.paddingRight),
              top: box.top,
              bottom: box.bottom
            },
            letters(empty ? { ...pick(style), color: view.getComputedStyle(element, '::placeholder').color } : style),
            opacity
          )
      }
    }
    if (style.overflowX !== 'visible' || style.overflowY !== 'visible') {
      clip = cut(clip, {
        left: box.left + element.clientLeft,
        top: box.top + element.clientTop,
        right: box.right - element.clientLeft,
        bottom: box.bottom - element.clientTop
      })
      if (/auto|scroll/.test(style.overflowY) && element.scrollHeight > element.clientHeight + 1 && seen)
        add('box', element, 'scrolls', box, { scrolls: true, radius: 0 }, opacity)
    }
    let run = []
    const said = () => {
      if (run.length && style.visibility === 'visible') text(element, run, clip, style, opacity)
      run = []
    }
    for (const node of element.childNodes) {
      if (node.nodeType === 3) run.push(node)
      else if (node.nodeType === 1) {
        said()
        walk(node, clip, opacity)
      }
    }
    said()
  }
  const pick = ({
    fontFamily,
    fontSize,
    fontWeight,
    fontStyle,
    letterSpacing,
    fontVariantNumeric,
    textDecorationLine
  }) => ({
    fontFamily,
    fontSize,
    fontWeight,
    fontStyle,
    letterSpacing,
    fontVariantNumeric,
    textDecorationLine
  })
  walk(root, { left: -1e6, top: -1e6, right: 1e6, bottom: 1e6 }, 1)
  const { left: x, top: y, width, height } = origin
  return { items, blocks, rect: { x, y, width, height } }
}

/** Everything that moves stands at its end; what turns for ever stands at its start. */
export function still(page = null) {
  const doc = page ? window.checks[page].document : document
  for (const animation of doc.getAnimations())
    if (animation.effect?.getTiming().iterations === Infinity) animation.cancel()
    else animation.finish()
}
