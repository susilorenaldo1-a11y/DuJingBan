import { Popover } from '@base-ui/react/popover';
import { CalendarDays, ChartColumn, Check, ChevronsUpDown, ClipboardCheck, CloudOff, Eye, House, KanbanSquare, KeyRound, LogOut, Megaphone, Menu, NotebookText, RotateCcw, Star, UserPlus, Users, Wallet, type LucideIcon } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { roleLabel, t } from '../lib/i18n';
import { toast } from 'sonner';
import { data, rolesFor, useStore } from '../services/data';
import { isShared } from '../services/remote';
import type { Role } from '../types';
import { ConfirmModal, cx, Sheet } from './ui';

export type Page = 'home' | 'board' | 'attendance' | 'agenda' | 'recap' | 'students' | 'rewards' | 'evaluations' | 'prospects' | 'kas' | 'portal' | 'announcements' | 'access';

const ICON: Record<Page, LucideIcon> = {
  home: House, board: KanbanSquare, attendance: ClipboardCheck, agenda: CalendarDays, recap: ChartColumn, students: Users,
  rewards: Star, evaluations: NotebookText, prospects: UserPlus, kas: Wallet, portal: Eye, announcements: Megaphone, access: KeyRound,
};

const getRole = () => data.getState().session.role;

const pageLabel = (p: Page) =>
  ({
    home: t('Beranda', 'Home'), board: t('Tugas', 'Tasks'), attendance: t('Absen', 'Attendance'), agenda: 'Agenda', recap: t('Rekap absen', 'Attendance recap'), students: t('Murid', 'Students'),
    rewards: t('Bintang', 'Stars'), evaluations: t('Evaluasi', 'Evaluations'), prospects: t('Prospek', 'Prospects'), kas: 'Kas', portal: getRole() === 'parent' ? t('Perkembangan', 'Progress') : t('Portal orang tua', 'Parent portal'), announcements: t('Pengumuman', 'Announcements'), access: t('Akses', 'Access'),
  })[p];

/** The first entry is where each role lands. Pages outside the list cannot be opened. */
export const PAGES: Record<Role, Page[]> = {
  head: ['home', 'board', 'attendance', 'agenda', 'recap', 'students', 'rewards', 'evaluations', 'prospects', 'kas', 'portal', 'access', 'announcements'],
  mc: ['home', 'board', 'attendance', 'recap', 'agenda', 'students', 'announcements'],
  fumc: ['home', 'attendance', 'board', 'recap', 'agenda', 'students', 'announcements'],
  parent: ['portal', 'announcements'],
};

export function Shell({ page, onPage, children }: { page: Page; onPage: (p: Page) => void; children: ReactNode }) {
  const { session, offline } = useStore();
  const [more, setMore] = useState(false);
  const pages = PAGES[session.role];
  const tabs = pages.length > 5 ? pages.slice(0, 4) : pages;
  const rest = pages.slice(tabs.length);
  // The demo's family sign-in has nowhere to go yet.
  const bare = session.role === 'parent' && !session.parentId;
  const open = (p: Page) => { setMore(false); onPage(p); };

  return (
    <div className={cx('min-h-dvh', !bare && 'lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]')}>
      {!bare && (
        <aside className="sticky top-0 hidden h-dvh flex-col gap-1 overflow-y-auto border-r border-line bg-paper p-3 lg:flex">
          <Brand className="px-3 pt-3 pb-5" />
          <nav aria-label={t('Menu utama', 'Main menu')} className="flex flex-1 flex-col gap-0.5">
            {pages.map((p) => <NavRow key={p} page={p} active={p === page} onClick={() => open(p)} />)}
          </nav>
          <RoleSwitcher full onPage={onPage} />
        </aside>
      )}
      <div className="min-w-0">
        <header className={cx('flex items-center justify-between gap-3 border-b border-line bg-paper px-4 pt-[calc(0.5rem+env(safe-area-inset-top,0px))] pb-2', !bare && 'lg:hidden')}>
          <Brand />
          <RoleSwitcher onPage={onPage} />
        </header>
        <main className={cx('mx-auto max-w-7xl px-4 pt-5 sm:px-6 lg:pt-8', bare ? 'pb-10' : 'pb-[calc(6.5rem+env(safe-area-inset-bottom,0px))] lg:pb-12')}>
          {offline && <p role="status" className="mb-4 flex items-center gap-2 rounded-xl bg-marigold-wash px-4 py-3 font-medium text-marigold-ink"><CloudOff size={18} className="shrink-0" /> {t('Tidak ada koneksi. Perubahan terkirim otomatis saat tersambung lagi, jangan tutup halaman ini.', 'No connection. Changes are sent once you are back online, so keep this page open.')}</p>}
          {children}
        </main>
      </div>
      {!bare && (
        <nav aria-label={t('Menu utama', 'Main menu')} className="fixed inset-x-0 bottom-0 z-30 flex border-t border-line bg-paper pb-[env(safe-area-inset-bottom,0px)] lg:hidden">
          {tabs.map((p) => <Tab key={p} icon={ICON[p]} label={p === 'recap' ? t('Rekap', 'Recap') : pageLabel(p)} active={p === page} onClick={() => open(p)} />)}
          {rest.length > 0 && <Tab icon={Menu} label={t('Lainnya', 'More')} active={rest.includes(page)} onClick={() => setMore(true)} />}
        </nav>
      )}
      <Sheet open={more} onClose={() => setMore(false)} title={t('Lainnya', 'More')}>
        <div className="flex flex-col gap-1">{rest.map((p) => <NavRow key={p} page={p} active={p === page} onClick={() => open(p)} />)}</div>
      </Sheet>
    </div>
  );
}

