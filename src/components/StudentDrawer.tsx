import { ArrowRightLeft, MessageCircle, Minus, Pencil, Plus, Star, Ticket, Trash2 } from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';
import { toast } from 'sonner';
import { ageFrom, formatDay, today } from '../lib/dates';
import { displayName, shortName, showCode } from '../lib/format';
import { getLang, data, useStore } from '../services/data';
import { CLASS_LABEL, SCORE_LABEL, roleLabel, t } from '../lib/i18n';
import { waLink } from '../lib/phone';
import { can } from '../services/permissions';
import { attendanceHistory, attendanceRate, attendanceStreak, badgeProgress, recordKey, scoreTotals, starsOf } from '../services/scope';
import { SCORE_KEYS, type Badge, type Guardian, type Student } from '../types';
import { AttendanceToggle } from './AttendanceToggle';
import { BadgeMedal } from './BadgeMedal';
import { DeleteStudent } from './DeleteStudent';
import { moveToClass, otherClass } from './MoveClass';
import { Presence } from './Presence';
import { StarButton } from './StarButton';
import { StudentForm } from './StudentForm';
import { Avatar, Button, buttonClass, ClassPill, Field, IconButton, Input, Modal, Segmented, Select, Sheet, Textarea } from './ui';

type Tab = 'rewards' | 'attendance' | 'scores' | 'profile';

export function StudentDrawer({ studentId, onClose }: { studentId?: string; onClose: () => void }) {
  const { db } = useStore();
  // Keep the last student on screen while the drawer slides away.
  const [lastId, setLastId] = useState(studentId);
  if (studentId && studentId !== lastId) setLastId(studentId);
  const student = db.students.find((s) => s.id === lastId);
  return (
    <Sheet open={Boolean(studentId && student)} onClose={onClose} title={student ? displayName(student) : ''}>
      {student && <Content key={student.id} student={student} onClose={onClose} />}
    </Sheet>
  );
}

