export type Role = 'head' | 'mc' | 'fumc' | 'parent';
export type StaffRole = Exclude<Role, 'parent'>;
export type ClassId = 'kecil' | 'besar';
export type Lang = 'id' | 'en';
/** Calendar day as YYYY-MM-DD, always read in local time. */
export type DayKey = string;

export interface Staff {
  id: string;
  name: string;
  /** Ketua: full access. */
  isHead: boolean;
  /** Personal sign-in code. Only the Ketua receives it. */
  code?: string;
}

export type SundayKind = 'regular' | 'special' | 'holiday';

export interface Sunday {
  date: DayKey;
  kind: SundayKind;
  /** Name of the special event or holiday, when there is one. */
  event?: string;
  topic: string;
  mcId?: string;
  fuMcId?: string;
  progressNote: string;
  progressStatus: 'empty' | 'draft' | 'published';
}

export type SundayStatus = 'upcoming' | 'completed' | 'special' | 'holiday';

export interface Guardian {
  name: string;
  strata: string;
  phone: string;
}

export interface Student {
  id: string;
  /** The family account that may follow this child. */
  parentId?: string;
  klass: ClassId;
  name: string;
  hanzi?: string;
  nickname?: string;
  gender: 'L' | 'P';
  dob?: DayKey;
  school: string;
  grade: string;
  address: string;
  father: Guardian;
  mother: Guardian;
  homePhone: string;
  /** Tiket Kelas Minggu */
  tickets: number;
  /** Encouragement from the teachers. Parents can read this. */
  encouragement: string;
}

export type Attendance = 'hadir' | 'absen' | 'libur';

/** Teachers can also give notice (Izin). */
export type StaffAttendance = 'hadir' | 'izin' | 'absen';

export const SCORE_KEYS = [
  'kehadiran',
  'tingkahLaku',
  'kesopanan',
  'tepatWaktu',
  'catatanRapi',
  'kuis',
  'poinTambahan',
] as const;
export type ScoreKey = (typeof SCORE_KEYS)[number];
/** Each category is scored 0–5 per Sunday. */
export type Scores = Partial<Record<ScoreKey, number>>;

export interface StarEvent {
  id: string;
  studentId: string;
  date: DayKey;
  reason: string;
  byRole: StaffRole;
}

export type BadgeTone = 'jade' | 'marigold' | 'coral' | 'sky' | 'plum' | 'leaf' | 'rose';
export type BadgeIcon = 'heart' | 'calendar' | 'clock' | 'notebook' | 'users' | 'trophy' | 'piggy' | 'book' | 'music';

/** How a badge is suggested. Awards always need a person to confirm. */
export type BadgeRule =
  | { kind: 'manual' }
  | { kind: 'streak'; target: number }
  | { kind: 'score'; key: ScoreKey; target: number }
  | { kind: 'stars'; target: number };

export interface Badge {
  id: string;
  name: string;
  description: string;
  tone: BadgeTone;
  icon: BadgeIcon;
  rule: BadgeRule;
  active: boolean;
}

export interface BadgeAward {
  studentId: string;
  badgeId: string;
  date: DayKey;
  note: string;
  byRole: StaffRole;
}

export type TaskStatus = 'todo' | 'doing' | 'done';

export interface Task {
  id: string;
  title: string;
  role: StaffRole;
  sunday: DayKey;
  assigneeId?: string;
  status: TaskStatus;
  notes: string;
  checklist: { text: string; done: boolean }[];
}

export interface Evaluation {
  id: string;
  date: DayKey;
  title: string;
  points: string[];
}

export const PROSPECT_STATUSES = ['no-number', 'contacted', 'interested', 'declined', 'joined'] as const;
export type ProspectStatus = (typeof PROSPECT_STATUSES)[number];

export interface Prospect {
  id: string;
  name: string;
  address: string;
  phone: string;
  status: ProspectStatus;
  /** Pengajak */
  invitedBy: string;
  /** Penanggung */
  sponsor: string;
}

export interface KasEntry {
  id: string;
  date: DayKey;
  type: 'in' | 'out';
  amount: number;
  note: string;
}

export interface ParentAccount {
  id: string;
  name: string;
  phone: string;
  /** Family sign-in code. Empty unless the Ketua is signed in. */
  code: string;
}

export interface ParentMessage {
  id: string;
  parentId: string;
  studentId: string;
  date: DayKey;
  text: string;
  /** The parent changed it after sending. */
  edited?: boolean;
}

export interface Announcement {
  id: string;
  date: DayKey;
  title: string;
  body: string;
  /** `all` also reaches the parents. */
  audience: 'all' | 'staff';
  pinned: boolean;
}

export interface Database {
  version: number;
  staff: Staff[];
  sundays: Sunday[];
  students: Student[];
  /** Keyed by `${date}|${studentId}`. */
  attendance: Record<string, Attendance>;
  /** Keyed by `${date}|${staffId}`. */
  staffAttendance: Record<string, StaffAttendance>;
  /** Keyed by `${date}|${studentId}`. */
  scores: Record<string, Scores>;
  stars: StarEvent[];
  starReasons: string[];
  badges: Badge[];
  awards: BadgeAward[];
  tasks: Task[];
  evaluations: Evaluation[];
  prospects: Prospect[];
  kasOpening: number;
  kas: KasEntry[];
  parents: ParentAccount[];
  parentMessages: ParentMessage[];
  announcements: Announcement[];
  teacherPhone: string;
}

export interface Session {
  role: Role;
  /** Set only while role is `parent`. */
  parentId?: string;
  lang: Lang;
}
