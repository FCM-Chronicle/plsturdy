import type { DailyRecord, SubjectTask } from '../types';
import { addDays, getLastNDates } from './dateUtils';

export interface OverloadResult {
  amount: number;
  rawAmount: number;
  dailyCap: number;
  acwrCap: number | null;
  avg28: number | null;
  recordedDays: number;
  appliedCap: 'none' | 'weekly_cap' | 'acwr' | 'jump_cap' | 'fixed';
}

export interface AcwrSummary {
  avg7: number;
  avg28: number;
  ratio: number | null;
  recordedDays: number;
  status: 'insufficient' | 'low' | 'optimal' | 'high';
}

/**
 * 과목의 주당 활동 일수 기반 일일 최대 상한 C_max 계산
 */
export function getDailyMaxFromWeeklyCap(subject: Pick<SubjectTask, 'weeklyCap' | 'restDays'>): number {
  const activeDaysPerWeek = Math.max(1, 7 - subject.restDays.length);
  return Math.max(1, Math.floor(subject.weeklyCap / activeDaysPerWeek));
}

/**
 * 최근 28일 해당 과목의 일일 평균 문제 수 및 기록 일수 계산
 */
export function getSubject28DayStats(
  subjectId: string,
  records: Record<string, DailyRecord>,
  businessDate: string,
): { avg28: number | null; recordedDays: number } {
  const dates = getLastNDates(addDays(businessDate, -1), 28);
  let sum = 0;
  let count = 0;

  for (const date of dates) {
    const rec = records[date];
    if (!rec) continue;
    const entry = rec.entries.find((e) => e.subjectId === subjectId);
    if (!entry) continue;
    sum += entry.isCompleted ? entry.completedAmount : entry.completedAmount;
    count += 1;
  }

  if (count === 0) return { avg28: null, recordedDays: 0 };
  return { avg28: sum / count, recordedDays: count };
}

/**
 * 직전 활성일의 목표량 조회 (단일 일 급증 컷 계산용)
 */
export function getPreviousTargetAmount(
  subjectId: string,
  records: Record<string, DailyRecord>,
  businessDate: string,
): number | null {
  for (let i = 1; i <= 14; i++) {
    const rec = records[addDays(businessDate, -i)];
    if (!rec) continue;
    const entry = rec.entries.find((e) => e.subjectId === subjectId);
    if (entry && !entry.isDeferred && entry.targetAmount > 0) {
      return entry.targetAmount;
    }
  }
  return null;
}

/**
 * 연구 기반 점진적 과부하 계산
 * Q_raw(s) = round(B * (1 + r)^floor(s / 7))
 * Q(s) = min(Q_raw(s), C_max, floor(1.3 * Q_28))  (기록 7일 미만일 때는 ACWR 미적용)
 * 단일 일 급증 컷: 직전 날 대비 +10% 초과 또는 +3문제 이상 한 번에 점프 방지
 */
export function calculateDailyTarget(
  subject: SubjectTask,
  records: Record<string, DailyRecord>,
  businessDate: string,
): OverloadResult {
  const dailyCap = getDailyMaxFromWeeklyCap(subject);

  if (subject.type === 'lecture') {
    const fixed = Math.max(1, Math.min(subject.baseDailyAmount, dailyCap));
    return {
      amount: fixed,
      rawAmount: subject.baseDailyAmount,
      dailyCap,
      acwrCap: null,
      avg28: null,
      recordedDays: 0,
      appliedCap: fixed < subject.baseDailyAmount ? 'weekly_cap' : 'fixed',
    };
  }

  const weeksCompleted = Math.floor(Math.max(0, subject.loadLevel) / 7);
  const rawAmount = Math.max(
    1,
    Math.round(subject.baseDailyAmount * Math.pow(1 + subject.growthRate, weeksCompleted)),
  );

  const { avg28, recordedDays } = getSubject28DayStats(subject.id, records, businessDate);
  const acwrCap = recordedDays >= 7 && avg28 !== null && avg28 > 0 ? Math.max(1, Math.floor(1.3 * avg28)) : null;

  let amount = rawAmount;
  let appliedCap: OverloadResult['appliedCap'] = 'none';

  if (dailyCap < amount) {
    amount = dailyCap;
    appliedCap = 'weekly_cap';
  }

  if (acwrCap !== null && acwrCap < amount) {
    amount = acwrCap;
    appliedCap = 'acwr';
  }

  // 단일 일 급증 컷: 직전 날 대비 +10% 초과 또는 +3문제 이상 점프 방지
  const prevTarget = getPreviousTargetAmount(subject.id, records, businessDate);
  if (prevTarget !== null && amount > prevTarget) {
    const pctStep = Math.max(1, Math.floor(prevTarget * 0.1));
    const maxStep = Math.min(pctStep, 2); // 최대 +2 (즉 +3 이상 점프 금지)
    const jumpCap = prevTarget + maxStep;
    if (amount > jumpCap) {
      amount = jumpCap;
      appliedCap = 'jump_cap';
    }
  }

  return {
    amount: Math.max(1, amount),
    rawAmount,
    dailyCap,
    acwrCap,
    avg28,
    recordedDays,
    appliedCap,
  };
}

