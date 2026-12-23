import { ArrowDown, ArrowLeft, ArrowUp, MessageCircle } from 'lucide-react';
import { useState } from 'react';
import { Button, buttonClass, Card, ClassPill, cx, Empty, Field, PageTitle, Segmented, Select } from '../components/ui';
import { formatDay, fromKey, monthName } from '../lib/dates';
import { displayName, shortName } from '../lib/format';
import { ATTENDANCE_LABEL, CLASS_LABEL, t } from '../lib/i18n';
import { waLink } from '../lib/phone';
import { getLang, useStore } from '../services/data';
import { attendanceRecap, needsFollowUp, type RecapBucket, type RecapRow } from '../services/scope';
import type { Attendance, ClassId } from '../types';

const percent = (rate?: number) => (rate === undefined ? '-' : `${Math.round(rate * 100)}%`);

export function Recap({ onOpenStudent }: { onOpenStudent: (id: string) => void }) {
  const { db } = useStore();
  const [klass, setKlass] = useState<ClassId | 'all'>('all');
  const [month, setMonth] = useState<number>();
  const only = klass === 'all' ? undefined : klass;
  const recap = attendanceRecap(db, { klass: only, month });
  const period = month === undefined ? '2026' : `${monthName(month, getLang())} 2026`;

  return (
    <>
      <PageTitle title={t('Rekap absen murid', 'Student attendance recap')} hint={t('Persentase dihitung dari Hadir dan Absen. Libur tidak dihitung.', 'Percentages count Hadir and Absen. Libur is left out.')} />
      <div className="mb-5 grid items-end gap-3 md:grid-cols-[minmax(0,28rem)_14rem]">
        <Segmented
          label={t('Pilih kelas', 'Choose class')}
          value={klass}
          onChange={setKlass}
          options={[{ value: 'all', label: t('Semua', 'All') }, { value: 'kecil', label: 'Kecil' }, { value: 'besar', label: 'Besar' }]}
        />
        <Field label={t('Periode', 'Period')}>
          <Select value={month ?? ''} onChange={(e) => setMonth(e.target.value === '' ? undefined : Number(e.target.value))}>
            <option value="">{t('Sepanjang 2026', 'All of 2026')}</option>
            {Array.from({ length: 12 }, (_, m) => <option key={m} value={m}>{monthName(m, getLang())}</option>)}
          </Select>
        </Field>
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <Card>
          <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
            <div>
              <h2 className="font-semibold text-soft">{t('Rata-rata kehadiran', 'Average attendance')} {period}</h2>
              <p className="text-[44px] leading-none font-bold tracking-tight">{percent(recap.rate)}</p>
            </div>
            <dl className="flex gap-6">
              {([['hadir', recap.hadir], ['absen', recap.absen], ['libur', recap.libur]] as const).map(([k, n]) => (
                <div key={k} className="flex flex-col-reverse"><dt className="text-sm text-soft">{ATTENDANCE_LABEL[k]}</dt><dd className="text-xl font-bold tabular-nums">{n}</dd></div>
              ))}
            </dl>
          </div>
          <RateChart buckets={recap.buckets} onPick={month === undefined ? setMonth : undefined} />
          {month !== undefined && <Button variant="ghost" onClick={() => setMonth(undefined)}><ArrowLeft size={17} /> {t('Kembali ke setahun', 'Back to the year')}</Button>}
        </Card>
        <FollowUp klass={only} onOpenStudent={onOpenStudent} />
      </div>

      <section className="mt-6">
        <h2 className="mb-3 text-xl font-bold">{t('Total per murid', 'Totals per student')}, {period}</h2>
        <Totals rows={recap.rows} showClass={klass === 'all'} onOpenStudent={onOpenStudent} />
      </section>
    </>
  );
}

