// 캐릭터 그림 정보.
// 도토리: 동작마다 6장짜리 그림(가로 3 × 세로 2칸, 한 칸 512px). 팔다리 없는 모습(tools/cast/limbless.py). 나머지 말: 원래 조각 그림 한 장.
const CELL = { size: 512, foot: 447, height: 405 }; // 바닥에 닿는 끝과 서 있는 키 (칸 안 픽셀)
export const SHEETS = ['idle', 'hop', 'startled', 'sulk', 'cry', 'dance'];
export const sheetSrc = (name, dir = 'acorn') => `assets/${dir}/${name}.webp`;

// box: 그림 안에서 말이 차지하는 자리 [x, y, 너비, 높이]
export const CAST = {
  acorn: { sheet: CELL, zoom: 1.04, dir: 'acorn' },
  // 안내하는 도토리: 팔다리가 있고 여섯 동작을 모두 쓴다 (고르는 말이 아니라 안내역 전용)
  guide: { sheet: { size: 512, foot: 477, height: 434 }, zoom: 1.1, dir: 'acorn_guide' },
  blossom: { img: 'assets/token_blossom.png', box: [26, 18, 187, 204] },
  clover: { img: 'assets/token_clover.png', box: [40, 18, 160, 204] },
  fox: { img: 'assets/token_fox.png', box: [49, 18, 141, 204] },
  hedgehog: { img: 'assets/token_hedgehog.png', box: [18, 22, 204, 196] },
  maple: { img: 'assets/token_maple.png', box: [16, 23, 223, 198] },
  mushroom: { img: 'assets/token_mushroom.png', box: [35, 15, 186, 225] },
  owl: { img: 'assets/token_owl.png', box: [34, 18, 171, 204] },
  pinecone: { img: 'assets/token_pinecone.png', box: [33, 15, 190, 225] },
  rabbit: { img: 'assets/token_rabbit.png', box: [54, 18, 132, 204] },
  snowflake: { img: 'assets/token_snowflake.png', box: [31, 18, 178, 204] },
  snowman: { img: 'assets/token_snowman.png', box: [74, 38, 92, 165] },
  sunflower: { img: 'assets/token_sunflower.png', box: [37, 18, 165, 204] },
};

// 동작별 그림 순서: [시트, 장(0~5), 머무는 초, 뛰는 높이(키 기준)]
// loop: 끝나면 돌아갈 위치. 없으면 마지막 장에서 멈춘다. dur: 동작 길이를 따로 정할 때.
export const SEQ = {
  place: { f: [['hop', 2, 0.17], ['hop', 4, 0.1], ['hop', 3, 0.27], ['hop', 4, 0.09], ['hop', 5, 9]] },
  pop: { f: [['idle', 0, 9]] },
  hop: { f: [['hop', 1, 0.12], ['hop', 3, 0.32], ['hop', 4, 0.1], ['hop', 5, 9]], dur: 0.95 },
  greet: { f: [['hop', 4, 0.1], ['dance', 5, 0.85], ['hop', 5, 9]], dur: 1.25 },
  look: { f: [['idle', 0, 9]] },
  oops: { f: [['startled', 2, 0.15], ['startled', 0, 0.23], ['startled', 2, 0.26], ['startled', 3, 0.38], ['startled', 1, 9]] },
  bumped: { f: [['idle', 0, 0.3], ['startled', 2, 0.26], ['startled', 3, 0.39], ['sulk', 0, 0.2], ['sulk', 1, 0.5], ['sulk', 2, 0.14], ['sulk', 3, 0.4], ['sulk', 4, 0.13], ['sulk', 3, 0.13], ['sulk', 4, 0.13], ['sulk', 3, 0.2], ['sulk', 5, 9]], dur: 3.5 },
  gasp: { f: [['startled', 2, 0.32], ['startled', 3, 0.55], ['startled', 0, 9]] },
  confused: { f: [['startled', 4, 0.8], ['startled', 5, 9]] },
  shy: { f: [['startled', 1, 0.45], ['startled', 4, 0.45], ['startled', 5, 9]], dur: 2 },
  giggle: { f: [['dance', 2, 0.65], ['hop', 5, 9]] },
  flip: { f: [['hop', 1, 0.16], ['dance', 3, 0.5], ['hop', 4, 0.12], ['dance', 5, 9]], dur: 1.4 },
  dizzy: { f: [['startled', 1, 0.5], ['startled', 4, 0.35]], loop: 0 },
  sing: { f: [['dance', 1, 0.25], ['dance', 2, 0.12], ['dance', 4, 0.25], ['dance', 2, 0.12]], loop: 0 },
  cheer: { f: [['dance', 2, 0.09], ['dance', 3, 0.28, 0.26], ['dance', 0, 0.08]], loop: 0 },
  proud: { f: [['hop', 5, 0.3], ['dance', 5, 9]] },
  point: { f: [['dance', 5, 9]] },
  think: { f: [['startled', 4, 9]] },
  nervous: { f: [['startled', 0, 0.5], ['startled', 4, 9]] },
  // 완성 춤: 1박 0.5초에 맞춘다
  dance0: { f: [['dance', 1, 0.25], ['dance', 2, 0.25], ['dance', 4, 0.25], ['dance', 2, 0.25], ['dance', 3, 0.36, 0.22], ['dance', 2, 0.14], ['dance', 0, 0.25], ['dance', 5, 0.25]], loop: 0, solo: 1 },
  dance1: { f: [['dance', 1, 0.38], ['dance', 2, 0.12], ['dance', 4, 0.38], ['dance', 2, 0.12]], loop: 0, solo: 1 },
  dance2: { f: [['dance', 2, 0.12], ['dance', 3, 0.38, 0.28], ['dance', 2, 0.12], ['dance', 0, 0.38], ['dance', 5, 1]], loop: 0, solo: 1 },
  cry: { f: [['cry', 0, 0.35], ['cry', 1, 0.35], ['cry', 2, 0.25], ['cry', 3, 0.6], ['cry', 4, 0.4], ['cry', 3, 0.6], ['cry', 4, 0.4], ['cry', 5, 0.9]], loop: 3, solo: 1 },
  yawn: { f: [['idle', 3, 0.35], ['idle', 4, 1.25], ['idle', 3, 9]] },
  sleep: { f: [['idle', 3, 0.5], ['idle', 4, 9]] },
  stretch: { f: [['idle', 1, 0.2], ['idle', 2, 0.25], ['dance', 0, 0.6], ['idle', 2, 9]] },
  hum: { f: [['idle', 4, 9]] },
  breathe: { f: [['idle', 0, 0.15], ['idle', 1, 0.28], ['idle', 2, 0.6], ['idle', 1, 0.28], ['idle', 0, 9]], dur: 1.6 },
};
SEQ.faint = SEQ.cry;
