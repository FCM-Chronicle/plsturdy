import { useCallback, useMemo, useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  Flame,
  Pencil,
  Plus,
  RefreshCw,
  Settings2,
  Trash2,
  TrendingUp,
  Video,
} from 'lucide-react';
import {
  formatStudyDurationKorean,
  type ScheduleBlockInput,
  type SubjectInput,
} from '../../hooks/usePlsSturdyStore';
import type {
  ActiveStudyTimer,
  BattleHitFeedback,
  DailyRecord,
  ScheduleBlock,
  StudySession,
  SubjectTask,
  TimerSubject,
} from '../../types';
import { DAY_LABELS } from '../../utils/dateUtils';
import {
  calculateDailyTarget,
  getDailyMaxFromWeeklyCap,
  previewOverloadSchedule,
} from '../../utils/overloadFormula';
import { DailyTimetableCard } from './DailyTimetableCard';
import { StudyTimerCard } from './StudyTimerCard';
import { SubjectFormModal } from './SubjectFormModal';

interface PlanViewProps {
  subjects: SubjectTask[];
  records: Record<string, DailyRecord>;
  businessDate: string;
  scheduleBlocks: ScheduleBlock[];
  timerSubjects: TimerSubject[];
  activeTimer: ActiveStudyTimer | null;
  todayStudySeconds: Record<string, number>;
  recentSessions: StudySession[];
  isActive?: boolean;
  onAddSubject: (input: SubjectInput) => void;
  onUpdateSubject: (id: string, input: SubjectInput) => void;
  onDeleteSubject: (id: string) => void;
  onRedistribute: () => { ok: boolean; message: string };
  onAddScheduleBlock: (input: ScheduleBlockInput) => void;
  onUpdateScheduleBlock: (id: string, input: ScheduleBlockInput) => void;
  onDeleteScheduleBlock: (id: string) => void;
  onAddTimerSubject: (
    name: string,
    color?: string,
  ) => { ok: boolean; message: string; subject?: TimerSubject };
  onUpdateTimerSubjectColor: (subjectId: string, color: string) => void;
  onRemoveTimerSubject: (subjectId: string) => { savedSeconds: number; savedSubjectName?: string };
  onSelectTimerSubject: (subjectId: string) => { savedSeconds: number; savedSubjectName?: string };
  onStartTimer: (subjectId: string) => { savedSeconds: number; savedSubjectName?: string };
  onPauseTimer: () => void;
  onStopAndSaveTimer: () => { savedSeconds: number; savedSubjectName?: string; rpgHit?: BattleHitFeedback };
  onDiscardTimer: () => void;
  onToast: (message: string) => void;
  timerAttackRemainderSec?: number;
}

