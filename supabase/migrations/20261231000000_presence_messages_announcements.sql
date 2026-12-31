-- Last seen, announcements, and parents editing their own messages. Only adds to what is there, so the
-- previous version of the app keeps working while this one is being deployed.

/* ---------- Last seen ---------- */

-- One row per person, not per device, and kept after signing out. It has no revision trigger on purpose:
-- a heartbeat must not make every other device reload.
create table private.presence (
  staff_id text unique references public.staff on delete cascade,
  parent_id text unique references public.parents on delete cascade,
  last_seen timestamptz not null default now(),
  check (num_nonnulls(staff_id, parent_id) = 1)
);
alter table private.presence enable row level security;
revoke all on private.presence from public, anon, authenticated;

-- People who are already signed in were last known to be here when they entered their code.
insert into private.presence (staff_id, parent_id, last_seen)
select staff_id, parent_id, max(created_at) from private.members group by staff_id, parent_id;

-- Marks the caller as here now. Teachers get back when each teacher was last here, the Ketua also each family.
-- Seconds instead of a time, so a phone with a wrong clock still shows the right status.
create function public.heartbeat() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me_staff text := private.my_staff_id();
  me_parent text := private.my_parent_id();
begin
  if me_staff is not null then
    insert into private.presence (staff_id) values (me_staff) on conflict (staff_id) do update set last_seen = now();
  elsif me_parent is not null then
    insert into private.presence (parent_id) values (me_parent) on conflict (parent_id) do update set last_seen = now();
  end if;
  if me_staff is null then return '[]'::jsonb; end if;
  return (
    select coalesce(jsonb_agg(jsonb_build_object(
      'kind', case when p.staff_id is not null then 'staff' else 'parent' end,
      'id', coalesce(p.staff_id, p.parent_id),
      'seconds', greatest(0, floor(extract(epoch from now() - p.last_seen))))), '[]'::jsonb)
    from private.presence p
    where p.staff_id is not null or private.is_head());
end $$;

/* ---------- Parents' own messages ---------- */

alter table public.parent_messages add column edited boolean not null default false;

