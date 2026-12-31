import { SCORE_KEYS } from '../types';
import type { Attendance, Database, ScoreKey, Scores, StaffAttendance } from '../types';
import { DB_VERSION } from './seed';

/**
 * Translates between the app's `Database` and the server's tables. Pure functions only:
 * `fromSnapshot` reads what the server sent, `diff` lists the row changes between two states.
 */

type Row = Record<string, unknown>;

/** Lists stored as one table each, in an order where every row comes after the rows it points to. */
const TABLES = [
  { name: 'staff', field: 'staff', key: ['id'] },
  { name: 'parents', field: 'parents', key: ['id'] },
  { name: 'sundays', field: 'sundays', key: ['date'] },
  { name: 'students', field: 'students', key: ['id'] },
  { name: 'badges', field: 'badges', key: ['id'] },
  { name: 'tasks', field: 'tasks', key: ['id'] },
  { name: 'stars', field: 'stars', key: ['id'] },
  { name: 'awards', field: 'awards', key: ['studentId', 'badgeId'] },
  { name: 'evaluations', field: 'evaluations', key: ['id'] },
  { name: 'prospects', field: 'prospects', key: ['id'] },
  { name: 'kas', field: 'kas', key: ['id'] },
  { name: 'announcements', field: 'announcements', key: ['id'] },
] as const satisfies { name: string; field: keyof Database; key: string[] }[];

const SETTINGS = ['starReasons', 'teacherPhone', 'kasOpening'] as const;

const snake = (k: string) => k.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);
const camel = (k: string) => k.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase());

const toRow = (item: object): Row =>
  Object.fromEntries(Object.entries(item).filter(([k]) => k !== 'code').map(([k, v]) => [snake(k), v ?? null]));

const fromRow = (row: Row): Row =>
  Object.fromEntries(Object.entries(row).filter(([, v]) => v !== null).map(([k, v]) => [camel(k), v]));

export interface Snapshot {
  me: { kind: 'head' | 'teacher' | 'parent'; id: string };
  revision: number;
  db: Record<string, unknown>;
}

export const emptyDb = (): Database => ({
  version: DB_VERSION, staff: [], sundays: [], students: [], attendance: {}, staffAttendance: {}, scores: {}, stars: [], starReasons: [],
  badges: [], awards: [], tasks: [], evaluations: [], prospects: [], kasOpening: 0, kas: [], parents: [], parentMessages: [], announcements: [], teacherPhone: '',
});

/** Whatever the server left out, because this person may not see it, stays empty. */
export const fromSnapshot = ({ db: raw }: Pick<Snapshot, 'db'>): Database => {
  const list = <T,>(name: string) => ((raw[name] as Row[] | null) ?? []).map(fromRow) as T[];
  const codes = list<{ code: string; staffId?: string; parentId?: string }>('access_codes');
  const codeOf = new Map(codes.map((c) => [c.staffId ? `s|${c.staffId}` : `p|${c.parentId}`, c.code]));
  const settings = (raw.settings as Partial<Pick<Database, (typeof SETTINGS)[number]>> | null) ?? {};
  return {
    ...emptyDb(),
    ...settings,
    staff: list<Database['staff'][number]>('staff').map((s) => ({ ...s, code: codeOf.get(`s|${s.id}`) })),
    parents: list<Database['parents'][number]>('parents').map((p) => ({ ...p, phone: p.phone ?? '', code: codeOf.get(`p|${p.id}`) ?? '' })),
    sundays: list('sundays'),
    students: list('students'),
    badges: list('badges'),
    tasks: list('tasks'),
    stars: list('stars'),
    awards: list('awards'),
    evaluations: list('evaluations'),
    prospects: list('prospects'),
    kas: list('kas'),
    parentMessages: list('parent_messages'),
    announcements: list('announcements'),
    attendance: (raw.attendance as Record<string, Attendance> | null) ?? {},
    staffAttendance: (raw.staff_attendance as Record<string, StaffAttendance> | null) ?? {},
    scores: (raw.scores as Record<string, Scores> | null) ?? {},
  };
};

