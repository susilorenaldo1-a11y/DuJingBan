import { CalendarHeart, MessageCircle, Pencil, Star, Ticket, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { BadgeMedal } from '../components/BadgeMedal';
import { Avatar, Button, buttonClass, Card, ClassPill, ConfirmModal, cx, Field, IconButton, Input, Modal, Pill, Progress, Textarea } from '../components/ui';
import { addDays, formatDay, today } from '../lib/dates';
import { displayName, shortName } from '../lib/format';
import { ATTENDANCE_LABEL, SCORE_LABEL, t } from '../lib/i18n';
import { waLink } from '../lib/phone';
import { data, getLang } from '../services/data';
import type { ParentChild, ParentView } from '../services/scope';
import type { Attendance, ScoreKey } from '../types';

/** Receives the scoped view only. This file must never read the full database. */
export function Portal({ view, preview }: { view: ParentView; preview?: boolean }) {
  const [childId, setChildId] = useState(view.children[0]?.id);
  const child = view.children.find((c) => c.id === childId) ?? view.children[0];
  if (!child) return <Card>{t('Belum ada anak yang terhubung dengan nomor ini. Hubungi guru, ya.', 'No child is linked to this number yet. Please contact a teacher.')}</Card>;
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      {view.children.length > 1 && (
        <div role="group" aria-label={t('Pilih anak', 'Choose a child')} className="scroll-row -mx-4 flex gap-2 px-4 py-1 sm:mx-0 sm:px-0">
          {view.children.map((c) => (
            <button key={c.id} type="button" aria-pressed={c.id === child.id} onClick={() => setChildId(c.id)} className={cx('press flex min-h-14 shrink-0 items-center gap-2.5 rounded-full border py-1.5 pr-5 pl-2 font-bold', c.id === child.id ? 'border-jade bg-jade-wash' : 'border-line bg-paper')}>
              <Avatar name={shortName(c)} klass={c.klass} size={40} /> {shortName(c)}
            </button>
          ))}
        </div>
      )}
      <Child key={child.id} child={child} view={view} preview={preview} />
    </div>
  );
}

const DOT: Record<Attendance, string> = { hadir: 'bg-jade', absen: 'bg-coral', libur: 'bg-marigold' };
const HIGHLIGHTS: ScoreKey[] = ['tingkahLaku', 'kesopanan', 'tepatWaktu', 'catatanRapi', 'kuis'];

