package org.noor.alquran;

import android.content.Context;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.os.Handler;
import android.os.Looper;
import android.os.Vibrator;
import android.util.Log;
import android.widget.Toast;

/**
 * FlipToMute Detector for Adhan:
 * Allows user to mute / stop the Adhan sound by simply flipping the device face down
 * on its screen (like Salatuk app - كتم الأذان عند قلب الهاتف على الشاشة).
 *
 * Uses Accelerometer (Z-axis gravitational acceleration < -7.0 m/s²) and Proximity sensor.
 * Automatically unregisters listeners immediately once triggered to consume zero battery.
 */
public class PrayerFlipToMuteHelper implements SensorEventListener {
    private static final String TAG = "PrayerFlipToMute";

    private SensorManager sensorManager;
    private Sensor accelerometer;
    private Sensor proximitySensor;

    private Runnable onFlipAction;
    private Context context;
    private boolean isListening = false;
    private boolean isTriggered = false;

    private boolean wasFaceUpOrMoved = false;
    private long startTime = 0L;
    private int faceDownConsecutiveCount = 0;
    private boolean isProximityNear = false;

    public synchronized void start(Context ctx, Runnable onFlip) {
        if (ctx == null || onFlip == null) return;
        this.context = ctx.getApplicationContext();
        this.onFlipAction = onFlip;
        this.isTriggered = false;
        this.wasFaceUpOrMoved = false;
        this.faceDownConsecutiveCount = 0;
        this.startTime = System.currentTimeMillis();

        try {
            sensorManager = (SensorManager) context.getSystemService(Context.SENSOR_SERVICE);
            if (sensorManager == null) return;

            accelerometer = sensorManager.getDefaultSensor(Sensor.TYPE_ACCELEROMETER);
            proximitySensor = sensorManager.getDefaultSensor(Sensor.TYPE_PROXIMITY);

            if (accelerometer != null) {
                sensorManager.registerListener(this, accelerometer, SensorManager.SENSOR_DELAY_NORMAL);
                isListening = true;
                Log.i(TAG, "FlipToMute accelerometer registered successfully.");
            }

            if (proximitySensor != null) {
                sensorManager.registerListener(this, proximitySensor, SensorManager.SENSOR_DELAY_NORMAL);
            }
        } catch (Exception e) {
            Log.w(TAG, "Could not register sensors for FlipToMute: " + e.getMessage());
        }
    }

    public synchronized void stop() {
        if (!isListening) return;
        isListening = false;
        try {
            if (sensorManager != null) {
                sensorManager.unregisterListener(this);
            }
        } catch (Exception ignored) {}
        sensorManager = null;
        accelerometer = null;
        proximitySensor = null;
        onFlipAction = null;
        Log.i(TAG, "FlipToMute sensors unregistered.");
    }

    @Override
    public void onSensorChanged(SensorEvent event) {
        if (!isListening || isTriggered) return;

        if (event.sensor.getType() == Sensor.TYPE_PROXIMITY) {
            float distance = event.values[0];
            float maxRange = event.sensor.getMaximumRange();
            isProximityNear = (distance < 3.0f || distance < maxRange);
            return;
        }

        if (event.sensor.getType() == Sensor.TYPE_ACCELEROMETER) {
            float x = event.values[0];
            float y = event.values[1];
            float z = event.values[2];

            // In Android: Z points straight out from the screen.
            // Face UP: z ≈ +9.8 m/s²
            // Face DOWN (screen facing floor or surface): z ≈ -9.8 m/s²
            boolean isCurrentlyFaceDown = (z < -7.0f && Math.abs(x) < 6.5f && Math.abs(y) < 6.5f);

            // Allow flip trigger if:
            // 1. Phone was observed face up or upright (z > -4.0) after start, OR
            // 2. At least 1.2 seconds have passed since Adhan audio started
            long timeElapsed = System.currentTimeMillis() - startTime;
            if (z > -4.0f || timeElapsed > 1200L) {
                wasFaceUpOrMoved = true;
            }

            if (wasFaceUpOrMoved && isCurrentlyFaceDown) {
                faceDownConsecutiveCount++;
                // If confirmed face down for 2 samples, or face down + proximity near
                if (faceDownConsecutiveCount >= 2 || (isProximityNear && faceDownConsecutiveCount >= 1)) {
                    isTriggered = true;
                    Log.i(TAG, "Device flipped face down detected! Triggering Adhan stop.");
                    triggerMute();
                }
            } else if (!isCurrentlyFaceDown) {
                faceDownConsecutiveCount = 0;
            }
        }
    }

    private void triggerMute() {
        new Handler(Looper.getMainLooper()).post(() -> {
            try {
                // Short gentle haptic feedback
                Vibrator v = (Vibrator) context.getSystemService(Context.VIBRATOR_SERVICE);
                if (v != null) {
                    v.vibrate(120L);
                }
            } catch (Exception ignored) {}

            try {
                String lang = "ar";
                try {
                    android.content.SharedPreferences prefs = context.getSharedPreferences("NoorSilentPrefs", Context.MODE_PRIVATE);
                    lang = prefs.getString("app_language", "ar");
                } catch (Exception ignored) {}

                String msg = "تم إيقاف صوت الأذان بقلب الهاتف 📱";
                if ("en".equals(lang)) {
                    msg = "Adhan muted by flipping the phone 📱";
                } else if ("ur".equals(lang)) {
                    msg = "فون الٹنے پر اذان خاموش ہو گئی 📱";
                } else if ("tr".equals(lang)) {
                    msg = "Telefon ters çevrilerek ezan sesi durduruldu 📱";
                }
                Toast.makeText(context, msg, Toast.LENGTH_SHORT).show();
            } catch (Exception ignored) {}

            Runnable action = onFlipAction;
            stop(); // Unregister sensors immediately

            if (action != null) {
                action.run();
            }
        });
    }

    @Override
    public void onAccuracyChanged(Sensor sensor, int accuracy) {}
}
