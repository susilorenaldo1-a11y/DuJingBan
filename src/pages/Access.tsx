import { Copy, MessageCircle, Pencil, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { useState, type FormEvent, type ReactNode } from 'react';
import { toast } from 'sonner';
import { Presence } from '../components/Presence';
import { Button, buttonClass, Card, ConfirmModal, Empty, Field, IconButton, Input, Modal, PageTitle, Pill } from '../components/ui';
import { shortName, showCode } from '../lib/format';
import { t } from '../lib/i18n';
import { normalizePhone } from '../lib/phone';
import { data, useStore } from '../services/data';
import { childrenOf } from '../services/scope';
import type { Staff } from '../types';

const invitation = (name: string, code: string) => {
  const link = `${location.origin}${location.pathname}#kode=${code}`;
  return t(
    `Halo ${name}, ini kode masuk Anda untuk Du Jing Ban: ${showCode(code)}\n${link}\nKode ini pribadi, mohon tidak dibagikan.`,
    `Hello ${name}, this is your sign-in code for Du Jing Ban: ${showCode(code)}\n${link}\nThis code is personal, please do not share it.`,
  );
};

type Confirming = { title: string; body: string; action: string; run: () => void };

/** Only the Ketua opens this page: who can sign in, and the settings the app needs. */
export function Access() {
  const { db, me } = useStore();
  const [editing, setEditing] = useState<Staff | 'new'>();
  const [confirming, setConfirming] = useState<Confirming>();
  const heads = db.staff.filter((s) => s.isHead).length;

  const askReset = (kind: 'staff' | 'parent', id: string, name: string) =>
    setConfirming({
      title: t(`Buat kode baru untuk ${name}?`, `Make a new code for ${name}?`),
      body: t('Kode lama tidak berlaku lagi dan semua perangkat yang memakainya keluar.', 'The old code stops working and every device using it is signed out.'),
      action: t('Buat kode baru', 'Make new code'),
      run: () => {
        data.resetCode(kind, id).then(
          () => toast(t('Kode baru sudah siap', 'The new code is ready')),
          () => toast.error(t('Belum berhasil. Periksa koneksi lalu coba lagi.', 'That did not work. Check your connection and try again.')),
        );
      },
    });

  return (
    <div className="max-w-3xl">
      <PageTitle title={t('Akses', 'Access')} hint={t('Setiap guru dan keluarga masuk dengan kodenya sendiri. Kirim hanya kepada orangnya.', 'Each teacher and family signs in with their own code. Send it only to that person.')} />

      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="text-xl font-bold">{t('Guru', 'Teachers')}</h2>
        <Button variant="quiet" onClick={() => setEditing('new')}><Plus size={18} /> {t('Tambah guru', 'Add teacher')}</Button>
      </div>
      <Card className="divide-y divide-line !p-0">
        {db.staff.map((s) => (
          <Person key={s.id} name={s.name} code={s.code} detail={s.isHead ? <Pill tone="jade">{t('Ketua', 'Head')}</Pill> : undefined} presence={<Presence kind="staff" id={s.id} />} onReset={() => askReset('staff', s.id, s.name)}>
            <IconButton label={t(`Ubah ${s.name}`, `Edit ${s.name}`)} onClick={() => setEditing(s)}><Pencil size={17} /></IconButton>
          </Person>
        ))}
      </Card>

      <h2 className="mt-8 mb-1 text-xl font-bold">{t('Keluarga', 'Families')}</h2>
      <p className="mb-3 text-soft">{t('Akun dibuat otomatis saat murid ditambahkan. Pastikan nama anak di setiap akun sudah benar.', 'Accounts are created when a student is added. Check that each account lists the right children.')}</p>
      {db.parents.length ? (
        <Card className="divide-y divide-line !p-0">
          {db.parents.map((p) => {
            const children = childrenOf(db, p.id);
            return (
              <Person key={p.id} name={p.name} phone={p.phone} code={p.code} presence={<Presence kind="parent" id={p.id} />} onReset={() => askReset('parent', p.id, p.name)}
                detail={<span className="text-[15px] text-soft">{children.length ? children.map(shortName).join(', ') : t('Belum ada anak', 'No children yet')}</span>}>
                {!children.length && (
                  <IconButton label={t(`Hapus ${p.name}`, `Delete ${p.name}`)} onClick={() => setConfirming({
                    title: t(`Hapus akun ${p.name}?`, `Delete ${p.name}'s account?`),
                    body: t('Akun ini tidak bisa masuk lagi dan pesannya ikut terhapus.', 'This account can no longer sign in, and its messages are deleted.'),
                    action: t('Hapus', 'Delete'),
                    run: () => data.deleteFamily(p.id),
                  })}><Trash2 size={17} /></IconButton>
                )}
              </Person>
            );
          })}
        </Card>
      ) : <Empty title={t('Belum ada keluarga', 'No families yet')}>{t('Tambahkan murid dengan nomor HP orang tuanya.', "Add a student with a parent's phone number.")}</Empty>}

      <Settings key={`${db.teacherPhone}|${db.kasOpening}`} />

      <Modal open={Boolean(editing)} onClose={() => setEditing(undefined)} title={editing === 'new' ? t('Tambah guru', 'Add teacher') : t('Ubah guru', 'Edit teacher')}>
        {editing && (
          <TeacherForm
            staff={editing === 'new' ? undefined : editing}
            onlyHead={editing !== 'new' && editing.isHead && heads === 1}
            onDone={() => setEditing(undefined)}
            onDelete={editing !== 'new' && editing.id !== me?.id && !(editing.isHead && heads === 1) ? () => {
              setEditing(undefined);
              setConfirming({
                title: t(`Hapus ${editing.name}?`, `Delete ${editing.name}?`),
                body: t('Guru ini tidak bisa masuk lagi. Jadwal, tugas dan catatan absennya sebagai guru ikut dilepas.', 'This teacher can no longer sign in. Their roster spots, tasks and own attendance are cleared.'),
                action: t('Hapus', 'Delete'),
                run: () => data.deleteStaff(editing.id),
              });
            } : undefined}
          />
        )}
      </Modal>
      <ConfirmModal open={Boolean(confirming)} onClose={() => setConfirming(undefined)} title={confirming?.title} body={confirming?.body ?? ''} action={confirming?.action ?? ''} onConfirm={() => confirming?.run()} />
    </div>
  );
}

function Person({ name, detail, presence, code, phone = '', onReset, children }: { name: string; detail?: ReactNode; presence: ReactNode; code?: string; phone?: string; onReset: () => void; children?: ReactNode }) {
  const copy = () =>
    navigator.clipboard.writeText(invitation(name, code!)).then(
      () => toast(t('Undangan disalin', 'Invitation copied')),
      () => toast.error(t('Tidak bisa menyalin di perangkat ini', 'Copying is not possible on this device')),
    );
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 py-3 pr-2 pl-4">
      <div className="min-w-0 flex-1 basis-48">
        <p className="flex flex-wrap items-center gap-x-2 font-semibold">{name} {detail}</p>
        <p className="font-mono text-[15px] text-soft">{code ? showCode(code) : t('Kode sedang dibuat…', 'Making the code…')}</p>
        {presence}
      </div>
      <div className="flex">
        {code && (
          <>
            <a className={buttonClass('ghost', '!px-3 text-jade')} href={`https://wa.me/${normalizePhone(phone)}?text=${encodeURIComponent(invitation(name, code))}`} target="_blank" rel="noreferrer" aria-label={t(`Kirim kode ke ${name} lewat WhatsApp`, `Send ${name} the code on WhatsApp`)}><MessageCircle size={18} /></a>
            <IconButton label={t(`Salin undangan ${name}`, `Copy ${name}'s invitation`)} onClick={copy}><Copy size={17} /></IconButton>
          </>
        )}
        <IconButton label={t(`Kode baru untuk ${name}`, `New code for ${name}`)} onClick={onReset}><RefreshCw size={17} /></IconButton>
        {children}
      </div>
    </div>
  );
}

