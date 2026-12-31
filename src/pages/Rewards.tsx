import { Pencil, Plus, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { BADGE_PICTURES, BADGE_TONES, BadgeCharacter, BadgeMedal } from '../components/BadgeMedal';
import { Suggestions } from '../components/Suggestions';
import { AddTickets, TicketRecap } from '../components/TicketRecap';
import { Button, Card, cx, Field, IconButton, Input, Modal, PageTitle, Pill, Segmented, Select } from '../components/ui';
import { SCORE_LABEL, t } from '../lib/i18n';
import { data, useStore } from '../services/data';
import { SCORE_KEYS, type Badge, type BadgeIcon, type BadgeRule, type ScoreKey } from '../types';

const ruleText = (r: BadgeRule) =>
  r.kind === 'manual'
    ? t('Dipilih langsung oleh guru', 'Chosen by the teachers')
    : r.kind === 'streak'
      ? t(`Disarankan setelah ${r.target} kali hadir berturut-turut`, `Suggested after ${r.target} Hadir in a row`)
      : r.kind === 'stars'
        ? t(`Disarankan setelah ${r.target} bintang`, `Suggested after ${r.target} stars`)
        : t(`Disarankan setelah ${r.target} poin ${SCORE_LABEL[r.key]}`, `Suggested after ${r.target} ${SCORE_LABEL[r.key]} points`);

export function Rewards({ onOpenStudent }: { onOpenStudent: (id: string) => void }) {
  const { db } = useStore();
  const [tab, setTab] = useState<'badges' | 'tickets'>('badges');
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Badge | 'new'>();
  const [reason, setReason] = useState('');

  return (
    <>
      <PageTitle title={t('Bintang dan lencana', 'Stars and badges')} hint={tab === 'badges' ? t('Lencana hanya disarankan otomatis. Guru yang memutuskan.', 'Badges are only suggested automatically. A teacher decides.') : t('Tiket Kelas Minggu setiap anak. Orang tua melihat jumlah milik anaknya sendiri.', "Every child's Sunday class tickets. Parents see only their own child's total.")}>
        {tab === 'badges'
          ? <Button onClick={() => setEditing('new')}><Plus size={18} /> {t('Lencana baru', 'New badge')}</Button>
          : <Button onClick={() => setAdding(true)}><Plus size={18} /> {t('Tambah tiket', 'Add tickets')}</Button>}
      </PageTitle>
      <Segmented
        label={t('Pilih bagian', 'Choose section')}
        value={tab}
        onChange={setTab}
        className="mb-5 max-w-md"
        options={[{ value: 'badges', label: t('Lencana', 'Badges') }, { value: 'tickets', label: t('Rekap tiket', 'Ticket recap') }]}
      />
      {tab === 'tickets' && <TicketRecap onOpenStudent={onOpenStudent} />}
      <AddTickets open={adding} onClose={() => setAdding(false)} />
      {tab === 'badges' && <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <ul className="grid gap-3 sm:grid-cols-2">
          {db.badges.map((b) => (
            <li key={b.id}>
              <Card className={cx('flex h-full gap-3', !b.active && 'opacity-65')}>
                <BadgeMedal badge={b} size={72} locked={!b.active} />
                <div className="min-w-0 flex-1">
                  <h2 className="leading-snug font-bold">{b.name}</h2>
                  <p className="text-[15px] text-soft">{b.description}</p>
                  <p className="mt-1.5 text-sm font-medium">{ruleText(b.rule)}</p>
                  <p className="mt-1.5">
                    <Pill tone={b.active ? 'neutral' : 'coral'}>{b.active ? t(`${db.awards.filter((a) => a.badgeId === b.id).length} anak`, `${db.awards.filter((a) => a.badgeId === b.id).length} children`) : t('Nonaktif', 'Off')}</Pill>
                  </p>
                </div>
                <IconButton label={t(`Ubah ${b.name}`, `Edit ${b.name}`)} onClick={() => setEditing(b)} className="-mt-1 -mr-1"><Pencil size={17} /></IconButton>
              </Card>
            </li>
          ))}
        </ul>
        <div className="space-y-5">
          <Suggestions />
          <Card>
            <h2 className="text-lg font-bold">{t('Alasan bintang', 'Star reasons')}</h2>
            <p className="text-soft">{t('Pilihan cepat saat memberi bintang.', 'Quick choices when giving a star.')}</p>
            <ul className="mt-2 divide-y divide-line">
              {db.starReasons.map((r) => (
                <li key={r} className="flex items-center justify-between gap-2">
                  <span className="font-medium">{r}</span>
                  <IconButton label={t(`Hapus ${r}`, `Remove ${r}`)} onClick={() => data.setStarReasons(db.starReasons.filter((x) => x !== r))}><X size={17} /></IconButton>
                </li>
              ))}
            </ul>
            <form
              className="mt-2 flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                const next = reason.trim();
                if (next && !db.starReasons.includes(next)) data.setStarReasons([...db.starReasons, next]);
                setReason('');
              }}
            >
              <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder={t('Alasan baru', 'New reason')} aria-label={t('Alasan baru', 'New reason')} />
              <Button type="submit" variant="quiet">{t('Tambah', 'Add')}</Button>
            </form>
          </Card>
        </div>
      </div>}
      <Modal open={Boolean(editing)} onClose={() => setEditing(undefined)} title={editing === 'new' ? t('Lencana baru', 'New badge') : t('Ubah lencana', 'Edit badge')}>
        <BadgeForm badge={editing === 'new' ? undefined : editing} onDone={() => setEditing(undefined)} />
      </Modal>
    </>
  );
}

