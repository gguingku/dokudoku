// 도쿠도쿠(DokuDoku) v0.6.16 — Supabase 실시간 클라우드 랭킹 클라이언트 (비밀 토큰 보안 + 서버 직접 점수 + 데일리 상위 % + 욕설/사칭 2중 차단)
import { validateNickname } from './profanity.js';

const SUPABASE_URL = 'https://waxrgjgmodphcxcswqam.supabase.co';
const SUPABASE_KEY = 'sb_publishable_IkWI3xp8Xmkiiorwh_PVxA_QE03a_iY';

const HEADERS = {
  apikey: SUPABASE_KEY,
  'Content-Type': 'application/json',
};

export function formatTimeMs(ms) {
  const sec = Math.max(0, ms / 1000);
  const m = Math.floor(sec / 60);
  const s = (sec % 60).toFixed(1).padStart(4, '0');
  return `${m}:${s}`;
}

function generateSecureToken() {
  try {
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
      const bytes = new Uint8Array(18);
      crypto.getRandomValues(bytes);
      return 'sec_' + Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    }
  } catch {
    // fallback
  }
  return 'sec_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
}

export class CloudRanking {
  constructor() {
    this.playerId = this.loadOrCreatePlayerId();
    this.playerSecret = this.loadOrCreatePlayerSecret();
    this.nickname = this.loadOrCreateNickname();
  }

  loadOrCreatePlayerId() {
    let id = localStorage.getItem('dokudoku_player_id');
    if (!id) {
      id = 'dk_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 10);
      localStorage.setItem('dokudoku_player_id', id);
    }
    return id;
  }

  loadOrCreatePlayerSecret() {
    let sec = localStorage.getItem('dokudoku_player_secret');
    if (!sec || sec.length < 12) {
      sec = generateSecureToken();
      localStorage.setItem('dokudoku_player_secret', sec);
    }
    return sec;
  }

  loadOrCreateNickname() {
    return (localStorage.getItem('dokudoku_nickname') || '').trim();
  }

  async isNicknameTaken(rawNick) {
    const clean = (rawNick || '').trim().slice(0, 16);
    if (!clean) return false;
    try {
      const rpcRes = await fetch(`${SUPABASE_URL}/rest/v1/rpc/is_nickname_taken_rpc`, {
        method: 'POST',
        headers: HEADERS,
        body: JSON.stringify({ p_nickname: clean, p_player_id: this.playerId }),
      });
      if (rpcRes.ok) {
        return Boolean(await rpcRes.json());
      }
      // 구버전 SQL 폴백
      const url = `${SUPABASE_URL}/rest/v1/player_scores?select=player_id,nickname&nickname=ilike.${encodeURIComponent(clean)}&limit=10`;
      const res = await fetch(url, { headers: HEADERS });
      if (!res.ok) return false;
      const rows = await res.json();
      const target = clean.toLowerCase();
      return rows.some(
        (r) =>
          r.player_id !== this.playerId &&
          (r.nickname || '').trim().toLowerCase() === target
      );
    } catch {
      return false;
    }
  }

  async shouldRepromptNickname() {
    if (!this.nickname) return false;
    try {
      const rpcRes = await fetch(`${SUPABASE_URL}/rest/v1/rpc/check_my_nickname_status`, {
        method: 'POST',
        headers: HEADERS,
        body: JSON.stringify({ p_player_id: this.playerId, p_nickname: this.nickname }),
      });
      if (rpcRes.ok) {
        const missing = Boolean(await rpcRes.json());
        if (missing) {
          this.nickname = '';
          localStorage.removeItem('dokudoku_nickname');
          return true;
        }
        return false;
      }
    } catch {
      // 오프라인 무시
    }
    return false;
  }

