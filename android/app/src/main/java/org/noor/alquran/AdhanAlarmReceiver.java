package org.noor.alquran;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.ContentResolver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.res.AssetFileDescriptor;
import android.graphics.Color;
import android.media.AudioAttributes;
import android.media.MediaPlayer;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.util.Log;
import androidx.core.app.NotificationCompat;

import java.util.Calendar;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * Native Adhan / Azan Alarm Receiver for Noor AlQuran.
 * Guarantees Azan audio playback and notification at exact prayer times:
 * 1. App completely closed / removed from recents
 * 2. Device in deep sleep / Doze mode
 * 3. Exact minute scheduling via AlarmClockInfo
 */
public class AdhanAlarmReceiver extends BroadcastReceiver {
    private static final String TAG = "AdhanAlarmReceiver";
    public static final String PREFS_NAME = "noor_adhan_prefs";
    public static final String ACTION_ADHAN_ALARM = "org.noor.alquran.ADHAN_ALARM";
    public static final String ACTION_STOP_ADHAN = "org.noor.alquran.STOP_ADHAN";
    public static final String ACTION_FAJR_TATHWEEB = "org.noor.alquran.FAJR_TATHWEEB";
    public static final String CHANNEL_FALLBACK_ID = "noor_adhan_direct_v1";
    public static final int NOTIFICATION_FALLBACK_ID = 8882;

    public static final int REQ_FAJR = 2001;
    public static final int REQ_DHUHR = 2002;
    public static final int REQ_ASR = 2003;
    public static final int REQ_MAGHRIB = 2004;
    public static final int REQ_ISHA = 2005;
    public static final int REQ_FAJR_TATHWEEB = 2006;

    private static MediaPlayer activePlayer = null;
    private static PowerManager.WakeLock activeCpuLock = null;
    private static PowerManager.WakeLock activeScreenLock = null;

    @Override
    public void onReceive(Context context, Intent intent) {
        String action = intent != null ? intent.getAction() : null;
        Log.i(TAG, "onReceive triggered with action: " + action);

        // Handle Stop Action
        if (ACTION_STOP_ADHAN.equals(action)) {
            stopCurrentAdhan(context);
            return;
        }

        // Handle Restore Ringer Action after 20 minutes of prayer
        if (PrayerFlashSilentHelper.ACTION_RESTORE_RINGER.equals(action)) {
            Log.i(TAG, "Restoring ringer mode after prayer silent duration.");
            PrayerFlashSilentHelper.restoreRingerMode(context);
            return;
        }

        // On reboot or app update, reschedule all prayer alarms
        if (Intent.ACTION_BOOT_COMPLETED.equals(action) || "android.intent.action.MY_PACKAGE_REPLACED".equals(action)) {
            Log.i(TAG, "Device booted or package replaced, rescheduling Adhan alarms.");
            rescheduleFromPrefs(context);
            PrayerNotificationReceiver.startPerpetualPrayerNotification(context);
            return;
        }

        // Handle 15-Minute Pre-Fajr Tathweeb Action ("الصلاة خير من النوم" - الشيخ محمد الجازي)
        if (ACTION_FAJR_TATHWEEB.equals(action)) {
            SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            boolean tathweebEnabled = prefs.getBoolean("fajr_tathweeb_enabled", true);
            String fajr = prefs.getString("time_fajr", null);
            String cityName = prefs.getString("city_name", "الهفوف");

            // Reschedule for next day
            if (fajr != null) {
                scheduleFajrTathweebAlarm(context, fajr, cityName);
            }

            if (!tathweebEnabled) {
                Log.i(TAG, "Fajr Tathweeb disabled in prefs, skipping.");
                return;
            }

            Log.i(TAG, "Triggering Fajr Tathweeb (الصلاة خير من النوم - الشيخ محمد الجازي)");
            Intent serviceIntent = new Intent(context, NoorAudioService.class);
            serviceIntent.setAction(NoorAudioService.ACTION_PLAY_TATHWEEB);
            serviceIntent.putExtra("city_name", cityName);

            boolean started = false;
            try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    context.startForegroundService(serviceIntent);
                } else {
                    context.startService(serviceIntent);
                }
                started = true;
            } catch (Exception e) {
                Log.w(TAG, "Could not start Foreground Service for Tathweeb: " + e.getMessage() + ". Using direct playback fallback.");
            }

