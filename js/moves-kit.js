/* MuscleMap — exercices animés : postures et matériel communs aux fichiers moves-data*.js. Voir moves.js pour le dessin. */
import { rod, disc, pad, barbell, dumbbell } from './moves.js';
export const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1], R = d => d * Math.PI / 180, LR = ['r', 'l'], PM = [1, -1];
export const plus = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const up = lean => [Math.sin(R(lean)), Math.cos(R(lean)), 0], fwd = lean => [Math.cos(R(lean)), -Math.sin(R(lean)), 0];
export const mid = S => [(S.side.r.H[0] + S.side.l.H[0]) / 2, (S.side.r.H[1] + S.side.l.H[1]) / 2, 0];
export const fore = q => { const v = plus(q.H, q.E, -1), n = Math.hypot(...v); return v.map(c => c / n); };
export const poly = (pts, r, c = 'frame', k = 0) => pts.slice(1).flatMap((p, i) => rod(pts[i], p, r, c, Math.max(2, Math.round(Math.hypot(...plus(p, pts[i], -1)) / 12)), k));
/* point du tronc : u le long du dos depuis le bassin, f vers l'avant */
export const onBody = (P, u, f, z = 0) => { const T = P.tilt ?? P.lean, w = plus(P.hip, up(T), Math.min(17, u)), q = u > 17 ? plus(w, up(P.lean), u - 17) : w, g = fwd(u > 17 ? P.lean : T); return [q[0] + g[0] * f, q[1] + g[1] * f, z]; };
/* ---------- postures communes ---------- */
export const FEET = { foot: [0, 8, 13], knee: [1, 0, .25], toe: [1, -.12, .22] }, STAND = { hip: [-1, 92.5], lean: 2, head: 0, ...FEET };
export const LIE = { hip: [6, 54], tilt: -88, lean: -90, head: -88, foot: [42, 8, 24], knee: [.2, 1, .35], toe: [1, -.12, .3] };
export const INC = { hip: [6, 54], tilt: -58, lean: -60, head: -50, foot: [48, 8, 22], knee: [.3, 1, .3], toe: [1, -.12, .3] };
export const SIT = { hip: [0, 56], lean: -6, head: 0, foot: [42, 8, 16], knee: [.2, 1, .2], toe: [1, -.12, .2] };
/* ---------- matériel commun ---------- */
export const flat = (x0 = -73, x1 = 18, y = 41, k = -14) => [...pad([(x0 + x1) / 2, y, 0], X, Y, Z, (x1 - x0) / 2, 4, 14, 3, 'pad', k), ...[x0 + 18, x1 - 10].flatMap(x => [...rod([x, y - 4, 0], [x, 3, 0], 2.8, 'frame', 2, k), ...rod([x, 3, -20], [x, 3, 20], 2.8, 'frame', 3, -10)])];
/* banc : assise + dossier incliné (lean négatif = penché en arrière) */
export const chair = (hip, lean, h = 30, k = -14, seat = true) => { const c = plus(plus(hip, up(lean), 32), fwd(lean), -15); return [...(seat ? pad([hip[0] + 4, hip[1] - 13, 0], X, Y, Z, 18, 4, 16, 3, 'pad', k + 2) : []), ...pad(c, up(lean), fwd(lean), Z, h, 4, 14, 3, 'pad', k), ...poly([[hip[0] + 2, hip[1] - 17, 0], [hip[0] + 2, 3, 0]], 2.8, 'frame', k), ...poly([[hip[0] + 24, 3, 0], [c[0] - 6, 3, 0], [c[0] - 4, c[1] - 4, 0]], 2.8, 'frame', k), ...rod([hip[0] + 2, 3, -18], [hip[0] + 2, 3, 18], 2.8, 'frame', 3, k), ...rod([c[0] - 6, 3, -20], [c[0] - 6, 3, 20], 2.8, 'frame', 3, k)]; };
/* colonne de poids ; lift : 0..1 */
export const stack = (x, z, lift, top = 205, ax = 'z', k = 0) => { const p = (s, y) => ax === 'z' ? [x, y, z + s * 12] : [x + s * 12, y, z]; return [...PM.flatMap(s => poly([p(s, 3), p(s, top)], 2.5, 'frame', k)), ...rod(p(-1, top), p(1, top), 2.5, 'frame', 2, k), ...rod(p(-2, 3), p(2, 3), 2.8, 'frame', 3, k), ...[...Array(6)].flatMap((_, i) => pad([x, i < 3 ? 12 + i * 8 : 40 + lift * 42 + (i - 3) * 8 - 4, z], X, Y, Z, ax === 'z' ? 6 : 9, 3.6, ax === 'z' ? 9 : 6, 1, 'plate', k))]; };
export const cable = (a, b, k = 0) => rod(a, b, .5, 'cable', 8, k), pulley = (o, ax = Z) => disc(o, ax, 6, 3, 'frame2');
export const dbs = (S, ax, k = 1) => LR.flatMap(s => dumbbell(S.side[s].H, typeof ax === 'function' ? ax(S.side[s]) : ax, k));
export const bar = (S, half, r, k) => barbell(mid(S), half, r, k);
/* pompes, planche : corps droit entre chevilles et épaules */
export const line = (P, y, ankle = [-125, 17]) => { const a = Math.asin((y - ankle[1]) / 134), c = Math.cos(a), s = Math.sin(a); P.hip = [ankle[0] + 86 * c, ankle[1] + 86 * s]; P.lean = P.tilt = 90 - a * 180 / Math.PI; P.foot = [ankle[0], ankle[1], 8]; P.knee = [s, -c, 0]; P.toe = [.3, -1, 0]; };
