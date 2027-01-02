/* MuscleMap — interface */
import { FAMILIES, GROUPS, MUSCLES, SHORT, GROUP_OF, ALL_MUSCLES, STUDIES, DEFAULTS } from './data.js';
import { EXERCISES, EQUIP, EX_BY_ID } from './exercises.js';
import { t, L, setLang, lang, locale } from './i18n.js';
import { state, load, save, upsertSession, deleteSession, restoreSession, updateSettings, uid, parseData, mergeInto, serialize } from './store.js';
import { allStates, targets, priority, nextTarget, restRows, restOf, dueTomorrow, regularity, sessionEffect, namedByGroup, isTracked, trackedMuscles, sessionGroups, knownMuscles, openSession, closeStale, closedCopy, liveEnds, AUTO_CLOSE } from './logic.js';
import { bodyPair, groupFigure, palette, heatColor, setBodyKind, plateLabels, plateSplit, miniBase, miniBody } from './body.js';
import { initSync, syncNow, login, logout, reconnect, connected, available, lastStatus, provider, loginOptions, lastProvider, isLocal, useLocal, migrating, accountsEnabled, deleteAccount, isBeta, setBeta, previousAccount, loginPending, setLastProvider, legacyAsk, legacyHop, legacySkip, legacyResult } from './sync.js';
import { backupCard, startBackupReminders, backupSeen } from './backup.js';
import { trackOpen, trackSession, trackEvent, statsConfigured, statsOn, setStats, migrateStatsChoice } from './stats.js';
import * as NF from './notify.js';
import { MOVE_COUNT, hasMove, moveCues, moveState, mountMove } from './player.js';
import { drawImage, shareOrSave, canShareFile, FORMATS } from './share.js';
import { isStandalone, guideHTML, installCard, startReminders, stopReminders, markSeen, promptInstall, onInstallChange, appUrl, tx, firstDue, firstSeen, markFirst, firstGuide, inAppBrowser, hostApp, intentUrl, isAndroid, isIOS } from './install.js';

const VERSION = '3.3.6';
/* Carte « Nouveautés » : montrée une fois aux personnes déjà inscrites (pas aux nouvelles, qui découvrent tout
   à l'accueil). Fermée = réglage synchronisé, elle ne revient sur aucun appareil. Changer NEWS pour en publier une autre. */
const NEWS = '3.3';
const $ = s => document.querySelector(s);
const esc = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const cap = s => s ? s.charAt(0).toLocaleUpperCase(locale()) + s.slice(1) : s;
const low = s => s ? s.charAt(0).toLocaleLowerCase(locale()) + s.slice(1) : s;
const gName = g => GROUPS[g][lang()];
const gSci = g => lang() === 'fr' ? GROUPS[g].sciFr : GROUPS[g].sciEn;
const mName = m => MUSCLES[m] ? L(MUSCLES[m], 'name') : m;
const mShort = m => SHORT[lang()][m] || mName(m);
/* Noms courts posés sur le corps (la place est comptée) */
const PLATE = {
  fr: { abdos: 'Abdos', ischios: 'Ischios', m: { pec_haut: 'Haut des pecs', pec_mil: 'Milieu pecs', pec_bas: 'Bas des pecs', delt_ant: 'Épaule avant', delt_lat: 'Épaule lat.', delt_post: 'Épaule arr.', coiffe: 'Coiffe', trap_haut: 'Haut trap.', trap_mil: 'Milieu trap.', trap_bas: 'Bas trap.', dorsal: 'Gd dorsal', grand_rond: 'Grand rond', lombaires: 'Lombaires', bic_long: 'Chef long', bic_court: 'Chef court', brachial: 'Brachial', tri_long: 'Chef long', tri_lat: 'Chef lat.', tri_med: 'Chef médial', brachiorad: 'Brachio-rad.', flech: 'Fléchisseurs', ext: 'Extenseurs', abdos: 'Grand droit', obliques: 'Obliques', fess_grand: 'Gd fessier', fess_moy: 'Abducteurs', quad_droit: 'Droit fém.', quad_ext: 'Vaste ext.', quad_int: 'Vaste int.', ischio_bf: 'Biceps fém.', ischio_st: 'Semi-tend.', adduc: 'Adducteurs', gastro: 'Gastroc.', soleaire: 'Soléaire' } },
  en: { ischios: 'Hams', m: { pec_haut: 'Upper chest', pec_mil: 'Mid chest', pec_bas: 'Lower chest', delt_ant: 'Front delt', delt_lat: 'Side delt', delt_post: 'Rear delt', coiffe: 'Rotator cuff', trap_haut: 'Upper trap', trap_mil: 'Mid trap', trap_bas: 'Lower trap', dorsal: 'Lats', grand_rond: 'Teres major', lombaires: 'Lower back', bic_long: 'Long head', bic_court: 'Short head', brachial: 'Brachialis', tri_long: 'Long head', tri_lat: 'Lateral head', tri_med: 'Medial head', brachiorad: 'Brachiorad.', flech: 'Flexors', ext: 'Extensors', abdos: 'Six-pack', obliques: 'Obliques', fess_grand: 'Glute max', fess_moy: 'Abductors', quad_droit: 'Rectus fem.', quad_ext: 'Outer quad', quad_int: 'Teardrop', ischio_bf: 'Outer ham', ischio_st: 'Inner ham', adduc: 'Adductors', gastro: 'Gastrocs', soleaire: 'Soleus' } },
};
const plateM = m => PLATE[lang()].m[m] || mName(m);
/* Étiquettes d'un groupe sur le corps : une seule à son nom s'il est concerné en entier ; sinon ses muscles, un nom par
   ligne, un trait vers chacun (deux étiquettes si certains ne se voient que de dos). → [{ group, muscles, lines }] */
const plates = (g, ms) => namedByGroup(g, ms) ? [{ group: g, muscles: ms, lines: [PLATE[lang()][g] || gName(g)] }]
  : plateSplit(g, ms).map(part => ({ group: g, muscles: part, lines: part.map(plateM), each: true }));
/* Même règle dans une phrase ou une liste : ['fessiers'] ou ['abducteurs'] */
const partNames = (g, ms) => namedByGroup(g, ms) ? [gName(g)] : ms.map(mName);
const fName = f => FAMILIES.find(x => x.id === f)[lang()];

/* ---------- icônes ---------- */
const I = {
  play: '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15a1 1 0 0 0 1.5.86l12-7.5a1 1 0 0 0 0-1.72l-12-7.5A1 1 0 0 0 7 4.5z"/></svg>',
  pause: '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="5" y="4" width="5" height="16" rx="1.2"/><rect x="14" y="4" width="5" height="16" rx="1.2"/></svg>',
  eye: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
  eyeOff: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/><path d="M4 4l16 16"/></svg>',
  cloud: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17.5 19H8a5 5 0 1 1 1.6-9.7A6 6 0 0 1 21 11.5 3.75 3.75 0 0 1 17.5 19z"/><path d="m9.5 13.5 2 2 3.5-3.5"/></svg>',
  cloudOff: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17.5 19H8a5 5 0 1 1 1.6-9.7A6 6 0 0 1 21 11.5 3.75 3.75 0 0 1 17.5 19z"/><path d="M12 10v3.5M12 16.5v.01"/></svg>',
  sync: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 11a8 8 0 0 0-14.3-4.9L4 8"/><path d="M4 4v4h4"/><path d="M4 13a8 8 0 0 0 14.3 4.9L20 16"/><path d="M20 20v-4h-4"/></svg>',
  chev: '<svg class="chev" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>',
  down: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>',
  up: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="m6 15 6-6 6 6"/></svg>',
  x: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  back: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>',
  check: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 5 5 9-10"/></svg>',
  cal: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
  plus: '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
  map: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="4.5" r="2.5"/><path d="M6 9.5c2 .8 4 1.2 6 1.2s4-.4 6-1.2"/><path d="M12 10.7V15m0 0-3 6m3-6 3 6"/></svg>',
  hist: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l3 2"/></svg>',
  musc: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6.5 6.5h11M6.5 17.5h11"/><rect x="2" y="4" width="4.5" height="5" rx="1"/><rect x="17.5" y="4" width="4.5" height="5" rx="1"/><rect x="2" y="15" width="4.5" height="5" rx="1"/><rect x="17.5" y="15" width="4.5" height="5" rx="1"/><path d="M12 6.5v11"/></svg>',
  set: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/></svg>',
  clear: '<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="currentColor"/><path d="m8.6 8.6 6.8 6.8m0-6.8-6.8 6.8" fill="none" stroke="var(--bg)" stroke-width="2.2" stroke-linecap="round"/></svg>',
  search: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
  sun: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
  moon: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>',
  dl: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12m0 0-4-4m4 4 4-4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/></svg>',
  ul: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V3m0 0-4 4m4-4 4 4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/></svg>',
  bell: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>',
  out: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l5-5-5-5M15 12H3"/></svg>',
  flask: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 3h6M10 3v6L4.5 19a1.5 1.5 0 0 0 1.3 2h12.4a1.5 1.5 0 0 0 1.3-2L14 9V3"/><path d="M7 15h10"/></svg>',
  google: '<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M22.6 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h5.9a5 5 0 0 1-2.2 3.3v2.7h3.6c2.1-1.9 3.3-4.8 3.3-8.1z"/><path fill="#34A853" d="M12 23c3 0 5.5-1 7.3-2.7l-3.6-2.7c-1 .7-2.2 1.1-3.7 1.1-2.9 0-5.3-1.9-6.2-4.5H2.1v2.8A11 11 0 0 0 12 23z"/><path fill="#FBBC05" d="M5.8 14.2a6.6 6.6 0 0 1 0-4.3V7.1H2.1a11 11 0 0 0 0 9.9z"/><path fill="#EA4335" d="M12 5.4c1.6 0 3.1.6 4.2 1.7l3.2-3.2A11 11 0 0 0 2.1 7.1l3.7 2.8C6.7 7.3 9.1 5.4 12 5.4z"/></svg>',
  microsoft: '<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path fill="#F25022" d="M2 2h9.5v9.5H2z"/><path fill="#7FBA00" d="M12.5 2H22v9.5h-9.5z"/><path fill="#00A4EF" d="M2 12.5h9.5V22H2z"/><path fill="#FFB900" d="M12.5 12.5H22V22h-9.5z"/></svg>',
  share: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 14V3m0 0-4 4m4-4 4 4"/><path d="M8 9.5H6.5A2.5 2.5 0 0 0 4 12v6.5A2.5 2.5 0 0 0 6.5 21h11a2.5 2.5 0 0 0 2.5-2.5V12a2.5 2.5 0 0 0-2.5-2.5H16"/></svg>',
  target: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.5"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg>',
};

/* ---------- dates ---------- */
const DAY = 864e5;
const startOfDay = d => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
const dayDiff = (ts, now = Date.now()) => Math.round((startOfDay(now) - startOfDay(ts)) / DAY);
const startOfWeek = d => { const x = startOfDay(d); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };
function isoWeek(d) { const x = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); const n = x.getUTCDay() || 7; x.setUTCDate(x.getUTCDate() + 4 - n); const y0 = new Date(Date.UTC(x.getUTCFullYear(), 0, 1)); return Math.ceil(((x - y0) / DAY + 1) / 7); }
const fmtLong = d => cap(new Date(d).toLocaleDateString(locale(), { weekday: 'long', day: 'numeric', month: 'long' }));
/* « 31 décembre », « 1er janvier », « December 31 » */
const fmtDay = d => new Date(d).toLocaleDateString(locale(), { day: 'numeric', month: 'long' }).replace(/^1 /, lang() === 'fr' ? '1er ' : '1 ');
const fmtTime = d => new Date(d).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' });
const fmtShort = d => new Date(d).toLocaleDateString(locale(), { day: 'numeric', month: 'short' });
function toInput(d) { const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 16); }
/* « aujourd'hui », « hier », « 8 j », « jamais » */
function rel(st, ts) {
  if (st.never) return t('neverShort');
  const dd = dayDiff(ts);
  if (dd <= 0) return st.hours < 1 ? t('minutesAgo', { n: Math.max(1, Math.round(st.hours * 60)) }) : t('hoursAgo', { n: Math.floor(st.hours) });
  if (dd === 1) return t('yesterday');
  return t('daysAgo', { n: Math.max(1, Math.floor(st.days)) });      // jours écoulés, comme sur la carte et dans « Jours de repos »
}

/* ---------- thème ---------- */
const mq = window.matchMedia ? matchMedia('(prefers-color-scheme: dark)') : null;
function themeName() {
  const p = state.settings.theme;
  return p === 'dark' || (p !== 'light' && mq && mq.matches) ? 'dark' : 'light';
}
function applyTheme() {
  const th = themeName();
  document.documentElement.dataset.theme = th;
  const m = document.querySelector('meta[name="theme-color"]');
  if (m) m.content = th === 'dark' ? '#0e0f11' : '#f3f1ed';
  document.documentElement.toggleAttribute('data-cb', !!state.settings.cb);
}
const pal = () => palette(themeName(), state.settings.cb);
/* Textes qui citent le vert ou le rouge : variante sans couleur en mode daltonien (clé + « Cb ») */
const tc = (k, v) => t(state.settings.cb ? k + 'Cb' : k, v);

/* ---------- état de l'interface ---------- */
const ui = { tab: 'map', overlay: null, sheet: null, search: '', qMap: '', unlocked: false };
let draft = null;   // séance en cours de saisie

/* ---------- rendu général ---------- */
function render() {
  setBodyKind(state.settings.body);
  if (!ui.unlocked) return;
  // séances oubliées fermées seulement après la première synchro : sinon une copie locale ancienne
  // écraserait une séance continuée entre-temps sur un autre appareil
  if (started) closeStale();
  renderTabs();
  const y = window.scrollY;
  const v = $('#view');
  v.innerHTML = ui.tab === 'map' ? viewMap() : ui.tab === 'history' ? viewHistory() : ui.tab === 'muscles' ? viewMuscles() : viewSettings();
  fitMap();
  mountNews();
  window.scrollTo(0, y);
  if (ui.sheet) renderSheet();
}
/* Accueil : le corps prend la place qui reste au-dessus du bouton « + », pour que la légende reste visible quand le
   titre tient sur deux lignes (jamais moins de 82 % de sa taille). Avec une carte (séance en cours, nouveautés…),
   l'écran défile de toute façon : taille normale. */
function fitMap() {
  const b = $('.fitbody .body'), l = $('.mapplate .legend'), plus = $('.fab .plus');
  if (!b || !l || !plus || (document.activeElement && document.activeElement.matches('input'))) return;
  b.style.maxHeight = '';
  if ($('#view .card')) return;
  const h = b.getBoundingClientRect().height, over = l.getBoundingClientRect().bottom + window.scrollY + 8 - plus.getBoundingClientRect().top;
  if (over > 0) b.style.maxHeight = Math.floor(Math.max(h * .82, h - over)) + 'px';
}
window.addEventListener('resize', fitMap);
if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitMap);
function renderTabs() {
  const tab = (id, icon, label) => `<button class="tab" data-act="tab" data-tab="${id}" ${ui.tab === id ? 'aria-current="page"' : ''}>${icon}${esc(label)}<span class="bar"></span></button>`;
  $('#tabs').setAttribute('aria-label', t('navMain'));
  $('#tabs').innerHTML = `<div class="in">${tab('map', I.map, t('tabMap'))}${tab('history', I.hist, t('tabHistory'))}`
    + `<button class="tab fab" data-act="workout" aria-label="${esc(t(openSession() ? 'continueWorkout' : 'newWorkout'))}"><span class="plus">${I.plus}${openSession() ? '<i class="livedot"></i>' : ''}</span>${esc(t('tabWorkout'))}</button>`
    + `${tab('muscles', I.musc, t('tabMuscles'))}${tab('settings', I.set, t('tabSettings'))}</div>`;
}

/* ---------- pastille de synchro ---------- */
/* En-tête de la carte (v3.2) : la pastille n'apparaît que s'il y a quelque chose à savoir (hors ligne, à reconnecter…) ;
   l'heure de synchro reste dans Réglages. Sans compte : l'icône seule. */
function syncPill() {
  const s = lastStatus;
  if (!available() || (connected() && (s.state === 'ok' || s.state === 'syncing'))) return '<span id="syncpill" hidden></span>';
  let cls = '', icon = I.cloud, txt;
  if (!connected()) { icon = I.cloudOff; cls = 'warn'; txt = t('syncLocal'); }
  else if (s.state === 'ok') { cls = 'ok'; txt = t('syncOk', { t: fmtTime(s.at) }); }
  else if (s.state === 'syncing') { icon = I.sync; txt = t('syncing'); }
  else if (s.state === 'offline') { icon = I.cloudOff; cls = 'warn'; txt = t('syncOffline'); }
  else if (s.state === 'error') { icon = I.cloudOff; cls = 'warn'; txt = t('syncError', { p: provider().id === 'mm' ? 'MuscleMap' : provider().name }); }
  else if (s.state === 'reauth') { icon = I.sync; cls = 'warn'; txt = t('syncReauth'); }
  else { icon = I.cloudOff; cls = 'warn'; txt = t('syncLocal'); }
  const long = s.state === 'reauth' || s.state === 'ok' || s.state === 'offline' || s.state === 'error' ? syncLine() : txt;
  return `<button class="pill ${cls}" id="syncpill" data-act="${s.state === 'reauth' ? 'reconnect' : connected() ? 'syncnow' : 'login'}" aria-label="${esc(long)}" title="${esc(long)}">${icon}${connected() ? `<span>${esc(txt)}</span>` : ''}</button>`;
}
function updateSyncUI() {
  const p = $('#syncpill'); if (p) p.outerHTML = syncPill();
  const r = $('#syncstatus'); if (r) r.textContent = syncLine();
  const b = $('#syncbtn'); if (b) b.outerHTML = syncBtn();
}
function syncBtn() {
  return lastStatus.state === 'reauth'
    ? `<button class="btn small acc" id="syncbtn" data-act="reconnect">${esc(t('reconnect'))}</button>`
    : `<button class="btn small" id="syncbtn" data-act="syncnow">${esc(t('syncNow'))}</button>`;
}
let verTaps = 0, verLast = 0;
const pvName = () => provider().id === 'mm' ? t('mmAccount') : provider().name;
function syncLine() {
  const s = lastStatus;
  if (!connected()) return t('notConnected');
  const p = provider().id === 'mm' ? 'MuscleMap' : provider().name;
  if (s.state === 'ok') return t('syncOkLong', { t: fmtTime(s.at), p });
  if (s.state === 'offline') return t('syncOfflineLong');
  if (s.state === 'error') return t('syncErrorLong', { p });
  if (s.state === 'reauth') return t('syncReauthLong', { a: provider().account });
  return t('syncing');
}

/* ---------- déménagement (v2.18) : l'app vit désormais sur musclem.app ----------
   L'ancienne adresse (flepr.github.io/musclemap) ne sert plus qu'à faire partir chacun sans rien perdre :
   - dans le navigateur, redirection immédiate (avec le compte utilisé et la langue, pour le bon bouton) ;
   - app installée : un seul écran, « installe la nouvelle » ;
   - sans compte avec des séances sur l'appareil (elles sont liées à l'ancienne adresse) : d'abord
     « Emporte tes séances » (se connecter, exporter un fichier, ou repartir de zéro).
   Sur musclem.app : « Bon retour ! » pour qui arrive d'ici avec un compte ; la première connexion d'un compte vide
   récupère l'ancien Google Drive / OneDrive (sync.js) ; sans compte, carte et Réglages « Récupérer mon ancien historique ». */
