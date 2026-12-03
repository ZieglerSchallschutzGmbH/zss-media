/* Natur Verwaltung: Bereich „Besucher“.
   Zeigt die Tageszahlen aus statistik/daten.php (Webspace) bzw. aus verwaltung_lokal.py (Test).
   NaturStatistik.zeige(ziel, { laden, seitenName }) – laden() liefert { stand, tage: [...] } oder wirft
   einen Fehler mit .nichtEingerichtet = true. */
(function () {
  'use strict';
  const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const zahl = (n) => Number(n || 0).toLocaleString('de-AT');
  const ZEITRAEUME = [[1, 'Heute'], [7, '7 Tage'], [30, '30 Tage'], [90, '90 Tage']];
  let zustand = { tage: 30, daten: null, sort: 'v' };

  function dauer(sek) {
    if (sek == null || !isFinite(sek)) return '–';
    sek = Math.round(sek);
    if (sek < 60) return sek + ' s';
    const m = Math.floor(sek / 60), s = sek % 60;
    return m + ' min' + (s ? ' ' + s + ' s' : '');
  }
  function datumKurz(iso) { const [, m, d] = iso.split('-'); return `${+d}.${+m}.`; }

  function zusammenfassen(tage) {
    const seiten = {}, herkunft = {}, geraet = { m: 0, d: 0 };
    tage.forEach((t) => {
      Object.entries(t.seiten || {}).forEach(([p, w]) => {
        const s = seiten[p] || (seiten[p] = { p, v: 0, e: 0, s: 0, n: 0 });
        s.v += w.v || 0; s.e += w.e || 0; s.s += w.s || 0; s.n += w.n || 0;
      });
      Object.entries(t.herkunft || {}).forEach(([h, n]) => { herkunft[h] = (herkunft[h] || 0) + n; });
      geraet.m += (t.geraet || {}).m || 0; geraet.d += (t.geraet || {}).d || 0;
    });
    const liste = Object.values(seiten);
    const summe = liste.reduce((a, s) => ({ v: a.v + s.v, e: a.e + s.e, s: a.s + s.s, n: a.n + s.n }), { v: 0, e: 0, s: 0, n: 0 });
    return { liste, herkunft, geraet, summe };
  }

  function verlaufSvg(tage) {
    const W = 760, H = 170, unten = 22, oben = 10;
    const max = Math.max(1, ...tage.map((t) => Object.values(t.seiten || {}).reduce((a, s) => a + (s.v || 0), 0)));
    const breite = W / tage.length;
    const balken = tage.map((t, i) => {
      const v = Object.values(t.seiten || {}).reduce((a, s) => a + (s.v || 0), 0);
      const h = Math.round((v / max) * (H - unten - oben));
      const x = i * breite + Math.max(1, breite * 0.15), b = Math.max(2, breite * 0.7);
      const beschr = tage.length <= 14 || i % Math.ceil(tage.length / 10) === 0 || i === tage.length - 1
        ? `<text x="${x + b / 2}" y="${H - 6}" text-anchor="middle">${datumKurz(t.datum)}</text>` : '';
      return `<g><title>${datumKurz(t.datum)}: ${zahl(v)} Aufrufe</title><rect x="${x}" y="${H - unten - h}" width="${b}" height="${Math.max(h, v ? 2 : 0)}" rx="2"/>${beschr}</g>`;
    }).join('');
    return `<svg class="st-verlauf" viewBox="0 0 ${W} ${H}" role="img" aria-label="Seitenaufrufe je Tag, höchster Wert ${zahl(max)}">
      <line x1="0" x2="${W}" y1="${H - unten}" y2="${H - unten}" class="st-achse"/>
      <text x="0" y="${oben + 2}" class="st-max">${zahl(max)}</text>${balken}</svg>`;
  }

  function balkenListe(eintraege, gesamt) {
    if (!eintraege.length) return '<p class="st-leer">Noch keine Daten.</p>';
    return '<ul class="st-balken">' + eintraege.map(([name, n]) => {
      const anteil = gesamt ? Math.round((n / gesamt) * 100) : 0;
      return `<li><span class="st-balken__name">${esc(name)}</span><span class="st-balken__wert">${zahl(n)} <small>${anteil} %</small></span><span class="st-balken__spur"><span style="width:${anteil}%"></span></span></li>`;
    }).join('') + '</ul>';
  }

  function zeichne(ziel, opt) {
    const d = zustand.daten;
    const tage = d.tage.slice(-zustand.tage);
    const z = zusammenfassen(tage);
    const handy = z.geraet.m + z.geraet.d ? Math.round((z.geraet.m / (z.geraet.m + z.geraet.d)) * 100) : 0;
    const sortiert = z.liste.slice().sort((a, b) => {
      if (zustand.sort === 'dauer') return (b.n ? b.s / b.n : -1) - (a.n ? a.s / a.n : -1);
      return (b[zustand.sort] || 0) - (a[zustand.sort] || 0);
    });
    const maxV = Math.max(1, ...z.liste.map((s) => s.v));
    const herkunft = Object.entries(z.herkunft).sort((a, b) => b[1] - a[1]).slice(0, 12);
    const herkunftSumme = Object.values(z.herkunft).reduce((a, n) => a + n, 0);
    const kopfBtn = (key, text) => `<th scope="col" class="zahl"><button type="button" data-sort="${key}" aria-pressed="${zustand.sort === key}">${text}${zustand.sort === key ? ' ▾' : ''}</button></th>`;

    ziel.querySelector('.st-inhalt').innerHTML = `
      <div class="st-kennzahlen">
        <div class="st-kz"><span class="st-kz__wert">${zahl(z.summe.v)}</span><span class="st-kz__name">Seitenaufrufe</span></div>
        <div class="st-kz"><span class="st-kz__wert">${zahl(z.summe.e)}</span><span class="st-kz__name">Besuche <button class="frage" type="button" data-hilfe="besucher" aria-label="Hilfe: wie Besuche gezählt werden">?</button></span></div>
        <div class="st-kz"><span class="st-kz__wert">${dauer(z.summe.n ? z.summe.s / z.summe.n : null)}</span><span class="st-kz__name">Ø Verweildauer je Seite</span></div>
        <div class="st-kz"><span class="st-kz__wert">${handy} %</span><span class="st-kz__name">vom Handy</span></div>
      </div>
      ${zustand.tage > 1 ? `<section class="karte st-karte"><h3>Seitenaufrufe je Tag</h3>${verlaufSvg(tage)}</section>` : ''}
      <section class="karte st-karte">
        <h3>Seiten</h3>
        ${sortiert.length ? `<div class="st-tabelle-rahmen"><table class="st-tabelle">
          <thead><tr><th scope="col">Seite</th>${kopfBtn('v', 'Aufrufe')}${kopfBtn('e', 'Einstiege')}${kopfBtn('dauer', 'Ø Verweildauer')}</tr></thead>
          <tbody>${sortiert.map((s) => `<tr>
            <td><span class="st-seite">${esc(opt.seitenName(s.p))}</span><span class="st-datei">${esc(s.p)}</span><span class="st-spur"><span style="width:${Math.round((s.v / maxV) * 100)}%"></span></span></td>
            <td class="zahl">${zahl(s.v)}</td><td class="zahl">${zahl(s.e)}</td><td class="zahl">${dauer(s.n ? s.s / s.n : null)}</td></tr>`).join('')}</tbody>
        </table></div>` : '<p class="st-leer">In diesem Zeitraum gab es noch keine Aufrufe.</p>'}
      </section>
      <div class="st-zweispaltig">
        <section class="karte st-karte"><h3>Woher die Besuche kommen</h3>${balkenListe(herkunft, herkunftSumme)}</section>
        <section class="karte st-karte"><h3>Geräte</h3>${balkenListe([['Computer und Tablet', z.geraet.d], ['Handy', z.geraet.m]].filter((x) => x[1]), z.geraet.m + z.geraet.d)}</section>
      </div>
      <p class="st-fuss">Stand ${esc(new Date(d.stand).toLocaleString('de-AT', { dateStyle: 'medium', timeStyle: 'short' }))}. Gezählt ohne Cookies und ohne Kennung. Besucher mit Werbeblocker oder ohne JavaScript fehlen, Suchmaschinen-Roboter werden nicht mitgezählt.</p>`;

    ziel.querySelectorAll('[data-tage]').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.tage === zustand.tage)));
  }

  async function lade(ziel, opt) {
    const inhalt = ziel.querySelector('.st-inhalt');
    inhalt.innerHTML = '<p class="st-leer">Lade Zahlen …</p>';
    try {
      zustand.daten = await opt.laden();
      zeichne(ziel, opt);
    } catch (e) {
      inhalt.innerHTML = e.nichtEingerichtet
        ? `<section class="karte st-karte st-hinweis"><h3>Die Zählung ist noch nicht eingerichtet</h3>
            <p>Die Website läuft im Moment als Vorschau auf GitHub Pages. Dort kann keine Zählung laufen, weil GitHub Pages nur Dateien ausliefert und keine Meldungen annimmt.</p>
            <p>Sobald die Website auf dem eigenen Webspace liegt (mit PHP, z. B. bei World4You), zählt sie automatisch. Hier erscheinen dann Seitenaufrufe, Besuche, Verweildauer, Herkunft und Geräte.</p>
            <p><a href="#" data-hilfe="besucher">Mehr dazu in der Hilfe</a></p></section>`
        : `<section class="karte st-karte st-hinweis"><h3>Zahlen konnten nicht geladen werden</h3><p>${esc(e.message)}</p></section>`;
    }
  }

  function zeige(ziel, opt) {
    if (!ziel.dataset.bereit) {
      ziel.innerHTML = `
        <div class="st-kopf">
          <div><h2>Besucher</h2><p>Wie oft welche Seite aufgerufen wird und wie lange sie offen bleibt.</p></div>
          <div class="st-zeitraum" role="group" aria-label="Zeitraum">${ZEITRAEUME.map(([t, n]) => `<button class="btn btn--leise btn--klein" type="button" data-tage="${t}" aria-pressed="false">${n}</button>`).join('')}
            <button class="btn btn--leise btn--klein" type="button" data-neu title="Zahlen neu laden">Aktualisieren</button></div>
        </div>
        <div class="st-inhalt"></div>`;
      ziel.addEventListener('click', (e) => {
        const t = e.target.closest('[data-tage]'), s = e.target.closest('[data-sort]'), n = e.target.closest('[data-neu]');
        if (t) { zustand.tage = +t.dataset.tage; if (zustand.daten) zeichne(ziel, opt); }
        else if (s) { zustand.sort = s.dataset.sort; zeichne(ziel, opt); }
        else if (n) lade(ziel, opt);
      });
      ziel.dataset.bereit = '1';
    }
    lade(ziel, opt);
  }

  window.NaturStatistik = { zeige };
})();
