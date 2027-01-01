/* MuscleMap — dessin du corps (face et dos), généré en SVG.
   Repère : 200 × 460 par vue, axe de symétrie x = 100. Chaque forme est décrite
   pour la moitié gauche puis symétrisée ; les points sont lissés en courbes de
   Bézier (Catmull-Rom). Source : design/body/shapes.py (même géométrie). */

const W = 200, H = 460;

function smooth(p, closed) {
  const n = p.length, t = 1 / 6, f = v => Math.round(v * 10) / 10;
  let d = `M${f(p[0][0])} ${f(p[0][1])}`;
  const last = closed ? n : n - 1;
  for (let i = 0; i < last; i++) {
    const p0 = closed ? p[(i - 1 + n) % n] : p[Math.max(0, i - 1)];
    const p1 = p[i];
    const p2 = closed ? p[(i + 1) % n] : p[i + 1];
    const p3 = closed ? p[(i + 2) % n] : p[Math.min(n - 1, i + 2)];
    d += `C${f(p1[0] + (p2[0] - p0[0]) * t)} ${f(p1[1] + (p2[1] - p0[1]) * t)} ${f(p2[0] - (p3[0] - p1[0]) * t)} ${f(p2[1] - (p3[1] - p1[1]) * t)} ${f(p2[0])} ${f(p2[1])}`;
  }
  return closed ? d + 'Z' : d;
}
const mirror = p => p.map(([x, y]) => [W - x, y]);
const outline = left => left.concat(left.slice(1, -1).reverse().map(([x, y]) => [W - x, y]));

const HEAD = [[100,12],[111,15],[118,26],[119,40],[116,52],[110,61],[100,65],[90,61],[84,52],[81,40],[82,26],[89,15]];
const NECK = [[88,48],[112,48],[114,78],[86,78]];
const TORSO = outline([[100,70],[88,71],[78,79],[62,86],[56,98],[58,120],[61,140],[62,162],[66,186],[70,206],[68,222],[64,238],[66,252],[100,264]]);
const BASE = [
  [HEAD, true], [NECK, true], [TORSO, true],
  [[[60,86],[46,86],[35,98],[31,118],[32,146],[34,172],[36,194],[44,204],[54,202],[58,188],[60,162],[62,138],[64,108]], false],
  [[[38,190],[29,206],[25,228],[25,250],[29,262],[42,262],[50,242],[57,216],[58,196]], false],
  [[[27,256],[23,272],[25,290],[32,302],[40,298],[44,280],[44,260]], false],
  [[[66,230],[56,254],[53,284],[56,314],[62,338],[72,350],[90,348],[93,324],[97,294],[100,270],[100,250]], false],
  [[[64,338],[60,356],[59,380],[62,404],[66,424],[69,436],[86,436],[88,414],[93,388],[95,362],[92,340]], false],
  [[[69,430],[63,442],[66,452],[90,452],[91,432]], false],
];

