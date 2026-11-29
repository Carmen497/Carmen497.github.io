// Ambiente de las salas: vistas por las ventanas, luz que entra por ellas, lámparas colgantes,
// dibujos en el suelo y cosas que se mueven (motas de polvo, mariposas, pájaros, banderas…).
import { WALL_H as H, proj, f1, shade, hashFrac as rnd, skyColors } from './geom.js';

const P = (x, y, z) => proj(x, y, z).map(f1);

export function timeMode(h = new Date().getHours()) {
  if (h >= 7 && h < 18) return 'day';
  if (h >= 18 && h < 21) return 'dusk';
  if (h >= 5 && h < 7) return 'dawn';
  return 'night';
}

// =====================================================================================
// Vistas (lo que se ve por balcones y ventanas)
// =====================================================================================
export const VIEWS = [['valle', 'Valle con río'], ['mar', 'Mar y acantilado'], ['lago', 'Lago y castillo'], ['bosque', 'Bosque con niebla'], ['ciudad', 'Ciudad antigua']];
export const VIEW_TYPES = ['balcony', 'window', 'archwindow'];
export const viewOf = (it) => (VIEWS.some((v) => v[0] === it.view) ? it.view : VIEWS[Math.floor(rnd(it.id + 'v') * VIEWS.length)][0]);
export const viewLabel = (id) => (VIEWS.find((v) => v[0] === id) || VIEWS[0])[1];

// Cordillera con picos (y nieve en las cumbres si se pide)
function ridge(x, w, base, amp, col, seed, { n = 4, snow = false } = {}) {
  const x0 = x - 30, x1 = x + w + 30, step = (x1 - x0) / n;
  const pts = [[x0, base - amp * 0.2]];
  for (let i = 0; i < n; i++) {
    const px = x0 + step * (i + 0.3 + rnd(seed + 'p' + i) * 0.4), py = base - amp * (0.55 + rnd(seed + 'h' + i) * 0.45);
    pts.push([px, py]);
    pts.push([x0 + step * (i + 1), base - amp * (0.1 + rnd(seed + 'v' + i) * 0.25)]);
  }
  let s = `<path d="M${pts.map(([a, b]) => `${f1(a)},${f1(b)}`).join(' L')} L${x1},${base + 200} L${x0},${base + 200} Z" fill="${col}"/>`;
  // Cara en sombra de cada pico
  for (let i = 1; i < pts.length - 1; i += 2) {
    const [px, py] = pts[i], [rx, ry] = pts[i + 1];
    s += `<path d="M${f1(px)},${f1(py)} L${f1(rx)},${f1(ry)} L${f1(px + (rx - px) * 0.2)},${f1(ry + 20)} Z" fill="#000" opacity=".12"/>`;
    if (snow) {
      const [lx, ly] = pts[i - 1], k = 0.3;
      s += `<path d="M${f1(px)},${f1(py)} L${f1(px + (rx - px) * k)},${f1(py + (ry - py) * k)} L${f1(px + (rx - px) * k * 0.5)},${f1(py + (ry - py) * k * 0.75)} L${f1(px)},${f1(py + (ly - py) * k * 0.9)} L${f1(px + (lx - px) * k * 0.6)},${f1(py + (ly - py) * k * 0.6)} L${f1(px + (lx - px) * k)},${f1(py + (ly - py) * k)} Z" fill="#f4f7fb"/>`;
    }
  }
  return s;
}
// Colina suave
const hill = (x, w, base, amp, col, seed) => {
  let d = `M${x - 30},${f1(base)}`;
  for (let i = 0; i < 3; i++) { const xa = x - 30 + ((w + 60) * (i + 0.5)) / 3, xb = x - 30 + ((w + 60) * (i + 1)) / 3; d += ` Q${f1(xa)},${f1(base - amp * (0.4 + rnd(seed + i) * 0.8))} ${f1(xb)},${f1(base - amp * 0.1 * rnd(seed + 'b' + i))}`; }
  return `<path d="${d} V${f1(base + 300)} H${x - 30} Z" fill="${col}"/>`;
};
const pine = (x, y, hgt, col) => `<path d="M${f1(x)},${f1(y - hgt)} L${f1(x + hgt * 0.32)},${f1(y)} H${f1(x - hgt * 0.32)} Z" fill="${col}"/><path d="M${f1(x)},${f1(y - hgt)} L${f1(x + hgt * 0.32)},${f1(y)} H${f1(x)} Z" fill="#000" opacity=".15"/>`;

