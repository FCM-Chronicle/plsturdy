import type { RpgState } from './rpg';
export * from './rpg';

export type TaskType = 'lecture' | 'workbook';
export type GrowthRate = 0.05 | 0.07 | 0.1;
export type ItemType =
  | 'shield_shard'
  | 'shield_full'
  | 'defer_ticket'
  | 'double_booster'
  | 'real_reward';

export type TabKey = 'today' | 'plan' | 'battle' | 'inventory' | 'stats';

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

export interface ScheduleBlock {
  id: string;
  title: string;
  subjectId?: string; // 연결된 과목 (없으면 자유 일정)
  startTime: string; // "HH:MM"
  endTime: string; // "HH:MM"
  dayOfWeek?: number; // 0(일) ~ 6(토). 미지정 시 모든 요일 표시(레거시 호환)
}

export interface ActiveStudyTimer {
  subjectId: string;
  startedAt: number | null; // 실행 중이면 epoch ms, 일시정지이면 null
  accumulatedSeconds: number; // 이전까지 누적된 초
  businessDate: string; // 타이머가 시작된 기준 날짜 (새벽 5시 기준)
  speedMultiplier?: number; // 개발자 모드 배속 (기본 1, Shift+S 시 100)
}

export interface TimerSubject {
  id: string;
  name: string;
  color?: string; // hex color (예: "#007aff")
}

export const MAX_TIMER_SUBJECTS = 7;

export interface StudySession {
  id: string;
  subjectId: string;
  subjectName?: string; // 과목 삭제 후에도 기록 이름이 보이도록 보존
  businessDate: string;
  durationSeconds: number;
  endedAt: string; // ISO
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
  scheduleBlocks?: ScheduleBlock[]; // 하루 시간표 블록
  timerSubjects?: TimerSubject[]; // 타이머 토글 바 전용 사용자 정의 과목 (최대 7개)
  timerPinnedSubjectIds?: string[]; // (구버전 호환용)
  activeTimer?: ActiveStudyTimer | null; // 실행 중/일시정지 중인 공부 타이머
  studySecondsByDate?: Record<string, Record<string, number>>; // businessDate -> subjectId -> 누적 공부 초
  studySessions?: StudySession[]; // 최근 공부 세션 기록 (최대 200개)
  lastProcessedDate?: string | null; // 마지막 스트릭 정산 완료 businessDate
  rpg?: RpgState; // 포켓로그식 아케인 웨이브 RPG 상태
}

export const CURRENT_SCHEMA_VERSION = 2;
export const STORAGE_KEY = 'plssturdy_state_v1';
export const ALL_ITEM_TYPES: ItemType[] = [
  'shield_shard',
  'shield_full',
  'defer_ticket',
  'double_booster',
  'real_reward',
];
