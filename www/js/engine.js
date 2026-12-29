// 도쿠도쿠 핵심 논리 엔진 v1.3 — ×2 쌍둥이 구역 · 이끼 덮인 칸 · 나무 나침반 · 바위 · 얼음 · 다람쥐

export class DokuEngine {
  constructor(puzzle) {
    this.load(puzzle);
  }

  load(puzzle) {
    this.puzzle = puzzle;
    this.size = puzzle.size;
    this.regions = puzzle.regions;
    this.regTargets = puzzle.regTargets || Array(this.size).fill(1);
    this.numRegions = this.regTargets.length;
    this.solutionSet = new Set(puzzle.solution.map(([r, c]) => `${r},${c}`));
    this.blockedSet = new Set((puzzle.blocked || []).map(([r, c]) => `${r},${c}`));
    this.mossSet = new Set((puzzle.moss || []).map(([r, c]) => `${r},${c}`));
    this.compassMap = new Map((puzzle.compasses || []).map(([r, c, d]) => [`${r},${c}`, d]));

    this.iceMap = new Map((puzzle.ice || []).map(([r, c]) => [`${r},${c}`, 2]));
    this.squirrel = puzzle.squirrel ? [...puzzle.squirrel] : null;
    // 숫자 버섯 · 짝씨앗 [종류, 칸, 관련 칸들, 도토리 수]. 칸 번호 = 줄 × 크기 + 칸
    this.clues = puzzle.clues || [];
    // 방해꾼: 너구리(길과 지금 위치) · 다람쥐의 주문(색 순서) · 말벌집(색과 남은 수)
    this.coon = puzzle.coon ? { path: puzzle.coon, pos: 0 } : null;
    this.orders = puzzle.orders || null;
    this.hive = puzzle.hive !== undefined ? { reg: puzzle.hive, lim: puzzle.lim, left: puzzle.lim } : null;
    this.shielded = false;

    this.grid = Array.from({ length: this.size }, () => Array(this.size).fill(0));
    this.history = [];
    this.lives = 3;
    this.mistakes = 0;
    this.score = 0;
    this.combo = 0;
    this.halfAnnounced = false;
    this.cleared = false;
    this.gameOver = false;
    this.clearedLines = new Set();
    this.clearedRegions = new Set();

    if (puzzle.starter) {
      const [sr, sc] = puzzle.starter;
      this.grid[sr][sc] = 2;
      this.clearNearbyMoss(sr, sc);
    }
  }

  isBlocked(r, c) {
    return this.blockedSet.has(`${r},${c}`);
  }

  isMoss(r, c) {
    return this.mossSet.has(`${r},${c}`);
  }

  getCompass(r, c) {
    return this.compassMap.get(`${r},${c}`) || null;
  }

  // 얼음: 2 = 단단함, 1 = 금 감, 0 = 없음
  getIce(r, c) {
    return this.iceMap.get(`${r},${c}`) || 0;
  }

  hitIce(r, c) {
    const left = this.getIce(r, c) - 1;
    if (left < 0) return null;
    if (left === 0) this.iceMap.delete(`${r},${c}`);
    else this.iceMap.set(`${r},${c}`, left);
    return left;
  }

  isSquirrel(r, c) {
    return Boolean(this.squirrel) && this.squirrel[0] === r && this.squirrel[1] === c;
  }

  // 지금은 × 표시도 도토리도 놓을 수 없는 칸
  isOccupied(r, c) {
    return this.isBlocked(r, c) || this.getIce(r, c) > 0 || this.isSquirrel(r, c) || this.isCoon(r, c);
  }

  isCoon(r, c) {
    return Boolean(this.coon) && this.coon.path[this.coon.pos] === r * this.size + c;
  }

  // 다람쥐가 지금 받는 색들 (주문이 없는 판이면 null)
  openOrders() {
    if (!this.orders) return null;
    return this.orders.filter((g) => this.getRegionPlacedCount(g) < this.regTargets[g]).slice(0, this.puzzle.want);
  }

  isOrdered(r, c) {
    const now = this.openOrders();
    return !now || now.includes(this.regions[r][c]);
  }

  hiveCalm() {
    return !this.hive || this.getRegionPlacedCount(this.hive.reg) >= this.regTargets[this.hive.reg];
  }

