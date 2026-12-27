// 공용 감정 효과 — 어떤 캐릭터가 와도 똑같이 붙는 말풍선·감정 표시. 캐릭터 그림에는 손대지 않는다.
// 한 줄: [풍선 모양, 그림 이름 또는 '', 한국어, English]   모양: round 말 · spike 외침 · think 생각
export const MOODS = {
  joy: [['round', 'sparkle'], ['round', 'flower'], ['round', '', '좋아!', 'Nice!'], ['round', '', '여기다!', 'Here!'], ['round', 'clover'], ['round', '', '쏙!', 'Fits!'], ['round', 'heart']],
  proud: [['round', 'crown'], ['round', 'star'], ['spike', '', '아자!', 'Yes!'], ['round', 'fire'], ['round', '', '최고야!', 'The best!']],
  fire: [['spike', 'fire'], ['spike', '', '불타오른다!', 'On fire!'], ['spike', 'star'], ['spike', '', '멈출 수 없어!', 'Unstoppable!']],
  hello: [['round', '', '안녕!', 'Hi!'], ['round', '', '어서 와!', 'Welcome!'], ['round', 'love'], ['round', 'note'], ['round', '', '반가워~', 'Hey~']],
  sing: [['round', 'notes'], ['round', 'note'], ['round', '', '랄랄라~', 'La la la~']],
  shock: [['spike', 'wow'], ['spike', '', '앗!', 'Oops!'], ['spike', 'bang'], ['spike', '', '으악!', 'Aaah!']],
  scared: [['spike', 'bang'], ['spike', '', '깜짝이야!', 'Eek!'], ['round', 'sweat']],
  angry: [['spike', 'anger'], ['spike', '', '여긴 내 자리!', 'My spot!'], ['spike', '', '흥!', 'Hmph!'], ['spike', '', '비켜 줘!', 'Move over!'], ['spike', 'boom']],
  huh: [['round', 'huh'], ['round', '', '어라?', 'Huh?'], ['round', 'eyes'], ['round', '', '거긴 아닌데…', 'Not there…']],
  tickle: [['round', '', '헤헤', 'Hehe'], ['round', '', '간지러워!', 'Tickles!'], ['round', 'heart'], ['round', 'love'], ['round', 'flower']],
  annoyed: [['round', 'sweat'], ['round', '', '그만~', 'Stop it~'], ['spike', 'anger']],
  dizzy: [['round', 'dizzy'], ['round', '', '빙글빙글~', 'Whoa~']],
  fluster: [['round', 'sweat'], ['round', '', '괜찮아!', "It's okay!"], ['round', '', '다시 해 보자', 'Try again']],
  curious: [['think', 'eyes'], ['think', 'huh'], ['think', '', '흐음…', 'Hmm…']],
  idea: [['think', 'idea'], ['round', '', '하나만 더!', 'One more!']],
  idle: [['think', 'note'], ['think', 'flower'], ['think', 'clover'], ['think', '', '심심해~', 'Bored~'], ['think', '', '다음은 어디?', 'Where next?'], ['think', 'eyes'], ['think', 'heart'], ['think', 'idea']],
  nervous: [['round', 'sweat'], ['round', '', '두근두근…', 'Thump thump…'], ['round', '', '조심조심!', 'Careful!']],
  sleep: [['think', 'zzz']],
  wake: [['spike', 'bang'], ['round', '', '안 잤어!', "I'm awake!"]],
  cheer: [['spike', '', '야호!', 'Yay!'], ['round', 'party'], ['round', 'confetti'], ['spike', '', '해냈다!', 'We did it!'], ['round', 'love'], ['round', 'crown'], ['round', 'star'], ['round', 'notes']],
  sad: [['round', 'broken'], ['think', 'rain'], ['round', '', '힝…', 'Aww…'], ['round', '', '아쉽다…', 'So close…']],
  rock: [['round', '', '꿈쩍도 안 해!', "Won't budge!"], ['round', 'rock'], ['round', 'sweat'], ['round', '', '돌아가자~', 'Go around~']],
  cold: [['round', '', '으, 추워!', 'Brrr!'], ['round', 'ice'], ['round', '', '한 번 더!', 'Once more!']],
  melt: [['round', 'sparkle'], ['round', '', '깨졌다!', 'It broke!'], ['spike', '', '와장창!', 'Crash!']],
  chase: [['spike', '', '다람쥐다!', 'A squirrel!'], ['spike', 'bang'], ['round', 'eyes'], ['round', '', '잡아라~', 'Catch it~']],
  squirrel: [['round', '', '찍!', 'Squeak!'], ['round', '', '메롱~', 'Nyah~'], ['round', 'dash'], ['round', '', '여기 앉을래', 'My seat now'], ['round', 'note'], ['round', '', '못 잡겠지?', "Can't catch me"]],
};
export const ICONS = ['anger', 'boom', 'bang', 'broken', 'clover', 'confetti', 'crown', 'dash', 'dizzy', 'eyes', 'fire', 'flower', 'heart', 'huh', 'ice', 'idea', 'love', 'note', 'notes', 'party', 'rain', 'rock', 'sparkle', 'star', 'sweat', 'wow', 'zzz'];
export const iconSrc = (n) => `assets/emo/${n}.webp`;

