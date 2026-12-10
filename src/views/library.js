// Biblioteca: sala isométrica (con modo decorar) y vista de lista.
import { pickColor } from '../colorpicker.js';
import { h, icon, iconBtn, btn, toast, sheet, promptDialog, confirmDialog, choiceDialog, escapeHtml } from '../ui.js';
import { getBooks, putBook } from '../db.js';
import {
  getRoom, saveRoom, allTags, hasTag, tagKey, isStarted, getAppSettings, saveAppSettings, sortBooksForShelf, coverUrl, booksForShelves, LIST_GROUPS, LIST_SORTS,
} from '../store.js';
import {
  renderRoom, roomViewBox, screenToFloor, screenToWall, CATALOG, catalogOf, canPlace, canPlaceWall,
  footprint, itemPreview, FLOOR_OPTIONS, WALL_OPTIONS, WALL_STYLES, SEASONS, GROUPS, activeSeasons, VIEWS, VIEW_TYPES, viewOf, viewLabel,
  toppedBy, baseOf, syncStack, ARTS, artOf, artLabel, onMantel, mantelSlotAt, mantelFree, mantelSpot, screenToMantel, overFireplace, dropToFloor,
} from '../iso/room.js';
import { THEMES, themeById, applyTheme, restorePrevDecor, themeSampleRoom, addToAllRooms, removeFromAllRooms, otherRooms, upgradeRoom } from '../iso/themes.js';
import { pickFiles } from '../importer.js';
import { themeThumb, warmThumbs } from '../iso/thumbs.js';
import { openShelf } from './shelf.js';
import { openBook } from './book.js';

export async function renderLibrary(root, nav) {
  const app = await getAppSettings();
  let mode = app.libraryView || 'room';

  const content = h('div', { class: 'lib-content' });
  const toggle = h('div', { class: 'seg big' },
    h('button', { class: mode === 'room' ? 'on' : '', onclick: () => setMode('room') }, icon('room', 22), 'Sala'),
    h('button', { class: mode === 'list' ? 'on' : '', onclick: () => setMode('list') }, icon('list', 22), 'Lista'));
  const header = h('header', { class: 'topbar lib-top' },
    h('h1', { class: 'brand' }, 'Mi rincón'),
    toggle,
    iconBtn('plus', pickFiles, 'Añadir libro', 'accent'));
  root.append(header, content);

  async function setMode(m) {
    mode = m;
    [...toggle.children].forEach((b, i) => b.classList.toggle('on', (i === 0) === (m === 'room')));
    app.libraryView = m;
    saveAppSettings(app);
    draw();
  }

  let cleanup = null;
  async function draw() {
    cleanup?.();
    content.innerHTML = '';
    cleanup = mode === 'room' ? await roomView(content, nav) : await listView(content, nav);
  }
  await draw();

  const onChange = () => draw();
  window.addEventListener('library-changed', onChange);
  return () => { cleanup?.(); window.removeEventListener('library-changed', onChange); };
}

// ---------------------------------------------------------------------------
// Sala isométrica
// ---------------------------------------------------------------------------
// Libros de muestra para las miniaturas de las salas decoradas
const SAMPLE_COLORS = ['#8c3b3b', '#3f6e8c', '#6b7d4a', '#a0773f', '#5d4a7a', '#2f5d50', '#c25b7a'];
const SAMPLE_BOOKS = Object.fromEntries(['shelf-1', 'shelf-2', 'shelf-3'].map((id, k) => [id, Array.from({ length: 22 + k * 5 }, (_, i) => ({ id: id + i, spineColor: SAMPLE_COLORS[(i * 3 + k) % 7] }))]));

