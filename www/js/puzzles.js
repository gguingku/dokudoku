// 도쿠도쿠(DokuDoku) 유일해 검증 퍼즐 데이터 (5x5 2종 + 6x6 1종)

export const WOOD_TRAYS = [
  { id: 'birch',  name: { ko: '자작나무', en: 'Birch' },  img: 'assets/tray_birch.jpg',  swatch: '#E4D2B8' },
  { id: 'walnut', name: { ko: '호두나무', en: 'Walnut' }, img: 'assets/tray_walnut.jpg', swatch: '#8E6B4F' },
  { id: 'cherry', name: { ko: '체리우드', en: 'Cherry' }, img: 'assets/tray_cherry.jpg', swatch: '#C99672' },
  { id: 'hinoki', name: { ko: '편백나무', en: 'Hinoki' }, img: 'assets/tray_hinoki.jpg', swatch: '#EADBB9' },
];

// C 시안에서 직접 추출한 북유럽 매트 파스텔 원목 페인트 팔레트
export const WOOD_PALETTE = [
  { fill: '#B6C7AE', edge: '#93A68B' }, // 0: 세이지 그린
  { fill: '#F0BC91', edge: '#CF966A' }, // 1: 웜 살구
  { fill: '#B8CBD8', edge: '#92A8B8' }, // 2: 파우더 블루
  { fill: '#EFE2BB', edge: '#CEC093' }, // 3: 버터 크림
  { fill: '#E4B6BA', edge: '#C49196' }, // 4: 더스티 로즈
  { fill: '#CEC1D6', edge: '#A999B5' }, // 5: 소프트 라벤더 (6x6용)
];

export const PUZZLES = [
  {
    id: 1,
    size: 5,
    label: { ko: '1단계 · 5×5', en: 'Lv.1 · 5×5' },
    // C 시안의 5색 구성 감성을 살린 수학적 유일해 5x5 퍼즐
    regions: [
      [0, 0, 1, 1, 1],
      [0, 0, 0, 1, 2],
      [0, 2, 0, 2, 2],
      [3, 0, 0, 4, 4],
      [3, 3, 4, 4, 4],
    ],
    solution: [[0, 0], [1, 3], [2, 1], [3, 4], [4, 2]],
  },
  {
    id: 2,
    size: 5,
    label: { ko: '2단계 · 5×5', en: 'Lv.2 · 5×5' },
    regions: [
      [1, 0, 0, 0, 0],
      [1, 1, 0, 0, 3],
      [1, 2, 2, 2, 3],
      [3, 3, 3, 3, 3],
      [4, 4, 3, 3, 3],
    ],
    solution: [[0, 3], [1, 0], [2, 2], [3, 4], [4, 1]],
  },
  {
    id: 3,
    size: 6,
    label: { ko: '3단계 · 6×6', en: 'Lv.3 · 6×6' },
    regions: [
      [0, 0, 1, 1, 1, 3],
      [0, 0, 1, 1, 1, 3],
      [4, 2, 1, 1, 1, 3],
      [4, 4, 4, 1, 5, 3],
      [4, 4, 4, 4, 5, 5],
      [4, 4, 4, 5, 5, 5],
    ],
    solution: [[0, 0], [1, 3], [2, 1], [3, 5], [4, 2], [5, 4]],
  },
];

export const I18N = {
  ko: {
    brand: '도쿠도쿠',
    tipMark: '한 번 탭·드래그: 음각 ×  ·  두 번 탭: 나무 도토리 올리기',
    tipPlace: '배치 모드 켜짐 — 칸을 한 번만 눌러 나무 도토리를 올리세요',
    modeOn: '도토리 배치 모드 켜짐',
    modeOff: '음각 × 표시 모드',
    hintMsg: '반짝이는 나무 블록에 도토리를 올려보세요!',
    conflictRow: '같은 가로줄에 이미 도토리가 있어요',
    conflictCol: '같은 세로줄에 이미 도토리가 있어요',
    conflictReg: '같은 색 나무 구역에 이미 도토리가 있어요',
    conflictAdj: '대각선 포함 바로 옆 칸에는 붙어 놓을 수 없어요',
    wrongCell: '논리상 이 칸에는 도토리가 들어가지 않아요',
    clearTitle: '완벽하게 맞췄어요!',
    clearSub: '따뜻한 원목 퍼즐 한 판을 깔끔하게 완성했습니다.',
    nextStage: '다음 단계로',
    replay: '다시 풀기',
    overTitle: '원목 구슬을 모두 썼어요',
    overSub: '기회 3개를 모두 사용했어요. 구슬을 다시 채우거나 새로 시작해 보세요.',
    refillAd: '구슬 3개 채우기 (광고 체험)',
    retry: '처음부터 다시',
    settingsTitle: '도쿠도쿠 설정',
    soundLabel: '원목 ASMR 효과음',
    patternLabel: '색약 배려 음각 무늬',
    langLabel: '언어 전환 (한국어 / English)',
    close: '닫기',
    adSlot: '하단 배너 광고 안전 영역 (원목 트레이와 겹치지 않음)',
  },
  en: {
    brand: 'DokuDoku',
    tipMark: 'Tap/Drag: Carve ×  ·  Double-Tap: Place Wooden Acorn',
    tipPlace: 'Place Mode ON — Tap any wooden tile once to place an acorn',
    modeOn: 'Acorn Place Mode ON',
    modeOff: 'Carve × Mark Mode',
    hintMsg: 'Try placing a wooden acorn on the glowing tile!',
    conflictRow: 'Already an acorn in this row',
    conflictCol: 'Already an acorn in this column',
    conflictReg: 'Already an acorn in this color region',
    conflictAdj: 'Acorns cannot touch, not even diagonally',
    wrongCell: 'Logic rules out this wooden tile',
    clearTitle: 'Beautifully Solved!',
    clearSub: 'You completed this wooden board with pure logic.',
    nextStage: 'Next Stage',
    replay: 'Play Again',
    overTitle: 'All Wooden Beads Used',
    overSub: 'Refill 3 wooden beads with a rewarded ad preview or restart.',
    refillAd: 'Refill 3 Beads (Ad Preview)',
    retry: 'Restart',
    settingsTitle: 'DokuDoku Settings',
    soundLabel: 'Wooden ASMR SFX',
    patternLabel: 'Carved Pattern Aid',
    langLabel: 'Language (한국어 / English)',
    close: 'Close',
    adSlot: 'Bottom Banner Ad Safe Zone (Zero Overlap)',
  },
};
