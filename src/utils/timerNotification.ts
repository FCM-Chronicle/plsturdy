import { Capacitor, registerPlugin } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';

interface TimerNotificationPlugin {
  show(options: {
    subjectName: string;
    elapsedSeconds: number;
    isFast?: boolean;
  }): Promise<{ ok: boolean; mode?: string; reason?: string }>;
  hide(): Promise<void>;
}

const TimerNotification = registerPlugin<TimerNotificationPlugin>('TimerNotification');

let permissionAsked = false;

export async function showTimerNotification(options: {
  subjectName: string;
  elapsedSeconds: number;
  isFast?: boolean;
}): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    if (!permissionAsked) {
      const status = await LocalNotifications.checkPermissions();
      if (status.display === 'prompt') {
        permissionAsked = true;
        await LocalNotifications.requestPermissions();
      } else {
        permissionAsked = true;
      }
    }
    await TimerNotification.show(options);
  } catch {
    // 알림 플러그인 미지원/권한 거부 환경 무시
  }
}

export async function hideTimerNotification(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await TimerNotification.hide();
  } catch {
    // 무시
  }
}
