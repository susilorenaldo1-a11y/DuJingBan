import { ArrowDownLeft, ArrowUpRight, MessageCircle, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { Button, buttonClass, Card, cx, Empty, Field, FilterChip, IconButton, Input, Modal, PageTitle, Pill, Segmented, Select, Textarea, type Tone } from '../components/ui';
import { formatDay, today } from '../lib/dates';
import { rupiah } from '../lib/format';
import { prospectLabel, t } from '../lib/i18n';
import { waLink } from '../lib/phone';
import { data, getLang, useStore } from '../services/data';
import { kasSummary } from '../services/scope';
import { PROSPECT_STATUSES, type Evaluation, type Prospect, type ProspectStatus } from '../types';

export function Evaluations() {
  const { db } = useStore();
  const [editing, setEditing] = useState<Evaluation | 'new'>();
  const current = editing === 'new' ? undefined : editing;
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    data.saveEvaluation({ id: current?.id, date: String(f.get('date')), title: String(f.get('title')).trim(), points: String(f.get('points')).split('\n').map((x) => x.trim()).filter(Boolean) });
    setEditing(undefined);
  };
  return (
    <div className="max-w-3xl">
      <PageTitle title={t('Evaluasi kelas', 'Class evaluations')} hint={t('Catatan tim setelah kelas. Orang tua tidak melihat halaman ini.', 'Team notes after class. Parents never see this page.')}>
        <Button onClick={() => setEditing('new')}><Plus size={18} /> {t('Evaluasi baru', 'New evaluation')}</Button>
      </PageTitle>
      <div className="space-y-4">
        {[...db.evaluations].sort((a, b) => b.date.localeCompare(a.date)).map((ev) => (
          <Card key={ev.id}>
            <div className="flex items-start gap-2">
              <div className="min-w-0 flex-1">
                <h2 className="text-lg font-bold">{ev.title}</h2>
                <p className="text-soft">{formatDay(ev.date, getLang())}</p>
              </div>
              <IconButton label={t('Ubah', 'Edit')} onClick={() => setEditing(ev)}><Pencil size={17} /></IconButton>
            </div>
            <ul className="mt-2 list-disc space-y-1 pl-5 marker:text-jade">{ev.points.map((p, i) => <li key={i}>{p}</li>)}</ul>
          </Card>
        ))}
        {!db.evaluations.length && <Empty title={t('Belum ada evaluasi', 'No evaluations yet')}>{t('Tulis satu hal yang berjalan baik dan satu yang perlu diperbaiki.', 'Write one thing that went well and one to improve.')}</Empty>}
      </div>
      <Modal open={Boolean(editing)} onClose={() => setEditing(undefined)} title={current ? t('Ubah evaluasi', 'Edit evaluation') : t('Evaluasi baru', 'New evaluation')}>
        <form onSubmit={submit} className="space-y-3">
          <Field label={t('Judul', 'Title')}><Input name="title" required defaultValue={current?.title} /></Field>
          <Field label={t('Tanggal', 'Date')}><Input name="date" type="date" required defaultValue={current?.date ?? today()} /></Field>
          <Field label={t('Catatan, satu per baris', 'Notes, one per line')}><Textarea name="points" rows={6} required defaultValue={current?.points.join('\n')} /></Field>
          <div className="flex gap-2">
            {current && <Button variant="danger" onClick={() => { data.deleteEvaluation(current.id); setEditing(undefined); }}><Trash2 size={17} /> {t('Hapus', 'Delete')}</Button>}
            <Button type="submit" className="flex-1">{t('Simpan', 'Save')}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

const PROSPECT_TONE: Record<ProspectStatus, Tone> = { 'no-number': 'neutral', contacted: 'marigold', interested: 'leaf', declined: 'coral', joined: 'sky' };

export function Prospects() {
  const { db } = useStore();
  const [filter, setFilter] = useState<ProspectStatus | 'all'>('all');
  const [editing, setEditing] = useState<Prospect | 'new'>();
  const current = editing === 'new' ? undefined : editing;
  const list = db.prospects.filter((p) => filter === 'all' || p.status === filter);
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const get = (k: string) => String(f.get(k) ?? '').trim();
    data.saveProspect({ id: current?.id, name: get('name'), address: get('address'), phone: get('phone'), status: get('status') as ProspectStatus, invitedBy: get('invitedBy'), sponsor: get('sponsor') });
    setEditing(undefined);
  };
  return (
    <>
      <PageTitle title={t('Prospek kelas', 'Prospects')} hint={t('Anak yang mungkin bergabung, dan siapa yang mengajak.', 'Children who may join, and who invited them.')}>
        <Button onClick={() => setEditing('new')}><Plus size={18} /> {t('Tambah prospek', 'Add prospect')}</Button>
      </PageTitle>
      <div className="scroll-row -mx-4 mb-4 flex gap-2 px-4 py-1 sm:mx-0 sm:px-0">
        <FilterChip active={filter === 'all'} onClick={() => setFilter('all')}>{t('Semua', 'All')} {db.prospects.length}</FilterChip>
        {PROSPECT_STATUSES.map((s) => <FilterChip key={s} active={filter === s} onClick={() => setFilter(s)}>{prospectLabel(s)} {db.prospects.filter((p) => p.status === s).length}</FilterChip>)}
      </div>
      <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {list.map((p) => (
          <li key={p.id}>
            <Card className="flex h-full flex-col">
              <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1">
                  <h2 className="font-bold">{p.name}</h2>
                  <p className="text-[15px] text-soft">{p.address}</p>
                </div>
                <IconButton label={t(`Ubah ${p.name}`, `Edit ${p.name}`)} onClick={() => setEditing(p)} className="-mt-1.5 -mr-1.5"><Pencil size={17} /></IconButton>
              </div>
              <p className="my-2"><Pill tone={PROSPECT_TONE[p.status]}>{prospectLabel(p.status)}</Pill></p>
              <p className="mb-3 text-[15px] text-soft">Pengajak {p.invitedBy || '-'}, Penanggung {p.sponsor || '-'}</p>
              {p.phone && <a href={waLink(p.phone)} target="_blank" rel="noreferrer" className={buttonClass('quiet', 'mt-auto w-full')}><MessageCircle size={18} className="text-jade" /> WhatsApp {p.phone}</a>}
            </Card>
          </li>
        ))}
      </ul>
      {!list.length && <Empty title={t('Tidak ada prospek di sini', 'No prospects here')} />}
      <Modal open={Boolean(editing)} onClose={() => setEditing(undefined)} title={current ? t('Ubah prospek', 'Edit prospect') : t('Tambah prospek', 'Add prospect')}>
        <form onSubmit={submit} className="space-y-3">
          <Field label={t('Nama', 'Name')}><Input name="name" required defaultValue={current?.name} /></Field>
          <Field label={t('Alamat', 'Address')}><Input name="address" defaultValue={current?.address} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t('Nomor telepon', 'Phone')}><Input name="phone" type="tel" defaultValue={current?.phone} /></Field>
            <Field label={t('Keterangan', 'Status')}><Select name="status" defaultValue={current?.status ?? 'no-number'}>{PROSPECT_STATUSES.map((s) => <option key={s} value={s}>{prospectLabel(s)}</option>)}</Select></Field>
            <Field label="Pengajak"><Input name="invitedBy" defaultValue={current?.invitedBy} /></Field>
            <Field label="Penanggung"><Input name="sponsor" defaultValue={current?.sponsor} /></Field>
          </div>
          <div className="flex gap-2">
            {current && <Button variant="danger" onClick={() => { data.deleteProspect(current.id); setEditing(undefined); }}><Trash2 size={17} /> {t('Hapus', 'Delete')}</Button>}
            <Button type="submit" className="flex-1">{t('Simpan', 'Save')}</Button>
          </div>
        </form>
      </Modal>
    </>
  );
}

