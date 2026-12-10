// Salas acogedoras de estilo ilustrado: luz dorada, lucecitas, plantas que cuelgan y mucha madera.
//   cozy     → Rincón acogedor (yeso cálido, zócalo de madera, guirnaldas y cestas de plantas)
//   hobbit   → Casa hobbit (bajo una colina, vigas curvas, hierbas secas, luz de tarde)
//   nest     → Árbol nido (dentro de un árbol gigante: corteza, ramas con flores, farolillos y luz que brilla)
//   attic    → Buhardilla (tablas de madera, vigas del tejado, estrella colgante y el pueblo al fondo)
//   vault    → Biblioteca encantada (bóveda azul con arcos dorados, libros que vuelan y velas flotantes)
import { WALL_H as H, proj, f1, shade, cyl, faceY, hashFrac as rnd, skyColors } from './geom.js';
import { onWalls } from './scenes.js';
import { hangingLamps, motes } from './ambience.js';

const BIG = 4000;
const P = (x, y, z) => proj(x, y, z).map(f1);
const isDark = (night) => night || skyColors(new Date().getHours())[0] === '#1c2448';
const bez = (a, c, b, t) => [(1 - t) * (1 - t) * a[0] + 2 * (1 - t) * t * c[0] + t * t * b[0], (1 - t) * (1 - t) * a[1] + 2 * (1 - t) * t * c[1] + t * t * b[1]];

// Guirnalda de lucecitas entre dos puntos (en pantalla), con halo
function string(a, b, sag, dark, { n = 7, col = '#ffe7a0', wire = '#4a3a2a', glow = 0.55 } = {}) {
  const c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + sag * 2];
  let s = `<path d="M${a[0]},${a[1]} Q${f1(c[0])},${f1(c[1])} ${b[0]},${b[1]}" stroke="${wire}" stroke-width=".7" fill="none"/>`;
  for (let k = 1; k < n; k++) {
    const [x, y] = bez(a, c, b, k / n);
    s += `<circle cx="${f1(x)}" cy="${f1(y + 1.5)}" r="7" fill="url(#glow)" opacity="${dark ? 1 : glow}"/><circle class="twinkle t${k % 3}" cx="${f1(x)}" cy="${f1(y + 1.5)}" r="1.9" fill="${col}"/>`;
  }
  return s;
}
// Guirnaldas a lo largo de lo alto de las dos paredes
function swags(N, z, dark, opt = {}) {
  let s = '';
  const step = opt.step || 1.7;
  for (let t = 0; t < N - 0.05; t += step) {
    const t1 = Math.min(N, t + step);
    s += string(P(t, 0.06, z), P(t1, 0.06, z), opt.sag || 9, dark, opt);
    s += string(P(0.06, t, z), P(0.06, t1, z), opt.sag || 9, dark, opt);
  }
  return s;
}
// Rayos de sol que entran en diagonal
function rays(N, uid, col, n = 3, op = 0.22) {
  const W = N * 32;
  let s = `<defs><linearGradient id="${uid}cray" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${col}" stop-opacity="${op}"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></linearGradient></defs>`;
  for (let i = 0; i < n; i++) {
    // Empiezan dentro de la sala (por debajo del borde de las paredes)
    const x0 = -W * 0.3 + i * W * 0.18 + rnd('cr' + i) * 20, w0 = 14 + rnd('cw' + i) * 18, y0 = -H + Math.abs(x0) / 2 + 24;
    s += `<path class="ray" style="animation-delay:-${i * 2}s" d="M${f1(x0)},${f1(y0)} h${f1(w0)} L${f1(x0 + w0 + 170)},${f1(W * 0.55)} h${f1(-w0 * 3)} Z" fill="url(#${uid}cray)"/>`;
  }
  return s;
}
// Luz cálida que llena la sala (encima del modo noche, como si las lámparas iluminaran todo)
function warmth(N, uid, col = '#ffb860', op = 0.16) {
  const [cx, cy] = P(N / 2, N / 2, 40);
  return `<defs><radialGradient id="${uid}warm"><stop offset="0" stop-color="${col}" stop-opacity="${op}"/><stop offset=".6" stop-color="${col}" stop-opacity="${op * 0.45}"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></radialGradient></defs>`
    + `<ellipse cx="${cx}" cy="${cy}" rx="${f1(N * 40)}" ry="${f1(N * 26)}" fill="url(#${uid}warm)"/>`;
}
// Ramillete de hierbas secas colgando (en coordenadas de pared)
const herbs = (u, v, k) => {
  const cols = [['#8a9a5a', '#6f7f45'], ['#9a7ab8', '#7a5a98'], ['#b5894a', '#8f6a32']][k % 3];
  let s = `<path d="M${f1(u)},${f1(v - 8)} v6" stroke="#7a5a3a" stroke-width=".8"/><rect x="${f1(u - 2.5)}" y="${f1(v - 2)}" width="5" height="2.4" fill="#b5503a"/>`;
  for (let i = -3; i <= 3; i++) s += `<path d="M${f1(u + i * 0.6)},${f1(v)} q${f1(i * 1.4)},8 ${f1(i * 2)},16" stroke="${cols[i & 1]}" stroke-width="1.6" fill="none" stroke-linecap="round"/>`;
  return s;
};
// Hiedra que cae por la pared (coordenadas de pared)
const ivy = (u, v, len, seed, greens = ['#5d9a55', '#4f8a4b', '#7fb86a']) => {
  let s = `<path d="M${f1(u)},${f1(v)} q${f1(rnd(seed) * 8 - 4)},${f1(len / 2)} ${f1(rnd(seed + 'b') * 6 - 3)},${f1(len)}" stroke="#4f7a3a" stroke-width=".9" fill="none"/>`;
  for (let j = 4; j < len; j += 5) s += `<ellipse cx="${f1(u + (j % 10 ? 2.6 : -2.6))}" cy="${f1(v + j)}" rx="2.8" ry="2" fill="${greens[j % 3]}" transform="rotate(${j % 10 ? 25 : -25} ${f1(u)} ${f1(v + j)})"/>`;
  return s;
};

// =====================================================================================
// Rincón acogedor
// =====================================================================================
export function cozy(room, N, uid, night) {
  const w = room.wall || '#e9d8c0', W = N * 32, dark = isDark(night), wood = '#7a4f2e';
  const walls = onWalls(N, (id) => {
    let s = `<rect width="${W}" height="${H}" fill="${w}"/>`;
    for (let i = 0; i < W / 10; i++) s += `<ellipse cx="${f1(rnd(id + 'x' + i) * W)}" cy="${f1(rnd(id + 'y' + i) * (H - 50))}" rx="${f1(10 + rnd(id + 'r' + i) * 22)}" ry="${f1(6 + rnd(id + 'q' + i) * 10)}" fill="${shade(w, rnd(id + 'c' + i) > 0.5 ? 1.05 : 0.94)}" opacity=".5"/>`;
    s += `<rect y="${H - 50}" width="${W}" height="50" fill="${wood}"/>`;
    for (let u = 0; u < W; u += 40) s += `<rect x="${u + 4}" y="${H - 44}" width="32" height="36" rx="2" fill="${shade(wood, 1.08)}"/><rect x="${u + 4}" y="${H - 44}" width="32" height="2" fill="${shade(wood, 1.3)}" opacity=".6"/>`;
    s += `<rect y="${H - 53}" width="${W}" height="5" fill="${shade(wood, 1.2)}"/><rect y="${H - 48}" width="${W}" height="1.5" fill="${shade(wood, 0.6)}"/>`;
    s += `<rect width="${W}" height="9" fill="${shade(wood, 1.1)}"/><rect y="9" width="${W}" height="2" fill="${shade(wood, 0.6)}"/>`;
    for (let i = 0; i < W / 110; i++) s += ivy(30 + i * 110 + rnd(id + 'iv' + i) * 40, 10, 24 + rnd(id + 'il' + i) * 40, id + 'iv' + i);
    return s;
  });
  const lights = warmth(N, uid) + swags(N, H - 12, dark) + hangingLamps('basket', N);
  const fore = (dark ? '' : rays(N, uid, '#fff1c4', 3, 0.18)) + motes(N, N * 1.4, '#fff3cf');
  return { walls, lights, fore, cap: shade(wood, 0.9), noBaseboard: true };
}

