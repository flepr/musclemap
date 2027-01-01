// MuscleMap — qui reçoit quelle notification, maintenant ? Logique pure (sans base ni réseau), testée dans Node.
// Plan validé par Fabien le 5 déc. 2026 (claude/notifications-plan.md) :
//  * Une notification par jour au plus, à l'heure de rappel (« auto » = 1 h avant l'heure habituelle de séance,
//    18 h sans historique ; ou heure fixe), envoyée dans les 3 h qui suivent, jamais entre 21 h 30 et 8 h.
//  * Rien un jour où une séance est enregistrée, ni pendant une séance en cours.
//  * Relances sans séance (J = jours depuis la dernière séance, remis à zéro à chaque séance) :
//    J1, J2, J3 (muscles prêts ; rien si aucun muscle suivi n'est prêt, ex. lendemain d'un full body),
//    J6, J9, J12, J15, J18 (priorité), J25, J32, J39 (priorité), J46 adieu façon Duolingo, puis silence.
//  * Alerte « à travailler » (pour celui qui s'entraîne mais oublie un groupe) : quand un groupe musculaire suivi
//    vient de passer « à travailler » (au moins la moitié de ses muscles suivis), une seule fois par passage,
//    de J1 à J3 (à la place de la relance du jour), 2 par semaine au plus.
//  * Noms (1er janv. 2027, comme l'app depuis la v3.3.4) : le nom du groupe veut dire « tout le groupe » ; si une partie seulement
//    est concernée, on nomme les muscles (« tes abducteurs », pas « tes fessiers »). Le moment de l'envoi n'en dépend pas.
//  * Seuls les muscles suivis comptent. Le calcul des états reprend js/logic.js (data.js : copie réduite de js/data.js, build-data.mjs).
import { GROUPS, MUSCLES, FAMILIES, ALL_MUSCLES, DEFAULTS } from './data.js';
import { POOLS, BODY, FORMS, MUSCLE_FORMS, ALERTS, ALERT_BONUS, BG, fill } from './texts.js';

export const SCHEDULE = { 1: 'p1', 2: 'p1', 3: 'p1', 6: 'p2', 9: 'p2', 12: 'p2', 15: 'p2', 18: 'p2', 25: 'p3', 32: 'p3', 39: 'p3', 46: 'bye' };
export const ALERT_MAX_J = 3;          // alerte seulement pour qui s'entraîne encore (dernière séance il y a 3 jours au plus) : elle remplace alors la relance du jour
export const ALERT_FRESH_MS = 3 * 86400_000;
export const ALERTS_PER_WEEK = 2;
export const DEFAULT_MIN = 18 * 60;
export const WINDOW_MIN = 180;
export const QUIET = { from: 21 * 60 + 30, to: 8 * 60 };
export const AUTO_LATEST = 20 * 60 + 30;
export const DEFAULT_TZ = 'Europe/Paris';
const H = 3.6e6;
const OPEN_MS = H;                     // une séance en cours se ferme 1 h après le dernier ajout (js/logic.js)
export const AHEAD_MS = 2 * H;          // états évalués 2 h après l'envoi : au moment de la séance que le rappel propose

const fmtCache = new Map();
export function localNow(now, tz) {
  let f = fmtCache.get(tz);
  if (!f) {
    const opt = { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' };
    try { f = new Intl.DateTimeFormat('en-CA', { ...opt, timeZone: tz || DEFAULT_TZ }); }
    catch { f = new Intl.DateTimeFormat('en-CA', { ...opt, timeZone: DEFAULT_TZ }); }
    fmtCache.set(tz, f);
  }
  const p = Object.fromEntries(f.formatToParts(now).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, min: Number(p.hour) * 60 + Number(p.minute) };
}
export const dayDiff = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400_000);
export function hash(s) {
  let h = 2166136261;
  for (const c of String(s)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
export function parseTime(s) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(s || ''));
  if (!m || +m[1] > 23 || +m[2] > 59) return null;
  return +m[1] * 60 + +m[2];
}