function BadgeForm({ badge, onDone }: { badge?: Badge; onDone: () => void }) {
  const [tone, setTone] = useState(badge?.tone ?? 'jade');
  const [icon, setIcon] = useState<BadgeIcon>(badge?.icon ?? 'heart');
  const [active, setActive] = useState(badge?.active ?? true);
  // One select covers every rule: "manual", "streak", "stars" or a score category.
  const [rule, setRule] = useState<string>(badge ? (badge.rule.kind === 'score' ? badge.rule.key : badge.rule.kind) : 'manual');

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const target = Math.max(1, Number(f.get('target')) || 1);
    const next: BadgeRule =
      rule === 'manual' ? { kind: 'manual' } : rule === 'streak' || rule === 'stars' ? { kind: rule, target } : { kind: 'score', key: rule as ScoreKey, target };
    data.saveBadge({ id: badge?.id, name: String(f.get('name')).trim(), description: String(f.get('description')).trim(), tone, icon, active, rule: next });
    onDone();
  };

  return (
    <form onSubmit={submit} className="space-y-3">
      <div className="flex items-center gap-4">
        <BadgeMedal badge={{ tone, icon }} size={88} />
        <Field label={t('Nama lencana', 'Badge name')} className="flex-1"><Input name="name" required defaultValue={badge?.name} /></Field>
      </div>
      <Field label={t('Keterangan', 'Description')}><Input name="description" defaultValue={badge?.description} /></Field>
      <div role="group" aria-label={t('Warna', 'Colour')} className="flex flex-wrap gap-1.5">
        {BADGE_TONES.map((x) => (
          <button key={x} type="button" aria-label={x} aria-pressed={tone === x} onClick={() => setTone(x)} className={cx('press size-11 rounded-full border-4', tone === x ? 'border-ink' : 'border-paper')} style={{ background: `var(--color-${x})` }} />
        ))}
      </div>
      <div role="group" aria-label={t('Gambar', 'Picture')} className="flex flex-wrap gap-1.5">
        {BADGE_PICTURES.map((x) => (
          <button key={x} type="button" aria-label={x} aria-pressed={icon === x} onClick={() => setIcon(x)} className={cx('press grid size-14 place-items-center rounded-2xl border-2', icon === x ? 'border-jade bg-jade-wash' : 'border-line')}><BadgeCharacter icon={x} size={42} /></button>
        ))}
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)_6rem] gap-3">
        <Field label={t('Disarankan berdasarkan', 'Suggest based on')}>
          <Select value={rule} onChange={(e) => setRule(e.target.value)}>
            <option value="manual">{t('Pilihan guru saja', "Teacher's choice only")}</option>
            <option value="streak">{t('Hadir berturut-turut', 'Hadir in a row')}</option>
            <option value="stars">{t('Jumlah bintang', 'Number of stars')}</option>
            {SCORE_KEYS.map((k) => <option key={k} value={k}>{t('Poin', 'Points')}: {SCORE_LABEL[k]}</option>)}
          </Select>
        </Field>
        {rule !== 'manual' && <Field label={t('Target', 'Target')}><Input name="target" type="number" min={1} inputMode="numeric" defaultValue={badge && badge.rule.kind !== 'manual' ? badge.rule.target : 5} /></Field>}
      </div>
      <label className="flex min-h-11 items-center gap-3 font-medium">
        <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} className="size-5 accent-jade" /> {t('Lencana aktif', 'Badge is active')}
      </label>
      <Button type="submit" className="w-full">{t('Simpan lencana', 'Save badge')}</Button>
    </form>
  );
}
