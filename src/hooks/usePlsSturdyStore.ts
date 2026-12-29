import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CURRENT_SCHEMA_VERSION,
  MAX_TIMER_SUBJECTS,
  STORAGE_KEY,
  type ActiveStudyTimer,
  type AppSettings,
  type BattleHitFeedback,
  type DailyRecord,
  type DailyTaskEntry,
  type GachaPullItem,
  type GrowthRate,
  type ItemType,
  type MaterialType,
  type PlsSturdyState,
  type RewardHistory,
  type RpgState,
  type ScheduleBlock,
  type StudySession,
  type SubjectTask,
  type TaskType,
  type TimerSubject,
} from '../types';
import {
  addDays,
  diffDays,
  getBusinessDate,
  getDayOfWeek,
  getWeekDates,
} from '../utils/dateUtils';
import { calculateDailyTarget, calculateOverallAcwr, decayLoadLevel } from '../utils/overloadFormula';
import { rollChestReward } from '../utils/chestRoller';
import { validateAndMigrateState } from '../utils/backup';
import { ITEM_META } from '../utils/itemMeta';
import { hideTimerNotification, showTimerNotification } from '../utils/timerNotification';
import { getNextTimerColor, isValidHexColor } from '../utils/timerColors';
import type { QuestStatus } from '../utils/quests';
import {
  DEFER_TICKET_SHOP_COST,
  ENCHANT_COIN_COST,
  ENCHANT_CORE_COST,
  ENCHANT_DEFS,
  ENCHANT_DUST_COST,
  EQUIPMENT_MAP,
  formatRomanNumeral,
  GACHA_SINGLE_COST,
  GACHA_TEN_COST,
  MAX_EQUIPMENT_LEVEL,
  POTION_SHOP_COST,
  SHIELD_SHARD_SHOP_COST,
} from '../utils/rpgData';
import {
  applyRolloverCounterAttack,
  applyRpgAttack,
  computeMaxHp,
  createInitialRpgState,
  getUpgradeCost,
  retreatToPreviousZone,
  rollRandomEnchant,
  rollSingleGacha,
  spawnEnemyForWave,
  TIMER_OVERDRIVE_SECONDS,
  TIMER_TICK_SECONDS,
} from '../utils/rpgEngine';

export interface SubjectInput {
  name: string;
  type: TaskType;
  baseDailyAmount: number;
  weeklyCap: number;
  restDays: number[];
  growthRate: GrowthRate;
}

export interface ChestOpenResult {
  itemType: ItemType;
  claimNumber: number;
  maxClaims: number;
  label?: string;
}

export interface ScheduleBlockInput {
  title: string;
  subjectId?: string;
  startTime: string;
  endTime: string;
  dayOfWeek?: number;
}

export function getActiveTimerElapsedSeconds(
  timer: ActiveStudyTimer | null | undefined,
  nowMs: number = Date.now(),
): number {
  if (!timer) return 0;
  const mult = timer.speedMultiplier && timer.speedMultiplier > 0 ? timer.speedMultiplier : 1;
  const running =
    timer.startedAt !== null
      ? Math.max(0, Math.floor(((nowMs - timer.startedAt) / 1000) * mult))
      : 0;
  return Math.max(0, timer.accumulatedSeconds + running);
}

export function formatStudyDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  if (h > 0) {
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function formatStudyDurationKorean(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  if (safe === 0) return '0분';
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  if (h > 0 && m > 0) return `${h}시간 ${m}분`;
  if (h > 0) return `${h}시간`;
  if (m > 0 && s > 0) return `${m}분 ${s}초`;
  if (m > 0) return `${m}분`;
  return `${s}초`;
}

function findTimerSubjectName(state: PlsSturdyState, subjectId: string): string {
  const fromTimer = state.timerSubjects?.find((s) => s.id === subjectId)?.name;
  if (fromTimer) return fromTimer;
  const fromTask = state.subjects.find((s) => s.id === subjectId)?.name;
  return fromTask ?? '과목';
}

function appendStudySeconds(
  prev: PlsSturdyState,
  targetDate: string,
  subjectId: string,
  durationSeconds: number,
  subjectName?: string,
): Pick<PlsSturdyState, 'studySecondsByDate' | 'studySessions'> {
  const safeSeconds = Math.max(0, Math.floor(durationSeconds));
  if (safeSeconds <= 0) {
    return {
      studySecondsByDate: prev.studySecondsByDate ?? {},
      studySessions: prev.studySessions ?? [],
    };
  }
  const prevByDate = prev.studySecondsByDate ?? {};
  const prevDayMap = prevByDate[targetDate] ?? {};
  const nextByDate: Record<string, Record<string, number>> = {
    ...prevByDate,
    [targetDate]: {
      ...prevDayMap,
      [subjectId]: (prevDayMap[subjectId] ?? 0) + safeSeconds,
    },
  };
  const resolvedName = subjectName ?? findTimerSubjectName(prev, subjectId);
  const session: StudySession = {
    id: makeId('sess'),
    subjectId,
    subjectName: resolvedName,
    businessDate: targetDate,
    durationSeconds: safeSeconds,
    endedAt: new Date().toISOString(),
  };
  const nextSessions = [session, ...(prev.studySessions ?? [])].slice(0, 200);
  return { studySecondsByDate: nextByDate, studySessions: nextSessions };
}

function makeId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

export const COIN_PER_WORKBOOK_UNIT = 2; // 문제 1개당 2코인
export const COIN_PER_LECTURE_UNIT = 15; // 인강 1강당 15코인

export function createDefaultState(businessDate: string): PlsSturdyState {
  const subjects: SubjectTask[] = [];

  const base: PlsSturdyState = {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    subjects,
    records: {},
    inventory: {
      shield_shard: 0,
      shield_full: 0,
      defer_ticket: 0,
      double_booster: 0,
      real_reward: 0,
    },
    history: [],
    settings: {
      resetHour: 5,
      alertEnabled: false,
      alertTime: '02:00',
      realRewards: ['좋아하는 간식 먹기', '자유 휴식 20분', '카페 음료 1잔'],
    },
    lastChestClaimedDate: null,
    pendingDoubleBooster: false,
    redistributionPlan: {},
    claimedQuestIds: [],
    coins: 0,
    scheduleBlocks: [],
    timerSubjects: [],
    timerPinnedSubjectIds: [],
    activeTimer: null,
    studySecondsByDate: {},
    studySessions: [],
    lastProcessedDate: businessDate,
    rpg: createInitialRpgState(),
  };

  return ensureDayRolledOver(base, businessDate);
}

function isAllCleared(entries: DailyTaskEntry[]): boolean {
  return entries.length > 0 && entries.every((e) => e.isCompleted);
}

function loadStateFromStorage(businessDate: string): PlsSturdyState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultState(businessDate);
    const parsed: unknown = JSON.parse(raw);
    const validated = validateAndMigrateState(parsed);
    if (!validated.valid || !validated.state) {
      return createDefaultState(businessDate);
    }
    return ensureDayRolledOver(validated.state, businessDate);
  } catch {
    return createDefaultState(businessDate);
  }
}

/**
 * 새벽 5시 날짜 전환 시:
 * 1) 지나간 미완료 활성일 스트릭 0 초기화 + loadLevel 20% 감쇠
 * 2) 오늘 DailyRecord 생성 및 이월량/재분배량/더블 부스터 반영
 */
function ensureDayRolledOver(prev: PlsSturdyState, businessDate: string): PlsSturdyState {
  let subjects = prev.subjects;
  const records = { ...prev.records };
  let pendingDoubleBooster = Boolean(prev.pendingDoubleBooster);
  const lastProcessed = prev.lastProcessedDate ?? null;
  let rpg: RpgState = prev.rpg ?? createInitialRpgState();
  let changed = !prev.rpg;

  // 1) 과거 미정산 날짜 스트릭/부하 정산 (최대 60일 방어)
  if (lastProcessed && lastProcessed < businessDate) {
    const gap = Math.min(60, diffDays(lastProcessed, businessDate));
    let subjectsMutated = false;
    const nextSubjects = subjects.map((s) => ({ ...s }));
    let totalMissedActive = 0;

    for (let i = 0; i < gap; i++) {
      const checkDate = addDays(lastProcessed, i);
      const dow = getDayOfWeek(checkDate);
      const dayRecord = records[checkDate];

      for (const subject of nextSubjects) {
        if (subject.restDays.includes(dow)) continue;
        const createdDate = getBusinessDate(new Date(subject.createdAt), 5);
        if (createdDate > checkDate) continue;

        const entry = dayRecord?.entries.find((e) => e.subjectId === subject.id);
        const passed = Boolean(entry && (entry.isCompleted || entry.isShielded || entry.isDeferred));
        if (!passed) {
          subject.currentStreak = 0;
          subject.loadLevel = decayLoadLevel(subject.loadLevel, 1);
          subjectsMutated = true;
          totalMissedActive += 1;
        }
      }
    }

    if (subjectsMutated) {
      subjects = nextSubjects;
    }
    if (totalMissedActive > 0) {
      rpg = applyRolloverCounterAttack(rpg, totalMissedActive);
    }
    changed = true;
  }

  // 2) 오늘 DailyRecord 생성
  if (!records[businessDate]) {
    const dow = getDayOfWeek(businessDate);
    const doubleBoosterActive = pendingDoubleBooster;
    if (pendingDoubleBooster) pendingDoubleBooster = false;

    const todayPlan = prev.redistributionPlan?.[businessDate] ?? {};
    const consumedDeferredIds = new Set<string>();
    const entries: DailyTaskEntry[] = [];

    for (const subject of subjects) {
      if (subject.restDays.includes(dow)) continue;
      const overload = calculateDailyTarget(subject, records, businessDate);
      let target = overload.amount + (subject.deferredAmount || 0) + (todayPlan[subject.id] || 0);
      if (subject.deferredAmount > 0) consumedDeferredIds.add(subject.id);

      if (doubleBoosterActive) {
        const boosted = Math.round(target * 1.1);
        target = Math.max(target + (target >= 5 ? 1 : 0), boosted);
      }

      entries.push({
        subjectId: subject.id,
        targetAmount: Math.max(1, target),
        completedAmount: 0,
        isCompleted: false,
      });
    }

    if (consumedDeferredIds.size > 0) {
      subjects = subjects.map((s) =>
        consumedDeferredIds.has(s.id) ? { ...s, deferredAmount: 0 } : s,
      );
    }

    records[businessDate] = {
      businessDate,
      entries,
      allCleared: false,
      chestClaimCount: 0,
      doubleBoosterActive,
    };
    changed = true;
  }

  if (!changed && prev.lastProcessedDate === businessDate) {
    return prev;
  }

  return {
    ...prev,
    subjects,
    records,
    pendingDoubleBooster,
    lastProcessedDate: businessDate,
    rpg,
  };
}

