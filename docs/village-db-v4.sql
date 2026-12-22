-- 깜박마을 DB 4차 수정 (2026-12, 수업 코드가 장을 기억한다). 러버블에서 마이그레이션으로 실행한다.
-- 숫자 코드로 들어온 학생이 장을 잘못 골라 다른 장에 표를 넣는 일을 막는다.
-- 1) 수업마다 지금 하는 장을 적어 둔다(village_classes.chapter, 처음 값 1).
-- 2) 선생님 화면이 장을 고르면 그 수업의 장을 바꾼다(village_set_chapter). 열쇠가 맞을 때만 바뀐다.
-- 3) 학생 화면은 코드로 그 수업의 장을 받는다(village_chapter). 없는 수업이면 null.
-- village_exists 는 예전 화면이 쓰므로 그대로 둔다. 장 번호는 src/village/story.ts 의 CHAPTERS 와 같아야 한다.

alter table public.village_classes
  add column chapter smallint not null default 1 check (chapter between 1 and 20);

create function public.village_chapter(p_code text)
returns int language sql stable security definer set search_path = '' as $$
  select chapter::int from public.village_classes
  where code = p_code and created_at > now() - interval '30 days'
$$;

create function public.village_set_chapter(p_code text, p_key uuid, p_chapter int)
returns boolean language sql security definer set search_path = '' as $$
  with done as (
    update public.village_classes set chapter = p_chapter
    where code = p_code and teacher_key = p_key and p_chapter in (1, 2)
      and created_at > now() - interval '30 days'
    returning 1
  )
  select exists (select 1 from done)
$$;

revoke execute on function
  public.village_chapter(text),
  public.village_set_chapter(text, uuid, int)
from public;
grant execute on function
  public.village_chapter(text),
  public.village_set_chapter(text, uuid, int)
to anon, authenticated;
