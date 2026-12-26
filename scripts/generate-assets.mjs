import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import sharp from 'sharp'

const root = process.cwd()
const publicDir = join(root, 'public')
const iconsDir = join(publicDir, 'icons')
const splashDir = join(publicDir, 'splash')

const LIME = '#C6F432'

function markSvg({ size, rx, withShadow = false }) {
  const pad = withShadow ? size * 0.04 : 0
  const inner = size - pad * 2
  const scale = inner / 512
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
    <defs>
      <radialGradient id="bg" cx="26%" cy="16%" r="98%">
        <stop offset="0" stop-color="#243D31"/>
        <stop offset="0.55" stop-color="#14201B"/>
        <stop offset="1" stop-color="#0B1410"/>
      </radialGradient>
      <filter id="shadow" x="-20%" y="-20%" width="140%" height="140%">
        <feDropShadow dx="0" dy="${size * 0.035}" stdDeviation="${size * 0.045}" flood-color="#14201B" flood-opacity="0.28"/>
      </filter>
    </defs>
    <g transform="translate(${pad} ${pad}) scale(${scale})" ${withShadow ? 'filter="url(#shadow)"' : ''}>
      <rect width="512" height="512" rx="${rx}" fill="url(#bg)"/>
      <path d="M132 372C132 280 220 300 264 252C304 208 316 156 380 140" fill="none" stroke="${LIME}" stroke-width="50" stroke-linecap="round"/>
      <circle cx="132" cy="372" r="38" fill="#FFFFFF"/>
      <circle cx="132" cy="372" r="16" fill="#14201B"/>
      <circle cx="380" cy="140" r="42" fill="#FFFFFF"/>
      <circle cx="380" cy="140" r="18.5" fill="#14201B"/>
    </g>
  </svg>`
}

function splashSvg(width, height) {
  const markSize = Math.round(width * 0.25)
  const markTop = Math.round(height * 0.43 - markSize / 2)
  const titleSize = Math.round(width * 0.064)
  const taglineSize = Math.round(width * 0.029)
  const titleY = markTop + markSize + Math.round(width * 0.115)
  const tagY = titleY + Math.round(width * 0.052)
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
    <defs>
      <radialGradient id="splashBg" cx="22%" cy="12%" r="105%">
        <stop offset="0" stop-color="#E9F4D2"/>
        <stop offset="0.48" stop-color="#F2F4EE"/>
        <stop offset="1" stop-color="#E7ECE2"/>
      </radialGradient>
      <radialGradient id="markBg" cx="26%" cy="16%" r="98%">
        <stop offset="0" stop-color="#243D31"/>
        <stop offset="0.55" stop-color="#14201B"/>
        <stop offset="1" stop-color="#0B1410"/>
      </radialGradient>
      <filter id="markShadow" x="-25%" y="-25%" width="150%" height="150%">
        <feDropShadow dx="0" dy="${width * 0.018}" stdDeviation="${width * 0.022}" flood-color="#14201B" flood-opacity="0.22"/>
      </filter>
    </defs>
    <rect width="${width}" height="${height}" fill="url(#splashBg)"/>
    <circle cx="${width * 0.88}" cy="${height * 0.14}" r="${width * 0.3}" fill="#C6F432" opacity="0.07"/>
    <circle cx="${width * 0.08}" cy="${height * 0.86}" r="${width * 0.28}" fill="#14201B" opacity="0.035"/>
    <g transform="translate(${(width - markSize) / 2} ${markTop}) scale(${markSize / 512})" filter="url(#markShadow)">
      <rect width="512" height="512" rx="150" fill="url(#markBg)"/>
      <path d="M132 372C132 280 220 300 264 252C304 208 316 156 380 140" fill="none" stroke="${LIME}" stroke-width="50" stroke-linecap="round"/>
      <circle cx="132" cy="372" r="38" fill="#FFFFFF"/>
      <circle cx="132" cy="372" r="16" fill="#14201B"/>
      <circle cx="380" cy="140" r="42" fill="#FFFFFF"/>
      <circle cx="380" cy="140" r="18.5" fill="#14201B"/>
    </g>
    <text x="50%" y="${titleY}" text-anchor="middle" font-family="DejaVu Sans, Arial, sans-serif" font-weight="bold" font-size="${titleSize}" fill="#14201B" letter-spacing="${-titleSize * 0.035}">Ruta</text>
    <text x="50%" y="${tagY}" text-anchor="middle" font-family="DejaVu Sans, Arial, sans-serif" font-weight="normal" font-size="${taglineSize}" fill="#6B7872" letter-spacing="${taglineSize * 0.01}">Tus finanzas sobre ruedas</text>
  </svg>`
}

const DEVICES = [
  [1320, 2868, 3],
  [1206, 2622, 3],
  [1290, 2796, 3],
  [1179, 2556, 3],
  [1284, 2778, 3],
  [1242, 2688, 3],
  [1170, 2532, 3],
  [1125, 2436, 3],
  [828, 1792, 2],
  [750, 1334, 2],
]

async function main() {
  await mkdir(iconsDir, { recursive: true })
  await mkdir(splashDir, { recursive: true })

  // Favicon redondeado (para la pestaña del navegador)
  const favicon = markSvg({ size: 64, rx: 150 })
  await writeFile(join(publicDir, 'favicon.svg'), favicon)

  const iconTargets = [
    ['icons/icon-192.png', 192, 0],
    ['icons/icon-512.png', 512, 0],
    ['icons/icon-maskable-512.png', 512, 0],
    ['apple-touch-icon.png', 180, 0],
    ['favicon-32.png', 32, 0],
  ]
  for (const [file, size, rx] of iconTargets) {
    const svg = markSvg({ size, rx })
    await sharp(Buffer.from(svg))
      .flatten({ background: '#14201B' })
      .png({ compressionLevel: 9 })
      .toFile(join(publicDir, file))
  }

  for (const [w, h] of DEVICES) {
    const svg = splashSvg(w, h)
    await sharp(Buffer.from(svg))
      .png({ compressionLevel: 9, palette: true })
      .toFile(join(splashDir, `splash-${w}x${h}.png`))
  }

  console.log('Assets generados en public/.')
  console.log('Dispositivos splash:')
  for (const [w, h, ratio] of DEVICES) {
    console.log(
      `  <link rel="apple-touch-startup-image" href="/splash/splash-${w}x${h}.png" media="(device-width: ${
        w / ratio
      }px) and (device-height: ${h / ratio}px) and (-webkit-device-pixel-ratio: ${ratio}) and (orientation: portrait)" />`,
    )
  }
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