// =====================================================================================
// Casa hobbit: dentro de una colina verde
// =====================================================================================
export function hobbit(room, N, uid, night) {
  const w = room.wall || '#e6cfa3', W = N * 32, dark = isDark(night), beam = '#6b4426';
  const [sa, sb] = skyColors(new Date().getHours());
  const defs = `<linearGradient id="${uid}hsky" gradientUnits="userSpaceOnUse" x1="0" y1="${-H - 360}" x2="0" y2="0"><stop offset="0" stop-color="${sa}"/><stop offset="1" stop-color="${sb}"/></linearGradient>`
    + `<radialGradient id="${uid}hill" cx=".5" cy=".15" r=".8"><stop offset="0" stop-color="${dark ? '#3c5a34' : '#9ccf6a'}"/><stop offset=".7" stop-color="${dark ? '#2a4428' : '#6fa84a'}"/><stop offset="1" stop-color="${dark ? '#1e321d' : '#4f8a3a'}"/></radialGradient>`;
  // Fondo: cielo, colinas lejanas y la colina donde está la casa (con hierba, flores y chimenea)
  let bg = `<rect x="${-BIG}" y="${-BIG}" width="${BIG * 2}" height="${BIG * 2}" fill="url(#${uid}hsky)"/>`;
  if (dark) for (let i = 0; i < 40; i++) bg += `<circle cx="${f1((rnd('hs' + i) - 0.5) * W * 3)}" cy="${f1(-H - 380 + rnd('ht' + i) * 260)}" r="${f1(0.6 + rnd('hu' + i))}" fill="#fff" opacity=".8"/>`;
  else for (let i = 0; i < 5; i++) bg += `<ellipse cx="${f1((rnd('hc' + i) - 0.5) * W * 2.6)}" cy="${f1(-H - 250 + rnd('hd' + i) * 90)}" rx="${f1(34 + rnd('he' + i) * 30)}" ry="10" fill="#fff" opacity=".85"/>`;
  // Colinas verdes y suaves, unas detrás de otras hasta abajo del todo, con arbolitos y flores
  const layers = [[-H - 30, dark ? '#1f3320' : '#b5d98a'], [-H + 40, dark ? '#24391f' : '#9ccf6a'], [-H + 130, dark ? '#2c4626' : '#7fb85a'], [-H + 240, dark ? '#2f4a2a' : '#6fa84a']];
  layers.forEach(([y0, col], k) => {
    let d = `M${-W * 2},${BIG}`;
    for (let x = -W * 2, i = 0; x <= W * 2; x += W * 0.25, i++) d += ` L${f1(x)},${f1(y0 - Math.sin(i * 0.9 + k * 2) * 26 - rnd('hl' + k + i) * 16)}`;
    bg += `<path d="${d} L${W * 2},${BIG}Z" fill="${col}" stroke="${col}" stroke-width="40" stroke-linejoin="round"/>`;
    for (let i = 0; i < 7; i++) {
      const x = (rnd('tr' + k + i) - 0.5) * W * 3.6, y = y0 + 10 + rnd('ty' + k + i) * 30, r = (8 + rnd('tz' + k + i) * 6) * (1 + k * 0.25);
      bg += `<rect x="${f1(x - 2)}" y="${f1(y - r)}" width="4" height="${f1(r)}" fill="#6b4a33"/><circle cx="${f1(x)}" cy="${f1(y - r * 1.6)}" r="${f1(r)}" fill="${shade(col, 0.72)}"/>`;
    }
    for (let i = 0; i < 30; i++) bg += `<circle cx="${f1((rnd('fl' + k + i) - 0.5) * W * 4)}" cy="${f1(y0 + 30 + rnd('fm' + k + i) * 80)}" r="${1.6 + k * 0.4}" fill="${['#f7d36a', '#f29ab0', '#ffffff', '#c9a6f0'][i % 4]}" opacity="${dark ? 0.4 : 0.9}"/>`;
  });
  // Paredes: yeso, zócalo de madera y vigas curvas
  const walls = onWalls(N, (id) => {
    let s = `<rect width="${W}" height="${H}" fill="${w}"/>`;
    for (let i = 0; i < W / 9; i++) s += `<ellipse cx="${f1(rnd(id + 'x' + i) * W)}" cy="${f1(rnd(id + 'y' + i) * H)}" rx="${f1(9 + rnd(id + 'r' + i) * 20)}" ry="${f1(6 + rnd(id + 'q' + i) * 9)}" fill="${shade(w, rnd(id + 'c' + i) > 0.5 ? 1.05 : 0.93)}" opacity=".55"/>`;
    s += `<rect y="${H - 44}" width="${W}" height="44" fill="${shade(beam, 1.1)}"/>`;
    for (let u = 0; u < W; u += 13) s += `<path d="M${u},${H - 44} v44" stroke="${shade(beam, 0.75)}" stroke-width="1"/>`;
    s += `<rect y="${H - 47}" width="${W}" height="5" rx="2" fill="${shade(beam, 1.3)}"/>`;
    const step = 128;
    for (let u = 0; u <= W + step; u += step) {
      // Arco entre dos postes (la parte de arriba queda en sombra, como una bóveda)
      s += `<path d="M${u - step + 9},${H - 44} V40 Q${u - step / 2},-6 ${u - 9},40 V${H - 44}" fill="none" stroke="${beam}" stroke-width="9"/>`;
      s += `<path d="M${u - step + 5},40 Q${u - step / 2},-6 ${u - 5},40 L${u},0 L${u - step},0Z" fill="${shade(w, 0.78)}"/>`;
      s += `<path d="M${u - step + 9},40 Q${u - step / 2},-2 ${u - 9},40" fill="none" stroke="${shade(beam, 1.4)}" stroke-width="1.6" opacity=".6"/>`;
      s += `<rect x="${u - 9}" y="0" width="18" height="${H - 44}" fill="${beam}"/><rect x="${u - 9}" y="0" width="3" height="${H - 44}" fill="${shade(beam, 1.4)}" opacity=".6"/>`;
      if (Math.round(u / step) % 2) {
        const wx = u - step / 2, wy = 29;
        s += `<circle cx="${wx}" cy="${wy}" r="22" fill="${beam}"/><circle cx="${wx}" cy="${wy}" r="18" fill="${dark ? '#1c2448' : '#bfe3f2'}"/>`;
        s += `<path d="M${wx - 18},${wy + 5} Q${wx - 4},${wy - 6} ${wx + 18},${wy + 3} V${wy + 18} H${wx - 18}Z" fill="${dark ? '#24391f' : '#7fbf5a'}"/>`;
        s += `<path d="M${wx - 18},${wy} h36 M${wx},${wy - 18} v36" stroke="${beam}" stroke-width="2.4"/><circle cx="${wx}" cy="${wy}" r="18.5" fill="none" stroke="${shade(beam, 1.5)}" stroke-width="1"/><path d="M${wx - 26},${wy + 22} h52" stroke="${shade(beam, 1.2)}" stroke-width="4"/>`;
        s += `<ellipse cx="${wx - 14}" cy="${wy + 17}" rx="5" ry="4" fill="#5d9a55"/><circle cx="${wx - 14}" cy="${wy + 14}" r="2" fill="#f29ab0"/><ellipse cx="${wx + 14}" cy="${wy + 17}" rx="5" ry="4" fill="#5d9a55"/><circle cx="${wx + 14}" cy="${wy + 14}" r="2" fill="#f7d36a"/>`;
        if (dark) s += `<circle cx="${wx + 5}" cy="${wy - 6}" r="2.4" fill="#fbefcf"/>`;
      } else for (let k = 0; k < 2; k++) s += herbs(u - step / 2 - 18 + k * 36, 22 + k * 3, Math.round(u / step) + k);
    }
    return s;
  });
  const post = (x, y) => cyl(x, y, 0, 0.16, H + 4, beam);
  let back3d = post(0.04, 0.04) + post(N - 0.16, 0.04) + post(0.04, N - 0.16);
  const turf = (pt) => {
    let top = '', base = '';
    const n = N * 4;
    for (let i = 0; i <= n; i++) {
      const t = -0.25 + ((N + 0.25) * i) / n, [x, y] = pt(t, H + 16 + Math.sin(i * 1.3) * 5 + rnd('tf' + i) * 6);
      top += (i ? ' L' : 'M') + x + ',' + y;
    }
    for (let i = n; i >= 0; i--) { const t = -0.25 + ((N + 0.25) * i) / n, [x, y] = pt(t, H - 4); base += ` L${x},${y}`; }
    let g = `<path d="${top}${base}Z" fill="${dark ? '#2c4626' : '#6fa84a'}"/>`;
    for (let i = 0; i < N * 7; i++) {
      const t = rnd('gb' + pt.k + i) * N, [x, y] = pt(t, H + 14 + rnd('gz' + i) * 6);
      g += `<path d="M${x},${y + 4} l-2,-7 M${x},${y + 4} l1,-8 M${x},${y + 4} l3,-6" stroke="${dark ? '#3c5a34' : '#8cc265'}" stroke-width="1.2"/>`;
      if (i % 3 === 0) g += `<circle cx="${f1(x + 2)}" cy="${f1(y - 3)}" r="2.2" fill="${['#f7d36a', '#f29ab0', '#ffffff', '#c9a6f0'][i % 4]}"/>`;
      if (i % 4 === 1) { const [hx, hy] = pt(t, H - 2); g += `<path d="M${hx},${hy} q-1,8 1,${12 + (i % 3) * 5}" stroke="#5f9a3f" stroke-width="1" fill="none"/>`; }
    }
    return g;
  };
  const tb = (t, z) => P(t, -0.12, z); tb.k = 'b';
  const ta = (t, z) => P(-0.12, t, z); ta.k = 'a';
  back3d += turf(tb) + turf(ta);
  const lights = warmth(N, uid, '#ffb860', 0.18) + swags(N, H - 30, dark, { col: '#ffd98a', step: 2 }) + hangingLamps('basket', N);
  const fore = (dark ? '' : rays(N, uid, '#ffe6a8', 3, 0.22)) + motes(N, N * 1.6, '#fff3cf');
  return { bg, walls, back3d, lights, fore, defs, cap: '#5a3a22', noBaseboard: true };
}

