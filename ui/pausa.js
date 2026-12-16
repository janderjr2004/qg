// The pause menu over the game. The Guide button (or "Voltar ao jogo") lets the game go on.
const chamar = (c, a) => window.__TAURI__.core.invoke(c, a)
// QG's look, given in the address: PlayStation's Control Center lays the items in a row at the foot,
// so there the sides go from one to the next and up and down change a value.
const TEMA = new URLSearchParams(location.search).get('tema') || 'padrao'
document.documentElement.dataset.tema = TEMA
const FILA = TEMA === 'ps5'
const $ = id => document.getElementById(id)
const DEPOIS = [['', 'Nada'], ['suspender', 'Suspender o PC'], ['desligar', 'Desligar o PC']]
let dep = '', certeza = false, at = 0, som = null, rep = null, repPedido = false
// Icons drawn with lines, in the panel's colour.
const ICONE = {
  voltar: 'M8 5v14l11-7Z',
  fechar: 'M12 2a10 10 0 1 0 .01 0ZM8.5 8.5l7 7M15.5 8.5l-7 7',
  musica: 'M9 18V5l11-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM20 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
  volume: 'M4 9h4l5-4v14l-5-4H4ZM16.5 8.5a5 5 0 0 1 0 7M19.5 5.5a9 9 0 0 1 0 13',
  spotify: 'M12 2a10 10 0 1 0 .01 0ZM7 9.5c3.5-1 7-.7 10 1M7.7 12.8c2.8-.8 5.6-.5 8 .8M8.4 15.8c2.1-.5 4.1-.3 5.9.6',
  energia: 'M12 2v9M6.3 5.6a8 8 0 1 0 11.4 0',
  qg: 'M4 13l8-6 8 6M4 19l8-6 8 6',
  pc: 'M3 4h18v12H3ZM8 20h8M12 16v4',
  fone: 'M3 14v-2a9 9 0 0 1 18 0v2M3 14h4v7H3ZM17 14h4v7h-4Z',
  mic: 'M9 3h6v10H9ZM5 11a7 7 0 0 0 14 0M12 18v3',
  raio: 'M13 2 4 14h7l-1 8 9-12h-7Z',
  relogio: 'M12 2a10 10 0 1 0 .01 0ZM12 6v6l4 2',
  replay: 'M12 2a10 10 0 1 0 .01 0ZM12 8.5a3.5 3.5 0 1 1-.01 0ZM4 4l2.5 2.5',
  mensagem: 'M3 4h18v12H8l-5 4Z',
  foto: 'M3 5h18v14H3ZM3 15l5-5 5 5 3-3 5 5M15.5 9.5h.01',
  trofeu: 'M7 3h10v4a5 5 0 0 1-10 0ZM7 5H4v1a3 3 0 0 0 3 3M17 5h3v1a3 3 0 0 1-3 3M12 12v5M8 21h8M9 17h6',
  amigos: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM2 21c0-4 3-6.5 7-6.5s7 2.5 7 6.5M17 11a3.4 3.4 0 1 0 0-6.8M19 14.6c2 .8 3 2.8 3 6.4h-3.2',
}
// Over a streaming app the menu speaks of the app, and its way out goes back to QG.
// The last moments on screen, as the consoles keep them: the Game Bar's (or NVIDIA's) recorder must be on.
// Friends, as the main window last saw them (no account here): who is on and playing.
let turma = null
const AMIGOS = { t: 'Amigos', i: 'amigos', v: () => !turma ? 'Sem conta' : turma.filter(x => x.online).length ? `${turma.filter(x => x.online).length} online` : 'Ninguém online', a: () => turma && abreAmigos() }
const REPLAY = { t: 'Salvar replay', i: 'replay', v: () => !rep ? '…' : rep.por === 'windows' ? `Últimos ${rep.segundos} s` : rep.por === 'nvidia' ? 'Instant Replay' : repPedido ? 'Ligue "Gravar o que aconteceu" no Windows' : 'Gravação desligada', a: async () => { if (!(await chamar('replay').catch(() => false))) { repPedido = true; pinta() } } }
const APP = new URLSearchParams(location.search).get('app')
const NOMES = { netflix: 'Netflix', youtube: 'YouTube', prime: 'Prime Video', disney: 'Disney+', hbo: 'HBO Max', globoplay: 'Globoplay', crunchyroll: 'Crunchyroll', appletv: 'Apple TV', paramount: 'Paramount+', pluto: 'Pluto TV', twitch: 'Twitch', spotify: 'Spotify' }
const doApp = APP ? [
  { t: `Voltar ao ${NOMES[APP] ?? 'app'}`, i: 'voltar', a: () => chamar('pausa_voltar') },
  { t: `Sair do ${NOMES[APP] ?? 'app'}`, i: 'fechar', v: () => 'Volta ao QG', a: () => chamar('pausa_sair_app') },
] : []
// With no game and no app the menu gives back whatever was in front.
const SOLTO = new URLSearchParams(location.search).has('qg')
let itens = SOLTO ? [
  { t: 'Voltar', i: 'voltar', a: () => chamar('pausa_voltar') },
  REPLAY,
  { linha: true },
  { t: 'Música', i: 'musica', musica: true, gira: d => midia(d > 0 ? 'proxima' : 'anterior'), a: () => midia('tocar') },
  { t: 'Volume', i: 'volume', v: () => 'Menos · Mais', gira: d => chamar('midia', { acao: d > 0 ? 'mais' : 'menos' }) },
  { t: 'Abrir o Spotify', i: 'spotify', a: () => chamar('midia', { acao: 'spotify' }) },
  AMIGOS,
  { t: 'PC', i: 'pc', v: () => 'Som, microfone, energia', a: () => abrePC() },
  { linha: true },
  { t: 'Abrir o QG', i: 'qg', a: () => chamar('pausa_qg') },
  { t: 'Voltar ao PC', i: 'pc', v: () => 'Fecha o QG', a: () => chamar('pausa_sair_pc') },
] : APP ? [
  ...doApp,
  REPLAY,
  { linha: true },
  { t: 'Música', i: 'musica', musica: true, gira: d => midia(d > 0 ? 'proxima' : 'anterior'), a: () => midia('tocar') },
  { t: 'Volume', i: 'volume', v: () => 'Menos · Mais', gira: d => chamar('midia', { acao: d > 0 ? 'mais' : 'menos' }) },
  AMIGOS,
  { t: 'PC', i: 'pc', v: () => 'Som, microfone, energia', a: () => abrePC() },
  { linha: true },
  { t: 'Abrir o QG', i: 'qg', v: () => `${NOMES[APP] ?? 'O app'} continua aberto`, a: () => chamar('pausa_qg') },
  { t: 'Voltar ao PC', i: 'pc', v: () => `Fecha o ${NOMES[APP] ?? 'app'} e o QG`, a: () => chamar('pausa_sair_pc') },
] : [
  { t: 'Voltar ao jogo', i: 'voltar', a: () => chamar('pausa_voltar') },
  REPLAY,
  { t: 'Fechar o jogo', i: 'fechar', perigo: true, v: () => certeza ? 'Aperte A de novo' : '', a: async () => { if (!certeza) { certeza = true; return pinta() } await chamar('fechar_jogo', { forcar: false }).catch(() => {}); chamar('pausa_qg') } },
  { linha: true },
  { t: 'Música', i: 'musica', musica: true, gira: d => midia(d > 0 ? 'proxima' : 'anterior'), a: () => midia('tocar') },
  { t: 'Volume', i: 'volume', v: () => 'Menos · Mais', gira: d => chamar('midia', { acao: d > 0 ? 'mais' : 'menos' }) },
  { t: 'Abrir o Spotify', i: 'spotify', a: () => chamar('midia', { acao: 'spotify' }) },
  AMIGOS,
  { t: 'PC', i: 'pc', v: () => 'Som, microfone, energia', a: () => abrePC() },
  { linha: true },
  { t: 'Ao fechar o jogo', i: 'energia', v: () => DEPOIS.find(x => x[0] === dep)[1], gira: async d => { const i = DEPOIS.findIndex(x => x[0] === dep); dep = DEPOIS[(i + d + 3) % 3][0]; pinta(); dep = await chamar('depois', { acao: dep }); pinta() } },
  { t: 'Abrir o QG', i: 'qg', a: () => chamar('pausa_qg') },
]
// The Xbox look's tabs (LB / RB): home, friends, messages, controller and PC, achievements.
const inicio = itens
const TEM_ABAS = TEMA === 'xbox'
const TITULOS = ['Menu rápido', 'Amigos', 'Mensagens', 'Controle e PC', 'Conquistas']
let aba = 0, trofeus = null
// The PC, in a list of its own: where the sound goes, the microphone, the power plan, a time to turn off.
let saidas = [], mic = '', planos = [], desl = 0, tIdx = 0
const TIMER = [0, 30, 60, 120]
const minutos = m => m < 60 ? `${m} min` : `${Math.floor(m / 60)}h${m % 60 ? ' ' + String(m % 60).padStart(2, '0') : ''}`
const proximo = (l, d) => l.length ? l[(l.findIndex(x => x.atual) + d + l.length) % l.length] : null
const doPC = [
  { t: 'Voltar', i: 'voltar', a: () => fechaPC() },
  { linha: true },
  { t: 'Saída de som', i: 'fone', v: () => saidas.find(x => x.atual)?.nome ?? '…', gira: async d => { const s = proximo(saidas, d); if (!s) return; saidas.forEach(x => x.atual = x === s); pinta(); saidas = await chamar('saidas', { usar: s.id }).catch(() => saidas); pinta() } },
  { t: 'Microfone', i: 'mic', v: () => ({ ligado: 'Ligado', mudo: 'Mudo', nenhum: 'Nenhum' })[mic] ?? '…', a: async () => { mic = await chamar('microfone', { trocar: true }).catch(() => mic); pinta() } },
  { t: 'Energia', i: 'raio', v: () => planos.find(x => x.atual)?.nome ?? '…', gira: async d => { const p = proximo(planos, d); if (!p) return; planos.forEach(x => x.atual = x === p); pinta(); planos = await chamar('plano', { usar: p.id }).catch(() => planos); pinta() } },
  { t: 'Desligar o PC', i: 'relogio', v: () => desl ? `Em ${minutos(desl)}` : 'Não', gira: async d => { tIdx = (tIdx + d + TIMER.length) % TIMER.length; desl = TIMER[tIdx]; pinta(); desl = await chamar('desligar_em', { minutos: TIMER[tIdx] }).catch(() => desl); pinta() } },
]
let principal = null
function abrePC() {
  abreSub(doPC); at = 2; pinta()
  carregaPC()
}
function carregaPC() {
  chamar('saidas', { usar: null }).then(l => { saidas = l; pinta() }).catch(() => {})
  chamar('microfone', { trocar: false }).then(m => { mic = m; pinta() }).catch(() => {})
  chamar('plano', { usar: null }).then(l => { planos = l; pinta() }).catch(() => {})
  chamar('desligar_em', { minutos: null }).then(m => { desl = m; if (!m) tIdx = 0; pinta() }).catch(() => {})
}
// Sub-lists (PC, friends, a friend): each one remembers where it came from.
const pilhaMenu = []
function abreSub(l) { pilhaMenu.push({ itens, at }); principal = true; itens = l; at = 0; pinta() }
function fechaPC() { const p = pilhaMenu.pop(); itens = p.itens; at = p.at; principal = pilhaMenu.length ? true : null; pinta() }
const enviado = {}
const RAPIDAS = ['Bora jogar?', 'Já entro!', 'Agora não dá', 'GG!', 'Olha isso!']
function pedeEnvio(x, pedido, chave) { chamar('pedido_online', { pedido: { para: x.id, ...pedido } }).then(() => { enviado[chave] = true; pinta() }).catch(() => {}) }
function abreAmigo(x) {
  abreSub([{ t: 'Voltar', i: 'voltar', a: () => fechaPC() }, { linha: true },
    ...RAPIDAS.map(f => ({ t: FILA ? `${f} → ${x.nome}` : f, i: 'mensagem', v: () => enviado[x.id + f] ? 'Enviado' : `Para ${x.nome}`, a: () => pedeEnvio(x, { acao: 'texto', texto: f }, x.id + f) })),
    { linha: true },
    { t: 'Mandar último print', i: 'foto', v: () => enviado[x.id + 'p'] ? 'Enviado' : `Para ${x.nome}`, a: () => pedeEnvio(x, { acao: 'captura', tipo: 'print' }, x.id + 'p') },
    { t: 'Mandar último replay', i: 'replay', v: () => enviado[x.id + 'r'] ? 'Enviado' : `Para ${x.nome}`, a: () => pedeEnvio(x, { acao: 'captura', tipo: 'replay' }, x.id + 'r') }])
}
const semConta = () => [{ t: 'Sem conta', i: 'amigos', v: () => 'Entre no QG, no modo PC' }]
const ninguem = () => [{ t: 'Nenhum amigo ainda', i: 'amigos', v: () => 'Adicione no QG' }]
function listaDaAba(k) {
  if (k === 1) return !turma ? semConta() : turma.length ? turma.map(x => ({ t: x.nome, i: 'amigos', v: () => x.status, a: () => abreAmigo(x) })) : ninguem()
  if (k === 2) return !turma ? semConta() : turma.length ? turma.map(x => ({ t: x.nome, i: 'mensagem', v: () => x.msgs ? `${x.msgs} nova${x.msgs > 1 ? 's' : ''}` : 'Responder', a: () => abreAmigo(x) })) : ninguem()
  if (k === 3) { carregaPC(); return doPC.slice(2) }
  if (k === 4) {
    if (!trofeus) { chamar('conquistas_resumo').then(l => { trofeus = l; if (aba === 4) { itens = listaDaAba(4); pinta() } }).catch(() => { trofeus = [] }); return [{ t: 'Carregando…', i: 'trofeu' }] }
    if (!trofeus.length) return [{ t: 'Nenhum jogo com conquistas', i: 'trofeu', v: () => 'Ainda' }]
    return trofeus.flatMap(j => {
      const feitas = j.lista.filter(a => a.pct >= 100).sort((a, b) => (b.quando ?? 0) - (a.quando ?? 0)).slice(0, 3)
      const quase = j.lista.filter(a => a.pct > 0 && a.pct < 100).sort((a, b) => b.pct - a.pct).slice(0, 3)
      return [{ t: j.nome, i: 'trofeu', v: () => `${j.feitas}/${j.total} · ${j.pontos} G` },
        ...feitas.map(a => ({ t: a.nome, i: 'trofeu', v: () => `${a.pontos} G` })),
        ...quase.map(a => ({ t: a.nome, i: 'relogio', v: () => `${a.pct}%` })), { linha: true }]
    }).slice(0, -1)
  }
  return inicio
}
function trocaAba(d) {
  if (!TEM_ABAS) return
  pilhaMenu.length = 0; principal = null; certeza = false
  aba = (aba + d + TITULOS.length) % TITULOS.length
  itens = listaDaAba(aba); at = usaveis()[0] ?? 0
  document.querySelector('h1').textContent = TITULOS[aba]
  document.querySelectorAll('.abas svg').forEach((s, i) => s.classList.toggle('on', i === aba))
  pinta()
}
function abreAmigos() {
  abreSub([{ t: 'Voltar', i: 'voltar', a: () => fechaPC() }, { linha: true },
    ...(turma.length ? turma.map(x => ({ t: FILA ? `${x.nome} · ${x.status}` : x.nome, i: 'amigos', v: () => x.status, a: () => abreAmigo(x) })) : [{ t: 'Nenhum amigo ainda', i: 'amigos', v: () => 'Adicione no QG' }])])
}
const usaveis = () => itens.map((x, i) => x.linha ? -1 : i).filter(i => i >= 0)
at = usaveis()[0]
async function midia(acao) { await chamar('midia', { acao }); setTimeout(musica, 700) }

