import { useState, type FormEvent } from 'react';
import { Button, Card, Field, Input } from '../components/ui';
import { t } from '../lib/i18n';
import { data, useStore } from '../services/data';

/** Invitation links end in #kode=…; that part of an address is never sent to a server. */
const codeFromLink = () => {
  const code = new URLSearchParams(location.hash.slice(1)).get('kode') ?? '';
  if (code) history.replaceState(null, '', location.pathname + location.search);
  return code;
};
const invited = codeFromLink();

export function SignIn() {
  const { access, session } = useStore();
  const [code, setCode] = useState(invited);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<'wrong' | 'connection'>();

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setProblem(undefined);
    try {
      if (!(await data.signIn(code))) setProblem('wrong');
    } catch {
      setProblem('connection');
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="mx-auto min-h-dvh max-w-md px-4 pt-[calc(3rem+env(safe-area-inset-top,0px))] pb-10">
      <span aria-hidden lang="zh" className="grid size-14 place-items-center rounded-2xl bg-coral-ink text-[30px] leading-none text-white">讀</span>
      <h1 className="mt-5 text-[30px] leading-tight font-bold tracking-tight">Du Jing Ban</h1>
      {access === 'loading' && <p role="status" className="mt-2 text-soft">{t('Memuat data kelas…', 'Loading class data…')}</p>}
      {access === 'unreachable' && (
        <Card className="mt-6">
          <p className="font-semibold">{t('Belum bisa terhubung', 'Cannot connect yet')}</p>
          <p className="mt-1 mb-4 text-soft">{t('Periksa internet di perangkat ini, lalu coba lagi.', "Check this device's internet connection, then try again.")}</p>
          <Button onClick={data.retry} className="w-full">{t('Coba lagi', 'Try again')}</Button>
        </Card>
      )}
      {access === 'signed-out' && (
        <>
          <p className="mt-2 text-soft">{t('Masuk dengan kode pribadi dari Ketua kelas. Guru dan orang tua punya kode masing-masing.', 'Sign in with your personal code from the class Head. Teachers and parents each have their own.')}</p>
          <form onSubmit={submit} className="mt-6 space-y-3">
            <Field label={t('Kode masuk', 'Sign-in code')}>
              <Input value={code} onChange={(e) => { setCode(e.target.value); setProblem(undefined); }} placeholder="ABCDE-12345" autoComplete="off" autoCapitalize="characters" autoCorrect="off" spellCheck={false} enterKeyHint="go" aria-invalid={problem === 'wrong'} aria-describedby="signin-problem" className="tracking-wider uppercase placeholder:tracking-wider" />
            </Field>
            <p id="signin-problem" role="alert" className="font-medium text-coral-ink empty:hidden">
              {problem === 'wrong' && t('Kode tidak dikenal. Periksa lagi atau minta kode baru kepada Ketua.', 'Code not recognised. Check it, or ask the Head for a new one.')}
              {problem === 'connection' && t('Belum bisa terhubung. Periksa internet lalu coba lagi.', 'Cannot connect. Check your internet and try again.')}
            </p>
            <Button type="submit" className="w-full" disabled={busy || !code.trim()}>{busy ? t('Memeriksa…', 'Checking…') : t('Masuk', 'Sign in')}</Button>
          </form>
        </>
      )}
      <Button variant="ghost" className="mt-6 -ml-4" onClick={() => data.setLang(session.lang === 'id' ? 'en' : 'id')}>{session.lang === 'id' ? 'English' : 'Bahasa Indonesia'}</Button>
    </main>
  );
}
