import { decode, buildTrack } from './audio.js';

const AUDIO = 'https://everyayah.com/data/Alafasy_128kbps/';
const PAUSE = 1, PRE = 0.03, POST = 0.05;
const PLAY = 'M7 4.5v15l12.5-7.5z', STOP = 'M7 5h3.5v14H7zM13.5 5H17v14h-3.5z';
const $ = id => document.getElementById(id);
const audio = new Audio();
audio.loop = true;
audio.preload = 'auto';

const data = await (await fetch('data/1.json')).json();
const verses = data.verses.map(v => ({ ...v, seg: v.t.alafasy }));
const pcm = [];
let mode = 'verse', rep = 0, sel = { v: 0, a: null, b: null }, pick = null, size = 1;
let track = null, url = '', wanted = false, token = 0;

// ---------- affichage ----------
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
$('title').textContent = data.name;
$('title').lang = 'ar';
const rows = verses.map((v, i) => {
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
  if (v.notes) { const d = el('details'); d.append(el('summary', '', 'Notes du traducteur'), v.notes); box.append(d); }
  $('verses').append(box);
  return { box, ar, ph };
});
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
  const on = !audio.paused;
  $('icon').setAttribute('d', on ? STOP : PLAY);
  $('toggle').setAttribute('aria-label', on ? 'Pause' : 'Lecture');
  if ('mediaSession' in navigator) navigator.mediaSession.playbackState = on ? 'playing' : 'paused';
}

// ---------- boucle ----------
const load = i => pcm[i] ??= decode(AUDIO + `001${String(verses[i].n).padStart(3, '0')}.mp3`)
  .then(d => (pcm[i].done = d)).catch(e => { pcm[i] = undefined; throw e; });

const whole = i => ({ pcm: pcm[i].done, from: 0, to: 1e9, pause: PAUSE, verse: i, a: null, b: null });
function words(v, a, b) {
  const seg = verses[v].seg;
  const x = seg.find(s => a < s[1]), y = seg.find(s => b < s[1]);
  return { ...whole(v), a: Math.min(a, x[0]), b: Math.max(b, y[1] - 1),
    from: x[0] ? x[2] / 1000 - PRE : 0, to: y === seg.at(-1) ? 1e9 : y[3] / 1000 + POST };
}
// Groupes de `size` mots, du mot `from` au mot `to` compris.
function groups(v, from, to) {
  const out = [];
  for (let i = from; i <= to; i = out.at(-1).b + 1) out.push(words(v, i, Math.min(i + size - 1, to)));
  return out;
}
function parts() {
  const n = verses.length, last = v => verses[v].ar.length - 1;
  const next = Array.from({ length: n - 1 }, (_, k) => (sel.v + k + 1) % n);
  if (!rep) return [sel.a === null ? whole(sel.v) : words(sel.v, sel.a, sel.b)];
  // Tout est assemblé d'avance : aucun JavaScript n'est nécessaire pour avancer, écran verrouillé.
  const list = mode === 'words'
    ? [...groups(sel.v, sel.a ?? 0, last(sel.v)), ...next.flatMap(v => groups(v, 0, last(v))), ...(sel.a ? groups(sel.v, 0, sel.a - 1) : [])]
    : [sel.v, ...next].map(whole);
  return list.flatMap(p => Array(rep).fill(p));
}

async function start() {
  const mine = ++token, need = rep ? verses.map((_, i) => i) : [sel.v];
  wanted = true;
  if (!need.every(i => pcm[i]?.done)) {
    // iOS n'autorise le son que dans le geste : on l'ouvre avec un silence, puis on place la vraie piste.
    setTrack(buildTrack([{ pcm: new Float32Array(22050), from: 0, to: 1, pause: 0, verse: null }]));
    audio.play().catch(() => {});
    $('hint').textContent = 'Chargement de l’audio…';
    try { await Promise.all(need.map(load)); }
    catch { if (mine === token) { stop(); $('hint').textContent = 'Audio indisponible. Vérifie ta connexion, puis réessaie.'; } return; }
    if (mine !== token || !wanted) return;
    paint();
  }
  setTrack(buildTrack(parts()));
  meta();
  play();
}
function setTrack(t) {
  const old = url;
  track = t; url = URL.createObjectURL(t.blob);
  audio.src = url;
  if (old) URL.revokeObjectURL(old);
}
function play() {
  wanted = true;
  audio.play().catch(e => { if (e.name !== 'AbortError') { wanted = false; buttons(); $('hint').textContent = 'Touche Lecture pour lancer le son'; } });
}
function stop() { wanted = false; audio.pause(); }
function move(d) {
  const from = here()?.verse ?? sel.v;
  sel = { v: (from + d + verses.length) % verses.length, a: null, b: null }; pick = null;
  paint(); start();
  rows[sel.v].box.scrollIntoView({ block: 'center' });
}
const toggle = () => audio.paused ? (track?.map[0].verse != null ? play() : start()) : stop();

