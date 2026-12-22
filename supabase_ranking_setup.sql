-- =========================================================================
-- 도쿠도쿠 (DokuDoku) v0.5.2 클라우드 실시간 랭킹 테이블 & 보안 함수 설정
-- [업그레이드]
-- 1) 반복 클리어 점수 조작(어뷰징) 원천 차단: 단계별 '최고 점수 차액'만 누적
-- 2) 전체 랭킹에 각 플레이어의 '최단시간 1등 왕관 개수(👑)' 자동 집계
-- 사용법: Supabase SQL Editor > 전체 복사 붙여넣기 > [Run] 클릭
-- =========================================================================

-- 1. 전체 점수 랭킹 & 스테이지 기록 테이블 준비
create table if not exists public.player_scores (
  player_id text primary key,
  nickname text,
  total_score bigint not null default 0 check (total_score >= 0 and total_score <= 50000000),
  weekly_stars integer not null default 0 check (weekly_stars >= 0),
  max_stage integer not null default 0 check (max_stage between 0 and 200),
  updated_at timestamptz not null default now()
);

create table if not exists public.stage_records (
  stage_id integer not null check (stage_id between 1 and 200),
  player_id text not null,
  nickname text,
  best_time_ms integer not null check (best_time_ms >= 500 and best_time_ms <= 3600000),
  best_score integer not null default 0 check (best_score >= 0 and best_score <= 25000),
  mistakes integer not null default 0 check (mistakes between 0 and 3),
  updated_at timestamptz not null default now(),
  primary key (stage_id, player_id)
);

-- 기존 nickname NOT NULL / CHECK 제약을 안전하게 교체 (null 허용)
do $$
declare
  r record;
begin
  alter table public.player_scores alter column nickname drop not null;
  alter table public.stage_records alter column nickname drop not null;
  for r in
    select conname, conrelid::regclass as tbl
    from pg_constraint
    where contype = 'c'
      and conrelid in ('public.player_scores'::regclass, 'public.stage_records'::regclass)
      and pg_get_constraintdef(oid) ilike '%nickname%'
  loop
    execute format('alter table %s drop constraint if exists %I', r.tbl, r.conname);
  end loop;
end $$;

alter table public.player_scores add constraint player_scores_nickname_check
  check (nickname is null or char_length(trim(nickname)) between 1 and 20);
alter table public.stage_records add constraint stage_records_nickname_check
  check (nickname is null or char_length(trim(nickname)) between 1 and 20);

-- 기존 중복 닉네임 중 최고 점수 소유자 1명만 남기고 낮은 점수 소유 닉네임은 비움(재접속 시 재입력)
with ranked_dups as (
  select
    player_id,
    row_number() over (
      partition by lower(trim(nickname))
      order by total_score desc, updated_at asc
    ) as rn
  from public.player_scores
  where nickname is not null
)
update public.player_scores ps
set nickname = null, updated_at = now()
from ranked_dups rd
where ps.player_id = rd.player_id and rd.rn > 1;

update public.stage_records sr
set nickname = null, updated_at = now()
where sr.player_id in (
  select player_id from public.player_scores where nickname is null
);

create unique index if not exists idx_player_scores_unique_nick
  on public.player_scores (lower(trim(nickname)))
  where nickname is not null;

create index if not exists idx_player_scores_rank
  on public.player_scores (total_score desc, updated_at asc);

-- 기존 테이블에 best_score 컬럼이 없다면 안전하게 추가
alter table public.stage_records add column if not exists best_score integer not null default 0;

create index if not exists idx_stage_records_rank
  on public.stage_records (stage_id asc, best_time_ms asc, updated_at asc);

-- 3. RLS(행 수준 보안) 활성화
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