function Child({ child, view, preview }: { child: ParentChild; view: ParentView; preview?: boolean }) {
  const [limit, setLimit] = useState(5);
  const earned = child.badges.filter((b) => b.award).sort((a, b) => b.award!.date.localeCompare(a.award!.date));
  const locked = child.badges
    .filter((b) => !b.award)
    .sort((a, b) => (b.progress ? b.progress.value / b.progress.target : -1) - (a.progress ? a.progress.value / a.progress.target : -1));
  const best = Math.max(1, ...Object.values(child.scores));

  return (
    <>
      <section className="rounded-3xl bg-jade-deep p-5 text-white sm:p-7">
        <ClassPill klass={child.klass} />
        <h1 className="mt-2 text-[30px] leading-tight font-bold tracking-tight sm:text-[38px]">{displayName(child)}</h1>
        {child.encouragement && <p className="mt-1.5 max-w-[46ch] text-lg leading-snug text-white/90">“{child.encouragement}”</p>}
        <dl className="mt-5 grid grid-cols-3 gap-2 sm:max-w-md">
          {[
            [t('Bintang', 'Stars'), child.stars.length, <Star key="i" size={20} className="fill-marigold text-marigold" />],
            [t('Kehadiran', 'Attendance'), child.rate === undefined ? '-' : `${Math.round(child.rate * 100)}%`, <CalendarHeart key="i" size={20} className="text-marigold" />],
            [t('Tiket Minggu', 'Sunday tickets'), child.tickets, <Ticket key="i" size={20} className="text-marigold" />],
          ].map(([label, value, icon]) => (
            <div key={String(label)} className="flex flex-col-reverse">
              <dt className="text-sm text-white/85">{label}</dt>
              <dd className="flex items-center gap-1.5 text-[26px] font-bold tabular-nums">{icon}{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <Card>
        <h2 className="text-xl font-bold">{earned.length ? t(`${earned.length} lencana sudah didapat`, `${earned.length} ${earned.length === 1 ? 'badge' : 'badges'} earned`) : t('Lencana pertama menunggu', 'The first badge is waiting')}</h2>
        {earned.length > 0 && (
          <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {earned.map(({ badge, award }) => (
              <li key={badge.id} className="flex flex-col items-center rounded-3xl px-2.5 pt-4 pb-3.5 text-center" style={{ background: `var(--color-${badge.tone}-wash)` }}>
                <WigglyBadge badge={badge} />
                <h3 className="mt-2 leading-snug font-bold">{badge.name}</h3>
                <p className="mt-0.5 text-[15px] leading-snug">{award!.note || badge.description}</p>
                <p className="mt-1.5 flex flex-wrap items-center justify-center gap-1.5 text-sm text-soft">{award!.date >= addDays(today(), -14) && <Pill tone="coral">{t('Baru!', 'New!')}</Pill>}{formatDay(award!.date, getLang())}</p>
              </li>
            ))}
          </ul>
        )}
        {locked.length > 0 && (
          <>
            <h3 className="mt-6 mb-1 font-bold">{t('Lencana berikutnya', 'Next Badge')}</h3>
            <ul className="divide-y divide-line">
              {locked.map(({ badge, progress }) => (
                <li key={badge.id} className="flex items-center gap-3 py-3">
                  <BadgeMedal badge={badge} size={64} locked />
                  <div className="min-w-0 flex-1">
                    <p className="flex justify-between gap-2 font-semibold"><span>{badge.name}</span>{progress && <span className="font-medium text-soft tabular-nums">{Math.min(progress.value, progress.target)}/{progress.target}</span>}</p>
                    <p className="mb-1.5 text-sm text-soft">{progress && progress.value >= progress.target ? t('Target tercapai! Menunggu guru.', 'Target reached! Waiting for the teacher.') : badge.description}</p>
                    {progress && <Progress value={progress.value} max={progress.target} tone="bg-marigold" label={badge.name} />}
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </Card>

      <div className="grid items-start gap-5 md:grid-cols-2">
        <Card>
          <h2 className="mb-3 text-lg font-bold">{t('Poin tahun ini', 'Points this year')}</h2>
          <dl className="space-y-3">
            {(Object.keys(child.scores) as ScoreKey[]).map((k) => (
              <div key={k}>
                <div className="mb-1 flex justify-between"><dt className="font-medium">{SCORE_LABEL[k]}</dt><dd className="font-bold tabular-nums">{child.scores[k]}</dd></div>
                <Progress value={child.scores[k]} max={best} label={SCORE_LABEL[k]} />
              </div>
            ))}
          </dl>
        </Card>
        <Card>
          <h2 className="mb-1 text-lg font-bold">{t('Bintang terbaru', 'Recent stars')}</h2>
          {child.stars.length ? (
            <ul className="divide-y divide-line">
              {child.stars.slice(0, 6).map((s) => <li key={s.id} className="flex items-center gap-3 py-2.5"><Star size={18} className="shrink-0 fill-marigold text-marigold" /><span className="min-w-0 flex-1 font-medium">{s.reason}</span><span className="text-sm text-soft">{formatDay(s.date, getLang(), 'short')}</span></li>)}
            </ul>
          ) : <p className="text-soft">{t('Belum ada bintang.', 'No stars yet.')}</p>}
        </Card>
      </div>

      <Card>
        <h2 className="mb-2 text-lg font-bold">{t('Minggu terakhir', 'Recent Sundays')}</h2>
        <ol>
          {child.timeline.slice(0, limit).map((w, i, all) => {
            const high = HIGHLIGHTS.filter((k) => (w.scores[k] ?? 0) >= 4);
            return (
              <li key={w.date} className="relative flex gap-4 pb-5 last:pb-1">
                {i < all.length - 1 && <span aria-hidden className="absolute top-4 bottom-[-6px] left-[7px] w-0.5 bg-line" />}
                <span aria-hidden className={cx('relative mt-1.5 size-4 shrink-0 rounded-full border-[3px] border-paper outline-1 outline-line', DOT[w.status])} />
                <div className="min-w-0">
                  <p className="font-bold">{formatDay(w.date, getLang(), 'short')}, {ATTENDANCE_LABEL[w.status]}</p>
                  {high.length > 0 && <p className="mt-1 flex flex-wrap gap-1.5">{high.map((k) => <Pill key={k} tone="jade">{SCORE_LABEL[k]}</Pill>)}</p>}
                  {w.classNote && <p className="mt-1 text-[15px] text-soft">{w.classNote}</p>}
                </div>
              </li>
            );
          })}
        </ol>
        {child.timeline.length > limit && <Button variant="quiet" className="mt-2 w-full" onClick={() => setLimit((n) => n + 10)}>{t('Lihat sebelumnya', 'Show earlier')}</Button>}
      </Card>

      <div className="grid items-start gap-5 md:grid-cols-2">
        <Card>
          <h2 className="mb-1 text-lg font-bold">{t('Acara khusus berikutnya', 'Upcoming special events')}</h2>
          {view.events.length ? (
            <ul className="divide-y divide-line">{view.events.slice(0, 5).map((e) => <li key={e.date} className="flex gap-3 py-2.5"><span className="w-16 shrink-0 font-semibold">{formatDay(e.date, getLang(), 'short')}</span><span>{e.title}</span></li>)}</ul>
          ) : <p className="text-soft">{t('Tidak ada lagi acara khusus tahun ini.', 'No more special events this year.')}</p>}
        </Card>
        <MessageTeacher child={child} view={view} preview={preview} />
      </div>
    </>
  );
}

/** Tapping a badge makes it wiggle, just for fun. */
function WigglyBadge({ badge }: { badge: ParentChild['badges'][number]['badge'] }) {
  const [taps, setTaps] = useState(0);
  return (
    <button type="button" aria-label={badge.name} onClick={() => setTaps((n) => n + 1)} className="rounded-full">
      <span key={taps} className={cx('block', taps > 0 && 'wiggle')}><BadgeMedal badge={badge} size={104} /></span>
    </button>
  );
}

type Message = ParentChild['messages'][number];

function SentMessages({ messages, preview }: { messages: Message[]; preview?: boolean }) {
  const [editing, setEditing] = useState<Message>();
  const [deleting, setDeleting] = useState<Message>();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const run = async (work: Promise<void>, done: string) => {
    setBusy(true);
    try {
      await work;
      setEditing(undefined);
      toast(done);
    } catch {
      toast.error(t('Belum berhasil. Periksa koneksi lalu coba lagi.', 'That did not work. Check your connection and try again.'));
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      {messages.length > 0 && <h3 className="mt-4 font-bold">{t('Pesan terkirim', 'Sent messages')}</h3>}
      <ul className="divide-y divide-line">
        {[...messages].reverse().map((m) => (
          <li key={m.id} className="flex items-start gap-1 py-2">
            <div className="min-w-0 flex-1">
              <p className="text-sm text-soft">{formatDay(m.date, getLang(), 'short')}{m.edited && `, ${t('diubah', 'edited')}`}</p>
              <p className="break-words whitespace-pre-line">{m.text}</p>
            </div>
            {!preview && (
              <>
                <IconButton label={t('Ubah pesan', 'Edit message')} disabled={busy} onClick={() => { setText(m.text); setEditing(m); }}><Pencil size={17} /></IconButton>
                <IconButton label={t('Hapus pesan', 'Delete message')} disabled={busy} onClick={() => setDeleting(m)}><Trash2 size={17} /></IconButton>
              </>
            )}
          </li>
        ))}
      </ul>
      <Modal open={Boolean(editing)} onClose={() => setEditing(undefined)} title={t('Ubah pesan', 'Edit message')}>
        <Textarea value={text} onChange={(e) => setText(e.target.value)} rows={5} maxLength={2000} aria-label={t('Pesan untuk guru', 'Message the teacher')} />
        <Button className="mt-3 w-full" disabled={busy || !text.trim()} onClick={() => editing && run(data.editParentMessage(editing.id, text), t('Pesan diubah.', 'Message updated.'))}>{t('Simpan', 'Save')}</Button>
      </Modal>
      <ConfirmModal open={Boolean(deleting)} onClose={() => setDeleting(undefined)} title={t('Hapus pesan ini?', 'Delete this message?')} body={t('Guru juga tidak bisa melihatnya lagi.', 'The teachers will no longer see it either.')} action={t('Hapus', 'Delete')} onConfirm={() => deleting && run(data.deleteParentMessage(deleting.id), t('Pesan dihapus.', 'Message deleted.'))} />
    </>
  );
}

function MessageTeacher({ child, view, preview }: { child: ParentChild; view: ParentView; preview?: boolean }) {
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const send = async () => {
    setSending(true);
    try {
      await data.sendParentMessage(child.id, text);
      setText('');
      toast(t('Catatan disimpan untuk guru.', 'Note saved for the teacher.'));
    } catch {
      toast.error(t('Belum terkirim. Periksa koneksi lalu coba lagi.', 'Not sent. Check your connection and try again.'));
    } finally {
      setSending(false);
    }
  };
  return (
    <Card>
      <h2 className="mb-2 text-lg font-bold">{t('Pesan untuk guru', 'Message the teacher')}</h2>
      <Textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} disabled={preview} aria-label={t('Pesan untuk guru', 'Message the teacher')} placeholder={t(`Pertanyaan tentang ${shortName(child)}`, `A question about ${shortName(child)}`)} />
      {preview ? <p className="mt-1 text-sm text-soft">{t('Hanya orang tua yang bisa menulis di sini.', 'Only parents can write here.')}</p> : (
        <div className="mt-2 flex flex-wrap gap-2">
          <Button
            variant="quiet"
            className="flex-1"
            disabled={sending || !text.trim()}
            onClick={send}
          >
            {t('Simpan catatan', 'Save note')}
          </Button>
          {view.teacherPhone && <a className={buttonClass('primary', 'flex-1')} target="_blank" rel="noreferrer" href={waLink(view.teacherPhone, `Halo, saya ${view.parent.name}, orang tua ${displayName(child)}. ${text}`)}><MessageCircle size={18} /> WhatsApp</a>}
        </div>
      )}
      <SentMessages messages={child.messages} preview={preview} />
    </Card>
  );
}

export function ParentSignIn({ onSubmit, families }: { onSubmit: (query: string) => boolean; families: { code: string; name: string }[] }) {
  const [query, setQuery] = useState('');
  const [failed, setFailed] = useState(false);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    setFailed(!onSubmit(query));
  };
  return (
    <div className="mx-auto max-w-md pt-4 sm:pt-12">
      <h1 className="text-[30px] leading-tight font-bold tracking-tight">{t('Lihat perkembangan anak', "See your child's progress")}</h1>
      <p className="mt-2 text-soft">{t('Masukkan kode keluarga dari guru, atau nomor HP yang terdaftar.', 'Enter the family code from the teacher, or your registered phone number.')}</p>
      <form onSubmit={submit} className="mt-5 space-y-3">
        <Field label={t('Kode atau nomor HP', 'Code or phone number')}>
          <Input value={query} onChange={(e) => { setQuery(e.target.value); setFailed(false); }} autoCapitalize="characters" autoCorrect="off" enterKeyHint="go" aria-invalid={failed} aria-describedby="signin-error" />
        </Field>
        <p id="signin-error" role="alert" className="font-medium text-coral-ink empty:hidden">{failed && t('Tidak ditemukan. Periksa lagi atau tanya guru.', 'Not found. Check it again or ask a teacher.')}</p>
        <Button type="submit" className="w-full" disabled={!query.trim()}>{t('Lihat', 'Continue')}</Button>
      </form>
      <div className="mt-8 rounded-2xl bg-marigold-wash p-4">
        <p className="font-semibold text-marigold-ink">{t('Contoh keluarga untuk demo', 'Sample families for the demo')}</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {families.map((f) => <button key={f.code} type="button" onClick={() => onSubmit(f.code)} className="press min-h-11 rounded-xl bg-paper px-3 font-semibold">{f.name}</button>)}
        </div>
      </div>
    </div>
  );
}
