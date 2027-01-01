// Usage : node scripts/e2e_offline.js DOSSIER (mêmes fichiers audio que e2e.js) ; reprise, favoris, hors ligne, mise à jour.
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),P=require('path');const R=P.join(__dirname,'../site'),T=process.argv[2];
const ty={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.woff2':'font/woff2','.png':'image/png','.webmanifest':'application/manifest+json'};
const swap={};let down=false; // swap : fichiers remplacés, pour simuler une mise en ligne ; down : serveur coupé
const srv=http.createServer((q,r)=>{if(down)return q.socket.destroy();const n=q.url==='/'?'index.html':q.url.slice(1).split('?')[0],f=P.join(R,n);if(swap[n]||fs.existsSync(f)){r.writeHead(200,{'content-type':ty[P.extname(f)]||''});r.end(swap[n]??fs.readFileSync(f))}else{r.writeHead(404);r.end()}}).listen(8124);
let bad=0;const ok=(n,c,x='')=>{if(!c)bad++;console.log(c?'ok ':'ECHEC',n,x)},w=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{const b=await chromium.launch({args:['--autoplay-policy=user-gesture-required']});
const c=await b.newContext({locale:'fr-FR',viewport:{width:390,height:844},hasTouch:true,isMobile:true});c.setDefaultTimeout(5000);
let audioDown=false,hits=0,lag=60;
await c.route('https://everyayah.com/**',async r=>{hits++;if(audioDown)return r.abort();await w(lag);const u=r.request().url().split('/'),f=T+'/mp3/'+u.at(-2)+'/'+u.at(-1);if(!fs.existsSync(f))return r.abort();r.fulfill({path:f,headers:{'access-control-allow-origin':'*'},contentType:'audio/mpeg'})});
await c.addInitScript(()=>{localStorage.seen=1;const A=window.Audio;window.Audio=function(){return window.__a=new A()}});
const word=async(p,q,n)=>{const[x,y]=await p.evaluate(async([q,n])=>{const e=document.querySelectorAll(q)[n];e.scrollIntoView({block:'center'});await new Promise(requestAnimationFrame);const r=e.getBoundingClientRect();return[r.x+r.width/2,r.y+r.height/2]},[q,n]);await p.touchscreen.tap(x,y)};
let p;const open=async()=>{p=await c.newPage();p.on('pageerror',e=>ok('erreur page',false,e.message));await p.goto('http://localhost:8124/');await p.waitForSelector('.v')};
const st=()=>p.evaluate(()=>({p:__a.paused,d:__a.duration,l:__a.loop,h:document.getElementById('hint').textContent,where:document.getElementById('where').textContent,rep:document.getElementById('repeat').textContent,mode:document.querySelector('[data-mode][aria-pressed=true]').dataset.mode,ph:!document.body.classList.contains('no-ph')}));
const tab=async t=>{await p.tap('#passage');await p.tap(`[data-tab=${t}]`);await w(250)},shut=()=>p.tap('dialog[open] [data-close]');
const opt=async(k,v)=>{await p.tap(k==='ph'?'[data-open=d-view]':'#repeat');await p.tap(`[data-set=${k}][data-value="${v}"]`);await shut()};
let s;
// Reprise
await open();await w(800);await p.tap('#passage');await p.tap('[data-reciter=husary]');await shut();await opt('rep',5);await opt('ph',0);await p.tap('[data-mode=range]');await p.tap('[data-v="1"] .n');await p.tap('[data-v="3"] .n');await w(900);s=await st();ok('plage en cours',!s.p&&s.h.startsWith('Versets 2 à 4'),s.h);
await p.close();await open();await w(500);s=await st();ok('reouverture : passage, recitateur, reglages, sans lancer le son',s.p&&s.h==='Versets 2 à 4'&&/Husary/.test(s.where)&&s.rep==='5×'&&s.mode==='range'&&!s.ph,JSON.stringify(s));
await p.tap('#toggle');await w(900);s=await st();ok('un toucher relance',!s.p&&/^Versets 2 à 4 · 1 sur 5/.test(s.h),s.h);
await opt('ph',1);
// Favoris
await tab('fav');ok('aucun favori',await p.isVisible('#none'));await p.tap('#act');await w(100);ok('favori garde, bouton inactif',await p.evaluate(()=>document.querySelectorAll('.entry').length===1&&document.getElementById('act').disabled));await shut();
await p.tap('[data-mode=words]');await word(p,'[data-v="4"] .ar .w',1);await word(p,'[data-v="4"] .ar .w',2);await w(600);await tab('fav');await p.tap('#act');await w(100);await p.screenshot({path:T+'/favoris.png'});await shut();
await p.close();await open();await w(400);s=await st();ok('mots retrouves',s.h==='Verset 5, mots 2 à 3'&&s.mode==='words',s.h);
await tab('fav');await p.tap('.entry .item >> nth=1');await w(1200);s=await st();ok('favori : ouvre et lance',!s.p&&s.h.startsWith('Versets 2 à 4')&&s.mode==='range',JSON.stringify(s));
await tab('fav');await p.tap('.erase >> nth=0');ok('effacer demande un 2e toucher',await p.evaluate(()=>document.querySelectorAll('.entry').length)===2);await p.tap('.erase >> nth=0');ok('favori efface',await p.evaluate(()=>document.querySelectorAll('.entry').length)===1);
// Hors ligne
await p.tap('[data-tab=off]');await w(250);const label=()=>p.textContent('#act');ok('taille annoncee',/^Télécharger Al-Faatiha par Al-Husary, environ \d+ Mo$/.test(await label()),await label());
lag=500;await p.tap('#act');await w(600);const prog=await label();ok('progression',/^Arrêter \(Al-Faatiha, \d+ %\)$/.test(prog),prog);await p.tap('#act');await w(400);ok('arret : reprise proposee',/^Reprendre/.test(await label()),await label());
lag=60;await p.tap('#act');await w(1200);ok('telechargee',/déjà téléchargée/.test(await label())&&/complète/.test(await p.textContent('.entry')),await p.textContent('#act-note'));await p.screenshot({path:T+'/horsligne.png'});await shut();
await p.evaluate(()=>navigator.serviceWorker.ready);await p.tap('[data-open=d-view]');await p.selectOption('#lang','tr');await w(600);await shut();await p.close();down=true;audioDown=true;const h0=hits;
await open();await w(400);s=await st();ok('sans reseau : l app s ouvre',s.h==='Versets 2 à 4',JSON.stringify(s));await p.tap('#toggle');await w(900);s=await st();ok('sans reseau : le son joue',!s.p&&s.d>10&&hits===h0,JSON.stringify(s));
const fr=()=>p.evaluate(()=>[document.querySelector('.fr').lang,document.querySelector('.fr').textContent,document.querySelector('#lang-note').hidden]);const tr=JSON.parse(fs.readFileSync(R+'/data/tr/tr/1.json'));let g=await fr();ok('sans reseau : traduction choisie apres le telechargement',g[0]==='tr'&&g[1]===tr.t[0]&&g[2],g.join());
await p.tap('[data-open=d-view]');await p.selectOption('#lang','ja');await w(400);g=await fr();ok('sans reseau, langue absente : francais et message',g[0]==='fr'&&!g[2],g.join());await p.selectOption('#lang','fr');await w(200);g=await fr();ok('retour au francais',g[0]==='fr'&&g[2],g.join());await shut();
await p.tap('#next');await w(700);s=await st();ok('sans reseau : suivant',!s.p&&s.h.startsWith('Versets 5 à 7'),s.h);
await p.tap('#passage');await p.fill('#search','50');await p.tap('[data-sura="50"]');await w(500);s=await st();ok('sourate absente : message clair, la precedente reste',/sans réseau/.test(s.h)&&await p.evaluate(()=>document.querySelectorAll('.v').length)===7,s.h);
await tab('off');await p.tap('[data-reciter=basit]');await w(300);await p.tap('#act');await w(500);ok('telechargement sans reseau : message',/interrompu/.test(await p.textContent('#act-note')),await p.textContent('#act-note'));
await p.tap('.erase');await p.tap('.erase');await w(400);ok('sourate effacee',await p.isVisible('#none'));await shut();
// Ouverture sur une sourate jamais vue, sans réseau
await p.evaluate(()=>{const s=JSON.parse(localStorage.state);s.n=50;localStorage.state=JSON.stringify(s)});await p.close();p=await c.newPage();p.on('pageerror',e=>ok('erreur page',false,e.message));await p.goto('http://localhost:8124/');await w(500);
for(const q of['#toggle','#next','#drive'])await p.tap(q);await w(300);ok('rien a afficher : message, pas de plantage',/sans réseau/.test(await p.textContent('#hint')));await p.tap('#car-quit');down=false;audioDown=false;await p.tap('#toggle');await w(400);ok('reseau revenu : la sourate s ouvre',await p.evaluate(()=>document.querySelectorAll('.v').length)===45);
await p.evaluate(()=>localStorage.clear());await p.close();
// Mise à jour
const css=fs.readFileSync(R+'/style.css','utf8')+'\n#title{outline:1px solid red}',sw=fs.readFileSync(R+'/sw.js','utf8');
const files=/SHELL = \[(.*?)\]/s.exec(sw)[1].match(/'([^']+)'/g).map(x=>x.slice(1,-1)),hash=require('crypto').createHash('sha256');
for(const f of files)hash.update(f==='style.css'?css:fs.readFileSync(P.join(R,f)));const V=hash.digest('hex');
const red=()=>p.evaluate(()=>getComputedStyle(document.getElementById('title')).outlineStyle==='solid');
swap['sw.js']=sw.replace(/const V = '[^']*'/,`const V = '${V}'`);await open();await w(1200);ok('mise en ligne incomplete : ancienne version gardee',!await red());await p.close();
swap['style.css']=css;await open();await w(1500);ok('nouvelle version prise des l ouverture',await red());
ok('une seule version gardee',await p.evaluate(async()=>(await caches.keys()).filter(k=>k.startsWith('shell-')).length)===1);
await b.close();console.log(bad?bad+' echecs':'TOUT OK');process.exit(bad)})().catch(e=>{console.log('ECHEC',e.message);process.exit(1)});
