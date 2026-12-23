-- Du Jing Ban: tables, access rules and the few functions the app calls.
--
-- Who may do what is decided here, not in the browser:
--   * Ketua (staff.is_head) reads and writes everything.
--   * Other teachers read class data, mark attendance and scores, and move tasks. They never see
--     kas, evaluations, prospects or access codes.
--   * Parents have no access to any table. They get one function that returns their own children only.
--   * Signed in without a redeemed code means no data at all.
-- src/services/permissions.ts mirrors these rules so the app hides what the server would refuse.

create schema if not exists private;
revoke all on schema private from public;

/* ---------- Tables ---------- */

create table public.staff (
  id text primary key,
  name text not null check (length(trim(name)) between 1 and 120),
  is_head boolean not null default false
);

create table public.parents (
  id text primary key,
  name text not null,
  phone text not null default ''
);

create table public.sundays (
  date date primary key,
  kind text not null default 'regular' check (kind in ('regular', 'special', 'holiday')),
  event text,
  topic text not null default '',
  mc_id text references public.staff on delete set null,
  fu_mc_id text references public.staff on delete set null,
  progress_note text not null default '',
  progress_status text not null default 'empty' check (progress_status in ('empty', 'draft', 'published'))
);

create table public.students (
  id text primary key,
  parent_id text references public.parents on delete set null,
  klass text not null check (klass in ('kecil', 'besar')),
  name text not null check (length(trim(name)) between 1 and 120),
  hanzi text,
  nickname text,
  gender text not null check (gender in ('L', 'P')),
  dob date,
  school text not null default '',
  grade text not null default '',
  address text not null default '',
  father jsonb not null default '{}',
  mother jsonb not null default '{}',
  home_phone text not null default '',
  tickets integer not null default 0 check (tickets >= 0),
  encouragement text not null default ''
);
create index on public.students (parent_id);

create table public.attendance (
  date date not null references public.sundays on delete cascade,
  student_id text not null references public.students on delete cascade,
  status text not null check (status in ('hadir', 'absen', 'libur')),
  primary key (date, student_id)
);
create index on public.attendance (student_id);

create table public.staff_attendance (
  date date not null references public.sundays on delete cascade,
  staff_id text not null references public.staff on delete cascade,
  status text not null check (status in ('hadir', 'izin', 'absen')),
  primary key (date, staff_id)
);
create index on public.staff_attendance (staff_id);

-- One row per category, so two teachers can score the same child at the same time.
create table public.scores (
  date date not null references public.sundays on delete cascade,
  student_id text not null references public.students on delete cascade,
  key text not null check (key in ('kehadiran', 'tingkahLaku', 'kesopanan', 'tepatWaktu', 'catatanRapi', 'kuis', 'poinTambahan')),
  value smallint not null check (value between 0 and 5),
  primary key (date, student_id, key)
);
create index on public.scores (student_id);

create table public.stars (
  id text primary key,
  student_id text not null references public.students on delete cascade,
  date date not null,
  reason text not null,
  by_role text not null check (by_role in ('head', 'mc', 'fumc'))
);
create index on public.stars (student_id);

create table public.badges (
  id text primary key,
  name text not null,
  description text not null default '',
  tone text not null,
  icon text not null,
  rule jsonb not null,
  active boolean not null default true
);

create table public.awards (
  student_id text not null references public.students on delete cascade,
  badge_id text not null references public.badges on delete cascade,
  date date not null,
  note text not null default '',
  by_role text not null check (by_role in ('head', 'mc', 'fumc')),
  primary key (student_id, badge_id)
);
create index on public.awards (badge_id);

create table public.tasks (
  id text primary key,
  title text not null,
  role text not null check (role in ('head', 'mc', 'fumc')),
  sunday date not null references public.sundays on delete cascade,
  assignee_id text references public.staff on delete set null,
  status text not null default 'todo' check (status in ('todo', 'doing', 'done')),
  notes text not null default '',
  checklist jsonb not null default '[]'
);
create index on public.tasks (sunday);

create table public.evaluations (
  id text primary key,
  date date not null,
  title text not null,
  points jsonb not null default '[]'
);

create table public.prospects (
  id text primary key,
  name text not null,
  address text not null default '',
  phone text not null default '',
  status text not null check (status in ('no-number', 'contacted', 'interested', 'declined', 'joined')),
  invited_by text not null default '',
  sponsor text not null default ''
);

create table public.kas (
  id text primary key,
  date date not null,
  type text not null check (type in ('in', 'out')),
  amount bigint not null check (amount > 0),
  note text not null default ''
);

create table public.parent_messages (
  id text primary key,
  parent_id text not null references public.parents on delete cascade,
  student_id text not null references public.students on delete cascade,
  date date not null,
  text text not null check (length(text) between 1 and 2000)
);
create index on public.parent_messages (parent_id);
create index on public.parent_messages (student_id);

-- starReasons, teacherPhone and kasOpening (Ketua only).
create table public.settings (
  key text primary key check (key in ('starReasons', 'teacherPhone', 'kasOpening')),
  value jsonb not null
);

