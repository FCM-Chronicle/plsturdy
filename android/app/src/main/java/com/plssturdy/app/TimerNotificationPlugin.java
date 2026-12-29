package com.plssturdy.app;

import android.Manifest;
import android.app.Notification;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;

import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "TimerNotification")
public class TimerNotificationPlugin extends Plugin {

    private boolean canPostNotifications(Context context) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            if (ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS)
                    != PackageManager.PERMISSION_GRANTED) {
                return false;
            }
        }
        return NotificationManagerCompat.from(context).areNotificationsEnabled();
    }

    @PluginMethod
    public void show(PluginCall call) {
        Context context = getContext();
        if (context == null) {
            call.resolve(new JSObject().put("ok", false));
            return;
        }
        if (!canPostNotifications(context)) {
            call.resolve(new JSObject().put("ok", false).put("reason", "permission"));
            return;
        }

        String subjectName = call.getString("subjectName", "공부");
        double elapsedSeconds = call.getDouble("elapsedSeconds", 0.0);
        boolean isFast = Boolean.TRUE.equals(call.getBoolean("isFast", false));
        long elapsedMs = Math.max(0L, Math.round(elapsedSeconds * 1000.0));

        Intent intent = new Intent(context, StudyTimerService.class);
        intent.setAction(StudyTimerService.ACTION_START_OR_UPDATE);
        intent.putExtra(StudyTimerService.EXTRA_SUBJECT_NAME, subjectName);
        intent.putExtra(StudyTimerService.EXTRA_ELAPSED_MS, elapsedMs);
        intent.putExtra(StudyTimerService.EXTRA_IS_FAST, isFast);

        try {
            ContextCompat.startForegroundService(context, intent);
            call.resolve(new JSObject().put("ok", true).put("mode", "service"));
        } catch (Exception e) {
            // Android 12+ 백그라운드 FGS 시작 제한 시 일반 ongoing 알림으로 폴백
            try {
                Notification notification = StudyTimerService.buildNotification(
                        context,
                        subjectName,
                        elapsedMs,
                        isFast
                );
                NotificationManagerCompat.from(context).notify(
                        StudyTimerService.NOTIFICATION_ID,
                        notification
                );
                call.resolve(new JSObject().put("ok", true).put("mode", "notify"));
            } catch (SecurityException se) {
                call.resolve(new JSObject().put("ok", false).put("reason", "permission"));
            }
        }
    }

    @PluginMethod
    public void hide(PluginCall call) {
        Context context = getContext();
        if (context == null) {
            call.resolve();
            return;
        }

        try {
            Intent stopIntent = new Intent(context, StudyTimerService.class);
            context.stopService(stopIntent);
        } catch (Exception ignored) {
            // 무시
        }
        try {
            NotificationManagerCompat.from(context).cancel(StudyTimerService.NOTIFICATION_ID);
        } catch (Exception ignored) {
            // 무시
        }
        call.resolve();
    }
}
