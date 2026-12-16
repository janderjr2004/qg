// Screenshots of a game's screen in the test copy. Never presses anything: a press could open the game.
import fs from 'node:fs'
const [id, pasta] = process.argv.slice(2)
let t
for (let i = 0; i < 40 && !t; i++) {
  try { t = (await (await fetch('http://127.0.0.1:9334/json')).json()).find(x => x.type === 'page' && x.url.includes('tauri')) } catch {}
  await new Promise(r => setTimeout(r, 500))
}
if (!t) { console.log('ERRO: a cópia de teste não abriu'); process.exit(1) }
const w = new WebSocket(t.webSocketDebuggerUrl)
await new Promise(r => (w.onopen = r))
let n = 0
const p = {}
w.onmessage = e => { const m = JSON.parse(e.data); p[m.id]?.(m) }
const c = (method, params = {}) => new Promise(r => { p[++n] = r; w.send(JSON.stringify({ id: n, method, params })) })
const js = async e => (await c('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true })).result.result?.value
const foto = async nome => { const r = await c('Page.captureScreenshot', { format: 'png' }); const f = `${pasta}/${nome}.png`; fs.writeFileSync(f, Buffer.from(r.result.data, 'base64')); console.log('foto', f) }
const espera = ms => new Promise(r => setTimeout(r, ms))
await js("localStorage.setItem('sons','nao'); localStorage.removeItem('cor'); 1")
let achou = false
for (let i = 0; i < 40 && !achou; i++) { achou = await js(`typeof arte !== 'undefined' && !!arte[${JSON.stringify(id)}] && modoAtual === 'console'`); if (!achou) await espera(500) }
if (!achou) console.log('ERRO: o jogo não apareceu na Central:', id)
else {
  await js(`tv.est.aba = 1; jogoId = ${JSON.stringify(id)}; tv.refaz(1); 1`)
  await espera(1800)
  await foto('previa-banner')
  console.log('arte', await js(`JSON.stringify({ ...arte[${JSON.stringify(id)}], fotos: arte[${JSON.stringify(id)}].fotos.length })`))
  if (await js(`!!arte[${JSON.stringify(id)}].video`)) {
    await espera(6000)
    await foto('previa-video')
    console.log('video', await js("(v => v ? `tocando=${v.currentTime > 1} tamanho=${v.videoWidth}x${v.videoHeight} perdidos=${v.getVideoPlaybackQuality().droppedVideoFrames} erro=${v.error?.message ?? 'nenhum'}` : 'ERRO: não apareceu')(document.querySelector('#c-cena video'))"))
  }
}
await Promise.race([js("chamar('sair')"), espera(1500)])
process.exit(achou ? 0 : 1)
