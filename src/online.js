// Búsqueda de sinopsis y portadas en internet, sin claves: Apple Books (tienda española, sinopsis de
// editorial en español), Google Books, Wikipedia (también la inglesa, a través de Wikidata, que conoce el
// título en español) y Open Library. Google Books sin clave se queda muchas veces sin cupo (error 429),
// así que se busca en todas a la vez y se junta lo que llegue. Lo que solo está en inglés se traduce.
import { stripHtml } from './epubmeta.js';

const fold = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9ñ ]+/g, ' ').replace(/\s+/g, ' ').trim();

async function getJson(url, ms = 9000) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(url, { signal: ctl.signal });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return await r.json();
  } finally { clearTimeout(t); }
}

async function fromGoogle(book, title, author) {
  const out = [];
  const q = [];
  if (book.isbn) q.push(`isbn:${book.isbn}`);
  q.push(`intitle:${title}${author ? ` inauthor:${author}` : ''}`);
  q.push(`${title} ${author}`.trim());
  for (const query of q) {
    let data;
    try { data = await getJson(`https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(query)}&maxResults=6&printType=books`); }
    catch (e) { console.warn('Google Books', e); return out; } // sin cupo o sin conexión: no insistir
    for (const it of data.items || []) {
      const v = it.volumeInfo || {};
      if (!v.description && !v.imageLinks) continue;
      out.push({
        source: 'Google Books',
        title: v.title,
        author: (v.authors || []).join(', '),
        description: stripHtml(v.description || ''),
        cover: (v.imageLinks?.thumbnail || v.imageLinks?.smallThumbnail || '').replace('http://', 'https://').replace('&edge=curl', ''),
        pages: v.pageCount || 0,
        categories: v.categories || [],
        language: v.language,
        year: (v.publishedDate || '').slice(0, 4),
      });
    }
    if (out.some((r) => r.description)) break;
  }
  return out;
}

// Wikipedia en español: la entrada de la novela suele resumir de qué trata
async function fromWikipedia(title, author) {
  const out = [];
  const ft = fold(title), surname = fold(author).split(' ').pop() || '';
  const searches = [`intitle:"${title}" ${author}`.trim(), `${title} ${author} novela`.trim()];
  const seen = new Set();
  for (const s of searches) {
    let data;
    try {
      data = await getJson('https://es.wikipedia.org/w/api.php?action=query&format=json&origin=*&redirects=1'
        + `&generator=search&gsrsearch=${encodeURIComponent(s)}&gsrlimit=5`
        + '&prop=extracts|pageimages&exintro=1&explaintext=1&exchars=1500&piprop=thumbnail&pithumbsize=400');
    } catch (e) { console.warn('Wikipedia', e); return out; }
    const pages = Object.values(data.query?.pages || {}).sort((a, b) => (a.index || 0) - (b.index || 0));
    for (const p of pages) {
      if (seen.has(p.pageid)) continue;
      seen.add(p.pageid);
      const pt = fold(p.title.replace(/\(.*?\)/g, '')), ex = fold(p.extract);
      // Solo páginas que sean de este libro: título parecido y que hable de su autor o de una novela/libro
      const sameTitle = pt === ft || pt.startsWith(ft) || ft.startsWith(pt) || ex.startsWith(ft);
      const aboutBook = (surname && ex.includes(surname)) || /\b(novela|libro|saga|relato|cuento|poemario|ensayo)\b/.test(ex);
      if (!sameTitle || !aboutBook || !p.extract) continue;
      out.push({
        source: 'Wikipedia',
        title: p.title,
        author: author || '',
        description: p.extract.replace(/​/g, '').replace(/\s*\n+\s*/g, '\n\n').trim(),
        cover: '',
        pages: 0,
        categories: [],
        language: 'es',
        year: '',
      });
    }
    if (out.length) break;
  }
  return out;
}

