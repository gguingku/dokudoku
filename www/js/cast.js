// 도쿠도쿠 캐릭터 엔진 — 완성된 그림을 순서대로 넘기고, 뛰기·착지·떨림만 스프링으로 더한다.
// 얼굴이나 팔다리를 코드로 그리지 않고, 그림을 늘이거나 휘지 않는다.
import { CAST, SEQ, SHEETS, sheetSrc } from './castData.js';
import { ICONS, iconSrc, drawBubble } from './emotes.js';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t);
const outBack = (t) => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2;
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[(Math.random() * arr.length) | 0];
const REDUCED = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/* ---------- 이미지 ---------- */
const images = new Map();
function getImg(src) {
  let im = images.get(src);
  if (!im) {
    im = new Image();
    im.src = src;
    images.set(src, im);
  }
  return im;
}
const ready = (im) => im && (im.complete === undefined || (im.complete && im.naturalWidth > 0));
// 큰 그림을 작은 칸에 그릴 때 거칠어지지 않게, 쓰는 크기로 한 번 줄여 두고 다시 쓴다
const cuts = new Map();
function cutout(src, sx, sy, sw, sh, px) {
  const key = `${src}|${sx}|${sy}|${px}`;
  let c = cuts.get(key);
  if (c) return c;
  const im = getImg(src);
  if (!ready(im)) return null;
  if (cuts.size > 240) cuts.clear();
  let from = im; let [x, y, w, h] = [sx, sy, sw, sh];
  for (;;) {
    const nw = Math.max(px, Math.ceil(w / 2)); const nh = Math.round((nw * sh) / sw);
    c = document.createElement('canvas'); c.width = nw; c.height = nh;
    const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(from, x, y, w, h, 0, 0, nw, nh);
    if (nw <= px) break;
    from = c; x = 0; y = 0; w = nw; h = nh;
  }
  cuts.set(key, c);
  return c;
}

/* ---------- 자세(포즈) ----------
   단위: 캐릭터 키를 1로 본다. 원점은 두 발 사이 바닥. */
const REST = {
  x: 0, y: 0, rot: 0, sq: 0, bend: 0, scale: 1,
  turn: 0, nod: 0, open: 1, brow: 0, browUp: 0, blush: 0.35,
  lx: -0.4, ly: 0.3, rx: 0.4, ry: 0.3, hand: 0,
  fl: 0, fr: 0, spinX: 1, alpha: 1,
};
// [강성, 감쇠] — 감쇠가 낮은 값은 통통 튄다
const SPRING = {
  x: [260, 26], y: [900, 58], rot: [210, 17], sq: [430, 15], bend: [150, 10], scale: [260, 20],
  turn: [150, 21], nod: [150, 21], open: [900, 56], brow: [260, 28], browUp: [260, 28], blush: [60, 15],
  lx: [230, 19], ly: [230, 19], rx: [230, 19], ry: [230, 19], hand: [300, 30],
  fl: [420, 30], fr: [420, 30], spinX: [900, 60], alpha: [400, 40],
};
const KEYS = Object.keys(REST);

/* ---------- 동작 ----------
   (k: 0~1 진행, t: 경과 초, p: 목표 포즈, a: 배우) */
