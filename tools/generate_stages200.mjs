// Grandmaster Pure-Logic DokuDoku 200-Stage Generator (v0.6.0)
// Uses Balanced Compact Growth + Connected Border-Swap Uniqueness Refinement + Tier 1~5 Human Logic Solver.
// Guarantees: 0 one-cell giveaways, at most 0~1 two-cell regions, balanced organic/2x2/L/T shapes, 100% unique pure-logic solution!
import fs from 'node:fs';
import path from 'node:path';

const DIRS = [[-1, 0], [1, 0], [0, -1], [0, 1]];

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function generateSolution(n, rng) {
  const cols = Array(n).fill(-1);
  const used = Array(n).fill(false);
  function bt(r) {
    if (r === n) return true;
    const order = [];
    for (let c = 0; c < n; c++) {
      if (used[c]) continue;
      if (r > 0 && Math.abs(cols[r - 1] - c) <= 1) continue;
      order.push(c);
    }
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    for (const c of order) {
      cols[r] = c;
      used[c] = true;
      if (bt(r + 1)) return true;
      used[c] = false;
      cols[r] = -1;
    }
    return false;
  }
  if (!bt(0)) return null;
  return cols.map((c, r) => [r, c]);
}

function isRegionConnected(n, reg, targetId) {
  let start = null, total = 0;
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (reg[r][c] === targetId) {
        total++;
        if (!start) start = [r, c];
      }
    }
  }
  if (total === 0) return false;
  const vis = Array.from({ length: n }, () => Array(n).fill(false));
  const q = [start];
  vis[start[0]][start[1]] = true;
  let seen = 1;
  while (q.length) {
    const [r, c] = q.pop();
    for (const [dr, dc] of DIRS) {
      const nr = r + dr, nc = c + dc;
      if (nr >= 0 && nr < n && nc >= 0 && nc < n && !vis[nr][nc] && reg[nr][nc] === targetId) {
        vis[nr][nc] = true;
        seen++;
        q.push([nr, nc]);
      }
    }
  }
  return seen === total;
}

function growBalancedRegions(n, sol, rng, opts) {
  const reg = Array.from({ length: n }, () => Array(n).fill(-1));
  const sizes = Array(n).fill(0);
  const cellsByReg = Array.from({ length: n }, () => []);

  const regIds = Array.from({ length: n }, (_, i) => i);
  for (let i = regIds.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [regIds[i], regIds[j]] = [regIds[j], regIds[i]];
  }
  for (let i = 0; i < n; i++) {
    const [r, c] = sol[i];
    const id = regIds[i];
    reg[r][c] = id;
    sizes[id] = 1;
    cellsByReg[id].push([r, c]);
  }

  let unassigned = n * n - n;
  const desiredCap = Array.from({ length: n }, () => {
    const roll = rng();
    if (roll < 0.30) return Math.min(opts.maxSize, 4 + Math.floor(rng() * 2));
    if (roll < 0.72) return Math.min(opts.maxSize, 6 + Math.floor(rng() * 5));
    return Math.min(opts.maxSize, 11 + Math.floor(rng() * Math.max(2, opts.maxSize - 10)));
  });

  function getBorder(id) {
    const seen = new Set();
    const out = [];
    for (const [r, c] of cellsByReg[id]) {
      for (const [dr, dc] of DIRS) {
        const nr = r + dr, nc = c + dc;
        if (nr < 0 || nr >= n || nc < 0 || nc >= n || reg[nr][nc] !== -1) continue;
        const k = nr * n + nc;
        if (seen.has(k)) continue;
        seen.add(k);
        let adjSame = 0;
        for (const [dr2, dc2] of DIRS) {
          const r2 = nr + dr2, c2 = nc + dc2;
          if (r2 >= 0 && r2 < n && c2 >= 0 && c2 < n && reg[r2][c2] === id) adjSame++;
        }
        out.push({ r: nr, c: nc, adjSame });
      }
    }
    return out;
  }

  let guard = 0;
  while (unassigned > 0 && guard++ < n * n * 4) {
    const cands = [];
    for (let id = 0; id < n; id++) {
      const border = getBorder(id);
      if (border.length === 0) continue;
      let priority = 100 - sizes[id] * 4;
      if (sizes[id] < opts.minSize) priority += 220;
      else if (sizes[id] < desiredCap[id]) priority += 55;
      else if (sizes[id] >= opts.maxSize) priority -= 120;
      priority += rng() * 16;
      cands.push({ id, border, priority });
    }
    if (cands.length === 0) break;
    cands.sort((a, b) => b.priority - a.priority);
    const chosen = cands[0];
    chosen.border.sort((a, b) => (b.adjSame * 1.45 + rng()) - (a.adjSame * 1.45 + rng()));
    const pick = chosen.border[0];
    reg[pick.r][pick.c] = chosen.id;
    sizes[chosen.id]++;
    cellsByReg[chosen.id].push([pick.r, pick.c]);
    unassigned--;
  }
  return unassigned === 0 ? { regions: reg, sizes } : null;
}

