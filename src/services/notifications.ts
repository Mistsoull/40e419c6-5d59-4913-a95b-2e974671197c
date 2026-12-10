import { createClient } from '@supabase/supabase-js';
import { getAppEnv } from '../config/env';

export type NotificationStatus = 'unsupported' | 'default' | 'granted' | 'denied';

export function getNotificationStatus(): NotificationStatus {
  if (typeof window === 'undefined' || typeof Notification === 'undefined') {
    return 'unsupported';
  }
  return Notification.permission as NotificationStatus;
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

/**
 * Plays a gentle two-tone chime via Web Audio API when partner joins the room.
 */
export function playJoinChime(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const notes = [587.33, 880.0]; // D5 -> A5
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.12);
      gain.gain.setValueAtTime(0.001, now + idx * 0.12);
      gain.gain.exponentialRampToValueAtTime(0.14, now + idx * 0.12 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.12 + 0.25);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.12);
      osc.stop(now + idx * 0.12 + 0.28);
    });

    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 800);
  } catch {
    // Ignore autoplay restrictions
  }
}

/**
 * Shows an OS-level notification via the active PWA Service Worker (works reliably on
 * Android Chrome PWA, iOS 16.4+ Home Screen PWA, and Desktop).
 */
export async function showLocalOsNotification(
  title: string,
  body: string,
  tag = 'duo-call-event',
): Promise<void> {
  if (getNotificationStatus() !== 'granted') return;

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.ready;
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(title, {
          body,
          icon: `${import.meta.env.BASE_URL}icons/icon-192.png`,
          badge: `${import.meta.env.BASE_URL}icons/icon-192.png`,
          tag,
        });
        return;
      }
    }
    new Notification(title, { body, tag });
  } catch {
    // Ignore if OS suppresses notification
  }
}

/**
 * Requests browser/PWA notification permission (must be called inside a user click gesture
 * for iOS Safari Home Screen PWAs!).
 */
export async function requestNotificationPermission(): Promise<NotificationStatus> {
  if (typeof Notification === 'undefined') return 'unsupported';
  try {
    const res = await Notification.requestPermission();
    return res as NotificationStatus;
  } catch {
    return getNotificationStatus();
  }
}

/**
 * Registers a real Web Push subscription (PushManager + VAPID) into Supabase if
 * VITE_VAPID_PUBLIC_KEY is configured, enabling lock-screen notifications even when
 * the PWA is completely closed on iPhone & Android.
 */
export async function registerWebPushForRoom(
  channelKey: string,
  clientId: string,
): Promise<boolean> {
  if (getNotificationStatus() !== 'granted') return false;
  const env = getAppEnv();
  if (!env.hasSupabase || !env.vapidPublicKey) return false;
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) return false;

  try {
    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (!sub) {
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(env.vapidPublicKey),
      });
    }

    const json = sub.toJSON();
    if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) return false;

    const sb = createClient(env.supabaseUrl, env.supabaseAnonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    await sb.from('call_push_subscriptions').upsert(
      {
        endpoint: json.endpoint,
        channel_key: channelKey,
        client_id: clientId,
        p256dh: json.keys.p256dh,
        auth: json.keys.auth,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'endpoint' },
    );
    return true;
  } catch {
    // Table/VAPID not configured yet; local OS notifications still work
    return false;
  }
}

/**
 * Notifies the other user's closed PWA via Supabase Edge Function `send-call-push`
 * when someone joins the room.
 */
export async function triggerRemoteJoinPush(
  channelKey: string,
  senderClientId: string,
  title: string,
  body: string,
): Promise<void> {
  const env = getAppEnv();
  if (!env.hasSupabase || !env.vapidPublicKey) return;

  try {
    const sb = createClient(env.supabaseUrl, env.supabaseAnonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    await sb.functions.invoke('send-call-push', {
      body: {
        channelKey,
        senderClientId,
        title,
        body,
        url: window.location.href,
      },
    });
  } catch {
    // Silently ignore if Edge Function is not deployed yet
  }
}
