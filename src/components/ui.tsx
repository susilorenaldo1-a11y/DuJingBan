import type { ButtonHTMLAttributes, ComponentProps, ReactNode } from 'react';
import { Dialog } from '@base-ui/react/dialog';
import { X } from 'lucide-react';
import { t } from '../lib/i18n';
import type { ClassId } from '../types';
import { CLASS_LABEL } from '../lib/i18n';

export const cx = (...parts: (string | false | undefined)[]) => parts.filter(Boolean).join(' ');

type Variant = 'primary' | 'quiet' | 'ghost' | 'star' | 'danger';

const VARIANT: Record<Variant, string> = {
  primary: 'bg-jade text-white hover:bg-jade-deep',
  quiet: 'bg-paper text-ink border border-line hover:bg-sunk',
  ghost: 'text-ink hover:bg-sunk',
  star: 'bg-marigold-wash text-marigold-ink hover:bg-[#fae5b0]',
  danger: 'bg-coral-wash text-coral-ink hover:bg-[#f6d6cb]',
};

export const buttonClass = (variant: Variant = 'primary', extra?: string) =>
  cx(
    'press inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 text-[15px] font-semibold disabled:opacity-50',
    VARIANT[variant],
    extra,
  );

export function Button({
  variant = 'primary',
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return <button type="button" className={buttonClass(variant, className)} {...props} />;
}

export function IconButton({ label, className, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cx('press grid size-11 shrink-0 place-items-center rounded-xl text-soft hover:bg-sunk hover:text-ink', className)}
      {...props}
    />
  );
}

export function Card({ className, ...props }: ComponentProps<'section'>) {
  return <section className={cx('rounded-2xl border border-line bg-paper p-4 shadow-card sm:p-5', className)} {...props} />;
}

export function PageTitle({ title, hint, children }: { title: string; hint?: string; children?: ReactNode }) {
  return (
    <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-[26px] leading-tight font-bold tracking-tight sm:text-[30px]">{title}</h1>
        {hint && <p className="mt-1 max-w-[60ch] text-soft">{hint}</p>}
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </header>
  );
}

export type Tone = 'neutral' | 'jade' | 'marigold' | 'coral' | 'sky' | 'plum' | 'leaf' | 'rose';

const TONE: Record<Tone, string> = {
  neutral: 'bg-sunk text-soft',
  jade: 'bg-jade-wash text-jade-deep',
  marigold: 'bg-marigold-wash text-marigold-ink',
  coral: 'bg-coral-wash text-coral-ink',
  sky: 'bg-sky-wash text-sky-ink',
  plum: 'bg-plum-wash text-plum-ink',
  leaf: 'bg-leaf-wash text-leaf-ink',
  rose: 'bg-rose-wash text-rose-ink',
};

export function Pill({ tone = 'neutral', className, children }: { tone?: Tone; className?: string; children: ReactNode }) {
  return (
    <span className={cx('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[13px] font-semibold whitespace-nowrap', TONE[tone], className)}>
      {children}
    </span>
  );
}

export const classTone = (k: ClassId): Tone => (k === 'kecil' ? 'coral' : 'sky');

export function ClassPill({ klass }: { klass: ClassId }) {
  return <Pill tone={classTone(klass)}>{CLASS_LABEL[klass]}</Pill>;
}

export function Avatar({ name, klass, size = 44 }: { name: string; klass: ClassId; size?: number }) {
  return (
    <span
      aria-hidden
      className={cx('grid shrink-0 place-items-center rounded-full font-bold', TONE[classTone(klass)])}
      style={{ width: size, height: size, fontSize: size * 0.4 }}
    >
      {[...name][0]}
    </span>
  );
}

interface Option<T extends string> {
  value: T;
  label: string;
  count?: number;
}

