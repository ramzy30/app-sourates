// Accueil de la première visite : ce que fait l'app, et comment l'installer sur ce téléphone.
import { T } from './i18n.js';
const $ = id => document.getElementById(id), ua = navigator.userAgent;
const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const ios = /iPhone|iPad|iPod/.test(ua), android = /Android/.test(ua);
// Navigateurs intégrés aux réseaux sociaux : ni installation, ni lecture écran verrouillé garanties.
const inside = /musical_ly|TikTok|Bytedance|BytedanceWebview|Instagram|FBAN|FBAV|Twitter|Snapchat|; wv\)/i.test(ua);
const link = 'https://ayaloop.fr/';
let offer = null;

let os = ios ? 'ios' : android ? 'android' : null; // méthode montrée : celle de ce téléphone, l'autre à la demande
const browser = ios ? 'Safari' : 'Chrome';
const steps = () => inside ? [T('wIn', { b: browser }), [T('wIn1'), T('wIn2'), T('wIn3', { b: browser })]]
  : os === 'ios' ? [T('wIos'), [T('wIos1'), T('wIos2'), T('wIos3')]]
  : os === 'android' ? [T('wAnd'), offer && android ? [T('wAnd0')] : [T('wAnd1'), T('wAnd2'), T('wAnd3')]]
  : [T('wPc'), [T('wPc1')]];

function fill() {
  const [title, list] = steps();
  $('w-os').hidden = inside;
  for (const b of $('w-os').children) b.setAttribute('aria-pressed', b.dataset.os === os);
  $('w-title').textContent = title;
  $('w-steps').replaceChildren(...list.map(t => Object.assign(document.createElement('li'), { textContent: t })));
  $('w-install').hidden = !offer || inside || !android || os !== 'android';
  $('w-copy').hidden = !inside && (ios || android);
  $('w-copy').textContent = T('copy');
}
for (const b of $('w-os').children) b.onclick = () => { os = b.dataset.os; fill(); };
// Guide : une rubrique par texte, la première ligne est son titre.
$('g-text').replaceChildren(...['g1', 'g2', 'g3', 'g4', 'g5', 'g6', 'g7'].map(k => {
  const [title, ...lines] = T(k).split('\n'), box = document.createElement('section'), ul = document.createElement('ul');
  ul.append(...lines.map(t => Object.assign(document.createElement('li'), { textContent: t })));
  box.append(Object.assign(document.createElement('h3'), { textContent: title }), ul);
  return box;
}));
addEventListener('beforeinstallprompt', e => { e.preventDefault(); offer = e; fill(); });
addEventListener('appinstalled', () => { offer = null; fill(); });
$('w-install').onclick = async () => { const o = offer; offer = null; await o.prompt(); await o.userChoice; fill(); };
$('w-copy').onclick = async () => {
  try { await navigator.clipboard.writeText(link); $('w-copy').textContent = T('copied'); } catch { $('w-copy').textContent = link; }
};
$('w-go').onclick = () => $('welcome').close(); // sans attendre le reste de l'app
$('welcome').addEventListener('close', () => { try { localStorage.seen = 1; } catch { /* reviendra à la prochaine ouverture */ } });
if (inside) $('w-name').nextElementSibling.after($('w-how')); // l'avertissement passe avant le reste
fill();
let known = true; try { known = !!(localStorage.seen || localStorage.state); } catch { /* stockage refusé */ }
if (!known && !installed) $('welcome').showModal();
