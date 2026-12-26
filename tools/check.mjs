// Быстрая самопроверка: змея в каждой позе целая, нужной длины, голова симметрична, цены считаются.
import assert from 'node:assert'
import { POSES } from '../src/snake.js'
import { headPoint, LEN, HEAD } from '../src/shape.js'
import { cuffPrice, pieces } from '../src/data.js'
for (const [name, p] of Object.entries(POSES)) {
  let len = 0
  for (let i = 1; i < p.ps.length; i++) len += p.ps[i].distanceTo(p.ps[i - 1])
  assert(Math.abs(len - LEN) < 0.6, `${name}: длина ${len}`)
  assert(p.bend.every(Number.isFinite) && p.rad.every((r) => r > 0), `${name}: сломан изгиб или толщина`)
  const sharp = Math.max(...Array.from({ length: p.ps.length }, (_, i) => Math.hypot(p.bend[i * 3], p.bend[i * 3 + 1]) * p.rad[i])) / (LEN / (p.ps.length - 1))
  assert(sharp < 1, `${name}: тело сгибается само в себя (${sharp.toFixed(2)})`)
}
for (let s = 0.1; s < HEAD; s += 0.3) for (const a of [0.4, 1.1, 2.3]) { const [x, y] = headPoint(a, s), [u, v] = headPoint(-a, s); assert(Math.abs(x + u) < 1e-9 && Math.abs(y - v) < 1e-9) }
assert.equal(cuffPrice('emerald'), pieces[0].price); assert(cuffPrice('diamond') > cuffPrice('ruby'))
console.log('Всё в порядке')