  // 도토리를 하나 놓은 뒤 방해꾼이 움직인다. 일어난 일을 돌려준다
  foesTurn(r, c) {
    const ev = {};
    const n = this.size;
    if (this.coon) {
      this.coon = { path: this.coon.path, pos: this.coon.pos + 1 };
      const x = this.coon.path[this.coon.pos];
      if (x === undefined) {
        this.coon = null;
        ev.coonLeft = true;
      } else {
        ev.coonMoved = true;
        const rr = Math.floor(x / n);
        const cc = x % n;
        if (this.grid[rr][cc] === 2) {
          this.grid[rr][cc] = 0;
          this.clearedLines.delete(`r${rr}`);
          this.clearedLines.delete(`c${cc}`);
          this.clearedRegions.delete(this.regions[rr][cc]);
          ev.stolen = [rr, cc];
        } else if (this.puzzle.solution.every(([a, b]) => this.grid[a][b] === 2 || (a === rr && b === cc))) {
          // 남은 자리가 너구리 발밑뿐이면 너구리가 비켜 준다 (판이 막히지 않게)
          this.coon = null;
          ev.coonLeft = true;
        }
      }
    }
    if (this.hive) {
      if (this.regions[r][c] === this.hive.reg && this.hiveCalm()) ev.hiveCalm = true;
      else if (!this.hiveCalm()) {
        this.hive = { ...this.hive, left: this.hive.left - 1 };
        ev.hiveTick = true;
        if (this.hive.left <= 0) {
          this.hive = { ...this.hive, left: this.hive.lim };
          this.history = [];
          ev.stung = true;
          ev.guarded = !this.loseHeart();
        }
      }
    }
    return ev;
  }

  // 하트를 하나 잃는다. 보호막이 있으면 보호막이 대신 사라지고 false
  loseHeart() {
    if (this.shielded) {
      this.shielded = false;
      return false;
    }
    this.lives = Math.max(0, this.lives - 1);
    this.mistakes += 1;
    this.combo = 0;
    if (this.lives === 0) this.gameOver = true;
    return true;
  }

  // 다람쥐가 다른 칸으로 옮겨 앉는다. 앉을 칸이 하나도 없으면 숲으로 돌아간다(null).
  moveSquirrel(rand = Math.random) {
    if (!this.squirrel) return null;
    const free = [];
    const crossed = [];
    for (let r = 0; r < this.size; r++) {
      for (let c = 0; c < this.size; c++) {
        if (this.isOccupied(r, c) || this.isMoss(r, c) || this.getCompass(r, c)) continue;
        if (this.grid[r][c] === 0) free.push([r, c]);
        else if (this.grid[r][c] === 1) crossed.push([r, c]);
      }
    }
    const pool = free.length > 0 ? free : crossed;
    this.squirrel = pool.length > 0 ? pool[Math.floor(rand() * pool.length)] : null;
    return this.squirrel;
  }

  // 힌트·황금 도토리가 쓸 칸을 비운다
  clearObstacle(r, c) {
    this.iceMap.delete(`${r},${c}`);
    if (this.isSquirrel(r, c)) this.moveSquirrel();
  }

  // 도토리를 놓으면 주변 2칸 이내의 이끼가 자연스럽게 걷히며 색깔이 드러남
  clearNearbyMoss(r, c) {
    for (const key of Array.from(this.mossSet)) {
      const [mr, mc] = key.split(',').map(Number);
      if (Math.max(Math.abs(mr - r), Math.abs(mc - c)) <= 2) {
        this.mossSet.delete(key);
      }
    }
  }

  snapshot() {
    return {
      grid: this.grid.map((row) => [...row]),
      moss: new Set(this.mossSet),
      score: this.score,
      combo: this.combo,
      clearedLines: new Set(this.clearedLines),
      halfAnnounced: this.halfAnnounced,
      coon: this.coon,
      hive: this.hive,
    };
  }

  getRegionPlacedCount(reg) {
    let cnt = 0;
    for (let r = 0; r < this.size; r++) {
      for (let c = 0; c < this.size; c++) {
        if (this.regions[r][c] === reg && this.grid[r][c] === 2) cnt++;
      }
    }
    return cnt;
  }

  getRegionCounts() {
    const counts = Array(this.numRegions).fill(0);
    for (let r = 0; r < this.size; r++) {
      for (let c = 0; c < this.size; c++) {
        if (this.grid[r][c] === 2) counts[this.regions[r][c]]++;
      }
    }
    return counts;
  }

  collectCompletedCells(r, c) {
    const n = this.size;
    const cells = [];
    const seen = new Set();
    const pushCell = (rr, cc) => {
      const k = `${rr},${cc}`;
      if (!seen.has(k)) {
        seen.add(k);
        cells.push([rr, cc]);
      }
    };

    const rowKey = `r${r}`;
    if (this.clearedLines.has(rowKey)) {
      for (let cc = 0; cc < n; cc++) pushCell(r, cc);
    }
    const colKey = `c${c}`;
    if (this.clearedLines.has(colKey)) {
      for (let rr = 0; rr < n; rr++) pushCell(rr, c);
    }
    const reg = this.regions[r][c];
    if (!this.clearedRegions.has(reg) && this.getRegionPlacedCount(reg) >= this.regTargets[reg]) {
      this.clearedRegions.add(reg);
      for (let rr = 0; rr < n; rr++) {
        for (let cc = 0; cc < n; cc++) {
          if (this.regions[rr][cc] === reg) pushCell(rr, cc);
        }
      }
    }
    return cells;
  }