-- A personal code signs one teacher or one family in, on as many devices as they use.
create table public.access_codes (
  code text primary key,
  staff_id text unique references public.staff on delete cascade,
  parent_id text unique references public.parents on delete cascade,
  check (num_nonnulls(staff_id, parent_id) = 1)
);

-- Which signed-in device belongs to whom. Written only by the functions below.
create table private.members (
  user_id uuid primary key references auth.users on delete cascade,
  staff_id text references public.staff on delete cascade,
  parent_id text references public.parents on delete cascade,
  created_at timestamptz not null default now(),
  check (num_nonnulls(staff_id, parent_id) = 1)
);
create index on private.members (staff_id);
create index on private.members (parent_id);

-- Counts every change, so devices can ask "anything new?" cheaply.
create table private.revision (
  only_row boolean primary key default true check (only_row),
  n bigint not null default 0
);
insert into private.revision default values;

/* ---------- Who is asking ---------- */

create function private.my_staff_id() returns text
language sql stable security definer set search_path = '' as
$$ select staff_id from private.members where user_id = (select auth.uid()) $$;

create function private.my_parent_id() returns text
language sql stable security definer set search_path = '' as
$$ select parent_id from private.members where user_id = (select auth.uid()) $$;

create function private.is_staff() returns boolean
language sql stable security definer set search_path = '' as
$$ select private.my_staff_id() is not null $$;

create function private.is_head() returns boolean
language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.staff where id = private.my_staff_id() and is_head) $$;

/* ---------- Table access ---------- */

do $$
declare
  every text[] := array['staff', 'parents', 'sundays', 'students', 'attendance', 'staff_attendance', 'scores', 'stars', 'badges',
    'awards', 'tasks', 'evaluations', 'prospects', 'kas', 'parent_messages', 'settings', 'access_codes'];
  t text;
begin
  foreach t in array every loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy "ketua: all" on public.%I to authenticated using ((select private.is_head())) with check ((select private.is_head()))', t);
  end loop;

  foreach t in array array['staff', 'parents', 'sundays', 'students', 'badges', 'tasks', 'parent_messages'] loop
    execute format('create policy "teachers: read" on public.%I for select to authenticated using ((select private.is_staff()))', t);
  end loop;

  foreach t in array array['attendance', 'staff_attendance', 'scores', 'stars', 'awards'] loop
    execute format('create policy "teachers: all" on public.%I to authenticated using ((select private.is_staff())) with check ((select private.is_staff()))', t);
  end loop;

  -- Which columns teachers may change is checked by the triggers below.
  foreach t in array array['sundays', 'students', 'tasks'] loop
    execute format('create policy "teachers: update" on public.%I for update to authenticated using ((select private.is_staff())) with check ((select private.is_staff()))', t);
  end loop;
end $$;

create policy "teachers: read" on public.settings for select to authenticated
  using ((select private.is_staff()) and key <> 'kasOpening');

-- Codes are only ever made by the functions below.
revoke insert, update, delete on public.access_codes from authenticated;

/* ---------- Triggers ---------- */

-- Lets teachers change only the columns named in the trigger. No signed-in user means the SQL editor or a backup.
create function private.limit_teacher_columns() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null and not private.is_head()
     and (to_jsonb(new) - tg_argv) is distinct from (to_jsonb(old) - tg_argv) then
    raise exception 'Only the Ketua may change this' using errcode = '42501';
  end if;
  return new;
end $$;

create trigger teacher_columns before update on public.students
  for each row execute function private.limit_teacher_columns('tickets', 'encouragement');
create trigger teacher_columns before update on public.tasks
  for each row execute function private.limit_teacher_columns('status', 'checklist', 'notes');
create trigger teacher_columns before update on public.sundays
  for each row execute function private.limit_teacher_columns('progress_note', 'progress_status');

-- Parents see published notes, so only the Ketua publishes.
create function private.limit_publishing() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null and not private.is_head() and new.progress_status = 'published'
     and (new.progress_note, new.progress_status) is distinct from (old.progress_note, old.progress_status) then
    raise exception 'Only the Ketua may publish' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger publishing before update on public.sundays for each row execute function private.limit_publishing();

create function private.keep_one_head() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- Serialises changes, so two people cannot remove the last two Ketua at once.
  perform pg_advisory_xact_lock(hashtext('djb.keep_one_head'));
  if not exists (select 1 from public.staff where is_head) then
    raise exception 'There must be at least one Ketua' using errcode = '23514';
  end if;
  return null;
end $$;
create trigger keep_one_head after update or delete on public.staff
  for each statement execute function private.keep_one_head();

-- Ten characters without look-alikes, 50 random bits: not guessable.
create function private.new_code() returns text
language sql volatile set search_path = '' as $$
  select string_agg(substr('0123456789ABCDEFGHJKMNPQRSTVWXYZ', (get_byte(b.bytes, i) & 31) + 1, 1), '')
  from (select uuid_send(gen_random_uuid()) as bytes) b, unnest(array[0, 1, 2, 3, 4, 5, 9, 10, 11, 12]) i
$$;

