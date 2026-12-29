// 이겼을 때 나오는 짧은 영상. 미리 받아 두고, 못 틀면 조용히 결과창으로 넘어간다.
// 영상 바꾸기: assets/film/의 mp4와 webm을 같은 이름으로 갈아 끼우고 VER를 올린다. 파일이 없어도 게임은 그대로 돈다.
// 영상 늘리기: 파일 두 개를 넣고 아래 목록에서 주석을 푼다. gold는 어려운 판과 10판마다, 나머지는 번갈아 나온다.
const FILMS = [
  { id: 'win_coon' },
  // { id: 'win_party' },
  // { id: 'win_gold', gold: true },
];
const VER = 1;
const REDUCED = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const urls = {}; let asked = false; let turn = 0;
export const FilmMixin = {
  async loadFilm() {
    if (asked || REDUCED) return; asked = true;
    const v = document.createElement('video'); const ext = v.canPlayType('video/mp4; codecs="avc1.4D401F"') ? 'mp4' : v.canPlayType('video/webm; codecs="vp9"') ? 'webm' : '';
    if (!ext) return;
    for (const f of FILMS) {
      try {
        const r = await fetch(`assets/film/${f.id}.${ext}?v=${VER}`);
        if (r.ok) urls[f.id] = URL.createObjectURL(new Blob([await r.blob()], { type: `video/${ext}` }));
      } catch { /* 이 영상만 빼고 계속 */ }
    }
  },
  filmReady() { return Object.keys(urls).length > 0 && !this.tutorialMode; },
  pickFilm() {
    const got = FILMS.filter((f) => urls[f.id]); const pz = this.engine.puzzle;
    const big = !this.dailyModeKey && (pz.diff === 'hard' || pz.diff === 'boss' || (this.stageIdx + 1) % 10 === 0);
    const gold = got.filter((f) => f.gold); const normal = got.filter((f) => !f.gold);
    const list = (big && gold.length) || !normal.length ? gold : normal;
    return urls[list[turn++ % list.length].id];
  },
  playFilm(done) {
    const eng = this.engine.puzzle; const box = document.createElement('div'); box.className = 'win-film';
    const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.preload = 'auto'; v.src = this.pickFilm();
    const tip = document.createElement('span'); tip.textContent = this.lang === 'ko' ? '톡 누르면 넘어가요' : 'Tap to skip';
    box.append(v, tip); document.getElementById('gameStage').appendChild(box);
    const t0 = Date.now(); let over = false; let guard = 0;
    const end = () => {
      if (over) return; over = true; clearTimeout(guard); this.partySkip = null; v.pause();
      box.classList.add('out'); setTimeout(() => { box.remove(); v.removeAttribute('src'); }, 260);
      if (this.engine.puzzle === eng && this.engine.cleared) done(); else this.audio.stopParty();
    };
    guard = setTimeout(end, 6500); // 멈춰 버려도 결과창은 꼭 나온다
    v.addEventListener('ended', () => setTimeout(end, 350)); v.addEventListener('error', end);
    this.partySkip = () => { if (Date.now() - t0 > 350) end(); };
    const p = v.play(); if (p) p.catch(end);
  },
};
