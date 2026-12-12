// 도쿠도쿠(DokuDoku) 메인 컨트롤러 — 원목 트레이 전환, 퍼즐 블록 렌더링, 음각 X·도토리 배치

import { WOOD_TRAYS, WOOD_PALETTE, PUZZLES, I18N } from './puzzles.js';
import { WoodAudio } from './audio.js';
import { DokuEngine } from './engine.js';

// 색약 배려용 은은한 음각 패턴 SVG
function getCarvedPattern(regIdx) {
  const shapes = [
    '<circle cx="12" cy="12" r="3.2" />',
    '<path d="M12 7.5L16.5 12L12 16.5L7.5 12Z" />',
    '<path d="M8 14.5Q12 8.5 16 14.5" />',
    '<rect x="9" y="9" width="6" height="6" rx="1.2" />',
    '<path d="M12 7.5V16.5M7.5 12H16.5" />',
    '<circle cx="9.5" cy="12" r="1.5" /><circle cx="14.5" cy="12" r="1.5" />',
  ];
  return `<svg class="carved-pat" viewBox="0 0 24 24" aria-hidden="true">${shapes[regIdx % shapes.length]}</svg>`;
}

// 나무에 음각으로 파인 × 마크 SVG (위쪽 음영 + 아래쪽 하이라이트)
const CARVED_X_SVG = `
<svg class="carved-x" viewBox="0 0 36 36" aria-hidden="true">
  <g class="x-light" transform="translate(0.9, 1.1)">
    <path d="M11 11L25 25M25 11L11 25" />
  </g>
  <g class="x-dark">
    <path d="M11 11L25 25M25 11L11 25" />
  </g>
</svg>`;

class DokuApp {
  constructor() {
    const navLang = (navigator.language || 'ko').toLowerCase();
    this.lang = navLang.startsWith('ko') ? 'ko' : 'en';
    this.trayIdx = 0;
    this.stageIdx = 0;
    this.placeMode = false;
    this.patternAid = false;

    this.audio = new WoodAudio();
    this.engine = new DokuEngine(PUZZLES[this.stageIdx]);

    this.isDragging = false;
    this.dragTarget = 1;
    this.lastTap = { key: '', time: 0 };
    this.hintCell = null;
    this.toastTimer = null;

    this.bindEls();
    this.bindEvents();
    this.renderAll();
  }

  t(key) {
    return I18N[this.lang][key];
  }

  bindEls() {
    this.el = {
      stage: document.getElementById('gameStage'),
      trayImg: document.getElementById('trayImg'),
      woodSwatches: document.getElementById('woodSwatches'),
      stageBar: document.getElementById('stageBar'),
      boardGrid: document.getElementById('boardGrid'),
      beadMasks: [
        document.getElementById('beadMask0'),
        document.getElementById('beadMask1'),
        document.getElementById('beadMask2'),
      ],
      btnBack: document.getElementById('btnBack'),
      btnPause: document.getElementById('btnPause'),
      btnPencil: document.getElementById('btnPencil'),
      btnUndo: document.getElementById('btnUndo'),
      btnHint: document.getElementById('btnHint'),
      toast: document.getElementById('toast'),
      tipBar: document.getElementById('tipBar'),
      adSlot: document.getElementById('adSlot'),

      clearModal: document.getElementById('clearModal'),
      clearTitle: document.getElementById('clearTitle'),
      clearSub: document.getElementById('clearSub'),
      btnNext: document.getElementById('btnNext'),
      btnReplay: document.getElementById('btnReplay'),

      overModal: document.getElementById('overModal'),
      overTitle: document.getElementById('overTitle'),
      overSub: document.getElementById('overSub'),
      btnRefill: document.getElementById('btnRefill'),
      btnRetry: document.getElementById('btnRetry'),

      settingsModal: document.getElementById('settingsModal'),
      settingsTitle: document.getElementById('settingsTitle'),
      btnToggleSound: document.getElementById('btnToggleSound'),
      btnTogglePattern: document.getElementById('btnTogglePattern'),
      btnToggleLang: document.getElementById('btnToggleLang'),
      btnCloseSettings: document.getElementById('btnCloseSettings'),
    };
  }

