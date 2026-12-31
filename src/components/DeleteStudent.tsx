import { toast } from 'sonner';
import { displayName } from '../lib/format';
import { t } from '../lib/i18n';
import { data } from '../services/data';
import type { Student } from '../types';
import { ConfirmModal } from './ui';

export function DeleteStudent({ student, open, onClose, onDeleted }: { student?: Student; open: boolean; onClose: () => void; onDeleted?: () => void }) {
  const name = student ? displayName(student) : '';
  return (
    <ConfirmModal
      open={open}
      onClose={onClose}
      title={t(`Hapus ${name}?`, `Delete ${name}?`)}
      body={t('Absen, poin, bintang dan lencananya juga terhapus dan tidak bisa dikembalikan.', 'Their attendance, points, stars and badges are deleted too. This cannot be undone.')}
      action={t('Hapus murid', 'Delete student')}
      onConfirm={() => {
        if (!student) return;
        onDeleted?.();
        data.deleteStudent(student.id);
        toast(t(`${name} dihapus`, `${name} deleted`));
      }}
    />
  );
}
