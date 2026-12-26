// Все тексты и цены магазина. Меняй здесь, сайт обновится сам.
export const metals = [
  { id: 'yellow', name: 'Жёлтое золото', note: 'жёлтое золото', css: 'radial-gradient(circle at 35% 28%,#fff0c4,#e2a647 45%,#7a4710)' },
  { id: 'white', name: 'Белое золото', note: 'белое золото', css: 'radial-gradient(circle at 35% 28%,#fff,#b9bcc4 48%,#575a63)' },
  { id: 'rose', name: 'Розовое золото', note: 'розовое золото', css: 'radial-gradient(circle at 35% 28%,#ffe3d6,#dc8a6c 48%,#73341f)' },
]
export const gems = [
  { id: 'emerald', name: 'Изумруд', extra: 0, c: ['#8dffc0', '#0c8f48', '#02351a'] },
  { id: 'ruby', name: 'Рубин', extra: 4000000, c: ['#ff9aa5', '#c00a24', '#48020b'] },
  { id: 'diamond', name: 'Бриллиант', extra: 14000000, c: ['#ffffff', '#b9c6d6', '#5c6a7c'] },
]
export const sizes = [{ id: 'S', cm: '15 см' }, { id: 'M', cm: '16,5 см' }, { id: 'L', cm: '18 см' }]
export const pieces = [
  { id: 'gyurza', name: 'Браслет «Гюрза»', price: 58000000, note: 'Жёлтое золото, изумруд', img: 'cuff.jpg', alt: 'Золотой браслет-змея с изумрудными глазами на красном шёлке' },
  { id: 'efa', name: 'Кольцо «Эфа»', price: 19500000, note: 'Белое золото, рубин', img: 'ring.jpg', alt: 'Кольцо-змея из белого золота с рубиновыми глазами на светлом камне' },
  { id: 'kobra', name: 'Кольцо «Кобра»', price: 24000000, note: 'Розовое золото, бриллиант', img: 'coil.jpg', alt: 'Кольцо-спираль в виде змеи из розового золота на чёрном камне' },
]
export const money = (n) => n.toLocaleString('ru-RU') + ' сум'
export const cuffPrice = (gem) => pieces[0].price + gems.find((g) => g.id === gem).extra
