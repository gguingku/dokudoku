// 게임에서 일어난 일을 캐릭터들의 반응·소리·연출로 바꾸는 층. 퍼즐 규칙과 점수는 건드리지 않는다.
import { BoardCast, Portrait, preloadCast } from './cast.js';

const pick = (a) => a[(Math.random() * a.length) | 0];
const LINES = {
  ko: {
    poke: ['헤헤, 간지러워요!', '또 눌러 볼래요?', '오늘도 반짝반짝!', '같이 풀어 봐요!'], dizzy: '어질어질~',
    wake: '앗, 안 졸았어요!', undo: '괜찮아요, 천천히요', last: '구슬이 하나 남았어요…', lost: '으앙… 다시 해 볼까요?', half: '벌써 절반이에요!', one: '이제 하나만 더!',
  },
  en: {
    poke: ['Hehe, that tickles!', 'Do it again?', 'Feeling polished!', "Let's solve this!"], dizzy: 'So dizzy~',
    wake: "I wasn't asleep!", undo: 'No rush, take your time', last: 'Only one bead left…', lost: 'Aww… try again?', half: 'Halfway there!', one: 'Just one more!',
  },
};

export const Reactions = {
  initCast() {
    preloadCast(this.selectedToken);
    this.cast = new BoardCast(this.el.boardGrid);
    const stage = document.getElementById('gameStage');
    stage.classList.add('cast-on');

    // 트레이 위에 서 있는 안내역
    const m = document.createElement('div');
    m.className = 'mascot';
    m.innerHTML = '<div class="mascot-bubble" aria-live="polite"></div><button type="button" class="mascot-hit" aria-label="character"></button>';
    stage.appendChild(m);
    this.mascotEl = m;
    this.mascot = new Portrait(m, this.selectedToken, { fill: 0.62 });
    this.mascot.play('greet', 0.8);
    m.querySelector('.mascot-hit').addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.resetIdleNudge();
      this.mascotPokes = Date.now() - (this.mascotPokeAt || 0) < 1300 ? (this.mascotPokes || 0) + 1 : 1;
      this.mascotPokeAt = Date.now();
      const act = this.mascotPokes >= 6 ? 'dizzy' : this.mascotPokes === 3 ? 'flip' : 'giggle';
      if (this.mascotPokes >= 6) this.mascotPokes = 0;
      this.mascot.play(act);
      this.audio.sfx(act);
      this.vibrate('tap');
      this.say(act === 'dizzy' ? 'dizzy' : 'poke');
    });

    // 창마다 있던 멈춘 그림을 살아 있는 캐릭터로
    this.portraits = {};
    const mount = (img, key, act, id) => {
      if (!img) return;
      const box = document.createElement('div');
      box.className = `modal-cast cast-${key}`;
      img.style.display = 'none';
      img.classList.add('cast-replaced');
      img.after(box);
      this.portraits[key] = { p: new Portrait(box, id || this.selectedToken, { fill: 0.68 }), act, fixed: id, box };
    };
    mount(this.el.clearMascot, 'clear', 'dance0');
    mount(document.querySelector('#welcomeModal .modal-acorn'), 'welcome', 'greet');
    mount(document.querySelector('#guideModal .modal-acorn'), 'guide', 'point');
    mount(document.querySelector('#speedModal .modal-acorn'), 'speed', 'dance1', 'hedgehog');
    mount(this.el.hintMascot, 'hint', 'point');
    const over = document.createElement('img');
    document.querySelector('#overModal .modal-card').prepend(over);
    mount(over, 'over', 'cry');
    mount(document.getElementById('rewardPreviewImg'), 'reward', 'dance2');
    mount(document.getElementById('inspectHeroImg'), 'inspect', 'greet');
    // 창이 열리는 순간 그 창의 캐릭터가 연기를 시작한다
    const watch = (sel, key) => {
      const el = document.querySelector(sel);
      if (!el || !this.portraits[key]) return;
      let was = false;
      new MutationObserver(() => {
        const on = el.classList.contains('open');
        if (on && !was) this.act(key);
        was = on;
      }).observe(el, { attributes: true, attributeFilter: ['class'] });
    };
    watch('#clearModal', 'clear'); watch('#welcomeModal', 'welcome'); watch('#guideModal', 'guide'); watch('#speedModal', 'speed'); watch('#hintSpotlight', 'hint'); watch('#overModal', 'over');

    // 축하 장면은 화면을 누르면 바로 넘어간다
    stage.addEventListener('pointerdown', () => { if (this.partySkip) this.partySkip(); }, true);
  },

  act(key, token, act) {
    const q = this.portraits?.[key];
    if (!q) return;
    q.p.setToken(token || q.fixed || this.selectedToken);
    const a = q.p.actor;
    a.stop(); a.setNow('scale', 0.5); a.idleOn = true; a.mood = 'calm';
    a.play(act || q.act);
  },

  // 보상·진열장 창: 말이면 캐릭터로, 트레이면 그림으로
  showHero(key, imgEl, kind, id, act) {
    const q = this.portraits?.[key];
    if (!q) return;
    const live = kind === 'token';
    q.box.style.display = live ? 'block' : 'none';
    q.box.style.filter = '';
    imgEl.style.display = live || !kind ? 'none' : 'block';
    if (live) this.act(key, id, act);
  },

  say(key, ms = 1700) {
    const L = LINES[this.lang] || LINES.ko;
    const b = this.mascotEl?.querySelector('.mascot-bubble');
    if (!b || !L[key] || this.el.coachBar.classList.contains('visible')) return;
    b.textContent = Array.isArray(L[key]) ? pick(L[key]) : L[key];
    b.classList.add('show');
    clearTimeout(this.sayTimer);
    this.sayTimer = setTimeout(() => b.classList.remove('show'), ms);
  },
  hush() { this.mascotEl?.querySelector('.mascot-bubble').classList.remove('show'); },

  syncCast(sig) {
    if (!this.cast) return;
    this.cast.sync(this.engine, sig, this.selectedToken, this.justPlacedKey);
    this.mascot.setToken(this.selectedToken);
    const mood = this.engine.cleared ? 'hyped' : this.engine.lives <= 1 ? 'nervous' : this.engine.combo >= 4 ? 'hyped' : 'calm';
    if (mood !== this.castMood) { this.castMood = mood; this.mascot.actor.mood = mood; }
    this.cast.mood(mood);
    const winter = [11, 0, 1].includes(new Date().getMonth());
    this.audio.setTrack(this.speedMode ? 'speed' : winter ? 'winter' : 'main');
  },

  mascotLook(r, c) {
    if (!this.mascot || !this.mascotEl) return;
    const t = this.el.boardGrid.children[r * this.engine.size + c];
    if (!t) return;
    const a = t.getBoundingClientRect(); const b = this.mascotEl.getBoundingClientRect(); const m = this.mascot.actor;
    m.lookAt(m.cx + (a.left + a.width / 2 - b.left - b.width / 2) * 0.8, m.cy + (a.top - b.bottom), 1.4);
  },

  onCastMark(r, c, res) {
    if (!this.cast) return;
    this.wakeCast();
    this.cast.look(r, c, 1.1); this.mascotLook(r, c);
    if (res.next === 1) this.cast.chips(r, c, ['#E9D2AC', '#D3AE7C', '#F6E8CD']);
    if (res.lineClear) for (const a of this.cast.all) if (a.r === r || a.c === c) a.play('sing', 0.1);
  },

  onCastPoke(r, c) {
    const act = this.cast?.poke(r, c);
    if (!act) return;
    this.resetIdleNudge();
    this.audio.sfx(act);
    this.vibrate('tap');
    if (act === 'flip') this.cast.ripple(r, c, 'gasp', 0.03);
  },

  onCastPlace(r, c, res) {
    if (!this.cast) return;
    this.wakeCast(true);
    this.cast.look(r, c, 1.4); this.mascotLook(r, c);
    setTimeout(() => this.pressTile(r, c), 130);
    if (res.cleared) return;
    const n = this.engine.size; const left = n - res.placed;
    if (res.combo >= 3) this.cast.ripple(r, c, 'hop', 0.06);
    else { const o = this.cast.all.filter((a) => a.r !== r || a.c !== c); if (o.length) pick(o).play('greet', 0.35); }
    if (res.waveCells?.length) {
      const on = new Set(res.waveCells.map(([a, b]) => `${a},${b}`));
      for (const a of this.cast.all) if (on.has(`${a.r},${a.c}`) && (a.r !== r || a.c !== c)) a.play('sing', 0.25);
      res.waveCells.forEach(([a, b], i) => { if (i % 2 === 0) this.cast.sparkle(a, b, 0.1 + (Math.abs(a - r) + Math.abs(b - c)) * 0.05); });
    }
    this.mascot.play(res.combo >= 5 ? 'flip' : res.combo >= 3 ? 'cheer' : pick(['hop', 'proud', 'cheer']), 0.2);
    if (left === 1) this.say('one'); else if (res.hitHalf) this.say('half');
  },

  // 틀렸을 때: 떨어짐 → 부딪힘 → 다 같이 놀람 → 퐁. 말풍선은 놀라는 순간에 맞춘다
  onCastMistake(r, c, res) {
    if (!this.cast) return;
    this.wakeCast(true);
    const reg = this.engine.regions[r][c]; const hit = [];
    for (const a of this.cast.all) {
      const byRow = a.r === r; const byCol = a.c === c; const adj = Math.abs(a.r - r) <= 1 && Math.abs(a.c - c) <= 1;
      const same = res.reason === 'conflictReg' && this.engine.regions[a.r][a.c] === reg;
      if (res.reason !== 'wrongCell' && (byRow || byCol || adj || same)) hit.push(a);
    }
    const g = this.cast.ghost(r, c, this.selectedToken);
    this.cast.look(r, c, 1.8); this.mascotLook(r, c);
    if (hit.length) g.lookAt(hit[0].cx, hit[0].cy, 1.5);
    for (const a of this.cast.all) { a.stop(); a.play(hit.includes(a) ? 'bumped' : res.reason === 'wrongCell' ? 'confused' : 'gasp', hit.includes(a) ? 0.1 : 0.35); }
    this.audio.sfx('err', { delay: 0.12 });
    this.audio.sfx('eek', { delay: 0.38, v: 0.8 });
    if (hit.length) this.audio.sfx('bump', { delay: 0.42, v: 0.7 });
    this.audio.sfx('poof', { delay: 1.3 });
    setTimeout(() => this.shakeBoard(), 130);
    this.mascot.play('gasp', 0.12); this.mascot.play(res.gameOver ? 'cry' : this.engine.lives === 1 ? 'nervous' : 'shy', 1.2);
    if (res.gameOver) { setTimeout(() => { if (this.engine.gameOver) { this.cast.all.forEach((a, i) => a.play(i % 3 ? 'cry' : 'faint', i * 0.05)); } }, 1050); setTimeout(() => { if (this.engine.gameOver) { this.audio.duck(0.15, 2.2); this.audio.sfx('over'); } }, 1500); } else if (this.engine.lives === 1) setTimeout(() => this.say('last', 2200), 2700);
  },

  shakeBoard() { const z = document.querySelector('.tray-zoom'); z.classList.remove('bonk'); void z.offsetWidth; z.classList.add('bonk'); },
  pressTile(r, c) {
    const t = this.el.boardGrid.children[r * this.engine.size + c]?.firstElementChild;
    if (!t) return;
    t.animate([{ transform: 'scale(1)' }, { transform: 'translate(1.5px,3px) scale(.93)' }, { transform: 'translate(0,-1px) scale(1.03)' }, { transform: 'scale(1)' }], { duration: 300, easing: 'ease-out' });
  },

  onCastUndo() { if (!this.cast) return; this.audio.sfx('poof', { v: 0.6 }); this.mascot.play('confused'); this.say('undo'); },

  // 한참 가만히 있으면 꾸벅꾸벅, 건드리면 화들짝
  dozeCast() {
    if (!this.cast || this.engine.cleared || this.engine.gameOver || document.querySelector('.modal.open')) return;
    this.asleep = true;
    this.mascot.play('sleep'); this.audio.sfx('sleepy', { v: 0.6 });
    this.cast.all.forEach((a, i) => { if (i % 2 === 0) a.play('sleep', i * 0.3); });
  },
  wakeCast(quiet = false) {
    if (!this.asleep) return;
    this.asleep = false;
    this.mascot.actor.stop(); this.cast.all.forEach((a) => a.stop());
    if (!quiet) { this.mascot.play('gasp'); this.say('wake'); }
  },

  // 완성! 모두 만세 → 박자 맞춰 춤 → 결과창
  partyThen(done, ms = 2500) {
    this.hush(); this.asleep = false;
    this.cast.party(); this.mascot.actor.stop(); this.mascot.play('cheer', 0.2); this.mascot.play('dance0', 1.5);
    this.audio.playParty();
    this.cast.confetti(70);
    const more = setTimeout(() => this.cast.confetti(50), 1150);
    this.showComboBanner(this.t('clearCheer') || (this.lang === 'ko' ? '모두 제자리!' : 'All in place!'), true);
    const eng = this.engine.puzzle; let fired = false; const t0 = Date.now();
    const go = () => {
      if (fired) return;
      fired = true; clearTimeout(timer); clearTimeout(more); this.partySkip = null;
      if (this.engine.puzzle === eng && this.engine.cleared) done(); else this.audio.stopParty();
    };
    const timer = setTimeout(go, ms);
    this.partySkip = () => { if (Date.now() - t0 > 700) go(); };
  },
  endParty() { this.audio.stopParty(); this.mascot?.actor.stop(); },

  // 결과창: 별이 하나씩 찍히고 점수가 올라간다
  stampStars(n) {
    let box = document.getElementById('clearStars');
    if (!box) {
      box = document.createElement('div'); box.id = 'clearStars'; box.className = 'clear-stars';
      box.innerHTML = '<span></span><span></span><span></span>';
      this.el.clearTitle.before(box);
    }
    box.style.display = '';
    [...box.children].forEach((s, i) => {
      s.className = ''; s.innerHTML = '<img src="assets/star_gold.png" alt="">';
      if (i < n) setTimeout(() => { if (!this.engine.cleared) return; s.classList.add('on'); this.audio.sfx(`star${i + 1}`, { v: 0.9 }); this.vibrate('tap'); }, 260 + i * 270);
    });
    const a = this.portraits.clear.p.actor;
    if (n === 3) a.play('flip', 1.0);
    a.queue.push(['dance0', a.time + (n === 3 ? 2 : 0.1)]);
  },
  hideStars() { const b = document.getElementById('clearStars'); if (b) b.style.display = 'none'; },
};