// =====================================================================================
// Árbol nido: una casita de madera en lo alto de un árbol gigante en flor
// =====================================================================================
export function nest(room, N, uid, night) {
  const w = room.wall || '#8a5a3b', W = N * 32, dark = isDark(night), hour = new Date().getHours();
  const dusk = !dark && (hour >= 18 || hour < 7);
  const sky = dark ? ['#0d1430', '#1c2a5a', '#2a3f6e'] : dusk ? ['#4a3a78', '#c07a8a', '#f3c08a'] : ['#6fc0d8', '#bfe6e0', '#f2e6b8'];
  const bark = dark ? '#3a2a22' : '#6b4a33';
  const leaf = dark ? ['#12302e', '#174039', '#1d4f45'] : ['#3d7a3a', '#5d9a45', '#86bf5a'];
  const defs = `<linearGradient id="${uid}nsky" gradientUnits="userSpaceOnUse" x1="0" y1="${-H - 420}" x2="0" y2="${W * 0.6}"><stop offset="0" stop-color="${sky[0]}"/><stop offset=".55" stop-color="${sky[1]}"/><stop offset="1" stop-color="${sky[2]}"/></linearGradient>`
    + `<linearGradient id="${uid}ntrunk" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${shade(bark, 0.7)}"/><stop offset=".45" stop-color="${shade(bark, 1.2)}"/><stop offset="1" stop-color="${shade(bark, 0.6)}"/></linearGradient>`;
  let bg = `<rect x="${-BIG}" y="${-BIG}" width="${BIG * 2}" height="${BIG * 2}" fill="url(#${uid}nsky)"/>`;
  if (dark) for (let i = 0; i < 60; i++) bg += `<circle class="twinkle t${i % 3}" cx="${f1((rnd('ns' + i) - 0.5) * W * 3.2)}" cy="${f1(-H - 420 + rnd('nt' + i) * 300)}" r="${f1(0.5 + rnd('nu' + i))}" fill="#fff6d6" opacity=".85"/>`;
  // El tronco gigante sube por detrás de la casita, y una rama gorda la sostiene por debajo
  const [cx, cy] = P(0, 0, 0);
  bg += `<path d="M${cx - 150},${cy + 300} C${cx - 120},${cy - 100} ${cx - 90},${cy - H - 100} ${cx - 70},${cy - H - 400} L${cx + 70},${cy - H - 400} C${cx + 90},${cy - H - 100} ${cx + 120},${cy - 100} ${cx + 150},${cy + 300}Z" fill="url(#${uid}ntrunk)"/>`;
  for (let k = 0; k < 9; k++) bg += `<path d="M${f1(cx - 100 + k * 25)},${cy + 200} q${f1(rnd('tk' + k) * 20 - 10)},${-H} ${f1(rnd('tl' + k) * 16 - 8)},${-H - 560}" stroke="${shade(bark, 0.6)}" stroke-width="2" fill="none" opacity=".55"/>`;
  const [lx, ly] = P(N, N, 0);
  bg += `<path d="M${-W * 1.7},${f1(ly - 40)} C${-W * 0.8},${f1(ly - 10)} ${-W * 0.3},${f1(ly + 30)} 0,${f1(ly + 40)} C${W * 0.4},${f1(ly + 30)} ${W * 0.9},${f1(ly - 20)} ${W * 1.7},${f1(ly - 70)} L${W * 1.7},${f1(ly - 20)} C${W * 0.9},${f1(ly + 40)} ${W * 0.4},${f1(ly + 80)} 0,${f1(ly + 88)} C${-W * 0.3},${f1(ly + 80)} ${-W * 0.8},${f1(ly + 40)} ${-W * 1.7},${f1(ly + 10)}Z" fill="${bark}"/>`;
  // Copa del árbol: grandes nubes de hojas con racimos de flores rosas
  const pinks = ['#f2a5b5', '#f7cfd6', '#e0778f', '#fbe3ec', '#e8a7c8'];
  const cluster = (x, y, r, seed) => {
    let s = `<circle cx="${f1(x)}" cy="${f1(y + r * 0.15)}" r="${f1(r)}" fill="${leaf[0]}"/>`;
    for (let j = 0; j < 7; j++) s += `<circle cx="${f1(x + (rnd(seed + 'x' + j) - 0.5) * r * 1.3)}" cy="${f1(y + (rnd(seed + 'y' + j) - 0.6) * r)}" r="${f1(r * (0.35 + rnd(seed + 'r' + j) * 0.3))}" fill="${leaf[1 + (j % 2)]}"/>`;
    for (let j = 0; j < 4; j++) {
      const bx = x + (rnd(seed + 'bx' + j) - 0.5) * r * 1.4, by = y + (rnd(seed + 'by' + j) - 0.5) * r;
      for (let q = 0; q < 6; q++) s += `<circle cx="${f1(bx + (rnd(seed + j + 'q' + q) - 0.5) * 16)}" cy="${f1(by + (rnd(seed + j + 'p' + q) - 0.5) * 10)}" r="${f1(2.6 + rnd(seed + j + 'z' + q) * 2.4)}" fill="${pinks[(q + j) % 5]}"/>`;
    }
    if (dark) for (let j = 0; j < 4; j++) s += `<circle class="twinkle t${j % 3}" cx="${f1(x + (rnd(seed + 'gx' + j) - 0.5) * r * 1.4)}" cy="${f1(y + (rnd(seed + 'gy' + j) - 0.5) * r)}" r="1.6" fill="${j % 2 ? '#7ff0e0' : '#f2a5e0'}"/>`;
    return s;
  };
  for (let i = 0; i < 26; i++) {
    const x = (rnd('cl' + i) - 0.5) * W * 3.4, y = -H - 140 - rnd('cy' + i) * 220 + Math.abs(x) * 0.12;
    bg += cluster(x, y, 46 + rnd('cr' + i) * 40, 'c' + i);
  }
  // Hojas también a los lados y por debajo de la rama
  for (let i = 0; i < 10; i++) {
    const side = i % 2 ? 1 : -1, x = side * W * (1.05 + rnd('sl' + i) * 0.6), y = -H + rnd('sy' + i) * (W * 0.9);
    bg += cluster(x, y, 34 + rnd('sr' + i) * 26, 's' + i);
  }
  // Lianas con lucecitas y farolillos que cuelgan de la copa
  for (let i = 0; i < 12; i++) {
    const x = (i - 5.5) * W * 0.27 + rnd('lv' + i) * 20, y0 = -H - 150, len = 80 + rnd('ll' + i) * 70;
    if (Math.abs(x) < 60) continue;
    bg += `<path d="M${f1(x)},${y0} q${f1(rnd('lq' + i) * 16 - 8)},${f1(len / 2)} 0,${f1(len)}" stroke="${leaf[0]}" stroke-width="1.4" fill="none"/>`;
    for (let k = 1; k < 6; k++) bg += `<circle cx="${f1(x)}" cy="${f1(y0 + (len * k) / 6)}" r="6" fill="url(#glow)" opacity="${dark ? 1 : 0.6}"/><circle class="twinkle t${k % 3}" cx="${f1(x)}" cy="${f1(y0 + (len * k) / 6)}" r="1.6" fill="#ffe7a0"/>`;
    if (i % 3 === 0) bg += `<circle cx="${f1(x)}" cy="${f1(y0 + len + 10)}" r="22" fill="url(#glow)"/><ellipse cx="${f1(x)}" cy="${f1(y0 + len + 10)}" rx="8" ry="10" fill="${dark ? '#ffd9a0' : '#fbe3c4'}"/><ellipse cx="${f1(x)}" cy="${f1(y0 + len + 10)}" rx="8" ry="10" fill="url(#cshade)"/><rect x="${f1(x - 3)}" y="${f1(y0 + len - 1)}" width="6" height="2.4" fill="#3a2a20"/>`;
  }
  // Paredes: tablas de madera de la casita, con hiedra
  const walls = onWalls(N, (id) => {
    let s = `<rect width="${W}" height="${H}" fill="${shade(w, 0.55)}"/>`;
    for (let v = 0, r = 0; v < H; v += 17, r++) {
      const c = shade(w, 0.85 + rnd(id + 'p' + r) * 0.3);
      s += `<rect x="0" y="${v + 0.8}" width="${W}" height="15.4" rx="3" fill="${c}"/><rect x="0" y="${v + 1}" width="${W}" height="2" fill="${shade(c, 1.25)}" opacity=".6"/>`;
      for (let k = 0; k < 4; k++) s += `<path d="M${f1(rnd(id + 'g' + r + k) * W)},${v + 6 + k * 2} h${f1(30 + rnd(id + 'h' + r + k) * 60)}" stroke="${shade(c, 0.8)}" stroke-width=".6"/>`;
      if (rnd(id + 'k' + r) < 0.5) s += `<ellipse cx="${f1(rnd(id + 'kx' + r) * W)}" cy="${v + 8}" rx="4" ry="2.6" fill="${shade(c, 0.65)}"/>`;
    }
    for (let i = 0; i < W / 70; i++) s += ivy(rnd(id + 'iv' + i) * W, 0, 30 + rnd(id + 'il' + i) * 50, id + 'iv' + i);
    return s;
  });
  // Flores que asoman por encima de las paredes
  let back3d = '';
  for (let i = 0; i < N * 2; i++) {
    const t = rnd('fw' + i) * N, [x, y] = i % 2 ? P(t, -0.1, H) : P(-0.1, t, H);
    back3d += cluster(x, y - 4, 14 + rnd('fz' + i) * 8, 'f' + i);
  }
  let lights = warmth(N, uid, '#ffb0a0', 0.14) + swags(N, H - 12, dark, { col: '#ffe7a0', step: 1.6 });
  // Setas que brillan al pie de las paredes
  for (let i = 0; i < N * 2; i++) {
    const t = 0.6 + rnd('gm' + i) * (N - 1.2), onB = i % 2 === 0;
    const [x, y] = onB ? P(t, 0.15, 0) : P(0.15, t, 0);
    const col = i % 3 ? '#6ff0dc' : '#c08af0';
    lights += `<circle cx="${x}" cy="${f1(y - 6)}" r="12" fill="${col}" opacity=".18"/><path d="M${x},${y} v-7" stroke="#d8f4ee" stroke-width="1.6"/><ellipse cx="${x}" cy="${f1(y - 8)}" rx="5" ry="3" fill="${col}"/>`;
  }
  let fore = '';
  for (let i = 0; i < 10; i++) fore += `<ellipse class="petal" style="animation-delay:-${f1(i * 1.2)}s" cx="${f1((rnd('pe' + i) - 0.5) * W)}" cy="${f1(-H + rnd('pf' + i) * 120)}" rx="2.2" ry="1.3" fill="${pinks[i % 5]}"/>`;
  for (let i = 0; i < N * 2; i++) {
    const [x, y] = P(0.5 + rnd('sx' + i) * (N - 1), 0.5 + rnd('sy' + i) * (N - 1), 30 + rnd('sz' + i) * 150);
    lights += `<g class="firefly" style="animation-delay:-${f1(rnd('sd' + i) * 6)}s"><circle cx="${x}" cy="${y}" r="6" fill="${i % 2 ? '#6ff0dc' : '#f2a5e0'}" opacity=".25"/><circle cx="${x}" cy="${y}" r="1.4" fill="#e8fffb"/></g>`;
  }
  return { bg, walls, back3d, lights, fore, defs, cap: shade(w, 0.7), noBaseboard: true };
}