export function PlanView({
  subjects,
  records,
  businessDate,
  scheduleBlocks,
  timerSubjects,
  activeTimer,
  todayStudySeconds,
  recentSessions,
  isActive = true,
  onAddSubject,
  onUpdateSubject,
  onDeleteSubject,
  onRedistribute,
  onAddScheduleBlock,
  onUpdateScheduleBlock,
  onDeleteScheduleBlock,
  onAddTimerSubject,
  onUpdateTimerSubjectColor,
  onRemoveTimerSubject,
  onSelectTimerSubject,
  onStartTimer,
  onPauseTimer,
  onStopAndSaveTimer,
  onDiscardTimer,
  onToast,
  timerAttackRemainderSec = 0,
}: PlanViewProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<SubjectTask | null>(null);
  const [subjectsExpanded, setSubjectsExpanded] = useState(false);

  const openAdd = useCallback(() => {
    setEditing(null);
    setModalOpen(true);
  }, []);

  const openEdit = (subject: SubjectTask) => {
    setEditing(subject);
    setModalOpen(true);
  };

  const handleSave = (input: SubjectInput) => {
    if (editing) {
      onUpdateSubject(editing.id, input);
      onToast(`[${input.name}] 과목이 수정되었습니다.`);
    } else {
      onAddSubject(input);
      onToast(`[${input.name}] 과목이 추가되었습니다.`);
    }
  };

  const handleDelete = (subject: SubjectTask) => {
    if (window.confirm(`[${subject.name}] 과목을 삭제할까요? 기존 날짜 기록은 유지됩니다.`)) {
      onDeleteSubject(subject.id);
      onToast(`[${subject.name}] 과목이 삭제되었습니다.`);
    }
  };

  const handleStartSubjectTimer = useCallback(
    (subjectId: string) => {
      const res = onStartTimer(subjectId);
      const targetName =
        timerSubjects.find((s) => s.id === subjectId)?.name ??
        subjects.find((s) => s.id === subjectId)?.name ??
        '과목';
      if (res.savedSeconds > 0 && res.savedSubjectName) {
        onToast(
          `[${res.savedSubjectName}] ${formatStudyDurationKorean(res.savedSeconds)} 자동 저장 후 [${targetName}] 시작`,
        );
      } else {
        onToast(`[${targetName}] 집중 타이머를 시작했습니다.`);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [onStartTimer, onToast, timerSubjects, subjects],
  );

  const closeModal = useCallback(() => setModalOpen(false), []);

  const subjectCards = useMemo(
    () =>
      subjects.map((subject) => {
        const todayCalc = calculateDailyTarget(subject, records, businessDate);
        const dailyCap = getDailyMaxFromWeeklyCap(subject);
        const preview = previewOverloadSchedule(subject);
        const nextWeek = preview[1];
        const unit = subject.type === 'lecture' ? '강' : '문제';
        const restLabel =
          subject.restDays.length === 0
            ? '휴식일 없음'
            : `휴식: ${subject.restDays.map((d) => DAY_LABELS[d]).join(', ')}`;

        return { subject, todayCalc, dailyCap, nextWeek, unit, restLabel };
      }),
    [subjects, records, businessDate],
  );

  return (
    <div className="space-y-4">
      {/* 1) 글래스 과목 포커스 공부 타이머 */}
      <StudyTimerCard
        timerSubjects={timerSubjects}
        taskSubjects={subjects}
        activeTimer={activeTimer}
        todayStudySeconds={todayStudySeconds}
        recentSessions={recentSessions}
        businessDate={businessDate}
        isActive={isActive}
        onAddTimerSubject={onAddTimerSubject}
        onUpdateTimerSubjectColor={onUpdateTimerSubjectColor}
        onRemoveTimerSubject={onRemoveTimerSubject}
        onSelectSubject={onSelectTimerSubject}
        onStart={onStartTimer}
        onPause={onPauseTimer}
        onStopAndSave={onStopAndSaveTimer}
        onDiscard={onDiscardTimer}
        onToast={onToast}
        timerAttackRemainderSec={timerAttackRemainderSec}
      />

      {/* 2) 하루 시간표 (타임테이블) */}
      <DailyTimetableCard
        blocks={scheduleBlocks}
        businessDate={businessDate}
        timerSubjects={timerSubjects}
        taskSubjects={subjects}
        onAddBlock={onAddScheduleBlock}
        onUpdateBlock={onUpdateScheduleBlock}
        onDeleteBlock={onDeleteScheduleBlock}
        onStartSubjectTimer={handleStartSubjectTimer}
        onToast={onToast}
      />

      {/* 3) 과목 자동 계획 & 과부하 관리 (접이식) */}
      <section className="surface-card rounded-[24px] p-4">
        <button
          type="button"
          onClick={() => setSubjectsExpanded((v) => !v)}
          className="w-full flex items-center justify-between gap-3 text-left bg-transparent border-0 cursor-pointer p-1"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-[12px] bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center shrink-0">
              <Settings2 className="w-5 h-5" strokeWidth={2.1} />
            </div>
            <div className="min-w-0">
              <h3 className="text-[15.5px] font-semibold text-[var(--label-primary)]">
                과목 & 과부하 설정 ({subjects.length})
              </h3>
              <p className="text-[12px] text-[var(--label-secondary)] truncate">
                주간 상한, 증가율, 밀린 할당량 1/N 재분배 관리
              </p>
            </div>
          </div>
          <ChevronDown
            className={`w-5 h-5 text-[var(--label-tertiary)] shrink-0 transition-transform duration-200 ${
              subjectsExpanded ? 'rotate-180' : ''
            }`}
            strokeWidth={2.1}
          />
        </button>

        {subjectsExpanded && (
          <div className="mt-4 pt-4 border-t border-[var(--separator)] space-y-3">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={openAdd}
                className="btn-press hover-accent h-10 px-3.5 rounded-[12px] bg-[var(--accent)] text-white flex items-center justify-center gap-1.5 text-[13.5px] font-semibold shrink-0"
              >
                <Plus className="w-4 h-4" strokeWidth={2.2} />
                과목 추가
              </button>
              <button
                type="button"
                onClick={() => {
                  const res = onRedistribute();
                  onToast(res.message);
                }}
                className="btn-press flex-1 h-10 px-3 rounded-[12px] bg-[var(--surface-secondary)] text-[var(--label-primary)] flex items-center justify-center gap-1.5 text-[13px] font-semibold min-w-0"
              >
                <RefreshCw className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" strokeWidth={2.1} />
                <span className="truncate">밀린 양 1/N 재분배</span>
              </button>
            </div>

            {subjects.length === 0 ? (
              <div className="surface-inset rounded-[18px] p-6 text-center">
                <p className="text-[15px] font-semibold text-[var(--label-primary)]">등록된 과목이 없습니다</p>
                <p className="mt-1 text-[13px] text-[var(--label-secondary)]">
                  과목을 추가하면 시간표와 포커스 타이머에도 연결할 수 있습니다.
                </p>
              </div>
            ) : (
              subjectCards.map(({ subject, todayCalc, dailyCap, nextWeek, unit, restLabel }) => (
                <div key={subject.id} className="surface-inset rounded-[18px] p-3.5 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-semibold ${
                            subject.type === 'lecture'
                              ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                              : 'bg-[var(--system-indigo-soft)] text-[var(--system-indigo)]'
                          }`}
                        >
                          {subject.type === 'lecture' ? (
                            <Video className="w-3 h-3" strokeWidth={2.2} />
                          ) : (
                            <BookOpen className="w-3 h-3" strokeWidth={2.2} />
                          )}
                          {subject.type === 'lecture' ? '인강' : '문제집'}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-[var(--surface-elevated)] text-[var(--label-secondary)] text-[10.5px] font-medium">
                          {restLabel}
                        </span>
                        {subject.deferredAmount > 0 && (
                          <span className="px-2 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-[10.5px] font-semibold tabular-nums">
                            내일 이월 +{subject.deferredAmount}
                          </span>
                        )}
                      </div>
                      <h4 className="mt-1.5 text-[15.5px] font-semibold text-[var(--label-primary)] truncate">
                        {subject.name}
                      </h4>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEdit(subject)}
                        aria-label={`${subject.name} 수정`}
                        className="btn-press hover-tint w-8 h-8 rounded-full flex items-center justify-center text-[var(--label-secondary)]"
                      >
                        <Pencil className="w-4 h-4" strokeWidth={1.9} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(subject)}
                        aria-label={`${subject.name} 삭제`}
                        className="btn-press w-8 h-8 rounded-full flex items-center justify-center text-[var(--label-tertiary)] hover:text-[var(--system-red)]"
                      >
                        <Trash2 className="w-4 h-4" strokeWidth={1.9} />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5 text-center">
                    <div className="rounded-[10px] bg-[var(--surface-elevated)]/70 py-2 px-1.5">
                      <div className="text-[10.5px] font-medium text-[var(--label-secondary)]">현재 목표</div>
                      <div className="mt-0.5 text-[14px] font-semibold text-[var(--label-primary)] tabular-nums">
                        {todayCalc.amount}
                        <span className="text-[10.5px] font-medium text-[var(--label-tertiary)]">{unit}</span>
                      </div>
                    </div>
                    <div className="rounded-[10px] bg-[var(--surface-elevated)]/70 py-2 px-1.5">
                      <div className="text-[10.5px] font-medium text-[var(--label-secondary)]">주간 상한</div>
                      <div className="mt-0.5 text-[14px] font-semibold text-[var(--label-primary)] tabular-nums">
                        {subject.weeklyCap}
                        <span className="text-[10.5px] font-medium text-[var(--label-tertiary)]"> ({dailyCap})</span>
                      </div>
                    </div>
                    <div className="rounded-[10px] bg-[var(--surface-elevated)]/70 py-2 px-1.5">
                      <div className="text-[10.5px] font-medium text-[var(--label-secondary)]">스트릭/Lv</div>
                      <div className="mt-0.5 text-[14px] font-semibold text-[var(--label-primary)] tabular-nums inline-flex items-center gap-0.5 justify-center">
                        <Flame className="w-3.5 h-3.5 text-[var(--system-orange)]" strokeWidth={2.2} />
                        {subject.currentStreak}/{Math.floor(subject.loadLevel)}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-[11.5px] text-[var(--label-secondary)]">
                    <div className="inline-flex items-center gap-1 font-medium">
                      <TrendingUp className="w-3.5 h-3.5 text-[var(--accent)]" strokeWidth={2.2} />
                      {subject.type === 'lecture'
                        ? '고정 페이스 · 주간 상한 내 배치'
                        : `증가율 ${Math.round(subject.growthRate * 100)}% · 다음 주 ${nextWeek.final}${unit}`}
                    </div>
                    {todayCalc.appliedCap !== 'none' && todayCalc.appliedCap !== 'fixed' && (
                      <span className="px-2 py-0.5 rounded-full bg-[var(--surface-elevated)] text-[var(--label-secondary)] text-[10px] font-semibold">
                        {todayCalc.appliedCap === 'weekly_cap'
                          ? '상한 캡'
                          : todayCalc.appliedCap === 'acwr'
                            ? 'ACWR 1.3 캡'
                            : '급증 컷'}
                      </span>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </section>

      <SubjectFormModal
        open={modalOpen}
        editing={editing}
        onClose={closeModal}
        onSave={handleSave}
      />
    </div>
  );
}
