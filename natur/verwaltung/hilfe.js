/* Natur Verwaltung: Hilfe mit Stichwortsuche und beschrifteten Bildschirmfotos.
   Bilder und Markerpositionen: hilfe/*.webp und hilfe/bilder.json (erzeugt von _arbeitsdateien/hilfe_screenshots.py).
   Öffnen: Knopf „Hilfe“, Taste F1 oder ein „?“ neben einer Überschrift (data-hilfe="thema"). */
(function () {
  'use strict';

  const T = [
    {
      id: 'erste-schritte', titel: 'Erste Schritte', stichworte: 'überblick start oberfläche anfangen einführung bedienung',
      text: `<p>Mit dem Tool bearbeitest du die Seiten der Natur-Website direkt im Browser. Jede Änderung landet im GitHub-Repo, danach baut GitHub die Website neu. Etwa eine Minute später ist sie in der Vorschau online.</p>
<ol><li>Wähle links eine Seite.</li><li>Klicke in der Vorschau in einen Text und schreibe einfach los.</li><li>Rechts siehst du, was für Google und Barrierefreiheit noch fehlt.</li><li>Klicke auf <b>Veröffentlichen</b>.</li></ol>`,
      bilder: [{ name: 'ueberblick', legende: ['Seitenliste: alle Seiten mit Ampel, oben „+ Neue Seite“', 'Vorschau: hier bearbeitest du Texte und Abschnitte', 'Ansichten: Inhalt, HTML und Versionen', 'Werkzeuge: Bausteine, Bild, Fett, Link, Hinweis-Sternchen, Handy-Ansicht', 'Veröffentlichen speichert die Seite', 'Seiteneinstellungen, Google-Vorschau und darunter die Prüfung'] }],
      siehe: ['text', 'einstellungen', 'pruefung'],
    },
    {
      id: 'anmelden', titel: 'Anmelden und Zugangsschlüssel', stichworte: 'login token schlüssel github passwort abmelden abgelaufen ungültig anmeldung code bestätigung',
      text: `<p>Das Tool meldet sich mit einem GitHub-Zugangsschlüssel an (Fine-grained Token). Der Schlüssel bleibt nur in deinem Browser gespeichert.</p>
<h4>Neuen Schlüssel anlegen</h4>
<ol><li>github.com, Profilbild, <b>Settings</b>, ganz unten <b>Developer settings</b>, <b>Personal access tokens</b>, <b>Fine-grained tokens</b>, <b>Generate new token</b>.</li>
<li>GitHub fragt eventuell einen Bestätigungscode ab. Der kommt per Mail an workspace.mathias.blumreich@ziegler-schallschutz.at und landet in Outlook (Postfach mathias.blumreich@).</li>
<li>Name z. B. „Natur Verwaltung“, Resource owner <b>ZieglerSchallschutzGmbH</b>, Ablauf 90 Tage.</li>
<li>Repository access: <b>Only select repositories</b>, dann <b>zss-media</b>.</li>
<li>Permissions: <b>Contents</b> auf „Read and write“, <b>Actions</b> auf „Read-only“.</li>
<li><b>Generate token</b>, Schlüssel kopieren und hier einfügen. GitHub zeigt ihn nur einmal.</li></ol>
<p class="hilfe-tipp">Der aktuelle Schlüssel läuft am 02.03.2027 ab. Danach meldet das Tool „Schlüssel ungültig oder abgelaufen“. Lege dann einfach einen neuen an. An fremden Rechnern den Haken „angemeldet bleiben“ weglassen und am Ende auf <b>Abmelden</b> klicken.</p>`,
      bilder: [{ name: 'anmeldung', legende: ['Schlüssel hier einfügen', 'Nur am eigenen Rechner anhaken', 'Anmelden', 'Kurzanleitung zum Schlüssel'] }],
      siehe: ['probleme'],
    },
    {
      id: 'text', titel: 'Text bearbeiten', stichworte: 'schreiben ändern tippen absatz zeilenumbruch enter fett rückgängig einfügen kopieren tastatur',
      text: `<p>Klicke in der Vorschau in einen Text. Er bekommt einen gelben Rahmen und du kannst direkt schreiben, wie in Word.</p>
<ul><li><b>Enter</b> beginnt einen neuen Absatz, in Listen einen neuen Listenpunkt.</li>
<li><b>Umschalt + Enter</b> macht einen Zeilenumbruch im selben Absatz.</li>
<li><b>Strg + B</b> oder der Knopf <b>F</b> macht markierten Text fett.</li>
<li><b>Strg + Z</b> nimmt die letzte Eingabe zurück.</li>
<li><b>Strg + S</b> speichert und veröffentlicht.</li>
<li>Eingefügter Text aus Word oder Mails kommt ohne Formatierung an. So bleibt das Design der Seite sauber.</li>
<li>Leere Absätze löschst du mit der Rücktaste.</li></ul>
<p class="hilfe-tipp">Häufige Fragen sind zum Bearbeiten automatisch aufgeklappt. Auf der Website sind sie wieder zu.</p>`,
      bilder: [{ name: 'text', legende: ['Angeklickter Text mit Rahmen, hier tippst du', 'Leiste zum markierten Element', '„+ Absatz“, „+ Überschrift“, „+ Liste“ fügen darunter neuen Text ein'] }],
      siehe: ['abschnitte', 'links', 'sternchen'],
    },
    {
      id: 'abschnitte', titel: 'Abschnitte verschieben, kopieren, löschen', stichworte: 'block abschnitt verschieben nach oben unten duplizieren kopieren löschen entfernen kachel reihenfolge leiste markieren',
      text: `<p>Ein Klick auf einen Teil der Seite markiert ihn mit einem gestrichelten Rahmen. Darüber erscheint eine dunkle Leiste.</p>
<ul><li>Die Leiste zeigt, was markiert ist, z. B. Absatz, Kachel, Frage oder Bild.</li>
<li>Mit <b>Abschnitt</b> markierst du den ganzen Block, zu dem das Element gehört.</li>
<li><b>↑ ↓</b> verschieben, <b>Duplizieren</b> kopiert direkt darunter, <b>Löschen</b> entfernt.</li></ul>
<p class="hilfe-tipp">Versehentlich gelöscht? Solange du nicht veröffentlicht hast, öffne die Seite links einfach neu und verwirf die Änderungen. Danach hilft die Ansicht Versionen.</p>`,
      bilder: [{ name: 'leiste', legende: ['Ganzen Abschnitt markieren', 'Nach oben oder unten verschieben', 'Kopie darunter einfügen', 'Entfernen'] }],
      siehe: ['bausteine', 'versionen'],
    },
    {
      id: 'bausteine', titel: 'Bausteine einfügen', stichworte: 'baustein vorlage abschnitt hinzufügen kacheln fragen faq tabelle beratung bild und text links knöpfe zwischenüberschrift liste',
      text: `<p>Bausteine sind fertige Teile im Design der Website. Markiere zuerst die Stelle, nach der der Baustein stehen soll, dann klicke oben auf <b>+ Baustein</b>.</p>
<ul><li><b>Im Text</b> (nur wenn ein Text markiert ist): Absatz, Zwischenüberschrift, Aufzählung, Bild mit Unterschrift, Tabelle, Knöpfe.</li>
<li><b>Neuer Abschnitt</b>: Text mit Überschrift, Bild und Text (zwei Richtungen), Vorteile-Kacheln, Häufige Fragen, Tabelle, Beratung, Weiterführende Links.</li></ul>
<p>Die Bausteine kommen mit Platzhaltertext. Klicke hinein und ersetze ihn. Bei Bausteinen mit Bild fragt das Tool gleich nach dem Bild.</p>
<p class="hilfe-tipp">Häufige Fragen erscheinen bei Google zusätzlich als FAQ. Das hilft bei der Sichtbarkeit.</p>`,
      bilder: [{ name: 'baustein', legende: ['Bausteine innerhalb des Textes', 'Ganze Abschnitte'] }],
      siehe: ['abschnitte', 'bilder'],
    },
    {
      id: 'bilder', titel: 'Bilder einfügen, ändern, hochladen', stichworte: 'bild foto hochladen upload ersetzen alternativtext alt ki etikett webp größe werkstattfoto',
      text: `<p>Ein Klick auf ein Bild in der Vorschau öffnet die Bildauswahl. Neue Bilder fügst du über den Knopf <b>Bild</b> ein, nach dem markierten Element.</p>
<ol><li>Vorhandenes Bild suchen und anklicken, oder unter <b>Neues Bild hochladen</b> eine Datei wählen.</li>
<li>Bei neuen Bildern die Art wählen. Echte Fotos landen bei den Produktfotos, KI-Bilder bekommen auf der Website automatisch das Etikett „KI“.</li>
<li><b>Alternativtext</b> eintragen: in einem Satz, was zu sehen ist. Ohne geht es nicht, er ist für Screenreader und Google.</li></ol>
<p>Das Tool verkleinert Bilder auf 1600 px Breite. Die schnellen WebP-Fassungen erzeugt GitHub beim Veröffentlichen.</p>
<p class="hilfe-tipp">Hausregeln: Werkstattfotos nur entwickeln und zuschneiden, keine Äste oder Harz bei Holz, das Abhängesystem nicht zeigen.</p>`,
      bilder: [{ name: 'bild', legende: ['Suche in allen Bildern', 'Bild anklicken', 'Eigenes Bild hochladen', 'Echtes Foto oder KI-Bild', 'Alternativtext, Pflicht'] }],
      siehe: ['bausteine', 'probleme'],
    },
    {
      id: 'links', titel: 'Links setzen und entfernen', stichworte: 'link verlinken verknüpfung url adresse interne externe seite entfernen linktext',
      text: `<p>Markiere in der Vorschau die Wörter, die zum Link werden sollen, und klicke oben auf <b>Link</b>.</p>
<ol><li>Eine Seite der Website auswählen, oder</li><li>eine Adresse eintragen, z. B. https://www.ziegler-schallschutz.at/akustikplanung/.</li><li>Linktext prüfen: Er soll sagen, wohin der Link führt. „Hier“ oder „mehr“ meldet die Prüfung.</li></ol>
<p>Adressen außerhalb der Website öffnen sich in einem neuen Fenster. Um einen Link zu ändern oder zu entfernen, klicke in den Link und dann wieder auf <b>Link</b>.</p>
<p class="hilfe-tipp">Jede Seite sollte auf mindestens zwei andere Seiten verlinken, und mindestens eine Seite sollte auf sie verlinken.</p>`,
      bilder: [{ name: 'link', legende: ['Seite der Website wählen', 'oder eine Adresse eingeben', 'Text des Links'] }],
      siehe: ['pruefung', 'karte'],
    },
    {
      id: 'sternchen', titel: 'Hinweis-Sternchen bei Schall- und Brandwerten', stichworte: 'sternchen stern wert hinweis disclaimer αw alpha klasse brandklasse a2 schallabsorption messwert',
      text: `<p>Jeder Schall- oder Brandwert der Natur-Produkte bekommt ein Sternchen. Es verweist auf den Hinweis am Seitenende: Die Angaben sind unverbindlich und gelten für den Aufbau bei der Messung.</p>
<ol><li>In der Vorschau direkt hinter den Wert klicken, z. B. hinter „αw 0,95“ oder „A2“.</li><li>Oben auf <b>Wert *</b> klicken.</li></ol>
<p>Das orange Sternchen in der Vorschau ist der Platzhalter. Den Hinweistext unten setzt die Website automatisch.</p>
<p class="hilfe-tipp">Messwerte gehören nicht in Titel und Beschreibung, dort ist kein Sternchen möglich. Allgemeine Angaben oder Werte fremder Produkte brauchen keins.</p>`,
      siehe: ['pruefung', 'text'],
    },
    {
      id: 'einstellungen', titel: 'Titel, Beschreibung und Suchbegriff', stichworte: 'seo titel title beschreibung description meta google suchergebnis fokus suchbegriff keyword menü menüpunkt pfad brotkrumen liegt unter kurzname',
      text: `<p>Diese Felder bestimmen, wie die Seite bei Google erscheint und wo sie auf der Website einsortiert ist.</p>
<ul><li><b>Titel</b>: 30 bis 60 Zeichen, das Wichtigste nach vorne.</li>
<li><b>Beschreibung</b>: 120 bis 160 Zeichen, was der Leser auf der Seite findet.</li>
<li><b>Fokus-Suchbegriff</b>: der Begriff, unter dem die Seite gefunden werden soll. Die Prüfung schaut dann, ob er an den wichtigen Stellen steht. Zwei Seiten sollten nicht denselben haben.</li>
<li><b>Menüpunkt aktiv</b>: welcher Punkt im Hauptmenü hervorgehoben ist.</li>
<li><b>Liegt unter</b> und <b>Kurzname im Pfad</b>: ergeben den Pfad, z. B. Start › Ratgeber › Akustik im Klassenzimmer.</li>
<li><b>Entwurf</b>: Die Seite ist noch nicht online.</li>
<li><b>Nicht in Suchmaschinen aufnehmen</b>: nur für Seiten, die Google nicht zeigen soll.</li></ul>
<p>Die Zähler werden grün, wenn die Länge passt. Darunter siehst du, wie das Suchergebnis aussieht.</p>`,
      bilder: [{ name: 'einstellungen', legende: ['Titel', 'Beschreibung', 'Fokus-Suchbegriff', 'Menüpunkt', 'Übergeordnete Seite', 'Name im Pfad', 'Entwurf', 'Vorschau bei Google'] }],
      siehe: ['pruefung', 'entwurf'],
    },
    {
      id: 'pruefung', titel: 'Die Prüfung verstehen', stichworte: 'prüfung seo punkte ampel grün orange rot fehler hinweis barrierefreiheit wörter überschriften h1 alt verwaist hausregeln',
      text: `<p>Die Prüfung läuft bei jeder Änderung mit. Die Punktzahl zeigt den Anteil erfüllter Punkte, die Ampel links in der Seitenliste fasst sie zusammen.</p>
<ul><li><b>Rot</b>: Fehler, bitte beheben, z. B. Bild ohne Alternativtext, Link ins Leere, falsche Schreibweise.</li>
<li><b>Orange</b>: Hinweis, z. B. Titel zu lang, wenig Text, Wert ohne Sternchen.</li>
<li><b>Blau</b>: nur zur Info.</li><li><b>Grün</b>: passt.</li></ul>
<h4>Was geprüft wird</h4>
<ul><li>Suchergebnis: Länge von Titel und Beschreibung, doppelte Titel, Messwerte in der Beschreibung.</li>
<li>Fokus-Suchbegriff: steht er in Titel, Beschreibung, H1, erstem Absatz, einer Zwischenüberschrift und im Dateinamen?</li>
<li>Aufbau: genau eine Hauptüberschrift (H1), keine übersprungenen Ebenen, mindestens 300 Wörter.</li>
<li>Bilder: Alternativtexte, verzögertes Laden.</li>
<li>Verlinkung: Links ins Leere, Seiten ohne Links darauf, nichtssagende Linktexte.</li>
<li>Hausregeln: Sternchen bei Werten, „Natur Akustiksegel“, Farbreihenfolge Origin, Creme, Stone, Wood, Wabenkarton statt Wellkarton, kein Abhängesystem, Akustik-Garantie nur mit Messung.</li></ul>
<p class="hilfe-tipp">Nicht jeder orange Punkt muss weg. Die Datenschutzerklärung braucht z. B. keine 300 Wörter Werbetext.</p>`,
      bilder: [{ name: 'pruefung', legende: ['Punktzahl', 'Hinweis (orange)', 'Info (blau)', 'Erfüllt (grün)'] }],
      siehe: ['einstellungen', 'sternchen'],
    },
    {
      id: 'neue-seite', titel: 'Neue Seite anlegen', stichworte: 'neue seite anlegen erstellen ratgeber artikel infoseite blog beitrag dateiname adresse',
      text: `<ol><li>Links oben auf <b>+ Neue Seite</b> klicken.</li>
<li>Art wählen: <b>Ratgeber-Artikel</b> (erscheint bei Google als Artikel), <b>Infoseite</b> oder <b>Leere Seite</b>.</li>
<li>Hauptüberschrift eingeben. Der Dateiname entsteht automatisch daraus, das ist später die Adresse der Seite.</li>
<li><b>Liegt unter</b> wählen, bei Ratgebern „Ratgeber“.</li>
<li><b>Anlegen</b>. Die Seite startet als Entwurf mit Platzhaltertext.</li></ol>
<p>Danach Texte schreiben, rechts Beschreibung und Fokus-Suchbegriff eintragen und das Titelbild austauschen.</p>`,
      bilder: [{ name: 'neue-seite', legende: ['Art der Seite', 'Hauptüberschrift', 'Dateiname = Adresse', 'Übergeordnete Seite'] }],
      siehe: ['entwurf', 'karte', 'einstellungen'],
    },
    {
      id: 'entwurf', titel: 'Entwurf und Veröffentlichen', stichworte: 'entwurf veröffentlichen online stellen freischalten speichern draft nicht online',
      text: `<p>Neue Seiten sind zuerst Entwürfe. Du kannst sie in Ruhe bearbeiten und speichern, auf der Website erscheinen sie noch nicht.</p>
<ol><li>Seite fertig schreiben, bis die Prüfung möglichst grün ist.</li><li>Rechts den Haken <b>Entwurf</b> entfernen.</li><li>Oben auf <b>Veröffentlichen</b> klicken.</li></ol>
<p>Der Knopf heißt „Entwurf speichern“, solange der Haken gesetzt ist. In der Seitenliste stehen Entwürfe mit der Marke „Entwurf“.</p>`,
      bilder: [{ name: 'entwurf', legende: ['Hinweis: Seite ist noch nicht online', 'Entwurf an oder aus', 'Speichern', 'Entwürfe in der Seitenliste'] }],
      siehe: ['bauen', 'karte'],
    },
    {
      id: 'karte', titel: 'Neue Seite verlinken (Karte auf der Übersicht)', stichworte: 'karte übersicht ratgeber verlinken verwaist eingehende links teaser',
      text: `<p>Eine Seite, auf die keine andere Seite verlinkt, findet Google schlecht. Ist eine neue Seite veröffentlicht und liegt sie z. B. unter „Ratgeber“, bietet das Tool an, auf der Übersichtsseite eine Karte mit Bild und Kurztext einzufügen.</p>
<p>Klicke auf <b>Karte ergänzen</b>. Die Karte übernimmt das Titelbild und den Einleitungssatz. Den Text kannst du danach auf der Übersichtsseite anpassen.</p>`,
      bilder: [{ name: 'karte', legende: ['Karte auf der Übersicht einfügen'] }],
      siehe: ['links', 'neue-seite'],
    },
    {
      id: 'umbenennen', titel: 'Seite umbenennen', stichworte: 'umbenennen dateiname adresse url ändern weiterleitung redirect',
      text: `<p>Umbenennen ändert die Adresse der Seite. Die alte Adresse leitet danach automatisch auf die neue weiter, und Links auf anderen Seiten werden angepasst. So führen Google-Treffer und Lesezeichen nicht ins Leere.</p>
<p>Nur Kleinbuchstaben, Ziffern und Bindestriche, am Ende <b>.html</b>. Speichere vorher offene Änderungen.</p>
<p class="hilfe-tipp">Hauptseiten aus dem Menü, die Produktseiten, Impressum und Datenschutz lassen sich nicht umbenennen. Sie sind fest im Aufbau der Website eingetragen. Das erledigt Claude.</p>`,
      bilder: [{ name: 'umbenennen', legende: ['Neuer Dateiname'] }],
      siehe: ['loeschen'],
    },
    {
      id: 'loeschen', titel: 'Seite löschen', stichworte: 'löschen entfernen seite weiterleitung wiederherstellen',
      text: `<p>Beim Löschen wählst du, wohin Besucher der alten Adresse weitergeleitet werden, meist die übergeordnete Seite. Links und Karten auf anderen Seiten werden angepasst oder entfernt.</p>
<p>Gelöschte Seiten bleiben im Verlauf des Repos erhalten und lassen sich wiederherstellen. Frag dafür Claude.</p>`,
      bilder: [{ name: 'loeschen', legende: ['Ziel der Weiterleitung'] }],
      siehe: ['umbenennen', 'versionen'],
    },
    {
      id: 'versionen', titel: 'Ältere Fassung wiederherstellen', stichworte: 'versionen verlauf historie rückgängig wiederherstellen alte fassung zurück',
      text: `<ol><li>Seite öffnen und oben auf <b>Versionen</b> klicken.</li><li>Bei der gewünschten Fassung auf <b>Diese Fassung laden</b> klicken.</li><li>Ein gelbes Band zeigt, dass eine ältere Fassung geladen ist. Prüfen, dann <b>Veröffentlichen</b> oder <b>Verwerfen</b>.</li></ol>
<p>Jede Speicherung ist eine eigene Version, mit Datum und dem Namen, wer gespeichert hat.</p>`,
      bilder: [{ name: 'versionen', legende: ['Ansicht Versionen', 'Ältere Fassung laden'] }],
      siehe: ['abschnitte'],
    },
    {
      id: 'bauen', titel: 'Was nach dem Veröffentlichen passiert', stichworte: 'bauen build online dauer minuten status details fehlgeschlagen github actions vorschau cache',
      text: `<p>Nach dem Speichern baut GitHub die Website neu. Oben in der Kopfzeile siehst du den Stand: „Bau startet“, „Website wird gebaut“, dann „Gebaut. In etwa einer Minute online“ mit dem Link <b>Ansehen</b>.</p>
<ul><li>Insgesamt dauert es meist 1 bis 3 Minuten, bis die Änderung online ist.</li>
<li>Siehst du noch die alte Fassung, lade die Seite mit <b>Strg + F5</b> neu.</li>
<li>Bei „Bau fehlgeschlagen“ führt <b>Details</b> zum Protokoll auf GitHub. Gib Claude Bescheid.</li>
<li>Die Vorschau unter github.io ist für Suchmaschinen gesperrt. Das ändert sich erst mit dem eigenen Webspace.</li></ul>`,
      bilder: [{ name: 'baustatus', legende: ['Stand des Baus'] }],
      siehe: ['entwurf', 'probleme'],
    },
    {
      id: 'handy', titel: 'Handy-Ansicht', stichworte: 'handy mobil smartphone ansicht breite responsive',
      text: `<p>Der Knopf <b>Handy-Ansicht</b> zeigt die Seite in Handybreite. So prüfst du, ob Überschriften gut umbrechen und Bilder passen. Bearbeiten geht in beiden Ansichten.</p>`,
      bilder: [{ name: 'handy', legende: ['Umschalten zwischen Desktop und Handy'] }],
      siehe: ['erste-schritte'],
    },
    {
      id: 'html', titel: 'HTML-Ansicht (für Fortgeschrittene)', stichworte: 'html quelltext code platzhalter icon chart experte',
      text: `<p>Die Ansicht <b>HTML</b> zeigt den Quelltext der Seite. Meist brauchst du sie nicht. Sie hilft, wenn etwas in der Vorschau nicht zu fassen ist.</p>
<ul><li><code>{{*}}</code> ist das Hinweis-Sternchen.</li><li><code>{{icon:wolle}}</code> setzt ein Symbol ein.</li><li><code>{{chart:…}}</code> und <code>{{layers:…}}</code> setzen Diagramme ein. Bitte nicht verändern.</li></ul>
<p class="hilfe-tipp">Wer sich unsicher ist: lieber in der Ansicht Inhalt bleiben. Fehler im Quelltext zeigt die Prüfung nicht immer an.</p>`,
      bilder: [{ name: 'html', legende: ['Ansicht HTML'] }],
      siehe: ['text'],
    },
    {
      id: 'probleme', titel: 'Probleme lösen', stichworte: 'fehler problem geht nicht hilfe abgelaufen ungültig geändert überschreiben konflikt bild fehlt menü hauptseite cache',
      text: `<dl class="hilfe-faq">
<dt>„Schlüssel ungültig oder abgelaufen“</dt><dd>Neuen Schlüssel anlegen, siehe „Anmelden und Zugangsschlüssel“.</dd>
<dt>„Diese Seite wurde inzwischen an anderer Stelle geändert“</dt><dd>Claude oder jemand anderes hat die Seite gespeichert, während du sie offen hattest. Am sichersten: Abbrechen, deinen Text kopieren, Seite neu öffnen und die Änderung noch einmal machen.</dd>
<dt>Neues Bild ist in der Vorschau, aber online noch nicht</dt><dd>Bilder erscheinen online erst nach dem nächsten Bau, etwa 1 bis 3 Minuten.</dd>
<dt>Änderung ist nicht online</dt><dd>Kopfzeile prüfen: Ist der Bau fertig? Dann die Website mit Strg + F5 neu laden.</dd>
<dt>Umbenennen oder Löschen ist ausgegraut</dt><dd>Das ist eine Hauptseite. Solche Änderungen erledigt Claude, weil Menü und Aufbau mitgeändert werden müssen.</dd>
<dt>Neuer Menüpunkt, neues Design, neuer Baustein</dt><dd>Das geht nicht im Tool. Beschreib Claude, was du brauchst.</dd>
<dt>Speichern schlägt fehl</dt><dd>Internetverbindung prüfen und noch einmal speichern. Hilft das nicht, Meldung abfotografieren und Claude zeigen.</dd></dl>`,
      siehe: ['anmelden', 'bauen', 'claude'],
    },
    {
      id: 'claude', titel: 'Zusammenarbeit mit Claude', stichworte: 'claude zusammenarbeit lokal abgleich gleichzeitig konflikt',
      text: `<p>Claude arbeitet auf deinem Rechner an denselben Seiten. Vor jeder Arbeit holt Claude deine Änderungen aus dem Tool, danach lädt Claude die eigenen hoch.</p>
<ul><li>Bearbeitet ihr dieselbe Seite gleichzeitig, bricht Claudes Abgleich ab und fragt nach. Es wird nichts überschrieben.</li>
<li>Größere Umbauten wie Menü, Design, neue Bausteine oder Hauptseiten erledigt Claude.</li></ul>`,
      siehe: ['probleme'],
    },
    {
      id: 'besucher', titel: 'Besucher: Aufrufe und Verweildauer', stichworte: 'besucher statistik aufrufe zugriffe analyse analytics verweildauer zeit herkunft google handy geräte einstieg besuche zählung',
      text: `<p>Oben rechts auf <b>Besucher</b> klicken. Du siehst, wie oft jede Seite aufgerufen wurde und wie lange sie offen war. Oben wählst du den Zeitraum: Heute, 7, 30 oder 90 Tage.</p>
<ul><li><b>Seitenaufrufe</b>: jedes Öffnen einer Seite, auch mehrmals von derselben Person.</li>
<li><b>Besuche</b> bzw. <b>Einstiege</b>: Aufrufe, die von außen kommen (Google, Instagram, Link in einer Mail, direkt eingetippt). Wer danach auf der Website weiterklickt, zählt nicht noch einmal als Besuch. Die Spalte Einstiege zeigt, auf welcher Seite die Leute ankommen.</li>
<li><b>Ø Verweildauer</b>: wie lange eine Seite im Schnitt sichtbar offen war. Zeit in einem anderen Tab zählt nicht, höchstens 30 Minuten je Aufruf.</li>
<li><b>Woher die Besuche kommen</b>: nur bei Einstiegen. „Direkt / unbekannt“ heißt: eingetippt, Lesezeichen, Mail-Programm oder der Browser hat die Herkunft verborgen.</li>
<li>In der Tabelle sortiert ein Klick auf die Spaltenüberschrift.</li></ul>
<h4>Was die Zählung nicht kann</h4>
<p>Sie kennt keine Personen: keine Cookies, keine IP-Adresse, keine Kennung. Wiederkehrende Besucher lassen sich darum nicht erkennen. Wer einen Werbeblocker nutzt oder JavaScript abschaltet, fehlt teilweise. Suchmaschinen-Roboter werden herausgefiltert. Deine eigenen Aufrufe der Website zählen mit.</p>
<h4>Wann gezählt wird</h4>
<p>Nur auf dem eigenen Webspace mit PHP. Die Vorschau auf GitHub Pages zählt nicht; dort zeigt der Bereich „noch nicht eingerichtet“. Die Zahlen liegen als Tagesdateien auf dem Webspace und werden nach 400 Tagen gelöscht.</p>`,
      siehe: ['bauen', 'claude'],
    },
  ];

  const $ = (s) => document.querySelector(s);
  const falte = (s) => (s || '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss');
  const ohneTags = (h) => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  let BILDER = null, offen = false, zuletzt = null;

  async function bilderInfo() {
    if (BILDER) return BILDER;
    try { BILDER = await (await fetch('hilfe/bilder.json', { cache: 'no-cache' })).json(); } catch (e) { BILDER = {}; }
    return BILDER;
  }

  function panel() {
    let p = $('#hilfe-panel');
    if (p) return p;
    p = document.createElement('aside');
    p.id = 'hilfe-panel'; p.className = 'hilfe-panel'; p.setAttribute('aria-label', 'Hilfe'); p.hidden = true;
    p.innerHTML = `<div class="hilfe-panel__kopf"><h2>Hilfe</h2><button type="button" class="btn btn--leise btn--klein" id="hilfe-zu" aria-label="Hilfe schließen">Schließen</button></div>
      <input type="search" id="hilfe-suche" class="suche" placeholder="Stichwort, z. B. Bild, Link, Entwurf, Titel" aria-label="Hilfe durchsuchen">
      <div id="hilfe-inhalt" class="hilfe-panel__inhalt"></div>`;
    document.body.append(p);
    p.querySelector('#hilfe-zu').addEventListener('click', schliessen);
    p.querySelector('#hilfe-suche').addEventListener('input', (e) => liste(e.target.value));
    p.addEventListener('click', (e) => {
      const a = e.target.closest('[data-thema]');
      if (a) { e.preventDefault(); zeige(a.dataset.thema); }
    });
    return p;
  }

  function liste(q) {
    const box = $('#hilfe-inhalt');
    const f = falte(q.trim());
    let treffer = T.map((t) => {
      if (!f) return { t, w: 0 };
      const worte = f.split(/\s+/);
      let w = 0;
      for (const x of worte) {
        if (falte(t.titel).includes(x)) w += 5;
        if (falte(t.stichworte).includes(x)) w += 3;
        if (falte(ohneTags(t.text)).includes(x)) w += 1;
        if (t.bilder && t.bilder.some((b) => falte(b.legende.join(' ')).includes(x))) w += 1;
      }
      return { t, w };
    });
    if (f) treffer = treffer.filter((x) => x.w > 0).sort((a, b) => b.w - a.w);
    if (!treffer.length) {
      box.innerHTML = `<p class="hilfe-leer">Nichts gefunden zu „${esc(q)}“. Versuch ein anderes Wort oder schau unter <a href="#" data-thema="probleme">Probleme lösen</a>.</p>`;
      return;
    }
    box.innerHTML = `<ul class="hilfe-liste">${treffer.map(({ t }) => {
      const roh = ohneTags(t.text).trim();
      let schnipsel = roh.slice(0, 110);
      if (f) {
        const i = falte(roh).indexOf(f.split(/\s+/)[0]);
        if (i > 40) schnipsel = '… ' + roh.slice(i - 30, i + 90);
      }
      return `<li><a href="#" data-thema="${t.id}"><b>${esc(t.titel)}</b><small>${esc(schnipsel)} …</small></a></li>`;
    }).join('')}</ul>`;
  }

  async function zeige(id) {
    const t = T.find((x) => x.id === id);
    if (!t) return liste('');
    const info = await bilderInfo();
    const box = $('#hilfe-inhalt');
    const bilder = (t.bilder || []).map((b) => {
      const i = info[b.name] || { marker: [] };
      const marker = i.marker.filter((m) => m.n <= b.legende.length)
        .map((m) => `<span class="hilfe-marker" style="left:${m.x}%;top:${m.y}%">${m.n}</span>`).join('');
      return `<figure class="hilfe-bild">
        <a class="hilfe-bild__rahmen" href="hilfe/${b.name}.webp" target="_blank" rel="noopener" title="Bild groß öffnen">
          <img src="hilfe/${b.name}.webp" ${i.w ? `width="${i.w}" height="${i.h}"` : ''} alt="Bildschirmfoto: ${esc(t.titel)}" loading="lazy">${marker}</a>
        <figcaption><ol>${b.legende.map((l) => `<li>${esc(l)}</li>`).join('')}</ol></figcaption></figure>`;
    }).join('');
    const siehe = (t.siehe || []).map((s) => T.find((x) => x.id === s)).filter(Boolean)
      .map((s) => `<a href="#" data-thema="${s.id}">${esc(s.titel)}</a>`).join('');
    box.innerHTML = `<p class="hilfe-zurueck"><a href="#" data-thema="">← Alle Themen</a></p>
      <article class="hilfe-artikel"><h3>${esc(t.titel)}</h3>${t.text}${bilder}
      ${siehe ? `<div class="hilfe-siehe"><h4>Passend dazu</h4>${siehe}</div>` : ''}</article>`;
    box.scrollTop = 0;
    zuletzt = id;
  }

  function oeffnen(thema) {
    const p = panel();
    p.hidden = false; offen = true;
    document.body.classList.add('hilfe-offen');
    if (thema) zeige(thema);
    else { $('#hilfe-suche').value = ''; if (zuletzt) zeige(zuletzt); else liste(''); }
    setTimeout(() => $('#hilfe-suche').focus(), 50);
  }
  function schliessen() {
    const p = $('#hilfe-panel'); if (p) p.hidden = true;
    offen = false; document.body.classList.remove('hilfe-offen');
  }

  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-hilfe]');
    if (b) { e.preventDefault(); offen && !b.dataset.hilfe ? schliessen() : oeffnen(b.dataset.hilfe); }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'F1') { e.preventDefault(); offen ? schliessen() : oeffnen(); }
    if (e.key === 'Escape' && offen && !document.querySelector('dialog[open]')) schliessen();
  });
  window.NaturHilfe = { oeffnen, schliessen, themen: T };
})();
