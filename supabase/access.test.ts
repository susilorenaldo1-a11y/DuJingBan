import { PGlite } from '@electric-sql/pglite';
import { readdirSync, readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { getParentChildView } from '../src/services/scope';
import { createSeed } from '../src/services/seed';
import { diff, emptyDb, fromSnapshot, type Change, type Snapshot } from '../src/services/sync';
import type { Database } from '../src/types';

/**
 * Runs the real migrations in an in-process Postgres and checks what each person can reach.
 * All people here are the made-up ones from the sample data.
 */

const NOW = '2026-12-23';
const seed = createSeed(NOW);
const pg = new PGlite();

const USERS = { head: 1, teacher: 2, melati: 3, sakura: 4, stranger: 5 } as const;
type User = keyof typeof USERS;
const uuid = (u: User) => `00000000-0000-0000-0000-00000000000${USERS[u]}`;

/** Runs one statement the way the API does: as `authenticated`, with the caller's id in the token. */
const as = async <T = Record<string, unknown>>(user: User | 'anon', sql: string, params: unknown[] = []): Promise<T[]> =>
  pg.transaction(async (tx) => {
    const claims = user === 'anon' ? {} : { sub: uuid(user), role: 'authenticated' };
    await tx.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify(claims)]);
    await tx.exec(`set local role ${user === 'anon' ? 'anon' : 'authenticated'}`);
    return (await tx.query<T>(sql, params)).rows;
  });

const load = async (user: User) => (await as<{ s: Snapshot | null }>(user, 'select public.load_snapshot() as s'))[0].s;
const count = async (user: User, table: string) => Number((await as<{ n: string }>(user, `select count(*) as n from public.${table}`))[0].n);

/** Same statements the API makes from the app's changes. */
const apply = async (user: User, changes: Change[]) => {
  const cell = (v: unknown) => (typeof v === 'object' && v !== null ? JSON.stringify(v) : v);
  for (const c of changes) {
    if (c.kind === 'upsert') {
      const cols = Object.keys(c.rows[0]);
      const keys = c.onConflict.split(',');
      const rest = cols.filter((k) => !keys.includes(k));
      for (const row of c.rows) {
        const wrap = (k: string, i: number) => (c.table === 'settings' && k === 'value' ? `$${i + 1}::jsonb` : `$${i + 1}`);
        await as(user, `insert into public.${c.table} (${cols.join()}) values (${cols.map(wrap).join()}) on conflict (${c.onConflict}) do ${rest.length ? `update set ${rest.map((k) => `${k} = excluded.${k}`).join()}` : 'nothing'}`,
          cols.map((k) => (c.table === 'settings' && k === 'value' ? JSON.stringify(row[k]) : cell(row[k]))));
      }
    } else {
      const m = Object.entries(c.match);
      const v = c.kind === 'update' ? Object.entries(c.values) : [];
      const where = m.map(([k], i) => `${k} = $${v.length + i + 1}`).join(' and ');
      await as(user, c.kind === 'update' ? `update public.${c.table} set ${v.map(([k], i) => `${k} = $${i + 1}`).join()} where ${where}` : `delete from public.${c.table} where ${where}`, [...v, ...m].map(([, x]) => cell(x)));
    }
  }
};

