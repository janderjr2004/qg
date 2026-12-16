# Ferramentas da skill "adicionar-jogo". Uso: python central.py <comando> -h
# Nunca apaga arte: a que sai vai para dados/arte/<id>/antigas.
import argparse, colorsys, datetime, json, os, re, shutil, subprocess, sys, tempfile, time, unicodedata, urllib.error, urllib.parse, urllib.request
from pathlib import Path

sys.stdout.reconfigure(encoding='utf8')
sys.stderr.reconfigure(encoding='utf8')


def _fonte():
    """The QG source folder: QG_FONTE, or the repository this skill sits in, or the current folder."""
    if os.environ.get('QG_FONTE'):
        return Path(os.environ['QG_FONTE'])
    for p in [Path(__file__).resolve(), Path.cwd()]:
        for d in [p, *p.parents]:
            c = d / 'Cargo.toml'
            if c.is_file() and 'name = "central"' in c.read_text(encoding='utf8', errors='replace'):
                return d
    return None


def _exe():
    """The QG the person uses: QG_EXE, or where the installer and the portable copy put it."""
    if os.environ.get('QG_EXE'):
        return Path(os.environ['QG_EXE'])
    casa, local = Path(os.environ.get('USERPROFILE', '~')).expanduser(), Path(os.environ.get('LOCALAPPDATA', '~')).expanduser()
    for p in [local / 'QG' / 'QG.exe', local / 'QG' / 'central.exe', local / 'Programs' / 'QG' / 'QG.exe', casa / 'Central' / 'Central.exe', casa / 'QG' / 'QG.exe']:
        if p.is_file():
            return p
    return casa / 'Central' / 'Central.exe'


FONTE = _fonte()
EXE = _exe()
DADOS = Path(os.environ['QG_DADOS']) if os.environ.get('QG_DADOS') else EXE.parent / 'dados'
SEM_JANELA = 0x08000000


def fim(msg):
    sys.exit('ERRO: ' + msg)


def roda(*cmd, **k):
    return subprocess.run([str(c) for c in cmd], capture_output=True, text=True, encoding='utf8', errors='replace', creationflags=SEM_JANELA, **k)


def abertos():
    return roda('tasklist', '/fo', 'csv', '/nh').stdout.lower()


def jogos():
    r = roda(EXE, '--listar', timeout=90)
    try:
        return json.loads(r.stdout)
    except ValueError:
        fim('a Central não listou os jogos. Ela precisa ser a versão com --listar (ver SKILL.md).')


def pasta(id):
    if not re.fullmatch(r'[A-Za-z0-9_-][A-Za-z0-9._-]*', id):
        fim(f'id inválido: {id}')
    if not any(g['id'] == id for g in jogos()):
        fim(f'a Central não conhece "{id}". Veja "lista"; se o jogo não é de loja, use "registrar" antes.')
    p = DADOS / 'arte' / id
    p.mkdir(parents=True, exist_ok=True)
    return p


def guarda(f):
    """O arquivo que vai sair de cena, para a pasta antigas."""
    d = f.parent / 'antigas'
    d.mkdir(exist_ok=True)
    f.rename(d / f'{f.stem}-{datetime.datetime.now():%Y%m%d-%H%M%S-%f}{f.suffix}')


def troca(dest, radical, novo):
    """Põe `novo` no lugar do arquivo que tem esse nome, com qualquer extensão."""
    for f in [f for f in dest.iterdir() if f.is_file() and f.stem == radical]:
        guarda(f)
    final = dest / (radical + Path(novo).suffix.lower())
    shutil.copyfile(novo, str(final) + '.tmp')
    os.replace(str(final) + '.tmp', final)
    return final


def arte_de(id):
    d = DADOS / 'arte' / id
    fs = sorted(f for f in d.iterdir() if f.is_file()) if d.is_dir() else []
    um = lambda r, es: next((f.name for f in fs if f.stem == r and f.suffix in es), None)
    img, som = ('.jpg', '.jpeg', '.png', '.webp'), ('.mp3', '.ogg', '.m4a', '.flac', '.wav', '.opus')
    return {'banner': um('banner', img), 'logo': um('logo', img), 'cor': um('cor', ('.txt',)), 'video': um('video', ('.mp4', '.webm')),
            'musica': um('musica', som), 'fotos': sum(f.name.startswith('foto') and f.suffix in img for f in fs)}


