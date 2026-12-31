import { decode, buildTrack, RATE } from './audio.js';

const RECITERS = {
  alafasy: { name: 'Mishary Alafasy', dir: 'Alafasy_128kbps' },
  basit: { name: 'Abdul Basit', dir: 'Abdul_Basit_Murattal_64kbps' },
  husary: { name: 'Mahmoud Khalil Al-Husary', dir: 'Husary_64kbps' }
};
const CHUNK = 240; // secondes assemblées d'avance au maximum (environ 20 Mo)
const PAUSE = 1, PRE = 0.03, POST = 0.05;
const PLAY = 'M7 4.5v15l12.5-7.5z', STOP = 'M7 5h3.5v14H7zM13.5 5H17v14h-3.5z';
const $ = id => document.getElementById(id);
const audio = new Audio();
audio.loop = true;
audio.preload = 'auto';

const index = await (await fetch('data/index.json')).json();
let sura = 1, reciter = 'alafasy', data, verses = [], rows = [];
let pcm = new Map();
let mode = 'verse', rep = 0, sel = { v: 0, a: null, b: null }, pick = null, size = 1;
let track = null, url = '', wanted = false, token = 0, after = null;

// ---------- affichage ----------
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
for (const i of index) $('sura').append(new Option(`${i.n}. ${i.ph}`, i.n));
for (const [k, x] of Object.entries(RECITERS)) $('reciter').append(new Option(x.name, k));

function row(v, i) {
  const box = el('section', 'v');
  const line = (cls, words, lang) => {
    const p = el('p', cls); if (lang) p.lang = lang;
    const spans = words.map((t, w) => { const s = el('span', 'w', t); s.dataset.t = t; s.dataset.w = w; p.append(s, ' '); return s; });
    box.append(p); return spans;
  };
  box.dataset.v = i;
  box.append(el('p', 'n', 'Verset ' + v.n));
  const ar = line('ar', v.ar, 'ar'), ph = line('ph', v.ph);
  box.append(el('p', 'fr', v.fr));
  if (v.no) { const d = el('details'); d.append(el('summary', '', 'Notes du traducteur'), v.no); box.append(d); }
  return { box, ar, ph };
}
async function open(n) {
  stop(); token++;
  $('hint').textContent = 'Chargement…';
  let d;
  try { const r = await fetch(`data/${n}.json`); if (!r.ok) throw 0; d = await r.json(); }
  catch { $('hint').textContent = 'Sourate indisponible. Vérifie ta connexion.'; $('sura').value = sura; return; }
  sura = n; data = d; track = null; pick = null; after = null; lit = null; now = null; step = null;
  sel = { v: 0, a: null, b: null }; pcm.clear();
  verses = d.verses.map((v, i) => ({ ...v, n: i + 1 }));
  const info = index[n - 1];
  $('title').textContent = info.ar; $('title').lang = 'ar';
  $('basmala').textContent = d.basmala ?? ''; $('basmala').hidden = !d.basmala;
  rows = verses.map(row);
  $('verses').replaceChildren(...rows.map(r => r.box));
  scrollTo(0, 0); paint();
  load(0).catch(() => {});
}
const seg = v => verses[v].t[reciter];
const wordable = v => !verses[v].x?.includes(reciter);

$('sources').innerHTML = 'Texte arabe : <a href="https://tanzil.net">Tanzil</a> (CC BY 3.0, reproduit sans modification). ' +
  'Phonétique : <a href="https://tanzil.net/trans/">Tanzil</a>, orthographe adaptée au français. ' +
  'Traduction : Rachid Maach, <a href="https://quranenc.com/fr/browse/french_rashid">QuranEnc.com</a>, version 1.0.6. ' +
  'Horodatages : <a href="https://github.com/cpfair/quran-align">quran-align</a> (CC BY 4.0). ' +
  'Audio : <a href="https://everyayah.com">EveryAyah</a>. Police : Amiri Quran (OFL).';

function paint() {
  rows.forEach((r, i) => {
    r.box.classList.toggle('sel', i === sel.v);
    for (const line of [r.ar, r.ph]) line.forEach((s, w) => s.classList.toggle('pick',
      pick ? pick.v === i && pick.w === w : i === sel.v && sel.a !== null && w >= sel.a && w <= sel.b));
  });
  document.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === mode));
  document.querySelectorAll('[data-rep]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.rep === rep));
  const n = verses[sel.v].n;
  $('hint').textContent = pick ? 'Touche maintenant le dernier mot'
    : sel.a !== null ? `Verset ${n}, ${sel.b > sel.a ? `mots ${sel.a + 1} à ${sel.b + 1}` : `mot ${sel.a + 1}`}`
    : mode === 'words' ? `Verset ${n}. Touche le premier mot, puis le dernier` : `Verset ${n}`;
}
function buttons() {
  const on = playing();
  $('icon').setAttribute('d', on ? STOP : PLAY);
  $('toggle').setAttribute('aria-label', on ? 'Pause' : 'Lecture');
  if ('mediaSession' in navigator) navigator.mediaSession.playbackState = on ? 'playing' : 'paused';
}