beforeAll(async () => {
  // The parts of Supabase the migrations rely on.
  await pg.exec(`
    create role anon; create role authenticated;
    create schema auth; grant usage on schema auth to anon, authenticated;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')::uuid $$;
    -- Older projects open every new table to everyone; the migration has to undo that.
    alter default privileges in schema public grant all on tables to anon, authenticated;
    alter default privileges in schema public grant execute on functions to anon, authenticated;
    grant usage on schema public to anon, authenticated;
  `);
  for (const u of Object.keys(USERS) as User[]) await pg.query('insert into auth.users values ($1)', [uuid(u)]);
  const dir = `${import.meta.dirname}/migrations`;
  for (const file of readdirSync(dir).sort()) await pg.exec(readFileSync(`${dir}/${file}`, 'utf8'));

  // The first Ketua signs in with the code from the SQL editor, then fills the class through the app's own sync.
  const [{ code }] = (await pg.query<{ code: string }>(`select private.create_first_head('Ce Mira') as code`)).rows;
  expect((await as<{ ok: boolean }>('head', 'select public.redeem_code($1) as ok', [`${code.slice(0, 5)}-${code.slice(5)}`.toLowerCase()]))[0].ok).toBe(true);
  const start = fromSnapshot((await load('head'))!);
  const me = start.staff[0];
  const rename = (id?: string) => (id === 'mira' ? me.id : id);
  const target: Database = {
    ...seed,
    staff: seed.staff.map((s) => (s.id === 'mira' ? me : s)),
    tasks: seed.tasks.map((t) => ({ ...t, assigneeId: rename(t.assigneeId) })),
    staffAttendance: Object.fromEntries(Object.entries(seed.staffAttendance).map(([k, v]) => [k.replace('|mira', `|${me.id}`), v])),
  };
  await apply('head', diff(start, target));

  const codes = (await as<{ code: string; staff_id: string; parent_id: string }>('head', 'select * from public.access_codes'));
  await as('teacher', 'select public.redeem_code($1)', [codes.find((c) => c.staff_id === 'bayu')!.code]);
  await as('melati', 'select public.redeem_code($1)', [codes.find((c) => c.parent_id === 'melati')!.code]);
  await as('sakura', 'select public.redeem_code($1)', [codes.find((c) => c.parent_id === 'sakura')!.code]);
  await pg.query(`insert into public.parent_messages values ('m9', 'sakura', 's11', '2026-12-20', 'PESAN SAKURA')`);
  const [m] = seed.parentMessages;
  await as('melati', 'select public.send_parent_message($1, $2, $3, $4)', [m.id, m.studentId, m.text, m.date]);
}, 120_000);

const TABLES = ['staff', 'parents', 'sundays', 'students', 'attendance', 'staff_attendance', 'scores', 'stars', 'badges', 'awards', 'tasks',
  'evaluations', 'prospects', 'kas', 'parent_messages', 'settings', 'access_codes', 'announcements'];

describe('round trip', () => {
  it('gives the Ketua back exactly what was saved', async () => {
    const db = fromSnapshot((await load('head'))!);
    for (const k of ['attendance', 'scores', 'starReasons', 'kasOpening', 'teacherPhone'] as const) expect(db[k]).toEqual(seed[k]);
    const byId = (l: { id: string }[]) => [...l].sort((a, b) => a.id.localeCompare(b.id)).map((x) => JSON.parse(JSON.stringify(x)));
    expect(byId(db.students)).toEqual(byId(seed.students));
    expect(byId(db.kas)).toEqual(byId(seed.kas));
    expect(db.tasks).toHaveLength(seed.tasks.length);
    expect(db.staff.every((s) => /^[0-9A-Z]{10}$/.test(s.code!))).toBe(true);
    expect(diff(db, db)).toEqual([]);
  });
  it('covers every table with row-level security', async () => {
    const { rows } = await pg.query<{ relname: string; relrowsecurity: boolean }>(`select relname, relrowsecurity from pg_class c join pg_namespace n on n.oid = relnamespace where nspname = 'public' and relkind = 'r'`);
    expect(rows.map((r) => r.relname).sort()).toEqual([...TABLES].sort());
    expect(rows.every((r) => r.relrowsecurity)).toBe(true);
  });
});

describe('Supabase', () => {
  // Its API connections load `safeupdate`, which this in-process Postgres does not have.
  it('never updates or deletes without a where clause', async () => {
    const { rows } = await pg.query<{ proname: string; prosrc: string }>(`select proname, prosrc from pg_proc p join pg_namespace n on n.oid = pronamespace where nspname in ('public', 'private')`);
    const statements = rows.flatMap((f) => f.prosrc.split(';').filter((x) => /\b(update\s+\w+\.\w+\s+set|delete\s+from)\b/i.test(x)).map((x) => ({ in: f.proname, x })));
    expect(statements.length).toBeGreaterThan(3);
    for (const { in: name, x } of statements) expect(x, name).toMatch(/\bwhere\b/i);
  });
});