const hopY = (k, h) => -Math.sin(Math.PI * clamp(k, 0, 1)) * h;
const ACT = {
  // 판에 처음 내려앉기
  place: [0.95, (k, t, p, a) => {
    if (t < 0.17) { a.setNow('y', -1.05 * (1 - (t / 0.17) ** 2)); a.setNow('sq', -0.2); p.sq = -0.2; p.y = 0; p.ly = 0.72; p.ry = 0.72; p.lx = -0.5; p.rx = 0.5; a.face('wow', 'open'); return; }
    if (a.once('land')) { a.vel.sq = 9; a.fx('dust'); }
    if (t < 0.55) { a.face('happy', 'open'); p.ly = 0.66; p.ry = 0.66; p.lx = -0.5; p.rx = 0.5; p.y = hopY((t - 0.26) / 0.28, 0.2); }
    else { a.face('happy', 'smile'); p.blush = 0.8; }
  }],
  pop: [0.4, (k, t, p, a) => { if (a.once('z')) a.setNow('scale', 0.2); a.face('dot', 'smile'); }],
  hop: [0.62, (k, t, p, a) => {
    p.sq = t < 0.12 ? 0.18 : t < 0.42 ? -0.1 : 0.05; p.y = hopY((t - 0.12) / 0.32, 0.26);
    if (t > 0.44 && a.once('l')) { a.vel.sq = 4.5; }
    a.face('happy', 'open'); p.ly = 0.6; p.ry = 0.6;
  }],
  greet: [1.15, (k, t, p, a) => { a.face('dot', 'open'); p.ry = 0.82 ; p.rx = 0.5 + Math.sin(t * 17) * 0.13; p.hand = 1; p.rot = Math.sin(t * 8.5) * 0.05; p.blush = 0.7; }],
  look: [0.9, (k, t, p, a) => { a.face('dot', 'smile'); p.browUp = 0.5; }],
  // 틀린 자리: 놀람 → 두리번 → 퐁
  oops: [1.35, (k, t, p, a) => {
    if (t < 0.15) { a.setNow('y', -0.95 * (1 - (t / 0.15) ** 2)); p.y = 0; a.face('dot', 'open'); p.ly = 0.7; p.ry = 0.7; return; }
    if (a.once('land')) { a.vel.sq = 9; a.fx('dust'); }
    if (t < 0.38) { a.face('dot', 'flat'); return; }
    if (a.once('eek')) { a.fx('bang'); a.vel.y = -5; a.vel.sq = -6; }
    if (t < 1.02) {
      a.face('shock', 'wavy'); p.brow = -0.8; p.browUp = 1; p.x = Math.sin(t * 58) * 0.045; p.lx = -0.4; p.rx = 0.4; p.ly = 0.66 + Math.sin(t * 40) * 0.05; p.ry = 0.66 - Math.sin(t * 40) * 0.05; p.sq = -0.07;
      if (a.every('sw', 0.16)) a.fx('sweat');
    } else {
      a.face('squeeze', 'wavy'); const q = (t - 1.02) / 0.33; p.sq = q < 0.35 ? 0.3 : -0.35; p.y = -ease(clamp((q - 0.3) / 0.7, 0, 1)) * 0.9; p.scale = 1 - ease(clamp((q - 0.4) / 0.6, 0, 1)); a.vel.rot += 0.4;
    }
  }],
  // 이미 있던 말이 부딪힘
  bumped: [1.5, (k, t, p, a) => {
    if (t < 0.3) { a.face('dot', 'flat'); return; }
    if (a.once('b')) { a.fx('bang'); a.vel.y = -4.5; a.vel.sq = -5; }
    if (t < 0.95) { a.face('shock', 'o'); p.browUp = 1; p.x = Math.sin(t * 52) * 0.05; p.ly = 0.62; p.ry = 0.62; p.lx = -0.46; p.rx = 0.46; if (a.every('sw', 0.2)) a.fx('sweat'); }
    else { a.face('dot', 'pout'); p.brow = 0.9; p.lx = -0.36; p.rx = 0.36; p.ly = 0.22; p.ry = 0.22; p.hand = 0; p.fl = Math.max(0, Math.sin(t * 24)) * 0.07; }
  }],
  gasp: [1.1, (k, t, p, a) => { a.face(t < 0.8 ? 'wow' : 'dot', t < 0.8 ? 'o' : 'smile'); p.browUp = 1; p.lx = -0.25; p.rx = 0.25; p.ly = 0.27; p.ry = 0.27; p.sq = -0.05; p.rot = Math.sin(t * 5) * 0.03; }],
  confused: [1.3, (k, t, p, a) => { if (a.once('q')) a.fx('huh'); a.face('dot', 'wavy'); p.rot = 0.17 * Math.sin(Math.min(1, t * 3) * Math.PI / 2); p.brow = -0.4; p.browUp = 0.8; p.rx = 0.26; p.ry = 0.62; }],
  shy: [1.6, (k, t, p, a) => { a.face('squeeze', 'wavy'); p.blush = 1.2; p.lx = -0.2; p.rx = 0.2; p.ly = 0.5; p.ry = 0.5; p.rot = Math.sin(t * 7) * 0.07; }],
  // 쓰다듬기
  giggle: [1.0, (k, t, p, a) => { a.face('happy', 'open'); p.blush = 1; p.x = Math.sin(t * 34) * 0.03; p.rot = Math.sin(t * 17) * 0.09; p.sq = Math.sin(t * 34) * 0.07; p.lx = -0.3; p.rx = 0.3; p.ly = 0.46; p.ry = 0.46; if (a.once('h')) a.fx('heart'); }],
  flip: [0.95, (k, t, p, a) => { p.sq = t < 0.16 ? 0.24 : 0; const q = clamp((t - 0.16) / 0.5, 0, 1); p.y = hopY(q, 0.62); a.setNow('rot', q * TAU * a.side); p.rot = q * TAU * a.side; if (q >= 1 && a.once('l')) { a.setNow('rot', 0); a.vel.sq = 8; a.fx('dust'); a.fx('spark'); } if (q >= 1) p.rot = 0; a.face(q < 1 ? 'happy' : 'star', 'open'); p.ly = 0.7; p.ry = 0.7; }],
  dizzy: [2.2, (k, t, p, a) => { a.face('spiral', 'wavy'); p.rot = Math.sin(t * 6) * 0.2; p.x = Math.cos(t * 6) * 0.05; p.bend = Math.sin(t * 6 + 1) * 0.1; if (a.every('d', 0.4)) a.fx('star'); }],
  // 줄 완성
  sing: [1.5, (k, t, p, a) => { a.face('closed', 'open'); p.bend = Math.sin(t * 8) * 0.12; p.rot = Math.sin(t * 8) * 0.08; p.y = -Math.abs(Math.sin(t * 8)) * 0.07; p.ly = 0.55 + Math.sin(t * 8) * 0.18; p.ry = 0.55 - Math.sin(t * 8) * 0.18; if (a.every('n', 0.45)) a.fx('note'); }],
  cheer: [1.35, (k, t, p, a) => { const b = t / 0.45; p.y = hopY(b % 1, 0.32); p.sq = b % 1 < 0.12 ? 0.18 : -0.05; a.face('happy', 'open'); p.hand = 1; p.ly = 0.86; p.ry = 0.86; p.lx = -0.44 + Math.sin(t * 20) * 0.06; p.rx = 0.44 + Math.sin(t * 20) * 0.06; p.blush = 0.9; if (a.once('s')) a.fx('spark'); }],
  proud: [1.4, (k, t, p, a) => { a.face('happy', 'smile'); p.lx = -0.34; p.rx = 0.34; p.ly = 0.24; p.ry = 0.24; p.bend = -0.03; p.sq = -0.06; p.nod = -0.6; p.blush = 0.9; if (t > 0.3 && a.once('s')) a.fx('spark'); }],
  point: [1.8, (k, t, p, a) => { a.face('dot', 'open'); const s = a.lookX >= 0 ? 1 : -1; if (s > 0) { p.rx = 0.62; p.ry = 0.5 + Math.sin(t * 10) * 0.04; } else { p.lx = -0.62; p.ly = 0.5 + Math.sin(t * 10) * 0.04; } p.rot = s * 0.07; p.browUp = 0.6; }],
  think: [2.4, (k, t, p, a) => { a.face('dot', 'flat'); p.rx = 0.14; p.ry = 0.3; p.turn = -0.5; p.nod = -0.7; p.rot = -0.07 + Math.sin(t * 2.4) * 0.02; p.browUp = 0.7; if (a.every('h', 1.1)) a.fx('dots'); }],
  nervous: [1.5, (k, t, p, a) => { a.face('dot', 'wavy'); p.brow = -0.9; p.browUp = 0.6; p.lx = -0.13; p.rx = 0.13; p.ly = 0.27; p.ry = 0.27; if (a.once('s')) a.fx('sweat'); }],
  // 끝까지 완성: 셋 중 하나로 춤
  dance0: [99, (k, t, p, a) => { const b = t * 2 * Math.PI; p.y = -Math.abs(Math.sin(b)) * 0.2; p.sq = Math.cos(b * 2) * 0.09; p.rot = Math.sin(b) * 0.13; a.face(Math.floor(t * 2) % 4 === 3 ? 'star' : 'happy', 'open'); p.hand = 1; p.ly = 0.7 + Math.sin(b) * 0.2; p.ry = 0.7 - Math.sin(b) * 0.2; p.lx = -0.46; p.rx = 0.46; p.blush = 0.9; if (a.every('n', 0.9)) a.fx('note'); }],
  dance1: [99, (k, t, p, a) => { const b = t * 2 * Math.PI; const s = Math.sin(b); p.bend = s * 0.17; p.x = s * 0.07; p.y = -Math.abs(Math.cos(b)) * 0.07; a.face('closed', 'open'); p.lx = s > 0 ? -0.2 : -0.56; p.rx = s > 0 ? 0.56 : 0.2; p.ly = s > 0 ? 0.36 : 0.82; p.ry = s > 0 ? 0.82 : 0.36; p.hand = 1; p.fl = Math.max(0, s) * 0.1; p.fr = Math.max(0, -s) * 0.1; p.blush = 0.9; if (a.every('n', 1)) a.fx('note'); }],
  dance2: [99, (k, t, p, a) => { const c = t % 2; if (c < 1) { const q = clamp(c / 0.7, 0, 1); p.y = hopY(q, 0.42); p.spinX = Math.cos(q * TAU); p.ly = 0.85; p.ry = 0.85; a.face('happy', 'open'); } else { const s = Math.sin((c - 1) * TAU * 2); p.rot = s * 0.16; p.ly = 0.5; p.ry = 0.5; p.lx = -0.4 + s * 0.12; p.rx = 0.4 + s * 0.12; a.face('star', 'open'); } p.hand = 1; p.blush = 0.9; if (a.every('s', 1.2)) a.fx('spark'); }],
  // 구슬 소진
  cry: [99, (k, t, p, a) => { a.face('cry', 'frown'); p.brow = -1; p.browUp = 0.7; p.sq = 0.1 + Math.abs(Math.sin(t * 5)) * 0.05; p.nod = 0.5; p.lx = -0.2; p.rx = 0.2; p.ly = 0.42 + Math.sin(t * 10) * 0.03; p.ry = 0.42 - Math.sin(t * 10) * 0.03; if (a.every('c', 0.22)) a.fx('tear'); }],
  faint: [99, (k, t, p, a) => { a.face('spiral', 'wavy'); const q = clamp(t / 0.4, 0, 1); p.rot = a.side * 1.3 * outBack(q); p.x = -a.side * 0.36 * q; p.y = -0.12; p.ly = 0.5; p.ry = 0.5; if (a.every('d', 0.8)) a.fx('star'); }],
  // 가만히 있을 때 버릇
  yawn: [2.0, (k, t, p, a) => { const o = t > 0.3 && t < 1.4; a.face(o ? 'closed' : 'sleepy', o ? 'yawn' : 'flat'); p.sq = -0.05 * ease(clamp((t - 0.2) / 0.5, 0, 1)) * (1 - ease(clamp((t - 1.3) / 0.5, 0, 1))); p.nod = o ? -0.8 : 0.3; p.ry = o ? 0.44 : 0.3; p.rx = o ? 0.16 : 0.4; p.ly = o ? 0.85 : 0.3; }],
  sleep: [99, (k, t, p, a) => { a.face('closed', 'tiny'); p.sq = (0.035 + Math.sin(t * 1.9) * 0.02) * ease(clamp(t, 0, 1)); p.rot = a.side * 0.1 * ease(clamp(t / 1.2, 0, 1)); p.nod = 0.7; p.ly = 0.2; p.ry = 0.2; if (a.every('z', 1.5)) a.fx('zzz'); }],
  stretch: [1.4, (k, t, p, a) => { const u = Math.sin(k * Math.PI); p.sq = -0.17 * u; p.ly = 0.3 + 0.62 * u; p.ry = 0.3 + 0.62 * u; p.lx = -0.3; p.rx = 0.3; p.bend = Math.sin(t * 5) * 0.08; a.face('closed', k > 0.7 ? 'smile' : 'cat'); }],
  hum: [2.0, (k, t, p, a) => { p.bend = Math.sin(t * 6.3) * 0.08; p.rot = Math.sin(t * 6.3) * 0.05; a.face('closed', 'smile'); if (a.every('n', 0.8)) a.fx('note'); p.fr = Math.max(0, Math.sin(t * 6.3)) * 0.06; }],
  peek: [1.8, (k, t, p, a) => { p.turn = k < 0.45 ? -1 : k < 0.9 ? 1 : 0; p.rot = p.turn * 0.05; a.face('dot', 'cat'); p.browUp = 0.5; }],
  sneeze: [1.4, (k, t, p, a) => { if (t < 0.8) { a.face('sleepy', 'o'); p.nod = -0.9 * (t / 0.8); p.sq = -0.12 * (t / 0.8); } else { if (a.once('a')) { a.vel.sq = 10; a.vel.rot = 3 * a.side; a.fx('dust'); } a.face('squeeze', 'wavy'); p.nod = 0.8; p.blush = 0.9; } }],
  breathe: [2.4, (k, t, p) => { p.sq = -0.04 * Math.sin(k * Math.PI) ** 2; }],
  wiggle: [1.1, (k, t, p, a) => { p.bend = Math.sin(t * 17) * 0.09; a.face('dot', 'cat'); }],
};
const IDLES = ['breathe', 'breathe', 'breathe', 'hum', 'stretch', 'yawn', 'hop', 'greet'];


