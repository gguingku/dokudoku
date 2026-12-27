// 200단계에 바위·얼음·다람쥐를 놓는다. 색 구역과 정답, 나뭇잎 칸은 바꾸지 않는다. 여러 번 돌려도 결과가 같다.
// 사용: node tools/obstacles/place.mjs
import fs from 'node:fs';
const FILE = new URL('../../www/js/stages200.js', import.meta.url);
const { STAGES_200 } = await import(FILE);
const text = fs.readFileSync(FILE, 'utf8');

const rng = (s) => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
// 바위 31단계, 얼음 61단계, 다람쥐 91단계부터. 네 판을 한 묶음으로 섞고 가끔 쉬어 간다.
function plan(id) {
  if (id < 31) return '';
  if (id < 61) return ['', 'R', 'R', 'R'][id % 4];
  if (id < 91) return ['RI', 'I', 'I', 'R'][id % 4];
  if (id < 131) return ['RI', 'RS', 'I', 'S'][id % 4];
  return ['I', 'R', 'S', 'RI'][id % 4];
}
const key = (r, c) => `${r},${c}`;
function connected(cells) {
  const left = new Set(cells); const q = [cells[0]]; left.delete(cells[0]);
  while (q.length) { const [r, c] = q.pop().split(',').map(Number); for (const k of [key(r + 1, c), key(r - 1, c), key(r, c + 1), key(r, c - 1)]) if (left.delete(k)) q.push(k); }
  return left.size === 0;
}
for (const p of STAGES_200) {
  const n = p.size; const rand = rng(p.id * 7919 + 17); const kinds = plan(p.id);
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = (rand() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const sol = new Set(p.solution.map(([r, c]) => key(r, c)));
  const kept = new Set([...(p.moss || []), ...(p.compasses || []), ...(p.starter ? [p.starter] : [])].map(([r, c]) => key(r, c)));
  const cells = []; for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) cells.push([r, c]);
  const rocks = []; const ice = []; delete p.ice; delete p.squirrel;
  const isRock = (r, c) => rocks.some(([a, b]) => a === r && b === c);
  if (kinds.includes('R')) {
    const want = Math.max(2, n - 5) - (kinds.length > 1 || p.moss.length ? 1 : 0);
    for (const [r, c] of shuffle([...cells])) {
      if (rocks.length >= want) break;
      if (sol.has(key(r, c)) || kept.has(key(r, c))) continue;
      if (rocks.some(([a, b]) => Math.max(Math.abs(a - r), Math.abs(b - c)) < 2 || a === r || b === c)) continue;
      const g = p.regions[r][c]; const rest = cells.filter(([a, b]) => p.regions[a][b] === g && !(a === r && b === c) && !isRock(a, b)).map(([a, b]) => key(a, b));
      // 구역이 너무 좁아지거나 둘로 갈라지면 답이 뻔해지거나 헷갈리므로 건너뛴다
      if (rest.length < 4 * p.regTargets[g] || !connected(rest)) continue;
      rocks.push([r, c]);
    }
  }
  if (kinds.includes('I')) {
    const want = Math.max(3, n - 4) - (kinds.length > 1 || p.moss.length ? 1 : 0); const wantSol = Math.round(want * 0.5); let s = 0;
    // 얼음이 정답 자리에만 얼면 힌트가 되므로 절반만 정답 자리에 얼린다
    for (const [r, c] of shuffle([...cells])) {
      if (ice.length >= want) break;
      if (kept.has(key(r, c)) || isRock(r, c) || ice.some(([a, b]) => Math.max(Math.abs(a - r), Math.abs(b - c)) < 2)) continue;
      const on = sol.has(key(r, c)); if (on ? s >= wantSol : ice.length - s >= want - wantSol) continue;
      if (on) s++; ice.push([r, c]);
    }
  }
  p.blocked = rocks;
  if (ice.length) p.ice = ice;
  if (kinds.includes('S')) p.squirrel = shuffle(cells.filter(([r, c]) => !kept.has(key(r, c)) && !isRock(r, c) && !ice.some(([a, b]) => a === r && b === c)))[0];
}
const a = text.indexOf('['); const b = text.lastIndexOf(']');
fs.writeFileSync(FILE, text.slice(0, a) + JSON.stringify(STAGES_200) + text.slice(b + 1));