  checkNewlyCleared(r, c) {
    const n = this.size;
    let newlyCleared = false;

    const rowKey = `r${r}`;
    if (!this.clearedLines.has(rowKey)) {
      let hasAcorn = false;
      let allFilled = true;
      for (let cc = 0; cc < n; cc++) {
        if (this.grid[r][cc] === 2) hasAcorn = true;
        if (this.grid[r][cc] === 0 && !this.isBlocked(r, cc) && !this.getIce(r, cc)) allFilled = false;
      }
      if (hasAcorn && allFilled) {
        this.clearedLines.add(rowKey);
        newlyCleared = true;
      }
    }

    const colKey = `c${c}`;
    if (!this.clearedLines.has(colKey)) {
      let hasAcorn = false;
      let allFilled = true;
      for (let rr = 0; rr < n; rr++) {
        if (this.grid[rr][c] === 2) hasAcorn = true;
        if (this.grid[rr][c] === 0 && !this.isBlocked(rr, c) && !this.getIce(rr, c)) allFilled = false;
      }
      if (hasAcorn && allFilled) {
        this.clearedLines.add(colKey);
        newlyCleared = true;
      }
    }
    return newlyCleared;
  }

  setMark(r, c, targetState = null) {
    if (this.cleared || this.gameOver || this.isOccupied(r, c)) return null;
    const cur = this.grid[r][c];
    if (cur === 2 || cur === 3) return null;
    const next = targetState !== null ? targetState : cur === 1 ? 0 : 1;
    if (cur === next) return null;
    this.history.push(this.snapshot());
    this.grid[r][c] = next;
    // 이끼 칸 위에 X를 새겨도 이끼가 걷히거나 색깔이 드러나지 않음 (주변 도토리 배치 시에만 해제)
    const lineClear = next === 1 ? this.checkNewlyCleared(r, c) : false;
    return { next, lineClear };
  }

