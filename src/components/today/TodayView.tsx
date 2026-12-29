import { useCallback, useMemo, useState } from 'react';
import {
  ChevronRight,
  Flame,
  Plus,
  Sparkles,
  Trophy,
  Zap,
} from 'lucide-react';
import type { ChestOpenResult, SubjectInput } from '../../hooks/usePlsSturdyStore';
import type { DailyRecord, ItemType, SubjectTask } from '../../types';
import { GAME_ASSETS } from '../common/ItemIcon';
import { evaluateQuests, type QuestStatus } from '../../utils/quests';
import { SubjectFormModal } from '../plan/SubjectFormModal';
import { TaskCard } from './TaskCard';
import { ChestModal } from './ChestModal';
import { QuestsModal } from './QuestsCard';

interface TodayViewProps {
  subjects: SubjectTask[];
  records: Record<string, DailyRecord>;
  todayRecord: DailyRecord;
  inventory: Record<ItemType, number>;
  claimedQuestIds?: string[];
  pendingDoubleBooster: boolean;
  canClaimChest: boolean;
  maxChestsToday: number;
  lastChestClaimedDate: string | null;
  businessDate: string;
  onToggleTask: (subjectId: string) => void;
  onAdjustProgress: (subjectId: string, delta: number) => void;
  onOpenChest: () => ChestOpenResult | null;
  onClaimQuest: (quest: QuestStatus) => ChestOpenResult | null;
  onUseShield: (subjectId: string) => { ok: boolean; message: string };
  onUseDefer: (subjectId: string) => { ok: boolean; message: string };
  onActivateBooster: () => { ok: boolean; message: string };
  onAddSubject: (input: SubjectInput) => void;
  onUpdateSubject: (subjectId: string, input: SubjectInput) => void;
  onDeleteSubject: (subjectId: string) => void;
  onGoPlan: () => void;
  onToast: (message: string) => void;
}

