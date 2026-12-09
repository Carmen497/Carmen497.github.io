// Objetos inspirados en bibliotecas acogedoras y mágicas: telescopio, escalera de biblioteca, escritorio con
// libro abierto, faroles, tarro de luces, reloj de arena, árbol en flor, alfombra de luna, cuadros con escenas…
import { proj, f1, shade, box, cyl, floorM, hashFrac } from './geom.js';

const shadow = (x, y, rx = 13) => `<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="${rx}" ry="${f1(rx * 0.45)}" fill="#000" opacity=".14"/>`;
const at = (it) => proj(it.x + 0.5, it.y + 0.5, 0);
const line = (a, b, col, w) => `<line x1="${f1(a[0])}" y1="${f1(a[1])}" x2="${f1(b[0])}" y2="${f1(b[1])}" stroke="${col}" stroke-width="${w}" stroke-linecap="round"/>`;

// ---------- Escenas de los cuadros ----------
export const ARTS = [
  ['paisaje', 'Paisaje'], ['noche', 'Noche estrellada'], ['luna', 'Luna y castillo'], ['flores', 'Flores'],
  ['gato', 'Gato en la ventana'], ['mar', 'Mar'], ['bosque', 'Bosque'], ['cerezo', 'Cerezo'],
];
export const artOf = (it) => it.art || 'paisaje';
export const artLabel = (k) => (ARTS.find((a) => a[0] === k) || ARTS[0])[1];

