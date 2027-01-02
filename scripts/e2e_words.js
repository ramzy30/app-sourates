// Groupes de mots à cheval sur deux versets, précédent et suivant par groupe. Usage : node scripts/e2e_words.js DOSSIER (mp3 comme e2e.js)
const { chromium } = require('playwright'), fs = require('fs'), P = require('path'), site = P.join(__dirname, '../site'), T = process.argv[2];
const type = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' }, D = JSON.parse(fs.readFileSync(site + '/data/1.json')).verses; let bad = 0;
const ok = (n, x, y = '') => { if (!x) { bad++; console.log('ÉCHEC', n, y); } };
const srv = require('http').createServer((q, r) => { const u = q.url.split('?')[0], f = P.join(site, u === '/' ? 'index.html' : u); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': type[P.extname(f)] ?? '' }); r.end(fs.readFileSync(f)); });
(async () => {
  await new Promise(r => srv.listen(0, r)); const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  await Promise.all([0, 1].map(async safari => { // 1 : tajwid façon Safari, le mot touché est retrouvé par sa position
    const c = await b.newContext({ locale: 'fr-FR', serviceWorkers: 'block', viewport: { width: 390, height: 844 }, hasTouch: true }), p = await c.newPage(), N = safari ? 'Safari ' : ''; p.setDefaultTimeout(5000);
    p.on('pageerror', e => ok(N + 'erreur page', false, e.message));
    await p.route(/^https:/, r => { const u = r.request().url(), f = T + '/mp3/' + u.split('/').at(-2) + '/' + P.basename(u); return fs.existsSync(f) ? r.fulfill({ path: f, headers: { 'access-control-allow-origin': '*' }, contentType: 'audio/mpeg' }) : r.abort(); });
    await p.addInitScript(s => { localStorage.seen = 1; if (s) { Object.defineProperty(navigator, 'vendor', { get: () => 'Apple Computer, Inc.' }); localStorage.state ??= JSON.stringify({ n: 1, reciter: 'alafasy', sel: { v: 0, z: 0, a: null, b: null, w: false }, set: { taj: 1 } }); } const A = window.Audio; window.Audio = function (u) { const a = u ? new A(u) : new A(); if (!u) window.__a = a; return a; }; }, safari);
    await p.goto(`http://localhost:${srv.address().port}/`); await p.waitForSelector('.v'); await p.waitForTimeout(500);
    const w = ms => p.waitForTimeout(ms), last = v => D[v].ar.length - 1;
    const tap = async (v, n, row = 'ar') => { const [x, y] = await p.evaluate(async ([v, n, row]) => { const e = document.querySelector(`[data-v="${v}"]`).querySelectorAll(`.${row} .w`)[n]; e.scrollIntoView({ block: 'center' }); await new Promise(r => setTimeout(r, 60)); const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, [v, n, row]); await p.touchscreen.tap(x, y); await w(60); };
    const st = () => p.evaluate(() => ({ h: document.querySelector('#hint').textContent, on: !__a.paused, loop: __a.loop, d: __a.duration, pick: [...document.querySelectorAll('.ar .w.pick')].map(x => x.closest('.v').dataset.v + ':' + x.dataset.w).join(), lit: [...document.querySelectorAll('.ar .w.on')].map(x => x.closest('.v').dataset.v + ':' + x.dataset.w).join() }));
    const has = async (n, h, pick) => { await w(450); const s = await st(); ok(N + n, s.on && s.h.startsWith(h) && s.pick === pick, JSON.stringify(s)); return s; };
    const seg = v => D[v].t.alafasy;
    await p.tap('[data-mode=words]');
    // deux derniers mots du verset 2 et deux premiers du 3, touchés dans le désordre
    await tap(2, 1, safari ? 'ar' : 'ph'); await tap(1, 2);
    let s = await has('à cheval', 'Verset 2, mot 3 à verset 3, mot 2', '1:2,1:3,2:0,2:1');
    const file = await p.evaluate(async v => { const x = await new OfflineAudioContext(1, 1, 44100).decodeAudioData(await (await fetch(`https://everyayah.com/data/Alafasy_128kbps/00100${v}.mp3`)).arrayBuffer()); return x.duration; }, 2);
    const first = file - seg(1).find(x => x[1] > 2)[2] / 1000 + .03; // jusqu'au bout naturel du verset 2
    ok(N + 'boucle native', s.loop); ok(N + 'durée', s.d > first + 1 && s.d < first + 12, s.d + ' ' + first);
    await p.evaluate(x => { __a.currentTime = x; }, .3); await w(150); ok(N + 'mot allumé, verset 2', (await st()).lit === '1:2', (await st()).lit);
    await p.evaluate(x => { __a.currentTime = x; }, first + .4); await w(150); ok(N + 'mot allumé, verset 3', (await st()).lit === '2:0', (await st()).lit);
    // favori et réouverture
    await p.reload(); await p.waitForSelector('.v'); await w(500); s = await st(); ok(N + 'gardé après fermeture', s.h.startsWith('Verset 2, mot 3 à verset 3, mot 2') && s.pick === '1:2,1:3,2:0,2:1', JSON.stringify(s));
    // précédent : 4 mots avant, sans dépasser le début du verset ; suivant
    await p.tap('#prev'); await has('précédent depuis un groupe à cheval', 'Verset 2, mots 1 à 2', '1:0,1:1');
    await p.tap('#prev'); await has('encore précédent : fin du verset 1', 'Verset 1, mots 1 à 4', '0:0,0:1,0:2,0:3');
    // trois premiers mots, puis précédent : trois derniers mots du verset d'avant (demande de l'utilisateur)
    await tap(4, 0); await tap(4, 2); await has('trois premiers mots', 'Verset 5, mots 1 à 3', '4:0,4:1,4:2');
    await p.tap('#prev'); const z = last(3), want = [z - 2, z - 1, z].filter(x => x >= 0).map(x => '3:' + x).join();
    await has('précédent : trois derniers du verset 4', 'Verset 4, mots', want); ok(N + 'toujours en mode Mots', await p.getAttribute('[data-mode=words]', 'aria-pressed') === 'true');
    await p.tap('#next'); await has('suivant : retour', 'Verset 5, mots 1 à 3', '4:0,4:1,4:2');
    await p.tap('#next'); await has('suivant : reste du verset', 'Verset 5, mot 4', '4:3');
    await p.tap('#next'); await has('suivant : verset 6, trois mots', 'Verset 6, mots 1 à 3', '5:0,5:1,5:2');
    // bouts de la sourate
    await tap(0, 0); await tap(0, 0); await p.tap('#prev'); await has('avant le premier mot : dernier de la sourate', `Verset 7, mot ${last(6) + 1}`, `6:${last(6)}`);
    await p.tap('#next'); await has('après le dernier : premier', 'Verset 1, mot 1', '0:0');
    // un verset entier au milieu
    await tap(1, 3); await tap(3, 0); await has('trois versets', 'Verset 2, mot 4 à verset 4, mot 1', `1:3,${[0, 1].map(x => '2:' + x).join()},3:0`);
    await p.tap('[data-mode=verse]'); s = await (await w(450), st()); ok(N + 'retour au mode Verset', s.h.startsWith('Verset 2') && !/mot/.test(s.h), s.h);
  }));
  await b.close(); srv.close(); console.log(bad ? bad + ' échec(s)' : 'GROUPES DE MOTS OK'); process.exit(bad ? 1 : 0);
})();
