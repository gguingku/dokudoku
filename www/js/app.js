// 도쿠도쿠(DokuDoku) v0.3 — 색상별 도토리 현황바 · 논리 설명 힌트 · 첫판 실시간 코치 · 다채로운 원목 효과음

import { WOOD_TRAYS, WOOD_PALETTE, PUZZLES, I18N } from './puzzles.js';
import { WoodAudio } from './audio.js';
import { DokuEngine } from './engine.js';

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

function buildCarvedXSvg(carveColor) {
  return `
  <svg class="carved-x" viewBox="0 0 40 40" aria-hidden="true">
    <g class="x-rim-light" transform="translate(1.2, 1.4)">
      <path d="M12.5 12.5L27.5 27.5M27.5 12.5L12.5 27.5" />
    </g>
    <g class="x-groove-outer" style="stroke:${carveColor}">
      <path d="M12.5 12.5L27.5 27.5M27.5 12.5L12.5 27.5" />
    </g>
    <g class="x-groove-deep" transform="translate(-0.5, -0.5)">
      <path d="M12.5 12.5L27.5 27.5M27.5 12.5L12.5 27.5" />
    </g>
  </svg>`;
}

// 미해결 색상 구역을 보여주는 파스텔 도토리 실루엣 SVG
function buildAcornSilhouette(fillColor, edgeColor) {
  return `
  <svg class="acorn-sil" viewBox="0 0 32 32" aria-hidden="true">
    <path d="M16 4c1 0 1.8.8 1.8 1.8V7c4.5.4 8 3 8 6.5 0 1-.8 1.5-1.8 1.5H8c-1 0-1.8-.5-1.8-1.5 0-3.5 3.5-6.1 8-6.5V5.8C14.2 4.8 15 4 16 4z" fill="${edgeColor}"/>
    <path d="M8.5 15.5h15c0 6.5-3.2 11.5-7.5 12.5-4.3-1-7.5-6-7.5-12.5z" fill="${fillColor}" stroke="${edgeColor}" stroke-width="1.2"/>
  </svg>`;
}