function artScene(kind, x, y, w, hh, col, id) {
  const X = (t) => f1(x + t * w), Y = (t) => f1(y + t * hh);
  let s = `<defs><clipPath id="${id}"><rect x="${x}" y="${y}" width="${w}" height="${hh}"/></clipPath></defs><g clip-path="url(#${id})">`;
  if (kind === 'noche' || kind === 'luna') {
    s += `<rect x="${x}" y="${y}" width="${w}" height="${hh}" fill="${kind === 'noche' ? '#1f2f5a' : '#26305e'}"/>`;
    for (let i = 0; i < 9; i++) s += `<circle cx="${X(hashFrac(id + i))}" cy="${Y(hashFrac(id + 'y' + i) * 0.6)}" r="${f1(0.5 + hashFrac(i + id) * 0.7)}" fill="#fff6c8"/>`;
    if (kind === 'noche') {
      s += `<path d="M${X(0)},${Y(0.45)} q${f1(w * 0.25)},${f1(-hh * 0.12)} ${f1(w * 0.5)},0 t${f1(w * 0.5)},0" stroke="#e9c65a" stroke-width="1.1" fill="none" opacity=".8"/>`;
      s += `<circle cx="${X(0.75)}" cy="${Y(0.2)}" r="${f1(w * 0.13)}" fill="#f4dc78"/><path d="M${X(0)},${Y(1)} L${X(0)},${Y(0.78)} Q${X(0.3)},${Y(0.66)} ${X(0.55)},${Y(0.78)} T${X(1)},${Y(0.72)} V${Y(1)}Z" fill="#2a3a2a"/>`;
      s += `<path d="M${X(0.2)},${Y(1)} l${f1(w * 0.05)},${f1(-hh * 0.5)} l${f1(w * 0.05)},${f1(hh * 0.5)}Z" fill="#1a2418"/>`;
    } else {
      s += `<circle cx="${X(0.6)}" cy="${Y(0.32)}" r="${f1(w * 0.26)}" fill="#f3ecd0"/><circle cx="${X(0.55)}" cy="${Y(0.27)}" r="${f1(w * 0.05)}" fill="#e2d8b4"/>`;
      s += `<path d="M${X(0)},${Y(1)} V${Y(0.8)} H${X(0.15)} V${Y(0.6)} l${f1(w * 0.06)},${f1(-hh * 0.08)} l${f1(w * 0.06)},${f1(hh * 0.08)} V${Y(0.72)} H${X(0.4)} V${Y(0.5)} l${f1(w * 0.07)},${f1(-hh * 0.1)} l${f1(w * 0.07)},${f1(hh * 0.1)} V${Y(0.7)} H${X(0.7)} V${Y(0.62)} l${f1(w * 0.06)},${f1(-hh * 0.08)} l${f1(w * 0.06)},${f1(hh * 0.08)} V${Y(0.85)} H${X(1)} V${Y(1)}Z" fill="#141a33"/>`;
      s += `<rect x="${X(0.49)}" y="${Y(0.62)}" width="${f1(w * 0.04)}" height="${f1(hh * 0.05)}" fill="#ffd36b"/>`;
    }
  } else if (kind === 'flores') {
    s += `<rect x="${x}" y="${y}" width="${w}" height="${hh}" fill="${shade(col, 1.7)}"/>`;
    s += `<path d="M${X(0.36)},${Y(1)} l${f1(w * 0.04)},${f1(-hh * 0.28)} h${f1(w * 0.2)} l${f1(w * 0.04)},${f1(hh * 0.28)}Z" fill="${shade(col, 0.8)}"/>`;
    const fl = ['#e0778f', '#f2cf73', '#c25b7a', '#f7f0e6', '#9b7cc2'];
    for (let i = 0; i < 7; i++) {
      const fx = 0.25 + hashFrac(id + 'f' + i) * 0.5, fy = 0.15 + hashFrac(id + 'g' + i) * 0.45;
      s += line([+X(0.5), +Y(0.72)], [+X(fx), +Y(fy)], '#4f7a4b', 0.7) + `<circle cx="${X(fx)}" cy="${Y(fy)}" r="${f1(w * 0.08)}" fill="${fl[i % 5]}"/><circle cx="${X(fx)}" cy="${Y(fy)}" r="${f1(w * 0.03)}" fill="#f2a93b"/>`;
    }
  } else if (kind === 'gato') {
    s += `<rect x="${x}" y="${y}" width="${w}" height="${hh}" fill="#8fc4ea"/><rect x="${x}" y="${Y(0.55)}" width="${w}" height="${f1(hh * 0.45)}" fill="#e7a85c"/>`;
    s += `<path d="M${X(0)},${Y(0.55)} q${f1(w * 0.3)},${f1(-hh * 0.12)} ${f1(w * 0.5)},0 t${f1(w * 0.5)},0" fill="#c97a46"/><rect x="${x}" y="${Y(0.86)}" width="${w}" height="${f1(hh * 0.14)}" fill="#6b4a33"/>`;
    const cx = +X(0.5), cy = +Y(0.86);
    s += `<ellipse cx="${cx}" cy="${f1(cy - hh * 0.14)}" rx="${f1(w * 0.17)}" ry="${f1(hh * 0.16)}" fill="#1e1a22"/><circle cx="${cx}" cy="${f1(cy - hh * 0.36)}" r="${f1(w * 0.12)}" fill="#1e1a22"/>`;
    s += `<path d="M${f1(cx - w * 0.11)},${f1(cy - hh * 0.4)} l${f1(w * 0.02)},${f1(-hh * 0.1)} l${f1(w * 0.07)},${f1(hh * 0.06)}Z M${f1(cx + w * 0.11)},${f1(cy - hh * 0.4)} l${f1(-w * 0.02)},${f1(-hh * 0.1)} l${f1(-w * 0.07)},${f1(hh * 0.06)}Z" fill="#1e1a22"/>`;
    s += `<path d="M${f1(cx + w * 0.15)},${f1(cy - 1)} q${f1(w * 0.22)},0 ${f1(w * 0.18)},${f1(-hh * 0.18)}" stroke="#1e1a22" stroke-width="${f1(w * 0.05)}" fill="none" stroke-linecap="round"/>`;
  } else if (kind === 'mar') {
    s += `<rect x="${x}" y="${y}" width="${w}" height="${hh}" fill="#f3c6a5"/><rect x="${x}" y="${Y(0.3)}" width="${w}" height="${f1(hh * 0.3)}" fill="#f6dcb8"/>`;
    s += `<circle cx="${X(0.3)}" cy="${Y(0.55)}" r="${f1(w * 0.16)}" fill="#f29b6a"/><rect x="${x}" y="${Y(0.58)}" width="${w}" height="${f1(hh * 0.42)}" fill="#3f6e8c"/>`;
    for (let i = 0; i < 4; i++) s += `<path d="M${X(0.1 + i * 0.22)},${Y(0.7 + (i % 2) * 0.12)} q${f1(w * 0.04)},${f1(-hh * 0.03)} ${f1(w * 0.08)},0" stroke="#a3cfdc" stroke-width=".7" fill="none"/>`;
    s += `<path d="M${X(0.62)},${Y(0.62)} h${f1(w * 0.24)} l${f1(-w * 0.04)},${f1(hh * 0.05)} h${f1(-w * 0.16)}Z" fill="#5a3d2b"/><path d="M${X(0.74)},${Y(0.6)} v${f1(-hh * 0.3)} l${f1(w * 0.12)},${f1(hh * 0.28)}Z" fill="#fbf6ee"/>`;
  } else if (kind === 'bosque') {
    s += `<rect x="${x}" y="${y}" width="${w}" height="${hh}" fill="#c9dcc0"/>`;
    for (let i = 0; i < 6; i++) {
      const tx = (i + 0.5) / 6 + (hashFrac(id + i) - 0.5) * 0.1, th = 0.45 + hashFrac(id + 't' + i) * 0.35, g = ['#2f5d50', '#3d6b3a', '#1f3a2c'][i % 3];
      s += `<path d="M${X(tx)},${Y(1 - th)} l${f1(w * 0.12)},${f1(hh * th * 0.9)} h${f1(-w * 0.24)}Z" fill="${g}"/>`;
    }
    s += `<rect x="${x}" y="${Y(0.9)}" width="${w}" height="${f1(hh * 0.1)}" fill="#3d6b3a"/>`;
    s += `<path d="M${X(0.65)},${Y(0)} l${f1(-w * 0.25)},${f1(hh)} h${f1(w * 0.1)}Z" fill="#fff6c8" opacity=".35"/>`;
  } else if (kind === 'cerezo') {
    s += `<rect x="${x}" y="${y}" width="${w}" height="${hh}" fill="#2a2148"/>`;
    s += `<circle cx="${X(0.78)}" cy="${Y(0.2)}" r="${f1(w * 0.1)}" fill="#f3ecd0"/>`;
    s += `<path d="M${X(0.35)},${Y(1)} q${f1(-w * 0.05)},${f1(-hh * 0.3)} ${f1(w * 0.1)},${f1(-hh * 0.5)} M${X(0.42)},${Y(0.62)} q${f1(w * 0.2)},${f1(-hh * 0.1)} ${f1(w * 0.3)},${f1(-hh * 0.25)}" stroke="#4a3228" stroke-width="${f1(w * 0.05)}" fill="none"/>`;
    for (let i = 0; i < 14; i++) s += `<circle cx="${X(0.15 + hashFrac(id + 'c' + i) * 0.7)}" cy="${Y(0.15 + hashFrac(id + 'd' + i) * 0.45)}" r="${f1(w * (0.06 + hashFrac(i + 'r' + id) * 0.05))}" fill="${['#f2a5b5', '#f7cfd6', '#e0778f'][i % 3]}" opacity=".9"/>`;
  } else {
    // Paisaje
    s += `<rect x="${x}" y="${y}" width="${w}" height="${hh}" fill="${shade(col, 1.6)}"/><circle cx="${X(0.72)}" cy="${Y(0.25)}" r="${f1(w * 0.11)}" fill="#f2c94c"/>`;
    s += `<path d="M${X(0)},${Y(1)} L${X(0.3)},${Y(0.42)} L${X(0.52)},${Y(0.72)} L${X(0.66)},${Y(0.55)} L${X(1)},${Y(1)}Z" fill="${col}"/><path d="M${X(0)},${Y(1)} L${X(0)},${Y(0.82)} Q${X(0.5)},${Y(0.7)} ${X(1)},${Y(0.85)} V${Y(1)}Z" fill="${shade(col, 0.7)}"/>`;
  }
  return s + '</g>';
}