-- 3-1. 서버 측 닉네임 욕설·비속어·우회·사칭 차단 함수 (v0.6.14)
create or replace function public.check_nickname_policy(p_nick text)
returns text
language plpgsql
immutable
as $$
declare
  v_clean text := lower(trim(coalesce(p_nick, '')));
  v_no_digits text := regexp_replace(v_clean, '[^a-z가-힣ㄱ-ㅎㅏ-ㅣ]', '', 'g');
  v_en_only text := regexp_replace(v_no_digits, '[^a-z]', '', 'g');
  v_en_leet text := regexp_replace(
    translate(v_clean, '01!|34@5$7', 'oiiieaasst'),
    '[^a-z]',
    '',
    'g'
  );
  v_ko_imp text[] := array['운영자','관리자','운영진','개발자','어드민','공식','도쿠도쿠','고객센터','안내원'];
  v_en_imp text[] := array['admin','administrator','moderator','official','dokudoku','gamemaster','developer','support'];
  v_en_imp_exact text[] := array['gm','mod','staff','system','master'];
  v_ko_bad text[] := array[
    '시발','씨발','시팔','씨팔','시빨','씨빨','씨바','시바','씨댕','시댕',
    '병신','븅신','빙신','븡신','병싄','지랄','지럴','쥐랄',
    '개새끼','개새','새끼','개색','개샊','개년','개놈','개자식',
    '미친년','미친놈','미친새','미친것','쌍년','쌍놈','썅','호로','후레',
    '존나','졸라','존만','좆','보지','자지','꼬추','성교','섹스','야동',
    '강간','창녀','창남','걸레','느금마','느금','니애미','니애비','애미','애비','엠창',
    '꺼져','닥쳐','뒤져','뒈져','죽어라','자살',
    '한남','한녀','틀딱','급식충','일베','메갈','워마드',
    'ㅅㅂ','ㅆㅂ','ㅅㅍ','ㅆㅍ','ㅂㅅ','ㅈㄹ','ㅁㅊ','ㄱㅅㄲ','ㄴㄱㅁ','ㅈㄴ','ㅈ같','ㅗ'
  ];
  v_en_bad text[] := array[
    'fuck','fuk','fck','shit','bitch','asshole','bastard','cunt',
    'dick','pussy','whore','slut','nigger','nigga','faggot','retard',
    'porn','hentai','rape','nazi','hitler','motherfucker','bullshit',
    'cocksucker','blowjob','handjob','jackoff','jerkoff','suckmy'
  ];
  v_en_bad_exact text[] := array['ass','sex','cum','cock','tit','tits','wtf','stfu','kys','milf','bdsm'];
  w text;
begin
  if v_clean = '' then
    return 'empty';
  end if;

  foreach w in array v_ko_imp loop
    if position(w in v_no_digits) > 0 then return 'impersonation'; end if;
  end loop;
  foreach w in array v_en_imp loop
    if position(w in v_en_leet) > 0 or position(w in v_en_only) > 0 then return 'impersonation'; end if;
  end loop;
  if v_en_only = any(v_en_imp_exact) or v_en_leet = any(v_en_imp_exact) then
    return 'impersonation';
  end if;

  foreach w in array v_ko_bad loop
    if position(w in v_no_digits) > 0 then return 'profanity'; end if;
  end loop;
  foreach w in array v_en_bad loop
    if position(w in v_en_leet) > 0 or position(w in v_en_only) > 0 then return 'profanity'; end if;
  end loop;
  if v_en_only = any(v_en_bad_exact) or v_en_leet = any(v_en_bad_exact) then
    return 'profanity';
  end if;

  return 'ok';
end;
$$;

-- 4. 스테이지 클리어 기록 저장 함수 (반복 클리어 점수 조작 방지: 최고 점수 차액만 누적!)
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
  v_nick text := left(nullif(trim(p_nickname), ''), 20);
  v_score integer := greatest(0, least(coalesce(p_score_add, 0), 20000));
  v_stars integer := greatest(0, least(coalesce(p_stars_add, 0), 10));
  v_time integer := greatest(500, least(coalesce(p_time_ms, 60000), 3600000));
  v_err integer := greatest(0, least(coalesce(p_mistakes, 0), 3));
  v_prev_score integer := 0;
  v_delta_score integer := 0;
  v_delta_stars integer := 0;
