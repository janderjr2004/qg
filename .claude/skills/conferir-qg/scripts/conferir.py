"""Confere o visual do QG na cópia de teste: passa por todas as telas nos temas pedidos, fotografa e mede.

Uso: python -I conferir.py [--temas padrao,ps5,xbox] [--sem-video]
Saída: <repositório>\\teste\\conferencia\\<data>\\ com as fotos, medidas.json e relatorio.md por tema,
e uma folha com todas as telas de cada tema.
Nunca toca na Central do usuário nem abre jogo: só a cópia de teste, que tem seus próprios dados.
"""
import argparse
import datetime
import json
import os
import shutil
import subprocess
import sys
import time
from pathlib import Path

AQUI_ = Path(__file__).resolve().parent
sys.path.insert(0, str(AQUI_.parent.parent / "adicionar-jogo" / "scripts"))
try:
    # Same places as the other skill: the repository it sits in, and the QG the person uses.
    from central import FONTE as _F, DADOS as _D
except Exception:
    _F, _D = None, None
FONTE = Path(os.environ["QG_FONTE"]) if os.environ.get("QG_FONTE") else (_F or Path.cwd())
TESTE = FONTE / "teste"
DADOS = Path(os.environ["QG_DADOS"]) if os.environ.get("QG_DADOS") else (_D or Path(os.environ["USERPROFILE"]) / "Central" / "dados")
AQUI = Path(__file__).resolve().parent
JOGOS = ("larp.exe", "vodka.exe", "clancy.exe", "darner.exe", "game_scarlett")


def fim(msg):
    print("PAROU:", msg)
    sys.exit(2)


def abertos():
    return subprocess.run(["tasklist", "/fo", "csv", "/nh"], capture_output=True, text=True, errors="replace").stdout.lower()


def prepara(sem_video):
    if any(j in abertos() for j in JOGOS):
        fim("tem um jogo aberto. A conferência abre a cópia em tela cheia: espere o jogo fechar.")
    exe = TESTE / "Central.exe"
    if not exe.is_file():
        fim(f"falta a cópia de teste ({TESTE / 'Central.exe'}). Compile com TAURI_CONFIG='{{\"identifier\":\"teste.central.copia\"}}'.")
    ui = max(p.stat().st_mtime for p in (FONTE / "ui").iterdir() if p.is_file())
    src = max(p.stat().st_mtime for p in (FONTE / "src").glob("*.rs"))
    if max(ui, src) > exe.stat().st_mtime:
        print("AVISO: há mudanças na tela ou no Rust mais novas que a cópia de teste. Compile de novo para conferir o que está no código.")
    d = TESTE / "dados"
    d.mkdir(exist_ok=True)
    for f in DADOS.glob("*.json"):
        shutil.copy2(f, d / f.name)
    for sub in ("arte", "conquistas"):
        if (d / sub).exists():
            shutil.rmtree(d / sub)
        if (DADOS / sub).exists():
            ign = shutil.ignore_patterns("antigas", "video.*") if sub == "arte" and sem_video else shutil.ignore_patterns("antigas")
            shutil.copytree(DADOS / sub, d / sub, ignore=ign)
    return exe


def folha(pasta, saida):
    from PIL import Image, ImageDraw
    fotos = sorted(p for p in pasta.glob("*.jpg") if not p.stem.startswith("marcado-"))
    if not fotos:
        return
    W, H, cols = 640, 360, 4
    linhas = (len(fotos) + cols - 1) // cols
    f = Image.new("RGB", (W * cols, (H + 26) * linhas), (24, 24, 28))
    dr = ImageDraw.Draw(f)
    for k, p in enumerate(fotos):
        im = Image.open(p).convert("RGB")
        im.thumbnail((W, H))
        x, y = (k % cols) * W, (k // cols) * (H + 26)
        f.paste(im, (x, y + 26))
        dr.text((x + 8, y + 6), p.stem, fill=(230, 230, 230))
    f.save(saida, quality=85)


def relatorio(tema, pasta):
    sys.path.insert(0, str(AQUI))
    from analisar import analisa
    return analisa(pasta, tema)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--temas", default="padrao,ps5,xbox")
    ap.add_argument("--sem-video", action="store_true", help="tira o vídeo de fundo (as fotos saem sem movimento)")
    a = ap.parse_args()
    exe = prepara(a.sem_video)
    raiz = TESTE / "conferencia" / datetime.datetime.now().strftime("%Y%m%d-%H%M%S")
    resumo = {}
    for tema in a.temas.split(","):
        pasta = raiz / tema
        pasta.mkdir(parents=True)
        # Always on the second monitor: the player keeps the main one.
        amb = dict(os.environ, QG_MONITOR="2", QG_SEM_CONTA="1", WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS="--remote-debugging-port=9334 --mute-audio")
        p = subprocess.Popen([str(exe)], cwd=TESTE, env=amb)
        try:
            r = subprocess.run(["node", str(AQUI / "capturar.mjs"), str(pasta), tema, str(AQUI.parent / "referencias.json")], capture_output=True, text=True, timeout=600)
            if r.returncode:
                print(r.stdout, r.stderr)
        finally:
            # Só a cópia que abrimos aqui; nunca a Central do usuário.
            try:
                p.wait(5)
            except subprocess.TimeoutExpired:
                p.terminate()
        time.sleep(1)
        if (pasta / "medidas.json").is_file():
            resumo[tema] = relatorio(tema, pasta)
            folha(pasta, raiz / f"folha-{tema}.jpg")
    print("PASTA:", raiz)
    for tema, r in resumo.items():
        print(f"{tema}: " + (", ".join(f"{k} {v}" for k, v in r.items()) or "nada fora do lugar"))


if __name__ == "__main__":
    main()
