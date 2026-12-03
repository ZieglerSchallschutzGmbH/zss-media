# Natur-Website: setzt Kopf, Navigation, Fuss und Icons in die Seiteninhalte ein.
# Aufruf:  python _arbeitsdateien/build.py   (aus dem Ordner NATUR_Website)
# Inhalte bearbeiten in _arbeitsdateien/seiten/*.html, dann neu bauen.
# Kopf jeder Inhaltsdatei:  <!-- title: ... | desc: ... | nav: produkte | theme: wald -->
# Weitere Kopf-Felder (optional): keyword: Suchbegriff | crumb: Name im Pfad | parent: produkte.html
#   | datum: 2026-12-02 (Ratgeber) | entwurf: ja (wird nicht veröffentlicht) | noindex: ja
# Umgebung (für GitHub Actions): NATUR_ROOT = Zielordner der fertigen Seite, NATUR_VORSCHAU=1 setzt überall noindex.
#   NATUR_STATISTIK=1/0 bindet die Besucherzählung (assets/js/statistik.js → statistik/zaehler.php) ein oder nicht.
#   Ohne Angabe: nur auf dem eigenen Webspace (NATUR_VORSCHAU nicht 1), denn GitHub Pages kann kein PHP.
import re, pathlib, os

QUELLE = pathlib.Path(os.environ.get("NATUR_QUELLE") or pathlib.Path(__file__).resolve().parent).resolve()
ROOT = pathlib.Path(os.environ.get("NATUR_ROOT") or QUELLE.parent).resolve()
SRC = QUELLE / "seiten"
VORSCHAU = os.environ.get("NATUR_VORSCHAU") == "1"
STATISTIK = os.environ.get("NATUR_STATISTIK", "0" if VORSCHAU else "1") == "1"

ICONS = {
 "schall": '<path d="M9 9a10 10 0 0 1 0 14"/><path d="M14 5a16 16 0 0 1 0 22"/><path d="M4 13v6"/>',
 "wolle": '<circle cx="16" cy="16" r="10"/><path d="M8 10c5 1 11 6 13 15"/><path d="M11 7c6 2 12 8 14 15"/><path d="M6.5 15c4 1 8 5 9 10.5"/>',
 "mass": '<rect x="4" y="11" width="24" height="10" rx="1.5"/><path d="M9 11v4M14 11v5M19 11v4M24 11v5"/>',
 "hand": '<path d="M5 20h5l6 2h6a2 2 0 0 0 0-4h-5"/><path d="M5 26h13l9-5a2 2 0 0 0-2-3.5L20 20"/><path d="M19 12c0-4 3-6 7-6 0 4-3 6-7 6Z"/>',
 "blatt": '<path d="M6 26C6 13 14 6 27 5c0 13-7 21-19 21"/><path d="M6 26 18 14"/>',
 "wabe": '<path d="M16 4 26 10v12L16 28 6 22V10Z"/><path d="M16 10l5 3v6l-5 3-5-3v-6Z"/>',
 "doku": '<path d="M9 4h10l6 6v18H9Z"/><path d="M19 4v6h6"/><path d="M13 16h8M13 20h8M13 24h5"/>',
 "holz": '<rect x="5" y="7" width="22" height="18" rx="1.5"/><path d="M9 11h14M9 16c4-2 10 2 14 0M9 21h14"/>',
 "luft": '<path d="M4 12h15a4 4 0 1 0-4-4"/><path d="M4 18h20a4 4 0 1 1-4 4"/><path d="M4 24h8"/>',
 "tropfen": '<path d="M16 4c5 7 8 11 8 15a8 8 0 0 1-16 0c0-4 3-8 8-15Z"/><path d="M12 20a4 4 0 0 0 4 4"/>',
 "berg": '<path d="M3 26 12 12l5 7 4-5 8 12Z"/><path d="M10 15l2-3 2 3"/>',
 "decke": '<path d="M4 8h24"/><path d="M4 12h24M10 8v4M16 8v4M22 8v4"/><path d="M8 16v6M24 16v6"/><path d="M6 26h20"/>',
 "segel": '<path d="M10 4v8M22 4v8"/><rect x="4" y="12" width="24" height="5" rx="1"/><path d="M8 24h16"/>',
 "wand": '<rect x="7" y="5" width="18" height="22" rx="1.5"/><rect x="11" y="9" width="10" height="14" rx="1"/>',
 "schraube": '<path d="M12 5h8l-1 4h-6Z"/><path d="M16 9v18"/><path d="M13 12l6 2M13 16l6 2M13 20l6 2"/>',
 "pfeil": '<path d="M5 16h20"/><path d="M18 9l7 7-7 7"/>',
 "telefon": '<path d="M8 4h4l2 6-3 2a15 15 0 0 0 9 9l2-3 6 2v4a2 2 0 0 1-2 2C14 26 6 18 6 6a2 2 0 0 1 2-2Z"/>',
 "mail": '<rect x="4" y="7" width="24" height="18" rx="2"/><path d="m5 9 11 8 11-8"/>',
 "ort": '<path d="M16 28s-9-8-9-15a9 9 0 0 1 18 0c0 7-9 15-9 15Z"/><circle cx="16" cy="13" r="3"/>',
 "uhr": '<circle cx="16" cy="16" r="11"/><path d="M16 9v7l5 3"/>',
 "feuer": '<path d="M16 4c1 5 7 7 7 14a7 7 0 0 1-14 0c0-4 2-6 4-8 0 3 1 4 3 5 0-4-1-7 0-11Z"/>',
 "kreis": '<path d="M26 16a10 10 0 1 1-3-7"/><path d="M26 5v6h-6"/>',
 "check": '<path d="M6 17l6 6L26 9"/>',
}

