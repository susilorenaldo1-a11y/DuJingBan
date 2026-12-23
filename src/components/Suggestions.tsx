import { Sparkles } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { toast } from 'sonner';
import { displayName, shortName } from '../lib/format';
import { SCORE_LABEL, t } from '../lib/i18n';
import { data, useStore } from '../services/data';
import { badgeSuggestions, type BadgeSuggestion } from '../services/scope';
import { BadgeMedal } from './BadgeMedal';
import { Button, Card } from './ui';

const why = ({ badge: { rule }, progress }: BadgeSuggestion) => {
  if (rule.kind === 'streak') return t(`Hadir ${progress.value} kali berturut-turut`, `Present ${progress.value} times in a row`);
  if (rule.kind === 'stars') return t(`Sudah punya ${progress.value} bintang`, `Has ${progress.value} stars`);
  if (rule.kind === 'score') return `${SCORE_LABEL[rule.key]} ${progress.value} ${t('poin', 'points')}`;
  return '';
};

export function Suggestions({ limit }: { limit?: number }) {
  const { db } = useStore();
  const all = badgeSuggestions(db);
  if (!all.length) return null;
  return (
    <Card>
      <h2 className="flex items-center gap-2 text-lg font-bold"><Sparkles size={20} className="text-marigold" /> {t('Siap dapat lencana', 'Ready for a badge')}</h2>
      <ul className="mt-2 divide-y divide-line">
        <AnimatePresence initial={false} mode="popLayout">
          {all.slice(0, limit).map((s) => (
            <motion.li key={`${s.student.id}-${s.badge.id}`} exit={{ opacity: 0, transform: 'scale(0.97)' }} transition={{ duration: 0.16 }} className="flex items-center gap-3 py-2.5">
              <BadgeMedal badge={s.badge} size={48} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{displayName(s.student)}</p>
                <p className="text-sm text-soft">{s.badge.name}. {why(s)}</p>
              </div>
              <Button
                onClick={() => {
                  data.awardBadge(s.student.id, s.badge.id);
                  toast(t(`${shortName(s.student)} mendapat ${s.badge.name}!`, `${shortName(s.student)} earned ${s.badge.name}!`), {
                    action: { label: t('Urungkan', 'Undo'), onClick: () => data.removeBadgeAward(s.student.id, s.badge.id) },
                  });
                }}
              >
                {t('Berikan', 'Award')}
              </Button>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
      {limit && all.length > limit && <p className="pt-2 text-soft">{t(`${all.length - limit} lagi di halaman Bintang.`, `${all.length - limit} more on the Stars page.`)}</p>}
    </Card>
  );
}
