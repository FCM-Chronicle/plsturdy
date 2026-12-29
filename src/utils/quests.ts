import type { DailyRecord, SubjectTask } from '../types';

export type QuestCategory = 'daily' | 'milestone';

export interface QuestStatus {
  key: string; // daily:<date>:<id> | milestone:<id>
  id: string;
  category: QuestCategory;
  title: string;
  description: string;
  current: number;
  target: number;
  unit: string;
  completed: boolean;
  claimed: boolean;
}

export function evaluateQuests(
  subjects: SubjectTask[],
  records: Record<string, DailyRecord>,
  businessDate: string,
  claimedQuestIds: string[] = [],
): QuestStatus[] {
  const claimedSet = new Set(claimedQuestIds);
  const todayRec = records[businessDate];
  const entries = todayRec?.entries ?? [];
  const totalTasks = entries.length;
  const completedTasks = entries.reduce((acc, e) => acc + (e.isCompleted ? 1 : 0), 0);
  const todayPercent = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  // 가장 긴 현재 스트릭 (과목 중 최고치) & 누적 올클리어 횟수
  const bestStreak = subjects.length > 0 ? Math.max(...subjects.map((s) => s.currentStreak)) : 0;
  const totalAllClears = Object.values(records).reduce((acc, r) => acc + (r.allCleared ? 1 : 0), 0);

  const makeQuest = (
    category: QuestCategory,
    id: string,
    title: string,
    description: string,
    current: number,
    target: number,
    unit: string,
  ): QuestStatus => {
    const key = category === 'daily' ? `daily:${businessDate}:${id}` : `milestone:${id}`;
    return {
      key,
      id,
      category,
      title,
      description,
      current: Math.min(current, target),
      target,
      unit,
      completed: target > 0 && current >= target,
      claimed: claimedSet.has(key),
    };
  };

  return [
    // 일일 퀘스트 (매일 초기화)
    makeQuest(
      'daily',
      'first_step',
      '첫 걸음 떼기',
      '오늘 1과목 이상 완료하기',
      completedTasks,
      1,
      '과목',
    ),
    makeQuest(
      'daily',
      'half_way',
      '절반의 성공',
      '오늘 할당량 50% 이상 달성하기',
      todayPercent,
      50,
      '%',
    ),

    // 마일스톤 (1회성)
    makeQuest('milestone', 'streak_3', '3일 연속 달성', '어느 한 과목 3일 연속 공부하기', bestStreak, 3, '일'),
    makeQuest('milestone', 'streak_7', '일주일 완주', '어느 한 과목 7일 연속 공부하기', bestStreak, 7, '일'),
    makeQuest('milestone', 'streak_14', '2주 습관 형성', '어느 한 과목 14일 연속 공부하기', bestStreak, 14, '일'),
    makeQuest('milestone', 'streak_30', '한 달의 기적', '어느 한 과목 30일 연속 공부하기', bestStreak, 30, '일'),
    makeQuest('milestone', 'clear_5', '올클리어 5회', '누적 올클리어 5일 달성하기', totalAllClears, 5, '회'),
    makeQuest('milestone', 'clear_15', '올클리어 15회', '누적 올클리어 15일 달성하기', totalAllClears, 15, '회'),
  ];
}
