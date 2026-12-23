// Leonessa2/veve-sites — engine/tools/test_gel.mjs  (02/12/2026)
// ═══════════════════════════════════════════════════════════════════════════
// 🧊 BANC DU GEL A LA PREMIERE PUBLICATION
// ═══════════════════════════════════════════════════════════════════════════
// Rejoue `dataset()` sur l'echantillon hors ligne (comme test:quotas) :
//   1. avec `gel_a_la_publication`, le build ne publie QUE des adresses gelees ;
//   2. le gel (VEVE_GEL=1) choisit les nouvelles fiches et les ecrit ;
//      le build suivant publie exactement ces adresses-la ;
//   3. une adresse gelee reste reservee a son objet, meme sans page ;
//   4. une adresse gelee sans page redirige vers son set servi, sinon son rayon ;
//   5. la table nginx est bien formee, et nginx / le lanceur / la
//      reconstruction quotidienne sont branches.
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, cpSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { tableGel301 } from '../lib/gel301.mjs';

const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const base = mkdtempSync(join(tmpdir(), 'gel-'));
let echecs = 0;
const verifie = (titre, ok, detail = '') => {
  console.log(`  ${ok ? 'OK  ' : 'ECHEC'} ${titre}${detail ? ` — ${detail}` : ''}`);
  if (!ok) echecs++;
};

const RUNNER = join(base, 'runner.mjs');
writeFileSync(RUNNER, `
import { dataset } from ${JSON.stringify(join(RACINE, 'engine', 'lib', 'dataset.mjs'))};
import { gelerAdresses } from ${JSON.stringify(join(RACINE, 'engine', 'lib', 'gel.mjs'))};
const ds = await dataset();
let gel = null;
if (process.env.GELER === '1') gel = gelerAdresses(ds, { root: process.env.PROJECT_ROOT, site: 'test', log: () => {} });
const sansPageDansSetServi = [];
for (const c of ds.collections.values()) {
  for (const p of (c.pieces || [])) if (!p.path && p.uuid) sansPageDansSetServi.push({ uuid: p.uuid, slug: c.slug });
}
process.stdout.write('###' + JSON.stringify({
  items: ds.items.map((i) => ({ uuid: i.uuid, path: i.path })),
  gelSansPage: ds.gelSansPage, gel, sansPageDansSetServi: sansPageDansSetServi.slice(0, 200),
}));
`);

const commun = {
  min_price_points: 8, comic_leaf: 'rarity',
  quotas: { collectible: 10, comic: 8 }, quota_spillover: false, max_new_per_series: 0,
};
const root = join(base, 'site');
mkdirSync(join(root, 'sites', 'test'), { recursive: true });
mkdirSync(join(root, 'engine', 'data'), { recursive: true });
cpSync(join(RACINE, 'engine', 'data', 'sample'), join(root, 'engine', 'data', 'sample'), { recursive: true });
const pub = { ...commun, gel_a_la_publication: true };
writeFileSync(join(root, 'sites', 'test', 'manifest.yml'), [
  'site:', '  domain: test.local', '  brand: Test',
  'languages:', '  default: en', '  active: [en]',
  'publication:',
  ...Object.entries(pub).map(([k, v]) => (v && typeof v === 'object')
    ? `  ${k}:\n` + Object.entries(v).map(([k2, v2]) => `    ${k2}: ${v2}`).join('\n')
    : `  ${k}: ${v}`),
].join('\n') + '\n');
const TABLE = join(root, 'sites', 'test', 'slugs.json');

function tour(env = {}) {
  const r = spawnSync(process.execPath, [RUNNER], {
    cwd: RACINE,
    env: { ...process.env, PROJECT_ROOT: root, SITE: 'test', WAREHOUSE_OFFLINE: '1', VEVE_GEL: '', GELER: '', ...env },
    encoding: 'utf8',
  });
  const m = (r.stdout || '').split('###')[1];
  if (!m) { console.error(`  ! le tour n'a rien produit :\n${(r.stderr || r.stdout || '').slice(-1500)}`); process.exit(1); }
  return JSON.parse(m);
}