const FRONT_DECO = [
  [[92,52],[88,62],[91,74],[97,84],[95,70]],
  [[66,140],[62,148],[63,158],[70,161],[76,160],[70,152]],
  [[70,352],[68,370],[69,392],[72,414],[76,396],[76,370],[74,354]],
];
const FRONT = [
  ['fess_moy',  [[[69,229],[62,239],[57,254],[59,264],[65,252],[72,238]]]],
  ['trap_haut', [[[90,58],[86,68],[76,77],[62,85],[78,86],[90,80],[94,70]]]],
  ['delt_lat',  [[[58,86],[46,87],[37,97],[33,114],[35,132],[44,148],[48,126],[52,104],[56,92]]]],
  ['delt_ant',  [[[80,86],[68,84],[58,86],[52,104],[48,126],[46,146],[56,130],[62,112],[70,96]]]],
  ['pec_haut',  [[[99,89],[88,87],[80,88],[70,96],[62,110],[58,117],[72,110],[86,106],[99,106]]]],
  ['pec_mil',   [[[99,109],[86,109],[72,113],[59,119],[68,125],[84,131],[99,133]]]],
  ['pec_bas',   [[[99,136],[84,134],[68,127],[60,122],[62,131],[71,143],[85,151],[99,151]]]],
  ['bic_long',  [[[46,148],[40,160],[37,174],[39,190],[45,198],[49,180],[50,160]]]],
  ['bic_court', [[[52,146],[51,162],[51,180],[49,198],[54,196],[58,180],[59,160],[56,146]]]],
  ['brachial',  [[[37,178],[35,190],[38,201],[44,201],[41,190]]]],
  ['brachiorad',[[[40,200],[33,212],[29,228],[28,244],[32,247],[38,228],[46,208]]]],
  ['flech',     [[[48,205],[40,226],[34,248],[37,258],[44,258],[50,238],[56,216],[56,202]]]],
  ['abdos',     [[[99,155],[88,153],[86,171],[99,172]], [[99,176],[87,176],[86,195],[99,196]],
                 [[99,200],[87,200],[87,218],[99,219]], [[99,223],[87,223],[88,241],[93,253],[99,257]]]],
  ['obliques',  [[[84,166],[76,161],[67,163],[66,184],[70,206],[77,226],[86,240],[86,214],[85,190]]]],
  ['quad_ext',  [[[66,240],[60,252],[55,270],[53,292],[55,314],[61,332],[68,338],[72,322],[70,296],[68,268]]]],
  ['quad_droit',[[[74,242],[71,258],[71,282],[74,304],[78,322],[81,334],[85,322],[86,298],[84,272],[80,252]]]],
  ['quad_int',  [[[89,296],[85,310],[83,326],[85,340],[91,344],[95,334],[96,318],[94,304]]]],
  ['adduc',     [[[81,252],[86,264],[88,280],[92,292],[97,296],[99,280],[99,262],[94,254]]]],
  ['gastro',    [[[86,350],[92,356],[96,370],[95,386],[90,398],[85,388],[84,366]], [[65,350],[61,362],[59,378],[62,394],[66,388],[68,368]]]],
  ['soleaire',  [[[63,396],[63,412],[66,424],[69,410],[67,398]], [[88,400],[91,410],[88,424],[85,412]]]],
];
const FRONT_DETAILS = [
  [[70,176],[82,190]], [[72,200],[84,214]],
  [[84,96],[66,112]], [[88,114],[68,122]], [[88,140],[70,132]],
  [[52,100],[48,124]], [[66,92],[56,118]],
];
const BACK = [
  ['trap_haut', [[[99,54],[92,58],[88,68],[78,78],[64,86],[76,90],[88,92],[99,92]]]],
  ['trap_mil',  [[[99,95],[86,94],[72,91],[63,95],[68,103],[80,110],[92,118],[99,122]]]],
  ['trap_bas',  [[[99,125],[90,119],[80,113],[84,131],[91,150],[99,166]]]],
  ['delt_lat',  [[[58,87],[46,88],[37,98],[33,116],[35,134],[44,148],[44,128],[46,108],[52,94]]]],
  ['delt_post', [[[66,90],[58,88],[52,94],[46,108],[44,128],[46,140],[54,130],[62,112],[68,98]]]],
  ['coiffe',    [[[80,110],[70,104],[64,108],[62,119],[68,129],[79,131],[85,122]]]],
  ['grand_rond',[[[63,126],[59,134],[63,141],[75,143],[82,136],[71,133]]]],
  ['dorsal',    [[[87,134],[78,144],[67,146],[61,156],[63,176],[70,196],[80,214],[88,226],[89,204],[91,182],[96,170],[94,150]]]],
  ['lombaires', [[[99,172],[94,176],[91,196],[90,216],[93,236],[99,244]]]],
  ['tri_lat',   [[[43,148],[37,160],[35,176],[38,190],[44,186],[47,168],[48,152]]]],
  ['tri_long',  [[[50,136],[49,154],[48,172],[48,186],[54,190],[59,174],[61,154],[58,138]]]],
  ['tri_med',   [[[39,192],[38,200],[45,206],[55,202],[55,194],[46,191]]]],
  ['ext',       [[[40,206],[32,222],[28,242],[30,257],[38,257],[44,234],[50,212]]]],
  ['flech',     [[[52,210],[47,232],[42,257],[46,259],[52,238],[57,214]]]],
  ['fess_moy',  [[[96,229],[84,224],[70,228],[63,242],[66,252],[76,246],[88,240],[97,238]]]],
  ['fess_grand',[[[99,244],[88,242],[76,248],[66,258],[62,272],[65,286],[76,292],[90,292],[99,290]]]],
  ['ischio_bf', [[[64,294],[58,310],[58,328],[64,344],[72,334],[74,312],[72,298]]]],
  ['ischio_st', [[[76,297],[76,316],[80,334],[88,346],[94,326],[95,306],[92,295]]]],
  ['adduc',     [[[93,294],[96,314],[98,298]]]],
  ['gastro',    [[[64,350],[59,364],[60,384],[66,398],[74,388],[76,364],[72,352]], [[80,350],[78,372],[82,396],[88,402],[93,388],[94,366],[90,352]]]],
  ['soleaire',  [[[60,388],[62,404],[68,420],[72,412],[66,400]], [[92,392],[93,404],[88,420],[84,412],[90,402]]]],
];
const BACK_DETAILS = [[[99,60],[99,250]], [[70,262],[80,280]], [[82,300],[86,330]]];

