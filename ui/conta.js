'use strict'
// The online account (Supabase): sign in, the profile, and what is shown of it (hours and achievements).
// Only the publishable key is here: it is public by design; the database's row rules (RLS) keep each one's data.
const SB_URL = 'https://oebishmgbacxunbelqnx.supabase.co'
const SB_CHAVE = 'sb_publishable_XALYM0CxK0UkAu1lKTyibA_hhHMRrU9'
const sb = window.supabase?.createClient(SB_URL, SB_CHAVE, { auth: { persistSession: true, autoRefreshToken: true, storageKey: 'qg-conta', detectSessionInUrl: false } })

// eu: null when out; { id, email, perfil } when in. sinc: the last sending, for the screen.
let eu = null, sinc = { quando: 0, jogos: 0, conquistas: 0, erro: '' }
const NOME_OK = /^[A-Za-z0-9_.-]{3,24}$/
const iniciais = n => (n || 'QG').replace(/[^A-Za-z0-9]/g, '').slice(0, 2).toUpperCase() || 'QG'

// What Supabase says, in plain Portuguese.
function erroConta(e) {
  const m = String(e?.message ?? e ?? '')
  if (/Invalid login credentials/i.test(m)) return 'E-mail ou senha errados.'
  if (/Email not confirmed/i.test(m)) return 'Falta confirmar o e-mail: abra o link que chegou na sua caixa de entrada.'
  if (/User already registered/i.test(m)) return 'Já existe uma conta com esse e-mail. Use "Entrar".'
  if (/same_password|should be different/i.test(m)) return 'A senha nova precisa ser diferente da atual.'
  if (/Password should be at least|weak_password/i.test(m)) return 'A senha precisa de pelo menos 6 caracteres.'
  if (/not authorized/i.test(m)) return 'O servidor de e-mail do QG ainda não manda para esse endereço. Tente mais tarde.'
  if (/rate limit|too many/i.test(m)) return 'Muitas tentativas. Espere alguns minutos e tente de novo.'
  if (/valid email|invalid format/i.test(m)) return 'Esse e-mail não parece certo.'
  if (/perfis_nome_unico|duplicate key/i.test(m)) return 'Esse nome já está em uso. Escolha outro.'
  if (/Failed to fetch|NetworkError|fetch/i.test(m)) return 'Sem conexão com a internet.'
  return m || 'Algo deu errado.'
}

async function contaPerfil(u) {
  const { data, error } = await sb.from('perfis').select('*').eq('id', u.id).maybeSingle()
  if (error) throw error
  eu = { id: u.id, email: u.email, perfil: data }
}

// What is shown online: each game played (time and last time) and each achievement with progress.
async function sincronizar(forcar = false) {
  if (!sb || !eu) return
  if (!forcar && Date.now() - sinc.quando < 120000) return
  sinc.quando = Date.now()
  try {
    const jogos = lib.games.filter(g => !g.oculto).map(g => ({ g, s: tempoDe(g), u: ultimaDe(g) })).filter(x => x.s > 0 || x.u > 0)
      .map(({ g, s, u }) => ({ perfil: eu.id, jogo_id: g.id.slice(0, 120), nome: g.name.slice(0, 120), minutos: Math.round(s / 60), ultima_vez: u ? new Date(u * 1000).toISOString() : null }))
    const nomes = Object.fromEntries(lib.games.map(g => [g.id, g.name]))
    const conquistas = Object.entries(conq).flatMap(([jogo, c]) => (c.lista ?? []).filter(a => a.pct > 0).map(a => ({
      perfil: eu.id, jogo_id: jogo.slice(0, 120), conquista_id: String(a.id), nome: String(a.nome ?? a.id).slice(0, 120),
      pontos: Math.min(1000, a.pontos ?? 0), pct: Math.min(100, a.pct), quando: a.quando ? new Date(a.quando * 1000).toISOString() : null })))
    if (jogos.length) { const { error } = await sb.from('jogos_perfil').upsert(jogos); if (error) throw error }
    if (conquistas.length) { const { error } = await sb.from('conquistas_perfil').upsert(conquistas); if (error) throw error }
    await sb.from('perfis').update({ visto_em: new Date().toISOString(), tema: temaAtual() }).eq('id', eu.id)
    sinc = { quando: Date.now(), jogos: jogos.length, conquistas: conquistas.length, erro: '', nomes }
  } catch (e) {
    sinc.erro = erroConta(e)
  }
}

