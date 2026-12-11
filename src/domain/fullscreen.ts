type FullscreenElement = HTMLElement & {
  webkitRequestFullscreen?: () => Promise<void> | void;
};

type FullscreenDocument = Document & {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
  webkitFullscreenEnabled?: boolean;
};

export type WebKitFullscreenVideo = HTMLVideoElement & {
  webkitSupportsFullscreen?: boolean;
  webkitDisplayingFullscreen?: boolean;
  webkitEnterFullscreen?: () => void;
  webkitExitFullscreen?: () => void;
};

export function isDomFullscreenSupported(): boolean {
  if (typeof document === 'undefined') return false;
  const doc = document as FullscreenDocument;
  const el = document.documentElement as FullscreenElement;
  return Boolean(
    (doc.fullscreenEnabled && typeof el.requestFullscreen === 'function') ||
      (doc.webkitFullscreenEnabled && typeof el.webkitRequestFullscreen === 'function'),
  );
}

export function isVideoWebkitFullscreenSupported(videoEl?: HTMLVideoElement | null): boolean {
  if (videoEl) {
    const v = videoEl as WebKitFullscreenVideo;
    if (typeof v.webkitEnterFullscreen === 'function') {
      return v.webkitSupportsFullscreen !== false;
    }
  }
  if (typeof HTMLVideoElement !== 'undefined') {
    return (
      typeof (HTMLVideoElement.prototype as WebKitFullscreenVideo).webkitEnterFullscreen ===
      'function'
    );
  }
  return false;
}

export function isFullscreenSupported(videoEl?: HTMLVideoElement | null): boolean {
  return isDomFullscreenSupported() || isVideoWebkitFullscreenSupported(videoEl);
}

export function isFullscreenActive(videoEl?: HTMLVideoElement | null): boolean {
  if (typeof document === 'undefined') return false;
  const doc = document as FullscreenDocument;
  if (doc.fullscreenElement || doc.webkitFullscreenElement) return true;
  if (videoEl && (videoEl as WebKitFullscreenVideo).webkitDisplayingFullscreen) return true;
  return false;
}

/**
 * Enters true fullscreen hiding the phone's status/notification bar:
 * - Android Chrome & Desktop: DOM immersive fullscreen (`navigationUI: 'hide'`)
 * - iPhone Safari/PWA (when explicit `videoEl` is provided): native `webkitEnterFullscreen()`
 */
export async function enterImmersiveFullscreen(
  videoEl?: HTMLVideoElement | null,
): Promise<boolean> {
  if (typeof document === 'undefined') return false;
  if (isFullscreenActive(videoEl)) return true;

  const el = document.documentElement as FullscreenElement;
  try {
    if (typeof el.requestFullscreen === 'function') {
      await el.requestFullscreen({ navigationUI: 'hide' });
      return true;
    }
    if (typeof el.webkitRequestFullscreen === 'function') {
      await el.webkitRequestFullscreen();
      return true;
    }
  } catch {
    // Fall through to iOS video native fullscreen if provided
  }

  if (videoEl) {
    const v = videoEl as WebKitFullscreenVideo;
    try {
      if (typeof v.webkitEnterFullscreen === 'function') {
        v.webkitEnterFullscreen();
        return true;
      }
    } catch {
      // Ignore if video is not ready yet
    }
  }
  return false;
}

export async function exitImmersiveFullscreen(videoEl?: HTMLVideoElement | null): Promise<void> {
  if (typeof document === 'undefined') return;
  const doc = document as FullscreenDocument;
  try {
    if (doc.fullscreenElement && typeof doc.exitFullscreen === 'function') {
      await doc.exitFullscreen();
    } else if (doc.webkitFullscreenElement && typeof doc.webkitExitFullscreen === 'function') {
      await doc.webkitExitFullscreen();
    } else if (videoEl) {
      const v = videoEl as WebKitFullscreenVideo;
      if (v.webkitDisplayingFullscreen && typeof v.webkitExitFullscreen === 'function') {
        v.webkitExitFullscreen();
      }
    }
  } catch {
    // ignore
  }
}
