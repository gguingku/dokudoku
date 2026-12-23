// 도쿠도쿠(DokuDoku) v0.6.16 — 본편 200단계와 100% 비중복·유일해 검증 요일별 전용 데일리 퍼즐 56종 생성기
import fs from 'node:fs';
import path from 'node:path';
import { STAGES_200 } from '../www/js/stages200.js';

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
  const cols = Array.from({ length: n }, (_, i) => i);
  const sol = [];
  const used = new Array(n).fill(false);

  function bt(r) {
    if (r === n) return true;
    const order = cols.slice();
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    for (const c of order) {
      if (used[c]) continue;
      if (r > 0 && Math.abs(sol[r - 1][1] - c) <= 1) continue;
      used[c] = true;
      sol.push([r, c]);
      if (bt(r + 1)) return true;
      sol.pop();
      used[c] = false;
    }
    return false;
  }

  return bt(0) ? sol : null;
}

function generateRegions(n, sol, rng) {
  const reg = Array.from({ length: n }, () => Array(n).fill(-1));
  const frontiers = Array.from({ length: n }, () => []);
  const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];

  for (let i = 0; i < n; i++) {
    const [r, c] = sol[i];
    reg[r][c] = i;
    for (const [dr, dc] of dirs) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr >= 0 && nr < n && nc >= 0 && nc < n) {
        frontiers[i].push([nr, nc]);
      }
    }
  }

  const weights = Array.from({ length: n }, (_, i) => (i < 2 ? 0.25 : 0.6 + rng() * 1.8));
  let filled = n;
  const total = n * n;
  while (filled < total) {
    const active = [];
    let sumW = 0;
    for (let i = 0; i < n; i++) {
      frontiers[i] = frontiers[i].filter(([r, c]) => reg[r][c] === -1);
      if (frontiers[i].length > 0) {
        active.push(i);
        sumW += weights[i];
      }
    }
    if (active.length === 0) return null;
    let pick = rng() * sumW;
    let pickReg = active[active.length - 1];
    for (const i of active) {
      pick -= weights[i];
      if (pick <= 0) {
        pickReg = i;
        break;
      }
    }
    const f = frontiers[pickReg];
    const idx = Math.floor(rng() * f.length);
    const [r, c] = f.splice(idx, 1)[0];
    if (reg[r][c] !== -1) continue;
    reg[r][c] = pickReg;
    filled++;
    for (const [dr, dc] of dirs) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr >= 0 && nr < n && nc >= 0 && nc < n && reg[nr][nc] === -1) {
        frontiers[pickReg].push([nr, nc]);
      }
    }
  }
  return reg;
}

function countSolutions(n, regions, fixed = [], limit = 2) {
  const fixedRow = new Map();
  for (const [r, c] of fixed) fixedRow.set(r, c);
  const usedCol = new Array(n).fill(false);
  const usedReg = new Array(n).fill(false);
  const chosenCol = new Array(n).fill(-1);
  let count = 0;

  function bt(r) {
    if (count >= limit) return;
    if (r === n) {
      count++;
      return;
    }
    if (fixedRow.has(r)) {
      const c = fixedRow.get(r);
      const rg = regions[r][c];
      if (usedCol[c] || usedReg[rg]) return;
      if (r > 0 && Math.abs(chosenCol[r - 1] - c) <= 1) return;
      usedCol[c] = true;
      usedReg[rg] = true;
      chosenCol[r] = c;
      bt(r + 1);
      chosenCol[r] = -1;
      usedCol[c] = false;
      usedReg[rg] = false;
      return;
    }
    for (let c = 0; c < n; c++) {
      if (usedCol[c]) continue;
      if (r > 0 && Math.abs(chosenCol[r - 1] - c) <= 1) continue;
      const rg = regions[r][c];
      if (usedReg[rg]) continue;
      usedCol[c] = true;
      usedReg[rg] = true;
      chosenCol[r] = c;
      bt(r + 1);
      chosenCol[r] = -1;
      usedCol[c] = false;
      usedReg[rg] = false;
      if (count >= limit) return;
    }
  }

  bt(0);
  return count;
}

// 본편 200단계 시그니처 수집 (100% 비중복 보장)
const existingSigs = new Set(STAGES_200.map((p) => JSON.stringify(p.regions)));
const rng = mulberry32(20261223);