const last = {};
// 같은 말이 잇달아 나오지 않게 고른다
export function pickEmote(mood, lang = 'ko') {
  const list = MOODS[mood]; if (!list) return null;
  let i = (Math.random() * list.length) | 0; if (i === last[mood]) i = (i + 1) % list.length; last[mood] = i;
  const [shape, icon, ko, en] = list[i];
  return { shape, icon, text: icon ? '' : lang === 'en' ? en : ko };
}

const ease = (t) => 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
function bubblePath(g, shape, w, h, tx) {
  const x = -w / 2; const y = -h; g.beginPath();
  if (shape === 'spike') {
    const k = 18; const dent = h * 0.13;
    for (let i = 0; i < k * 2; i++) { const a = (i / (k * 2)) * Math.PI * 2 - Math.PI / 2; const e = 2.6; const c = Math.cos(a); const s = Math.sin(a); const r = i % 2 ? -dent : dent * 0.9; g.lineTo(Math.sign(c) * Math.abs(c) ** (2 / e) * (w / 2 + r), -h / 2 + Math.sign(s) * Math.abs(s) ** (2 / e) * (h / 2 + r)); }
    g.closePath(); return;
  }
  const r = Math.min(h / 2, 13); const t = h * 0.16;
  g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, 0, r); g.arcTo(x + w, 0, x, 0, r);
  if (shape === 'round') { g.lineTo(tx + t, 0); g.lineTo(tx, t * 1.25); g.lineTo(tx - t, 0); }
  g.arcTo(x, 0, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
// (x, y) = 머리 위 한 점. 화면 밖으로 나가지 않게 [L, R, T] 안으로 밀어 넣는다
export function drawBubble(g, e, x, y, size, img, L, Rt, T) {
  const k = e.t / e.life; if (k < 0 || k >= 1) return;
  const fs = clamp(size * 0.27, 11.5, 17); const h = e.icon ? clamp(size * 0.62, 25, 40) : fs * 1.95;
  g.save(); g.font = `800 ${fs}px 'Pretendard','Noto Sans KR',system-ui,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  if (e.w === undefined) e.w = g.measureText(e.text).width;
  const w = e.icon ? h * 1.12 : e.w + fs * (e.shape === 'spike' ? 1.9 : 1.4);
  const bx = clamp(x, L + w / 2 + 4, Rt - w / 2 - 4); const by = Math.max(y, T + h + 5); const tx = clamp(x - bx, -w / 2 + h * 0.55, w / 2 - h * 0.55);
  const inn = ease(clamp(e.t / 0.2, 0, 1)); const out = clamp((e.life - e.t) / 0.14, 0, 1); const s = Math.max(0.01, inn * (0.6 + 0.4 * out));
  g.globalAlpha = out; g.translate(bx + tx, by); g.scale(s, s);
  g.rotate(e.shape === 'spike' ? Math.sin(e.t * 34) * 0.05 * Math.max(0, 1 - e.t * 2) : Math.sin(e.t * 5) * 0.035); g.translate(-tx, e.shape === 'think' ? Math.sin(e.t * 2.6) * 1.4 : 0);
  const hot = e.shape === 'spike'; g.lineJoin = 'round';
  g.shadowColor = 'rgba(58,38,20,.32)'; g.shadowBlur = 5; g.shadowOffsetY = 2; g.fillStyle = hot ? '#FFF3D2' : '#FFFCF4'; bubblePath(g, e.shape, w, h, tx); g.fill(); g.shadowColor = 'transparent';
  g.strokeStyle = hot ? '#E08A4C' : '#C99B63'; g.lineWidth = 1.5; g.stroke();
  if (e.shape === 'think') for (const [dx, dy, r] of [[0, 4.5, 2.8], [-3, 10, 1.7]]) { g.beginPath(); g.arc(tx + dx, dy, r, 0, Math.PI * 2); g.fill(); g.stroke(); }
  if (e.icon) {
    if (img) { const q = h * 0.76 * (1 + 0.07 * Math.sin(e.t * 9)); g.drawImage(img, -q / 2, -h / 2 - q / 2, q, q); }
  } else { g.fillStyle = hot ? '#B4481F' : '#573C22'; g.fillText(e.text, 0, -h / 2 + fs * 0.06); }
  g.restore();
}
