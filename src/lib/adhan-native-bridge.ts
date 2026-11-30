// TypeScript Bridge to Android Native Adhan Engine
import { registerPlugin } from '@capacitor/core';

export interface AdhanNativePluginInterface {
  scheduleAdhanAlarms(options: {
    fajr: string;
    dhuhr: string;
    asr: string;
    maghrib: string;
    isha: string;
    cityName: string;
    masterEnabled: boolean;
    enabledPrayers: {
      fajr: boolean;
      dhuhr: boolean;
      asr: boolean;
      maghrib: boolean;
      isha: boolean;
    };
    fajrTathweebEnabled?: boolean;
    hijriDate?: string;
    fajr12?: string;
    dhuhr12?: string;
    asr12?: string;
    maghrib12?: string;
    isha12?: string;
  }): Promise<{ success: boolean }>;

  cancelAdhanAlarms(): Promise<{ success: boolean }>;
  playTestAdhan(): Promise<{ success: boolean }>;
  stopAdhan(): Promise<{ success: boolean }>;
  updatePrayerNotification(options: {
    prayerName: string;
    prayerTime12: string;
    cityName: string;
    hijriDate?: string;
    timerText: string;
    nextPrayerName?: string;
    nextPrayerTime12?: string;
    subText?: string;
    isAdhanAlert?: boolean;
  }): Promise<{ success: boolean }>;
  cancelPrayerNotification(): Promise<{ success: boolean }>;
  downloadAndInstallUpdate(options?: { apkUrl?: string }): Promise<{ success: boolean; method?: string }>;
  getDeviceLocation(): Promise<{
    success: boolean;
    latitude?: number;
    longitude?: number;
    accuracy?: number;
    cityName?: string;
    error?: string;
  }>;
  updateMediaNotification(options: {
    title: string;
    artist: string;
    isPlaying: boolean;
  }): Promise<{ success: boolean }>;
  dismissMediaNotification(): Promise<{ success: boolean }>;
  openBatterySettings(): Promise<{ success: boolean }>;
  openAutoStartSettings(): Promise<{ success: boolean }>;
  playTestUnlockSalawat(): Promise<{ success: boolean }>;
  startUnlockService(): Promise<{ success: boolean }>;
  getAppVersion(): Promise<{ versionCode: number; versionName: string }>;
  checkNotificationPolicyAccess(): Promise<{ granted: boolean; error?: string }>;
  openNotificationPolicySettings(): Promise<{ success: boolean }>;
  setAppLanguage(options: { language: string }): Promise<{ success: boolean }>;
}

const AdhanNative = registerPlugin<AdhanNativePluginInterface>('AdhanNative');

let webAdhanAudio: HTMLAudioElement | null = null;
let activeWebFlipCleanup: (() => void) | null = null;

function startWebFlipToMute(onFlip: () => void) {
  if (typeof window === 'undefined') return;
  if (activeWebFlipCleanup) {
    activeWebFlipCleanup();
    activeWebFlipCleanup = null;
  }

  let wasFaceUpOrMoved = false;
  const startTime = Date.now();
  let consecutiveCount = 0;

  const handleMotion = (e: DeviceMotionEvent) => {
    const acc = e.accelerationIncludingGravity;
    if (!acc || acc.z === null) return;
    const z = acc.z;
    const x = acc.x ?? 0;
    const y = acc.y ?? 0;

    const timeElapsed = Date.now() - startTime;
    if (z > -2.5 || Math.abs(x) > 4.0 || Math.abs(y) > 4.0 || timeElapsed > 800) {
      wasFaceUpOrMoved = true;
    }

    const isFaceDown = z < -5.5 && Math.abs(z) > Math.abs(x) && Math.abs(z) > Math.abs(y);

    if (wasFaceUpOrMoved && isFaceDown) {
      consecutiveCount++;
      if (consecutiveCount >= 2) {
        if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
          try {
            navigator.vibrate(120);
          } catch {}
        }
        cleanup();
        onFlip();
      }
    } else if (!isFaceDown) {
      consecutiveCount = 0;
    }
  };

  const handleOrientation = (e: DeviceOrientationEvent) => {
    const beta = e.beta; // [-180, 180]
    if (beta === null) return;
    const timeElapsed = Date.now() - startTime;
    if (Math.abs(beta) < 60 || timeElapsed > 800) {
      wasFaceUpOrMoved = true;
    }
    // Screen facing down if |beta| > 140
    if (wasFaceUpOrMoved && Math.abs(beta) > 140) {
      consecutiveCount++;
      if (consecutiveCount >= 2) {
        if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
          try {
            navigator.vibrate(120);
          } catch {}
        }
        cleanup();
        onFlip();
      }
    }
  };

  const cleanup = () => {
    window.removeEventListener('devicemotion', handleMotion);
    window.removeEventListener('deviceorientation', handleOrientation);
    if (activeWebFlipCleanup === cleanup) {
      activeWebFlipCleanup = null;
    }
  };

  window.addEventListener('devicemotion', handleMotion, { passive: true });
  window.addEventListener('deviceorientation', handleOrientation, { passive: true });
  activeWebFlipCleanup = cleanup;
}

