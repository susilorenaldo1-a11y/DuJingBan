import { ChartColumn } from 'lucide-react';
import { useState } from 'react';
import { AttendanceList } from '../components/AttendanceList';
import { StaffAttendanceList } from '../components/StaffAttendanceList';
import { Button, Field, PageTitle, Segmented, Select } from '../components/ui';
import { formatDay, today } from '../lib/dates';
import { t } from '../lib/i18n';
import { getLang, useStore } from '../services/data';
import { activeSunday } from '../services/scope';
import type { DayKey } from '../types';

export function AttendancePage({ focus, onOpenStudent, onRecap }: { focus?: DayKey; onOpenStudent: (id: string) => void; onRecap: () => void }) {
  const { db } = useStore();
  const active = activeSunday(db).date;
  const [who, setWho] = useState<'students' | 'staff'>('students');
  const [date, setDate] = useState(focus ?? active);
  const options = db.sundays.filter((s) => s.date <= today() || s.date === active).reverse();
  return (
    <div className="max-w-3xl">
      <PageTitle title={t('Absen', 'Attendance')} hint={t('Ketuk sekali untuk menandai, ketuk lagi untuk membatalkan.', 'Tap once to mark, tap again to clear.')}>
        <Button variant="quiet" onClick={onRecap}><ChartColumn size={18} /> {t('Lihat rekap', 'See the recap')}</Button>
      </PageTitle>
      <div className="mb-5 grid items-end gap-3 sm:grid-cols-2">
        <Segmented
          label={t('Absen siapa', 'Whose attendance')}
          value={who}
          onChange={setWho}
          options={[{ value: 'students', label: t('Murid', 'Students') }, { value: 'staff', label: t('Guru', 'Teachers') }]}
        />
        <Field label={t('Hari Minggu', 'Sunday')}>
          <Select value={date} onChange={(e) => setDate(e.target.value)}>
            {options.map((s) => <option key={s.date} value={s.date}>{formatDay(s.date, getLang())}{s.event ? `, ${s.event}` : ''}</option>)}
          </Select>
        </Field>
      </div>
      {who === 'students' ? <AttendanceList date={date} onOpenStudent={onOpenStudent} /> : <StaffAttendanceList date={date} />}
    </div>
  );
}
