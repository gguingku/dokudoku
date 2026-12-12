// 원목 보드게임 전용 ASMR 나무 효과음 엔진 (탁!, 똑!, 부드러운 마림바 화음)

export class WoodAudio {
  constructor() {
    this.enabled = true;
    this.ctx = null;
  }

  ensureCtx() {
    if (!this.enabled) return null;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  // 속이 찬 나무 블록을 가볍게 두드리는 '똑!' 소리 (X 음각 마킹용)
  playWoodTick() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(680, now);
    osc.frequency.exponentialRampToValueAtTime(290, now + 0.045);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.055);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  // 나무 도토리를 원목판에 올려놓는 '탁!' + 따뜻한 마림바 배음
  playAcornPlace(combo = 1) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const scale = [392.0, 440.0, 523.25, 587.33, 659.25, 783.99];
    const freq = scale[Math.min(combo - 1, scale.length - 1)];

    // 1) 물리적 원목 타격음 ('탁!')
    const knock = ctx.createOscillator();
    const kGain = ctx.createGain();
    knock.type = 'triangle';
    knock.frequency.setValueAtTime(420, now);
    knock.frequency.exponentialRampToValueAtTime(160, now + 0.035);
    kGain.gain.setValueAtTime(0.14, now);
    kGain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
    knock.connect(kGain);
    kGain.connect(ctx.destination);
    knock.start(now);
    knock.stop(now + 0.045);

    // 2) 따뜻한 마림바 나무 울림
    const marimba = ctx.createOscillator();
    const mGain = ctx.createGain();
    marimba.type = 'sine';
    marimba.frequency.setValueAtTime(freq, now + 0.01);
    mGain.gain.setValueAtTime(0.001, now + 0.01);
    mGain.gain.linearRampToValueAtTime(0.1, now + 0.02);
    mGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.32);
    marimba.connect(mGain);
    mGain.connect(ctx.destination);
    marimba.start(now + 0.01);
    marimba.stop(now + 0.34);
  }

  // 오답 시 둔탁한 나무 부딪힘 소리
  playWoodError() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    [195, 155].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + i * 0.085);
      gain.gain.setValueAtTime(0.09, now + i * 0.085);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.085 + 0.12);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.085);
      osc.stop(now + i * 0.085 + 0.13);
    });
  }

  // 클리어 시 경쾌한 실로폰/마림바 아르페지오
  playClear() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + i * 0.085);
      gain.gain.setValueAtTime(0.001, now + i * 0.085);
      gain.gain.linearRampToValueAtTime(0.1, now + i * 0.085 + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + i * 0.085 + 0.42);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.085);
      osc.stop(now + i * 0.085 + 0.45);
    });
  }
}
