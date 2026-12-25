// 도쿠도쿠 캐릭터 엔진 — 나무 말 13종이 살아 움직이도록 몸·얼굴·손발을 매 프레임 그린다.
// 몸통은 원목 이미지, 표정과 팔다리는 실시간. 모든 동작은 스프링으로 이어져 끊기지 않는다.
import { CAST } from './castData.js';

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
const tintCache = new Map();
// 손·발은 밝은 단풍나무 한 벌을 캐릭터 색으로 물들여 쓴다
function tinted(src, color) {
  const key = src + color;
  if (tintCache.has(key)) return tintCache.get(key);
  const im = getImg(src);
  if (!ready(im)) return null;
  const c = document.createElement('canvas');
  c.width = im.naturalWidth;
  c.height = im.naturalHeight;
  const g = c.getContext('2d');
  g.drawImage(im, 0, 0);
  if (color) {
    g.globalCompositeOperation = 'multiply';
    g.fillStyle = color;
    g.fillRect(0, 0, c.width, c.height);
    g.globalCompositeOperation = 'destination-in';
    g.drawImage(im, 0, 0);
  }
  tintCache.set(key, c);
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
  nervous: [1.5, (k, t, p, a) => { a.face('dot', 'wavy'); p.brow = -0.9; p.browUp = 0.6; p.x = Math.sin(t * 44) * 0.012; p.lx = -0.13; p.rx = 0.13; p.ly = 0.27; p.ry = 0.27; if (a.once('s')) a.fx('sweat'); }],
  // 끝까지 완성: 셋 중 하나로 춤
  dance0: [99, (k, t, p, a) => { const b = t * 2 * Math.PI; p.y = -Math.abs(Math.sin(b)) * 0.2; p.sq = Math.cos(b * 2) * 0.09; p.rot = Math.sin(b) * 0.13; a.face(Math.floor(t * 2) % 4 === 3 ? 'star' : 'happy', 'open'); p.hand = 1; p.ly = 0.7 + Math.sin(b) * 0.2; p.ry = 0.7 - Math.sin(b) * 0.2; p.lx = -0.46; p.rx = 0.46; p.blush = 0.9; if (a.every('n', 0.9)) a.fx('note'); }],
  dance1: [99, (k, t, p, a) => { const b = t * 2 * Math.PI; const s = Math.sin(b); p.bend = s * 0.17; p.x = s * 0.07; p.y = -Math.abs(Math.cos(b)) * 0.07; a.face('closed', 'open'); p.lx = s > 0 ? -0.2 : -0.56; p.rx = s > 0 ? 0.56 : 0.2; p.ly = s > 0 ? 0.36 : 0.82; p.ry = s > 0 ? 0.82 : 0.36; p.hand = 1; p.fl = Math.max(0, s) * 0.1; p.fr = Math.max(0, -s) * 0.1; p.blush = 0.9; if (a.every('n', 1)) a.fx('note'); }],
  dance2: [99, (k, t, p, a) => { const c = t % 2; if (c < 1) { const q = clamp(c / 0.7, 0, 1); p.y = hopY(q, 0.42); p.spinX = Math.cos(q * TAU); p.ly = 0.85; p.ry = 0.85; a.face('happy', 'open'); } else { const s = Math.sin((c - 1) * TAU * 2); p.rot = s * 0.16; p.ly = 0.5; p.ry = 0.5; p.lx = -0.4 + s * 0.12; p.rx = 0.4 + s * 0.12; a.face('star', 'open'); } p.hand = 1; p.blush = 0.9; if (a.every('s', 1.2)) a.fx('spark'); }],
  // 구슬 소진
  cry: [99, (k, t, p, a) => { a.face('cry', 'frown'); p.brow = -1; p.browUp = 0.7; p.sq = 0.1 + Math.abs(Math.sin(t * 5)) * 0.05; p.nod = 0.5; p.lx = -0.2; p.rx = 0.2; p.ly = 0.42 + Math.sin(t * 10) * 0.03; p.ry = 0.42 - Math.sin(t * 10) * 0.03; if (a.every('c', 0.22)) a.fx('tear'); }],
  faint: [99, (k, t, p, a) => { a.face('spiral', 'wavy'); const q = clamp(t / 0.4, 0, 1); p.rot = a.side * 1.3 * outBack(q); p.x = -a.side * 0.36 * q; p.y = -0.12; p.ly = 0.5; p.ry = 0.5; if (a.every('d', 0.8)) a.fx('star'); }],
  // 가만히 있을 때 버릇
  yawn: [2.0, (k, t, p, a) => { const o = t > 0.3 && t < 1.4; a.face(o ? 'closed' : 'sleepy', o ? 'yawn' : 'flat'); p.sq = o ? -0.12 : 0.05; p.nod = o ? -0.8 : 0.3; p.ry = o ? 0.44 : 0.3; p.rx = o ? 0.16 : 0.4; p.ly = o ? 0.85 : 0.3; }],
  sleep: [99, (k, t, p, a) => { a.face('closed', 'tiny'); p.sq = 0.09 + Math.sin(t * 1.9) * 0.05; p.rot = a.side * 0.11; p.nod = 0.7; p.ly = 0.2; p.ry = 0.2; if (a.every('z', 1.5)) a.fx('zzz'); }],
  stretch: [1.4, (k, t, p, a) => { const u = Math.sin(k * Math.PI); p.sq = -0.17 * u; p.ly = 0.3 + 0.62 * u; p.ry = 0.3 + 0.62 * u; p.lx = -0.3; p.rx = 0.3; p.bend = Math.sin(t * 5) * 0.08; a.face('closed', k > 0.7 ? 'smile' : 'cat'); }],
  hum: [2.0, (k, t, p, a) => { p.bend = Math.sin(t * 6.3) * 0.08; p.rot = Math.sin(t * 6.3) * 0.05; a.face('closed', 'smile'); if (a.every('n', 0.8)) a.fx('note'); p.fr = Math.max(0, Math.sin(t * 6.3)) * 0.06; }],
  peek: [1.8, (k, t, p, a) => { p.turn = k < 0.45 ? -1 : k < 0.9 ? 1 : 0; p.rot = p.turn * 0.05; a.face('dot', 'cat'); p.browUp = 0.5; }],
  sneeze: [1.4, (k, t, p, a) => { if (t < 0.8) { a.face('sleepy', 'o'); p.nod = -0.9 * (t / 0.8); p.sq = -0.12 * (t / 0.8); } else { if (a.once('a')) { a.vel.sq = 10; a.vel.rot = 3 * a.side; a.fx('dust'); } a.face('squeeze', 'wavy'); p.nod = 0.8; p.blush = 0.9; } }],
  wiggle: [1.1, (k, t, p, a) => { p.bend = Math.sin(t * 17) * 0.09; a.face('dot', 'cat'); }],
};
const IDLES = ['peek', 'hum', 'stretch', 'wiggle', 'yawn', 'hop', 'sneeze', 'greet'];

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
    case 'chip': g.fillStyle = c; g.fillRect(-s / 2, -s / 4, s, s / 2); break;
  }
}
function heartPath(g, r) {
  g.beginPath(); g.moveTo(0, r * 0.9); g.bezierCurveTo(-r * 1.5, -r * 0.1, -r * 0.8, -r * 1.2, 0, -r * 0.4); g.bezierCurveTo(r * 0.8, -r * 1.2, r * 1.5, -r * 0.1, 0, r * 0.9); g.closePath();
}

