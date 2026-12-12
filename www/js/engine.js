// 도쿠도쿠 핵심 논리 엔진 — 논리 증명 순서 기반 힌트 + 구역 완료 현황 추적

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
    this.combo = 0;
    this.cleared = false;
    this.gameOver = false;
  }

  snapshot() {
    return this.grid.map((row) => [...row]);
  }

  setMark(r, c, targetState = null) {
    if (this.cleared || this.gameOver) return null;
    const cur = this.grid[r][c];
    if (cur === 2 || cur === 3) return null;
    const next = targetState !== null ? targetState : cur === 1 ? 0 : 1;
    if (cur === next) return null;
    this.history.push(this.snapshot());
    this.grid[r][c] = next;
    return next; // 1이면 마킹, 0이면 해제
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

    const placed = this.countPlaced();
    if (placed === this.size) {
      this.cleared = true;
    }
    return { ok: true, combo: this.combo, placed, cleared: this.cleared };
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

  // 어떤 색깔 구역에 도토리가 놓여 있는지 집합 반환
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

  // 인간 논리 추리 순서(proofSteps)에 따라 '지금 당장 논리로 찾을 수 있는 다음 칸 + 이유' 반환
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
