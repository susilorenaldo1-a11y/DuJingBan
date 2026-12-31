import type { ReactNode } from 'react';
import type { Badge, BadgeIcon, BadgeTone } from '../types';

/**
 * Badges for children: a little character on a flower. Earned ones are awake and sparkle,
 * the ones still to earn are asleep. Everything is drawn here, so any colour goes with any character.
 */

export const BADGE_TONES: BadgeTone[] = ['jade', 'marigold', 'coral', 'sky', 'plum', 'leaf', 'rose'];

const INK = '#40302b';
const line = { stroke: INK, strokeWidth: 2.6, strokeLinejoin: 'round', strokeLinecap: 'round' } as const;

function Face({ x = 50, y = 50, gap = 7, asleep }: { x?: number; y?: number; gap?: number; asleep: boolean }) {
  return (
    <g>
      <ellipse cx={x - gap - 4} cy={y + 5} rx="3" ry="2.1" fill="#ff8f8f" opacity="0.75" />
      <ellipse cx={x + gap + 4} cy={y + 5} rx="3" ry="2.1" fill="#ff8f8f" opacity="0.75" />
      {[x - gap, x + gap].map((cx) =>
        asleep ? (
          <path key={cx} d={`M${cx - 3} ${y} q3 3 6 0`} fill="none" {...line} strokeWidth="2.2" />
        ) : (
          <g key={cx}>
            <ellipse cx={cx} cy={y} rx="2.7" ry="3.3" fill={INK} />
            <circle cx={cx + 0.9} cy={y - 1.3} r="1" fill="#fff" />
          </g>
        ),
      )}
      {asleep ? <circle cx={x} cy={y + 6} r="1.6" fill={INK} /> : <path d={`M${x - 4} ${y + 4} q4 6 8 0 z`} fill="#d8433f" {...line} strokeWidth="1.8" />}
    </g>
  );
}

