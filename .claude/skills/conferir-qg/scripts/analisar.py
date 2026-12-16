"""Reads what capturar.mjs measured in one theme and adds what needs the screenshot or the whole theme:

- contrast of every piece of text, read from the screenshot's own pixels (so text over photos and
  videos counts what is really behind it), against WCAG 2.2: 4.5:1 for text, 3:1 for large text
  (24 px, or 18.66 px bold) — under 3:1 is "alto", under 4.5:1 "medio";
- colours, font sizes and corner radii that are near-twins across the theme (a token that drifted:
  two greys that should be one);
then writes relatorio.md, sorted by how much each thing matters, and marks the screens with boxes.

Uso: python -I analisar.py <pasta do tema> <tema>
"""
import json
import re
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

GRAUS = ["bloqueio", "alto", "medio", "detalhe"]
NOME_GRAU = {"bloqueio": "Bloqueio (quebra a tela)", "alto": "Alto (salta aos olhos)", "medio": "Médio (quem repara, vê)", "detalhe": "Detalhe"}


def rgba(s):
    n = [float(x) for x in re.findall(r"[\d.]+", s or "")]
    if len(n) < 3:
        return None
    return (n[0], n[1], n[2], n[3] if len(n) > 3 else 1.0)


def lum(c):
    c = np.asarray(c, dtype=float) / 255
    c = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    return c[..., 0] * 0.2126 + c[..., 1] * 0.7152 + c[..., 2] * 0.0722


def razao(a, b):
    la, lb = max(a, b), min(a, b)
    return (la + 0.05) / (lb + 0.05)


def lab(c):
    """sRGB 0..255 to CIELAB, for how far apart two colours look."""
    c = np.asarray(c, dtype=float) / 255
    c = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    x = (c[0] * 0.4124 + c[1] * 0.3576 + c[2] * 0.1805) / 0.95047
    y = c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722
    z = (c[0] * 0.0193 + c[1] * 0.1192 + c[2] * 0.9505) / 1.08883
    f = lambda t: t ** (1 / 3) if t > 0.008856 else 7.787 * t + 16 / 116
    return np.array([116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))])