create function private.give_code() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name = 'staff' then
    insert into public.access_codes (code, staff_id) values (private.new_code(), new.id);
  else
    insert into public.access_codes (code, parent_id) values (private.new_code(), new.id);
  end if;
  return null;
end $$;
create trigger give_code after insert on public.staff for each row execute function private.give_code();
create trigger give_code after insert on public.parents for each row execute function private.give_code();

create function private.bump_revision() returns trigger
language plpgsql security definer set search_path = '' as
$$ begin update private.revision set n = n + 1; return null; end $$;

do $$
declare t text;
begin
  foreach t in array array['staff', 'parents', 'sundays', 'students', 'attendance', 'staff_attendance', 'scores', 'stars', 'badges',
    'awards', 'tasks', 'evaluations', 'prospects', 'kas', 'parent_messages', 'settings', 'access_codes'] loop
    execute format('create trigger bump_revision after insert or update or delete on public.%I for each statement execute function private.bump_revision()', t);
  end loop;
end $$;

/* ---------- Reading ---------- */

-- Everything one parent may see. Contact details, tasks, kas, teachers' names and other children are never selected.
create function private.parent_snapshot() returns jsonb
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
    'settings', (select jsonb_object_agg(key, value) from public.settings where key = 'teacherPhone'))
$$;

create function private.current_revision() returns bigint
language sql stable security definer set search_path = '' as $$ select n from private.revision $$;

-- One call loads the app. It runs with the caller's own rights, so the policies above decide what comes back.
create function public.load_snapshot() returns jsonb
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
        'settings', (select jsonb_object_agg(key, value) from public.settings),
        'access_codes', (select jsonb_agg(to_jsonb(x)) from public.access_codes x)))
    when private.my_parent_id() is not null then jsonb_build_object(
      'me', jsonb_build_object('kind', 'parent', 'id', private.my_parent_id()),
      'revision', private.current_revision(),
      'db', private.parent_snapshot())
  end
$$;

-- Null when this device has no access (any more).
create function public.data_revision() returns bigint
language sql stable set search_path = '' as $$
  select case when private.my_staff_id() is not null or private.my_parent_id() is not null then private.current_revision() end
$$;

/* ---------- Signing in and out ---------- */

create function public.redeem_code(input text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  found_code public.access_codes;
begin
  if auth.uid() is null then return false; end if;
  select * into found_code from public.access_codes
  where code = translate(regexp_replace(upper(input), '[^0-9A-Z]', '', 'g'), 'OIL', '011');
  if not found then return false; end if;
  insert into private.members (user_id, staff_id, parent_id)
  values (auth.uid(), found_code.staff_id, found_code.parent_id)
  on conflict (user_id) do update set staff_id = excluded.staff_id, parent_id = excluded.parent_id, created_at = now();
  return true;
end $$;

create function public.leave() returns void
language sql security definer set search_path = '' as $$ delete from private.members where user_id = auth.uid() $$;

-- A new code also signs that person out everywhere, for a lost phone or a code sent to the wrong chat.
create function public.reset_code(owner_kind text, owner_id text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_head() then raise exception 'Only the Ketua may do this' using errcode = '42501'; end if;
  if owner_kind = 'staff' then
    update public.access_codes set code = private.new_code() where staff_id = owner_id;
    delete from private.members where staff_id = owner_id and user_id <> auth.uid();
  elsif owner_kind = 'parent' then
    update public.access_codes set code = private.new_code() where parent_id = owner_id;
    delete from private.members where parent_id = owner_id;
  end if;
end $$;

create function public.send_parent_message(message_id text, child_id text, message text, on_date date) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.students where id = child_id and parent_id = private.my_parent_id()) then
    raise exception 'Not your child' using errcode = '42501';
  end if;
  insert into public.parent_messages (id, parent_id, student_id, date, text)
  values (message_id, private.my_parent_id(), child_id, on_date, trim(message))
  on conflict (id) do nothing;
end $$;

-- Run once from the SQL editor to get the first code: select private.create_first_head('Name');
create function private.create_first_head(head_name text) returns text
language plpgsql set search_path = '' as $$
declare
  new_id text := gen_random_uuid()::text;
begin
  if exists (select 1 from public.staff where is_head) then raise exception 'There is already a Ketua'; end if;
  insert into public.staff (id, name, is_head) values (new_id, head_name, true);
  return (select code from public.access_codes where staff_id = new_id);
end $$;

/* ---------- Function access ---------- */

revoke execute on all functions in schema private from public, anon, authenticated;
grant usage on schema private to authenticated;
grant execute on function private.my_staff_id(), private.my_parent_id(), private.is_staff(), private.is_head(),
  private.current_revision(), private.parent_snapshot() to authenticated;

revoke execute on function public.load_snapshot(), public.data_revision(), public.redeem_code(text), public.leave(),
  public.reset_code(text, text), public.send_parent_message(text, text, text, date) from public, anon;
grant execute on function public.load_snapshot(), public.data_revision(), public.redeem_code(text), public.leave(),
  public.reset_code(text, text), public.send_parent_message(text, text, text, date) to authenticated;