try {
  console.log('\n1. sans table : le build ne publie rien de neuf');
  const a = tour();
  verifie('aucune fiche non gelee publiee', a.items.length === 0, `${a.items.length} fiche(s)`);

  console.log('\n2. le gel choisit les nouvelles fiches, le build suivant les publie telles quelles');
  const g = tour({ VEVE_GEL: '1', GELER: '1' });
  verifie('le gel a ecrit la table', g.gel?.ecrit === true && existsSync(TABLE), JSON.stringify(g.gel));
  if (g.items.length < 5) { console.error(`   ! echantillon insuffisant (${g.items.length} fiches) : test invalide`); process.exit(1); }
  verifie('toutes les fiches du gel sont dans la table', g.gel.ajoutees === g.items.length, `${g.gel.ajoutees}/${g.items.length}`);
  const b = tour();
  const cle = (l) => l.map((x) => `${x.uuid}=${x.path}`).sort().join('|');
  verifie('le build publie exactement les adresses gelees', cle(b.items) === cle(g.items), `${b.items.length} fiche(s)`);
  verifie('aucune adresse gelee sans page quand tout est publie', (b.gelSansPage || []).length === 0, `${(b.gelSansPage || []).length}`);
  const table = JSON.parse(readFileSync(TABLE, 'utf8'));

  console.log('\n3. une adresse gelee reste reservee a son objet');
  const victime = g.items[0];
  writeFileSync(TABLE, JSON.stringify({ 'uuid-fantome-0000': victime.path }, null, 1) + '\n');
  const c = tour({ VEVE_GEL: '1' });
  const repris = c.items.find((i) => i.path === victime.path);
  verifie('aucune nouvelle fiche ne reprend l\'adresse d\'une fiche gelee absente', !repris,
    repris ? `${repris.uuid} a pris ${victime.path}` : victime.path);
  const decalee = c.items.find((i) => i.uuid === victime.uuid);
  verifie('l\'objet qui l\'aurait prise recoit une autre adresse', !!decalee && decalee.path !== victime.path, decalee?.path || '(absent)');

  console.log('\n4. une adresse gelee sans page redirige vers son set, sinon son rayon');
  // Des pieces sans page d'un set servi : certaines sont candidates (gelees,
  // elles seront publiees), d'autres n'ont pas de releves (elles ne le seront
  // pas, et doivent rediriger). On les gele toutes et on juge ces dernieres.
  // ⭐ L'echantillon n'a pas de piece sans releves : on en AJOUTE une au
  //   catalogue de la copie, dans le set d'un collectible publie (meme
  //   series_uuid), sans aucun prix.
  const CAT = join(root, 'engine', 'data', 'sample', 'catalogue.csv');
  const lignes = readFileSync(CAT, 'utf8').split('\n');
  const modele = g.items.find((i) => i.path.startsWith('/collectibles/'));
  const ligneModele = lignes.find((l) => modele && l.startsWith(`${modele.uuid},`));
  if (!ligneModele) { console.error('   ! aucun collectible publie dans l\'echantillon : test invalide'); process.exit(1); }
  const champs = ligneModele.split(',');
  champs[0] = 'sample-gel-sans-releves';
  champs[3] = 'Piece Sans Releves';
  writeFileSync(CAT, [lignes[0], champs.join(','), ...lignes.slice(1)].join('\n'));
  const pieces = [...g.sansPageDansSetServi, { uuid: 'sample-gel-sans-releves', slug: null }];
  const fantome = { ...table, 'uuid-fantome-0001': '/collectibles/serie-disparue/objet-disparu/' };
  pieces.forEach((p, k) => { fantome[p.uuid] = `/collectibles/serie-test/piece-${k}/`; });
  writeFileSync(TABLE, JSON.stringify(fantome, null, 1) + '\n');
  const d = tour();
  const par = Object.fromEntries((d.gelSansPage || []).map((x) => [x.uuid, x]));
  verifie('objet inconnu du catalogue -> racine du rayon', par['uuid-fantome-0001']?.cible === '/collectibles/',
    JSON.stringify(par['uuid-fantome-0001'] || null));
  const slugDe = Object.fromEntries((d.sansPageDansSetServi || []).map((p) => [p.uuid, p.slug]));
  for (const p of pieces) if (!p.slug) p.slug = slugDe[p.uuid];
  const jugees = pieces.filter((p) => par[p.uuid]);
  const fausses = jugees.filter((p) => par[p.uuid].cible !== `/collection/${p.slug}/`);
  verifie('piece sans page d\'un set servi -> page de son set', jugees.length > 0 && fausses.length === 0,
    jugees.length ? `${jugees.length - fausses.length}/${jugees.length}${fausses.length ? ` (ex. ${JSON.stringify(par[fausses[0].uuid])})` : ''}`
      : 'aucune piece sans releves dans l\'echantillon : test invalide');
  const publies = new Set(d.items.map((i) => i.uuid));
  verifie('les fiches gelees restent publiees', g.items.every((i) => publies.has(i.uuid)), `${d.items.length} fiche(s)`);
  verifie('une fiche gelee publiee n\'est jamais redirigee', d.items.every((i) => !par[i.uuid]));
} finally {
  rmSync(base, { recursive: true, force: true });
}

