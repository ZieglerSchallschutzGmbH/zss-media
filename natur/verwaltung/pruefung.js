/* Natur Verwaltung: Prüfung einer Seite auf SEO, Barrierefreiheit und Hausregeln.
   Wird für die offene Seite live ausgeführt und für alle anderen Seiten beim Laden (Ampel in der Liste). */
(function () {
  'use strict';

  const FARBEN = ['Origin', 'Creme', 'Stone', 'Wood'];
  // Schall- und Brandwerte, hinter die ein {{*}} gehört
  const WERT = /(α\s*[wWₛs]?\s*(?:=\s*)?\d|\bαw\b|\bNRC\b|Schallabsorber(?:&shy;|­)?klasse|\bKlasse\s+[A-E]\b|\b[A-F]\d?-s\d|\b(?:A1|A2|B1)\b|nicht brennbar)/;
  const ZAHLWERT = /(α|αw|\bNRC\b|\b[A-F]\d?-s\d-d\d|\d\s*dB\b|Klasse\s+[A-E]\b)/;
  const SCHWACHE_LINKTEXTE = /^(hier|mehr|weiter|klicken|link|hier klicken|mehr erfahren|lesen)$/i;
  const GLOBALE_IDS = new Set(['inhalt', 'hinweis-werte']);
  const KURZSEITEN = new Set(['impressum', 'datenschutz', 'kontakt']);
  // Lieferantennamen dürfen nicht auf die Seite. Liste bei Bedarf ergänzen (klein geschrieben).
  const VERBOTEN = [];

  const norm = (s) => (s || '').replace(/[­]/g, '').replace(/\s+/g, ' ').trim();
  const kuerzen = (s, n = 70) => (s.length > n ? s.slice(0, n - 1) + '…' : s);
  const slug = (s) => (s || '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

  function textOhneUi(el) {
    const k = el.cloneNode(true);
    k.querySelectorAll('[data-vw-ui]').forEach((e) => e.remove());
    k.querySelectorAll('[data-tok]').forEach((e) => e.replaceWith(e.ownerDocument.createTextNode(e.getAttribute('data-tok') === '{{*}}' ? '*' : ' ')));
    return norm(k.textContent);
  }

  function interneLinks(main) {
    const out = [];
    main.querySelectorAll('a[href]').forEach((a) => {
      const h = a.getAttribute('href');
      if (/^(https?:|mailto:|tel:|\/\/)/i.test(h)) return;
      const m = h.match(/^([^#?]*)(?:\?[^#]*)?(?:#(.*))?$/);
      out.push({ a, datei: m ? m[1] : h, anker: m && m[2] ? m[2] : '' });
    });
    return out;
  }

  function pruefen(ctx) {
    const { datei, meta, main, seiten, dateien, navDateien, weiterleitungen } = ctx;
    const P = [];
    const add = (stufe, gruppe, text, detail) => P.push({ stufe, gruppe, text, detail });
    const titel = norm(meta.title), desc = norm(meta.desc), kw = norm(meta.keyword);
    const andere = seiten.filter((s) => s.datei !== datei);
    const kurzseite = KURZSEITEN.has(datei.replace('.html', ''));

    // ---------- Suchergebnis ----------
    const G1 = 'Suchergebnis';
    if (!titel) add('fehler', G1, 'Titel fehlt');
    else if (titel.length > 60) add('warn', G1, `Titel ist ${titel.length} Zeichen lang`, 'Google kürzt ab etwa 60 Zeichen. Wichtiges nach vorne.');
    else if (titel.length < 30) add('warn', G1, `Titel ist mit ${titel.length} Zeichen kurz`, '30 bis 60 Zeichen nutzen den Platz im Suchergebnis.');
    else add('ok', G1, `Titellänge passt (${titel.length} Zeichen)`);
    if (!desc) add('fehler', G1, 'Beschreibung fehlt', 'Ohne Beschreibung wählt Google selbst einen Textausschnitt.');
    else if (desc.length > 160) add('warn', G1, `Beschreibung ist ${desc.length} Zeichen lang`, 'Google kürzt ab etwa 155 bis 160 Zeichen.');
    else if (desc.length < 110) add('warn', G1, `Beschreibung ist mit ${desc.length} Zeichen kurz`, '120 bis 160 Zeichen sind ideal.');
    else add('ok', G1, `Beschreibungslänge passt (${desc.length} Zeichen)`);
    if (titel && andere.some((s) => norm(s.meta.title) === titel)) add('fehler', G1, 'Gleicher Titel wie eine andere Seite');
    if (desc && andere.some((s) => norm(s.meta.desc) === desc)) add('fehler', G1, 'Gleiche Beschreibung wie eine andere Seite');
    if (ZAHLWERT.test(titel + ' ' + desc)) add('fehler', G1, 'Messwert in Titel oder Beschreibung', 'Schall- und Brandwerte gehören nicht in Titel und Beschreibung, weil dort kein Hinweis-Sternchen möglich ist.');

    // ---------- Fokus-Suchbegriff ----------
    const G2 = 'Fokus-Suchbegriff';
    const h1s = [...main.querySelectorAll('h1')];
    const ersterAbsatz = [...main.querySelectorAll('p')].map(textOhneUi).find((t) => t.split(' ').length > 8) || '';
    if (!kw) add('info', G2, 'Kein Fokus-Suchbegriff festgelegt', 'Trage rechts oben ein, unter welchem Begriff die Seite gefunden werden soll. Dann prüfe ich, ob er an den wichtigen Stellen steht.');
    else {
      const enthaelt = (s) => {
        const t = norm(s).toLowerCase();
        return kw.toLowerCase().split(' ').filter((w) => w.length > 2).every((w) => t.includes(w.slice(0, Math.max(4, w.length - 2))));
      };
      const zwischen = [...main.querySelectorAll('h2, h3')].map(textOhneUi);
      const stellen = [
        ['im Titel', enthaelt(titel)], ['in der Beschreibung', enthaelt(desc)],
        ['in der Hauptüberschrift (H1)', h1s.some((h) => enthaelt(textOhneUi(h)))],
        ['im ersten Absatz', enthaelt(ersterAbsatz)], ['in einer Zwischenüberschrift', zwischen.some(enthaelt)],
        ['im Dateinamen', slug(kw).split('-').some((w) => w.length > 3 && datei.includes(w.slice(0, 5)))],
      ];
      stellen.forEach(([wo, ja]) => add(ja ? 'ok' : 'warn', G2, `„${kw}“ ${ja ? 'steht' : 'fehlt'} ${wo}`));
      const andereMitKw = andere.filter((s) => norm(s.meta.keyword).toLowerCase() === kw.toLowerCase());
      if (andereMitKw.length) add('warn', G2, 'Gleicher Fokus-Begriff wie ' + andereMitKw.map((s) => s.datei).join(', '), 'Zwei Seiten zum selben Begriff machen sich bei Google Konkurrenz.');
    }

    // ---------- Aufbau und Text ----------
    const G3 = 'Aufbau und Text';
    if (h1s.length === 1) add('ok', G3, 'Genau eine Hauptüberschrift (H1)');
    else add('fehler', G3, h1s.length ? `${h1s.length} Hauptüberschriften (H1)` : 'Hauptüberschrift (H1) fehlt', 'Jede Seite braucht genau eine H1.');
    let vorher = 1, sprung = null;
    main.querySelectorAll('h1, h2, h3, h4, h5, h6').forEach((h) => {
      if (h.closest('[data-vw-ui]')) return;
      const n = +h.tagName[1];
      if (n > vorher + 1 && !sprung) sprung = `H${vorher} → H${n}: „${kuerzen(textOhneUi(h), 40)}“`;
      vorher = n;
    });
    if (sprung) add('warn', G3, 'Überschriften-Ebene übersprungen', sprung + '. Für Screenreader und Google sollten die Ebenen lückenlos sein.');
    else add('ok', G3, 'Überschriften-Ebenen lückenlos');
    const woerter = textOhneUi(main).split(' ').filter((w) => /[a-zäöüß]/i.test(w)).length;
    if (kurzseite) add('info', G3, `${woerter} Wörter`);
    else if (woerter < 300) add('warn', G3, `Nur ${woerter} Wörter Text`, 'Seiten mit weniger als 300 Wörtern haben es bei Google schwer. Ratgeber eher 800 und mehr.');
    else add('ok', G3, `${woerter} Wörter Text`);

    // ---------- Bilder ----------
    const G4 = 'Bilder';
    const imgs = [...main.querySelectorAll('img')].filter((i) => !i.closest('[data-vw-ui]'));
    const ohneAlt = imgs.filter((i) => !i.hasAttribute('alt'));
    const dekorativ = imgs.filter((i) => i.hasAttribute('alt') && !norm(i.getAttribute('alt')));
    if (ohneAlt.length) add('fehler', G4, `${ohneAlt.length} Bild(er) ohne Alternativtext`, ohneAlt.map((i) => (i.getAttribute('data-vw-src') || i.getAttribute('src') || '').split('/').pop()).join(', '));
    else if (imgs.length) add('ok', G4, `Alle ${imgs.length} Bilder haben einen Alternativtext`);
    if (dekorativ.length) add('info', G4, `${dekorativ.length} Bild(er) als Schmuck markiert (alt="")`, 'Screenreader überspringen sie. Richtig, wenn daneben schon steht, was zu sehen ist.');
    imgs.forEach((i) => {
      const alt = norm(i.getAttribute('alt'));
      const src = i.getAttribute('data-vw-src') || i.getAttribute('src') || '';
      if (alt && (/\.(jpe?g|png|webp)$/i.test(alt) || /^(bild|foto|image)\s*\d*$/i.test(alt))) add('warn', G4, `Alternativtext „${alt}“ beschreibt das Bild nicht`);
      if (alt.length > 160) add('warn', G4, 'Alternativtext über 160 Zeichen', kuerzen(alt, 60));
      if (dateien && src.startsWith('assets/') && !dateien.has(src)) add('fehler', G4, 'Bild nicht gefunden: ' + src.split('/').pop());
    });
    const ki = imgs.filter((i) => /assets\/img\/(stimmung|referenzen)\//.test(i.getAttribute('data-vw-src') || i.getAttribute('src') || ''));
    if (ki.length) add('info', G4, `${ki.length} KI-Bild(er)`, 'Bekommen beim Veröffentlichen automatisch das KI-Etikett.');
    const langsam = imgs.slice(1).filter((i) => i.getAttribute('loading') !== 'lazy' && !i.closest('.nt-hero'));
    if (langsam.length) add('warn', G4, `${langsam.length} Bild(er) ohne verzögertes Laden`, 'Bilder unterhalb des Seitenanfangs mit loading="lazy" einbinden, das spart Ladezeit.');

    // ---------- Verlinkung ----------
    const G5 = 'Verlinkung';
    const links = interneLinks(main);
    const ziele = new Set(links.map((l) => l.datei).filter((d) => d && d !== datei && d.endsWith('.html')));
    if (ziele.size >= 2) add('ok', G5, `Verlinkt auf ${ziele.size} andere Seiten`);
    else if (kurzseite) add('info', G5, `Verlinkt auf ${ziele.size} andere Seite(n)`);
    else add('warn', G5, `Verlinkt nur auf ${ziele.size} andere Seite(n)`, 'Mindestens zwei passende interne Links helfen Lesern und Google weiter.');
    const alleDateien = new Set(seiten.map((s) => s.datei));
    const kaputt = [];
    links.forEach(({ datei: d, anker }) => {
      if (d && !d.endsWith('.html')) { if (dateien && d.startsWith('assets/') && !dateien.has(d)) kaputt.push(d); return; }
      if (d && !alleDateien.has(d)) {
        if (!(weiterleitungen && weiterleitungen[d])) kaputt.push(d + (anker ? '#' + anker : ''));
        return;
      }
      if (anker) {
        const ziel = !d || d === datei ? { ids: new Set([...main.querySelectorAll('[id]')].map((e) => e.id)) } : seiten.find((s) => s.datei === d);
        if (ziel && ziel.ids && !ziel.ids.has(anker) && !GLOBALE_IDS.has(anker)) kaputt.push((d || '') + '#' + anker);
      }
    });
    if (kaputt.length) add('fehler', G5, `${kaputt.length} Link(s) ins Leere`, kaputt.join(', '));
    const umgeleitet = links.filter((l) => weiterleitungen && weiterleitungen[l.datei] && !alleDateien.has(l.datei));
    if (umgeleitet.length) add('warn', G5, 'Links auf alte Adressen', umgeleitet.map((l) => `${l.datei} → ${weiterleitungen[l.datei]}`).join(', '));
    const eingehend = andere.filter((s) => s.links && s.links.has(datei) && !s.entwurf);
    if (datei === 'index.html' || navDateien.has(datei)) add('ok', G5, 'Steht im Hauptmenü oder Fußbereich jeder Seite');
    else if (eingehend.length) add('ok', G5, `${eingehend.length} andere Seite(n) verlinken hierher`, eingehend.map((s) => s.datei).join(', '));
    else add('warn', G5, 'Keine andere Seite verlinkt hierher', 'Verwaiste Seiten findet Google schlecht. Verlinke sie von einer passenden Seite, z. B. der Ratgeber-Übersicht.');
    const schwach = links.map((l) => textOhneUi(l.a)).filter((t) => SCHWACHE_LINKTEXTE.test(t));
    if (schwach.length) add('warn', G5, 'Nichtssagender Linktext: ' + [...new Set(schwach)].join(', '), 'Der Linktext sollte sagen, wohin er führt.');
    const blankOhneRel = [...main.querySelectorAll('a[target="_blank"]')].filter((a) => !/noopener/.test(a.getAttribute('rel') || ''));
    if (blankOhneRel.length) add('warn', G5, 'Link in neuem Fenster ohne rel="noopener"');

    // ---------- Hausregeln ----------
    const G6 = 'Hausregeln Natur';
    const bloecke = [...main.querySelectorAll('p, li, td, th, dd, dt, h1, h2, h3, h4, h5, h6, figcaption, summary, caption')]
      .filter((e) => !e.closest('[data-vw-ui]') && !e.querySelector('p, li, td, h2, h3'));
    const ohneStern = [];
    bloecke.forEach((b) => {
      const t = textOhneUi(b);
      if (!WERT.test(t)) return;
      const huelle = b.closest('.nt-panel__item, tr, details, .site-compare__col, .site-tile, .site-product, figure') || b;
      const hatStern = (e) => e && e.querySelector('[data-tok="{{*}}"]');
      let ok = hatStern(huelle) || hatStern(b);
      if (!ok && b.tagName === 'TD') { const tab = b.closest('table'); ok = hatStern(tab && tab.querySelector('thead')); }
      if (!ok) ohneStern.push(kuerzen(t, 60));
    });
    if (ohneStern.length) add('warn', G6, `${ohneStern.length} Schall- oder Brandwert(e) ohne Hinweis-Sternchen`, ohneStern.slice(0, 4).join(' · ') + (ohneStern.length > 4 ? ' …' : '') + ' Bei Werten der Natur-Produkte mit „Wert *“ ein Sternchen dahintersetzen. Allgemeine Angaben oder Werte fremder Produkte brauchen keins.');
    else add('ok', G6, 'Alle Schall- und Brandwerte haben das Hinweis-Sternchen');
    const alles = textOhneUi(main);
    const schreib = [...alles.matchAll(/\b(NATUR|Natur)(\s*-\s*|\s*)(akustiksegel|wandabsorber|akustikdecke)\b/gi)]
      .map((m) => m[0]).filter((m) => !/^Natur (Akustiksegel|Wandabsorber|Akustikdecke)$/.test(m));
    if (schreib.length) add('fehler', G6, 'Schreibweise: ' + [...new Set(schreib)].join(', '), 'Richtig ist „Natur Akustiksegel“, „Natur Wandabsorber“, „Natur Akustikdecke“.');
    if (/wellkarton/i.test(alles)) add('fehler', G6, '„Wellkarton“ gefunden', 'Das Material heißt Wabenkarton.');
    if (/abhängesystem/i.test(alles)) add('warn', G6, '„Abhängesystem“ erwähnt', 'Das Abhängesystem soll auf der Seite nicht gezeigt werden.');
    bloecke.forEach((b) => {
      const t = textOhneUi(b);
      const pos = FARBEN.map((f) => t.indexOf(f)).filter((p) => p >= 0);
      if (pos.length >= 2 && pos.some((p, i) => i && p < pos[i - 1])) add('warn', G6, 'Farbreihenfolge', `„${kuerzen(t, 60)}“: Reihenfolge immer Origin, Creme, Stone, Wood.`);
      if (/garantie/i.test(t) && !/messung/i.test(t) && !b.closest('[data-vw-ui]')) add('warn', G6, 'Akustik-Garantie ohne Messung erwähnt', `„${kuerzen(t, 60)}“: Garantie nur zusammen mit einer beauftragten Nachhallzeitmessung nennen.`);
    });
    VERBOTEN.forEach((v) => { if (alles.toLowerCase().includes(v)) add('fehler', G6, 'Lieferantenname gefunden: ' + v); });
    if (!P.some((p) => p.gruppe === G6 && p.stufe !== 'ok')) add('ok', G6, 'Schreibweisen und Farbreihenfolge passen');

    const stufe = P.some((p) => p.stufe === 'fehler') ? 'fehler' : P.some((p) => p.stufe === 'warn') ? 'warn' : 'ok';
    const bewertet = P.filter((p) => p.stufe !== 'info');
    const punkte = Math.round((100 * bewertet.filter((p) => p.stufe === 'ok').length) / Math.max(1, bewertet.length));
    return { punkte: P, stufe, wertung: punkte, links: new Set([...ziele]), ids: new Set([...main.querySelectorAll('[id]')].map((e) => e.id)) };
  }

  window.NaturPruefung = { pruefen, interneLinks, slug };
})();
