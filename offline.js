// Sourates téléchargées : un fichier audio par verset, dans le cache « audio » du navigateur.
const store = () => caches.open('audio');
export const ready = 'caches' in globalThis;

// Rend une Map « dossier/sourate » → nombre de versets présents.
export async function kept() {
  const have = new Map();
  if (ready) for (const r of await (await store()).keys()) {
    const [dir, file] = r.url.split('/').slice(-2), k = `${dir}/${+file.slice(0, 3)}`;
    have.set(k, (have.get(k) ?? 0) + 1);
  }
  return have;
}
// Télécharge ce qui manque, quatre fichiers à la fois. signal permet d'arrêter : ce qui est fait reste acquis.
export async function texts(list, signal) {
  const d = await caches.open('data');
  for (const u of list) {
    const t = await fetch(u, { signal });
    if (!t.ok) throw new Error('texte');
    await d.put(new URL(u, location.href).href, t);
  }
}
export async function download(text, urls, signal, progress) {
  navigator.storage?.persist?.().catch(() => {});
  const c = await store();
  await texts(text, signal);
  const todo = [...urls]; let done = 0;
  const work = async () => {
    for (let u; (u = todo.shift());) {
      signal.throwIfAborted();
      if (!await c.match(u)) {
        const r = await fetch(u, { signal });
        if (!r.ok) throw new Error('audio ' + r.status);
        await c.put(u, r);
      }
      progress(++done);
    }
  };
  try { await Promise.all([work(), work(), work(), work()]); } finally { todo.length = 0; }
}
export async function remove(dir, sura) {
  const c = await store(), start = `/${dir}/${String(sura).padStart(3, '0')}`;
  for (const r of await c.keys()) if (r.url.includes(start)) await c.delete(r);
}
