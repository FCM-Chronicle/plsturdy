import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import {
  ChevronDown,
  History,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Save,
  SlidersHorizontal,
  Swords,
  Timer,
  Trash2,
  X,
} from 'lucide-react';
import {
  MAX_TIMER_SUBJECTS,
  type ActiveStudyTimer,
  type BattleHitFeedback,
  type StudySession,
  type SubjectTask,
  type TimerSubject,
} from '../../types';
import { TIMER_OVERDRIVE_SECONDS, TIMER_TICK_SECONDS } from '../../utils/rpgEngine';
import {
  formatStudyDuration,
  formatStudyDurationKorean,
  getActiveTimerElapsedSeconds,
} from '../../hooks/usePlsSturdyStore';
import {
  getNextTimerColor,
  getTimerColorByIndex,
  TIMER_COLOR_PRESETS,
} from '../../utils/timerColors';
import GlassSurface, { GlassLens } from '../common/GlassSurface';
import { SeismographTape } from './SeismographTape';

interface StudyTimerCardProps {
  timerSubjects: TimerSubject[];
  taskSubjects: SubjectTask[];
  activeTimer: ActiveStudyTimer | null;
  todayStudySeconds: Record<string, number>;
  recentSessions: StudySession[];
  businessDate: string;
  isActive?: boolean;
  onAddTimerSubject: (
    name: string,
    color?: string,
  ) => { ok: boolean; message: string; subject?: TimerSubject };
  onUpdateTimerSubjectColor: (subjectId: string, color: string) => void;
  onRemoveTimerSubject: (subjectId: string) => { savedSeconds: number; savedSubjectName?: string };
  onSelectSubject: (subjectId: string) => { savedSeconds: number; savedSubjectName?: string };
  onStart: (subjectId: string) => { savedSeconds: number; savedSubjectName?: string };
  onPause: () => void;
  onStopAndSave: () => { savedSeconds: number; savedSubjectName?: string; rpgHit?: BattleHitFeedback };
  onDiscard: () => void;
  onToast: (message: string) => void;
  timerAttackRemainderSec?: number;
}