// Marco dorado con esquinas talladas
function frame(x, y, w, hh, gold = '#c9a24a') {
  return `<rect x="${x - 3}" y="${y - 3}" width="${w + 6}" height="${hh + 6}" rx="1.5" fill="${shade(gold, 0.75)}"/>`
    + `<rect x="${x - 2}" y="${y - 2}" width="${w + 4}" height="${hh + 4}" fill="none" stroke="${gold}" stroke-width="2"/>`
    + `<rect x="${x - 0.4}" y="${y - 0.4}" width="${w + 0.8}" height="${hh + 0.8}" fill="none" stroke="${shade(gold, 1.35)}" stroke-width=".6"/>`
    + [[x - 2, y - 2], [x + w + 2, y - 2], [x - 2, y + hh + 2], [x + w + 2, y + hh + 2]].map(([cx, cy]) => `<circle cx="${cx}" cy="${cy}" r="2" fill="${shade(gold, 1.2)}"/>`).join('');
}

export function drawPainting(it, W, big = false) {
  const col = it.color || '#6d9a8b';
  const w = big ? W - 18 : W - 14, hh = big ? 40 : 26, x = (W - w) / 2, y = 4;
  return frame(x, y, w, hh) + artScene(artOf(it), x, y, w, hh, col, 'art-' + it.id);
}