describe('parents', () => {
  it('reach no table directly', async () => {
    for (const t of TABLES) expect(await count('melati', t), t).toBe(0);
    await expect(as('melati', `insert into public.stars values ('x', 's1', '2026-12-20', 'x', 'mc')`)).rejects.toThrow(/row-level security/);
    await expect(as('melati', 'select * from private.members')).rejects.toThrow(/permission denied/);
  });
  it('receive only their own children, without contact details, tasks, teachers or kas', async () => {
    for (const [user, id] of [['melati', 'melati'], ['sakura', 'sakura']] as const) {
      const snapshot = (await load(user))!;
      expect(snapshot.me).toEqual({ kind: 'parent', id });
      const text = JSON.stringify(snapshot);
      for (const s of seed.students) {
        if (s.parentId === id) expect(text).toContain(s.name);
        else expect(text).not.toContain(s.name);
        for (const secret of [s.address, s.father.phone, s.mother.phone, s.school]) expect(text).not.toContain(secret);
      }
      for (const s of seed.staff) expect(text).not.toContain(s.name);
      for (const word of ['kasOpening', 'checklist', 'sponsor', 'access_codes', 'by_role', 'mc_id']) expect(text).not.toContain(word);
      if (id !== 'sakura') expect(text).not.toContain('PESAN SAKURA');
    }
  });
  it('see the same page the demo shows', async () => {
    const fromServer = getParentChildView(fromSnapshot((await load('melati'))!), 'melati', NOW)!;
    const local = getParentChildView(seed, 'melati', NOW)!;
    const plain = (v: typeof local) => JSON.parse(JSON.stringify(v.children.map((c) => ({ ...c, stars: c.stars.length, badges: c.badges.map((b) => [b.badge.id, b.award?.date, b.progress]).sort() }))));
    expect(plain(fromServer)).toEqual(plain(local));
  });
  it('do not receive an unpublished class note', async () => {
    await pg.exec(`update public.sundays set progress_note = 'RAHASIA', progress_status = 'draft' where date = '2026-12-20'`);
    expect(JSON.stringify(await load('melati'))).not.toContain('RAHASIA');
    expect(JSON.stringify(await load('teacher'))).toContain('RAHASIA');
  });
  it('can write only about their own child', async () => {
    const send = 'select public.send_parent_message($1, $2, $3, $4)';
    await as('melati', send, ['m2', 's1', ' Halo ', NOW]);
    expect(fromSnapshot((await load('melati'))!).parentMessages.map((m) => m.text)).toContain('Halo');
    await expect(as('melati', send, ['m3', 's11', 'x', NOW])).rejects.toThrow('Not your child');
  });
});

describe('parents\' messages', () => {
  const edit = (user: User, id: string, text: string) => as(user, 'select public.edit_parent_message($1, $2)', [id, text]);
  const remove = (user: User, id: string) => as(user, 'select public.delete_parent_message($1)', [id]);
  const message = async (id: string) => fromSnapshot((await load('head'))!).parentMessages.find((m) => m.id === id);
  it('are changed and deleted only by the parent who wrote them', async () => {
    await as('melati', 'select public.send_parent_message($1, $2, $3, $4)', ['own', 's1', 'Lama', NOW]);
    expect(await message('own')).toMatchObject({ text: 'Lama', edited: false });
    for (const other of ['sakura', 'teacher', 'stranger'] as const) {
      await expect(edit(other, 'own', 'x')).rejects.toThrow('Not your message');
      await remove(other, 'own');
    }
    expect(await message('own')).toMatchObject({ text: 'Lama', edited: false });
    await edit('melati', 'own', ' Baru ');
    expect(await message('own')).toMatchObject({ text: 'Baru', edited: true });
    await remove('melati', 'own');
    expect(await message('own')).toBeUndefined();
  });
});

