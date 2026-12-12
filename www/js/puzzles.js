// 도쿠도쿠(DokuDoku) 수학적 유일해 검증 퍼즐 및 다국어 텍스트

export const WOOD_TRAYS = [
  { id: 'birch', name: { ko: '자작나무', en: 'Birch' }, img: 'assets/tray_birch.jpg', swatch: '#E4D2B8', ready: true },
  { id: 'walnut', name: { ko: '호두나무 (제작 예정)', en: 'Walnut (Soon)' }, img: 'assets/tray_birch.jpg', swatch: '#7B583E', ready: false },
  { id: 'cherry', name: { ko: '체리우드 (제작 예정)', en: 'Cherry (Soon)' }, img: 'assets/tray_birch.jpg', swatch: '#B87852', ready: false },
];

// C 시안에서 직접 추출한 북유럽 매트 파스텔 원목 페인트 팔레트
export const WOOD_PALETTE = [
  { fill: '#B6C7AE', edge: '#8FA286', carve: '#687C60' }, // 0: 세이지 그린
  { fill: '#F0BC91', edge: '#CD9366', carve: '#9E683E' }, // 1: 웜 살구
  { fill: '#B8CBD8', edge: '#90A7B7', carve: '#627B8D' }, // 2: 파우더 블루
  { fill: '#EFE2BB', edge: '#CCB98C', carve: '#988557' }, // 3: 버터 크림
  { fill: '#E4B6BA', edge: '#C28D93', carve: '#935F65' }, // 4: 더스티 로즈
  { fill: '#CEC1D6', edge: '#A797B4', carve: '#776785' }, // 5: 소프트 라벤더 (6x6)
];

// 모든 스테이지는 파이썬 솔버로 유일해(행·열·색상 구역당 정확히 1개, 인접 불가) 검증 완료
export const PUZZLES = [
  {
    id: 1,
    size: 5,
    label: { ko: '1단계 · 5×5', en: 'Lv.1 · 5×5' },
    regions: [
      [1, 1, 1, 0, 0],
      [1, 1, 1, 2, 2],
      [4, 3, 1, 2, 2],
      [4, 3, 3, 3, 2],
      [4, 4, 4, 4, 4],
    ],
    solution: [[0, 3], [1, 1], [2, 4], [3, 2], [4, 0]],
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
    traySoon: '호두나무·체리우드는 나노 바나나로 실물 퀄리티 그대로 개별 제작할 예정이에요!',
    tipMark: '한 번 탭·드래그: 음각 ×  ·  두 번 탭: 나무 도토리 올리기',
    tipPlace: '도토리 배치 모드 켜짐 — 원하는 나무 칸을 한 번 눌러 올려보세요',
    modeOn: '도토리 배치 모드 켜짐',
    modeOff: '음각 × 표시 모드',
    hintMsg: '반짝이는 나무 블록에 도토리를 올려보세요!',
    conflictRow: '같은 가로줄에 이미 도토리가 있어요',
    conflictCol: '같은 세로줄에 이미 도토리가 있어요',
    conflictReg: '같은 색 나무 구역에 이미 도토리가 있어요',
    conflictAdj: '대각선 포함 바로 옆 칸에는 붙어 놓을 수 없어요',
    wrongCell: '논리상 이 칸에는 도토리가 들어가지 않아요',
    clearTitle: '완벽하게 맞췄어요!',
    clearSub: '모든 색깔 구역에 나무 도토리를 정확히 올려두었습니다.',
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
    guideAgain: '첫판 규칙 설명 다시 보기',
    close: '닫기',
    adSlot: '하단 배너 광고 안전 영역 (원목 트레이와 겹치지 않음)',
    // 첫판 튜토리얼 & 신규 요소 안내
    tutTitle: '도쿠도쿠 첫판 가이드',
    tutItems: [
      '각 색깔 구역 · 가로줄 · 세로줄마다 나무 도토리를 딱 1개씩 놓아요.',
      '도토리끼리는 대각선을 포함해 바로 옆 칸에 붙어 놓을 수 없어요.',
      '칸을 한 번 누르거나 밀어 음각 ×로 지우고, 두 번 누르거나 아래 연필 버튼으로 도토리를 올려보세요!',
    ],
    tutStart: '이해했어요! 시작하기',
    stage3Title: '새로운 도전 · 6×6 확장판!',
    stage3Desc: '이제 6가지 색깔의 나무 구역이 등장해요. 칸 수가 가장 적은 구역부터 ×를 지워나가면 쉽게 풀 수 있어요.',
    stage3Start: '도전해 볼게요!',
  },
  en: {
    traySoon: 'Walnut & Cherry trays will be individually crafted with Nano Banana for true wood realism!',
    tipMark: 'Tap/Drag: Carve ×  ·  Double-Tap: Place Wooden Acorn',
    tipPlace: 'Acorn Place Mode ON — Tap any wooden tile once to place',
    modeOn: 'Acorn Place Mode ON',
    modeOff: 'Carve × Mark Mode',
    hintMsg: 'Try placing a wooden acorn on the glowing tile!',
    conflictRow: 'Already an acorn in this row',
    conflictCol: 'Already an acorn in this column',
    conflictReg: 'Already an acorn in this color region',
    conflictAdj: 'Acorns cannot touch, not even diagonally',
    wrongCell: 'Logic rules out this wooden tile',
    clearTitle: 'Beautifully Solved!',
    clearSub: 'Every color region holds its wooden acorn with pure logic.',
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
    guideAgain: 'Show How to Play',
    close: 'Close',
    adSlot: 'Bottom Banner Ad Safe Zone (Zero Overlap)',
    tutTitle: 'Welcome to DokuDoku',
    tutItems: [
      'Place exactly 1 wooden acorn in every color region, row, and column.',
      'Acorns can never touch each other — not even diagonally.',
      'Tap or drag to carve × marks, and double-tap (or tap the pencil button below) to place an acorn!',
    ],
    tutStart: 'Got it, Let’s Play!',
    stage3Title: 'New Challenge · 6×6 Board!',
    stage3Desc: 'Now with 6 pastel wood regions! Start from the smallest region and carve × marks around each acorn.',
    stage3Start: 'Let’s Try 6×6!',
  },
};