function meta() {
  if (!('mediaSession' in navigator)) return;
  navigator.mediaSession.metadata = new MediaMetadata({
    title: `${data.tname}, verset ${verses[here()?.verse ?? sel.v].n}`,
    artist: 'Mishary Alafasy', artwork: [{ src: 'icon-512.png', sizes: '512x512', type: 'image/png' }]
  });
}
// iOS oublie les commandes déclarées avant que le son joue et affiche alors ses boutons ±10 s :
// on les efface puis on les redéclare à chaque démarrage, sans jamais déclarer d'avance ou de retour rapide.
function commands() {
  if (!('mediaSession' in navigator)) return;
  const set = (a, f) => { try { navigator.mediaSession.setActionHandler(a, f); } catch {} };
  set('seekbackward', null); set('seekforward', null);
  for (const [a, f] of [['play', play], ['pause', stop], ['previoustrack', () => move(-1)], ['nexttrack', () => move(1)]]) { set(a, null); set(a, f); }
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
    const s = verses[h.verse].seg.findLast(x => x[2] <= h.ms);
    if (s && (h.a === null || (s[0] >= h.a && s[0] <= h.b))) { word = { v: h.verse, a: s[0], b: s[1] }; p = Math.min(1, (h.ms - s[2]) / (s[3] - s[2])); }
  }
  const key = word && `${word.v}:${word.a}`;
  if (key !== lit?.key) {
    lit?.spans.forEach(s => s.classList.remove('on'));
    lit = word && { key, spans: [rows[word.v].ar, rows[word.v].ph].flatMap(l => l.slice(word.a, word.b)) };
    lit?.spans.forEach(s => s.classList.add('on'));
  }
  lit?.spans.forEach(s => s.style.setProperty('--p', p.toFixed(3)));
  const v = h && !audio.paused ? h.verse : null;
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
  if (document.hidden) { hiddenAt = !audio.paused ? Date.now() : 0; cutAt = 0; return; }
  buttons(); requestAnimationFrame(frame);
  if (!hiddenAt || Date.now() - hiddenAt < 20000) return;
  const total = Date.now() - hiddenAt;
  $('report').hidden = false;
  $('report').textContent = !audio.paused ? `Écran éteint ou autre app pendant ${span(total)} : le son tourne encore.`
    : !wanted ? `Écran éteint ou autre app pendant ${span(total)} : son mis en pause avec les commandes.`
    : `Écran éteint ou autre app pendant ${span(total)} : le son s’est arrêté${cutAt ? ' après ' + span(cutAt - hiddenAt) : ''}.`;
});

// ---------- gestes ----------
$('verses').addEventListener('click', e => {
  if (e.target.closest('details')) return;
  const box = e.target.closest('.v'); if (!box) return;
  const v = +box.dataset.v;
  if (mode === 'verse') { sel = { v, a: null, b: null }; paint(); start(); return; }
  const span = e.target.closest('.w'); if (!span) return;
  const w = +span.dataset.w;
  if (!pick || pick.v !== v) { pick = { v, w }; paint(); return; }
  sel = { v, a: Math.min(pick.w, w), b: Math.max(pick.w, w) }; size = sel.b - sel.a + 1; pick = null;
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
  paint(); if (!audio.paused) start(); else track = null;
});
$('toggle').onclick = toggle;
$('prev').onclick = () => move(-1);
$('next').onclick = () => move(1);

paint();
verses.forEach((_, i) => load(i).catch(() => {}));
