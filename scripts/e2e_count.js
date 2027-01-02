// Comptage des visites : ce qui part exactement, sans rien envoyer pour de vrai. Usage : node scripts/e2e_count.js
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), site = path.join(__dirname, '..', 'site');
const type = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' }; let bad = 0;
const ok = (n, x, y = '') => { if (!x) { bad++; console.log('ÉCHEC', n, y); } };
(async () => {
  const b = await chromium.launch();
  const visit = async (host, { icon, ua, human = true, twice, block, ref } = {}) => {
    const c = await b.newContext({ serviceWorkers: 'block', locale: 'fr-FR', ...(ua ? { userAgent: ua } : {}) }), out = [];
    await c.addInitScript(([icon, human]) => { if (human) Object.defineProperty(navigator, 'webdriver', { get: () => false }); if (icon) Object.defineProperty(navigator, 'standalone', { get: () => true }); }, [icon, human]);
    await c.route(/.*/, r => { const u = new URL(r.request().url());
      if (/goatcounter/.test(u.hostname)) { out.push(Object.fromEntries(u.searchParams)); return block ? r.abort() : r.fulfill({ status: 200, body: '' }); }
      if (u.hostname !== host) return r.abort();
      const f = path.join(site, u.pathname === '/' ? 'index.html' : u.pathname); return fs.existsSync(f) ? r.fulfill({ contentType: type[path.extname(f)] ?? 'application/octet-stream', body: fs.readFileSync(f) }) : r.fulfill({ status: 404 }); });
    const p = await c.newPage(); p.on('pageerror', e => ok(host, false, e.message));
    for (let i = 0; i < (twice ? 2 : 1); i++) { await p.goto(`https://${host}/?secret=1`, ref ? { referer: ref } : {}); await p.waitForSelector('.v'); await p.waitForTimeout(400); }
    ok('mention', /GoatCounter/.test(await p.textContent('#sources'))); await c.close(); return out;
  };
  const [web, icon, tiktok, other, robot, down] = await Promise.all([visit('ayaloop.fr', { ref: 'https://www.google.com/search?q=prive' }), visit('ayaloop.fr', { icon: true, twice: true }), visit('ayaloop.fr', { ua: 'Mozilla/5.0 (iPhone) AppleWebKit/605 musical_ly_35 BytedanceWebview' }), visit('ramzy30.github.io'), visit('ayaloop.fr', { human: false }), visit('ayaloop.fr', { block: true })]);
  ok('navigateur', web.length === 1 && web[0].p === '/' && web[0].r === 'www.google.com', JSON.stringify(web));
  ok('rien de privé', web.concat(icon).every(x => Object.keys(x).every(k => 'p t s rnd r e'.split(' ').includes(k)) && !/secret|prive/.test(JSON.stringify(x))));
  ok('icône', icon.map(x => x.p).join() === '/icone,ajout-ecran-accueil,/icone' && icon[1].e === 'true', JSON.stringify(icon));
  ok('TikTok', tiktok[0]?.r === 'TikTok'); ok('autre adresse, robot', !other.length && !robot.length); ok('compteur en panne : app intacte', down.length === 1);
  await b.close(); console.log(bad ? bad + ' échec(s)' : 'COMPTAGE OK'); process.exit(bad ? 1 : 0);
})();
