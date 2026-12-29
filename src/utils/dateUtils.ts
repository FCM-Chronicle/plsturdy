const KST_OFFSET_MS = 9 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

export const DAY_LABELS = ['일', '월', '화', '수', '목', '금', '토'] as const;

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

/**
 * KST(UTC+9) 기준 시각 정보를 UTC getter로 읽을 수 있는 가상 Date 반환
 */
function toKstVirtualDate(date: Date): Date {
  return new Date(date.getTime() + KST_OFFSET_MS);
}

function formatYmd(d: Date): string {
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
}

/**
 * 새벽 5시(KST) 기준 businessDate (YYYY-MM-DD)
 * 00:00 ~ 04:59 KST는 전날 날짜에 귀속된다.
 */
export function getBusinessDate(date: Date = new Date(), resetHour = 5): string {
  const shifted = new Date(date.getTime() + KST_OFFSET_MS - resetHour * 60 * 60 * 1000);
  return formatYmd(shifted);
}

export function getKstNowInfo(date: Date = new Date()): {
  hour: number;
  minute: number;
  second: number;
  ymd: string;
} {
  const kst = toKstVirtualDate(date);
  return {
    hour: kst.getUTCHours(),
    minute: kst.getUTCMinutes(),
    second: kst.getUTCSeconds(),
    ymd: formatYmd(kst),
  };
}

/**
 * 다음 새벽 5시(KST)까지 남은 시간 계산
 */
export function getCountdownToReset(
  now: Date = new Date(),
  resetHour = 5,
): {
  hours: number;
  minutes: number;
  seconds: number;
  totalMs: number;
  formatted: string;
} {
  const kst = toKstVirtualDate(now);
  const nextResetVirtual = Date.UTC(
    kst.getUTCFullYear(),
    kst.getUTCMonth(),
    kst.getUTCDate() + (kst.getUTCHours() >= resetHour ? 1 : 0),
    resetHour,
    0,
    0,
    0,
  );
  const totalMs = Math.max(0, nextResetVirtual - kst.getTime());
  const totalSeconds = Math.floor(totalMs / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return {
    hours,
    minutes,
    seconds,
    totalMs,
    formatted: `${pad2(hours)}:${pad2(minutes)}:${pad2(seconds)}`,
  };
}

export function parseDateStr(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, (m || 1) - 1, d || 1));
}

export function addDays(dateStr: string, delta: number): string {
  const d = parseDateStr(dateStr);
  d.setUTCDate(d.getUTCDate() + delta);
  return formatYmd(d);
}

export function diffDays(fromStr: string, toStr: string): number {
  const from = parseDateStr(fromStr).getTime();
  const to = parseDateStr(toStr).getTime();
  return Math.round((to - from) / DAY_MS);
}

/** 0(일) ~ 6(토) */
export function getDayOfWeek(dateStr: string): number {
  return parseDateStr(dateStr).getUTCDay();
}

/**
 * 해당 날짜가 속한 주(월~일) 7일 배열 반환 (Date 객체 1회만 파싱)
 */
export function getWeekDates(businessDate: string): string[] {
  const base = parseDateStr(businessDate);
  const dow = base.getUTCDay();
  const offsetToMonday = dow === 0 ? -6 : 1 - dow;
  const startMs = base.getTime() + offsetToMonday * DAY_MS;
  const dates: string[] = new Array(7);
  for (let i = 0; i < 7; i++) {
    dates[i] = formatYmd(new Date(startMs + i * DAY_MS));
  }
  return dates;
}

export function getLastNDates(endDate: string, n: number): string[] {
  const endMs = parseDateStr(endDate).getTime();
  const startMs = endMs - (n - 1) * DAY_MS;
  const dates: string[] = new Array(n);
  for (let i = 0; i < n; i++) {
    dates[i] = formatYmd(new Date(startMs + i * DAY_MS));
  }
  return dates;
}

export function formatKoreanDate(dateStr: string): string {
  const d = parseDateStr(dateStr);
  const month = d.getUTCMonth() + 1;
  const day = d.getUTCDate();
  const dow = DAY_LABELS[d.getUTCDay()];
  return `${month}월 ${day}일 (${dow})`;
}

export function formatShortDate(dateStr: string): string {
  const d = parseDateStr(dateStr);
  return `${d.getUTCMonth() + 1}/${d.getUTCDate()}`;
}

export function isAfterMidnightBeforeReset(date: Date = new Date(), resetHour = 5): boolean {
  const kst = toKstVirtualDate(date);
  return kst.getUTCHours() < resetHour;
}
