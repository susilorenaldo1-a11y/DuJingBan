import type {
  Attendance,
  Badge,
  ClassId,
  Database,
  DayKey,
  Guardian,
  ScoreKey,
  Scores,
  StaffRole,
  Student,
  Sunday,
  Task,
} from '../types';
import { SCORE_KEYS } from '../types';
import { addDays, sundaysOf, today } from '../lib/dates';
import { recordKey } from './scope';

/**
 * Sample data. Every person, address and phone number here is made up: numbers use
 * 0800-0000-…, which cannot belong to a WhatsApp account. Never commit real records.
 */

export const DB_VERSION = 4;

/** Small deterministic generator, so the demo looks the same on every device. */
const random = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const STAFF = [
  { id: 'mira', name: 'Ce Mira', isHead: true, code: 'GURU-MIRA' },
  { id: 'hendra', name: 'Ko Hendra', isHead: false, code: 'GURU-HENDRA' },
  { id: 'fonny', name: 'Ce Fonny', isHead: false, code: 'GURU-FONNY' },
  { id: 'bayu', name: 'Ko Bayu', isHead: false, code: 'GURU-BAYU' },
  { id: 'tasya', name: 'Ce Tasya', isHead: false, code: 'GURU-TASYA' },
  { id: 'reno', name: 'Ko Reno', isHead: false, code: 'GURU-RENO' },
];

const TOPICS: Record<string, string> = {
  '01-04': 'Fang Shen dan kisah kebajikan tersembunyi',
  '01-11': 'Di Zi Gui bagian 2 (Ru Ze Xiao)',
  '01-18': 'Masak bersama',
  '01-25': 'Di Zi Gui bagian 2 (Chu Ze Ti)',
  '02-01': 'Sesi olahraga bersama',
  '02-08': 'Di Zi Gui bagian 3 (Xin)',
  '02-15': 'Kisah dan prakarya Imlek',
  '02-22': 'Kuis cerdas cermat Di Zi Gui bab 1–3',
  '03-08': 'Pembukaan kelas reguler dan ulang tahun bersama',
  '03-15': 'Di Zi Gui bagian 4 (Fan Ai Zhong)',
  '03-29': 'Di Zi Gui bagian 4 (Qin Ren)',
  '04-05': 'Outbound dan pertemuan orang tua',
  '04-12': 'Di Zi Gui bagian 5 (Xue Wen)',
  '04-19': 'Prakarya reduce, reuse, recycle',
  '04-26': 'Love Our Earth',
  '05-03': 'Latihan gerak dan lagu',
  '05-17': 'Kisah Dewi Kwan Im',
  '05-24': 'Kisah persaudaraan dan persahabatan',
  '05-31': 'Fang Shen: welas asih',
  '06-07': 'Kisah kebajikan tersembunyi',
  '06-21': 'Prakarya bakcang dan kisah Duan Wu Jie',
  '07-05': 'Cooking class: egg sandwich',
  '07-12': 'Outbound memberi makan hewan',
  '07-26': 'Kisah kebajikan tersembunyi 3 dan 4',
  '08-02': '8 moralitas: kepercayaan',
  '08-23': 'Kisah ksatria',
  '09-06': 'Games persaudaraan',
  '09-13': '8 moralitas: sopan santun',
  '09-20': 'Latihan gerak dan lagu',
  '09-27': 'Zhong Qiu Jie',
  '10-04': 'Tata krama makan, pakaian dan perilaku',
  '10-11': '8 moralitas: integritas',
  '10-18': 'Bijaksana bermain HP',
  '10-25': '8 moralitas: bersih diri',
  '11-01': '8 moralitas: tahu malu',
  '11-08': 'Kisah hidup Lao Shi',
  '12-20': 'Hari Ibu',
  '12-27': 'Old and New Party',
};

const EVENTS: Record<string, { event: string; kind: 'special' | 'holiday'; topic?: string }> = {
  '03-01': { event: 'BAZAAR', kind: 'special' },
  '03-22': { event: 'Baca Paritta', kind: 'special' },
  '05-10': { event: 'CKP', kind: 'special' },
  '06-14': { event: 'Galungan', kind: 'special' },
  '06-28': { event: 'LIBUR', kind: 'holiday' },
  '07-19': { event: 'PSRYP (PR di rumah)', kind: 'special' },
  '08-09': { event: 'Peresmian Sekolah', kind: 'special' },
  '08-16': { event: 'Lomba tgl 17', kind: 'special' },
  '08-30': { event: 'Sembahyang Rebutan', kind: 'special' },
  '11-15': { event: 'Qing Kou Ban', kind: 'special' },
};

