// 도쿠도쿠(DokuDoku) v0.5 — 50단계 진행도 자동 저장 · 레벨 선택기 · 5단계 선물 상자 · 8색 원목 대응

import { WOOD_TRAYS, WOOD_PALETTE, PUZZLES, I18N } from './puzzles.js';
import { WoodAudio } from './audio.js';
import { DokuEngine } from './engine.js';

const SAVE_KEY = 'dokudoku_v05_save';

function getCarvedPattern(regIdx) {
  const shapes = [
    '<circle cx="12" cy="12" r="3.2" />',
    '<path d="M12 7.5L16.5 12L12 16.5L7.5 12Z" />',
    '<path d="M8 14.5Q12 8.5 16 14.5" />',
    '<rect x="9" y="9" width="6" height="6" rx="1.2" />',
    '<path d="M12 7.5V16.5M7.5 12H16.5" />',
    '<circle cx="9.5" cy="12" r="1.5" /><circle cx="14.5" cy="12" r="1.5" />',
    '<path d="M8 15L12 8L16 15Z" />',
    '<path d="M8 9.5Q12 13 16 9.5M8 14.5Q12 18 16 14.5" />',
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
    this.clearedIds = new Set();
    this.seenSizes = new Set([4]);
    this.hints = 5;
    this.placeMode = false;
    this.patternAid = false;
    this.justLoaded = true;

    this.audio = new WoodAudio();
    this.loadProgress();
    this.engine = new DokuEngine(PUZZLES[this.stageIdx]);

    this.isDragging = false;
    this.dragTarget = 1;
    this.dragStreak = 0;
    this.lastTap = { key: '', time: 0 };
    this.hintCell = null;
    this.toastTimer = null;
    this.comboTimer = null;

    this.bindEls();
    this.bindEvents();
    this.renderAll();

    if (this.stageIdx === 0 && this.clearedIds.size === 0) {
      this.openTutorial();
    }
  }

  loadProgress() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return;
      const data = JSON.parse(raw);
      if (typeof data.stageIdx === 'number' && data.stageIdx >= 0 && data.stageIdx < PUZZLES.length) {
        this.stageIdx = data.stageIdx;
      }
      if (Array.isArray(data.clearedIds)) this.clearedIds = new Set(data.clearedIds);
      if (Array.isArray(data.seenSizes)) this.seenSizes = new Set(data.seenSizes);
      if (typeof data.hints === 'number') this.hints = data.hints;
      if (typeof data.lang === 'string') this.lang = data.lang;
      if (typeof data.sound === 'boolean') this.audio.enabled = data.sound;
      if (typeof data.bgm === 'boolean') this.audio.bgmEnabled = data.bgm;
      if (typeof data.patternAid === 'boolean') this.patternAid = data.patternAid;
    } catch {
      // 로컬 저장소 미지원 환경에서도 안전하게 기본값 사용
    }
  }

  saveProgress() {
    try {
      localStorage.setItem(
        SAVE_KEY,
        JSON.stringify({
          stageIdx: this.stageIdx,
          clearedIds: Array.from(this.clearedIds),
          seenSizes: Array.from(this.seenSizes),
          hints: this.hints,
          lang: this.lang,
          sound: this.audio.enabled,
          bgm: this.audio.bgmEnabled,
          patternAid: this.patternAid,
        })
      );
    } catch {
      // 무시
    }
  }

  t(key) {
    return I18N[this.lang][key];
  }

  bindEls() {
    this.el = {
      stage: document.getElementById('gameStage'),
      trayImg: document.getElementById('trayImg'),
      woodSwatches: document.getElementById('woodSwatches'),
      btnLevelPicker: document.getElementById('btnLevelPicker'),
      regionBar: document.getElementById('regionBar'),
      boardGrid: document.getElementById('boardGrid'),
      fxLayer: document.getElementById('fxLayer'),
      comboBanner: document.getElementById('comboBanner'),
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
      hintBadge: document.getElementById('hintBadge'),
      toast: document.getElementById('toast'),
      coachBar: document.getElementById('coachBar'),
      tipBar: document.getElementById('tipBar'),
      adSlot: document.getElementById('adSlot'),

      clearModal: document.getElementById('clearModal'),
      clearTitle: document.getElementById('clearTitle'),
      clearSub: document.getElementById('clearSub'),
      giftBadge: document.getElementById('giftBadge'),
      btnDoubleGift: document.getElementById('btnDoubleGift'),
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

      levelModal: document.getElementById('levelModal'),
      levelPickerTitle: document.getElementById('levelPickerTitle'),
      levelClearedCount: document.getElementById('levelClearedCount'),
      levelGrid: document.getElementById('levelGrid'),
      btnCloseLevel: document.getElementById('btnCloseLevel'),
    };
  }

  bindEvents() {
    this.el.btnLevelPicker.addEventListener('click', () => {
      this.audio.playButtonClick();
      this.openLevelPicker();
    });
    this.el.btnCloseLevel.addEventListener('click', () => {
      this.audio.playButtonClick();
      this.el.levelModal.classList.remove('open');
    });
    this.el.levelModal.addEventListener('click', (e) => {
      if (e.target === this.el.levelModal) this.el.levelModal.classList.remove('open');
    });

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
      if (this.hints <= 0) {
        this.audio.playWoodError();
        this.showToast(this.t('noHints'), true);
        return;
      }
      const hint = this.engine.getLogicalHint();
      if (hint) {
        this.hints -= 1;
        this.saveProgress();
        this.hintCell = [hint.r, hint.c];
        this.audio.playHint();
        this.renderHintBadge();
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

    this.el.btnDoubleGift.addEventListener('click', () => {
      this.hints += 4;
      this.saveProgress();
      this.audio.playClear();
      this.goNextStage();
    });

    this.el.btnNext.addEventListener('click', () => {
      const stageId = PUZZLES[this.stageIdx].id;
      if (stageId % 5 === 0) {
        this.hints += 2;
        this.saveProgress();
      }
      this.audio.playButtonClick();
      this.goNextStage();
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
      this.saveProgress();
      this.renderSettings();
    });
    this.el.btnToggleBgm.addEventListener('click', () => {
      this.audio.bgmEnabled = !this.audio.bgmEnabled;
      if (this.audio.bgmEnabled) this.audio.startBgmIfNeeded();
      else this.audio.stopBgm();
      this.saveProgress();
      this.renderSettings();
    });
    this.el.btnTogglePattern.addEventListener('click', () => {
      this.patternAid = !this.patternAid;
      this.saveProgress();
      this.renderSettings();
      this.renderBoard();
    });
    this.el.btnToggleLang.addEventListener('click', () => {
      this.lang = this.lang === 'ko' ? 'en' : 'ko';
      this.saveProgress();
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
      this.audio.playBoardReveal();
      this.el.guideModal.classList.remove('open');
    });

    // 모바일(아이폰·안드로이드) 손가락 드래그로 음각 X 긋기 완벽 지원
    this.el.boardGrid.addEventListener('pointermove', (e) => {
      if (!this.isDragging || this.placeMode) return;
      const target = document.elementFromPoint(e.clientX, e.clientY);
      const tile = target && target.closest ? target.closest('.wood-tile') : null;
      if (!tile || !tile.dataset.r) return;
      const r = Number(tile.dataset.r);
      const c = Number(tile.dataset.c);
      const res = this.engine.setMark(r, c, this.dragTarget);
      if (res !== null) {
        if (res.next === 1) {
          this.dragStreak++;
          this.audio.playWoodTick(this.dragStreak);
          if (res.lineClear) {
            this.audio.playLineClear();
            this.spawnCellFx(r, c, this.t('clearWord'), false);
          }
        } else {
          this.audio.playUnmark();
        }
        this.renderBoard();
        this.renderCoach();
      }
    });

    window.addEventListener('pointerup', () => {
      this.isDragging = false;
      this.dragStreak = 0;
    });
    window.addEventListener('pointercancel', () => {
      this.isDragging = false;
      this.dragStreak = 0;
    });
  }

  goNextStage() {
    const nextIdx = this.stageIdx + 1 < PUZZLES.length ? this.stageIdx + 1 : 0;
    this.switchStage(nextIdx);
  }

  switchStage(idx) {
    this.stageIdx = idx;
    this.saveProgress();
    this.resetStage();
    const sz = PUZZLES[idx].size;
    if (sz >= 6 && !this.seenSizes.has(sz)) {
      this.seenSizes.add(sz);
      this.saveProgress();
      this.openNewSizeGuide(sz);
    }
  }

  resetStage() {
    this.hintCell = null;
    this.justLoaded = true;
    this.engine.load(PUZZLES[this.stageIdx]);
    this.audio.playBoardReveal();
    this.renderAll();
  }

  openTutorial() {
    this.el.guideTitle.textContent = this.t('tutTitle');
    const items = this.t('tutItems');
    this.el.guideBody.innerHTML = `<ol class="guide-list">${items.map((txt) => `<li>${txt}</li>`).join('')}</ol>`;
    this.el.btnGuideOk.textContent = this.t('tutStart');
    this.el.guideModal.classList.add('open');
  }

  openNewSizeGuide(sz) {
    this.el.guideTitle.textContent = this.t('newSizeTitle').replaceAll('{sz}', sz);
    this.el.guideBody.innerHTML = `<p class="guide-single">${this.t('newSizeDesc').replaceAll('{sz}', sz)}</p>`;
    this.el.btnGuideOk.textContent = this.t('newSizeStart').replaceAll('{sz}', sz);
    this.el.guideModal.classList.add('open');
  }

  openLevelPicker() {
    this.el.levelPickerTitle.textContent = this.t('levelPickerTitle');
    this.el.levelClearedCount.textContent = this.t('levelClearedCount').replace('{done}', this.clearedIds.size);
    this.el.btnCloseLevel.textContent = this.t('close');

    this.el.levelGrid.innerHTML = PUZZLES.map((pz, idx) => {
      const done = this.clearedIds.has(pz.id);
      const cur = idx === this.stageIdx;
      const isGift = pz.id % 5 === 0;
      return `
        <button type="button" class="lv-cell ${done ? 'done' : ''} ${cur ? 'current' : ''}" data-idx="${idx}">
          <span class="lv-num">${pz.id}</span>
          <span class="lv-sz">${pz.size}×${pz.size}${isGift ? ' 🎁' : ''}</span>
        </button>`;
    }).join('');

    this.el.levelGrid.querySelectorAll('.lv-cell').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.audio.playButtonClick();
        this.el.levelModal.classList.remove('open');
        this.switchStage(Number(btn.dataset.idx));
      });
    });

    this.el.levelModal.classList.add('open');
  }

  showToast(msg, isErr = false) {
    clearTimeout(this.toastTimer);
    this.el.toast.textContent = msg;
    this.el.toast.classList.toggle('error', isErr);
    this.el.toast.classList.add('show');
    this.toastTimer = setTimeout(() => {
      this.el.toast.classList.remove('show');
    }, 2500);
  }

  showComboBanner(text, isMilestone = false) {
    clearTimeout(this.comboTimer);
    this.el.comboBanner.textContent = text;
    this.el.comboBanner.classList.toggle('milestone', isMilestone);
    this.el.comboBanner.classList.remove('pop');
    void this.el.comboBanner.offsetWidth;
    this.el.comboBanner.classList.add('pop');
    this.comboTimer = setTimeout(() => {
      this.el.comboBanner.classList.remove('pop');
    }, 1350);
  }

  spawnCellFx(r, c, labelText = '', burstParticles = false) {
    const n = this.engine.size;
    const xPct = ((c + 0.5) / n) * 100;
    const yPct = ((r + 0.5) / n) * 100;

    if (labelText) {
      const tag = document.createElement('span');
      tag.className = labelText.includes('Clear') ? 'fx-float fx-clear' : 'fx-float fx-score';
      tag.textContent = labelText;
      tag.style.left = `${xPct}%`;
      tag.style.top = `${yPct}%`;
      this.el.fxLayer.appendChild(tag);
      setTimeout(() => tag.remove(), 900);
    }

    if (burstParticles) {
      const colors = ['#E8B064', '#D97A54', '#9CB88D', '#F3D68D', '#E49DA4'];
      for (let i = 0; i < 12; i++) {
        const p = document.createElement('span');
        p.className = 'fx-particle';
        const ang = (Math.PI * 2 * i) / 12 + (Math.random() - 0.5) * 0.35;
        const dist = 22 + Math.random() * 26;
        p.style.left = `${xPct}%`;
        p.style.top = `${yPct}%`;
        p.style.backgroundColor = colors[i % colors.length];
        p.style.setProperty('--dx', `${Math.cos(ang) * dist}px`);
        p.style.setProperty('--dy', `${Math.sin(ang) * dist}px`);
        this.el.fxLayer.appendChild(p);
        setTimeout(() => p.remove(), 700);
      }
    }
  }

  renderAll() {
    const tray = WOOD_TRAYS[this.trayIdx];
    this.el.trayImg.src = tray.img;
    this.el.adSlot.textContent = this.t('adSlot');

    this.renderTopSwitchers();
    this.renderModeState();
    this.renderHintBadge();
    this.renderBeads();
    this.renderRegionBar();
    this.renderCoach();
    this.renderBoard();
    this.justLoaded = false;
    this.renderModals();
  }

  renderHintBadge() {
    this.el.hintBadge.textContent = String(this.hints);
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

    const pz = PUZZLES[this.stageIdx];
    this.el.btnLevelPicker.textContent = `${this.t('levelLabel')
      .replace('{n}', pz.id)
      .replaceAll('{sz}', pz.size)} ▾`;
  }

  renderRegionBar() {
    const solved = this.engine.getSolvedRegionSet();
    const compact = this.engine.size >= 7;
    this.el.regionBar.classList.toggle('compact', compact);
    let html = '';
    for (let reg = 0; reg < this.engine.size; reg++) {
      const pal = WOOD_PALETTE[reg % WOOD_PALETTE.length];
      const isDone = solved.has(reg);
      html += `
        <div class="reg-badge ${isDone ? 'solved' : ''}" title="${pal.name[this.lang]}">
          ${
            isDone
              ? `<img class="reg-acorn" src="assets/acorn_token.png" alt="" /><span class="reg-check" style="background:${pal.deep}">✓</span>`
              : buildAcornSilhouette(pal.fill, pal.edge)
          }
        </div>`;
    }
    this.el.regionBar.innerHTML = html;
  }

  renderCoach() {
    if (this.stageIdx !== 0 || this.engine.cleared || this.engine.gameOver) {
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
    if (placed === 1 && xCount < 4) {
      this.el.coachBar.textContent = this.t('coachStep1');
      this.el.coachBar.classList.add('visible');
    } else if (placed === 1) {
      this.el.coachBar.textContent = this.t('coachStep2');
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
    const isDense = n >= 7;

    this.el.boardGrid.classList.toggle('dense-grid', isDense);
    this.el.boardGrid.style.gridTemplateColumns = `repeat(${n}, 1fr)`;
    this.el.boardGrid.style.gridTemplateRows = `repeat(${n}, 1fr)`;
    this.el.boardGrid.innerHTML = '';

    const outerPad = isDense ? '2.2px' : '3.2px';
    const innerPad = isDense ? '0.6px' : '0.8px';
    const outerRad = isDense ? '7px' : '10px';
    const innerRad = isDense ? '2px' : '3px';

    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const reg = regions[r][c];
        const pal = WOOD_PALETTE[reg % WOOD_PALETTE.length];
        const state = this.engine.grid[r][c];
        const isHint = this.hintCell && this.hintCell[0] === r && this.hintCell[1] === c;

        const sameT = r > 0 && regions[r - 1][c] === reg;
        const sameB = r < n - 1 && regions[r + 1][c] === reg;
        const sameL = c > 0 && regions[r][c - 1] === reg;
        const sameR = c < n - 1 && regions[r][c + 1] === reg;

        const cellWrap = document.createElement('div');
        cellWrap.className = 'tile-slot';
        cellWrap.style.paddingTop = sameT ? innerPad : outerPad;
        cellWrap.style.paddingBottom = sameB ? innerPad : outerPad;
        cellWrap.style.paddingLeft = sameL ? innerPad : outerPad;
        cellWrap.style.paddingRight = sameR ? innerPad : outerPad;

        const tile = document.createElement('button');
        tile.type = 'button';
        tile.className = 'wood-tile';
        tile.dataset.r = r;
        tile.dataset.c = c;
        if (this.justLoaded) {
          tile.classList.add('tile-intro');
          tile.style.animationDelay = `${(r + c) * (isDense ? 20 : 30)}ms`;
        }
        tile.style.setProperty('--tile-fill', pal.fill);
        tile.style.setProperty('--tile-edge', pal.edge);
        tile.style.setProperty('--tile-deep', pal.deep);

        const rTL = !sameT && !sameL ? outerRad : innerRad;
        const rTR = !sameT && !sameR ? outerRad : innerRad;
        const rBR = !sameB && !sameR ? outerRad : innerRad;
        const rBL = !sameB && !sameL ? outerRad : innerRad;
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
            const res = this.engine.setMark(r, c, this.dragTarget);
            if (res !== null) {
              if (res.next === 1) {
                this.dragStreak++;
                this.audio.playWoodTick(this.dragStreak);
                if (res.lineClear) {
                  this.audio.playLineClear();
                  this.spawnCellFx(r, c, this.t('clearWord'), false);
                }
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
        this.spawnCellFx(r, c, `+${res.gained}`, true);
        if (res.hitHalf) {
          this.showComboBanner(this.t('halfBanner'), true);
        } else {
          const words = this.t('comboWords');
          this.showComboBanner(words[Math.min(res.combo - 1, words.length - 1)], false);
        }
        if (res.lineClear) {
          setTimeout(() => {
            this.audio.playLineClear();
            this.spawnCellFx(r, c, this.t('clearWord'), false);
          }, 160);
        }
        this.renderRegionBar();
        this.renderCoach();
        this.renderBoard();
        if (res.cleared) {
          this.clearedIds.add(PUZZLES[this.stageIdx].id);
          this.saveProgress();
          setTimeout(() => {
            this.audio.playClear();
            this.renderModals();
          }, 520);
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
      const res = this.engine.setMark(r, c, this.dragTarget);
      if (res !== null) {
        if (res.next === 1) {
          this.audio.playWoodTick(0);
          if (res.lineClear) {
            this.audio.playLineClear();
            this.spawnCellFx(r, c, this.t('clearWord'), false);
          }
        } else {
          this.audio.playUnmark();
        }
        this.renderBoard();
        this.renderCoach();
      }
    }
  }

  renderModals() {
    this.el.clearModal.classList.toggle('open', this.engine.cleared);
    if (this.engine.cleared) {
      const pz = PUZZLES[this.stageIdx];
      const isLast = pz.id === PUZZLES.length;
      const isGift = pz.id % 5 === 0;
      this.el.clearTitle.textContent = isLast
        ? this.t('allClearTitle')
        : this.t('clearTitle').replace('{n}', pz.id);
      this.el.clearSub.textContent = isLast ? this.t('allClearSub') : this.t('clearSub');

      this.el.giftBadge.style.display = isGift ? 'inline-block' : 'none';
      this.el.btnDoubleGift.style.display = isGift ? 'block' : 'none';
      if (isGift) {
        this.el.giftBadge.textContent = this.t('giftBadge').replace('{n}', pz.id);
        this.el.btnDoubleGift.textContent = this.t('giftDouble');
        this.el.btnNext.textContent = this.t('giftClaim');
      } else {
        this.el.btnNext.textContent = this.t('nextStage');
      }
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