describe('announcements', () => {
  it('are written by the Ketua, and parents get only theirs', async () => {
    const titles = async (u: User) => fromSnapshot((await load(u))!).announcements.map((a) => a.title).sort();
    const all = seed.announcements.map((a) => a.title).sort();
    expect(await titles('head')).toEqual(all);
    expect(await titles('teacher')).toEqual(all);
    expect(await titles('melati')).toEqual(seed.announcements.filter((a) => a.audience === 'all').map((a) => a.title).sort());
    for (const u of ['teacher', 'melati'] as const) {
      await expect(as(u, `insert into public.announcements (id, date, title) values ('x', '2026-12-20', 'x')`)).rejects.toThrow(/row-level security/);
      await as(u, `delete from public.announcements where id = 'a1'`);
    }
    expect(await titles('head')).toEqual(all);
  });
});

describe('last seen', () => {
  const beat = async (u: User) => (await as<{ p: { kind: string; id: string; seconds: number }[] }>(u, 'select public.heartbeat() as p'))[0].p;
  it('shows teachers to teachers, families only to the Ketua, and nothing to parents', async () => {
    expect(await beat('melati')).toEqual([]);
    expect(await beat('stranger')).toEqual([]);
    expect(await beat('teacher')).toEqual([{ kind: 'staff', id: 'bayu', seconds: 0 }]);
    await pg.exec(`update private.presence set last_seen = now() - interval '5 minutes' where parent_id = 'melati'`);
    const all = await beat('head');
    expect(all).toHaveLength(3);
    expect(all).toContainEqual({ kind: 'parent', id: 'melati', seconds: 300 });
    await expect(as('teacher', 'select * from private.presence')).rejects.toThrow(/permission denied/);
    await expect(as('anon', 'select public.heartbeat()')).rejects.toThrow(/permission denied/);
  });
  it('does not make other devices reload', async () => {
    const rev = async () => (await as('head', 'select public.data_revision() as r'))[0].r;
    const before = await rev();
    await beat('melati');
    expect(await rev()).toBe(before);
  });
});

describe('teachers', () => {
  it('do not see kas, evaluations, prospects or codes', async () => {
    for (const t of ['kas', 'evaluations', 'prospects', 'access_codes']) expect(await count('teacher', t), t).toBe(0);
    const db = fromSnapshot((await load('teacher'))!);
    expect(db.kasOpening).toBe(0);
    expect(db.students).toHaveLength(seed.students.length);
    expect(db.staff.some((s) => s.code) || db.parents.some((p) => p.code)).toBe(false);
  });
  it('can mark attendance, score, give stars and move tasks', async () => {
    const db = fromSnapshot((await load('teacher'))!);
    const next: Database = {
      ...db,
      attendance: { ...db.attendance, '2026-12-27|s1': 'hadir' },
      scores: { ...db.scores, '2026-12-27|s1': { kuis: 4 } },
      stars: [...db.stars, { id: 'new', studentId: 's1', date: NOW, reason: 'Berani', byRole: 'mc' }],
      students: db.students.map((s) => (s.id === 's1' ? { ...s, tickets: 20, encouragement: 'Bagus' } : s)),
      tasks: db.tasks.map((t) => (t.id === 'head-1' ? { ...t, status: 'done' } : t)),
    };
    await apply('teacher', diff(db, next));
    const after = fromSnapshot((await load('head'))!);
    expect(after.attendance['2026-12-27|s1']).toBe('hadir');
    expect(after.scores['2026-12-27|s1']).toEqual({ kuis: 4 });
    expect(after.students.find((s) => s.id === 's1')).toMatchObject({ tickets: 20, encouragement: 'Bagus' });
    expect(after.tasks.find((t) => t.id === 'head-1')!.status).toBe('done');
    const { ['2026-12-27|s1']: _, ...attendance } = after.attendance;
    await apply('teacher', diff(after, { ...after, attendance }));
    expect((await load('head'))!.db.attendance).not.toHaveProperty('2026-12-27|s1');
  });
  it('cannot change what belongs to the Ketua', async () => {
    const refused = /Only the Ketua|row-level security|permission denied/;
    for (const sql of [
      `update public.students set address = 'x' where id = 's1'`,
      `update public.students set parent_id = 'sakura' where id = 's1'`,
      `update public.tasks set title = 'x'`,
      `update public.sundays set topic = 'x' where date = '2026-12-27'`,
      `update public.sundays set progress_note = 'x', progress_status = 'published' where date = '2026-12-27'`,
      `insert into public.staff values ('x', 'x', true)`,
      `insert into public.kas values ('x', '2026-12-20', 'in', 1, '')`,
      `insert into public.access_codes values ('AAAAAAAAAA', 'bayu', null)`,
      `select public.reset_code('staff', 'bayu')`,
      `select private.create_first_head('x')`,
      `insert into private.members values ('${uuid('stranger')}', 'bayu', null)`,
    ]) await expect(as('teacher', sql), sql).rejects.toThrow(refused);
    // Row-level security hides these rows, so nothing happens instead of an error.
    await as('teacher', `update public.staff set is_head = true where id = 'bayu'`);
    await as('teacher', `delete from public.students`);
    expect((await load('teacher'))!.me.kind).toBe('teacher');
    expect(await count('head', 'students')).toBe(seed.students.length);
  });
});

