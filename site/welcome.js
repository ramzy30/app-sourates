// Accueil de la première visite : ce que fait l'app, et comment l'installer sur ce téléphone.
const $ = id => document.getElementById(id), ua = navigator.userAgent;
const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const ios = /iPhone|iPad|iPod/.test(ua), android = /Android/.test(ua);
// Navigateurs intégrés aux réseaux sociaux : ni installation, ni lecture écran verrouillé garanties.
const inside = /musical_ly|TikTok|Bytedance|BytedanceWebview|Instagram|FBAN|FBAV|Twitter|Snapchat|; wv\)/i.test(ua);
const link = 'https://ramzy30.github.io/app-sourates/';
let offer = null;

const steps = () => inside ? ['Ouvre d’abord le lien dans ' + (ios ? 'Safari' : 'Chrome'),
    ['Tu es dans le navigateur d’un réseau social : l’application y marche mal et ne peut pas s’installer.',
      'Touche « Copier le lien » ci-dessous.', `Ouvre ${ios ? 'Safari' : 'Chrome'}, colle le lien dans la barre d’adresse, puis valide.`]]
  : ios ? ['L’installer sur ton iPhone',
    ['Touche Partager, le carré avec une flèche vers le haut. S’il n’est pas visible, touche d’abord « ••• ».',
      'Fais défiler, puis touche « Sur l’écran d’accueil ».', 'Touche « Ajouter », puis ouvre l’application depuis sa nouvelle icône. Télécharge tes sourates à partir de là.']]
  : android ? ['L’installer sur ton téléphone', offer ? ['Touche « Installer » ci-dessous, puis confirme.']
    : ['Touche le menu ⋮ de Chrome, en haut à droite.', 'Touche « Ajouter à l’écran d’accueil » ou « Installer l’application ».', 'Ouvre l’application depuis sa nouvelle icône.']]
  : ['Faite pour le téléphone', ['Envoie-toi ce lien et ouvre-le sur ton téléphone : c’est là qu’elle s’installe.']];

function fill() {
  const [title, list] = steps();
  $('w-how').hidden = installed;
  $('w-title').textContent = title;
  $('w-steps').replaceChildren(...list.map(t => Object.assign(document.createElement('li'), { textContent: t })));
  $('w-install').hidden = !offer || inside;
  $('w-copy').hidden = !inside && (ios || android);
  $('w-copy').textContent = 'Copier le lien';
}
addEventListener('beforeinstallprompt', e => { e.preventDefault(); offer = e; fill(); });
addEventListener('appinstalled', () => { offer = null; fill(); });
$('w-install').onclick = async () => { const o = offer; offer = null; await o.prompt(); await o.userChoice; fill(); };
$('w-copy').onclick = async () => {
  try { await navigator.clipboard.writeText(link); $('w-copy').textContent = 'Lien copié'; } catch { $('w-copy').textContent = link; }
};
$('w-go').onclick = () => $('welcome').close(); // sans attendre le reste de l'app
$('welcome').addEventListener('close', () => { try { localStorage.seen = 1; } catch { /* reviendra à la prochaine ouverture */ } });
if (inside) $('w-name').nextElementSibling.after($('w-how')); // l'avertissement passe avant le reste
fill();
let known = true; try { known = !!(localStorage.seen || localStorage.state); } catch { /* stockage refusé */ }
if (!known && !installed) $('welcome').showModal();
