<?php
// Natur Besucherstatistik: gemeinsame Teile für zaehler.php und daten.php.
// Daten liegen als eine JSON-Datei je Tag in statistik/daten/ (per .htaccess gesperrt).
// Gespeichert werden nur Zählerstände, keine IP-Adressen, keine Kennungen, kein User-Agent.
if (!defined('NATUR_STATISTIK')) { http_response_code(403); exit; }

const NATUR_REPO = 'ZieglerSchallschutzGmbH/zss-media';
const NATUR_AUFBEWAHRUNG_TAGE = 400;

date_default_timezone_set('Europe/Vienna');

function natur_datenordner(): string {
    $d = __DIR__ . '/daten';
    if (!is_dir($d)) { @mkdir($d, 0750, true); }
    if (!is_file($d . '/.htaccess')) {
        @file_put_contents($d . '/.htaccess', "<IfModule mod_authz_core.c>\n  Require all denied\n</IfModule>\n<IfModule !mod_authz_core.c>\n  Order allow,deny\n  Deny from all\n</IfModule>\n");
        @file_put_contents($d . '/index.html', '');
    }
    return $d;
}

function natur_leerer_tag(): array {
    return ['seiten' => [], 'herkunft' => [], 'geraet' => ['m' => 0, 'd' => 0]];
}

// Leere Listen als JSON-Objekt {} ausgeben, nicht als []
function natur_objekte(array $tag): array {
    foreach (['seiten', 'herkunft', 'geraet'] as $k) { $tag[$k] = (object)($tag[$k] ?? []); }
    return $tag;
}

function natur_json(int $code, $daten): void {
    http_response_code($code);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    header('X-Content-Type-Options: nosniff');
    echo json_encode($daten, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}
