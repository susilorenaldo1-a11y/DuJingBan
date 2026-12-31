import { ArrowRightLeft, MessageCircle, Pencil, Plus, Search, Star, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { DeleteStudent } from '../components/DeleteStudent';
import { MoveClass } from '../components/MoveClass';
import { StudentForm } from '../components/StudentForm';
import { Avatar, Button, Card, Empty, IconButton, Input, PageTitle, Pill, Segmented } from '../components/ui';
import { ageFrom, formatDay } from '../lib/dates';
import { displayName, shortName } from '../lib/format';
import { CLASS_LABEL, t } from '../lib/i18n';
import { waLink } from '../lib/phone';
import { getLang, useStore } from '../services/data';
import { can } from '../services/permissions';
import type { ClassId, Student } from '../types';

export function Students({ onOpenStudent }: { onOpenStudent: (id: string) => void }) {
  const { db, session } = useStore();
  const [klass, setKlass] = useState<ClassId>('kecil');
  const [query, setQuery] = useState('');
  const [moving, setMoving] = useState(false);
  const [adding, setAdding] = useState(false);
  // The last student stays in the dialogs while they fade out.
  const [picked, setPicked] = useState<Student>();
  const [dialog, setDialog] = useState<'edit' | 'delete'>();
  const manage = can(session.role, 'student.edit');
  const actions = (s: Student) => manage && (
    <>
      <IconButton label={t(`Ubah ${displayName(s)}`, `Edit ${displayName(s)}`)} onClick={() => { setPicked(s); setDialog('edit'); }}><Pencil size={18} /></IconButton>
      <IconButton label={t(`Hapus ${displayName(s)}`, `Delete ${displayName(s)}`)} onClick={() => { setPicked(s); setDialog('delete'); }}><Trash2 size={18} /></IconButton>
    </>
  );

  const q = query.trim().toLowerCase();
  const matches = (s: Student) => !q || [s.name, s.hanzi, s.nickname, s.father.name, s.mother.name, s.school].some((v) => v?.toLowerCase().includes(q));
  const list = db.students.filter((s) => s.klass === klass && matches(s));
  const count = (k: ClassId) => db.students.filter((s) => s.klass === k && matches(s)).length;
  const stars = (id: string) => db.stars.filter((s) => s.studentId === id).length;
  const badges = (id: string) => db.awards.filter((a) => a.studentId === id).length;

  return (
    <>
      <PageTitle title={t('Murid', 'Students')}>
        {manage && <Button variant="quiet" onClick={() => setMoving(true)}><ArrowRightLeft size={18} /> {t('Pindah kelas', 'Move class')}</Button>}
        {manage && <Button onClick={() => setAdding(true)}><Plus size={18} /> {t('Tambah murid', 'Add student')}</Button>}
      </PageTitle>
      <div className="mb-4 grid gap-3 md:grid-cols-[minmax(0,26rem)_minmax(0,20rem)] md:justify-between">
        <Segmented
          label={t('Pilih kelas', 'Choose class')}
          value={klass}
          onChange={setKlass}
          options={[
            { value: 'kecil', label: CLASS_LABEL.kecil, count: count('kecil') },
            { value: 'besar', label: CLASS_LABEL.besar, count: count('besar') },
          ]}
        />
        <div className="relative self-center">
          <Search size={18} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-soft" />
          <Input type="search" enterKeyHint="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('Cari nama atau orang tua', 'Search name or parent')} aria-label={t('Cari murid', 'Search students')} className="pl-10" />
        </div>
      </div>

      {!list.length && <Empty title={q ? t('Tidak ada yang cocok', 'No matches') : t('Belum ada murid', 'No students yet')}>{q ? t('Coba nama lain atau lihat kelas satunya.', 'Try another name, or look in the other class.') : t('Tambahkan murid pertama.', 'Add the first student.')}</Empty>}

      {list.length > 0 && (
        <>
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 min-[1400px]:hidden">
            {list.map((s) => (
              <li key={s.id}>
                <Card className="flex h-full flex-wrap items-center gap-x-2 gap-y-1 !p-3">
                  <button type="button" onClick={() => onOpenStudent(s.id)} className="press flex min-w-0 flex-1 basis-52 items-center gap-3 rounded-xl text-left">
                    <Avatar name={s.nickname || s.name} klass={s.klass} size={48} />
                    <span className="min-w-0">
                      <span className="block truncate font-bold">{displayName(s)}</span>
                      <span className="block truncate text-sm text-soft">{[s.grade, s.dob && `${ageFrom(s.dob)} ${t('thn', 'yrs')}`, s.mother.name || s.father.name].filter(Boolean).join(', ')}</span>
                      <RewardPill stars={stars(s.id)} badges={badges(s.id)} />
                    </span>
                  </button>
                  <div className="ml-auto flex items-center gap-0.5">{actions(s)}<WhatsApp student={s} /></div>
                </Card>
              </li>
            ))}
          </ul>
          <Card className="hidden overflow-x-auto !p-0 min-[1400px]:block">
            <table className="w-full text-left text-[15px]">
              <thead className="border-b border-line text-sm text-soft">
                <tr>
                  {['No', 'Nama', 'Lahir / Usia', 'Sekolah / Kelas', 'Alamat Rumah', 'Ayah', 'Ibu', t('Bintang', 'Stars'), ''].map((h, i) => (
                    <th key={i} className="px-2 py-3 font-semibold whitespace-nowrap first:pl-5">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {list.map((s, i) => (
                  <tr key={s.id} className="align-top">
                    <td className="py-3 pr-3 pl-5 text-soft tabular-nums">{i + 1}</td>
                    <td className="px-2 py-1.5">
                      <button type="button" onClick={() => onOpenStudent(s.id)} className="min-h-11 rounded-lg text-left whitespace-nowrap font-bold text-jade-deep underline-offset-4 hover:underline">
                        {displayName(s)}
                        {s.hanzi && <span className="block font-normal text-soft">{s.name}</span>}
                      </button>
                    </td>
                    <Two a={s.dob ? formatDay(s.dob, getLang()) : ''} b={[s.gender, s.dob && `${ageFrom(s.dob)} ${t('tahun', 'years')}`].filter(Boolean).join(', ')} nowrap />
                    <Two a={s.school} b={s.grade} />
                    <td className="max-w-40 px-2 py-3 text-soft">{s.address}</td>
                    <Two a={[s.father.name, s.father.strata].filter(Boolean).join(', ')} b={s.father.phone} />
                    <Two a={[s.mother.name, s.mother.strata].filter(Boolean).join(', ')} b={s.mother.phone} />
                    <td className="px-2 py-3"><RewardPill stars={stars(s.id)} badges={badges(s.id)} /></td>
                    <td className="py-1.5 pr-3"><div className="flex justify-end">{actions(s)}<WhatsApp student={s} /></div></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </>
      )}
      <MoveClass from={klass} open={moving} onClose={() => setMoving(false)} />
      <StudentForm open={adding} klass={klass} onClose={() => setAdding(false)} />
      <StudentForm open={dialog === 'edit'} student={picked} klass={picked?.klass ?? klass} onClose={() => setDialog(undefined)} />
      <DeleteStudent open={dialog === 'delete'} student={picked} onClose={() => setDialog(undefined)} />
    </>
  );
}

const Two = ({ a, b, nowrap }: { a: string; b: string; nowrap?: boolean }) => (
  <td className={`px-2 py-3 ${nowrap ? 'whitespace-nowrap' : ''}`}>{a || '-'}{b && <span className="block whitespace-nowrap text-soft">{b}</span>}</td>
);

const RewardPill = ({ stars, badges }: { stars: number; badges: number }) => (
  <Pill tone="marigold"><Star size={13} className="fill-marigold text-marigold" /> <span className="tabular-nums">{stars}{badges > 0 && ` + ${badges} ${t('lencana', badges === 1 ? 'badge' : 'badges')}`}</span></Pill>
);

function WhatsApp({ student: s }: { student: Student }) {
  const phone = s.mother.phone || s.father.phone;
  if (!phone) return null;
  const label = t(`WhatsApp orang tua ${shortName(s)}`, `WhatsApp ${shortName(s)}'s parent`);
  return (
    <a href={waLink(phone, `Halo, kami dari Du Jing Ban. Tentang ${shortName(s)}: `)} target="_blank" rel="noreferrer" aria-label={label} title={label} className="press grid size-11 shrink-0 place-items-center rounded-xl bg-jade-wash text-jade-deep">
      <MessageCircle size={20} />
    </a>
  );
}
