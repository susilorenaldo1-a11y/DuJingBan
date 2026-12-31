import { Minus, Plus } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { displayName, shortName } from '../lib/format';
import { t } from '../lib/i18n';
import { data, useStore } from '../services/data';
import { ticketLevel, type TicketLevel } from '../services/scope';
import type { ClassId, Student } from '../types';
import { Avatar, Button, Card, cx, Empty, Field, IconButton, Input, Modal, Segmented } from './ui';

type ClassFilter = ClassId | 'all';
type Order = 'name' | 'most';

const LEVEL: Record<TicketLevel, string> = {
  none: 'bg-sunk text-soft',
  low: 'bg-coral-wash text-coral-ink',
  some: 'bg-marigold-wash text-marigold-ink',
  good: 'bg-leaf-wash text-leaf-ink',
  top: 'bg-jade text-white',
};

const byName = (a: Student, b: Student) => shortName(a).localeCompare(shortName(b), 'id');

const ClassTabs = ({ value, onChange }: { value: ClassFilter; onChange: (v: ClassFilter) => void }) => (
  <Segmented
    label={t('Pilih kelas', 'Choose class')}
    value={value}
    onChange={onChange}
    options={[{ value: 'all', label: t('Semua', 'All') }, { value: 'kecil', label: 'Kecil' }, { value: 'besar', label: 'Besar' }]}
  />
);

export function TicketRecap({ onOpenStudent }: { onOpenStudent: (id: string) => void }) {
  const { db } = useStore();
  const [klass, setKlass] = useState<ClassFilter>('all');
  const [order, setOrder] = useState<Order>('name');
  // "Most" is ranked when it is chosen, so rows do not move away under a finger that is adding tickets.
  const [rank, setRank] = useState<Record<string, number>>({});

  const list = db.students
    .filter((s) => klass === 'all' || s.klass === klass)
    .sort((a, b) => (order === 'most' ? (rank[b.id] ?? 0) - (rank[a.id] ?? 0) : 0) || byName(a, b));
  const most = Math.max(0, ...db.students.map((s) => s.tickets));
  const groups = [
    { gender: 'L', label: t('Laki-laki', 'Boys') },
    { gender: 'P', label: t('Perempuan', 'Girls') },
  ].map((g) => ({ ...g, students: list.filter((s) => s.gender === g.gender) }));

  const chooseOrder = (next: Order) => {
    if (next === 'most') setRank(Object.fromEntries(db.students.map((s) => [s.id, s.tickets])));
    setOrder(next);
  };

  return (
    <>
      <div className="mb-5 grid gap-3 md:grid-cols-2">
        <ClassTabs value={klass} onChange={setKlass} />
        <Segmented
          label={t('Urutkan', 'Sort')}
          value={order}
          onChange={chooseOrder}
          options={[{ value: 'name', label: t('Urut nama', 'By name') }, { value: 'most', label: t('Terbanyak', 'Most tickets') }]}
        />
      </div>
      {!list.length && <Empty title={t('Belum ada murid di kelas ini', 'No students in this class yet')} />}
      <div className="grid items-start gap-5 md:grid-cols-2">
        {groups.filter((g) => g.students.length).map((g) => (
          <Card key={g.gender} className="!p-0">
            <div className="flex items-baseline justify-between gap-3 border-b border-line px-4 py-3">
              <h2 className="text-lg font-bold">{g.label}</h2>
              <p className="text-soft tabular-nums">{t(`${g.students.reduce((n, s) => n + s.tickets, 0)} tiket`, `${g.students.reduce((n, s) => n + s.tickets, 0)} tickets`)}</p>
            </div>
            <ul className="divide-y divide-line">
              {g.students.map((s) => (
                <li key={s.id} className="flex items-center gap-2 py-1.5 pr-2 pl-4">
                  <button type="button" onClick={() => onOpenStudent(s.id)} className="min-h-11 min-w-0 flex-1 rounded-lg text-left font-bold break-words text-jade-deep underline-offset-4 hover:underline">{displayName(s)}</button>
                  <IconButton label={t(`Kurangi tiket ${shortName(s)}`, `Remove a ticket from ${shortName(s)}`)} disabled={s.tickets <= 0} className="disabled:opacity-40" onClick={() => data.addTickets([s.id], -1)}><Minus size={18} /></IconButton>
                  <TicketCount student={s} level={ticketLevel(s.tickets, most)} />
                  <IconButton label={t(`Tambah tiket ${shortName(s)}`, `Add a ticket for ${shortName(s)}`)} onClick={() => data.addTickets([s.id], 1)}><Plus size={18} /></IconButton>
                </li>
              ))}
            </ul>
          </Card>
        ))}
      </div>
      {list.length > 0 && <p className="mt-4 text-soft">{t('Ketuk angkanya untuk mengetik jumlah langsung. Warna membandingkan dengan anak yang tiketnya terbanyak: merah sedikit, hijau banyak.', 'Tap a number to type the total. Colours compare with the child who has the most: red is few, green is many.')}</p>}
    </>
  );
}

