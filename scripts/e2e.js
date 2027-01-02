// Usage : node scripts/e2e.js DOSSIER (contient mp3/DOSSIER_EVERYAYAH/SSSVVV.mp3 téléchargés d'EveryAyah ; reçoit les captures)
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),P=require('path');const R=P.join(__dirname,'../site'),T=process.argv[2];
const ty={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.woff2':'font/woff2','.png':'image/png','.webmanifest':'application/manifest+json'};
http.createServer((q,r)=>{const f=P.join(R,q.url==='/'?'index.html':q.url);fs.existsSync(f)?(r.writeHead(200,{'content-type':ty[P.extname(f)]||''}),r.end(fs.readFileSync(f))):(r.writeHead(404),r.end())}).listen(8123);
let bad=0;const ok=(n,c,x='')=>{if(!c)bad++;console.log(c?'ok ':'ECHEC',n,x)};
(async()=>{const b=await chromium.launch({args:['--autoplay-policy=user-gesture-required']});
async function page(scheme){const c=await b.newContext({locale:'fr-FR',serviceWorkers:'block',viewport:{width:390,height:844},deviceScaleFactor:1,hasTouch:true,isMobile:true,colorScheme:scheme});const p=await c.newPage();p.setDefaultTimeout(4000);
p.on('pageerror',e=>ok('erreur page',false,e.message));p.on('console',m=>m.type()==='error'&&ok('console',false,m.text()));
await p.route('https://everyayah.com/**',async r=>{await new Promise(z=>setTimeout(z,p.slow||0));const f=T+'/mp3/'+r.request().url().split('/').at(-2)+'/'+P.basename(r.request().url());if(!fs.existsSync(f))return r.fulfill({status:200,headers:{'access-control-allow-origin':'*'},body:''});r.fulfill({path:f,headers:{'access-control-allow-origin':'*'},contentType:'audio/mpeg'})});
await p.addInitScript(()=>{localStorage.seen=1;Object.defineProperty(navigator,'audioSession',{value:{type:'auto'}});const A=window.Audio;window.Audio=function(u){const a=u?new A(u):new A();if(u){window.__s=a;return a}window.__a=a;window.__seek=0;a.addEventListener('seeked',()=>window.__seek++);return a};window.__h={};const C=window.AudioContext;window.AudioContext=function(){return window.__c=new C()};window.__lamp=0;Object.defineProperty(navigator,'wakeLock',{value:{request:async()=>{window.__lamp++;const l=new EventTarget();l.release=async()=>{window.__lamp--};return l}}});const s=navigator.mediaSession.setActionHandler.bind(navigator.mediaSession);navigator.mediaSession.setActionHandler=(k,f)=>{window.__h[k]=f;s(k,f)}});return p}
const st=p=>p.evaluate(()=>({t:__a.currentTime,d:__a.duration,p:__a.paused,l:__a.loop,s:__seek,h:document.getElementById('hint').textContent,on:[...document.querySelectorAll('.ar .on')].map(x=>x.parentNode.parentNode.dataset.v+':'+x.dataset.w)}));
const opt=async(p,k,v)=>{await p.tap(k==='ph'||k==='fr'?'[data-open=d-view]':'#repeat');await p.tap(`[data-set=${k}][data-value="${v}"]`);await p.tap('dialog[open] [data-close]')};
const word=async(p,q,n)=>{const[x,y]=await p.evaluate(async([q,n])=>{const e=document.querySelectorAll(q)[n];e.scrollIntoView({block:'center'});await new Promise(requestAnimationFrame);const r=e.getBoundingClientRect();return[r.x+r.width/2,r.y+r.height/2]},[q,n]);await p.touchscreen.tap(x,y)};
const choose=async(p,k,v)=>{await p.tap('#passage');if(k==='#sura'){await p.fill('#search',v+':');await p.tap(`[data-sura="${v}"]`)}else{await p.tap(`[data-reciter=${v}]`);await p.tap('dialog[open] [data-close]')}};
const w=ms=>new Promise(r=>setTimeout(r,ms));
await Promise.all([(async()=>{const p=await page('light');await p.goto('http://localhost:8123/');await w(1500);
await p.tap('[data-v="3"] .n');await w(1200);let s=await st(p);ok('verset 4 lu',!s.p&&s.l&&s.on[0]?.startsWith('3:'),JSON.stringify(s));
const d=s.d;await w(1000*d*3);s=await st(p);ok('boucle x3 native',!s.p&&s.s>=3&&s.d===d,`seeks ${s.s} duree ${d}`);
await p.screenshot({path:T+'/light.png'});
await p.tap('[data-mode=words]');await word(p,'[data-v="4"] .ar .w',1);await w(100);await p.screenshot({path:T+'/pick.png'});await word(p,'[data-v="4"] .ph .w',2);await w(500);s=await st(p);
ok('mots 2-3 du v5',!s.p&&Math.abs(s.d-(2.870-.980+.08+1))<.01&&/mots 2 à 3/.test(s.h),JSON.stringify(s));
await opt(p,'rep',3);await w(700);s=await st(p);ok('mots 3x puis suivant',!s.p&&s.d>100&&/mots 2 à 3/.test(s.h),JSON.stringify(s));
const at=async(n,k)=>{await p.evaluate(x=>{__a.currentTime=x},n);await w(400);s=await st(p);return s.on[0]===k&&!s.p};
ok('groupe suivant : mot 4 seul (fin du verset)',await at(3*2.97+.3,'4:3'),s.h+JSON.stringify(s.on));
await opt(p,'rep',0);await w(400);s=await st(p);ok('en boucle : reste sur le mot en cours',s.h==='Verset 5, mot 4'&&s.d<6,JSON.stringify(s));
await word(p,'[data-v="3"] .ar .w',1);await word(p,'[data-v="3"] .ar .w',1);await w(300);await opt(p,'rep',3);await w(500);s=await st(p);
ok('mot 2 du v4 en 3x',s.on[0]==='3:1',JSON.stringify(s));const u=1.4-.85+.08+1;
ok('3e fois : meme mot',await at(2*u+.2,'3:1'),s.h);ok('puis mot 3',await at(3*u+.2,'3:2'),s.h);
ok('puis mot 1 du verset 5',await at(3*u+3*(4.601-1.41+.03+1)+.3,'4:0'),s.h+JSON.stringify(s.on));
await p.evaluate(()=>__h.nexttrack());await w(500);s=await st(p);ok('suivant : mot suivant',s.on[0]==='4:1'&&s.h.startsWith('Verset 5, mot 2'),s.h);
await p.evaluate(()=>{__a.currentTime=__a.duration-1.5});await w(300);s=await st(p);ok('fin de piste : tour complet, mot 1 du v5',s.h.startsWith('Verset 5, mot 1'),s.h);
await opt(p,'rep',0);await w(300);
await word(p,'[data-v="4"] .ar .w',3);await word(p,'[data-v="4"] .ar .w',3);await w(400);await p.tap('[data-mode=verse]');await w(500);s=await st(p);ok('Mots vers Verset : lit le verset du mot',!s.p&&s.d>7&&s.h==='Verset 5',JSON.stringify(s));
await p.tap('[data-mode=words]');await word(p,'[data-v="1"] .ar .w',0);await p.tap('[data-mode=verse]');await w(500);s=await st(p);ok('idem avec un seul mot touche',!s.p&&s.h==='Verset 2',s.h);
ok('titre et commandes',await p.evaluate(()=>navigator.mediaSession.metadata.title==='Al-Faatiha, verset 2'&&!!__h.nexttrack&&!!__h.previoustrack&&!__h.seekforward&&!__h.seekbackward));
await p.tap('[data-v="4"] .n');await w(300);await p.evaluate(()=>__h.nexttrack());await w(500);s=await st(p);ok('suivant (volant)',!s.p&&s.h.startsWith('Verset 6'),s.h);
await p.evaluate(()=>__h.pause());await w(200);ok('pause',(await st(p)).p);await p.evaluate(()=>__h.play());await w(300);ok('reprise',!(await st(p)).p);
const hide=h=>p.evaluate(h=>{Object.defineProperty(document,'hidden',{value:h,configurable:true});document.dispatchEvent(new Event('visibilitychange'))},h);const title=()=>p.evaluate(()=>navigator.mediaSession.metadata.title);
for(const c of[1,2]){await hide(true);await w(700);const a=await st(p);await p.evaluate(()=>__h.pause());await w(1400);s=await st(p);
ok('verrouille : pause, page eveillee, etat vrai',s.p&&s.d===a.d&&await p.evaluate(()=>__c.state==='running'&&navigator.mediaSession.playbackState==='paused'));
await p.evaluate(()=>__h.play());await w(300);s=await st(p);ok('verrouille : reprise au meme endroit',!s.p&&s.d===a.d&&Math.abs(s.t-a.t-.3)<.25&&await p.evaluate(()=>navigator.mediaSession.playbackState==='playing'),`${a.t} ${s.t}`);await hide(false)}
await hide(true);await w(100);const z=await st(p);await p.evaluate(()=>{__h.pause();__h.pause()});await w(300);ok('double ordre pause : reste en pause',(await st(p)).p);await hide(false);await w(400);s=await st(p);ok('deverrouille : vraie pause, meme endroit',s.p&&s.d===z.d&&Math.abs(s.t-z.t)<.2,`${z.t} ${s.t}`);
await p.tap('#toggle');await w(300);ok('puis lecture',!(await st(p)).p);
await opt(p,'rep',3);await w(700);s=await st(p);ok('3x assemble',!s.p&&s.d>150,`${s.d}`);
await p.evaluate(()=>{__a.currentTime=3*(5.12+1)+3});await w(500);s=await st(p);ok('passe au verset suivant',s.on[0]?.startsWith('6:'),JSON.stringify(s.on));
await p.tap('#next');await w(500);s=await st(p);ok('suivant en 3x',s.h.startsWith('Verset 1'),s.h);
const o=await p.evaluate(()=>[document.documentElement.scrollWidth,innerWidth,[...document.querySelectorAll('button,summary')].filter(x=>{const r=x.getBoundingClientRect();return r.width&&(r.height<48||r.width<48)}).length]);ok('mise en page',o[0]<=o[1]&&!o[2],o)})(),
(async()=>{const p=await page('light');p.slow=1500;await p.goto('http://localhost:8123/');await p.tap('[data-v="0"] .fr');await w(300);let s=await st(p);ok('attente chargement',/Chargement/.test(s.h)&&!s.p);await w(3000);s=await st(p);ok('demarre apres chargement',!s.p&&s.d>6,JSON.stringify(s));await p.screenshot({path:T+'/dark.png'})})(),
(async()=>{const p=await page('light');await p.goto('http://localhost:8123/');await p.waitForSelector('.v');
await p.tap('[data-v="5"] .n');await w(900);await choose(p,'#reciter','husary');await w(1200);let s=await st(p);
ok('changer de recitateur garde le passage',!s.p&&s.h==='Verset 6'&&Math.abs(s.d-5.71)>.3,JSON.stringify(s));
ok('nom du recitateur',await p.evaluate(()=>navigator.mediaSession.metadata.artist.includes('Husary')));
await choose(p,'#reciter','basit');await choose(p,'#sura','2');await w(1500);
ok('Al-Baqara 286 versets et basmala',await p.evaluate(()=>document.querySelectorAll('.v').length===286&&!document.getElementById('basmala').hidden));
await opt(p,'rep',3);await p.tap('[data-v="1"] .n');await w(2500);s=await st(p);ok('longue sourate : piste limitee, sans boucle',!s.p&&!s.l&&s.d>60&&s.d<260,JSON.stringify(s));
await p.evaluate(()=>{__a.currentTime=__a.duration-.4});await w(2500);s=await st(p);const n=+s.h.match(/\d+/)[0];ok('enchaine sur la piste suivante',!s.p&&n>3&&s.t<4,JSON.stringify(s))})(),
(async()=>{const p=await page('light');await p.goto('http://localhost:8123/');await p.waitForSelector('.v');let s;const rate=()=>p.evaluate(()=>__a.playbackRate);
await p.tap('[data-mode=range]');await p.tap('[data-v="3"] .n');await w(100);s=await st(p);ok('plage : attend le dernier verset',s.p&&/dernier verset/.test(s.h),s.h);
await p.tap('[data-v="1"] .n');await w(1200);s=await st(p);const loop=s.d;ok('plage 2 a 4 en boucle',!s.p&&s.l&&s.h==='Versets 2 à 4'&&s.on[0]?.startsWith('1:'),JSON.stringify(s));
await opt(p,'pause',4);await w(500);s=await st(p);ok('pause 4 s : une seule fois par tour',Math.abs(s.d-loop-3)<.01,`${loop} ${s.d}`);
await opt(p,'speed','1.25');await w(500);s=await st(p);ok('vitesse 1,25 et pause en vraies secondes',await rate()===1.25&&!s.p&&Math.abs(s.d-loop-4)<.01,s.d);
await opt(p,'speed','0.75');await w(500);const t0=(await st(p)).t;await w(1000);s=await st(p);ok('vitesse 0,75',await rate()===.75&&Math.abs(s.t-t0-.75)<.15,s.t-t0);
await opt(p,'speed','1');await opt(p,'pause',0);await opt(p,'rep',5);await w(600);s=await st(p);const one=loop-1;ok('5x : compteur',/^Versets 2 à 4 · 1 sur 5$/.test(s.h),s.h);
await p.evaluate(x=>{__a.currentTime=x},one*4+.4);await w(300);s=await st(p);ok('5e fois',/5 sur 5/.test(s.h),s.h);
await p.evaluate(x=>{__a.currentTime=x},one*5+.4);await w(300);s=await st(p);ok('puis plage suivante',/^Versets 5 à 7 · 1 sur 5/.test(s.h),s.h);
await p.tap('#prev');await w(500);s=await st(p);ok('plage precedente',s.h.startsWith('Versets 2 à 4')&&!s.p,s.h);
await opt(p,'then','stop');await w(500);s=await st(p);ok('puis arret : pas de boucle',!s.l&&Math.abs(s.d-one*5)<.05,s.d);
await p.evaluate(()=>{__a.currentTime=__a.duration-.3});await w(900);s=await st(p);ok('arrete a la fin',s.p&&s.h.startsWith('Versets 2 à 4'),JSON.stringify(s));
await p.tap('#toggle');await w(500);s=await st(p);ok('relance le meme passage',!s.p&&s.t<1.5&&s.h.startsWith('Versets 2 à 4'),JSON.stringify(s));
await opt(p,'rep',10);await w(600);s=await st(p);ok('10x',/1 sur 10/.test(s.h),s.h);
await p.tap('[data-mode=verse]');await opt(p,'rep',1);await opt(p,'pause',5);await p.tap('[data-v="4"] .n');await w(700);s=await st(p);
const len=(v)=>p.evaluate(async v=>{const c=new OfflineAudioContext(1,1,44100);const r=await fetch('https://everyayah.com/data/Alafasy_128kbps/00100'+v+'.mp3');return(await c.decodeAudioData(await r.arrayBuffer())).duration},v);
const sum=await len(5)+await len(6)+await len(7);ok('lecture normale : v5 a v7 sans pause ni repetition',!s.p&&!s.l&&s.h==='Verset 5'&&Math.abs(s.d-sum)<.05,`${s.d} ${sum}`);
await p.evaluate(x=>{__a.currentTime=x},await len(5)+.5);await w(300);s=await st(p);ok('puis v6',s.h==='Verset 6',s.h);
await p.evaluate(()=>{__a.currentTime=__a.duration-.3});await w(900);s=await st(p);ok('fin de sourate : arret, retour au verset 1',s.p&&s.h==='Verset 1',s.h);
await p.tap('#repeat');await w(300);await p.screenshot({path:T+'/d-repeat.png'});const small=()=>p.evaluate(()=>[...document.querySelectorAll('dialog[open] button,dialog[open] select')].filter(x=>{const r=x.getBoundingClientRect();return r.height<48||r.width<44}).length);
ok('reglages : tailles',!await small());await p.tap('#d-repeat [data-close]');
await opt(p,'ph',0);await opt(p,'fr',0);ok('lignes masquees',await p.evaluate(()=>[...document.querySelectorAll('.ph,.fr')].every(x=>!x.offsetHeight)&&document.querySelector('.ar').offsetHeight>0));await p.screenshot({path:T+'/masque.png'});await opt(p,'ph',1);await opt(p,'fr',1);
await choose(p,'#reciter','basit');await choose(p,'#sura','2');await w(1500);await p.tap('#passage');await w(300);await p.screenshot({path:T+'/d-passage.png'});await p.selectOption('#jump','99');await w(400);
s=await st(p);ok('aller au verset 100',s.h==='Verset 100'&&await p.evaluate(()=>{const r=document.querySelector('[data-v="99"]').getBoundingClientRect();return r.top>=-1&&r.top<innerHeight*.6})&&s.p,s.h);
ok('barre toujours visible',await p.evaluate(()=>{const r=document.getElementById('passage').getBoundingClientRect();return r.top>0&&r.bottom<innerHeight}));await p.screenshot({path:T+'/v100.png'})})(),
(async()=>{const p=await page('light');await p.goto('http://localhost:8123/');await p.waitForSelector('.v');const th=()=>p.evaluate(()=>[document.documentElement.dataset.theme,].join());
ok('sombre par defaut, meme si le telephone est en clair',await th()==='dark',await th());
await p.tap('#passage');await w(300);ok('liste : 114, clavier ferme',await p.evaluate(()=>document.querySelectorAll('.item').length===114&&document.activeElement.id!=='search'));await p.screenshot({path:T+'/liste.png'});
await p.fill('#search','baqara 255');await w(100);await p.screenshot({path:T+'/recherche.png'});await p.tap('.item');await w(700);ok('recherche baqara 255 : ouvre le verset',(await st(p)).h==='Verset 255'&&await p.evaluate(()=>document.querySelectorAll('.v').length===286&&!document.querySelector('dialog[open]')));
await p.tap('#passage');await w(200);ok('sourate en cours visible dans la liste',await p.evaluate(()=>{const c=document.querySelector('[aria-current=true]').getBoundingClientRect(),z=document.getElementById('scroll').getBoundingClientRect();return c.top>=z.top&&c.bottom<=z.bottom}));
await p.fill('#search','xbxb');ok('aucun resultat',await p.isVisible('#none'));await p.tap('dialog[open] [data-close]');
await p.tap('[data-open=d-view]');await p.tap('[data-theme-set=light]');await w(200);await p.screenshot({path:T+'/vue.png'});await p.reload();await p.waitForSelector('.v');ok('theme clair garde a la reouverture',await th()==='light',await th());await p.screenshot({path:T+'/clair.png'})})(),
(async()=>{const p=await page('light');await p.goto('http://localhost:8123/');await p.waitForSelector('.v');let s;const c=()=>p.evaluate(()=>['verse','hint','rep','sura'].map(k=>document.getElementById('car-'+k).textContent));
await p.tap('[data-v="2"] .n');await w(700);await p.tap('#toggle');await p.tap('#drive');await w(300);let t=await c();
ok('voiture : verset, rappel visible, ecran garde allume',t[0]==='Verset 3'&&t[1]===''&&await p.isVisible('#car-before')&&await p.evaluate(()=>__lamp)===1,t.join('|'));await p.screenshot({path:T+'/car-pause.png'});
await p.tap('#car-toggle');await w(500);s=await st(p);ok('voiture : lecture, rappel cache',!s.p&&!await p.isVisible('#car-before'),s.h);
const size=()=>p.evaluate(()=>{const d=document.getElementById('car');return[...d.querySelectorAll('button')].every(x=>{const r=x.getBoundingClientRect();return !r.width||r.height>=72&&r.width>=72&&r.top>=0&&r.bottom<=innerHeight&&r.right<=innerWidth})&&d.scrollHeight<=d.clientHeight});
ok('voiture : boutons de 72 px au moins, tous a l ecran',await size());await p.screenshot({path:T+'/car.png'});
await p.tap('#car-next');await w(500);s=await st(p);t=await c();ok('voiture : suivant',!s.p&&t[0]==='Verset 4',t.join('|'));
await p.evaluate(()=>__h.nexttrack());await w(500);t=await c();ok('volant suivant',t[0]==='Verset 5'&&!(await st(p)).p,t[0]);await p.evaluate(()=>__h.previoustrack());await w(500);t=await c();ok('volant precedent',t[0]==='Verset 4',t[0]);
await p.tap('#car-loop');await w(600);s=await st(p);t=await c();ok('boucle coupee : lecture a la suite',!s.l&&!s.p&&/suite/.test(t[2])&&t[0]==='Verset 4',t.join('|'));
await p.evaluate(()=>{__a.currentTime=__a.duration-3});await w(400);t=await c();ok('le numero suit la lecture',t[0]==='Verset 7',t[0]);
await p.tap('#car-loop');await w(600);s=await st(p);t=await c();ok('boucle remise sur le verset en cours',s.l&&t[0]==='Verset 7'&&t[2]==='activée',t.join('|'));
await p.touchscreen.tap(195,130);ok('un toucher a cote ne ferme pas',await p.evaluate(()=>document.getElementById('car').open));
for(const [a,b] of[[375,667],[320,568],[667,375],[844,390]]){await p.setViewportSize({width:a,height:b});await w(150);const x=await size();await p.tap('#car-toggle');await w(150);const y=await size();await p.tap('#car-toggle');await w(150);ok(`voiture : tient en ${a}x${b}`,x&&y,[x,y]);if(a===667)await p.screenshot({path:T+'/car-land.png'})}
await p.setViewportSize({width:390,height:844});if(!(await st(p)).p)await p.tap('#car-toggle');await w(150);
const cp=async k=>{await p.tap(`[data-car=${k}]`);await w(150)},lab=()=>p.evaluate(()=>[...document.querySelectorAll('[data-car] span')].map(e=>e.textContent).join('|')),big=()=>p.evaluate(()=>{const d=document.getElementById('car-pick');return d.scrollWidth<=d.clientWidth&&[...d.querySelectorAll('button')].every(b=>b.offsetHeight>=72&&b.offsetWidth>=72)});
await cp('voice');ok('voiture : recitateurs en gros',await big());await p.screenshot({path:T+'/cp-voice.png'});await p.tap('#cp-list button >> nth=1');await w(200);ok('voiture : recitateur choisi, sans lancer le son',(await lab()).startsWith('Abdul Basit')&&(await st(p)).p,await lab());
await cp('voice');await p.tap('#cp-list button >> nth=0');await w(200);await cp('sura');ok('voiture : 114 sourates en gros',await big()&&await p.evaluate(()=>document.querySelectorAll('#cp-list button').length)===114);await p.screenshot({path:T+'/cp-sura.png'});await p.tap('#cp-list button:has-text("112.")');await w(700);ok('voiture : sourate choisie',(await lab())==='Alafasy|Al-Ikhlaas|1'&&await p.evaluate(()=>document.getElementById('car').open),await lab());
await cp('verse');ok('voiture : versets en gros',await big());await p.tap('#cp-list button >> nth=2');await w(300);ok('voiture : verset choisi',(await lab()).endsWith('|3'),await lab());await p.tap('#car-toggle');await w(900);s=await st(p);ok('voiture : le gros bouton lance ce verset',!s.p&&s.h.startsWith('Verset 3'),s.h);await p.tap('#car-toggle');
await cp('sura');await p.tap('#cp-list button >> nth=0');await w(700);await p.tap('#car-toggle');await w(700);
await p.tap('#car-quit');await w(200);ok('quitter : le son continue, ecran libere',!(await st(p)).p&&await p.evaluate(()=>__lamp)===0);
await p.screenshot({path:T+'/barre.png'})})(),
(async()=>{const p=await page('light');await p.addInitScript(()=>{localStorage.state=JSON.stringify({n:33,reciter:'alafasy',sel:{v:34,z:34,a:null,b:null,mode:'verse',size:1},set:{}})});await p.goto('http://localhost:8123/');await p.waitForSelector('.v');await w(500);
// Safari ne compense pas les changements de hauteur : on coupe cette aide pour voir ce que voit l'iPhone.
const jumps=await p.evaluate(async()=>{const c=document.createElement('style');c.textContent='html{overflow-anchor:none}';document.head.append(c);const f=()=>new Promise(requestAnimationFrame);let n=0;for(let i=0;i<120;i++){const e=[...document.querySelectorAll('.v')].find(x=>x.getBoundingClientRect().bottom>300),a=e.getBoundingClientRect().bottom,y=scrollY;scrollBy(0,-150);await f();await f();if(Math.abs(e.getBoundingClientRect().bottom-a-(y-scrollY))>2)n++}return n});ok('defilement vers le haut sans saut',jumps===0,jumps);
await p.tap('#toggle');await w(1200);const at=async t=>{await p.evaluate(t=>{__a.currentTime=t},t);await w(250);return(await st(p)).on.join()};
const got=[await at(27),await at(29.5),await at(32),await at(35)];ok('33:35 : un mot a la fois, reprise suivie',got.join('|')==='34:15|34:16|34:17|34:17',got.join('|'));
ok('fluidite : calques reserves aux mots en mouvement',await p.evaluate(()=>[...document.querySelectorAll('.w')].filter(e=>getComputedStyle(e).position!=='static').length)<=6);
})(),
(async()=>{const p=await page('light');await p.goto('http://localhost:8123/');await p.waitForSelector('.v');await opt(p,'rep',1);await p.tap('[data-v="0"] .n');await w(900);const top=v=>p.evaluate(v=>{const r=document.querySelector(`[data-v="${v}"]`).getBoundingClientRect();return r.top>=-5&&r.top<innerHeight*.6},v);
await p.evaluate(()=>{__a.currentTime=20});await w(1300);const n=+(await st(p)).on[0].split(':')[0];ok('l ecran suit la lecture',n>1&&await top(n),n);
await p.evaluate(()=>scrollTo(0,0));await w(1500);const y=await p.evaluate(()=>scrollY);await p.evaluate(()=>{__a.currentTime+=8});await w(1200);ok('mais pas si on vient de defiler',await p.evaluate(()=>scrollY)===y);
{const g=()=>p.evaluate(()=>{const f=document.querySelector('[data-v="3"] .fr');return[f.lang,f.dir,f.textContent,document.querySelector('#by').textContent,[...document.querySelectorAll('.v')].map(v=>v.querySelector('.notes div')?.textContent??'').join('#')]}),J=k=>JSON.parse(fs.readFileSync(P.join(R,`data/tr/${k}/1.json`)));const a=await st(p);
await p.tap('[data-open=d-view]');ok('59 langues proposees',await p.evaluate(()=>document.querySelector('#lang').options.length)===59);await p.screenshot({path:T+'/lang-aa.png'});
for(const k of['ur','ja','en']){await p.selectOption('#lang',k);await w(350);const x=await g();ok('langue '+k,x[0]===k&&x[1]===(k==='ur'?'rtl':'ltr')&&x[2]===J(k).t[3]&&/QuranEnc.com, version \d/.test(x[3])&&x[4]===J(k).t.map((_,i)=>J(k).o[i+1]??'').join('#'),x.join(' | '));await p.evaluate(()=>document.querySelector('#d-view').close());await p.evaluate(()=>document.querySelector('[data-v="3"]').scrollIntoView({block:'start'}));await w(100);await p.screenshot({path:T+`/lang-${k}.png`});ok(k+' : rien ne depasse',await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await p.tap('[data-open=d-view]')}
const b=await st(p);ok('changer de langue ne coupe pas la lecture',!b.p&&b.d===a.d,JSON.stringify(b));await p.tap('#d-view [data-close]');
const q=await p.context().newPage();await q.goto('http://localhost:8123/');await q.waitForSelector('.v');ok('langue gardee',await q.evaluate(()=>document.querySelector('.fr').lang)==='en');await q.close();
await p.tap('[data-open=d-view]');await p.selectOption('#lang','fr');await w(200);await p.tap('#d-view [data-close]');}
{const son=()=>p.evaluate(()=>[__a.paused,__c.state,navigator.audioSession.type].join());const a=await st(p);ok('lecture : son reserve',await son()==='false,running,playback',await son());
await p.tap('#passage');await p.tap('#search');await w(300);ok('recherche : son libere pour la dictee',await son()==='true,suspended,auto',await son());await w(400);ok('et il le reste',await son()==='true,suspended,auto',await son());
await p.tap('#d-passage [data-close]');await w(500);const s=await st(p);ok('ferme : la lecture reprend au meme endroit',await son()==='false,running,playback'&&s.d===a.d&&Math.abs(s.t-a.t)<1.5,await son()+a.t+' '+s.t);
await p.tap('#passage');await p.tap('#search');await p.fill('#search','1:4');await p.tap('[data-sura="1"]');await w(900);const q=await st(p);ok('verset choisi pendant la lecture : lu',!q.p&&q.h.startsWith('Verset 4'),JSON.stringify(q));}
await p.tap('#passage');ok('aide a la dictee visible',await p.isVisible('.find .sub'));await p.screenshot({path:T+'/dit0.png'});
await p.fill('#search','verset 2 à 3 de la sourate 112 trois fois avec Alafasy');ok('phrase comprise',/Versets 2 à 3|versets 2 à 3/.test(await p.innerText('.ask'))&&/3 fois · Mishary Alafasy/i.test(await p.innerText('.ask')),await p.innerText('#list'));await p.screenshot({path:T+'/dit1.png'});
await p.fill('#search','lance le verset 9 de la sourate 112');ok('verset trop grand : explique',/du verset 1 au verset 4/.test(await p.innerText('.ask'))&&await p.isDisabled('.ask'));
await p.fill('#search','Lance le verset 5 de la sourate 1 en boucle');await p.tap('.ask');await w(900);{const s=await st(p);ok('phrase : lit et boucle',!s.p&&s.l&&s.h==='Verset 5'&&await p.evaluate(()=>JSON.parse(localStorage.state).set.rep===0),JSON.stringify(s))}
await p.tap('#passage');await p.fill('#search','sourate 112 en boucle avec Alafasy');await p.tap('.ask');await w(1500);{const s=await st(p);ok('phrase : autre sourate entiere',!s.p&&/Versets 1 à 4/.test(s.h)&&await p.evaluate(()=>JSON.parse(localStorage.state).n===112),JSON.stringify(s))}
ok('un seul mot en relief par ligne',await p.evaluate(()=>document.querySelectorAll('.ar .on').length)<=2)
})()]);
await b.close();console.log(bad?bad+' echecs':'TOUT OK');process.exit(bad)})()