async function roomView(container, nav) {
  const room = await getRoom();
  let books = await getBooks();
  const night = document.documentElement.dataset.theme === 'dark';

  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'room-svg');
  // En el móvil la sala se enseña como una imagen ya pintada (canvas): la sala de verdad (svg) queda
  // invisible encima solo para saber qué tocas. Así el móvil no repinta cientos de piezas al moverla
  // ni con animaciones, que era lo que la hacía ir lenta y parpadear. Al soltar se pinta una imagen
  // nueva (un poco más grande que la pantalla, para que al arrastrar no se vea el borde).
  const canvas = h('canvas', { class: 'room-raster' });
  const wrap = h('div', { class: 'room-wrap' }, canvas, svg);
  const raster = matchMedia('(pointer: coarse)').matches;
  const overlay = h('div', { class: 'room-overlay' });
  container.append(wrap, overlay);
  // Las miniaturas del selector de salas se preparan en segundo plano (la primera vez; luego ya están guardadas)
  setTimeout(() => warmThumbs(SAMPLE_BOOKS), 4000);

  let edit = false, selectedId = null, placing = null;
  // Si hay temporada (p. ej. Navidad), el catálogo se abre en ella
  let palTab = activeSeasons()[0] || 'muebles';

  const booksByShelf = () => booksForShelves(room.items, books);

  // ---- Vista (zoom y desplazamiento) ----
  const base = roomViewBox(room.size, room);
  let view = { cx: base.x + base.w / 2, cy: base.y + base.h / 2, scale: 1 };
  // Mover o acercar la sala con el dedo: cambiar el viewBox obliga a redibujar toda la sala (cientos
  // de piezas, luces y animaciones) en cada movimiento, y en el móvil parpadeaba y se quedaba colgada.
  // Mientras dura el gesto solo se desplaza la imagen ya dibujada (con una transformación, que hace
  // la tarjeta gráfica) y las animaciones se paran; al soltar se redibuja una sola vez.
  let shown = null, raf = 0, settle = 0;
  const useRaster = () => raster && !edit;
  let snap = null, snapGen = 0, snapTimer = 0, roomCss = null, dirty = true;
  // Coloca la imagen pintada según la vista actual (se mueve y escala sin volver a pintarla)
  const placeCanvas = () => {
    if (!snap) return;
    const z = view.scale / snap.scale, k = z * snap.k;
    canvas.style.transform = `translate(${k * (snap.cx - view.cx)}px, ${k * (snap.cy - view.cy)}px) scale(${z})`;
  };
  const cssText = () => roomCss ??= [...document.styleSheets]
    .flatMap((sh) => { try { return [...sh.cssRules]; } catch { return []; } })
    .filter((r) => !(r instanceof CSSFontFaceRule) && !(r instanceof CSSImportRule))
    .map((r) => r.cssText).join('\n');
  async function takeSnap() {
    const gen = ++snapGen;
    const r = wrap.getBoundingClientRect();
    // Si la sala aún no está en pantalla, se vuelve a intentar en un momento
    if (!r.width || !r.height) { if (wrap.isConnected || !shown) snapTimer = setTimeout(takeSnap, 250); return; }
    const v = { ...view };
    const k = Math.min(r.width / (base.w / v.scale), r.height / (base.h / v.scale));
    // Se pinta la sala entera (más media pantalla alrededor), así al arrastrar nunca se llega al
    // borde de la imagen. Si de tan cerca la imagen saldría enorme, solo lo que se ve y bastante margen.
    const maxPx = 8e6, devPx = Math.min(2, window.devicePixelRatio || 1);
    let cw = base.w * k + r.width, ch = base.h * k + r.height, cx = base.x + base.w / 2, cy = base.y + base.h / 2;
    let full = Math.sqrt(maxPx / (cw * ch)) >= Math.min(devPx, 1.4);
    if (!full) { cw = r.width * 2.2; ch = r.height * 2.2; cx = v.cx; cy = v.cy; }
    const dpr = Math.min(devPx, Math.sqrt(maxPx / (cw * ch)));
    const W = Math.round(cw * dpr), H = Math.round(ch * dpr);
    const uw = cw / k, uh = ch / k;
    const clone = svg.cloneNode(true);
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    clone.setAttribute('viewBox', `${cx - uw / 2} ${cy - uh / 2} ${uw} ${uh}`);
    clone.setAttribute('width', W); clone.setAttribute('height', H);
    clone.removeAttribute('style');
    clone.setAttribute('data-theme', document.documentElement.dataset.theme || 'light');
    const st = document.createElementNS('http://www.w3.org/2000/svg', 'style');
    st.textContent = cssText() + `\nsvg.room-svg { width: ${W}px !important; height: ${H}px !important; transform: none !important; opacity: 1 !important; }`;
    clone.prepend(st);
    const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(clone)], { type: 'image/svg+xml' }));
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      if (gen !== snapGen || !useRaster()) return;
      canvas.width = W; canvas.height = H;
      Object.assign(canvas.style, { width: cw + 'px', height: ch + 'px', left: (r.width - cw) / 2 + 'px', top: (r.height - ch) / 2 + 'px' });
      canvas.getContext('2d').drawImage(img, 0, 0, W, H);
      snap = { cx, cy, scale: v.scale, k, full };
      dirty = false;
      placeCanvas();
      wrap.classList.add('raster');
    } catch { /* si no se puede pintar, se queda la sala normal */ }
    finally { URL.revokeObjectURL(url); }
  }
  const scheduleSnap = () => {
    clearTimeout(snapTimer);
    if (!useRaster()) { wrap.classList.remove('raster'); return; }
    // Si la imagen ya tiene toda la sala a este tamaño, no hace falta pintarla otra vez
    if (!dirty && snap?.full && snap.scale === view.scale) return;
    snapTimer = setTimeout(takeSnap, 60);
  };
  if (raster) new ResizeObserver(() => { dirty = true; if (shown) scheduleSnap(); }).observe(wrap);
  const applyView = () => {
    cancelAnimationFrame(raf); raf = 0; clearTimeout(settle);
    const w = base.w / view.scale, hh = base.h / view.scale;
    svg.setAttribute('viewBox', `${view.cx - w / 2} ${view.cy - hh / 2} ${w} ${hh}`);
    svg.style.transform = '';
    wrap.classList.remove('moving');
    shown = { ...view };
    if (useRaster()) { placeCanvas(); scheduleSnap(); } else wrap.classList.remove('raster');
  };
  const previewView = () => {
    if (!shown) { applyView(); return; }
    if (useRaster() && snap) {
      if (!snap.full || snap.scale !== view.scale) { clearTimeout(snapTimer); snapGen++; } // una imagen a medio pintar ya no sirve
      if (!raf) raf = requestAnimationFrame(() => { raf = 0; placeCanvas(); });
      return;
    }
    wrap.classList.add('moving');
    if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      const r = wrap.getBoundingClientRect();
      const k0 = Math.min(r.width / (base.w / shown.scale), r.height / (base.h / shown.scale));
      const z = view.scale / shown.scale;
      svg.style.transform = `translate(${z * k0 * (shown.cx - view.cx)}px, ${z * k0 * (shown.cy - view.cy)}px) scale(${z})`;
    });
  };
  // Rueda del ratón: se redibuja cuando deja de girar
  const settleView = (ms) => { clearTimeout(settle); settle = setTimeout(applyView, ms); };
  const clampView = () => {
    view.scale = Math.min(Math.max(4, room.size / 2.5), Math.max(0.8, view.scale)); // en salas grandes se puede acercar más
    view.cx = Math.min(base.x + base.w, Math.max(base.x, view.cx));
    view.cy = Math.min(base.y + base.h, Math.max(base.y, view.cy));
  };

  function draw() {
    if (upgradeRoom(room)) saveRoom(room);
    syncStack(room);
    svg.innerHTML = renderRoom(room, booksByShelf(), { edit, selectedId, night });
    // Si la sala se ha hecho más alta (o más baja) por las estanterías apiladas, el encuadre crece con ella
    const nb = roomViewBox(room.size, room);
    if (nb.h !== base.h) { view.cy += (nb.y - base.y) / 2; Object.assign(base, nb); clampView(); }
    dirty = true;
    applyView();
  }
  // En pantallas verticales (móvil), acercar para que la sala llene más
  const fitView = () => {
    const r = wrap.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const ratio = (r.height / r.width) / (base.h / base.w);
    view.scale = Math.min(1.9, Math.max(1, ratio * 0.62));
    view.cy = base.y + base.h / 2 + (view.scale > 1 ? 30 : 0);
  };
  fitView();
  draw();

  const toSvg = (clientX, clientY) => {
    const p = svg.createSVGPoint();
    p.x = clientX; p.y = clientY;
    return p.matrixTransform(svg.getScreenCTM().inverse());
  };

  // ---- Gestos ----
  const pointers = new Map();
  let gesture = null;
  svg.addEventListener('pointerdown', (e) => {
    try { svg.setPointerCapture(e.pointerId); } catch {}
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 1) {
      const target = e.target.closest('[data-id]');
      const id = target?.dataset.id;
      gesture = { type: 'tap', sx: e.clientX, sy: e.clientY, id, start: { ...view } };
      // En Decorar cualquier objeto se arrastra directamente (no hace falta tocarlo antes)
      if (edit && id && !placing && room.items.some((i) => i.id === id)) {
        const it = baseOf(room, room.items.find((i) => i.id === id));
        const p = toSvg(e.clientX, e.clientY);
        const f = screenToFloor(p.x, p.y);
        gesture.drag = onMantel(it) ? { it, ox: 0.5, oy: 0.5 } : { it, ox: f.x - (it.x ?? 0), oy: f.y - (it.y ?? 0) };
        if (catalogOf(it.type).wall) {
          const w = screenToWall(p.x, p.y, room.size, true);
          gesture.drag.wo = w.wall === it.wall ? w.t - it.p : catalogOf(it.type).span / 2;
        }
      }
    } else if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      gesture = { type: 'pinch', dist: Math.hypot(a.x - b.x, a.y - b.y), start: { ...view } };
    }
  });
  svg.addEventListener('pointermove', (e) => {
    if (!pointers.has(e.pointerId) || !gesture) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (gesture.type === 'pinch' && pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      view.scale = gesture.start.scale * (Math.hypot(a.x - b.x, a.y - b.y) / gesture.dist);
      clampView(); previewView();
      return;
    }
    const dx = e.clientX - gesture.sx, dy = e.clientY - gesture.sy;
    if (gesture.type === 'tap' && Math.hypot(dx, dy) > 7) {
      gesture.type = gesture.drag ? 'drag' : 'pan';
      if (gesture.drag && selectedId !== gesture.id) { selectedId = gesture.id; draw(); renderEditBar(); }
    }
    if (gesture.type === 'pan') {
      const rect = wrap.getBoundingClientRect();
      const k = (base.w / view.scale) / rect.width;
      const kk = Math.max(k, (base.h / view.scale) / rect.height);
      view.cx = gesture.start.cx - dx * kk;
      view.cy = gesture.start.cy - dy * kk;
      clampView(); previewView();
    } else if (gesture.type === 'drag') {
      const p = toSvg(e.clientX, e.clientY);
      const it = gesture.drag.it;
      if (catalogOf(it.type).wall) {
        // Se mueve desde el punto por donde lo cogiste y no se sale de la pared
        const w = screenToWall(p.x, p.y, room.size, true);
        const span = catalogOf(it.type).span;
        // En pasos de media casilla: así un cuadro puede quedar centrado encima de la chimenea o de una ventana
        const np = Math.max(0, Math.min(room.size - span, Math.round((w.t - gesture.drag.wo) * 2) / 2));
        if ((w.wall !== it.wall || np !== it.p) && canPlaceWall(room, it, w.wall, np)) { it.wall = w.wall; it.p = np; draw(); }
      } else {
        // Los objetos pequeños se pueden subir a la repisa de la chimenea (y moverse por ella, o bajarlos)
        if (catalogOf(it.type).small) {
          const m = screenToMantel(p.x, p.y);
          const fpl = overFireplace(room, m.x, m.y);
          if (fpl) {
            const sl = mantelSlotAt(fpl, m.x, m.y);
            if ((it.on !== fpl.id || it.slot !== sl) && mantelFree(room, it, fpl, sl)) { it.on = fpl.id; it.slot = sl; it.x = fpl.x; it.y = fpl.y; draw(); }
            return;
          }
        }
        const f = screenToFloor(p.x, p.y);
        const nx = Math.round(f.x - gesture.drag.ox), ny = Math.round(f.y - gesture.drag.oy);
        if (onMantel(it)) {
          if (canPlace(room, { ...it, on: undefined }, nx, ny)) { delete it.on; delete it.slot; it.x = nx; it.y = ny; draw(); }
        } else if ((nx !== it.x || ny !== it.y) && canPlace(room, it, nx, ny)) { it.x = nx; it.y = ny; draw(); }
      }
    }
  });
  const end = (e) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.delete(e.pointerId);
    if (!gesture) return;
    if (gesture.type === 'tap' && pointers.size === 0) onTap(e, gesture.id);
    if (gesture.type === 'drag') saveRoom(room);
    if (pointers.size === 0) {
      if (gesture.type === 'pan' || gesture.type === 'pinch') applyView();
      gesture = null;
    } else if (gesture.type === 'pinch') {
      // Al levantar uno de los dos dedos se sigue moviendo con el otro
      const [a] = [...pointers.values()];
      applyView();
      gesture = { type: 'pan', sx: a.x, sy: a.y, start: { ...view } };
    }
  };
  svg.addEventListener('pointerup', end);
  svg.addEventListener('pointercancel', end);
  svg.addEventListener('wheel', (e) => {
    e.preventDefault();
    view.scale *= e.deltaY < 0 ? 1.12 : 1 / 1.12;
    clampView(); previewView(); settleView(180);
  }, { passive: false });

  function onTap(e, id) {
    if (!edit) {
      const it = id && room.items.find((i) => i.id === id);
      if (it?.type === 'shelf') {
        openShelf(it.id, { origin: { x: e.clientX, y: e.clientY }, onChange: async () => { books = await getBooks(); Object.assign(room, await getRoom()); draw(); } });
      } else if (it?.type === 'cat') {
        toast(['Miau 🐾', 'Prrrr…', '¿Lees un capítulo más?', 'Zzz…'][Math.floor(Math.random() * 4)]);
      } else if (it?.type === 'clock') {
        toast(new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }));
      }
      return;
    }
    // Modo decorar
    const p = toSvg(e.clientX, e.clientY);
    if (placing) {
      const c = catalogOf(placing.type);
      const item = { id: placing.type + '-' + Date.now().toString(36), type: placing.type, rot: 0, color: c.color };
      if (placing.type === 'shelf') { item.name = 'Nueva estantería'; item.tag = ''; }
      if (c.wall) {
        const w = screenToWall(p.x, p.y, room.size);
        if (!w) return toast('Toca una pared para colgarlo');
        // Se cuelga centrado donde tocas, en pasos de media casilla
        w.p = Math.max(0, Math.min(room.size - c.span, Math.round((w.t - c.span / 2) * 2) / 2));
        if (!canPlaceWall(room, item, w.wall, w.p)) {
          const alt = [0.5, -0.5, 1, -1].map((d) => w.p + d).find((p) => p >= 0 && p <= room.size - c.span && canPlaceWall(room, item, w.wall, p));
          if (alt == null) return toast('No cabe ahí');
          w.p = alt;
        }
        item.wall = w.wall; item.p = w.p;
      } else {
        const f = screenToFloor(p.x, p.y);
        let x = Math.floor(f.x), y = Math.floor(f.y);
        const under = placing.type === 'shelf' && id && room.items.find((i) => i.id === id && i.type === 'shelf');
        // Un objeto pequeño tocando la chimenea se pone encima, en la repisa
        const m = screenToMantel(p.x, p.y);
        const tapped = id && room.items.find((i) => i.id === id);
        const fpl = c.small && (tapped?.type === 'fireplace' ? tapped : tapped && onMantel(tapped) ? room.items.find((i) => i.id === tapped.on) : overFireplace(room, m.x, m.y, 0));
        if (fpl) {
          const sl = mantelSpot(room, item, fpl, mantelSlotAt(fpl, m.x, m.y));
          if (sl == null) return toast('Ya no cabe nada más en la repisa');
          Object.assign(item, { on: fpl.id, slot: sl, x: fpl.x, y: fpl.y });
        } else if (under && !under.on && !toppedBy(room, under)) {
          Object.assign(item, { on: under.id, x: under.x, y: under.y, rot: under.rot, color: under.color || item.color });
        } else if (under && !canPlace(room, item, x, y)) {
          return toast('Esa ya tiene otra encima');
        } else if (!canPlace(room, item, x, y)) {
          item.rot = 1;
          if (!canPlace(room, item, x, y)) return toast('No cabe ahí, prueba otro sitio');
        }
        if (!item.on) Object.assign(item, { x, y });
      }
      room.items.push(item);
      selectedId = item.id;
      placing = null;
      saveRoom(room);
      draw(); renderEditBar();
      if (item.type === 'shelf') renameShelf(item);
      return;
    }
    selectedId = id && id !== selectedId ? id : (id ? selectedId : null);
    if (!id) selectedId = null;
    draw(); renderEditBar();
  }

  async function renameShelf(it) {
    const name = await promptDialog('Nombre de la estantería', it.name || '');
    if (name) { it.name = name; await saveRoom(room); draw(); }
  }

  // ---- Barra inferior ----
  const continueCard = h('div');
  const tools = h('div', { class: 'room-tools' },
    iconBtn('zoomin', () => { view.scale *= 1.25; clampView(); applyView(); }, 'Acercar'),
    iconBtn('zoomout', () => { view.scale /= 1.25; clampView(); applyView(); }, 'Alejar'),
    h('button', { class: 'pill', onclick: () => setEdit(true) }, icon('brush', 18), 'Decorar'));
  const editBar = h('div', { class: 'edit-bar hidden' });
  overlay.append(tools, continueCard, editBar);

  async function renderContinue() {
    continueCard.innerHTML = '';
    if (edit) return;
    const started = books.filter(isStarted).sort((a, b) => (b.lastOpenedAt || 0) - (a.lastOpenedAt || 0));
    const reading = started[0];
    if (!reading) {
      if (!books.length) {
        continueCard.append(h('div', { class: 'continue-card empty' },
          h('div', {}, h('strong', {}, 'Tu biblioteca está vacía'), h('p', { class: 'muted' }, 'Añade un EPUB o un PDF, o compártelo desde Telegram.')),
          btn('Añadir', pickFiles, 'primary')));
      }
      return;
    }
    const url = coverUrl(reading);
    continueCard.append(h('button', { class: 'continue-card', onclick: () => nav(`#/leer/${reading.id}`) },
      url ? h('img', { src: url, alt: '' }) : h('div', { class: 'mini-cover', style: { background: reading.spineColor } }),
      h('div', { class: 'cc-text' },
        h('span', { class: 'muted small' }, 'Seguir leyendo'),
        h('strong', {}, reading.title),
        h('div', { class: 'progress thin' }, h('div', { class: 'progress-fill', style: { width: `${Math.round((reading.progress || 0) * 100)}%` } }))),
      h('span', { class: 'cc-pct' }, `${Math.round((reading.progress || 0) * 100)}%`)));
    if (started.length) {
      continueCard.append(h('button', { class: 'pill started-btn', onclick: () => showStarted(started) }, icon('book', 16), started.length > 1 ? `Ver mis ${started.length} libros empezados` : 'Ver libros empezados'));
    }
  }
  // Libros empezados: tocar abre el libro; mantener pulsado da opciones (quitar de la lista, con confirmación)
  function showStarted(list) {
    const s = sheet(h('div', { class: 'stack' }, list.map((b) => {
      const url = coverUrl(b), pct = Math.round((b.progress || 0) * 100);
      const card = h('button', { class: 'continue-card flat started-card' },
        url ? h('img', { src: url, alt: '' }) : h('div', { class: 'mini-cover', style: { background: b.spineColor } }),
        h('div', { class: 'cc-text' },
          h('strong', {}, b.title),
          h('span', { class: 'muted small' }, b.author || ''),
          h('div', { class: 'progress thin' }, h('div', { class: 'progress-fill', style: { width: `${pct}%` } }))),
        h('span', { class: 'cc-pct' }, `${pct}%`));
      onLongPress(card, () => startedOptions(b, s), () => { s.close(); nav(`#/leer/${b.id}`); });
      return card;
    }), h('p', { class: 'muted small', style: { textAlign: 'center' } }, 'Mantén pulsado un libro para quitarlo de esta lista.')), { title: 'Libros empezados', tall: true });
  }
  function startedOptions(b, parent) {
    const o = sheet(h('div', { class: 'stack' },
      btn([icon('trash', 18), ' Quitar de empezados'], async () => {
        o.close();
        if (!(await confirmDialog(`¿Quitar «${b.title}» de tus libros empezados? Seguirá en tu biblioteca y se guarda por dónde ibas.`, { ok: 'Quitar', danger: true }))) return;
        b.status = 'pendiente';
        await putBook(b);
        parent.close();
        toast('Quitado de empezados');
        window.dispatchEvent(new Event('library-changed'));
      }, 'danger'),
      btn([icon('book', 18), ' Ver la ficha del libro'], () => { o.close(); parent.close(); openBook(b.id, { nav }); }, 'ghost')),
    { title: b.title });
  }
  renderContinue();

  function setEdit(on) {
    edit = on; selectedId = null; placing = null;
    tools.classList.toggle('hidden', on);
    editBar.classList.toggle('hidden', !on);
    wrap.classList.toggle('editing', on);
    draw(); renderEditBar(); renderContinue();
  }

  function renderEditBar() {
    editBar.innerHTML = '';
    if (!edit) return;
    const sel = room.items.find((i) => i.id === selectedId);
    if (sel) {
      const c = catalogOf(sel.type);
      const actions = h('div', { class: 'row gap wrap center' });
      if (!c.wall && (c.w !== c.d || c.turnable) && !onMantel(sel)) actions.append(h('button', { class: 'pill', onclick: () => rotate(baseOf(room, sel)) }, icon('rotate', 18), 'Girar'));
      if (c.wall) actions.append(h('button', { class: 'pill', onclick: () => moveWall(sel) }, icon('move', 18), 'Otra pared'));
      if (sel.type === 'shelf') actions.append(h('button', { class: 'pill', onclick: () => renameShelf(sel) }, icon('edit', 18), 'Nombre'));
      if (sel.type === 'shelf' && !sel.on && !toppedBy(room, sel)) actions.append(h('button', { class: 'pill', onclick: () => stackOn(sel) }, '📚 ', 'Poner otra encima'));
      if (sel.type === 'shelf') {
        // Plantas en la estantería, de 0 a 5: cada toque añade una (y después de 5 vuelve a 0)
        const n = sel.plants || 0;
        actions.append(h('button', { class: 'pill', onclick: () => { sel.plants = (n + 1) % 6; saveRoom(room); draw(); renderEditBar(); } },
          '🪴 ', n ? `Plantas: ${n}` : 'Añadir plantas'));
      }
      if (VIEW_TYPES.includes(sel.type)) actions.append(h('button', { class: 'pill', onclick: () => {
        const i = VIEWS.findIndex((v) => v[0] === viewOf(sel));
        sel.view = VIEWS[(i + 1) % VIEWS.length][0]; draw(); saveRoom(room); renderEditBar();
      } }, '🏞️ ', `Vista: ${viewLabel(viewOf(sel))}`));
      if (c.art) actions.append(h('button', { class: 'pill', onclick: () => {
        const i = ARTS.findIndex((a) => a[0] === artOf(sel));
        sel.art = ARTS[(i + 1) % ARTS.length][0]; draw(); saveRoom(room); renderEditBar();
      } }, '🖼️ ', artLabel(artOf(sel))));
      if (c.colorable || sel.type === 'shelf') {
        actions.append(h('button', { class: 'pill', onclick: () => focusOn(sel) || pickColor(sel.color || c.color || '#888888', {
          title: `Color: ${sel.name || c.label}`,
          onInput: (col) => { sel.color = col; draw(); },
          onDone: () => { saveRoom(room); renderEditBar(); },
        }) }, h('span', { class: 'dot', style: { background: sel.color || c.color || '#888888' } }), 'Color'));
      }
      if (sel.type !== 'shelf') {
        actions.append(sel.shared
          ? h('span', { class: 'pill muted' }, icon('check', 18), 'En todas las salas')
          : h('button', { class: 'pill', onclick: async () => {
            addToAllRooms(room, sel); await saveRoom(room); renderEditBar();
            toast(`«${c.label}» puesto en todas las salas`);
          } }, icon('room', 18), 'Poner en todas las salas'));
      }
      actions.append(h('button', { class: 'pill danger', onclick: () => remove(sel) }, icon('trash', 18), 'Quitar'));
      editBar.append(
        h('div', { class: 'edit-head' }, h('strong', {}, sel.name || c.label), h('span', { class: 'muted small' }, c.wall ? 'Arrástralo por la pared' : c.small && room.items.some((i) => i.type === 'fireplace') ? 'Arrástralo; también a la chimenea' : 'Arrástralo para moverlo'),
          btn('Listo', () => { selectedId = null; draw(); renderEditBar(); }, 'ghost small')),
        actions);
      return;
    }
    // Pestañas: muebles de siempre, los de cada tema (castillo, cuento…) y, si toca, la decoración de temporada
    const seasons = activeSeasons(), groups = Object.keys(GROUPS);
    if (palTab !== 'muebles' && !seasons.includes(palTab) && !groups.includes(palTab)) palTab = 'muebles';
    const tabs = h('div', { class: 'chips scroll pal-tabs' },
      [...seasons.map((k) => [k, `${SEASONS[k].emoji} ${SEASONS[k].label}`]), ['muebles', 'Muebles'], ...groups.map((k) => [k, GROUPS[k]])].map(([k, l]) =>
        h('button', { class: `chip ${palTab === k ? 'on' : ''}`, onclick: () => { palTab = k; placing = null; renderEditBar(); } }, l)));
    const palette = h('div', { class: 'palette' });
    for (const c of CATALOG.filter((x) => (x.season || x.group || 'muebles') === palTab)) {
      const pv = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      pv.innerHTML = itemPreview(c.type);
      const b = h('button', { class: `pal-item ${placing?.type === c.type ? 'on' : ''}`, onclick: () => { placing = placing?.type === c.type ? null : c; renderEditBar(); if (placing) toast(c.wall ? 'Toca una pared para colgarlo' : c.type === 'shelf' ? 'Toca el suelo, o toca una estantería para ponerla encima' : c.small && room.items.some((i) => i.type === 'fireplace') ? 'Toca el suelo, o la chimenea para ponerlo encima' : 'Toca el suelo para colocarlo'); } }, pv, h('span', {}, c.label));
      palette.append(b);
    }
    editBar.append(
      h('div', { class: 'edit-head' },
        h('strong', {}, placing ? `Colocar: ${placing.label}` : 'Decorar'),
        h('span', { class: 'muted small' }, placing ? 'Toca dónde quieres ponerlo' : 'Toca un objeto para editarlo'),
        h('div', { class: 'row gap' },
          h('button', { class: 'pill', onclick: themesSheet }, icon('room', 18), 'Temas'),
          h('button', { class: 'pill', onclick: roomOptions }, icon('settings', 18), 'Sala'),
          btn('Terminar', () => setEdit(false), 'primary small'))),
      tabs, palette);
    requestAnimationFrame(() => { const on = tabs.querySelector('.on'); if (on) tabs.scrollLeft = on.offsetLeft - tabs.clientWidth / 2 + on.offsetWidth / 2; });
    // Ajustar el encuadre de las miniaturas una vez en pantalla
    requestAnimationFrame(() => palette.querySelectorAll('svg').forEach((s) => {
      try { const bb = s.getBBox(); s.setAttribute('viewBox', `${bb.x - 3} ${bb.y - 3} ${bb.width + 6} ${bb.height + 6}`); } catch {}
    }));
  }

  // Mueve la vista para que el objeto quede en la parte de arriba (la de abajo la tapa el selector de color)
  function focusOn(it) {
    const el = svg.querySelector(`[data-id="${it.id}"]`);
    if (!el) return;
    const bb = el.getBoundingClientRect(), wr = wrap.getBoundingClientRect(), m = svg.getScreenCTM();
    if (!m) return;
    const tx = wr.left + wr.width / 2, ty = (Math.max(wr.top, 0) + window.innerHeight * 0.54) / 2;
    view.cx += (bb.left + bb.width / 2 - tx) / m.a;
    view.cy += (bb.top + bb.height / 2 - ty) / m.d;
    clampView(); applyView();
  }
  async function stackOn(under) {
    const item = { id: 'shelf-' + Date.now().toString(36), type: 'shelf', on: under.id, x: under.x, y: under.y, rot: under.rot, color: under.color || catalogOf('shelf').color, name: 'Nueva estantería', tag: '' };
    room.items.push(item);
    selectedId = item.id;
    await saveRoom(room);
    draw(); renderEditBar();
    renameShelf(item);
  }
  function rotate(it) {
    const nr = (it.rot + 1) % 2;
    if (canPlace(room, it, it.x, it.y, nr)) { it.rot = nr; }
    else {
      const fp = footprint({ ...it, rot: nr });
      let done = false;
      for (const [dx, dy] of [[-1, 0], [0, -1], [-1, -1], [1, 0], [0, 1]]) {
        if (canPlace(room, it, it.x + dx, it.y + dy, nr)) { it.x += dx; it.y += dy; it.rot = nr; done = true; break; }
      }
      if (!done) return toast(fp ? 'No hay sitio para girarlo aquí' : '');
    }
    saveRoom(room); draw();
  }
  function moveWall(it) {
    const other = it.wall === 'a' ? 'b' : 'a';
    const span = catalogOf(it.type).span;
    for (let p = 0; p <= room.size - span; p++) {
      if (canPlaceWall(room, it, other, p)) { it.wall = other; it.p = p; saveRoom(room); draw(); return; }
    }
    toast('No hay sitio libre en la otra pared');
  }
  async function remove(it) {
    if (it.type === 'shelf') {
      const n = books.filter((b) => b.shelfId === it.id).length;
      const others = room.items.filter((i) => i.type === 'shelf' && i.id !== it.id).sort((a, b) => !!a.auto - !!b.auto);
      if (!others.length) return toast('Necesitas al menos una estantería');
      if (n && !(await confirmDialog(`Esta estantería tiene ${n} libro(s). Se moverán a «${others[0].name}».`, { ok: 'Quitar', danger: true }))) return;
      for (const b of books.filter((b) => b.shelfId === it.id)) { b.shelfId = others[0].id; await putBook(b); }
    }
    // Adornos: quitarlo solo de esta sala o de todas
    if (it.type !== 'shelf' && (it.shared || otherRooms(room) || room.common?.length)) {
      const label = catalogOf(it.type).label;
      const where = await choiceDialog(it.shared
        ? `«${label}» está en todas las salas. ¿De dónde lo quitas?`
        : `¿Quitar «${label}» solo de esta sala, o quitar los «${label}» de todas las salas?`, [
        { value: 'one', label: 'Solo de esta sala', kind: 'primary' },
        { value: 'all', label: 'De todas las salas', kind: 'danger' },
      ]);
      if (!where) return;
      if (where === 'all') {
        removeFromAllRooms(room, it);
        selectedId = null;
        await saveRoom(room);
        draw(); renderEditBar();
        return;
      }
    }
    const top = toppedBy(room, it);
    if (top && it.type === 'shelf') delete top.on;
    // Lo que había en la repisa baja al suelo
    if (it.type === 'fireplace') for (const o of room.items.filter((o) => o.on === it.id)) { room.items = room.items.filter((x) => x !== it); dropToFloor(room, o); }
    room.items = room.items.filter((i) => i.id !== it.id);
    selectedId = null;
    await saveRoom(room);
    draw(); renderEditBar();
  }

  function roomOptions() {
    const body = h('div', { class: 'stack' });
    body.append(h('button', { class: 'pill', onclick: () => { s.close(); themesSheet(); } }, icon('room', 18), 'Elegir una sala ya decorada'));
    body.append(h('label', { class: 'label' }, 'Color de las paredes'));
    const walls = h('div', { class: 'swatches' });
    for (const c of WALL_OPTIONS) walls.append(h('button', { class: `swatch ${room.wall === c ? 'on' : ''}`, style: { background: c }, onclick: () => { room.wall = c; saveRoom(room); draw(); s.close(); roomOptions(); } }));
    walls.append(h('button', { class: 'swatch custom', title: 'Más colores', style: { background: 'conic-gradient(#e0554a, #f2c94c, #6fbf73, #4aa3df, #9b7cc2, #e0554a)' },
      onclick: () => { s.close(); pickColor(room.wall, { title: 'Color de las paredes', onInput: (col) => { room.wall = col; draw(); }, onDone: () => { saveRoom(room); roomOptions(); } }); } }));
    body.append(walls);
    body.append(h('label', { class: 'label' }, 'Pared'));
    const wstyles = h('div', { class: 'chips' });
    for (const w of WALL_STYLES) wstyles.append(h('button', { class: `chip ${(room.wallStyle || 'plain') === w.id ? 'on' : ''}`, onclick: () => { room.wallStyle = w.id; saveRoom(room); draw(); s.close(); roomOptions(); } }, w.label));
    body.append(wstyles);
    body.append(h('label', { class: 'label' }, 'Suelo'));
    const floors = h('div', { class: 'chips' });
    for (const f of FLOOR_OPTIONS) floors.append(h('button', { class: `chip ${room.floor === f.id ? 'on' : ''}`, onclick: () => { room.floor = f.id; saveRoom(room); draw(); s.close(); roomOptions(); } }, f.label));
    body.append(floors);
    body.append(h('label', { class: 'label' }, `Tamaño de la sala: ${room.size} × ${room.size}`));
    const sizes = h('div', { class: 'chips' });
    for (const n of [6, 8, 10, 12, 14, 16, 20]) sizes.append(h('button', { class: `chip ${room.size === n ? 'on' : ''}`, onclick: () => resize(n) }, `${n} × ${n}`));
    body.append(sizes);
    const s = sheet(body, { title: 'La sala' });
    function resize(n) {
      const fits = room.items.every((it) => {
        const c = catalogOf(it.type);
        if (c.wall) return it.p + c.span <= n;
        const fp = footprint(it); return it.x + fp.w <= n && it.y + fp.d <= n;
      });
      if (!fits) return toast('Hay objetos fuera de ese tamaño. Muévelos primero.');
      room.size = n; saveRoom(room);
      Object.assign(base, roomViewBox(n, room));
      view = { cx: base.x + base.w / 2, cy: base.y + base.h / 2, scale: 1 };
      draw(); s.close(); roomOptions();
    }
  }

  // Salas ya decoradas: cambian paredes, suelo y adornos; las estanterías y los libros no se tocan
  function themesSheet() {
    const body = h('div', { class: 'stack' });
    body.append(h('p', { class: 'muted small' }, 'Elige una sala. Cada sala guarda su decoración: si la cambias y te vas a otra, al volver está como la dejaste. Tus estanterías y tus libros son los mismos en todas, y las ventanas, balcones y chimeneas van siempre en el mismo sitio.'));
    if (room.prevDecor) {
      const prev = themeById(room.prevDecor.theme);
      body.append(h('button', { class: 'pill', onclick: async () => {
        restorePrevDecor(room); await saveRoom(room); s.close(); draw(); renderEditBar();
        toast('Has vuelto a la decoración anterior');
      } }, icon('rotate', 18), prev ? `Volver a la anterior (${prev.label})` : 'Volver a la decoración anterior'));
    }
    const grid = h('div', { class: 'theme-grid' });
    // Las miniaturas son imágenes ya pintadas (y guardadas): se van poniendo de una en una
    const thumbs = [];
    for (const t of THEMES) {
      const pv = h('div', { class: 'theme-thumb' });
      thumbs.push([t, pv]);
      const on = room.theme === t.id, mine = !on && room.decors?.[t.id];
      grid.append(h('button', { class: `theme-card ${on ? 'on' : ''}`, onclick: () => pick(t) }, pv,
        h('strong', {}, t.label), h('span', { class: 'muted small' }, on ? 'Es la que tienes ahora' : mine ? 'Con tu decoración guardada' : t.desc)));
    }
    body.append(grid);
    const s = sheet(body, { title: 'Salas decoradas', tall: true });
    (async () => {
      for (const [t, pv] of thumbs) {
        if (!pv.isConnected && !document.body.contains(grid)) return;
        const url = await themeThumb(t, SAMPLE_BOOKS);
        if (url) pv.append(h('img', { src: url, alt: '', decoding: 'async' }));
      }
    })();
    async function pick(t) {
      if (room.theme === t.id) {
        // La que ya tienes: se puede dejar como venía de serie
        if (!(await confirmDialog(`¿Dejar «${t.label}» como venía de serie? Se quitan los cambios que le hiciste a esta sala (tus estanterías y libros no se tocan).`, { ok: 'Dejarla de serie', danger: true }))) return;
        applyTheme(room, t, { fresh: true });
        await saveRoom(room);
        s.close(); draw(); renderEditBar();
        toast(`«${t.label}» como venía de serie`);
        return;
      }
      const saved = applyTheme(room, t);
      await saveRoom(room);
      s.close(); draw(); renderEditBar();
      toast(saved ? `«${t.label}», como la dejaste` : `Sala «${t.label}» lista`);
    }
  }

  // Refrescar el reloj y la ventana cada minuto
  const timer = setInterval(() => { if (!gesture) draw(); }, 60000);
  return () => clearInterval(timer);
}