// ---------- boucle ----------
const pad = n => String(n).padStart(3, '0');
function load(i) {
  const map = pcm;
  if (!map.has(i)) {
    const job = decode(`https://everyayah.com/data/${RECITERS[reciter].dir}/${pad(sura)}${pad(i + 1)}.mp3`).then(d => (job.done = d));
    map.set(i, job);
    job.catch(() => map.delete(i));
  }
  return map.get(i);
}

// Un morceau à lire : verset entier (a = null) ou mots a à b.
const piece = (v, a = null, b = null) => ({ v, a, b });
function snap(v, a, b) { // aligne sur les mots réellement datés
  if (!wordable(v)) return piece(v);
  return piece(v, seg(v).find(s => a < s[1])[0], seg(v).find(s => b < s[1])[1] - 1);
}
const length = p => (p.a === null ? seg(p.v).at(-1)[3] : seg(p.v).findLast(s => s[0] <= p.b)[3] - seg(p.v).find(s => p.a < s[1])[2]) / 1000 + PAUSE;
function cut(p) {
  const base = { pcm: pcm.get(p.v).done, from: 0, to: 1e9, pause: PAUSE, verse: p.v, a: p.a, b: p.b };
  if (p.a === null) return base;
  const x = seg(p.v).find(s => p.a < s[1]), y = seg(p.v).findLast(s => s[0] <= p.b);
  return { ...base, from: x[0] ? x[2] / 1000 - PRE : 0, to: y === seg(p.v).at(-1) && !verses[p.v].e?.includes(reciter) ? 1e9 : y[3] / 1000 + POST };
}
// Groupes de `size` mots, du mot `from` au mot `to` compris.
function groups(v, from, to) {
  if (!wordable(v)) return [piece(v)];
  const out = [];
  for (let i = from; i <= to; i = out.at(-1).b + 1) out.push(snap(v, i, Math.min(i + size - 1, to)));
  return out;
}
// Ce qui sera assemblé d'avance : aucun JavaScript n'est nécessaire tant que la piste dure, écran verrouillé.
// Si toute la sourate tient, la piste boucle seule ; sinon `then` dit où reprendre à la fin.
function plan() {
  if (!rep) return { list: [sel.a === null ? piece(sel.v) : snap(sel.v, sel.a, sel.b)], then: null };
  const n = verses.length, last = v => verses[v].ar.length - 1;
  const list = [];
  let time = 0;
  for (let k = 0; k <= n; k++) {
    const v = (sel.v + k) % n;
    let some;
    if (mode !== 'words') some = k < n ? [piece(v)] : [];
    else if (k === n) some = sel.a && wordable(v) ? groups(v, 0, sel.a - 1) : [];
    else some = groups(v, k ? 0 : sel.a ?? 0, last(v));
    for (const p of some) {
      if (list.length && time + length(p) * rep > CHUNK) return { list, then: p };
      list.push(p); time += length(p) * rep;
    }
  }
  return { list, then: null };
}

async function start() {
  const mine = ++token, job = plan(), need = [...new Set(job.list.map(p => p.v))];
  wanted = true;
  if (!need.every(i => pcm.get(i)?.done)) {
    // iOS n'autorise le son que dans le geste : on l'ouvre avec un silence, puis on place la vraie piste.
    after = null;
    setTrack(buildTrack([{ pcm: new Float32Array(22050), from: 0, to: 1, pause: 0, verse: null }]), true);
    awake.play().catch(() => {});
    audio.play().catch(() => {});
    $('hint').textContent = 'Chargement de l’audio…';
    try { await Promise.all(need.map(load)); }
    catch { if (mine === token) { stop(); $('hint').textContent = 'Audio indisponible. Vérifie ta connexion, puis réessaie.'; } return; }
    if (mine !== token || !wanted) return;
    paint();
  }
  after = job.then;
  setTrack(buildTrack(job.list.flatMap(p => Array(rep || 1).fill(cut(p)))), !after);
  meta();
  play();
  prepare(need);
}
// Garde peu de versets en mémoire et charge d'avance ceux de la piste suivante.
function prepare(keep) {
  const want = new Set(keep);
  if (after) { const save = sel; sel = after; plan().list.forEach(p => want.add(p.v)); sel = save; }
  else if (!rep) want.add((sel.v + 1) % verses.length);
  for (const i of pcm.keys()) if (!want.has(i)) pcm.delete(i);
  for (const i of want) load(i).catch(() => {});
}
audio.addEventListener('ended', () => {
  if (!after) return;
  sel = after; pick = null; paint(); start();
});
function setTrack(t, loop) {
  audio.loop = loop;
  const old = url;
  track = t; url = URL.createObjectURL(t.blob);
  audio.src = url;
  if (old) URL.revokeObjectURL(old);
}
function play() {
  wanted = true;
  clearTimeout(rest);
  if (awake.paused) awake.play().catch(e => note('éveil refusé ' + e.name));
  audio.play().then(meta).catch(e => { note('lecture refusée ' + e.name); if (e.name !== 'AbortError') { wanted = false; buttons(); $('hint').textContent = 'Touche Lecture pour lancer le son'; } });
}
function stop() {
  wanted = false;
  if (!audio.paused) pausedAt = Date.now();
  audio.pause(); meta();
  clearTimeout(rest);
  rest = setTimeout(() => { note('repos'); awake.pause(); meta(); }, REST);
}

