// Leonessa2/veve-sites — engine/lib/gel.mjs  (02/12/2026)
// ═══════════════════════════════════════════════════════════════════════════
// 🧊 LE GEL DES ADRESSES, EN UN SEUL ENDROIT
// ═══════════════════════════════════════════════════════════════════════════
// Une fiche publiee garde son adresse A VIE (slugs.json : uuid -> chemin).
// Deux appelants, une seule regle :
//   · `freeze-slugs.mjs` (workflow « Geler les adresses », le dimanche) ;
//   · `lastmod-prix.mjs --geler` (reconstruction quotidienne) : le gel se fait
//     dans la MEME lecture de l'entrepot que les dates, et slugs.json part
//     dans le MEME commit que celui qui publie les nouvelles fiches.
// ⛔ On ne gele JAMAIS sur un catalogue N-1 : une adresse ecrite ici l'est
//   pour toujours, elle doit venir de la source fraiche.
// ⛔ On n'ecrit jamais une table vide (un entrepot injoignable effacerait la
//   garantie d'adresses stables).
import { writeFileSync, existsSync, readFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { migrerRacines } from './dataset.mjs';
import { getReplis } from '../data/warehouse.mjs';

export function cheminTable(root, site) {
  return join(root, 'sites', site, 'slugs.json');
}

/**
 * Ajoute a slugs.json les adresses des fiches de `ds` qui n'y sont pas.
 * La table ne fait que grandir : une adresse deja gelee ne change jamais.
 * @returns {{ ecrit: boolean, raison?: string, total?: number, ajoutees?: number, parRacine?: object }}
 */
export function gelerAdresses(ds, { root, site, log = console.log }) {
  const replis = getReplis();
  if (replis.length) {
    return { ecrit: false, raison: `catalogue lu en repli N-1 (${replis.map((r) => r.source).join(', ')}) : on ne gele pas` };
  }
  const out = cheminTable(root, site);
  const brut = existsSync(out) ? JSON.parse(readFileSync(out, 'utf8')) : {};
  // ⚠️ La MEME migration que celle appliquee au build, sinon elle ne vivrait
  // qu'en memoire.
  const { map, migres, abandonnes } = migrerRacines(brut);
  if (migres) log(`adresses migrees vers les racines au pluriel : ${migres}`);
  if (abandonnes.length) log(`adresses ecartees (racine qui n'est plus servie) : ${abandonnes.length} — ex. ${abandonnes[0]}`);

  const prises = new Set(Object.values(map));
  let ajoutees = 0;
  for (const i of ds.items) {
    if (map[i.uuid]) continue;
    // ⛔ Deux objets ne partagent jamais une adresse : `dataset()` reserve deja
    //   les chemins geles, ceci n'est que la ceinture.
    if (prises.has(i.path)) { log(`ATTENTION adresse deja gelee pour un autre objet, non reprise : ${i.path}`); continue; }
    map[i.uuid] = i.path;
    prises.add(i.path);
    ajoutees++;
  }
  if (!Object.keys(map).length) {
    return { ecrit: false, raison: 'aucune adresse a geler : on ne reecrit pas la table' };
  }
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, JSON.stringify(map, null, 1) + '\n');
  const parRacine = {};
  for (const p of Object.values(map)) { const r = p.split('/')[1]; parRacine[r] = (parRacine[r] || 0) + 1; }
  return { ecrit: true, total: Object.keys(map).length, ajoutees, parRacine };
}
