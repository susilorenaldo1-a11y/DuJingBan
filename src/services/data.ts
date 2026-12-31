import { useSyncExternalStore } from 'react';
import { toast } from 'sonner';
import type {
  Announcement,
  Attendance,
  Badge,
  ClassId,
  Database,
  DayKey,
  Evaluation,
  KasEntry,
  ParentAccount,
  Prospect,
  Role,
  ScoreKey,
  Session,
  Staff,
  StaffAttendance,
  StaffRole,
  Student,
  Sunday,
  Task,
  TaskStatus,
} from '../types';
import { today } from '../lib/dates';
import { t } from '../lib/i18n';
import { can, type Action } from './permissions';
import { isShared, RejectedError, remote } from './remote';
import { activeSunday, familyByPhone, recordKey } from './scope';
import { createSeed, DB_VERSION, standardTasks } from './seed';
import { diff, emptyDb, fromSnapshot, type Snapshot } from './sync';

/**
 * The only place that writes data. Each write names the permission it needs.
 *
 * With Supabase settings (`isShared`) a write shows at once, then its row changes are sent to the
 * server, whose row-level policies have the final say. Without them this is a demo: sample data
 * lives in one browser, and the permission checks shape the app but are not security.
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
  // Version 2 added the teachers' own attendance, version 3 access codes and family links, version 4 announcements. Everything already entered is kept.
  if (saved && saved.version < DB_VERSION) {
    const seed = createSeed();
    return {
      ...saved,
      version: DB_VERSION,
      announcements: seed.announcements,
      ...(saved.version < 3 && {
        staffAttendance: saved.staffAttendance ?? seed.staffAttendance,
        staff: seed.staff,
        students: saved.students.map((x) => ({ ...x, parentId: familyByPhone(saved.parents, x)?.id })),
      }),
    };
  }
  return saved?.version === DB_VERSION ? saved : createSeed();
};

type Access = 'loading' | 'unreachable' | 'signed-out' | 'signed-in';

interface State {
  db: Database;
  session: Session;
  access: Access;
  /** Who is signed in. Undefined in the demo. */
  me?: Snapshot['me'];
  /** True while changes on this device have not reached the server because the connection failed. */
  offline: boolean;
  /** When each person last had the app open, in this device's time. Keyed by `staff|id` or `parent|id`. */
  presence: Record<string, number>;
}

/** A few made-up times, so the demo shows every kind of status. */
const demoPresence = (db: Database): Record<string, number> => {
  const minutes = [0, 0, 12, 180, 1_500, 9_000];
  const times = (kind: string, list: { id: string }[], from: number) =>
    list.slice(0, 6).map(({ id }, i) => [`${kind}|${id}`, Date.now() - minutes[(i + from) % minutes.length] * 60_000] as const);
  return Object.fromEntries([...times('staff', db.staff, 0), ...times('parent', db.parents, 1)]);
};

const savedSession = read<Session>(SESSION_KEY) ?? { role: 'head', lang: 'id' };

let state: State = {
  db: isShared ? emptyDb() : loadDb(),
  session: savedSession,
  access: isShared ? 'loading' : 'signed-in',
  offline: false,
  presence: {},
};
if (!isShared) state.presence = demoPresence(state.db);

const update = (changes: Partial<State>) => {
  state = { ...state, ...changes };
  emit();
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
  if (isShared) return schedulePush(PUSH_DELAY);
  // Saving after paint keeps taps instant.
  clearTimeout(saveTimer);
  saveTimer = setTimeout(flush, 120);
};

const setSession = (changes: Partial<Session>) => {
  state = { ...state, session: { ...state.session, ...changes } };
  write(SESSION_KEY, state.session);
  emit();
};

/* ---------- Shared data ---------- */

/** Long enough to send a typed sentence as one change, short enough to feel immediate. */
const PUSH_DELAY = 500;
const CHECK_EVERY = { staff: 8_000, parent: 60_000 };

/** The data as the server last confirmed it. Anything different in `state.db` still has to be sent. */
let confirmed = state.db;
let revision: number | null = null;
let pushTimer: ReturnType<typeof setTimeout> | undefined;
let retryDelay = 2_000;
let pushing = false;

const unsent = () => state.db !== confirmed;

const schedulePush = (delay: number) => {
  clearTimeout(pushTimer);
  pushTimer = setTimeout(() => void push(), delay);
};

const push = async () => {
  if (pushing) return;
  clearTimeout(pushTimer);
  pushing = true;
  try {
    while (unsent()) {
      const target = state.db;
      await remote.apply(diff(confirmed, target));
      confirmed = target;
    }
    retryDelay = 2_000;
    if (state.offline) update({ offline: false });
  } catch (error) {
    if (error instanceof RejectedError) {
      toast.error(t('Perubahan ditolak dan tidak disimpan. Data terbaru dimuat ulang.', 'The change was refused and not saved. The latest data was reloaded.'));
      await reload(true).catch(() => update({ access: 'unreachable' }));
    } else {
      // Kept on screen and sent again: every change is safe to repeat.
      update({ offline: true });
      schedulePush(retryDelay);
      retryDelay = Math.min(retryDelay * 2, 30_000);
    }
    return;
  } finally {
    pushing = false;
  }
  await checkForNews();
};