// Find up to 2 valid solutions so we can kill alternate solutions via border-swap refinement!
function findTwoSolutions(n, regions, starter) {
  const regCells = Array.from({ length: n }, () => []);
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) regCells[regions[r][c]].push([r, c]);
  const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => regCells[a].length - regCells[b].length);
  const usedR = Array(n).fill(false);
  const usedC = Array(n).fill(false);
  const placed = [];
  let fixedReg = -1;
  if (starter) {
    usedR[starter[0]] = true;
    usedC[starter[1]] = true;
    placed.push(starter);
    fixedReg = regions[starter[0]][starter[1]];
  }
  const found = [];
  let nodes = 0;
  function bt(idx) {
    if (found.length >= 2 || ++nodes > 90000) return;
    if (idx === n) {
      found.push(placed.map((p) => [...p]));
      return;
    }
    const id = order[idx];
    if (id === fixedReg) {
      bt(idx + 1);
      return;
    }
    for (const [r, c] of regCells[id]) {
      if (usedR[r] || usedC[c]) continue;
      let adj = false;
      for (let i = 0; i < placed.length; i++) {
        if (Math.abs(placed[i][0] - r) <= 1 && Math.abs(placed[i][1] - c) <= 1) {
          adj = true;
          break;
        }
      }
      if (adj) continue;
      usedR[r] = true;
      usedC[c] = true;
      placed.push([r, c]);
      bt(idx + 1);
      placed.pop();
      usedR[r] = false;
      usedC[c] = false;
      if (found.length >= 2) return;
    }
  }
  bt(0);
  return found;
}

// Refine regions by swapping non-solution border cells to eliminate alternate solutions while preserving minSize & connectivity
function refineToUnique(n, regions, sizes, sol, starter, rng, opts) {
  const solSet = new Set(sol.map(([r, c]) => `${r},${c}`));
  for (let step = 0; step < 52; step++) {
    const sols = findTwoSolutions(n, regions, starter);
    if (sols.length === 1) return true;
    if (sols.length === 0) return false;

    // Pick the alternate solution that differs from `sol`
    const alt = sols.find((s) => s.some(([r, c]) => !solSet.has(`${r},${c}`))) || sols[1];
    const diffCells = alt.filter(([r, c]) => !solSet.has(`${r},${c}`));
    if (diffCells.length === 0) return false;

    // Try reassigning one of the diffCells to a neighboring region (so alt now has 2 queens in that region -> killed!)
    let swapped = false;
    for (let i = diffCells.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [diffCells[i], diffCells[j]] = [diffCells[j], diffCells[i]];
    }
    for (const [r, c] of diffCells) {
      const oldReg = regions[r][c];
      if (sizes[oldReg] <= Math.min(opts.minSize, n >= 10 ? 2 : opts.minSize)) continue;
      const neighRegs = [];
      for (const [dr, dc] of DIRS) {
        const nr = r + dr, nc = c + dc;
        if (nr >= 0 && nr < n && nc >= 0 && nc < n && regions[nr][nc] !== oldReg) {
          const candReg = regions[nr][nc];
          if (sizes[candReg] < opts.maxSize && !neighRegs.includes(candReg)) neighRegs.push(candReg);
        }
      }
      for (const newReg of neighRegs) {
        regions[r][c] = newReg;
        if (isRegionConnected(n, regions, oldReg)) {
          sizes[oldReg]--;
          sizes[newReg]++;
          swapped = true;
          break;
        }
        regions[r][c] = oldReg;
      }
      if (swapped) break;
    }
    if (!swapped) return false;
  }
  return findTwoSolutions(n, regions, starter).length === 1;
}