export type Change =
  | { kind: 'upsert'; table: string; rows: Row[]; onConflict: string }
  | { kind: 'update'; table: string; match: Row; values: Row }
  | { kind: 'delete'; table: string; match: Row };

const same = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b);

const splitKey = (key: string): [string, string] => {
  const i = key.indexOf('|');
  return [key.slice(0, i), key.slice(i + 1)];
};

/** The row changes that turn `prev` into `next`. Changed rows send only their changed columns. */
export const diff = (prev: Database, next: Database): Change[] => {
  const writes: Change[] = [];
  const deletes: Change[] = [];

  for (const { name, field, key } of TABLES) {
    if (prev[field] === next[field]) continue;
    const keyOf = (item: object) => JSON.stringify(key.map((k) => (item as Row)[k]));
    const matchOf = (item: object) => Object.fromEntries(key.map((k) => [snake(k), (item as Row)[k]]));
    const before = new Map<string, object>(prev[field].map((x) => [keyOf(x), x]));
    const after = new Set(next[field].map(keyOf));
    const added: Row[] = [];
    for (const item of next[field]) {
      const old = before.get(keyOf(item));
      if (old === item) continue;
      const row = toRow(item);
      if (!old) {
        added.push(row);
        continue;
      }
      const was = toRow(old);
      const values = Object.fromEntries([...new Set([...Object.keys(was), ...Object.keys(row)])].filter((k) => !same(was[k] ?? null, row[k] ?? null)).map((k) => [k, row[k] ?? null]));
      if (Object.keys(values).length) writes.push({ kind: 'update', table: name, match: matchOf(item), values });
    }
    // Rows of one insert must share their columns, or the missing ones would overwrite defaults with null.
    const byShape = new Map<string, Row[]>();
    for (const row of added) {
      const filled = Object.fromEntries(Object.entries(row).filter(([, v]) => v !== null));
      const shape = Object.keys(filled).sort().join();
      byShape.set(shape, [...(byShape.get(shape) ?? []), filled]);
    }
    for (const rows of byShape.values()) writes.push({ kind: 'upsert', table: name, onConflict: key.map(snake).join(), rows });
    for (const item of prev[field]) if (!after.has(keyOf(item))) deletes.unshift({ kind: 'delete', table: name, match: matchOf(item) });
  }

  const marks = (table: string, field: 'attendance' | 'staffAttendance', person: string) => {
    const was: Record<string, string> = prev[field];
    const now: Record<string, string> = next[field];
    if (was === now) return;
    const rows = Object.keys(now).filter((k) => was[k] !== now[k]).map((k) => ({ date: splitKey(k)[0], [person]: splitKey(k)[1], status: now[k] }));
    if (rows.length) writes.push({ kind: 'upsert', table, rows, onConflict: `date,${person}` });
    for (const k of Object.keys(was)) if (!(k in now)) deletes.unshift({ kind: 'delete', table, match: { date: splitKey(k)[0], [person]: splitKey(k)[1] } });
  };
  marks('attendance', 'attendance', 'student_id');
  marks('staff_attendance', 'staffAttendance', 'staff_id');

  if (prev.scores !== next.scores) {
    const rows: Row[] = [];
    for (const k of Object.keys(next.scores)) {
      if (prev.scores[k] === next.scores[k]) continue;
      for (const key of SCORE_KEYS as readonly ScoreKey[]) {
        const value = next.scores[k][key];
        if (value !== undefined && value !== prev.scores[k]?.[key]) rows.push({ date: splitKey(k)[0], student_id: splitKey(k)[1], key, value });
      }
    }
    if (rows.length) writes.push({ kind: 'upsert', table: 'scores', rows, onConflict: 'date,student_id,key' });
    for (const k of Object.keys(prev.scores)) if (!(k in next.scores)) deletes.unshift({ kind: 'delete', table: 'scores', match: { date: splitKey(k)[0], student_id: splitKey(k)[1] } });
  }

  const settings = SETTINGS.filter((k) => !same(prev[k], next[k])).map((key) => ({ key, value: next[key] }));
  if (settings.length) writes.push({ kind: 'upsert', table: 'settings', rows: settings, onConflict: 'key' });

  return [...writes, ...deletes];
};
