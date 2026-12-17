'use strict'
// The opening, the console mode and the controller. What app.js uses of it is in the first part.
let modoAtual = 'escolha', abrindo = null
const guardado = (k, v) => { try { return v === undefined ? localStorage.getItem(k) : localStorage.setItem(k, v) } catch { return null } }
const paraBaixar = () => lib.games.filter(g => g.baixar && !g.oculto).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
const ultimaDe = g => Math.max(g.ultima || 0, ...sessoes.filter(s => s.game === g.id && s.kind === 'jogo').map(s => s.start))
// Favourites first, then the most recent.
// Installed games only: the ones owned on a store but not installed are in "Para baixar".
const naFila = () => lib.games.filter(g => !g.oculto && !g.baixar).map(g => [ultimaDe(g), g]).sort((a, b) => (b[1].favorito - a[1].favorito) || b[0] - a[0]).map(x => x[1])
const ultimoJogado = () => lib.games.filter(g => !g.oculto && !g.baixar && ultimaDe(g) > 0).sort((a, b) => ultimaDe(b) - ultimaDe(a))[0]
const tempoDe = g => g.origem === 'Steam' ? g.minutos * 60 : soma(sessoes.filter(x => x.game === g.id)).tempo
function linhaTempo(g) {
  const t = tempoDe(g), u = ultimaDe(g)
  if (!t && !u) return 'Você ainda não jogou.'
  return `${t ? `${tempo(t)} jogados. ` : ''}${u ? `Última vez: ${quando(u).toLowerCase()}.` : ''}`
}

