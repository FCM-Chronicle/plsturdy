import { useCallback, useEffect, useMemo, useState } from 'react';
import type { TabKey } from './types';
import { usePlsSturdyStore } from './hooks/usePlsSturdyStore';
import { calculateOverallAcwr } from './utils/overloadFormula';
import { TopHeader } from './components/layout/TopHeader';
import { FloatingTabBar } from './components/layout/FloatingTabBar';
import { SwipeableTabPager } from './components/layout/SwipeableTabPager';
import { TodayView } from './components/today/TodayView';
import { PlanView } from './components/plan/PlanView';
import { BattleView } from './components/rpg/BattleView';
import { InventoryView } from './components/inventory/InventoryView';
import { StatsView } from './components/stats/StatsView';
import { SettingsDrawer } from './components/settings/SettingsDrawer';
import { SubjectFormModal } from './components/plan/SubjectFormModal';
import { DevCheatModal } from './components/rpg/DevCheatModal';

export default function App() {
  const store = usePlsSturdyStore();
  const [activeTab, setActiveTab] = useState<TabKey>('today');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [addSubjectOpen, setAddSubjectOpen] = useState(false);
  const [devCheatOpen, setDevCheatOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    if (typeof window === 'undefined') return 'light';
    const saved = window.localStorage.getItem('plsturdy-theme');
    if (saved === 'light' || saved === 'dark') return saved;
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    window.localStorage.setItem('plsturdy-theme', theme);
  }, [theme]);

  const toggleTheme = useCallback(() => {
    const root = document.documentElement;
    root.classList.add('theme-transitioning');
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
    window.setTimeout(() => {
      root.classList.remove('theme-transitioning');
    }, 420);
  }, []);

  const showToast = useCallback((message: string) => {
    setToast(message);
  }, []);

  const openSettings = useCallback(() => setSettingsOpen(true), []);
  const closeSettings = useCallback(() => setSettingsOpen(false), []);
  const openAddSubject = useCallback(() => setAddSubjectOpen(true), []);
  const closeAddSubject = useCallback(() => setAddSubjectOpen(false), []);
  const goPlan = useCallback(() => setActiveTab('plan'), []);
  const goInventory = useCallback(() => setActiveTab('inventory'), []);

  const acwrOptimal = useMemo(
    () =>
      calculateOverallAcwr(store.state.subjects, store.state.records, store.businessDate).status ===
      'optimal',
    [store.state.subjects, store.state.records, store.businessDate],
  );

  // 전투 탭이 아닌 곳에서 공격 발생 시 간단한 토스트 피드백
  useEffect(() => {
    const hit = store.lastHitFeedback;
    if (!hit || activeTab === 'battle') return;
    if (hit.defeatedCount > 0) {
      showToast(
        `${hit.isCrit ? 'CRIT! ' : ''}-${hit.damage} DMG · 적 ${hit.defeatedCount}마리 처치! (전투 탭에서 보상 확인)`,
      );
    }
  }, [store.lastHitFeedback?.id, activeTab, showToast]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // 비밀 개발자 모드: Shift + S (타이머 100배속), Shift + D (DEV 치트 콘솔)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || !e.shiftKey || e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key === 'S' || e.key === 's') {
        e.preventDefault();
        const enabled = store.toggleDevSpeed();
        showToast(enabled ? '[DEV] 타이머 100배속 ON' : '[DEV] 타이머 100배속 OFF');
      } else if (e.key === 'D' || e.key === 'd') {
        e.preventDefault();
        setDevCheatOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [store.toggleDevSpeed, showToast]);

  return (
    <div className="min-h-screen flex flex-col">
      <TopHeader
        businessDate={store.businessDate}
        coins={store.state.coins ?? 0}
        theme={theme}
        onToggleTheme={toggleTheme}
        onOpenSettings={openSettings}
      />

      <main className="flex-1 flex flex-col w-full">
        <SwipeableTabPager
          activeTab={activeTab}
          onChangeTab={setActiveTab}
          renderTab={(tab, isActive) => {
            if (tab === 'today') {
              return (
                <TodayView
                  subjects={store.state.subjects}
                  records={store.state.records}
                  todayRecord={store.todayRecord}
                  inventory={store.state.inventory}
                  claimedQuestIds={store.state.claimedQuestIds}
                  pendingDoubleBooster={Boolean(store.state.pendingDoubleBooster)}
                  canClaimChest={store.canClaimChest}
                  maxChestsToday={store.maxChestsToday}
                  lastChestClaimedDate={store.state.lastChestClaimedDate}
                  businessDate={store.businessDate}
                  onToggleTask={store.toggleTaskComplete}
                  onAdjustProgress={store.adjustTaskProgress}
                  onOpenChest={store.openAllClearChest}
                  onClaimQuest={store.claimQuestReward}
                  onUseShield={store.useShieldFull}
                  onUseDefer={store.useDeferTicket}
                  onActivateBooster={store.activateDoubleBooster}
                  onAddSubject={store.addSubject}
                  onUpdateSubject={store.updateSubject}
                  onDeleteSubject={store.deleteSubject}
                  onGoPlan={goPlan}
                  onToast={showToast}
                />
              );
            }

            if (tab === 'plan') {
              return (
                <PlanView
                  subjects={store.state.subjects}
                  records={store.state.records}
                  businessDate={store.businessDate}
                  scheduleBlocks={store.state.scheduleBlocks ?? []}
                  timerSubjects={store.state.timerSubjects ?? []}
                  activeTimer={store.state.activeTimer ?? null}
                  todayStudySeconds={store.state.studySecondsByDate?.[store.businessDate] ?? {}}
                  recentSessions={store.state.studySessions ?? []}
                  isActive={isActive}
                  onAddSubject={store.addSubject}
                  onUpdateSubject={store.updateSubject}
                  onDeleteSubject={store.deleteSubject}
                  onRedistribute={store.redistributeMissedQuota}
                  onAddScheduleBlock={store.addScheduleBlock}
                  onUpdateScheduleBlock={store.updateScheduleBlock}
                  onDeleteScheduleBlock={store.deleteScheduleBlock}
                  onAddTimerSubject={store.addTimerSubject}
                  onUpdateTimerSubjectColor={store.updateTimerSubjectColor}
                  onRemoveTimerSubject={store.removeTimerSubject}
                  onSelectTimerSubject={store.selectTimerSubject}
                  onStartTimer={store.startTimer}
                  onPauseTimer={store.pauseTimer}
                  onStopAndSaveTimer={store.stopAndSaveTimer}
                  onDiscardTimer={store.discardActiveTimer}
                  onToast={showToast}
                  timerAttackRemainderSec={store.rpg.timerAttackRemainderSec}
                />
              );
            }

            if (tab === 'battle') {
              return (
                <BattleView
                  rpg={store.rpg}
                  hitFeedback={store.lastHitFeedback}
                  acwrOptimal={acwrOptimal}
                  onClaimRpgReward={store.claimRpgReward}
                  onUseHpPotion={store.useHpPotion}
                  onRetreatRpgZone={store.retreatRpgZone}
                  onMarkRulebookSeen={store.markRulebookSeen}
                  onGoForge={goInventory}
                  onToast={showToast}
                />
              );
            }

            if (tab === 'inventory') {
              return (
                <InventoryView
                  inventory={store.state.inventory}
                  history={store.state.history}
                  realRewards={store.state.settings.realRewards}
                  subjects={store.state.subjects}
                  todayRecord={store.todayRecord}
                  pendingDoubleBooster={Boolean(store.state.pendingDoubleBooster)}
                  coins={store.state.coins ?? 0}
                  rpg={store.rpg}
                  onCraftShield={store.craftShield}
                  onUseShield={store.useShieldFull}
                  onUseDefer={store.useDeferTicket}
                  onActivateBooster={store.activateDoubleBooster}
                  onUseRealReward={store.useRealReward}
                  onCraftEquipment={store.craftEquipment}
                  onUpgradeEquipment={store.upgradeEquipment}
                  onEnchantEquipment={store.enchantEquipment}
                  onEquipItem={store.equipItem}
                  onPullGacha={store.pullGacha}
                  onBuyShopItem={store.buyShopItem}
                  onToast={showToast}
                />
              );
            }

            return (
              <StatsView
                subjects={store.state.subjects}
                records={store.state.records}
                businessDate={store.businessDate}
                rpg={store.rpg}
                coins={store.state.coins ?? 0}
                onToast={showToast}
              />
            );
          }}
        />
      </main>

      <FloatingTabBar
        activeTab={activeTab}
        onChangeTab={setActiveTab}
        onAddClick={openAddSubject}
        inventoryCount={store.totalInventoryCount}
        chestReady={store.canClaimChest}
        timerRunning={Boolean(store.state.activeTimer && store.state.activeTimer.startedAt !== null)}
        pendingRpgRewards={store.rpg.pendingRewards.length}
      />

      <SubjectFormModal
        open={addSubjectOpen}
        editing={null}
        onClose={closeAddSubject}
        onSave={(input) => {
          store.addSubject(input);
          showToast(`[${input.name}] 학습이 추가되었습니다.`);
        }}
      />

      <SettingsDrawer
        open={settingsOpen}
        state={store.state}
        businessDate={store.businessDate}
        onClose={closeSettings}
        onUpdateSettings={store.updateSettings}
        onImportState={store.importFullState}
        onResetAll={store.resetAllData}
        onToast={showToast}
      />

      <DevCheatModal
        open={devCheatOpen}
        devSpeedEnabled={store.devSpeedEnabled}
        onClose={() => setDevCheatOpen(false)}
        onRunCheat={store.applyDevCheat}
        onToggleDevSpeed={store.toggleDevSpeed}
        onToast={showToast}
      />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="apple-glass animate-toast-in fixed bottom-24 left-1/2 -translate-x-1/2 z-50 rounded-full px-4 py-2.5 text-[13px] font-semibold text-[var(--label-primary)] max-w-[90vw] truncate"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
