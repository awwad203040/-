'use client';

import { useEffect, useCallback, useRef } from 'react';
import { forcePwaUpdate } from '@/components/PwaRegister';

export const CURRENT_APP_VERSION_CODE = 27;
export const CURRENT_APP_VERSION_NAME = '3.8.0';
const CURRENT_BUILD_ID = process.env.NEXT_PUBLIC_APP_BUILD_ID || '';

interface RemoteVersionInfo {
  versionCode: number;
  versionName: string;
  buildId?: string;
  apkUrl: string;
  releaseDate?: string;
  title?: string;
  notes?: string;
}

/**
 * AutoUpdateChecker:
 * Performs silent, automatic OTA web-app updates whenever the user opens or returns to the app.
 * - NEVER downloads APK files automatically or prompts the user to download/update.
 * - Preserves 100% of user settings (localStorage), bookmarks, prayer times, Qibla, and offline Quran pages.
 */
export default function AutoUpdateChecker() {
  const isCheckingRef = useRef(false);

  const performSilentOtaRefresh = useCallback(async (remoteBuildId: string) => {
    if (typeof window === 'undefined') return;

    try {
      // Loop guard: never reload more than once per buildId within the same session
      const alreadyReloadedFor = sessionStorage.getItem('noor_ota_reloaded_build');
      if (alreadyReloadedFor === remoteBuildId) {
        return;
      }
      sessionStorage.setItem('noor_ota_reloaded_build', remoteBuildId);

      // Update Service Worker first
      await forcePwaUpdate();

      // Clear only app-shell caches so fresh HTML/JS loads, while keeping offline Quran pages & all localStorage settings intact
      if ('caches' in window) {
        try {
          const keys = await caches.keys();
          await Promise.all(
            keys
              .filter((k) => k !== 'noor-mushaf-pages-v1')
              .map((k) => caches.delete(k))
          );
        } catch {}
      }

      // Mark updated build so toast can show cleanly after reload
      try {
        localStorage.setItem('noor_last_ota_updated_build', remoteBuildId);
      } catch {}

      window.location.reload();
    } catch (err) {
      console.warn('AutoUpdateChecker silent OTA refresh warning:', err);
    }
  }, []);

  const checkForUpdates = useCallback(async () => {
    if (typeof window === 'undefined' || isCheckingRef.current) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;

    isCheckingRef.current = true;
    try {
      // Trigger Service Worker background update check
      forcePwaUpdate().catch(() => {});

      const cacheBuster = Date.now();
      let res: Response | null = null;
      try {
        res = await fetch(`/api/app-version?t=${cacheBuster}`, {
          cache: 'no-store',
          headers: { Accept: 'application/json' },
        });
      } catch {
        try {
          res = await fetch(`https://awwad2030.vercel.app/api/app-version?t=${cacheBuster}`, {
            cache: 'no-store',
            headers: { Accept: 'application/json' },
          });
        } catch {
          res = null;
        }
      }

      if (!res || !res.ok) return;
      const data = (await res.json()) as RemoteVersionInfo;
      if (!data) return;

      const remoteBuildId = data.buildId || '';
      if (remoteBuildId && CURRENT_BUILD_ID && remoteBuildId !== CURRENT_BUILD_ID) {
        await performSilentOtaRefresh(remoteBuildId);
      }
    } catch {
      // Silent fail for offline scenarios
    } finally {
      isCheckingRef.current = false;
    }
  }, [performSilentOtaRefresh]);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    // If we just reloaded after a silent OTA update, show the subtle non-blocking toast
    try {
      const updatedBuild = localStorage.getItem('noor_last_ota_updated_build');
      if (updatedBuild && CURRENT_BUILD_ID && updatedBuild === CURRENT_BUILD_ID) {
        localStorage.removeItem('noor_last_ota_updated_build');
        setTimeout(() => {
          window.dispatchEvent(new CustomEvent('noor-pwa-updated'));
        }, 600);
      }
    } catch {}

    // Initial check shortly after launch so startup UI renders immediately
    const startupTimer = setTimeout(() => {
      checkForUpdates();
    }, 1500);

    // Check automatically when returning to the app or coming back online
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        checkForUpdates();
      }
    };
    const handleFocus = () => checkForUpdates();
    const handleOnline = () => checkForUpdates();

    // Periodic silent check every 10 minutes while app stays open
    const intervalId = setInterval(() => {
      checkForUpdates();
    }, 10 * 60 * 1000);

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('focus', handleFocus);
    window.addEventListener('online', handleOnline);

    return () => {
      clearTimeout(startupTimer);
      clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('focus', handleFocus);
      window.removeEventListener('online', handleOnline);
    };
  }, [checkForUpdates]);

  // Zero popup modals or download prompts
  return null;
}
