/* MuscleMap — calcul des états (récup / prêt / à cibler) et des priorités. */
import { GROUPS, FAMILIES, GROUP_OF, FAMILY_OF, ALL_MUSCLES, MUSCLES } from './data.js';
import { state, upsertSession } from './store.js';

const H = 3.6e6;

export const isTracked = m => !state.settings.excluded.includes(m);
export const trackedMuscles = g => GROUPS[g].muscles.filter(isTracked);

/* Dernière séance de chaque muscle (ms) */
export function lastWorked() {
  const map = {};
  for (const s of state.sessions) {
    const t = new Date(s.datetime).getTime();
    for (const m of s.muscles) if (!map[m] || t > map[m]) map[m] = t;
  }
  return map;
}

export function recHours(m) {
  const g = GROUP_OF[m];
  return g && GROUPS[g].size === 'big' ? state.settings.recBig : state.settings.recSmall;
}

/* État d'un muscle : { state: 'recover'|'ready'|'target'|'off', hours, days, intensity, never } */
export function muscleState(m, last, now = Date.now()) {
  const ts = last[m];
  const tracked = isTracked(m);
  if (!ts) return { state: tracked ? 'target' : 'off', never: true, hours: Infinity, days: Infinity, intensity: 0 };
  const hours = (now - ts) / H;
  const rec = recHours(m);
  const days = hours / 24;
  let st;
  if (hours < rec) st = 'recover';
  else if (days >= state.settings.targetDays) st = 'target';
  else st = 'ready';
  if (!tracked) st = 'off';
  return { state: st, never: false, hours, days, rec, intensity: hours <= 0 ? 1 : Math.max(0, 1 - hours / rec) };
}

export function allStates(now = Date.now()) {
  const last = lastWorked();
  const out = {};
  for (const m of ALL_MUSCLES) out[m] = muscleState(m, last, now);
  return out;
}

/* Groupes musculaires à travailler : une entrée par groupe qui a au moins un muscle en retard.
   - groupe entièrement en retard → on nomme le groupe ; partiellement → on nomme le(s) muscle(s) en retard (namedByGroup).
   - days : jours depuis la dernière fois qu'un de ces muscles a travaillé (v3.2 ; avant, le muscle le plus en retard
     donnait son chiffre à tout le groupe : « Épaules, 35 jours » alors que seule la coiffe était à 35).
   Tri : « jamais » d'abord, puis du plus ancien au plus récent. */
export function targets(states) {
  const items = [];
  for (const f of FAMILIES) for (const g of f.groups) {
    const tm = trackedMuscles(g);
    if (!tm.length) continue;
    const late = tm.filter(m => states[m].state === 'target');
    if (!late.length) continue;
    items.push({ group: g, family: f.id, muscles: late, whole: late.length === tm.length, ...restOf(late, states) });
  }
  items.sort((a, b) => (b.never - a.never) || (b.days - a.days));
  return items;
}
/* Repos d'un ensemble de muscles : celui du muscle travaillé en dernier. « older » : ceux qui attendent depuis plus longtemps */
export function restOf(ms, states) {
  const never = ms.every(m => states[m].never), days = Math.min(...ms.map(m => states[m].days));
  return { never, days, older: never ? [] : ms.filter(m => states[m].never || Math.floor(states[m].days) > Math.floor(days)) };
}

/* Liste « Jours de repos » (v3.2) : tous les groupes musculaires suivis. Un groupe dont une partie seulement est en
   retard donne deux lignes (« Dos » à jour, « Lombaires » en retard ; « Grand fessier » à jour, « Abducteurs » en retard).
   → [{ group, muscles, partial, state: 'target'|'ready'|'recover', days, never, older }] */
export function restRows(states) {
  const rows = [];
  for (const f of FAMILIES) for (const g of f.groups) {
    const tm = trackedMuscles(g);
    if (!tm.length) continue;
    const late = tm.filter(m => states[m].state === 'target'), ok = tm.filter(m => states[m].state !== 'target');
    if (late.length) rows.push({ group: g, muscles: late, partial: ok.length > 0, state: 'target', ...restOf(late, states) });
    if (ok.length) rows.push({ group: g, muscles: ok, partial: false, state: ok.some(m => states[m].state === 'recover') ? 'recover' : 'ready', ...restOf(ok, states) });
  }
  const late = r => r.state === 'target';
  return rows.sort((a, b) => (late(b) - late(a)) || (b.never - a.never) || (b.days - a.days));
}
/* Groupes musculaires qui passeront « à travailler » dans les 24 h */
/* → [{ group, muscles }] : seulement les muscles concernés */
export function dueTomorrow(states) {
  const T = state.settings.targetDays;
  return Object.keys(GROUPS).map(g => ({ group: g, muscles: trackedMuscles(g).filter(m => { const s = states[m]; return !s.never && s.days < T && s.days + 1 >= T; }) })).filter(x => x.muscles.length);
}

/* Titre « Priorité : … » — renvoie { kind, labels } :
   kind 'items' : les 2 premières priorités (v3.2 ; les autres noms sont sur le corps). Les groupes dont au moins la
   moitié des muscles suivis est à travailler passent avant les muscles isolés ; à égalité, « jamais » d'abord puis le
   plus en retard. Un groupe en partie en retard est cité par son muscle le plus en retard (les deux plus en retard
   s'il est seul dans le titre). Pas de nom de famille générique (« haut du corps ») : il englobait des muscles déjà travaillés.
   kind 'clear' (rien à travailler), 'first' (aucune séance). */