# ---------- Absorptionsgrade (vorläufige Platzhalterwerte, alle Seiten lesen von hier) ----------
BANDS = ["125", "250", "500", "1000", "2000", "4000"]
ALPHA = {   # Werte aus den Prospekten F2026 (αs je Oktavband, einseitige Absorberflaeche)
    "segel200":  ("Akustiksegel Light, 200 mm", "#1E4530", [0.34, 0.71, 1.06, 0.98, 1.06, 1.11]),
    "segel90":   ("Akustiksegel Light, 90 mm", "#7A9E63", [0.23, 0.47, 1.02, 0.91, 0.96, 0.97]),
    "segelR200": ("Akustiksegel Resistant, 200 mm", "#8A5A2B", [0.54, 0.85, 0.75, 0.80, 0.90, 1.08]),
    "segelR90":  ("Akustiksegel Resistant, 90 mm", "#B09172", [0.33, 0.36, 0.65, 0.83, 0.85, 0.95]),
    "wand":      ("Wandabsorber Light, 40 mm", "#1E4530", [0.24, 0.45, 0.91, 0.87, 0.91, 0.94]),
    "wandR":     ("Wandabsorber Resistant, 40 mm", "#8A5A2B", [0.50, 0.39, 0.61, 0.74, 0.76, 0.81]),
    "decke":     ("Akustikdecke, 200 mm", "#8A7F68", [0.53, 0.87, 0.79, 0.80, 0.90, 0.97]),
}

def chart(keys):
    keys = keys.split("+")
    W, H, l, r, t, b = 640, 320, 48, 16, 16, 40
    pw, ph = W - l - r, H - t - b
    ymax = 1.2
    X = lambda i: l + pw * (i + 0.5) / len(BANDS)
    Y = lambda v: t + ph * (1 - v / ymax)
    s = [f'<svg viewBox="0 0 {W} {H}" role="img" aria-label="Schallabsorptionsgrad αs je Oktavband: ' +
         "; ".join(f'{ALPHA[k][0]} ' + ", ".join(f'{BANDS[i]} Hz {v:.2f}'.replace(".", ",") for i, v in enumerate(ALPHA[k][2])) for k in keys) + '">']
    for v in [0, 0.2, 0.4, 0.6, 0.8, 1.0, 1.2]:
        s.append(f'<line x1="{l}" x2="{W-r}" y1="{Y(v):.1f}" y2="{Y(v):.1f}" stroke="currentColor" stroke-opacity="{.35 if v in (0,1.0) else .12}"/>')
        s.append(f'<text x="{l-10}" y="{Y(v)+4:.1f}" text-anchor="end" font-size="12" fill="currentColor" fill-opacity=".7">{f"{v:.1f}".replace(".", ",")}</text>')
    for i, bnd in enumerate(BANDS):
        s.append(f'<text x="{X(i):.1f}" y="{H-14}" text-anchor="middle" font-size="12" fill="currentColor" fill-opacity=".7">{bnd if int(bnd)<1000 else str(int(bnd)//1000)+"k"} Hz</text>')
    if len(keys) == 1:
        name, col, vals = ALPHA[keys[0]]
        bw = pw / len(BANDS) * 0.46
        for i, v in enumerate(vals):
            s.append(f'<rect x="{X(i)-bw/2:.1f}" y="{Y(v):.1f}" width="{bw:.1f}" height="{Y(0)-Y(v):.1f}" rx="6" fill="{col}"/>')
            s.append(f'<text x="{X(i):.1f}" y="{Y(v)-8:.1f}" text-anchor="middle" font-size="13" font-weight="600" fill="currentColor">{f"{v:.2f}".replace(".", ",")}</text>')
    else:
        for k in keys:
            name, col, vals = ALPHA[k]
            pts = " ".join(f"{X(i):.1f},{Y(v):.1f}" for i, v in enumerate(vals))
            s.append(f'<polyline points="{pts}" fill="none" stroke="{col}" stroke-width="3" stroke-linejoin="round"/>')
            s += [f'<circle cx="{X(i):.1f}" cy="{Y(v):.1f}" r="5" fill="{col}"/>' for i, v in enumerate(vals)]
    s.append("</svg>")
    return "".join(s)

