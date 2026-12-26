import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import fs from 'fs'
// Только для разработки: lab.html снимает карточки коллекции и сохраняет их в public/
const saver = { name: 'save-card', configureServer(s) { s.middlewares.use('/save', (q, r) => { const n = /^\/([a-z]+)$/.exec(q.url)?.[1], b = []; if (!n || q.method !== 'POST') { r.statusCode = 400; return r.end() } q.on('data', (d) => b.push(d)).on('end', () => { fs.writeFileSync(`public/${n}.jpg`, Buffer.concat(b)); r.end('ok') }) }) } }
export default defineConfig({ base: './', assetsInclude: ['**/*.glb'], plugins: [react(), saver], build: { chunkSizeWarningLimit: 1500 } })