/* Nom du groupe ou noms des muscles ? (v3.3.4, partout : titre, corps, listes) Le nom du groupe veut dire « tout le
   groupe » : tous ses muscles suivis sont concernés. Sinon on nomme les muscles. Avant, la moitié suffisait :
   « Fessiers » quand seuls les abducteurs étaient en retard. Un seul muscle d'un groupe qui en compte plusieurs
   (les autres non suivis) est toujours nommé lui-même. */
export const namedByGroup = (g, muscles) => {
  const all = GROUPS[g].muscles, tm = trackedMuscles(g);
  return (muscles.length > 1 || all.length === 1) && (tm.length ? tm : all).every(m => muscles.includes(m));
};
export function priority(list, label, states) {
  if (!state.sessions.length) return { kind: 'first' };
  if (!list.length) return { kind: 'clear' };
  const main = it => it.muscles.length * 2 >= trackedMuscles(it.group).length;
  const top = [...list.filter(main), ...list.filter(it => !main(it))].slice(0, 2);
  const wait = m => states[m].never ? Infinity : Math.floor(states[m].days);
  const names = it => namedByGroup(it.group, it.muscles) ? [label(it.group, null)]
    : [...it.muscles].sort((a, b) => wait(a) === wait(b) ? 0 : wait(b) - wait(a)).map(m => label(null, m));
  return { kind: 'items', labels: top.length === 1 ? names(top[0]).slice(0, 2) : top.map(it => names(it)[0]) };
}

/* Régularité (historique, v3.2) : nombre de séances par groupe musculaire suivi et par semaine (lundi → dimanche).
   weeks : débuts de semaine, du plus ancien au plus récent ; → { rows: [{ group, counts }], weeks, since } ; since = 1re semaine
   avec une séance (index), pour ne pas compter comme « manquées » les semaines d'avant la première séance. */
export function regularity(weeks) {
  const idx = d => { const t = new Date(d).getTime(); let k = -1; for (let i = 0; i < weeks.length; i++) if (t >= weeks[i]) k = i; return k; };
  const rows = Object.fromEntries(FAMILIES.flatMap(f => f.groups).filter(g => trackedMuscles(g).length).map(g => [g, weeks.map(() => 0)]));
  let first = Infinity;
  for (const s of state.sessions) {
    first = Math.min(first, new Date(s.datetime).getTime());
    const k = idx(s.datetime); if (k < 0) continue;
    for (const g of new Set(s.muscles.map(m => GROUP_OF[m]))) if (rows[g]) rows[g][k]++;
  }
  return { rows: Object.entries(rows).map(([group, counts]) => ({ group, counts })), since: first === Infinity ? weeks.length : Math.max(0, idx(first)) };
}

/* Fin de séance (v3.2) : états avant (sans cette séance) et après */
export function sessionEffect(id, now = Date.now()) {
  const s = state.sessions.find(x => x.id === id);
  if (!s) return null;
  const after = allStates(now), all = state.sessions;
  state.sessions = all.filter(x => x.id !== id);
  const before = allStates(now);
  state.sessions = all;
  const n = st => ALL_MUSCLES.filter(m => st[m].state === 'target').length;
  return { session: s, before, after, turned: s.muscles.filter(m => MUSCLES[m] && isTracked(m) && before[m].state !== 'recover' && after[m].state === 'recover'), was: n(before), left: n(after), first: all.length === 1 };
}

/* Prochain muscle qui passera « à cibler » (quand rien ne l'est) ; muscles : ceux de son groupe qui y passeront le même jour */
export function nextTarget(states) {
  let best = null;
  for (const m of ALL_MUSCLES) {
    const s = states[m];
    if (!isTracked(m) || s.never) continue;
    const left = state.settings.targetDays - s.days;
    if (left > 0 && (!best || left < best.left)) best = { m, left };
  }
  if (best) best.muscles = trackedMuscles(GROUP_OF[best.m]).filter(m => !states[m].never && Math.ceil(state.settings.targetDays - states[m].days) === Math.ceil(best.left));
  return best;
}

/* Résumé d'une séance par groupe : [{ group, muscles, whole }] */
export function sessionGroups(muscles) {
  const out = [];
  for (const f of FAMILIES) for (const g of f.groups) {
    const ms = GROUPS[g].muscles.filter(m => muscles.includes(m));
    if (ms.length) out.push({ group: g, muscles: ms, whole: ms.length === GROUPS[g].muscles.length });
  }
  return out;
}
export const knownMuscles = list => list.filter(m => MUSCLES[m]);
export { FAMILY_OF, GROUP_OF };

/* Séance en cours : enregistrée au fur et à mesure (« Valider »), elle reste ouverte (open: true,
   lastAt = dernier ajout) jusqu'à « Terminer », ou se ferme toute seule 1 h après le dernier muscle
   validé. La fermeture est vérifiée à l'ouverture de l'app (pas de minuterie en arrière-plan) : le
   résultat est le même sur tous les appareils. */
export const AUTO_CLOSE = 3.6e6;
const lastAt = s => +s.lastAt || new Date(s.datetime).getTime();
export const liveEnds = s => lastAt(s) + AUTO_CLOSE;
export function openSession(now = Date.now()) {
  let best = null;
  for (const s of state.sessions) if (s.open && liveEnds(s) > now && (!best || lastAt(s) > lastAt(best))) best = s;
  return best;
}
export function closedCopy(s) { const { open, lastAt: _, ...rest } = s; return rest; }
/* Ferme les séances oubliées ; renvoie true si quelque chose a changé */
export function closeStale(now = Date.now()) {
  const keep = openSession(now);
  const stale = state.sessions.filter(s => s.open && s !== keep);
  stale.forEach(s => upsertSession(closedCopy(s)));
  return stale.length > 0;
}