# ---------- Schichtaufbau, isometrisch ----------
C30, S30 = 0.8660, 0.5
def _face_top(ox, oy, w, d, fill, extra=""):
    return f'<g transform="matrix({C30} {S30} {-C30} {S30} {ox:.1f} {oy:.1f})"><rect width="{w}" height="{d}" fill="{fill}"/>{extra}</g>'
def _face_front(ox, oy, w, d, t, fill):   # Seite entlang x bei z=d
    x0, y0 = ox - d * C30, oy + d * S30
    return f'<g transform="matrix({C30} {S30} 0 1 {x0:.1f} {y0:.1f})"><rect width="{w}" height="{t}" fill="{fill}"/></g>'
def _face_right(ox, oy, w, d, t, fill):   # Seite entlang z bei x=w
    x0, y0 = ox + w * C30, oy + w * S30
    return f'<g transform="matrix({-C30} {S30} 0 1 {x0:.1f} {y0:.1f})"><rect width="{d}" height="{t}" fill="{fill}"/></g>'
def slab(ox, oy, w, d, t, top, front, right, extra=""):
    return _face_front(ox, oy, w, d, t, front) + _face_right(ox, oy, w, d, t, right) + _face_top(ox, oy, w, d, top, extra)

DEFS = '''<defs>
<pattern id="p-wolle" width="90" height="90" patternUnits="userSpaceOnUse"><image href="assets/img/stimmung/filz-textur.jpg" width="90" height="90"/></pattern>
<pattern id="p-wabe" width="14" height="24.2" patternUnits="userSpaceOnUse"><path d="M7 0l7 4v8l-7 4-7-4V4Z M0 16.2l7 4v8 M14 16.2l-7 4" fill="none" stroke="#8a6a48" stroke-width="1.3"/></pattern>
<pattern id="p-holz" width="200" height="8" patternUnits="userSpaceOnUse"><rect width="200" height="8" fill="#E9D3AE"/><path d="M0 3c50-2 100 2 200 0M0 6.5c60 1 120-1 200 .5" stroke="#CFAF82" stroke-width=".8" fill="none"/></pattern>
</defs>'''

def layers(kind):
    W, H = 640, 540
    s = [f'<svg viewBox="0 0 {W} {H}" role="img" aria-label="Schichtaufbau schematisch">', DEFS]
    ox = 200
    if kind == "rahmen":
        w, d, gap = 250, 130, 14
        ys = (40, 170, 300)
        s.append(slab(ox, ys[2], w, d, 20, "url(#p-holz)", "#C9A77A", "#B8956A",
                      extra=f'<rect x="{gap}" y="{gap}" width="{w-2*gap}" height="{d-2*gap}" fill="#3a2a1d"/>'))
        s.append(slab(ox, ys[1] + gap, w - 2*gap, d - 2*gap, 16, "#C79E73", "#A87F57", "#96704B",
                      extra=f'<rect width="{w-2*gap}" height="{d-2*gap}" fill="url(#p-wabe)"/>'))
        s.append(slab(ox, ys[0] + gap, w - 2*gap, d - 2*gap, 12, "url(#p-wolle)", "#8d7a66", "#7a6958"))
        labels = [(ys[0], "Silentum® Schafwolle", "Filz, 9 mm"), (ys[1], "Trägerplatte", "Waben- oder Gipskarton"), (ys[2], "Rahmen aus Fichte", "naturbelassen, 36 mm")]
    else:
        w, d = 250, 125
        ys = (40, 170, 310)
        for i in range(4):   # Lattung
            s.append(slab(ox + i * 78 * C30, ys[2] + i * 78 * S30, 14, d, 18, "#E4CBA4", "#C9A77A", "#B8956A"))
        s.append(slab(ox, ys[1], w, d, 12, "#C79E73", "#A87F57", "#96704B", extra=f'<rect width="{w}" height="{d}" fill="url(#p-wabe)"/>'))
        s.append(slab(ox, ys[0], w, d, 10, "url(#p-wolle)", "#8d7a66", "#7a6958"))
        labels = [(ys[0], "Silentum® Schafwolle", "Filz, 9 mm"), (ys[1], "Gipskartonplatte", "Brandklasse A2"), (ys[2], "Unterkonstruktion", "CD-Profile oder Holzleisten")]
    for y, t1, t2 in labels:
        px, py = ox + w * C30 * 0.5, y + w * S30 * 0.5 + 8
        s.append(f'<line x1="{px:.0f}" y1="{py:.0f}" x2="{W-205}" y2="{y+14}" stroke="currentColor" stroke-opacity=".5"/>'
                 f'<circle cx="{px:.0f}" cy="{py:.0f}" r="4" fill="currentColor"/>'
                 f'<text x="{W-196}" y="{y+10}" font-size="17" font-weight="700" fill="currentColor">{t1}</text>'
                 f'<text x="{W-196}" y="{y+31}" font-size="15" fill="currentColor" fill-opacity=".75">{t2}</text>')
    s.append("</svg>")
    return "".join(s)

def icon(name, cls=""):
    c = f' class="{cls}"' if cls else ""
    return (f'<svg{c} viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.6" '
            f'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{ICONS[name]}</svg>')

