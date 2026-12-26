import * as THREE from 'three'
import { HEAD, LEN, AROUND, TILE, AMP, EYE, headPoint, smooth } from './shape.js'

const N = 360                       // точек позвоночника
const DS = LEN / (N - 1)
const V3 = THREE.Vector3, Q = THREE.Quaternion

// ---------- позы ----------
// Поза хранится не точками, а изгибом в каждом суставе. Тогда при переходе из позы в позу
// змея не растягивается, а разворачивается, как настоящая.
function pose({ pts, up, radius, closed }) {
  const c = new THREE.CatmullRomCurve3(pts.map((p) => new V3(...p)), !!closed, 'centripetal')
  c.arcLengthDivisions = 3000
  const scale = LEN / c.getLength()
  const qs = [], ps = [], m = new THREE.Matrix4(), X = new V3(), Y = new V3()
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1), p = c.getPointAt(t), Z = c.getTangentAt(t)
    Y.copy(typeof up === 'function' ? up(t, p, Z) : up)
    Y.addScaledVector(Z, -Y.dot(Z)).normalize(); X.crossVectors(Y, Z)
    qs.push(new Q().setFromRotationMatrix(m.makeBasis(X.clone(), Y, Z))); ps.push(p.multiplyScalar(scale))
  }
  const bend = new Float32Array(N * 3), rad = new Float32Array(N)
  for (let i = 1; i < N; i++) {
    const d = qs[i - 1].clone().invert().multiply(qs[i]); if (d.w < 0) d.set(-d.x, -d.y, -d.z, -d.w)
    const s = Math.hypot(d.x, d.y, d.z), k = s < 1e-7 ? 2 : 2 * Math.atan2(s, d.w) / s
    bend.set([d.x * k, d.y * k, d.z * k], i * 3)
  }
  for (let i = 0; i < N; i++) rad[i] = i * DS < HEAD ? 1 : THREE.MathUtils.lerp(1, radius(i * DS / LEN), smooth(HEAD, HEAD + 7, i * DS))
  return { bend, rad, qs, ps, scale }
}
const live = (t) => (1 + 0.72 * smooth(0.12, 0.42, t)) * Math.pow(1 - smooth(0.5, 1.02, t), 0.8) + 0.02
const cuffR = (t) => (1.1 - 0.1 * smooth(0.15, 0.45, t)) * (1 - 0.94 * Math.pow(smooth(0.66, 1.01, t), 1.25))
const wrap = (rx, ry, turns, lift, start, spread = 0) => Array.from({ length: 40 }, (_, i) => {
  const t = i / 39, a = start + t * turns * Math.PI * 2
  return [Math.cos(a) * (rx + spread * t), Math.sin(a) * (ry + spread * t), lift * (t - 0.5)]
})
const outward = (_, p) => new V3(p.x, p.y, 0)
const tilted = (t, p) => new V3(p.x, p.y, 0).normalize().add(new V3(0, 0, 0.95 * smooth(0.3, 0.02, t) + 0.5 * smooth(0.8, 1, t)))

export const POSES = {
  // живая змея: голова смотрит на зрителя, тело уходит вниз кольцами
  hero: pose({ radius: live, up: (t) => new V3(0, 1, 0.25 * smooth(0.1, 0, t)),
    pts: [[0, 0, 6], [0, 0.35, 3], [0.1, 0.6, 0], [1.4, 0.4, -3], [4.4, -1, -4.6], [7.6, -4, -3.6], [8, -7.4, -0.4], [4.4, -9.6, 2.2], [-1.5, -10.4, 2.4], [-7.5, -10.2, 0], [-11, -9.4, -5], [-8.5, -8.6, -10], [-1, -8.4, -12], [9, -8.6, -11.5], [16, -9.4, -7]] }),
  // браслет: чуть больше оборота, голова заходит над хвостом
  cuff: pose({ radius: cuffR, up: tilted, pts: Array.from({ length: 40 }, (_, i) => {
    const t = i / 39, a = 2.62 - t * 1.13 * Math.PI * 2, tail = smooth(0.8, 1, t), r = 1 - 0.3 * tail + 0.03 * smooth(0.14, 0, t)
    return [Math.cos(a) * 8.6 * r, Math.sin(a) * 7.4 * r, 2.6 * smooth(0.22, 0, t) + 0.7 * tail]
  }) }),
  // распрямилась и плывёт
  wave: pose({ radius: cuffR, up: (t) => new V3(0, 0.75, 1),
    pts: Array.from({ length: 24 }, (_, i) => [i * 2.3 - 26, Math.sin(i * 0.52 + 0.4) * 3.4 * smooth(0, 6, i), Math.cos(i * 0.5) * 1.2]) }),
  // кольцо-спираль для коллекции
  coil: pose({ radius: (t) => cuffR(t) * 1.15, up: outward, pts: wrap(4.2, 4.2, 2.3, -8.6, 3.6) }),
  ring: pose({ radius: (t) => 1.5 * cuffR(t), up: outward, pts: wrap(6.8, 6.6, 1.22, -5.2, 3.2) }),
}

