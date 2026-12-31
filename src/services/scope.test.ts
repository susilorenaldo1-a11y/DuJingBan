import { describe, expect, it } from 'vitest';
import { ageFrom, sundaysOf } from '../lib/dates';
import { normalizePhone, waLink } from '../lib/phone';
import { can } from './permissions';
import { absentRun, activeSunday, attendanceRate, attendanceRecap, attendanceStreak, badgeSuggestions, findParent, getParentChildView, kasSummary, needsFollowUp, staffTotals, sundayStatus, ticketLevel } from './scope';
import { createSeed } from './seed';

const NOW = '2026-12-23';
const db = createSeed(NOW);

describe('agenda', () => {
  it('covers all 52 Sundays of 2026', () => {
    const days = sundaysOf(2026);
    expect(days).toHaveLength(52);
    expect([days[0], days[51]]).toEqual(['2026-01-04', '2026-12-27']);
  });
  it('carries the ten events from the brief', () => {
    expect(db.sundays.filter((s) => s.event).map((s) => `${s.date.slice(5)} ${s.event}`)).toEqual([
      '03-01 BAZAAR', '03-22 Baca Paritta', '05-10 CKP', '06-14 Galungan', '06-28 LIBUR',
      '07-19 PSRYP (PR di rumah)', '08-09 Peresmian Sekolah', '08-16 Lomba tgl 17', '08-30 Sembahyang Rebutan', '11-15 Qing Kou Ban',
    ]);
  });
  it('skips holidays and falls back to the last Sunday after the year ends', () => {
    expect(activeSunday(db, '2026-06-22').date).toBe('2026-07-05');
    expect(activeSunday(db, '2027-01-02').date).toBe('2026-12-27');
  });
  it('gives each Sunday one status', () => {
    const at = (d: string) => db.sundays.find((s) => s.date === d)!;
    expect(sundayStatus(at('2026-06-28'), NOW)).toBe('holiday');
    expect(sundayStatus(at('2026-03-01'), NOW)).toBe('completed');
    expect(sundayStatus(at('2026-03-01'), '2026-02-01')).toBe('special');
    expect(sundayStatus(at('2026-12-27'), NOW)).toBe('upcoming');
  });
  it('seeds on any date without failing', () => {
    for (const d of ['2025-12-01', '2026-01-04', '2026-07-01', '2027-05-01']) expect(createSeed(d).tasks.length).toBeGreaterThan(0);
  });
});

describe('attendance', () => {
  const h = (s: string) => [...s].map((c) => ({ status: ({ h: 'hadir', a: 'absen', l: 'libur' } as const)[c as 'h' | 'a' | 'l'] }));
  it('lets Libur pass through a streak', () => expect(attendanceStreak(h('hhlhah'))).toBe(3));
  it('leaves Libur out of the rate', () => expect(attendanceRate(h('hal'))).toBe(0.5));
  it('has no rate without records', () => expect(attendanceRate([])).toBeUndefined());
});

describe('phones and ages', () => {
  it('treats local and international forms as the same number', () => {
    expect(normalizePhone('0812-3456-789')).toBe(normalizePhone('+62 812 3456 789'));
    expect(waLink('0812 3456 789', 'a b')).toBe('https://wa.me/628123456789?text=a%20b');
  });
  it('counts birthdays', () => {
    expect(ageFrom('2018-12-24', NOW)).toBe(7);
    expect(ageFrom('2018-12-23', NOW)).toBe(8);
  });
});