const CHARACTERS: Record<BadgeIcon, (asleep: boolean) => ReactNode> = {
  heart: (z) => (
    <>
      <path d="M27 54 L18 45 M73 54 L82 43" fill="none" {...line} strokeWidth="4" />
      <path d="M50 78 C16 56 22 26 39 26 C46 26 50 31 50 36 C50 31 54 26 61 26 C78 26 84 56 50 78Z" fill="#ff7b7b" {...line} />
      <path d="M32 38 q2 -6 8 -6" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity="0.8" />
      <Face y={48} asleep={z} />
    </>
  ),
  calendar: (z) => (
    <>
      <rect x="25" y="29" width="50" height="46" rx="9" fill="#fffdf7" {...line} />
      <path d="M25 43 V38 a9 9 0 0 1 9 -9 H66 a9 9 0 0 1 9 9 V43 Z" fill="#ff7b6b" {...line} />
      <path d="M37 24 V34 M63 24 V34" {...line} strokeWidth="4" />
      <Face y={55} asleep={z} />
      <path d="M61 69 l4 4 l8 -9" fill="none" stroke="#3fa35b" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  clock: (z) => (
    <>
      <path d="M35 71 L30 78 M65 71 L70 78 M50 28 V22" {...line} strokeWidth="4" />
      <circle cx="34" cy="31" r="8" fill="#ffc83d" {...line} />
      <circle cx="66" cy="31" r="8" fill="#ffc83d" {...line} />
      <circle cx="50" cy="52" r="25" fill="#fff" {...line} />
      <circle cx="50" cy="52" r="20.5" fill="#d8f1ff" />
      <path d="M50 33.5 V37 M50 67 V70.5 M31.5 52 H35 M65 52 H68.5" {...line} />
      <Face y={51} gap={6.5} asleep={z} />
    </>
  ),
  notebook: (z) => (
    <>
      <rect x="29" y="25" width="42" height="51" rx="6" fill="#b48be8" {...line} />
      <rect x="37" y="31" width="29" height="39" rx="4" fill="#fffdf7" />
      {[33, 43, 53, 63].map((y) => <path key={y} d={`M25 ${y + 2} h8`} {...line} strokeWidth="3.4" />)}
      <Face x={51} y={47} gap={6} asleep={z} />
      <g transform="rotate(28 74 62)">
        <rect x="70" y="44" width="8" height="26" fill="#ffc83d" {...line} />
        <path d="M70 70 L74 79 L78 70 Z" fill="#ffe6c4" {...line} />
        <rect x="70" y="40" width="8" height="6" rx="2" fill="#ff8fa8" {...line} />
      </g>
    </>
  ),
  users: (z) => (
    <>
      <path d="M44 78 a17 17 0 0 1 34 0 Z" fill="#5bb8f0" {...line} />
      <path d="M20 78 a17 17 0 0 1 34 0 Z" fill="#ff9d5c" {...line} />
      <circle cx="63" cy="48" r="15.5" fill="#ffd9b0" {...line} />
      <path d="M47.5 46 a15.5 15.5 0 0 1 31 0 q-9 -1 -12 -7 q-6 7 -19 7Z" fill="#5a3b2e" {...line} />
      <Face x={65} y={50} gap={5} asleep={z} />
      <circle cx="36" cy="51" r="15.5" fill="#ffe3c2" {...line} />
      <circle cx="21" cy="40" r="5.5" fill="#33281f" {...line} />
      <circle cx="51" cy="40" r="5.5" fill="#33281f" {...line} />
      <path d="M20.5 50 a15.5 15.5 0 0 1 31 0 q-5 -7 -15.5 -7 q-10.5 0 -15.5 7Z" fill="#33281f" {...line} />
      <Face x={36} y={54} gap={5} asleep={z} />
    </>
  ),
  trophy: (z) => (
    <>
      <path d="M31 36 H22 q0 16 13 18 M69 36 H78 q0 16 -13 18" fill="none" {...line} strokeWidth="4.5" />
      <path d="M46 62 h8 v8 h-8z" fill="#f0a91b" {...line} />
      <rect x="35" y="69" width="30" height="9" rx="3" fill="#a56a3a" {...line} />
      <path d="M29 30 H71 V42 a21 21 0 0 1 -42 0 Z" fill="#ffcb3d" {...line} />
      <path d="M35 36 v7 q1 6 4 9" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity="0.85" />
      <Face y={43} asleep={z} />
      <path d="M50 14 l2.8 5.7 6.2 .9 -4.5 4.4 1.1 6.2 -5.6 -2.9 -5.6 2.9 1.1 -6.2 -4.5 -4.4 6.2 -.9z" fill="#ff7b6b" {...line} strokeWidth="2" />
    </>
  ),
  piggy: (z) => (
    <>
      <circle cx="50" cy="23" r="8.5" fill="#ffcb3d" {...line} />
      <path d="M50 19.5 v7" {...line} strokeWidth="2.2" />
      <path d="M34 70 v8 h8 v-6 M58 72 v6 h8 v-8" fill="#ff9fb8" {...line} />
      <path d="M28 44 L25 30 L41 35 Z M72 44 L75 30 L59 35 Z" fill="#ff86a5" {...line} />
      <ellipse cx="50" cy="54" rx="27" ry="21.5" fill="#ffb3c7" {...line} />
      <path d="M43 37 h14" {...line} strokeWidth="3.6" />
      <ellipse cx="33" cy="57" rx="3.4" ry="2.3" fill="#ff7f9f" />
      <ellipse cx="67" cy="57" rx="3.4" ry="2.3" fill="#ff7f9f" />
      {[39, 61].map((x) => z ? <path key={x} d={`M${x - 3} 49 q3 3 6 0`} fill="none" {...line} strokeWidth="2.2" /> : (
        <g key={x}><ellipse cx={x} cy="49" rx="2.7" ry="3.3" fill={INK} /><circle cx={x + 0.9} cy="47.7" r="1" fill="#fff" /></g>
      ))}
      <ellipse cx="50" cy="58" rx="8.5" ry="6" fill="#ff86a5" {...line} strokeWidth="2.2" />
      <path d="M47 57 v2 M53 57 v2" {...line} />
      {!z && <path d="M45 67.5 q5 3.5 10 0" fill="none" {...line} strokeWidth="2.2" />}
    </>
  ),
  book: (z) => (
    <>
      <path d="M18 37 Q34 28 50 37 Q66 28 82 37 V72 Q66 63 50 72 Q34 63 18 72 Z" fill="#3fb39a" {...line} />
      <path d="M23 35 Q37 27 50 35 V67 Q37 59 23 67 Z M77 35 Q63 27 50 35 V67 Q63 59 77 67 Z" fill="#fffdf7" {...line} />
      <path d="M62 30 v13 l4 -3 l4 3 V30.5 Q66 29.5 62 30Z" fill="#ff7b6b" {...line} strokeWidth="2" />
      <Face y={49} gap={11} asleep={z} />
    </>
  ),
  music: (z) => (
    <>
      <path d="M58 60 V24 Q62 34 75 36 Q80 42 74 50 Q74 42 58 41" fill="#6ec1ff" {...line} strokeWidth="3" />
      <ellipse cx="43" cy="60" rx="19" ry="16" fill="#6ec1ff" {...line} />
      <path d="M30 53 q3 -5 9 -5" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity="0.85" />
      <Face x={43} y={59} gap={6.5} asleep={z} />
      <path d="M22 34 v-9 l8 -2 v9" fill="none" {...line} />
      <circle cx="20" cy="34" r="2.8" fill={INK} />
      <circle cx="28" cy="32" r="2.8" fill={INK} />
    </>
  ),
};

export const BADGE_PICTURES = Object.keys(CHARACTERS) as BadgeIcon[];

export function BadgeCharacter({ icon, size = 40 }: { icon: BadgeIcon; size?: number }) {
  return <svg aria-hidden viewBox="12 10 76 76" width={size} height={size}>{CHARACTERS[icon](false)}</svg>;
}

const PETALS = Array.from({ length: 10 }, (_, i) => {
  const a = ((i - 2.5) / 10) * Math.PI * 2;
  return { x: 50 + Math.cos(a) * 34, y: 50 + Math.sin(a) * 34 };
});

const SPARKLES = [{ x: 86, y: 16, r: 9 }, { x: 13, y: 24, r: 6 }, { x: 88, y: 82, r: 5.5 }];

export function BadgeMedal({ badge, size = 72, locked = false }: { badge: Pick<Badge, 'tone' | 'icon'>; size?: number; locked?: boolean }) {
  const color = `var(--color-${badge.tone})`;
  return (
    <svg aria-hidden viewBox="0 0 100 100" width={size} height={size} className="shrink-0 overflow-visible">
      {locked ? (
        <>
          <g fill="var(--color-sunk)">{PETALS.map((p, i) => <circle key={i} cx={p.x} cy={p.y} r="14" />)}</g>
          <circle cx="50" cy="50" r="38" fill="var(--color-line)" />
          <g transform="translate(50 50) scale(0.9) translate(-50 -50)" style={{ filter: 'grayscale(1)', opacity: 0.5 }}>{CHARACTERS[badge.icon](true)}</g>
          <g fill="none" stroke="var(--color-soft)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
            <path d="M74 16 h9 l-9 11 h9" />
            <path d="M88 5 h6 l-6 7 h6" strokeWidth="2.4" />
          </g>
        </>
      ) : (
        <>
          {PETALS.map((p, i) => <circle key={i} cx={p.x} cy={p.y} r="14" fill={i % 2 ? `color-mix(in oklab, ${color} 62%, white)` : color} />)}
          <circle cx="50" cy="50" r="39" fill="#fff" />
          <circle cx="50" cy="50" r="35.5" fill={`color-mix(in oklab, ${color} 26%, white)`} />
          {CHARACTERS[badge.icon](false)}
          <g fill="#ffd34d" stroke="#fff" strokeWidth="1.6" strokeLinejoin="round">
            {SPARKLES.map(({ x, y, r }) => <path key={x} d={`M${x} ${y - r} Q${x + r * 0.2} ${y - r * 0.2} ${x + r} ${y} Q${x + r * 0.2} ${y + r * 0.2} ${x} ${y + r} Q${x - r * 0.2} ${y + r * 0.2} ${x - r} ${y} Q${x - r * 0.2} ${y - r * 0.2} ${x} ${y - r}Z`} />)}
          </g>
        </>
      )}
    </svg>
  );
}
