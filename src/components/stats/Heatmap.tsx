import { useMemo } from 'react';
import type { DailyRecord } from '../../types';
import { getLastNDates, formatShortDate } from '../../utils/dateUtils';

interface HeatmapProps {
  records: Record<string, DailyRecord>;
  businessDate: string;
}

const HEATMAP_DAYS = 70; // 최근 10주 (10 x 7)

function getCellClass(total: number, done: number): string {
  if (total === 0) return 'bg-[var(--surface-secondary)]';
  const ratio = done / total;
  if (ratio >= 1) return 'bg-[#34c759] dark:bg-[#30d158]';
  if (ratio >= 0.66) return 'bg-[#34c759]/75 dark:bg-[#30d158]/75';
  if (ratio >= 0.33) return 'bg-[#34c759]/50 dark:bg-[#30d158]/50';
  if (ratio > 0) return 'bg-[#34c759]/28 dark:bg-[#30d158]/30';
  return 'bg-[var(--surface-tertiary)]';
}

export function Heatmap({ records, businessDate }: HeatmapProps) {
  const cells = useMemo(() => {
    const dates = getLastNDates(businessDate, HEATMAP_DAYS);
    return dates.map((date) => {
      const rec = records[date];
      const entries = rec?.entries;
      const total = entries?.length ?? 0;
      let done = 0;
      if (entries) {
        for (let i = 0; i < entries.length; i++) {
          if (entries[i].isCompleted) done += 1;
        }
      }
      return {
        date,
        total,
        done,
        cellClass: getCellClass(total, done),
        isToday: date === businessDate,
      };
    });
  }, [records, businessDate]);

  return (
    <div className="surface-card rounded-[24px] p-5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="text-[15px] font-semibold text-[var(--label-primary)]">공부 잔디 (최근 10주)</h3>
          <p className="mt-0.5 text-[12px] text-[var(--label-secondary)]">
            {formatShortDate(cells[0].date)} ~ {formatShortDate(cells[cells.length - 1].date)}
          </p>
        </div>
        <div className="flex items-center gap-1 text-[10.5px] text-[var(--label-tertiary)] shrink-0">
          <span>낮음</span>
          <span className="w-2.5 h-2.5 rounded-[3px] bg-[var(--surface-secondary)]" />
          <span className="w-2.5 h-2.5 rounded-[3px] bg-[#34c759]/28 dark:bg-[#30d158]/30" />
          <span className="w-2.5 h-2.5 rounded-[3px] bg-[#34c759]/65 dark:bg-[#30d158]/65" />
          <span className="w-2.5 h-2.5 rounded-[3px] bg-[#34c759] dark:bg-[#30d158]" />
          <span>올클</span>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-10 gap-1.5">
        {cells.map((cell) => (
          <div
            key={cell.date}
            title={`${cell.date}: ${cell.total > 0 ? `${cell.done}/${cell.total} 완료` : '기록 없음'}`}
            className={`aspect-square rounded-[6px] ${cell.cellClass} ${
              cell.isToday ? 'ring-2 ring-[var(--accent)] ring-offset-1 ring-offset-[var(--surface-elevated)]' : ''
            }`}
          />
        ))}
      </div>
    </div>
  );
}