NAV = [
    ("index.html", "start", "Start"),
    ("produkte.html", "produkte", "Produkte"),
    ("material.html", "material", "Material"),
    ("ratgeber.html", "ratgeber", "Ratgeber"),
    ("raumakustik.html", "raumakustik", "Raumakustik"),
    ("ueber-uns.html", "ueber-uns", "Über uns"),
    ("kontakt.html", "kontakt", "Kontakt"),
]

BASE = "https://www.natur-akustik.at/"
ZS = "https://www.ziegler-schallschutz.at/"

def header(active):
    links = "".join(
        f'<a href="{h}"{" aria-current=\"page\"" if k == active else ""}>{t}</a>' for h, k, t in NAV)
    return f'''<a class="site-skip" href="#inhalt">Zum Inhalt springen</a>
<header class="site-header">
  <div class="site-header__row">
    <a class="site-logo" href="index.html"><img src="assets/img/logo/natur-logo-gruen.svg" width="274" height="64" alt="NATUR by ZIEGLER SCHALLSCHUTZ, zur Startseite"></a>
    <button class="site-burger" type="button" aria-expanded="false" aria-controls="site-nav" aria-label="Menü öffnen"><svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 10h20M6 16h20M6 22h20"/></svg></button>
    <nav class="site-nav" id="site-nav" aria-label="Hauptnavigation">{links}<a class="nt-btn" href="kontakt.html?anliegen=muster">Muster anfordern</a></nav>
  </div>
</header>'''

FOOTER = f'''<section class="site-parent" aria-labelledby="parent-h">
  <div class="site-parent__row">
    <a href="{ZS}"><img src="assets/img/logo/ziegler-logo-farbig-600.png" width="600" height="132" alt="ZIEGLER SCHALLSCHUTZ"></a>
    <p id="parent-h"><strong class="site-brandword">NATUR</strong> ist die Produktlinie für natürliche Raumakustik von <a href="{ZS}">ZIEGLER SCHALLSCHUTZ</a>. Seit über 30 Jahren planen, fertigen und montieren wir <a href="{ZS}schallabsorber-systeme/">Schallabsorber</a> für Büros, Schulen und Industrie. Mit einer beauftragten Nachhallzeitmessung auch mit Akustik-Garantie.</p>
    <ul class="site-parent__links">
      <li><a href="{ZS}schallabsorber-systeme/">Schallabsorber Systeme</a></li>
      <li><a href="{ZS}akustikplanung/">Akustikplanung</a></li>
      <li><a href="{ZS}referenzprojekte-raumakustik-laermschutz/">Referenzprojekte</a></li>
      <li><a href="{ZS}raumakustik-rechner/">Raumakustik Rechner</a></li>
    </ul>
  </div>
</section>
<footer class="nt-footer">
  <div class="site-footer__grid">
    <div>
      <p class="nt-footer__brand"><img src="assets/img/logo/natur-logo-gruen.svg" width="274" height="64" alt="NATUR by ZIEGLER SCHALLSCHUTZ"></p>
      <p><strong class="site-brandword">NATUR</strong> ist die Produktlinie für Raumakustik aus natürlichen Materialien. Geplant und gefertigt in Oberndorf bei Salzburg.</p>
    </div>
    <div>
      <h2>Produkte</h2>
      <ul><li><a href="akustiksegel.html">Natur Akustiksegel</a></li><li><a href="wandabsorber.html">Natur Wandabsorber</a></li><li><a href="produkte.html#vergleich">Produktvergleich</a></li></ul>
    </div>
    <div>
      <h2>Natur Akustik</h2>
      <ul><li><a href="material.html">Material &amp; Herkunft</a></li><li><a href="ratgeber.html">Ratgeber</a></li><li><a href="raumakustik.html">Raumakustik-Rechner</a></li><li><a href="material.html#co2">CO₂-Rechner</a></li><li><a href="ueber-uns.html">Über uns</a></li><li><a href="kontakt.html?anliegen=muster">Muster anfordern</a></li></ul>
    </div>
    <div>
      <h2>Kontakt</h2>
      <ul><li>ZIEGLER SCHALLSCHUTZ GmbH<br>Salzburgerstraße 177a<br>5110 Oberndorf bei Salzburg</li><li><a href="tel:+43627222000">+43 6272 22000</a></li><li><a href="mailto:office@ziegler-schallschutz.at">office@ziegler-schallschutz.at</a></li></ul>
    </div>
  </div>
  <p class="site-ki-hinweis">Raum- und Stimmungsbilder auf dieser Website sind mit KI erstellte Visualisierungen und mit „KI“ gekennzeichnet. Sie zeigen keine ausgeführten Projekte. Werkstattfotos und Farbmuster sind echte Aufnahmen.</p>
  <div class="nt-footer__legal">
    <span>© 2026 ZIEGLER SCHALLSCHUTZ GmbH · Oberndorf bei Salzburg</span>
    <span><a href="impressum.html">Impressum</a> · <a href="datenschutz.html">Datenschutz</a> · <a href="{ZS}wp-content/uploads/AGB_ZS_2022.pdf" target="_blank" rel="noopener">AGB</a> · <a href="{ZS}">ziegler-schallschutz.at</a></span>
  </div>
</footer>
<div class="site-float"><a href="kontakt.html?anliegen=muster">Muster anfordern</a><a class="site-float__alt" href="raumakustik.html">Raumakustik-Rechner</a></div>
<div class="site-lightbox" role="dialog" aria-modal="true" aria-label="Bildansicht"><button type="button" aria-label="Schließen">×</button><figure><img alt=""><figcaption></figcaption></figure></div>
<script src="assets/js/site.js" defer></script>''' + (chr(10) + '<script src="assets/js/statistik.js" defer></script>' if STATISTIK else "")

