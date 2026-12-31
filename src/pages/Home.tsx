import { ArrowRight, MessageCircle, Send } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { AttendanceList } from '../components/AttendanceList';
import { Presence } from '../components/Presence';
import { Suggestions } from '../components/Suggestions';
import { CardBody } from '../components/TaskBoard';
import { TaskSheet } from '../components/TaskSheet';
import { TearOff } from '../components/TearOff';
import { Button, buttonClass, Card, Pill, Select, Textarea } from '../components/ui';
import { formatDay, today } from '../lib/dates';
import { shortName } from '../lib/format';
import { CLASS_LABEL, ROLE_BADGE, t } from '../lib/i18n';
import { normalizePhone, waLink } from '../lib/phone';
import { data, getLang, useStore } from '../services/data';
import { can } from '../services/permissions';
import { activeSunday, tasksFor } from '../services/scope';
import type { Guardian, Student, Sunday, TaskStatus } from '../types';

const ORDER: TaskStatus[] = ['done', 'doing', 'todo'];
const NEXT: Record<TaskStatus, TaskStatus> = { todo: 'doing', doing: 'done', done: 'todo' };

export function Home({ onOpenStudent, go }: { onOpenStudent: (id: string) => void; go: (page: 'board' | 'agenda') => void }) {
  const { db, session } = useStore();
  const sunday = activeSunday(db);
  return (
    <div className="space-y-5">
      <Hero sunday={sunday} />
      {session.role === 'head' && (
        <div className="grid items-start gap-5 lg:grid-cols-2">
          <TeamProgress sunday={sunday} onBoard={() => go('board')} />
          <Suggestions limit={4} />
          <ProgressNote />
          <ParentNotes onOpenStudent={onOpenStudent} />
          <ComingUp onAgenda={() => go('agenda')} />
          <Team />
        </div>
      )}
      {session.role === 'mc' && (
        <div className="grid items-start gap-5 lg:grid-cols-2">
          <MyTasks sunday={sunday} />
          <div className="space-y-5"><Contacts sunday={sunday} /><ProgressNote /><Team /></div>
        </div>
      )}
      {session.role === 'fumc' && (
        <div className="grid items-start gap-5 lg:grid-cols-[22rem_minmax(0,1fr)]">
          <div className="space-y-5"><MyTasks sunday={sunday} /><div className="hidden space-y-5 lg:block"><ProgressNote /><Team /></div></div>
          <section>
            <h2 className="mb-3 text-xl font-bold">{t('Absen', 'Attendance')} {formatDay(sunday.date, getLang(), 'short')}</h2>
            <AttendanceList date={sunday.date} onOpenStudent={onOpenStudent} />
          </section>
          <div className="space-y-5 lg:hidden"><ProgressNote /><Team /></div>
        </div>
      )}
    </div>
  );
}

function Hero({ sunday }: { sunday: Sunday }) {
  const { db, session } = useStore();
  const edit = can(session.role, 'agenda.edit');
  const over = sunday.date < today();
  const nameOf = (id?: string) => db.staff.find((s) => s.id === id)?.name ?? t('Belum dipilih', 'Not chosen');
  return (
    <section className="flex items-center gap-4 rounded-3xl bg-jade-deep p-4 text-white sm:gap-7 sm:p-7">
      <TearOff date={sunday.date} />
      <div className="min-w-0 flex-1">
        <p className="font-medium text-white/85">{over ? t('Kelas terakhir tahun ini', "This year's last class") : sunday.date === today() ? t('Kelas hari ini', "Today's class") : t('Kelas berikutnya', 'Next class')}</p>
        <h1 className="mt-0.5 text-[24px] leading-tight font-bold tracking-tight sm:text-[36px]">{sunday.event ?? (sunday.topic || t('Topik belum diisi', 'No topic yet'))}</h1>
        {edit ? (
          <div className="mt-4 hidden max-w-md grid-cols-2 gap-3 text-ink sm:grid"><Roster sunday={sunday} dark /></div>
        ) : (
          <p className="mt-2 text-white/90">MC {nameOf(sunday.mcId)}<br className="sm:hidden" /><span className="hidden sm:inline">, </span>Fu MC {nameOf(sunday.fuMcId)}</p>
        )}
        {edit && <p className="mt-2 text-white/90 sm:hidden">MC {nameOf(sunday.mcId)}<br />Fu MC {nameOf(sunday.fuMcId)}</p>}
      </div>
    </section>
  );
}

