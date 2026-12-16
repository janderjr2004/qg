'use strict'
// QG's own title bar (the window has no Windows frame): drag, double-click to maximize, minimize, maximize, close;
// shortcuts to the library, the console look, friends and messages; and who is signed in.
// And the start screen's side panel, as a game store's home has it: the profile, friends on, games played lately.
const janelaTauri = window.__TAURI__?.window?.getCurrentWindow?.()
const NS_B = 'http://www.w3.org/2000/svg'
function traco(d, vb = '0 0 24 24') { const s = document.createElementNS(NS_B, 'svg'), p = document.createElementNS(NS_B, 'path'); s.setAttribute('viewBox', vb); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', d); s.append(p); return s }
const MARCA_QG = 'M14 36 L50 12 L86 36 L86 48 L50 24 L14 48 Z M14 56 L50 32 L86 56 L86 68 L50 44 L14 68 Z M14 76 L50 52 L86 76 L86 88 L50 64 L14 88 Z'

const barraTopo = h('div', { id: 'barra', 'data-tauri-drag-region': '' })
document.body.prepend(barraTopo)
let maxima = false
function pintaBarra() {
  const p = typeof eu !== 'undefined' && eu?.perfil
  const atalho = (t, f, ativo, selo) => h('button', { class: 'atalho' + (ativo ? ' on' : ''), type: 'button', onclick: f }, t, selo ? h('i', { class: 'selo' }, selo) : '')
  const marca = traco(MARCA_QG, '0 0 100 100'); marca.classList.add('marca')
  barraTopo.replaceChildren(
    h('span', { class: 'qg', 'data-tauri-drag-region': '' }, marca, 'QG'),
    h('nav', {},
      atalho('Início', () => modoAtual !== 'escolha' && mudarModo('escolha'), modoAtual === 'escolha'),
      atalho('Biblioteca', () => { vista = 'biblioteca'; if (modoAtual === 'pc') desenhar(); else mudarModo('pc') }, modoAtual === 'pc'),
      atalho('Videogame', () => mudarModo('console')),
      p && atalho('Amigos', () => amigosJanela(amigos.recebidos.length ? 'pedidos' : 'amigos'), false, amigos.recebidos.length),
      p && atalho('Mensagens', () => chatJanela(), false, chat.naoLidas)),
    h('span', { class: 'vao', 'data-tauri-drag-region': '' }),
    h('button', { class: 'eu-barra', type: 'button', title: p ? 'Sua conta' : 'Entrar na conta', onclick: () => contaJanela() },
      p ? [avatar(p, 'avatar mini'), h('span', {}, p.nome)] : 'Entrar'),
    h('span', { class: 'jan' },
      h('button', { type: 'button', title: 'Minimizar', onclick: () => janelaTauri?.minimize() }, traco('M5 12h14')),
      h('button', { type: 'button', title: maxima ? 'Restaurar' : 'Maximizar', onclick: () => janelaTauri?.toggleMaximize() }, traco(maxima ? 'M8 4h12v12M4 8h12v12H4Z' : 'M5 5h14v14H5Z')),
      h('button', { class: 'fechar', type: 'button', title: 'Fechar', onclick: () => janelaTauri?.close() }, traco('M6 6l12 12M18 6 6 18'))))
}
janelaTauri?.onResized?.(async () => { const m = await janelaTauri.isMaximized(); if (m !== maxima) { maxima = m; pintaBarra() } })

// ---- The start screen's panel ----
const painelInicio = h('aside', { id: 'c-inicio' })
document.getElementById('console').append(painelInicio)
function pintaInicio() {
  const p = typeof eu !== 'undefined' && eu?.perfil
  const on = p ? onlineAgora() : []
  const recentes = lib.games.filter(g => !g.oculto && !g.baixar && ultimaDe(g) > 0).sort((a, b) => ultimaDe(b) - ultimaDe(a)).slice(0, 4)
  const pontos = Object.values(conq).reduce((n, c) => n + (c.pontos ?? 0), 0)
  const capa = x => arte[x.id]?.capa ?? arte[x.id]?.cartao ?? arte[x.id]?.banner
  // replaceChildren writes "undefined", "null", "false" or "0" as text: only real parts go in.
  painelInicio.replaceChildren(...[
    h('section', { class: 'cartao-eu' },
      p ? [avatar(p, 'avatar grande'), h('div', {}, h('b', {}, p.nome), h('small', { class: 'on' }, 'Online'), h('small', {}, `${plural(amigos.lista.length, 'amigo', 'amigos')} · ${pontos.toLocaleString('pt-BR')} G`))]
        : [h('span', { class: 'avatar grande' }, 'QG'), h('div', {}, h('b', {}, 'Sem conta'), h('small', {}, 'Entre para ter perfil, amigos e chat.'), h('button', { class: 'jogar pequeno', type: 'button', onclick: () => contaJanela() }, 'Entrar ou criar conta'))]),
    p && h('section', {},
      h('h3', {}, 'Amigos online', h('small', {}, `${on.length} de ${amigos.lista.length}`)),
      on.length ? h('ul', { class: 'gente' }, on.slice(0, 5).map(id => h('li', {}, h('button', { type: 'button', onclick: () => chatJanela(id) }, avatar(amigos.perfis[id], 'avatar mini2'), h('span', {}, h('b', {}, nomeDe(id)), h('small', { class: amigos.pres[id]?.jogando ? 'jogando' : 'on' }, statusDe(id)))))))
        : h('p', { class: 'vazio' }, amigos.lista.length ? 'Ninguém online agora.' : 'Adicione amigos pelo nome de jogador.', ' ', h('button', { class: 'ligacao', type: 'button', onclick: () => amigosJanela(amigos.lista.length ? 'amigos' : 'buscar') }, amigos.lista.length ? 'Ver todos' : 'Adicionar'))),
    recentes.length && h('section', {},
      h('h3', {}, 'Jogados recentemente'),
      h('ul', { class: 'recentes' }, recentes.map(x => h('li', {}, h('button', { type: 'button', title: `Jogar ${x.name}`, onclick: () => tv.continuar?.(x) ?? mudarModo('console') },
        capa(x) ? h('img', { src: capa(x), alt: '', onerror: e => e.target.remove() }) : h('span', { class: 'sem' }, x.name.slice(0, 2)),
        h('span', {}, h('b', {}, x.name), h('small', {}, tempoDe(x) > 59 ? `${tempo(tempoDe(x))} jogados` : quando(ultimaDe(x)))))))))].filter(x => x && typeof x === 'object'))
}

// Who is in, the friends and the library change both.
const _desenharEscolhaSemPainel = desenharEscolha
desenharEscolha = () => { _desenharEscolhaSemPainel(); pintaInicio(); pintaBarra() }
const _contaMudouSemBarra = contaMudou
contaMudou = () => { _contaMudouSemBarra(); pintaBarra(); pintaInicio() }
const _amigosMudouSemBarra = amigosMudou
amigosMudou = () => { _amigosMudouSemBarra(); pintaBarra(); if (modoAtual === 'escolha') pintaInicio() }
const _chatMudouSemBarra = chatMudou
chatMudou = () => { _chatMudouSemBarra(); pintaBarra(); if (modoAtual === 'escolha') pintaInicio() }
const _mudarModoSemBarra = mudarModo
mudarModo = async m => { const r = await _mudarModoSemBarra(m); pintaBarra(); return r }
pintaBarra()
if (modoAtual === 'escolha') pintaInicio()
