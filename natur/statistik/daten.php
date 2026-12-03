<?php
// Natur Besucherstatistik: liefert dem Verwaltungs-Tool die Tageszahlen.
// Zugang nur mit demselben GitHub-Schlüssel wie im Tool: Der Server fragt bei GitHub nach,
// ob der Schlüssel in zss-media schreiben darf. Der Schlüssel selbst wird nicht gespeichert,
// nur ein Hash davon für 10 Minuten, damit nicht jeder Aufruf GitHub fragt.
define('NATUR_STATISTIK', 1);
require __DIR__ . '/gemeinsam.php';

if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') { http_response_code(204); exit; }

$auth = $_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '';
if ($auth === '' && function_exists('getallheaders')) {
    foreach (getallheaders() as $k => $v) { if (strtolower($k) === 'authorization') $auth = $v; }
}
if (!preg_match('/^Bearer\s+([A-Za-z0-9_]{20,255})$/', trim($auth), $t)) {
    natur_json(401, ['fehler' => 'Anmeldung fehlt']);
}
$schluessel = $t[1];

function natur_zugang_ok(string $schluessel): bool {
    $cache = natur_datenordner() . '/zugang.json';
    $hash = hash('sha256', $schluessel);
    $liste = is_file($cache) ? (json_decode((string)file_get_contents($cache), true) ?: []) : [];
    $jetzt = time();
    $liste = array_filter($liste, function ($bis) use ($jetzt) { return $bis > $jetzt; });
    if (isset($liste[$hash])) return true;

    $url = 'https://api.github.com/repos/' . NATUR_REPO;
    $kopf = ['Authorization: Bearer ' . $schluessel, 'Accept: application/vnd.github+json', 'User-Agent: Natur-Statistik', 'X-GitHub-Api-Version: 2022-11-28'];
    $antwort = false;
    if (function_exists('curl_init')) {
        $c = curl_init($url);
        curl_setopt_array($c, [CURLOPT_RETURNTRANSFER => true, CURLOPT_HTTPHEADER => $kopf, CURLOPT_TIMEOUT => 10]);
        $antwort = curl_exec($c);
        $code = curl_getinfo($c, CURLINFO_HTTP_CODE);
        curl_close($c);
        if ($code !== 200) $antwort = false;
    } else {
        $ctx = stream_context_create(['http' => ['header' => implode("\r\n", $kopf), 'timeout' => 10, 'ignore_errors' => false]]);
        $antwort = @file_get_contents($url, false, $ctx);
    }
    $repo = $antwort ? json_decode($antwort, true) : null;
    if (empty($repo['permissions']['push'])) return false;

    $liste[$hash] = $jetzt + 600;
    @file_put_contents($cache, json_encode($liste), LOCK_EX);
    return true;
}

if (!natur_zugang_ok($schluessel)) natur_json(403, ['fehler' => 'Kein Zugang']);

$tage = max(1, min(400, (int)($_GET['tage'] ?? 90)));
$ordner = natur_datenordner();
$aus = [];
for ($i = $tage - 1; $i >= 0; $i--) {
    $d = date('Y-m-d', strtotime("-$i days"));
    $f = "$ordner/$d.json";
    $tag = is_file($f) ? json_decode((string)file_get_contents($f), true) : null;
    $aus[] = ['datum' => $d] + natur_objekte(is_array($tag) ? $tag : natur_leerer_tag());
}
natur_json(200, ['stand' => date('c'), 'tage' => $aus]);
