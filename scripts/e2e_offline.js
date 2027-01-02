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
const names=()=>p.evaluate(()=>[...document.querySelectorAll('.entry .item')].map(e=>e.innerText.replace(/\s+/g,' ')).join(' / ')),count=()=>p.evaluate(()=>document.querySelectorAll('.entry').length),star=q=>p.getAttribute(q,'aria-pressed');
await p.tap('[data-v="5"] .star');ok('etoile d un verset : ajoute sans changer la lecture',await star('[data-v="5"] .star')==='true'&&(await st()).h.startsWith('Versets 2 à 4'));
await p.tap('#passage');await p.fill('#search','');await p.tap('.entry:has([data-sura="112"]) .star');ok('etoile d une sourate',await star('.entry:has([data-sura="112"]) .star')==='true');await p.screenshot({path:T+'/etoiles.png'});await p.fill('#search','2:255');await p.tap('#list .star');
await p.tap('[data-tab=fav]');await w(100);const all=await names();ok('favoris : sourate entiere, verset precis, recitateur',await count()===5&&/Sourate entière · Al-Husary/.test(all)&&/Verset 255/.test(all)&&/Verset 6/.test(all),all);
for(let i=0;i<3;i++)await p.tap('.erase >> nth=0');ok('3 favoris effaces',await count()===2);for(let i=0;i<3;i++)await p.tap('#undo');ok('3 annulations : tout revient, dans l ordre',await names()===all&&!await p.isVisible('#undo'),await names());
await p.tap('#clear');ok('tout supprimer demande confirmation',await count()===5);await p.tap('#clear');ok('tout supprime',await p.isVisible('#none')&&await p.evaluate(()=>localStorage.fav)==='[]');await p.tap('#undo');ok('tout supprimer : annulable',await names()===all);await p.screenshot({path:T+'/favoris.png'});
await p.tap('[data-tab=all]');await p.tap('[data-reciter=basit]');await p.tap('[data-tab=fav]');await p.tap('.entry:has-text("Versets 2 à 4") .item');await w(1000);s=await st();ok('favori : retrouve son recitateur',/Husary/.test(s.where)&&s.h.startsWith('Versets 2 à 4'),s.where);
await p.tap('[data-v="5"] .star');ok('etoile retiree',await star('[data-v="5"] .star')==='false');await tab('fav');ok('favori retire',await count()===4);
// Hors ligne
await p.tap('[data-tab=off]');await w(250);const label=()=>p.textContent('#act');ok('taille annoncee',/^Télécharger Al-Faatiha par Al-Husary, environ \d+ Mo$/.test(await label()),await label());
lag=500;await p.tap('#act');await w(600);const prog=await label();ok('progression',/^Arrêter \(Al-Faatiha, \d+ %\)$/.test(prog),prog);await p.tap('#act');await w(400);ok('arret : reprise proposee',/^Reprendre/.test(await label()),await label());
lag=60;await p.tap('#act');await w(1200);ok('telechargee',/déjà téléchargée/.test(await label())&&/complète/.test(await p.textContent('.entry')),await p.textContent('#act-note'));await p.screenshot({path:T+'/horsligne.png'});await shut();
await p.evaluate(()=>navigator.serviceWorker.ready);{const has=()=>p.evaluate(async()=>!!await(await caches.open('data')).match(location.origin+'/data/tf/fr/1.json'));const a=await has();await p.evaluate(async()=>{await(await caches.open('data')).delete(location.origin+'/data/tf/fr/1.json')});const g=await has();await p.reload();await p.waitForSelector('.v');await w(700);ok('telechargement ancien : le tafsir s ajoute au lancement',a&&!g&&await has())}
await p.tap('[data-open=d-view]');await p.selectOption('#lang','tr');await w(600);await shut();await p.close();down=true;audioDown=true;const h0=hits;
await open();await w(400);s=await st();ok('sans reseau : l app s ouvre',s.h==='Versets 2 à 4',JSON.stringify(s));await p.tap('#toggle');await w(900);s=await st();ok('sans reseau : le son joue',!s.p&&s.d>10&&hits===h0,JSON.stringify(s));
const tf=v=>p.evaluate(async v=>{const d=document.querySelector(`[data-v="${v}"] .tafsir`);d.open=true;await new Promise(r=>setTimeout(r,250));const x=d.querySelector('div');return[x.lang,x.textContent]},v),T3=k=>JSON.parse(fs.readFileSync(R+`/data/tf/${k}/1.json`))[3];
let q=await tf(3);ok('sans reseau : tafsir de la sourate telechargee',q[0]==='tr'&&q[1]===T3('tr'),q.join().slice(0,80));
await p.tap('[data-open=d-view]');await p.selectOption('#tafsir','ja');await shut();q=await tf(3);ok('sans reseau, tafsir absent : message clair',q[0]===''&&/sans réseau/.test(q[1]),q.join());
await p.tap('[data-open=d-view]');await p.selectOption('#tafsir','');await shut();ok('tafsir masque',await p.evaluate(()=>!document.querySelector('.tafsir')&&!document.querySelector('#tf-by').textContent));
await p.tap('[data-open=d-view]');await p.selectOption('#tafsir','fr');await shut();const st0=await st();await p.locator('[data-v="3"] .tafsir summary').tap();await w(200);ok('ouvrir le tafsir ne change pas la lecture',(await st()).h===st0.h&&(await st()).p===st0.p);
const fr=()=>p.evaluate(()=>[document.querySelector('.fr').lang,document.querySelector('.fr').textContent,document.querySelector('#lang-note').hidden]);const tr=JSON.parse(fs.readFileSync(R+'/data/tr/tr/1.json'));let g=await fr();ok('sans reseau : traduction choisie apres le telechargement',g[0]==='tr'&&g[1]===tr.t[0]&&g[2],g.join());
await p.tap('[data-open=d-view]');await p.selectOption('#lang','ja');await w(400);g=await fr();ok('sans reseau, langue absente : francais et message',g[0]==='fr'&&!g[2],g.join());await p.selectOption('#lang','fr');await w(200);g=await fr();ok('retour au francais',g[0]==='fr'&&g[2],g.join());await shut();
await p.tap('#next');await w(700);s=await st();ok('sans reseau : suivant',!s.p&&s.h.startsWith('Versets 5 à 7'),s.h);
await p.tap('#passage');await p.fill('#search','50');await p.tap('[data-sura="50"]');await w(500);s=await st();ok('sourate absente : message clair, la precedente reste',/sans réseau/.test(s.h)&&await p.evaluate(()=>document.querySelectorAll('.v').length)===7,s.h);
await tab('off');await p.tap('[data-reciter=basit]');await w(300);await p.tap('#act');await w(500);ok('telechargement sans reseau : message',/interrompu/.test(await p.textContent('#act-note')),await p.textContent('#act-note'));
await p.tap('.erase');await w(300);ok('sourate effacee',await p.isVisible('#none'));await p.tap('#undo');await w(300);ok('telechargement recupere, sans reseau',/complète/.test(await p.textContent('.entry')));
await p.tap('.erase');await w(200);await shut();await w(300);await tab('off');ok('effacee pour de bon a la fermeture',await p.isVisible('#none')&&!await p.isVisible('#undo'));await shut();
// Ouverture sur une sourate jamais vue, sans réseau
await p.evaluate(()=>{const s=JSON.parse(localStorage.state);s.n=50;localStorage.state=JSON.stringify(s)});await p.close();p=await c.newPage();p.on('pageerror',e=>ok('erreur page',false,e.message));await p.goto('http://localhost:8124/');await w(500);
for(const q of['#toggle','#next','#drive'])await p.tap(q);await w(300);ok('rien a afficher : message, pas de plantage',/sans réseau/.test(await p.textContent('#hint')));await p.tap('#car-quit');down=false;audioDown=false;await p.tap('#toggle');await w(400);ok('reseau revenu : la sourate s ouvre',await p.evaluate(()=>document.querySelectorAll('.v').length)===45);
await p.evaluate(()=>localStorage.clear());await p.close();
// La façon de répéter reste quand on change de verset, de récitateur ou de sourate
await c.addInitScript(()=>{localStorage.seen=1});await open();await w(300);const jump=async v=>{await p.tap('#passage');await p.selectOption('#jump',String(v));await w(700);return(await st()).h},sura=async n=>{await p.tap('#passage');await p.fill('#search',String(n));await p.tap(`[data-sura="${n}"]`);await w(900);return(await st()).h};
await p.tap('[data-mode=words]');await word(p,'[data-v="1"] .ar .w',0);await word(p,'[data-v="1"] .ar .w',2);await w(500);let h=await jump(5);ok('3 mots gardes : autre verset',/^Verset 6, mots 1 à 3/.test(h),h);
await p.tap('#passage');await p.tap('[data-reciter=husary]');await shut();await w(600);h=(await st()).h;ok('3 mots gardes : autre recitateur',/^Verset 6, mots 1 à 3/.test(h),h);h=await sura(112);ok('3 mots gardes : autre sourate',/^Verset 1, mots 1 à 3/.test(h),h);
await p.tap('[data-mode=range]');await p.tap('[data-v="0"] .n');await p.tap('[data-v="1"] .n');await w(500);h=await sura(1);ok('2 versets gardes : autre sourate',/^Versets 1 à 2/.test(h),h);h=await jump(4);ok('2 versets gardes : autre verset',/^Versets 5 à 6/.test(h),h);h=await jump(6);ok('fin de sourate : pas de debordement',/^Verset 7/.test(h),h);
await p.tap('[data-mode=verse]');await w(200);await p.tap('#passage');await p.tap('[data-tab=juz]');await p.tap('.juz >> nth=1');await w(100);const J=await p.evaluate(()=>document.querySelector('.juz[open] button').innerText.replace(/\s+/g,' '));ok('juz 2 : sourate 2, versets 142 a 252',/Al-Baqara Versets 142 à 252/.test(J),J);await p.screenshot({path:T+'/juz.png'});await p.tap('.juz[open] button');await w(900);h=(await st()).h;ok('juz 2 : ouvre au verset 142, repere dans la sourate',/^Verset 142/.test(h)&&await p.textContent('[data-v="141"] .new-juz')==='Juz 2',h);await p.screenshot({path:T+'/juz2.png'});
for(const[q,a]of[['juz 30',37],['Juz 1',2],['30 juz',37],['juz 31',0],['djouz 2',1],['جزء ٣٠',37]]){await p.tap('#passage');await p.fill('#search',q);const k=await p.evaluate(()=>document.querySelectorAll('#list .item').length);ok('recherche « '+q+' »',k===a,k);await shut()}
h=await sura(1);h=await jump(2);ok('retour a un seul verset',/^Verset 3/.test(h),h);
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