// ---------- Objetos de pared nuevos ----------
export function newWallItem(it, W) {
  let s = '';
  switch (it.type) {
    case 'bigpainting': return drawPainting(it, W, true);
    case 'hanginglantern': {
      s += `<line x1="16" y1="0" x2="16" y2="8" stroke="#3a2e28" stroke-width="1.2" stroke-dasharray="2 1.2"/>`;
      s += `<path d="M9,8 h14 l3,6 h-20z" fill="#3a2e28"/><rect x="8" y="14" width="16" height="20" fill="#ffd98a" opacity=".6"/>`;
      s += `<ellipse cx="16" cy="25" rx="5" ry="7" fill="#fff0b8" class="twinkle"/><path class="flame f1" d="M16,20 q-2.4,4 0,7 q2.4,-3 0,-7z" fill="#ff9d3a"/>`;
      s += `<path d="M8,14 v20 M24,14 v20 M16,14 v20" stroke="#3a2e28" stroke-width="1.3"/><path d="M6,34 h20 l-3,4 h-14z" fill="#3a2e28"/>`;
      return s;
    }
    case 'crystalstar': {
      s += `<line x1="16" y1="0" x2="16" y2="4" stroke="#8a6a2a" stroke-width="1"/>`;
      const pts = [];
      for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2 - Math.PI / 2, r = i % 2 ? 5 : 14; pts.push(`${f1(16 + Math.cos(a) * r)},${f1(18 + Math.sin(a) * r)}`); }
      s += `<polygon points="${pts.join(' ')}" fill="#fff3c4" opacity=".55" stroke="#c9a24a" stroke-width="1"/>`;
      s += `<circle cx="16" cy="18" r="4.5" fill="#ffe08a" class="twinkle"/>`;
      for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 - Math.PI / 2; s += line([16, 18], [16 + Math.cos(a) * 14, 18 + Math.sin(a) * 14], '#c9a24a', 0.6); }
      return s;
    }
    case 'starchart': {
      s += `<circle cx="16" cy="16" r="14" fill="#c9a24a"/><circle cx="16" cy="16" r="12.5" fill="#1f2f5a"/>`;
      s += `<circle cx="16" cy="16" r="10" fill="none" stroke="#c9a24a" stroke-width=".6"/><circle cx="16" cy="16" r="5" fill="none" stroke="#c9a24a" stroke-width=".5"/>`;
      for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; s += line([16 + Math.cos(a) * 10, 16 + Math.sin(a) * 10], [16 + Math.cos(a) * 12.5, 16 + Math.sin(a) * 12.5], '#c9a24a', 0.5); }
      const st = [[11, 12], [14, 9], [19, 11], [21, 16], [17, 20], [12, 19]];
      s += `<polyline points="${st.map((p) => p.join(',')).join(' ')}" fill="none" stroke="#e9d8a6" stroke-width=".5"/>` + st.map(([x, y]) => `<circle cx="${x}" cy="${y}" r=".9" fill="#fff6c8"/>`).join('');
      s += `<path d="M16,13 a3,3 0 1 0 2.5,4.6 a2.4,2.4 0 1 1 -2.5,-4.6z" fill="#f3ecd0"/>`;
      return s;
    }
    case 'butterflies': {
      s += `<rect x="3" y="0" width="26" height="30" fill="#5a3d2b"/><rect x="5" y="2" width="22" height="26" fill="#f1e6cf"/>`;
      const bf = (x, y, c, k = 1) => `<g transform="translate(${x},${y}) scale(${k})"><path d="M0,0 q-5,-6 -6,-1 q0,3 6,1 q-4,2 -3,5 q2,1 3,-5 z" fill="${c}"/><path d="M0,0 q5,-6 6,-1 q0,3 -6,1 q4,2 3,5 q-2,1 -3,-5 z" fill="${c}"/><line x1="0" y1="-2" x2="0" y2="3" stroke="#2a2420" stroke-width=".8"/></g>`;
      s += bf(11, 9, '#4a8fa8') + bf(21, 12, '#e0954a', 0.9) + bf(14, 21, '#9b7cc2', 0.85);
      return s;
    }
    case 'moonbanner': {
      const c = it.color || '#1f2f5a';
      s += `<rect x="3" y="-1" width="26" height="2.4" rx="1.2" fill="#c9a24a"/>`;
      s += `<path d="M6,1 h20 v44 l-10,8 l-10,-8z" fill="${c}"/><path d="M6,1 h20 v44 l-10,8 l-10,-8z" fill="none" stroke="#c9a24a" stroke-width="1"/>`;
      s += `<circle cx="16" cy="22" r="6" fill="#f3ecd0"/>`;
      s += `<path d="M16,7 a3.2,3.2 0 1 0 0,6.4 a2.4,2.4 0 1 1 0,-6.4z" fill="#f3ecd0"/><path d="M16,31 a3.2,3.2 0 1 1 0,6.4 a2.4,2.4 0 1 0 0,-6.4z" fill="#f3ecd0"/>`;
      for (const [x, y] of [[9, 9], [23, 14], [10, 33], [22, 40]]) s += `<circle cx="${x}" cy="${y}" r=".8" fill="#e9d8a6"/>`;
      s += `<line x1="16" y1="53" x2="16" y2="58" stroke="#c9a24a" stroke-width="1"/><circle cx="16" cy="59" r="1.4" fill="#c9a24a"/>`;
      return s;
    }
  }
  return null;
}