// =====================================================================================
// Buhardilla: tablas de madera, vigas del tejado y el pueblo al fondo
// =====================================================================================
export function attic(room, N, uid, night) {
  const w = room.wall || '#b98a5a', W = N * 32, dark = isDark(night), beam = '#5a3a22';
  const [sa, sb] = skyColors(new Date().getHours());
  const defs = `<linearGradient id="${uid}asky" gradientUnits="userSpaceOnUse" x1="0" y1="${-H - 380}" x2="0" y2="0"><stop offset="0" stop-color="${sa}"/><stop offset="1" stop-color="${sb}"/></linearGradient>`;
  let bg = `<rect x="${-BIG}" y="${-BIG}" width="${BIG * 2}" height="${BIG * 2}" fill="url(#${uid}asky)"/>`;
  if (dark) for (let i = 0; i < 45; i++) bg += `<circle cx="${f1((rnd('as' + i) - 0.5) * W * 3)}" cy="${f1(-H - 400 + rnd('at' + i) * 260)}" r="${f1(0.6 + rnd('au' + i))}" fill="#fff" opacity=".8"/>`;
  else for (let i = 0; i < 6; i++) bg += `<ellipse cx="${f1((rnd('ac' + i) - 0.5) * W * 2.6)}" cy="${f1(-H - 300 + rnd('ad' + i) * 100)}" rx="${f1(34 + rnd('ae' + i) * 30)}" ry="11" fill="#fff" opacity=".9"/>`;
  // Tejados del pueblo, con una torre de aguja azul
  const roofs = ['#c0563a', '#d27a4a', '#8c3b2a', '#3f6e8c', '#b5503a', '#5d7a4a'];
  for (const [base, sc, k] of [[-H - 20, 0.8, 0], [-H + 50, 1, 1], [-H + 130, 1.15, 2], [-H + 220, 1.3, 3], [-H + 320, 1.45, 4], [-H + 430, 1.6, 5], [-H + 550, 1.75, 6], [-H + 680, 1.9, 7], [-H + 820, 2, 8]]) {
    for (let x = -W * 1.6, i = 0; x < W * 1.6; i++) {
      const ww = (34 + rnd('rw' + k + i) * 28) * sc, hh = (30 + rnd('rh' + k + i) * 40) * sc;
      const wallc = dark ? '#3a3548' : ['#efe2c8', '#e6d2b0', '#f4ead8'][i % 3], roof = dark ? shade(roofs[i % 6], 0.45) : roofs[i % 6];
      bg += `<rect x="${f1(x)}" y="${f1(base - hh)}" width="${f1(ww)}" height="${f1(hh + 60)}" fill="${wallc}"/>`;
      bg += `<path d="M${f1(x - 3)},${f1(base - hh)} L${f1(x + ww / 2)},${f1(base - hh - ww * 0.55)} L${f1(x + ww + 3)},${f1(base - hh)}Z" fill="${roof}"/>`;
      for (let r = 0; r < 2; r++) bg += `<rect x="${f1(x + ww * 0.2 + r * ww * 0.4)}" y="${f1(base - hh + 8)}" width="${f1(ww * 0.18)}" height="${f1(ww * 0.22)}" fill="${dark ? (rnd('lw' + k + i + r) > 0.4 ? '#ffd36b' : '#2a2638') : '#6f8fa8'}"/>`;
      x += ww + 2;
    }
  }
  // La torre del pueblo
  const [tx, ty] = [W * 0.15, -H - 70];
  bg += `<rect x="${tx - 16}" y="${ty - 90}" width="32" height="160" fill="${dark ? '#3a3548' : '#e6d2b0'}"/><path d="M${tx - 20},${ty - 90} L${tx},${ty - 160} L${tx + 20},${ty - 90}Z" fill="${dark ? '#2a3a5a' : '#3f6e8c'}"/><circle cx="${tx}" cy="${ty - 60}" r="8" fill="${dark ? '#ffd36b' : '#f7efe2'}" stroke="#5a3a22" stroke-width="1.5"/><path d="M${tx},${ty - 160} v-14" stroke="#c9a24a" stroke-width="1.5"/><path d="M${tx},${ty - 174} l10,4 -10,4z" fill="#c0563a"/>`;
  // Paredes de tablas verticales
  const walls = onWalls(N, (id) => {
    let s = `<rect width="${W}" height="${H}" fill="${shade(w, 0.6)}"/>`;
    for (let u = 0, i = 0; u < W; u += 18, i++) {
      const c = shade(w, 0.86 + rnd(id + 'p' + i) * 0.26);
      s += `<rect x="${u + 0.7}" y="0" width="16.6" height="${H}" fill="${c}"/><rect x="${u + 0.7}" y="0" width="2" height="${H}" fill="${shade(c, 1.2)}" opacity=".6"/>`;
      for (let k = 0; k < 3; k++) s += `<path d="M${f1(u + 4 + k * 4)},${f1(rnd(id + 'g' + i + k) * 40)} q2,${f1(H / 3)} -1,${f1(H * 0.8)}" stroke="${shade(c, 0.82)}" stroke-width=".6" fill="none"/>`;
      if (rnd(id + 'k' + i) < 0.3) s += `<ellipse cx="${u + 9}" cy="${f1(20 + rnd(id + 'kv' + i) * (H - 40))}" rx="2.6" ry="4" fill="${shade(c, 0.65)}"/>`;
      s += `<circle cx="${u + 9}" cy="12" r=".9" fill="#3a2a20"/><circle cx="${u + 9}" cy="${H - 12}" r=".9" fill="#3a2a20"/>`;
    }
    s += `<rect width="${W}" height="10" fill="${beam}"/><rect y="10" width="${W}" height="2" fill="#000" opacity=".25"/>`;
    for (let i = 0; i < W / 140; i++) s += ivy(40 + i * 140 + rnd(id + 'iv' + i) * 50, 10, 30 + rnd(id + 'il' + i) * 50, id + 'iv' + i);
    return s;
  });
  // El hastial: la pared del fondo sigue hacia arriba en triángulo, bajo las dos aguas del tejado
  const GH = Math.round(W * 0.36);
  let back3d = `<defs><clipPath id="${uid}gable"><path d="M0,${GH} L${W / 2},0 L${W},${GH}Z"/></clipPath></defs>`;
  let g = `<rect width="${W}" height="${GH}" fill="${shade(w, 0.55)}"/>`;
  for (let u = 0, i = 0; u < W; u += 18, i++) {
    const c = shade(w, 0.8 + rnd('gp' + i) * 0.24);
    g += `<rect x="${u + 0.7}" y="0" width="16.6" height="${GH}" fill="${c}"/><rect x="${u + 0.7}" y="0" width="2" height="${GH}" fill="${shade(c, 1.2)}" opacity=".5"/>`;
  }
  const rx = W / 2, ry = GH * 0.55;
  g += `<circle cx="${rx}" cy="${ry}" r="24" fill="${beam}"/><circle cx="${rx}" cy="${ry}" r="19" fill="${dark ? '#26305a' : '#bfe3f2'}"/>`
    + (dark ? `<circle cx="${rx + 6}" cy="${ry - 6}" r="5" fill="#fbefcf"/>` : `<ellipse cx="${rx - 5}" cy="${ry - 4}" rx="9" ry="4" fill="#fff" opacity=".85"/>`)
    + `<path d="M${rx - 19},${ry} h38 M${rx},${ry - 19} v38" stroke="${beam}" stroke-width="2.4"/>`;
  g += `<rect y="${GH - 6}" width="${W}" height="6" fill="${beam}"/>`;
  back3d += `<g transform="${faceY(0.01, 0, H + GH)}"><g clip-path="url(#${uid}gable)">${g}</g>`
    + `<path d="M-10,${GH + 4} L${W / 2},-4 L${W + 10},${GH + 4}" stroke="${beam}" stroke-width="10" fill="none" stroke-linejoin="round"/>`
    + `<path d="M-10,${GH + 1} L${W / 2},-7 L${W + 10},${GH + 1}" stroke="${shade(beam, 1.5)}" stroke-width="1.6" fill="none" opacity=".6"/>`
    + `<path d="M${W / 2},${GH - 6} V-4" stroke="${beam}" stroke-width="8"/></g>`;
  // Tejas por fuera del hastial
  const rtile = dark ? '#5a302a' : '#b5503a';
  back3d += `<g transform="${faceY(0, 0, H + GH)}"><path d="M-22,${GH + 12} L${W / 2},-16 L${W + 22},${GH + 12} L${W + 10},${GH + 4} L${W / 2},-4 L-10,${GH + 4}Z" fill="${rtile}"/><path d="M-22,${GH + 12} L${W / 2},-16 L${W + 22},${GH + 12}" stroke="${shade(rtile, 0.7)}" stroke-width="2" fill="none"/></g>`;
  let lights = '';
  for (let k = 0; k < 3; k++) back3d += `<g transform="translate(${f1(P(N / 2, 0, H + GH * 0.2)[0] - 36 + k * 36)},${f1(P(N / 2, 0, H + GH * 0.2)[1] + 8)})">${herbs(0, 0, k)}</g>`;
  lights += warmth(N, uid, '#ffb860', 0.17) + hangingLamps('star', N) + swags(N, H - 8, dark, { col: '#ffe7a0', step: 2.2 });
  const fore = (dark ? '' : rays(N, uid, '#fff1c4', 4, 0.24)) + motes(N, N * 2, '#fff3cf');
  return { bg, walls, back3d, lights, fore, defs, cap: beam, noBaseboard: true };
}

