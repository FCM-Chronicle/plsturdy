import { memo, useCallback } from 'react';
import { BarChart3, CalendarRange, CheckCircle2, Package, Plus, Swords } from 'lucide-react';
import type { TabKey } from '../../types';
import GlassSurface, { GlassLens } from '../common/GlassSurface';

interface FloatingTabBarProps {
  activeTab: TabKey;
  onChangeTab: (tab: TabKey) => void;
  onAddClick: () => void;
  inventoryCount: number;
  chestReady: boolean;
  timerRunning?: boolean;
  pendingRpgRewards?: number;
}

const TABS: Array<{ key: TabKey; label: string; icon: typeof CheckCircle2 }> = [
  { key: 'today', label: '오늘', icon: CheckCircle2 },
  { key: 'plan', label: '계획', icon: CalendarRange },
  { key: 'battle', label: '전투', icon: Swords },
  { key: 'inventory', label: '아이템', icon: Package },
  { key: 'stats', label: '기록', icon: BarChart3 },
];

export const FloatingTabBar = memo(function FloatingTabBar({
  activeTab,
  onChangeTab,
  onAddClick,
  inventoryCount,
  chestReady,
  timerRunning = false,
  pendingRpgRewards = 0,
}: FloatingTabBarProps) {
  const activeIndex = Math.max(
    0,
    TABS.findIndex((t) => t.key === activeTab),
  );

  const handleLensChange = useCallback(
    (index: number) => {
      const next = TABS[index];
      if (next) onChangeTab(next.key);
    },
    [onChangeTab],
  );

  const renderTabItems = (selectedLayer: boolean) => (
    <div className="flex w-full h-[54px] px-1 items-center">
      {TABS.map(({ key, label, icon: Icon }) => {
        const active = activeTab === key;
        const badgeColor =
          active || selectedLayer
            ? 'bg-[var(--accent)] text-white'
            : 'bg-[var(--label-primary)] text-[var(--surface-elevated)]';

        const inner = (
          <>
            <div className="relative">
              <Icon
                className="w-[19px] h-[19px]"
                strokeWidth={active || selectedLayer ? 2.25 : 1.85}
              />
              {key === 'today' && chestReady && !active && (
                <span className="absolute -top-0.5 -right-1 w-2 h-2 rounded-full bg-[var(--system-orange)] ring-2 ring-white" />
              )}
              {key === 'plan' && timerRunning && !active && (
                <span className="absolute -top-0.5 -right-1 w-2 h-2 rounded-full bg-[var(--system-green)] ring-2 ring-white" />
              )}
              {key === 'battle' && pendingRpgRewards > 0 && (
                <span
                  className={`absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full text-[10px] font-bold flex items-center justify-center tabular-nums bg-[var(--system-orange)] text-white`}
                >
                  {pendingRpgRewards > 9 ? '9+' : pendingRpgRewards}
                </span>
              )}
              {key === 'inventory' && inventoryCount > 0 && (
                <span
                  className={`absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full text-[10px] font-bold flex items-center justify-center tabular-nums ${badgeColor}`}
                >
                  {inventoryCount > 99 ? '99+' : inventoryCount}
                </span>
              )}
            </div>
            <span className="text-[10.5px] font-semibold tracking-tight leading-none mt-0.5 whitespace-nowrap">
              {label}
            </span>
          </>
        );

        if (selectedLayer) {
          return (
            <div
              key={key}
              className="flex-1 flex flex-col items-center justify-center gap-0.5 py-2 text-[var(--accent)]"
            >
              {inner}
            </div>
          );
        }

        return (
          <button
            key={key}
            type="button"
            onClick={() => onChangeTab(key)}
            aria-current={active ? 'page' : undefined}
            className="flex-1 relative flex flex-col items-center justify-center gap-0.5 py-2 bg-transparent border-0 rounded-full text-inherit cursor-pointer"
          >
            {inner}
          </button>
        );
      })}
    </div>
  );

  return (
    <nav
      aria-label="주요 메뉴"
      className="fixed bottom-0 left-0 right-0 z-30 safe-bottom px-4 pointer-events-none flex justify-center"
    >
      <div className="w-full max-w-md flex items-center gap-2.5">
        <GlassSurface
          width="100%"
          height={62}
          borderRadius={31}
          tint="auto"
          tintOpacity={0.22}
          frost={4}
          refraction={0.9}
          depth={16}
          dispersion={0}
          shine={1.2}
          shadow={0.55}
          adaptive={false}
          intro={false}
          followPointer={false}
          className="pointer-events-auto flex-1 min-w-0 text-[var(--label-primary)]"
        >
          {renderTabItems(false)}
          <GlassLens
            control="tabs"
            value={activeIndex}
            tint="auto"
            onChange={handleLensChange}
          >
            {renderTabItems(true)}
          </GlassLens>
        </GlassSurface>

        <button
          type="button"
          onClick={onAddClick}
          aria-label="새 과목 추가"
          title="새 과목 추가"
          className="pointer-events-auto btn-press hover-accent w-[62px] h-[62px] rounded-full bg-[var(--accent)] text-white flex items-center justify-center shrink-0 shadow-[0_8px_24px_rgba(0,0,0,0.22)] cursor-pointer border-0"
        >
          <Plus className="w-7 h-7" strokeWidth={2.4} />
        </button>
      </div>
    </nav>
  );
});