/* ---------- corps féminin (v3.0) : même dessin, mêmes muscles, silhouette transformée ----------
   Torse : largeur multipliée selon la hauteur (épaules et taille plus étroites, hanches plus larges).
   Bras : un peu plus fins et légèrement écartés vers le bas (les mains passent à côté des hanches).
   Pectoraux : le muscle a la même forme que chez l'homme (éventail de la clavicule et du sternum vers l'humérus) ;
   la poitrine, posée dessus, n'est pas dessinée : la carte montre les muscles.
   Cheveux : coupe mi-longue, sous les muscles (pas un muscle). */
const F_WIDTH = [[0, .94], [66, .94], [78, .9], [90, .86], [125, .86], [160, .83], [196, .79], [214, .84], [236, 1.02], [256, 1.11], [300, 1.07], [345, .98], [400, .95], [460, .95]];
const F_ARM_IDS = new Set(['bic_long', 'bic_court', 'brachial', 'brachiorad', 'flech', 'ext', 'tri_lat', 'tri_long', 'tri_med']);
function table(t, y) {
  for (let i = 1; i < t.length; i++) if (y <= t[i][0]) { const [y0, a] = t[i - 1], [y1, b] = t[i]; return a + (b - a) * (y - y0) / (y1 - y0); }
  return t[t.length - 1][1];
}
const fTorso = p => p.map(([x, y]) => [100 - (100 - x) * table(F_WIDTH, y), y]);
const fArm = p => p.map(([x, y]) => [100 - ((100 - x) * .86 + Math.max(0, y - 150) * .07), y]);
// Cheveux mi-longs (jusqu'aux épaules), dessinés sous les muscles : ils ne cachent jamais un trapèze
const F_HAIR_FRONT = [[100,8],[111,10],[119,18],[122,30],[122,44],[123,58],[124,70],[121,78],[116,76],[115,62],[116,46],[115,32],[110,25],[100,22],[90,25],[85,32],[84,46],[85,62],[84,76],[79,78],[76,70],[77,58],[78,44],[78,30],[81,18],[89,10]];
const F_HAIR_BACK = [[100,8],[111,10],[119,18],[122,30],[123,46],[124,62],[123,74],[118,80],[108,82],[100,82],[92,82],[82,80],[77,74],[76,62],[77,46],[78,30],[81,18],[89,10]];
function femaleBase() {
  return BASE.map(([p, full], i) => [i >= 3 && i <= 5 ? fArm(p) : fTorso(p), full]);
}
function femaleList(list) {
  return list.map(([id, polys]) => [id, polys.map(p => F_ARM_IDS.has(id) ? fArm(p) : fTorso(p))]);
}