const NS = 'http://www.w3.org/2000/svg'
function icone(n) { const s = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path'); s.setAttribute('viewBox', '0 0 24 24'); p.setAttribute('d', ICONE[n]); s.append(p); return s }
const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e }
function pinta() {
  $('lista').replaceChildren(...itens.map((x, i) => {
    if (x.linha) return el('li', 'linha')
    const li = el('li', [i === at && 'at', x.gira && 'gira', x.perigo && 'perigo', x.musica && 'musica'].filter(Boolean).join(' '))
    li.append(icone(x.i))
    if (x.musica) {
      const n = el('span', 'nome')
      n.append(som?.tocando ? som.musica : som?.aberto ? 'Música pausada' : 'Spotify fechado', el('small', '', som?.tocando ? som.artista : 'A toca, ← → troca de faixa'))
      li.append(n)
    } else li.append(el('span', 'nome', x.t))
    const v = x.v?.()
    if (v) li.append(el('span', 'v', v))
    return li
  }))
  const it = itens[at]
  const muda = FILA ? 'cima' : 'lados'
  const pe = it.musica ? [['A', 'Tocar'], [muda, 'Faixa']] : it.gira ? [[muda, 'Mudar']] : [['A', 'Escolher']]
  $('pe').replaceChildren(...[...(TEM_ABAS ? [['LB RB', 'Abas']] : []), ...pe, ['B', 'Voltar']].map(([k, t]) => { const s = el('span'); s.append(tecla(k), t); return s }))
}
function tecla(k) {
  const e = document.createElement('kbd'), ns = 'http://www.w3.org/2000/svg'
  const svg = (vb, partes) => { const s = document.createElementNS(ns, 'svg'); s.setAttribute('viewBox', vb); for (const [d, ap] of partes) { const p = document.createElementNS(ns, 'path'); p.setAttribute('d', d); if (ap) p.setAttribute('class', 'apagado'); s.append(p) } return s }
  if (k === 'lados') e.append(svg('0 0 24 24', [['M9 0h6v8.2L12 11 9 8.2Z', 1], ['M9 24h6v-8.2L12 13l-3 2.8Z', 1], ['M0 9v6h8.2L11 12 8.2 9Z'], ['M24 9v6h-8.2L13 12l2.8-3Z']]))
  else if (k === 'cima') e.append(svg('0 0 24 24', [['M9 0h6v8.2L12 11 9 8.2Z'], ['M9 24h6v-8.2L12 13l-3 2.8Z'], ['M0 9v6h8.2L11 12 8.2 9Z', 1], ['M24 9v6h-8.2L13 12l2.8-3Z', 1]]))
  else if (k === 'A' && TEMA === 'ps5') { e.className = 'forma'; e.append(svg('0 0 24 24', [['M5.2 3.8 12 10.6l6.8-6.8 1.4 1.4-6.8 6.8 6.8 6.8-1.4 1.4-6.8-6.8-6.8 6.8-1.4-1.4 6.8-6.8-6.8-6.8Z']])) }
  else if (k === 'B' && TEMA === 'ps5') { e.className = 'forma'; e.append(svg('0 0 24 24', [['M12 3a9 9 0 1 0 .01 0Zm0 2.2a6.8 6.8 0 1 1-.01 0Z']])) }
  else if (k === 'guia') e.append(svg('0 0 24 24', [['M12 1a11 11 0 1 0 .01 0Zm0 3a8 8 0 1 1-.01 0Z'], ['M10.5 0h3v11h-3Z']]))
  else if (k === 'LB RB') { e.className = 'ombro'; e.textContent = 'LB  RB' }
  else { e.textContent = k; if (k === 'A') e.className = 'a'; if (k === 'B') e.className = 'b' }
  return e
}
function move(d) {
  const u = usaveis(), k = u.indexOf(at)
  at = u[(k + d + u.length) % u.length]
  certeza = false
  pinta()
}
function escolhe() { const it = itens[at]; if (it.a) it.a(); else it.gira?.(1) }
// B, like Esc: out of the PC list, else back to the game.
function volta() { principal ? fechaPC() : chamar('pausa_voltar') }
function lado(d) { itens[at].gira?.(d) }

