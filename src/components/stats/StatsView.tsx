import { useMemo } from 'react';
import { Activity, BookOpen, Flame, Video } from 'lucide-react';
import type { DailyRecord, SubjectTask } from '../../types';
import { calculateOverallAcwr } from '../../utils/overloadFormula';
import { GAME_ASSETS } from '../common/ItemIcon';
import { WeeklyChart } from './WeeklyChart';
import { Heatmap } from './Heatmap';

interface StatsViewProps {
  subjects: SubjectTask[];
  records: Record<string, DailyRecord>;
  businessDate: string;
}

export function StatsView({ subjects, records, businessDate }: StatsViewProps) {
  const overallStreak = useMemo(
    () => (subjects.length > 0 ? Math.min(...subjects.map((s) => s.currentStreak)) : 0),
    [subjects],
  );

  const totalClearedDays = useMemo(
    () => Object.values(records).filter((r) => r.allCleared).length,
    [records],
  );

  const acwr = useMemo(
    () => calculateOverallAcwr(subjects, records, businessDate),
    [subjects, records, businessDate],
  );

  const acwrMeta = {
    insufficient: {
      label: '데이터 수집 중 (7일 미만)',
      badge: 'bg-[var(--surface-secondary)] text-[var(--label-secondary)]',
      desc: '최근 기록이 7일 이상 쌓이면 ACWR 부하 캡(1.3)이 자동 적용됩니다.',
    },
    low: {
      label: '저부하 (< 0.8)',
      badge: 'bg-[var(--accent-soft)] text-[var(--accent)]',
      desc: '최근 28일 평균 대비 학습량이 낮습니다. 템포를 유지하세요.',
    },
    optimal: {
      label: '적정 범위 (0.8 ~ 1.3)',
      badge: 'bg-[var(--system-green-soft)] text-[var(--system-green)]',
      desc: '과부하 리스크 없이 공부 체력을 단단하게 쌓는 이상적인 구간입니다.',
    },
    high: {
      label: '과부하 주의 (> 1.3)',
      badge: 'bg-[var(--system-orange-soft)] text-[var(--system-orange)]',
      desc: '급격한 부하 상승 구간입니다. 자동 공식이 추가 증량을 제한합니다.',
    },
  }[acwr.status];

  return (
    <div className="space-y-4">
      {/* 핵심 지표 카드 */}
      <section className="grid grid-cols-2 gap-3">
        <div className="surface-card rounded-[24px] p-4 flex items-center justify-between gap-2">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[var(--label-secondary)]">
              <Flame className="w-4 h-4 text-[var(--system-orange)]" strokeWidth={2.2} />
              올클리어 스트릭
            </div>
            <div className="mt-2 text-[30px] font-bold tracking-[-0.03em] text-[var(--label-primary)] leading-none tabular-nums">
              {overallStreak}
              <span className="text-[14px] font-semibold text-[var(--label-secondary)] ml-1">일</span>
            </div>
            <p className="mt-2 text-[11.5px] text-[var(--label-tertiary)] tabular-nums">
              누적 올클리어 {totalClearedDays}일
            </p>
          </div>
          <img
            src={GAME_ASSETS.badge1}
            alt="공부 체력 배지"
            draggable={false}
            className={`w-13 h-13 object-contain scale-110 select-none pointer-events-none shrink-0 ${
              overallStreak > 0 ? 'opacity-100' : 'opacity-55 grayscale-[30%]'
            }`}
          />
        </div>

        <div className="surface-card rounded-[24px] p-4">
          <div className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[var(--label-secondary)]">
            <Activity className="w-4 h-4 text-[var(--accent)]" strokeWidth={2.2} />
            ACWR 부하 비율
          </div>
          <div className="mt-2 text-[30px] font-bold tracking-[-0.03em] text-[var(--label-primary)] leading-none tabular-nums">
            {acwr.ratio !== null ? acwr.ratio.toFixed(2) : '--'}
          </div>
          <p className="mt-2 text-[11.5px] text-[var(--label-tertiary)] tabular-nums">
            7일 {acwr.avg7} / 28일 {acwr.avg28}문제
          </p>
        </div>
      </section>

      {/* ACWR 안내 카드 */}
      <section className="surface-card rounded-[24px] p-4 flex items-start justify-between gap-3">
        <div>
          <span className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${acwrMeta.badge}`}>
            {acwrMeta.label}
          </span>
          <p className="mt-2 text-[13px] text-[var(--label-secondary)] leading-relaxed">{acwrMeta.desc}</p>
        </div>
        <span className="text-[11.5px] font-semibold text-[var(--label-tertiary)] tabular-nums shrink-0">
          {acwr.recordedDays}일 기록
        </span>
      </section>

      {/* 주간 달성률 그래프 */}
      <WeeklyChart records={records} businessDate={businessDate} />

      {/* 공부 잔디 */}
      <Heatmap records={records} businessDate={businessDate} />

      {/* 과목별 스트릭 */}
      <section className="space-y-2.5">
        <h3 className="text-[13px] font-semibold text-[var(--label-secondary)] px-1">과목별 스트릭</h3>
        {subjects.length === 0 ? (
          <div className="surface-card rounded-[20px] p-6 text-center text-[13.5px] text-[var(--label-secondary)]">
            등록된 과목이 없습니다.
          </div>
        ) : (
          subjects.map((subject) => (
            <div
              key={subject.id}
              className="surface-card rounded-[20px] px-4 py-3.5 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className={`w-9 h-9 rounded-[10px] flex items-center justify-center shrink-0 ${
                    subject.type === 'lecture'
                      ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                      : 'bg-[var(--system-indigo-soft)] text-[var(--system-indigo)]'
                  }`}
                >
                  {subject.type === 'lecture' ? (
                    <Video className="w-4 h-4" strokeWidth={2.1} />
                  ) : (
                    <BookOpen className="w-4 h-4" strokeWidth={2.1} />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="text-[15px] font-semibold text-[var(--label-primary)] truncate">
                    {subject.name}
                  </div>
                  <div className="text-[12px] text-[var(--label-secondary)] tabular-nums">
                    내부 부하 레벨 {Math.floor(subject.loadLevel)}
                  </div>
                </div>
              </div>
              <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--surface-secondary)] text-[13px] font-semibold text-[var(--label-primary)] tabular-nums shrink-0">
                <Flame
                  className={`w-3.5 h-3.5 ${subject.currentStreak > 0 ? 'text-[var(--system-orange)]' : 'text-[var(--label-tertiary)]'}`}
                  strokeWidth={2.2}
                />
                {subject.currentStreak}일
              </div>
            </div>
          ))
        )}
      </section>
    </div>
  );
}