create function public.edit_parent_message(message_id text, message text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.parent_messages set text = trim(message), edited = true
  where id = message_id and parent_id = private.my_parent_id();
  if not found then raise exception 'Not your message' using errcode = '42501'; end if;
end $$;

-- Deleting twice is fine: the message is gone either way.
create function public.delete_parent_message(message_id text) returns void
language sql security definer set search_path = '' as $$
  delete from public.parent_messages where id = message_id and parent_id = private.my_parent_id()
$$;

/* ---------- Announcements ---------- */

create table public.announcements (
  id text primary key,
  date date not null,
  title text not null check (length(trim(title)) between 1 and 200),
  body text not null default '' check (length(body) <= 5000),
  audience text not null default 'all' check (audience in ('all', 'staff')),
  pinned boolean not null default false
);
alter table public.announcements enable row level security;
revoke all on public.announcements from public, anon, authenticated;
grant select, insert, update, delete on public.announcements to authenticated;
create policy "ketua: all" on public.announcements to authenticated
  using ((select private.is_head())) with check ((select private.is_head()));
create policy "teachers: read" on public.announcements for select to authenticated using ((select private.is_staff()));
create trigger bump_revision after insert or update or delete on public.announcements
  for each statement execute function private.bump_revision();

-- The same two functions as before, plus the announcements.
create or replace function private.parent_snapshot() returns jsonb
language sql stable security definer set search_path = '' as $$
  with kids as (select * from public.students where parent_id = private.my_parent_id())
  select jsonb_build_object(
    'parents', (select jsonb_agg(jsonb_build_object('id', id, 'name', name)) from public.parents where id = private.my_parent_id()),
    'students', (select jsonb_agg(jsonb_build_object('id', id, 'parent_id', parent_id, 'klass', klass, 'name', name, 'hanzi', hanzi,
        'nickname', nickname, 'tickets', tickets, 'encouragement', encouragement) order by klass desc, name) from kids),
    'attendance', (select jsonb_object_agg(date || '|' || student_id, status) from public.attendance where student_id in (select id from kids)),
    'scores', (select jsonb_object_agg(k, v) from (
        select date || '|' || student_id as k, jsonb_object_agg(key, value) as v
        from public.scores where student_id in (select id from kids) group by date, student_id) s),
    'stars', (select jsonb_agg(jsonb_build_object('id', id, 'student_id', student_id, 'date', date, 'reason', reason)) from public.stars where student_id in (select id from kids)),
    'awards', (select jsonb_agg(jsonb_build_object('student_id', student_id, 'badge_id', badge_id, 'date', date, 'note', note)) from public.awards where student_id in (select id from kids)),
    'badges', (select jsonb_agg(to_jsonb(b) order by b.id) from public.badges b
        where b.active or b.id in (select badge_id from public.awards where student_id in (select id from kids))),
    'sundays', (select jsonb_agg(jsonb_build_object('date', date, 'kind', kind, 'event', event,
        'topic', case when kind = 'regular' then '' else topic end,
        'progress_note', case when progress_status = 'published' then progress_note else '' end,
        'progress_status', case when progress_status = 'published' then 'published' else 'empty' end) order by date) from public.sundays),
    'parent_messages', (select jsonb_agg(to_jsonb(m) order by m.date) from public.parent_messages m
        where m.parent_id = private.my_parent_id() and m.student_id in (select id from kids)),
    'announcements', (select jsonb_agg(to_jsonb(a) order by a.date, a.id) from public.announcements a where a.audience = 'all'),
    'settings', (select jsonb_object_agg(key, value) from public.settings where key = 'teacherPhone'))
$$;

create or replace function public.load_snapshot() returns jsonb
language sql stable set search_path = '' as $$
  select case
    when private.my_staff_id() is not null then jsonb_build_object(
      'me', jsonb_build_object('kind', case when private.is_head() then 'head' else 'teacher' end, 'id', private.my_staff_id()),
      'revision', private.current_revision(),
      'db', jsonb_build_object(
        'staff', (select jsonb_agg(to_jsonb(x) order by x.is_head desc, x.name) from public.staff x),
        'parents', (select jsonb_agg(to_jsonb(x) order by x.name) from public.parents x),
        'sundays', (select jsonb_agg(to_jsonb(x) order by x.date) from public.sundays x),
        'students', (select jsonb_agg(to_jsonb(x) order by x.klass desc, x.name) from public.students x),
        'attendance', (select jsonb_object_agg(date || '|' || student_id, status) from public.attendance),
        'staff_attendance', (select jsonb_object_agg(date || '|' || staff_id, status) from public.staff_attendance),
        'scores', (select jsonb_object_agg(k, v) from (
            select date || '|' || student_id as k, jsonb_object_agg(key, value) as v from public.scores group by date, student_id) s),
        'stars', (select jsonb_agg(to_jsonb(x) order by x.date, x.id) from public.stars x),
        'badges', (select jsonb_agg(to_jsonb(x) order by x.id) from public.badges x),
        'awards', (select jsonb_agg(to_jsonb(x) order by x.date) from public.awards x),
        'tasks', (select jsonb_agg(to_jsonb(x) order by x.sunday, x.id) from public.tasks x),
        'evaluations', (select jsonb_agg(to_jsonb(x)) from public.evaluations x),
        'prospects', (select jsonb_agg(to_jsonb(x) order by x.name) from public.prospects x),
        'kas', (select jsonb_agg(to_jsonb(x) order by x.date) from public.kas x),
        'parent_messages', (select jsonb_agg(to_jsonb(x) order by x.date, x.id) from public.parent_messages x),
        'announcements', (select jsonb_agg(to_jsonb(x) order by x.date, x.id) from public.announcements x),
        'settings', (select jsonb_object_agg(key, value) from public.settings),
        'access_codes', (select jsonb_agg(to_jsonb(x)) from public.access_codes x)))
    when private.my_parent_id() is not null then jsonb_build_object(
      'me', jsonb_build_object('kind', 'parent', 'id', private.my_parent_id()),
      'revision', private.current_revision(),
      'db', private.parent_snapshot())
  end
$$;

/* ---------- Function access ---------- */

revoke execute on function public.heartbeat(), public.edit_parent_message(text, text), public.delete_parent_message(text) from public, anon;
grant execute on function public.heartbeat(), public.edit_parent_message(text, text), public.delete_parent_message(text) to authenticated;
