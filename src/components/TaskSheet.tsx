import { Plus, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { formatDay } from '../lib/dates';
import { ROLE_BADGE, TASK_LABEL, t } from '../lib/i18n';
import { data, getLang, useStore } from '../services/data';
import { can } from '../services/permissions';
import type { DayKey, StaffRole, Task, TaskStatus } from '../types';
import { ROLE_TONE } from './TaskBoard';
import { Button, Field, IconButton, Input, Modal, Pill, Segmented, Select, Textarea } from './ui';

/** Anyone on the team can tick and add notes; the Head can also change the task itself. */
export function TaskSheet({ taskId, onClose }: { taskId?: string; onClose: () => void }) {
  const { db, session } = useStore();
  const [lastId, setLastId] = useState(taskId);
  if (taskId && taskId !== lastId) setLastId(taskId);
  const task = db.tasks.find((x) => x.id === lastId);
  const manage = can(session.role, 'task.manage');
  return (
    <Modal open={Boolean(taskId && task)} onClose={onClose} title={task?.title ?? ''}>
      {task && (
        <div key={task.id} className="space-y-4">
          <p className="flex flex-wrap items-center gap-2 text-soft">
            <Pill tone={ROLE_TONE[task.role]}>{ROLE_BADGE[task.role]}</Pill>
            {formatDay(task.sunday, getLang(), 'long')}
          </p>
          <Segmented<TaskStatus>
            label="Status"
            value={task.status}
            onChange={(s) => data.moveTask(task.id, s)}
            options={(['todo', 'doing', 'done'] as const).map((value) => ({ value, label: TASK_LABEL[value] }))}
          />
          {task.checklist.length > 0 && (
            <ul className="divide-y divide-line rounded-2xl border border-line">
              {task.checklist.map((c, i) => (
                <li key={i}>
                  <label className="flex min-h-12 items-center gap-3 px-3 font-medium">
                    <input type="checkbox" checked={c.done} onChange={() => data.toggleCheck(task.id, i)} className="size-5 accent-jade" />
                    <span className={c.done ? 'text-soft line-through' : ''}>{c.text}</span>
                  </label>
                </li>
              ))}
            </ul>
          )}
          {manage ? (
            <TaskForm task={task} sunday={task.sunday} onDone={onClose} />
          ) : (
            <Field label={t('Catatan', 'Notes')}>
              <Textarea value={task.notes} onChange={(e) => data.setTaskNotes(task.id, e.target.value)} />
            </Field>
          )}
        </div>
      )}
    </Modal>
  );
}

export function TaskForm({ task, sunday, onDone }: { task?: Task; sunday: DayKey; onDone: () => void }) {
  const { db } = useStore();
  const [role, setRole] = useState<StaffRole>(task?.role ?? 'mc');
  const [date, setDate] = useState(task?.sunday ?? sunday);
  const rostered = (r: StaffRole, d: DayKey) => {
    const s = db.sundays.find((x) => x.date === d);
    return (r === 'mc' ? s?.mcId : r === 'fumc' ? s?.fuMcId : db.staff[0]?.id) ?? '';
  };
  const [assignee, setAssignee] = useState(task ? (task.assigneeId ?? '') : rostered(role, date));
  const [items, setItems] = useState(task?.checklist ?? []);

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    data.saveTask({
      id: task?.id,
      title: String(f.get('title')).trim(),
      role,
      sunday: date,
      assigneeId: assignee || undefined,
      status: task?.status ?? 'todo',
      notes: String(f.get('notes')).trim(),
      checklist: items.filter((c) => c.text.trim()).map((c, i) => ({ text: c.text.trim(), done: task?.checklist[i]?.text === c.text ? task.checklist[i].done : c.done })),
    });
    onDone();
  };

  return (
    <form onSubmit={submit} className="space-y-3">
      <Field label={t('Nama tugas', 'Task title')}><Input name="title" required defaultValue={task?.title} /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label={t('Peran', 'Role')}>
          <Select value={role} onChange={(e) => { const r = e.target.value as StaffRole; setRole(r); setAssignee(rostered(r, date)); }}>
            {(['head', 'mc', 'fumc'] as const).map((r) => <option key={r} value={r}>{ROLE_BADGE[r]}</option>)}
          </Select>
        </Field>
        <Field label={t('Petugas', 'Assignee')}>
          <Select value={assignee} onChange={(e) => setAssignee(e.target.value)}>
            <option value="">{t('Belum ada', 'Unassigned')}</option>
            {db.staff.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </Select>
        </Field>
      </div>
      <Field label={t('Hari Minggu', 'Sunday')}>
        <Select value={date} onChange={(e) => { setDate(e.target.value); setAssignee(rostered(role, e.target.value)); }}>
          {db.sundays.map((s) => <option key={s.date} value={s.date}>{formatDay(s.date, getLang())}{s.event ? `, ${s.event}` : ''}</option>)}
        </Select>
      </Field>
      <fieldset>
        <legend className="mb-1 text-sm font-semibold text-soft">Checklist</legend>
        <div className="space-y-2">
          {items.map((c, i) => (
            <div key={i} className="flex gap-1">
              <Input aria-label={`Checklist ${i + 1}`} value={c.text} onChange={(e) => setItems(items.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)))} />
              <IconButton label={t('Hapus baris', 'Remove line')} onClick={() => setItems(items.filter((_, j) => j !== i))}><Trash2 size={17} /></IconButton>
            </div>
          ))}
          <Button variant="ghost" onClick={() => setItems([...items, { text: '', done: false }])}><Plus size={17} /> {t('Tambah baris', 'Add line')}</Button>
        </div>
      </fieldset>
      <Field label={t('Catatan', 'Notes')}><Textarea name="notes" defaultValue={task?.notes} rows={2} /></Field>
      <div className="flex gap-2 pt-1">
        {task && <Button variant="danger" onClick={() => { onDone(); data.deleteTask(task.id); }}><Trash2 size={17} /> {t('Hapus', 'Delete')}</Button>}
        <Button type="submit" className="flex-1">{t('Simpan tugas', 'Save task')}</Button>
      </div>
    </form>
  );
}
