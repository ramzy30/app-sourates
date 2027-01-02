import { decode, buildTrack } from './audio.js';
import { build, digits } from './search.js';
import { understand } from './phrase.js';
import * as offline from './offline.js';
import { english } from './phon.js';
import { T, ui, first, wishes, inside } from './i18n.js';

const RECITERS = {
  alafasy: { name: 'Mishary Alafasy', short: 'Alafasy', dir: 'Alafasy_128kbps' },
  basit: { name: 'Abdul Basit', short: 'Abdul Basit', dir: 'Abdul_Basit_Murattal_64kbps' },
  husary: { name: 'Mahmoud Khalil Al-Husary', short: 'Al-Husary', dir: 'Husary_64kbps' }
};
if (ui === 'ar' || ui === 'ur') for (const [k, name, short] of [['alafasy', 'مشاري العفاسي', 'العفاسي'], ['basit', 'عبد الباسط', 'عبد الباسط'], ['husary', 'محمود خليل الحصري', 'الحصري']]) Object.assign(RECITERS[k], { name, short });
const CHUNK = 240; // secondes assemblées d'avance au maximum (environ 20 Mo)
const FIRST = 90;  // secondes d'audio à télécharger au plus avant le premier son
const PRE = 0.03, POST = 0.05; // marges autour des mots
const PLAY = 'M7 4.5v15l12.5-7.5z', STOP = 'M7 5h3.5v14H7zM13.5 5H17v14h-3.5z';
const read = (k, or) => { try { return JSON.parse(localStorage[k]) ?? or; } catch { return or; } };
const $ = id => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
const audio = new Audio();
audio.preload = 'auto';

const index = await (await fetch('data/index.json')).json();
const langs = await (await fetch('data/langs.json')).json();
const tafs = await (await fetch('data/tafsir.json')).json(); // langues du tafsir
const JUZ = await (await fetch('data/juz.json')).json(); // début de chaque juz : [sourate, verset]
const names = ['en', 'es', 'tr'].includes(ui) ? (await (await fetch('data/names.json')).json())[ui] : null; // sens du nom des sourates
const called = i => ui === 'ar' || ui === 'ur' ? i.ar : i.ph;
const sense = i => ui === 'fr' ? i.fr : names?.[i.n - 1] ?? '';
const join = (...x) => x.filter(Boolean).join(' · ');
let lang = langs[0]; // langue de la traduction ; le français est dans data/N.json, les autres dans data/tr
let sura = 1, reciter = 'alafasy', verses = [], rows = [], pcm = new Map();
// rep : 1 = lecture normale, 0 = en boucle. then : 'next' ou 'stop' après les répétitions.
const set = { rep: 0, then: 'next', pause: 1, speed: 1, ph: 1, fr: 1, taj: 0 };
if (first && ui === 'ar') set.ph = set.fr = 0 // un arabophone lit l'arabe ; les deux lignes restent dans Aa
let spell = read('spell', null) ?? (ui === 'fr' ? 'fr' : 'en');
let before = 1;
let mode = 'verse', pick = null, size = 1;
// Passage : versets v à z, ou mots a à b du verset v. w : on avance mot à mot.
const S = (v, z = v, a = null, b = null, w = a !== null) => ({ v, z, a, b, w });
let theme = document.documentElement.dataset.theme;
let sel = S(0), track = null, url = '', wanted = false, token = 0, after = null;

const seg = v => verses[v].t[reciter];
const lastWord = v => verses[v].ar.length - 1;
const wordable = v => !verses[v].x?.includes(reciter);

