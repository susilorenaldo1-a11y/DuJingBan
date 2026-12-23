import { ATTENDANCE_LABEL } from '../lib/i18n';
import type { Attendance, StaffAttendance } from '../types';
import { cx } from './ui';

type Status = Attendance | StaffAttendance;

const ON: Record<Status, string> = {
  hadir: 'bg-jade text-white',
  absen: 'bg-coral-ink text-white',
  izin: 'bg-marigold text-[#4a3000]',
  libur: 'bg-marigold text-[#4a3000]',
};

interface Props<T extends Status> {
  options: readonly T[];
  value?: T;
  onChange: (v: T | undefined) => void;
  name: string;
}

/** No transitions here: this is tapped once per person, every week. Tapping the active choice clears it. */
function Toggle<T extends Status>({ options, value, onChange, name }: Props<T>) {
  return (
    <div role="group" aria-label={name} className="grid grid-cols-3 gap-1 rounded-xl bg-sunk p-1">
      {options.map((a) => (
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

const STUDENT: Attendance[] = ['hadir', 'absen', 'libur'];
const STAFF: StaffAttendance[] = ['hadir', 'izin', 'absen'];

export const AttendanceToggle = (props: Omit<Props<Attendance>, 'options'>) => <Toggle options={STUDENT} {...props} />;
export const StaffToggle = (props: Omit<Props<StaffAttendance>, 'options'>) => <Toggle options={STAFF} {...props} />;
