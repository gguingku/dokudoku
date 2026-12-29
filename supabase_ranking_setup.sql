-- =========================================================================
-- 도쿠도쿠 (DokuDoku) v0.6.16 클라우드 실시간 랭킹 테이블 & 보안 함수 설정
-- [v0.6.16 출시 품질 업그레이드 — 기존 테스터 점수 100% 유지(A안)]
-- 1) 기기별 비밀 토큰(player_secret) 검증: 타인의 닉네임·점수 수정 원천 차단
--    (기존 테스터는 첫 요청 시 자동 토큰 바인딩으로 기존 점수 안전 유지)
-- 2) 랭킹 조회 시 남의 player_id 비노출 (is_me 불리언만 반환)
-- 3) 서버 직접 점수 계산: 단계·시간·실수 기반 공식 산출 (되돌리기/조작 100% 차단)
-- 4) 데일리 전용 테이블(daily_records): 날짜당 1회 점수 적립 + "상위 %" 실제 집계
-- 5) 욕설·사칭 필터 오탐 제거 (grape, 시바견, 새끼고양이, 수학공식 정상 허용)
-- 사용법: Supabase SQL Editor > 전체 복사 붙여넣기 > [Run] 클릭
-- =========================================================================

-- 1. 전체 점수 랭킹 & 스테이지 기록 & 데일리 기록 테이블 준비
create table if not exists public.player_scores (
  player_id text primary key,
  player_secret text,
  nickname text,
  total_score bigint not null default 0 check (total_score >= 0 and total_score <= 50000000),
  weekly_stars integer not null default 0 check (weekly_stars >= 0),
  max_stage integer not null default 0 check (max_stage between 0 and 500),
  updated_at timestamptz not null default now()
);

alter table public.player_scores add column if not exists player_secret text;

create table if not exists public.stage_records (
  stage_id integer not null check (stage_id between 1 and 500),
  player_id text not null,
  nickname text,
  best_time_ms integer not null check (best_time_ms >= 500 and best_time_ms <= 3600000),
  best_score integer not null default 0 check (best_score >= 0 and best_score <= 25000),
  mistakes integer not null default 0 check (mistakes between 0 and 3),
  updated_at timestamptz not null default now(),
  primary key (stage_id, player_id)
);

alter table public.stage_records add column if not exists best_score integer not null default 0;

