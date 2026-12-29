// 게임의 판 크기를 랭킹 서버 설정에 채우고, 출시 때 한 번 실행할 supabase_launch.sql을 만든다.
// 사용법: node tools/ranking/make_sql.mjs  (서버에는 접속하지 않는다)
import { readFileSync, writeFileSync } from 'node:fs';
import { PUZZLES } from '../../www/js/puzzles.js';

const root = new URL('../../', import.meta.url);
PUZZLES.forEach((p, i) => {
  if (p.id !== i + 1 || !(p.size >= 4 && p.size <= 12)) throw new Error(`판 번호나 크기가 이상해요: ${i + 1}번째 (id ${p.id}, size ${p.size})`);
});
const setupUrl = new URL('supabase_ranking_setup.sql', root);
const setup = readFileSync(setupUrl, 'utf8').replace(/\/\*SIZES\*\/.*?\/\*END\*\//s, `/*SIZES*/${PUZZLES.map((p) => p.size).join(',')}/*END*/`);
writeFileSync(setupUrl, setup);

const from = setup.indexOf('drop function if exists public.submit_stage_clear');
const to = setup.indexOf('-- 5. 전체 점수 랭킹 조회 함수');
const grant = setup.match(/^grant execute on function public\.submit_stage_clear.*$/m)[0];
if (from < 0 || to < 0) throw new Error('supabase_ranking_setup.sql에서 저장 함수를 찾지 못했어요');

writeFileSync(new URL('supabase_launch.sql', root), `-- 도쿠도쿠 정식 출시 때 한 번만 실행 (${PUZZLES.length}단계)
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
${setup.slice(from, to).trim()}

${grant}

-- 3. 테스트 랭킹 비우기
truncate table public.stage_records, public.player_scores, public.daily_records;

commit;
notify pgrst, 'reload schema';
`);
console.log(`${PUZZLES.length}단계로 supabase_ranking_setup.sql과 supabase_launch.sql을 만들었어요`);
