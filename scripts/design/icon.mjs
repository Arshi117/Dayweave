/**
 * Run in the mocks' page: the icon drawn there against the pixels the app gives to Windows, both on
 * the taskbar's colour. `id`: the picture. Edges are smoothed in two ways, so one pixel may differ
 * by a part; a line that is elsewhere, thinner or of another colour differs by more. The mock is drawn
 * large and averaged down: at 24 pixels the browser draws a part of a circle as a few straight lines,
 * up to a third of a pixel inside of it.
 */
export async function compareIcon({ id, pixels, size }) {
  const large = 8,
    picture = document.querySelector(`[data-check="${id}"]`).closest('figure'),
    drawn = picture.querySelector('svg.tico'),
    copy = drawn.cloneNode(true),
    shapes = [...drawn.querySelectorAll('*')]
  ;[...copy.querySelectorAll('*')].forEach((shape, index) => {
    const style = getComputedStyle(shapes[index])
    for (const name of [
      'fill',
      'stroke',
      'stroke-width',
      'stroke-linecap',
      'stroke-linejoin',
      'stroke-dasharray',
      'opacity'
    ])
      shape.style.setProperty(name, style.getPropertyValue(name))
  })
  copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
  copy.setAttribute('width', size * large)
  copy.setAttribute('height', size * large)
  copy.removeAttribute('class')
  const image = new Image()
  image.src = 'data:image/svg+xml,' + encodeURIComponent(copy.outerHTML)
  await image.decode()
  const pen = Object.assign(document.createElement('canvas'), {
      width: size * large,
      height: size * large
    }).getContext('2d'),
    ground = getComputedStyle(document.documentElement).getPropertyValue('--task')
  const draw = (what, times = 1) => {
    const side = size * times
    pen.fillStyle = ground
    pen.fillRect(0, 0, side, side)
    what()
    const { data } = pen.getImageData(0, 0, side, side),
      sums = new Array(size * size * 4).fill(0)
    for (let i = 0; i < data.length; i++) {
      const pixel = i >> 2,
        x = Math.floor((pixel % side) / times),
        y = Math.floor(pixel / side / times)
      sums[(y * size + x) * 4 + (i % 4)] += data[i] / times ** 2
    }
    return sums
  }
  const own = Object.assign(document.createElement('canvas'), { width: size, height: size })
  own.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(pixels), size), 0, 0)
  const [mock, app] = [draw(() => pen.drawImage(image, 0, 0), large), draw(() => pen.drawImage(own, 0, 0))]
  let far = 0,
    most = 0,
    ink = 0
  const lit = [0, 0]
  const back = draw(() => {})
  for (let i = 0; i < mock.length; i += 4) {
    const away = (a, b) => Math.max(...[0, 1, 2].map(j => Math.abs(a[i + j] - b[i + j]))) / 255
    const difference = away(mock, app)
    most = Math.max(most, difference)
    if (difference > 0.25) far++
    if (away(mock, back) > 0.25) ink++
    lit[0] += away(mock, back)
    lit[1] += away(app, back)
  }
  return { far, most, ink, weight: lit[1] / lit[0] }
}