const NEW_HOME = 'https://musclem.app/';
const OLD_HOST = 'flepr.github.io';
const OLD_HOME = 'https://flepr.github.io/musclemap/';
const TRANSITION_END = Date.parse('2027-06-01');
const onOldHost = () => location.hostname === OLD_HOST;
const accountName = id => id === 'microsoft' ? 'Microsoft' : 'Google';
const FRESH_KEY = 'musclemap.moved.fresh';   // sans compte : « repartir de zéro sur musclem.app » choisi ici
const freshChosen = () => { try { return localStorage.getItem(FRESH_KEY) === '1'; } catch (e) { return false; } };
/* Rien qui ne vive que sur cet appareil : séances déjà dans un compte (MuscleMap, Google Drive, OneDrive), aucune séance,
   ou « repartir de zéro » choisi */
const movedSafe = () => !state.sessions.length || connected() || provider().known() || migrating() || freshChosen();
function movedTarget() {
  const q = new URLSearchParams(), from = previousAccount();
  if (from) q.set('from', from);
  q.set('lang', lang());
  return NEW_HOME + '?' + q.toString();
}
function renderMoved() {
  ui.unlocked = false;
  $('#app').hidden = true;
  const g = $('#gate'), m = ui.moved || {}, from = previousAccount();
  const head = `<div class="wordmark">MUSCLE<span>MAP</span></div><div class="tag">${esc(t('appTagline'))}</div>`;
  // Depuis l'app installée, un lien vers une autre adresse s'ouvre dans une fenêtre intégrée à l'app : on vise le navigateur
  const open = `<a class="btn" href="${esc(movedTarget())}" target="_blank" rel="noopener" data-act="movedopen">${esc(t('movedOpen'))}</a>`;
  const msg = { failed: t('gateFailed'), cancelled: t('gateCancelled') }[m.err] || '';
  if (movedSafe()) {
    // App installée (dans le navigateur, on a déjà été redirigé)
    const and = isAndroid();
    g.innerHTML = `${head}<div class="gwarn gmoved"><h2>${esc(t('movedTitle'))}</h2><p>${esc(t('movedIntro'))}</p>
      <ol class="isteps"><li>${esc(t('movedStep1'))}</li><li>${esc(t(and ? 'movedStep2And' : 'movedStep2Ios'))}</li>
      <li>${esc(from ? t('movedStep3', { a: accountName(from) }) : t('movedStep3Any'))}</li><li>${esc(t('movedStep4'))}</li></ol></div>
      <div class="ssos">${open}<button class="btn sso" data-act="movedcopy">${esc(t('instCopy'))}</button></div>
      <div class="gfoot">${langPill('gatelang')}</div>`;
  } else {
    // Sans compte, séances seulement ici : d'abord les emporter
    const btns = ['google', 'microsoft'].map(id => `<button class="btn sso" data-act="login" data-p="${id}">${I[id]}<span>${esc(t('gateWith', { a: accountName(id) }))}</span></button>`).join('');
    g.innerHTML = `${head}<div class="gwarn gmoved"><h2>${esc(t('takeTitle'))}</h2><p>${esc(t('takeIntro'))}</p>
      <p><b>${esc(t('takeAcct'))}</b></p></div>
      <div class="ssos">${btns}</div>
      <div class="gwarn gmoved"><p>${esc(t(m.exported ? 'takeExported' : 'takeFile'))}</p></div>
      <div class="ssos">${m.exported ? open : ''}<button class="btn sso" data-act="movedexport">${I.dl}<span>${esc(t('takeExport'))}</span></button></div>
      <button class="glocal" data-act="movedfresh">${esc(t('takeFresh'))}</button>
      <p class="err" role="alert">${esc(msg)}</p><div class="gfoot">${langPill('gatelang')}</div>`;
  }
  g.hidden = false;
}
const noneHere = () => !!(ui.moved && ui.moved.retrieve) && !state.sessions.length && !connected() && !provider().known() && !migrating();
function renderNone() {
  ui.unlocked = false; $('#app').hidden = true;
  const g = $('#gate');
  g.innerHTML = `<div class="wordmark">MUSCLE<span>MAP</span></div><div class="tag">${esc(t('appTagline'))}</div>
    <div class="gwarn gmoved"><h2>${esc(t('noneTitle'))}</h2><p>${esc(t(isStandalone() ? 'noneTextApp' : 'noneText'))}</p></div>
    <div class="ssos"><a class="btn" href="${esc(movedTarget())}">${esc(t('noneBack'))}</a></div><div class="gfoot">${langPill('gatelang')}</div>`;
  g.hidden = false;
}
async function oldHostBoot() {
  ui.moved = {};
  // Venu de musclem.app (« Récupérer mon ancien historique ») : si rien n'est ici, on l'explique au lieu de renvoyer aussitôt
  try { const q = new URLSearchParams(location.search); if (q.has('retrieve')) { ui.moved.retrieve = true; history.replaceState({}, '', location.pathname); } } catch (e) {}
  if (noneHere()) { renderNone(); return; }
  // Retour d'une connexion lancée depuis « Emporte tes séances » : on la termine (séances copiées dans le compte)
  if (loginPending()) {
    await initSync({ gate: r => { ui.moved.err = r; }, unlock() {}, status() {}, data() {}, idle: () => true }, { legacy: false });
  }
  if (movedSafe() && !isStandalone()) { location.replace(movedTarget()); return; }
  renderMoved();
}

/* ---------- sans compte sur musclem.app : « MuscleMap a été mis à jour » (séances restées dans l'ancienne version) ----------
   Carte tant qu'aucune séance n'est enregistrée ici et qu'elle n'a pas été fermée ; ensuite, toujours accessible
   dans Réglages › Synchronisation et données. */
const OLDLOCAL_KEY = 'musclemap.oldlocal.seen';
const oldLocalOffer = () => !onOldHost() && isLocal() && Date.now() < TRANSITION_END;
function oldLocalCard() {
  let seen = false; try { seen = localStorage.getItem(OLDLOCAL_KEY) === '1'; } catch (e) {}
  if (seen || !oldLocalOffer() || state.sessions.length) return '';
  return `<section class="card newscard" aria-labelledby="ol-h">
    <div class="nhead"><div class="tmain"><small>${esc(t('olEyebrow'))}</small><b id="ol-h">${esc(t('olCardTitle'))}</b></div>
      <button class="iconbtn" data-act="oldx" aria-label="${esc(t('close'))}">${I.x.replace('width="22" height="22"', 'width="20" height="20"')}</button></div>
    <p class="note" style="padding:0">${esc(t('olCardText'))}</p>
    <div class="ibtns"><button class="btn small acc" data-act="oldlocal">${esc(t('olCardGo'))}</button><button class="btn small" data-act="oldx">${esc(t('newsOk'))}</button></div>
  </section>`;
}
function oldLocalHTML() {
  return `<div class="ohdr"><button class="iconbtn" data-act="closeov" aria-label="${esc(t('back'))}">${I.back}</button><h1></h1><span></span></div>
    <div class="scroll"><div class="onb" style="padding-top:12px"><h2 class="h1">${esc(t('olTitle'))}</h2><p>${esc(t('olText'))}</p>
      <ol class="isteps"><li>${esc(t('olStep1'))}</li><li>${esc(t('olStep2'))}</li><li>${esc(t('olStep3'))}</li></ol>
      <a class="btn" href="${OLD_HOME}?retrieve=1">${esc(t('olOpen'))}</a>
      <p class="note">${esc(t('olFile'))}</p></div></div>`;
}

/* ---------- avec un compte : carte « Récupère tes séances » (ancien Google Drive / OneDrive), seulement si
   l'aller-retour silencieux de la première connexion n'a pas suffi ---------- */
function legacyCard() {
  if (!legacyAsk()) return '';
  return `<section class="card newscard" aria-labelledby="leg-h">
    <div class="nhead"><div class="tmain"><small>${esc(t('legEyebrow'))}</small><b id="leg-h">${esc(t('legTitle'))}</b></div>
      <button class="iconbtn" data-act="legno" aria-label="${esc(t('close'))}">${I.x.replace('width="22" height="22"', 'width="20" height="20"')}</button></div>
    <p class="note" style="padding:0">${esc(t('legText', { d: provider().account === 'Microsoft' ? 'OneDrive' : 'Google Drive' }))}</p>
    <div class="ibtns"><button class="btn small acc" data-act="legget">${esc(t('legGet'))}</button><button class="btn small" data-act="legno">${esc(t('legNo'))}</button></div>
  </section>`;
}

/* ---------- carte « Nouveautés » ----------
   v3.3 : les exercices animés, montrés par une vraie animation (js/player.js), puis les améliorations en une ligne. */
const NEWS_MOVE = 'pendlay';
function newsCard() {
  if (!state.settings.onboarded || state.settings.news === NEWS) return '';
  return `<section class="card newscard n32" aria-labelledby="news-h">
    <div class="nhead"><b id="news-h">${esc(t('newsTitle', { v: NEWS }))}</b>
      <button class="iconbtn" data-act="newsx" aria-label="${esc(t('close'))}">${I.x.replace('width="22" height="22"', 'width="20" height="20"')}</button></div>
    <div class="mvbox nmove"><canvas class="mvc" role="img" aria-label="${esc(exName(EX_BY_ID[NEWS_MOVE]))}"></canvas><span class="mvhint">${esc(exName(EX_BY_ID[NEWS_MOVE]))}</span><button class="mvplay"></button></div>
    <div class="ntxt"><b>${esc(t('n33Title', { n: MOVE_COUNT }))}</b><span>${esc(t('n33Text'))}</span></div>
    <div class="nbtns"><button class="btn plain" data-act="newstry">${esc(t('n33Try'))}</button><button class="btn small" data-act="newsx">${esc(t('newsOk'))}</button></div>
    <p class="nmore"><b>${esc(t('n32more'))}</b> ${esc(t('n33list'))}</p>
  </section>`;
}
const moveLook = () => ({ theme: themeName(), sex: state.settings.body === 'f' ? 'f' : 'm', on: [1, 3, 5].map(i => parseInt(pal().sel.slice(i, i + 2), 16)) });
const moveIcons = () => ({ play: I.play, pause: I.pause, playLabel: t('mvPlay'), pauseLabel: t('mvPause') });
function mountNews() { const h = $('.nmove'); if (h) mountMove(h, ui.newsMv || (ui.newsMv = moveState(NEWS_MOVE)), EX_BY_ID[NEWS_MOVE].m, moveLook, moveIcons()); }

/* ---------- image à partager (v3.1, js/share.js) ----------
   « Partager ma carte » (onglet Carte) ou icône de partage d'une séance (écran de la séance, toast de fin).
   L'image est préparée dès l'ouverture : Safari n'accepte le menu de partage que juste après un toucher. */
function shareSpec(kind, id, format, bg) {
  setBodyKind(state.settings.body);
  const p = palette(bg === 'light' ? 'light' : 'dark', state.settings.cb), green = heatColor(p, 1);
  const base = { format, bg, lang: locale(), views: [t('viewFront'), t('viewBack')], foot: ['musclem.app', t('imgFoot')] };
  if (kind === 'session') {
    const s = state.sessions.find(x => x.id === id);
    if (!s) return null;
    const ms = knownMuscles(s.muscles), set = new Set(ms), sg = sessionGroups(ms);
    const names = sg.map(x => gName(x.group));
    const title = names.length <= 4 ? listText(names) : listText(names.slice(0, 3), names.length - 3);
    const sub = `${ms.length === 1 ? t('counter1m') : t('counterM', { n: ms.length })} · ${sg.length === 1 ? t('counter1g') : t('counterG', { n: sg.length })}`;
    return { ...base, eyebrow: `${t('imgSession', { d: fmtDay(s.datetime) })} · ${fmtTime(s.datetime)}`, session: { title, sub },
      svg: bodyPair(m => set.has(m) ? green : isTracked(m) ? p.dim : p.off, p), legend: [{ color: green, label: t('imgWorked') }] };
  }
  const states = allStates(), tracked = ALL_MUSCLES.filter(isTracked);
  const n = tracked.filter(m => states[m].state === 'recover').length;
  const todo = tracked.filter(m => states[m].state === 'target').length;
  const one = n === 1 || (n === 0 && lang() === 'fr');   // en français, zéro est au singulier
  const legend = p.cb ? [{ color: green, label: t('stRecover') }, { out: p.out, label: t('stReady') }, { hatch: [p.hatch, p.hatch2], label: t('stTarget') }]
    : [{ color: green, label: t('stRecover') }, { color: p.steel, label: t('stReady') }, { color: p.target, label: t('stTarget') }];
  return { ...base, eyebrow: fmtLong(Date.now()), state: { n, color: green, label: t(one ? 'imgRecent1' : 'imgRecent').split('|'), todo, todoColor: p.cb ? p.hatch : p.target, todoLabel: t('imgTarget') },
    svg: bodyPair(mapFill(states, p), p), legend };
}
function openShare(kind, id) {
  if (kind === 'session' && !state.sessions.some(x => x.id === id)) return;
  if (ui.sheet) closeSheet();
  ui.share = { kind, id: id || null, format: ui.shareFmt || 'story', bg: ui.shareBg || themeName(), back: ui.overlay === 'workout' && draft ? 'workout' : ui.overlay === 'done' ? 'done' : null, tok: 0 };
  ui.overlay = 'share'; document.body.classList.add('locked');
  makeShare();
}
async function makeShare() {
  const sh = ui.share, tok = ++sh.tok;
  if (sh.url) URL.revokeObjectURL(sh.url);
  sh.url = null; sh.file = null; sh.err = false;
  renderOverlay();
  try {
    const blob = await drawImage(shareSpec(sh.kind, sh.id, sh.format, sh.bg));
    if (ui.share !== sh || sh.tok !== tok) return;
    const day = new Date(sh.kind === 'session' ? state.sessions.find(x => x.id === sh.id).datetime : Date.now());
    const ymd = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;
    sh.file = new File([blob], `musclemap-${t(sh.kind === 'session' ? 'imgFileSession' : 'imgFileMap')}-${ymd}.png`, { type: 'image/png' });
    sh.url = URL.createObjectURL(blob);
  } catch (e) {
    if (ui.share !== sh || sh.tok !== tok) return;
    sh.err = true;
  }
  if (ui.overlay === 'share' && ui.share === sh) renderOverlay();
}
function closeShare() {
  const sh = ui.share;
  if (sh && sh.url) URL.revokeObjectURL(sh.url);
  ui.share = null;
  if (sh && sh.back === 'workout' && draft) { ui.overlay = 'workout'; renderOverlay(); }
  else if (sh && sh.back === 'done' && ui.done) { ui.done.still = true; ui.overlay = 'done'; renderOverlay(); }
  else closeOverlay();
}
function shareHTML() {
  const sh = ui.share, [W, H] = FORMATS[sh.format];
  // l'aperçu prend toute la hauteur libre (unités de conteneur), sans faire défiler l'écran
  const r = (W / H).toFixed(4);
  const size = `aspect-ratio:${W} / ${H};width:min(100%, calc(min(58vh, 560px) * ${r}));width:min(100cqw, calc(100cqh * ${r}))`;
  const prev = sh.url
    ? `<img class="shimg" src="${sh.url}" alt="${esc(t('sharePreview'))}" style="${size}">`
    : `<div class="shimg wait ${sh.bg}" style="${size}"><span>${esc(t(sh.err ? 'shareError' : 'shareMaking'))}</span></div>`;
  const can = sh.file ? canShareFile(sh.file) : !!(navigator.share && navigator.canShare);
  const fmt = seg('sharefmt', sh.format, [{ v: 'story', html: esc(t('shareStory')) }, { v: 'post', html: esc(t('sharePost')) }], 'c2')
    + seg('sharebg', sh.bg, [{ v: 'dark', html: esc(t('shareBgDark')) }, { v: 'light', html: esc(t('shareBgLight')) }], 'c2');
  return `<div class="ohdr"><button class="iconbtn" data-act="sharex" aria-label="${esc(t('back'))}">${I.back}</button><h1>${esc(t(sh.kind === 'session' ? 'shareTitleSession' : 'shareTitleMap'))}</h1><span></span></div>
    <div class="scroll"><div class="shwrap">${fmt}<div class="shprev">${prev}</div><p class="note">${esc(t(can ? 'shareNote' : 'shareNoteSave'))}</p></div></div>
    <div class="ofoot"><div class="in"><button class="btn" data-act="sharego"${sh.file ? '' : ' disabled'}>${can ? I.share : I.dl}${esc(t(can ? 'shareBtn' : 'shareSave'))}</button></div></div>`;
}

/* ---------- rappels (v2.19, js/notify.js) : carte d'activation sur l'onglet Carte, une seule fois,
   dès qu'il y a une séance (compte connecté, appareil compatible) ; rubrique Réglages › Rappels ---------- */
function notifCard() {
  if (!NF.shouldOffer()) return '';
  NF.warmUp();
  return `<section class="card newscard" aria-labelledby="nf-h">
    <div class="nhead"><div class="tmain"><small>${esc(t('nfCardEyebrow'))}</small><b id="nf-h">${esc(t('nfCardTitle'))}</b></div>
      <button class="iconbtn" data-act="nflater" aria-label="${esc(t('close'))}">${I.x.replace('width="22" height="22"', 'width="20" height="20"')}</button></div>
    <p class="note" style="padding:0">${esc(t('nfCardText'))}</p>
    <div class="ibtns"><button class="btn small acc" data-act="nfon">${esc(t('nfCardGo'))}</button><button class="btn small" data-act="nflater">${esc(t('nfCardLater'))}</button></div>
  </section>`;
}
const hhmm = min => fmtTime(new Date(2000, 0, 1, Math.floor(min / 60), min % 60));
function notifSection() {
  const sup = NF.support(), p = NF.prefs();
  const row = (sub, btn) => `<div class="srow" style="min-height:64px"><span style="color:var(--ink-2)">${I.bell}</span><span class="tmain"><b>${esc(t('nfRow'))}</b><span>${esc(sub)}</span></span>${btn || ''}</div>`;
  let body;
  if (sup === 'account') body = row(t('nfAccount'), available() ? `<button class="btn small" data-act="login">${esc(t('connect'))}</button>` : '');
  else if (sup === 'ios-install') body = row(t('nfIos'), `<button class="btn small" data-act="instopen">${esc(t('nfHow'))}</button>`);
  else if (sup === 'unsupported') body = row(t('nfUnsupported'));
  else if (sup === 'denied' && !p.on) body = row(t('nfDenied'));
  else {
    const on = !!p.on, dev = NF.thisDevice();
    body = `<div class="srow" style="min-height:64px"><span style="color:var(--ink-2)">${I.bell}</span><span class="tmain"><b>${esc(t('nfRow'))}</b><span>${esc(t('nfRowSub'))}</span></span><button class="switch" role="switch" aria-checked="${on}" aria-label="${esc(t('nfRow'))}" data-act="${on ? 'nfoff' : 'nfon'}"><i></i></button></div>`;
    if (on) {
      const cur = /^\d{2}:\d{2}$/.test(p.time) ? p.time : 'auto';
      const opts = [`<option value="auto"${cur === 'auto' ? ' selected' : ''}>${esc(t('nfAuto', { t: hhmm(NF.autoMinute()) }))}</option>`];
      for (let h = 8; h <= 21; h++) { const v = String(h).padStart(2, '0') + ':00'; opts.push(`<option value="${v}"${cur === v ? ' selected' : ''}>${esc(hhmm(h * 60))}</option>`); }
      body += `<div class="srow" style="min-height:64px"><span class="tmain"><b>${esc(t('nfTime'))}</b><span>${esc(t('nfTimeSub'))}</span></span><select class="nfsel" id="nftime" aria-label="${esc(t('nfTime'))}">${opts.join('')}</select></div>`;
      if (sup === 'denied') body += row(t('nfDenied'));
      else if (dev === true) body += `<button class="srow" data-act="nftest" style="min-height:54px"><span class="tmain"><b style="font-weight:500">${esc(t('nfTest'))}</b></span></button>`;
      else if (dev === false) body += `<div class="srow" style="min-height:64px"><span class="tmain"><span>${esc(t('nfOtherDevice'))}</span></span><button class="btn small" data-act="nfon">${esc(t('nfThisDevice'))}</button></div>`;
    }
  }
  return `<section style="display:flex;flex-direction:column;gap:8px"><h2 class="sect">${esc(t('nfSec'))}</h2>
      <div class="group">${body}</div>${sup === 'ok' || p.on ? `<p class="note">${esc(t('nfNote'))}</p>` : ''}</section>`;
}
async function notifOn(btn) {
  if (btn) btn.disabled = true;
  const err = await NF.enable();
  if (btn) btn.disabled = false;
  if (err) { toast(t(nfMsg(err))); render(); return; }
  toast(t('nfOnOk')); render();
}
const nfMsg = err => ({ denied: 'nfDenied', dismissed: 'nfLaterToast' })[err] || 'nfError';
/* Dernière étape de l'accueil : la réponse à la demande du téléphone termine l'accueil dans tous les cas.
   Refus ou fermeture : on ne repropose pas ; panne (réseau…) : la carte reviendra après la première séance. */