const signedOut = () => {
  clearTimeout(pushTimer);
  revision = null;
  confirmed = emptyDb();
  update({ db: confirmed, me: undefined, access: 'signed-out', offline: false, presence: {} });
};

/** The roles this person can open. Teachers swap between MC and Fu MC, because the roster changes every week. */
export const rolesFor = (me: State['me']): Role[] =>
  !me ? ['head', 'mc', 'fumc', 'parent'] : me.kind === 'head' ? ['head', 'mc', 'fumc'] : me.kind === 'teacher' ? ['mc', 'fumc'] : ['parent'];

const startingRole = (me: Snapshot['me'], db: Database): Role => {
  if (me.kind !== 'teacher') return me.kind;
  return db.sundays.length && activeSunday(db).mcId === me.id ? 'mc' : 'fumc';
};

/** Unless forced, local changes made while loading win and the next check loads again. */
const reload = async (force = false) => {
  const before = state.db;
  const snapshot = await remote.load();
  if (!snapshot) return signedOut();
  if (!force && (state.db !== before || unsent())) return;
  revision = snapshot.revision;
  confirmed = fromSnapshot(snapshot);
  const { me } = snapshot;
  const known = state.me?.id === me.id && rolesFor(me).includes(state.session.role);
  const session: Session = {
    lang: state.session.lang,
    role: known ? state.session.role : startingRole(me, confirmed),
    parentId: me.kind === 'parent' ? me.id : undefined,
  };
  const entering = state.access !== 'signed-in';
  update({ db: confirmed, me, session, access: 'signed-in' });
  if (entering) void beat();
};

let checking = false;
const checkForNews = async () => {
  if (checking || pushing || state.access !== 'signed-in' || unsent()) return;
  checking = true;
  try {
    const latest = await remote.revision();
    if (latest === null) signedOut();
    else if (latest !== revision) await reload();
    if (state.offline) update({ offline: false });
  } catch {
    if (!state.offline) update({ offline: true });
  } finally {
    checking = false;
  }
};

const BEAT_EVERY = 40_000;
/** Two missed beats and a little: long enough for a slow connection, short enough to be true. */
export const ONLINE_FOR = 100_000;

const beat = async () => {
  if (state.access !== 'signed-in' || document.hidden) return;
  const who = state.me?.id;
  try {
    const seen = (await remote.heartbeat()) ?? [];
    if (state.me?.id !== who) return;
    update({ presence: Object.fromEntries(seen.map((p) => [`${p.kind}|${p.id}`, Date.now() - p.seconds * 1000])) });
  } catch {
    // Only a status: the next beat tries again. Re-render so an old "online" does not linger.
    update({});
  }
};

const start = async () => {
  update({ access: 'loading' });
  try {
    if (await remote.hasSession()) await reload(true);
    else signedOut();
  } catch {
    update({ access: 'unreachable' });
  }
};