import json

def versionieren(s):
    """Hängt an CSS- und JS-Links einen Inhalts-Hash (?v=...), damit Browser nach Änderungen nicht die alte Datei aus dem Cache nehmen."""
    import hashlib
    def rep(m):
        f = ROOT / m.group(2)
        v = hashlib.md5(f.read_bytes()).hexdigest()[:8] if f.exists() else "0"
        return f'{m.group(1)}"{m.group(2)}?v={v}"'
    return re.sub(r'((?:href|src)=)"(assets/(?:css|js)/[^"?]+)"', rep, s)
JSONLD = json.dumps({"@context": "https://schema.org", "@graph": [
    {"@type": "Organization", "@id": ZS + "#org", "name": "ZIEGLER SCHALLSCHUTZ GmbH", "url": ZS,
     "logo": BASE + "assets/img/logo/ziegler-logo-farbig.png", "telephone": "+43 6272 22000", "email": "office@ziegler-schallschutz.at",
     "address": {"@type": "PostalAddress", "streetAddress": "Salzburgerstraße 177a", "postalCode": "5110", "addressLocality": "Oberndorf bei Salzburg", "addressCountry": "AT"}},
    {"@type": "WebSite", "@id": BASE + "#site", "url": BASE, "name": "Natur by ZIEGLER SCHALLSCHUTZ", "inLanguage": "de-AT",
     "publisher": {"@id": ZS + "#org"}},
    {"@type": "Brand", "name": "Natur", "url": BASE, "logo": BASE + "assets/img/logo/natur-logo-gruen.png", "brand": {"@id": ZS + "#org"}}]}, ensure_ascii=False)

import subprocess, functools, html as _html
CRUMBS = {
    "produkte.html": ("Produkte", None), "material.html": ("Material", None),
    "raumakustik.html": ("Raumakustik-Rechner", None), "kontakt.html": ("Kontakt", None),
    "akustiksegel.html": ("Natur Akustiksegel", "produkte.html"), "wandabsorber.html": ("Natur Wandabsorber", "produkte.html"),
    "akustikdecke.html": ("Natur Akustikdecke", "produkte.html"), "ratgeber.html": ("Ratgeber", None),
    "ratgeber-raumakustik-raumtypen.html": ("Akustik nach Raumtyp", "ratgeber.html"),
    "ratgeber-akustikplanung.html": ("Akustikplanung", "ratgeber.html"),
    "ratgeber-schafwolle-oder-pet-filz.html": ("Schafwolle oder PET-Filz?", "ratgeber.html"), "ueber-uns.html": ("Über uns", None), "impressum.html": ("Impressum", None), "datenschutz.html": ("Datenschutz", None),
}
PRODUCT_LD = {
    "akustiksegel.html": ("Natur Akustiksegel", "Abgehängtes Akustiksegel aus 9 mm Silentum® Schafwollfilz im Fichtenrahmen. Light besonders leicht, Resistant mit Gipskarton."),
    "wandabsorber.html": ("Natur Wandabsorber", "Wandabsorber aus 9 mm Silentum® Schafwollfilz im Fichtenrahmen mit verdecktem Aufhängesystem."),
    "akustikdecke.html": ("Natur Akustikdecke", "Rahmenlose Akustikdecke aus Silentum® Schafwollfilz auf Gipskartonplatte, derzeit in Entwicklung."),
}
SEITEN = {}   # Dateiname -> (Name im Pfad, übergeordnete Seite), wird in build() aus den Köpfen gefüllt

def crumb(f):
    return SEITEN.get(f) or CRUMBS.get(f) or (None, None)