// ---------------------------------------------------------------------------
// Vista de lista
// ---------------------------------------------------------------------------
const STATUS = { pendiente: 'Pendiente', leyendo: 'Leyendo', leido: 'Leído', abandonado: 'Abandonado' };
export { STATUS };

async function listView(container, nav) {
  const books = await getBooks();
  const tags = allTags(books);
  const room = await getRoom();
  const app = await getAppSettings();
  let filter = app.listFilter || 'all';
  let group = app.listGroup || 'tag';
  let sort = app.listSort || 'recent';

  const chips = h('div', { class: 'chips scroll' });
  const controls = h('div', { class: 'list-controls' },
    selectEl('Agrupar', group, LIST_GROUPS, (v) => { group = v; app.listGroup = v; saveAppSettings(app); draw(); }),
    selectEl('Ordenar', sort, LIST_SORTS, (v) => { sort = v; app.listSort = v; saveAppSettings(app); draw(); }));
  const list = h('div', { class: 'book-groups' });
  container.append(h('div', { class: 'list-view' }, chips, controls, list));

  function renderChips() {
    chips.innerHTML = '';
    const opts = [['all', 'Todos'], ...(books.some((b) => b.nuevo) ? [['nuevos', `Nuevos · ${books.filter((b) => b.nuevo).length}`]] : []), ...(books.some(isStarted) ? [['leyendo', `Empezados · ${books.filter(isStarted).length}`]] : []), ['pendiente', 'Pendientes'], ['leido', 'Leídos'], ...tags.map((t) => ['t:' + t.name, '#' + t.name])];
    for (const [id, label] of opts) {
      chips.append(h('button', { class: `chip ${filter === id ? 'on' : ''}`, onclick: () => { filter = id; app.listFilter = id; saveAppSettings(app); renderChips(); draw(); } }, label));
    }
  }

  function draw() {
    list.innerHTML = '';
    let arr = books.filter((b) => filter === 'all' || (filter === 'nuevos' ? b.nuevo : filter === 'leyendo' ? isStarted(b) : filter.startsWith('t:') ? hasTag(b, tagKey(filter.slice(2))) : b.status === filter));
    const cmp = {
      recent: (a, b) => (b.lastOpenedAt || b.addedAt) - (a.lastOpenedAt || a.addedAt),
      added: (a, b) => (b.addedAt || 0) - (a.addedAt || 0),
      title: (a, b) => a.title.localeCompare(b.title),
      author: (a, b) => (a.author || '').localeCompare(b.author || ''),
      rating: (a, b) => (b.rating || 0) - (a.rating || 0),
      progress: (a, b) => (b.progress || 0) - (a.progress || 0),
    }[sort] || ((a, b) => (b.lastOpenedAt || b.addedAt) - (a.lastOpenedAt || a.addedAt));
    arr.sort(cmp);
    if (!arr.length) {
      list.append(h('div', { class: 'empty-state' }, h('p', {}, books.length ? 'No hay libros con este filtro.' : 'Aún no tienes libros.'), books.length ? null : btn('Añadir libro', pickFiles, 'primary')));
      return;
    }
    const groups = new Map();
    // Las estanterías en el mismo orden que en la sala; los libros sin una válida van a la primera, como en la sala
    const manualShelves = room.items.filter((i) => i.type === 'shelf' && !i.auto);
    const shelfRank = (name) => { const i = manualShelves.findIndex((s) => s.name === name); return i < 0 ? 999 : i; };
    const keyOf = (b) => {
      if (group === 'saga') return b.saga || 'Libros independientes';
      if (group === 'shelf') return (manualShelves.find((s) => s.id === b.shelfId) || manualShelves[0])?.name || 'Sin estantería';
      if (group === 'author') return b.author || 'Autor desconocido';
      if (group === 'status') return STATUS[b.status] || 'Pendiente';
      return '';
    };
    const put = (k, b) => { if (!groups.has(k)) groups.set(k, []); groups.get(k).push(b); };
    for (const b of arr) {
      // Con «Por #» un libro sale en cada uno de sus #
      if (group === 'tag') { if (b.tags?.length) b.tags.forEach((t) => put('#' + t, b)); else put('Sin #', b); }
      else put(keyOf(b), b);
    }
    const keys = [...groups.keys()].sort((a, b) => {
      if (group === 'shelf') return shelfRank(a) - shelfRank(b);
      const last = /^(Sin |Libros independientes|Autor desconocido)/;
      if (group === 'tag' && last.test(a) === last.test(b)) return groups.get(b).length - groups.get(a).length || a.localeCompare(b);
      if (last.test(a) !== last.test(b)) return last.test(a) ? 1 : -1;
      return a.localeCompare(b);
    });
    for (const k of keys) {
      let items = groups.get(k);
      if (group === 'saga' && k !== 'Libros independientes') items = sortBooksForShelf(items);
      list.append(h('section', { class: 'book-group' },
        k ? h('h3', { class: 'group-title' }, k, h('span', { class: 'muted small' }, ` · ${items.length}`)) : null,
        h('div', { class: 'cover-grid' }, items.map((b) => bookCard(b, nav)))));
    }
  }
  renderChips(); draw();
  return null;
}