// ---------- Objetos de suelo nuevos ----------
export function drawTelescope(it) {
  const cx = it.x + 0.5, cy = it.y + 0.5;
  const [px, py] = proj(cx, cy, 42);
  const dir = it.rot % 2 ? -1 : 1;
  let s = shadow(...at(it), 15);
  const back = proj(cx, cy - 0.32, 0), left = proj(cx - 0.3, cy + 0.18, 0), right = proj(cx + 0.28, cy + 0.2, 0);
  s += line([px, py], back, '#6b4a33', 2.4);
  s += `<g transform="translate(${f1(px)},${f1(py)}) rotate(${-26 * dir}) scale(${dir},1)">`
    + `<rect x="-16" y="-4.5" width="42" height="9" rx="2" fill="#b98a3a"/><rect x="-16" y="-4.5" width="42" height="3.4" rx="1.7" fill="#e8c66a"/>`
    + `<rect x="22" y="-6" width="8" height="12" rx="1.5" fill="#a8822f"/><rect x="-21" y="-3" width="6" height="6" rx="1" fill="#7a5a22"/>`
    + `<rect x="4" y="-5.5" width="3" height="11" fill="#8a6a2a"/><rect x="12" y="-5.5" width="2" height="11" fill="#8a6a2a"/></g>`;
  s += line([px, py], left, '#7a5638', 2.6) + line([px, py], right, '#7a5638', 2.6);
  s += `<circle cx="${f1(px)}" cy="${f1(py)}" r="3" fill="#5a3d2b"/>`;
  return s;
}