// =====================================================================================
// Biblioteca encantada: bóveda azul con arcos dorados, libros que vuelan y velas flotantes
// =====================================================================================
export function vault(room, N, uid, night) {
  const w = room.wall || '#2c4a6b', W = N * 32, gold = '#d9b65a';
  const defs = `<linearGradient id="${uid}vsky" gradientUnits="userSpaceOnUse" x1="0" y1="${-H - 420}" x2="0" y2="${W * 0.4}"><stop offset="0" stop-color="#0e1838"/><stop offset=".6" stop-color="#1e3460"/><stop offset="1" stop-color="#2c4a7a"/></linearGradient>`
    + `<linearGradient id="${uid}vbeam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#cfe6ff" stop-opacity=".32"/><stop offset="1" stop-color="#cfe6ff" stop-opacity="0"/></linearGradient>`;
  let bg = `<rect x="${-BIG}" y="${-BIG}" width="${BIG * 2}" height="${BIG * 2}" fill="url(#${uid}vsky)"/>`;
  for (let i = 0; i < 90; i++) bg += `<circle class="twinkle t${i % 3}" cx="${f1((rnd('vs' + i) - 0.5) * W * 3)}" cy="${f1(-H - 440 + rnd('vt' + i) * 380)}" r="${f1(0.5 + rnd('vu' + i) * 1.2)}" fill="${i % 5 ? '#fff6d6' : '#ffd98a'}" opacity=".9"/>`;
  // Paredes: azul profundo con adornos dorados y zócalo de madera
  const walls = onWalls(N, (id) => {
    let s = `<rect width="${W}" height="${H}" fill="${w}"/>`;
    for (let u = 0; u < W; u += 48) for (let v = 16; v < H - 40; v += 40) {
      const x = u + ((v / 40) % 2 ? 24 : 0);
      s += `<path d="M${x},${v} q6,-10 12,0 q6,10 12,0" stroke="${gold}" stroke-width=".7" fill="none" opacity=".35"/><circle cx="${x + 12}" cy="${v + 6}" r="1.2" fill="${gold}" opacity=".45"/>`;
    }
    s += `<rect y="${H - 40}" width="${W}" height="40" fill="#3a2a22"/>`;
    for (let u = 0; u < W; u += 36) s += `<rect x="${u + 3}" y="${H - 35}" width="30" height="28" rx="2" fill="#4a362a"/><rect x="${u + 3}" y="${H - 35}" width="30" height="28" rx="2" fill="none" stroke="${gold}" stroke-width=".6" opacity=".6"/>`;
    s += `<rect y="${H - 43}" width="${W}" height="4" fill="${gold}" opacity=".85"/><rect width="${W}" height="6" fill="${gold}" opacity=".8"/>`;
    return s;
  });
  // Columnas que suben por encima de las paredes con arcos apuntados (la bóveda)
  const Z = H + 60, step = 2;
  const col = (x, y) => cyl(x, y, 0, 0.13, Z, shade(w, 1.15)) + cyl(x, y, Z - 6, 0.17, 6, gold);
  let back3d = '';
  for (const wall of ['a', 'b']) {
    for (let t = 0; t < N; t += step) {
      const t1 = Math.min(N, t + step), m = (t + t1) / 2;
      const p = (u, z) => (wall === 'b' ? P(u, 0.02, z) : P(0.02, u, z));
      const [ax, ay] = p(t, Z), [bx, by] = p(t1, Z), [mx, my] = p(m, Z + 46), [wx0, wy0] = p(t, H), [wx1, wy1] = p(t1, H);
      // Dentro del arco: la bóveda pintada de azul noche con estrellas doradas y una luna o un sol
      back3d += `<path d="M${wx0},${wy0} L${ax},${ay} Q${ax},${f1(my + 10)} ${mx},${my} Q${bx},${f1(my + 10)} ${bx},${by} L${wx1},${wy1}Z" fill="#16244a"/>`;
      for (let k = 0; k < 7; k++) {
        const [sx, sy] = p(t + 0.25 + rnd(wall + t + 's' + k) * (step - 0.5), H + 6 + rnd(wall + t + 'z' + k) * 44);
        back3d += `<path class="twinkle t${k % 3}" d="M${sx},${f1(sy - 3.5)} L${f1(sx + 1)},${f1(sy - 1)} L${f1(sx + 3.5)},${sy} L${f1(sx + 1)},${f1(sy + 1)} L${sx},${f1(sy + 3.5)} L${f1(sx - 1)},${f1(sy + 1)} L${f1(sx - 3.5)},${sy} L${f1(sx - 1)},${f1(sy - 1)}Z" fill="${gold}"/>`;
      }
      const [rx, ry] = p(m, H + 30);
      back3d += (Math.round(t / step) + (wall === 'a' ? 1 : 0)) % 2
        ? `<circle cx="${rx}" cy="${ry}" r="11" fill="${gold}"/><circle cx="${f1(rx + 5)}" cy="${f1(ry - 3)}" r="9.5" fill="#16244a"/>`
        : `<circle cx="${rx}" cy="${ry}" r="7" fill="${gold}"/>` + Array.from({ length: 8 }, (_, k) => { const a = (k * Math.PI) / 4; return `<path d="M${f1(rx + Math.cos(a) * 9)},${f1(ry + Math.sin(a) * 9)} L${f1(rx + Math.cos(a) * 13)},${f1(ry + Math.sin(a) * 13)}" stroke="${gold}" stroke-width="1.6"/>`; }).join('');
      back3d += `<path d="M${ax},${ay} Q${ax},${f1(my + 10)} ${mx},${my} Q${bx},${f1(my + 10)} ${bx},${by}" stroke="${gold}" stroke-width="3" fill="none"/>`;
    }
  }
  const cols = [];
  for (let t = 0; t <= N; t += step) { cols.push([Math.min(t, N - 0.15), 0.02]); if (t) cols.push([0.02, Math.min(t, N - 0.15)]); }
  cols.sort((p, q) => p[0] + p[1] - (q[0] + q[1])).forEach(([x, y]) => { back3d += col(x, y); });
  // Libros que vuelan y velas flotantes
  let lights = warmth(N, uid, '#ffc070', 0.12);
  const bookCols = ['#8c3b3b', '#3f6e8c', '#6b7d4a', '#a0773f', '#5d4a7a', '#2f5d50'];
  for (let i = 0; i < Math.round(N * 1.3); i++) {
    const [x, y] = P(0.8 + rnd('bx' + i) * (N - 1.6), 0.8 + rnd('by' + i) * (N - 1.6), 150 + rnd('bz' + i) * 90);
    const c = bookCols[i % 6], k = 0.8 + rnd('bk' + i) * 0.5, rot = (rnd('br' + i) - 0.5) * 30;
    lights += `<g class="float" style="animation-delay:-${f1(rnd('bd' + i) * 4)}s"><g transform="translate(${x},${y}) rotate(${f1(rot)}) scale(${f1(k)})">`
      + `<circle r="16" fill="#cfe6ff" opacity=".12"/><path d="M0,2 L-13,-3 L-13,-6 L0,-1 L13,-6 L13,-3Z" fill="${c}"/>`
      + `<path d="M0,-1 L-12,-6 Q-6,-11 0,-6Z" fill="#f4ead6"/><path d="M0,-1 L12,-6 Q6,-11 0,-6Z" fill="#ece0c8"/>`
      + `<path d="M0,-6 Q5,-14 11,-9" stroke="#f4ead6" stroke-width="1.2" fill="none" opacity=".8"/></g></g>`;
    if (i % 2 === 0) lights += `<circle class="twinkle t${i % 3}" cx="${f1(x + 14)}" cy="${f1(y + 8)}" r="1.3" fill="#fff6c8"/><circle class="twinkle t${(i + 1) % 3}" cx="${f1(x + 22)}" cy="${f1(y + 15)}" r=".9" fill="#fff6c8"/>`;
  }
  for (let i = 0; i < N; i++) {
    const [x, y] = P(0.8 + rnd('cx' + i) * (N - 1.6), 0.8 + rnd('cy' + i) * (N - 1.6), 170 + rnd('cz' + i) * 60);
    const hh = 9 + rnd('ch' + i) * 7;
    lights += `<g class="float" style="animation-delay:-${f1(rnd('cd' + i) * 4)}s"><circle cx="${x}" cy="${f1(y - hh - 4)}" r="13" fill="url(#glow)"/><rect x="${x - 2}" y="${f1(y - hh)}" width="4" height="${f1(hh)}" rx="1" fill="#f3ead8"/><path class="flame" d="M${x},${f1(y - hh - 1)} q-2.4,-3.4 0,-7.4 q2.4,4 0,7.4 Z" fill="#ffb84d"/></g>`;
  }
  const [cx] = P(N / 2, N / 2, 0);
  const fore = `<path class="ray" d="M${f1(cx - 30)},${-H - 120} h60 L${f1(cx + 120)},${f1(W * 0.5)} h-300 Z" fill="url(#${uid}vbeam)"/>` + motes(N, N * 2.2, '#dff0ff', [40, 260]);
  return { bg, walls, back3d, lights, fore, defs, cap: gold, noBaseboard: true };
}

