// Accueil de la première visite : ce que fait l'app, et comment l'installer sur ce téléphone.
import { T } from './i18n.js';
const $ = id => document.getElementById(id), ua = navigator.userAgent;
const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const ios = /iPhone|iPad|iPod/.test(ua), android = /Android/.test(ua);
// Navigateurs intégrés aux réseaux sociaux : ni installation, ni lecture écran verrouillé garanties.
const inside = /musical_ly|TikTok|Bytedance|BytedanceWebview|Instagram|FBAN|FBAV|Twitter|Snapchat|; wv\)/i.test(ua);
const link = 'https://ramzy30.github.io/app-sourates/';
let offer = null;

const browser = ios ? 'Safari' : 'Chrome';
const steps = () => inside ? [T('wIn', { b: browser }), [T('wIn1'), T('wIn2'), T('wIn3', { b: browser })]]
  : ios ? [T('wIos'), [T('wIos1'), T('wIos2'), T('wIos3')]]
  : android ? [T('wAnd'), offer ? [T('wAnd0')] : [T('wAnd1'), T('wAnd2'), T('wAnd3')]]
  : [T('wPc'), [T('wPc1')]];

function fill() {
  const [title, list] = steps();
  $('w-how').hidden = installed;
  $('w-title').textContent = title;
  $('w-steps').replaceChildren(...list.map(t => Object.assign(document.createElement('li'), { textContent: t })));
  $('w-install').hidden = !offer || inside;
  $('w-copy').hidden = !inside && (ios || android);
  $('w-copy').textContent = T('copy');
}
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
