// 새 단서(숫자 버섯 · 짝씨앗)와 방해꾼(너구리 도둑 · 다람쥐의 주문 · 성난 말벌집), 원목 보호막의 그림과 반응

const O = 'assets/obs/';
const pic = (f, cls) => `<img class="${cls}" src="${O}${f}.webp" alt="" />`;
const capImg = (n, cls = '') => `<img class="cap-img" src="${O}mushroom.webp" alt="" /><b class="cap-num ${cls}">${n}</b>`;
const seedImg = (cls = '') => pic('seedling', `seed-img ${cls}`);
const ROPE = ['#8E3B62', '#2F6E5A', '#3F5FA0'];

const TXT = {
  ko: {
    capT: '새 단서 · 숫자 버섯!', capD: '버섯에 적힌 숫자는 버섯을 둘러싼 8칸 안에 있는 도토리 수예요. 0이면 둘레가 모두 ×예요. 버섯을 누르면 둘레 8칸이 반짝여요.',
    seedT: '새 단서 · 짝씨앗!', seedD: '끈으로 묶인 새싹 두 칸 가운데 딱 한 곳에만 도토리가 자라요. 한쪽이 ×라면 다른 쪽이 정답이에요!',
    coonT: '새 방해꾼 · 너구리 도둑!', coonD: '도토리를 하나 놓을 때마다 너구리가 발자국을 따라 한 칸씩 움직여요. 가는 길에 도토리가 있으면 훔쳐 가요! 발자국의 숫자는 몇 번 뒤에 오는지예요. 지나간 다음에 놓으면 안전해요.',
    orderT: '새 방해꾼 · 다람쥐의 주문!', orderD: '다람쥐가 받을 색을 정해 줘요. 위쪽에서 반짝이는 색에만 도토리를 놓을 수 있고, 하나를 채우면 다음 색이 열려요. ×는 어디든 표시할 수 있어요.',
    hiveT: '새 방해꾼 · 성난 말벌집!', hiveD: '다른 색에 도토리를 놓을 때마다 벌 숫자가 하나씩 줄어요. 0이 되면 쏘여서 구슬을 하나 잃어요! 노란 테두리가 있는 색을 먼저 채우면 벌이 잠잠해져요.',
    shieldT: '새 아이템 · 원목 보호막!', shieldD: '구슬 옆 방패를 누르면 이 판에서 실수나 벌침을 한 번 막아 줘요. 어려워 보이는 판에서 아껴 써 보세요.',
    capTip: '둘레 8칸에 도토리 {n}개 (지금 {k}개)', coonTip: '너구리가 앉아 있어요. 다른 칸에 먼저 놓아 주세요!', refuse: '다람쥐가 아직 이 색은 안 받는대요!',
    stolen: '너구리가 도토리를 훔쳐 갔어요! 다시 놓아 주세요', coonLeft: '너구리가 숲으로 돌아갔어요', sting: '벌에 쏘였어요! 구슬을 하나 잃었어요', guarded: '보호막이 막아 줬어요!', calm: '벌이 잠잠해졌어요!',
    shieldOn: '보호막 켜짐! 한 번은 막아 줘요', shieldNone: '이 판에서는 이미 썼어요', shieldAlready: '보호막이 이미 켜져 있어요',
    askHint: '힌트 볼래요?', askAd: '광고 보고 힌트 받을래요?', codexMenu: '장애물 도감 보기', shieldAd: '보호막을 다 썼어요. 짧은 광고를 보고 1개를 받을까요?',
    yum: '냠!', heh: '히히', mine: '내 거!',
    h_cap: '숫자 버섯의 둘레를 세어 보면 이 칸이 정답이에요!', h_seed: '짝씨앗의 한쪽이 ×라서 다른 쪽인 이 칸이 정답이에요!', h_subset: '겹치는 자리를 빼고 나면 이 칸만 남아요!', h_deduce: '이 칸을 비우면 다른 곳이 막혀요. 그래서 여기가 정답이에요!', h_hive: '벌이 곧 터져요! 벌집 색의 정답인 이 칸부터 채워요!',
  },
  en: {
    capT: 'New Clue · Number Mushroom!', capD: 'The number tells how many acorns sit in the 8 squares around the mushroom. With 0, cross them all out. Tap a mushroom to light up its squares.',
    seedT: 'New Clue · Seed Pair!', seedD: 'Two sprouts tied by a string: exactly one of them holds an acorn. If one is ×, the other is the answer!',
    coonT: 'New Trouble · Raccoon Thief!', coonD: 'Each time you place an acorn, the raccoon takes one step along its tracks and steals any acorn it reaches. The numbers show how many turns until it arrives. Wait until it has passed!',
    orderT: "New Trouble · Squirrel's Orders!", orderD: 'The squirrel decides which colors it takes. Acorns only go on the glowing colors at the top. Fill one to open the next. You can still mark × anywhere.',
    hiveT: 'New Trouble · Angry Hornets!', hiveD: 'Every acorn placed on another color lowers the number on the hive. At 0 you get stung and lose a bead! Fill the color with the golden border first to calm them.',
    shieldT: 'New Item · Wooden Shield!', shieldD: 'Tap the shield next to the beads to block one mistake or sting on this board.',
    capTip: '{n} acorns around it ({k} so far)', coonTip: 'The raccoon is sitting here. Place another one first!', refuse: "The squirrel isn't taking this color yet!",
    stolen: 'The raccoon stole an acorn! Place it again', coonLeft: 'The raccoon went back to the woods', sting: 'Stung! You lost a bead', guarded: 'The shield blocked it!', calm: 'The hornets calmed down!',
    shieldOn: 'Shield up! It blocks one hit', shieldNone: 'Already used on this board', shieldAlready: 'The shield is already up',
    askHint: 'Need a hint?', askAd: 'Watch an ad for hints?', codexMenu: 'Open the forest guide', shieldAd: 'Out of shields. Watch a short ad to get 1 more?',
    yum: 'Yum!', heh: 'Hehe', mine: 'Mine!',
    h_cap: 'Count around the mushroom and this square is the answer!', h_seed: 'One sprout is ×, so its partner is the answer!', h_subset: 'Remove the overlapping squares and only this one is left!', h_deduce: 'Leaving this empty would block another spot, so it goes here!', h_hive: 'The hornets are about to sting! Fill the hive color here first!',
  },
};

