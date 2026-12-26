// Раскадровка для проверки переходов: в консоли сайта (npm run dev) → (await import('/tools/sheet.js')).sheet([2, 2.5, 3])
export async function sheet(times, name = 'sheet', w = 480, h = 300, cols = 4, film = false) {
  const { stage, tl } = window, src = stage.renderer.domElement, c = document.createElement('canvas'), x = c.getContext('2d')
  c.width = w * cols; c.height = h * Math.ceil(times.length / cols); x.fillStyle = '#6a2a30'; x.fillRect(0, 0, c.width, c.height); x.font = '20px sans-serif'
  tl.scrollTrigger.disable(false)
  for (const [i, t] of times.entries()) {
    tl.progress(t / tl.duration()); await new Promise((r) => setTimeout(r, 60)); stage.frame(performance.now() / 1000)
    const k = Math.max(w / src.width, h / src.height), W = w / k, H = h / k, X = i % cols * w, Y = Math.floor(i / cols) * h
    if (film) {   // для превью в README: фон как на сайте, без подписей
      const g = x.createRadialGradient(X + w / 2, Y + h * 0.46, 0, X + w / 2, Y + h * 0.46, w * 0.62); g.addColorStop(0, '#b01022'); g.addColorStop(0.4, '#780a17'); g.addColorStop(1, '#220207')
      x.globalAlpha = 1; x.fillStyle = g; x.fillRect(X, Y, w, h); x.globalAlpha = Math.min(1, Math.max(0, (t - 6.6) / 1.5)); x.fillStyle = '#f9f2ed'; x.fillRect(X, Y, w, h); x.globalAlpha = 1
    }
    x.drawImage(src, (src.width - W) / 2, (src.height - H) / 2, W, H, X, Y, w, h); if (!film) { x.fillStyle = '#fff'; x.fillText(t, X + 8, Y + 24) }
  }
  tl.scrollTrigger.enable(false)
  const b = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.88)); await fetch('/save/' + name, { method: 'POST', body: b }); return b.size
}