// Réglages utiles, avec les valeurs recommandées par défaut
const COLOURS = /\b(vert(e|s|es)?|rouges?|green|red(der)?)\b/i;
export function readSettings(raw) {
  const s = raw && typeof raw === 'object' ? raw : {};
  const num = (v, d) => (Number.isFinite(+v) && +v > 0 ? +v : d);
  const notif = s.notif && typeof s.notif === 'object' ? s.notif : {};
  return {
    recSmall: num(s.recSmall, DEFAULTS.recSmall), recBig: num(s.recBig, DEFAULTS.recBig), targetDays: num(s.targetDays, DEFAULTS.targetDays),
    excluded: Array.isArray(s.excluded) ? s.excluded : [],
    lang: notif.lang === 'fr' || (notif.lang !== 'en' && s.lang === 'fr') ? 'fr' : 'en',
    body: s.body === 'f' ? 'f' : 'm',
    cb: !!s.cb,                      // mode daltonien : pas de phrase qui parle de vert ou de rouge
    notif: { on: !!notif.on, time: notif.time || 'auto', tz: notif.tz || DEFAULT_TZ, since: notif.since || null },
  };
}
const validSessions = (list) => (Array.isArray(list) ? list : [])
  .filter((s) => s && typeof s.datetime === 'string' && !isNaN(Date.parse(s.datetime)) && Array.isArray(s.muscles));

// Heure d'envoi (minutes locales) : fixe, ou 1 h avant l'heure médiane de début des 10 dernières séances
export function sendMinute(cfg, sessions) {
  const fixed = parseTime(cfg.notif.time);
  if (fixed != null) return Math.min(Math.max(fixed, QUIET.to), QUIET.from - 15);
  const last = [...sessions].sort((a, b) => Date.parse(b.datetime) - Date.parse(a.datetime)).slice(0, 10)
    .map((s) => localNow(new Date(s.datetime), cfg.notif.tz).min).sort((a, b) => a - b);
  if (last.length < 3) return DEFAULT_MIN;
  const med = last[Math.floor((last.length - 1) / 2)];
  const t = Math.round((med - 60) / 15) * 15;
  return Math.min(Math.max(t, QUIET.to), AUTO_LATEST);
}

// États des muscles, comme js/logic.js
export function computeStates(sessions, cfg, now) {
  const last = {};
  for (const s of sessions) {
    const t = Date.parse(s.datetime);
    for (const m of s.muscles) if (!last[m] || t > last[m]) last[m] = t;
  }
  const out = {};
  for (const m of ALL_MUSCLES) {
    const tracked = !cfg.excluded.includes(m);
    const ts = last[m];
    if (!tracked) { out[m] = { state: 'off', tracked, last: ts }; continue; }
    if (!ts) { out[m] = { state: 'target', tracked, never: true, days: Infinity }; continue; }
    const hours = (now - ts) / H, days = hours / 24;
    const rec = GROUPS[groupOf(m)].size === 'big' ? cfg.recBig : cfg.recSmall;
    out[m] = { state: hours < rec ? 'recover' : days >= cfg.targetDays ? 'target' : 'ready', tracked, never: false, days, last: ts };
  }
  return out;
}
const GROUP_OF = {};
for (const g of Object.keys(GROUPS)) for (const m of GROUPS[g].muscles) GROUP_OF[m] = g;
const groupOf = (m) => GROUP_OF[m];
const ORDER = FAMILIES.flatMap((f) => f.groups);
const tracked = (g, st) => GROUPS[g].muscles.filter((m) => st[m].tracked);

// Groupe nommé en entier ? Même règle que namedByGroup (js/logic.js) : tous ses muscles suivis sont concernés ; un seul
// muscle suivi dans un groupe qui en compte plusieurs est nommé lui-même.
const wholeGroup = (g, ms, st) => (ms.length > 1 || GROUPS[g].muscles.length === 1) && tracked(g, st).every((m) => ms.includes(m));