const M9 = ['dc-sage', 'dc-sage', 'dc-peach', 'dc-sage', 'dc-sky', 'dc-peach', 'dc-sky', 'dc-sky', 'dc-peach'];
const coonDemo = (at, steps) => ({ [at]: pic('raccoon', 'demo-foe'), ...Object.fromEntries(steps.map((i, k) => [i, `<span class="demo-step">${k + 1}</span>`])) });
const beeDemo = (n) => ({ 6: `${pic('bee', 'demo-bee')}<b class="demo-count">${n}</b>` });
export const FOE_DEMOS = {
  cap: { cols: 3, colors: ['dc-sage', 'dc-sage', 'dc-peach', 'dc-sage', 'dc-rune', 'dc-peach', 'dc-sky', 'dc-sky', 'dc-peach'], ex: { 4: capImg(1) }, steps: [{ x: [], a: [], glow: [] }, { x: [], a: [], glow: [0, 1, 2, 3, 5, 6, 7, 8] }, { x: [], a: [2], glow: [] }, { x: [0, 1, 3, 5, 6, 7, 8], a: [2], glow: [] }] },
  seed: { cols: 3, colors: M9, rope: 1, ex: { 3: seedImg('corner'), 2: seedImg('corner') }, steps: [{ x: [], a: [], glow: [2, 3] }, { x: [3], a: [], glow: [] }, { x: [3], a: [], glow: [2] }, { x: [3], a: [2], glow: [] }] },
  coon: { cols: 3, colors: M9, steps: [{ x: [], a: [1], glow: [], ex: coonDemo(0, [1, 2]) }, { x: [], a: [1], glow: [8], ex: coonDemo(0, [1, 2]), tap: 8 }, { x: [], a: [8], glow: [1], ex: coonDemo(1, [2]) }, { x: [], a: [8], glow: [], ex: coonDemo(1, [2]) }] },
  order: { cols: 3, colors: M9, steps: [{ x: [], a: [], glow: [], dim: [2, 4, 5, 6, 7, 8] }, { x: [], a: [0], glow: [], dim: [2, 5, 8] }, { x: [], a: [0, 7], glow: [], dim: [] }, { x: [], a: [0, 7, 5], glow: [], dim: [] }] },
  hive: { cols: 3, colors: M9, steps: [{ x: [], a: [], glow: [], ex: beeDemo(2) }, { x: [], a: [0], glow: [], ex: beeDemo(1) }, { x: [], a: [0], glow: [7], ex: beeDemo(1), tap: 7 }, { x: [], a: [0, 7], glow: [] }] },
};
export const DEMO_ROPE = '<svg class="demo-rope" viewBox="0 0 300 300"><path d="M62,142 Q130,40 262,42" stroke="#FFF6E2" stroke-width="13"/><path d="M62,142 Q130,40 262,42" stroke="#8E3B62" stroke-width="8"/><path d="M62,142 Q130,40 262,42" stroke="#FFF6E2" stroke-width="3" stroke-dasharray="4 9"/></svg>';
const GUIDES = [
  [(p) => p.clues?.some((q) => q[0] === 'cap'), 'cap'], [(p) => p.clues?.some((q) => q[0] === 'seed'), 'seed'],
  [(p) => p.coon, 'coon'], [(p) => p.orders, 'order'], [(p) => p.hive !== undefined, 'hive'], [(p) => p.id >= 3, 'shield'],
];
const SEEN = 'dokudoku_taste_seen';