/** Shows the total and lets it be typed. Saved on Enter or when leaving the box; Escape or an empty box keeps the old total. */
function TicketCount({ student, level }: { student: Student; level: TicketLevel }) {
  const [draft, setDraft] = useState<string>();
  const save = (text: string) => {
    setDraft(undefined);
    const next = Number(text);
    if (!text || next === student.tickets) return;
    const before = student.tickets;
    data.setTickets(student.id, next);
    toast(t(`Tiket ${shortName(student)}: ${before} menjadi ${next}`, `${shortName(student)}'s tickets: ${before} to ${next}`), {
      action: { label: t('Urungkan', 'Undo'), onClick: () => data.setTickets(student.id, before) },
    });
  };
  return (
    <input
      inputMode="numeric"
      autoComplete="off"
      aria-label={t(`Jumlah tiket ${shortName(student)}`, `${shortName(student)}'s ticket total`)}
      value={draft ?? student.tickets}
      onFocus={(e) => { setDraft(String(student.tickets)); e.currentTarget.select(); }}
      onChange={(e) => setDraft(e.target.value.replace(/\D/g, '').slice(0, 4))}
      onBlur={() => draft !== undefined && save(draft)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur();
        if (e.key === 'Escape') setDraft(undefined);
      }}
      className={cx('h-11 w-14 shrink-0 rounded-xl text-center text-lg font-bold tabular-nums', LEVEL[level])}
    />
  );
}

export function AddTickets({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal open={open} onClose={onClose} title={t('Tambah tiket', 'Add tickets')}>
      <AddForm onClose={onClose} />
    </Modal>
  );
}

function AddForm({ onClose }: { onClose: () => void }) {
  const { db } = useStore();
  const [klass, setKlass] = useState<ClassFilter>('all');
  const [picked, setPicked] = useState<string[]>([]);
  const [amount, setAmount] = useState('1');
  const list = db.students.filter((s) => klass === 'all' || s.klass === klass).sort(byName);
  const all = list.length > 0 && list.every((s) => picked.includes(s.id));
  const n = Number(amount);

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (!n || !picked.length) return;
        data.addTickets(picked, n);
        toast(t(`+${n} tiket untuk ${picked.length} anak`, `+${n} tickets for ${picked.length} children`), {
          action: { label: t('Urungkan', 'Undo'), onClick: () => data.addTickets(picked, -n) },
        });
        onClose();
      }}
    >
      <Field label={t('Jumlah tiket untuk setiap anak', 'Tickets for each child')}>
        <Input inputMode="numeric" autoComplete="off" value={amount} onChange={(e) => setAmount(e.target.value.replace(/\D/g, '').slice(0, 3))} />
      </Field>
      <ClassTabs value={klass} onChange={setKlass} />
      <div className="flex items-center justify-between gap-3">
        <p className="font-medium tabular-nums">{t(`${picked.length} anak dipilih`, `${picked.length} children chosen`)}</p>
        <Button variant="ghost" onClick={() => setPicked(all ? picked.filter((id) => !list.some((s) => s.id === id)) : [...new Set([...picked, ...list.map((s) => s.id)])])}>{all ? t('Batal pilih semua', 'Clear all') : t('Pilih semua', 'Choose all')}</Button>
      </div>
      <ul className="max-h-[40dvh] divide-y divide-line overflow-y-auto overscroll-contain rounded-2xl border border-line">
        {list.map((s) => (
          <li key={s.id}>
            <label className="flex min-h-12 cursor-pointer items-center gap-3 px-3 py-1.5">
              <input type="checkbox" checked={picked.includes(s.id)} onChange={(e) => setPicked(e.target.checked ? [...picked, s.id] : picked.filter((id) => id !== s.id))} className="size-5 shrink-0 accent-jade" />
              <Avatar name={s.nickname || s.name} klass={s.klass} size={34} />
              <span className="min-w-0 flex-1 font-semibold break-words">{displayName(s)}</span>
              <span className="text-soft tabular-nums">{s.tickets}</span>
            </label>
          </li>
        ))}
      </ul>
      <Button type="submit" className="w-full" disabled={!n || !picked.length}>{n > 0 && picked.length ? t(`Tambah ${n} tiket untuk ${picked.length} anak`, `Add ${n} tickets for ${picked.length} children`) : t('Tambah tiket', 'Add tickets')}</Button>
    </form>
  );
}
