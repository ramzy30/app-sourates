// Ouverture sans réseau. V est l'empreinte des fichiers de l'app, écrite par scripts/version.py avant chaque mise en ligne.
const V = '008b5a5e9b7bf2b898b61e88e03afad621938bdbc70f90ca402f811a8e629d5d';
const SHELL = ['index.html', 'style.css', 'app.js', 'audio.js', 'search.js', 'phrase.js', 'offline.js', 'welcome.js', 'count.js', 'i18n.js', 'phon.js', 'i18n/fr.json', 'i18n/en.json', 'i18n/ar.json', 'i18n/de.json', 'i18n/es.json', 'i18n/id.json', 'i18n/tr.json', 'i18n/ur.json',
  'manifest.webmanifest', 'data/index.json', 'data/juz.json', 'data/tafsir.json', 'data/langs.json', 'data/names.json',
  'fonts/amiri-quran-arabic-400-normal.woff2', 'fonts/manrope-latin-wght-normal.woff2', 'icon-180.png', 'icon-192.png', 'icon-512.png'];
const at = path => new URL(path, registration.scope).href;

self.addEventListener('install', e => e.waitUntil((async () => {
  const files = await Promise.all(SHELL.map(async f => {
    const r = await fetch(at(f), { cache: 'reload' });
    if (!r.ok) throw new Error(f);
    return [f, r, new Uint8Array(await r.clone().arrayBuffer())];
  }));
  // Jamais de mélange entre deux versions : si un fichier ne correspond pas encore, on garde l'ancienne et on réessaie plus tard.
  const all = new Uint8Array(files.reduce((n, x) => n + x[2].length, 0));
  let o = 0; for (const x of files) { all.set(x[2], o); o += x[2].length; }
  const sum = [...new Uint8Array(await crypto.subtle.digest('SHA-256', all))].map(b => b.toString(16).padStart(2, '0')).join('');
  if (sum !== V) throw new Error('version incomplète');
  const c = await caches.open('shell-' + V);
  await Promise.all(files.map(x => c.put(at(x[0]), x[1])));
  await self.skipWaiting();
})()));
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('shell-') && k !== 'shell-' + V) await caches.delete(k);
  await self.clients.claim();
})()));

self.addEventListener('fetch', e => {
  const url = e.request.url.split(/[?#]/)[0];
  if (e.request.method !== 'GET' || !url.startsWith(registration.scope)) return; // l'audio est géré par la page
  const path = url.slice(registration.scope.length) || 'index.html';
  if (SHELL.includes(path)) e.respondWith(caches.open('shell-' + V).then(c => c.match(at(path))).then(r => r ?? fetch(e.request)));
  else if (/^data\/(tj\/|t[rf]\/[a-z]+\/)?\d+\.json$/.test(path)) e.respondWith(text(e, url)); // texte d'une sourate : copie gardée, rafraîchie en arrière-plan
});
async function text(e, url) {
  const c = await caches.open('data'), old = await c.match(url);
  const fresh = fetch(url, { cache: 'no-cache' }).then(async r => { if (r.ok) await c.put(url, r.clone()); return r; });
  if (!old) return fresh;
  e.waitUntil(fresh.catch(() => {}));
  return old;
}
