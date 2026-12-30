// 인트로 화면 확인: node shots.cjs <www> <출력폴더> <ko-KR|en-US> 가로x세로[@ms,ms..] ...   (제목이 시작된 뒤 ms에 찍는다)
const {chromium}=require('playwright-core');const http=require('http'),fs=require('fs'),path=require('path');
const [root,out,lang,...list]=process.argv.slice(2);const mt={'.js':'text/javascript','.css':'text/css','.html':'text/html','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.mp4':'video/mp4','.webm':'video/webm','.mp3':'audio/mpeg'};
const srv=http.createServer((q,r)=>{const f=path.join(root,decodeURIComponent(q.url.split('?')[0]).replace(/\/$/,'/index.html'));fs.readFile(f,(e,b)=>{if(e){r.writeHead(404);r.end();return}r.writeHead(200,{'content-type':mt[path.extname(f)]||'application/octet-stream'});r.end(b)})}).listen(0);
(async()=>{const port=srv.address().port;const b=await chromium.launch({executablePath:'/opt/pw-browsers/chromium-1243/chrome-linux64/chrome',args:['--no-sandbox']});
for(const x of list){const [wh,ts='3600']=x.split('@');const [w,h]=wh.split('x').map(Number);
const c=await b.newContext({viewport:{width:w,height:h},deviceScaleFactor:1.5,locale:lang,isMobile:true,hasTouch:true});await c.route(/supabase/,r=>r.abort());
const p=await c.newPage();p.on('pageerror',e=>console.log(x,'ERR',e.message));p.on('response',r=>r.status()>=400&&console.log(x,r.status(),r.url()));
await p.goto(`http://localhost:${port}/`);await p.waitForTimeout(700);if(ts.startsWith('logo')){await p.waitForTimeout(1300);await p.screenshot({path:`${out}/${lang}_${wh}_logo.png`})}
await p.touchscreen.tap(w/2,h/2);const t0=Date.now();
for(const t of ts.replace('logo,','').split(',').map(Number)){await p.waitForTimeout(Math.max(0,t-(Date.now()-t0)));await p.screenshot({path:`${out}/${lang}_${wh}_${t}.png`})}
await p.waitForFunction(()=>!document.getElementById('intro'),null,{timeout:9000}).catch(()=>console.log(x,'저절로 시작하지 않음'));await p.waitForTimeout(500);await p.screenshot({path:`${out}/${lang}_${wh}_game.png`});
console.log(x,await p.evaluate(()=>[!document.getElementById('intro'),!!window.__doku.engine].join()));await c.close()}
await b.close();srv.close()})();
