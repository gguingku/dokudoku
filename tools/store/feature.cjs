// 대표 그림 1024x500. 그림 조각은 /mnt/project-files/도쿠도쿠_새그림/ 원본에서 오려 /tmp/feat에 둔다.
const {chromium}=require('playwright-core');
const H=(t,s,ls)=>`<style>*{margin:0;box-sizing:border-box}body{width:1024px;height:500px;overflow:hidden;position:relative;font-family:Pretendard;background:linear-gradient(180deg,#FFF3DC 0%,#FBE3BF 62%,#EFCB9C 100%)}
.sun{position:absolute;left:470px;top:-90px;width:620px;height:620px;border-radius:50%;background:radial-gradient(#FFFDF3 0,#FFF6DD88 45%,transparent 70%)}
h1{position:absolute;left:58px;top:66px;font-size:${ls}px;font-weight:900;color:#5B3520;letter-spacing:-3px;line-height:1}
p{position:absolute;left:64px;top:${66+ls+20}px;font-size:31px;font-weight:700;color:#8A5A36;line-height:1.35}
img{position:absolute;filter:drop-shadow(0 10px 9px #7a4a2255)}
.t{position:absolute;height:92px;width:112px;bottom:-14px;border-radius:20px;box-shadow:inset 0 3px 2px #ffffff99,inset 0 -7px 7px #0000001f,0 5px 10px #7a4a2244;overflow:hidden}
.t:after{content:'';position:absolute;inset:0;background:url(file:///tmp/feat/tile_grain.jpg) center/300px;mix-blend-mode:multiply;opacity:.35}
</style><div class=sun></div>${['#B5CAAB','#FABB87','#ADCBE5','#F9E7AC','#EEACB6','#CEBDDE','#97D7C7','#FABB87','#B5CAAB'].map((c,i)=>`<div class=t style="left:${-6+i*116}px;background:${c}"></div>`).join('')}
<h1>${t}</h1><p>${s}</p>
<img src=file:///tmp/feat/mush.png style="width:122px;left:462px;bottom:70px"><img src=file:///tmp/feat/coon.png style="width:200px;left:482px;bottom:66px;display:none">
<img src=file:///tmp/feat/bee.png style="width:104px;left:880px;top:42px;transform:rotate(9deg)">
<img src=file:///tmp/feat/squirrel.png style="width:178px;left:838px;bottom:68px"><img src=file:///tmp/feat/star.png style="width:292px;left:578px;bottom:62px">
<img src=file:///tmp/feat/seed.png style="width:92px;left:372px;bottom:70px"><img src=file:///tmp/feat/rock.png style="width:112px;left:60px;bottom:68px"><img src=file:///tmp/feat/sleep.png style="width:104px;left:212px;bottom:70px">`;
(async()=>{const b=await chromium.launch({executablePath:'/opt/pw-browsers/chromium-1243/chrome-linux64/chrome',args:['--no-sandbox','--allow-file-access-from-files']});const p=await b.newPage({viewport:{width:1024,height:500}});
const fs=require('fs');for(const [n,...a] of [['ko','도쿠도쿠','찍지 않고 논리로 푸는<br>말랑한 도토리 퍼즐',112],['en','DokuDoku','Cozy acorn logic puzzle.<br>No guessing!',96]]){fs.writeFileSync('/tmp/feat/f.html',H(...a));await p.goto('file:///tmp/feat/f.html');await p.waitForTimeout(400);await p.screenshot({path:`feature_${n}.png`})}await b.close()})();
