/* MuscleMap — rappels (notifications Web Push), v2.19. Plan validé par Fabien le 5 déc. 2026
   (claude/notifications-plan.md). L'envoi se fait côté serveur (fonction Supabase « notify », règles dans
   supabase/functions/notify/plan.js) ; ici : l'abonnement Web Push de l'appareil et les préférences, rangées
   dans les réglages synchronisés (settings.notif = { on, time, tz, lang, since, asked }).
   Réservé aux comptes MuscleMap (le serveur ne voit pas les séances du mode sans compte).
   Sur iPhone, Web Push n'existe que dans l'app installée sur l'écran d'accueil (iOS 16.4 ou plus). */
import { state, updateSettings } from './store.js';
import { lang } from './i18n.js';
import { isIOS, isStandalone } from './install.js';
import { accountReady, mmCall } from './sync.js';
import { trackEvent } from './stats.js';

const PUSH_KEY = 'musclemap.push';           // { e: adresse de l'abonnement de cet appareil, d: jour du dernier envoi au serveur }
export const prefs = () => state.settings.notif || {};
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const tz = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Paris'; } catch (e) { return 'Europe/Paris'; } };
const lsJson = k => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch (e) { return {}; } };
const lsSet = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };

/* 'account' (pas de compte) | 'ios-install' (iPhone, app pas installée) | 'unsupported' | 'denied' | 'ok' */
export function support() {
  if (!accountReady()) return 'account';
  if (isIOS() && !isStandalone()) return 'ios-install';
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return 'unsupported';
  if (Notification.permission === 'denied') return 'denied';
  return 'ok';
}

/* Heure d'envoi « auto », comme le serveur : 1 h avant l'heure médiane des 10 dernières séances, 18 h sans
   historique (moins de 3 séances), entre 8 h et 20 h 30 ; en minutes depuis minuit */
export function autoMinute() {
  const last = [...state.sessions].sort((a, b) => new Date(b.datetime) - new Date(a.datetime)).slice(0, 10)
    .map(s => { const d = new Date(s.datetime); return d.getHours() * 60 + d.getMinutes(); }).sort((a, b) => a - b);
  if (last.length < 3) return 18 * 60;
  const t = Math.round((last[Math.floor((last.length - 1) / 2)] - 60) / 15) * 15;
  return Math.min(Math.max(t, 8 * 60), 20 * 60 + 30);
}

/* Clé publique VAPID, préparée à l'avance : sur iPhone, l'abonnement doit partir du toucher sans attente réseau */
let keyP = null;
function publicKey() {
  if (!keyP) keyP = (async () => {
    const k = await mmCall('rpc', 'vapid_public_key', {}).catch(() => null);
    if (k) return k;
    const r = await mmCall('fn', 'notify', { action: 'key' });
    if (!r || !r.publicKey) throw new Error('no key');
    return r.publicKey;
  })().catch(e => { keyP = null; throw e; });
  return keyP;
}
const regP = () => navigator.serviceWorker.getRegistration()
  .then(r => r || navigator.serviceWorker.register('sw.js'))
  .then(() => navigator.serviceWorker.ready);
export function warmUp() {
  if (support() !== 'ok') return;
  publicKey().catch(() => {});
  regP().catch(() => {});
}
const toBytes = b64 => {
  const s = b64.replace(/-/g, '+').replace(/_/g, '/');
  return Uint8Array.from(atob(s + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0));
};

async function saveSub(sub) {
  const j = sub.toJSON();
  await mmCall('rpc', 'save_push_sub', { p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth, p_ua: navigator.userAgent });
  lsSet(PUSH_KEY, { e: j.endpoint, d: today() });
}

