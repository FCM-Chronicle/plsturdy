import { useEffect, useMemo, useState } from 'react';
import { BookOpen, TrendingUp, Video, X } from 'lucide-react';
import type { SubjectInput } from '../../hooks/usePlsSturdyStore';
import type { GrowthRate, SubjectTask, TaskType } from '../../types';
import { DAY_LABELS } from '../../utils/dateUtils';
import { previewOverloadSchedule } from '../../utils/overloadFormula';

interface SubjectFormModalProps {
  open: boolean;
  editing: SubjectTask | null;
  onClose: () => void;
  onSave: (input: SubjectInput) => void;
}

const GROWTH_OPTIONS: Array<{ value: GrowthRate; label: string; desc: string }> = [
  { value: 0.05, label: '안정형 5%', desc: '주 +5%' },
  { value: 0.07, label: '표준 7%', desc: '기본 권장' },
  { value: 0.1, label: '하드코어 10%', desc: '주 +10%' },
];

export function SubjectFormModal({ open, editing, onClose, onSave }: SubjectFormModalProps) {
  const [name, setName] = useState('');
  const [type, setType] = useState<TaskType>('workbook');
  const [baseDailyAmount, setBaseDailyAmount] = useState(20);
  const [weeklyCap, setWeeklyCap] = useState(150);
  const [restDays, setRestDays] = useState<number[]>([0]);
  const [growthRate, setGrowthRate] = useState<GrowthRate>(0.07);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    if (editing) {
      setName(editing.name);
      setType(editing.type);
      setBaseDailyAmount(editing.baseDailyAmount);
      setWeeklyCap(editing.weeklyCap);
      setRestDays(editing.restDays);
      setGrowthRate(editing.growthRate);
    } else {
      setName('');
      setType('workbook');
      setBaseDailyAmount(20);
      setWeeklyCap(150);
      setRestDays([0]);
      setGrowthRate(0.07);
    }
    setError('');
  }, [open, editing]);

  const preview = useMemo(
    () =>
      previewOverloadSchedule({
        type,
        baseDailyAmount: Math.max(1, baseDailyAmount || 1),
        weeklyCap: Math.max(1, weeklyCap || 1),
        restDays,
        growthRate,
        loadLevel: editing?.loadLevel ?? 0,
      }),
    [type, baseDailyAmount, weeklyCap, restDays, growthRate, editing],
  );

  if (!open) return null;

  const toggleRestDay = (day: number) => {
    setRestDays((prev) => {
      if (prev.includes(day)) return prev.filter((d) => d !== day);
      if (prev.length >= 6) return prev; // 최소 주 1일 학습 유지
      return [...prev, day].sort((a, b) => a - b);
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('과목 이름을 입력해주세요.');
      return;
    }
    if (!Number.isFinite(baseDailyAmount) || baseDailyAmount < 1) {
      setError('기준 수량은 1 이상이어야 합니다.');
      return;
    }
    if (!Number.isFinite(weeklyCap) || weeklyCap < baseDailyAmount) {
      setError('주간 상한은 일일 기준 수량 이상이어야 합니다.');
      return;
    }
    onSave({
      name: name.trim(),
      type,
      baseDailyAmount: Math.floor(baseDailyAmount),
      weeklyCap: Math.floor(weeklyCap),
      restDays,
      growthRate,
    });
    onClose();
  };

  const unit = type === 'lecture' ? '강' : '문제';

  return (
    <div
      className="scrim-overlay animate-scrim-in fixed inset-0 z-50 flex items-end justify-center p-0"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="surface-modal animate-sheet-in w-full max-w-xl rounded-t-[28px] p-5 pt-3 safe-bottom max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[var(--border-strong)]" />
        <div className="flex items-center justify-between">
          <h3 className="text-[17px] font-semibold text-[var(--label-primary)] tracking-tight">
            {editing ? '과목 수정' : '새 과목 추가'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="btn-press hover-tint w-8 h-8 rounded-full flex items-center justify-center text-[var(--label-tertiary)]"
          >
            <X className="w-4.5 h-4.5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {/* 과목명 */}
          <div>
            <label className="block text-[13px] font-semibold text-[var(--label-secondary)] mb-1.5">
              과목명
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="예: 수학 기출 문제집, 영어 구문 인강"
              className="w-full h-11 px-3.5 rounded-[12px] bg-[var(--surface-secondary)] text-[15px] text-[var(--label-primary)] placeholder:text-[var(--label-tertiary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
            />
          </div>

          {/* 과제 유형 */}
          <div>
            <label className="block text-[13px] font-semibold text-[var(--label-secondary)] mb-1.5">
              과제 유형
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setType('workbook');
                  if (baseDailyAmount < 5) {
                    setBaseDailyAmount(20);
                    setWeeklyCap(150);
                  }
                }}
                className={`btn-press h-11 rounded-[12px] flex items-center justify-center gap-1.5 text-[14px] font-semibold ${
                  type === 'workbook'
                    ? 'bg-[var(--accent)] text-white'
                    : 'bg-[var(--surface-secondary)] text-[var(--label-primary)]'
                }`}
              >
                <BookOpen className="w-4 h-4" strokeWidth={2} />
                문제집 (자동 증가)
              </button>
              <button
                type="button"
                onClick={() => {
                  setType('lecture');
                  if (baseDailyAmount > 10) {
                    setBaseDailyAmount(2);
                    setWeeklyCap(12);
                  }
                }}
                className={`btn-press h-11 rounded-[12px] flex items-center justify-center gap-1.5 text-[14px] font-semibold ${
                  type === 'lecture'
                    ? 'bg-[var(--accent)] text-white'
                    : 'bg-[var(--surface-secondary)] text-[var(--label-primary)]'
                }`}
              >
                <Video className="w-4 h-4" strokeWidth={2} />
                인강 (고정 페이스)
              </button>
            </div>
          </div>

          {/* 수량 & 주간 상한 */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[12.5px] font-semibold text-[var(--label-secondary)] mb-1.5">
                {type === 'lecture' ? '일일 고정 수량 (강)' : '초기 기준 수량 B (문제)'}
              </label>
              <input
                type="number"
                min={1}
                max={500}
                value={baseDailyAmount}
                onChange={(e) => setBaseDailyAmount(Number(e.target.value))}
                className="w-full h-11 px-3.5 rounded-[12px] bg-[var(--surface-secondary)] text-[15px] font-semibold text-[var(--label-primary)] tabular-nums focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
              />
            </div>
            <div>
              <label className="block text-[12.5px] font-semibold text-[var(--label-secondary)] mb-1.5">
                주간 최대 상한 ({unit})
              </label>
              <input
                type="number"
                min={1}
                max={3000}
                value={weeklyCap}
                onChange={(e) => setWeeklyCap(Number(e.target.value))}
                className="w-full h-11 px-3.5 rounded-[12px] bg-[var(--surface-secondary)] text-[15px] font-semibold text-[var(--label-primary)] tabular-nums focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
              />
            </div>
          </div>

          {/* 증가율 (문제집 전용) */}
          {type === 'workbook' && (
            <div>
              <label className="block text-[13px] font-semibold text-[var(--label-secondary)] mb-1.5">
                주간 증가율 (r)
              </label>
              <div className="grid grid-cols-3 gap-2">
                {GROWTH_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setGrowthRate(opt.value)}
                    className={`btn-press py-2.5 px-2 rounded-[12px] text-center ${
                      growthRate === opt.value
                        ? 'bg-[var(--accent)] text-white'
                        : 'bg-[var(--surface-secondary)] text-[var(--label-primary)]'
                    }`}
                  >
                    <div className="text-[12.5px] font-semibold">{opt.label}</div>
                    <div
                      className={`text-[10.5px] mt-0.5 ${
                        growthRate === opt.value ? 'text-white/80' : 'text-[var(--label-tertiary)]'
                      }`}
                    >
                      {opt.desc}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* 휴식 요일 */}
          <div>
            <label className="block text-[13px] font-semibold text-[var(--label-secondary)] mb-1.5">
              휴식 요일 (쿨타임)
            </label>
            <div className="grid grid-cols-7 gap-1.5">
              {DAY_LABELS.map((label, idx) => {
                const isRest = restDays.includes(idx);
                return (
                  <button
                    key={label}
                    type="button"
                    onClick={() => toggleRestDay(idx)}
                    className={`btn-press h-10 rounded-[10px] text-[13px] font-semibold ${
                      isRest
                        ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                        : 'bg-[var(--surface-secondary)] text-[var(--label-secondary)]'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
            <p className="mt-1.5 text-[12px] text-[var(--label-tertiary)]">
              선택된 요일은 할당량이 배치되지 않으며 스트릭이 유지됩니다.
            </p>
          </div>

          {/* 증가 공식 미리보기 */}
          <div className="surface-inset rounded-[16px] p-3.5">
            <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[var(--label-secondary)]">
              <TrendingUp className="w-3.5 h-3.5 text-[var(--accent)]" strokeWidth={2.2} />
              {type === 'lecture' ? '고정 페이스 미리보기' : '점진적 과부하 미리보기 (주간 상한 적용)'}
            </div>
            <div className="mt-2.5 grid grid-cols-5 gap-1.5 text-center">
              {preview.map((p) => (
                <div key={p.label} className="rounded-[10px] bg-[var(--surface-elevated)] py-2 px-1">
                  <div className="text-[10.5px] font-medium text-[var(--label-tertiary)]">{p.label}</div>
                  <div className="mt-0.5 text-[13.5px] font-semibold text-[var(--label-primary)] tabular-nums">
                    {p.final}
                    <span className="text-[10px] font-medium text-[var(--label-tertiary)]">{unit}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {error && (
            <p className="text-[13px] font-semibold text-[var(--system-red)] text-center">{error}</p>
          )}

          <button
            type="submit"
            className="btn-press hover-accent w-full h-12 rounded-[14px] bg-[var(--accent)] text-white text-[15px] font-semibold"
          >
            {editing ? '수정 사항 저장' : '과목 추가하기'}
          </button>
        </form>
      </div>
    </div>
  );
}
