import { ArrowRightLeft } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { displayName, shortName } from '../lib/format';
import { CLASS_LABEL, t } from '../lib/i18n';
import { data, useStore } from '../services/data';
import type { ClassId, Student } from '../types';
import { Avatar, Button, Empty, Modal } from './ui';

export const otherClass = (k: ClassId): ClassId => (k === 'kecil' ? 'besar' : 'kecil');

/** Nothing is lost by moving, so there is an undo instead of a question first. */
export const moveToClass = (students: Student[], klass: ClassId) => {
  const ids = students.map((s) => s.id);
  data.moveStudents(ids, klass);
  const who = students.length === 1 ? shortName(students[0]) : t(`${students.length} anak`, `${students.length} children`);
  toast(t(`${who} pindah ke ${CLASS_LABEL[klass]}`, `${who} moved to ${CLASS_LABEL[klass]}`), {
    duration: 8000,
    action: { label: t('Urungkan', 'Undo'), onClick: () => data.moveStudents(ids, otherClass(klass)) },
  });
};

/** For the new school year: move several children at once. */
export function MoveClass({ from, open, onClose }: { from: ClassId; open: boolean; onClose: () => void }) {
  return (
    <Modal open={open} onClose={onClose} title={t(`Pindah ke ${CLASS_LABEL[otherClass(from)]}`, `Move to ${CLASS_LABEL[otherClass(from)]}`)}>
      <Picker from={from} onClose={onClose} />
    </Modal>
  );
}

function Picker({ from, onClose }: { from: ClassId; onClose: () => void }) {
  const { db } = useStore();
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  const list = db.students.filter((s) => s.klass === from);
  const chosen = list.filter((s) => picked.has(s.id));
  const toggle = (id: string) => {
    const next = new Set(picked);
    if (!next.delete(id)) next.add(id);
    setPicked(next);
  };
  if (!list.length) return <Empty title={t(`Belum ada murid di ${CLASS_LABEL[from]}`, `No students in ${CLASS_LABEL[from]} yet`)} />;
  return (
    <>
      <p className="mb-2 text-soft">{t('Pilih anak yang pindah. Absen, poin, bintang dan lencananya ikut.', 'Choose who moves. Their attendance, points, stars and badges go with them.')}</p>
      <ul className="max-h-[50dvh] divide-y divide-line overflow-y-auto overscroll-contain rounded-2xl border border-line">
        {list.map((s) => (
          <li key={s.id}>
            <label className="flex min-h-14 cursor-pointer items-center gap-3 px-3 py-2">
              <input type="checkbox" checked={picked.has(s.id)} onChange={() => toggle(s.id)} className="size-5 shrink-0 accent-jade" />
              <Avatar name={s.nickname || s.name} klass={s.klass} size={36} />
              <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{displayName(s)}</span>{s.grade && <span className="block text-sm text-soft">{s.grade}</span>}</span>
            </label>
          </li>
        ))}
      </ul>
      <Button className="mt-4 w-full" disabled={!chosen.length} onClick={() => { moveToClass(chosen, otherClass(from)); onClose(); }}>
        <ArrowRightLeft size={18} /> {chosen.length ? t(`Pindahkan ${chosen.length} anak`, `Move ${chosen.length} ${chosen.length === 1 ? 'child' : 'children'}`) : t('Pilih anak dulu', 'Choose children first')}
      </Button>
    </>
  );
}
