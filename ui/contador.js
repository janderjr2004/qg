// Asks QG for the panel every two seconds and shows it small.
const c = document.getElementById('c')
const linhas = {}
for (const [k, t] of [['gpu', 'Placa'], ['temp', 'Temp.'], ['cpu', 'CPU'], ['ram', 'RAM'], ['vram', 'Vídeo'], ['tempo', 'Jogando'], ['bat', 'Controle']]) {
  const s = document.createElement('small'), b = document.createElement('b')
  s.textContent = t
  c.append(s, b)
  linhas[k] = b
}
// The controller's line shows only while it is being played with.
const batS = linhas.bat.previousSibling
const gb = m => `${(m / 1024).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} GB`
const tempo = s => { const m = Math.floor(s / 60); return m >= 60 ? `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}` : `${m} min` }
async function vez() {
  try {
    const p = await window.__TAURI__.core.invoke('painel')
    document.getElementById('fps').textContent = p.fps != null ? Math.round(p.fps) : '–'
    linhas.gpu.textContent = p.gpu_uso != null ? `${Math.round(p.gpu_uso)}%` : '–'
    linhas.temp.textContent = p.gpu_temp != null ? `${Math.round(p.gpu_temp)} °C` : '–'
    linhas.temp.className = p.gpu_temp >= 83 ? 'quente' : ''
    linhas.cpu.textContent = `${Math.round(p.cpu)}%`
    linhas.ram.textContent = gb(p.ram)
    linhas.vram.textContent = p.vram != null ? gb(p.vram) : '–'
    linhas.tempo.textContent = p.inicio ? tempo(Date.now() / 1000 - p.inicio) : '–'
    const ct = p.controle || {}, ver = !!(ct.conectado && ct.uso)
    batS.hidden = linhas.bat.hidden = !ver
    linhas.bat.textContent = ct.bateria ? `Bateria ${ct.bateria}` : 'Sem leitura'
    linhas.bat.className = ['vazia', 'baixa'].includes(ct.bateria) ? 'quente' : ''
  } catch {}
  setTimeout(vez, 2000)
}
vez()
