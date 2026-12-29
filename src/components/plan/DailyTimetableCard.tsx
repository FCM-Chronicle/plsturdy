import { useEffect, useMemo, useState } from 'react';
import { CalendarClock, Pencil, Play, Plus, Trash2, X } from 'lucide-react';
import type { ScheduleBlock, SubjectTask, TimerSubject } from '../../types';
import type { ScheduleBlockInput } from '../../hooks/usePlsSturdyStore';
import { DAY_LABELS, getDayOfWeek } from '../../utils/dateUtils';

const WEEKDAY_ORDER = [1, 2, 3, 4, 5, 6, 0] as const;

interface DailyTimetableCardProps {
  blocks: ScheduleBlock[];
  businessDate: string;
  timerSubjects: TimerSubject[];
  taskSubjects: SubjectTask[];
  onAddBlock: (input: ScheduleBlockInput) => void;
  onUpdateBlock: (id: string, input: ScheduleBlockInput) => void;
  onDeleteBlock: (id: string) => void;
  onStartSubjectTimer: (subjectId: string) => void;
  onToast: (message: string) => void;
}

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

function getDurationMinutes(start: string, end: string): number {
  const diff = toMinutes(end) - toMinutes(start);
  return diff > 0 ? diff : diff + 24 * 60;
}

function formatTotalMinutes(totalMin: number): string {
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (h > 0 && m > 0) return `${h}시간 ${m}분`;
  if (h > 0) return `${h}시간`;
  return `${m}분`;
}