/* Pré-calcul des tracés (une fois par silhouette) : m = masculin (par défaut), f = féminin */
const both = p => [smooth(p, true), smooth(mirror(p), true)];
function prep(muscles, deco, details, hair) {
  return {
    deco: deco.flatMap(both).concat((hair || []).map(h => smooth(h, true))),
    muscles: muscles.map(([id, polys]) => [id, polys.flatMap(both)]),
    details: details.flatMap(p => [smooth(p, false), smooth(mirror(p), false)]),
  };
}
const F_FRONT = femaleList(FRONT), F_BACK = femaleList(BACK);
const KINDS = {
  m: {
    base: BASE.flatMap(([p, full]) => full ? [smooth(p, true)] : both(p)),
    views: { front: prep(FRONT, FRONT_DECO, FRONT_DETAILS), back: prep(BACK, [], BACK_DETAILS) },
    lists: { front: FRONT, back: BACK },
  },
  f: {
    base: femaleBase().flatMap(([p, full]) => full ? [smooth(p, true)] : both(p)),
    views: { front: prep(F_FRONT, FRONT_DECO.map(fTorso), FRONT_DETAILS.map(fTorso), [F_HAIR_FRONT]),
             back: prep(F_BACK, [], BACK_DETAILS.map(fTorso), [F_HAIR_BACK]) },
    lists: { front: F_FRONT, back: F_BACK },
  },
};
let kind = 'm';
/* 'm' (par défaut) ou 'f' : réglage « Silhouette » (settings.body) */
export function setBodyKind(k) { kind = k === 'f' ? 'f' : 'm'; }
export const bodyKind = () => kind;

/* Groupes visibles sur chaque vue, et zone verticale qu'ils occupent (pour les vignettes) */
const YS = { m: {}, f: {} };
for (const k of ['m', 'f'])
  for (const view of ['front', 'back'])
    for (const [id, polys] of KINDS[k].lists[view])
      for (const p of polys) for (const [, y] of p) {
        const key = view + ':' + id, o = YS[k];
        o[key] = o[key] ? [Math.min(o[key][0], y), Math.max(o[key][1], y)] : [y, y];
      }

/* sel : muscle coché mais pas encore enregistré, ou visé par un exercice. Vert vif en thème sombre, vert foncé en thème clair
   (v3.3.3) : ce qui ressort le plus du fond. Une fois enregistré, le muscle prend le vert normal (heat). Jamais rouge :
   le rouge ne veut dire que « à travailler » (v3.2.2). Mêmes valeurs dans app.css (--pick) et moves.js (THEMES.on). */
export const PALETTES = {
  dark: {
    base: '#22252a', deco: '#2d3137', gap: '#16181b', steel: '#454a52', dim: '#33373d', detail: '#0e0f11',
    heat: [52, 178, 106], target: '#d42a1c', sel: '#45ff94', off: '#2d3137',
    tones: ['#e8a33a', '#6f9ce8', '#b08ae0', '#d9cdb8'], hi: .16, lo: .30,
  },
  light: {
    base: '#d9d6d0', deco: '#cdcac4', gap: '#ffffff', steel: '#b3b8bf', dim: '#c9ccd1', detail: '#8d9198',
    heat: [33, 145, 80], target: '#c8231a', sel: '#0a5229', off: '#d3d0ca',
    tones: ['#d48a16', '#3f6fcf', '#8a5cc4', '#9c8f7a'], hi: .22, lo: .16,
  },
};
/* Mode daltonien (v3.2) : un motif par statut, en plus de la couleur (WCAG 1.4.1), et des couleurs choisies par
   le calcul : au moins 3:1 entre « à travailler » et « en récup », et avec le fond, y compris en simulant
   la deutéranopie, la protanopie, la tritanopie et le noir et blanc (WCAG 1.4.11).
   À travailler = hachures ('@t'), en récup = couleur pleine, prêt = contour seul ('@o'). Aplats sans ombrage : un statut = un seul aspect.
   Les nuances (tones) qui distinguent les muscles d'un groupe vont du clair au foncé, sans reprendre les couleurs des statuts. */