function Content({ student, onClose }: { student: Student; onClose: () => void }) {
  const { db, session } = useStore();
  const [tab, setTab] = useState<Tab>('rewards');
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const manage = can(session.role, 'student.edit');
  const history = attendanceHistory(db, student.id);
  const rate = attendanceRate(history);
  const age = ageFrom(student.dob);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <Avatar name={student.nickname || student.name} klass={student.klass} size={56} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{student.name}</p>
          <p className="text-soft">{[student.grade, age !== undefined && t(`${age} tahun`, `${age} years old`)].filter(Boolean).join(', ')}</p>
        </div>
        <ClassPill klass={student.klass} />
      </div>
      {manage && (
        <div className="flex flex-wrap gap-2">
          <Button variant="quiet" className="w-full" onClick={() => moveToClass([student], otherClass(student.klass))}><ArrowRightLeft size={17} /> {t(`Pindah ke ${CLASS_LABEL[otherClass(student.klass)]}`, `Move to ${CLASS_LABEL[otherClass(student.klass)]}`)}</Button>
          <Button variant="quiet" className="flex-1" onClick={() => setEditing(true)}><Pencil size={17} /> {t('Ubah nama dan data', 'Edit name and details')}</Button>
          <Button variant="danger" onClick={() => setDeleting(true)}><Trash2 size={17} /> {t('Hapus', 'Delete')}</Button>
        </div>
      )}

      <dl className="grid grid-cols-3 divide-x divide-line rounded-2xl border border-line bg-paper py-3 text-center">
        {[
          [t('Bintang', 'Stars'), starsOf(db, student.id).length],
          [t('Kehadiran', 'Attendance'), rate === undefined ? '0%' : `${Math.round(rate * 100)}%`],
          [t('Beruntun', 'Streak'), attendanceStreak(history)],
        ].map(([label, value]) => (
          <div key={label} className="flex flex-col-reverse">
            <dt className="text-sm text-soft">{label}</dt>
            <dd className="text-2xl font-bold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>

      <Segmented
        label={t('Bagian profil', 'Profile section')}
        value={tab}
        onChange={setTab}
        options={[
          { value: 'rewards', label: t('Bintang', 'Stars') },
          { value: 'attendance', label: t('Absen', 'Roll') },
          { value: 'scores', label: t('Poin', 'Points') },
          { value: 'profile', label: t('Profil', 'Profile') },
        ]}
      />

      {tab === 'rewards' && <Rewards student={student} />}
      {tab === 'attendance' && <AttendancePanel student={student} />}
      {tab === 'scores' && <ScorePanel student={student} />}
      {tab === 'profile' && <Profile student={student} />}

      <StudentForm open={editing} student={student} klass={student.klass} onClose={() => setEditing(false)} />
      <DeleteStudent student={student} open={deleting} onClose={() => setDeleting(false)} onDeleted={onClose} />
    </div>
  );
}

function Rewards({ student }: { student: Student }) {
  const { db } = useStore();
  const [picked, setPicked] = useState<Badge>();
  const [note, setNote] = useState('');
  const stars = starsOf(db, student.id);
  const awardOf = (id: string) => db.awards.find((a) => a.studentId === student.id && a.badgeId === id);
  const badges = db.badges.filter((b) => b.active || awardOf(b.id));

  return (
    <div className="space-y-5">
      <StarButton student={student} count={stars.length} wide />
      <section>
        <h3 className="mb-2 font-bold">{t('Lencana', 'Badges')}</h3>
        <div className="grid grid-cols-3 gap-2">
          {badges.map((b) => {
            const award = awardOf(b.id);
            const p = badgeProgress(db, student.id, b);
            return (
              <button
                key={b.id}
                type="button"
                onClick={() => {
                  if (award) {
                    data.removeBadgeAward(student.id, b.id);
                    toast(t(`${b.name} dilepas`, `${b.name} removed`), {
                      action: { label: t('Urungkan', 'Undo'), onClick: () => data.awardBadge(student.id, b.id, award.note) },
                    });
                  } else {
                    setNote('');
                    setPicked(b);
                  }
                }}
                aria-pressed={Boolean(award)}
                className="press flex flex-col items-center gap-1.5 rounded-2xl border border-line bg-paper p-2.5 text-center"
              >
                <motion.span key={award ? 'on' : 'off'} initial={award ? { opacity: 0.4, transform: 'scale(0.9)' } : false} animate={{ opacity: 1, transform: 'scale(1)' }} transition={{ type: 'spring', duration: 0.3, bounce: 0.3 }}>
                  <BadgeMedal badge={b} size={60} locked={!award} />
                </motion.span>
                <span className="text-[13px] leading-tight font-semibold">{b.name}</span>
                <span className="text-[13px] text-soft tabular-nums">
                  {award ? formatDay(award.date, getLang(), 'short') : p ? `${Math.min(p.value, p.target)}/${p.target}` : t('Pilihan guru', "Teacher's pick")}
                </span>
              </button>
            );
          })}
        </div>
      </section>
      <section>
        <h3 className="mb-2 font-bold">{t('Bintang terbaru', 'Recent stars')}</h3>
        {stars.length ? (
          <ul className="divide-y divide-line rounded-2xl border border-line bg-paper">
            {stars.slice(0, 8).map((s) => (
              <li key={s.id} className="flex items-center gap-3 px-3 py-2.5">
                <Star size={18} className="shrink-0 fill-marigold text-marigold" />
                <span className="min-w-0 flex-1 font-medium">{s.reason}</span>
                <span className="text-right text-sm text-soft">{formatDay(s.date, getLang(), 'short')}, {roleLabel(s.byRole)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-soft">{t('Belum ada bintang. Beri yang pertama!', 'No stars yet. Give the first one!')}</p>
        )}
      </section>

      <Modal open={Boolean(picked)} onClose={() => setPicked(undefined)} title={picked?.name ?? ''}>
        {picked && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              data.awardBadge(student.id, picked.id, note.trim());
              setPicked(undefined);
              toast(t(`${shortName(student)} mendapat ${picked.name}!`, `${shortName(student)} earned ${picked.name}!`));
            }}
          >
            <div className="mb-4 flex items-center gap-4">
              <BadgeMedal badge={picked} size={80} />
              <p className="text-soft">{picked.description}</p>
            </div>
            <Field label={t('Catatan untuk anak dan orang tua (opsional)', 'Note for the child and parents (optional)')}>
              <Input value={note} onChange={(e) => setNote(e.target.value)} />
            </Field>
            <Button type="submit" className="mt-4 w-full">{t('Berikan lencana', 'Award badge')}</Button>
          </form>
        )}
      </Modal>
    </div>
  );
}

const markableSundays = (db: ReturnType<typeof useStore>['db']) => {
  const active = data.activeSunday().date;
  return db.sundays.filter((s) => s.date <= today() || s.date === active).reverse();
};

function AttendancePanel({ student }: { student: Student }) {
  const { db } = useStore();
  const [limit, setLimit] = useState(8);
  const sundays = markableSundays(db);
  return (
    <div>
      <ul className="divide-y divide-line rounded-2xl border border-line bg-paper">
        {sundays.slice(0, limit).map((s) => (
          <li key={s.date} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 px-3 py-2.5">
            <span className="min-w-0">
              <span className="block font-semibold">{formatDay(s.date, getLang(), 'short')}</span>
              {s.event && <span className="block text-sm text-soft">{s.event}</span>}
            </span>
            <AttendanceToggle name={formatDay(s.date, getLang())} value={db.attendance[recordKey(s.date, student.id)]} onChange={(v) => data.setAttendance(s.date, [student.id], v)} />
          </li>
        ))}
      </ul>
      {sundays.length > limit && <Button variant="quiet" className="mt-3 w-full" onClick={() => setLimit((n) => n + 16)}>{t('Tampilkan lebih lama', 'Show earlier Sundays')}</Button>}
    </div>
  );
}

function Stepper({ value, onChange, max, label }: { value: number; onChange: (delta: number) => void; max?: number; label: string }) {
  return (
    <div className="flex items-center gap-1">
      <IconButton label={t(`Kurangi ${label}`, `Decrease ${label}`)} disabled={value <= 0} className="border border-line bg-paper disabled:opacity-40" onClick={() => onChange(-1)}><Minus size={18} /></IconButton>
      <span className="w-9 text-center text-lg font-bold tabular-nums">{value}</span>
      <IconButton label={t(`Tambah ${label}`, `Increase ${label}`)} disabled={max !== undefined && value >= max} className="border border-line bg-paper disabled:opacity-40" onClick={() => onChange(1)}><Plus size={18} /></IconButton>
    </div>
  );
}

function ScorePanel({ student }: { student: Student }) {
  const { db } = useStore();
  const sundays = markableSundays(db);
  const [date, setDate] = useState(sundays[0]?.date ?? '');
  const row = db.scores[recordKey(date, student.id)] ?? {};
  const totals = scoreTotals(db, student.id);
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 rounded-2xl border border-line bg-paper p-3">
        <Ticket size={22} className="text-jade" />
        <span className="flex-1 font-semibold">Tiket Kelas Minggu</span>
        <Stepper label="tiket" value={student.tickets} onChange={(d) => data.addTickets([student.id], d)} />
      </div>
      <Field label={t('Hari Minggu', 'Sunday')}>
        <Select value={date} onChange={(e) => setDate(e.target.value)}>
          {sundays.map((s) => <option key={s.date} value={s.date}>{formatDay(s.date, getLang())}{s.event ? `, ${s.event}` : ''}</option>)}
        </Select>
      </Field>
      <ul className="divide-y divide-line rounded-2xl border border-line bg-paper">
        {SCORE_KEYS.map((k) => (
          <li key={k} className="flex items-center gap-3 px-3 py-2">
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">{SCORE_LABEL[k]}</span>
              <span className="text-sm text-soft tabular-nums">{t('Total tahun ini', 'Total this year')}: {totals[k]}</span>
            </span>
            <Stepper label={SCORE_LABEL[k]} max={5} value={row[k] ?? 0} onChange={(d) => data.setScore(date, student.id, k, (row[k] ?? 0) + d)} />
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ContactButton({ guardian, student, label }: { guardian: Guardian; student: Student; label: string }) {
  if (!guardian.phone) return null;
  const text = `Halo, kami dari Du Jing Ban. Tentang ${shortName(student)}: `;
  return (
    <a className={buttonClass('quiet', 'flex-1')} href={waLink(guardian.phone, text)} target="_blank" rel="noreferrer">
      <MessageCircle size={18} className="text-jade" /> {label}
    </a>
  );
}

function Profile({ student }: { student: Student }) {
  const { db, session } = useStore();
  const parent = db.parents.find((p) => p.id === student.parentId);
  const rows: [string, string][] = [
    [t('Gender', 'Gender'), student.gender === 'L' ? t('L (laki-laki)', 'L (boy)') : t('P (perempuan)', 'P (girl)')],
    [t('Tanggal Lahir', 'Date of birth'), student.dob ? formatDay(student.dob, getLang()) : ''],
    [t('Sekolah', 'School'), student.school],
    [t('Kelas', 'Grade'), student.grade],
    [t('Alamat Rumah', 'Home address'), student.address],
    ['Ayah', [student.father.name, student.father.strata].filter(Boolean).join(', ')],
    ['HP Ayah', student.father.phone],
    ['Ibu', [student.mother.name, student.mother.strata].filter(Boolean).join(', ')],
    ['HP Ibu', student.mother.phone],
    ['Tlp Rumah', student.homePhone],
    ...(session.role === 'head' && parent ? ([[t('Kode orang tua', 'Parent code'), showCode(parent.code)]] as [string, string][]) : []),
  ];
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <ContactButton guardian={student.mother} student={student} label={t('WhatsApp Ibu', 'WhatsApp mother')} />
        <ContactButton guardian={student.father} student={student} label={t('WhatsApp Ayah', 'WhatsApp father')} />
      </div>
      {session.role === 'head' && parent && <p className="flex flex-wrap items-center gap-x-2"><span className="font-medium">{t('Akun keluarga', 'Family account')} {parent.name}</span><Presence kind="parent" id={parent.id} /></p>}
      <dl className="divide-y divide-line rounded-2xl border border-line bg-paper">
        {rows.map(([k, v]) => (
          <div key={k} className="grid grid-cols-[8.5rem_minmax(0,1fr)] gap-3 px-3 py-2.5">
            <dt className="text-soft">{k}</dt>
            <dd className={v ? 'font-medium break-words' : 'text-soft'}>{v || t('Belum diisi', 'Not filled in')}</dd>
          </div>
        ))}
      </dl>
      <Field label={t('Pesan semangat (terlihat oleh orang tua)', 'Encouragement note (parents can see this)')}>
        <Textarea value={student.encouragement} onChange={(e) => data.setEncouragement(student.id, e.target.value)} />
      </Field>
    </div>
  );
}