const sameTitle = (a, b) => {
  const x = fold(a).replace(/\b(edicion espanola|spanish edition)\b/g, '').trim(), y = fold(b);
  return !!x && !!y && (x === y || x.startsWith(y) || y.startsWith(x));
};
const hasAuthor = (text, author) => {
  const sur = fold(author).split(' ').pop();
  return !sur || fold(text).includes(sur);
};

// Apple Books (tienda de España): sinopsis de la editorial, en español
async function fromApple(title, author) {
  const out = [];
  for (const term of [`${title} ${author}`.trim(), title]) {
    let data;
    try { data = await getJson(`https://itunes.apple.com/search?term=${encodeURIComponent(term)}&media=ebook&country=es&limit=8`); }
    catch (e) { console.warn('Apple Books', e); return out; }
    for (const r of data.results || []) {
      if (!r.description || !sameTitle(r.trackName.replace(/\s*\(.*?\)\s*/g, ' '), title) || !hasAuthor(r.artistName, author)) continue;
      if (out.some((o) => o.title === r.trackName)) continue;
      out.push({
        source: 'Apple Books',
        title: r.trackName,
        author: r.artistName,
        description: stripHtml(r.description.replace(/<br\s*\/?>/gi, '\n')).replace(/\n{3,}/g, '\n\n').trim(),
        cover: (r.artworkUrl100 || '').replace(/\/\d+x\d+bb\./, '/600x600bb.'),
        pages: 0,
        categories: r.genres || [],
        language: 'es',
        year: (r.releaseDate || '').slice(0, 4),
      });
    }
    if (out.length) break;
  }
  return out;
}

// Wikidata sabe que «Los diarios de Matabot» es «The Murderbot Diaries»: da su artículo en Wikipedia
// en español o, si no lo hay, en inglés (que luego se traduce)
async function fromWikidata(title, author) {
  let data;
  try { data = await getJson(`https://www.wikidata.org/w/api.php?action=wbsearchentities&format=json&origin=*&language=es&uselang=es&type=item&limit=6&search=${encodeURIComponent(title)}`); }
  catch (e) { console.warn('Wikidata', e); return []; }
  const hit = (data.search || []).find((x) => sameTitle(x.label || '', title)
    && /novela|libro|saga|serie de|cuento|relato|ensayo|novel|book|trilog/i.test(x.description || '')
    && (!author || hasAuthor(x.description || '', author) || !/ de [A-ZÁÉÍÓÚ]/.test(x.description || '')));
  if (!hit) return [];
  const ent = await getJson(`https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&origin=*&props=sitelinks&ids=${hit.id}`);
  const links = ent.entities?.[hit.id]?.sitelinks || {};
  for (const lang of ['es', 'en']) {
    const page = links[lang + 'wiki']?.title;
    if (!page) continue;
    const w = await getJson(`https://${lang}.wikipedia.org/w/api.php?action=query&format=json&origin=*&redirects=1&prop=extracts&exintro=1&explaintext=1&exchars=1500&titles=${encodeURIComponent(page)}`);
    const pg = Object.values(w.query?.pages || {})[0];
    if (!pg?.extract) continue;
    return [{
      source: 'Wikipedia',
      title: lang === 'es' ? pg.title : hit.label,
      author: author || '',
      description: pg.extract.replace(/​/g, '').replace(/\s*\n+\s*/g, '\n\n').trim(),
      cover: '', pages: 0, categories: [], language: lang, year: '',
    }];
  }
  return [];
}

// Traducción automática al español (lo que solo está en inglés)
export async function toSpanish(text) {
  const parts = [];
  let cur = '';
  for (const para of text.split(/\n\n/)) {
    if ((cur + para).length > 1500 && cur) { parts.push(cur); cur = ''; }
    cur += (cur ? '\n\n' : '') + para;
  }
  if (cur) parts.push(cur);
  const out = [];
  for (const part of parts) {
    const j = await getJson(`https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=es&dt=t&q=${encodeURIComponent(part)}`);
    out.push((j[0] || []).map((x) => x[0]).join(''));
  }
  return out.join('\n\n').trim();
}

