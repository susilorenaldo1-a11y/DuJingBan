import type {
  Announcement,
  Attendance,
  Badge,
  BadgeAward,
  ClassId,
  Database,
  DayKey,
  ParentAccount,
  Role,
  ScoreKey,
  Scores,
  StarEvent,
  Student,
  Sunday,
  SundayStatus,
  Task,
} from '../types';
import { SCORE_KEYS } from '../types';
import { today } from '../lib/dates';
import { normalizePhone } from '../lib/phone';

/** Read-side selectors. Each one maps to a row-level policy or view when the data moves to a server. */

export const recordKey = (date: DayKey, studentId: string) => `${date}|${studentId}`;

export const sundayStatus = (s: Sunday, on: DayKey = today()): SundayStatus => {
  if (s.kind === 'holiday') return 'holiday';
  if (s.date < on) return 'completed';
  return s.kind === 'special' ? 'special' : 'upcoming';
};

/** The Sunday the team is preparing for: the next one that is not a holiday, or the year's last. */
export const activeSunday = (db: Database, on: DayKey = today()): Sunday =>
  db.sundays.find((s) => s.date >= on && s.kind !== 'holiday') ?? db.sundays[db.sundays.length - 1];

/** Demo sessions act as whoever is rostered for the active Sunday. */
export const sessionStaffId = (db: Database, role: Role): string | undefined => {
  if (role === 'head') return db.staff[0]?.id;
  const s = activeSunday(db);
  return role === 'mc' ? s.mcId : role === 'fumc' ? s.fuMcId : undefined;
};

export const attendanceHistory = (db: Database, studentId: string): { date: DayKey; status: Attendance }[] =>
  db.sundays
    .map((s) => ({ date: s.date, status: db.attendance[recordKey(s.date, studentId)] }))
    .filter((r): r is { date: DayKey; status: Attendance } => Boolean(r.status))
    .reverse();

export const attendanceRate = (history: { status: Attendance }[]): number | undefined => {
  const counted = history.filter((h) => h.status !== 'libur');
  return counted.length ? counted.filter((h) => h.status === 'hadir').length / counted.length : undefined;
};

/** Consecutive Hadir, newest first. Libur neither counts nor breaks the streak. */
export const attendanceStreak = (history: { status: Attendance }[]): number => {
  let n = 0;
  for (const h of history) {
    if (h.status === 'absen') break;
    if (h.status === 'hadir') n += 1;
  }
  return n;
};

export interface RecapRow {
  student: Student;
  hadir: number;
  absen: number;
  libur: number;
  rate?: number;
  /** Newest first, at most six. */
  recent: { date: DayKey; status: Attendance }[];
}

export interface RecapBucket {
  /** A month number (0–11) when looking at the year, otherwise a Sunday. */
  key: number | DayKey;
  hadir: number;
  absen: number;
  /** Undefined when nothing was marked or everyone had Libur. */
  rate?: number;
}

const monthOf = (date: DayKey) => Number(date.slice(5, 7)) - 1;

/** Student attendance for the teachers: per child, and per month (whole year) or per Sunday (one month). */
export const attendanceRecap = (db: Database, filter: { klass?: ClassId; month?: number } = {}) => {
  const students = db.students.filter((s) => !filter.klass || s.klass === filter.klass);
  const inPeriod = (date: DayKey) => filter.month === undefined || monthOf(date) === filter.month;

  const rows = students.map((student): RecapRow => {
    const history = attendanceHistory(db, student.id).filter((h) => inPeriod(h.date));
    const count = (status: Attendance) => history.filter((h) => h.status === status).length;
    return { student, hadir: count('hadir'), absen: count('absen'), libur: count('libur'), rate: attendanceRate(history), recent: history.slice(0, 6) };
  });

  const bucket = (key: RecapBucket['key'], dates: DayKey[]): RecapBucket => {
    const marks = dates.flatMap((date) => students.map((s) => ({ status: db.attendance[recordKey(date, s.id)] }))).filter((m) => m.status);
    const count = (status: Attendance) => marks.filter((m) => m.status === status).length;
    return { key, hadir: count('hadir'), absen: count('absen'), rate: attendanceRate(marks) };
  };
  const dates = db.sundays.map((s) => s.date).filter(inPeriod);
  const buckets =
    filter.month === undefined
      ? Array.from({ length: 12 }, (_, m) => bucket(m, dates.filter((d) => monthOf(d) === m)))
      : dates.map((d) => bucket(d, [d]));

  const sum = (k: 'hadir' | 'absen' | 'libur') => rows.reduce((n, r) => n + r[k], 0);
  const hadir = sum('hadir');
  const absen = sum('absen');
  return { rows, buckets, hadir, absen, libur: sum('libur'), rate: hadir + absen ? hadir / (hadir + absen) : undefined };
};

