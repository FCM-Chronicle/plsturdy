import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CURRENT_SCHEMA_VERSION,
  STORAGE_KEY,
  type AppSettings,
  type DailyRecord,
  type DailyTaskEntry,
  type GrowthRate,
  type ItemType,
  type PlsSturdyState,
  type RewardHistory,
  type SubjectTask,
  type TaskType,
} from '../types';
import {
  addDays,
  diffDays,
  getBusinessDate,
  getDayOfWeek,
  getWeekDates,
} from '../utils/dateUtils';
import { calculateDailyTarget, decayLoadLevel } from '../utils/overloadFormula';
import { rollChestReward } from '../utils/chestRoller';
import { validateAndMigrateState } from '../utils/backup';
import { ITEM_META } from '../utils/itemMeta';
import type { QuestStatus } from '../utils/quests';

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
    lastProcessedDate: businessDate,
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
  let changed = false;

  // 1) 과거 미정산 날짜 스트릭/부하 정산 (최대 60일 방어)
  if (lastProcessed && lastProcessed < businessDate) {
    const gap = Math.min(60, diffDays(lastProcessed, businessDate));
    let subjectsMutated = false;
    const nextSubjects = subjects.map((s) => ({ ...s }));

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
        }
      }
    }

    if (subjectsMutated) {
      subjects = nextSubjects;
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
  const stateRef = useRef<PlsSturdyState>(state);
  const lastSavedRef = useRef<string>('');

  const commitState = useCallback((next: PlsSturdyState) => {
    stateRef.current = next;
    setState(next);
  }, []);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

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
    document.addEventListener('visibilitychange', onHide);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('pagehide', flush);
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

        return {
          ...prev,
          subjects: nextSubjects,
          coins: nextCoins,
          records: { ...prev.records, [businessDate]: nextRecord },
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

        return {
          ...prev,
          subjects: nextSubjects,
          coins: nextCoins,
          records: {
            ...prev.records,
            [businessDate]: {
              ...rec,
              entries: nextEntries,
              allCleared: isAllCleared(nextEntries),
            },
          },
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
      setState((prev) => {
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
        return { ...prev, subjects, records };
      });
    },
    [businessDate],
  );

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
    craftShield,
    useShieldFull,
    useDeferTicket,
    activateDoubleBooster,
    useRealReward,
    redistributeMissedQuota,
    updateSettings,
    importFullState,
    resetAllData,
  };
}
