-- 깜박마을 DB 3차 수정 (2026-12, 2장 「대신 쓴 편지」). 러버블에서 마이그레이션으로 실행한다.
-- village_vote가 2장의 선택·까닭도 받게 한다. 그 밖의 규칙은 2차 수정(village-db-v2.sql)과 같다.
-- 선택과 까닭의 이름은 src/village/story.ts 의 CHOICES, REASONS 와 같아야 한다.

create or replace function public.village_vote(
  p_code text, p_chapter int, p_round text, p_device uuid, p_choice text, p_reason text
)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  v_old record;
  v_had boolean;
begin
  if (p_chapter, p_choice, p_reason) not in (
    (1, 'open', 'fast'), (1, 'open', 'wish'), (1, 'open', 'fog'),
    (1, 'closed', 'secret'), (1, 'closed', 'mistake'), (1, 'closed', 'hide'),
    (2, 'write', 'voice'), (2, 'write', 'busy'), (2, 'write', 'kind'),
    (2, 'self', 'hand'), (2, 'self', 'grow'), (2, 'self', 'whose')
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