// 요일별 난이도 설계: 0=일(8x8), 1=월(6x6), 2=화(6x6), 3=수(7x7), 4=목(7x7), 5=금(8x8), 6=토(8x8)
const DAY_SPEC = [
  { day: 0, labelKo: '일요 스페셜', labelEn: 'Sunday Special', size: 8, fixedCount: 0, tier: 'hard' },
  { day: 1, labelKo: '월요 워밍업', labelEn: 'Monday Warm-up', size: 6, fixedCount: 1, tier: 'easy' },
  { day: 2, labelKo: '화요 산책', labelEn: 'Tuesday Stroll', size: 6, fixedCount: 1, tier: 'easy' },
  { day: 3, labelKo: '수요 추리', labelEn: 'Wednesday Logic', size: 7, fixedCount: 0, tier: 'medium' },
  { day: 4, labelKo: '목요 공방', labelEn: 'Thursday Craft', size: 7, fixedCount: 0, tier: 'medium' },
  { day: 5, labelKo: '금요 도전', labelEn: 'Friday Challenge', size: 8, fixedCount: 0, tier: 'hard' },
  { day: 6, labelKo: '토요 마스터', labelEn: 'Saturday Master', size: 8, fixedCount: 0, tier: 'hard' },
];

const WEEKS = 8;
const dailyByDay = Array.from({ length: 7 }, () => []);

for (const spec of DAY_SPEC) {
  let attempts = 0;
  while (dailyByDay[spec.day].length < WEEKS && attempts < 200000) {
    attempts++;
    const sol = generateSolution(spec.size, rng);
    if (!sol) continue;
    const regions = generateRegions(spec.size, sol, rng);
    if (!regions) continue;
    const sig = JSON.stringify(regions);
    if (existingSigs.has(sig)) continue;
    const fixed = spec.fixedCount > 0 ? [sol[Math.floor(rng() * sol.length)]] : [];
    if (countSolutions(spec.size, regions, fixed, 2) !== 1) continue;
    existingSigs.add(sig);
    const idx = dailyByDay[spec.day].length;
    dailyByDay[spec.day].push({
      id: 9000 + spec.day * 100 + idx + 1,
      isDaily: true,
      weekday: spec.day,
      tier: spec.tier,
      nameKo: `${spec.labelKo} #${idx + 1}`,
      nameEn: `${spec.labelEn} #${idx + 1}`,
      size: spec.size,
      regions,
      solution: sol,
      fixed,
      blocks: [],
      moss: [],
      compasses: [],
      regTargets: Array(spec.size).fill(1),
    });
  }
  if (dailyByDay[spec.day].length < WEEKS) {
    throw new Error(`Failed to generate ${WEEKS} puzzles for day ${spec.day}`);
  }
}

const outPath = path.resolve('c:/Users/KJS/work/dokudoku/www/js/dailyPuzzles.js');
const content = `// 도쿠도쿠(DokuDoku) v0.6.16 — 본편 200단계와 100% 비중복·유일해 검증 요일별 전용 데일리 퍼즐 (56종)
// 월·화: 6×6 입문 | 수·목: 7×7 보통 | 금·토·일: 8×8 도전

export const DAILY_PUZZLES_BY_DAY = ${JSON.stringify(dailyByDay)};

export function getDailyPuzzleForDate(dateKey) {
  const parts = String(dateKey || '').split('-').map(Number);
  const dt = parts.length === 3 && !parts.some(Number.isNaN)
    ? new Date(parts[0], parts[1] - 1, parts[2])
    : new Date();
  const day = dt.getDay(); // 0=Sun .. 6=Sat
  const epochDays = Math.floor(Date.UTC(dt.getFullYear(), dt.getMonth(), dt.getDate()) / 86400000);
  const weekIdx = Math.abs(Math.floor(epochDays / 7)) % DAILY_PUZZLES_BY_DAY[day].length;
  return DAILY_PUZZLES_BY_DAY[day][weekIdx];
}
`;

fs.writeFileSync(outPath, content, 'utf8');
console.log('PASS: Generated 56 unique non-overlapping weekday daily puzzles -> www/js/dailyPuzzles.js');