def page_jsonld(meta):
    f = meta["file"]
    data = json.loads(JSONLD)
    url = BASE + ("" if f == "index.html" else f)
    if f != "index.html" and crumb(f)[0]:
        name, parent = crumb(f)
        items = [{"@type": "ListItem", "position": 1, "name": "Start", "item": BASE}]
        if parent:
            items.append({"@type": "ListItem", "position": 2, "name": crumb(parent)[0] or parent, "item": BASE + parent})
        items.append({"@type": "ListItem", "position": len(items) + 1, "name": name, "item": url})
        data["@graph"].append({"@type": "BreadcrumbList", "itemListElement": items})
    if f in PRODUCT_LD:
        n, d = PRODUCT_LD[f]
        prod = {"@type": "Product", "name": n, "description": d, "url": url, "brand": {"@type": "Brand", "name": "Natur"},
                "manufacturer": {"@id": ZS + "#org"}, "material": "Schafwolle, Fichte",
                "image": BASE + meta["og_img"]}
        data["@graph"].append(prod)
    if f.startswith("ratgeber-"):
        datum = meta.get("datum", "2026-11-24")
        data["@graph"].append({"@type": "Article", "headline": crumb(f)[0], "description": meta.get("desc", ""), "url": url,
            "datePublished": datum, "dateModified": meta.get("geaendert", datum), "inLanguage": "de-AT",
            "author": {"@id": ZS + "#org"}, "publisher": {"@id": ZS + "#org"}, "mainEntityOfPage": url + "#webpage"})
    if meta.get("faq"):
        data["@graph"].append(meta["faq"])
    typ = {"ueber-uns.html": "AboutPage", "kontakt.html": "ContactPage", "ratgeber.html": "CollectionPage"}.get(f, "WebPage")
    data["@graph"].append({"@type": typ, "@id": url + "#webpage", "url": url, "name": meta["title"], "description": meta.get("desc", ""),
                           "inLanguage": "de-AT", "isPartOf": {"@id": BASE + "#site"}})
    return json.dumps(data, ensure_ascii=False)

@functools.lru_cache(maxsize=None)
def img_size(rel):
    try:
        from PIL import Image
        with Image.open(ROOT / rel) as im:
            return im.size
    except Exception:
        pass
    try:
        out = subprocess.run(["magick", "identify", "-format", "%w %h", str(ROOT / rel)], capture_output=True, text=True, check=True).stdout.split()
        return int(out[0]), int(out[1])
    except Exception:
        return None

@functools.lru_cache(maxsize=None)
def webp_variants(base):
    # Breiten aller vorhandenen Fassungen assets/img/…/name-<breite>.webp
    p = ROOT / base
    ws = []
    for f in p.parent.glob(p.name + "-*.webp"):
        m = re.fullmatch(re.escape(p.name) + r"-(\d+)\.webp", f.name)
        if m:
            ws.append(int(m.group(1)))
    return tuple(sorted(ws))

# KI-erzeugte Bilder: bekommen automatisch das Etikett "KI-Visualisierung" (Pflicht, siehe Gehirn)
KI_ORDNER = ("referenzen/", "stimmung/")
KI_AUSNAHMEN = {"stimmung/filz-textur.jpg"}
KI_BILDER = {"produkte/wand-detail.jpg", "produkte/segel-besprechung.jpg",
             "produkte/decke-plattenstoss.jpg", "produkte/decke-montage.jpg",
             "produkte/segel-rahmenecke.jpg", "produkte/segel-rahmenecke-2.jpg"}

def ist_ki(rel):
    return rel not in KI_AUSNAHMEN and (rel.startswith(KI_ORDNER) or rel in KI_BILDER)

# Hinweis zu Schall- und Brandwerten: im Quelltext {{*}} hinter den Wert setzen
WERTE_HINWEIS = ("Sämtliche Angaben entsprechen dem momentanen Stand der Erfahrung. Der Inhalt ist unverbindlich und stellt "
                 "keine Zusicherung von Eigenschaften dar. Angaben zu Brandklasse und Schallabsorption gelten für die "
                 "Bedingungen und den Aufbau bei der Messung.")
def werte_hinweis(body):
    if "{{*}}" not in body:
        return body
    stern = ('<a class="site-stern" href="#hinweis-werte" title="' + WERTE_HINWEIS +
             '" aria-label="Hinweis zu Schallabsorption und Brandklasse">*</a>')
    # In verlinkten Karten kein Link im Link (zerlegt sonst die Karte): dort nur Tooltip
    stern_span = ('<span class="site-stern" title="' + WERTE_HINWEIS +
                  '" aria-label="Hinweis zu Schallabsorption und Brandklasse siehe Seitenende">*</span>')
    body = re.sub(r"<a\b[^>]*>.*?</a>", lambda m: m.group(0).replace("{{*}}", stern_span), body, flags=re.S)
    body = body.replace("{{*}}", stern)
    return body

def werte_fusszeile(html):
    """Hinweis zu den Sternchen in den Footer, direkt vor den KI-Hinweis."""
    if 'class="site-stern"' not in html:
        return html
    return html.replace('<p class="site-ki-hinweis">',
                        '<p class="site-ki-hinweis site-hinweis-werte" id="hinweis-werte">* ' + WERTE_HINWEIS +
                        '</p>\n  <p class="site-ki-hinweis">', 1)

def ki_etiketten(body):
    body = re.sub(r'<span class="site-hero-note">Visualisierung</span>', "", body)
    def one(m):
        tag = m.group(0)
        src = re.search(r'src="assets/img/([^"]+)"', tag)
        if not src or not ist_ki(src.group(1)):
            return tag
        tag = re.sub(r'alt="([^"]*)"', lambda a: f'alt="{a.group(1)} (KI-Visualisierung)"' if a.group(1) else 'alt="KI-Visualisierung"', tag, count=1)
        return tag + '<span class="site-ki" title="KI-Visualisierung" aria-label="KI-Visualisierung">KI</span>'
    return re.sub(r"<img\s[^>]*>", one, body)

