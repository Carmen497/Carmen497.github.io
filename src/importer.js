// Añadir libros: EPUB directamente, PDF convertido a EPUB.
import { readEpubMeta } from './epubmeta.js';
import { repairEpub, REPAIR_VERSION } from './epubfix.js';
import { putBook, putFile, getBook, getBooks, claimInbox, deleteInbox } from './db.js';
import { pickShelf, colorFromImage, hashColor, shrinkImage, allTags, tagKey } from './store.js';
import { h, sheet, toast } from './ui.js';

const isPdf = (f) => /pdf/i.test(f.type) || /\.pdf$/i.test(f.name);
const isEpub = (f) => /epub/i.test(f.type) || /\.epub$/i.test(f.name);

// Si las materias del libro encajan con un # que ya usas (Fantasía, Romance…), se le pone
async function guessTags(subjects) {
  const s = subjects.join(' ').toLowerCase();
  const map = [
    ['fantasia', /fantas/], ['ciencia ficcion', /ciencia ficci|science fiction|sci-fi|scifi/], ['romance', /romance|romántic|romantic|amor/],
    ['thriller', /thriller|suspense/], ['misterio', /misterio|mystery|policiac|detective|crime|crimen|negra/],
    ['historica', /hist[oó]ric/], ['juvenil', /juvenil|young adult|infantil/], ['poesia', /poes|poetry/],
    ['clasicos', /cl[aá]sic/], ['no ficcion', /ensayo|biograf|non-fiction|nonfiction|autoayuda|divulga/],
  ];
  const mine = allTags(await getBooks());
  const out = [];
  for (const [k, re] of map) {
    const t = re.test(s) && mine.find((x) => x.key === tagKey(k));
    if (t) out.push(t.name);
  }
  return out;
}

// Todos los caminos para añadir libros (botón +, Compartir, Abrir con, arrastrar) pasan por una sola
// cola con una sola ventana de progreso: si llegan más archivos mientras se convierte uno, se suman a la
// misma ventana en vez de abrir otra.
const queue = [];
let running = null, doneCount = 0, totalCount = 0;

export function importFiles(files) {
  const ok = (f) => isPdf(f) || isEpub(f) || /octet-stream/.test(f.type);
  for (const f of files) if (!ok(f) && f.inboxId) deleteInbox(f.inboxId).catch(() => {});
  files = [...files].filter(ok);
  if (!files.length) { toast('Solo se pueden añadir archivos EPUB o PDF'); return running || Promise.resolve([]); }
  for (const f of files) {
    // El mismo archivo dos veces seguidas (doble toque, o compartido dos veces) solo se añade una
    if (queue.some((x) => x.name === f.name && x.size === f.size)) {
      if (f.inboxId) deleteInbox(f.inboxId).catch(() => {});
      continue;
    }
    queue.push(f);
    totalCount++;
  }
  if (!running) running = runQueue().finally(() => { running = null; doneCount = 0; totalCount = 0; });
  return running;
}

async function runQueue() {
  const status = h('p', { class: 'muted' }, 'Preparando…');
  const bar = h('div', { class: 'progress' }, h('div', { class: 'progress-fill' }));
  const s = sheet(h('div', { class: 'dialog' }, status, bar), { title: 'Añadiendo libros' });
  const setP = (p, msg) => { bar.firstChild.style.width = `${Math.round(p * 100)}%`; if (msg) status.textContent = msg; };

  const added = [];
  const existing = await getBooks();
  while (queue.length) {
    let file = queue[0];
    const original = file;
    const prefix = totalCount > 1 ? `(${doneCount + 1}/${totalCount}) ` : '';
    try {
      let source = 'epub';
      if (isPdf(file) || (!isEpub(file) && await looksLikePdf(file))) {
        source = 'pdf';
        setP(0, `${prefix}Convirtiendo PDF a EPUB…`);
        const { pdfToEpub } = await import('./pdf2epub.js');
        file = await pdfToEpub(file, (p, m) => setP(p, prefix + m));
      }
      setP(0.95, `${prefix}Leyendo datos del libro…`);
      // Capítulos mal formados (salían como página de error): se arreglan ya al añadir el libro
      try { const fixed = await repairEpub(file); if (fixed) file = fixed; } catch (e) { console.warn('reparar epub', e); }
      const meta = await readEpubMeta(file);
      const dup = existing.find((b) => b.title.toLowerCase() === meta.title.toLowerCase() && (b.author || '') === (meta.author || ''));
      if (dup) { toast(`«${meta.title}» ya está en tu biblioteca`); continue; }

      const id = crypto.randomUUID();
      const cover = meta.cover ? await shrinkImage(meta.cover) : null;
      const book = {
        id,
        title: meta.title,
        author: meta.author,
        description: meta.description,
        descriptionSource: meta.description ? 'libro' : '',
        language: meta.language,
        publisher: meta.publisher,
        subjects: meta.subjects,
        isbn: meta.isbn,
        saga: meta.saga,
        sagaIndex: meta.sagaIndex,
        tags: await guessTags(meta.subjects || []),
        rating: 0,
        status: 'pendiente',
        notes: '',
        pages: meta.pages,
        cover,
        spineColor: (cover && await colorFromImage(cover)) || hashColor(meta.title),
        source,
        fileName: file.name,
        fileSize: file.size,
        addedAt: Date.now(),
        progress: 0,
        cfi: null,
        readSeconds: 0,
        bookmarks: [],
        xmlOk: REPAIR_VERSION,
        nuevo: true, // sale en la estantería «Libros nuevos» hasta que lo coloques
      };
      book.shelfId = await pickShelf(book);
      await putFile(id, new Blob([file], { type: 'application/epub+zip' }));
      await putBook(book);
      existing.push(book);
      added.push(book);
    } catch (e) {
      console.error(e);
      toast(`No se pudo añadir «${original.name}»: ${e.message}`, 5000);
    } finally {
      queue.shift();
      doneCount++;
      if (original.inboxId) {
        await deleteInbox(original.inboxId).catch(() => {});
        forgetClaim(original.inboxId);
      }
    }
  }
  s.close();
  if (added.length) {
    toast(added.length === 1 ? `«${added[0].title}» añadido a tu biblioteca` : `${added.length} libros añadidos`);
    window.dispatchEvent(new CustomEvent('library-changed'));
    fillSynopses(added);
  }
  return added;
}

