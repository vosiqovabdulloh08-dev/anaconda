import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import gsap from 'gsap'
import handData from './hand.glb?inline'   // рука вшита в код: отдельный .glb не все хостинги отдают
import { createSnake, POSES } from './snake.js'
import { studioEnvs } from './env.js'
import { smooth } from './shape.js'

const V3 = THREE.Vector3
export const METALS = { yellow: '#f0b75c', white: '#dfe1e6', rose: '#e39270' }
export const GEMS = { emerald: '#0fb35a', ruby: '#e0102c', diamond: '#cfe2f5' }

// Камера: откуда смотрим, куда, наклон
const key = (pos, at, up = [0, 1, 0]) => ({ px: pos[0], py: pos[1], pz: pos[2], ax: at[0], ay: at[1], az: at[2], ux: up[0], uy: up[1], uz: up[2] })
function around(dir, dist, at, roll) {
  const d = new V3(...dir).normalize(), up = new V3(0, 0, -1).applyAxisAngle(d, roll * Math.PI / 180)
  return key(d.multiplyScalar(dist).add(new V3(...at)).toArray(), at, up.toArray())
}
const H = POSES.cuff.ps[8]
export const CAM = {
  hero: key([-0.6, 2.2, 23], [1.1, -2.1, 0]),
  side: key([12.5, 2.4, 11], [2, -0.4, 0.6]),
  sideTall: key([12.5, 2.4, 11], [0.6, -1.6, 3.4]),
  macro: around([-0.72, 0.68, 0.12], 26, [H.x + 1.5, H.y - 0.3, H.z - 1.5], -40),
  wrist: around([-0.62, 0.78, 0.2], 132, [0, -1, -4], -58),
  wave: key([0, 5, 88], [0, 0, 0]),
  shop: key([-4, 5, 52], [0, 0, 0]),
  stone: key([H.x - 6, H.y - 5, H.z + 13], [H.x + 0.9, H.y + 0.1, H.z]),
  bag: key([-14, 3, 104], [0, -7.5, 0]),
}

const noise = /* glsl */`float nh(vec3 p){ return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453); }
float nn(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(nh(i),nh(i+vec3(1,0,0)),f.x),mix(nh(i+vec3(0,1,0)),nh(i+vec3(1,1,0)),f.x),f.y),mix(mix(nh(i+vec3(0,0,1)),nh(i+vec3(1,0,1)),f.x),mix(nh(i+vec3(0,1,1)),nh(i+vec3(1,1,1)),f.x),f.y),f.z); }`
// общий приём: цвет и мелкий рельеф из шума по координатам предмета
export function noisy(mat, color, bump) {
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO = position;')
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;\n' + noise)
      .replace('#include <color_fragment>', color)
      .replace('#include <normal_fragment_maps>', `{ float b = ${bump}; vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1);
        normal = normalize(abs(det)*normal - sign(det)*(dFdx(b)*r1 + dFdy(b)*r2)); }`)
  }
  mat.customProgramCacheKey = () => color + bump
  return mat
}

function sleeve() {
  // шёлковый рукав: труба вокруг предплечья со складками
  const g = new THREE.CylinderGeometry(1, 1, 1, 220, 160, true), p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getZ(i), p.getX(i)), t = 0.5 - p.getY(i)
    const fold = 0.075 * Math.sin(a * 5 + t * 9 + 1.6 * Math.sin(a * 2 + t * 5)) + 0.06 * Math.sin(a * 3 - t * 13 + 2 * Math.sin(a + t * 3)) + 0.03 * Math.sin(a * 9 + t * 16 + 1.8 * Math.sin(t * 14 + a)) + 0.012 * Math.sin(a * 17 - t * 22 + 2 * Math.sin(a * 3))
    const r = (1.12 + 0.42 * Math.sqrt(t) + fold * (0.5 + 1.2 * t)) * (1 - 0.13 * smooth(0.035, 0, t))
    p.setXYZ(i, Math.cos(a) * r * 12.4, 20 + t * 78 + 2.4 * Math.sin(a + 0.7) + 1.4 * Math.sin(a * 3), Math.sin(a) * r * 11)
  }
  g.computeVertexNormals()
  return g
}

