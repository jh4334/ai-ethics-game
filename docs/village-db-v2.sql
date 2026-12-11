-- 깜박마을 DB 2차 수정 (2026-12 재귀개선). 러버블에서 마이그레이션으로 실행한다.
-- 1) 수업 열기의 시간당 한도를 없앤다. 누가 일부러 많이 열어도 선생님이 막히지 않는다(행이 작고 30일 뒤 지워진다).
-- 2) 1장에 없는 선택·까닭 조합은 받지 않는다(화면에 안 보이는 표로 정원을 채우는 것을 막는다).
-- 3) 토론 전 답이 실제로 바뀌었을 때만 토론 후 답을 지운다(이어 하기로 다시 보낼 때 토론 후 답이 사라지던 문제).
-- 4) 같은 수업에서 '처음부터'를 누르면 그 기기의 표를 모두 지운다(village_restart).
-- 남은 한계: 로그인이 없어서, 수업 코드를 아는 사람이 기기 번호를 꾸며 정원(100표)을 채우는 것은 막을 수 없다.
--   그럴 때는 선생님이 새 코드를 연다.
-- 남은 한계: '처음부터'로 표를 지운 직후 응답만 끊기고 학생이 '이어서 하기'를 고르면 예전 표 1장이 다시 생길 수 있다.

create or replace function public.village_open()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_code text;
  v_key uuid;
begin
  delete from public.village_classes where created_at < now() - interval '30 days';
  for i in 1..20 loop
    v_code := lpad(floor(random() * 1000000)::int::text, 6, '0');
    insert into public.village_classes (code) values (v_code)
      on conflict do nothing returning teacher_key into v_key;
    if v_key is not null then
      return jsonb_build_object('code', v_code, 'key', v_key);
    end if;
  end loop;
  raise exception 'no free code';
end $$;

create or replace function public.village_vote(
  p_code text, p_chapter int, p_round text, p_device uuid, p_choice text, p_reason text
)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  v_old record;
  v_had boolean;
begin
  if p_chapter <> 1 or (p_choice, p_reason) not in (
    ('open', 'fast'), ('open', 'wish'), ('open', 'fog'),
    ('closed', 'secret'), ('closed', 'mistake'), ('closed', 'hide')
  ) then
    raise exception 'unknown answer';
  end if;
  perform 1 from public.village_classes
    where code = p_code and created_at > now() - interval '30 days' for update;
  if not found then
    return false;
  end if;
  select choice, reason into v_old from public.village_votes
    where code = p_code and chapter = p_chapter and round = p_round and device = p_device;
  v_had := found;
  if not v_had and (
    select count(*) from public.village_votes
    where code = p_code and chapter = p_chapter and round = p_round
  ) >= 100 then
    raise exception 'class is full';
  end if;
  -- 처음부터 다시 해서 토론 전 답이 바뀌면, 예전의 토론 후 답은 지운다
  if p_round = 'before' and v_had and (v_old.choice, v_old.reason) is distinct from (p_choice, p_reason) then
    delete from public.village_votes
      where code = p_code and chapter = p_chapter and round = 'after' and device = p_device;
  end if;
  insert into public.village_votes (code, chapter, round, device, choice, reason)
    values (p_code, p_chapter, p_round, p_device, p_choice, p_reason)
    on conflict (code, chapter, round, device)
    do update set choice = excluded.choice, reason = excluded.reason, updated_at = now();
  return true;
end $$;

create or replace function public.village_restart(p_code text, p_chapter int, p_device uuid)
returns void language sql security definer set search_path = '' as $$
  delete from public.village_votes
  where code = p_code and chapter = p_chapter and device = p_device
$$;
revoke execute on function public.village_restart(text, int, uuid) from public;
grant execute on function public.village_restart(text, int, uuid) to anon, authenticated;
