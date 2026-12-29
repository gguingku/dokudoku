// 숲 도감: 게임에 나오는 단서·방해꾼·아이템을 언제든 찾아보는 창. 그림은 게임과 같은 파일을 쓴다.
import { PUZZLES } from './puzzles.js';

const O = 'assets/obs/';
const cap = (p) => (p.clues || []).filter((q) => q[0] === 'cap').length;
// [열쇠, 묶음, 그림, 시연, 이 판에 있는가, 이름, 한 줄 설명, 자세한 설명들, 요령] · 이름부터는 [한국어, English]
const PAGES = [
  ['basic', 0, 'assets/acorn_token.png?v=097', 'autoCross', null, ['기본 규칙', 'Basic rules'], ['가로·세로·색마다 도토리 하나씩', 'One acorn per row, column and color'],
    [['가로줄마다 하나, 세로줄마다 하나, 색깔마다 하나씩 도토리를 놓아요.', '도토리끼리는 대각선으로도 붙을 수 없어요.', '한 번 누르면 ×, 두 번 빠르게 누르면 도토리예요. 쭉 밀면 ×를 한꺼번에 그어요.', '틀린 칸에 놓으면 구슬을 하나 잃어요. 구슬 3개를 모두 잃으면 끝나요.'], ['Place one acorn in every row, every column and every color.', 'Acorns never touch, not even diagonally.', 'Tap once for ×, double-tap for an acorn. Drag to mark many × at once.', 'A wrong acorn costs one bead. Lose all 3 and the board ends.']],
    ['칸이 가장 적은 색부터 살펴보면 쉬워요.', 'Start with the color that has the fewest squares.']],
  ['cap', 1, `${O}mushroom.webp`, 'cap', (p) => cap(p) > 0, ['숫자 버섯', 'Number mushroom'], ['둘레 8칸에 있는 도토리 수', 'Acorns in the 8 squares around it'],
    [['버섯에 적힌 숫자는 버섯을 둘러싼 8칸 안에 있는 도토리 수예요.', '숫자는 둘레 8칸만 세고, 색깔은 상관없어요.', '버섯이 있는 칸에는 도토리를 놓을 수 없어요.', '숫자만큼 다 찾으면 숫자가 초록색으로 바뀌어요.'], ['The number counts acorns in the 8 squares around the mushroom.', 'Color does not matter, only those 8 squares.', 'No acorn goes on the mushroom itself.', 'The number turns green once all are found.']],
    ['0이면 둘레를 모두 ×로 표시하세요. 버섯을 누르면 둘레 8칸이 반짝여요.', 'With 0, cross out everything around it. Tap a mushroom to light up its squares.']],
  ['seed', 1, `${O}seedling.webp`, 'seed', (p) => p.clues?.some((q) => q[0] === 'seed'), ['짝씨앗', 'Seed pair'], ['끈으로 묶인 두 칸 중 한 곳만 정답', 'Exactly one of two tied squares'],
    [['끈으로 묶인 새싹 두 칸 가운데 딱 한 곳에만 도토리가 들어가요.', '두 곳 모두 넣거나 두 곳 모두 비울 수는 없어요.', '한쪽에 도토리를 놓으면 끈이 풀려요.'], ['Exactly one of the two tied sprouts holds an acorn.', 'Never both, never neither.', 'The string comes off once one is filled.']],
    ['한쪽이 ×라면 다른 쪽이 바로 정답이에요!', 'If one is ×, the other is the answer!']],
  ['compass', 1, '', 'compass', (p) => p.compasses.length, ['나침반', 'Arrow'], ['화살표가 가리키는 쪽에 도토리가 있어요', 'The acorn is where the arrow points'],
    [['화살표가 놓인 바로 그 한 줄에서, 화살표가 가리키는 쪽에 도토리가 있어요.', '화살표가 있는 칸과 화살표 뒤쪽 칸에는 도토리가 없어요.'], ['In that one line, the acorn is on the side the arrow points to.', 'There is no acorn on the arrow or behind it.']],
    ['화살표 칸과 뒤쪽 칸을 먼저 ×로 지우세요.', 'Cross out the arrow and everything behind it first.']],
  ['twin', 1, '', 'twin', (p) => p.regTargets.includes(2), ['쌍둥이 구역', 'Twin region'], ['×2가 붙은 색에는 도토리 두 개', 'Two acorns in a ×2 color'],
    [['×2가 적힌 색에는 도토리가 정확히 두 개 들어가요.', '두 도토리도 서로 붙을 수 없고, 같은 줄에 있을 수 없어요.'], ['A color marked ×2 holds exactly two acorns.', 'They cannot touch or share a line.']],
    ['위쪽 색깔 줄에 같은 색 도토리가 두 개 그려져 있으면 쌍둥이 구역이에요.', 'Two icons of the same color at the top mean a twin region.']],
  ['rock', 2, `${O}rock1.webp`, 'rock', (p) => p.blocked.length > cap(p), ['바위', 'Rock'], ['도토리를 놓을 수 없는 칸', 'Nothing goes here'],
    [['바위가 있는 칸에는 도토리도 ×도 놓을 수 없어요.', '바위는 치울 수 없어요.'], ['Nothing can be placed on a rock.', 'It cannot be moved.']],
    ['바위 때문에 자리가 줄어든 색이나 줄부터 살펴보세요.', 'Look first at colors and lines that lost squares to a rock.']],
  ['coon', 2, `${O}raccoon.webp`, 'coon', (p) => p.coon, ['너구리 도둑', 'Raccoon thief'], ['발자국을 따라 걸으며 도토리를 훔쳐요', 'Steals acorns along its tracks'],
    [['도토리를 하나 놓을 때마다 너구리가 발자국을 따라 한 칸 움직여요.', '너구리가 도착한 칸에 도토리가 있으면 훔쳐 가요. 구슬은 잃지 않지만 다시 놓아야 해요.', '발자국의 숫자는 도토리를 몇 번 더 놓으면 오는지예요.', '너구리가 앉아 있는 칸에는 놓을 수 없어요. 길 끝까지 가면 숲으로 돌아가요.'], ['Each acorn you place moves the raccoon one step along its tracks.', 'It steals any acorn it reaches. You keep your beads but must place it again.', 'The numbers show how many more placements until it arrives.', 'You cannot place on its square. It leaves at the end of the path.']],
    ['발자국이 없는 칸부터 채우고, 너구리가 지나간 자리는 그다음에 놓으세요.', 'Fill squares without tracks first, then the ones it has passed.']],
  ['order', 2, `${O}squirrel.webp`, 'order', (p) => p.orders, ['다람쥐의 주문', "Squirrel's orders"], ['다람쥐가 받는 색에만 놓을 수 있어요', 'Only the ordered colors are open'],
    [['다람쥐가 색을 차례로 주문해요. 위쪽에서 반짝이는 색에만 도토리를 놓을 수 있어요.', '아직 주문하지 않은 색은 판에서 어둡게 보여요. ×를 표시해도 계속 어두워요.', '하나를 채우면 다음 색이 밝아져요.', '어두운 색에 도토리를 놓으려 해도 구슬은 잃지 않아요.'], ['The squirrel orders colors in turn. Acorns only go on the glowing colors at the top.', 'Colors not ordered yet look dark on the board, even with a ×.', 'Fill one and the next color lights up.', 'Trying a dark color does not cost a bead.']],
    ['어두운 색에도 ×는 표시할 수 있어요. 미리 지워 두면 차례가 왔을 때 바로 놓을 수 있어요.', 'You can still mark × on dark colors, so prepare them early.']],
  ['hive', 2, `${O}bee.webp`, 'hive', (p) => p.hive !== undefined, ['성난 말벌집', 'Angry hornets'], ['숫자가 0이 되기 전에 노란 테두리 색을 채워요', 'Fill the golden color before 0'],
    [['노란 테두리가 있는 색이 말벌집이에요.', '다른 색에 도토리를 놓을 때마다 벌 숫자가 하나씩 줄어요.', '0이 되면 쏘여서 구슬을 하나 잃고, 숫자가 처음으로 돌아가요.', '말벌집 색을 채우면 벌이 잠잠해져요.'], ['The color with the golden border is the hive.', 'Each acorn on another color lowers the number.', 'At 0 you are stung, lose a bead, and the number starts over.', 'Fill the hive color to calm them for good.']],
    ['도토리를 놓기 전에 ×만으로 말벌집 색의 자리를 먼저 찾아보세요.', 'Use × marks alone to find the hive color first.']],
  ['hint', 3, 'assets/btn_hint.png', '', null, ['힌트', 'Hint'], ['다음에 놓을 칸과 까닭을 알려 줘요', 'Shows the next square and why'],
    [['지금 놓을 수 있는 정답 한 곳과 그 까닭을 알려 줘요.', '정답 칸에 ×를 잘못 표시했다면 그것부터 알려 줘요.'], ['Shows one square you can fill now, and why.', 'If you crossed out an answer by mistake, it tells you first.']],
    ['다 쓰면 짧은 광고를 보고 2개를 받을 수 있어요.', 'When you run out, a short ad gives you 2.']],
  ['gold', 3, 'assets/ico_gold.png', '', null, ['황금 도토리', 'Golden acorn'], ['정답 한 곳을 바로 채워 줘요', 'Fills one answer for you'],
    [['누르면 정답 한 곳에 도토리가 바로 놓여요.'], ['Tap it to place one correct acorn.']], ['다 쓰면 짧은 광고를 보고 1개를 받을 수 있어요.', 'When you run out, a short ad gives you 1.']],
  ['shield', 3, `${O}shield.webp`, '', null, ['원목 보호막', 'Wooden shield'], ['실수나 벌침을 한 번 막아 줘요', 'Blocks one mistake or sting'],
    [['구슬 옆 방패를 누르면 이 판에서 실수나 벌침을 한 번 막아 줘요.', '한 판에 한 번만 켤 수 있어요.'], ['Tap the shield next to the beads to block one mistake or sting.', 'Once per board.']], ['다 쓰면 짧은 광고를 보고 1개를 받을 수 있어요.', 'When you run out, a short ad gives you 1.']],
];
const GROUPS = [null, ['단서', 'Clues'], ['방해꾼', 'Trouble'], ['아이템', 'Items']];

