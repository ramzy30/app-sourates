const {chromium}=require('playwright'),fs=require('fs');(async()=>{const b=await chromium.launch();
const mk=async(loc,extra={})=>{const c=await b.newContext({viewport:{width:390,height:800},deviceScaleFactor:2,locale:loc,hasTouch:true});const p=await c.newPage();p.setDefaultTimeout(8000);
await c.route(/everyayah/,r=>r.fulfill({body:fs.readFileSync(__dirname+'/v5.mp3'),contentType:'audio/mpeg',headers:{'access-control-allow-origin':'*'}}));
await p.addInitScript(x=>{localStorage.seen??=1;localStorage.theme??='dark';localStorage.state??=JSON.stringify({n:94,reciter:'alafasy',sel:{v:4,z:4,a:null,b:null,w:false,size:1,mode:'verse'},set:{rep:0,then:'next',pause:1,speed:1,ph:1,fr:1,taj:0}});for(const k in x)localStorage[k]??=x[k]},extra);
await p.goto('http://localhost:8170/');await p.waitForSelector('.v');await p.waitForTimeout(900);return p};
await Promise.all([
(async()=>{const p=await mk('fr-FR');await p.click('#drive,[data-open=car],[aria-label*="oiture"]');await p.waitForTimeout(700);await p.screenshot({path:'s-car.png'})})().catch(e=>console.log('car',e.message.slice(0,300))),
(async()=>{const p=await mk('fr-FR');for(const n of [36,67,112]){await p.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close()));await p.click('[data-open=d-passage]');await p.fill('#search',String(n));await p.click('#list .item');await p.waitForTimeout(700);await p.click('[data-open=d-passage]');await p.click('[data-tab=off]');await p.waitForTimeout(300);await p.click('#act');await p.waitForTimeout(2500)}await p.screenshot({path:'s-off.png'})})().catch(e=>console.log('off',e.message.slice(0,300))),
(async()=>{const p=await mk('tr-TR',{ui:'tr',lang:'tr'});await p.screenshot({path:'s-tr.png'})})(),
(async()=>{const p=await mk('en-GB',{ui:'en',lang:'en'});await p.screenshot({path:'s-ur.png'})})()]);
await b.close()})()
