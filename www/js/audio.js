// 도쿠도쿠 소리 엔진 — 실제 악기 음원으로 연주한 배경음악 3곡 + 효과음. (제작: tools/audio/audio.py)
const DIR = 'assets/audio/';
const COMBO = 8;
const SFX = ['tick', 'unmark', 'click', 'thock', 'reveal', 'line', 'wave', 'err', 'eek', 'bump', 'poof', 'giggle', 'flip', 'dizzy', 'hint', 'undo', 'sleepy', 'star1', 'star2', 'star3', 'over', 'reward', 'clear', 'rock', 'ice1', 'ice2', 'squirrel'];
for (let i = 1; i <= COMBO; i++) SFX.push(`combo${i}`);
// 파일 앞뒤에 0.2초씩 이어지는 여유가 있어, 가운데 한 바퀴(len초)만 반복하면 이음매가 없다
const BGM = { main: { f: 'bgm_main', len: 87.2727273, v: 0.42 }, winter: { f: 'bgm_winter', len: 87.2727273, v: 0.42 }, speed: { f: 'bgm_speed', len: 27.8260870, v: 0.42 } };

export class WoodAudio {
  constructor() {
    this.enabled = true;
    this.bgmEnabled = true;
    this.isBackgrounded = false;
    this.ctx = null;
    this.raw = new Map();
    this.buf = new Map();
    this.bgm = null;
    this.track = 'main';
    this.lastAt = {};
    for (const n of SFX) this._fetch(n);
    this._bindLifecycle();
  }

  _bindLifecycle() {
    const onHide = () => this.pauseAll();
    const onShow = () => this.resumeAll();
    document.addEventListener('visibilitychange', () => (document.hidden ? onHide() : onShow()));
    window.addEventListener('pagehide', onHide);
    window.addEventListener('blur', onHide);
    window.addEventListener('focus', onShow);
    // 안드로이드 네이티브 onPause / onStop / onResume에서 직접 호출하는 전역 훅
    window.__onAppPause = onHide;
    window.__onAppResume = onShow;
  }

  _fetch(name) {
    if (!this.raw.has(name)) this.raw.set(name, fetch(`${DIR}${name}.mp3`).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null));
    return this.raw.get(name);
  }

  _load(name) {
    if (!this.buf.has(name)) {
      this.buf.set(name, null);
      this._fetch(name).then((ab) => ab && this.ctx && new Promise((ok, no) => this.ctx.decodeAudioData(ab, ok, no)))
        .then((b) => { if (b) this.buf.set(name, b); }).catch(() => {});
    }
    return this.buf.get(name);
  }

  pauseAll() {
    this.isBackgrounded = true;
    if (this.ctx && this.ctx.state === 'running') this.ctx.suspend().catch(() => {});
  }

  resumeAll() {
    this.isBackgrounded = false;
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    if (this.ctx) this.startBgmIfNeeded();
  }

  ensureCtx() {
    if (this.isBackgrounded) return null;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC({ latencyHint: 'interactive' });
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -12; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.18;
      comp.connect(this.ctx.destination);
      this.sfxBus = this.ctx.createGain(); this.sfxBus.gain.value = 0.9; this.sfxBus.connect(comp);
      this.bgmBus = this.ctx.createGain(); this.bgmBus.connect(comp);
      for (const n of SFX) this._load(n);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    return this.ctx;
  }

  // 효과음 하나 재생 (delay초 뒤, rate로 음높이, gap초 안의 중복은 무시)
  sfx(name, { v = 1, rate = 1, delay = 0, gap = 0.03 } = {}) {
    if (!this.enabled) return;
    const ctx = this.ensureCtx();
    if (!ctx) return;
    this.startBgmIfNeeded();
    const b = this._load(name);
    const at = ctx.currentTime + delay;
    if (!b || at - (this.lastAt[name] ?? -9) < gap) return;
    this.lastAt[name] = at;
    const s = ctx.createBufferSource(); const g = ctx.createGain();
    s.buffer = b; s.playbackRate.value = rate; g.gain.value = v;
    s.connect(g); g.connect(this.sfxBus); s.start(at);
    return { s, g };
  }

  // 큰 소리가 날 때 음악을 잠깐 줄인다
  duck(level = 0.3, sec = 1) {
    if (!this.ctx) return;
    const p = this.bgmBus.gain; const t = this.ctx.currentTime;
    p.cancelScheduledValues(t); p.setTargetAtTime(level, t, 0.05); p.setTargetAtTime(1, t + sec, 0.5);
  }

  setTrack(name) {
    if (this.track === name) return;
    this.track = name;
    if (this.bgm) { this.stopBgm(); this.startBgmIfNeeded(); }
  }

  startBgmIfNeeded() {
    if (!this.bgmEnabled || this.isBackgrounded || this.bgm || !this.ctx) return;
    const def = BGM[this.track]; const b = this._load(def.f);
    if (!b) { clearTimeout(this.bgmWait); this.bgmWait = setTimeout(() => this.startBgmIfNeeded(), 300); return; }
    const s = this.ctx.createBufferSource(); const g = this.ctx.createGain(); const t = this.ctx.currentTime;
    s.buffer = b; s.loop = true; s.loopStart = 0.1; s.loopEnd = 0.1 + def.len;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(def.v, t + 1.2);
    s.connect(g); g.connect(this.bgmBus); s.start(t, 0.2);
    this.bgm = { s, g };
  }

  stopBgm() {
    clearTimeout(this.bgmWait);
    if (!this.bgm) return;
    const { s, g } = this.bgm; const t = this.ctx.currentTime;
    g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, 0.15); s.stop(t + 0.9);
    this.bgm = null;
  }

  playBoardReveal() { this.sfx('reveal', { v: 0.8 }); }
  playGoldenWaveChord() { this.sfx('wave', { v: 0.9 }); }
  playLineClear() { this.sfx('line', { v: 0.85 }); }
  playButtonClick() { this.sfx('click', { v: 0.8 }); }
  // × 새기기: 쭉 그을수록 음이 5음계로 올라간다
  playWoodTick(streak = 0) { this.sfx('tick', { rate: 2 ** ([0, 2, 4, 7, 9, 12, 14, 16, 19][Math.min(streak, 8)] / 12), v: 0.8 }); }
  playUnmark() { this.sfx('unmark', { v: 0.8 }); }
  playAcornPlace(combo = 1) { this.sfx('thock', { delay: 0.12, v: 0.95 }); this.sfx(`combo${Math.min(Math.max(combo, 1), COMBO)}`, { delay: 0.16, v: 0.85 }); }
  playHint() { this.sfx('hint'); }
  playWoodError() { this.sfx('err'); }
  playClear() { this.duck(0.35, 1.6); this.sfx('reward'); }
  // 판을 끝냈을 때의 짧은 축하 연주. stopParty로 언제든 부드럽게 끊는다
  playParty() { this.duck(0, 7.6); this.party = this.sfx('clear', { v: 0.95 }); }
  stopParty() {
    if (!this.party || !this.ctx) return;
    const t = this.ctx.currentTime; this.party.g.gain.setTargetAtTime(0, t, 0.12); this.party.s.stop(t + 0.7); this.party = null;
    this.bgmBus.gain.cancelScheduledValues(t); this.bgmBus.gain.setTargetAtTime(1, t + 0.2, 0.4);
  }
}
