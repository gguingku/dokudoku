// 200단계 검사: 답이 하나뿐인지, 힌트 순서가 말이 되는지, 장애물이 있어도 끝까지 풀리는지.
import { STAGES_200 } from '../../www/js/stages200.js';
import { DokuEngine } from '../../www/js/engine.js';
const bad = []; const cnt = { rock: 0, ice: 0, squirrel: 0 };
function solve(p) { // 답을 2개까지만 센다
  const n = p.size; const rock = new Set((p.blocked || []).map(String)); const cols = Array(n).fill(0); const reg = [...p.regTargets]; const pos = []; let found = 0;
  const comp = p.compasses || [];
  const ok = (r, c) => comp.every(([a, b, d]) => {
    if (d === 'R' && r === a) return c > b; if (d === 'L' && r === a) return c < b;
    if (d === 'D' && c === b) return r > a; if (d === 'U' && c === b) return r < a; return true;
  });
  (function go(r) {
    if (found > 1) return; if (r === n) { found++; return; }
    for (let c = 0; c < n; c++) {
      if (cols[c] || rock.has(`${r},${c}`) || !reg[p.regions[r][c]] || (r && Math.abs(pos[r - 1] - c) < 2) || !ok(r, c)) continue;
      if (p.starter && p.starter[0] === r && p.starter[1] !== c) continue;
      cols[c] = 1; reg[p.regions[r][c]]--; pos[r] = c; go(r + 1); cols[c] = 0; reg[p.regions[r][c]]++;
    }
  })(0);
  return found;
}
for (const p of STAGES_200) {
  const s = solve(p); if (s !== 1) bad.push(`${p.id}: 답 ${s}개`);
  const sol = new Set(p.solution.map(String));
  for (const b of p.blocked) if (sol.has(String(b))) bad.push(`${p.id}: 바위가 정답 위`);
  const busy = [...p.blocked, ...(p.ice || []), ...(p.moss || []), ...(p.compasses || []).map((c) => c.slice(0, 2)), ...(p.squirrel ? [p.squirrel] : []), ...(p.starter ? [p.starter] : [])].map(String);
  if (new Set(busy).size !== busy.length) bad.push(`${p.id}: 칸이 겹침`);
  cnt.rock += p.blocked.length > 0; cnt.ice += !!p.ice; cnt.squirrel += !!p.squirrel;
  // 사람처럼 얼음을 두 번 두드리고 다람쥐를 쫓으며, 순서를 섞어 20번 끝까지 푼다
  for (let k = 0; k < 20; k++) {
    const e = new DokuEngine(p); const todo = p.solution.filter(([r, c]) => e.grid[r][c] !== 2).sort(() => Math.random() - 0.5);
    for (const [r, c] of todo) {
      if (k % 4 === 3) { const h = e.getLogicalHint(); e.clearObstacle(h.r, h.c); if (!e.placeAcorn(h.r, h.c, true).ok) { bad.push(`${p.id}: 힌트로 못 놓음`); break; } e.moveSquirrel(); continue; }
      while (e.getIce(r, c)) e.hitIce(r, c);
      if (e.isSquirrel(r, c)) e.moveSquirrel();
      if (e.isOccupied(r, c) || !e.placeAcorn(r, c, k % 2 === 1).ok) { bad.push(`${p.id}: 못 놓음 ${r},${c}`); break; }
      if (e.squirrel) { e.moveSquirrel(); if (e.squirrel && e.grid[e.squirrel[0]][e.squirrel[1]] > 1) bad.push(`${p.id}: 다람쥐가 말 위`); }
    }
    if (!e.cleared) { bad.push(`${p.id}: 완성 안 됨`); break; }
  }
}
console.log(cnt); if (bad.length) { console.log(bad.slice(0, 20), bad.length); process.exit(1); } console.log('PASS: 200단계 모두 답 하나, 끝까지 풀림');
