import { useState } from 'react';
import { formatDay } from '../lib/dates';
import { t } from '../lib/i18n';
import { data, getLang, useStore } from '../services/data';
import type { DayKey, Sunday, SundayKind } from '../types';
import { Button, Field, Input, Modal, Select } from './ui';

export function StaffSelect({ label, value, onChange }: { label: string; value?: string; onChange: (id: string | undefined) => void }) {
  const { db } = useStore();
  return (
    <Field label={label}>
      <Select value={value ?? ''} onChange={(e) => onChange(e.target.value || undefined)}>
        <option value="">{t('Belum dipilih', 'Not chosen')}</option>
        {db.staff.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
      </Select>
    </Field>
  );
}

export function SundayEditor({ date, onClose }: { date?: DayKey; onClose: () => void }) {
  const { db } = useStore();
  const [last, setLast] = useState(date);
  if (date && date !== last) setLast(date);
  const sunday = db.sundays.find((s) => s.date === last);
  return (
    <Modal open={Boolean(date && sunday)} onClose={onClose} title={sunday ? formatDay(sunday.date, getLang(), 'long') : ''}>
      {sunday && <Form key={sunday.date} sunday={sunday} onClose={onClose} />}
    </Modal>
  );
}

function Form({ sunday, onClose }: { sunday: Sunday; onClose: () => void }) {
  const [draft, setDraft] = useState(sunday);
  const set = (changes: Partial<Sunday>) => setDraft({ ...draft, ...changes });
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        const { kind, topic, mcId, fuMcId } = draft;
        data.updateSunday(sunday.date, { kind, topic: topic.trim(), event: kind === 'regular' ? undefined : draft.event?.trim() || undefined, mcId, fuMcId });
        onClose();
      }}
    >
      <Field label={t('Jenis', 'Type')}>
        <Select value={draft.kind} onChange={(e) => set({ kind: e.target.value as SundayKind })}>
          <option value="regular">{t('Kelas biasa', 'Regular class')}</option>
          <option value="special">{t('Acara khusus', 'Special event')}</option>
          <option value="holiday">{t('Libur', 'Holiday')}</option>
        </Select>
      </Field>
      {draft.kind !== 'regular' && <Field label={t('Nama acara', 'Event name')}><Input required value={draft.event ?? ''} onChange={(e) => set({ event: e.target.value })} /></Field>}
      <Field label={t('Topik atau menu', 'Topic or menu')}><Input value={draft.topic} onChange={(e) => set({ topic: e.target.value })} /></Field>
      <div className="grid grid-cols-2 gap-3">
        <StaffSelect label="MC" value={draft.mcId} onChange={(mcId) => set({ mcId })} />
        <StaffSelect label="Fu MC" value={draft.fuMcId} onChange={(fuMcId) => set({ fuMcId })} />
      </div>
      <Button type="submit" className="w-full">{t('Simpan', 'Save')}</Button>
    </form>
  );
}
