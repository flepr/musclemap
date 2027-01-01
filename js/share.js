/* MuscleMap — image à partager (v3.1)
   Deux vues : une séance (muscles travaillés en vert) ou l'état actuel de la carte.
   L'image est dessinée sur l'appareil (canvas) : rien n'est envoyé nulle part.
   Fond noir ou blanc au choix (v3.1.1), par défaut celui du thème de l'app. Formats : story (1080 × 1920) et post (1080 × 1350, le format portrait d'Instagram). */

export const FORMATS = { story: [1080, 1920], post: [1080, 1350] };

const THEMES = {
  dark: { bg: '#0e0f11', ink: '#f2f2ef', muted: '#9aa0a8', faint: '#6b7178', accent: '#d42a1c', amber: '#e8a33a', line: '#23272c', legend: '#c4c8ce', halo: 'rgba(255,255,255,0.06)', halo0: 'rgba(255,255,255,0)' },
  light: { bg: '#ffffff', ink: '#17191c', muted: '#5f656d', faint: '#8a9099', accent: '#c8231a', amber: '#a8650a', line: '#e4e1db', legend: '#3a3f45', halo: 'rgba(23,25,28,0.045)', halo0: 'rgba(23,25,28,0)' },
};
const COND = '"Barlow Condensed", "Arial Narrow", sans-serif';
const SANS = 'Barlow, system-ui, sans-serif';

/* Polices de l'app, chargées avant de dessiner (sinon le canvas prend la police par défaut) */
let fontsReady = null;
function loadFonts() {
  if (!fontsReady) {
    const specs = [`700 100px ${COND}`, `600 40px ${COND}`, `500 30px ${SANS}`, `600 30px ${SANS}`, `700 30px ${SANS}`];
    fontsReady = document.fonts && document.fonts.load
      ? Promise.all(specs.map(s => document.fonts.load(s).catch(() => {}))).then(() => {})
      : Promise.resolve();
  }
  return fontsReady;
}

/* Le SVG du corps (bodyPair) → image, rendue à la taille voulue (Safari pixelise un SVG agrandi après coup) */
function svgImage(svg, w, h) {
  const src = svg.replace(/^<svg /, `<svg xmlns="http://www.w3.org/2000/svg" width="${Math.round(w)}" height="${Math.round(h)}" `);
  return new Promise((ok, ko) => {
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = () => ko(new Error('svg'));
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(src);
  });
}

