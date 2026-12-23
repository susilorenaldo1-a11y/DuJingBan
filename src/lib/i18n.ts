import { getLang } from '../services/data';
import type { Attendance, ClassId, ProspectStatus, Role, ScoreKey, StaffAttendance, SundayStatus, TaskStatus } from '../types';

/** Picks the Indonesian or English text. The root re-renders when the language changes. */
export const t = (id: string, en: string) => (getLang() === 'id' ? id : en);

/** The sheet's own terms stay as they are in both languages. */
export const CLASS_LABEL: Record<ClassId, string> = { kecil: 'Du Jing Kecil', besar: 'Du Jing Besar' };
export const ATTENDANCE_LABEL: Record<Attendance | StaffAttendance, string> = { hadir: 'Hadir', izin: 'Izin', absen: 'Absen', libur: 'Libur' };
export const TASK_LABEL: Record<TaskStatus, string> = { todo: 'To Do', doing: 'In Progress', done: 'Done' };
export const ROLE_BADGE: Record<Role, string> = { head: 'Head', mc: 'MC', fumc: 'Fu MC', parent: 'Orang Tua' };

export const roleLabel = (r: Role) =>
  ({ head: t('Ketua', 'Head'), mc: 'MC', fumc: 'Fu MC', parent: t('Orang Tua', 'Parent') })[r];

export const SCORE_LABEL: Record<ScoreKey, string> = {
  kehadiran: 'Kehadiran',
  tingkahLaku: 'Tingkah Laku',
  kesopanan: 'Kesopanan',
  tepatWaktu: 'Tepat Waktu',
  catatanRapi: 'Catatan Rapi',
  kuis: 'Kuis',
  poinTambahan: 'Poin Tambahan',
};

export const sundayStatusLabel = (s: SundayStatus) =>
  ({
    upcoming: t('Akan datang', 'Upcoming'),
    completed: t('Selesai', 'Completed'),
    special: t('Acara khusus', 'Special Event'),
    holiday: t('Libur', 'Holiday'),
  })[s];

export const prospectLabel = (s: ProspectStatus) =>
  ({
    'no-number': t('Tidak ada nomornya', 'No number'),
    contacted: t('Kontak 1x', 'Contacted once'),
    interested: t('Mau ikut kelas', 'Wants to join'),
    declined: t('Tidak mau ikut kelas', 'Declined'),
    joined: t('Sudah ikut kelas', 'Joined'),
  })[s];