// Si plus aucun son ne joue écran verrouillé, iOS endort la page et « reprendre » reste muet.
// Une piste inaudible démarre donc avec la récitation et continue pendant les pauses.
// Aucune piste n'est changée au moment de la pause : iOS le refuse écran verrouillé.
const REST = 15 * 60000; // au-delà, vraie pause pour ménager la batterie
const awake = new Audio(URL.createObjectURL(buildTrack([{ pcm: Float32Array.from({ length: RATE * 10 }, (_, i) => (i % 2 ? 1 : -1) / 32767), from: 0, to: 10, pause: 0, verse: null }]).blob));
awake.loop = true;
let pausedAt = 0, rest = 0;
const playing = () => !audio.paused;
const resting = () => audio.paused && !awake.paused;
function remotePause() {
  // Pendant une pause, iOS voit la piste inaudible jouer : son bouton (ou les AirPods) renvoie « pause » pour reprendre.
  if (!resting()) stop();
  else if (Date.now() - pausedAt > 1200) play();
}
function move(d) {
  const from = here()?.verse ?? sel.v;
  sel = { v: (from + d + verses.length) % verses.length, a: null, b: null }; pick = null;
  paint(); start();
  rows[sel.v].box.scrollIntoView({ block: 'center' });
}
const toggle = () => audio.paused ? (track?.map[0].verse != null ? play() : start()) : stop();

function meta() {
  if (!('mediaSession' in navigator) || !verses.length) return;
  navigator.mediaSession.metadata = new MediaMetadata({
    title: `${resting() ? 'En pause · ' : ''}${index[sura - 1].ph}, verset ${verses[here()?.verse ?? sel.v].n}`,
    artist: RECITERS[reciter].name, artwork: [{ src: 'icon-512.png', sizes: '512x512', type: 'image/png' }]
  });
}
// iOS oublie les commandes déclarées avant que le son joue et affiche alors ses boutons ±10 s :
// on les efface puis on les redéclare à chaque démarrage, sans jamais déclarer d'avance ou de retour rapide.
function commands() {
  if (!('mediaSession' in navigator)) return;
  const set = (a, f) => { try { navigator.mediaSession.setActionHandler(a, f); } catch {} };
  set('seekbackward', null); set('seekforward', null);
  for (const [a, g] of [['play', play], ['pause', remotePause], ['previoustrack', () => move(-1)], ['nexttrack', () => move(1)]]) { set(a, null); set(a, () => { note('ordre ' + a); g(); }); }
}
commands();
if (navigator.audioSession) navigator.audioSession.type = 'playback';

// ---------- illumination (currentTime ne sert qu'à l'affichage) ----------
let lit = null, now = null, step = null;
function here() {
  if (!track) return null;
  const t = audio.currentTime;
  const m = track.map.findLast(x => x.at <= t);
  return m && { verse: m.verse, a: m.a, b: m.b, ms: (Math.min(t, m.end) - m.at + m.from) * 1000, over: t >= m.end };
}
function frame() {
  const h = here();
  let word = null, p = 0;
  if (h && h.verse !== null && !h.over && track) {
    const s = seg(h.verse).findLast(x => x[2] <= h.ms);
    if (s && (h.a === null || (s[0] >= h.a && s[0] <= h.b))) { word = { v: h.verse, a: s[0], b: s[1] }; p = Math.min(1, (h.ms - s[2]) / (s[3] - s[2])); }
  }
  const key = word && `${word.v}:${word.a}`;
  if (key !== lit?.key) {
    lit?.spans.forEach(s => s.classList.remove('on'));
    lit = word && { key, spans: [rows[word.v].ar, rows[word.v].ph].flatMap(l => l.slice(word.a, word.b)) };
    lit?.spans.forEach(s => s.classList.add('on'));
  }
  lit?.spans.forEach(s => s.style.setProperty('--p', p.toFixed(3)));
  const v = h && playing() ? h.verse : null;
  const at = v === null ? null : `${v}:${h.a}`;
  if (at !== step) { step = at; if (v !== null && rep && !pick) { sel = { v, a: h.a, b: h.b }; paint(); } }
  if (v !== now) { rows[now]?.box.classList.remove('now'); rows[v]?.box.classList.add('now'); now = v;
    if (v !== null) meta();
  }
  if (!audio.paused && !document.hidden) requestAnimationFrame(frame);
}

