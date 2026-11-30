package org.noor.alquran;

import android.app.AlarmManager;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.hardware.camera2.CameraCharacteristics;
import android.hardware.camera2.CameraManager;
import android.media.AudioManager;
import android.os.Build;
import android.util.Log;

/**
 * Helper to handle:
 * 1. Camera Flashlight Strobe Alert on Adhan (Zero vibration, stops immediately on Adhan completion/cancellation)
 * 2. Automatic Phone Silent Mode for 20 minutes after Adhan, with auto-restore
 */
public class PrayerFlashSilentHelper {
    private static final String TAG = "PrayerFlashSilentHelper";
    public static final String ACTION_RESTORE_RINGER = "org.noor.alquran.ACTION_RESTORE_RINGER";
    public static final int REQ_CODE_RESTORE_RINGER = 9920;

    private static volatile boolean isFlashing = false;
    private static Thread flashThread = null;

    /**
     * Camera flashlight strobe has been stopped per user request.
     * Only the notification / logo indicator at the top of the screen operates during Adhan.
     */
    public static synchronized void startAdhanFlashlight(Context context) {
        // Disabled per user instruction: camera flash is turned off completely.
        // Only the notification logo flash indicator at the top of the screen remains active.
        stopCameraTorch(context);
    }

    /**
     * Immediately stops camera torch strobe and turns off flashlight.
     */
    public static synchronized void stopCameraTorch(Context context) {
        isFlashing = false;
        if (flashThread != null) {
            try {
                flashThread.interrupt();
            } catch (Exception ignored) {}
            flashThread = null;
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && context != null) {
            try {
                CameraManager cameraManager = (CameraManager) context.getSystemService(Context.CAMERA_SERVICE);
                if (cameraManager != null) {
                    for (String id : cameraManager.getCameraIdList()) {
                        try {
                            cameraManager.setTorchMode(id, false);
                        } catch (Exception ignored) {}
                    }
                }
            } catch (Exception ignored) {}
        }
    }

    /**
     * Legacy compat strobe for short alerts
     */
    public static void flashCameraTorch(Context context, int pulseCount, long pulseDurationMs) {
        startAdhanFlashlight(context);
    }

