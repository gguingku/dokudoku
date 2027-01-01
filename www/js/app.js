// 도쿠도쿠(DokuDoku) v1.0 300단계 · 나무 옹이 · 빈 판 · 빗자루/황금도토리 · 데일리 달력 · 공방 진열장 · 주간 리그

import {
  PUZZLES,
  TUTORIAL_PUZZLE,
  WOOD_PALETTE,
  ATELIER_TRAYS,
  ATELIER_TOKENS,
  WOOD_BADGES,
  MONTHLY_REWARDS,
  LEAGUES,
  CHAPTERS,
  I18N,
} from './puzzles.js';
import { WoodAudio } from './audio.js';
import { DokuEngine } from './engine.js';
import { CloudRanking, formatTimeMs } from './ranking.js';
import { getDailyPuzzleForDate } from './dailyPuzzles.js';
import { Reactions } from './reactions.js';
import { Foes, FOE_DEMOS, DEMO_ROPE } from './foes.js';
import { Codex } from './codex.js';
import { FilmMixin } from './film.js';
import { UpdateMixin } from './update.js';
import { playIntro } from './intro.js';

const SAVE_KEY = 'dokudoku_v055_clean_save';
const APP_VERSION = 'v0.9.5';
// 비공개 테스트 기간: 하단 배너 광고만 유지하고 전면/보상형 광고는 정식 출시 직전(false)까지 일시 중단
const CLOSED_TEST_BANNER_ONLY = false;
const REWARD_ADS = !CLOSED_TEST_BANNER_ONLY;

// 2026년 12월 1~18일(지난날 자동 완료 처리 대상)
const DEC_2026_GIFT_DAYS = Array.from({ length: 18 }, (_, i) => `2026-12-${String(i + 1).padStart(2, '0')}`);
const DEC_2026_GIFT_SET = new Set(DEC_2026_GIFT_DAYS);

// 14-7 스타일: 튀지 않으면서 색 구역을 명확히 구분해 주는 세련된 톤온톤 워터마크 패턴 10종
function getCarvedPattern(regIdx) {
  const shapes = [
    // 0: 쌍둥이 새싹 잎
    '<path d="M12 18V11M12 12C12 8.2 8.5 7 6.5 7.5C6.8 10.5 9 12.2 12 12ZM12 12C12 8.2 15.5 7 17.5 7.5C17.2 10.5 15 12.2 12 12Z" />',
    // 1: 3x3 미니 도트 격자
    '<circle cx="7.5" cy="7.5" r="1.4"/><circle cx="12" cy="7.5" r="1.4"/><circle cx="16.5" cy="7.5" r="1.4"/><circle cx="7.5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="16.5" cy="12" r="1.4"/><circle cx="7.5" cy="16.5" r="1.4"/><circle cx="12" cy="16.5" r="1.4"/><circle cx="16.5" cy="16.5" r="1.4"/>',
    // 2: 4잎 네잎꽃
    '<circle cx="12" cy="8.2" r="2.3"/><circle cx="15.8" cy="12" r="2.3"/><circle cx="12" cy="15.8" r="2.3"/><circle cx="8.2" cy="12" r="2.3"/>',
    // 3: 부드러운 2단 파도 물결
    '<path fill="none" stroke-width="2" d="M6.5 9.8Q9.2 7.2 12 9.8T17.5 9.8M6.5 14.8Q9.2 12.2 12 14.8T17.5 14.8" />',
    // 4: 미니 삼각형 4개 모자이크
    '<path d="M9 6.5L11.2 10.5H6.8Z M15 6.5L17.2 10.5H12.8Z M9 13.5L11.2 17.5H6.8Z M15 13.5L17.2 17.5H12.8Z" />',
    // 5: 부드러운 종 실루엣
    '<path d="M12 6.5C9.2 6.5 7.6 8.8 7.6 11.8V14.5L6.5 15.8H17.5L16.4 14.5V11.8C16.4 8.8 14.8 6.5 12 6.5ZM10.4 16.8A1.7 1.7 0 0 0 13.6 16.8Z" />',
    // 6: 숲속 풀잎 3가닥
    '<path fill="none" stroke-width="2" d="M8 17C8 12.5 6.8 9.5 6 8M12 17C12 12 12 8.5 12 7M16 17C16 12.5 17.2 9.5 18 8" />',
    // 7: 4각 별빛 다이아
    '<path d="M12 6.2L13.7 10.3L17.8 12L13.7 13.7L12 17.8L10.3 13.7L6.2 12L10.3 10.3Z" />',
    // 8: 미니 마름모 2x2
    '<path d="M9 6.8L11.2 9L9 11.2L6.8 9Z M15 6.8L17.2 9L15 11.2L12.8 9Z M9 12.8L11.2 15L9 17.2L6.8 15Z M15 12.8L17.2 15L15 17.2L12.8 15Z" />',
    // 9: 동심원 나무 나이테
    '<circle fill="none" stroke-width="1.9" cx="12" cy="12" r="5.6"/><circle cx="12" cy="12" r="2.2"/>',
  ];
  return `<svg class="carved-pat" viewBox="0 0 24 24" aria-hidden="true">${shapes[regIdx % shapes.length]}</svg>`;
}

// 나무 결에 자연스럽게 박힌 동심원 나무 옹이 SVG
const rockImg = (r, c) => `<img class="obs-rock" src="assets/obs/rock${((r * 5 + c * 3) % 3) + 1}.webp" alt="" />`;
const iceImg = (left) => `<img class="obs-ice" src="assets/obs/ice${left === 2 ? 1 : 2}.webp" alt="" />`;

