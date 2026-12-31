/* MuscleMap — exercices animés, lot 1 : les plus courants. Voir moves.js pour le dessin.
   Un exercice = deux postures (a : départ, b : arrivée) + matériel (gear) + angle de vue (yaw, pitch) + rythme
   (tempo : aller, tenue, retour, tenue, en secondes) + deux consignes (fr, en). Repère : x devant, y haut, z côté droit ; cm.
   fix(P, t) : ajuste la posture intermédiaire (pieds posés, rails, mouvements circulaires). */
import { rod, disc, pad, arrow, barbell, dumbbell } from './moves.js';
const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1], R = d => d * Math.PI / 180, LR = ['r', 'l'], PM = [1, -1];
const plus = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const up = lean => [Math.sin(R(lean)), Math.cos(R(lean)), 0], fwd = lean => [Math.cos(R(lean)), -Math.sin(R(lean)), 0];
const mid = S => [(S.side.r.H[0] + S.side.l.H[0]) / 2, (S.side.r.H[1] + S.side.l.H[1]) / 2, 0];
const fore = q => { const v = plus(q.H, q.E, -1), n = Math.hypot(...v); return v.map(c => c / n); };
const poly = (pts, r, c = 'frame', k = 0) => pts.slice(1).flatMap((p, i) => rod(pts[i], p, r, c, Math.max(2, Math.round(Math.hypot(...plus(p, pts[i], -1)) / 12)), k));
/* point du tronc : u le long du dos depuis le bassin, f vers l'avant */
const onBody = (P, u, f, z = 0) => { const T = P.tilt ?? P.lean, w = plus(P.hip, up(T), Math.min(17, u)), q = u > 17 ? plus(w, up(P.lean), u - 17) : w, g = fwd(u > 17 ? P.lean : T); return [q[0] + g[0] * f, q[1] + g[1] * f, z]; };
/* ---------- postures communes ---------- */
const FEET = { foot: [0, 8, 13], knee: [1, 0, .25], toe: [1, -.12, .22] }, STAND = { hip: [-1, 92.5], lean: 2, head: 0, ...FEET };
const LIE = { hip: [6, 54], tilt: -88, lean: -90, head: -88, foot: [42, 8, 24], knee: [.2, 1, .35], toe: [1, -.12, .3] };
const INC = { hip: [6, 54], tilt: -58, lean: -60, head: -50, foot: [48, 8, 22], knee: [.3, 1, .3], toe: [1, -.12, .3] };
const SIT = { hip: [0, 56], lean: -6, head: 0, foot: [42, 8, 16], knee: [.2, 1, .2], toe: [1, -.12, .2] };
/* ---------- matériel commun ---------- */
const flat = (x0 = -73, x1 = 18, y = 41, k = -14) => [...pad([(x0 + x1) / 2, y, 0], X, Y, Z, (x1 - x0) / 2, 4, 14, 3, 'pad', k), ...[x0 + 18, x1 - 10].flatMap(x => [...rod([x, y - 4, 0], [x, 3, 0], 2.8, 'frame', 2, k), ...rod([x, 3, -20], [x, 3, 20], 2.8, 'frame', 3, -10)])];
/* banc : assise + dossier incliné (lean négatif = penché en arrière) */
const chair = (hip, lean, h = 30, k = -14, seat = true) => { const c = plus(plus(hip, up(lean), 32), fwd(lean), -15); return [...(seat ? pad([hip[0] + 4, hip[1] - 13, 0], X, Y, Z, 18, 4, 16, 3, 'pad', k + 2) : []), ...pad(c, up(lean), fwd(lean), Z, h, 4, 14, 3, 'pad', k), ...poly([[hip[0] + 2, hip[1] - 17, 0], [hip[0] + 2, 3, 0]], 2.8, 'frame', k), ...poly([[hip[0] + 24, 3, 0], [c[0] - 6, 3, 0], [c[0] - 4, c[1] - 4, 0]], 2.8, 'frame', k), ...rod([hip[0] + 2, 3, -18], [hip[0] + 2, 3, 18], 2.8, 'frame', 3, k), ...rod([c[0] - 6, 3, -20], [c[0] - 6, 3, 20], 2.8, 'frame', 3, k)]; };
/* colonne de poids ; lift : 0..1 */
const stack = (x, z, lift, top = 205, ax = 'z', k = 0) => { const p = (s, y) => ax === 'z' ? [x, y, z + s * 12] : [x + s * 12, y, z]; return [...PM.flatMap(s => poly([p(s, 3), p(s, top)], 2.5, 'frame', k)), ...rod(p(-1, top), p(1, top), 2.5, 'frame', 2, k), ...rod(p(-2, 3), p(2, 3), 2.8, 'frame', 3, k), ...[...Array(6)].flatMap((_, i) => pad([x, i < 3 ? 12 + i * 8 : 40 + lift * 42 + (i - 3) * 8 - 4, z], X, Y, Z, ax === 'z' ? 6 : 9, 3.6, ax === 'z' ? 9 : 6, 1, 'plate', k))]; };
const cable = (a, b, k = 0) => rod(a, b, .5, 'cable', 8, k), pulley = (o, ax = Z) => disc(o, ax, 6, 3, 'frame2');
const dbs = (S, ax, k = 1) => LR.flatMap(s => dumbbell(S.side[s].H, typeof ax === 'function' ? ax(S.side[s]) : ax, k));
const bar = (S, half, r, k) => barbell(mid(S), half, r, k);
/* pompes, planche : corps droit entre chevilles et épaules */
const line = (P, y, ankle = [-125, 17]) => { const a = Math.asin((y - ankle[1]) / 134), c = Math.cos(a), s = Math.sin(a); P.hip = [ankle[0] + 86 * c, ankle[1] + 86 * s]; P.lean = P.tilt = 90 - a * 180 / Math.PI; P.foot = [ankle[0], ankle[1], 8]; P.knee = [s, -c, 0]; P.toe = [.3, -1, 0]; };

