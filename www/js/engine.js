// 도쿠도쿠 핵심 논리 엔진 — 초기 1개 기본 배치 + 줄/구역 Clear 감지 + 논리 증명 힌트

export class DokuEngine {
  constructor(puzzle) {
    this.load(puzzle);
  }

  load(puzzle) {
    this.puzzle = puzzle;
    this.size = puzzle.size;
    this.regions = puzzle.regions;
    this.solutionSet = new Set(puzzle.solution.map(([r, c]) => `${r},${c}`));
    this.grid = Array.from({ length: this.size }, () => Array(this.size).fill(0));
    this.history = [];
    this.lives = 3;
    this.score = 0;
    this.combo = 0;
    this.halfAnnounced = false;
    this.cleared = false;
    this.gameOver = false;

    // 이미 Clear! 축하를 띄운 줄/열/구역 기록
    this.clearedLines = new Set();

    // Meowdoku 방식: 시작 시 정답 도토리 1개를 기본 배치해 확실한 추리 시작점 제공
    if (puzzle.starter) {
      const [sr, sc] = puzzle.starter;
      this.grid[sr][sc] = 2;
    }
  }

  snapshot() {
    return this.grid.map((row) => [...row]);
  }

  // 한 줄·열·구역이 '도토리 1개 + 나머지 모두 ×'로 완벽 정리되었는지 확인
  checkNewlyCleared(r, c) {
    const n = this.size;
    let newlyCleared = false;

    // 가로줄 체크
    const rowKey = `r${r}`;
    if (!this.clearedLines.has(rowKey)) {
      const hasAcorn = this.grid[r].some((v) => v === 2);
      const allFilled = this.grid[r].every((v) => v !== 0);
      if (hasAcorn && allFilled) {
        this.clearedLines.add(rowKey);
        newlyCleared = true;
      }
    }

    // 세로줄 체크
    const colKey = `c${c}`;
    if (!this.clearedLines.has(colKey)) {
      let hasAcorn = false;
      let allFilled = true;
      for (let rr = 0; rr < n; rr++) {
        if (this.grid[rr][c] === 2) hasAcorn = true;
        if (this.grid[rr][c] === 0) allFilled = false;
      }
      if (hasAcorn && allFilled) {
        this.clearedLines.add(colKey);
        newlyCleared = true;
      }
    }

    return newlyCleared;
  }

  setMark(r, c, targetState = null) {
    if (this.cleared || this.gameOver) return null;
    const cur = this.grid[r][c];
    if (cur === 2 || cur === 3) return null;
    const next = targetState !== null ? targetState : cur === 1 ? 0 : 1;
    if (cur === next) return null;
    this.history.push(this.snapshot());
    this.grid[r][c] = next;
    const lineClear = next === 1 ? this.checkNewlyCleared(r, c) : false;
    return { next, lineClear };
  }

  placeAcorn(r, c) {
    if (this.cleared || this.gameOver) return { ok: false };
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
