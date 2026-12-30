import asyncio,json,re
from playwright.async_api import async_playwright
SRC=open('www/js/app.js').read()
KEY=re.search(r"SAVE_KEY = '([^']+)'",SRC)[1]
def ver(v): return re.sub(r"APP_VERSION = '[^']+'",f"APP_VERSION = '{v}'",SRC)
G="(()=>{const d=__doku;return {cleared:d.clearedIds.size,stage:d.stageIdx,gold:d.goldAcorns,hints:d.hints,tut:d.tutorialMode,lang:d.lang,sound:d.audio.enabled,token:d.selectedToken,nick:d.ranking.nickname,id:d.ranking.playerId,daily:d.dailyCleared.size,mark:JSON.parse(localStorage.getItem('%s')||'{}').officialSave}})()"%KEY
async def m():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome');c=await b.new_context(viewport={'width':390,'height':844},locale='ko-KR');cur={'v':'v0.7.4-beta'}
        async def r(route):
            u=route.request.url
            if '/js/app.js' in u: return await route.fulfill(body=ver(cur['v']),content_type='text/javascript')
            await (route.continue_() if 'localhost' in u else route.abort())
        await c.route('**/*',r);q=await c.new_page();q.on('pageerror',lambda e:print('ERR',e))
        async def go(v,url='http://localhost:8124/?nointro=1'):
            cur['v']=v;await q.goto(url);await q.wait_for_timeout(700);x=await q.evaluate(G);print(v,x);return x
        x=await go('v0.7.4-beta')
        await q.evaluate("(()=>{const d=__doku;for(let i=1;i<=57;i++)d.clearedIds.add(i);d.stageIdx=57;d.goldAcorns=44;d.selectedToken='fox';d.lang='en';d.audio.enabled=false;d.hasSetNickname=true;localStorage.setItem('dokudoku_nickname','Tester7');d.saveProgress()})()")
        a=await go('v0.7.5-beta');assert a['cleared']==57 and a['stage']==57
        a=await go('v1.0.0');assert a['cleared']==0 and a['stage']==0 and a['tut'] and a['lang']=='en' and a['sound'] is False and a['nick']=='Tester7' and a['token']=='acorn' and a['mark']==1,a
        await q.evaluate("(()=>{const d=__doku;d.tutorialMode=false;d.hasCompletedTutorial=true;for(let i=1;i<=9;i++)d.clearedIds.add(i);d.stageIdx=9;d.goldAcorns=8;d.saveProgress()})()")
        for v in('v1.0.0','v1.0.1','v2.3.0','v1.1.0-beta','v1.1.0'):
            a=await go(v);assert a['cleared']==9 and a['stage']==9 and a['gold']==8 and a['mark']==1,a
        # 새 사용자
        await q.evaluate("localStorage.clear()");a=await go('v1.0.0');await q.evaluate("__doku.clearedIds.add(1);__doku.saveProgress()");a=await go('v1.0.1');assert a['cleared']==1
        # 새 사용자가 저장 전에 닫음 / 깨진 기록
        await q.evaluate("localStorage.setItem('%s','{bad')"%KEY);a=await go('v1.0.0');assert a['cleared']==0
        print('RESET OK');await c.close()
        # 영어 화면
        c=await b.new_context(viewport={'width':360,'height':640},device_scale_factor=2,locale='es-ES',has_touch=True)
        rows=[{'player_id':f'p{i}','nickname':n,'total_score':98000-i*3210,'crowns':3-i if i<3 else 0,'best_time_ms':9300+i*900,'is_me':i==4} for i,n in enumerate(['<img src=x onerror=window.HACK=1>','WoodyWoodpecker1','도토리왕','Ana','Me'])]
        async def r2(route):
            u=route.request.url
            if '/js/app.js' in u: return await route.fulfill(body=ver('v1.0.0'),content_type='text/javascript')
            if 'supabase' in u: return await route.fulfill(body=json.dumps(rows if 'rank' in u or 'score' in u or 'leader' in u else False),content_type='application/json',headers={'access-control-allow-origin':'*','access-control-allow-headers':'*'})
            await (route.continue_() if 'localhost' in u else route.abort())
        await c.route('**/*',r2);q=await c.new_page();q.on('pageerror',lambda e:print('ERR',e));await q.goto('http://localhost:8124/?nointro=1');await q.wait_for_timeout(900)
        await q.evaluate("(()=>{const d=__doku;d.tutorialMode=false;d.interactiveTutStep=0;for(let i=1;i<=120;i++)d.clearedIds.add(i);d.ranking.nickname='Me';d.hasSetNickname=true;d.seenRegionBarTip=true;for(const k in d)if(/^seen/.test(k)&&typeof d[k]==='boolean')d[k]=true;d.switchStage(95)})()")
        n=0;bad=set();shots=[]
        async def s(name):
            nonlocal n
            f=f'/tmp/doku_e{n:02d}.png';n+=1;await q.screenshot(path=f);shots.append(f)
            t=await q.evaluate("""(()=>{const o=[];const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);while(w.nextNode()){const e=w.currentNode.parentElement;if(/[가-힣]/.test(w.currentNode.data)&&e.offsetParent&&!/SCRIPT|STYLE/.test(e.tagName))o.push(w.currentNode.data.trim().slice(0,50)+' @'+(e.id||e.className))}return o})()""")
            ov=await q.evaluate("[...document.querySelectorAll('.modal.open button,.modal.open h2,.modal.open .modal-card div')].filter(e=>e.offsetParent&&e.scrollWidth>e.clientWidth+3&&!/auto|scroll/.test(getComputedStyle(e).overflowX)).map(e=>e.id||e.className).slice(0,5)")
            print(name,'KO',t,'OV',ov)
        async def cl(): await q.evaluate("document.querySelectorAll('.modal.open').forEach(m=>m.classList.remove('open'))");await q.wait_for_timeout(250)
        await q.wait_for_timeout(1200);await cl();await s('board')
        for k in ('rock','ice','squirrel','blank','twin','moss','compass'):
            await q.evaluate("k=>__doku.openDemoGuide(k,__doku.t(k+'GuideTitle'),__doku.t(k+'GuideDesc'))",k);await q.wait_for_timeout(500);await s(k);await cl()
        for sel in('#btnNavDaily','#btnNavAtelier','#btnNavLeague','#btnLevelPicker','#btnPause'):
            await q.click(sel);await q.wait_for_timeout(1200);await s(sel);await cl()
        await q.evaluate("__doku.openDailyInviteModal()");await q.wait_for_timeout(400);await s('invite');await cl()
        await q.evaluate("__doku.openWoodConfirm(__doku.t('autoCrossRefillPrompt'),()=>{})");await q.wait_for_timeout(300);await s('confirm');await cl()
        await q.evaluate("__doku.openWelcomeNickname(false)");await q.wait_for_timeout(500);await s('welcome');await cl()
        L=await q.evaluate("__doku.getCurrentPuzzle().solution");await q.evaluate("__doku.goldAcorns=99");
        for _ in L: await q.evaluate("__doku.el.btnGold.click()");await q.wait_for_timeout(350)
        await q.wait_for_timeout(4500);await s('clear');print('HACK',await q.evaluate("window.HACK"),await q.evaluate("[document.title,document.documentElement.lang]"))
        await b.close()
    from PIL import Image
    S=Image.new('RGB',(9*225,2*400));
    for i,f in enumerate(shots[:18]): S.paste(Image.open(f).convert('RGB').resize((221,393)),((i%9)*225,(i//9)*400))
    S.save('/tmp/doku_en.png')
asyncio.run(m())