function selectEl(label, value, options, onChange) {
  const sel = h('select', { class: 'select', 'aria-label': label });
  for (const [v, l] of options) sel.append(h('option', { value: v, selected: v === value }, l));
  sel.addEventListener('change', () => onChange(sel.value));
  return sel;
}

export function bookCard(b, nav) {
  const url = coverUrl(b);
  const pct = Math.round((b.progress || 0) * 100);
  return h('button', { class: 'book-card', onclick: () => openBook(b.id, { nav }) },
    h('div', { class: 'cover', style: { '--spine': b.spineColor } },
      url ? h('img', { src: url, alt: '', loading: 'lazy' }) : h('div', { class: 'cover-fallback', html: `<span>${escapeHtml(b.title)}</span><small>${escapeHtml(b.author || '')}</small>` }),
      b.saga ? h('span', { class: 'saga-badge' }, b.sagaIndex ? `#${b.sagaIndex}` : 'Saga') : null,
      pct > 0 ? h('div', { class: 'progress thin on-cover' }, h('div', { class: 'progress-fill', style: { width: `${pct}%` } })) : null),
    h('div', { class: 'book-card-title' }, b.title),
    h('div', { class: 'book-card-author muted' }, b.author || ''),
    b.rating ? h('div', { class: 'mini-stars' }, '★'.repeat(Math.round(b.rating))) : null);
}

// Mantener pulsado (móvil) o clic derecho (ordenador). Un toque normal hace onTap.
function onLongPress(el, onLong, onTap) {
  let timer = null, fired = false, start = null;
  const cancel = () => { clearTimeout(timer); timer = null; };
  el.addEventListener('pointerdown', (e) => {
    fired = false; start = [e.clientX, e.clientY];
    cancel();
    timer = setTimeout(() => { fired = true; timer = null; navigator.vibrate?.(15); onLong(); }, 550);
  });
  el.addEventListener('pointermove', (e) => { if (start && Math.hypot(e.clientX - start[0], e.clientY - start[1]) > 10) cancel(); });
  el.addEventListener('pointerup', cancel);
  el.addEventListener('pointercancel', cancel);
  el.addEventListener('contextmenu', (e) => { e.preventDefault(); if (!fired) { cancel(); fired = true; onLong(); } });
  el.addEventListener('click', (e) => { if (fired) { e.preventDefault(); fired = false; return; } onTap(); });
}