const tv = (() => {
  const el = id => document.getElementById('c-' + id), raiz = document.getElementById('console'), volta = (x, n) => ((x % n) + n) % n
  const est = { tela: 'titulo', aba: 1, i: 0, m: 0, foto: 0, modo: 0, pilha: [], preso: false, zona: 'fila' }
  let fila = [null]
  const g = () => fila[est.i]

  // ---- Sound: short, dry hits, and a low bed under the menu ----
  let ac, cama
  const comSom = () => guardado('sons') !== 'nao'
  function ligaSom() { try { ac ??= new AudioContext(); if (ac.state === 'suspended') ac.resume() } catch {} }
  function tom(f, ate, d, v, tipo = 'sine') { if (!ac || !comSom()) return; const o = ac.createOscillator(), n = ac.createGain(), t = ac.currentTime; o.type = tipo; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(ate, t + d); n.gain.setValueAtTime(v, t); n.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(n).connect(ac.destination); o.start(t); o.stop(t + d) }
  function sopro(d, v, de, ate) { if (!ac || !comSom()) return; const n = ac.sampleRate * d, b = ac.createBuffer(1, n, ac.sampleRate), x = b.getChannelData(0); for (let i = 0; i < n; i++) x[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * i / n); const s = ac.createBufferSource(), f = ac.createBiquadFilter(), q = ac.createGain(), t = ac.currentTime; s.buffer = b; f.type = 'bandpass'; f.Q.value = .9; f.frequency.setValueAtTime(de, t); f.frequency.exponentialRampToValueAtTime(ate, t + d); q.gain.value = v; s.connect(f).connect(q).connect(ac.destination); s.start() }
  // Each look has its own: QG's dry hits, PlayStation's soft glassy ticks and chimes, Xbox's short clicks.
  const SONS = {
    padrao: {
      item: () => tom(1500, 900, .045, .05, 'square'), troca: () => { sopro(.38, .22, 500, 3200); tom(95, 55, .22, .16) }, ok: () => { tom(140, 48, .3, .3); tom(900, 1400, .09, .05, 'triangle') }, volta: () => tom(420, 190, .12, .09, 'triangle'),
      abre: () => { tom(80, 30, .9, .5); sopro(.7, .35, 200, 2600); setTimeout(() => tom(62, 34, .7, .5), 330) },
    },
    ps5: {
      item: () => tom(2600, 2400, .035, .035), troca: () => { tom(1800, 1700, .06, .03); sopro(.22, .05, 1400, 3600) }, ok: () => { tom(1318, 1318, .16, .05); setTimeout(() => tom(1976, 1976, .22, .04), 70) }, volta: () => tom(1200, 820, .09, .04),
      abre: () => [880, 1108, 1318, 1760].forEach((f, k) => setTimeout(() => tom(f, f, .5, .045), k * 90)),
    },
    xbox: {
      item: () => tom(2200, 1600, .022, .06, 'triangle'), troca: () => { tom(520, 760, .07, .06, 'triangle'); sopro(.16, .07, 900, 2600) }, ok: () => { tom(660, 990, .07, .08, 'triangle'); setTimeout(() => tom(990, 1320, .08, .06, 'triangle'), 55) }, volta: () => tom(700, 420, .08, .07, 'triangle'),
      abre: () => { sopro(.8, .25, 300, 3400); tom(196, 392, .6, .2); setTimeout(() => tom(294, 588, .5, .14), 180) },
    },
  }
  const som = new Proxy({}, { get: (_, k) => (SONS[temaAtual()] ?? SONS.padrao)[k] })
  // The bed is only heard in the menu: never over a game, nor with the window put aside.
  function fundoSom() {
    const quer = ac && comSom() && modoAtual === 'console' && !est.preso && document.hasFocus()
    if (quer && !cama) {
      const n = ac.createGain(), f = ac.createBiquadFilter(), l = ac.createOscillator(), lg = ac.createGain()
      f.type = 'lowpass'
      f.frequency.value = 420
      n.gain.value = 0
      for (const x of [55, 82.4, 110.4, 164.8, 220.6]) { const o = ac.createOscillator(); o.type = temaAtual() === 'padrao' ? 'sawtooth' : 'sine'; o.frequency.value = x; o.detune.value = Math.random() * 12 - 6; o.connect(f); o.start() }
      l.frequency.value = .07
      lg.gain.value = 180
      l.connect(lg).connect(f.frequency)
      l.start()
      f.connect(n).connect(ac.destination)
      cama = n
    }
    if (!quer) calaMusica(.3)
    const leito = quer && !musica
    cama?.gain.setTargetAtTime(leito ? .045 : 0, ac.currentTime, leito ? 1.4 : .15)
  }
  const vibra = (forte, d) => navigator.getGamepads?.().find?.(x => x)?.vibrationActuator?.playEffect?.('dual-rumble', { duration: d, strongMagnitude: forte, weakMagnitude: forte * .7 })?.catch?.(() => {})

  // ---- Each game's picture, logo and colours ----
  // The picture on a small tile: its own one ("cartao"), an app's cover, or the banner.
  const cartao = x => arte[x.id]?.cartao ?? ((x.app && arte[x.id]?.capa) || banner(x))
  // On the consoles' square tiles: the game's own cover (square or upright) before a wide picture.
  // A wide picture ("cartao") would lose most of itself in a square: the banner is cut less, from its middle.
  // A wide picture in a square tile is cut where its drawing is, not in the middle:
  // the columns with the most detail, as a person would frame it. Kept per picture.
  const focos = new Map()
  function enquadra(img) {
    if (temaAtual() === 'padrao') return
    const w = img.naturalWidth, hh = img.naturalHeight
    if (!w || w / hh < 1.2) return
    let x = focos.get(img.src)
    if (x == null) {
      try {
        const W = 96, H = Math.max(8, Math.round(W * hh / w)), c = document.createElement('canvas')
        c.width = W; c.height = H
        const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, W, H)
        const d = g.getImageData(0, 0, W, H).data, lum = i => d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11
        const col = new Array(W).fill(0)
        for (let y = 1; y < H - 1; y++) for (let k = 1; k < W - 1; k++) {
          const i = (y * W + k) * 4
          col[k] += Math.abs(lum(i + 4) - lum(i - 4)) + Math.abs(lum(i + W * 4) - lum(i - W * 4))
        }
        const jan = Math.min(W, Math.round(H * img.clientWidth / Math.max(1, img.clientHeight)))
        let soma = col.slice(0, jan).reduce((a, b) => a + b, 0), melhor = soma, ini = 0
        for (let k = jan; k < W; k++) { soma += col[k] - col[k - jan]; if (soma > melhor * 1.02) { melhor = soma; ini = k - jan + 1 } }
        // centred on the weight of that detail, so nothing of it touches the edge
        let m = 0, t = 0
        for (let k = ini; k < ini + jan; k++) { m += col[k] * k; t += col[k] }
        const meio = t ? m / t : ini + jan / 2
        x = W > jan ? Math.round(Math.min(1, Math.max(0, (meio - jan / 2) / (W - jan))) * 100) : 50
      } catch { x = 50 }
      focos.set(img.src, x)
    }
    img.style.objectPosition = `${x}% 28%`
  }
  const quadro = x => temaAtual() === 'padrao' || x.app ? cartao(x) : arte[x.id]?.capa ?? banner(x) ?? cartao(x)
  const banner = x => arte[x.id]?.banner ?? arte[x.id]?.fotos[0] ?? arte[x.id]?.capa ?? null
  const imagens = x => [...new Set([arte[x.id]?.banner, ...arte[x.id]?.fotos ?? []].filter(Boolean))]
  async function pixels(url, w, h) {
    const im = new Image()
    im.crossOrigin = 'anonymous'
    im.src = url
    await im.decode()
    const c = document.createElement('canvas')
    c.width = w ?? im.naturalWidth
    c.height = h ?? im.naturalHeight
    const x = c.getContext('2d', { willReadFrequently: true })
    x.drawImage(im, 0, 0, c.width, c.height)
    return [x.getImageData(0, 0, c.width, c.height), c]
  }
  const CORES = { ameixa: ['#d77bff', '#1a0524', '#1a0f23'], grafite: ['#ff6b47', '#240a02', '#14171c'] }
  const auto = new Map()
  // The strongest hue of the picture, where none was chosen by hand.
  async function corAuto(url) {
    if (auto.has(url)) return auto.get(url)
    let cor = CORES.ameixa
    try {
      const { data: d } = (await pixels(url, 64, 36))[0], peso = new Array(24).fill(0)
      for (let i = 0; i < d.length; i += 4) {
        const [r, v, b] = [d[i] / 255, d[i + 1] / 255, d[i + 2] / 255], mx = Math.max(r, v, b), dif = mx - Math.min(r, v, b)
        if (mx < .15 || dif / mx < .25) continue
        const hue = (mx === r ? (v - b) / dif + 6 : mx === v ? (b - r) / dif + 2 : (r - v) / dif + 4) % 6
        peso[Math.floor(hue * 4) % 24] += dif * mx
      }
      const k = peso.indexOf(Math.max(...peso))
      if (peso[k] > 4) cor = [`hsl(${k * 15 + 7} 88% 62%)`, `hsl(${k * 15 + 7} 70% 9%)`, `hsl(${k * 15 + 7} 48% 10%)`]
    } catch {}
    auto.set(url, cor)
    return cor
  }
  const pinta = c => ['--ac', '--sa', '--base'].forEach((k, i) => raiz.style.setProperty(k, c[i]))
  async function cores() {
    const quer = guardado('cor') ?? 'jogo', x = g()
    if (x?.app) {
      const mao = arte[x.id]?.cor?.split(/\s+/)
      return pinta(mao?.length === 3 ? mao : x.cores)
    }
    if (CORES[quer] || !x) return pinta(CORES[quer] ?? CORES.ameixa)
    const mao = arte[x.id]?.cor?.split(/\s+/)
    if (mao?.length === 3 && mao.every(c => /^#[0-9a-f]{6}$/i.test(c))) return pinta(mao)
    const url = banner(x)
    const c = url ? await corAuto(url) : CORES.ameixa
    if (g() === x) pinta(c)
  }
  const logos = new Map()
  // A store's logo floats in an empty frame: the frame is cut off.
  async function logo(x) {
    const url = arte[x.id]?.logo
    if (!url) return null
    if (logos.has(url)) return logos.get(url)
    let r = null
    try {
      const [{ data: d, width: w, height: a }, c] = await pixels(url)
      let x0 = w, y0 = a, x1 = -1, y1 = -1
      for (let y = 0; y < a; y++) for (let k = 0; k < w; k++) if (d[(y * w + k) * 4 + 3] > 14) { if (k < x0) x0 = k; if (k > x1) x1 = k; if (y < y0) y0 = y; if (y > y1) y1 = y }
      if (x1 > x0 && y1 > y0) {
        const o = document.createElement('canvas')
        o.width = x1 - x0 + 1
        o.height = y1 - y0 + 1
        o.getContext('2d').drawImage(c, -x0, -y0)
        const q = o.width / o.height
        // Wide logos run along, tall ones stand: about the same weight on the screen.
        r = { src: o.toDataURL(), larg: Math.min(33, 15.5 * q ** .62, 11.2 * q) }
      }
    } catch {}
    logos.set(url, r)
    return r
  }

  // ---- The scene: a new picture cuts across the old one ----
  let vez = 0, naCena
  async function cena(url, dir = 1, corta = true) {
    if (url === naCena) return
    naCena = url
    const meu = ++vez, q = h('div', { class: 'q' })
    let im
    if (url) {
      im = new Image()
      im.src = url
      q.append(im)
      try { await im.decode() } catch { im.remove() }
    }
    if (meu !== vez) return
    // The consoles let one picture melt into the next.
    if (temaAtual() !== 'padrao') corta = false
    const velhas = [...el('cena').children], c = { duration: 560, easing: 'cubic-bezier(.65, 0, .1, 1)', fill: 'forwards' }
    el('cena').append(q)
    if (!corta) q.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 500 })
    else {
      const p = (a, b) => `polygon(${a}% 0, ${b}% 0, ${b - 20}% 100%, ${a - 20}% 100%)`
      q.animate(dir > 0 ? [{ clipPath: p(121, 150) }, { clipPath: p(-1, 150) }] : [{ clipPath: p(-30, -1) }, { clipPath: p(-30, 121) }], c)
      im?.animate([{ transform: `translateX(${dir * 9}%)` }, { transform: 'none' }], { ...c, duration: 760 })
      velhas.at(-1)?.animate([{ transform: 'none' }, { transform: `translateX(${dir * -7}%)` }], c)
      el('fio').animate([{ opacity: 1, clipPath: dir > 0 ? p(120, 122.4) : p(-2.4, 0) }, { opacity: 1, clipPath: dir > 0 ? p(-2.4, 0) : p(120, 122.4) }], { duration: 560, easing: c.easing })
    }
    setTimeout(() => velhas.forEach(v => v.remove()), 800)
  }
  // Nothing is kept on the card while a game runs: it needs the memory.
  function limpa() { vez++; naCena = undefined; el('cena').replaceChildren() }

  // ---- The menu ----
  const ABAS = [['Recentes', x => ultimaDe(x) > 0], ['Jogos', () => true], ['Ainda não jogados', x => !ultimaDe(x) && !tempoDe(x)], ['Aplicativos', null]]
  const APPS_ABA = 3
  const daAba = k => k === APPS_ABA ? aplicativos() : naFila().filter(ABAS[k][1])
  // The apps, all in one tile on the game rows; opening it goes to their own row.
  const GRUPO = { id: 'grupo-apps', grupo: true, name: 'Apps' }
  const filaDe = k => k === APPS_ABA ? daAba(k) : [...daAba(k), GRUPO, null]
  const COLUNAS = ['netflix', 'hbo', 'prime', 'disney']
  const SIGLA = { netflix: 'N', youtube: 'YT', prime: 'PV', disney: 'D+', hbo: 'HBO', globoplay: 'G', crunchyroll: 'CR', appletv: 'TV', paramount: 'P+', pluto: 'PL', twitch: 'TW', spotify: 'S' }
  // LB / RB: the next tab that has something in it (QG: all four; PlayStation: Games and Media).
  function trocaAba(d) {
    const t = temaAtual()
    const ks = (t === 'ps5' ? [1, APPS_ABA] : t === 'xbox' ? [] : ABAS.map((_, k) => k)).filter(k => daAba(k).length)
    if (ks.length < 2) return
    const p = ks.indexOf(est.aba)
    est.aba = ks[volta((p < 0 ? 0 : p) + d, ks.length)]
    est.m = 0; est.zona = 'fila'
    som.item()
    refaz(d)
  }
  function lasca(caixa, alvo) {
    let l = caixa.querySelector('.lasca')
    if (!l) { l = h('div', { class: 'lasca' }); caixa.prepend(l) }
    l.style.top = (alvo?.offsetTop ?? 0) + 'px'
    l.style.height = (alvo?.offsetHeight ?? 0) + 'px'
    l.style.width = (alvo ? alvo.offsetWidth + 30 : 0) + 'px'
  }
  function itens() {
    const x = g()
    if (!x) return [['Escolher um programa', '', adicionar], ['Procurar jogos instalados', '', procurar]]
    if (x.grupo) return [['Abrir', '', () => { som.ok(); est.aba = APPS_ABA; est.i = 0; refaz(1); pintar() }]]
    if (x.app) {
      const n = imagens(x).length
      return [['Abrir', '', tentar(async () => { som.ok(); await chamar('abrir_app', { id: x.app }); avisar(`Abrindo ${x.name}…`) })],
        n > 1 && ['Fotos', String(n), () => { vistas = null; est.tela = 'fotos'; est.foto = 0; som.ok(); pintar() }],
        ['Mais', '', () => mais(x)]].filter(Boolean)
    }
    const b = build(x.build), n = imagens(x).length
    return [['Jogar', '', () => jogarAgora()],
      !x.abrir && ['Versão', nomeBuild(x.build), () => versoesDe(x)],
      b?.settings && ['Configurações', '', () => configurar(b)],
      conq[x.id] && [temaAtual() === 'ps5' ? 'Troféus' : 'Conquistas', `${conq[x.id].feitas}/${conq[x.id].total}`, () => conquistasDe(x)],
      n > 1 && ['Fotos', String(n), () => { vistas = null; est.tela = 'fotos'; est.foto = 0; som.ok(); pintar() }],
      ['Mais', '', () => mais(x)]].filter(Boolean)
  }
  // The consoles' home has a row of games and, under it, the chosen game's buttons. PlayStation shows only
  // "Jogar" and a round "⋯" that opens the rest in a small menu; Xbox shows them all as wide cards.
  function botoes() {
    const it = itens()
    if (temaAtual() !== 'ps5' || it.length < 3) return it
    const x = g()
    return [it[0], ['⋯', '', () => abre({ titulo: x?.name ?? 'Opções', pop: true, ls: it.slice(1).map(([t, v, f]) => ({ t, v: () => v ?? '', sobre: () => '', usa: f })) })]]
  }
  function menu(caixa, ls, at, escolhe) {
    const l = caixa.querySelector('.lasca') ?? h('div', { class: 'lasca' })
    caixa.replaceChildren(l, ...ls.map(([t, s], k) => h('button', { class: 'it' + (k === at ? ' at' : ''), 'data-k': t, onclick: () => escolhe(k) }, t, s && h('small', {}, s))))
    lasca(caixa, caixa.querySelector('.at'))
  }
  function pintar() {
    raiz.dataset.tela = est.tela
    topo()
    if (est.tela === 'titulo') {
      const ops = abertura(), escolhe = k => { if (est.modo === k) comando('a'); else { est.modo = k; som.item(); pintar() } }
      est.modo = Math.min(est.modo, ops.length - 1)
      if (temaAtual() === 'padrao') menu(el('modos'), ops, est.modo, escolhe); else rostos(ops, escolhe)
    }
    const tema = temaAtual(), it = tema === 'padrao' ? itens() : botoes()
    est.m = Math.min(est.m, it.length - 1)
    if (tema === 'padrao') est.zona = 'menu'
    raiz.dataset.zona = est.zona
    raiz.toggleAttribute('data-pop', est.tela === 'lista' && !!est.pilha.at(-1)?.pop)
    menu(el('menu'), it, est.zona === 'menu' ? est.m : -1, k => { if (est.zona === 'menu' && est.m === k) comando('a'); else { est.zona = 'menu'; est.m = k; som.item(); pintar() } })
    const bs = [...raiz.querySelectorAll('.pg')], tr = raiz.querySelector('.trilho')
    bs.forEach((b, k) => b.classList.toggle('at', k === est.i))
    if (tr && temaAtual() === 'padrao') {
      const em = parseFloat(getComputedStyle(raiz).fontSize), cabe = Math.max(1, Math.floor((innerWidth / em - 24) / 14.4))
      tr.style.transform = `translateX(${-Math.max(0, est.i - cabe + 1) * 14.4}em)`
    } else if (tr) {
      // The consoles' rows: small tiles before the chosen one, which is bigger and has room after it.
      const css = getComputedStyle(raiz), em = parseFloat(css.fontSize), v = k => (parseFloat(css.getPropertyValue(k)) || 0) * em
      // PlayStation writes the chosen one's name under the next tiles: room for it at the end of the row.
      const nome = temaAtual() === 'ps5' ? (g()?.name.length ?? 0) * .62 * 1.2 * em : 0
      const fim = est.i * (v('--pg') + v('--pg-gap')) + v('--pg-at') + Math.max(v('--pg-folga'), nome), cabe = innerWidth - 2 * tr.offsetLeft
      tr.style.transform = `translateX(${-Math.max(0, fim - cabe)}px)`
    }
    cartoes()
    if (est.tela === 'lista') pintaLista()
    if (est.tela === 'fotos') el('conta').textContent = `${est.foto + 1} / ${(vistas ?? imagens(g())).length}`
    const D = { menu: [['A', 'Escolher'], ['lados', est.aba === APPS_ABA ? 'Trocar de app' : 'Trocar de jogo'], ['cima', 'Menu'], ...est.aba === APPS_ABA ? [['B', 'Voltar']] : [], ['menu', 'QG']], lista: [['A', 'Escolher'], ['B', 'Voltar']], fotos: [['lados', 'Próxima'], ['B', 'Voltar']] }[est.tela] ?? []
    el('pe').replaceChildren(...D.map(([k, t]) => h('span', {}, tecla(k), t)))
  }
  // A controller button drawn in QG's way: A in the colour, the others plain; the arrows as a cross with its arms lit.
  function tecla(k) {
    const ns = 'http://www.w3.org/2000/svg', svg = (vb, partes) => {
      const s = document.createElementNS(ns, 'svg')
      s.setAttribute('viewBox', vb)
      s.setAttribute('aria-hidden', 'true')
      for (const [d, apagado] of partes) { const p = document.createElementNS(ns, 'path'); p.setAttribute('d', d); if (apagado) p.setAttribute('class', 'apagado'); s.append(p) }
      return s
    }
    const cruz = acesos => svg('0 0 24 24', [['M9 0h6v8.2L12 11 9 8.2Z', !acesos.includes('c')], ['M9 24h6v-8.2L12 13l-3 2.8Z', !acesos.includes('c')], ['M0 9v6h8.2L11 12 8.2 9Z', !acesos.includes('l')], ['M24 9v6h-8.2L13 12l2.8-3Z', !acesos.includes('l')]])
    if (k === 'lados') return h('kbd', { title: 'Esquerda e direita' }, cruz('l'))
    if (k === 'cima') return h('kbd', { title: 'Cima e baixo' }, cruz('c'))
    if (k === 'menu') return h('kbd', { title: 'Menu' }, svg('0 0 24 20', [['M2 2h20v3.4H2Z'], ['M2 8.3h20v3.4H2Z'], ['M2 14.6h20V18H2Z']]))
    // PlayStation's buttons are shapes: A is the cross, B the circle, X the square, Y the triangle.
    if (temaAtual() === 'ps5' && FORMAS[k]) return h('kbd', { class: 'forma f-' + k.toLowerCase(), title: k }, svg('0 0 24 24', [[FORMAS[k]]]))
    return h('kbd', { class: (k === 'A' ? 'a ' : '') + 'b-' + k.toLowerCase() }, k)
  }
  // The top of the screen: QG's tab name; PlayStation's two tabs; Xbox's profile and its points.
  function topo() {
    const t = temaAtual(), a = el('aba')
    // PlayStation's round face at the top right: the account's picture or initials.
    const rosto = document.querySelector('#c-icones .eu'), pf = typeof eu !== 'undefined' && eu?.perfil
    if (rosto) { rosto.textContent = pf?.avatar_url ? '' : pf ? iniciais(pf.nome) : 'QG'; rosto.style.backgroundImage = pf?.avatar_url ? `url("${pf.avatar_url}")` : ''; rosto.dataset.nome = pf?.nome ?? '' }
    if (t === 'ps5') return a.replaceChildren(h('span', { class: est.aba !== APPS_ABA ? 'on' : '' }, 'Jogos'), h('span', { class: est.aba === APPS_ABA ? 'on' : '' }, 'Mídia'))
    if (t === 'xbox') {
      const pontos = Object.values(conq).reduce((n, c) => n + c.pontos, 0)
      // With an online account, its picture and name, as the console shows the gamertag.
      const p = typeof eu !== 'undefined' && eu?.perfil
      const av = p?.avatar_url ? h('img', { class: 'av', src: p.avatar_url, alt: '' }) : h('i', { class: 'av' }, p ? iniciais(p.nome) : 'QG')
      return a.replaceChildren(av, h('span', { class: 'gt' }, h('b', {}, p?.nome ?? 'QG'), h('small', {}, h('i', { class: 'g' }, 'G'), ' ', pontos.toLocaleString('pt-BR'))))
    }
    // QG's own look: every tab named, the one in use marked (LB / RB move between them).
    a.replaceChildren(...ABAS.map(([n], k) => h('span', { class: k === est.aba ? 'on' : '' }, n)))
  }
  const NS = 'http://www.w3.org/2000/svg'
  function desenho(d, vb = '0 0 24 24') { const s = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path'); s.setAttribute('viewBox', vb); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', d); s.append(p); return s }
  const DESENHOS = { Videogame: 'M7 7h10c3 0 4.5 2.4 5 6s.5 6-1.8 6c-1.6 0-2.4-1.5-3.8-3H7.6c-1.4 1.5-2.2 3-3.8 3C1.5 19 1.5 16.5 2 13s2-6 5-6ZM7 10.5v4M5 12.5h4M15.5 11.5h.01M17.5 13.5h.01', PC: 'M3 4h18v12H3ZM8 20h8M12 16v4', Continuar: 'M8 5v14l11-7Z' }
  // The opening as the consoles have it: who plays, in big round (or square) faces.
  function rostos(ops, escolhe) {
    const u = ultimoJogado(), ola = el('abre').querySelector('.ola')
    // With an account, by name.
    const quem = typeof eu !== 'undefined' && eu?.perfil?.nome
    ola.replaceChildren(h('b', {}, temaAtual() === 'ps5' ? (quem ? `Boas-vindas de volta, ${quem}` : 'Boas-vindas de volta ao QG') : quem ? `Olá, ${quem}!` : 'Olá!'), h('span', {}, 'Como você quer jogar?'))
    el('modos').replaceChildren(...ops.map(([t, sub], k) => h('button', { class: 'perfil' + (k === est.modo ? ' at' : ''), onclick: () => escolhe(k) },
      h('span', { class: 'av' }, t === 'Continuar' && u && quadro(u) ? h('img', { src: quadro(u), alt: '' }) : desenho(DESENHOS[t] ?? DESENHOS.Continuar)),
      h('b', {}, t), h('small', {}, sub))))
  }
  // Beside or under the chosen game, the consoles show cards: its trophies (or points), its hours, its version.
  function cartoes() {
    const c = el('cartoes'), t = temaAtual(), x = g()
    if (t === 'padrao' || !x || x.grupo || x.app || est.tela === 'titulo') return c.replaceChildren()
    const q = conq[x.id], tt = tempoDe(x), u = ultimaDe(x), ls = []
    if (q) ls.push(t === 'ps5'
      ? h('div', { class: 'cartao trofeus' }, h('i', { class: 'taca' }), h('span', {}, h('small', {}, 'Progresso'), h('b', {}, `${Math.round(q.feitas / q.total * 100)}%`)), h('span', { class: 'fim' }, h('small', {}, 'Conquistados'), h('b', {}, `${q.feitas}/${q.total}`)))
      : h('div', { class: 'cartao trofeus' }, h('small', {}, 'Conquistas'), h('b', {}, `${q.pontos}/${q.pontos_total} G`), h('div', { class: 'barra' }, h('i', { style: `width:${q.pontos / q.pontos_total * 100}%` })), h('small', {}, `${q.feitas} de ${q.total} desbloqueadas`)))
    ls.push(h('div', { class: 'cartao' }, h('small', {}, 'Tempo de jogo'), h('b', {}, tt > 59 ? tempo(tt) : '–'), h('small', {}, u ? `Última vez: ${quando(u).toLowerCase()}` : 'Você ainda não jogou')))
    if (x.build) ls.push(h('div', { class: 'cartao' }, h('small', {}, 'Versão'), h('b', {}, nomeBuild(x.build)), h('small', {}, versoes[x.build] ? `Compilação ${versoes[x.build]}` : 'Emulador')))
    c.replaceChildren(...ls)
  }
  const FORMAS = { A: 'M5.2 3.8 12 10.6l6.8-6.8 1.4 1.4-6.8 6.8 6.8 6.8-1.4 1.4-6.8-6.8-6.8 6.8-1.4-1.4 6.8-6.8-6.8-6.8Z', B: 'M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18Zm0 2a7 7 0 1 0 0 14 7 7 0 0 0 0-14Z', X: 'M4 4h16v16H4Zm2 2v12h12V6Z', Y: 'M12 3 22 20H2Zm0 4L5.5 18h13Z' }
  // The opening's choices: going on with the last game, or one of the two modes.
  function abertura() {
    const u = ultimoJogado()
    return [u && ['Continuar', u.name, () => continuar(u)], ['Videogame', 'Tela cheia, no controle', () => mudarModo('console')], ['PC', 'Janela, com mouse e teclado', () => mudarModo('pc')]].filter(Boolean)
  }
  async function continuar(x) {
    await mudarModo('console')
    jogoId = x.id
    est.aba = 1
    refaz()
    jogarAgora()
  }
  function elenco() {
    el('elenco').replaceChildren(h('div', { class: 'trilho' }, fila.map((x, k) => h('button', { class: 'pg' + (x ? '' : ' mais') + (x?.grupo ? ' grupo' : '') + (x?.app ? ' app' : ''), 'aria-label': x?.name ?? 'Adicionar jogo', 'data-id': x?.id ?? '', onclick: () => { if (k !== est.i) return irPara(k); est.zona = 'fila'; comando('a') } },
      h('span', {}, x ? (x.favorito ? '★ ' : '') + x.name : '+'),
      x?.grupo && h('div', { class: 'colunas' }, COLUNAS.map(id => { const [, nome, ac] = APPS.find(a => a[0] === id), f = arte['app-' + id]?.banner
        return h('div', { class: 'col', style: `--ac-app:${ac}` }, f && h('img', { src: f, alt: '', onerror: e => e.target.remove() }), h('b', {}, nome)) })),
      x && !x.grupo && quadro(x) && h('img', { crossorigin: 'anonymous', src: quadro(x), alt: '', onload: e => enquadra(e.target), onerror: e => e.target.remove() }),
      x && !x.grupo && !x.app && arte[x.id]?.logo && h('img', { class: 'marca', src: arte[x.id].logo, alt: '', onerror: e => e.target.remove() })))))
  }
  function letras(t) {
    const c = el('titulo')
    c.classList.remove('logo')
    c.classList.toggle('longo', t.length > 14)
    c.setAttribute('aria-label', t)
    c.replaceChildren(...t.split(/\s+/).flatMap((p, k) => [k ? ' ' : '', h('span', {}, [...p].map(x => h('i', {}, x)))]).filter(Boolean))
    c.querySelectorAll('i').forEach((x, k) => x.animate([{ transform: 'translateY(112%) skewX(-18deg)' }, { transform: 'none' }], { duration: 430, delay: 130 + k * 17, easing: 'cubic-bezier(.15,.9,.2,1)', fill: 'backwards' }))
  }
  async function mostra() {
    const x = g()
    if (x && !x.app && !x.grupo) jogoId = x.id
    midia(x)
    const u = x ? ultimaDe(x) : 0, t = x ? tempoDe(x) : 0
    el('dados').replaceChildren(...!x ? [h('span', {}, 'Coloque qualquer jogo do seu PC no QG.')] : x.grupo ? [h('span', {}, 'Netflix, YouTube, Prime Video, Disney+, HBO Max, Globoplay, Crunchyroll, Apple TV, Paramount+, Pluto TV, Twitch e Spotify')] : x.app ? [] : !t && !u ? [h('span', {}, 'Você ainda não jogou.')] : [t > 59 && h('span', {}, h('b', {}, tempo(t)), ' jogados'), u && h('span', {}, h('b', {}, quando(u)), ' foi a última vez')].filter(Boolean))
    el('dados').animate([{ opacity: 0, transform: 'translateX(-1em)' }, { opacity: 1, transform: 'none' }], { duration: 380, delay: 320, fill: 'backwards', easing: 'ease-out' })
    cores()
    const l = x && await logo(x)
    if (g() !== x) return
    if (!l) return letras(x?.name ?? 'Adicionar jogo')
    const c = el('titulo'), im = h('img', { src: l.src, alt: '' })
    c.className = 'logo'
    c.setAttribute('aria-label', x.name)
    c.style.setProperty('--lg', l.larg + 'em')
    c.replaceChildren(im)
    // The logo comes in cut on the slant, as the picture does, then settles.
    im.animate([{ clipPath: 'polygon(-40% 0, -20% 0, -40% 100%, -60% 100%)', transform: 'translateX(-2.5em) scale(1.06)' }, { clipPath: 'polygon(-40% 0, 125% 0, 105% 100%, -60% 100%)', transform: 'none' }], { duration: 520, delay: 160, easing: 'cubic-bezier(.15,.9,.2,1)', fill: 'backwards' })
  }
  function irPara(k) {
    const antes = est.i
    if (k < 0 || k >= fila.length || k === antes) return som.volta()
    est.i = k
    est.m = 0
    est.zona = 'fila'
    som.troca()
    vibra(.35, 90)
    if (g()) cena(banner(g()), k > antes ? 1 : -1)
    mostra()
    pintar()
  }
  // Makes the menu again from the library, on the same game.
  function refaz(dir) {
    const antes = jogoId
    if (!daAba(est.aba).length) est.aba = 1
    fila = filaDe(est.aba)
    let k = fila.findIndex(x => x?.id === antes)
    if (k < 0 && est.aba === APPS_ABA) k = dir === undefined ? Math.min(est.i, fila.length - 1) : 0
    if (k < 0 && est.aba !== 1 && dir === undefined) { est.aba = 1; fila = filaDe(1); k = fila.findIndex(x => x?.id === antes) }
    est.i = Math.max(0, k)
    elenco()
    if (!est.preso && g()) cena(banner(g()), dir ?? 1, dir !== undefined)
    mostra()
    pintar()
  }

  // ---- Lists ----
  // { titulo, ls: [{ t, v, gira, usa, sobre, medida }], i, aoSair }
  function abre(l) {
    l.i ??= 0
    est.pilha.push(l)
    est.tela = 'lista'
    if (!l.semSom) som.ok()
    pintar()
  }
  const sai = tentar(async () => {
    const l = est.pilha.pop()
    som.volta()
    if (!est.pilha.length) est.tela = 'menu'
    pintar()
    await l?.aoSair?.()
  })
  async function fimListas(aviso) {
    est.pilha = []
    est.tela = 'menu'
    await carregar()
    refaz()
    if (aviso) avisar(aviso)
  }
  function pintaLista() {
    const l = est.pilha.at(-1), c = el('lista')
    l.i = Math.max(0, Math.min(l.ls.length - 1, l.i))
    let d = c.querySelector('.dentro')
    if (c.l !== l) {
      c.l = l
      d = h('div', { class: 'dentro' }, h('div', { class: 'lasca' }))
      const trilha = est.pilha.slice(0, -1).map(x => x.titulo)
      c.replaceChildren(trilha.length ? h('p', { class: 'trilha' }, trilha.join('  ›  ')) : '', h('h2', {}, l.titulo), h('div', { class: 'corpo' }, d), h('div', { class: 'sobre' }))
      c.animate([{ opacity: 0, transform: 'translateX(-2em)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.15,.9,.2,1)' })
    }
    d.replaceChildren(d.querySelector('.lasca'), ...l.ls.map((x, k) => h('button', { class: 'ln' + (k === l.i ? ' at' : '') + (x.d ? ' com-d' : '') + (x.cls ? ' ' + x.cls : ''), onclick: () => { if (l.i === k) comando('a'); else { l.i = k; som.item(); pintar() } } }, h('span', {}, x.t, x.d && h('small', { class: 'd' }, x.d)), h('em', { class: x.gira ? 'v' : '' }, x.v?.() ?? ''))))
    const at = d.querySelector('.at')
    lasca(d, at)
    // As many rows as fit, the chosen one kept in the middle: nine plain rows, fewer with a second line.
    const corpo = c.querySelector('.corpo')
    corpo.style.maxHeight = ''
    const cabe = at ? Math.max(1, Math.floor(corpo.clientHeight / at.offsetHeight)) : 9
    // Whole rows only: a tall row cut in half at the foot reads as a mistake.
    if (at && l.ls.length > cabe) corpo.style.maxHeight = cabe * at.offsetHeight + 'px'
    if (at) d.style.transform = `translateY(${-Math.max(0, Math.min(l.i - Math.floor((cabe - 1) / 2), l.ls.length - cabe)) * at.offsetHeight}px)`
    const x = l.ls[l.i]
    c.querySelector('.sobre').replaceChildren(x ? x.sobre?.() ?? '' : l.vazio ?? 'Nada aqui.', x?.medida !== undefined ? h('div', { class: 'medida' }, h('i', { style: `width:${x.medida}%` })) : '')
  }
  const pergunta = (titulo, texto, sim, f) => abre({ titulo, ls: [{ t: sim, usa: f, sobre: () => texto }, { t: 'Voltar', usa: sai, sobre: () => texto }], i: 1 })

  function versoesDe(x) {
    const usa = id => tentar(async () => { await chamar('salvar_jogo', { jogo: { ...x, build: id } }); await fimListas() })
    abre({ titulo: 'Versão', i: Math.max(0, lib.builds.findIndex(b => b.id === x.build)), ls: [
      ...lib.builds.map(b => {
        const s = soma(sessoes.filter(y => y.game === x.id && y.build === b.id))
        return { t: b.name, v: () => x.build === b.id ? 'Em uso' : '', usa: usa(b.id), sobre: () => `${s.n ? `${tempo(s.tempo)} jogados.` : 'Ainda não jogada.'}\n${s.fps ? `${numero(s.fps)} FPS em média` : 'Sem medição de FPS'}`, medida: s.fps ? Math.min(100, s.fps / 60 * 100) : undefined }
      }),
      { t: 'Direto', v: () => x.build ? '' : 'Em uso', usa: usa(''), sobre: () => 'Abre o programa sem emulador.' },
    ] })
  }
  const configurar = tentar(async b => {
    if (rodando) return avisar('Feche o jogo para mudar as configurações.')
    await abrirOpcoes()
    if (!opcoes?.length) return avisar('Esta versão não tem configurações para mudar.')
    const grupos = new Map()
    for (const o of opcoes) { const n = grupo(o); grupos.set(n, [...grupos.get(n) ?? [], o]) }
    const ls = [{ t: 'Perfis', sobre: () => 'Mais FPS, Bonito, ou do seu jeito.', usa: () => perfis(b) }]
    if (b.presets.length) {
      let p = b.preset
      const at = () => b.presets.find(y => y.id === p)
      ls.push({ t: 'Modo de abertura', v: () => at()?.name ?? '', sobre: () => at()?.about ?? '', gira: tentar(async d => {
        p = b.presets[volta(b.presets.findIndex(y => y.id === p) + d, b.presets.length)].id
        pintar()
        await chamar('salvar_build', { build: { ...build(b.id), preset: p } })
        await carregar()
      }) })
    }
    for (const [nome, os] of grupos) ls.push({ t: nome, v: () => String(os.length), sobre: () => '', usa: () => {
      const mud = {}
      abre({ titulo: nome, ls: os.map(o => {
        const vs = o.values.map(v => Array.isArray(v) ? v : [v, palavra(v)]), inicial = o.value
        if (b.format === 'darner') vs.unshift([null, 'Padrão'])
        if (o.value !== null && !vs.some(y => y[0] === o.value)) vs.push([o.value, palavra(o.value)])
        return { t: o.label, v: () => vs.find(y => y[0] === o.value)?.[1] ?? '', sobre: () => o.about, gira: d => {
          o.value = vs[volta(vs.findIndex(y => y[0] === o.value) + d, vs.length)][0]
          if (o.value === inicial) delete mud[o.key]; else mud[o.key] = o.value
        } }
      }), aoSair: async () => {
        if (!Object.keys(mud).length) return
        try { await chamar('salvar_opcoes', { build: b.id, mudancas: mud }) } catch (e) { est.pilha = []; est.tela = 'menu'; pintar(); throw e }
        avisar('Configurações salvas.')
      } })
    } })
    abre({ titulo: 'Configurações', ls, vazio: 'Esta versão não tem configurações.' })
  })
  // Done first (the newest on top), then those under way (the furthest along first), then the rest.
  function conquistasDe(x) {
    const c = conq[x.id], feita = a => a.pct >= 100
    const ls = [...c.lista].sort((a, b) => feita(b) - feita(a) || (feita(a) ? (b.quando ?? 0) - (a.quando ?? 0) : b.pct - a.pct) || a.id - b.id)
    const dia = t => new Date(t * 1000).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' })
    const t = temaAtual(), ps = t === 'ps5', xb = t === 'xbox'
    abre({ titulo: ps ? 'Troféus' : 'Conquistas', ls: [
      { t: 'Seu progresso', cls: ps ? 'tr tr-resumo' : '', d: ps ? `${Math.round(c.feitas / c.total * 100)}% · ${['platina', 'ouro', 'prata', 'bronze'].map(gr => `${c.lista.filter(a => a.grau === gr && feita(a)).length} ${gr}`).join(', ')}` : `${c.pontos} de ${c.pontos_total} G`, v: () => `${c.feitas} de ${c.total}`, sobre: () => `${plural(c.andamento, 'conquista em andamento.', 'conquistas em andamento.')}\nO larp, o VODKA e o Clancy gravam o progresso.`, medida: c.feitas / c.total * 100 },
      ...ls.map(a => ({ t: a.nome, d: a.desc, cls: ps ? `tr tr-${a.grau}${feita(a) ? ' feita' : ''}` : xb ? `xc${feita(a) ? ' feita' : ''}` : '', v: () => feita(a) ? (ps ? 'Conquistado' : xb ? `${a.pontos}G` : 'Feita') : a.pct ? `${a.pct}%` : xb ? `${a.pontos}G` : '', sobre: () => `${a.pontos} G${feita(a) && a.quando ? `, feita em ${dia(a.quando)}` : ''}`, medida: a.pct })),
    ] })
  }
  function mais(x) {
    const l = sessoes.filter(s => s.game === x.id && s.kind === 'jogo').sort((a, b) => b.start - a.start)
    const imagem = (extra, aviso) => () => arquivos('foto', 'Escolha a imagem', async f => { await chamar('adicionar_fotos', { jogo: x.id, arquivos: [f], capa: false, ...extra }); await fimListas(aviso) })
    abre({ titulo: 'Mais', ls: [
      l.length && { t: 'Histórico', v: () => plural(l.length, 'partida', 'partidas'), sobre: () => 'Suas partidas, da mais nova para a mais antiga.', usa: () => abre({ titulo: 'Histórico', ls: l.slice(0, 80).map(s => ({ t: new Date(s.start * 1000).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }), v: () => `${nomeBuild(s.build)}, ${tempo(s.played)}`, sobre: () => s.fps ? `${numero(s.fps)} FPS em média` : '' })) }) },
      x.build && build(x.build)?.settings && { t: 'Saves', sobre: () => 'Cópias do seu progresso, para voltar atrás.', usa: () => saves(build(x.build)) },
      !x.app && { t: 'Favorito', v: () => x.favorito ? 'Sim' : 'Não', sobre: () => 'Os favoritos ficam na frente, com uma estrela.', gira: tentar(async () => { x.favorito = !x.favorito; pintar(); await chamar('salvar_jogo', { jogo: { ...x } }); await carregar(); elenco(); pintar() }) },
      !x.abrir && lib.builds.length > 1 && { t: 'Comparar versões', sobre: () => 'FPS e engasgos de cada emulador.', usa: () => comparar(x) },
      build(x.build)?.presets.length > 1 && { t: 'Comparar modos', sobre: () => 'Qual modo de abertura roda melhor neste jogo.', usa: () => compararModos(x) },
      { t: 'Visual automático', sobre: () => 'Banner, logo, capa, fotos e trailer, buscados na Steam pelo nome do jogo.', usa: tentar(async () => {
        const x = g(); avisar(`Procurando ${x.name} na Steam…`)
        const appid = x.appid || (await melhorDaLoja(x.name))?.appid
        if (!appid) return avisar('Não achei esse jogo na Steam. No modo PC dá para procurar por outro nome.')
        await aplicarVisual(x, appid, t => avisar(`${x.name}: ${t}…`)); await fimListas(`Visual de ${x.name} pronto.`)
      }) },
      { t: 'Trocar banner', sobre: () => 'A imagem que ocupa a tela.', usa: imagem({ banner: true }, 'Banner trocado.') },
      { t: 'Adicionar foto', sobre: () => 'Aparece em Fotos.', usa: imagem({}, 'Foto adicionada.') },
      { t: 'Trocar vídeo', sobre: () => `Passa no fundo quando você para ${x.app ? 'neste app' : 'neste jogo'}. Sem som.`, usa: () => arquivos('video', 'Escolha o vídeo', async f => { await chamar('adicionar_midia', { jogo: x.id, arquivo: f, tipo: 'video' }); await fimListas('Vídeo trocado.') }) },
      { t: 'Trocar música', sobre: () => `Toca quando você para ${x.app ? 'neste app' : 'neste jogo'}.`, usa: () => arquivos('musica', 'Escolha a música', async f => { await chamar('adicionar_midia', { jogo: x.id, arquivo: f, tipo: 'musica' }); await fimListas('Música trocada.') }) },
      !x.app && { t: 'Esconder este jogo', sobre: () => 'Dá para mostrar de novo no menu QG.', usa: tentar(async () => { await chamar('salvar_jogo', { jogo: { ...x, oculto: true } }); await fimListas(`${x.name} foi escondido.`) }) },
    ].filter(Boolean) })
  }
  // Choosing a file with the controller: each folder is a list over the one before.
  const arquivos = tentar(async (tipo, titulo, usar, caminho = '') => {
    const l = await chamar('pastas', { caminho, tipo })
    abre({ titulo: caminho ? caminho.split('\\').filter(Boolean).pop() : titulo, vazio: 'Nada para escolher nesta pasta.', ls: l.map(([nome, onde, pasta]) => ({ t: nome, v: () => pasta ? 'Pasta' : '', sobre: () => onde, usa: pasta ? () => arquivos(tipo, titulo, usar, onde) : tentar(() => usar(onde)) })) })
  })
  const adicionar = () => arquivos('exe', 'Adicionar jogo', exe => {
    const partes = exe.split('\\'), nome = partes.length > 2 ? partes.at(-2) : partes.at(-1).replace(/\.exe$/i, '')
    const salvar = b => tentar(async () => {
      const id = novoId(nome)
      await chamar('salvar_jogo', { jogo: { id, name: nome, exe, build: b } })
      jogoId = id
      est.aba = 1
      await fimListas(`${nome} foi adicionado.`)
    })
    abre({ titulo: nome, ls: [{ t: 'Abrir direto', sobre: () => 'Jogo normal de PC.', usa: salvar('') }, ...lib.builds.map(b => ({ t: `Com ${b.name}`, sobre: () => 'Emulador.', usa: salvar(b.id) }))] })
  })
  const procurar = tentar(async () => { som.ok(); avisar('Procurando jogos…'); await chamar('procurar'); await fimListas(); avisar(plural(naFila().length, 'jogo no QG.', 'jogos no QG.')) })
  function sistema() {
    const escondidos = lib.games.filter(x => x.oculto)
    const p = typeof eu !== 'undefined' && eu?.perfil
    abre({ titulo: 'QG', ls: [
      // The online account: entering needs a keyboard, so it is done in the PC look.
      { t: 'Conta', v: () => p ? p.nome : 'Sem conta', sobre: () => p ? `${p.bio ? p.bio + ' ' : ''}${sinc.erro ? 'Não deu para enviar: ' + sinc.erro : sinc.quando ? `Horas e conquistas enviadas às ${new Date(sinc.quando).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}.` : ''}` : 'Entre ou crie sua conta para ter um perfil com suas horas e conquistas. Abre no modo PC, porque precisa de teclado.',
        usa: () => p ? abre({ titulo: 'Conta', ls: [
          { t: 'Enviar agora', sobre: () => 'Manda suas horas e conquistas para o perfil.', usa: tentar(async () => { await sincronizar(true); avisar(sinc.erro || 'Enviado.'); pintar() }) },
          { t: 'Editar perfil', sobre: () => 'Nome, foto e o texto sobre você. Abre no modo PC.', usa: async () => { await mudarModo('pc'); contaJanela() } },
          { t: 'Sair da conta', sobre: () => 'O que está no seu PC continua.', usa: tentar(async () => { await contaSair(); est.pilha = []; est.tela = 'menu'; pintar(); avisar('Você saiu da conta.') }) },
        ] }) : (async () => { await mudarModo('pc'); contaJanela() })() },
      { t: 'Amigos', v: () => !p ? '' : (amigos.recebidos.length ? `${amigos.recebidos.length} pedido${amigos.recebidos.length > 1 ? 's' : ''} · ` : '') + (onlineAgora().length ? `${onlineAgora().length} online` : String(amigos.lista.length)),
        sobre: () => p ? (onlineAgora().map(id => `${nomeDe(id)}: ${statusDe(id).toLowerCase()}.`).join(' ') || 'Ninguém online agora.') : 'Entre na sua conta para ter amigos.',
        usa: () => p ? amigosConsole() : (async () => { await mudarModo('pc'); contaJanela('entrar', 'Entre na sua conta para ter amigos.') })() },
      { t: 'Ajustes', sobre: () => 'Tema, cor, sons, vídeo, avisos, gravação, saves no OneDrive e abrir sozinho.', usa: () => ajustes() },
      { t: 'Atualizações', v: () => obra ? 'Em andamento' : '', sobre: () => 'As versões novas dos emuladores.', usa: () => atualizacoes() },
      { t: 'Espaço em disco', sobre: () => 'O que ocupa, e o que dá para apagar com segurança.', usa: () => espaco() },
      { t: 'Retrospectiva', sobre: () => 'Suas horas, a semana, os recordes e os marcos.', usa: () => retrospectiva() },
      naFila().length > 6 && { t: 'Ir para', sobre: () => 'Achar um jogo pela primeira letra.', usa: () => irParaLetra() },
      { t: 'Álbum', sobre: () => 'Suas capturas de tela, por jogo.', usa: () => album() },
      { t: 'Adicionar jogo', sobre: () => 'Escolher um programa do seu PC.', usa: adicionar },
      paraBaixar().length && { t: 'Para baixar', v: () => String(paraBaixar().length), sobre: () => 'Jogos da sua conta Steam ou Epic que não estão instalados. A abre a loja para instalar.', usa: () => abre({ titulo: 'Para baixar', ls: paraBaixar().map(x => ({ t: x.name, v: () => x.origem, sobre: () => `Abre a ${x.origem} para instalar. Quando terminar, ele aparece na sua fileira.`, usa: tentar(async () => { await baixar(x); som.ok() }) })) }) },
      { t: 'Completar visuais', sobre: () => 'Busca na Steam o visual de todos os jogos que ainda não têm.', usa: () => { som.ok(); completarTodos() } },
      { t: 'Procurar jogos', sobre: () => 'Steam, Epic, GOG e Xbox.', usa: procurar },
      escondidos.length && { t: 'Jogos escondidos', v: () => String(escondidos.length), sobre: () => '', usa: () => abre({ titulo: 'Jogos escondidos', ls: escondidos.map(x => ({ t: x.name, sobre: () => 'Mostrar de novo.', usa: tentar(async () => { await chamar('salvar_jogo', { jogo: { ...x, oculto: false } }); await fimListas() }) })) }) },
      { t: 'Modo PC', sobre: () => 'Uma janela, com mouse e teclado.', usa: () => mudarModo('pc') },
      { t: 'Desligar', sobre: () => 'Suspender, desligar ou reiniciar o PC.', usa: () => energia() },
      { t: 'Sair do QG', sobre: () => '', usa: () => chamar('sair') },
    ].filter(Boolean) })
  }

  // Friends with the controller: requests to answer, who is on, each friend's games and achievements.
  // Looking someone up by name needs a keyboard, so it opens in the PC look.
  const feito = f => tentar(async () => { await f(); som.ok(); est.pilha = []; est.tela = 'menu'; pintar(); sistema(); amigosConsole() })
  function amigosConsole() {
    abre({ titulo: 'Amigos', ls: [
      ...amigos.recebidos.map(id => ({ t: nomeDe(id), v: () => 'Quer ser seu amigo', sobre: () => amigos.perfis[id]?.bio ?? '', usa: () => abre({ titulo: nomeDe(id), ls: [
        { t: 'Aceitar', sobre: () => 'Vocês passam a ver quem está online e jogando o quê.', usa: feito(() => aceitar(id)) },
        { t: 'Recusar', sobre: () => '', usa: feito(() => desfazer(id)) },
        { t: 'Bloquear', sobre: () => 'Não te acha mais nem manda pedidos.', usa: feito(() => bloquear(id)) }] }) })),
      ...emOrdem(amigos.lista).map(id => ({ t: nomeDe(id), v: () => (typeof conversa === 'function' && conversa(id).naoLidas ? `${conversa(id).naoLidas} msg · ` : '') + statusDe(id), sobre: () => amigos.perfis[id]?.bio ?? '', usa: () => perfilConsole(id) })),
      { t: 'Adicionar amigos', sobre: () => 'Procurar pelo nome de jogador. Abre no modo PC, porque precisa de teclado.', usa: async () => { await mudarModo('pc'); amigosJanela('buscar') } },
    ] })
  }
  const perfilConsole = tentar(async id => {
    const r = await perfilDe(id)
    const c = typeof conversa === 'function' ? conversa(id) : { msgs: [], naoLidas: 0 }
    const manda = f => tentar(async () => { await f(); som.ok(); avisar('Enviado.'); pintar() })
    abre({ titulo: r.p?.nome ?? nomeDe(id), ls: [
      // The chat with the controller: read, answer with a ready line, send the latest capture.
      { t: 'Mensagens', v: () => c.naoLidas ? `${c.naoLidas} nova${c.naoLidas > 1 ? 's' : ''}` : String(c.msgs.length), sobre: () => c.msgs.at(-1) ? `${c.msgs.at(-1).de === eu.id ? 'Você' : nomeDe(id)}: ${resumo(c.msgs.at(-1))}` : 'Nenhuma mensagem ainda.',
        usa: () => { marcarLidas(id); abre({ titulo: `Conversa com ${nomeDe(id)}`, i: Math.max(0, Math.min(c.msgs.length, 30) - 1), ls: c.msgs.length ? c.msgs.slice(-30).map(m => ({ t: resumo(m), v: () => horaCurta(m.criada_em), sobre: () => `${m.de === eu.id ? 'Você' : nomeDe(id)}${m.anexo ? '. Prints e replays abrem no modo PC.' : '.'}` })) : [{ t: 'Nenhuma mensagem ainda', sobre: () => 'Use "Responder rápido".' }] }) } },
      { t: 'Responder rápido', sobre: () => 'Frases prontas, sem teclado.', usa: () => abre({ titulo: 'Responder rápido', ls: RAPIDAS.map(f => ({ t: f, sobre: () => `Manda para ${nomeDe(id)}.`, usa: manda(() => enviarTexto(id, f)) })) }) },
      { t: 'Mandar último print', sobre: () => 'O print mais novo de Vídeos › Capturas.', usa: manda(() => enviarUltima(id, 'print')) },
      { t: 'Mandar último replay', sobre: () => 'O replay mais novo de Vídeos › Capturas (até 50 MB).', usa: manda(() => enviarUltima(id, 'replay')) },
      ...(r.fechado ? [{ t: 'Perfil só para amigos', sobre: () => 'Este perfil mostra horas e conquistas só para amigos.' }] : [
        ...r.jogos.map(j => ({ t: j.nome, v: () => tempo(j.minutos * 60), sobre: () => j.ultima_vez ? `Última vez: ${quando(Date.parse(j.ultima_vez) / 1000).toLowerCase()}.` : '' })),
        ...r.conquistas.map(c => ({ t: c.nome, v: () => `${c.pontos} G`, sobre: () => 'Conquista desbloqueada.' }))]),
      { t: 'Desfazer amizade', sobre: () => 'Aperte A para desfazer.', usa: feito(() => desfazer(id)) },
    ] })
  })
  function irParaLetra() {
    const todos = naFila(), ini = x => x.name.trim()[0]?.toUpperCase() ?? '#', ls = [...new Set(todos.map(ini))].sort((a, b) => a.localeCompare(b, 'pt-BR'))
    abre({ titulo: 'Ir para', ls: ls.map(L => {
      const deL = todos.filter(x => ini(x) === L).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
      return { t: L, v: () => plural(deL.length, 'jogo', 'jogos'), sobre: () => deL.map(x => x.name).join('\n'), usa: () => {
        if (deL.length === 1) { jogoId = deL[0].id; est.aba = 1; est.pilha = []; est.tela = 'menu'; return refaz(1) }
        abre({ titulo: L, ls: deL.map(x => ({ t: x.name, sobre: () => linhaTempo(x), usa: () => { jogoId = x.id; est.aba = 1; est.pilha = []; est.tela = 'menu'; refaz(1) } })) })
      } }
    }) })
  }

  // ---- A game's video and music ----
  let musica, esperaMidia, esperaVideo
  const quer = k => guardado(k) !== 'nao'
  function calaMusica(d = .6) {
    const m = musica
    musica = undefined
    if (!m) return
    const t0 = performance.now(), v = m.volume, i = setInterval(() => { const p = (performance.now() - t0) / 1000 / d; if (p >= 1) { clearInterval(i); m.pause(); m.removeAttribute('src') } else m.volume = v * (1 - p) }, 40)
  }
  function midia(x) {
    clearTimeout(esperaMidia)
    clearTimeout(esperaVideo)
    const a = x ? arte[x.id] : null, url = a?.musica
    if (musica?.dataset.url !== url) calaMusica()
    if (est.preso || modoAtual !== 'console') return calaMusica(.2)
    if (url && !musica && quer('musica') && comSom()) esperaMidia = setTimeout(() => {
      if (g() !== x || est.preso) return
      const m = musica = new Audio(url)
      m.dataset.url = url
      m.loop = true
      m.volume = 0
      m.play().then(() => { const i = setInterval(() => { if (musica !== m) return clearInterval(i); m.volume = Math.min(.35, m.volume + .02); if (m.volume >= .35) clearInterval(i) }, 60); fundoSom() }).catch(() => { if (musica === m) musica = undefined })
    }, 900)
    if (a?.video && quer('video')) esperaVideo = setTimeout(() => {
      const q = el('cena').lastElementChild
      if (g() !== x || est.preso || est.tela === 'fotos' || !q || q.querySelector('video')) return
      const v = h('video', { src: a.video })
      v.muted = v.loop = v.autoplay = v.playsInline = true
      v.onplaying = () => v.classList.add('ver')
      q.append(v)
      v.play().catch(() => v.remove())
    }, 2200)
  }

  // ---- Apps: a window of the browser, over the whole screen ----
  const APPS = [['netflix', 'Netflix', '#e50914', '#fff', '#1c0304'], ['youtube', 'YouTube', '#ff3b30', '#fff', '#1d0706'], ['prime', 'Prime Video', '#2aa9ff', '#02131f', '#06182a'], ['disney', 'Disney+', '#3f7bff', '#fff', '#070d2b'], ['hbo', 'HBO Max', '#5b6cff', '#fff', '#070a26'], ['globoplay', 'Globoplay', '#ff5a36', '#fff', '#260a04'], ['crunchyroll', 'Crunchyroll', '#ff7a1a', '#1f0d00', '#241002'], ['appletv', 'Apple TV', '#e8e8ed', '#111', '#121214'], ['paramount', 'Paramount+', '#2f6bff', '#fff', '#04102e'], ['pluto', 'Pluto TV', '#ffe24a', '#1a1600', '#14120a'], ['twitch', 'Twitch', '#a56bff', '#16062b', '#170b2b'], ['spotify', 'Spotify', '#2ee06a', '#03210e', '#071a0e']]
  const aplicativos = () => APPS.map(([id, name, ...c]) => ({ id: 'app-' + id, app: id, name, cores: c }))

  // ---- Before a game: what weighs on the PC ----
  async function confere(x) {
    if (!x.build || guardado('preparo') === 'nao') return false
    let p
    try { p = await chamar('preparo') } catch { return false }
    const pouca = p.ram < 9000, cheia = (p.vram ?? 0) > 2200
    if (!p.apps.length || (!pouca && !cheia)) return false
    const gb = mb => `${(mb / 1024).toFixed(1).replace('.', ',')} GB`
    const texto = () => `RAM livre: ${gb(p.ram)}${p.vram ? `\nVRAM já ocupada: ${gb(p.vram)} de ${gb(p.vram_total)}` : ''}`
    const lista = { titulo: 'Antes de jogar', ls: [], semSom: true }
    const monta = () => {
      lista.ls = [
        { t: 'Jogar assim mesmo', sobre: texto, usa: () => { est.pilha = []; est.tela = 'menu'; jogarAgora(false, true) } },
        ...p.apps.map(a => ({ t: `Fechar ${a.nome}`, v: () => gb(a.mb), sobre: () => 'Fecha como se você clicasse no X.', usa: tentar(async () => {
          await chamar('fechar_app', { exe: a.exe })
          avisar(`Fechando ${a.nome}…`)
          await new Promise(f => setTimeout(f, 2500))
          p = await chamar('preparo')
          monta()
          pintar()
        }) })),
        { t: 'Não avisar mais', sobre: () => 'Dá para ligar de novo em QG, Ajustes.', usa: () => { guardado('preparo', 'nao'); est.pilha = []; est.tela = 'menu'; jogarAgora(false, true) } },
      ]
    }
    monta()
    abre(lista)
    return true
  }

  // ---- Charts ----
  const grafico = (vs, max) => h('div', { class: 'grafico' }, vs.map(v => h('span', {}, h('em', {}, v.n ?? ''), h('i', { style: `height:${Math.max(.15, (v.v || 0) / (max || 1) * 6.5)}em${v.fraca ? ';opacity:.45' : ''}` }), v.t ?? '')))
  const texto = t => h('div', {}, t)

  // ---- After a game ----
  function relatorio(s) {
    const x = lib.games.find(y => y.id === s.game), antes = sessoes.filter(y => y.game === s.game && y.build === s.build && y.kind === 'jogo' && y.fps && y.start < s.start).sort((a, b) => b.start - a.start)
    const ant = antes[0], gb = mb => `${(mb / 1024).toFixed(1).replace('.', ',')} GB`
    const d = ant && s.fps ? s.fps - ant.fps : 0, ls = [{ t: 'Tempo jogado', v: () => tempo(s.played), sobre: () => `${nomeBuild(s.build)}. ${tempo(tempoDe(x ?? { id: s.game }))} no total.` }]
    if (s.fps) ls.push({ t: 'FPS médio', v: () => numero(s.fps) + (Math.abs(d) >= .1 ? ` (${d > 0 ? '+' : '−'}${numero(Math.abs(d))})` : ''), sobre: () => h('div', {}, texto(ant ? `Na partida anterior foram ${numero(ant.fps)}. Só quadros reais, sem frame generation.` : 'Só quadros reais, sem frame generation.'), antes.length ? grafico([...antes.slice(0, 9).reverse(), s].map(y => ({ v: y.fps, n: numero(y.fps), fraca: y !== s })), Math.max(...antes.slice(0, 9).map(y => y.fps), s.fps)) : '') })
    if (s.leituras > 11) ls.push({ t: 'Engasgos', v: () => `${Math.round(s.engasgos / s.leituras * 100)}% das medições`, sobre: () => `Em ${s.engasgos} de ${s.leituras} medições houve uma parada de mais de 0,15 segundo.${ant?.leituras > 11 ? ` Na anterior foram ${Math.round(ant.engasgos / ant.leituras * 100)}%.` : ''}` })
    if (s.vram) ls.push({ t: 'Pico de VRAM', v: () => gb(s.vram), sobre: () => `O limite era ${gb(s.limite)}. ${s.vram > s.limite ? 'Passou: é aí que as travadas fortes aparecem. Texturas menores ajudam.' : s.vram > s.limite * .94 ? 'Chegou bem perto.' : 'Ficou com folga.'}`, medida: Math.min(100, s.vram / (s.limite || s.vram) * 100) })
    abre({ titulo: 'Relatório', ls })
  }
  const versusDe = x => lib.builds.map(b => ({ b, l: sessoes.filter(s => s.game === x.id && s.build === b.id && s.kind === 'jogo').sort((a, c) => a.start - c.start) }))
  function comparar(x) {
    const max = Math.max(1, ...sessoes.filter(s => s.game === x.id).map(s => s.fps || 0))
    abre({ titulo: 'Comparar versões', ls: versusDe(x).map(({ b, l }) => {
      const s = soma(l), m = l.filter(y => y.leituras > 11), tot = m.reduce((a, y) => a + y.leituras, 0), eng = m.reduce((a, y) => a + y.engasgos, 0), com = l.filter(y => y.fps)
      return { t: b.name, v: () => s.fps ? `${numero(s.fps)} FPS` : 'Sem medição', sobre: () => h('div', {}, texto(`${s.n ? `${tempo(s.tempo)} em ${plural(s.n, 'partida', 'partidas')}.` : 'Ainda não jogada.'}${tot ? ` Engasgos em ${Math.round(eng / tot * 100)}% das medições.` : ''}`), com.length ? grafico(com.slice(-12).map(y => ({ v: y.fps, n: Math.round(y.fps) })), max) : '', com.length ? texto('FPS das últimas partidas. As configurações mudaram entre elas.') : '') }
    }) })
  }
  // The build's ways of opening, side by side, from the games played in each.
  function compararModos(x) {
    const b = build(x.build), l = sessoes.filter(s => s.game === x.id && s.build === b.id && s.kind === 'jogo' && s.preset)
    const de = p => {
      const m = l.filter(s => s.preset === p.id).sort((a, c) => a.start - c.start), lidas = m.filter(y => y.leituras > 11)
      const tot = lidas.reduce((a, y) => a + y.leituras, 0), eng = lidas.reduce((a, y) => a + y.engasgos, 0)
      return { p, m, s: soma(m), eng: tot ? Math.round(eng / tot * 100) : null }
    }
    const ms = b.presets.map(de), max = Math.max(1, ...ms.map(y => y.s.fps)), com = ms.filter(y => y.s.fps)
    const melhor = com.slice().sort((a, c) => c.s.fps - a.s.fps)[0]
    abre({ titulo: 'Comparar modos', ls: [
      { t: 'Resumo', v: () => melhor ? `Melhor: ${melhor.p.name}` : 'Sem medição', sobre: () => com.length ? h('div', {}, texto('FPS médio de cada modo, só quadros reais.'), grafico(ms.map(y => ({ v: y.s.fps, n: y.s.fps ? numero(y.s.fps) : '', t: y.p.name, fraca: y.p.id !== b.preset })), max), texto('O mais forte é o modo em uso.')) : 'Jogue um pouco em cada modo para comparar. Só contam as partidas abertas pelo QG.' },
      ...ms.map(({ p, m, s, eng }) => ({ t: p.name, v: () => s.fps ? `${numero(s.fps)} FPS` : 'Sem medição', sobre: () => h('div', {}, texto(`${p.id === b.preset ? 'Em uso. ' : ''}${s.n ? `${plural(s.n, 'partida', 'partidas')}, ${tempo(s.tempo)}.` : 'Ainda não jogado neste modo.'}${eng !== null ? ` Engasgos em ${eng}% das medições.` : ''}`), p.about ? texto(p.about) : '', m.some(y => y.fps) ? grafico(m.filter(y => y.fps).slice(-12).map(y => ({ v: y.fps, n: Math.round(y.fps) })), max) : '') })),
    ] })
  }
  // What was reached, game by game, the newest first.
  function marcos() {
    const out = [], por = new Map()
    for (const s of sessoes.filter(y => y.kind === 'jogo').sort((a, c) => a.start - c.start)) {
      const x = por.get(s.game) ?? { t: 0, n: 0 }, nome = lib.games.find(y => y.id === s.game)?.name ?? 'um jogo', antes = x.t
      por.set(s.game, x)
      x.t += s.played
      x.n++
      for (const hs of [1, 10, 25, 50, 100, 250, 500, 1000]) if (antes < hs * 3600 && x.t >= hs * 3600) out.push({ id: `h${hs}:${s.game}`, t: `${plural(hs, 'hora', 'horas')} de ${nome}`, quando: s.end })
      for (const n of [10, 50, 100, 250, 500]) if (x.n === n) out.push({ id: `n${n}:${s.game}`, t: `${n} partidas de ${nome}`, quando: s.end })
      if (s.leituras > 11 && !s.engasgos && !x.liso) { x.liso = true; out.push({ id: `liso:${s.game}`, t: `Primeira partida sem engasgos em ${nome}`, quando: s.end }) }
    }
    return out.sort((a, c) => c.quando - a.quando)
  }
  // Those reached since last seen, told once. The first time, all are taken as seen.
  function marcosNovos() {
    const l = marcos(), vistos = JSON.parse(guardado('marcos') ?? 'null')
    guardado('marcos', JSON.stringify(l.map(m => m.id)))
    return vistos ? l.filter(m => !vistos.includes(m.id)) : []
  }
  function retrospectiva() {
    const l = sessoes.filter(s => s.kind === 'jogo'), dia = 864e5, zero = new Date().setHours(0, 0, 0, 0), entre = (a, b) => l.filter(s => s.start * 1000 >= a && s.start * 1000 < b).reduce((t, s) => t + s.played, 0)
    const sem = entre(zero - 6 * dia, zero + dia), ant = entre(zero - 13 * dia, zero - 6 * dia), jogos = lib.games.map(x => [tempoDe(x), x]).filter(y => y[0] > 0 && !y[1].oculto && y[1].appid != 431960).sort((a, b) => b[0] - a[0])
    const porJogo = new Map()
    for (const s of l.filter(s => s.start * 1000 >= zero - 6 * dia)) porJogo.set(s.game, (porJogo.get(s.game) ?? 0) + s.played)
    const semana = [...porJogo].map(([id, t]) => [t, lib.games.find(x => x.id === id)?.name ?? 'Outro']).filter(y => y[0] >= 60).sort((a, b) => b[0] - a[0]), mcs = marcos()
    const longa = l.slice().sort((a, b) => b.played - a.played)[0], rapida = l.filter(s => s.fps && s.played > 600).sort((a, b) => b.fps - a.fps)[0]
    const data = s => new Date(s.start * 1000).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' })
    const dias = [...Array(14)].map((_, i) => { const a = zero - (13 - i) * dia; return { v: entre(a, a + dia), t: String(new Date(a).getDate()) } })
    for (const d of dias) d.n = d.v >= 1800 ? `${Math.round(d.v / 3600)}h` : ''
    abre({ titulo: 'Retrospectiva', ls: [
      { t: 'Esta semana', v: () => tempo(sem), sobre: () => h('div', {}, texto(`Na semana anterior foram ${tempo(ant)}. ${plural(dias.slice(7).filter(d => d.v >= 60).length, 'dia jogado', 'dias jogados')} nesta semana.`), grafico(dias, Math.max(...dias.map(d => d.v)))) },
      semana.length && { t: 'Jogo da semana', v: () => semana[0][1], sobre: () => h('div', {}, ...semana.slice(0, 6).map(([t, n]) => texto(`${n}: ${tempo(t)}`))) },
      mcs.length && { t: 'Marcos', v: () => String(mcs.length), sobre: () => `O mais novo: ${mcs[0].t}.`, usa: () => abre({ titulo: 'Marcos', ls: mcs.map(m => ({ t: m.t, v: () => quando(m.quando), sobre: () => '' })) }) },
      jogos.length && { t: 'Mais jogado', v: () => jogos[0][1].name, sobre: () => h('div', {}, ...jogos.slice(0, 5).map(([t, x]) => texto(`${x.name}: ${tempo(t)}`))) },
      { t: 'Tempo total', v: () => tempo(jogos.reduce((t, y) => t + y[0], 0)), sobre: () => `Em ${plural(jogos.length, 'jogo', 'jogos')}.` },
      longa && { t: 'Maior partida', v: () => tempo(longa.played), sobre: () => `${lib.games.find(x => x.id === longa.game)?.name ?? 'Jogo'}, em ${data(longa)}.` },
      rapida && { t: 'Recorde de FPS', v: () => numero(rapida.fps), sobre: () => `${nomeBuild(rapida.build)}, em ${data(rapida)}, numa partida de ${tempo(rapida.played)}.` },
    ].filter(Boolean) })
  }

  // ---- Saves ----
  const saves = tentar(async b => {
    const l = await chamar('saves', { build: b.id }), nomes = { jogo: 'Antes de jogar', voce: 'Guardado por você', antes: 'Antes de restaurar' }
    const data = id => { const m = id.match(/^(\d{4})(\d\d)(\d\d)-(\d\d)(\d\d)/); return m ? `${m[3]}/${m[2]}, ${m[4]}:${m[5]}` : id }
    abre({ titulo: 'Saves', ls: [
      { t: 'Guardar agora', sobre: () => 'O QG já guarda uma cópia sempre que você joga por ela.', usa: tentar(async () => { const novo = await chamar('guardar_saves', { build: b.id }); est.pilha.pop(); avisar(novo ? 'Save guardado.' : 'Nada mudou desde a última cópia.'); await saves(b) }) },
      ...l.map(id => ({ t: data(id), v: () => nomes[id.split('-').at(-1)] ?? '', sobre: () => 'Voltar a este ponto. O save de hoje é guardado antes.', usa: () => pergunta('Restaurar', `Voltar o save do ${b.name} para ${data(id)}? O save atual fica guardado na lista, então dá para desfazer.`, 'Restaurar', tentar(async () => { await chamar('restaurar_saves', { build: b.id, id }); await fimListas('Save restaurado.') })) })),
    ] })
  })

  // ---- Sets of options ----
  const PERFIS = [
    ['Mais FPS', 'Imagem mais simples, para o jogo rodar mais solto.', { upscaler_mode: 'performance', texture_detail: '2 levels down', shadow_soft_shadows: 'low', global_illumination_quality: 'low', lighting_quality: 'low' }],
    ['Equilibrado', 'Meio-termo entre imagem e FPS.', { upscaler_mode: 'balanced', texture_detail: '1 level down', shadow_soft_shadows: 'medium', global_illumination_quality: 'medium', lighting_quality: 'medium' }],
    ['Bonito', 'Luz, sombras e distância melhores. Custa FPS e memória de vídeo.', { upscaler_mode: 'quality', texture_detail: '1 level down', shadow_soft_shadows: 'medium', global_illumination_quality: 'high', lighting_quality: 'high', directional_shadow_quality: 'medium', local_shadow_quality: 'medium', reflection_quality: 'medium', water_quality: 'medium', volumetrics_quality: 'medium', tree_quality: 'medium', object_detail_distance: '0.5', lod_scale: '0.5', grass_lod: '0.5' }],
  ]
  const perfis = tentar(async b => {
    const todos = await chamar('perfis', { novo: null }), meus = todos[b.id] ??= {}
    const agora = () => Object.fromEntries(opcoes.filter(o => o.value !== null).map(o => [o.key, o.value]))
    // What the player had before any set was ever used, so it is always a step away.
    if (!meus['Como estava']) { meus['Como estava'] = agora(); await chamar('perfis', { novo: todos }) }
    const aplica = (nome, p) => tentar(async () => {
      const mud = {}
      for (const o of opcoes) { const v = p[o.key]; if (v !== undefined && v !== o.value && (o.values.some(y => (Array.isArray(y) ? y[0] : y) === v) || nome in meus)) mud[o.key] = v }
      if (Object.keys(mud).length) await chamar('salvar_opcoes', { build: b.id, mudancas: mud })
      est.pilha = []
      est.tela = 'menu'
      pintar()
      avisar(Object.keys(mud).length ? `Perfil ${nome}: ${plural(Object.keys(mud).length, 'opção mudou', 'opções mudaram')}.` : `Já está como no perfil ${nome}.`)
    })
    abre({ titulo: 'Perfis', ls: [
      ...(b.format === 'ini' ? PERFIS : []).map(([n, s, p]) => ({ t: n, sobre: () => s, usa: aplica(n, p) })),
      ...Object.entries(meus).map(([n, p]) => ({ t: n, v: () => 'Seu', sobre: () => n === 'Como estava' ? 'As configurações de antes de usar os perfis.' : 'Guardado por você.', usa: aplica(n, p) })),
      { t: 'Guardar as atuais', sobre: () => 'Cria um perfil com as configurações de agora.', usa: tentar(async () => { const n = `Meu perfil ${Object.keys(meus).length}`; meus[n] = agora(); await chamar('perfis', { novo: todos }); est.pilha.pop(); await perfis(b); avisar(`${n} guardado.`) }) },
    ] })
  })

  // ---- Updates ----
  let obra = null
  const comFonte = () => lib.builds.filter(b => b.repo)
  const atualizacoes = () => abre({ titulo: 'Atualizações', vazio: 'Nenhuma versão com código-fonte configurado.', ls: comFonte().map(b => ({ t: b.name, v: () => obra?.build === b.id ? 'Atualizando' : versoes[b.id] ?? '', sobre: () => obra?.build === b.id ? `${obra.passo}…` : 'Procurar o que há de novo.', usa: tentar(async () => {
    if (obra) return avisar(`${obra.passo}…`)
    avisar('Procurando…')
    const n = await chamar('novidades', { build: b.id }), antigas = await chamar('versoes_antigas', { build: b.id })
    const peso = { tudo: 'A primeira abertura vai recompilar tudo: de 6 a 40 minutos, e até 12 GB no C:.', parte: 'A primeira abertura recompila uma parte.', nada: 'Não precisa recompilar: abre normal.' }[n.recompila]
    abre({ titulo: b.name, ls: [
      n.novos ? { t: 'Atualizar agora', v: () => plural(n.novos, 'mudança', 'mudanças'), sobre: () => `${peso} A versão atual fica guardada.`, usa: () => pergunta(`Atualizar ${b.name}`, `${peso}\nSe algo der errado, tudo volta como estava.`, 'Atualizar', tentar(async () => {
        if (n.recompila === 'tudo' && (await chamar('preparo')).disco < 12) { est.pilha.pop(); pintar(); return avisar('O C: tem menos de 12 GB livres. Libere espaço antes, em QG, Espaço em disco.') }
        obra = { build: b.id, passo: 'Começando' }
        try { await chamar('atualizar', { build: b.id }) } catch (e) { obra = null; throw e }
        est.pilha = []
        est.tela = 'menu'
        pintar()
        avisar(`Atualizando o ${b.name}. Pode continuar usando o QG.`)
      })) } : { t: 'Está em dia', sobre: () => `Versão ${n.atual}.` },
      n.novos && { t: 'O que mudou', sobre: () => 'A lista do projeto, em inglês.', usa: () => abre({ titulo: 'O que mudou', ls: n.lista.map(t => ({ t: t.replace(/^\w+(\([^)]*\))?!?:\s*/, ''), sobre: () => t })) }) },
      ...antigas.map(a => ({ t: `Voltar para ${a.replace(/\.exe$/i, '')}`, sobre: () => 'A versão atual fica guardada.', usa: () => pergunta('Trocar versão', `Usar ${a} no lugar da atual?`, 'Trocar', tentar(async () => { await chamar('usar_versao', { build: b.id, nome: a }); await fimListas('Versão trocada.') })) })),
    ].filter(Boolean) })
  }) })) })
  function naObra(o) {
    if (!o.fim) obra = o
    else {
      const nome = build(o.build)?.name ?? 'O emulador'
      obra = null
      avisar(o.erro ? `${nome} não foi atualizado. ${o.erro}` : `${nome} atualizado para ${o.versao}.`)
      carregar().then(() => { if (modoAtual === 'console' && est.tela === 'menu' && !est.preso) pintar() })
    }
    if (est.tela === 'lista') pintar()
  }

  // ---- The disc, the pictures taken, the PC ----
  const espaco = tentar(async () => {
    avisar('Medindo…')
    const l = (await chamar('espaco')).sort((a, b) => !!b.id - !!a.id || b.gb - a.gb), gb = v => `${v.toFixed(1).replace('.', ',')} GB`
    abre({ titulo: 'Espaço em disco', ls: l.filter(x => x.gb >= .05).map(x => ({ t: x.nome, v: () => gb(x.gb), sobre: () => x.sobre + (x.id ? '' : '\nNão dá para limpar por aqui.'), usa: x.id && (() => pergunta('Limpar', `Apagar ${x.nome.toLowerCase()}, ${gb(x.gb)}? Não dá para desfazer.\n${x.sobre}`, 'Apagar', tentar(async () => { const f = await chamar('limpar', { id: x.id }); await fimListas(`${gb(f)} liberados.`) }))) })), vazio: 'Nada para limpar.' })
  })
  let vistas = null
  const album = tentar(async () => {
    const l = await chamar('album')
    const de = t => lib.games.find(x => x.id === sessoes.find(s => t >= s.start - 60 && t <= s.end + 60)?.game)?.name ?? 'Outras'
    const grupos = new Map()
    for (const [u, t] of l) { const n = de(t); grupos.set(n, [...grupos.get(n) ?? [], u]) }
    abre({ titulo: 'Álbum', vazio: 'Nenhuma captura ainda. Durante o jogo, segure ⧉ + X no controle para tirar uma foto, ou ⧉ + B para gravar o lance.', ls: [...grupos].map(([n, us]) => ({ t: n, v: () => plural(us.length, 'foto', 'fotos'), sobre: () => '', usa: () => { vistas = us; est.foto = 0; est.tela = 'fotos'; som.ok(); cena(us[0], 1); pintar() } })) })
  })
  const energia = () => abre({ titulo: 'Desligar', ls: [['Suspender o PC', 'suspender'], ['Desligar o PC', 'desligar'], ['Reiniciar o PC', 'reiniciar']].map(([t, a]) => ({ t, sobre: () => '', usa: () => pergunta(t, a === 'suspender' ? 'O PC dorme e volta de onde parou.' : 'Salve o que estiver aberto em outros programas.', t.split(' ')[0], tentar(async () => { await chamar('energia', { acao: a }); await fimListas() })) })) })
  const ajustes = tentar(async () => {
    const nomes = [['jogo', 'Do jogo'], ['ameixa', 'Ameixa'], ['grafite', 'Grafite']], c = () => Math.max(0, nomes.findIndex(x => x[0] === (guardado('cor') ?? 'jogo')))
    const modos = [['nao', 'Não'], ['pc', 'Com o Windows'], ['controle', 'Pelo controle']]
    let ini = await chamar('inicio', { modo: null }), grava = await chamar('gravacao'), nv = await chamar('nuvem', { ligar: null })
    const liga = (t, k, sobre, depois) => ({ t, v: () => quer(k) ? 'Ligado' : 'Desligado', sobre: () => sobre, gira: () => { guardado(k, quer(k) ? 'nao' : 'sim'); depois?.() } })
    abre({ titulo: 'Ajustes', ls: [
      { t: 'Tema', v: () => TEMAS.find(x => x[0] === temaAtual())[1], sobre: () => 'A cara do QG: a dele, a do PlayStation 5 ou a do Xbox. Muda também o menu rápido, o contador e os avisos por cima do jogo.', gira: d => mudarTema(TEMAS[volta(TEMAS.findIndex(x => x[0] === temaAtual()) + d, TEMAS.length)][0]) },
      { t: 'Cor', v: () => nomes[c()][1], sobre: () => 'A cor do que está escolhido. "Do jogo" muda sozinha a cada jogo.', gira: d => { guardado('cor', nomes[volta(c() + d, 3)][0]); cores() } },
      liga('Sons', 'sons', 'Os sons do menu e o fundo.', () => { fundoSom(); midia(g()) }),
      liga('Música dos jogos', 'musica', 'Toca quando você para num jogo que tem música.', () => { if (!quer('musica')) calaMusica(); midia(g()) }),
      liga('Vídeo no fundo', 'video', 'Passa quando você para num jogo que tem vídeo.', () => midia(g())),
      liga('Aviso antes de jogar', 'preparo', 'Mostra o que está pesando no PC antes de abrir o jogo.'),
      liga('Relatório da partida', 'relatorio', 'Mostra como foi a partida quando o jogo fecha.'),
      liga('Aviso de marcos', 'avisomarcos', 'Avisa quando você chega a um marco, como 100 horas de um jogo.'),
      { t: 'Gravar o lance', v: () => grava ? 'Ligado' : 'Desligado no Windows', sobre: () => grava ? 'No jogo, segure ⧉ + B para guardar os últimos momentos. Vão para Vídeos, Capturas, e aparecem no Álbum.' : 'Para gravar o lance, ligue "Gravar o que aconteceu" na Game Bar do Windows. Em placas NVIDIA custa de 1% a 3% de FPS.\nA abre essa configuração. Ela usa mouse e teclado.', usa: tentar(async () => { await chamar('abrir_app', { id: 'gravacao' }); avisar('Abrindo as configurações do Windows…') }) },
      nv.onedrive && { t: 'Saves no OneDrive', v: () => nv.ligada ? 'Ligado' : 'Desligado', sobre: () => nv.ligada ? `Cada cópia dos saves vai também para ${nv.pasta}.` : 'Manda as cópias dos saves também para o OneDrive, caso o disco dê problema.', gira: tentar(async () => { avisar('Copiando…'); nv = await chamar('nuvem', { ligar: !nv.ligada }); pintar(); avisar(nv.ligada ? 'Os saves vão também para o OneDrive.' : 'Os saves ficam só no PC.') }) },
      { t: 'Abrir sozinho', v: () => modos.find(x => x[0] === ini)?.[1] ?? '', sobre: () => ({ nao: 'O QG só abre pelo atalho.', pc: 'Abre no modo videogame quando você entra no Windows.', controle: 'Um toque no botão de ligar do controle abre o QG. Com o QG aberto, o toque abre o menu rápido.' })[ini], gira: tentar(async d => { ini = modos[volta(modos.findIndex(x => x[0] === ini) + d, 3)][0]; pintar(); ini = await chamar('inicio', { modo: ini }) }) },
    ].filter(Boolean) })
  })

  // ---- Called over a running game ----
  const gbm = mb => `${(mb / 1024).toFixed(1).replace('.', ',')} GB`
  const painelVer = p => h('div', { class: 'painel' }, ...[
    ['FPS', p.fps != null ? numero(p.fps) : '–', p.fps != null ? 'quadros reais' : 'sem medição'],
    ['Jogando', p.inicio ? tempo(Date.now() / 1000 - p.inicio) : '–', new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })],
    ['Placa de vídeo', p.gpu_uso != null ? `${Math.round(p.gpu_uso)}%` : '–', p.gpu_temp != null ? `${Math.round(p.gpu_temp)} °C` : ''],
    ['Memória de vídeo', p.vram != null ? gbm(p.vram) : '–', p.vram_total ? `de ${gbm(p.vram_total)}` : ''],
    ['Processador', `${p.cpu}%`, ''],
    ['RAM', gbm(p.ram), `de ${gbm(p.ram_total)}`],
    ['Controle', !p.controle.conectado ? 'Desligado' : p.controle.fio ? 'Com fio' : p.controle.bateria ? `Bateria ${p.controle.bateria}` : 'Conectado', ''],
  ].map(([t, v, s]) => h('span', { class: t === 'Controle' && ['vazia', 'baixa'].includes(p.controle.bateria) ? 'alerta' : '' }, h('small', {}, t), h('b', {}, v), h('em', {}, s))))
  const DEPOIS = [['', 'Nada'], ['suspender', 'Suspender o PC'], ['desligar', 'Desligar o PC']]
  async function jogoAberto() {
    let p = null, dep = ''
    try { dep = await chamar('depois', { acao: null }) } catch {}
    const lista = { titulo: 'Jogo aberto', ls: [] }
    const vivo = async () => {
      if (est.pilha.at(-1) !== lista) return
      try { p = await chamar('painel') } catch {}
      if (est.pilha.at(-1) !== lista) return
      pintar()
      setTimeout(vivo, 2000)
    }
    const agora = () => p ? painelVer(p) : 'Medindo…'
    lista.ls = [
      { t: 'Voltar ao jogo', sobre: agora, usa: () => { est.pilha = []; est.tela = 'menu'; pintar(); situou(null, rodando); chamar('voltar_jogo') } },
      { t: 'Fechar o jogo', sobre: () => 'O que você não salvou no jogo se perde.', usa: () => pergunta('Fechar o jogo', 'O que você não salvou no jogo se perde.', 'Fechar', tentar(async () => {
        est.pilha = []
        est.tela = 'menu'
        pintar()
        await chamar('fechar_jogo', { forcar: false })
        avisar('Fechando o jogo…')
        setTimeout(() => { if (rodando && est.tela === 'menu') pergunta('O jogo não fechou', 'Encerrar à força? Um save que esteja sendo gravado pode se perder.', 'Encerrar', tentar(async () => { est.pilha = []; est.tela = 'menu'; pintar(); await chamar('fechar_jogo', { forcar: true }) })) }, 15000)
      })) },
      { t: 'Ao fechar o jogo', v: () => DEPOIS.find(d => d[0] === dep)[1], sobre: () => dep ? `Quando o jogo fechar, o PC vai ${dep === 'desligar' ? 'desligar' : 'suspender'} em 1 minuto. Dá para cancelar na hora.` : 'Suspender ou desligar o PC quando você sair do jogo. Bom para jogar antes de dormir.', gira: tentar(async d => { dep = DEPOIS[volta(DEPOIS.findIndex(x => x[0] === dep) + d, DEPOIS.length)][0]; pintar(); dep = await chamar('depois', { acao: dep }) }) },
      { t: 'Ver o menu', sobre: () => 'O jogo continua aberto.', usa: () => { est.pilha = []; est.tela = 'menu'; pintar() } },
    ]
    abre(lista)
    vivo()
  }
  // The game closed with "Ao fechar o jogo" set: a minute to say no.
  let dep = null
  function mostraDepois() {
    if (!dep || dep.fim <= Date.now()) return
    const nome = dep.acao === 'desligar' ? 'desligar' : 'suspender', falta = () => `O PC vai ${nome} em ${Math.max(0, Math.ceil((dep?.fim - Date.now()) / 1000))} segundos.`
    est.pilha = []
    const l = { titulo: dep.acao === 'desligar' ? 'Desligando' : 'Suspendendo', ls: [
      { t: 'Cancelar', sobre: falta, usa: () => { chamar('cancelar_depois'); dep = null; est.pilha = []; est.tela = 'menu'; pintar(); avisar('Cancelado.') } },
      { t: dep.acao === 'desligar' ? 'Desligar agora' : 'Suspender agora', sobre: falta, usa: tentar(async () => { const a = dep.acao; dep = null; await chamar('cancelar_depois'); await chamar('energia', { acao: a }) }) },
    ] }
    abre(l)
    vibra(.8, 300)
    const tic = setInterval(() => { if (est.pilha.at(-1) !== l || !dep) return clearInterval(tic); pintar() }, 1000)
  }

  // ---- Opening a game ----
  let espera
  async function fecha(texto) {
    const x = g() ?? lib.games.find(y => y.id === rodando?.jogo)
    est.preso = true
    raiz.classList.add('fechado')
    fundoSom()
    el('abrindo').querySelector('p').textContent = texto
    const b = el('abrindo').querySelector('b'), l = x && await logo(x)
    b.className = l ? 'logo' : ''
    if (l) { b.style.setProperty('--lg', l.larg + 'em'); b.replaceChildren(h('img', { src: l.src, alt: x.name })) } else b.textContent = x?.name ?? ''
    setTimeout(() => { if (est.preso) raiz.classList.add('bate'); setTimeout(() => raiz.classList.remove('bate'), 300) }, 400)
  }
  function abreLaminas() {
    clearTimeout(espera)
    abrindo = null
    est.preso = false
    raiz.classList.remove('fechado', 'jogando')
    fundoSom()
    if (g()) cena(banner(g()), 1, false)
    midia(g())
  }
  let conferindo = false
  const jogarAgora = tentar(async (forcar = false, conferido = false) => {
    const x = g()
    if (!x || x.app || x.grupo || est.preso || conferindo) return
    if (rodando) return avisar('Já tem um jogo aberto. Feche antes de abrir outro.')
    if (obra && obra.build === x.build) return avisar('Espere a atualização desta versão terminar.')
    if (!forcar && !conferido) { conferindo = true; try { if (await confere(x)) return } finally { conferindo = false } }
    est.pilha = []
    est.tela = 'menu'
    midia(null)
    som.abre()
    vibra(1, 420)
    abrindo = x.id
    pintar()
    fecha('Abrindo')
    // A store can take its time; after this it is taken as not opened.
    espera = setTimeout(() => { if (abrindo && !rodando) { abreLaminas(); avisar('O jogo não abriu.') } }, x.abrir ? 120000 : 60000)
    let r
    try { r = await chamar('jogar', { jogo: x.id, forcar }) } catch (e) { abreLaminas(); throw e }
    if (r.pouco_espaco) {
      abreLaminas()
      pergunta('Pouco espaço', `O C: tem só ${String(r.pouco_espaco).replace('.', ',')} GB livres. Se o disco encher, o jogo pode travar.`, 'Jogar assim mesmo', () => jogarAgora(true, true))
    }
  })
  const frase = () => `${textoRodando()}. No jogo, segure ⧉ + ☰ para voltar aqui, ⧉ + X para uma foto e ⧉ + B para gravar o lance.`
  function situou(antes, r) {
    clearTimeout(espera)
    if (r) {
      raiz.classList.add('jogando')
      fecha(frase())
      setTimeout(() => { if (rodando) limpa() }, 900)
    } else if (antes) {
      est.pilha = []
      est.tela = 'menu'
      abreLaminas()
      refaz()
      const novos = marcosNovos()
      if (novos.length && quer('avisomarcos')) setTimeout(() => avisar(`Marco: ${novos[0].t}${novos.length > 1 ? ` e mais ${novos.length - 1}` : ''}.`), 1500)
      if (dep) return mostraDepois()
      const s = sessoes.filter(y => y.game === antes.jogo && y.kind === 'jogo' && y.start >= antes.inicio - 90).sort((a, b) => b.start - a.start)[0]
      if (s?.played >= 60 && quer('relatorio')) setTimeout(() => { if (!est.preso && est.tela === 'menu') relatorio(s) }, 900)
    }
  }

  // ---- Commands, the same from the controller and the keyboard ----
  function comando(c) {
    if (modoAtual === 'pc' || $('#janela').open) return
    ligaSom()
    if (est.preso) {
      // A look at the menu while the game runs.
      if (rodando && (c === 'b' || c === 'menu')) { som.volta(); abreLaminas(); jogoAberto() }
      return
    }
    if (est.tela === 'titulo') {
      const ops = abertura()
      if (['cima', 'baixo', 'esq', 'dir'].includes(c)) { est.modo = volta(est.modo + (c === 'cima' || c === 'esq' ? -1 : 1), ops.length); som.item(); pintar() }
      if (c === 'a' || c === 'menu') ops[est.modo]?.[2]()
      return
    }
    if (est.tela === 'menu' && temaAtual() !== 'padrao') {
      const bs = botoes()
      if (c === 'lb' || c === 'rb') return trocaAba(c === 'rb' ? 1 : -1)
      if (c === 'menu' || c === 'x') return sistema()
      if (est.zona !== 'menu') {
        if (c === 'esq' || c === 'dir') return irPara(est.i + (c === 'dir' ? 1 : -1))
        if (c === 'baixo' && bs.length) { est.zona = 'menu'; est.m = 0; som.item(); return pintar() }
        if (c === 'b' && est.aba === APPS_ABA) { const j = jogoId; jogoId = 'grupo-apps'; est.aba = 1; est.m = 0; som.volta(); refaz(-1); jogoId = j; return }
        if (c === 'a') return bs[0]?.[2]()
        return
      }
      if (c === 'esq' || c === 'dir') { est.m = volta(est.m + (c === 'dir' ? 1 : -1), bs.length); som.item(); return pintar() }
      if (c === 'cima' || c === 'b') { est.zona = 'fila'; som.item(); return pintar() }
      if (c === 'a') return bs[est.m]?.[2]()
      return
    }
    if (est.tela === 'menu') {
      const it = itens()
      if (c === 'lb' || c === 'rb') return trocaAba(c === 'rb' ? 1 : -1)
      if (c === 'esq' || c === 'dir') return irPara(est.i + (c === 'dir' ? 1 : -1))
      if (c === 'cima' || c === 'baixo') { est.m = volta(est.m + (c === 'baixo' ? 1 : -1), it.length); som.item(); return pintar() }
      // From the apps, B goes back to the games, on the Apps tile.
      if (c === 'b' && est.aba === APPS_ABA) { const j = jogoId; jogoId = 'grupo-apps'; est.aba = 1; est.m = 0; som.volta(); refaz(-1); jogoId = j; return }
      if (c === 'menu' || c === 'x') return sistema()
      if (c === 'a') return it[est.m][2]()
    } else if (est.tela === 'lista') {
      const l = est.pilha.at(-1), x = l.ls[l.i]
      if (c === 'b' || c === 'menu') return sai()
      if (c === 'cima' || c === 'baixo') { l.i = volta(l.i + (c === 'baixo' ? 1 : -1), l.ls.length || 1); som.item(); return pintar() }
      if (c === 'lb' || c === 'rb') { l.i += c === 'rb' ? 8 : -8; som.item(); return pintar() }
      if (x?.gira && ['esq', 'dir', 'a'].includes(c)) { x.gira(c === 'esq' ? -1 : 1); som.item(); return pintar() }
      if (c === 'a') x?.usa?.()
    } else if (est.tela === 'fotos') {
      const fs = vistas ?? imagens(g())
      if (c === 'b' || c === 'a') { som.volta(); cena(g() ? banner(g()) : null, -1); est.tela = vistas ? 'lista' : 'menu'; vistas = null; midia(g()); return pintar() }
      if (c === 'esq' || c === 'dir') { const d = c === 'dir' ? 1 : -1; est.foto = volta(est.foto + d, fs.length); som.troca(); vibra(.2, 60); cena(fs[est.foto], d); pintar() }
    }
  }
  return {
    est, comando, itens, botoes, pintar, refaz, continuar, situou, limpa, fundoSom, naObra, marcos, compararModos, irParaLetra,
    depois(d) { dep = { acao: d.acao, fim: Date.now() + d.segundos * 1000 }; if (modoAtual === 'console') mostraDepois(); else avisar(`O PC vai ${d.acao === 'desligar' ? 'desligar' : 'suspender'} em 1 minuto.`) },
    chamou() { if (rodando && modoAtual === 'console' && est.tela !== 'lista') { est.pilha = []; abreLaminas(); jogoAberto() } },
    // The opening: the most played game's other picture behind the name.
    titulo() {
      // Back from the library too: the opening is its own screen.
      est.tela = 'titulo'; est.pilha = []
      const x = naFila().sort((a, b) => tempoDe(b) - tempoDe(a))[0]
      if (x) { if (!jogoId) jogoId = x.id; cena(imagens(x)[1] ?? banner(x), 1, false); fila = [x, null]; est.i = 0; cores() }
      pintar()
    },
    entra() {
      ligaSom()
      som.abre()
      vibra(.6, 220)
      est.tela = 'menu'
      est.pilha = []
      est.m = 0
      refaz(1)
      fundoSom()
      if (rodando) situou(null, rodando)
    },
    minuto() {
      if (est.preso && rodando) el('abrindo').querySelector('p').textContent = frase()
      el('hora').textContent = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
      // The controller's battery, only when it has one and it runs low.
      chamar('controle').then(c => { const b = el('bat'); b.textContent = c.bateria && c.bateria !== 'cheia' ? `Controle: bateria ${c.bateria}` : ''; b.className = ['vazia', 'baixa'].includes(c.bateria) ? 'baixa' : '' }).catch(() => {})
    },
  }
})()

