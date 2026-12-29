import { useCallback, useEffect, useState } from 'react';
import type { TabKey } from './types';
import { usePlsSturdyStore } from './hooks/usePlsSturdyStore';
import { TopHeader } from './components/layout/TopHeader';
import { FloatingTabBar } from './components/layout/FloatingTabBar';
import { TodayView } from './components/today/TodayView';
import { PlanView } from './components/plan/PlanView';
import { InventoryView } from './components/inventory/InventoryView';
import { StatsView } from './components/stats/StatsView';
import { SettingsDrawer } from './components/settings/SettingsDrawer';
import { SubjectFormModal } from './components/plan/SubjectFormModal';

export default function App() {
  const store = usePlsSturdyStore();
  const [activeTab, setActiveTab] = useState<TabKey>('today');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [addSubjectOpen, setAddSubjectOpen] = useState(false);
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
  const goPlan = useCallback(() => setActiveTab('plan'), []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  return (
    <div className="min-h-screen flex flex-col">
      <TopHeader
        businessDate={store.businessDate}
        coins={store.state.coins ?? 0}
        theme={theme}
        onToggleTheme={toggleTheme}
        onOpenSettings={openSettings}
      />

      <main className="flex-1 mx-auto w-full max-w-xl px-4 pt-2 pb-28">
        {activeTab === 'today' && (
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
        )}

        {activeTab === 'plan' && (
          <PlanView
            subjects={store.state.subjects}
            records={store.state.records}
            businessDate={store.businessDate}
            onAddSubject={store.addSubject}
            onUpdateSubject={store.updateSubject}
            onDeleteSubject={store.deleteSubject}
            onRedistribute={store.redistributeMissedQuota}
            onToast={showToast}
          />
        )}

        {activeTab === 'inventory' && (
          <InventoryView
            inventory={store.state.inventory}
            history={store.state.history}
            realRewards={store.state.settings.realRewards}
            subjects={store.state.subjects}
            todayRecord={store.todayRecord}
            pendingDoubleBooster={Boolean(store.state.pendingDoubleBooster)}
            onCraftShield={store.craftShield}
            onUseShield={store.useShieldFull}
            onUseDefer={store.useDeferTicket}
            onActivateBooster={store.activateDoubleBooster}
            onUseRealReward={store.useRealReward}
            onToast={showToast}
          />
        )}

        {activeTab === 'stats' && (
          <StatsView
            subjects={store.state.subjects}
            records={store.state.records}
            businessDate={store.businessDate}
          />
        )}
      </main>

      <FloatingTabBar
        activeTab={activeTab}
        onChangeTab={setActiveTab}
        onAddClick={() => setAddSubjectOpen(true)}
        inventoryCount={store.totalInventoryCount}
        chestReady={store.canClaimChest}
      />

      <SubjectFormModal
        open={addSubjectOpen}
        editing={null}
        onClose={() => setAddSubjectOpen(false)}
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

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="apple-glass animate-toast-in fixed bottom-24 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 text-[13px] font-semibold text-[var(--label-primary)] max-w-[90vw] truncate"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
