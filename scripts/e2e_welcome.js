// Accueil de la première visite. Usage : node scripts/e2e_welcome.js [DOSSIER_CAPTURES]
const {chromium}=require('playwright'),fs=require('fs'),P=require('path'),R=P.join(__dirname,'../site'),out=process.argv[2];let bad=0;
const ty={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.woff2':'font/woff2','.png':'image/png'};
const ok=(n,c,x='')=>{if(!c)bad++;console.log(c?'ok':'ECHEC',n,c?'':x)};
const IOS='Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1';
const UA={ios:IOS,tiktok:IOS.replace('Version/18.5 ','')+' musical_ly_35 BytedanceWebview',android:'Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36',ordi:'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/140.0.0.0 Safari/537.36'};
const want={ios:/écran d’accueil/,tiktok:/réseau social/,android:/menu ⋮/,ordi:/sur ton téléphone/};
(async()=>{const s=require('http').createServer((q,r)=>{try{const f=P.join(R,q.url.split('?')[0]==='/'?'index.html':q.url.split('?')[0]),d=fs.readFileSync(f);r.writeHead(200,{'content-type':ty[P.extname(f)]||''});r.end(d)}catch{r.writeHead(404);r.end()}}).listen(8126);
const b=await chromium.launch();
await Promise.all(Object.keys(UA).map(async k=>{const c=await b.newContext({locale:'fr-FR',userAgent:UA[k],serviceWorkers:'block',viewport:k==='tiktok'?{width:320,height:568}:{width:390,height:844},deviceScaleFactor:1,hasTouch:true,isMobile:true,colorScheme:'light',permissions:['clipboard-read','clipboard-write']});
const p=await c.newPage();p.setDefaultTimeout(5000);p.on('pageerror',e=>ok(k+' erreur page',false,e.message));await p.goto('http://localhost:8126/');await p.waitForSelector('#welcome[open]');await p.waitForSelector('.v',{state:'attached'});await p.waitForTimeout(300);
const t=await p.innerText('#w-how');ok(k+' : consigne adaptee',want[k].test(t),t);
ok(k+' : rien ne depasse',await p.evaluate(()=>document.querySelector('#welcome').scrollWidth<=innerWidth));
ok(k+' : bouton visible sans defiler',await p.evaluate(()=>{const r=document.querySelector('#w-go').getBoundingClientRect();return r.top>0&&r.bottom<=innerHeight}));
if(out)await p.screenshot({path:P.join(out,`w-${k}.png`)});
if(k==='tiktok'){ok('avertissement en haut',await p.evaluate(()=>document.querySelector('#w-title').getBoundingClientRect().bottom<innerHeight-100));await p.tap('#w-copy');await p.waitForTimeout(150);ok('lien copie',(await p.evaluate(()=>navigator.clipboard.readText())).startsWith('https://ayaloop.fr/'))}else if(k!=='ordi')ok(k+' : pas de copie inutile',!await p.isVisible('#w-copy'));
if(k==='ios'||k==='ordi'){await p.tap('[data-os=android]');ok(k+' : methode Android a la demande',/⋮/.test(await p.innerText('#w-how'))&&!await p.isVisible('#w-install'));await p.tap('[data-os=ios]');ok(k+' : methode iPhone',/écran d’accueil/.test(await p.innerText('#w-how')))}
if(k==='tiktok')ok('reseau social : pas de choix',!await p.isVisible('#w-os'));
if(k==='android'){await p.evaluate(()=>{const e=new Event('beforeinstallprompt');e.prompt=async()=>{window.__i=1};e.userChoice=Promise.resolve({});dispatchEvent(e)});await p.tap('#w-install');ok('android : bouton Installer',await p.evaluate(()=>window.__i===1))}
await p.tap('#w-go');ok(k+' : se ferme',!await p.isVisible('#welcome'));await p.reload();await p.waitForSelector('.v');ok(k+' : ne revient pas',!await p.isVisible('#welcome'));
if(k==='ios'){await p.tap('[data-open=d-view]');await p.waitForTimeout(200);const u=new URL(await p.getAttribute('#bug','href'));ok('signaler : sourate et verset',u.protocol==='mailto:'&&u.pathname==='contact@ayaloop.fr'&&/sourate 1, verset 1/.test(u.searchParams.get('subject'))&&!u.href.includes('+'),u.href);if(out)await p.screenshot({path:P.join(out,'w-aa.png')});await p.tap('[data-open=welcome]');ok('aide rouverte',await p.isVisible('#welcome'));await p.tap('#w-go');ok('retour aux reglages',await p.isVisible('#d-view'))}
await c.close()}));
const c=await b.newContext({locale:'fr-FR',userAgent:IOS,serviceWorkers:'block'}),p=await c.newPage();await p.addInitScript(()=>Object.defineProperty(navigator,'standalone',{value:true}));await p.goto('http://localhost:8126/');await p.waitForSelector('.v');ok('installee : pas d accueil',!await p.isVisible('#welcome'));
console.log(bad?bad+' ECHEC':'TOUT OK');await b.close();process.exit(bad?1:0)})()
