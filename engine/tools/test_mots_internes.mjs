// Leonessa2/veve-sites — engine/tools/test_mots_internes.mjs  (05/12/2026)
// ═══════════════════════════════════════════════════════════════════════════
// 🔒 AUCUN MOT INTERNE DANS CE QUI EST SERVI
// ═══════════════════════════════════════════════════════════════════════════
// Mesuré le 05/12 : le socle et le thème servis portaient nos commentaires —
// le nom du propriétaire, celui du compte de code, les autres sites du réseau.
// N'importe qui pouvait relier les sites entre eux (règle anti-PBN).
//
// Ce banc lit TOUT ce que le site sert :
//   1. chaque fichier texte de `dist/` (`dist/client/` en mode serveur) ;
//   2. en mode serveur, les pages rendues à la demande (serveur démarré).
// Il ÉCHOUE au premier mot interne : le nom du propriétaire, le compte de
// code, le relecteur, GitHub, les fichiers de pilotage, et le nom de domaine
// de chaque AUTRE site du réseau (le sien est permis).
// ⭐ Seule tolérance, nommée : « github » dans une licence de fonte
//   (`*LICENSE*.txt`), que la licence impose de servir.
// ⭐ Mots entiers : « Predator » n'est pas « Preda ».
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { join, dirname, relative, basename, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';

const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const SITE = process.env.SITE || 'veveprice';
const SERVEUR = process.env.RENDERING === 'server';
const DIST = join(RACINE, 'dist', SERVEUR ? 'client' : '');

const SITES = ['veveprice', 'vevewiki', 'vevefrance', 'digitalcollectible', 'vevecollectors',
  'vevenews', 'vevemightys', 'veveguide', 'omifrance'];
const MOTS = ['preda', 'leonessa', 'leonessa2', 'relecteur', 'github', 'reseau\\.md', 'reprise\\.md', 'laposte',
  ...SITES.filter((s) => s !== SITE)];
const MOTIF = new RegExp(`(?<![a-z0-9])(${MOTS.join('|')})(?![a-z0-9])`, 'gi');
// ⭐ L'ANCIEN vevewiki que ce dépôt construit encore n'est plus servi sur
//   vevewiki.com (le moteur `charpente` du projet vevewiki l'a remplacé) : il
//   n'est construit que pour la CI. Ses trouvailles sont DITES, pas bloquantes
//   (son annuaire porte des pseudonymes et des liens de la communauté). Tout
//   site réellement servi depuis ce dépôt est jugé strictement.
const ANCIENS_NON_SERVIS = new Set(['vevewiki']);
const TEXTE = new Set(['.html', '.js', '.mjs', '.css', '.json', '.txt', '.xml', '.svg', '.webmanifest', '.map', '.md', '']);

let echecs = 0;
const trouvailles = [];
function juger(ou, texte) {
  const vus = new Map();
  for (const m of texte.matchAll(MOTIF)) {
    const mot = m[1].toLowerCase();
    if (mot === 'github' && /LICENSE/i.test(basename(ou)) && ou.endsWith('.txt')) continue;
    if (!vus.has(mot)) vus.set(mot, { n: 0, ex: texte.slice(Math.max(0, m.index - 40), m.index + 40).replace(/\s+/g, ' ') });
    vus.get(mot).n++;
  }
  for (const [mot, { n, ex }] of vus) trouvailles.push({ ou, mot, n, ex });
}

if (!existsSync(DIST)) {
  console.log(`⏸️  INDÉCIDABLE — ${DIST} est absent : ce banc se joue APRÈS \`npm run build\`.`);
  process.exit(0);
}
let fichiers = 0;
(function parcourir(d) {
  for (const e of readdirSync(d)) {
    const p = join(d, e);
    const st = statSync(p);
    if (st.isDirectory()) { parcourir(p); continue; }
    if (!TEXTE.has(extname(e).toLowerCase())) continue;
    fichiers++;
    juger(relative(DIST, p), readFileSync(p, 'utf8'));
  }
})(DIST);
console.log(`\n1. fichiers servis : ${fichiers} fichier(s) texte lus dans ${relative(RACINE, DIST) || 'dist'}/`);

if (SERVEUR && existsSync(join(RACINE, 'dist', 'server', 'entry.mjs'))) {
  const PORT = Number(process.env.PORT_BANC || 43271);
  const serveur = spawn(process.execPath, [join(RACINE, 'dist', 'server', 'entry.mjs')], {
    env: { ...process.env, HOST: '127.0.0.1', PORT: String(PORT) }, stdio: ['ignore', 'pipe', 'pipe'],
  });
  let pret = false;
  for (let i = 0; i < 60 && !pret; i++) {
    try { pret = (await fetch(`http://127.0.0.1:${PORT}/api/sante`)).ok; } catch { await new Promise((r) => setTimeout(r, 500)); }
  }
  if (!pret) { console.log('  ECHEC le serveur ne répond pas'); echecs++; }
  else {
    const PAGES = ['/', '/compte/', '/connexion/', '/market/', '/favoris/', '/alertes/', '/alertes/reglages/',
      '/dashboard/', '/classeur/', '/mint-hunter/', '/analytics/market/', '/analytics/catalogue/',
      '/analytics/collections/', '/analytics/chain/', '/connexion/?lang=fr', '/api/sante'];
    for (const p of PAGES) {
      const r = await fetch(`http://127.0.0.1:${PORT}${p}`, { redirect: 'manual' });
      juger(`(à la demande) ${p}`, await r.text());
    }
    console.log(`2. pages rendues à la demande : ${PAGES.length} lue(s)`);
  }
  serveur.kill();
} else {
  console.log('2. pages rendues à la demande : sans objet (site statique)');
}

for (const t of trouvailles) {
  console.log(`  ${ANCIENS_NON_SERVIS.has(SITE) ? 'NOTE ' : 'ECHEC'} ${t.ou} : « ${t.mot} » ×${t.n} — …${t.ex}…`);
}
if (ANCIENS_NON_SERVIS.has(SITE)) {
  console.log(`\n⏸️  ${SITE} : ancienne version, non servie — ${trouvailles.length} trouvaille(s) signalée(s), non bloquante(s).`);
  process.exit(echecs ? 1 : 0);
}
echecs += trouvailles.length;
console.log(echecs
  ? `\n${echecs} ECHEC(S) — un mot interne est servi. Le retirer de la source servie, ou du commentaire qui le porte.`
  : `\nAucun mot interne dans ce que sert ${SITE} (${MOTS.length} mots cherchés).`);
process.exit(echecs ? 1 : 0);
