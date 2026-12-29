import { useMemo } from 'react';
import type { DailyRecord } from '../../types';
import { DAY_LABELS, getDayOfWeek, getWeekDates } from '../../utils/dateUtils';

interface WeeklyChartProps {
  records: Record<string, DailyRecord>;
  businessDate: string;
}

export function WeeklyChart({ records, businessDate }: WeeklyChartProps) {
  const items = useMemo(() => {
    const weekDates = getWeekDates(businessDate);
    return weekDates.map((date) => {
      const rec = records[date];
      const entries = rec?.entries;
      const total = entries?.length ?? 0;
      let completed = 0;
      if (entries) {
        for (let i = 0; i < entries.length; i++) {
          if (entries[i].isCompleted) completed += 1;
        }
      }
      const rate = total > 0 ? Math.round((completed / total) * 100) : 0;
      const isToday = date === businessDate;
      return {
        date,
        label: DAY_LABELS[getDayOfWeek(date)],
        rate,
        total,
        completed,
        isToday,
        allCleared: Boolean(rec?.allCleared),
      };
    });
  }, [records, businessDate]);

  return (
    <div className="surface-card rounded-[24px] p-5">
      <div className="flex items-center justify-between">
        <h3 className="text-[15px] font-semibold text-[var(--label-primary)]">이번 주 달성률</h3>
        <span className="text-[12px] font-medium text-[var(--label-tertiary)]">월 ~ 일</span>
      </div>

      <div className="mt-5 grid grid-cols-7 gap-2 items-end h-36">
        {items.map((item) => (
          <div key={item.date} className="flex flex-col items-center h-full justify-end gap-1.5">
            <span className="text-[11px] font-semibold text-[var(--label-secondary)] tabular-nums">
              {item.total > 0 ? `${item.rate}%` : '-'}
            </span>
            <div className="w-full max-w-[28px] flex-1 rounded-full bg-[var(--surface-secondary)] flex items-end overflow-hidden">
              <div
                className="w-full rounded-full transition-all duration-300"
                style={{
                  height: `${Math.max(item.rate > 0 ? 8 : 0, item.rate)}%`,
                  backgroundColor: item.allCleared
                    ? 'var(--system-green)'
                    : item.isToday
                      ? 'var(--accent)'
                      : 'var(--label-tertiary)',
                  transitionTimingFunction: 'var(--ease-apple-out)',
                }}
              />
            </div>
            <span
              className={`text-[12px] font-semibold ${
                item.isToday ? 'text-[var(--accent)]' : 'text-[var(--label-tertiary)]'
              }`}
            >
              {item.label}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