function Roster({ sunday, dark }: { sunday: Sunday; dark?: boolean }) {
  const { db } = useStore();
  return (['mcId', 'fuMcId'] as const).map((k) => (
    <label key={k} className="block">
      <span className={`mb-1 block text-sm font-semibold ${dark ? 'text-white/85' : 'text-soft'}`}>{k === 'mcId' ? 'MC' : 'Fu MC'}</span>
      <Select value={sunday[k] ?? ''} onChange={(e) => data.updateSunday(sunday.date, { [k]: e.target.value || undefined })}>
        <option value="">{t('Belum dipilih', 'Not chosen')}</option>
        {db.staff.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
      </Select>
    </label>
  ));
}

function TeamProgress({ sunday, onBoard }: { sunday: Sunday; onBoard: () => void }) {
  const { db } = useStore();
  const tasks = tasksFor(db, sunday.date);
  const [open, setOpen] = useState<string>();
  return (
    <Card>
      <div className="mb-4 grid grid-cols-2 gap-3 sm:hidden"><Roster sunday={sunday} /></div>
      <h2 className="text-lg font-bold">{t(`${tasks.filter((x) => x.status === 'done').length} dari ${tasks.length} tugas selesai`, `${tasks.filter((x) => x.status === 'done').length} of ${tasks.length} tasks done`)}</h2>
      <div aria-hidden className="mt-3 flex gap-1">
        {[...tasks].sort((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status)).map((x) => (
          <span key={x.id} className={`h-2.5 flex-1 rounded-full ${x.status === 'done' ? 'bg-jade' : x.status === 'doing' ? 'bg-marigold' : 'bg-sunk'}`} />
        ))}
      </div>
      <ul className="mt-3 divide-y divide-line">
        {tasks.filter((x) => x.status !== 'done').map((x) => (
          <li key={x.id}>
            <button type="button" onClick={() => setOpen(x.id)} className="flex min-h-12 w-full items-center gap-3 text-left">
              <span className={`size-2.5 shrink-0 rounded-full ${x.status === 'doing' ? 'bg-marigold' : 'bg-coral'}`} />
              <span className="min-w-0 flex-1 font-medium">{x.title}</span>
              <span className="text-sm text-soft">{ROLE_BADGE[x.role]}, {db.staff.find((s) => s.id === x.assigneeId)?.name ?? '-'}</span>
            </button>
          </li>
        ))}
      </ul>
      <Button variant="quiet" className="mt-3 w-full" onClick={onBoard}>{t('Buka papan tugas', 'Open the task board')} <ArrowRight size={17} /></Button>
      <TaskSheet taskId={open} onClose={() => setOpen(undefined)} />
    </Card>
  );
}

function MyTasks({ sunday }: { sunday: Sunday }) {
  const { db, session } = useStore();
  const [open, setOpen] = useState<string>();
  const tasks = tasksFor(db, sunday.date).filter((x) => x.role === session.role);
  const left = tasks.filter((x) => x.status !== 'done').length;
  return (
    <section>
      <h2 className="mb-3 text-xl font-bold">{left ? t(`${left} tugasmu belum selesai`, `${left} of your tasks to finish`) : t('Semua tugasmu selesai. Terima kasih!', 'All your tasks are done. Thank you!')}</h2>
      <div className="space-y-2.5">
        {tasks.map((x) => <CardBody key={x.id} task={x} onOpen={() => setOpen(x.id)} onMove={() => data.moveTask(x.id, NEXT[x.status])} />)}
      </div>
      <TaskSheet taskId={open} onClose={() => setOpen(undefined)} />
    </section>
  );
}

/** One row per family, so siblings get one message. */
function Contacts({ sunday }: { sunday: Sunday }) {
  const { db } = useStore();
  const families = new Map<string, { guardian: Guardian; children: Student[] }>();
  for (const s of db.students) {
    const guardian = s.mother.phone ? s.mother : s.father;
    const key = normalizePhone(guardian.phone) || s.id;
    const f = families.get(key) ?? { guardian, children: [] };
    f.children.push(s);
    families.set(key, f);
  }
  const topic = sunday.event ?? sunday.topic;
  return (
    <Card>
      <h2 className="text-lg font-bold">{t('Hubungi peserta', 'Contact families')}</h2>
      <p className="text-soft">{t('Pesan undangan sudah terisi, tinggal kirim.', 'The invitation is already written. Just press send.')}</p>
      <ul className="mt-2 divide-y divide-line">
        {[...families.values()].map(({ guardian, children }) => (
          <li key={children[0].id} className="flex items-center gap-3 py-2">
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{children.map(shortName).join(', ')}</p>
              <p className="text-sm text-soft">{guardian.name}, {[...new Set(children.map((c) => CLASS_LABEL[c.klass]))].join(' + ')}</p>
            </div>
            {guardian.phone && (
              <a
                className={buttonClass('quiet', 'px-3')}
                target="_blank"
                rel="noreferrer"
                aria-label={`WhatsApp ${guardian.name}`}
                href={waLink(guardian.phone, `Halo ${guardian.name}, Du Jing Ban hari ${formatDay(sunday.date, 'id', 'long')}${topic ? `: ${topic}` : ''}. Apakah ${children.map(shortName).join(' dan ')} bisa hadir?`)}
              >
                <MessageCircle size={18} className="text-jade" /> <span className="hidden sm:inline">WhatsApp</span>
              </a>
            )}
          </li>
        ))}
      </ul>
    </Card>
  );
}

function ProgressNote() {
  const { db, session } = useStore();
  const latest = [...db.sundays].reverse().find((s) => s.date <= today() && s.kind !== 'holiday') ?? activeSunday(db);
  const [note, setNote] = useState(latest.progressNote);
  const publish = can(session.role, 'note.publish');
  const save = (go: boolean) => {
    data.saveProgressNote(latest.date, note, go);
    toast(go ? t('Catatan terbit. Orang tua bisa membacanya.', 'Published. Parents can read it now.') : t('Draf disimpan untuk Ketua.', 'Draft saved for the Head.'));
  };
  const locked = !publish && latest.progressStatus === 'published';
  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold">{t('Catatan kelas', 'Class note')} {formatDay(latest.date, getLang(), 'short')}</h2>
        {latest.progressStatus !== 'empty' && <Pill tone={latest.progressStatus === 'published' ? 'jade' : 'marigold'}>{latest.progressStatus === 'published' ? t('Terbit', 'Published') : t('Draf', 'Draft')}</Pill>}
      </div>
      <p className="mb-2 text-soft">{t('Orang tua membacanya setelah Ketua menerbitkan.', 'Parents read it once the Head publishes.')}</p>
      {locked ? <p className="rounded-xl bg-sunk p-3">{latest.progressNote}</p> : (
        <>
          <Textarea value={note} onChange={(e) => setNote(e.target.value)} aria-label={t('Catatan kelas', 'Class note')} placeholder={t('Apa yang dipelajari anak-anak?', 'What did the children learn?')} />
          <div className="mt-2 flex flex-wrap justify-end gap-2">
            <Button variant="quiet" onClick={() => save(false)}>{t('Simpan draf', 'Save draft')}</Button>
            {publish && <Button disabled={!note.trim()} onClick={() => save(true)}><Send size={17} /> {t('Terbitkan', 'Publish')}</Button>}
          </div>
        </>
      )}
    </Card>
  );
}

