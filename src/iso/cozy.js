// Salas acogedoras de estilo ilustrado: luz dorada, lucecitas, plantas que cuelgan y mucha madera.
//   cozy     → Rincón acogedor (yeso cálido, zócalo de madera, guirnaldas y cestas de plantas)
//   hobbit   → Casa hobbit (bajo una colina, vigas curvas, hierbas secas, luz de tarde)
//   nest     → Árbol nido (dentro de un árbol gigante: corteza, ramas con flores, farolillos y luz que brilla)
//   attic    → Buhardilla (tablas de madera, vigas del tejado, estrella colgante y el pueblo al fondo)
//   vault    → Biblioteca encantada (bóveda azul con arcos dorados, libros que vuelan y velas flotantes)
import { WALL_H as H, proj, f1, shade, cyl, hashFrac as rnd, skyColors } from './geom.js';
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
  for (const [y0, col, k] of [[-H - 60, dark ? '#24391f' : '#b5d98a', 0], [-H + 10, dark ? '#2c4626' : '#8fc265', 1]]) {
    for (let i = -3; i <= 3; i++) bg += `<ellipse cx="${f1(i * W * 0.55 + rnd('hh' + k + i) * 60)}" cy="${f1(y0 + 40)}" rx="${f1(W * 0.42)}" ry="${f1(60 + rnd('hr' + k + i) * 30)}" fill="${col}"/>`;
  }
  const [hx, hy] = P(N * 0.3, N * 0.3, H);
  let s0 = '';
  // La colina: ancha y suave, la sala queda metida dentro
  const HX = W * 2.3, HY = H + 150, hcy = hy + H * 0.9;
  bg += `<ellipse cx="${hx}" cy="${f1(hcy)}" rx="${f1(HX)}" ry="${f1(HY)}" fill="url(#${uid}hill)"/>`;
  // Ventanitas redondas y una puerta redonda verde en la ladera
  for (const [dx, k] of [[-1.25, 0], [1.3, 1], [-1.75, 2], [1.8, 3]]) {
    const x = hx + dx * W, y = hcy - Math.sqrt(Math.max(0, 1 - (dx * W / HX) ** 2)) * HY + 60 + (k > 1 ? 40 : 0);
    if (k === 0) s0 += `<circle cx="${f1(x)}" cy="${f1(y)}" r="22" fill="#6b4426"/><circle cx="${f1(x)}" cy="${f1(y)}" r="18" fill="#3f7a4a"/><circle cx="${f1(x)}" cy="${f1(y)}" r="3" fill="#e9c65a"/><path d="M${f1(x - 18)},${f1(y)} h36 M${f1(x)},${f1(y - 18)} v36" stroke="#2f5d3a" stroke-width="1"/><rect x="${f1(x - 30)}" y="${f1(y + 18)}" width="60" height="5" rx="2" fill="#a39a8d"/>`;
    else s0 += `<circle cx="${f1(x)}" cy="${f1(y)}" r="11" fill="#6b4426"/><circle cx="${f1(x)}" cy="${f1(y)}" r="8" fill="${dark ? '#ffd36b' : '#cfe8f2'}"/><path d="M${f1(x - 8)},${f1(y)} h16 M${f1(x)},${f1(y - 8)} v16" stroke="#6b4426" stroke-width="1.4"/>`;
  }
  // Hierba, flores y piedrecitas por toda la ladera
  for (let i = 0; i < 260; i++) {
    const x = hx + (rnd('lx' + i) - 0.5) * HX * 1.9, y = hcy - HY * 0.95 + rnd('ly' + i) * HY * 1.4;
    if (((x - hx) / HX) ** 2 + ((y - hcy) / HY) ** 2 > 0.92) continue;
    if (i % 5 === 0) bg += `<circle cx="${f1(x)}" cy="${f1(y)}" r="2" fill="${['#f7d36a', '#f29ab0', '#ffffff', '#c9a6f0', '#e8564a'][(i / 5 | 0) % 5]}"/>`;
    else bg += `<path d="M${f1(x)},${f1(y)} l-2,-6 M${f1(x)},${f1(y)} l1,-7 M${f1(x)},${f1(y)} l3,-5" stroke="${dark ? '#2f4a2a' : i % 2 ? '#5f9a3f' : '#8cc265'}" stroke-width="1.1"/>`;
  }
  bg += s0;
  for (let i = 0; i < 140; i++) {
    const a = Math.PI * (1.12 + rnd('ga' + i) * 0.76), x = hx + Math.cos(a) * HX, y = hcy + Math.sin(a) * HY;
    bg += `<path d="M${f1(x)},${f1(y)} l-2,-7 M${f1(x)},${f1(y)} l1,-8 M${f1(x)},${f1(y)} l3,-6" stroke="${dark ? '#3c5a34' : '#5f9a3f'}" stroke-width="1.2"/>`;
    if (i % 4 === 0) bg += `<circle cx="${f1(x + 2)}" cy="${f1(y - 6)}" r="2" fill="${['#f7d36a', '#f29ab0', '#ffffff', '#c9a6f0'][i % 4]}"/>`;
  }
  const [cx, cy] = P(N * 0.75, -0.4, H + 90);
  bg += `<rect x="${cx - 7}" y="${cy}" width="14" height="40" fill="#8a7a6a"/><rect x="${cx - 9}" y="${cy - 4}" width="18" height="6" fill="#6f6255"/>`;
  for (let i = 0; i < 4; i++) bg += `<circle cx="${f1(cx + 6 + i * 7)}" cy="${f1(cy - 12 - i * 14)}" r="${6 + i * 3}" fill="#f4f1ea" opacity="${0.55 - i * 0.1}"/>`;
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
        const wx = u - step / 2, wy = 26;
        s += `<circle cx="${wx}" cy="${wy}" r="15" fill="${beam}"/><circle cx="${wx}" cy="${wy}" r="12" fill="${dark ? '#1c2448' : '#bfe3f2'}"/>`;
        s += `<path d="M${wx - 12},${wy + 4} Q${wx},${wy - 4} ${wx + 12},${wy + 2} V${wy + 12} H${wx - 12}Z" fill="${dark ? '#24391f' : '#7fbf5a'}"/>`;
        s += `<path d="M${wx - 12},${wy} h24 M${wx},${wy - 12} v24" stroke="${beam}" stroke-width="2"/><circle cx="${wx}" cy="${wy}" r="12.5" fill="none" stroke="${shade(beam, 1.5)}" stroke-width="1"/>`;
        if (dark) s += `<circle cx="${wx + 5}" cy="${wy - 6}" r="2.4" fill="#fbefcf"/>`;
      } else for (let k = 0; k < 2; k++) s += herbs(u - step / 2 - 18 + k * 36, 22 + k * 3, Math.round(u / step) + k);
    }
    return s;
  });
  const post = (x, y) => cyl(x, y, 0, 0.16, H + 4, beam);
  const back3d = post(0.04, 0.04) + post(N - 0.16, 0.04) + post(0.04, N - 0.16);
  const lights = warmth(N, uid, '#ffb860', 0.18) + swags(N, H - 30, dark, { col: '#ffd98a', step: 2 }) + hangingLamps('basket', N);
  const fore = (dark ? '' : rays(N, uid, '#ffe6a8', 3, 0.22)) + motes(N, N * 1.6, '#fff3cf');
  return { bg, walls, back3d, lights, fore, defs, cap: '#4f8a3a', noBaseboard: true };
}