/* Abonne cet appareil : à appeler directement depuis un toucher (iOS exige le geste pour la demande d'autorisation) */
async function subscribe() {
  const [key, reg] = await Promise.all([publicKey(), regP()]);
  let sub = await reg.pushManager.getSubscription();
  if (sub && sub.options && sub.options.applicationServerKey) {
    const cur = new Uint8Array(sub.options.applicationServerKey), want = toBytes(key);
    if (cur.length !== want.length || cur.some((b, i) => b !== want[i])) { await sub.unsubscribe().catch(() => {}); sub = null; }
  }
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toBytes(key) });
  await saveSub(sub);
  deviceOn = true;
  return sub;
}

/* Active les rappels ; renvoie null si c'est fait, sinon la raison ('denied' | 'dismissed' | 'error') */
export async function enable(time) {
  try {
    // La demande du téléphone d'abord, dans le toucher même : une attente réseau avant elle la ferait refuser par iOS
    if (Notification.permission === 'default') {
      const r = await Notification.requestPermission();
      if (r !== 'granted') return r === 'denied' ? 'denied' : 'dismissed';
    }
    await subscribe();
  }
  catch (e) { console.warn('notify', e); return support() === 'denied' ? 'denied' : 'error'; }
  const p = prefs();
  updateSettings({ notif: { ...p, on: true, time: time || p.time || 'auto', tz: tz(), lang: lang(), since: p.since || new Date().toISOString(), asked: p.asked || today() } });
  trackEvent('rappels', { etat: 'on' });
  return null;
}
export function disable() {
  updateSettings({ notif: { ...prefs(), on: false } });
  trackEvent('rappels', { etat: 'off' });
}
export const setTime = time => updateSettings({ notif: { ...prefs(), time, tz: tz() } });
export const dismissOffer = () => updateSettings({ notif: { ...prefs(), on: !!prefs().on, asked: today() } });

/* Carte d'activation (onglet Carte) : compte connecté, au moins une séance, rappels jamais proposés, appareil compatible */
export const shouldOffer = () => !prefs().on && !prefs().asked && state.sessions.length > 0 && support() === 'ok';

/* Cet appareil reçoit-il les rappels ? (réponse mise en cache ; refreshDevice() la met à jour) */
let deviceOn = null;
export const thisDevice = () => deviceOn;
export async function refreshDevice() {
  const before = deviceOn;
  if (support() !== 'ok' || Notification.permission !== 'granted') deviceOn = false;
  else { try { deviceOn = !!(await (await regP()).pushManager.getSubscription()); } catch (e) { deviceOn = false; } }
  return before !== deviceOn;
}

/* Au démarrage, une fois synchronisé : garder l'abonnement, le fuseau horaire et la langue à jour (une fois par jour au plus) */
export async function syncOnStart() {
  try {
    const p = prefs();
    if (!p.on || support() !== 'ok' || Notification.permission !== 'granted') return;
    if (p.tz !== tz() || p.lang !== lang()) updateSettings({ notif: { ...p, tz: tz(), lang: lang() } });
    if (lsJson(PUSH_KEY).d === today()) return;
    const reg = await regP();
    const sub = (await reg.pushManager.getSubscription()) || (await subscribe().catch(() => null));
    if (sub) await saveSub(sub);
  } catch (e) { console.warn('notify sync', e); }
}

/* Avant la déconnexion : cet appareil ne reçoit plus les rappels du compte (au plus 2,5 s d'attente) */
export async function forgetDevice() {
  const mine = lsJson(PUSH_KEY).e;
  lsSet(PUSH_KEY, null);
  deviceOn = null;
  if (!mine || !accountReady()) return;
  const job = (async () => {
    await mmCall('rest', 'push_subs?endpoint=eq.' + encodeURIComponent(mine), null, 'DELETE').catch(() => {});
    try { const sub = await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription(); if (sub) await sub.unsubscribe(); } catch (e) {}
  })();
  await Promise.race([job, new Promise(r => setTimeout(r, 2500))]);
}

/* Notification de test sur les appareils du compte ; renvoie true si au moins un l'a reçue */
export async function sendTest() {
  const r = await mmCall('fn', 'notify', { action: 'test', lang: lang() });
  return !!(r && r.ok);
}