def lista(a):
    for g in jogos():
        x = arte_de(g['id'])
        falta = [k for k, v in x.items() if not v]
        print(f"{g['id']} | {g['name']} | {g['origem'] or 'adicionado à mão'}{' | escondido' if g['oculto'] else ''} | falta: {', '.join(falta) or 'nada'}")


def registrar(a):
    if not Path(a.exe).is_file():
        fim(f'não existe: {a.exe}')
    if '"central.exe"' in abertos():
        fim('a Central está aberta. Peça ao usuário para fechar (☰ › Sair da Central) e rode de novo. Não feche por ele.')
    arq = DADOS / 'biblioteca.json'
    b = json.loads(arq.read_text('utf-8-sig'))
    if a.build and a.build not in [x['id'] for x in b['builds']]:
        fim(f"versão desconhecida. Existem: {', '.join(x['id'] for x in b['builds'])}")
    exe = str(Path(a.exe)).replace('/', '\\')
    for g in jogos():
        if g['exe'].lower() == exe.lower() or g['name'].lower() == a.nome.lower():
            fim(f"esse jogo já está na Central: {g['id']} ({g['name']})")
    base = re.sub(r'[^a-z0-9]+', '-', unicodedata.normalize('NFKD', a.nome).encode('ascii', 'ignore').decode().lower()).strip('-') or 'jogo'
    id, n = base, 2
    while any(g['id'] == id for g in b['games']):
        id, n = f'{base}-{n}', n + 1
    copia = DADOS.parent / 'backup' / f'biblioteca-{datetime.datetime.now():%Y%m%d-%H%M%S}.json'
    copia.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(arq, copia)
    b['games'].append({'id': id, 'name': a.nome, 'exe': exe, 'build': a.build})
    tmp = arq.with_suffix('.json.tmp')
    tmp.write_text(json.dumps(b, ensure_ascii=False, indent=2), 'utf8')
    os.replace(tmp, arq)
    print(f'registrado: {id}\ncópia da biblioteca anterior: {copia}')


def pede(url, metodo='GET'):
    return urllib.request.urlopen(urllib.request.Request(url, method=metodo, headers={'User-Agent': 'Mozilla/5.0'}), timeout=20)


def steam(a):
    """Só consulta: mostra o que a Steam tem e o tamanho, sem baixar imagem nenhuma."""
    if not a.busca.isdigit():
        r = json.load(pede('https://store.steampowered.com/api/storesearch/?' + urllib.parse.urlencode({'term': a.busca, 'l': 'brazilian', 'cc': 'br'})))
        for x in r['items'][:8]:
            print(x['id'], '|', x['name'])
        print('Rode de novo com o número do jogo certo.')
        return
    print('Imagens (o banner bom é o hero_2x; o hero comum fica borrado em tela cheia):')
    for n in ('library_hero_2x.jpg', 'library_hero.jpg', 'logo_2x.png', 'logo.png'):
        u = f'https://cdn.cloudflare.steamstatic.com/steam/apps/{a.busca}/{n}'
        try:
            print(f"  {int(pede(u, 'HEAD').headers.get('Content-Length') or 0) / 1e6:.1f} MB  {u}")
        except urllib.error.URLError:
            print(f'  não tem  {n}')
    d = json.load(pede(f'https://store.steampowered.com/api/appdetails?appids={a.busca}&l=brazilian&cc=br'))[a.busca]
    if not d.get('success'):
        fim('a Steam não tem página desse jogo.')
    d = d['data']
    print('Jogo:', d['name'], '\nFotos (cerca de 0,5 MB cada):')
    for s in d.get('screenshots', [])[:10]:
        print('  ', s['path_full'].split('?')[0])
    print('Trailers:')
    for m in d.get('movies', [])[:5]:
        print('  ', m['name'], '|', m.get('hls_h264') or m.get('dash_h264') or m.get('mp4', {}).get('max'))


def baixar(a):
    if not re.match(r'https://', a.url):
        fim('só https.')
    f = Path(a.para)
    f.parent.mkdir(parents=True, exist_ok=True)
    if '.m3u8' in a.url or '.mpd' in a.url:
        r = roda('ffmpeg', '-loglevel', 'error', '-y', '-i', a.url, '-c', 'copy', '-t', '400', f)
        if r.returncode:
            fim(r.stderr[-400:])
    else:
        with pede(a.url) as r, open(f, 'wb') as s:
            shutil.copyfileobj(r, s)
    print(f'{f.stat().st_size / 1e6:.1f} MB', f)


# ---- Imagens ----