async function onbNotifOn(btn) {
  if (ui.onbBusy) return;
  ui.onbBusy = true; btn.disabled = true;
  const err = await NF.enable();
  ui.onbBusy = false;
  if (err && err !== 'error') NF.dismissOffer();
  if (ui.overlay === 'onb') finishOnb();
  toast(t(err ? nfMsg(err) : 'nfOnOk'));
}
function finishOnb() {
  trackEvent('onboarding-termine'); startReminders(); updateSettings({ onboarded: true, news: NEWS });
  ui.onbStep = 1; ui.instTab = null; closeOverlay();
}

/* ---------- carte « Séance en cours » (onglet Carte) ---------- */
function groupTags(muscles) {
  return sessionGroups(knownMuscles(muscles)).map(x => x.whole ? `<span class="stag">${esc(gName(x.group))}</span>` : `<span class="stag part">${esc(gName(x.group))}<i> · ${esc(x.muscles.map(mShort).join(', '))}</i></span>`).join('');
}
function liveCard() {
  const s = openSession();
  if (!s) return '';
  return `<section class="card livecard" aria-labelledby="live-h">
    <div class="lhead"><span class="ldot" aria-hidden="true"></span><b id="live-h">${esc(t('liveTitle'))}</b><span class="note">${esc(t('liveCardSince', { t: fmtTime(s.datetime) }))}</span></div>
    <div class="stags" style="margin-top:0">${groupTags(s.muscles)}</div>
    <p class="note">${esc(t('liveAuto', { t: fmtTime(liveEnds(s)) }))}</p>
    <div class="ibtns"><button class="btn small acc" data-act="workout">${esc(t('liveContinue'))}</button><button class="btn small" data-act="livefinish">${esc(t('liveFinish'))}</button></div>
  </section>`;
}

/* ---------- carte ---------- */
function mapFill(states, p) {
  const none = !state.sessions.length;            // premier lancement : corps neutre, pas tout « à cibler »
  return m => {
    if (none) return isTracked(m) ? p.steel : p.off;
    const s = states[m];
    if (!s || s.state === 'off') return p.off;
    if (s.state === 'target') return p.target;
    if (s.state === 'recover') return heatColor(p, s.intensity);
    return p.steel;
  };
}
function legend(withOff) {
  return `<div class="legend"><span><i class="sw rec"></i>${esc(t('stRecover'))}</span><span><i class="sw ready"></i>${esc(t('stReady'))}</span><span><i class="sw tgt"></i>${esc(t('stTarget'))}</span>${withOff ? `<span><i class="sw off"></i>${esc(t('stOff'))}</span>` : ''}</div>`;
}
/* « a », « a et b », « a, b et c », « a, b, c et 2 autres » */
function listText(labels, more) {
  const xs = more ? [...labels, t(more > 1 ? 'listMorePl' : 'listMore', { n: more })] : labels;
  return xs.length < 2 ? xs.join('') : xs.slice(0, -1).join(', ') + t('listAnd') + xs[xs.length - 1];
}
/* Corps pleine largeur avec les noms posés dessus (« planche ») */
const plateInk = () => { const c = state.settings.cb, d = themeName() === 'dark'; return { ink: d ? '#f1eee8' : '#17191c', line: d ? '#c9ccd1' : '#3c4148', halo: d ? '#0e0f11' : '#f3f1ed', num: c ? (d ? '#ffcc4d' : '#9a5200') : d ? '#ef6153' : '#bb2318' }; };
function plateBody(fill, items, act, label, extra = {}) {
  const c = plateInk(), p = { ...pal(), gap: c.halo };
  return `<div class="plate-body" data-bodyact="${act}">${bodyPair(fill(p), p, { interactive: true, label, over: plateLabels(items, c), ...extra })}</div>`;
}
/* « il y a 9 j », « 9 d ago » : les mots autour du chiffre, posés en petit sur le corps */
const agoParts = () => t('plateAgo', { n: '|' }).split('|');
const daysTxt = (never, days) => never ? t('neverShort') : t('daysAgo', { n: Math.floor(days) });
/* Jours d'une étiquette : un chiffre s'il vaut pour tous ses muscles, sinon un par nom, dans le même ordre (« 13 · 46 j ») */
function plateDays(it, states) {
  if (!it.each) { const r = restOf(it.muscles, states); return { days: daysTxt(r.never, r.days), ago: r.never ? null : agoParts() }; }
  const xs = it.muscles.map(m => states[m].never ? null : Math.floor(states[m].days));
  if (xs.every(x => x === xs[0])) return { days: daysTxt(xs[0] === null, xs[0]), ago: xs[0] === null ? null : agoParts() };
  return { days: xs.includes(null) ? xs.map(x => daysTxt(x === null, x)).join(' · ') : t('daysAgo', { n: xs.join(' · ') }), ago: null };
}

/* Jours de repos (v3.2) : une barre par groupe musculaire suivi ; au-delà du trait (seuil réglé), il est à travailler */
function restSection(states) {
  const T = state.settings.targetDays, max = T * 3, rows = restRows(states);
  const due = dueTomorrow(states).flatMap(x => partNames(x.group, x.muscles)).map(low);
  const lab = { target: t('stTarget'), ready: t('stReady'), recover: t('stRecover') };
  const html = rows.map(r => {
    // la partie à jour d'un groupe garde son nom (« Dos »), sauf si elle se réduit à un muscle (« Grand fessier »)
    const name = r.muscles.length === 1 ? partNames(r.group, r.muscles)[0]
      : r.state !== 'target' || namedByGroup(r.group, r.muscles) ? gName(r.group) : `${gName(r.group)} · ${r.muscles.map(mShort).join(', ')}`;   // « Trapèzes · haut, bas »
    const older = r.older.slice(0, 2).map(m => t('restOlder', { m: cap(mShort(m)), d: daysTxt(states[m].never, states[m].days) })).join(', ');
    const d = daysTxt(r.never, r.days), w = r.never ? 100 : Math.max(2.5, Math.min(100, r.days / max * 100));
    return `<button class="rrow ${r.state}" data-act="sheet" data-g="${r.group}" aria-label="${esc(t('restAria', { g: name, d, s: lab[r.state] }) + (older ? '. ' + older : ''))}"><span class="rname"><b>${esc(name)}</b>${older ? `<small>${esc(older)}</small>` : ''}</span><span class="rbar"><i style="width:${w.toFixed(1)}%"></i></span><span class="rdays${r.never ? ' word' : ''}">${esc(d)}</span></button>`;
  }).join('');
  return `<section class="rest" aria-labelledby="h-rest"><h2 class="h2x" id="h-rest">${esc(t('restTitle'))}</h2>
    <p class="note">${esc(due.length ? t('restTomorrow', { x: listText(due) }) : t('restNote', { d: T }))}</p>
    <div class="rlist"><span class="rline" aria-hidden="true"><i>${esc(t('restLine', { d: T }))}</i></span>${html}</div></section>`;
}

function viewMap() {
  const canShare = state.sessions.length > 0;
  const hdr = `<header class="hdr"><div class="wordmark">MUSCLE<span>MAP</span></div><div class="hacts">${syncPill()}${canShare ? `<button class="iconbtn" data-act="share" data-k="state" aria-label="${esc(t('shareMap'))}">${I.share.replace('width="20" height="20"', 'width="22" height="22"')}</button>` : ''}</div></header>`;
  // en recherche, les résultats remplacent la carte (la barre ne bouge pas)
  if (ui.qMap.trim()) return `<div class="screen">${hdr}${searchBox('map', ui.qMap)}${browseResults(ui.qMap)}</div>`;
  const states = allStates();
  const list = targets(states);
  const pr = priority(list, (g, m) => low(g ? gName(g) : mName(m)), states);
  const lastTs = Math.max(0, ...state.sessions.map(s => new Date(s.datetime).getTime()));
  const dd = lastTs ? dayDiff(lastTs) : null;
  const lastTxt = !lastTs ? t('lastNone') : dd <= 0 ? t('lastToday') : dd === 1 ? t('lastYesterday') : t('lastDays', { n: dd });

  let title, sub = '';
  if (pr.kind === 'first') { title = t('firstTitle'); sub = t('firstSub'); }
  else if (pr.kind === 'clear') {
    title = t('allGood');
    const nx = nextTarget(states);
    sub = nx ? t('allGoodSub', { x: listText(partNames(GROUP_OF[nx.m], nx.muscles).map(low)), n: Math.max(1, Math.ceil(nx.left)) }) : t('allGoodSubNone');
  } else { title = t('priority', { x: listText(pr.labels) }); sub = t(list.length === 1 ? 'subTarget1' : 'subTarget', { n: list.length, last: lastTxt }); }

  const showDays = state.settings.days !== false;
  const labels = pr.kind === 'first' ? [] : list.flatMap(it => plates(it.group, it.muscles)).map(it => ({ ...it, ...(showDays ? plateDays(it, states) : { days: '' }) }));
  // interrupteur discret entre les pieds des deux silhouettes : son nom dit aussi ce que veut dire le chiffre
  const daysTgl = labels.length ? `<button class="daytgl" data-act="daystgl" role="switch" aria-checked="${showDays}" aria-label="${esc(t('daysTglAria'))}">${showDays ? I.eye : I.eyeOff}<span>${esc(t('daysTgl'))}</span></button>` : '';
  return `<div class="screen mapscreen">
    ${hdr}
    ${searchBox('map', '')}
    <div class="mtitle"><h1 class="h1">${esc(title)}</h1><p class="note">${esc(sub)}</p></div>
    ${openSession() ? liveCard() : legacyCard() || oldLocalCard() || newsCard() || notifCard() || reminderCard()}
    <section class="mapplate" aria-label="${esc(t('mapLabel'))}">
      <div class="fitbody">${plateBody(p => mapFill(states, p), labels, 'sheet', t('mapLabel'))}${daysTgl}</div>
      ${legend(state.settings.excluded.length > 0)}
      ${state.sessions.length < 3 ? `<p class="hint">${esc(t('mapHint'))}</p>` : ''}
    </section>
    ${pr.kind === 'first' ? `<button class="btn" data-act="workout">${esc(t('startWorkout'))}</button>` : restSection(states)}
  </div>`;
}

/* ---------- historique ---------- */
const HIST_STEP = 30;
function viewHistory() {
  const now = Date.now(), p = pal(), green = heatColor(p, 1);
  const n7 = state.sessions.filter(s => { const ts = new Date(s.datetime).getTime(); return ts >= now - 7 * DAY && ts <= now + DAY; }).length;

  const ws = startOfWeek(now);
  const days = [...Array(7)].map((_, i) => { const d = new Date(ws); d.setDate(d.getDate() + i); return d; });
  const sessDays = new Set(state.sessions.map(s => startOfDay(s.datetime).getTime()));
  const wk = t('weekdaysShort').map(n => `<span class="dn">${esc(n)}</span>`).join('')
    + days.map(d => { const k = d.getTime(), today = k === startOfDay(now).getTime(); return `<span class="d${sessDays.has(k) ? ' on' : ''}${today ? ' today' : ''}${k > now ? ' future' : ''}">${d.getDate()}</span>`; }).join('');

  const sorted = [...state.sessions].sort((a, b) => new Date(b.datetime) - new Date(a.datetime));
  const max = ui.histN || HIST_STEP, shown = sorted.slice(0, max), open = openSession();
  let html = '', lastWeek = null;
  for (const s of shown) {
    const w = startOfWeek(s.datetime).getTime();
    if (w !== lastWeek) {
      lastWeek = w;
      const lab = w === ws.getTime() ? t('thisWeek') : w === startOfWeek(ws.getTime() - 3 * DAY).getTime() ? t('lastWeek') : t('weekOf', { d: fmtShort(w) });
      html += `<h2 class="sect">${esc(lab)}</h2>`;
    }
    const ms = knownMuscles(s.muscles), live = s === open;
    const names = listText(sessionGroups(ms).map((x, i) => i ? low(gName(x.group)) : gName(x.group)));
    html += `<button class="sesrow" data-act="edit" data-id="${esc(s.id)}" aria-label="${esc(t(live ? 'continueWorkout' : 'options', { d: fmtLong(s.datetime) }))}">${miniBody(ms, green)}<span class="tmain"><b>${esc(fmtLong(s.datetime))}${live ? `<span class="livetag"><i class="ldot"></i>${esc(t('liveTag'))}</span>` : ''}</b><span>${esc(names)}</span></span><span class="sest">${esc(fmtTime(s.datetime))}</span></button>`;
  }
  if (sorted.length > max) html += `<button class="btn small" style="align-self:center;margin-top:8px" data-act="histmore">${esc(t('histMore'))}</button>`;

  return `<div class="screen">
    <header class="hdr" style="align-items:flex-end"><h1 class="h1 big">${esc(t('history'))}</h1><span class="note" style="padding:0">${esc(n7 === 0 ? t('sess7none') : n7 === 1 ? t('sess7one') : t('sess7', { n: n7 }))}</span></header>
    <button class="weekcard" data-act="cal" aria-label="${esc(t('calOpen'))}"><div class="wkhead"><span>${esc(cap(new Date(now).toLocaleDateString(locale(), { month: 'long', year: 'numeric' })))}</span><span>${esc(t('week', { n: isoWeek(new Date(now)) }))}${I.chev}</span></div><div class="wk">${wk}</div></button>
    ${state.sessions.length ? regSection(ws) : ''}
    ${miniBase(p)}
    <div class="seslist">${html || `<div class="empty">${esc(t('noSessions'))}</div>`}</div>
  </div>`;
}
/* Régularité (v3.2) : séances par groupe musculaire et par semaine, sur 6 semaines. Le titre nomme le groupe le plus
   délaissé, à partir de 3 semaines d'historique. */
function regSection(ws) {
  const N = 6, weeks = [...Array(N)].map((_, i) => { const d = new Date(ws); d.setDate(d.getDate() - 7 * (N - 1 - i)); return d.getTime(); });
  const { rows, since } = regularity(weeks), k = N - since;
  const sum = r => r.counts.reduce((a, b) => a + b, 0), last = r => r.counts.reduce((a, v, i) => v ? i : a, -1);
  let title = t('regTitle');
  if (k >= 3 && rows.length) {
    const low1 = [...rows].sort((a, b) => sum(a) - sum(b) || last(a) - last(b))[0], n = sum(low1), g = gName(low1.group);
    title = n >= k ? t('regGood') : t(n === 0 ? 'regNone' : n === 1 ? 'regOne' : 'regFew', { g, n, k });
  }
  const short = w => new Date(w).toLocaleDateString(locale(), { day: 'numeric', month: 'numeric' });
  const head = weeks.map(w => `<th scope="col"><span class="sr">${esc(t('regWeek', { d: fmtShort(w) }))}</span><span aria-hidden="true">${esc(short(w))}</span></th>`).join('');
  const body = rows.map(r => `<tr><th scope="row">${esc(gName(r.group))}</th>${r.counts.map((v, i) => `<td class="${i < since ? 'pre' : v ? v > 1 ? 'c2' : 'c1' : 'c0'}">${v || (i < since ? '' : '<span class="sr">0</span>')}</td>`).join('')}</tr>`).join('');
  return `<section class="reg" aria-labelledby="h-reg"><h2 class="h2x" id="h-reg">${esc(title)}</h2><p class="note">${esc(t('regSub'))}</p>
    <table><thead><tr><td></td>${head}</tr></thead><tbody>${body}</tbody></table></section>`;
}

