"""Pone una captura de la app junto a las referencias del manual de identidad
y saca la paleta dominante de cada una, para comparar a ojo y con números.

Uso: python3 .claude/skills/revision-diseno/comparar.py <captura.png> <salida.png> [referencia ...]
Sin referencias, usa portada, paleta, tipografía e ilustración.
"""
import sys
from pathlib import Path

from PIL import Image, ImageDraw

REF_DIR = Path(__file__).parent / "referencias"
DEFAULT = ["01-portada", "02-paleta", "03-tipografia", "06-ilustracion"]
BRAND = {"Azul TamanKeet": (11, 55, 155), "Baby Blue": (65, 174, 244), "Iris": (79, 88, 203), "Blanco": (255, 255, 255)}


def palette(im: Image.Image, n: int = 6):
    small = im.convert("RGB").resize((160, 160))
    q = small.quantize(colors=n, method=Image.Quantize.MEDIANCUT)
    pal = q.getpalette()[: n * 3]
    counts = sorted(q.getcolors(), reverse=True)
    total = sum(c for c, _ in counts)
    return [((pal[i * 3], pal[i * 3 + 1], pal[i * 3 + 2]), c / total) for c, i in counts]


def nearest_brand(rgb):
    name, ref = min(BRAND.items(), key=lambda kv: sum((a - b) ** 2 for a, b in zip(kv[1], rgb)))
    dist = sum((a - b) ** 2 for a, b in zip(ref, rgb)) ** 0.5
    return name, dist


def main():
    shot, out, *refs = sys.argv[1:]
    refs = refs or DEFAULT
    app = Image.open(shot).convert("RGB")
    app.thumbnail((520, 1100))
    ref_imgs = [Image.open(REF_DIR / f"{r}.webp").convert("RGB") for r in refs]
    for r in ref_imgs:
        r.thumbnail((420, 320))
    col_h = sum(r.height + 8 for r in ref_imgs)
    H = max(app.height, col_h) + 120
    W = app.width + 440 + 24
    canvas = Image.new("RGB", (W, H), (20, 20, 24))
    canvas.paste(app, (0, 0))
    y = 0
    for r in ref_imgs:
        canvas.paste(r, (app.width + 24, y))
        y += r.height + 8
    d = ImageDraw.Draw(canvas)
    d.text((8, H - 112), "Paleta de la captura (color · % · marca más cercana · distancia):", fill=(230, 230, 230))
    x = 8
    for rgb, share in palette(app):
        name, dist = nearest_brand(rgb)
        d.rectangle((x, H - 92, x + 60, H - 52), fill=rgb, outline=(255, 255, 255))
        d.text((x, H - 46), f"{share:.0%}", fill=(230, 230, 230))
        d.text((x, H - 32), f"{name[:10]}", fill=(200, 200, 200))
        d.text((x, H - 18), f"d={dist:.0f}", fill=(200, 200, 200))
        x += 80
    canvas.save(out)
    print(f"Comparación en {out}")
    for rgb, share in palette(app):
        name, dist = nearest_brand(rgb)
        print(f"  #{rgb[0]:02x}{rgb[1]:02x}{rgb[2]:02x}  {share:5.1%}  ~{name} (d={dist:.0f})")


if __name__ == "__main__":
    main()
