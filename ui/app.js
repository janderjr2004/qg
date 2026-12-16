'use strict'
const chamar = (c, a) => window.__TAURI__.core.invoke(c, a)
const $ = s => document.querySelector(s)
// Builds an element; text is always set as text, never as HTML.
function h(tag, props, ...filhos) {
  const e = document.createElement(tag)
  for (const [k, v] of Object.entries(props || {})) {
    if (v === false || v == null) continue
    if (k.startsWith('on')) e[k] = v
    else if (['value', 'checked', 'disabled', 'open'].includes(k)) e[k] = v
    else e.setAttribute(k, v === true ? '' : v)
  }
  e.append(...filhos.flat().filter(f => f != null && f !== false))
  return e
}

let lib = { games: [], builds: [] }, sessoes = [], versoes = {}, arte = {}, conq = {}
// The look: QG's own ("padrao"), PlayStation 5's or Xbox's. Kept by QG, so the windows over a game wear it too.
const TEMAS = [['padrao', 'QG'], ['ps5', 'PlayStation 5'], ['xbox', 'Xbox']]
const temaAtual = () => document.documentElement.dataset.tema || 'padrao'
function aplicarTema(t) { document.documentElement.dataset.tema = TEMAS.some(x => x[0] === t) ? t : 'padrao' }
async function mudarTema(t) {
  try { aplicarTema(await chamar('tema_qg', { novo: t })) } catch (e) { return avisar(String(e?.message ?? e)) }
  if (modoAtual === 'console') tv.refaz(); else if (modoAtual === 'escolha') tv.titulo(); else desenhar()
}
let jogoId = null, aba = 'builds', rodando = null
let opcoes = null, opcoesDe = null, mudancas = {}, busca = '', soMudei = false
const abertos = new Set()