export function TodayView({
  subjects,
  records,
  todayRecord,
  inventory,
  claimedQuestIds,
  pendingDoubleBooster,
  canClaimChest,
  maxChestsToday,
  lastChestClaimedDate,
  businessDate,
  onToggleTask,
  onAdjustProgress,
  onOpenChest,
  onClaimQuest,
  onUseShield,
  onUseDefer,
  onActivateBooster,
  onAddSubject,
  onUpdateSubject,
  onDeleteSubject,
  onGoPlan,
  onToast,
}: TodayViewProps) {
  const [chestResult, setChestResult] = useState<ChestOpenResult | null>(null);
  const [addSheetOpen, setAddSheetOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState<SubjectTask | null>(null);
  const handleEditSubject = useCallback((sub: SubjectTask) => {
    setEditingSubject(sub);
    setAddSheetOpen(true);
  }, []);

  const handleDeleteSubject = useCallback(
    (sub: SubjectTask) => {
      if (window.confirm(`[${sub.name}] 과목을 삭제할까요?`)) {
        onDeleteSubject(sub.id);
        onToast(`[${sub.name}] 과목이 삭제되었습니다.`);
      }
    },
    [onDeleteSubject, onToast],
  );

  const [questsModalOpen, setQuestsModalOpen] = useState(false);

  const subjectMap = useMemo(() => {
    const map = new Map<string, SubjectTask>();
    for (const s of subjects) map.set(s.id, s);
    return map;
  }, [subjects]);

  const entriesWithSubject = useMemo(
    () =>
      todayRecord.entries
        .map((entry) => ({ entry, subject: subjectMap.get(entry.subjectId) }))
        .filter((x): x is { entry: (typeof todayRecord.entries)[number]; subject: SubjectTask } => Boolean(x.subject)),
    [todayRecord.entries, subjectMap],
  );

  const completedCount = useMemo(
    () => entriesWithSubject.reduce((acc, x) => acc + (x.entry.isCompleted ? 1 : 0), 0),
    [entriesWithSubject],
  );
  const totalCount = entriesWithSubject.length;
  const overallPercent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  const totalStreak = useMemo(
    () => (subjects.length > 0 ? Math.min(...subjects.map((s) => s.currentStreak)) : 0),
    [subjects],
  );

  const handleOpenChest = useCallback(() => {
    const result = onOpenChest();
    if (result) {
      setChestResult(result);
    }
  }, [onOpenChest]);

  const handleClaimQuest = useCallback(
    (quest: QuestStatus) => {
      const result = onClaimQuest(quest);
      if (result) {
        setChestResult(result);
      }
    },
    [onClaimQuest],
  );

  const quests = useMemo(
    () => evaluateQuests(subjects, records, businessDate, claimedQuestIds),
    [subjects, records, businessDate, claimedQuestIds],
  );
  const claimableQuestCount = useMemo(
    () => quests.filter((q) => q.completed && !q.claimed).length,
    [quests],
  );

  const handleUseShield = useCallback(
    (subjectId: string) => {
      const res = onUseShield(subjectId);
      onToast(res.message);
    },
    [onUseShield, onToast],
  );

  const handleUseDefer = useCallback(
    (subjectId: string) => {
      const res = onUseDefer(subjectId);
      onToast(res.message);
    },
    [onUseDefer, onToast],
  );

  const handleActivateBooster = useCallback(() => {
    const res = onActivateBooster();
    onToast(res.message);
  }, [onActivateBooster, onToast]);

  const handleCloseForm = useCallback(() => {
    setAddSheetOpen(false);
    setEditingSubject(null);
  }, []);

  const handleSaveSubject = useCallback(
    (input: SubjectInput) => {
      if (editingSubject) {
        onUpdateSubject(editingSubject.id, input);
        onToast(`[${input.name}] 과목이 수정되었습니다.`);
      } else {
        onAddSubject(input);
        onToast(`[${input.name}] 학습이 추가되었습니다.`);
      }
      setEditingSubject(null);
    },
    [editingSubject, onAddSubject, onUpdateSubject, onToast],
  );

  const alreadyClaimedAll =
    todayRecord.chestClaimCount >= maxChestsToday ||
    (todayRecord.chestClaimCount === 0 && lastChestClaimedDate === businessDate);

  return (
    <div className="space-y-4">
      {/* 오늘 요약 카드 (solid elevated content surface — NO glass) */}
      <section className="surface-card rounded-[24px] p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-[12px] font-semibold text-[var(--label-secondary)] tracking-tight">
              오늘의 달성률
            </p>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-[36px] font-bold tracking-[-0.03em] text-[var(--label-primary)] leading-none tabular-nums">
                {overallPercent}%
              </span>
              <span className="text-[14px] font-semibold text-[var(--label-secondary)] tabular-nums">
                {completedCount} / {totalCount} 완료
              </span>
            </div>
          </div>

          <div className="flex flex-col items-end gap-2">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[var(--surface-secondary)] text-[var(--label-primary)] text-[12.5px] font-semibold tabular-nums">
              <Flame
                className={`w-4 h-4 ${totalStreak > 0 ? 'text-[var(--system-orange)]' : 'text-[var(--label-tertiary)]'}`}
                strokeWidth={2.2}
              />
              올클리어 {totalStreak}일
            </div>
            {todayRecord.doubleBoosterActive && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[var(--system-indigo-soft)] text-[var(--system-indigo)] text-[11px] font-semibold">
                <Zap className="w-3 h-3" strokeWidth={2.4} />
                더블 챌린지 활성 (+10% · 상자 2회)
              </span>
            )}
            {pendingDoubleBooster && !todayRecord.doubleBoosterActive && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-[11px] font-semibold">
                <Zap className="w-3 h-3" strokeWidth={2.2} />
                내일 더블 챌린지 예약됨
              </span>
            )}
          </div>
        </div>

        <div className="mt-4 h-2 w-full rounded-full bg-[var(--surface-secondary)] overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{
              width: `${overallPercent}%`,
              backgroundColor:
                overallPercent === 100 && totalCount > 0 ? 'var(--system-green)' : 'var(--accent)',
              transitionTimingFunction: 'var(--ease-apple-out)',
            }}
          />
        </div>

        {/* 올클리어 상자 액션 */}
        <div className="mt-4 flex items-center gap-2">
          <button
            type="button"
            onClick={handleOpenChest}
            disabled={!canClaimChest}
            className={`btn-press flex-1 h-12 rounded-[16px] px-4 flex items-center justify-center gap-2 text-[15px] font-semibold ${canClaimChest
                ? 'hover-accent bg-[var(--accent)] text-white'
                : 'bg-[var(--surface-secondary)] text-[var(--label-tertiary)] cursor-not-allowed'
              }`}
          >
            <img
              src={GAME_ASSETS.box}
              alt=""
              aria-hidden="true"
              draggable={false}
              decoding="async"
              className={`w-7 h-7 object-contain select-none pointer-events-none shrink-0 ${canClaimChest ? 'opacity-100' : 'opacity-45 grayscale-[45%]'
                }`}
            />
            {canClaimChest
              ? `올클리어 상자 열기 (${todayRecord.chestClaimCount + 1}/${maxChestsToday})`
              : alreadyClaimedAll && todayRecord.allCleared
                ? `오늘 상자 수령 완료 (${todayRecord.chestClaimCount}/${maxChestsToday})`
                : totalCount === 0
                  ? '오늘 배치된 할 일이 없습니다'
                  : '100% 완료 시 상자 오픈 가능'}
          </button>

          {inventory.double_booster > 0 && !pendingDoubleBooster && (
            <button
              type="button"
              onClick={handleActivateBooster}
              className="btn-press h-12 px-4 rounded-[16px] bg-[var(--system-indigo-soft)] text-[var(--system-indigo)] flex items-center gap-2 text-[13px] font-semibold shrink-0"
              title="내일 더블 상자 챌린지 예약"
            >
              <Zap className="w-4 h-4" strokeWidth={2.2} />
              부스터
            </button>
          )}
        </div>
      </section>

      {/* 오늘 할 일 목록 */}
      <section className="space-y-4">
        <div className="flex items-center justify-between px-2">
          <h2 className="text-[13px] font-semibold text-[var(--label-secondary)] tracking-tight uppercase">
            오늘의 할당량
          </h2>
          <span className="text-[12px] font-medium text-[var(--label-tertiary)]">
            새벽 5시(KST) 기준 자동 리셋
          </span>
        </div>

        {entriesWithSubject.length === 0 ? (
          <div className="surface-card rounded-[24px] p-8 text-center">
            <div className="w-12 h-12 rounded-[16px] bg-[var(--surface-secondary)] text-[var(--label-tertiary)] flex items-center justify-center mx-auto">
              <Sparkles className="w-6 h-6" strokeWidth={1.8} />
            </div>
            <p className="mt-4 text-[17px] font-semibold text-[var(--label-primary)]">
              {subjects.length === 0 ? '아직 등록된 과목이 없습니다' : '오늘은 모두 휴식 요일입니다'}
            </p>
            <p className="mt-2 text-[14px] text-[var(--label-secondary)]">
              계획 탭에서 과목과 주간 상한선을 설정하면 매일 자동으로 배치됩니다.
            </p>
            <button
              type="button"
              onClick={() => (subjects.length === 0 ? setAddSheetOpen(true) : onGoPlan())}
              className="btn-press hover-accent mt-4 inline-flex items-center gap-2 h-12 px-4 rounded-[16px] bg-[var(--accent)] text-white text-[14px] font-semibold"
            >
              <Plus className="w-4 h-4" strokeWidth={2.2} />
              {subjects.length === 0 ? '새 학습 추가하기' : '과목 관리로 이동'}
            </button>
          </div>
        ) : (
          entriesWithSubject.map(({ entry, subject }) => (
            <TaskCard
              key={entry.subjectId}
              entry={entry}
              subject={subject}
              canShield={inventory.shield_full > 0}
              canDefer={inventory.defer_ticket > 0}
              onToggleComplete={onToggleTask}
              onAdjustProgress={onAdjustProgress}
              onUseShield={handleUseShield}
              onUseDefer={handleUseDefer}
              onEdit={handleEditSubject}
              onDelete={handleDeleteSubject}
            />
          ))
        )}
      </section>

      {/* 퀘스트 & 마일스톤 모달 트리거 버튼 */}
      <button
        type="button"
        onClick={() => setQuestsModalOpen(true)}
        className="surface-card btn-press w-full rounded-[20px] p-4 flex items-center justify-between gap-3 text-left"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-[12px] bg-[var(--system-orange-soft)] text-[var(--system-orange)] flex items-center justify-center shrink-0">
            <Trophy className="w-5 h-5" strokeWidth={2.2} />
          </div>
          <div className="min-w-0">
            <h3 className="text-[15px] font-semibold text-[var(--label-primary)]">퀘스트 & 마일스톤</h3>
            <p className="text-[12px] text-[var(--label-secondary)] truncate">
              {claimableQuestCount > 0
                ? `받을 수 있는 보상 상자가 ${claimableQuestCount}개 있어요!`
                : '일일 퀘스트와 마일스톤 진행도 확인'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {claimableQuestCount > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-[var(--accent)] text-white text-[11px] font-semibold tabular-nums">
              {claimableQuestCount}
            </span>
          )}
          <ChevronRight className="w-4.5 h-4.5 text-[var(--label-tertiary)]" strokeWidth={2.2} />
        </div>
      </button>

      <QuestsModal
        open={questsModalOpen}
        quests={quests}
        onClose={() => setQuestsModalOpen(false)}
        onClaim={handleClaimQuest}
      />

      <ChestModal result={chestResult} onClose={() => setChestResult(null)} />

      <SubjectFormModal
        open={addSheetOpen}
        editing={editingSubject}
        onClose={handleCloseForm}
        onSave={handleSaveSubject}
      />
    </div>
  );
}