class DokuApp {
  constructor() {
    const navLang = (navigator.language || 'ko').toLowerCase();
    this.lang = navLang.startsWith('ko') ? 'ko' : 'en';
    this.trayIdx = 0;
    this.stageIdx = 0;
    this.placeMode = false;
    this.patternAid = false;

    this.seenStage4Intro = false;

    this.audio = new WoodAudio();
    this.engine = new DokuEngine(PUZZLES[this.stageIdx]);

    this.isDragging = false;
    this.dragTarget = 1;
    this.dragStreak = 0;
    this.lastTap = { key: '', time: 0 };
    this.hintCell = null;
    this.toastTimer = null;

    this.bindEls();
    this.bindEvents();
    this.renderAll();

    // 첫판 시작 시 친절한 1회 가이드 자동 표시
    this.openTutorial();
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
      regionBar: document.getElementById('regionBar'),
      boardGrid: document.getElementById('boardGrid'),
      beads: [
        document.getElementById('woodBead0'),
        document.getElementById('woodBead1'),
        document.getElementById('woodBead2'),
      ],
      btnBack: document.getElementById('btnBack'),
      btnPause: document.getElementById('btnPause'),
      btnPencil: document.getElementById('btnPencil'),
      btnUndo: document.getElementById('btnUndo'),
      btnHint: document.getElementById('btnHint'),
      toast: document.getElementById('toast'),
      coachBar: document.getElementById('coachBar'),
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
      btnToggleBgm: document.getElementById('btnToggleBgm'),
      btnTogglePattern: document.getElementById('btnTogglePattern'),
      btnToggleLang: document.getElementById('btnToggleLang'),
      btnGuideAgain: document.getElementById('btnGuideAgain'),
      btnCloseSettings: document.getElementById('btnCloseSettings'),

      guideModal: document.getElementById('guideModal'),
      guideTitle: document.getElementById('guideTitle'),
      guideBody: document.getElementById('guideBody'),
      btnGuideOk: document.getElementById('btnGuideOk'),
    };
  }

  bindEvents() {
    this.el.btnBack.addEventListener('click', () => {
      this.audio.playButtonClick();
      this.resetStage();
    });
    this.el.btnPause.addEventListener('click', () => {
      this.audio.playButtonClick();
      this.openSettings();
    });

    this.el.btnPencil.addEventListener('click', () => {
      this.placeMode = !this.placeMode;
      this.audio.playButtonClick();
      this.renderModeState();
      this.showToast(this.placeMode ? this.t('modeOn') : this.t('modeOff'));
    });

    this.el.btnUndo.addEventListener('click', () => {
      if (this.engine.undo()) {
        this.hintCell = null;
        this.audio.playUnmark();
        this.renderRegionBar();
        this.renderBoard();
        this.renderCoach();
      } else {
        this.audio.playButtonClick();
      }
    });

    this.el.btnHint.addEventListener('click', () => {
      if (this.engine.cleared || this.engine.gameOver) return;
      const hint = this.engine.getLogicalHint();
      if (hint) {
        this.hintCell = [hint.r, hint.c];
        this.audio.playHint();
        this.renderBoard();
        const colorName = WOOD_PALETTE[hint.region % WOOD_PALETTE.length].name[this.lang];
        const msg =
          hint.reason === 'single_row'
            ? this.t('hintRow')
            : hint.reason === 'single_col'
              ? this.t('hintCol')
              : this.t('hintRegion').replace('{color}', colorName);
        this.showToast(msg);
      }
    });

    this.el.btnNext.addEventListener('click', () => {
      this.audio.playButtonClick();
      this.switchStage((this.stageIdx + 1) % PUZZLES.length);
    });
    this.el.btnReplay.addEventListener('click', () => {
      this.audio.playButtonClick();
      this.resetStage();
    });
    this.el.btnRefill.addEventListener('click', () => {
      this.engine.refillLives();
      this.audio.playAcornPlace(3);
      this.renderAll();
    });
    this.el.btnRetry.addEventListener('click', () => {
      this.audio.playButtonClick();
      this.resetStage();
    });

    this.el.btnToggleSound.addEventListener('click', () => {
      this.audio.enabled = !this.audio.enabled;
      this.renderSettings();
    });
    this.el.btnToggleBgm.addEventListener('click', () => {
      this.audio.bgmEnabled = !this.audio.bgmEnabled;
      if (this.audio.bgmEnabled) this.audio.startBgmIfNeeded();
      else this.audio.stopBgm();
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
    this.el.btnGuideAgain.addEventListener('click', () => {
      this.el.settingsModal.classList.remove('open');
      this.openTutorial();
    });
    this.el.btnCloseSettings.addEventListener('click', () => {
      this.audio.playButtonClick();
      this.el.settingsModal.classList.remove('open');
    });
    this.el.settingsModal.addEventListener('click', (e) => {
      if (e.target === this.el.settingsModal) this.el.settingsModal.classList.remove('open');
    });

    this.el.btnGuideOk.addEventListener('click', () => {
      this.audio.playButtonClick();
      this.el.guideModal.classList.remove('open');
    });

    window.addEventListener('pointerup', () => {
      this.isDragging = false;
      this.dragStreak = 0;
    });
  }

  switchStage(idx) {
    this.stageIdx = idx;
    this.resetStage();
    if (PUZZLES[idx].isNew6x6 && !this.seenStage4Intro) {
      this.seenStage4Intro = true;
      this.openStage4Guide();
    }
  }

  resetStage() {
    this.hintCell = null;
    this.engine.load(PUZZLES[this.stageIdx]);
    this.renderAll();
  }

  openTutorial() {
    this.el.guideTitle.textContent = this.t('tutTitle');
    const items = this.t('tutItems');
    this.el.guideBody.innerHTML = `<ol class="guide-list">${items.map((txt) => `<li>${txt}</li>`).join('')}</ol>`;
    this.el.btnGuideOk.textContent = this.t('tutStart');
    this.el.guideModal.classList.add('open');
  }

  openStage4Guide() {
    this.el.guideTitle.textContent = this.t('stage4Title');
    this.el.guideBody.innerHTML = `<p class="guide-single">${this.t('stage4Desc')}</p>`;
    this.el.btnGuideOk.textContent = this.t('stage4Start');
    this.el.guideModal.classList.add('open');
  }

  showToast(msg, isErr = false) {
    clearTimeout(this.toastTimer);
    this.el.toast.textContent = msg;
    this.el.toast.classList.toggle('error', isErr);
    this.el.toast.classList.add('show');
    this.toastTimer = setTimeout(() => {
      this.el.toast.classList.remove('show');
    }, 2600);
  }

  renderAll() {
    const tray = WOOD_TRAYS[this.trayIdx];
    this.el.trayImg.src = tray.img;
    this.el.adSlot.textContent = this.t('adSlot');

    this.renderTopSwitchers();
    this.renderModeState();
    this.renderBeads();
    this.renderRegionBar();
    this.renderCoach();
    this.renderBoard();
    this.renderModals();
  }

  renderTopSwitchers() {
    this.el.woodSwatches.innerHTML = WOOD_TRAYS.map(
      (tr, idx) => `
      <button type="button" class="wood-chip ${idx === this.trayIdx ? 'active' : ''} ${!tr.ready ? 'soon' : ''}" data-idx="${idx}">
        <span class="swatch-dot" style="background:${tr.swatch}"></span>
        <span>${tr.name[this.lang]}</span>
      </button>`
    ).join('');

    this.el.woodSwatches.querySelectorAll('.wood-chip').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.idx);
        const tr = WOOD_TRAYS[idx];
        this.audio.playButtonClick();
        if (!tr.ready) {
          this.showToast(this.t('traySoon'));
          return;
        }
        this.trayIdx = idx;
        this.renderAll();
      });
    });

    this.el.stageBar.innerHTML = PUZZLES.map(
      (pz, idx) => `
      <button type="button" class="stage-chip ${idx === this.stageIdx ? 'active' : ''}" data-idx="${idx}">
        ${pz.label[this.lang]}
      </button>`
    ).join('');

    this.el.stageBar.querySelectorAll('.stage-chip').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.audio.playButtonClick();
        this.switchStage(Number(btn.dataset.idx));
      });
    });
  }

  // 색상별 도토리 배치 여부 현황바 (Meowdoku 상단 고양이 아이콘 줄과 동일한 직관적 안내)
  renderRegionBar() {
    const solved = this.engine.getSolvedRegionSet();
    let html = '';
    for (let reg = 0; reg < this.engine.size; reg++) {
      const pal = WOOD_PALETTE[reg % WOOD_PALETTE.length];
      const isDone = solved.has(reg);
      html += `
        <div class="reg-badge ${isDone ? 'solved' : ''}" title="${pal.name[this.lang]}">
          ${
            isDone
              ? `<img class="reg-acorn" src="assets/acorn_token.png" alt="" /><span class="reg-check" style="background:${pal.edge}">✓</span>`
              : buildAcornSilhouette(pal.fill, pal.edge)
          }
        </div>`;
    }
    this.el.regionBar.innerHTML = html;
  }

  // 1단계(4x4 입문) 실시간 단계별 코치 안내
  renderCoach() {
    const pz = PUZZLES[this.stageIdx];
    if (!pz.isTutorialStage || this.engine.cleared || this.engine.gameOver) {
      this.el.coachBar.classList.remove('visible');
      return;
    }
    const placed = this.engine.countPlaced();
    let xCount = 0;
    for (let r = 0; r < this.engine.size; r++) {
      for (let c = 0; c < this.engine.size; c++) {
        if (this.engine.grid[r][c] === 1) xCount++;
      }
    }
    if (placed === 0) {
      this.el.coachBar.textContent = this.t('coachStep1');
      this.el.coachBar.classList.add('visible');
    } else if (placed === 1 && xCount < 3) {
      this.el.coachBar.textContent = this.t('coachStep2');
      this.el.coachBar.classList.add('visible');
    } else if (placed === 1) {
      this.el.coachBar.textContent = this.t('coachStep3');
      this.el.coachBar.classList.add('visible');
    } else {
      this.el.coachBar.classList.remove('visible');
    }
  }

  renderModeState() {
    this.el.btnPencil.classList.toggle('mode-active', this.placeMode);
    this.el.tipBar.textContent = this.placeMode ? this.t('tipPlace') : this.t('tipMark');
  }

  renderBeads() {
    this.el.beads.forEach((beadEl, idx) => {
      beadEl.classList.toggle('gone', idx >= this.engine.lives);
    });
  }

  renderBoard() {
    const n = this.engine.size;
    const regions = this.engine.regions;
    const isTutFirst = PUZZLES[this.stageIdx].isTutorialStage && this.engine.countPlaced() === 0;

    this.el.boardGrid.style.gridTemplateColumns = `repeat(${n}, 1fr)`;
    this.el.boardGrid.style.gridTemplateRows = `repeat(${n}, 1fr)`;
    this.el.boardGrid.innerHTML = '';

    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const reg = regions[r][c];
        const pal = WOOD_PALETTE[reg % WOOD_PALETTE.length];
        const state = this.engine.grid[r][c];
        const isHint = (this.hintCell && this.hintCell[0] === r && this.hintCell[1] === c) || (isTutFirst && r === 0 && c === 1);

        const sameT = r > 0 && regions[r - 1][c] === reg;
        const sameB = r < n - 1 && regions[r + 1][c] === reg;
        const sameL = c > 0 && regions[r][c - 1] === reg;
        const sameR = c < n - 1 && regions[r][c + 1] === reg;

        const cellWrap = document.createElement('div');
        cellWrap.className = 'tile-slot';
        cellWrap.style.paddingTop = sameT ? '0.6px' : '2.8px';
        cellWrap.style.paddingBottom = sameB ? '0.6px' : '2.8px';
        cellWrap.style.paddingLeft = sameL ? '0.6px' : '2.8px';
        cellWrap.style.paddingRight = sameR ? '0.6px' : '2.8px';

        const tile = document.createElement('button');
        tile.type = 'button';
        tile.className = 'wood-tile';
        tile.style.setProperty('--tile-fill', pal.fill);
        tile.style.setProperty('--tile-edge', pal.edge);

        const rTL = !sameT && !sameL ? '10px' : '2px';
        const rTR = !sameT && !sameR ? '10px' : '2px';
        const rBR = !sameB && !sameR ? '10px' : '2px';
        const rBL = !sameB && !sameL ? '10px' : '2px';
        tile.style.borderRadius = `${rTL} ${rTR} ${rBR} ${rBL}`;

        if (isHint && state !== 2) tile.classList.add('hint-pulse');
        if (state === 2) tile.classList.add('has-acorn');

        if (this.patternAid && state === 0) {
          tile.insertAdjacentHTML('beforeend', getCarvedPattern(reg));
        }

        if (state === 1) {
          tile.insertAdjacentHTML('beforeend', buildCarvedXSvg(pal.carve));
        } else if (state === 3) {
          tile.insertAdjacentHTML('beforeend', buildCarvedXSvg('#B84B3C'));
          tile.lastElementChild.classList.add('is-error');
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
            const changed = this.engine.setMark(r, c, this.dragTarget);
            if (changed !== null) {
              if (changed === 1) {
                this.dragStreak++;
                this.audio.playWoodTick(this.dragStreak);
              } else {
                this.audio.playUnmark();
              }
              this.renderBoard();
              this.renderCoach();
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
        const words = this.t('comboWords');
        this.showToast(words[Math.min(res.combo - 1, words.length - 1)]);
        this.renderRegionBar();
        this.renderCoach();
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
      this.dragStreak = 0;
      this.dragTarget = cur === 1 ? 0 : 1;
      const changed = this.engine.setMark(r, c, this.dragTarget);
      if (changed !== null) {
        if (changed === 1) this.audio.playWoodTick(0);
        else this.audio.playUnmark();
        this.renderBoard();
        this.renderCoach();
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
    this.el.btnToggleBgm.textContent = `${this.t('bgmLabel')} : ${this.audio.bgmEnabled ? 'ON' : 'OFF'}`;
    this.el.btnTogglePattern.textContent = `${this.t('patternLabel')} : ${this.patternAid ? 'ON' : 'OFF'}`;
    this.el.btnToggleLang.textContent = `${this.t('langLabel')} : ${this.lang === 'ko' ? '한국어' : 'English'}`;
    this.el.btnGuideAgain.textContent = this.t('guideAgain');
    this.el.btnCloseSettings.textContent = this.t('close');
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new DokuApp();
});
