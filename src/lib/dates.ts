import type { DayKey, Lang } from '../types';

const pad = (n: number) => String(n).padStart(2, '0');

export const toKey = (d: Date): DayKey => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const fromKey = (key: DayKey): Date => {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
};

export const today = (): DayKey => toKey(new Date());

export const addDays = (key: DayKey, days: number): DayKey => {
  const d = fromKey(key);
  d.setDate(d.getDate() + days);
  return toKey(d);
};

export const sundaysOf = (year: number): DayKey[] => {
  const d = new Date(year, 0, 1);
  d.setDate(1 + ((7 - d.getDay()) % 7));
  const out: DayKey[] = [];
  while (d.getFullYear() === year) {
    out.push(toKey(d));
    d.setDate(d.getDate() + 7);
  }
  return out;
};

const locale = (lang: Lang) => (lang === 'id' ? 'id-ID' : 'en-GB');

export const formatDay = (key: DayKey, lang: Lang, style: 'short' | 'medium' | 'long' = 'medium') =>
  fromKey(key).toLocaleDateString(
    locale(lang),
    style === 'long'
      ? { weekday: 'long', day: 'numeric', month: 'long' }
      : style === 'medium'
        ? { day: 'numeric', month: 'short', year: 'numeric' }
        : { day: 'numeric', month: 'short' },
  );

export const monthName = (month: number, lang: Lang, style: 'long' | 'short' = 'long') =>
  new Date(2026, month, 1).toLocaleDateString(locale(lang), { month: style });

export const ageFrom = (dob: DayKey | undefined, on: DayKey = today()): number | undefined => {
  if (!dob) return undefined;
  const [by, bm, bd] = dob.split('-').map(Number);
  const [y, m, d] = on.split('-').map(Number);
  return y - by - (m < bm || (m === bm && d < bd) ? 1 : 0);
};
