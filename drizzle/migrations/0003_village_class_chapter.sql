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
