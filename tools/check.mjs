// Быстрая самопроверка: змея в каждой позе целая, нужной длины, голова симметрична, у каждой кнопки есть поза и цвет, картинки на месте.
import assert from 'node:assert'
import { POSES } from '../src/snake.js'
import { headPoint, LEN, HEAD } from '../src/shape.js'
import { forms, gems, metals, snakes, price } from '../src/data.js'
import fs from 'node:fs'
for (const [name, p] of Object.entries(POSES)) {
  let len = 0
  for (let i = 1; i < p.ps.length; i++) len += p.ps[i].distanceTo(p.ps[i - 1])
  assert(Math.abs(len - LEN) < 0.6, `${name}: длина ${len}`)
  assert(p.bend.every(Number.isFinite) && p.rad.every((r) => r > 0), `${name}: сломан изгиб или толщина`)
  const sharp = Math.max(...Array.from({ length: p.ps.length }, (_, i) => Math.hypot(p.bend[i * 3], p.bend[i * 3 + 1]) * p.rad[i])) / (LEN / (p.ps.length - 1))
  assert(sharp < 1, `${name}: тело сгибается само в себя (${sharp.toFixed(2)})`)
}
for (let s = 0.1; s < HEAD; s += 0.3) for (const a of [0.4, 1.1, 2.3]) { const [x, y] = headPoint(a, s), [u, v] = headPoint(-a, s); assert(Math.abs(x + u) < 1e-9 && Math.abs(y - v) < 1e-9) }
const scene = fs.readFileSync(new URL('../src/scene.js', import.meta.url), 'utf8')
for (const f of forms) assert(POSES[f.id], `нет позы ${f.id}`)
for (const x of [...gems, ...metals]) assert(scene.includes(` ${x.id}: '#`), `нет цвета ${x.id} в scene.js`)
for (const f of ['head.jpg', 'body.png', 'skin.jpg', 'skin-n.jpg', ...snakes.map((x) => x.img)]) assert(fs.existsSync(new URL('../public/' + f, import.meta.url)), `нет файла ${f}`)
assert.notEqual(price('cuff', 'emerald'), price('cuff', 'ruby')); for (const f of forms) assert(/^\d[\d\s]+ сум$/.test(price(f.id, 'diamond')), `цена ${f.id}`)
console.log('Всё в порядке')