/** Consecutive Absen, newest first. Libur neither counts nor breaks the run. */
export const absentRun = (history: { status: Attendance }[]): number => {
  let n = 0;
  for (const h of history) {
    if (h.status === 'hadir') break;
    if (h.status === 'absen') n += 1;
  }
  return n;
};

/** Children who missed the last two classes or more, longest absence first. */
export const needsFollowUp = (db: Database, klass?: ClassId) =>
  db.students
    .filter((s) => !klass || s.klass === klass)
    .map((student) => ({ student, missed: absentRun(attendanceHistory(db, student.id)) }))
    .filter((r) => r.missed >= 2)
    .sort((a, b) => b.missed - a.missed);

export type TicketLevel = 'none' | 'low' | 'some' | 'good' | 'top';

/** Like the colour scale in the teachers' sheet: compared with the child who has the most. */
export const ticketLevel = (tickets: number, most: number): TicketLevel => {
  if (tickets <= 0) return 'none';
  const ratio = tickets / Math.max(most, 1);
  return ratio < 0.2 ? 'low' : ratio < 0.35 ? 'some' : ratio < 0.6 ? 'good' : 'top';
};

export const staffTotals = (db: Database, staffId: string) => {
  const totals = { hadir: 0, izin: 0, absen: 0 };
  for (const s of db.sundays) {
    const status = db.staffAttendance[recordKey(s.date, staffId)];
    if (status) totals[status] += 1;
  }
  return totals;
};

export const scoreTotals = (db: Database, studentId: string): Record<ScoreKey, number> => {
  const totals = Object.fromEntries(SCORE_KEYS.map((k) => [k, 0])) as Record<ScoreKey, number>;
  for (const s of db.sundays) {
    const row = db.scores[recordKey(s.date, studentId)];
    if (row) for (const k of SCORE_KEYS) totals[k] += row[k] ?? 0;
  }
  return totals;
};

export const starsOf = (db: Database, studentId: string): StarEvent[] =>
  db.stars.filter((s) => s.studentId === studentId).sort((a, b) => b.date.localeCompare(a.date));

export interface BadgeProgress {
  value: number;
  target: number;
}

export const badgeProgress = (db: Database, studentId: string, badge: Badge): BadgeProgress | undefined => {
  const { rule } = badge;
  if (rule.kind === 'manual') return undefined;
  const value =
    rule.kind === 'streak'
      ? attendanceStreak(attendanceHistory(db, studentId))
      : rule.kind === 'stars'
        ? starsOf(db, studentId).length
        : scoreTotals(db, studentId)[rule.key];
  return { value, target: rule.target };
};

export interface BadgeSuggestion {
  student: Student;
  badge: Badge;
  progress: BadgeProgress;
}

export const badgeSuggestions = (db: Database): BadgeSuggestion[] => {
  const owned = new Set(db.awards.map((a) => `${a.studentId}|${a.badgeId}`));
  const perStudent = db.students.map((student) =>
    db.badges.flatMap((badge) => {
      if (!badge.active || owned.has(`${student.id}|${badge.id}`)) return [];
      const progress = badgeProgress(db, student.id, badge);
      return progress && progress.value >= progress.target ? [{ student, badge, progress }] : [];
    }),
  );
  // One per child before anyone's second, so a short list stays fair.
  const longest = Math.max(0, ...perStudent.map((l) => l.length));
  return Array.from({ length: longest }, (_, i) => perStudent.flatMap((l) => l.slice(i, i + 1))).flat();
};

export const tasksFor = (db: Database, date: DayKey): Task[] => db.tasks.filter((t) => t.sunday === date);