export function makeBag() {
  const g = new THREE.Group(), W = 25, Ht = 27, D = 9
  const leather = noisy(new THREE.MeshPhysicalMaterial({ color: '#5a0712', roughness: 0.55, sheen: 0.4, sheenColor: '#a02030', sheenRoughness: 0.5 }),
    'diffuseColor.rgb *= 0.82 + 0.3*nn(vO*3.0);', '0.035*nn(vO*9.0) + 0.02*nn(vO*21.0)')
  const shape = new THREE.Shape(), r = 0.35, w = W / 2, h = Ht / 2
  shape.moveTo(-w + r, -h); shape.lineTo(w - r, -h); shape.quadraticCurveTo(w, -h, w, -h + r); shape.lineTo(w, h); shape.lineTo(-w, h); shape.lineTo(-w, -h + r); shape.quadraticCurveTo(-w, -h, -w + r, -h)
  const wall = (z) => { const m = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.25, bevelSize: 0.12, bevelThickness: 0.12, bevelSegments: 4 }), leather); m.position.z = z; return m }
  const side = (x) => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.3, Ht, D), leather); m.position.x = x; return m }
  const inside = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.4, D), new THREE.MeshStandardMaterial({ color: '#160104', roughness: 1 })); inside.rotation.x = -Math.PI / 2; inside.position.y = h - 3
  g.add(wall(D / 2 - 0.2), wall(-D / 2), side(-w + 0.1), side(w - 0.1), inside)
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256
  const x = c.getContext('2d'); x.fillStyle = '#fff'; x.font = '150px Oranienbaum'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.letterSpacing = '26px'; x.fillText('ГЮРЗА', 525, 132)
  const tex = new THREE.CanvasTexture(c); tex.anisotropy = 8
  const logo = new THREE.Mesh(new THREE.PlaneGeometry(17, 4.25), new THREE.MeshStandardMaterial({ color: '#f0b75c', metalness: 1, roughness: 0.32, alphaMap: tex, transparent: true })); logo.position.set(0, -1, D / 2 + 0.21)
  g.add(logo)
  g.traverse((o) => { if (o.isMesh && o !== logo) o.castShadow = o.receiveShadow = true })
  g.position.set(0, -h - 3.6, -1.4)
  return g
}

