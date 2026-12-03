/* Natur Verwaltung
   Bearbeitet die Quellseiten der Natur-Website direkt im GitHub-Repo (oder lokal über verwaltung_lokal.py).
   Speichern = Commit ins Repo. GitHub Actions baut danach die fertige Seite (build.py) und veröffentlicht sie. */
(function () {
  'use strict';

  const KONFIG = {
    owner: 'ZieglerSchallschutzGmbH', repo: 'zss-media', branch: 'main',
    quelle: '_natur-quelle', ziel: 'natur', workflow: 'natur-bauen.yml',
  };
  const PFAD_SEITEN = KONFIG.quelle + '/seiten/';
  const PFAD_WL = KONFIG.quelle + '/weiterleitungen.json';
  const PFAD_BUILD = KONFIG.quelle + '/build.py';
  const PFAD_BILDER = KONFIG.ziel + '/assets/img/';
  const SITE_BASE = new URL('../', location.href).href;
  const KOPF_REIHENFOLGE = ['title', 'desc', 'nav', 'theme', 'keyword', 'crumb', 'parent', 'datum', 'entwurf', 'noindex'];
  const STANDARDBILD = { src: 'assets/img/produkte/wolle-makro-2.jpg', alt: 'Schafwollfasern im Streiflicht' };

  // ---------------------------------------------------------------- Hilfen
  const $ = (s) => document.querySelector(s);
  function el(tag, attrs, ...kinder) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v === false || v == null) continue;
      if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else if (k === 'text') e.textContent = v;
      else e.setAttribute(k, v === true ? '' : v);
    }
    kinder.flat().forEach((k) => k != null && e.append(k));
    return e;
  }
  const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const slug = (s) => NaturPruefung.slug(s);
  let meldungTimer;
  function meldung(text, fehler) {
    const m = $('#meldung');
    m.textContent = text; m.className = 'meldung sichtbar' + (fehler ? ' fehler' : '');
    clearTimeout(meldungTimer); meldungTimer = setTimeout(() => (m.className = 'meldung'), fehler ? 7000 : 3500);
  }
  const b64ZuText = (b64) => new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\s/g, '')), (c) => c.charCodeAt(0)));
  function entprellt(fn, ms) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; }
  const datumText = (iso) => new Date(iso).toLocaleString('de-AT', { dateStyle: 'medium', timeStyle: 'short' });

  // ---------------------------------------------------------------- Speicher-Anbindungen
  class GitHubBackend {
    constructor(token) { this.token = token; this.shas = new Map(); this.name = 'github'; }
    async api(method, url, body) {
      const r = await fetch('https://api.github.com' + url, {
        method, cache: 'no-store',
        headers: { Authorization: 'Bearer ' + this.token, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' },
        body: body ? JSON.stringify(body) : undefined,
      });
      if (!r.ok) {
        let msg = r.status + ''; try { msg += ' ' + (await r.json()).message; } catch (e) { /* leer */ }
        const err = new Error(msg); err.status = r.status; throw err;
      }
      return r.status === 204 ? null : r.json();
    }
    get repo() { return `/repos/${KONFIG.owner}/${KONFIG.repo}`; }
    async pruefeZugang() {
      const r = await this.api('GET', this.repo);
      if (!r.permissions || !r.permissions.push) throw new Error('Der Schlüssel darf in zss-media nicht schreiben.');
    }
    async baum() {
      const ref = await this.api('GET', `${this.repo}/git/ref/heads/${KONFIG.branch}`);
      const t = await this.api('GET', `${this.repo}/git/trees/${ref.object.sha}?recursive=1`);
      this.shas = new Map(t.tree.filter((e) => e.type === 'blob').map((e) => [e.path, e.sha]));
      return this.shas;
    }
    async lies(pfad) {
      const sha = this.shas.get(pfad);
      if (!sha) throw new Error('Nicht gefunden: ' + pfad);
      return b64ZuText((await this.api('GET', `${this.repo}/git/blobs/${sha}`)).content);
    }
    async speichere(aenderungen, nachricht, versuch = 1) {
      const ref = await this.api('GET', `${this.repo}/git/ref/heads/${KONFIG.branch}`);
      const kopf = await this.api('GET', `${this.repo}/git/commits/${ref.object.sha}`);
      const eintraege = [];
      for (const a of aenderungen) {
        if (a.loeschen) { if (this.shas.has(a.pfad)) eintraege.push({ path: a.pfad, mode: '100644', type: 'blob', sha: null }); continue; }
        const blob = await this.api('POST', `${this.repo}/git/blobs`, a.b64 != null ? { content: a.b64, encoding: 'base64' } : { content: a.text, encoding: 'utf-8' });
        eintraege.push({ path: a.pfad, mode: '100644', type: 'blob', sha: blob.sha });
      }
      const baum = await this.api('POST', `${this.repo}/git/trees`, { base_tree: kopf.tree.sha, tree: eintraege });
      const commit = await this.api('POST', `${this.repo}/git/commits`, { message: nachricht, tree: baum.sha, parents: [ref.object.sha] });
      try {
        await this.api('PATCH', `${this.repo}/git/refs/heads/${KONFIG.branch}`, { sha: commit.sha, force: false });
      } catch (e) {
        if (e.status === 422 && versuch < 3) return this.speichere(aenderungen, nachricht, versuch + 1);
        throw e;
      }
      await this.baum();
      return { zeit: Date.now() };
    }
    async verlauf(pfad) {
      const r = await this.api('GET', `${this.repo}/commits?sha=${KONFIG.branch}&path=${encodeURIComponent(pfad)}&per_page=30`);
      return r.map((c) => ({ id: c.sha, datum: c.commit.author.date, text: c.commit.message.split('\n')[0], wer: c.commit.author.name }));
    }
    async liesVersion(pfad, id) {
      const r = await this.api('GET', `${this.repo}/contents/${pfad.split('/').map(encodeURIComponent).join('/')}?ref=${id}`);
      return b64ZuText(r.content);
    }
    async statistik() {
      const fehlt = () => Object.assign(new Error('Zählung nicht eingerichtet'), { nichtEingerichtet: true });
      if (location.hostname.endsWith('github.io')) throw fehlt();   // GitHub Pages kann kein PHP
      const r = await fetch('../statistik/daten.php?tage=90', { cache: 'no-store', headers: { Authorization: 'Bearer ' + this.token } });
      if (r.status === 404 || !(r.headers.get('Content-Type') || '').includes('json')) throw fehlt();
      const j = await r.json();
      if (!r.ok) throw new Error(j.fehler || r.status);
      return j;
    }
    async baustatus(seit) {
      try {
        const r = await this.api('GET', `${this.repo}/actions/workflows/${KONFIG.workflow}/runs?per_page=3&branch=${KONFIG.branch}`);
        const lauf = r.workflow_runs.find((w) => new Date(w.created_at).getTime() >= seit - 90000);
        if (!lauf) return { zustand: 'wartet' };
        if (lauf.status !== 'completed') return { zustand: 'laeuft', url: lauf.html_url };
        return { zustand: lauf.conclusion === 'success' ? 'fertig' : 'fehler', url: lauf.html_url };
      } catch (e) { return { zustand: 'unbekannt' }; }
    }
  }

  class LokalBackend {
    constructor() { this.shas = new Map(); this.name = 'lokal'; this.letzterBau = null; }
    async api(method, url, body) {
      const r = await fetch(url, { method, cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.fehler || r.status);
      return j;
    }
    async pruefeZugang() { return true; }
    async baum() { this.shas = new Map(Object.entries(await this.api('GET', '/api/baum'))); return this.shas; }
    async lies(pfad) { return (await this.api('GET', '/api/lies?pfad=' + encodeURIComponent(pfad))).text; }
    async speichere(aenderungen, nachricht) {
      const r = await this.api('POST', '/api/speichere', { aenderungen, nachricht });
      this.letzterBau = r; await this.baum(); return { zeit: Date.now() };
    }
    async verlauf(pfad) { return (await this.api('GET', '/api/verlauf?pfad=' + encodeURIComponent(pfad))).liste; }
    async liesVersion(pfad, id) { return (await this.api('GET', `/api/version?pfad=${encodeURIComponent(pfad)}&id=${encodeURIComponent(id)}`)).text; }
    async statistik() {
      const r = await fetch('/statistik/daten.php?tage=90', { cache: 'no-store' });
      if (!(r.headers.get('Content-Type') || '').includes('json')) throw Object.assign(new Error('Zählung nicht eingerichtet'), { nichtEingerichtet: true });
      const j = await r.json();
      if (!r.ok) throw new Error(j.fehler || r.status);
      return j;
    }
    async baustatus() { return this.letzterBau && this.letzterBau.ok === false ? { zustand: 'fehler', log: this.letzterBau.log } : { zustand: 'fertig' }; }
  }

  // ---------------------------------------------------------------- Seitenformat
  function zerlege(text) {
    const m = text.match(/^\s*<!--([\s\S]*?)-->/);
    const meta = {};
    if (m) m[1].split('|').forEach((teil) => { const i = teil.indexOf(':'); if (i > 0) meta[teil.slice(0, i).trim()] = teil.slice(i + 1).trim(); });
    return { meta, body: (m ? text.slice(m[0].length) : text).trim() };
  }
  function setzeZusammen(meta, body) {
    const sauber = (v) => String(v).replace(/\|/g, '·').replace(/-->/g, '').replace(/\s+/g, ' ').trim();
    const keys = [...KOPF_REIHENFOLGE, ...Object.keys(meta).filter((k) => !KOPF_REIHENFOLGE.includes(k))];
    const teile = keys.filter((k) => meta[k] != null && sauber(meta[k]) !== '').map((k) => `${k}: ${sauber(meta[k])}`);
    return `<!-- ${teile.join(' | ')} -->\n${body.trim()}\n`;
  }

  // ---------------------------------------------------------------- Platzhalter {{…}} <-> Vorschau
  let ICONS = {}, NAV = [], GESCHUETZT = new Set(), CRUMBS = {}, FUSS = new Set();
  function liesBuildInfos(py) {
    ICONS = {};
    for (const m of py.matchAll(/^\s*"(\w+)":\s*'([^']*)',?\s*$/gm)) ICONS[m[1]] = m[2];
    const navBlock = (py.match(/NAV = \[([\s\S]*?)\n\]/) || [])[1] || '';
    NAV = [...navBlock.matchAll(/\("([\w-]+\.html)",\s*"(\w+)",\s*"([^"]+)"\)/g)].map((m) => ({ datei: m[1], key: m[2], name: m[3] }));
    const fuss = (py.match(/FOOTER = f'''([\s\S]*?)'''/) || [])[1] || '';
    FUSS = new Set([...fuss.matchAll(/href="([\w-]+\.html)/g)].map((m) => m[1]));
    const crumbBlock = (py.match(/CRUMBS = \{([\s\S]*?)\n\}/) || [])[1] || '';
    CRUMBS = Object.fromEntries([...crumbBlock.matchAll(/"([\w-]+\.html)":\s*\("([^"]+)"/g)].map((m) => [m[1], m[2]]));
    const prodBlock = (py.match(/PRODUCT_LD = \{([\s\S]*?)\n\}/) || [])[1] || '';
    GESCHUETZT = new Set(['index.html', 'impressum.html', 'datenschutz.html', ...NAV.map((n) => n.datei), ...[...prodBlock.matchAll(/"([\w-]+\.html)":/g)].map((m) => m[1])]);
  }
  function iconSvg(name, cls, tok) {
    return `<svg data-tok="${esc(tok)}" contenteditable="false"${cls ? ` class="${esc(cls)}"` : ''} viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;
  }
  function zuVorschau(body) {
    return body
      .replace(/\{\{icon:(\w+)(?::([\w-]+))?\}\}/g, (m, n, cls) => iconSvg(n, cls, m))
      .replace(/\{\{\*\}\}/g, '<sup data-tok="{{*}}" contenteditable="false" class="vw-stern" title="Hinweis-Sternchen zu Schall- und Brandwerten">*</sup>')
      .replace(/\{\{(chart|layers):([\w+]+)\}\}/g, (m, art, was) => `<div data-tok="${m}" contenteditable="false" class="vw-platzhalter">${art === 'chart' ? 'Diagramm' : 'Schichtaufbau'} „${was}“, wird beim Veröffentlichen eingesetzt</div>`);
  }
  function ausVorschau(main) {
    const k = main.cloneNode(true);
    k.querySelectorAll('[data-vw-ui]').forEach((e) => e.remove());
    k.querySelectorAll('[data-tok]').forEach((e) => e.replaceWith(e.ownerDocument.createTextNode(e.getAttribute('data-tok'))));
    k.querySelectorAll('[contenteditable]').forEach((e) => e.removeAttribute('contenteditable'));
    k.querySelectorAll('.vw-sel').forEach((e) => { e.classList.remove('vw-sel'); if (!e.classList.length) e.removeAttribute('class'); });
    k.querySelectorAll('[data-vw-zu]').forEach((e) => { e.removeAttribute('open'); e.removeAttribute('data-vw-zu'); });
    k.querySelectorAll('[data-vw-src]').forEach((e) => { e.setAttribute('src', e.getAttribute('data-vw-src')); e.removeAttribute('data-vw-src'); });
    k.querySelectorAll('b, i').forEach((e) => {
      const n = e.ownerDocument.createElement(e.tagName === 'B' ? 'strong' : 'em');
      n.append(...e.childNodes); e.replaceWith(n);
    });
    return k.innerHTML.replace(/ /g, '&nbsp;').replace(/ (data-[\w-]+|hidden|open)=""/g, ' $1').trim();
  }
  function parseMain(body) {
    const d = new DOMParser().parseFromString(`<main>${zuVorschau(body)}</main>`, 'text/html');
    return d.querySelector('main');
  }

  // ---------------------------------------------------------------- Zustand
  const Z = {
    backend: null, seiten: [], wl: {}, dateien: new Set(), aktuell: null, modus: 'visuell',
    geaendert: false, metaEntwurf: null, blobs: new Map(), auswahl: null, baustatusSeit: 0, verlaufHinweis: null,
  };
  const pfadVon = (datei) => PFAD_SEITEN + datei;

  async function ladeAlles() {
    const shas = await Z.backend.baum();
    const pfade = [...shas.keys()];
    Z.dateien = new Set(pfade.filter((p) => p.startsWith(KONFIG.ziel + '/assets/')).map((p) => p.slice(KONFIG.ziel.length + 1)));
    liesBuildInfos(await Z.backend.lies(PFAD_BUILD));
    Z.wl = shas.has(PFAD_WL) ? JSON.parse(await Z.backend.lies(PFAD_WL) || '{}') : {};
    const seitenPfade = pfade.filter((p) => p.startsWith(PFAD_SEITEN) && p.endsWith('.html') && !p.slice(PFAD_SEITEN.length).includes('/'));
    Z.seiten = await Promise.all(seitenPfade.map(async (p) => {
      const text = await Z.backend.lies(p);
      return { datei: p.slice(PFAD_SEITEN.length), sha: shas.get(p), text, ...zerlege(text) };
    }));
    pruefeAlle();
  }

  function pruefeAlle() {
    Z.seiten.sort((a, b) => (a.datei === 'index.html' ? -1 : b.datei === 'index.html' ? 1 : a.datei.localeCompare(b.datei)));
    Z.seiten.forEach((s) => {
      s.entwurf = istJa(s.meta.entwurf);
      s.main = parseMain(s.body);
      s.links = new Set(NaturPruefung.interneLinks(s.main).map((l) => l.datei).filter(Boolean));
      s.ids = new Set([...s.main.querySelectorAll('[id]')].map((e) => e.id));
    });
    Z.seiten.forEach((s) => { s.ergebnis = pruefeSeite(s, s.meta, s.main); });
    zeigeListe();
  }
  const istJa = (v) => /^(ja|1|true)$/i.test(String(v || ''));
  function pruefeSeite(s, meta, main) {
    return NaturPruefung.pruefen({
      datei: s.datei, meta, main, seiten: Z.seiten, dateien: Z.dateien, weiterleitungen: Z.wl,
      navDateien: new Set([...NAV.map((n) => n.datei), ...FUSS]),
    });
  }
  const seiteName = (s) => (s.meta.title || s.datei).split(' · ')[0];
  const kurzName = (s) => s.meta.crumb || CRUMBS[s.datei] || seiteName(s);

  // ---------------------------------------------------------------- Seitenliste
  function zeigeListe() {
    const q = $('#suche').value.trim().toLowerCase();
    const ul = $('#liste'); ul.replaceChildren();
    Z.seiten.filter((s) => !q || (s.datei + ' ' + s.meta.title).toLowerCase().includes(q)).forEach((s) => {
      const st = s.ergebnis ? s.ergebnis.stufe : '';
      ul.append(el('li', {}, el('button', {
        type: 'button', 'aria-current': Z.aktuell && Z.aktuell.datei === s.datei ? 'true' : 'false', onclick: () => oeffne(s.datei),
        title: s.ergebnis ? `Prüfung: ${s.ergebnis.wertung} von 100` : '',
      }, el('span', { class: 'punkt punkt--' + st, 'aria-label': st === 'ok' ? 'gut' : st === 'warn' ? 'Hinweise' : 'Fehler' }),
      el('span', { class: 'name', text: seiteName(s) }),
      el('span', { class: 'datei' }, s.datei, s.entwurf ? el('span', { class: 'marke', text: 'Entwurf' }) : null))));
    });
  }

  // ---------------------------------------------------------------- Editor
  const VORSCHAU_CSS = `
    .reveal{opacity:1!important;transform:none!important}
    html{scroll-behavior:auto}
    [contenteditable="true"]{outline:none;cursor:text;border-radius:3px}
    [contenteditable="true"]:hover{box-shadow:0 0 0 1px rgba(30,69,48,.3)}
    [contenteditable="true"]:focus{box-shadow:0 0 0 2px #E0A526}
    .vw-sel{outline:2px dashed #1E4530!important;outline-offset:4px}
    .vw-stern{color:#B7791F;font-weight:700;cursor:default}
    .vw-platzhalter{border:2px dashed #B6AE9A;border-radius:12px;padding:48px 16px;text-align:center;color:#6b6556;background:rgba(182,174,154,.12);font:14px Asap,Arial,sans-serif}
    .vw-leiste{position:absolute;z-index:9999;display:flex;flex-wrap:wrap;gap:2px;align-items:center;background:#1F2A23;padding:4px;border-radius:8px;box-shadow:0 6px 18px rgba(0,0,0,.25);font:13px/1.2 Asap,Arial,sans-serif;max-width:calc(100vw - 16px)}
    .vw-leiste button{border:0;background:transparent;color:#fff;padding:5px 8px;border-radius:5px;cursor:pointer;font:inherit}
    .vw-leiste button:hover{background:rgba(255,255,255,.16)}
    .vw-leiste button[aria-pressed=true]{background:#E0A526;color:#1F2A23}
    .vw-leiste .vw-trenn{width:1px;height:18px;background:rgba(255,255,255,.25);margin:0 3px}
    main img{cursor:pointer}`;
  const EDITIERBAR = 'h1,h2,h3,h4,h5,h6,p,li,figcaption,summary,td,th,dt,dd,blockquote,caption,a.nt-btn,a.site-link-arrow,span.site-chip,span.site-product__tag';
  const ELEMENTE = 'details, li, tr, .nt-panel__item, .site-product, figure, .site-split, .site-specs-card, .site-cta, .site-faq, .nt-panel, .site-article__actions, .site-tile-links, p, h2, h3, h4, h5, ul, ol';
  const NAMEN = [['details', 'Frage'], ['li', 'Listenpunkt'], ['tr', 'Tabellenzeile'], ['.nt-panel__item', 'Kachel'], ['.site-product', 'Karte'],
    ['figure', 'Bild'], ['.site-split', 'Bild und Text'], ['.site-specs-card', 'Tabelle'], ['.site-cta', 'Beratung'], ['.site-faq', 'Fragen'],
    ['.nt-panel', 'Kacheln'], ['.site-article__actions', 'Knöpfe'], ['.site-tile-links', 'Links'], ['p', 'Absatz'], ['h2,h3,h4,h5', 'Überschrift'], ['ul,ol', 'Liste']];
  const nameVon = (e) => (NAMEN.find(([s]) => e.matches(s)) || [, 'Element'])[1];
  const TEXTRAUM = '.site-prose, .site-article, .site-split__text, .site-cta__text, .site-sec__head, .site-faq, .nt-hero__text';

  const vorschau = () => $('#vorschau');
  const vdoc = () => vorschau().contentDocument;
  const vmain = () => vdoc() && vdoc().querySelector('main');

  async function oeffne(datei, { ohneNachfrage } = {}) {
    if (!ohneNachfrage && Z.geaendert && !confirm('Es gibt ungespeicherte Änderungen. Trotzdem wechseln und verwerfen?')) return;
    const s = Z.seiten.find((x) => x.datei === datei);
    if (!s) return;
    Z.aktuell = s; Z.metaEntwurf = { ...s.meta }; Z.geaendert = false; Z.auswahl = null; Z.verlaufHinweis = null;
    $('#leer').hidden = true; $('#editor').hidden = false; $('#pruefleiste').hidden = false;
    $('#statistik').hidden = true; $('#arbeitsflaeche').classList.remove('arbeitsflaeche--breit'); $('#besucher').setAttribute('aria-pressed', 'false');
    $('#ed-datei').textContent = s.datei + (GESCHUETZT.has(s.datei) ? ' · Hauptseite' : '');
    $('#umbenennen').disabled = $('#loeschen').disabled = GESCHUETZT.has(s.datei);
    $('#umbenennen').title = $('#loeschen').title = GESCHUETZT.has(s.datei) ? 'Hauptseiten sind im Menü und im Build fest eingetragen. Umbenennen oder Löschen bitte über Claude.' : '';
    $('#code').value = s.body;
    fuelleMetaFelder();
    setzeModus(Z.modus === 'versionen' ? 'visuell' : Z.modus, true);
    zeigeHinweisband();
    markiereGeaendert(false);
    zeigeListe();
  }

  function zeigeVorschau(body) {
    const theme = Z.metaEntwurf.theme || 'natur';
    const css = ['fonts', 'natura-tokens', 'natura-komponenten', 'site'].map((n) => `<link rel="stylesheet" href="assets/css/${n}.css">`).join('');
    const html = `<!doctype html><html lang="de" data-theme="${esc(theme)}"><head><meta charset="utf-8"><base href="${esc(SITE_BASE)}">${css}<style>${VORSCHAU_CSS}</style></head><body class="nt-root"><main id="inhalt">${zuVorschau(body)}</main></body></html>`;
    const f = vorschau();
    f.onload = () => richteVorschauEin();
    f.srcdoc = html;
  }

  function richteVorschauEin() {
    const doc = vdoc(), main = vmain();
    if (!main) return;
    main.querySelectorAll('img').forEach(blobErsatz);
    bearbeitbarMachen(main);
    doc.addEventListener('click', vorschauKlick, true);
    doc.addEventListener('input', () => geaendert());
    doc.addEventListener('keydown', tastatur);
    doc.addEventListener('keydown', (e) => { if (e.key === 'F1') { e.preventDefault(); window.NaturHilfe && NaturHilfe.oeffnen(); } });
    doc.addEventListener('paste', (e) => {
      e.preventDefault();
      doc.execCommand('insertText', false, (e.clipboardData.getData('text/plain') || '').replace(/\s*\n\s*/g, ' '));
    });
    doc.defaultView.addEventListener('scroll', () => positioniereLeiste());
    aktualisierePruefung();
  }
  function blobErsatz(img) {
    const src = img.getAttribute('data-vw-src') || img.getAttribute('src');
    if (Z.blobs.has(src)) { img.setAttribute('data-vw-src', src); img.setAttribute('src', Z.blobs.get(src)); }
  }
  function bearbeitbarMachen(wurzel) {
    // Fragen zum Bearbeiten aufklappen; beim Speichern wieder zu
    [...(wurzel.matches && wurzel.matches('details') ? [wurzel] : []), ...wurzel.querySelectorAll('details')].forEach((d) => {
      if (!d.open) { d.open = true; d.setAttribute('data-vw-zu', ''); }
    });
    const kandidaten = [...(wurzel.matches && wurzel.matches(EDITIERBAR) ? [wurzel] : []), ...wurzel.querySelectorAll(EDITIERBAR)];
    kandidaten.forEach((e) => {
      if (e.closest('[data-vw-ui]') || e.querySelector(EDITIERBAR)) return;
      if (e.parentElement && e.parentElement.closest('[contenteditable="true"]')) return;
      e.setAttribute('contenteditable', 'true');
    });
  }

  function vorschauKlick(e) {
    if (e.target.closest('[data-vw-ui]')) return;
    const a = e.target.closest('a');
    if (a) e.preventDefault();
    if (e.target.tagName === 'IMG') { e.preventDefault(); waehle(e.target.closest('figure') || e.target); bildDialog({ ersetzen: e.target }); return; }
    if (e.target.closest('summary')) e.preventDefault();
    const ziel = e.target.closest(ELEMENTE);
    if (ziel && vmain().contains(ziel)) waehle(ziel);
    else { const sek = abschnittVon(e.target); if (sek) waehle(sek); }
  }
  function abschnittVon(n) {
    const main = vmain(); let e = n.nodeType === 1 ? n : n.parentElement;
    while (e && e.parentElement && e.parentElement !== main) e = e.parentElement;
    return e && e.parentElement === main ? e : null;
  }

  // Auswahl mit schwebender Leiste
  function waehle(e) {
    const main = vmain();
    main.querySelectorAll('.vw-sel').forEach((x) => x.classList.remove('vw-sel'));
    Z.auswahl = e; e.classList.add('vw-sel');
    baueLeiste();
  }
  function baueLeiste() {
    const doc = vdoc(), e = Z.auswahl;
    doc.querySelectorAll('.vw-leiste').forEach((x) => x.remove());
    if (!e || !e.isConnected) return;
    const sek = abschnittVon(e);
    const istSek = e === sek;
    const knopf = (text, fn, titel, gedrueckt) => {
      const b = doc.createElement('button'); b.type = 'button'; b.textContent = text; if (titel) b.title = titel;
      if (gedrueckt != null) b.setAttribute('aria-pressed', gedrueckt);
      b.addEventListener('mousedown', (ev) => ev.preventDefault());
      b.addEventListener('click', (ev) => { ev.preventDefault(); ev.stopPropagation(); fn(); });
      return b;
    };
    const trenn = () => { const t = doc.createElement('span'); t.className = 'vw-trenn'; return t; };
    const l = doc.createElement('div'); l.className = 'vw-leiste'; l.setAttribute('data-vw-ui', ''); l.setAttribute('contenteditable', 'false');
    if (sek && !istSek) l.append(knopf('Abschnitt', () => waehle(sek), 'Ganzen Abschnitt markieren', false));
    l.append(knopf(istSek ? 'Abschnitt' : nameVon(e), () => {}, null, true), trenn());
    l.append(knopf('↑', () => verschiebe(e, -1), 'Nach oben'), knopf('↓', () => verschiebe(e, 1), 'Nach unten'),
      knopf('Duplizieren', () => dupliziere(e)), knopf('Löschen', () => entferne(e)));
    if (!istSek && e.closest(TEXTRAUM) && e.matches('p, h2, h3, h4, h5, ul, ol, figure, .site-specs-card')) {
      l.append(trenn(), knopf('+ Absatz', () => fuegeEin(e, 'absatz')), knopf('+ Überschrift', () => fuegeEin(e, 'ueberschrift')), knopf('+ Liste', () => fuegeEin(e, 'liste')));
    }
    if (istSek) l.append(trenn(), knopf('+ Baustein darunter', () => bausteinDialog()));
    doc.body.append(l);
    positioniereLeiste();
  }
  function positioniereLeiste() {
    const doc = vdoc(); if (!doc) return;
    const l = doc.querySelector('.vw-leiste'), e = Z.auswahl;
    if (!l || !e || !e.isConnected) return;
    const r = e.getBoundingClientRect(), win = doc.defaultView;
    l.style.top = Math.max(win.scrollY + 4, r.top + win.scrollY - l.offsetHeight - 8) + 'px';
    l.style.left = Math.max(8, Math.min(r.left + win.scrollX, win.scrollX + doc.documentElement.clientWidth - l.offsetWidth - 8)) + 'px';
  }
  function verschiebe(e, richtung) {
    const ziel = richtung < 0 ? e.previousElementSibling : e.nextElementSibling;
    if (!ziel || ziel.hasAttribute('data-vw-ui')) return;
    if (richtung < 0) ziel.before(e); else ziel.after(e);
    geaendert(); baueLeiste(); e.scrollIntoView({ block: 'nearest' });
  }
  function dupliziere(e) {
    const k = e.cloneNode(true); k.classList.remove('vw-sel'); e.after(k); waehle(k); geaendert();
  }
  function entferne(e) {
    if (e.matches('h1') || e.querySelector('h1')) { if (!confirm('Dieser Teil enthält die Hauptüberschrift (H1). Trotzdem löschen?')) return; }
    const naechstes = e.nextElementSibling && !e.nextElementSibling.hasAttribute('data-vw-ui') ? e.nextElementSibling : e.previousElementSibling;
    e.remove(); Z.auswahl = null; vdoc().querySelectorAll('.vw-leiste').forEach((x) => x.remove());
    if (naechstes && vmain().contains(naechstes)) waehle(naechstes);
    geaendert();
  }

  // Tastatur im Text: Enter = neuer Absatz, Umschalt+Enter = Zeilenumbruch
  function tastatur(ev) {
    const doc = vdoc(), sel = doc.getSelection();
    const host = sel.anchorNode && (sel.anchorNode.nodeType === 1 ? sel.anchorNode : sel.anchorNode.parentElement).closest('[contenteditable="true"]');
    if (!host) return;
    if (ev.key === ' ' && host.tagName === 'SUMMARY') { ev.preventDefault(); doc.execCommand('insertText', false, ' '); return; }
    if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 's') { ev.preventDefault(); speichern(); return; }
    if (ev.key === 'Enter' && ev.shiftKey) { ev.preventDefault(); doc.execCommand('insertLineBreak'); return; }
    if (ev.key === 'Enter') {
      ev.preventDefault();
      if (!/^(P|LI|H[1-6])$/.test(host.tagName)) { doc.execCommand('insertLineBreak'); return; }
      const r = sel.getRangeAt(0); r.deleteContents();
      const rest = doc.createRange(); rest.setStart(r.endContainer, r.endOffset); rest.setEndAfter(host.lastChild || host);
      const inhalt = rest.extractContents();
      const neu = doc.createElement(host.tagName === 'LI' ? 'li' : 'p');
      neu.append(inhalt);
      host.after(neu); neu.setAttribute('contenteditable', 'true'); neu.focus();
      const c = doc.createRange(); c.setStart(neu, 0); c.collapse(true); sel.removeAllRanges(); sel.addRange(c);
      geaendert(); return;
    }
    if (ev.key === 'Backspace' && host.textContent === '' && !host.querySelector('img,[data-tok]') && /^(P|LI)$/.test(host.tagName)) {
      const vor = host.previousElementSibling;
      if (vor && vor.isContentEditable) {
        ev.preventDefault(); host.remove(); vor.focus();
        const c = doc.createRange(); c.selectNodeContents(vor); c.collapse(false); sel.removeAllRanges(); sel.addRange(c); geaendert();
      }
    }
  }

  function aktuellerBody() {
    const m = Z.modus === 'visuell' ? vmain() : null;
    return m ? ausVorschau(m) : $('#code').value.trim();
  }

  function setzeModus(modus, neuLaden) {
    const vorher = Z.modus;
    if (!neuLaden && vorher === modus) return;
    if (!neuLaden && vorher === 'visuell' && vmain()) $('#code').value = aktuellerBody();
    Z.modus = modus;
    document.querySelectorAll('.reiter__btn').forEach((b) => b.setAttribute('aria-selected', b.dataset.modus === modus));
    vorschau().hidden = modus !== 'visuell'; $('#code').hidden = modus !== 'code'; $('#versionen').hidden = modus !== 'versionen';
    $('#werkzeuge').style.visibility = modus === 'visuell' ? 'visible' : 'hidden';
    if (modus === 'visuell') zeigeVorschau($('#code').value);
    if (modus === 'code') aktualisierePruefung();
    if (modus === 'versionen') zeigeVersionen();
  }

  const pruefEntprellt = entprellt(() => aktualisierePruefung(), 350);
  function geaendert() { markiereGeaendert(true); pruefEntprellt(); positioniereLeiste(); }
  function markiereGeaendert(ja) {
    Z.geaendert = ja;
    const b = $('#speichern');
    b.disabled = !ja;
    b.textContent = Z.metaEntwurf && istJa(Z.metaEntwurf.entwurf) ? 'Entwurf speichern' : 'Veröffentlichen';
  }

  // ---------------------------------------------------------------- Seiteneinstellungen und Prüfung
  function fuelleMetaFelder() {
    const m = Z.metaEntwurf;
    const nav = $('#m-nav'); nav.replaceChildren(el('option', { value: '', text: 'keiner' }),
      ...NAV.map((n) => el('option', { value: n.key, text: n.name })), el('option', { value: 'impressum', text: 'Impressum' }), el('option', { value: 'datenschutz', text: 'Datenschutz' }));
    const par = $('#m-parent'); par.replaceChildren(el('option', { value: '', text: 'Startseite' }),
      ...Z.seiten.filter((s) => s.datei !== Z.aktuell.datei && s.datei !== 'index.html').map((s) => el('option', { value: s.datei, text: seiteName(s) })));
    document.querySelectorAll('[data-meta]').forEach((f) => {
      const k = f.dataset.meta;
      if (f.type === 'checkbox') f.checked = istJa(m[k]);
      else f.value = m[k] || (k === 'crumb' ? (CRUMBS[Z.aktuell.datei] || '') : '');
    });
    if (!m.parent && CRUMBS[Z.aktuell.datei]) {
      const herkunft = Z.aktuell.datei.startsWith('ratgeber-') ? 'ratgeber.html' : ['akustiksegel.html', 'wandabsorber.html'].includes(Z.aktuell.datei) ? 'produkte.html' : '';
      par.value = herkunft;
    }
    zaehler();
  }
  function metaGeaendert(f) {
    const k = f.dataset.meta;
    if (f.type === 'checkbox') { if (f.checked) Z.metaEntwurf[k] = 'ja'; else delete Z.metaEntwurf[k]; }
    else Z.metaEntwurf[k] = f.value;
    zaehler(); markiereGeaendert(true); pruefEntprellt();
  }
  function zaehler() {
    const t = ($('#m-title').value || '').length, d = ($('#m-desc').value || '').length;
    const zt = $('#z-title'), zd = $('#z-desc');
    zt.textContent = t + ' / 60'; zt.className = 'zaehler ' + (t > 60 || t < 30 ? 'warn' : 'ok');
    zd.textContent = d + ' / 160'; zd.className = 'zaehler ' + (d > 160 || d < 110 ? 'warn' : 'ok');
  }
  function aktualisierePruefung() {
    if (!Z.aktuell) return;
    const main = Z.modus === 'visuell' && vmain() ? vmain() : parseMain($('#code').value);
    const erg = pruefeSeite(Z.aktuell, Z.metaEntwurf, main);
    const w = $('#wertung'); w.textContent = erg.wertung + ' / 100'; w.className = 'wertung ' + (erg.stufe === 'ok' ? '' : erg.stufe);
    const box = $('#pruefung'); box.replaceChildren();
    const gruppen = [...new Set(erg.punkte.map((p) => p.gruppe))];
    const rang = { fehler: 0, warn: 1, info: 2, ok: 3 };
    gruppen.forEach((g) => {
      const pk = erg.punkte.filter((p) => p.gruppe === g).sort((a, b) => rang[a.stufe] - rang[b.stufe]);
      box.append(el('div', { class: 'gruppe' }, el('h4', { text: g }), ...pk.map((p) => el('div', { class: 'pruefpunkt pruefpunkt--' + p.stufe },
        el('span', { class: 'punkt punkt--' + p.stufe }), el('div', {}, p.text, p.detail ? el('small', { text: p.detail }) : null)))));
    });
    // Google-Vorschau
    const titel = Z.metaEntwurf.title || '', desc = Z.metaEntwurf.desc || '';
    $('#google').replaceChildren(
      el('div', { class: 'google__url', text: 'natur-akustik.at' + (Z.aktuell.datei === 'index.html' ? '' : ' › ' + Z.aktuell.datei.replace('.html', '')) }),
      el('div', { class: 'google__titel', text: titel.length > 60 ? titel.slice(0, 58) + ' …' : titel || '(kein Titel)' }),
      el('div', { class: 'google__text', text: desc.length > 158 ? desc.slice(0, 155) + ' …' : desc || '(keine Beschreibung: Google wählt selbst einen Ausschnitt)' }));
    const h1 = main.querySelector('h1');
    $('#ed-titel').textContent = h1 ? h1.textContent.trim() : seiteName(Z.aktuell);
  }

  function zeigeHinweisband() {
    const s = Z.aktuell, band = $('#hinweisband');
    band.replaceChildren(); band.hidden = true;
    if (Z.verlaufHinweis) {
      band.hidden = false;
      band.append(el('span', { text: `Ältere Fassung vom ${datumText(Z.verlaufHinweis)} geladen. Mit „Veröffentlichen“ wird sie wiederhergestellt.` }),
        el('button', { class: 'btn btn--klein', type: 'button', onclick: () => oeffne(s.datei, { ohneNachfrage: true }) }, 'Verwerfen'));
      return;
    }
    if (s.entwurf) {
      band.hidden = false; band.append(el('span', { text: 'Entwurf: Diese Seite ist noch nicht online. Zum Veröffentlichen rechts „Entwurf“ abwählen und speichern.' }));
      return;
    }
    const eltern = Z.seiten.find((x) => x.datei === (s.meta.parent || ''));
    const verlinkt = Z.seiten.some((x) => x.datei !== s.datei && x.links && x.links.has(s.datei));
    if (eltern && !verlinkt && /class="site-products"/.test(eltern.body)) {
      band.hidden = false;
      band.append(el('span', { text: `Noch keine Seite verlinkt hierher. Auf „${kurzName(eltern)}“ eine Karte zu dieser Seite ergänzen?` }),
        el('button', { class: 'btn btn--primaer btn--klein', type: 'button', onclick: () => karteErgaenzen(s, eltern) }, 'Karte ergänzen'));
    }
  }

  // ---------------------------------------------------------------- Speichern
  async function speichern() {
    const s = Z.aktuell;
    if (!s || !Z.geaendert) return;
    const btn = $('#speichern'); btn.disabled = true; btn.textContent = 'Speichert …';
    try {
      await Z.backend.baum();
      const shaJetzt = Z.backend.shas.get(pfadVon(s.datei));
      if (shaJetzt && shaJetzt !== s.sha && !confirm('Diese Seite wurde inzwischen an anderer Stelle geändert (z. B. von Claude). Trotzdem mit deiner Fassung überschreiben?')) { markiereGeaendert(true); return; }
      const body = aktuellerBody();
      const text = setzeZusammen(Z.metaEntwurf, body);
      const war = s.entwurf, wird = istJa(Z.metaEntwurf.entwurf);
      await Z.backend.speichere([{ pfad: pfadVon(s.datei), text }], `Verwaltung: ${s.datei} ${wird ? 'als Entwurf gespeichert' : war ? 'veröffentlicht' : 'aktualisiert'}`);
      Object.assign(s, { text, sha: Z.backend.shas.get(pfadVon(s.datei)), ...zerlege(text) });
      $('#code').value = s.body;
      Z.verlaufHinweis = null;
      pruefeAlle(); markiereGeaendert(false); zeigeHinweisband(); aktualisierePruefung();
      meldung(wird ? 'Entwurf gespeichert.' : 'Gespeichert. Die Website wird jetzt gebaut.');
      if (!wird || war !== wird) starteBaustatus();
    } catch (e) {
      markiereGeaendert(true); meldung('Speichern fehlgeschlagen: ' + e.message, true);
    }
  }

  let statusTimer;
  function starteBaustatus() {
    Z.baustatusSeit = Date.now();
    clearTimeout(statusTimer);
    const box = $('#baustatus');
    const runde = async (n) => {
      const st = await Z.backend.baustatus(Z.baustatusSeit);
      box.replaceChildren();
      if (Z.backend.name === 'lokal') {
        box.append(st.zustand === 'fehler' ? el('span', { text: 'Lokaler Bau fehlgeschlagen, siehe Konsole von verwaltung_lokal.py' }) : el('span', { text: 'Lokal gebaut. Hochladen mit vorschau_hochladen.py' }));
        return;
      }
      const link = st.url ? el('a', { href: st.url, target: '_blank', rel: 'noopener', text: 'Details' }) : null;
      if (st.zustand === 'fertig') {
        box.append(el('span', { class: 'punkt punkt--ok' }), 'Gebaut. In etwa einer Minute online. ',
          el('a', { href: SITE_BASE + (Z.aktuell ? Z.aktuell.datei : ''), target: '_blank', rel: 'noopener', text: 'Ansehen' }));
        return;
      }
      if (st.zustand === 'fehler') { box.append(el('span', { class: 'punkt punkt--fehler' }), 'Bau fehlgeschlagen. ', link); return; }
      if (st.zustand === 'unbekannt') { box.append('Gespeichert. Online in 1 bis 3 Minuten.'); return; }
      box.append(el('span', { class: 'punkt punkt--warn' }), st.zustand === 'laeuft' ? 'Website wird gebaut … ' : 'Bau startet … ', link);
      if (n < 60) statusTimer = setTimeout(() => runde(n + 1), 6000);
    };
    runde(0);
  }

  // ---------------------------------------------------------------- Versionen
  async function zeigeVersionen() {
    const box = $('#versionen'); box.replaceChildren(el('p', { text: 'Lade Versionen …' }));
    try {
      const liste = await Z.backend.verlauf(pfadVon(Z.aktuell.datei));
      if (!liste.length) { box.replaceChildren(el('p', { text: 'Noch keine früheren Fassungen.' })); return; }
      box.replaceChildren(el('ul', {}, ...liste.map((v, i) => el('li', {},
        el('div', {}, el('b', { text: datumText(v.datum) }), el('small', { text: `${v.text}${v.wer ? ' · ' + v.wer : ''}` })),
        i === 0 ? el('span', { class: 'zaehler', text: 'aktuell' }) : el('button', { class: 'btn btn--klein', type: 'button', onclick: () => ladeVersion(v) }, 'Diese Fassung laden')))));
    } catch (e) { box.replaceChildren(el('p', { text: 'Versionen konnten nicht geladen werden: ' + e.message })); }
  }
  async function ladeVersion(v) {
    if (Z.geaendert && !confirm('Ungespeicherte Änderungen gehen verloren. Fortfahren?')) return;
    const text = await Z.backend.liesVersion(pfadVon(Z.aktuell.datei), v.id);
    const { meta, body } = zerlege(text);
    Z.metaEntwurf = { ...meta }; $('#code').value = body; fuelleMetaFelder();
    Z.verlaufHinweis = v.datum; zeigeHinweisband();
    setzeModus('visuell', true); markiereGeaendert(true);
  }

  // ---------------------------------------------------------------- Bausteine
  const monat = () => new Date().toLocaleDateString('de-AT', { month: 'long', year: 'numeric' });
  const BAUSTEINE = {
    text: { name: 'Text mit Überschrift', info: 'Abschnitt mit Stichwort, Überschrift und Fließtext', html: () => `<section class="site-sec"><div class="wrap">
  <div class="site-sec__head reveal"><div><p class="nt-eyebrow">Stichwort</p><h2 class="h2">Überschrift des Abschnitts</h2><p class="lead site-muted">Ein einleitender Satz zum Abschnitt.</p></div></div>
  <div class="site-prose reveal"><p>Hier steht der Text des Abschnitts.</p></div>
</div></section>` },
    bildtext: { name: 'Bild und Text', info: 'Bild links, Text rechts', bild: true, html: (b) => `<section class="site-sec"><div class="wrap">
  <div class="site-split">
    <div class="site-split__media reveal" data-zoom><img src="${esc(b.src)}" alt="${esc(b.alt)}" loading="lazy"></div>
    <div class="site-split__text reveal">
      <p class="nt-eyebrow">Stichwort</p>
      <h2 class="h2">Überschrift</h2>
      <p>Hier steht der Text zum Bild.</p>
    </div>
  </div>
</div></section>` },
    textbild: { name: 'Text und Bild', info: 'Text links, Bild rechts', bild: true, html: (b) => BAUSTEINE.bildtext.html(b).replace('class="site-split"', 'class="site-split site-split--rev"') },
    kacheln: { name: 'Vorteile-Kacheln', info: 'Vier Kacheln mit Symbol, Titel und kurzem Text', html: () => `<section class="site-sec"><div class="wrap">
  <div class="site-sec__head reveal"><div><p class="nt-eyebrow">Stichwort</p><h2 class="h2">Überschrift</h2></div></div>
  <div class="nt-panel reveal">
    <div class="nt-panel__item"><div class="nt-panel__icon">{{icon:wolle}}</div><h3 class="nt-panel__title">Erster Vorteil</h3><p class="nt-panel__text">Ein bis zwei kurze Sätze.</p></div>
    <div class="nt-panel__item"><div class="nt-panel__icon">{{icon:holz}}</div><h3 class="nt-panel__title">Zweiter Vorteil</h3><p class="nt-panel__text">Ein bis zwei kurze Sätze.</p></div>
    <div class="nt-panel__item"><div class="nt-panel__icon">{{icon:blatt}}</div><h3 class="nt-panel__title">Dritter Vorteil</h3><p class="nt-panel__text">Ein bis zwei kurze Sätze.</p></div>
    <div class="nt-panel__item"><div class="nt-panel__icon">{{icon:hand}}</div><h3 class="nt-panel__title">Vierter Vorteil</h3><p class="nt-panel__text">Ein bis zwei kurze Sätze.</p></div>
  </div>
</div></section>` },
    fragen: { name: 'Häufige Fragen', info: 'Aufklappbare Fragen, erscheinen auch bei Google als FAQ', html: () => `<section class="site-sec"><div class="wrap">
  <p class="nt-eyebrow reveal">Häufige Fragen</p>
  <h2 class="h2 reveal" style="margin-bottom:var(--space-8)">Gut zu wissen</h2>
  <div class="site-faq reveal">
    <details><summary>Erste Frage?</summary><p>Antwort auf die erste Frage.</p></details>
    <details><summary>Zweite Frage?</summary><p>Antwort auf die zweite Frage.</p></details>
    <details><summary>Dritte Frage?</summary><p>Antwort auf die dritte Frage.</p></details>
  </div>
</div></section>` },
    tabelle: { name: 'Tabelle', info: 'Vergleich oder technische Daten', html: () => `<section class="site-sec"><div class="wrap">
  <h2 class="h2 reveal" style="margin-bottom:var(--space-6)">Überschrift der Tabelle</h2>
  ${TABELLE}
</div></section>` },
    beratung: { name: 'Beratung', info: 'Kasten mit Aufforderung zur Anfrage und Bild', bild: true, html: (b) => `<section class="site-sec"><div class="wrap">
  <div class="site-cta reveal">
    <div class="site-cta__text"><p class="nt-eyebrow">Beratung</p><h2 class="h2">Wir planen Ihren Raum</h2><p>Schicken Sie uns einen Grundriss oder ein Foto. Sie bekommen einen Vorschlag für Ihren Raum.</p><a class="nt-btn" href="kontakt.html?anliegen=beratung">Beratung anfragen</a></div>
    <div class="site-cta__media"><img src="${esc(b.src)}" alt="${esc(b.alt)}" loading="lazy"></div>
  </div>
</div></section>` },
    links: { name: 'Weiterführende Links', info: 'Zwei Pfeil-Links zu anderen Seiten', html: () => `<section class="site-sec"><div class="wrap">
  <p class="site-tile-links reveal"><a class="site-link-arrow" href="material.html">Mehr über das Material {{icon:pfeil}}</a><a class="site-link-arrow" href="produkte.html">Alle Produkte im Vergleich {{icon:pfeil}}</a></p>
</div></section>` },
  };
  const TABELLE = `<div class="site-specs-card" style="overflow-x:auto" tabindex="0" role="region" aria-label="Tabelle, seitlich scrollbar">
      <table class="site-specs">
        <thead><tr><th scope="col"></th><th scope="col">Spalte 1</th><th scope="col">Spalte 2</th></tr></thead>
        <tbody>
          <tr><th scope="row">Merkmal</th><td>Wert</td><td>Wert</td></tr>
          <tr><th scope="row">Merkmal</th><td>Wert</td><td>Wert</td></tr>
        </tbody>
      </table>
    </div>`;
  const TEXTBAUSTEINE = {
    absatz: { name: 'Absatz', html: () => '<p>Neuer Absatz.</p>' },
    ueberschrift: { name: 'Zwischenüberschrift', html: (b, im) => (im.closest('.site-article') ? '<h2 class="h3">Zwischenüberschrift</h2>' : '<h3 class="h4">Zwischenüberschrift</h3>') },
    liste: { name: 'Aufzählung', html: () => '<ul><li>Erster Punkt</li><li>Zweiter Punkt</li></ul>' },
    bild: { name: 'Bild mit Unterschrift', bild: true, html: (b) => `<figure><img src="${esc(b.src)}" alt="${esc(b.alt)}" loading="lazy">${b.unterschrift ? `<figcaption>${esc(b.unterschrift)}</figcaption>` : ''}</figure>` },
    tabelle: { name: 'Tabelle', html: () => TABELLE },
    knoepfe: { name: 'Knöpfe', html: () => '<div class="site-article__actions"><a class="nt-btn" href="kontakt.html?anliegen=muster">Muster anfordern</a><a class="nt-btn nt-btn--outline" href="raumakustik.html">Raumakustik berechnen</a></div>' },
  };

  function knotenAus(html) {
    const t = vdoc().createElement('template'); t.innerHTML = zuVorschau(html).trim();
    return [...t.content.children];
  }
  function setzeNach(anker, knoten) {
    let letzter = anker;
    knoten.forEach((k) => { if (letzter) letzter.after(k); else vmain().append(k); letzter = k; bearbeitbarMachen(k); k.querySelectorAll('img').forEach(blobErsatz); });
    if (knoten[0]) { waehle(knoten[0]); knoten[0].scrollIntoView({ block: 'center', behavior: 'smooth' }); }
    geaendert();
  }
  async function fuegeEin(anker, art, bild) {
    const b = TEXTBAUSTEINE[art];
    if (b.bild && !bild) { bild = await bildDialog({ mitUnterschrift: true }); if (!bild) return; }
    setzeNach(anker, knotenAus(b.html(bild, anker)));
  }

  function bausteinDialog() {
    if (Z.modus !== 'visuell') return;
    const auswahl = Z.auswahl && Z.auswahl.isConnected ? Z.auswahl : null;
    const imText = auswahl && auswahl !== abschnittVon(auswahl) && auswahl.closest(TEXTRAUM) ? auswahl : null;
    const sek = auswahl ? abschnittVon(auswahl) : null;
    const d = dialog('Baustein einfügen');
    const karten = (liste, fn) => el('div', { class: 'auswahl' }, ...Object.entries(liste).map(([k, b]) =>
      el('button', { type: 'button', onclick: () => { d.close(); fn(k, b); } }, el('b', { text: b.name }), b.info ? el('small', { text: b.info }) : null)));
    if (imText) {
      d.inhalt.append(el('p', { text: `Im Text, nach dem markierten Element („${nameVon(imText)}“):` }), karten(TEXTBAUSTEINE, (k) => fuegeEin(imText, k)));
    }
    d.inhalt.append(el('p', { text: sek ? 'Neuer Abschnitt nach dem markierten Abschnitt:' : 'Neuer Abschnitt am Seitenende (Tipp: vorher einen Abschnitt anklicken):' }),
      karten(BAUSTEINE, async (k, b) => {
        let bild = STANDARDBILD;
        if (b.bild) { bild = await bildDialog({}); if (!bild) return; }
        setzeNach(sek || vmain().lastElementChild, knotenAus(b.html(bild)));
      }));
    d.aktionen.append(el('button', { class: 'btn', type: 'button', onclick: () => d.close() }, 'Abbrechen'));
    d.zeige();
  }

  // ---------------------------------------------------------------- Dialog-Gerüst
  function dialog(titel) {
    const dlg = el('dialog', {}), inhalt = el('div', {}), aktionen = el('div', { class: 'dlg__aktionen' });
    dlg.append(el('form', { class: 'dlg', method: 'dialog', onsubmit: (e) => e.preventDefault() }, el('h2', { text: titel }), inhalt, aktionen));
    dlg.addEventListener('close', () => setTimeout(() => dlg.remove(), 50));
    document.body.append(dlg);
    return { dlg, inhalt, aktionen, close: () => dlg.close(), zeige: () => dlg.showModal() };
  }
  const feld = (label, eingabe) => [el('label', { for: eingabe.id, text: label }), eingabe];

  // ---------------------------------------------------------------- Bilder
  function bildListe() {
    const alle = [...Z.dateien].filter((p) => /^assets\/img\/(?!logo\/)[^]*\.(jpe?g|png)$/i.test(p));
    return alle.sort();
  }
  function vorschaubild(rel) {
    if (Z.blobs.has(rel)) return Z.blobs.get(rel);
    const w = rel.replace(/\.(jpe?g|png)$/i, '-480.webp');
    return SITE_BASE + (Z.dateien.has(w) ? w : rel);
  }
  function bildDialog({ ersetzen, mitUnterschrift }) {
    return new Promise((fertig) => {
      const d = dialog(ersetzen ? 'Bild ändern' : 'Bild wählen');
      let gewaehlt = ersetzen ? (ersetzen.getAttribute('data-vw-src') || ersetzen.getAttribute('src')) : null;
      let datei = null;
      const suche = el('input', { id: 'b-suche', type: 'search', placeholder: 'Bild suchen, z. B. segel, wolle, creme' });
      const raster = el('div', { class: 'bilder' });
      const zeigeRaster = () => {
        const q = suche.value.toLowerCase();
        raster.replaceChildren(...bildListe().filter((p) => p.includes(q)).map((p) => el('button', {
          type: 'button', 'aria-pressed': p === gewaehlt ? 'true' : 'false', title: p,
          onclick: (e) => { gewaehlt = p; datei = null; raster.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false')); e.currentTarget.setAttribute('aria-pressed', 'true'); },
        }, el('img', { src: vorschaubild(p), alt: '', loading: 'lazy' }), el('span', { text: p.split('/').slice(-2).join('/') }))));
      };
      suche.addEventListener('input', zeigeRaster); zeigeRaster();
      const upload = el('input', { id: 'b-datei', type: 'file', accept: 'image/jpeg,image/png,image/webp' });
      const ordner = el('select', { id: 'b-ordner' },
        el('option', { value: 'produkte', text: 'Echtes Foto (Werkstatt, Produkt, Material)' }),
        el('option', { value: 'stimmung', text: 'KI-Bild: Stimmung (bekommt KI-Etikett)' }),
        el('option', { value: 'referenzen', text: 'KI-Bild: Raum mit Produkt (bekommt KI-Etikett)' }));
      const name = el('input', { id: 'b-name', placeholder: 'dateiname-ohne-endung' });
      upload.addEventListener('change', () => {
        datei = upload.files[0] || null; gewaehlt = null;
        if (datei) name.value = slug(datei.name.replace(/\.[^.]+$/, ''));
        raster.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
      });
      const alt = el('input', { id: 'b-alt', placeholder: 'Was ist auf dem Bild zu sehen?', value: ersetzen ? (ersetzen.getAttribute('alt') || '').replace(/ \(KI-Visualisierung\)$/, '') : '' });
      const unter = el('input', { id: 'b-unter', placeholder: 'optional' });
      d.inhalt.append(suche, raster,
        el('details', {}, el('summary', { text: 'Neues Bild hochladen' }), el('div', { class: 'dlg', style: 'padding:10px 0 0' },
          el('p', { text: 'Wird auf 1600 px Breite verkleinert. Die WebP-Fassungen entstehen beim Veröffentlichen automatisch. Werkstattfotos bitte nur entwickeln und zuschneiden.' }),
          ...feld('Datei', upload), ...feld('Art des Bildes', ordner), ...feld('Dateiname', name))),
        ...feld('Alternativtext (Pflicht, für Screenreader und Google)', alt),
        ...(mitUnterschrift ? feld('Bildunterschrift', unter) : []),
        el('p', { class: 'fehlertext', id: 'b-fehler' }));
      const ok = el('button', { class: 'btn btn--primaer', type: 'button' }, ersetzen ? 'Übernehmen' : 'Einfügen');
      ok.addEventListener('click', async () => {
        const fehler = d.dlg.querySelector('#b-fehler');
        if (!alt.value.trim()) { fehler.textContent = 'Bitte einen Alternativtext eingeben.'; alt.focus(); return; }
        try {
          if (datei) {
            if (!/^[a-z0-9-]+$/.test(name.value)) { fehler.textContent = 'Dateiname nur mit Kleinbuchstaben, Ziffern und Bindestrich.'; return; }
            const rel = `assets/img/${ordner.value}/${name.value}.jpg`;
            if (Z.dateien.has(rel) && !confirm('Ein Bild mit diesem Namen gibt es schon. Ersetzen?')) return;
            ok.disabled = true; ok.textContent = 'Lädt hoch …';
            const { b64, blob } = await verkleinere(datei);
            await Z.backend.speichere([{ pfad: KONFIG.ziel + '/' + rel, b64 }], `Verwaltung: Bild ${rel.split('/').pop()} hochgeladen`);
            Z.blobs.set(rel, URL.createObjectURL(blob)); Z.dateien.add(rel); gewaehlt = rel;
            starteBaustatus();
          }
          if (!gewaehlt) { fehler.textContent = 'Bitte ein Bild wählen oder hochladen.'; return; }
          const ergebnis = { src: gewaehlt, alt: alt.value.trim(), unterschrift: unter.value.trim() };
          if (ersetzen) {
            ersetzen.removeAttribute('data-vw-src'); ersetzen.removeAttribute('srcset'); ersetzen.removeAttribute('width'); ersetzen.removeAttribute('height');
            ersetzen.setAttribute('src', ergebnis.src); ersetzen.setAttribute('alt', ergebnis.alt); blobErsatz(ersetzen); geaendert();
          }
          d.close(); fertig(ergebnis);
        } catch (e) { ok.disabled = false; ok.textContent = 'Einfügen'; fehler.textContent = 'Fehler: ' + e.message; }
      });
      d.aktionen.append(el('button', { class: 'btn', type: 'button', onclick: () => { d.close(); fertig(null); } }, 'Abbrechen'), ok);
      d.dlg.addEventListener('cancel', () => fertig(null));
      d.zeige();
    });
  }
  async function verkleinere(datei) {
    const bmp = await createImageBitmap(datei);
    const f = Math.min(1, 1600 / bmp.width);
    const c = document.createElement('canvas'); c.width = Math.round(bmp.width * f); c.height = Math.round(bmp.height * f);
    const ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); ctx.drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.86));
    const b64 = await new Promise((r) => { const fr = new FileReader(); fr.onload = () => r(fr.result.split(',')[1]); fr.readAsDataURL(blob); });
    return { b64, blob };
  }

  // ---------------------------------------------------------------- Werkzeugleiste
  function textAuswahl() {
    const doc = vdoc(); if (!doc) return null;
    const sel = doc.getSelection();
    if (!sel.rangeCount) return null;
    const n = sel.anchorNode, host = n && (n.nodeType === 1 ? n : n.parentElement).closest('[contenteditable="true"]');
    return host ? { doc, sel, host } : null;
  }
  function fett() {
    const t = textAuswahl(); if (!t) { meldung('Erst Text in der Vorschau markieren.'); return; }
    t.doc.defaultView.focus(); t.doc.execCommand('bold'); geaendert();
  }
  function stern() {
    const t = textAuswahl(); if (!t) { meldung('Erst in der Vorschau hinter den Wert klicken.'); return; }
    t.doc.defaultView.focus();
    const r = t.sel.getRangeAt(0); r.collapse(false);
    const sup = knotenAus('{{*}}')[0]; r.insertNode(sup);
    r.setStartAfter(sup); r.collapse(true); t.sel.removeAllRanges(); t.sel.addRange(r);
    geaendert();
  }
  function linkDialog() {
    const t = textAuswahl(); if (!t) { meldung('Erst den Text markieren, der zum Link werden soll.'); return; }
    const bereich = t.sel.getRangeAt(0).cloneRange();
    const vorhandenerLink = (bereich.startContainer.nodeType === 1 ? bereich.startContainer : bereich.startContainer.parentElement).closest('a');
    const d = dialog(vorhandenerLink ? 'Link ändern' : 'Link setzen');
    const seite = el('select', { id: 'l-seite' }, el('option', { value: '', text: 'Andere Seite der Website wählen' }),
      ...Z.seiten.filter((s) => !s.entwurf).map((s) => el('option', { value: s.datei, text: `${seiteName(s)} (${s.datei})` })));
    const url = el('input', { id: 'l-url', placeholder: 'oder Adresse, z. B. https://www.ziegler-schallschutz.at/akustikplanung/', value: vorhandenerLink ? vorhandenerLink.getAttribute('href') : '' });
    const text = el('input', { id: 'l-text', value: vorhandenerLink ? vorhandenerLink.textContent : bereich.toString() });
    seite.addEventListener('change', () => { if (seite.value) url.value = seite.value; });
    d.inhalt.append(...feld('Ziel', seite), url, ...feld('Linktext (sagt, wohin der Link führt)', text));
    if (vorhandenerLink) d.aktionen.append(el('button', { class: 'btn btn--gefahr', type: 'button', onclick: () => { vorhandenerLink.replaceWith(...vorhandenerLink.childNodes); geaendert(); d.close(); } }, 'Link entfernen'));
    d.aktionen.append(el('button', { class: 'btn', type: 'button', onclick: () => d.close() }, 'Abbrechen'),
      el('button', { class: 'btn btn--primaer', type: 'button', onclick: () => {
        const href = url.value.trim(); if (!href || !text.value.trim()) return;
        const extern = /^https?:/i.test(href);
        const a = vorhandenerLink || t.doc.createElement('a');
        a.setAttribute('href', href); a.textContent = text.value.trim();
        if (extern) { a.setAttribute('target', '_blank'); a.setAttribute('rel', 'noopener'); } else { a.removeAttribute('target'); a.removeAttribute('rel'); }
        if (!vorhandenerLink) { bereich.deleteContents(); bereich.insertNode(a); }
        geaendert(); d.close();
      } }, 'Übernehmen'));
    d.zeige();
  }

  // ---------------------------------------------------------------- Seiten anlegen, umbenennen, löschen
  function neueSeiteDialog() {
    const d = dialog('Neue Seite anlegen');
    let art = 'artikel';
    const arten = { artikel: ['Ratgeber-Artikel', 'Text mit Zwischenüberschriften, erscheint als Artikel bei Google'], info: ['Infoseite', 'Abschnitte mit Überschrift, Text und Beratung'], leer: ['Leere Seite', 'Nur Kopfbereich, Rest mit Bausteinen'] };
    const wahl = el('div', { class: 'auswahl' }, ...Object.entries(arten).map(([k, [n, i]]) => el('button', {
      type: 'button', 'aria-pressed': k === art ? 'true' : 'false',
      onclick: (e) => { art = k; wahl.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', 'false')); e.currentTarget.setAttribute('aria-pressed', 'true'); dateiVorschlag(); if (k === 'artikel') eltern.value = 'ratgeber.html'; },
    }, el('b', { text: n }), el('small', { text: i }))));
    const h1 = el('input', { id: 'n-h1', placeholder: 'z. B. Akustik im Klassenzimmer' });
    const datei = el('input', { id: 'n-datei' });
    const eltern = el('select', { id: 'n-eltern' }, el('option', { value: '', text: 'Startseite' }),
      ...Z.seiten.filter((s) => s.datei !== 'index.html').map((s) => el('option', { value: s.datei, text: seiteName(s) })));
    eltern.value = 'ratgeber.html';
    let dateiAngefasst = false;
    datei.addEventListener('input', () => (dateiAngefasst = true));
    function dateiVorschlag() { if (!dateiAngefasst) datei.value = (art === 'artikel' ? 'ratgeber-' : '') + slug(h1.value) + (h1.value ? '.html' : ''); }
    h1.addEventListener('input', dateiVorschlag);
    const fehler = el('p', { class: 'fehlertext' });
    d.inhalt.append(wahl, ...feld('Hauptüberschrift (H1)', h1), ...feld('Dateiname = Adresse der Seite', datei), ...feld('Liegt unter', eltern),
      el('p', { text: 'Die Seite wird als Entwurf angelegt und ist erst online, wenn du „Entwurf“ abwählst.' }), fehler);
    d.aktionen.append(el('button', { class: 'btn', type: 'button', onclick: () => d.close() }, 'Abbrechen'),
      el('button', { class: 'btn btn--primaer', type: 'button', onclick: async (e) => {
        const name = datei.value.trim().toLowerCase();
        if (!h1.value.trim()) { fehler.textContent = 'Bitte eine Überschrift eingeben.'; return; }
        if (!/^[a-z0-9-]+\.html$/.test(name)) { fehler.textContent = 'Dateiname nur mit Kleinbuchstaben, Ziffern, Bindestrich und .html am Ende.'; return; }
        if (Z.seiten.some((s) => s.datei === name) || Z.wl[name]) { fehler.textContent = 'Diese Adresse ist schon vergeben.'; return; }
        e.currentTarget.disabled = true;
        try {
          const elt = Z.seiten.find((s) => s.datei === eltern.value);
          const titel = h1.value.trim();
          const meta = { title: `${titel} · Natur by ZIEGLER SCHALLSCHUTZ`, desc: '', nav: elt ? (elt.meta.nav || '') : '', crumb: titel, parent: eltern.value, entwurf: 'ja' };
          if (art === 'artikel') meta.datum = new Date().toISOString().slice(0, 10);
          const text = setzeZusammen(meta, vorlage(art, titel, elt));
          await Z.backend.speichere([{ pfad: pfadVon(name), text }], `Verwaltung: neue Seite ${name} (Entwurf)`);
          Z.seiten.push({ datei: name, sha: Z.backend.shas.get(pfadVon(name)), text, ...zerlege(text) });
          pruefeAlle(); d.close(); oeffne(name, { ohneNachfrage: true });
          meldung('Seite als Entwurf angelegt.');
        } catch (err) { e.currentTarget.disabled = false; fehler.textContent = 'Fehler: ' + err.message; }
      } }, 'Anlegen'));
    d.zeige(); h1.focus();
  }
  function vorlage(art, titel, elt) {
    const pfad = elt ? `\n    <p class="site-crumbs"><a href="${esc(elt.datei)}">${esc(kurzName(elt))}</a> / ${esc(titel)}</p>` : '';
    const held = `<section class="nt-hero nt-hero--sub">
  <div class="nt-hero__text">${pfad}
    <p class="nt-eyebrow">${art === 'artikel' ? 'Ratgeber' : 'Natur Akustik'}</p>
    <h1 class="nt-hero__title">${esc(titel)}</h1>
    <p class="nt-hero__lead">Ein bis zwei Sätze, worum es auf dieser Seite geht.</p>
  </div>
  <div class="nt-hero__media"><img src="${STANDARDBILD.src}" alt="${STANDARDBILD.alt}" fetchpriority="high"></div>
</section>`;
    if (art === 'leer') return held;
    if (art === 'artikel') return held + `

<section class="site-sec"><div class="wrap">
  <article class="site-prose site-article content">
    <p class="site-article__meta">Stand ${monat()} · Lesezeit etwa 3 Minuten</p>

    <h2 class="h3">Erste Zwischenüberschrift</h2>
    <p>Hier beginnt der Text. Klicke in die Vorschau, um ihn zu bearbeiten.</p>

    <h2 class="h3">Zweite Zwischenüberschrift</h2>
    <p>Weiterer Text.</p>
    <div class="site-article__actions">
      <a class="nt-btn" href="kontakt.html?anliegen=beratung">Beratung anfragen</a>
      <a class="nt-btn nt-btn--outline" href="raumakustik.html">Raumakustik berechnen</a>
    </div>
  </article>
</div></section>`;
    return held + '\n\n' + BAUSTEINE.text.html() + '\n\n' + BAUSTEINE.beratung.html({ src: 'assets/img/produkte/wolle-creme-ecke.jpg', alt: 'Ecke eines Schafwollfilzes in Creme auf hellgrauem Wollfilz, Nahaufnahme' });
  }

  const linkMuster = (alt) => new RegExp(`(href=")${alt.replace(/[.-]/g, '\\$&')}(?=["#?])`, 'g');
  function eingehendeSeiten(datei) { return Z.seiten.filter((x) => x.datei !== datei && x.links && x.links.has(datei)); }

  function umbenennenDialog() {
    const s = Z.aktuell;
    if (Z.geaendert) { meldung('Bitte erst speichern.', true); return; }
    const d = dialog('Seite umbenennen');
    const neu = el('input', { id: 'u-neu', value: s.datei });
    const rein = eingehendeSeiten(s.datei);
    const fehler = el('p', { class: 'fehlertext' });
    d.inhalt.append(...feld('Neuer Dateiname', neu),
      el('p', { text: `Die alte Adresse ${s.datei} leitet danach automatisch auf die neue weiter, damit Google-Treffer und Lesezeichen nicht ins Leere führen.` }),
      rein.length ? el('p', { text: `Links auf diesen ${rein.length} Seiten werden mit angepasst: ${rein.map((x) => x.datei).join(', ')}` }) : null, fehler);
    d.aktionen.append(el('button', { class: 'btn', type: 'button', onclick: () => d.close() }, 'Abbrechen'),
      el('button', { class: 'btn btn--primaer', type: 'button', onclick: async (e) => {
        const n = neu.value.trim().toLowerCase();
        if (!/^[a-z0-9-]+\.html$/.test(n)) { fehler.textContent = 'Nur Kleinbuchstaben, Ziffern, Bindestrich und .html.'; return; }
        if (n === s.datei) { d.close(); return; }
        if (Z.seiten.some((x) => x.datei === n)) { fehler.textContent = 'Diese Adresse ist schon vergeben.'; return; }
        e.currentTarget.disabled = true;
        try {
          await verschiebeSeite(s, n); d.close();
        } catch (err) { e.currentTarget.disabled = false; fehler.textContent = 'Fehler: ' + err.message; }
      } }, 'Umbenennen'));
    d.zeige();
  }
  async function verschiebeSeite(s, n) {
    const aend = [];
    const meta = { ...s.meta };
    if (!meta.crumb && CRUMBS[s.datei]) meta.crumb = CRUMBS[s.datei];
    if (!meta.parent && s.datei.startsWith('ratgeber-') && CRUMBS[s.datei]) meta.parent = 'ratgeber.html';
    aend.push({ pfad: pfadVon(n), text: setzeZusammen(meta, s.body) }, { pfad: pfadVon(s.datei), loeschen: true });
    Z.seiten.filter((x) => x !== s).forEach((x) => {
      let t = x.text.replace(linkMuster(s.datei), `$1${n}`);
      t = t.replace(new RegExp(`(\\|\\s*parent:\\s*)${s.datei.replace(/[.-]/g, '\\$&')}(?=\\s*(\\||-->))`), `$1${n}`);
      if (t !== x.text) aend.push({ pfad: pfadVon(x.datei), text: t });
    });
    const wl = { ...Z.wl };
    Object.keys(wl).forEach((k) => { if (wl[k] === s.datei) wl[k] = n; });
    wl[s.datei] = n; delete wl[n];
    aend.push({ pfad: PFAD_WL, text: JSON.stringify(wl, null, 2) + '\n' });
    await Z.backend.speichere(aend, `Verwaltung: ${s.datei} umbenannt in ${n}`);
    await ladeAlles(); oeffne(n, { ohneNachfrage: true }); starteBaustatus();
    meldung(`Umbenannt in ${n}. Die alte Adresse leitet weiter.`);
  }

  function loeschenDialog() {
    const s = Z.aktuell;
    const d = dialog(`„${seiteName(s)}“ löschen`);
    const rein = eingehendeSeiten(s.datei);
    const ziel = el('select', { id: 'x-ziel' }, el('option', { value: '', text: 'Keine Weiterleitung (nur bei Entwürfen sinnvoll)' }),
      ...Z.seiten.filter((x) => x !== s && !x.entwurf).map((x) => el('option', { value: x.datei, text: seiteName(x) })));
    ziel.value = s.entwurf ? '' : (s.meta.parent && Z.seiten.some((x) => x.datei === s.meta.parent) ? s.meta.parent : 'index.html');
    d.inhalt.append(el('p', { text: 'Frühere Fassungen bleiben im Verlauf des Repos erhalten. Die Seite lässt sich also wiederherstellen.' }),
      rein.length ? el('p', { text: `Diese Seiten verlinken hierher, die Links zeigen danach auf das Weiterleitungsziel: ${rein.map((x) => x.datei).join(', ')}` }) : null,
      ...feld('Besucher der alten Adresse weiterleiten auf', ziel));
    d.aktionen.append(el('button', { class: 'btn', type: 'button', onclick: () => d.close() }, 'Abbrechen'),
      el('button', { class: 'btn btn--primaer btn--gefahr', style: 'background:var(--fehler);border-color:var(--fehler);color:#fff', type: 'button', onclick: async (e) => {
        if (rein.length && !ziel.value) { alert('Andere Seiten verlinken hierher. Bitte ein Weiterleitungsziel wählen.'); return; }
        e.currentTarget.disabled = true;
        try {
          const aend = [{ pfad: pfadVon(s.datei), loeschen: true }];
          if (ziel.value) {
            const d = s.datei.replace(/[.-]/g, '\\$&');
            Z.seiten.filter((x) => x !== s).forEach((x) => {
              // Karten zu dieser Seite (z. B. auf der Ratgeber-Übersicht) ganz entfernen, Links auf sich selbst auflösen
              let t = x.text.replace(new RegExp(`\\s*<a class="site-product[^"]*" href="${d}"[^>]*>[\\s\\S]*?</a>`, 'g'), '');
              if (x.datei === ziel.value) t = t.replace(new RegExp(`<a [^>]*href="${d}(?:#[^"]*)?"[^>]*>([\\s\\S]*?)</a>`, 'g'), '$1');
              t = t.replace(linkMuster(s.datei), `$1${ziel.value}`);
              if (t !== x.text) aend.push({ pfad: pfadVon(x.datei), text: t });
            });
            const wl = { ...Z.wl, [s.datei]: ziel.value };
            Object.keys(wl).forEach((k) => { if (wl[k] === s.datei) wl[k] = ziel.value; });
            aend.push({ pfad: PFAD_WL, text: JSON.stringify(wl, null, 2) + '\n' });
          }
          await Z.backend.speichere(aend, `Verwaltung: ${s.datei} gelöscht${ziel.value ? ', leitet auf ' + ziel.value + ' weiter' : ''}`);
          Z.aktuell = null; Z.geaendert = false; d.close();
          await ladeAlles();
          $('#editor').hidden = true; $('#pruefleiste').hidden = true; $('#leer').hidden = false;
          meldung('Seite gelöscht.'); starteBaustatus();
        } catch (err) { e.currentTarget.disabled = false; meldung('Löschen fehlgeschlagen: ' + err.message, true); }
      } }, 'Endgültig löschen'));
    d.zeige();
  }

  async function karteErgaenzen(s, eltern) {
    const bild = s.main.querySelector('.nt-hero__media img') || s.main.querySelector('img');
    const lead = s.main.querySelector('.nt-hero__lead');
    const karte = `
    <a class="site-product reveal" href="${esc(s.datei)}">
      <div class="site-product__img"><img src="${esc(bild ? bild.getAttribute('src') : STANDARDBILD.src)}" alt="${esc(bild ? bild.getAttribute('alt') : STANDARDBILD.alt)}" loading="lazy"><span class="site-product__tag">Ratgeber</span></div>
      <div class="site-product__body"><h2 class="h4">${esc(s.meta.crumb || seiteName(s))}</h2><p>${esc(lead ? lead.textContent.trim() : s.meta.desc || '')}</p></div>
    </a>`;
    const text = eltern.text.replace('<div class="site-products">', '<div class="site-products">' + karte);
    try {
      await Z.backend.speichere([{ pfad: pfadVon(eltern.datei), text }], `Verwaltung: Karte für ${s.datei} auf ${eltern.datei} ergänzt`);
      Object.assign(eltern, { text, sha: Z.backend.shas.get(pfadVon(eltern.datei)), ...zerlege(text) });
      pruefeAlle(); zeigeHinweisband(); aktualisierePruefung(); starteBaustatus();
      meldung(`Karte auf „${seiteName(eltern)}“ ergänzt. Text dort bei Bedarf anpassen.`);
    } catch (e) { meldung('Fehler: ' + e.message, true); }
  }

  // ---------------------------------------------------------------- Besucher
  function zeigeStatistik() {
    if (Z.geaendert && !confirm('Es gibt ungespeicherte Änderungen. Trotzdem wechseln und verwerfen?')) return;
    Z.geaendert = false; Z.aktuell = null; Z.auswahl = null;
    $('#leer').hidden = true; $('#editor').hidden = true; $('#pruefleiste').hidden = true;
    $('#statistik').hidden = false; $('#arbeitsflaeche').classList.add('arbeitsflaeche--breit');
    $('#besucher').setAttribute('aria-pressed', 'true');
    zeigeListe();
    NaturStatistik.zeige($('#statistik'), {
      laden: () => Z.backend.statistik(),
      seitenName: (datei) => { const s = Z.seiten.find((x) => x.datei === datei); return s ? seiteName(s) : datei; },
    });
  }

  // ---------------------------------------------------------------- Start
  function verbinde() {
    $('#besucher').addEventListener('click', zeigeStatistik);
    $('#suche').addEventListener('input', zeigeListe);
    $('#neue-seite').addEventListener('click', neueSeiteDialog);
    $('#speichern').addEventListener('click', speichern);
    $('#umbenennen').addEventListener('click', umbenennenDialog);
    $('#loeschen').addEventListener('click', loeschenDialog);
    $('#wz-baustein').addEventListener('click', bausteinDialog);
    $('#wz-bild').addEventListener('click', async () => {
      if (Z.auswahl && Z.auswahl.tagName === 'IMG') return bildDialog({ ersetzen: Z.auswahl });
      const anker = Z.auswahl && Z.auswahl.isConnected ? Z.auswahl : null;
      if (!anker) { meldung('Erst in der Vorschau die Stelle anklicken, nach der das Bild stehen soll.'); return; }
      fuegeEin(anker, 'bild');
    });
    $('#wz-fett').addEventListener('click', fett);
    $('#wz-link').addEventListener('click', linkDialog);
    $('#wz-stern').addEventListener('click', stern);
    $('#wz-breite').addEventListener('click', (e) => {
      const an = e.currentTarget.getAttribute('aria-pressed') !== 'true';
      e.currentTarget.setAttribute('aria-pressed', an); vorschau().classList.toggle('handy', an);
      setTimeout(positioniereLeiste, 250);
    });
    document.querySelectorAll('.reiter__btn').forEach((b) => b.addEventListener('click', () => setzeModus(b.dataset.modus)));
    $('#code').addEventListener('input', () => { markiereGeaendert(true); pruefEntprellt(); });
    document.querySelectorAll('[data-meta]').forEach((f) => f.addEventListener(f.type === 'checkbox' || f.tagName === 'SELECT' ? 'change' : 'input', () => metaGeaendert(f)));
    document.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); speichern(); } });
    window.addEventListener('beforeunload', (e) => { if (Z.geaendert) { e.preventDefault(); e.returnValue = ''; } });
    $('#abmelden').addEventListener('click', () => {
      if (Z.geaendert && !confirm('Ungespeicherte Änderungen verwerfen?')) return;
      sessionStorage.removeItem('natur-token'); localStorage.removeItem('natur-token'); location.reload();
    });
  }

  async function starte(backend) {
    Z.backend = backend;
    $('#anmeldung').hidden = true; $('#oberflaeche').hidden = false;
    if (backend.name === 'lokal') { $('#abmelden').hidden = true; $('#baustatus').textContent = 'Lokaler Modus: Änderungen landen im Ordner NATUR_Website.'; }
    await ladeAlles();
    const start = new URLSearchParams(location.search).get('seite');
    if (start) oeffne(start);
  }

  async function init() {
    verbinde();
    if (['localhost', '127.0.0.1'].includes(location.hostname)) {
      try { const r = await fetch('/api/ping', { cache: 'no-store' }); if (r.ok) { await starte(new LokalBackend()); return; } } catch (e) { /* kein lokaler Server */ }
    }
    const gespeichert = sessionStorage.getItem('natur-token') || localStorage.getItem('natur-token');
    if (gespeichert) {
      try { const b = new GitHubBackend(gespeichert); await b.pruefeZugang(); await starte(b); return; } catch (e) { sessionStorage.removeItem('natur-token'); localStorage.removeItem('natur-token'); }
    }
    $('#anmeldung').hidden = false;
    $('#anmeldung-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const token = $('#token').value.trim(), f = $('#anmeldung-fehler');
      f.textContent = 'Prüfe Zugang …';
      try {
        const b = new GitHubBackend(token); await b.pruefeZugang();
        ($('#merken').checked ? localStorage : sessionStorage).setItem('natur-token', token);
        $('#token').value = ''; f.textContent = '';
        await starte(b);
      } catch (err) { f.textContent = err.status === 401 ? 'Schlüssel ungültig oder abgelaufen.' : 'Anmeldung fehlgeschlagen: ' + err.message; }
    });
  }
  init().catch((e) => meldung('Fehler beim Laden: ' + e.message, true));
})();
