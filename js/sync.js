/* MuscleMap — synchro et verrou de connexion.

   • Compte MuscleMap (Supabase) — dès que SB.url et SB.key sont renseignés : connexion Google ou
     Microsoft via Supabase Auth, séances dans la table user_data (voir plus bas). Les appareils encore
     connectés à OneDrive / Google Drive basculent à l'ouverture (une reconnexion, séances reprises).

   Ancien mode (SB vide) : 100 % côté navigateur, sans serveur, les séances sont dans un fichier rangé
   dans l'espace de la personne, que MuscleMap ne voit jamais.

   • OneDrive (Microsoft Graph) — OAuth2 + PKCE. Dossier /Apps/MuscleMap.
     App enregistrée sur https://entra.microsoft.com (« Personal Microsoft accounts
     only », Redirect URI de type SPA = https://flepr.github.io/musclemap/ ; ancien système).
     Microsoft limite à 24 h la durée de connexion des apps « SPA » : au-delà, l'app
     tente une reconnexion silencieuse tant que la session Microsoft est ouverte.

   • Google Drive — dossier caché de l'app (« appDataFolder », autorisation
     drive.appdata : l'app ne voit que son propre fichier, la personne ne le voit
     pas dans son Drive). Client OAuth « Application Web » sur
     https://console.cloud.google.com (origines https://musclem.app et, pendant la transition,
     https://flepr.github.io ; redirections https://musclem.app/ et https://flepr.github.io/musclemap/). Sans serveur, Google ne donne qu'un jeton
     d'une heure, sans renouvellement : l'app se reconnecte en silence (aller-retour
     rapide chez Google) à l'ouverture ou au retour dans l'app ; en cours d'usage,
     la pastille propose « Reconnecter ». Les séances restent sur l'appareil en attendant. */
import { parseData, serialize, mergeInto, saveSilently, onSave, state, updateSettings } from './store.js';

const FILE = 'musclemap-data.json';
const PROV_KEY = 'musclemap.provider';      // fournisseur de la session en cours
const LAST_KEY = 'musclemap.provider.last'; // dernier utilisé (reste après déconnexion)
const LOCAL_KEY = 'musclemap.local';         // « Utiliser sans compte » choisi sur cet appareil

function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function lsSet(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} }
function lsJson(k) { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch (e) { return {}; } }
function ssGet(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }
function ssSet(k, v) { try { v == null ? sessionStorage.removeItem(k) : sessionStorage.setItem(k, v); } catch (e) {} }
const b64url = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const sha256 = s => crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
function randStr(n) { const a = new Uint8Array(n); crypto.getRandomValues(a); return [...a].map(x => ('0' + x.toString(16)).slice(-2)).join(''); }
/* Contenu d'un id_token (JWT) — sert seulement à afficher le compte et à le proposer à la reconnexion */
function jwtClaims(tok) {
  try {
    const p = tok.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(decodeURIComponent([...atob(p)].map(c => '%' + ('0' + c.charCodeAt(0).toString(16)).slice(-2)).join('')));
  } catch (e) { return null; }
}
const authError = msg => Object.assign(new Error(msg), { auth: true });

/* =================== OneDrive =================== */
const MS = {
  clientId: '50051d2a-7bf1-404c-9ffc-62701f17d430',
  authority: 'https://login.microsoftonline.com/consumers',
  scopes: ['Files.ReadWrite.AppFolder', 'offline_access', 'openid', 'profile'],
};
const MS_TOK = 'musclemap.onedrive.v1';
const MS_KNOWN = 'musclemap.onedrive.known';
const GRAPH_CONTENT = 'https://graph.microsoft.com/v1.0/me/drive/special/approot:/' + FILE + ':/content';
const msRedirect = () => location.origin + location.pathname;

