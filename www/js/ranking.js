// 도쿠도쿠(DokuDoku) v0.6.14 — Supabase 실시간 클라우드 랭킹 클라이언트 (어뷰징 방지 + 왕관 집계 + 판별 최단시간 + 욕설/사칭 2중 차단)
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

export class CloudRanking {
  constructor() {
    this.playerId = this.loadOrCreatePlayerId();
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

  loadOrCreateNickname() {
    // 자동 생성(도쿠**) 없이 비워두고, 사용자가 직접 중복 없는 닉네임을 입력하도록 유지
    return (localStorage.getItem('dokudoku_nickname') || '').trim();
  }

  async isNicknameTaken(rawNick) {
    const clean = (rawNick || '').trim().slice(0, 16);
    if (!clean) return false;
    try {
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

  async shouldRepromptNickname(hasClearedBefore = false) {
    if (!this.nickname) return true;
    try {
      const url = `${SUPABASE_URL}/rest/v1/player_scores?select=player_id,nickname,total_score&player_id=eq.${encodeURIComponent(this.playerId)}&limit=1`;
      const res = await fetch(url, { headers: HEADERS });
      if (!res.ok) return false;
      const rows = await res.json();
      const serverMissingNick =
        (rows.length === 0 && hasClearedBefore) ||
        (rows.length > 0 && !(rows[0].nickname || '').trim());
      if (serverMissingNick) {
        this.nickname = '';
        localStorage.removeItem('dokudoku_nickname');
        return true;
      }
      // 만약 같은 닉네임을 더 높은 점수로 가진 다른 플레이어가 존재하면 낮은 점수 측 재입력 유도
      const dupUrl = `${SUPABASE_URL}/rest/v1/player_scores?select=player_id,nickname,total_score&nickname=ilike.${encodeURIComponent(this.nickname)}&order=total_score.desc&limit=5`;
      const dupRes = await fetch(dupUrl, { headers: HEADERS });
      if (dupRes.ok) {
        const dows = await dupRes.json();
        const target = this.nickname.toLowerCase();
        const matching = dows.filter((r) => (r.nickname || '').trim().toLowerCase() === target);
        if (matching.length > 1 && matching[0].player_id !== this.playerId) {
          this.nickname = '';
          localStorage.removeItem('dokudoku_nickname');
          return true;
        }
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
        body: JSON.stringify({ p_player_id: this.playerId, p_nickname: clean }),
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

  async submitStageClear({ stageId, timeMs, scoreAdd, starsAdd, mistakes }) {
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
        }),
      });
      return res.ok;
    } catch {
      return false;
    }
  }

  async fetchGlobalTop(limit = 30) {
    try {
      // 먼저 왕관 집계 포함 RPC 호출, 아직 SQL 업그레이드 전이면 기존 테이블 폴백!
      const rpcRes = await fetch(`${SUPABASE_URL}/rest/v1/rpc/get_global_leaderboard`, {
        method: 'POST',
        headers: HEADERS,
        body: JSON.stringify({ p_limit: limit }),
      });
      if (rpcRes.ok) {
        return await rpcRes.json();
      }
      const url = `${SUPABASE_URL}/rest/v1/player_scores?select=player_id,nickname,total_score,weekly_stars,max_stage&order=total_score.desc,updated_at.asc&limit=${limit}`;
      const res = await fetch(url, { headers: HEADERS });
      if (!res.ok) return null;
      const rows = await res.json();
      return rows.map((r) => ({ ...r, crowns: 0 }));
    } catch {
      return null;
    }
  }

  async fetchStageTimeTop(stageId, limit = 20) {
    try {
      const url = `${SUPABASE_URL}/rest/v1/stage_records?select=player_id,nickname,best_time_ms,mistakes&stage_id=eq.${stageId}&nickname=not.is.null&order=best_time_ms.asc,updated_at.asc&limit=${limit}`;
      const res = await fetch(url, { headers: HEADERS });
      if (!res.ok) return null;
      return await res.json();
    } catch {
      return null;
    }
  }
}
