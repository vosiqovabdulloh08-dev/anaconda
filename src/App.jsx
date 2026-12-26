import { useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useGSAP } from '@gsap/react'
import Lenis from 'lenis'
import { createStage, CAM } from './scene.js'
import { metals, gems, sizes, pieces, money, cuffPrice } from './data.js'
import GlareHover from './GlareHover.jsx'

gsap.registerPlugin(ScrollTrigger, useGSAP)
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
const find = (list, id) => list.find((x) => x.id === id)

function Gem({ id }) {
  const [a, b, c] = find(gems, id).c
  return <svg viewBox="0 0 40 48" aria-hidden="true"><ellipse cx="20" cy="24" rx="19" ry="23" fill={c} />
    {Array.from({ length: 16 }, (_, i) => { const p = (k, r) => { const t = k / 16 * Math.PI * 2 - Math.PI / 2; return `${20 + Math.cos(t) * 18 * r},${24 + Math.sin(t) * 22 * r}` }
      return <g key={i}><polygon points={`${p(i, 1)} ${p(i + 1, 1)} ${p(i + 0.5, 0.56)}`} fill={i % 3 ? b : a} opacity={0.45 + ((i * 7) % 5) / 9} /><polygon points={`${p(i + 0.5, 0.56)} ${p(i + 1.5, 0.56)} ${p(i + 1, 1)}`} fill={i % 4 ? b : c} opacity="0.8" /></g> })}
    <ellipse cx="20" cy="24" rx="10" ry="12.4" fill={b} /><path d="M12 19Q17 11 26 14L18 25Z" fill={a} opacity="0.75" /></svg>
}

// Ряд кнопок, где выбран один вариант
function Pick({ label, value, name, list, onPick, render, cls }) {
  return <div className="pick"><span className="pick-label" id={'l-' + cls}>{label}</span><div>
    <span className="pick-value" aria-live="polite">{name}</span>
    <div className={'pick-row ' + cls} role="group" aria-labelledby={'l-' + cls}>{list.map((x) => <button key={x.id} type="button" aria-pressed={x.id === value} aria-label={x.name || `${x.id}, ${x.cm}`} title={x.name || x.cm} onClick={() => onPick(x.id)}>{render(x)}</button>)}</div>
  </div></div>
}