// The controller, as the screen sees it while this window is in front.
const antes = new Set()
let repete = 0
function pad() {
  const agora = new Set()
  for (const p of navigator.getGamepads?.() ?? []) {
    if (!p) continue
    for (const [n, c] of [[0, 'a'], [1, 'b'], [4, 'lb'], [5, 'rb'], [12, 'cima'], [13, 'baixo'], [14, 'esq'], [15, 'dir']]) if (p.buttons[n]?.pressed) agora.add(c)
    if (p.axes[1] < -.6) agora.add('cima'); if (p.axes[1] > .6) agora.add('baixo')
    if (p.axes[0] < -.6) agora.add('esq'); if (p.axes[0] > .6) agora.add('dir')
  }
  for (const c of agora) if (!antes.has(c) || (!['a', 'b', 'lb', 'rb'].includes(c) && performance.now() > repete)) {
    if (!antes.has(c)) repete = performance.now() + 420; else repete = performance.now() + 110
    if (c === 'b') { volta(); continue }
    if (c === 'lb' || c === 'rb') { trocaAba(c === 'rb' ? 1 : -1); continue }
    ;(FILA ? { a: escolhe, esq: () => move(-1), dir: () => move(1), cima: () => lado(1), baixo: () => lado(-1) } : { a: escolhe, cima: () => move(-1), baixo: () => move(1), esq: () => lado(-1), dir: () => lado(1) })[c]()
  }
  antes.clear(); agora.forEach(c => antes.add(c))
  requestAnimationFrame(pad)
}
addEventListener('keydown', e => {
  const f = (FILA ? { ArrowLeft: () => move(-1), ArrowRight: () => move(1), ArrowUp: () => lado(1), ArrowDown: () => lado(-1) } : { ArrowUp: () => move(-1), ArrowDown: () => move(1), ArrowLeft: () => lado(-1), ArrowRight: () => lado(1) })[e.key] ?? { Enter: escolhe, Escape: volta, Backspace: volta, PageUp: () => trocaAba(-1), PageDown: () => trocaAba(1), q: () => trocaAba(-1), e: () => trocaAba(1) }[e.key]
  if (f) { e.preventDefault(); f() }
})

