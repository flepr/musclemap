// MuscleMap — fonction « notify » : notifications Web Push (relances sans séance, alertes « à travailler »).
// Même mécanique que Λεξούλα.
//
// Deux façons de l'appeler :
//  * pg_cron (public.kick_notify, toutes les 10 minutes, en-tête x-cron-secret) : calcule et envoie ce qui est dû
//    (règles dans plan.js, textes dans texts.js) ;
//  * l'app, avec la session de la personne : { action: "key" } rend la clé publique VAPID (créée au premier appel),
//    { action: "test" } envoie une notification de test sur ses appareils.
// Aucune clé à gérer : la paire VAPID est créée une seule fois et gardée dans la base (private.secrets).
// Abonnement refusé par le service du navigateur (404, 410) : supprimé ; autres échecs : compteur `fails`.

import { createClient, SupabaseClient } from "npm:@supabase/supabase-js@2.45.4";
import { generateVapid, sendPush } from "./webpush.js";
import { planUser, readSettings } from "./plan.js";
import { BODY } from "./texts.js";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

type Vapid = { publicKey: string; privateJwk: string };
type Sub = { endpoint: string; user_id: string; p256dh: string; auth: string; fails: number };
type Log = { user_id: string; kind: string; ref: string; sent_at: string; result: string | null };

let vapidCache: Vapid | null = null;
async function getVapid(db: SupabaseClient): Promise<Vapid> {
  if (vapidCache) return vapidCache;
  const { data, error } = await db.rpc("notify_vapid");
  if (error) throw new Error(JSON.stringify(error));
  if (data?.publicKey && data?.privateJwk) return (vapidCache = data as Vapid);
  const fresh = await generateVapid();
  const { data: kept, error: e2 } = await db.rpc("notify_set_vapid", { p_public: fresh.publicKey, p_private: fresh.privateJwk });
  if (e2) throw new Error(JSON.stringify(e2));
  return (vapidCache = kept as Vapid);
}

async function inChunks<T>(ids: string[], q: (chunk: string[]) => PromiseLike<{ data: unknown; error: unknown }>) {
  const out: T[] = [];
  for (let i = 0; i < ids.length; i += 100) {
    const { data, error } = await q(ids.slice(i, i + 100));
    if (error) throw new Error(JSON.stringify(error));
    out.push(...((data as T[] | null) ?? []));
  }
  return out;
}

// envoie à tous les appareils d'une personne ; renvoie un résumé court pour le journal
async function deliver(db: SupabaseClient, vapid: Vapid, subs: Sub[], payload: Record<string, unknown>, opts: { ttl: number; urgency?: string }) {
  let ok = 0, ko = 0, gone = 0;
  const errs: string[] = [];
  for (const s of subs) {
    try {
      const r = await sendPush(s, payload, vapid, { ttl: opts.ttl, urgency: opts.urgency ?? "normal" });
      if (r.ok) { ok++; await db.from("push_subs").update({ last_ok_at: new Date().toISOString(), fails: 0 }).eq("endpoint", s.endpoint); }
      else if (r.gone) { gone++; await db.from("push_subs").delete().eq("endpoint", s.endpoint); }
      else { ko++; errs.push(`${r.status} ${r.text}`.slice(0, 120)); await db.from("push_subs").update({ fails: (s.fails || 0) + 1 }).eq("endpoint", s.endpoint); }
    } catch (e) {
      ko++; errs.push(String(e).slice(0, 120));
    }
  }
  return { ok, ko, gone, summary: `ok=${ok} ko=${ko} gone=${gone}${errs.length ? " " + errs.join(" | ") : ""}`.slice(0, 500) };
}