/** Missed the last two classes, so the recap has someone to follow up. */
const AWAY = new Set(['s7', 's11']);

/** Event Sundays without a normal class, so everyone is marked Libur. */
const NO_CLASS = new Set(['03-01', '03-22', '05-10', '06-28', '07-19']);

const buildSundays = (now: DayKey): Sunday[] =>
  sundaysOf(2026).map((date, i) => {
    const md = date.slice(5);
    const e = EVENTS[md];
    const working = e?.kind !== 'holiday';
    const past = date < now;
    return {
      date,
      kind: e?.kind ?? 'regular',
      event: e?.event,
      topic: e?.topic ?? TOPICS[md] ?? '',
      mcId: working ? STAFF[1 + (i % 5)].id : undefined,
      fuMcId: working ? STAFF[1 + ((i + 2) % 5)].id : undefined,
      progressNote: past && !NO_CLASS.has(md) ? 'Anak-anak mengikuti kelas dengan baik dan membantu merapikan ruangan bersama.' : '',
      progressStatus: past && !NO_CLASS.has(md) ? 'published' : 'empty',
    };
  });

const phone = (n: number) => `0800-0000-${String(n).padStart(4, '0')}`;

interface Family {
  key: string;
  father: Guardian;
  mother: Guardian;
  address: string;
}

const family = (key: string, n: number, father: [string, string], mother: [string, string], address: string): Family => ({
  key,
  father: { name: father[0], strata: father[1], phone: phone(n) },
  mother: { name: mother[0], strata: mother[1], phone: phone(n + 1) },
  address,
});

const F = {
  melati: family('MELATI', 101, ['Hartono Lim', 'S1'], ['Vivian Lim', 'S1'], 'Jl. Contoh Melati No. 1'),
  kenanga: family('KENANGA', 111, ['Wayan Surya', 'S1'], ['Kadek Rini', 'D3'], 'Jl. Contoh Kenanga No. 2'),
  cempaka: family('CEMPAKA', 121, ['Budi Santoso', 'SMA'], ['Lina Wijaya', 'S1'], 'Jl. Contoh Cempaka No. 3'),
  dahlia: family('DAHLIA', 131, ['Rudi Tan', 'S1'], ['Shinta Tan', 'S2'], 'Jl. Contoh Dahlia No. 4'),
  anggrek: family('ANGGREK', 141, ['Nyoman Arta', 'D3'], ['Ketut Sari', 'SMA'], 'Jl. Contoh Anggrek No. 5'),
  teratai: family('TERATAI', 151, ['Johan Halim', 'S2'], ['Grace Halim', 'S1'], 'Jl. Contoh Teratai No. 6'),
  mawar: family('MAWAR', 161, ['Agus Pranata', 'S1'], ['Dewi Pranata', 'S1'], 'Jl. Contoh Mawar No. 7'),
  sakura: family('SAKURA', 171, ['Steven Ong', 'S1'], ['Mei Ong', 'D3'], 'Jl. Contoh Sakura No. 8'),
};

type Row = [ClassId, Family, string, string | undefined, string, 'L' | 'P', string, string, number, number];