export function drawLadder(it) {
  const r = it.rot % 2, col = it.color || '#8a5a3b';
  // Apoyada hacia la pared de atrás (abajo en el suelo, arriba contra las estanterías)
  const P = (side, t) => (r ? proj(it.x + 0.95 - 0.85 * t, it.y + 0.5 + side * 0.2, 150 * t) : proj(it.x + 0.5 + side * 0.2, it.y + 0.95 - 0.85 * t, 150 * t));
  let s = shadow(...proj(it.x + 0.5, it.y + 0.8, 0), 10);
  for (let i = 1; i < 11; i++) { const t = i / 11.3; s += line(P(-1, t), P(1, t), shade(col, 0.78), 2.2); }
  for (const side of [-1, 1]) s += line(P(side, 0), P(side, 1.02), side < 0 ? shade(col, 1.05) : shade(col, 0.88), 3.4);
  s += line(P(-1, 1.02), P(1, 1.02), '#c9a24a', 1.6);
  return s;
}

export function drawDesk(it) {
  const c = it.color || '#6b4a33', r = it.rot % 2;
  // a: a lo largo (0..2), b: de fondo (0..1)
  const B = (a, b, z, la, lb, hh, col) => (r ? box(it.x + b, it.y + a, z, lb, la, hh, col) : box(it.x + a, it.y + b, z, la, lb, hh, col));
  const C = (a, b, z, rr, hh, col) => (r ? cyl(it.x + b, it.y + a, z, rr, hh, col) : cyl(it.x + a, it.y + b, z, rr, hh, col));
  const Pt = (a, b, z) => (r ? proj(it.x + b, it.y + a, z) : proj(it.x + a, it.y + b, z));
  let s = '';
  for (const [a, b] of [[0.14, 0.2], [1.8, 0.2], [0.14, 0.76], [1.8, 0.76]]) s += B(a, b, 0, 0.07, 0.07, 32, shade(c, 0.7));
  s += B(1.15, 0.2, 18, 0.72, 0.62, 14, shade(c, 0.9));
  s += B(0.08, 0.14, 32, 1.84, 0.74, 4, c);
  // Libro abierto, tintero con pluma, vela y libros apilados
  const [bx, by] = Pt(0.62, 0.5, 36.5);
  s += `<g transform="translate(${f1(bx)},${f1(by)})"><path d="M0,1 L-15,-5 L-15,-9 L0,-3 L15,-9 L15,-5Z" fill="#7a2e2e"/><path d="M0,-3 L-14,-9 Q-7,-12 0,-7Z" fill="#f4ead6"/><path d="M0,-3 L14,-9 Q7,-12 0,-7Z" fill="#ece0c8"/>`
    + `<path d="M-11,-8.6 l8,3 M-11,-7 l8,3 M3,-5.6 l8,-3 M3,-4 l8,-3" stroke="#b5a68a" stroke-width=".5"/></g>`;
  s += C(1.25, 0.4, 36, 0.06, 5, '#1e1a22');
  const [qx, qy] = Pt(1.25, 0.4, 41);
  s += `<path d="M${f1(qx)},${f1(qy)} q6,-8 4,-18 q-5,7 -4,18z" fill="#f7f0e6" stroke="#cfc3ad" stroke-width=".4"/>`;
  s += C(1.65, 0.55, 36, 0.05, 10, '#f5efe2');
  const [fx, fy] = Pt(1.65, 0.55, 46);
  s += `<path class="flame f1" d="M${f1(fx)},${f1(fy + 1)} q-2.4,-3.6 0,-7.5 q2.4,3.9 0,7.5z" fill="#ffb347"/>`;
  s += B(0.18, 0.62, 36, 0.3, 0.2, 3.5, '#3f6e8c') + B(0.2, 0.6, 39.5, 0.28, 0.2, 3, '#8c3b3b');
  return s;
}

