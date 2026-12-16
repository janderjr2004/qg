'use strict'
// Chat with friends (Supabase): messages in real time (Realtime, which only delivers what RLS lets one read),
// prints and replays (private bucket "prints", path <from>/<to>/<file>), reports, and what the quick menu asks.
const VAZIO_CHAT = () => ({ conversas: {}, naoLidas: 0, aberta: null, canal: null, vivo: false })
let chat = VAZIO_CHAT()
const RAPIDAS = ['Bora jogar?', 'Já entro!', 'Agora não dá', 'GG!', 'Olha isso!', 'Valeu!']
const conversa = id => (chat.conversas[id] ??= { msgs: [] })
const resumo = m => m.texto ?? (m.tipo === 'replay' ? 'Mandou um replay' : 'Mandou um print')
function recontar() {
  let n = 0
  for (const c of Object.values(chat.conversas)) { c.naoLidas = c.msgs.filter(m => m.para === eu?.id && !m.lida_em).length; n += c.naoLidas }
  chat.naoLidas = n
}
const erroChat = e => /limite_mensagens/.test(String(e?.message ?? e)) ? 'Muitas mensagens em pouco tempo. Espere um pouco.' : /row-level|violates/.test(String(e?.message ?? e)) ? 'Só dá para conversar com amigos.' : erroConta(e)

async function chatCarregar() {
  if (!sb || !eu) { chat = VAZIO_CHAT(); return }
  const { data, error } = await sb.from('mensagens').select('*').order('criada_em', { ascending: false }).limit(400)
  if (error) throw error
  const c = {}
  for (const m of data.reverse()) (c[m.de === eu.id ? m.para : m.de] ??= { msgs: [] }).msgs.push(m)
  chat.conversas = c
  recontar()
}
function chatOuvir() {
  if (!sb || !eu) return
  if (chat.canal) sb.removeChannel(chat.canal)
  chat.canal = sb.channel('mensagens-' + eu.id)
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'mensagens', filter: `para=eq.${eu.id}` }, ({ new: m }) => chegou(m))
    .subscribe(s => { chat.vivo = s === 'SUBSCRIBED' })
}
function chegou(m) {
  const c = conversa(m.de)
  if (c.msgs.some(x => x.id === m.id)) return
  c.msgs.push(m)
  const vendo = modoAtual === 'pc' && $('#janela').open && $('#janela').dataset.chat === m.de
  if (vendo) marcarLidas(m.de)
  else chamar('avisar', { texto: `Mensagem de ${nomeDe(m.de)}\n${resumo(m)}`, ic: 'mensagem' }).catch(() => {})
  recontar()
  chatMudou()
}
async function marcarLidas(id) {
  const c = conversa(id), agora = new Date().toISOString()
  if (!c.msgs.some(m => m.para === eu.id && !m.lida_em)) return
  for (const m of c.msgs) if (m.para === eu.id && !m.lida_em) m.lida_em = agora
  recontar()
  await sb.from('mensagens').update({ lida_em: agora }).eq('de', id).eq('para', eu.id).is('lida_em', null)
}
function chatMudou() {
  if (modoAtual === 'pc') { const j = $('#janela'); if (j.open && j.dataset.chat !== undefined) chatJanela(j.dataset.chat || null, true); else if (!j.open) desenhar() }
  else if (modoAtual === 'console') tv?.pintar?.()
}

// ---- Sending ----
async function enviarTexto(para, texto) {
  const t = texto.trim().slice(0, 2000)
  if (!t) return
  const { data, error } = await sb.from('mensagens').insert({ de: eu.id, para, texto: t }).select().single()
  if (error) throw new Error(erroChat(error))
  conversa(para).msgs.push(data)
}
async function enviarArquivo(para, caminho) {
  const ext = caminho.split('.').pop().toLowerCase().replace('jpeg', 'jpg')
  const tipo = ext === 'mp4' ? 'replay' : 'print'
  const bytes = await chamar('ler_captura', { caminho })
  const nome = `${eu.id}/${para}/${crypto.randomUUID()}.${ext}`
  const mime = ext === 'mp4' ? 'video/mp4' : `image/${ext === 'jpg' ? 'jpeg' : ext}`
  const up = await sb.storage.from('prints').upload(nome, new Blob([bytes], { type: mime }), { contentType: mime })
  if (up.error) throw new Error(/row-level|violates/.test(up.error.message) ? 'Só dá para mandar para amigos.' : /size|large/i.test(up.error.message) ? 'O arquivo passa de 50 MB.' : up.error.message)
  const { data, error } = await sb.from('mensagens').insert({ de: eu.id, para, anexo: nome, tipo }).select().single()
  if (error) throw new Error(erroChat(error))
  conversa(para).msgs.push(data)
}
// The newest print or replay in Videos\Captures.
async function enviarUltima(para, tipo) {
  const l = await chamar('ultimas_capturas', { n: 30 })
  const f = l.find(x => x.tipo === tipo)
  if (!f) throw new Error(tipo === 'replay' ? 'Nenhum replay em Vídeos › Capturas.' : 'Nenhum print em Vídeos › Capturas.')
  await enviarArquivo(para, f.caminho)
}
const urls = new Map()
async function anexoUrl(caminho) {
  const u = urls.get(caminho)
  if (u && u.ate > Date.now()) return u.url
  const { data, error } = await sb.storage.from('prints').createSignedUrl(caminho, 3600)
  if (error) return null
  urls.set(caminho, { url: data.signedUrl, ate: Date.now() + 3500e3 })
  return data.signedUrl
}
async function denunciar(alvo, motivo, mensagem = null) {
  const { error } = await sb.from('denuncias').insert({ alvo, motivo: motivo.slice(0, 500), mensagem })
  if (error) throw error
}

