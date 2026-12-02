// Leonessa2/veve-sites — engine/lib/gel301.mjs  (02/12/2026)
// 🧊 La table des 301 des adresses gelees SANS page, au format d'un bloc
// `map` de nginx. Fonction pure : le banc (test_gel.mjs) la rejoue telle quelle.
//
// Chaque adresse est ecrite deux fois, avec et sans barre finale : nginx
// compare `$uri` tel quel, et un lien externe sans barre est courant.
// ⛔ Un chemin qui sort de [a-z0-9-_/] est ECARTE et compte, jamais echappe :
//   une ligne mal formee dans un `map` empeche nginx de demarrer.
export const FICHIER_GEL301 = 'gel-301.map';
const SUR = /^\/[a-z0-9][a-z0-9/_-]*\/$/;

export function tableGel301(gelSansPage = []) {
  const lignes = [];
  const vues = new Set();
  let ecartees = 0;
  for (const { chemin, cible } of gelSansPage) {
    if (!SUR.test(String(chemin)) || !SUR.test(String(cible)) || chemin === cible) { ecartees++; continue; }
    for (const cle of [chemin, chemin.slice(0, -1)]) {
      if (vues.has(cle)) continue;
      vues.add(cle);
      lignes.push(`${cle} ${cible};`);
    }
  }
  lignes.sort();
  const texte = '# Genere au build (engine/lib/astro_gel301.mjs) — ne pas editer.\n'
    + '# Adresses gelees dont la fiche n\'a plus de page -> 301 vers leur set ou leur rayon.\n'
    + lignes.join('\n') + (lignes.length ? '\n' : '');
  return { texte, adresses: vues.size, ecartees };
}
