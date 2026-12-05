// Leonessa2/veve-sites — engine/lib/sans_commentaires.mjs  (05/12/2026)
// ═══════════════════════════════════════════════════════════════════════════
// 🔒 CE QUI EST SERVI NE PORTE PAS NOS NOTES
// ═══════════════════════════════════════════════════════════════════════════
// Les sources du socle (src/socle/) et du thème sont abondamment commentées :
// noms internes, autres sites du réseau, historique des lots. Servies telles
// quelles, elles relient les sites entre eux et à leur propriétaire (mesuré le
// 05/12 : `socle-a356093ceb18.js`, 568 lignes de commentaires). On les retire
// AU BUILD, à l'endroit unique où chaque fichier servi est fixé, AVANT le
// calcul de l'empreinte (un contenu qui change change d'adresse).
//
// ⭐ `minifyWhitespace` SEUL : retire commentaires et blancs, sans renommer ni
//   réécrire une ligne de code (pas de `minifyIdentifiers`, pas de
//   `minifySyntax`) — le comportement est celui de la source.
// ⛔ PAS DE REPLI : un fichier qu'esbuild ne sait pas lire fait ÉCHOUER le
//   build. Le servir commenté serait exactement la fuite qu'on ferme.
//   `test:mots-internes` juge le résultat dans `dist/`.
import { transformSync } from 'esbuild';

function nettoyer(source, loader, nom) {
  try {
    const { code } = transformSync(source, { loader, minifyWhitespace: true, legalComments: 'none', charset: 'utf8' });
    return code;
  } catch (e) {
    throw new Error(`[sans-commentaires] ${nom} : esbuild ne sait pas le lire, le build s'arrête plutôt que de le servir commenté.\n${e.message}`);
  }
}

export const jsSansCommentaires = (source, nom = 'script') => nettoyer(source, 'js', nom);
export const cssSansCommentaires = (source, nom = 'feuille') => nettoyer(source, 'css', nom);