const onedrive = {
  id: 'onedrive', name: 'OneDrive', account: 'Microsoft',
  enabled: () => true,
  s: lsJson(MS_TOK),
  save() { try { localStorage.setItem(MS_TOK, JSON.stringify(this.s)); } catch (e) {} },
  connected() { return !!this.s.refresh; },
  known() { return !!lsGet(MS_KNOWN); },
  email() { return this.s.email || ''; },
  async login(silent) {
    const verifier = randStr(48), st = randStr(12);
    ssSet('mm_verifier', verifier); ssSet('mm_state', st); ssSet('mm_pending', 'onedrive');
    const p = new URLSearchParams({
      client_id: MS.clientId, response_type: 'code', redirect_uri: msRedirect(),
      response_mode: 'query', scope: MS.scopes.join(' '),
      code_challenge: b64url(await sha256(verifier)), code_challenge_method: 'S256', state: st,
    });
    if (silent === true) p.set('prompt', 'none');
    location.assign(MS.authority + '/oauth2/v2.0/authorize?' + p.toString());
  },
  /* Retour de Microsoft : ?code=…&state=… (ou ?error=…) */
  isReturn(u) { return u.searchParams.has('code') || (u.searchParams.has('error') && !u.hash.includes('error=')); },
  async handleReturn(u) {
    try { history.replaceState({}, '', msRedirect()); } catch (e) {}
    const err = u.searchParams.get('error');
    if (err) return /^(login_required|interaction_required|consent_required)$/.test(err) ? 'expired' : 'failed';
    if (u.searchParams.get('state') !== ssGet('mm_state')) return 'failed';
    try {
      const body = new URLSearchParams({
        client_id: MS.clientId, grant_type: 'authorization_code', code: u.searchParams.get('code'),
        redirect_uri: msRedirect(), code_verifier: ssGet('mm_verifier') || '', scope: MS.scopes.join(' '),
      });
      const r = await fetch(MS.authority + '/oauth2/v2.0/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body });
      if (!r.ok) throw new Error('token ' + r.status);
      this.apply(await r.json());
      return null;
    } catch (e) { return 'failed'; }
  },
  apply(j) {
    this.s.access = j.access_token;
    this.s.expires = Date.now() + (j.expires_in || 3600) * 1000;
    if (j.refresh_token) this.s.refresh = j.refresh_token;
    const c = j.id_token && jwtClaims(j.id_token);
    if (c && (c.preferred_username || c.email)) this.s.email = c.preferred_username || c.email;
    this.save();
    lsSet(MS_KNOWN, '1');
  },
  /* Jeton valide ; null si la session a expiré ; erreur si Microsoft est injoignable (on garde la session). */
  async token() {
    if (this.s.access && Date.now() < this.s.expires - 60000) return this.s.access;
    if (!this.s.refresh) return null;
    const body = new URLSearchParams({ client_id: MS.clientId, grant_type: 'refresh_token', refresh_token: this.s.refresh, scope: MS.scopes.join(' ') });
    const r = await fetch(MS.authority + '/oauth2/v2.0/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body });
    if (r.ok) { this.apply(await r.json()); return this.s.access; }
    if (r.status === 400 || r.status === 401) { this.s = {}; this.save(); return null; }
    throw new Error('token ' + r.status);
  },
  /* Les jetons Microsoft se renouvellent seuls : une session perdue est vraiment perdue */
  renewable: false,
  async read(tok) {
    const r = await fetch(GRAPH_CONTENT, { headers: { Authorization: 'Bearer ' + tok }, cache: 'no-store' });
    if (r.status === 404) return [];
    if (r.status === 401) { this.s.access = null; this.save(); }
    if (!r.ok) throw new Error('read ' + r.status);
    return [parseData(await r.text())];
  },
  async write(tok) {
    const r = await fetch(GRAPH_CONTENT, { method: 'PUT', headers: { Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' }, body: serialize() });
    if (r.status === 401) { this.s.access = null; this.save(); }
    if (!r.ok) throw new Error('write ' + r.status);
  },
  logout() { this.s = {}; this.save(); lsSet(MS_KNOWN, null); },
};

/* =================== Google Drive =================== */
const GG = {
  /* ID client OAuth (public par nature, ce n'est pas un secret). Vide = bouton Google masqué. */
  clientId: '480407388573-otluvjrocpka2cfe4m63hafms5lfn84v.apps.googleusercontent.com',
  /* Un seul accès demandé (pas openid/email) : Google affiche alors un simple « Continuer »,
     sans case à cocher. L'adresse du compte est lue ensuite via le Drive (about.user). */
  scope: 'https://www.googleapis.com/auth/drive.appdata',
  driveScope: 'https://www.googleapis.com/auth/drive.appdata',
};
const GG_TOK = 'musclemap.google.v1';
const GG_TRY = 'musclemap.google.silentAt';
const DRIVE = 'https://www.googleapis.com/drive/v3/files';
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3/files';
const ggRedirect = () => location.origin + location.pathname.replace(/index\.html$/, '');

const google = {
  id: 'google', name: 'Google Drive', account: 'Google',
  enabled: () => !!GG.clientId,
  s: lsJson(GG_TOK),
  save() { try { localStorage.setItem(GG_TOK, JSON.stringify(this.s)); } catch (e) {} },
  connected() { return !!this.s.ok; },
  known() { return !!this.s.ok; },
  email() { return this.s.email || ''; },
  login(silent) {
    const st = randStr(12);
    ssSet('mm_state', st); ssSet('mm_pending', 'google');
    const p = new URLSearchParams({
      client_id: GG.clientId, redirect_uri: ggRedirect(), response_type: 'token',
      scope: GG.scope, state: st, include_granted_scopes: 'true',
    });
    if (this.s.email) p.set('login_hint', this.s.email);
    if (silent === true) { p.set('prompt', 'none'); lsSet(GG_TRY, String(Date.now())); }
    location.assign('https://accounts.google.com/o/oauth2/v2/auth?' + p.toString());
  },
  /* Retour de Google : #access_token=…&state=… (ou #error=…) */
  isReturn(u) { return /(^#|&)(access_token|error)=/.test(u.hash); },
  async handleReturn(u) {
    const h = new URLSearchParams(u.hash.slice(1));
    try { history.replaceState({}, '', ggRedirect()); } catch (e) {}
    const err = h.get('error');
    if (err) return /^(login_required|interaction_required|consent_required|account_selection_required)$/.test(err) ? 'expired' : err === 'access_denied' ? 'cancelled' : 'failed';
    if (h.get('state') !== ssGet('mm_state')) return 'failed';
    // Sans l'accès au Drive (case décochée si Google en affiche une), rien à synchroniser.
    if (!(h.get('scope') || '').split(/\s+/).includes(GG.driveScope)) return 'scope';
    const access = h.get('access_token');
    // Adresse du compte (affichage + reconnexion) ; sans réseau ou en cas d'échec, on s'en passe.
    let email = '';
    try {
      const r = await fetch('https://www.googleapis.com/drive/v3/about?fields=user(emailAddress)', { headers: { Authorization: 'Bearer ' + access }, cache: 'no-store' });
      if (r.ok) email = ((await r.json()).user || {}).emailAddress || '';
    } catch (e) {}
    if (this.s.email && email && email !== this.s.email) this.s.fileId = null;   // autre compte
    this.s = { ...this.s, ok: true, access, expires: Date.now() + (+h.get('expires_in') || 3600) * 1000, email: email || this.s.email || '' };
    this.save();
    return null;
  },
  /* Jeton valide, ou null s'il faut repasser chez Google (jeton d'une heure, pas de renouvellement) */
  async token() {
    if (this.s.access && Date.now() < this.s.expires - 60000) return this.s.access;
    return null;
  },
  renewable: true,
  /* Reconnexion silencieuse : pas plus d'une tentative toutes les 2 minutes (évite les boucles) */
  maySilent() { return Date.now() - (+lsGet(GG_TRY) || 0) > 120000; },
  async api(url, opt, tok) {
    const r = await fetch(url, { ...opt, cache: 'no-store', headers: { ...(opt && opt.headers), Authorization: 'Bearer ' + tok } });
    if (r.status === 401) { this.s.access = null; this.save(); throw authError('auth'); }
    return r;
  },
  async files(tok) {
    const q = encodeURIComponent(`name='${FILE}' and trashed=false`);
    const r = await this.api(`${DRIVE}?spaces=appDataFolder&q=${q}&orderBy=createdTime&fields=files(id)`, {}, tok);
    if (!r.ok) throw new Error('list ' + r.status);
    return ((await r.json()).files || []).map(f => f.id);
  },
  /* Lit le fichier (et ses éventuels doublons, créés si deux appareils ont démarré en même temps) */
  async read(tok) {
    const ids = await this.files(tok);
    this.s.fileId = ids[0] || null; this.extra = ids.slice(1); this.save();
    const out = [];
    for (const id of ids) {
      const r = await this.api(`${DRIVE}/${id}?alt=media`, {}, tok);
      if (r.status === 404) continue;
      if (!r.ok) throw new Error('read ' + r.status);
      out.push(parseData(await r.text()));
    }
    return out;
  },
  async write(tok) {
    if (this.s.fileId) {
      const r = await this.api(`${UPLOAD}/${this.s.fileId}?uploadType=media`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: serialize() }, tok);
      if (r.status === 404) { this.s.fileId = null; this.save(); }
      else if (!r.ok) throw new Error('write ' + r.status);
    }
    if (!this.s.fileId) {
      const b = 'mm' + randStr(8);
      const body = `--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({ name: FILE, parents: ['appDataFolder'] })}\r\n--${b}\r\nContent-Type: application/json\r\n\r\n${serialize()}\r\n--${b}--`;
      const r = await this.api(`${UPLOAD}?uploadType=multipart&fields=id`, { method: 'POST', headers: { 'Content-Type': 'multipart/related; boundary=' + b }, body }, tok);
      if (!r.ok) throw new Error('create ' + r.status);
      this.s.fileId = (await r.json()).id; this.save();
    }
    // doublons fusionnés ci-dessus : on les supprime
    for (const id of this.extra || []) { try { await this.api(`${DRIVE}/${id}`, { method: 'DELETE' }, tok); } catch (e) {} }
    this.extra = [];
  },
  logout() {
    const tok = this.s.access;
    if (tok) { try { fetch('https://oauth2.googleapis.com/revoke?token=' + encodeURIComponent(tok), { method: 'POST' }).catch(() => {}); } catch (e) {} }
    this.s = {}; this.save(); lsSet(GG_TRY, null);
  },
};

/* =================== Compte MuscleMap (Supabase) ===================
   Connexion Google ou Microsoft gérée par Supabase Auth (PKCE) ; les séances sont rangées
   dans la table user_data (une ligne par compte, même contenu que l'ancien fichier),
   lisible seulement par le compte connecté (règles RLS, supabase/migrations/).
   La session Supabase se renouvelle seule : plus de « Reconnecter » toutes les heures.
   Tant que SB.url est vide, rien ne change : l'app reste en mode OneDrive / Google Drive. */
const SB = {
  url: 'https://bruthjsnwwbhqfowberc.supabase.co',
  key: 'sb_publishable_NCduKQKzBzS_yeaWXY8LBg__APFrYJL',   // clé « publishable », publique par nature : la sécurité repose sur les règles RLS
  open: true,    // false = comptes MuscleMap réservés aux appareils de test (lien ?beta=1, ou 5 touches sur la version dans Réglages)
};
const BETA_KEY = 'musclemap.beta';
/* Lien de test : ?beta=1 active les comptes MuscleMap sur cet appareil, ?beta=0 les retire */
try {
  const q = new URLSearchParams(location.search);
  if (q.has('beta')) {
    lsSet(BETA_KEY, q.get('beta') === '1' ? '1' : null);
    q.delete('beta');
    history.replaceState({}, '', location.pathname + (q.toString() ? '?' + q : '') + location.hash);
  }
} catch (e) {}
export const isBeta = () => !SB.open && lsGet(BETA_KEY) === '1';
export function setBeta(on) { lsSet(BETA_KEY, on ? '1' : null); }
const SB_STORE = 'musclemap.sb';            // session Supabase (gérée par auth-js)
const MM_INFO = 'musclemap.mm.v1';          // { method: google | azure, email } — affichage et reconnexion
const MM_PENDING = 'musclemap.mm.pending';  // aller-retour de connexion en cours : { method, at }
const MIG_KEY = 'musclemap.migrate';        // bascule depuis OneDrive / Google Drive : { from, email, read, at }
const MIG_TRY = 'musclemap.migrate.try';    // aller-retour silencieux chez l'ancien fournisseur, avant la bascule : { from, at }
const mmRedirect = () => location.origin + location.pathname.replace(/index\.html$/, '');

let auth = null;
async function getAuth() {
  if (auth) return auth;
  const { AuthClient } = await import('./vendor/supabase-auth.js');
  auth = new AuthClient({
    url: SB.url + '/auth/v1', headers: { apikey: SB.key }, storageKey: SB_STORE,
    autoRefreshToken: true, persistSession: true, detectSessionInUrl: false, flowType: 'pkce',
  });
  return auth;
}

const mm = {
  id: 'mm', name: 'MuscleMap',
  enabled: () => !!(SB.url && SB.key) && (SB.open || lsGet(BETA_KEY) === '1'),
  info: lsJson(MM_INFO),
  rev: 0,
  saveInfo() { try { localStorage.setItem(MM_INFO, JSON.stringify(this.info)); } catch (e) {} },
  get account() { return this.info.method === 'azure' ? 'Microsoft' : 'Google'; },
  get icon() { return this.info.method === 'azure' ? 'microsoft' : 'google'; },
  get statId() { return 'compte-' + this.icon; },
  connected() { return !!lsGet(SB_STORE); },
  known() { return !!this.info.method; },
  email() { return this.info.email || ''; },
  /* method : google | azure ; opt.email : compte à proposer. Seulement les accès de base (identité, e-mail) :
     Google n'affiche alors aucune case à cocher.
     Google : on demande nous-mêmes un jeton d'identité à Google (retour sur l'adresse de l'app), puis Supabase
     le vérifie (signInWithIdToken). L'écran de Google affiche ainsi MuscleMap (ou flepr.github.io) et non
     l'adresse technique du projet Supabase. Microsoft : connexion classique par Supabase. */
  async login(method, opt) {
    opt = opt || {};
    method = method === 'azure' ? 'azure' : 'google';
    const hint = opt.email || (this.info.method === method ? this.info.email : '');
    if (method === 'google') {
      const nonce = randStr(32), state = randStr(12);
      const hashed = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(nonce)))].map(x => ('0' + x.toString(16)).slice(-2)).join('');
      lsSet(MM_PENDING, JSON.stringify({ method, at: Date.now(), state, nonce }));
      const p = new URLSearchParams({
        client_id: GG.clientId, redirect_uri: mmRedirect(), response_type: 'id_token',
        scope: 'openid email profile', nonce: hashed, state,
      });
      if (hint) p.set('login_hint', hint); else p.set('prompt', 'select_account');
      location.assign('https://accounts.google.com/o/oauth2/v2/auth?' + p.toString());
      return;
    }
    const a = await getAuth();
    const scopes = ['email', 'profile'];
    if (method === 'azure') scopes.unshift('openid');
    const queryParams = {};
    if (hint) queryParams.login_hint = hint;
    lsSet(MM_PENDING, JSON.stringify({ method, at: Date.now() }));
    const { error } = await a.signInWithOAuth({ provider: method, options: { redirectTo: mmRedirect(), scopes: scopes.join(' '), queryParams } });
    if (error) { lsSet(MM_PENDING, null); throw error; }
  },
  /* Retour de Supabase : ?code=… (ou ?error=… / #error=…), ou de Google : #id_token=…,
     seulement si un aller-retour a été lancé d'ici */
  isReturn(u) {
    if (!lsGet(MM_PENDING)) return false;
    return u.searchParams.has('code') || u.searchParams.has('error') || /(^#|&)(error|id_token)=/.test(u.hash);
  },
  async handleReturn(u) {
    let pend = {}; try { pend = JSON.parse(lsGet(MM_PENDING)) || {}; } catch (e) {}
    lsSet(MM_PENDING, null);
    try { history.replaceState({}, '', mmRedirect()); } catch (e) {}
    const h = new URLSearchParams(u.hash.slice(1));
    const err = u.searchParams.get('error') || h.get('error');
    if (err) {
      const d = (u.searchParams.get('error_description') || h.get('error_description') || '').toLowerCase();
      return err === 'access_denied' && !/server|exchange|email/.test(d) ? 'cancelled' : 'failed';
    }
    try {
      const a = await getAuth();
      const idToken = h.get('id_token');
      if (idToken && h.get('state') !== pend.state) return 'failed';
      const { data, error } = idToken
        ? await a.signInWithIdToken({ provider: 'google', token: idToken, nonce: pend.nonce })
        : await a.exchangeCodeForSession(u.searchParams.get('code'));
      if (error || !data || !data.session) throw error || new Error('no session');
      const s = data.session;
      this.info = { method: pend.method || (s.user.app_metadata && s.user.app_metadata.provider) || 'google', email: s.user.email || '' };
      this.saveInfo();
      this.rev = 0;
      return null;
    } catch (e) { return 'failed'; }
  },
  /* Jeton valide (renouvelé par auth-js) ; null si la session n'existe plus ; erreur si Supabase est injoignable. */
  async token() {
    const a = await getAuth();
    // Sans réseau, auth-js réessaie le renouvellement jusqu'à 30 s : au-delà de 4 s, on ouvre l'app (séances gardées ici)
    const late = new Promise((_, no) => setTimeout(() => no(new Error('offline')), 4000));
    const { data, error } = await Promise.race([a.getSession(), late]);
    if (data && data.session) return data.session.access_token;
    // Renouvellement impossible faute de réseau : auth-js garde la session, on réessaiera
    if (lsGet(SB_STORE)) throw error || new Error('offline');
    return null;
  },
  renewable: false,
  async rest(path, opt, tok) {
    const r = await fetch(SB.url + '/rest/v1/' + path, {
      ...opt, cache: 'no-store',
      headers: { apikey: SB.key, Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json', Accept: 'application/json', ...(opt && opt.headers) },
    });
    if (r.status === 401) throw authError('auth');
    return r;
  },
  async read(tok) {
    const r = await this.rest('user_data?select=data,rev', {}, tok);
    if (!r.ok) throw new Error('read ' + r.status);
    const rows = await r.json();
    this.rev = rows.length ? +rows[0].rev || 0 : 0;
    return rows.length ? [parseData(JSON.stringify(rows[0].data))] : [];
  },
  async write(tok) {
    const r = await this.rest('rpc/save_data', { method: 'POST', body: JSON.stringify({ p_data: JSON.parse(serialize()), p_rev: this.rev }) }, tok);
    if (!r.ok) throw new Error('write ' + r.status);
    const rev = await r.json();
    if (rev == null) throw Object.assign(new Error('conflict'), { conflict: true });   // un autre appareil a écrit entre-temps
    this.rev = +rev;
  },
  logout() {
    lsSet(SB_STORE, null);
    if (auth) { try { auth.signOut({ scope: 'local' }).catch(() => {}); } catch (e) {} }
    this.rev = 0;
  },
  /* Supprime le compte et ses séances en ligne (les séances restent sur cet appareil) */
  async deleteAccount() {
    const tok = await this.token();
    if (!tok) throw authError('auth');
    const r = await this.rest('rpc/delete_my_account', { method: 'POST', body: '{}' }, tok);
    if (!r.ok) throw new Error('delete ' + r.status);
    this.logout();
    this.info = {}; this.saveInfo();
  },
};

/* Rappels (v2.19, js/notify.js) : appels au compte MuscleMap avec la session en cours.
   rpc : fonction de la base ; fn : fonction Supabase (« notify ») ; rest : table (DELETE d'un abonnement). */
export const accountReady = () => mm.enabled() && current() === mm && mm.connected();
export async function mmCall(kind, name, body, method) {
  const tok = await mm.token();
  if (!tok) throw authError('auth');
  if (kind === 'fn') {
    const r = await fetch(SB.url + '/functions/v1/' + name, { method: 'POST', cache: 'no-store',
      headers: { apikey: SB.key, Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) });
    if (!r.ok) throw new Error(name + ' ' + r.status);
    return r.json();
  }
  const r = await mm.rest(kind === 'rpc' ? 'rpc/' + name : name, { method: method || 'POST', body: method === 'DELETE' ? undefined : JSON.stringify(body || {}) }, tok);
  if (!r.ok) throw new Error(name + ' ' + r.status);
  const txt = await r.text();
  return txt ? JSON.parse(txt) : null;
}
export const sbInfo = () => ({ url: SB.url, key: SB.key });

/* =================== commun =================== */
const PROVIDERS = { onedrive, google, mm };
const LEGACY = { onedrive, google };
/* Boutons de l'écran de connexion : Google et Microsoft (compte MuscleMap si Supabase est configuré,
   sinon Google Drive et OneDrive). id d'interface : google | microsoft. */
export const loginOptions = () => mm.enabled()
  ? [{ id: 'google', account: 'Google', icon: 'google' }, { id: 'microsoft', account: 'Microsoft', icon: 'microsoft' }]
  : Object.values(LEGACY).filter(p => p.enabled()).map(p => ({ id: p.id === 'onedrive' ? 'microsoft' : 'google', account: p.account, icon: p.id === 'onedrive' ? 'microsoft' : 'google' }));
export const accountsEnabled = () => mm.enabled();
export const deleteAccount = () => mm.deleteAccount().then(() => {
  lsSet(LAST_KEY, null); lsSet(PROV_KEY, null); lsSet(LOCAL_KEY, '1'); keepData(); setStatus('local');
});
// icône et identifiant de statistiques des anciens fournisseurs
onedrive.icon = 'microsoft'; onedrive.statId = 'onedrive';
google.icon = 'google'; google.statId = 'google';

/* Fournisseur courant : celui choisi, sinon OneDrive (comptes d'avant le choix) */
function current() { return PROVIDERS[lsGet(PROV_KEY)] || onedrive; }
export const provider = () => current();
export const connected = () => current().connected();
export const available = () => location.protocol !== 'file:';
/* Mode sans compte : séances sur cet appareil uniquement (aucune synchro) */
export const isLocal = () => !connected() && lsGet(LOCAL_KEY) === '1';
function keepData() { try { navigator.storage && navigator.storage.persist && navigator.storage.persist().catch(() => {}); } catch (e) {} }
export function useLocal() { lsSet(LOCAL_KEY, '1'); keepData(); setStatus('local'); hooks.unlock(); }
/* Dernier fournisseur utilisé, en id d'interface (google | microsoft), pour le mettre en premier sur l'écran de connexion */
const uiId = id => id === 'onedrive' || id === 'microsoft' || id === 'azure' ? 'microsoft' : id === 'mm' ? (mm.info.method === 'azure' ? 'microsoft' : 'google') : id === 'google' ? 'google' : '';
export const lastProvider = () => uiId(lsGet(LAST_KEY) || lsGet(PROV_KEY) || (onedrive.known() ? 'onedrive' : ''));
/* Bascule en cours depuis OneDrive / Google Drive (écran « reconnecte-toi une fois ») */
export const migrating = () => mm.enabled() && !!lsJson(MIG_KEY).from;

/* Compte utilisé avant le déménagement (ancienne adresse) : google | microsoft | '' */
export const previousAccount = () => { const m = lsJson(MIG_KEY); return m.from ? uiId(m.from) : lastProvider(); };
/* La page vient-elle d'un aller-retour de connexion lancé d'ici ? */
export const loginPending = () => !!lsGet(MM_PENDING);
/* Bouton à mettre en premier sur l'écran de connexion (lien venu de l'ancienne adresse) */
export function setLastProvider(id) { if (id === 'google' || id === 'microsoft') lsSet(LAST_KEY, id); }

/* =================== Récupération des séances de l'ancien système (v2.18, musclem.app) ===================
   Jusqu'à la v2.17, les séances étaient rangées dans le Google Drive ou le OneDrive de chaque personne.
   Sur la nouvelle adresse, aucun appareil ne garde trace de l'ancienne connexion : à la première connexion
   d'un compte vide, on relit une fois l'ancien fichier, par un aller-retour silencieux chez Google ou
   Microsoft (accès déjà accordé autrefois : aucun écran). S'il faut une action (session fermée…), la carte
   « Récupère tes séances » le propose. Fait une fois par compte : réglage synchronisé settings.legacy. */
const LEGACY_END = Date.parse('2027-06-01');
const LEG_PENDING = 'mm_legacy';             // sessionStorage : aller-retour en cours { p, state, verifier, silent }
const LEG_TRIED = 'mm_legacy_tried';         // sessionStorage : une seule tentative silencieuse par visite
const LEG_ASK = 'musclemap.legacy.ask';      // l'aller-retour silencieux a besoin d'une action : carte de récupération
export const legacyResult = { n: 0 };
export const legacyAsk = () => lsGet(LEG_ASK) === '1' && !state.settings.legacy && mm.connected();
const legacyDue = () => mm.enabled() && current() === mm && !state.settings.legacy && !lsGet(LEG_ASK) && Date.now() < LEGACY_END;
export function legacySkip() { lsSet(LEG_ASK, null); updateSettings({ legacy: 'skipped' }); }
export async function legacyHop(silent) {
  const st = randStr(12), email = mm.info.email || '';
  if (mm.info.method === 'azure') {
    const verifier = randStr(48);
    ssSet(LEG_PENDING, JSON.stringify({ p: 'onedrive', state: st, verifier, silent: !!silent }));
    const p = new URLSearchParams({
      client_id: MS.clientId, response_type: 'code', redirect_uri: mmRedirect(), response_mode: 'query',
      scope: 'Files.ReadWrite.AppFolder openid profile', code_challenge: b64url(await sha256(verifier)), code_challenge_method: 'S256', state: st,
    });
    if (email) p.set('login_hint', email);
    if (silent) p.set('prompt', 'none');
    location.assign(MS.authority + '/oauth2/v2.0/authorize?' + p.toString());
    return;
  }
  ssSet(LEG_PENDING, JSON.stringify({ p: 'google', state: st, silent: !!silent }));
  const p = new URLSearchParams({ client_id: GG.clientId, redirect_uri: mmRedirect(), response_type: 'token', scope: GG.driveScope, state: st, include_granted_scopes: 'true' });
  if (email) p.set('login_hint', email);
  if (silent) p.set('prompt', 'none');
  location.assign('https://accounts.google.com/o/oauth2/v2/auth?' + p.toString());
}
async function legacyRead(pend, u) {
  if (pend.p === 'onedrive') {
    const body = new URLSearchParams({
      client_id: MS.clientId, grant_type: 'authorization_code', code: u.searchParams.get('code'),
      redirect_uri: mmRedirect(), code_verifier: pend.verifier || '', scope: 'Files.ReadWrite.AppFolder openid profile',
    });
    const r = await fetch(MS.authority + '/oauth2/v2.0/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body });
    if (!r.ok) throw new Error('token ' + r.status);
    const tok = (await r.json()).access_token;
    const f = await fetch(GRAPH_CONTENT, { headers: { Authorization: 'Bearer ' + tok }, cache: 'no-store' });
    if (f.status === 404) return [];
    if (!f.ok) throw new Error('read ' + f.status);
    return [parseData(await f.text())];
  }
  const tok = new URLSearchParams(u.hash.slice(1)).get('access_token');
  const H = { headers: { Authorization: 'Bearer ' + tok }, cache: 'no-store' };
  const q = encodeURIComponent(`name='${FILE}' and trashed=false`);
  const l = await fetch(`${DRIVE}?spaces=appDataFolder&q=${q}&fields=files(id)`, H);
  if (!l.ok) throw new Error('list ' + l.status);
  const out = [];
  for (const { id } of (await l.json()).files || []) {
    const f = await fetch(`${DRIVE}/${id}?alt=media`, H);
    if (f.ok) out.push(parseData(await f.text()));
  }
  return out;
}
/* Retour de l'aller-retour de récupération : true s'il a été traité (l'adresse est alors nettoyée) */
async function legacyReturn() {
  let pend = null; try { pend = JSON.parse(ssGet(LEG_PENDING)); } catch (e) {}
  if (!pend) return false;
  const u = new URL(location.href), h = new URLSearchParams(u.hash.slice(1)), q = u.searchParams;
  const google = pend.p === 'google';
  if (google ? !/(^#|&)(access_token|error)=/.test(u.hash) : !(q.has('code') || q.has('error'))) return false;
  ssSet(LEG_PENDING, null);
  try { history.replaceState({}, '', mmRedirect()); } catch (e) {}
  const err = google ? h.get('error') : q.get('error');
  let done = false;
  if (err) {
    // Accès jamais accordé (consent_required ; chez Microsoft parfois interaction_required + AADSTS65001) :
    // cette personne n'utilisait pas l'ancien système, rien à proposer
    const desc = (google ? h.get('error_description') : q.get('error_description')) || '';
    done = pend.silent && (err === 'consent_required' || /AADSTS65001/.test(desc));
  } else if ((google ? h.get('state') : q.get('state')) === pend.state) {
    try {
      const files = await legacyRead(pend, u);
      files.forEach(r => { legacyResult.n += r.sessions.length; mergeInto(r); });
      saveSilently();
      done = true;
    } catch (e) {}
  }
  if (done) { lsSet(LEG_ASK, null); updateSettings({ legacy: 'done' }); }
  else lsSet(LEG_ASK, '1');
  return true;
}

let syncTimer = null, syncBusy = false, syncAgain = false, conflicts = 0;
let hooks = { gate() {}, unlock() {}, status() {}, data() {}, idle: () => true };
export let lastStatus = { state: 'local', at: null };
function setStatus(st) { lastStatus = { state: st, at: st === 'ok' ? new Date() : lastStatus.at }; hooks.status(lastStatus); }

/* id : google | microsoft (boutons), ou l'id d'un fournisseur (reconnexion) */
export function login(id, silent) {
  if (!available()) return;
  if (mm.enabled()) {
    const method = uiId(id) === 'microsoft' ? 'azure' : 'google';
    lsSet(LAST_KEY, uiId(id) || 'google');
    // Bascule : avec le même fournisseur qu'avant, on propose directement le même compte
    const mig = lsJson(MIG_KEY);
    const same = !!mig.from && (mig.from === 'onedrive') === (method === 'azure');
    mm.login(method, { email: same ? mig.email : '' }).catch(() => hooks.gate('failed'));
    return;
  }
  const p = uiId(id) === 'microsoft' ? onedrive : uiId(id) === 'google' ? google : current();
  if (!p.enabled()) return;
  lsSet(PROV_KEY, p.id); lsSet(LAST_KEY, p.id);
  p.login(silent);
}
/* Google : nouvel aller-retour chez Google. Silencieux au retour dans l'app ;
   sur demande (pastille « Reconnecter »), sans prompt=none : Google repasse sans écran
   si sa session est ouverte, sinon demande le mot de passe. */
export function reconnect(silent) { login(current().id, silent === true); }

/* Regroupe les demandes rapprochées en une seule synchro */
export function requestSync(delay) {
  if (!connected()) return;
  clearTimeout(syncTimer);
  syncTimer = setTimeout(syncNow, delay || 0);
}
/* Récupère les données distantes, fusionne, renvoie le résultat. Une seule synchro à la fois. */
export async function syncNow() {
  if (!connected()) return;
  if (syncBusy) { syncAgain = true; return; }
  syncBusy = true;
  clearTimeout(syncTimer);
  const p = current();
  try {
    setStatus('syncing');
    const tok = await p.token();
    if (!tok) {
      if (p.renewable) { setStatus('reauth'); return; }
      setStatus('local'); hooks.gate('expired'); return;
    }
    const remotes = await p.read(tok);
    remotes.forEach(r => mergeInto(r));
    saveSilently();
    hooks.data();
    await p.write(tok);
    conflicts = 0;
    setStatus('ok');
  } catch (e) {
    if (e.auth) { setStatus('reauth'); return; }
    // Compte MuscleMap : un autre appareil a écrit entre la lecture et l'écriture → on relit et on refusionne
    if (e.conflict && ++conflicts <= 5) { syncAgain = true; }
    else {
      setStatus(navigator.onLine === false ? 'offline' : 'error');
      requestSync(60000);
      return;
    }
  } finally {
    syncBusy = false;
  }
  if (syncAgain) { syncAgain = false; requestSync(300); }
}

/* Retour dans l'app : Google a besoin d'un nouveau jeton ? on repasse chez Google si rien n'est en cours */
async function onResume() {
  const p = current();
  if (p.renewable && connected() && navigator.onLine !== false && !(await p.token()) && p.maySilent() && hooks.idle()) { reconnect(true); return; }
  requestSync(300);
}

export function logout() {
  clearTimeout(syncTimer);
  lsSet(LAST_KEY, uiId(current().id));
  current().logout();
  lsSet(PROV_KEY, null);
  setStatus('local');
  hooks.gate('loggedOut');
}

/* Bascule vers le compte MuscleMap d'un appareil encore connecté à OneDrive / Google Drive :
   dernière lecture de l'ancien fichier (jeton encore valide, ou obtenu juste avant par un aller-retour
   silencieux), puis on oublie l'ancienne connexion (sans révoquer l'accès). */
async function startMigration(old) {
  let read = false;
  if (old.connected() && navigator.onLine !== false) {
    try {
      const tok = await old.token();
      if (tok) { (await old.read(tok)).forEach(r => mergeInto(r)); saveSilently(); read = true; }
    } catch (e) {}
  }
  lsSet(MIG_KEY, JSON.stringify({ from: old.id, email: old.email(), read, at: Date.now() }));
  lsSet(LAST_KEY, uiId(old.id));
  old.s = {}; old.save();
  if (old === onedrive) lsSet(MS_KNOWN, null);
  if (old === google) lsSet(GG_TRY, null);
  lsSet(PROV_KEY, null);
}

/* Démarrage : retour de connexion, session valide ? sinon écran de connexion.
   Renvoie true si l'app peut s'ouvrir. */
export async function initSync(h, opt) {
  hooks = { ...hooks, ...h };
  opt = opt || {};
  onSave(() => { if (connected()) requestSync(1200); });

  if (!available()) { setStatus('local'); return true; }

  if (opt.legacy !== false) await legacyReturn();
  const u = new URL(location.href);
  const back = mm.enabled() && mm.isReturn(u) ? mm : google.isReturn(u) ? google : onedrive.isReturn(u) ? onedrive : null;
  const returning = !!back;
  let err = '';
  if (back) {
    ssSet('mm_pending', null);
    err = (await back.handleReturn(u)) || '';
    if (back !== mm || !err) { lsSet(PROV_KEY, back.id); if (back !== mm) lsSet(LAST_KEY, back.id); }
    if (!err && back.connected()) lsSet(LOCAL_KEY, null);   // compte connecté : fin du mode sans compte
    if (back === mm && !err) lsSet(MIG_KEY, null);          // bascule terminée
  }

  // Comptes MuscleMap en place : un appareil encore connecté à OneDrive / Google Drive bascule
  // (une seule reconnexion ; ses séances, déjà sur l'appareil, sont recopiées dans le compte)
  if (mm.enabled() && current() !== mm) {
    const old = LEGACY[lsGet(PROV_KEY)] || (onedrive.known() ? onedrive : null);
    if (old && (old.connected() || old.known())) {
      // Jeton de l'ancien fournisseur expiré : un aller-retour silencieux (sans écran si la session Google /
      // Microsoft est ouverte, comme à chaque ouverture jusqu'ici) pour relire l'ancien fichier une dernière fois.
      // Une seule tentative ; en cas d'échec, on bascule quand même (les séances de l'appareil sont recopiées).
      let tok = null;
      try { tok = await old.token(); } catch (e) {}
      const tried = lsJson(MIG_TRY);
      if (!tok && navigator.onLine !== false && !(tried.from === old.id && Date.now() - tried.at < 600000)) {
        lsSet(MIG_TRY, JSON.stringify({ from: old.id, at: Date.now() }));
        lsSet(PROV_KEY, old.id);
        old.login(true);
        return false;
      }
      lsSet(MIG_TRY, null);
      if (back && back !== mm) err = '';      // retour de l'aller-retour silencieux : pas de message d'erreur
      await startMigration(old);
    }
    if (migrating()) { hooks.gate(err || 'migrate'); return false; }
  }

  const p = current();
  let status = 'none';
  if (p.connected()) {
    try { status = (await p.token()) ? 'ok' : 'none'; }
    catch (e) { status = 'offline'; }
    // Google sans jeton (hors ligne, reconnexion silencieuse refusée ou trop récente) :
    // on ouvre quand même, séances gardées ici, la pastille propose « Reconnecter ».
    if (status === 'none' && p.renewable && (navigator.onLine === false || !p.maySilent() || returning)) status = 'later';
  }
  if (status === 'none') {
    if (!returning && p !== mm && p.known() && navigator.onLine !== false) { login(p.id, true); return false; }
    // Sans compte : l'app s'ouvre directement (sauf échec d'une tentative de connexion, montré sur l'écran d'accueil)
    if (lsGet(LOCAL_KEY) === '1' && !err) { keepData(); setStatus('local'); hooks.unlock(); return true; }
    hooks.gate(err || (p === mm && p.known() ? 'expired' : ''));
    return false;
  }

  // Première connexion d'un compte vide sur la nouvelle adresse : on va relire l'ancien Google Drive / OneDrive
  if (p === mm && status === 'ok' && opt.legacy !== false && legacyDue() && !ssGet(LEG_TRIED)) {
    await syncNow();
    if (lastStatus.state === 'ok' && legacyDue()) {
      if (!state.sessions.length && !state.tombstones.length) { ssSet(LEG_TRIED, '1'); await legacyHop(true); return false; }
      updateSettings({ legacy: 'done' });   // compte déjà rempli : rien à récupérer
    }
  }
  window.addEventListener('focus', () => requestSync(300));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) onResume(); });
  window.addEventListener('online', () => requestSync(0));
  hooks.unlock();
  await syncNow();
  return true;
}