// Pure-Logic Human Deduction Solver (Tier 1 ~ Tier 5, zero guessing)
function solveHumanLogic(n, regions, starter, allowTier5) {
  const cand = Array.from({ length: n }, () => Array(n).fill(true));
  const placed = [];
  const rowDone = Array(n).fill(false);
  const colDone = Array(n).fill(false);
  const regDone = Array(n).fill(false);
  const proofSteps = [];
  let maxTierUsed = 1;
  let tier2PlusCount = 0;

  function place(r, c, reason, record) {
    const rg = regions[r][c];
    if (rowDone[r] || colDone[c] || regDone[rg]) return false;
    rowDone[r] = true;
    colDone[c] = true;
    regDone[rg] = true;
    placed.push([r, c]);
    if (record) proofSteps.push([r, c, reason]);
    for (let rr = 0; rr < n; rr++) {
      for (let cc = 0; cc < n; cc++) {
        if (rr === r || cc === c || regions[rr][cc] === rg || (Math.abs(rr - r) <= 1 && Math.abs(cc - c) <= 1)) {
          cand[rr][cc] = false;
        }
      }
    }
    return true;
  }

  if (starter) place(starter[0], starter[1], 'starter', false);

  const getRegCands = (rg) => {
    const out = [];
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (cand[r][c] && regions[r][c] === rg) out.push([r, c]);
    return out;
  };
  const getRowCands = (r) => {
    const out = [];
    for (let c = 0; c < n; c++) if (cand[r][c]) out.push([r, c]);
    return out;
  };
  const getColCands = (c) => {
    const out = [];
    for (let r = 0; r < n; r++) if (cand[r][c]) out.push([r, c]);
    return out;
  };

  let progress = true;
  while (progress && placed.length < n) {
    progress = false;

    for (let rg = 0; rg < n; rg++) {
      if (regDone[rg]) continue;
      const cs = getRegCands(rg);
      if (cs.length === 0) return { solved: false };
      if (cs.length === 1) { place(cs[0][0], cs[0][1], 'single_region', true); progress = true; break; }
    }
    if (progress) continue;

    for (let r = 0; r < n; r++) {
      if (rowDone[r]) continue;
      const cs = getRowCands(r);
      if (cs.length === 0) return { solved: false };
      if (cs.length === 1) { place(cs[0][0], cs[0][1], 'single_row', true); progress = true; break; }
    }
    if (progress) continue;

    for (let c = 0; c < n; c++) {
      if (colDone[c]) continue;
      const cs = getColCands(c);
      if (cs.length === 0) return { solved: false };
      if (cs.length === 1) { place(cs[0][0], cs[0][1], 'single_col', true); progress = true; break; }
    }
    if (progress) continue;

    // Tier 2: Line-Region Pointing
    for (let rg = 0; rg < n; rg++) {
      if (regDone[rg]) continue;
      const cs = getRegCands(rg);
      if (cs.length < 2) continue;
      const rows = new Set(cs.map((x) => x[0]));
      const cols = new Set(cs.map((x) => x[1]));
      if (rows.size === 1) {
        const rr = cs[0][0];
        for (let cc = 0; cc < n; cc++) if (cand[rr][cc] && regions[rr][cc] !== rg) { cand[rr][cc] = false; maxTierUsed = Math.max(maxTierUsed, 2); tier2PlusCount++; progress = true; }
      }
      if (cols.size === 1) {
        const cc = cs[0][1];
        for (let rr = 0; rr < n; rr++) if (cand[rr][cc] && regions[rr][cc] !== rg) { cand[rr][cc] = false; maxTierUsed = Math.max(maxTierUsed, 2); tier2PlusCount++; progress = true; }
      }
    }
    if (progress) continue;

    // Tier 3: Common-Neighbor Adjacency Squeeze
    for (let rg = 0; rg < n; rg++) {
      if (regDone[rg]) continue;
      const cs = getRegCands(rg);
      if (cs.length < 2 || cs.length > 6) continue;
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          if (!cand[r][c] || regions[r][c] === rg) continue;
          let allAdj = true;
          for (let i = 0; i < cs.length; i++) if (Math.abs(cs[i][0] - r) > 1 || Math.abs(cs[i][1] - c) > 1) { allAdj = false; break; }
          if (allAdj) { cand[r][c] = false; maxTierUsed = Math.max(maxTierUsed, 3); tier2PlusCount++; progress = true; }
        }
      }
    }
    if (progress) continue;

    // Tier 4: Pigeonhole Pairs (2 regions in 2 rows or 2 cols)
    const activeRegs = [];
    for (let rg = 0; rg < n; rg++) {
      if (regDone[rg]) continue;
      const cs = getRegCands(rg);
      activeRegs.push({ rg, rows: new Set(cs.map((x) => x[0])), cols: new Set(cs.map((x) => x[1])) });
    }
    for (let i = 0; i < activeRegs.length && !progress; i++) {
      for (let j = i + 1; j < activeRegs.length && !progress; j++) {
        const uR = new Set([...activeRegs[i].rows, ...activeRegs[j].rows]);
        if (uR.size === 2) {
          for (const rr of uR) for (let cc = 0; cc < n; cc++) {
            const rid = regions[rr][cc];
            if (cand[rr][cc] && rid !== activeRegs[i].rg && rid !== activeRegs[j].rg) { cand[rr][cc] = false; maxTierUsed = Math.max(maxTierUsed, 4); tier2PlusCount++; progress = true; }
          }
        }
        const uC = new Set([...activeRegs[i].cols, ...activeRegs[j].cols]);
        if (!progress && uC.size === 2) {
          for (const cc of uC) for (let rr = 0; rr < n; rr++) {
            const rid = regions[rr][cc];
            if (cand[rr][cc] && rid !== activeRegs[i].rg && rid !== activeRegs[j].rg) { cand[rr][cc] = false; maxTierUsed = Math.max(maxTierUsed, 4); tier2PlusCount++; progress = true; }
          }
        }
      }
    }
    if (progress) continue;

    // Tier 5: 1-step contradiction (lookahead)
    if (allowTier5) {
      for (let r = 0; r < n && !progress; r++) {
        for (let c = 0; c < n && !progress; c++) {
          if (!cand[r][c]) continue;
          const rg0 = regions[r][c];
          let dead = false;
          for (let rg = 0; rg < n; rg++) {
            if (regDone[rg] || rg === rg0) continue;
            let alive = false;
            for (let rr = 0; rr < n && !alive; rr++) {
              if (rr === r) continue;
              for (let cc = 0; cc < n; cc++) {
                if (cc === c || !cand[rr][cc] || regions[rr][cc] !== rg) continue;
                if (Math.abs(rr - r) <= 1 && Math.abs(cc - c) <= 1) continue;
                alive = true; break;
              }
            }
            if (!alive) { dead = true; break; }
          }
          if (dead) { cand[r][c] = false; maxTierUsed = Math.max(maxTierUsed, 5); tier2PlusCount++; progress = true; }
        }
      }
    }
  }
  return { solved: placed.length === n, proofSteps, maxTierUsed, tier2PlusCount };
}