async function musica() {
  try { som = await chamar('tocando'); pinta() } catch {}
}
const gb = m => `${(m / 1024).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} GB`
const tempo = s => { const m = Math.floor(s / 60); return m >= 60 ? `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}` : `${m} min` }
async function painel() {
  try {
    const p = await chamar('painel')
    const c = [['FPS', p.fps != null ? Math.round(p.fps) : '–'], ['Placa', p.gpu_uso != null ? `${Math.round(p.gpu_uso)}%` : '–'], ['Temp.', p.gpu_temp != null ? `${Math.round(p.gpu_temp)} °C` : '–', p.gpu_temp >= 83], ['CPU', `${Math.round(p.cpu)}%`], ['RAM', gb(p.ram)], ['Jogando', p.inicio ? tempo(Date.now() / 1000 - p.inicio) : '–']]
    bateria(p.controle || {})
    if (APP || SOLTO) return
    $('painel').replaceChildren(...c.map(([n, v, q]) => { const d = el('div', q ? 'quente' : ''); d.append(el('em', '', n), el('b', '', v)); return d }))
  } catch {}
}
// The controller: its drawing, and the battery with as many bars as it has left.
function bateria(c) {
  const x = $('ctrl')
  // The menu is opened from the controller: its battery shows whenever it is connected.
  x.hidden = !c.conectado
  if (x.hidden) return
  const n = { vazia: 0, baixa: 1, 'média': 3, cheia: 4 }[c.bateria]
  x.classList.toggle('baixa', n != null && n <= 1)
  x.title = n == null ? 'O controle não informa a bateria' : `Bateria ${c.bateria}`
  x.innerHTML = `<svg class="pad" viewBox="-1.5 0 33 22" aria-hidden="true"><path d="M8 3h14c4 0 6 3 7 8s1 9-2 9c-2 0-3-2-5-4H8c-2 2-3 4-5 4-3 0-3-4-2-9S4 3 8 3Z"/><path d="M8 8v5M5.5 10.5h5"/></svg>`
    + `<svg class="bat" viewBox="0 0 34 16" aria-hidden="true"><rect class="casca" x="1" y="1" width="28" height="14" rx="2.5"/><rect class="ponta" x="30" y="5" width="3" height="6" rx="1"/>`
    + (n == null ? `<text x="15" y="12" text-anchor="middle">?</text>` : [0, 1, 2, 3].map(k => `<rect class="barra${k < n ? ' cheia' : ''}" x="${4 + k * 6.25}" y="4" width="4.6" height="8" rx="1"/>`).join(''))
    + `</svg>`
}
function hora() { $('hora').textContent = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) }
chamar('depois', { acao: null }).then(d => { dep = d; pinta() }).catch(() => {})
chamar('replay_estado').then(r => { rep = r; pinta() }).catch(() => { rep = { por: null } })
chamar('amigos_lidos').then(l => { turma = Array.isArray(l) ? l : null; if (aba === 1 || aba === 2) itens = listaDaAba(aba); pinta() }).catch(() => {})
if (TEM_ABAS) document.querySelector('.abas svg')?.classList.add('on')
chamar('pausa_fundo').then(b => {
  if (!b || !b.byteLength) return
  $('fundo').style.backgroundImage = `url(${URL.createObjectURL(new Blob([b], { type: 'image/bmp' }))})`
  $('fundo').classList.add('foto')
}).catch(() => {})
pinta(); hora(); musica(); painel()
setInterval(() => { hora(); musica(); painel() }, 2000)
requestAnimationFrame(pad)