const CB = {
  dark: { cb: true, target: '@t', steel: '@o', dim: '@o', sel: '#8cc8f2', solid: '#1b6ca8', hatch: '#ffcc4d', hatch2: '#0e0f11', out: '#8d939b', hollow: '#16181b',
    tones: ['#f7f4ee', '#c39fe0', '#8a62ad', '#4e3568'] },
  light: { cb: true, target: '@t', steel: '@o', dim: '@o', sel: '#3f8fd6', solid: '#08284d', hatch: '#c46a00', hatch2: '#ffffff', out: '#6b7179', hollow: '#f8f7f4',
    tones: ['#2f1a47', '#6d4694', '#a27fc6', '#d9c6ea'] },
};
export const palette = (theme, cb) => cb ? { ...PALETTES[theme], ...CB[theme] } : PALETTES[theme];

/* Couleur « en récupération » : vert intense juste après la séance (1), qui s'estompe
   vers le gris acier « prêt » à la fin de la durée de récup réglée. Courbe adoucie (le vert reste
   franc la première moitié) et plancher de 35 % : tant qu'un muscle est « en récup », il reste
   visiblement vert ; il ne devient gris qu'en passant « prêt ». */
export function heatColor(pal, i) {
  if (pal.cb) return pal.solid;                 // mode daltonien : pas de dégradé, un seul aspect
  const s = hexRgb(pal.steel), x = Math.max(0, Math.min(1, i)), f = .35 + .65 * (1 - (1 - x) * (1 - x));
  return '#' + s.map((a, k) => Math.round(a + (pal.heat[k] - a) * f).toString(16).padStart(2, '0')).join('');
}
function hexRgb(h) { return [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); }

