import { useCallback, useEffect, useState } from 'react';
import { Toaster } from 'sonner';
import { PAGES, Shell, type Page } from './components/Shell';
import { StudentDrawer } from './components/StudentDrawer';
import { Field, Select } from './components/ui';
import { t } from './lib/i18n';
import { Access } from './pages/Access';
import { Agenda } from './pages/Agenda';
import { Announcements } from './pages/Announcements';
import { AttendancePage } from './pages/Attendance';
import { Board } from './pages/Board';
import { Evaluations, Kas, Prospects } from './pages/HeadLists';
import { Home } from './pages/Home';
import { ParentSignIn, Portal } from './pages/Portal';
import { Recap } from './pages/Recap';
import { Rewards } from './pages/Rewards';
import { SignIn } from './pages/SignIn';
import { Students } from './pages/Students';
import { data, useStore } from './services/data';
import { isShared } from './services/remote';
import { findParent, getParentChildView } from './services/scope';
import type { DayKey, Role } from './types';

const pageFromHash = () => location.hash.slice(1) as Page;

export function App() {
  const { session, access } = useStore();
  const [hash, setHash] = useState(pageFromHash);
  const [focus, setFocus] = useState<DayKey>();
  const [studentId, setStudentId] = useState<string>();
  const allowed = PAGES[session.role];
  const page = allowed.includes(hash) ? hash : allowed[0];

  useEffect(() => {
    const sync = () => setHash(pageFromHash());
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, []);

  useEffect(() => {
    document.documentElement.lang = session.lang;
  }, [session.lang]);

  // A student opened by staff must not stay open after switching to another role.
  const [lastRole, setLastRole] = useState<Role>(session.role);
  if (lastRole !== session.role) {
    setLastRole(session.role);
    setStudentId(undefined);
    setFocus(undefined);
  }

  const go = useCallback((next: Page, date?: DayKey) => {
    setFocus(date);
    setHash(next);
    location.hash = next;
    window.scrollTo(0, 0);
  }, []);

  // Remounting per role and date gives each page the right starting filters.
  const key = `${session.role}-${page}-${focus ?? ''}`;

  if (access !== 'signed-in') return <><SignIn /><Notices /></>;

  return (
    <>
      <Shell page={page} onPage={go}>
        {session.role === 'parent' ? (
          page === 'announcements' && session.parentId ? <Announcements /> : <ParentHome />
        ) : (
          <div key={key}>
            {page === 'home' && <Home onOpenStudent={setStudentId} go={go} />}
            {page === 'board' && <Board focus={focus} />}
            {page === 'attendance' && <AttendancePage focus={focus} onOpenStudent={setStudentId} onRecap={() => go('recap')} />}
            {page === 'recap' && <Recap onOpenStudent={setStudentId} />}
            {page === 'agenda' && <Agenda go={go} />}
            {page === 'students' && <Students onOpenStudent={setStudentId} />}
            {page === 'rewards' && <Rewards onOpenStudent={setStudentId} />}
            {page === 'evaluations' && <Evaluations />}
            {page === 'prospects' && <Prospects />}
            {page === 'kas' && <Kas />}
            {page === 'portal' && <PortalPreview />}
            {page === 'access' && <Access />}
            {page === 'announcements' && <Announcements />}
          </div>
        )}
      </Shell>
      {session.role !== 'parent' && <StudentDrawer studentId={studentId} onClose={() => setStudentId(undefined)} />}
      <Notices />
    </>
  );
}

const Notices = () => (
  <Toaster position="top-center" toastOptions={{ actionButtonStyle: { height: 44, padding: '0 14px', borderRadius: 12, fontSize: 15, background: 'var(--color-jade-wash)', color: 'var(--color-jade-deep)' }, style: { fontFamily: 'var(--font-sans)', fontSize: 15, borderRadius: 16, color: 'var(--color-ink)' } }} />
);

function ParentHome() {
  const { db, session } = useStore();
  const view = session.parentId ? getParentChildView(db, session.parentId) : undefined;
  if (view) return <Portal key={view.parent.id} view={view} />;
  if (isShared) return null;
  return (
    <ParentSignIn
      families={db.parents.slice(0, 4).map(({ code, name }) => ({ code, name }))}
      onSubmit={(query) => {
        const parent = findParent(db, query);
        if (parent) data.signInParent(parent.id);
        return Boolean(parent);
      }}
    />
  );
}

function PortalPreview() {
  const { db } = useStore();
  const [parentId, setParentId] = useState(db.parents[0]?.id);
  const view = parentId ? getParentChildView(db, parentId) : undefined;
  return (
    <>
      <Field label={t('Lihat sebagai keluarga', 'Preview as family')} className="mx-auto mb-5 max-w-3xl">
        <Select value={parentId} onChange={(e) => setParentId(e.target.value)}>
          {db.parents.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </Select>
      </Field>
      {view && <Portal key={view.parent.id} view={view} preview />}
    </>
  );
}