describe('moving class', () => {
  it('is for the Ketua, and keeps the record', async () => {
    const db = fromSnapshot((await load('head'))!);
    const move = (klass: 'kecil' | 'besar') => ({ ...db, students: db.students.map((s) => (s.id === 's1' ? { ...s, klass } : s)) });
    await expect(apply('teacher', diff(db, move('besar')))).rejects.toThrow('Only the Ketua');
    await apply('head', diff(db, move('besar')));
    const after = fromSnapshot((await load('head'))!);
    expect(after.students.find((s) => s.id === 's1')).toEqual({ ...db.students.find((s) => s.id === 's1'), klass: 'besar' });
    expect([after.attendance, after.scores, after.stars, after.awards]).toEqual([db.attendance, db.scores, db.stars, db.awards]);
    await apply('head', diff(after, db));
  });
});

describe('access', () => {
  it('gives nothing to strangers or without signing in', async () => {
    expect(await load('stranger')).toBeNull();
    for (const t of TABLES) {
      expect(await count('stranger', t), t).toBe(0);
      await expect(as('anon', `select * from public.${t}`), t).rejects.toThrow(/permission denied/);
    }
    for (const f of ['load_snapshot()', 'data_revision()', `redeem_code('x')`, 'leave()']) await expect(as('anon', `select public.${f}`), f).rejects.toThrow(/permission denied/);
    for (const bad of ['', '-', 'MELATI', 'AAAAAAAAAA']) expect((await as<{ ok: boolean }>('stranger', 'select public.redeem_code($1) as ok', [bad]))[0].ok).toBe(false);
  });
  it('signs a family out everywhere when the Ketua makes a new code', async () => {
    const codeOf = async () => (await as<{ code: string }>('head', `select code from public.access_codes where parent_id = 'sakura'`))[0].code;
    const old = await codeOf();
    await as('head', `select public.reset_code('parent', 'sakura')`);
    expect(await load('sakura')).toBeNull();
    const redeem = async (c: string) => (await as<{ ok: boolean }>('sakura', 'select public.redeem_code($1) as ok', [c]))[0].ok;
    expect(await redeem(old)).toBe(false);
    expect(await redeem(await codeOf())).toBe(true);
  });
  it('moves the revision with every change', async () => {
    const rev = async () => Number((await as<{ r: string }>('melati', 'select public.data_revision() as r'))[0].r);
    const before = await rev();
    await as('teacher', `update public.students set tickets = tickets + 1 where id = 's2'`);
    expect(await rev()).toBeGreaterThan(before);
  });
  it('always keeps a Ketua, and a removed teacher loses access at once', async () => {
    await expect(as('head', 'update public.staff set is_head = false')).rejects.toThrow('at least one Ketua');
    await as('head', `delete from public.staff where id = 'bayu'`);
    expect(await load('teacher')).toBeNull();
    expect(await count('teacher', 'students')).toBe(0);
  });
  it('unlinks an empty session cleanly', () => expect(fromSnapshot({ db: {} })).toEqual(emptyDb()));
});
