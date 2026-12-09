// Selector de color: muchos colores ya elegidos (inspirados en bibliotecas acogedoras), una rueda de color
// con un deslizador de luz, y los últimos colores que has usado. Mientras eliges, el objeto cambia en la sala.
import { h, sheet } from './ui.js';

export const PALETTE = [
  ['Maderas', ['#3b2618', '#5a3d2b', '#6b4a33', '#8a5a3b', '#a0703f', '#b98a5a', '#d2a873', '#e6c9a0']],
  ['Tierra y fuego', ['#6e2a1f', '#8c3b2a', '#b6532f', '#c9733a', '#e0954a', '#e9b45c', '#f2cf73', '#f7e2a6']],
  ['Bosque', ['#1f3a2c', '#2f5d50', '#3d6b3a', '#4f8a4b', '#6f9e5c', '#93b86d', '#b9d08f', '#dfe8c4']],
  ['Noche y agua', ['#141c3a', '#1f2f5a', '#2e4a7a', '#3f6e8c', '#4a8fa8', '#6fb1c4', '#a3cfdc', '#d6ecf2']],
  ['Magia', ['#2a1a3e', '#43285e', '#5d4a7a', '#7a5a9e', '#9b7cc2', '#c0a7dc', '#7a2e4a', '#a33d5c']],
  ['Flores', ['#8c2b3a', '#b23a4a', '#c25b7a', '#e0778f', '#f2a5b5', '#f7cfd6', '#e8a7c8', '#fbe3ec']],
  ['Neutros', ['#1e1a18', '#3a3430', '#5c544d', '#857a70', '#b0a598', '#d6cbbd', '#ece3d6', '#fbf6ee']],
];

const RECENT_KEY = 'rincon.recentColors';
const recent = () => { try { return JSON.parse(localStorage.getItem(RECENT_KEY)) || []; } catch { return []; } };
function remember(c) {
  try { localStorage.setItem(RECENT_KEY, JSON.stringify([c, ...recent().filter((x) => x !== c)].slice(0, 8))); } catch {}
}

// ---- Conversión de color ----
function hexToHsl(hex) {
  const n = parseInt((hex || '#888888').slice(1), 16);
  const r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  let hh = 0, s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    hh = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    hh *= 60;
  }
  return { h: hh, s, l };
}
function hslToHex(hh, s, l) {
  const k = (n) => (n + hh / 30) % 12, a = s * Math.min(l, 1 - l);
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return '#' + [f(0), f(8), f(4)].map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join('');
}

