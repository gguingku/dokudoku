-- 도쿠도쿠 정식 출시 때 한 번만 실행 (300단계)
-- 주의: 맨 아래에서 테스트 랭킹을 모두 지운다. 되돌릴 수 없다.
-- 중간에 오류가 나면 아무것도 바뀌지 않는다.
begin;

-- 1. 200단계까지만 받던 제한을 500단계까지로 넓힌다
do $$
declare r record;
begin
  for r in
    select conname, conrelid::regclass as tbl from pg_constraint
    where contype = 'c'
      and conrelid in ('public.player_scores'::regclass, 'public.stage_records'::regclass)
      and (pg_get_constraintdef(oid) like '%max_stage%' or pg_get_constraintdef(oid) like '%stage_id%')
  loop
    execute format('alter table %s drop constraint %I', r.tbl, r.conname);
  end loop;
end $$;
alter table public.player_scores add constraint player_scores_max_stage_check check (max_stage between 0 and 500);
alter table public.stage_records add constraint stage_records_stage_id_check check (stage_id between 1 and 500);

-- 2. 새 판 크기로 점수를 계산하는 저장 함수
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

grant execute on function public.submit_stage_clear(text, text, integer, integer, integer, integer, integer, text, text, text) to anon, authenticated;

-- 3. 테스트 랭킹 비우기
truncate table public.stage_records, public.player_scores, public.daily_records;

commit;
notify pgrst, 'reload schema';