// Los libros que llegan sin sinopsis (casi todos los PDF) la buscan solos en internet, sin esperar
async function fillSynopses(books) {
  const { bestSynopsis } = await import('./online.js');
  let n = 0;
  for (const b of books) {
    if (b.description || !navigator.onLine) continue;
    try {
      const r = await bestSynopsis(b);
      const cur = await getBook(b.id);
      if (!cur || cur.description) continue;
      cur.synopsisTried = Date.now(); // si no se encuentra, no se vuelve a buscar sola cada vez
      if (r) { cur.description = r.description; cur.descriptionSource = r.source; n++; }
      await putBook(cur);
    } catch (e) { console.warn('sinopsis', e); }
  }
  if (n) {
    toast(n === 1 ? 'Sinopsis encontrada en internet' : `${n} sinopsis encontradas en internet`);
  }
}

// Libros que ya estaban en la biblioteca sin sinopsis: se buscan una vez, poco a poco
export async function fillMissingSynopses() {
  const books = (await getBooks()).filter((b) => !b.description && !b.synopsisTried);
  if (books.length) await fillSynopses(books.slice(0, 30));
}

async function looksLikePdf(file) {
  const head = new Uint8Array(await file.slice(0, 5).arrayBuffer());
  return String.fromCharCode(...head) === '%PDF-';
}

export function pickFiles() {
  const input = h('input', { type: 'file', accept: '.epub,.pdf,application/epub+zip,application/pdf', multiple: true, style: { display: 'none' } });
  input.addEventListener('change', () => { if (input.files.length) importFiles(input.files); input.remove(); });
  document.body.append(input);
  input.click();
}

// Archivos que llegan desde "Compartir" (Telegram, etc.) o "Abrir con"
// Los que reservó esta pestaña (si se recarga a mitad, los vuelve a coger)
const CLAIMS = 'inboxReservados';
const myClaims = () => { try { return JSON.parse(sessionStorage.getItem(CLAIMS) || '[]'); } catch { return []; } };
const saveClaims = (ids) => { try { sessionStorage.setItem(CLAIMS, JSON.stringify(ids)); } catch {} };
const forgetClaim = (id) => saveClaims(myClaims().filter((x) => x !== id));

let inboxBusy = false;
export async function processInbox() {
  if (inboxBusy) return;
  inboxBusy = true;
  let items;
  try { items = await claimInbox(myClaims()); } finally { inboxBusy = false; }
  items = items.filter((it) => !queue.some((f) => f.inboxId === it.id));
  if (!items.length) return;
  saveClaims([...new Set([...myClaims(), ...items.map((it) => it.id)])]);
  const files = items.map((it) => Object.assign(new File([it.blob], it.name, { type: it.type }), { inboxId: it.id }));
  return importFiles(files);
}

export function setupInboxWatch() {
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') processInbox().catch(() => {}); });
}

export function setupLaunchQueue() {
  if ('launchQueue' in window) {
    window.launchQueue.setConsumer(async (params) => {
      if (!params.files?.length) return;
      const files = await Promise.all(params.files.map((fh) => fh.getFile()));
      importFiles(files);
    });
  }
}

// Arrastrar y soltar archivos en ordenador
export function setupDropZone() {
  window.addEventListener('dragover', (e) => { e.preventDefault(); document.body.classList.add('dragging'); });
  window.addEventListener('dragleave', (e) => { if (!e.relatedTarget) document.body.classList.remove('dragging'); });
  window.addEventListener('drop', (e) => {
    e.preventDefault();
    document.body.classList.remove('dragging');
    if (e.dataTransfer?.files?.length) importFiles(e.dataTransfer.files);
  });
}