// After every reading of the library, the account follows (at most every 2 minutes).
const _carregarSemConta = carregar
carregar = async (...a) => { const r = await _carregarSemConta(...a); sincronizar(); return r }

async function contaIniciar() {
  if (!sb) return
  sb.auth.onAuthStateChange((ev, s) => {
    if (ev === 'SIGNED_OUT') { eu = null; contaMudou(); chamar('voltar_entrar').catch(() => {}) }
  })
  try {
    const { data } = await sb.auth.getSession()
    if (data.session) { await contaPerfil(data.session.user); contaMudou(); sincronizar(true) }
  } catch {}
}
// The screens that show who is in.
function contaMudou() {
  if (modoAtual === 'pc') desenhar()
  else if (modoAtual === 'console') tv?.pintar?.()
}

const contaEntrar = async (email, senha) => {
  const { data, error } = await sb.auth.signInWithPassword({ email, password: senha })
  if (error) throw error
  await contaPerfil(data.user)
  contaMudou()
  sincronizar(true)
}
const contaCriar = async (email, senha, nome) => {
  if (!NOME_OK.test(nome)) throw new Error('O nome precisa de 3 a 24 letras, números, ponto, traço ou _ (sem espaço).')
  const { data: livre } = await sb.from('perfis').select('id').ilike('nome', nome).limit(1)
  if (livre?.length) throw new Error('Esse nome já está em uso. Escolha outro.')
  const { data, error } = await sb.auth.signUp({ email, password: senha, options: { data: { nome } } })
  if (error) throw error
  if (!data.session) return 'confirmar'
  await contaPerfil(data.user)
  contaMudou()
  sincronizar(true)
  return 'ok'
}
// Out of the account: QG needs one, so it goes back to the sign-in window.
let contaSair = async () => { await sb.auth.signOut(); eu = null; contaMudou(); chamar('voltar_entrar').catch(() => {}) }

// ---- The account window, in the PC look ----
function senhaCampo(nome) {
  const i = h('input', { type: 'password', autocomplete: 'current-password' })
  return { i, l: h('label', {}, nome, i) }
}
function contaJanela(modo = 'entrar', msg = '') {
  if (!sb) return avisar('A conta online não carregou. Veja a conexão e abra o QG de novo.')
  if (eu) return contaPerfilJanela()
  const email = campo('E-mail'), senha = senhaCampo('Senha'), nome = campo('Nome de jogador')
  email.i.type = 'email'; email.i.autocomplete = 'email'
  const erro = h('p', { class: 'nota conta-erro', role: 'alert' }, msg)
  const vai = f => async () => { erro.textContent = ''; try { await f() } catch (e) { erro.textContent = erroConta(e) } }
  const entrar = vai(async () => { await contaEntrar(email.i.value.trim(), senha.i.value); $('#janela').close(); avisar(`Olá, ${eu.perfil?.nome ?? ''}!`) })
  const criar = vai(async () => {
    const r = await contaCriar(email.i.value.trim(), senha.i.value, nome.i.value.trim())
    if (r === 'confirmar') return contaJanela('entrar', 'Conta criada. Entre com o seu e-mail e a senha.')
    $('#janela').close(); avisar(`Conta criada. Bem-vindo, ${eu.perfil?.nome ?? ''}!`)
  })
  const d = janela(
    h('h2', {}, modo === 'criar' ? 'Criar conta' : 'Entrar na sua conta'),
    h('p', { class: 'nota' }, modo === 'criar' ? 'Com a conta, seu perfil mostra suas horas e conquistas. Depois vêm amigos e chat.' : 'Entre para mostrar suas horas e conquistas no seu perfil.'),
    modo === 'criar' && nome.l, email.l, senha.l,
    modo === 'criar' && h('p', { class: 'nota' }, 'O QG não manda e-mails nem recupera senha: guarde a sua. Dá para trocá-la depois, em "Sua conta".'),
    erro,
    h('footer', {},
      h('button', { class: 'ligacao esq', type: 'button', onclick: () => contaJanela(modo === 'criar' ? 'entrar' : 'criar') }, modo === 'criar' ? 'Já tenho conta' : 'Criar conta'),
      h('button', { class: 'ligacao', type: 'button', onclick: () => d.close() }, 'Cancelar'),
      h('button', { class: 'jogar', type: 'button', onclick: modo === 'criar' ? criar : entrar }, modo === 'criar' ? 'Criar conta' : 'Entrar')))
  d.onkeydown = e => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); (modo === 'criar' ? criar : entrar)() } }
  ;(modo === 'criar' ? nome : email).i.focus()
}

