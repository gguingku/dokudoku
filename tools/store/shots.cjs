// 스토어 화면 사진: node shots.cjs <www> <출력폴더> <ko-KR|en-US> 이름:단계:채운비율[:film|openAtelier|openCodex] ... (playwright-core 필요)
const {chromium}=require('playwright-core');const http=require('http'),fs=require('fs'),path=require('path');
const [root,out,lang,...list]=process.argv.slice(2);const mt={'.js':'text/javascript','.css':'text/css','.html':'text/html','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.mp4':'video/mp4','.webm':'video/webm'};
const srv=http.createServer((q,r)=>{const f=path.join(root,decodeURIComponent(q.url.split('?')[0]).replace(/\/$/,'/index.html'));fs.readFile(f,(e,b)=>{if(e){r.writeHead(404);r.end();return}r.writeHead(200,{'content-type':mt[path.extname(f)]||'application/octet-stream'});r.end(b)})}).listen(0);
(async()=>{const port=srv.address().port;const b=await chromium.launch({executablePath:'/opt/pw-browsers/chromium-1243/chrome-linux64/chrome',args:['--no-sandbox']});
const c=await b.newContext({viewport:{width:360,height:640},deviceScaleFactor:3,locale:lang,isMobile:true,hasTouch:true});
await c.route(/supabase/,r=>r.abort());
await Promise.all(list.map(async x=>{const [n,st,fr,scr]=x.split(':');const p=await c.newPage();p.on('pageerror',e=>console.log(n,'ERR',e.message));
await p.goto(`http://localhost:${port}/?all=1&nointro=1`);await p.waitForTimeout(1200);
console.log(n,await p.evaluate(async([st,fr,scr])=>{const d=window.__doku;const w=ms=>new Promise(r=>setTimeout(r,ms));const close=()=>document.querySelectorAll('.open').forEach(e=>e.classList.remove('open'));
close();d.hasSetNickname=d.hasCompletedTutorial=true;d.tutorialMode=false;for(const k of Object.keys(d))if(/^seen/.test(k)){if(typeof d[k]==='boolean')d[k]=true}
for(let i=1;i<st;i++){d.clearedIds.add(i);d.stageStars[i]=3}
d.switchStage(st-1);await w(300);close();
const sol=[...d.engine.solutionSet].map(s=>s.split(',').map(Number));let k=0;
if(d.engine.orders?.length||d.engine.puzzle.orders){}
for(const [r,cc] of sol.slice(0,Math.round(sol.length*fr))){d.engine.clearObstacle?.(r,cc);d.executePlaceAcorn(r,cc);k++;await w(250)}
if(scr==='film'){close();await d.loadFilm();await w(500);d.engine.cleared=true;d.playFilm(()=>{});await w(300);const v=document.querySelector('.win-film video');v.pause();v.currentTime=3.3;await w(500)}else if(scr)await d[scr]();return [sol.length,k,d.engine.puzzle.size,JSON.stringify(Object.keys(d.engine.puzzle))].join(' ')},[+st,+fr,scr]));
await p.waitForTimeout(scr==='film'?400:+fr===1?6000:3500);await p.screenshot({path:`${out}/${n}.png`})}));
await b.close();srv.close()})();