begin
  if p_player_id is null or char_length(trim(p_player_id)) < 4 or v_nick is null then
    return;
  end if;
  if public.check_nickname_policy(v_nick) = 'impersonation' then
    raise exception 'nickname_impersonation';
  end if;
  if public.check_nickname_policy(v_nick) <> 'ok' then
    raise exception 'nickname_inappropriate';
  end if;
  if exists (
    select 1 from public.player_scores
    where nickname is not null
      and lower(trim(nickname)) = lower(trim(v_nick))
      and player_id <> p_player_id
  ) then
    raise exception 'nickname_taken';
  end if;

  if p_stage_id between 1 and 200 then
    select coalesce(best_score, 0) into v_prev_score
    from public.stage_records
    where stage_id = p_stage_id and player_id = p_player_id;

    if not found then
      v_delta_score := v_score;
      v_delta_stars := v_stars;
    else
      -- 이미 깬 판은 이전 최고 점수보다 더 높게 깼을 때 그 차액만 추가 (반복 조작 100% 차단!)
      v_delta_score := greatest(0, v_score - v_prev_score);
      v_delta_stars := 0;
    end if;

    insert into public.stage_records (stage_id, player_id, nickname, best_time_ms, best_score, mistakes, updated_at)
    values (p_stage_id, p_player_id, v_nick, v_time, v_score, v_err, now())
    on conflict (stage_id, player_id) do update set
      nickname = excluded.nickname,
      best_time_ms = least(public.stage_records.best_time_ms, excluded.best_time_ms),
      best_score = greatest(public.stage_records.best_score, excluded.best_score),
      mistakes = case when excluded.best_time_ms < public.stage_records.best_time_ms then excluded.mistakes else public.stage_records.mistakes end,
      updated_at = now();
  else
    -- 데일리 달력 챌린지
    v_delta_score := least(v_score, 2000);
    v_delta_stars := v_stars;
  end if;

  insert into public.player_scores (player_id, nickname, total_score, weekly_stars, max_stage, updated_at)
  values (p_player_id, v_nick, v_delta_score, v_delta_stars, greatest(0, least(p_stage_id, 200)), now())
  on conflict (player_id) do update set
    nickname = excluded.nickname,
    total_score = public.player_scores.total_score + v_delta_score,
    weekly_stars = public.player_scores.weekly_stars + v_delta_stars,
    max_stage = greatest(public.player_scores.max_stage, excluded.max_stage),
    updated_at = now();
end;
$$;

-- 5. 전체 점수 랭킹 + 각 플레이어의 최단시간 1등 왕관 개수(👑) 조회 함수
create or replace function public.get_global_leaderboard(p_limit integer default 30)
returns table (
  player_id text,
  nickname text,
  total_score bigint,
  weekly_stars integer,
  max_stage integer,
  crowns integer
)
language sql
security definer
set search_path = public
as $$
  with stage_winners as (
    select distinct on (sr.stage_id) sr.stage_id, sr.player_id
    from public.stage_records sr
    order by sr.stage_id asc, sr.best_time_ms asc, sr.updated_at asc
  ),
  crown_counts as (
    select sw.player_id, count(*)::integer as cnt
    from stage_winners sw
    group by sw.player_id
  )
  select
    ps.player_id,
    ps.nickname,
    ps.total_score,
    ps.weekly_stars,
    ps.max_stage,
    coalesce(cc.cnt, 0) as crowns
  from public.player_scores ps
  left join crown_counts cc on cc.player_id = ps.player_id
  where ps.nickname is not null
  order by ps.total_score desc, ps.updated_at asc
  limit greatest(1, least(coalesce(p_limit, 30), 100));
$$;

-- 6. 닉네임 변경 함수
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
  v_nick text := left(nullif(trim(p_nickname), ''), 20);
begin
  if p_player_id is null or char_length(trim(p_player_id)) < 4 or v_nick is null then
    return;
  end if;
  if public.check_nickname_policy(v_nick) = 'impersonation' then
    raise exception 'nickname_impersonation';
  end if;
  if public.check_nickname_policy(v_nick) <> 'ok' then
    raise exception 'nickname_inappropriate';
  end if;
  if exists (
    select 1 from public.player_scores
    where nickname is not null
      and lower(trim(nickname)) = lower(trim(v_nick))
      and player_id <> p_player_id
  ) then
    raise exception 'nickname_taken';
  end if;
  update public.player_scores set nickname = v_nick, updated_at = now() where player_id = p_player_id;
  update public.stage_records set nickname = v_nick, updated_at = now() where player_id = p_player_id;
end;
$$;

grant usage on schema public to anon, authenticated;
grant select on public.player_scores to anon, authenticated;
grant select on public.stage_records to anon, authenticated;
grant execute on function public.submit_stage_clear(text, text, integer, integer, integer, integer, integer) to anon, authenticated;
grant execute on function public.get_global_leaderboard(integer) to anon, authenticated;
grant execute on function public.update_player_nickname(text, text) to anon, authenticated;
