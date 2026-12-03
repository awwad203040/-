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

            Handler mainHandler = new Handler(Looper.getMainLooper());

            if (accelerometer != null) {
                // Use SENSOR_DELAY_UI (~50ms) with explicit main Looper for instant, reliable flip detection
                sensorManager.registerListener(this, accelerometer, SensorManager.SENSOR_DELAY_UI, mainHandler);
                isListening = true;
                Log.i(TAG, "FlipToMute accelerometer registered successfully with UI delay.");
            }

            if (proximitySensor != null) {
                sensorManager.registerListener(this, proximitySensor, SensorManager.SENSOR_DELAY_UI, mainHandler);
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
            // Sensor is near if distance is less than 3cm or strictly less than maxRange when maxRange is small
            isProximityNear = (distance < 3.0f) || (maxRange > 0 && maxRange <= 5.0f && distance < maxRange / 2.0f);
            return;
        }

        if (event.sensor.getType() == Sensor.TYPE_ACCELEROMETER) {
            float x = event.values[0];
            float y = event.values[1];
            float z = event.values[2];

            // In Android: Z points straight out from the screen.
            // Face UP: z ≈ +9.8 m/s²
            // Face DOWN: z ≈ -9.8 m/s²
            // Phone is face down when Z is negative, dominant over X & Y, and z < -5.5 m/s² (or z < -4.5 with proximity covered)
            boolean isFaceDownDominant = (z < -5.5f && Math.abs(z) > Math.abs(x) && Math.abs(z) > Math.abs(y));
            boolean isProximityFaceDown = (z < -4.5f && isProximityNear);
            boolean isCurrentlyFaceDown = isFaceDownDominant || isProximityFaceDown;

            // Allow flip trigger if:
            // 1. Phone was observed face up or tilted/moved (z > -2.5 or horizontal movement), OR
            // 2. At least 800ms have elapsed since Adhan started
            long timeElapsed = System.currentTimeMillis() - startTime;
            if (z > -2.5f || Math.abs(x) > 4.0f || Math.abs(y) > 4.0f || timeElapsed > 800L) {
                wasFaceUpOrMoved = true;
            }

            if (wasFaceUpOrMoved && isCurrentlyFaceDown) {
                faceDownConsecutiveCount++;
                // Trigger when confirmed face down for 2 rapid samples (~100ms) or 1 sample with proximity near
                if (faceDownConsecutiveCount >= 2 || (isProximityNear && faceDownConsecutiveCount >= 1)) {
                    isTriggered = true;
                    Log.i(TAG, "Device flipped face down detected! Triggering Adhan stop immediately.");
                    triggerMute();
                }
            } else if (!isCurrentlyFaceDown) {
                faceDownConsecutiveCount = 0;
            }
        }
    }

    private void triggerMute() {
        // Execute mute action IMMEDIATELY without delay
        Runnable action = onFlipAction;
        stop(); // Unregister sensors immediately to prevent further callbacks

        if (action != null) {
            try {
                action.run();
            } catch (Exception e) {
                Log.e(TAG, "Error running onFlipAction: " + e.getMessage());
            }
        }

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
                } else if ("fr".equals(lang)) {
                    msg = "Adhan coupé en retournant le téléphone 📱";
                }
                Toast.makeText(context, msg, Toast.LENGTH_SHORT).show();
            } catch (Exception ignored) {}
        });
    }

    @Override
    public void onAccuracyChanged(Sensor sensor, int accuracy) {}
}