def rgb(h):
    if not re.fullmatch(r'#[0-9a-fA-F]{6}', h):
        fim(f'cor inválida: {h}')
    return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))


def contraste(a, b):
    def l(c):
        v = [x / 255 / 12.92 if x / 255 <= .03928 else ((x / 255 + .055) / 1.055) ** 2.4 for x in c]
        return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]
    x, y = sorted((l(a), l(b)), reverse=True)
    return (x + .05) / (y + .05)


def arte(a):
    from PIL import Image
    dest = pasta(a.id)
    tmp = Path(tempfile.mkdtemp(prefix='central-arte-'))
    if a.banner:
        im = Image.open(a.banner).convert('RGB')
        W, H = 2560, 1440
        k = max(W / im.width, H / im.height)
        if k > 1.35 and not a.aceitar_borrado:
            fim(f'o banner tem {im.width}x{im.height} e seria ampliado {k:.1f}x: ficaria borrado. Ache uma imagem maior (ideal 2560x1440 ou mais).')
        fx, fy = a.foco
        w, h = W / k, H / k
        x, y = (im.width - w) * fx, (im.height - h) * fy
        im.resize((W, H), Image.LANCZOS, box=(x, y, x + w, y + h)).save(tmp / 'banner.jpg', quality=93)
        print('banner:', troca(dest, 'banner', tmp / 'banner.jpg'), f'(ampliado {k:.2f}x)' if k > 1 else '')
    if a.logo:
        im = Image.open(a.logo).convert('RGBA')
        al = im.getchannel('A')
        if al.getextrema()[0] > 10:
            fim('o logo não tem fundo transparente: apareceria uma caixa em volta. Use um PNG transparente.')
        im = im.crop(al.point(lambda v: 255 if v > 12 else 0).getbbox())
        if im.width < 500 and im.height < 250:
            print(f'AVISO: logo pequeno ({im.width}x{im.height}), pode ficar borrado.')
        im.save(tmp / 'logo.png')
        print('logo:', troca(dest, 'logo', tmp / 'logo.png'), im.size)
    if a.fotos:
        n = 1 + max([int(m[1]) for f in dest.iterdir() if (m := re.fullmatch(r'foto-(\d+)', f.stem))], default=0)
        for i, f in enumerate(a.fotos, n):
            im = Image.open(f).convert('RGB')
            if im.width < 1600:
                print(f'PULADA (pequena, {im.width}x{im.height}): {f}')
                continue
            im.thumbnail((2560, 1440), Image.LANCZOS)
            im.save(dest / f'foto-{i}.jpg', quality=92)
            print('foto:', dest / f'foto-{i}.jpg')
    if a.cor:
        destaque, texto, fundo = map(rgb, a.cor)
        if contraste(destaque, texto) < 3:
            fim(f'o texto não se lê sobre o destaque (contraste {contraste(destaque, texto):.1f}; precisa de 3).')
        if contraste(fundo, (255, 255, 255)) < 9:
            fim('o fundo precisa ser bem mais escuro: o menu é branco.')
        (tmp / 'cor.txt').write_text(' '.join(a.cor))
        print('cor:', troca(dest, 'cor', tmp / 'cor.txt'))
    shutil.rmtree(tmp, ignore_errors=True)


def cores(a):
    from PIL import Image
    im = Image.open(a.imagem).convert('RGBA')
    im.thumbnail((300, 300))
    px = [p[:3] for p in im.get_flattened_data() if p[3] > 200]
    tons = {}
    for p in px:
        h, s, v = colorsys.rgb_to_hsv(*[c / 255 for c in p])
        if s > .35 and v > .3:
            t = tons.setdefault(int(h * 18), [0, []])
            t[0] += s * v
            t[1].append((s * v, h, s, v))
    hexa = lambda c: '#%02x%02x%02x' % tuple(round(x * 255) for x in c)
    for peso, l in sorted(tons.values(), key=lambda t: t[0], reverse=True)[:4]:
        l.sort()
        _, h, s, v = l[int(len(l) * .9)]
        d = hexa(colorsys.hsv_to_rgb(h, min(1, s), max(.85, v)))
        escuro = hexa(colorsys.hsv_to_rgb(h, .85, .16))
        texto = max((escuro, '#ffffff'), key=lambda t: contraste(rgb(d), rgb(t)))
        print(f'{d} {texto} {hexa(colorsys.hsv_to_rgb(h, .72, .15))}   ({100 * peso / sum(t[0] for t in tons.values()):.0f}% do colorido)')
    if not tons:
        print('A imagem quase não tem cor. Escolha à mão, pelo logo do jogo.')


