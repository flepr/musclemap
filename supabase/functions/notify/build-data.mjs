// Génère data.js (fonction « notify ») à partir de js/data.js : seulement ce dont les règles ont besoin.
// À relancer après toute modification de js/data.js : node supabase/functions/notify/build-data.mjs
import fs from 'node:fs';
const D = await import(new URL('../../../js/data.js', import.meta.url));
const FAMILIES = D.FAMILIES.map(f => ({ id: f.id, groups: f.groups }));
const GROUPS = Object.fromEntries(Object.entries(D.GROUPS).map(([k, g]) => [k, { size: g.size, fr: g.fr, en: g.en, muscles: g.muscles }]));
const MUSCLES = Object.fromEntries(Object.entries(D.MUSCLES).map(([k, m]) => [k, { fr: { name: m.fr.name }, en: { name: m.en.name } }]));
const out = `// MuscleMap — copie réduite de js/data.js pour la fonction « notify » (générée par build-data.mjs, ne pas modifier à la main).
export const FAMILIES = ${JSON.stringify(FAMILIES)};
export const GROUPS = ${JSON.stringify(GROUPS)};
export const MUSCLES = ${JSON.stringify(MUSCLES)};
export const ALL_MUSCLES = Object.keys(MUSCLES);
export const DEFAULTS = ${JSON.stringify(D.DEFAULTS)};
`;
fs.writeFileSync(new URL('./data.js', import.meta.url), out);
console.log('data.js :', out.length, 'octets');
