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
const TILT = { cuff: [0, 0, 0], ring: [-1.05, 0.35, 0.3], coil: [-1.2, 0.3, 0.2] }   // как повернуть каждую форму к зрителю
export const CAM = {
  hero: key([-0.6, 2.2, 23], [1.1, -2.1, 0]),
  side: key([12.5, 2.4, 11], [2, -0.4, 0.6]),
  sideTall: key([12.5, 2.4, 11], [0.6, -1.6, 3.4]),
  macro: around([-0.72, 0.68, 0.12], 26, [H.x + 1.5, H.y - 0.3, H.z - 1.5], -40),
  wrist: around([-0.62, 0.78, 0.2], 132, [0, -1, -4], -58),
  wave: key([0, 5, 88], [0, 0, 0]),
  shop: key([-4, 5, 52], [0, 0, 0]),
  stone: key([H.x - 6, H.y - 5, H.z + 13], [H.x + 0.9, H.y + 0.1, H.z]),
}

// Путь камеры: время на ленте прокрутки -> кадр. Между кадрами идёт одна гладкая кривая, камера нигде не тормозит рывком.
function track(keys) {
  const T = keys.map((k) => k[0]), names = Object.keys(keys[0][1]), n = T.length
  const slope = {}
  for (const f of names) {
    const V = keys.map((k) => k[1][f]), D = V.slice(1).map((v, i) => (v - V[i]) / (T[i + 1] - T[i]))
    slope[f] = V.map((_, i) => i === 0 || i === n - 1 || D[i - 1] * D[i] <= 0 ? 0 : 2 * D[i - 1] * D[i] / (D[i - 1] + D[i]))   // без перелётов мимо кадра
  }
  return (t, out) => {
    let i = 0; while (i < n - 2 && t > T[i + 1]) i++
    const h = T[i + 1] - T[i], u = Math.min(1, Math.max(0, (t - T[i]) / h)), u2 = u * u, u3 = u2 * u
    for (const f of names) out[f] = (2 * u3 - 3 * u2 + 1) * keys[i][1][f] + (u3 - 2 * u2 + u) * h * slope[f][i] + (3 * u2 - 2 * u3) * keys[i + 1][1][f] + (u3 - u2) * h * slope[f][i + 1]
    return out
  }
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

export async function createStage(canvas, onLost) {
  canvas.addEventListener('webglcontextlost', onLost)
  const small = matchMedia('(max-width: 800px)').matches, calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' })
  let dpr = Math.min(devicePixelRatio, small ? 1.75 : 2)
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.VSMShadowMap
  const scene = new THREE.Scene(), fog = scene.fog = new THREE.Fog('#560713', 20, 60), cam = new THREE.PerspectiveCamera(28, 1, 1, 400)
  const L = new THREE.TextureLoader(), base = import.meta.env.BASE_URL
  const [head, body, skinMap, skinN, hand] = await Promise.all([...['head.png', 'body.png', 'skin.jpg', 'skin-n.jpg'].map((f) => L.loadAsync(base + f)), new GLTFLoader().parseAsync(Uint8Array.from(atob(handData.split(',')[1]), (c) => c.charCodeAt(0)).buffer, '')])
  for (const t of [head, body]) { t.flipY = false; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.RepeatWrapping }
  const snake = createSnake({ textures: { head, body }, quality: small ? 0.65 : 1 }), spin = new THREE.Group()
  spin.add(snake.group); scene.add(spin)
  const envs = await studioEnvs(renderer, 12, 128)

  const sun = new THREE.DirectionalLight('#fff', 2), rim = new THREE.DirectionalLight('#ff1420', 6)
  sun.castShadow = true; sun.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048); sun.shadow.radius = 9; sun.shadow.blurSamples = small ? 12 : 20; sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.12
  Object.assign(sun.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 1, far: 170 }); scene.add(sun, sun.target, rim)

  // рука: цвет и рельеф кожи запечены в tools/hand.py
  skinMap.colorSpace = THREE.SRGBColorSpace; for (const t of [skinMap, skinN]) { t.flipY = false; t.anisotropy = 8 }
  const skin = new THREE.MeshPhysicalMaterial({ map: skinMap, normalMap: skinN, normalMapType: THREE.ObjectSpaceNormalMap, color: '#e2bca0', roughness: 0.5, sheen: 0.22, sheenColor: '#ffb79c', sheenRoughness: 0.5, specularIntensity: 0.6 })
  skin.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 color; varying float vNail; varying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvNail = color.r; vO = position;')
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vNail; varying vec3 vO;\n' + noise)
      // вблизи добавляем поры: в картинке на них не хватает точек
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { float b = (0.016*nn(vO*2600.0) + 0.02*nn(vO*vec3(1500.,1100.,1500.))) * smoothstep(110.0, 22.0, length(vViewPosition)) * (1.0-vNail); vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1);
          normal = normalize(abs(det)*normal - sign(det)*(dFdx(b)*r1 + dFdy(b)*r2)); }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, 0.16, smoothstep(0.4, 0.9, vNail));')
      // свет чуть проходит сквозь кожу: у границы тени она теплеет, а не чернеет
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        { float nl = dot(normal, directionalLights[0].direction), wrap = clamp((nl + 0.45) / 1.45, 0.0, 1.0) - clamp(nl, 0.0, 1.0);
          reflectedLight.directDiffuse += diffuseColor.rgb * directionalLights[0].color * max(wrap, 0.0) * vec3(0.30, 0.075, 0.04); }`)
  }
  const arm = new THREE.Group(), hm = hand.scene.getObjectByProperty('isMesh', true)
  hm.material = skin; hm.castShadow = hm.receiveShadow = true
  const holder = new THREE.Group(); holder.scale.setScalar(325); holder.add(hm); hm.position.set(0.0032, 0.024, 0.002)
  holder.rotation.x = -Math.PI / 2; arm.add(holder)
  const silk = new THREE.MeshPhysicalMaterial({ color: '#6a0513', roughness: 0.38, specularIntensity: 1, specularColor: '#ff7480', sheen: 0.45, sheenColor: '#e01c34', sheenRoughness: 0.35, side: THREE.DoubleSide })
  const sl = new THREE.Mesh(sleeve(), silk); sl.rotation.x = Math.PI / 2; sl.castShadow = sl.receiveShadow = true; arm.add(sl)
  arm.rotation.z = 0.62; scene.add(arm)

  const wall = new THREE.Mesh(new THREE.PlaneGeometry(300, 300), new THREE.ShadowMaterial({ color: '#4a1c10', opacity: 0 })); wall.receiveShadow = true; scene.add(wall)

  // всё, что меняет прокрутка и кнопки, лежит в одном объекте
  const st = { t: 0, intro: 0, m: 0, gold: 0, env: 0, arm: 0, shift: 0, shiftY: 0, shadow: 0, live: 1, fog: 1, polish: 0, rim: 6, sun: 1.6 }
  const view = { yaw: 0, pitch: 0, zoom: 1, stone: 0, vy: 0 }     // вращение фигуры пальцем
  const form = { from: 'cuff', to: 'cuff', k: 1, next: 'cuff' }   // во что свернулась змея в мастерской
  const path = track([[0, CAM.hero], [1.8, innerWidth > innerHeight ? CAM.side : CAM.sideTall], [3.5, CAM.macro], [5.2, CAM.wrist], [6, CAM.wrist], [7.7, CAM.wave], [9.5, CAM.shop], [10.5, CAM.shop]]), eye = {}
  const mouse = { x: 0, y: 0, sx: 0, sy: 0 }
  addEventListener('pointermove', (e) => { mouse.x = e.clientX / innerWidth * 2 - 1; mouse.y = e.clientY / innerHeight * 2 - 1 })
  let w = 0, h = 0
  function resize() { w = innerWidth; h = canvas.clientHeight || innerHeight; renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); cam.aspect = w / h }
  resize(); addEventListener('resize', resize)

  const anchors = [0, 0.5, 0.42], pos = new V3(), at = new V3(), up = new V3(), b1 = new V3(), b2 = new V3(), eu = new THREE.Euler(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion()
  let slow = 0, last = 0, visible = true
  function frame(time) {
    if (!visible) return
    const dt = Math.min(0.1, time - last); last = time
    // если компьютер не тянет, честно снижаем чёткость, а не частоту кадров
    if (!document.hidden && dt > 0.03) { if (++slow > 50 && dpr > 1) { dpr = Math.max(1, dpr - 0.35); slow = 0; resize() } } else slow = Math.max(0, slow - 2)
    const ease = 1 - Math.exp(-dt * 5)
    mouse.sx += (mouse.x - mouse.sx) * ease; mouse.sy += (mouse.y - mouse.sy) * ease
    const i = Math.min(2, Math.floor(st.m)), k = Math.min(1, st.m - i), alive = calm ? 0 : st.live
    if (st.m >= 3 && form.k < 1) snake.update({ from: form.from, to: form.to, k: form.k, anchor: 0.5, time })
    else snake.update({ from: ['hero', 'cuff', 'wave'][i], to: ['cuff', 'wave', form.to][i], k, anchor: anchors[i], time, alive, lookX: mouse.sx * 0.5 * st.live, lookY: mouse.sy * 0.28 * st.live })
    snake.U.uGold.value = st.gold
    snake.U.uPolish.value.set(23 + (1 - st.polish) * 12, 47 - (1 - st.polish) * 12)
    if (!view.drag) { view.yaw += view.vy; view.vy *= Math.exp(-dt * 3) }
    const free = smooth(2.9, 3, st.m), A = TILT[form.from], B = TILT[form.to], f = smooth(0, 1, form.k), tilt = smooth(2, 3, st.m)
    qa.setFromEuler(eu.set(...A)).slerp(qb.setFromEuler(eu.set(...B)), f); qb.identity().slerp(qa, tilt)
    spin.quaternion.setFromEuler(eu.set(view.pitch * free, view.yaw * free, 0)).multiply(qb)
    // камера
    path(st.t, eye); pos.set(eye.px, eye.py + 6.8 * st.intro, eye.pz + 17 * st.intro); at.set(eye.ax, eye.ay, eye.az); up.set(eye.ux, eye.uy, eye.uz)
    if (free) { const z = view.stone * free; pos.lerp(b1.set(CAM.stone.px, CAM.stone.py, CAM.stone.pz), z); at.lerp(b2.set(CAM.stone.ax, CAM.stone.ay, CAM.stone.az), z); pos.sub(at).multiplyScalar(1 + (1 / view.zoom - 1) * free).add(at) }
    if (!calm) { pos.x += mouse.sx * 0.35; pos.y -= mouse.sy * 0.25 }
    const asp = w / h
    cam.fov = asp > 1.45 ? 28 : 2 * Math.atan(Math.tan(14 * Math.PI / 180) * Math.pow(1.45 / asp, THREE.MathUtils.lerp(0.42, 0.8, smooth(0, 1.2, st.t)))) * 180 / Math.PI
    cam.position.copy(pos); cam.up.copy(up).normalize(); cam.lookAt(at)
    if (asp > 1) cam.setViewOffset(w, h, st.shift * w, 0, w, h); else cam.setViewOffset(w, h, 0, st.shiftY * h, w, h)
    cam.updateProjectionMatrix()
    // свет и предметы
    fog.near = 21 + (1 - st.fog) * 300; fog.far = fog.near + 24
    scene.environment = envs[Math.round(st.env * (envs.length - 1))]
    rim.intensity = st.rim; rim.position.set(10, 5, -9)
    sun.shadow.radius = 7 + 20 * st.shadow
    sun.position.copy(b1.set(-14, 30, 58).lerp(b2.set(-52, 30, 34), st.arm)); sun.intensity = st.sun
    arm.visible = st.arm > 0.002; arm.position.z = (1 - st.arm) * 150          // рука въезжает со стороны рукава
    wall.visible = st.shadow > 0.01; wall.material.opacity = st.shadow * 0.2 * (1 - view.stone * free); wall.position.z = -9
    renderer.render(scene, cam)
  }
  function morph() {
    if (form.next === form.to) return
    Object.assign(form, { from: form.to, to: form.next, k: 0 })
    gsap.to(form, { k: 1, duration: calm ? 0 : 1.9, ease: 'sine.inOut', onComplete: morph })
  }
  return {
    st, view, snake, renderer, scene, cam, frame, resize, CAM,
    setForm: (name) => { form.next = name; if (form.k === 1) morph() },
    setWire: (on) => { snake.mesh.material.wireframe = on },
    // снимок: фигура по центру на светлом фоне
    shot: () => new Promise((done) => {
      const { shift, shiftY } = st; st.shift = st.shiftY = 0; frame(last)
      const c = document.createElement('canvas'); c.width = canvas.width; c.height = canvas.height
      const x = c.getContext('2d'); x.fillStyle = '#f7eee8'; x.fillRect(0, 0, c.width, c.height); x.drawImage(canvas, 0, 0)
      Object.assign(st, { shift, shiftY }); c.toBlob(done, 'image/png')
    }),
    setVisible: (v) => { visible = v },
    setMetal: (m) => { const c = new THREE.Color(METALS[m]); gsap.to(snake.U.uMetal.value, { r: c.r, g: c.g, b: c.b, duration: 0.7 }) },
    setGem: (g) => { const c = new THREE.Color(GEMS[g]); gsap.to(snake.U.uIris.value, { r: c.r, g: c.g, b: c.b, duration: 0.6 }) },
  }
}