# ---- Vídeo e música ----

def dura(f):
    return float(roda('ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f).stdout.strip() or 0)


def folha(a):
    """Um quadro a cada `passo` segundos, com o tempo escrito, para escolher os trechos."""
    from PIL import Image, ImageDraw, ImageFont
    d = Path(tempfile.mkdtemp(prefix='central-folha-'))
    ini, ate = a.de, min(a.ate or 1e9, dura(a.video))
    r = roda('ffmpeg', '-loglevel', 'error', '-ss', ini, '-t', ate - ini, '-i', a.video, '-vf', f'fps=1/{a.passo},scale=320:-2', d / '%04d.png')
    fs = sorted(d.glob('*.png'))
    if not fs:
        fim('não consegui ler o vídeo. ' + r.stderr[-300:])
    if len(fs) > 120:
        fim(f'{len(fs)} quadros é demais: aumente --passo ou use --de/--ate.')
    ims = [Image.open(f).convert('RGB') for f in fs]
    w, h = ims[0].size
    out = Image.new('RGB', (w * 6, h * -(-len(ims) // 6)))
    fonte = ImageFont.truetype('C:/Windows/Fonts/arialbd.ttf', 26)
    for i, im in enumerate(ims):
        ImageDraw.Draw(im).text((6, 4), f'{ini + (i + .5) * a.passo:.1f}s', font=fonte, fill='yellow', stroke_width=3, stroke_fill='black')
        out.paste(im, (i % 6 * w, i // 6 * h))
    out.save(a.saida)
    shutil.rmtree(d, ignore_errors=True)
    t = roda('ffmpeg', '-hide_banner', '-ss', ini, '-t', ate - ini, '-i', a.video, '-vf', "select='gt(scene,0.2)',showinfo", '-f', 'null', '-').stderr
    print('folha:', a.saida, f'(duração {dura(a.video):.1f}s; o tempo escrito pode errar em meio passo)')
    print('cortes de cena:', ' '.join(f'{ini + float(x):.2f}' for x in re.findall(r'pts_time:([\d.]+)', t)))


def video(a):
    dest = pasta(a.id)
    total = dura(a.arquivo)
    tr = []
    for p in (a.trechos or f'0-{total}').split(','):
        m = re.fullmatch(r'([\d.]+)-([\d.]+)', p.strip())
        if not m or not float(m[1]) < float(m[2]) <= total + .5:
            fim(f'trecho inválido: {p} (o vídeo tem {total:.1f}s). Formato: 2.7-15.1,18.4-22.4')
        tr.append((float(m[1]), float(m[2])))
    soma = sum(y - x for x, y in tr)
    if soma > 180:
        fim(f'{soma:.0f}s é longo para um fundo. Escolha até 180s.')
    # As barras pretas: medidas no meio de cada trecho, e fica a maior imagem vista.
    caixas = []
    for x, y in tr:
        o = roda('ffmpeg', '-hide_banner', '-ss', x, '-t', min(20, y - x), '-i', a.arquivo, '-map', '0:v:0', '-vf', 'cropdetect=30:2:0', '-f', 'null', '-').stderr
        caixas += [tuple(map(int, c)) for c in re.findall(r'crop=(\d+):(\d+):(\d+):(\d+)', o)[-1:]]
    caixas = [c for c in caixas if c[0] > 100 and c[1] > 100]
    corta = ''
    if caixas:
        x0, y0 = min(c[2] for c in caixas), min(c[3] for c in caixas)
        x1, y1 = max(c[2] + c[0] for c in caixas), max(c[3] + c[1] for c in caixas)
        corta = f'crop={x1 - x0}:{y1 - y0}:{x0}:{y0},'
    vf = corta + "crop='min(iw,ih*16/9)':'min(ih,iw*9/16)',scale='min(2560,iw)':-2:flags=lanczos,fps=30,format=yuv420p"
    partes = ''.join(f'[0:v:0]trim={x}:{y},setpts=PTS-STARTPTS[p{i}];' for i, (x, y) in enumerate(tr))
    filtro = partes + ''.join(f'[p{i}]' for i in range(len(tr))) + f'concat=n={len(tr)}:v=1:a=0,{vf}[v]'
    out = Path(tempfile.mkdtemp(prefix='central-video-')) / 'video.mp4'
    r = roda('ffmpeg', '-loglevel', 'error', '-y', '-i', a.arquivo, '-filter_complex', filtro, '-map', '[v]', '-an', '-c:v', 'libx264', '-preset', 'medium', '-crf', '22', '-maxrate', '10M', '-bufsize', '20M', '-movflags', '+faststart', out)
    if r.returncode or not out.is_file():
        fim('a conversão falhou. ' + r.stderr[-400:])
    final = troca(dest, 'video', out)
    shutil.rmtree(out.parent, ignore_errors=True)
    print(f'vídeo: {final} ({final.stat().st_size / 1e6:.0f} MB, {dura(final):.0f}s)' + (f' barras cortadas: {corta}' if corta else ''))


def musica(a):
    dest = pasta(a.id)
    if not dura(a.arquivo):
        fim('isso não é um arquivo de som.')
    out = Path(tempfile.mkdtemp(prefix='central-musica-')) / 'musica.mp3'
    # Mesmo volume para todos os jogos.
    r = roda('ffmpeg', '-loglevel', 'error', '-y', '-i', a.arquivo, '-map', '0:a:0', '-map_metadata', '-1', '-af', 'loudnorm=I=-18:TP=-2', '-ar', '44100', '-b:a', '192k', out)
    if r.returncode:
        fim(r.stderr[-400:])
    print('música:', troca(dest, 'musica', out))
    shutil.rmtree(out.parent, ignore_errors=True)


# ---- Conferir ----

def previa(a):
    ab = abertos()
    if any(f'"{x}' in ab for x in ('larp', 'vodka', 'darner', 'game_scarlett')):
        fim('tem um jogo aberto. A prévia abre em tela cheia por uns 20 segundos: espere o jogo fechar.')
    if not FONTE:
        fim('não achei o código do QG: rode dentro do repositório ou defina QG_FONTE.')
    t = FONTE / 'teste'
    if not (t / 'Central.exe').is_file():
        fim('falta a cópia de teste (ver SKILL.md, "Se a Central mudar").')
    pasta(a.id)
    d = t / 'dados'
    d.mkdir(exist_ok=True)
    for f in DADOS.glob('*.json'):
        shutil.copy2(f, d / f.name)
    if (d / 'arte').exists():
        shutil.rmtree(d / 'arte')
    shutil.copytree(DADOS / 'arte', d / 'arte', ignore=shutil.ignore_patterns('antigas', 'video.*') if a.sem_video else shutil.ignore_patterns('antigas'))
    amb = dict(os.environ, WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS='--remote-debugging-port=9334 --mute-audio')
    p = subprocess.Popen([str(t / 'Central.exe'), '--console'], cwd=t, env=amb)
    try:
        r = roda('node', Path(__file__).with_name('previa.mjs'), a.id, t.as_posix(), timeout=120)
        print(r.stdout, r.stderr)
    finally:
        # Só a cópia que abrimos aqui; nunca a Central do usuário.
        try:
            p.wait(4)
        except subprocess.TimeoutExpired:
            p.terminate()
    x = arte_de(a.id)
    print('tem:', ', '.join(k for k, v in x.items() if v) or 'nada', '| falta:', ', '.join(k for k, v in x.items() if not v) or 'nada')
    sys.exit(r.returncode)


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    sub = ap.add_subparsers(required=True)


    def cmd(f, *args):
        s = sub.add_parser(f.__name__)
        for n, k in args:
            s.add_argument(n, **k)
        s.set_defaults(f=f)


    ID = ('--id', dict(required=True))
    cmd(lista)
    cmd(registrar, ('--nome', dict(required=True)), ('--exe', dict(required=True)), ('--build', dict(default='')))
    cmd(steam, ('busca', {}))
    cmd(baixar, ('url', {}), ('para', {}))
    cmd(cores, ('imagem', {}))
    cmd(arte, ID, ('--banner', {}), ('--foco', dict(nargs=2, type=float, default=(.5, .3))), ('--aceitar-borrado', dict(action='store_true')), ('--logo', {}), ('--fotos', dict(nargs='*')), ('--cor', dict(nargs=3)))
    cmd(folha, ('video', {}), ('saida', {}), ('--passo', dict(type=float, default=2)), ('--de', dict(type=float, default=0)), ('--ate', dict(type=float)))
    cmd(video, ID, ('--arquivo', dict(required=True)), ('--trechos', {}))
    cmd(musica, ID, ('--arquivo', dict(required=True)))
    cmd(previa, ID, ('--sem-video', dict(action='store_true')))
    a = ap.parse_args()
    a.f(a)
