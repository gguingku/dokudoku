// 원목 보드게임 전용 다채로운 ASMR 효과음 + 잔잔한 오르골 배경음 엔진

export class WoodAudio {
  constructor() {
    this.enabled = true;
    this.bgmEnabled = true;
    this.isBackgrounded = false;
    this.ctx = null;
    this.bgmTimer = null;
    this.bgmStep = 0;
    this._bindLifecycle();
  }

  _bindLifecycle() {
    const onHide = () => this.pauseAll();
    const onShow = () => this.resumeAll();
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) onHide();
      else onShow();
    });
    window.addEventListener('pagehide', onHide);
    window.addEventListener('blur', onHide);
    window.addEventListener('focus', onShow);
    // 안드로이드 네이티브 onPause / onStop / onResume에서 직접 호출하는 전역 훅
    window.__onAppPause = onHide;
    window.__onAppResume = onShow;
  }

  pauseAll() {
    this.isBackgrounded = true;
    this.stopBgm();
    if (this.ctx && this.ctx.state === 'running') {
      this.ctx.suspend().catch(() => {});
    }
  }

  resumeAll() {
    this.isBackgrounded = false;
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (this.bgmEnabled && this.ctx) {
      this.startBgmIfNeeded();
    }
  }

  ensureCtx() {
    if (this.isBackgrounded) return null;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  // 첫 사용자 터치 후 잔잔한 칼림바/피아노 오르골 BGM 자동 시작
  startBgmIfNeeded() {
    if (!this.bgmEnabled || this.isBackgrounded || this.bgmTimer) return;
    const melody = [
      261.63, 329.63, 392.0, 523.25,
      293.66, 349.23, 440.0, 523.25,
      246.94, 329.63, 392.0, 493.88,
      220.0, 261.63, 329.63, 392.0,
    ];
    this.bgmTimer = setInterval(() => {
      if (!this.bgmEnabled || this.isBackgrounded || document.hidden || !this.ctx || this.ctx.state !== 'running') return;
      const freq = melody[this.bgmStep % melody.length];
      this.bgmStep++;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.0005, now);
      gain.gain.linearRampToValueAtTime(0.022, now + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0005, now + 1.15);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 1.2);
    }, 950);
  }

  stopBgm() {
    if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  // 보드 시작 시 파도처럼 펼쳐지는 경쾌한 '포로로록!' 실로폰 스윕
  playBoardReveal() {
    if (!this.enabled) return;
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    [392, 440, 523.25, 587.33, 659.25].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + i * 0.045);
      g.gain.setValueAtTime(0.001, now + i * 0.045);
      g.gain.linearRampToValueAtTime(0.055, now + i * 0.045 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0008, now + i * 0.045 + 0.16);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now + i * 0.045);
      osc.stop(now + i * 0.045 + 0.18);
    });
  }

  // 한 줄·색 구역이 동시에 완성될 때 황금 물결 화음 (재미요소 A)
  playGoldenWaveChord() {
    if (!this.enabled) return;
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + i * 0.052);
      g.gain.setValueAtTime(0.001, now + i * 0.052);
      g.gain.linearRampToValueAtTime(0.068, now + i * 0.052 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0008, now + i * 0.052 + 0.28);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now + i * 0.052);
      osc.stop(now + i * 0.052 + 0.3);
    });
  }

  // 한 줄/열/구역 X 정리가 깔끔히 끝났을 때 경쾌한 '딩동!' Clear 효과음
  playLineClear() {
    if (!this.enabled) return;
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    [783.99, 1046.5].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + i * 0.06);
      g.gain.setValueAtTime(0.001, now + i * 0.06);
      g.gain.linearRampToValueAtTime(0.075, now + i * 0.06 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0008, now + i * 0.06 + 0.24);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now + i * 0.06);
      osc.stop(now + i * 0.06 + 0.26);
    });
  }

  // 원목 버튼 누르는 경쾌한 '딸깍' 소리
  playButtonClick() {
    if (!this.enabled) return;
    const ctx = this.ensureCtx();
    if (!ctx) return;
    this.startBgmIfNeeded();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.032);
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.038);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.04);
  }

  // X 표시 긋기 '똑·똑·똑' (드래그 연속 시 음높이가 미세하게 올라가며 손맛 극대화)
  playWoodTick(streak = 0) {
    if (!this.enabled) return;
    const ctx = this.ensureCtx();
    if (!ctx) return;
    this.startBgmIfNeeded();
    const now = ctx.currentTime;
    const pitchBoost = Math.min(streak, 8) * 32;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(640 + pitchBoost, now);
    osc.frequency.exponentialRampToValueAtTime(280 + pitchBoost * 0.4, now + 0.045);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.055);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  // X 지우기 (부드럽고 낮은 원목 소리)
  playUnmark() {
    if (!this.enabled) return;
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(210, now + 0.05);
    gain.gain.setValueAtTime(0.07, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  // 나무 도토리 배치 '탁!' + 콤보에 따라 상승하는 따뜻한 마림바 2화음
  playAcornPlace(combo = 1) {
    if (!this.enabled) return;
    const ctx = this.ensureCtx();
    if (!ctx) return;
    this.startBgmIfNeeded();
    const now = ctx.currentTime;
    const scale = [392.0, 440.0, 523.25, 587.33, 659.25, 783.99];
    const freq = scale[Math.min(combo - 1, scale.length - 1)];

    // 물리적 나무 타격 '탁!'
    const knock = ctx.createOscillator();
    const kGain = ctx.createGain();
    knock.type = 'triangle';
    knock.frequency.setValueAtTime(440, now);
    knock.frequency.exponentialRampToValueAtTime(155, now + 0.036);
    kGain.gain.setValueAtTime(0.15, now);
    kGain.gain.exponentialRampToValueAtTime(0.001, now + 0.042);
    knock.connect(kGain);
    kGain.connect(ctx.destination);
    knock.start(now);
    knock.stop(now + 0.045);

    // 마림바 화음 (근음 + 5도 배음)
    [freq, freq * 1.498].forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + 0.012 + idx * 0.03);
      g.gain.setValueAtTime(0.001, now + 0.012 + idx * 0.03);
      g.gain.linearRampToValueAtTime(idx === 0 ? 0.11 : 0.055, now + 0.025 + idx * 0.03);
      g.gain.exponentialRampToValueAtTime(0.0008, now + 0.36 + idx * 0.05);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now + 0.012 + idx * 0.03);
      osc.stop(now + 0.42 + idx * 0.05);
    });
  }

  // 힌트 알림 맑은 나무 종소리
  playHint() {
    if (!this.enabled) return;
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    [659.25, 987.77].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + i * 0.07);
      g.gain.setValueAtTime(0.001, now + i * 0.07);
      g.gain.linearRampToValueAtTime(0.08, now + i * 0.07 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0008, now + i * 0.07 + 0.3);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now + i * 0.07);
      osc.stop(now + i * 0.07 + 0.32);
    });
  }

  // 오답 시 둔탁한 나무 충돌 + 구슬 굴러가는 소리
  playWoodError() {
    if (!this.enabled) return;
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    [195, 148, 122].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + i * 0.075);
      gain.gain.setValueAtTime(0.095 - i * 0.02, now + i * 0.075);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.075 + 0.11);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.075);
      osc.stop(now + i * 0.075 + 0.12);
    });
  }

  // 클리어 팡파르 (따뜻한 마림바 5음 아르페지오)
  playClear() {
    if (!this.enabled) return;
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99, 987.77, 1046.5].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + i * 0.08);
      gain.gain.setValueAtTime(0.001, now + i * 0.08);
      gain.gain.linearRampToValueAtTime(0.11, now + i * 0.08 + 0.014);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + i * 0.08 + 0.48);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.08);
      osc.stop(now + i * 0.08 + 0.5);
    });
  }
}