function getCurrentHHMM(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

export function DailyTimetableCard({
  blocks,
  businessDate,
  timerSubjects,
  taskSubjects,
  onAddBlock,
  onUpdateBlock,
  onDeleteBlock,
  onStartSubjectTimer,
  onToast,
}: DailyTimetableCardProps) {
  const todayDow = useMemo(() => getDayOfWeek(businessDate), [businessDate]);
  const [selectedDay, setSelectedDay] = useState<number>(todayDow);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ScheduleBlock | null>(null);
  const [nowHHMM, setNowHHMM] = useState(() => getCurrentHHMM());

  const [title, setTitle] = useState('');
  const [subjectId, setSubjectId] = useState<string>('');
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('10:00');
  const [blockDayOfWeek, setBlockDayOfWeek] = useState<number>(todayDow);
  const [error, setError] = useState('');

  useEffect(() => {
    setSelectedDay(todayDow);
  }, [todayDow]);

  useEffect(() => {
    const id = window.setInterval(() => {
      const next = getCurrentHHMM();
      setNowHHMM((prev) => (prev === next ? prev : next));
    }, 30000);
    return () => window.clearInterval(id);
  }, []);

  const subjectMap = useMemo(() => {
    const map = new Map<string, { id: string; name: string }>();
    for (const s of taskSubjects) map.set(s.id, { id: s.id, name: s.name });
    for (const s of timerSubjects) map.set(s.id, s);
    return map;
  }, [timerSubjects, taskSubjects]);

  const visibleBlocks = useMemo(
    () =>
      blocks.filter(
        (b) => b.dayOfWeek === undefined || b.dayOfWeek === selectedDay,
      ),
    [blocks, selectedDay],
  );

  const blockCountByDay = useMemo(() => {
    const counts = new Array<number>(7).fill(0);
    for (const b of blocks) {
      if (b.dayOfWeek === undefined) {
        for (let d = 0; d < 7; d++) counts[d] += 1;
      } else if (b.dayOfWeek >= 0 && b.dayOfWeek <= 6) {
        counts[b.dayOfWeek] += 1;
      }
    }
    return counts;
  }, [blocks]);

  const totalScheduledMinutes = useMemo(
    () => visibleBlocks.reduce((sum, b) => sum + getDurationMinutes(b.startTime, b.endTime), 0),
    [visibleBlocks],
  );

  const isViewingToday = selectedDay === todayDow;
  const selectedDayLabel = DAY_LABELS[selectedDay];

  const openAdd = () => {
    setEditing(null);
    const lastEnd = visibleBlocks.length > 0 ? visibleBlocks[visibleBlocks.length - 1].endTime : '09:00';
    const nextEndMin = (toMinutes(lastEnd) + 60) % (24 * 60);
    const nextEnd = `${String(Math.floor(nextEndMin / 60)).padStart(2, '0')}:${String(nextEndMin % 60).padStart(2, '0')}`;
    setTitle('');
    setSubjectId('');
    setStartTime(lastEnd);
    setEndTime(nextEnd);
    setBlockDayOfWeek(selectedDay);
    setError('');
    setModalOpen(true);
  };

  const openEdit = (block: ScheduleBlock) => {
    setEditing(block);
    setTitle(block.title);
    setSubjectId(block.subjectId ?? '');
    setStartTime(block.startTime);
    setEndTime(block.endTime);
    setBlockDayOfWeek(block.dayOfWeek ?? selectedDay);
    setError('');
    setModalOpen(true);
  };

  const handleSelectSubject = (id: string) => {
    setSubjectId(id);
    if (id && !title.trim()) {
      const sub = subjectMap.get(id);
      if (sub) setTitle(sub.name);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedTitle = title.trim() || (subjectId ? subjectMap.get(subjectId)?.name ?? '' : '');
    if (!resolvedTitle) {
      setError('일정 제목을 입력하거나 과목을 선택해주세요.');
      return;
    }
    if (startTime === endTime) {
      setError('시작 시간과 종료 시간을 다르게 설정해주세요.');
      return;
    }
    const payload: ScheduleBlockInput = {
      title: resolvedTitle,
      ...(subjectId ? { subjectId } : {}),
      startTime,
      endTime,
      dayOfWeek: blockDayOfWeek,
    };
    const dayLabel = DAY_LABELS[blockDayOfWeek];
    if (editing) {
      onUpdateBlock(editing.id, payload);
      onToast(`매주 ${dayLabel}요일 시간표 일정이 수정되었습니다.`);
    } else {
      onAddBlock(payload);
      onToast(`매주 ${dayLabel}요일 시간표에 저장되었습니다.`);
    }
    setSelectedDay(blockDayOfWeek);
    setModalOpen(false);
  };

  const nowMin = toMinutes(nowHHMM);

  return (
    <section className="surface-card rounded-[24px] p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[var(--label-secondary)]">
            <CalendarClock className="w-3.5 h-3.5 text-[var(--accent)]" strokeWidth={2.2} />
            매주 {selectedDayLabel}요일 반복
          </div>
          <h2 className="mt-1 text-[19px] font-semibold tracking-[-0.02em] text-[var(--label-primary)]">
            타임테이블
          </h2>
          <p data-glass-ignore="" className="mt-0.5 text-[12.5px] text-[var(--label-secondary)] tabular-nums">
            {visibleBlocks.length > 0
              ? `총 ${formatTotalMinutes(totalScheduledMinutes)} · ${visibleBlocks.length}개 블록`
              : `${selectedDayLabel}요일에 짜둔 일정이 다음 주 ${selectedDayLabel}요일에도 유지됩니다.`}
          </p>
        </div>

        <button
          type="button"
          onClick={openAdd}
          className="btn-press hover-accent h-10 px-3.5 rounded-[12px] bg-[var(--accent)] text-white flex items-center gap-1.5 text-[13.5px] font-semibold shrink-0"
        >
          <Plus className="w-4 h-4" strokeWidth={2.2} />
          일정 추가
        </button>
      </div>

      {/* 요일 선택 탭 (월~일) */}
      <div className="mt-3.5 grid grid-cols-7 gap-1 p-1 rounded-[14px] bg-[var(--surface-secondary)]">
        {WEEKDAY_ORDER.map((dow) => {
          const isSelected = dow === selectedDay;
          const isToday = dow === todayDow;
          const hasBlocks = blockCountByDay[dow] > 0;
          return (
            <button
              key={dow}
              type="button"
              onClick={() => setSelectedDay(dow)}
              aria-pressed={isSelected}
              className={`btn-press relative h-9 rounded-[10px] flex flex-col items-center justify-center text-[13px] font-semibold transition-colors ${
                isSelected
                  ? 'bg-[var(--surface-elevated)] text-[var(--accent)] shadow-[0_1px_3px_rgba(0,0,0,0.08)]'
                  : isToday
                    ? 'text-[var(--label-primary)]'
                    : 'text-[var(--label-secondary)]'
              }`}
            >
              <span className="leading-none">{DAY_LABELS[dow]}</span>
              <span
                className={`mt-1 w-1 h-1 rounded-full ${
                  hasBlocks
                    ? isSelected
                      ? 'bg-[var(--accent)]'
                      : 'bg-[var(--label-tertiary)]'
                    : 'bg-transparent'
                }`}
              />
              {isToday && (
                <span
                  aria-label="오늘"
                  className={`absolute top-1 right-1 w-1.5 h-1.5 rounded-full ${
                    isSelected ? 'bg-[var(--accent)]' : 'bg-[var(--system-orange)]'
                  }`}
                />
              )}
            </button>
          );
        })}
      </div>

      {visibleBlocks.length === 0 ? (
        <div className="mt-4 surface-inset rounded-[18px] p-6 text-center">
          <p className="text-[14px] font-semibold text-[var(--label-primary)]">
            {selectedDayLabel}요일에 등록된 시간표가 없습니다
          </p>
          <p className="mt-1 text-[12.5px] text-[var(--label-secondary)]">
            한 번 짜두면 다음 주 {selectedDayLabel}요일에도 자동으로 불러옵니다.
          </p>
        </div>
      ) : (
        <div className="mt-4 space-y-2.5">
          {visibleBlocks.map((block) => {
            const startM = toMinutes(block.startTime);
            const endM = toMinutes(block.endTime);
            const isNow =
              isViewingToday &&
              (endM > startM
                ? nowMin >= startM && nowMin < endM
                : nowMin >= startM || nowMin < endM);
            const linkedSubject = block.subjectId ? subjectMap.get(block.subjectId) : undefined;
            const durationMin = getDurationMinutes(block.startTime, block.endTime);

            return (
              <div key={block.id} className="flex items-stretch gap-3">
                <div className="w-[54px] shrink-0 flex flex-col justify-between py-2 text-right tabular-nums">
                  <span
                    className={`text-[12px] font-semibold leading-none ${
                      isNow ? 'text-[var(--accent)]' : 'text-[var(--label-primary)]'
                    }`}
                  >
                    {block.startTime}
                  </span>
                  <span className="text-[11px] font-medium text-[var(--label-tertiary)] leading-none">
                    {block.endTime}
                  </span>
                </div>

                <div className="relative flex flex-col items-center shrink-0">
                  <span
                    className={`mt-3 w-2.5 h-2.5 rounded-full shrink-0 ${
                      isNow ? 'bg-[var(--accent)] ring-4 ring-[var(--accent-soft)]' : 'bg-[var(--border-strong)]'
                    }`}
                  />
                  <span className="flex-1 w-[1.5px] bg-[var(--separator)] mt-1" />
                </div>

                <div
                  className={`flex-1 min-w-0 rounded-[16px] px-3.5 py-2.5 flex items-center justify-between gap-2 transition-colors ${
                    isNow
                      ? 'bg-[var(--accent-soft)] border border-[var(--accent)]/30'
                      : 'surface-inset'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {isNow && (
                        <span className="px-1.5 py-0.5 rounded-full bg-[var(--accent)] text-white text-[10px] font-semibold leading-none">
                          지금
                        </span>
                      )}
                      <span className="text-[14.5px] font-semibold text-[var(--label-primary)] truncate">
                        {block.title}
                      </span>
                    </div>
                    <div className="mt-0.5 flex items-center gap-1.5 text-[11.5px] text-[var(--label-secondary)] tabular-nums">
                      <span>{formatTotalMinutes(durationMin)}</span>
                      {linkedSubject && (
                        <>
                          <span>·</span>
                          <span className="truncate">{linkedSubject.name}</span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {linkedSubject && (
                      <button
                        type="button"
                        onClick={() => onStartSubjectTimer(linkedSubject.id)}
                        aria-label={`${linkedSubject.name} 타이머 시작`}
                        title="이 과목으로 타이머 시작"
                        className="btn-press w-8 h-8 rounded-full bg-[var(--accent)] text-white flex items-center justify-center"
                      >
                        <Play className="w-3.5 h-3.5 ml-0.5" strokeWidth={2.4} />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => openEdit(block)}
                      aria-label={`${block.title} 수정`}
                      className="btn-press hover-tint w-7 h-7 rounded-full flex items-center justify-center text-[var(--label-tertiary)]"
                    >
                      <Pencil className="w-3.5 h-3.5" strokeWidth={2} />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onDeleteBlock(block.id);
                        onToast('시간표 일정을 삭제했습니다.');
                      }}
                      aria-label={`${block.title} 삭제`}
                      className="btn-press w-7 h-7 rounded-full flex items-center justify-center text-[var(--label-tertiary)] hover:text-[var(--system-red)]"
                    >
                      <Trash2 className="w-3.5 h-3.5" strokeWidth={2} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {modalOpen && (
        <div
          className="scrim-overlay animate-scrim-in fixed inset-0 z-50 flex items-center justify-center p-5"
          role="dialog"
          aria-modal="true"
          aria-label="시간표 일정 편집"
          onClick={() => setModalOpen(false)}
        >
          <form
            onSubmit={handleSubmit}
            onClick={(e) => e.stopPropagation()}
            className="surface-modal animate-modal-in w-full max-w-sm rounded-[28px] p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[17px] font-semibold text-[var(--label-primary)]">
                {editing ? '시간표 일정 수정' : '시간표 일정 추가'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="닫기"
                className="btn-press hover-tint w-8 h-8 rounded-full flex items-center justify-center text-[var(--label-tertiary)]"
              >
                <X className="w-4.5 h-4.5" strokeWidth={2} />
              </button>
            </div>

            <div className="space-y-1.5">
              <span className="text-[12px] font-semibold text-[var(--label-secondary)]">반복 요일</span>
              <div className="grid grid-cols-7 gap-1">
                {WEEKDAY_ORDER.map((dow) => {
                  const active = dow === blockDayOfWeek;
                  return (
                    <button
                      key={dow}
                      type="button"
                      onClick={() => setBlockDayOfWeek(dow)}
                      aria-pressed={active}
                      className={`btn-press h-9 rounded-[10px] text-[13px] font-semibold transition-colors ${
                        active
                          ? 'bg-[var(--accent)] text-white'
                          : 'bg-[var(--surface-secondary)] text-[var(--label-secondary)]'
                      }`}
                    >
                      {DAY_LABELS[dow]}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <label className="space-y-1">
                <span className="text-[12px] font-semibold text-[var(--label-secondary)]">시작 시간</span>
                <input
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="w-full h-10 px-3 rounded-[12px] bg-[var(--surface-secondary)] text-[14px] font-semibold text-[var(--label-primary)] tabular-nums"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[12px] font-semibold text-[var(--label-secondary)]">종료 시간</span>
                <input
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="w-full h-10 px-3 rounded-[12px] bg-[var(--surface-secondary)] text-[14px] font-semibold text-[var(--label-primary)] tabular-nums"
                />
              </label>
            </div>

            {timerSubjects.length > 0 && (
              <label className="block space-y-1">
                <span className="text-[12px] font-semibold text-[var(--label-secondary)]">과목 연결 (선택)</span>
                <select
                  value={subjectId}
                  onChange={(e) => handleSelectSubject(e.target.value)}
                  className="w-full h-10 px-3 rounded-[12px] bg-[var(--surface-secondary)] text-[14px] font-medium text-[var(--label-primary)]"
                >
                  <option value="">자유 일정 (연결 안 함)</option>
                  {timerSubjects.map((sub) => (
                    <option key={sub.id} value={sub.id}>
                      {sub.name}
                    </option>
                  ))}
                </select>
              </label>
            )}

            <label className="block space-y-1">
              <span className="text-[12px] font-semibold text-[var(--label-secondary)]">일정 이름</span>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="예: 수학 기출 30문제"
                className="w-full h-10 px-3 rounded-[12px] bg-[var(--surface-secondary)] text-[14px] text-[var(--label-primary)] placeholder:text-[var(--label-tertiary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
              />
            </label>

            {error && <p className="text-[12px] font-semibold text-[var(--system-red)]">{error}</p>}

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="btn-press flex-1 h-11 rounded-[14px] bg-[var(--surface-secondary)] text-[var(--label-secondary)] text-[14px] font-semibold"
              >
                취소
              </button>
              <button
                type="submit"
                className="btn-press hover-accent flex-1 h-11 rounded-[14px] bg-[var(--accent)] text-white text-[14px] font-semibold"
              >
                {editing ? '수정 완료' : '추가'}
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