export default function App() {
  const canvas = useRef(), root = useRef(), stage = useRef(), lenis = useRef(), bagDlg = useRef(), pad = useRef(), backTo = useRef()
  const [ready, setReady] = useState(false), [fail, setFail] = useState(false)
  const [metal, setMetal] = useState('yellow'), [gem, setGem] = useState('emerald'), [size, setSize] = useState('M')
  const [bag, setBag] = useState([]), [checkout, setCheckout] = useState(false), [placed, setPlaced] = useState(false), [gift, setGift] = useState(false)
  const [side, setSide] = useState('front')
  const total = bag.reduce((s, x) => s + x.price * x.n, 0), count = bag.reduce((s, x) => s + x.n, 0)

  // запуск 3D
  useEffect(() => {
    let dead = false, tick
    createStage(canvas.current).then((s) => {
      if (dead) return s.renderer.dispose()
      stage.current = s; if (import.meta.env.DEV) window.stage = s
      tick = (t) => s.frame(t); gsap.ticker.add(tick); setReady(true)
    }).catch((e) => { console.error(e); setFail(true) })
    return () => { dead = true; gsap.ticker.remove(tick) }
  }, [])

  // плавная прокрутка и GSAP на одних часах
  useEffect(() => {
    if (calm) return
    const l = lenis.current = new Lenis({ autoRaf: false, lerp: 0.085 }), raf = (t) => l.raf(t * 1000)
    l.on('scroll', ScrollTrigger.update); gsap.ticker.add(raf); gsap.ticker.lagSmoothing(0)
    return () => { gsap.ticker.remove(raf); l.destroy() }
  }, [])

  useGSAP(() => {
    if (!ready) return
    const { st, setVisible } = stage.current, wide = innerWidth > innerHeight
    // появление
    if (!calm && scrollY < 50) {
      gsap.from('.hero-title span', { yPercent: 105, duration: 1.5, ease: 'expo.out', stagger: 0.07 })
      gsap.from(st, { py: 9, pz: 40, duration: 2.4, ease: 'expo.out' })
    }
    const tl = gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: '.story', start: 'top top', end: 'bottom bottom', scrub: calm ? true : 0.6 } })
    const cam = (k, d, at, ease = 'power2.inOut') => tl.to(st, { ...CAM[k], duration: d, ease, immediateRender: false }, at)
    // 0–2: змея поворачивается и становится золотой
    cam(wide ? 'side' : 'sideTall', 1.7, 0); tl.to('.hero-title', { opacity: 0, scale: 1.12, duration: 0.8 }, 0).to('.hero-ui', { autoAlpha: 0, duration: 0.35 }, 0)
      .to(st, { gold: 1, duration: 1.7, ease: 'sine.inOut' }, 0.45)
    // 2–4: сворачивается в браслет на руке
    cam('macro', 1.5, 2); tl.to(st, { m: 1, duration: 1.45, ease: 'power1.inOut' }, 2).to(st, { live: 0, rim: 0.7, duration: 1 }, 2).to(st, { fog: 0, duration: 1.2 }, 1.2).to(st, { env: 0.55, sun: 2.5, duration: 1.4 }, 2).to(st, { arm: 1, duration: 0.45 }, 2.85)
    cam('wrist', 1.6, 3.7); tl.to(st, wide ? { shift: -0.09, duration: 1.6 } : { shiftY: 0.12, duration: 1.6 }, 3.7)
      .fromTo('.wrist-ui', { autoAlpha: 0, y: 26 }, { autoAlpha: 1, y: 0, duration: 0.45, ease: 'power2.out' }, 5.05).to('.wrist-ui', { autoAlpha: 0, duration: 0.3 }, 5.95)
    // 6–9: соскальзывает с руки, распрямляется, фон светлеет
    cam('wave', 1.6, 6.1, 'power1.inOut'); tl.to(st, { arm: 0, duration: 0.55 }, 6.15).to(st, { m: 2, duration: 1.5, ease: 'power1.inOut' }, 6.1).to(st, { shift: 0, shiftY: 0, duration: 1 }, 6.1)
      .fromTo('.ivory', { '--p': '-40%' }, { '--p': '110%', duration: 1.5 }, 6.7).to(st, { env: 1, rim: 0, sun: 2.2, duration: 1.2 }, 6.7).to('.top', { '--ink': '#24070b', duration: 0.4 }, 7.6)
    cam('shop', 1.4, 8.1); tl.to(st, { m: 3, duration: 1.6, ease: 'power1.inOut' }, 7.9).to(st, { polish: 1, duration: 0.7 }, 8.7).to(st, { shadow: 1, duration: 0.7 }, 8.9)
      .to(st, wide ? { shift: 0.14, duration: 1.2, ease: 'power2.inOut' } : { shiftY: 0.2, duration: 1.2, ease: 'power2.inOut' }, 8.3)
      .fromTo('.shop-ui', { autoAlpha: 0, x: wide ? 40 : 0, y: wide ? 0 : 40 }, { autoAlpha: 1, x: 0, y: 0, duration: 0.5, ease: 'power2.out' }, 9.1)
      .to({}, { duration: 0.9 }, 9.6)
    const cover = (on) => { setVisible(!on); root.current.querySelector('.top').classList.toggle('solid', on) }   // коллекция закрыла змею: рисовать её незачем
    ScrollTrigger.create({ trigger: '.collection', start: 'top top', onEnter: () => cover(true), onLeaveBack: () => cover(false) })
    ScrollTrigger.refresh()
  }, { scope: root, dependencies: [ready] })

  useEffect(() => { if (ready) stage.current.setMetal(metal) }, [metal, ready])
  useEffect(() => { if (ready) stage.current.setGem(gem) }, [gem, ready])

  const goto = (where) => {
    const story = root.current.querySelector('.story'), end = story.offsetHeight - innerHeight
    const y = where === 'shop' ? end : where === 'top' ? 0 : root.current.querySelector('.collection').offsetTop
    if (lenis.current) lenis.current.scrollTo(y, { duration: where === 'collection' ? 1.4 : 3.2 }); else scrollTo(0, y)
  }

  // ---------- вращение браслета ----------
  const look = (to, name) => {
    const v = stage.current.view, turn = Math.PI * 2; v.vy = 0
    v.yaw = ((v.yaw + Math.PI) % turn + turn) % turn - Math.PI
    gsap.to(v, { yaw: 0, pitch: 0, zoom: 1, stone: 0, ...to, duration: 1.2, ease: 'power3.inOut', overwrite: true }); setSide(name)
  }
  const zoom = (k) => { const v = stage.current.view; gsap.to(v, { zoom: Math.min(2.2, Math.max(0.8, v.zoom * k)), duration: 0.5, overwrite: 'auto' }) }
  const grab = (e) => { const v = stage.current?.view; if (!v) return; gsap.killTweensOf(v); if (v.stone) gsap.to(v, { stone: 0, duration: 0.6 }); v.drag = { x: e.clientX, y: e.clientY }; e.currentTarget.setPointerCapture(e.pointerId); setSide('') }
  const drag = (e) => { const v = stage.current?.view; if (!v?.drag) return; const dx = (e.clientX - v.drag.x) * 0.008; v.yaw += dx; v.vy = dx; v.pitch = Math.max(-0.9, Math.min(0.9, v.pitch + (e.clientY - v.drag.y) * 0.005)); v.drag = { x: e.clientX, y: e.clientY } }
  const drop = () => { if (stage.current) stage.current.view.drag = null }
  const keys = (e) => { const v = stage.current?.view, d = { ArrowLeft: -0.3, ArrowRight: 0.3 }[e.key]; if (v && d) { e.preventDefault(); gsap.to(v, { yaw: v.yaw + d, duration: 0.3 }); setSide('') } }

  // ---------- корзина ----------
  const openBag = () => { bagDlg.current.showModal(); lenis.current?.stop() }
  const add = (item) => { setBag((b) => b.some((x) => x.key === item.key) ? b.map((x) => x.key === item.key ? { ...x, n: x.n + 1 } : x) : [...b, { ...item, n: 1 }]); setPlaced(false); openBag() }
  const addCuff = () => add({ key: `gyurza-${metal}-${gem}-${size}`, name: pieces[0].name, note: `${find(metals, metal).name}, ${find(gems, gem).name.toLowerCase()}, размер ${size}`, price: cuffPrice(gem), img: 'cuff.jpg', metal, gem })
  const addPiece = (p) => add({ key: p.id, name: p.name, note: p.note, price: p.price, img: p.img })
  const less = (key) => setBag((b) => b.map((x) => x.key === key ? { ...x, n: x.n - 1 } : x).filter((x) => x.n))

  // ---------- оформление: браслет сползает и становится ручкой пакета ----------
  const openCheckout = () => {
    const s = stage.current; bagDlg.current.close(); lenis.current?.stop(); setCheckout(true)
    const cuff = bag.find((x) => x.metal); if (s && cuff) { s.setMetal(cuff.metal); s.setGem(cuff.gem) }
    if (s) { s.shop.on = true; gsap.to(s.shop, { k: 1, duration: calm ? 0 : 2.3, ease: 'power2.inOut', overwrite: true }) }
  }
  const closeCheckout = () => {
    const s = stage.current; setCheckout(false); lenis.current?.start()
    if (s) { s.setMetal(metal); s.setGem(gem); gsap.to(s.shop, { k: 0, duration: calm ? 0 : 0.9, ease: 'power2.inOut', overwrite: true, onComplete: () => { s.shop.on = false } }) }
    if (placed) { setBag([]); setPlaced(false) }
  }
  useEffect(() => {
    if (!checkout) return
    backTo.current?.focus()
    const esc = (e) => e.key === 'Escape' && closeCheckout(); addEventListener('keydown', esc); return () => removeEventListener('keydown', esc)
  }, [checkout, placed, metal, gem])

  return <div ref={root} className={(ready ? 'ready' : '') + (checkout ? ' paying' : '')}>
    <div className="bg red" /><div className="bg ivory" />
    <h1 className="hero-title" aria-label="Гюрза">{[...'ГЮРЗА'].map((c, i) => <i key={i} aria-hidden="true"><span>{c}</span></i>)}</h1>
    <canvas ref={canvas} aria-hidden="true" />
    {!ready && <p className="loading" role="status">{fail ? 'Браузер не смог запустить 3D. Включите аппаратное ускорение в настройках и обновите страницу.' : 'Змея просыпается…'}</p>}

    <div className="page" inert={checkout}>
      <header className="top">
        <button className="logo" onClick={() => goto('top')}>Гюрза</button>
        <nav aria-label="Разделы"><button onClick={() => goto('shop')}>Собрать браслет</button><button onClick={() => goto('collection')}>Коллекция</button></nav>
        <button className="bag-btn" onClick={openBag}>Корзина <b aria-label={`${count} шт.`}>{count}</b></button>
      </header>

      <main>
        <section className="story">
          <div className="hud">
            <div className="hero-ui">
              <div className="stones"><p aria-live="polite">{find(gems, gem).name}</p><div role="group" aria-label="Цвет глаз">{gems.map((g) => <button key={g.id} aria-pressed={g.id === gem} aria-label={g.name} title={g.name} onClick={() => setGem(g.id)}><Gem id={g.id} /></button>)}</div></div>
              <p className="hint">Листайте, и она станет золотой</p>
              <button className="btn light" onClick={() => goto('shop')}>Собрать браслет</button>
            </div>
            <div className="wrist-ui">
              <h2>Браслет «Гюрза»</h2><p>Золото 750 пробы и два изумруда. Обвивает запястье и держится без застёжки.</p>
              <button className="btn light" onClick={() => goto('shop')}>Собрать свой</button>
            </div>
            <div className="shop-ui" id="shop">
              <div className="pad" ref={pad} role="img" tabIndex="0" aria-label="Браслет в 3D. Вращайте мышью, пальцем или стрелками влево и вправо" onPointerDown={grab} onPointerMove={drag} onPointerUp={drop} onPointerCancel={drop} onKeyDown={keys} />
              <form className="config" onSubmit={(e) => { e.preventDefault(); addCuff() }}>
                <h2>«Гюрза»</h2><p className="price" aria-live="polite">{money(cuffPrice(gem))}</p>
                <Pick cls="metal" label="Металл" name={find(metals, metal).name} value={metal} list={metals} onPick={setMetal} render={(m) => <span style={{ background: m.css }} />} />
                <Pick cls="gem" label="Глаза" name={find(gems, gem).name} value={gem} list={gems} onPick={setGem} render={(g) => <Gem id={g.id} />} />
                <Pick cls="size" label="Размер" name={`Запястье ${find(sizes, size).cm}`} value={size} list={sizes} onPick={setSize} render={(s) => s.id} />
                <button className="btn deep">В корзину</button>
              </form>
              <div className="views" role="group" aria-label="Ракурс">
                <span>Вращайте</span>
                {[['front', 'Спереди', {}], ['side', 'Сбоку', { yaw: -1.15 }], ['back', 'Сзади', { yaw: Math.PI }], ['stone', 'Камень', { stone: 1 }]].map(([id, t, to]) => <button key={id} aria-pressed={side === id} onClick={() => look(to, id)}>{t}</button>)}
                <button aria-label="Отдалить" onClick={() => zoom(1 / 1.25)}>−</button><button aria-label="Приблизить" onClick={() => zoom(1.25)}>+</button>
              </div>
            </div>
          </div>
        </section>

        <section className="collection">
          <div className="col-head"><h2>Три змеи Узбекистана</h2><p>Гюрза, эфа и кобра живут в наших предгорьях и песках. Каждая стала украшением.</p></div>
          <div className="cards">{pieces.map((p) => <article key={p.id} className={'card ' + p.id}>
            <GlareHover width="100%" height="auto" borderRadius="0" glareOpacity={0.35} glareAngle={-55} glareSize={38} transitionDuration={1100}><img src={p.img} alt={p.alt} loading="lazy" width="1200" height="1500" /></GlareHover>
            <div className="card-line"><h3>{p.name}</h3><span>{money(p.price)}</span></div><p>{p.note}</p>
            <button className="link" onClick={() => p.id === 'gyurza' ? goto('shop') : addPiece(p)}>{p.id === 'gyurza' ? 'Собрать свой' : 'В корзину'}</button>
          </article>)}</div>
          <footer><span className="logo">Гюрза</span><p>Учебный проект: бренд, цены и украшения придуманы. Рука сделана в MakeHuman (CC0).</p><button className="link" onClick={() => goto('top')}>К началу</button></footer>
        </section>
      </main>
    </div>

    <dialog ref={bagDlg} className="bag" aria-labelledby="bag-t" onClose={() => { if (!stage.current?.shop.on) lenis.current?.start() }} onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}>
      <div className="bag-in" data-lenis-prevent>
        <div className="bag-top"><h2 id="bag-t">Корзина</h2><button className="x" aria-label="Закрыть корзину" onClick={() => bagDlg.current.close()}>×</button></div>
        {bag.length === 0 ? <><p>Пока пусто. Начните с браслета: выберите металл и цвет глаз.</p><button className="btn deep" onClick={() => { bagDlg.current.close(); goto('shop') }}>Собрать браслет</button></>
          : <><Lines bag={bag} less={less} /><p className="sum"><span>Итого</span><span>{money(total)}</span></p><button className="btn deep" onClick={openCheckout}>Оформить заказ</button></>}
      </div>
    </dialog>

    <div className="sunlit" aria-hidden="true"><i /></div>
    <section className="checkout" role="dialog" aria-modal="true" aria-labelledby="co-t" inert={!checkout} data-lenis-prevent>
      <button ref={backTo} className="link" onClick={closeCheckout}>{placed ? 'Вернуться на сайт' : 'Назад к украшениям'}</button>
      {placed ? <><h2 id="co-t">Почти по-настоящему</h2><p>Это учебный магазин, поэтому заказ никуда не отправлен и деньги не списаны.</p></>
        : <><h2 id="co-t">Оформление</h2><Lines bag={bag} />
          <p className="row"><span>Доставка по Узбекистану</span><span>Бесплатно</span></p>
          <div className="row"><label><input type="checkbox" checked={gift} onChange={(e) => setGift(e.target.checked)} /> Добавить открытку</label></div>
          {gift && <textarea aria-label="Текст открытки" maxLength="200" rows="3" placeholder="Что написать?" />}
          <p className="sum"><span>Итого</span><span>{money(total)}</span></p>
          <button className="btn deep" onClick={() => setPlaced(true)}>Подтвердить заказ</button></>}
    </section>
  </div>
}

function Lines({ bag, less }) {
  return <ul className="lines">{bag.map((x) => <li key={x.key}><img src={x.img} alt="" /><div><b>{x.name}{x.n > 1 ? `, ${x.n} шт.` : ''}</b><p>{x.note}</p>{less && <button className="link" onClick={() => less(x.key)}>Убрать</button>}</div><span>{money(x.price * x.n)}</span></li>)}</ul>
}
