// 도쿠도쿠 핵심 논리 엔진 v1.0 — 나무 옹이(배치 불가) · 순수 빈 판 · 자동 × 정리(빗자루) · 황금 도토리 지원

export class DokuEngine {
  constructor(puzzle) {
    this.load(puzzle);
  }

  load(puzzle) {
    this.puzzle = puzzle;
    this.size = puzzle.size;
    this.regions = puzzle.regions;
    this.solutionSet = new Set(puzzle.solution.map(([r, c]) => `${r},${c}`));
    this.blockedSet = new Set((puzzle.blocked || []).map(([r, c]) => `${r},${c}`));
    // 0=빈 칸, 1=음각 X, 2=도토리 배치, 3=오답 잠금 X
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

    if (puzzle.starter) {
      const [sr, sc] = puzzle.starter;
      this.grid[sr][sc] = 2;
    }
  }

  isBlocked(r, c) {
    return this.blockedSet.has(`${r},${c}`);
  }

  snapshot() {
    return this.grid.map((row) => [...row]);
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
        if (this.grid[r][cc] === 0 && !this.isBlocked(r, cc)) allFilled = false;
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
        if (this.grid[rr][c] === 0 && !this.isBlocked(rr, c)) allFilled = false;
      }
      if (hasAcorn && allFilled) {
        this.clearedLines.add(colKey);
        newlyCleared = true;
      }
    }
    return newlyCleared;
  }

  setMark(r, c, targetState = null) {
    if (this.cleared || this.gameOver || this.isBlocked(r, c)) return null;
    const cur = this.grid[r][c];
    if (cur === 2 || cur === 3) return null;
    const next = targetState !== null ? targetState : cur === 1 ? 0 : 1;
    if (cur === next) return null;
    this.history.push(this.snapshot());
    this.grid[r][c] = next;
    const lineClear = next === 1 ? this.checkNewlyCleared(r, c) : false;
    return { next, lineClear };
  }

  // 원목 빗자루 아이템: 이미 놓인 모든 도토리의 같은 행·열·구역·주변 1칸을 한 번에 음각 ×로 정리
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
      for (let rr = 0; rr < n; rr++) {
        for (let cc = 0; cc < n; cc++) {
          if (this.grid[rr][cc] !== 0 || this.isBlocked(rr, cc)) continue;
          if (rr === ar || cc === ac || this.regions[rr][cc] === reg || (Math.abs(rr - ar) <= 1 && Math.abs(cc - ac) <= 1)) {
            this.grid[rr][cc] = 1;
            markedCount++;
          }
        }
      }
    }
    if (markedCount > 0) {
      this.history.push(snap);
    }
    return markedCount;
  }

  placeAcorn(r, c) {
    if (this.cleared || this.gameOver) return { ok: false };
    if (this.isBlocked(r, c)) return { ok: false, blocked: true };
    const cur = this.grid[r][c];
    if (cur === 2 || cur === 3) return { ok: false };

    const conflict = this.findConflict(r, c);
    if (conflict) return this.applyMistake(r, c, conflict);

    if (!this.solutionSet.has(`${r},${c}`)) {
      return this.applyMistake(r, c, 'wrongCell');
    }

    this.history.push(this.snapshot());
    this.grid[r][c] = 2;
    this.combo += 1;
    const gained = 550 + this.combo * 115;
    this.score += gained;
    const lineClear = this.checkNewlyCleared(r, c);

    const placed = this.countPlaced();
    let hitHalf = false;
    if (!this.halfAnnounced && placed >= Math.ceil(this.size / 2) && placed < this.size) {
      this.halfAnnounced = true;
      hitHalf = true;
    }
    if (placed === this.size) {
      this.cleared = true;
    }
    return { ok: true, combo: this.combo, gained, placed, lineClear, hitHalf, cleared: this.cleared };
  }

  applyMistake(r, c, reason) {
    this.lives = Math.max(0, this.lives - 1);
    this.mistakes += 1;
    this.combo = 0;
    this.grid[r][c] = 3;
    if (this.lives === 0) this.gameOver = true;
    return { ok: false, mistake: true, reason, lives: this.lives, gameOver: this.gameOver };
  }

  findConflict(r, c) {
    const reg = this.regions[r][c];
    for (let rr = 0; rr < this.size; rr++) {
      for (let cc = 0; cc < this.size; cc++) {
        if (this.grid[rr][cc] !== 2) continue;
        if (rr === r) return 'conflictRow';
        if (cc === c) return 'conflictCol';
        if (this.regions[rr][cc] === reg) return 'conflictReg';
        if (Math.abs(rr - r) <= 1 && Math.abs(cc - c) <= 1) return 'conflictAdj';
      }
    }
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

  getSolvedRegionSet() {
    const set = new Set();
    for (let r = 0; r < this.size; r++) {
      for (let c = 0; c < this.size; c++) {
        if (this.grid[r][c] === 2) set.add(this.regions[r][c]);
      }
    }
    return set;
  }

  undo() {
    if (this.history.length === 0 || this.cleared || this.gameOver) return false;
    this.grid = this.history.pop();
    return true;
  }

  refillLives() {
    this.lives = 3;
    this.gameOver = false;
  }

  getLogicalHint() {
    const steps = this.puzzle.proofSteps || this.puzzle.solution.map(([r, c]) => [r, c, 'single_region']);
    for (const [r, c, reason] of steps) {
      if (this.grid[r][c] !== 2) {
        return { r, c, reason, region: this.regions[r][c] };
      }
    }
    return null;
  }
}
