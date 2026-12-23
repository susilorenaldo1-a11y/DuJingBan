import { useState } from 'react';
import { AttendanceList } from '../components/AttendanceList';
import { Field, PageTitle, Select } from '../components/ui';
import { formatDay, today } from '../lib/dates';
import { t } from '../lib/i18n';
import { getLang, useStore } from '../services/data';
import { activeSunday } from '../services/scope';
import type { DayKey } from '../types';

export function AttendancePage({ focus, onOpenStudent }: { focus?: DayKey; onOpenStudent: (id: string) => void }) {
  const { db } = useStore();
  const active = activeSunday(db).date;
  const [date, setDate] = useState(focus ?? active);
  const options = db.sundays.filter((s) => s.date <= today() || s.date === active).reverse();
  return (
    <div className="max-w-3xl">
      <PageTitle title={t('Absen', 'Attendance')} hint={t('Ketuk sekali untuk menandai, ketuk lagi untuk membatalkan.', 'Tap once to mark, tap again to clear.')} />
      <Field label={t('Hari Minggu', 'Sunday')} className="mb-4">
        <Select value={date} onChange={(e) => setDate(e.target.value)}>
          {options.map((s) => <option key={s.date} value={s.date}>{formatDay(s.date, getLang())}{s.event ? `, ${s.event}` : ''}</option>)}
        </Select>
      </Field>
      <AttendanceList date={date} onOpenStudent={onOpenStudent} />
    </div>
  );
}
