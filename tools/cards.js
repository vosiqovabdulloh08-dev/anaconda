// Снимает три карточки коллекции теми же моделями и сохраняет в public/*.jpg
import * as THREE from 'three'
import { createSnake } from '/src/snake.js'
import { studioEnvs } from '/src/env.js'
import { noisy, METALS, GEMS } from '/src/scene.js'
const W = 1200, H = 1500, r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
r.setPixelRatio(1); r.setSize(W, H); r.domElement.style.cssText = 'height:100vh;width:auto'; document.body.append(r.domElement)
r.toneMapping = THREE.ACESFilmicToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.VSMShadowMap
const L = new THREE.TextureLoader(), t = { head: await L.loadAsync('/head.jpg'), body: await L.loadAsync('/body.png') }
for (const k in t) { t[k].flipY = false; t[k].anisotropy = 16; t[k].wrapS = t[k].wrapT = THREE.RepeatWrapping }
const envs = await studioEnvs(r), sn = createSnake({ textures: t, quality: 1.4 })
const noise2 = (x, y) => Math.sin(x * 1.3 + 1.9 * Math.sin(y * 0.7)) + 0.6 * Math.sin(y * 1.7 - x * 0.6 + 1.5 * Math.sin(x * 0.9)) + 0.35 * Math.sin(x * 2.9 + y * 1.1 + Math.sin(y * 2.3))
function plane(f, n = 360, size = 130) { const g = new THREE.PlaneGeometry(size, size, n, n), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, f(p.getX(i), p.getY(i))); g.computeVertexNormals(); return g }
function rock(w, h, d, rough, seed) { const g = new THREE.BoxGeometry(w, h, d, 90, 60, 90), p = g.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const q = v.clone(); const c = Math.hypot(Math.max(0, Math.abs(v.x) - w / 2 + 2), Math.max(0, Math.abs(v.y) - h / 2 + 2), Math.max(0, Math.abs(v.z) - d / 2 + 2)); const k = noise2(v.x * 0.35 + seed, v.z * 0.35 + v.y * 0.3) * rough; q.multiplyScalar(1 - Math.max(0, c - 2) * 0.05); q.x += k * (Math.abs(v.x) > w / 2 - 0.01 ? 1 : 0); q.z += k * (Math.abs(v.z) > d / 2 - 0.01 ? 1 : 0); q.y += 0.12 * k; p.setXYZ(i, q.x, q.y, q.z) } g.computeVertexNormals(); return g }
window.card = async ({ name, pose, metal, gem, env, bg, cam, at, fov = 24, rot = [0, 0, 0], pos = [0, 0, 0], sun = [-20, 40, 30], si = 3, build, polish = [99, 99] }) => {
  const s = new THREE.Scene(), c = new THREE.PerspectiveCamera(fov, W / H, 1, 400); s.background = new THREE.Color(bg); s.environment = envs[env]
  const l = new THREE.DirectionalLight('#fff2e2', si); l.position.set(...sun); l.castShadow = true; l.shadow.mapSize.set(2048, 2048); l.shadow.radius = 10; l.shadow.blurSamples = 25; l.shadow.bias = -0.001; l.shadow.normalBias = 0.15; Object.assign(l.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 160 }); s.add(l)
  const g = new THREE.Group(); g.add(sn.group); g.rotation.set(...rot); g.position.set(...pos); s.add(g)
  sn.U.uGold.value = 1; sn.U.uMetal.value.set(METALS[metal]); sn.U.uIris.value.set(GEMS[gem]); sn.U.uPolish.value.set(...polish); sn.update({ from: pose, to: pose, k: 0 })
  build(s); s.traverse((o) => { if (o.isMesh && !sn.group.getObjectById(o.id)) o.receiveShadow = o.castShadow = true })
  c.position.set(...cam); c.lookAt(...at); r.render(s, c)
  const b = await new Promise((q) => r.domElement.toBlob(q, 'image/jpeg', 0.88)); await fetch('/save/' + name, { method: 'POST', body: b }); return b.size
}
const silk = new THREE.MeshPhysicalMaterial({ color: '#0a4a31', roughness: 0.34, sheen: 0.7, sheenColor: '#4dffb0', sheenRoughness: 0.35, side: 2 })
const stone = noisy(new THREE.MeshStandardMaterial({ color: '#c9b7a5', roughness: 0.92 }), 'diffuseColor.rgb *= 0.78 + 0.22*nn(vO*1.4) + 0.14*nn(vO*7.0);', '0.22*nn(vO*2.2) + 0.12*nn(vO*6.0) + 0.05*nn(vO*17.0)')
const marble = noisy(new THREE.MeshPhysicalMaterial({ color: '#050405', roughness: 0.5, envMap: envs[6], envMapIntensity: 0.3, clearcoat: 0.35, clearcoatRoughness: 0.12 }), 'float vein = abs(nn(vO*0.16 + 0.5*nn(vO*0.5)) - 0.5); diffuseColor.rgb += vec3(0.32,0.27,0.24)*smoothstep(0.012,0.0,vein)*nn(vO*1.7);', '0.16*nn(vO*1.2) + 0.03*nn(vO*8.0)')
window.sets = {
  cuff: { name: 'cuff', pose: 'cuff', metal: 'yellow', gem: 'emerald', env: 4, bg: '#04190f', cam: [-8, 10, 80], at: [0, -0.5, 0], polish: [24, 46], sun: [-26, 34, 34], si: 3.2,
    build: (s) => { const m = new THREE.Mesh(plane((x, y) => { const u = (x * 0.75 + y * 0.66) * 0.14, v = (y * 0.75 - x * 0.66) * 0.05; return -5.6 + 1.7 * noise2(u, v) + 0.5 * Math.sin(u * 5 + 2 * Math.sin(v * 3)) }), silk); s.add(m) } },
  ring: { name: 'ring', pose: 'ring', metal: 'white', gem: 'ruby', env: 6, bg: '#cfc0b2', cam: [-24, 15, 74], at: [0, -2, 0], rot: [0, 0.25, -1.25], sun: [-34, 40, 26], si: 3.6,
    build: (s) => { const b = new THREE.Mesh(rock(26, 16, 20, 0.5, 2), stone); b.position.y = -16.4; const back = new THREE.Mesh(new THREE.PlaneGeometry(260, 260), new THREE.MeshStandardMaterial({ color: '#cdbdae', roughness: 1 })); back.position.set(0, 0, -34); s.add(b, back) } },
  coil: { name: 'coil', pose: 'coil', metal: 'rose', gem: 'diamond', env: 6, bg: '#0c090a', cam: [-26, 17, 54], at: [0, 0, 0], rot: [-Math.PI / 2, 0, 6.0], sun: [-22, 44, 20], si: 3.4,
    build: (s) => { const f = new THREE.Mesh(plane((x, y) => 0.12 * noise2(x * 0.2, y * 0.2)), marble); f.rotation.x = -Math.PI / 2; f.position.y = -5.2; const a = new THREE.Mesh(rock(16, 22, 12, 1.4, 5), marble); a.position.set(15, 2, -17); a.rotation.set(0.1, 0.5, 0.12); const b = new THREE.Mesh(rock(18, 12, 12, 1.4, 9), marble); b.position.set(-12, -2, -20); b.rotation.set(0, -0.4, -0.1); s.add(f, a, b) } },
}
window.ok = []
for (const k of new URLSearchParams(location.search).get('only')?.split(',') || Object.keys(sets)) ok.push(await card(sets[k]))
