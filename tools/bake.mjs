// Запекает рельеф чешуи в картинки: R,G — наклон поверхности, B — высота.
import fs from 'fs'
import { execFileSync } from 'child_process'
import { fileURLToPath } from 'url'
import { PNG } from 'pngjs'
import { headPoint, HEAD, AMP, AROUND, TILE, mouthAngle, smooth, EYE } from '../src/shape.js'

const save = (name, w, h, H, du, dv, wrapV) => {
  const p = new PNG({ width: w, height: h, colorType: 2 })
  const at = (x, y) => H[(wrapV ? (y + h) % h : Math.min(h - 1, Math.max(0, y))) * w + ((x + w) % w)]
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x
    const nx = -(at(x + 1, y) - at(x - 1, y)) * AMP / (2 * du(x, y)), ny = -(at(x, y + 1) - at(x, y - 1)) * AMP / (2 * dv(x, y))
    const l = Math.hypot(nx, ny, 1)
    p.data[i * 4] = 127.5 + 127.5 * nx / l; p.data[i * 4 + 1] = 127.5 + 127.5 * ny / l
    p.data[i * 4 + 2] = 255 * Math.min(1, Math.max(0, H[i])); p.data[i * 4 + 3] = 255
  }
  fs.writeFileSync(new URL('../public/' + name, import.meta.url), PNG.sync.write(p, { colorType: 2 }))
}

// --- тело: один повтор ромбовидной чешуи ---
{
  const n = 512, H = new Float32Array(n * n)
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const u = x / n, v = y / n
    // Чешуйка-лист лежит внахлёст: основание спрятано под соседкой, кончик приподнят. Максимум высот сам даёт нахлёст.
    let best = 0
    for (let cv = -1; cv <= 2; cv += 0.5) for (const cu of cv % 1 ? [0.5] : [0, 1]) {
      const dx = Math.abs(u - cu) * 2, z = (v - cv) / 0.62            // z: -1 основание, 1 кончик
      if (Math.abs(z) >= 1) continue
      const half = 0.98 * Math.pow(1 - Math.pow(Math.abs(z), z > 0 ? 1.7 : 2.6), 0.8), e = (half - dx)
      if (e <= 0) continue
      const lift = z * 0.5 + 0.5, keel = Math.exp(-((dx / 0.085) ** 2)) * smooth(-0.8, -0.2, z) * smooth(1, 0.7, z)
      best = Math.max(best, smooth(0, 0.2, e) * (0.2 + 0.42 * lift + 0.16 * (1 - dx * dx)) + 0.2 * keel)
    }
    H[y * n + x] = best
  }
  save('body.png', n, n, H, () => 2 * Math.PI / AROUND / n, () => TILE / n, true)
}

// --- голова: пластинки разного размера, симметрично ---
{
  const w = 2048, h = 1536
  let seed = 7
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  const P = (a, s) => { const [x, y] = headPoint(a, s); return [x, y, s] }
  const size = (a, s) => {
    const back = smooth(2.2, 5, s)
    return (0.2 + 0.05 * smooth(0, 1.6, s)) * (1 - back) + 0.36 * back
  }
  const seeds = []
  const add = (a, s, r) => { const p = P(a, s); seeds.push({ p, r }); if (a > 1e-3 && a < Math.PI - 1e-3) seeds.push({ p: [-p[0], p[1], p[2]], r }) }
  // губные щитки ровными рядами
  for (let s = 0.14; s < 3.5; s += 0.33) { add(mouthAngle(s) - 0.2, s, 0.27); add(mouthAngle(s + 0.16) + 0.2, s + 0.16, 0.27) }
  // крупные щитки над глазами и по центру лба
  add(0.62, 1.55, 0.5); add(0.6, 2.12, 0.46)
  for (let k = 0; k < 60000; k++) {
    const a = rnd() < 0.08 ? 0 : rnd() * Math.PI, s = rnd() * (HEAD + 0.6), r = size(a, s), p = P(a, Math.min(s, HEAD)); p[2] = s
    if (a > 0 && Math.abs(p[0]) < r * 0.5) continue
    let ok = true
    for (const q of seeds) { const m = (r + q.r) * 0.47; if ((p[0] - q.p[0]) ** 2 + (p[1] - q.p[1]) ** 2 + (p[2] - q.p[2]) ** 2 < m * m) { ok = false; break } }
    if (ok) { seeds.push({ p, r }); if (a > 0) seeds.push({ p: [-p[0], p[1], p[2]], r }) }
  }
  console.log('пластинок:', seeds.length)
  const H = new Float32Array(w * h), circ = new Float32Array(h)
  const eye = P(EYE.a, EYE.s)
  for (let y = 0; y < h; y++) {
    const s = (y + 0.5) / h * HEAD
    const near = seeds.filter((q) => Math.abs(q.p[2] - s) < 0.9)
    let prev = null
    for (let x = 0; x <= w / 2; x++) {
      const a = (x / w - 0.5) * 2 * Math.PI, p = P(a, s)
      if (prev) circ[y] += 2 * Math.hypot(p[0] - prev[0], p[1] - prev[1]); prev = p
      let f1 = 9, f2 = 9, c = null
      for (const q of near) {
        const d = Math.sqrt((p[0] - q.p[0]) ** 2 + (p[1] - q.p[1]) ** 2 + (p[2] - q.p[2]) ** 2) / q.r
        if (d < f1) { f2 = f1; f1 = d; c = q } else if (d < f2) f2 = d
      }
      const e = f2 - f1, dz = (s - c.p[2]) / c.r
      // у гадюк голова в мелких килеватых чешуйках, задний край каждой приподнят
      const side = Math.hypot(p[0] - c.p[0], p[1] - c.p[1]) / c.r, keel = Math.exp(-((side / 0.09) ** 2)) * smooth(1.6, 3, s) * smooth(0, 0.35, e)
      let v = smooth(0, 0.34, e) * (0.42 + 0.26 * smooth(-0.6, 0.6, dz)) + 0.16 * smooth(0.1, 0.9, e) + 0.16 * keel
      const de = Math.hypot(Math.abs(p[0]) - eye[0], p[1] - eye[1], p[2] - eye[2])
      v = v * smooth(0.3, 0.46, de) + 0.5 * (1 - smooth(0.3, 0.46, de))
      H[y * w + x] = v; if (x > 0 && x < w / 2) H[y * w + (w - x)] = v
    }
  }
  save('head.png', w, h, H, (x, y) => Math.max(0.3, circ[y]) / w, () => HEAD / h, false)
}
// голову сжимаем: PNG весит 3,7 МБ (нужен установленный ffmpeg)
const pub = (f) => fileURLToPath(new URL('../public/' + f, import.meta.url))
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', pub('head.png'), '-pix_fmt', 'yuvj444p', '-q:v', '2', pub('head.jpg')]); fs.unlinkSync(pub('head.png'))