def contraste(tela, foto):
    """Each piece of text: the colour of its letters and of what is right behind them, both from the picture."""
    im = np.asarray(Image.open(foto).convert("RGB"), dtype=float)
    dpr = tela.get("dpr", 1)
    out = []
    for t in tela.get("textos", []):
        cor = rgba(t["cor"])
        if not cor or t["opac"] < 0.3 or t.get("coberto"):
            continue  # see-through on purpose (dimmed, disabled): not read as text
        x, y, w, h = [v * dpr for v in t["caixa"]]
        x0, y0, x1, y1 = int(max(0, x - 1)), int(max(0, y - 1)), int(min(im.shape[1], x + w + 1)), int(min(im.shape[0], y + h + 1))
        if x1 - x0 < 3 or y1 - y0 < 3:
            continue
        px = im[y0:y1, x0:x1].reshape(-1, 3)
        alvo = np.array(cor[:3])
        d = np.linalg.norm(px - alvo, axis=1)
        ordem = np.argsort(d)
        n = len(px)
        # The letters: the pixels nearest the text's colour. Behind them: the far half.
        # Thin signs ("–", "+", "⋯") have few pixels: the nearest 2% only.
        letra = np.median(px[ordem[: max(3, n // 50)]], axis=0)
        dl = np.linalg.norm(px - letra, axis=1)
        fundo_px = px[np.argsort(dl)[n // 2:]]
        if d[ordem[0]] > 60:
            # The letters never reach their colour in the picture (too thin, or blended): take the colour as drawn.
            a = cor[3] * t["opac"]
            letra = alvo * a + np.median(fundo_px, axis=0) * (1 - a)
        lf = lum(fundo_px)
        ll = float(lum(letra))
        # The worst of what is behind: the part of the background closest in light to the letters.
        pior = float(np.percentile(lf, 90 if ll < np.median(lf) else 10))
        med = float(np.median(lf))
        r_med, r_pior = razao(ll, med), razao(ll, pior)
        grande = t["px"] >= 24 or (t["px"] >= 18.66 and t["peso"] >= 700)
        minimo = 3.0 if grande else 4.5
        if r_med < minimo or r_pior < minimo * 0.75:
            grau = "alto" if r_med < 3 else "medio"
            out.append({"tipo": "contraste baixo", "grau": grau, "el": t["el"], "texto": t["texto"], "razao": round(r_med, 2), "pior_trecho": round(r_pior, 2), "minimo": minimo, "_caixa": t["caixa"]})
    return out


def gemeos(telas, chave, perto, nome, limite=12):
    """Values used across the theme that sit so close they were meant to be one."""
    soma = {}
    for t in telas:
        for k, v in (t.get("estilo") or {}).get(chave, {}).items():
            s = soma.setdefault(k, {"n": 0, "ex": v["ex"], "telas": set()})
            s["n"] += v["n"]
            s["telas"].add(t["tela"])
    # Rare values say little: only those used at least 4 times.
    soma = {k: v for k, v in soma.items() if v["n"] >= 4}
    ks = sorted(soma)
    out = []
    for i, a in enumerate(ks):
        for b in ks[i + 1:]:
            p = perto(a, b)
            if p:
                out.append({"tipo": nome, "grau": "detalhe", "valores": [a, b], "uso": [soma[a]["n"], soma[b]["n"]], "exemplos": [soma[a]["ex"], soma[b]["ex"]], "diferenca": p})
    return sorted(out, key=lambda x: -min(x["uso"]))[:limite]


def cores_perto(a, b):
    ca, cb = rgba(a), rgba(b)
    if not ca or not cb or abs(ca[3] - cb[3]) > 0.06:
        return None
    de = float(np.linalg.norm(lab(ca[:3]) - lab(cb[:3])))
    return round(de, 1) if 0.3 < de < 4.5 else None


def px_perto(a, b):
    x, y = float(a.rstrip("px")), float(b.rstrip("px"))
    if x == y or min(x, y) <= 0:
        return None
    r = max(x, y) / min(x, y)
    return f"{round((r - 1) * 100)}%" if r < 1.06 and abs(x - y) >= 0.5 else None


def marca(foto, saida, achados, dpr):
    caixas = [a for a in achados if a.get("_caixa")]
    if not caixas:
        return
    im = Image.open(foto).convert("RGB")
    dr = ImageDraw.Draw(im)
    for a in caixas:
        x, y, w, h = [v * dpr for v in a["_caixa"]]
        dr.rectangle([x - 3, y - 3, x + w + 3, y + h + 3], outline=(255, 40, 160), width=3)
        dr.text((x, y + h + 5), f"{a['razao']}:1", fill=(255, 40, 160))
    im.save(saida, quality=88)


def analisa(pasta, tema):
    pasta = Path(pasta)
    telas = json.loads((pasta / "medidas.json").read_text(encoding="utf-8"))
    for t in telas:
        foto = pasta / f"{t['tela']}.jpg"
        if foto.is_file() and t.get("textos"):
            c = contraste(t, foto)
            t["achados"] += c
            marca(foto, pasta / f"marcado-{t['tela']}.jpg", c, t.get("dpr", 1))
    tema_todo = gemeos(telas, "cores", cores_perto, "cores quase iguais") + gemeos(telas, "fontes", px_perto, "tamanhos de letra quase iguais") + gemeos(telas, "raios", px_perto, "cantos quase iguais")

    # One line per distinct thing, with the screens it shows in.
    grupos = {}
    for t in telas:
        for a in t["achados"]:
            chave = json.dumps({k: v for k, v in a.items() if not k.startswith("_") and k not in ("grau", "razao", "pior_trecho")}, ensure_ascii=False, sort_keys=True)
            g = grupos.setdefault(chave, {"a": a, "telas": []})
            g["telas"].append(t["tela"])
    por = {g: {} for g in GRAUS}
    for g in grupos.values():
        por[g["a"].get("grau", "medio")].setdefault(g["a"]["tipo"], []).append(g)
    for a in tema_todo:
        por["detalhe"].setdefault(a["tipo"], []).append({"a": a, "telas": ["tema todo"]})

    # What differs on purpose (referencias.json, "de_proposito"): kept out of the count, listed with its reason.
    ref = json.loads((Path(__file__).resolve().parent.parent / "referencias.json").read_text(encoding="utf-8")).get(tema, {})
    regras = ref.get("de_proposito", [])
    proposito = []
    for g in GRAUS:
        for tipo in list(por[g]):
            fica = []
            for it in por[g][tipo]:
                el = str(it["a"].get("el", ""))
                r = next((r for r in regras if r["tipo"] == tipo and r.get("el", "") in el), None)
                (proposito.append((tipo, el, r["motivo"])) if r else fica.append(it))
            if fica:
                por[g][tipo] = fica
            else:
                del por[g][tipo]
    total = {g: sum(len(v) for v in por[g].values()) for g in GRAUS}
    ls = [f"# Conferência do tema {tema}", "", f"{len(telas)} telas medidas. " + ", ".join(f"{NOME_GRAU[g].split(' (')[0].lower()}: {total[g]}" for g in GRAUS), ""]
    if not any(total.values()):
        ls.append("Nada fora do lugar.")
    for g in GRAUS:
        if not por[g]:
            continue
        ls += [f"## {NOME_GRAU[g]}", ""]
        for tipo, itens in sorted(por[g].items(), key=lambda x: -len(x[1])):
            ls += [f"### {tipo} ({len(itens)})", ""]
            for it in itens[:40]:
                a = {k: v for k, v in it["a"].items() if k not in ("tipo", "grau") and not k.startswith("_")}
                ts = sorted(set(it["telas"]))
                ls.append(f"- {json.dumps(a, ensure_ascii=False)}  — em {', '.join(ts[:5])}{' …' if len(ts) > 5 else ''}")
            if len(itens) > 40:
                ls.append(f"- … e mais {len(itens) - 40}")
            ls.append("")
    if proposito:
        ls += ["## De propósito (não conta)", ""]
        for tipo, el, motivo in sorted(set(proposito)):
            ls.append(f"- {tipo}: {el} — {motivo}")
        ls.append("")
    (pasta / "relatorio.md").write_text("\n".join(ls), encoding="utf-8")
    return {g: total[g] for g in GRAUS if total[g]}


if __name__ == "__main__":
    print(analisa(sys.argv[1], sys.argv[2]))
