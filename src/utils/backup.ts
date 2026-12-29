import {
  ALL_ITEM_TYPES,
  CURRENT_SCHEMA_VERSION,
  type AppSettings,
  type DailyRecord,
  type GrowthRate,
  type ItemType,
  type PlsSturdyState,
  type RewardHistory,
  type SubjectTask,
} from '../types';

export interface ValidationResult {
  valid: boolean;
  error?: string;
  state?: PlsSturdyState;
}

const VALID_GROWTH_RATES = new Set<number>([0.05, 0.07, 0.1]);

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonNegativeFinite(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

function validateSubject(raw: unknown, idx: number): SubjectTask | null {
  if (!isPlainObject(raw)) return null;
  if (typeof raw.id !== 'string' || !raw.id.trim()) return null;
  if (typeof raw.name !== 'string' || !raw.name.trim()) return null;
  if (raw.type !== 'lecture' && raw.type !== 'workbook') return null;
  if (!isNonNegativeFinite(raw.baseDailyAmount) || raw.baseDailyAmount < 1) return null;
  if (!isNonNegativeFinite(raw.weeklyCap) || raw.weeklyCap < 1) return null;
  if (!Array.isArray(raw.restDays) || !raw.restDays.every((d) => typeof d === 'number' && d >= 0 && d <= 6)) {
    return null;
  }
  const growthRate: GrowthRate = VALID_GROWTH_RATES.has(raw.growthRate as number)
    ? (raw.growthRate as GrowthRate)
    : 0.07;

  return {
    id: raw.id || `sub_${idx}`,
    name: raw.name.trim(),
    type: raw.type,
    baseDailyAmount: Math.floor(raw.baseDailyAmount),
    weeklyCap: Math.floor(raw.weeklyCap),
    restDays: Array.from(new Set(raw.restDays)).sort((a, b) => a - b),
    growthRate,
    currentStreak: isNonNegativeFinite(raw.currentStreak) ? Math.floor(raw.currentStreak) : 0,
    loadLevel: isNonNegativeFinite(raw.loadLevel) ? raw.loadLevel : 0,
    deferredAmount: isNonNegativeFinite(raw.deferredAmount) ? Math.floor(raw.deferredAmount) : 0,
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : new Date().toISOString(),
  };
}

function validateSettings(raw: unknown): AppSettings {
  const defaults: AppSettings = {
    resetHour: 5,
    alertEnabled: false,
    alertTime: '02:00',
    realRewards: ['좋아하는 간식 먹기', '자유 휴식 20분', '카페 음료 1잔'],
  };
  if (!isPlainObject(raw)) return defaults;

  const alertTime =
    typeof raw.alertTime === 'string' && /^\d{2}:\d{2}$/.test(raw.alertTime) ? raw.alertTime : defaults.alertTime;

  const realRewards = Array.isArray(raw.realRewards)
    ? raw.realRewards.filter((r): r is string => typeof r === 'string' && r.trim().length > 0).map((r) => r.trim())
    : defaults.realRewards;

  return {
    resetHour: 5,
    alertEnabled: Boolean(raw.alertEnabled),
    alertTime,
    realRewards,
  };
}

export function validateAndMigrateState(raw: unknown): ValidationResult {
  if (!isPlainObject(raw)) {
    return { valid: false, error: '최상위 JSON 구조가 객체 형식이 아닙니다.' };
  }

  if (typeof raw.schemaVersion !== 'number' || !Number.isFinite(raw.schemaVersion)) {
    return { valid: false, error: 'schemaVersion 필드가 없거나 올바르지 않습니다.' };
  }

  if (!Array.isArray(raw.subjects)) {
    return { valid: false, error: 'subjects 배열이 올바르지 않습니다.' };
  }

  const subjects: SubjectTask[] = [];
  for (let i = 0; i < raw.subjects.length; i++) {
    const validated = validateSubject(raw.subjects[i], i);
    if (!validated) {
      return { valid: false, error: `${i + 1}번째 과목 데이터가 손상되었거나 필수 필드가 누락되었습니다.` };
    }
    subjects.push(validated);
  }

  if (!isPlainObject(raw.records)) {
    return { valid: false, error: 'records 객체가 올바르지 않습니다.' };
  }

  const records: Record<string, DailyRecord> = {};
  for (const [dateKey, recRaw] of Object.entries(raw.records)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey) || !isPlainObject(recRaw) || !Array.isArray(recRaw.entries)) {
      return { valid: false, error: `날짜 기록(${dateKey}) 형식이 올바르지 않습니다.` };
    }
    const entries = recRaw.entries
      .filter(isPlainObject)
      .filter((e) => typeof e.subjectId === 'string' && isNonNegativeFinite(e.targetAmount))
      .map((e) => ({
        subjectId: e.subjectId as string,
        targetAmount: Math.floor(e.targetAmount as number),
        completedAmount: isNonNegativeFinite(e.completedAmount) ? Math.floor(e.completedAmount) : 0,
        isCompleted: Boolean(e.isCompleted),
        ...(e.isShielded ? { isShielded: true } : {}),
        ...(e.isDeferred ? { isDeferred: true } : {}),
      }));

    records[dateKey] = {
      businessDate: typeof recRaw.businessDate === 'string' ? recRaw.businessDate : dateKey,
      entries,
      allCleared: Boolean(recRaw.allCleared),
      chestClaimCount: isNonNegativeFinite(recRaw.chestClaimCount) ? Math.floor(recRaw.chestClaimCount) : 0,
      doubleBoosterActive: Boolean(recRaw.doubleBoosterActive),
    };
  }

  const inventory: Record<ItemType, number> = {
    shield_shard: 0,
    shield_full: 0,
    defer_ticket: 0,
    double_booster: 0,
    real_reward: 0,
  };
  if (isPlainObject(raw.inventory)) {
    for (const itemType of ALL_ITEM_TYPES) {
      const val = raw.inventory[itemType];
      if (isNonNegativeFinite(val)) {
        inventory[itemType] = Math.floor(val);
      }
    }
  } else {
    return { valid: false, error: 'inventory 객체가 올바르지 않습니다.' };
  }

  const history: RewardHistory[] = Array.isArray(raw.history)
    ? raw.history
        .filter(isPlainObject)
        .filter(
          (h) =>
            typeof h.id === 'string' &&
            typeof h.businessDate === 'string' &&
            ALL_ITEM_TYPES.includes(h.itemType as ItemType) &&
            (h.action === 'earned' || h.action === 'used' || h.action === 'crafted'),
        )
        .map((h) => ({
          id: h.id as string,
          businessDate: h.businessDate as string,
          itemType: h.itemType as ItemType,
          action: h.action as 'earned' | 'used' | 'crafted',
          ...(typeof h.note === 'string' ? { note: h.note } : {}),
          timestamp: typeof h.timestamp === 'string' ? h.timestamp : new Date().toISOString(),
        }))
    : [];

  const lastChestClaimedDate =
    typeof raw.lastChestClaimedDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.lastChestClaimedDate)
      ? raw.lastChestClaimedDate
      : null;

  const redistributionPlan: Record<string, Record<string, number>> = {};
  if (isPlainObject(raw.redistributionPlan)) {
    for (const [dateKey, subjectMap] of Object.entries(raw.redistributionPlan)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey) || !isPlainObject(subjectMap)) continue;
      const cleanMap: Record<string, number> = {};
      for (const [sid, amt] of Object.entries(subjectMap)) {
        if (isNonNegativeFinite(amt) && amt > 0) cleanMap[sid] = Math.floor(amt);
      }
      if (Object.keys(cleanMap).length > 0) redistributionPlan[dateKey] = cleanMap;
    }
  }

  return {
    valid: true,
    state: {
      schemaVersion: CURRENT_SCHEMA_VERSION,
      subjects,
      records,
      inventory,
      history,
      settings: validateSettings(raw.settings),
      lastChestClaimedDate,
      pendingDoubleBooster: Boolean(raw.pendingDoubleBooster),
      redistributionPlan,
      redistributedKeys: Array.isArray(raw.redistributedKeys)
        ? raw.redistributedKeys.filter((k): k is string => typeof k === 'string')
        : [],
      claimedQuestIds: Array.isArray(raw.claimedQuestIds)
        ? raw.claimedQuestIds.filter((k): k is string => typeof k === 'string')
        : [],
      coins: isNonNegativeFinite(raw.coins) ? Math.floor(raw.coins) : 0,
      lastProcessedDate: typeof raw.lastProcessedDate === 'string' ? raw.lastProcessedDate : null,
    },
  };
}