def fix_imgs(body):
    def one(m):
        tag = m.group(0)
        src = re.search(r'src="(assets/img/[^"]+)"', tag)
        if not src:
            return tag
        if "width=" not in tag:
            sz = img_size(src.group(1))
            if sz:
                tag = tag.replace("<img ", f'<img width="{sz[0]}" height="{sz[1]}" ', 1)
        if "decoding=" not in tag:
            tag = tag.replace("<img ", '<img decoding="async" ', 1)
        # WebP-Fassungen (bild-480.webp, bild-960.webp, …) als srcset; das JPG bleibt als Rückfall
        if "srcset=" not in tag and src.group(1).endswith(".jpg"):
            base = src.group(1)[:-4]
            variants = webp_variants(base)
            if variants:
                srcset = ", ".join(f"{base}-{w}.webp {w}w" for w in variants)
                sizes = "100vw" if 'fetchpriority="high"' in tag else "(max-width: 760px) 100vw, 50vw"
                tag = tag.replace("<img ", f'<img srcset="{srcset}" sizes="{sizes}" ', 1)
        return tag
    return re.sub(r"<img\s[^>]*>", one, body)

def share_image(body):
    """Erstes Foto (jpg) der Seite als Vorschaubild für Link-Vorschauen und Product-Daten; sonst das Segelfoto."""
    m = re.search(r'<img\s[^>]*src="(assets/img/(?!logo|prospekt)[^"]+\.jpg)"[^>]*alt="([^"]+)"', body)
    return (m.group(1), m.group(2)) if m else ("assets/img/referenzen/segel-homeoffice.jpg", "Homeoffice mit Massivholztisch und zwei Natur Akustiksegeln aus Schafwolle")

def faq_ld(body):
    """Häufige Fragen (<details><summary>) als FAQPage für Suchmaschinen."""
    qs = []
    for q, a in re.findall(r"<details>\s*<summary>(.*?)</summary>(.*?)</details>", body, re.S):
        strip = lambda s: re.sub(r"\s+", " ", _html.unescape(re.sub(r"<[^>]+>", " ", s))).strip()
        qs.append({"@type": "Question", "name": strip(q), "acceptedAnswer": {"@type": "Answer", "text": strip(a)}})
    return {"@type": "FAQPage", "mainEntity": qs} if qs else None

def page(meta, body):
    meta["og_img"], meta["og_alt"] = share_image(body)
    meta["faq"] = faq_ld(body)
    theme = meta.get("theme", "natur")
    return f'''<!doctype html>
<html lang="de" data-theme="{theme}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{meta["title"]}</title>
<meta name="description" content="{meta.get("desc", "")}">
<meta name="theme-color" content="#B6AE9A">
<meta property="og:title" content="{meta["title"]}">
<meta property="og:description" content="{meta.get("desc", "")}">
<link rel="canonical" href="{BASE}{"" if meta["file"] == "index.html" else meta["file"]}">
<link rel="alternate" hreflang="de-AT" href="{BASE}{"" if meta["file"] == "index.html" else meta["file"]}">
<link rel="alternate" hreflang="x-default" href="{BASE}{"" if meta["file"] == "index.html" else meta["file"]}">
<meta name="robots" content="{"noindex, nofollow" if VORSCHAU else "noindex, follow" if meta.get("noindex") else "index, follow, max-image-preview:large"}">
<meta property="og:type" content="website">
<meta property="og:locale" content="de_AT">
<meta property="og:site_name" content="Natur by ZIEGLER SCHALLSCHUTZ">
<meta property="og:url" content="{BASE}{"" if meta["file"] == "index.html" else meta["file"]}">
<meta property="og:image" content="{BASE}{meta["og_img"]}">
<meta property="og:image:alt" content="{meta["og_alt"]}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{meta["title"]}">
<meta name="twitter:description" content="{meta.get("desc", "")}">
<link rel="preload" href="assets/fonts/asap-400-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="assets/fonts/asap-700-latin.woff2" as="font" type="font/woff2" crossorigin>
<script type="application/ld+json">{page_jsonld(meta)}</script>
<link rel="icon" href="favicon.ico" sizes="48x48">
<link rel="icon" href="assets/img/logo/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="assets/img/logo/apple-touch-icon.png">
<link rel="stylesheet" href="assets/css/fonts.css">
<link rel="stylesheet" href="assets/css/natura-tokens.css">
<link rel="stylesheet" href="assets/css/natura-komponenten.css">
<link rel="stylesheet" href="assets/css/site.css">
<noscript><style>.reveal{{opacity:1;transform:none}}</style></noscript>
</head>
<body class="nt-root">
{header(meta.get("nav", ""))}
<main id="inhalt">
{body}
</main>
{FOOTER}
</body>
</html>
'''

