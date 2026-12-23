import { ListPlus, Plus } from 'lucide-react';
import { useState } from 'react';
import { TaskBoard } from '../components/TaskBoard';
import { TaskForm, TaskSheet } from '../components/TaskSheet';
import { Button, FilterChip, Modal, PageTitle } from '../components/ui';
import { formatDay } from '../lib/dates';
import { t } from '../lib/i18n';
import { data, getLang, useStore } from '../services/data';
import { can } from '../services/permissions';
import { activeSunday } from '../services/scope';
import type { DayKey } from '../types';

export function Board({ focus }: { focus?: DayKey }) {
  const { db, session } = useStore();
  const [mine, setMine] = useState(session.role !== 'head');
  const active = activeSunday(db).date;
  const [date, setDate] = useState<DayKey | undefined>(focus ?? active);
  const [open, setOpen] = useState<string>();
  const [adding, setAdding] = useState(false);
  const manage = can(session.role, 'task.manage');

  const tasks = db.tasks
    .filter((x) => (!date || x.sunday === date) && (!mine || x.role === session.role))
    .sort((a, b) => b.sunday.localeCompare(a.sunday));
  const shown = date ?? active;
  const empty = date && !db.tasks.some((x) => x.sunday === date);

  return (
    <>
      <PageTitle title={t('Papan tugas', 'Task board')} hint={t(`Persiapan ${formatDay(shown, 'id', 'long')}`, `Getting ready for ${formatDay(shown, 'en', 'long')}`)}>
        {manage && <Button onClick={() => setAdding(true)}><Plus size={18} /> {t('Tugas baru', 'New task')}</Button>}
      </PageTitle>
      <div className="scroll-row -mx-4 mb-4 flex gap-2 px-4 py-1 sm:mx-0 sm:px-0">
        <FilterChip active={!mine && !date} onClick={() => { setMine(false); setDate(undefined); }}>All Tasks</FilterChip>
        <FilterChip active={mine} onClick={() => setMine(!mine)}>My Role</FilterChip>
        <FilterChip active={date === active} onClick={() => setDate(date === active ? undefined : active)}>This Sunday</FilterChip>
        {date && date !== active && <FilterChip active onClick={() => setDate(undefined)}>{formatDay(date, getLang(), 'short')} ×</FilterChip>}
      </div>
      {empty && manage && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-marigold-wash p-4">
          <p className="font-medium text-marigold-ink">{t('Minggu ini belum punya tugas.', 'This Sunday has no tasks yet.')}</p>
          <Button onClick={() => data.addStandardTasks(date)}><ListPlus size={18} /> {t('Isi tugas MC dan Fu MC', 'Add the MC and Fu MC tasks')}</Button>
        </div>
      )}
      <TaskBoard tasks={tasks} onOpen={setOpen} />
      <TaskSheet taskId={open} onClose={() => setOpen(undefined)} />
      <Modal open={adding} onClose={() => setAdding(false)} title={t('Tugas baru', 'New task')}>
        <TaskForm sunday={shown} onDone={() => setAdding(false)} />
      </Modal>
    </>
  );
}
