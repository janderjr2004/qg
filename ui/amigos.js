'use strict'
// Friends (Supabase): requests, the list with who is on and what they play, a friend's profile, blocking.
// Who is on: each QG tells the server every minute (table presenca); only friends can read it.
const VAZIO = () => ({ lista: [], recebidos: [], enviados: [], bloqueados: [], perfis: {}, pres: {}, pronto: false })
let amigos = VAZIO()
const ONLINE_MS = 3 * 60000
const estaOnline = id => { const p = amigos.pres[id]; return !!p && Date.now() - Date.parse(p.visto_em) < ONLINE_MS }
function haQuanto(t) {
  const m = Math.round((Date.now() - Date.parse(t)) / 60000)
  return m < 60 ? `há ${Math.max(1, m)} min` : m < 1440 ? `há ${Math.round(m / 60)} h` : `há ${Math.round(m / 1440)} dias`
}
const statusDe = id => { const p = amigos.pres[id]; if (estaOnline(id)) return p.jogando ? `Jogando ${p.jogando}` : 'Online'; return p ? `Visto ${haQuanto(p.visto_em)}` : 'Offline' }
const nomeDe = id => amigos.perfis[id]?.nome ?? 'Alguém'
const onlineAgora = () => amigos.lista.filter(estaOnline)
// Friends in order: playing, then on, then the rest by name.
const emOrdem = l => [...l].sort((a, b) => (+!!amigos.pres[b]?.jogando * estaOnline(b) - +!!amigos.pres[a]?.jogando * estaOnline(a)) || (estaOnline(b) - estaOnline(a)) || nomeDe(a).localeCompare(nomeDe(b), 'pt-BR'))
const parDe = (a, b) => `and(de.eq.${a},para.eq.${b}),and(de.eq.${b},para.eq.${a})`

// ---- Reading and telling ----
let lidoUmaVez = false
async function amigosCarregar() {
  if (!sb || !eu) { amigos = VAZIO(); lidoUmaVez = false; return }
  const [{ data: rel, error }, { data: bl }] = await Promise.all([sb.from('amizades').select('*'), sb.from('bloqueios').select('bloqueado')])
  if (error) throw error
  const outro = r => r.de === eu.id ? r.para : r.de
  const novo = {
    lista: rel.filter(r => r.estado === 'aceito').map(outro),
    recebidos: rel.filter(r => r.estado === 'pedido' && r.para === eu.id).map(r => r.de),
    enviados: rel.filter(r => r.estado === 'pedido' && r.de === eu.id).map(r => r.para),
    bloqueados: (bl ?? []).map(b => b.bloqueado), perfis: {}, pres: {}, pronto: true,
  }
  const ids = [...new Set([...novo.lista, ...novo.recebidos, ...novo.enviados, ...novo.bloqueados])]
  if (ids.length) {
    const [{ data: ps }, { data: pr }] = await Promise.all([
      sb.from('perfis').select('id,nome,avatar_url,bio,visibilidade').in('id', ids),
      novo.lista.length ? sb.from('presenca').select('*').in('perfil', novo.lista) : { data: [] }])
    for (const p of ps ?? []) novo.perfis[p.id] = p
    for (const p of pr ?? []) novo.pres[p.perfil] = p
  }
  // What changed since the last look, as a notice (not on the first look).
  if (lidoUmaVez) {
    const antes = amigos
    for (const id of novo.recebidos.filter(x => !antes.recebidos.includes(x))) chamar('avisar', { texto: `Pedido de amizade\n${novo.perfis[id]?.nome ?? 'Alguém'} quer ser seu amigo`, ic: 'amigo' })
    for (const id of novo.lista.filter(x => antes.enviados.includes(x))) chamar('avisar', { texto: `Pedido aceito\n${novo.perfis[id]?.nome ?? 'Alguém'} agora é seu amigo`, ic: 'amigo' })
    const on = id => novo.pres[id] && Date.now() - Date.parse(novo.pres[id].visto_em) < ONLINE_MS
    for (const id of novo.lista.filter(x => on(x) && antes.lista.includes(x) && !estaOnline(x))) chamar('avisar', { texto: `${novo.perfis[id]?.nome ?? 'Um amigo'} entrou${novo.pres[id].jogando ? `\nJogando ${novo.pres[id].jogando}` : ''}`, ic: 'amigo' })
  }
  amigos = novo
  lidoUmaVez = true
  // The quick menu has no account: it gets the list from here.
  chamar('amigos_guardar', { lista: emOrdem(amigos.lista).map(id => ({ id, msgs: typeof conversa === 'function' ? conversa(id).naoLidas ?? 0 : 0, nome: nomeDe(id), status: statusDe(id), online: estaOnline(id), jogando: estaOnline(id) ? amigos.pres[id]?.jogando ?? null : null })) }).catch(() => {})
}
async function presencaAvisar() {
  if (!sb || !eu) return
  const jogo = typeof rodando !== 'undefined' && rodando ? lib.games.find(g => g.id === rodando.jogo)?.name ?? null : null
  await sb.from('presenca').upsert({ perfil: eu.id, jogando: jogo?.slice(0, 120) ?? null, visto_em: new Date().toISOString() })
}
// Out: seen long ago, so friends see it at once.
async function presencaSair() { if (sb && eu) await sb.from('presenca').update({ visto_em: new Date(Date.now() - ONLINE_MS * 2).toISOString(), jogando: null }).eq('perfil', eu.id) }