function stopWebFlipToMute() {
  if (activeWebFlipCleanup) {
    activeWebFlipCleanup();
    activeWebFlipCleanup = null;
  }
}

export async function scheduleNativeAdhanAlarms(params: {
  fajr: string;
  dhuhr: string;
  asr: string;
  maghrib: string;
  isha: string;
  cityName: string;
  masterEnabled: boolean;
  enabledPrayers: {
    fajr: boolean;
    dhuhr: boolean;
    asr: boolean;
    maghrib: boolean;
    isha: boolean;
  };
  fajrTathweebEnabled?: boolean;
  hijriDate?: string;
  fajr12?: string;
  dhuhr12?: string;
  asr12?: string;
  maghrib12?: string;
  isha12?: string;
}) {
  try {
    return await AdhanNative.scheduleAdhanAlarms(params);
  } catch (err) {
    console.warn('Native Adhan scheduling not available in web mode, saving to localStorage:', err);
    return { success: false };
  }
}

export async function cancelNativeAdhanAlarms() {
  try {
    return await AdhanNative.cancelAdhanAlarms();
  } catch (err) {
    console.warn('Native Adhan cancel not available:', err);
    return { success: false };
  }
}

export async function playTestAdhanSound(onEnded?: () => void) {
  // Start web flip-to-mute detector in both web and native wrapper modes
  startWebFlipToMute(() => {
    stopAdhanSound();
    onEnded?.();
  });

  const wrappedOnEnded = () => {
    stopWebFlipToMute();
    onEnded?.();
  };

  try {
    const res = await AdhanNative.playTestAdhan();
    return res;
  } catch {
    // Web fallback
    if (typeof window !== 'undefined') {
      try {
        if (webAdhanAudio) {
          webAdhanAudio.pause();
          webAdhanAudio.currentTime = 0;
        }
        webAdhanAudio = new Audio('/audio/adhan.ogg?v=mohamed-jazi-trimmed-v4');
        webAdhanAudio.volume = 1.0;
        webAdhanAudio.onended = wrappedOnEnded;
        await webAdhanAudio.play();
      } catch (e) {
        console.warn('Web Adhan playback with version failed, attempting clean url:', e);
        try {
          webAdhanAudio = new Audio('/audio/adhan.ogg');
          webAdhanAudio.volume = 1.0;
          webAdhanAudio.onended = wrappedOnEnded;
          await webAdhanAudio.play();
        } catch (err2) {
          console.error('All web adhan playback attempts failed:', err2);
        }
      }
    }
    return { success: true };
  }
}

export async function stopAdhanSound() {
  stopWebFlipToMute();

  try {
    await AdhanNative.stopAdhan();
  } catch {}

  if (webAdhanAudio) {
    try {
      webAdhanAudio.pause();
      webAdhanAudio.currentTime = 0;
    } catch {}
  }
}

/**
 * Native GPS and Network Location Resolver
 * Returns device coordinates with reverse-geocoded Arabic city name
 */
export async function getNativeDeviceLocation(): Promise<{
  success: boolean;
  latitude?: number;
  longitude?: number;
  accuracy?: number;
  cityName?: string;
  error?: string;
}> {
  try {
    const res = await AdhanNative.getDeviceLocation();
    return res;
  } catch (err) {
    return { success: false, error: String(err) };
  }
}

/**
 * Updates the Salatuk-style ongoing prayer notification card on Android mobile
 */
