export type TaskType = 'lecture' | 'workbook';
export type GrowthRate = 0.05 | 0.07 | 0.1;
export type ItemType =
  | 'shield_shard'
  | 'shield_full'
  | 'defer_ticket'
  | 'double_booster'
  | 'real_reward';

export type TabKey = 'today' | 'plan' | 'inventory' | 'stats';

export interface SubjectTask {
  id: string;
  name: string;
  type: TaskType;
  baseDailyAmount: number; // 인강: 고정 수량 / 문제집: 초기 기준 문제 수 B
  weeklyCap: number; // 주간 최대 상한
  restDays: number[]; // 0(일) ~ 6(토)
  growthRate: GrowthRate; // 기본 0.07
  currentStreak: number; // 화면 표시용 연속 일수
  loadLevel: number; // 공식 계산용 s_load (실패 시 20% 감쇠)
  deferredAmount: number; // 이월권으로 넘어온 추가 할당량
  createdAt: string;
}

export interface DailyTaskEntry {
  subjectId: string;
  targetAmount: number;
  completedAmount: number;
  maxAwardedAmount?: number; // 코인이 이미 지급된 최대 수량 (체크 취소/재체크 코인 복사 방지)
  isCompleted: boolean;
  isShielded?: boolean; // 1과목 쉴드 사용 여부
  isDeferred?: boolean; // 이월권 사용 여부
}

export interface DailyRecord {
  businessDate: string; // 새벽 5시 기준 YYYY-MM-DD
  entries: DailyTaskEntry[];
  allCleared: boolean;
  chestClaimCount: number; // 기본 최대 1 (더블 부스터 시 2)
  doubleBoosterActive: boolean;
}

export interface RewardHistory {
  id: string;
  businessDate: string;
  itemType: ItemType;
  action: 'earned' | 'used' | 'crafted';
  note?: string;
  timestamp: string;
}

export interface AppSettings {
  resetHour: 5; // 새벽 5시 고정
  alertEnabled: boolean;
  alertTime: string; // 예: "02:00"
  realRewards: string[]; // 예: ["간식 먹기", "휴식 20분"]
}

export interface PlsSturdyState {
  schemaVersion: number;
  subjects: SubjectTask[];
  records: Record<string, DailyRecord>;
  inventory: Record<ItemType, number>;
  history: RewardHistory[];
  settings: AppSettings;
  lastChestClaimedDate: string | null;
  pendingDoubleBooster?: boolean; // 내일 적용 예정 더블 부스터
  redistributionPlan?: Record<string, Record<string, number>>; // businessDate -> subjectId -> 추가 할당량
  redistributedKeys?: string[]; // 중복 재분배 방지용 키 (YYYY-MM-DD:subjectId)
  claimedQuestIds?: string[]; // 수령 완료된 퀘스트/마일스톤 키
  coins?: number; // 문제/인강 완료 보상 코인
  lastProcessedDate?: string | null; // 마지막 스트릭 정산 완료 businessDate
}

export const CURRENT_SCHEMA_VERSION = 1;
export const STORAGE_KEY = 'plssturdy_state_v1';
export const ALL_ITEM_TYPES: ItemType[] = [
  'shield_shard',
  'shield_full',
  'defer_ticket',
  'double_booster',
  'real_reward',
];