const Brand = ({ className }: { className?: string }) => (
  <p className={cx('flex items-center gap-2.5 font-bold', className)}>
    <span aria-hidden lang="zh" className="grid size-10 shrink-0 place-items-center rounded-xl bg-coral-ink text-[21px] leading-none text-white">讀</span>
    <span className="leading-tight">Du Jing Ban<span lang="zh" className="block text-sm font-medium text-soft">讀經班</span></span>
  </p>
);

function NavRow({ page, active, onClick }: { page: Page; active: boolean; onClick: () => void }) {
  const Icon = ICON[page];
  return (
    <button type="button" aria-current={active ? 'page' : undefined} onClick={onClick} className={cx('flex min-h-11 items-center gap-3 rounded-xl px-3 text-left font-semibold', active ? 'bg-jade-wash text-jade-deep' : 'text-soft hover:bg-sunk hover:text-ink')}>
      <Icon size={20} /> {pageLabel(page)}
    </button>
  );
}

function Tab({ icon: Icon, label, active, onClick }: { icon: LucideIcon; label: string; active: boolean; onClick: () => void }) {
  return (
    <button type="button" aria-current={active ? 'page' : undefined} onClick={onClick} className={cx('flex min-h-15 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 px-1 text-[13px] font-semibold', active ? 'text-jade' : 'text-soft')}>
      <span className={cx('grid h-7 w-12 place-items-center rounded-full', active && 'bg-jade-wash')}><Icon size={21} /></span>
      <span className="max-w-full truncate">{label}</span>
    </button>
  );
}

function RoleSwitcher({ full, onPage }: { full?: boolean; onPage: (p: Page) => void }) {
  const { session, me, db } = useStore();
  const roles = rolesFor(me);
  const person = me && (me.kind === 'parent' ? db.parents : db.staff).find((p) => p.id === me.id)?.name;
  const signOut = () => {
    setOpen(false);
    data.signOut().catch(() => toast.error(t('Belum bisa keluar. Periksa koneksi lalu coba lagi.', 'Could not sign out. Check your connection and try again.')));
  };
  const [open, setOpen] = useState(false);
  const [resetting, setResetting] = useState(false);
  const hint = (r: Role) =>
    ({ head: t('Akses penuh', 'Full access'), mc: t('Masak dan hubungi peserta', 'Cooking and contacting families'), fumc: t('Kelas, absen, celengan', 'Classroom, attendance, piggy banks'), parent: t('Hanya anak sendiri', 'Own children only') })[r];
  return (
    <>
      <Popover.Root open={open} onOpenChange={setOpen}>
        <Popover.Trigger className={cx('press flex min-h-11 items-center gap-2 rounded-xl border border-line bg-paper px-3 text-left font-semibold hover:bg-sunk', full && 'w-full')}>
          <span className="flex-1 leading-tight">{full && <span className="block text-sm font-medium text-soft">{person ?? t('Demo sebagai', 'Demo as')}</span>}{roleLabel(session.role)}</span>
          <ChevronsUpDown size={16} className="text-soft" />
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner sideOffset={8} align="end" collisionPadding={12} className="z-[80]">
            <Popover.Popup className="popover w-72 rounded-2xl border border-line bg-paper p-2 shadow-lift outline-none">
              <Popover.Title className="px-3 py-1.5 text-sm font-semibold text-soft">{person ?? t('Coba sebagai', 'Try it as')}</Popover.Title>
              {roles.length > 1 && roles.map((r) => (
                <button key={r} type="button" aria-pressed={r === session.role} onClick={() => { data.setRole(r); onPage(PAGES[r][0]); setOpen(false); }} className="press flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-left hover:bg-sunk">
                  <span className="flex-1"><span className="block leading-tight font-semibold">{roleLabel(r)}</span><span className="text-sm text-soft">{hint(r)}</span></span>
                  {r === session.role && <Check size={18} className="text-jade" />}
                </button>
              ))}
              <div className="mt-1 border-t border-line pt-1">
                {!isShared && session.role === 'parent' && session.parentId && <MenuRow icon={LogOut} onClick={() => { data.signOutParent(); setOpen(false); }}>{t('Ganti keluarga', 'Switch family')}</MenuRow>}
                <div role="group" aria-label={t('Bahasa', 'Language')} className="grid grid-cols-2 gap-1 p-1">
                  {(['id', 'en'] as const).map((l) => <button key={l} type="button" aria-pressed={session.lang === l} onClick={() => data.setLang(l)} className={cx('min-h-11 rounded-xl font-semibold', session.lang === l ? 'bg-jade-wash text-jade-deep' : 'text-soft hover:bg-sunk')}>{l === 'id' ? 'Indonesia' : 'English'}</button>)}
                </div>
                {isShared && <MenuRow icon={LogOut} onClick={signOut}>{t('Keluar dari perangkat ini', 'Sign out of this device')}</MenuRow>}
                {!isShared && session.role === 'head' && <MenuRow icon={RotateCcw} onClick={() => { setOpen(false); setResetting(true); }}>{t('Ulangi data contoh', 'Reset sample data')}</MenuRow>}
              </div>
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
      <ConfirmModal open={resetting} onClose={() => setResetting(false)} title={t('Ulangi data contoh?', 'Reset sample data?')} body={t('Semua perubahan di perangkat ini diganti dengan data contoh.', 'Everything changed on this device is replaced by the sample data.')} action={t('Ulangi', 'Reset')} onConfirm={data.resetDemo} />
    </>
  );
}

const MenuRow = ({ icon: Icon, onClick, children }: { icon: LucideIcon; onClick: () => void; children: ReactNode }) => (
  <button type="button" onClick={onClick} className="press flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left font-medium hover:bg-sunk"><Icon size={18} className="text-soft" /> {children}</button>
);
