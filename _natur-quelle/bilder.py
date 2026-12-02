# Erzeugt fehlende WebP-Fassungen (480/960/1600 px Breite) für JPG-Bilder, die eine Seite verwendet.
# Läuft in GitHub Actions nach jedem Bild-Upload aus dem Verwaltungs-Tool; lokal genauso nutzbar:
#   python _arbeitsdateien/bilder.py
# Bilder, die schon Fassungen haben, bleiben unberührt (z. B. Filz mit eigener Qualität 74).
import os, pathlib, re
from PIL import Image

QUELLE = pathlib.Path(os.environ.get("NATUR_QUELLE") or pathlib.Path(__file__).resolve().parent).resolve()
ROOT = pathlib.Path(os.environ.get("NATUR_ROOT") or QUELLE.parent).resolve()
BREITEN = (480, 960, 1600)

def main():
    genutzt = set()
    for f in (QUELLE / "seiten").glob("*.html"):
        genutzt |= set(re.findall(r'src="(assets/img/[^"]+\.jpg)"', f.read_text(encoding="utf-8")))
    for rel in sorted(genutzt):
        jpg = ROOT / rel
        if not jpg.exists() or rel.startswith("assets/img/logo/"):
            continue
        if list(jpg.parent.glob(jpg.stem + "-*.webp")):
            continue
        with Image.open(jpg) as im:
            if im.width < 600:   # kleine Bilder (z. B. Farbmuster) brauchen keine Fassungen
                continue
            im = im.convert("RGB")
            for w in BREITEN:
                if w > im.width:
                    continue
                ziel = jpg.parent / f"{jpg.stem}-{w}.webp"
                k = im if im.width <= w else im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
                k.save(ziel, "WEBP", quality=82, method=6)
                print("webp:", ziel.relative_to(ROOT))

if __name__ == "__main__":
    main()
