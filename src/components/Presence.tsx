import { formatDay, toKey, today, addDays } from '../lib/dates';
import { t } from '../lib/i18n';
import { getLang, ONLINE_FOR, useStore } from '../services/data';
import { sessionStaffId } from '../services/scope';
import { cx } from './ui';

const lastSeenText = (at: number) => {
  const minutes = Math.floor((Date.now() - at) / 60_000);
  if (minutes < 1) return t('baru saja', 'just now');
  if (minutes < 60) return t(`${minutes} menit lalu`, `${minutes} min ago`);
  const d = new Date(at);
  const day = toKey(d);
  const time = d.toLocaleTimeString(getLang() === 'id' ? 'id-ID' : 'en-GB', { hour: '2-digit', minute: '2-digit' });
  if (day === today()) return t(`hari ini ${time}`, `today at ${time}`);
  if (day === addDays(today(), -1)) return t(`kemarin ${time}`, `yesterday at ${time}`);
  return formatDay(day, getLang(), day.slice(0, 4) === today().slice(0, 4) ? 'short' : 'medium');
};

const useLastSeen = (kind: 'staff' | 'parent', id: string) => {
  const { db, me, presence, session, offline } = useStore();
  const self = kind === 'staff' && id === (me ? me.id : sessionStaffId(db, session.role));
  const at = self ? Date.now() : presence[`${kind}|${id}`];
  return { at, online: at !== undefined && Date.now() - at < ONLINE_FOR && !(self && offline) };
};

/** "Online", or when this teacher or family last had the app open. */
export function Presence({ kind, id, className }: { kind: 'staff' | 'parent'; id: string; className?: string }) {
  const { at, online } = useLastSeen(kind, id);
  return (
    <span className={cx('inline-flex items-center gap-1.5 text-sm font-medium', online ? 'text-leaf-ink' : 'text-soft', className)}>
      <span aria-hidden className={cx('size-2.5 shrink-0 rounded-full', online ? 'bg-leaf' : 'border-2 border-soft/50')} />
      {online ? 'Online' : at === undefined ? t('Belum pernah masuk', 'Never signed in') : `Offline, ${t('terakhir', 'last seen')} ${lastSeenText(at)}`}
    </span>
  );
}
