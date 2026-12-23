import { CheckCheck } from 'lucide-react';
import { useState } from 'react';
import { CLASS_LABEL, t } from '../lib/i18n';
import { displayName } from '../lib/format';
import { data, useStore } from '../services/data';
import { recordKey } from '../services/scope';
import type { ClassId, DayKey } from '../types';
import { AttendanceToggle } from './AttendanceToggle';
import { StarButton } from './StarButton';
import { Avatar, Button, Card, Segmented } from './ui';

export function AttendanceList({ date, onOpenStudent }: { date: DayKey; onOpenStudent: (id: string) => void }) {
  const { db } = useStore();
  const [klass, setKlass] = useState<ClassId>('kecil');
  const students = db.students.filter((s) => s.klass === klass);
  const statusOf = (id: string) => db.attendance[recordKey(date, id)];
  const count = (k: ClassId) => db.students.filter((s) => s.klass === k && statusOf(s.id)).length;
  const total = (k: ClassId) => db.students.filter((s) => s.klass === k).length;
  const unmarked = students.filter((s) => !statusOf(s.id));
  const present = students.filter((s) => statusOf(s.id) === 'hadir').length;

  return (
    <div>
      <Segmented
        label={t('Pilih kelas', 'Choose class')}
        value={klass}
        onChange={setKlass}
        options={(['kecil', 'besar'] as const).map((k) => ({ value: k, label: `${CLASS_LABEL[k]} ${count(k)}/${total(k)}` }))}
      />
      <div className="my-3 flex min-h-11 flex-wrap items-center justify-between gap-2">
        <p className="text-soft">
          <strong className="text-ink tabular-nums">{present}</strong> {t('hadir', 'present')}, <span className="tabular-nums">{unmarked.length}</span> {t('belum diabsen', 'not marked yet')}
        </p>
        {unmarked.length > 0 && (
          <Button variant="quiet" onClick={() => data.setAttendance(date, unmarked.map((s) => s.id), 'hadir')}>
            <CheckCheck size={18} /> {t('Sisanya hadir', 'Mark the rest Hadir')}
          </Button>
        )}
      </div>
      <Card className="divide-y divide-line !p-0">
        {students.map((s) => (
          <div key={s.id} className="flex flex-col gap-2.5 p-3 sm:flex-row sm:items-center sm:px-4">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <button type="button" onClick={() => onOpenStudent(s.id)} className="press flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-xl text-left">
                <Avatar name={s.nickname || s.name} klass={s.klass} />
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{displayName(s)}</span>
                  <span className="block truncate text-sm text-soft">{s.hanzi ? `${s.name}, ` : ''}{s.grade}</span>
                </span>
              </button>
              <div className="sm:order-last"><StarButton student={s} count={db.stars.filter((x) => x.studentId === s.id).length} /></div>
            </div>
            <div className="sm:w-72">
              <AttendanceToggle name={displayName(s)} value={statusOf(s.id)} onChange={(v) => data.setAttendance(date, [s.id], v)} />
            </div>
          </div>
        ))}
        {!students.length && <p className="p-6 text-center text-soft">{t('Belum ada murid di kelas ini.', 'No students in this class yet.')}</p>}
      </Card>
    </div>
  );
}
