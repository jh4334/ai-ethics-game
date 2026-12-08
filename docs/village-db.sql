-- 깜박마을 수업 집계. 러버블(Lovable Cloud)에서 실행한다. supabase/migrations 에 직접 넣지 않는다.
-- 이름·계정은 받지 않는다. 표는 모두 잠그고 아래 함수로만 읽고 쓴다.

create table public.village_classes (
  code text primary key check (code ~ '^[0-9]{6}$'),
  teacher_key uuid not null default gen_random_uuid(),
  created_at timestamptz not null default now()
);

create table public.village_votes (
  code text not null references public.village_classes (code) on delete cascade,
  chapter smallint not null check (chapter between 1 and 20),
  round text not null check (round in ('before', 'after')),
  device uuid not null,
  choice text not null check (choice ~ '^[a-z]{1,20}$'),
  reason text not null check (reason ~ '^[a-z]{1,20}$'),
  updated_at timestamptz not null default now(),
  primary key (code, chapter, round, device)
);

alter table public.village_classes enable row level security;
alter table public.village_votes enable row level security;
revoke all on public.village_classes, public.village_votes from public, anon, authenticated;

-- 선생님: 수업을 열고 코드와 열쇠를 받는다. 30일 지난 수업은 이때 지운다.
create function public.village_open()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_code text;
  v_key uuid;
begin
  delete from public.village_classes where created_at < now() - interval '30 days';
  if (select count(*) from public.village_classes where created_at > now() - interval '1 hour') >= 200 then
    raise exception 'too many classes';
  end if;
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

-- 학생: 코드가 있는 수업인지 확인한다.
create function public.village_exists(p_code text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.village_classes
    where code = p_code and created_at > now() - interval '30 days'
  )
$$;

-- 학생: 기기 한 대가 한 표. 다시 보내면 바뀐 답으로 덮어쓴다. 없는 수업이면 false.
create function public.village_vote(
  p_code text, p_chapter int, p_round text, p_device uuid, p_choice text, p_reason text
)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.village_classes
    where code = p_code and created_at > now() - interval '30 days' for update;
  if not found then
    return false;
  end if;
  if not exists (
    select 1 from public.village_votes
    where code = p_code and chapter = p_chapter and round = p_round and device = p_device
  ) and (
    select count(*) from public.village_votes
    where code = p_code and chapter = p_chapter and round = p_round
  ) >= 100 then
    raise exception 'class is full';
  end if;
  -- 처음부터 다시 하면 예전의 토론 후 답은 지운다
  if p_round = 'before' then
    delete from public.village_votes
      where code = p_code and chapter = p_chapter and round = 'after' and device = p_device;
  end if;
  insert into public.village_votes (code, chapter, round, device, choice, reason)
    values (p_code, p_chapter, p_round, p_device, p_choice, p_reason)
    on conflict (code, chapter, round, device)
    do update set choice = excluded.choice, reason = excluded.reason, updated_at = now();
  return true;
end $$;

-- 선생님: 열쇠가 맞을 때만 까닭별 수와 생각이 바뀐 수를 준다. 기기 번호는 내보내지 않는다.
create function public.village_tally(p_code text, p_key uuid, p_chapter int)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'before', (
      select coalesce(jsonb_object_agg(reason, n), '{}'::jsonb) from (
        select reason, count(*) as n from public.village_votes
        where code = c.code and chapter = p_chapter and round = 'before' group by reason
      ) b
    ),
    'after', (
      select coalesce(jsonb_object_agg(reason, n), '{}'::jsonb) from (
        select reason, count(*) as n from public.village_votes
        where code = c.code and chapter = p_chapter and round = 'after' group by reason
      ) a
    ),
    'moved', (
      select count(*) from public.village_votes x
      join public.village_votes y using (code, chapter, device)
      where x.code = c.code and x.chapter = p_chapter
        and x.round = 'before' and y.round = 'after' and x.choice <> y.choice
    )
  )
  from public.village_classes c
  where c.code = p_code and c.teacher_key = p_key
$$;

revoke execute on function
  public.village_open(),
  public.village_exists(text),
  public.village_vote(text, int, text, uuid, text, text),
  public.village_tally(text, uuid, int)
from public;
grant execute on function
  public.village_open(),
  public.village_exists(text),
  public.village_vote(text, int, text, uuid, text, text),
  public.village_tally(text, uuid, int)
to anon, authenticated;