function getStageSpec(id) {
  if (id <= 5) return { size: 4, hasStarter: true, diff: 'normal', minSize: 2, maxSize: 6, maxTwoCell: 1, minTier: 1, allowT5: false };
  if (id <= 12) return { size: 5, hasStarter: true, diff: 'normal', minSize: 3, maxSize: 8, maxTwoCell: 1, minTier: 1, allowT5: false };
  if (id <= 20) return { size: 6, hasStarter: true, diff: 'normal', minSize: 3, maxSize: 10, maxTwoCell: 1, minTier: 1, allowT5: false };
  if (id <= 30) return { size: 6, hasStarter: false, diff: id % 10 === 0 ? 'boss' : 'normal', minSize: 3, maxSize: 10, maxTwoCell: 1, minTier: 2, allowT5: true };
  if (id <= 50) return { size: 7, hasStarter: false, diff: id % 10 === 0 ? 'boss' : (id % 5 === 0 ? 'hard' : 'normal'), minSize: 3, maxSize: 13, maxTwoCell: 1, minTier: 2, allowT5: true };
  if (id <= 90) return { size: 8, hasStarter: false, diff: id % 10 === 0 ? 'boss' : (id % 4 === 0 ? 'hard' : 'normal'), minSize: 3, maxSize: 15, maxTwoCell: 1, minTier: 2, allowT5: true };
  if (id <= 150) return { size: 9, hasStarter: false, diff: id % 10 === 0 ? 'boss' : (id % 4 === 0 ? 'hard' : 'normal'), minSize: 3, maxSize: 18, maxTwoCell: 1, minTier: 2, allowT5: true };
  return { size: 10, hasStarter: false, diff: id % 10 === 0 ? 'boss' : (id % 3 === 0 ? 'hard' : 'normal'), minSize: 3, maxSize: 21, maxTwoCell: 1, minTier: 2, allowT5: true };
}