function avatar(p, cls = 'avatar') {
  return p?.avatar_url ? h('img', { class: cls, src: p.avatar_url, alt: '' }) : h('span', { class: cls }, iniciais(p?.nome))
}

function contaPerfilJanela(msg = '') {
  const p = eu.perfil ?? {}
  const nome = campo('Nome de jogador', p.nome), bio = campo('Sobre você', p.bio, 2)
  const visSel = h('select', {}, h('option', { value: 'todos', selected: p.visibilidade !== 'amigos' }, 'Todo mundo no QG'), h('option', { value: 'amigos', selected: p.visibilidade === 'amigos' }, 'Só meus amigos'))
  const vis = { i: visSel, l: h('label', {}, 'Quem vê suas horas e conquistas', visSel) }
  const erro = h('p', { class: 'nota conta-erro', role: 'alert' }, msg)
  const vai = f => async () => { erro.textContent = ''; try { await f() } catch (e) { erro.textContent = erroConta(e) } }
  const salvar = vai(async () => {
    const n = nome.i.value.trim(), b = bio.i.value.trim().slice(0, 160)
    if (!NOME_OK.test(n)) throw new Error('O nome precisa de 3 a 24 letras, números, ponto, traço ou _ (sem espaço).')
    const { data, error } = await sb.from('perfis').update({ nome: n, bio: b || null, visibilidade: visSel.value }).eq('id', eu.id).select().single()
    if (error) throw error
    eu.perfil = data
    $('#janela').close(); avisar('Perfil salvo.'); contaMudou()
  })
  const foto = vai(async () => {
    const f = (await chamar('escolher', { tipo: 'fotos' }))?.[0]
    if (!f) return
    const bytes = await chamar('ler_imagem', { caminho: f })
    const ext = f.split('.').pop().toLowerCase().replace('jpg', 'jpeg')
    const nomeArq = `${eu.id}/avatar.${ext === 'jpeg' ? 'jpg' : ext}`
    const { error } = await sb.storage.from('avatares').upload(nomeArq, new Blob([bytes], { type: `image/${ext}` }), { upsert: true, cacheControl: '3600' })
    if (error) throw error
    const url = sb.storage.from('avatares').getPublicUrl(nomeArq).data.publicUrl + '?v=' + Date.now()
    const { data, error: e2 } = await sb.from('perfis').update({ avatar_url: url }).eq('id', eu.id).select().single()
    if (e2) throw e2
    eu.perfil = data
    contaPerfilJanela('Foto trocada.'); contaMudou()
  })
  const trocarSenha = () => {
    const atual = senhaCampo('Senha atual'), nova = senhaCampo('Senha nova'), outra = senhaCampo('Senha nova, de novo')
    nova.i.autocomplete = outra.i.autocomplete = 'new-password'
    const e2 = h('p', { class: 'nota conta-erro', role: 'alert' })
    const salvarSenha = async () => {
      e2.textContent = ''
      try {
        if (nova.i.value.length < 6) throw new Error('A senha nova precisa de pelo menos 6 caracteres.')
        if (nova.i.value !== outra.i.value) throw new Error('As duas senhas novas não são iguais.')
        // The current one first: a wrong one stops here.
        const { error: e0 } = await sb.auth.signInWithPassword({ email: eu.email, password: atual.i.value })
        if (e0) throw new Error('A senha atual está errada.')
        const { error } = await sb.auth.updateUser({ password: nova.i.value })
        if (error) throw error
        contaPerfilJanela('Senha trocada.')
      } catch (e) { e2.textContent = erroConta(e) }
    }
    janela(h('h2', {}, 'Trocar senha'), h('p', { class: 'nota' }, 'O QG não recupera senha por e-mail: guarde a nova.'), atual.l, nova.l, outra.l, e2,
      h('footer', {}, h('button', { class: 'ligacao', type: 'button', onclick: () => contaPerfilJanela() }, 'Voltar'), h('button', { class: 'jogar', type: 'button', onclick: salvarSenha }, 'Trocar senha')))
    atual.i.focus()
  }
  const sincAgora = vai(async () => { await sincronizar(true); if (sinc.erro) throw new Error(sinc.erro); contaPerfilJanela('Enviado agora.') })
  const sair = vai(async () => { await contaSair(); $('#janela').close(); avisar('Você saiu da conta.') })
  const apagar = vai(async () => {
    if (!await confirmar('Apagar sua conta? Some o perfil, a foto, as horas e as conquistas online. Não dá para desfazer. O que está no seu PC continua.', 'Apagar conta')) return contaPerfilJanela()
    const { data: arqs } = await sb.storage.from('avatares').list(eu.id)
    if (arqs?.length) await sb.storage.from('avatares').remove(arqs.map(a => `${eu.id}/${a.name}`))
    // The prints and replays this account sent (folders by friend).
    const { data: pastas } = await sb.storage.from('prints').list(eu.id)
    for (const p of pastas ?? []) { const { data: fs } = await sb.storage.from('prints').list(`${eu.id}/${p.name}`, { limit: 1000 }); if (fs?.length) await sb.storage.from('prints').remove(fs.map(f => `${eu.id}/${p.name}/${f.name}`)) }
    const { error } = await sb.rpc('apagar_minha_conta')
    if (error) throw error
    await sb.auth.signOut({ scope: 'local' }); eu = null
    contaMudou(); avisar('Sua conta foi apagada.'); chamar('voltar_entrar').catch(() => {})
  })
  const estado = sinc.erro ? `Não deu para enviar: ${sinc.erro}` : sinc.quando ? `Enviado às ${new Date(sinc.quando).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}: ${plural(sinc.jogos, 'jogo', 'jogos')} e ${plural(sinc.conquistas, 'conquista', 'conquistas')}.` : 'Ainda não enviado.'
  const d = janela(
    h('h2', {}, 'Sua conta'),
    h('div', { class: 'conta-topo' }, avatar(p), h('div', {}, h('b', {}, p.nome ?? ''), h('small', {}, eu.email)),
      h('button', { class: 'ligacao', type: 'button', onclick: foto }, 'Trocar foto')),
    nome.l, bio.l, vis.l,
    h('p', { class: 'nota' }, estado, ' ', h('button', { class: 'ligacao', type: 'button', onclick: sincAgora }, 'Enviar agora')),
    erro,
    h('footer', {},
      h('button', { class: 'ligacao esq perigo', type: 'button', onclick: apagar }, 'Apagar conta'),
      h('button', { class: 'ligacao', type: 'button', onclick: trocarSenha }, 'Trocar senha'),
      h('button', { class: 'ligacao', type: 'button', onclick: sair }, 'Sair'),
      h('button', { class: 'ligacao', type: 'button', onclick: () => d.close() }, 'Fechar'),
      h('button', { class: 'jogar', type: 'button', onclick: salvar }, 'Salvar')))
}

contaIniciar()
