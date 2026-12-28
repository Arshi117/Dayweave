// ---- the icon of the app: one thread through the sun, drawn like strokes of a pen. Each small size is drawn for itself. ----
const appIcon = (() => {
  const INK = '#1f2637', SUN = '#f5b301', PI = Math.PI, f = v => v.toFixed(1)
  const spline = (p, n = 14) => { const o = []; for (let i = 0; i < p.length - 1; i++) { const a = p[i - 1] || p[i], b = p[i], c = p[i + 1], d = p[i + 2] || c; for (let k = 0; k < n; k++) { const t = k / n, q = j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3); o.push([q(0), q(1)]) } } return [...o, p[p.length - 1]] }
  // The width of the line follows the pressure of the hand.
  const press = w => t => w * (.55 + .45 * Math.min(1, t * 5)) * (.55 + .45 * Math.min(1, (1 - t) * 5)) * (1 + .09 * Math.sin(t * 17 + 1))
  const pen = (p, w, c) => { const L = [], R = [], n = p.length; for (let i = 0; i < n; i++) { const a = p[Math.max(0, i - 1)], b = p[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, h = w(i / (n - 1)) / 2, x = -(b[1] - a[1]) / l * h, y = (b[0] - a[0]) / l * h; L.push([p[i][0] + x, p[i][1] + y]); R.unshift([p[i][0] - x, p[i][1] - y]) } const end = (q, r) => `<circle cx="${f(q[0])}" cy="${f(q[1])}" r="${f(r)}" fill="${c}"/>`
    return `<path fill="${c}" d="M${[...L, ...R].map(q => q.map(f).join(' ')).join('L')}z"/>` + end(p[0], w(0) / 2) + end(p[n - 1], w(1) / 2) }
  const ring = (from, turn, n = 90) => Array.from({ length: n + 1 }, (_, i) => { const a = from + turn * i / n; return [64 + 36 * Math.cos(a), 60 + 36 * Math.sin(a)] })
  return s => { const big = s >= 48, [w, r, gap] = big ? [8, 8, 7] : s >= 32 ? [9.5, 10, 7] : s >= 24 ? [11.5, 12, 7] : [14, 14, 6], i = big ? 4 : 0
    const wave = spline(big ? [[10, 80], [22, 69], [36, 65], [50, 72], [64, 80], [79, 77], [96, 63], [119, 53]] : [[8, 80], [22, 68], [36, 65], [50, 73], [64, 81], [80, 77], [98, 63], [124, 52]])
    return `<svg viewBox="0 0 128 128" width="${s}" height="${s}" role="img" aria-label="Dayweave"><rect x="${i + 1}" y="${i + 1}" width="${126 - 2 * i}" height="${126 - 2 * i}" rx="29" fill="#fff" stroke="${INK}" stroke-opacity=".16" stroke-width="${big ? 1.5 : 128 / s}"/>` + pen(ring(0, PI * 2), () => r, SUN) + pen(wave, big ? press(w) : () => w, INK) + pen(ring(-PI * .07, PI * .19), () => r + gap, '#fff') + pen(ring(-PI * .14, PI * .32), () => r, SUN) + '</svg>' }
})()