async function fromOpenLibrary(title, author) {
  const out = [];
  let data;
  try {
    data = await getJson(`https://openlibrary.org/search.json?q=${encodeURIComponent(`${title} ${author}`.trim())}&limit=4&fields=key,title,author_name,cover_i,number_of_pages_median,first_publish_year`);
  } catch (e) { console.warn('Open Library', e); return out; }
  await Promise.all((data.docs || []).map(async (d, i) => {
    let description = '';
    try {
      const w = await getJson(`https://openlibrary.org${d.key}.json`, 7000);
      description = typeof w.description === 'string' ? w.description : w.description?.value || '';
    } catch {}
    out[i] = {
      source: 'Open Library',
      title: d.title,
      author: (d.author_name || []).join(', '),
      description: description.replace(/\(\[source\].*$/s, '').replace(/-{3,}[\s\S]*$/, '').replace(/\[([^\]]+)\](\([^)]*\)|\[\d+\])/g, '$1').replace(/^\s*\[\d+\]:.*$/gm, '').replace(/\*{2,3}/g, '').trim(),
      cover: d.cover_i ? `https://covers.openlibrary.org/b/id/${d.cover_i}-L.jpg` : '',
      pages: d.number_of_pages_median || 0,
      categories: [],
      language: 'en',
      year: d.first_publish_year || '',
    };
  }));
  return out.filter(Boolean);
}

export async function searchOnline(book) {
  const title = (book.title || '').replace(/[([].*?[)\]]/g, '').replace(/\s+/g, ' ').trim();
  const author = (book.author || '').split(/[,;&]| y /)[0].trim();
  const lists = await Promise.all([
    fromApple(title, author).catch(() => []),
    fromGoogle(book, title, author).catch(() => []),
    fromWikipedia(title, author).catch(() => []),
    fromWikidata(title, author).catch(() => []),
    fromOpenLibrary(title, author).catch(() => []),
  ]);
  const results = lists.flat();
  // La misma sinopsis de Wikipedia puede llegar dos veces
  for (let i = results.length - 1; i >= 0; i--) {
    if (results.findIndex((r) => r.description && r.description === results[i].description) < i) results.splice(i, 1);
  }
  // Las sinopsis en otro idioma se traducen (las tres primeras, para no tardar)
  const foreign = results.filter((r) => r.description && r.language !== 'es').slice(0, 3);
  await Promise.all(foreign.map(async (r) => {
    try {
      r.description = await toSpanish(r.description);
      r.language = 'es';
      r.source += ' (traducida)';
    } catch (e) { console.warn('traducir', e); }
  }));
  // Primero las que tienen sinopsis, y de esas las que están en español
  const score = (r) => (r.description ? 4 : 0) + (r.language === 'es' ? 2 : 0) + (sameTitle(r.title, title) ? 1 : 0)
    + (r.source === 'Apple Books' ? 0.5 : 0);
  return results.sort((a, b) => score(b) - score(a));
}

export async function fetchImage(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error('No se pudo descargar la imagen');
  return r.blob();
}

// Para rellenar sola la sinopsis de un libro que llega sin ella: solo si el título coincide de verdad
export async function bestSynopsis(book) {
  const title = (book.title || '').replace(/[([].*?[)\]]/g, '').replace(/\s+/g, ' ').trim();
  const r = (await searchOnline(book)).find((x) => x.description && x.description.length > 80 && x.language === 'es'
    && (sameTitle(x.title, title) || x.source.startsWith('Wikipedia')));
  return r || null;
}

// Búsqueda en Google en el navegador, para lo que no esté en ningún sitio de los anteriores
export const googleUrl = (book) => `https://www.google.com/search?q=${encodeURIComponent(`sinopsis ${book.title || ''} ${book.author || ''}`.trim())}`;
