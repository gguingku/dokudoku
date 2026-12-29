// 판 검사 (정식 300판. 맛보기 30판은 node check.mjs 30): 답이 하나뿐인지, 단서마다 꼭 필요한지, 방해꾼이 실제로 방해하는지, 힌트만 써도·아무 순서로 풀어도 끝나는지
import { DokuEngine } from '../../www/js/engine.js';
const FULL = process.argv[2] !== '30'; const STAGES_30 = FULL ? (await import(process.argv[3] || '../../www/js/stages300.js')).STAGES_300 : (await import('../../www/js/stages30.js')).STAGES_30;
const bad = []; const cnt = {};
function answers(p, skip = -1) {
  const n = p.size; const rock = new Set(p.blocked.map(String)); const cols = Array(n).fill(0); const reg = [...p.regTargets]; const pos = []; let found = 0; let same = false;
  const comp = (r, c) => p.compasses.every(([a, b, d]) => (d === 'R' && r === a ? c > b : d === 'L' && r === a ? c < b : d === 'D' && c === b ? r > a : d === 'U' && c === b ? r < a : true));
  (function go(r) {
    if (r === n) {
      const on = new Set(pos.map((c, i) => i * n + c)); const ok = (p.clues || []).every(([k, x, b, t], i) => i === skip || (k === 'cap' ? b.filter((y) => on.has(y)).length === t : on.has(x) !== on.has(b[0])));
      if (ok) { found++; same = p.solution.every(([a, b]) => on.has(a * n + b)); } return;
    }
    for (let c = 0; c < n; c++) {
      if (cols[c] || rock.has(`${r},${c}`) || !reg[p.regions[r][c]] || (r && Math.abs(pos[r - 1] - c) < 2) || !comp(r, c) || (p.starter && p.starter[0] === r && p.starter[1] !== c)) continue;
      cols[c] = 1; reg[p.regions[r][c]]--; pos[r] = c; go(r + 1); cols[c] = 0; reg[p.regions[r][c]]++;
    }
  })(0);
  return [found, same];
}
const has = { 바위: (p) => p.blocked.length > (p.clues || []).filter((q) => q[0] === 'cap').length, 버섯: (p) => p.clues?.some((q) => q[0] === 'cap'), 나침반: (p) => p.compasses.length, 쌍둥이: (p) => p.regTargets.includes(2), 짝씨앗: (p) => p.clues?.some((q) => q[0] === 'seed'), 너구리: (p) => p.coon, 주문: (p) => p.orders, 말벌집: (p) => p.hive !== undefined };
for (const p of STAGES_30) {
  const [k, same] = answers(p); if (k !== 1 || !same) bad.push(`${p.id}: 답 ${k}개`);
  (p.clues || []).forEach((q, i) => { if (answers(p, i)[0] < 2) bad.push(`${p.id}: 없어도 되는 단서 ${i}`); });
  const what = Object.keys(has).filter((h) => has[h](p)); for (const h of what) (cnt[h] ??= []).push(p.id); if (what.length > 3 && p.id % 30) bad.push(`${p.id}: 재료 ${what.length}가지`);
  const n = p.size; let steal = 0; let lost = 0; let clean = 0; const T = FULL ? 60 : 200;
  for (let t = 0; t < T; t++) { // 아무 순서로, 막히면 다른 칸부터
    const e = new DokuEngine(p); let guard = 0; let hurt = 0;
    while (!e.cleared && guard++ < 200) {
      const can = p.solution.filter(([r, c]) => e.grid[r][c] !== 2 && !e.isCoon(r, c) && e.isOrdered(r, c)); if (!can.length) { bad.push(`${p.id}: 막다른 판`); break; }
      const [r, c] = can[Math.floor(Math.random() * can.length)]; const res = e.placeAcorn(r, c, t % 2 === 0); if (!res.ok) { bad.push(`${p.id}: 못 놓음`); break; }
      if (res.foe.stolen) { steal++; hurt = 1; } if (res.foe.stung) { lost++; hurt = 1; e.refillLives(); }
      if (t % 5 === 0 && Math.random() < 0.3) e.undo();
    }
    if (!e.cleared) { bad.push(`${p.id}: 완성 안 됨`); break; } clean += !hurt;
  }
  const h = new DokuEngine(p); let g = 0; let hs = 0; let hl = 0;
  while (!h.cleared && g++ < 60) { const q = h.getLogicalHint(); const res = q && h.placeAcorn(q.r, q.c); if (!res?.ok) { bad.push(`${p.id}: 힌트로 못 놓음`); break; } hs += res.foe.stolen ? 1 : 0; hl += res.foe.stung ? 1 : 0; }
  if (hl) bad.push(`${p.id}: 힌트를 따라가면 벌에 쏘임`);
  if (p.coon && !steal) bad.push(`${p.id}: 너구리가 한 번도 못 훔침`); if (p.hive !== undefined && !lost) bad.push(`${p.id}: 벌이 한 번도 안 쏨`);
  const seen = new Set([...p.blocked, ...p.compasses.map((c) => c.slice(0, 2)), ...(p.clues || []).filter((q) => q[0] === 'seed').flatMap((q) => [q[1], q[2][0]].map((x) => [Math.floor(x / n), x % n]))].map(String));
  if (seen.size !== p.blocked.length + p.compasses.length + 2 * (p.clues || []).filter((q) => q[0] === 'seed').length) bad.push(`${p.id}: 칸이 겹침`);
  if (!FULL && (p.coon || p.hive !== undefined)) console.log(p.id, p.coon ? `너구리 훔침 평균 ${(steal / T).toFixed(2)}` : `벌침 평균 ${(lost / T).toFixed(2)}`, `아무 순서로 무사 ${(clean / T * 100).toFixed(0)}%`, `힌트만: 훔침 ${hs}`);
}
console.log(FULL ? Object.fromEntries(Object.entries(cnt).map(([k, v]) => [k, v.length])) : cnt); if (FULL && !process.argv[3] && (STAGES_30.length !== 300 || STAGES_30.some((p, i) => p.id !== i + 1 || !p.size || !p.diff))) bad.push('300판이 차례대로 있지 않음');
if (Object.keys(cnt).length !== 8) bad.push('8가지가 다 나오지 않음');
if (bad.length) { console.log(bad.slice(0, 20), bad.length); process.exit(1); } console.log(`PASS: ${STAGES_30.length}판 모두 답 하나, 8가지 모두 등장, 끝까지 풀림`);