/* Vue mensuelle (toucher le calendrier de la semaine) : du mois en cours jusqu'au mois de la toute première séance */
function calBounds() {
  const now = new Date(), max = now.getFullYear() * 12 + now.getMonth();
  let min = max;
  for (const s of state.sessions) { const d = new Date(s.datetime); min = Math.min(min, d.getFullYear() * 12 + d.getMonth()); }
  return { min, max };
}
function openCal() { const n = new Date(); ui.sheet = { cal: { y: n.getFullYear(), m: n.getMonth() } }; document.body.classList.add('locked'); renderSheet(); }
function calMove(step) {
  if (!ui.sheet || !ui.sheet.cal) return;
  const { min, max } = calBounds(), c = ui.sheet.cal;
  const k = Math.max(min, Math.min(max, c.y * 12 + c.m + step));
  if (k === c.y * 12 + c.m) return;
  ui.sheet.cal = { y: Math.floor(k / 12), m: k % 12 };
  renderSheet();
}
function renderCalSheet() {
  const { y, m } = ui.sheet.cal, { min, max } = calBounds(), k = y * 12 + m;
  const now = Date.now(), today = startOfDay(now).getTime();
  const first = new Date(y, m, 1), nDays = new Date(y, m + 1, 0).getDate(), lead = (first.getDay() + 6) % 7;
  const byDay = new Map();
  for (const s of state.sessions) {
    const d = new Date(s.datetime);
    if (d.getFullYear() !== y || d.getMonth() !== m) continue;
    const key = d.getDate();
    if (!byDay.has(key)) byDay.set(key, []);
    byDay.get(key).push(s);
  }
  const nSess = [...byDay.values()].reduce((a, l) => a + l.length, 0);
  let cells = t('weekdaysShort').map(n => `<span class="dn">${esc(n)}</span>`).join('');
  for (let i = 0; i < lead; i++) cells += '<span class="d blank"></span>';
  for (let dd = 1; dd <= nDays; dd++) {
    const ts = new Date(y, m, dd).getTime(), list = byDay.get(dd), cls = `d${list ? ' on' : ''}${ts === today ? ' today' : ''}${ts > now ? ' future' : ''}`;
    if (list) {
      const s = list.sort((a, b) => new Date(b.datetime) - new Date(a.datetime))[0];
      cells += `<button class="${cls}" data-act="calday" data-id="${esc(s.id)}" aria-label="${esc(t('options', { d: fmtLong(s.datetime) }))}">${dd}${list.length > 1 ? '<i class="x2"></i>' : ''}</button>`;
    } else cells += `<span class="${cls}">${dd}</span>`;
  }
  for (let i = lead + nDays; i < 42; i++) cells += '<span class="d blank"></span>';
  const title = cap(first.toLocaleDateString(locale(), { month: 'long', year: 'numeric' }));
  const count = nSess === 0 ? t('calNone') : nSess === 1 ? t('calCount1') : t('calCount', { n: nSess });
  $('#sheet').innerHTML = `<div class="sheet-wrap"><div class="sheet-bg" data-act="closesheet"></div>
    <section class="sheet" role="dialog" aria-modal="true" aria-labelledby="sh-t"><div class="grab"></div>
      <div class="scroll">
        <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:12px;margin-top:6px">
          <div style="flex:1;min-width:0"><h2 id="sh-t">${esc(t('calTitle'))}</h2></div>
          <button class="iconbtn" data-act="closesheet" aria-label="${esc(t('close'))}" style="margin:-6px -8px 0 0;flex:none">${I.x}</button>
        </div>
        <div class="calnav">
          <button class="iconbtn" data-act="calprev" aria-label="${esc(t('calPrev'))}"${k <= min ? ' disabled' : ''}>${I.back}</button>
          <div class="calm"><b aria-live="polite">${esc(title)}</b><span>${esc(count)}</span></div>
          <button class="iconbtn" data-act="calnext" aria-label="${esc(t('calNext'))}"${k >= max ? ' disabled' : ''}>${I.chev}</button>
        </div>
        <div class="wk calgrid">${cells}</div>
        <div class="calfoot">${k < max ? `<button class="linkbtn" data-act="caltoday">${esc(t('calToday'))}</button>` : `<span class="note" style="padding:0">${esc(t(state.sessions.length ? 'calHint' : 'noSessions'))}</span>`}</div>
      </div>
      <div class="foot" style="padding-top:4px"></div>
    </section></div>`;
}
let calTouch = null;
document.addEventListener('touchstart', e => { calTouch = e.target.closest && e.target.closest('.calgrid') && e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null; }, { passive: true });
document.addEventListener('touchend', e => {
  if (!calTouch) return;
  const dx = e.changedTouches[0].clientX - calTouch.x, dy = e.changedTouches[0].clientY - calTouch.y;
  calTouch = null;
  if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) calMove(dx > 0 ? -1 : 1);
}, { passive: true });

/* ---------- onglet Muscles ---------- */
const norm = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
function groupDot(g, states) {
  const tm = trackedMuscles(g);
  if (tm.some(m => states[m].state === 'target')) return '<i class="dot tgt"></i>';
  if (tm.some(m => states[m].state === 'recover')) return '<i class="dot rec"></i>';
  return '';
}
function groupThumb(g) {
  const p = pal(), ms = GROUPS[g].muscles;
  return groupFigure(ms, m => { const i = ms.indexOf(m); return i < 0 ? p.dim : p.tones[i]; }, p, gName(g));
}
/* Barre de recherche (Carte, Explorer, Séance) : croix pour effacer dès qu'il y a du texte */
function searchBox(scope, value, ph = 'search') {
  return `<label class="search">${I.search}<span class="sr">${esc(t(ph === 'search' ? 'searchLabel' : 'exSearchLabel'))}</span><input type="search" data-q="${scope}" value="${esc(value)}" placeholder="${esc(t(ph))}" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="search">${value ? `<button type="button" class="sclear" data-act="clearq" data-q="${scope}" aria-label="${esc(t('searchClear'))}">${I.clear}</button>` : ''}</label>`;
}
function getQ(scope) { return scope === 'map' ? ui.qMap : scope === 'workout' ? (draft ? draft.q : '') : scope === 'ex' ? (ui.exQ || '') : ui.search; }
function setQ(scope, v) { if (scope === 'map') ui.qMap = v; else if (scope === 'workout') { if (draft) draft.q = v; } else if (scope === 'ex') ui.exQ = v; else ui.search = v; }
function rerenderQ(scope) { if (scope === 'workout' || scope === 'ex') renderOverlay(); else render(); }
function focusQ(scope, pos) {
  const q = document.querySelector(`input[data-q="${scope}"]`);
  if (q) { q.focus(); if (pos != null) try { q.setSelectionRange(pos, pos); } catch (er) {} }
}
/* muscles (nom courant, scientifique, groupe ; FR + EN) et exercices qui correspondent */
function searchAll(query) {
  const q = norm(query.trim());
  // noms scientifiques des groupes musculaires seulement en dernier recours : « triceps » ne doit pas
  // ramener les mollets (« triceps sural »)
  const hit = (m, wide) => {
    const g = GROUP_OF[m];
    const hay = [MUSCLES[m].fr.name, MUSCLES[m].fr.sci, MUSCLES[m].en.name, MUSCLES[m].en.sci, GROUPS[g].fr, GROUPS[g].en, ...(wide ? [GROUPS[g].sciFr, GROUPS[g].sciEn] : [])].join(' ');
    return norm(hay).includes(q);
  };
  let muscles = ALL_MUSCLES.filter(m => hit(m, false));
  if (!muscles.length) muscles = ALL_MUSCLES.filter(m => hit(m, true));
  const groups = Object.keys(GROUPS).filter(g => norm(GROUPS[g].fr + ' ' + GROUPS[g].en).includes(q));
  const ex = searchExercises(q);
  // un nom de muscle ou de groupe musculaire tapé (« ischios », « triceps ») : les muscles d'abord ;
  // un nom d'exercice (« dips ») : les exercices d'abord
  const nameHit = groups.length || muscles.some(m => norm(MUSCLES[m].fr.name + ' ' + MUSCLES[m].en.name).includes(q));
  const exFirst = ex.length && (!muscles.length || (!nameHit && ex.some(x => norm(x.fr + ' ' + x.en).includes(q))));
  return { muscles, groups, ex, exFirst };
}
/* Carte et Explorer : un résultat ouvre la fiche du groupe musculaire ou de l'exercice */
function browseResults(query) {
  const r = searchAll(query);
  const mHtml = r.muscles.map(m => `<button class="lrow" style="min-height:62px;padding-left:14px" data-act="sheet" data-g="${GROUP_OF[m]}"><span class="tmain"><b>${esc(mName(m))}</b><span>${esc(gName(GROUP_OF[m]))} · ${esc(L(MUSCLES[m], 'sci'))}</span></span>${I.chev}</button>`).join('');
  const exSec = r.ex.length ? `<section class="col6"><h2 class="sect">${esc(t('exercises'))} · ${r.ex.length}</h2>${r.ex.map(x => exRow(x)).join('')}</section>` : '';
  const mSec = r.muscles.length ? `<section class="col6"><h2 class="sect">${esc(t('resMuscles'))} · ${r.muscles.length}</h2>${mHtml}</section>` : '';
  return r.muscles.length || r.ex.length ? (r.exFirst ? exSec + mSec : mSec + exSec) : `<div class="empty">${esc(t('noResult'))}</div>`;
}
/* Écran Séance : un résultat coche / décoche directement (exercice = ses muscles principaux) */
function exPickMuscles(x) { const tm = x.m.filter(isTracked); return tm.length ? tm : x.m; }
function pickResults(query) {
  const r = searchAll(query), sel = draft.sel;
  const exHtml = r.ex.map(x => {
    const ms = exPickMuscles(x), on = ms.every(m => sel.has(m));
    const gs = exGroups(x).map((it, i) => i ? low(gName(it.group)) : gName(it.group)).join(' · ');
    return `<button class="lrow exrow qrow" ${on ? 'disabled' : `data-act="qex" data-id="${x.id}"`}><span class="tmain"><b>${esc(exName(x))}</b><span>${esc(gs)}<em> · ${esc(exEq(x))}</em></span></span>${on ? `<span class="qdone${ms.every(isAdded) ? '' : ' new'}">${I.check}${esc(t('qAllIn'))}</span>` : `<span class="qadd" aria-hidden="true">${I.plus.replace('width="28" height="28"', 'width="18" height="18"')}</span>`}</button>`;
  }).join('');
  let mHtml = '';
  for (const g of Object.keys(GROUPS)) {
    const ms = r.muscles.filter(m => GROUP_OF[m] === g);
    if (!ms.length) continue;
    if (r.groups.includes(g) && GROUPS[g].muscles.length > 1) {
      const box = groupBox(g);
      mHtml += `<button class="lrow exm pick qrow" data-act="qg" data-g="${g}" role="checkbox" aria-checked="${box === 'on' ? 'true' : box === 'mid' ? 'mixed' : 'false'}"><span class="box${box === 'on' ? (groupAdded(g) ? ' on done' : ' on') : box === 'mid' ? (groupAdded(g) ? ' mid done' : ' mid') : ''}">${box === 'on' ? I.check.replace('width="14" height="14"', 'width="16" height="16"') : ''}</span><span class="tmain"><b>${esc(gName(g))}</b><span>${esc(t('qWholeGroup', { n: GROUPS[g].muscles.length }))}</span></span></button>`;
    }
    mHtml += ms.map(m => `<button class="lrow exm pick qrow${isTracked(m) ? '' : ' off'}" data-act="qm" data-m="${m}" role="checkbox" aria-checked="${sel.has(m)}">${sheetBox(sel.has(m), isAdded(m))}<span class="tmain"><b>${esc(mName(m))}</b><span>${esc(gName(g))}${isTracked(m) ? '' : ' · ' + esc(t('notTracked'))}</span></span></button>`).join('');
  }
  const exSec = exHtml ? `<section class="col6"><h2 class="sect">${esc(t('exercises'))} · ${r.ex.length}</h2>${exHtml}</section>` : '';
  const mSec = mHtml ? `<section class="col6"><h2 class="sect">${esc(t('resMuscles'))} · ${r.muscles.length}</h2>${mHtml}</section>` : '';
  return `<div class="wres">${exSec || mSec ? (r.exFirst ? exSec + mSec : mSec + exSec) : `<div class="empty">${esc(t('noResult'))}</div>`}</div>`;
}
/* après un choix : on vide la recherche et on revient au corps, où les muscles cochés apparaissent */
function afterPick(label, added, n) {
  draft.q = '';
  draft.expanded = new Set([...draft.expanded, ...expandedFor(draft.sel)]);
  const a = document.activeElement; if (a && a.blur) a.blur();
  renderOverlay();
  const sc = $('#overlay .scroll'); if (sc) sc.scrollTop = 0;
  toast(n != null ? t(n === 1 ? 'qExAdded1' : 'qExAdded', { x: label, n }) : t(added ? 'qChecked' : 'qUnchecked', { x: label }));
  // au-dessus des boutons du bas de l'écran Séance
  const tt = $('#toast .toast'), f = $('#overlay .ofoot');
  if (tt && f) tt.style.bottom = `${f.offsetHeight + 12}px`;
}
function viewMuscles() {
  const states = allStates();
  let body;
  if (ui.search.trim()) {
    body = browseResults(ui.search);
  } else {
    const cards = [1, 2, 3].map(n => `<button class="bcard" data-act="article" data-a="${n}"><small>${esc(t('art' + n + 'Eyebrow'))}</small><b>${esc(t('art' + n + 'Title'))}</b><span>${esc(t('art' + n + 'Sub'))}</span></button>`).join('');
    const fams = FAMILIES.map(f => `<section style="display:flex;flex-direction:column;gap:6px"><h2 class="sect">${esc(fName(f.id))}</h2>${f.groups.map(g => `<button class="lrow" data-act="sheet" data-g="${g}"><span class="thumb">${groupThumb(g)}</span><span class="tmain"><b>${esc(gName(g))}</b><span>${esc(gSci(g))}</span></span><span class="n">${groupDot(g, states)}${GROUPS[g].muscles.length}</span>${I.chev}</button>`).join('')}</section>`).join('');
    const exSec = `<section class="col6"><h2 class="sect">${esc(t('exercises'))}</h2><button class="lrow" data-act="exlist"><span class="thumb exthumb">${exThumb()}</span><span class="tmain"><b>${esc(t('exBrowse'))}</b><span>${esc(t('exBrowseSub', { n: EXERCISES.length }))}</span></span>${I.chev}</button></section>`;
    body = `<section style="display:flex;flex-direction:column;gap:8px"><h2 class="sect">${esc(t('basics'))}</h2><div class="basics">${cards}</div></section>${exSec}${fams}`;
  }
  return `<div class="screen">
    <header class="hdr" style="align-items:flex-end"><h1 class="h1 big">${esc(t('muscles'))}</h1><span class="note" style="padding:0">${esc(t('musclesMeta', { e: EXERCISES.length }))}</span></header>
    ${searchBox('explore', ui.search)}
    ${body}
  </div>`;
}

/* ---------- exercices ---------- */
const exName = x => x[lang()] || x.en;
const exOther = x => lang() === 'fr' ? x.en : x.fr;
const exEq = x => x.eq.map(e => L(EQUIP[e])).join(' · ');
const exGroups = x => sessionGroups(x.m);
/* mots cherchables : noms, autres noms, matériel, et le groupe du muscle principal (« triceps » ramène tous les
   exercices de triceps, pas seulement ceux qui ont le mot dans leur nom) */
