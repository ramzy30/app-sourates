// Nombre de visites (GoatCounter, sans cookie). Rien d'autre ne part : ni sourate, ni récitateur, ni favori, ni adresse complète de la page d'origine.
const URL_ = 'https://ayaloop.goatcounter.com/count';
const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const social = [['TikTok', /musical_ly|TikTok|Bytedance/i], ['Instagram', /Instagram/], ['Snapchat', /Snapchat/], ['Facebook', /FBAN|FBAV/]].find(([, x]) => x.test(navigator.userAgent))?.[0];
function from() { try { const h = new URL(document.referrer).hostname; return h === location.hostname ? '' : h; } catch { return ''; } }
function send(p, t, event) {
  const q = new URLSearchParams({ p, t, s: screen.width, rnd: Math.random().toString(36).slice(2, 7) });
  const r = social ?? from(); if (r) q.set('r', r);
  if (event) q.set('e', 'true');
  return navigator.sendBeacon?.(`${URL_}?${q}`);
}
if (/^(www\.)?ayaloop\.fr$/.test(location.hostname) && !navigator.webdriver && !navigator.globalPrivacyControl && navigator.onLine) {
  try {
    send(installed ? '/icone' : '/', installed ? 'Ouverture depuis l’icône' : 'Site dans le navigateur');
    // L'iPhone ne signale pas l'ajout à l'écran d'accueil : on compte la première ouverture depuis l'icône, une fois par téléphone.
    if (installed && !localStorage.added && send('ajout-ecran-accueil', 'Ajout à l’écran d’accueil', true)) localStorage.added = 1;
  } catch { /* le comptage ne doit jamais gêner l'app */ }
}