export async function createStage(canvas) {
  const small = matchMedia('(max-width: 800px)').matches, calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' })
  let dpr = Math.min(devicePixelRatio, small ? 1.75 : 2)
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.VSMShadowMap
  const scene = new THREE.Scene(), fog = scene.fog = new THREE.Fog('#560713', 20, 60), cam = new THREE.PerspectiveCamera(28, 1, 1, 400)
  const L = new THREE.TextureLoader(), base = import.meta.env.BASE_URL
  const [head, body, hand] = await Promise.all([L.loadAsync(base + 'head.png'), L.loadAsync(base + 'body.png'), new GLTFLoader().parseAsync(Uint8Array.from(atob(handData.split(',')[1]), (c) => c.charCodeAt(0)).buffer, ''), document.fonts.load('40px Oranienbaum', 'ГЮРЗА')])
  for (const t of [head, body]) { t.flipY = false; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.RepeatWrapping }
  const snake = createSnake({ textures: { head, body }, quality: small ? 0.65 : 1 }), spin = new THREE.Group()
  spin.add(snake.group); scene.add(spin)
  const envs = studioEnvs(renderer)

  const sun = new THREE.DirectionalLight('#fff', 2), rim = new THREE.DirectionalLight('#ff1420', 6)
  sun.castShadow = true; sun.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048); sun.shadow.radius = 9; sun.shadow.blurSamples = small ? 12 : 20; sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.12
  Object.assign(sun.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 1, far: 170 }); scene.add(sun, sun.target, rim)

  // рука
  const skin = noisy(new THREE.MeshPhysicalMaterial({ color: '#a06a4c', roughness: 0.52, transparent: true, opacity: 0, sheen: 0.3, sheenColor: '#ffa988', sheenRoughness: 0.45, specularIntensity: 0.55 }),
    `float bl = nn(vO*70.0)*0.6 + nn(vO*170.0)*0.4; diffuseColor.rgb *= mix(vec3(0.93,0.84,0.8), vec3(1.05,1.04,1.02), bl); diffuseColor.rgb *= mix(vec3(1.0), vec3(1.06,0.84,0.8), smoothstep(0.1,0.19,vO.y));`,
    '(0.022*nn(vO*vec3(1700.,1300.,1700.)) + 0.016*nn(vO*vec3(620.,1000.,620.))) * smoothstep(170.0, 22.0, length(vViewPosition))')
  const arm = new THREE.Group(), hm = hand.scene.getObjectByProperty('isMesh', true)
  hm.material = skin; hm.castShadow = hm.receiveShadow = true
  const holder = new THREE.Group(); holder.scale.setScalar(325); holder.add(hm); hm.position.set(0.0032, 0.024, 0.002)
  holder.rotation.x = -Math.PI / 2; arm.add(holder)
  const silk = new THREE.MeshPhysicalMaterial({ color: '#6a0513', roughness: 0.38, specularIntensity: 1, specularColor: '#ff7480', sheen: 0.45, sheenColor: '#e01c34', sheenRoughness: 0.35, side: THREE.DoubleSide, transparent: true, opacity: 0 })
  const sl = new THREE.Mesh(sleeve(), silk); sl.rotation.x = Math.PI / 2; sl.castShadow = sl.receiveShadow = true; arm.add(sl)
  arm.rotation.z = 0.62; scene.add(arm)

  const bag = makeBag(); scene.add(bag)
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(300, 300), new THREE.ShadowMaterial({ color: '#4a1c10', opacity: 0 })); wall.receiveShadow = true; scene.add(wall)

  // всё, что меняет прокрутка и кнопки, лежит в одном объекте
  const st = { ...CAM.hero, m: 0, gold: 0, env: 0, arm: 0, shift: 0, shiftY: 0, shadow: 0, live: 1, fog: 1, polish: 0, rim: 6, sun: 1.6 }
  const shop = { on: false, k: 0, ...CAM.bag }                    // сцена заказа, поверх прокрутки
  const view = { yaw: 0, pitch: 0, zoom: 1, stone: 0, vy: 0 }     // вращение украшения пальцем
  const mouse = { x: 0, y: 0, sx: 0, sy: 0 }
  addEventListener('pointermove', (e) => { mouse.x = e.clientX / innerWidth * 2 - 1; mouse.y = e.clientY / innerHeight * 2 - 1 })
  let w = 0, h = 0
  function resize() { w = innerWidth; h = canvas.clientHeight || innerHeight; renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); cam.aspect = w / h }
  resize(); addEventListener('resize', resize)

  const chain = ['hero', 'cuff', 'wave', 'cuff'], anchors = [0, 0.5, 0.42], pos = new V3(), at = new V3(), up = new V3(), b1 = new V3(), b2 = new V3()
  let slow = 0, last = 0, visible = true
  function frame(time) {
    if (!visible && shop.k === 0) return
    const dt = Math.min(0.1, time - last); last = time
    // если компьютер не тянет, честно снижаем чёткость, а не частоту кадров
    if (!document.hidden && dt > 0.03) { if (++slow > 50 && dpr > 1) { dpr = Math.max(1, dpr - 0.35); slow = 0; resize() } } else slow = Math.max(0, slow - 2)
    const ease = 1 - Math.exp(-dt * 5)
    mouse.sx += (mouse.x - mouse.sx) * ease; mouse.sy += (mouse.y - mouse.sy) * ease
    const i = Math.min(2, Math.floor(st.m)), k = Math.min(1, st.m - i), s = shop.k, alive = calm ? 0 : st.live * (1 - s)
    if (s > 0) snake.update({ from: 'cuff', to: 'handle', k: s, anchor: 0.35, time })
    else snake.update({ from: chain[i], to: chain[i + 1], k, anchor: anchors[i], time, alive, lookX: mouse.sx * 0.5 * st.live, lookY: mouse.sy * 0.28 * st.live })
    snake.U.uGold.value = Math.max(st.gold, s > 0 ? 1 : 0)
    const pl = Math.max(st.polish, s); snake.U.uPolish.value.set(23 + (1 - pl) * 12, 47 - (1 - pl) * 12)
    if (!view.drag) { view.yaw += view.vy; view.vy *= Math.exp(-dt * 3) }
    const free = smooth(2.9, 3, st.m) * (1 - s)
    spin.rotation.set(view.pitch * free, view.yaw * free, 0)
    // камера
    pos.set(st.px, st.py, st.pz); at.set(st.ax, st.ay, st.az); up.set(st.ux, st.uy, st.uz)
    if (free) { const z = view.stone * free; pos.lerp(b1.set(CAM.stone.px, CAM.stone.py, CAM.stone.pz), z); at.lerp(b2.set(CAM.stone.ax, CAM.stone.ay, CAM.stone.az), z); pos.sub(at).multiplyScalar(1 + (1 / view.zoom - 1) * free).add(at) }
    if (s) { pos.lerp(b1.set(shop.px, shop.py, shop.pz), s); at.lerp(b2.set(shop.ax, shop.ay, shop.az), s); up.lerp(b1.set(0, 1, 0), s) }
    if (!calm) { pos.x += mouse.sx * 0.35 * (1 - s); pos.y -= mouse.sy * 0.25 * (1 - s) }
    const asp = w / h
    cam.fov = asp > 1.45 ? 28 : 2 * Math.atan(Math.tan(14 * Math.PI / 180) * Math.pow(1.45 / asp, st.m < 0.02 && !s ? 0.42 : 0.8)) * 180 / Math.PI
    cam.position.copy(pos); cam.up.copy(up).normalize(); cam.lookAt(at)
    const sh = THREE.MathUtils.lerp(st.shift, shop.on || s ? 0.21 : st.shift, s), shY = THREE.MathUtils.lerp(st.shiftY, 0.27, s)
    if (asp > 1) cam.setViewOffset(w, h, sh * w, 0, w, h); else cam.setViewOffset(w, h, 0, shY * h, w, h)
    cam.updateProjectionMatrix()
    // свет и предметы
    fog.near = 21 + (1 - st.fog * (1 - s)) * 300; fog.far = fog.near + 24
    scene.environment = envs[Math.round(THREE.MathUtils.lerp(st.env, 1, s) * (envs.length - 1))]
    rim.intensity = st.rim * (1 - s); rim.position.set(10, 5, -9)
    sun.shadow.radius = 7 + 20 * Math.max(st.shadow, s * 0.4); b1.set(-14, 30, 58); if (st.arm > 0) b1.lerp(b2.set(-52, 30, 34), st.arm); if (s) b1.set(-30, 34, 52)
    sun.position.copy(b1); sun.intensity = THREE.MathUtils.lerp(st.sun, 3.2, s)
    arm.visible = st.arm > 0.002 && s === 0; skin.opacity = st.arm; silk.opacity = smooth(0.55, 1, st.arm); skin.transparent = silk.transparent = st.arm < 0.999
    bag.visible = s > 0.001; bag.position.y = -17.1 - (1 - s) * 60
    wall.visible = st.shadow > 0.01 || s > 0; wall.material.opacity = Math.max(st.shadow * 0.2 * (1 - s) * (1 - view.stone * free), s * 0.42); wall.position.z = -9 - 5 * s
    renderer.render(scene, cam)
  }
  return {
    st, view, shop, snake, renderer, scene, cam, frame, resize, CAM,
    setVisible: (v) => { visible = v },
    setMetal: (m) => { const c = new THREE.Color(METALS[m]); gsap.to(snake.U.uMetal.value, { r: c.r, g: c.g, b: c.b, duration: 0.7 }) },
    setGem: (g) => { const c = new THREE.Color(GEMS[g]); gsap.to(snake.U.uIris.value, { r: c.r, g: c.g, b: c.b, duration: 0.6 }) },
  }
}