export const Foes = {
  ft(k) { return TXT[this.lang][k]; },

  // 아직 설명을 안 본 새 규칙이 있으면 설명 창을 연다
  showFoeGuide(pz) {
    let seen = []; try { seen = JSON.parse(localStorage.getItem(SEEN)) || []; } catch { /* 저장이 막힌 브라우저 */ }
    const g = GUIDES.find(([on, k]) => on(pz) && !seen.includes(k)); if (!g) return false;
    const k = g[1]; try { localStorage.setItem(SEEN, JSON.stringify([...seen, k])); } catch { /* 무시 */ }
    if (k === 'shield') { this.openSimpleGuide(this.ft('shieldT'), this.ft('shieldD')); this.el.guideBody.insertAdjacentHTML('afterbegin', `<div class="shield-show">${pic('shield', '')}</div>`); } else this.openDemoGuide(k, this.ft(`${k}T`), this.ft(`${k}D`));
    return true;
  },

  // 단계 고르기 화면에 보여 줄 그림
  stageMarks(p) {
    const s = []; const add = (f) => s.push(`<img src="${f}" alt="" />`);
    if (p.coon) add(`${O}raccoon.webp`); if (p.orders) add(`${O}squirrel.webp`); if (p.hive !== undefined) add(`${O}bee.webp`);
    if (p.clues?.some((q) => q[0] === 'cap')) add(`${O}mushroom.webp`); if (p.clues?.some((q) => q[0] === 'seed')) add(`${O}seedling.webp`);
    if (p.blocked.length > (p.clues || []).filter((q) => q[0] === 'cap').length) add(`${O}rock1.webp`);
    if (p.compasses.length) s.push('<i>➜</i>'); if (p.regTargets.includes(2)) s.push('<i>×2</i>');
    return s.join('');
  },

  initFoes() {
    const b = document.createElement('button'); b.type = 'button'; b.id = 'btnShield'; b.className = 'shield-key'; b.setAttribute('aria-label', 'shield'); b.innerHTML = pic('shield', '');
    document.querySelector('.tray-zoom').appendChild(b); this.el.btnShield = b;
    this.el.shieldBadge = Object.assign(document.createElement('span'), { className: 'hint-badge' }); b.appendChild(this.el.shieldBadge);
    b.addEventListener('click', () => {
      const e = this.engine; if (e.cleared || e.gameOver) return; this.resetIdleNudge();
      if (this.shieldUsed) { this.audio.playButtonClick(); this.showToast(this.ft(e.shielded ? 'shieldAlready' : 'shieldNone')); return; }
      if (this.shields <= 0) {
        this.audio.playButtonClick(); this.openWoodConfirm(this.ft('shieldAd'), () => this.requestRewardedAd('refill_shield', () => { this.shields += 1; this.saveProgress(); this.renderItemBadges(); this.audio.playClear(); this.showToast(this.t('adRefillDone')); }), true); return;
      }
      this.shields -= 1; this.saveProgress(); this.renderItemBadges();
      this.shieldUsed = true; e.shielded = true; this.audio.playGoldenWaveChord(); this.vibrate('place'); this.showToast(this.ft('shieldOn')); this.mascot.play('proud'); this.renderShield();
    });
    const rope = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); rope.setAttribute('class', 'rope-layer'); this.el.boardGrid.after(rope); this.ropeEl = rope;
  },
  renderShield() {
    const b = this.el.btnShield; if (!b) return; const on = this.engine.shielded;
    b.style.display = this.tutorialMode || this.speedMode ? 'none' : ''; b.classList.toggle('on', on); b.classList.toggle('used', Boolean(this.shieldUsed) && !on);
    document.querySelector('.tray-zoom').classList.toggle('shielded', on);
  },

  // 판을 다시 그린 뒤 단서와 방해꾼을 얹는다
  drawFoes() {
    const e = this.engine; const n = e.size; const tile = (x) => this.el.boardGrid.children[x]?.firstElementChild;
    const at = (x) => e.grid[Math.floor(x / n)][x % n]; const add = (x, h) => tile(x)?.insertAdjacentHTML('beforeend', h);
    let ropes = ''; let pair = 0;
    for (const [k, x, near, t] of e.clues) {
      if (k === 'cap') {
        const have = near.filter((y) => at(y) === 2).length; const el = tile(x);
        el.querySelector('.obs-rock')?.remove(); el.classList.remove('rock-tile'); el.classList.add('cap-tile'); add(x, capImg(t, have === t && t > 0 ? 'ok' : ''));
      } else {
        const c = ROPE[pair++ % ROPE.length]; const y = near[0];
        for (const z of [x, y]) { add(z, seedImg(at(z) ? 'corner' : '')); if (!at(z)) tile(z).querySelector('.carved-pat')?.remove(); }
        // 둘 중 하나에 도토리가 놓이면 할 일을 다 한 끈은 사라진다
        if (at(x) === 2 || at(y) === 2) continue;
        const P = (z) => [(z % n) * 100 + 50, Math.floor(z / n) * 100 + 64]; const [a, b] = [P(x), P(y)]; const dx = b[0] - a[0]; const dy = b[1] - a[1]; const L = Math.hypot(dx, dy);
        const d = `M${a} Q${(a[0] + b[0]) / 2 - (dy / L) * 34},${(a[1] + b[1]) / 2 + (dx / L) * 34} ${b}`;
        ropes += `<g opacity="0.9"><path d="${d}" stroke="#FFF6E2" stroke-width="13"/><path d="${d}" stroke="${c}" stroke-width="8"/><path d="${d}" stroke="#FFF6E2" stroke-width="3" stroke-dasharray="4 9"/></g>`;
      }
    }
    this.ropeEl.setAttribute('viewBox', `0 0 ${n * 100} ${n * 100}`); this.ropeEl.setAttribute('preserveAspectRatio', 'none'); this.ropeEl.innerHTML = ropes;

    if (e.coon && !e.cleared) e.coon.path.forEach((x, i) => {
      const left = i - e.coon.pos; if (left <= 0) return;
      const p = e.coon.path[i - 1]; const deg = { [n]: 180, [-n]: 0, 1: 90, [-1]: 270 }[x - p] || 0; const el = tile(x);
      el.classList.add('coon-path'); if (left === 1) el.classList.add('coon-next');
      add(x, `<span class="paw-step ${at(x) ? 'corner' : ''}"><img src="${O}paw.webp" alt="" style="transform:rotate(${deg}deg)" /></span><b class="paw-num">${left}</b>`);
      if (!at(x)) el.querySelector('.carved-pat')?.remove();
    });
    const now = e.openOrders();
    if (now && !e.cleared) for (let x = 0; x < n * n; x++) {
      const g = e.regions[Math.floor(x / n)][x % n]; if (!now.includes(g) && !e.isBlocked(Math.floor(x / n), x % n) && at(x) !== 2 && e.getRegionPlacedCount(g) < e.regTargets[g]) tile(x).classList.add('not-ordered');
    }
    if (e.hive && !e.hiveCalm()) {
      const inHive = (x) => x >= 0 && x < n * n && e.regions[Math.floor(x / n)][x % n] === e.hive.reg; let first = -1;
      for (let x = 0; x < n * n; x++) {
        if (!inHive(x)) continue; const c = x % n; const el = tile(x);
        el.classList.add('hive-tile'); if (e.hive.left <= 1) el.classList.add('hive-hot');
        if (first < 0 && !e.isBlocked(Math.floor(x / n), c) && !e.getCompass(Math.floor(x / n), c)) first = x;
      }
      add(first, `<span class="bee-spot ${at(first) ? 'corner' : ''}">${pic('bee', '')}<b class="${e.hive.left <= 1 ? 'hot' : ''}">${e.hive.left}</b></span>`); this.beeAt = first;
      if (!at(first)) tile(first).querySelector('.carved-pat')?.remove();
    }
    this.renderShield();
  },

  // 다람쥐의 주문이 있는 판: 위쪽 색 줄을 주문 순서로 세우고 지금 받는 색을 밝힌다
  orderBar() {
    const now = this.engine.openOrders(); const bar = this.el.regionBar; bar.classList.toggle('order-bar', Boolean(now)); if (!now) return;
    for (const g of this.engine.orders) for (const b of bar.querySelectorAll(`.reg-badge[data-reg="${g}"]`)) { bar.appendChild(b); b.classList.add(now.includes(g) ? 'order-now' : 'order-wait'); }
    bar.insertAdjacentHTML('afterbegin', pic('squirrel', 'order-sq'));
  },

  // 버섯이나 너구리를 눌렀을 때. 처리했으면 true
  tapFoe(r, c) {
    const e = this.engine; const x = r * e.size + c; const q = e.clues.find((k) => k[0] === 'cap' && k[1] === x);
    if (q) {
      const k = q[2].filter((y) => e.grid[Math.floor(y / e.size)][y % e.size] === 2).length;
      this.audio.playWoodTick(1); this.vibrate('tap'); this.showToast(this.ft('capTip').replace('{n}', q[3]).replace('{k}', k));
      this.tileAt(r, c).querySelector('.cap-img')?.animate([{ transform: 'none' }, { transform: 'scale(1.16,.86)' }, { transform: 'scale(.93,1.1)' }, { transform: 'none' }], { duration: 320 });
      for (const y of q[2]) { const el = this.el.boardGrid.children[y].firstElementChild; el.classList.remove('tile-reg-focus'); void el.offsetWidth; el.classList.add('tile-reg-focus'); }
      return true;
    }
    if (e.isCoon(r, c)) { this.wakeCast(); this.audio.sfx('squirrel', { v: 0.5, rate: 0.8 }); this.vibrate('tap'); this.coonSay('heh'); this.showToast(this.ft('coonTip')); return true; }
    return false;
  },
  // 안내 도토리가 한마디 묻는다
  mascotAsk(text) {
    const b = this.mascotEl?.querySelector('.mascot-bubble'); if (!b || document.querySelector('.modal.open') || this.el.hintSpotlight.classList.contains('open') || this.el.toast.classList.contains('show')) return;
    b.textContent = text; b.classList.add('show'); clearTimeout(this.sayTimer); this.sayTimer = setTimeout(() => b.classList.remove('show'), 3200);
  },
  coonSay(k, delay = 0) { const s = this.cast?.sq; if (s) s.emo = { shape: 'round', icon: '', text: this.ft(k), t: -delay, life: 1.5 }; },

  onRefused(r, c) {
    this.wakeCast(); this.audio.playWoodError(); this.vibrate('tap'); this.showToast(this.ft('refuse'), true);
    this.tileAt(r, c)?.animate([{ transform: 'none' }, { transform: 'translateX(-4%)' }, { transform: 'translateX(4%)' }, { transform: 'none' }], { duration: 220 });
    this.el.regionBar.querySelectorAll('.order-now, .order-sq').forEach((b) => b.animate([{ transform: 'none' }, { transform: 'scale(1.3)' }, { transform: 'none' }], { duration: 420 }));
  },

  // 도토리를 놓은 뒤 방해꾼이 한 일
  onFoes(ev) {
    if (!ev) return; const pz = this.engine.puzzle; const same = () => this.engine.puzzle === pz;
    if (ev.stolen) {
      const [r, c] = ev.stolen;
      setTimeout(() => { if (!same()) return; this.audio.sfx('eek', { v: 0.8 }); this.vibrate('error'); this.coonSay('yum'); this.shakeBoard(); this.showToast(this.ft('stolen'), true); for (const a of this.cast.near(r, c).slice(0, 2)) { a.play('gasp', 0.1); this.emo(a, 'shock', 0.15, 1.2); } this.cast.burst(r, c, ['dash', 'bang'], 5); }, 620);
    } else if (ev.coonMoved && Math.random() < 0.4) this.coonSay('heh', 0.4);
    if (ev.coonLeft) setTimeout(() => same() && this.showToast(this.ft('coonLeft')), 500);
    if (ev.hiveCalm) { this.audio.sfx('sleepy', { v: 0.6 }); setTimeout(() => same() && this.showToast(this.ft('calm')), 420); }
    if (ev.hiveTick && !ev.stung) { const b = this.el.boardGrid.querySelector('.bee-spot'); b?.animate([{ transform: 'none' }, { transform: 'rotate(-14deg) scale(1.2)' }, { transform: 'rotate(12deg) scale(1.2)' }, { transform: 'none' }], { duration: 420 }); }
    if (ev.stung) setTimeout(() => {
      if (!same()) return; const n = this.engine.size; const r = Math.floor(this.beeAt / n); const c = this.beeAt % n;
      this.renderBeads(); this.renderShield(); this.shakeBoard(); this.audio.sfx('err'); this.audio.sfx('bump', { delay: 0.1 }); this.vibrate('error'); this.cast.burst(r, c, ev.guarded ? ['sparkle', 'star'] : ['boom', 'anger'], 7);
      this.showToast(this.ft(ev.guarded ? 'guarded' : 'sting'), !ev.guarded); for (const a of this.cast.all) a.play(ev.guarded ? 'cheer' : 'gasp', 0.1);
      if (this.engine.gameOver) { this.mascot.play('cry', 0.6); setTimeout(() => same() && this.renderModals(), 1500); }
    }, 480);
  },
  hintText(reason) { return this.ft(`h_${reason}`); },
};
