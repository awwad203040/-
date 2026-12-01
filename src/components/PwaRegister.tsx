'use client';

import { useEffect } from 'react';

/**
 * Programmatically force an update of all registered Service Workers
 */
export async function forcePwaUpdate(): Promise<boolean> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return false;
  }

  try {
    const registrations = await navigator.serviceWorker.getRegistrations();
    let updated = false;
    for (const reg of registrations) {
      if (reg.waiting) {
        reg.waiting.postMessage({ type: 'SKIP_WAITING' });
        updated = true;
      }
      await reg.update();
      updated = true;
    }
    return updated;
  } catch (err) {
    console.warn('PWA manual update check failed:', err);
    return false;
  }
}

export default function PwaRegister() {
  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
      return;
    }

    let refreshing = false;

    // When the new Service Worker takes control, silently notify listeners
    const handleControllerChange = () => {
      if (refreshing) return;
      refreshing = true;
      window.dispatchEvent(new CustomEvent('noor-pwa-updated'));
    };

    navigator.serviceWorker.addEventListener('controllerchange', handleControllerChange);

    let cleanupListeners: (() => void) | undefined;

    const registerSW = async () => {
      try {
        const registration = await navigator.serviceWorker.register('/sw.js', {
          updateViaCache: 'none',
        });

        // If a waiting worker already exists, activate it immediately
        if (registration.waiting) {
          registration.waiting.postMessage({ type: 'SKIP_WAITING' });
        }

        // Check for updates immediately on open
        registration.update().catch(() => {});

        // Listen for new worker installation
        registration.addEventListener('updatefound', () => {
          const newWorker = registration.installing;
          if (!newWorker) return;

          newWorker.addEventListener('statechange', () => {
            if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
              // A new version is available; activate immediately without user prompt
              newWorker.postMessage({ type: 'SKIP_WAITING' });
            }
          });
        });

        // Periodic update check every 10 minutes
        const intervalId = setInterval(() => {
          registration.update().catch(() => {});
        }, 10 * 60 * 1000);

        // Check for update on visibility change / focus (when user opens or returns to app)
        const handleVisibilityChange = () => {
          if (document.visibilityState === 'visible') {
            registration.update().catch(() => {});
          }
        };

        const handleFocus = () => {
          registration.update().catch(() => {});
        };

        // Check for update when coming back online
        const handleOnline = () => {
          registration.update().catch(() => {});
        };

        document.addEventListener('visibilitychange', handleVisibilityChange);
        window.addEventListener('focus', handleFocus);
        window.addEventListener('online', handleOnline);

        cleanupListeners = () => {
          clearInterval(intervalId);
          document.removeEventListener('visibilitychange', handleVisibilityChange);
          window.removeEventListener('focus', handleFocus);
          window.removeEventListener('online', handleOnline);
        };
      } catch (err) {
        console.warn('ServiceWorker registration error:', err);
      }
    };

    if (document.readyState === 'complete') {
      registerSW();
    } else {
      window.addEventListener('load', registerSW);
    }

    return () => {
      window.removeEventListener('load', registerSW);
      cleanupListeners?.();
      navigator.serviceWorker.removeEventListener('controllerchange', handleControllerChange);
    };
  }, []);

  return null;
}
