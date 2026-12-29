#!/usr/bin/env node
/* global document, Image, appIcon */
// The icon of the app, P-18: a thread through the sun. Drawn by the final mocks' own code
// (docs/plans/DW-027-mocks/icon.js) in the engine of the design check, so the two cannot differ.
//   node scripts/create-icon.mjs           writes build/icon.ico, build/icon.png and src-tauri/icons/icon.ico
//   node scripts/create-icon.mjs --check   compares every picture in them with the mocks, pixel by pixel
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { findEngine, launch, serve } from './design/engine.mjs'

const ROOT = join(import.meta.dirname, '..'),
  ICO = join(ROOT, 'build/icon.ico'),
  PNG = join(ROOT, 'build/icon.png'),
  IN_APP = join(ROOT, 'src-tauri/icons/icon.ico')
/** What Windows asks for between 100 % and 400 %; the large one is for pages and stores. */
const SIZES = [16, 20, 24, 32, 40, 48, 64, 128, 256],
  LARGE = 512

/** Run in the mocks' page. */
async function draw(size) {
  const svg = appIcon(size).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" '),
    image = new Image()
  image.src = 'data:image/svg+xml,' + encodeURIComponent(svg)
  await image.decode()
  const canvas = Object.assign(document.createElement('canvas'), { width: size, height: size })
  canvas.getContext('2d').drawImage(image, 0, 0, size, size)
  return canvas.toDataURL('image/png').split(',')[1]
}
/** Run in the mocks' page: the most a channel of `stored` is away from the mock's drawing, on white and on black. */
async function away(size, stored) {
  const pixels = async (source, ground) => {
    const image = new Image()
    image.src = source
    await image.decode()
    if (image.naturalWidth !== size) return []
    const canvas = Object.assign(document.createElement('canvas'), { width: size, height: size }),
      pen = canvas.getContext('2d')
    pen.fillStyle = ground
    pen.fillRect(0, 0, size, size)
    pen.drawImage(image, 0, 0)
    return pen.getImageData(0, 0, size, size).data
  }
  const svg = appIcon(size).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ')
  let most = 0
  for (const ground of ['#fff', '#000']) {
    const its = await pixels('data:image/svg+xml,' + encodeURIComponent(svg), ground),
      own = await pixels('data:image/png;base64,' + stored, ground)
    if (own.length !== its.length) return 255
    its.forEach((value, at) => (most = Math.max(most, Math.abs(value - own[at]))))
  }
  return most
}

function ico(pictures) {
  const head = Buffer.alloc(6 + 16 * pictures.length)
  head.writeUInt16LE(1, 2)
  head.writeUInt16LE(pictures.length, 4)
  let offset = head.length
  pictures.forEach(({ size, png }, index) => {
    const at = 6 + 16 * index
    head.writeUInt8(size % 256, at)
    head.writeUInt8(size % 256, at + 1)
    head.writeUInt16LE(1, at + 4)
    head.writeUInt16LE(32, at + 6)
    head.writeUInt32LE(png.length, at + 8)
    head.writeUInt32LE(offset, at + 12)
    offset += png.length
  })
  return Buffer.concat([head, ...pictures.map(({ png }) => png)])
}
const inside = file =>
  Array.from({ length: file.readUInt16LE(4) }, (_, index) => {
    const at = 6 + 16 * index,
      from = file.readUInt32LE(at + 12)
    return { size: file.readUInt8(at) || 256, png: file.subarray(from, from + file.readUInt32LE(at + 8)) }
  })

const server = await serve({ '/mocks/': join(ROOT, 'docs/plans/DW-027-mocks') }),
  browser = await launch(findEngine('stable'))
let failed = false
try {
  const page = await browser.page()
  await page.go(server.address + '/mocks/index.html')
  if (process.argv.includes('--check')) {
    const stored = inside(readFileSync(ICO))
    failed = !readFileSync(IN_APP).equals(readFileSync(ICO)) || stored.map(one => one.size).join() !== SIZES.join()
    for (const { size, png } of [...stored, { size: LARGE, png: readFileSync(PNG) }]) {
      const most = await page.do(away, size, png.toString('base64'))
      // Half see-through pixels are stored rounded, twice over.
      if (most > 2) failed = true
      console.log(`${size}: at most ${most} of 255 away from the mocks`)
    }
  } else {
    const pictures = []
    for (const size of SIZES) pictures.push({ size, png: Buffer.from(await page.do(draw, size), 'base64') })
    writeFileSync(ICO, ico(pictures))
    copyFileSync(ICO, IN_APP)
    writeFileSync(PNG, Buffer.from(await page.do(draw, LARGE), 'base64'))
    console.log(`wrote ${SIZES.join(', ')} and ${LARGE}`)
  }
} finally {
  await browser.close()
  server.close()
}
if (failed) {
  console.error('The icon is not the one of the mocks: run node scripts/create-icon.mjs')
  process.exitCode = 1
}
