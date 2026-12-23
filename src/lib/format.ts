import type { Student } from '../types';

export const rupiah = (n: number) =>
  new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(n);

/** Mirrors the sheet's style, e.g. "林小安 / An-an". */
export const displayName = (s: Pick<Student, 'name' | 'hanzi' | 'nickname'>) =>
  s.hanzi ? `${s.hanzi} / ${s.nickname || s.name}` : s.name;

export const shortName = (s: Pick<Student, 'name' | 'nickname'>) => s.nickname || s.name.split(' ')[0];