function appendHistory(
  history: RewardHistory[],
  businessDate: string,
  itemType: ItemType,
  action: RewardHistory['action'],
  note?: string,
): RewardHistory[] {
  const entry: RewardHistory = {
    id: makeId('hist'),
    businessDate,
    itemType,
    action,
    ...(note ? { note } : {}),
    timestamp: new Date().toISOString(),
  };
  return [entry, ...history].slice(0, 200);
}

export function usePlsSturdyStore() {
  const [businessDate, setBusinessDate] = useState<string>(() => getBusinessDate(new Date(), 5));
  const [state, setState] = useState<PlsSturdyState>(() => loadStateFromStorage(getBusinessDate(new Date(), 5)));
  const [devSpeedEnabled, setDevSpeedEnabled] = useState<boolean>(
    () => (state.activeTimer?.speedMultiplier ?? 1) > 1,
  );
  const [lastHitFeedback, setLastHitFeedback] = useState<BattleHitFeedback | null>(null);
  const devSpeedRef = useRef<boolean>(devSpeedEnabled);
  const stateRef = useRef<PlsSturdyState>(state);
  const lastSavedRef = useRef<string>('');

  const clearHitFeedback = useCallback(() => setLastHitFeedback(null), []);

  const commitState = useCallback((next: PlsSturdyState) => {
    stateRef.current = next;
    setState(next);
  }, []);

  // 타이머/시간표 등 손실되면 안 되는 변경은 디바운스 없이 즉시 localStorage에 저장
  const commitStateImmediate = useCallback((next: PlsSturdyState) => {
    stateRef.current = next;
    try {
      const serialized = JSON.stringify(next);
      if (serialized !== lastSavedRef.current) {
        window.localStorage.setItem(STORAGE_KEY, serialized);
        lastSavedRef.current = serialized;
      }
    } catch {
      // 저장 공간 한도 초과 등 예외 무시
    }
    setState(next);
  }, []);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    devSpeedRef.current = devSpeedEnabled;
  }, [devSpeedEnabled]);

  // Android 상단 알림바 실시간 스톱워치 동기화 (웹에서는 자동 no-op)
  const timerSubjectName = useMemo(() => {
    const active = state.activeTimer;
    if (!active) return '';
    return findTimerSubjectName(state, active.subjectId);
  }, [state.activeTimer?.subjectId, state.timerSubjects, state.subjects]);

  useEffect(() => {
    const active = state.activeTimer;
    if (!active || active.startedAt === null) {
      void hideTimerNotification();
      return;
    }
    const elapsedSeconds = getActiveTimerElapsedSeconds(active, Date.now());
    void showTimerNotification({
      subjectName: timerSubjectName || '공부',
      elapsedSeconds,
      isFast: (active.speedMultiplier ?? 1) > 1,
    });
  }, [
    state.activeTimer?.subjectId,
    state.activeTimer?.startedAt,
    state.activeTimer?.accumulatedSeconds,
    state.activeTimer?.speedMultiplier,
    timerSubjectName,
  ]);

  // localStorage 자동 동기화 (연속 탭 시 메인 스레드 블로킹 방지를 위해 250ms 디바운스)
  useEffect(() => {
    const flush = () => {
      try {
        const serialized = JSON.stringify(stateRef.current);
        if (serialized !== lastSavedRef.current) {
          window.localStorage.setItem(STORAGE_KEY, serialized);
          lastSavedRef.current = serialized;
        }
      } catch {
        // 저장 공간 한도 초과 등 예외 무시
      }
    };

    const timer = window.setTimeout(flush, 250);
    const onHide = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    window.addEventListener('pagehide', flush);
    window.addEventListener('beforeunload', flush);
    document.addEventListener('visibilitychange', onHide);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('pagehide', flush);
      window.removeEventListener('beforeunload', flush);
      document.removeEventListener('visibilitychange', onHide);
    };
  }, [state]);

  // 15초마다 새벽 5시 날짜 전환 감지
  useEffect(() => {
    const checkRollover = () => {
      const nextBiz = getBusinessDate(new Date(), 5);
      if (nextBiz !== businessDate) {
        setBusinessDate(nextBiz);
        setState((prev) => ensureDayRolledOver(prev, nextBiz));
      }
    };
    const timer = window.setInterval(checkRollover, 15000);
    window.addEventListener('focus', checkRollover);
    document.addEventListener('visibilitychange', checkRollover);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', checkRollover);
      document.removeEventListener('visibilitychange', checkRollover);
    };
  }, [businessDate]);

  const todayRecord: DailyRecord = useMemo(() => {
    return (
      state.records[businessDate] ?? {
        businessDate,
        entries: [],
        allCleared: false,
        chestClaimCount: 0,
        doubleBoosterActive: false,
      }
    );
  }, [state.records, businessDate]);

  const maxChestsToday = todayRecord.doubleBoosterActive ? 2 : 1;

  // 파밍 방지: lastChestClaimedDate 체크 + 더블 부스터 활성 시에만 2회 허용
  const canClaimChest = useMemo(() => {
    if (!todayRecord.allCleared) return false;
    if (todayRecord.chestClaimCount >= maxChestsToday) return false;
    if (todayRecord.chestClaimCount === 0 && state.lastChestClaimedDate === businessDate) {
      return false;
    }
    return true;
  }, [todayRecord, maxChestsToday, state.lastChestClaimedDate, businessDate]);

  const toggleTaskComplete = useCallback(
    (subjectId: string) => {
      setState((prev) => {
        const rec = prev.records[businessDate];
        if (!rec) return prev;
        const idx = rec.entries.findIndex((e) => e.subjectId === subjectId);
        if (idx === -1) return prev;

        const targetEntry = rec.entries[idx];
        // 쉴드/이월로 보호된 항목은 체크 토글 대신 별도 표시만 유지
        if (targetEntry.isShielded || targetEntry.isDeferred) return prev;

        const nextCompleted = !targetEntry.isCompleted;
        const nextAmount = nextCompleted ? targetEntry.targetAmount : 0;
        const prevAwarded = targetEntry.maxAwardedAmount ?? targetEntry.completedAmount;
        const nextAwarded = Math.max(prevAwarded, nextAmount);
        const newlyEarned = nextAwarded - prevAwarded;
        const targetSub = prev.subjects.find((s) => s.id === subjectId);
        const coinPerUnit = targetSub?.type === 'lecture' ? COIN_PER_LECTURE_UNIT : COIN_PER_WORKBOOK_UNIT;
        const nextCoins = (prev.coins ?? 0) + newlyEarned * coinPerUnit;

        const nextEntries = rec.entries.map((entry, i) =>
          i === idx
            ? {
                ...entry,
                isCompleted: nextCompleted,
                completedAmount: nextAmount,
                maxAwardedAmount: nextAwarded,
              }
            : entry,
        );

        const nextSubjects = prev.subjects.map((sub) => {
          if (sub.id !== subjectId) return sub;
          return {
            ...sub,
            currentStreak: nextCompleted ? sub.currentStreak + 1 : Math.max(0, sub.currentStreak - 1),
            loadLevel: nextCompleted ? sub.loadLevel + 1 : Math.max(0, sub.loadLevel - 1),
          };
        });

        const nextRecord: DailyRecord = {
          ...rec,
          entries: nextEntries,
          allCleared: isAllCleared(nextEntries),
        };
        const nextRecords = { ...prev.records, [businessDate]: nextRecord };

        let nextRpg = prev.rpg ?? createInitialRpgState();
        let finalCoins = nextCoins;
        if (newlyEarned > 0) {
          const isLecture = targetSub?.type === 'lecture';
          const basePower = isLecture
            ? newlyEarned * 22 + (nextCompleted ? 15 : 0)
            : newlyEarned * 3 + (nextCompleted ? 12 : 0);
          const baseXp = isLecture
            ? newlyEarned * 14 + (nextCompleted ? 12 : 0)
            : newlyEarned * 2 + (nextCompleted ? 10 : 0);
          const acwr = calculateOverallAcwr(nextSubjects, nextRecords, businessDate);
          const attackRes = applyRpgAttack(nextRpg, {
            basePower,
            baseXp,
            sourceLabel: targetSub?.name ?? '학습 완료',
            isTaskComplete: nextCompleted,
            streak: targetSub?.currentStreak ?? 0,
            acwrOptimal: acwr.status === 'optimal',
            doubleBoosterActive: Boolean(rec.doubleBoosterActive),
          });
          nextRpg = attackRes.nextRpg;
          finalCoins += attackRes.bonusCoins;
          // 올클리어 달성 시 일일 보너스 HP +15
          if (!rec.allCleared && nextRecord.allCleared) {
            nextRpg = {
              ...nextRpg,
              hp: Math.min(nextRpg.maxHp, nextRpg.hp + 15),
            };
          }
          setLastHitFeedback(attackRes.feedback);
        }

        return {
          ...prev,
          subjects: nextSubjects,
          coins: finalCoins,
          records: nextRecords,
          rpg: nextRpg,
        };
      });
    },
    [businessDate],
  );

  const adjustTaskProgress = useCallback(
    (subjectId: string, delta: number) => {
      setState((prev) => {
        const rec = prev.records[businessDate];
        if (!rec) return prev;
        const idx = rec.entries.findIndex((e) => e.subjectId === subjectId);
        if (idx === -1) return prev;

        const current = rec.entries[idx];
        if (current.isShielded || current.isDeferred) return prev;

        const nextAmount = Math.max(0, Math.min(current.targetAmount, current.completedAmount + delta));
        const prevAwarded = current.maxAwardedAmount ?? current.completedAmount;
        const nextAwarded = Math.max(prevAwarded, nextAmount);
        const newlyEarned = nextAwarded - prevAwarded;
        const targetSub = prev.subjects.find((s) => s.id === subjectId);
        const coinPerUnit = targetSub?.type === 'lecture' ? COIN_PER_LECTURE_UNIT : COIN_PER_WORKBOOK_UNIT;
        const nextCoins = (prev.coins ?? 0) + newlyEarned * coinPerUnit;

        const wasCompleted = current.isCompleted;
        const nextCompleted = nextAmount >= current.targetAmount;

        const nextEntries = rec.entries.map((entry, i) =>
          i === idx
            ? { ...entry, completedAmount: nextAmount, maxAwardedAmount: nextAwarded, isCompleted: nextCompleted }
            : entry,
        );

        let nextSubjects = prev.subjects;
        if (wasCompleted !== nextCompleted) {
          nextSubjects = prev.subjects.map((sub) => {
            if (sub.id !== subjectId) return sub;
            return {
              ...sub,
              currentStreak: nextCompleted ? sub.currentStreak + 1 : Math.max(0, sub.currentStreak - 1),
              loadLevel: nextCompleted ? sub.loadLevel + 1 : Math.max(0, sub.loadLevel - 1),
            };
          });
        }

        const nextRecord: DailyRecord = {
          ...rec,
          entries: nextEntries,
          allCleared: isAllCleared(nextEntries),
        };
        const nextRecords = { ...prev.records, [businessDate]: nextRecord };

        let nextRpg = prev.rpg ?? createInitialRpgState();
        let finalCoins = nextCoins;
        if (newlyEarned > 0) {
          const isLecture = targetSub?.type === 'lecture';
          const basePower = isLecture
            ? newlyEarned * 22 + (!wasCompleted && nextCompleted ? 15 : 0)
            : newlyEarned * 3 + (!wasCompleted && nextCompleted ? 12 : 0);
          const baseXp = isLecture
            ? newlyEarned * 14 + (!wasCompleted && nextCompleted ? 12 : 0)
            : newlyEarned * 2 + (!wasCompleted && nextCompleted ? 10 : 0);
          const acwr = calculateOverallAcwr(nextSubjects, nextRecords, businessDate);
          const attackRes = applyRpgAttack(nextRpg, {
            basePower,
            baseXp,
            sourceLabel: targetSub?.name ?? '학습 진척',
            isTaskComplete: !wasCompleted && nextCompleted,
            streak: targetSub?.currentStreak ?? 0,
            acwrOptimal: acwr.status === 'optimal',
            doubleBoosterActive: Boolean(rec.doubleBoosterActive),
          });
          nextRpg = attackRes.nextRpg;
          finalCoins += attackRes.bonusCoins;
          if (!rec.allCleared && nextRecord.allCleared) {
            nextRpg = {
              ...nextRpg,
              hp: Math.min(nextRpg.maxHp, nextRpg.hp + 15),
            };
          }
          setLastHitFeedback(attackRes.feedback);
        }

        return {
          ...prev,
          subjects: nextSubjects,
          coins: finalCoins,
          records: nextRecords,
          rpg: nextRpg,
        };
      });
    },
    [businessDate],
  );

  const openAllClearChest = useCallback((): ChestOpenResult | null => {
    const prev = stateRef.current;
    const rec = prev.records[businessDate];
    if (!rec || !rec.allCleared) return null;
    const maxClaims = rec.doubleBoosterActive ? 2 : 1;
    if (rec.chestClaimCount >= maxClaims) return null;
    if (rec.chestClaimCount === 0 && prev.lastChestClaimedDate === businessDate) return null;

    const itemType = rollChestReward();
    const claimNumber = rec.chestClaimCount + 1;
    const result: ChestOpenResult = { itemType, claimNumber, maxClaims };

    commitState({
      ...prev,
      inventory: {
        ...prev.inventory,
        [itemType]: (prev.inventory[itemType] || 0) + 1,
      },
      history: appendHistory(
        prev.history,
        businessDate,
        itemType,
        'earned',
        `올클리어 상자 (${claimNumber}/${maxClaims})`,
      ),
      records: {
        ...prev.records,
        [businessDate]: {
          ...rec,
          chestClaimCount: claimNumber,
        },
      },
      lastChestClaimedDate: businessDate,
    });
    return result;
  }, [businessDate, commitState]);

  const claimQuestReward = useCallback(
    (quest: QuestStatus): ChestOpenResult | null => {
      const prev = stateRef.current;
      const claimed = prev.claimedQuestIds ?? [];
      if (!quest.completed || claimed.includes(quest.key)) return null;

      const itemType = rollChestReward();
      const label = `${quest.category === 'daily' ? '일일 퀘스트' : '마일스톤'} · ${quest.title}`;
      const result: ChestOpenResult = { itemType, claimNumber: 1, maxClaims: 1, label };

      commitState({
        ...prev,
        inventory: {
          ...prev.inventory,
          [itemType]: (prev.inventory[itemType] || 0) + 1,
        },
        history: appendHistory(prev.history, businessDate, itemType, 'earned', label),
        claimedQuestIds: [...claimed, quest.key],
      });

      return result;
    },
    [businessDate, commitState],
  );

  const addSubject = useCallback(
    (input: SubjectInput) => {
      setState((prev) => {
        const newSubject: SubjectTask = {
          id: makeId('sub'),
          name: input.name.trim(),
          type: input.type,
          baseDailyAmount: Math.max(1, Math.floor(input.baseDailyAmount)),
          weeklyCap: Math.max(1, Math.floor(input.weeklyCap)),
          restDays: Array.from(new Set(input.restDays)).sort((a, b) => a - b),
          growthRate: input.growthRate,
          currentStreak: 0,
          loadLevel: 0,
          deferredAmount: 0,
          createdAt: new Date().toISOString(),
        };

        const subjects = [...prev.subjects, newSubject];
        const records = { ...prev.records };
        const rec = records[businessDate];
        const dow = getDayOfWeek(businessDate);

        if (rec && !newSubject.restDays.includes(dow)) {
          const baseTarget = calculateDailyTarget(newSubject, records, businessDate).amount;
          const target = rec.doubleBoosterActive
            ? Math.max(baseTarget + (baseTarget >= 5 ? 1 : 0), Math.round(baseTarget * 1.1))
            : baseTarget;
          const nextEntries = [
            ...rec.entries,
            {
              subjectId: newSubject.id,
              targetAmount: target,
              completedAmount: 0,
              isCompleted: false,
            },
          ];
          records[businessDate] = {
            ...rec,
            entries: nextEntries,
            allCleared: isAllCleared(nextEntries),
          };
        }

        return { ...prev, subjects, records };
      });
    },
    [businessDate],
  );

  const updateSubject = useCallback(
    (subjectId: string, input: SubjectInput) => {
      setState((prev) => {
        const subjects = prev.subjects.map((s) =>
          s.id === subjectId
            ? {
                ...s,
                name: input.name.trim(),
                type: input.type,
                baseDailyAmount: Math.max(1, Math.floor(input.baseDailyAmount)),
                weeklyCap: Math.max(1, Math.floor(input.weeklyCap)),
                restDays: Array.from(new Set(input.restDays)).sort((a, b) => a - b),
                growthRate: input.growthRate,
              }
            : s,
        );
        const updatedSub = subjects.find((s) => s.id === subjectId);
        const records = { ...prev.records };
        const rec = records[businessDate];
        const dow = getDayOfWeek(businessDate);

        if (rec && updatedSub) {
          const isRestToday = updatedSub.restDays.includes(dow);
          const hasEntry = rec.entries.some((e) => e.subjectId === subjectId);
          let nextEntries = rec.entries;

          if (isRestToday && hasEntry) {
            nextEntries = rec.entries.filter((e) => e.subjectId !== subjectId || e.isCompleted);
          } else if (!isRestToday && !hasEntry) {
            const baseTarget = calculateDailyTarget(updatedSub, records, businessDate).amount;
            const target = rec.doubleBoosterActive
              ? Math.max(baseTarget + (baseTarget >= 5 ? 1 : 0), Math.round(baseTarget * 1.1))
              : baseTarget;
            nextEntries = [
              ...rec.entries,
              {
                subjectId: updatedSub.id,
                targetAmount: target,
                completedAmount: 0,
                isCompleted: false,
              },
            ];
          } else if (!isRestToday && hasEntry) {
            const baseTarget = calculateDailyTarget(updatedSub, records, businessDate).amount;
            const target = rec.doubleBoosterActive
              ? Math.max(baseTarget + (baseTarget >= 5 ? 1 : 0), Math.round(baseTarget * 1.1))
              : baseTarget;
            nextEntries = rec.entries.map((e) => {
              if (e.subjectId !== subjectId || e.isShielded || e.isDeferred) return e;
              const cappedDone = Math.min(e.completedAmount, target);
              const isCompleted = e.isCompleted && cappedDone >= target;
              return { ...e, targetAmount: target, completedAmount: isCompleted ? target : cappedDone, isCompleted };
            });
          }

          records[businessDate] = {
            ...rec,
            entries: nextEntries,
            allCleared: isAllCleared(nextEntries),
          };
        }

        return { ...prev, subjects, records };
      });
    },
    [businessDate],
  );

  const deleteSubject = useCallback(
    (subjectId: string) => {
      const prev = stateRef.current;
      const subjects = prev.subjects.filter((s) => s.id !== subjectId);
      const records = { ...prev.records };
      const rec = records[businessDate];
      if (rec) {
        const nextEntries = rec.entries.filter((e) => e.subjectId !== subjectId);
        records[businessDate] = {
          ...rec,
          entries: nextEntries,
          allCleared: isAllCleared(nextEntries),
        };
      }
      const nextPinned = (prev.timerPinnedSubjectIds ?? []).filter((id) => id !== subjectId);
      let nextActiveTimer = prev.activeTimer ?? null;
      let studyPatch: Pick<PlsSturdyState, 'studySecondsByDate' | 'studySessions'> = {
        studySecondsByDate: prev.studySecondsByDate ?? {},
        studySessions: prev.studySessions ?? [],
      };
      // 삭제되는 과목에 진행 중인 타이머가 있었다면 공부 시간 먼저 저장 후 해제
      if (nextActiveTimer?.subjectId === subjectId) {
        const elapsed = getActiveTimerElapsedSeconds(nextActiveTimer);
        if (elapsed > 0) {
          studyPatch = appendStudySeconds(prev, nextActiveTimer.businessDate, subjectId, elapsed);
        }
        nextActiveTimer = null;
      }
      commitStateImmediate({
        ...prev,
        subjects,
        records,
        timerPinnedSubjectIds: nextPinned,
        activeTimer: nextActiveTimer,
        ...studyPatch,
      });
    },
    [businessDate, commitStateImmediate],
  );

  const addScheduleBlock = useCallback(
    (input: ScheduleBlockInput) => {
      const prev = stateRef.current;
      const dayOfWeek =
        typeof input.dayOfWeek === 'number' && input.dayOfWeek >= 0 && input.dayOfWeek <= 6
          ? input.dayOfWeek
          : getDayOfWeek(businessDate);
      const nextBlock: ScheduleBlock = {
        id: makeId('sched'),
        title: input.title.trim(),
        ...(input.subjectId ? { subjectId: input.subjectId } : {}),
        startTime: input.startTime,
        endTime: input.endTime,
        dayOfWeek,
      };
      const scheduleBlocks = [...(prev.scheduleBlocks ?? []), nextBlock].sort((a, b) =>
        a.startTime.localeCompare(b.startTime),
      );
      commitStateImmediate({ ...prev, scheduleBlocks });
    },
    [businessDate, commitStateImmediate],
  );

  const updateScheduleBlock = useCallback(
    (blockId: string, input: ScheduleBlockInput) => {
      const prev = stateRef.current;
      const scheduleBlocks = (prev.scheduleBlocks ?? [])
        .map((b) => {
          if (b.id !== blockId) return b;
          const dayOfWeek =
            typeof input.dayOfWeek === 'number' && input.dayOfWeek >= 0 && input.dayOfWeek <= 6
              ? input.dayOfWeek
              : b.dayOfWeek;
          return {
            id: b.id,
            title: input.title.trim(),
            ...(input.subjectId ? { subjectId: input.subjectId } : {}),
            startTime: input.startTime,
            endTime: input.endTime,
            ...(typeof dayOfWeek === 'number' ? { dayOfWeek } : {}),
          };
        })
        .sort((a, b) => a.startTime.localeCompare(b.startTime));
      commitStateImmediate({ ...prev, scheduleBlocks });
    },
    [commitStateImmediate],
  );

  const deleteScheduleBlock = useCallback(
    (blockId: string) => {
      const prev = stateRef.current;
      const scheduleBlocks = (prev.scheduleBlocks ?? []).filter((b) => b.id !== blockId);
      commitStateImmediate({ ...prev, scheduleBlocks });
    },
    [commitStateImmediate],
  );

  const toggleTimerPinnedSubject = useCallback(
    (subjectId: string) => {
      const prev = stateRef.current;
      const current = prev.timerPinnedSubjectIds ?? [];
      const exists = current.includes(subjectId);
      const nextPinned = exists
        ? current.filter((id) => id !== subjectId)
        : [...current, subjectId];

      let nextActiveTimer = prev.activeTimer ?? null;
      let studyPatch: Pick<PlsSturdyState, 'studySecondsByDate' | 'studySessions'> = {
        studySecondsByDate: prev.studySecondsByDate ?? {},
        studySessions: prev.studySessions ?? [],
      };
      if (exists && nextActiveTimer?.subjectId === subjectId) {
        const elapsed = getActiveTimerElapsedSeconds(nextActiveTimer);
        if (elapsed > 0) {
          studyPatch = appendStudySeconds(prev, nextActiveTimer.businessDate, subjectId, elapsed);
        }
        nextActiveTimer = null;
      }

      commitStateImmediate({
        ...prev,
        timerPinnedSubjectIds: nextPinned,
        activeTimer: nextActiveTimer,
        ...studyPatch,
      });
    },
    [commitStateImmediate],
  );

  const ensureTimerSubjectPinned = useCallback(
    (subjectId: string) => {
      const prev = stateRef.current;
      const current = prev.timerPinnedSubjectIds ?? [];
      if (current.includes(subjectId)) return;
      commitStateImmediate({
        ...prev,
        timerPinnedSubjectIds: [...current, subjectId],
      });
    },
    [commitStateImmediate],
  );

  const addTimerSubject = useCallback(
    (rawName: string, color?: string): { ok: boolean; message: string; subject?: TimerSubject } => {
      const name = rawName.trim();
      if (!name) return { ok: false, message: '과목 이름을 입력해주세요.' };
      const prev = stateRef.current;
      const current = prev.timerSubjects ?? [];
      if (current.length >= MAX_TIMER_SUBJECTS) {
        return { ok: false, message: `과목은 최대 ${MAX_TIMER_SUBJECTS}개까지 추가할 수 있습니다.` };
      }
      if (current.some((s) => s.name === name)) {
        return { ok: false, message: '이미 추가된 과목 이름입니다.' };
      }
      const usedColors = current.map((s) => s.color).filter((c): c is string => Boolean(c));
      const resolvedColor = isValidHexColor(color) ? color : getNextTimerColor(usedColors);
      const nextSubject: TimerSubject = { id: makeId('tsub'), name, color: resolvedColor };
      commitStateImmediate({
        ...prev,
        timerSubjects: [...current, nextSubject],
      });
      return { ok: true, message: `[${name}] 과목이 토글 바에 추가되었습니다.`, subject: nextSubject };
    },
    [commitStateImmediate],
  );

  const updateTimerSubjectColor = useCallback(
    (subjectId: string, color: string) => {
      if (!isValidHexColor(color)) return;
      const prev = stateRef.current;
      const current = prev.timerSubjects ?? [];
      const nextList = current.map((s) => (s.id === subjectId ? { ...s, color } : s));
      commitStateImmediate({
        ...prev,
        timerSubjects: nextList,
      });
    },
    [commitStateImmediate],
  );

  const removeTimerSubject = useCallback(
    (subjectId: string): { savedSeconds: number; savedSubjectName?: string } => {
      const prev = stateRef.current;
      const targetName = findTimerSubjectName(prev, subjectId);
      const nextList = (prev.timerSubjects ?? []).filter((s) => s.id !== subjectId);

      let savedSeconds = 0;
      let savedSubjectName: string | undefined;
      let nextActiveTimer = prev.activeTimer ?? null;
      let studyPatch: Pick<PlsSturdyState, 'studySecondsByDate' | 'studySessions'> = {
        studySecondsByDate: prev.studySecondsByDate ?? {},
        studySessions: prev.studySessions ?? [],
      };

      if (nextActiveTimer?.subjectId === subjectId) {
        const elapsed = getActiveTimerElapsedSeconds(nextActiveTimer);
        if (elapsed > 0) {
          savedSeconds = elapsed;
          savedSubjectName = targetName;
          studyPatch = appendStudySeconds(
            prev,
            nextActiveTimer.businessDate,
            subjectId,
            elapsed,
            targetName,
          );
        }
        nextActiveTimer = null;
      }

      commitStateImmediate({
        ...prev,
        timerSubjects: nextList,
        activeTimer: nextActiveTimer,
        ...studyPatch,
      });

      return { savedSeconds, savedSubjectName };
    },
    [commitStateImmediate],
  );

  const selectTimerSubject = useCallback(
    (subjectId: string): { savedSeconds: number; savedSubjectName?: string } => {
      const prev = stateRef.current;
      const active = prev.activeTimer ?? null;
      if (active?.subjectId === subjectId) return { savedSeconds: 0 };

      let savedSeconds = 0;
      let savedSubjectName: string | undefined;
      let studyPatch: Pick<PlsSturdyState, 'studySecondsByDate' | 'studySessions'> = {
        studySecondsByDate: prev.studySecondsByDate ?? {},
        studySessions: prev.studySessions ?? [],
      };

      if (active) {
        const elapsed = getActiveTimerElapsedSeconds(active);
        if (elapsed > 0) {
          savedSeconds = elapsed;
          savedSubjectName = findTimerSubjectName(prev, active.subjectId);
          studyPatch = appendStudySeconds(
            prev,
            active.businessDate,
            active.subjectId,
            elapsed,
            savedSubjectName,
          );
        }
      }

      commitStateImmediate({
        ...prev,
        activeTimer: {
          subjectId,
          startedAt: null,
          accumulatedSeconds: 0,
          businessDate,
        },
        ...studyPatch,
      });

      return { savedSeconds, savedSubjectName };
    },
    [businessDate, commitStateImmediate],
  );

  const startTimer = useCallback(
    (subjectId: string): { savedSeconds: number; savedSubjectName?: string } => {
      const prev = stateRef.current;
      const active = prev.activeTimer ?? null;
      const now = Date.now();

      // 이미 같은 과목이 실행 중이면 무시
      if (active && active.subjectId === subjectId && active.startedAt !== null) {
        return { savedSeconds: 0 };
      }

      // 같은 과목 일시정지 상태면 재개
      if (active && active.subjectId === subjectId && active.startedAt === null) {
        const mult = devSpeedRef.current ? 100 : 1;
        commitStateImmediate({
          ...prev,
          activeTimer: {
            ...active,
            startedAt: now,
            ...(mult > 1 ? { speedMultiplier: mult } : { speedMultiplier: undefined }),
          },
        });
        return { savedSeconds: 0 };
      }

      // 다른 과목에 쌓인 시간이 있으면 먼저 자동 저장
      let savedSeconds = 0;
      let savedSubjectName: string | undefined;
      let studyPatch: Pick<PlsSturdyState, 'studySecondsByDate' | 'studySessions'> = {
        studySecondsByDate: prev.studySecondsByDate ?? {},
        studySessions: prev.studySessions ?? [],
      };
      if (active) {
        const elapsed = getActiveTimerElapsedSeconds(active, now);
        if (elapsed > 0) {
          savedSeconds = elapsed;
          savedSubjectName = findTimerSubjectName(prev, active.subjectId);
          studyPatch = appendStudySeconds(
            prev,
            active.businessDate,
            active.subjectId,
            elapsed,
            savedSubjectName,
          );
        }
      }

      const mult = devSpeedRef.current ? 100 : 1;
      commitStateImmediate({
        ...prev,
        activeTimer: {
          subjectId,
          startedAt: now,
          accumulatedSeconds: 0,
          businessDate,
          ...(mult > 1 ? { speedMultiplier: mult } : {}),
        },
        ...studyPatch,
      });

      return { savedSeconds, savedSubjectName };
    },
    [businessDate, commitStateImmediate],
  );

  const pauseTimer = useCallback(() => {
    const prev = stateRef.current;
    const active = prev.activeTimer ?? null;
    if (!active || active.startedAt === null) return;
    const elapsed = getActiveTimerElapsedSeconds(active);
    commitStateImmediate({
      ...prev,
      activeTimer: {
        ...active,
        startedAt: null,
        accumulatedSeconds: elapsed,
      },
    });
  }, [commitStateImmediate]);

  const stopAndSaveTimer = useCallback((): {
    savedSeconds: number;
    savedSubjectName?: string;
    rpgHit?: BattleHitFeedback;
  } => {
    const prev = stateRef.current;
    const active = prev.activeTimer ?? null;
    if (!active) return { savedSeconds: 0 };
    const elapsed = getActiveTimerElapsedSeconds(active);
    const savedSubjectName = findTimerSubjectName(prev, active.subjectId);
    const studyPatch = appendStudySeconds(
      prev,
      active.businessDate,
      active.subjectId,
      elapsed,
      savedSubjectName,
    );

    const isFast = (active.speedMultiplier ?? 1) > 1;
    let nextRpg = prev.rpg ?? createInitialRpgState();
    let nextCoins = prev.coins ?? 0;
    let rpgHit: BattleHitFeedback | undefined;

    if (elapsed > 0 && !isFast) {
      const totalSec = nextRpg.timerAttackRemainderSec + elapsed;
      const ticks = Math.floor(totalSec / TIMER_TICK_SECONDS);
      const remainder = totalSec % TIMER_TICK_SECONDS;
      const isOverdrive = elapsed >= TIMER_OVERDRIVE_SECONDS;

      if (ticks > 0 || isOverdrive) {
        const bestStreak = prev.subjects.length > 0 ? Math.max(...prev.subjects.map((s) => s.currentStreak)) : 0;
        const acwr = calculateOverallAcwr(prev.subjects, prev.records, businessDate);
        const rec = prev.records[businessDate];
        const basePower = ticks * 26 + (isOverdrive ? 45 : 0);
        const baseXp = ticks * 18 + (isOverdrive ? 30 : 0);
        const res = applyRpgAttack(
          { ...nextRpg, timerAttackRemainderSec: remainder },
          {
            basePower,
            baseXp,
            sourceLabel: isOverdrive
              ? `${savedSubjectName} 25분 필살기!`
              : `${savedSubjectName} 순공 집중`,
            isTimer: true,
            isOverdrive,
            streak: bestStreak,
            acwrOptimal: acwr.status === 'optimal',
            doubleBoosterActive: Boolean(rec?.doubleBoosterActive),
          },
        );
        nextRpg = res.nextRpg;
        nextCoins += ticks * 8 + (isOverdrive ? 15 : 0) + res.bonusCoins;
        rpgHit = res.feedback;
        setLastHitFeedback(res.feedback);
      } else {
        nextRpg = { ...nextRpg, timerAttackRemainderSec: remainder };
      }
    }

    commitStateImmediate({
      ...prev,
      coins: nextCoins,
      rpg: nextRpg,
      activeTimer: {
        subjectId: active.subjectId,
        startedAt: null,
        accumulatedSeconds: 0,
        businessDate,
      },
      ...studyPatch,
    });

    return { savedSeconds: elapsed, savedSubjectName, rpgHit };
  }, [businessDate, commitStateImmediate]);

  const discardActiveTimer = useCallback(() => {
    const prev = stateRef.current;
    const active = prev.activeTimer ?? null;
    if (!active) return;
    commitStateImmediate({
      ...prev,
      activeTimer: {
        subjectId: active.subjectId,
        startedAt: null,
        accumulatedSeconds: 0,
        businessDate,
      },
    });
  }, [businessDate, commitStateImmediate]);

  const toggleDevSpeed = useCallback((): boolean => {
    const nextEnabled = !devSpeedRef.current;
    devSpeedRef.current = nextEnabled;
    setDevSpeedEnabled(nextEnabled);

    const prev = stateRef.current;
    const active = prev.activeTimer ?? null;
    if (active) {
      const now = Date.now();
      const elapsed = getActiveTimerElapsedSeconds(active, now);
      const nextTimer: ActiveStudyTimer = {
        ...active,
        accumulatedSeconds: elapsed,
        startedAt: active.startedAt !== null ? now : null,
      };
      if (nextEnabled) {
        nextTimer.speedMultiplier = 100;
      } else {
        delete nextTimer.speedMultiplier;
      }
      commitStateImmediate({
        ...prev,
        activeTimer: nextTimer,
      });
    }
    return nextEnabled;
  }, [commitStateImmediate]);

  const craftShield = useCallback((): { ok: boolean; message: string } => {
    const prev = stateRef.current;
    if ((prev.inventory.shield_shard || 0) < 3) {
      return { ok: false, message: '쉴드 파편이 3개 필요합니다.' };
    }
    commitState({
      ...prev,
      inventory: {
        ...prev.inventory,
        shield_shard: prev.inventory.shield_shard - 3,
        shield_full: prev.inventory.shield_full + 1,
      },
      history: appendHistory(prev.history, businessDate, 'shield_full', 'crafted', '파편 3개 합체'),
    });
    return { ok: true, message: '1과목 스트릭 쉴드 완제품 1개로 합체했습니다!' };
  }, [businessDate, commitState]);

  const useShieldFull = useCallback(
    (subjectId: string): { ok: boolean; message: string } => {
      const prev = stateRef.current;
      if ((prev.inventory.shield_full || 0) < 1) {
        return { ok: false, message: '보유 중인 스트릭 쉴드가 없습니다.' };
      }
      const rec = prev.records[businessDate];
      if (!rec) return { ok: false, message: '오늘 기록을 찾을 수 없습니다.' };
      const entry = rec.entries.find((e) => e.subjectId === subjectId);
      if (!entry || entry.isCompleted) {
        return { ok: false, message: '미완료 상태인 오늘의 과목만 방어할 수 있습니다.' };
      }
      const subName = prev.subjects.find((s) => s.id === subjectId)?.name ?? '과목';
      const nextEntries = rec.entries.map((e) =>
        e.subjectId === subjectId
          ? { ...e, isCompleted: true, isShielded: true, completedAmount: e.targetAmount }
          : e,
      );
      commitState({
        ...prev,
        inventory: {
          ...prev.inventory,
          shield_full: prev.inventory.shield_full - 1,
        },
        history: appendHistory(prev.history, businessDate, 'shield_full', 'used', subName),
        records: {
          ...prev.records,
          [businessDate]: {
            ...rec,
            entries: nextEntries,
            allCleared: isAllCleared(nextEntries),
          },
        },
      });
      return { ok: true, message: `[${subName}] 오늘 할당량을 스트릭 쉴드로 방어했습니다.` };
    },
    [businessDate, commitState],
  );

  const useDeferTicket = useCallback(
    (subjectId: string): { ok: boolean; message: string } => {
      const prev = stateRef.current;
      if ((prev.inventory.defer_ticket || 0) < 1) {
        return { ok: false, message: '보유 중인 할당량 이월권이 없습니다.' };
      }
      const rec = prev.records[businessDate];
      if (!rec) return { ok: false, message: '오늘 기록을 찾을 수 없습니다.' };
      const entry = rec.entries.find((e) => e.subjectId === subjectId);
      if (!entry || entry.isCompleted) {
        return { ok: false, message: '미완료 상태인 오늘의 과목만 이월할 수 있습니다.' };
      }
      const carry = Math.max(1, entry.targetAmount - entry.completedAmount);
      const subName = prev.subjects.find((s) => s.id === subjectId)?.name ?? '과목';
      const nextEntries = rec.entries.map((e) =>
        e.subjectId === subjectId ? { ...e, isCompleted: true, isDeferred: true } : e,
      );
      const nextSubjects = prev.subjects.map((s) =>
        s.id === subjectId ? { ...s, deferredAmount: s.deferredAmount + carry } : s,
      );
      commitState({
        ...prev,
        subjects: nextSubjects,
        inventory: {
          ...prev.inventory,
          defer_ticket: prev.inventory.defer_ticket - 1,
        },
        history: appendHistory(prev.history, businessDate, 'defer_ticket', 'used', `${subName} (+${carry} 내일 합산)`),
        records: {
          ...prev.records,
          [businessDate]: {
            ...rec,
            entries: nextEntries,
            allCleared: isAllCleared(nextEntries),
          },
        },
      });
      return { ok: true, message: `[${subName}] ${carry}단위를 내일로 이월했습니다.` };
    },
    [businessDate, commitState],
  );

  const activateDoubleBooster = useCallback((): { ok: boolean; message: string } => {
    const prev = stateRef.current;
    if ((prev.inventory.double_booster || 0) < 1) {
      return { ok: false, message: '보유 중인 더블 부스터가 없습니다.' };
    }
    if (prev.pendingDoubleBooster) {
      return { ok: false, message: '이미 내일 더블 챌린지가 예약되어 있습니다.' };
    }
    commitState({
      ...prev,
      pendingDoubleBooster: true,
      inventory: {
        ...prev.inventory,
        double_booster: prev.inventory.double_booster - 1,
      },
      history: appendHistory(
        prev.history,
        businessDate,
        'double_booster',
        'used',
        '다음 날 챌린지 예약',
      ),
    });
    return { ok: true, message: '내일 할당량 +10%, 올클리어 시 상자 2회 오픈 예약 완료!' };
  }, [businessDate, commitState]);

  const useRealReward = useCallback(
    (rewardName: string): { ok: boolean; message: string } => {
      const prev = stateRef.current;
      if ((prev.inventory.real_reward || 0) < 1) {
        return { ok: false, message: '보유 중인 현실 보상 티켓이 없습니다.' };
      }
      commitState({
        ...prev,
        inventory: {
          ...prev.inventory,
          real_reward: prev.inventory.real_reward - 1,
        },
        history: appendHistory(prev.history, businessDate, 'real_reward', 'used', rewardName),
      });
      return { ok: true, message: `현실 보상 사용: ${rewardName}` };
    },
    [businessDate, commitState],
  );

  /**
   * 이번 주 밀린 할당량을 남은 요일에 1/N 균등 재분배
   */
  const redistributeMissedQuota = useCallback((): { ok: boolean; message: string } => {
    const prev = stateRef.current;
    const weekDates = getWeekDates(businessDate);
    const pastWeekDates = weekDates.filter((d) => d < businessDate);
    const remainingWeekDates = weekDates.filter((d) => d >= businessDate);

    if (remainingWeekDates.length === 0) {
      return { ok: false, message: '이번 주에 남은 요일이 없습니다.' };
    }

    const nextPlan: Record<string, Record<string, number>> = { ...(prev.redistributionPlan ?? {}) };
    const doneKeys = new Set(prev.redistributedKeys ?? []);
    const newlyDoneKeys: string[] = [];
    const records = { ...prev.records };
    const todayRec = records[businessDate];
    let todayEntries = todayRec ? [...todayRec.entries] : [];

    let redistributedSubjects = 0;
    let totalUnitsAdded = 0;

    for (const subject of prev.subjects) {
      let missed = 0;
      const subjectMissedKeys: string[] = [];
      for (const pastDate of pastWeekDates) {
        const key = `${pastDate}:${subject.id}`;
        if (doneKeys.has(key)) continue;
        const pastRec = records[pastDate];
        const entry = pastRec?.entries.find((e) => e.subjectId === subject.id);
        if (entry && !entry.isCompleted && !entry.isShielded && !entry.isDeferred) {
          const shortfall = Math.max(0, entry.targetAmount - entry.completedAmount);
          if (shortfall > 0) {
            missed += shortfall;
            subjectMissedKeys.push(key);
          }
        }
      }
      if (missed <= 0) continue;

      const targetDays = remainingWeekDates.filter((d) => !subject.restDays.includes(getDayOfWeek(d)));
      if (targetDays.length === 0) continue;

      let completedThisWeek = 0;
      for (const d of weekDates) {
        const entry = records[d]?.entries.find((e) => e.subjectId === subject.id);
        if (entry) completedThisWeek += entry.completedAmount;
      }
      const allowedExtra = Math.max(0, subject.weeklyCap - completedThisWeek);
      const amountToSpread = Math.min(missed, allowedExtra > 0 ? allowedExtra : missed);

      const baseShare = Math.floor(amountToSpread / targetDays.length);
      const remainder = amountToSpread % targetDays.length;

      targetDays.forEach((date, idx) => {
        const share = baseShare + (idx < remainder ? 1 : 0);
        if (share <= 0) return;

        if (date === businessDate) {
          const entryIdx = todayEntries.findIndex((e) => e.subjectId === subject.id);
          if (entryIdx !== -1 && !todayEntries[entryIdx].isCompleted) {
            todayEntries = todayEntries.map((e, i) =>
              i === entryIdx ? { ...e, targetAmount: e.targetAmount + share } : e,
            );
            totalUnitsAdded += share;
          } else if (entryIdx === -1) {
            nextPlan[date] = {
              ...(nextPlan[date] ?? {}),
              [subject.id]: (nextPlan[date]?.[subject.id] ?? 0) + share,
            };
            totalUnitsAdded += share;
          }
        } else {
          nextPlan[date] = {
            ...(nextPlan[date] ?? {}),
            [subject.id]: (nextPlan[date]?.[subject.id] ?? 0) + share,
          };
          totalUnitsAdded += share;
        }
      });

      newlyDoneKeys.push(...subjectMissedKeys);
      redistributedSubjects += 1;
    }

    if (redistributedSubjects === 0 || totalUnitsAdded === 0) {
      return { ok: false, message: '이번 주 재분배할 밀린 할당량이 없습니다.' };
    }

    if (todayRec) {
      records[businessDate] = {
        ...todayRec,
        entries: todayEntries,
        allCleared: isAllCleared(todayEntries),
      };
    }

    commitState({
      ...prev,
      records,
      redistributionPlan: nextPlan,
      redistributedKeys: [...Array.from(doneKeys), ...newlyDoneKeys],
    });

    return {
      ok: true,
      message: `${redistributedSubjects}개 과목의 밀린 할당량 총 ${totalUnitsAdded}단위를 이번 주 남은 요일에 1/N 재분배했습니다.`,
    };
  }, [businessDate, commitState]);

  const claimRpgReward = useCallback(
    (choiceId: string, optionId: string): { ok: boolean; message: string } => {
      const prev = stateRef.current;
      const rpg = prev.rpg ?? createInitialRpgState();
      const choice = rpg.pendingRewards.find((c) => c.id === choiceId);
      if (!choice) return { ok: false, message: '보상 정보를 찾을 수 없습니다.' };
      const opt = choice.options.find((o) => o.id === optionId);
      if (!opt) return { ok: false, message: '선택지를 찾을 수 없습니다.' };

      const remaining = rpg.pendingRewards.filter((c) => c.id !== choiceId);
      let nextCoins = prev.coins ?? 0;
      const nextInventory = { ...prev.inventory };
      const nextMaterials = { ...rpg.materials };
      let nextHp = rpg.hp;
      let nextPotions = rpg.hpPotions;
      let nextBuffs = rpg.activeBuffs;

      const p = opt.payload;
      if (p.kind === 'material') {
        nextMaterials[p.material] = (nextMaterials[p.material] ?? 0) + p.amount;
      } else if (p.kind === 'heal') {
        nextHp = Math.min(rpg.maxHp, rpg.hp + p.amount);
      } else if (p.kind === 'buff') {
        if (!nextBuffs.includes(p.buffId)) {
          nextBuffs = [...nextBuffs, p.buffId];
        }
      } else if (p.kind === 'coins') {
        nextCoins += p.amount;
      } else if (p.kind === 'potion') {
        nextPotions += p.amount;
      } else if (p.kind === 'shield_shard') {
        nextInventory.shield_shard = (nextInventory.shield_shard ?? 0) + p.amount;
      }

      commitState({
        ...prev,
        coins: nextCoins,
        inventory: nextInventory,
        rpg: {
          ...rpg,
          hp: nextHp,
          hpPotions: nextPotions,
          materials: nextMaterials,
          activeBuffs: nextBuffs,
          pendingRewards: remaining,
        },
      });

      return { ok: true, message: `${opt.title} 획득!` };
    },
    [commitState],
  );

  const useHpPotion = useCallback((): { ok: boolean; message: string } => {
    const prev = stateRef.current;
    const rpg = prev.rpg ?? createInitialRpgState();
    if (rpg.hpPotions < 1) return { ok: false, message: '보유 중인 HP 포션이 없습니다.' };
    if (rpg.hp >= rpg.maxHp) return { ok: false, message: '이미 체력이 가득 찼습니다.' };

    const nextHp = Math.min(rpg.maxHp, rpg.hp + 35);
    const healed = nextHp - rpg.hp;
    commitState({
      ...prev,
      rpg: {
        ...rpg,
        hp: nextHp,
        hpPotions: rpg.hpPotions - 1,
      },
    });
    return { ok: true, message: `HP 포션 사용! 체력 +${healed} 회복` };
  }, [commitState]);

  const buyShopItem = useCallback(
    (kind: 'potion' | 'shield_shard' | 'defer_ticket'): { ok: boolean; message: string } => {
      const prev = stateRef.current;
      const rpg = prev.rpg ?? createInitialRpgState();
      const coins = prev.coins ?? 0;

      if (kind === 'potion') {
        if (coins < POTION_SHOP_COST) return { ok: false, message: `코인이 ${POTION_SHOP_COST}개 필요합니다.` };
        commitState({
          ...prev,
          coins: coins - POTION_SHOP_COST,
          rpg: { ...rpg, hpPotions: rpg.hpPotions + 1 },
        });
        return { ok: true, message: 'HP 회복 포션 1개를 구매했습니다!' };
      }

      if (kind === 'shield_shard') {
        if (coins < SHIELD_SHARD_SHOP_COST) return { ok: false, message: `코인이 ${SHIELD_SHARD_SHOP_COST}개 필요합니다.` };
        commitState({
          ...prev,
          coins: coins - SHIELD_SHARD_SHOP_COST,
          inventory: { ...prev.inventory, shield_shard: (prev.inventory.shield_shard ?? 0) + 1 },
          history: appendHistory(prev.history, businessDate, 'shield_shard', 'earned', '코인 상점 구매'),
        });
        return { ok: true, message: '스트릭 쉴드 파편 1개를 구매했습니다!' };
      }

      if (coins < DEFER_TICKET_SHOP_COST) return { ok: false, message: `코인이 ${DEFER_TICKET_SHOP_COST}개 필요합니다.` };
      commitState({
        ...prev,
        coins: coins - DEFER_TICKET_SHOP_COST,
        inventory: { ...prev.inventory, defer_ticket: (prev.inventory.defer_ticket ?? 0) + 1 },
        history: appendHistory(prev.history, businessDate, 'defer_ticket', 'earned', '코인 상점 구매'),
      });
      return { ok: true, message: '할당량 이월권 1개를 구매했습니다!' };
    },
    [businessDate, commitState],
  );

  const craftEquipment = useCallback(
    (eqId: string): { ok: boolean; message: string } => {
      const prev = stateRef.current;
      const rpg = prev.rpg ?? createInitialRpgState();
      const def = EQUIPMENT_MAP[eqId];
      if (!def) return { ok: false, message: '장비 정보를 찾을 수 없습니다.' };
      if (rpg.ownedEquipment[eqId]) return { ok: false, message: '이미 보유 중인 장비입니다.' };
      if (def.requiresBlueprint && !rpg.unlockedBlueprints.includes(eqId)) {
        return { ok: false, message: '제작 설계도가 필요합니다. (가챠 상자에서 해금)' };
      }

      const coins = prev.coins ?? 0;
      if (coins < def.craftCost.coins) {
        return { ok: false, message: `코인이 ${def.craftCost.coins}개 필요합니다.` };
      }
      for (const [mat, need] of Object.entries(def.craftCost.materials) as Array<[MaterialType, number]>) {
        if ((rpg.materials[mat] ?? 0) < need) {
          return { ok: false, message: '제작 재료가 부족합니다.' };
        }
      }

      const nextMaterials = { ...rpg.materials };
      for (const [mat, need] of Object.entries(def.craftCost.materials) as Array<[MaterialType, number]>) {
        nextMaterials[mat] = (nextMaterials[mat] ?? 0) - need;
      }

      const nextOwned = { ...rpg.ownedEquipment, [eqId]: { id: eqId, level: 0 } };
      const nextEquipped = {
        ...rpg.equipped,
        ...(rpg.equipped[def.slot] === null ? { [def.slot]: eqId } : {}),
      };
      const draftRpg: RpgState = {
        ...rpg,
        materials: nextMaterials,
        ownedEquipment: nextOwned,
        equipped: nextEquipped,
      };
      const nextMaxHp = computeMaxHp(draftRpg);

      commitState({
        ...prev,
        coins: coins - def.craftCost.coins,
        rpg: {
          ...draftRpg,
          maxHp: nextMaxHp,
          hp: Math.min(nextMaxHp, draftRpg.hp + Math.max(0, nextMaxHp - rpg.maxHp)),
        },
      });
      return { ok: true, message: `[${def.name}] 제작 완료!` };
    },
    [commitState],
  );

  const upgradeEquipment = useCallback(
    (eqId: string): { ok: boolean; message: string; nextLevel?: number } => {
      const prev = stateRef.current;
      const rpg = prev.rpg ?? createInitialRpgState();
      const def = EQUIPMENT_MAP[eqId];
      const owned = rpg.ownedEquipment[eqId];
      if (!def || !owned) return { ok: false, message: '보유 중인 장비가 아닙니다.' };
      if (owned.level >= MAX_EQUIPMENT_LEVEL) {
        return { ok: false, message: `이미 최대 강화(+${MAX_EQUIPMENT_LEVEL}) 상태입니다.` };
      }

      const cost = getUpgradeCost(def, owned.level);
      const coins = prev.coins ?? 0;
      if (coins < cost.coins) {
        return { ok: false, message: `코인이 ${cost.coins}개 필요합니다.` };
      }
      for (const [mat, need] of Object.entries(cost.materials) as Array<[MaterialType, number]>) {
        if ((rpg.materials[mat] ?? 0) < need) {
          return { ok: false, message: '강화 재료가 부족합니다.' };
        }
      }

      const nextMaterials = { ...rpg.materials };
      for (const [mat, need] of Object.entries(cost.materials) as Array<[MaterialType, number]>) {
        nextMaterials[mat] = (nextMaterials[mat] ?? 0) - need;
      }

      const nextLevel = owned.level + 1;
      const draftRpg: RpgState = {
        ...rpg,
        materials: nextMaterials,
        ownedEquipment: {
          ...rpg.ownedEquipment,
          [eqId]: { ...owned, id: eqId, level: nextLevel },
        },
      };
      const nextMaxHp = computeMaxHp(draftRpg);

      commitState({
        ...prev,
        coins: coins - cost.coins,
        rpg: {
          ...draftRpg,
          maxHp: nextMaxHp,
          hp: Math.min(nextMaxHp, draftRpg.hp + Math.max(0, nextMaxHp - rpg.maxHp)),
        },
      });
      return { ok: true, message: `[${def.name}] +${nextLevel} 강화 성공!`, nextLevel };
    },
    [commitState],
  );

  const enchantEquipment = useCallback(
    (eqId: string): { ok: boolean; message: string } => {
      const prev = stateRef.current;
      const rpg = prev.rpg ?? createInitialRpgState();
      const def = EQUIPMENT_MAP[eqId];
      const owned = rpg.ownedEquipment[eqId];
      if (!def || !owned) return { ok: false, message: '보유 중인 장비가 아닙니다.' };

      const coins = prev.coins ?? 0;
      const dust = rpg.materials.arcane_dust ?? 0;
      const cores = rpg.materials.ancient_core ?? 0;
      if (coins < ENCHANT_COIN_COST) {
        return { ok: false, message: `코인이 ${ENCHANT_COIN_COST}개 필요합니다.` };
      }
      if (dust < ENCHANT_DUST_COST) {
        return { ok: false, message: `아케인 가루가 ${ENCHANT_DUST_COST}개 필요합니다.` };
      }
      if (cores < ENCHANT_CORE_COST) {
        return { ok: false, message: `고대 보스 코어가 ${ENCHANT_CORE_COST}개 필요합니다.` };
      }

      const nextEnchant = rollRandomEnchant(owned.enchant);
      const enchantDef = ENCHANT_DEFS[nextEnchant.id];

      commitStateImmediate({
        ...prev,
        coins: coins - ENCHANT_COIN_COST,
        rpg: {
          ...rpg,
          materials: {
            ...rpg.materials,
            arcane_dust: dust - ENCHANT_DUST_COST,
            ancient_core: cores - ENCHANT_CORE_COST,
          },
          ownedEquipment: {
            ...rpg.ownedEquipment,
            [eqId]: { ...owned, enchant: nextEnchant },
          },
        },
      });

      return {
        ok: true,
        message: `[${def.name}] ✦ ${enchantDef.name} ${formatRomanNumeral(nextEnchant.level)} (${enchantDef.effectPerLevel})`,
      };
    },
    [commitStateImmediate],
  );

  const equipItem = useCallback(
    (eqId: string): { ok: boolean; message: string } => {
      const prev = stateRef.current;
      const rpg = prev.rpg ?? createInitialRpgState();
      const def = EQUIPMENT_MAP[eqId];
      if (!def || !rpg.ownedEquipment[eqId]) {
        return { ok: false, message: '보유 중인 장비가 아닙니다.' };
      }
      const draftRpg: RpgState = {
        ...rpg,
        equipped: {
          ...rpg.equipped,
          [def.slot]: eqId,
        },
      };
      const nextMaxHp = computeMaxHp(draftRpg);
      commitState({
        ...prev,
        rpg: {
          ...draftRpg,
          maxHp: nextMaxHp,
          hp: Math.min(nextMaxHp, rpg.hp),
        },
      });
      return { ok: true, message: `[${def.name}] 장착 완료!` };
    },
    [commitState],
  );

  const pullGacha = useCallback(
    (count: 1 | 10): { ok: boolean; message: string; items?: GachaPullItem[] } => {
      const prev = stateRef.current;
      const cost = count === 10 ? GACHA_TEN_COST : GACHA_SINGLE_COST;
      const coins = prev.coins ?? 0;
      if (coins < cost) {
        return { ok: false, message: `코인이 ${cost}개 필요합니다. (현재 ${coins})` };
      }

      let rpg = prev.rpg ?? createInitialRpgState();
      const nextInventory = { ...prev.inventory };
      let nextHistory = prev.history;
      const results: GachaPullItem[] = [];

      for (let i = 0; i < count; i++) {
        const res = rollSingleGacha(rpg);
        rpg = res.nextRpg;
        results.push(res.item);
        if (res.utilityReward) {
          nextInventory[res.utilityReward] = (nextInventory[res.utilityReward] ?? 0) + 1;
          nextHistory = appendHistory(
            nextHistory,
            businessDate,
            res.utilityReward,
            'earned',
            '아케인 유물 가챠',
          );
        }
      }

      commitState({
        ...prev,
        coins: coins - cost,
        inventory: nextInventory,
        history: nextHistory,
        rpg,
      });

      return { ok: true, message: `아케인 유물 ${count}회 소환 완료!`, items: results };
    },
    [businessDate, commitState],
  );

  const retreatRpgZone = useCallback((): { ok: boolean; message: string } => {
    const prev = stateRef.current;
    const rpg = prev.rpg ?? createInitialRpgState();
    const nextRpg = retreatToPreviousZone(rpg);
    commitState({
      ...prev,
      rpg: nextRpg,
    });
    return { ok: true, message: `W-${nextRpg.wave} 구역으로 이동해 파밍을 시작합니다.` };
  }, [commitState]);

  const markRulebookSeen = useCallback(() => {
    const prev = stateRef.current;
    const rpg = prev.rpg ?? createInitialRpgState();
    if (rpg.rulebookSeen) return;
    commitState({
      ...prev,
      rpg: { ...rpg, rulebookSeen: true },
    });
  }, [commitState]);

  const applyDevCheat = useCallback(
    (
      action:
        | { type: 'coins'; amount: number }
        | { type: 'materials_all'; amount: number }
        | { type: 'hp_full' }
        | { type: 'hp_low' }
        | { type: 'rollover_hit'; missed: number }
        | { type: 'level_up'; delta: number }
        | { type: 'damage_enemy'; amount: number }
        | { type: 'kill_enemy' }
        | { type: 'jump_wave'; wave: number }
        | { type: 'unlock_all_gear' }
        | { type: 'upgrade_equipped_plus1' }
        | { type: 'max_equipped' }
        | { type: 'potions'; amount: number }
        | { type: 'utility'; item: ItemType; amount: number }
        | { type: 'reset_rpg' },
    ): string => {
      const prev = stateRef.current;
      const rpg = prev.rpg ?? createInitialRpgState();

      if (action.type === 'coins') {
        commitStateImmediate({ ...prev, coins: (prev.coins ?? 0) + action.amount });
        return `[DEV] 코인 +${action.amount}`;
      }
      if (action.type === 'materials_all') {
        const nextMat = {
          iron_shard: (rpg.materials.iron_shard ?? 0) + action.amount,
          sapphire_shard: (rpg.materials.sapphire_shard ?? 0) + action.amount,
          ancient_core: (rpg.materials.ancient_core ?? 0) + Math.max(5, Math.floor(action.amount / 2)),
          arcane_dust: (rpg.materials.arcane_dust ?? 0) + action.amount,
        };
        commitStateImmediate({ ...prev, rpg: { ...rpg, materials: nextMat } });
        return `[DEV] 전체 제작 재료 지급 완료`;
      }
      if (action.type === 'hp_full') {
        commitStateImmediate({ ...prev, rpg: { ...rpg, hp: rpg.maxHp } });
        return `[DEV] HP 풀회복 (${rpg.maxHp})`;
      }
      if (action.type === 'hp_low') {
        commitStateImmediate({ ...prev, rpg: { ...rpg, hp: 1 } });
        return `[DEV] HP → 1`;
      }
      if (action.type === 'rollover_hit') {
        const nextRpg = applyRolloverCounterAttack(rpg, action.missed);
        commitStateImmediate({ ...prev, rpg: nextRpg });
        return `[DEV] 반격 테스트 (${action.missed}과목) 완료`;
      }
      if (action.type === 'level_up') {
        const nextLv = rpg.level + action.delta;
        const draft: RpgState = { ...rpg, level: nextLv, xp: 0 };
        const maxHp = computeMaxHp(draft);
        commitStateImmediate({ ...prev, rpg: { ...draft, maxHp, hp: maxHp } });
        return `[DEV] Lv.${nextLv} 달성 (HP 풀회복)`;
      }
      if (action.type === 'damage_enemy') {
        const res = applyRpgAttack(rpg, {
          basePower: action.amount,
          baseXp: 25,
          sourceLabel: '[DEV] 일격',
          streak: 0,
          acwrOptimal: false,
          doubleBoosterActive: false,
        });
        commitStateImmediate({ ...prev, coins: (prev.coins ?? 0) + res.bonusCoins, rpg: res.nextRpg });
        setLastHitFeedback(res.feedback);
        return `[DEV] 적에게 -${res.feedback.damage} DMG`;
      }
      if (action.type === 'kill_enemy') {
        const res = applyRpgAttack(rpg, {
          basePower: Math.max(999, rpg.enemy.currentHp + 50),
          baseXp: 40,
          sourceLabel: '[DEV] 즉사기',
          isOverdrive: true,
          streak: 0,
          acwrOptimal: false,
          doubleBoosterActive: false,
        });
        commitStateImmediate({ ...prev, coins: (prev.coins ?? 0) + res.bonusCoins, rpg: res.nextRpg });
        setLastHitFeedback(res.feedback);
        return `[DEV] 현재 적 처치 완료 (W-${res.nextRpg.wave})`;
      }
      if (action.type === 'jump_wave') {
        const target = Math.max(1, Math.floor(action.wave));
        const nextCp = Math.max(rpg.checkpointWave, target <= 10 ? 1 : Math.floor((target - 1) / 10) * 10 + 1);
        const enemy = {
          ...rpg.enemy,
          ...spawnEnemyForWave(target, false),
        };
        commitStateImmediate({
          ...prev,
          rpg: {
            ...rpg,
            wave: target,
            highestWave: Math.max(rpg.highestWave, target),
            checkpointWave: nextCp,
            enemy,
          },
        });
        return `[DEV] W-${target} 이동 완료`;
      }
      if (action.type === 'unlock_all_gear') {
        const nextOwned = { ...rpg.ownedEquipment };
        const nextBp = new Set(rpg.unlockedBlueprints);
        for (const eq of Object.values(EQUIPMENT_MAP)) {
          if (!nextOwned[eq.id]) nextOwned[eq.id] = { id: eq.id, level: 0 };
          if (eq.requiresBlueprint) nextBp.add(eq.id);
        }
        commitStateImmediate({
          ...prev,
          rpg: { ...rpg, ownedEquipment: nextOwned, unlockedBlueprints: Array.from(nextBp) },
        });
        return `[DEV] 전체 장비 + 설계도 해금 완료`;
      }
      if (action.type === 'upgrade_equipped_plus1') {
        const nextOwned = { ...rpg.ownedEquipment };
        for (const slot of ['weapon', 'armor', 'relic'] as const) {
          const id = rpg.equipped[slot];
          if (id && nextOwned[id]) {
            nextOwned[id] = { ...nextOwned[id], id, level: Math.min(MAX_EQUIPMENT_LEVEL, nextOwned[id].level + 1) };
          }
        }
        const draft: RpgState = { ...rpg, ownedEquipment: nextOwned };
        const maxHp = computeMaxHp(draft);
        commitStateImmediate({ ...prev, rpg: { ...draft, maxHp, hp: Math.min(maxHp, draft.hp) } });
        return `[DEV] 장착 장비 전체 +1 강화`;
      }
      if (action.type === 'max_equipped') {
        const nextOwned = { ...rpg.ownedEquipment };
        for (const slot of ['weapon', 'armor', 'relic'] as const) {
          const id = rpg.equipped[slot];
          if (id && nextOwned[id]) {
            nextOwned[id] = { ...nextOwned[id], id, level: MAX_EQUIPMENT_LEVEL };
          }
        }
        const draft: RpgState = { ...rpg, ownedEquipment: nextOwned };
        const maxHp = computeMaxHp(draft);
        commitStateImmediate({ ...prev, rpg: { ...draft, maxHp, hp: maxHp } });
        return `[DEV] 장착 장비 MAX(+${MAX_EQUIPMENT_LEVEL})!`;
      }
      if (action.type === 'potions') {
        commitStateImmediate({ ...prev, rpg: { ...rpg, hpPotions: rpg.hpPotions + action.amount } });
        return `[DEV] HP 포션 +${action.amount}`;
      }
      if (action.type === 'utility') {
        commitStateImmediate({
          ...prev,
          inventory: {
            ...prev.inventory,
            [action.item]: (prev.inventory[action.item] ?? 0) + action.amount,
          },
        });
        return `[DEV] ${ITEM_META[action.item].shortName} +${action.amount}`;
      }
      commitStateImmediate({ ...prev, rpg: createInitialRpgState() });
      return `[DEV] RPG 상태 초기화 완료`;
    },
    [commitStateImmediate],
  );

  const updateSettings = useCallback((patch: Partial<Omit<AppSettings, 'resetHour'>>) => {
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        ...patch,
        resetHour: 5,
      },
    }));
  }, []);

  const importFullState = useCallback(
    (incoming: PlsSturdyState) => {
      const normalized = ensureDayRolledOver(incoming, businessDate);
      setState(normalized);
    },
    [businessDate],
  );

  const resetAllData = useCallback(() => {
    setState(createDefaultState(businessDate));
  }, [businessDate]);

  const totalInventoryCount = useMemo(
    () => Object.values(state.inventory).reduce((sum, n) => sum + n, 0),
    [state.inventory],
  );

  const getItemLabel = (type: ItemType) => ITEM_META[type].name;

  return {
    state,
    businessDate,
    todayRecord,
    maxChestsToday,
    canClaimChest,
    totalInventoryCount,
    getItemLabel,
    toggleTaskComplete,
    adjustTaskProgress,
    openAllClearChest,
    claimQuestReward,
    addSubject,
    updateSubject,
    deleteSubject,
    addScheduleBlock,
    updateScheduleBlock,
    deleteScheduleBlock,
    addTimerSubject,
    updateTimerSubjectColor,
    removeTimerSubject,
    toggleTimerPinnedSubject,
    ensureTimerSubjectPinned,
    selectTimerSubject,
    startTimer,
    pauseTimer,
    stopAndSaveTimer,
    discardActiveTimer,
    devSpeedEnabled,
    toggleDevSpeed,
    craftShield,
    useShieldFull,
    useDeferTicket,
    activateDoubleBooster,
    useRealReward,
    redistributeMissedQuota,
    updateSettings,
    importFullState,
    resetAllData,
    rpg: state.rpg ?? createInitialRpgState(),
    lastHitFeedback,
    clearHitFeedback,
    claimRpgReward,
    useHpPotion,
    buyShopItem,
    craftEquipment,
    upgradeEquipment,
    enchantEquipment,
    equipItem,
    pullGacha,
    retreatRpgZone,
    markRulebookSeen,
    applyDevCheat,
  };
}