/* ---------- 이펙트 입자 ---------- */
class Particles {
  constructor() { this.list = []; }
  add(o) { if (this.list.length < 260) this.list.push({ t: 0, vx: 0, vy: 0, g: 0, r: 0, vr: 0, s: 1, life: 1, ...o }); }
  step(dt) {
    for (const q of this.list) { q.t += dt; q.vy += q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.r += q.vr * dt; if (q.drag) { q.vx *= 1 - q.drag * dt; q.vy *= 1 - q.drag * dt; } }
    this.list = this.list.filter((q) => q.t < q.life);
  }
  draw(g) {
    for (const q of this.list) {
      if (q.t < 0) continue;
      const k = q.t / q.life;
      g.save();
      g.translate(q.x + (q.sway ? Math.sin(q.t * 4 + q.sway) * q.s * 0.35 : 0), q.y);
      g.rotate(q.r);
      g.globalAlpha = k > 0.65 ? (1 - k) / 0.35 : 1;
      const grow = q.pop ? outBack(clamp(q.t / 0.16, 0, 1)) : 1;
      drawGlyph(g, q.kind, q.s * grow, q.c, k, q);
      g.restore();
    }
  }
}
let starImg = null;
function drawGlyph(g, kind, s, c, k, q) {
  g.lineCap = 'round'; g.lineJoin = 'round';
  switch (kind) {
    case 'dust': g.globalAlpha *= 0.75; g.fillStyle = c || '#FFF6E4'; g.beginPath(); g.arc(0, 0, s * (0.5 + k * 0.9), 0, TAU); g.fill(); break;
    case 'drop': g.fillStyle = '#7CC4F0'; g.strokeStyle = '#FFFFFF'; g.lineWidth = s * 0.16; g.beginPath(); g.moveTo(0, -s * 0.75); g.bezierCurveTo(s * 0.65, 0, s * 0.5, s * 0.6, 0, s * 0.6); g.bezierCurveTo(-s * 0.5, s * 0.6, -s * 0.65, 0, 0, -s * 0.75); g.stroke(); g.fill(); break;
    case 'text': g.font = `900 ${s}px 'Pretendard','Noto Sans KR',system-ui,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.strokeStyle = '#FFFDF6'; g.lineWidth = s * 0.26; g.strokeText(q.txt, 0, 0); g.fillStyle = c; g.fillText(q.txt, 0, 0); break;
    case 'heart': g.fillStyle = c || '#EC6E7C'; g.strokeStyle = '#FFFDF6'; g.lineWidth = s * 0.16; heartPath(g, s * 0.55); g.stroke(); g.fill(); break;
    case 'star': {
      starImg = starImg || getImg('assets/star_gold.png');
      if (ready(starImg)) g.drawImage(starImg, -s / 2, -s / 2, s, s);
      break;
    }
    case 'spark': g.fillStyle = c || '#FFE39A'; g.beginPath(); for (let i = 0; i < 8; i++) { const r = i % 2 ? s * 0.13 : s * 0.55; g.lineTo(Math.cos(i * Math.PI / 4) * r, Math.sin(i * Math.PI / 4) * r); } g.closePath(); g.fill(); break;
    case 'ring': g.globalAlpha *= 1 - k; g.strokeStyle = c || '#FFF3CF'; g.lineWidth = s * 0.12 * (1 - k); g.beginPath(); g.arc(0, 0, s * (0.35 + outBack(Math.min(1, k * 1.2)) * 0.6), 0, TAU); g.stroke(); break;
    case 'paper': g.scale(Math.cos(q.t * q.fl + q.sway), 1); g.fillStyle = c; if (q.leaf) { g.beginPath(); g.moveTo(-s / 2, 0); g.quadraticCurveTo(0, -s * 0.55, s / 2, 0); g.quadraticCurveTo(0, s * 0.55, -s / 2, 0); g.fill(); } else { g.beginPath(); g.roundRect ? g.roundRect(-s / 2, -s * 0.32, s, s * 0.64, s * 0.14) : g.rect(-s / 2, -s * 0.32, s, s * 0.64); g.fill(); } break;
    case 'icon': { const im = cutout(iconSrc(q.icon), 0, 0, 96, 96, Math.min(96, Math.ceil(q.s * 2))); if (im) g.drawImage(im, -s / 2, -s / 2, s, s); break; }
    case 'shard': g.globalAlpha *= 0.9; g.fillStyle = c; g.strokeStyle = '#FFFFFF'; g.lineWidth = s * 0.08; g.beginPath(); g.moveTo(-s * 0.5, -s * 0.2); g.lineTo(s * 0.1, -s * 0.5); g.lineTo(s * 0.5, s * 0.15); g.lineTo(-s * 0.1, s * 0.45); g.closePath(); g.fill(); g.stroke(); break;
    case 'chip': g.fillStyle = c; g.fillRect(-s / 2, -s / 4, s, s / 2); break;
  }
}
function heartPath(g, r) {
  g.beginPath(); g.moveTo(0, r * 0.9); g.bezierCurveTo(-r * 1.5, -r * 0.1, -r * 0.8, -r * 1.2, 0, -r * 0.4); g.bezierCurveTo(r * 0.8, -r * 1.2, r * 1.5, -r * 0.1, 0, r * 0.9); g.closePath();
}

/* ---------- 표정 방식 ----------
   still: true  판 위의 돌은 모두 표정 하나. false면 판 위의 도토리도 표정이 바뀐다
   guide: 안내역을 맡는 캐릭터. 비우면 고른 돌이 맡는다 (v0.7.3 방식: still false, guide '') */
export const castStyle = { still: true, guide: 'guide' };

/* ---------- 배우 한 명 ---------- */
export class Actor {
  constructor(tokenId, particles, piece = false) {
    this.piece = piece; // 판 위의 돌인가 (안내역이면 false)
    this.fxs = particles || new Particles();
    this.size = 60; this.cx = 0; this.cy = 0;
    this.cur = { ...REST }; this.vel = {}; for (const k of KEYS) this.vel[k] = 0;
    this.act = null; this.actT = 0; this.flags = {}; this.queue = [];
    this.eye = 'dot'; this.mouth = 'smile';
    this.t0 = rnd(0, 9); this.blinkAt = rnd(0.5, 3); this.idleAt = rnd(4, 10);
    this.lookX = 0; this.lookY = 0; this.lookUntil = 0;
    this.side = Math.random() < 0.5 ? -1 : 1;
    this.mood = 'calm'; this.idleOn = true; this.dead = false; this.time = 0;
    this.setToken(tokenId);
  }
  setToken(id) {
    if (this.id === id) return;
    this.id = id; this.def = CAST[id] || CAST.acorn;
    if (this.def.img) getImg(this.def.img); else (this.still ? ['idle'] : SHEETS).forEach((n) => getImg(sheetSrc(n, this.def.dir)));
  }
  get still() { return this.piece && castStyle.still; }
  setNow(k, v) { this.cur[k] = v; this.vel[k] = 0; }
  face(e, m) { this.eye = e; this.mouth = m; }
  once(k) { if (this.flags[k]) return false; this.flags[k] = 1; return true; }
  every(k, s) { if (this.time - (this.flags[k] ?? -9) < s) return false; this.flags[k] = this.time; return true; }
  play(name, delay = 0) {
    if (this.dead) return this;
    if (delay > 0) { this.queue.push([name, this.time + delay]); return this; }
    this.act = name; this.actT = 0; this.flags = {}; this.idleAt = this.time + rnd(5, 12);
    return this;
  }
  // 말풍선 하나. 새로 뜨면 앞의 것을 바꾼다
  emote(e, delay = 0, life = 1.5) { if (e && !this.dead) this.emo = { ...e, t: -delay, life }; return this; }
  stop() { this.act = null; this.queue = []; this.setNow('spinX', 1); }
  lookAt(x, y, sec = 1.6) { // 화면 좌표
    const dx = x - this.cx; const dy = y - (this.cy - this.size * 0.5); const d = Math.hypot(dx, dy) || 1;
    const m = clamp(d / (this.size * 1.2), 0, 1);
    this.lookX = (dx / d) * m; this.lookY = (dy / d) * m; this.lookUntil = this.time + sec;
  }
  fx(kind) {
    const s = this.size; const x = this.cx + this.cur.x * s; const y = this.cy + this.cur.y * s; const F = this.fxs; const top = y - s * 0.95;
    switch (kind) {
      case 'dust': for (let i = 0; i < 9; i++) { const a = Math.PI + (i / 8) * Math.PI; F.add({ kind: 'dust', x: x + Math.cos(a) * s * 0.2, y: this.cy - s * 0.03, vx: Math.cos(a) * s * rnd(0.9, 1.7), vy: Math.sin(a) * s * rnd(0.1, 0.5), drag: 4.5, s: s * rnd(0.06, 0.11), life: rnd(0.35, 0.55) }); } F.add({ kind: 'ring', x, y: this.cy - s * 0.35, s: s * 0.85, life: 0.42 }); break;
      case 'sweat': { const d = Math.random() < 0.5 ? -1 : 1; F.add({ kind: 'drop', x: x + d * s * 0.3, y: top + s * 0.16, vx: d * s * rnd(0.5, 1), vy: -s * rnd(0.5, 1), g: s * 5, r: -d * 0.6, s: s * 0.13, life: 0.55 }); break; }
      case 'tear': { if (this.still) break; // 웃는 얼굴에서 눈물이 나지 않게
        const d = this.flags.td = -(this.flags.td || 1); F.add({ kind: 'drop', x: x + d * s * 0.17, y: y - s * 0.5, vx: d * s * 0.55, vy: -s * 0.5, g: s * 4, s: s * 0.12, life: 0.65 }); break; }
      case 'bang': F.add({ kind: 'text', txt: '!', c: '#E2503F', x: x + s * 0.34, y: top - s * 0.06, vy: -s * 0.12, r: 0.16, s: s * 0.42, life: 0.8, pop: 1 }); break;
      case 'huh': F.add({ kind: 'text', txt: '?', c: '#4E8FC4', x: x + s * 0.36, y: top - s * 0.02, vy: -s * 0.12, r: 0.18, s: s * 0.4, life: 1.1, pop: 1 }); break;
      case 'dots': F.add({ kind: 'text', txt: '…', c: '#8A6A48', x: x + s * 0.38, y: top + s * 0.02, vy: -s * 0.1, s: s * 0.34, life: 0.95, pop: 1 }); break;
      case 'heart': for (let i = 0; i < 3; i++) F.add({ kind: 'heart', x: x + rnd(-0.25, 0.25) * s, y: top + s * 0.1, vy: -s * rnd(0.45, 0.8), sway: rnd(1, 6), s: s * rnd(0.16, 0.26), life: rnd(0.8, 1.2), t: -i * 0.12, pop: 1 }); break;
      case 'note': F.add({ kind: 'text', txt: pick(['♪', '♫']), c: pick(['#D9774F', '#5E9E86', '#C98F2C', '#6C8FC0']), x: x + this.side * s * 0.38, y: top + s * 0.1, vy: -s * 0.55, vx: this.side * s * 0.12, sway: rnd(1, 6), s: s * 0.3, life: 1.1, pop: 1 }); this.side *= -1; break;
      case 'zzz': F.add({ kind: 'text', txt: 'z', c: '#7B93B5', x: x + s * 0.28, y: top + s * 0.1, vx: s * 0.13, vy: -s * 0.26, sway: 1, s: s * rnd(0.22, 0.32), life: 1.8, pop: 1 }); break;
      case 'star': F.add({ kind: 'star', x: x + rnd(-0.35, 0.35) * s, y: top, vy: -s * 0.35, vr: 3, s: s * 0.22, life: 0.8, pop: 1 }); break;
      case 'spark': for (let i = 0; i < 7; i++) { const a = rnd(0, TAU); F.add({ kind: 'spark', x: x + Math.cos(a) * s * 0.45, y: y - s * 0.5 + Math.sin(a) * s * 0.45, vx: Math.cos(a) * s * 0.35, vy: Math.sin(a) * s * 0.35, vr: 2, s: s * rnd(0.12, 0.26), life: rnd(0.45, 0.8), t: -i * 0.04, c: pick(['#FFE39A', '#FFF7DC', '#FFD06B']), pop: 1 }); } break;
      case 'poof': for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; F.add({ kind: 'dust', x: x + Math.cos(a) * s * 0.12, y: y - s * 0.4 + Math.sin(a) * s * 0.12, vx: Math.cos(a) * s * 1.5, vy: Math.sin(a) * s * 1.5, drag: 5, s: s * rnd(0.09, 0.15), life: 0.42 }); } break;
    }
  }
  step(dt) {
    this.time += dt;
    if (this.emo && (this.emo.t += dt) >= this.emo.life) this.emo = null;
    const t = this.time + this.t0;
    for (let i = 0; i < this.queue.length; i++) if (this.time >= this.queue[i][1]) { const [n] = this.queue.splice(i, 1)[0]; this.play(n); break; }
    const p = { ...REST };
    // 숨쉬기 + 시선
    const br = this.mood === 'hyped' ? 5.2 : 2.3;
    p.sq = Math.sin(t * br) * (this.mood === 'hyped' ? 0.035 : 0.022);
    p.ly += Math.sin(t * br + 0.6) * 0.02; p.ry += Math.sin(t * br + 0.9) * 0.02;
    if (this.time < this.lookUntil) { p.turn = this.lookX; p.nod = this.lookY; p.rot = this.lookX * 0.05; }
    this.eye = 'dot'; this.mouth = this.mood === 'nervous' ? 'wavy' : this.mood === 'hyped' ? 'open' : 'smile';
    if (this.mood === 'nervous') { p.brow = -0.7; p.browUp = 0.4; }
    if (this.act) {
      const [base, fn] = ACT[this.act]; const seq = !this.still && this.def.sheet && SEQ[this.act]; const dur = seq?.dur || base; this.actT += dt;
      if (this.actT >= dur) { const was = this.act; this.act = null; this.setNow('spinX', 1); if (was === 'oops') this.dead = true; } else if (seq?.solo) this.soloAct(p); else fn(this.actT / dur, this.actT, p, this);
    } else if (this.idleOn && this.time > this.idleAt) {
      this.play(this.mood === 'nervous' ? 'nervous' : pick(IDLES));
    }
    // 깜빡임
    if (this.time > this.blinkAt) { if (this.time > this.blinkAt + 0.11) this.blinkAt = this.time + (Math.random() < 0.2 ? 0.12 : rnd(1.8, 5)); else p.open = 0.05; }
    const h = Math.min(dt, 0.034) / 2;
    for (const k of KEYS) { const [K, D] = SPRING[k]; for (let i = 0; i < 2; i++) { this.vel[k] += ((p[k] - this.cur[k]) * K - this.vel[k] * D) * h; this.cur[k] += this.vel[k] * h; } }
  }
  // 그림 자체에 큰 동작이 담긴 춤·울음은 흔들림을 덧붙이지 않고 효과만 낸다
  soloAct(p) {
    p.sq = 0; p.rot = 0;
    if (this.act.startsWith('dance')) { if (this.every('n', 1)) this.fx('note'); } else if (this.act === 'cheer' && this.once('s')) this.fx('spark');
  }
  // 지금 보여 줄 그림: [시트, 장, 뛰는 높이]
  frame() {
    if (this.still) return ['idle', 0, 0];
    const seq = this.act && SEQ[this.act];
    if (!seq) {
      if (this.mood === 'hyped') return ['hop', 5, 0];
      if (this.mood === 'nervous') return ['startled', 4, 0];
      return ['idle', this.cur.open < 0.35 ? 4 : this.cur.open < 0.8 ? 3 : 0, 0];
    }
    let t = this.actT; let i = 0;
    const total = (from) => seq.f.slice(from).reduce((n, q) => n + q[2], 0);
    if (seq.loop !== undefined) { const all = total(0); if (t >= all) t = all - total(seq.loop) + ((t - all) % total(seq.loop)); }
    while (i < seq.f.length - 1 && t >= seq.f[i][2]) { t -= seq.f[i][2]; i++; }
    const [name, n, sec, up = 0] = seq.f[i];
    return [name, n, Math.sin(Math.PI * clamp(t / sec, 0, 1)) * up];
  }
  draw(g, shadow = true) {
    const c = this.cur; const d = this.def; const S = this.size; if (c.scale < 0.02 || c.alpha < 0.02) return;
    let im; let w; let h; let foot; let up = 0; const r0 = g.getTransform().a || 1;
    if (d.sheet) {
      let n; let name; [name, n, up] = this.frame();
      if (!ready(getImg(sheetSrc(name, d.dir)))) { name = 'idle'; n = 0; }
      const q = d.sheet; w = h = (S * d.zoom * q.size) / q.height; foot = (w * q.foot) / q.size;
      im = cutout(sheetSrc(name, d.dir), (n % 3) * q.size, n > 2 ? q.size : 0, q.size, q.size, Math.min(q.size, Math.ceil(w * r0)));
    } else {
const [bx, by, bw, bh] = d.box; const k = Math.min((S * 0.95) / bh, (S * 0.98) / bw); w = bw * k; h = foot = bh * k;
      im = cutout(d.img, bx, by, bw, bh, Math.min(bw, Math.ceil(w * r0)));
    }
    if (!im) return;
    const y = c.y - up; const lim = d.sheet ? 0.14 : 0.06; const sq = clamp(c.sq, -lim, lim); // 도토리는 말랑하게, 나무 말은 아주 조금만
    // 바닥 그림자
    if (shadow) {
      const lift = clamp(-y * 1.4, 0, 1); g.save(); g.translate(this.cx + c.x * S + S * 0.03 + lift * S * 0.08, this.cy - S * 0.01 + lift * S * 0.06); g.scale(1, 0.3);
      const r = S * 0.4 * (1 - lift * 0.4) * c.scale; const gr = g.createRadialGradient(0, 0, r * 0.1, 0, 0, r); gr.addColorStop(0, `rgba(50,30,14,${0.46 * (1 - lift * 0.55)})`); gr.addColorStop(0.55, `rgba(50,30,14,${0.24 * (1 - lift * 0.55)})`); gr.addColorStop(1, 'rgba(50,30,14,0)'); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); g.restore();
    }
    g.save(); g.globalAlpha = clamp(c.alpha, 0, 1);
    const air = clamp(-y * 3, 0, 1) * S * 0.45; // 공중에서는 몸 가운데를 축으로 돈다
    g.translate(this.cx + c.x * S, this.cy + y * S - air); g.rotate(c.rot); g.translate(0, air); g.scale(c.scale * (1 + sq * 0.6), c.scale * (1 - sq));
    g.drawImage(im, -w / 2, -foot, w, h);
    g.restore();
  }
}

/* ---------- 칸을 옮겨 다니는 다람쥐 ---------- */
const SQ = 'assets/obs/squirrel.webp';
const COON = 'assets/obs/raccoon.webp';
class Squirrel {
  constructor() { this.t = 0; this.k = 1; this.hop = 1; this.flip = 1; this.emo = null; }
  goTo(x, y, now) {
    if (now || this.x === undefined) { this.x = this.fx = this.tx = x; this.y = this.fy = this.ty = y; this.hop = 1; return; }
    this.fx = this.x; this.fy = this.y; this.tx = x; this.ty = y; this.hop = 0; this.flip = x < this.fx ? 1 : -1; this.dur = clamp(Math.hypot(x - this.fx, y - this.fy) / (this.size * 7), 0.34, 0.75);
  }
  step(dt) {
    this.t += dt; if (this.emo && (this.emo.t += dt) >= this.emo.life) this.emo = null;
    if (this.wait > 0) { this.wait -= dt; return false; }
    if (this.hop >= 1) return false;
    this.hop = Math.min(1, this.hop + dt / this.dur); const q = ease(this.hop); this.x = lerp(this.fx, this.tx, q); this.y = lerp(this.fy, this.ty, q); return this.hop >= 1;
  }
  draw(g) {
    const s = this.size * (this.src ? 0.94 : 1); const up = this.hop < 1 ? Math.sin(Math.PI * this.hop) * s * 0.9 : Math.abs(Math.sin(this.t * (this.glad ? 7 : 0))) * s * 0.18; const im = cutout(this.src || SQ, 0, 0, 256, 256, Math.min(256, Math.ceil(s * (g.getTransform().a || 1)))); if (!im) return;
    g.save(); g.fillStyle = 'rgba(50,30,14,.28)'; g.beginPath(); g.ellipse(this.x, this.y, s * 0.36, s * 0.1, 0, 0, TAU); g.fill();
    g.translate(this.x, this.y - up); g.rotate(this.hop < 1 ? this.flip * -0.22 * Math.cos(Math.PI * this.hop) : Math.sin(this.t * 2.4) * 0.03); g.scale(this.flip, 1); g.drawImage(im, -s * 0.5, -s * 0.94, s, s); g.restore();
  }
}

/* ---------- 한 번의 rAF로 모든 무대를 돌린다 ---------- */
const stages = new Set();
let last = 0; let running = false;
function frame(now) {
  if (document.hidden) { running = false; return; }
  const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
  // 창이 떠 있으면 뒤쪽 무대는 멈춰 배터리와 부드러움을 지킨다
  const covered = !!document.querySelector('.modal.open');
  for (const s of stages) if (!covered || s.top) s.tick(REDUCED ? dt * 0.5 : dt);
  if (stages.size) requestAnimationFrame(frame); else running = false;
}
function wake() { if (!running && stages.size) { running = true; last = performance.now(); requestAnimationFrame(frame); } }
document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); });
const DPR = () => Math.min(window.devicePixelRatio || 1, 2.5);

function fitCanvas(cv, w, h) {
  const r = DPR(); const W = Math.round(w * r); const H = Math.round(h * r);
  if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  const g = cv.getContext('2d'); g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, w, h); g.imageSmoothingQuality = 'high'; return g;
}

/* ---------- 판 위의 말들 ---------- */
export class BoardCast {
  constructor(boardEl) {
    this.board = boardEl; this.cv = document.createElement('canvas'); this.cv.className = 'cast-canvas'; boardEl.parentElement.insertBefore(this.cv, boardEl.nextSibling);
    this.parts = new Particles(); this.actors = new Map(); this.ghosts = []; this.n = 5; this.sig = ''; this.dirty = true;
    window.addEventListener('resize', () => { this.dirty = true; });
    stages.add(this); wake();
  }
  layout() {
    const b = this.board; const w = b.offsetWidth; const h = b.offsetHeight; if (!w) return false;
    if (w !== this.bw || h !== this.bh || this.dirty) {
      this.bw = w; this.bh = h; this.dirty = false; this.pad = Math.round(w * 0.16);
      Object.assign(this.cv.style, { left: `${b.offsetLeft - this.pad}px`, top: `${b.offsetTop - this.pad}px`, width: `${w + this.pad * 2}px`, height: `${h + this.pad * 2}px` });
      for (const [k, a] of this.actors) this.put(a, ...k.split(',').map(Number));
      if (this.sq) { this.sq.size = this.cell * 1.02; this.sq.goTo(...this.foot(this.sq.r, this.sq.c), true); }
    }
    return true;
  }
  put(a, r, c) { const tw = this.bw / this.n; const th = this.bh / this.n; a.size = Math.min(tw, th) * 0.93; a.cx = this.pad + (c + 0.5) * tw; a.cy = this.pad + (r + 1) * th - th * 0.075; a.r = r; a.c = c; }
  pos(r, c) { return [this.pad + ((c + 0.5) * this.bw) / this.n, this.pad + ((r + 0.5) * this.bh) / this.n]; }
  get cell() { return Math.min(this.bw, this.bh) / this.n; }
  foot(r, c) { const [x, y] = this.pos(r, c); return [x, y + (this.bh / this.n) * 0.4]; }
  // 판 상태와 말을 맞춘다
  sync(engine, sig, tokenId, justKey) {
    this.n = engine.size; if (!this.layout()) return;
    const fresh = this.sig !== sig || this.eng !== engine.puzzle; if (fresh) { this.actors.clear(); this.ghosts = []; this.sq = null; this.sig = sig; this.eng = engine.puzzle; }
    const seen = new Set();
    for (let r = 0; r < this.n; r++) for (let c = 0; c < this.n; c++) {
      if (engine.grid[r][c] !== 2) continue; const k = `${r},${c}`; seen.add(k); let a = this.actors.get(k);
      if (!a) { a = new Actor(tokenId, this.parts, true); this.put(a, r, c); a.setNow('scale', fresh ? 0.01 : 1); this.actors.set(k, a); if (k === justKey) a.play('place'); else if (fresh) { a.setNow('scale', 0.01); a.play('greet', 0.75); } else a.play('pop'); }
      a.setToken(tokenId);
    }
    for (const [k, a] of this.actors) if (!seen.has(k) && k !== this.hold) { a.fx('poof'); this.actors.delete(k); }
    const x = engine.coon ? engine.coon.path[engine.coon.pos] : -1;
    this.syncSquirrel(engine.squirrel || (x >= 0 ? [Math.floor(x / this.n), x % this.n] : null), engine.coon ? COON : '');
  }
  syncSquirrel(at, src) {
    if (!at) { if (this.sq) { this.burst(this.sq.r, this.sq.c, ['dash'], 3); this.sq = null; } return; }
    const [r, c] = at; if (!this.sq) { this.sq = new Squirrel(); this.sq.src = src; } else if (this.sq.r === r && this.sq.c === c) return;
    this.sq.size = this.cell * 1.02; this.sq.r = r; this.sq.c = c; this.sq.goTo(...this.foot(r, c));
  }
  get all() { return [...this.actors.values()]; }
  at(r, c) { return this.actors.get(`${r},${c}`); }
  look(r, c, sec) { const [x, y] = this.pos(r, c); for (const a of this.actors.values()) if (a.r !== r || a.c !== c) { if (a.act === 'sleep') a.stop(); a.lookAt(x, y, sec); } }
  mood(m) { for (const a of this.actors.values()) a.mood = m; }
  ripple(r, c, act, step = 0.05, skipSelf = true) { for (const a of this.actors.values()) { if (skipSelf && a.r === r && a.c === c) continue; a.play(act, 0.12 + Math.hypot(a.r - r, a.c - c) * step); } }
  ghost(r, c, tokenId) { const a = new Actor(tokenId, this.parts, true); this.put(a, r, c); a.idleOn = false; a.play('oops'); this.ghosts.push(a); return a; }
  poke(r, c) { const a = this.at(r, c); if (!a) return null; a.pokes = this.t - (a.pokeAt || -9) < 1.3 ? (a.pokes || 0) + 1 : 1; a.pokeAt = this.t; const act = a.pokes >= 6 ? 'dizzy' : a.pokes === 3 ? 'flip' : 'giggle'; if (a.pokes >= 6) a.pokes = 0; a.play(act); return act; }
  party() { let i = 0; for (const a of this.actors.values()) { a.stop(); a.mood = 'hyped'; a.play('cheer', 0.25 + i * 0.07); const d = `dance${(i + (this.n % 3)) % 3}`; a.queue.push([d, a.time + 1.35]); i++; } }
  confetti(n = 90) {
    const w = this.bw + this.pad * 2; const cols = ['#E8B064', '#D97A54', '#8FB58A', '#F6D77E', '#E79AA6', '#9CC3E4', '#B9A2D8'];
    for (let i = 0; i < n; i++) { const L = i % 2; this.parts.add({ kind: 'paper', x: L ? this.pad * 0.6 : w - this.pad * 0.6, y: this.bh + this.pad, vx: (L ? 1 : -1) * rnd(0.15, 1.25) * w, vy: -rnd(1.2, 2.5) * this.bh, g: this.bh * 2.1, drag: 1.5, vr: rnd(-4, 4), fl: rnd(5, 11), sway: rnd(1, 6), s: rnd(8, 15), leaf: i % 3 === 0, c: cols[i % 7], life: rnd(1.9, 3), t: -rnd(0, 0.25) }); }
  }
  chips(r, c, colors) { const [x, y] = this.pos(r, c); const s = this.bw / this.n; for (let i = 0; i < 9; i++) { const a = rnd(0, TAU); this.parts.add({ kind: 'chip', x, y, vx: Math.cos(a) * s * rnd(1, 2.4), vy: Math.sin(a) * s * rnd(1, 2.4) - s, g: s * 7, r: a, vr: rnd(-9, 9), s: s * rnd(0.05, 0.1), c: pick(colors), life: rnd(0.35, 0.6) }); } }
  // 그림 조각이 퐁 하고 둘레로 터진다
  burst(r, c, icons, n = 6, delay = 0) { const [x, y] = this.pos(r, c); const s = Math.max(this.cell, 40); for (let i = 0; i < n; i++) { const a = (i / n) * TAU + rnd(-0.3, 0.3); this.parts.add({ kind: 'icon', icon: pick(icons), x, y: y - s * 0.15, vx: Math.cos(a) * s * rnd(1.8, 2.8), vy: Math.sin(a) * s * rnd(1.6, 2.4) - s * 0.8, drag: 3.2, g: s * 1.6, r: rnd(-0.4, 0.4), vr: rnd(-2, 2), s: s * rnd(0.24, 0.38), life: rnd(0.7, 1.05), t: -delay, pop: 1 }); } }
  shards(r, c, n) { const [x, y] = this.pos(r, c); const s = this.cell; for (let i = 0; i < n; i++) { const a = rnd(0, TAU); this.parts.add({ kind: 'shard', x: x + Math.cos(a) * s * 0.2, y: y + Math.sin(a) * s * 0.2, vx: Math.cos(a) * s * rnd(1.2, 3.4), vy: Math.sin(a) * s * rnd(1, 2.6) - s * 1.8, g: s * 9, r: a, vr: rnd(-8, 8), s: s * rnd(0.1, 0.26), c: pick(['#BFE6F8', '#DDF3FD', '#8CC9EC']), life: rnd(0.5, 0.85) }); } }
  near(r, c, max = 99) { return this.all.filter((a) => (a.r !== r || a.c !== c) && Math.hypot(a.r - r, a.c - c) <= max).sort((a, b) => Math.hypot(a.r - r, a.c - c) - Math.hypot(b.r - r, b.c - c)); }
  get talking() { return this.all.filter((a) => a.emo).length; }
  sparkle(r, c, delay = 0) { const [x, y] = this.pos(r, c); const s = this.bw / this.n; this.parts.add({ kind: 'spark', x: x + rnd(-0.3, 0.3) * s, y: y + rnd(-0.3, 0.3) * s, vy: -s * 0.4, vr: 3, s: s * rnd(0.25, 0.45), life: 0.6, t: -delay, pop: 1, c: pick(['#FFE39A', '#FFF7DC']) }); }
  bubble(g, e, x, y, size, W) { drawBubble(g, e, x, y, size, e.icon && cutout(iconSrc(e.icon), 0, 0, 96, 96, 96), this.pad * 0.35, W - this.pad * 0.35, 0); }
  tick(dt) {
    this.t = (this.t || 0) + dt; if (!this.layout()) return;
    const g = fitCanvas(this.cv, this.bw + this.pad * 2, this.bh + this.pad * 2);
    const list = [...this.actors.values(), ...this.ghosts].sort((a, b) => a.cy - b.cy);
    for (const a of list) { a.step(dt); a.draw(g); }
    const sq = this.sq; if (sq) { if (sq.step(dt)) this.parts.add({ kind: 'ring', x: sq.x, y: sq.y, s: sq.size * 0.6, life: 0.3 }); sq.draw(g); }
    const gone = this.ghosts.filter((a) => a.dead); if (gone.length) { gone.forEach((a) => a.fx('poof')); this.ghosts = this.ghosts.filter((a) => !a.dead); }
    this.parts.step(dt); this.parts.draw(g);
    // 말풍선은 언제나 맨 위
    const W = this.bw + this.pad * 2;
    for (const a of list) if (a.emo) this.bubble(g, a.emo, a.cx + a.cur.x * a.size, a.cy + a.cur.y * a.size - a.size * 1.02, a.size, W);
    if (sq?.emo) this.bubble(g, sq.emo, sq.x, sq.y - sq.size * 0.98, sq.size, W);
  }
}

/* ---------- 단독 무대: 트레이 위 안내역, 결과창 주인공 등 ---------- */
export class Portrait {
  constructor(host, tokenId, { fill = 0.62, shadow = true, piece = false } = {}) {
    this.host = host; this.top = !!host.closest('.modal'); this.fill = fill; this.shadow = shadow; this.cv = document.createElement('canvas'); this.cv.className = 'portrait-canvas'; host.appendChild(this.cv);
    this.actor = new Actor(tokenId, null, piece); stages.add(this); wake();
  }
  play(a, d) { this.actor.play(a, d); return this; }
  setToken(id) { this.actor.setToken(id); }
  destroy() { stages.delete(this); this.cv.remove(); }
  tick(dt) {
    const w = this.host.offsetWidth; const h = this.host.offsetHeight; if (!w || !h) return;
    const g = fitCanvas(this.cv, w, h); const a = this.actor; a.size = h * this.fill; a.cx = w / 2; a.cy = h * 0.93; a.step(dt); a.draw(g, this.shadow); a.fxs.step(dt); a.fxs.draw(g);
  }
}
export function preloadCast(ids = []) { getImg(sheetSrc('idle')); for (const id of ids) if (CAST[id]?.dir) SHEETS.forEach((n) => getImg(sheetSrc(n, CAST[id].dir))); getImg('assets/star_gold.png'); getImg(SQ); ICONS.forEach((n) => getImg(iconSrc(n))); }
export const __debug = { ACT, stages, frame };