  async setNickname(newNick) {
    const check = validateNickname(newNick);
    if (!check.ok) {
      return { ok: false, reason: check.reason };
    }
    const clean = check.clean;
    if (await this.isNicknameTaken(clean)) {
      return { ok: false, reason: 'duplicate' };
    }
    try {
      const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/update_player_nickname`, {
        method: 'POST',
        headers: HEADERS,
        body: JSON.stringify({
          p_player_id: this.playerId,
          p_nickname: clean,
          p_player_secret: this.playerSecret,
        }),
      });
      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        if (errText.includes('nickname_impersonation')) {
          return { ok: false, reason: 'impersonation' };
        }
        if (errText.includes('nickname_inappropriate')) {
          return { ok: false, reason: 'profanity' };
        }
        if (errText.includes('nickname_taken') || res.status === 409) {
          return { ok: false, reason: 'duplicate' };
        }
      }
    } catch {
      // 오프라인 시 로컬 저장 허용
    }
    this.nickname = clean;
    localStorage.setItem('dokudoku_nickname', clean);
    return { ok: true };
  }

  async submitStageClear({ stageId, timeMs, scoreAdd, starsAdd, mistakes, dailyDate = null }) {
    if (!this.nickname) return false;
    try {
      const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/submit_stage_clear`, {
        method: 'POST',
        headers: HEADERS,
        body: JSON.stringify({
          p_player_id: this.playerId,
          p_nickname: this.nickname,
          p_stage_id: stageId || 0,
          p_time_ms: Math.round(timeMs || 10000),
          p_score_add: Math.round(scoreAdd || 0),
          p_stars_add: Math.round(starsAdd || 1),
          p_mistakes: Math.round(mistakes || 0),
          p_player_secret: this.playerSecret,
          p_daily_date: dailyDate || null,
          p_season: 'launch', // 서버가 예전 200단계 앱의 기록과 구분한다
        }),
      });
      return res.ok;
    } catch {
      return false;
    }
  }

  async fetchGlobalTop(limit = 30) {
    try {
      const rpcRes = await fetch(`${SUPABASE_URL}/rest/v1/rpc/get_global_leaderboard`, {
        method: 'POST',
        headers: HEADERS,
        body: JSON.stringify({ p_limit: limit, p_viewer_id: this.playerId }),
      });
      if (rpcRes.ok) {
        return await rpcRes.json();
      }
      // 구버전 SQL 폴백
      const oldRes = await fetch(`${SUPABASE_URL}/rest/v1/rpc/get_global_leaderboard`, {
        method: 'POST',
        headers: HEADERS,
        body: JSON.stringify({ p_limit: limit }),
      });
      if (oldRes.ok) {
        const rows = await oldRes.json();
        return rows.map((r) => ({ ...r, is_me: r.player_id === this.playerId }));
      }
      return null;
    } catch {
      return null;
    }
  }

  async fetchStageTimeTop(stageId, limit = 20) {
    try {
      const rpcRes = await fetch(`${SUPABASE_URL}/rest/v1/rpc/get_stage_time_leaderboard`, {
        method: 'POST',
        headers: HEADERS,
        body: JSON.stringify({ p_stage_id: stageId, p_limit: limit, p_viewer_id: this.playerId }),
      });
      if (rpcRes.ok) {
        return await rpcRes.json();
      }
      const url = `${SUPABASE_URL}/rest/v1/stage_records?select=player_id,nickname,best_time_ms,mistakes&stage_id=eq.${stageId}&nickname=not.is.null&order=best_time_ms.asc,updated_at.asc&limit=${limit}`;
      const res = await fetch(url, { headers: HEADERS });
      if (!res.ok) return null;
      const rows = await res.json();
      return rows.map((r) => ({ ...r, is_me: r.player_id === this.playerId }));
    } catch {
      return null;
    }
  }

  async fetchDailyPercentile(dailyDate, timeMs) {
    if (!dailyDate) return null;
    try {
      const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/get_daily_percentile`, {
        method: 'POST',
        headers: HEADERS,
        body: JSON.stringify({ p_daily_date: dailyDate, p_time_ms: Math.round(timeMs || 10000) }),
      });
      if (!res.ok) return null;
      const rows = await res.json();
      return Array.isArray(rows) && rows.length > 0 ? rows[0] : null;
    } catch {
      return null;
    }
  }
}
