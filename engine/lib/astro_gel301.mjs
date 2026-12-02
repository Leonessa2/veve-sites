// Leonessa2/veve-sites — engine/lib/astro_gel301.mjs  (02/12/2026)
// 🧊 Depose `.reserve/gel-301.map`, lu par nginx (nginx.server.conf, bloc
// `map $uri $gel_cible`). `.reserve/` est copie dans l'image et n'est PAS
// servi au public.
// ⭐ `astro:build:done` : `dataset()` est deja en memoire, l'appel est gratuit.
// ⛔ Jamais bloquant pour le build, mais jamais muet : sans la table, une
//   adresse gelee sans page rend un 404 au lieu d'une 301 — le site reste
//   servi. `docker-entrypoint.sh` pose une table vide et le DIT si elle manque.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { dataset } from './dataset.mjs';
import { tableGel301, FICHIER_GEL301 } from './gel301.mjs';

export default function gel301() {
  return {
    name: 'veve:gel301',
    hooks: {
      'astro:build:done': async ({ logger }) => {
        try {
          const ds = await dataset();
          const { texte, adresses, ecartees } = tableGel301(ds.gelSansPage || []);
          const dossier = join(process.env.PROJECT_ROOT || process.cwd(), '.reserve');
          mkdirSync(dossier, { recursive: true });
          writeFileSync(join(dossier, FICHIER_GEL301), texte);
          logger.info(`redirections des adresses gelees sans page : ${adresses} entree(s) nginx`
            + (ecartees ? `, ${ecartees} ECARTEE(S) (chemin non sur)` : ''));
        } catch (e) {
          logger.error(`table des 301 des adresses gelees NON deposee : ${e.message}`);
        }
      },
    },
  };
}
