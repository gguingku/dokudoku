// 게임에서 일어난 일을 캐릭터들의 반응·소리·연출로 바꾸는 층. 퍼즐 규칙과 점수는 건드리지 않는다.
import { BoardCast, Portrait, preloadCast, castStyle } from './cast.js';
import { pickEmote, iconSrc } from './emotes.js';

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
  // 안내역: 어떤 돌을 골라도 도토리가 맡는다
  guideToken() { return castStyle.guide || this.selectedToken; },
  setCastStyle(still, guide) { Object.assign(castStyle, { still, guide }); this.mascot?.setToken(this.guideToken()); },

  initCast() {
    preloadCast(['guide']);
    this.cast = new BoardCast(this.el.boardGrid);
    const stage = document.getElementById('gameStage');
    stage.classList.add('cast-on');

    // 트레이 위에 서 있는 안내역
    const m = document.createElement('div');
    m.className = 'mascot';
    m.innerHTML = '<div class="mascot-bubble" aria-live="polite"></div><button type="button" class="mascot-hit" aria-label="character"></button>';
    stage.appendChild(m);
    this.mascotEl = m;
    this.mascot = new Portrait(m, this.guideToken(), { fill: 0.62 });
    this.mascot.play('greet', 0.8);
    this.startMurmur();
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
    const mount = (img, key, act, id, piece = false) => {
      if (!img) return;
      const box = document.createElement('div');
      box.className = `modal-cast cast-${key}`;
      img.style.display = 'none';
      img.classList.add('cast-replaced');
      img.after(box);
      this.portraits[key] = { p: new Portrait(box, id || this.guideToken(), { fill: 0.68, piece }), act, fixed: id, box };
    };
    mount(this.el.clearMascot, 'clear', 'dance0');
    mount(document.querySelector('#welcomeModal .modal-acorn'), 'welcome', 'greet');
    mount(document.querySelector('#guideModal .modal-acorn'), 'guide', 'point');
    mount(document.querySelector('#speedModal .modal-acorn'), 'speed', 'dance1');
    mount(this.el.hintMascot, 'hint', 'point');
    const over = document.createElement('img');
    document.querySelector('#overModal .modal-card').prepend(over);
    mount(over, 'over', 'cry');
    mount(document.getElementById('rewardPreviewImg'), 'reward', 'dance2', '', true);
    mount(document.getElementById('inspectHeroImg'), 'inspect', 'greet', '', true);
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
    q.p.setToken(token || q.fixed || this.guideToken());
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
  // 말(캐릭터) 하나에게 감정 말풍선을 붙인다. 판이 시끄럽지 않게 한 번에 max개까지만
  emo(a, mood, delay = 0, life = 1.5, max = 3) {
    if (!a || (!a.emo && this.cast.talking >= max)) return;
    a.emote(pickEmote(mood, this.lang), delay, life);
  },
  // 안내역은 같은 말풍선 칸에 그림이나 짧은 말로
  mascotEmo(mood, delay = 0) {
    const b = this.mascotEl?.querySelector('.mascot-bubble'); const e = pickEmote(mood, this.lang);
    clearTimeout(this.emoTimer);
    this.emoTimer = setTimeout(() => {
      if (!b || this.el.coachBar.classList.contains('visible') || this.el.toast.classList.contains('show') || b.classList.contains('show')) return;
      if (e.icon) b.innerHTML = `<img src="${iconSrc(e.icon)}" alt="">`; else b.textContent = e.text;
      b.classList.add('show'); clearTimeout(this.sayTimer); this.sayTimer = setTimeout(() => b.classList.remove('show'), 1200);
    }, delay * 1000);
  },
  // 가만히 있어도 가끔 혼잣말을 한다
  startMurmur() {
    clearInterval(this.murmurTimer);
    this.murmurTimer = setInterval(() => {
      if (document.hidden || this.engine.cleared || this.engine.gameOver || document.querySelector('.modal.open')) return;
      if (this.asleep) { const z = this.cast.all.filter((a) => a.act === 'sleep'); if (z.length) this.emo(pick(z), 'sleep', 0, 2.4, 2); return; }
      if (this.cast.talking) return;
      const all = this.cast.all; const sq = this.cast.sq;
      if (sq && !sq.src && !sq.emo && Math.random() < 0.35) sq.emo = { ...pickEmote('squirrel', this.lang), t: 0, life: 1.6 };
      else if (all.length) this.emo(pick(all), this.engine.lives <= 1 ? 'nervous' : 'idle', 0, 2);
    }, 5200);
  },

  // ---- 장애물 ----
  tileAt(r, c) { return this.el.boardGrid.children[r * this.engine.size + c]?.firstElementChild; },
  onCastRock(r, c) {
    this.wakeCast();
    this.audio.sfx('rock', { v: 0.8, rate: 0.95 + Math.random() * 0.1 }); this.vibrate('tap');
    this.tileAt(r, c)?.querySelector('.obs-rock')?.animate([{ transform: 'none' }, { transform: 'translateX(-5%) rotate(-3deg)' }, { transform: 'translateX(5%) rotate(3deg)' }, { transform: 'translateX(-2%)' }, { transform: 'none' }], { duration: 300 });
    this.cast.chips(r, c, ['#A8A29C', '#8C857E', '#C9C3BC']); this.cast.look(r, c, 1.2); this.mascotLook(r, c);
    const [a] = this.cast.near(r, c); if (a) this.emo(a, 'rock', 0.12);
  },
  onCastIce(r, c, left) {
    this.wakeCast();
    this.cast.look(r, c, 1.3); this.mascotLook(r, c);
    const [a, b] = this.cast.near(r, c);
    if (left > 0) {
      this.audio.sfx('ice1', { v: 0.8, rate: 0.96 + Math.random() * 0.08 }); this.vibrate('tap'); this.cast.shards(r, c, 5);
      this.tileAt(r, c)?.querySelector('.obs-ice')?.animate([{ transform: 'scale(.92)' }, { transform: 'scale(1.05) rotate(1.5deg)' }, { transform: 'none' }], { duration: 200 });
      if (a) this.emo(a, 'cold', 0.12, 1.2);
    } else {
      this.audio.sfx('ice2', { v: 0.85 }); this.vibrate('place'); this.cast.shards(r, c, 18); this.cast.sparkle(r, c); this.cast.sparkle(r, c, 0.12);
      this.pressTile(r, c); if (a) { a.play('hop', 0.12); this.emo(a, 'melt', 0.15, 1.3); } if (b) b.play('gasp', 0.1);
    }
  },
  // 다람쥐를 톡 치면 후다닥, 도토리를 놓아도 딴 데로
  onCastSquirrel(shooed) {
    const sq = this.cast.sq; if (!sq) return;
    if (shooed || Math.random() < 0.55) { this.audio.sfx('squirrel', { v: 0.6, rate: 0.95 + Math.random() * 0.15 }); sq.emo = { ...pickEmote('squirrel', this.lang), t: -0.35, life: 1.5 }; }
    if (!shooed) return;
    this.vibrate('tap'); this.cast.look(sq.r, sq.c, 1.4); this.mascotLook(sq.r, sq.c);
    const [a] = this.cast.near(sq.r, sq.c); if (a) { a.play('gasp', 0.3); this.emo(a, 'chase', 0.4); } else this.mascotEmo('chase', 0.3);
  },

  hush() { this.mascotEl?.querySelector('.mascot-bubble').classList.remove('show'); },

  syncCast(sig) {
    if (!this.cast) return;
    this.cast.sync(this.engine, sig, this.selectedToken, this.justPlacedKey);
    this.mascot.setToken(this.guideToken());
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
    if (res.lineClear) for (const a of this.cast.all) if (a.r === r || a.c === c) { a.play('sing', 0.1); this.emo(a, 'sing', 0.1, 1.4, 2); }
    if (!res.lineClear && res.next === 1 && Math.random() < 0.12) this.emo(this.cast.near(r, c, 2.5)[0], 'curious', 0, 1.1, 1);
  },

  onCastPoke(r, c) {
    const act = this.cast?.poke(r, c);
    if (!act) return;
    this.resetIdleNudge();
    this.audio.sfx(act);
    this.vibrate('tap');
    const a = this.cast.at(r, c); this.emo(a, act === 'dizzy' ? 'dizzy' : act === 'flip' ? 'proud' : a.pokes >= 4 ? 'annoyed' : 'tickle', 0.05, 1.2, 9);
    if (act === 'flip') this.cast.burst(r, c, ['star', 'flower', 'heart'], 7, 0.1);
    if (act === 'dizzy') this.cast.burst(r, c, ['dizzy', 'star'], 6);
    if (act === 'flip') this.cast.ripple(r, c, 'gasp', 0.03);
  },

  onCastPlace(r, c, res) {
    if (!this.cast) return;
    this.wakeCast(true);
    this.cast.look(r, c, 1.4); this.mascotLook(r, c);
    setTimeout(() => this.pressTile(r, c), 130);
    if (res.cleared) return;
    const n = this.engine.size; const left = n - res.placed;
    const me = this.cast.at(r, c); for (const a of this.cast.all) if (a.emo?.t > 0.4) a.emo = null;
    this.emo(me, res.combo >= 5 ? 'fire' : res.combo >= 3 ? 'proud' : 'joy', 0.45, 1.4, 9);
    if (res.combo >= 3) this.cast.burst(r, c, res.combo >= 6 ? ['fire', 'star'] : res.combo >= 4 ? ['star', 'heart', 'sparkle'] : ['flower', 'clover', 'flower'], Math.min(10, 4 + res.combo), 0.3);
    if (res.combo >= 3) this.cast.ripple(r, c, 'hop', 0.06);
    else { const o = this.cast.all.filter((a) => a.r !== r || a.c !== c); if (o.length) { const p = pick(o); p.play('greet', 0.35); this.emo(p, 'hello', 0.85, 1.4); } }
    if (res.waveCells?.length) {
      const on = new Set(res.waveCells.map(([a, b]) => `${a},${b}`));
      for (const a of this.cast.all) if (on.has(`${a.r},${a.c}`) && (a.r !== r || a.c !== c)) { a.play('sing', 0.25); this.emo(a, 'sing', 0.6, 1.4, 3); }
      res.waveCells.forEach(([a, b], i) => { if (i % 2 === 0) this.cast.sparkle(a, b, 0.1 + (Math.abs(a - r) + Math.abs(b - c)) * 0.05); });
    }
    this.mascot.play(res.combo >= 5 ? 'flip' : res.combo >= 3 ? 'cheer' : pick(['hop', 'proud', 'cheer']), 0.2);
    if (left === 1) this.say('one'); else if (res.hitHalf) this.say('half'); else if (res.combo === 3 || res.combo >= 5) this.mascotEmo(res.combo >= 5 ? 'fire' : 'proud', 0.5);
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
    // 놀람 → 자리 주인은 발끈, 나머지는 갸웃
    for (const a of this.cast.all) a.emo = null;
    g.emote(pickEmote('shock', this.lang), 0.36, 0.95);
    if (hit.length) { this.emo(hit[0], 'angry', 0.85, 1.7); if (hit[1]) this.emo(hit[1], 'angry', 1.1, 1.5); this.cast.burst(hit[0].r, hit[0].c, ['boom', 'anger'], 4, 0.42); }
    const by = this.cast.near(r, c).filter((a) => !hit.includes(a)); if (by[0]) this.emo(by[0], res.reason === 'wrongCell' ? 'huh' : 'scared', 0.6, 1.4);
    if (!res.gameOver) setTimeout(() => { if (!this.engine.gameOver && !this.engine.cleared) this.emo(this.cast.near(r, c).find((a) => !a.emo), this.engine.lives === 1 ? 'nervous' : 'fluster', 0, 1.4); }, 2300);
    this.audio.sfx('err', { delay: 0.12 });
    this.audio.sfx('eek', { delay: 0.38, v: 0.8 });
    if (hit.length) this.audio.sfx('bump', { delay: 0.42, v: 0.7 });
    this.audio.sfx('poof', { delay: 1.3 });
    setTimeout(() => this.shakeBoard(), 130);
    this.mascot.play('gasp', 0.12); this.mascot.play(res.gameOver ? 'cry' : this.engine.lives === 1 ? 'nervous' : 'shy', 1.2);
    if (res.gameOver) { setTimeout(() => { if (this.engine.gameOver) { this.cast.all.forEach((a, i) => { a.play(i % 3 ? 'cry' : 'faint', i * 0.05); if (i % 2 === 0) this.emo(a, 'sad', 0.5 + i * 0.15, 2.2, 4); }); } }, 1050); setTimeout(() => { if (this.engine.gameOver) { this.audio.duck(0.15, 2.2); this.audio.sfx('over'); } }, 1500); } else if (this.engine.lives === 1) setTimeout(() => this.say('last', 2200), 2700);
  },

  shakeBoard() { const z = document.querySelector('.tray-zoom'); z.classList.remove('bonk'); void z.offsetWidth; z.classList.add('bonk'); },
  pressTile(r, c) {
    const t = this.el.boardGrid.children[r * this.engine.size + c]?.firstElementChild;
    if (!t) return;
    t.animate([{ transform: 'scale(1)' }, { transform: 'translate(1.5px,3px) scale(.93)' }, { transform: 'translate(0,-1px) scale(1.03)' }, { transform: 'scale(1)' }], { duration: 300, easing: 'ease-out' });
  },

  onCastUndo() { if (!this.cast) return; this.audio.sfx('poof', { v: 0.6 }); this.mascot.play('confused'); this.say('undo'); this.emo(pick(this.cast.all), 'fluster', 0.1, 1.3); },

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
    this.mascot.actor.stop(); this.cast.all.forEach((a) => { if (a.act === 'sleep' && !quiet) this.emo(a, 'wake', 0, 1.1); a.stop(); });
    if (!quiet) { this.mascot.play('gasp'); this.say('wake'); }
  },

  // 완성! 모두 만세 → 박자 맞춰 춤 → 결과창
  partyThen(done, ms = 2500) {
    this.hush(); this.asleep = false;
    this.cast.party(); this.mascot.actor.stop(); this.mascot.play('cheer', 0.2); this.mascot.play('dance0', 1.5);
    this.audio.playParty();
    this.cast.confetti(70);
    if (this.cast.sq) this.cast.sq.glad = true;
    // 너도나도 한마디씩: 처음에 셋, 춤출 때 다시 셋
    const crowd = this.cast.all.sort(() => Math.random() - 0.5); for (const a of crowd) a.emo = null;
    crowd.slice(0, 6).forEach((a, i) => { a.emote(pickEmote('cheer', this.lang), 0.35 + (i % 3) * 0.16 + (i > 2 ? 1.25 : 0), 1.15); this.cast.burst(a.r, a.c, ['star', 'flower', 'heart', 'confetti'], 4, 0.35 + i * 0.22); });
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