// =====================================================================================
// Árbol nido: dentro de un árbol gigante al atardecer
// =====================================================================================
export function nest(room, N, uid, night) {
  const w = room.wall || '#6b4a30', W = N * 32, dark = isDark(night);
  const sky = dark ? ['#0d0b26', '#1f1846', '#3a2a5e'] : ['#2a2458', '#6a4a7e', '#e39a7a'];
  const defs = `<linearGradient id="${uid}nsky" gradientUnits="userSpaceOnUse" x1="0" y1="${-H - 420}" x2="0" y2="${W * 0.6}"><stop offset="0" stop-color="${sky[0]}"/><stop offset=".55" stop-color="${sky[1]}"/><stop offset="1" stop-color="${sky[2]}"/></linearGradient>`
    + `<linearGradient id="${uid}nbark" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${shade(w, 0.6)}"/><stop offset=".4" stop-color="${shade(w, 1.15)}"/><stop offset=".75" stop-color="${w}"/><stop offset="1" stop-color="${shade(w, 0.55)}"/></linearGradient>`;
  // Fondo: cielo del atardecer, luna, estrellas y árboles gigantes con puntos que brillan
  let bg = `<rect x="${-BIG}" y="${-BIG}" width="${BIG * 2}" height="${BIG * 2}" fill="url(#${uid}nsky)"/>`;
  for (let i = 0; i < 70; i++) bg += `<circle class="twinkle t${i % 3}" cx="${f1((rnd('ns' + i) - 0.5) * W * 3.2)}" cy="${f1(-H - 420 + rnd('nt' + i) * 330)}" r="${f1(0.5 + rnd('nu' + i) * 1.1)}" fill="#fff6d6" opacity=".85"/>`;
  bg += `<circle cx="${f1(W * 0.62)}" cy="${-H - 250}" r="70" fill="#fff3d0" opacity=".07"/><circle cx="${f1(W * 0.62)}" cy="${-H - 250}" r="30" fill="#fbefcf"/><circle cx="${f1(W * 0.62 - 8)}" cy="${-H - 256}" r="5" fill="#ece0bc"/>`;
  for (let i = 0; i < 7; i++) {
    const x = (i - 3) * W * 0.5 + rnd('gt' + i) * 80, top = -H - 120 - rnd('gh' + i) * 160, r = 24 + rnd('gr' + i) * 20;
    const col = dark ? '#120f26' : '#2a1f3e';
    bg += `<path d="M${f1(x - r)},${BIG} C${f1(x - r * 0.6)},${f1(top + 200)} ${f1(x - r * 0.4)},${f1(top + 60)} ${f1(x - r * 0.3)},${f1(top)} L${f1(x + r * 0.3)},${f1(top)} C${f1(x + r * 0.4)},${f1(top + 60)} ${f1(x + r * 0.6)},${f1(top + 200)} ${f1(x + r)},${BIG}Z" fill="${col}"/>`;
    for (let k = 0; k < 5; k++) bg += `<circle cx="${f1(x + (rnd('gc' + i + k) - 0.5) * 170)}" cy="${f1(top - 10 + (rnd('gd' + i + k) - 0.5) * 70)}" r="${f1(34 + rnd('ge' + i + k) * 26)}" fill="${col}"/>`;
    for (let k = 0; k < 9; k++) bg += `<circle class="twinkle t${k % 3}" cx="${f1(x + (rnd('gb' + i + k) - 0.5) * 160)}" cy="${f1(top + rnd('gy' + i + k) * 260)}" r="1.6" fill="${k % 2 ? '#7ff0e0' : '#f2a5e0'}" opacity=".8"/>`;
  }
  // Paredes: corteza viva con vetas, nudos, musgo y venas que brillan
  const walls = onWalls(N, (id) => {
    let s = `<rect width="${W}" height="${H}" fill="${w}"/>`;
    for (let i = 0; i < W / 5; i++) {
      const u = rnd(id + 'v' + i) * W, c = shade(w, rnd(id + 'vc' + i) > 0.5 ? 1.22 : 0.72);
      s += `<path d="M${f1(u)},0 q${f1(rnd(id + 'vq' + i) * 10 - 5)},${f1(H / 3)} ${f1(rnd(id + 'vr' + i) * 8 - 4)},${f1(H * 0.66)} t${f1(rnd(id + 'vt' + i) * 6 - 3)},${f1(H * 0.34)}" stroke="${c}" stroke-width="${f1(0.8 + rnd(id + 'vw' + i) * 1.6)}" fill="none" opacity=".7"/>`;
    }
    for (let i = 0; i < W / 70; i++) {
      const u = 20 + rnd(id + 'k' + i) * (W - 40), v = 20 + rnd(id + 'kv' + i) * (H - 70);
      s += `<ellipse cx="${f1(u)}" cy="${f1(v)}" rx="9" ry="13" fill="${shade(w, 0.62)}"/><ellipse cx="${f1(u)}" cy="${f1(v)}" rx="5" ry="8" fill="${shade(w, 0.42)}"/><path d="M${f1(u - 11)},${f1(v - 16)} q11,16 0,32 M${f1(u + 11)},${f1(v - 16)} q-11,16 0,32" stroke="${shade(w, 1.25)}" stroke-width="1" fill="none" opacity=".6"/>`;
    }
    for (let i = 0; i < W / 90; i++) {
      const u = rnd(id + 'g' + i) * W;
      s += `<path d="M${f1(u)},${H} q${f1(rnd(id + 'gq' + i) * 30 - 15)},-50 ${f1(rnd(id + 'gr' + i) * 20 - 10)},-110 t${f1(rnd(id + 'gt' + i) * 16 - 8)},-60" stroke="#6ff0dc" stroke-width="1.1" fill="none" opacity="${dark ? 0.55 : 0.3}"/>`;
    }
    s += `<path d="M0,${H} V${H - 18} ${Array.from({ length: Math.ceil(W / 14) + 1 }, (_, i) => `Q${i * 14 + 7},${f1(H - 26 - rnd(id + 'm' + i) * 10)} ${i * 14 + 14},${f1(H - 18 - rnd(id + 'n' + i) * 4)}`).join(' ')} V${H} Z" fill="#4f7a3a" opacity=".9"/>`;
    for (let i = 0; i < W / 60; i++) s += ivy(rnd(id + 'iv' + i) * W, 0, 30 + rnd(id + 'il' + i) * 60, id + 'iv' + i);
    return s;
  });
  // Tronco en la esquina, raíces y grandes ramas que se abren por encima con flores
  const [tx, ty] = P(0, 0, 0);
  let back3d = `<path d="M${tx - 58},${ty + 10} C${tx - 40},${ty - 60} ${tx - 30},${ty - H} ${tx - 34},${ty - H - 160} L${tx + 34},${ty - H - 160} C${tx + 30},${ty - H} ${tx + 40},${ty - 60} ${tx + 58},${ty + 10} Z" fill="url(#${uid}nbark)"/>`;
  for (let k = 0; k < 7; k++) back3d += `<path d="M${f1(tx - 30 + k * 10)},${ty} q${f1(rnd('tk' + k) * 10 - 5)},-120 ${f1(rnd('tl' + k) * 8 - 4)},${-H - 150}" stroke="${shade(w, 0.6)}" stroke-width="1.4" fill="none" opacity=".6"/>`;
  for (const [ex, ey] of [[0.25 * N, 0], [0, 0.25 * N], [0.12 * N, 0.04], [0.04, 0.12 * N]]) {
    const [rx, ry] = P(ex, ey, 0);
    back3d += `<path d="M${tx},${ty - 6} Q${f1((tx + rx) / 2)},${f1((ty + ry) / 2 - 18)} ${rx},${ry}" stroke="${shade(w, 0.85)}" stroke-width="7" stroke-linecap="round" fill="none"/>`;
  }
  const branches = [
    [P(0, 0, H + 110), P(N * 0.45, -0.3, H + 210), P(N * 0.95, 0, H + 130)],
    [P(0, 0, H + 110), P(-0.3, N * 0.45, H + 210), P(0, N * 0.95, H + 130)],
    [P(0, 0, H + 140), P(N * 0.25, N * 0.1, H + 260), P(N * 0.55, N * 0.2, H + 230)],
    [P(0, 0, H + 140), P(N * 0.1, N * 0.25, H + 260), P(N * 0.2, N * 0.55, H + 230)],
  ];
  let canopy = '', lights = warmth(N, uid, '#ff9fb0', 0.14);
  const pinks = ['#f2a5b5', '#f7cfd6', '#e0778f', '#fbe3ec', '#e8a7c8'];
  branches.forEach(([a, c, b], bi) => {
    canopy += `<path d="M${a[0]},${a[1]} Q${c[0]},${c[1]} ${b[0]},${b[1]}" stroke="${shade(w, 0.75)}" stroke-width="${bi < 2 ? 16 : 11}" stroke-linecap="round" fill="none"/>`;
    canopy += `<path d="M${a[0]},${f1(a[1] - 3)} Q${c[0]},${f1(c[1] - 3)} ${b[0]},${f1(b[1] - 3)}" stroke="${shade(w, 1.2)}" stroke-width="3" stroke-linecap="round" fill="none" opacity=".6"/>`;
    // Racimos de flores (sombra, flores y brillos) con alguna hoja
    for (let k = 0; k < 11; k++) {
      const [x0, y0] = bez(a, c, b, 0.25 + rnd('bt' + bi + k) * 0.8);
      const x = x0 + (rnd('bx' + bi + k) - 0.5) * 44, y = y0 + (rnd('by' + bi + k) - 0.65) * 34;
      canopy += `<ellipse cx="${f1(x + 2)}" cy="${f1(y + 4)}" rx="15" ry="10" fill="#b0506e" opacity=".55"/>`;
      for (let j = 0; j < 9; j++) canopy += `<circle cx="${f1(x + (rnd('fx' + bi + k + j) - 0.5) * 26)}" cy="${f1(y + (rnd('fy' + bi + k + j) - 0.5) * 16)}" r="${f1(3.5 + rnd('fr' + bi + k + j) * 3.5)}" fill="${pinks[(j + k) % 5]}"/>`;
      for (let j = 0; j < 3; j++) canopy += `<circle cx="${f1(x + (rnd('wx' + bi + k + j) - 0.5) * 20)}" cy="${f1(y - 3 + (rnd('wy' + bi + k + j) - 0.5) * 10)}" r="1.4" fill="#fff6fa"/>`;
      if (k % 3 === 0) canopy += `<ellipse cx="${f1(x - 12)}" cy="${f1(y + 6)}" rx="6" ry="3" fill="#5d9a55" transform="rotate(-25 ${f1(x - 12)} ${f1(y + 6)})"/>`;
    }
    // Lucecitas a lo largo de la rama y un farolillo colgando
    for (let k = 1; k < 12; k++) {
      const [x, y] = bez(a, c, b, k / 12);
      lights += `<circle cx="${f1(x)}" cy="${f1(y + 8 + Math.sin(k * 1.7) * 5)}" r="7" fill="url(#glow)" opacity="${dark ? 1 : 0.7}"/><circle class="twinkle t${k % 3}" cx="${f1(x)}" cy="${f1(y + 8 + Math.sin(k * 1.7) * 5)}" r="1.9" fill="#ffe7a0"/>`;
    }
    const [lx, ly] = bez(a, c, b, 0.62), len = 40 + bi * 14;
    lights += `<path d="M${f1(lx)},${f1(ly)} v${len}" stroke="#3a2a20" stroke-width=".8"/><circle cx="${f1(lx)}" cy="${f1(ly + len + 9)}" r="26" fill="url(#glow)"/>`
      + `<ellipse cx="${f1(lx)}" cy="${f1(ly + len + 9)}" rx="9" ry="10.5" fill="#fbe3c4"/><ellipse cx="${f1(lx)}" cy="${f1(ly + len + 9)}" rx="9" ry="10.5" fill="url(#cshade)"/>`
      + `<circle cx="${f1(lx - 2)}" cy="${f1(ly + len + 7)}" r="2.6" fill="#f2a5b5"/><circle cx="${f1(lx + 3)}" cy="${f1(ly + len + 11)}" r="2" fill="#e0778f"/>`
      + `<rect x="${f1(lx - 3)}" y="${f1(ly + len - 2)}" width="6" height="2.4" fill="#3a2a20"/><rect x="${f1(lx - 3)}" y="${f1(ly + len + 19)}" width="6" height="2.4" fill="#3a2a20"/>`;
  });
  back3d += canopy;
  // Setas y plantas que brillan al pie de las paredes
  for (let i = 0; i < N * 2; i++) {
    const t = 0.6 + rnd('gm' + i) * (N - 1.2), onB = i % 2 === 0;
    const [x, y] = onB ? P(t, 0.15, 0) : P(0.15, t, 0);
    const col = i % 3 ? '#6ff0dc' : '#c08af0';
    lights += `<circle cx="${x}" cy="${f1(y - 6)}" r="12" fill="${col}" opacity=".18"/><path d="M${x},${y} v-7" stroke="#d8f4ee" stroke-width="1.6"/><ellipse cx="${x}" cy="${f1(y - 8)}" rx="5" ry="3" fill="${col}"/>`;
  }
  let fore = '';
  for (let i = 0; i < 8; i++) fore += `<ellipse class="petal" style="animation-delay:-${f1(i * 1.2)}s" cx="${f1((rnd('pe' + i) - 0.5) * W)}" cy="${f1(-H + rnd('pf' + i) * 120)}" rx="2.2" ry="1.3" fill="${pinks[i % 5]}"/>`;
  for (let i = 0; i < N * 2; i++) {
    const [x, y] = P(0.5 + rnd('sx' + i) * (N - 1), 0.5 + rnd('sy' + i) * (N - 1), 30 + rnd('sz' + i) * 150);
    lights += `<g class="firefly" style="animation-delay:-${f1(rnd('sd' + i) * 6)}s"><circle cx="${x}" cy="${y}" r="6" fill="${i % 2 ? '#6ff0dc' : '#f2a5e0'}" opacity=".25"/><circle cx="${x}" cy="${y}" r="1.4" fill="#e8fffb"/></g>`;
  }
  return { bg, walls, back3d, lights, fore, defs, cap: shade(w, 0.8), noBaseboard: true };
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
  for (const [base, sc, k] of [[-H - 20, 0.8, 0], [-H + 50, 1, 1]]) {
    for (let x = -W * 1.6, i = 0; x < W * 1.6; i++) {
      const ww = (34 + rnd('rw' + k + i) * 28) * sc, hh = (30 + rnd('rh' + k + i) * 40) * sc;
      const wallc = dark ? '#3a3548' : ['#efe2c8', '#e6d2b0', '#f4ead8'][i % 3], roof = dark ? shade(roofs[i % 6], 0.45) : roofs[i % 6];
      bg += `<rect x="${f1(x)}" y="${f1(base - hh)}" width="${f1(ww)}" height="${f1(hh + 60)}" fill="${wallc}"/>`;
      bg += `<path d="M${f1(x - 3)},${f1(base - hh)} L${f1(x + ww / 2)},${f1(base - hh - ww * 0.55)} L${f1(x + ww + 3)},${f1(base - hh)}Z" fill="${roof}"/>`;
      for (let r = 0; r < 2; r++) bg += `<rect x="${f1(x + ww * 0.2 + r * ww * 0.4)}" y="${f1(base - hh + 8)}" width="${f1(ww * 0.18)}" height="${f1(ww * 0.22)}" fill="${dark ? (rnd('lw' + k + i + r) > 0.4 ? '#ffd36b' : '#2a2638') : '#6f8fa8'}"/>`;
      x += ww + 2;
    }
  }
  // Debajo, el tejado de nuestra propia casa (estamos en la buhardilla)
  const tile = dark ? '#4a2a26' : '#a5482f';
  bg += `<defs><pattern id="${uid}tiles" width="22" height="12" patternUnits="userSpaceOnUse"><rect width="22" height="12" fill="${shade(tile, 0.75)}"/><path d="M0,0 h22 v8 q-5.5,5 -11,0 q-5.5,5 -11,0z" fill="${tile}"/><path d="M1,2 h9" stroke="${shade(tile, 1.3)}" stroke-width="1" opacity=".5"/></pattern></defs>`;
  bg += `<rect x="${-BIG}" y="${-H + 95}" width="${BIG * 2}" height="${BIG}" fill="url(#${uid}tiles)"/><rect x="${-BIG}" y="${-H + 92}" width="${BIG * 2}" height="5" fill="${shade(tile, 0.6)}"/>`;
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
  // Vigas del tejado: suben desde lo alto de las paredes hacia dentro, con hierbas colgando
  const R = N * 0.42, Z = H + 120;
  const beamLine = (a, b, wd = 8) => `<path d="M${a[0]},${a[1]} L${b[0]},${b[1]}" stroke="${beam}" stroke-width="${wd}" stroke-linecap="square"/><path d="M${a[0]},${f1(a[1] - wd / 2 + 1)} L${b[0]},${f1(b[1] - wd / 2 + 1)}" stroke="${shade(beam, 1.5)}" stroke-width="1.4" opacity=".6"/>`;
  let back3d = '', lights = '';
  for (let t = 0.5; t < N; t += 1.6) {
    back3d += beamLine(P(t, 0, H), P(t, R, Z)) + beamLine(P(0, t, H), P(R, t, Z));
  }
  back3d += beamLine(P(0, R, Z), P(N, R, Z), 10) + beamLine(P(R, 0, Z), P(R, N, Z), 10);
  for (let t = 1, k = 0; t < N; t += 1.3, k++) {
    for (const [x, y] of [[t, R], [R, t]]) {
      if (Math.abs(x - R) < 0.5 && Math.abs(y - R) < 0.5) continue;
      const [hx, hy] = P(x, y, Z);
      back3d += `<g transform="translate(${f1(hx)},${f1(hy + 14)})">${herbs(0, 0, k)}</g>`;
    }
  }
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
  const Z = H + 120, step = 2;
  const col = (x, y) => cyl(x, y, 0, 0.13, Z, shade(w, 1.15)) + cyl(x, y, Z - 6, 0.17, 6, gold);
  let back3d = '';
  for (const wall of ['a', 'b']) {
    for (let t = 0; t < N; t += step) {
      const t1 = Math.min(N, t + step), m = (t + t1) / 2;
      const p = (u, z) => (wall === 'b' ? P(u, 0.02, z) : P(0.02, u, z));
      const [ax, ay] = p(t, Z), [bx, by] = p(t1, Z), [mx, my] = p(m, Z + 70), [wx0, wy0] = p(t, H), [wx1, wy1] = p(t1, H);
      // Lo que queda dentro del arco: cielo de la bóveda con un rosetón
      back3d += `<path d="M${wx0},${wy0} L${ax},${ay} Q${ax},${f1(my + 10)} ${mx},${my} Q${bx},${f1(my + 10)} ${bx},${by} L${wx1},${wy1}Z" fill="${shade(w, 0.75)}"/>`;
      const [rx, ry] = p(m, H + 60);
      back3d += `<circle cx="${rx}" cy="${ry}" r="16" fill="#9ec8f0" opacity=".55"/><circle cx="${rx}" cy="${ry}" r="16" fill="none" stroke="${gold}" stroke-width="2"/>`;
      for (let k = 0; k < 6; k++) { const a = (k * Math.PI) / 3; back3d += `<path d="M${rx},${ry} l${f1(Math.cos(a) * 16)},${f1(Math.sin(a) * 16)}" stroke="${gold}" stroke-width="1"/>`; }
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
    const [x, y] = P(0.8 + rnd('bx' + i) * (N - 1.6), 0.8 + rnd('by' + i) * (N - 1.6), 170 + rnd('bz' + i) * 110);
    const c = bookCols[i % 6], k = 0.8 + rnd('bk' + i) * 0.5, rot = (rnd('br' + i) - 0.5) * 30;
    lights += `<g class="float" style="animation-delay:-${f1(rnd('bd' + i) * 4)}s"><g transform="translate(${x},${y}) rotate(${f1(rot)}) scale(${f1(k)})">`
      + `<circle r="16" fill="#cfe6ff" opacity=".12"/><path d="M0,2 L-13,-3 L-13,-6 L0,-1 L13,-6 L13,-3Z" fill="${c}"/>`
      + `<path d="M0,-1 L-12,-6 Q-6,-11 0,-6Z" fill="#f4ead6"/><path d="M0,-1 L12,-6 Q6,-11 0,-6Z" fill="#ece0c8"/>`
      + `<path d="M0,-6 Q5,-14 11,-9" stroke="#f4ead6" stroke-width="1.2" fill="none" opacity=".8"/></g></g>`;
    if (i % 2 === 0) lights += `<circle class="twinkle t${i % 3}" cx="${f1(x + 14)}" cy="${f1(y + 8)}" r="1.3" fill="#fff6c8"/><circle class="twinkle t${(i + 1) % 3}" cx="${f1(x + 22)}" cy="${f1(y + 15)}" r=".9" fill="#fff6c8"/>`;
  }
  for (let i = 0; i < N; i++) {
    const [x, y] = P(0.8 + rnd('cx' + i) * (N - 1.6), 0.8 + rnd('cy' + i) * (N - 1.6), 200 + rnd('cz' + i) * 70);
    const hh = 9 + rnd('ch' + i) * 7;
    lights += `<g class="float" style="animation-delay:-${f1(rnd('cd' + i) * 4)}s"><circle cx="${x}" cy="${f1(y - hh - 4)}" r="13" fill="url(#glow)"/><rect x="${x - 2}" y="${f1(y - hh)}" width="4" height="${f1(hh)}" rx="1" fill="#f3ead8"/><path class="flame" d="M${x},${f1(y - hh - 1)} q-2.4,-3.4 0,-7.4 q2.4,4 0,7.4 Z" fill="#ffb84d"/></g>`;
  }
  const [cx] = P(N / 2, N / 2, 0);
  const fore = `<path class="ray" d="M${f1(cx - 30)},${-H - 120} h60 L${f1(cx + 120)},${f1(W * 0.5)} h-300 Z" fill="url(#${uid}vbeam)"/>` + motes(N, N * 2.2, '#dff0ff', [40, 260]);
  return { bg, walls, back3d, lights, fore, defs, cap: gold, noBaseboard: true };
}