let voltas = 0
async function amigosVolta() {
  if (!eu) return
  try {
    if (voltas++ % 2 === 0) await presencaAvisar()
    await amigosCarregar()
    amigosMudou()
  } catch {}
}
setInterval(amigosVolta, 30000)
function amigosMudou() {
  if (modoAtual === 'pc') { const j = $('#janela'); desenhar(); if (j.open && j.dataset.amigos && j.dataset.amigos !== 'buscar') amigosJanela(j.dataset.amigos) }
  else if (modoAtual === 'console') tv?.pintar?.()
}

// ---- Doing ----
async function pedir(id) {
  if (amigos.recebidos.includes(id)) return aceitar(id)
  const { error } = await sb.from('amizades').insert({ de: eu.id, para: id })
  if (error) throw /duplicate|amizades_par/.test(error.message) ? new Error('Já existe um pedido entre vocês.') : error
  await amigosCarregar()
}
async function aceitar(id) {
  const { error } = await sb.from('amizades').update({ estado: 'aceito', aceito_em: new Date().toISOString() }).eq('de', id).eq('para', eu.id)
  if (error) throw error
  await presencaAvisar(); await amigosCarregar()
}
async function desfazer(id) {
  const { error } = await sb.from('amizades').delete().or(parDe(eu.id, id))
  if (error) throw error
  await amigosCarregar()
}
async function bloquear(id) {
  const { error } = await sb.from('bloqueios').insert({ quem: eu.id, bloqueado: id })
  if (error && !/duplicate/.test(error.message)) throw error
  await amigosCarregar()
}
async function desbloquear(id) {
  const { error } = await sb.from('bloqueios').delete().eq('quem', eu.id).eq('bloqueado', id)
  if (error) throw error
  await amigosCarregar()
}
async function buscarPessoas(texto) {
  const t = texto.replace(/[^A-Za-z0-9_.-]/g, '').replace(/[_]/g, '\\_')
  if (t.length < 2) return []
  const { data, error } = await sb.from('perfis').select('id,nome,avatar_url,bio').ilike('nome', `%${t}%`).neq('id', eu.id).order('nome').limit(20)
  if (error) throw error
  return data
}
// A friend's (or anyone's) page: hours by game and the latest achievements, as their privacy lets.
async function perfilDe(id) {
  const [{ data: p }, { data: jogos }, { data: cq }] = await Promise.all([
    sb.from('perfis').select('id,nome,avatar_url,bio,visibilidade').eq('id', id).maybeSingle(),
    sb.from('jogos_perfil').select('jogo_id,nome,minutos,ultima_vez').eq('perfil', id).order('minutos', { ascending: false }).limit(12),
    sb.from('conquistas_perfil').select('jogo_id,nome,pontos,pct,quando').eq('perfil', id).eq('pct', 100).order('quando', { ascending: false, nullsFirst: false }).limit(10)])
  return { p, jogos: jogos ?? [], conquistas: cq ?? [], fechado: p?.visibilidade === 'amigos' && !amigos.lista.includes(id) && id !== eu.id }
}

