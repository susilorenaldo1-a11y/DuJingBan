import { fromKey, monthName } from '../lib/dates';
import { t } from '../lib/i18n';
import { getLang } from '../services/data';
import type { DayKey } from '../types';

/** A page from the tear-off wall calendar found in most Indonesian homes. */
export function TearOff({ date }: { date: DayKey }) {
  const d = fromKey(date);
  return (
    <div className="w-28 shrink-0 overflow-hidden rounded-2xl bg-paper text-center text-ink shadow-lift sm:w-36">
      <p className="bg-coral-ink py-1.5 text-[15px] font-bold text-white">{monthName(d.getMonth(), getLang())}</p>
      <p className="pt-1 text-[60px] leading-none font-extrabold tracking-tight text-coral-ink tabular-nums sm:text-[80px]">{d.getDate()}</p>
      <p className="pt-0.5 pb-2.5 text-[15px] font-semibold">{t('Minggu', 'Sunday')} {d.getFullYear()}</p>
    </div>
  );
}