// Liste de noms (« dos », « coiffe des rotateurs ») pour les muscles d'un état donné, dans l'ordre du titre « Priorité »
// (priority, js/logic.js) : groupes concernés au moins à moitié d'abord, « jamais » d'abord, puis le plus en retard ;
// dans un groupe concerné en partie, le muscle le plus en retard d'abord.
export function nameList(st, want, lang) {
  const items = [];
  for (const g of ORDER) {
    const tm = tracked(g, st);
    if (!tm.length) continue;
    const hit = tm.filter((m) => want.includes(st[m].state));
    if (!hit.length) continue;
    const never = hit.every((m) => st[m].never);
    const days = Math.min(...hit.map((m) => st[m].days));
    const late = hit.some((m) => st[m].state === 'target');
    const wait = (m) => (st[m].never ? Infinity : Math.floor(st[m].days));
    const names = wholeGroup(g, hit, st) ? [low(GROUPS[g][lang])]
      : [...hit].sort((a, b) => (wait(a) === wait(b) ? 0 : wait(b) - wait(a))).map((m) => low(MUSCLES[m][lang].name));
    items.push({ main: +(hit.length * 2 >= tm.length), late, never, days, names });
  }
  items.sort((a, b) => (b.main - a.main) || (b.late - a.late) || (b.never - a.never) || (b.days - a.days));
  return items.flatMap((x) => x.names);
}
const low = (s) => (s ? s.charAt(0).toLocaleLowerCase('fr') + s.slice(1) : s);
export function joinNames(names, lang) {
  const b = BODY[lang];
  const n = names.length <= 4 ? names.length : 3;
  const shown = names.slice(0, n), more = names.length - n;
  if (more > 0) return `${shown.join(', ')} ${fill(b.more, { n: more })}`;
  return shown.length < 2 ? shown.join('') : `${shown.slice(0, -1).join(', ')} ${b.and} ${shown[shown.length - 1]}`;
}

// Groupes qui viennent de passer « à travailler » : { g, m, at (passage), days } ; m : muscle nommé à la place du groupe
// quand une partie seulement est en retard (le dernier travaillé : « days » est son chiffre), sinon null
export function crossedGroups(st, cfg, now) {
  const out = [];
  for (const g of ORDER) {
    const tm = tracked(g, st);
    if (!tm.length) continue;
    const need = Math.ceil(tm.length / 2);
    const late = tm.filter((m) => st[m].state === 'target' && !st[m].never);
    const never = tm.filter((m) => st[m].never).length;      // jamais travaillés : « à travailler » depuis toujours
    const k = need - never;
    if (k <= 0 || late.length < k) continue;                  // groupe jamais travaillé : pas une nouveauté
    // instant où le groupe est devenu « à travailler » : quand le k-ième de ses muscles travaillés l'est devenu
    const at = late.map((m) => st[m].last + cfg.targetDays * 24 * H).sort((a, b) => a - b)[k - 1];
    if (now - at > ALERT_FRESH_MS) continue;
    const min = Math.min(...late.map((m) => st[m].days));
    const all = tm.filter((m) => st[m].state === 'target');
    out.push({ g, m: wholeGroup(g, all, st) ? null : late.find((m) => st[m].days === min), at, days: Math.floor(min) });
  }
  return out.sort((a, b) => b.days - a.days);
}

function pick(list, poolId, seed, lastPick) {
  let i = seed % list.length;
  if (list.length > 1 && lastPick[poolId] === i) i = (i + 1) % list.length;
  return i;
}