  bindEvents() {
    // 상단 원목 트레이 버튼: 왼쪽 화살표(다시 시작), 오른쪽 일시정지(설정)
    this.el.btnBack.addEventListener('click', () => {
      this.audio.playWoodTick();
      this.resetStage();
    });
    this.el.btnPause.addEventListener('click', () => {
      this.audio.playWoodTick();
      this.openSettings();
    });

    // 하단 원목 트레이 버튼: 연필(모드 전환), 되돌리기, 전구(힌트)
    this.el.btnPencil.addEventListener('click', () => {
      this.placeMode = !this.placeMode;
      this.audio.playWoodTick();
      this.renderModeState();
      this.showToast(this.placeMode ? this.t('modeOn') : this.t('modeOff'));
    });

    this.el.btnUndo.addEventListener('click', () => {
      if (this.engine.undo()) {
        this.hintCell = null;
        this.audio.playWoodTick();
        this.renderBoard();
      }
    });

    this.el.btnHint.addEventListener('click', () => {
      if (this.engine.cleared || this.engine.gameOver) return;
      const cell = this.engine.getHintCell();
      if (cell) {
        this.hintCell = cell;
        this.audio.playWoodTick();
        this.renderBoard();
        this.showToast(this.t('hintMsg'));
      }
    });

    // 모달 버튼들
    this.el.btnNext.addEventListener('click', () => {
      this.stageIdx = (this.stageIdx + 1) % PUZZLES.length;
      this.resetStage();
    });
    this.el.btnReplay.addEventListener('click', () => this.resetStage());
    this.el.btnRefill.addEventListener('click', () => {
      this.engine.refillLives();
      this.audio.playAcornPlace(3);
      this.renderAll();
    });
    this.el.btnRetry.addEventListener('click', () => this.resetStage());

    // 설정 모달
    this.el.btnToggleSound.addEventListener('click', () => {
      this.audio.enabled = !this.audio.enabled;
      this.renderSettings();
    });
    this.el.btnTogglePattern.addEventListener('click', () => {
      this.patternAid = !this.patternAid;
      this.renderSettings();
      this.renderBoard();
    });
    this.el.btnToggleLang.addEventListener('click', () => {
      this.lang = this.lang === 'ko' ? 'en' : 'ko';
      this.renderAll();
      this.renderSettings();
    });
    this.el.btnCloseSettings.addEventListener('click', () => {
      this.el.settingsModal.classList.remove('open');
    });
    this.el.settingsModal.addEventListener('click', (e) => {
      if (e.target === this.el.settingsModal) this.el.settingsModal.classList.remove('open');
    });

    window.addEventListener('pointerup', () => {
      this.isDragging = false;
    });
  }

  resetStage() {
    this.hintCell = null;
    this.engine.load(PUZZLES[this.stageIdx]);
    this.renderAll();
  }

  showToast(msg, isErr = false) {
    clearTimeout(this.toastTimer);
    this.el.toast.textContent = msg;
    this.el.toast.classList.toggle('error', isErr);
    this.el.toast.classList.add('show');
    this.toastTimer = setTimeout(() => {
      this.el.toast.classList.remove('show');
    }, 2000);
  }

  renderAll() {
    const tray = WOOD_TRAYS[this.trayIdx];
    this.el.trayImg.src = tray.img;
    this.el.stage.dataset.wood = tray.id;
    this.el.adSlot.textContent = this.t('adSlot');

    this.renderTopSwitchers();
    this.renderModeState();
    this.renderBeads();
    this.renderBoard();
    this.renderModals();
  }

