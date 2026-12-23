import { CheckCheck } from 'lucide-react';
import { ROLE_BADGE, t } from '../lib/i18n';
import { data, useStore } from '../services/data';
import { recordKey, staffTotals } from '../services/scope';
import type { DayKey } from '../types';
import { StaffToggle } from './AttendanceToggle';
import { ROLE_TONE } from './TaskBoard';
import { Button, Card, Pill } from './ui';

export function StaffAttendanceList({ date }: { date: DayKey }) {
  const { db } = useStore();
  const sunday = db.sundays.find((s) => s.date === date);
  const statusOf = (id: string) => db.staffAttendance[recordKey(date, id)];
  const unmarked = db.staff.filter((s) => !statusOf(s.id));
  const present = db.staff.filter((s) => statusOf(s.id) === 'hadir').length;

  return (
    <div>
      <div className="mb-3 flex min-h-11 flex-wrap items-center justify-between gap-2">
        <p className="text-soft">
          <strong className="text-ink tabular-nums">{present}</strong> {t('guru hadir', 'teachers present')}, <span className="tabular-nums">{unmarked.length}</span> {t('belum diabsen', 'not marked yet')}
        </p>
        {unmarked.length > 0 && (
          <Button variant="quiet" onClick={() => data.setStaffAttendance(date, unmarked.map((s) => s.id), 'hadir')}>
            <CheckCheck size={18} /> {t('Sisanya hadir', 'Mark the rest Hadir')}
          </Button>
        )}
      </div>
      <Card className="divide-y divide-line !p-0">
        {db.staff.map((s) => {
          const total = staffTotals(db, s.id);
          const duty = s.id === sunday?.mcId ? 'mc' : s.id === sunday?.fuMcId ? 'fumc' : undefined;
          return (
            <div key={s.id} className="flex flex-col gap-2.5 p-3 sm:flex-row sm:items-center sm:px-4">
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-2 font-semibold">{s.name} {duty && <Pill tone={ROLE_TONE[duty]}>{ROLE_BADGE[duty]}</Pill>}</p>
                <p className="text-sm text-soft tabular-nums">{t('Tahun ini', 'This year')}: {total.hadir} hadir, {total.izin} izin, {total.absen} absen</p>
              </div>
              <div className="sm:w-72">
                <StaffToggle name={s.name} value={statusOf(s.id)} onChange={(v) => data.setStaffAttendance(date, [s.id], v)} />
              </div>
            </div>
          );
        })}
      </Card>
    </div>
  );
}