// u : { id, data: { sessions, settings }, logs: [{ kind, ref, sent_at, result }] } ; renvoie 0 ou 1 notification
export function planUser(u, now) {
  const cfg = readSettings(u.data && u.data.settings);
  if (!cfg.notif.on) return null;
  const sessions = validSessions(u.data && u.data.sessions);
  if (!sessions.length) return null;
  const local = localNow(now, cfg.notif.tz);
  const t = sendMinute(cfg, sessions);
  if (local.min < t || local.min >= Math.min(t + WINDOW_MIN, QUIET.from) || local.min < QUIET.to) return null;
  const logs = u.logs || [];
  if (logs.some((l) => l.kind === 'day' && l.ref === local.date)) return null;
  const nowMs = now.getTime();
  if (sessions.some((s) => s.open && (+s.lastAt || Date.parse(s.datetime)) + OPEN_MS > nowMs)) return null;
  const lastDay = sessions.map((s) => localNow(new Date(s.datetime), cfg.notif.tz).date).sort().pop();
  const J = dayDiff(lastDay, local.date);
  if (J <= 0) return null;

  const lang = cfg.lang, st = computeStates(sessions, cfg, nowMs + AHEAD_MS);
  const seed = hash(u.id + local.date);
  const lastPick = {};
  for (const l of [...logs].sort((a, b) => Date.parse(a.sent_at || 0) - Date.parse(b.sent_at || 0))) {
    const m = /^(\w+)#(\d+)/.exec(l.result || '');
    if (m) lastPick[m[1]] = +m[2];
  }
  const bg = BG[lang][cfg.body];
  const since = cfg.notif.since ? Date.parse(cfg.notif.since) : 0;
  const base = { ref: local.date, url: './', ttl: 4 * 3600 };

  // ── alerte « à travailler »
  if (J <= ALERT_MAX_J) {
    const week = logs.filter((l) => l.kind === 'alert' && l.result !== 'skipped' && nowMs - Date.parse(l.sent_at || 0) < 7 * 86400_000).length;
    const fresh = crossedGroups(st, cfg, nowMs + AHEAD_MS).filter((c) => c.at > since)
      .map((c) => ({ ...c, ref: `${c.g}|${new Date(c.at).toISOString().slice(0, 10)}` }))
      .filter((c) => !logs.some((l) => l.kind === 'alert' && l.ref === c.ref));
    if (fresh.length && week < ALERTS_PER_WEEK) {
      const c = fresh[0];
      // les titres « bonus » parlent de tout le groupe (« Les abdos se font aussi à la salle ») : pas pour un muscle seul
      const bonus = c.m ? [] : Object.values(ALERT_BONUS).filter((b) => b.groups.includes(c.g)).flatMap((b) => b[lang]);
      const titles = [...ALERTS[lang].map((f) => f(c.m ? MUSCLE_FORMS[lang][c.m] : FORMS[lang][c.g], c.days)), ...bonus];
      const i = pick(titles, 'alert', seed, lastPick);
      const others = nameList(st, ['target'], lang).filter((n) => n !== low(c.m ? MUSCLES[c.m][lang].name : GROUPS[c.g][lang]));
      const body = others.length ? fill(BODY[lang].alertMore, { n: c.days, list: joinNames(others, lang) }) : fill(BODY[lang].alert, { n: c.days });
      return { ...base, kind: 'alert', alertRef: c.ref, alsoAlert: fresh.slice(1).map((x) => x.ref), pool: 'alert', pick: i,
        title: fill(titles[i], { bg }), body, tag: 'musclemap-reminder' };
    }
  }

  // ── relances sans séance
  const phase = SCHEDULE[J];
  if (!phase) return null;
  let list = [];
  if (phase === 'p1') {
    list = nameList(st, ['ready', 'target'], lang);
    if (!list.length) return null;          // tout est encore en récup (lendemain d'un full body)
  } else if (phase !== 'bye') {
    list = nameList(st, ['target'], lang);
    if (!list.length) list = nameList(st, ['ready'], lang);
    if (!list.length) return null;
  }
  const titles = cfg.cb ? POOLS[lang][phase].filter((x) => !COLOURS.test(x)) : POOLS[lang][phase];
  const i = pick(titles, phase, seed, lastPick);
  const vars = { bg, w: Math.floor(J / 7), n: J, list: joinNames(list, lang) };
  return { ...base, kind: 'day', pool: phase, pick: i, title: fill(titles[i], vars), body: fill(BODY[lang][phase], vars), tag: 'musclemap-reminder' };
}