function ParentNotes({ onOpenStudent }: { onOpenStudent: (id: string) => void }) {
  const { db } = useStore();
  const notes = [...db.parentMessages].reverse().slice(0, 5);
  if (!notes.length) return null;
  return (
    <Card>
      <h2 className="text-lg font-bold">{t('Pesan dari orang tua', 'Notes from parents')}</h2>
      <ul className="mt-2 divide-y divide-line">
        {notes.map((m) => {
          const student = db.students.find((s) => s.id === m.studentId);
          return (
            <li key={m.id}>
              <button type="button" onClick={() => onOpenStudent(m.studentId)} className="block min-h-12 w-full py-2.5 text-left">
                <span className="block font-medium break-words">{m.text}</span>
                <span className="text-sm text-soft">{db.parents.find((p) => p.id === m.parentId)?.name}{student && `, ${shortName(student)}`}, {formatDay(m.date, getLang(), 'short')}{m.edited && `, ${t('diubah', 'edited')}`}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

/** Which teachers have the app open now, and when the others last did. */
function Team() {
  const { db } = useStore();
  return (
    <Card>
      <h2 className="text-lg font-bold">{t('Tim guru', 'Teachers')}</h2>
      <ul className="mt-1 divide-y divide-line">
        {db.staff.map((s) => (
          <li key={s.id} className="flex flex-wrap items-center justify-between gap-x-3 py-2.5">
            <span className="font-medium">{s.name}</span>
            <Presence kind="staff" id={s.id} />
          </li>
        ))}
      </ul>
    </Card>
  );
}

function ComingUp({ onAgenda }: { onAgenda: () => void }) {
  const { db } = useStore();
  const now = today();
  const next = db.sundays.filter((s) => s.date >= now).slice(1, 5);
  return (
    <Card>
      <h2 className="text-lg font-bold">{t('Minggu selanjutnya', 'Coming Sundays')}</h2>
      {next.length ? (
        <ul className="mt-2 divide-y divide-line">
          {next.map((s) => <li key={s.date} className="flex gap-3 py-2.5"><span className="w-16 shrink-0 font-semibold">{formatDay(s.date, getLang(), 'short')}</span><span className="text-soft">{s.event ?? (s.topic || t('Topik belum diisi', 'No topic yet'))}</span></li>)}
        </ul>
      ) : <p className="mt-1 text-soft">{t('Agenda 2026 sampai di sini. Kalender 2027 belum dibuat.', 'The 2026 agenda ends here. The 2027 calendar has not been made yet.')}</p>}
      <Button variant="quiet" className="mt-3 w-full" onClick={onAgenda}>{t('Lihat agenda', 'See the agenda')} <ArrowRight size={17} /></Button>
    </Card>
  );
}
