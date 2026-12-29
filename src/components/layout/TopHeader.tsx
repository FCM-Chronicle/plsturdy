import { memo, useEffect, useState } from 'react';
import { Clock, Coins, Moon, Settings, Sun } from 'lucide-react';
import {
  formatKoreanDate,
  getCountdownToReset,
  isAfterMidnightBeforeReset,
} from '../../utils/dateUtils';
import { GAME_ASSETS } from '../common/ItemIcon';
import GlassSurface from '../common/GlassSurface';

interface TopHeaderProps {
  businessDate: string;
  coins: number;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onOpenSettings: () => void;
}

const ResetCountdown = memo(function ResetCountdown() {
  const [formatted, setFormatted] = useState(() => getCountdownToReset(new Date(), 5).formatted);

  useEffect(() => {
    const tick = () => {
      const next = getCountdownToReset(new Date(), 5).formatted;
      setFormatted((prev) => (prev === next ? prev : next));
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <span className="text-[12px] font-semibold text-[var(--label-primary)] tabular-nums tracking-tight">
      {formatted}
    </span>
  );
});

export const TopHeader = memo(function TopHeader({
  businessDate,
  coins,
  theme,
  onToggleTheme,
  onOpenSettings,
}: TopHeaderProps) {
  const [lateNight, setLateNight] = useState(() => isAfterMidnightBeforeReset(new Date(), 5));

  useEffect(() => {
    const checkLateNight = () => {
      const next = isAfterMidnightBeforeReset(new Date(), 5);
      setLateNight((prev) => (prev === next ? prev : next));
    };
    checkLateNight();
    const timer = window.setInterval(checkLateNight, 30000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <header className="sticky top-0 z-30 safe-top px-4 pb-2 flex justify-center">
      <GlassSurface
        width="100%"
        height="auto"
        borderRadius={26}
        tint="#8e95a0"
        tintOpacity={0.28}
        frost={10}
        refraction={1}
        depth={20}
        shine={1.1}
        shadow={0.65}
        interactive={false}
        style={{ maxWidth: '36rem' }}
      >
        <div className="w-full px-3.5 py-2.5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-full bg-[var(--surface-secondary)] flex items-center justify-center shrink-0 overflow-hidden">
            <img
              src={GAME_ASSETS.badge1}
              alt="PlsSturdy 엠블럼"
              draggable={false}
              decoding="async"
              className="w-full h-full object-contain scale-115 select-none pointer-events-none"
            />
          </div>
          <div className="min-w-0">
            <div className="flex items-baseline gap-1.5">
              <span className="text-[17px] font-semibold tracking-[-0.02em] text-[var(--label-primary)] leading-none">
                PlsSturdy
              </span>
              <span className="text-[11px] font-medium text-[var(--label-tertiary)] tracking-tight">
                plSturdy
              </span>
            </div>
            <div className="mt-1 flex items-center gap-1.5 text-[12px] font-medium text-[var(--label-secondary)] leading-none">
              <span>{formatKoreanDate(businessDate)}</span>
              {lateNight && (
                <span className="px-1.5 py-0.5 rounded-full bg-[var(--system-orange-soft)] text-[var(--system-orange)] text-[10px] font-semibold leading-none">
                  새벽 귀속
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <div
            className="flex items-center gap-1 px-2.5 h-8 rounded-full bg-[var(--system-orange-soft)] text-[var(--system-orange)]"
            title="보유 코인 (문제 +2 / 인강 +15)"
          >
            <Coins className="w-3.5 h-3.5" strokeWidth={2.2} />
            <span className="text-[12px] font-bold tabular-nums tracking-tight">{coins}</span>
          </div>

          <div
            className="flex items-center gap-1.5 px-2.5 h-8 rounded-full bg-[rgb(120_120_128/0.12)]"
            title="다음 새벽 5시(KST) 리셋까지 남은 시간"
          >
            <Clock className="w-3.5 h-3.5 text-[var(--label-secondary)]" strokeWidth={2} />
            <ResetCountdown />
          </div>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? '라이트 모드로 전환' : '다크 모드로 전환'}
            title={theme === 'dark' ? '라이트 모드' : '다크 모드'}
            className="btn-press hover-tint relative w-9 h-9 rounded-full flex items-center justify-center text-[var(--label-primary)] overflow-hidden"
          >
            <Sun
              className={`w-[19px] h-[19px] absolute transition-all duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] ${
                theme === 'dark'
                  ? 'opacity-0 rotate-90 scale-50'
                  : 'opacity-100 rotate-0 scale-100'
              }`}
              strokeWidth={1.85}
            />
            <Moon
              className={`w-[18px] h-[18px] absolute transition-all duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] ${
                theme === 'dark'
                  ? 'opacity-100 rotate-0 scale-100'
                  : 'opacity-0 -rotate-90 scale-50'
              }`}
              strokeWidth={1.85}
            />
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="설정 열기"
            className="btn-press hover-tint w-9 h-9 rounded-full flex items-center justify-center text-[var(--label-primary)]"
          >
            <Settings className="w-[19px] h-[19px]" strokeWidth={1.85} />
          </button>
        </div>
        </div>
      </GlassSurface>
    </header>
  );
});
