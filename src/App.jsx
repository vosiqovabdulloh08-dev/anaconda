import { useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useGSAP } from '@gsap/react'
import Lenis from 'lenis'
import { createStage } from './scene.js'
import { metals, gems, forms, price, snakes, steps } from './data.js'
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
    <div className={'pick-row ' + cls} role="group" aria-labelledby={'l-' + cls}>{list.map((x) => <button key={x.id} type="button" aria-pressed={x.id === value} aria-label={x.name} title={x.name} onClick={() => onPick(x.id)}>{render(x)}</button>)}</div>
  </div></div>
}

export default function App() {
  const root = useRef(), canvas = useRef(), stage = useRef(), lenis = useRef()
  const [ready, setReady] = useState(false), [fail, setFail] = useState(false)
  const [metal, setMetal] = useState('yellow'), [gem, setGem] = useState('emerald'), [form, setForm] = useState('cuff')
  const [side, setSide] = useState('front'), [wire, setWire] = useState(false)

  // запуск 3D
  useEffect(() => {
    let dead = false, tick
    createStage(canvas.current, () => { gsap.ticker.remove(tick); setReady(false); setFail(true) }).then((s) => {
      if (dead) return s.renderer.dispose()
      stage.current = s; if (import.meta.env.DEV) window.stage = s
      tick = (t) => s.frame(t); gsap.ticker.add(tick); setReady(true)
    }).catch((e) => { console.error(e); setFail(true) })
    return () => { dead = true; gsap.ticker.remove(tick) }
  }, [])

  // плавная прокрутка и GSAP на одних часах
  useEffect(() => {
    if (calm) return
    const l = lenis.current = new Lenis({ autoRaf: false, lerp: 0.075 }), raf = (t) => l.raf(t * 1000)
    l.on('scroll', ScrollTrigger.update); gsap.ticker.add(raf); gsap.ticker.lagSmoothing(0)
    return () => { gsap.ticker.remove(raf); l.destroy() }
  }, [])

  useGSAP(() => {
    if (!ready) return
    const { st, setVisible } = stage.current, wide = innerWidth > innerHeight
    // появление
    if (!calm && scrollY < 50) {
      gsap.from('.hero-title span', { yPercent: 105, duration: 1.5, ease: 'expo.out', stagger: 0.07 })
      gsap.from(st, { intro: 1, duration: 2.4, ease: 'expo.out' })
    }
    const tl = gsap.timeline({ defaults: { ease: 'sine.inOut' }, scrollTrigger: { trigger: '.story', start: 'top top', end: 'bottom bottom', scrub: calm ? true : 1.1 } })
    tl.to(st, { t: 10.5, duration: 10.5, ease: 'none' }, 0)
    // 0–2: змея поворачивается и становится золотой
    tl.to('.hero-title', { opacity: 0, scale: 1.12, duration: 0.9 }, 0).to('.hero-ui', { autoAlpha: 0, duration: 0.4 }, 0).to(st, { gold: 1, duration: 1.8 }, 0.45)
    // 2–4: рука въезжает в кадр, змея обвивает запястье
      .to(st, { m: 1, duration: 1.8 }, 1.8).to(st, { live: 0, rim: 0.7, duration: 1.2 }, 1.9).to(st, { fog: 0, duration: 1.3 }, 1.1).to(st, { env: 0.55, sun: 2.5, duration: 1.8 }, 1.9).to(st, { arm: 1, duration: 1.2, ease: 'power2.out' }, 2.75)
      .to(st, wide ? { shift: -0.09, duration: 1.8 } : { shiftY: 0.12, duration: 1.8 }, 3.5)
      .fromTo('.wrist-ui', { autoAlpha: 0, y: 26 }, { autoAlpha: 1, y: 0, duration: 0.5, ease: 'power2.out' }, 4.9).to('.wrist-ui', { autoAlpha: 0, duration: 0.35 }, 5.95)
    // 6–9.5: рука уходит, змея распрямляется, фон светлеет, змея сворачивается в украшение
      .to(st, { arm: 0, duration: 1.4, ease: 'sine.in' }, 5.95).to(st, { m: 2, duration: 1.8 }, 6.1).to(st, { shift: 0, shiftY: 0, duration: 1.3 }, 6.1)
      .fromTo('.ivory', { '--p': '-40%' }, { '--p': '110%', duration: 1.8 }, 6.6).to(st, { env: 1, rim: 0, sun: 2.2, duration: 1.8 }, 6.5).to('.top', { '--ink': '#0b1a13', duration: 0.5 }, 7.6)
      .to(st, { m: 3, duration: 1.7 }, 7.9).to(st, { polish: 1, duration: 0.8 }, 8.7).to(st, { shadow: 1, duration: 0.8 }, 8.9)
      .to(st, wide ? { shift: innerWidth / innerHeight < 1.5 ? 0.18 : 0.14, duration: 1.4 } : { shiftY: 0.2, duration: 1.4 }, 8.2)
      .fromTo('.shop-ui', { autoAlpha: 0, x: wide ? 40 : 0, y: wide ? 0 : 40 }, { autoAlpha: 1, x: 0, y: 0, duration: 0.5, ease: 'power2.out' }, 9.2)
    if (import.meta.env.DEV) window.tl = tl
    const cover = (on) => { setVisible(!on); root.current.querySelector('.top').classList.toggle('solid', on) }   // коллекция закрыла змею: рисовать её незачем
    ScrollTrigger.create({ trigger: '.collection', start: 'top top', onEnter: () => cover(true), onLeaveBack: () => cover(false) })
    ScrollTrigger.refresh()
  }, { scope: root, dependencies: [ready] })

  useEffect(() => { if (ready) stage.current.setMetal(metal) }, [metal, ready])
  useEffect(() => { if (ready) stage.current.setGem(gem) }, [gem, ready])

  useEffect(() => { if (ready) stage.current.setForm(form) }, [form, ready])
  useEffect(() => { if (ready) stage.current.setWire(wire) }, [wire, ready])

  const goto = (where) => {
    const story = root.current.querySelector('.story'), end = story.offsetHeight - innerHeight
    const y = where === 'shop' ? end : where === 'top' ? 0 : root.current.querySelector('#' + where).getBoundingClientRect().top + scrollY - 110
    if (lenis.current) lenis.current.scrollTo(y, { duration: where === 'shop' || where === 'top' ? 3.2 : 1.8 }); else scrollTo(0, y)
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

  const pickForm = (id) => { setForm(id); look({}, 'front') }
  const save = async () => {
    const a = document.createElement('a'); a.href = URL.createObjectURL(await stage.current.shot()); a.download = `anaconda-${form}-${metal}-${gem}.png`
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }

  return <div ref={root} className={ready ? 'ready' : ''}>
    <div className="bg red" /><div className="bg ivory" />
    <h1 className="hero-title" aria-label="Анаконда">{[...'АНАКОНДА'].map((c, i) => <i key={i} aria-hidden="true"><span>{c}</span></i>)}</h1>
    <canvas ref={canvas} aria-hidden="true" />
    {!ready && <p className="loading" role="status">{fail ? 'Видеокарта не справилась с 3D. Закройте тяжёлые программы и обновите страницу. Если не помогло, включите аппаратное ускорение в настройках браузера.' : 'Змея просыпается…'}</p>}

    <div className="page">
      <header className="top">
        <button className="logo" onClick={() => goto('top')}>Анаконда</button>
        <nav aria-label="Разделы"><button onClick={() => goto('shop')}>Мастерская</button><button onClick={() => goto('snakes')}>Три гиганта</button><button onClick={() => goto('how')}>Как сделано</button></nav>
      </header>

      <main>
        <section className="story">
          <div className="hud">
            <div className="hero-ui">
              <div className="stones"><p aria-live="polite">{find(gems, gem).name}</p><div role="group" aria-label="Цвет глаз">{gems.map((g) => <button key={g.id} aria-pressed={g.id === gem} aria-label={g.name} title={g.name} onClick={() => setGem(g.id)}><Gem id={g.id} /></button>)}</div></div>
              <p className="hint">Листайте, и она станет золотой</p>
              <p className="sign" lang="en">Directed by Abdullah<br />Made by Abdullah</p>
              <button className="btn light" onClick={() => goto('shop')}>В мастерскую</button>
            </div>
            <div className="wrist-ui">
              <h2>Браслет «Анаконда»</h2><p>Мужской, из жёлтого золота. Обвивает запястье и держится без застёжки.</p><p className="price"><b>{price('cuff', gem)}</b> Цена вымышленная</p>
            </div>
            <div className="shop-ui" id="shop">
              <div className="pad" role="img" tabIndex="0" aria-label="Золотая змея в 3D. Вращайте мышью, пальцем или стрелками влево и вправо" onPointerDown={grab} onPointerMove={drag} onPointerUp={drop} onPointerCancel={drop} onKeyDown={keys} />
              <div className="config">
                <h2>Мастерская</h2><p className="price" aria-live="polite"><b>{price(form, gem)}</b> Цена вымышленная</p>
                <Pick cls="form" label="Форма" name="Змея перевьётся сама" value={form} list={forms} onPick={pickForm} render={(f) => f.name} />
                <Pick cls="metal" label="Металл" name={find(metals, metal).name} value={metal} list={metals} onPick={setMetal} render={(m) => <span style={{ background: m.css }} />} />
                <Pick cls="gem" label="Глаза" name={find(gems, gem).name} value={gem} list={gems} onPick={setGem} render={(g) => <Gem id={g.id} />} />
                <label className="wire"><input type="checkbox" checked={wire} onChange={(e) => setWire(e.target.checked)} /> Показать сетку модели</label>
                <button className="btn deep" onClick={save}>Сохранить снимок</button>
              </div>
              <div className="views" role="group" aria-label="Ракурс">
                <span>Вращайте</span>
                {[['front', 'Спереди', {}], ['side', 'Сбоку', { yaw: -1.15 }], ['back', 'Сзади', { yaw: Math.PI }], ...(form === 'cuff' ? [['stone', 'Глаза', { stone: 1 }]] : [])].map(([id, t, to]) => <button key={id} aria-pressed={side === id} onClick={() => look(to, id)}>{t}</button>)}
                <button aria-label="Отдалить" onClick={() => zoom(1 / 1.25)}>−</button><button aria-label="Приблизить" onClick={() => zoom(1.25)}>+</button>
              </div>
            </div>
          </div>
        </section>

        <section className="collection">
          <div className="col-head" id="snakes"><h2>Три гиганта</h2><p>Самая тяжёлая, самая длинная и самая длинная из ядовитых.</p></div>
          <div className="cards">{snakes.map((p) => <article key={p.id} className={'card ' + p.id}>
            <GlareHover width="100%" height="auto" borderRadius="0" glareOpacity={0.35} glareAngle={-55} glareSize={38} transitionDuration={1100}><img src={p.img} alt={p.alt} loading="lazy" width="1200" height="1500" /></GlareHover>
            <h3>{p.name}</h3><p className="latin" lang="la">{p.latin}</p><p>{p.text}</p>
          </article>)}</div>
          <div className="how" id="how"><h2>Как это сделано</h2><dl>{steps.map((x) => <div key={x.name}><dt>{x.name}</dt><dd>{x.text}</dd></div>)}</dl></div>
          <footer><span className="logo">Анаконда</span><p>Учебный проект Абдуллоха. Украшения и цены придуманы, купить их нельзя. Three.js, GSAP, Lenis, React. Рука собрана из MakeHuman (CC0).</p><p className="sign" lang="en">Directed by Abdullah<br />Made by Abdullah</p><button className="link" onClick={() => goto('top')}>К началу</button></footer>
        </section>
      </main>
    </div>
  </div>
}