// ---------- сетка ----------
function buildGeometry(ring, rows) {
  const headRows = Math.round(rows * 0.3), pos = [], nor = [], tan = [], uv = [], idx = [], ss = []
  for (let i = 0; i <= headRows; i++) ss.push(HEAD * Math.pow(i / headRows, 1.25))
  for (let i = 1; i <= rows - headRows; i++) ss.push(HEAD + (LEN - HEAD) * i / (rows - headRows))
  const P = (a, s) => s <= HEAD ? headPoint(a, Math.max(s, 0)) : [Math.sin(a), Math.cos(a)]
  const A = new V3(), Bv = new V3(), n = new V3(), e = 0.004
  ss.forEach((s, j) => {
    for (let i = 0; i <= ring; i++) {
      const a = (i / ring * 2 - 1) * Math.PI, p = P(a, s), a1 = P(a + e, s), a0 = P(a - e, s), se = Math.max(s, 0.012)
      const s1 = P(a, se + e), s0 = P(a, se - e)
      A.set(a1[0] - a0[0], a1[1] - a0[1], 0); if (A.lengthSq() < 1e-12) A.set(Math.cos(a), -Math.sin(a), 0); A.normalize()
      Bv.set(s1[0] - s0[0], s1[1] - s0[1], 2 * e).normalize(); n.crossVectors(Bv, A).normalize()
      pos.push(p[0], p[1], s); nor.push(n.x, n.y, n.z); tan.push(A.x, A.y, A.z); uv.push(a, s)
      if (j && i) { const k = j * (ring + 1) + i, q = k - ring - 1; idx.push(q - 1, k - 1, q, q, k - 1, k) }
    }
  })
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  g.setAttribute('aTan', new THREE.Float32BufferAttribute(tan, 3)); g.setAttribute('aSkin', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx)
  return g
}

const VERT_HEAD = /* glsl */`
uniform sampler2D uSpine, uHeadMap, uBodyMap; uniform vec2 uPolish;
attribute vec3 aTan; attribute vec2 aSkin; varying vec2 vSkin; varying vec3 vTan;
vec3 qrot(vec4 q, vec3 v){ return v + 2.0*cross(q.xyz, cross(q.xyz, v) + q.w*v); }
float plain(float s){ return smoothstep(uPolish.x, uPolish.x+5.0, s) * (1.0-smoothstep(uPolish.y-5.0, uPolish.y, s)); }
float relief(vec2 k){
  float h = texture2D(uHeadMap, vec2(k.x/6.2831853+0.5, k.y/${HEAD.toFixed(3)})).b, b = textureLod(uBodyMap, vec2(k.x/6.2831853*${AROUND}.0, k.y/${TILE}), 2.0).b;
  return mix(h, b*(1.0-plain(k.y))*(1.0-0.85*smoothstep(2.2,2.7,abs(k.x))), smoothstep(${(HEAD - 1.5).toFixed(2)}, ${(HEAD - 0.4).toFixed(2)}, k.y));
}`
const VERT_NORMAL = /* glsl */`
float si = clamp(position.z/${DS.toFixed(6)}, 0.0, ${(N - 1.001).toFixed(3)}); int i0 = int(si); float sf = fract(si);
vec4 pr = mix(texelFetch(uSpine, ivec2(i0,0),0), texelFetch(uSpine, ivec2(i0+1,0),0), sf);
vec4 qa = texelFetch(uSpine, ivec2(i0,1),0), qb = texelFetch(uSpine, ivec2(i0+1,1),0);
vec4 qq = normalize(mix(qa, dot(qa,qb)<0.0 ? -qb : qb, sf));
vec3 objectNormal = qrot(qq, normal); vSkin = aSkin; vTan = normalize(normalMatrix * qrot(qq, aTan));`
const VERT_POS = /* glsl */`vec3 transformed = pr.xyz + qrot(qq, vec3(position.xy*pr.w + normal.xy*relief(aSkin)*${AMP}*min(pr.w*1.6,1.0), 0.0));`