export const Codex = {
  initCodex() {
    const b = document.createElement('button'); b.type = 'button'; b.id = 'btnCodex'; b.className = 'codex-key'; b.setAttribute('aria-label', '도감'); b.innerHTML = `<img src="${O}book.webp" alt="" />`;
    document.querySelector('.tray-zoom').appendChild(b); b.addEventListener('click', () => { this.audio.playButtonClick(); this.openCodex(); });
    const s = document.createElement('button'); s.type = 'button'; s.className = 'btn-wood-secondary'; s.id = 'btnCodexMenu'; document.getElementById('btnGuideAgain').before(s);
    s.addEventListener('click', () => { this.audio.playButtonClick(); this.el.settingsModal.classList.remove('open'); this.openCodex(); });
    const m = document.createElement('div'); m.className = 'modal'; m.id = 'codexModal'; m.innerHTML = '<div class="modal-card codex-card"><h2></h2><div class="codex-body"></div><button type="button" class="btn-wood-primary"></button></div>';
    document.getElementById('gameStage').appendChild(m); this.el.codexModal = m;
    m.querySelector('.btn-wood-primary').addEventListener('click', () => { this.audio.playButtonClick(); this.codexBack(); });
    m.addEventListener('click', (e) => {
      if (e.target === m) { this.closeCodex(); return; }
      const row = e.target.closest('[data-page]'); if (row) { this.audio.playButtonClick(); this.showCodexPage(row.dataset.page); }
      const go = e.target.closest('[data-go]'); if (go) { this.audio.playButtonClick(); this.closeCodex(); this.switchStage(Number(go.dataset.go) - 1); }
    });
  },
  codexIcon(p, compass) { return p[2] ? `<img src="${p[2]}" alt="" />` : p[0] === 'twin' ? '<b class="codex-x2">×2</b>' : compass; },
  openCodex() {
    const ko = this.lang === 'ko' ? 0 : 1; const pz = this.engine.puzzle; const m = this.el.codexModal; this.stopMiniBoardDemo(); this.codexPage = '';
    m.querySelector('h2').textContent = ko ? 'Forest guide' : '숲 도감';
    const row = (p) => { const here = p[4] && pz.compasses && p[4](pz); return `<button type="button" class="codex-row ${here ? 'here' : ''}" data-page="${p[0]}"><span class="codex-ico">${this.codexIcon(p, this.compassIcon())}</span><span class="codex-txt"><strong>${p[5][ko]}${here ? `<em>${ko ? 'On this board' : '이 판에 있어요'}</em>` : ''}</strong><small>${p[6][ko]}</small></span><i>›</i></button>`; };
    m.querySelector('.codex-body').innerHTML = GROUPS.map((g, i) => (g ? `<h3>${g[ko]}</h3>` : '') + PAGES.filter((p) => p[1] === i).map(row).join('')).join('');
    m.querySelector('.btn-wood-primary').textContent = ko ? 'Back to the board' : '판으로 돌아가기';
    m.querySelector('.codex-body').scrollTop = this.codexScroll || 0; m.classList.add('open');
  },
  showCodexPage(id) {
    const ko = this.lang === 'ko' ? 0 : 1; const p = PAGES.find((q) => q[0] === id); const m = this.el.codexModal; const body = m.querySelector('.codex-body');
    if (!this.codexPage) this.codexScroll = body.scrollTop; this.codexPage = id;
    m.querySelector('h2').textContent = p[5][ko];
    const first = p[4] ? PUZZLES.filter((q) => p[4](q) && q.id <= this.getMaxUnlockedId()).slice(0, 3).map((q) => `<button type="button" data-go="${q.id}">${ko ? `Lv.${q.id}` : `${q.id}판`}</button>`).join('') : '';
    body.innerHTML = `${p[3] ? '<div class="demo-mini-box codex-demo"></div>' : `<div class="codex-big">${this.codexIcon(p, '')}</div>`}<ul>${p[7][ko].map((t) => `<li>${t}</li>`).join('')}</ul><p class="codex-tip"><b>${ko ? 'Tip' : '요령'}</b>${p[8][ko]}</p>${first ? `<div class="codex-go"><span>${ko ? 'Try it' : '해 볼 수 있는 판'}</span>${first}</div>` : ''}`;
    body.scrollTop = 0; if (p[3]) this.startMiniBoardDemo(body.querySelector('.codex-demo'), p[3]);
    m.querySelector('.btn-wood-primary').textContent = ko ? 'Back to the list' : '목록으로';
  },
  codexBack() { if (this.codexPage) this.openCodex(); else this.closeCodex(); },
  closeCodex() { this.stopMiniBoardDemo(); this.codexPage = ''; this.codexScroll = 0; this.el.codexModal.classList.remove('open'); },
};
