'use strict'
// The sign-in window. With a saved session: the mark turns, "Iniciando a sessão…", who it is, then the library opens.
// Without one: sign in or create the account (an account is needed to use QG).
const chamar = (c, a) => window.__TAURI__.core.invoke(c, a)
const $ = id => document.getElementById(id)
const SB_URL = 'https://oebishmgbacxunbelqnx.supabase.co'
const SB_CHAVE = 'sb_publishable_XALYM0CxK0UkAu1lKTyibA_hhHMRrU9'
// Same storage key as the library window (conta.js): the session carries over.
const sb = window.supabase?.createClient(SB_URL, SB_CHAVE, { auth: { persistSession: true, autoRefreshToken: true, storageKey: 'qg-conta', detectSessionInUrl: false } })
const NOME_OK = /^[A-Za-z0-9_.-]{3,24}$/
const espera = ms => new Promise(r => setTimeout(r, ms))

$('fechar').onclick = () => window.__TAURI__.window.getCurrentWindow().close()

function erroConta(e) {
  const m = String(e?.message ?? e ?? '')
  if (/Invalid login credentials/i.test(m)) return 'E-mail ou senha errados.'
  if (/User already registered/i.test(m)) return 'Já existe uma conta com esse e-mail. Use "Entrar".'
  if (/Password should be at least|weak_password/i.test(m)) return 'A senha precisa de pelo menos 6 caracteres.'
  if (/rate limit|too many/i.test(m)) return 'Muitas tentativas. Espere alguns minutos e tente de novo.'
  if (/valid email|invalid format|is invalid/i.test(m)) return 'Esse e-mail não parece certo.'
  if (/perfis_nome_unico|duplicate key/i.test(m)) return 'Esse nome já está em uso. Escolha outro.'
  if (/Failed to fetch|NetworkError|fetch/i.test(m)) return 'Sem conexão com a internet.'
  return m || 'Algo deu errado.'
}

// Behind the glass: the library's own covers (nothing when there are none).
chamar('estado').then(e => {
  const urls = Object.entries(e.arte ?? {}).filter(([id]) => !id.startsWith('app-')).flatMap(([, a]) => [a.capa, a.banner, a.cartao, ...(a.fotos ?? [])]).filter(Boolean)
  if (!urls.length) return
  // Three slanted blades, the covers going down them.
  $('mosaico').replaceChildren(...[0, 1, 2].map(c => { const l = document.createElement('div'); l.className = 'lamina'; for (let k = 0; k < 5; k++) { const i = document.createElement('i'); i.style.backgroundImage = `url("${urls[(c * 5 + k) % urls.length]}")`; l.append(i) } return l }))
}).catch(() => {})

function mostraQuem(p) {
  const q = $('quem')
  if (!p?.nome) return q.replaceChildren()
  let av
  if (p.avatar_url) { av = document.createElement('img'); av.src = p.avatar_url; av.alt = ''; av.onerror = () => av.replaceWith(Object.assign(document.createElement('span'), { className: 'av', textContent: p.nome.slice(0, 2).toUpperCase() })) }
  else av = Object.assign(document.createElement('span'), { className: 'av', textContent: p.nome.slice(0, 2).toUpperCase() })
  q.replaceChildren(av, p.nome)
}
// The library opens; this window goes. A little pause first, so the start reads.
async function abre(p) {
  $('form').hidden = true
  $('sessao').hidden = false
  $('estado').textContent = 'Entrando'
  mostraQuem(p)
  try { localStorage.setItem('qg-ultimo-perfil', JSON.stringify({ nome: p?.nome, avatar_url: p?.avatar_url })) } catch {}
  await espera(1100)
  await chamar('entrar_pronto')
}

async function perfil(id) {
  const { data } = await sb.from('perfis').select('nome,avatar_url').eq('id', id).maybeSingle()
  return data
}

// ---- The form ----
let criando = false
function modo(criar) {
  criando = criar
  $('titulo').textContent = criar ? 'Criar conta' : 'Entrar'
  $('ir').textContent = criar ? 'Criar conta' : 'Entrar'
  $('l-nome').hidden = $('l-senha2').hidden = !criar
  $('convite').textContent = criar ? 'Já tem conta?' : 'Primeira vez?'
  $('trocar').textContent = criar ? 'Entrar' : 'Criar conta'
  $('senha').autocomplete = criar ? 'new-password' : 'current-password'
  $('erro').textContent = ''
  ;(criar ? $('nome') : $('email')).focus()
}
$('trocar').onclick = () => modo(!criando)
$('f').onsubmit = async e => {
  e.preventDefault()
  const ir = $('ir'), erro = $('erro'), email = $('email').value.trim(), senha = $('senha').value
  erro.textContent = ''
  ir.disabled = true
  try {
    if (!email || !senha) throw new Error('Preencha o e-mail e a senha.')
    if (criando) {
      const nome = $('nome').value.trim()
      if (!NOME_OK.test(nome)) throw new Error('O nome precisa de 3 a 24 letras, números, ponto, traço ou _ (sem espaço).')
      if (senha !== $('senha2').value) throw new Error('As duas senhas não são iguais.')
      const { data, error } = await sb.auth.signUp({ email, password: senha, options: { data: { nome } } })
      if (error) throw error
      if (!data.session) throw new Error('A conta foi criada, mas precisa de confirmação. Fale com quem cuida do QG.')
      return abre(await perfil(data.user.id) ?? { nome })
    }
    const { data, error } = await sb.auth.signInWithPassword({ email, password: senha })
    if (error) throw error
    return abre(await perfil(data.user.id))
  } catch (x) {
    erro.textContent = erroConta(x)
    ir.disabled = false
  }
}

// ---- The start ----
;(async () => {
  if (!sb) { $('form').hidden = false; $('erro').textContent = 'A conta online não carregou. Veja a conexão e abra o QG de novo.'; return modo(false) }
  const { data } = await sb.auth.getSession()
  if (!data.session) { $('form').hidden = false; return modo(false) }
  $('sessao').hidden = false
  let ultimo = null
  try { ultimo = JSON.parse(localStorage.getItem('qg-ultimo-perfil') || 'null') } catch {}
  mostraQuem(ultimo)
  // Offline, the saved session is enough to open the library (the account catches up when the internet is back).
  const p = await Promise.race([perfil(data.session.user.id).catch(() => null), espera(4000).then(() => null)])
  await abre(p ?? ultimo)
})()