/** class, family, name, hanzi, nickname, gender, date of birth, grade, tickets, reliability */
const ROWS: Row[] = [
  ['kecil', F.melati, 'Angela Lim', '林小安', 'An-an', 'P', '2018-04-12', '2 SD', 9, 0.95],
  ['kecil', F.kenanga, 'Putu Danendra', undefined, 'Danen', 'L', '2017-11-03', '3 SD', 6, 0.8],
  ['kecil', F.cempaka, 'Felicia Santoso', '陳美樂', 'Lele', 'P', '2019-01-25', '1 SD', 4, 0.7],
  ['kecil', F.dahlia, 'Marvin Tan', '陳明文', 'Wen-wen', 'L', '2018-08-17', '2 SD', 7, 0.85],
  ['kecil', F.anggrek, 'Komang Tiara', undefined, 'Tiara', 'P', '2017-06-30', '3 SD', 5, 0.65],
  ['kecil', F.teratai, 'Clarissa Halim', '何嘉惠', 'Hui-hui', 'P', '2018-12-08', '2 SD', 11, 0.92],
  ['kecil', F.mawar, 'Raka Pranata', undefined, 'Raka', 'L', '2019-03-19', '1 SD', 3, 0.6],
  ['besar', F.melati, 'Kevin Lim', '林凱文', 'Kai-kai', 'L', '2015-02-21', '5 SD', 12, 0.93],
  ['besar', F.kenanga, 'Made Anindya', undefined, 'Anin', 'P', '2014-10-14', '6 SD', 8, 0.82],
  ['besar', F.teratai, 'Jonathan Halim', '何嘉豪', 'Hao-hao', 'L', '2015-07-05', '5 SD', 10, 0.88],
  ['besar', F.sakura, 'Michelle Ong', '王美晴', 'Qing-qing', 'P', '2016-05-27', '4 SD', 7, 0.78],
  ['besar', F.sakura, 'Nicholas Ong', '王子安', 'Zi-an', 'L', '2014-09-09', '6 SD', 5, 0.7],
  ['besar', F.dahlia, 'Sabrina Tan', '陳詩雅', 'Ya-ya', 'P', '2016-01-16', '4 SD', 9, 0.9],
];

const ENCOURAGEMENT = [
  'Sudah berani memimpin salam pembuka. Terus semangat!',
  'Bacaannya makin lancar. Coba ulangi satu halaman di rumah, ya.',
  'Senang sekali membantu teman merapikan meja.',
  'Tulisannya semakin rapi dari minggu ke minggu.',
];

const buildStudents = (): Student[] =>
  ROWS.map(([klass, f, name, hanzi, nickname, gender, dob, grade, tickets], i) => ({
    id: `s${i + 1}`,
    parentId: f.key.toLowerCase(),
    klass,
    name,
    hanzi,
    nickname,
    gender,
    dob,
    school: ['SD Contoh Harapan', 'SD Contoh Pelita', 'SD Contoh Bintang'][i % 3],
    grade,
    address: `${f.address}, Denpasar`,
    father: { ...f.father },
    mother: { ...f.mother },
    homePhone: '',
    tickets,
    encouragement: ENCOURAGEMENT[i % ENCOURAGEMENT.length],
  }));

const BADGES: Badge[] = [
  { id: 'sopan', name: 'Bintang Sopan Santun', description: 'Menyapa, berterima kasih dan bersikap santun.', tone: 'coral', icon: 'heart', rule: { kind: 'score', key: 'kesopanan', target: 150 }, active: true },
  { id: 'rajin', name: 'Rajin Hadir', description: 'Hadir beberapa Minggu berturut-turut.', tone: 'jade', icon: 'calendar', rule: { kind: 'streak', target: 5 }, active: true },
  { id: 'tepat', name: 'Tepat Waktu', description: 'Datang sebelum kelas dimulai.', tone: 'sky', icon: 'clock', rule: { kind: 'score', key: 'tepatWaktu', target: 150 }, active: true },
  { id: 'rapi', name: 'Catatan Rapi', description: 'Buku catatan bersih, lengkap dan rapi.', tone: 'plum', icon: 'notebook', rule: { kind: 'score', key: 'catatanRapi', target: 150 }, active: true },
  { id: 'sahabat', name: 'Sahabat Kelas', description: 'Suka membantu dan bekerja sama.', tone: 'leaf', icon: 'users', rule: { kind: 'stars', target: 6 }, active: true },
  { id: 'kuis', name: 'Juara Kuis', description: 'Aktif menjawab saat kuis.', tone: 'marigold', icon: 'trophy', rule: { kind: 'score', key: 'kuis', target: 150 }, active: true },
  { id: 'celengan', name: 'Celengan Cinta Kasih', description: 'Rajin mengisi dan membawa celengan.', tone: 'rose', icon: 'piggy', rule: { kind: 'manual' }, active: true },
];