const desenharConsole = () => tv.refaz()
let desenharEscolha = () => tv.titulo()
const consoleSituacao = (antes, r) => tv.situou(antes, r)
let mudarModo = tentar(async m => {
  modoAtual = m
  document.body.className = m
  await chamar('modo', { console: m === 'console' })
  if (m === 'console') return tv.entra()
  tv.limpa()
  tv.fundoSom()
  desenhar()
})

const TECLAS = { ArrowUp: 'cima', ArrowDown: 'baixo', ArrowLeft: 'esq', ArrowRight: 'dir', Enter: 'a', ' ': 'a', Escape: 'b', Backspace: 'b', x: 'x', X: 'x', q: 'lb', Q: 'lb', e: 'rb', E: 'rb', PageUp: 'lb', PageDown: 'rb', m: 'menu', M: 'menu' }
addEventListener('keydown', e => {
  if (modoAtual === 'pc' || $('#janela').open) return
  const c = TECLAS[e.key]
  if (!c || e.ctrlKey || e.altKey) return
  e.preventDefault()
  // Enter and Space act once, however long they are held.
  if (!e.repeat || ['cima', 'baixo', 'esq', 'dir', 'lb', 'rb'].includes(c)) tv.comando(c)
})
// Right click goes back, as B does.
addEventListener('contextmenu', e => { if (modoAtual !== 'pc') { e.preventDefault(); tv.comando('b') } })
let calma, rodou = 0
addEventListener('mousemove', () => { document.body.classList.add('rato'); clearTimeout(calma); calma = setTimeout(() => document.body.classList.remove('rato'), 2500) })
addEventListener('wheel', e => { const t = performance.now(); if (modoAtual !== 'console' || t - rodou < 140) return; rodou = t; tv.comando(tv.est.tela === 'fotos' ? (e.deltaY > 0 ? 'dir' : 'esq') : e.deltaY > 0 ? 'baixo' : 'cima') }, { passive: true })