export function Kas() {
  const { db } = useStore();
  const sum = kasSummary(db);
  const [adding, setAdding] = useState(false);
  const [type, setType] = useState<'in' | 'out'>('out');
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    data.addKas({ date: String(f.get('date')), type, amount: Number(f.get('amount')), note: String(f.get('note')).trim() });
    setAdding(false);
  };
  return (
    <div className="max-w-3xl">
      <PageTitle title="Kas Du Jing"><Button onClick={() => setAdding(true)}><Plus size={18} /> {t('Catat kas', 'Add entry')}</Button></PageTitle>
      <div className="mb-5 rounded-3xl bg-jade-deep p-5 text-white sm:p-6">
        <p className="font-medium text-white/85">Sisa Kas</p>
        <p className="text-[34px] leading-tight font-bold tracking-tight tabular-nums">{rupiah(sum.balance)}</p>
        <dl className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-3">
          {[['Kas awal', sum.opening], ['Kas Masuk', sum.income], ['Pengeluaran', sum.expense]].map(([k, v]) => (
            <div key={k} className="flex justify-between gap-2 sm:block"><dt className="text-white/80">{k}</dt><dd className="font-semibold tabular-nums">{rupiah(Number(v))}</dd></div>
          ))}
        </dl>
      </div>
      {db.kas.length ? (
        <Card className="divide-y divide-line !p-0">
          {[...db.kas].sort((a, b) => b.date.localeCompare(a.date)).map((k) => (
            <div key={k.id} className="flex items-center gap-3 py-2 pr-2 pl-4">
              <span className={cx('grid size-9 shrink-0 place-items-center rounded-full', k.type === 'in' ? 'bg-jade-wash text-jade-deep' : 'bg-coral-wash text-coral-ink')}>{k.type === 'in' ? <ArrowDownLeft size={18} /> : <ArrowUpRight size={18} />}</span>
              <span className="min-w-0 flex-1"><span className="block font-semibold">{k.note || (k.type === 'in' ? 'Kas Masuk' : 'Pengeluaran')}</span><span className="text-sm text-soft">{formatDay(k.date, getLang())}</span></span>
              <span className="font-semibold tabular-nums">{k.type === 'in' ? '+' : '−'}{rupiah(k.amount)}</span>
              <IconButton label={t('Hapus catatan kas', 'Delete entry')} onClick={() => {
                data.deleteKas(k.id);
                toast(t('Catatan kas dihapus', 'Entry deleted'), { action: { label: t('Urungkan', 'Undo'), onClick: () => data.addKas(k) } });
              }}><Trash2 size={17} /></IconButton>
            </div>
          ))}
        </Card>
      ) : <Empty title={t('Belum ada catatan kas', 'No entries yet')} />}
      <Modal open={adding} onClose={() => setAdding(false)} title={t('Catat kas', 'Add entry')}>
        <form onSubmit={submit} className="space-y-3">
          <Segmented label={t('Jenis', 'Type')} value={type} onChange={setType} options={[{ value: 'in', label: 'Kas Masuk' }, { value: 'out', label: 'Pengeluaran' }]} />
          <Field label={t('Jumlah (Rp)', 'Amount (Rp)')}><Input name="amount" type="number" inputMode="numeric" min={1} required /></Field>
          <Field label={t('Tanggal', 'Date')}><Input name="date" type="date" required defaultValue={today()} /></Field>
          <Field label={t('Keterangan', 'Note')}><Input name="note" /></Field>
          <Button type="submit" className="w-full">{t('Simpan', 'Save')}</Button>
        </form>
      </Modal>
    </div>
  );
}
