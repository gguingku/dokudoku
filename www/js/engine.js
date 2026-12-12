// 도쿠도쿠 핵심 논리 엔진 (배치, 음각 X 마킹, 유일해 검증, 되돌리기, 힌트)

export class DokuEngine {
  constructor(puzzle) {
    this.load(puzzle);
  }

  load(puzzle) {
    this.puzzle = puzzle;
    this.size = puzzle.size;
    this.regions = puzzle.regions;
    this.solutionSet = new Set(puzzle.solution.map(([r, c]) => `${r},${c}`));
    // 0: 빈 칸, 1: 음각 X, 2: 도토리 배치 완료, 3: 오답 잠금 X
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
    if (this.cleared || this.gameOver) return false;
    const cur = this.grid[r][c];
    if (cur === 2 || cur === 3) return false;
    const next = targetState !== null ? targetState : cur === 1 ? 0 : 1;
    if (cur === next) return false;
    this.history.push(this.snapshot());
    this.grid[r][c] = next;
    return true;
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
    return { ok: true, combo: this.combo, cleared: this.cleared };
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

  undo() {
    if (this.history.length === 0 || this.cleared || this.gameOver) return false;
    this.grid = this.history.pop();
    return true;
  }

  refillLives() {
    this.lives = 3;
    this.gameOver = false;
  }

  getHintCell() {
    const remaining = this.puzzle.solution.filter(([r, c]) => this.grid[r][c] !== 2);
    if (remaining.length === 0) return null;
    const counts = {};
    for (let r = 0; r < this.size; r++) {
      for (let c = 0; c < this.size; c++) {
        const reg = this.regions[r][c];
        counts[reg] = (counts[reg] || 0) + 1;
      }
    }
    remaining.sort((a, b) => counts[this.regions[a[0]][a[1]]] - counts[this.regions[b[0]][b[1]]]);
    return remaining[0];
  }
}
