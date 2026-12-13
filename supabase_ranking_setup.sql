-- =========================================================================
-- 도쿠도쿠 (DokuDoku) 클라우드 실시간 랭킹 테이블 & 보안 함수 설정
-- 사용법: Supabase 대시보드 > 왼쪽 [SQL Editor] > [+ New query] > 전체 붙여넣기 > [Run]
-- =========================================================================

-- 1. 전체 점수 랭킹 테이블
create table if not exists public.player_scores (
  player_id text primary key,
  nickname text not null check (char_length(trim(nickname)) between 1 and 20),
  total_score bigint not null default 0 check (total_score >= 0 and total_score <= 50000000),
  weekly_stars integer not null default 0 check (weekly_stars >= 0),
  max_stage integer not null default 0 check (max_stage between 0 and 200),
  updated_at timestamptz not null default now()
);

create index if not exists idx_player_scores_rank
  on public.player_scores (total_score desc, updated_at asc);

-- 2. 매판(1~200단계) 최단 클리어 시간 랭킹 테이블
create table if not exists public.stage_records (
  stage_id integer not null check (stage_id between 1 and 200),
  player_id text not null,
  nickname text not null check (char_length(trim(nickname)) between 1 and 20),
  best_time_ms integer not null check (best_time_ms >= 500 and best_time_ms <= 3600000),
  mistakes integer not null default 0 check (mistakes between 0 and 3),
  updated_at timestamptz not null default now(),
  primary key (stage_id, player_id)
);

create index if not exists idx_stage_records_rank
  on public.stage_records (stage_id asc, best_time_ms asc, updated_at asc);

-- 3. RLS(행 수준 보안) 활성화: 읽기는 전 세계 공개, 쓰기는 검증된 RPC 함수만 허용
alter table public.player_scores enable row level security;
alter table public.stage_records enable row level security;

drop policy if exists "public_read_player_scores" on public.player_scores;
create policy "public_read_player_scores"
  on public.player_scores for select
  using (true);

drop policy if exists "public_read_stage_records" on public.stage_records;
create policy "public_read_stage_records"
  on public.stage_records for select
  using (true);

-- 4. 스테이지 클리어 기록 저장 함수 (점수 누적 + 스테이지 최단 시간 갱신)
create or replace function public.submit_stage_clear(
  p_player_id text,
  p_nickname text,
  p_stage_id integer,
  p_time_ms integer,
  p_score_add integer,
  p_stars_add integer,
  p_mistakes integer
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_nick text := left(coalesce(nullif(trim(p_nickname), ''), 'WoodPlayer'), 20);
  v_score integer := greatest(0, least(coalesce(p_score_add, 0), 20000));
  v_stars integer := greatest(0, least(coalesce(p_stars_add, 0), 10));
  v_time integer := greatest(500, least(coalesce(p_time_ms, 60000), 3600000));
  v_err integer := greatest(0, least(coalesce(p_mistakes, 0), 3));
begin
  if p_player_id is null or char_length(trim(p_player_id)) < 4 then
    return;
  end if;

  insert into public.player_scores (player_id, nickname, total_score, weekly_stars, max_stage, updated_at)
  values (p_player_id, v_nick, v_score, v_stars, greatest(0, least(p_stage_id, 200)), now())
  on conflict (player_id) do update set
    nickname = excluded.nickname,
    total_score = public.player_scores.total_score + v_score,
    weekly_stars = public.player_scores.weekly_stars + v_stars,
    max_stage = greatest(public.player_scores.max_stage, excluded.max_stage),
    updated_at = now();

  if p_stage_id between 1 and 200 then
    insert into public.stage_records (stage_id, player_id, nickname, best_time_ms, mistakes, updated_at)
    values (p_stage_id, p_player_id, v_nick, v_time, v_err, now())
    on conflict (stage_id, player_id) do update set
      nickname = excluded.nickname,
      best_time_ms = least(public.stage_records.best_time_ms, excluded.best_time_ms),
      mistakes = case when excluded.best_time_ms < public.stage_records.best_time_ms then excluded.mistakes else public.stage_records.mistakes end,
      updated_at = now();
  end if;
end;
$$;

-- 5. 닉네임 변경 함수
create or replace function public.update_player_nickname(
  p_player_id text,
  p_nickname text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_nick text := left(coalesce(nullif(trim(p_nickname), ''), 'WoodPlayer'), 20);
begin
  if p_player_id is null or char_length(trim(p_player_id)) < 4 then
    return;
  end if;
  update public.player_scores set nickname = v_nick, updated_at = now() where player_id = p_player_id;
  update public.stage_records set nickname = v_nick, updated_at = now() where player_id = p_player_id;
end;
$$;

grant usage on schema public to anon, authenticated;
grant select on public.player_scores to anon, authenticated;
grant select on public.stage_records to anon, authenticated;
grant execute on function public.submit_stage_clear(text, text, integer, integer, integer, integer, integer) to anon, authenticated;
grant execute on function public.update_player_nickname(text, text) to anon, authenticated;