/**
 * 공식 미리보기 (현재, +1주, +2주, +4주, +8주 예상치)
 */
export function previewOverloadSchedule(
  subject: Pick<SubjectTask, 'type' | 'baseDailyAmount' | 'weeklyCap' | 'restDays' | 'growthRate' | 'loadLevel'>,
): Array<{ label: string; weeksAhead: number; raw: number; final: number; capped: boolean }> {
  const dailyCap = getDailyMaxFromWeeklyCap(subject);
  const offsets = [0, 1, 2, 4, 8];

  return offsets.map((weeksAhead) => {
    if (subject.type === 'lecture') {
      const val = Math.max(1, Math.min(subject.baseDailyAmount, dailyCap));
      return {
        label: weeksAhead === 0 ? '현재' : `+${weeksAhead}주`,
        weeksAhead,
        raw: subject.baseDailyAmount,
        final: val,
        capped: val < subject.baseDailyAmount,
      };
    }

    const totalWeeks = Math.floor(Math.max(0, subject.loadLevel) / 7) + weeksAhead;
    const raw = Math.max(
      1,
      Math.round(subject.baseDailyAmount * Math.pow(1 + subject.growthRate, totalWeeks)),
    );
    const final = Math.max(1, Math.min(raw, dailyCap));
    return {
      label: weeksAhead === 0 ? '현재' : `+${weeksAhead}주`,
      weeksAhead,
      raw,
      final,
      capped: final < raw,
    };
  });
}

/**
 * 스트릭 끊김 시 내부 계산용 s_load 20% 감쇠
 */
export function decayLoadLevel(loadLevel: number, missedDays = 1): number {
  if (loadLevel <= 0) return 0;
  return Math.max(0, Math.floor(loadLevel * Math.pow(0.8, missedDays) * 100) / 100);
}

/**
 * 전체 문제집 기준 ACWR(급성:만성 부하 비율) 계산
 * 급성: 최근 7일 일일 평균 문제 수 / 만성: 최근 28일 일일 평균 문제 수
 */
export function calculateOverallAcwr(
  subjects: SubjectTask[],
  records: Record<string, DailyRecord>,
  businessDate: string,
): AcwrSummary {
  const workbookIds = new Set(subjects.filter((s) => s.type === 'workbook').map((s) => s.id));
  const dates28 = getLastNDates(businessDate, 28);
  const dates7 = new Set(getLastNDates(businessDate, 7));

  let sum28 = 0;
  let count28 = 0;
  let sum7 = 0;
  let count7 = 0;

  for (const date of dates28) {
    const rec = records[date];
    if (!rec) continue;
    let dayWorkbookTotal = 0;
    let hasWorkbook = false;
    for (const entry of rec.entries) {
      if (workbookIds.has(entry.subjectId)) {
        hasWorkbook = true;
        dayWorkbookTotal += entry.completedAmount;
      }
    }
    if (!hasWorkbook) continue;
    sum28 += dayWorkbookTotal;
    count28 += 1;
    if (dates7.has(date)) {
      sum7 += dayWorkbookTotal;
      count7 += 1;
    }
  }

  const avg28 = count28 > 0 ? sum28 / count28 : 0;
  const avg7 = count7 > 0 ? sum7 / count7 : 0;

  if (count28 < 7 || avg28 <= 0) {
    return {
      avg7: Math.round(avg7 * 10) / 10,
      avg28: Math.round(avg28 * 10) / 10,
      ratio: null,
      recordedDays: count28,
      status: 'insufficient',
    };
  }

  const ratio = Math.round((avg7 / avg28) * 100) / 100;
  const status: AcwrSummary['status'] =
    ratio < 0.8 ? 'low' : ratio <= 1.3 ? 'optimal' : 'high';

  return {
    avg7: Math.round(avg7 * 10) / 10,
    avg28: Math.round(avg28 * 10) / 10,
    ratio,
    recordedDays: count28,
    status,
  };
}