function buildCompassSvg(dir, extraClass = '') {
  const deg = dir === 'R' ? 90 : dir === 'D' ? 180 : dir === 'L' ? 270 : 0;
  const shape = 'M18 4.5 L30 17.4 Q31.4 19.6 28.6 19.8 L23.2 19.8 L23.2 29 Q23.2 31.6 20.6 31.6 L15.4 31.6 Q12.8 31.6 12.8 29 L12.8 19.8 L7.4 19.8 Q4.6 19.6 6 17.4 Z';
  return `
  <svg class="compass-dial ${extraClass}" viewBox="0 0 36 36" aria-hidden="true">
    <g transform="rotate(${deg} 18 18)" stroke-linejoin="round">
      <path d="${shape}" fill="#FFF6E2" stroke="#FFF6E2" stroke-width="5"/>
      <path d="${shape}" fill="#8A5429" stroke="#6B3D1B" stroke-width="1.4"/>
      <path d="M18 8.2 L26.6 17.4 M18 8.2 L9.4 17.4" fill="none" stroke="#C48A52" stroke-width="1.6" stroke-linecap="round"/>
    </g>
  </svg>`;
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

// 장착한 나무 소품 말(도토리·숲속 버섯·가을 단풍·나무 솔방울)에 맞춰 상단 현황바 실루엣도 함께 변경!
function buildTokenSilhouette(tokenId, fillColor, edgeColor) {
  if (tokenId === 'mushroom') {
    return `
    <svg class="acorn-sil" viewBox="3 3 26 26" aria-hidden="true">
      <path d="M5 17c0-6.5 5-11 11-11s11 4.5 11 11c0 1.4-1 2.2-2.5 2.2h-17C6 19.2 5 18.4 5 17z" fill="${edgeColor}"/>
      <circle cx="12" cy="12" r="1.7" fill="${fillColor}" opacity="0.85"/>
      <circle cx="20" cy="11.5" r="1.5" fill="${fillColor}" opacity="0.85"/>
      <circle cx="16.5" cy="15.2" r="1.6" fill="${fillColor}" opacity="0.85"/>
      <path d="M12.2 19.2h7.6l1 6.8c.2 1.4-.9 2.5-2.3 2.5h-5c-1.4 0-2.5-1.1-2.3-2.5l1-6.8z" fill="${fillColor}" stroke="${edgeColor}" stroke-width="1.2"/>
    </svg>`;
  }
  if (tokenId === 'maple') {
    return `
    <svg class="acorn-sil" viewBox="3 3 26 26" aria-hidden="true">
      <path d="M16 4l2.8 6.2 6.2-1.8-2.4 5.6 5.2 2.6-5.8 3.2 1.2 4.2-5.8-1.4V28h-2.8v-5.4L8.8 24l1.2-4.2-5.8-3.2 5.2-2.6-2.4-5.6 6.2 1.8L16 4z" fill="${fillColor}" stroke="${edgeColor}" stroke-width="1.4" stroke-linejoin="round"/>
    </svg>`;
  }
  if (tokenId === 'pinecone') {
    return `
    <svg class="acorn-sil" viewBox="3 3 26 26" aria-hidden="true">
      <ellipse cx="16" cy="17" rx="9" ry="11" fill="${fillColor}" stroke="${edgeColor}" stroke-width="1.5"/>
      <path d="M10 13l6 4 6-4M9 18l7 4 7-4M11 23l5 3 5-3" fill="none" stroke="${edgeColor}" stroke-width="1.3" stroke-linecap="round"/>
      <rect x="14.5" y="4.5" width="3" height="3" rx="1" fill="${edgeColor}"/>
    </svg>`;
  }
  return `
  <svg class="acorn-sil" viewBox="3 3 26 26" aria-hidden="true">
    <path d="M16 4c1 0 1.8.8 1.8 1.8V7c4.5.4 8 3 8 6.5 0 1-.8 1.5-1.8 1.5H8c-1 0-1.8-.5-1.8-1.5 0-3.5 3.5-6.1 8-6.5V5.8C14.2 4.8 15 4 16 4z" fill="${edgeColor}"/>
    <path d="M8.5 15.5h15c0 6.5-3.2 11.5-7.5 12.5-4.3-1-7.5-6-7.5-12.5z" fill="${fillColor}" stroke="${edgeColor}" stroke-width="1.2"/>
  </svg>`;
}

function formatDateKey(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

const FIRST_8 = PUZZLES.find((p) => p.size >= 8)?.id ?? 999;
const FIRST_9 = PUZZLES.find((p) => p.size >= 9)?.id ?? 999;
function hashDateToStageIdx(dateKey) {
  let h = 2166136261;
  for (let i = 0; i < dateKey.length; i++) {
    h ^= dateKey.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  // 데일리 챌린지는 6x6~8x8 구간(15~199 인덱스)에서 날짜별로 전 세계 동일 배정
  return 15 + (Math.abs(h) % (PUZZLES.length - 15));
}

// 시험 앱(.test)에서만: 모든 단계·말·트레이를 열고, 랭킹에는 점수를 올리지 않는다
const TEST_ALL = ['appassets.androidplatform.net', 'localhost'].includes(location.hostname) && location.search.includes('all=1');
// 다른 사람이 지은 별명은 글자로만 보여준다 (태그로 해석되지 않게)
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);
// 정식 버전인가 (버전 이름에 -beta가 없고 시험 앱이 아님)
const IS_OFFICIAL = !APP_VERSION.includes('-') && !TEST_ALL;
const KEEP_ON_OFFICIAL = ['lang', 'sound', 'bgm', 'patternAid', 'hapticEnabled', 'rewardPopupEnabled', 'hasSetNickname'];

class DokuApp {
  constructor() {
    const navLang = (navigator.language || 'ko').toLowerCase();
    this.lang = navLang.startsWith('ko') ? 'ko' : 'en';
    this.stageIdx = 0;
    this.activeChapter = 0;
    this.dailyModeKey = null; // null이면 메인 300단계, 'YYYY-MM-DD'면 데일리 챌린지

    this.clearedIds = new Set();
    this.dailyCleared = new Set();
    this.seenKnotGuide = false;
    this.seenBlankGuide = false;
    this.seenTwinGuide = false;
    this.seenMossGuide = false;
    this.seenCompassGuide = false;
    this.seenRockGuide = false;
    this.seenIceGuide = false;
    this.seenSquirrelGuide = false;
    this.seenBalloons = false;
    this.seenRegionBarTip = false;
    this.seenSingleGlowTip = false;
    this.hasSetNickname = false;
    this.hasCompletedTutorial = false;
    this.tutorialMode = false;
    this.interactiveTutStep = 0; // 0: 꺼짐, 1: 주변 한 칸 X, 2: 가로·세로줄 X, 3: 첫 도토리 더블탭, 4: 남은 3개 직접 완성

    this.hints = 3;
    this.brooms = 3;
    this.goldAcorns = 1;
    this.shields = 1;
    this.weeklyStars = 0;
    this.winStreak = 0;
    this.stageStars = {};
    this.claimedChapterPerf = new Set();
    this.dailyStreakClaimed = new Set();
    this.dailyMissions = { date: '', flawless: false, combo3: false, claimedFlawless: false, claimedCombo3: false };
    this.demoTimer = null;

    this.placeMode = false;
    this.patternAid = true; // 옵션 B: 10색 음각 무늬 (설정에서 ON/OFF)
    this.hapticEnabled = true; // 옵션 C: 손끝 촉각 진동 (설정에서 ON/OFF)
    this.rewardPopupEnabled = true; // 옵션 D: 보상 획득 축하 팝업 (설정에서 ON/OFF)
    this.autoCrossEnabled = false; // 30단계 해금: 가로·세로 자동 × (기본 OFF, 최초 5판 무료)
    this.autoCrossUses = 5; // 남은 무료/충전 판수 (클리어 시 1차감, 0이면 광고 후 5판 충전)
    this.pendingAutoCrossRefill = false;
    this.autoWaveMap = new Map(); // 도미노 파도 자동 × 연출용 좌표 -> 거리 맵
    this.lastDailyInviteDate = ''; // 그날 첫 실행 시 데일리 초대 팝업 노출 기록 (YYYY-MM-DD)
    this.completedMonths = new Set(); // 완주한 월 기록 (예: '2026-12')
    this.lastDailyRewardGranted = false;
    this.selectedTray = 'birch';
    this.selectedToken = 'acorn';
    this.claimedRewards = new Set(['tray:birch', 'token:acorn']);
    this.claimedSpeedFirst = new Set(); // 각 판 최단시간 1등 최초 보상 1회 지급 기록
    this.earnedBadges = new Set(); // 공방 훈장 도장 12종 획득 기록
    this.goldenWaveTotal = 0;
    this.flawlessTotal = 0;
    this.speedRelayBest = 0;
    this.speedRelayWinsTotal = 0;
    this.speedMode = false;
    this.speedScore = 0;
    this.speedEndMs = 0;
    this.speedPoolIdx = 0;
    this.justPlacedKey = '';
    this.inspectItem = null;
    this.ambientSig = '';
    this.pendingReward = null;
    this.justLoaded = true;
    this.lastStreakBonus = false;
    this.activeRankTab = 'global';
    this.rankViewStageId = 1;
    this.challengeTargetMs = null; // 판별 최단시간 도전 시 상단 1위 목표 시간(ms)

    this.audio = introAudio || new WoodAudio();
    this.ranking = new CloudRanking();
    if (TEST_ALL) this.ranking.submitStageClear = async () => false;
    this.stageStartTime = Date.now();
    this.stageElapsedMs = 0;
    this.timerInterval = null;
    this.idleNudgeTimer = null;
    this.activeHintAction = null;
    this.activeRankTab = 'global';
    this.loadProgress();
    if (TEST_ALL) {
      for (const x of ATELIER_TOKENS) this.claimedRewards.add(`token:${x.id}`);
      for (const x of ATELIER_TRAYS) this.claimedRewards.add(`tray:${x.id}`);
      this.claimedRewards.add('feature:autoCross');
      this.hasCompletedTutorial = true;
      this.hasSetNickname = true;
      this.seenRegionBarTip = true;
    }
    this.ensureDecPastCleared();
    this.ensureDailyMissions();
    const shouldRunTutFirst = !this.hasCompletedTutorial && this.clearedIds.size === 0;
    if (shouldRunTutFirst) {
      this.tutorialMode = true;
      this.interactiveTutStep = 1;
    }
    this.engine = new DokuEngine(this.getCurrentPuzzle());

    this.isDragging = false;
    this.dragTarget = 1;
    this.dragStreak = 0;
    this.lastTap = { key: '', time: 0 };
    this.hintCell = null;
    this.toastTimer = null;
    this.comboTimer = null;

    this.bindEls();
    this.bindEvents();
    this.initCast();
    this.initFoes();
    this.initCodex();
    this.initUpdate();
    if (TEST_ALL) this.addStyleSwitch();
    this.startStageTimer();
    this.resetIdleNudge();
    this.renderAll();

    // v0.6.18: 첫 실행 시 전용 5×5 원목 튜토리얼 보드부터 자연스럽게 시작, 이후 오늘의 데일리 초대 확인
    if (!shouldRunTutFirst && !TEST_ALL) {
      this.maybeShowDailyInvite();
    }
    if (this.ranking.nickname) {
      // 재접속 시 서버에서 중복 닉네임으로 정리되었는지 확인 후 다시 입력 안내
      this.checkCloudNicknameOnLaunch();
    }
  }

  async checkCloudNicknameOnLaunch() {
    const needReprompt = await this.ranking.shouldRepromptNickname(this.clearedIds.size > 0);
    if (needReprompt) {
      this.hasSetNickname = false;
      this.saveProgress();
      this.openWelcomeNickname(true);
    }
  }

  getMaxUnlockedId() {
    if (TEST_ALL) return PUZZLES.length;
    let maxCleared = 0;
    for (const id of this.clearedIds) {
      if (id > maxCleared) maxCleared = id;
    }
    return Math.min(PUZZLES.length, maxCleared + 1);
  }

  isAutoCrossUnlocked() {
    return this.getMaxUnlockedId() >= 30 || this.clearedIds.size >= 30;
  }

  getCurrentPuzzle() {
    if (this.tutorialMode) {
      return TUTORIAL_PUZZLE;
    }
    if (this.dailyModeKey) {
      return getDailyPuzzleForDate(this.dailyModeKey);
    }
    const maxId = this.getMaxUnlockedId();
    if (this.stageIdx + 1 > maxId) {
      this.stageIdx = maxId - 1;
    }
    return PUZZLES[this.stageIdx];
  }

  loadProgress() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return;
      let d = JSON.parse(raw);
      // 시험 기간에 저장된 기록이면 정식 버전에서 딱 한 번 처음부터 시작한다 (언어·소리 같은 설정과 별명은 남긴다)
      const fromTest = IS_OFFICIAL && !(d.officialSave >= 1);
      if (fromTest) d = Object.fromEntries(KEEP_ON_OFFICIAL.filter((k) => k in d).map((k) => [k, d[k]]));
      // 정식 기록 표시는 시험판으로 열어도 잃지 않는다
      this.officialSave = IS_OFFICIAL || d.officialSave >= 1 ? 1 : 0;
      if (typeof d.stageIdx === 'number' && d.stageIdx >= 0 && d.stageIdx < PUZZLES.length) this.stageIdx = d.stageIdx;
      if (Array.isArray(d.clearedIds)) this.clearedIds = new Set(d.clearedIds);
      if (Array.isArray(d.dailyCleared)) this.dailyCleared = new Set(d.dailyCleared);
      if (typeof d.seenKnotGuide === 'boolean') this.seenKnotGuide = d.seenKnotGuide;
      if (typeof d.seenBlankGuide === 'boolean') this.seenBlankGuide = d.seenBlankGuide;
      if (typeof d.seenTwinGuide === 'boolean') this.seenTwinGuide = d.seenTwinGuide;
      if (typeof d.seenMossGuide === 'boolean') this.seenMossGuide = d.seenMossGuide;
      if (typeof d.seenCompassGuide === 'boolean') this.seenCompassGuide = d.seenCompassGuide;
      for (const k of ['seenRockGuide', 'seenIceGuide', 'seenSquirrelGuide']) if (typeof d[k] === 'boolean') this[k] = d[k];
      if (typeof d.seenBalloons === 'boolean') this.seenBalloons = d.seenBalloons;
      if (typeof d.seenRegionBarTip === 'boolean') this.seenRegionBarTip = d.seenRegionBarTip;
      if (typeof d.seenSingleGlowTip === 'boolean') this.seenSingleGlowTip = d.seenSingleGlowTip;
      if (typeof d.hasSetNickname === 'boolean') this.hasSetNickname = d.hasSetNickname;
      if (typeof d.hasCompletedTutorial === 'boolean') this.hasCompletedTutorial = d.hasCompletedTutorial;
      if (this.clearedIds.size > 0) this.hasCompletedTutorial = true;
      if (typeof d.hints === 'number') this.hints = d.hints;
      if (typeof d.brooms === 'number') this.brooms = d.brooms;
      if (typeof d.goldAcorns === 'number') this.goldAcorns = d.goldAcorns;
      if (typeof d.shields === 'number') this.shields = d.shields;
      else { this.hints = Math.min(this.hints, 3); this.goldAcorns = Math.min(this.goldAcorns, 1); }
      if (typeof d.weeklyStars === 'number') this.weeklyStars = d.weeklyStars;
      if (typeof d.winStreak === 'number') this.winStreak = d.winStreak;
      if (d.stageStars && typeof d.stageStars === 'object') this.stageStars = d.stageStars;
      if (Array.isArray(d.claimedChapterPerf)) this.claimedChapterPerf = new Set(d.claimedChapterPerf);
      if (Array.isArray(d.dailyStreakClaimed)) this.dailyStreakClaimed = new Set(d.dailyStreakClaimed);
      if (d.dailyMissions && typeof d.dailyMissions === 'object') this.dailyMissions = d.dailyMissions;
      if (typeof d.lang === 'string') this.lang = d.lang;
      if (typeof d.sound === 'boolean') this.audio.enabled = d.sound;
      if (typeof d.bgm === 'boolean') this.audio.bgmEnabled = d.bgm;
      if (typeof d.patternAid === 'boolean') this.patternAid = d.patternAid;
      if (typeof d.hapticEnabled === 'boolean') this.hapticEnabled = d.hapticEnabled;
      if (typeof d.rewardPopupEnabled === 'boolean') this.rewardPopupEnabled = d.rewardPopupEnabled;
      if (typeof d.autoCrossEnabled === 'boolean') this.autoCrossEnabled = d.autoCrossEnabled;
      if (typeof d.autoCrossUses === 'number') this.autoCrossUses = Math.max(0, d.autoCrossUses);
      if (typeof d.lastDailyInviteDate === 'string') this.lastDailyInviteDate = d.lastDailyInviteDate;
      if (Array.isArray(d.completedMonths)) this.completedMonths = new Set(d.completedMonths);
      if (typeof d.selectedTray === 'string') this.selectedTray = d.selectedTray;
      if (typeof d.selectedToken === 'string') this.selectedToken = d.selectedToken;
      if (Array.isArray(d.claimedRewards)) this.claimedRewards = new Set(d.claimedRewards);
      if (Array.isArray(d.claimedSpeedFirst)) this.claimedSpeedFirst = new Set(d.claimedSpeedFirst);
      if (Array.isArray(d.earnedBadges)) this.earnedBadges = new Set(d.earnedBadges);
      if (typeof d.goldenWaveTotal === 'number') this.goldenWaveTotal = d.goldenWaveTotal;
      if (typeof d.flawlessTotal === 'number') this.flawlessTotal = d.flawlessTotal;
      if (typeof d.speedRelayBest === 'number') this.speedRelayBest = d.speedRelayBest;
      if (typeof d.speedRelayWinsTotal === 'number') this.speedRelayWinsTotal = d.speedRelayWinsTotal;
      if (fromTest) this.saveProgress();
    } catch {
      // 기본값 사용
    }
  }

  saveProgress() {
    try {
      localStorage.setItem(
        SAVE_KEY,
        JSON.stringify({
          officialSave: IS_OFFICIAL ? 1 : this.officialSave || 0,
          stageIdx: this.stageIdx,
          clearedIds: Array.from(this.clearedIds),
          dailyCleared: Array.from(this.dailyCleared),
          seenKnotGuide: this.seenKnotGuide,
          seenBlankGuide: this.seenBlankGuide,
          seenTwinGuide: this.seenTwinGuide,
          seenMossGuide: this.seenMossGuide,
          seenCompassGuide: this.seenCompassGuide,
          seenRockGuide: this.seenRockGuide,
          seenIceGuide: this.seenIceGuide,
          seenSquirrelGuide: this.seenSquirrelGuide,
          seenBalloons: this.seenBalloons,
          seenRegionBarTip: this.seenRegionBarTip,
          seenSingleGlowTip: this.seenSingleGlowTip,
          hasSetNickname: this.hasSetNickname,
          hasCompletedTutorial: this.hasCompletedTutorial,
          hints: this.hints,
          brooms: this.brooms,
          goldAcorns: this.goldAcorns,
          shields: this.shields,
          weeklyStars: this.weeklyStars,
          winStreak: this.winStreak,
          stageStars: this.stageStars,
          claimedChapterPerf: Array.from(this.claimedChapterPerf),
          dailyStreakClaimed: Array.from(this.dailyStreakClaimed),
          dailyMissions: this.dailyMissions,
          lang: this.lang,
          sound: this.audio.enabled,
          bgm: this.audio.bgmEnabled,
          patternAid: this.patternAid,
          hapticEnabled: this.hapticEnabled,
          rewardPopupEnabled: this.rewardPopupEnabled,
          autoCrossEnabled: this.autoCrossEnabled,
          autoCrossUses: this.autoCrossUses,
          lastDailyInviteDate: this.lastDailyInviteDate,
          completedMonths: Array.from(this.completedMonths),
          selectedTray: this.selectedTray,
          selectedToken: this.selectedToken,
          claimedRewards: Array.from(this.claimedRewards),
          claimedSpeedFirst: Array.from(this.claimedSpeedFirst),
          earnedBadges: Array.from(this.earnedBadges),
          goldenWaveTotal: this.goldenWaveTotal,
          flawlessTotal: this.flawlessTotal,
          speedRelayBest: this.speedRelayBest,
          speedRelayWinsTotal: this.speedRelayWinsTotal,
        })
      );
    } catch {
      // 무시
    }
  }

  // 옵션 C: 안드로이드 네이티브 햅틱 진동 + 웹 폴백 (ON/OFF 지원)
  vibrate(kind = 'tap') {
    if (!this.hapticEnabled) return;
    try {
      if (window.AndroidHaptics && typeof window.AndroidHaptics.pulse === 'function') {
        window.AndroidHaptics.pulse(kind);
        return;
      }
      if (navigator.vibrate) {
        if (kind === 'place') navigator.vibrate(22);
        else if (kind === 'error') navigator.vibrate([35, 45, 55]);
        else if (kind === 'clear') navigator.vibrate([25, 40, 25, 40, 60]);
        else navigator.vibrate(10);
      }
    } catch {
      // 무시
    }
  }

  getHighestClearedStage() {
    let maxId = 0;
    for (const id of this.clearedIds) {
      if (id > maxId) maxId = id;
    }
    return Math.max(maxId, this.stageIdx);
  }

  isTrayUnlocked(tr) {
    if (TEST_ALL) return true;
    if (tr.comingSoon) return false;
    return this.getHighestClearedStage() >= (tr.unlockStage || 1);
  }

  ensureDecPastCleared() {
    // 2026년 12월은 1~18일 지난 날짜를 모두 자동 완료 처리해 남은 19~31일 도전만으로 눈사람 획득 가능
    const now = new Date();
    const todayKey = formatDateKey(now);
    if (todayKey >= '2026-12-19') {
      let changed = false;
      for (const dk of DEC_2026_GIFT_DAYS) {
        if (!this.dailyCleared.has(dk)) {
          this.dailyCleared.add(dk);
          changed = true;
        }
      }
      if (changed) this.saveProgress();
    }
  }

  ensureDailyMissions() {
    const todayKey = formatDateKey(new Date());
    if (!this.dailyMissions || this.dailyMissions.date !== todayKey) {
      this.dailyMissions = {
        date: todayKey,
        flawless: false,
        combo3: false,
        claimedFlawless: false,
        claimedCombo3: false,
      };
    }
  }

  getDailyStreak() {
    const d = new Date();
    const todayKey = formatDateKey(d);
    if (!this.dailyCleared.has(todayKey)) {
      d.setDate(d.getDate() - 1);
    }
    let streak = 0;
    while (streak < 60) {
      const k = formatDateKey(d);
      if (!this.dailyCleared.has(k)) break;
      streak++;
      d.setDate(d.getDate() - 1);
    }
    return streak;
  }

  getMissionHtml() {
    this.ensureDailyMissions();
    const m = this.dailyMissions;
    return `
      <div class="mission-box-title">${this.t('missionTitle')}</div>
      <div class="mission-row ${m.flawless ? 'done' : ''}">
        <span>${m.flawless ? '✅' : '▫️'} ${this.t('missionFlawless')}</span>
        <strong>${m.flawless ? (this.lang === 'ko' ? '완료' : 'Done') : '0/1'}</strong>
      </div>
      <div class="mission-row ${m.combo3 ? 'done' : ''}">
        <span>${m.combo3 ? '✅' : '▫️'} ${this.t('missionCombo3')}</span>
        <strong>${m.combo3 ? (this.lang === 'ko' ? '완료' : 'Done') : '0/1'}</strong>
      </div>`;
  }

  isTokenUnlocked(tk) {
    if (TEST_ALL) return true;
    if (tk.comingSoon) return false;
    // 그 달 달력을 모두 채우면 열리는 말 (monthGift: 다른 조건으로도 열리는 말)
    const giftMonth = tk.unlockMonth || tk.monthGift;
    if (giftMonth) {
      const mStr = String(giftMonth).padStart(2, '0');
      for (const ym of this.completedMonths) {
        if (ym.endsWith(`-${mStr}`)) return true;
      }
      if (tk.unlockMonth) return false;
    }
    if (tk.unlockDaily) {
      if (this.claimedRewards.has(`token:${tk.id}`)) return true;
      let realCount = 0;
      for (const dk of this.dailyCleared) {
        if (!DEC_2026_GIFT_SET.has(dk)) realCount++;
      }
      return realCount >= tk.unlockDaily;
    }
    if (tk.unlockStars) return this.weeklyStars >= tk.unlockStars;
    if (tk.unlockSpeedWins) return this.speedRelayWinsTotal >= tk.unlockSpeedWins;
    if (tk.unlockBadges) return this.earnedBadges.size >= tk.unlockBadges;
    return this.getHighestClearedStage() >= (tk.unlockStage || 1);
  }

  getMonthProgress(year, monthIdx) {
    const daysInMonth = new Date(year, monthIdx + 1, 0).getDate();
    const ym = `${year}-${String(monthIdx + 1).padStart(2, '0')}`;
    let done = 0;
    for (let d = 1; d <= daysInMonth; d++) {
      if (this.dailyCleared.has(`${ym}-${String(d).padStart(2, '0')}`)) done++;
    }
    return { done, total: daysInMonth, ym };
  }

  maybeShowDailyInvite() {
    const now = new Date();
    const todayKey = formatDateKey(now);
    if (this.dailyCleared.has(todayKey)) return;
    setTimeout(() => {
      if (this.el.welcomeModal?.classList.contains('open')) return;
      if (this.el.tutModal?.classList.contains('open')) return;
      if (this.el.guideModal?.classList.contains('open')) return;
      this.openDailyInviteModal(now);
      // 새 버전 카드가 먼저 나와 있으면 그 카드를 닫은 다음에 보여 준다
      if (this.el.updateModal?.classList.contains('open')) { this.el.dailyInviteModal.classList.remove('open'); this.inviteAfterUpdate = true; }
    }, 520);
  }

  openDailyInviteModal(now = new Date()) {
    if (!this.el.dailyInviteModal) return;
    const year = now.getFullYear();
    const month = now.getMonth();
    const day = now.getDate();
    const { done, total } = this.getMonthProgress(year, month);
    const mr = MONTHLY_REWARDS[month];
    const pct = Math.min(100, Math.round((done / total) * 100));

    this.el.dailyInviteBadge.textContent = this.t('dailyInviteBadge');
    this.el.dailyInviteDate.textContent = `${month + 1}.${String(day).padStart(2, '0')}`;
    this.el.dailyInviteTitle.textContent = this.t('dailyInviteTitle');
    this.el.dailyInviteSub.textContent = this.t('dailyInviteSub');
    this.el.dailyInviteReward.textContent = this.t('dailyInviteReward');
    this.el.dailyInviteMonthly.textContent = this.t('dailyInviteMonthly')
      .replace('{month}', month + 1)
      .replace('{icon}', mr.icon)
      .replace('{reward}', mr[this.lang])
      .replace('{done}', done)
      .replace('{total}', total);
    this.el.dailyInviteBar.style.width = `${pct}%`;

    const dStreak = this.getDailyStreak();
    if (this.el.dailyStreakPill) {
      if (dStreak >= 2) {
        this.el.dailyStreakPill.textContent = this.t('dailyStreakPill').replace('{days}', dStreak);
        this.el.dailyStreakPill.style.display = 'inline-block';
      } else {
        this.el.dailyStreakPill.style.display = 'none';
      }
    }
    if (this.el.dailyInviteMissions) {
      this.el.dailyInviteMissions.innerHTML = this.getMissionHtml();
      this.el.dailyInviteMissions.style.display = 'block';
    }

    this.el.btnDailyInviteGo.textContent = this.t('dailyInviteBtn');
    this.el.btnDailyInviteLater.textContent = this.t('dailyInviteLater');
    this.el.dailyInviteModal.classList.add('open');
  }

  getActiveTrayImg() {
    const tr = ATELIER_TRAYS.find((x) => x.id === this.selectedTray) || ATELIER_TRAYS[0];
    return tr.img;
  }

  getActiveTokenImg() {
    const tk = ATELIER_TOKENS.find((x) => x.id === this.selectedToken && x.img) || ATELIER_TOKENS[0];
    return tk.img;
  }

  t(key) {
    return I18N[this.lang][key];
  }

  bindEls() {
    this.el = {
      btnNavDaily: document.getElementById('btnNavDaily'),
      btnNavAtelier: document.getElementById('btnNavAtelier'),
      btnNavLeague: document.getElementById('btnNavLeague'),
      btnLevelPicker: document.getElementById('btnLevelPicker'),
      stageTimer: document.getElementById('stageTimer'),
      btnSpeedRelay: document.getElementById('btnSpeedRelay'),
      targetGoalPill: document.getElementById('targetGoalPill'),
      ambientLayer: document.getElementById('ambientLayer'),
      trayImg: document.getElementById('trayImg'),
      regionBar: document.getElementById('regionBar'),
      boardGrid: document.getElementById('boardGrid'),
      fxLayer: document.getElementById('fxLayer'),
      confettiLayer: document.getElementById('confettiLayer'),
      comboBanner: document.getElementById('comboBanner'),
      hintSpotlight: document.getElementById('hintSpotlight'),
      hintMascot: document.getElementById('hintMascot'),
      hintBubble: document.getElementById('hintBubble'),
      btnHintApply: document.getElementById('btnHintApply'),
      btnHintCancel: document.getElementById('btnHintCancel'),
      beads: [
        document.getElementById('woodBead0'),
        document.getElementById('woodBead1'),
        document.getElementById('woodBead2'),
      ],
      btnBack: document.getElementById('btnBack'),
      btnPause: document.getElementById('btnPause'),
      btnUndo: document.getElementById('btnUndo'),
      btnHint: document.getElementById('btnHint'),
      hintBadge: document.getElementById('hintBadge'),
      goldBadge: document.getElementById('goldBadge'),
      btnGold: document.getElementById('btnGold'),
      viewport: document.getElementById('viewport'),
      lblNavDaily: document.getElementById('lblNavDaily'),
      lblNavAtelier: document.getElementById('lblNavAtelier'),
      lblNavLeague: document.getElementById('lblNavLeague'),
      tutModal: document.getElementById('tutModal'),
      tutStepPills: document.getElementById('tutStepPills'),
      tutModalTitle: document.getElementById('tutModalTitle'),
      tutModalDesc: document.getElementById('tutModalDesc'),
      tutStageBox: document.getElementById('tutStageBox'),
      btnTutNext: document.getElementById('btnTutNext'),
      btnTutSkip: document.getElementById('btnTutSkip'),
      toast: document.getElementById('toast'),
      coachBar: document.getElementById('coachBar'),
      tipBar: document.getElementById('tipBar'),
      adSlot: document.getElementById('adSlot'),

      clearModal: document.getElementById('clearModal'),
      clearMascot: document.getElementById('clearMascot'),
      clearTitle: document.getElementById('clearTitle'),
      clearSub: document.getElementById('clearSub'),
      dailySpeedPill: document.getElementById('dailySpeedPill'),
      missionClearBox: document.getElementById('missionClearBox'),
      giftBadge: document.getElementById('giftBadge'),
      streakBadge: document.getElementById('streakBadge'),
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
      btnToggleHaptic: document.getElementById('btnToggleHaptic'),
      btnToggleAutoCross: document.getElementById('btnToggleAutoCross'),
      btnToggleRewardPop: document.getElementById('btnToggleRewardPop'),
      btnToggleLang: document.getElementById('btnToggleLang'),
      btnGuideAgain: document.getElementById('btnGuideAgain'),
      btnAdPrivacy: document.getElementById('btnAdPrivacy'),
      lnkPrivacy: document.getElementById('lnkPrivacy'),
      btnCloseSettings: document.getElementById('btnCloseSettings'),

      rewardModal: document.getElementById('rewardModal'),
      rewardPreviewImg: document.getElementById('rewardPreviewImg'),
      rewardDemoBox: document.getElementById('rewardDemoBox'),
      rewardTitle: document.getElementById('rewardTitle'),
      rewardSub: document.getElementById('rewardSub'),
      btnRewardEquip: document.getElementById('btnRewardEquip'),
      btnRewardLater: document.getElementById('btnRewardLater'),

      guideModal: document.getElementById('guideModal'),
      guideTitle: document.getElementById('guideTitle'),
      guideBody: document.getElementById('guideBody'),
      btnGuideOk: document.getElementById('btnGuideOk'),

      welcomeModal: document.getElementById('welcomeModal'),
      welcomeTitle: document.getElementById('welcomeTitle'),
      welcomeSub: document.getElementById('welcomeSub'),
      welcomeNickInput: document.getElementById('welcomeNickInput'),
      btnWelcomeStart: document.getElementById('btnWelcomeStart'),

      dailyInviteModal: document.getElementById('dailyInviteModal'),
      dailyInviteBadge: document.getElementById('dailyInviteBadge'),
      dailyInviteDate: document.getElementById('dailyInviteDate'),
      dailyInviteTitle: document.getElementById('dailyInviteTitle'),
      dailyInviteSub: document.getElementById('dailyInviteSub'),
      dailyInviteReward: document.getElementById('dailyInviteReward'),
      dailyInviteMonthly: document.getElementById('dailyInviteMonthly'),
      dailyInviteBar: document.getElementById('dailyInviteBar'),
      dailyStreakPill: document.getElementById('dailyStreakPill'),
      dailyInviteMissions: document.getElementById('dailyInviteMissions'),
      btnDailyInviteGo: document.getElementById('btnDailyInviteGo'),
      btnDailyInviteLater: document.getElementById('btnDailyInviteLater'),

      confirmModal: document.getElementById('confirmModal'),
      confirmTitle: document.getElementById('confirmTitle'),
      confirmBody: document.getElementById('confirmBody'),
      btnConfirmOk: document.getElementById('btnConfirmOk'),
      btnConfirmCancel: document.getElementById('btnConfirmCancel'),

      levelModal: document.getElementById('levelModal'),
      levelPickerTitle: document.getElementById('levelPickerTitle'),
      levelClearedCount: document.getElementById('levelClearedCount'),
      chapterStarBar: document.getElementById('chapterStarBar'),
      chapterTabs: document.getElementById('chapterTabs'),
      levelGrid: document.getElementById('levelGrid'),
      btnCloseLevel: document.getElementById('btnCloseLevel'),

      metaModal: document.getElementById('metaModal'),
      metaTitle: document.getElementById('metaTitle'),
      metaBody: document.getElementById('metaBody'),
      myRankSticky: document.getElementById('myRankSticky'),
      btnCloseMeta: document.getElementById('btnCloseMeta'),

      inspectModal: document.getElementById('inspectModal'),
      inspectHeroImg: document.getElementById('inspectHeroImg'),
      inspectHeroEmoji: document.getElementById('inspectHeroEmoji'),
      inspectStatusPill: document.getElementById('inspectStatusPill'),
      inspectTitle: document.getElementById('inspectTitle'),
      inspectCond: document.getElementById('inspectCond'),
      inspectDesc: document.getElementById('inspectDesc'),
      btnInspectEquip: document.getElementById('btnInspectEquip'),
      btnInspectClose: document.getElementById('btnInspectClose'),

      speedModal: document.getElementById('speedModal'),
      speedModalTitle: document.getElementById('speedModalTitle'),
      speedModalSub: document.getElementById('speedModalSub'),
      speedRewardBadge: document.getElementById('speedRewardBadge'),
      btnSpeedRetry: document.getElementById('btnSpeedRetry'),
      btnSpeedBack: document.getElementById('btnSpeedBack'),
    };
  }

  bindEvents() {
    this.el.btnNavDaily.addEventListener('click', () => {
      this.audio.playButtonClick();
      this.openDailyCalendar();
    });
    this.el.btnNavAtelier.addEventListener('click', () => {
      this.audio.playButtonClick();
      this.openAtelier();
    });
    this.el.btnNavLeague.addEventListener('click', () => {
      this.audio.playButtonClick();
      this.openLeague();
    });
    this.el.btnLevelPicker.addEventListener('click', () => {
      this.audio.playButtonClick();
      this.openLevelPicker();
    });
    if (this.el.btnSpeedRelay) {
      this.el.btnSpeedRelay.addEventListener('click', () => {
        this.audio.playBoardReveal();
        if (this.tutorialMode) {
          this.finishTutorialMode();
        } else if (this.speedMode) {
          this.exitSpeedRelay();
        } else {
          this.startSpeedRelay();
        }
      });
    }
    if (this.el.btnInspectClose) {
      this.el.btnInspectClose.addEventListener('click', () => {
        this.audio.playButtonClick();
        this.el.inspectModal.classList.remove('open');
      });
    }
    if (this.el.inspectModal) {
      this.el.inspectModal.addEventListener('click', (e) => {
        if (e.target === this.el.inspectModal) this.el.inspectModal.classList.remove('open');
      });
    }
    if (this.el.btnInspectEquip) {
      this.el.btnInspectEquip.addEventListener('click', () => {
        if (!this.inspectItem) return;
        const { kind, id } = this.inspectItem;
        if (kind === 'tray') {
          this.selectedTray = id;
          const tr = ATELIER_TRAYS.find((x) => x.id === id);
          if (tr) this.showToast(this.t('equippedToast').replace('{name}', tr.name[this.lang]));
        } else if (kind === 'token') {
          this.selectedToken = id;
          const tk = ATELIER_TOKENS.find((x) => x.id === id);
          if (tk) this.showToast(this.t('equippedToast').replace('{name}', tk.name[this.lang]));
        }
        this.audio.playAcornPlace(2);
        this.vibrate('place');
        this.saveProgress();
        this.el.inspectModal.classList.remove('open');
        this.renderAll();
        if (this.el.metaModal.classList.contains('open')) this.openAtelier();
      });
    }
    if (this.el.btnSpeedRetry) {
      this.el.btnSpeedRetry.addEventListener('click', () => {
        this.audio.playBoardReveal();
        this.el.speedModal.classList.remove('open');
        this.startSpeedRelay();
      });
    }
    if (this.el.btnSpeedBack) {
      this.el.btnSpeedBack.addEventListener('click', () => {
        this.audio.playButtonClick();
        this.el.speedModal.classList.remove('open');
        this.exitSpeedRelay();
      });
    }

    this.el.btnCloseLevel.addEventListener('click', () => {
      this.audio.playButtonClick();
      this.el.levelModal.classList.remove('open');
    });
    this.el.levelModal.addEventListener('click', (e) => {
      if (e.target === this.el.levelModal) this.el.levelModal.classList.remove('open');
    });

    this.el.btnCloseMeta.addEventListener('click', () => {
      this.audio.playButtonClick();
      this.el.metaModal.classList.remove('open');
    });
    this.el.metaModal.addEventListener('click', (e) => {
      if (e.target === this.el.metaModal) this.el.metaModal.classList.remove('open');
    });

    this.el.btnBack.addEventListener('click', () => {
      this.audio.playButtonClick();
      this.resetStage();
    });
    this.el.btnPause.addEventListener('click', () => {
      this.audio.playButtonClick();
      this.openSettings();
    });

    this.el.btnUndo.addEventListener('click', () => {
      if (this.engine.undo()) {
        this.hintCell = null;
        this.audio.sfx('undo');
        const before = this.cast.actors.size;
        this.renderRegionBar();
        this.renderBoard();
        this.renderCoach();
        if (this.cast.actors.size < before) this.onCastUndo();
      } else {
        this.audio.playButtonClick();
      }
    });

    this.pendingConfirmOk = null;
    if (this.el.btnConfirmOk) {
      this.el.btnConfirmOk.addEventListener('click', () => {
        this.audio.playButtonClick();
        const fn = this.pendingConfirmOk;
        this.pendingConfirmOk = null;
        this.el.confirmModal.classList.remove('open');
        if (typeof fn === 'function') fn();
      });
    }
    if (this.el.btnConfirmCancel) {
      this.el.btnConfirmCancel.addEventListener('click', () => {
        this.audio.playButtonClick();
        this.pendingConfirmOk = null;
        this.el.confirmModal.classList.remove('open');
      });
    }

    this.el.btnHint.addEventListener('click', () => {
      if (this.engine.cleared || this.engine.gameOver) return;
      this.resetIdleNudge();
      if (this.hints <= 0) {
        this.audio.playButtonClick();
        this.openWoodConfirm(this.t('adRefillHint'), () => {
          this.requestRewardedAd('refill_hint', () => {
            this.hints += 2;
            this.saveProgress();
            this.renderItemBadges();
            this.audio.playClear();
            this.showToast(this.t('adRefillDone'));
          });
        }, true);
        return;
      }
      this.openSpotlightHint();
    });

    this.el.btnHintApply.addEventListener('click', () => {
      this.applySpotlightHint();
    });
    this.el.btnHintCancel.addEventListener('click', () => {
      this.audio.playButtonClick();
      this.closeSpotlightHint();
    });

    // 하단 빗자루 기능 제거 (v0.6.0) — 3버튼 균형 레이아웃 유지
    if (this.el.btnTutNext) {
      this.el.btnTutNext.addEventListener('click', () => {
        this.audio.playButtonClick();
        if (this.practiceTutStep < 3) {
          this.practiceTutStep += 1;
          this.renderPracticeTutorial();
        } else {
          this.closePracticeTutorial();
        }
      });
    }
    if (this.el.btnTutSkip) {
      this.el.btnTutSkip.addEventListener('click', () => {
        this.audio.playButtonClick();
        this.closePracticeTutorial();
      });
    }

    // 황금 도토리 아이템 (확실한 정답 1개 바로 배치 · 0개면 보상형 광고로 무료 충전)
    this.el.btnGold.addEventListener('click', () => {
      if (this.engine.cleared || this.engine.gameOver) return;
      this.resetIdleNudge();
      if (this.goldAcorns <= 0) {
        this.audio.playButtonClick();
        this.openWoodConfirm(this.t('adRefillGold'), () => {
          this.requestRewardedAd('refill_gold', () => {
            this.goldAcorns += 1;
            this.saveProgress();
            this.renderItemBadges();
            this.audio.playClear();
            this.showToast(this.t('adRefillDone'));
          });
        }, true);
        return;
      }
      const hint = this.engine.getLogicalHint();
      if (!hint) return;
      this.goldAcorns -= 1;
      this.saveProgress();
      this.renderItemBadges();
      this.showToast(this.t('goldUsed'));
      this.executePlaceAcorn(hint.r, hint.c);
    });

    this.el.btnDoubleGift.addEventListener('click', () => {
      this.requestRewardedAd('double_gift', () => {
        this.hints += 3;
        this.goldAcorns += 1;
        this.saveProgress();
        this.audio.playClear();
        this.goAfterClear();
      });
    });

    this.el.btnNext.addEventListener('click', () => {
      if (this.tutorialMode) {
        this.audio.playButtonClick();
        this.finishTutorialMode();
        return;
      }
      const stageId = !this.dailyModeKey ? PUZZLES[this.stageIdx].id : 0;
      if (stageId > 0 && stageId % 5 === 0) {
        this.hints += 1;
        this.saveProgress();
      }
      this.audio.playButtonClick();
      // 전면 광고 완화: 처음 10판까지 광고 없음 -> 11단계 이후 7판마다 1번 (비공개 테스트 기간에는 하단 배너만 유지)
      if (!CLOSED_TEST_BANNER_ONLY && stageId > 10 && (stageId - 10) % 7 === 0 && window.AndroidAds && window.AndroidAds.showInterstitial) {
        window.AndroidAds.showInterstitial();
      }
      this.goAfterClear();
    });

    this.el.btnReplay.addEventListener('click', () => {
      this.audio.playButtonClick();
      if (this.tutorialMode) {
        this.startInteractiveTutorial();
      } else {
        this.resetStage();
      }
    });
    this.el.btnRefill.addEventListener('click', () => {
      this.requestRewardedAd('refill_lives', () => {
        this.engine.refillLives();
        this.audio.playAcornPlace(3);
        this.renderAll();
      });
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
      this.vibrate('tap');
      this.saveProgress();
      this.renderSettings();
      this.renderBoard();
    });
    this.el.btnToggleHaptic.addEventListener('click', () => {
      this.hapticEnabled = !this.hapticEnabled;
      this.vibrate('place');
      this.saveProgress();
      this.renderSettings();
    });
    this.el.btnToggleAutoCross.addEventListener('click', () => {
      if (!this.isAutoCrossUnlocked()) {
        this.audio.playButtonClick();
        this.showToast(this.t('featLockedToast').replace('{lv}', '30'));
        return;
      }
      if (!this.autoCrossEnabled && this.autoCrossUses <= 0) {
        this.audio.playButtonClick();
        this.openAutoCrossRefillPrompt();
        return;
      }
      this.autoCrossEnabled = !this.autoCrossEnabled;
      this.audio.playButtonClick();
      this.vibrate('tap');
      this.saveProgress();
      this.renderSettings();
    });
    if (this.el.btnDailyInviteGo) {
      this.el.btnDailyInviteGo.addEventListener('click', () => {
        this.audio.playBoardReveal();
        this.vibrate('place');
        this.el.dailyInviteModal.classList.remove('open');
        this.startDailyPuzzle(formatDateKey(new Date()));
      });
    }
    if (this.el.btnDailyInviteLater) {
      this.el.btnDailyInviteLater.addEventListener('click', () => {
        this.audio.playButtonClick();
        this.el.dailyInviteModal.classList.remove('open');
        this.renderRegionBar();
        this.renderCoach();
      });
    }
    this.el.btnToggleRewardPop.addEventListener('click', () => {
      this.rewardPopupEnabled = !this.rewardPopupEnabled;
      this.vibrate('tap');
      this.saveProgress();
      this.renderSettings();
    });
    this.el.btnRewardEquip.addEventListener('click', () => {
      this.audio.playClear();
      this.vibrate('place');
      if (this.pendingReward) {
        if (this.pendingReward.kind === 'feature') {
          if (this.pendingReward.id === 'autoCross') {
            if (this.autoCrossUses <= 0) this.autoCrossUses = 5;
            this.autoCrossEnabled = true;
          }
          this.saveProgress();
          this.showToast(this.t('featEnabledToast').replace('{name}', this.pendingReward.name[this.lang]));
        } else if (this.pendingReward.kind === 'tray') {
          this.selectedTray = this.pendingReward.id;
          this.saveProgress();
          this.showToast(this.t('equippedToast').replace('{name}', this.pendingReward.name[this.lang]));
        } else {
          this.selectedToken = this.pendingReward.id;
          this.saveProgress();
          this.showToast(this.t('equippedToast').replace('{name}', this.pendingReward.name[this.lang]));
        }
      }
      this.stopMiniBoardDemo();
      this.pendingReward = null;
      this.el.rewardModal.classList.remove('open');
      this.renderAll();
    });
    this.el.btnRewardLater.addEventListener('click', () => {
      this.audio.playButtonClick();
      this.stopMiniBoardDemo();
      this.pendingReward = null;
      this.el.rewardModal.classList.remove('open');
    });
    this.el.btnToggleLang.addEventListener('click', () => {
      this.lang = this.lang === 'ko' ? 'en' : 'ko';
      this.saveProgress();
      this.renderAll();
      this.renderSettings();
    });
    this.el.btnAdPrivacy.addEventListener('click', () => {
      this.audio.playButtonClick();
      window.AndroidAds.showPrivacyOptions();
    });
    this.el.btnGuideAgain.addEventListener('click', () => {
      this.el.settingsModal.classList.remove('open');
      this.startInteractiveTutorial();
    });
    this.el.btnWelcomeStart.addEventListener('click', async () => {
      const val = (this.el.welcomeNickInput.value || '').trim();
      if (!val) {
        this.audio.playWoodError();
        this.vibrate('error');
        this.showToast(this.t('nickRequired'), true);
        this.el.welcomeNickInput.focus();
        return;
      }
      this.el.btnWelcomeStart.disabled = true;
      const res = await this.ranking.setNickname(val);
      this.el.btnWelcomeStart.disabled = false;
      if (!res || !res.ok) {
        this.audio.playWoodError();
        this.vibrate('error');
        const msgKey = res?.reason === 'empty'
          ? 'nickRequired'
          : res?.reason === 'profanity'
            ? 'nickProfanity'
            : res?.reason === 'impersonation'
              ? 'nickImpersonation'
              : 'nickDuplicate';
        this.showToast(this.t(msgKey), true);
        this.el.welcomeNickInput.focus();
        return;
      }
      this.hasSetNickname = true;
      this.saveProgress();
      this.audio.playBoardReveal();
      this.vibrate('place');
      this.el.welcomeModal.classList.remove('open');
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
      this.stopMiniBoardDemo();
      this.el.guideModal.classList.remove('open');
      // 한 판에 미확인 신규 규칙이 여러 개면 순서대로 전부 시연 안내
      const curPz = this.getCurrentPuzzle();
      if (curPz) this.showNextUnseenGimmickGuide(curPz);
    });

    this.el.boardGrid.addEventListener('pointermove', (e) => {
      if (!this.isDragging || this.placeMode) return;
      const target = document.elementFromPoint(e.clientX, e.clientY);
      const tile = target && target.closest ? target.closest('.wood-tile') : null;
      if (!tile || !tile.dataset.r) return;
      const r = Number(tile.dataset.r);
      const c = Number(tile.dataset.c);
      const res = this.engine.setMark(r, c, this.dragTarget);
      if (res !== null) {
        this.onCastMark(r, c, res);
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
        this.advanceInteractiveTutorialIfReady();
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

  // 안드로이드 네이티브 AdMob 보상형 시험광고 브릿지 (비공개 테스트 기간에는 하단 배너만 유지하고 즉시 보상 지급)
  requestRewardedAd(tag, onReward) {
    if (REWARD_ADS && window.AndroidAds && typeof window.AndroidAds.showRewarded === 'function') {
      window.__onAdReward = () => {
        window.__onAdReward = null;
        onReward();
      };
      window.AndroidAds.showRewarded(tag);
    } else {
      onReward();
    }
  }

  goAfterClear() {
    this.endParty();
    if (this.dailyModeKey) {
      this.dailyModeKey = null;
      this.resetStage();
      if (this.pendingAutoCrossRefill) {
        this.pendingAutoCrossRefill = false;
        setTimeout(() => this.openAutoCrossRefillPrompt(), 360);
      }
      return;
    }
    const nextIdx = this.stageIdx + 1 < PUZZLES.length ? this.stageIdx + 1 : 0;
    this.switchStage(nextIdx);
  }

  showNextUnseenGimmickGuide(pz) {
    if (!pz) return false;
    const hasTwin = (pz.regTargets || []).includes(2);
    const hasMoss = (pz.moss || []).length > 0;
    const hasComp = (pz.compasses || []).length > 0;

    for (const [on, flag, kind] of [
      [(pz.blocked || []).length > (pz.clues || []).filter((q) => q[0] === 'cap').length, 'seenRockGuide', 'rock'],
      [(pz.ice || []).length > 0, 'seenIceGuide', 'ice'],
      [Boolean(pz.squirrel), 'seenSquirrelGuide', 'squirrel'],
    ]) {
      if (!on || this[flag]) continue;
      this[flag] = true;
      this.saveProgress();
      this.openDemoGuide(kind, this.t(`${kind}GuideTitle`), this.t(`${kind}GuideDesc`));
      return true;
    }
    if (hasComp && !this.seenCompassGuide) {
      this.seenCompassGuide = true;
      this.saveProgress();
      this.openDemoGuide('compass', this.t('compassGuideTitle'), this.t('compassGuideDesc'));
      return true;
    }
    if (hasMoss && !this.seenMossGuide) {
      this.seenMossGuide = true;
      this.saveProgress();
      this.openDemoGuide('moss', this.t('mossGuideTitle'), this.t('mossGuideDesc'));
      return true;
    }
    if (hasTwin && !this.seenTwinGuide) {
      this.seenTwinGuide = true;
      this.saveProgress();
      this.openDemoGuide('twin', this.t('twinGuideTitle'), this.t('twinGuideDesc'));
      return true;
    }
    if (this.showFoeGuide(pz)) return true;
    if (!pz.starter && !this.seenBlankGuide && !TEST_ALL) {
      this.seenBlankGuide = true;
      this.saveProgress();
      this.openDemoGuide('blank', this.t('blankGuideTitle'), this.t('blankGuideDesc'));
      return true;
    }
    return false;
  }

  switchStage(idx, targetMs = null) {
    this.speedMode = false;
    this.dailyModeKey = null;
    this.tutorialMode = false;
    this.interactiveTutStep = 0;
    this.stageIdx = idx;
    this.challengeTargetMs = targetMs;
    this.saveProgress();
    this.resetStage();

    this.showNextUnseenGimmickGuide(PUZZLES[idx]);

    if (this.pendingAutoCrossRefill) {
      this.pendingAutoCrossRefill = false;
      setTimeout(() => this.openAutoCrossRefillPrompt(), 360);
    }
  }

  openAutoCrossRefillPrompt() {
    this.openWoodConfirm(this.t('autoCrossRefillPrompt'), () => {
      this.requestRewardedAd('refill_autocross', () => {
        this.autoCrossUses = 5;
        this.autoCrossEnabled = true;
        this.saveProgress();
        this.renderSettings();
        this.audio.playClear();
        this.showToast(this.t('autoCrossRefillDone'));
      });
    });
  }

  startDailyPuzzle(dateKey) {
    this.speedMode = false;
    this.tutorialMode = false;
    this.interactiveTutStep = 0;
    this.dailyModeKey = dateKey;
    this.el.metaModal.classList.remove('open');
    this.resetStage();
    // 데일리에서도 나침반·이끼·쌍둥이 등 미확인 기믹을 만나면 즉시 시연 설명 표시
    this.showNextUnseenGimmickGuide(this.getCurrentPuzzle());
  }

  getSpeedRelayPuzzle() {
    const pool = PUZZLES.filter((p) => p.size <= 5 && !p.coon && !p.orders && p.hive === undefined);
    if (pool.length === 0) return PUZZLES[0];
    this.speedPoolIdx = (this.speedPoolIdx + 1) % pool.length;
    return pool[this.speedPoolIdx];
  }

  startSpeedRelay() {
    this.speedMode = true;
    this.dailyModeKey = null;
    this.tutorialMode = false;
    this.challengeTargetMs = null;
    this.interactiveTutStep = 0;
    this.speedScore = 0;
    this.speedEndMs = Date.now() + 60000;
    const quick = PUZZLES.filter((p) => p.size <= 5 && !p.coon && !p.orders && p.hive === undefined);
    this.speedPoolIdx = Math.floor(Math.random() * Math.max(1, quick.length));
    this.hintCell = null;
    this.closeSpotlightHint();
    this.justLoaded = true;
    this.engine.load(this.getSpeedRelayPuzzle());
    this.startStageTimer();
    this.resetIdleNudge();
    this.renderAll();
  }

  exitSpeedRelay() {
    this.speedMode = false;
    this.resetStage();
  }

  finishSpeedRelay() {
    if (!this.speedMode) return;
    this.speedMode = false;
    clearInterval(this.timerInterval);
    this.speedRelayBest = Math.max(this.speedRelayBest, this.speedScore);
    const rewardHints = this.speedScore >= 1 ? 1 : 0;
    if (rewardHints > 0) this.hints += rewardHints;
    this.evaluateBadges();
    this.saveProgress();
    this.renderAll();
    if (this.el.speedModal) {
      this.el.speedModalTitle.textContent = this.t('speedTimeUpTitle');
      this.el.speedModalSub.textContent = this.t('speedResultSub')
        .replace('{count}', String(this.speedScore))
        .replace('{best}', String(this.speedRelayBest));
      if (this.el.speedRewardBadge) {
        this.el.speedRewardBadge.style.display = rewardHints > 0 ? 'inline-block' : 'none';
        this.el.speedRewardBadge.textContent = this.t('speedRewardMsg').replace('{hints}', String(rewardHints));
      }
      if (this.el.btnSpeedRetry) this.el.btnSpeedRetry.textContent = this.t('speedRetryBtn');
      if (this.el.btnSpeedBack) this.el.btnSpeedBack.textContent = this.t('speedBackBtn');
      this.audio.playClear();
      this.el.speedModal.classList.add('open');
    }
  }

  resetStage() {
    this.endParty();
    this.hush();
    this.wakeCast(true);
    this.hintCell = null;
    this.closeSpotlightHint();
    this.justLoaded = true;
    this.lastStreakBonus = false;
    this.shieldUsed = false;
    this.engine.load(this.speedMode ? this.getSpeedRelayPuzzle() : this.getCurrentPuzzle());
    this.startStageTimer();
    this.resetIdleNudge();
    this.audio.playBoardReveal();
    this.renderAll();
  }

  startStageTimer() {
    clearInterval(this.timerInterval);
    this.stageStartTime = Date.now();
    this.stageElapsedMs = 0;
    const tick = () => {
      if (this.speedMode) {
        const remMs = Math.max(0, this.speedEndMs - Date.now());
        const sec = Math.ceil(remMs / 1000);
        if (this.el && this.el.stageTimer) {
          this.el.stageTimer.textContent = `⚡ ${sec}s`;
        }
        if (remMs <= 0) {
          this.finishSpeedRelay();
        }
        return;
      }
      if (!this.engine || this.engine.cleared || this.engine.gameOver) return;
      this.stageElapsedMs = Date.now() - this.stageStartTime;
      const totalSec = Math.floor(this.stageElapsedMs / 1000);
      const m = Math.floor(totalSec / 60);
      const s = String(totalSec % 60).padStart(2, '0');
      if (this.el && this.el.stageTimer) {
        this.el.stageTimer.textContent = `${m}:${s}`;
      }
    };
    tick();
    this.timerInterval = setInterval(tick, this.speedMode ? 200 : 500);
  }

  resetIdleNudge() {
    clearTimeout(this.idleNudgeTimer);
    clearTimeout(this.idleMotionTimer);
    if (this.el && this.el.btnHint) {
      this.el.btnHint.classList.remove('nudge-bounce');
    }
    // 15초 무입력 시: 힌트 버튼 살랑 알림 (게임 중 보드 위 도토리 집중 유지)
    this.idleNudgeTimer = setTimeout(() => {
      if (this.engine && !this.engine.cleared && !this.engine.gameOver && this.el && this.el.btnHint) {
        this.el.btnHint.classList.add('nudge-bounce');
        this.mascotAsk(this.ft(this.hints > 0 ? 'askHint' : 'askAd'));
      }
    }, 15000);
    clearTimeout(this.dozeTimer);
    this.dozeTimer = setTimeout(() => this.dozeCast(), 24000);
  }

  openSpotlightHint() {
    // 1) 먼저 사용자가 정답 칸에 실수로 ×를 쳐둔 곳이 있는지 검사 (13-1 영상 핵심 기능!)
    let wrongX = null;
    for (const key of this.engine.solutionSet) {
      const [sr, sc] = key.split(',').map(Number);
      if (this.engine.grid[sr][sc] === 1) {
        wrongX = { r: sr, c: sc };
        break;
      }
    }

    if (wrongX) {
      this.hints -= 1;
      this.saveProgress();
      this.renderItemBadges();
      this.activeHintAction = { type: 'clear_x', r: wrongX.r, c: wrongX.c };
      this.hintCell = [wrongX.r, wrongX.c];
      this.audio.playHint();
      this.renderBoard();
      this.highlightSpotTile(wrongX.r, wrongX.c);
      this.el.hintBubble.textContent = this.t('hintWrongX');
      this.el.btnHintApply.textContent = this.t('hintApply');
      this.el.btnHintCancel.textContent = this.t('close');
        this.el.hintSpotlight.classList.add('open');
      return;
    }

    const hint = this.engine.getLogicalHint();
    if (!hint) return;
    this.hints -= 1;
    this.evaluateBadges();
    this.saveProgress();
    this.renderItemBadges();
    this.activeHintAction = { type: 'place', r: hint.r, c: hint.c };
    this.hintCell = [hint.r, hint.c];
    this.audio.playHint();
    this.renderBoard();
    this.highlightSpotTile(hint.r, hint.c);
    const colorName = WOOD_PALETTE[hint.region % WOOD_PALETTE.length].name[this.lang];
    const msg = ['cap', 'seed', 'subset', 'deduce', 'hive'].includes(hint.reason)
      ? this.hintText(hint.reason)
      : hint.reason === 'single_row'
        ? this.t('hintRow')
        : hint.reason === 'single_col'
          ? this.t('hintCol')
          : this.t('hintRegion').replace('{color}', colorName);
    this.el.hintBubble.textContent = msg;
    this.el.btnHintApply.textContent = this.t('hintApply');
    this.el.btnHintCancel.textContent = this.t('close');
    this.el.hintSpotlight.classList.add('open');
  }

  highlightSpotTile(r, c) {
    this.el.boardGrid.querySelectorAll('.wood-tile').forEach((tile) => {
      const match = Number(tile.dataset.r) === r && Number(tile.dataset.c) === c;
      tile.classList.toggle('spot-focus', match);
    });
  }

  closeSpotlightHint() {
    this.activeHintAction = null;
    if (this.el && this.el.hintSpotlight) {
      this.el.hintSpotlight.classList.remove('open');
    }
    if (this.el && this.el.boardGrid) {
      this.el.boardGrid.querySelectorAll('.spot-focus').forEach((el) => el.classList.remove('spot-focus'));
    }
  }

  applySpotlightHint() {
    const act = this.activeHintAction;
    this.closeSpotlightHint();
    if (!act) return;
    if (act.type === 'clear_x') {
      this.engine.clearObstacle(act.r, act.c);
      this.engine.setMark(act.r, act.c, 0);
      this.audio.playUnmark();
      this.vibrate('tap');
      this.hintCell = null;
      this.renderBoard();
    } else if (act.type === 'place') {
      this.executePlaceAcorn(act.r, act.c);
    }
  }

  openWelcomeNickname(isReprompt = false) {
    this.el.dailyInviteModal?.classList.remove('open');
    this.el.welcomeTitle.textContent = this.t('welcomeTitle');
    this.el.welcomeSub.textContent = this.t(isReprompt ? 'nickRepromptSub' : 'welcomeSub');
    this.el.welcomeNickInput.value = '';
    this.el.welcomeNickInput.placeholder = this.lang === 'ko' ? '닉네임 입력' : 'Nickname';
    this.el.btnWelcomeStart.textContent = this.t('welcomeBtn');
    this.el.welcomeModal.classList.add('open');
  }

  startInteractiveTutorial() {
    this.speedMode = false;
    this.dailyModeKey = null;
    this.challengeTargetMs = null;
    this.tutorialMode = true;
    this.interactiveTutStep = 1;
    this.resetStage();
  }

  finishTutorialMode() {
    this.tutorialMode = false;
    this.interactiveTutStep = 0;
    this.hasCompletedTutorial = true;
    this.seenBalloons = true;
    this.saveProgress();
    this.switchStage(this.stageIdx);
  }

  getInteractiveTutTargets() {
    if (!this.tutorialMode || this.interactiveTutStep === 0 || this.interactiveTutStep > 9) return [];
    const pz = this.getCurrentPuzzle();
    if (!pz.starter) return [];
    const [sr, sc] = pz.starter;
    const n = this.engine.size;
    if (this.interactiveTutStep === 1) {
      // ① 도토리 주변 한 칸 이내(대각선 포함) 빈 칸
      const list = [];
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          if (r === sr && c === sc) continue;
          if (Math.abs(r - sr) <= 1 && Math.abs(c - sc) <= 1 && this.engine.grid[r][c] === 0) {
            list.push([r, c]);
          }
        }
      }
      return list;
    }
    if (this.interactiveTutStep === 2) {
      // ② 같은 가로줄·세로줄의 남은 빈 칸
      const list = [];
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          if (r === sr && c === sc) continue;
          if ((r === sr || c === sc) && this.engine.grid[r][c] === 0) {
            list.push([r, c]);
          }
        }
      }
      return list;
    }
    if (this.interactiveTutStep === 3) {
      return this.engine.grid[3][0] !== 2 ? [[3, 0]] : [];
    }
    if (this.interactiveTutStep === 4) {
      // ④ (3,0)과 같은 가로줄 3칸 연속 드래그: [3,2],[3,3],[3,4]
      return [[3, 2], [3, 3], [3, 4]].filter(([r, c]) => this.engine.grid[r][c] === 0);
    }
    if (this.interactiveTutStep === 5) {
      // ⑤ 파란 구역 정답 [4,2] 더블탭 배치
      return this.engine.grid[4][2] !== 2 ? [[4, 2]] : [];
    }
    if (this.interactiveTutStep === 6) {
      // ⑥ 떨어져 있는 바닥 줄 한 번에 가로질러 드래그: [4,0] .. [4,3],[4,4]
      return [[4, 0], [4, 3], [4, 4]].filter(([r, c]) => this.engine.grid[r][c] === 0);
    }
    if (this.interactiveTutStep === 7) {
      // ⑦ 분홍 1칸 남음 반짝임 [2,3] 더블탭 배치
      return this.engine.grid[2][3] !== 2 ? [[2, 3]] : [];
    }
    if (this.interactiveTutStep === 8) {
      // ⑧ [2,3] 주변/가로세로 [0,3],[2,4] × 표시
      return [[0, 3], [2, 4]].filter(([r, c]) => this.engine.grid[r][c] === 0);
    }
    if (this.interactiveTutStep === 9) {
      // ⑨ 마지막 별자리 [0,4] 더블탭 마무리 완성
      return this.engine.grid[0][4] !== 2 ? [[0, 4]] : [];
    }
    return [];
  }

  advanceInteractiveTutorialIfReady() {
    if (!this.tutorialMode || this.interactiveTutStep === 0 || this.interactiveTutStep > 9) return;
    let moved = false;
    while (this.interactiveTutStep <= 9 && this.getInteractiveTutTargets().length === 0) {
      moved = true;
      if (this.interactiveTutStep < 9) {
        this.interactiveTutStep += 1;
      } else {
        this.interactiveTutStep = 10;
        break;
      }
    }
    if (moved) {
      this.audio.playLineClear();
      this.vibrate('place');
    }
  }

  getTutDragGuide(tutTargets) {
    if (!this.tutorialMode || !tutTargets || tutTargets.length === 0) return null;
    if ([3, 5, 7, 9].includes(this.interactiveTutStep)) {
      return { mode: 'double', start: tutTargets[0], dx: 0, dy: 0 };
    }
    if (this.interactiveTutStep === 6) {
      // 떨어져 있는 [4,0] ↔ [4,3]/[4,4] 를 가로질러 한 번에 드래그하는 전용 가이드 레일
      const cols = tutTargets.map(([, c]) => c);
      const minC = Math.min(...cols);
      const maxC = Math.max(...cols);
      if (maxC > minC) {
        return { mode: 'drag', dir: 'H', start: [4, minC], dx: maxC - minC, dy: 0 };
      }
    }
    if (this.interactiveTutStep === 1 || this.interactiveTutStep === 2 || this.interactiveTutStep === 4) {
      const n = this.engine.size;
      const tSet = new Set(tutTargets.map(([r, c]) => `${r},${c}`));
      let best = null;
      for (let r = 0; r < n; r++) {
        let run = [];
        for (let c = 0; c < n; c++) {
          if (tSet.has(`${r},${c}`)) run.push([r, c]);
          else {
            if (run.length >= 2 && (!best || run.length > best.len)) {
              best = { mode: 'drag', dir: 'H', start: run[0], dx: run.length - 1, dy: 0, len: run.length };
            }
            run = [];
          }
        }
        if (run.length >= 2 && (!best || run.length > best.len)) {
          best = { mode: 'drag', dir: 'H', start: run[0], dx: run.length - 1, dy: 0, len: run.length };
        }
      }
      for (let c = 0; c < n; c++) {
        let run = [];
        for (let r = 0; r < n; r++) {
          if (tSet.has(`${r},${c}`)) run.push([r, c]);
          else {
            if (run.length >= 2 && (!best || run.length > best.len)) {
              best = { mode: 'drag', dir: 'V', start: run[0], dx: 0, dy: run.length - 1, len: run.length };
            }
            run = [];
          }
        }
        if (run.length >= 2 && (!best || run.length > best.len)) {
          best = { mode: 'drag', dir: 'V', start: run[0], dx: 0, dy: run.length - 1, len: run.length };
        }
      }
      if (best) return best;
    }
    return { mode: 'tap', start: tutTargets[0], dx: 0, dy: 0 };
  }

  openTutorial() {
    this.startInteractiveTutorial();
  }

  openPracticeTutorial() {
    this.practiceTutStep = 1;
    // 전용 4×4 임시 튜토리얼 보드 상태 (0=빈칸, 1=X, 2=도토리)
    this.tutGrid = [
      [2, 0, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ];
    this.tutDragging = false;
    this.renderPracticeTutorial();
    if (this.el.tutModal) this.el.tutModal.classList.add('open');
  }

  closePracticeTutorial() {
    this.seenBalloons = true;
    this.saveProgress();
    if (this.el.tutModal) this.el.tutModal.classList.remove('open');
  }

  renderPracticeTutorial() {
    if (!this.el.tutModal) return;
    const isKo = this.lang === 'ko';
    const step = this.practiceTutStep || 1;
    const dots = this.el.tutStepPills.querySelectorAll('.tut-dot');
    dots.forEach((d, idx) => d.classList.toggle('active', idx === step - 1));

    const regColors = [
      ['#B6C7AE', '#B6C7AE', '#F0BC91', '#F0BC91'],
      ['#B6C7AE', '#B2CBE0', '#B2CBE0', '#F0BC91'],
      ['#E8B2BA', '#E8B2BA', '#B2CBE0', '#F0BC91'],
      ['#E8B2BA', '#F2E3B3', '#F2E3B3', '#F2E3B3'],
    ];

    if (step === 1) {
      this.el.tutModalTitle.textContent = isKo ? '① 한 칸 탭 · 한 줄 드래그 (×)' : '① Tap or Drag a Full Line (×)';
      this.el.tutModalDesc.textContent = isKo
        ? '도토리가 놓인 가로줄·세로줄과 주변 한 칸에는 놓을 수 없어요. 빈 칸을 한 번 누르거나 손가락으로 쭉 밀어 한 줄을 한 번에 ×로 지워보세요!'
        : 'Tap any cell or drag smoothly across a full row/column to mark × in one stroke!';
      this.el.btnTutNext.textContent = isKo ? '다음 (더블클릭 배치) →' : 'Next (Place Acorn) →';
      this.el.btnTutSkip.textContent = isKo ? '건너뛰고 바로 시작' : 'Skip Tutorial';
      this.buildPracticeGrid(regColors, [[0, 1], [0, 2], [0, 3]], 'drag');
    } else if (step === 2) {
      this.tutGrid[0][1] = 1; this.tutGrid[0][2] = 1; this.tutGrid[0][3] = 1;
      this.tutGrid[1][0] = 1; this.tutGrid[1][1] = 1;
      this.el.tutModalTitle.textContent = isKo ? '② 두 번 탭(더블클릭)으로 도토리 놓기' : '② Double-Tap to Place Acorn';
      this.el.tutModalDesc.textContent = isKo
        ? '확실한 정답 칸을 찾았다면 그 칸을 빠르게 두 번 탭(더블클릭)해 보세요! 아래 반짝이는 칸을 두 번 눌러 도토리를 올려볼까요?'
        : 'Found a sure spot? Double-tap the glowing cell below to place your acorn!';
      this.el.btnTutNext.textContent = isKo ? '다음 (3가지 핵심 규칙) →' : 'Next (3 Core Rules) →';
      this.el.btnTutSkip.textContent = isKo ? '건너뛰고 바로 시작' : 'Skip Tutorial';
      this.buildPracticeGrid(regColors, [[1, 3]], 'double');
    } else {
      this.el.tutModalTitle.textContent = isKo ? '③ 이것만 기억하면 끝!' : '③ Just 3 Simple Rules!';
      this.el.tutModalDesc.textContent = isKo
        ? '찍기 없이 100% 논리로 푸는 원목 퍼즐이에요. 이제 1단계부터 즐겨보세요!'
        : '100% pure logic, zero guessing. Ready for Stage 1!';
      this.el.btnTutNext.textContent = isKo ? '✨ 이해했어요! 1단계 시작' : '✨ Got It! Start Lv.1';
      this.el.btnTutSkip.style.display = 'none';
      this.el.tutStageBox.innerHTML = `
        <div class="tut-rules-3">
          <div class="tut-rule-card">
            <div class="tut-rule-icon">🎨</div>
            <div class="tut-rule-txt">${isKo ? '색깔 구역마다<br/>도토리 1개' : '1 per Color<br/>Region'}</div>
          </div>
          <div class="tut-rule-card">
            <div class="tut-rule-icon">➕</div>
            <div class="tut-rule-txt">${isKo ? '가로·세로줄마다<br/>도토리 1개' : '1 per Row<br/>& Column'}</div>
          </div>
          <div class="tut-rule-card">
            <div class="tut-rule-icon">🚫</div>
            <div class="tut-rule-txt">${isKo ? '주변 1칸(대각선)<br/>붙이기 불가' : 'No Adjacent<br/>Touch'}</div>
          </div>
        </div>`;
      return;
    }
    this.el.btnTutSkip.style.display = 'block';
  }

  buildPracticeGrid(regColors, targets, handMode) {
    const tSet = new Set(targets.map(([r, c]) => `${r},${c}`));
    const tokenSrc = this.getActiveTokenImg();
    let html = '<div class="tut-mini-grid" id="tutMiniGrid">';
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        const v = this.tutGrid[r][c];
        const isT = tSet.has(`${r},${c}`) && v === 0;
        const inner = v === 2 ? `<img src="${tokenSrc}" alt="" />` : v === 1 ? '<span class="tut-x">×</span>' : '';
        html += `<div class="tut-cell ${isT ? 'tut-target' : ''}" data-tr="${r}" data-tc="${c}" style="background:${regColors[r][c]}">${inner}</div>`;
      }
    }
    if (handMode === 'drag' && targets.some(([r, c]) => this.tutGrid[r][c] === 0)) {
      html += '<div class="tut-drag-hand">👆</div>';
    } else if (handMode === 'double' && this.tutGrid[1][3] !== 2) {
      html += '<div class="tut-dbl-hand">👆</div>';
    }
    html += '</div>';
    this.el.tutStageBox.innerHTML = html;

    const gridEl = document.getElementById('tutMiniGrid');
    if (!gridEl) return;
    let lastTapKey = '';
    let lastTapTs = 0;
    let tutDragStreak = 0;

    const markTutX = (r, c, cellEl) => {
      if (this.tutGrid[r][c] !== 0) return;
      this.tutGrid[r][c] = 1;
      tutDragStreak += 1;
      this.audio.playWoodTick(tutDragStreak);
      this.vibrate('tap');
      const targetCell = cellEl || gridEl.querySelector(`.tut-cell[data-tr="${r}"][data-tc="${c}"]`);
      if (targetCell) {
        targetCell.classList.remove('tut-target');
        targetCell.innerHTML = '<span class="tut-x">×</span>';
      }
      // 목표 3칸을 모두 지우면 손가락 숨기고 경쾌한 효과음!
      if (handMode === 'drag' && targets.every(([tr, tc]) => this.tutGrid[tr][tc] === 1)) {
        const hand = gridEl.querySelector('.tut-drag-hand');
        if (hand) hand.remove();
        this.audio.playLineClear();
      }
    };

    gridEl.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      const cell = e.target.closest('.tut-cell');
      if (!cell) return;
      const r = Number(cell.dataset.tr);
      const c = Number(cell.dataset.tc);
      if (this.practiceTutStep === 1) {
        this.tutDragging = true;
        tutDragStreak = 0;
        markTutX(r, c, cell);
      } else if (this.practiceTutStep === 2 && r === 1 && c === 3) {
        const now = Date.now();
        const key = `${r},${c}`;
        if (lastTapKey === key && now - lastTapTs < 450) {
          this.tutGrid[1][3] = 2;
          this.audio.playAcornPlace(1);
          this.vibrate('place');
          this.renderPracticeTutorial();
          setTimeout(() => {
            if (this.practiceTutStep === 2) {
              this.practiceTutStep = 3;
              this.renderPracticeTutorial();
            }
          }, 550);
        } else {
          lastTapKey = key;
          lastTapTs = now;
          this.audio.playButtonClick();
        }
      }
    });

    gridEl.addEventListener('pointermove', (e) => {
      if (!this.tutDragging || this.practiceTutStep !== 1) return;
      e.preventDefault();
      const el = document.elementFromPoint(e.clientX, e.clientY);
      const cell = el && el.closest ? el.closest('.tut-cell') : null;
      if (!cell) return;
      markTutX(Number(cell.dataset.tr), Number(cell.dataset.tc), cell);
    });

    const endTutDrag = () => {
      this.tutDragging = false;
      tutDragStreak = 0;
    };
    gridEl.addEventListener('pointerup', endTutDrag);
    gridEl.addEventListener('pointercancel', endTutDrag);
    gridEl.addEventListener('pointerleave', endTutDrag);
  }

  openBalloons() {
    // v0.6.0: 화살표 가림 풍선 대신 전용 4×4 임시맵 튜토리얼로 통합
    this.openPracticeTutorial();
  }

  openWoodConfirm(message, onOk, refill = false) {
    if (!this.el.confirmModal) {
      if (typeof onOk === 'function') onOk();
      return;
    }
    const isKo = this.lang === 'ko';
    this.el.confirmTitle.textContent = refill ? (isKo ? '아이템 채우기' : 'Refill items') : isKo ? '🎬 놓친 도전 · 충전 안내' : '🎬 One More Chance';
    this.el.confirmBody.textContent = message;
    this.el.btnConfirmOk.textContent = isKo ? '▶ 광고 보고 받기' : '▶ Watch an ad';
    this.el.btnConfirmCancel.textContent = isKo ? '취소' : 'Cancel';
    this.pendingConfirmOk = onOk;
    this.el.confirmModal.classList.add('open');
  }

  stopMiniBoardDemo() {
    if (this.demoTimer) {
      clearInterval(this.demoTimer);
      this.demoTimer = null;
    }
  }

  startMiniBoardDemo(containerEl, kind) {
    this.stopMiniBoardDemo();
    if (!containerEl) return;
    const tokenImg = this.getActiveTokenImg();

    const configs = {
      singleton: {
        cols: 3,
        colors: ['dc-sage', 'dc-sage', 'dc-peach', 'dc-sage', 'dc-sky', 'dc-peach', 'dc-sky', 'dc-sky', 'dc-peach'],
        steps: [
          { x: [], a: [], glow: [] },
          { x: [0], a: [], glow: [] },
          { x: [0, 1], a: [], glow: [3] },
          { x: [0, 1], a: [3], glow: [] },
        ],
      },
      blank: {
        cols: 3,
        colors: ['dc-sage', 'dc-peach', 'dc-peach', 'dc-sage', 'dc-sky', 'dc-sky', 'dc-butter', 'dc-butter', 'dc-sky'],
        steps: [
          { x: [], a: [], glow: [] },
          { x: [0], a: [], glow: [3] },
          { x: [0], a: [3], glow: [] },
          { x: [0, 4, 6, 7], a: [3], glow: [] },
        ],
      },
      autoCross: {
        cols: 4,
        colors: [
          'dc-sage', 'dc-sage', 'dc-peach', 'dc-peach',
          'dc-sage', 'dc-sky', 'dc-sky', 'dc-peach',
          'dc-sage', 'dc-sky', 'dc-sky', 'dc-peach',
          'dc-butter', 'dc-butter', 'dc-butter', 'dc-butter',
        ],
        steps: [
          { x: [], a: [], glow: [] },
          { x: [], a: [5], glow: [5] },
          { x: [4, 6, 1, 9], a: [5], glow: [] },
          { x: [4, 6, 7, 1, 9, 13], a: [5], glow: [] },
        ],
      },
      twin: {
        cols: 3,
        colors: ['dc-peach', 'dc-peach', 'dc-peach', 'dc-peach', 'dc-peach', 'dc-sage', 'dc-sky', 'dc-sky', 'dc-sage'],
        twin: 0,
        steps: [
          { x: [], a: [], glow: [] },
          { x: [], a: [0], glow: [0] },
          { x: [1, 3, 4], a: [0], glow: [2] },
          { x: [1, 3, 4], a: [0, 2], glow: [] },
        ],
      },
      moss: {
        cols: 3,
        colors: ['dc-sage', 'dc-peach', 'dc-peach', 'dc-sage', 'dc-peach', 'dc-sky', 'dc-butter', 'dc-butter', 'dc-sky'],
        steps: [
          { x: [], a: [], moss: [4], glow: [] },
          { x: [4], a: [], moss: [4], glow: [] },
          { x: [4], a: [1], moss: [], glow: [4] },
        ],
      },
      rock: {
        cols: 3,
        colors: ['dc-sage', 'dc-sage', 'dc-peach', 'dc-sage', 'dc-rock', 'dc-peach', 'dc-sky', 'dc-sky', 'dc-peach'],
        steps: [
          { x: [], a: [], rock: [4], glow: [] },
          { x: [3], a: [], rock: [4], glow: [5] },
          { x: [3], a: [5], rock: [4], glow: [] },
        ],
      },
      ice: {
        cols: 3,
        colors: ['dc-sage', 'dc-sage', 'dc-peach', 'dc-sky', 'dc-peach', 'dc-peach', 'dc-sky', 'dc-sky', 'dc-peach'],
        steps: [
          { x: [], a: [], ice: { 4: 2 }, glow: [] },
          { x: [], a: [], ice: { 4: 1 }, glow: [], tap: 4 },
          { x: [], a: [], glow: [4], tap: 4 },
          { x: [], a: [4], glow: [] },
        ],
      },
      squirrel: {
        cols: 3,
        colors: ['dc-sage', 'dc-sage', 'dc-peach', 'dc-sky', 'dc-peach', 'dc-peach', 'dc-sky', 'dc-sky', 'dc-peach'],
        steps: [
          { x: [], a: [], sq: 4, glow: [] },
          { x: [], a: [], sq: 0, glow: [4], tap: 4 },
          { x: [], a: [4], sq: 6, glow: [] },
        ],
      },
      compass: {
        cols: 3,
        colors: ['dc-sage', 'dc-sage', 'dc-peach', 'dc-sky', 'dc-sky', 'dc-peach', 'dc-butter', 'dc-butter', 'dc-peach'],
        comp: { idx: 4, dir: 'R' },
        steps: [
          { x: [], a: [], glow: [4] },
          { x: [3, 4], a: [], glow: [5] },
          { x: [3, 4], a: [5], glow: [] },
        ],
      },
    };

    const cfg = configs[kind] || FOE_DEMOS[kind] || configs.singleton;
    const rows = Math.ceil(cfg.colors.length / cfg.cols);
    let stepIdx = 0;

    const draw = () => {
      const st = cfg.steps[stepIdx % cfg.steps.length];
      const cells = cfg.colors
        .map((cls, i) => {
          const isMoss = st.moss && st.moss.includes(i);
          const isGlow = st.glow && st.glow.includes(i);
          const hasA = st.a && st.a.includes(i);
          const hasX = st.x && st.x.includes(i);
          const isTwin = cfg.twin === i && !isMoss;
          const isComp = cfg.comp && cfg.comp.idx === i && !isMoss;
          return `
            <div class="demo-cell ${isMoss ? 'dc-moss' : cls} ${isGlow ? 'dc-glow' : ''} ${st.dim?.includes(i) ? 'dc-dim' : ''}">${cfg.ex?.[i] || ''}${st.ex?.[i] || ''}
              ${isTwin ? '<span class="demo-twin">×2</span>' : ''}
              ${st.rock?.includes(i) ? rockImg(0, 0) : ''}${st.ice?.[i] ? iceImg(st.ice[i]) : ''}${st.sq === i ? '<img class="demo-sq" src="assets/obs/squirrel.webp" alt="" />' : ''}${st.tap === i ? '<span class="demo-tap">👆</span>' : ''}
              ${hasA ? `<img class="demo-acorn" src="${tokenImg}" alt="" />` : hasX && isComp ? `${buildCompassSvg(cfg.comp.dir, 'cornered')}${buildCarvedXSvg('#5C432B')}` : hasX ? buildCarvedXSvg('#5C432B') : isMoss ? '🌿' : isComp ? buildCompassSvg(cfg.comp.dir, 'demo-comp-dial') : ''}
            </div>`;
        })
        .join('');
      containerEl.innerHTML = `<div class="demo-mini-grid" style="grid-template-columns:repeat(${cfg.cols},minmax(0,1fr));grid-template-rows:repeat(${rows},minmax(0,1fr))">${cells}${cfg.rope && !st.a.length ? DEMO_ROPE : ''}</div>`;
      stepIdx++;
    };

    draw();
    this.demoTimer = setInterval(draw, 850);
  }

  openDemoGuide(kind, title, desc) {
    if (kind === 'compass') {
      this.el.guideTitle.innerHTML = `${buildCompassSvg('R', 'guide-title-compass')}<span>${title}</span>`;
    } else {
      this.el.guideTitle.textContent = title;
    }
    this.el.guideBody.innerHTML = `<div class="demo-mini-box" id="guideDemoBox"></div><p class="guide-single">${desc}</p>`;
    this.startMiniBoardDemo(document.getElementById('guideDemoBox'), kind);
    this.el.btnGuideOk.textContent = this.t('guideOk');
    this.el.guideModal.classList.add('open');
  }

  compassIcon() { return buildCompassSvg('R', 'codex-comp'); }

  openSimpleGuide(title, desc) {
    this.stopMiniBoardDemo();
    this.el.guideTitle.textContent = title;
    this.el.guideBody.innerHTML = `<p class="guide-single">${desc}</p>`;
    this.el.btnGuideOk.textContent = this.t('guideOk');
    this.el.guideModal.classList.add('open');
  }

  // 300단계 챕터별 선택 모달
  openLevelPicker() {
    const curId = PUZZLES[this.stageIdx].id;
    this.activeChapter = CHAPTERS.findIndex((ch) => curId >= ch.range[0] && curId <= ch.range[1]);
    if (this.activeChapter < 0) this.activeChapter = 0;
    this.renderLevelPickerBody();
    this.el.levelModal.classList.add('open');
  }

  renderLevelPickerBody() {
    this.el.levelPickerTitle.textContent = this.t('levelPickerTitle');
    this.el.levelClearedCount.textContent = this.t('levelClearedCount').replace('{done}', this.clearedIds.size);
    this.el.btnCloseLevel.textContent = this.t('close');

    this.el.chapterTabs.innerHTML = CHAPTERS.map(
      (ch, i) => `<button type="button" class="ch-tab ${i === this.activeChapter ? 'active' : ''}" data-ch="${i}">${this.lang === 'ko' ? `${i + 1}장` : `Ch.${i + 1}`}</button>`
    ).join('');
    this.el.chapterTabs.querySelectorAll('.ch-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.audio.playButtonClick();
        this.activeChapter = Number(btn.dataset.ch);
        this.renderLevelPickerBody();
      });
    });

    const [startId, endId] = CHAPTERS[this.activeChapter].range;
    const slice = PUZZLES.slice(startId - 1, endId);
    const maxUnlocked = this.getMaxUnlockedId();
    const perfectCount = slice.filter((p) => this.clearedIds.has(p.id) && (this.stageStars[p.id] || 1) >= 3).length;
    if (this.el.chapterStarBar && TEST_ALL) this.el.chapterStarBar.textContent = CHAPTERS[this.activeChapter].name[this.lang];
    else if (this.el.chapterStarBar) {
      this.el.chapterStarBar.textContent = `${CHAPTERS[this.activeChapter].name[this.lang]}\n` + this.t('chapterStarsLabel')
        .replace('{perfect}', perfectCount)
        .replace('{total}', slice.length);
    }

    this.el.levelGrid.innerHTML = slice
      .map((pz) => {
        const idx = pz.id - 1;
        const done = this.clearedIds.has(pz.id);
        const stCount = done ? this.stageStars[pz.id] || 1 : 0;
        const isPerf = done && stCount >= 3;
        const unlocked = pz.id <= maxUnlocked;
        const cur = !this.dailyModeKey && idx === this.stageIdx;
        const diffMark = pz.diff === 'boss' ? '👑' : pz.diff === 'hard' ? '🔥' : pz.id % 5 === 0 ? '🎁' : '';
        const starStr = done ? (isPerf ? '★★★' : '★') : `${pz.size}×${pz.size} ${diffMark}`;
        return `
          <button type="button" class="lv-cell ${done ? 'done' : ''} ${isPerf ? 'done-perfect' : ''} ${cur ? 'current' : ''} ${!unlocked ? 'locked' : ''} ${pz.diff === 'boss' ? 'is-boss' : ''}" data-idx="${idx}" data-unlocked="${unlocked ? '1' : '0'}">
            <span class="lv-num">${unlocked ? pz.id : '🔒'}</span>
            <span class="${done ? 'lv-stars' : 'lv-sz'}">${unlocked ? starStr : `Lv.${pz.id}`}</span>
            <span class="lv-marks">${this.stageMarks(pz)}</span>
          </button>`;
      })
      .join('');

    this.el.levelGrid.querySelectorAll('.lv-cell').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.dataset.unlocked !== '1') {
          this.audio.playWoodError();
          this.showToast(this.t('lockedStageTip'), true);
          return;
        }
        this.audio.playButtonClick();
        this.el.levelModal.classList.remove('open');
        this.switchStage(Number(btn.dataset.idx));
      });
    });
  }

  // 1) 365일 오늘의 달력 모달 (월 이동 + 놓친 날짜 광고 해금 + 다음달 5일 마감 + 월 완주 소품 말)
  openDailyCalendar(viewYear = null, viewMonth = null) {
    const now = new Date();
    const curYear = now.getFullYear();
    const curMonth = now.getMonth();
    const curDay = now.getDate();

    const year = viewYear !== null ? viewYear : curYear;
    const month = viewMonth !== null ? viewMonth : curMonth;
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const mr = MONTHLY_REWARDS[month];

    const monthsDiff = (curYear - year) * 12 + (curMonth - month);
    const isCurrentMonth = monthsDiff === 0;
    const isPrevMonth = monthsDiff === 1;
    // 전달은 다음달 5일까지만 광고 보고 도전 가능 (6일 이후 마감!)
    const prevMonthOpen = isPrevMonth && curDay <= 5;
    const canChallengePast = isCurrentMonth || prevMonthOpen;

    let doneThisMonth = 0;
    let cells = '';
    for (let d = 1; d <= daysInMonth; d++) {
      const key = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const done = this.dailyCleared.has(key);
      if (done) doneThisMonth++;
      const future = isCurrentMonth && d > curDay;
      const isToday = isCurrentMonth && d === curDay;
      const pastUnfinished = !done && !isToday && !future;
      const expired = pastUnfinished && !canChallengePast;
      const pastAdLocked = pastUnfinished && canChallengePast;
      const disabledAttr = future || expired ? 'disabled' : '';
      cells += `<button type="button" class="cal-day ${done ? 'done' : ''} ${isToday ? 'today' : ''} ${future ? 'future' : ''} ${pastAdLocked ? 'past-locked' : ''} ${expired ? 'expired' : ''}" data-date="${key}" data-past="${pastAdLocked ? '1' : '0'}" ${disabledAttr}>
        <span>${d}</span>${done ? '<small>🌰</small>' : pastAdLocked ? '<small>🎬</small>' : expired ? '<small>🔒</small>' : ''}
      </button>`;
    }

    let deadlineHtml = '';
    if (isPrevMonth) {
      if (prevMonthOpen) {
        const left = 5 - curDay + 1;
        deadlineHtml = `<div class="cal-deadline-pill open">${this.t('dailyPrevDeadline').replace('{month}', month + 1).replace('{left}', left)}</div>`;
      } else {
        deadlineHtml = `<div class="cal-deadline-pill closed">${this.t('dailyPrevClosed').replace('{month}', month + 1)}</div>`;
      }
    } else if (monthsDiff >= 2) {
      deadlineHtml = `<div class="cal-deadline-pill closed">${this.t('dailyPrevClosed').replace('{month}', month + 1)}</div>`;
    }

    this.el.metaTitle.textContent = this.t('dailyTitle');
    if (this.el.myRankSticky) this.el.myRankSticky.style.display = 'none';
    const pct = Math.min(100, Math.round((doneThisMonth / daysInMonth) * 100));
    const navLabel = this.lang === 'ko' ? `${year}년 ${month + 1}월` : `${year}-${String(month + 1).padStart(2, '0')}`;
    this.el.metaBody.innerHTML = `
      <div class="cal-nav-row">
        <button type="button" class="cal-nav-btn" id="btnCalPrev" ${monthsDiff >= 11 ? 'disabled' : ''}>◀</button>
        <span class="cal-nav-label">${navLabel}</span>
        <button type="button" class="cal-nav-btn" id="btnCalNext" ${isCurrentMonth ? 'disabled' : ''}>▶</button>
      </div>
      ${deadlineHtml}
      <div class="cal-progress-wrap">
        <p class="meta-sub" style="margin-bottom:0">${this.t('dailySubFull').replace('{month}', month + 1).replace('{icon}', mr.icon).replace('{reward}', mr[this.lang]).replace('{done}', doneThisMonth).replace('{total}', daysInMonth)}</p>
        <div class="cal-progress-bar"><div class="cal-progress-fill" style="width:${pct}%"></div></div>
        ${this.getDailyStreak() >= 2 ? `<div class="daily-streak-pill">${this.t('dailyStreakPill').replace('{days}', this.getDailyStreak())}</div>` : ''}
      </div>
      <div class="cal-grid">${cells}</div>
      <button type="button" class="btn-wood-primary full-w" id="btnPlayToday">${this.t('dailyPlayToday')}</button>
    `;
    this.el.btnCloseMeta.textContent = this.t('close');

    document.getElementById('btnCalPrev').addEventListener('click', () => {
      this.audio.playButtonClick();
      const prevDate = new Date(year, month - 1, 1);
      this.openDailyCalendar(prevDate.getFullYear(), prevDate.getMonth());
    });
    document.getElementById('btnCalNext').addEventListener('click', () => {
      this.audio.playButtonClick();
      const nextDate = new Date(year, month + 1, 1);
      this.openDailyCalendar(nextDate.getFullYear(), nextDate.getMonth());
    });

    this.el.metaBody.querySelectorAll('.cal-day:not([disabled])').forEach((btn) => {
      btn.addEventListener('click', () => {
        const dt = btn.dataset.date;
        if (btn.dataset.past === '1') {
          this.audio.playButtonClick();
          this.openWoodConfirm(this.t('adPastDaily').replace('{date}', dt), () => {
            this.requestRewardedAd('past_daily', () => this.startDailyPuzzle(dt));
          });
          return;
        }
        this.startDailyPuzzle(dt);
      });
    });
    document.getElementById('btnPlayToday').addEventListener('click', () => {
      this.startDailyPuzzle(formatDateKey(now));
    });

    this.el.metaModal.classList.add('open');
  }

  // 2) 계절별 원목 공방 진열장 모달 (나만의 진열 선반 + 트레이 6종 + 목각 말 13종 + 훈장 12종 + 클릭 시 크게 확대!)
  openAtelier() {
    this.el.metaTitle.textContent = this.t('atelierTitle');
    if (this.el.myRankSticky) this.el.myRankSticky.style.display = 'none';

    const unlockedTokens = ATELIER_TOKENS.filter((tk) => this.isTokenUnlocked(tk));
    const earnedBadgesList = WOOD_BADGES.filter((b) => this.earnedBadges.has(b.id));
    const shelfTotal = ATELIER_TOKENS.length + WOOD_BADGES.length;
    const shelfOwned = unlockedTokens.length + earnedBadgesList.length;

    const shelfRow1 = unlockedTokens.map((tk) => `
      <button type="button" class="shelf-item" data-kind="token" data-id="${tk.id}" title="${tk.name[this.lang]}">
        <img src="${tk.img}" alt="${tk.name[this.lang]}" />
      </button>`).join('');

    const shelfRow2 = earnedBadgesList.length > 0
      ? earnedBadgesList.map((b) => `
          <button type="button" class="shelf-item" data-kind="badge" data-id="${b.id}" title="${b.name[this.lang]}">
            <span class="shelf-item-badge">${b.icon}</span>
          </button>`).join('')
      : `<span style="font-size:11px;color:#785735;font-weight:700;padding:8px 0;">${this.lang === 'ko' ? '퍼즐을 풀어 훈장 도장을 채워보세요!' : 'Clear puzzles to fill your badge shelf!'}</span>`;

    const traysHtml = ATELIER_TRAYS.map((tr) => {
      const unlocked = this.isTrayUnlocked(tr);
      const equipped = this.selectedTray === tr.id;
      const statusText = equipped
        ? `<span class="col-badge-eq">${this.t('equippedTag')}</span>`
        : unlocked
          ? `<small>🔍 ${this.lang === 'ko' ? '눌러서 구경·장착' : 'Tap to Inspect'}</small>`
          : `<small>🔒 ${tr.cond[this.lang]}</small>`;
      return `
      <div class="col-card ${unlocked ? 'unlocked' : 'locked'} ${equipped ? 'equipped' : ''}" data-kind="tray" data-id="${tr.id}">
        <img class="col-thumb-tray" src="${tr.thumb}" alt="${tr.name[this.lang]}" />
        <strong>${tr.name[this.lang]}</strong>
        ${statusText}
      </div>`;
    }).join('');

    const tokensHtml = ATELIER_TOKENS.map((tk) => {
      const unlocked = this.isTokenUnlocked(tk);
      const equipped = this.selectedToken === tk.id;
      const statusText = equipped
        ? `<span class="col-badge-eq">${this.t('equippedTag')}</span>`
        : unlocked
          ? `<small>🔍 ${this.lang === 'ko' ? '확대·장착' : 'Inspect'}</small>`
          : `<small>🔒 ${tk.cond[this.lang]}</small>`;
      const visual = tk.img
        ? `<img class="col-thumb-token" src="${tk.img}" alt="${tk.name[this.lang]}" />`
        : `<span class="col-emoji">${tk.icon}</span>`;
      return `
      <div class="col-card ${unlocked ? 'unlocked' : 'locked'} ${equipped ? 'equipped' : ''}" data-kind="token" data-id="${tk.id}">
        ${visual}
        <strong>${tk.name[this.lang]}</strong>
        ${statusText}
      </div>`;
    }).join('');

    const badgesHtml = WOOD_BADGES.map((b) => {
      const earned = this.earnedBadges.has(b.id);
      return `
      <button type="button" class="badge-card ${earned ? 'earned' : 'locked'}" data-kind="badge" data-id="${b.id}">
        <span class="badge-ico">${b.icon}</span>
        <strong>${b.name[this.lang]}</strong>
        <small>${earned ? '✅ ' + (b.rewardType === 'gold' ? (this.lang === 'ko' ? '황금+1' : 'Gold+1') : (this.lang === 'ko' ? '힌트+1' : 'Hint+1')) : '🔒 ' + b.cond[this.lang]}</small>
      </button>`;
    }).join('');

    this.el.metaBody.innerHTML = `
      <div class="atelier-tap-tip">${this.t('atelierTapInspect')}</div>
      <div class="meta-sec-title">${this.t('atelierShelfTitle').replace('{owned}', String(shelfOwned)).replace('{total}', String(shelfTotal))}</div>
      <div class="atelier-shelf-wrap">
        <div class="atelier-shelf-tier">${shelfRow1}</div>
        <div class="atelier-shelf-tier">${shelfRow2}</div>
      </div>
      <div class="meta-sec-title">${this.t('atelierTrays')}</div>
      <div class="col-grid">${traysHtml}</div>
      <div class="meta-sec-title">${this.t('atelierTokens')}</div>
      <div class="col-grid">${tokensHtml}</div>
      <div class="meta-sec-title">${this.t('atelierBadges').replace('{owned}', String(earnedBadgesList.length)).replace('{total}', String(WOOD_BADGES.length))}</div>
      <div class="badge-grid">${badgesHtml}</div>
    `;

    this.el.metaBody.querySelectorAll('.col-card, .shelf-item, .badge-card').forEach((el) => {
      el.addEventListener('click', () => {
        this.audio.playWoodTick(1);
        this.vibrate('tap');
        this.openInspectModal(el.dataset.kind, el.dataset.id);
      });
    });

    this.el.btnCloseMeta.textContent = this.t('close');
    this.el.metaModal.classList.add('open');
  }

  openInspectModal(kind, id) {
    if (!this.el.inspectModal) return;
    this.inspectItem = { kind, id };
    let item = null;
    let unlocked = false;
    let equipped = false;
    let imgSrc = null;
    let emoji = '';

    if (kind === 'tray') {
      item = ATELIER_TRAYS.find((x) => x.id === id);
      if (!item) return;
      unlocked = this.isTrayUnlocked(item);
      equipped = this.selectedTray === id;
      imgSrc = item.thumb || item.img;
    } else if (kind === 'token') {
      item = ATELIER_TOKENS.find((x) => x.id === id);
      if (!item) return;
      unlocked = this.isTokenUnlocked(item);
      equipped = this.selectedToken === id;
      imgSrc = item.img;
      emoji = item.icon || '🌰';
    } else {
      item = WOOD_BADGES.find((x) => x.id === id);
      if (!item) return;
      unlocked = this.earnedBadges.has(id);
      emoji = item.icon;
    }

    if (imgSrc) {
      this.el.inspectHeroImg.src = imgSrc;
      this.showHero('inspect', this.el.inspectHeroImg, kind, id, unlocked ? 'greet' : 'sleep');
      if (kind === 'token' && !unlocked) this.portraits.inspect.box.style.filter = 'grayscale(0.75) opacity(0.72)';
      this.el.inspectHeroImg.style.filter = unlocked ? '' : 'grayscale(0.75) opacity(0.72)';
      this.el.inspectHeroEmoji.style.display = 'none';
    } else {
      this.el.inspectHeroEmoji.textContent = emoji;
      this.el.inspectHeroEmoji.style.display = 'block';
      this.el.inspectHeroEmoji.style.filter = unlocked ? '' : 'grayscale(0.7) opacity(0.68)';
      this.showHero('inspect', this.el.inspectHeroImg, null);
    }

    this.el.inspectTitle.textContent = item.name[this.lang];
    this.el.inspectStatusPill.className = `inspect-status-pill ${unlocked ? 'owned' : ''}`;
    this.el.inspectStatusPill.textContent = equipped
      ? this.t('inspectEquipped')
      : unlocked
        ? this.t('inspectUnlocked')
        : this.t('inspectLocked');
    this.el.inspectCond.textContent = item.cond[this.lang];
    this.el.inspectDesc.textContent = item.desc ? item.desc[this.lang] : '';

    const canEquip = unlocked && (kind === 'tray' || kind === 'token') && !equipped;
    this.el.btnInspectEquip.style.display = canEquip ? 'block' : 'none';
    this.el.btnInspectEquip.textContent = this.t('inspectEquipNow');
    this.el.btnInspectClose.textContent = this.t('close');
    this.el.inspectModal.classList.add('open');
  }

  evaluateBadges() {
    const pz = this.getCurrentPuzzle();
    let unlockedTokensCnt = 0;
    for (const tk of ATELIER_TOKENS) {
      if (this.isTokenUnlocked(tk)) unlockedTokensCnt++;
    }
    let ch1Clear = true;
    for (let id = 1; id <= 30; id++) {
      if (!this.clearedIds.has(id)) { ch1Clear = false; break; }
    }
    let realDailyCnt = 0;
    for (const dk of this.dailyCleared) {
      if (!DEC_2026_GIFT_SET.has(dk)) realDailyCnt++;
    }

    const checks = {
      first_clear: this.clearedIds.size >= 1,
      flawless_5: this.flawlessTotal >= 5,
      wave_10: this.goldenWaveTotal >= 10,
      streak_5: this.lastStreakBonus || this.winStreak >= 5,
      size_8: this.clearedIds.size >= 1 && (pz.size >= 8 || this.getHighestClearedStage() >= FIRST_8),
      size_10: this.clearedIds.size >= 1 && (pz.size >= 9 || this.getHighestClearedStage() >= FIRST_9),
      stars_50: this.weeklyStars >= 50,
      ch1_done: ch1Clear,
      daily_1: realDailyCnt >= 1,
      dec_done: Array.from(this.completedMonths).some((ym) => ym.endsWith('-12')),
      speed_3: this.speedRelayWinsTotal >= 3,
      collector_6: unlockedTokensCnt >= 6,
    };

    for (const b of WOOD_BADGES) {
      if (checks[b.id] && !this.earnedBadges.has(b.id)) {
        this.earnedBadges.add(b.id);
        if (b.rewardType === 'gold') this.goldAcorns += b.rewardAmt;
        else this.hints += b.rewardAmt;
        const rwTxt = b.rewardType === 'gold'
          ? (this.lang === 'ko' ? `황금 도토리 +${b.rewardAmt}` : `+${b.rewardAmt} Golden Acorn`)
          : (this.lang === 'ko' ? `힌트 +${b.rewardAmt}` : `+${b.rewardAmt} Hint`);
        setTimeout(() => {
          this.showToast(this.t('badgeEarnedToast').replace('{name}', b.name[this.lang]).replace('{reward}', rwTxt));
        }, 700);
      }
    }
  }

  // 3) 나무 리그 & 실시간 클라우드 랭킹 (1·2·3등 입체 시상대 + 판별 최단시간 자유 탐색 + 기록 깨러 도전하기 + 하단 내 순위 고정 바)
  openLeague() {
    this.rankViewStageId = PUZZLES[this.stageIdx].id;
    this.renderRankingModal();
    this.el.metaModal.classList.add('open');
  }

  buildPodiumHtml(rows, isTimeMode) {
    if (!rows || rows.length === 0) return '';
    const r1 = rows[0] || null;
    const r2 = rows[1] || null;
    const r3 = rows[2] || null;
    const slot = (row, rank) => {
      if (!row) {
        return `<div class="podium-slot"><div class="podium-block podium-${rank}">-</div></div>`;
      }
      const val = isTimeMode ? formatTimeMs(row.best_time_ms) : `${this.points(row.total_score)}`;
      const crown = rank === 1 ? '👑' : rank === 2 ? '🥈' : '🥉';
      return `
        <div class="podium-slot">
          <div class="podium-crown">${crown}</div>
          <div class="podium-name">${esc(row.nickname)}</div>
          <div class="podium-val">${val}</div>
          <div class="podium-block podium-${rank}">${rank}</div>
        </div>`;
    };
    return `<div class="podium-wrap">${slot(r2, 2)}${slot(r1, 1)}${slot(r3, 3)}</div>`;
  }

  async renderRankingModal() {
    const viewStageId = Math.max(1, Math.min(PUZZLES.length, this.rankViewStageId || PUZZLES[this.stageIdx].id));
    const maxUnlocked = this.getMaxUnlockedId();
    const canChallenge = viewStageId <= maxUnlocked;

    let curLeague = LEAGUES[0];
    for (const lg of LEAGUES) {
      if (this.weeklyStars >= lg.minStars) curLeague = lg;
    }
    const pips = Array.from({ length: 5 }, (_, i) => `<span class="streak-pip ${i < this.winStreak ? 'on' : ''}">${i < this.winStreak ? '🌰' : '·'}</span>`).join('');

    const stageOptions = PUZZLES.map(
      (pz) => `<option value="${pz.id}" ${pz.id === viewStageId ? 'selected' : ''}>Lv.${pz.id} (${pz.size}×${pz.size})${pz.id > maxUnlocked ? ' 🔒' : ''}</option>`
    ).join('');

    const stageNavHtml =
      this.activeRankTab === 'stage'
        ? `
      <div class="stage-nav-bar">
        <button type="button" class="stage-nav-btn" id="btnRankPrevStage">◀</button>
        <select class="stage-nav-select" id="selRankStage">${stageOptions}</select>
        <button type="button" class="stage-nav-btn" id="btnRankNextStage">▶</button>
      </div>
      <button type="button" class="btn-wood-primary challenge-stage-btn ${canChallenge ? '' : 'locked-btn'}" id="btnChallengeStage" ${canChallenge ? '' : 'disabled'}>
        ${(canChallenge ? this.t('challengeStageBtn') : this.t('challengeLockedBtn')).replace('{n}', viewStageId)}
      </button>`
        : '';

    this.el.metaTitle.textContent = this.t('leagueTitle');
    this.el.metaBody.innerHTML = `
      <div class="nick-row">
        <input type="text" class="nick-input" id="nickInput" maxlength="16" value="${esc(this.ranking.nickname)}" />
        <button type="button" class="nick-save-btn" id="btnSaveNick">${this.t('nickSave')}</button>
      </div>
      <div class="rank-tabs">
        <button type="button" class="rank-tab ${this.activeRankTab === 'global' ? 'active' : ''}" data-rtab="global">${this.t('rankGlobalTab')}</button>
        <button type="button" class="rank-tab ${this.activeRankTab === 'stage' ? 'active' : ''}" data-rtab="stage">${this.t('rankStageTab')}</button>
      </div>
      <div class="league-summary-compact">
        <div class="league-summary-top">
          <span>${curLeague.badge} ${curLeague.name[this.lang]}</span>
          <span>${this.t('leagueStars').replace('{stars}', this.weeklyStars)}</span>
        </div>
        <div class="league-summary-streak">
          <span>🔥 ${this.t('streakTitle')} (${this.winStreak}/5)</span>
          <div class="streak-pips">${pips}</div>
        </div>
      </div>
      ${stageNavHtml}
      <div id="podiumSlot"></div>
      <div class="league-list" id="cloudRankList"><div class="league-row"><span>${this.t('rankLoading')}</span></div></div>
    `;
    if (this.el.myRankSticky) {
      this.el.myRankSticky.style.display = 'flex';
      this.el.myRankSticky.innerHTML = `<span>${this.t('myRankLabel')}</span><span>...</span>`;
    }
    this.el.btnCloseMeta.textContent = this.t('close');

    this.el.metaBody.querySelectorAll('.rank-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.audio.playButtonClick();
        this.activeRankTab = btn.dataset.rtab;
        this.renderRankingModal();
      });
    });

    const btnSaveNick = document.getElementById('btnSaveNick');
    const nickInput = document.getElementById('nickInput');
    btnSaveNick.addEventListener('click', async () => {
      const val = (nickInput.value || '').trim();
      if (!val) {
        this.audio.playWoodError();
        this.vibrate('error');
        this.showToast(this.t('nickRequired'), true);
        nickInput.focus();
        return;
      }
      const res = await this.ranking.setNickname(val);
      if (res && res.ok) {
        this.hasSetNickname = true;
        this.saveProgress();
        this.audio.playAcornPlace(1);
        this.showToast(this.t('nickSaved').replace('{name}', this.ranking.nickname));
        this.renderRankingModal();
      } else {
        this.audio.playWoodError();
        this.vibrate('error');
        const msgKey = res?.reason === 'empty'
          ? 'nickRequired'
          : res?.reason === 'profanity'
            ? 'nickProfanity'
            : res?.reason === 'impersonation'
              ? 'nickImpersonation'
              : 'nickDuplicate';
        this.showToast(this.t(msgKey), true);
        nickInput.focus();
      }
    });

    let topTimeForChallenge = null;
    if (this.activeRankTab === 'stage') {
      document.getElementById('btnRankPrevStage').addEventListener('click', () => {
        this.audio.playButtonClick();
        this.rankViewStageId = Math.max(1, viewStageId - 1);
        this.renderRankingModal();
      });
      document.getElementById('btnRankNextStage').addEventListener('click', () => {
        this.audio.playButtonClick();
        this.rankViewStageId = Math.min(PUZZLES.length, viewStageId + 1);
        this.renderRankingModal();
      });
      document.getElementById('selRankStage').addEventListener('change', (e) => {
        this.audio.playButtonClick();
        this.rankViewStageId = Number(e.target.value);
        this.renderRankingModal();
      });
      const btnCh = document.getElementById('btnChallengeStage');
      if (btnCh && canChallenge) {
        btnCh.addEventListener('click', () => {
          this.audio.playButtonClick();
          this.el.metaModal.classList.remove('open');
          this.switchStage(viewStageId - 1, topTimeForChallenge);
        });
      }
    }

    const listEl = document.getElementById('cloudRankList');
    const podiumEl = document.getElementById('podiumSlot');
    const myStickyEl = document.getElementById('myRankSticky');

    if (this.activeRankTab === 'global') {
      const rows = await this.ranking.fetchGlobalTop(50);
      if (!listEl) return;
      if (rows === null) {
        listEl.innerHTML = `<div class="league-row"><span>${this.t('rankOffline')}</span></div>`;
        myStickyEl.innerHTML = `<span>${this.t('myRankLabel')}</span><span>-</span>`;
      } else if (rows.length === 0) {
        listEl.innerHTML = `<div class="league-row"><span>${this.t('rankEmpty')}</span></div>`;
        myStickyEl.innerHTML = `<span>${this.t('myRankLabel')}</span><span>${this.t('myUnranked')}</span>`;
      } else {
        podiumEl.innerHTML = this.buildPodiumHtml(rows, false);
        listEl.innerHTML = rows
          .map((row, idx) => {
            const isMe = Boolean(row.is_me) || row.player_id === this.ranking.playerId;
            const medal = idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`;
            const crownBadge = row.crowns > 0 ? `<span class="crown-pill">👑 ${row.crowns}</span>` : '';
            return `<div class="league-row ${isMe ? 'me' : ''}"><span>${medal} ${esc(row.nickname)}${crownBadge}</span><strong>${this.points(row.total_score)}</strong></div>`;
          })
          .join('');
        const myIdx = rows.findIndex((r) => Boolean(r.is_me) || r.player_id === this.ranking.playerId);
        if (myIdx >= 0) {
          const me = rows[myIdx];
          myStickyEl.innerHTML = `<span>${this.t('myRankLabel')} #${myIdx + 1} · ${esc(me.nickname)}${me.crowns > 0 ? ` 👑${me.crowns}` : ''}</span><span>${this.points(me.total_score)}</span>`;
        } else {
          myStickyEl.innerHTML = `<span>${this.t('myRankLabel')} (${esc(this.ranking.nickname)})</span><span>${this.t('myUnranked')}</span>`;
        }
      }
    } else {
      const rows = await this.ranking.fetchStageTimeTop(viewStageId, 20);
      if (!listEl) return;
      if (rows === null) {
        listEl.innerHTML = `<div class="league-row"><span>${this.t('rankOffline')}</span></div>`;
        myStickyEl.innerHTML = `<span>Lv.${viewStageId} ${this.t('myRankLabel')}</span><span>-</span>`;
      } else if (rows.length === 0) {
        listEl.innerHTML = `<div class="league-row"><span>${this.t('rankEmpty')}</span></div>`;
        myStickyEl.innerHTML = `<span>Lv.${viewStageId} ${this.t('myRankLabel')}</span><span>${this.t('myUnranked')}</span>`;
      } else {
        topTimeForChallenge = rows[0].best_time_ms;
        podiumEl.innerHTML = this.buildPodiumHtml(rows, true);
        listEl.innerHTML = rows
          .map((row, idx) => {
            const isMe = Boolean(row.is_me) || row.player_id === this.ranking.playerId;
            const medal = idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`;
            return `<div class="league-row ${isMe ? 'me' : ''}"><span>${medal} ${esc(row.nickname)}</span><strong>⏱️ ${formatTimeMs(row.best_time_ms)}</strong></div>`;
          })
          .join('');
        const myIdx = rows.findIndex((r) => Boolean(r.is_me) || r.player_id === this.ranking.playerId);
        if (myIdx >= 0) {
          myStickyEl.innerHTML = `<span>Lv.${viewStageId} #${myIdx + 1} · ${esc(rows[myIdx].nickname)}</span><span>⏱️ ${formatTimeMs(rows[myIdx].best_time_ms)}</span>`;
        } else {
          myStickyEl.innerHTML = `<span>Lv.${viewStageId} ${this.t('myRankLabel')}</span><span>${this.t('myUnranked')}</span>`;
        }
      }
    }
  }

  // 시험판 전용: 표정 방식을 폰에서 바로 비교한다 (정식 버전에는 나오지 않음)
  addStyleSwitch() {
    const KEY = 'doku_test_cast_style';
    const STYLES = [
      { still: true, guide: 'guide', ko: '1 안내역에 팔다리', en: '1 Guide with limbs' },
      { still: true, guide: 'acorn', ko: '2 안내역도 팔다리 없음', en: '2 Guide without limbs' },
      { still: false, guide: '', ko: '3 판 위 도토리도 표정', en: '3 Faces on the board' },
    ];
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'btn-wood-secondary'; b.id = 'btnTestFaces';
    let i = Number(localStorage.getItem(KEY)) % STYLES.length || 0;
    const apply = () => {
      const s = STYLES[i];
      this.setCastStyle(s.still, s.guide);
      b.textContent = this.lang === 'ko' ? `[시험] 도토리 : ${s.ko}` : `[Test] Acorn : ${s.en}`;
    };
    b.addEventListener('click', () => { i = (i + 1) % STYLES.length; localStorage.setItem(KEY, i); this.audio.playButtonClick(); apply(); });
    document.getElementById('btnGuideAgain').before(b);
    apply();
  }

  points(n) { return Number(n).toLocaleString() + (this.lang === 'ko' ? '점' : ' pts'); }

  // 광고를 실제로 보여줄 때만 단추에 (광고 보기)를 붙인다
  adLabel(key) {
    const on = REWARD_ADS && window.AndroidAds && typeof window.AndroidAds.showRewarded === 'function';
    return this.t(key) + (on ? this.t('adWatchSuffix') : '');
  }

  // 뒤로 가기: 맨 위에 열린 창 하나를 닫는다. 닫았으면 true, 닫을 창이 없으면 false
  closeTopLayer() {
    const e = this.el; const open = (m) => m && m.classList.contains('open');
    if (this.partySkip) { this.partySkip(); return true; }
    if (open(e.inspectModal)) { e.inspectModal.classList.remove('open'); return true; }
    if (open(e.confirmModal)) { document.getElementById('btnConfirmCancel')?.click(); return true; }
    if (open(e.rewardModal)) { document.getElementById('btnRewardLater')?.click(); return true; }
    if (open(e.codexModal)) { this.codexBack(); return true; }
    if (open(e.updateModal)) { document.getElementById('btnUpdateLater')?.click(); return true; }
    if (open(e.guideModal)) { document.getElementById('btnGuideOk')?.click(); return true; }
    for (const m of [e.speedModal, e.levelModal, e.metaModal, e.settingsModal]) if (open(m)) { m.classList.remove('open'); return true; }
    if (open(e.dailyInviteModal)) { document.getElementById('btnDailyInviteLater')?.click(); return true; }
    if (open(e.hintSpotlight)) { document.getElementById('btnHintCancel')?.click(); return true; }
    return false;
  }

  showToast(msg, isErr = false) {
    clearTimeout(this.toastTimer);
    this.el.toast.textContent = msg;
    this.el.toast.classList.toggle('error', isErr);
    this.hush();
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

  // 화면 낭독기가 읽는 이름도 고른 언어에 맞춘다
  renderA11yLabels() {
    for (const [id, text] of Object.entries(this.t('aria'))) {
      document.getElementById(id)?.setAttribute('aria-label', text);
    }
  }

  renderAll() {
    this.renderA11yLabels();
    if (this.el.trayImg) {
      const traySrc = this.getActiveTrayImg();
      this.el.trayImg.src = traySrc;
      const EDGE_PAIRS = {
        birch: ['#e3d1b9', '#c1b8a9'],
        walnut: ['#835a3a', '#654931'],
        cherry: ['#dc8542', '#b47444'],
        hinoki: ['#f1dbb6', '#cfc1a7'],
        bamboo: ['#d7cd85', '#b6b37e'],
        mahogany: ['#8c4028', '#6d3423'],
      };
      const [edgeL, edgeR] = EDGE_PAIRS[this.selectedTray] || EDGE_PAIRS.birch;
      document.documentElement.style.setProperty('--tray-edge-l', edgeL);
      document.documentElement.style.setProperty('--tray-edge-r', edgeR);
      if (this.el.viewport) {
        this.el.viewport.style.setProperty('--tray-bg-url', `url('../${traySrc}')`);
      }
    }
    document.documentElement.lang = this.lang;
    document.title = this.lang === 'ko' ? '도쿠도쿠 (DokuDoku) — 북유럽 논리 퍼즐' : 'DokuDoku — Cozy Wooden Logic Puzzle';
    if (this.el.lblNavDaily) this.el.lblNavDaily.textContent = this.t('lblDaily') || (this.lang === 'ko' ? '달력' : 'Daily');
    if (this.el.lblNavAtelier) this.el.lblNavAtelier.textContent = this.t('lblAtelier') || (this.lang === 'ko' ? '공방' : 'Shop');
    if (this.el.lblNavLeague) this.el.lblNavLeague.textContent = this.t('lblLeague') || (this.lang === 'ko' ? '랭킹' : 'Rank');

    const pz = this.getCurrentPuzzle();
    const diffPrefix =
      !this.dailyModeKey && pz.diff === 'boss'
        ? '👑 '
        : !this.dailyModeKey && pz.diff === 'hard'
          ? '🔥 '
          : '';
    this.el.btnLevelPicker.classList.toggle('pill-hard', !this.dailyModeKey && !this.speedMode && pz.diff === 'hard');
    this.el.btnLevelPicker.classList.toggle('pill-boss', !this.dailyModeKey && !this.speedMode && pz.diff === 'boss');
    this.el.btnLevelPicker.textContent = this.tutorialMode
      ? this.t('tutTag')
      : this.speedMode
        ? this.t('speedTag').replace('{score}', String(this.speedScore))
        : this.dailyModeKey
          ? this.t('dailyTag').replace('{date}', this.dailyModeKey.slice(5))
          : `${diffPrefix}${this.t('levelLabel').replace('{n}', pz.id)} ▾`;

    if (this.el.btnSpeedRelay) {
      this.el.btnSpeedRelay.classList.toggle('active-speed', this.speedMode || this.tutorialMode);
      this.el.btnSpeedRelay.textContent = this.tutorialMode
        ? this.t('tutSkipBtn')
        : this.speedMode
          ? (this.lang === 'ko' ? '✕종료' : '✕Exit')
          : this.t('speedBtnLabel');
    }
    this.renderAmbientParticles();

    if (this.el.targetGoalPill) {
      if (!this.dailyModeKey && this.challengeTargetMs) {
        this.el.targetGoalPill.textContent = this.t('targetGoalLabel').replace('{time}', formatTimeMs(this.challengeTargetMs));
        this.el.targetGoalPill.style.display = 'inline-block';
      } else {
        this.el.targetGoalPill.style.display = 'none';
      }
    }

    this.renderModeState();
    this.renderItemBadges();
    this.renderBeads();
    this.renderRegionBar();
    this.renderCoach();
    this.renderBoard();
    this.justLoaded = false;
    this.renderModals();
  }

  renderItemBadges() {
    // 다 떨어지면 숫자 대신 광고로 채울 수 있다는 표시
    for (const [el, n] of [[this.el.hintBadge, this.hints], [this.el.goldBadge, this.goldAcorns], [this.el.shieldBadge, this.shields]]) {
      if (!el) continue;
      el.textContent = n > 0 ? String(n) : '▶';
      el.classList.toggle('ad-badge', n <= 0);
    }
  }

  renderRegionBar() {
    const counts = this.engine.getRegionCounts();
    const targets = this.engine.regTargets;
    const totalIcons = targets.reduce((a, b) => a + b, 0);
    const compact = totalIcons >= 7;
    this.el.regionBar.classList.toggle('compact', compact);
    const tokenImg = this.getActiveTokenImg();
    const showRegionTip = !this.tutorialMode && !this.seenRegionBarTip && !this.dailyModeKey && this.getCurrentPuzzle().id >= 2;
    let tipAssigned = false;
    let html = '';
    for (let reg = 0; reg < targets.length; reg++) {
      const pal = WOOD_PALETTE[reg % WOOD_PALETTE.length];
      const need = targets[reg];
      const have = counts[reg];
      for (let k = 0; k < need; k++) {
        const isDone = k < have;
        const isTipTarget = showRegionTip && !isDone && !tipAssigned;
        if (isTipTarget) tipAssigned = true;
        html += `
          <div class="reg-badge ${isDone ? 'solved' : ''} ${need === 2 ? 'twin-pip' : ''} ${isTipTarget ? 'tip-pulse' : ''}" data-reg="${reg}" title="${pal.name[this.lang]}">
            ${
              isDone
                ? `<img class="reg-acorn" src="${tokenImg}" alt="" />`
                : buildTokenSilhouette(this.selectedToken, pal.fill, pal.edge)
            }
            ${isTipTarget ? '<span class="reg-tip-hand">👆</span>' : ''}
          </div>`;
      }
    }
    this.el.regionBar.innerHTML = html;
    this.orderBar();
    // (C) 상단 색상 아이콘 터치 → 보드판에서 해당 색 구역 반짝임 (+ 첫 터치 시 시연 완료 처리)
    this.el.regionBar.querySelectorAll('.reg-badge').forEach((badge) => {
      badge.addEventListener('click', () => {
        const regIdx = Number(badge.dataset.reg);
        this.audio.playWoodTick(1);
        this.vibrate('tap');
        this.flashRegion(regIdx);
        if (!this.seenRegionBarTip && !this.dailyModeKey && this.getCurrentPuzzle().id >= 2) {
          this.seenRegionBarTip = true;
          this.saveProgress();
          this.renderRegionBar();
          this.renderCoach();
          this.showToast(this.t('regionTipDone'));
        }
      });
    });
  }

  flashRegion(regIdx) {
    const tiles = this.el.boardGrid.querySelectorAll('.wood-tile');
    tiles.forEach((tile) => {
      const r = Number(tile.dataset.r);
      const c = Number(tile.dataset.c);
      if (this.engine.regions[r] && this.engine.regions[r][c] === regIdx) {
        tile.classList.remove('tile-reg-focus');
        void tile.offsetWidth;
        tile.classList.add('tile-reg-focus');
      }
    });
  }

  flashGoldenWave(cells, originR, originC) {
    if (!cells || cells.length === 0) return;
    const waveMap = new Map();
    for (const [rr, cc] of cells) {
      waveMap.set(`${rr},${cc}`, Math.abs(rr - originR) + Math.abs(cc - originC));
    }
    this.el.boardGrid.querySelectorAll('.wood-tile').forEach((tile) => {
      const k = `${tile.dataset.r},${tile.dataset.c}`;
      if (waveMap.has(k)) {
        tile.style.setProperty('--gwave-delay', `${waveMap.get(k) * 42}ms`);
        tile.classList.remove('tile-gold-wave');
        void tile.offsetWidth;
        tile.classList.add('tile-gold-wave');
        setTimeout(() => tile.classList.remove('tile-gold-wave'), 760);
      }
    });
  }

  renderCoach() {
    if (this.engine.cleared || this.engine.gameOver) {
      this.el.coachBar.classList.remove('visible');
      return;
    }
    if (this.tutorialMode) {
      const stepKey = this.interactiveTutStep >= 1 && this.interactiveTutStep <= 9
        ? `tutLive${this.interactiveTutStep}`
        : 'tutLiveDone';
      this.el.coachBar.textContent = this.t(stepKey);
      this.el.coachBar.classList.add('visible');
      return;
    }
    if (!this.seenRegionBarTip && !this.dailyModeKey && this.getCurrentPuzzle().id >= 2) {
      this.el.coachBar.textContent = this.t('regionTipPrompt');
      this.el.coachBar.classList.add('visible');
      return;
    }
    this.el.coachBar.classList.remove('visible');
  }

  renderModeState() {
    const pz = this.getCurrentPuzzle();
    // 하단 사용법은 10단계까지만 표시 (11단계부터는 깔끔하게 숨김)
    const showTip = !this.dailyModeKey && pz.id <= 10;
    this.el.tipBar.style.display = showTip ? 'block' : 'none';
    this.el.tipBar.textContent = this.t('tipMark');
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
    const isNine = n >= 9;
    const curPz = this.getCurrentPuzzle();
    const boardSig = `${curPz?.id || 0}:${n}:${this.tutorialMode ? 't' : 'n'}:${this.dailyModeKey || ''}`;
    const reuseDom =
      !this.justLoaded &&
      this.el.boardGrid.dataset.boardSig === boardSig &&
      this.el.boardGrid.childElementCount === n * n;

    this.el.boardGrid.classList.toggle('dense-grid', isDense);
    this.el.boardGrid.style.gridTemplateColumns = `repeat(${n}, minmax(0, 1fr))`;
    this.el.boardGrid.style.gridTemplateRows = `repeat(${n}, minmax(0, 1fr))`;
    if (!reuseDom) {
      this.el.boardGrid.innerHTML = '';
      this.el.boardGrid.dataset.boardSig = boardSig;
    }

    const outerPad = isNine ? '1.5px' : isDense ? '2.2px' : '3.2px';
    const innerPad = isNine ? '0.5px' : isDense ? '0.75px' : '1px';
    const outerRad = isNine ? '6px' : isDense ? '9px' : '13px';
    const innerRad = isNine ? '2px' : isDense ? '3px' : '4.5px';
    const activeTokenImg = this.getActiveTokenImg();

    // 각 ×2 쌍둥이 구역의 첫 번째 칸을 찾아 ×2 배지 표시
    const twinAnchor = new Set();
    const seenTwinReg = new Set();
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const rg = regions[r][c];
        if (this.engine.regTargets[rg] === 2 && !seenTwinReg.has(rg)) {
          seenTwinReg.add(rg);
          twinAnchor.add(`${r},${c}`);
        }
      }
    }

    const tutTargets = this.getInteractiveTutTargets();
    const tutKeySet = new Set(tutTargets.map(([tr, tc]) => `${tr},${tc}`));
    const tutGuide = this.getTutDragGuide(tutTargets);
    const tutHandKey = tutGuide ? `${tutGuide.start[0]},${tutGuide.start[1]}` : '';
    // 초보 구간(1~30단계) 전용 자동 도우미: 도토리 놓을 자리가 딱 1칸 남은 색 구역만 은은하게 반짝임 (31단계부터 자동 종료)
    const singletonSet =
      !this.dailyModeKey && curPz && curPz.id <= 6
        ? this.engine.getSingletonRegionCells()
        : new Set();

    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const reg = regions[r][c];
        const blocked = this.engine.isBlocked(r, c);
        const ice = this.engine.getIce(r, c);
        // 바위 자리는 판이 끊긴 것처럼 보이게 이웃 칸과 잇지 않는다
        const joins = (rr, cc) => !blocked && regions[rr][cc] === reg && !this.engine.isBlocked(rr, cc);
        const pal = WOOD_PALETTE[reg % WOOD_PALETTE.length];
        const state = this.engine.grid[r][c];
        const mossed = this.engine.isMoss(r, c);
        const compDir = this.engine.getCompass(r, c);
        const isHint = this.hintCell && this.hintCell[0] === r && this.hintCell[1] === c;

        const sameT = r > 0 && joins(r - 1, c);
        const sameB = r < n - 1 && joins(r + 1, c);
        const sameL = c > 0 && joins(r, c - 1);
        const sameR = c < n - 1 && joins(r, c + 1);

        const slotIdx = r * n + c;
        let cellWrap;
        let tile;
        if (reuseDom) {
          cellWrap = this.el.boardGrid.children[slotIdx];
          tile = cellWrap.firstElementChild;
          cellWrap.className = 'tile-slot';
          tile.className = 'wood-tile';
          tile.innerHTML = '';
        } else {
          cellWrap = document.createElement('div');
          cellWrap.className = 'tile-slot';
          cellWrap.style.paddingTop = sameT ? innerPad : outerPad;
          cellWrap.style.paddingBottom = `calc(${sameB ? innerPad : outerPad} + ${isNine ? 2 : isDense ? 2.6 : 3.4}px)`;
          cellWrap.style.paddingLeft = sameL ? innerPad : outerPad;
          cellWrap.style.paddingRight = sameR ? innerPad : outerPad;

          tile = document.createElement('button');
          tile.type = 'button';
          tile.className = 'wood-tile';
          tile.dataset.r = r;
          tile.dataset.c = c;
          if (this.justLoaded) {
            tile.classList.add('tile-intro');
            tile.style.animationDelay = `${(r + c) * (isDense ? 18 : 28)}ms`;
          }
          const rTL = !sameT && !sameL ? outerRad : innerRad;
          const rTR = !sameT && !sameR ? outerRad : innerRad;
          const rBR = !sameB && !sameR ? outerRad : innerRad;
          const rBL = !sameB && !sameL ? outerRad : innerRad;
          tile.style.borderRadius = `${rTL} ${rTR} ${rBR} ${rBL}`;
        }
        tile.style.setProperty('--gx', `${(c / (n - 1)) * 100}%`);
        tile.style.setProperty('--gy', `${(r / (n - 1)) * 100}%`);
        tile.style.setProperty('--gs', `${n * 100}%`);
        tile.style.setProperty('--tile-fill', blocked ? '#8F7253' : mossed ? '#7A916B' : pal.fill);
        tile.style.setProperty('--tile-edge', blocked ? '#7A5F43' : mossed ? '#5D7350' : pal.edge);
        tile.style.setProperty('--tile-deep', blocked ? '#6B5138' : mossed ? '#495D3E' : pal.deep);

        if (blocked) tile.classList.add('rock-tile');
        if (ice) tile.classList.add('ice-tile');
        if (mossed) {
          tile.classList.add('moss-tile');
          if (state === 1) tile.classList.add('has-moss-x');
        }
        if (isHint && state !== 2) tile.classList.add('hint-pulse');
        if (tutKeySet.has(`${r},${c}`)) tile.classList.add('tut-glow');
        if (state === 0 && singletonSet.has(`${r},${c}`)) tile.classList.add('tile-singleton-glow');
        if (state === 2) tile.classList.add('has-acorn');

        if (twinAnchor.has(`${r},${c}`) && !mossed) {
          tile.insertAdjacentHTML('beforeend', '<span class="twin-tag">×2</span>');
        }
        if (compDir && !mossed) {
          tile.insertAdjacentHTML('beforeend', buildCompassSvg(compDir, state === 1 || state === 3 ? 'cornered' : ''));
        }

        if (blocked) {
          tile.insertAdjacentHTML('beforeend', rockImg(r, c));
        } else if (mossed) {
          tile.insertAdjacentHTML('beforeend', '<span class="moss-tuft">🌿</span>');
          if (state === 1) {
            tile.insertAdjacentHTML('beforeend', buildCarvedXSvg('#36492B'));
            const wDist = this.autoWaveMap.get(`${r},${c}`);
            if (wDist !== undefined && tile.lastElementChild) {
              tile.lastElementChild.classList.add('x-wave');
              tile.lastElementChild.style.setProperty('--wave-delay', `${wDist * 36}ms`);
            }
          }
        } else {
          if (this.patternAid && state === 0 && !compDir) {
            tile.insertAdjacentHTML('beforeend', getCarvedPattern(reg));
          }
          if (state === 1) {
            tile.insertAdjacentHTML('beforeend', buildCarvedXSvg(pal.carve));
            const wDist = this.autoWaveMap.get(`${r},${c}`);
            if (wDist !== undefined && tile.lastElementChild) {
              tile.lastElementChild.classList.add('x-wave');
              tile.lastElementChild.style.setProperty('--wave-delay', `${wDist * 36}ms`);
            }
          } else if (state === 3) {
            tile.insertAdjacentHTML('beforeend', buildCarvedXSvg('#B84B3C'));
            tile.lastElementChild.classList.add('is-error');
            if (this.justErrorKey === `${r},${c}`) tile.lastElementChild.classList.add('is-late');
          } else if (state === 2) {
            const img = document.createElement('img');
            img.className = 'acorn-img';
            if (this.justPlacedKey === `${r},${c}`) {
              img.classList.add('just-placed');
              tile.insertAdjacentHTML('beforeend', '<span class="tile-wood-ripple"></span>');
            }
            img.src = activeTokenImg;
            img.alt = this.lang === 'ko' ? '나무 말' : 'Wooden piece';
            img.style.setProperty('--idle-delay', `${((r * 3 + c * 5) % 7) * 0.45}s`);
            tile.appendChild(img);
          }
        }

        if (ice) tile.insertAdjacentHTML('beforeend', iceImg(ice));

        if (tutHandKey === `${r},${c}`) {
          cellWrap.classList.add('tut-hand-slot');
          tile.classList.add('tut-hand-tile');
          if (tutGuide.mode === 'drag') {
            const span = tutGuide.dir === 'H' ? tutGuide.dx : tutGuide.dy;
            const railCls = tutGuide.dir === 'H' ? 'rail-h' : 'rail-v';
            tile.insertAdjacentHTML(
              'beforeend',
              `<span class="tut-drag-rail ${railCls}" style="--span:${span}"></span>
               <span class="tut-hand-track" style="--dx:${tutGuide.dx};--dy:${tutGuide.dy}">
                 <span class="tut-hand drag-slide">👆</span>
               </span>`
            );
          } else {
            tile.insertAdjacentHTML(
              'beforeend',
              `<span class="tut-hand ${tutGuide.mode === 'double' ? 'double-tap' : ''}">👆</span>`
            );
          }
        }

        if (!reuseDom) {
          tile.addEventListener('pointerdown', (e) => {
            e.preventDefault();
            this.onTileDown(r, c);
          });
          tile.addEventListener('pointerenter', () => {
            if (this.isDragging && !this.placeMode) {
              const res = this.engine.setMark(r, c, this.dragTarget);
              if (res !== null) {
                this.onCastMark(r, c, res);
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
                this.advanceInteractiveTutorialIfReady();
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

    this.drawFoes();
    this.syncCast(boardSig);

    // 2~30단계 1칸 남음 자동 반짝임이 처음 등장한 순간 시연 설명 자동 표시 (5×5 튜토리얼 및 1단계에서는 방해 금지)
    if (
      !this.tutorialMode &&
      curPz &&
      curPz.id >= 2 &&
      !this.seenSingleGlowTip &&
      singletonSet.size > 0 &&
      this.interactiveTutStep === 0 &&
      !this.engine.cleared &&
      !this.el.guideModal?.classList.contains('open') &&
      !this.el.dailyInviteModal?.classList.contains('open') &&
      !this.el.welcomeModal?.classList.contains('open') &&
      !this.el.tutModal?.classList.contains('open')
    ) {
      this.seenSingleGlowTip = true;
      this.saveProgress();
      setTimeout(() => {
        if (!this.engine.cleared && !this.el.guideModal?.classList.contains('open')) {
          this.openDemoGuide('singleton', this.t('singleGlowTitle'), this.t('singleGlowDesc'));
        }
      }, 280);
    }
  }

  executePlaceAcorn(r, c) {
    this.engine.clearObstacle(r, c);
    const useAutoCross = this.autoCrossEnabled && this.isAutoCrossUnlocked() && this.autoCrossUses > 0;
    const res = this.engine.placeAcorn(r, c, useAutoCross);
    if (res.ok) {
      this.hintCell = null;
      this.autoWaveMap.clear();
      if (res.autoMarked && res.autoMarked.length > 0) {
        const seenDists = new Set();
        for (const item of res.autoMarked) {
          this.autoWaveMap.set(`${item.r},${item.c}`, item.dist);
          if (!seenDists.has(item.dist)) {
            seenDists.add(item.dist);
            setTimeout(() => this.audio.playWoodTick(item.dist), item.dist * 36);
          }
        }
        setTimeout(() => this.autoWaveMap.clear(), 650);
      }
      this.audio.playAcornPlace(res.combo);
      this.vibrate('place');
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
          this.flashRowCol(r, c);
        }, 160);
      }
      if (res.waveCells && res.waveCells.length > 0 && !res.cleared) {
        this.goldenWaveTotal += 1;
        setTimeout(() => {
          this.audio.playGoldenWaveChord();
          this.flashGoldenWave(res.waveCells, r, c);
        }, 90);
      }
      this.justPlacedKey = `${r},${c}`;
      // 너구리가 도착해서 집어 갈 때까지 훔친 도토리를 잠깐 그대로 보여 준다
      if (res.foe.stolen) {
        this.cast.hold = String(res.foe.stolen);
        setTimeout(() => { this.cast.hold = ''; this.renderBoard(); }, 600);
      }
      setTimeout(() => { this.justPlacedKey = ''; }, 380);
      // 오늘의 미션 E: 3연속 콤보 달성 체크
      this.ensureDailyMissions();
      if (res.combo >= 3 && !this.dailyMissions.combo3) {
        this.dailyMissions.combo3 = true;
        this.dailyMissions.claimedCombo3 = true;
        this.weeklyStars += 3;
        this.saveProgress();
        const rwTxt = this.lang === 'ko' ? '별 +3' : '+3 Stars';
        this.showToast(this.t('missionRewardToast').replace('{reward}', rwTxt));
      }
      const hopped = Boolean(this.engine.squirrel) && !res.cleared && this.engine.moveSquirrel();
      this.advanceInteractiveTutorialIfReady();
      this.renderRegionBar();
      this.renderCoach();
      this.renderBoard();
      this.onCastPlace(r, c, res);
      if (hopped) this.onCastSquirrel(false);
      this.onFoes(res.foe);
      if (res.cleared) {
        this.handleStageClear();
      }
    } else if (res.refused) {
      this.onRefused(r, c);
    } else if (res.blocked) {
      if (!this.tapFoe(r, c)) this.onCastRock(r, c);
    } else if (res.mistake) {
      this.winStreak = 0;
      this.saveProgress();
      this.vibrate('error');
      this.renderBeads();
      this.justErrorKey = `${r},${c}`;
      setTimeout(() => { this.justErrorKey = ''; }, 1300);
      this.renderBoard();
      this.onCastMistake(r, c, res);
      const errEngine = this.engine.puzzle;
      setTimeout(() => {
        if (this.engine.puzzle !== errEngine || this.engine.grid[r][c] !== 3) return;
        this.flashConflicts(r, c);
        this.showToast(res.guarded ? this.ft('guarded') : this.t(res.reason), !res.guarded);
        this.renderShield();
      }, 330);
      if (res.gameOver) {
        if (this.speedMode) {
          setTimeout(() => {
            if (this.speedMode) {
              this.engine.load(this.getSpeedRelayPuzzle());
              this.renderAll();
            }
          }, 1300);
        } else {
          setTimeout(() => this.renderModals(), 2700);
        }
      }
    }
  }

  // 오답 시 충돌한 기존 말들과 오답 칸을 동시에 붉게 흔들어 시각화!
  flashConflicts(r, c) {
    const n = this.engine.size;
    const reg = this.engine.regions[r][c];
    const hitKeys = new Set([`${r},${c}`]);
    const acornHits = [];
    for (let rr = 0; rr < n; rr++) {
      for (let cc = 0; cc < n; cc++) {
        if (this.engine.grid[rr][cc] !== 2) continue;
        const sameRow = rr === r;
        const sameCol = cc === c;
        const sameReg = this.engine.regions[rr][cc] === reg;
        const adj = Math.abs(rr - r) <= 1 && Math.abs(cc - c) <= 1;
        if (sameRow || sameCol || sameReg || adj) {
          hitKeys.add(`${rr},${cc}`);
          acornHits.push([rr, cc]);
        }
      }
    }
    this.el.boardGrid.querySelectorAll('.wood-tile').forEach((tile) => {
      if (hitKeys.has(`${tile.dataset.r},${tile.dataset.c}`)) {
        tile.classList.add('conflict-flash');
      }
    });
    return acornHits;
  }

  flashRowCol(r, c) {
    this.el.boardGrid.querySelectorAll('.wood-tile').forEach((tile) => {
      if (Number(tile.dataset.r) === r || Number(tile.dataset.c) === c) {
        tile.classList.remove('line-flash');
        void tile.offsetWidth;
        tile.classList.add('line-flash');
      }
    });
  }

  playClearCelebration(done) {
    this.vibrate('clear');
    // 판 위에서 잠깐 환호한 뒤 짧은 영상, 그다음 결과창. 영상이 아직 없으면 예전처럼 춤만 춘다
    if (this.filmReady()) this.partyThen(() => this.playFilm(done), 1300); else this.partyThen(done);
  }

  checkAndShowNewReward() {
    // 30단계(가로·세로 자동 × 5판 무료 이용권) 해금 축포 팝업
    if (this.isAutoCrossUnlocked() && !this.claimedRewards.has('feature:autoCross')) {
      this.claimedRewards.add('feature:autoCross');
      this.saveProgress();
      this.showFeatureUnlockPopup({
        kind: 'feature',
        id: 'autoCross',
        img: 'assets/ico_broom.png',
        name: { ko: '가로·세로 자동 ×', en: 'Auto × Row & Col' },
        subKey: 'featAutoCrossSub',
      });
      return true;
    }
    if (!this.rewardPopupEnabled) return false;
    for (const tk of ATELIER_TOKENS) {
      const key = `token:${tk.id}`;
      if (this.isTokenUnlocked(tk) && !this.claimedRewards.has(key) && tk.img) {
        this.claimedRewards.add(key);
        this.saveProgress();
        this.showRewardPopup({ kind: 'token', id: tk.id, img: tk.img, name: tk.name });
        return true;
      }
    }
    for (const tr of ATELIER_TRAYS) {
      const key = `tray:${tr.id}`;
      if (this.isTrayUnlocked(tr) && !this.claimedRewards.has(key)) {
        this.claimedRewards.add(key);
        this.saveProgress();
        this.showRewardPopup({ kind: 'tray', id: tr.id, img: tr.thumb, name: tr.name });
        return true;
      }
    }
    return false;
  }

  showFeatureUnlockPopup(item) {
    this.pendingReward = item;
    this.stopMiniBoardDemo();
    if (item.id === 'autoCross' && this.el.rewardDemoBox) {
      this.showHero('reward', this.el.rewardPreviewImg, null);
      this.el.rewardDemoBox.style.display = 'block';
      this.startMiniBoardDemo(this.el.rewardDemoBox, 'autoCross');
    } else {
      if (this.el.rewardDemoBox) this.el.rewardDemoBox.style.display = 'none';
      this.el.rewardPreviewImg.src = item.img;
      this.showHero('reward', this.el.rewardPreviewImg, 'feature');
    }
    this.el.rewardTitle.textContent = this.t('featUnlockTitle');
    this.el.rewardSub.textContent = this.t(item.subKey);
    this.el.btnRewardEquip.textContent = this.t('featEnableNow');
    this.el.btnRewardLater.textContent = this.t('featEnableLater');
    this.el.rewardModal.classList.add('open');
  }

  showRewardPopup(item) {
    this.pendingReward = item;
    this.stopMiniBoardDemo();
    if (this.el.rewardDemoBox) this.el.rewardDemoBox.style.display = 'none';
    this.el.rewardPreviewImg.src = item.img;
    this.showHero('reward', this.el.rewardPreviewImg, item.kind, item.id, 'dance2');
    this.audio.playClear();
    this.el.rewardTitle.textContent = this.t('rewardUnlockTitle');
    this.el.rewardSub.textContent = this.t('rewardUnlockSub').replace('{name}', item.name[this.lang]);
    this.el.btnRewardEquip.textContent = this.t('rewardEquipNow');
    this.el.btnRewardLater.textContent = this.t('rewardLater');
    this.el.rewardModal.classList.add('open');
  }

  renderAmbientParticles() {
    if (!this.el.ambientLayer) return;
    const month = new Date().getMonth();
    const sig = `${this.selectedTray}:${month}`;
    if (this.ambientSig === sig) return;
    this.ambientSig = sig;

    const makeMotes = (offsetIdx) => {
      let buf = '';
      for (let i = 0; i < 9; i++) {
        const idx = i + offsetIdx;
        const sx = Math.round(5 + ((idx * 37) % 90));
        const dx = ((idx % 2 === 0 ? 1 : -1) * (12 + ((idx * 9) % 24)));
        const dur = (6.2 + (idx % 4) * 1.4).toFixed(1);
        const del = (-(idx * 0.9)).toFixed(1);
        if (this.selectedTray === 'cherry') {
          const sz = 12 + (idx % 3) * 2;
          buf += `<span class="ambient-mote petal" style="--sx:${sx}%;--dx:${dx}px;--dur:${dur}s;--del:${del}s;--sz:${sz}px"></span>`;
        } else if (this.selectedTray === 'bamboo') {
          const sz = 7 + (idx % 3) * 2;
          buf += `<span class="ambient-mote dot-mote firefly" style="--sx:${sx}%;--dx:${dx}px;--dur:${dur}s;--del:${del}s;--sz:${sz}px"></span>`;
        } else if (month === 11) {
          const sz = 12 + (idx % 3) * 2;
          const glyph = idx % 3 === 0 ? '❅' : '❄️';
          buf += `<span class="ambient-mote flake" style="--sx:${sx}%;--dx:${dx}px;--dur:${dur}s;--del:${del}s;--sz:${sz}px"></span>`;
        } else {
          const sz = 7 + (idx % 4) * 2;
          buf += `<span class="ambient-mote dot-mote" style="--sx:${sx}%;--dx:${dx}px;--dur:${dur}s;--del:${del}s;--sz:${sz}px"></span>`;
        }
      }
      return buf;
    };

    this.el.ambientLayer.innerHTML = `
      <div class="ambient-zone ambient-zone-top">${makeMotes(0)}</div>
      <div class="ambient-zone ambient-zone-bottom">${makeMotes(10)}</div>
    `;
  }

  handleStageClear() {
    if (this.tutorialMode) {
      this.hasCompletedTutorial = true;
      this.seenBalloons = true;
      this.interactiveTutStep = 0;
      this.saveProgress();
      this.playClearCelebration(() => this.renderModals());
      return;
    }
    if (this.speedMode) {
      this.speedScore += 1;
      this.speedRelayWinsTotal += 1;
      this.speedRelayBest = Math.max(this.speedRelayBest, this.speedScore);
      this.speedEndMs += 3000;
      this.weeklyStars += 1;
      this.evaluateBadges();
      this.saveProgress();
      this.renderItemBadges();
      this.audio.sfx('star3', { delay: 0.2 });
      this.cast.confetti(26);
      this.cast.all.forEach((q, i) => q.play('cheer', 0.2 + i * 0.03));
      this.mascot.play('flip');
      this.showToast(this.t('speedPlusSec'));
      setTimeout(() => {
        if (!this.speedMode) return;
        this.justLoaded = true;
        this.engine.load(this.getSpeedRelayPuzzle());
        this.renderAll();
      }, 780);
      return;
    }

    const earnedStars = this.engine.mistakes === 0 ? 3 : 1;
    if (this.engine.mistakes === 0) this.flawlessTotal += 1;
    this.weeklyStars += earnedStars;
    this.lastStreakBonus = false;

    if (this.engine.mistakes === 0) {
      this.winStreak += 1;
      if (this.winStreak >= 5) {
        this.winStreak = 0;
        this.hints += 1;
        this.lastStreakBonus = true;
      }
    } else {
      this.winStreak = 0;
    }

    this.lastDailyRewardGranted = false;
    if (this.dailyModeKey) {
      const firstDailyClear = !this.dailyCleared.has(this.dailyModeKey);
      this.dailyCleared.add(this.dailyModeKey);
      if (firstDailyClear) {
        this.hints += 1;
        this.lastDailyRewardGranted = true;
      }
      // 재미요소 D: 데일리 연속 출석 불꽃 보너스 (3일·7일 달성 시)
      const dStreak = this.getDailyStreak();
      if (dStreak >= 3 && !this.dailyStreakClaimed.has('streak3')) {
        this.dailyStreakClaimed.add('streak3');
        this.hints += 1;
        setTimeout(() => this.showToast(this.t('dailyStreakBonus3')), 1500);
      } else if (dStreak >= 7 && !this.dailyStreakClaimed.has('streak7')) {
        this.dailyStreakClaimed.add('streak7');
        this.goldAcorns += 1;
        setTimeout(() => this.showToast(this.t('dailyStreakBonus7')), 1500);
      }
      // 해당 월 모든 날짜 완주 여부 체크 → 월별 계절 한정 소품 말 해금!
      const [yStr, mStr] = this.dailyModeKey.split('-');
      const yNum = Number(yStr);
      const mIdx = Number(mStr) - 1;
      const mp = this.getMonthProgress(yNum, mIdx);
      if (mp.done >= mp.total && !this.completedMonths.has(mp.ym)) {
        this.completedMonths.add(mp.ym);
        const mr = MONTHLY_REWARDS[mIdx];
        if (mr.gold) this.goldAcorns += mr.gold;
        setTimeout(() => {
          this.showToast(
            this.t('dailyMonthComplete')
              .replace('{month}', mIdx + 1)
              .replace('{icon}', mr.icon)
              .replace('{reward}', mr[this.lang])
          );
        }, 1200);
      }
    } else {
      const pzId = PUZZLES[this.stageIdx].id;
      this.clearedIds.add(pzId);
      // 재미요소 B: 단계별 별 3개(노미스) 도장 저장 및 챕터 올 ★★★ 정복 보너스
      this.stageStars[pzId] = Math.max(this.stageStars[pzId] || 0, earnedStars);
      const chIdx = TEST_ALL ? -1 : CHAPTERS.findIndex((ch) => pzId >= ch.range[0] && pzId <= ch.range[1]);
      if (chIdx >= 0 && !this.claimedChapterPerf.has(chIdx)) {
        const [st, en] = CHAPTERS[chIdx].range;
        let allPerf = true;
        for (let id = st; id <= en; id++) {
          if (!this.clearedIds.has(id) || (this.stageStars[id] || 0) < 3) {
            allPerf = false;
            break;
          }
        }
        if (allPerf) {
          this.claimedChapterPerf.add(chIdx);
          this.hints += 2;
          setTimeout(() => this.showToast(this.t('chapterPerfBonus').replace('{ch}', chIdx + 1)), 1350);
        }
      }
    }
    // 오늘의 미션 E: 실수 없이 1판 클리어 달성 체크
    this.ensureDailyMissions();
    if (this.engine.mistakes === 0 && !this.dailyMissions.flawless) {
      this.dailyMissions.flawless = true;
      this.dailyMissions.claimedFlawless = true;
      this.hints += 1;
      const rwTxt = this.lang === 'ko' ? '힌트 +1' : '+1 Hint';
      setTimeout(() => this.showToast(this.t('missionRewardToast').replace('{reward}', rwTxt)), 1050);
    }
    // 30단계 해금 가로·세로 자동 ×: 켜고 클리어할 때마다 1판 차감, 5판 소진 시 OFF + 다음 판 시작 시 충전 팝업 안내
    if (this.autoCrossEnabled && this.isAutoCrossUnlocked() && this.autoCrossUses > 0) {
      this.autoCrossUses = Math.max(0, this.autoCrossUses - 1);
      if (this.autoCrossUses === 0) {
        this.autoCrossEnabled = false;
        this.pendingAutoCrossRefill = true;
      }
    }
    this.stageElapsedMs = Math.max(500, Date.now() - this.stageStartTime);
    const speedBonus = Math.max(0, Math.round(500 - this.stageElapsedMs / 300));
    const stageScore = Math.max(300, this.engine.score + speedBonus + (this.engine.mistakes === 0 ? 400 : 0));
    this.lastClearScore = stageScore;

    // Supabase 실시간 클라우드 랭킹에 전체 점수 + 매판 최단 시간 자동 기록 & 최초 1등 보상(평생 1회!) 체크
    const clearStageId = this.dailyModeKey ? 0 : PUZZLES[this.stageIdx].id;
    const clearDailyDate = this.dailyModeKey || null;
    this.ranking
      .submitStageClear({
        stageId: clearStageId,
        timeMs: this.stageElapsedMs,
        scoreAdd: stageScore,
        starsAdd: earnedStars,
        mistakes: this.engine.mistakes,
        dailyDate: clearDailyDate,
      })
      .then(async (ok) => {
        if (ok && clearStageId === 0 && clearDailyDate && this.el.dailySpeedPill && this.engine.cleared) {
          const stat = await this.ranking.fetchDailyPercentile(clearDailyDate, this.stageElapsedMs);
          if (stat && stat.total_players >= 1) {
            this.el.dailySpeedPill.textContent =
              stat.faster_players === 0
                ? this.t('dailyBestFirst')
                : this.t('dailyTopPct').replace('{pct}', stat.top_pct);
            this.el.dailySpeedPill.style.display = 'inline-block';
          }
        }
        if (ok && clearStageId > 0 && !this.claimedSpeedFirst.has(clearStageId)) {
          const top = await this.ranking.fetchStageTimeTop(clearStageId, 1);
          if (top && top.length > 0 && (Boolean(top[0].is_me) || top[0].player_id === this.ranking.playerId)) {
            this.claimedSpeedFirst.add(clearStageId);
            this.hints += 1;
            this.saveProgress();
            this.renderItemBadges();
            this.showToast(this.t('speedFirstReward').replace('{n}', clearStageId));
          }
        }
      });

    // v0.6.16: 3단계 클리어 직후 닉네임이 비어있다면 부드럽게 1회 랭킹 등록 권유
    if (!this.hasSetNickname && !this.ranking.nickname && !this.dailyModeKey && this.clearedIds.size === 3) {
      setTimeout(() => {
        if (!this.ranking.nickname && this.el.welcomeModal) {
          this.openWelcomeNickname(false);
        }
      }, 1500);
    }

    this.evaluateBadges();
    this.saveProgress();
    this.renderItemBadges();
    this.playClearCelebration(() => {
      this.renderModals();
      setTimeout(() => {
        if (this.engine.cleared) this.checkAndShowNewReward();
      }, 1500);
    });
  }

  onTileDown(r, c) {
    if (this.engine.cleared || this.engine.gameOver) return;
    this.resetIdleNudge();
    if (this.tapFoe(r, c)) return;
    if (this.engine.isBlocked(r, c)) {
      this.onCastRock(r, c);
      this.showToast(this.t('rockTip'));
      return;
    }
    // 장애물을 치우자마자 이어진 탭이 실수로 ×나 도토리가 되지 않게 잠깐 무시한다
    if (this.obsGuard && this.obsGuard.key === `${r},${c}` && Date.now() - this.obsGuard.time < 220) return;
    if (this.engine.getIce(r, c)) {
      const left = this.engine.hitIce(r, c);
      if (left === 0) this.obsGuard = { key: `${r},${c}`, time: Date.now() };
      this.renderBoard();
      this.onCastIce(r, c, left);
      return;
    }
    if (this.engine.isSquirrel(r, c)) {
      this.engine.moveSquirrel();
      this.obsGuard = { key: `${r},${c}`, time: Date.now() };
      this.renderBoard();
      this.onCastSquirrel(true);
      return;
    }

    if (this.engine.grid[r][c] === 2) {
      this.onCastPoke(r, c);
      return;
    }
    const key = `${r},${c}`;
    const now = Date.now();
    const isDouble = this.lastTap.key === key && now - this.lastTap.time < 340;
    this.lastTap = { key, time: now };

    if (this.placeMode || isDouble) {
      this.lastTap = { key: '', time: 0 };
      this.executePlaceAcorn(r, c);
    } else {
      const cur = this.engine.grid[r][c];
      if (cur === 2 || cur === 3) return;
      this.isDragging = true;
      this.dragStreak = 0;
      this.dragTarget = cur === 1 ? 0 : 1;
      const res = this.engine.setMark(r, c, this.dragTarget);
      if (res !== null) {
        this.onCastMark(r, c, res);
        if (res.next === 1) {
          this.audio.playWoodTick(0);
          this.vibrate('tap');
          if (res.lineClear) {
            this.audio.playLineClear();
            this.spawnCellFx(r, c, this.t('clearWord'), false);
          }
        } else {
          this.audio.playUnmark();
        }
        this.advanceInteractiveTutorialIfReady();
        this.renderBoard();
        this.renderCoach();
      }
    }
  }

  renderModals() {
    if (this.speedMode) return;
    this.el.clearModal.classList.toggle('open', this.engine.cleared);
    if (this.engine.cleared) {
      const starKey = `${this.stageStartTime}`;
      if (this.starsShownFor !== starKey) {
        this.starsShownFor = starKey;
        this.stampStars(this.tutorialMode || this.engine.mistakes === 0 ? 3 : 1);
      }
      const pz = this.getCurrentPuzzle();
      if (this.tutorialMode) {
        this.el.clearTitle.textContent = this.t('tutClearTitle');
        this.el.clearSub.innerHTML = `<div class="clear-stat-row"><span class="clear-stat-pill">${this.t('tutClearSub')}</span></div>`;
        if (this.el.dailySpeedPill) this.el.dailySpeedPill.style.display = 'none';
        if (this.el.missionClearBox) this.el.missionClearBox.style.display = 'none';
        this.el.giftBadge.style.display = 'none';
        this.el.streakBadge.style.display = 'none';
        this.el.btnDoubleGift.style.display = 'none';
        this.el.btnNext.textContent = this.clearedIds.size > 0 ? this.t('tutReturnBtn') : this.t('tutClearBtn');
        this.el.btnReplay.textContent = this.t('replay');
        return;
      }
      const stars = this.engine.mistakes === 0 ? 3 : 1;
      const isDaily = Boolean(this.dailyModeKey);
      const isLast = !isDaily && pz.id === PUZZLES.length;
      const isGift = !isDaily && pz.id % 5 === 0;

      this.el.clearTitle.textContent = isDaily
        ? this.t('dailyClearTitle')
        : isLast
          ? this.t('allClearTitle')
          : this.t('clearTitle').replace('{n}', pz.id);
      if (isLast) {
        this.el.clearSub.innerHTML = `<div class="clear-stat-row"><span class="clear-stat-pill">${this.t('allClearSub')}</span></div>`;
      } else {
        const tStr = formatTimeMs(this.stageElapsedMs);
        const sStr = (this.lastClearScore || 500).toLocaleString();
        const stNum = this.lastStreakBonus ? 5 : this.winStreak;
        const isKo = this.lang === 'ko';
        this.el.clearSub.innerHTML = `
          <div class="clear-stat-row">
            <span class="clear-stat-pill">⏱️ ${isKo ? '시간' : 'Time'} ${tStr}</span>
            <span class="clear-stat-pill accent">🏆 +${sStr}${isKo ? '점' : 'pt'}</span>
          </div>
          <div class="clear-stat-row">
            <span class="clear-stat-pill accent">⭐ ${isKo ? `별 +${stars}★ 획득` : `+${stars}★ Stars`}</span>
            <span class="clear-stat-pill">🔥 ${isKo ? `연승 ${stNum}/5` : `Streak ${stNum}/5`}</span>
          </div>`;
      }

      const showDailyReward = isDaily && this.lastDailyRewardGranted;
      if (this.el.dailySpeedPill) this.el.dailySpeedPill.style.display = 'none';
      if (this.el.missionClearBox) {
        this.el.missionClearBox.innerHTML = this.getMissionHtml();
        this.el.missionClearBox.style.display = 'block';
      }
      this.el.giftBadge.style.display = isGift || showDailyReward ? 'inline-block' : 'none';
      this.el.streakBadge.style.display = this.lastStreakBonus ? 'inline-block' : 'none';
      this.el.btnDoubleGift.style.display = isGift ? 'block' : 'none';

      this.el.btnNext.classList.toggle('btn-wood-secondary', isGift);
      this.el.btnNext.classList.toggle('btn-wood-primary', !isGift);
      if (this.lastStreakBonus) this.el.streakBadge.textContent = this.t('streakBonusBadge');
      if (showDailyReward) {
        this.el.giftBadge.textContent = this.t('dailyClearRewardBadge');
        this.el.btnNext.textContent = this.t('backToMain');
      } else if (isGift) {
        this.el.giftBadge.textContent = this.t('giftBadge').replace('{n}', pz.id);
        this.el.btnDoubleGift.textContent = this.t('giftDouble');
        this.el.btnNext.textContent = this.t('giftClaim');
      } else {
        this.el.btnNext.textContent = isDaily ? this.t('backToMain') : this.t('nextStage');
      }
      this.el.btnReplay.textContent = this.t('replay');
    }

    this.el.overModal.classList.toggle('open', this.engine.gameOver);
    if (this.engine.gameOver) {
      this.el.overTitle.textContent = this.t('overTitle');
      this.el.overSub.textContent = this.t('overSub');
      this.el.btnRefill.textContent = this.adLabel('refillAd');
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
    this.el.btnToggleHaptic.textContent = `${this.t('hapticLabel')} : ${this.hapticEnabled ? 'ON' : 'OFF'}`;
    const autoUnlocked = this.isAutoCrossUnlocked();
    this.el.btnToggleAutoCross.textContent = autoUnlocked
      ? `${this.t('autoCrossLabel')} : ${this.autoCrossEnabled ? 'ON' : 'OFF'}`
      : this.t('autoCrossLocked');
    this.el.btnToggleAutoCross.classList.toggle('locked-opt', !autoUnlocked);
    this.el.btnToggleRewardPop.textContent = `${this.t('rewardPopLabel')} : ${this.rewardPopupEnabled ? 'ON' : 'OFF'}`;
    this.el.btnToggleLang.textContent = `${this.t('langLabel')} : ${this.lang === 'ko' ? '한국어' : 'English'}`;
    this.el.btnGuideAgain.textContent = this.t('guideAgain');
    // 광고 동의를 바꾸는 단추는 구글이 필요하다고 알려 준 지역(유럽 등)에서만 보인다
    const ads = window.AndroidAds;
    const needAdPrivacy = Boolean(ads && typeof ads.privacyOptionsRequired === 'function' && ads.privacyOptionsRequired());
    this.el.btnAdPrivacy.style.display = needAdPrivacy ? '' : 'none';
    this.el.btnAdPrivacy.textContent = this.t('adPrivacy');
    this.el.lnkPrivacy.textContent = this.t('privacyPolicy');
    document.getElementById('btnCodexMenu').textContent = this.ft('codexMenu');
    this.el.btnCloseSettings.textContent = this.t('close');
    this.renderUpdate();
  }
}

Object.assign(DokuApp.prototype, Reactions, Foes, Codex, FilmMixin, UpdateMixin);

// 인트로에서 쓰던 소리를 게임이 그대로 이어받는다 (배경음악이 끊기지 않는다)
let introAudio = null;
window.addEventListener('DOMContentLoaded', async () => {
  if (location.search.includes('nointro=1')) document.getElementById('intro')?.remove();
  else {
    let d = {}; try { d = JSON.parse(localStorage.getItem(SAVE_KEY)) || {}; } catch { /* 첫 실행 */ }
    introAudio = new WoodAudio(); introAudio.enabled = d.sound !== false; introAudio.bgmEnabled = d.bgm !== false;
    const lang = typeof d.lang === 'string' ? d.lang : (navigator.language || 'ko').toLowerCase().slice(0, 2);
    await playIntro({ lang: lang === 'ko' ? 'ko' : 'en', audio: introAudio, bgm: introAudio.bgmEnabled });
  }
  window.__doku = new DokuApp();
  setTimeout(() => window.__doku.loadFilm(), 1200);
});