  applyBroom() {
    if (this.cleared || this.gameOver) return 0;
    const n = this.size;
    const acorns = [];
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (this.grid[r][c] === 2) acorns.push([r, c]);
      }
    }
    if (acorns.length === 0) return 0;

    let markedCount = 0;
    const snap = this.snapshot();
    for (const [ar, ac] of acorns) {
      const reg = this.regions[ar][ac];
      const regDone = this.getRegionPlacedCount(reg) >= this.regTargets[reg];
      for (let rr = 0; rr < n; rr++) {
        for (let cc = 0; cc < n; cc++) {
          if (this.grid[rr][cc] !== 0 || this.isBlocked(rr, cc) || this.getIce(rr, cc)) continue;
          if (
            rr === ar ||
            cc === ac ||
            (regDone && this.regions[rr][cc] === reg) ||
            (Math.abs(rr - ar) <= 1 && Math.abs(cc - ac) <= 1)
          ) {
            this.grid[rr][cc] = 1;
            this.mossSet.delete(`${rr},${cc}`);
            markedCount++;
          }
        }
      }
    }
    if (markedCount > 0) this.history.push(snap);
    return markedCount;
  }

  placeAcorn(r, c, autoCross = false) {
    if (this.cleared || this.gameOver) return { ok: false };
    if (this.isOccupied(r, c)) return { ok: false, blocked: true };
    const cur = this.grid[r][c];
    if (cur === 2 || cur === 3) return { ok: false };
    if (!this.isOrdered(r, c)) return { ok: false, refused: true };

    const conflict = this.findConflict(r, c);
    if (conflict) return this.applyMistake(r, c, conflict);

    if (!this.solutionSet.has(`${r},${c}`)) {
      return this.applyMistake(r, c, 'wrongCell');
    }

    this.history.push(this.snapshot());
    this.grid[r][c] = 2;
    this.clearNearbyMoss(r, c);

    // 30판 해금 옵션: 도토리 배치 시 가로·세로줄 빈 칸 자동 × 채우기 (되돌리기 완벽 연동)
    const autoMarked = [];
    if (autoCross) {
      const n = this.size;
      for (let cc = 0; cc < n; cc++) {
        if (cc !== c && this.grid[r][cc] === 0 && !this.isBlocked(r, cc) && !this.getIce(r, cc)) {
          this.grid[r][cc] = 1;
          autoMarked.push({ r, c: cc, dist: Math.abs(cc - c) });
        }
      }
      for (let rr = 0; rr < n; rr++) {
        if (rr !== r && this.grid[rr][c] === 0 && !this.isBlocked(rr, c) && !this.getIce(rr, c)) {
          this.grid[rr][c] = 1;
          autoMarked.push({ r: rr, c, dist: Math.abs(rr - r) });
        }
      }
      autoMarked.sort((a, b) => a.dist - b.dist);
    }

    this.combo += 1;
    const gained = 550 + this.combo * 115;
    this.score += gained;
    const lineClear = this.checkNewlyCleared(r, c);
    const waveCells = this.collectCompletedCells(r, c);

    const placed = this.countPlaced();
    let hitHalf = false;
    if (!this.halfAnnounced && placed >= Math.ceil(this.size / 2) && placed < this.size) {
      this.halfAnnounced = true;
      hitHalf = true;
    }
    if (placed === this.size) {
      this.cleared = true;
      this.mossSet.clear();
    }
    const foe = this.cleared ? {} : this.foesTurn(r, c);
    return { ok: true, foe, combo: this.combo, gained, placed, lineClear, waveCells, hitHalf, cleared: this.cleared, autoMarked };
  }

  // 50판 해금 옵션: 도토리를 놓을 빈 칸이 딱 1칸만 남은 미완료 색 구역 칸 반환
  getSingletonRegionCells() {
    const out = new Set();
    if (this.cleared || this.gameOver) return out;
    const n = this.size;
    for (let reg = 0; reg < this.numRegions; reg++) {
      const need = this.regTargets[reg] - this.getRegionPlacedCount(reg);
      if (need !== 1) continue;
      let empties = [];
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          if (this.regions[r][c] === reg && this.grid[r][c] === 0 && !this.isBlocked(r, c)) {
            empties.push(`${r},${c}`);
          }
        }
      }
      if (empties.length === 1) {
        out.add(empties[0]);
      }
    }
    return out;
  }

  applyMistake(r, c, reason) {
    const guarded = !this.loseHeart();
    this.grid[r][c] = 3;
    return { ok: false, mistake: true, guarded, reason, lives: this.lives, gameOver: this.gameOver };
  }

  findConflict(r, c) {
    const reg = this.regions[r][c];
    let regCount = 0;
    for (let rr = 0; rr < this.size; rr++) {
      for (let cc = 0; cc < this.size; cc++) {
        if (this.grid[rr][cc] !== 2) continue;
        if (rr === r) return 'conflictRow';
        if (cc === c) return 'conflictCol';
        if (Math.abs(rr - r) <= 1 && Math.abs(cc - c) <= 1) return 'conflictAdj';
        if (this.regions[rr][cc] === reg) regCount++;
      }
    }
    if (regCount >= this.regTargets[reg]) return 'conflictReg';
    return null;
  }

  countPlaced() {
    let cnt = 0;
    for (let r = 0; r < this.size; r++) {
      for (let c = 0; c < this.size; c++) {
        if (this.grid[r][c] === 2) cnt++;
      }
    }
    return cnt;
  }

  undo() {
    if (this.history.length === 0 || this.cleared || this.gameOver) return false;
    const prev = this.history.pop();
    this.grid = prev.grid;
    this.mossSet = prev.moss;
    if (typeof prev.score === 'number') this.score = prev.score;
    if (typeof prev.combo === 'number') this.combo = prev.combo;
    if (prev.clearedLines) this.clearedLines = prev.clearedLines;
    if (typeof prev.halfAnnounced === 'boolean') this.halfAnnounced = prev.halfAnnounced;
    if ('coon' in prev) this.coon = prev.coon;
    if ('hive' in prev) this.hive = prev.hive;
    return true;
  }

  refillLives() {
    this.lives = 3;
    this.gameOver = false;
  }

  getLogicalHint() {
    const steps = this.puzzle.proofSteps || this.puzzle.solution.map(([r, c]) => [r, c, 'single_region']);
    const can = steps.filter(([r, c]) => this.grid[r][c] !== 2 && !this.isCoon(r, c) && this.isOrdered(r, c));
    if (can.length === 0) return null;
    const give = ([r, c, reason]) => ({ r, c, reason, region: this.regions[r][c] });
    // 벌이 곧 터지면 벌집 색부터, 너구리가 곧 밟을 자리는 되도록 나중에
    if (this.hive && !this.hiveCalm() && this.hive.left <= 2) {
      const h = can.find(([r, c]) => this.regions[r][c] === this.hive.reg);
      if (h) return give([h[0], h[1], 'hive']);
    }
    const ahead = this.coon ? this.coon.path.slice(this.coon.pos + 1) : [];
    return give(can.find(([r, c]) => !ahead.includes(r * this.size + c)) || can[0]);
  }
}