// ───────────────────────────── passage planifié
async function run(db: SupabaseClient) {
  const now = new Date();
  const vapid = await getVapid(db); // crée la paire de clés au tout premier passage
  const { data: subs, error } = await db.from("push_subs").select("endpoint, user_id, p256dh, auth, fails");
  if (error) throw new Error(JSON.stringify(error));
  if (!subs?.length) return { users: 0, sent: 0 };
  const byUser = new Map<string, Sub[]>();
  for (const s of subs as Sub[]) byUser.set(s.user_id, [...(byUser.get(s.user_id) ?? []), s]);

  const rows = await inChunks<{ user_id: string; data: { sessions?: unknown[]; settings?: Record<string, unknown> } }>([...byUser.keys()],
    (c) => db.from("user_data").select("user_id, data").in("user_id", c));
  const users = rows.filter((r) => readSettings(r.data?.settings).notif.on);
  if (!users.length) return { users: 0, sent: 0 };
  const logs = await inChunks<Log>(users.map((u) => u.user_id),
    (c) => db.from("notif_log").select("user_id, kind, ref, sent_at, result").in("user_id", c).gte("sent_at", new Date(now.getTime() - 60 * 86400_000).toISOString()));

  let sent = 0;
  for (const u of users) {
    let n;
    try { n = planUser({ id: u.user_id, data: u.data, logs: logs.filter((l) => l.user_id === u.user_id) }, now); }
    catch (e) { console.error("plan", u.user_id, e); continue; }
    if (!n) continue;
    // réserver la journée d'abord : deux passages simultanés ne peuvent pas envoyer deux fois
    const { data: took, error: e } = await db.from("notif_log")
      .upsert({ user_id: u.user_id, kind: "day", ref: n.ref }, { onConflict: "user_id,kind,ref", ignoreDuplicates: true }).select("ref");
    if (e) { console.error("log", e); continue; }
    if (!took?.length) continue;
    if (n.kind === "alert") {
      await db.from("notif_log").upsert([
        { user_id: u.user_id, kind: "alert", ref: n.alertRef, result: "sent" },
        ...n.alsoAlert.map((ref: string) => ({ user_id: u.user_id, kind: "alert", ref, result: "skipped" })),
      ], { onConflict: "user_id,kind,ref", ignoreDuplicates: true });
    }
    const r = await deliver(db, vapid, byUser.get(u.user_id)!, { title: n.title, body: n.body, url: n.url, tag: n.tag }, { ttl: n.ttl });
    await db.from("notif_log").update({ result: `${n.pool}#${n.pick} ${r.summary}`.slice(0, 500) }).match({ user_id: u.user_id, kind: "day", ref: n.ref });
    if (r.ok) sent++;
  }
  return { users: users.length, sent };
}

// ───────────────────────────── appels de l'app (session de la personne)
async function userCall(db: SupabaseClient, req: Request) {
  const jwt = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  const { data: u } = await db.auth.getUser(jwt);
  if (!u?.user) return json({ error: "not signed in" }, 401);
  const body = await req.json().catch(() => ({}));
  const vapid = await getVapid(db);
  if (body.action === "key") return json({ publicKey: vapid.publicKey });
  if (body.action === "test") {
    const { data: subs } = await db.from("push_subs").select("endpoint, user_id, p256dh, auth, fails").eq("user_id", u.user.id);
    if (!subs?.length) return json({ subs: 0, ok: 0 });
    const ref = String(Math.floor(Date.now() / 15_000));
    const { data: took } = await db.from("notif_log").upsert({ user_id: u.user.id, kind: "test", ref }, { onConflict: "user_id,kind,ref", ignoreDuplicates: true }).select("ref");
    if (!took?.length) return json({ error: "too soon" }, 429);
    const lang = body.lang === "fr" ? "fr" : "en";
    const r = await deliver(db, vapid, subs as Sub[], { title: BODY[lang].testTitle, body: BODY[lang].test, url: "./", tag: "musclemap-test" }, { ttl: 600, urgency: "high" });
    await db.from("notif_log").update({ result: r.summary }).match({ user_id: u.user.id, kind: "test", ref });
    return json({ subs: subs.length, ok: r.ok, ko: r.ko, gone: r.gone });
  }
  return json({ error: "unknown action" }, 400);
}

const json = (x: unknown, status = 200) => new Response(JSON.stringify(x), { status, headers: { ...CORS, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const db = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });
  try {
    const secret = req.headers.get("x-cron-secret");
    if (secret != null) {
      const { data: ok } = await db.rpc("notify_secret_ok", { p_secret: secret });
      if (!ok) return new Response("forbidden", { status: 403 });
      return json(await run(db));
    }
    return await userCall(db, req);
  } catch (e) {
    console.error("notify", e);
    return json({ error: String(e).slice(0, 300) }, 500);
  }
});
