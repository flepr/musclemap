/* MuscleMap — lecteur d'un exercice animé (fiche d'exercice, v3.3). Toucher : pause / lecture ; glisser : tourner autour ;
   toucher une consigne : montre la position 1 ou 2. L'état (st) appartient à la fiche : il survit quand elle est redessinée
   (une case cochée). La boucle s'arrête toute seule quand le dessin n'est plus à l'écran. */
import { draw, bounds, camera } from './moves.js';
import { MOVES } from './moves-data.js';

export const MOVE_COUNT = Object.keys(MOVES).length;
export const hasMove = id => !!MOVES[id];
export const moveCues = (id, lang) => MOVES[id][lang];
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
/* état de départ ; mouvement réduit demandé sur l'appareil : pas d'animation, on montre la position 2 */
export const moveState = id => ({ id, clock: 0, play: !calm(), hold: calm() ? (MOVES[id].stops || [0, 1])[1] : null, yaw: MOVES[id].yaw });

const ease = t => t < .5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t);
/* temps → avancement 0..1 : pause au départ, aller, tenue, retour */
function progress(ex, clock) {
  if (ex.cycle) { // [durée, t de départ, t d'arrivée] : aller et retour différents (Zottman, dead bug)
    let s = clock % ex.cycle.reduce((n, c) => n + c[0], 0); for (const [d, a, b, lin] of ex.cycle) { if (s < d) return a + (b - a) * (lin ? s / d : ease(s / d)); s -= d; } return 0;
  }
  const [go, top, back, rest] = ex.tempo, s = clock % (go + top + back + rest);
  return s < rest ? 0 : s < rest + go ? ease((s - rest) / go) : s < rest + go + top ? 1 : 1 - ease((s - rest - go - top) / back);
}

/* host : élément qui contient canvas.mvc, button.mvplay et deux button.cue ; look() → { theme, sex, on : couleur des muscles visés [r, v, b] } ; on : muscles principaux */
export function mountMove(host, st, on, look, icons) {
  const cv = host.querySelector('canvas'), btn = host.querySelector('.mvplay'), cues = [...host.querySelectorAll('.cue')];
  if (!cv) return;
  const ctx = cv.getContext('2d'), ex = { ...MOVES[st.id], on };
  let W = 0, H = 0, last = 0, fit = null, key = '', px = null, moved = 0, shown = -1;
  const ui = () => { btn.innerHTML = st.play ? icons.pause : icons.play; btn.setAttribute('aria-label', st.play ? icons.pauseLabel : icons.playLabel); };
  const size = () => { const r = cv.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); W = r.width; H = r.height; cv.width = Math.round(W * d); cv.height = Math.round(H * d); ctx.setTransform(d, 0, 0, d, 0, 0); };
  const toggle = () => { st.play = !st.play; st.hold = st.play ? null : (st.hold ?? progress(ex, st.clock)); ui(); };
  btn.addEventListener('click', toggle);
  cues.forEach((c, i) => c.addEventListener('click', () => { st.hold = ex.stops ? ex.stops[i] : i; st.play = false; ui(); }));
  cv.addEventListener('pointerdown', e => { px = e.clientX; moved = 0; try { cv.setPointerCapture(e.pointerId); } catch (er) {} });
  cv.addEventListener('pointermove', e => { if (px == null) return; const dx = e.clientX - px; moved += Math.abs(dx); if (moved < 5) { px = e.clientX; return; } st.yaw -= dx * .6; px = e.clientX; });
  cv.addEventListener('pointerup', () => { if (px != null && moved < 5) toggle(); px = null; });
  cv.addEventListener('pointercancel', () => { px = null; });
  const frame = now => {
    if (!cv.isConnected) return;
    const dt = Math.min(.05, Math.max(0, (now - last) / 1000)); last = now; if (st.play) st.clock += dt;
    if (cv.clientWidth !== Math.round(W)) size();
    const { theme, sex, on: onColor } = look(), k = sex + st.yaw, t = st.play ? progress(ex, st.clock) : st.hold ?? 0;
    if (k !== key) { fit = bounds(ex, camera(st.yaw, ex.pitch ?? 10), sex); key = k; }
    if (W) { ctx.clearRect(0, 0, W, H); draw(ctx, W, H, ex, t, { theme, sex, yaw: st.yaw, fit, clear: false, on: onColor }); }
    const c = ex.cue ? ex.cue(t) : t < .5 ? 0 : 1; if (c !== shown) { shown = c; cues.forEach((el, i) => el.classList.toggle('now', i === c)); }
    requestAnimationFrame(frame);
  };
  ui(); requestAnimationFrame(t => { last = t; frame(t); });
}