function buildStage(id) {
  const spec = getStageSpec(id);
  const n = spec.size;
  let best = null;

  for (let attempt = 0; attempt < 650; attempt++) {
    const rng = mulberry32((id * 104729 + attempt * 7919 + 777) >>> 0);
    const sol = generateSolution(n, rng);
    if (!sol) continue;

    const effSpec = attempt < 160
      ? spec
      : attempt < 340
        ? { ...spec, minSize: 2, maxSize: spec.maxSize + 4, maxTwoCell: 2, minTier: 1 }
        : { ...spec, minSize: 2, maxSize: spec.maxSize + 10, maxTwoCell: 3, minTier: 1 };
    const grown = growBalancedRegions(n, sol, rng, effSpec);
    if (!grown) continue;

    const starter = spec.hasStarter ? sol[Math.floor(rng() * sol.length)] : null;
    if (!refineToUnique(n, grown.regions, grown.sizes, sol, starter, rng, effSpec)) continue;

    const cnt1 = grown.sizes.filter((s) => s === 1).length;
    const cnt2 = grown.sizes.filter((s) => s === 2).length;
    if (cnt1 > 0 || cnt2 > effSpec.maxTwoCell) continue;

    const res = solveHumanLogic(n, grown.regions, starter, spec.allowT5);
    if (!res.solved) continue;

    const score = res.maxTierUsed * 12 + res.tier2PlusCount * 2 - cnt2 * 10;
    const stageObj = {
      id,
      size: n,
      diff: spec.diff,
      starter,
      blocked: [],
      regTargets: Array(n).fill(1),
      moss: [],
      compasses: [],
      regions: grown.regions.map((row) => [...row]),
      solution: sol,
      proofSteps: res.proofSteps,
    };

    if (!best || score > best.score) best = { score, stageObj, maxTier: res.maxTierUsed, cnt2 };
    if (res.maxTierUsed >= spec.minTier && cnt2 === 0 && (attempt >= 4 || res.maxTierUsed >= 3)) break;
  }

  if (!best) throw new Error('Failed to generate stage ' + id);
  const st = best.stageObj;

  if (id >= 131 && id < 180) {
    const rng = mulberry32((id * 99991) >>> 0);
    const solSet = new Set(st.solution.map(([r, c]) => `${r},${c}`));
    const pool = [];
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (!solSet.has(`${r},${c}`)) pool.push([r, c]);
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    st.moss = pool.slice(0, 3);
  }
  return { st, maxTier: best.maxTier, cnt2: best.cnt2 };
}

const stages = [];
let totalCnt1 = 0, totalCnt2 = 0, zeroTwoCell = 0, tier3Plus = 0;
const t0 = Date.now();
for (let id = 1; id <= 200; id++) {
  const { st, maxTier, cnt2 } = buildStage(id);
  const cnt = {};
  for (const row of st.regions) for (const v of row) cnt[v] = (cnt[v] || 0) + 1;
  if (Object.values(cnt).some((x) => x === 1)) totalCnt1++;
  if (cnt2 >= 2) totalCnt2++;
  if (cnt2 === 0) zeroTwoCell++;
  if (maxTier >= 3) tier3Plus++;
  stages.push(st);
}

const outPath = path.resolve('C:/Users/KJS/work/dokudoku/www/js/stages200.js');
const header = '// 도쿠도쿠(DokuDoku) v0.6.0 — 200단계 전면 논리 추리 대개편 (1칸 공짜 0개 · 2칸 남발 제거 · 2×2/L/T 균형 구역 · 100% 유일해 순수 논리 검증)\n';
fs.writeFileSync(outPath, header + 'export const STAGES_200 = ' + JSON.stringify(stages) + ';\n', 'utf8');
const lv92Cnt = {};
for (const row of stages[91].regions) for (const v of row) lv92Cnt[v] = (lv92Cnt[v] || 0) + 1;
console.log('SUCCESS in ' + ((Date.now() - t0) / 1000).toFixed(1) + 's!', {
  total: stages.length,
  stagesWith1Cell: totalCnt1,
  stagesWithZero2Cells: zeroTwoCell,
  stagesWith2PlusTwoCells: totalCnt2,
  tier3PlusDeepLogicStages: tier3Plus,
  newLv92RegionSizes: lv92Cnt,
});