  renderTopSwitchers() {
    // 4종 원목판 선택 스와치
    this.el.woodSwatches.innerHTML = WOOD_TRAYS.map(
      (tr, idx) => `
      <button type="button" class="wood-chip ${idx === this.trayIdx ? 'active' : ''}" data-idx="${idx}">
        <span class="swatch-dot" style="background:${tr.swatch}"></span>
        <span>${tr.name[this.lang]}</span>
      </button>`
    ).join('');

    this.el.woodSwatches.querySelectorAll('.wood-chip').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.trayIdx = Number(btn.dataset.idx);
        this.audio.playWoodTick();
        this.renderAll();
      });
    });

    // 스테이지 선택 칩
    this.el.stageBar.innerHTML = PUZZLES.map(
      (pz, idx) => `
      <button type="button" class="stage-chip ${idx === this.stageIdx ? 'active' : ''}" data-idx="${idx}">
        ${pz.label[this.lang]}
      </button>`
    ).join('');

    this.el.stageBar.querySelectorAll('.stage-chip').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.stageIdx = Number(btn.dataset.idx);
        this.audio.playWoodTick();
        this.resetStage();
      });
    });
  }

  renderModeState() {
    this.el.btnPencil.classList.toggle('mode-active', this.placeMode);
    this.el.tipBar.textContent = this.placeMode ? this.t('tipPlace') : this.t('tipMark');
  }

  renderBeads() {
    // 실수할 때마다 오른쪽 구슬부터 원목 홈이 비어 보이도록 처리
    this.el.beadMasks.forEach((maskEl, idx) => {
      const lost = idx >= this.engine.lives;
      maskEl.classList.toggle('lost', lost);
    });
  }

  renderBoard() {
    const n = this.engine.size;
    const regions = this.engine.regions;
    this.el.boardGrid.style.gridTemplateColumns = `repeat(${n}, 1fr)`;
    this.el.boardGrid.style.gridTemplateRows = `repeat(${n}, 1fr)`;
    this.el.boardGrid.innerHTML = '';

    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const reg = regions[r][c];
        const pal = WOOD_PALETTE[reg % WOOD_PALETTE.length];
        const state = this.engine.grid[r][c];
        const isHint = this.hintCell && this.hintCell[0] === r && this.hintCell[1] === c;

        // 인접 같은 구역 여부 판별 (C 시안 특유의 이어진 원목 블록 형태 구현)
        const sameT = r > 0 && regions[r - 1][c] === reg;
        const sameB = r < n - 1 && regions[r + 1][c] === reg;
        const sameL = c > 0 && regions[r][c - 1] === reg;
        const sameR = c < n - 1 && regions[r][c + 1] === reg;

        const cellWrap = document.createElement('div');
        cellWrap.className = 'tile-slot';
        // 다른 구역과의 경계에는 원목 홈 간격(2.5px), 같은 구역끼리는 0.8px 미세 틈
        cellWrap.style.paddingTop = sameT ? '0.6px' : '2.8px';
        cellWrap.style.paddingBottom = sameB ? '0.6px' : '2.8px';
        cellWrap.style.paddingLeft = sameL ? '0.6px' : '2.8px';
        cellWrap.style.paddingRight = sameR ? '0.6px' : '2.8px';

        const tile = document.createElement('button');
        tile.type = 'button';
        tile.className = 'wood-tile';
        tile.style.setProperty('--tile-fill', pal.fill);
        tile.style.setProperty('--tile-edge', pal.edge);

        // 바깥쪽 모서리만 부드럽게 둥글리기 (10px), 연결된 안쪽은 단정하게 (2px)
        const rTL = !sameT && !sameL ? '10px' : '2px';
        const rTR = !sameT && !sameR ? '10px' : '2px';
        const rBR = !sameB && !sameR ? '10px' : '2px';
        const rBL = !sameB && !sameL ? '10px' : '2px';
        tile.style.borderRadius = `${rTL} ${rTR} ${rBR} ${rBL}`;

        if (isHint && state !== 2) tile.classList.add('hint-pulse');
        if (state === 2) tile.classList.add('has-acorn');

        // 색약 배려 음각 무늬 (빈 칸일 때)
        if (this.patternAid && state === 0) {
          tile.insertAdjacentHTML('beforeend', getCarvedPattern(reg));
        }

        if (state === 1) {
          tile.insertAdjacentHTML('beforeend', CARVED_X_SVG);
        } else if (state === 3) {
          const err = document.createElement('span');
          err.className = 'err-x';
          err.textContent = '×';
          tile.appendChild(err);
        } else if (state === 2) {
          const img = document.createElement('img');
          img.className = 'acorn-img';
          img.src = 'assets/acorn_token.png';
          img.alt = '도토리';
          tile.appendChild(img);
        }

        tile.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          this.onTileDown(r, c);
        });
        tile.addEventListener('pointerenter', () => {
          if (this.isDragging && !this.placeMode) {
            if (this.engine.setMark(r, c, this.dragTarget)) {
              this.audio.playWoodTick();
              this.renderBoard();
            }
          }
        });

        cellWrap.appendChild(tile);
        this.el.boardGrid.appendChild(cellWrap);
      }
    }
  }

  onTileDown(r, c) {
    if (this.engine.cleared || this.engine.gameOver) return;
    const key = `${r},${c}`;
    const now = Date.now();
    const isDouble = this.lastTap.key === key && now - this.lastTap.time < 340;
    this.lastTap = { key, time: now };

    if (this.placeMode || isDouble) {
      this.lastTap = { key: '', time: 0 };
      const res = this.engine.placeAcorn(r, c);
      if (res.ok) {
        this.hintCell = null;
        this.audio.playAcornPlace(res.combo);
        this.renderBoard();
        if (res.cleared) {
          setTimeout(() => {
            this.audio.playClear();
            this.renderModals();
          }, 420);
        }
      } else if (res.mistake) {
        this.audio.playWoodError();
        this.renderBeads();
        this.renderBoard();
        this.showToast(this.t(res.reason), true);
        if (res.gameOver) {
          setTimeout(() => this.renderModals(), 420);
        }
      }
    } else {
      const cur = this.engine.grid[r][c];
      if (cur === 2 || cur === 3) return;
      this.isDragging = true;
      this.dragTarget = cur === 1 ? 0 : 1;
      if (this.engine.setMark(r, c, this.dragTarget)) {
        this.audio.playWoodTick();
        this.renderBoard();
      }
    }
  }

  renderModals() {
    this.el.clearModal.classList.toggle('open', this.engine.cleared);
    if (this.engine.cleared) {
      this.el.clearTitle.textContent = this.t('clearTitle');
      this.el.clearSub.textContent = this.t('clearSub');
      this.el.btnNext.textContent = this.t('nextStage');
      this.el.btnReplay.textContent = this.t('replay');
    }

    this.el.overModal.classList.toggle('open', this.engine.gameOver);
    if (this.engine.gameOver) {
      this.el.overTitle.textContent = this.t('overTitle');
      this.el.overSub.textContent = this.t('overSub');
      this.el.btnRefill.textContent = this.t('refillAd');
      this.el.btnRetry.textContent = this.t('retry');
    }
  }

  openSettings() {
    this.renderSettings();
    this.el.settingsModal.classList.add('open');
  }

  renderSettings() {
    this.el.settingsTitle.textContent = this.t('settingsTitle');
    this.el.btnToggleSound.textContent = `${this.t('soundLabel')} : ${this.audio.enabled ? 'ON' : 'OFF'}`;
    this.el.btnTogglePattern.textContent = `${this.t('patternLabel')} : ${this.patternAid ? 'ON' : 'OFF'}`;
    this.el.btnToggleLang.textContent = `${this.t('langLabel')} : ${this.lang === 'ko' ? '한국어' : 'English'}`;
    this.el.btnCloseSettings.textContent = this.t('close');
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new DokuApp();
});