// ---- The friends window, in the PC look ----
function linhaPessoa(id, p, ...botoes) {
  return h('li', { class: 'pessoa' }, avatar(p, 'avatar mini2'),
    h('button', { class: 'quem', type: 'button', onclick: () => amigoPerfilJanela(id) }, h('b', {}, p?.nome ?? 'Alguém'), h('small', { class: estaOnline(id) ? 'on' : '' }, amigos.lista.includes(id) ? statusDe(id) : p?.bio ?? '')),
    ...botoes)
}
const acao = (texto, f, cls = 'ligacao') => h('button', { class: cls, type: 'button', onclick: async e => { e.target.disabled = true; try { await f(); amigosMudou() } catch (x) { avisar(erroConta(x)) } finally { e.target.disabled = false } } }, texto)

function amigosJanela(aba = 'amigos') {
  if (!eu) return contaJanela('entrar', 'Entre na sua conta para ter amigos.')
  const abas = [['amigos', `Amigos (${amigos.lista.length})`], ['pedidos', `Pedidos${amigos.recebidos.length ? ` (${amigos.recebidos.length})` : ''}`], ['buscar', 'Adicionar'], ['bloqueados', 'Bloqueados']]
  let corpo
  if (aba === 'amigos') corpo = amigos.lista.length
    ? h('ul', { class: 'pessoas' }, emOrdem(amigos.lista).map(id => linhaPessoa(id, amigos.perfis[id])))
    : h('p', { class: 'nota' }, 'Você ainda não tem amigos no QG. Use "Adicionar" para procurar pelo nome de jogador.')
  else if (aba === 'pedidos') corpo = h('div', {},
    h('h3', {}, 'Recebidos'),
    amigos.recebidos.length ? h('ul', { class: 'pessoas' }, amigos.recebidos.map(id => linhaPessoa(id, amigos.perfis[id], acao('Recusar', () => desfazer(id)), acao('Aceitar', () => aceitar(id), 'jogar pequeno')))) : h('p', { class: 'nota' }, 'Nenhum pedido novo.'),
    h('h3', {}, 'Enviados'),
    amigos.enviados.length ? h('ul', { class: 'pessoas' }, amigos.enviados.map(id => linhaPessoa(id, amigos.perfis[id], acao('Cancelar', () => desfazer(id))))) : h('p', { class: 'nota' }, 'Nenhum pedido esperando resposta.'))
  else if (aba === 'buscar') {
    const lista = h('ul', { class: 'pessoas' }), q = h('input', { type: 'search', placeholder: 'Nome de jogador', 'aria-label': 'Procurar pelo nome de jogador' })
    let t
    q.oninput = () => { clearTimeout(t); t = setTimeout(async () => {
      try {
        const r = await buscarPessoas(q.value.trim())
        lista.replaceChildren(...(q.value.trim().length < 2 ? [] : r.length ? r.map(p => linhaPessoa(p.id, p,
          amigos.lista.includes(p.id) ? h('span', { class: 'nota' }, 'Amigo') : amigos.enviados.includes(p.id) ? h('span', { class: 'nota' }, 'Pedido enviado') :
          acao(amigos.recebidos.includes(p.id) ? 'Aceitar' : 'Adicionar', async () => { await pedir(p.id); q.oninput() }, 'jogar pequeno'))) : [h('li', { class: 'nota' }, 'Ninguém com esse nome.')]))
      } catch (e) { lista.replaceChildren(h('li', { class: 'nota' }, erroConta(e))) }
    }, 300) }
    corpo = h('div', {}, h('label', {}, 'Procurar', q), lista)
    setTimeout(() => q.focus())
  } else corpo = amigos.bloqueados.length
    ? h('ul', { class: 'pessoas' }, amigos.bloqueados.map(id => linhaPessoa(id, amigos.perfis[id], acao('Desbloquear', () => desbloquear(id)))))
    : h('p', { class: 'nota' }, 'Ninguém bloqueado. Quem você bloqueia não te acha na busca, não te manda pedidos e não vê seu perfil.')
  const d = janela(h('h2', {}, 'Amigos'),
    h('div', { class: 'abas', role: 'tablist' }, abas.map(([k, t]) => h('button', { role: 'tab', type: 'button', 'aria-selected': String(aba === k), onclick: () => amigosJanela(k) }, t))),
    h('section', { class: 'amigos-corpo' }, corpo),
    h('footer', {}, h('button', { class: 'jogar', type: 'button', onclick: () => d.close() }, 'Fechar')))
  d.dataset.amigos = aba
  d.onclose = () => { delete d.dataset.amigos }
}

