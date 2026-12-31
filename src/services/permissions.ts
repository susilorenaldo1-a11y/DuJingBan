import type { Role } from '../types';

export type Action =
  | 'agenda.edit'
  | 'task.manage'
  | 'task.move'
  | 'attendance.edit'
  | 'staff.attendance'
  | 'student.view'
  | 'student.edit'
  | 'student.score'
  | 'star.award'
  | 'badge.award'
  | 'badge.catalog'
  | 'note.write'
  | 'note.publish'
  | 'evaluation.manage'
  | 'prospect.manage'
  | 'kas.manage'
  | 'parent.preview'
  | 'access.manage'
  | 'announcement.manage'
  | 'message.send';

const STAFF: Action[] = ['task.move', 'attendance.edit', 'staff.attendance', 'student.view', 'student.score', 'star.award', 'badge.award', 'note.write'];

const GRANTS: Record<Role, ReadonlySet<Action>> = {
  head: new Set<Action>([
    ...STAFF,
    'agenda.edit',
    'task.manage',
    'student.edit',
    'badge.catalog',
    'note.publish',
    'evaluation.manage',
    'prospect.manage',
    'kas.manage',
    'parent.preview',
    'access.manage',
    'announcement.manage',
  ]),
  mc: new Set(STAFF),
  fumc: new Set(STAFF),
  parent: new Set<Action>(['message.send']),
};

export const can = (role: Role, action: Action): boolean => GRANTS[role].has(action);
