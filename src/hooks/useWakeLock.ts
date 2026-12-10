import { useEffect, useRef } from 'react';

/**
 * Keeps the phone/laptop screen awake during an active video call using
 * the Screen Wake Lock API, re-acquiring automatically when returning from background.
 */
export function useWakeLock(active: boolean): void {
  const sentinelRef = useRef<WakeLockSentinel | null>(null);

  useEffect(() => {
    if (!active || typeof navigator === 'undefined' || !('wakeLock' in navigator)) {
      return;
    }

    let cancelled = false;

    const requestLock = async () => {
      try {
        if (document.visibilityState !== 'visible' || cancelled) return;
        sentinelRef.current = await navigator.wakeLock.request('screen');
      } catch {
        // Wake lock can fail if battery saver is active or permission denied
      }
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void requestLock();
      }
    };

    void requestLock();
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', handleVisibility);
      if (sentinelRef.current) {
        void sentinelRef.current.release().catch(() => {});
        sentinelRef.current = null;
      }
    };
  }, [active]);
}
