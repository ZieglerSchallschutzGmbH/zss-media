<?php
// Natur Besucherstatistik: nimmt die Meldungen von assets/js/statistik.js entgegen und zählt sie zum heutigen Tag.
// Meldung "v" = Seitenaufruf {p, r, e, g}, Meldung "d" = Verweildauer {p, s, f}.
define('NATUR_STATISTIK', 1);
require __DIR__ . '/gemeinsam.php';

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') { http_response_code(405); exit; }

// Bots und Vorschaudienste nicht zählen (User-Agent wird nur geprüft, nicht gespeichert)
$ua = strtolower($_SERVER['HTTP_USER_AGENT'] ?? '');
if ($ua === '' || preg_match('/bot|crawl|spider|slurp|headless|lighthouse|preview|facebookexternalhit|python|curl|wget|java\/|go-http/', $ua)) {
    http_response_code(204); exit;
}

$roh = file_get_contents('php://input', false, null, 0, 1024);
$m = json_decode((string)$roh, true);
if (!is_array($m)) { http_response_code(400); exit; }

$seite = (string)($m['p'] ?? '');
if (!preg_match('/^[a-z0-9-]{1,80}\.html$/', $seite) || !is_file(dirname(__DIR__) . '/' . $seite)) {
    http_response_code(204); exit;
}

function natur_herkunft(string $host): string {
    $host = strtolower(trim($host));
    if ($host === '') return 'Direkt / unbekannt';
    if (!preg_match('/^[a-z0-9.-]{1,100}$/', $host)) return 'Andere';
    $host = preg_replace('/^(www|m|l|lm)\./', '', $host);
    $gruppen = [
        '/(^|\.)chatgpt\.com$|(^|\.)openai\.com$|(^|\.)perplexity\.ai$|(^|\.)claude\.ai$|(^|\.)gemini\.google\.com$/' => 'KI-Assistent',
        '/(^|\.)google\./' => 'Google', '/(^|\.)bing\.com$/' => 'Bing', '/(^|\.)duckduckgo\.com$/' => 'DuckDuckGo',
        '/(^|\.)ecosia\.org$/' => 'Ecosia', '/(^|\.)yahoo\./' => 'Yahoo', '/(^|\.)instagram\.com$/' => 'Instagram',
        '/(^|\.)facebook\.com$/' => 'Facebook', '/(^|\.)linkedin\.com$|^lnkd\.in$/' => 'LinkedIn',
    ];
    foreach ($gruppen as $muster => $name) { if (preg_match($muster, $host)) return $name; }
    return $host;
}

$art = $m['a'] ?? '';
$datei = natur_datenordner() . '/' . date('Y-m-d') . '.json';
$fh = @fopen($datei, 'c+');
if (!$fh) { http_response_code(500); exit; }
flock($fh, LOCK_EX);
$inhalt = stream_get_contents($fh);
$tag = $inhalt ? json_decode($inhalt, true) : null;
if (!is_array($tag)) $tag = natur_leerer_tag();
$s = $tag['seiten'][$seite] ?? ['v' => 0, 'e' => 0, 's' => 0, 'n' => 0];

if ($art === 'v') {
    $s['v']++;
    if (!empty($m['e'])) {
        $s['e']++;
        $h = natur_herkunft((string)($m['r'] ?? ''));
        if (count($tag['herkunft']) < 300 || isset($tag['herkunft'][$h])) {
            $tag['herkunft'][$h] = ($tag['herkunft'][$h] ?? 0) + 1;
        }
    }
    $g = ($m['g'] ?? '') === 'm' ? 'm' : 'd';
    $tag['geraet'][$g] = ($tag['geraet'][$g] ?? 0) + 1;
} elseif ($art === 'd') {
    $sek = (int)($m['s'] ?? 0);
    if ($sek < 1 || $sek > 1800) { flock($fh, LOCK_UN); fclose($fh); http_response_code(204); exit; }
    $s['s'] += $sek;
    if (!empty($m['f'])) $s['n']++;
} else {
    flock($fh, LOCK_UN); fclose($fh); http_response_code(400); exit;
}

$tag['seiten'][$seite] = $s;
ftruncate($fh, 0);
rewind($fh);
fwrite($fh, json_encode(natur_objekte($tag), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
fflush($fh);
flock($fh, LOCK_UN);
fclose($fh);

// Ab und zu alte Tage löschen
if (mt_rand(1, 200) === 1) {
    $grenze = date('Y-m-d', strtotime('-' . NATUR_AUFBEWAHRUNG_TAGE . ' days'));
    foreach (glob(natur_datenordner() . '/????-??-??.json') ?: [] as $f) {
        if (basename($f, '.json') < $grenze) @unlink($f);
    }
}

http_response_code(204);