export const STANDARD_TASKS: { title: string; role: StaffRole; checklist: string[] }[] = [
  { title: 'Masak', role: 'mc', checklist: ['Tentukan menu', 'Belanja bahan'] },
  { title: 'Hubungi peserta', role: 'mc', checklist: ['Du Jing Kecil', 'Du Jing Besar'] },
  { title: 'Hubungi penceramah', role: 'mc', checklist: [] },
  { title: 'Siapin kelas', role: 'fumc', checklist: ['Meja dan kursi', 'Speaker'] },
  { title: 'Absen', role: 'fumc', checklist: [] },
  { title: 'Siapin peralatan makan', role: 'fumc', checklist: [] },
  { title: 'Bagikan celengan sebelum pulang', role: 'fumc', checklist: [] },
];

export const standardTasks = (sunday: Sunday, status: Task['status'] = 'todo'): Task[] =>
  STANDARD_TASKS.map((t, i) => ({
    id: `t-${sunday.date}-${i}`,
    title: t.title,
    role: t.role,
    sunday: sunday.date,
    assigneeId: t.role === 'mc' ? sunday.mcId : sunday.fuMcId,
    status,
    notes: '',
    checklist: t.checklist.map((text) => ({ text, done: status === 'done' })),
  }));

const buildStaffAttendance = (past: Sunday[]): Database['staffAttendance'] => {
  const rnd = random(77);
  return Object.fromEntries(
    past
      .filter((s) => !NO_CLASS.has(s.date.slice(5)))
      .flatMap((s) =>
        STAFF.map(({ id }) => {
          const n = rnd();
          const rostered = id === s.mcId || id === s.fuMcId;
          return [recordKey(s.date, id), rostered || n < 0.82 ? 'hadir' : n < 0.94 ? 'izin' : 'absen'] as const;
        }),
      ),
  );
};

