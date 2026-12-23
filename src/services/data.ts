import { useSyncExternalStore } from 'react';
import type {
  Attendance,
  Badge,
  Database,
  DayKey,
  Evaluation,
  KasEntry,
  ParentAccount,
  Prospect,
  Role,
  ScoreKey,
  Session,
  StaffAttendance,
  StaffRole,
  Student,
  Sunday,
  Task,
  TaskStatus,
} from '../types';
import { today } from '../lib/dates';
import { normalizePhone } from '../lib/phone';
import { can, type Action } from './permissions';
import { activeSunday, recordKey } from './scope';
import { createSeed, DB_VERSION, standardTasks } from './seed';

/**
 * The only place that writes data. Each write names the permission it needs, so moving to
 * Supabase means replacing the bodies below and turning those checks into row-level policies.
 * In this version everything lives in one browser: the checks shape the app, they are not security.
 */

const DB_KEY = 'djb.db';
const SESSION_KEY = 'djb.session';

const read = <T,>(key: string): T | undefined => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : undefined;
  } catch {
    return undefined;
  }
};

const write = (key: string, value: unknown) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Private mode or full storage: the app keeps working for this visit.
  }
};

const loadDb = (): Database => {
  const saved = read<Database>(DB_KEY);
  // Version 2 added the teachers' own attendance. Everything already entered is kept.
  if (saved?.version === 1) return { ...saved, version: DB_VERSION, staffAttendance: createSeed().staffAttendance };
  return saved?.version === DB_VERSION ? saved : createSeed();
};

interface State {
  db: Database;
  session: Session;
}

let state: State = {
  db: loadDb(),
  session: read<Session>(SESSION_KEY) ?? { role: 'head', lang: 'id' },
};

const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

let saveTimer: ReturnType<typeof setTimeout> | undefined;
const flush = () => {
  if (saveTimer === undefined) return;
  clearTimeout(saveTimer);
  saveTimer = undefined;
  write(DB_KEY, state.db);
};

const patch = (changes: Partial<Database>) => {
  state = { ...state, db: { ...state.db, ...changes } };
  emit();
  // Saving after paint keeps taps instant.
  clearTimeout(saveTimer);
  saveTimer = setTimeout(flush, 120);
};

const setSession = (changes: Partial<Session>) => {
  state = { ...state, session: { ...state.session, ...changes } };
  write(SESSION_KEY, state.session);
  emit();
};

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', () => document.hidden && flush());
  // Keep two open tabs in step.
  window.addEventListener('storage', (e) => {
    if (e.key !== DB_KEY) return;
    state = { ...state, db: loadDb() };
    emit();
  });
}

export const useStore = (): State =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
  );

export const getLang = () => state.session.lang;

export class PermissionError extends Error {}

const allow = (action: Action): Role => {
  const { role } = state.session;
  if (!can(role, action)) throw new PermissionError(`${role} may not ${action}`);
  return role;
};

const uid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

const upsert = <T extends { id: string }>(list: T[], item: T): T[] =>
  list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item];

export type Draft<T extends { id: string }> = Omit<T, 'id'> & { id?: string };
const withId = <T extends { id: string }>(draft: Draft<T>): T => ({ ...draft, id: draft.id ?? uid() }) as T;

/** Gives a new family its own code. Siblings share one account because they share a phone number. */
const withParentAccount = (parents: ParentAccount[], { mother, father }: Student): ParentAccount[] => {
  const phones = [mother.phone, father.phone].map(normalizePhone).filter(Boolean);
  if (!phones.length || parents.some((p) => phones.includes(normalizePhone(p.phone)))) return parents;
  const guardian = mother.phone ? mother : father;
  return [...parents, { id: uid(), name: guardian.name, phone: guardian.phone, code: uid().slice(-6).toUpperCase() }];
};

