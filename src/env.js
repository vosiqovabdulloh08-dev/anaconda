import * as THREE from 'three'
// Свет студии собран из светящихся панелей: золоту нужно, что отражать.
export async function studioEnvs(renderer, steps = 7, size = 256) {
  const pm = new THREE.PMREMGenerator(renderer), s = new THREE.Scene()
  const panel = (w, h, p) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })); m.position.set(...p); m.lookAt(0, 0, 0); s.add(m); return m.material.color }
  const room = new THREE.Mesh(new THREE.SphereGeometry(40, 32, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { a: { value: new THREE.Color() }, b: { value: new THREE.Color() } },
    vertexShader: 'varying vec3 p; void main(){ p=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec3 p; uniform vec3 a,b; void main(){ gl_FragColor=vec4(mix(a,b,smoothstep(-.7,.8,p.y)),1.); }' })); s.add(room)
  const parts = [
    [panel(14, 5, [-3, 15, 5]), [9, 8.4, 8], [9, 8.6, 8]],
    [panel(3, 16, [-15, 4, 6]), [4.5, 4, 3.8], [6, 5.6, 5]],
    [panel(2, 14, [15, 2, 4]), [2.6, 0.12, 0.1], [4, 3.6, 3]],
    [panel(9, 5, [8, 5, -14]), [3.4, 0.16, 0.12], [2.4, 2.1, 1.8]],
    [panel(9, 3, [3, -3, 16]), [0.35, 0.3, 0.3], [0.9, 0.75, 0.6]],
    [panel(5, 9, [-13, -1, -9]), [2.2, 0.08, 0.08], [0.05, 0.03, 0.02]],
  ]
  const out = []
  for (let i = 0; i < steps; i++) {
    const k = i / (steps - 1)
    for (const [c, a, b] of parts) c.setRGB(...a.map((x, j) => x + (b[j] - x) * k))
    room.material.uniforms.a.value.setRGB(0.012 + 0.1 * k, 0.002 + 0.075 * k, 0.003 + 0.055 * k); room.material.uniforms.b.value.setRGB(0.05 + 0.75 * k, 0.004 + 0.74 * k, 0.006 + 0.7 * k)
    out.push(pm.fromScene(s, 0.015, 0.1, 100, { size }).texture)
    await new Promise((r) => setTimeout(r, 16))   // по одной за кадр: всё сразу может подвесить слабую видеокарту
  }
  return out
}