// ---------- affichage ----------
for (const [k, x] of Object.entries(RECITERS)) { const b = el('button', '', x.short); b.dataset.reciter = k; b.setAttribute('aria-label', x.name); $('reciter').append(b); }
// Étoile : garde ou retire un passage des favoris. passage() : versets visés, n : sourate.
function starOf(passage, n) {
  const b = el('button', 'star');
  b.innerHTML = '<svg viewBox="0 0 24 24"><path d="m12 3.6 2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z"/></svg>';
  b.onclick = e => {
    e.stopPropagation();
    const f = { n, ...passage() };
    if (!drop(f)) keep(f);
    stars();
  };
  b.show = () => { const f = { n, ...passage() }; b.setAttribute('aria-pressed', favs.some(g => same(f, g))); b.setAttribute('aria-label', T('star', { x: `${called(index[n - 1])}, ${titleOf(f)}` })); };
  return b;
}
function stars() { for (const x of rows) x.star.show(); for (const x of items.values()) if (x.line.isConnected) x.star.show(); }
const search = build(index, names), items = new Map();
for (const i of index) {
  const b = el('button', 'item'), names = el('span', 'names'), ar = el('span', 'name-ar', i.ar), sub = el('span', 'sub');
  ar.lang = 'ar'; b.dataset.sura = i.n;
  names.append(el('span', 'name', i.ph), sub);
  b.append(el('span', 'num', String(i.n)), names, ar);
  const line = el('div', 'entry'), star = starOf(() => b.dataset.verse ? S(b.dataset.verse - 1) : S(0, i.v - 1), i.n);
  line.append(b, star);
  items.set(i.n, { b, sub, line, star });
}
function list() {
  for (const b of document.querySelectorAll('[data-tab]')) b.setAttribute('aria-pressed', b.dataset.tab === tab);
  $('search').hidden = tab !== 'all';
  $('act').hidden = $('act-note').hidden = $('tools').hidden = true;
  if (tab !== 'all') { ({ fav: favourites, off: downloads, juz: juzList })[tab](); return; }
  const wantedJuz = /^(?:al-)?(?:dj|j|y|dsch|d)(?:ou|oo|u)[zs]{1,2}['’]?\s*(\d+)$|^(?:cüz|cuz|(?:ال)?جزء|پارہ|para)\s*(\d+)$|^(\d+)\.?\s*(?:juz|cüz|cuz)$/i.exec(digits($('search').value).trim());
  if (wantedJuz) { const j = +(wantedJuz[1] ?? wantedJuz[2] ?? wantedJuz[3]); fill(JUZ[j - 1] ? [el('h3', 'sub', T('juz', { n: j })), ...parts(j - 1)] : [], T('none')); return; }
  const asked = understand($('search').value, index, search, sura);
  if (asked && (ui === 'fr' || asked.length)) { // les phrases sont comprises en français ; ailleurs, la recherche simple prend le relais
    fill(asked.map(ask), T('askNo'));
    return;
  }
  const found = search($('search').value);
  $('list').replaceChildren(...found.map(({ i, verse }) => {
    const { b, sub, line, star } = items.get(i.n);
    b.dataset.verse = verse ?? '';
    sub.textContent = verse ? T('goto', { n: verse }) : join(sense(i), T('nv', { n: i.v }));
    b.setAttribute('aria-current', i.n === sura); star.show();
    return line;
  }));
  $('none').textContent = T('none');
  $('none').hidden = !!found.length;
}
let tab = 'all';
// ---------- juz ----------
const juzOf = (n, v) => JUZ.findLastIndex(([s, a]) => s < n || (s === n && a <= v)); // n : sourate, v : verset, à partir de 1
function pieces(j) { // sourates d'un juz, avec leurs versets
  const [s, a] = JUZ[j], [s2, a2] = JUZ[j + 1] ?? [115, 1], out = [];
  for (let n = s; n <= 114 && (n < s2 || (n === s2 && a2 > 1)); n++) out.push({ n, from: n === s ? a : 1, to: n === s2 ? a2 - 1 : index[n - 1].v });
  return out;
}
const parts = j => pieces(j).map(({ n, from, to }) => {
  const i = index[n - 1], b = el('button', 'item'), box = el('span', 'names'), ar = el('span', 'name-ar', i.ar);
  ar.lang = 'ar';
  box.append(el('span', 'name', i.ph), el('span', 'sub', from === 1 && to === i.v ? T('nv', { n: to }) : nameOf(S(from - 1, to - 1))));
  b.append(el('span', 'num', String(n)), box, ar);
  b.setAttribute('aria-current', n === sura && sel.v + 1 >= from && sel.v < to);
  b.onclick = async () => { $('d-passage').close(); if ((n !== sura || !verses.length) && !await open(n)) return; jump(from - 1); };
  return b;
});
function juzList() {
  const at = juzOf(sura, sel.v + 1);
  fill(JUZ.map((_, j) => {
    const box = el('details', 'juz'), head = el('summary', 'item'), all = pieces(j), ends = [all[0], all.at(-1)].map(p => called(index[p.n - 1])), txt = el('span', 'names');
    txt.append(el('span', 'name', T('juz', { n: j + 1 })), el('span', 'sub', [...new Set(ends)].join(' – ')));
    head.append(txt); head.setAttribute('aria-current', j === at); box.append(head);
    box.ontoggle = () => { if (box.open && box.children.length === 1) box.append(...parts(j)); };
    return box;
  }), T('none'));
}
function ask(x) { // une phrase comprise : ce qui sera lu, à lancer d'un toucher
  const b = el('button', 'item ask'), names = el('span', 'names'), name = called(index[x.i.n - 1]);
  if (x.tooFar) {
    names.append(el('span', 'name', name), el('span', 'sub', T('tooFar', { n: x.i.v })));
    b.append(el('span', 'num', String(x.i.n)), names); b.disabled = true; return b;
  }
  const rep = x.rep ?? set.rep, s = S(x.from - 1, x.to - 1);
  names.append(el('span', 'name', `${name}, ${inside(nameOf(s))}`), el('span', 'sub', join(rep > 1 ? T('times', { n: rep }) : T(rep ? 'l1' : 'l0'), RECITERS[x.voice ?? reciter].name)));
  const go = el('span', 'go'); go.innerHTML = `<svg viewBox="0 0 24 24"><path d="${PLAY}"/></svg>`;
  b.append(go, names);
  b.onclick = async () => {
    $('search').blur(); $('d-passage').close();
    hush(); // le son doit être débloqué dans le geste, avant de charger
    set.rep = rep; if (x.voice) reciter = x.voice;
    if (await open(x.i.n, { ...s, mode: 'verse' })) start();
  };
  return b;
}
const write = (k, v) => { try { localStorage[k] = JSON.stringify(v); } catch { /* stockage refusé : rien n'est gardé */ } };
// Ligne avec un bouton pour effacer : un seul toucher, car « Annuler » récupère tout ce qui a été effacé depuis l'ouverture du panneau.
function entry(n, title, sub, go, erase) {
  const box = el('div', 'entry'), b = el('button', 'item'), names = el('span', 'names'), x = el('button', 'erase', '×');
  names.append(el('span', 'name', title), el('span', 'sub', sub));
  b.append(el('span', 'num', String(n)), names); b.onclick = go;
  x.setAttribute('aria-label', T('erase', { x: `${title}, ${sub}` }));
  x.onclick = erase;
  box.append(b, x);
  return box;
}
let undo = []; // { tab, back } : le plus récent à la fin
function tools(many) { // « Annuler » et « Tout supprimer », sous le bouton principal
  const mine = undo.filter(u => u.tab === tab), c = $('clear');
  $('undo').hidden = !mine.length; c.hidden = !many;
  $('tools').hidden = $('undo').hidden && c.hidden;
  c.classList.remove('sure'); c.textContent = T('clear');
}
$('undo').onclick = () => { const i = undo.findLastIndex(u => u.tab === tab); if (i < 0) return; undo.splice(i, 1)[0].back(); stars(); list(); };
$('clear').onclick = () => {
  const c = $('clear');
  if (!c.classList.contains('sure')) { c.classList.add('sure'); c.textContent = T('clearSure'); return; }
  const old = favs; favs = []; write('fav', favs);
  undo.push({ tab: 'fav', back: () => { favs = [...favs, ...old.filter(f => !favs.some(g => same(f, g)))]; write('fav', favs); } });
  stars(); list();
};
function fill(found, empty) {
  $('list').replaceChildren(...found);
  $('none').textContent = empty; $('none').hidden = !!found.length;
}
// ---------- favoris : sourate + passage ----------
let favs = read('fav', []);
if (!Array.isArray(favs)) favs = [];
favs = favs.filter(f => f && index[f.n - 1] && Number.isInteger(f.v));
const whole = f => f.a === null && f.v === 0 && f.z === index[f.n - 1].v - 1;
const titleOf = f => whole(f) ? T('all') : nameOf(f);
function keep(f) { favs = [{ ...f, r: reciter }, ...favs.filter(g => !same(f, g))]; write('fav', favs); } // r : récitateur du moment, retrouvé à l'ouverture
function drop(f) { const n = favs.length; favs = favs.filter(g => !same(f, g)); write('fav', favs); return favs.length < n; }
const same = (f, g) => ['n', 'v', 'z', 'a', 'b'].every(k => f[k] === g[k]);
function favourites() {
  const me = { n: sura, ...sel }, has = favs.some(f => same(f, me) && (f.r ?? reciter) === reciter);
  $('act').hidden = !verses.length;
  $('act').disabled = has;
  $('act').textContent = has ? T('kept') : T('keep', { x: `${called(index[sura - 1])}, ${inside(nameOf(sel))}` });
  $('act').onclick = () => { keep(me); stars(); list(); };
  fill(favs.map(f => entry(f.n, called(index[f.n - 1]), join(titleOf(f), RECITERS[f.r]?.short), async () => {
    $('d-passage').close();
    hush(); // le son doit être débloqué dans le geste, avant de charger
    if (RECITERS[f.r]) reciter = f.r;
    if (await open(f.n, f)) start();
  }, () => {
    const at = favs.indexOf(f); drop(f);
    undo.push({ tab: 'fav', back: () => { if (favs.some(g => same(f, g))) return; favs.splice(Math.min(at, favs.length), 0, f); write('fav', favs); } });
    stars(); list();
  })), T('noFav'));
  tools(favs.length > 1);
}
// ---------- hors ligne ----------
const bin = new Map(); // sourates effacées mais encore récupérables : « dossier/sourate » → vider
async function purge() {
  const all = [...bin.values()]; bin.clear(); undo = undo.filter(u => u.tab !== 'off');
  for (const f of all) await f().catch(() => {});
}
let job = null, jobNote = ''; // téléchargement en cours : { n, dir, stop, done, total }
const urlOf = (dir, n, i) => `https://everyayah.com/data/${dir}/${pad(n)}${pad(i + 1)}.mp3`;
async function downloads() {
  const have = await offline.kept().catch(() => new Map());
  if (tab !== 'off') return;
  for (const k of bin.keys()) have.delete(k);
  const { dir, short } = RECITERS[reciter], n = sura, got = have.get(`${dir}/${n}`) ?? 0, act = $('act');
  const mo = verses.length ? Math.max(1, Math.round(verses.reduce((s, v) => s + v.t[reciter].at(-1)[3], 0) / 8e6 * /_(\d+)kbps/.exec(dir)[1])) : 0;
  act.hidden = !verses.length || !offline.ready;
  act.disabled = !job && got === index[n - 1].v;
  act.textContent = job ? T('dlStop', { s: called(index[job.n - 1]), p: Math.floor(100 * job.done / job.total) })
    : act.disabled ? T('dlHave', { s: called(index[n - 1]), r: short })
    : T(got ? 'dlMore' : 'dl', { s: called(index[n - 1]), r: short, m: mo });
  act.onclick = () => job ? job.stop.abort() : fetchSura(n, dir);
  $('act-note').textContent = job ? T('dlOpen') : jobNote;
  $('act-note').hidden = !$('act-note').textContent;
  const found = Object.entries(RECITERS).flatMap(([k, r]) => index.filter(i => have.get(`${r.dir}/${i.n}`)).map(i => {
    const c = have.get(`${r.dir}/${i.n}`), busy = job?.n === i.n && job.dir === r.dir;
    return entry(i.n, called(i), join(r.short, c === i.v ? T('full') : T('part', { c, v: i.v })), async () => {
      $('d-passage').close();
      if (k !== reciter) voice(k);
      if (i.n !== sura || !verses.length) await open(i.n);
    }, () => {
      if (busy) job?.stop.abort();
      const key = `${r.dir}/${i.n}`; bin.set(key, () => offline.remove(r.dir, i.n));
      undo.push({ tab: 'off', back: () => bin.delete(key) }); list();
    });
  }));
  fill(found.sort((a, b) => a.querySelector('.num').textContent - b.querySelector('.num').textContent), T('noDl'));
  tools(false);
}
async function fetchSura(n, dir) {
  const total = index[n - 1].v, mine = job = { n, dir, stop: new AbortController(), done: 0, total };
  jobNote = ''; list();
  bin.delete(`${dir}/${n}`); await purge(); // libère la place avant de télécharger
  const lock = await navigator.wakeLock?.request('screen').catch(() => null);
  try {
    await offline.download([`data/${n}.json`, tjFile(n), ...lang.k === 'fr' ? [] : [trFile(n)], ...tafOf() ? [tfFile(n, tafOf().k)] : []], Array.from({ length: total }, (_, i) => urlOf(dir, n, i)), mine.stop.signal, done => {
      mine.done = done;
      if (tab === 'off' && $('d-passage').open) $('act').textContent = T('dlStop', { s: called(index[n - 1]), p: Math.floor(100 * done / total) });
    });
    jobNote = T('dlDone', { s: called(index[n - 1]) });
  } catch (e) {
    mine.stop.abort();
    jobNote = e.name === 'AbortError' ? T('dlStopped')
      : e.name === 'QuotaExceededError' ? T('dlFull')
      : T('dlCut');
  }
  lock?.release(); job = null; list();
}

const spelled = v => spell === 'en' ? v.ph.map(english) : v.ph;
function row(v, i) {
  const box = el('section', 'v');
  const line = (cls, words, lang) => {
    const p = el('p', cls); if (lang) p.lang = lang;
    const spans = words.map((t, w) => { const s = el('span', 'w', t); s.dataset.t = t; s.dataset.w = w; p.append(s, ' '); return s; });
    box.append(p); return spans;
  };
  box.dataset.v = i;
  box.append(el('p', 'n', T('v', { n: v.n })));
  const j = JUZ.findIndex(([s, a]) => s === sura && a === v.n); if (j >= 0) box.append(el('p', 'sub new-juz', T('juz', { n: j + 1 })));
  const ar = line('ar', v.ar, 'ar'), ph = line('ph', spelled(v), 'ar-Latn');
  const fr = el('p', 'fr'), star = starOf(() => S(i), sura); box.append(fr, star); star.show();
  const r = { box, ar, ph, fr, star, no: null, tf: null }; gloss(r, i); explain(r, i);
  return r;
}
// ---------- langue de la traduction ----------
let foreign = null; // traduction de la sourate ouverte : { k, t, o } ; null = français
const trFile = (n, k = lang.k) => `data/tr/${k}/${n}.json`;
function gloss(r, i) {
  const l = foreign ? lang : langs.find(x => x.k === 'fr'), note = foreign ? foreign.o[i + 1] : verses[i].no;
  r.fr.textContent = foreign ? foreign.t[i] : verses[i].fr;
  r.fr.lang = l.k; r.fr.dir = l.dir;
  r.no?.remove(); r.no = null;
  if (note) { const d = el('details', 'notes'), p = el('div', '', note); p.lang = l.k; p.dir = l.dir; d.append(el('summary', '', T('notes')), p); if (r.tf) r.tf.before(d); else r.box.append(d); r.no = d; }
}
// ---------- tajwid en couleurs ----------
// Safari ne peint pas ce surlignage sur un texte non sélectionnable : .inked le rend sélectionnable mais transparent au doigt (pas de menu à l'appui long), et le mot touché est retrouvé par sa position.
// Colorer une lettre ne doit pas défaire l'écriture liée. Safari : surlignage CSS, le texte n'est pas découpé ; ailleurs ce surlignage coupe les lettres, et des balises conviennent.
const apple = (navigator.vendor ?? '').startsWith('Apple'), paints = apple && !!globalThis.CSS?.highlights && typeof Highlight === 'function', canTaj = paints || !apple;
const TJ = ['i', 'g', 'n', 'q', 'h', 'r', '2', 'm', '5', '4', '6', 's'], tjFile = n => `data/tj/${n}.json`;
const inks = paints ? Object.fromEntries(TJ.map(k => [k, new Highlight()])) : {};
const inkTheme = () => { if (paints) for (const k of TJ) { CSS.highlights.delete(`tj${theme === 'light' ? 'd' : 'l'}-${k}`); CSS.highlights.set(`tj${theme === 'light' ? 'l' : 'd'}-${k}`, inks[k]); } };
inkTheme();
const inked = new Map(); // élément du verset → ses zones colorées, seulement près de l'écran
let tinted = null, tj = null; // tinted : verses déjà colorés ; tj : couleurs de la sourate ouverte
const near = paints ? new IntersectionObserver(list => { for (const e of list) (e.isIntersecting ? ink : blank)(e.target); }, { rootMargin: '100% 0px' }) : null;
const zones = flat => Array.from({ length: flat.length / 4 }, (_, i) => flat.slice(i * 4, i * 4 + 4)); // mot, début, fin, couleur
function ink(box) {
  if (!tj || inked.has(box)) return;
  const at = box.dataset.v, mine = [];
  for (const [w, a, b, k] of zones(at === undefined ? tj.b ?? [] : tj.v[at])) {
    const node = (at === undefined ? box : rows[at].ar[w]).firstChild, skip = at === undefined ? box.textContent.split(' ').slice(0, w).join(' ').length + (w ? 1 : 0) : 0;
    const r = new StaticRange({ startContainer: node, startOffset: skip + a, endContainer: node, endOffset: skip + b });
    inks[k].add(r); mine.push([k, r]);
  }
  inked.set(box, mine);
}
function blank(box) { for (const [k, r] of inked.get(box) ?? []) inks[k].delete(r); inked.delete(box); }
function cutWord(node, text, parts) { // parts : [début, fin, couleur]
  const out = []; let at = 0;
  for (const [a, b, k] of parts) { if (a > at) out.push(text.slice(at, a)); out.push(el('i', 'tj-' + k, text.slice(a, b))); at = b; }
  node.replaceChildren(...out, text.slice(at));
}
function untint() {
  near?.disconnect(); for (const b of [...inked.keys()]) blank(b);
  if (tinted && !paints) { for (const r of rows) for (const w of r.ar) if (w.firstElementChild) w.textContent = w.dataset.t; $('basmala').textContent = $('basmala').textContent; }
  tinted = null; tj = null;
}
async function tint() { // met ou retire les couleurs de la sourate ouverte
  const here = verses; if (set.taj && canTaj && tinted === here) return;
  untint(); if (!set.taj || !canTaj || !here.length) return;
  let d; try { const r = await fetch(tjFile(sura)); if (!r.ok) throw 0; d = await r.json(); } catch { return; } // sans réseau : texte simple
  if (verses !== here || !set.taj || tinted === here) return;
  tj = d; tinted = here;
  if (paints) { for (const r of rows) near.observe(r.box); if (!$('basmala').hidden) near.observe($('basmala')); return; }
  const group = flat => { const m = new Map(); for (const [w, ...x] of zones(flat)) m.set(w, [...m.get(w) ?? [], x]); return m; };
  rows.forEach((r, v) => { for (const [w, x] of group(d.v[v])) cutWord(r.ar[w], r.ar[w].dataset.t, x); });
  if (d.b?.length) { const text = $('basmala').textContent, start = text.split(' ').reduce((l, w) => [...l, l.at(-1) + w.length + 1], [0]); cutWord($('basmala'), text, zones(d.b).map(([w, a, b, k]) => [start[w] + a, start[w] + b, k])); }
}
T('tjLeg').split('\n').forEach((t, i) => { const li = el('li'); li.append(el('i', 'dot tj-' + TJ[i]), t); $('tj-leg').append(li); });
if (!canTaj) { $('tj-note').textContent = T('tjOld'); document.querySelector('[data-set=taj][data-value="1"]').disabled = true; }
// ---------- tafsir ----------
// Langue : celle choisie dans Aa (null = masqué) ; sans choix, l'arabe pour une application en arabe, sinon celle de la traduction si elle existe.
let tafChoice = read('tafsir', undefined); // undefined : pas de choix ; '' : masqué
const tafOf = () => tafs.find(t => t.k === (tafChoice ?? (ui === 'ar' ? 'ar' : lang.k))) ?? null;
const tfFile = (n, k) => `data/tf/${k}/${n}.json`;
let tafText = { at: '', job: null }; // explications de la sourate ouverte, chargées au premier toucher
function tafsirOf(n, k) {
  const at = tfFile(n, k);
  if (tafText.at !== at) {
    const job = fetch(at).then(r => { if (!r.ok) throw 0; return r.json(); });
    tafText = { at, job }; job.catch(() => { if (tafText.job === job) tafText = { at: '', job: null }; });
  }
  return tafText.job;
}
function explain(r, i) {
  const t = tafOf(), n = sura; r.tf?.remove(); r.tf = null;
  if (!t) return;
  const d = el('details', 'tafsir'), p = el('div'); d.append(el('summary', '', T('tafsir')), p);
  d.ontoggle = async () => {
    if (!d.open || p.lang) return;
    let x; try { x = (await tafsirOf(n, t.k))[i]; } catch { p.textContent = T('tfOff'); return; }
    if (!x) { p.textContent = '–'; return; } // QuranEnc ne donne rien pour ce verset
    p.lang = t.k; p.dir = t.dir; p.textContent = x;
  };
  r.box.append(d); r.tf = d;
}
function tafsirs() { // après un changement de langue ou de choix
  const t = tafOf();
  $('tafsir').value = t?.k ?? '';
  rows.forEach(explain); credit();
  tafsirKept();
}
async function tafsirKept() { // les sourates téléchargées ont aussi leur tafsir et leurs couleurs : seul ce qui manque est demandé
  const t = tafOf(); if (!offline.ready) return;
  try {
    const d = await caches.open('data'), want = [...new Set([...(await offline.kept()).keys()].map(x => x.split('/')[1]))].flatMap(n => [tjFile(n), ...t ? [tfFile(n, t.k)] : []]), miss = [];
    for (const u of want) if (!await d.match(new URL(u, location.href).href)) miss.push(u);
    await offline.texts(miss);
  } catch { /* sans réseau : au prochain lancement */ }
}
async function fetchGloss(n, l) { // null si française ou introuvable (sans réseau) : le français reste affiché
  if (l.k === 'fr') return null;
  try { const r = await fetch(trFile(n, l.k)); return r.ok ? { k: l.k, ...await r.json() } : null; } catch { return null; }
}
function credit() {
  const miss = lang.k !== 'fr' && verses.length && !foreign, l = lang, a = (url, name) => `<a href="${url}">${name}</a>`;
  const by = (l.k === 'fr' ? 'Rachid Maach' : l.by).replace(/[<&]/g, c => `&#${c.charCodeAt(0)};`);
  $('sources').innerHTML = T('src', { stats: a('https://www.goatcounter.com', 'GoatCounter'), tanzil: a('https://tanzil.net', 'Tanzil'), translit: a('https://tanzil.net/trans/', 'Tanzil'),
    by: `<span id="by">${T('by', { t: by, link: a(`https://quranenc.com/${ui === 'fr' ? 'fr' : 'en'}/browse/${l.key}`, 'QuranEnc.com'), v: l.ver })}</span>`,
    cloud: a('https://www.npmjs.com/package/quran-cloud', 'quran-cloud'), align: a('https://github.com/cpfair/quran-align', 'quran-align'), audio: `${a('https://quran.foundation', 'Quran Foundation')}, ${a('https://everyayah.com', 'EveryAyah')} (${Object.values(RECITERS).map(r => r.name).join(ui === 'ar' || ui === 'ur' ? '، ' : ', ')})` }); // crédit demandé par Quran.com le 02/01/2027
  $('tj-by').innerHTML = set.taj ? T('tjBy', { link: a('https://github.com/cpfair/quran-tajweed', 'quran-tajweed') }) : '';
  const t = tafOf();
  $('tf-by').innerHTML = t ? T('tfBy', { link: a(`https://quranenc.com/${ui === 'fr' ? 'fr' : 'en'}/browse/${t.key}`, 'QuranEnc.com'), v: t.ver }) : '';
  $('lang-note').hidden = !miss;
  $('lang-note').textContent = T('trMiss', { l: tongue(l) });
}
async function speak(k) { // change de langue sans toucher à la lecture en cours
  const l = langs.find(x => x.k === k) ?? langs.find(x => x.k === 'fr');
  lang = l; try { localStorage.lang = l.k; } catch { /* stockage refusé */ }
  const n = sura, got = await fetchGloss(n, l);
  if (lang !== l || sura !== n) return;
  foreign = got;
  if (verses.length) { rows.forEach(gloss); show(sel.v); }
  if (tafChoice === undefined) tafsirs(); else credit();
  // Les sourates téléchargées doivent aussi avoir cette traduction sans réseau.
  if (l.k !== 'fr') offline.kept().then(m => offline.texts([...new Set([...m.keys()].map(x => trFile(x.split('/')[1], l.k)))])).catch(() => {});
}
const local = ui === 'fr' ? null : new Intl.DisplayNames([ui], { type: 'language', fallback: 'none' });
function tongue(l) { try { return (local ? local.of(l.k) : l.fr) ?? l.name; } catch { return l.name; } }
for (const [name, l] of langs.map(l => [tongue(l), l]).sort((a, b) => a[0].localeCompare(b[0], ui))) $('lang').append(new Option(name.toLowerCase() === l.name.toLowerCase() ? l.name : `${name} · ${l.name}`, l.k));
{
  const known = k => langs.find(l => l.k === k);
  let kept; try { kept = localStorage.lang; } catch { /* stockage refusé */ }
  lang = known(kept) ?? (first ? known(wishes.find(known)) ?? known('en') : known('fr'));
  try { localStorage.lang = lang.k; } catch { /* idem */ }
}
$('lang').value = lang.k;
$('lang').onchange = () => speak($('lang').value);
$('tafsir').append(new Option(T('tfNone'), ''));
for (const [name, t] of tafs.map(t => [tongue(langs.find(l => l.k === t.k) ?? { ...t, fr: { ar: 'Arabe', it: 'Italien' }[t.k] }), t]).sort((a, b) => a[0].localeCompare(b[0], ui))) $('tafsir').append(new Option(name.toLowerCase() === t.name.toLowerCase() ? t.name : `${name} · ${t.name}`, t.k));
$('tafsir').value = tafOf()?.k ?? '';
$('tafsir').onchange = () => { tafChoice = $('tafsir').value; write('tafsir', tafChoice); tafsirs(); show(sel.v); };

const nameOf = s => s.a !== null && s.z > s.v ? T('vwx', { n: s.v + 1, a: s.a + 1, m: s.z + 1, b: s.b + 1 }) : s.a !== null ? T(s.b > s.a ? 'vws' : 'vw', { n: s.v + 1, a: s.a + 1, b: s.b + 1 })
  : T(s.z > s.v ? 'vs' : 'v', { n: s.v + 1, a: s.v + 1, b: s.z + 1 });
const say = text => { $('hint').textContent = text; car(); };
// Mode voiture : le verset en cours en très grand, et le détail seulement s'il apporte quelque chose.
function car() {
  if (!verses.length) return;
  const big = T('v', { n: (here()?.p.sel ? here().p.v : sel.v) + 1 }), small = $('hint').textContent;
  $('car-sura').textContent = called(index[sura - 1]);
  $('car-verse').textContent = big;
  $('car-hint').textContent = small === big ? '' : small.startsWith(big + ' · ') ? small.slice(big.length + 3) : small;
  for (const [k, x] of [['voice', RECITERS[reciter].short], ['sura', called(index[sura - 1])], ['verse', String(sel.v + 1)]]) document.querySelector(`[data-car=${k}] span`).textContent = x;
  $('car-loop').setAttribute('aria-pressed', !set.rep);
  $('car-rep').textContent = !set.rep ? T('carOn') : set.rep === 1 ? T('carSeq') : T(set.then === 'next' ? 'carNext' : 'carStop', { n: set.rep });
}
// Ne touche que ce qui change : parcourir les milliers de mots à chaque passage ralentissait le défilement.
let marked = [];
function mark(cls, els) { els.forEach(e => { e.classList.add(cls); marked.push([cls, e]); }); }
function paint() {
  marked.forEach(([cls, e]) => e.classList.remove(cls)); marked = [];
  const chosen = pick ? S(pick.v, pick.v, pick.w, pick.w) : sel, { v, z, a } = chosen;
  mark('sel', rows.slice(v, z + 1).map(r => r.box));
  if (a !== null && rows[z]) for (let i = v; i <= z; i++) { const [from, to] = wordsIn(chosen, i); mark('pick', [rows[i].ar, rows[i].ph].flatMap(l => l.slice(from, to + 1))); }
  for (const b of document.querySelectorAll('[data-mode]')) b.setAttribute('aria-pressed', b.dataset.mode === mode);
  for (const b of document.querySelectorAll('[data-reciter]')) b.setAttribute('aria-pressed', b.dataset.reciter === reciter);
  for (const b of document.querySelectorAll('[data-theme-set]')) b.setAttribute('aria-pressed', b.dataset.themeSet === theme);
  for (const b of document.querySelectorAll('[data-set]')) b.setAttribute('aria-pressed', b.dataset.value === String(set[b.dataset.set]));
  const times = set.rep ? set.rep + '×' : '∞';
  $('repeat').textContent = times;
  $('repeat').setAttribute('aria-label', set.rep > 1 ? T('repN', { n: set.rep }) : T(set.rep ? 'rep1' : 'rep0'));
  $('about').textContent = set.rep === 1 ? T(mode === 'words' ? 'ab1w' : 'ab1') : !set.rep ? T('ab0') : T(set.then === 'next' ? 'abNext' : 'abStop', { n: set.rep });
  for (const b of document.querySelectorAll('[data-sp]')) b.setAttribute('aria-pressed', b.dataset.sp === spell);
  $('legend').textContent = T(spell === 'en' ? 'legEn' : 'legFr');
  document.body.classList.toggle('no-ph', !set.ph); document.body.classList.toggle('inked', paints && !!set.taj);
  document.body.classList.toggle('no-fr', !set.fr);
  $('tj-leg').hidden = !set.taj;
  $('where').textContent = `${called(index[sura - 1])} · ${RECITERS[reciter].name}`;
  $('jump').value = sel.v;
  if (verses.length) write('state', { n: sura, reciter, sel: { ...sel, size, mode }, set, before });
  if (!verses.length) return; // rien d'ouvert : le message affiché reste
  const h = here(), count = set.rep > 1 && h?.p.sel ? ' · ' + T('of', { a: h.p.r + 1, n: set.rep }) : '';
  say(pick ? T(mode === 'words' ? 'lastW' : 'lastV')
    : nameOf(sel) + (mode === 'words' && sel.a === null ? '. ' + T('firstW') : mode === 'range' && sel.z === sel.v ? '. ' + T('firstV') : count));
}
function buttons() {
  const on = playing();
  for (const id of ['toggle', 'car-toggle']) {
    $(id).querySelector('path').setAttribute('d', on ? STOP : PLAY);
    $(id).setAttribute('aria-label', T(on ? 'pause' : 'play'));
  }
  $('car').classList.toggle('playing', on);
  if ('mediaSession' in navigator) navigator.mediaSession.playbackState = on ? 'playing' : 'paused';
}
async function open(n, at) { // at : passage à retrouver ; rend true si la sourate est ouverte
  stop();
  const mine = ++token;
  say(T('load'));
  let d; const l = lang, tr = fetchGloss(n, l);
  try { const r = await fetch(`data/${n}.json`); if (!r.ok) throw 0; d = await r.json(); }
  catch { if (mine === token && !verses.length) paint(); if (mine === token) say(T('noSura')); return false; }
  const got = await tr;
  if (mine !== token) return false;
  foreign = lang === l ? got : null;
  sura = n; track = null; pick = null; after = null; lit = null; now = null; step = null;
  pcm = new Map();
  verses = d.verses.map((v, i) => ({ ...v, n: i + 1 }));
  sel = at ? valid(at) : carry(0);
  if (at) size = at.size ?? (sel.a === null ? sel.z - sel.v + 1 : wordCount(sel));
  if (at) mode = sel.a !== null || (sel.w && mode === 'words') ? 'words' : sel.z > sel.v ? 'range' : at.mode ?? 'verse';
  $('title').textContent = index[n - 1].ar; $('title').lang = 'ar';
  $('subtitle').textContent = join(ui === 'ar' || ui === 'ur' ? '' : index[n - 1].ph, sense(index[n - 1]), T('nv', { n: verses.length }));
  $('basmala').textContent = d.basmala ?? ''; $('basmala').hidden = !d.basmala;
  untint(); rows = verses.map(row); credit(); tint();
  if (lang !== l) speak(lang.k);
  $('verses').replaceChildren(...rows.map(r => r.box));
  $('jump').replaceChildren(...verses.map((v, i) => new Option(T('v', { n: v.n }), i)));
  scrollTo(0, 0); paint();
  if (at) show(sel.v);
  load(sel.v).catch(() => {});
  return true;
}
function valid(s) { // un passage enregistré reste utilisable même si les données changent
  const top = verses.length - 1, v = Math.min(Math.max(0, s.v | 0), top);
  if (s.a === null || s.a === undefined) return S(v, Math.min(Math.max(v, s.z | 0), top), null, null, !!s.w);
  const z = Math.min(Math.max(v, s.z | 0), top), a = Math.min(Math.max(0, s.a | 0), lastWord(v));
  return snap(v, a, Math.min(Math.max(z > v ? 0 : a, s.b | 0), lastWord(z)), z);
}
// Même façon de répéter (3 mots, 2 versets…) à partir d'un autre verset.
function carry(v) {
  if (mode === 'words' && sel.w) return firstWords(v);
  if (mode === 'range' && size > 1) return S(v, Math.min(v + size - 1, verses.length - 1));
  size = 1; return S(v);
}
const show = (v, smooth) => { own = Date.now() + 1000; rows[v]?.box.scrollIntoView({ block: rows[v].box.offsetHeight > innerHeight * 0.55 ? 'start' : 'center', behavior: smooth ? 'smooth' : 'auto' }); };

// ---------- passages ----------
function snap(v, a, b, z = v) { // du mot a du verset v au mot b du verset z, alignés sur les mots réellement datés
  if (!wordable(v) || !wordable(z)) return { ...S(v, z), w: true };
  return S(v, z, seg(v).find(s => a < s[1])[0], seg(z).find(s => b < s[1])[1] - 1);
}
const wordsIn = (s, v) => [v === s.v ? s.a : 0, v === s.z ? s.b : lastWord(v)]; // premier et dernier mots choisis dans le verset v
function wordCount(s) { let n = 0; for (let v = s.v; v <= s.z; v++) { const [a, b] = wordsIn(s, v); n += b - a + 1; } return n; }
const firstWords = v => snap(v, 0, Math.min(size - 1, lastWord(v)));
function following(s) { // passage suivant ; null à la fin de la sourate
  if (s.w && s.b !== null && s.b < lastWord(s.z)) return snap(s.z, s.b + 1, Math.min(s.b + size, lastWord(s.z)));
  const v = s.z + 1;
  if (v >= verses.length) return null;
  return s.w ? firstWords(v) : S(v, Math.min(v + size - 1, verses.length - 1));
}
function previous(s) { // mots précédents, en même nombre, sans dépasser le début du verset ; avant le premier mot : fin du verset d'avant
  if (s.a) return snap(s.v, Math.max(0, s.a - size), s.a - 1);
  const v = (s.v || verses.length) - 1;
  return snap(v, Math.max(0, lastWord(v) - size + 1), lastWord(v));
}
const opening = s => s.w ? firstWords(0) : S(0, Math.min(size, verses.length) - 1);

// ---------- piste ----------
const pad = n => String(n).padStart(3, '0');
function load(i) {
  const map = pcm;
  if (!map.has(i)) {
    const job = decode(urlOf(RECITERS[reciter].dir, sura, i)).then(d => (job.done = d));
    map.set(i, job);
    job.catch(() => map.delete(i));
  }
  return map.get(i);
}
const key = c => [c.sel.v, c.sel.z, c.sel.a, c.sel.b, c.r, c.k].join();
// Curseur c = {sel, r : répétition en cours, k : verset dans le passage}. Rend le suivant, ou null s'il faut s'arrêter.
function advance(c) {
  if (c.sel.v + c.k < c.sel.z) return { ...c, k: c.k + 1 };
  if (!set.rep) return { ...c, k: 0 };
  if (c.r + 1 < set.rep) return { ...c, k: 0, r: c.r + 1 };
  if (set.then === 'stop' && set.rep > 1) return null;
  const s = following(c.sel) ?? (set.rep === 1 ? null : opening(c.sel));
  return s && { sel: s, r: 0, k: 0 };
}
// Assemble d'avance le plus possible : aucun JavaScript n'est nécessaire tant que la piste dure, écran verrouillé.
// Si on retombe sur le départ, la piste boucle seule ; sinon `then` dit où reprendre à la fin.
function plan(from, quick) {
  const list = [], fresh = new Set();
  let c = from, time = 0, wait = 0;
  for (;;) {
    const { sel: s, k, r } = c, v = s.v + k, t = seg(v), end = v === s.z;
    const [a, b] = s.a === null || (v > s.v && !end) ? [null, null] : wordsIn(s, v); // verset entier au milieu d'un groupe de mots
    const pause = !end || (set.rep === 1 && s.a === null) ? 0 : set.pause;
    const long = (a === null ? t.at(-1)[3] : t.findLast(x => x[0] <= b)[3] - t.find(x => a < x[1])[2]) / 1000 + pause;
    const extra = fresh.has(v) || pcm.get(v)?.done ? 0 : t.at(-1)[3] / 1000;
    if (list.length && (time + long > CHUNK || (quick && extra && wait + extra > FIRST))) return { list, then: c, loop: false };
    list.push({ sel: s, r, v, a, b, pause }); fresh.add(v); time += long; wait += extra;
    c = advance(c);
    if (!c) return { list, then: null, loop: false };
    if (key(c) === key(from)) return { list, then: null, loop: true };
  }
}
function cut(p) {
  const base = { ...p, pcm: pcm.get(p.v).done, from: 0, to: 1e9, pause: p.pause * set.speed };
  if (p.a === null) return base;
  const t = seg(p.v), x = t.find(s => p.a < s[1]), y = t.findLast(s => s[0] <= p.b);
  return { ...base, from: x[0] ? x[2] / 1000 - PRE : 0, to: y === t.at(-1) && !verses[p.v].e?.includes(reciter) ? 1e9 : y[3] / 1000 + POST };
}
async function start(from) {
  if (!verses.length) { hush(); if (!await open(sura)) return; }
  if (!from) {
    if (mode === 'words' && set.rep && sel.a === null) sel = firstWords(sel.v);
    from = { sel, r: 0, k: 0 };
  }
  const mine = ++token, job = plan(from, true), need = [...new Set(job.list.map(p => p.v))];
  wanted = true; after = null;
  if (!need.every(i => pcm.get(i)?.done)) {
    // iOS n'autorise le son que dans le geste : on l'ouvre avec un silence, puis on place la vraie piste.
    hush();
    say(T('loadA'));
    try { await Promise.all(need.map(load)); }
    catch { if (mine === token) { stop(); track = null; say(T('noAudio')); } return; }
    if (mine !== token || !wanted) return;
  }
  after = job.then;
  setTrack(buildTrack(job.list.map(cut)), job.loop);
  step = null;
  meta(); paint(); play();
  prepare(need);
}
// Le mode « playback » et le signal d'éveil gardent le son pour la récitation : la dictée du clavier est alors coupée aussitôt.
function session(type) { if (navigator.audioSession) navigator.audioSession.type = type; }
let held = false; // récitation suspendue pendant la recherche, à reprendre si rien d'autre n'est choisi
function yieldSound() {
  const on = playing();
  stop(); held = on;
  clearTimeout(rest); awake.suspend().catch(() => {});
  session('auto');
}
function hush() {
  held = false; session('playback');
  setTrack(buildTrack([{ pcm: new Float32Array(22050), from: 0, to: 1, pause: 0, sel: null }]), true);
  awake.resume().catch(() => {});
  audio.play().catch(() => {});
}
// Garde peu de versets en mémoire et charge d'avance ceux de la piste suivante.
function prepare(keep) {
  const want = new Set(keep);
  if (after) plan(after).list.forEach(p => want.add(p.v));
  else if (sel.z + 1 < verses.length) want.add(sel.z + 1);
  for (const i of pcm.keys()) if (!want.has(i)) pcm.delete(i);
  for (const i of want) load(i).catch(() => {});
}
function setTrack(t, loop) {
  const old = url;
  audio.loop = loop;
  track = t; url = URL.createObjectURL(t.blob);
  audio.defaultPlaybackRate = set.speed;
  audio.src = url;
  audio.playbackRate = set.speed;
  if (old) URL.revokeObjectURL(old);
}
audio.addEventListener('ended', () => {
  if (after) { sel = after.sel; pick = null; start(after); return; }
  track = null;
  if (set.rep === 1) sel = opening(sel);
  stop(); paint();
});
function play() {
  wanted = true; held = false; session('playback');
  clearTimeout(rest);
  if (awake.state !== 'running') awake.resume().catch(() => {});
  audio.play().catch(e => { if (e.name !== 'AbortError') { wanted = false; buttons(); say(T('tapPlay')); } });
}
function stop() {
  wanted = false; held = false;
  audio.pause();
  doze();
}
// Vaut aussi quand iOS coupe le son lui-même (appel, Bluetooth perdu) : le signal d'éveil ne doit jamais rester sans fin.
function doze() { clearTimeout(rest); if (awake.state === 'running') rest = setTimeout(() => awake.suspend(), REST); }

// Si plus aucun son ne joue écran verrouillé, iOS endort la page et « reprendre » reste muet.
// Un signal inaudible (Web Audio) tourne donc avec la récitation et continue un moment pendant les pauses.
// iOS n'affiche jamais Web Audio à la place d'un élément audio : l'écran verrouillé et les écouteurs
// voient seulement la récitation, avec son vrai état. Il exige audioSession.type = 'playback' en arrière-plan.
const REST = 10 * 60000; // au-delà, plus aucun son, pour ménager la batterie
const awake = new (window.AudioContext ?? window.webkitAudioContext)();
{
  const hum = awake.createOscillator(), level = awake.createGain();
  hum.frequency.value = 20; level.gain.value = 0.0001;
  hum.connect(level).connect(awake.destination); hum.start();
}
let rest = 0;
const playing = () => !audio.paused;
const resume = () => track?.map[0].p.sel ? play() : start();
function move(d) {
  if (!verses.length) return start();
  const s = here()?.p.sel ?? sel, n = verses.length, wide = s.z - s.v + 1;
  if (s.w) sel = d > 0 ? following(s) ?? opening(s) : previous(s); // mots : groupe suivant ou précédent, de même taille
  else if (wide > 1) { // plage : on décale de sa longueur
    const v = d > 0 ? (s.z + 1 < n ? s.z + 1 : 0) : (s.v ? Math.max(0, s.v - size) : Math.max(0, n - size));
    sel = S(v, Math.min(v + size - 1, n - 1));
  } else sel = S((s.v + d + n) % n);
  pick = null; paint(); start();
  show(sel.v);
}

function meta() {
  if (!('mediaSession' in navigator) || !verses.length) return;
  navigator.mediaSession.metadata = new MediaMetadata({
    title: `${called(index[sura - 1])}, ${inside(T('v', { n: (here()?.p.v ?? sel.v) + 1 }))}`,
    artist: RECITERS[reciter].name, artwork: [{ src: 'icon-512.png', sizes: '512x512', type: 'image/png' }]
  });
}
// iOS oublie les commandes déclarées avant que le son joue et affiche alors ses boutons ±10 s :
// on les efface puis on les redéclare à chaque démarrage, sans jamais déclarer d'avance ou de retour rapide.
function commands() {
  if (!('mediaSession' in navigator)) return;
  const on = (a, f) => { try { navigator.mediaSession.setActionHandler(a, f); } catch {} };
  on('seekbackward', null); on('seekforward', null);
  for (const [a, f] of [['play', resume], ['pause', stop], ['previoustrack', () => move(-1)], ['nexttrack', () => move(1)]]) { on(a, null); on(a, f); }
}
commands();
session('playback');

// ---------- illumination (currentTime ne sert qu'à l'affichage) ----------
let lit = null, now = null, step = null, touched = 0;
function here() {
  if (!track) return null;
  const t = audio.currentTime, m = track.map.findLast(x => x.at <= t);
  return m && { p: m.p, ms: (Math.min(t, m.end) - m.at + m.from) * 1000, over: t >= m.end };
}
function unlight() { // le mot se repose en douceur, puis redevient un mot ordinaire
  if (!lit) return;
  const old = lit.spans; lit = null;
  old.forEach(x => { x.classList.remove('on'); x.classList.add('off'); });
  setTimeout(() => old.forEach(x => x.classList.remove('off')), 500);
}
function frame() {
  const h = here(), p = h?.p.sel ? h.p : null;
  let word = null, fill = 0;
  if (p && !h.over) {
    const first = p.a === null && verses[p.v].r?.[reciter]?.find(x => x[2] <= h.ms && h.ms < x[3] + 300); // mot dit une première fois avant d'être repris
    const s = first || seg(p.v).findLast(x => x[2] <= h.ms);
    if (s && (p.a === null || (s[0] >= p.a && s[0] <= p.b))) { word = `${p.v}:${s[0]}`; fill = Math.min(1, (h.ms - s[2]) / (s[3] - s[2])); }
    if (word && word !== lit?.word) {
      unlight();
      lit = { word, spans: [rows[p.v].ar, rows[p.v].ph].flatMap(l => l.slice(s[0], s[1])) };
      lit.spans.forEach(x => { x.classList.remove('off'); x.classList.add('on'); });
    }
  }
  if (!word) unlight();
  // Pendant un défilement, la lumière avance par paliers : le doigt passe avant l'animation.
  const pace = Date.now() - scrolled < 200 ? 10 : 200, p3 = Math.round(fill * pace) / pace;
  if (lit && lit.at !== p3) { lit.at = p3; lit.spans.forEach(x => x.style.setProperty('--p', p3)); }
  const at = p && `${key({ sel: p.sel, r: p.r, k: 0 })}`;
  if (p && at !== step) { step = at; if (!pick) { sel = p.sel; paint(); } }
  const v = p && playing() ? p.v : null;
  if (v !== now) {
    rows[now]?.box.classList.remove('now'); rows[v]?.box.classList.add('now');
    if (v !== null) {
      meta(); car();
      // l'écran suit la lecture, sauf si la personne vient de le toucher
      // ou s'il est parti lire ailleurs : le verset précédent doit être encore visible
      const last = rows[now]?.box.getBoundingClientRect();
      if (last && last.bottom > 0 && last.top < innerHeight && !document.hidden && Date.now() - touched > 4000) show(v, !matchMedia('(prefers-reduced-motion: reduce)').matches);
    }
    now = v;
  }
  if (playing() && !document.hidden) requestAnimationFrame(frame);
}
// Défilement de la personne, repéré sans écouter le toucher (Safari attendrait la page avant de bouger).
let scrolled = 0, own = 0; // own : fin prévue d'un défilement lancé par l'app
addEventListener('scroll', () => { scrolled = Date.now(); if (scrolled > own) touched = scrolled; }, { passive: true });

// ---------- compte rendu après verrouillage ----------
let hiddenAt = 0, cutAt = 0, fresh = true; // fresh : redéclarer les commandes après une nouvelle piste ou une pause, pas à chaque tour
const span = ms => { const s = Math.round(ms / 1000); return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${s % 60} s`; };
audio.addEventListener('emptied', () => { fresh = true; });
audio.addEventListener('playing', () => { if (fresh) { fresh = false; commands(); } buttons(); if (!document.hidden) requestAnimationFrame(frame); });
audio.addEventListener('timeupdate', () => { if (document.hidden) frame(); }); // titre de l'écran verrouillé
audio.addEventListener('pause', () => { fresh = true; doze(); buttons(); frame(); if (document.hidden && wanted && !audio.ended && !cutAt) cutAt = Date.now(); });
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { hiddenAt = playing() ? Date.now() : 0; cutAt = 0; return; }
  buttons(); requestAnimationFrame(frame);
  // Seulement en cas de problème : le son s'est arrêté sans qu'on le demande.
  $('report').hidden = !(hiddenAt && wanted && !playing());
  $('report').textContent = cutAt ? T('cutAfter', { t: span(cutAt - hiddenAt) }) : T('cut');
});

// ---------- gestes ----------
$('verses').addEventListener('click', e => {
  if (e.target.closest('details')) return;
  const at = x => { const r = x.getBoundingClientRect(); return e.clientX >= r.left && e.clientX < r.right && e.clientY >= r.top && e.clientY < r.bottom; };
  const box = e.target.closest('.v') ?? (paints && set.taj ? rows.find(r => at(r.box))?.box : null); if (!box) return;
  const v = +box.dataset.v;
  if (mode === 'verse') { size = 1; sel = S(v); paint(); start(); return; }
  if (mode === 'range') {
    if (!pick) { pick = { v, w: null }; paint(); return; }
    sel = S(Math.min(pick.v, v), Math.max(pick.v, v)); size = sel.z - sel.v + 1; pick = null;
    paint(); start(); return;
  }
  const word = e.target.closest('.w') ?? (paints && set.taj ? [...rows[box.dataset.v].ar, ...rows[box.dataset.v].ph].find(at) : null); if (!word) return;
  const w = +word.dataset.w;
  if (!wordable(v)) { sel = S(v); pick = null; size = 1; start(); say(T('whole', { n: v + 1 })); return; }
  if (!pick) { pick = { v, w }; paint(); return; }
  const [x, y] = [pick, { v, w }].sort((m, n) => m.v - n.v || m.w - n.w); // les deux mots peuvent être dans deux versets, dans n'importe quel ordre
  sel = snap(x.v, x.w, y.w, y.v); size = wordCount(S(x.v, y.v, x.w, y.w)); pick = null;
  paint(); start();
});
for (const b of document.querySelectorAll('[data-mode]')) b.onclick = () => {
  // En quittant Mots, le verset du mot choisi démarre tout de suite.
  const chosen = mode === 'words' && b.dataset.mode === 'verse' && (pick || sel.a !== null);
  if (mode !== b.dataset.mode) size = b.dataset.mode !== 'words' ? sel.z - sel.v + 1 : sel.a === null ? 1 : wordCount(sel);
  mode = b.dataset.mode;
  if (chosen) { sel = S(pick?.v ?? sel.v); size = 1; }
  pick = null; paint();
  if (chosen) start();
};
for (const b of document.querySelectorAll('[data-set]')) b.onclick = () => change(b.dataset.set, b.dataset.value);
function change(k, value) {
  set[k] = k === 'then' ? value : +value;
  if (k === 'taj') { paint(); credit(); tint(); return; }
  if (k === 'ph' || k === 'fr') { paint(); return; }
  pick = null; paint();
  if (playing()) start(); else track = null;
}
for (const b of document.querySelectorAll('[data-theme-set]')) b.onclick = () => { theme = b.dataset.themeSet; setTheme(theme); inkTheme(); try { localStorage.theme = theme; } catch {} paint(); };
for (const b of document.querySelectorAll('[data-sp]')) b.onclick = () => { // change l'écriture sur place, sans toucher à la lecture
  spell = b.dataset.sp; write('spell', spell);
  rows.forEach((r, i) => spelled(verses[i]).forEach((t, w) => { r.ph[w].textContent = r.ph[w].dataset.t = t; }));
  paint(); show(sel.v);
};
for (const p of ['', 'car-']) {
  $(p + 'toggle').onclick = () => playing() ? stop() : resume();
  $(p + 'prev').onclick = () => move(-1);
  $(p + 'next').onclick = () => move(1);
}
// ---------- mode voiture ----------
let lamp = null; // before : répétitions à remettre quand on coupe la boucle
async function lampOn() { // l'écran reste allumé tant que le mode voiture est ouvert
  try {
    const l = await navigator.wakeLock?.request('screen');
    if ($('car').open && !lamp) { lamp = l; l?.addEventListener('release', () => { if (lamp === l) lamp = null; }); } else l?.release();
  } catch { /* refusé (batterie faible) : sans conséquence sur le son */ }
}
$('drive').onclick = () => { pick = null; paint(); $('car').showModal(); lampOn(); };
// À l'arrêt seulement (boutons absents pendant la lecture) : un toucher ouvre la liste, un autre choisit ; la lecture attend le gros bouton.
for (const b of document.querySelectorAll('[data-car]')) b.onclick = () => {
  const kind = b.dataset.car, box = $('cp-list');
  if (kind === 'verse' && !verses.length) return;
  const big = (text, sub, on, go) => { const x = el('button', ''); x.append(el('b', '', text)); if (sub) x.append(el('span', '', sub)); x.setAttribute('aria-current', on); x.onclick = () => { $('car-pick').close(); go(); }; return x; };
  $('cp-name').textContent = T({ voice: 'reciter', sura: 'choose', verse: 'jump' }[kind]);
  box.className = kind;
  box.replaceChildren(...kind === 'voice' ? Object.entries(RECITERS).map(([k, r]) => big(r.name, '', k === reciter, () => { if (k !== reciter) voice(k); }))
    : kind === 'verse' ? verses.map((v, i) => big(String(v.n), '', i === sel.v, () => jump(i)))
    : [...favs.map(f => { const x = big('★ ' + called(index[f.n - 1]), join(titleOf(f), RECITERS[f.r]?.short), false, () => { if (RECITERS[f.r]) reciter = f.r; open(f.n, f); }); x.classList.add('wide'); return x; }),
      ...index.map(i => big(`${i.n}. ${called(i)}`, '', i.n === sura, () => { if (i.n !== sura || !verses.length) open(i.n); }))]);
  $('car-pick').showModal();
  box.scrollTop = 0;
  if (kind !== 'sura' || !favs.length) box.querySelector('[aria-current=true]')?.scrollIntoView({ block: 'center' });
};
$('car-quit').onclick = () => $('car').close();
$('car').onclose = () => { lamp?.release(); lamp = null; show(sel.v); };
$('car-loop').onclick = () => { if (set.rep) before = set.rep; change('rep', set.rep ? 0 : before); };
document.addEventListener('visibilitychange', () => { if (!document.hidden && $('car').open && !lamp) lampOn(); });
for (const b of document.querySelectorAll('[data-open]')) b.onclick = () => {
  if (b.dataset.open === 'd-passage') { tab = 'all'; undo = undo.filter(u => u.tab === 'off' && bin.size); $('search').value = ''; list(); }
  if (b.dataset.open === 'd-view') $('bug').href = 'mailto:contact@ayaloop.fr?subject=' // message prérempli, rien ne part sans la personne ; objet en français pour qui le reçoit
    + encodeURIComponent(`Erreur : sourate ${sura}, verset ${sel.v + 1}`) + '&body='
    + encodeURIComponent(`${called(index[sura - 1])} (${sura}), ${nameOf(sel)}, ${RECITERS[reciter].name}, ${lang.key}, ${ui}\r\n\r\n${T('bugBody')}\r\n`);
  $(b.dataset.open).showModal();
  if (b.dataset.open === 'd-passage') items.get(sura).b.scrollIntoView({ block: 'center' });
};
for (const d of document.querySelectorAll('dialog:not(#car)')) d.onclick = e => { if (e.target === d || e.target.closest('[data-close]')) d.close(); };
for (const b of document.querySelectorAll('[data-tab]')) b.onclick = () => { tab = b.dataset.tab; list(); $('scroll').scrollTop = 0; if (tab === 'juz') $('list').querySelector('[aria-current=true]')?.scrollIntoView({ block: 'center' }); };
$('search').onfocus = yieldSound;
$('d-passage').addEventListener('close', () => { if (held) resume(); purge(); });
$('search').oninput = () => { list(); $('scroll').scrollTop = 0; };
$('search').onkeydown = e => { if (e.key === 'Enter') { $('search').blur(); if ($('list').children.length === 1) $('list').querySelector('.item').click(); } };
$('list').onclick = async e => {
  const b = e.target.closest('.item'); if (!b || tab !== 'all' || !b.dataset.sura) return;
  const n = +b.dataset.sura, verse = +b.dataset.verse;
  $('d-passage').close();
  if (n !== sura || !verses.length) await open(n);
  if (verse && n === sura) jump(verse - 1);
};
$('jump').onchange = () => { $('d-passage').close(); jump(+$('jump').value); };
function jump(v) { // va au verset, et le lit si le son tournait
  const on = playing() || held;
  sel = carry(v); pick = null; track = null;
  paint(); show(sel.v); if (on) start(); else audio.removeAttribute('src');
}
$('reciter').onclick = e => {
  const b = e.target.closest('button');
  if (b && b.dataset.reciter !== reciter) { voice(b.dataset.reciter); if (tab === 'off') list(); }
};
function voice(k) { // le passage reste choisi
  const on = playing();
  reciter = k; pcm = new Map(); track = null; token++; after = null; pick = null;
  if (sel.a !== null) sel = snap(sel.v, sel.a, sel.b, sel.z);
  paint(); if (on) start(); else audio.removeAttribute('src');
}

try { localStorage.removeItem('journal'); } catch { /* ancien journal technique */ }
// ---------- reprise à la réouverture ----------
const past = read('state', null);
if (past && index[past.n - 1]) {
  if (RECITERS[past.reciter]) reciter = past.reciter;
  for (const b of document.querySelectorAll('[data-set]')) { // seules les valeurs proposées à l'écran sont acceptées
    const k = b.dataset.set; if (String(past.set?.[k]) === b.dataset.value) set[k] = k === 'then' ? b.dataset.value : +b.dataset.value;
  }
  if ([1, 3, 5, 10].includes(past.before)) before = past.before;
  sura = past.n;
  if (past.sel?.mode === 'words') mode = 'words';
  await open(past.n, past.sel ?? undefined);
} else await open(1);

tafsirKept();
// ---------- ouverture sans réseau et mises à jour ----------
if ('serviceWorker' in navigator) {
  const old = navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => { // nouvelle version : tout de suite, sauf si l'app sert déjà
    if (old && !track && !job && !document.querySelector('dialog[open]')) location.reload();
  });
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => {});
}