function TeacherForm({ staff, onlyHead, onDone, onDelete }: { staff?: Staff; onlyHead: boolean; onDone: () => void; onDelete?: () => void }) {
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    data.saveStaff({ ...staff, name: String(f.get('name')).trim(), isHead: onlyHead || f.get('isHead') === 'on' });
    onDone();
  };
  return (
    <form onSubmit={submit} className="space-y-3">
      <Field label={t('Nama', 'Name')}><Input name="name" required maxLength={120} pattern=".*\S.*" defaultValue={staff?.name} /></Field>
      <label className="flex min-h-11 items-center gap-3">
        <input type="checkbox" name="isHead" defaultChecked={staff?.isHead} disabled={onlyHead} className="size-5 accent-jade" />
        <span><span className="block font-semibold">{t('Ketua', 'Head')}</span><span className="text-sm text-soft">{onlyHead ? t('Kelas harus punya minimal satu Ketua.', 'The class needs at least one Head.') : t('Melihat dan mengubah semuanya, termasuk Kas dan kode.', 'Sees and changes everything, including Kas and codes.')}</span></span>
      </label>
      <div className="flex gap-2">
        {onDelete && <Button variant="danger" onClick={onDelete}><Trash2 size={17} /> {t('Hapus', 'Delete')}</Button>}
        <Button type="submit" className="flex-1">{t('Simpan', 'Save')}</Button>
      </div>
    </form>
  );
}

function Settings() {
  const { db } = useStore();
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    data.saveSettings({ teacherPhone: String(f.get('teacherPhone')).trim(), kasOpening: Number(f.get('kasOpening')) });
    toast(t('Pengaturan disimpan', 'Settings saved'));
  };
  return (
    <Card className="mt-8">
      <h2 className="mb-3 text-xl font-bold">{t('Pengaturan kelas', 'Class settings')}</h2>
      <form onSubmit={submit} className="grid items-end gap-3 sm:grid-cols-[1fr_1fr_auto]">
        <Field label={t('Nomor WhatsApp guru untuk orang tua', "Teachers' WhatsApp for parents")}><Input name="teacherPhone" type="tel" defaultValue={db.teacherPhone} /></Field>
        <Field label={t('Kas awal (Rp)', 'Opening Kas (Rp)')}><Input name="kasOpening" type="number" inputMode="numeric" step={1} required defaultValue={db.kasOpening} /></Field>
        <Button type="submit">{t('Simpan', 'Save')}</Button>
      </form>
    </Card>
  );
}