export function createSnake({ quality = 1, textures }) {
  const data = new Float32Array(N * 2 * 4)
  const spine = new THREE.DataTexture(data, N, 2, THREE.RGBAFormat, THREE.FloatType)
  const U = {
    uSpine: { value: spine }, uHeadMap: { value: textures.head }, uBodyMap: { value: textures.body }, uPolish: { value: new THREE.Vector2(99, 99) },
    uGold: { value: 0 }, uMetal: { value: new THREE.Color('#f3c06a') }, uIris: { value: new THREE.Color('#12b45a') }, uGlow: { value: 1 }, uTime: { value: 0 },
  }
  const patchVertex = (sh) => {
    Object.assign(sh.uniforms, U)
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + VERT_HEAD)
      .replace('#include <beginnormal_vertex>', VERT_NORMAL).replace('#include <begin_vertex>', VERT_POS)
  }
  const mat = new THREE.MeshPhysicalMaterial({ roughness: 0.3, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.2 })
  mat.onBeforeCompile = (sh) => {
    patchVertex(sh)
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', /* glsl */`#include <common>
uniform sampler2D uHeadMap, uBodyMap; uniform vec2 uPolish; uniform float uGold; uniform vec3 uMetal; varying vec2 vSkin; varying vec3 vTan;
float gPlain, gH, gGold, gBelly, gTone; vec3 gN;
vec2 cellOf(vec2 p){ vec2 a = floor(p)+0.5, b = floor(p+0.5); vec2 da = abs(p-a), db = abs(p-b); return da.x+da.y < db.x+db.y ? a : b; }   // центр своей чешуйки
float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }`)
      .replace('#include <color_fragment>', /* glsl */`
gPlain = smoothstep(uPolish.x, uPolish.x+5.0, vSkin.y) * (1.0-smoothstep(uPolish.y-5.0, uPolish.y, vSkin.y));
{ vec3 a = texture2D(uHeadMap, vec2(vSkin.x/6.2831853+0.5, vSkin.y/${HEAD.toFixed(3)})).rgb;
  vec3 b = texture2D(uBodyMap, vec2(vSkin.x/6.2831853*${AROUND}.0, vSkin.y/${TILE})).rgb;
  b = mix(b, vec3(0.5,0.5,0.8), gPlain);
  gBelly = smoothstep(2.25, 2.5, abs(vSkin.x))*(1.0-gPlain);   // брюхо: широкие поперечные щитки
  float pl = fract(vSkin.y/0.62), lip = smoothstep(0.0,0.09,pl)*smoothstep(1.0,0.93,pl);
  b = mix(b, vec3(0.5, 0.5 - 0.10*lip + 0.32*smoothstep(0.9,0.97,pl)*smoothstep(1.0,0.97,pl), 0.25+0.5*lip), gBelly);
  vec3 t = mix(a, b, smoothstep(${(HEAD - 1.5).toFixed(2)}, ${(HEAD - 0.4).toFixed(2)}, vSkin.y));
  gH = t.b; gN = vec3(t.rg*2.0-1.0, 0.0); gN.z = sqrt(max(0.05, 1.0-dot(gN.xy,gN.xy))); }
