import { CalendarArrowDown, ClipboardCheck, ListTodo, Pencil } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { SundayEditor } from '../components/SundayEditor';
import { Button, buttonClass, cx, FilterChip, IconButton, PageTitle, Pill, type Tone } from '../components/ui';
import { fromKey, monthName, today } from '../lib/dates';
import { sundayStatusLabel, t } from '../lib/i18n';
import { getLang, useStore } from '../services/data';
import { can } from '../services/permissions';
import { activeSunday, sundayStatus } from '../services/scope';
import type { DayKey, Sunday, SundayStatus } from '../types';

const TONE: Record<SundayStatus, Tone> = { upcoming: 'jade', completed: 'neutral', special: 'marigold', holiday: 'coral' };

export function Agenda({ go }: { go: (page: 'board' | 'attendance', date: DayKey) => void }) {
  const { db, session } = useStore();
  const next = activeSunday(db).date;
  const [month, setMonth] = useState<number | 'all'>('all');
  const [editing, setEditing] = useState<DayKey>();
  const [jump, setJump] = useState(0);
  const nextRef = useRef<HTMLLIElement>(null);
  const chips = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (jump) nextRef.current?.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }, [jump]);

  const months = Array.from({ length: 12 }, (_, m) => m).filter((m) => month === 'all' || m === month);
  const staff = (id?: string) => db.staff.find((s) => s.id === id)?.name ?? t('Belum dipilih', 'Not chosen');

  return (
    <>
      <PageTitle title={t('Agenda 2026', '2026 agenda')} hint={t(`${db.sundays.length} hari Minggu, 4 Januari sampai 27 Desember.`, `${db.sundays.length} Sundays, 4 January to 27 December.`)}>
        <Button onClick={() => { setMonth('all'); setJump((n) => n + 1); }}><CalendarArrowDown size={18} /> {t('Ke Minggu berikutnya', 'Jump to Next Sunday')}</Button>
      </PageTitle>
      <div ref={chips} className="scroll-row sticky top-0 z-10 -mx-4 mb-4 flex gap-2 bg-canvas px-4 py-2 sm:-mx-6 sm:px-6">
        <FilterChip active={month === 'all'} onClick={() => setMonth('all')}>{t('Semua', 'All')}</FilterChip>
        {Array.from({ length: 12 }, (_, m) => <FilterChip key={m} active={month === m} onClick={() => setMonth(m)}>{monthName(m, getLang(), 'short')}</FilterChip>)}
      </div>
      <div className="space-y-6">
        {months.map((m) => (
          <section key={m}>
            <h2 className="mb-2 text-lg font-bold">{monthName(m, getLang())}</h2>
            <ul className="divide-y divide-line rounded-2xl border border-line bg-paper shadow-card">
              {db.sundays.filter((s) => fromKey(s.date).getMonth() === m).map((s) => (
                <Row key={s.date} sunday={s} isNext={s.date === next} refNext={s.date === next ? nextRef : undefined} mc={staff(s.mcId)} fuMc={staff(s.fuMcId)} onEdit={can(session.role, 'agenda.edit') ? () => setEditing(s.date) : undefined} go={go} />
              ))}
            </ul>
          </section>
        ))}
      </div>
      <SundayEditor date={editing} onClose={() => setEditing(undefined)} />
    </>
  );
}

function Row({ sunday: s, isNext, refNext, mc, fuMc, onEdit, go }: { sunday: Sunday; isNext: boolean; refNext?: React.Ref<HTMLLIElement>; mc: string; fuMc: string; onEdit?: () => void; go: (page: 'board' | 'attendance', date: DayKey) => void }) {
  const status = sundayStatus(s);
  const { role } = useStore().session;
  const markable = role !== 'mc' && s.kind !== 'holiday' && (s.date <= today() || isNext);
  return (
    <li ref={refNext} className={cx('flex flex-wrap items-center gap-x-4 gap-y-2 p-3.5 first:rounded-t-2xl last:rounded-b-2xl sm:px-5', isNext && 'bg-jade-wash')}>
      <div className={cx('w-11 text-center text-[28px] leading-none font-bold tabular-nums', status === 'completed' && 'text-soft')}>{fromKey(s.date).getDate()}</div>
      <div className="min-w-0 flex-1 basis-56">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 leading-snug font-bold">
          {s.event ?? (s.topic || t('Topik belum diisi', 'No topic yet'))}
          {s.event && <Pill tone={s.kind === 'holiday' ? 'coral' : 'marigold'}>{sundayStatusLabel(s.kind === 'holiday' ? 'holiday' : 'special')}</Pill>}
          {status !== 'holiday' && status !== 'special' && <Pill tone={TONE[status]}>{sundayStatusLabel(status)}</Pill>}
        </p>
        {s.event && s.topic && <p className="text-soft">{s.topic}</p>}
        {s.kind !== 'holiday' && <p className="mt-0.5 text-[15px] text-soft">MC {mc}, Fu MC {fuMc}</p>}
      </div>
      <div className="flex w-full gap-1.5 pl-15 sm:w-auto sm:pl-0">
        {markable && <button type="button" onClick={() => go('attendance', s.date)} className={buttonClass('quiet', 'px-3')}><ClipboardCheck size={17} /> {t('Absen', 'Attendance')}</button>}
        {s.kind !== 'holiday' && <button type="button" onClick={() => go('board', s.date)} className={buttonClass('quiet', 'px-3')}><ListTodo size={17} /> {t('Tugas', 'Tasks')}</button>}
        {onEdit && <IconButton label={t('Ubah Minggu ini', 'Edit this Sunday')} onClick={onEdit}><Pencil size={17} /></IconButton>}
      </div>
    </li>
  );
}
