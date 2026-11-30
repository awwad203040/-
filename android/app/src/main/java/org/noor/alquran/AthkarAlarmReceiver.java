package org.noor.alquran;

import android.app.AlarmManager;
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
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.media.MediaPlayer;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.util.Log;
import androidx.core.app.NotificationCompat;
import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * High-reliability Native Alarm Receiver for Noor AlQuran Athkar.
 * Guarantees voice playback and notifications even when:
 * 1. App is completely closed / swiped away from Recents
 * 2. Device is in deep sleep / Doze mode
 * 3. Screen is locked
 * 4. Device has rebooted (BOOT_COMPLETED)
 */
public class AthkarAlarmReceiver extends BroadcastReceiver {
    private static final String TAG = "AthkarAlarmReceiver";
    public static final String PREFS_NAME = "noor_athkar_prefs";
    public static final String ACTION_ATHKAR_ALARM = "org.noor.alquran.ATHKAR_ALARM";
    public static final String CHANNEL_ID = "noor_athkar_v18_single_voice";
    public static final int NOTIFICATION_ID = 777;
    public static final int ALARM_REQ_CODE = 1001;

    private static MediaPlayer activePlayer = null;
    private static PowerManager.WakeLock activeCpuLock = null;
    private static PowerManager.WakeLock activeScreenLock = null;

    public static class ThikrItem {
        public String id;
        public String sound;
        public String title;
        public String body;

        public ThikrItem(String id, String sound, String title, String body) {
            this.id = id;
            this.sound = sound;
            this.title = title;
            this.body = body;
        }
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        String action = intent != null ? intent.getAction() : null;
        Log.i(TAG, "onReceive triggered with action: " + action);

        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        boolean enabled = prefs.getBoolean("enabled", true);
        int intervalMinutes = prefs.getInt("interval_minutes", 10);
        if (intervalMinutes <= 0) intervalMinutes = 10;

        // 1. ALWAYS re-arm the next alarm in the chain first to ensure continuity
        if (enabled) {
            scheduleNextAlarm(context, intervalMinutes);
        }

        if (!enabled) {
            Log.i(TAG, "Athkar is disabled by user, skipping.");
            return;
        }

        // On reboot or app update, next alarm is already rescheduled above
        if (Intent.ACTION_BOOT_COMPLETED.equals(action) || "android.intent.action.MY_PACKAGE_REPLACED".equals(action)) {
            Log.i(TAG, "Device booted or package replaced, Athkar alarm re-armed.");
            return;
        }

        // 2. WAKE UP DEVICE FROM SLEEP MODE: Turn screen on & keep CPU running!
        PowerManager pm = (PowerManager) context.getSystemService(Context.POWER_SERVICE);
        if (pm != null) {
            try {
                if (activeCpuLock != null && activeCpuLock.isHeld()) {
                    activeCpuLock.release();
                }
                activeCpuLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "NoorAlQuran:AthkarCpuLock");
                activeCpuLock.acquire(20000L); // 20s safety timeout
            } catch (Exception ignored) {}

            try {
                if (activeScreenLock != null && activeScreenLock.isHeld()) {
                    activeScreenLock.release();
                }
                // ACQUIRE_CAUSES_WAKEUP turns on the screen over lock screen so OEM power manager unfreezes process!
                activeScreenLock = pm.newWakeLock(
                        PowerManager.SCREEN_BRIGHT_WAKE_LOCK | PowerManager.ACQUIRE_CAUSES_WAKEUP | PowerManager.ON_AFTER_RELEASE,
                        "NoorAlQuran:AthkarScreenWakeLock"
                );
                activeScreenLock.acquire(7000L); // Keep screen lit for 7 seconds during thikr
            } catch (Exception ignored) {}
        }

        final PendingResult pendingResult = goAsync();
        final AtomicBoolean finished = new AtomicBoolean(false);

