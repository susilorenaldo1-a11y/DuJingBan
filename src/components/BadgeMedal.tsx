import { BookOpen, CalendarCheck, Clock, Heart, Lock, Music, NotebookPen, PiggyBank, Trophy, Users, type LucideIcon } from 'lucide-react';
import type { Badge, BadgeIcon, BadgeTone } from '../types';

export const BADGE_ICONS: Record<BadgeIcon, LucideIcon> = {
  heart: Heart,
  calendar: CalendarCheck,
  clock: Clock,
  notebook: NotebookPen,
  users: Users,
  trophy: Trophy,
  piggy: PiggyBank,
  book: BookOpen,
  music: Music,
};

export const BADGE_TONES: BadgeTone[] = ['jade', 'marigold', 'coral', 'sky', 'plum', 'leaf', 'rose'];

/** Twelve overlapping petals, like a marigold from an offering tray. */
const PETALS = Array.from({ length: 12 }, (_, i) => {
  const a = (i / 12) * Math.PI * 2;
  return { x: 50 + Math.cos(a) * 35, y: 50 + Math.sin(a) * 35 };
});

export function BadgeMedal({ badge, size = 72, locked = false }: { badge: Pick<Badge, 'tone' | 'icon'>; size?: number; locked?: boolean }) {
  const Icon = BADGE_ICONS[badge.icon];
  const color = `var(--color-${badge.tone})`;
  return (
    <span aria-hidden className="relative inline-grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100" width={size} height={size} className="absolute inset-0">
        <g fill={locked ? 'var(--color-sunk)' : color} stroke={locked ? 'var(--color-line)' : 'none'} strokeWidth="2">
          {PETALS.map((p, i) => (
            <circle key={i} cx={p.x} cy={p.y} r="13" />
          ))}
          <circle cx="50" cy="50" r="38" stroke="none" />
        </g>
        <circle cx="50" cy="50" r="31" fill={locked ? 'var(--color-canvas)' : `var(--color-${badge.tone}-wash)`} />
      </svg>
      <Icon
        size={size * 0.34}
        strokeWidth={2.2}
        className="relative"
        style={{ color: locked ? '#a39d92' : `var(--color-${badge.tone === 'jade' ? 'jade-deep' : `${badge.tone}-ink`})` }}
      />
      {locked && (
        <span className="absolute right-0 bottom-0 grid size-6 place-items-center rounded-full border border-line bg-paper text-soft">
          <Lock size={12} />
        </span>
      )}
    </span>
  );
}