export const kasSummary = (db: Database) => {
  const sum = (type: 'in' | 'out') => db.kas.filter((k) => k.type === type).reduce((n, k) => n + k.amount, 0);
  const income = sum('in');
  const expense = sum('out');
  return { opening: db.kasOpening, income, expense, balance: db.kasOpening + income - expense };
};

/** Pinned first, then newest. Parents only get what is meant for them. */
export const announcementsFor = (db: Database, role: Role): Announcement[] =>
  db.announcements
    .filter((a) => role !== 'parent' || a.audience === 'all')
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.date.localeCompare(a.date) || b.id.localeCompare(a.id));

/* ---------- Parent scope ---------- */

/** Everything a parent may see about one child. There are no contact details here by design. */
export interface ParentChild {
  id: string;
  name: string;
  hanzi?: string;
  nickname?: string;
  klass: ClassId;
  tickets: number;
  encouragement: string;
  rate?: number;
  streak: number;
  stars: Pick<StarEvent, 'id' | 'date' | 'reason'>[];
  scores: Record<ScoreKey, number>;
  badges: { badge: Badge; award?: Pick<BadgeAward, 'date' | 'note'>; progress?: BadgeProgress }[];
  timeline: { date: DayKey; status: Attendance; scores: Scores; classNote?: string }[];
  messages: { id: string; date: DayKey; text: string; edited?: boolean }[];
}

export interface ParentView {
  parent: { id: string; name: string };
  children: ParentChild[];
  events: { date: DayKey; title: string; holiday: boolean }[];
  teacherPhone: string;
}

export const childrenOf = (db: Database, parentId: string): Student[] => db.students.filter((s) => s.parentId === parentId);

/** The family account that already uses one of this child's phone numbers, so siblings share one. */
export const familyByPhone = (parents: ParentAccount[], { mother, father }: Pick<Student, 'mother' | 'father'>): ParentAccount | undefined => {
  const phones = [mother.phone, father.phone].map(normalizePhone).filter(Boolean);
  return parents.find((p) => phones.includes(normalizePhone(p.phone)));
};

/** Demo sign-in: by family code or by the phone number held for the child. */
export const findParent = (db: Database, query: string): ParentAccount | undefined => {
  const code = query.trim().toUpperCase();
  if (!code) return undefined;
  const phone = normalizePhone(query);
  return db.parents.find((p) => p.code === code || (phone.length >= 9 && normalizePhone(p.phone) === phone));
};

export const getParentChildView = (db: Database, parentId: string, on: DayKey = today()): ParentView | undefined => {
  const parent = db.parents.find((p) => p.id === parentId);
  if (!parent) return undefined;
  const sundays = new Map(db.sundays.map((s) => [s.date, s]));

  const children = childrenOf(db, parentId).map((s): ParentChild => {
    const history = attendanceHistory(db, s.id);
    return {
      id: s.id,
      name: s.name,
      hanzi: s.hanzi,
      nickname: s.nickname,
      klass: s.klass,
      tickets: s.tickets,
      encouragement: s.encouragement,
      rate: attendanceRate(history),
      streak: attendanceStreak(history),
      stars: starsOf(db, s.id).map(({ id, date, reason }) => ({ id, date, reason })),
      scores: scoreTotals(db, s.id),
      badges: db.badges.flatMap((badge) => {
        const award = db.awards.find((a) => a.studentId === s.id && a.badgeId === badge.id);
        if (!award && !badge.active) return [];
        return [{ badge, award: award && { date: award.date, note: award.note }, progress: badgeProgress(db, s.id, badge) }];
      }),
      timeline: history.map((h) => {
        const sunday = sundays.get(h.date);
        return {
          ...h,
          scores: db.scores[recordKey(h.date, s.id)] ?? {},
          classNote: sunday?.progressStatus === 'published' ? sunday.progressNote : undefined,
        };
      }),
      messages: db.parentMessages
        .filter((m) => m.parentId === parentId && m.studentId === s.id)
        .map(({ id, date, text, edited }) => ({ id, date, text, edited })),
    };
  });

  return {
    parent: { id: parent.id, name: parent.name },
    children,
    events: db.sundays
      .filter((s) => s.date >= on && s.kind !== 'regular')
      .map((s) => ({ date: s.date, title: s.event ?? s.topic, holiday: s.kind === 'holiday' })),
    teacherPhone: db.teacherPhone,
  };
};