            if (!started) {
                playTathweebDirectFallback(context, cityName);
            }
            return;
        }

        if (!ACTION_ADHAN_ALARM.equals(action)) return;

        final String prayerKey = intent.getStringExtra("prayer_key");
        final String prayerName = intent.getStringExtra("prayer_name");
        String cityParam = intent.getStringExtra("city_name");
        final String cityName = (cityParam != null && !cityParam.trim().isEmpty() && !cityParam.equals("موقعك")) ? cityParam : "الهفوف";
        String prayerTime12 = intent.getStringExtra("prayer_time12");
        String hijriDate = intent.getStringExtra("hijri_date");

        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);

        if (prayerTime12 == null || prayerTime12.isEmpty()) {
            prayerTime12 = prefs.getString("time12_" + prayerKey, null);
            if (prayerTime12 == null) {
                prayerTime12 = PrayerNotificationHelper.formatTime12(prefs.getString("time_" + prayerKey, "00:00"));
            }
        }
        if (hijriDate == null || hijriDate.isEmpty()) {
            hijriDate = prefs.getString("hijri_date", null);
            if (hijriDate == null) {
                hijriDate = PrayerNotificationHelper.getHijriDateArabic(context);
            }
        }

        // 1. Guaranteed rescheduling first so the chain is never interrupted
        rescheduleSinglePrayerNextDay(context, prayerKey, prayerName, cityName, prayerTime12, hijriDate);

        boolean masterEnabled = prefs.getBoolean("adhan_master_enabled", true);
        boolean prayerEnabled = prefs.getBoolean("adhan_" + prayerKey, true);

        if (!masterEnabled || !prayerEnabled) {
            Log.i(TAG, "Adhan for " + prayerKey + " is disabled, skipping playback.");
            return;
        }

        // 2. Try starting NoorAudioService (Foreground Service).
        Intent serviceIntent = new Intent(context, NoorAudioService.class);
        serviceIntent.setAction(NoorAudioService.ACTION_PLAY_ADHAN);
        serviceIntent.putExtra("prayer_key", prayerKey);
        serviceIntent.putExtra("prayer_name", prayerName);
        serviceIntent.putExtra("city_name", cityName);
        serviceIntent.putExtra("prayer_time12", prayerTime12);
        serviceIntent.putExtra("hijri_date", hijriDate);

        boolean startedService = false;
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                context.startForegroundService(serviceIntent);
            } else {
                context.startService(serviceIntent);
            }
            startedService = true;
        } catch (Exception e) {
            Log.w(TAG, "Could not start Foreground Service from background: " + e.getMessage() + ". Using direct playback fallback.");
        }

        if (!startedService) {
            playAdhanDirectFallback(context, prayerKey, prayerName, cityName, prayerTime12, hijriDate);
        }
    }

    private void playAdhanDirectFallback(Context context, String prayerKey, String prayerName, String cityName, String prayerTime12, String hijriDate) {
        PowerManager pm = (PowerManager) context.getSystemService(Context.POWER_SERVICE);
        if (pm != null) {
            try {
                if (activeCpuLock != null && activeCpuLock.isHeld()) activeCpuLock.release();
                activeCpuLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "NoorAlQuran:AdhanDirectFallbackCpuLock");
                activeCpuLock.acquire(300000L); // 300s safety timeout (adhan is 246s)
            } catch (Exception ignored) {}

            // Screen bright wake lock removed per user request to prevent screen flash during Adhan
        }

        final PendingResult pendingResult = goAsync();
        final AtomicBoolean finished = new AtomicBoolean(false);
        final PrayerFlipToMuteHelper fallbackFlip = new PrayerFlipToMuteHelper();
        boolean isTestInit = "test".equals(prayerKey) || (prayerName != null && prayerName.contains("تجربة"));

        Runnable cleanup = () -> {
            if (finished.compareAndSet(false, true)) {
                try {
                    fallbackFlip.stop();
                } catch (Exception ignored) {}
                try {
                    PrayerFlashSilentHelper.stopCameraTorch(context);
                } catch (Exception ignored) {}
                try {
                    stopActivePlayer();
                } catch (Exception ignored) {}
                try {
                    if (activeCpuLock != null && activeCpuLock.isHeld()) {
                        activeCpuLock.release();
                        activeCpuLock = null;
                    }
                } catch (Exception ignored) {}
                try {
                    if (activeScreenLock != null && activeScreenLock.isHeld()) {
                        activeScreenLock.release();
                        activeScreenLock = null;
                    }
                } catch (Exception ignored) {}
                try {
                    pendingResult.finish();
                } catch (Exception ignored) {}
            }
        };

        new Handler(Looper.getMainLooper()).postDelayed(cleanup, 240000L); // 240s watchdog timeout (adhan audio is 223s)

        boolean isTest = isTestInit;
        try {
            // Ensure camera torch is completely turned off
            PrayerFlashSilentHelper.stopCameraTorch(context);

            // Start FlipToMute for direct fallback playback
            fallbackFlip.start(context, () -> {
                Log.i(TAG, "Direct fallback Adhan stopped via FlipToMute (قلب الهاتف على الشاشة)!");
                if (!isTest) {
                    PrayerFlashSilentHelper.setSilentModeForPrayer(context, 20);
                }
                stopActivePlayer();
                cleanup.run();
            });

            showAdhanHeadsUpNotification(context, prayerName, cityName, prayerTime12, hijriDate);

            int soundResId = context.getResources().getIdentifier("adhan", "raw", context.getPackageName());
            if (soundResId == 0) {
                cleanup.run();
                return;
            }

            android.media.AudioManager audioManager = (android.media.AudioManager) context.getSystemService(Context.AUDIO_SERVICE);
            AudioAttributes attrs = new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_MEDIA)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                    .build();

            if (audioManager != null) {
                try {
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                        android.media.AudioFocusRequest afr = new android.media.AudioFocusRequest.Builder(android.media.AudioManager.AUDIOFOCUS_GAIN)
                                .setAudioAttributes(attrs)
                                .build();
                        audioManager.requestAudioFocus(afr);
                    } else {
                        audioManager.requestAudioFocus(null, android.media.AudioManager.STREAM_MUSIC, android.media.AudioManager.AUDIOFOCUS_GAIN);
                    }
                } catch (Exception ignored) {}
            }

            MediaPlayer player = new MediaPlayer();
            player.setAudioAttributes(attrs);
            player.setWakeMode(context, PowerManager.PARTIAL_WAKE_LOCK);

            AssetFileDescriptor afd = context.getResources().openRawResourceFd(soundResId);
            if (afd != null) {
                player.setDataSource(afd.getFileDescriptor(), afd.getStartOffset(), afd.getLength());
                afd.close();
            } else {
                Uri uri = Uri.parse(ContentResolver.SCHEME_ANDROID_RESOURCE + "://" + context.getPackageName() + "/" + soundResId);
                player.setDataSource(context, uri);
            }

            player.setVolume(1.0f, 1.0f);
            player.setOnCompletionListener(mp -> {
                if (!isTest) {
                    PrayerFlashSilentHelper.setSilentModeForPrayer(context, 20);
                }
                stopActivePlayer();
                cleanup.run();
            });
            player.setOnErrorListener((mp, what, extra) -> {
                stopActivePlayer();
                cleanup.run();
                return true;
            });
            player.prepare();
            player.start();
            activePlayer = player;
            Log.i(TAG, "Direct Adhan audio playback started successfully with wake lock and audio focus.");
        } catch (Exception e) {
            Log.e(TAG, "Direct Adhan playback error: " + e.getMessage(), e);
            stopActivePlayer();
            cleanup.run();
        }
    }

    private void playTathweebDirectFallback(Context context, String cityName) {
        PowerManager pm = (PowerManager) context.getSystemService(Context.POWER_SERVICE);
        if (pm != null) {
            try {
                if (activeCpuLock != null && activeCpuLock.isHeld()) activeCpuLock.release();
                activeCpuLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "NoorAlQuran:TathweebDirectFallbackCpuLock");
                activeCpuLock.acquire(60000L); // 60s
            } catch (Exception ignored) {}
        }

        Notification notification = PrayerNotificationHelper.buildTathweebNotification(context, cityName);
        NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) {
            nm.notify(NOTIFICATION_FALLBACK_ID + 2, notification);
        }

        try {
            int soundResId = context.getResources().getIdentifier("fajr_tathweeb", "raw", context.getPackageName());
            if (soundResId == 0) return;

            stopActivePlayer();

            MediaPlayer player = new MediaPlayer();
            AudioAttributes attrs = new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_ALARM)
                    .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
                    .build();
            player.setAudioAttributes(attrs);

            AssetFileDescriptor afd = context.getResources().openRawResourceFd(soundResId);
            if (afd != null) {
                player.setDataSource(afd.getFileDescriptor(), afd.getStartOffset(), afd.getLength());
                afd.close();
            } else {
                Uri uri = Uri.parse(ContentResolver.SCHEME_ANDROID_RESOURCE + "://" + context.getPackageName() + "/" + soundResId);
                player.setDataSource(context, uri);
            }

            player.setVolume(1.0f, 1.0f);
            player.prepare();
            player.start();
            activePlayer = player;

            player.setOnCompletionListener(mp -> {
                try {
                    mp.release();
                    if (activePlayer == mp) activePlayer = null;
                    if (activeCpuLock != null && activeCpuLock.isHeld()) activeCpuLock.release();
                } catch (Exception ignored) {}
            });
        } catch (Exception e) {
            Log.e(TAG, "Error in playTathweebDirectFallback: " + e.getMessage());
        }
    }

    private static synchronized void stopActivePlayer() {
        try {
            if (activePlayer != null) {
                if (activePlayer.isPlaying()) {
                    activePlayer.stop();
                }
                activePlayer.reset();
                activePlayer.release();
                activePlayer = null;
            }
        } catch (Exception ignored) {}
    }

    private void showAdhanHeadsUpNotification(Context context, String prayerName, String cityName, String prayerTime12, String hijriDate) {
        try {
            PrayerNotificationHelper.showOngoingPrayerNotification(
                    context,
                    prayerName,
                    prayerTime12,
                    cityName,
                    hijriDate,
                    "+ 00:01",
                    true
            );
        } catch (Exception e) {
            Log.w(TAG, "Failed to display adhan notification: " + e.getMessage());
        }
    }

    public static void stopCurrentAdhan(Context context) {
        try {
            Intent stopIntent = new Intent(context, NoorAudioService.class);
            stopIntent.setAction(NoorAudioService.ACTION_STOP_AUDIO);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                context.startForegroundService(stopIntent);
            } else {
                context.startService(stopIntent);
            }
        } catch (Exception e) {
            Log.w(TAG, "Error stopping Adhan: " + e.getMessage());
        }
    }

    public static void playTestAdhan(Context context) {
        try {
            Intent serviceIntent = new Intent(context, NoorAudioService.class);
            serviceIntent.setAction(NoorAudioService.ACTION_PLAY_ADHAN);
            serviceIntent.putExtra("prayer_key", "test");
            serviceIntent.putExtra("prayer_name", "تجربة الأذان");
            serviceIntent.putExtra("city_name", "موقعك");
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                context.startForegroundService(serviceIntent);
            } else {
                context.startService(serviceIntent);
            }
        } catch (Exception e) {
            Log.e(TAG, "Error triggering test Adhan: " + e.getMessage());
        }
    }

    // Schedule All 5 Prayer Times from JavaScript/App
    public static void scheduleAllPrayers(
            Context context,
            String fajr,
            String dhuhr,
            String asr,
            String maghrib,
            String isha,
            String cityName
    ) {
        scheduleAllPrayers(context, fajr, dhuhr, asr, maghrib, isha, cityName, null, null, null, null, null, null);
    }

    public static void scheduleAllPrayers(
            Context context,
            String fajr,
            String dhuhr,
            String asr,
            String maghrib,
            String isha,
            String cityName,
            String hijriDate,
            String fajr12,
            String dhuhr12,
            String asr12,
            String maghrib12,
            String isha12
    ) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        SharedPreferences.Editor ed = prefs.edit();

        if (fajr != null) ed.putString("time_fajr", fajr);
        if (dhuhr != null) ed.putString("time_dhuhr", dhuhr);
        if (asr != null) ed.putString("time_asr", asr);
        if (maghrib != null) ed.putString("time_maghrib", maghrib);
        if (isha != null) ed.putString("time_isha", isha);
        if (cityName != null) ed.putString("city_name", cityName);

        if (hijriDate != null) ed.putString("hijri_date", hijriDate);
        if (fajr12 != null) ed.putString("time12_fajr", fajr12);
        if (dhuhr12 != null) ed.putString("time12_dhuhr", dhuhr12);
        if (asr12 != null) ed.putString("time12_asr", asr12);
        if (maghrib12 != null) ed.putString("time12_maghrib", maghrib12);
        if (isha12 != null) ed.putString("time12_isha", isha12);

        ed.apply();

        scheduleSinglePrayerAlarm(context, "fajr", "الفجر", fajr, cityName, fajr12, hijriDate, REQ_FAJR);
        scheduleSinglePrayerAlarm(context, "dhuhr", "الظهر", dhuhr, cityName, dhuhr12, hijriDate, REQ_DHUHR);
        scheduleSinglePrayerAlarm(context, "asr", "العصر", asr, cityName, asr12, hijriDate, REQ_ASR);
        scheduleSinglePrayerAlarm(context, "maghrib", "المغرب", maghrib, cityName, maghrib12, hijriDate, REQ_MAGHRIB);
        scheduleSinglePrayerAlarm(context, "isha", "العشاء", isha, cityName, isha12, hijriDate, REQ_ISHA);

        boolean tathweebEnabled = prefs.getBoolean("fajr_tathweeb_enabled", true);
        if (tathweebEnabled && fajr != null && !fajr.isEmpty()) {
            scheduleFajrTathweebAlarm(context, fajr, cityName);
        } else {
            cancelFajrTathweebAlarm(context);
        }

        PrayerNotificationReceiver.startPerpetualPrayerNotification(context);

        Log.i(TAG, "All 5 Adhan prayer alarms scheduled successfully with Salatuk prayer details.");
    }

    public static void scheduleFajrTathweebAlarm(Context context, String fajrTimeStr, String cityName) {
        if (fajrTimeStr == null || !fajrTimeStr.contains(":")) return;
        try {
            String[] parts = fajrTimeStr.split(":");
            int hour = Integer.parseInt(parts[0].trim());
            int minute = Integer.parseInt(parts[1].trim());

            Calendar now = Calendar.getInstance();
            Calendar target = Calendar.getInstance();
            target.set(Calendar.HOUR_OF_DAY, hour);
            target.set(Calendar.MINUTE, minute);
            target.set(Calendar.SECOND, 0);
            target.set(Calendar.MILLISECOND, 0);

            // 15 minutes before Fajr
            target.add(Calendar.MINUTE, -15);

            if (target.getTimeInMillis() <= now.getTimeInMillis() + 60000L) {
                target.add(Calendar.DAY_OF_YEAR, 1);
            }

            long triggerAtMillis = target.getTimeInMillis();
            AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
            if (am == null) return;

            Intent intent = new Intent(context, AdhanAlarmReceiver.class);
            intent.setAction(ACTION_FAJR_TATHWEEB);
            intent.putExtra("city_name", cityName);
            intent.putExtra("fajr_time", fajrTimeStr);

            PendingIntent pi = PendingIntent.getBroadcast(
                    context,
                    REQ_FAJR_TATHWEEB,
                    intent,
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
            );

            Intent showIntent = new Intent(context, MainActivity.class);
            PendingIntent showPi = PendingIntent.getActivity(
                    context,
                    REQ_FAJR_TATHWEEB + 500,
                    showIntent,
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
            );

            try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
                    AlarmManager.AlarmClockInfo clockInfo = new AlarmManager.AlarmClockInfo(triggerAtMillis, showPi);
                    am.setAlarmClock(clockInfo, pi);
                } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                    am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMillis, pi);
                } else {
                    am.setExact(AlarmManager.RTC_WAKEUP, triggerAtMillis, pi);
                }
                Log.i(TAG, "Scheduled Fajr Tathweeb alarm (الصلاة خير من النوم) for " + target.getTime().toString());
            } catch (SecurityException se) {
                Log.w(TAG, "Exact alarm permission restricted for Tathweeb: " + se.getMessage());
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                    am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMillis, pi);
                } else {
                    am.set(AlarmManager.RTC_WAKEUP, triggerAtMillis, pi);
                }
            }
        } catch (Exception e) {
            Log.e(TAG, "Error scheduling Fajr Tathweeb: " + e.getMessage());
        }
    }

    public static void cancelFajrTathweebAlarm(Context context) {
        try {
            AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
            if (am == null) return;
            Intent intent = new Intent(context, AdhanAlarmReceiver.class);
            intent.setAction(ACTION_FAJR_TATHWEEB);
            PendingIntent pi = PendingIntent.getBroadcast(
                    context,
                    REQ_FAJR_TATHWEEB,
                    intent,
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
            );
            am.cancel(pi);
            pi.cancel();
            Log.i(TAG, "Cancelled Fajr Tathweeb alarm.");
        } catch (Exception ignored) {}
    }

    public static void scheduleSinglePrayerAlarm(
            Context context,
            String prayerKey,
            String prayerName,
            String timeStr,
            String cityName,
            int reqCode
    ) {
        scheduleSinglePrayerAlarm(context, prayerKey, prayerName, timeStr, cityName, null, null, reqCode);
    }

    public static void scheduleSinglePrayerAlarm(
            Context context,
            String prayerKey,
            String prayerName,
            String timeStr,
            String cityName,
            String time12,
            String hijriDate,
            int reqCode
    ) {
        if (timeStr == null || !timeStr.contains(":")) return;

        try {
            String[] parts = timeStr.split(":");
            int hour = Integer.parseInt(parts[0].trim());
            int minute = Integer.parseInt(parts[1].trim());

            Calendar now = Calendar.getInstance();
            Calendar target = Calendar.getInstance();
            target.set(Calendar.HOUR_OF_DAY, hour);
            target.set(Calendar.MINUTE, minute);
            target.set(Calendar.SECOND, 0);
            target.set(Calendar.MILLISECOND, 0);

            // If time has already passed today or is within 1 minute, schedule for tomorrow
            if (target.getTimeInMillis() <= now.getTimeInMillis() + 60000L) {
                target.add(Calendar.DAY_OF_YEAR, 1);
            }

            long triggerAtMillis = target.getTimeInMillis();

            AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
            if (am == null) return;

            Intent intent = new Intent(context, AdhanAlarmReceiver.class);
            intent.setAction(ACTION_ADHAN_ALARM);
            intent.putExtra("prayer_key", prayerKey);
            intent.putExtra("prayer_name", prayerName);
            intent.putExtra("city_name", cityName);
            if (time12 != null) intent.putExtra("prayer_time12", time12);
            if (hijriDate != null) intent.putExtra("hijri_date", hijriDate);

            PendingIntent pi = PendingIntent.getBroadcast(
                    context,
                    reqCode,
                    intent,
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
            );

            Intent showIntent = new Intent(context, MainActivity.class);
            PendingIntent showPi = PendingIntent.getActivity(
                    context,
                    reqCode + 500,
                    showIntent,
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
            );

            try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
                    AlarmManager.AlarmClockInfo clockInfo = new AlarmManager.AlarmClockInfo(triggerAtMillis, showPi);
                    am.setAlarmClock(clockInfo, pi);
                } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                    am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMillis, pi);
                } else {
                    am.setExact(AlarmManager.RTC_WAKEUP, triggerAtMillis, pi);
                }
                Log.i(TAG, "Scheduled Adhan alarm clock for " + prayerKey + " at " + target.getTime().toString());
            } catch (SecurityException se) {
                Log.w(TAG, "Exact alarm permission restricted for adhan, using fallback: " + se.getMessage());
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                    am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMillis, pi);
                } else {
                    am.set(AlarmManager.RTC_WAKEUP, triggerAtMillis, pi);
                }
            }
        } catch (Exception e) {
            Log.e(TAG, "Error scheduling single prayer alarm for " + prayerKey + ": " + e.getMessage());
        }
    }

    private static void rescheduleSinglePrayerNextDay(Context context, String prayerKey, String prayerName, String cityName, String time12, String hijriDate) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        String timeStr = prefs.getString("time_" + prayerKey, null);
        if (timeStr == null) return;

        if (time12 == null) time12 = prefs.getString("time12_" + prayerKey, null);
        if (hijriDate == null) hijriDate = prefs.getString("hijri_date", null);

        int reqCode = getReqCode(prayerKey);
        scheduleSinglePrayerAlarm(context, prayerKey, prayerName, timeStr, cityName, time12, hijriDate, reqCode);
    }

    public static void rescheduleFromPrefs(Context context) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        boolean masterEnabled = prefs.getBoolean("adhan_master_enabled", true);
        if (!masterEnabled) return;

        String cityName = prefs.getString("city_name", "الهفوف");
        if (cityName.equals("موقعك")) cityName = "الهفوف";
        String fajr = prefs.getString("time_fajr", "04:45");
        String dhuhr = prefs.getString("time_dhuhr", "12:05");
        String asr = prefs.getString("time_asr", "15:25");
        String maghrib = prefs.getString("time_maghrib", "18:00");
        String isha = prefs.getString("time_isha", "19:30");
        String hijriDate = prefs.getString("hijri_date", null);
        String fajr12 = prefs.getString("time12_fajr", null);
        String dhuhr12 = prefs.getString("time12_dhuhr", null);
        String asr12 = prefs.getString("time12_asr", null);
        String maghrib12 = prefs.getString("time12_maghrib", null);
        String isha12 = prefs.getString("time12_isha", null);

        scheduleAllPrayers(context, fajr, dhuhr, asr, maghrib, isha, cityName, hijriDate, fajr12, dhuhr12, asr12, maghrib12, isha12);
    }

    public static void cancelAllAdhanAlarms(Context context) {
        try {
            AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
            if (am == null) return;

            int[] reqCodes = {REQ_FAJR, REQ_DHUHR, REQ_ASR, REQ_MAGHRIB, REQ_ISHA};
            for (int rc : reqCodes) {
                Intent intent = new Intent(context, AdhanAlarmReceiver.class);
                intent.setAction(ACTION_ADHAN_ALARM);
                PendingIntent pi = PendingIntent.getBroadcast(
                        context,
                        rc,
                        intent,
                        PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
                );
                am.cancel(pi);
            }
            cancelFajrTathweebAlarm(context);
            Log.i(TAG, "Cancelled all Adhan alarms.");
        } catch (Exception e) {
            Log.w(TAG, "Error cancelling all Adhan alarms: " + e.getMessage());
        }
    }

    private static int getReqCode(String prayerKey) {
        if ("fajr".equals(prayerKey)) return REQ_FAJR;
        if ("dhuhr".equals(prayerKey)) return REQ_DHUHR;
        if ("asr".equals(prayerKey)) return REQ_ASR;
        if ("maghrib".equals(prayerKey)) return REQ_MAGHRIB;
        if ("isha".equals(prayerKey)) return REQ_ISHA;
        return 2000;
    }
}