let uid = 0;
/* Un tracé de muscle, selon son remplissage : couleur, '@t' (hachures) ou '@o' (contour seul) */
let cid = 0;
function shape(d, c, pal, gid) {
  if (c === '@t') {
    const id = gid + 'c' + (++cid);
    return `<clipPath id="${id}"><path d="${d}"/></clipPath><path d="${d}" fill="url(#${gid}h)" stroke="${pal.hatch}" stroke-width="3.6" clip-path="url(#${id})"/><path d="${d}" fill="none" stroke="${pal.gap}" stroke-width="1.2" stroke-linejoin="round" pointer-events="none"/>`;
  }
  if (c === '@o') return `<path d="${d}" fill="${pal.hollow}" stroke="${pal.out}" stroke-width="1.2" stroke-linejoin="round"/>`;
  return `<path d="${d}" fill="${c}" stroke="${pal.gap}" stroke-width="1.1" stroke-linejoin="round"/>` + (pal.cb ? '' : `<path d="${d}" fill="url(#${gid})" pointer-events="none"/>`);
}
function viewMarkup(view, fill, pal, gid, dx = 0, y0 = 0, interactive = false, anim = null) {
  const V = KINDS[kind].views[view];
  let s = `<g transform="translate(${dx} ${-y0})">`;
  for (const d of KINDS[kind].base) s += `<path d="${d}" fill="${pal.base}"/>`;
  for (const d of V.deco) s += `<path d="${d}" fill="${pal.deco}" stroke="${pal.gap}" stroke-width="1.1"/>`;
  for (const [id, ds] of V.muscles) {
    const c = fill(id), a = anim && anim(id);
    s += `<g class="m${interactive ? ' tap' : ''}" data-m="${id}">`;
    for (const d of ds) s += shape(d, c, pal, gid);
    // fin de séance : l'aspect d'avant, posé par-dessus, s'efface après un éclat (sans animation, on voit l'aspect final)
    if (a) s += `<g class="was" style="animation-delay:${a.delay}s">${ds.map(d => shape(d, a.from, pal, gid)).join('')}</g><g class="flash" style="animation-delay:${a.delay}s">${ds.map(d => `<path d="${d}" fill="${pal.flash || '#f1eee8'}"/>`).join('')}</g>`;
    s += '</g>';
  }
  for (const d of V.details) s += `<path d="${d}" fill="none" stroke="${pal.detail}" stroke-width=".9" stroke-linecap="round" opacity=".55" pointer-events="none"/>`;
  return s + '</g>';
}
function defs(pal, gid) {
  if (pal.cb) return `<defs><pattern id="${gid}h" width="5.6" height="5.6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="5.6" height="5.6" fill="${pal.hatch}"/><rect width="1.7" height="5.6" fill="${pal.hatch2}"/></pattern></defs>`;
  return `<defs><radialGradient id="${gid}" cx="50%" cy="32%" r="70%"><stop offset="0" stop-color="#fff" stop-opacity="${pal.hi}"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="${pal.lo}"/></radialGradient></defs>`;
}

/* Corps entier, face + dos côte à côte. fill(id) → couleur. */
export function bodyPair(fill, pal, { interactive = false, label = '', anim = null, over = '' } = {}) {
  const gid = 'vol' + (++uid);
  return `<svg viewBox="0 0 416 460" role="img" aria-label="${label}" class="body">${defs(pal, gid)}`
    + viewMarkup('front', fill, pal, gid, 0, 0, interactive, anim)
    + viewMarkup('back', fill, pal, gid, 216, 0, interactive, anim) + over + '</svg>';
}

/* Petite silhouette (historique) : le corps gris est partagé (<symbol>), seuls les muscles travaillés sont dessinés */
export function miniBase(pal) {
  const one = view => { const V = KINDS[kind].views[view]; return KINDS[kind].base.map(d => `<path d="${d}" fill="${pal.base}"/>`).join('') + V.muscles.map(([, ds]) => ds.map(d => `<path d="${d}" fill="${pal.off}"/>`).join('')).join(''); };
  return `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><symbol id="minibody" viewBox="0 0 376 460"><g transform="translate(-20 0)">${one('front')}</g><g transform="translate(176 0)">${one('back')}</g></symbol></svg>`;
}
export function miniBody(muscles, color) {
  const set = new Set(muscles), one = view => KINDS[kind].views[view].muscles.filter(([id]) => set.has(id)).map(([, ds]) => ds.map(d => `<path d="${d}"/>`).join('')).join('');
  return `<svg class="mini" viewBox="0 0 376 460" aria-hidden="true"><use href="#minibody" width="376" height="460"/><g fill="${color}"><g transform="translate(-20 0)">${one('front')}</g><g transform="translate(176 0)">${one('back')}</g></g></svg>`;
}

/* ---------- étiquettes posées sur le corps (v3.2) : nom et jours de repos, reliés au muscle ----------
   Une place fixe par groupe musculaire (repère 416 × 460 de bodyPair) : les 13 étiquettes tiennent ensemble sans
   se toucher. v : vue du trait ; s : côté (l, r) ; m : muscle visé quand tout le groupe est concerné ; from : départ du trait.
   up : part des noms empilés qui monte (1 par défaut au-dessus des jambes).
   « alt » : autre place quand le muscle concerné ne se voit que de dos (arrière d'épaule, coiffe, extenseurs). */