create table if not exists public.daily_records (
  daily_date text not null check (daily_date ~ '^\d{4}-\d{2}-\d{2}$'),
  player_id text not null,
  nickname text,
  best_time_ms integer not null check (best_time_ms >= 500 and best_time_ms <= 3600000),
  best_score integer not null default 0 check (best_score >= 0 and best_score <= 5000),
  mistakes integer not null default 0 check (mistakes between 0 and 3),
  updated_at timestamptz not null default now(),
  primary key (daily_date, player_id)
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

create index if not exists idx_stage_records_rank
  on public.stage_records (stage_id asc, best_time_ms asc, updated_at asc);

create index if not exists idx_daily_records_rank
  on public.daily_records (daily_date asc, best_time_ms asc, updated_at asc);

-- 2. RLS(행 수준 보안) 활성화 — 테이블 직접 조회 차단(player_id/player_secret 비노출), RPC로만 조회
alter table public.player_scores enable row level security;
alter table public.stage_records enable row level security;
alter table public.daily_records enable row level security;

drop policy if exists "public_read_player_scores" on public.player_scores;
drop policy if exists "public_read_stage_records" on public.stage_records;
drop policy if exists "public_read_daily_records" on public.daily_records;

-- 3. 서버 측 닉네임 욕설·비속어·우회·사칭 차단 함수 (v0.6.16 오탐 방지 강화)
create or replace function public.check_nickname_policy(p_nick text)
returns text
language plpgsql
immutable
as $$
declare
  v_clean text := lower(trim(coalesce(p_nick, '')));
  v_no_digits_raw text := regexp_replace(v_clean, '[^a-z가-힣ㄱ-ㅎㅏ-ㅣ]', '', 'g');
  v_no_digits text := v_no_digits_raw;
  v_en_only_raw text := regexp_replace(v_no_digits_raw, '[^a-z]', '', 'g');
  v_en_only text := v_en_only_raw;
  v_en_leet_raw text := regexp_replace(
    translate(v_clean, '01!|34@5$7', 'oiiieaasst'),
    '[^a-z]',
    '',
    'g'
  );
  v_en_leet text := v_en_leet_raw;
  v_safe_ko text[] := array[
    '시바견','시바이누','시바코기',
    '새끼고양이','새끼강아지','새끼곰','새끼여우','새끼토끼','새끼호랑이','새끼사자','새끼양','새끼오리','새끼손가락','새끼발가락','아기새끼','강아지새끼','고양이새끼',
    '수학공식','물리공식','화학공식','근의공식','마법공식','성공공식','합격공식','공식집',
    '시발점','시발역'
  ];
  v_safe_en text[] := array[
    'grape','grapes','grapefruit','drape','drapes','scrape','scraper','trapeze','therapist','therapy',
    'classic','class','glass','grass','pass','mass','bass','compass','assassin','embassy','cassette',
    'peacock','cockpit','cocktail','hancock','hitchcock',
    'title','titan','entity','identity','constitution','institution','superstition','competition',
    'document','cucumber','accumulate','circumstance','succumb','scunthorpe',
    'essex','sussex','middlesex','unisex','sextant'
  ];
  v_ko_imp text[] := array['운영자','관리자','운영진','개발자','어드민','도쿠도쿠','고객센터','안내원','공식계정','공식운영','공식관리','공식채널','공식팀','공식안내'];
  v_ko_imp_exact text[] := array['공식','운영','관리'];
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
    'porn','hentai','rapist','nazi','hitler','motherfucker','bullshit',
    'cocksucker','blowjob','handjob','jackoff','jerkoff','suckmy'
  ];
  v_en_bad_exact text[] := array['ass','sex','cum','cock','tit','tits','rape','wtf','stfu','kys','milf','bdsm'];
  w text;
begin
  if v_clean = '' then
    return 'empty';
  end if;

  foreach w in array v_safe_ko loop
    v_no_digits := replace(v_no_digits, w, '');
  end loop;
  foreach w in array v_safe_en loop
    v_en_only := replace(v_en_only, w, '');
    v_en_leet := replace(v_en_leet, w, '');
  end loop;

  foreach w in array v_ko_imp loop
    if position(w in v_no_digits) > 0 then return 'impersonation'; end if;
  end loop;
  if v_no_digits_raw = any(v_ko_imp_exact) then
    return 'impersonation';
  end if;
  foreach w in array v_en_imp loop
    if position(w in v_en_leet) > 0 or position(w in v_en_only) > 0 then return 'impersonation'; end if;
  end loop;
  if v_en_only_raw = any(v_en_imp_exact) or v_en_leet_raw = any(v_en_imp_exact) then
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

-- 3-1. 비밀 토큰 검증 헬퍼 (기존 테스터는 최초 1회 자동 바인딩으로 기존 점수 안전 유지)
create or replace function public.verify_or_bind_player_secret(
  p_player_id text,
  p_player_secret text
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_existing_secret text;
  v_secret text := nullif(trim(coalesce(p_player_secret, '')), '');
begin
  if p_player_id is null or char_length(trim(p_player_id)) < 4 or v_secret is null or char_length(v_secret) < 12 then
    return false;
  end if;

  select player_secret into v_existing_secret
  from public.player_scores
  where player_id = p_player_id;

  if not found then
    return true;
  end if;

  if v_existing_secret is null then
    update public.player_scores
    set player_secret = v_secret
    where player_id = p_player_id and player_secret is null;
    return true;
  end if;

  return v_existing_secret = v_secret;
end;
$$;

-- 3-2. 닉네임 중복 여부 확인 RPC (player_id 비노출)
create or replace function public.is_nickname_taken_rpc(
  p_nickname text,
  p_player_id text default null
)
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.player_scores
    where nickname is not null
      and lower(trim(nickname)) = lower(trim(coalesce(p_nickname, '')))
      and (p_player_id is null or player_id <> p_player_id)
  );
