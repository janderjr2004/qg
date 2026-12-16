'use strict'
// The look of a game without Claude: QG searches the Steam store (by name, or by the game's Steam number) and fetches
// banner, logo, cover, card, screenshots and trailer itself (src/visual.rs); the colour comes from the new banner, here.
const sem = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim()

// The game's accent from a picture, as the skill picks it: the most coloured hue, bright; text over it; a dark ground.
function coresDe(url) {
  return new Promise(ok => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onerror = () => ok(null)
    img.onload = () => {
      try {
        const k = Math.min(1, 300 / Math.max(img.naturalWidth, img.naturalHeight)), w = Math.max(1, Math.round(img.naturalWidth * k)), hh = Math.max(1, Math.round(img.naturalHeight * k))
        const c = document.createElement('canvas'); c.width = w; c.height = hh
        const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, w, hh)
        const d = g.getImageData(0, 0, w, hh).data, tons = {}
        for (let i = 0; i < d.length; i += 4) {
          if (d[i + 3] <= 200) continue
          const [h, s, v] = hsv(d[i] / 255, d[i + 1] / 255, d[i + 2] / 255)
          if (s > .35 && v > .3) { const t = (tons[Math.floor(h * 18)] ??= { peso: 0, l: [] }); t.peso += s * v; t.l.push([s * v, h, s, v]) }
        }
        const top = Object.values(tons).sort((a, b) => b.peso - a.peso)[0]
        if (!top) return ok(null)
        top.l.sort((a, b) => a[0] - b[0])
        const [, h, s, v] = top.l[Math.floor(top.l.length * .9)]
        const ac = hexa(rgbDe(h, Math.min(1, s), Math.max(.85, v))), escuro = hexa(rgbDe(h, .85, .16))
        const texto = contraste(ac, escuro) >= contraste(ac, '#ffffff') ? escuro : '#ffffff'
        ok(`${ac} ${texto} ${hexa(rgbDe(h, .72, .15))}`)
      } catch { ok(null) }
    }
    img.src = url
  })
}
function hsv(r, g, b) { const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; let h = 0; if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return [((h / 6) + 1) % 1, mx ? d / mx : 0, mx] }
function rgbDe(h, s, v) { const i = Math.floor(h * 6), f = h * 6 - i, p = v * (1 - s), q = v * (1 - f * s), t = v * (1 - (1 - f) * s); return [[v, t, p], [q, v, p], [p, v, t], [p, q, v], [t, p, v], [v, p, q]][i % 6] }
const hexa = c => '#' + c.map(x => Math.round(x * 255).toString(16).padStart(2, '0')).join('')
function luz(hx) { const c = [1, 3, 5].map(i => parseInt(hx.slice(i, i + 2), 16) / 255).map(x => x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4); return c[0] * .2126 + c[1] * .7152 + c[2] * .0722 }
const contraste = (a, b) => { const [x, y] = [luz(a), luz(b)].sort((p, q) => q - p); return (x + .05) / (y + .05) }

// The whole job for one game: fetch, then the colour, then the screens read it again.
async function aplicarVisual(g, appid, etapa = () => {}) {
  const tira = await window.__TAURI__.event.listen('visual-progresso', e => { if (e.payload.jogo === g.id) etapa(e.payload.etapa) })
  try {
    const r = await chamar('visual_auto', { jogo: g.id, appid: String(appid), video: true })
    await carregar()
    const b = arte[g.id]?.banner ?? arte[g.id]?.capa
    const cor = b && await coresDe(b)
    if (cor) { await chamar('salvar_cor', { jogo: g.id, cor }).catch(() => {}); await carregar() }
    return r
  } finally { tira() }
}
// The best store match for a name: same words first.
async function melhorDaLoja(nome) {
  const l = await chamar('steam_busca', { nome })
  const alvo = sem(nome)
  return l.find(x => sem(x.nome) === alvo) ?? l.find(x => sem(x.nome).startsWith(alvo) || alvo.startsWith(sem(x.nome))) ?? null
}
const temVisual = g => !!(arte[g.id]?.banner && (arte[g.id]?.fotos?.length ?? 0) > 1)

