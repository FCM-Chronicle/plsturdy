package com.plssturdy.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.IBinder;

import androidx.annotation.Nullable;
import androidx.core.app.NotificationCompat;
import androidx.core.app.ServiceCompat;

public class StudyTimerService extends Service {
    public static final String CHANNEL_ID = "study_timer_channel";
    public static final int NOTIFICATION_ID = 5055;

    public static final String ACTION_START_OR_UPDATE = "com.plssturdy.app.action.TIMER_UPDATE";
    public static final String ACTION_STOP = "com.plssturdy.app.action.TIMER_STOP";

    public static final String EXTRA_SUBJECT_NAME = "subjectName";
    public static final String EXTRA_ELAPSED_MS = "elapsedMs";
    public static final String EXTRA_IS_FAST = "isFast";

    public static void ensureChannel(Context context) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationManager nm = context.getSystemService(NotificationManager.class);
            if (nm == null) return;
            NotificationChannel existing = nm.getNotificationChannel(CHANNEL_ID);
            if (existing != null) return;
            NotificationChannel channel = new NotificationChannel(
                    CHANNEL_ID,
                    "공부 타이머",
                    NotificationManager.IMPORTANCE_LOW
            );
            channel.setDescription("공부 타이머가 실행 중일 때 상단 알림바에 경과 시간을 표시합니다.");
            channel.setShowBadge(false);
            channel.enableVibration(false);
            channel.setSound(null, null);
            nm.createNotificationChannel(channel);
        }
    }

    public static Notification buildNotification(
            Context context,
            String subjectName,
            long elapsedMs,
            boolean isFast
    ) {
        ensureChannel(context);

        Intent openIntent = new Intent(context, MainActivity.class);
        openIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            flags |= PendingIntent.FLAG_IMMUTABLE;
        }
        PendingIntent contentIntent = PendingIntent.getActivity(context, 0, openIntent, flags);

        long safeElapsedMs = Math.max(0L, elapsedMs);
        long baseWhen = System.currentTimeMillis() - safeElapsedMs;
        String title = (subjectName != null && !subjectName.trim().isEmpty())
                ? subjectName.trim() + " 공부 중"
                : "공부 타이머 실행 중";
        String body = isFast ? "타이머 실행 중 (100배속) · 탭하여 열기" : "백그라운드에서 시간 측정 중 · 탭하여 열기";

        return new NotificationCompat.Builder(context, CHANNEL_ID)
                .setSmallIcon(R.drawable.ic_stat_timer)
                .setContentTitle(title)
                .setContentText(body)
                .setWhen(baseWhen)
                .setUsesChronometer(true)
                .setShowWhen(true)
                .setOngoing(true)
                .setOnlyAlertOnce(true)
                .setSilent(true)
                .setCategory(NotificationCompat.CATEGORY_STOPWATCH)
                .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                .setPriority(NotificationCompat.PRIORITY_LOW)
                .setContentIntent(contentIntent)
                .build();
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent != null && ACTION_STOP.equals(intent.getAction())) {
            stopForegroundCompat();
            stopSelf();
            return START_NOT_STICKY;
        }

        String subjectName = intent != null ? intent.getStringExtra(EXTRA_SUBJECT_NAME) : "공부";
        long elapsedMs = intent != null ? intent.getLongExtra(EXTRA_ELAPSED_MS, 0L) : 0L;
        boolean isFast = intent != null && intent.getBooleanExtra(EXTRA_IS_FAST, false);

        Notification notification = buildNotification(this, subjectName, elapsedMs, isFast);
        int type = Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE
                ? ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE
                : 0;
        ServiceCompat.startForeground(this, NOTIFICATION_ID, notification, type);
        return START_NOT_STICKY;
    }

    private void stopForegroundCompat() {
        ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE);
    }

    @Override
    public void onDestroy() {
        stopForegroundCompat();
        super.onDestroy();
    }

    @Nullable
    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
