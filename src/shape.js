// Форма головы змеи. Одна и та же формула нужна и сайту, и скрипту запекания чешуи.
// s — расстояние от носа вдоль тела, a — угол вокруг тела (0 = спина, ±π = живот).
export const HEAD = 6.4      // где голова кончается и начинается тело
export const LEN = 60        // длина всей змеи
export const AROUND = 24     // сколько чешуек по кругу
export const TILE = 0.62     // длина одного повтора чешуи
export const AMP = 0.05      // высота чешуйки

const g = (x) => Math.exp(-x * x)
export const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }

const S = [0, 0.35, 0.8, 1.4, 2.1, 2.9, 3.6, 4.3, 5.2, HEAD]
const W = [0.5, 0.67, 0.81, 0.96, 1.12, 1.3, 1.36, 1.24, 1.06, 1]
const T = [0.36, 0.5, 0.64, 0.82, 0.98, 1.0, 0.96, 0.92, 0.94, 1]
const B = [0.4, 0.5, 0.58, 0.64, 0.7, 0.78, 0.84, 0.86, 0.94, 1]
const N = [2.3, 2.5, 2.7, 2.8, 2.8, 2.6, 2.4, 2.2, 2.05, 2]
function curve(V, s) {
  let i = 0
  while (i < S.length - 2 && s > S[i + 1]) i++
  const h = S[i + 1] - S[i], t = Math.min(1, Math.max(0, (s - S[i]) / h))
  const m = (k) => k <= 0 || k >= S.length - 1 ? 0 : (V[k + 1] - V[k - 1]) / (S[k + 1] - S[k - 1])
  const t2 = t * t, t3 = t2 * t
  return (2 * t3 - 3 * t2 + 1) * V[i] + (t3 - 2 * t2 + t) * h * m(i) + (3 * t2 - 2 * t3) * V[i + 1] + (t3 - t2) * h * m(i + 1)
}

export const mouthAngle = (s) => 1.86 - 0.16 * smooth(2.2, 3.6, s) + 0.1 * smooth(0.8, 0, s)
export const EYE = { s: 1.72, a: 0.88, r: 0.36 }

// возвращает [x, y] — точку поверхности относительно позвоночника
export function headPoint(a, s) {
  const A = Math.abs(a), sn = Math.abs(Math.sin(a)), cs = Math.cos(a)
  const n = curve(N, s), w = curve(W, s), h = cs > 0 ? curve(T, s) : curve(B, s)
  let r = Math.pow(Math.pow(sn / w, n) + Math.pow(Math.abs(cs) / h, n), -1 / n)
  const f = 1 - smooth(4.6, HEAD, s)
  let d = 0
  d += 0.13 * g((A - EYE.a + 0.26) / 0.2) * smooth(0.9, 1.55, s) * smooth(3.3, 2.1, s)          // надбровье
  d += 0.09 * g((A - EYE.a + 0.2) / 0.2) * smooth(0.1, 0.5, s) * smooth(1.8, 1.1, s)            // ребро от глаза к носу
  d -= 0.13 * g((A - EYE.a - 0.1) / 0.24) * g((s - EYE.s) / 0.36)                                // глазница
  d -= 0.05 * g((A - 1.2) / 0.22) * g((s - 0.85) / 0.4)                                   // впадина перед глазом
  d -= 0.09 * g(A / 0.3) * smooth(1.0, 1.9, s) * smooth(4, 2.6, s)                       // ложбина на лбу
  d += 0.08 * g((A - 1.5) / 0.3) * g((s - 3.2) / 0.8)                                    // щека
  const m = mouthAngle(s)
  d -= 0.1 * g((A - m) / 0.055) * smooth(3.75, 3.4, s)                                   // линия рта
  d += 0.045 * g((A - m + 0.2) / 0.13) * smooth(3.6, 3, s)                               // губа
  d -= 0.13 * g((A - 0.98) / 0.13) * g((s - 0.34) / 0.1)                                 // ноздря
  r += d * f
  if (s < 0.55) r *= Math.sqrt(Math.max(0, 1 - Math.pow(1 - s / 0.55, 2.4)))             // скругление носа
  return [r * Math.sin(a), r * cs - 0.12 * smooth(1.6, 0, s)]
}