def lies(f):
    raw = f.read_text(encoding="utf-8")
    m = re.match(r"\s*<!--(.*?)-->", raw, re.S)
    meta = {}
    for part in m.group(1).split("|"):
        k, v = part.split(":", 1)
        meta[k.strip()] = v.strip()
    return meta, raw[m.end():].strip()

def ist_entwurf(meta):
    return meta.get("entwurf", "").lower() in ("ja", "1", "true")

def veroeffentlicht():
    return [f for f in sorted(SRC.glob("*.html")) if not ist_entwurf(lies(f)[0])]

def build():
    gebaut = set()
    for f in veroeffentlicht():
        meta, _ = lies(f)
        if meta.get("crumb") or meta.get("parent"):
            SEITEN[f.name] = (meta.get("crumb") or CRUMBS.get(f.name, (meta["title"].split(" · ")[0],))[0], meta.get("parent") or None)
        elif f.name not in CRUMBS:
            SEITEN[f.name] = (meta["title"].split(" · ")[0], None)
    for f in veroeffentlicht():
        meta, body = lies(f)
        body = re.sub(r"\{\{icon:(\w+)(?::([\w-]+))?\}\}", lambda x: icon(x.group(1), x.group(2) or ""), body)
        body = re.sub(r"\{\{chart:([\w+]+)\}\}", lambda x: chart(x.group(1)), body)
        body = re.sub(r"\{\{layers:(\w+)\}\}", lambda x: layers(x.group(1)), body)
        meta["file"] = f.name
        (ROOT / f.name).write_text(versionieren(fix_imgs(werte_fusszeile(page(meta, ki_etiketten(werte_hinweis(body)))))), encoding="utf-8")
        gebaut.add(f.name)
        print("gebaut:", f.name)
    gebaut |= weiterleitungen()
    for alt in ROOT.glob("*.html"):   # gelöschte oder umbenannte Seiten entfernen
        if alt.name not in gebaut:
            alt.unlink()
            print("entfernt:", alt.name)

def weiterleitungen():
    """Alte Adressen (umbenannt/gelöscht) leiten auf die neue Seite weiter. Liste: weiterleitungen.json {"alt.html": "neu.html"}."""
    p = QUELLE / "weiterleitungen.json"
    wl = json.loads(p.read_text(encoding="utf-8")) if p.exists() else {}
    for alt, neu in wl.items():
        if (SRC / alt).exists():
            continue
        z = _html.escape(neu, quote=True)
        (ROOT / alt).write_text(f'''<!doctype html>
<html lang="de"><head><meta charset="utf-8"><title>Weitergeleitet</title>
<meta name="robots" content="noindex, follow"><link rel="canonical" href="{BASE}{"" if neu == "index.html" else z}">
<meta http-equiv="refresh" content="0; url={z}"></head>
<body><p>Diese Seite ist umgezogen: <a href="{z}">weiter</a>.</p></body></html>
''', encoding="utf-8")
        print("weiterleitung:", alt, "->", neu)
    return {a for a in wl if not (SRC / a).exists()}

def seo_files():
    import datetime
    def datum(f):
        try:   # im Git-Repo: Datum der letzten Änderung, sonst Dateidatum
            d = subprocess.run(["git", "log", "-1", "--format=%cs", "--", f.name], cwd=f.parent, capture_output=True, text=True).stdout.strip()
            if d:
                return d
        except Exception:
            pass
        return datetime.date.fromtimestamp(f.stat().st_mtime).isoformat()
    def bilder(f):   # Fotos der fertigen Seite für die Bild-Sitemap (ohne Logos und Grafiken)
        try:
            html = (ROOT / f.name).read_text(encoding="utf-8")
        except Exception:
            return []
        srcs = re.findall(r'<img[^>]*?\ssrc="(assets/img/[^"]+\.(?:jpg|jpeg|png|webp))"', html)
        return [s for s in dict.fromkeys(srcs) if "/logo/" not in s and "/icons/" not in s]
    urls = [("" if f.name == "index.html" else f.name, datum(f), bilder(f)) for f in veroeffentlicht() if not lies(f)[0].get("noindex")]
    eintrag = lambda u, d, b: (f"  <url><loc>{BASE}{u}</loc><lastmod>{d}</lastmod>" + "".join(f"<image:image><image:loc>{BASE}{s}</image:loc></image:image>" for s in b) + "</url>" + NL)
    sm = "<?xml version=\"1.0\" encoding=\"UTF-8\"?>" + NL + "<urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\" xmlns:image=\"http://www.google.com/schemas/sitemap-image/1.1\">" + NL + "".join(eintrag(*x) for x in urls) + "</urlset>" + NL
    (ROOT / "sitemap.xml").write_text(sm, encoding="utf-8")
    (ROOT / "robots.txt").write_text("User-agent: *" + NL + ("Disallow: /" if VORSCHAU else "Allow: /" + NL + "Disallow: /verwaltung/" + NL + "Disallow: /statistik/") + NL + "Sitemap: " + BASE + "sitemap.xml" + NL, encoding="utf-8")

NL = chr(10)

if __name__ == "__main__":
    build()
    seo_files()