const exWords = x => x._w || (x._w = norm([x.fr, x.en, x.a, GROUPS[GROUP_OF[x.m[0]]].fr, GROUPS[GROUP_OF[x.m[0]]].en, ...x.eq.flatMap(e => [EQUIP[e].fr, EQUIP[e].en])].join(' ')).replace(/[-’'(),]/g, ' ').split(/\s+/).filter(Boolean));
/* chaque mot tapé doit commencer un mot du nom ou d'un autre nom ; le nom dans la langue de l'app passe devant */
function searchExercises(q) {
  const words = q.replace(/[-’']/g, ' ').split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const rank = x => { const n = norm(exName(x)); return n.startsWith(q) ? 0 : n.includes(q) ? 1 : norm(exOther(x)).includes(q) ? 2 : 3; };
  return EXERCISES.filter(x => words.every(w => exWords(x).some(h => h.startsWith(w))))
    .map(x => [rank(x), x]).sort((a, b) => a[0] - b[0] || exName(a[1]).localeCompare(exName(b[1]), locale())).map(r => r[1]);
}
function exRow(x, from) {
  const gs = exGroups(x).map((it, i) => i ? low(gName(it.group)) : gName(it.group)).join(' · ');
  return `<button class="lrow exrow" data-act="ex" data-id="${x.id}"${from ? ` data-from="${from}"` : ''}><span class="tmain"><b>${esc(exName(x))}</b><span>${esc(gs)}<em> · ${esc(exEq(x))}</em></span></span>${I.chev}</button>`;
}
function exThumb() {
  const p = pal(), on = new Set(['pec_mil', 'pec_bas', 'delt_ant', 'tri_lat', 'tri_med', 'tri_long']);
  return groupFigure(['pec_mil', 'pec_bas', 'delt_ant', 'tri_lat'], m => on.has(m) ? p.sel : p.dim, p, '');
}
/* exercices d'un groupe : d'abord ceux dont c'est le muscle principal (dans l'ordre de la liste, les
   classiques en tête), puis ceux qui le travaillent aussi */
function exercisesFor(g) {
  const ms = GROUPS[g].muscles, xs = EXERCISES.filter(x => x.m.some(m => ms.includes(m)));
  return [...xs.filter(x => ms.includes(x.m[0])), ...xs.filter(x => !ms.includes(x.m[0]))];
}
function openEx(id, from) { if (!EX_BY_ID[id]) return; ui.sheet = { ex: id, from: from || null, sel: exPreselect(EX_BY_ID[id]) }; document.body.classList.add('locked'); renderSheet(); const sc = $('#sheet .scroll'); if (sc) sc.scrollTop = 0; }
function renderExSheet() {
  const x = EX_BY_ID[ui.sheet.ex], p = pal(), from = ui.sheet.from, mv = hasMove(x.id);
  const set = new Set(x.m), added = inSession();
  const fig = bodyPair(m => set.has(m) ? (added.has(m) ? heatColor(p, 1) : p.sel) : isTracked(m) ? p.dim : p.off, p, { label: exName(x) });
  const done = inSession(), sel = ui.sheet.sel || (ui.sheet.sel = exPreselect(x));
  const units = [];
  for (const it of exGroups(x)) {
    if (it.whole && it.muscles.length > 1) units.push({ ms: it.muscles, title: gName(it.group), sub: cap(it.muscles.map(mShort).join(', ')) });
    else it.muscles.forEach(m => units.push({ ms: [m], title: mName(m), sub: gName(it.group) }));
  }
  const rows = units.map(u => {
    const isDone = u.ms.every(m => done.has(m)), free = u.ms.filter(m => !done.has(m));
    const on = !isDone && free.every(m => sel.has(m));
    const extra = isDone ? ` · <em class="done">${esc(t('inSession'))}</em>` : !u.ms.some(isTracked) ? ` · ${esc(t('notTracked'))}` : '';
    return `<button class="lrow exm pick" ${isDone ? 'disabled' : `data-act="pick" data-ms="${u.ms.join(',')}"`} role="checkbox" aria-checked="${on || isDone}">${sheetBox(on, isDone)}<span class="tmain"><b>${esc(u.title)}</b><span>${esc(u.sub)}${extra}</span></span></button>`;
  }).join('');
  $('#sheet').innerHTML = `<div class="sheet-wrap"><div class="sheet-bg" data-act="closesheet"></div>
    <section class="sheet" role="dialog" aria-modal="true" aria-labelledby="sh-t"><div class="grab"></div>
      <div class="scroll">
        <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:12px;margin-top:6px">
          ${from ? `<button class="iconbtn" data-act="sheet" data-g="${from}" aria-label="${esc(t('back'))}" style="margin:-6px 0 0 -10px;flex:none">${I.back}</button>` : ''}
          <div style="flex:1;min-width:0"><h2 id="sh-t" class="exh">${esc(exName(x))}</h2><div class="note" style="padding:4px 0 0;font-size:14px">${esc(exOther(x))} · ${esc(exEq(x))}</div></div>
          <button class="iconbtn" data-act="closesheet" aria-label="${esc(t('close'))}" style="margin:-6px -8px 0 0;flex:none">${I.x}</button>
        </div>
        ${mv ? moveHTML(x) : `<div class="figbox exfig">${fig}</div>`}
        <h3 class="sect" style="padding:16px 2px 8px">${esc(t('exPrimary'))}</h3>
        ${mv ? `<div class="exmini">${fig}</div>` : ''}
        <div class="col6">${rows}</div>
        ${x.n ? `<p class="exnote">${esc(L(x.n))}</p>` : ''}
        <p class="note" style="padding:12px 2px 4px">${esc(t('exPrimaryNote'))}</p>
      </div>
      ${sheetFoot()}
    </section></div>`;
  if (mv) mountMove($('#sheet .move'), ui.sheet.mv || (ui.sheet.mv = moveState(x.id)), x.m, moveLook, moveIcons());
}
/* Exercice animé (v3.3) : le mouvement, puis les deux consignes (toucher une consigne montre la position) */
function moveHTML(x) {
  const c = moveCues(x.id, lang());
  return `<div class="move"><div class="mvbox"><canvas class="mvc" role="img" aria-label="${esc(exName(x) + '. ' + c.join(' '))}"></canvas><span class="mvhint" aria-hidden="true">${esc(t('mvHint'))}</span><button class="mvplay"></button></div>
    ${c.map((s, i) => `<button class="cue"><b>${i + 1}</b><span>${esc(s)}</span></button>`).join('')}</div>`;
}
function exListHTML() {
  const g = ui.exGroup, eq = ui.exEq || 'all', q = (ui.exQ || '').trim();
  let xs = g ? exercisesFor(g) : EXERCISES;
  // recherche : résultats classés (le nom qui commence par le texte tapé d'abord), sans regroupement
  if (q) { const ok = new Set(xs); xs = searchExercises(norm(q)).filter(x => ok.has(x)); }
  if (eq !== 'all') xs = xs.filter(x => x.eq.includes(eq));
  const chip = (v, label) => `<button class="chip" data-act="exeq" data-v="${v}" aria-pressed="${eq === v}">${esc(label)}</button>`;
  const chips = chip('all', t('exAllEq')) + Object.keys(EQUIP).map(k => chip(k, L(EQUIP[k]))).join('');
  let list = '';
  if (!xs.length) list = `<div class="empty">${esc(t(q ? 'exNoMatch' : 'exNone'))}</div>`;
  else if (q) list = `<section class="col6" style="padding-top:8px"><h2 class="sect">${esc(t('exercises'))} · ${xs.length}</h2>${xs.map(x => exRow(x)).join('')}</section>`;
  else if (g) list = `<div class="col6">${xs.map(x => exRow(x)).join('')}</div>`;
  else for (const f of FAMILIES) for (const gg of f.groups) {
    const here = xs.filter(x => GROUP_OF[x.m[0]] === gg);
    if (here.length) list += `<section class="col6" style="padding-top:8px"><h2 class="sect">${esc(gName(gg))} · ${here.length}</h2>${here.map(x => exRow(x)).join('')}</section>`;
  }
  return `<div class="ohdr"><button class="iconbtn" data-act="closeov" aria-label="${esc(t('back'))}">${I.back}</button><h1>${esc(g ? t('exFor', { g: gName(g) }) : t('exercises'))}</h1><span></span></div>
    <div class="wsearch">${searchBox('ex', ui.exQ || '', 'exSearch')}</div>
    <div class="scroll"><div class="chips" role="group">${chips}</div><div class="olist exlist">${list}</div></div>`;
}

/* ---------- fiche d'un groupe (panneau du bas) ---------- */
function openSheet(g) { ui.sheet = { g, sel: groupPreselect(g) }; document.body.classList.add('locked'); renderSheet(); }
/* Fiches (groupe musculaire, exercice) : on coche des muscles, puis « Ajouter à la séance ».
   Les muscles déjà dans la séance en cours sont affichés en vert, jamais re-cochés. */
function inSession() { const s = openSession(); return new Set(s ? knownMuscles(s.muscles) : []); }
/* Groupe : les muscles « à travailler » ; s'il n'y en a pas, tout le groupe (muscles suivis) */
function groupPreselect(g) {
  const done = inSession(), states = allStates(), ms = GROUPS[g].muscles;
  const tm = trackedMuscles(g).length ? trackedMuscles(g) : ms;
  const late = tm.filter(m => states[m].state === 'target' && !done.has(m));
  return new Set(late.length ? late : tm.filter(m => !done.has(m)));
}
/* Exercice : tous ses muscles principaux suivis (ou tous s'il n'y en a aucun de suivi) */
function exPreselect(x) {
  const done = inSession(), tm = x.m.filter(isTracked);
  return new Set((tm.length ? tm : x.m).filter(m => !done.has(m)));
}
function pickMuscles(ms) {
  const done = inSession(), sel = ui.sheet.sel, free = ms.filter(m => !done.has(m));
  if (!free.length) return;
  if (free.every(m => sel.has(m))) free.forEach(m => sel.delete(m)); else free.forEach(m => sel.add(m));
  renderSheet();
}
function sheetBox(on, done) { return `<span class="box${done ? ' on done' : on ? ' on' : ''}">${on || done ? I.check.replace('width="14" height="14"', 'width="16" height="16"') : ''}</span>`; }
function sheetFoot() {
  const done = inSession(), n = [...ui.sheet.sel].filter(m => !done.has(m)).length;
  return `<div class="foot"><button class="btn" data-act="addsel"${n ? '' : ' disabled'}>${I.plus.replace('width="28" height="28"', 'width="20" height="20"')}${esc(t('addToWorkout'))}</button></div>`;
}
/* Ajout direct à la séance en cours (ou en démarre une), avec « Annuler » */
function addToWorkout(list) {
  const ms = [...new Set(list)].filter(m => MUSCLES[m]);
  if (!ms.length) return;
  const now = Date.now(), cur = openSession(now);
  let undo;
  if (cur) {
    const before = { muscles: [...cur.muscles], lastAt: cur.lastAt };
    upsertSession({ ...cur, muscles: [...cur.muscles, ...ms.filter(m => !cur.muscles.includes(m))], lastAt: now });
    undo = () => { const x = state.sessions.find(s => s.id === cur.id); if (x) upsertSession({ ...x, ...before }); };
  } else {
    trackSession('fiche');
    const rec = { id: uid(), datetime: new Date(now).toISOString(), muscles: ms, open: true, lastAt: now };
    upsertSession(rec);
    undo = () => deleteSession(rec.id);
  }
  closeSheet(); render();
  toast(t('liveSaved', { x: listText(sessionGroups(ms).map(x => low(gName(x.group)))) }), t('undo'), () => { undo(); render(); });
}
function closeSheet() { ui.sheet = null; $('#sheet').innerHTML = ''; if (!ui.overlay) document.body.classList.remove('locked'); }
function renderSheet() {
  if (ui.sheet.cal) return renderCalSheet();
  if (ui.sheet.ex) return renderExSheet();
  const g = ui.sheet.g, p = pal(), states = allStates(), last = {};
  for (const s of state.sessions) { const ts = new Date(s.datetime).getTime(); for (const m of s.muscles) if (!last[m] || ts > last[m]) last[m] = ts; }
  const ms = GROUPS[g].muscles;
  const fig = groupFigure(ms, m => { const i = ms.indexOf(m); return i < 0 ? p.dim : p.tones[i]; }, p, gName(g));
  const done = inSession(), sel = ui.sheet.sel || (ui.sheet.sel = groupPreselect(g));
  const rows = ms.map((m, i) => {
    const st = states[m], isDone = done.has(m), on = !isDone && sel.has(m);
    const lab = { recover: t('stRecover'), ready: t('stReady'), target: t('stTarget'), off: t('stOff') }[st.state];
    const cls = { recover: 'rec', ready: 'ready', target: 'tgt', off: 'off' }[st.state];
    const mm = L(MUSCLES[m]);
    return `<li class="pick" ${isDone ? 'aria-disabled="true"' : `data-act="pick" data-ms="${m}" tabindex="0"`} role="checkbox" aria-checked="${on || isDone}"><span class="tone" style="background:${p.tones[i]}"></span>
      <div class="info"><b>${esc(mm.name)}</b><span class="sci">${esc(mm.sci)}</span><span class="role">${esc(mm.role)}</span><span class="ex">${esc(mm.ex)}</span></div>
      <div class="side"><span class="lab ${cls}">${esc(lab)}</span>${isDone ? `<span class="when2 done">${esc(t('inSession'))}</span>` : `<span class="when2">${esc(rel(st, last[m]) + (st.state === 'recover' ? ' · ' + t('recLeft', { n: Math.max(1, Math.ceil(st.rec - st.hours)) }) : ''))}</span>`}
        ${sheetBox(on, isDone)}</div></li>`;
  }).join('');
  const prev = $('#sheet .scroll');
  const y = prev ? prev.scrollTop : 0;
  $('#sheet').innerHTML = `<div class="sheet-wrap"><div class="sheet-bg" data-act="closesheet"></div>
    <section class="sheet" role="dialog" aria-modal="true" aria-labelledby="sh-t"><div class="grab"></div>
      <div class="scroll">
        <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:12px;margin-top:6px">
          <div><h2 id="sh-t">${esc(gName(g))}</h2><div class="note" style="padding:4px 0 0;font-size:14px">${esc(gSci(g))}</div></div>
          <button class="iconbtn" data-act="closesheet" aria-label="${esc(t('close'))}" style="margin:-6px -8px 0 0">${I.x}</button>
        </div>
        <div class="figbox">${fig}</div>
        <ul class="mlist">${rows}</ul>
        ${groupExercises(g)}
      </div>
      ${sheetFoot()}
    </section></div>`;
  const nx = $('#sheet .scroll'); if (nx) nx.scrollTop = y;
}

function groupExercises(g) {
  const xs = exercisesFor(g), MAX = 10;
  if (!xs.length) return '';
  return `<h3 class="sect" style="padding:18px 2px 10px">${esc(t('exGroupSec'))} · ${xs.length}</h3><div class="exchips">${xs.slice(0, MAX).map(x => `<button class="exchip" data-act="ex" data-id="${x.id}" data-from="${g}">${esc(exName(x))}</button>`).join('')}</div>
    ${xs.length > MAX ? `<button class="linkbtn" data-act="exlist" data-g="${g}">${esc(t('exSeeAll', { n: xs.length }))}${I.chev}</button>` : ''}`;
}

/* ---------- réglages ---------- */
/* Silhouette de la carte (v3.0) : masculine (défaut) ou féminine ; ne change que le dessin */
const bodySeg = (cur, cls) => seg('body', cur === 'f' ? 'f' : 'm', [{ v: 'm', html: esc(t('bodyM')) }, { v: 'f', html: esc(t('bodyF')) }], cls);
function seg(name, cur, opts, cls = 'c3') {
  return `<div class="seg ${cls}" role="radiogroup">${opts.map(o => `<button role="radio" aria-checked="${o.v === cur}" data-act="${name}" data-v="${o.v}">${o.html}</button>`).join('')}</div>`;
}
/* Mode daltonien (v3.2) : interrupteur (Réglages, étape 3 de l'accueil), aperçu et légende */
const cbRow = () => `<button class="cbrow" role="switch" aria-checked="${!!state.settings.cb}" data-act="cb"><span class="tmain"><b>${esc(t('cbSec'))}</b><span>${esc(t('cbNote'))}</span></span><span class="switch" aria-hidden="true" aria-checked="${!!state.settings.cb}"><i></i></span></button>`;
const cbDemo = p => m => ({ pectoraux: 1, triceps: 1, dos: 1, trapezes: 1, biceps: 2, quadriceps: 2, fessiers: 2 }[GROUP_OF[m]] === 1 && m !== 'lombaires' ? heatColor(p, .8) : ['biceps', 'quadriceps', 'fessiers'].includes(GROUP_OF[m]) ? p.steel : p.target);
function cbLegend() {
  const cb = state.settings.cb, it = (c, a, b) => `<span><i class="sw ${c}"></i><span><b>${esc(t(a))}</b>${esc(t(b))}</span></span>`;
  return `<div class="cbleg">${it('tgt', 'stTarget', cb ? 'cbHatch' : 'colRed')}${it('rec', 'stRecover', cb ? 'cbSolid' : 'colGreen')}${it('ready', 'stReady', cb ? 'cbOut' : 'colGrey')}</div>`;
}
const LIMITS = { recSmall: [12, 96, 12], recBig: [24, 144, 12], targetDays: [2, 14, 1] };
function canStep(k, d) {
  const s = state.settings, [lo, hi, st] = LIMITS[k], v = s[k] + d * st;
  if (v < lo || v > hi) return false;
  if (k === 'targetDays' && v * 24 <= Math.max(s.recSmall, s.recBig)) return false;
  if (k !== 'targetDays' && d > 0 && v >= 14 * 24) return false;
  return true;
}
function stepper(k, label, sub, unitKey) {
  const v = state.settings[k];
  return `<div class="srow"><i class="sw ${k === 'targetDays' ? 'tgt' : 'rec'}"></i><span class="tmain"><b>${esc(label)}</b><span>${esc(sub)}</span></span>
    <span class="stepper"><button data-act="step" data-k="${k}" data-d="-1" aria-label="${esc(t('decrease'))} : ${esc(label)}" ${canStep(k, -1) ? '' : 'disabled'}>−</button><output>${esc(t(unitKey, { n: v }))}</output><button data-act="step" data-k="${k}" data-d="1" aria-label="${esc(t('increase'))} : ${esc(label)}" ${canStep(k, 1) ? '' : 'disabled'}>+</button></span></div>`;
}
function viewSettings() {
  const s = state.settings, auto = (s.lang === 'auto');
  const isDef = s.recSmall === DEFAULTS.recSmall && s.recBig === DEFAULTS.recBig && s.targetDays === DEFAULTS.targetDays;
  const recMax = Math.max(s.recSmall, s.recBig), recDays = recMax / 24;
  const fr = [recDays, Math.max(.5, s.targetDays - recDays), 2];
  const nTracked = ALL_MUSCLES.filter(isTracked).length;
  const autoLangName = (navigator.languages && /^fr\b/i.test(navigator.languages[0] || navigator.language)) ? 'Français' : 'English';
  const autoThemeName = mq && mq.matches ? t('themeDark') : t('themeLight');
  const studies = STUDIES.map(x => `<li><a href="${x.url}" target="_blank" rel="noopener">${esc(x.ref)}</a> — ${esc(x[lang()])}</li>`).join('');
  const pv = provider();
  const cloud = !available() ? '' : connected()
    ? `<div class="srow"><span class="plogo">${I[pv.icon]}</span><span class="tmain"><b>${esc(pvName())}</b>${pv.email() ? `<span class="acct">${esc(pv.email())}</span>` : ''}<span id="syncstatus">${esc(syncLine())}</span></span>${syncBtn()}</div>`
    : `<div class="srow"><span style="color:var(--amber)">${I.cloudOff.replace('width="16" height="16"', 'width="24" height="24"')}</span><span class="tmain"><b>${esc(t('cloudSave'))}</b><span>${esc(t(isLocal() ? 'localOnly' : 'notConnected'))}</span></span><button class="btn small" data-act="login">${esc(t('connect'))}</button></div>`;
  return `<div class="screen">
    <header class="hdr"><h1 class="h1 big">${esc(t('settings'))}</h1></header>

    <section style="display:flex;flex-direction:column;gap:8px"><h2 class="sect">${esc(t('language'))}</h2>
      ${seg('lang', s.lang, [{ v: 'auto', html: `${esc(t('langAuto'))}<small>${autoLangName}</small>` }, { v: 'fr', html: 'Français' }, { v: 'en', html: 'English' }])}
      <p class="note">${esc(t('langNote'))}</p></section>

    <section style="display:flex;flex-direction:column;gap:8px"><h2 class="sect">${esc(t('theme'))}</h2>
      ${seg('theme', s.theme, [{ v: 'auto', html: `${esc(t('themeAuto'))}<small>${esc(autoThemeName)}</small>` }, { v: 'light', html: `<span class="ico">${I.sun}${esc(t('themeLight'))}</span>` }, { v: 'dark', html: `<span class="ico">${I.moon}${esc(t('themeDark'))}</span>` }])}
      <p class="note">${esc(t('themeNote'))}</p></section>

    <section style="display:flex;flex-direction:column;gap:8px"><h2 class="sect">${esc(t('bodySec'))}</h2>
      ${bodySeg(s.body, 'c2')}
      <p class="note">${esc(t('bodyNote'))}</p></section>

    <section class="cbsec"><h2 class="sr">${esc(t('cbSec'))}</h2>${cbRow()}
      <div class="cbprev">${bodyPair(cbDemo(pal()), pal())}${cbLegend()}</div></section>

    <section style="display:flex;flex-direction:column;gap:8px"><h2 class="sect">${esc(t('recovery'))}</h2>
      <div class="group">
        ${stepper('recSmall', t('recSmall'), t('recSmallSub'), 'hUnit')}
        ${stepper('recBig', t('recBig'), t('recBigSub'), 'hUnit')}
        ${stepper('targetDays', t('targetAfter'), t('targetAfterSub'), 'dUnit')}
        <div class="scale" aria-hidden="true"><div class="bar"><span style="flex:${fr[0]}"></span><span style="flex:${fr[1]}"></span><span style="flex:${fr[2]}"></span></div>
          <div class="lab" style="grid-template-columns:${fr[0]}fr ${fr[1]}fr ${fr[2]}fr"><span>${esc(t('scaleRec', { a: s.recSmall, b: s.recBig }))}</span><span>${esc(t('scaleReady'))}</span><span>${esc(t('scaleTarget', { d: s.targetDays }))}</span></div></div>
      </div>
      <div class="resetrow">${isDef ? `<span class="okline">${I.check}${esc(t('recommended'))}</span>` : '<span></span>'}<button class="btn small" data-act="reset" ${isDef ? 'disabled' : ''}>${esc(t('reset'))}</button></div>
      <details class="why"><summary><span style="color:var(--amber-ink)">${I.flask}</span>${esc(t('why'))}</summary>
        <div class="txt"><p>${t('why1')}</p><p>${t('why2')}</p><p style="font-weight:600;color:var(--ink)">${esc(t('studies'))}</p><ul class="studies">${studies}</ul></div></details>
    </section>

    <section style="display:flex;flex-direction:column;gap:8px"><h2 class="sect">${esc(t('workoutSec'))}</h2>
      <div class="group">
        <div class="srow" style="min-height:64px"><span class="tmain"><b>${esc(t('entryDefault'))}</b><span>${esc(t('entrySub'))}</span></span><button class="switch" role="switch" aria-checked="${s.entry === 'muscles'}" aria-label="${esc(t('entryDefault'))}" data-act="entry" data-v="${s.entry === 'muscles' ? 'groups' : 'muscles'}"><i></i></button></div>
        <button class="srow" data-act="tracked"><span class="tmain"><b>${esc(t('tracked'))}</b><span>${esc(t('trackedSub'))}</span></span><span class="note" style="padding:0">${nTracked} / ${ALL_MUSCLES.length}</span>${I.chev}</button>
      </div></section>

    ${notifSection()}

    <section style="display:flex;flex-direction:column;gap:8px"><h2 class="sect">${esc(t('syncSec'))}</h2>
      <div class="group">
        ${cloud}
        <button class="srow" data-act="export" style="min-height:54px"><span style="color:var(--ink-2)">${I.dl}</span><span class="tmain"><b style="font-weight:500">${esc(t('export'))}</b></span><span class="note" style="padding:0">JSON</span></button>
        <button class="srow" data-act="import" style="min-height:54px"><span style="color:var(--ink-2)">${I.ul}</span><span class="tmain"><b style="font-weight:500">${esc(t('import'))}</b></span></button>
        ${oldLocalOffer() ? `<button class="srow" data-act="oldlocal" style="min-height:54px"><span style="color:var(--ink-2)">${I.hist}</span><span class="tmain"><b style="font-weight:500">${esc(t('olShort'))}</b></span>${I.chev}</button>` : ''}
        ${connected() ? `<button class="srow danger-txt" data-act="logout" style="min-height:54px">${I.out}<span class="tmain"><b>${esc(t('logout'))}</b></span></button>` : ''}
        ${connected() && provider().id === 'mm' ? `<button class="srow danger-txt" data-act="delacct" style="min-height:54px">${I.x.replace('width="22" height="22"', 'width="20" height="20"')}<span class="tmain"><b>${esc(t('delAccount'))}</b></span></button>` : ''}
      </div>
      ${available() && !accountsEnabled() && loginOptions().length > 1 ? `<p class="note">${esc(t('cloudNote'))}</p>` : ''}</section>

    <section style="display:flex;flex-direction:column;gap:8px"><h2 class="sect">${esc(t('instShort'))}</h2>
      <div class="group">${isStandalone()
        ? `<div class="srow" style="min-height:54px"><span class="okline" style="font-size:15px">${I.check}${esc(t('instInstalled'))}</span></div>`
        : `<button class="srow" data-act="instopen"><img src="icon-192.png" alt="" width="36" height="36" style="border-radius:9px;flex:none"><span class="tmain"><b>${esc(t('instRow'))}</b><span>${esc(t('instRowSub'))}</span></span>${I.chev}</button>`}
      </div></section>

    <section style="display:flex;flex-direction:column;gap:8px"><h2 class="sect">${esc(t('about'))}</h2>
      <div class="group">
        <button class="srow" data-act="article" data-a="all"><span class="tmain"><b>${esc(t('method'))}</b><span>${esc(t('methodSub'))}</span></span>${I.chev}</button>
        <a class="srow" href="privacy.html" style="text-decoration:none;color:inherit"><span class="tmain"><b>${esc(t('privacy'))}</b><span>${esc(t(accountsEnabled() ? 'privacySubAcct' : 'privacySub'))}</span></span>${I.chev}</a>
        ${statsConfigured() ? `<div class="srow" style="min-height:64px"><span class="tmain"><b>${esc(t('statsRow'))}</b><span>${esc(t('statsSub'))}</span></span><button class="switch" role="switch" aria-checked="${statsOn()}" aria-label="${esc(t('statsRow'))}" data-act="stats"><i></i></button></div>` : ''}
        <div class="srow" style="min-height:48px;justify-content:space-between"><span class="note" style="padding:0">${esc(t('version'))}</span><span class="note" style="padding:0" data-act="ver">${VERSION}${isBeta() ? ' · test' : ''}</span></div>
      </div>
      <p class="note credit">${esc(t('creditBy'))} <b>Fabien Lepère</b> (<a href="https://www.instagram.com/flepr/" target="_blank" rel="noopener">@flepr</a>) ${esc(t('creditClaude'))}</p></section>
  </div>`;
}

/* ---------- plein écran : séance ---------- */
/* Groupes dépliés : tous en mode « muscles » ; sinon ceux qui ne sont que partiellement cochés */
function expandedFor(sel) {
  const expanded = new Set();
  if (state.settings.entry === 'muscles') Object.keys(GROUPS).forEach(g => expanded.add(g));
  for (const m of sel) { const g = GROUP_OF[m]; if (g && GROUPS[g].muscles.some(x => !sel.has(x) && isTracked(x))) expanded.add(g); }
  return expanded;
}
/* Coche ou décoche un groupe entier (muscles suivis seulement, sauf si aucun ne l'est) */
function toggleGroup(g) {
  const ms = GROUPS[g].muscles, pool = trackedMuscles(g).length ? trackedMuscles(g) : ms;
  if (groupBox(g) === 'on') ms.forEach(m => draft.sel.delete(m)); else pool.forEach(m => draft.sel.add(m));
}
function openWorkout(session, preselect) {
  const live = !!session && session === openSession();
  const base = new Set(session ? knownMuscles(session.muscles) : []);
  const sel = new Set([...base, ...(preselect || [])]);
  draft = { id: session ? session.id : null, original: session || null, live, base, datetime: toInput(session ? session.datetime : Date.now()), sel, expanded: expandedFor(sel), filter: 'all', q: '' };
  ui.overlay = 'workout';
  closeSheet(); clearToast();
  document.body.classList.add('locked');
  renderOverlay();
}
/* déjà enregistré dans la séance ouverte, en cours ou passée (vert normal), par opposition à « coché, pas encore enregistré »
   (vert vif, ou vert foncé en thème clair) */
const isSaved = m => !!(draft && draft.id && draft.base.has(m));
const isAdded = m => isSaved(m) && draft.sel.has(m);
const groupAdded = g => GROUPS[g].muscles.filter(m => draft.sel.has(m)).every(isAdded);
function groupBox(g) {
  const tm = trackedMuscles(g), all = GROUPS[g].muscles;
  const pool = tm.length ? tm : all;
  const k = pool.filter(m => draft.sel.has(m)).length, any = all.some(m => draft.sel.has(m));
  if (k === pool.length && k > 0) return 'on';
  return any ? 'mid' : '';
}
function wGroup(g, states) {
  const ms = GROUPS[g].muscles, tm = trackedMuscles(g);
  const box = groupBox(g), open = draft.expanded.has(g);
  const selMs = ms.filter(m => draft.sel.has(m));
  let meta;
  if (box === 'on' && selMs.length === ms.length) meta = esc(ms.length === 1 ? t('groupAll1') : t('groupAll', { n: ms.length }));
  else if (selMs.length) meta = esc(t('groupSome', { k: selMs.length, n: ms.length, list: selMs.map(mShort).join(', ') }));
  else {
    const late = tm.filter(m => states[m].state === 'target');
    if (late.length) {
      const d = daysTxt(late.every(m => states[m].never), Math.min(...late.map(m => states[m].days)));
      const what = late.length === tm.length ? low(t('toTarget')) : late.map(m => low(mName(m))).join(', ') + ' ' + low(t('toTarget'));
      meta = `${esc(t('groupNone', { n: ms.length }))} · <span class="amb">${esc(what)} · ${esc(d)}</span>`;
    } else meta = esc(t('groupNone', { n: ms.length }));
  }
  const ordered = [...ms.filter(isTracked), ...ms.filter(m => !isTracked(m))];
  const last = {};
  for (const s of state.sessions) { const ts = new Date(s.datetime).getTime(); for (const m of s.muscles) if (!last[m] || ts > last[m]) last[m] = ts; }
  const rows = !open ? '' : ordered.map(m => {
    const st = states[m], on = draft.sel.has(m), tr = isTracked(m);
    const cls = !tr ? '' : st.state === 'recover' ? 'rec' : st.state === 'target' ? 'tgt' : '';
    const stTxt = !tr ? t('notTracked') : rel(st, last[m]);
    return `<button class="mrow${tr ? '' : ' off'}" data-act="tm" data-m="${m}" aria-pressed="${on}"><span class="box sm${isAdded(m) ? ' on done' : on ? ' on' : ''}">${on ? I.check : ''}</span><span class="mtxt"><b>${esc(mName(m))}</b><span>${esc(L(MUSCLES[m], 'sci'))}</span></span><span class="mst ${cls}">${esc(stTxt)}</span></button>`;
  }).join('');
  const boxHtml = `<span class="box${box === 'on' ? (groupAdded(g) ? ' on done' : ' on') : box === 'mid' ? (groupAdded(g) ? ' mid done' : ' mid') : ''}">${box === 'on' ? I.check.replace('width="14" height="14"', 'width="16" height="16"') : ''}</span>`;
  return `<div class="gcard"><div class="grow">
    <button class="gbox" data-act="tg" data-g="${g}" aria-pressed="${box === 'on' ? 'true' : box === 'mid' ? 'mixed' : 'false'}" aria-label="${esc(t('wholeGroup', { g: gName(g) }))}">${boxHtml}</button>
    <button class="gtxt" data-act="exp" data-g="${g}" aria-expanded="${open}"><b>${esc(gName(g))}</b><span>${meta}</span></button>
    <button class="iconbtn" data-act="exp" data-g="${g}" aria-expanded="${open}" aria-label="${esc(t(open ? 'collapse' : 'expand', { g: gName(g) }))}" style="color:var(--chev)">${open ? I.up : I.down}</button>
  </div>${rows}</div>`;
}
function workoutHTML() {
  const states = allStates(), p = pal();
  const byGroup = state.settings.entry !== 'muscles';
  const nTargetGroups = Object.keys(GROUPS).filter(g => trackedMuscles(g).some(m => states[m].state === 'target')).length;
  const chip = (v, label, extra = '') => `<button class="chip${extra}" data-act="filter" data-v="${v}" aria-pressed="${draft.filter === v}">${esc(label)}</button>`;
  const chips = chip('all', t('filterAll')) + (nTargetGroups ? chip('target', t('filterTarget', { n: nTargetGroups }), ' tgt') : '') + FAMILIES.map(f => chip(f.id, fName(f.id))).join('');
  let groupsHtml = '';
  for (const f of FAMILIES) {
    let gs = f.groups;
    if (draft.filter === 'target') gs = gs.filter(g => trackedMuscles(g).some(m => states[m].state === 'target'));
    else if (draft.filter !== 'all' && draft.filter !== f.id) gs = [];
    if (!gs.length) continue;
    groupsHtml += `<div class="sect" style="padding:6px 4px 0">${esc(fName(f.id))}</div>` + gs.map(g => wGroup(g, states)).join('');
  }
  // muscles déjà enregistrés en vert normal, ceux qu'on vient de cocher en vert vif (foncé en thème clair) ; mode daltonien : deux bleus
  const isDone = isSaved;
  const fill = q => m => draft.sel.has(m) ? (isDone(m) ? heatColor(q, 1) : q.sel) : isTracked(m) ? q.dim : q.off;
  // noms des groupes musculaires cochés, sur le corps (✓ = nouveau)
  const labels = Object.keys(GROUPS).flatMap(g => { const ms = GROUPS[g].muscles.filter(m => draft.sel.has(m)); return ms.length ? plates(g, ms) : []; })
    .map(it => ({ ...it, days: '', lines: it.lines.map((x, i) => ((it.each ? !isDone(it.muscles[i]) : it.muscles.some(m => !isDone(m))) ? '✓ ' : '') + x) }));
  const pending = draftPending(), fresh = !draft.id || draft.live;
  const check = I.check.replace('width="14" height="14"', 'width="20" height="20"');
  // Bas d'écran : rien à valider → une consigne ; sinon ce qui est coché et les boutons
  const news = [...draft.sel].filter(m => !isDone(m)), cnt = news.length ? news : [...draft.sel];
  const nm = cnt.length, ng = new Set(cnt.map(m => GROUP_OF[m])).size;
  const line = `<div class="fline"><b aria-live="polite">${esc(t('footPick', { g: ng === 1 ? t('counter1g') : t('counterG', { n: ng }), m: nm === 1 ? t('counter1m') : t('counterM', { n: nm }) }))}</b><button class="flink" data-act="uncheck">${esc(t('hintDrop'))}</button></div>`;
  let foot;
  if (!fresh) foot = `${nm && pending ? line : ''}<button class="btn" data-act="saveworkout"${nm ? '' : ' disabled'}>${check}${esc(t('saveEdit'))}</button>`;
  else if (draft.live && !pending) foot = `<button class="btn" data-act="finishworkout">${check}${esc(t('finishWorkout'))}</button>`;
  else if (!nm) foot = `<p class="fhint">${esc(t(byGroup ? 'counterNoneG' : 'counterNone'))}</p><p class="note autonote">${esc(t('autoNote'))}</p>`;
  else foot = `${line}<div class="fbtns"><button class="btn" data-act="saveworkout">${esc(t('addToWorkout'))}</button><button class="btn side" data-act="finishworkout">${esc(t('addFinish'))}</button></div>`;
  const cbl = p.cb && nm ? `<div class="legend"><span><i class="sw picked"></i>${esc(t('pickedNew'))}</span>${draft.id ? `<span><i class="sw rec"></i>${esc(t('pickedDone'))}</span>` : ''}</div>` : '';
  return `<div class="ohdr"><button class="iconbtn" data-act="closeov" aria-label="${esc(t('close'))}">${I.x}</button><h1>${esc(draft.live ? t('liveTitle') : draft.id ? t('editWorkout') : t('newWorkout'))}</h1>${draft.id && draft.original && knownMuscles(draft.original.muscles).length ? `<button class="iconbtn" data-act="share" data-k="session" data-id="${esc(draft.id)}" aria-label="${esc(t('shareSession'))}">${I.share.replace('width="20" height="20"', 'width="22" height="22"')}</button>` : '<span></span>'}</div>
    <div class="scroll"><div class="olist">
      <div class="when">${draft.live
        ? `<span class="wtxt">${esc(t('sinceAt', { t: fmtTime(draft.original.datetime) }))}</span>`
        : `<label class="wtxt"><span class="sr">${esc(t('when'))}</span><span id="dttxt" aria-hidden="true">${esc(whenTxt(draft.datetime))}</span>${I.down.replace('width="18" height="18"', 'width="16" height="16"')}<input type="datetime-local" id="dt" value="${esc(draft.datetime)}"></label>`}</div>
      <div class="wsearch">${searchBox('workout', draft.q)}</div>
      ${draft.q.trim() ? pickResults(draft.q) : `${plateBody(fill, labels, 'toggle', t(byGroup ? 'counterNoneG' : 'counterNone'))}${cbl}
        <button class="detailtgl" role="switch" aria-checked="${!byGroup}" data-act="tapmode" data-v="${byGroup ? 'muscles' : 'groups'}"><span>${esc(t('tapDetail'))}</span><span class="switch" aria-hidden="true" aria-checked="${!byGroup}"><i></i></span></button>
      <div class="chips" role="group">${chips}</div>
      <div class="glist">${groupsHtml}</div>`}
      ${draft.id ? `<div style="padding:18px 16px 0"><button class="btn danger" data-act="delete">${esc(t('delete'))}</button></div>` : ''}
    </div></div>
    <div class="ofoot${nm || draft.id ? '' : ' idle'}"><div class="in">${foot}</div></div>`;
}
const whenTxt = v => { const d = new Date(v); if (isNaN(d)) return t('when'); const n = dayDiff(d); return n === 0 ? t('todayAt', { t: fmtTime(d) }) : n === 1 ? t('yesterdayAt', { t: fmtTime(d) }) : `${fmtLong(d)}, ${fmtTime(d)}`; };
/* muscles ajoutés ou retirés depuis le dernier « Valider » */
function draftPending() {
  return [...draft.sel].some(m => !draft.base.has(m)) || [...draft.base].some(m => !draft.sel.has(m));
}
/* Valider (la séance reste ouverte) ou Valider et terminer (finish) ; modification d'une séance passée */
function commitWorkout(finish) {
  if (!draft.sel.size) { toast(t('pickOne')); return; }
  const now = Date.now();
  let dt;
  if (draft.live) dt = new Date(draft.original.datetime);
  else { const v = $('#dt') ? $('#dt').value : draft.datetime; dt = v ? new Date(v) : new Date(); if (isNaN(dt)) dt = new Date(); }
  const keepUnknown = draft.original ? draft.original.muscles.filter(m => !MUSCLES[m]) : [];
  const added = [...draft.sel].filter(m => !draft.base.has(m));
  const fresh = !draft.id || draft.live;
  if (!draft.id) trackSession(state.settings.entry === 'muscles' ? 'muscles' : 'groupes');
  const rec = { ...(draft.original || {}), id: draft.id || uid(), datetime: dt.toISOString(), muscles: [...draft.sel, ...keepUnknown] };
  // une séance saisie après coup (plus d'1 h dans le passé) est enregistrée directement terminée
  const late = !draft.id && now - dt.getTime() > AUTO_CLOSE;
  const keepOpen = fresh && !finish && !late;
  upsertSession(keepOpen ? { ...rec, open: true, lastAt: now } : closedCopy(rec));
  if (!keepOpen && fresh && !late) { openDone(rec.id); return; }
  closeOverlay();
  if (!keepOpen) toast(t('saved'), t('shareShort'), () => openShare('session', rec.id));
  else toast(added.length ? t('liveSaved', { x: listText(sessionGroups(added).map(x => low(gName(x.group)))) }) : t('liveUpdated'));
}
function finishLive() {
  const s = openSession(); if (!s) return;
  upsertSession(closedCopy(s));
  openDone(s.id);
}

/* ---------- fin de séance (v3.2) : les muscles de la séance passent « en récup » sous les yeux, puis on partage ---------- */
function openDone(id) {
  draft = null; hideBubble(); clearToast();
  ui.done = { id }; ui.overlay = 'done'; ui.tab = 'map'; ui.qMap = '';
  document.body.classList.add('locked');
  render(); window.scrollTo(0, 0); renderOverlay();
}
function doneHTML() {
  const fx = sessionEffect(ui.done.id);
  if (!fx) return '';
  const { before, after, turned, was, left, first, session } = fx, n = turned.length;
  const order = []; for (const m of turned) if (!order.includes(GROUP_OF[m])) order.push(GROUP_OF[m]);
  const step = Math.min(.3, 1.8 / Math.max(1, order.length)), set = new Set(turned);
  const anim = q => m => set.has(m) ? { delay: +(.5 + order.indexOf(GROUP_OF[m]) * step).toFixed(2), from: first ? q.steel : mapFill(before, q)(m) } : null;
  const total = knownMuscles(session.muscles).length;
  const title = n ? tc2('doneTurn', n, first) : t('doneFlat');
  const worked = total === 1 ? t('doneWorked1') : t('doneWorked', { m: t('counterM', { n: total }) });
  const sub = first ? t('doneFirst') : was > left ? (left ? t('doneLeft', { a: was, b: left }) : was === 1 ? t('doneLeft1') : t('doneLeft0', { a: was })) : worked;
  const c = plateInk(), q = { ...pal(), gap: c.halo, flash: pal().sel };
  // première séance : le reste du corps est neutre, pas rouge
  const fill = first ? m => after[m].state === 'recover' ? heatColor(q, 1) : isTracked(m) ? q.steel : q.off : mapFill(after, q);
  return `<div class="scroll"><div class="wdone"><h1>${esc(title)}</h1><p>${esc(sub)}</p>
      <button class="dbody${ui.done.still ? ' still' : ''}" data-act="replay" aria-label="${esc(t('doneReplay'))}">${bodyPair(fill, q, { anim: anim(q) })}</button></div></div>
    <div class="ofoot plainf"><div class="in"><div class="two"><button class="btn line" data-act="share" data-k="session" data-id="${esc(session.id)}">${I.share}${esc(t('shareShort'))}</button><button class="btn plain" data-act="donemap">${esc(t('doneMap'))}</button></div>
      <button class="flink" data-act="donereopen">${esc(t('doneReopen'))}</button></div></div>`;
}
/* première séance : rien ne « repasse » au vert, les muscles passent en récup */
const tc2 = (k, n, neutral) => { const cb = state.settings.cb || neutral ? 'Cb' : ''; return n === 1 ? t(k + cb + '1') : t(k + cb, { n }); };

/* ---------- plein écran : muscles suivis, accueil, article ---------- */
function trackList() {
  return FAMILIES.map(f => `<div class="sect" style="padding:14px 4px 6px">${esc(fName(f.id))}</div>` + f.groups.map(g => {
    const ms = GROUPS[g].muscles, allOn = ms.every(isTracked);
    return `<div class="gcard" style="margin-bottom:8px"><div class="srow" style="min-height:56px"><span class="tmain"><b style="font-size:17px">${esc(gName(g))}</b><span>${ms.filter(isTracked).length} / ${ms.length}</span></span><button class="switch" role="switch" aria-checked="${allOn}" aria-label="${esc(t('trackGroup', { g: gName(g) }))}" data-act="trackg" data-g="${g}"><i></i></button></div>`
      + (ms.length > 1 ? ms.map(m => `<div class="srow" style="min-height:52px;padding-left:28px;background:var(--sunken)"><span class="tmain"><b style="font-size:15px;font-weight:600">${esc(mName(m))}</b><span>${esc(L(MUSCLES[m], 'sci'))}</span></span><button class="switch sm" role="switch" aria-checked="${isTracked(m)}" aria-label="${esc(t('track'))} : ${esc(mName(m))}" data-act="track" data-m="${m}"><i></i></button></div>`).join('') : '')
      + '</div>';
  }).join('')).join('');
}
function trackedHTML() {
  return `<div class="ohdr"><button class="iconbtn" data-act="closeov" aria-label="${esc(t('back'))}">${I.back}</button><h1>${esc(t('trackedTitle'))}</h1><span></span></div>
    <div class="scroll"><div class="olist" style="padding:8px 16px 30px"><p class="note" style="font-size:14px">${esc(t('trackedIntro'))}</p>${trackList()}</div></div>`;
}
/* petit sélecteur FR / EN (parcours d'accueil) : fixe la langue comme dans Réglages (réglage synchronisé) */
function langPill(act = 'onblang') {
  const cur = lang();
  return `<div class="lsw" role="radiogroup" aria-label="${esc(t('language'))}">${[['fr', 'Français'], ['en', 'English']].map(([v, n]) => `<button role="radio" aria-checked="${v === cur}" aria-label="${n}" lang="${v}" data-act="${act}" data-v="${v}">${v.toUpperCase()}</button>`).join('')}</div>`;
}
/* Langue choisie sur l'écran de connexion : gardée en attente sur l'appareil, puis enregistrée dans les réglages
   seulement après la première synchro (sinon des réglages par défaut, plus récents, écraseraient ceux du compte). */
const PENDING_LANG = 'musclemap.lang.pending';
function pendingLang() { try { const v = localStorage.getItem(PENDING_LANG); return v === 'fr' || v === 'en' ? v : null; } catch (e) { return null; } }
function setPendingLang(v) { try { if (v) localStorage.setItem(PENDING_LANG, v); else localStorage.removeItem(PENDING_LANG); } catch (e) {} }
function applyPendingLang() { const v = pendingLang(); if (!v) return; setPendingLang(null); if (state.settings.lang !== v) updateSettings({ lang: v }); }
function onbHTML() {
  const step = ui.onbStep || 1, p = pal(), total = ui.onbTotal || 3;
  const head = `<div class="ohdr onbh">${langPill()}<h1>MUSCLE<span style="color:var(--accent)">MAP</span></h1>${step < 3 ? `<button class="iconbtn" style="width:auto;padding:0 6px;font-size:14px;font-weight:600;color:var(--muted);justify-self:end" data-act="onbdone">${esc(t('skip'))}</button>` : '<span></span>'}</div>`;
  const num = n => `<div class="step">${esc(t('step', { n, t: total }))}</div>`;
  let body;
  if (step === 1) {
    const demo = { pec_haut: 1, pec_mil: 1, delt_ant: 1, tri_lat: 1, tri_long: 1, tri_med: 1, quad_ext: 2, quad_droit: 2, quad_int: 2, dorsal: 3, gastro: 3, soleaire: 3, ischio_bf: 3, ischio_st: 3 };
    const fill = m => demo[m] === 1 ? heatColor(p, .75) : demo[m] === 2 ? heatColor(p, .35) : demo[m] === 3 ? p.target : p.steel;
    body = `${num(1)}<h2 class="h1">${esc(t('onbWelcomeTitle'))}</h2><div class="hero">${bodyPair(fill, p, { label: t('onbWelcomeTitle') })}</div>
      <div class="bodypick"><span>${esc(t('bodyPick'))}</span>${bodySeg(state.settings.body, 'c2')}</div><p>${esc(t('onbWelcomeText'))}</p>`;
  } else if (step === 2) {
    body = `${num(2)}<h2 class="h1">${esc(t('onbTrackTitle'))}</h2><p>${esc(t('onbTrackText'))}</p><div>${trackList()}</div>`;
  } else if (step === 3) {
    body = `${num(3)}<h2 class="h1">${esc(t('onbHowTitle'))}</h2><p>${esc(t('onbHowText'))}</p>
      <div class="card how" style="padding:16px"><div><i class="sw rec"></i><span><b>${esc(t('stRecover'))}</b><br>${esc(tc('onbRec'))}</span></div><div><i class="sw ready"></i><span><b>${esc(t('stReady'))}</b><br>${esc(tc('onbReady'))}</span></div><div><i class="sw tgt"></i><span><b>${esc(t('stTarget'))}</b><br>${esc(tc('onbTarget'))}</span></div></div>
      <div class="card" style="padding:4px 16px">${cbRow()}</div>`;
  } else if (ui.onbNotif) {
    // app installée + compte : les rappels, avec un exemple ; le bouton ouvre aussitôt la demande du téléphone (iOS exige un toucher)
    body = `${num(4)}<h2 class="h1">${esc(t('nfCardTitle'))}</h2><p>${esc(t('onbNfText'))}</p>
      <div class="nfdemo" role="img" aria-label="${esc(t('onbNfEx'))}"><img src="icon-192.png" alt="" width="42" height="42"><div><small>${esc(t('onbNfNow'))}</small><b>${esc(t('onbNfEx'))}</b><span>${esc(t('onbNfExSub'))}</span></div></div>
      <p class="note" style="padding:0;font-size:14px">${esc(t('onbNfNote'))}</p>`;
  } else {
    body = `${num(4)}<div class="ihero"><img src="icon-192.png" alt="" width="88" height="88"></div><h2 class="h1">${tx('instTitle')}</h2><p>${tx('instWhy')}</p>${guideHTML(ui.instTab)}`;
  }
  const foot = step < total
    ? `<button class="btn" data-act="onbnext">${esc(t('next'))}</button>`
    : step === 4 && ui.onbNotif
      ? `<button class="btn" data-act="onbnf">${I.bell}${esc(t('nfCardGo'))}</button><button class="btn ghost" data-act="onbnflater">${esc(t('nfCardLater'))}</button>`
    : step === 4
      ? `<button class="btn" data-act="onbinst">${esc(t('instDone'))}</button><button class="btn ghost" data-act="onbdone">${esc(t('instLater'))}</button><p class="note" style="text-align:center">${tx('instLaterHelp')}</p>`
      : `<button class="btn" data-act="onbdone">${esc(t('start'))}</button>`;
  return `${head}<div class="scroll"><div class="onb">${body}</div></div>
    <div class="ofoot"><div class="in">${foot}</div></div>`;
}
function installHTML() {
  return `<div class="ohdr"><button class="iconbtn" data-act="closeov" aria-label="${esc(t('back'))}">${I.back}</button><h1>${esc(t('instShort'))}</h1><span></span></div>
    <div class="scroll"><div class="onb" style="padding-top:12px"><div class="ihero"><img src="icon-192.png" alt="" width="88" height="88"></div><h2 class="h1">${tx('instTitle')}</h2><p>${tx('instWhy')}</p>${guideHTML(ui.instTab)}</div></div>`;
}
function articleHTML(a) {
  const one = n => `<div class="eyebrow">${esc(t('art' + n + 'Eyebrow'))}</div><h2>${esc(t('art' + n + 'Title'))}</h2><div class="bodytxt">${n === 2 ? tc('art2Body') : t('art' + n + 'Body')}</div>`;
  const studies = `<hr><div class="eyebrow">${esc(t('studies'))}</div><ul class="studies" style="margin-top:10px;font-size:14px">${STUDIES.map(x => `<li><a href="${x.url}" target="_blank" rel="noopener">${esc(x.ref)}</a> — ${esc(x[lang()])}</li>`).join('')}</ul>`;
  const content = a === 'all' ? [1, 2, 3].map(one).join('<hr>') + studies : one(+a) + (a === '3' ? studies : '');
  return `<div class="ohdr"><button class="iconbtn" data-act="closeov" aria-label="${esc(t('back'))}">${I.back}</button><h1>${esc(a === 'all' ? t('method') : '')}</h1><span></span></div>
    <div class="scroll"><article class="article">${content}</article></div>`;
}
function renderOverlay() {
  setBodyKind(state.settings.body);
  const o = $('#overlay');
  if (!ui.overlay) { o.innerHTML = ''; if (!ui.sheet) document.body.classList.remove('locked'); return; }
  const prev = o.querySelector('.scroll'), y = prev ? prev.scrollTop : 0;
  const html = ui.overlay === 'workout' ? workoutHTML() : ui.overlay === 'exlist' ? exListHTML() : ui.overlay === 'tracked' ? trackedHTML() : ui.overlay === 'onb' ? onbHTML() : ui.overlay === 'install' ? installHTML() : ui.overlay === 'oldlocal' ? oldLocalHTML() : ui.overlay === 'share' ? shareHTML() : ui.overlay === 'done' ? doneHTML() : articleHTML(ui.article);
  o.innerHTML = `<div class="overlay" role="dialog" aria-modal="true">${html}</div>`;
  const nx = o.querySelector('.scroll'); if (nx) nx.scrollTop = y;
}
function closeOverlay() { ui.overlay = null; draft = null; hideBubble(); renderOverlay(); render(); }

/* ---------- cartes de rappel (installation, sauvegarde) : une seule à la fois, et au plus une par jour ---------- */
const CARD_DAY = 'musclemap.cardday';
const today = () => new Date().toDateString();
function cardHandled() { try { localStorage.setItem(CARD_DAY, today()); } catch (e) {} }
function reminderCard() {
  const inst = installCard();
  if (inst) return inst;
  let handled = null; try { handled = localStorage.getItem(CARD_DAY); } catch (e) {}
  return handled === today() ? '' : backupCard();
}

/* ---------- connexion ---------- */
function showGate(reason, step) {
  ui.unlocked = false; ui.gate = { reason, step };
  $('#app').hidden = true; closeSheet(); ui.overlay = null; renderOverlay();
  const p = pal();
  const msg = { expired: t('gateExpired'), failed: t('gateFailed'), loggedOut: t('gateLoggedOut'), scope: t('gateScope'), cancelled: t('gateCancelled') }[reason] || '';
  const last = lastProvider(), mig = migrating();
  const list = loginOptions().sort((a, b) => (b.id === last) - (a.id === last) || (a.id === 'google' ? -1 : 1));
  const btns = list.map(pv => `<button class="btn sso" data-act="login" data-p="${pv.id}">${I[pv.icon]}<span>${esc(t('gateWith', { a: pv.account }))}</span></button>`).join('');
  // Bascule vers le compte MuscleMap : un seul bouton, celui du compte utilisé jusqu'ici (l'autre reste accessible)
  // Arrivée depuis l'ancienne adresse (« Bon retour ») : même présentation, le compte d'avant en grand
  let welcome = null; try { welcome = accountsEnabled() && !mig ? sessionStorage.getItem('mm_welcome') : null; } catch (e) {}
  const migBtns = mig || welcome ? `${btns.split('</button>')[0]}</button><button class="glocal" data-act="login" data-p="${list[1] ? list[1].id : ''}">${esc(t('migOther', { a: list[1] ? list[1].account : '' }))}</button>` : '';
  const g = $('#gate');
  const head = `<div class="wordmark">MUSCLE<span>MAP</span></div><div class="tag">${esc(t('appTagline'))}</div>`;
  if (!step && inAppBrowser() && !inappSkipped()) step = 'inapp';
  // Première visite sur téléphone : installer avant de se connecter (sinon, sur iPhone, tout est à refaire depuis l'icône)
  if (!step && !reason && !last && !mig && !welcome && !isLocal() && firstDue()) step = 'install';
  ui.gate.step = step;
  const dots = '<span class="kdots">•••</span>', kebab = '<span class="kdots">⋮</span>';
  const and = isAndroid(), host = hostApp() || t('inappThisApp');
  g.innerHTML = step === 'inapp'
    // Ouvert depuis Instagram (ou une autre appli) : Google y refuse la connexion et on ne peut pas y installer l'app
    ? `<div class="inarrow" aria-hidden="true"><svg width="74" height="74" viewBox="0 0 74 74" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 62C20 34 36 18 62 12"/><path d="M40 10l22 2-6 21"/></svg></div>
      ${head}<div class="gwarn ginapp"><h2>${esc(t(and ? 'inappTitleAnd' : 'inappTitle'))}</h2><p>${esc(t('inappWhy', { a: host }))}</p>
      ${and ? `<a class="btn" href="${esc(intentUrl())}">${esc(t('inappOpenAnd'))}</a><p class="gor">${esc(t('inappOr'))}</p>` : ''}
      <ol class="isteps"><li>${t('inappStep1', { d: and ? kebab : dots })}</li><li>${esc(t(and ? 'inappStep2And' : 'inappStep2'))}</li></ol></div>
      <div class="ssos"><button class="btn sso" data-act="instcopy">${esc(t('instCopy'))}</button></div>
      <button class="glocal" data-act="inappskip">${esc(t('inappStay'))}</button><div class="gfoot">${langPill('gatelang')}</div>`
    : step === 'install'
    ? `${head}<div class="gwarn ginst"><div class="ihero"><img src="icon-192.png" alt="" width="72" height="72"></div><h2>${esc(t('firstTitle'))}</h2><p>${esc(t(and ? 'firstWhyAnd' : 'firstWhyIos'))}</p>${firstGuide()}</div>
        <button class="glocal" data-act="firstskip">${esc(t('firstStay'))}</button><div class="gfoot">${langPill('gatelang')}<a class="gpriv" href="privacy.html">${esc(t('privacy'))}</a></div>`
    : step === 'local'
    // « Utiliser sans compte » : avertissement avant d'entrer
    ? `${head}<div class="gwarn"><h2>${esc(t('localTitle'))}</h2><p>${esc(t('localText'))}</p>
        ${isStandalone() ? '' : `<p class="gtip">${esc(t('localInstall'))}</p><button class="glocal" data-act="firstshow">${esc(t('instHow'))}</button>`}</div>
        <div class="ssos"><button class="btn" data-act="localgo">${esc(t('localGo'))}</button><button class="btn sso" data-act="localback">${esc(t('back'))}</button></div><div class="gfoot">${langPill('gatelang')}</div>`
    : `${head}<div class="gbody">${bodyPair(m => ({ pec_haut: 1, pec_mil: 1, dorsal: 2, gastro: 2 }[m] === 1 ? heatColor(p, .7) : { dorsal: 1, gastro: 1 }[m] ? p.target : p.steel), p, { label: 'MuscleMap' })}</div>
    ${mig ? `<h2 class="gmig">${esc(t('migTitle'))}</h2><p>${esc(t('migText', { a: list[0] ? list[0].account : '' }))}</p><div class="ssos">${migBtns}</div>`
      : welcome ? `<h2 class="gmig">${esc(t('gateWelcomeTitle'))}</h2><p>${esc(t('gateWelcome', { a: list[0] ? list[0].account : '' }))}</p><div class="ssos">${migBtns}</div>`
      : `<p>${esc(t(accountsEnabled() ? 'gateTextAcct' : list.length > 1 ? 'gateText2' : 'gateText'))}</p><div class="ssos">${btns}</div>
    <button class="glocal" data-act="localask">${esc(t('localLink'))}</button>`}
    <p class="err" role="alert">${esc(msg)}</p><div class="gfoot">${langPill('gatelang')}<a class="gpriv" href="privacy.html">${esc(t('privacy'))}</a></div>`;
  g.hidden = false;
}
/* Navigateur intégré (Instagram…) : l'écran « Ouvre MuscleMap dans Safari » passe avant tout, même si
   l'app pourrait s'ouvrir (connecté ou sans compte) ; « Continuer ici quand même » vaut pour la session. */
let pendingUnlock = false;
function inappSkipped() { try { return ui.inappSkip || sessionStorage.getItem('mm_inappskip') === '1'; } catch (e) { return !!ui.inappSkip; } }
function unlock() {
  if (inAppBrowser() && !inappSkipped()) { pendingUnlock = true; showGate('', 'inapp'); return; }
  ui.unlocked = true;
  if (isLocal()) applyPendingLang();
  $('#gate').hidden = true; $('#app').hidden = false;
  render();
  countOpen();
}
/* statistiques anonymes : une ouverture par chargement de la page, comptée après la première synchro
   (pour respecter un « Statistiques anonymes » coupé sur un autre appareil du même compte) */
let opened = false, started = false;
function countOpen() {
  if (opened || !started || !ui.unlocked) return;
  opened = true;
  trackOpen({ connexion: connected() ? provider().statId : isLocal() ? 'sans-compte' : 'aucune', installee: isStandalone() ? 'oui' : 'non', langue: lang(), silhouette: state.settings.body === 'f' ? 'f' : 'm' });
}

/* ---------- bulle : nom du muscle (ou groupe musculaire) touché sur le corps, pendant la saisie ---------- */
let bubbleTimer = null;
function showBubble(x, y, title, sub, on) {
  let el = $('#bubble');
  if (!el) { el = document.createElement('div'); el.id = 'bubble'; el.setAttribute('aria-hidden', 'true'); document.body.appendChild(el); }
  el.className = 'bubble' + (on ? ' on' : ' offb');
  el.innerHTML = `<b>${on ? I.check : ''}${esc(title)}</b><span>${esc(sub)}</span>`;
  const w = el.offsetWidth, h = el.offsetHeight, vw = document.documentElement.clientWidth;
  const left = Math.max(8, Math.min(vw - w - 8, x - w / 2));
  const top = y - h - 34 < 8 ? y + 30 : y - h - 34;          // au-dessus du doigt, sinon en dessous
  el.style.left = left + 'px'; el.style.top = top + 'px';
  el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
  clearTimeout(bubbleTimer);
  bubbleTimer = setTimeout(() => el.classList.remove('show'), 1500);
}
function hideBubble() { clearTimeout(bubbleTimer); const el = $('#bubble'); if (el) el.classList.remove('show'); }

/* ---------- toast ---------- */
let toastTimer = null;
function clearToast() { clearTimeout(toastTimer); $('#toast').innerHTML = ''; toast.fn = null; }
function toast(msg, action, fn) {
  const el = $('#toast');
  el.innerHTML = `<div class="toast"><span>${esc(msg)}</span>${action ? `<button data-act="toastaction">${esc(action)}</button>` : ''}</div>`;
  toast.fn = fn || null;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.innerHTML = ''; toast.fn = null; }, 4500);
}

/* ---------- actions ---------- */
function toggleTrack(ms, on) {
  const ex = new Set(state.settings.excluded);
  ms.forEach(m => on ? ex.delete(m) : ex.add(m));
  updateSettings({ excluded: [...ex] });
}
function exportData() {
  const blob = new Blob([serialize()], { type: 'application/json' });
  const url = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = url; a.download = 'musclemap-data.json'; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function importFile(file) {
  const r = new FileReader();
  r.onload = () => {
    try {
      const inc = parseData(r.result);
      if (!inc.sessions.length && !inc.tombstones.length) { alert(t('importNone')); return; }
      mergeInto(inc); save(); render();
      alert(t('importDone', { n: inc.sessions.length }));
    } catch (e) { alert(t('importBad', { e: e.message })); }
  };
  r.readAsText(file);
}

document.addEventListener('click', e => {
  // date de la séance : le champ est transparent sous le texte ; sur ordinateur, on ouvre le calendrier nous-mêmes
  if (e.target.id === 'dt' && e.target.showPicker) { try { e.target.showPicker(); } catch (er) {} return; }
  const tapBody = e.target.closest('[data-bodyact] [data-m]');
  if (tapBody) {
    const m = tapBody.dataset.m, mode = tapBody.closest('[data-bodyact]').dataset.bodyact;
    if (mode === 'sheet') openSheet(GROUP_OF[m]);
    else if (mode === 'toggle' && draft) {
      const g = GROUP_OF[m];
      if (state.settings.entry !== 'muscles' && g) {
        toggleGroup(g);
        const on = groupBox(g) !== '', n = GROUPS[g].muscles.length;
        showBubble(e.clientX, e.clientY, gName(g), on ? (n === 1 ? t('counter1m') : t('counterM', { n })) : t('bubbleOff'), on);
      } else {
        draft.sel.has(m) ? draft.sel.delete(m) : draft.sel.add(m);
        const on = draft.sel.has(m);
        showBubble(e.clientX, e.clientY, mName(m), on ? (g ? gName(g) : '') : t('bubbleOff'), on);
      }
      renderOverlay();
    }
    return;
  }
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const a = el.dataset.act, d = el.dataset;
  switch (a) {
    case 'tab':
      // Toucher l'onglet où l'on est déjà ramène à son écran de départ (comme sur iOS) : on vide la recherche, sans clavier
      if (ui.tab === d.tab) { if (d.tab === 'map') ui.qMap = ''; else if (d.tab === 'muscles') ui.search = ''; }
      if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
      ui.tab = d.tab; window.scrollTo(0, 0); render();
      if (d.tab === 'settings') NF.refreshDevice().then(ch => { if (ch && ui.tab === 'settings' && !ui.overlay) render(); });
      break;
    case 'workout': openWorkout(openSession()); break;
    case 'pick': pickMuscles(d.ms.split(',')); break;
    case 'addsel': if (ui.sheet && ui.sheet.sel) { const done = inSession(); addToWorkout([...ui.sheet.sel].filter(m => !done.has(m))); } break;
    case 'livefinish': finishLive(); break;
    case 'newsx': updateSettings({ news: NEWS }); render(); break;
    case 'newstry': updateSettings({ news: NEWS }); render(); openEx(NEWS_MOVE); break;
    case 'cb': updateSettings({ cb: !state.settings.cb }); applyTheme(); if (ui.unlocked) render(); if (ui.overlay) renderOverlay(); break;
    case 'histmore': ui.histN = (ui.histN || HIST_STEP) + HIST_STEP; render(); break;
    case 'uncheck': draft.sel = new Set(draft.live || draft.id ? draft.base : []); renderOverlay(); break;
    case 'replay': ui.done.still = false; renderOverlay(); break;
    case 'donemap': closeOverlay(); window.scrollTo(0, 0); break;
    case 'donereopen': { const cur = state.sessions.find(x => x.id === (ui.done && ui.done.id)); if (!cur) { closeOverlay(); break; } upsertSession({ ...cur, open: true, lastAt: Date.now() }); openWorkout(openSession()); render(); break; }
    case 'share': openShare(d.k, d.id); break;
    case 'sharefmt': if (ui.share && ui.share.format !== d.v) { ui.share.format = ui.shareFmt = d.v; makeShare(); } break;
    case 'sharebg': if (ui.share && ui.share.bg !== d.v) { ui.share.bg = ui.shareBg = d.v; makeShare(); } break;
    case 'sharex': closeShare(); break;
    case 'sharego': {
      const sh = ui.share; if (!sh || !sh.file) break;
      // appelé tout de suite (pas d'attente avant) : Safari exige que le partage suive le toucher
      shareOrSave(sh.file).then(r => {
        if (r === 'saved') toast(t('shareSaved'));
        if (r !== 'cancel') trackEvent('partage', { vue: sh.kind === 'session' ? 'seance' : 'carte', format: sh.format, fond: sh.bg === 'light' ? 'blanc' : 'noir' });
      });
      break;
    }
    case 'finishworkout': commitWorkout(true); break;
    case 'edit': { const s = state.sessions.find(x => x.id === d.id); if (s) openWorkout(s); break; }
    case 'sheet': openSheet(d.g); break;
    case 'cal': openCal(); break;
    case 'calprev': calMove(-1); break;
    case 'calnext': calMove(1); break;
    case 'caltoday': { const n = new Date(); ui.sheet.cal = { y: n.getFullYear(), m: n.getMonth() }; renderSheet(); break; }
    case 'calday': { const s = state.sessions.find(x => x.id === d.id); closeSheet(); if (s) openWorkout(s); break; }
    case 'ex': openEx(d.id, d.from); break;
    case 'exlist': ui.exGroup = d.g || null; ui.exEq = 'all'; ui.exQ = ''; closeSheet(); ui.overlay = 'exlist'; document.body.classList.add('locked'); renderOverlay(); { const sc = $('#overlay .scroll'); if (sc) sc.scrollTop = 0; } break;
    case 'exeq': ui.exEq = d.v; renderOverlay(); break;
    case 'closesheet': closeSheet(); break;
    case 'syncnow': syncNow(); break;
    case 'login': if (d.p) login(d.p); else showGate(''); break;
    case 'reconnect': reconnect(); break;
    case 'inappskip': ui.inappSkip = true; try { sessionStorage.setItem('mm_inappskip', '1'); } catch (er) {}
      if (pendingUnlock) { pendingUnlock = false; unlock(); maybeOnboard(); } else showGate(''); break;
    case 'firstskip': markFirst(); showGate(''); break;
    case 'firstshow': showGate('', 'install'); break;
    case 'localask': if (isLocal()) useLocal(); else showGate('', 'local'); break;
    case 'localback': showGate(''); break;
    case 'oldlocal': ui.overlay = 'oldlocal'; document.body.classList.add('locked'); renderOverlay(); break;
    case 'oldx': try { localStorage.setItem(OLDLOCAL_KEY, '1'); } catch (e) {} render(); break;
    case 'localgo': startBackupReminders(); useLocal(); maybeOnboard(); break;
    case 'bkx': backupSeen(); cardHandled(); render(); break;
    case 'bkexport': backupSeen(); cardHandled(); exportData(); render(); break;
    case 'movedexport': exportData(); ui.moved.exported = true; renderMoved(); break;
    case 'movedfresh':
      if (!confirm(t('takeFreshConfirm'))) break;
      try { localStorage.setItem(FRESH_KEY, '1'); } catch (e) {}
      if (isStandalone()) renderMoved(); else location.replace(movedTarget());
      break;
    case 'movedopen': {
      if (!isStandalone()) break;            // dans le navigateur : le lien suffit (nouvel onglet)
      e.preventDefault();
      const url = movedTarget();
      if (isAndroid()) { location.href = 'intent://' + url.replace(/^https:\/\//, '') + '#Intent;scheme=https;end'; break; }
      if (isIOS()) {
        // iPhone : schéma « x-safari-https » pour passer dans Safari ; s'il n'agit pas, fenêtre intégrée + conseil
        let left = false; const gone = () => { left = true; };
        document.addEventListener('visibilitychange', gone, { once: true });
        location.href = 'x-safari-' + url;
        setTimeout(() => { document.removeEventListener('visibilitychange', gone); if (!left && !document.hidden) { toast(t('movedSafariTip')); window.open(url, '_blank'); } }, 1500);
        break;
      }
      window.open(url, '_blank');
      break;
    }
    case 'movedcopy': (navigator.clipboard ? navigator.clipboard.writeText(NEW_HOME) : Promise.reject()).then(() => toast(t('instCopied')), () => toast(NEW_HOME)); break;
    case 'legget': legacyHop(false); break;
    case 'legno': legacySkip(); render(); break;
    case 'logout': NF.forgetDevice().finally(() => logout()); break;
    case 'nfon': notifOn(el); break;
    case 'nfoff': NF.disable(); toast(t('nfOff')); render(); break;
    case 'nflater': NF.dismissOffer(); toast(t('nfLaterToast')); render(); break;
    case 'nftest': el.disabled = true; NF.sendTest().then(ok => toast(t(ok ? 'nfTestSent' : 'nfError')), () => toast(t('nfError'))).finally(() => { el.disabled = false; }); break;
    case 'ver': {
      // 5 touches rapides sur le numéro de version : active / retire le test des comptes MuscleMap sur cet appareil
      const now = Date.now();
      verTaps = now - verLast < 1500 ? verTaps + 1 : 1; verLast = now;
      if (verTaps >= 5) { verTaps = 0; setBeta(!isBeta()); toast(isBeta() ? 'Test des comptes : activé' : 'Test des comptes : désactivé'); setTimeout(() => location.reload(), 1200); }
      break;
    }
    case 'delacct':
      if (!confirm(t('delAccountConfirm'))) break;
      deleteAccount().then(() => { render(); toast(t('delAccountDone')); }, () => toast(t('delAccountFailed')));
      break;
    case 'export': exportData(); break;
    case 'import': $('#importInput').click(); break;
    case 'lang': updateSettings({ lang: d.v }); setLang(d.v); render(); break;
    case 'theme': updateSettings({ theme: d.v }); applyTheme(); render(); break;
    case 'body': updateSettings({ body: d.v }); if (ui.overlay) renderOverlay(); else render(); break;
    case 'daystgl': updateSettings({ days: state.settings.days === false }); render(); break;
    case 'entry': updateSettings({ entry: d.v }); render(); break;
    case 'stats': setStats(!statsOn()); render(); break;
    case 'step': { const k = d.k, dir = +d.d; if (!canStep(k, dir)) break; const v = state.settings[k] + dir * LIMITS[k][2]; const patch = { [k]: v };
      if (k !== 'targetDays') { const need = Math.floor(Math.max(v, k === 'recSmall' ? state.settings.recBig : state.settings.recSmall) / 24) + 1; if (state.settings.targetDays < need) patch.targetDays = need; }
      updateSettings(patch); render(); break; }
    case 'reset': updateSettings({ ...DEFAULTS }); render(); break;
    case 'tracked': ui.overlay = 'tracked'; document.body.classList.add('locked'); renderOverlay(); break;
    case 'article': ui.overlay = 'article'; ui.article = d.a; document.body.classList.add('locked'); renderOverlay(); break;
    case 'closeov': closeOverlay(); break;
    case 'track': toggleTrack([d.m], el.getAttribute('aria-checked') !== 'true'); if (ui.overlay) renderOverlay(); if (ui.sheet) renderSheet(); render(); break;
    case 'trackg': toggleTrack(GROUPS[d.g].muscles, el.getAttribute('aria-checked') !== 'true'); renderOverlay(); render(); break;
    case 'gatelang': if (d.v === lang()) break; if (ui.moved) { setPendingLang(d.v); setLang(d.v); noneHere() ? renderNone() : renderMoved(); break; } setPendingLang(d.v); setLang(d.v); showGate(ui.gate ? ui.gate.reason : '', ui.gate ? ui.gate.step : undefined); break;
    case 'onblang': { if (d.v === lang()) break; const sc = $('#overlay .scroll'), y = sc ? sc.scrollTop : 0;
      updateSettings({ lang: d.v }); setLang(d.v); renderOverlay(); if (ui.unlocked) render();
      const sc2 = $('#overlay .scroll'); if (sc2) sc2.scrollTop = y; break; }
    case 'onbnext': { ui.onbStep = (ui.onbStep || 1) + 1;
      // étape « installer » : les réglages sont faits, on ne les redemande pas sur l'appareil où la personne se connecte ensuite
      if (ui.onbStep === 4) updateSettings({ onboarded: true, news: NEWS });
      renderOverlay(); const sc = $('#overlay .scroll'); if (sc) sc.scrollTop = 0; break; }
    case 'onbnf': onbNotifOn(el); break;
    case 'onbnflater': NF.dismissOffer(); finishOnb(); toast(t('nfLaterToast')); break;
    case 'onbinst': stopReminders(); // puis comme « onbdone »
    // falls through
    case 'onbdone': finishOnb(); break;
    /* installation sur l'écran d'accueil */
    case 'insttab': ui.instTab = d.v; renderOverlay(); break;
    case 'instopen': if (d.from === 'card') { markSeen(); cardHandled(); } ui.instTab = null; ui.overlay = 'install'; document.body.classList.add('locked'); renderOverlay(); render(); break;
    case 'instx': markSeen(); cardHandled(); render(); break;
    case 'instalready': stopReminders(); cardHandled(); render(); break;
    case 'instnow': promptInstall().then(ok => {
      if (!ui.unlocked && ui.gate) { if (ok) { markFirst(); showGate(''); toast(t('instThanks')); } else showGate('', ui.gate.step); return; }
      if (!ok) { renderOverlay(); return; }
      if (ui.overlay === 'onb') { updateSettings({ onboarded: true, news: NEWS }); ui.onbStep = 1; }
      ui.instTab = null; closeOverlay(); toast(t('instThanks'));
    }); break;
    case 'instcopy': (navigator.clipboard ? navigator.clipboard.writeText(appUrl()) : Promise.reject()).then(() => toast(t('instCopied')), () => toast(appUrl())); break;
    case 'filter': draft.filter = d.v; renderOverlay(); break;
    case 'clearq': setQ(d.q, ''); rerenderQ(d.q); focusQ(d.q); break;
    case 'qex': {
      const x = EX_BY_ID[d.id]; if (!x || !draft) break;
      const ms = exPickMuscles(x).filter(m => !draft.sel.has(m));
      ms.forEach(m => draft.sel.add(m));
      afterPick(exName(x), true, ms.length); break;
    }
    case 'qm': { if (!draft) break; const on = draft.sel.has(d.m); on ? draft.sel.delete(d.m) : draft.sel.add(d.m); afterPick(mName(d.m), !on); break; }
    case 'qg': { if (!draft) break; const was = groupBox(d.g) === 'on'; toggleGroup(d.g); afterPick(gName(d.g), !was); break; }
    case 'exp': draft.expanded.has(d.g) ? draft.expanded.delete(d.g) : draft.expanded.add(d.g); renderOverlay(); break;
    case 'tm': draft.sel.has(d.m) ? draft.sel.delete(d.m) : draft.sel.add(d.m); renderOverlay(); break;
    case 'tg': toggleGroup(d.g); renderOverlay(); break;
    case 'tapmode': if (state.settings.entry !== d.v) { updateSettings({ entry: d.v }); draft.expanded = expandedFor(draft.sel); renderOverlay(); render(); } break;
    case 'saveworkout': commitWorkout(false); break;
    case 'delete': {
      if (!confirm(t('confirmDelete'))) break;
      const removed = deleteSession(draft.id);
      closeOverlay();
      toast(t('deleted'), t('undo'), () => { if (removed) { restoreSession(removed); render(); } });
      break;
    }
    case 'toastaction': if (toast.fn) toast.fn(); $('#toast').innerHTML = ''; break;
  }
});
document.addEventListener('input', e => {
  const sc = e.target.dataset && e.target.dataset.q;
  if (sc) {
    // onglet Carte : la barre est sous le corps ; dès qu'on tape, elle passe en haut avec les résultats
    if (sc === 'map' && !getQ(sc).trim()) window.scrollTo(0, 0);
    setQ(sc, e.target.value);
    const pos = e.target.selectionStart;
    rerenderQ(sc);
    focusQ(sc, pos);
  }
  if (e.target.id === 'dt' && draft) { draft.datetime = e.target.value; const x = $('#dttxt'); if (x) x.textContent = whenTxt(draft.datetime); }
});
document.addEventListener('keydown', e => {
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('li.pick[data-act]')) { e.preventDefault(); e.target.click(); return; }
  if (e.key !== 'Escape') return;
  const qs = e.target.dataset && e.target.dataset.q;
  if (qs && getQ(qs)) { setQ(qs, ''); rerenderQ(qs); focusQ(qs); return; }
  if (ui.sheet) closeSheet(); else if (ui.overlay === 'share') closeShare(); else if (ui.overlay && ui.overlay !== 'onb') closeOverlay();
});
document.addEventListener('change', e => {
  if (e.target.id === 'nftime') { NF.setTime(e.target.value); toast(t('nfSaved')); }
});
$('#importInput').addEventListener('change', e => { if (e.target.files[0]) importFile(e.target.files[0]); e.target.value = ''; });
if (mq && mq.addEventListener) mq.addEventListener('change', () => { if (state.settings.theme === 'auto') { applyTheme(); render(); if (ui.overlay) renderOverlay(); } });

/* rafraîchit la carte chaque minute (le rouge pâlit) */
setInterval(() => { if (ui.unlocked && !ui.overlay && !ui.sheet && (ui.tab === 'map' || ui.tab === 'history')) render(); }, 60000);

/* ---------- démarrage ---------- */
function maybeOnboard() {
  if (!ui.unlocked) return;
  if (state.settings.onboarded) {
    // déjà passé par l'onboarding (ou sur un autre appareil) : le calendrier des rappels d'installation part d'aujourd'hui
    startReminders();
    return;
  }
  if (!ui.overlay) {
    ui.onbNotif = isStandalone() && NF.support() === 'ok' && !NF.prefs().on;
    if (ui.onbNotif) NF.warmUp();
    ui.overlay = 'onb'; ui.onbStep = 1; ui.onbTotal = ui.onbNotif ? 4 : isStandalone() || firstSeen() ? 3 : 4; document.body.classList.add('locked'); renderOverlay(); }
}
/* le navigateur propose l'installation en un geste (Android, Chrome/Edge sur ordinateur) : on affiche le bouton */
onInstallChange(() => { if (!ui.unlocked && ui.gate && ui.gate.step === 'install') showGate('', 'install'); if (ui.overlay === 'install' || (ui.overlay === 'onb' && ui.onbStep === 4)) renderOverlay(); if (ui.unlocked) render(); });
load();
/* Arrivée depuis l'ancienne adresse : ?from=google|microsoft (bouton à mettre en premier) et ?lang=fr|en */
if (!onOldHost()) {
  const q = new URLSearchParams(location.search);
  if (q.has('from') || q.has('lang')) {
    const f = q.get('from'), l = q.get('lang');
    if (f === 'google' || f === 'microsoft') { setLastProvider(f); try { sessionStorage.setItem('mm_welcome', f); } catch (e) {} }
    if ((l === 'fr' || l === 'en') && state.settings.lang === 'auto' && !pendingLang()) setPendingLang(l);
    q.delete('from'); q.delete('lang');
    try { history.replaceState({}, '', location.pathname + (q.toString() ? '?' + q : '') + location.hash); } catch (e) {}
  }
}
migrateStatsChoice();
setLang(pendingLang() || state.settings.lang);
applyTheme();
if (onOldHost()) oldHostBoot();
else initSync({
  gate: reason => showGate(reason),
  unlock: () => unlock(),
  status: () => updateSyncUI(),
  idle: () => !ui.overlay && !ui.sheet,
  data: () => { applyPendingLang(); setLang(state.settings.lang); applyTheme(); if (ui.unlocked) { render(); if (ui.overlay && ui.overlay !== 'workout' && ui.overlay !== 'done') renderOverlay(); } },
}).then(ok => {
  if (ok) { if (!ui.unlocked) unlock(); if (isLocal()) startBackupReminders(); maybeOnboard(); }
  if (ok && legacyResult.n) toast(legacyResult.n === 1 ? t('legDone1') : t('legDone', { n: legacyResult.n }));
}).finally(() => {
  started = true; countOpen(); if (ui.unlocked && !ui.overlay) render();
  // rappels : abonnement et fuseau horaire tenus à jour ; état de cet appareil pour Réglages › Rappels
  NF.syncOnStart().finally(() => NF.refreshDevice().then(ch => { if (ch && ui.unlocked && !ui.overlay && ui.tab === 'settings') render(); }));
});

if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
