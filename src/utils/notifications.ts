import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import type { AppSettings } from '../types';

const NOTIFICATION_ID = 5050;

const BLUNT_MESSAGES = [
  '새벽 5시 리셋까지 얼마 안 남았습니다. 오늘 할당량 미완이면 스트릭 0입니다.',
  '최소 생존 모드는 없습니다. 지금 끝내지 않으면 상자도, 스트릭도 없습니다.',
  '미루면 내일 할 일이 늘어납니다. 지금 딱 1과목만 먼저 끝내세요.',
  '공부 체력은 끝까지 밀어붙인 날에 늘어납니다. 리셋 전에 올클리어하세요.',
];

function pickMessage(): string {
  return BLUNT_MESSAGES[Math.floor(Math.random() * BLUNT_MESSAGES.length)];
}

export async function syncReminderNotification(settings: AppSettings): Promise<{
  ok: boolean;
  mode: 'native' | 'web' | 'unsupported';
  message: string;
}> {
  if (Capacitor.isNativePlatform()) {
    try {
      await LocalNotifications.cancel({ notifications: [{ id: NOTIFICATION_ID }] });

      if (!settings.alertEnabled) {
        return { ok: true, mode: 'native', message: '로컬 알림이 해제되었습니다.' };
      }

      const perm = await LocalNotifications.requestPermissions();
      if (perm.display !== 'granted') {
        return { ok: false, mode: 'native', message: '알림 권한이 거부되었습니다. 앱 설정에서 허용해주세요.' };
      }

      const [hour, minute] = settings.alertTime.split(':').map(Number);
      await LocalNotifications.schedule({
        notifications: [
          {
            id: NOTIFICATION_ID,
            title: 'PlsSturdy · 리셋 전 마지막 경고',
            body: pickMessage(),
            schedule: {
              on: {
                hour: Number.isFinite(hour) ? hour : 2,
                minute: Number.isFinite(minute) ? minute : 0,
              },
              repeats: true,
              allowWhileIdle: true,
            },
          },
        ],
      });
      return { ok: true, mode: 'native', message: `매일 ${settings.alertTime} 로컬 알림이 예약되었습니다.` };
    } catch {
      return { ok: false, mode: 'native', message: '네이티브 알림 예약 중 오류가 발생했습니다.' };
    }
  }

  // Web Notification API 폴백
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return {
      ok: false,
      mode: 'unsupported',
      message: '이 브라우저는 알림 API를 지원하지 않습니다. APK 환경에서는 자동 지원됩니다.',
    };
  }

  if (!settings.alertEnabled) {
    return { ok: true, mode: 'web', message: '웹 알림이 비활성화되었습니다.' };
  }

  try {
    const permission =
      Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
    if (permission !== 'granted') {
      return { ok: false, mode: 'web', message: '브라우저 알림 권한이 허용되지 않았습니다.' };
    }
    return {
      ok: true,
      mode: 'web',
      message: `웹 알림 권한 확인 완료 (${settings.alertTime} 기준 · 앱이 열려 있을 때 동작).`,
    };
  } catch {
    return { ok: false, mode: 'web', message: '웹 알림 권한 요청에 실패했습니다.' };
  }
}

export async function sendTestNotification(alertTime: string): Promise<boolean> {
  const title = 'PlsSturdy · 테스트 알림';
  const body = `설정 시각(${alertTime}): ${pickMessage()}`;

  if (Capacitor.isNativePlatform()) {
    try {
      const perm = await LocalNotifications.requestPermissions();
      if (perm.display !== 'granted') return false;
      await LocalNotifications.schedule({
        notifications: [
          {
            id: NOTIFICATION_ID + 1,
            title,
            body,
            schedule: { at: new Date(Date.now() + 1000) },
          },
        ],
      });
      return true;
    } catch {
      return false;
    }
  }

  if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
    new Notification(title, { body });
    return true;
  }

  return false;
}