const LiveTimerDisplay = memo(function LiveTimerDisplay({
  activeTimer,
  focusedSubjectId,
  baseTodaySeconds,
  totalBaseTodaySeconds,
  accentColor,
  timerAttackRemainderSec = 0,
  isActive = true,
}: {
  activeTimer: ActiveStudyTimer | null;
  focusedSubjectId: string | null;
  baseTodaySeconds: number;
  totalBaseTodaySeconds: number;
  accentColor: string;
  timerAttackRemainderSec?: number;
  isActive?: boolean;
}) {
  const isFocusedActive = Boolean(focusedSubjectId && activeTimer?.subjectId === focusedSubjectId);
  const isRunning = Boolean(isFocusedActive && activeTimer?.startedAt !== null);

  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (!isActive || !activeTimer || activeTimer.startedAt === null) return;
    setNowMs(Date.now());
    const intervalMs = (activeTimer.speedMultiplier ?? 1) > 1 ? 100 : 1000;
    const id = window.setInterval(() => setNowMs(Date.now()), intervalMs);
    return () => window.clearInterval(id);
  }, [isActive, activeTimer?.startedAt, activeTimer?.subjectId, activeTimer?.speedMultiplier]);

  const activeElapsed = activeTimer ? getActiveTimerElapsedSeconds(activeTimer, nowMs) : 0;
  const displayElapsed = isFocusedActive ? activeElapsed : 0;
  const focusedTodayTotal = baseTodaySeconds + (isFocusedActive ? activeElapsed : 0);
  const allTodayTotal = totalBaseTodaySeconds + activeElapsed;
  const isFast = (activeTimer?.speedMultiplier ?? 1) > 1;
  const effectiveElapsed = isFast ? 0 : displayElapsed;
  const nextTickPct = Math.min(
    100,
    Math.round((((timerAttackRemainderSec + effectiveElapsed) % TIMER_TICK_SECONDS) / TIMER_TICK_SECONDS) * 100),
  );
  const overdrivePct = Math.min(
    100,
    Math.round((effectiveElapsed / TIMER_OVERDRIVE_SECONDS) * 100),
  );
  const pendingTicks = Math.floor((timerAttackRemainderSec + effectiveElapsed) / TIMER_TICK_SECONDS);

  return (
    <div data-glass-ignore="" className="mt-4 text-center">
      <div
        className="text-[48px] leading-none font-bold tracking-[-0.04em] tabular-nums transition-colors"
        style={{ color: isRunning ? accentColor : 'var(--label-primary)' }}
      >
        {formatStudyDuration(displayElapsed)}
      </div>
      <div className="mt-2 flex items-center justify-center gap-2 flex-wrap text-[12px] font-medium text-[var(--label-secondary)]">
        <span className="tabular-nums">
          선택 과목 오늘{' '}
          <strong className="text-[var(--label-primary)]">
            {formatStudyDurationKorean(focusedTodayTotal)}
          </strong>
        </span>
        <span className="text-[var(--border-strong)]">·</span>
        <span className="tabular-nums">
          전체 오늘{' '}
          <strong className="text-[var(--label-primary)]">
            {formatStudyDurationKorean(allTodayTotal)}
          </strong>
        </span>
      </div>

      {/* RPG 공격/필살기 충전 바 */}
      <div className="mt-3 surface-inset rounded-[14px] px-3 py-2 text-left">
        <div className="flex items-center justify-between text-[11px] font-semibold">
          <span className="inline-flex items-center gap-1 text-[var(--label-secondary)]">
            <Swords className="w-3 h-3 text-[var(--accent)]" strokeWidth={2.2} />
            {isFast
              ? 'DEV 100배속 (RPG 보상 제외)'
              : pendingTicks > 0
                ? `저장 시 RPG ${pendingTicks}연타 발동!`
                : '10분 누적 시 RPG 공격'}
          </span>
          <span
            className={`tabular-nums ${
              overdrivePct >= 100 ? 'text-[var(--system-orange)] font-bold' : 'text-[var(--label-tertiary)]'
            }`}
          >
            {overdrivePct >= 100 ? 'OVERDRIVE 준비 완료!' : `25분 필살기 ${overdrivePct}%`}
          </span>
        </div>
        <div className="mt-1.5 grid grid-cols-2 gap-1.5">
          <div className="h-1.5 rounded-full bg-[var(--surface-secondary)] overflow-hidden">
            <div
              className="h-full rounded-full bg-[var(--accent)] transition-all duration-300"
              style={{ width: `${pendingTicks > 0 ? 100 : nextTickPct}%` }}
            />
          </div>
          <div className="h-1.5 rounded-full bg-[var(--surface-secondary)] overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${overdrivePct}%`,
                backgroundColor: overdrivePct >= 100 ? 'var(--system-orange)' : 'var(--system-indigo)',
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
});