float edge = vSkin.y + (vn(vSkin*vec2(3.2,1.7))-0.5)*5.0 + (1.0-gH)*1.2;
gGold = smoothstep(-1.2, 1.2, uGold*${(LEN + 8).toFixed(1)} - 4.0 - (${LEN}.0 - edge));
float grain = vn(vSkin*vec2(26.0,30.0));
// рисунок слегка подтянут к чешуйкам, поэтому края пятен чуть ступенчатые, как у настоящей змеи
vec2 cid = cellOf(vec2(vSkin.x/6.2831853*${AROUND}.0 + 0.0, vSkin.y/${TILE})), cp = vec2(cid.x*6.2831853/${AROUND}.0, cid.y*${TILE});
float own = h21(cid*1.37+3.1), bodyK = smoothstep(4.6, 6.6, vSkin.y);
vec2 at0 = mix(vSkin, cp, 0.38*bodyK);
float av = abs(at0.x), wob = (vn(at0*vec2(2.6,1.9))-0.5)*0.55;
// по спине два ряда чёрных пятен вразбежку, по бокам глазки с жёлтой серединой
float back = length(vec2((av-0.42)/0.36, (fract(at0.y/2.7 + 0.5*step(0.0,at0.x))-0.5)*2.7/0.86)) + wob;
float sideD = length(vec2((av-1.5)/0.27, (fract(at0.y/2.7 + 0.27)-0.5)*2.7/0.62)) + 0.6*wob;
gTone = mix(0.7+0.6*grain, 0.68+0.64*own, bodyK);
vec3 olive = mix(vec3(0.050,0.052,0.016), vec3(0.085,0.075,0.022), smoothstep(0.5,1.7,av));
vec3 coat = mix(olive, vec3(0.0035,0.0036,0.003), smoothstep(1.06,0.92,back)*bodyK);
coat = mix(coat, vec3(0.004), smoothstep(1.1,0.9,sideD)*bodyK); coat = mix(coat, vec3(0.24,0.17,0.035), smoothstep(0.62,0.42,sideD)*bodyK);
coat = mix(coat, mix(vec3(0.17,0.14,0.055), vec3(0.01), step(0.72, h21(floor(vec2(vSkin.x*2.2, vSkin.y/0.62))))), 0.85*gBelly*bodyK);
// голова: тёмная полоса от глаза к шее и рыжая кайма над ней
float hd = (1.0-bodyK)*smoothstep(1.5,2.1,vSkin.y), ah = abs(vSkin.x);
coat = mix(coat, vec3(0.20,0.085,0.018), 0.8*hd*smoothstep(0.78,0.86,ah)*smoothstep(1.12,1.02,ah));
coat = mix(coat, vec3(0.003), hd*smoothstep(1.04,1.12,ah)*smoothstep(1.5,1.4,ah));
vec3 dark = mix(vec3(0.0012,0.0008,0.0008), coat*gTone*(0.85+0.3*grain), smoothstep(0.02,0.5,gH));
diffuseColor.rgb = mix(dark, uMetal*mix(vec3(0.16,0.08,0.035), vec3(1.0), smoothstep(0.0,0.5,gH))*(0.9+0.1*own), gGold);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(0.3 + 0.16*grain + 0.08*own, mix(0.5, 0.22, smoothstep(0.1,0.6,gH)) - 0.1*gPlain + 0.05*own, gGold);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = gGold;')
      .replace('#include <normal_fragment_maps>', 'vec3 T = normalize(vTan - normal*dot(vTan,normal)); normal = normalize(T*gN.x + cross(T,normal)*gN.y + normal*gN.z);')
      .replace('#include <clearcoat_normal_fragment_begin>', 'vec3 clearcoatNormal = normal;')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.clearcoat *= 1.0-gGold;')
      .replace('#include <aomap_fragment>', `float occ = mix(0.1, 1.0, smoothstep(0.0,0.5,gH));
reflectedLight.indirectDiffuse *= occ; reflectedLight.indirectSpecular *= occ; reflectedLight.directSpecular *= mix(0.4,1.0,occ); clearcoatSpecularIndirect *= occ; clearcoatSpecularDirect *= occ;`)
  }
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); depth.onBeforeCompile = (sh) => {
    patchVertex(sh)
    // у материала глубины нет нормалей, поэтому позвоночник считаем прямо перед позицией
    sh.vertexShader = sh.vertexShader.replace(VERT_POS, (VERT_NORMAL.replace(/vTan = [^;]+;/, 'vTan = aTan;')) + VERT_POS)
  }
  const mesh = new THREE.Mesh(buildGeometry(Math.round(112 * quality), Math.round(1000 * quality)), mat)
  mesh.customDepthMaterial = depth; mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true

  // ---------- глаза ----------
  const eyeMat = new THREE.MeshPhysicalMaterial({ roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.03 })
  eyeMat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U)
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = normalize(position);')
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vP; uniform vec3 uIris; uniform float uGold, uGlow, uTime;\nfloat eh(float p){ return fract(sin(p*91.7)*4375.5); } float en(float p){ float i=floor(p), f=fract(p); return mix(eh(i),eh(i+1.0),f*f*(3.0-2.0*f)); }')
      .replace('#include <color_fragment>', /* glsl */`
float gem = smoothstep(0.75, 1.0, uGold);
float rr = length(vP.xy), an = atan(vP.y, vP.x);
float fib = en(an*22.0+rr*5.0)*0.6 + en(an*61.0-rr*9.0)*0.4;
float slit = smoothstep(0.0, 0.05, abs(vP.x) - 0.15*sqrt(max(0.0, 1.0-vP.y*vP.y/0.62)));
float fac = abs(fract(an*8.0/6.2831853+0.5*step(0.5,rr))-0.5)*2.0;
float cut = 0.22 + 0.9*fac*(rr<0.34 ? 0.55 : 1.0) + 0.5*step(rr,0.34)*(0.5+0.5*vP.y);
float lum = mix((0.25+0.95*fib)*smoothstep(1.02,0.55,rr)*slit*(1.0+0.9*smoothstep(0.42,0.16,rr)), cut*0.8, gem);
diffuseColor.rgb = uIris*lum*0.55; vec3 glow = (uIris + 0.12*lum)*lum*lum*uGlow*mix(0.85,0.75,gem);`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = glow;')
  }
  const rimMat = new THREE.MeshPhysicalMaterial({ color: '#050405', roughness: 0.3, clearcoat: 1 })
  const eyes = [-1, 1].map((side) => {
    const g = new THREE.Group(), [x, y] = headPoint(side * EYE.a, EYE.s)
    const ball = new THREE.Mesh(new THREE.SphereGeometry(EYE.r, 40, 30), eyeMat), rim = new THREE.Mesh(new THREE.TorusGeometry(EYE.r * 0.97, 0.05, 12, 60), rimMat)
    const out = new V3(side * 0.86, 0.12, -0.8).normalize()
    rim.position.z = 0.17; g.add(ball, rim); g.scale.set(1.0, 0.86, 0.8)
    const X = new V3().crossVectors(new V3(0, 1, 0), out).normalize(), Y = new V3().crossVectors(out, X)
    return { g, off: new V3(x - side * 0.1, y + 0.02, 0), q: new Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, out)) }
  })
  // раздвоенный язык: высовывается, дрожит и прячется
  const tongue = new THREE.Group(), tMat = new THREE.MeshPhysicalMaterial({ color: '#15101a', roughness: 0.28, clearcoat: 0.6 })
  for (const x of [-1, 1]) tongue.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 0, 0.7], [0, 0, -0.6], [0.02, 0.03, -1.3], [0.2, 0.1, -1.8], [0.42, 0.2, -2.25]].map(([a, b, c]) => new V3(a * x + 0.018 * x, b, c))), 40, 0.045, 8), tMat))
  const group = new THREE.Group(); group.add(mesh, tongue, ...eyes.map((e) => e.g))

  // ---------- движение ----------
  const q = Array.from({ length: N }, () => new Q()), p = Array.from({ length: N }, () => new V3())
  const d = new Q(), ax = new V3(), v = new V3(), fixQ = new Q(), fixP = new V3(), tq = new Q()
  const eyeI = EYE.s / DS
  function update({ from, to, k, anchor = 0, time = 0, alive = 0, lookX = 0, lookY = 0 }) {
    const A = POSES[from], B = POSES[to], ia = Math.round(anchor * (N - 1))
    q[0].identity(); p[0].set(0, 0, 0)
    for (let i = 1; i < N; i++) {
      // волна раскрытия бежит вдоль тела, а не меняет всё разом
      const t = i / (N - 1), kk = THREE.MathUtils.lerp(smooth(t * 0.35, 0.65 + t * 0.35, k), k, 0.3), j = i * 3, s = i * DS
      let bx = THREE.MathUtils.lerp(A.bend[j], B.bend[j], kk), by = THREE.MathUtils.lerp(A.bend[j + 1], B.bend[j + 1], kk), bz = THREE.MathUtils.lerp(A.bend[j + 2], B.bend[j + 2], kk)
      if (alive) {
        by += alive * 0.0045 * Math.sin(s * 0.42 - time * 0.9); bx += alive * 0.003 * Math.sin(s * 0.31 - time * 0.62 + 1)
        const neck = smooth(5, 9, s) * smooth(17, 12, s) * DS / 6.5   // шея поворачивает голову
        by -= neck * lookX; bx += neck * lookY
      }
      ax.set(bx, by, bz); const an = ax.length()
      d.setFromAxisAngle(an > 1e-9 ? ax.multiplyScalar(1 / an) : ax.set(0, 1, 0), an)
      q[i].copy(q[i - 1]).multiply(d); p[i].copy(p[i - 1]).add(v.set(0, 0, DS).applyQuaternion(tq.copy(q[i - 1]).slerp(q[i], 0.5)))
    }
    // ставим якорную точку на место
    const e = smooth(0, 1, k)
    fixQ.copy(A.qs[ia]).slerp(B.qs[ia], e).multiply(tq.copy(q[ia]).invert())
    fixP.copy(A.ps[ia]).lerp(B.ps[ia], e).sub(v.copy(p[ia]).applyQuaternion(fixQ))
    for (let i = 0; i < N; i++) {
      p[i].applyQuaternion(fixQ).add(fixP); q[i].premultiply(fixQ)
      const breath = 1 + alive * 0.012 * Math.sin(time * 1.5 - i * 0.03)
      data.set([p[i].x, p[i].y, p[i].z, THREE.MathUtils.lerp(A.rad[i], B.rad[i], e) * (i * DS > HEAD ? breath : 1)], i * 4); data.set([q[i].x, q[i].y, q[i].z, q[i].w], (N + i) * 4)
    }
    spine.needsUpdate = true
    const i0 = Math.floor(eyeI)
    for (const o of eyes) { o.g.position.copy(o.off).applyQuaternion(q[i0]).add(v.copy(p[i0]).lerp(p[i0 + 1], eyeI - i0)); o.g.quaternion.copy(q[i0]).multiply(o.q) }
    U.uTime.value = time
    const beat = time % 4.6, out = smooth(0, 0.22, beat) * smooth(1.25, 0.95, beat) * alive * (1 - smooth(0, 0.35, U.uGold.value))
    tongue.visible = out > 0.02
    if (tongue.visible) { tongue.scale.set(1, 1, out); tongue.quaternion.copy(q[0]).multiply(tq.setFromAxisAngle(ax.set(1, 0, 0), 0.35 * Math.sin(time * 21) * smooth(0.15, 0.4, beat))); tongue.position.copy(v.set(0, -0.3, 0.1).applyQuaternion(q[0])).add(p[0]) }
    rimMat.color.set('#050405').lerp(U.uMetal.value, smooth(0.93, 1, U.uGold.value)); rimMat.metalness = smooth(0.93, 1, U.uGold.value)
  }
  const full = mesh.geometry; let thin
  const setWire = (on) => { mat.wireframe = on; mesh.geometry = on ? (thin ??= buildGeometry(24, 170)) : full }   // полная сетка так густа, что линии сливаются
  return { group, mesh, U, update, setWire }
}
