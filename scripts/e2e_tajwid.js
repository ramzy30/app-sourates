// Tajwid en couleurs, dans les deux techniques (balises, et surlignage CSS de Safari en se faisant passer pour lui). Usage : node scripts/e2e_tajwid.js
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), http = require('http');
const site = path.join(__dirname, '..', 'site'), type = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
const json = f => JSON.parse(fs.readFileSync(path.join(site, 'data', f))), bad = [];
const ok = (name, x) => { if (!x) { bad.push(name); console.log('ÉCHEC', name); } };
const srv = http.createServer((q, r) => { const u = q.url.split('?')[0], f = path.join(site, u === '/' ? 'index.html' : u); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': type[path.extname(f)] ?? '' }); r.end(fs.readFileSync(f)); });
(async () => {
  await new Promise(r => srv.listen(0, r)); const url = `http://localhost:${srv.address().port}/`, b = await chromium.launch();
  await Promise.all([false, true].map(async apple => {
    const name = apple ? 'Safari ' : 'Chrome ';
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, serviceWorkers: 'block', locale: 'fr-FR' }), p = await c.newPage();
    p.on('pageerror', e => ok(name + e.message, false)); await p.route(/^https:/, r => r.abort());
    if (apple) await p.addInitScript(() => Object.defineProperty(navigator, 'vendor', { get: () => 'Apple Computer, Inc.' }));
    await p.addInitScript(() => { localStorage.seen = 1; localStorage.state ??= JSON.stringify({ n: 78, reciter: 'alafasy', sel: { v: 0, z: 0, a: null, b: null, w: false, size: 1, mode: 'verse' } }); });
    await p.goto(url); await p.waitForSelector('.v');
    const text = () => p.evaluate(() => [document.querySelector('#basmala').textContent, ...[...document.querySelectorAll('.ar .w')].map(w => w.textContent)].join(' '));
    const plain = await text();
    // lettres colorées réellement : mot|début|fin|couleur
    const got = () => p.evaluate(apple => {
      const out = [];
      const name = w => w.id === 'basmala' ? 'b' : w.closest('.v').dataset.v + '.' + w.dataset.w;
      if (apple) for (const [k, h] of CSS.highlights) for (const r of h) out.push([name(r.startContainer.parentElement), r.startOffset, r.endOffset, k.slice(-1)].join('|'));
      else for (const i of document.querySelectorAll('.ar i,#basmala i')) { let a = 0; for (let s = i.previousSibling; s; s = s.previousSibling) a += s.textContent.length; out.push([name(i.parentElement), a, a + i.textContent.length, i.className.slice(-1)].join('|')); }
      return out.sort();
    }, apple);
    ok(name + 'rien par défaut', !(await got()).length);
    await p.click('[data-open=d-view]'); ok(name + 'nom de la lecture', (await p.textContent('[data-set=taj][data-value="0"]')).includes('Hafs'));
    ok(name + 'légende cachée', await p.isHidden('#tj-leg')); await p.click('[data-set=taj][data-value="1"]');
    ok(name + 'légende', await p.locator('#tj-leg li').count() === 12 && await p.isVisible('#tj-leg')); await p.click('#d-view [data-close]');
    await p.waitForTimeout(500);
    const d = json('tj/78.json'), ar = json('78.json'), want = [];
    d.v.forEach((f, v) => { for (let i = 0; i < f.length; i += 4) want.push([v + '.' + f[i], f[i + 1], f[i + 2], f[i + 3]].join('|')); });
    const starts = ar.basmala.split(' ').reduce((l, w) => [...l, l.at(-1) + w.length + 1], [0]);
    for (let i = 0; i < d.b.length; i += 4) want.push(['b', starts[d.b[i]] + d.b[i + 1], starts[d.b[i]] + d.b[i + 2], d.b[i + 3]].join('|'));
    let all = new Set(await got()); const first = all.size;
    if (apple) { for (let y = 0; y < 60; y++) { await p.evaluate(y => scrollTo(0, y * 500), y); await p.waitForTimeout(40); for (const x of await got()) all.add(x); } ok(name + 'seulement près de l’écran', first < want.length); await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(200); }
    ok(name + 'lettres exactes', [...all].sort().join() === want.sort().join()); ok(name + 'texte intact', await text() === plain);
    // toucher un mot en mode Mots, et l'étoile
    await p.click('[data-mode=words]'); await p.waitForTimeout(200);
    const r = await p.evaluate(() => { const w = document.querySelectorAll('.v')[1].querySelectorAll('.ar .w')[1]; w.scrollIntoView({ block: 'center' }); const q = w.getBoundingClientRect(); return [q.x + q.width / 2, q.y + q.height / 2]; });
    await p.touchscreen.tap(...r); await p.waitForTimeout(400);
    ok(name + 'mot touché', await p.evaluate(() => { const l = [...document.querySelectorAll('.ar .w.pick,.ar .w.on')]; return l.length && l.every(w => w.closest('.v').dataset.v === '1' && w.dataset.w === '1'); }));
    await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(200); await p.locator('.v .star').first().click(); ok(name + 'étoile', await p.locator('.v .star').first().getAttribute('aria-pressed') === 'true');
    await p.reload(); await p.waitForSelector('.v'); await p.waitForTimeout(600); ok(name + 'choix gardé', (await got()).length > 0);
    await p.click('[data-open=d-view]'); await p.click('[data-theme-set=light]'); ok(name + 'thème clair', (await got()).length > 0 && (!apple || await p.evaluate(() => [...CSS.highlights.keys()].every(k => k.startsWith('tjl')))));
    await p.click('[data-set=taj][data-value="0"]'); await p.waitForTimeout(200); ok(name + 'retiré', !(await got()).length && await text() === plain);
  }));
  await b.close(); srv.close(); console.log(bad.length ? bad.length + ' échec(s)' : 'TAJWID À L’ÉCRAN OK'); process.exit(bad.length ? 1 : 0);
})();