console.log('\n5. la table nginx et ses branchements');
const t = tableGel301([
  { chemin: '/collectibles/a/b/', cible: '/collection/a/' },
  { chemin: '/comics/x/1/rare/', cible: '/comics/' },
  { chemin: '/collectibles/a/b/', cible: '/collection/a/' },
  { chemin: '/collectibles/"oups"/', cible: '/collectibles/' },
  { chemin: '/collectibles/c/', cible: '/collectibles/c/' },
]);
verifie('chaque adresse avec et sans barre finale, sans doublon', t.adresses === 4, `${t.adresses} entree(s)`);
verifie('un chemin non sur est ecarte, pas echappe', t.ecartees === 2 && !t.texte.includes('"'), `${t.ecartees} ecartee(s)`);
verifie('format : un location exact par adresse, 301 en https par $proto_visiteur',
  t.texte.split('\n').filter((l) => l && !l.startsWith('#'))
    .every((l) => /^location = \/\S* \{ return 301 \$proto_visiteur:\/\/\$host\/\S*\/; \}$/.test(l)));
const conf = readFileSync(join(RACINE, 'nginx.server.conf'), 'utf8');
const sansCommentaires = conf.split('\n').filter((l) => !l.trim().startsWith('#')).join('\n');
const posServer = sansCommentaires.indexOf('server {');
const posInclude = sansCommentaires.indexOf('include /app/.reserve/gel-301.conf;');
verifie('nginx inclut la table DANS le server', posServer > -1 && posInclude > posServer);
// 🔴 02/12 : un `map` a cles longues a empeche le conteneur de demarrer
//   (map_hash_bucket_size, non reglable apres le `map` du nginx.conf d'Alpine).
verifie('aucun map a cles d\'adresses (le conteneur refusait de demarrer)', !/map \$uri\b/.test(sansCommentaires) && !/map_hash_/.test(sansCommentaires));
const lanceur = readFileSync(join(RACINE, 'docker-entrypoint.sh'), 'utf8');
verifie('le lanceur pose une table vide si elle manque, avant nginx -t',
  lanceur.includes('GEL301=/app/.reserve/gel-301.conf') && lanceur.indexOf('GEL301=') < lanceur.indexOf('nginx -t'));
const docker = readFileSync(join(RACINE, 'Dockerfile'), 'utf8');
verifie('l\'image embarque .reserve', docker.includes('COPY --from=build /app/.reserve ./.reserve'));
// 🔴 Le deploiement de e0faf78 est tombe la-dessus (02/12) : les bancs de
//   l'image tournent sur l'echantillon, jamais gele.
const etage = docker.slice(0, docker.indexOf('AS runtime'));
const posVeveGel = etage.indexOf('ENV VEVE_GEL=1');
const premierBanc = etage.search(/^RUN .*WAREHOUSE_OFFLINE=1/m);
verifie('l\'image fait choisir les fiches a ses bancs hors ligne (ENV VEVE_GEL=1 avant le premier)',
  posVeveGel > -1 && premierBanc > -1 && posVeveGel < premierBanc);
const ligneBuild = etage.split('\n').find((l) => /^RUN .*npm run build/.test(l)) || '';
verifie('le vrai build de l\'image reste strict (VEVE_GEL=0 sur sa ligne)', /VEVE_GEL=0 [^&;]*npm run build/.test(ligneBuild), ligneBuild.slice(0, 120));
const quotidien = readFileSync(join(RACINE, '.github', 'workflows', 'rebuild-daily.yml'), 'utf8');
verifie('la reconstruction quotidienne gele', quotidien.includes('lastmod-prix.mjs --site veveprice --geler'));
verifie('la table part dans le commit du jour', quotidien.includes('git add sites/veveprice/slugs.json'));
verifie('un gel refuse alerte', quotidien.includes("'^\\[gel\\] REFUSE'"));
// 💤 23/12/2026 — la veille : une construction par passage, et la bonne.
const commits = quotidien.split('\n').filter((l) => /^\s*git commit -m /.test(l));
const [duJour, indexnow] = [commits.find((l) => l.includes('${quoi}')) || '', commits.find((l) => l.includes('IndexNow')) || ''];
verifie('le commit du jour commande la construction (pas de mention « skip »)', duJour && !/\[skip c[id]\]/i.test(duJour), duJour);
verifie('le commit IndexNow n\'en commande pas une seconde ([skip cd])', indexnow.includes('[skip cd]'), indexnow);
const freeze = readFileSync(join(RACINE, 'engine', 'tools', 'freeze-slugs.mjs'), 'utf8');
verifie('freeze-slugs choisit les nouvelles fiches (VEVE_GEL=1)', freeze.includes("process.env.VEVE_GEL = '1'"));
const astro = readFileSync(join(RACINE, 'astro.config.mjs'), 'utf8');
verifie('l\'integration qui depose la table est branchee', /integrations: \[[^\]]*gel301\(\)/.test(astro));

console.log(echecs ? `\n${echecs} ECHEC(S)` : '\nGel a la premiere publication : tout est vert.');
process.exit(echecs ? 1 : 0);
