// ═══════════════════════════════════════════════════════════════════════════
// 🔴 LOT S0 (SEO, 01/12/2026) — L'INDEX A-Z DES SETS
// ═══════════════════════════════════════════════════════════════════════════
// Mesuré le 30/11 sur le vrai site : /sets/ et /collections/ ne relient que
// 60 des 3 256 pages de set ; les autres n'étaient atteintes qu'à travers les
// fiches, elles-mêmes à des dizaines de clics. L'index range TOUS les sets par
// initiale : accueil → lettre → set = 2 clics.
// ⭐ Une seule fonction décide de la lettre : les pages, la barre et le banc
//   la partagent (sinon une lettre de la barre pourrait mener à une page vide).
// ⛔ Les pages de lettre sont en `noindex,follow` et hors du plan du site :
//   ce sont des pages de passage, pas des pages à classer.

/** Lettre d'un set : a…z, ou « 0-9 » pour tout ce qui ne commence pas par une lettre latine. */
export function lettreSet(nom) {
  const c = String(nom || '').normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/^[^a-z0-9]+/i, '').charAt(0).toLowerCase();
  return c >= 'a' && c <= 'z' ? c : '0-9';
}

/** Les sets groupés par lettre, triés par nom ; seules les lettres non vides. */
export function setsParLettre(collections) {
  const m = new Map();
  for (const c of collections) {
    const l = lettreSet(c.name);
    if (!m.has(l)) m.set(l, []);
    m.get(l).push(c);
  }
  for (const v of m.values()) v.sort((a, b) => String(a.name).localeCompare(String(b.name), 'en', { numeric: true }));
  const ordre = ['0-9', ...'abcdefghijklmnopqrstuvwxyz'];
  return ordre.filter((l) => m.has(l)).map((l) => ({ lettre: l, sets: m.get(l) }));
}

export const cheminLettre = (l) => `/sets/a-z/${l}/`;
