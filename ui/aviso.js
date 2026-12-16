// QG's look and, for a trophy, its metal come in the address; the text after the '#'.
const q = new URLSearchParams(location.search)
document.documentElement.dataset.tema = q.get('tema') || 'padrao'
const [um, dois] = decodeURIComponent(location.hash.slice(1)).split('\n'), t = document.getElementById('t')
if (q.get('grau')) t.parentElement.dataset.grau = q.get('grau')
// Friends and messages get their own drawing in the place of the trophy.
const DESENHO = { amigo: 'M9 12a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9ZM1.5 21c0-4.2 3.4-7 7.5-7s7.5 2.8 7.5 7ZM16.6 11.6a3.6 3.6 0 1 0 0-7.2 6.2 6.2 0 0 1 0 7.2ZM18 14.3c2.7.7 4.5 3 4.5 6.7h-4.2c0-2.7-.9-5-2.6-6.6.8-.1 1.5-.1 2.3-.1Z', mensagem: 'M3 4h18v12H8l-5 4Z' }
if (DESENHO[q.get('ic')]) document.querySelector('.taca path').setAttribute('d', DESENHO[q.get('ic')])
if (dois === undefined) t.textContent = um
else {
  // Two lines: what it is, small, over its name.
  const s = document.createElement('small')
  s.textContent = um
  t.replaceChildren(s, dois)
  t.parentElement.classList.add('dupla')
}