/** Equal-width tabs with a pill that slides by transform. */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
  className,
}: {
  options: Option<T>[];
  value: T;
  onChange: (v: T) => void;
  label: string;
  className?: string;
}) {
  const index = Math.max(0, options.findIndex((o) => o.value === value));
  return (
    <div role="group" aria-label={label} className={cx('relative grid rounded-2xl bg-sunk p-1', className)} style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
      <span
        aria-hidden
        className="slide-pill absolute inset-y-1 left-1 rounded-xl bg-paper shadow-card transition-transform duration-200 ease-out"
        style={{ width: `calc((100% - 8px) / ${options.length})`, transform: `translateX(${index * 100}%)` }}
      />
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
          className={cx('relative min-h-11 rounded-xl px-2 text-[15px] font-semibold', o.value === value ? 'text-ink' : 'text-soft')}
        >
          {o.label}
          {o.count !== undefined && <span className="ml-1.5 font-medium text-soft tabular-nums">{o.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function FilterChip({ active, className, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { active: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      className={cx(
        'press min-h-11 shrink-0 rounded-full border px-4 text-[15px] font-semibold',
        active ? 'border-jade bg-jade text-white' : 'border-line bg-paper text-ink hover:bg-sunk',
        className,
      )}
      {...props}
    />
  );
}

const CONTROL = 'w-full rounded-xl border border-line bg-paper px-3 text-ink placeholder:text-soft/70 focus:border-jade';

export function Field({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <label className={cx('block min-w-0', className)}>
      <span className="mb-1 block text-sm font-semibold text-soft">{label}</span>
      {children}
    </label>
  );
}

export const Input = ({ className, ...props }: ComponentProps<'input'>) => <input className={cx(CONTROL, 'h-11', className)} {...props} />;
export const Textarea = ({ className, ...props }: ComponentProps<'textarea'>) => <textarea rows={3} className={cx(CONTROL, 'py-2.5', className)} {...props} />;
export const Select = ({ className, ...props }: ComponentProps<'select'>) => <select className={cx(CONTROL, 'h-11', className)} {...props} />;

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-line px-5 py-8 text-center">
      <p className="font-semibold">{title}</p>
      {children && <div className="mt-1 text-soft">{children}</div>}
    </div>
  );
}

export function Progress({ value, max, tone = 'bg-jade', label }: { value: number; max: number; tone?: string; label: string }) {
  const ratio = max ? Math.min(1, value / max) : 0;
  return (
    <div role="progressbar" aria-label={label} aria-valuenow={Math.min(value, max)} aria-valuemin={0} aria-valuemax={max} className="h-2.5 overflow-hidden rounded-full bg-sunk">
      <div className={cx('h-full origin-left rounded-full transition-transform duration-200 ease-out', tone)} style={{ transform: `scaleX(${ratio})` }} />
    </div>
  );
}

interface OverlayProps {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  children: ReactNode;
}

const Close = () => (
  <Dialog.Close render={<IconButton label={t('Tutup', 'Close')} />}>
    <X size={20} />
  </Dialog.Close>
);

/** Slides over from the right on desktop and up from the bottom on phones. */
export function Sheet({ open, onClose, title, children }: OverlayProps) {
  return (
    <Dialog.Root open={open} onOpenChange={(o) => !o && onClose()}>
      <Dialog.Portal>
        <Dialog.Backdrop className="backdrop fixed inset-0 z-40" />
        <Dialog.Popup className="sheet fixed inset-x-0 bottom-0 z-50 flex max-h-[92dvh] flex-col rounded-t-3xl bg-canvas shadow-lift outline-none md:inset-y-0 md:right-0 md:left-auto md:max-h-none md:w-[520px] md:rounded-none">
          <div className="flex items-center gap-3 border-b border-line px-4 py-3 sm:px-5">
            <Dialog.Title className="min-w-0 flex-1 text-lg leading-snug font-bold">{title}</Dialog.Title>
            <Close />
          </div>
          <div className="flex-1 overflow-y-auto overscroll-contain px-4 pt-4 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))] sm:px-5">{children}</div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function Modal({ open, onClose, title, children }: OverlayProps) {
  return (
    <Dialog.Root open={open} onOpenChange={(o) => !o && onClose()}>
      <Dialog.Portal>
        <Dialog.Backdrop className="backdrop fixed inset-0 z-[60]" />
        <Dialog.Viewport className="fixed inset-0 z-[70] grid place-items-center overflow-y-auto p-4">
          <Dialog.Popup className="modal w-full max-w-lg rounded-3xl bg-paper p-5 shadow-lift outline-none">
            <div className="mb-3 flex items-start gap-3">
              <Dialog.Title className="min-w-0 flex-1 pt-2 text-lg leading-snug font-bold">{title}</Dialog.Title>
              <Close />
            </div>
            {children}
          </Dialog.Popup>
        </Dialog.Viewport>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function ConfirmModal({ open, onClose, title, body, action, onConfirm }: Omit<OverlayProps, 'children'> & { body: string; action: string; onConfirm: () => void }) {
  return (
    <Modal open={open} onClose={onClose} title={title}>
      <p className="text-soft">{body}</p>
      <div className="mt-5 flex justify-end gap-2">
        <Button variant="quiet" onClick={onClose}>{t('Batal', 'Cancel')}</Button>
        <Button variant="danger" onClick={() => { onConfirm(); onClose(); }}>{action}</Button>
      </div>
    </Modal>
  );
}