// ---- In the PC look: choose the game on the store, watch it come ----
function visualJanela(g, novo = false) {
  const busca = h('input', { type: 'search', value: g.name, 'aria-label': 'Nome do jogo na Steam' })
  const lista = h('ul', { class: 'loja-lista' }), estado = h('p', { class: 'nota conta-erro', role: 'status' })
  const escolhe = async (appid, nome) => {
    for (const b of lista.querySelectorAll('button')) b.disabled = true
    estado.textContent = `Baixando o visual de ${nome}…`
    try {
      const r = await aplicarVisual(g, appid, t => { estado.textContent = `${nome}: ${t}…` })
      $('#janela').close(); desenhar()
      avisar(`Visual de ${g.name} pronto: banner, logo${r.fotos ? `, ${r.fotos} fotos` : ''}${r.video ? ' e trailer' : ''}.`)
    } catch (e) { estado.textContent = String(e?.message ?? e); for (const b of lista.querySelectorAll('button')) b.disabled = false }
  }
  let t
  const procura = async () => {
    lista.replaceChildren(h('li', { class: 'nota' }, 'Procurando na Steam…'))
    try {
      const r = await chamar('steam_busca', { nome: busca.value.trim() })
      lista.replaceChildren(...(r.length ? r.map(x => h('li', {}, h('button', { type: 'button', onclick: () => escolhe(x.appid, x.nome) }, h('img', { src: x.img, alt: '' }), h('span', {}, x.nome)))) : [h('li', { class: 'nota' }, 'Nada com esse nome na Steam. Tente outro nome, ou adicione as imagens à mão.')]))
    } catch (e) { lista.replaceChildren(h('li', { class: 'nota' }, String(e?.message ?? e).includes('fetch') ? 'Sem internet.' : 'A Steam não respondeu. Tente de novo.')) }
  }
  busca.oninput = () => { clearTimeout(t); t = setTimeout(procura, 450) }
  const d = janela(
    h('h2', {}, novo ? `${g.name} foi adicionado` : `Visual de ${g.name}`),
    h('p', { class: 'nota' }, 'O QG busca na Steam banner, logo, capa, fotos e trailer do jogo (mesmo que você o tenha em outra loja). O que já existe vai para a pasta "antigas", nada é apagado.'),
    g.appid ? h('p', {}, h('button', { class: 'jogar', type: 'button', onclick: () => escolhe(g.appid, g.name) }, 'Buscar pelo número da Steam')) : '',
    h('label', {}, 'Procurar na Steam', busca), lista, estado,
    h('footer', {},
      h('button', { class: 'ligacao esq', type: 'button', onclick: () => completarTodos() }, 'Fazer para todos os jogos sem visual'),
      h('button', { class: 'ligacao', type: 'button', onclick: () => d.close() }, novo ? 'Agora não' : 'Fechar')))
  procura()
}

// Every game still without a look (and not an app or hidden): by its Steam number, else by its name's best match.
let completando = false
async function completarTodos() {
  if (completando) return avisar('Já está completando os visuais.')
  completando = true
  if ($('#janela').open) $('#janela').close()
  const faltam = lib.games.filter(g => !g.oculto && !g.baixar && !temVisual(g))
  let feitos = 0
  try {
    for (const [k, g] of faltam.entries()) {
      avisar(`Visual ${k + 1} de ${faltam.length}: ${g.name}…`)
      try {
        const appid = g.appid || (await melhorDaLoja(g.name))?.appid
        if (!appid) continue
        await aplicarVisual(g, appid)
        feitos++
      } catch {}
    }
  } finally { completando = false }
  desenhar()
  avisar(faltam.length ? `Visuais prontos: ${feitos} de ${faltam.length}.` : 'Todos os jogos já têm visual.')
}
