/* MuscleMap — exercices animés : mannequin articulé, squelette 3D paramétrique, projeté en 2D. Unités : cm. x = devant, y = haut, z = côté droit du mannequin.
   Une posture = bassin, inclinaison du tronc, mains, pieds ; coudes et genoux sont calculés (longueurs d'os constantes). */
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => add(a, b, -1);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = a => Math.sqrt(dot(a, a)), mul = (a, k) => a.map(v => v * k);
const norm = a => { const l = len(a) || 1; return mul(a, 1 / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const lerp = (a, b, t) => Array.isArray(a) ? a.map((v, i) => lerp(v, b[i], t)) : a + (b - a) * t;
const rad = d => d * Math.PI / 180;
const B = { m: { sh: 20, hip: 9.5, waist: .98, chest: 1.08, limb: 1.12, pel: 1 }, f: { sh: 14.6, hip: 10.8, waist: .7, chest: .78, limb: .8, pel: 1.08 } };
const L = { torso: 50, ua: 30, fa: 31, th: 44, sh: 42 };

function ik(A, T, l1, l2, pole) {
  let d = sub(T, A), D = len(d); const max = (l1 + l2) * .999;
  if (D > max) { T = add(A, mul(d, max / D)); d = sub(T, A); D = max; }
  const n = norm(d), a = (l1 * l1 - l2 * l2 + D * D) / (2 * D), h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  let p = sub(pole, mul(n, dot(pole, n))); p = norm(p);
  return { J: add(add(A, n, a), p, h), T, p };
}
/* posture → articulations */
export function solve(P, sex = 'm') {
  const b = B[sex], S = {}; S.b = b;
  const fr = deg => { const r = rad(deg); return { u: [Math.sin(r), Math.cos(r), 0], f: [Math.cos(r), -Math.sin(r), 0], s: [0, 0, 1] }; };
  const tp = F => { const a = rad(P.tip || 0), c = Math.cos(a), n = Math.sin(a); return a ? { f: F.f, u: add(mul(F.u, c), F.s, n), s: add(mul(F.s, c), F.u, -n) } : F; }; // tip : buste penché sur le côté, + vers la droite
  const pf = S.pf = fr(P.tilt ?? P.lean), tw = (F, d) => { const c = Math.cos(rad(d)), n = Math.sin(rad(d)); return d ? { u: F.u, f: add(mul(F.f, c), F.s, n), s: add(mul(F.s, c), F.f, -n) } : F; },
    cf = S.cf = tp(tw(fr(P.lean), P.twist || 0)), hf = S.hf = tp(tw(fr(P.head ?? P.lean * .6), P.turn ?? P.twist ?? 0)); // twist : rotation du buste, + vers la droite
  S.pel = [P.hip[0], P.hip[1], P.hip[2] || 0]; S.waist = add(S.pel, pf.u, 17);
  S.at = (o, F, x, y, z) => add(add(add(o, F.f, x), F.u, y), F.s, z);
  S.neck = add(S.waist, cf.u, 37); S.headC = add(add(S.neck, hf.u, 13), hf.f, 2);
  S.side = {};
  for (const [k, sg] of [['r', 1], ['l', -1]]) {
    const o = P[k] || {}, g = n => o[n] || P[n], mz = v => [v[0], v[1], v[2] * sg];
    const shr = P.shrug || 0;
    const A = S.at(S.waist, cf, P.prot || 0, 31 + shr, b.sh * sg);
    const UA = o.hand ? null : g('ua'), DR = o.hand ? null : g('dir'); let hand = DR || UA ? null : mz(g('hand')); if (UA) { const q = mz(norm(UA)), e = mz(g('elbow')), n = norm(sub(e, mul(q, dot(e, q)))), a = rad(o.bend ?? P.bend); hand = add(add(add(A, q, L.ua), q, L.fa * Math.cos(a)), n, -L.fa * Math.sin(a)); } else if (DR) { const q = mz(norm(DR)); hand = add(A, q, (o.reach || P.reach || .97) * (L.ua + L.fa)); }
    const arm = ik(A, hand, L.ua, L.fa, mz(g('elbow')));
    const Hp = S.at(S.pel, pf, 0, 0, b.hip * sg), ft = mz(g('foot')), leg = ik(Hp, ft, L.th, L.sh, mz(g('knee')));
    const toe = norm(mz(g('toe') || [1, -.12, .22]));
    // poignet : wrist en degrés, vers palm (vecteur) ; G = centre du poing
    const wr = g('wrist'); let G = null; if (wr != null) { const f = norm(sub(arm.T, arm.J)), pm = mz(g('palm') || [0, 1, 0]), n = norm(sub(pm, mul(f, dot(pm, f)))); G = add(add(arm.T, f, 8.5 * Math.cos(rad(wr))), n, 8.5 * Math.sin(rad(wr))); }
    S.side[k] = { sg, G, roll: g('roll') || 0, A, E: arm.J, H: arm.T, ep: arm.p, Hp, K: leg.J, F: leg.T, kp: leg.p, toe };
  }
  return S;
}
/* mélange de deux postures */
export function mix(a, b, t) {
  const o = {}; for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const x = a[k] ?? b[k], y = b[k] ?? a[k];
    if (k === 'l' || k === 'r') o[k] = mix(x, y, t);
    else if (k === 'dir' || k === 'ua') { const p = norm(x), q = norm(y), w = Math.acos(Math.max(-1, Math.min(1, dot(p, q)))); o[k] = w < 1e-3 ? p : add(mul(p, Math.sin((1 - t) * w) / Math.sin(w)), mul(q, Math.sin(t * w) / Math.sin(w))); }
    else o[k] = typeof x === 'boolean' ? x : lerp(x, y, t);
  } return o;
}
/* volumes : chaque partie = enveloppe de quelques sphères [centre, rayon] ; muscles = petites enveloppes posées dessus, avec une normale */
function parts(S, sex, bun) {
  const { b, pel, waist, pf, cf, hf, at } = S, w = b.waist, c = b.chest, m = b.limb, out = [], P = (id, sp, mus = [], o = {}) => out.push({ id, sp, mus, ...o });
  const M = (id, sp, n, k = 0) => ({ id, sp, n, k });
  const X = (o, F, x, y, z, r) => [at(o, F, x, y, z), r];
  const two = f => [1, -1].flatMap(f), bk = add([0, 0, 0], cf.f, -1), pbk = add([0, 0, 0], pf.f, -1);
  P('pelvis', two(s => [X(pel, pf, -1.5, 1, 7.5 * b.pel * s, 9.4 * b.pel), X(pel, pf, 0, 13, 6 * w * s, 8.6 * w)]), [
    ...two(s => [M('fess_grand', [X(pel, pf, -7, 1, 6.5 * s, 6.6), X(pel, pf, -5, -5, 7 * s, 5.5)], norm(add(pbk, [0, 0, s], .35))), M('fess_moy', [X(pel, pf, -2, 7, 10 * s, 5)], norm(add(pbk, [0, 0, s], 1.6)))]),
    ...two(s => [M('abdos', [X(pel, pf, 8, 3, 2.6 * s, 2.6), X(pel, pf, 8, 14, 3 * s, 3)], pf.f)]),
    ...two(s => [M('lombaires', [X(pel, pf, -8, 9, 2.8 * s, 2.4), X(pel, pf, -8, 16, 3 * s, 2.7)], pbk)])]);
  P('chest', two(s => [X(waist, cf, 0, 0, 5.6 * w * s, 8.6 * w), X(waist, cf, 0, 17, 9.6 * c * s, 10.6 * c), X(waist, cf, -.5, 27, 9.5 * c * s, 9 * c), X(waist, cf, -1, 30, 13.5 * c * s, 5.6 * c)]), [
    ...two(s => { const pf2 = norm(add(cf.f, mul(cf.s, s), .15)), side = norm(add(bk, mul(cf.s, s), .8)); return [
      M('pec_bas', [X(waist, cf, 8.5, 15.5, 4.4 * s, 2.6), X(waist, cf, 7, 18.5, 11.5 * c * s, 2.6)], pf2),
      M('pec_mil', [X(waist, cf, 9, 20, 4.2 * s, 2.8), X(waist, cf, 7, 22.5, 12.8 * c * s, 3)], pf2, .1),
      M('pec_haut', [X(waist, cf, 8.5, 25.5, 4.6 * s, 2.8), X(waist, cf, 6.5, 27, 12.6 * c * s, 2.8)], norm(add(pf2, cf.u, .3)), .2),
      M('abdos', [X(waist, cf, 8.5, 0, 3 * s, 3), X(waist, cf, 9.5, 10, 3.2 * s, 3)], cf.f),
      M('obliques', [X(waist, cf, 4, -1, 9 * w * s, 4), X(waist, cf, 4, 9, 11.5 * c * s, 3.8)], norm(add(cf.f, mul(cf.s, s), 1.8))),
      M('dorsal', [X(waist, cf, -5, 16, 15.5 * c * s, 4.6), X(waist, cf, -8, 12, 7 * s, 4.4), X(waist, cf, -8, -3, 3.4 * s, 2.4)], side),
      M('grand_rond', [X(waist, cf, -7, 21, 14.6 * c * s, 2.7), X(waist, cf, -9, 20, 9 * s, 2.3)], side, .5),
      M('coiffe', [X(waist, cf, -7.5, 26.5, 13.4 * c * s, 3), X(waist, cf, -9, 24.5, 8 * s, 2.4)], side, .6),
      M('trap_bas', [X(waist, cf, -9.5, 20, 3 * s, 2.6), X(waist, cf, -9.5, 8, 1.4 * s, 1.4)], bk, 1),
      M('trap_mil', [X(waist, cf, -9, 27, 3.2 * s, 3), X(waist, cf, -8.5, 29, 10.5 * c * s, 2.4), X(waist, cf, -9.5, 23, 3 * s, 2)], bk, 1.1),
      M('lombaires', [X(waist, cf, -8.4, -1, 2.8 * s, 2.6), X(waist, cf, -9, 6, 2.4 * s, 2)], bk, 1)]; })]);
  P('neck', [X(waist, cf, -2, 30, 9 * c, 4.6), X(waist, cf, -2, 30, -9 * c, 4.6), X(waist, cf, -.5, 38, 0, 5.4 * m), [add(S.neck, hf.u, 5), 5.2 * m]], two(s => [M('trap_haut', [X(waist, cf, -5, 31, 9.5 * c * s, 3.2), X(waist, cf, -4, 38, 2.6 * s, 3)], norm(add(add(bk, cf.u, .8), mul(cf.s, s), .3)))]));
  P('head', [[add(S.headC, hf.u, 1.5), 9.3], [add(add(S.headC, hf.u, -6), hf.f, 2.4), 6.2], [add(add(S.headC, hf.u, -1), hf.f, 2.2), 8]], [], { head: true });
  if (sex === 'f') P('hair', [[add(add(S.headC, hf.u, 2.6), hf.f, -2.6), 10.2], ...(bun ? [[add(add(S.headC, hf.u, 1), hf.f, -10), 6]] : [[add(add(S.headC, hf.u, -9), hf.f, -7), 7.4], [add(add(S.headC, hf.u, -19), hf.f, -7.5), 5.4]])], [], { hair: true });
  for (const k of ['r', 'l']) {
    const q = S.side[k], s = q.sg, ax = norm(sub(q.E, q.A)), bi = mul(q.ep, -1), al = (A, a, d, D, n, r, e = 0) => [add(add(add(A, a, d), n, D), [0, 0, s], e), r];
    const fx = norm(sub(q.H, q.E)), tx = norm(sub(q.K, q.Hp)), cx = norm(sub(q.F, q.K)), kb = mul(q.kp, -1);
        // repères du bras : avant de l'épaule, côté, côté du coude (triceps) et côté biceps
    const pp = (v, a) => norm(sub(v, mul(a, dot(v, a)))), front = pp(add(cf.f, cf.u, .01), ax), lat = pp(add(mul(cf.s, s), cf.u), ax), aside = mul(cross(q.ep, ax), s);
    const on = (A, a, d, n, D, n2, D2, r) => [add(add(add(A, a, d), n, D), n2, D2), r];
    P('uarm' + k, [[q.A, 7 * m], al(q.A, ax, 11, 0, bi, 6.3 * m), [q.E, 4.4 * m]], [
      M('bic_long', [on(q.A, ax, 10, bi, 3, aside, 1.8, 3 * m), on(q.A, ax, 21, bi, 2.4, aside, 1.4, 2.7 * m)], norm(add(bi, aside, .5))), M('bic_court', [on(q.A, ax, 10, bi, 3, aside, -1.8, 3 * m), on(q.A, ax, 21, bi, 2.4, aside, -1.4, 2.7 * m)], norm(add(bi, aside, -.5))),
      M('brachial', [on(q.A, ax, 21, aside, 3.4, bi, .4, 1.8 * m), on(q.A, ax, 27, aside, 2.8, bi, .8, 1.6 * m)], aside, .3),
      M('tri_long', [on(q.A, ax, 9, q.ep, 3, aside, -2.4, 3.2 * m), on(q.A, ax, 20, q.ep, 2.2, aside, -1.6, 2.6 * m)], norm(add(q.ep, aside, -.7))), M('tri_lat', [on(q.A, ax, 10, q.ep, 2.8, aside, 2.6, 3 * m), on(q.A, ax, 19, q.ep, 2.4, aside, 1.8, 2.6 * m)], norm(add(q.ep, aside, .7))),
      M('tri_med', [on(q.A, ax, 22, q.ep, 2.6, aside, 0, 2 * m), on(q.A, ax, 26, q.ep, 2, aside, 0, 1.8 * m)], q.ep, .3),
      M('delt_post', [on(q.A, ax, -1, front, -4, lat, 1.6, 4 * m), on(q.A, ax, 9, front, -1.6, lat, 2.4, 2 * m)], norm(add(front, lat, -.5).map(v => -v)), 1), M('delt_ant', [on(q.A, ax, -1, front, 4, lat, 1.6, 4 * m), on(q.A, ax, 9, front, 1.6, lat, 2.4, 2 * m)], norm(add(front, lat, .5)), 1),
      M('delt_lat', [on(q.A, ax, -2, lat, 4, front, 0, 3.6 * m), on(q.A, ax, 5, lat, 4, front, 0, 3.4 * m), on(q.A, ax, 12, lat, 3, front, 0, 1.6 * m)], lat, 1.1)], { limb: k });
    // roll : avant-bras tourné (180 = paume vers le bas)
    const ro = rad(q.roll), fb = add(mul(bi, Math.cos(ro)), aside, Math.sin(ro)), fa = add(mul(aside, Math.cos(ro)), bi, -Math.sin(ro)), fe = mul(fb, -1);
    P('farm' + k, [[q.E, 4.3 * m], al(q.E, fx, 7, 0, bi, 4.7 * m), al(q.E, fx, 23, 0, bi, 2.9 * m)], [M('brachiorad', [on(q.E, fx, 1, fb, 1.6, fa, 2, 2.2 * m), on(q.E, fx, 14, fb, 1, fa, 1.4, 1.7 * m)], norm(add(fb, fa))), M('flech', [on(q.E, fx, 5, fb, 1.4, fa, -1.8, 2.8 * m), on(q.E, fx, 16, fb, .8, fa, -.8, 2 * m)], norm(add(fb, fa, -.6))), M('ext', [on(q.E, fx, 5, fe, 2, fa, .6, 2.6 * m), on(q.E, fx, 16, fe, 1, fa, .4, 1.8 * m)], fe)], { limb: k });
    P('hand' + k, q.G ? [[q.G, 3.9 * m], [q.H, 3 * m]] : [[q.H, 3.9 * m], al(q.E, fx, 25, 0, bi, 3 * m)], [], { limb: k, hand: true });
    const tside = mul(cross(tx, q.kp), s), cside = mul(cross(cx, q.kp), s);
    P('thigh' + k, [[q.Hp, 9.6 * b.pel], al(q.Hp, tx, 14, 0, q.kp, 9.2 * b.pel), [q.K, 5.9 * m]], [
      M('fess_grand', [X(pel, pf, -6, 0, 10 * s, 6.4), on(q.Hp, tx, 7, kb, 6, tside, 2.6, 5)], norm(add(add(pbk, kb), tside, .9)), .4), M('fess_moy', [X(pel, pf, 0, 6, 12 * s, 4.4), X(pel, pf, -3, 2, 13 * s, 2.6)], norm(add(tside, pf.u, .2)), .5),
      M('quad_ext', [on(q.Hp, tx, 12, q.kp, 3.4, tside, 4.6, 4.2), on(q.Hp, tx, 34, q.kp, 2, tside, 3, 3)], norm(add(q.kp, tside))), M('quad_int', [on(q.Hp, tx, 22, q.kp, 3, tside, -3.6, 3.2), on(q.Hp, tx, 37, q.kp, 2.4, tside, -2.6, 2.8)], norm(add(q.kp, tside, -.9))),
      M('quad_droit', [on(q.Hp, tx, 7, q.kp, 5.4, tside, 0, 3.2), on(q.Hp, tx, 22, q.kp, 4.6, tside, 0, 3.4), on(q.Hp, tx, 34, q.kp, 3.4, tside, 0, 1.8)], q.kp, .2),
      M('ischio_bf', [on(q.Hp, tx, 12, kb, 4.4, tside, 2.8, 3.6), on(q.Hp, tx, 36, kb, 2.6, tside, 2.4, 2.4)], norm(add(kb, tside, .5))), M('ischio_st', [on(q.Hp, tx, 12, kb, 4.4, tside, -2.8, 3.6), on(q.Hp, tx, 36, kb, 2.6, tside, -2.4, 2.4)], norm(add(kb, tside, -.5))),
      M('adduc', [on(q.Hp, tx, 7, tside, -5.4, q.kp, 1, 4.2), on(q.Hp, tx, 22, tside, -4, q.kp, .6, 2.8)], mul(tside, -1))], { limb: k });
    P('shank' + k, [[q.K, 5.5 * m], al(q.K, cx, 11, 1.6, kb, 5.9 * m), al(q.K, cx, 38, 0, kb, 3.5 * m)], [M('soleaire', [on(q.K, cx, 16, kb, 1.6, cside, 0, 4.6 * m), on(q.K, cx, 29, kb, 1, cside, 0, 2.6 * m)], kb), ...[1, -1].map(e => M('gastro', [on(q.K, cx, 6, kb, 3.2, cside, 2 * e, 2.9 * m), on(q.K, cx, 16, kb, 3, cside, 2.2 * e, 2.6 * m)], norm(add(kb, cside, .5 * e)), .2))], { limb: k });
    const hl = add(q.F, q.toe, -4), dn = norm(sub(cross(cross(q.toe, cx), q.toe), [0, 0, 0]));
    P('foot' + k, [[add(q.F, dn, 1.5), 4.2], [add(hl, dn, 4), 3.4], [add(add(q.F, q.toe, 11), dn, 5), 2.6], [add(add(q.F, q.toe, 16.5), dn, 5.4), 2]], [], { limb: k, foot: true });
  }
  return out;
}
/* ---------- projection et dessin ---------- */
export function camera(yaw, pitch) {
  const y = rad(yaw), p = rad(pitch), V0 = [Math.sin(y), 0, Math.cos(y)], R = [Math.cos(y), 0, -Math.sin(y)];
  const V = add(mul(V0, Math.cos(p)), [0, Math.sin(p), 0]), U = add([0, Math.cos(p), 0], V0, -Math.sin(p));
  return { V, p: a => [dot(a, R), -dot(a, U), dot(a, V)] };
}
const circle = n => [...Array(n)].map((_, i) => [Math.cos(i * 2 * Math.PI / n), Math.sin(i * 2 * Math.PI / n)]), COS = circle(20), COS_S = circle(10);
function hull(cs) {
  const pts = []; for (const [x, y, r] of cs) for (const [c, s] of r < 1 ? [[0, 0]] : r < 11 ? COS_S : COS) pts.push([x + c * r, y + s * r]);
  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), lo = [], up = [];
  for (const p of pts) { while (lo.length > 1 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
  for (const p of pts.reverse()) { while (up.length > 1 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}
export const THEMES = {
  dark: { bg: '#0e0f11', gap: '#0e0f11', body: [98, 105, 115], mus: [122, 130, 141], on: [69, 255, 148], head: [112, 119, 129], hair: [70, 75, 84], shoe: [150, 156, 165], steel: '#c3c8cf', frame: '#4a515b', frame2: '#5d656f', pad: '#33383f', padL: '#6d7580', plate: '#363b43', plateL: '#8b929d', floor: 'rgba(255,255,255,.055)', cable: '#c9ccd1', move: '#e8a33a', thumb: 'rgb(170,177,187)' },
  light: { bg: '#f3f1ed', gap: '#ffffff', body: [178, 184, 192], mus: [196, 201, 208], on: [10, 82, 41], head: [166, 172, 181], hair: [120, 126, 135], shoe: [128, 134, 143], steel: '#6d747e', frame: '#c3beb5', frame2: '#aaa59b', pad: '#8b8f96', padL: '#5d636b', plate: '#4a4f57', plateL: '#2b2f35', floor: 'rgba(23,25,28,.07)', cable: '#3c4148', move: '#b06f0a', thumb: 'rgb(120,127,137)' },
};
const css = (c, k = 1) => `rgb(${c.map(v => Math.round(Math.max(0, Math.min(255, v * k)))).join(',')})`;
const near = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

/* matériel : liste de primitives { t: 'rod'|'disc'|'box'|'cable', ... } ; les barres sont découpées pour bien passer devant / derrière */
export const rod = (a, b, r, c = 'steel', n = 10, k = 0) => [...Array(n)].map((_, i) => ({ t: 'rod', a: lerp(a, b, i / n), b: lerp(a, b, (i + 1) / n), r, c, k, i, n }));
export const disc = (o, ax, r, w, c = 'plate', k = 0) => [{ t: 'disc', o, ax: norm(ax), r, w, c, k }];
/* coussin : boîte arrondie = enveloppe de sphères aux 8 coins */
export const pad = (o, ux, uy, uz, a, b, c, r = 2.5, col = 'pad', k = 0) => [{ t: 'pad', o, sp: [1, -1].flatMap(i => [1, -1].flatMap(j => [1, -1].map(l => [add(add(add(o, ux, i * (a - r)), uy, j * (b - r)), uz, l * (c - r)), r]))), c: col, k }];
export const barbell = (o, half = 100, R = 22.5, k = 0) => { const e = Math.min(22, half * .28); return [...rod(add(o, [0, 0, -half]), add(o, [0, 0, half]), 1.4, 'steel', 20, k), ...[1, -1].flatMap(s => [...disc(add(o, [0, 0, s * (half - e)]), [0, 0, 1], R, 4.5, 'plate', k), ...disc(add(o, [0, 0, s * (half - e + 5)]), [0, 0, 1], R * .72, 3.5, 'plate', k)])]; };
export const dumbbell = (o, ax, k = 2) => { const a = norm(ax); return [...rod(add(o, a, -9), add(o, a, 9), 1.5, 'steel', 1, k), ...disc(add(o, a, 10), a, 7, 6, 'plate', k), ...disc(add(o, a, -10), a, 7, 6, 'plate', k)]; };

/* flèche courbe : montre un geste discret (bascule du bassin) ; a : opacité */
export const arrow = (pts, a) => a > .02 ? [{ t: 'arrow', pts, a, nofit: true }] : [];

/* posture à l'instant t : deux postures (a, b), ou plusieurs temps (keys : [[t, posture], …]) */
function poseAt(ex, t) {
  if (!ex.keys) return mix(ex.a, ex.b, t);
  const K = ex.keys; let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++;
  const f = Math.max(0, Math.min(1, (t - K[i][0]) / (K[i + 1][0] - K[i][0]))); return mix(K[i][1], K[i + 1][1], f);
}
/* rot : tout le mannequin est tourné d'un bloc (couché sur le côté, penché). x puis z en degrés, puis décalage to */
function turner(r) {
  const cx = Math.cos(rad(r.x || 0)), sx = Math.sin(rad(r.x || 0)), cz = Math.cos(rad(r.z || 0)), sz = Math.sin(rad(r.z || 0));
  const n = p => { const y = p[1] * cx - p[2] * sx, z = p[1] * sx + p[2] * cx; return [p[0] * cz - y * sz, p[0] * sz + y * cz, z]; };
  return { n, p: q => add(n(q), r.to || [0, 0, 0]) };
}
export function build(ex, t, sex) {
  const P = poseAt(ex, t); if (ex.fix) ex.fix(P, t);
  const S = solve(P, sex), ps = parts(S, sex, (ex.on || []).some(m => m.startsWith('trap'))); // cheveux relevés quand les trapèzes travaillent
  if (ex.rot) {
    const T = turner(ex.rot); for (const p of ps) { p.sp = p.sp.map(([c, r]) => [T.p(c), r]); for (const m of p.mus) { m.sp = m.sp.map(([c, r]) => [T.p(c), r]); m.n = T.n(m.n); } }
    for (const k of ['r', 'l']) for (const j of ['A', 'E', 'H', 'Hp', 'K', 'F']) S.side[k][j] = T.p(S.side[k][j]);
    S.pel = T.p(S.pel); S.waist = T.p(S.waist); S.neck = T.p(S.neck);
  }
  return { P, S, parts: ps, gear: ex.gear ? ex.gear(S, t, P) : [] };
}
/* instants à cadrer : ceux du cycle, ou début, milieu et fin */
const times = ex => ex.cycle ? [...new Set(ex.cycle.flatMap(c => [c[1], (c[1] + c[2]) / 2, c[2]]))] : ex.keys ? ex.keys.map(k => k[0]) : [0, .5, 1];
export function bounds(ex, cam, sex) {
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; const inc = (p, r) => { const q = cam.p(p); x0 = Math.min(x0, q[0] - r); x1 = Math.max(x1, q[0] + r); y0 = Math.min(y0, q[1] - r); y1 = Math.max(y1, q[1] + r); };
  for (const t of times(ex)) { const { parts: ps, gear } = build(ex, t, sex); for (const p of ps) if (!ex.only || ex.only.includes(p.id)) for (const [c, r] of p.sp) inc(c, r); for (const g of gear) { if (g.nofit) continue; if (g.sp) g.sp.forEach(([c, r]) => inc(c, r)); else if (g.o) inc(g.o, g.r); else { inc(g.a, g.r); inc(g.b, g.r); } } }
  if (ex.floor !== false) { const f = ex.floorAt || [0, 0, 0], [rx, rz] = ex.floorR || [62, 46]; for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8; inc([f[0] + rx * Math.cos(a), 0, rz * Math.sin(a)], 0); } }
  return { x0, x1, y0, y1 };
}
export function draw(ctx, W, H, ex, t, { theme = 'dark', sex = 'm', yaw = ex.yaw, pitch = ex.pitch ?? 10, fit = null, ghost = false, clear = true, on: onColor = null } = {}) {
  const C = onColor ? { ...THEMES[theme], on: onColor } : THEMES[theme], cam = camera(yaw, pitch), bb = fit || bounds(ex, cam, sex), pd = 14;
  const k = Math.min((W - 2 * pd) / (bb.x1 - bb.x0), (H - 2 * pd) / (bb.y1 - bb.y0)), ox = W / 2 - k * (bb.x0 + bb.x1) / 2, oy = H / 2 - k * (bb.y0 + bb.y1) / 2;
  const pr = a => { const q = cam.p(a); return [ox + q[0] * k, oy + q[1] * k, q[2]]; };
  const poly = h => { ctx.beginPath(); h.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); };
  if (clear) { ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H); }
  const { S, parts: ps, gear } = build(ex, t, sex), on = new Set(ex.on);
  // sol
  if (!ghost && ex.floor !== false) { const f = ex.floorAt || [0, 0, 0], [rx, rz] = ex.floorR || [62, 46]; ctx.beginPath(); for (let i = 0; i <= 40; i++) { const a = i * Math.PI / 20, p = pr([f[0] + rx * Math.cos(a), 0, (f[2] || 0) + rz * Math.sin(a)]); i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); } ctx.fillStyle = C.floor; ctx.fill(); }
  const items = [];
  for (const p of ps) { const cs = p.sp.map(([c, r]) => { const q = pr(c); return [q[0], q[1], r * k, q[2]]; }); items.push({ z: cs.reduce((s, c) => s + c[3], 0) / cs.length + (p.head ? 2 : 0) + (p.hand ? 3 : 0) + (p.id.startsWith('uarm') || p.id.startsWith('farm') ? 1 : 0), p, cs }); }
  const arrows = gear.filter(g => g.t === 'arrow');
  for (const g of gear) { if (g.t === 'arrow') continue; if (g.t === 'pad') { const cs = g.sp.map(([c, r]) => { const q = pr(c); return [q[0], q[1], r * k, q[2]]; }); items.push({ z: pr(g.o)[2] + g.k, g, cs }); } else items.push({ z: (g.o ? pr(g.o)[2] : (pr(g.a)[2] + pr(g.b)[2]) / 2) + g.k, g }); }
  items.sort((a, b) => a.z - b.z);
  const zs = items.filter(i => i.p).map(i => i.z), zm = Math.min(...zs), zM = Math.max(...zs);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  for (const it of items) {
    if (it.p) {
      const p = it.p, h = hull(it.cs), far = p.limb ? .74 + .26 * Math.min(1, Math.max(0, (it.z - zm) / Math.max(18, zM - zm))) : .95;
      const base = p.head ? C.head : p.hair ? C.hair : p.foot ? C.shoe : C.body, y0 = Math.min(...h.map(q => q[1])), y1 = Math.max(...h.map(q => q[1]));
      const sh = (c, a = 1.12, b = .8) => { const g = ctx.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, css(c, a * far)); g.addColorStop(1, css(c, b * far)); return g; };
      poly(h); ctx.lineWidth = 2.2 * Math.max(.8, k); ctx.strokeStyle = C.gap; ctx.stroke(); ctx.fillStyle = sh(base); ctx.fill();
      if (p.mus.length) { ctx.save(); poly(h); ctx.clip();
        // muscles au repos : à peine dessinés ; muscles principaux : plus larges, par-dessus
        const fc = m => dot(norm(m.n), cam.V); for (const m of [...p.mus].sort((a, b) => on.has(a.id) - on.has(b.id) || a.k - b.k || fc(a) - fc(b))) { const face = fc(m); if (face < -.42) continue; const o = on.has(m.id), al = Math.min(1, (face + .42) / .22);
          poly(hull(m.sp.map(([c, r]) => { const q = pr(c); return [q[0], q[1], r * k * (o ? 1.28 : 1)]; })));
          if (o) { ctx.globalAlpha = al; ctx.lineWidth = 1.2 * Math.max(.8, k); ctx.strokeStyle = C.gap; ctx.stroke(); ctx.fillStyle = sh(C.on, 1.02, .86); ctx.fill(); }
          else { ctx.globalAlpha = al * .5; ctx.fillStyle = css(C.mus, far); ctx.fill(); }
          ctx.globalAlpha = 1; }
        ctx.restore(); }
    } else {
      const g = it.g;
      if (g.t === 'pad') { const h = hull(it.cs); poly(h); ctx.lineWidth = 2.4 * k * .5; ctx.strokeStyle = C[g.c + 'L'] || C.gap; ctx.stroke(); ctx.fillStyle = C[g.c]; ctx.fill(); }
      else if (g.t === 'rod') { const a = pr(g.a), b = pr(g.b); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); if (g.c !== 'cable' && g.r > 1.1) { ctx.lineCap = g.n > 1 ? 'butt' : 'round'; ctx.lineWidth = 2 * g.r * k + 1.6; ctx.strokeStyle = C.gap; ctx.stroke(); } ctx.lineCap = 'round'; ctx.lineWidth = Math.max(1, 2 * g.r * k); ctx.strokeStyle = C[g.c] || g.c; ctx.stroke(); }
      else { // disque : deux cercles projetés reliés
        if (ex.see && it.z > zM) ctx.globalAlpha = .22;
        const ga = ctx.globalAlpha;
        let e1 = cross(g.ax, [0, 1, 0]); if (len(e1) < .1) e1 = cross(g.ax, [1, 0, 0]); e1 = norm(e1); const e2 = cross(g.ax, e1);
        const ring = (d, r) => [...Array(28)].map((_, i) => { const a = i * Math.PI / 14; return pr(add(add(add(g.o, g.ax, d), e1, r * Math.cos(a)), e2, r * Math.sin(a))); });
        const f = dot(g.ax, cam.V) >= 0 ? 1 : -1, all = hull([...ring(-g.w / 2, g.r), ...ring(g.w / 2, g.r)].map(p => [p[0], p[1], .01]));
        poly(all); ctx.lineWidth = 2; ctx.strokeStyle = C.gap; ctx.stroke(); ctx.fillStyle = C[g.c]; ctx.fill(); const fr = ring(f * g.w / 2, g.r); poly(fr); ctx.lineWidth = 1.2; ctx.strokeStyle = C.plateL; ctx.stroke();
        if (g.r > 9) { poly(ring(f * g.w / 2, g.r * .62)); ctx.globalAlpha = .5 * ga; ctx.stroke(); ctx.globalAlpha = ga; poly(ring(f * g.w / 2, 2.6)); ctx.fillStyle = C.plateL; ctx.fill(); }
        ctx.globalAlpha = 1; }
    }
  }
  // muscles principaux du tronc vus en transparence quand une cuisse passe devant (relevé de jambes)
  if (ex.xray) for (const it of items) if (it.p && (it.p.id === 'chest' || it.p.id === 'pelvis')) { ctx.save(); poly(hull(it.cs)); ctx.clip(); ctx.globalAlpha = .55; ctx.fillStyle = css(C.on);
    ctx.beginPath(); for (const m of it.p.mus) if (on.has(m.id) && dot(norm(m.n), cam.V) > -.42) { hull(m.sp.map(([c, r]) => { const q = pr(c); return [q[0], q[1], r * k * 1.1]; })).forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); } ctx.fill(); ctx.restore(); }
  for (const g of arrows) {
    const q = g.pts.map(pr), e = q[q.length - 1], d = q[q.length - 2], n = Math.hypot(e[0] - d[0], e[1] - d[1]) || 1, u = [(e[0] - d[0]) / n, (e[1] - d[1]) / n], z = 7.5 * k;
    ctx.globalAlpha = g.a; ctx.strokeStyle = ctx.fillStyle = C.move; ctx.lineWidth = 2.6 * k; ctx.lineCap = 'round';
    ctx.beginPath(); q.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.stroke();
    poly([[e[0] + u[0] * z, e[1] + u[1] * z], [e[0] - u[1] * z * .62, e[1] + u[0] * z * .62], [e[0] + u[1] * z * .62, e[1] - u[0] * z * .62]]); ctx.fill(); ctx.globalAlpha = 1;
  }
  return { pr, S, k };
}