if (typeof window !== 'undefined' && isShared) {
  void start();
  let lastCheck = Date.now();
  setInterval(() => {
    const every = state.me?.kind === 'parent' ? CHECK_EVERY.parent : CHECK_EVERY.staff;
    if (document.hidden || Date.now() - lastCheck < every) return;
    lastCheck = Date.now();
    void checkForNews();
  }, 2_000);
  setInterval(() => void beat(), BEAT_EVERY);
  const wake = () => {
    void (unsent() ? push() : checkForNews());
    void beat();
  };
  window.addEventListener('online', wake);
  document.addEventListener('visibilitychange', wake);
  window.addEventListener('beforeunload', (e) => unsent() && e.preventDefault());
} else if (typeof window !== 'undefined') {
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

const demoCode = () => uid().slice(-6).toUpperCase();

/** Links a child to a family account by phone number, and opens an account when there is none yet. */
const withFamily = (parents: ParentAccount[], student: Student): { parents: ParentAccount[]; student: Student } => {
  if (student.parentId) return { parents, student };
  const known = familyByPhone(parents, student);
  if (known) return { parents, student: { ...student, parentId: known.id } };
  const guardian = student.mother.phone ? student.mother : student.father;
  if (!guardian.phone) return { parents, student };
  // On the shared server the real code is made there.
  const account = { id: uid(), name: guardian.name || student.name, phone: guardian.phone, code: isShared ? '' : demoCode() };
  return { parents: [...parents, account], student: { ...student, parentId: account.id } };
};

export const data = {
  getState: () => state,

  /* Session */
  setRole: (role: Role) => rolesFor(state.me).includes(role) && setSession({ role, parentId: undefined }),
  setLang: (lang: Session['lang']) => setSession({ lang }),
  signInParent: (parentId: string) => setSession({ role: 'parent', parentId }),
  signOutParent: () => setSession({ parentId: undefined }),
  resetDemo: () => !isShared && patch(createSeed()),
  retry: start,
  /** False when the code is wrong. Throws when the server cannot be reached. */
  async signIn(code: string): Promise<boolean> {
    if (!(await remote.signIn(code))) return false;
    await reload(true);
    return true;
  },
  async signOut() {
    await push();
    if (unsent()) throw new Error('Unsent changes');
    await remote.signOut();
    signedOut();
  },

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
  addTickets(studentIds: string[], delta: number) {
    allow('student.score');
    patch({ students: state.db.students.map((s) => (studentIds.includes(s.id) ? { ...s, tickets: Math.max(0, s.tickets + delta) } : s)) });
  },
  setTickets(studentId: string, tickets: number) {
    allow('student.score');
    patch({ students: state.db.students.map((s) => (s.id === studentId ? { ...s, tickets: Math.max(0, Math.trunc(tickets)) } : s)) });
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
    const { parents, student } = withFamily(state.db.parents, withId<Student>(draft));
    patch({ students: upsert(state.db.students, student), parents });
  },
  /** Only the class changes, so everything recorded for the child stays. */
  moveStudents(ids: string[], klass: ClassId) {
    allow('student.edit');
    patch({ students: state.db.students.map((s) => (ids.includes(s.id) && s.klass !== klass ? { ...s, klass } : s)) });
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

  saveAnnouncement(draft: Draft<Announcement>) {
    allow('announcement.manage');
    patch({ announcements: upsert(state.db.announcements, withId<Announcement>(draft)) });
  },
  deleteAnnouncement(id: string) {
    allow('announcement.manage');
    patch({ announcements: state.db.announcements.filter((a) => a.id !== id) });
  },

  /* Access and settings */
  saveStaff(draft: Draft<Staff>) {
    allow('access.manage');
    const staff = withId<Staff>({ ...draft, code: draft.code ?? (isShared ? undefined : demoCode()) });
    patch({ staff: upsert(state.db.staff, staff) });
  },
  deleteStaff(id: string) {
    allow('access.manage');
    const { db } = state;
    const clear = (x?: string) => (x === id ? undefined : x);
    patch({
      staff: db.staff.filter((s) => s.id !== id),
      sundays: db.sundays.map((s) => (s.mcId === id || s.fuMcId === id ? { ...s, mcId: clear(s.mcId), fuMcId: clear(s.fuMcId) } : s)),
      tasks: db.tasks.map((x) => (x.assigneeId === id ? { ...x, assigneeId: undefined } : x)),
      staffAttendance: Object.fromEntries(Object.entries(db.staffAttendance).filter(([k]) => !k.endsWith(`|${id}`))),
    });
  },
  deleteFamily(id: string) {
    allow('access.manage');
    const { db } = state;
    patch({
      parents: db.parents.filter((p) => p.id !== id),
      students: db.students.map((s) => (s.parentId === id ? { ...s, parentId: undefined } : s)),
      parentMessages: db.parentMessages.filter((m) => m.parentId !== id),
    });
  },
  /** Makes the old code useless and signs that person out on every device. */
  async resetCode(kind: 'staff' | 'parent', id: string) {
    allow('access.manage');
    if (isShared) {
      await remote.resetCode(kind, id);
      return checkForNews();
    }
    const renew = <T extends { id: string }>(list: T[]) => list.map((x) => (x.id === id ? { ...x, code: demoCode() } : x));
    patch(kind === 'staff' ? { staff: renew(state.db.staff) } : { parents: renew(state.db.parents) });
  },
  saveSettings(changes: Pick<Database, 'teacherPhone' | 'kasOpening'>) {
    allow('access.manage');
    patch(changes);
  },

  /* Parents */
  async sendParentMessage(studentId: string, text: string) {
    allow('message.send');
    const { parentId } = state.session;
    if (!parentId || !text.trim()) return;
    if (isShared) {
      await remote.sendMessage(uid(), studentId, text.trim(), today());
      return reload(true);
    }
    patch({ parentMessages: [...state.db.parentMessages, { id: uid(), parentId, studentId, text: text.trim(), date: today() }] });
  },
  /** Parents change only what they wrote themselves. The server checks this too. */
  async editParentMessage(id: string, text: string) {
    allow('message.send');
    const next = text.trim();
    if (!next) return;
    if (isShared) {
      await remote.editMessage(id, next);
      return reload(true);
    }
    const { parentId } = state.session;
    patch({ parentMessages: state.db.parentMessages.map((m) => (m.id === id && m.parentId === parentId ? { ...m, text: next, edited: true } : m)) });
  },
  async deleteParentMessage(id: string) {
    allow('message.send');
    if (isShared) {
      await remote.deleteMessage(id);
      return reload(true);
    }
    const { parentId } = state.session;
    patch({ parentMessages: state.db.parentMessages.filter((m) => m.id !== id || m.parentId !== parentId) });
  },

  activeSunday: () => activeSunday(state.db),
};
