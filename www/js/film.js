// 이겼을 때 나오는 짧은 영상. 미리 받아 두고, 못 틀면 조용히 결과창으로 넘어간다.
// 새 영상으로 바꿀 때: assets/film/의 mp4와 webm을 같은 이름으로 갈아 끼우고 VER만 올린다. 파일이 없어도 게임은 그대로 돈다.
const FILMS = ["win_coon"]; const VER = 1;
const REDUCED = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
let url = null; let asked = false;
export const FilmMixin = {
  loadFilm() {
    if (asked || REDUCED) return; asked = true;
    const v = document.createElement('video'); const ext = v.canPlayType('video/mp4; codecs="avc1.4D401F"') ? 'mp4' : v.canPlayType('video/webm; codecs="vp9"') ? 'webm' : '';
    if (!ext) return;
    fetch(`assets/film/${FILMS[0]}.${ext}?v=${VER}`).then((r) => (r.ok ? r.blob() : null)).then((b) => { if (b) url = URL.createObjectURL(new Blob([b], { type: `video/${ext}` })); }).catch(() => { asked = false; });
  },
  filmReady() { return Boolean(url) && !this.tutorialMode; },
  playFilm(done) {
    const eng = this.engine.puzzle; const box = document.createElement('div'); box.className = 'win-film';
    const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.preload = 'auto'; v.src = url;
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
