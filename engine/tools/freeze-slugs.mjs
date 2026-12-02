// Gele les adresses : une fiche publiee garde son URL A VIE (chemin complet,
// ex. /collectibles/cover-girls-s1/batgirl/), meme si VeVe renomme l'item.
// La table ne fait que grandir, jamais changer.
import { dataset } from '../lib/dataset.mjs';
import { SITE } from '../lib/manifest.mjs';
import { gelerAdresses } from '../lib/gel.mjs';

// 🧊 Geler, c'est choisir les nouvelles fiches : avec `gel_a_la_publication`,
// `dataset()` ne les calcule que sous VEVE_GEL=1 (lu a l'appel, pas a
// l'import). Sans cette ligne, ce script ne gelerait plus jamais rien.
process.env.VEVE_GEL = '1';

const ROOT = process.env.PROJECT_ROOT || process.cwd();
const ds = await dataset();
const r = gelerAdresses(ds, { root: ROOT, site: SITE });
if (!r.ecrit) {
  console.error(`gel refuse : ${r.raison}`);
  process.exit(1);
}
console.log(`slugs figes : ${r.total} au total ${JSON.stringify(r.parRacine)}, ${r.ajoutees} nouveaux`);
