// 도쿠도쿠(DokuDoku) v0.5.2 — Supabase 실시간 클라우드 랭킹 클라이언트 (어뷰징 방지 + 왕관 집계 + 판별 최단시간)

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
    let nick = localStorage.getItem('dokudoku_nickname');
    if (!nick) {
      const num = Math.floor(100 + Math.random() * 900);
      const isKo = (navigator.language || 'ko').toLowerCase().startsWith('ko');
      nick = isKo ? `도쿠장인${num}` : `DokuMaster${num}`;
      localStorage.setItem('dokudoku_nickname', nick);
    }
    return nick;
  }

  async setNickname(newNick) {
    const clean = (newNick || '').trim().slice(0, 16);
    if (!clean) return false;
    this.nickname = clean;
    localStorage.setItem('dokudoku_nickname', clean);
    try {
      await fetch(`${SUPABASE_URL}/rest/v1/rpc/update_player_nickname`, {
        method: 'POST',
        headers: HEADERS,
        body: JSON.stringify({ p_player_id: this.playerId, p_nickname: clean }),
      });
    } catch {
      // 오프라인 무시
    }
    return true;
  }

  async submitStageClear({ stageId, timeMs, scoreAdd, starsAdd, mistakes }) {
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
      const url = `${SUPABASE_URL}/rest/v1/stage_records?select=player_id,nickname,best_time_ms,mistakes&stage_id=eq.${stageId}&order=best_time_ms.asc,updated_at.asc&limit=${limit}`;
      const res = await fetch(url, { headers: HEADERS });
      if (!res.ok) return null;
      return await res.json();
    } catch {
      return null;
    }
  }
}