// Dibuja una vista en el rectángulo (x, y, w, h). id: prefijo único para los degradados.
export function vista(kind, id, x, y, w, h) {
  const mode = timeMode(), night = mode === 'night', [sa, sb] = skyColors(new Date().getHours());
  const c = (day, nig) => (night ? nig : day);
  const hz = y + h * 0.52, X = (k) => f1(x + w * k), Y = (k) => f1(y + h * k);
  let s = `<defs><linearGradient id="${id}sk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sa}"/><stop offset="1" stop-color="${sb}"/></linearGradient>`
    + `<linearGradient id="${id}hz" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sb}" stop-opacity="0"/><stop offset="1" stop-color="${sb}" stop-opacity="${night ? 0.35 : 0.7}"/></linearGradient>`
    + `<linearGradient id="${id}wt" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c('#7fb8dc', '#2a3a6e')}"/><stop offset="1" stop-color="${c('#3f7fae', '#141d3d')}"/></linearGradient></defs>`;
  s += `<rect x="${x - 30}" y="${y - 40}" width="${w + 60}" height="${h + 80}" fill="url(#${id}sk)"/>`;
  // Cielo: estrellas y luna, o sol y nubes
  if (night) {
    for (let i = 0; i < 14; i++) s += `<circle ${i % 4 ? '' : `class="twinkle t${i % 3}" `}cx="${f1(x + rnd(id + 's' + i) * w)}" cy="${f1(y + rnd(id + 't' + i) * h * 0.4)}" r="${f1(0.4 + rnd(id + 'r' + i) * 0.7)}" fill="#fff"/>`;
    s += `<circle cx="${X(0.72)}" cy="${Y(0.14)}" r="${f1(w * 0.16)}" fill="#f4ecc8" opacity=".12"/><circle cx="${X(0.72)}" cy="${Y(0.14)}" r="${f1(w * 0.075)}" fill="#f4ecc8"/><circle cx="${f1(x + w * 0.72 + w * 0.035)}" cy="${f1(y + h * 0.14 - w * 0.02)}" r="${f1(w * 0.068)}" fill="${sa}"/>`;
  } else if (mode === 'day') {
    s += `<circle cx="${X(0.76)}" cy="${Y(0.13)}" r="${f1(w * 0.2)}" fill="#fffbe0" opacity=".35"/><circle cx="${X(0.76)}" cy="${Y(0.13)}" r="${f1(w * 0.08)}" fill="#fffbe6"/>`;
    for (let i = 0; i < 2; i++) {
      const cx = x + w * (0.15 + i * 0.45 + rnd(id + 'c' + i) * 0.1), cy = y + h * (0.22 + i * 0.08), r = w * 0.07;
      s += `<g fill="#fff" opacity=".9"><ellipse cx="${f1(cx)}" cy="${f1(cy)}" rx="${f1(r * 2.4)}" ry="${f1(r * 0.8)}"/><circle cx="${f1(cx - r * 0.6)}" cy="${f1(cy - r * 0.5)}" r="${f1(r)}"/><circle cx="${f1(cx + r * 0.5)}" cy="${f1(cy - r * 0.7)}" r="${f1(r * 1.2)}"/></g>`;
    }
  } else {
    s += `<circle cx="${X(0.3)}" cy="${f1(hz - h * 0.07)}" r="${f1(w * 0.3)}" fill="#ffd9a0" opacity=".35"/><circle cx="${X(0.3)}" cy="${f1(hz - h * 0.07)}" r="${f1(w * 0.1)}" fill="#ffe2a8"/>`;
  }
  const lit = (xx, yy, ww, hh) => `<rect x="${f1(xx)}" y="${f1(yy)}" width="${ww}" height="${hh}" fill="${night ? '#ffd27a' : '#4a3a3a'}" opacity="${night ? 1 : 0.55}"/>`;
  if (kind === 'mar') {
    s += hill(x + w * 0.1, w * 0.3, hz, h * 0.05, c('#8ea8b5', '#28345a'), id + 'is');
    s += `<rect x="${x - 30}" y="${f1(hz)}" width="${w + 60}" height="${h}" fill="url(#${id}wt)"/>`;
    s += `<rect x="${x - 30}" y="${f1(hz - h * 0.12)}" width="${w + 60}" height="${f1(h * 0.12)}" fill="url(#${id}hz)"/>`;
    // Reflejo del sol o la luna
    const gx = night ? x + w * 0.72 : mode === 'day' ? x + w * 0.76 : x + w * 0.3;
    for (let i = 0; i < 6; i++) s += `<rect x="${f1(gx - 2 - i * 1.2)}" y="${f1(hz + 2 + i * 4.2)}" width="${f1(4 + i * 2.4)}" height="1.1" rx=".5" fill="${night ? '#f4ecc8' : '#fffbe6'}" opacity="${f1(0.75 - i * 0.08)}"/>`;
    for (let i = 0; i < 7; i++) s += `<path d="M${f1(x + rnd(id + 'wx' + i) * w)},${f1(hz + 6 + rnd(id + 'wy' + i) * h * 0.4)} q2,-1.4 4,0 q2,-1.4 4,0" stroke="#fff" stroke-width=".6" fill="none" opacity=".45"/>`;
    // Velero
    const bx = x + w * 0.4, by = hz + h * 0.1;
    s += `<path d="M${f1(bx - 6)},${f1(by)} h12 l-2.4,3 h-7.2 Z" fill="${c('#6b3f2a', '#1a1420')}"/><path d="M${f1(bx)},${f1(by - 1)} V${f1(by - 15)} L${f1(bx + 7)},${f1(by - 1.5)} Z" fill="${c('#fffaf0', '#9aa3c8')}"/><path d="M${f1(bx - 0.8)},${f1(by - 2)} V${f1(by - 11)} L${f1(bx - 5.5)},${f1(by - 2)} Z" fill="${c('#f3e6cf', '#8790b8')}"/>`;
    // Acantilado con faro
    s += `<path d="M${X(0.68)},${f1(hz + h * 0.5)} L${X(0.7)},${f1(hz - h * 0.02)} Q${X(0.78)},${f1(hz - h * 0.1)} ${X(0.9)},${f1(hz - h * 0.12)} L${f1(x + w + 30)},${f1(hz - h * 0.12)} V${f1(y + h + 40)} H${X(0.68)} Z" fill="${c('#b39573', '#3a3046')}"/>`;
    s += `<path d="M${X(0.7)},${f1(hz - h * 0.02)} Q${X(0.78)},${f1(hz - h * 0.1)} ${X(0.9)},${f1(hz - h * 0.12)} L${f1(x + w + 30)},${f1(hz - h * 0.12)} V${f1(hz - h * 0.08)} H${X(0.9)} Q${X(0.79)},${f1(hz - h * 0.06)} ${X(0.71)},${f1(hz + h * 0.02)} Z" fill="${c('#7fa65a', '#24304a')}"/>`;
    const lx = x + w * 0.86, ly = hz - h * 0.11, lh = h * 0.2;
    s += `<path d="M${f1(lx - 3)},${f1(ly)} L${f1(lx - 2)},${f1(ly - lh)} H${f1(lx + 2)} L${f1(lx + 3)},${f1(ly)} Z" fill="#f6f1e6"/>`;
    for (let k = 1; k < 4; k++) s += `<rect x="${f1(lx - 3 + k * 0.25)}" y="${f1(ly - (lh * k) / 4)}" width="${f1(6 - k * 0.5)}" height="${f1(lh / 9)}" fill="#c0392b"/>`;
    s += `<rect x="${f1(lx - 2.4)}" y="${f1(ly - lh - 4)}" width="4.8" height="4" fill="${night ? '#ffe08a' : '#dfe8ee'}"/><path d="M${f1(lx - 3)},${f1(ly - lh - 4)} L${f1(lx)},${f1(ly - lh - 7)} L${f1(lx + 3)},${f1(ly - lh - 4)} Z" fill="#c0392b"/>`;
    if (night) s += `<path class="glow" d="M${f1(lx)},${f1(ly - lh - 2)} L${f1(lx - w * 0.8)},${f1(ly - lh - 9)} L${f1(lx - w * 0.8)},${f1(ly - lh + 6)} Z" fill="#ffe08a" opacity=".22"/>`;
    else s += `<path d="M${X(0.2)},${Y(0.3)} q2,-2 4,0 q2,-2 4,0 M${X(0.34)},${Y(0.25)} q1.5,-1.6 3,0 q1.5,-1.6 3,0" stroke="#4a4a4a" stroke-width=".7" fill="none"/>`;
  } else if (kind === 'lago') {
    s += `<g id="${id}mt">${ridge(x, w, hz, h * 0.3, c('#8b9fba', '#2a3456'), id + 'm', { n: 3, snow: true })}</g>`;
    s += `<rect x="${x - 30}" y="${f1(hz - h * 0.14)}" width="${w + 60}" height="${f1(h * 0.14)}" fill="url(#${id}hz)"/>`;
    s += `<rect x="${x - 30}" y="${f1(hz)}" width="${w + 60}" height="${h}" fill="url(#${id}wt)"/>`;
    s += `<use href="#${id}mt" transform="matrix(1,0,0,-0.6,0,${f1(hz * 1.6)})" opacity=".28"/>`;
    for (let i = 0; i < 5; i++) s += `<rect x="${f1(x + rnd(id + 'lx' + i) * w)}" y="${f1(hz + 4 + i * 5)}" width="${f1(6 + rnd(id + 'lw' + i) * 8)}" height=".8" fill="#fff" opacity=".35"/>`;
    // Isla con castillo de torres puntiagudas
    const cx = x + w * 0.52, cy = hz + h * 0.06, wall = c('#e9e1d2', '#5a5a78'), roof = c('#3f5f9a', '#232c50');
    s += `<ellipse cx="${f1(cx)}" cy="${f1(cy + 1)}" rx="${f1(w * 0.26)}" ry="${f1(h * 0.025)}" fill="${c('#4f7a46', '#1b2638')}"/>`;
    const tower = (tx, tw, th, rh) => `<rect x="${f1(tx - tw / 2)}" y="${f1(cy - th)}" width="${f1(tw)}" height="${f1(th)}" fill="${wall}"/><rect x="${f1(tx - tw / 2)}" y="${f1(cy - th)}" width="${f1(tw * 0.35)}" height="${f1(th)}" fill="#000" opacity=".08"/><path d="M${f1(tx - tw / 2 - 1)},${f1(cy - th)} L${f1(tx)},${f1(cy - th - rh)} L${f1(tx + tw / 2 + 1)},${f1(cy - th)} Z" fill="${roof}"/>${lit(tx - 0.8, cy - th * 0.7, 1.6, 2.4)}`;
    s += `<rect x="${f1(cx - w * 0.16)}" y="${f1(cy - h * 0.06)}" width="${f1(w * 0.32)}" height="${f1(h * 0.06)}" fill="${wall}"/>`;
    s += tower(cx - w * 0.17, w * 0.07, h * 0.1, h * 0.06) + tower(cx + w * 0.17, w * 0.07, h * 0.1, h * 0.06) + tower(cx - w * 0.05, w * 0.09, h * 0.16, h * 0.08) + tower(cx + w * 0.07, w * 0.06, h * 0.12, h * 0.07);
    s += `<path d="M${f1(cx - w * 0.05)},${f1(cy - h * 0.24)} v-3 l3,1 -3,1" stroke="${c('#b23a3a', '#6a3a4a')}" stroke-width=".7" fill="${c('#b23a3a', '#6a3a4a')}"/>`;
    s += `<rect x="${f1(cx - w * 0.2)}" y="${f1(cy + 1)}" width="${f1(w * 0.4)}" height="${f1(h * 0.06)}" fill="${wall}" opacity=".12"/>`;
    for (let i = 0; i < 5; i++) s += pine(x + w * (0.02 + i * 0.05), hz + h * (0.12 + (i % 2) * 0.04), h * 0.12, c('#2f5a44', '#121c28'));
    for (let i = 0; i < 4; i++) s += pine(x + w * (0.84 + i * 0.06), hz + h * (0.1 + (i % 2) * 0.05), h * 0.13, c('#2f5a44', '#121c28'));
  } else if (kind === 'bosque') {
    s += ridge(x, w, hz - h * 0.02, h * 0.16, c('#a9bfc0', '#25304e'), id + 'm', { n: 3 });
    const rows = [[hz + h * 0.04, h * 0.1, c('#87a99b', '#1f2b40'), 9], [hz + h * 0.2, h * 0.16, c('#5b8a6e', '#18233a'), 7], [hz + h * 0.42, h * 0.26, c('#36654c', '#101a2a'), 5]];
    rows.forEach(([base, ph, col, n], r) => {
      s += `<rect x="${x - 30}" y="${f1(base - ph * 0.3)}" width="${w + 60}" height="${h}" fill="${col}"/>`;
      for (let i = 0; i <= n; i++) s += pine(x + (w * (i + rnd(id + r + 'x' + i) * 0.6)) / n - 2, base - ph * 0.25, ph * (0.8 + rnd(id + r + 'h' + i) * 0.4), col);
      if (r < 2) s += `<rect x="${x - 30}" y="${f1(base - ph * 0.45)}" width="${w + 60}" height="${f1(ph * 0.5)}" fill="${c('#fff', '#8a9ac8')}" opacity="${night ? 0.1 : 0.2}"/>`;
    });
    if (night) for (let i = 0; i < 6; i++) s += `<circle class="twinkle t${i % 3}" cx="${f1(x + rnd(id + 'ff' + i) * w)}" cy="${f1(hz + h * (0.25 + rnd(id + 'fg' + i) * 0.35))}" r=".9" fill="#f8ff9a"/>`;
    else s += `<path d="M${X(0.25)},${Y(0.28)} q1.5,-1.6 3,0 q1.5,-1.6 3,0" stroke="#3a3a3a" stroke-width=".6" fill="none"/>`;
  } else if (kind === 'ciudad') {
    s += ridge(x, w, hz - h * 0.04, h * 0.14, c('#aab8c8', '#26305a'), id + 'm', { n: 3 });
    s += `<rect x="${x - 30}" y="${f1(hz - h * 0.2)}" width="${w + 60}" height="${f1(h * 0.2)}" fill="url(#${id}hz)"/>`;
    // Fila del fondo: tejados azulados, torre con aguja y cúpula
    for (let i = 0, u = x - 6; u < x + w + 6; i++) {
      const bw = 5 + rnd(id + 'fw' + i) * 6, bh = h * (0.08 + rnd(id + 'fh' + i) * 0.08);
      s += `<rect x="${f1(u)}" y="${f1(hz + h * 0.06 - bh)}" width="${f1(bw)}" height="${f1(bh + h)}" fill="${c('#b9b3ac', '#2d3150')}"/>`;
      if (night && rnd(id + 'fl' + i) < 0.6) s += lit(u + bw / 2 - 0.6, hz + h * 0.06 - bh * 0.6, 1.2, 1.6);
      u += bw;
    }
    const tx = x + w * 0.3;
    s += `<rect x="${f1(tx - 3)}" y="${f1(hz - h * 0.2)}" width="6" height="${f1(h * 0.3)}" fill="${c('#d8cbb4', '#3a3c5c')}"/><path d="M${f1(tx - 4)},${f1(hz - h * 0.2)} L${f1(tx)},${f1(hz - h * 0.34)} L${f1(tx + 4)},${f1(hz - h * 0.2)} Z" fill="${c('#5a6f8a', '#1e2544')}"/>${lit(tx - 1, hz - h * 0.16, 2, 3)}`;
    const dx = x + w * 0.68;
    s += `<rect x="${f1(dx - 7)}" y="${f1(hz - h * 0.08)}" width="14" height="${f1(h * 0.2)}" fill="${c('#e3d6bf', '#3a3c5c')}"/><path d="M${f1(dx - 7)},${f1(hz - h * 0.08)} A7,7 0 0 1 ${f1(dx + 7)},${f1(hz - h * 0.08)} Z" fill="${c('#6f9a8a', '#25364a')}"/><path d="M${f1(dx)},${f1(hz - h * 0.08 - 7)} v-4" stroke="${c('#c9a227', '#8a7a4a')}" stroke-width="1"/>`;
    // Fila de delante: casas de colores con tejados rojos y chimeneas
    const walls = ['#ecd9b6', '#e0b394', '#f2e6cf', '#d6c0a2', '#e8c9a8'], roofs = ['#b5523b', '#9a4330', '#c46a3f', '#8a3a2a'];
    for (let i = 0, u = x - 8; u < x + w + 8; i++) {
      const bw = 9 + rnd(id + 'w' + i) * 6, bh = h * (0.1 + rnd(id + 'h' + i) * 0.08), base = hz + h * 0.3, top = base - bh;
      const wc = c(walls[i % walls.length], shade('#3a3a5a', 0.9 + rnd(id + 'k' + i) * 0.3)), rc = c(roofs[i % roofs.length], '#221c30');
      s += `<rect x="${f1(u)}" y="${f1(top)}" width="${f1(bw)}" height="${f1(h)}" fill="${wc}"/><path d="M${f1(u - 1)},${f1(top)} L${f1(u + bw / 2)},${f1(top - bw * 0.45)} L${f1(u + bw + 1)},${f1(top)} Z" fill="${rc}"/>`;
      s += `<rect x="${f1(u + bw * 0.62)}" y="${f1(top - bw * 0.42)}" width="1.8" height="${f1(bw * 0.3)}" fill="${shade(rc, 0.8)}"/>`;
      if (!night && i % 2 === 0) s += `<path d="M${f1(u + bw * 0.62 + 0.9)},${f1(top - bw * 0.45)} q-2,-3 0,-5 q2,-2 0,-5" stroke="#fff" stroke-width="1" fill="none" opacity=".5"/>`;
      for (let k = 0; k < 2; k++) if (night ? rnd(id + 'l' + i + k) < 0.7 : true) s += lit(u + bw * (0.22 + k * 0.4), top + bh * 0.3, 1.8, 2.4);
      u += bw;
    }
    s += `<rect x="${x - 30}" y="${f1(hz + h * 0.3)}" width="${w + 60}" height="${h}" fill="${c('#7c8f5e', '#141a2c')}"/>`;
  } else {
    // Valle: montañas nevadas, colinas, río y un pueblecito
    s += ridge(x, w, hz, h * 0.28, c('#94a9c2', '#2a3456'), id + 'm', { n: 3, snow: true });
    s += `<rect x="${x - 30}" y="${f1(hz - h * 0.14)}" width="${w + 60}" height="${f1(h * 0.16)}" fill="url(#${id}hz)"/>`;
    s += hill(x, w, hz + h * 0.06, h * 0.08, c('#86b06c', '#1e2c3a'), id + 'a');
    s += hill(x, w, hz + h * 0.22, h * 0.08, c('#9ccb7f', '#18242f'), id + 'b');
    // Río que se ensancha al acercarse
    s += `<path d="M${X(0.5)},${f1(hz + h * 0.07)} C${X(0.4)},${f1(hz + h * 0.15)} ${X(0.66)},${f1(hz + h * 0.22)} ${X(0.42)},${f1(hz + h * 0.5)} L${X(0.6)},${f1(hz + h * 0.5)} C${X(0.82)},${f1(hz + h * 0.22)} ${X(0.46)},${f1(hz + h * 0.15)} ${X(0.52)},${f1(hz + h * 0.07)} Z" fill="${c('#8cc8e8', '#3a4f80')}"/>`;
    s += `<path d="M${X(0.48)},${f1(hz + h * 0.3)} q3,-1 5,0" stroke="#fff" stroke-width=".7" fill="none" opacity=".6"/>`;
    for (let i = 0; i < 9; i++) {
      const tx = x + w * rnd(id + 'tx' + i), ty = hz + h * (0.1 + rnd(id + 'ty' + i) * 0.25);
      if (Math.abs(tx - (x + w * 0.55)) < w * 0.09) continue;
      s += `<circle cx="${f1(tx)}" cy="${f1(ty)}" r="${f1(1.8 + rnd(id + 'tr' + i) * 1.6)}" fill="${c('#4f7f45', '#121c26')}"/>`;
    }
    // Pueblo con su iglesia
    const vx = x + w * 0.2, vy = hz + h * 0.13;
    s += `<rect x="${f1(vx + 5)}" y="${f1(vy - 9)}" width="3" height="9" fill="${c('#efe6d4', '#4a4a68')}"/><path d="M${f1(vx + 4.5)},${f1(vy - 9)} L${f1(vx + 6.5)},${f1(vy - 13)} L${f1(vx + 8.5)},${f1(vy - 9)} Z" fill="${c('#8a3a2a', '#221c30')}"/>`;
    for (const [dx, dy] of [[0, 0], [9, 1], [13, -1], [-3, 3]]) s += `<rect x="${f1(vx + dx)}" y="${f1(vy + dy - 4)}" width="5" height="4" fill="${c('#efe6d4', '#4a4a68')}"/><path d="M${f1(vx + dx - 0.6)},${f1(vy + dy - 4)} L${f1(vx + dx + 2.5)},${f1(vy + dy - 6.5)} L${f1(vx + dx + 5.6)},${f1(vy + dy - 4)} Z" fill="${c('#b5523b', '#221c30')}"/>${night ? lit(vx + dx + 1.8, vy + dy - 3, 1.4, 1.6) : ''}`;
    if (!night) s += `<path d="M${X(0.25)},${Y(0.3)} q1.5,-1.6 3,0 q1.5,-1.6 3,0 M${X(0.36)},${Y(0.26)} q1.2,-1.3 2.4,0 q1.2,-1.3 2.4,0" stroke="#3a3a3a" stroke-width=".6" fill="none"/>`;
  }
  if (mode === 'dusk') s += `<rect x="${x - 30}" y="${y - 40}" width="${w + 60}" height="${h + 80}" fill="#ff8a4a" opacity=".14"/>`;
  if (mode === 'dawn') s += `<rect x="${x - 30}" y="${y - 40}" width="${w + 60}" height="${h + 80}" fill="#ff9ab0" opacity=".1"/>`;
  return s;
}