export function StudyTimerCard({
  timerSubjects,
  taskSubjects,
  activeTimer,
  todayStudySeconds,
  recentSessions,
  businessDate,
  isActive = true,
  onAddTimerSubject,
  onUpdateTimerSubjectColor,
  onRemoveTimerSubject,
  onSelectSubject,
  onStart,
  onPause,
  onStopAndSave,
  onDiscard,
  onToast,
  timerAttackRemainderSec = 0,
}: StudyTimerCardProps) {
  const [manageModalOpen, setManageModalOpen] = useState(false);
  const [newSubjectName, setNewSubjectName] = useState('');
  const [newSubjectColor, setNewSubjectColor] = useState(TIMER_COLOR_PRESETS[0].hex);
  const [editingColorId, setEditingColorId] = useState<string | null>(null);
  const [formError, setFormError] = useState('');
  const [historyOpen, setHistoryOpen] = useState(false);

  const coloredSubjects = useMemo(
    () =>
      timerSubjects.map((sub, idx) => ({
        ...sub,
        resolvedColor: getTimerColorByIndex(sub.color, idx),
      })),
    [timerSubjects],
  );

  const colorLookup = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of coloredSubjects) map.set(s.id, s.resolvedColor);
    return map;
  }, [coloredSubjects]);

  const nameLookup = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of taskSubjects) map.set(s.id, s.name);
    for (const s of timerSubjects) map.set(s.id, s.name);
    for (const sess of recentSessions) {
      if (sess.subjectName && !map.has(sess.subjectId)) {
        map.set(sess.subjectId, sess.subjectName);
      }
    }
    return map;
  }, [timerSubjects, taskSubjects, recentSessions]);

  const focusedIndex = useMemo(() => {
    if (coloredSubjects.length === 0) return -1;
    if (activeTimer?.subjectId) {
      const idx = coloredSubjects.findIndex((s) => s.id === activeTimer.subjectId);
      if (idx !== -1) return idx;
    }
    return 0;
  }, [coloredSubjects, activeTimer?.subjectId]);

  const focusedSubject = focusedIndex >= 0 ? coloredSubjects[focusedIndex] : null;
  const focusedColor = focusedSubject?.resolvedColor ?? '#007aff';
  const isFocusedActive = Boolean(focusedSubject && activeTimer?.subjectId === focusedSubject.id);
  const isRunning = Boolean(isFocusedActive && activeTimer?.startedAt !== null);
  const hasAccumulated = Boolean(
    isFocusedActive &&
      activeTimer &&
      (activeTimer.accumulatedSeconds > 0 || activeTimer.startedAt !== null),
  );
  const isOtherTimerRunning = Boolean(
    activeTimer &&
      focusedSubject &&
      activeTimer.subjectId !== focusedSubject.id &&
      activeTimer.startedAt !== null,
  );

  const openManageModal = useCallback(() => {
    const used = coloredSubjects.map((s) => s.resolvedColor);
    setNewSubjectColor(getNextTimerColor(used));
    setEditingColorId(null);
    setFormError('');
    setManageModalOpen(true);
  }, [coloredSubjects]);

  const totalBaseTodaySeconds = useMemo(
    () => Object.values(todayStudySeconds).reduce((sum, sec) => sum + sec, 0),
    [todayStudySeconds],
  );

  const todaySummaryList = useMemo(() => {
    return Object.entries(todayStudySeconds)
      .filter(([, sec]) => sec > 0)
      .map(([sid, sec]) => ({
        subjectId: sid,
        name: nameLookup.get(sid) ?? '삭제된 과목',
        color: colorLookup.get(sid) ?? '#8e8e93',
        seconds: sec,
      }))
      .sort((a, b) => b.seconds - a.seconds);
  }, [todayStudySeconds, nameLookup, colorLookup]);

  const notifySaved = useCallback(
    (res: { savedSeconds: number; savedSubjectName?: string }) => {
      if (res.savedSeconds > 0 && res.savedSubjectName) {
        onToast(`[${res.savedSubjectName}] ${formatStudyDurationKorean(res.savedSeconds)} 기록 저장됨`);
      }
    },
    [onToast],
  );

  const handleSelectIndex = useCallback(
    (idx: number) => {
      const target = coloredSubjects[idx];
      if (!target) return;
      const res = onSelectSubject(target.id);
      notifySaved(res);
    },
    [coloredSubjects, onSelectSubject, notifySaved],
  );

  const handleToggleRun = useCallback(() => {
    if (!focusedSubject) {
      openManageModal();
      return;
    }
    if (isRunning) {
      onPause();
    } else {
      const res = onStart(focusedSubject.id);
      notifySaved(res);
    }
  }, [focusedSubject, isRunning, onPause, onStart, notifySaved, openManageModal]);

  const handleSave = useCallback(() => {
    const res = onStopAndSave();
    if (res.savedSeconds > 0 && res.savedSubjectName) {
      if (res.rpgHit) {
        const hitLabel = res.rpgHit.isOverdrive
          ? `OVERDRIVE! -${res.rpgHit.damage} DMG`
          : `RPG -${res.rpgHit.damage} DMG`;
        onToast(
          `[${res.savedSubjectName}] ${formatStudyDurationKorean(res.savedSeconds)} 저장 · ${hitLabel}${
            res.rpgHit.defeatedCount > 0 ? ` (${res.rpgHit.defeatedCount}마리 처치!)` : ''
          }`,
        );
      } else {
        onToast(
          `[${res.savedSubjectName}] ${formatStudyDurationKorean(res.savedSeconds)} 공부 시간이 저장되었습니다!`,
        );
      }
    }
  }, [onStopAndSave, onToast]);

  const handleDiscard = useCallback(() => {
    if (!hasAccumulated) return;
    if (window.confirm('현재 진행 중인 세션만 초기화할까요? 이미 저장된 누적 공부 시간은 유지됩니다.')) {
      onDiscard();
      onToast('현재 세션을 초기화했습니다.');
    }
  }, [hasAccumulated, onDiscard, onToast]);

  const handleAddSubjectSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = onAddTimerSubject(newSubjectName, newSubjectColor);
    if (!res.ok) {
      setFormError(res.message);
      return;
    }
    const nextUsed = [...coloredSubjects.map((s) => s.resolvedColor), newSubjectColor];
    setNewSubjectColor(getNextTimerColor(nextUsed));
    setNewSubjectName('');
    setFormError('');
    onToast(res.message);
  };

  const handleRemoveSubject = (sub: TimerSubject) => {
    const res = onRemoveTimerSubject(sub.id);
    if (editingColorId === sub.id) setEditingColorId(null);
    if (res.savedSeconds > 0) {
      onToast(
        `[${sub.name}] ${formatStudyDurationKorean(res.savedSeconds)} 기록을 저장한 뒤 삭제했습니다.`,
      );
    } else {
      onToast(`[${sub.name}] 과목을 토글 바에서 삭제했습니다.`);
    }
  };

  const barKey = coloredSubjects.map((s) => `${s.id}:${s.resolvedColor}`).join('|');
  const todaySessions = useMemo(
    () => recentSessions.filter((s) => s.businessDate === businessDate).slice(0, 10),
    [recentSessions, businessDate],
  );
  const compactLabels = coloredSubjects.length >= 5;

  const renderSegmentItems = (selectedLayer: boolean) => (
    <div className="flex w-full h-[46px] px-1 items-center">
      {coloredSubjects.map((sub) => {
        const active = focusedSubject?.id === sub.id;
        const inner = (
          <span
            className={`inline-flex items-center justify-center gap-1 max-w-full font-semibold tracking-tight ${
              compactLabels ? 'text-[11px] px-0.5' : 'text-[13px] px-1.5'
            }`}
          >
            <span
              className={`rounded-full shrink-0 ${compactLabels ? 'w-1.5 h-1.5' : 'w-2 h-2'}`}
              style={{ backgroundColor: sub.resolvedColor }}
            />
            <span className="truncate">{sub.name}</span>
          </span>
        );

        if (selectedLayer) {
          return (
            <div
              key={sub.id}
              className="flex-1 min-w-0 h-full flex items-center justify-center"
              style={{ color: sub.resolvedColor }}
            >
              {inner}
            </div>
          );
        }

        return (
          <button
            key={sub.id}
            type="button"
            onClick={() => {
              const res = onSelectSubject(sub.id);
              notifySaved(res);
            }}
            aria-pressed={active}
            className="flex-1 min-w-0 h-full flex items-center justify-center bg-transparent border-0 rounded-full text-inherit cursor-pointer"
          >
            {inner}
          </button>
        );
      })}
    </div>
  );

  return (
    <section className="surface-card rounded-[24px] p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[var(--label-secondary)]">
            <Timer className="w-3.5 h-3.5" style={{ color: focusedColor }} strokeWidth={2.2} />
            포커스 공부 타이머
            {isRunning && (
              <span className="ml-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--system-green-soft)] text-[var(--system-green)] text-[10.5px] font-semibold">
                실행 중 · 자동 저장
              </span>
            )}
            {isOtherTimerRunning && activeTimer && (
              <span className="ml-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--system-orange-soft)] text-[var(--system-orange)] text-[10.5px] font-semibold">
                다른 과목 실행 중
              </span>
            )}
          </div>
          <h2 className="mt-1 text-[19px] font-semibold tracking-[-0.02em] text-[var(--label-primary)] truncate flex items-center gap-2">
            {focusedSubject ? (
              <>
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: focusedColor }}
                />
                <span className="truncate">{focusedSubject.name} 집중 기록</span>
              </>
            ) : (
              '과목을 직접 추가해보세요'
            )}
          </h2>
        </div>

        <button
          type="button"
          onClick={openManageModal}
          className="btn-press h-9 px-3 rounded-full bg-[var(--surface-secondary)] text-[var(--label-primary)] flex items-center gap-1.5 text-[12.5px] font-semibold shrink-0 tabular-nums"
        >
          <SlidersHorizontal className="w-3.5 h-3.5" strokeWidth={2.1} />
          과목 ({coloredSubjects.length}/{MAX_TIMER_SUBJECTS})
        </button>
      </div>

      {/* 회색 틴트 글래스 과목 포커스 토글 바 (하단 툴바와 동일한 GlassSurface + GlassLens) */}
      <div className="mt-4">
        {coloredSubjects.length === 0 ? (
          <button
            type="button"
            onClick={openManageModal}
            className="btn-press w-full h-[52px] rounded-full bg-[rgb(142_142_147/0.16)] border border-[rgb(142_142_147/0.22)] flex items-center justify-center gap-2 text-[13.5px] font-semibold text-[var(--label-secondary)]"
          >
            <Plus className="w-4 h-4 text-[var(--accent)]" strokeWidth={2.3} />
            국어, 수학, 영어 등 과목 직접 추가 (최대 {MAX_TIMER_SUBJECTS}개)
          </button>
        ) : coloredSubjects.length === 1 ? (
          <GlassSurface
            width="100%"
            height={52}
            borderRadius={26}
            tint="#8e8e93"
            tintOpacity={0.32}
            frost={4}
            refraction={0.85}
            depth={14}
            dispersion={0}
            shine={1.15}
            shadow={0.5}
            adaptive={false}
            intro={false}
            followPointer={false}
            className="w-full"
          >
            <div
              className="w-full h-full flex items-center justify-center gap-1.5 px-4 text-[13.5px] font-semibold truncate"
              style={{ color: coloredSubjects[0].resolvedColor }}
            >
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: coloredSubjects[0].resolvedColor }}
              />
              <span className="truncate">{coloredSubjects[0].name}</span>
            </div>
          </GlassSurface>
        ) : (
          <GlassSurface
            key={barKey}
            width="100%"
            height={52}
            borderRadius={26}
            tint="#8e8e93"
            tintOpacity={0.32}
            frost={4}
            refraction={0.85}
            depth={14}
            dispersion={0}
            shine={1.15}
            shadow={0.5}
            adaptive={false}
            intro={false}
            followPointer={false}
            className="w-full text-[var(--label-primary)]"
          >
            {renderSegmentItems(false)}
            <GlassLens
              control="segments"
              value={focusedIndex}
              tint="auto"
              onChange={handleSelectIndex}
            >
              {renderSegmentItems(true)}
            </GlassLens>
          </GlassSurface>
        )}
        {coloredSubjects.length >= 2 && (
          <p className="mt-1.5 text-center text-[11px] text-[var(--label-tertiary)]">
            전환 시 진행 시간 자동 저장
          </p>
        )}
      </div>

      {/* 실시간 시계 (data-glass-ignore로 GlassSurface 1초 깨움 방지) */}
      <LiveTimerDisplay
        activeTimer={activeTimer}
        focusedSubjectId={focusedSubject?.id ?? null}
        baseTodaySeconds={focusedSubject ? todayStudySeconds[focusedSubject.id] ?? 0 : 0}
        totalBaseTodaySeconds={totalBaseTodaySeconds}
        accentColor={focusedColor}
        timerAttackRemainderSec={timerAttackRemainderSec}
        isActive={isActive}
      />

      {/* 컨트롤 버튼 */}
      <div className="mt-4 flex items-center gap-2">
        <button
          type="button"
          onClick={handleToggleRun}
          className="btn-press flex-1 h-12 rounded-[16px] flex items-center justify-center gap-2 text-[15px] font-semibold text-white"
          style={{ backgroundColor: isRunning ? 'var(--system-orange)' : focusedColor }}
        >
          {isRunning ? (
            <>
              <Pause className="w-4.5 h-4.5" strokeWidth={2.3} />
              일시정지
            </>
          ) : (
            <>
              <Play className="w-4.5 h-4.5" strokeWidth={2.3} />
              {hasAccumulated ? '계속하기' : '공부 시작'}
            </>
          )}
        </button>

        <button
          type="button"
          onClick={handleSave}
          disabled={!hasAccumulated}
          className="btn-press h-12 px-4 rounded-[16px] bg-[var(--system-green-soft)] text-[var(--system-green)] disabled:bg-[var(--surface-secondary)] disabled:text-[var(--label-tertiary)] disabled:cursor-not-allowed flex items-center gap-1.5 text-[14px] font-semibold shrink-0"
          title="현재 공부 시간 저장하고 종료"
        >
          <Save className="w-4 h-4" strokeWidth={2.2} />
          저장
        </button>

        <button
          type="button"
          onClick={handleDiscard}
          disabled={!hasAccumulated}
          aria-label="현재 세션 초기화"
          title="현재 세션 초기화"
          className="btn-press h-12 w-12 rounded-[16px] bg-[var(--surface-secondary)] text-[var(--label-secondary)] disabled:opacity-35 disabled:cursor-not-allowed flex items-center justify-center shrink-0"
        >
          <RotateCcw className="w-4 h-4" strokeWidth={2.1} />
        </button>
      </div>

      {/* 과목 색깔로 실시간 기록되는 지진계 롤 페이퍼 (길이 제한 + 스크롤 가능) */}
      <SeismographTape
        businessDate={businessDate}
        isRunning={isRunning}
        isActive={isActive}
        startedAt={activeTimer?.startedAt ?? null}
        subjectId={focusedSubject?.id ?? null}
        subjectName={focusedSubject?.name ?? '공부'}
        accentColor={focusedColor}
        speedMultiplier={activeTimer?.speedMultiplier ?? 1}
      />

      {/* 오늘 과목별 공부 시간 요약 */}
      {todaySummaryList.length > 0 && (
        <div className="mt-4 pt-3.5 border-t border-[var(--separator)]">
          <div className="flex flex-wrap gap-1.5">
            {todaySummaryList.map((item) => (
              <span
                key={item.subjectId}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--surface-secondary)] text-[11.5px] font-semibold text-[var(--label-primary)] tabular-nums"
              >
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: item.color }}
                />
                <span className="truncate max-w-[90px]">{item.name}</span>
                <span style={{ color: item.color }}>{formatStudyDurationKorean(item.seconds)}</span>
              </span>
            ))}
          </div>
        </div>
      )}

      {/* 최근 저장된 세션 로그 */}
      {todaySessions.length > 0 && (
        <div className="mt-3">
          <button
            type="button"
            onClick={() => setHistoryOpen((v) => !v)}
            className="w-full flex items-center justify-between py-1 text-[12px] font-semibold text-[var(--label-secondary)] bg-transparent border-0 cursor-pointer"
          >
            <span className="inline-flex items-center gap-1.5">
              <History className="w-3.5 h-3.5" strokeWidth={2.1} />
              오늘 저장된 타이머 기록 ({todaySessions.length}회)
            </span>
            <ChevronDown
              className={`w-4 h-4 transition-transform duration-200 ${historyOpen ? 'rotate-180' : ''}`}
              strokeWidth={2}
            />
          </button>

          {historyOpen && (
            <div className="mt-2 space-y-1.5 max-h-40 overflow-y-auto">
              {todaySessions.map((sess) => {
                const name = nameLookup.get(sess.subjectId) ?? sess.subjectName ?? '삭제된 과목';
                const color = colorLookup.get(sess.subjectId) ?? '#8e8e93';
                const endedTime = new Date(sess.endedAt);
                const hhmm = `${String(endedTime.getHours()).padStart(2, '0')}:${String(endedTime.getMinutes()).padStart(2, '0')}`;
                return (
                  <div
                    key={sess.id}
                    className="surface-inset rounded-[12px] px-3 py-2 flex items-center justify-between gap-2 text-[12px]"
                  >
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--label-primary)] truncate">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: color }}
                      />
                      <span className="truncate">{name}</span>
                    </span>
                    <div className="flex items-center gap-2 shrink-0 tabular-nums">
                      <span className="font-semibold" style={{ color }}>
                        {formatStudyDurationKorean(sess.durationSeconds)}
                      </span>
                      <span className="text-[var(--label-tertiary)]">{hhmm}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 타이머 전용 과목 직접 추가/삭제/색상 모달 (최대 7개) */}
      {manageModalOpen && (
        <div
          className="scrim-overlay animate-scrim-in fixed inset-0 z-50 flex items-center justify-center p-5"
          role="dialog"
          aria-modal="true"
          aria-label="타이머 과목 관리"
          onClick={() => setManageModalOpen(false)}
        >
          <div
            className="surface-modal animate-modal-in w-full max-w-sm rounded-[28px] p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-[17px] font-semibold text-[var(--label-primary)]">
                  타이머 과목 관리 ({coloredSubjects.length}/{MAX_TIMER_SUBJECTS})
                </h3>
                <p className="text-[12px] text-[var(--label-secondary)] mt-0.5">
                  과목과 색깔을 정하면 지진계 파형이 그 색으로 기록됩니다.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setManageModalOpen(false)}
                aria-label="닫기"
                className="btn-press hover-tint w-8 h-8 rounded-full flex items-center justify-center text-[var(--label-tertiary)]"
              >
                <X className="w-4.5 h-4.5" strokeWidth={2} />
              </button>
            </div>

            <form onSubmit={handleAddSubjectSubmit} className="space-y-2.5">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newSubjectName}
                  onChange={(e) => {
                    setNewSubjectName(e.target.value);
                    if (formError) setFormError('');
                  }}
                  maxLength={12}
                  disabled={coloredSubjects.length >= MAX_TIMER_SUBJECTS}
                  placeholder={
                    coloredSubjects.length >= MAX_TIMER_SUBJECTS
                      ? `최대 ${MAX_TIMER_SUBJECTS}개까지 추가 가능`
                      : '예: 수학, 영어, 국어'
                  }
                  className="flex-1 h-10 px-3 rounded-[12px] bg-[var(--surface-secondary)] text-[14px] text-[var(--label-primary)] placeholder:text-[var(--label-tertiary)] disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
                />
                <button
                  type="submit"
                  disabled={coloredSubjects.length >= MAX_TIMER_SUBJECTS}
                  className="btn-press hover-accent h-10 px-3.5 rounded-[12px] text-white text-[13.5px] font-semibold disabled:bg-[var(--surface-secondary)] disabled:text-[var(--label-tertiary)] disabled:cursor-not-allowed flex items-center gap-1 shrink-0"
                  style={
                    coloredSubjects.length < MAX_TIMER_SUBJECTS
                      ? { backgroundColor: newSubjectColor }
                      : undefined
                  }
                >
                  <Plus className="w-4 h-4" strokeWidth={2.3} />
                  추가
                </button>
              </div>

              {coloredSubjects.length < MAX_TIMER_SUBJECTS && (
                <div className="flex items-center gap-2 px-1">
                  <span className="text-[11.5px] font-medium text-[var(--label-secondary)] shrink-0">
                    색상
                  </span>
                  <div className="flex items-center gap-2 flex-wrap">
                    {TIMER_COLOR_PRESETS.map((preset) => {
                      const selected =
                        newSubjectColor.toLowerCase() === preset.hex.toLowerCase();
                      return (
                        <button
                          key={preset.hex}
                          type="button"
                          onClick={() => setNewSubjectColor(preset.hex)}
                          aria-label={`${preset.name} 색상 선택`}
                          className={`btn-press w-6 h-6 rounded-full border-0 cursor-pointer ${
                            selected ? 'ring-2 ring-offset-2 ring-[var(--label-primary)] ring-offset-[var(--surface-elevated)]' : ''
                          }`}
                          style={{ backgroundColor: preset.hex }}
                        />
                      );
                    })}
                  </div>
                </div>
              )}
            </form>

            {formError && (
              <p className="text-[12px] font-semibold text-[var(--system-red)] -mt-2">{formError}</p>
            )}

            <div className="space-y-1.5 max-h-64 overflow-y-auto">
              {coloredSubjects.length === 0 ? (
                <p className="text-[13px] text-[var(--label-tertiary)] text-center py-5">
                  아직 추가된 과목이 없습니다.
                </p>
              ) : (
                coloredSubjects.map((sub) => {
                  const colorPickerOpen = editingColorId === sub.id;
                  return (
                    <div
                      key={sub.id}
                      className="px-3.5 py-2.5 rounded-[14px] bg-[var(--surface-secondary)] space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <button
                            type="button"
                            onClick={() => setEditingColorId(colorPickerOpen ? null : sub.id)}
                            aria-label={`${sub.name} 색상 변경`}
                            title="눌러서 색상 변경"
                            className="btn-press w-5 h-5 rounded-full shrink-0 border-0 cursor-pointer ring-2 ring-white/80 dark:ring-black/30"
                            style={{ backgroundColor: sub.resolvedColor }}
                          />
                          <span className="text-[14.5px] font-semibold text-[var(--label-primary)] truncate">
                            {sub.name}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveSubject(sub)}
                          aria-label={`${sub.name} 삭제`}
                          className="btn-press w-8 h-8 rounded-full flex items-center justify-center text-[var(--label-tertiary)] hover:text-[var(--system-red)] shrink-0"
                        >
                          <Trash2 className="w-4 h-4" strokeWidth={2} />
                        </button>
                      </div>

                      {colorPickerOpen && (
                        <div className="flex items-center gap-2 pt-0.5 pl-0.5 flex-wrap">
                          {TIMER_COLOR_PRESETS.map((preset) => {
                            const active =
                              sub.resolvedColor.toLowerCase() === preset.hex.toLowerCase();
                            return (
                              <button
                                key={preset.hex}
                                type="button"
                                onClick={() => {
                                  onUpdateTimerSubjectColor(sub.id, preset.hex);
                                  setEditingColorId(null);
                                }}
                                aria-label={`${sub.name} ${preset.name} 색상`}
                                className={`btn-press w-5.5 h-5.5 rounded-full border-0 cursor-pointer ${
                                  active
                                    ? 'ring-2 ring-offset-2 ring-[var(--label-primary)] ring-offset-[var(--surface-secondary)]'
                                    : ''
                                }`}
                                style={{ backgroundColor: preset.hex }}
                              />
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            <button
              type="button"
              onClick={() => setManageModalOpen(false)}
              className="btn-press hover-accent w-full h-11 rounded-[14px] bg-[var(--accent)] text-white text-[14px] font-semibold"
            >
              완료
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
