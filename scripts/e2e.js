// Usage : node scripts/e2e.js DOSSIER (contient mp3/DOSSIER_EVERYAYAH/SSSVVV.mp3 téléchargés d'EveryAyah ; reçoit les captures)
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),P=require('path');const R=P.join(__dirname,'../site'),T=process.argv[2];
const ty={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.woff2':'font/woff2','.png':'image/png','.webmanifest':'application/manifest+json'};
http.createServer((q,r)=>{const f=P.join(R,q.url==='/'?'index.html':q.url);fs.existsSync(f)?(r.writeHead(200,{'content-type':ty[P.extname(f)]||''}),r.end(fs.readFileSync(f))):(r.writeHead(404),r.end())}).listen(8123);
let bad=0;const ok=(n,c,x='')=>{if(!c)bad++;console.log(c?'ok ':'ECHEC',n,x)};
(async()=>{const b=await chromium.launch({args:['--autoplay-policy=user-gesture-required']});
async function page(scheme){const c=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:1,hasTouch:true,isMobile:true,colorScheme:scheme});const p=await c.newPage();
p.on('pageerror',e=>ok('erreur page',false,e.message));p.on('console',m=>m.type()==='error'&&ok('console',false,m.text()));
await p.route('https://everyayah.com/**',async r=>{await new Promise(z=>setTimeout(z,p.slow||0));r.fulfill({path:T+'/mp3/'+r.request().url().split('/').at(-2)+'/'+P.basename(r.request().url()),headers:{'access-control-allow-origin':'*'},contentType:'audio/mpeg'})});
await p.addInitScript(()=>{const A=window.Audio;window.Audio=function(u){const a=u?new A(u):new A();if(u){window.__s=a;return a}window.__a=a;window.__seek=0;a.addEventListener('seeked',()=>window.__seek++);return a};window.__h={};const C=window.AudioContext;window.AudioContext=function(){return window.__c=new C()};const s=navigator.mediaSession.setActionHandler.bind(navigator.mediaSession);navigator.mediaSession.setActionHandler=(k,f)=>{window.__h[k]=f;s(k,f)}});return p}
const st=p=>p.evaluate(()=>({t:__a.currentTime,d:__a.duration,p:__a.paused,l:__a.loop,s:__seek,h:document.getElementById('hint').textContent,on:[...document.querySelectorAll('.ar .on')].map(x=>x.parentNode.parentNode.dataset.v+':'+x.dataset.w)}));
const w=ms=>new Promise(r=>setTimeout(r,ms));
await Promise.all([(async()=>{const p=await page('light');await p.goto('http://localhost:8123/');await w(1500);
await p.tap('[data-v="3"] .n');await w(1200);let s=await st(p);ok('verset 4 lu',!s.p&&s.l&&s.on[0]?.startsWith('3:'),JSON.stringify(s));
const d=s.d;await w(1000*d*3);s=await st(p);ok('boucle x3 native',!s.p&&s.s>=3&&s.d===d,`seeks ${s.s} duree ${d}`);
await p.screenshot({path:T+'/light.png'});
await p.tap('[data-mode=words]');await p.tap('[data-v="4"] .ar .w >> nth=1');await w(100);await p.screenshot({path:T+'/pick.png'});await p.tap('[data-v="4"] .ph .w >> nth=2');await w(500);s=await st(p);
ok('mots 2-3 du v5',!s.p&&Math.abs(s.d-(2.870-.980+.08+1))<.01&&/mots 2 à 3/.test(s.h),JSON.stringify(s));
await p.tap('[data-rep="3"]');await w(700);s=await st(p);ok('mots 3x puis suivant',!s.p&&s.d>100&&/mots 2 à 3/.test(s.h),JSON.stringify(s));
const at=async(n,k)=>{await p.evaluate(x=>{__a.currentTime=x},n);await w(400);s=await st(p);return s.on[0]===k&&!s.p};
ok('groupe suivant : mot 4 seul (fin du verset)',await at(3*2.97+.3,'4:3'),s.h+JSON.stringify(s.on));
await p.tap('[data-rep="0"]');await w(400);s=await st(p);ok('en boucle : reste sur le mot en cours',s.h==='Verset 5, mot 4'&&s.d<6,JSON.stringify(s));
await p.tap('[data-v="3"] .ar .w >> nth=1');await p.tap('[data-v="3"] .ar .w >> nth=1');await w(300);await p.tap('[data-rep="3"]');await w(500);s=await st(p);
ok('mot 2 du v4 en 3x',s.on[0]==='3:1',JSON.stringify(s));const u=1.4-.85+.08+1;
ok('3e fois : meme mot',await at(2*u+.2,'3:1'),s.h);ok('puis mot 3',await at(3*u+.2,'3:2'),s.h);
ok('puis mot 1 du verset 5',await at(3*u+3*(4.601-1.41+.03+1)+.3,'4:0'),s.h+JSON.stringify(s.on));
await p.evaluate(()=>__h.nexttrack());await w(500);s=await st(p);ok('suivant : verset 6 mot 1',s.on[0]==='5:0'&&s.h==='Verset 6, mot 1',s.h);
await p.evaluate(()=>{__a.currentTime=__a.duration-1.5});await w(300);s=await st(p);ok('fin de piste : dernier mot du v5',s.h.startsWith('Verset 5, mot 4'),s.h);
await p.tap('[data-rep="0"]');await w(300);
await p.tap('[data-v="4"] .ar .w >> nth=3');await p.tap('[data-v="4"] .ar .w >> nth=3');await w(400);await p.tap('[data-mode=verse]');await w(500);s=await st(p);ok('Mots vers Verset : lit le verset du mot',!s.p&&s.d>7&&s.h==='Verset 5',JSON.stringify(s));
await p.tap('[data-mode=words]');await p.tap('[data-v="1"] .ar .w >> nth=0');await p.tap('[data-mode=verse]');await w(500);s=await st(p);ok('idem avec un seul mot touche',!s.p&&s.h==='Verset 2',s.h);
ok('titre et commandes',await p.evaluate(()=>navigator.mediaSession.metadata.title==='Al-Faatiha, verset 2'&&!!__h.nexttrack&&!!__h.previoustrack&&!__h.seekforward&&!__h.seekbackward));
await p.tap('[data-v="4"] .n');await w(300);await p.evaluate(()=>__h.nexttrack());await w(500);s=await st(p);ok('suivant (volant)',!s.p&&s.h.startsWith('Verset 6'),s.h);
await p.evaluate(()=>__h.pause());await w(200);ok('pause',(await st(p)).p);await p.evaluate(()=>__h.play());await w(300);ok('reprise',!(await st(p)).p);
const hide=h=>p.evaluate(h=>{Object.defineProperty(document,'hidden',{value:h,configurable:true});document.dispatchEvent(new Event('visibilitychange'))},h);const title=()=>p.evaluate(()=>navigator.mediaSession.metadata.title);
for(const c of[1,2]){await hide(true);await w(700);const a=await st(p);await p.evaluate(()=>__h.pause());await w(1400);s=await st(p);
ok('verrouille : pause, page eveillee, etat vrai',s.p&&s.d===a.d&&await p.evaluate(()=>__c.state==='running'&&navigator.mediaSession.playbackState==='paused'));
await p.evaluate(()=>__h.play());await w(300);s=await st(p);ok('verrouille : reprise au meme endroit',!s.p&&s.d===a.d&&Math.abs(s.t-a.t-.3)<.25&&await p.evaluate(()=>navigator.mediaSession.playbackState==='playing'),`${a.t} ${s.t}`);await hide(false)}
await hide(true);await w(100);const z=await st(p);await p.evaluate(()=>{__h.pause();__h.pause()});await w(300);ok('double ordre pause : reste en pause',(await st(p)).p);await hide(false);await w(400);s=await st(p);ok('deverrouille : vraie pause, meme endroit',s.p&&s.d===z.d&&Math.abs(s.t-z.t)<.2,`${z.t} ${s.t}`);
await p.tap('#toggle');await w(300);ok('puis lecture',!(await st(p)).p);
await p.tap('[data-rep="3"]');await w(700);s=await st(p);ok('3x assemble',!s.p&&s.d>150,`${s.d}`);
await p.evaluate(()=>{__a.currentTime=3*(5.12+1)+3});await w(500);s=await st(p);ok('passe au verset suivant',s.on[0]?.startsWith('6:'),JSON.stringify(s.on));
await p.tap('#next');await w(500);s=await st(p);ok('suivant en 3x',s.h==='Verset 1',s.h);
const o=await p.evaluate(()=>[document.documentElement.scrollWidth,innerWidth,[...document.querySelectorAll('button,summary')].filter(x=>{const r=x.getBoundingClientRect();return r.height<48||r.width<48}).length]);ok('mise en page',o[0]<=o[1]&&!o[2],o)})(),
(async()=>{const p=await page('dark');p.slow=1500;await p.goto('http://localhost:8123/');await p.tap('[data-v="0"] .fr');await w(300);let s=await st(p);ok('attente chargement',/Chargement/.test(s.h)&&!s.p);await w(3000);s=await st(p);ok('demarre apres chargement',!s.p&&s.d>6,JSON.stringify(s));await p.screenshot({path:T+'/dark.png'})})(),
(async()=>{const p=await page('light');await p.goto('http://localhost:8123/');await p.waitForSelector('.v');
await p.tap('[data-v="5"] .n');await w(900);await p.selectOption('#reciter','husary');await w(1200);let s=await st(p);
ok('changer de recitateur garde le passage',!s.p&&s.h==='Verset 6'&&Math.abs(s.d-5.71)>.3,JSON.stringify(s));
ok('nom du recitateur',await p.evaluate(()=>navigator.mediaSession.metadata.artist.includes('Husary')));
await p.selectOption('#reciter','basit');await p.selectOption('#sura','2');await w(1500);
ok('Al-Baqara 286 versets et basmala',await p.evaluate(()=>document.querySelectorAll('.v').length===286&&!document.getElementById('basmala').hidden));
await p.tap('[data-rep="3"]');await p.tap('[data-v="1"] .n');await w(2500);s=await st(p);ok('longue sourate : piste limitee, sans boucle',!s.p&&!s.l&&s.d>60&&s.d<260,JSON.stringify(s));
await p.evaluate(()=>{__a.currentTime=__a.duration-.4});await w(2500);s=await st(p);const n=+s.h.replace(/\D/g,'');ok('enchaine sur la piste suivante',!s.p&&n>3&&s.t<4,JSON.stringify(s))})()]);
await b.close();console.log(bad?bad+' echecs':'TOUT OK');process.exit(bad)})()
