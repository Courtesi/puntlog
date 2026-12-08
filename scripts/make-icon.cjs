// Regenerates resources/icon.ico (the violet poker-chip logo) at every standard Windows size.
// Run with: npm run icon   (renders the SVG in a hidden Electron window, packs PNGs into an .ico)
const fs = require('node:fs')
const path = require('node:path')
const { app, BrowserWindow } = require('electron')

const SIZES = [16, 24, 32, 48, 64, 128, 256]
const ACCENT = '#7b6ef6'

// Same design as ChipLogo in the title bar; tiny sizes drop the dashes so the ring stays legible.
function svg(size) {
  const ring =
    size <= 24
      ? '<circle cx="12" cy="12" r="6.2" fill="none" stroke="white" stroke-opacity="0.85" stroke-width="1.6"/>'
      : '<circle cx="12" cy="12" r="6.2" fill="none" stroke="white" stroke-opacity="0.85" stroke-width="1.4" stroke-dasharray="2.6 2.25"/>'
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="1.5 1.5 21 21" width="${size}" height="${size}">
    <circle cx="12" cy="12" r="10.4" fill="${ACCENT}"/>${ring}
    <circle cx="12" cy="12" r="3.4" fill="white" fill-opacity="0.9"/></svg>`
}

// Rasterizes the SVG onto a canvas inside the page so the PNG keeps its transparency.
async function render(win, size) {
  const src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg(size))}`
  const dataUrl = await win.webContents.executeJavaScript(`new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      const c = document.createElement('canvas')
      c.width = c.height = ${size}
      c.getContext('2d').drawImage(img, 0, 0, ${size}, ${size})
      resolve(c.toDataURL('image/png'))
    }
    img.onerror = reject
    img.src = ${JSON.stringify(src)}
  })`)
  return Buffer.from(dataUrl.split(',')[1], 'base64')
}

function packIco(pngs) {
  const header = Buffer.alloc(6 + 16 * pngs.length)
  header.writeUInt16LE(0, 0)
  header.writeUInt16LE(1, 2)
  header.writeUInt16LE(pngs.length, 4)
  let offset = header.length
  pngs.forEach(({ size, data }, i) => {
    const e = 6 + 16 * i
    header.writeUInt8(size >= 256 ? 0 : size, e)
    header.writeUInt8(size >= 256 ? 0 : size, e + 1)
    header.writeUInt16LE(1, e + 4)
    header.writeUInt16LE(32, e + 6)
    header.writeUInt32LE(data.length, e + 8)
    header.writeUInt32LE(offset, e + 12)
    offset += data.length
  })
  return Buffer.concat([header, ...pngs.map((p) => p.data)])
}

app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false })
  await win.loadURL('data:text/html,<html></html>')
  const pngs = []
  for (const size of SIZES) pngs.push({ size, data: await render(win, size) })
  const out = path.join(__dirname, '..', 'resources')
  fs.writeFileSync(path.join(out, 'icon.ico'), packIco(pngs))
  fs.writeFileSync(path.join(out, 'icon.png'), pngs[pngs.length - 1].data)
  console.log(`wrote resources/icon.ico (${SIZES.join(', ')}) and resources/icon.png`)
  app.quit()
})
