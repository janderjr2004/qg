// Runs inside each screen of QG (pasted by capturar.mjs) and returns, for that screen:
//  achados: what can be judged from the page alone (alignment in each group, spacing, icons off centre,
//           text over text, text touching its box, stretched pictures, small text, no item in focus);
//  textos:  every piece of text with its box and colour, for the contrast read from the screenshot's pixels;
//  estilo:  the colours, font sizes and corner radii in use, to find near-twins across the whole theme.
// Sizes in CSS px of the page; `dpr` turns them into screenshot pixels.
(() => {
  const W = innerWidth, H = innerHeight, dpr = devicePixelRatio || 1
  const raiz = document.getElementById('console')
  const em = parseFloat(getComputedStyle(raiz && raiz.offsetParent !== null ? raiz : document.body).fontSize) || 20
  const r1 = v => Math.round(v * 10) / 10
  const achados = []
  const cs = new WeakMap()
  const st = e => { let s = cs.get(e); if (!s) { s = getComputedStyle(e); cs.set(e, s) } return s }
  // Seen: shown, not see-through, with a size, and inside the screen after every parent that hides what passes its edge.
  const opac = e => { let o = 1; for (let x = e; x && x.nodeType === 1; x = x.parentElement) o *= +st(x).opacity; return o }
  const mostra = e => { for (let x = e; x && x.nodeType === 1; x = x.parentElement) { const s = st(x); if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity < .05) return false } return true }
  const visto = (b, e) => {
    let [l, t, r, d] = [b.left, b.top, b.right, b.bottom]
    for (let x = e.parentElement; x && x !== document.documentElement; x = x.parentElement) {
      const s = st(x)
      if (s.overflowX !== 'visible' || s.overflowY !== 'visible') { const c = x.getBoundingClientRect(); l = Math.max(l, c.left); t = Math.max(t, c.top); r = Math.min(r, c.right); d = Math.min(d, c.bottom) }
    }
    l = Math.max(l, 0); t = Math.max(t, 0); r = Math.min(r, W); d = Math.min(d, H)
    return r - l > 1 && d - t > 1 ? { left: l, top: t, right: r, bottom: d, width: r - l, height: d - t } : null
  }
  const caixa = e => { if (!mostra(e)) return null; const b = e.getBoundingClientRect(); if (b.width < 1 || b.height < 1) return null; const v = visto(b, e); return v && v.width > b.width * .6 && v.height > b.height * .6 ? b : null }
  const nome = e => e.id ? '#' + e.id : e.tagName.toLowerCase() + (typeof e.className === 'string' && e.className.trim() ? '.' + e.className.trim().split(/\s+/).join('.') : '') + (e.dataset && e.dataset.k ? '[' + e.dataset.k + ']' : '')
  const caminho = e => { const p = []; for (let x = e; x && x !== document.body && p.length < 3; x = x.parentElement) p.unshift(nome(x)); return p.join(' > ') }
  const texto = e => (e.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 36)
  // Backgrounds drawn behind everything (the scene, the photo, the blurred screen) are not parts.
  const FUNDO = '#c-cena, #c-fundo, #c-sombra, #fundo, .lamina, #c-abrindo, video'
  const todos = [...document.querySelectorAll('body *')].filter(e => !e.closest(FUNDO) && !(e instanceof SVGElement && e.tagName !== 'svg'))

  // ---- Text: each run of words, with the box of the words themselves (not of their box).
  const textos = []
  for (const e of todos) {
    const nos = [...e.childNodes].filter(n => n.nodeType === 3 && n.textContent.trim())
    if (!nos.length || !mostra(e)) continue
    const rg = document.createRange()
    let l = 1e9, t = 1e9, r = -1e9, d = -1e9
    for (const n of nos) { rg.selectNodeContents(n); for (const q of rg.getClientRects()) { if (q.width < 1) continue; l = Math.min(l, q.left); t = Math.min(t, q.top); r = Math.max(r, q.right); d = Math.max(d, q.bottom) } }
    if (r <= l) continue
    const v = visto({ left: l, top: t, right: r, bottom: d }, e)
    if (!v || v.width < (r - l) * .5) continue
    const s = st(e)
    // Covered by something drawn on top (a fade, a panel): what the eye gets is that, not these words.
    const cx = (v.left + v.right) / 2, cy = (v.top + v.bottom) / 2, topo = document.elementFromPoint(cx, cy)
    // A game opening fades the whole screen out on purpose: nothing under the fade is read.
    const fechando = raiz && raiz.classList.contains('fechado') && raiz.contains(e) && !e.closest('#c-abrindo')
    const coberto = fechando || (!!topo && !e.contains(topo) && !topo.contains(e) && !topo.closest(FUNDO))
    textos.push({ coberto, el: caminho(e), texto: texto(e), caixa: [v.left, v.top, v.width, v.height].map(r1), cor: s.color, opac: r1(opac(e)), px: parseFloat(s.fontSize), peso: +s.fontWeight || 400, _e: e })
  }

  // ---- Text over text: two runs of words that cover each other.
  for (let i = 0; i < textos.length; i++) for (let j = i + 1; j < textos.length; j++) {
    const a = textos[i], b = textos[j]
    if (a._e.contains(b._e) || b._e.contains(a._e)) continue
    // The ink of a line is narrower than its line box: a fifth of the height off at the top and bottom.
    const tinta = ([x, y, w, h]) => [x, y + h * .2, w, h * .6]
    const [ax, ay, aw, ah] = tinta(a.caixa), [bx, by, bw, bh] = tinta(b.caixa)
    const w = Math.min(ax + aw, bx + bw) - Math.max(ax, bx), h = Math.min(ay + ah, by + bh) - Math.max(ay, by)
    if (w > 3 && h > Math.min(ah, bh) * .3) achados.push({ tipo: 'texto por cima de texto', grau: 'bloqueio', el: a.el + ' × ' + b.el, texto: a.texto + ' × ' + b.texto })
  }

  // ---- Text touching the edge of the box it sits in (a box with a fill, a border or round corners).
  for (const x of textos) {
    let p = x._e
    for (; p && p !== document.body; p = p.parentElement) {
      const s = st(p)
      const fill = s.backgroundColor !== 'rgba(0, 0, 0, 0)' && s.backgroundColor !== 'transparent'
      if (fill || parseFloat(s.borderLeftWidth) > 0 || parseFloat(s.borderTopLeftRadius) > 2 || s.backgroundImage !== 'none') break
    }
    if (!p || p === document.body) continue
    const b = p.getBoundingClientRect()
    if (b.width > W * .6 || b.height > H * .6) continue
    const [tx, ty, tw, th] = x.caixa
    const esq = tx - b.left, dir = b.right - (tx + tw), cima = ty - b.top, baixo = b.bottom - (ty + th)
    const folga = Math.min(esq, dir)
    // Only the sides: a line of text has its own air above and below.
    if (folga < Math.min(4, em * .2) && folga > -1 && tw > 8) achados.push({ tipo: 'texto encostado na borda', grau: 'medio', el: x.el, texto: x.texto, folga_px: r1(folga), caixa_de: nome(p) })
    // A label set out of its box on purpose (placed absolutely, as the PS5's name over its circle) is not a spill.
    if (!/absolute|fixed/.test(st(x._e).position) && Math.min(cima, baixo) < -Math.max(2, x.px * .25) && b.height > x.px) achados.push({ tipo: 'texto saindo da caixa', grau: 'alto', el: x.el, texto: x.texto, caixa_de: nome(p) })
  }

  // ---- Small text, for a screen read from the sofa: under 0.7 of the screen's em (14 px on a 1080p screen).
  for (const x of textos) if (x.px < em * .7 && x.opac > .3) achados.push({ tipo: 'texto pequeno para a TV', grau: 'detalhe', el: x.el, texto: x.texto, px: x.px, minimo: r1(em * .7) })

  // ---- Groups: the children of one parent, laid in a line, must share an edge or a centre and stand at even gaps.
  const assinatura = e => e.tagName + '.' + (typeof e.className === 'string' ? e.className.split(/\s+/).filter(c => !/^(at|sel|on|ativo|feita|perigo|quente|gira|musica|pop)$/.test(c)).sort().join('.') : '')
  for (const p of todos) {
    if (!mostra(p) || p.closest('.trilho')) continue
    const filhos = [...p.children].filter(c => { const s = st(c); return s.position !== 'absolute' && s.position !== 'fixed' && !c.closest(FUNDO) && caixa(c) })
    if (filhos.length < 3) continue
    const bs = filhos.map(c => c.getBoundingClientRect())
    const emColuna = bs.every((b, i) => !i || b.top >= bs[i - 1].bottom - 2)
    const emLinha = bs.every((b, i) => !i || b.left >= bs[i - 1].right - 2)
    if (!emColuna && !emLinha) continue
    // The edge the group shares: the one (start, centre, end) that varies least.
    const bordas = emColuna ? { esquerda: bs.map(b => b.left), centro: bs.map(b => (b.left + b.right) / 2), direita: bs.map(b => b.right) } : { topo: bs.map(b => b.top), centro: bs.map(b => (b.top + b.bottom) / 2), base: bs.map(b => b.bottom) }
    const moda = vs => { const c = {}; for (const v of vs) { const k = Math.round(v); c[k] = (c[k] || 0) + 1 } return +Object.entries(c).sort((a, b) => b[1] - a[1])[0][0] }
    let melhor = null
    for (const [k, vs] of Object.entries(bordas)) { const m = moda(vs), fora = vs.map((v, i) => [Math.abs(v - m), i]).filter(([d]) => d > 1.5); if (!melhor || fora.length < melhor.fora.length) melhor = { k, m, fora } }
    // Few out of line, and only a little: a slip (a big step is a design, as an indented line).
    const deslizes = melhor.fora.filter(([d]) => d <= Math.max(12, em * .6))
    if (deslizes.length && deslizes.length <= filhos.length / 2) achados.push({ tipo: 'fora do alinhamento do grupo', grau: 'alto', el: caminho(p), borda: melhor.k, itens: deslizes.map(([d, i]) => nome(filhos[i]) + ' (' + r1(d) + 'px)').slice(0, 5) })
    // Gaps between neighbours of the same kind.
    const gaps = []
    for (let i = 1; i < filhos.length; i++) if (assinatura(filhos[i]) === assinatura(filhos[i - 1])) gaps.push([emColuna ? bs[i].top - bs[i - 1].bottom : bs[i].left - bs[i - 1].right, i])
    if (gaps.length >= 2) {
      const vs = gaps.map(g => g[0]), m = moda(vs)
      const erra = gaps.filter(([g]) => Math.abs(g - m) > 2 && Math.abs(g - m) < Math.max(24, em * 1.2))
      if (erra.length && erra.length <= gaps.length / 2) achados.push({ tipo: 'espaçamento desigual', grau: 'medio', el: caminho(p), normal_px: m, diferentes: erra.map(([g, i]) => nome(filhos[i]) + ' (' + r1(g) + 'px)').slice(0, 5) })
    }
  }

  // ---- Icons and letters in small round or square badges (buttons, keys, avatars, the "+" tile): in the centre.
  for (const p of todos) {
    const b = caixa(p)
    if (!b || b.width > em * 6 || b.height > em * 6 || b.width < 8) continue
    const ratio = b.width / b.height
    if (ratio < .75 || ratio > 1.33) continue
    const filhos = [...p.children].filter(c => caixa(c))
    let alvo = null
    const sotexto = !filhos.length && texto(p).length && texto(p).length <= 2
    if (filhos.length === 1 && /^(svg|img|i|b|span)$/i.test(filhos[0].tagName) && !texto(p).replace(texto(filhos[0]), '').trim()) alvo = filhos[0].getBoundingClientRect()
    else if (sotexto) { const rg = document.createRange(); rg.selectNodeContents(p); alvo = rg.getBoundingClientRect() }
    if (!alvo || alvo.width < 2) continue
    const s = st(p)
    // A badge is a filled or outlined shape; plain text in a line is not.
    if (s.backgroundColor === 'rgba(0, 0, 0, 0)' && !(parseFloat(s.borderLeftWidth) > 0) && s.backgroundImage === 'none') continue
    const dx = (alvo.left + alvo.right) / 2 - (b.left + b.right) / 2, dy = (alvo.top + alvo.bottom) / 2 - (b.top + b.bottom) / 2
    const tol = Math.max(1.5, b.width * .06)
    if (Math.abs(dx) > tol || Math.abs(dy) > tol) achados.push({ tipo: 'ícone fora do centro', grau: 'medio', el: caminho(p), texto: texto(p), desvio_px: [r1(dx), r1(dy)] })
  }

  // ---- The big parts of the screen whose left (or right) edges nearly, but not quite, line up.
  const partes = ['#c-aba', '#c-titulo', '#c-dados', '#c-menu', '#c-bloco', '#c-cartoes', '#c-elenco', '#c-lista h2', '#c-lista .corpo', '#c-pe', '#c-icones', '#c-hora', 'header', '#lista', '#painel', 'footer', 'h1']
    .flatMap(q => [...document.querySelectorAll(q)]).filter(e => !e.closest(FUNDO)).map(e => [e, caixa(e)]).filter(x => x[1])
  for (const lado of ['left', 'right']) for (let i = 0; i < partes.length; i++) for (let j = i + 1; j < partes.length; j++) {
    const [a, ba] = partes[i], [b, bb] = partes[j]
    if (a.contains(b) || b.contains(a)) continue
    // Right edges count only for parts set against the right of the screen.
    if (lado === 'right' && (ba.left < W * .4 || bb.left < W * .4)) continue
    const d = Math.abs(ba[lado] - bb[lado])
    if (d > 1.5 && d < Math.min(10, em * .5)) achados.push({ tipo: 'quase alinhado', grau: 'medio', el: nome(a) + ' × ' + nome(b), lado: lado === 'left' ? 'esquerda' : 'direita', diferenca_px: r1(d) })
  }

  // ---- Pictures shown bigger than they are (blurred), or squashed.
  for (const e of document.querySelectorAll('img')) {
    const b = caixa(e)
    if (!b || !e.naturalWidth || e.closest('#c-cena, #c-fundo')) continue
    const s = st(e), ri = e.naturalWidth / e.naturalHeight
    let mostra_w = b.width, mostra_h = b.height
    if (s.objectFit === 'contain') { if (b.width / b.height > ri) mostra_w = b.height * ri; else mostra_h = b.width / ri }
    if (s.objectFit === 'cover') { if (b.width / b.height > ri) mostra_h = b.width / ri; else mostra_w = b.height * ri }
    const escala = mostra_w * dpr / e.naturalWidth
    if (escala > 1.5 && e.naturalWidth < 1600) achados.push({ tipo: 'imagem esticada (borrada)', grau: 'medio', el: caminho(e), escala: r1(escala), natural: [e.naturalWidth, e.naturalHeight], src: decodeURI(e.src).split('/').slice(-2).join('/') })
    if (s.objectFit === 'fill' && Math.abs(b.width / b.height / ri - 1) > .04) achados.push({ tipo: 'imagem achatada', grau: 'alto', el: caminho(e), src: decodeURI(e.src).split('/').slice(-2).join('/') })
  }

  // ---- In the console look, something must show where the controller is.
  if (raiz && mostra(raiz) && !raiz.classList.contains('fechado')) {
    const foco = [...document.querySelectorAll('#console .at, #console .sel, #console :focus')].filter(e => !e.closest(FUNDO) && caixa(e))
    const tela = raiz.dataset.tela
    if (!foco.length && tela !== 'fotos') achados.push({ tipo: 'nenhum item em foco', grau: 'alto', el: '#console' })
  }

  // ---- The styles in use: colours (of text, fills, borders, icons), font sizes, corner radii.
  const estilo = { cores: {}, fontes: {}, raios: {} }
  const conta = (m, k, e) => { if (!k) return; (m[k] = m[k] || { n: 0, ex: nome(e) }).n++ }
  for (const e of todos) {
    if (!caixa(e)) continue
    const s = st(e)
    if (e.childNodes.length && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) { conta(estilo.cores, s.color, e); conta(estilo.fontes, s.fontSize, e) }
    if (!/rgba\(.*, 0\)$|transparent/.test(s.backgroundColor)) conta(estilo.cores, s.backgroundColor, e)
    if (parseFloat(s.borderTopWidth) > 0 && !/, 0\)$/.test(s.borderTopColor)) conta(estilo.cores, s.borderTopColor, e)
    if (e.tagName === 'svg') { const f = s.fill; if (f && f !== 'none' && !/^url/.test(f)) conta(estilo.cores, f, e) }
    const r = s.borderTopLeftRadius
    if (r && r !== '0px' && !r.includes('%') && parseFloat(r) < 200) conta(estilo.raios, r, e)
  }

  return { dpr, em, W, H, achados, textos: textos.map(({ _e, ...x }) => x), estilo }
})()