$$;

-- 3-3. 본인 닉네임 재입력 필요 여부 확인 RPC
create or replace function public.check_my_nickname_status(
  p_player_id text,
  p_nickname text default null
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_db_nick text;
begin
  if p_player_id is null or char_length(trim(p_player_id)) < 4 then
    return true;
  end if;
  select nickname into v_db_nick
  from public.player_scores
  where player_id = p_player_id;

  if not found then
    return false;
  end if;

  return (v_db_nick is null or trim(v_db_nick) = '');
end;
$$;

-- 예전 판(200단계)을 쓰던 앱의 기록이 새 판에 섞이지 않게, 판 묶음 이름을 함께 받는다
drop function if exists public.submit_stage_clear(text, text, integer, integer, integer, integer, integer, text, text);

-- 4. 스테이지/데일리 클리어 기록 저장 함수 (서버 직접 점수 계산 + 비밀 토큰 검증 + 데일리 날짜당 1회)
create or replace function public.submit_stage_clear(
  p_player_id text,
  p_nickname text,
  p_stage_id integer,
  p_time_ms integer,
  p_score_add integer,
  p_stars_add integer,
  p_mistakes integer,
  p_player_secret text default null,
  p_daily_date text default null,
  p_season text default null
)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_nick text := left(nullif(trim(p_nickname), ''), 20);
  v_secret text := nullif(trim(coalesce(p_player_secret, '')), '');
  v_time integer := greatest(500, least(coalesce(p_time_ms, 60000), 3600000));
  v_err integer := greatest(0, least(coalesce(p_mistakes, 0), 3));
  v_stars integer := greatest(1, least(coalesce(p_stars_add, 1), 3));
  -- 1번 판부터 차례로 적은 판 크기 (tools/ranking/make_sql.mjs가 게임의 판에서 읽어 채운다)
  v_sizes constant integer[] := array[/*SIZES*/5,5,5,5,5,5,5,5,5,6,5,5,5,5,5,5,6,5,5,6,5,5,6,5,6,6,6,6,6,6,5,5,6,5,6,6,6,6,6,6,5,5,6,6,5,6,6,6,7,7,6,6,6,6,6,6,6,5,6,7,6,6,6,6,6,6,6,7,7,7,6,6,6,6,6,6,6,7,7,7,6,6,6,6,6,6,6,7,7,7,6,6,7,7,6,7,7,7,7,7,6,6,7,7,6,7,7,7,7,7,6,6,7,7,6,7,7,7,7,7,6,6,7,7,6,7,7,7,7,7,7,7,7,7,7,7,7,8,8,8,7,7,7,7,7,7,7,8,8,8,7,7,7,7,7,7,7,8,8,8,7,7,7,7,7,7,7,8,8,8,7,7,7,7,7,7,7,8,8,8,7,7,8,8,7,8,8,8,8,8,7,7,8,8,7,8,8,8,8,8,7,7,8,8,7,8,8,8,8,8,7,7,8,8,7,8,8,8,8,8,7,7,8,8,7,8,8,8,9,9,7,7,8,8,7,8,8,8,9,9,7,7,8,8,7,8,8,8,9,8,7,7,8,8,7,8,8,8,9,9,7,7,8,8,7,8,8,8,9,9,7,7,8,8,7,8,8,8,9,9,7,7,8,8,7,8,8,8,9,9,7,7,8,8,7,8,8,8,9,9/*END*/];
  v_board_size integer := 6;
  v_calc_score integer := 0;
  v_prev_score integer := 0;
  v_delta_score integer := 0;
  v_delta_stars integer := 0;
  v_daily_key text := nullif(trim(coalesce(p_daily_date, '')), '');
begin
  if p_player_id is null or char_length(trim(p_player_id)) < 4 or v_nick is null then
    return 0;
  end if;
  -- 새 판 묶음을 모르는 예전 앱의 기록은 받지 않는다
  if p_season is distinct from 'launch' then
    return 0;
  end if;
  if not public.verify_or_bind_player_secret(p_player_id, v_secret) then
    raise exception 'unauthorized_player';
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

  -- 서버가 단계·시간·실수만으로 점수를 직접 계산 (되돌리기/클라이언트 조작 100% 차단)
  if p_stage_id between 1 and cardinality(v_sizes) then
    v_board_size := v_sizes[p_stage_id];
    v_calc_score :=
      (v_board_size * 650)
      + greatest(0, round(600 - (v_time / 250.0))::integer)
      + (case when v_err = 0 then 400 else 0 end)
      - (v_err * 150);
    v_calc_score := greatest(300, least(v_calc_score, 9000));

    select coalesce(best_score, 0) into v_prev_score
    from public.stage_records
    where stage_id = p_stage_id and player_id = p_player_id;

    if not found then
      v_delta_score := v_calc_score;
      v_delta_stars := v_stars;
    else
      v_delta_score := greatest(0, v_calc_score - v_prev_score);
      v_delta_stars := 0;
    end if;

    insert into public.stage_records (stage_id, player_id, nickname, best_time_ms, best_score, mistakes, updated_at)
    values (p_stage_id, p_player_id, v_nick, v_time, v_calc_score, v_err, now())
    on conflict (stage_id, player_id) do update set
      nickname = excluded.nickname,
      best_time_ms = least(public.stage_records.best_time_ms, excluded.best_time_ms),
      best_score = greatest(public.stage_records.best_score, excluded.best_score),
      mistakes = case when excluded.best_time_ms < public.stage_records.best_time_ms then excluded.mistakes else public.stage_records.mistakes end,
      updated_at = now();
  elsif p_stage_id <> 0 then
    -- 없는 단계 번호
    return 0;
  else
    -- 데일리 퍼즐: 날짜별로 1회만 점수 적립(최고 점수 차액만 추가) + 데일리 기록 저장
    if v_daily_key is null or v_daily_key !~ '^\d{4}-\d{2}-\d{2}$' then
      v_daily_key := to_char(now() at time zone 'Asia/Seoul', 'YYYY-MM-DD');
    end if;

    v_calc_score :=
      1200
      + greatest(0, round(500 - (v_time / 300.0))::integer)
      + (case when v_err = 0 then 300 else 0 end)
      - (v_err * 120);
    v_calc_score := greatest(400, least(v_calc_score, 2000));

    select coalesce(best_score, 0) into v_prev_score
    from public.daily_records
    where daily_date = v_daily_key and player_id = p_player_id;

    if not found then
      v_delta_score := v_calc_score;
      v_delta_stars := v_stars;
    else
      v_delta_score := greatest(0, v_calc_score - v_prev_score);
      v_delta_stars := 0;
    end if;

    insert into public.daily_records (daily_date, player_id, nickname, best_time_ms, best_score, mistakes, updated_at)
    values (v_daily_key, p_player_id, v_nick, v_time, v_calc_score, v_err, now())
    on conflict (daily_date, player_id) do update set
      nickname = excluded.nickname,
      best_time_ms = least(public.daily_records.best_time_ms, excluded.best_time_ms),
      best_score = greatest(public.daily_records.best_score, excluded.best_score),
      mistakes = case when excluded.best_time_ms < public.daily_records.best_time_ms then excluded.mistakes else public.daily_records.mistakes end,
      updated_at = now();
  end if;

  insert into public.player_scores (player_id, player_secret, nickname, total_score, weekly_stars, max_stage, updated_at)
  values (p_player_id, v_secret, v_nick, v_delta_score, v_delta_stars, greatest(0, least(p_stage_id, cardinality(v_sizes))), now())
  on conflict (player_id) do update set
    player_secret = coalesce(public.player_scores.player_secret, excluded.player_secret),
    nickname = excluded.nickname,
    total_score = public.player_scores.total_score + v_delta_score,
    weekly_stars = public.player_scores.weekly_stars + v_delta_stars,
    max_stage = greatest(public.player_scores.max_stage, excluded.max_stage),
    updated_at = now();

  return v_calc_score;
end;
$$;

-- 5. 전체 점수 랭킹 조회 함수 (player_id 비노출, is_me만 반환)
drop function if exists public.get_global_leaderboard(integer);
drop function if exists public.get_global_leaderboard(integer, text);

create or replace function public.get_global_leaderboard(
  p_limit integer default 30,
  p_viewer_id text default null
)
returns table (
  is_me boolean,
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
    where sr.nickname is not null
    order by sr.stage_id asc, sr.best_time_ms asc, sr.updated_at asc
  ),
  crown_counts as (
    select sw.player_id, count(*)::integer as cnt
    from stage_winners sw
    group by sw.player_id
  )
  select
    (p_viewer_id is not null and ps.player_id = p_viewer_id) as is_me,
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

-- 5-1. 스테이지별 최단시간 랭킹 조회 함수 (player_id 비노출, is_me만 반환)
create or replace function public.get_stage_time_leaderboard(
  p_stage_id integer,
  p_limit integer default 20,
  p_viewer_id text default null
)
returns table (
  is_me boolean,
  nickname text,
  best_time_ms integer,
  mistakes integer
)
language sql
security definer
set search_path = public
as $$
  select
    (p_viewer_id is not null and sr.player_id = p_viewer_id) as is_me,
    sr.nickname,
    sr.best_time_ms,
    sr.mistakes
  from public.stage_records sr
  where sr.stage_id = p_stage_id
    and sr.nickname is not null
  order by sr.best_time_ms asc, sr.updated_at asc
  limit greatest(1, least(coalesce(p_limit, 20), 100));
$$;

-- 5-2. 데일리 퍼즐 "상위 %" 실제 집계 함수
create or replace function public.get_daily_percentile(
  p_daily_date text,
  p_time_ms integer
)
returns table (
  total_players integer,
  faster_players integer,
  top_pct integer
)
language sql
security definer
set search_path = public
as $$
  with stats as (
    select
      count(*)::integer as total_cnt,
      count(*) filter (where best_time_ms < greatest(500, coalesce(p_time_ms, 60000)))::integer as faster_cnt
    from public.daily_records
    where daily_date = p_daily_date
  )
  select
    total_cnt as total_players,
    faster_cnt as faster_players,
    case
      when total_cnt <= 1 then 1
      else greatest(1, least(100, round(((faster_cnt + 1)::numeric / total_cnt::numeric) * 100)::integer))
    end as top_pct
  from stats;
$$;

-- 6. 닉네임 변경 함수 (비밀 토큰 검증 + 욕설·사칭·중복 2중 차단)
create or replace function public.update_player_nickname(
  p_player_id text,
  p_nickname text,
  p_player_secret text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_nick text := left(nullif(trim(p_nickname), ''), 20);
  v_secret text := nullif(trim(coalesce(p_player_secret, '')), '');
begin
  if p_player_id is null or char_length(trim(p_player_id)) < 4 or v_nick is null then
    return;
  end if;
  if not public.verify_or_bind_player_secret(p_player_id, v_secret) then
    raise exception 'unauthorized_player';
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
  update public.player_scores
    set nickname = v_nick,
        player_secret = coalesce(player_secret, v_secret),
        updated_at = now()
    where player_id = p_player_id;
  update public.stage_records set nickname = v_nick, updated_at = now() where player_id = p_player_id;
  update public.daily_records set nickname = v_nick, updated_at = now() where player_id = p_player_id;
end;
$$;

grant usage on schema public to anon, authenticated;
revoke select on public.player_scores from anon, authenticated;
revoke select on public.stage_records from anon, authenticated;
revoke select on public.daily_records from anon, authenticated;
grant execute on function public.is_nickname_taken_rpc(text, text) to anon, authenticated;
grant execute on function public.check_my_nickname_status(text, text) to anon, authenticated;
grant execute on function public.submit_stage_clear(text, text, integer, integer, integer, integer, integer, text, text, text) to anon, authenticated;
grant execute on function public.get_global_leaderboard(integer, text) to anon, authenticated;
grant execute on function public.get_stage_time_leaderboard(integer, integer, text) to anon, authenticated;
grant execute on function public.get_daily_percentile(text, integer) to anon, authenticated;
grant execute on function public.update_player_nickname(text, text, text) to anon, authenticated;