const SLOTS = {
  epaules: { x: 12, y: 44, a: 'start', from: [24, 72], v: 'front', s: 'l', m: 'delt_lat', alt: { x: 240, y: 94, a: 'end', from: [243, 98], v: 'back', s: 'l', m: 'coiffe' } },
  pectoraux: { x: 134, y: 32, a: 'start', from: [146, 60], v: 'front', s: 'r', m: 'pec_haut' },
  trapezes: { x: 284, y: 32, a: 'end', from: [272, 60], v: 'back', s: 'l', m: 'trap_haut' },
  dos: { x: 404, y: 44, a: 'end', from: [378, 72], v: 'back', s: 'r', m: 'dorsal' },
  biceps: { x: 180, y: 146, a: 'start', from: [178, 152], v: 'front', s: 'r', m: 'bic_long' },
  triceps: { x: 238, y: 192, a: 'end', from: [241, 186], v: 'back', s: 'l', m: 'tri_lat', up: .4 },
  abdos: { x: 182, y: 240, a: 'start', from: [179, 235], via: [166, 235], v: 'front', s: 'r', m: 'abdos' },
  avantbras: { x: 6, y: 334, a: 'start', from: [22, 320], v: 'front', s: 'l', m: 'flech', alt: { x: 238, y: 284, a: 'end', from: [241, 278], v: 'back', s: 'l', m: 'ext' } },
  adducteurs: { x: 158, y: 322, a: 'start', from: [170, 309], v: 'front', s: 'r', m: 'adduc' },
  ischios: { x: 267, y: 346, a: 'end', from: [269, 340], v: 'back', s: 'l', m: 'ischio_bf' },
  quadriceps: { x: 151, y: 380, a: 'start', from: [154, 367], v: 'front', s: 'r', m: 'quad_ext' },
  mollets: { x: 262, y: 398, a: 'end', from: [264, 392], v: 'back', s: 'l', m: 'gastro' },
  fessiers: { x: 412, y: 351, a: 'end', from: [398, 337], v: 'back', s: 'r', m: 'fess_grand' },
};
/* centre d'un muscle (moitié gauche du dessin), sur la vue demandée ; le plus grand de ses tracés, sauf le grand droit (3e tablette) */
function center(m, view) {
  const e = KINDS[kind].lists[view].find(([id]) => id === m);
  if (!e) return null;
  const area = p => Math.abs(p.reduce((s, [x, y], i) => { const [x2, y2] = p[(i + 1) % p.length]; return s + x * y2 - x2 * y; }, 0));
  const p = m === 'abdos' ? e[1][2] : [...e[1]].sort((a, b) => area(b) - area(a))[0];
  return [p.reduce((s, q) => s + q[0], 0) / p.length, p.reduce((s, q) => s + q[1], 0) / p.length];
}
/* Muscles d'un groupe nommés un par un : ceux qui ne se voient que de dos vont sur l'autre place du groupe (« alt ») */
export function plateSplit(g, muscles) {
  const S = SLOTS[g]; if (!S || !S.alt) return [muscles];
  const a = muscles.filter(m => center(m, S.v)), b = muscles.filter(m => !center(m, S.v));
  return [a, b].filter(x => x.length);
}
const LH = 15;                                             // interligne des noms empilés
/* items : [{ group, muscles, lines, each, days, ago }] ; lines : un nom par ligne ; each : un trait vers chaque muscle
   (sinon un seul, vers le muscle principal du groupe) ; days '' = noms seuls ; ago : [avant, après] le chiffre, en petit (« il y a » 9 j). ink / num / halo : couleurs du texte, du chiffre et du contour */