export const createSeed = (now: DayKey = today()): Database => {
  const rnd = random(2026);
  const sundays = buildSundays(now);
  const students = buildStudents();
  const past = sundays.filter((s) => s.date < now);
  const recent = past.slice(-6).reverse().map((s) => s.date);

  const attendance: Record<string, Attendance> = {};
  const scores: Record<string, Scores> = {};
  past.forEach((s) => {
    const noClass = NO_CLASS.has(s.date.slice(5));
    students.forEach((student, i) => {
      const key = recordKey(s.date, student.id);
      const status: Attendance = noClass ? 'libur' : rnd() < ROWS[i][9] - 0.06 && !(AWAY.has(student.id) && recent.slice(0, 2).includes(s.date)) ? 'hadir' : 'absen';
      attendance[key] = status;
      if (status !== 'hadir') return;
      const row: Scores = {};
      SCORE_KEYS.forEach((k: ScoreKey) => {
        row[k] = k === 'kehadiran' ? 5 : k === 'poinTambahan' ? (rnd() < 0.2 ? 1 : 0) : 2 + Math.floor(rnd() * 4);
      });
      scores[key] = row;
    });
  });

  const starReasons = ['Menyapa dengan sopan', 'Membantu merapikan kelas', 'Catatan rapi', 'Berani menjawab', 'Berbagi dengan teman'];
  const roles: StaffRole[] = ['fumc', 'mc', 'head'];
  const stars = students.flatMap((s, i) =>
    recent.slice(0, 2 + (i % 4)).flatMap((date, j) =>
      attendance[recordKey(date, s.id)] === 'hadir'
        ? [{ id: `star-${s.id}-${j}`, studentId: s.id, date, reason: starReasons[(i + j) % starReasons.length], byRole: roles[(i + j) % 3] }]
        : [],
    ),
  );

  const award = (studentId: string, badgeId: string, ago: number, note: string) =>
    recent.length ? [{ studentId, badgeId, date: recent[Math.min(ago, recent.length - 1)], note, byRole: 'head' as const }] : [];

  const upcoming = sundays.filter((s) => s.date >= now && s.kind !== 'holiday').slice(0, 3);
  const active = upcoming[0] ?? sundays[sundays.length - 1];
  const tasks = [
    ...past.slice(-2).filter((s) => s.date !== active.date).flatMap((s) => standardTasks(s, 'done')),
    ...[...new Set([active, ...upcoming])].flatMap((s) => standardTasks(s)),
    {
      id: 'head-1',
      title: 'Siapkan hadiah murid terbaik',
      role: 'head' as const,
      sunday: active.date,
      assigneeId: 'mira',
      status: 'todo' as const,
      notes: 'Diumumkan setiap 3 bulan.',
      checklist: [],
    },
  ].map((t) => {
    if (t.sunday !== active.date) return t;
    if (t.title === 'Hubungi penceramah') return { ...t, status: 'done' as const };
    if (t.title === 'Masak') return { ...t, status: 'doing' as const, checklist: t.checklist.map((c, i) => ({ ...c, done: i === 0 })) };
    return t;
  });

  const lastDate = recent[0] ?? sundays[0].date;

  return {
    version: DB_VERSION,
    staff: STAFF,
    sundays,
    students,
    attendance,
    staffAttendance: buildStaffAttendance(past),
    scores,
    stars,
    starReasons,
    badges: BADGES,
    awards: [
      ...award('s1', 'sopan', 3, 'Selalu menyapa guru saat datang.'),
      ...award('s1', 'celengan', 1, 'Celengannya penuh bulan ini!'),
      ...award('s8', 'kuis', 2, 'Menjawab lima pertanyaan Di Zi Gui.'),
      ...award('s8', 'rajin', 1, 'Lima Minggu berturut-turut. Hebat!'),
      ...award('s6', 'rapi', 2, 'Catatannya jadi contoh untuk teman-teman.'),
      ...award('s10', 'sahabat', 1, 'Membantu adik kelas membaca.'),
      ...award('s13', 'tepat', 4, 'Selalu datang lebih awal.'),
    ],
    tasks,
    evaluations: [
      { id: 'e1', date: lastDate, title: 'Evaluasi kelas', points: ['Latihan berhitung dalam bahasa Mandarin', 'Beberapa anak perlu latihan membaca di rumah'] },
      { id: 'e2', date: addDays(lastDate, -28), title: 'Persiapan cooking class', points: ['Siapkan meja dan alat masak sebelum kelas', 'Coba menu terlebih dahulu', 'Ajak anak-anak membersihkan bersama'] },
    ],
    prospects: [
      { id: 'p1', name: 'Alya Kirana', address: 'Jl. Contoh Flamboyan No. 9', phone: phone(201), status: 'interested', invitedBy: 'Vivian Lim', sponsor: 'Ce Mira' },
      { id: 'p2', name: 'Bastian Wirawan', address: 'Jl. Contoh Kamboja No. 12', phone: phone(202), status: 'contacted', invitedBy: 'Mei Ong', sponsor: 'Ko Bayu' },
      { id: 'p3', name: 'Citra Maheswari', address: 'Jl. Contoh Seroja No. 4', phone: '', status: 'no-number', invitedBy: 'Kadek Rini', sponsor: 'Ce Fonny' },
      { id: 'p4', name: 'Dion Setiawan', address: 'Jl. Contoh Bakung No. 7', phone: phone(204), status: 'declined', invitedBy: 'Shinta Tan', sponsor: 'Ko Hendra' },
    ],
    kasOpening: 1_250_000,
    kas: [
      { id: 'k1', date: addDays(lastDate, -14), type: 'in', amount: 120_000, note: 'Kas mingguan' },
      { id: 'k2', date: addDays(lastDate, -14), type: 'out', amount: 65_000, note: 'Konsumsi mingguan' },
      { id: 'k3', date: addDays(lastDate, -7), type: 'in', amount: 95_000, note: 'Kas mingguan' },
      { id: 'k4', date: lastDate, type: 'out', amount: 80_000, note: 'Perlengkapan prakarya' },
    ],
    parents: Object.values(F).map((f) => ({ id: f.key.toLowerCase(), name: f.mother.name, phone: f.mother.phone, code: f.key })),
    parentMessages: [{ id: 'm1', parentId: 'melati', studentId: 's1', date: lastDate, text: 'Terima kasih, An-an senang sekali dengan kelas minggu ini.', edited: false }],
    announcements: [
      { id: 'a1', date: lastDate, title: 'Bawa botol minum sendiri', body: 'Mulai Minggu depan anak-anak membawa botol minum dari rumah, ya.', audience: 'all', pinned: true },
      { id: 'a2', date: addDays(lastDate, -7), title: 'Kelas dimulai pukul 09.00', body: 'Mohon datang 10 menit lebih awal supaya anak-anak sempat bersiap.', audience: 'all', pinned: false },
      { id: 'a3', date: lastDate, title: 'Rapat guru setelah kelas', body: 'Kita membahas jadwal MC dan Fu MC.', audience: 'staff', pinned: false },
    ],
    teacherPhone: phone(1),
  };
};