/** Attendance rate per month, or per Sunday inside one month. Every bar carries its value, so nothing depends on hovering. */
function RateChart({ buckets, onPick }: { buckets: RecapBucket[]; onPick?: (month: number) => void }) {
  const name = (key: RecapBucket['key'], long?: boolean) =>
    typeof key === 'number' ? monthName(key, getLang(), long ? 'long' : 'short') : long ? formatDay(key, getLang()) : String(fromKey(key).getDate());
  return (
    <figure className="mt-5">
      <figcaption className="mb-2 text-sm text-soft">
        {onPick ? t('Persen hadir per bulan. Ketuk bulan untuk melihat per Minggu.', 'Percent present per month. Tap a month to see each Sunday.') : t('Persen hadir per hari Minggu.', 'Percent present per Sunday.')}
      </figcaption>
      <ul className="flex h-52 items-stretch border-b border-line">
        {buckets.map((b) => {
          const value = b.rate === undefined ? undefined : Math.round(b.rate * 100);
          const detail = value === undefined ? t('tidak ada kelas atau belum diabsen', 'no class or not marked yet') : `${value}%, ${b.hadir} hadir, ${b.absen} absen`;
          const bar = (
            <>
              <span className={cx('text-[13px] font-semibold tabular-nums', value === undefined && 'text-soft')}>{value ?? '-'}</span>
              <span aria-hidden className="mt-1 w-full max-w-9 rounded-t bg-jade group-hover:bg-jade-deep" style={{ height: `${(value ?? 0) * 0.78}%` }} />
              <span role="presentation" className="pointer-events-none absolute bottom-full left-1/2 z-10 hidden -translate-x-1/2 rounded-lg bg-ink px-2.5 py-1.5 text-sm whitespace-nowrap text-white group-hover:block group-focus-visible:block">
                <strong>{name(b.key, true)}</strong><br />{detail}
              </span>
            </>
          );
          const cls = 'group relative flex h-full w-full flex-col items-center justify-end px-[1px] sm:px-1.5';
          return (
            <li key={b.key} className="min-w-0 flex-1">
              {onPick && typeof b.key === 'number' ? (
                <button type="button" aria-label={`${name(b.key, true)}: ${detail}`} onClick={() => onPick(b.key as number)} className={cls}>{bar}</button>
              ) : (
                <div tabIndex={0} aria-label={`${name(b.key, true)}: ${detail}`} role="img" className={cls}>{bar}</div>
              )}
            </li>
          );
        })}
      </ul>
      <div aria-hidden className="flex pt-1.5 text-[13px] text-soft">{buckets.map((b) => <span key={b.key} className="min-w-0 flex-1 text-center">{name(b.key)}</span>)}</div>
    </figure>
  );
}

function FollowUp({ klass, onOpenStudent }: { klass?: ClassId; onOpenStudent: (id: string) => void }) {
  const { db } = useStore();
  const list = needsFollowUp(db, klass);
  return (
    <Card>
      <h2 className="text-lg font-bold">{t('Perlu disapa', 'Worth a hello')}</h2>
      <p className="text-soft">{t('Absen di dua kelas terakhir atau lebih.', 'Missed the last two classes or more.')}</p>
      {list.length ? (
        <ul className="mt-2 divide-y divide-line">
          {list.map(({ student: s, missed }) => {
            const guardian = s.mother.phone ? s.mother : s.father;
            return (
              <li key={s.id} className="flex items-center gap-3 py-2">
                <button type="button" onClick={() => onOpenStudent(s.id)} className="min-h-11 min-w-0 flex-1 text-left">
                  <span className="block truncate font-semibold">{displayName(s)}</span>
                  <span className="text-sm text-soft">{t(`${missed} kali berturut-turut`, `${missed} in a row`)}, {CLASS_LABEL[s.klass]}</span>
                </button>
                {guardian.phone && (
                  <a className={buttonClass('quiet', 'px-3')} target="_blank" rel="noreferrer" aria-label={`WhatsApp ${guardian.name}`} href={waLink(guardian.phone, `Halo ${guardian.name}, kami dari Du Jing Ban. ${shortName(s)} sudah beberapa Minggu tidak hadir, semoga sehat selalu. Kami tunggu di kelas berikutnya, ya.`)}>
                    <MessageCircle size={18} className="text-jade" />
                  </a>
                )}
              </li>
            );
          })}
        </ul>
      ) : <p className="mt-3 font-medium">{t('Tidak ada saat ini.', 'No one right now.')}</p>}
    </Card>
  );
}