describe('parent scope', () => {
  it('links siblings across both classes', () => {
    const view = getParentChildView(db, 'melati', NOW)!;
    expect(view.children.map((c) => c.klass)).toEqual(['kecil', 'besar']);
  });
  it('never exposes another family, contact details, tasks or kas', () => {
    for (const parent of db.parents) {
      const view = getParentChildView(db, parent.id, NOW)!;
      const ids = new Set(view.children.map((c) => c.id));
      const text = JSON.stringify(view);
      expect(ids.size).toBeGreaterThan(0);
      for (const s of db.students) {
        if (!ids.has(s.id)) expect(text).not.toContain(s.name);
        for (const secret of [s.address, s.father.phone, s.mother.phone]) expect(text).not.toContain(secret);
      }
      expect(Object.keys(view).sort()).toEqual(['children', 'events', 'parent', 'teacherPhone']);
      expect(text).not.toMatch(/checklist|assigneeId|kasOpening|sponsor/);
    }
  });
  it('shows a class note only once it is published', () => {
    const last = '2026-12-20';
    const note = (status: 'draft' | 'published') =>
      getParentChildView({ ...db, sundays: db.sundays.map((s) => (s.date === last ? { ...s, progressNote: 'RAHASIA', progressStatus: status } : s)) }, 'melati', NOW)!;
    expect(JSON.stringify(note('draft'))).not.toContain('RAHASIA');
    expect(JSON.stringify(note('published'))).toContain('RAHASIA');
  });
  it('finds a family by code or phone, and nothing for blanks', () => {
    expect(findParent(db, ' melati ')?.id).toBe('melati');
    expect(findParent(db, db.parents[0].phone)?.id).toBe(db.parents[0].id);
    for (const q of ['', '0', 'nope']) expect(findParent(db, q)).toBeUndefined();
  });
  it('returns nothing for an unknown parent', () => expect(getParentChildView(db, 'x')).toBeUndefined());
});

describe('permissions and suggestions', () => {
  it('keeps head-only work with the Head', () => {
    for (const role of ['mc', 'fumc', 'parent'] as const)
      for (const action of ['kas.manage', 'task.manage', 'agenda.edit', 'note.publish', 'student.edit'] as const) expect(can(role, action)).toBe(false);
    expect(can('parent', 'student.view')).toBe(false);
  });
  it('suggests only badges a child does not have', () => {
    const list = badgeSuggestions(db);
    expect(list.length).toBeGreaterThan(0);
    for (const s of list) expect(db.awards.some((a) => a.studentId === s.student.id && a.badgeId === s.badge.id)).toBe(false);
  });
  it('balances the kas', () => {
    const k = kasSummary(db);
    expect(k.balance).toBe(k.opening + k.income - k.expense);
  });
});

describe('recap', () => {
  const marks = Object.values(db.attendance);
  const n = (status: string) => marks.filter((m) => m === status).length;
  it('adds up to every mark in the year', () => {
    const r = attendanceRecap(db);
    expect([r.hadir, r.absen, r.libur]).toEqual([n('hadir'), n('absen'), n('libur')]);
    expect(r.rate).toBeCloseTo(n('hadir') / (n('hadir') + n('absen')));
  });
  it('splits cleanly by class and by month', () => {
    const all = attendanceRecap(db).hadir;
    expect(attendanceRecap(db, { klass: 'kecil' }).hadir + attendanceRecap(db, { klass: 'besar' }).hadir).toBe(all);
    expect(Array.from({ length: 12 }, (_, month) => attendanceRecap(db, { month }).hadir).reduce((a, b) => a + b)).toBe(all);
    expect(attendanceRecap(db).buckets.reduce((a, b) => a + b.hadir, 0)).toBe(all);
  });
  it('shows the Sundays of one month, without a rate for Libur', () => {
    const { buckets } = attendanceRecap(db, { month: 5 });
    expect(buckets.map((b) => b.key)).toEqual(['2026-06-07', '2026-06-14', '2026-06-21', '2026-06-28']);
    expect(buckets[3].rate).toBeUndefined();
  });
  it('follows up after two misses in a row, ignoring Libur', () => {
    expect(absentRun([{ status: 'absen' }, { status: 'libur' }, { status: 'absen' }, { status: 'hadir' }])).toBe(2);
    expect(needsFollowUp(db).every((r) => r.missed >= 2)).toBe(true);
  });
  it('keeps teacher attendance away from parents', () => {
    expect(staffTotals(db, 'mira').hadir).toBeGreaterThan(0);
    expect(can('parent', 'staff.attendance')).toBe(false);
    expect(JSON.stringify(getParentChildView(db, 'melati', NOW))).not.toContain('izin');
  });
});

describe('ticket recap', () => {
  it("colours totals like the teachers' sheet, compared with the highest", () => {
    expect([0, 1, 2, 3, 4, 5, 7, 10, 13].map((n) => ticketLevel(n, 13))).toEqual(['none', 'low', 'low', 'some', 'some', 'good', 'good', 'top', 'top']);
    expect(ticketLevel(0, 0)).toBe('none');
  });
});
