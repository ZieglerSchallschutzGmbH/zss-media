/* Natur Besucherzählung, ohne Cookies und ohne Speicherung im Browser.
   Meldet je Seitenaufruf: Seite, Herkunfts-Domain (nur bei Einstieg von außen), Handy/Computer.
   Beim Verlassen oder Wegschalten der Seite: Sekunden, in denen die Seite sichtbar war.
   Es gibt keine Kennung für Personen oder Geräte; IP-Adressen werden auf dem Server nicht gespeichert.
   Ziel: statistik/zaehler.php auf demselben Webspace (build.py bindet das Skript nur dort ein). */
(function () {
  'use strict';
  if (location.protocol === 'file:' || window.top !== window || navigator.webdriver) return;
  var ziel = new URL('statistik/zaehler.php', document.baseURI || location.href).href;
  var seite = location.pathname.split('/').pop() || 'index.html';
  if (!/^[a-z0-9-]+\.html$/.test(seite)) return;

  function senden(daten) {
    var text = JSON.stringify(daten);
    try {
      if (navigator.sendBeacon && navigator.sendBeacon(ziel, new Blob([text], { type: 'text/plain' }))) return;
      fetch(ziel, { method: 'POST', body: text, keepalive: true, credentials: 'omit', headers: { 'Content-Type': 'text/plain' } }).catch(function () {});
    } catch (e) { /* Zählung ist unwichtig, Fehler still schlucken */ }
  }

  // Aufruf
  var herkunft = '', einstieg = 1;
  try {
    if (document.referrer) {
      var r = new URL(document.referrer);
      if (r.hostname === location.hostname) einstieg = 0; else herkunft = r.hostname;
    }
  } catch (e) { /* ungültiger Referrer */ }
  var geraet = Math.min(screen.width || 9999, window.innerWidth || 9999) < 768 ? 'm' : 'd';
  senden({ a: 'v', p: seite, r: herkunft, e: einstieg, g: geraet });

  // Verweildauer: nur sichtbare Zeit, in Teilstücken gemeldet, höchstens 30 Minuten je Aufruf
  var MAX = 1800, gesamt = 0, start = document.visibilityState === 'visible' ? Date.now() : 0, erste = 1;
  function melden() {
    if (!start) return;
    var s = Math.round((Date.now() - start) / 1000);
    start = 0;
    s = Math.min(s, MAX - gesamt);
    if (s < 1) return;
    gesamt += s;
    senden({ a: 'd', p: seite, s: s, f: erste });
    erste = 0;
  }
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') melden();
    else if (gesamt < MAX) start = Date.now();
  });
  window.addEventListener('pagehide', melden);
})();
