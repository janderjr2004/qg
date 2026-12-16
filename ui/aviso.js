// QG's look and, for a trophy, its metal come in the address; the text after the '#'.
const q = new URLSearchParams(location.search)
document.documentElement.dataset.tema = q.get('tema') || 'padrao'
const [um, dois] = decodeURIComponent(location.hash.slice(1)).split('\n'), t = document.getElementById('t')
if (q.get('grau')) t.parentElement.dataset.grau = q.get('grau')
if (dois === undefined) t.textContent = um
else {
  // Two lines: what it is, small, over its name.
  const s = document.createElement('small')
  s.textContent = um
  t.replaceChildren(s, dois)
  t.parentElement.classList.add('dupla')
}