/* ---------- 배우 한 명 ---------- */
export class Actor {
  constructor(tokenId, particles) {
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
    this.id = id; this.def = CAST[id] || CAST.acorn; this.img = getImg(this.def.img);
  }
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
      case 'tear': { const d = this.flags.td = -(this.flags.td || 1); F.add({ kind: 'drop', x: x + d * s * 0.17, y: y - s * 0.5, vx: d * s * 0.55, vy: -s * 0.5, g: s * 4, s: s * 0.12, life: 0.65 }); break; }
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
      const [dur, fn] = ACT[this.act]; this.actT += dt;
      if (this.actT >= dur) { const was = this.act; this.act = null; this.setNow('spinX', 1); if (was === 'oops') this.dead = true; } else fn(this.actT / dur, this.actT, p, this);
    } else if (this.idleOn && this.time > this.idleAt) {
      this.play(this.mood === 'nervous' ? 'nervous' : pick(IDLES));
    }
    // 깜빡임
    if (this.time > this.blinkAt) { if (this.time > this.blinkAt + 0.11) this.blinkAt = this.time + (Math.random() < 0.2 ? 0.12 : rnd(1.8, 5)); else p.open = 0.05; }
    const h = Math.min(dt, 0.034) / 2;
    for (const k of KEYS) { const [K, D] = SPRING[k]; for (let i = 0; i < 2; i++) { this.vel[k] += ((p[k] - this.cur[k]) * K - this.vel[k] * D) * h; this.cur[k] += this.vel[k] * h; } }
  }
  draw(g, shadow = true) {
    if (!ready(this.img)) return;
    const c = this.cur; const d = this.def; const S = this.size; if (c.scale < 0.02 || c.alpha < 0.02) return;
    const leg = d.leg || 0; const B = d.body * S; const sq = clamp(c.sq, -0.42, 0.42); const sy = 1 - sq; const sx = 1 + sq * 0.85;
    // 바닥 그림자
    if (shadow) {
      const lift = clamp(-c.y * 1.4, 0, 1); g.save(); g.translate(this.cx + c.x * S + S * 0.045 + lift * S * 0.1, this.cy - S * 0.01 + lift * S * 0.06); g.scale(1, 0.32);
      const r = S * 0.36 * (1 - lift * 0.4) * c.scale * sx; const gr = g.createRadialGradient(0, 0, r * 0.1, 0, 0, r); gr.addColorStop(0, `rgba(50,30,14,${0.46 * (1 - lift * 0.55)})`); gr.addColorStop(0.55, `rgba(50,30,14,${0.24 * (1 - lift * 0.55)})`); gr.addColorStop(1, 'rgba(50,30,14,0)'); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); g.restore();
    }
    g.save(); g.globalAlpha = clamp(c.alpha, 0, 1);
    const piv = S * 0.42; // 공중에서는 몸 가운데를 축으로 돈다
    const air = clamp(-c.y * 3, 0, 1) * piv;
    g.translate(this.cx + c.x * S, this.cy + c.y * S - air); g.rotate(c.rot); g.translate(0, air); g.scale(c.scale, c.scale);
    const flip = Math.abs(c.spinX) < 0.08 ? 0.08 * Math.sign(c.spinX || 1) : c.spinX; const back = flip < 0;
    const legH = leg * S * (1 - sq * 0.8);
    const P = (u, v) => { const w = clamp(v, 0, 1.1); return [(u * sx * (1 + sq * 0.25 * Math.sin(Math.PI * clamp(v, 0, 1))) + c.bend * w * w) * B * flip, -legH - v * B * sy]; };
    // 다리·발
    if (leg) {
      const foot = tinted('assets/limb_foot.png', d.limb); const fs = S * 0.25;
      for (const s of [-1, 1]) {
        const up = (s < 0 ? c.fl : c.fr) + clamp(-c.y * 0.12, 0, 0.05); const hx = s * d.hip * S; const [bx, by] = P(s * d.hip * 0.8, 0.12); const fx = hx * (1 + sq * 0.5); const fy = -up * S;
        tube(g, bx, by, bx + s * S * 0.02, (by + fy) / 2, fx, fy - S * 0.05, S * 0.052);
        if (foot) { g.save(); g.translate(fx + s * S * 0.025, fy - S * 0.045); g.scale(s, 1); g.rotate(-up * 2.2); g.drawImage(foot, -fs / 2, -fs / 2, fs, fs); g.restore(); }
      }
    }
    // 팔: 뒤로 가야 할 손은 몸보다 먼저
    const arms = [[-1, c.lx, c.ly], [1, c.rx, c.ry]];
    const front = (hx) => Math.abs(hx) < 0.31;
    for (const a of arms) if (!front(a[1])) this.arm(g, P, a, S);
    // 몸통(가로 띠로 잘라 휘고 눌리게)
    const im = this.img; const iw = im.naturalWidth; const ih = im.naturalHeight; const N = clamp(Math.round(S / 5), 10, 34);
    for (let i = 0; i < N; i++) {
      const v1 = 1 - i / N; const v0 = 1 - (i + 1) / N; const [cx1, y1] = P(0, v1); const [cx0, y0] = P(0, v0); const [rx] = P(0.5, (v0 + v1) / 2); const mid = (cx0 + cx1) / 2; const hw = Math.abs(rx - P(0, (v0 + v1) / 2)[0]);
      const ov = i < N - 1 ? 0.7 : 0; const sh = ih / N;
      g.save(); if (back) { g.translate(mid, 0); g.scale(-1, 1); g.translate(-mid, 0); }
      g.drawImage(im, 0, i * sh, iw, sh + (ov / (y0 - y1)) * sh, mid - hw, y1, hw * 2, y0 - y1 + ov); g.restore();
    }
    if (!back) this.drawFace(g, P, B, sx * Math.abs(flip), sy);
    for (const a of arms) if (front(a[1])) this.arm(g, P, a, S);
    g.restore();
  }
  arm(g, P, [s, hx, hy], S) {
    const d = this.def; const [ax, ay] = P(s * d.arm[0], d.arm[1]); const x = hx * S * (d.reach || 1); const y = -hy * S - (d.leg || 0) * S * 0.6;
    const mx = (ax + x) / 2 + s * S * 0.07; const my = (ay + y) / 2 + (y > ay ? -S * 0.01 : S * 0.07);
    tube(g, ax, ay, mx, my, x, y, S * 0.05);
    const open = this.cur.hand > 0.5; const im = tinted(open ? 'assets/limb_hand.png' : 'assets/limb_fist.png', d.limb);
    if (im) { const hs = S * 0.25; g.save(); g.translate(x, y); g.scale(s, 1); if (open) { g.rotate(clamp((s * (x - mx)) / S, -0.3, 0.4) * 1.4); g.drawImage(im, -hs / 2, -hs * 0.62, hs, hs); } else g.drawImage(im, -hs / 2, -hs / 2, hs, hs); g.restore(); }
  }
  drawFace(g, P, B, fx, fy) {
    const d = this.def; const c = this.cur; const f = d.face; const T = d.fixedNose ? 0.022 : 0.05;
    const u0 = f.x - 0.5 + clamp(c.turn, -1, 1) * T; const v0 = 1 - f.y - clamp(c.nod, -1, 1) * T * 0.8; const [ox, oy] = P(u0, v0);
    g.save(); g.translate(ox, oy); g.rotate((f.tilt || 0) + c.bend * 0.5); g.scale(fx, fy);
    const E = f.eye * B; const gap = f.gap * B; const ivory = f.ivory;
    const tw = 1 - Math.abs(c.turn) * 0.12;
    if (c.blush > 0.02 && f.blush !== 0) for (const s of [-1, 1]) {
      const bx = s * gap * 1.42; const by = E * 1.75; const r = E * 1.55; const gr = g.createRadialGradient(bx, by, 0, bx, by, r); const a = clamp(c.blush, 0, 1.2) * 0.62; gr.addColorStop(0, `rgba(238,104,88,${a})`); gr.addColorStop(1, 'rgba(238,104,88,0)'); g.fillStyle = gr; g.beginPath(); g.ellipse(bx, by, r, r * 0.8, 0, 0, TAU); g.fill();
    }
    for (const s of [-1, 1]) { g.save(); g.translate(s * gap, 0); g.scale(s * c.turn > 0 ? tw : 1, 1); drawEye(g, this.eye, E, c.open, s, c.turn, c.nod, ivory, this.time); g.restore(); }
    if (Math.abs(c.brow) > 0.08 || c.browUp > 0.15) {
      g.strokeStyle = d.ink || '#4A2B18'; g.lineWidth = E * 0.42; g.lineCap = 'round';
      for (const s of [-1, 1]) { const by = -E * (1.95 + clamp(c.browUp, 0, 1) * 0.75); const tl = c.brow * E * 0.5; g.beginPath(); g.moveTo(s * (gap - E * 0.85), by + tl); g.quadraticCurveTo(s * gap, by - E * 0.25, s * (gap + E * 0.85), by - tl * 0.6); g.stroke(); }
    }
    const m = f.mouth; g.translate((m.x - f.x) * B, (m.y - f.y) * B); drawMouth(g, this.mouth, m.s * B, d.ink, ivory); g.restore();
  }
}

