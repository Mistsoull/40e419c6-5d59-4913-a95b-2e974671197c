import { useCallback, useEffect, useState, type RefObject } from 'react';

type WebKitVideoElement = HTMLVideoElement & {
  webkitSupportsPresentationMode?: (mode: string) => boolean;
  webkitSetPresentationMode?: (mode: string) => void;
  webkitPresentationMode?: string;
  autoPictureInPicture?: boolean;
};

interface UsePictureInPictureOptions {
  videoRef: RefObject<HTMLVideoElement | null>;
  active: boolean;
  title: string;
  onToggleMic?: () => void;
  onToggleCamera?: () => void;
  onHangup?: () => void;
}

export function usePictureInPicture({
  videoRef,
  active,
  title,
  onToggleMic,
  onToggleCamera,
  onHangup,
}: UsePictureInPictureOptions) {
  const [isInPip, setIsInPip] = useState(false);
  const [isSupported, setIsSupported] = useState(false);

  const checkSupport = useCallback((el: WebKitVideoElement | null): boolean => {
    if (!el) return false;
    const standardSupported =
      typeof document !== 'undefined' &&
      'pictureInPictureEnabled' in document &&
      document.pictureInPictureEnabled &&
      typeof el.requestPictureInPicture === 'function';
    const webkitSupported =
      typeof el.webkitSupportsPresentationMode === 'function' &&
      el.webkitSupportsPresentationMode('picture-in-picture');
    return Boolean(standardSupported || webkitSupported);
  }, []);

  const enterPip = useCallback(async () => {
    const el = videoRef.current as WebKitVideoElement | null;
    if (!el || el.readyState < 1) return false;

    try {
      if (typeof el.requestPictureInPicture === 'function' && document.pictureInPictureEnabled) {
        if (document.pictureInPictureElement !== el) {
          await el.requestPictureInPicture();
        }
        setIsInPip(true);
        return true;
      }
      if (
        typeof el.webkitSupportsPresentationMode === 'function' &&
        el.webkitSupportsPresentationMode('picture-in-picture') &&
        typeof el.webkitSetPresentationMode === 'function'
      ) {
        el.webkitSetPresentationMode('picture-in-picture');
        setIsInPip(true);
        return true;
      }
    } catch {
      // Browsers may block PiP if not triggered by user gesture or video has no frames yet
    }
    return false;
  }, [videoRef]);

  const exitPip = useCallback(async () => {
    const el = videoRef.current as WebKitVideoElement | null;
    try {
      if (document.pictureInPictureElement && typeof document.exitPictureInPicture === 'function') {
        await document.exitPictureInPicture();
      } else if (
        el &&
        el.webkitPresentationMode === 'picture-in-picture' &&
        typeof el.webkitSetPresentationMode === 'function'
      ) {
        el.webkitSetPresentationMode('inline');
      }
      setIsInPip(false);
    } catch {
      // ignore
    }
  }, [videoRef]);

  const togglePip = useCallback(async () => {
    if (isInPip) {
      await exitPip();
    } else {
      await enterPip();
    }
  }, [enterPip, exitPip, isInPip]);

  // Configure autoPictureInPicture attribute, events & MediaSession for app switching
  useEffect(() => {
    const el = videoRef.current as WebKitVideoElement | null;
    if (!el) return;

    setIsSupported(checkSupport(el));

    if (active) {
      try {
        el.autoPictureInPicture = true;
        el.setAttribute('autopictureinpicture', '');
        el.disablePictureInPicture = false;
      } catch {
        // ignore
      }
    }

    const onEnter = () => setIsInPip(true);
    const onLeave = () => setIsInPip(false);
    const onWebkitMode = () => {
      setIsInPip(el.webkitPresentationMode === 'picture-in-picture');
    };
    const onLoadedMeta = () => {
      setIsSupported(checkSupport(el));
    };

    el.addEventListener('enterpictureinpicture', onEnter);
    el.addEventListener('leavepictureinpicture', onLeave);
    el.addEventListener('webkitpresentationmodechanged', onWebkitMode);
    el.addEventListener('loadedmetadata', onLoadedMeta);

    return () => {
      el.removeEventListener('enterpictureinpicture', onEnter);
      el.removeEventListener('leavepictureinpicture', onLeave);
      el.removeEventListener('webkitpresentationmodechanged', onWebkitMode);
      el.removeEventListener('loadedmetadata', onLoadedMeta);
    };
  }, [videoRef, active, checkSupport]);

  // Register MediaSession handlers so Chrome/Android & iOS Safari PWA know an active video call
  // is running (enables automatic PiP on app switch & keeps audio alive in background)
  useEffect(() => {
    if (!active || typeof navigator === 'undefined' || !('mediaSession' in navigator)) {
      return;
    }

    const ms = navigator.mediaSession;
    try {
      if (typeof MediaMetadata !== 'undefined') {
        ms.metadata = new MediaMetadata({
          title,
          artist: 'HD Video',
        });
      }
      ms.playbackState = 'playing';
    } catch {
      // ignore
    }

    const safeSetHandler = (action: string, handler: (() => void) | null) => {
      try {
        ms.setActionHandler(action as MediaSessionAction, handler);
      } catch {
        // Action unsupported on this browser
      }
    };

    safeSetHandler('enterpictureinpicture', () => {
      void enterPip();
    });
    safeSetHandler('togglemicrophone', onToggleMic || null);
    safeSetHandler('togglecamera', onToggleCamera || null);
    safeSetHandler('hangup', onHangup || null);

    // Best-effort auto-PiP when user minimizes/switches apps on browsers supporting it
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden' && active && !isInPip) {
        void enterPip();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      safeSetHandler('enterpictureinpicture', null);
      safeSetHandler('togglemicrophone', null);
      safeSetHandler('togglecamera', null);
      safeSetHandler('hangup', null);
      try {
        ms.playbackState = 'none';
      } catch {
        // ignore
      }
    };
  }, [active, title, enterPip, isInPip, onToggleMic, onToggleCamera, onHangup]);

  return { isInPip, isSupported, togglePip, enterPip, exitPip };
}