export function plateLabels(items, { ink, num, line, halo }) {
  let lines = '', dots = '', names = '', nums = '', hits = '';
  const esc = v => String(v).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const small = (it, i) => it.ago && it.ago[i] ? `<tspan class="ago" fill="${ink}">${esc(it.ago[i])}</tspan>` : '';
  for (const it of items) {
    let S = SLOTS[it.group]; if (!S) continue;
    const seen = v => it.muscles.filter(m => center(m, v));
    if (S.alt && !seen(S.v).length) S = S.alt;
    const vis = seen(S.v); if (!vis.length) continue;
    // noms empilés : vers le haut au-dessus de la ceinture (le trait part du bas de l'étiquette), vers le bas pour les jambes
    const extra = (it.lines.length - 1) * LH, y0 = S.y - (S.y > 300 ? 0 : S.up != null ? extra * S.up : extra), yn = y0 + extra;
    const from = it.days || S.from[1] < S.y || S.y > 300 ? S.from : [S.from[0], S.from[1] - 20];
    for (const m of it.each ? vis : [vis.includes(S.m) ? S.m : vis[0]]) {
      const c = center(m, S.v), x = (S.s === 'l' ? c[0] : W - c[0]) + (S.v === 'back' ? 216 : 0), y = c[1];
      lines += `<path d="M${from[0]} ${from[1]}${S.via ? `L${S.via[0]} ${S.via[1]}` : ''}L${x.toFixed(1)} ${y.toFixed(1)}"/>`;
      dots += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3"/>`;
    }
    const w = Math.max(44, ...it.lines.map(l => l.length * 6.6));
    hits += `<rect class="tap" data-m="${it.muscles[0]}" x="${S.a === 'end' ? S.x - w : S.x}" y="${y0 - 16}" width="${w}" height="${42 + extra}" fill="transparent"/>`;
    it.lines.forEach((l, i) => { names += `<text x="${S.x}" y="${y0 + i * LH}" text-anchor="${S.a}">${esc(l)}</text>`; });
    if (it.days) nums += `<text x="${S.x}" y="${yn + 20}" text-anchor="${S.a}"${it.days.length > 5 ? ' font-size="16"' : ''}>${small(it, 0)}${esc(it.days)}${small(it, 1)}</text>`;
  }
  return `<g class="plate" aria-hidden="true"><g fill="none" stroke="${halo}" stroke-width="3.6">${lines}</g><g fill="none" stroke="${line}" stroke-width="1.2">${lines}</g><g fill="${ink}" stroke="${halo}" stroke-width="1.6">${dots}</g>`
    + `<g class="pname" fill="${ink}" stroke="${halo}">${names}</g><g class="pnum" fill="${num}" stroke="${halo}">${nums}</g>${hits}</g>`;
}

/* Vignette d'un groupe : seulement les vues où il apparaît, recadrée sur sa zone */
export function groupFigure(groupMuscles, fill, pal, label = '') {
  const views = ['front', 'back'].filter(v => groupMuscles.some(m => YS[kind][v + ':' + m]));
  let lo = 1e9, hi = -1e9;
  for (const v of views) for (const m of groupMuscles) { const r = YS[kind][v + ':' + m]; if (r) { lo = Math.min(lo, r[0]); hi = Math.max(hi, r[1]); } }
  let y0 = Math.max(0, lo - 26), y1 = Math.min(H, hi + 26);
  if (y1 - y0 < 150) { const c = (y0 + y1) / 2; y0 = Math.max(0, c - 75); y1 = Math.min(H, c + 75); }
  const x0 = 14, cw = 172, gap = 10, tw = views.length * cw + (views.length - 1) * gap;
  const gid = 'vol' + (++uid);
  let s = `<svg viewBox="0 0 ${tw} ${Math.round(y1 - y0)}" role="img" aria-label="${label}" class="fig">${defs(pal, gid)}`;
  views.forEach((v, i) => { s += viewMarkup(v, fill, pal, gid, i * (cw + gap) - x0, y0); });
  return s + '</svg>';
}