function tube(g, x0, y0, mx, my, x1, y1, w) {
  g.lineCap = 'round';
  const go = () => { g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(mx, my, x1, y1); g.stroke(); };
  g.strokeStyle = '#4B2716'; g.lineWidth = w; go();
  g.save(); g.translate(-w * 0.14, -w * 0.12); g.strokeStyle = '#8A5233'; g.lineWidth = w * 0.42; go(); g.restore();
}
function drawEye(g, type, r, open, s, tx, ty, ivory, time) {
  const ink = '#2E1A10'; g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = ink; g.lineWidth = r * 0.5;
  const lineEye = (fn) => { if (ivory) { g.save(); g.strokeStyle = '#FFF4DC'; g.lineWidth = r * 1.1; fn(); g.restore(); } fn(); };
  const sclera = (k = 1) => { g.fillStyle = '#FFF6E2'; g.beginPath(); g.ellipse(0, 0, r * 1.55 * k, r * 1.75 * k, 0, 0, TAU); g.fill(); g.strokeStyle = 'rgba(70,40,20,.4)'; g.lineWidth = r * 0.14; g.stroke(); };
  if (type === 'happy') return lineEye(() => { g.beginPath(); g.moveTo(-r * 1.05, r * 0.45); g.quadraticCurveTo(0, -r * 1.35, r * 1.05, r * 0.45); g.stroke(); });
  if (type === 'closed') return lineEye(() => { g.beginPath(); g.moveTo(-r, -r * 0.1); g.quadraticCurveTo(0, r * 0.95, r, -r * 0.1); g.stroke(); });
  if (type === 'squeeze') return lineEye(() => { g.beginPath(); g.moveTo(s * r * 0.85, -r * 0.8); g.lineTo(-s * r * 0.75, 0); g.lineTo(s * r * 0.85, r * 0.8); g.stroke(); });
  if (type === 'spiral') { sclera(1.05); g.strokeStyle = ink; g.lineWidth = r * 0.27; g.beginPath(); for (let i = 0; i <= 34; i++) { const a = i * 0.42 + time * 7 * s; const q = (i / 34) * r * 1.35; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.stroke(); return; }
  if (type === 'star') { g.fillStyle = '#F7B92F'; g.strokeStyle = '#FFF8E4'; g.lineWidth = r * 0.35; g.rotate(Math.sin(time * 9) * 0.2); g.beginPath(); for (let i = 0; i < 10; i++) { const q = i % 2 ? r * 0.75 : r * 1.65; const a = -Math.PI / 2 + (i * Math.PI) / 5; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.closePath(); g.stroke(); g.fill(); return; }
  if (type === 'heart') { g.fillStyle = '#E9596A'; heartPath(g, r * 1.4); g.fill(); return; }
  if (type === 'shock') { sclera(1.12); g.fillStyle = ink; g.beginPath(); g.arc(tx * r * 0.4, ty * r * 0.4, r * 0.55, 0, TAU); g.fill(); return; }
  let o = type === 'sleepy' ? Math.min(open, 0.35) : open;
  const big = type === 'wow' ? 1.28 : type === 'cry' ? 1.2 : 1;
  if (ivory) sclera(o < 0.3 ? 0.9 : 1);
  if (o < 0.2) { g.strokeStyle = ink; g.lineWidth = r * 0.45; g.beginPath(); g.moveTo(-r * 0.9, 0); g.quadraticCurveTo(0, r * 0.35, r * 0.9, 0); g.stroke(); return; }
  g.save(); const px = ivory ? tx * r * 0.45 : 0; const py = ivory ? ty * r * 0.45 : 0; g.translate(px, py); g.scale(big, big * clamp(o, 0, 1.2));
  const gr = g.createRadialGradient(-r * 0.2, r * 0.5, r * 0.1, 0, 0, r * 1.3); gr.addColorStop(0, '#7A4A2C'); gr.addColorStop(0.55, '#3B2114'); gr.addColorStop(1, '#22120A');
  g.fillStyle = gr; g.beginPath(); g.ellipse(0, 0, r, r * 1.25, 0, 0, TAU); g.fill();
  g.fillStyle = '#FFFFFF'; g.beginPath(); g.ellipse(-r * 0.3 + tx * r * 0.22, -r * 0.48 + ty * r * 0.2, r * 0.36, r * 0.42, 0, 0, TAU); g.fill();
  g.globalAlpha *= 0.75; g.beginPath(); g.arc(r * 0.36 + tx * r * 0.18, r * 0.42, r * (type === 'cry' ? 0.32 : 0.17), 0, TAU); g.fill();
  g.restore();
}
function drawMouth(g, type, s, ink = '#4A2B18', ivory) {
  g.lineCap = 'round'; g.lineJoin = 'round'; g.lineWidth = s * 0.17; g.strokeStyle = ink;
  const line = (fn) => { if (ivory) { g.save(); g.strokeStyle = '#FFF4DC'; g.lineWidth = s * 0.42; fn(); g.restore(); } fn(); };
  const hole = (path) => { path(); g.fillStyle = '#6A2318'; g.fill(); g.save(); path(); g.clip(); g.fillStyle = '#E98074'; g.beginPath(); g.ellipse(0, s * 0.78, s * 0.52, s * 0.42, 0, 0, TAU); g.fill(); g.restore(); path(); g.lineWidth = s * 0.11; if (ivory) g.strokeStyle = '#FFF4DC'; g.stroke(); };
  switch (type) {
    case 'smile': return line(() => { g.beginPath(); g.moveTo(-s * 0.5, 0); g.quadraticCurveTo(0, s * 0.62, s * 0.5, 0); g.stroke(); });
    case 'cat': return line(() => { g.beginPath(); g.moveTo(-s * 0.55, 0); g.quadraticCurveTo(-s * 0.28, s * 0.45, 0, 0); g.quadraticCurveTo(s * 0.28, s * 0.45, s * 0.55, 0); g.stroke(); });
    case 'open': return hole(() => { g.beginPath(); g.moveTo(-s * 0.72, -s * 0.08); g.quadraticCurveTo(0, s * 0.1, s * 0.72, -s * 0.08); g.quadraticCurveTo(s * 0.62, s * 0.92, 0, s * 0.92); g.quadraticCurveTo(-s * 0.62, s * 0.92, -s * 0.72, -s * 0.08); g.closePath(); });
    case 'yawn': return hole(() => { g.beginPath(); g.ellipse(0, s * 0.35, s * 0.46, s * 0.66, 0, 0, TAU); });
    case 'o': return hole(() => { g.beginPath(); g.ellipse(0, s * 0.28, s * 0.27, s * 0.36, 0, 0, TAU); });
    case 'tiny': return line(() => { g.beginPath(); g.arc(0, s * 0.15, s * 0.12, 0, TAU); g.stroke(); });
    case 'flat': return line(() => { g.beginPath(); g.moveTo(-s * 0.3, s * 0.15); g.lineTo(s * 0.3, s * 0.15); g.stroke(); });
    case 'pout': return line(() => { g.beginPath(); g.moveTo(-s * 0.32, s * 0.32); g.quadraticCurveTo(0, -s * 0.12, s * 0.32, s * 0.32); g.stroke(); });
    case 'frown': return hole(() => { g.beginPath(); g.moveTo(-s * 0.6, s * 0.72); g.quadraticCurveTo(-s * 0.5, -s * 0.05, 0, -s * 0.05); g.quadraticCurveTo(s * 0.5, -s * 0.05, s * 0.6, s * 0.72); g.quadraticCurveTo(0, s * 0.4, -s * 0.6, s * 0.72); g.closePath(); });
    case 'wavy': return line(() => { g.beginPath(); g.moveTo(-s * 0.6, s * 0.22); g.quadraticCurveTo(-s * 0.4, -s * 0.14, -s * 0.2, s * 0.2); g.quadraticCurveTo(0, s * 0.5, s * 0.2, s * 0.2); g.quadraticCurveTo(s * 0.4, -s * 0.14, s * 0.6, s * 0.22); g.stroke(); });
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
    }
    return true;
  }
  put(a, r, c) { const tw = this.bw / this.n; const th = this.bh / this.n; a.size = Math.min(tw, th) * 0.93; a.cx = this.pad + (c + 0.5) * tw; a.cy = this.pad + (r + 1) * th - th * 0.075; a.r = r; a.c = c; }
  pos(r, c) { return [this.pad + ((c + 0.5) * this.bw) / this.n, this.pad + ((r + 0.5) * this.bh) / this.n]; }
  // 판 상태와 말을 맞춘다
  sync(engine, sig, tokenId, justKey) {
    this.n = engine.size; if (!this.layout()) return;
    const fresh = this.sig !== sig || this.eng !== engine.puzzle; if (fresh) { this.actors.clear(); this.ghosts = []; this.sig = sig; this.eng = engine.puzzle; }
    const seen = new Set();
    for (let r = 0; r < this.n; r++) for (let c = 0; c < this.n; c++) {
      if (engine.grid[r][c] !== 2) continue; const k = `${r},${c}`; seen.add(k); let a = this.actors.get(k);
      if (!a) { a = new Actor(tokenId, this.parts); this.put(a, r, c); a.setNow('scale', fresh ? 0.01 : 1); this.actors.set(k, a); if (k === justKey) a.play('place'); else if (fresh) { a.setNow('scale', 0.01); a.play('greet', 0.75); } else a.play('pop'); }
      a.setToken(tokenId);
    }
    for (const [k, a] of this.actors) if (!seen.has(k)) { a.fx('poof'); this.actors.delete(k); }
  }
  get all() { return [...this.actors.values()]; }
  at(r, c) { return this.actors.get(`${r},${c}`); }
  look(r, c, sec) { const [x, y] = this.pos(r, c); for (const a of this.actors.values()) if (a.r !== r || a.c !== c) { if (a.act === 'sleep') a.stop(); a.lookAt(x, y, sec); } }
  mood(m) { for (const a of this.actors.values()) a.mood = m; }
  ripple(r, c, act, step = 0.05, skipSelf = true) { for (const a of this.actors.values()) { if (skipSelf && a.r === r && a.c === c) continue; a.play(act, 0.12 + Math.hypot(a.r - r, a.c - c) * step); } }
  ghost(r, c, tokenId) { const a = new Actor(tokenId, this.parts); this.put(a, r, c); a.idleOn = false; a.play('oops'); this.ghosts.push(a); return a; }
  poke(r, c) { const a = this.at(r, c); if (!a) return null; a.pokes = this.t - (a.pokeAt || -9) < 1.3 ? (a.pokes || 0) + 1 : 1; a.pokeAt = this.t; const act = a.pokes >= 6 ? 'dizzy' : a.pokes === 3 ? 'flip' : 'giggle'; if (a.pokes >= 6) a.pokes = 0; a.play(act); return act; }
  party() { let i = 0; for (const a of this.actors.values()) { a.stop(); a.mood = 'hyped'; a.play('cheer', 0.25 + i * 0.07); const d = `dance${(i + (this.n % 3)) % 3}`; a.queue.push([d, a.time + 1.35]); i++; } }
  confetti(n = 90) {
    const w = this.bw + this.pad * 2; const cols = ['#E8B064', '#D97A54', '#8FB58A', '#F6D77E', '#E79AA6', '#9CC3E4', '#B9A2D8'];
    for (let i = 0; i < n; i++) { const L = i % 2; this.parts.add({ kind: 'paper', x: L ? this.pad * 0.6 : w - this.pad * 0.6, y: this.bh + this.pad, vx: (L ? 1 : -1) * rnd(0.15, 1.25) * w, vy: -rnd(1.2, 2.5) * this.bh, g: this.bh * 2.1, drag: 1.5, vr: rnd(-4, 4), fl: rnd(5, 11), sway: rnd(1, 6), s: rnd(8, 15), leaf: i % 3 === 0, c: cols[i % 7], life: rnd(1.9, 3), t: -rnd(0, 0.25) }); }
  }
  chips(r, c, colors) { const [x, y] = this.pos(r, c); const s = this.bw / this.n; for (let i = 0; i < 9; i++) { const a = rnd(0, TAU); this.parts.add({ kind: 'chip', x, y, vx: Math.cos(a) * s * rnd(1, 2.4), vy: Math.sin(a) * s * rnd(1, 2.4) - s, g: s * 7, r: a, vr: rnd(-9, 9), s: s * rnd(0.05, 0.1), c: pick(colors), life: rnd(0.35, 0.6) }); } }
  sparkle(r, c, delay = 0) { const [x, y] = this.pos(r, c); const s = this.bw / this.n; this.parts.add({ kind: 'spark', x: x + rnd(-0.3, 0.3) * s, y: y + rnd(-0.3, 0.3) * s, vy: -s * 0.4, vr: 3, s: s * rnd(0.25, 0.45), life: 0.6, t: -delay, pop: 1, c: pick(['#FFE39A', '#FFF7DC']) }); }
  tick(dt) {
    this.t = (this.t || 0) + dt; if (!this.layout()) return;
    const g = fitCanvas(this.cv, this.bw + this.pad * 2, this.bh + this.pad * 2);
    const list = [...this.actors.values(), ...this.ghosts].sort((a, b) => a.cy - b.cy);
    for (const a of list) { a.step(dt); a.draw(g); }
    const gone = this.ghosts.filter((a) => a.dead); if (gone.length) { gone.forEach((a) => a.fx('poof')); this.ghosts = this.ghosts.filter((a) => !a.dead); }
    this.parts.step(dt); this.parts.draw(g);
  }
}

/* ---------- 단독 무대: 트레이 위 안내역, 결과창 주인공 등 ---------- */
export class Portrait {
  constructor(host, tokenId, { fill = 0.62, shadow = true } = {}) {
    this.host = host; this.top = !!host.closest('.modal'); this.fill = fill; this.shadow = shadow; this.cv = document.createElement('canvas'); this.cv.className = 'portrait-canvas'; host.appendChild(this.cv);
    this.actor = new Actor(tokenId); stages.add(this); wake();
  }
  play(a, d) { this.actor.play(a, d); return this; }
  setToken(id) { this.actor.setToken(id); }
  destroy() { stages.delete(this); this.cv.remove(); }
  tick(dt) {
    const w = this.host.offsetWidth; const h = this.host.offsetHeight; if (!w || !h) return;
    const g = fitCanvas(this.cv, w, h); const a = this.actor; a.size = h * this.fill; a.cx = w / 2; a.cy = h * 0.93; a.step(dt); a.draw(g, this.shadow); a.fxs.step(dt); a.fxs.draw(g);
  }
}
export function preloadCast(id) { getImg((CAST[id] || CAST.acorn).img); getImg('assets/limb_hand.png'); getImg('assets/limb_fist.png'); getImg('assets/limb_foot.png'); getImg('assets/star_gold.png'); }
export const __debug = { ACT, stages, frame };
