import { Popover } from '@base-ui/react/popover';
import { Star } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { shortName } from '../lib/format';
import { t } from '../lib/i18n';
import { data, useStore } from '../services/data';
import type { Student } from '../types';
import { Button, buttonClass, Input } from './ui';

export const giveStar = (student: Student, reason: string) => {
  const id = data.awardStar(student.id, reason);
  toast(t(`+1 bintang untuk ${shortName(student)}`, `+1 star for ${shortName(student)}`), {
    description: reason,
    icon: <Star size={18} className="fill-marigold text-marigold" />,
    action: { label: t('Urungkan', 'Undo'), onClick: () => data.removeStar(id) },
  });
};

/** Two taps: open, then pick the reason. */
export function StarButton({ student, count, wide }: { student: Student; count: number; wide?: boolean }) {
  const { db } = useStore();
  const [open, setOpen] = useState(false);
  const [custom, setCustom] = useState('');

  const award = (reason: string) => {
    giveStar(student, reason);
    setCustom('');
    setOpen(false);
  };

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger
        className={buttonClass('star', wide ? 'w-full' : 'px-3')}
        aria-label={t(`Beri bintang untuk ${shortName(student)}, sekarang ${count}`, `Give ${shortName(student)} a star, now ${count}`)}
      >
        <Star size={18} className="fill-marigold text-marigold" />
        <span className="tabular-nums">{wide ? t('Beri +1 bintang', 'Give +1 star') : count}</span>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner sideOffset={8} collisionPadding={12} className="z-[80]">
          <Popover.Popup className="popover w-72 rounded-2xl border border-line bg-paper p-2 shadow-lift outline-none">
            <Popover.Title className="px-2 py-1.5 text-sm font-semibold text-soft">
              {t(`Bintang untuk ${shortName(student)} karena…`, `A star for ${shortName(student)} for…`)}
            </Popover.Title>
            {db.starReasons.map((r) => (
              <button key={r} type="button" onClick={() => award(r)} className="press block min-h-11 w-full rounded-xl px-3 text-left font-medium hover:bg-marigold-wash">
                {r}
              </button>
            ))}
            <form
              className="mt-1 flex gap-2 border-t border-line p-2 pt-3"
              onSubmit={(e) => {
                e.preventDefault();
                if (custom.trim()) award(custom.trim());
              }}
            >
              <Input value={custom} onChange={(e) => setCustom(e.target.value)} placeholder={t('Alasan lain', 'Another reason')} aria-label={t('Alasan lain', 'Another reason')} />
              <Button type="submit" disabled={!custom.trim()}>+1</Button>
            </form>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