const jogo = () => lib.games.find(g => g.id === jogoId)
const build = id => lib.builds.find(b => b.id === id)
const nomeBuild = id => id ? build(id)?.name ?? 'Build removida' : 'Direto'
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`

let tempoAviso
function avisar(t) {
  const a = $('#aviso')
  a.textContent = t
  // Shown again, so that it is over a window opened after it.
  if (a.matches(':popover-open')) a.hidePopover()
  a.showPopover()
  clearTimeout(tempoAviso)
  tempoAviso = setTimeout(() => a.hidePopover(), Math.max(3500, t.length * 70))
}
const tentar = f => async (...a) => { try { return await f(...a) } catch (e) { avisar(String(e?.message ?? e)) } }

function tempo(s) {
  const m = Math.floor(s / 60), hh = Math.floor(m / 60)
  return hh ? `${hh}h${String(m % 60).padStart(2, '0')}` : `${m} min`
}
function quando(t) {
  if (!t) return 'Nunca'
  const d = new Date(t * 1000), dias = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(d).setHours(0, 0, 0, 0)) / 864e5)
  return dias === 0 ? 'Hoje' : dias === 1 ? 'Ontem' : d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' })
}
function soma(lista) {
  const l = lista.filter(s => s.kind === 'jogo')
  const c = l.filter(s => s.fps > 0), peso = c.reduce((a, s) => a + s.played, 0)
  return {
    tempo: l.reduce((a, s) => a + s.played, 0), n: l.length,
    ultima: Math.max(0, ...l.map(s => s.start)),
    fps: peso ? c.reduce((a, s) => a + s.fps * s.played, 0) / peso : 0,
    teste: lista.filter(s => s.kind === 'teste').reduce((a, s) => a + s.played, 0),
  }
}
const numero = n => n ? n.toFixed(1).replace('.', ',') : '–'

async function carregar() {
  const e = await chamar('estado')
  lib = e.biblioteca
  versoes = e.versoes
  arte = e.arte
  conq = e.conquistas ?? {}
  aplicarTema(e.tema)
  sessoes = Object.values(e.sessoes)
  if (!jogo()) jogoId = naFila()[0]?.id ?? null
}

let olhandoLojas = null
async function baixar(g) {
  await chamar('baixar_jogo', { jogo: g.id })
  avisar(`A ${g.origem} vai abrir para instalar ${g.name}.`)
  clearInterval(olhandoLojas)
  let voltas = 0
  olhandoLojas = setInterval(async () => {
    if (++voltas > 40) return clearInterval(olhandoLojas)
    try {
      await chamar('procurar'); await carregar()
      const x = lib.games.find(y => y.id === g.id)
      if (x && !x.baixar) { clearInterval(olhandoLojas); avisar(`${g.name} foi instalado.`); desenhar() }
    } catch {}
  }, 180000)
}

// The search keeps its place and focus: the list under it is only shown or hidden.
let buscaJogo = '', verBaixar = false
const buscaCampo = h('input', { type: 'search', class: 'busca-jogo', placeholder: 'Buscar jogo', 'aria-label': 'Buscar jogo', oninput: e => {
  buscaJogo = e.target.value.trim().toLowerCase()
  for (const b of document.querySelectorAll('#lado button[data-nome]')) b.hidden = !b.dataset.nome.includes(buscaJogo)
} })

function desenhar() {
  if (modoAtual === 'console') return desenharConsole()
  if (modoAtual === 'escolha') return desenharEscolha()
  $('#lado').replaceChildren(
    buscaCampo,
    ...naFila().map(g => h('button', { 'aria-current': g.id === jogoId && 'page', 'data-nome': g.name.toLowerCase(), hidden: !g.name.toLowerCase().includes(buscaJogo), onclick: () => trocarJogo(g.id) }, (g.favorito ? '★ ' : '') + g.name)),
    // Owned on a store, not installed: folded under its own heading.
    ...(paraBaixar().length ? [h('button', { class: 'grupo-baixar', 'aria-expanded': String(verBaixar), onclick: () => { verBaixar = !verBaixar; desenhar() } }, `${verBaixar ? '▾' : '▸'} Para baixar (${paraBaixar().length})`),
      ...(verBaixar ? paraBaixar().map(g => h('button', { class: 'nao-instalado', 'aria-current': g.id === jogoId && 'page', 'data-nome': g.name.toLowerCase(), hidden: !g.name.toLowerCase().includes(buscaJogo), onclick: () => trocarJogo(g.id) }, g.name)) : [])] : []),
    h('button', { class: 'fim', onclick: () => formJogo() }, 'Adicionar jogo'),
    h('button', { onclick: () => formBuild() }, 'Adicionar build'),
    h('button', { onclick: async () => { if (await descartavel()) mudarModo('console') } }, 'Modo videogame'),
    h('button', { class: 'tema-pc', title: 'Muda a aparência do QG', onclick: () => mudarTema(TEMAS[(TEMAS.findIndex(x => x[0] === temaAtual()) + 1) % TEMAS.length][0]) }, `Tema: ${TEMAS.find(x => x[0] === temaAtual())[1]}`),
    // The online account (conta.js): who is in, or the way in.
    // replaceChildren writes "null" or "false" as text: what is not there goes in as nothing.
    ...[typeof amigosJanela === 'function' && eu && h('button', { class: 'amigos-pc', onclick: () => amigosJanela(amigos.recebidos.length ? 'pedidos' : 'amigos') }, 'Amigos',
      onlineAgora().length ? h('small', { class: 'on' }, ` ${onlineAgora().length} online`) : '', amigos.recebidos.length ? h('i', { class: 'selo' }, amigos.recebidos.length) : ''),
    typeof chatJanela === 'function' && eu && h('button', { class: 'amigos-pc', onclick: () => chatJanela() }, 'Mensagens', chat.naoLidas ? h('i', { class: 'selo' }, chat.naoLidas) : ''),
    typeof contaJanela === 'function' && h('button', { class: 'conta-pc', onclick: () => contaJanela() }, eu ? [avatar(eu.perfil, 'avatar mini'), eu.perfil?.nome ?? 'Sua conta'] : 'Entrar na conta')].filter(Boolean))
  const g = jogo()
  if (!g) {
    $('#tela').replaceChildren(h('h1', {}, 'Nenhum jogo ainda'),
      h('p', { class: 'horas' }, 'Adicione um jogo para começar.'),
      h('div', { class: 'partida' }, h('button', { class: 'jogar', onclick: () => formJogo() }, 'Adicionar jogo')))
    return
  }
  if (g.baixar) {
    const foto = arte[g.id]?.banner ?? arte[g.id]?.fotos[0]
    $('#tela').replaceChildren(
      ...foto ? [h('img', { class: 'faixa', 'data-corte-ok': '', src: foto, alt: '', onerror: e => e.target.remove() })] : [],
      h('h1', {}, g.name),
      h('p', { class: 'horas' }, `Na sua conta ${g.origem}, não instalado.${tempoDe(g) > 59 ? ` ${tempo(tempoDe(g))} jogados.` : ''}`),
      h('div', { class: 'partida' },
        h('button', { class: 'jogar', onclick: tentar(() => baixar(g)) }, `Baixar na ${g.origem}`),
        typeof visualJanela === 'function' ? h('button', { class: 'ligacao', onclick: () => visualJanela(g) }, 'Visual automático') : ''),
      h('p', { class: 'nota' }, `A ${g.origem} abre para instalar. Quando terminar, ${g.name} vai para a sua fileira sozinho.`))
    return
  }
  const aqui = rodando && rodando.jogo === g.id
  const nomes = { builds: 'Builds', opcoes: 'Configurações', historico: 'Histórico' }
  if (conq[g.id]) nomes.conquistas = 'Conquistas'
  else if (aba === 'conquistas') aba = 'builds'
  if (!g.build && aba === 'opcoes') aba = 'builds'
  const foto = arte[g.id]?.banner ?? arte[g.id]?.fotos[0]
  $('#tela').replaceChildren(
    ...foto ? [h('img', { class: 'faixa', 'data-corte-ok': '', src: foto, alt: '', onerror: e => e.target.remove() })] : [],
    h('h1', {}, g.name),
    h('p', { class: 'horas' }, linhaTempo(g)),
    h('div', { class: 'partida' },
      h('button', { class: 'jogar', id: 'jogar', disabled: !!rodando, onclick: () => jogar() },
        aqui ? textoRodando() : rodando ? 'Outro jogo está aberto' : g.build ? `Jogar no ${nomeBuild(g.build)}` : 'Jogar'),
      h('button', { class: 'ligacao', onclick: () => formJogo(g) }, 'Editar jogo'),
      typeof visualJanela === 'function' && !g.id.startsWith('app-') ? h('button', { class: 'ligacao', onclick: () => visualJanela(g) }, 'Visual automático') : '',
      h('button', { class: 'ligacao', onclick: tentar(async () => { await chamar('salvar_jogo', { jogo: { ...g, favorito: !g.favorito } }); await carregar(); desenhar() }) }, g.favorito ? '★ Favorito' : '☆ Favoritar')),
    ...g.abrir ? [h('p', { class: 'nota' }, g.origem === 'Steam' ? 'As horas deste jogo vêm da Steam.' : `Este jogo abre pela loja ${g.origem}.`)] : [
      h('div', { class: 'abas', role: 'tablist' }, Object.entries(nomes).filter(([k]) => g.build || k !== 'opcoes').map(([k, t]) =>
        h('button', { role: 'tab', 'aria-selected': String(aba === k), onclick: () => trocarAba(k) }, t))),
      h('section', { id: 'conteudo' }, aba === 'builds' ? telaBuilds(g) : aba === 'historico' ? telaHistorico(g) : aba === 'conquistas' ? telaConquistas(g) : telaOpcoes(g))])
}

const textoRodando = () => `${rodando.build ? `Jogando no ${nomeBuild(rodando.build)}` : 'Jogando'}, ${tempo(Date.now() / 1000 - rodando.inicio)}`

async function descartavel() {
  if (!Object.keys(mudancas).length) return true
  const ok = await confirmar('Descartar as mudanças que você não salvou?', 'Descartar')
  if (ok) mudancas = {}
  return ok
}
async function trocarJogo(id) {
  if (id === jogoId || !await descartavel()) return
  jogoId = id
  if (aba === 'opcoes') await abrirOpcoes()
  desenhar()
}
async function trocarAba(k) {
  if (k === aba || !await descartavel()) return
  aba = k
  if (k === 'opcoes') await abrirOpcoes()
  desenhar()
}

const usarBuild = tentar(async id => {
  if (id === jogo().build) return
  await chamar('salvar_jogo', { jogo: { ...jogo(), build: id } })
  await carregar()
  desenhar()
})

function telaBuilds(g) {
  const linhas = [...lib.builds.map(b => ({ id: b.id, nome: b.name, b })), { id: '', nome: 'Direto, sem emulador' }]
  const testes = soma(sessoes.filter(s => s.game === g.id)).teste
  return h('div', {},
    h('table', {},
      h('thead', {}, h('tr', {}, h('th', {}, 'Abrir com'), h('th', { class: 'n' }, 'Jogado'), h('th', { class: 'n' }, 'FPS médio'), h('th', {}, 'Última vez'), h('th', {}))),
      h('tbody', { role: 'radiogroup', 'aria-label': 'Abrir com' }, linhas.map(l => {
        const s = soma(sessoes.filter(x => x.game === g.id && x.build === l.id))
        return h('tr', {},
          h('td', {}, h('button', { class: 'escolha', role: 'radio', 'aria-checked': String(g.build === l.id), onclick: () => usarBuild(l.id) }, l.nome)),
          h('td', { class: 'n' }, s.n ? tempo(s.tempo) : '–'),
          h('td', { class: 'n' }, numero(s.fps)),
          h('td', {}, s.n ? quando(s.ultima) : '–'),
          h('td', { class: 'fim' }, l.b && h('button', { class: 'ligacao', onclick: () => formBuild(l.b) }, 'Editar')))
      }))),
    h('p', { class: 'nota' }, 'O FPS médio conta só quadros reais no mundo aberto, sem frame generation.',
      testes ? ` Testes automáticos (${tempo(testes)}) não entram nas horas.` : ''))
}

// Done first (the newest on top), then those under way, then the rest.
function telaConquistas(g) {
  const c = conq[g.id], feita = a => a.pct >= 100
  const ls = [...c.lista].sort((a, b) => feita(b) - feita(a) || (feita(a) ? (b.quando ?? 0) - (a.quando ?? 0) : b.pct - a.pct) || a.id - b.id)
  return h('div', {},
    h('p', { class: 'nota' }, `${c.feitas} de ${c.total} feitas, ${c.pontos} de ${c.pontos_total} G. ${c.andamento} em andamento. O progresso vem do larp, do VODKA e do Clancy (o maior de cada conquista).`),
    h('table', { class: 'conquistas' },
      h('thead', {}, h('tr', {}, h('th', {}, 'Conquista'), h('th', {}, 'Progresso'), h('th', { class: 'n' }, 'G'))),
      h('tbody', {}, ls.map(a => h('tr', { class: feita(a) ? 'feita' : '' },
        h('td', {}, h('b', {}, a.nome), h('br'), h('small', {}, a.desc)),
        h('td', {}, h('div', { class: 'barra', title: `${a.pct}%` }, h('i', { style: `width:${a.pct}%` })), feita(a) ? (a.quando ? new Date(a.quando * 1000).toLocaleDateString('pt-BR') : 'Feita') : a.pct ? `${a.pct}%` : ''),
        h('td', { class: 'n' }, String(a.pontos)))))))
}
function telaHistorico(g) {
  const l = sessoes.filter(s => s.game === g.id && s.kind === 'jogo').sort((a, b) => b.start - a.start)
  if (!l.length) return h('p', { class: 'nota' }, 'As partidas aparecem aqui depois que você jogar.')
  const dias = [...Array(14)].map((_, i) => {
    const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - 13 + i)
    const f = new Date(d); f.setDate(f.getDate() + 1)
    return { d, t: l.filter(s => s.start >= d / 1000 && s.start < f / 1000).reduce((a, s) => a + s.played, 0) }
  })
  const max = Math.max(1, ...dias.map(x => x.t))
  return h('div', {},
    h('div', { class: 'dias', role: 'img', 'aria-label': 'Tempo jogado nos últimos 14 dias' }, dias.map(x =>
      h('div', { title: `${x.d.toLocaleDateString('pt-BR')}: ${tempo(x.t)}` }, x.t ? tempo(x.t) : '', h('i', { style: `height:${x.t / max * 66}px` }), String(x.d.getDate())))),
    h('table', {},
      h('thead', {}, h('tr', {}, h('th', {}, 'Partida'), h('th', {}, 'Build'), h('th', { class: 'n' }, 'Jogado'), h('th', { class: 'n' }, 'FPS médio'))),
      h('tbody', {}, l.slice(0, 60).map(s => h('tr', {},
        h('td', {}, new Date(s.start * 1000).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })),
        h('td', {}, nomeBuild(s.build)),
        h('td', { class: 'n' }, tempo(s.played)),
        h('td', { class: 'n' }, numero(s.fps)))))))
}

// ---- Configurações ----
const PALAVRAS = { default: 'Padrão', off: 'Desligado', on: 'Ligado', low: 'Baixo', medium: 'Médio', high: 'Alto', ultra: 'Ultra',
  native: 'Nativo', 'ultra quality': 'Ultra qualidade', quality: 'Qualidade', balanced: 'Balanceado', performance: 'Desempenho',
  'ultra performance': 'Ultra desempenho', full: 'Completo', '1 level down': 'Um nível abaixo', '2 levels down': 'Dois níveis abaixo',
  boost: 'Ligado com boost', dlss: 'DLSS', fsr: 'FSR', mvfg: 'MVFG', ditto: 'DittoSR', dittosr: 'DittoSR' }
const palavra = v => v === '' ? 'Vazio' : PALAVRAS[v] ?? v
const GRUPOS = [
  ['Texturas', /tex_|texture|mip|anisotrop/], ['Sombras', /shadow/], ['Água', /water/], ['Névoa e volumes', /volumetric|fog|cloud/],
  ['Ray tracing', /^rt_|raytrac|bvh/], ['Luz e reflexos', /light|reflect|ssr|ssao|ssro|illumination|lens|mirror|scatter|timecycle/],
  ['Pessoas e veículos', /ped_|people|hair|fur|vehicle|skin/], ['Vegetação e distância', /grass|tree|lod|distance|tessel|imposter|cull/],
]
const grupo = o => o.group === 'picture' ? 'Imagem' : o.group === 'untested' ? GRUPOS.find(([, r]) => r.test(o.key))?.[0] ?? 'Outras' : o.group

const abrirOpcoes = tentar(async () => {
  const id = jogo().build
  opcoes = null
  opcoesDe = id
  mudancas = {}
  if (id) opcoes = await chamar('opcoes', { build: id })
})

function telaOpcoes(g) {
  const b = build(g.build)
  if (!b) return h('p', { class: 'nota' }, 'Escolha uma build na aba Builds.')
  const partes = []
  if (b.presets.length) {
    const p = b.presets.find(x => x.id === b.preset)
    partes.push(h('div', { class: 'opcao', style: 'padding-left:0;margin-bottom:12px' }, h('div', {}, h('b', {}, 'Modo de abertura'), h('p', {}, p?.about ?? '')),
      h('select', { 'aria-label': 'Modo de abertura', onchange: tentar(async e => {
        if (!await descartavel()) return desenhar()
        await chamar('salvar_build', { build: { ...b, preset: e.target.value } })
        await carregar()
        desenhar()
      }) }, b.presets.map(x => h('option', { value: x.id, selected: x.id === b.preset }, x.name)))))
  }
  if (rodando) partes.push(h('p', { class: 'nota', style: 'margin:0 0 16px' }, 'O jogo está aberto. Feche para mudar as configurações: mudar durante a partida pode travar.'))
  if (!opcoes) partes.push(h('p', { class: 'nota' }, 'Não consegui ler as configurações desta build. Confira o arquivo em Builds, Editar.'))
  else if (!opcoes.length) partes.push(h('p', { class: 'nota' }, 'Esta build não tem arquivo de configurações. Você pode indicar um em Builds, Editar.'))
  else {
    partes.push(
      h('div', { class: 'filtro' },
        h('input', { type: 'search', placeholder: 'Procurar opção', 'aria-label': 'Procurar opção', value: busca, oninput: e => { busca = e.target.value; lista() } }),
        h('label', { class: 'marca' }, h('input', { type: 'checkbox', checked: soMudei, onchange: e => { soMudei = e.target.checked; lista() } }), 'Só o que está fora do padrão')),
      h('div', { id: 'lista' }), h('div', { id: 'salvar' }))
    queueMicrotask(lista)
  }
  return h('div', {}, partes)
}

const NADA = '\u0000'
const atual = o => o.key in mudancas ? mudancas[o.key] : o.value
const padrao = o => o.value === null || o.value === 'default'
const semAcento = t => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')

function lista() {
  const alvo = $('#lista')
  if (!alvo || !opcoes) return
  const t = semAcento(busca.trim())
  const ver = opcoes.filter(o => (!soMudei || !padrao(o) || o.key in mudancas) && (!t || semAcento(`${o.label} ${o.about} ${o.key}`).includes(t)))
  const grupos = new Map()
  for (const o of ver) { const n = grupo(o); grupos.set(n, [...grupos.get(n) ?? [], o]) }
  const filtrado = !!t || soMudei
  alvo.replaceChildren(...[...grupos].map(([nome, os], i) => h('details', {
    open: filtrado || abertos.has(nome) || (i === 0 && !abertos.size),
    ontoggle: e => { if (!filtrado) e.target.open ? abertos.add(nome) : abertos.delete(nome) },
  }, h('summary', {}, nome, h('span', {}, String(os.length))), os.map(opcao))))
  if (!ver.length) alvo.append(h('p', { class: 'nota' }, 'Nenhuma opção encontrada.'))
  barra()
}

function opcao(o) {
  const pares = o.values.map(v => Array.isArray(v) ? v : [v, palavra(v)])
  const v = atual(o)
  if (build(opcoesDe)?.format === 'darner') pares.unshift([NADA, 'Padrão'])
  if (v !== null && !pares.some(p => p[0] === v)) pares.push([v, palavra(v)])
  const linha = h('div', { class: 'opcao' + (o.key in mudancas ? ' mudou' : '') },
    h('div', {}, h('b', {}, o.label), o.about && h('p', {}, o.about)),
    h('select', { 'aria-label': o.label, disabled: !!rodando, onchange: e => {
      const novo = pares[e.target.selectedIndex][0] === NADA ? null : pares[e.target.selectedIndex][0]
      if (novo === o.value) delete mudancas[o.key]; else mudancas[o.key] = novo
      linha.classList.toggle('mudou', o.key in mudancas)
      barra()
    } }, pares.map(([x, n]) => h('option', { value: x, selected: x === (v ?? NADA) }, n))))
  return linha
}

function barra() {
  const n = Object.keys(mudancas).length
  $('#salvar')?.replaceChildren(...n ? [h('div', { class: 'salvar' }, h('span', {}, plural(n, 'mudança', 'mudanças')),
    h('button', { class: 'ligacao', onclick: () => { mudancas = {}; lista() } }, 'Descartar'),
    h('button', { class: 'jogar', onclick: salvarOpcoes }, 'Salvar'))] : [])
}
const salvarOpcoes = tentar(async () => {
  await chamar('salvar_opcoes', { build: opcoesDe, mudancas })
  await abrirOpcoes()
  desenhar()
  avisar('Configurações salvas.')
})

// ---- Jogar ----
const jogar = tentar(async (forcar = false) => {
  if (!await descartavel()) return
  $('#jogar').disabled = true
  $('#jogar').textContent = 'Abrindo…'
  let r
  try { r = await chamar('jogar', { jogo: jogoId, forcar }) } catch (e) { desenhar(); throw e }
  if (r.pouco_espaco) {
    desenhar()
    if (await confirmar(`O C: tem só ${String(r.pouco_espaco).replace('.', ',')} GB livres. Se o disco encher, o jogo pode travar.`, 'Jogar assim mesmo')) return jogar(true)
    return
  }
  clearTimeout(jogar.espera)
  jogar.espera = setTimeout(() => {
    if (rodando || $('#jogar')?.textContent !== 'Abrindo…') return
    desenhar()
    avisar('O jogo não abriu.')
  }, jogo().abrir ? 120000 : 45000)
})

// The game opened or closed (Rust watches for it).
const situacao = tentar(async r => {
  const antes = rodando
  rodando = r
  abrindo = null
  if (antes && !r) await carregar()
  if (modoAtual === 'console') return consoleSituacao(antes, r)
  desenhar()
})

// ---- Janelas ----
function janela(...c) {
  const d = $('#janela')
  d.onclose = null
  d.replaceChildren(...c.filter(x => x))
  if (!d.open) d.showModal()
  return d
}
function confirmar(texto, botao) {
  return new Promise(ok => {
    let sim = false
    const d = janela(h('h2', {}, 'Confirmar'), h('p', {}, texto), h('footer', {},
      h('button', { class: 'ligacao', onclick: () => d.close() }, 'Cancelar'),
      h('button', { class: 'jogar', onclick: () => { sim = true; d.close() } }, botao)))
    d.onclose = () => ok(sim)
  })
}
function campo(nome, valor, linhas) {
  const i = h(linhas ? 'textarea' : 'input', { type: linhas ? null : 'text', rows: linhas, spellcheck: 'false', value: valor ?? '' })
  return { i, l: h('label', {}, nome, i) }
}
function arquivo(nome, valor, tipo, depois) {
  const c = campo(nome, valor)
  c.l = h('div', { class: 'arquivo' }, c.l, h('button', { class: 'ligacao', type: 'button', onclick: tentar(async () => {
    const p = (await chamar('escolher', { tipo }))?.[0]
    if (p) { c.i.value = p; await depois?.(p) }
  }) }, 'Procurar'))
  return c
}
const novoId = n => `${semAcento(n).replace(/[^a-z0-9]+/g, '-')}-${Date.now().toString(36)}`
const rodape = (salvar, remover) => h('footer', {},
  remover && h('button', { class: 'ligacao esq', type: 'button', onclick: remover }, 'Remover da biblioteca'),
  h('button', { class: 'ligacao', type: 'button', onclick: () => $('#janela').close() }, 'Cancelar'),
  h('button', { class: 'jogar', type: 'button', onclick: salvar }, 'Salvar'))

async function formJogo(g) {
  if (!await descartavel()) return
  const nome = campo('Nome', g?.name)
  const exe = arquivo('Arquivo do jogo', g?.exe, 'exe', p => { if (!nome.i.value) nome.i.value = p.split('\\').pop().replace(/\.exe$/i, '') })
  const com = h('select', {}, lib.builds.map(b => h('option', { value: b.id, selected: g ? g.build === b.id : false }, b.name)),
    h('option', { value: '', selected: g ? !g.build : true }, 'Direto, sem emulador'))
  const fotos = capa => tentar(async () => {
    const f = await chamar('escolher', { tipo: 'fotos' })
    if (!f?.length) return
    await chamar('adicionar_fotos', { jogo: g.id, arquivos: capa ? f.slice(0, 1) : f, capa })
    await fimForm()
    avisar(capa ? 'Capa trocada.' : 'Fotos adicionadas.')
  })
  janela(h('h2', {}, g ? 'Editar jogo' : 'Adicionar jogo'), !g?.abrir && exe.l, nome.l, !g?.abrir && h('label', {}, 'Abrir com', com),
    g && h('p', { class: 'nota', style: 'margin:0 0 20px' },
      h('button', { class: 'ligacao', type: 'button', onclick: fotos(false) }, 'Adicionar fotos'),
      h('button', { class: 'ligacao', type: 'button', style: 'margin-left:16px', onclick: fotos(true) }, 'Trocar capa')), rodape(
    tentar(async () => {
      const id = g?.id ?? novoId(nome.i.value)
      await chamar('salvar_jogo', { jogo: { ...g, id, name: nome.i.value.trim(), exe: exe.i.value.trim(), build: g?.abrir ? '' : com.value } })
      jogoId = id
      await fimForm()
      // A game added by hand: QG offers to fetch its look from the store at once.
      const novo = !g && lib.games.find(x => x.id === id)
      if (novo && typeof visualJanela === 'function') visualJanela(novo, true)
    }),
    g?.abrir ? (async () => { if (!await confirmar(`Esconder ${g.name}? Dá para mostrar de novo no menu do modo videogame.`, 'Esconder')) return; await tentar(() => chamar('salvar_jogo', { jogo: { ...g, oculto: true } }))(); jogoId = null; await fimForm() }) :
    g && (async () => { if (await confirmar(`Tirar ${g.name} da biblioteca? Nenhum arquivo do jogo é apagado.`, 'Remover')) tirar('jogo', g.id) })))
}

async function formBuild(b) {
  if (!await descartavel()) return
  let base = b ?? { args: ['{jogo}'], env: {}, presets: [], preset: '', cwd: '', format: '', own_log: false, version_file: '', settings: '', logs: '', name: '' }
  const nome = campo('Nome', b?.name)
  const exe = arquivo('Programa da build', b?.exe, 'exe', b ? null : async p => { base = await chamar('reconhecer', { exe: p }); encher() })
  const ini = arquivo('Arquivo de configurações', '', 'arquivo')
  const logs = arquivo('Pasta dos registros', '', 'pasta')
  const args = campo('Argumentos, um por linha ({jogo} é o arquivo do jogo)', '', 5)
  const env = campo('Variáveis, uma por linha (NOME=valor)', '', 5)
  const formato = h('select', {}, [['', 'Nenhum'], ['ini', 'larp e parecidos (settings.ini)'], ['darner', 'Darner (NOME=valor)']].map(([v, t]) => h('option', { value: v }, t)))
  const linhasEnv = e => Object.entries(e).map(([k, v]) => `${k}=${v}`).join('\n')
  function encher() {
    if (!b) nome.i.value = base.name
    ini.i.value = base.settings; logs.i.value = base.logs; args.i.value = base.args.join('\n'); env.i.value = linhasEnv(base.env); formato.value = base.format
  }
  encher()
  const copiar = h('select', { onchange: e => {
    const de = build(e.target.value)
    if (!de) return
    // The new build keeps its own folders: saves and cache are never shared by accident.
    const novo = { ...de.env }
    for (const k of ['LARP_DATA_DIR', 'LARP_CACHE_DIR']) { if (base.env[k]) novo[k] = base.env[k]; else delete novo[k] }
    env.i.value = linhasEnv(novo)
    args.i.value = de.args.join('\n')
    formato.value = de.format
    base = { ...base, presets: de.presets, preset: de.preset, own_log: de.own_log }
  } }, h('option', { value: '' }, 'Nenhuma'), lib.builds.map(x => h('option', { value: x.id }, x.name)))
  janela(h('h2', {}, b ? `Editar ${b.name}` : 'Adicionar build'), exe.l, nome.l,
    !b && lib.builds.length > 0 && h('label', {}, 'Copiar ajustes de abertura de', copiar),
    h('details', {}, h('summary', {}, 'Avançado'), ini.l, h('label', {}, 'Tipo do arquivo', formato), logs.l, args.l, env.l),
    b && h('p', { class: 'nota', style: 'margin:0 0 20px' }, versoes[b.id] ? `Versão ${versoes[b.id]}. ` : '',
      h('button', { class: 'ligacao', type: 'button', onclick: tentar(() => chamar('abrir_pasta', { build: b.id, qual: 'logs' })) }, 'Abrir registros'),
      h('button', { class: 'ligacao', type: 'button', style: 'margin-left:16px', onclick: tentar(() => chamar('abrir_pasta', { build: b.id, qual: 'programa' })) }, 'Abrir pasta')),
    rodape(tentar(async () => {
      const linhas = t => t.split('\n').map(x => x.trim()).filter(Boolean)
      const ruim = linhas(env.i.value).find(x => !/^[A-Za-z_]\w*=/.test(x))
      if (ruim) throw `Esta variável não está no formato NOME=valor: ${ruim}`
      const e = Object.fromEntries(linhas(env.i.value).map(x => [x.slice(0, x.indexOf('=')), x.slice(x.indexOf('=') + 1)]))
      await chamar('salvar_build', { build: { ...base, id: b?.id ?? novoId(nome.i.value), name: nome.i.value.trim(), exe: exe.i.value.trim(),
        settings: ini.i.value.trim(), logs: logs.i.value.trim(), format: formato.value, args: linhas(args.i.value), env: e } })
      await fimForm()
    }), b && (async () => { if (await confirmar(`Tirar ${b.name} da biblioteca? Nenhum arquivo é apagado.`, 'Remover')) tirar('build', b.id) })))
}
const tirar = tentar(async (tipo, id) => { await chamar('remover', { tipo, id }); await fimForm() })
async function fimForm() {
  $('#janela').close()
  await carregar()
  if (aba === 'opcoes') await abrirOpcoes()
  desenhar()
}

const iniciar = tentar(async () => {
  await window.__TAURI__.event.listen('situacao', e => situacao(e.payload))
  await carregar()
  rodando = await chamar('situacao')
  desenhar()
  // The stores and the logs take a moment: what is known is shown meanwhile.
  await Promise.all([chamar('procurar'), chamar('sincronizar')])
  await carregar()
  desenhar()
})