// Abre el selector. onInput se llama en cada cambio (para verlo en la sala) y onDone al cerrar.
export function pickColor(current, { title = 'Elige un color', onInput, onDone } = {}) {
  let color = current || '#8a5a3b';
  let hsl = hexToHsl(color);
  const body = h('div', { class: 'cpick' });

  const preview = h('div', { class: 'cpick-now' });
  const hexLabel = h('span', { class: 'muted small' });
  const swatchEls = [];
  const set = (c, { fromWheel = false } = {}) => {
    color = c;
    if (!fromWheel) hsl = hexToHsl(c);
    preview.style.background = c;
    hexLabel.textContent = c.toUpperCase();
    swatchEls.forEach((el) => el.classList.toggle('on', el.dataset.c === c));
    light.value = Math.round(hsl.l * 100);
    light.style.setProperty('--hue', `${Math.round(hsl.h)}`);
    light.style.setProperty('--sat', `${Math.round(hsl.s * 100)}%`);
    drawMarker();
    onInput?.(c);
  };
  const swatch = (c) => {
    const el = h('button', { class: 'swatch', style: { background: c }, 'data-c': c, 'aria-label': c, onclick: () => set(c) });
    swatchEls.push(el);
    return el;
  };

  // Rueda de color: el tono alrededor y la intensidad hacia el centro
  const SIZE = 180;
  const wheel = h('canvas', { class: 'cpick-wheel', width: SIZE * 2, height: SIZE * 2 });
  const marker = h('div', { class: 'cpick-marker' });
  const wheelWrap = h('div', { class: 'cpick-wheelwrap' }, wheel, marker);
  function paintWheel() {
    const ctx = wheel.getContext('2d'), R = SIZE;
    const img = ctx.createImageData(R * 2, R * 2);
    for (let y = 0; y < R * 2; y++) for (let x = 0; x < R * 2; x++) {
      const dx = x - R, dy = y - R, d = Math.hypot(dx, dy) / R;
      const i = (y * R * 2 + x) * 4;
      if (d > 1) { img.data[i + 3] = 0; continue; }
      const hue = (Math.atan2(dy, dx) * 180) / Math.PI + 360;
      const hex = hslToHex(hue % 360, d, 0.5);
      const n = parseInt(hex.slice(1), 16);
      img.data[i] = (n >> 16) & 255; img.data[i + 1] = (n >> 8) & 255; img.data[i + 2] = n & 255;
      img.data[i + 3] = d > 0.985 ? Math.round(255 * (1 - (d - 0.985) / 0.015)) : 255;
    }
    ctx.putImageData(img, 0, 0);
  }
  function drawMarker() {
    const a = (hsl.h * Math.PI) / 180, r = hsl.s * 50;
    marker.style.left = `${50 + Math.cos(a) * r}%`;
    marker.style.top = `${50 + Math.sin(a) * r}%`;
    marker.style.background = color;
  }
  const fromWheel = (e) => {
    const rc = wheel.getBoundingClientRect();
    const dx = e.clientX - rc.left - rc.width / 2, dy = e.clientY - rc.top - rc.height / 2;
    const d = Math.min(1, Math.hypot(dx, dy) / (rc.width / 2));
    hsl = { h: ((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360, s: d, l: hsl.l < 0.12 || hsl.l > 0.92 ? 0.5 : hsl.l };
    set(hslToHex(hsl.h, hsl.s, hsl.l), { fromWheel: true });
  };
  let dragging = false;
  wheelWrap.addEventListener('pointerdown', (e) => { dragging = true; try { wheelWrap.setPointerCapture(e.pointerId); } catch {} fromWheel(e); });
  wheelWrap.addEventListener('pointermove', (e) => { if (dragging) fromWheel(e); });
  const stop = () => { dragging = false; };
  wheelWrap.addEventListener('pointerup', stop);
  wheelWrap.addEventListener('pointercancel', stop);

  const light = h('input', { type: 'range', min: 6, max: 94, class: 'cpick-light', 'aria-label': 'Más claro o más oscuro' });
  light.addEventListener('input', () => { hsl.l = light.value / 100; set(hslToHex(hsl.h, hsl.s, hsl.l), { fromWheel: true }); });

  // Pestañas: colores ya elegidos o rueda
  const listPane = h('div', { class: 'stack' });
  const rec = recent();
  if (rec.length) listPane.append(h('div', { class: 'label' }, 'Usados hace poco'), h('div', { class: 'swatches' }, rec.map(swatch)));
  for (const [name, cols] of PALETTE) listPane.append(h('div', { class: 'label' }, name), h('div', { class: 'swatches' }, cols.map(swatch)));
  const wheelPane = h('div', { class: 'stack center cpick-wheelpane hidden' }, wheelWrap,
    h('div', { class: 'cpick-lightrow' }, h('span', {}, '🌑'), light, h('span', {}, '☀️')));
  let painted = false;
  const tabs = h('div', { class: 'chips' });
  const tab = (label, show) => {
    const b = h('button', { class: 'chip', onclick: () => {
      tabs.querySelectorAll('.chip').forEach((x) => x.classList.toggle('on', x === b));
      listPane.classList.toggle('hidden', show !== 'list');
      wheelPane.classList.toggle('hidden', show !== 'wheel');
      if (show === 'wheel' && !painted) { painted = true; paintWheel(); }
    } }, label);
    return b;
  };
  const t1 = tab('🎨 Colores', 'list'), t2 = tab('🌈 Rueda de color', 'wheel');
  t1.classList.add('on');
  tabs.append(t1, t2);

  body.append(h('div', { class: 'row gap cpick-head' }, preview, hexLabel), tabs, listPane, wheelPane);
  const s = sheet(body, { title, cls: 'clear-backdrop cpick-sheet', onClose: () => { remember(color); onDone?.(color); } });
  set(color);
  return s;
}
