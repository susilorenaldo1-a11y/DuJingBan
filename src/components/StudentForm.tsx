import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { displayName } from '../lib/format';
import { CLASS_LABEL, t } from '../lib/i18n';
import { data, useStore } from '../services/data';
import type { ClassId, Student } from '../types';
import { Button, Field, Input, Modal, Select } from './ui';

export function StudentForm({ open, onClose, student, klass }: { open: boolean; onClose: () => void; student?: Student; klass: ClassId }) {
  return (
    <Modal open={open} onClose={onClose} title={student ? t('Ubah data murid', 'Edit student') : t('Tambah murid', 'Add student')}>
      <Form student={student} klass={klass} onClose={onClose} />
    </Modal>
  );
}

function Form({ student, klass, onClose }: { student?: Student; klass: ClassId; onClose: () => void }) {
  const { db } = useStore();
  const [gender, setGender] = useState(student?.gender ?? 'P');

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const get = (k: string) => String(f.get(k) ?? '').trim();
    const next = {
      id: student?.id,
      parentId: get('parentId') || undefined,
      klass: get('klass') as ClassId,
      name: get('name'),
      hanzi: get('hanzi') || undefined,
      nickname: get('nickname') || undefined,
      gender,
      dob: get('dob') || undefined,
      school: get('school'),
      grade: get('grade'),
      address: get('address'),
      father: { name: get('fName'), strata: get('fStrata'), phone: get('fPhone') },
      mother: { name: get('mName'), strata: get('mStrata'), phone: get('mPhone') },
      homePhone: get('homePhone'),
      tickets: student?.tickets ?? 0,
      encouragement: student?.encouragement ?? '',
    };
    data.saveStudent(next);
    toast(t(`${displayName(next)} disimpan`, `${displayName(next)} saved`));
    onClose();
  };

  const text = (name: string, label: string, value?: string, props?: object) => (
    <Field label={label}><Input name={name} defaultValue={value} {...props} /></Field>
  );

  return (
    <form onSubmit={submit} className="space-y-3">
      {text('name', t('Nama lengkap', 'Full name'), student?.name, { required: true, maxLength: 120, pattern: '.*\\S.*' })}
      <div className="grid gap-3 min-[400px]:grid-cols-2">
        {text('hanzi', t('Nama Mandarin', 'Chinese name'), student?.hanzi)}
        {text('nickname', t('Nama panggilan', 'Nickname'), student?.nickname)}
        <Field label="Du Jing">
          <Select name="klass" defaultValue={student?.klass ?? klass}>
            <option value="kecil">{CLASS_LABEL.kecil}</option>
            <option value="besar">{CLASS_LABEL.besar}</option>
          </Select>
        </Field>
        <Field label="Gender">
          <Select value={gender} onChange={(e) => setGender(e.target.value as 'L' | 'P')}>
            <option value="P">P</option>
            <option value="L">L</option>
          </Select>
        </Field>
        {text('dob', t('Tanggal Lahir', 'Date of birth'), student?.dob, { type: 'date' })}
        {text('grade', t('Kelas', 'Grade'), student?.grade, { placeholder: '3 SD' })}
      </div>
      {text('school', t('Sekolah', 'School'), student?.school)}
      {text('address', t('Alamat Rumah', 'Home address'), student?.address)}
      <div className="grid gap-3 min-[400px]:grid-cols-2">
        {text('fName', 'Ayah', student?.father.name)}
        {text('fStrata', 'Strata Ayah', student?.father.strata)}
        {text('mName', 'Ibu', student?.mother.name)}
        {text('mStrata', 'Strata Ibu', student?.mother.strata)}
        {text('fPhone', 'HP Ayah', student?.father.phone, { type: 'tel' })}
        {text('mPhone', 'HP Ibu', student?.mother.phone, { type: 'tel' })}
      </div>
      {text('homePhone', 'Tlp Rumah', student?.homePhone, { type: 'tel' })}
      <Field label={t('Akun keluarga (yang boleh melihat anak ini)', 'Family account (who may follow this child)')}>
        <Select name="parentId" defaultValue={student?.parentId ?? ''}>
          <option value="">{t('Otomatis dari nomor HP', 'Automatic, by phone number')}</option>
          {db.parents.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </Select>
      </Field>
      <Button type="submit" className="w-full">{t('Simpan', 'Save')}</Button>
    </form>
  );
}