const BOTOES = { 0: 'a', 1: 'b', 2: 'x', 4: 'lb', 5: 'rb', 9: 'menu', 12: 'cima', 13: 'baixo', 14: 'esq', 15: 'dir' }
const SEGURA = new Set(['cima', 'baixo', 'esq', 'dir', 'lb', 'rb'])
const apertados = new Map()
// Pressed when the window came back (the game's last press): ignored until let go.
let ignorar = true
function lerControle(agora) {
  requestAnimationFrame(lerControle)
  if (!document.hasFocus()) { ignorar = true; return }
  const ja = new Set()
  for (const p of navigator.getGamepads()) {
    if (!p?.connected || p.mapping !== 'standard') continue
    for (const [n, c] of Object.entries(BOTOES)) if (p.buttons[n]?.pressed) ja.add(c)
    const [x, y] = p.axes
    if (Math.abs(x) > .55 || Math.abs(y) > .55) ja.add(Math.abs(x) > Math.abs(y) ? x < 0 ? 'esq' : 'dir' : y < 0 ? 'cima' : 'baixo')
  }
  if (ignorar) { if (!ja.size) ignorar = false; else return }
  for (const c of apertados.keys()) if (!ja.has(c)) apertados.delete(c)
  for (const c of ja) {
    const t = apertados.get(c)
    if (t === undefined) { apertados.set(c, agora + 380); tv.comando(c) }
    else if (SEGURA.has(c) && agora >= t) { apertados.set(c, agora + 130); tv.comando(c) }
  }
}
for (const ev of ['focus', 'blur']) addEventListener(ev, () => tv.fundoSom())
addEventListener('resize', () => { if (modoAtual !== 'pc') tv.pintar() })
window.__TAURI__.event.listen('chamou', () => tv.chamou())
window.__TAURI__.event.listen('obra', e => tv.naObra(e.payload))
window.__TAURI__.event.listen('depois', e => tv.depois(e.payload))
window.__TAURI__.event.listen('bateria', () => { avisar('A bateria do controle está acabando.'); tv.minuto() })
// QG's name, twice the same, so that sliding half its width starts it over unseen.
document.getElementById('c-marca').textContent = 'QG · '.repeat(8)
tv.minuto()
setInterval(() => { tv.minuto(); if (modoAtual === 'pc' && rodando && $('#jogar')) desenhar() }, 15000)
document.fonts.ready.then(() => { if (modoAtual !== 'pc') tv.pintar() })
requestAnimationFrame(lerControle)
iniciar().then(async () => { if (modoAtual === 'escolha' && await chamar('abriu_console')) mudarModo('console') })
