// Miniaturas de las salas para el selector. Antes se pintaban las 14 salas en vivo (unas 29.000 piezas
// y 1.500 animaciones a la vez) y el móvil se quedaba pillado. Ahora cada miniatura es una imagen
// ya pintada que se guarda en el móvil: se pinta una vez (de una en una y sin bloquear) y la próxima
// vez sale al momento. Si cambia el dibujo de una sala, su miniatura se vuelve a pintar sola.
import { renderRoom, roomViewBox } from './room.js';
import { THEMES, themeSampleRoom } from './themes.js';
import { WALL_H, setWallH } from './geom.js';

const CACHE = 'room-thumbs-v1';
const W = 360, H = 270; // 4:3, a doble resolución de la tarjeta
const urls = new Map(); // id del tema -> { key, url }
const pending = new Map();

// Huella corta del dibujo: si cambia, la miniatura guardada ya no vale
function hash(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(36) + s.length.toString(36);
}

let css = null;
const cssText = () => css ??= [...document.styleSheets]
  .flatMap((sh) => { try { return [...sh.cssRules]; } catch { return []; } })
  .filter((r) => !(r instanceof CSSFontFaceRule) && !(r instanceof CSSImportRule))
  .map((r) => r.cssText).join('\n');

// La altura de las paredes es común a todo el dibujo: se deja como estaba para no tocar la sala que tienes abierta
function sampleSvg(t, books) {
  const prev = WALL_H;
  try { return sampleSvg0(t, books); } finally { setWallH(prev); }
}
function sampleSvg0(t, books) {
  const sample = themeSampleRoom(t);
  const vb = roomViewBox(8, sample);
  const inner = renderRoom(sample, books, { labels: false, uid: 'th-' + t.id + '-' });
  return { inner, vb };
}

const idle = () => new Promise((r) => (window.requestIdleCallback ? requestIdleCallback(() => r(), { timeout: 400 }) : setTimeout(r, 30)));

async function paint(inner, vb) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb.x} ${vb.y} ${vb.w} ${vb.h}" width="${W}" height="${H}"><style>${cssText()}</style>${inner}</svg>`;
  const src = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  try {
    const img = new Image();
    img.src = src;
    await img.decode();
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    cv.getContext('2d').drawImage(img, 0, 0, W, H);
    return await new Promise((r) => cv.toBlob(r, 'image/webp', 0.85));
  } finally { URL.revokeObjectURL(src); }
}

async function openCache() { try { return await caches.open(CACHE); } catch { return null; } }

// Devuelve la dirección de la imagen de la miniatura (pintándola si hace falta)
export function themeThumb(t, books) {
  // Ya preparada en esta sesión (el dibujo de las salas no cambia mientras la app está abierta)
  if (urls.has(t.id)) return Promise.resolve(urls.get(t.id).url);
  if (pending.has(t.id)) return pending.get(t.id);
  const job = (async () => {
    const { inner, vb } = sampleSvg(t, books);
    const key = hash(inner);
    const have = urls.get(t.id);
    if (have?.key === key) return have.url;
    const req = `/__room-thumbs/${t.id}-${key}.webp`;
    const cache = await openCache();
    let blob = cache && await cache.match(req).then((r) => r?.blob()).catch(() => null);
    if (!blob) {
      await idle();
      blob = await paint(inner, vb);
      if (!blob) return null;
      if (cache) {
        // Se quitan las de antes de esta misma sala
        for (const k of await cache.keys()) if (new URL(k.url).pathname.startsWith(`/__room-thumbs/${t.id}-`)) await cache.delete(k);
        await cache.put(req, new Response(blob, { headers: { 'Content-Type': 'image/webp' } })).catch(() => {});
      }
    }
    if (have) URL.revokeObjectURL(have.url);
    const url = URL.createObjectURL(blob);
    urls.set(t.id, { key, url });
    return url;
  })().catch(() => null).finally(() => pending.delete(t.id));
  pending.set(t.id, job);
  return job;
}

// Prepara todas las miniaturas poco a poco, sin molestar, para que el selector abra al momento
let warming = null;
export function warmThumbs(books) {
  return warming ??= (async () => { for (const t of THEMES) { await themeThumb(t, books); await idle(); } })();
}