    /**
     * Checks if Do Not Disturb / Notification Policy Access is granted.
     */
    public static boolean isNotificationPolicyAccessGranted(Context context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M || context == null) return true;
        try {
            NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
            return nm != null && nm.isNotificationPolicyAccessGranted();
        } catch (Exception e) {
            return false;
        }
    }

    /**
     * Puts phone into silent mode for 20 minutes during Salah,
     * Strictly SILENT - NEVER VIBRATE.
     * Automatically restores original ringer mode after 20 minutes.
     */
    public static void setSilentModeForPrayer(Context context, int durationMinutes) {
        if (context == null) return;
        try {
            AudioManager am = (AudioManager) context.getSystemService(Context.AUDIO_SERVICE);
            if (am == null) return;

            android.content.SharedPreferences prefs = context.getSharedPreferences("NoorSilentPrefs", Context.MODE_PRIVATE);
            boolean alreadyActive = prefs.getBoolean("silent_is_active", false);

            int currentMode = am.getRingerMode();
            int currentRingVol = -1;
            int currentNotifVol = -1;
            try {
                currentRingVol = am.getStreamVolume(AudioManager.STREAM_RING);
                currentNotifVol = am.getStreamVolume(AudioManager.STREAM_NOTIFICATION);
            } catch (Exception ignored) {}

            // Save original settings prior to going silent.
            // If phone was already silent, ensure default restore mode is NORMAL with audible volume!
            int saveMode = (currentMode != AudioManager.RINGER_MODE_SILENT) ? currentMode : AudioManager.RINGER_MODE_NORMAL;
            int maxRing = am.getStreamMaxVolume(AudioManager.STREAM_RING);
            int maxNotif = am.getStreamMaxVolume(AudioManager.STREAM_NOTIFICATION);
            int saveRingVol = (currentRingVol > 0) ? currentRingVol : (int)(maxRing * 0.75f);
            int saveNotifVol = (currentNotifVol > 0) ? currentNotifVol : (int)(maxNotif * 0.75f);

            if (!alreadyActive) {
                prefs.edit()
                        .putInt("original_ringer_mode", saveMode)
                        .putInt("original_ring_vol", saveRingVol)
                        .putInt("original_notif_vol", saveNotifVol)
                        .putBoolean("silent_is_active", true)
                        .putLong("silent_start_time", System.currentTimeMillis())
                        .apply();
            } else {
                prefs.edit()
                        .putBoolean("silent_is_active", true)
                        .putLong("silent_start_time", System.currentTimeMillis())
                        .apply();
            }

            boolean policyGranted = isNotificationPolicyAccessGranted(context);

            try {
                if (policyGranted) {
                    am.setRingerMode(AudioManager.RINGER_MODE_SILENT);
                    Log.i(TAG, "Phone put on silent (RINGER_MODE_SILENT) for prayer for 20 minutes.");
                } else {
                    try {
                        am.setStreamVolume(AudioManager.STREAM_RING, 0, 0);
                        am.setStreamVolume(AudioManager.STREAM_NOTIFICATION, 0, 0);
                        Log.i(TAG, "Stream volumes muted for prayer.");
                    } catch (Exception ignored) {}
                }
            } catch (SecurityException se) {
                Log.w(TAG, "Notification policy access not granted: " + se.getMessage());
            }

            // Schedule restore in exactly durationMinutes (20 minutes)
            scheduleRingerRestoreAlarm(context, durationMinutes * 60 * 1000L);
        } catch (Exception e) {
            Log.e(TAG, "Failed to enable prayer silent mode: " + e.getMessage());
        }
    }

    /**
     * Watchdog check: called every minute by PrayerNotificationReceiver and on device events.
     * Guarantees that the phone NEVER stays silent past 20 minutes even if AlarmManager was delayed!
     */
    public static void checkAndAutoRestoreRinger(Context context) {
        if (context == null) return;
        try {
            android.content.SharedPreferences prefs = context.getSharedPreferences("NoorSilentPrefs", Context.MODE_PRIVATE);
            boolean isActive = prefs.getBoolean("silent_is_active", false);
            if (!isActive) return;

            long startTime = prefs.getLong("silent_start_time", 0L);
            if (startTime <= 0) {
                restoreRingerMode(context);
                return;
            }

            long elapsed = System.currentTimeMillis() - startTime;
            if (elapsed >= 20 * 60 * 1000L) { // 20 minutes elapsed!
                Log.i(TAG, "Watchdog triggered: 20 minutes have passed since Adhan silent mode. Restoring ringer now!");
                restoreRingerMode(context);
            }
        } catch (Exception ignored) {}
    }

    /**
     * Restores phone to its normal ringer mode after the 20 minutes prayer time
     * Completely turns off DND and restores audible ringer/notification volume!
     */
    public static void restoreRingerMode(Context context) {
        if (context == null) return;
        try {
            AudioManager am = (AudioManager) context.getSystemService(Context.AUDIO_SERVICE);
            if (am == null) return;

            android.content.SharedPreferences prefs = context.getSharedPreferences("NoorSilentPrefs", Context.MODE_PRIVATE);
            int originalMode = prefs.getInt("original_ringer_mode", AudioManager.RINGER_MODE_NORMAL);
            int origRingVol = prefs.getInt("original_ring_vol", -1);
            int origNotifVol = prefs.getInt("original_notif_vol", -1);

            // Mark session as ended
            prefs.edit()
                    .putBoolean("silent_is_active", false)
                    .putLong("silent_start_time", 0L)
                    .apply();

            cancelRingerRestoreAlarm(context);

            // 1. Exit Do Not Disturb (DND) completely if policy granted
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && isNotificationPolicyAccessGranted(context)) {
                try {
                    NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
                    if (nm != null) {
                        nm.setInterruptionFilter(NotificationManager.INTERRUPTION_FILTER_ALL);
                    }
                } catch (Exception e) {
                    Log.w(TAG, "Error resetting interruption filter: " + e.getMessage());
                }
            }

            // 2. Restore ringer mode to NORMAL (or original if not silent)
            int targetMode = (originalMode != AudioManager.RINGER_MODE_SILENT) ? originalMode : AudioManager.RINGER_MODE_NORMAL;
            try {
                am.setRingerMode(targetMode);
                Log.i(TAG, "Phone ringer mode successfully restored to: " + targetMode);
            } catch (Exception e) {
                Log.w(TAG, "Failed to restore ringer mode: " + e.getMessage());
            }

            // 3. Restore audible volumes (guarantee at least 70% of max volume if 0 or unknown)
            try {
                int maxRing = am.getStreamMaxVolume(AudioManager.STREAM_RING);
                int ringVol = (origRingVol > 0) ? origRingVol : (int)(maxRing * 0.75f);
                am.setStreamVolume(AudioManager.STREAM_RING, Math.max(1, ringVol), 0);

                int maxNotif = am.getStreamMaxVolume(AudioManager.STREAM_NOTIFICATION);
                int notifVol = (origNotifVol > 0) ? origNotifVol : (int)(maxNotif * 0.75f);
                am.setStreamVolume(AudioManager.STREAM_NOTIFICATION, Math.max(1, notifVol), 0);
                Log.i(TAG, "Phone stream volumes restored to audible levels (Ring: " + ringVol + ", Notif: " + notifVol + ").");
            } catch (Exception ignored) {}
        } catch (Exception ignored) {}
    }

    public static void scheduleRingerRestoreAlarm(Context context, long delayMs) {
        try {
            AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
            if (am == null) return;

            Intent intent = new Intent(context, AdhanAlarmReceiver.class);
            intent.setAction(ACTION_RESTORE_RINGER);

            PendingIntent pi = PendingIntent.getBroadcast(
                    context,
                    REQ_CODE_RESTORE_RINGER,
                    intent,
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
            );

            long triggerTime = System.currentTimeMillis() + delayMs;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerTime, pi);
            } else {
                am.setExact(AlarmManager.RTC_WAKEUP, triggerTime, pi);
            }
            Log.i(TAG, "Scheduled exact alarm to restore ringer in " + (delayMs / 60000) + " minutes.");
        } catch (Exception e) {
            Log.w(TAG, "Could not schedule exact alarm for ringer restore: " + e.getMessage());
        }
    }

    public static void cancelRingerRestoreAlarm(Context context) {
        try {
            AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
            if (am == null) return;

            Intent intent = new Intent(context, AdhanAlarmReceiver.class);
            intent.setAction(ACTION_RESTORE_RINGER);

            PendingIntent pi = PendingIntent.getBroadcast(
                    context,
                    REQ_CODE_RESTORE_RINGER,
                    intent,
                    PendingIntent.FLAG_NO_CREATE | PendingIntent.FLAG_IMMUTABLE
            );
            if (pi != null) {
                am.cancel(pi);
                pi.cancel();
            }
        } catch (Exception ignored) {}
    }
}