// =====================================================================================
// Luz que entra por ventanas y balcones: mancha en el suelo y haz en el aire
// =====================================================================================
const LIGHT = { day: ['#fff1c9', 0.3, 0.04], dusk: ['#ffad66', 0.3, 0.04], dawn: ['#ffc6a8', 0.24, 0.03], night: ['#a9bcff', 0.1, 0] };
function hull(pts) {
  const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const q of p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (const q of p.reverse()) { while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}
// openings: [{ id, wall:'a'|'b', u0, u1, z0, z1, cols, rows }] (u = posición a lo largo de la pared, en casillas)
export function windowLight(openings, N) {
  const mode = timeMode(), [col, opF, opB] = LIGHT[mode];
  const k = 1 / 68, sl = 0.35;
  let floor = '', beams = '', defs = '';
  for (const o of openings) {
    const at = (u, z) => {
      const d = Math.min(z * k, N - 0.05), l = Math.min(u + z * k * sl, N);
      return o.wall === 'b' ? [l, d] : [d, l];
    };
    const gid = 'wl-' + o.id;
    const near = proj(...at((o.u0 + o.u1) / 2, o.z0), 0), far = proj(...at((o.u0 + o.u1) / 2, o.z1), 0);
    defs += `<linearGradient id="${gid}f" gradientUnits="userSpaceOnUse" x1="${f1(near[0])}" y1="${f1(near[1])}" x2="${f1(far[0])}" y2="${f1(far[1])}"><stop offset="0" stop-color="${col}" stop-opacity="1"/><stop offset="1" stop-color="${col}" stop-opacity=".45"/></linearGradient>`;
    let panes = '';
    const gu = (o.u1 - o.u0) * 0.05, gz = (o.z1 - o.z0) * 0.05;
    for (let ci = 0; ci < o.cols; ci++) for (let ri = 0; ri < o.rows; ri++) {
      const ua = o.u0 + ((o.u1 - o.u0) * ci) / o.cols + (ci ? gu : 0), ub = o.u0 + ((o.u1 - o.u0) * (ci + 1)) / o.cols - (ci < o.cols - 1 ? gu : 0);
      const za = o.z0 + ((o.z1 - o.z0) * ri) / o.rows + (ri ? gz : 0), zb = o.z0 + ((o.z1 - o.z0) * (ri + 1)) / o.rows - (ri < o.rows - 1 ? gz : 0);
      const q = [at(ua, za), at(ub, za), at(ub, zb), at(ua, zb)].map(([x, y]) => P(x, y, 0.4));
      panes += `<path d="M${q.map((p) => p.join(',')).join(' L')} Z"/>`;
    }
    floor += `<g fill="url(#${gid}f)" opacity="${opF}">${panes}</g>`;
    // Haz de luz: envolvente de la abertura y la mancha del suelo
    const wp = (u, z) => (o.wall === 'b' ? P(u, 0.02, z) : P(0.02, u, z));
    const pts = hull([wp(o.u0, o.z0), wp(o.u1, o.z0), wp(o.u0, o.z1), wp(o.u1, o.z1), ...[[o.u0, o.z0], [o.u1, o.z0], [o.u0, o.z1], [o.u1, o.z1]].map(([u, z]) => P(...at(u, z), 0))]);
    const top = wp((o.u0 + o.u1) / 2, o.z1), bot = P(...at((o.u0 + o.u1) / 2, o.z1), 0);
    defs += `<linearGradient id="${gid}b" gradientUnits="userSpaceOnUse" x1="${top[0]}" y1="${top[1]}" x2="${bot[0]}" y2="${bot[1]}"><stop offset="0" stop-color="${col}" stop-opacity="0"/><stop offset=".35" stop-color="${col}" stop-opacity=".9"/><stop offset=".7" stop-color="${col}" stop-opacity=".6"/><stop offset="1" stop-color="${col}" stop-opacity=".05"/></linearGradient>`;
    if (opB && !o.noBeam) beams += `<path class="ray" d="M${pts.map((p) => p.join(',')).join(' L')} Z" fill="url(#${gid}b)" opacity="${opB}"/>`;
  }
  return { floor: floor && `<defs>${defs}</defs><g pointer-events="none">${floor}</g>`, beams: beams && `<g pointer-events="none">${beams}</g>` };
}

// =====================================================================================
// Lámparas que cuelgan del techo (en el centro de la sala)
// =====================================================================================
const flame = (x, y, s = 1) => `<path class="flame" d="M${f1(x)},${f1(y)} q${f1(-2.6 * s)},${f1(-3.6 * s)} 0,${f1(-8 * s)} q${f1(2.6 * s)},${f1(4.4 * s)} 0,${f1(8 * s)} Z" fill="#ffb84d"/><path class="flame f2" d="M${f1(x)},${f1(y - 0.5)} q${f1(-1.2 * s)},${f1(-1.8 * s)} 0,${f1(-4 * s)} q${f1(1.2 * s)},${f1(2.2 * s)} 0,${f1(4 * s)} Z" fill="#fff2b0"/>`;
const candle = (x, y, hh = 9, col = '#f3ead8') => `<circle cx="${f1(x)}" cy="${f1(y - hh - 4)}" r="15" fill="url(#glow)"/><rect x="${f1(x - 2)}" y="${f1(y - hh)}" width="4" height="${hh}" rx="1" fill="${col}"/><rect x="${f1(x - 2)}" y="${f1(y - hh)}" width="1.3" height="${hh}" fill="#fff" opacity=".5"/>${flame(x, y - hh - 0.5)}`;
// Cuerda o cadena que sube hasta perderse (no hay techo dibujado)
const fadeUp = (x, y0, y1, wd = 1.4) => `<rect x="${f1(x - wd / 2)}" y="${f1(y0)}" width="${wd}" height="${f1(y1 - y0)}" fill="url(#hangfade)"/>`;
const chain = (a, b, col = '#2e2a26', wd = 1.4) => `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="${col}" stroke-width="${wd}" stroke-dasharray="2.4 1.2"/>`;

export function chandelier(kind, N) {
  const c = N / 2, z = 212, r = 0.72;
  const rim = (a, zz = z, rr = r) => P(c + rr * Math.cos(a), c + rr * Math.sin(a), zz);
  const angles = (n, off = 0) => Array.from({ length: n }, (_, i) => off + (i * 2 * Math.PI) / n).sort((a, b) => Math.sin(a + Math.PI / 4) - Math.sin(b + Math.PI / 4));
  const [cx, cy] = P(c, c, z), rx = r * 45.25, ry = rx / 2, top = P(c, c, z + 200), apex = P(c, c, z + 62);
  const [fx, fy] = P(c, c, 0);
  // Charco de luz cálida en el suelo y halo alrededor de la lámpara
  let s = `<ellipse class="glow" cx="${fx}" cy="${fy}" rx="150" ry="75" fill="url(#glow)"/><circle class="glow" cx="${cx}" cy="${f1(cy + 10)}" r="100" fill="url(#glow)"/><circle cx="${cx}" cy="${f1(cy - 4)}" r="46" fill="url(#glow)"/>`;
  s += fadeUp(apex[0], top[1], apex[1], 1.6);
  if (kind === 'wheel' || kind === 'antler') {
    const wood = kind === 'wheel' ? '#5a3c28' : '#2e2a26';
    for (const a of [Math.PI / 4, (11 * Math.PI) / 12, (19 * Math.PI) / 12]) s += chain(apex, rim(a), '#2e2a26', 1.1);
    s += `<circle cx="${apex[0]}" cy="${apex[1]}" r="2.6" fill="none" stroke="#2e2a26" stroke-width="1.4"/>`;
    for (const a of angles(8)) { const [x, y] = rim(a); s += `<line x1="${cx}" y1="${cy}" x2="${x}" y2="${y}" stroke="${shade(wood, 1.15)}" stroke-width="2.2"/>`; }
    s += `<ellipse cx="${cx}" cy="${f1(cy + 2.5)}" rx="${f1(rx)}" ry="${f1(ry)}" fill="none" stroke="${shade(wood, 0.7)}" stroke-width="5"/><ellipse cx="${cx}" cy="${cy}" rx="${f1(rx)}" ry="${f1(ry)}" fill="none" stroke="${wood}" stroke-width="5"/><ellipse cx="${cx}" cy="${f1(cy - 1.5)}" rx="${f1(rx)}" ry="${f1(ry)}" fill="none" stroke="${shade(wood, 1.4)}" stroke-width="1" opacity=".7"/>`;
    s += `<ellipse cx="${cx}" cy="${cy}" rx="5" ry="3" fill="${shade(wood, 0.8)}"/>`;
    if (kind === 'antler') {
      for (const a of angles(6, 0.3)) {
        const [x, y] = rim(a, z, r * 0.92), dir = Math.cos(a - Math.PI / 4) >= 0 ? 1 : -1;
        s += `<path d="M${x},${y} c${4 * dir},-6 ${12 * dir},-8 ${16 * dir},-20 M${f1(x + 7 * dir)},${f1(y - 6)} l${5 * dir},-8 M${f1(x + 12 * dir)},${f1(y - 11)} l${7 * dir},-3 M${x},${y} c${-2 * dir},5 ${-9 * dir},7 ${-14 * dir},5" stroke="#eadcc0" stroke-width="2.4" stroke-linecap="round" fill="none"/>`;
      }
    }
    for (const a of angles(8, 0.2)) { const [x, y] = rim(a); s += `<rect x="${f1(x - 3.5)}" y="${f1(y - 2)}" width="7" height="3" rx="1" fill="#3a2e26"/>` + candle(x, y - 1, 9); }
  } else if (kind === 'crystal') {
    const gold = '#c9a227', gl = '#f3dc8a';
    const bot = P(c, c, z - 26);
    s += `<path d="M${cx - 2},${apex[1]} h4 V${bot[1]} h-4 Z" fill="${gold}"/><ellipse cx="${cx}" cy="${f1(apex[1] + 8)}" rx="7" ry="4" fill="${gl}"/><ellipse cx="${cx}" cy="${f1(cy - 8)}" rx="5" ry="3" fill="${gold}"/>`;
    s += `<path d="M${cx - 9},${f1(bot[1] - 10)} q9,16 18,0 Z" fill="${gold}"/><path d="M${cx},${f1(bot[1] + 4)} l-2,5 2,4 2,-4 Z" fill="#e8f4ff"/>`;
    const arms = angles(6, 0.26);
    // Guirnaldas de cristales entre los brazos (las de atrás primero)
    const drape = (a, b) => { const [x0, y0] = rim(a, z - 2), [x1, y1] = rim(b, z - 2); let g = ''; for (let i = 1; i < 6; i++) { const t = i / 6, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t + Math.sin(t * Math.PI) * 9; g += `<circle cx="${f1(x)}" cy="${f1(y)}" r="1.2" fill="#eaf6ff"/>`; } return g; };
    for (let i = 0; i < 6; i++) s += drape((0.26 + (i * Math.PI) / 3), (0.26 + ((i + 1) * Math.PI) / 3));
    for (const a of arms) {
      const [x, y] = rim(a);
      s += `<path d="M${cx},${f1(cy - 6)} Q${f1((cx + x) / 2)},${f1(cy + 14)} ${x},${y}" stroke="${gold}" stroke-width="2.2" fill="none"/>`;
      s += `<path d="M${f1(x - 4)},${f1(y - 1)} h8 l-2,4 h-4 Z" fill="${gl}"/><path d="M${x},${f1(y + 3)} l-1.6,4 1.6,3.4 1.6,-3.4 Z" fill="#e8f4ff"/><path d="M${x},${f1(y + 3)} l-1.6,4 1.6,3.4 Z" fill="#b8d4ec"/>`;
      s += candle(x, y - 1, 10, '#fbf6ec');
    }
  }
  return s;
}

// Farolillos, faroles de estrella o cestas de plantas colgando a distintas alturas
export function hangingLamps(kind, N) {
  const spots = [[0.3, 0.55, 230], [0.58, 0.28, 250], [0.55, 0.72, 205], [0.8, 0.5, 222]];
  if (N >= 10) spots.push([0.3, 0.85, 215], [0.85, 0.25, 240]);
  let s = '';
  spots.map(([a, b, z]) => [a * N, b * N, z]).sort((p, q) => p[0] + p[1] - (q[0] + q[1])).forEach(([x, y, z], i) => {
    const [px, py] = P(x, y, z), top = P(x, y, z + 150);
    // Cuelgan quietos: al flotar arrastraban el cordón y el halo, y el móvil tenía que repintar
    // media sala en cada fotograma
    s += '<g>';
    s += fadeUp(px, top[1], py - 12, 0.9);
    if (kind === 'paper') {
      const col = i % 3 === 1 ? '#f4ead2' : '#c8402e';
      s += `<circle cx="${px}" cy="${py}" r="26" fill="url(#glow)"/><rect x="${px - 4}" y="${f1(py - 13)}" width="8" height="3" fill="#2a2420"/>`;
      s += `<ellipse cx="${px}" cy="${py}" rx="10" ry="11.5" fill="${col}"/><ellipse cx="${px}" cy="${py}" rx="10" ry="11.5" fill="url(#cshade)"/>`;
      for (const k of [-6, -2, 2, 6]) s += `<path d="M${f1(px - 9.6 * Math.sqrt(1 - (k / 11.5) ** 2))},${f1(py + k)} h${f1(19.2 * Math.sqrt(1 - (k / 11.5) ** 2))}" stroke="${shade(col, 0.75)}" stroke-width=".6"/>`;
      s += `<ellipse cx="${f1(px - 3)}" cy="${f1(py - 3)}" rx="3.5" ry="5" fill="#fff6d0" opacity=".45"/><rect x="${px - 3}" y="${f1(py + 10.5)}" width="6" height="2.5" fill="#2a2420"/><path d="M${px},${f1(py + 13)} v7" stroke="${i % 3 === 1 ? '#c8402e' : '#e0b04a'}" stroke-width="1.6"/>`;
    } else if (kind === 'star') {
      s += `<circle cx="${px}" cy="${py}" r="30" fill="url(#glow)"/><path d="M${px - 4},${f1(py - 14)} h8 l2,4 h-12 Z" fill="#b88a3a"/>`;
      let d = '';
      for (let k = 0; k < 16; k++) { const a = (k * Math.PI) / 8 - Math.PI / 2, rr = k % 2 ? 6 : 11; d += `${k ? 'L' : 'M'}${f1(px + Math.cos(a) * rr)},${f1(py + Math.sin(a) * rr)}`; }
      s += `<path d="${d}Z" fill="#d9a84a"/><path d="${d}Z" fill="#ffe7a8" opacity=".55" transform="translate(${f1(px * 0.25)},${f1(py * 0.25)}) scale(.75)"/>`;
      for (let k = 0; k < 6; k++) s += `<circle cx="${f1(px + Math.cos(k) * 4)}" cy="${f1(py + Math.sin(k) * 4)}" r=".9" fill="#fff6d0"/>`;
      s += `<path d="M${px},${f1(py + 11)} l-1.4,3 1.4,2.6 1.4,-2.6 Z" fill="#d9a84a"/>`;
    } else {
      // Cesta de mimbre con plantas que caen
      s += `<path d="M${px - 12},${f1(py - 2)} q12,16 24,0 Z" fill="#a8763f"/><path d="M${px - 12},${f1(py - 2)} q12,16 24,0" stroke="#7a5228" stroke-width=".8" fill="none"/><path d="M${px - 10},${f1(py + 2)} h20 M${px - 8},${f1(py + 5)} h16" stroke="#7a5228" stroke-width=".6"/>`;
      s += `<path d="M${px - 12},${f1(py - 2)} L${px},${f1(py - 12)} L${px + 12},${f1(py - 2)}" stroke="#6b5a3a" stroke-width=".7" fill="none"/>`;
      for (let k = 0; k < 7; k++) { const lx = px - 11 + k * 3.6; s += `<ellipse cx="${f1(lx)}" cy="${f1(py - 4 - (k % 2) * 3)}" rx="4" ry="2.4" fill="${k % 2 ? '#5f9a4f' : '#7fbf5f'}" transform="rotate(${-30 + k * 10} ${f1(lx)} ${f1(py - 4)})"/>`; }
      for (const [dx, len] of [[-9, 26], [-2, 36], [7, 22]]) {
        s += `<path d="M${px + dx},${f1(py + 2)} q${dx > 0 ? 3 : -3},${len / 2} 0,${len}" stroke="#4f8a3f" stroke-width=".9" fill="none"/>`;
        for (let t = 6; t < len; t += 6) s += `<ellipse cx="${f1(px + dx + (t % 12 ? 1.6 : -1.6))}" cy="${f1(py + 2 + t)}" rx="2.4" ry="1.4" fill="#6aae55"/>`;
      }
      if (i % 2 === 0) s += `<circle cx="${px - 4}" cy="${f1(py - 6)}" r="1.8" fill="#f29ab0"/><circle cx="${px + 5}" cy="${f1(py - 5)}" r="1.8" fill="#f7d36a"/>`;
    }
    s += '</g>';
  });
  return s;
}

// =====================================================================================
// Dibujos en el suelo (en el plano del suelo, centrados en la sala)
// =====================================================================================
export function floorInlay(kind, N, uid) {
  const W = N * 32, c = W / 2, R = Math.min(W * 0.3, 100);
  const ring = (r, col, wd, op = 1) => `<circle cx="${c}" cy="${c}" r="${f1(r)}" fill="none" stroke="${col}" stroke-width="${wd}" opacity="${op}"/>`;
  const star = (n, r0, r1, col, rot = 0) => { let d = ''; for (let i = 0; i < n * 2; i++) { const a = rot + (i * Math.PI) / n - Math.PI / 2, r = i % 2 ? r1 : r0; d += `${i ? 'L' : 'M'}${f1(c + Math.cos(a) * r)},${f1(c + Math.sin(a) * r)}`; } return `<path d="${d}Z" fill="${col}"/>`; };
  let s = '';
  if (kind === 'compass') {
    s += `<circle cx="${c}" cy="${c}" r="${R}" fill="#8a7f72" opacity=".55"/>` + ring(R - 3, '#c9b58a', 4) + ring(R - 10, '#5c544b', 1.5);
    for (let i = 0; i < 32; i++) { const a = (i * Math.PI) / 16; s += `<rect x="${f1(c + Math.cos(a) * (R - 6) - 2.5)}" y="${f1(c + Math.sin(a) * (R - 6) - 2.5)}" width="5" height="5" fill="${i % 2 ? '#8c2b3a' : '#d9c79a'}" transform="rotate(${f1((a * 180) / Math.PI)} ${f1(c + Math.cos(a) * (R - 6))} ${f1(c + Math.sin(a) * (R - 6))})"/>`; }
    s += star(8, R - 16, (R - 16) * 0.32, '#6e6a73', Math.PI / 8) + star(4, R - 14, (R - 14) * 0.22, '#c9b58a') + star(4, (R - 14) * 0.7, (R - 14) * 0.18, '#8c2b3a', Math.PI / 4);
    s += `<circle cx="${c}" cy="${c}" r="9" fill="#d4af37"/><circle cx="${c}" cy="${c}" r="4" fill="#8c2b3a"/>`;
    return `<g opacity=".85">${s}</g>`;
  }
  if (kind === 'medallion') {
    s += `<circle cx="${c}" cy="${c}" r="${R}" fill="#4a2c1c" opacity=".55"/>` + ring(R - 2, '#e0b98a', 3) + ring(R - 8, '#2e1a10', 2);
    for (let i = 0; i < 40; i++) { const a = (i * Math.PI) / 20; s += `<rect x="${f1(c + Math.cos(a) * (R - 5) - 1.6)}" y="${f1(c + Math.sin(a) * (R - 5) - 1.6)}" width="3.2" height="3.2" fill="${i % 2 ? '#e0b98a' : '#2e1a10'}"/>`; }
    for (let i = 0; i < 16; i++) { const a = (i * 360) / 16; s += `<ellipse cx="${c}" cy="${f1(c - R * 0.48)}" rx="${f1(R * 0.1)}" ry="${f1(R * 0.34)}" fill="${i % 2 ? '#c99a62' : '#e6c497'}" transform="rotate(${a} ${c} ${c})"/>`; }
    s += `<circle cx="${c}" cy="${c}" r="${f1(R * 0.2)}" fill="#2e1a10"/>` + star(8, R * 0.18, R * 0.08, '#e0b98a');
    return `<g opacity=".8">${s}</g>`;
  }
  if (kind === 'mosaic') {
    s += `<circle cx="${c}" cy="${c}" r="${R}" fill="#efe4cf" opacity=".85"/>` + ring(R - 2, '#3d6f8f', 3);
    for (const [rr, n] of [[R - 8, 36], [R * 0.62, 24]]) for (let i = 0; i < n; i++) { const a = (i * 2 * Math.PI) / n; s += `<rect x="${f1(c + Math.cos(a) * rr - 3)}" y="${f1(c + Math.sin(a) * rr - 3)}" width="6" height="6" fill="${['#3d6f8f', '#c86b45', '#5f9a6a'][i % 3]}" transform="rotate(${f1((a * 180) / Math.PI + 45)} ${f1(c + Math.cos(a) * rr)} ${f1(c + Math.sin(a) * rr)})"/>`; }
    s += star(12, R * 0.52, R * 0.3, '#5f9a6a') + star(6, R * 0.34, R * 0.16, '#c86b45', Math.PI / 6) + `<circle cx="${c}" cy="${c}" r="${f1(R * 0.12)}" fill="#3d6f8f"/>`;
    return `<g opacity=".9">${s}</g>`;
  }
  return '';
}

// Corro de setas que brillan (bosque de hadas)
export function fairyRing(N, dark) {
  let back = '', glow = '';
  const c = N / 2, R = Math.min(N * 0.22, 2);
  const pts = Array.from({ length: 13 }, (_, i) => (i * 2 * Math.PI) / 13 + rnd('fr' + i) * 0.3).map((a) => [c + Math.cos(a) * R, c + Math.sin(a) * R, a]);
  pts.sort((p, q) => p[0] + p[1] - (q[0] + q[1]));
  back += `<ellipse cx="${P(c, c, 0)[0]}" cy="${P(c, c, 0)[1]}" rx="${f1(R * 45.25 + 12)}" ry="${f1((R * 45.25 + 12) / 2)}" fill="#e8ffb0" opacity="${dark ? 0.14 : 0.1}"/>`;
  pts.forEach(([x, y], i) => {
    const [sx, sy] = P(x, y, 0), k = 0.7 + rnd('fs' + i) * 0.6, cap = dark ? '#b8f0ff' : ['#f4ead8', '#e8b0c8', '#f6e3a0'][i % 3];
    back += `<path d="M${f1(sx - 1.3 * k)},${sy} v${f1(-5 * k)} h${f1(2.6 * k)} v${f1(5 * k)} Z" fill="#f4ecdc"/><path d="M${f1(sx - 4 * k)},${f1(sy - 4.6 * k)} q${f1(4 * k)},${f1(-6 * k)} ${f1(8 * k)},0 Z" fill="${cap}"/>`;
    glow += `<circle class="twinkle t${i % 3}" cx="${sx}" cy="${f1(sy - 6 * k)}" r="${dark ? 10 : 6}" fill="url(#glow)"/>`;
    if (dark) glow += `<path d="M${f1(sx - 4 * k)},${f1(sy - 4.6 * k)} q${f1(4 * k)},${f1(-6 * k)} ${f1(8 * k)},0 Z" fill="#c8f6ff" opacity=".8"/>`;
  });
  return { back, glow };
}

// =====================================================================================
// Cosas que se mueven
// =====================================================================================
export function motes(N, n, col = '#fff3cf', zr = [30, 170]) {
  let s = '';
  for (let i = 0; i < n; i++) {
    const [x, y] = P(0.4 + rnd('mo' + i) * (N - 0.8), 0.4 + rnd('mp' + i) * (N - 0.8), zr[0] + rnd('mz' + i) * (zr[1] - zr[0]));
    s += `<circle class="mote" style="animation-delay:-${f1(rnd('md' + i) * 10)}s" cx="${x}" cy="${y}" r="${f1(0.7 + rnd('mr' + i) * 0.9)}" fill="${col}" opacity=".8"/>`;
  }
  return s;
}
export function butterflies(N, n) {
  const cols = [['#f2a541', '#c46a1f'], ['#7fb8e8', '#3d6f9f'], ['#f29ab0', '#c4567a'], ['#f7e07a', '#c9a227']];
  let s = '';
  for (let i = 0; i < n; i++) {
    const [x, y] = P(0.8 + rnd('bx' + i) * (N - 1.6), 0.8 + rnd('by' + i) * (N - 1.6), 40 + rnd('bz' + i) * 110), [a, b] = cols[i % cols.length];
    s += `<g class="bfly" style="animation-delay:-${f1(rnd('bd' + i) * 14)}s"><g class="wing wl"><path d="M${x},${y} q-7,-7 -6,-1 q-1,4 6,1 Z" fill="${a}"/><path d="M${x},${y} q-5,5 -3,6 q2,0 3,-6 Z" fill="${b}"/></g>`
      + `<g class="wing wr"><path d="M${x},${y} q7,-7 6,-1 q1,4 -6,1 Z" fill="${a}"/><path d="M${x},${y} q5,5 3,6 q-2,0 -3,-6 Z" fill="${b}"/></g><path d="M${x},${f1(y - 3)} v6" stroke="#2a2420" stroke-width="1.1" stroke-linecap="round"/></g>`;
  }
  return s;
}
export function birds(N, n) {
  const W = N * 32;
  let s = '';
  for (let i = 0; i < n; i++) {
    const x = (rnd('bi' + i) - 0.5) * W * 2, y = -H - 140 - rnd('bj' + i) * 120, k = 0.7 + rnd('bk' + i) * 0.6;
    s += `<g class="bird" style="animation-delay:-${f1(rnd('bl' + i) * 40)}s"><path class="flap" d="M${f1(x - 6 * k)},${f1(y)} q${f1(3 * k)},${f1(-4 * k)} ${f1(6 * k)},0 q${f1(3 * k)},${f1(-4 * k)} ${f1(6 * k)},0" stroke="#3a3a48" stroke-width="1.3" fill="none"/></g>`;
  }
  return s;
}
// Banderola que ondea en lo alto de un mástil (x, y en casillas; z de la base)
export function pennant(x, y, z, col) {
  const [bx, by] = P(x, y, z), [tx, ty] = P(x, y, z + 48);
  return `<line x1="${bx}" y1="${by}" x2="${tx}" y2="${ty}" stroke="#4a4038" stroke-width="2"/><circle cx="${tx}" cy="${f1(ty - 1)}" r="2" fill="#d4af37"/>`
    + `<path class="flag" d="M${tx},${f1(ty + 2)} q12,-3 26,4 q-12,3 -26,10 Z" fill="${col}"/><path d="M${tx},${f1(ty + 2)} q12,-3 26,4 l-26,3 Z" fill="#fff" opacity=".15"/>`;
}