export function exportStateToJson(state: PlsSturdyState): string {
  return JSON.stringify(state, null, 2);
}

export function parseAndValidateBackupJson(jsonText: string): ValidationResult {
  const trimmed = jsonText.trim();
  if (!trimmed) {
    return { valid: false, error: 'JSON 내용이 비어 있습니다.' };
  }
  try {
    const parsed: unknown = JSON.parse(trimmed);
    return validateAndMigrateState(parsed);
  } catch {
    return { valid: false, error: 'JSON 문법 오류입니다. 전체 텍스트가 빠짐없이 복사되었는지 확인하세요.' };
  }
}

/**
 * 웹 & Android WebView 겸용 클립보드 복사
 */
export async function copyJsonToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // WebView 권한 제한 시 fallback 실행
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.left = '-9999px';
    textarea.style.top = '0';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    textarea.setSelectionRange(0, text.length);
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

/**
 * 웹 & 모바일 WebView 겸용 JSON 파일 내보내기 (Web Share 우선 지원, Blob 다운로드 폴백)
 */
export async function downloadOrShareJson(
  jsonText: string,
  fileName: string,
): Promise<'shared' | 'downloaded' | 'fallback_needed'> {
  try {
    const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
    const file = new File([blob], fileName, { type: 'application/json' });

    if (
      typeof navigator.share === 'function' &&
      typeof navigator.canShare === 'function' &&
      navigator.canShare({ files: [file] })
    ) {
      await navigator.share({
        title: 'PlsSturdy 백업 데이터',
        text: 'PlsSturdy 학습 데이터 JSON 백업',
        files: [file],
      });
      return 'shared';
    }

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    return 'downloaded';
  } catch (err) {
    // 사용자가 share 시트를 취소한 경우 AbortError
    if (err instanceof Error && err.name === 'AbortError') {
      return 'shared';
    }
    return 'fallback_needed';
  }
}
