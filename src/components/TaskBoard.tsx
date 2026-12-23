import { DndContext, DragOverlay, KeyboardSensor, MouseSensor, TouchSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { ArrowRight, Check, ListChecks, RotateCcw } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { formatDay } from '../lib/dates';
import { ROLE_BADGE, TASK_LABEL, t } from '../lib/i18n';
import { data, getLang, useStore } from '../services/data';
import type { StaffRole, Task, TaskStatus } from '../types';
import { cx, Pill, type Tone } from './ui';

const COLUMNS: TaskStatus[] = ['todo', 'doing', 'done'];
const NEXT: Record<TaskStatus, TaskStatus> = { todo: 'doing', doing: 'done', done: 'todo' };
const DOT: Record<TaskStatus, string> = { todo: 'bg-coral', doing: 'bg-marigold', done: 'bg-jade' };
export const ROLE_TONE: Record<StaffRole, Tone> = { head: 'plum', mc: 'sky', fumc: 'leaf' };

const nextLabel = (s: TaskStatus) => ({ todo: t('Mulai', 'Start'), doing: t('Selesai', 'Done'), done: t('Buka lagi', 'Reopen') })[s];

export function TaskBoard({ tasks, onOpen }: { tasks: Task[]; onOpen: (id: string) => void }) {
  const [dragging, setDragging] = useState<string>();
  const [dropped, setDropped] = useState<string>();
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    // A short hold, so a swipe still scrolls the page.
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 8 } }),
    useSensor(KeyboardSensor),
  );
  const active = tasks.find((x) => x.id === dragging);

  const end = ({ active: a, over }: DragEndEvent) => {
    setDragging(undefined);
    const task = tasks.find((x) => x.id === a.id);
    const to = over?.id as TaskStatus | undefined;
    if (task && to && to !== task.status) data.moveTask(task.id, to);
  };

  return (
    <DndContext
      sensors={sensors}
      onDragStart={({ active: a }) => { setDragging(String(a.id)); setDropped(String(a.id)); }}
      onDragEnd={end}
      onDragCancel={() => setDragging(undefined)}
    >
      <div className="grid items-start gap-4 md:grid-cols-3">
        {COLUMNS.map((status) => (
          <Column key={status} status={status} count={tasks.filter((x) => x.status === status).length}>
            {tasks.filter((x) => x.status === status).map((task) => (
              <DraggableCard key={task.id} task={task} still={dropped === task.id} onOpen={onOpen} onMove={() => setDropped(undefined)} />
            ))}
          </Column>
        ))}
      </div>
      {createPortal(
        <DragOverlay dropAnimation={{ duration: 200, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' }}>
          {active && <div className="rotate-[1.5deg] rounded-2xl shadow-lift"><CardBody task={active} /></div>}
        </DragOverlay>,
        document.body,
      )}
    </DndContext>
  );
}

function Column({ status, count, children }: { status: TaskStatus; count: number; children: React.ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id: status });
  return (
    <section ref={setNodeRef} aria-label={TASK_LABEL[status]} className={cx('rounded-3xl p-3 transition-colors duration-150 md:min-h-64', isOver ? 'bg-jade-wash' : 'bg-sunk')}>
      <h2 className="mb-2.5 flex items-center gap-2 px-1.5 font-bold">
        <span className={cx('size-2.5 rounded-full', DOT[status])} />
        {TASK_LABEL[status]}
        <span className="font-medium text-soft tabular-nums">{count}</span>
      </h2>
      <div className="space-y-2.5">
        {children}
        {!count && (
          <p className="rounded-2xl border border-dashed border-[#d5cfc4] px-3 py-5 text-center text-soft">
            {{ todo: t('Semua sudah mulai dikerjakan.', 'Everything has been started.'), doing: t('Belum ada yang dikerjakan.', 'Nothing in progress.'), done: t('Tugas selesai muncul di sini.', 'Finished tasks land here.') }[status]}
          </p>
        )}
      </div>
    </section>
  );
}

function DraggableCard({ task, still, onOpen, onMove }: { task: Task; still: boolean; onOpen: (id: string) => void; onMove: () => void }) {
  const { setNodeRef, listeners, attributes, isDragging } = useDraggable({ id: task.id });
  const reduce = useReducedMotion();
  return (
    <motion.div
      ref={setNodeRef}
      layoutId={task.id}
      transition={still || reduce ? { duration: 0 } : { type: 'spring', duration: 0.28, bounce: 0.12 }}
      {...listeners}
      {...attributes}
      aria-label={t(`${task.title}. Tekan spasi untuk memindahkan.`, `${task.title}. Press space to move.`)}
      className={cx('cursor-grab rounded-2xl active:cursor-grabbing', isDragging && 'opacity-35')}
    >
      <CardBody task={task} onOpen={() => onOpen(task.id)} onMove={() => { onMove(); data.moveTask(task.id, NEXT[task.status]); }} />
    </motion.div>
  );
}

export function CardBody({ task, onOpen, onMove }: { task: Task; onOpen?: () => void; onMove?: () => void }) {
  const { db, session } = useStore();
  const assignee = db.staff.find((s) => s.id === task.assigneeId);
  const done = task.checklist.filter((c) => c.done).length;
  const mine = task.role === session.role && session.role !== 'head';
  const Icon = { todo: ArrowRight, doing: Check, done: RotateCcw }[task.status];
  // Keys pressed on inner buttons must not start a keyboard drag.
  const stop = (e: React.KeyboardEvent) => e.stopPropagation();
  return (
    <article className={cx('flex items-end gap-2 rounded-2xl border bg-paper p-3 shadow-card', mine ? 'border-jade' : 'border-line')}>
      <button type="button" onClick={onOpen} onKeyDown={stop} className="min-h-11 min-w-0 flex-1 self-stretch rounded-lg text-left">
        <span className={cx('block text-[17px] leading-snug font-bold', task.status === 'done' && 'text-soft')}>{task.title}</span>
        <span className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-soft">
          <Pill tone={ROLE_TONE[task.role]}>{ROLE_BADGE[task.role]}</Pill>
          <span>{assignee?.name ?? t('Belum ada petugas', 'Unassigned')}</span>
          <span>{formatDay(task.sunday, getLang(), 'short')}</span>
          {task.checklist.length > 0 && <span className="flex items-center gap-1 tabular-nums"><ListChecks size={15} /> {done}/{task.checklist.length}</span>}
        </span>
        {task.notes && <span className="mt-1.5 line-clamp-2 block text-sm text-soft">{task.notes}</span>}
      </button>
      <button type="button" onClick={onMove} onKeyDown={stop} className={cx('press inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl px-3 text-[15px] font-semibold', task.status === 'done' ? 'text-soft hover:bg-sunk' : 'bg-jade-wash text-jade-deep hover:bg-[#d2e6e0]')}>
        <Icon size={17} /> {nextLabel(task.status)}
      </button>
    </article>
  );
}