// ---------- compte rendu après verrouillage ----------
let hiddenAt = 0, cutAt = 0;
const span = ms => { const s = Math.round(ms / 1000); return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${s % 60} s`; };
let fresh = true; // pas à chaque tour de boucle, seulement après une nouvelle piste ou une pause
audio.addEventListener('emptied', () => { fresh = true; });
audio.addEventListener('playing', () => { if (fresh) { fresh = false; commands(); } buttons(); if (!document.hidden) requestAnimationFrame(frame); });
audio.addEventListener('pause', () => { fresh = true; buttons(); frame(); if (document.hidden && wanted && !cutAt) cutAt = Date.now(); });
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { hiddenAt = playing() ? Date.now() : 0; cutAt = 0; return; }
  buttons(); requestAnimationFrame(frame);
  if (!hiddenAt || Date.now() - hiddenAt < 20000) return;
  const total = Date.now() - hiddenAt;
  $('report').hidden = false;
  $('report').textContent = playing() ? `Écran éteint ou autre app pendant ${span(total)} : le son tourne encore.`
    : !wanted ? `Écran éteint ou autre app pendant ${span(total)} : son mis en pause avec les commandes.`
    : `Écran éteint ou autre app pendant ${span(total)} : le son s’est arrêté${cutAt ? ' après ' + span(cutAt - hiddenAt) : ''}.`;
});

// ---------- journal technique (provisoire) ----------
const journal = JSON.parse(localStorage.getItem('journal') ?? '[]');
function note(what) {
  journal.push(`${new Date().toLocaleTimeString('fr-FR')} ${document.hidden ? 'verrouillé' : 'visible'} · ${what} · ${audio.paused ? 'arrêt' : 'lecture'} ${audio.currentTime.toFixed(1)} s · éveil ${awake.paused ? 'non' : 'oui'}`);
  journal.splice(0, journal.length - 40);
  try { localStorage.setItem('journal', JSON.stringify(journal)); } catch {}
  $('journal').textContent = [...journal].reverse().join('\n');
}
for (const [name, a] of [['récitation', audio], ['éveil', awake]]) {
  let last = '';
  for (const e of ['playing', 'pause', 'stalled', 'error', 'ended']) a.addEventListener(e, () => { if (e !== last) note(`${name} ${e}`); last = e; });
}
document.addEventListener('visibilitychange', () => note(document.hidden ? 'écran quitté' : 'retour'));

// ---------- gestes ----------
$('verses').addEventListener('click', e => {
  if (e.target.closest('details')) return;
  const box = e.target.closest('.v'); if (!box) return;
  const v = +box.dataset.v;
  if (mode === 'verse') { sel = { v, a: null, b: null }; paint(); start(); return; }
  const span = e.target.closest('.w'); if (!span) return;
  const w = +span.dataset.w;
  if (!wordable(v)) { sel = { v, a: null, b: null }; pick = null; paint(); start(); $('hint').textContent = `Verset ${verses[v].n} entier : mots non séparables ici`; return; }
  if (!pick || pick.v !== v) { pick = { v, w }; paint(); return; }
  sel = snap(v, Math.min(pick.w, w), Math.max(pick.w, w)); size = Math.abs(pick.w - w) + 1; pick = null;
  paint(); start();
});
document.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => {
  const chosen = mode === 'words' && b.dataset.mode === 'verse' && (pick || sel.a !== null);
  mode = b.dataset.mode;
  if (chosen) sel = { v: pick?.v ?? sel.v, a: null, b: null }; // le verset du mot choisi démarre tout de suite
  pick = null; paint();
  if (chosen) start();
});
document.querySelectorAll('[data-rep]').forEach(b => b.onclick = () => {
  const h = here();
  rep = +b.dataset.rep; pick = null;
  if (h && h.verse !== null) sel = { v: h.verse, a: h.a, b: h.b };
  paint(); if (playing()) start(); else track = null;
});
$('toggle').onclick = toggle;
$('prev').onclick = () => move(-1);
$('next').onclick = () => move(1);

$('sura').onchange = () => open(+$('sura').value);
$('reciter').onchange = () => { // le passage reste choisi
  const on = playing();
  reciter = $('reciter').value; pcm = new Map(); track = null; token++; after = null; pick = null;
  if (sel.a !== null) { sel = snap(sel.v, sel.a, sel.b); }
  paint(); if (on) start(); else audio.removeAttribute('src');
};
await open(1);
