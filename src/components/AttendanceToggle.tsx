import { ATTENDANCE_LABEL } from '../lib/i18n';
import type { Attendance } from '../types';
import { cx } from './ui';

const ORDER: Attendance[] = ['hadir', 'absen', 'libur'];
const ON: Record<Attendance, string> = {
  hadir: 'bg-jade text-white',
  absen: 'bg-coral-ink text-white',
  libur: 'bg-marigold text-[#4a3000]',
};

/** No transitions here: this is tapped once per child, every week. Tapping the active choice clears it. */
export function AttendanceToggle({ value, onChange, name }: { value?: Attendance; onChange: (v: Attendance | undefined) => void; name: string }) {
  return (
    <div role="group" aria-label={name} className="grid grid-cols-3 gap-1 rounded-xl bg-sunk p-1">
      {ORDER.map((a) => (
        <button
          key={a}
          type="button"
          aria-pressed={value === a}
          onClick={() => onChange(value === a ? undefined : a)}
          className={cx('min-h-11 rounded-lg px-3 text-[15px] font-semibold', value === a ? ON[a] : 'text-soft hover:bg-paper')}
        >
          {ATTENDANCE_LABEL[a]}
        </button>
      ))}
    </div>
  );
}