export async function updateNativePrayerNotification(options: {
  prayerName: string;
  prayerTime12: string;
  cityName: string;
  hijriDate?: string;
  timerText: string;
  nextPrayerName?: string;
  nextPrayerTime12?: string;
  subText?: string;
  isAdhanAlert?: boolean;
}) {
  try {
    return await AdhanNative.updatePrayerNotification(options);
  } catch {
    return { success: false };
  }
}

/**
 * Cancels the ongoing prayer notification card
 */
export async function cancelNativePrayerNotification() {
  try {
    return await AdhanNative.cancelPrayerNotification();
  } catch {
    return { success: false };
  }
}

/**
 * Automatically downloads and installs the latest APK update seamlessly
 */
export async function downloadAndInstallNativeUpdate(apkUrl?: string) {
  try {
    return await AdhanNative.downloadAndInstallUpdate({ apkUrl });
  } catch {
    if (typeof window !== 'undefined') {
      window.location.href = apkUrl || 'https://awwad2030.vercel.app/Anis-AlMihrab.apk';
    }
    return { success: false };
  }
}

/**
 * Updates the native Android persistent media playback notification (MediaSession / MediaStyle)
 */
export async function updateNativeMediaNotification(options: {
  title: string;
  artist?: string;
  isPlaying: boolean;
}) {
  try {
    return await AdhanNative.updateMediaNotification({
      title: options.title,
      artist: options.artist || 'أنيس المحراب',
      isPlaying: options.isPlaying,
    });
  } catch {
    return { success: false };
  }
}

/**
 * Dismisses the native media notification
 */
export async function dismissNativeMediaNotification() {
  try {
    return await AdhanNative.dismissMediaNotification();
  } catch {
    return { success: false };
  }
}

/**
 * Open Android system battery optimization exemption settings ("غير مقيد / No restrictions")
 */
export async function openNativeBatterySettings() {
  try {
    return await AdhanNative.openBatterySettings();
  } catch {
    return { success: false };
  }
}

/**
 * Open phone OEM auto-start manager (Xiaomi, Huawei, Samsung, Oppo, Vivo, etc.)
 */
export async function openNativeAutoStartSettings() {
  try {
    return await AdhanNative.openAutoStartSettings();
  } catch {
    return { success: false };
  }
}

/**
 * Play the "صلي على النبي محمد" voice directly for testing
 */
export async function playTestNativeUnlockSalawat() {
  try {
    return await AdhanNative.playTestUnlockSalawat();
  } catch {
    // web fallback
    if (typeof window !== 'undefined') {
      try {
        const audio = new Audio('/audio/salawat_nabi.mp3');
        await audio.play();
      } catch (e) {
        console.warn('Web salawat audio fallback error:', e);
      }
    }
    return { success: false };
  }
}

/**
 * Ensures the permanent background unlock service is running
 */
export async function startNativeUnlockService() {
  try {
    return await AdhanNative.startUnlockService();
  } catch {
    return { success: false };
  }
}

/**
 * Returns the currently running native application package version
 */
export async function getNativeAppVersion(): Promise<{ versionCode: number; versionName: string } | null> {
  try {
    const res = await AdhanNative.getAppVersion();
    if (res && res.versionCode) {
      return {
        versionCode: Number(res.versionCode),
        versionName: String(res.versionName || '3.0.0'),
      };
    }
  } catch {
    // Non-native or fallback
  }
  return null;
}

/**
 * Checks if Do Not Disturb / Notification Policy Access is granted for auto silent mode
 */
export async function checkNativeNotificationPolicyAccess(): Promise<boolean> {
  try {
    const res = await AdhanNative.checkNotificationPolicyAccess();
    return Boolean(res && res.granted);
  } catch {
    return false;
  }
}

/**
 * Opens system Do Not Disturb access settings page so user can grant silent mode permission
 */
export async function openNativeNotificationPolicySettings(): Promise<boolean> {
  try {
    const res = await AdhanNative.openNotificationPolicySettings();
    return Boolean(res && res.success);
  } catch {
    return false;
  }
}

/**
 * Synchronizes the user's selected language to native Android SharedPreferences
 */
export async function syncAppLanguageToNative(language: string): Promise<boolean> {
  try {
    const res = await AdhanNative.setAppLanguage({ language });
    return Boolean(res && res.success);
  } catch {
    return false;
  }
}
