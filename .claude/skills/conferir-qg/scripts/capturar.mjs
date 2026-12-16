// Walks every screen of QG's test copy in one look and measures it. Never presses "Jogar":
// buttons are run by calling them, never by A on a game, and nothing that opens a game is called.
// Usage: node capturar.mjs <output folder> <padrao|ps5|xbox> <referencias.json>
import fs from 'node:fs'
const [pasta, tema, refArq] = process.argv.slice(2)
const REF = JSON.parse(fs.readFileSync(refArq, 'utf8'))[tema] ?? {}
const espera = ms => new Promise(r => setTimeout(r, ms))

async function liga(filtro) {
  let t
  for (let i = 0; i < 60 && !t; i++) {
    try { t = (await (await fetch('http://127.0.0.1:9334/json')).json()).find(x => x.type === 'page' && filtro(x.url)) } catch {}
    if (!t) await espera(500)
  }
  if (!t) return null
  const w = new WebSocket(t.webSocketDebuggerUrl)
  await new Promise(r => (w.onopen = r))
  let n = 0
  const p = {}
  w.onmessage = e => { const m = JSON.parse(e.data); p[m.id]?.(m) }
  const c = (method, params = {}) => new Promise(r => { p[++n] = r; w.send(JSON.stringify({ id: n, method, params })) })
  const js = async e => { const r = (await c('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true })).result; if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text); return r.result?.value }
  const foto = async nome => { const r = await c('Page.captureScreenshot', { format: 'jpeg', quality: 95 }); fs.writeFileSync(`${pasta}/${nome}.jpg`, Buffer.from(r.result.data, 'base64')) }
  return { js, foto, fecha: () => w.close() }
}

// What is measured on each screen, in the page. Sizes in the screen's em (1em = the screen's height / 54).
const MEDE = `(ref => {
  const raiz = document.getElementById('console'), em = parseFloat(getComputedStyle(raiz ?? document.body).fontSize) || 20
  const W = innerWidth, H = innerHeight, r2 = v => Math.round(v / em * 10) / 10, achados = []
  const visivel = e => { for (let x = e; x && x.nodeType === 1; x = x.parentElement) { const s = getComputedStyle(x); if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity < .05) return false } const b = e.getBoundingClientRect(); return b.width > 1 && b.height > 1 }
  // What is really seen of a box: cut by every parent that hides what passes its edge.
  const visto = e => {
    let b = e.getBoundingClientRect(), [l, t, r, d] = [b.left, b.top, b.right, b.bottom]
    for (let x = e.parentElement; x && x !== document.documentElement; x = x.parentElement) {
      const s = getComputedStyle(x)
      if (s.overflowX !== 'visible' || s.overflowY !== 'visible') { const c = x.getBoundingClientRect(); l = Math.max(l, c.left); t = Math.max(t, c.top); r = Math.min(r, c.right); d = Math.min(d, c.bottom) }
    }
    return r - l > 1 && d - t > 1 ? { left: l, top: t, right: r, bottom: d } : null
  }
  const nome = e => e.id ? '#' + e.id : e.tagName.toLowerCase() + (e.className && typeof e.className === 'string' ? '.' + e.className.trim().split(/\\s+/).join('.') : '') + (e.dataset?.k ? '[' + e.dataset.k + ']' : '')
  const textoDe = e => (e.textContent || '').trim().replace(/\\s+/g, ' ').slice(0, 40)
  // Off the screen: anything seen that leaves it, but the row of tiles, which runs on by design.
  const fora = []
  for (const e of document.querySelectorAll('body *')) {
    if (!visivel(e) || e.closest('.trilho, #c-cena, #c-fundo, #c-sombra, #fundo, .lamina, #c-abrindo') || fora.some(f => f.contains(e))) continue
    const b = visto(e)
    if (b && (b.right > W + 2 || b.bottom > H + 2 || b.left < -2 || b.top < -2)) { fora.push(e); achados.push({ tipo: 'fora da tela', el: nome(e), texto: textoDe(e), caixa: [r2(b.left), r2(b.top), r2(b.right), r2(b.bottom)] }) }
  }
  // Text cut short: a box whose words do not fit.
  for (const e of document.querySelectorAll('span, b, small, em, h1, h2, p, button, li, time')) {
    // The tiles' names lie under their pictures (or out beside them, on purpose): not read as text.
    if (!visivel(e) || !visto(e) || e.closest('#c-cena, #c-fundo, .pg')) continue
    if (e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).overflow !== 'visible' && e.clientWidth > 0) achados.push({ tipo: 'texto cortado', el: nome(e), texto: textoDe(e) })
  }
  // Pictures: broken, or cut so much that the subject may be lost.
  for (const e of document.querySelectorAll('img')) {
    // data-corte-ok: a strip cut on purpose (the PC window's picture), looked at by eye instead.
    if (!visivel(e) || !visto(e) || e.hasAttribute('data-corte-ok')) continue
    if (!e.naturalWidth) { achados.push({ tipo: 'imagem quebrada', el: nome(e), src: e.src.slice(-60) }); continue }
    const s = getComputedStyle(e), b = e.getBoundingClientRect()
    if (s.objectFit !== 'cover') continue
    const ri = e.naturalWidth / e.naturalHeight, rb = b.width / b.height, corte = 1 - Math.min(ri, rb) / Math.max(ri, rb)
    if (corte > .45) achados.push({ tipo: 'imagem muito cortada', el: nome(e.parentElement) + ' img', corte: Math.round(corte * 100) + '%', posicao: s.objectPosition, src: decodeURI(e.src).split('/').slice(-2).join('/') })
  }
  // Boxes that cover each other, among the parts of the screen that must stand apart.
  const partes = ['#c-aba', '#c-icones', '#c-hora', '#c-titulo', '#c-dados', '#c-menu', '#c-cartoes', '.pg.at', '#c-lista h2', '#c-lista .corpo', '#c-lista .sobre', '#c-pe', '#c-abre .ola', '#c-modos', '#lista', '#painel', 'header', 'footer']
    .flatMap(q => [...document.querySelectorAll(q)]).filter(visivel)
  for (let i = 0; i < partes.length; i++) for (let j = i + 1; j < partes.length; j++) {
    const a = partes[i], b = partes[j]
    if (a.contains(b) || b.contains(a)) continue
    const x = visto(a), y = visto(b)
    if (!x || !y) continue
    const w = Math.min(x.right, y.right) - Math.max(x.left, y.left), h = Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top)
    if (w > em / 2 && h > em / 2) achados.push({ tipo: 'sobreposição', el: nome(a) + ' × ' + nome(b), area: [r2(w), r2(h)] })
  }
  // The console's own measures: each part where the real screen has it.
  for (const [q, m] of Object.entries(ref)) {
    const e = [...document.querySelectorAll(q)].find(visivel)
    if (!e) continue
    const b = e.getBoundingClientRect(), tem = { left: r2(b.left), top: r2(b.top), right: r2(W - b.right), bottom: r2(H - b.bottom), width: r2(b.width), height: r2(b.height) }
    for (const [k, v] of Object.entries(m)) if (k !== 'tol' && Math.abs(tem[k] - v) > (m.tol ?? .4)) achados.push({ tipo: 'medida diferente do console', el: q, medida: k, console: v, qg: tem[k] })
  }
  return achados
})`

// The close look (groups, gaps, icons, text, colours): its own file, run in the page as it is.
const AUDITA = fs.readFileSync(new URL('./auditar.js', import.meta.url), 'utf8')
const GRAU = { 'fora da tela': 'alto', 'sobreposição': 'alto', 'texto cortado': 'alto', 'imagem quebrada': 'bloqueio', 'imagem muito cortada': 'medio', 'medida diferente do console': 'medio', 'erro ao medir': 'bloqueio' }
const telas = []
async function registra(pg, nome, ref = {}) {
  await espera(650)
  await pg.foto(nome)
  let achados = [], extra = {}
  try { achados = (await pg.js(`${MEDE}(${JSON.stringify(ref)})`)).map(a => ({ grau: GRAU[a.tipo] ?? 'medio', ...a })) } catch (e) { achados = [{ tipo: 'erro ao medir', grau: 'bloqueio', texto: e.message }] }
  try { const r = await pg.js(AUDITA); achados.push(...r.achados); extra = { dpr: r.dpr, em: r.em, textos: r.textos, estilo: r.estilo } } catch (e) { achados.push({ tipo: 'erro ao medir', grau: 'bloqueio', texto: 'auditar: ' + e.message }) }
  telas.push({ tela: nome, achados, ...extra })
}

const m = await liga(u => !/aviso|pausa|contador/.test(u))
if (!m) { console.log('ERRO: a cópia de teste não abriu'); process.exit(1) }
const roda = async e => { try { return await m.js(e) } catch (x) { telas.push({ tela: 'script', achados: [{ tipo: 'erro', texto: x.message }] }) } }
await roda("localStorage.setItem('sons', 'nao'); 1")
for (let i = 0; i < 40; i++) { if (await roda("typeof tv !== 'undefined' && lib.games.length > 0")) break; await espera(500) }
await roda(`chamar('tema_qg', { novo: '${tema}' }).then(t => { aplicarTema(t); tv.titulo(); return t })`)
await espera(1500)
await registra(m, '01-abertura', REF.abertura)

await roda("mudarModo('console')")
await espera(900)
await roda("tv.est.tela = 'menu'; tv.est.aba = 1; tv.est.zona = 'fila'; tv.refaz(1); 1")
await espera(800)
// Every tile of the row, from the first.
const n = await roda("document.querySelectorAll('#c-elenco .pg').length") ?? 0
for (let k = 0; k < n; k++) await roda("tv.comando('esq'); 1")
for (let k = 0; k < n; k++) {
  await espera(900)
  await registra(m, `02-inicio-${String(k + 1).padStart(2, '0')}`, k === 0 ? REF.inicio : REF.inicio_outro)
  await roda("tv.comando('dir'); 1")
}
for (let k = 0; k < n; k++) await roda("tv.comando('esq'); 1")
await espera(900)
// The chosen game's buttons (the consoles' second line).
if (tema !== 'padrao') { await roda("tv.comando('baixo'); 1"); await registra(m, '03-botoes', REF.botoes); await roda("tv.est.zona = 'fila'; tv.pintar(); 1") }
if (tema === 'ps5') { await roda("tv.botoes().find(b => b[0] === '⋯')?.[2](); 1"); await registra(m, '04-opcoes', REF.opcoes); await roda("tv.comando('b'); 1") }
// Lists.
const item = async (re, nome, rolar = 0) => {
  const ok = await roda(`(() => { const b = tv.itens().find(x => ${re}.test(x[0])); if (!b) return false; b[2](); return true })()`)
  if (!ok) return
  await registra(m, nome, REF.lista)
  if (rolar) { for (let k = 0; k < rolar; k++) await roda("tv.comando('baixo'); 1"); await registra(m, nome + '-rolada', REF.lista) }
  await roda("tv.est.pilha = []; tv.est.tela = 'menu'; tv.pintar(); 1")
}
await item('/Conquistas|Troféus/', '05-conquistas', 12)
await item('/^Versão/', '06-versao')
await item('/^Configurações/', '07-configuracoes')
await item('/^Mais/', '08-mais')
await roda("tv.comando('menu'); 1"); await registra(m, '09-qg', REF.lista)
// Some lists are made after a reading (disk space): the screen is waited for until the new list is on top.
const naLista = async (t, nome) => {
  const antes = await roda("tv.est.pilha.length")
  const ok = await roda(`(() => { const l = tv.est.pilha.at(-1); const k = l?.ls.findIndex(x => x.t === ${JSON.stringify(t)}); if (k == null || k < 0) return false; l.i = k; tv.pintar(); l.ls[k].usa(); return true })()`)
  if (!ok) return
  for (let i = 0; i < 40 && (await roda("tv.est.pilha.length")) <= antes; i++) await espera(250)
  await espera(500)
  await registra(m, nome, REF.lista)
  await roda("tv.comando('b'); 1")
  await espera(400)
}
await naLista('Ajustes', '10-ajustes')
await naLista('Retrospectiva', '11-retrospectiva')
await naLista('Espaço em disco', '12-espaco')
await espera(1200)
await roda("tv.est.pilha = []; tv.est.tela = 'menu'; tv.pintar(); 1")
await espera(600)
// Each photo of the first game, whole.
const nf = await roda("(tv.itens().find(x => x[0] === 'Fotos') ? (tv.itens().find(x => x[0] === 'Fotos')[2](), document.querySelectorAll('#c-cena img').length >= 0) : false) && +(document.getElementById('c-conta').textContent.split('/')[1] || 0)") ?? 0
for (let k = 0; k < nf; k++) { await espera(700); await registra(m, `13-foto-${k + 1}`); await roda("tv.comando('dir'); 1") }
await roda("tv.comando('b'); 1")
// The windows over the game: the quick menu, the counter, a notice.
const janela = async (cmd, filtro, nome, fechar) => {
  if (!(await roda(`chamar('${cmd}').then(r => !!r).catch(() => false)`))) return
  await espera(1800)
  const j = await liga(filtro)
  if (j) { await registra(j, nome); j.fecha() } else telas.push({ tela: nome, achados: [{ tipo: 'janela não achada' }] })
  if (fechar) await roda(fechar)
  await espera(700)
}
await janela('pausa_teste', u => u.includes('pausa'), '14-pausa', "chamar('pausa_voltar')")
await janela('contador_teste', u => u.includes('contador'), '15-contador', "chamar('contador_teste')")
await roda("chamar('aviso_teste', { texto: 'Conquista desbloqueada\\nPrimeira vitória · 10 G' })")
await espera(1600)
{ const j = await liga(u => u.includes('aviso')); if (j) { await registra(j, '16-aviso'); j.fecha() } }
// A game opening (drawn only: nothing is opened).
await roda("(() => { const c = document.getElementById('console'); c.classList.add('fechado'); c.querySelector('#c-abrindo p').textContent = 'Abrindo'; return 1 })()")
await registra(m, '17-abrindo')
await roda("document.getElementById('console').classList.remove('fechado'); 1")
// The PC window.
await roda("mudarModo('pc')"); await espera(1200)
await registra(m, '18-pc')
await roda("aba = 'conquistas'; desenhar(); 1"); await registra(m, '19-pc-conquistas')

fs.writeFileSync(`${pasta}/medidas.json`, JSON.stringify(telas, null, 1))
await Promise.race([roda("chamar('sair')"), espera(1500)])
process.exit(0)