/* Texte avec espacement des lettres (ctx.letterSpacing n'existe pas partout) */
function spacedWidth(ctx, s, sp) { return ctx.measureText(s).width + Math.max(0, [...s].length - 1) * sp; }
function spaced(ctx, s, cx, y, sp) {
  if (!sp) { ctx.textAlign = 'center'; ctx.fillText(s, cx, y); return; }
  ctx.textAlign = 'left';
  let x = cx - spacedWidth(ctx, s, sp) / 2;
  for (const ch of s) { ctx.fillText(ch, x, y); x += ctx.measureText(ch).width + sp; }
}
/* Coupe un texte en lignes de largeur max */
function wrap(ctx, s, max) {
  const words = s.split(/\s+/), lines = [];
  let cur = '';
  for (const w of words) {
    const tryL = cur ? cur + ' ' + w : w;
    if (ctx.measureText(tryL).width <= max || !cur) cur = tryL;
    else { lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);
  return lines;
}

/* Pastille de la légende : couleur ; en mode daltonien, contour seul ({ out }) ou hachures ({ hatch: [clair, foncé] }) */
function swatch(ctx, it, x, y, d, k) {
  const path = () => { ctx.beginPath(); ctx.arc(x + d / 2, y + d / 2, d / 2 - (it.out ? 1.5 * k : 0), 0, Math.PI * 2); };
  if (it.out) { ctx.strokeStyle = it.out; ctx.lineWidth = 3 * k; path(); ctx.stroke(); return; }
  ctx.fillStyle = it.hatch ? it.hatch[0] : it.color; path(); ctx.fill();
  if (!it.hatch) return;
  ctx.save(); path(); ctx.clip(); ctx.strokeStyle = it.hatch[1]; ctx.lineWidth = 3 * k;
  for (let i = -d; i < d * 2; i += 8 * k) { ctx.beginPath(); ctx.moveTo(x + i, y + d); ctx.lineTo(x + i + d, y); ctx.stroke(); }
  ctx.restore();
}

/* spec : {
     format: 'story' | 'post', bg: 'dark' | 'light', svg: bodyPair(...) (viewBox 416 × 460), lang,
     eyebrow, views: [face, dos], foot: [url, phrase], legend: [{ color, label }],
     session: { title, sub }   — vue séance
     state: { n, color, label: [lignes], todo, todoColor, todoLabel } — vue carte (n muscles travaillés récemment, todo à travailler)
   } → Promise<Blob> (PNG) */
export async function drawImage(spec) {
  await loadFonts();
  const [W, H] = FORMATS[spec.format] || FORMATS.story;
  const post = spec.format === 'post', k = post ? .82 : 1;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d'), C = THEMES[spec.bg] || THEMES.dark;
  ctx.textBaseline = 'alphabetic';
  const cx = W / 2, maxW = W - 2 * 90;

  ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H);

  /* --- en-tête --- */
  let y = (post ? 96 : 140) * k;
  ctx.font = `700 ${Math.round(50 * k)}px ${COND}`;
  const sp = 50 * k * .08, wM = spacedWidth(ctx, 'MUSCLE', sp), wP = spacedWidth(ctx, 'MAP', sp), tot = wM + sp + wP;
  ctx.fillStyle = C.ink; spaced(ctx, 'MUSCLE', cx - tot / 2 + wM / 2, y, sp);
  ctx.fillStyle = C.accent; spaced(ctx, 'MAP', cx + tot / 2 - wP / 2, y, sp);

  y += (post ? 70 : 92) * k;
  ctx.font = `600 ${Math.round(30 * k)}px ${SANS}`;
  ctx.fillStyle = C.amber;
  spaced(ctx, spec.eyebrow.toLocaleUpperCase(spec.lang), cx, y, 3.5 * k);

  if (spec.session) {
    // titre : les groupes musculaires de la séance, sur 3 lignes au plus (2 en post)
    const maxLines = post ? 2 : 3;
    let size = (post ? 92 : 112), lines;
    for (;;) {
      ctx.font = `700 ${size}px ${COND}`;
      lines = wrap(ctx, spec.session.title.toLocaleUpperCase(spec.lang), maxW);
      if ((lines.length <= maxLines && lines.every(l => ctx.measureText(l).width <= maxW)) || size <= 56) break;
      size -= 6;
    }
    ctx.fillStyle = C.ink; ctx.textAlign = 'center';
    y += size * (post ? .95 : 1.05);
    lines.forEach((l, i) => { ctx.fillText(l, cx, y + i * size * .94); });
    y += (lines.length - 1) * size * .94;
    y += 64 * k;
    ctx.font = `500 ${Math.round(34 * k)}px ${SANS}`; ctx.fillStyle = C.muted;
    ctx.fillText(spec.session.sub, cx, y);
  } else {
    // à gauche les nombres, à droite leur texte : « 18 | muscles travaillés / récemment » puis, plus petit et s'il y en a, « 10 | à travailler »
    const st = spec.state, CAP = .7;   // hauteur des capitales et des chiffres de Barlow Condensed
    const big = post ? 140 : 192, line = post ? 52 : 72, small = post ? 52 : 68, tiny = post ? 36 : 46, gap = post ? 22 : 28;
    const num = `700 ${big}px ${COND}`, txt = `700 ${line}px ${COND}`, num2 = `700 ${small}px ${COND}`, txt2 = `600 ${tiny}px ${COND}`;
    const up = s => s.toLocaleUpperCase(spec.lang), lines = st.label.map(up), todo = up(st.todoLabel);
    const width = (font, s, sp) => { ctx.font = font; return spacedWidth(ctx, s, sp); };
    const wNum = Math.max(width(num, String(st.n), 0), st.todo ? width(num2, String(st.todo), 0) : 0);
    const wTxt = Math.max(...lines.map(l => width(txt, l, 2)), st.todo ? width(txt2, todo, 1.6) : 0);
    const xn = cx - (wNum + gap + wTxt) / 2 + wNum, xt = xn + gap;
    const right = (font, color, s, by) => { ctx.font = font; ctx.fillStyle = color; ctx.textAlign = 'right'; ctx.fillText(s, xn, by); };
    const left = (font, color, s, by, sp) => { const w = width(font, s, sp); ctx.fillStyle = color; spaced(ctx, s, xt + w / 2, by, sp); };
    const capTop = y + (post ? 38 : 52), step = line * .98;
    y = capTop + big * CAP;
    right(num, st.color, String(st.n), y);
    const first = capTop + (big * CAP - (step * (lines.length - 1) + line * CAP)) / 2 + line * CAP;
    lines.forEach((l, i) => left(txt, C.ink, l, first + i * step, 2));
    if (st.todo) {
      y += post ? 64 : 76;
      right(num2, st.todoColor, String(st.todo), y);
      left(txt2, C.legend, todo, y - (small - tiny) * CAP / 2, 1.6);
    }
  }
  const top = y + (spec.state ? (post ? 22 : 38) : (post ? 44 : 70) * k);

  /* --- pied : adresse de l'app, phrase, légende --- */
  let fy = H - (post ? 70 : 110);
  ctx.textAlign = 'center';
  ctx.font = `700 ${Math.round(46 * k)}px ${COND}`; ctx.fillStyle = C.ink;
  spaced(ctx, spec.foot[0], cx, fy, 2 * k);
  fy -= 52 * k;
  ctx.font = `500 ${Math.round(28 * k)}px ${SANS}`; ctx.fillStyle = C.faint; ctx.textAlign = 'center';
  ctx.fillText(spec.foot[1], cx, fy);
  fy -= 40 * k;
  if (spec.session) { ctx.fillStyle = C.line; ctx.fillRect(cx - 60, fy, 120, 3); }
  fy -= 48 * k;
  // légende sur une ligne, centrée
  ctx.font = `500 ${Math.round(30 * k)}px ${SANS}`;
  const dot = 22 * k, gap = 12 * k, sep = 40 * k;
  const ws = spec.legend.map(it => dot + gap + ctx.measureText(it.label).width);
  let lx = cx - (ws.reduce((s, w) => s + w, 0) + sep * (ws.length - 1)) / 2;
  spec.legend.forEach((it, i) => {
    swatch(ctx, it, lx, fy - 10 * k - dot / 2, dot, k);
    ctx.fillStyle = C.legend; ctx.textAlign = 'left'; ctx.fillText(it.label, lx + dot + gap, fy);
    lx += ws[i] + sep;
  });
  const bottom = fy - (spec.state ? (post ? 40 : 52) : (post ? 56 : 76) * k);

  /* --- corps (face + dos) : le plus grand possible entre l'en-tête et la légende --- */
  const labelH = 54 * k;
  let bh = bottom - top - labelH, bw = bh * 416 / 460;
  if (bw > W - 120) { bw = W - 120; bh = bw * 460 / 416; }
  const bx = cx - bw / 2, by = top + (bottom - top - labelH - bh) / 2;
  // halo discret derrière le corps
  const g = ctx.createRadialGradient(cx, by + bh * .45, 10, cx, by + bh * .45, bw * .75);
  g.addColorStop(0, C.halo); g.addColorStop(1, C.halo0);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const img = await svgImage(spec.svg, bw, bh);
  ctx.drawImage(img, bx, by, bw, bh);
  ctx.font = `600 ${Math.round(26 * k)}px ${COND}`; ctx.fillStyle = C.faint;
  spaced(ctx, spec.views[0].toLocaleUpperCase(spec.lang), bx + bw * 100 / 416, by + bh + labelH * .8, 4 * k);
  spaced(ctx, spec.views[1].toLocaleUpperCase(spec.lang), bx + bw * 316 / 416, by + bh + labelH * .8, 4 * k);

  return new Promise((ok, ko) => cv.toBlob(b => b ? ok(b) : ko(new Error('blob')), 'image/png'));
}

/* Partage (menu du téléphone) si possible, sinon téléchargement. À appeler directement dans le toucher :
   Safari refuse navigator.share après une attente. → 'shared' | 'cancel' | 'saved' */
export function canShareFile(file) {
  try { return !!(navigator.canShare && navigator.share && navigator.canShare({ files: [file] })); } catch (e) { return false; }
}
export async function shareOrSave(file) {
  if (canShareFile(file)) {
    try { await navigator.share({ files: [file] }); return 'shared'; }
    catch (e) { if (e && e.name === 'AbortError') return 'cancel'; }
  }
  const url = URL.createObjectURL(file), a = document.createElement('a');
  a.href = url; a.download = file.name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  return 'saved';
}