// What the quick menu asks (it has no account): a line or the latest capture to a friend.
window.__TAURI__?.event?.listen('pedido-online', async ({ payload: p }) => {
  if (!eu || !p?.para || !amigos.lista.includes(p.para)) return
  try {
    if (p.acao === 'texto') await enviarTexto(p.para, p.texto)
    else if (p.acao === 'captura') await enviarUltima(p.para, p.tipo === 'replay' ? 'replay' : 'print')
    chamar('avisar', { texto: `Enviado para ${nomeDe(p.para)}\n${p.acao === 'texto' ? p.texto : p.tipo === 'replay' ? 'Último replay' : 'Último print'}`, ic: 'mensagem' })
    chatMudou()
  } catch (e) { chamar('avisar', { texto: `Não deu para enviar\n${erroChat(e)}`, ic: 'mensagem' }) }
})

// ---- The chat window, in the PC look ----
const horaCurta = t => { const d = new Date(t), hoje = new Date().toDateString() === d.toDateString(); return hoje ? d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' }) }
function bolha(m) {
  const minha = m.de === eu.id
  const b = h('div', { class: 'bolha' + (minha ? ' minha' : '') })
  if (m.anexo) {
    const lugar = h('div', { class: 'anexo' }, m.tipo === 'replay' ? 'Carregando replay…' : 'Carregando print…')
    anexoUrl(m.anexo).then(u => lugar.replaceChildren(!u ? 'Arquivo não disponível.' : m.tipo === 'replay'
      ? h('video', { src: u, controls: true, preload: 'metadata' })
      : h('img', { src: u, alt: 'Print', title: 'Clique para ampliar', onclick: e => e.target.classList.toggle('grande') })))
    b.append(lugar)
  }
  if (m.texto) b.append(h('p', {}, m.texto))
  b.append(h('small', {}, horaCurta(m.criada_em), minha && m.lida_em ? ' · visto' : ''))
  return b
}
function chatJanela(id = null, manter = false) {
  if (!eu) return contaJanela('entrar', 'Entre na sua conta para conversar.')
  const d = $('#janela')
  const rascunho = manter ? d.querySelector('textarea')?.value ?? '' : ''
  const rolagem = manter ? d.querySelector('.fio') : null, noFim = !rolagem || rolagem.scrollTop + rolagem.clientHeight >= rolagem.scrollHeight - 30
  const ordem = [...new Set([...Object.keys(chat.conversas).filter(x => amigos.lista.includes(x)).sort((a, b) => (conversa(b).msgs.at(-1)?.criada_em ?? '').localeCompare(conversa(a).msgs.at(-1)?.criada_em ?? '')), ...emOrdem(amigos.lista)])]
  id ??= ordem[0] ?? null
  // Opening a conversation reads it: the counts drop before the list is drawn.
  const lendo = id ? marcarLidas(id) : null
  const lado = h('ul', { class: 'conversas' }, ordem.length ? ordem.map(x => { const c = conversa(x), u = c.msgs.at(-1)
    return h('li', {}, h('button', { type: 'button', 'aria-current': x === id && 'true', onclick: () => chatJanela(x) }, avatar(amigos.perfis[x], 'avatar mini2'),
      h('span', {}, h('b', {}, nomeDe(x)), h('small', { class: estaOnline(x) ? 'on' : '' }, u ? resumo(u) : statusDe(x))), c.naoLidas ? h('i', { class: 'selo' }, c.naoLidas) : '')) })
    : [h('li', { class: 'nota' }, 'Adicione amigos para conversar.')])
  let direita
  if (!id) direita = h('div', { class: 'fio vazio' }, h('p', { class: 'nota' }, 'Escolha um amigo.'))
  else {
    const c = conversa(id), caixa = h('textarea', { rows: 2, placeholder: `Mensagem para ${nomeDe(id)}`, maxlength: 2000 })
    caixa.value = rascunho
    const erro = h('p', { class: 'nota conta-erro', role: 'alert' })
    const manda = async f => { erro.textContent = ''; try { await f(); chatJanela(id) } catch (e) { erro.textContent = erroChat(e) } }
    const enviar = () => manda(async () => { const t = caixa.value; caixa.value = ''; await enviarTexto(id, t) })
    caixa.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); enviar() } }
    const fio = h('div', { class: 'fio' }, c.msgs.length ? c.msgs.slice(-150).map(bolha) : [h('p', { class: 'nota' }, `Diga oi para ${nomeDe(id)}.`)])
    direita = h('div', { class: 'conversa' },
      h('header', {}, avatar(amigos.perfis[id], 'avatar mini2'), h('span', {}, h('b', {}, nomeDe(id)), h('small', { class: estaOnline(id) ? 'on' : '' }, statusDe(id))),
        h('button', { class: 'ligacao', type: 'button', onclick: () => denunciaJanela(id) }, 'Denunciar')),
      fio,
      h('div', { class: 'rapidas' }, RAPIDAS.map(r => h('button', { type: 'button', onclick: () => manda(() => enviarTexto(id, r)) }, r))),
      h('div', { class: 'escrever' }, caixa,
        h('button', { class: 'ligacao', type: 'button', title: 'Mandar um print ou replay', onclick: () => manda(async () => { const f = (await chamar('escolher', { tipo: 'capturas' }))?.[0]; if (f) await enviarArquivo(id, f) }) }, 'Anexar'),
        h('button', { class: 'jogar pequeno', type: 'button', onclick: enviar }, 'Enviar')),
      erro)
    setTimeout(() => { if (noFim || !manter) fio.scrollTop = fio.scrollHeight; else fio.scrollTop = rolagem.scrollTop; if (!manter) caixa.focus() })
    lendo?.then(() => { if (modoAtual === 'pc' && !manter) desenhar() })
  }
  janela(h('h2', {}, 'Mensagens'), h('div', { class: 'chat' }, lado, direita),
    h('footer', {}, h('button', { class: 'jogar', type: 'button', onclick: () => $('#janela').close() }, 'Fechar')))
  d.classList.add('larga')
  d.dataset.chat = id ?? ''
  d.onclose = () => { delete d.dataset.chat; d.classList.remove('larga'); desenhar() }
}
function denunciaJanela(id) {
  const motivo = campo('O que aconteceu?', '', 3)
  const erro = h('p', { class: 'nota conta-erro', role: 'alert' })
  janela(h('h2', {}, `Denunciar ${nomeDe(id)}`), h('p', { class: 'nota' }, 'A denúncia vai para quem cuida do QG. Se quiser, bloqueie também: ele some da sua lista e não fala mais com você.'), motivo.l, erro,
    h('footer', {},
      h('button', { class: 'ligacao esq perigo', type: 'button', onclick: async () => { try { await bloquear(id); $('#janela').close(); avisar(`${nomeDe(id)} foi bloqueado.`) } catch (e) { erro.textContent = erroConta(e) } } }, 'Bloquear'),
      h('button', { class: 'ligacao', type: 'button', onclick: () => chatJanela(id) }, 'Voltar'),
      h('button', { class: 'jogar', type: 'button', onclick: async () => { if (!motivo.i.value.trim()) { erro.textContent = 'Conte o que aconteceu.'; return } try { await denunciar(id, motivo.i.value.trim()); chatJanela(id); avisar('Denúncia enviada. Obrigado.') } catch (e) { erro.textContent = erroConta(e) } } }, 'Enviar denúncia')))
}

// The chat follows the account: read and listen when in; drop when out. If the live line falls, read every 30 s.
const _contaMudouSemChat = contaMudou
contaMudou = () => {
  if (!eu) { if (chat.canal) sb.removeChannel(chat.canal); chat = VAZIO_CHAT() }
  else chatCarregar().then(() => { chatOuvir(); chatMudou() }).catch(() => {})
  _contaMudouSemChat()
}
setInterval(() => { if (eu && !chat.vivo) chatCarregar().then(() => { chatOuvir(); chatMudou() }).catch(() => {}) }, 30000)
if (typeof eu !== 'undefined' && eu) contaMudou()
