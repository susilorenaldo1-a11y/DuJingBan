import { Pencil, Pin, Plus, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { Button, Card, ConfirmModal, Empty, Field, IconButton, Input, Modal, PageTitle, Pill, Select, Textarea } from '../components/ui';
import { formatDay, today } from '../lib/dates';
import { t } from '../lib/i18n';
import { data, getLang, useStore } from '../services/data';
import { can } from '../services/permissions';
import { announcementsFor } from '../services/scope';
import type { Announcement } from '../types';

/** Everyone reads this page. Only the Ketua writes on it. */
export function Announcements() {
  const { db, session } = useStore();
  const [editing, setEditing] = useState<Announcement | 'new'>();
  const [deleting, setDeleting] = useState<Announcement>();
  const manage = can(session.role, 'announcement.manage');
  const list = announcementsFor(db, session.role);
  const current = editing === 'new' ? undefined : editing;

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const get = (k: string) => String(f.get(k) ?? '').trim();
    data.saveAnnouncement({ id: current?.id, title: get('title'), body: get('body'), date: get('date'), audience: get('audience') as Announcement['audience'], pinned: f.get('pinned') === 'on' });
    toast(t('Pengumuman disimpan', 'Announcement saved'));
    setEditing(undefined);
  };

  return (
    <div className="mx-auto max-w-3xl">
      <PageTitle title={t('Pengumuman', 'Announcements')} hint={manage ? t('Kabar untuk guru dan orang tua.', 'News for teachers and parents.') : undefined}>
        {manage && <Button onClick={() => setEditing('new')}><Plus size={18} /> {t('Buat pengumuman', 'New announcement')}</Button>}
      </PageTitle>
      <ul className="space-y-3">
        {list.map((a) => (
          <li key={a.id}>
            <Card>
              <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1">
                  <h2 className="text-lg leading-snug font-bold break-words">{a.title}</h2>
                  <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-soft">
                    {formatDay(a.date, getLang())}
                    {a.pinned && <Pill tone="marigold"><Pin size={12} /> {t('Penting', 'Important')}</Pill>}
                    {session.role !== 'parent' && <Pill tone={a.audience === 'all' ? 'jade' : 'neutral'}>{a.audience === 'all' ? t('Guru dan orang tua', 'Teachers and parents') : t('Guru saja', 'Teachers only')}</Pill>}
                  </p>
                </div>
                {manage && (
                  <div className="-mt-1.5 -mr-1.5 flex">
                    <IconButton label={t(`Ubah ${a.title}`, `Edit ${a.title}`)} onClick={() => setEditing(a)}><Pencil size={17} /></IconButton>
                    <IconButton label={t(`Hapus ${a.title}`, `Delete ${a.title}`)} onClick={() => setDeleting(a)}><Trash2 size={17} /></IconButton>
                  </div>
                )}
              </div>
              {a.body && <p className="mt-2 break-words whitespace-pre-line">{a.body}</p>}
            </Card>
          </li>
        ))}
      </ul>
      {!list.length && <Empty title={t('Belum ada pengumuman', 'No announcements yet')}>{t('Kabar dari kelas akan muncul di sini.', 'News from the class will appear here.')}</Empty>}

      <Modal open={Boolean(editing)} onClose={() => setEditing(undefined)} title={current ? t('Ubah pengumuman', 'Edit announcement') : t('Pengumuman baru', 'New announcement')}>
        <form onSubmit={submit} className="space-y-3">
          <Field label={t('Judul', 'Title')}><Input name="title" required maxLength={200} pattern=".*\S.*" defaultValue={current?.title} /></Field>
          <Field label={t('Isi', 'Message')}><Textarea name="body" rows={5} maxLength={5000} defaultValue={current?.body} /></Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={t('Untuk', 'For')}>
              <Select name="audience" defaultValue={current?.audience ?? 'all'}>
                <option value="all">{t('Guru dan orang tua', 'Teachers and parents')}</option>
                <option value="staff">{t('Guru saja', 'Teachers only')}</option>
              </Select>
            </Field>
            <Field label={t('Tanggal', 'Date')}><Input name="date" type="date" required defaultValue={current?.date ?? today()} /></Field>
          </div>
          <label className="flex min-h-11 items-center gap-3 font-medium">
            <input type="checkbox" name="pinned" defaultChecked={current?.pinned} className="size-5 accent-jade" /> {t('Penting, tampilkan paling atas', 'Important, keep at the top')}
          </label>
          <Button type="submit" className="w-full">{t('Simpan', 'Save')}</Button>
        </form>
      </Modal>
      <ConfirmModal open={Boolean(deleting)} onClose={() => setDeleting(undefined)} title={t('Hapus pengumuman ini?', 'Delete this announcement?')} body={deleting?.title ?? ''} action={t('Hapus', 'Delete')} onConfirm={() => deleting && data.deleteAnnouncement(deleting.id)} />
    </div>
  );
}