export const data = {
  getState: () => state,

  /* Session */
  setRole: (role: Role) => setSession({ role, parentId: undefined }),
  setLang: (lang: Session['lang']) => setSession({ lang }),
  signInParent: (parentId: string) => setSession({ role: 'parent', parentId }),
  signOutParent: () => setSession({ parentId: undefined }),
  resetDemo: () => patch(createSeed()),

  /* Agenda */
  updateSunday(date: DayKey, changes: Partial<Pick<Sunday, 'kind' | 'event' | 'topic' | 'mcId' | 'fuMcId'>>) {
    allow('agenda.edit');
    const { sundays, tasks } = state.db;
    patch({
      sundays: sundays.map((s) => (s.date === date ? { ...s, ...changes } : s)),
      // A new MC takes over the unfinished tasks of the previous one.
      tasks: tasks.map((t) => {
        if (t.sunday !== date || t.status === 'done') return t;
        if (t.role === 'mc' && 'mcId' in changes) return { ...t, assigneeId: changes.mcId };
        if (t.role === 'fumc' && 'fuMcId' in changes) return { ...t, assigneeId: changes.fuMcId };
        return t;
      }),
    });
  },
  saveProgressNote(date: DayKey, note: string, publish: boolean) {
    allow(publish ? 'note.publish' : 'note.write');
    const progressNote = note.trim();
    const progressStatus = !progressNote ? 'empty' : publish ? 'published' : 'draft';
    patch({ sundays: state.db.sundays.map((s) => (s.date === date ? { ...s, progressNote, progressStatus } : s)) });
  },

  /* Tasks */
  moveTask(id: string, status: TaskStatus) {
    allow('task.move');
    patch({ tasks: state.db.tasks.map((t) => (t.id === id ? { ...t, status } : t)) });
  },
  toggleCheck(id: string, index: number) {
    allow('task.move');
    patch({
      tasks: state.db.tasks.map((t) =>
        t.id === id ? { ...t, checklist: t.checklist.map((c, i) => (i === index ? { ...c, done: !c.done } : c)) } : t,
      ),
    });
  },
  setTaskNotes(id: string, notes: string) {
    allow('task.move');
    patch({ tasks: state.db.tasks.map((t) => (t.id === id ? { ...t, notes } : t)) });
  },
  saveTask(draft: Draft<Task>) {
    allow('task.manage');
    patch({ tasks: upsert(state.db.tasks, withId<Task>(draft)) });
  },
  deleteTask(id: string) {
    allow('task.manage');
    patch({ tasks: state.db.tasks.filter((t) => t.id !== id) });
  },
  addStandardTasks(date: DayKey) {
    allow('task.manage');
    const sunday = state.db.sundays.find((s) => s.date === date);
    if (!sunday) return;
    const have = new Set(state.db.tasks.filter((t) => t.sunday === date).map((t) => t.title));
    const missing = standardTasks(sunday).filter((t) => !have.has(t.title));
    patch({ tasks: [...state.db.tasks, ...missing.map((t) => ({ ...t, id: uid() }))] });
  },

  /* Attendance and scores */
  setAttendance(date: DayKey, studentIds: string[], status: Attendance | undefined) {
    allow('attendance.edit');
    const attendance = { ...state.db.attendance };
    for (const id of studentIds) {
      if (status) attendance[recordKey(date, id)] = status;
      else delete attendance[recordKey(date, id)];
    }
    patch({ attendance });
  },
  setStaffAttendance(date: DayKey, staffIds: string[], status: StaffAttendance | undefined) {
    allow('staff.attendance');
    const staffAttendance = { ...state.db.staffAttendance };
    for (const id of staffIds) {
      if (status) staffAttendance[recordKey(date, id)] = status;
      else delete staffAttendance[recordKey(date, id)];
    }
    patch({ staffAttendance });
  },
  setScore(date: DayKey, studentId: string, key: ScoreKey, value: number) {
    allow('student.score');
    const k = recordKey(date, studentId);
    patch({ scores: { ...state.db.scores, [k]: { ...state.db.scores[k], [key]: Math.max(0, Math.min(5, value)) } } });
  },
  addTickets(studentId: string, delta: number) {
    allow('student.score');
    patch({ students: state.db.students.map((s) => (s.id === studentId ? { ...s, tickets: Math.max(0, s.tickets + delta) } : s)) });
  },
  setEncouragement(studentId: string, encouragement: string) {
    allow('note.write');
    patch({ students: state.db.students.map((s) => (s.id === studentId ? { ...s, encouragement } : s)) });
  },

  /* Stars and badges */
  awardStar(studentId: string, reason: string): string {
    const byRole = allow('star.award') as StaffRole;
    const id = uid();
    patch({ stars: [...state.db.stars, { id, studentId, reason, byRole, date: today() }] });
    return id;
  },
  removeStar(id: string) {
    allow('star.award');
    patch({ stars: state.db.stars.filter((s) => s.id !== id) });
  },
  awardBadge(studentId: string, badgeId: string, note = '') {
    const byRole = allow('badge.award') as StaffRole;
    if (state.db.awards.some((a) => a.studentId === studentId && a.badgeId === badgeId)) return;
    patch({ awards: [...state.db.awards, { studentId, badgeId, note, byRole, date: today() }] });
  },
  removeBadgeAward(studentId: string, badgeId: string) {
    allow('badge.award');
    patch({ awards: state.db.awards.filter((a) => !(a.studentId === studentId && a.badgeId === badgeId)) });
  },
  saveBadge(draft: Draft<Badge>) {
    allow('badge.catalog');
    patch({ badges: upsert(state.db.badges, withId<Badge>(draft)) });
  },
  setStarReasons(starReasons: string[]) {
    allow('badge.catalog');
    patch({ starReasons });
  },

  /* Students */
  saveStudent(draft: Draft<Student>) {
    allow('student.edit');
    const student = withId<Student>(draft);
    patch({ students: upsert(state.db.students, student), parents: withParentAccount(state.db.parents, student) });
  },
  deleteStudent(id: string) {
    allow('student.edit');
    const { db } = state;
    const keep = <T,>(rows: Record<string, T>) => Object.fromEntries(Object.entries(rows).filter(([k]) => !k.endsWith(`|${id}`)));
    patch({
      students: db.students.filter((s) => s.id !== id),
      attendance: keep(db.attendance),
      scores: keep(db.scores),
      stars: db.stars.filter((s) => s.studentId !== id),
      awards: db.awards.filter((a) => a.studentId !== id),
      parentMessages: db.parentMessages.filter((m) => m.studentId !== id),
    });
  },

  /* Head only */
  saveEvaluation(draft: Draft<Evaluation>) {
    allow('evaluation.manage');
    patch({ evaluations: upsert(state.db.evaluations, withId<Evaluation>(draft)) });
  },
  deleteEvaluation(id: string) {
    allow('evaluation.manage');
    patch({ evaluations: state.db.evaluations.filter((e) => e.id !== id) });
  },
  saveProspect(draft: Draft<Prospect>) {
    allow('prospect.manage');
    patch({ prospects: upsert(state.db.prospects, withId<Prospect>(draft)) });
  },
  deleteProspect(id: string) {
    allow('prospect.manage');
    patch({ prospects: state.db.prospects.filter((p) => p.id !== id) });
  },
  addKas(draft: Draft<KasEntry>) {
    allow('kas.manage');
    patch({ kas: upsert(state.db.kas, withId<KasEntry>(draft)) });
  },
  deleteKas(id: string) {
    allow('kas.manage');
    patch({ kas: state.db.kas.filter((k) => k.id !== id) });
  },

  /* Parents */
  sendParentMessage(studentId: string, text: string) {
    allow('message.send');
    const { parentId } = state.session;
    if (!parentId || !text.trim()) return;
    patch({ parentMessages: [...state.db.parentMessages, { id: uid(), parentId, studentId, text: text.trim(), date: today() }] });
  },

  activeSunday: () => activeSunday(state.db),
};