type SortKey = 'name' | 'hadir' | 'absen' | 'libur' | 'rate';
const DOT: Record<Attendance, string> = { hadir: 'bg-jade', absen: 'bg-paper border-2 border-coral-ink', libur: 'bg-marigold' };

function Totals({ rows, showClass, onOpenStudent }: { rows: RecapRow[]; showClass: boolean; onOpenStudent: (id: string) => void }) {
  const [sort, setSort] = useState<{ key: SortKey; desc: boolean }>({ key: 'rate', desc: true });
  if (!rows.length) return <Empty title={t('Belum ada murid di kelas ini', 'No students in this class yet')} />;
  const value = (r: RecapRow) => (sort.key === 'name' ? shortName(r.student).toLowerCase() : (r[sort.key] ?? -1));
  const sorted = [...rows].sort((a, b) => {
    const [x, y] = [value(a), value(b)];
    return (x < y ? -1 : x > y ? 1 : 0) * (sort.desc ? -1 : 1);
  });
  const head = (key: SortKey, label: string, className?: string) => (
    <th scope="col" aria-sort={sort.key === key ? (sort.desc ? 'descending' : 'ascending') : 'none'} className={className}>
      <button type="button" onClick={() => setSort({ key, desc: sort.key === key ? !sort.desc : key !== 'name' })} className={cx('inline-flex min-h-11 min-w-11 items-center gap-0.5 font-semibold', key !== 'name' && 'justify-end', sort.key === key ? 'text-ink' : 'text-soft')}>
        {label}{sort.key === key && (sort.desc ? <ArrowDown size={14} /> : <ArrowUp size={14} />)}
      </button>
    </th>
  );
  return (
    <Card className="!p-0">
      <table className="w-full text-[15px]">
        <thead className="border-b border-line text-sm">
          <tr className="[&>th]:px-1.5 sm:[&>th]:px-3">
            {head('name', t('Nama', 'Name'), 'text-left !pl-4')}
            {showClass && <th scope="col" className="hidden text-left font-semibold text-soft md:table-cell">{t('Kelas', 'Class')}</th>}
            <th scope="col" className="hidden text-left font-semibold text-soft lg:table-cell">{t('6 Minggu terakhir', 'Last 6 Sundays')}</th>
            {head('hadir', 'Hadir', 'text-right')}
            {head('absen', 'Absen', 'text-right')}
            {head('libur', 'Libur', 'hidden text-right sm:table-cell')}
            {head('rate', '%', 'text-right !pr-4')}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {sorted.map(({ student: s, hadir, absen, libur, rate, recent }) => (
            <tr key={s.id} className="[&>td]:px-1.5 sm:[&>td]:px-3">
              <td className="!pl-4"><button type="button" onClick={() => onOpenStudent(s.id)} className="min-h-12 rounded-lg text-left font-bold text-jade-deep underline-offset-4 hover:underline">{displayName(s)}</button></td>
              {showClass && <td className="hidden md:table-cell"><ClassPill klass={s.klass} /></td>}
              <td className="hidden lg:table-cell">
                <span className="flex gap-1.5">
                  {[...recent].reverse().map((r) => <span key={r.date} role="img" title={`${formatDay(r.date, getLang(), 'short')}: ${ATTENDANCE_LABEL[r.status]}`} aria-label={`${formatDay(r.date, getLang(), 'short')}: ${ATTENDANCE_LABEL[r.status]}`} className={cx('size-3.5 rounded-full', DOT[r.status])} />)}
                </span>
              </td>
              <td className="text-right tabular-nums">{hadir}</td>
              <td className="text-right tabular-nums">{absen}</td>
              <td className="hidden text-right tabular-nums sm:table-cell">{libur}</td>
              <td className="!pr-4 text-right font-bold tabular-nums">{percent(rate)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="hidden items-center gap-4 border-t border-line px-4 py-3 text-sm text-soft lg:flex">
        {(['hadir', 'absen', 'libur'] as const).map((k) => <span key={k} className="flex items-center gap-1.5"><span aria-hidden className={cx('size-3.5 rounded-full', DOT[k])} /> {ATTENDANCE_LABEL[k]}</span>)}
      </p>
    </Card>
  );
}