// =====================================================================================
// Balda alta y galería de libros: llenan la parte de arriba de las paredes (por encima de las estanterías)
// =====================================================================================
const BOOKC = ['#8c3b3b', '#3f6e8c', '#6b7d4a', '#a0773f', '#5d4a7a', '#2f5d50', '#b5893f', '#7a2e4a', '#c9733a', '#4a5a7a'];
const inGap = (gaps, u0, u1) => gaps.some(([g0, g1]) => u0 < g1 && u1 > g0);

// Un objeto pequeño apoyado en la balda (u = izquierda, v = la balda); devuelve [svg, ancho]
function shelfThing(kind, u, v, seed, dark) {
  let s = '', w = 0;
  if (kind === 'books') {
    const n = 4 + Math.floor(rnd(seed + 'n') * 5);
    for (let i = 0; i < n; i++) {
      const bw = 4 + Math.round(rnd(seed + 'w' + i) * 2), bh = 13 + Math.round(rnd(seed + 'h' + i) * 9), c = BOOKC[Math.floor(rnd(seed + 'c' + i) * BOOKC.length)];
      s += `<rect x="${f1(u + w)}" y="${v - bh}" width="${bw}" height="${bh}" fill="${c}"/><rect x="${f1(u + w)}" y="${v - bh + 3}" width="${bw}" height="1.2" fill="#e9c65a" opacity=".7"/><rect x="${f1(u + w)}" y="${v - bh}" width="1" height="${bh}" fill="#fff" opacity=".18"/>`;
      w += bw + 0.6;
    }
    if (rnd(seed + 'l') > 0.5) { const c = BOOKC[Math.floor(rnd(seed + 'lc') * 10)]; s += `<rect x="${f1(u + w + 1)}" y="${v - 18}" width="5" height="18" fill="${c}" transform="rotate(18 ${f1(u + w + 6)} ${v})"/>`; w += 9; }
  } else if (kind === 'pot') {
    w = 14;
    s += ivy(u + 3, v + 2, 18 + rnd(seed + 'a') * 26, seed + 'a') + ivy(u + 11, v + 2, 12 + rnd(seed + 'b') * 22, seed + 'b');
    s += `<path d="M${u + 1},${v - 10} h12 l-2,10 h-8z" fill="#b8643a"/><rect x="${u}" y="${v - 11}" width="14" height="3" rx="1" fill="#c9733a"/>`;
    for (let i = 0; i < 6; i++) s += `<ellipse cx="${f1(u + 2 + rnd(seed + 'x' + i) * 10)}" cy="${f1(v - 12 - rnd(seed + 'y' + i) * 6)}" rx="3.4" ry="2.4" fill="${['#5d9a55', '#4f8a4b', '#7fb86a'][i % 3]}"/>`;
  } else if (kind === 'jar') {
    w = 11;
    s += `<rect x="${u}" y="${v - 15}" width="11" height="15" rx="3" fill="#cfe8e6" opacity=".55"/><rect x="${u + 1.5}" y="${v - 18}" width="8" height="3.5" rx="1" fill="#a0703f"/>`;
    for (let i = 0; i < 3; i++) { const x = f1(u + 2.5 + i * 3), y = f1(v - 4 - rnd(seed + i) * 8); s += `<circle cx="${x}" cy="${y}" r="5" fill="url(#glow)" opacity="${dark ? 1 : 0.6}"/><circle class="twinkle t${i}" cx="${x}" cy="${y}" r="1.2" fill="#ffe7a0"/>`; }
    s += `<rect x="${u + 1.5}" y="${v - 13}" width="1.6" height="9" rx=".8" fill="#fff" opacity=".6"/>`;
  } else if (kind === 'plate') {
    w = 20; const c = ['#3f6e8c', '#8c3b3b', '#5d7a4a'][Math.floor(rnd(seed) * 3)];
    s += `<circle cx="${u + 10}" cy="${v - 10}" r="10" fill="#f4ede0"/><circle cx="${u + 10}" cy="${v - 10}" r="10" fill="none" stroke="${c}" stroke-width="1.6"/><circle cx="${u + 10}" cy="${v - 10}" r="5.5" fill="none" stroke="${c}" stroke-width=".8" stroke-dasharray="2 1.6"/><rect x="${u + 3}" y="${v - 2}" width="14" height="2" fill="#6b4a33"/>`;
  } else if (kind === 'candle') {
    w = 10; const hh = 8 + Math.round(rnd(seed) * 8);
    s += `<circle cx="${u + 5}" cy="${v - hh - 4}" r="11" fill="url(#glow)" opacity="${dark ? 1 : 0.55}"/><rect x="${u + 3}" y="${v - hh}" width="4" height="${hh}" rx="1" fill="#f3ead8"/><path class="flame" d="M${u + 5},${v - hh - 1} q-2.2,-3.2 0,-6.6 q2.2,3.6 0,6.6Z" fill="#ffb84d"/><ellipse cx="${u + 5}" cy="${v - 1}" rx="5" ry="1.6" fill="#c9a24a"/>`;
  } else if (kind === 'bottle') {
    w = 10; const c = ['#7a5a9e', '#2f8a6a', '#b23a4a', '#3f6e8c', '#c9a24a'][Math.floor(rnd(seed) * 5)];
    s += `<circle cx="${u + 5}" cy="${v - 6}" r="5.5" fill="${c}" opacity=".85"/><rect x="${u + 3.6}" y="${v - 17}" width="2.8" height="7" fill="${c}" opacity=".85"/><rect x="${u + 3.2}" y="${v - 19}" width="3.6" height="2.4" fill="#8a5a3b"/><circle cx="${u + 3.4}" cy="${v - 8}" r="1.4" fill="#fff" opacity=".5"/>`;
    if (dark) s += `<circle cx="${u + 5}" cy="${v - 6}" r="9" fill="${c}" opacity=".25"/>`;
  } else if (kind === 'mug') {
    w = 12;
    s += `<rect x="${u}" y="${v - 10}" width="9" height="10" rx="1.4" fill="#a0703f"/><rect x="${u}" y="${v - 10}" width="9" height="2" fill="#f4ede0"/><path d="M${u + 9},${v - 8} q4,0 4,3 q0,3 -4,3" stroke="#a0703f" stroke-width="1.6" fill="none"/>`;
  } else if (kind === 'clock') {
    w = 16;
    s += `<path d="M${u},${v} v-12 q8,-12 16,0 v12z" fill="#7a4f2e"/><circle cx="${u + 8}" cy="${v - 10}" r="5" fill="#f4ede0"/><path d="M${u + 8},${v - 10} v-3.4 M${u + 8},${v - 10} h2.6" stroke="#3a2a20" stroke-width=".8"/>`;
  } else if (kind === 'frame') {
    w = 16; const c = ['#6f9e5c', '#3f6e8c', '#c9733a', '#c25b7a'][Math.floor(rnd(seed) * 4)];
    s += `<rect x="${u}" y="${v - 20}" width="15" height="19" fill="#c9a24a" transform="rotate(-6 ${u} ${v})"/><rect x="${u + 2}" y="${v - 18}" width="11" height="15" fill="${c}" transform="rotate(-6 ${u} ${v})"/>`;
  }
  return [s, w];
}
// Balda larga con cosas encima. v = altura de la balda (coordenadas de pared)
export function ledge(W, v, id, set, { wood = '#7a4f2e', gaps = [], dark = false } = {}) {
  let s = '', things = '';
  // La balda va por tramos, saltando los huecos de cuadros y ventanas
  const segs = [];
  let start = 0;
  for (let u = 0; u <= W; u += 4) {
    const blocked = u >= W || inGap(gaps, u, u + 4);
    if (blocked) { if (u - start > 30) segs.push([start, u]); start = u + 4; }
  }
  for (const [u0, u1] of segs) {
    s += `<rect x="${u0}" y="${v}" width="${u1 - u0}" height="5" fill="${wood}"/><rect x="${u0}" y="${v}" width="${u1 - u0}" height="1.4" fill="${shade(wood, 1.4)}"/><rect x="${u0}" y="${v + 5}" width="${u1 - u0}" height="3" fill="#000" opacity=".16"/>`;
    for (let u = u0 + 14; u < u1 - 6; u += 60) s += `<path d="M${u},${v + 5} v9 l7,-9z" fill="${shade(wood, 0.8)}"/>`;
    for (let u = u0 + 6, i = 0; u < u1 - 12; i++) {
      const kind = set[Math.floor(rnd(id + 'k' + i + u0) * set.length)];
      const [svg, w] = shelfThing(kind, u, v, id + kind + i + u0, dark);
      if (u + w > u1 - 4) break;
      things += svg;
      u += w + 5 + rnd(id + 'g' + i) * 10;
    }
  }
  return s + things;
}
// Galería: una franja de libros arriba de la pared con barandilla dorada (bibliotecas grandes)
export function gallery(W, v0, id, { wood = '#4a2e1e', rail = '#d9b65a', gaps = [] } = {}) {
  let s = '';
  const rows = 2, rh = 24;
  for (let u0 = 0; u0 < W; u0 += 64) {
    if (inGap(gaps, u0, u0 + 64)) continue;
    s += `<rect x="${u0}" y="${v0}" width="64" height="${rows * rh + 8}" fill="${shade(wood, 0.6)}"/>`;
    for (let r = 0; r < rows; r++) {
      const vb = v0 + 4 + (r + 1) * rh;
      for (let u = u0 + 4, i = 0; u < u0 + 58; i++) {
        const bw = 4 + Math.round(rnd(id + u0 + r + 'w' + i) * 2), bh = 15 + Math.round(rnd(id + u0 + r + 'h' + i) * 6);
        if (u + bw > u0 + 60) break;
        s += `<rect x="${u}" y="${vb - bh}" width="${bw}" height="${bh}" fill="${BOOKC[Math.floor(rnd(id + u0 + r + 'c' + i) * 10)]}"/><rect x="${u}" y="${vb - bh + 3}" width="${bw}" height="1" fill="#e9c65a" opacity=".6"/>`;
        u += bw + 0.6;
      }
      s += `<rect x="${u0}" y="${vb}" width="64" height="3" fill="${wood}"/>`;
    }
    s += `<rect x="${u0}" y="${v0}" width="4" height="${rows * rh + 8}" fill="${wood}"/><rect x="${u0 + 60}" y="${v0}" width="4" height="${rows * rh + 8}" fill="${wood}"/><rect x="${u0}" y="${v0}" width="64" height="4" fill="${shade(wood, 1.2)}"/>`;
    // Barandilla delante
    const rv = v0 + rows * rh + 8;
    s += `<rect x="${u0}" y="${rv - 12}" width="64" height="2" fill="${rail}"/>` + Array.from({ length: 8 }, (_, k) => `<rect x="${u0 + 4 + k * 8}" y="${rv - 12}" width="1.4" height="12" fill="${rail}"/>`).join('') + `<rect x="${u0}" y="${rv}" width="64" height="4" fill="${shade(wood, 0.8)}"/>`;
  }
  return s;
}