export const MOVES = {
  /* ---------- pectoraux ---------- */
  dc: { yaw: -55, pitch: 16, floorR: [74, 60], floorAt: [-10, 0, 0], tempo: [1.1, .15, .75, .4],
    fr: ['Allongé, bras tendus, barre au-dessus des épaules.', 'Descends la barre sur le bas des pecs, puis pousse.'], en: ['Lie down, arms straight, bar above your shoulders.', 'Lower the bar to your lower chest, then press.'],
    a: { ...LIE, hand: [-42, 113, 38], elbow: [.5, -1, 1] }, b: { ...LIE, tilt: -86, lean: -93, hand: [-27, 68, 38], elbow: [.35, -1, .75] }, gear: S => [...flat(), ...bar(S)] },
  dc_db: { yaw: -55, pitch: 16, floorR: [74, 56], floorAt: [-10, 0, 0], tempo: [1.1, .15, .75, .4],
    fr: ['Allongé, bras tendus, haltères au-dessus des épaules.', 'Descends les haltères de chaque côté de la poitrine, puis pousse.'], en: ['Lie down, arms straight, dumbbells above your shoulders.', 'Lower the dumbbells to the sides of your chest, then press.'],
    a: { ...LIE, hand: [-41, 112, 18], elbow: [.4, -1, 1] }, b: { ...LIE, tilt: -86, lean: -93, hand: [-30, 72, 44], elbow: [.35, -1, .7] }, gear: S => [...flat(), ...dbs(S, Z)] },
  di: { yaw: 62, pitch: 12, floorR: [70, 56], floorAt: [0, 0, 0], tempo: [1.1, .15, .75, .4],
    fr: ['Banc incliné à 30° environ, bras tendus au-dessus des épaules.', 'Descends la barre sur le haut des pecs, puis pousse.'], en: ['Bench at about 30°, arms straight above your shoulders.', 'Lower the bar to your upper chest, then press.'],
    a: { ...INC, hand: [-34, 135, 36], elbow: [.5, -1, 1] }, b: { ...INC, hand: [-23, 91, 36], elbow: [.3, -1, .6] }, gear: S => [...chair([6, 54, 0], -60, 34), ...bar(S)] },
  di_db: { yaw: 62, pitch: 12, floorR: [70, 56], floorAt: [0, 0, 0], tempo: [1.1, .15, .75, .4],
    fr: ['Banc incliné à 30° environ, haltères au-dessus des épaules.', 'Descends les haltères de chaque côté du haut des pecs, puis pousse.'], en: ['Bench at about 30°, dumbbells above your shoulders.', 'Lower the dumbbells to the sides of your upper chest, then press.'],
    a: { ...INC, hand: [-34, 134, 18], elbow: [.5, -1, 1] }, b: { ...INC, hand: [-25, 94, 44], elbow: [.3, -1, .6] }, gear: S => [...chair([6, 54, 0], -60, 34), ...dbs(S, Z)] },
  dc_mc: { yaw: 60, pitch: 10, floorR: [66, 50], floorAt: [4, 0, 0], tempo: [.8, .25, 1.1, .3],
    fr: ['Dos contre le dossier, poignées à hauteur de poitrine.', 'Pousse devant toi presque bras tendus, puis reviens en contrôlant.'], en: ['Back against the pad, handles at chest height.', 'Press forward until your arms are almost straight, then return slowly.'],
    a: { ...SIT, elbow: [-.7, -.35, 1] }, b: { ...SIT, elbow: [-.3, -.4, 1] },
    fix(P, t) { const a = R(-7 + 36 * t); P.hand = [16 + 74 * Math.sin(a), 166 - 74 * Math.cos(a), 27]; },
    gear(S, t) { const h = S.side.r.H; return [...chair([0, 56, 0], -6, 28), ...stack(-46, 0, t, 166, 'z', -20), ...PM.flatMap(s => [...poly([[-46, 166, s * 12], [16, 166, s * 40]], 2.6), ...poly([[16, 166, s * 40], [h[0], h[1], s * 40]], 2.4, 'frame2'), ...rod([h[0], h[1], s * 40], [h[0], h[1], s * 20], 1.7, 'steel', 3, 1)])]; } },
  pecdeck: { yaw: 66, pitch: 14, floorR: [52, 50], tempo: [.9, .35, 1.1, .3],
    fr: ['Dos contre le dossier, bras ouverts, coudes un peu fléchis.', 'Referme les bras devant la poitrine, puis ouvre en contrôlant.'], en: ['Back against the pad, arms open, elbows slightly bent.', 'Bring your arms together in front of your chest, then open slowly.'],
    a: { ...SIT, lean: -3, dir: [.12, -.06, 1], reach: .93, elbow: [-1, -.5, .2] }, b: { ...SIT, lean: -3, dir: [1, -.06, -.24], reach: .93, elbow: [.1, -.5, 1] },
    gear(S, t) { return [...chair([0, 56, 0], -3, 30), ...stack(-42, 0, t, 172, 'z', -20), ...LR.flatMap(k => { const q = S.side[k], v = [q.A[0], 172, q.A[2]]; return [...poly([[-42, 172, q.sg * 12], v], 2.6, 'frame', -6), ...poly([v, [q.H[0], 172, q.H[2]], [q.H[0], q.H[1] - 10, q.H[2]]], 2, 'frame2', 2)]; })]; } },
  cb_cross: { yaw: 78, pitch: 10, floorR: [44, 70], tempo: [1, .35, 1.2, .3],
    fr: ['Entre deux poulies, bras ouverts, coudes un peu fléchis.', 'Rapproche les mains devant la poitrine, puis laisse les bras s’ouvrir.'], en: ['Between two pulleys, arms open, elbows slightly bent.', 'Bring your hands together in front of your chest, then let your arms open.'],
    a: { hip: [-2, 90], lean: 10, head: 4, dir: [.2, -.02, 1], reach: .92, elbow: [-1, -.3, .2], foot: [0, 8, 10], knee: [1, 0, .2], toe: [1, -.12, .2], r: { foot: [20, 8, 10] }, l: { foot: [-22, 11, 10] } }, b: { hip: [-2, 90], lean: 12, head: 4, dir: [1, -.3, -.26], reach: .92, elbow: [.1, -.3, 1], foot: [0, 8, 10], knee: [1, 0, .2], toe: [1, -.12, .2], r: { foot: [20, 8, 10] }, l: { foot: [-22, 11, 10] } },
    gear: (S, t) => PM.flatMap(s => { const q = S.side[s > 0 ? 'r' : 'l']; return [...stack(-16, s * 112, t, 190, 'x'), ...pulley([-10, 158, s * 104], X), ...cable([-10, 156, s * 101], q.H, -1), ...rod(plus(q.H, [0, 5, 0]), plus(q.H, [0, -5, 0]), 1.6, 'steel', 1, 2)]; }) },
  pompes: { yaw: 50, pitch: 14, floorR: [88, 40], floorAt: [-56, 0, 0], tempo: [1, .15, .8, .3],
    fr: ['Bras tendus, corps droit des épaules aux chevilles.', 'Descends la poitrine près du sol, puis pousse sans creuser le dos.'], en: ['Arms straight, body in line from shoulders to ankles.', 'Lower your chest close to the floor, then push without arching your back.'],
    a: { hip: [0, 0], lean: 70, head: 66, hand: [0, 4, 27], elbow: [-1, .2, .7], y: 62 }, b: { hip: [0, 0], lean: 88, head: 78, hand: [0, 4, 27], elbow: [-1, .5, .7], y: 23 }, fix(P) { line(P, P.y); } },
  dips_pec: { yaw: 40, pitch: 8, floorR: [46, 44], tempo: [1.1, .15, .9, .3],
    fr: ['En appui bras tendus sur les barres, buste penché en avant.', 'Descends en pliant les coudes, sans dépasser l’horizontale des bras, puis remonte.'], en: ['Support yourself on the bars, arms straight, torso leaning forward.', 'Bend your elbows until your upper arms are about horizontal, then push up.'],
    a: { hip: [-15, 119], lean: 20, head: 6, hand: [0, 107, 28], elbow: [-1, .1, .35] }, b: { hip: [-15, 86], lean: 35, head: 12, hand: [0, 107, 28], elbow: [-1, .3, .35] },
    fix(P) { P.foot = [P.hip[0] - 42, P.hip[1] - 60, 7]; P.knee = [1, -.3, .1]; P.toe = [-.3, -1, 0]; },
    gear: () => PM.flatMap(s => [...poly([[-38, 104, s * 28], [34, 104, s * 28]], 2, 'steel'), ...poly([[-38, 104, s * 28], [-38, 3, s * 28]], 2.8), ...poly([[-38, 3, s * 28], [34, 3, s * 28], [34, 104, s * 28]], 2.8)]).concat(poly([[-38, 3, -28], [-38, 3, 28]], 2.8)) },

  /* ---------- épaules ---------- */
  dm: { yaw: 60, pitch: 7, floorR: [46, 46], tempo: [.9, .25, 1.1, .35],
    fr: ['Debout, barre posée en haut de la poitrine.', 'Pousse la barre au-dessus de la tête, sans cambrer.'], en: ['Stand with the bar at the top of your chest.', 'Press the bar overhead without arching your back.'],
    a: { ...STAND, lean: -4, head: -8, hand: [15, 143, 27], elbow: [.4, -1, .25] }, b: { ...STAND, lean: 1, hand: [1, 198, 27], elbow: [.3, -.2, 1] }, gear: S => bar(S, 92) },
  dm_db: { yaw: 62, pitch: 8, floorR: [52, 46], tempo: [.9, .25, 1.1, .3],
    fr: ['Assis, dos calé, haltères à hauteur d’épaules.', 'Pousse les haltères au-dessus de la tête, puis redescends en contrôlant.'], en: ['Sit with your back supported, dumbbells at shoulder height.', 'Press the dumbbells overhead, then lower them slowly.'],
    a: { ...SIT, hand: [3, 116, 41], elbow: [.25, -1, .5] }, b: { ...SIT, hand: [-3, 161, 17], elbow: [.2, -.2, 1] }, gear: S => [...chair([0, 56, 0], -6, 30), ...dbs(S, Z)] },
  lat_raise: { yaw: 68, pitch: 6, floorR: [40, 46], tempo: [.8, .3, 1.2, .3],
    fr: ['Debout, bras le long du corps.', 'Monte les bras sur les côtés jusqu’à hauteur d’épaules, coudes à peine fléchis.'], en: ['Stand with your arms at your sides.', 'Raise your arms to the sides up to shoulder height, elbows slightly bent.'],
    a: { ...STAND, lean: 4, dir: [.12, -1, .2], reach: .97, elbow: [-1, 0, .3] }, b: { ...STAND, lean: 4, dir: [.2, -.04, 1], reach: .965, elbow: [-.8, .3, 0] }, gear: S => dbs(S, X) },
  front_raise: { yaw: 32, pitch: 8, floorR: [46, 42], tempo: [.8, .3, 1.2, .3],
    fr: ['Debout, haltères devant les cuisses.', 'Monte les bras devant toi jusqu’à hauteur d’épaules, sans élan.'], en: ['Stand with the dumbbells in front of your thighs.', 'Raise your arms in front of you up to shoulder height, without swinging.'],
    a: { ...STAND, dir: [.22, -1, .02], reach: .97, elbow: [-1, 0, .4] }, b: { ...STAND, lean: -1, dir: [1, .02, .02], reach: .965, elbow: [0, -.6, 1] }, gear: S => dbs(S, Z) },
  oiseau: { yaw: -45, pitch: 22, floorR: [54, 56], floorAt: [-4, 0, 0], tempo: [.8, .3, 1.1, .3],
    fr: ['Buste penché, dos plat, bras pendants.', 'Écarte les bras sur les côtés jusqu’à hauteur du dos, coudes à peine fléchis.'], en: ['Lean forward with a flat back, arms hanging.', 'Raise your arms out to the sides to back height, elbows slightly bent.'],
    a: { hip: [-32, 82], lean: 70, head: 44, dir: [0, -1, .02], reach: .95, elbow: [-.4, .1, 1], ...FEET }, b: { hip: [-32, 82], lean: 70, head: 44, dir: [.12, .06, 1], reach: .95, elbow: [-.2, 1, 0], ...FEET }, gear: S => dbs(S, X) },
  facepull: { yaw: -46, pitch: 10, floorR: [66, 40], floorAt: [36, 0, 0], tempo: [.8, .4, 1, .3],
    fr: ['Face à la poulie, corde à hauteur du visage, bras tendus.', 'Tire la corde vers le visage, coudes hauts et écartés.'], en: ['Face the pulley, rope at face height, arms straight.', 'Pull the rope towards your face, elbows high and wide.'],
    a: { ...STAND, hip: [-6, 92], lean: -5, hand: [48, 146, 7], elbow: [-.3, -.3, 1] }, b: { ...STAND, hip: [-6, 92], lean: -7, hand: [10, 158, 21], elbow: [-.4, .05, 1] },
    gear(S, t) { const h = mid(S), j = [h[0] + 17 - 5 * t, h[1] - 1, 0]; return [...stack(112, 0, t, 205), ...pulley([100, 156, 0]), ...rod([112, 156, 0], [100, 156, 0], 2.6, 'frame2', 1), ...cable([95, 156, 0], j), ...LR.flatMap(k => rod(j, plus(S.side[k].H, fore(S.side[k]), 3), 1.3, 'steel', 3, 1))]; } },

  /* ---------- dos ---------- */
  pullup: { yaw: -58, pitch: 4, floorR: [40, 60], tempo: [.9, .25, 1.2, .4],
    fr: ['Suspendu à la barre, paumes vers l’avant, bras tendus.', 'Tire jusqu’à passer le menton au-dessus de la barre, puis redescends lentement.'], en: ['Hang from the bar, palms facing forward, arms straight.', 'Pull until your chin clears the bar, then lower yourself slowly.'],
    a: { hip: [-3, 113], lean: 2, head: -6, hand: [0, 218, 36], elbow: [-.1, -1, .5] }, b: { hip: [0, 155], lean: -14, head: -16, hand: [0, 218, 36], elbow: [-.4, -1, .5] },
    fix(P) { P.foot = [P.hip[0] - 18, P.hip[1] - 80, 6]; P.knee = [1, 0, .1]; P.toe = [.2, -1, 0]; },
    gear: () => [...poly([[0, 218, -66], [0, 218, 66]], 1.7, 'steel'), ...PM.flatMap(s => [...poly([[0, 3, s * 66], [0, 222, s * 66]], 3), ...rod([-28, 3, s * 66], [28, 3, s * 66], 3, 'frame', 4)])] },
  pulldown: { yaw: -56, pitch: 10, floorR: [62, 44], floorAt: [24, 0, 0], tempo: [.8, .35, 1.2, .3],
    fr: ['Assis, cuisses calées, bras tendus vers la barre.', 'Tire la barre vers le haut de la poitrine, coudes vers le bas.'], en: ['Sit with your thighs under the pad, arms reaching for the bar.', 'Pull the bar to your upper chest, elbows pointing down.'],
    a: { ...SIT, lean: 0, head: -8, hand: [9, 159, 40], elbow: [-.3, -1, .4], foot: [36, 8, 16], knee: [0, 1, .15] }, b: { ...SIT, lean: -14, head: -16, hand: [6, 104, 40], elbow: [-.5, -1, .35], foot: [36, 8, 16], knee: [0, 1, .15] },
    gear(S, t) { const h = mid(S); return [...pad([0, 42, 0], X, Y, Z, 19, 4, 17), ...poly([[0, 38, 0], [0, 3, 0], [62, 3, 0]], 3), ...stack(62, 0, t, 212), ...poly([[62, 212, 0], [9, 212, 0]], 3), ...pulley([9, 205, 0]), ...rod([34, 42, 0], [34, 74, 0], 2.4, 'frame', 3), ...PM.flatMap(s => pad([33, 76, 14 * s], X, Y, Z, 6, 6, 9, 5.5, 'pad', 4)), ...rod([33, 76, -14], [33, 76, 14], 2, 'frame', 3),
      ...cable([9, 205, 0], [h[0], h[1] + 4, 0], -2), ...rod([h[0], h[1], -46], [h[0], h[1], 46], 1.6, 'steel', 12), ...PM.flatMap(s => rod([h[0], h[1], s * 46], [h[0], h[1] - 9, s * 58], 1.6, 'steel', 2))]; } },
  row_cb: { yaw: -32, pitch: 14, floorR: [92, 36], floorAt: [54, 0, 0], tempo: [.8, .35, 1.1, .3],
    fr: ['Assis, pieds calés, dos droit, bras tendus.', 'Tire la poignée vers le nombril en serrant les omoplates.'], en: ['Sit with your feet braced, back straight, arms extended.', 'Pull the handle to your navel, squeezing your shoulder blades.'],
    a: { hip: [0, 42], lean: 14, head: 4, hand: [68, 74, 7], elbow: [-.6, -.8, .3], foot: [74, 34, 13], knee: [0, 1, .1], toe: [.35, 1, .1] }, b: { hip: [0, 42], lean: -6, head: 0, hand: [21, 63, 8], elbow: [-1, -.4, .3], foot: [74, 34, 13], knee: [0, 1, .1], toe: [.35, 1, .1] },
    gear(S, t) { const h = plus(mid(S), [5, 0, 0]); return [...pad([-2, 28, 0], X, Y, Z, 26, 4, 17, 3, 'pad', -10), ...poly([[-20, 24, 0], [-20, 3, 0], [130, 3, 0]], 3, 'frame', -10), ...poly([[18, 24, 0], [18, 3, 0]], 3, 'frame', -10), ...PM.flatMap(s => pad([85, 38, s * 17], X, Y, Z, 2.4, 15, 10, 1.4, 'frame2', 0)), ...rod([85, 30, -24], [85, 30, 24], 2.4, 'frame', 4), ...poly([[85, 28, 0], [85, 3, 0]], 2.6), ...stack(130, 0, t, 190), ...pulley([118, 62, 0]), ...rod([130, 62, 0], [118, 62, 0], 2.6, 'frame2', 1), ...cable([113, 62, 0], plus(h, [7, 0, 0])), ...LR.flatMap(k => rod(plus(h, [7, 0, 0]), S.side[k].H, 1.4, 'steel', 1, 1))]; } },
  row_bb: { yaw: -38, pitch: 17, floorR: [60, 66], floorAt: [-6, 0, 0], tempo: [.75, .3, 1, .25],
    fr: ['Buste penché à 45°, dos plat, barre devant les tibias.', 'Tire la barre vers le bas du ventre. Elle reste en l’air entre les répétitions.'], en: ['Lean forward at 45°, flat back, bar in front of your shins.', 'Pull the bar to your lower belly. It stays off the floor between reps.'],
    a: { hip: [-27, 83], lean: 50, head: 26, hand: [11, 54, 28], elbow: [-.6, .2, 1], ...FEET }, b: { hip: [-27, 83], lean: 50, head: 26, hand: [1, 88, 28], elbow: [-1, .6, .45], ...FEET }, gear: S => bar(S) },
  row_db: { yaw: 34, pitch: 18, floorR: [66, 46], floorAt: [-12, 0, 6], tempo: [.75, .3, 1, .25],
    fr: ['Une main et un genou sur le banc, dos plat, bras tendu.', 'Tire l’haltère vers la hanche, coude près du corps.'], en: ['One hand and one knee on the bench, flat back, arm straight.', 'Pull the dumbbell towards your hip, elbow close to your body.'],
    a: { hip: [-20, 88], lean: 80, head: 62, hand: [27, 38, 24], elbow: [-1, .3, .2], foot: [-14, 8, 30], knee: [1, 0, .2], toe: [1, -.12, .2], l: { hand: [30, 43, 14], elbow: [-1, 0, .3], foot: [-61, 48, 10], knee: [.7, -.7, 0], toe: [-1, -.1, 0] } }, b: { hip: [-20, 88], lean: 80, head: 62, hand: [0, 83, 25], elbow: [-1, 1, .2], foot: [-14, 8, 30], knee: [1, 0, .2], toe: [1, -.12, .2], l: { hand: [30, 43, 14], elbow: [-1, 0, .3], foot: [-61, 48, 10], knee: [.7, -.7, 0], toe: [-1, -.1, 0] } },
    gear: S => [...pad([-12, 34, -12], X, Y, Z, 58, 4, 14, 3, 'pad', -16), ...[-54, 32].flatMap(x => [...rod([x, 30, -12], [x, 3, -12], 2.8, 'frame', 2, -16), ...rod([x, 3, -28], [x, 3, 4], 2.8, 'frame', 3, -12)]), ...dumbbell(S.side.r.H, X, 2)] },
  pendlay: { yaw: -30, pitch: 20, floorR: [62, 74], floorAt: [-10, 0, 0], tempo: [.55, .25, .9, .5],
    fr: ['Barre au sol, dos plat, buste presque à l’horizontale.', 'Tire la barre vers le bas des côtes. Elle revient au sol à chaque répétition.'], en: ['Bar on the floor, flat back, torso almost horizontal.', 'Pull the bar to your lower ribs. It goes back to the floor on every rep.'],
    a: { hip: [-42, 72], lean: 77, head: 52, hand: [5, 22.5, 29], elbow: [-.4, .4, 1], ...FEET }, b: { hip: [-42, 72], lean: 77, head: 52, hand: [-9, 65, 29], elbow: [-.5, 1, .75], ...FEET }, gear: S => bar(S) },
  sdt: { yaw: -42, pitch: 12, floorR: [58, 66], floorAt: [-6, 0, 0], tempo: [1, .3, 1.1, .4],
    fr: ['Barre au sol contre les tibias, dos plat, bras tendus.', 'Pousse dans le sol et redresse-toi, la barre frôle les jambes.'], en: ['Bar on the floor against your shins, flat back, arms straight.', 'Push into the floor and stand up, keeping the bar close to your legs.'],
    a: { hip: [-35, 59], lean: 62, head: 36, hand: [6, 22.5, 25], elbow: [-1, 0, .5], ...FEET }, b: { ...STAND, lean: -3, hand: [12, 80, 25], elbow: [-1, 0, .5] },
    fix(P, t) { P.hand = [6 + 6 * t + 3 * Math.sin(Math.PI * t), P.hand[1], 25]; }, gear: S => bar(S) },
  shrug_db: { yaw: -60, pitch: 8, floorR: [42, 44], tempo: [.6, .5, .9, .3],
    fr: ['Debout, haltères le long du corps, épaules relâchées.', 'Monte les épaules vers les oreilles, bras tendus, puis relâche.'], en: ['Stand with the dumbbells at your sides, shoulders relaxed.', 'Lift your shoulders towards your ears, arms straight, then relax.'],
    a: { ...STAND, shrug: -2, dir: [.05, -1, .14], reach: .985, elbow: [-1, 0, .3] }, b: { ...STAND, shrug: 7, dir: [.05, -1, .14], reach: .985, elbow: [-1, 0, .3] }, gear: S => dbs(S, X) },

  /* ---------- bras ---------- */
  curl_bb: { yaw: 62, pitch: 8, floorR: [44, 46], tempo: [.8, .3, 1.1, .3],
    fr: ['Debout, coudes près du corps, bras tendus, paumes vers l’avant.', 'Plie les coudes pour monter la barre, sans balancer le buste.'], en: ['Stand with your elbows close, arms straight, palms facing forward.', 'Bend your elbows to lift the bar, without swinging.'],
    a: { ...STAND, ua: [.1, -1, .04], bend: 12, elbow: [-1, 0, .05] }, b: { ...STAND, ua: [.24, -1, .04], bend: 124, elbow: [-1, 0, .05] }, gear: S => bar(S, 72, 15, 1) },
  curl_db: { yaw: 62, pitch: 8, floorR: [42, 44], tempo: [.8, .3, 1.1, .3],
    fr: ['Debout, coudes près du corps, bras tendus.', 'Plie les coudes, paumes vers le haut, puis redescends lentement.'], en: ['Stand with your elbows close, arms straight.', 'Bend your elbows, palms up, then lower slowly.'],
    a: { ...STAND, ua: [.05, -1, .1], bend: 10, elbow: [-1, 0, .05] }, b: { ...STAND, ua: [.2, -1, .1], bend: 132, elbow: [-1, 0, .05] }, gear: S => dbs(S, Z) },
  hammer: { yaw: 44, pitch: 8, floorR: [42, 44], tempo: [.8, .3, 1.1, .3],
    fr: ['Debout, paumes face à face, bras tendus.', 'Plie les coudes en gardant les pouces vers le haut, comme avec un marteau.'], en: ['Stand with your palms facing each other, arms straight.', 'Bend your elbows with your thumbs up, as if holding a hammer.'],
    a: { ...STAND, ua: [.05, -1, .1], bend: 10, elbow: [-1, 0, .05] }, b: { ...STAND, ua: [.2, -1, .1], bend: 128, elbow: [-1, 0, .05] }, gear: S => dbs(S, q => { const f = fore(q); return [-f[1], f[0], 0]; }) },
  preacher: { yaw: 34, pitch: 10, floorR: [52, 42], floorAt: [10, 0, 0], tempo: [.8, .3, 1.2, .3],
    fr: ['Assis, arrière des bras posé sur le pupitre, bras presque tendus.', 'Plie les coudes sans décoller les bras du pupitre.'], en: ['Sit with the back of your arms on the pad, arms almost straight.', 'Bend your elbows without lifting your arms off the pad.'],
    a: { ...SIT, hip: [-14, 58], lean: 12, head: 10, foot: [26, 8, 24], knee: [.2, .5, 1], ua: [.72, -.7, -.1], bend: 12, elbow: [-.7, -.7, 0] }, b: { ...SIT, hip: [-14, 58], lean: 12, head: 10, foot: [26, 8, 24], knee: [.2, .5, 1], ua: [.72, -.7, -.1], bend: 118, elbow: [-.7, -.7, 0] },
    gear(S) { const A = S.side.r.A, c = [A[0] + 20, A[1] - 31, 0], u = [.717, -.697, 0], n = [.697, .717, 0]; return [...pad([-16, 45, 0], X, Y, Z, 16, 4, 15, 3, 'pad', -10), ...pad(c, u, n, Z, 20, 4, 26, 3, 'pad', -3), ...poly([[c[0] + 4, c[1] - 6, 0], [c[0] + 4, 3, 0], [-16, 3, 0], [-16, 41, 0]], 3, 'frame', -8), ...rod([c[0] + 4, 3, -22], [c[0] + 4, 3, 22], 3, 'frame', 3), ...rod([-16, 3, -20], [-16, 3, 20], 3, 'frame', 3), ...bar(S, 58, 12, 1)]; } },
  pushdown: { yaw: -50, pitch: 8, floorR: [56, 38], floorAt: [26, 0, 0], tempo: [.7, .35, 1, .3],
    fr: ['Face à la poulie, coudes collés au corps, avant-bras relevés.', 'Tends les bras vers le bas sans bouger les coudes.'], en: ['Face the pulley, elbows at your sides, forearms up.', 'Straighten your arms down without moving your elbows.'],
    a: { ...STAND, hip: [-6, 91], lean: 12, head: 8, ua: [.12, -1, -.02], bend: 108, elbow: [-1, 0, .1] }, b: { ...STAND, hip: [-6, 91], lean: 12, head: 8, ua: [.06, -1, -.02], bend: 8, elbow: [-1, 0, .1] },
    gear(S, t) { const h = mid(S); return [...stack(78, 0, t, 212, 'z', -6), ...poly([[78, 212, 0], [36, 212, 0]], 2.8), ...pulley([36, 205, 0]), ...cable([36, 203, 0], plus(h, [0, 3, 0])), ...rod([h[0], h[1], -26], [h[0], h[1], 26], 1.7, 'steel', 8)]; } },
  skull: { yaw: 62, pitch: 14, floorR: [74, 52], floorAt: [-10, 0, 0], tempo: [1.1, .15, .8, .3],
    fr: ['Allongé, bras tendus au-dessus des épaules, mains rapprochées.', 'Plie les coudes pour descendre la barre vers le front, sans bouger le haut des bras.'], en: ['Lie down, arms straight above your shoulders, hands close.', 'Bend your elbows to lower the bar towards your forehead, keeping your upper arms still.'],
    a: { ...LIE, ua: [-.04, 1, -.1], bend: 6, elbow: [1, .2, .08] }, b: { ...LIE, ua: [0, 1, -.1], bend: 102, elbow: [1, .2, .08] }, gear: S => [...flat(), ...bar(S, 60, 13)] },
  oh_db: { yaw: 60, pitch: 8, floorR: [46, 44], tempo: [1.1, .2, .8, .3],
    fr: ['Assis, un haltère tenu à deux mains au-dessus de la tête.', 'Plie les coudes pour descendre l’haltère derrière la tête, puis tends les bras.'], en: ['Sit holding one dumbbell overhead with both hands.', 'Bend your elbows to lower the dumbbell behind your head, then straighten your arms.'],
    a: { ...SIT, lean: -2, ua: [-.02, 1, -.28], bend: 8, elbow: [1, 0, .25] }, b: { ...SIT, lean: -2, ua: [.1, 1, -.18], bend: 118, elbow: [1, 0, .25] },
    gear(S) { const f = fore(S.side.r), v = [f[0], f[1], 0], n = Math.hypot(f[0], f[1]); return [...chair([0, 56, 0], -2, 17), ...dumbbell(plus(mid(S), [v[0] / n, v[1] / n, 0], 3), v, 1)]; } },

  /* ---------- jambes ---------- */
  squat: { yaw: 22, pitch: 8, floorR: [52, 60], tempo: [1.1, .2, .8, .4],
    fr: ['Debout, barre posée sur le haut du dos.', 'Descends jusqu’à avoir les cuisses à l’horizontale, puis remonte.'], en: ['Stand with the bar on your upper back.', 'Lower until your thighs are horizontal, then stand up.'],
    a: { hip: [-1, 92], tilt: 6, lean: 6, head: 2, elbow: [-.7, -1, .1], foot: [0, 8, 17], knee: [1, 0, .42], toe: [1, -.12, .42] }, b: { hip: [-25, 46], tilt: 44, lean: 40, head: 16, elbow: [-.7, -1, .1], foot: [0, 8, 17], knee: [1, 0, .42], toe: [1, -.12, .42] },
    fix(P) { P.bar = onBody(P, 50, -10.5); P.hand = [P.bar[0], P.bar[1], 34]; }, gear: (S, t, P) => barbell(P.bar) },
  goblet: { yaw: 22, pitch: 8, floorR: [48, 46], tempo: [1.1, .2, .8, .4],
    fr: ['Debout, haltère ou kettlebell contre la poitrine.', 'Descends entre tes jambes, buste droit, puis remonte.'], en: ['Stand holding a dumbbell or kettlebell against your chest.', 'Squat down between your legs, torso upright, then stand up.'],
    a: { hip: [-1, 92], tilt: 4, lean: 2, head: 0, elbow: [.1, -1, .35], foot: [0, 8, 18], knee: [1, 0, .5], toe: [1, -.12, .5] }, b: { hip: [-22, 43], tilt: 32, lean: 24, head: 6, elbow: [.1, -1, .35], foot: [0, 8, 18], knee: [1, 0, .5], toe: [1, -.12, .5] },
    fix(P) { P.hand = onBody(P, 43, 19, 6); }, gear: (S, t, P) => dumbbell(onBody(P, 34, 20), up(P.lean), 1) },
  legpress: { yaw: -35, pitch: 10, floorR: [92, 46], floorAt: [28, 0, 0], tempo: [1.1, .2, .8, .3],
    fr: ['Dos calé, jambes presque tendues.', 'Laisse descendre le plateau, genoux vers la poitrine, puis pousse sans verrouiller les genoux.'], en: ['Back supported, legs almost straight.', 'Let the platform come down, knees towards your chest, then press without locking your knees.'],
    a: { hip: [0, 40], tilt: -58, lean: -48, head: -30, hand: [5, 29, 26], elbow: [-1, .1, .4], foot: [0, 0, 0], knee: [-.6, 1, .4], toe: [-.72, .7, .12] }, b: { hip: [0, 40], tilt: -58, lean: -48, head: -30, hand: [5, 29, 26], elbow: [-1, .1, .4], foot: [0, 0, 0], knee: [-.6, 1, .4], toe: [-.72, .7, .12] },
    fix(P, t) { const d = 82 - 34 * t, c = Math.SQRT1_2; P.foot = [d * c, 40 + d * c, 16]; P.d = d; },
    gear(S, t, P) { const c = Math.SQRT1_2, d = [c, c, 0], n = [-c, c, 0], q = [(P.d + 9) * c, 40 + (P.d + 9) * c, 0], at = (o, a, b, z) => [o[0] + d[0] * a + n[0] * b, o[1] + d[1] * a + n[1] * b, z];
      return [...pad([-30, 53, 0], up(-48), fwd(-48), Z, 34, 4, 17, 3, 'pad', -16), ...pad([6, 27, 0], [.97, .24, 0], [-.24, .97, 0], Z, 15, 4, 17, 3, 'pad', -12), ...rod([-46, 60, 0], [-46, 3, 0], 3, 'frame', 3, -18), ...rod([-46, 3, 0], [100, 3, 0], 3, 'frame', 8, -20),
        ...PM.flatMap(s => [...rod([18, 14, s * 27], [102, 98, s * 27], 2.6, 'frame', 8, -4), ...rod([102, 98, s * 27], [102, 3, s * 27], 2.6, 'frame', 5), ...rod([18, 14, s * 27], [18, 3, s * 27], 2.6, 'frame', 1)]), ...rod([102, 3, -27], [102, 3, 27], 2.6, 'frame', 4), ...rod([102, 98, -27], [102, 98, 27], 2.6, 'frame', 4),
        ...pad(q, d, n, Z, 2.4, 27, 25, 1.4, 'frame2', 2), ...PM.flatMap(s => [...rod(at(q, 24, -20, s * 27), at(q, 24, -20, s * 44), 1.8, 'steel', 2), ...disc(at(q, 24, -20, s * 35), Z, 17, 5), ...disc(at(q, 24, -20, s * 41), Z, 17, 5), ...rod(at(q, 2, -20, s * 24), at(q, 26, -20, s * 24), 2, 'frame2', 2)]), ...PM.flatMap(s => rod([5, 29, s * 22], [5, 29, s * 30], 1.5, 'steel', 1, 2))]; } },
  hack: { yaw: 36, pitch: 10, floorR: [70, 46], floorAt: [-10, 0, 0], tempo: [1.1, .2, .8, .3],
    fr: ['Dos et épaules contre le chariot, pieds sur la plateforme.', 'Descends en pliant les genoux, dos collé au dossier, puis pousse.'], en: ['Back and shoulders against the sled, feet on the platform.', 'Bend your knees to go down, back flat on the pad, then push.'],
    a: { hip: [-30, 88], lean: -38, head: -26, elbow: [.4, -1, .5], foot: [20, 26, 15], knee: [.6, .8, .3], toe: [.79, .61, .2] }, b: { hip: [-7.5, 59], lean: -38, head: -26, elbow: [.4, -1, .5], foot: [20, 26, 15], knee: [.6, .8, .3], toe: [.79, .61, .2] },
    fix(P) { P.hand = onBody(P, 52, 14, 25); },
    gear(S, t, P) { const u = up(-38), f = fwd(-38), at = (o, a, b, z) => [o[0] + u[0] * a + f[0] * b, o[1] + u[1] * a + f[1] * b, z], h = P.hip, F = [20, 26]; return [...pad(at(h, 25, -15, 0), u, f, Z, 34, 4, 16, 3, 'pad', -16), ...PM.flatMap(s => [...pad(at(h, 58, -2, s * 17), f, u, Z, 11, 4, 5.5, 3.5, 'pad', 2), ...rod(at(h, 58, 6, s * 25), at(h, 46, 16, s * 25), 1.6, 'steel', 2), ...poly([at([-7.5, 59], -34, -23, s * 21), at([-30, 88], 66, -23, s * 21)], 2.6, 'frame', -8), ...rod(at(h, 14, -24, s * 20), at(h, 14, -24, s * 46), 1.8, 'steel', 2), ...disc(at(h, 14, -24, s * 36), Z, 18, 5), ...poly([at([-30, 88], 66, -23, s * 21), [-88, 3, s * 21]], 2.6, 'frame', -8)]), ...poly([[-88, 3, -21], [-88, 3, 21]], 2.6), ...poly([[-88, 3, 0], [22, 3, 0]], 2.8, 'frame', -16), ...pad(at(F, -7.5, 5, 0), f, u, Z, 20, 2.4, 27, 1.6, 'frame2', -8), ...poly([at(F, -10, 14, 0), [32, 3, 0]], 2.8)]; } },
  lunge: { yaw: 34, pitch: 8, floorR: [64, 34], floorAt: [30, 0, 0], tempo: [.9, .25, .8, .4],
    fr: ['Debout, pieds joints à largeur de hanches.', 'Fais un grand pas et descends le genou arrière près du sol, puis repousse pour revenir.'], en: ['Stand with your feet hip-width apart.', 'Take a big step and lower your back knee close to the floor, then push back.'],
    a: { hip: [-1, 92.5], lean: 3, head: 0, dir: [0, -1, .16], reach: .985, elbow: [-1, 0, .2], foot: [0, 8, 10], knee: [1, 0, .1], toe: [1, -.12, .1], r: { foot: [0, 8, 10] }, l: { foot: [0, 8, 10], toe: [1, -.12, .1], knee: [1, 0, .1] } }, b: { hip: [30, 50], lean: 5, head: 0, dir: [0, -1, .16], reach: .985, elbow: [-1, 0, .2], foot: [0, 8, 10], knee: [1, 0, .1], toe: [1, -.12, .1], r: { foot: [66, 8, 10] }, l: { foot: [-6, 19, 10], toe: [.55, -1, .05], knee: [.7, -1, .05] } },
    fix(P, t) { P.r = { ...P.r, foot: [P.r.foot[0], 8 + 12 * Math.sin(Math.PI * Math.min(1, t * 1.35)) * (t < .74), 10] }; }, gear: S => dbs(S, X) },
  bulgarian: { yaw: -42, pitch: 9, floorR: [62, 38], floorAt: [-16, 0, 0], tempo: [1.1, .2, .8, .35],
    fr: ['Pied arrière posé sur un banc, l’autre pied loin devant.', 'Descends à la verticale sur la jambe avant, puis pousse pour remonter.'], en: ['Back foot on a bench, the other foot well in front.', 'Lower straight down on your front leg, then push up.'],
    a: { hip: [-4, 86], lean: 8, head: 2, dir: [0, -1, .16], reach: .985, elbow: [-1, 0, .2], foot: [18, 8, 10], knee: [1, 0, .1], toe: [1, -.12, .1], l: { foot: [-62, 49, 10], knee: [.6, -1, 0], toe: [-1, -.25, 0] } }, b: { hip: [-8, 53], lean: 16, head: 6, dir: [0, -1, .16], reach: .985, elbow: [-1, 0, .2], foot: [18, 8, 10], knee: [1, 0, .1], toe: [1, -.12, .1], l: { foot: [-62, 49, 10], knee: [.6, -1, 0], toe: [-1, -.25, 0] } },
    gear: S => [...pad([-72, 37, 0], X, Y, Z, 14, 4, 34, 3, 'pad', -4), ...PM.flatMap(s => [...rod([-72, 33, s * 24], [-72, 3, s * 24], 2.8, 'frame', 2), ...rod([-84, 3, s * 24], [-60, 3, s * 24], 2.8, 'frame', 2)]), ...dbs(S, X)] },
  rdl: { yaw: -52, pitch: 9, floorR: [58, 60], floorAt: [-6, 0, 0], tempo: [1.2, .25, .9, .35],
    fr: ['Debout, barre contre les cuisses, genoux à peine fléchis.', 'Recule les fesses et descends la barre le long des jambes, dos plat, jusqu’aux tibias.'], en: ['Stand with the bar against your thighs, knees slightly bent.', 'Push your hips back and slide the bar down your legs, flat back, to mid-shin.'],
    a: { ...STAND, hand: [12, 80, 25], elbow: [-1, 0, .5] }, b: { hip: [-29, 83], lean: 74, head: 48, hand: [12, 40, 25], elbow: [-1, 0, .5], ...FEET }, gear: S => bar(S) },
  hipthrust: { yaw: 18, pitch: 5, see: true, floorR: [66, 60], floorAt: [4, 0, 0], tempo: [.8, .45, 1, .25],
    fr: ['Haut du dos sur le banc, barre sur les hanches, fesses basses.', 'Pousse les hanches vers le haut jusqu’à aligner épaules, hanches et genoux.'], en: ['Upper back on the bench, bar across your hips, hips low.', 'Drive your hips up until shoulders, hips and knees are in line.'],
    a: { hip: [0, 0], lean: -50, head: -40, elbow: [-.6, .2, 1], foot: [46, 8, 17], knee: [0, 1, .25], toe: [1, -.12, .3] }, b: { hip: [0, 0], lean: -91, head: -62, elbow: [-.6, .2, 1], foot: [46, 8, 17], knee: [0, 1, .25], toe: [1, -.12, .3] },
    fix(P) { const u = up(P.lean); P.hip = [-44 - 48 * u[0], 55 - 48 * u[1]]; P.tilt = P.lean; P.bar = onBody(P, 2, 13); P.hand = [P.bar[0], P.bar[1], 31]; },
    gear: (S, t, P) => [...pad([-52, 38, 0], X, Y, Z, 14, 5, 46, 3, 'pad', -14), ...PM.flatMap(s => [...rod([-54, 33, s * 34], [-54, 3, s * 34], 2.8, 'frame', 2, -6), ...rod([-66, 3, s * 34], [-40, 3, s * 34], 2.8, 'frame', 2, -6)]), ...barbell(P.bar, 92)] },
  legext: { yaw: 36, pitch: 10, floorR: [66, 44], floorAt: [16, 0, 0], tempo: [.8, .4, 1.1, .3],
    fr: ['Assis, dos calé, boudin devant les chevilles.', 'Tends les jambes jusqu’en haut, puis redescends lentement.'], en: ['Sit with your back supported, pad in front of your ankles.', 'Straighten your legs, then lower slowly.'],
    a: { ...SIT, hip: [0, 64], lean: -14, head: -6, hand: [2, 52, 26], elbow: [-1, 0, .3], knee: [.3, 1, 0] }, b: { ...SIT, hip: [0, 64], lean: -14, head: -6, hand: [2, 52, 26], elbow: [-1, 0, .3], knee: [.3, 1, 0] },
    fix(P, t) { const a = R(-102 + 100 * t); P.K = [43.8, 64]; P.dirL = [Math.cos(a), Math.sin(a), 0]; P.foot = [43.8 + 41.9 * P.dirL[0], 64 + 41.9 * P.dirL[1], 10]; P.toe = [-P.dirL[1] + .3 * P.dirL[0], P.dirL[0] + .3 * P.dirL[1], 0]; },
    gear(S, t, P) { const d = P.dirL, n = [-d[1], d[0], 0], o = [P.K[0] + d[0] * 36 + n[0] * 9.5, P.K[1] + d[1] * 36 + n[1] * 9.5, 0]; return [...chair([0, 64, 0], -14, 30), ...pad([22, 51, 0], X, Y, Z, 16, 4, 17, 3, 'pad', -10), ...stack(-44, 0, t, 150, 'z', -20), ...disc([P.K[0], P.K[1] - 2, 25], Z, 6, 4, 'frame2', 4), ...poly([[P.K[0], P.K[1] - 2, 27], [P.K[0] + d[0] * 36 + n[0] * 2, P.K[1] + d[1] * 36 + n[1] * 2, 27], [o[0], o[1], 22]], 2, 'frame2', 4), ...rod([o[0], o[1], -20], [o[0], o[1], 22], 1.6, 'frame2', 4), ...PM.flatMap(s => pad([o[0], o[1], 10 * s], X, Y, Z, 5, 5, 8, 4.8, 'pad', 4)), ...poly([[P.K[0], P.K[1] - 2, 23], [14, 47, 18]], 2.4), ...PM.flatMap(s => rod([-4, 52, s * 26], [8, 52, s * 26], 1.6, 'steel', 1, -1))]; } },
  legcurl_ly: { yaw: -30, pitch: 14, floorR: [92, 40], floorAt: [-8, 0, 0], tempo: [.9, .35, 1.1, .3],
    fr: ['Allongé sur le ventre, boudin au-dessus des talons.', 'Ramène les talons vers les fessiers sans décoller les hanches.'], en: ['Lie face down, pad just above your heels.', 'Bring your heels towards your glutes, keeping your hips down.'],
    a: { hip: [0, 73], tilt: 82, lean: 90, head: 70, hand: [56, 40, 22], elbow: [.2, .2, 1], foot: [-84, 74, 9], knee: [0, -1, .05], toe: [-.35, -1, 0] }, b: { hip: [0, 73], tilt: 80, lean: 90, head: 70, hand: [56, 40, 22], elbow: [.2, .2, 1], foot: [-39, 114, 9], knee: [-.6, -1, .05], toe: [-1, .5, 0] },
    fix(P, t) { const k = [-43.5, 68], a = R(174 - 112 * t), l = 42; P.foot = [k[0] + l * Math.cos(a), k[1] + l * Math.sin(a), 9]; P.toe = [-Math.sin(a) * (1 - t) - .9 * t, Math.cos(a) * (1 - t) + .1 * t - .4 * (1 - t), 0]; P.piv = [k[0] - 1, k[1], a]; },
    gear(S, t, P) { const [kx, ky, a] = P.piv, r = [Math.cos(a), Math.sin(a)], n = [-r[1], r[0]], o = [kx + r[0] * 38 - n[0] * 9.5, ky + r[1] * 38 - n[1] * 9.5];
      return [...pad([18, 57, 0], X, Y, Z, 48, 4, 17, 3, 'pad', -16), ...rod([48, 53, 0], [48, 3, 0], 3, 'frame', 3, -16), ...rod([-20, 53, 0], [-20, 3, 0], 3, 'frame', 3, -16), ...rod([-34, 3, 0], [64, 3, 0], 3, 'frame', 6, -10), ...rod([-20, 3, -26], [-20, 3, 26], 3, 'frame', 4), ...rod([48, 3, -22], [48, 3, 22], 3, 'frame', 4),
        ...rod([-20, 50, 22], [kx, ky, 24], 2.6, 'frame2', 2), ...disc([kx, ky, 24], Z, 6, 4, 'frame2', 6), ...rod([kx, ky, 26], [o[0], o[1], 24], 2, 'frame2', 3, 8), ...rod([o[0], o[1], -20], [o[0], o[1], 24], 1.6, 'frame2', 4),
        ...PM.flatMap(s => pad([o[0], o[1], 9 * s], X, Y, Z, 5, 5, 8, 4.8, 'pad', 5)), ...PM.flatMap(s => rod([56, 40, s * 14], [56, 40, s * 30], 1.5, 'steel', 2, 1)), ...rod([48, 48, 0], [56, 40, 0], 2, 'frame', 1, -16), ...rod([56, 40, -14], [56, 40, 14], 1.5, 'frame', 4, -16)]; } },
  legcurl_st: { yaw: -22, pitch: 10, floorR: [68, 44], floorAt: [18, 0, 0], tempo: [.9, .4, 1.1, .3],
    fr: ['Assis, jambes presque tendues, boudin derrière les chevilles.', 'Plie les genoux pour ramener les talons sous l’assise.'], en: ['Sit with your legs almost straight, pad behind your ankles.', 'Bend your knees to bring your heels under the seat.'],
    a: { ...SIT, hip: [0, 64], lean: -14, head: -6, hand: [32, 78, 14], elbow: [-1, 0, .5], knee: [.3, 1, 0] }, b: { ...SIT, hip: [0, 64], lean: -14, head: -6, hand: [32, 78, 14], elbow: [-1, 0, .5], knee: [.3, 1, 0] },
    fix(P, t) { const a = R(-8 - 104 * t); P.K = [43.8, 64]; P.dirL = [Math.cos(a), Math.sin(a), 0]; P.foot = [43.8 + 41.9 * P.dirL[0], 64 + 41.9 * P.dirL[1], 10]; P.toe = [-P.dirL[1] + .3 * P.dirL[0], P.dirL[0] + .3 * P.dirL[1], 0]; },
    gear(S, t, P) { const d = P.dirL, n = [-d[1], d[0], 0], o = [P.K[0] + d[0] * 38 - n[0] * 10, P.K[1] + d[1] * 38 - n[1] * 10, 0]; return [...chair([0, 64, 0], -14, 30), ...pad([20, 51, 0], X, Y, Z, 14, 4, 17, 3, 'pad', -10), ...stack(-44, 0, t, 150, 'z', -20), ...disc([P.K[0], P.K[1], 25], Z, 6, 4, 'frame2', 4), ...poly([[P.K[0], P.K[1], 27], [o[0], o[1], 27]], 2, 'frame2', 4), ...rod([o[0], o[1], -20], [o[0], o[1], 27], 1.6, 'frame2', 4, -4), ...PM.flatMap(s => pad([o[0], o[1], 10 * s], X, Y, Z, 5, 5, 8, 4.8, 'pad', -4)), ...poly([[P.K[0], P.K[1], 23], [14, 47, 18]], 2.4), ...pad([32, 77, 0], X, Y, Z, 6, 5, 22, 4.6, 'pad', 6), ...poly([[32, 77, 23], [36, 62, 25]], 2)]; } },
  abduct_mc: { yaw: 52, pitch: 16, floorR: [52, 50], floorAt: [12, 0, 0], tempo: [.8, .4, 1, .3],
    fr: ['Assis, genoux serrés, coussins à l’extérieur des genoux.', 'Écarte les genoux, puis reviens en freinant.'], en: ['Sit with your knees together, pads on the outside of your knees.', 'Push your knees apart, then return slowly.'],
    a: { ...SIT, lean: -10, head: -2, hand: [6, 50, 28], elbow: [-1, 0, .4], foot: [44, 14, 9], knee: [.2, 1, 0], toe: [1, .05, .05] }, b: { ...SIT, lean: -10, head: -2, hand: [6, 50, 28], elbow: [-1, 0, .4], foot: [31, 14, 44], knee: [.1, 1, .25], toe: [.85, .05, .5] },
    gear(S, t) { return [...chair([0, 56, 0], -10, 30), ...stack(-44, 0, t, 150, 'z', -20), ...LR.flatMap(k => { const q = S.side[k], o = plus(q.K, [-6, 0, q.sg * 10]); return [...pad(o, X, Y, Z, 11, 8, 3.4, 3, 'pad', 3), ...poly([[4, 40, q.sg * 10], [q.F[0] - 2, 12, q.F[2] + q.sg * 3], [o[0], o[1] - 4, o[2] + q.sg * 3]], 2.2, 'frame2', -2), ...rod(plus(q.F, [-4, -6, -5 * q.sg]), plus(q.F, [12, -6, 5 * q.sg]), 2, 'frame2', 1)]; }), ...PM.flatMap(s => rod([0, 50, s * 28], [12, 50, s * 28], 1.6, 'steel', 1, -1))]; } },
  calf_stand: { yaw: -40, pitch: 8, floorR: [54, 40], floorAt: [18, 0, 0], tempo: [.7, .45, 1, .35],
    fr: ['Avant du pied sur la marche, talons bas, épaules sous les coussins.', 'Monte le plus haut possible sur la pointe des pieds, jambes tendues.'], en: ['Balls of your feet on the step, heels low, shoulders under the pads.', 'Rise as high as you can on your toes, legs straight.'],
    a: { hip: [0, 0], lean: 2, head: 0, elbow: [-.2, -1, .4], knee: [1, 0, .1], ang: 20 }, b: { hip: [0, 0], lean: 2, head: 0, elbow: [-.2, -1, .4], knee: [1, 0, .1], ang: -44 },
    fix(P) { const c = Math.cos(R(P.ang)), s = Math.sin(R(P.ang)); P.toe = [c, s, .04]; P.foot = [12 - 11 * c - 5 * s, 20.6 - 11 * s + 5 * c, 10]; P.hip = [P.foot[0], P.foot[1] + 85]; P.hand = onBody(P, 50, 22, 23); },
    gear(S, t, P) { const y = P.hip[1] + 58, x = P.hip[0]; return [...pad([18, 11, 0], X, Y, Z, 12, 7, 26, 2, 'frame2', -4), ...rod([18, 3, -30], [18, 3, 30], 3, 'frame', 4), ...PM.flatMap(s => pad([x + 2, y + 2, s * 17], X, Y, Z, 11, 4, 6, 3.6, 'pad', 2)), ...PM.flatMap(s => [...poly([[62, 146, s * 17], [x + 12, y + 3, s * 17]], 2.4, 'frame2'), ...rod([x + 16, y + 3, s * 17], [x + 21, P.hand[1], s * 24], 1.6, 'steel', 1, 1)]), ...stack(62, 0, t, 186), ...poly([[62, 3, 0], [18, 3, 0]], 3)]; } },

  /* ---------- abdos ---------- */
  crunch: { yaw: 26, pitch: 14, floorR: [74, 34], floorAt: [0, 0, 0], tempo: [.7, .35, 1, .25],
    fr: ['Allongé, genoux pliés, mains près des tempes.', 'Enroule le haut du dos, le bas du dos reste au sol.'], en: ['Lie down with your knees bent, hands by your temples.', 'Curl your upper back up, keeping your lower back on the floor.'],
    a: { hip: [8, 10.5], tilt: -88, lean: -88, head: -82, elbow: [-.2, .5, 1], foot: [50, 8, 13], knee: [0, 1, .1], toe: [1, -.12, .1] }, b: { hip: [8, 10.5], tilt: -86, lean: -56, head: -34, elbow: [.1, .3, 1], foot: [50, 8, 13], knee: [0, 1, .1], toe: [1, -.12, .1] },
    fix(P) { const n = onBody(P, 54, 0), h = plus(plus(n, up(P.head), 13), fwd(P.head), 2); P.hand = [h[0], h[1], 11]; } },
  plank: { yaw: 26, pitch: 12, hold: true, floorR: [88, 36], floorAt: [-52, 0, 0], tempo: [1.6, .2, 1.6, .2],
    fr: ['Avant-bras au sol, coudes sous les épaules.', 'Tiens la position : corps droit, ventre serré, sans creuser le dos.'], en: ['Forearms on the floor, elbows under your shoulders.', 'Hold the position: body straight, abs tight, no sagging.'],
    a: { hip: [0, 0], lean: 82, head: 76, hand: [36, 5, 17], elbow: [-1, -.6, .1], y: 35 }, b: { hip: [0, 0], lean: 82, head: 76, hand: [36, 5, 17], elbow: [-1, -.6, .1], y: 35.8 }, fix(P) { line(P, P.y); } },
  /* le geste utile est l'enroulement : les jambes montent d'abord, puis le bassin bascule vers les côtes et le dos s'arrondit.
     Épaules fixes sous la barre ; la taille et le bassin en sont déduits. */
  hlr: { yaw: 34, pitch: 2, floor: false, xray: true, tempo: [1.5, .5, 1.7, .4],
    fr: ['Suspendu à la barre, jambes vers le bas.', 'Monte les jambes, puis enroule le bassin vers les côtes : c’est cet enroulement qui fait travailler les abdos.'], en: ['Hang from the bar, legs down.', 'Raise your legs, then curl your pelvis towards your ribs: that curl is what works your abs.'],
    a: { hip: [0, 0], tilt: 4, lean: 2, head: 0, hand: [0, 218, 26], elbow: [0, -.2, 1] }, b: { hip: [0, 0], tilt: 4, lean: 2, head: 0, hand: [0, 218, 26], elbow: [0, -.2, 1] },
    fix(P, t) {
      const c = Math.max(0, (t - .3) / .7), k = c * c * (3 - 2 * c), sh = [-3 - 5 * k, 161];
      P.lean = 2 + 28 * k; P.tilt = 4 - 88 * k; P.head = 26 * k;
      const w = plus([...sh, 0], up(P.lean), -31); P.hip = plus(w, up(P.tilt), -17);
      const a = R(6 + 88 * Math.min(1, t / .6) + 17 * k), b = a - R(15); // cuisse, puis tibia : genoux à peine fléchis
      const q = [Math.sin(a), -Math.cos(a)], g = [Math.sin(b), -Math.cos(b)];
      P.foot = [P.hip[0] + 44 * q[0] + 41.6 * g[0], P.hip[1] + 44 * q[1] + 41.6 * g[1], 7]; P.knee = [Math.cos(a), Math.sin(a), .05]; P.toe = [Math.cos(b) * .3 + g[0], Math.sin(b) * .3 + g[1], 0];
    },
    // flèche ambre : le bassin roule vers l'avant et le haut
    gear(S, t, P) { const c = Math.max(0, (t - .3) / .7), o = plus(S.waist, [0, -3, 0]), arc = [...Array(12)].map((_, i) => { const a = R(-128 + 118 * i / 11); return [o[0] + 34 * Math.cos(a), o[1] + 34 * Math.sin(a), 16]; });
      return [...poly([[0, 218, -52], [0, 218, 52]], 1.7, 'steel'), ...PM.flatMap(s => [...poly([[0, 218, s * 46], [0, 236, s * 46]], 2.4), ...pad([0, 238, s * 46], X, Y, Z, 12, 2.4, 8, 1.6, 'frame2')]), ...arrow(arc, Math.min(1, c * 4))]; } },
  pallof: { yaw: 64, pitch: 20, floorR: [44, 84], floorAt: [0, 0, -34], tempo: [.9, .7, .9, .4],
    fr: ['De profil à la poulie, poignée contre la poitrine.', 'Tends les bras devant toi et empêche le buste de tourner vers la poulie.'], en: ['Stand side-on to the pulley, handle at your chest.', 'Press your arms out and stop your torso from turning towards the pulley.'],
    a: { hip: [-3, 90], lean: 4, head: 0, hand: [15, 124, 3], elbow: [-.3, -.8, 1], foot: [0, 8, 17], knee: [1, 0, .3], toe: [1, -.12, .3] }, b: { hip: [-3, 90], lean: 4, head: 0, hand: [58, 126, 3], elbow: [-.2, -.8, .8], foot: [0, 8, 17], knee: [1, 0, .3], toe: [1, -.12, .3] },
    gear(S, t) { const h = plus(mid(S), [3, 0, 0]); return [...stack(0, -122, t * .35, 205, 'x'), ...pad([0, 126, -114], X, Y, Z, 6, 7, 6, 2, 'frame2'), ...pulley([0, 126, -105], X), ...cable([0, 126, -103], h), ...rod(plus(h, [0, 0, -5]), plus(h, [0, 0, 5]), 2.2, 'steel', 1, 2)]; } },
};