async function amigoPerfilJanela(id) {
  let r
  try { r = await perfilDe(id) } catch (e) { return avisar(erroConta(e)) }
  if (!r.p) return avisar('Esse perfil não está disponível.')
  const amigo = amigos.lista.includes(id)
  const d = janela(
    h('div', { class: 'conta-topo' }, avatar(r.p), h('div', {}, h('b', {}, r.p.nome), h('small', { class: estaOnline(id) ? 'on' : '' }, amigo ? statusDe(id) : ''), r.p.bio && h('small', {}, r.p.bio))),
    r.fechado ? h('p', { class: 'nota' }, 'Este perfil mostra horas e conquistas só para amigos.') : h('div', { class: 'perfil-amigo' },
      h('section', {}, h('h3', {}, 'Jogos'), r.jogos.length ? h('ul', { class: 'mini-lista' }, r.jogos.map(j => h('li', {}, h('span', {}, j.nome), h('b', {}, tempo(j.minutos * 60))))) : h('p', { class: 'nota' }, 'Nada jogado ainda.')),
      h('section', {}, h('h3', {}, 'Conquistas recentes'), r.conquistas.length ? h('ul', { class: 'mini-lista' }, r.conquistas.map(c => h('li', {}, h('span', {}, c.nome), h('b', {}, `${c.pontos} G`)))) : h('p', { class: 'nota' }, 'Nenhuma conquista ainda.'))),
    h('footer', {},
      id !== eu.id && acao('Bloquear', async () => { if (await confirmar(`Bloquear ${r.p.nome}? A amizade e os pedidos entre vocês somem, e ele não te acha mais.`, 'Bloquear')) { await bloquear(id); amigosJanela('bloqueados') } }, 'ligacao esq perigo'),
      amigo && typeof chatJanela === 'function' && h('button', { class: 'ligacao', type: 'button', onclick: () => chatJanela(id) }, 'Mensagem'),
      amigo && acao('Desfazer amizade', async () => { if (await confirmar(`Desfazer a amizade com ${r.p.nome}?`, 'Desfazer')) { await desfazer(id); amigosJanela() } }),
      !amigo && id !== eu.id && !amigos.enviados.includes(id) && acao(amigos.recebidos.includes(id) ? 'Aceitar pedido' : 'Adicionar', async () => { await pedir(id); amigoPerfilJanela(id) }),
      h('button', { class: 'ligacao', type: 'button', onclick: () => amigosJanela() }, 'Voltar'),
      h('button', { class: 'jogar', type: 'button', onclick: () => d.close() }, 'Fechar')))
}

// After signing in, out, and at the start: the friends follow the account.
const _contaMudouSemAmigos = contaMudou
contaMudou = () => { if (!eu) { amigos = VAZIO(); lidoUmaVez = false; chamar('amigos_guardar', { lista: null }).catch(() => {}) } else amigosVolta(); _contaMudouSemAmigos() }
const _contaSairSemAmigos = contaSair
contaSair = async () => { try { await presencaSair() } catch {} return _contaSairSemAmigos() }
if (typeof eu !== 'undefined' && eu) amigosVolta()