        Runnable cleanup = () -> {
            if (finished.compareAndSet(false, true)) {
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

        // Safety watchdog: ensure receiver cleans up within 15 seconds
        new Handler(Looper.getMainLooper()).postDelayed(cleanup, 15000L);

        try {
            List<ThikrItem> items = loadThikrItems(prefs);
            if (items.isEmpty()) {
                items = getDefaultThikrItems();
            }

            int currentIndex = prefs.getInt("current_index", 0);
            ThikrItem currentItem = items.get(Math.abs(currentIndex) % items.size());

            // Advance index for next time
            prefs.edit().putInt("current_index", (currentIndex + 1) % items.size()).apply();

            float volume = prefs.getFloat("volume", 0.95f);
            if (volume <= 0.05f) volume = 0.95f;

            // Clean sound resource name
            String soundName = currentItem.sound;
            if (soundName != null) {
                if (soundName.contains("/")) soundName = soundName.substring(soundName.lastIndexOf('/') + 1);
                if (soundName.contains(".")) soundName = soundName.substring(0, soundName.lastIndexOf('.'));
            } else {
                soundName = "tasbeeh_azeem";
            }

            int soundResId = context.getResources().getIdentifier(soundName, "raw", context.getPackageName());
            if (soundResId == 0) {
                soundResId = context.getResources().getIdentifier("tasbeeh_azeem", "raw", context.getPackageName());
            }

            // A. Post high-priority Heads-up Notification over lockscreen
            showHeadsUpNotification(context, currentItem);

            // B. Play authentic voice audio directly using USAGE_ALARM stream with WakeMode & AudioFocus
            if (soundResId != 0) {
                playDirectAudio(context, soundResId, volume, cleanup);
            } else {
                cleanup.run();
            }

        } catch (Exception e) {
            Log.e(TAG, "Error executing Athkar in receiver: " + e.getMessage(), e);
            cleanup.run();
        }
    }

    private void showHeadsUpNotification(Context context, ThikrItem item) {
        try {
            NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm == null) return;

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                NotificationChannel channel = nm.getNotificationChannel(CHANNEL_ID);
                if (channel == null) {
                    channel = new NotificationChannel(
                            CHANNEL_ID,
                            "أذكار أنيس المحراب الصوتية",
                            NotificationManager.IMPORTANCE_HIGH
                    );
                    channel.setDescription("تنبيهات الأذكار والتسبيحات الدورية مع إيقاظ شاشة القفل");
                    channel.enableLights(true);
                    channel.setLightColor(Color.parseColor("#C8A85B"));
                    channel.enableVibration(true);
                    channel.setVibrationPattern(new long[]{0, 300, 150, 300});
                    channel.setLockscreenVisibility(NotificationCompat.VISIBILITY_PUBLIC);
                    channel.setBypassDnd(true);
                    channel.setSound(null, null); // Handled by active MediaPlayer with USAGE_ALARM
                    nm.createNotificationChannel(channel);
                }
            }

            Intent launchIntent = new Intent(context, MainActivity.class);
            launchIntent.setFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
            PendingIntent contentIntent = PendingIntent.getActivity(
                    context,
                    0,
                    launchIntent,
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
            );

            NotificationCompat.Builder builder = new NotificationCompat.Builder(context, CHANNEL_ID)
                    .setSmallIcon(R.mipmap.ic_launcher)
                    .setContentTitle("أنيس المحراب 📿 • " + (item.title != null ? item.title : "ذكر"))
                    .setContentText(item.body != null ? item.body : "")
                    .setStyle(new NotificationCompat.BigTextStyle().bigText(item.body != null ? item.body : ""))
                    .setColor(Color.parseColor("#C8A85B"))
                    .setContentIntent(contentIntent)
                    .setFullScreenIntent(contentIntent, true)
                    .setAutoCancel(true)
                    .setSound(null)
                    .setPriority(NotificationCompat.PRIORITY_MAX)
                    .setCategory(NotificationCompat.CATEGORY_REMINDER)
                    .setVisibility(NotificationCompat.VISIBILITY_PUBLIC);

            nm.notify(NOTIFICATION_ID, builder.build());
        } catch (Exception e) {
            Log.w(TAG, "Failed to display notification: " + e.getMessage());
        }
    }

    private synchronized void playDirectAudio(Context context, int soundResId, float volume, Runnable onDone) {
        stopActivePlayer();

        // 1. Request AudioFocus so audio hardware amplifier wakes up in sleep mode
        AudioManager audioManager = (AudioManager) context.getSystemService(Context.AUDIO_SERVICE);
        AudioFocusRequest focusRequest = null;
        AudioAttributes attrs = new AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_MEDIA)
                .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                .build();

        if (audioManager != null) {
            try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    focusRequest = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK)
                            .setAudioAttributes(attrs)
                            .build();
                    audioManager.requestAudioFocus(focusRequest);
                } else {
                    audioManager.requestAudioFocus(null, AudioManager.STREAM_MUSIC, AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK);
                }
            } catch (Exception ignored) {}
        }

        final AudioFocusRequest finalFocusRequest = focusRequest;

        try {
            MediaPlayer player = new MediaPlayer();
            player.setAudioAttributes(attrs);
            // CRITICAL FOR SLEEP MODE: prevents CPU suspension during playback
            player.setWakeMode(context, PowerManager.PARTIAL_WAKE_LOCK);

            AssetFileDescriptor afd = context.getResources().openRawResourceFd(soundResId);
            if (afd != null) {
                player.setDataSource(afd.getFileDescriptor(), afd.getStartOffset(), afd.getLength());
                afd.close();
            } else {
                Uri uri = Uri.parse(ContentResolver.SCHEME_ANDROID_RESOURCE + "://" + context.getPackageName() + "/" + soundResId);
                player.setDataSource(context, uri);
            }

            player.setVolume(volume, volume);

            player.setOnCompletionListener(mp -> {
                abandonFocusQuietly(audioManager, finalFocusRequest);
                stopActivePlayer();
                onDone.run();
            });

            player.setOnErrorListener((mp, what, extra) -> {
                Log.w(TAG, "MediaPlayer error: " + what + ", " + extra);
                abandonFocusQuietly(audioManager, finalFocusRequest);
                stopActivePlayer();
                onDone.run();
                return true;
            });

            player.prepare();
            player.start();
            activePlayer = player;
            Log.i(TAG, "Athkar audio direct playback started successfully with static player, wake mode, and USAGE_MEDIA (music stream).");
        } catch (Exception e) {
            Log.e(TAG, "Failed to play athkar audio directly: " + e.getMessage(), e);
            abandonFocusQuietly(audioManager, finalFocusRequest);
            stopActivePlayer();
            onDone.run();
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

    private static void abandonFocusQuietly(AudioManager am, AudioFocusRequest fr) {
        try {
            if (am != null) {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && fr != null) {
                    am.abandonAudioFocusRequest(fr);
                } else {
                    am.abandonAudioFocus(null);
                }
            }
        } catch (Exception ignored) {}
    }

    public static void scheduleNextAlarm(Context context, int intervalMinutes) {
        if (intervalMinutes <= 0) intervalMinutes = 10;
        long triggerAtMillis = System.currentTimeMillis() + (long) intervalMinutes * 60 * 1000L;
        scheduleAlarmAt(context, triggerAtMillis);
    }

    public static void scheduleAlarmAfterSeconds(Context context, int seconds) {
        long triggerAtMillis = System.currentTimeMillis() + (long) seconds * 1000L;
        scheduleAlarmAt(context, triggerAtMillis);
    }

    private static void scheduleAlarmAt(Context context, long triggerAtMillis) {
        AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;

        Intent intent = new Intent(context, AthkarAlarmReceiver.class);
        intent.setAction(ACTION_ATHKAR_ALARM);
        PendingIntent pi = PendingIntent.getBroadcast(
                context,
                ALARM_REQ_CODE,
                intent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        Intent showIntent = new Intent(context, MainActivity.class);
        PendingIntent showPi = PendingIntent.getActivity(
                context,
                0,
                showIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                AlarmManager.AlarmClockInfo clockInfo = new AlarmManager.AlarmClockInfo(triggerAtMillis, showPi);
                am.setAlarmClock(clockInfo, pi);
            } else {
                am.setExact(AlarmManager.RTC_WAKEUP, triggerAtMillis, pi);
            }
            Log.i(TAG, "Scheduled next Athkar alarm clock at: " + triggerAtMillis);
        } catch (SecurityException se) {
            Log.w(TAG, "Exact alarm permission restricted, using setAndAllowWhileIdle fallback: " + se.getMessage());
            try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                    am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMillis, pi);
                } else {
                    am.set(AlarmManager.RTC_WAKEUP, triggerAtMillis, pi);
                }
            } catch (Exception e) {
                Log.e(TAG, "Failed to schedule alarm fallback: " + e.getMessage());
            }
        } catch (Exception e) {
            Log.e(TAG, "Failed to schedule alarm: " + e.getMessage());
        }
    }

    public static void cancelAlarm(Context context) {
        try {
            AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
            if (am == null) return;

            Intent intent = new Intent(context, AthkarAlarmReceiver.class);
            intent.setAction(ACTION_ATHKAR_ALARM);
            PendingIntent pi = PendingIntent.getBroadcast(
                    context,
                    ALARM_REQ_CODE,
                    intent,
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
            );
            am.cancel(pi);
            Log.i(TAG, "Cancelled Athkar alarms.");
        } catch (Exception e) {
            Log.w(TAG, "Error cancelling alarm: " + e.getMessage());
        }
    }

    public static void ensureScheduledOnStartup(Context context) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        boolean enabled = prefs.getBoolean("enabled", true);
        if (enabled) {
            int intervalMinutes = prefs.getInt("interval_minutes", 10);
            scheduleNextAlarm(context, intervalMinutes);
        }
    }

    private List<ThikrItem> loadThikrItems(SharedPreferences prefs) {
        List<ThikrItem> list = new ArrayList<>();
        String json = prefs.getString("active_athkar", null);
        if (json != null && !json.trim().isEmpty()) {
            try {
                JSONArray arr = new JSONArray(json);
                for (int i = 0; i < arr.length(); i++) {
                    JSONObject obj = arr.getJSONObject(i);
                    list.add(new ThikrItem(
                            obj.optString("id"),
                            obj.optString("sound"),
                            obj.optString("title"),
                            obj.optString("body")
                    ));
                }
            } catch (Exception e) {
                Log.w(TAG, "Failed to parse active_athkar JSON: " + e.getMessage());
            }
        }
        return list;
    }

    public static List<ThikrItem> getDefaultThikrItems() {
        List<ThikrItem> list = new ArrayList<>();
        ThikrItem salawat = new ThikrItem("salawat-nabi", "salawat_nabi", "الصلاة على النبي ﷺ", "صَلِّ عَلَى النَّبِيِّ مُحَمَّد ﷺ.");

        list.add(new ThikrItem("tasbeeh-azeem", "tasbeeh_azeem", "التسبيح", "سُبْحَانَ رَبِّيَ الْعَظِيمِ وَبِحَمْدِهِ."));
        list.add(salawat);
        list.add(new ThikrItem("tawheed-1", "tawheed", "التهليل والتوحيد", "لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ، وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ."));
        list.add(salawat);
        list.add(new ThikrItem("hawqala-1", "hawqala", "الحوقلة", "لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ."));
        list.add(salawat);
        list.add(new ThikrItem("tasbeeh-quddoos", "tasbeeh_quddoos", "التسبيح والتقديس", "سُبْحَانَ الْمَلِكِ الْقُدُّوسِ."));
        list.add(salawat);
        list.add(new ThikrItem("baqiyat-1", "baqiyat", "الباقيات الصالحات", "سُبْحَانَ اللَّهِ، وَالْحَمْدُ لِلَّهِ، وَاللَّهُ أَكْبَرُ."));
        list.add(salawat);
        list.add(new ThikrItem("istighfar-custom", "istighfar", "الاستغفار", "أَسْتَغْفِرُ اللَّهَ."));
        list.add(salawat);
        return list;
    }
}