export function drawLantern(it) {
  const [bx, by] = at(it);
  return shadow(bx, by, 10) + `<g transform="translate(${f1(bx)},${f1(by)})">`
    + `<path d="M-10,0 h20 l-2,-4 h-16z" fill="#3a2e28"/><rect x="-8" y="-30" width="16" height="26" fill="#ffd98a" opacity=".55"/>`
    + `<ellipse cx="0" cy="-15" rx="6" ry="9" fill="#fff0b8" opacity=".8"/><rect x="-1.8" y="-13" width="3.6" height="9" fill="#f5efe2"/>`
    + `<path class="flame f1" d="M0,-13 q-2.4,-3.6 0,-7.5 q2.4,3.9 0,7.5z" fill="#ff9d3a"/>`
    + `<path d="M-8,-30 v26 M8,-30 v26 M0,-30 v26" stroke="#3a2e28" stroke-width="1.5"/><path d="M-11,-30 h22 l-5,-6 h-12z" fill="#3a2e28"/>`
    + `<circle cx="0" cy="-39" r="3" fill="none" stroke="#3a2e28" stroke-width="1.5"/></g>`;
}

export function drawHourglass(it) {
  const [bx, by] = at(it);
  return shadow(bx, by, 9) + `<g transform="translate(${f1(bx)},${f1(by)})">`
    + `<path d="M-6,-27 h12 q0,9 -5,12 q5,3 5,12 h-12 q0,-9 5,-12 q-5,-3 -5,-12z" fill="#dfeff5" opacity=".7"/>`
    + `<path d="M-3.4,-21 h6.8 q-1,4 -3.4,6 q-2.4,-2 -3.4,-6z" fill="#e3b85a"/><path d="M-5,-3 q5,-8 10,0z" fill="#e3b85a"/><line x1="0" y1="-15" x2="0" y2="-5" stroke="#e3b85a" stroke-width=".6"/>`
    + `<rect x="-9" y="-3.5" width="18" height="3.5" rx="1" fill="#6b4a33"/><rect x="-9" y="-30" width="18" height="3.5" rx="1" fill="#6b4a33"/>`
    + `<path d="M-7.5,-27 v24 M7.5,-27 v24" stroke="#5a3d2b" stroke-width="1.8"/></g>`;
}

export function drawJar(it) {
  const [bx, by] = at(it);
  let s = shadow(bx, by, 9) + `<g transform="translate(${f1(bx)},${f1(by)})">`
    + `<path d="M-9,-2 q0,2 2,2 h14 q2,0 2,-2 v-20 q0,-4 -4,-5 v-3 h-10 v3 q-4,1 -4,5z" fill="#cfe6e8" opacity=".35"/>`;
  for (let i = 0; i < 9; i++) s += `<circle class="twinkle t${i % 3}" cx="${f1(-6 + hashFrac(it.id + i) * 12)}" cy="${f1(-4 - hashFrac(i + it.id) * 18)}" r="1.5" fill="#ffd36b"/>`;
  s += `<path d="M-9,-2 q0,2 2,2 h14 q2,0 2,-2 v-20 q0,-4 -4,-5 v-3 h-10 v3 q-4,1 -4,5z" fill="none" stroke="#e8f4f5" stroke-width=".9"/>`
    + `<path d="M-6,-21 v14" stroke="#fff" stroke-width="1.4" opacity=".5"/><rect x="-6" y="-33" width="12" height="4.5" rx="1" fill="#8a5a3b"/>`
    + `<path d="M-6,-31 q-5,2 -3,8" stroke="#c9a24a" stroke-width=".8" fill="none"/></g>`;
  return s;
}

export function drawMantelClock(it) {
  const [bx, by] = at(it);
  const d = new Date(), ha = ((d.getHours() % 12) + d.getMinutes() / 60) * 30, ma = d.getMinutes() * 6;
  return shadow(bx, by, 11) + `<g transform="translate(${f1(bx)},${f1(by)})">`
    + `<rect x="-14" y="-3" width="28" height="3" rx="1" fill="#4a3222"/><path d="M-12,-3 v-14 a12,12 0 0 1 24,0 v14z" fill="#6b4a33"/>`
    + `<path d="M-12,-3 v-14 a12,12 0 0 1 24,0" fill="none" stroke="#c9a24a" stroke-width="1"/>`
    + `<circle cx="0" cy="-16" r="7.5" fill="#f7efe2" stroke="#c9a24a" stroke-width="1.4"/>`
    + `<line x1="0" y1="-16" x2="0" y2="-20" stroke="#2a2a2a" stroke-width="1.3" stroke-linecap="round" transform="rotate(${f1(ha)} 0 -16)"/>`
    + `<line x1="0" y1="-16" x2="0" y2="-22" stroke="#2a2a2a" stroke-width=".8" stroke-linecap="round" transform="rotate(${f1(ma)} 0 -16)"/>`
    + `<circle cx="0" cy="-30" r="1.8" fill="#c9a24a"/></g>`;
}

export function drawOpenBook(it) {
  const [bx, by] = at(it);
  return shadow(bx, by, 11) + `<g transform="translate(${f1(bx)},${f1(by)})">`
    + `<path d="M-4,0 h8 l-1.5,-12 h-5z" fill="#5a3d2b"/><path d="M-9,0 h18 l-2,-2 h-14z" fill="#4a3222"/>`
    + `<path d="M0,-11 L-15,-16 L-15,-27 L0,-22 L15,-27 L15,-16Z" fill="#7a2e2e"/>`
    + `<path d="M0,-12 L-14,-17 L-14,-27 Q-7,-28 0,-23Z" fill="#f4ead6"/><path d="M0,-12 L14,-17 L14,-27 Q7,-28 0,-23Z" fill="#ece0c8"/>`
    + `<path d="M-12,-24 l9,3 M-12,-21.5 l9,3 M-12,-19 l9,3 M3,-21 l9,-3 M3,-18.5 l9,-3" stroke="#b5a68a" stroke-width=".55"/>`
    + `<path d="M0,-23 v14" stroke="#c0392b" stroke-width="1"/></g>`;
}

export function drawBlossomTree(it) {
  const cx = it.x + 0.5, cy = it.y + 0.5;
  let s = cyl(cx, cy, 0, 0.3, 14, '#8a7a6a');
  const [bx, by] = proj(cx, cy, 14);
  s += `<path d="M${f1(bx - 3)},${f1(by)} q-6,-30 4,-50 q8,-16 -2,-36 M${f1(bx + 1)},${f1(by - 46)} q14,-8 18,-26 M${f1(bx - 1)},${f1(by - 30)} q-14,-6 -18,-24" stroke="#5a3d2b" stroke-width="5" fill="none" stroke-linecap="round"/>`;
  const pinks = ['#f2a5b5', '#f7cfd6', '#e0778f', '#fbe3ec', '#e8a7c8'];
  for (let i = 0; i < 34; i++) {
    const a = hashFrac(it.id + 'a' + i) * Math.PI * 2, rr = Math.sqrt(hashFrac(it.id + 'r' + i));
    const x = bx + Math.cos(a) * rr * 30, y = by - 78 + Math.sin(a) * rr * 24;
    s += `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(5 + hashFrac(i + it.id) * 5)}" fill="${pinks[i % 5]}" opacity=".92"/>`;
  }
  for (let i = 0; i < 5; i++) s += `<ellipse class="petal" style="animation-delay:${f1(i * 1.7)}s" cx="${f1(bx - 20 + i * 10)}" cy="${f1(by - 60)}" rx="1.8" ry="1.1" fill="#f7cfd6"/>`;
  return s;
}

// Alfombra redonda azul noche con una luna y estrellas (dentro de un floorM)
export function moonRug(W, D, c) {
  const cx = W / 2, cy = D / 2, R = Math.min(W, D) / 2 - 3;
  let s = `<circle cx="${cx}" cy="${cy}" r="${R}" fill="${c}"/><circle cx="${cx}" cy="${cy}" r="${R - 3}" fill="none" stroke="#c9a24a" stroke-width="1.6"/>`;
  s += `<circle cx="${cx}" cy="${cy}" r="${R - 7}" fill="none" stroke="${shade(c, 1.5)}" stroke-width=".8" stroke-dasharray="3 2"/>`;
  s += `<path d="M${cx - 4},${cy - 14} a14,14 0 1 0 12,22 a11,11 0 1 1 -12,-22z" fill="#e9d8a6"/>`;
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; s += `<circle cx="${f1(cx + Math.cos(a) * (R - 11))}" cy="${f1(cy + Math.sin(a) * (R - 11))}" r="1.3" fill="#e9d8a6"/>`; }
  return s;
}

export { floorM };
