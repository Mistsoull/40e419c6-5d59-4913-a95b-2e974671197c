import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Maximize,
  MessageCircle,
  Mic,
  MicOff,
  PhoneOff,
  PictureInPicture2,
  SlidersHorizontal,
  SwitchCamera,
  Video,
  VideoOff,
  Wifi,
} from 'lucide-react';
import { appendChatMessage, type ChatMessage } from '../domain/chat';
import {
  enterImmersiveFullscreen,
  exitImmersiveFullscreen,
  isFullscreenActive,
  isFullscreenSupported,
} from '../domain/fullscreen';
import { deriveRoomChannelKey, generateClientId } from '../domain/roomAuth';
import {
  categorizeAudioInputs,
  findBuiltInPhoneMic,
  shouldMirrorCamera,
} from '../domain/mediaDevices';
import { DEFAULT_QUALITY_PROFILE, type VideoQualityId } from '../domain/videoQuality';
import type { Language, ThemeMode, Translations } from '../i18n/translations';
import {
  getNotificationStatus,
  playJoinChime,
  registerWebPushForRoom,
  requestNotificationPermission,
  showLocalOsNotification,
  triggerRemoteJoinPush,
  type NotificationStatus,
} from '../services/notifications';
import {
  WebRtcCallEngine,
  type CallConnectionState,
  type CallStatsSnapshot,
} from '../services/webrtcEngine';
import { useMediaDevices } from '../hooks/useMediaDevices';
import { useMediaStreamWebAudioPlayer } from '../hooks/useMediaStreamWebAudioPlayer';
import { usePictureInPicture } from '../hooks/usePictureInPicture';
import { useWakeLock } from '../hooks/useWakeLock';
import { CameraPickerSheet } from './CameraPickerSheet';
import { ChatPanel } from './ChatPanel';
import { QualitySettingsSheet } from './QualitySettingsSheet';

interface CallScreenProps {
  roomName: string;
  pin: string;
  language: Language;
  onChangeLanguage: (lang: Language) => void;
  theme: ThemeMode;
  onChangeTheme: (theme: ThemeMode) => void;
  headphonePhoneMic: boolean;
  onChangeHeadphonePhoneMic: (enabled: boolean) => void;
  t: Translations;
  onExit: () => void;
}

type PipCorner = 'top-right' | 'top-left' | 'bottom-right' | 'bottom-left';

const CORNER_CLASSES: Record<PipCorner, string> = {
  'top-right': 'top-4 right-3',
  'top-left': 'top-4 left-3',
  'bottom-right': 'bottom-20 right-3',
  'bottom-left': 'bottom-20 left-3',
};

const CORNER_CYCLE: PipCorner[] = ['top-right', 'bottom-right', 'bottom-left', 'top-left'];

type SinkCapableVideo = HTMLVideoElement & {
  setSinkId?: (sinkId: string) => Promise<void>;
};

export function CallScreen({
  roomName,
  pin,
  language,
  onChangeLanguage,
  theme,
  onChangeTheme,
  headphonePhoneMic,
  onChangeHeadphonePhoneMic,
  t,
  onExit,
}: CallScreenProps) {
  const engineRef = useRef<WebRtcCallEngine | null>(null);
  const mainVideoRef = useRef<HTMLVideoElement | null>(null);
  const pipVideoRef = useRef<HTMLVideoElement | null>(null);
  const chatOpenRef = useRef(false);
  const toastTimerRef = useRef<number | null>(null);
  const channelKeyRef = useRef<string>('');
  const clientIdRef = useRef<string>('');
  const initialHeadphoneModeRef = useRef<boolean>(headphonePhoneMic);
  const tRef = useRef<Translations>(t);
  tRef.current = t;

  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [callState, setCallState] = useState<CallConnectionState>('joining');
  const [customError, setCustomError] = useState<string | null>(null);
  const [stats, setStats] = useState<CallStatsSnapshot | null>(null);

  // Tap-to-toggle HUD visibility
  const [controlsVisible, setControlsVisible] = useState(true);
  const [cameraSheetOpen, setCameraSheetOpen] = useState(false);
  const [settingsSheetOpen, setSettingsSheetOpen] = useState(false);

  // Fullscreen status (Android Chrome / Desktop DOM fullscreen + iPhone native video fullscreen)
  const fullscreenSupported = useMemo(() => isFullscreenSupported(mainVideoRef.current), []);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(() => isFullscreenActive());

  // Split-screen live chat state
  const [chatOpen, setChatOpen] = useState(false);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [incomingPreview, setIncomingPreview] = useState<ChatMessage | null>(null);

  // Media controls
  const [micMuted, setMicMuted] = useState(false);
  const [cameraOff, setCameraOff] = useState(false);
  const [quality, setQuality] = useState<VideoQualityId>(DEFAULT_QUALITY_PROFILE);
  const [videoFit, setVideoFit] = useState<'cover' | 'contain'>('cover');
  const [mirrorFlipped, setMirrorFlipped] = useState<boolean>(() => {
    try {
      return localStorage.getItem('duo-call:mirror-flip') === '1';
    } catch {
      return false;
    }
  });
  const [showStats, setShowStats] = useState(false);
  const [switchingDeviceId, setSwitchingDeviceId] = useState<string | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [activeVideoDeviceId, setActiveVideoDeviceId] = useState<string | undefined>();
  const [activeAudioDeviceId, setActiveAudioDeviceId] = useState<string | undefined>();
  const [activeAudioOutputId, setActiveAudioOutputId] = useState<string | undefined>();
  const [notificationStatus, setNotificationStatus] = useState<NotificationStatus>(() =>
    getNotificationStatus(),
  );

  // PiP swap & corner
  const [swapped, setSwapped] = useState(false);
  const [pipCorner, setPipCorner] = useState<PipCorner>('top-right');

  const {
    videoDevices,
    audioDevices,
    audioOutputDevices,
    canSelectAudioOutput,
    promptBrowserSpeakerPicker,
    refreshDevices,
  } = useMediaDevices();

  useWakeLock(callState !== 'idle' && callState !== 'room-full' && callState !== 'error');

  // Route remote audio via Web Audio API playback stream (Android A2DP Media) when headphonePhoneMic is ON
  useMediaStreamWebAudioPlayer(remoteStream, headphonePhoneMic, activeAudioOutputId);

  // Set pure black root & theme-color during call so iOS notch/status bar & home area blend edge-to-edge
  useEffect(() => {
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    const prevMeta = metaTheme?.getAttribute('content') || '#09090b';
    const prevHtmlBg = document.documentElement.style.backgroundColor;
    const prevBodyBg = document.body.style.backgroundColor;
    metaTheme?.setAttribute('content', '#000000');
    document.documentElement.style.backgroundColor = '#000000';
    document.body.style.backgroundColor = '#000000';

    const onFsChange = () => setIsFullscreen(isFullscreenActive(mainVideoRef.current));
    document.addEventListener('fullscreenchange', onFsChange);
    document.addEventListener('webkitfullscreenchange', onFsChange as EventListener);

    return () => {
      metaTheme?.setAttribute('content', prevMeta);
      document.documentElement.style.backgroundColor = prevHtmlBg;
      document.body.style.backgroundColor = prevBodyBg;
      document.removeEventListener('fullscreenchange', onFsChange);
      document.removeEventListener('webkitfullscreenchange', onFsChange as EventListener);
      void exitImmersiveFullscreen(mainVideoRef.current);
    };
  }, []);

  useEffect(() => {
    chatOpenRef.current = chatOpen;
    if (chatOpen) {
      setUnreadCount(0);
      setIncomingPreview(null);
    }
  }, [chatOpen]);

  const ensureVideosPlaying = useCallback(() => {
    const resume = (el: HTMLVideoElement | null) => {
      if (!el || !el.srcObject) return;
      if (el.paused || el.readyState < 3) {
        void el.play().catch(() => {});
      }
    };
    resume(mainVideoRef.current);
    resume(pipVideoRef.current);
  }, []);

  const kickStalledRemoteVideo = useCallback(() => {
    ensureVideosPlaying();
    window.setTimeout(() => {
      ensureVideosPlaying();
      // If remote decoder stalled after peer camera/resolution switch, gently re-bind srcObject
      const remoteEl = swapped ? pipVideoRef.current : mainVideoRef.current;
      if (remoteEl && remoteEl.srcObject && (remoteEl.paused || remoteEl.readyState < 2)) {
        const s = remoteEl.srcObject;
        remoteEl.srcObject = null;
        remoteEl.srcObject = s;
        void remoteEl.play().catch(() => {});
      }
    }, 600);
  }, [ensureVideosPlaying, swapped]);

  const kickStalledRemoteVideoRef = useRef(kickStalledRemoteVideo);
  kickStalledRemoteVideoRef.current = kickStalledRemoteVideo;

  // Start WebRTC engine on mount
  useEffect(() => {
    let cancelled = false;
    const engine = new WebRtcCallEngine({
      onLocalStream: (stream) => {
        if (!cancelled) {
          setLocalStream(stream);
          setActiveVideoDeviceId(engine.getActiveVideoDeviceId());
          setActiveAudioDeviceId(engine.getActiveAudioDeviceId());
        }
      },
      onRemoteStream: (stream) => {
        if (!cancelled) setRemoteStream(stream);
      },
      onStateChange: (state, msg) => {
        if (!cancelled) {
          setCallState(state);
          if (state === 'error' && msg) {
            setCustomError(msg);
          } else {
            setCustomError(null);
          }
        }
      },
      onSignalingMode: () => {},
      onStats: (snap) => {
        if (!cancelled) setStats(snap);
      },
      onPeerJoined: () => {
        if (cancelled) return;
        playJoinChime();
        void showLocalOsNotification(
          tRef.current.notificationJoinedTitle,
          tRef.current.notificationJoinedBody,
          'duo-call-peer-joined',
        );
      },
      onRemoteMediaSwitched: () => {
        if (cancelled) return;
        kickStalledRemoteVideoRef.current();
      },
      onChatMessage: (message) => {
        if (cancelled) return;
        setChatMessages((prev) => appendChatMessage(prev, message));
        if (document.visibilityState !== 'visible') {
          void showLocalOsNotification(
            tRef.current.notificationNewMessageTitle,
            message.text,
            'duo-call-chat',
          );
        }
        if (!chatOpenRef.current) {
          setUnreadCount((c) => c + 1);
          setIncomingPreview(message);
          if (toastTimerRef.current !== null) {
            window.clearTimeout(toastTimerRef.current);
          }
          toastTimerRef.current = window.setTimeout(() => {
            setIncomingPreview(null);
          }, 4500);
        }
      },
    });
    engineRef.current = engine;

    const boot = async () => {
      try {
        const hpMode = initialHeadphoneModeRef.current;

        // If permission was previously granted and Headphone + Phone Mic is ON, select built-in mic immediately
        let initialAudioId: string | undefined;
        if (hpMode && navigator.mediaDevices?.enumerateDevices) {
          try {
            const preList = await navigator.mediaDevices.enumerateDevices();
            initialAudioId = findBuiltInPhoneMic(categorizeAudioInputs(preList))?.deviceId;
          } catch {
            // ignore
          }
        }

        await engine.acquireLocalMedia(DEFAULT_QUALITY_PROFILE, undefined, initialAudioId, hpMode);
        await refreshDevices();
        if (cancelled) return;

        // Re-check after permission grant: if hpMode is ON and we landed on a Bluetooth mic, switch to phone mic
        if (hpMode && navigator.mediaDevices?.enumerateDevices) {
          try {
            const postList = await navigator.mediaDevices.enumerateDevices();
            const mics = categorizeAudioInputs(postList);
            const builtIn = findBuiltInPhoneMic(mics);
            const currentId = engine.getActiveAudioDeviceId();
            if (builtIn && builtIn.deviceId !== currentId) {
              await engine.switchMicrophone(builtIn.deviceId, true);
              setActiveAudioDeviceId(engine.getActiveAudioDeviceId() || builtIn.deviceId);
            }
          } catch {
            // ignore
          }
        }

        if (cancelled) return;
        const channelKey = await deriveRoomChannelKey(roomName, pin);
        const clientId = generateClientId();
        channelKeyRef.current = channelKey;
        clientIdRef.current = clientId;
        await engine.joinRoom(channelKey, clientId);
        void registerWebPushForRoom(channelKey, clientId);
        void triggerRemoteJoinPush(
          channelKey,
          clientId,
          tRef.current.notificationJoinedTitle,
          tRef.current.notificationJoinedBody,
        );
      } catch (err) {
        if (!cancelled) {
          setCallState('error');
          setCustomError(err instanceof Error && err.message ? err.message : null);
        }
      }
    };

    void boot();

    return () => {
      cancelled = true;
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      void engine.hangup();
      engineRef.current = null;
    };
  }, [roomName, pin, refreshDevices]);

  const statusText = useMemo(() => {
    switch (callState) {
      case 'joining':
        return t.preparingCamera;
      case 'waiting':
        return t.waitingForPartner;
      case 'connecting':
        return t.connecting;
      case 'reconnecting':
        return t.reconnecting;
      case 'room-full':
        return t.roomFull;
      case 'error':
        return customError || t.mediaPermissionError;
      default:
        return '';
    }
  }, [callState, customError, t]);

  const activeVideoDevice = useMemo(
    () => videoDevices.find((d) => d.deviceId === activeVideoDeviceId),
    [videoDevices, activeVideoDeviceId],
  );
  const autoMirror = shouldMirrorCamera(activeVideoDevice);
  const mirrorLocal = mirrorFlipped ? !autoMirror : autoMirror;

  const handleToggleMirror = () => {
    setMirrorFlipped((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('duo-call:mirror-flip', next ? '1' : '0');
      } catch {
        // ignore
      }
      return next;
    });
  };

  const handleToggleFullscreen = async () => {
    const targetVideo = mainVideoRef.current;
    if (isFullscreenActive(targetVideo)) {
      await exitImmersiveFullscreen(targetVideo);
    } else {
      await enterImmersiveFullscreen(targetVideo);
    }
    setIsFullscreen(isFullscreenActive(targetVideo));
  };

  const hasRemote = Boolean(remoteStream);
  const mainStream = hasRemote ? (swapped ? localStream : remoteStream) : localStream;
  const pipStream = hasRemote ? (swapped ? remoteStream : localStream) : null;
  const mainIsLocal = !hasRemote || swapped;
  const pipIsLocal = hasRemote && !swapped;

  const handleToggleMic = useCallback(() => {
    setMicMuted((prev) => {
      const next = !prev;
      engineRef.current?.setMicMuted(next);
      return next;
    });
  }, []);

  const handleToggleCamera = useCallback(() => {
    setCameraOff((prev) => {
      const next = !prev;
      engineRef.current?.setCameraOff(next);
      return next;
    });
  }, []);

  const handleHangup = useCallback(async () => {
    await exitImmersiveFullscreen();
    await engineRef.current?.hangup();
    onExit();
  }, [onExit]);

  const { isInPip, isSupported: pipSupported, togglePip } = usePictureInPicture({
    videoRef: hasRemote && swapped ? pipVideoRef : mainVideoRef,
    active: Boolean(mainStream),
    title: t.appTitle,
    onToggleMic: handleToggleMic,
    onToggleCamera: handleToggleCamera,
    onHangup: () => void handleHangup(),
  });

  useEffect(() => {
    const el = mainVideoRef.current;
    if (!el) return;
    el.srcObject = mainStream;
    if (mainStream) {
      void el.play().catch(() => {});
    }

    // iOS native video fullscreen events + auto-resume if OS pauses video during getUserMedia/audio switch
    const onWebkitBegin = () => setIsFullscreen(true);
    const onWebkitEnd = () => {
      setIsFullscreen(false);
      void el.play().catch(() => {});
    };
    const onUnexpectedPause = () => {
      if (document.visibilityState === 'visible' && el.srcObject) {
        window.setTimeout(() => {
          if (el.paused && el.srcObject && document.visibilityState === 'visible') {
            void el.play().catch(() => {});
          }
        }, 120);
      }
    };
    el.addEventListener('webkitbeginfullscreen', onWebkitBegin);
    el.addEventListener('webkitendfullscreen', onWebkitEnd);
    el.addEventListener('pause', onUnexpectedPause);
    el.addEventListener('stalled', onUnexpectedPause);
    return () => {
      el.removeEventListener('webkitbeginfullscreen', onWebkitBegin);
      el.removeEventListener('webkitendfullscreen', onWebkitEnd);
      el.removeEventListener('pause', onUnexpectedPause);
      el.removeEventListener('stalled', onUnexpectedPause);
    };
  }, [mainStream]);

  useEffect(() => {
    const el = pipVideoRef.current;
    if (!el) return;
    el.srcObject = pipStream;
    if (pipStream) {
      void el.play().catch(() => {});
    }
    const onUnexpectedPause = () => {
      if (document.visibilityState === 'visible' && el.srcObject) {
        window.setTimeout(() => {
          if (el.paused && el.srcObject && document.visibilityState === 'visible') {
            void el.play().catch(() => {});
          }
        }, 120);
      }
    };
    el.addEventListener('pause', onUnexpectedPause);
    el.addEventListener('stalled', onUnexpectedPause);
    return () => {
      el.removeEventListener('pause', onUnexpectedPause);
      el.removeEventListener('stalled', onUnexpectedPause);
    };
  }, [pipStream]);

  // Apply selected audio output (speaker) via setSinkId when NOT using Web Audio player
  useEffect(() => {
    if (!activeAudioOutputId || headphonePhoneMic) return;
    const remoteEl = (swapped ? pipVideoRef.current : mainVideoRef.current) as SinkCapableVideo | null;
    if (remoteEl && typeof remoteEl.setSinkId === 'function') {
      void remoteEl.setSinkId(activeAudioOutputId).catch(() => {});
    }
  }, [activeAudioOutputId, swapped, hasRemote, headphonePhoneMic]);

  const handleVideoAreaTap = () => {
    if (cameraSheetOpen || settingsSheetOpen) {
      setCameraSheetOpen(false);
      setSettingsSheetOpen(false);
      return;
    }
    setControlsVisible((v) => !v);
  };

  const handleSelectCamera = async (deviceId: string) => {
    if (!engineRef.current || switchingDeviceId !== null) return;
    if (deviceId === activeVideoDeviceId) {
      setCameraError(null);
      setCameraSheetOpen(false);
      return;
    }
    setSwitchingDeviceId(deviceId);
    setCameraError(null);
    try {
      await engineRef.current.switchCamera(deviceId);
      setActiveVideoDeviceId(engineRef.current.getActiveVideoDeviceId() || deviceId);
      await refreshDevices();
      setCameraSheetOpen(false);
    } catch (err) {
      const detail = err instanceof Error && err.message ? ` (${err.message})` : '';
      setCameraError(`${t.cameraSwitchError}${detail}`);
    } finally {
      setSwitchingDeviceId(null);
      ensureVideosPlaying();
      window.setTimeout(ensureVideosPlaying, 350);
    }
  };

  const handleChangeQuality = async (q: VideoQualityId) => {
    setQuality(q);
    if (!engineRef.current) return;
    try {
      await engineRef.current.setQualityProfile(q);
    } catch {
      // Ignore if device refuses constraints
    } finally {
      ensureVideosPlaying();
      window.setTimeout(ensureVideosPlaying, 350);
    }
  };

  const handleSelectAudio = async (deviceId: string) => {
    if (!engineRef.current) return;
    try {
      await engineRef.current.switchMicrophone(deviceId, headphonePhoneMic);
      setActiveAudioDeviceId(engineRef.current.getActiveAudioDeviceId());
    } catch {
      // Ignore
    } finally {
      ensureVideosPlaying();
      window.setTimeout(ensureVideosPlaying, 350);
    }
  };

  const handleSelectAudioOutput = async (deviceId: string) => {
    setActiveAudioOutputId(deviceId);
    const remoteEl = (swapped ? pipVideoRef.current : mainVideoRef.current) as SinkCapableVideo | null;
    if (remoteEl && typeof remoteEl.setSinkId === 'function') {
      try {
        await remoteEl.setSinkId(deviceId);
      } catch {
        // Ignore if browser rejects sinkId
      }
    }
  };

  const handlePromptSystemSpeaker = async () => {
    const selectedId = await promptBrowserSpeakerPicker();
    if (selectedId) {
      await handleSelectAudioOutput(selectedId);
    }
  };

  const handleToggleHeadphonePhoneMic = async () => {
    const next = !headphonePhoneMic;
    onChangeHeadphonePhoneMic(next);
    if (!engineRef.current) return;
    const preferredPhoneMic = next ? findBuiltInPhoneMic(audioDevices) : undefined;
    const targetMicId = preferredPhoneMic?.deviceId || activeAudioDeviceId;
    if (targetMicId) {
      try {
        await engineRef.current.switchMicrophone(targetMicId, next);
        setActiveAudioDeviceId(engineRef.current.getActiveAudioDeviceId() || targetMicId);
      } catch {
        // Ignore
      } finally {
        ensureVideosPlaying();
        window.setTimeout(ensureVideosPlaying, 350);
      }
    }
  };

  const handleRequestNotifications = async () => {
    const res = await requestNotificationPermission();
    setNotificationStatus(res);
    if (res === 'granted' && channelKeyRef.current && clientIdRef.current) {
      void registerWebPushForRoom(channelKeyRef.current, clientIdRef.current);
    }
  };

  const handleSendChat = async (text: string) => {
    if (!engineRef.current) return;
    const sent = await engineRef.current.sendChatMessage(text);
    if (sent) {
      setChatMessages((prev) => appendChatMessage(prev, sent));
    }
  };

  const cyclePipCorner = () => {
    const idx = CORNER_CYCLE.indexOf(pipCorner);
    setPipCorner(CORNER_CYCLE[(idx + 1) % CORNER_CYCLE.length]);
  };

  return (
    <div className="fixed inset-0 flex flex-col landscape:flex-row bg-black overflow-hidden">
      {/* Video Pane (100% edge-to-edge fullscreen when chat closed, 50% split when chat open) */}
      <div
        className={`relative overflow-hidden bg-black touch-manipulation transition-all duration-300 ${
          chatOpen ? 'h-1/2 w-full landscape:h-full landscape:w-1/2' : 'h-full w-full'
        }`}
        onClick={handleVideoAreaTap}
      >
        {/* Main Video (muted when Web Audio A2DP player handles remote sound) */}
        <video
          ref={mainVideoRef}
          autoPlay
          playsInline
          muted={mainIsLocal || headphonePhoneMic}
          className={`h-full w-full transition-all duration-200 ${
            videoFit === 'cover' ? 'object-cover' : 'object-contain'
          } ${mainIsLocal && mirrorLocal ? '-scale-x-100' : ''}`}
        />

        {/* Waiting / Room Full / Error Status Banner */}
        {callState !== 'connected' && statusText && (
          <div
            className="pointer-events-none absolute inset-0 flex items-center justify-center p-4"
            aria-live="polite"
          >
            <div className="pointer-events-auto max-w-xs rounded-3xl border border-zinc-200/80 dark:border-white/15 bg-white/85 dark:bg-zinc-950/75 px-5 py-4 text-center shadow-2xl backdrop-blur-xl">
              <div className="mx-auto mb-2 flex h-9 w-9 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                <Wifi className="h-4 w-4 animate-pulse" />
              </div>
              <p className="text-sm font-medium text-zinc-900 dark:text-white">{statusText}</p>
              {(callState === 'room-full' || callState === 'error') && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    void handleHangup();
                  }}
                  className="mt-3.5 w-full rounded-xl bg-zinc-200 dark:bg-white/12 py-2 text-xs font-semibold text-zinc-900 dark:text-white hover:bg-zinc-300 dark:hover:bg-white/20"
                >
                  {t.backToLogin}
                </button>
              )}
            </div>
          </div>
        )}

        {/* Incoming Chat Preview Toast — AT THE TOP */}
        {!chatOpen && incomingPreview && (
          <div className="absolute top-0 left-0 right-0 z-40 flex justify-center safe-top px-4 pt-3">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setChatOpen(true);
              }}
              className="flex max-w-sm items-center gap-2.5 rounded-2xl border border-emerald-500/40 bg-white/95 dark:bg-zinc-950/90 px-4 py-2.5 text-left text-xs font-medium text-zinc-900 dark:text-zinc-100 shadow-2xl backdrop-blur-xl transition active:scale-95"
            >
              <MessageCircle className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <span className="line-clamp-2">{incomingPreview.text}</span>
            </button>
          </div>
        )}

        {/* Quick 1-tap Re-Enter Immersive Fullscreen button (only visible when HUD is open & NOT yet fullscreen) */}
        {controlsVisible && fullscreenSupported && !isFullscreen && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              void handleToggleFullscreen();
            }}
            aria-label={t.fullscreenEnter}
            className="absolute left-3 top-4 z-30 safe-top flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-zinc-950/65 text-white shadow-lg backdrop-blur-xl transition active:scale-90 hover:bg-zinc-900/80"
          >
            <Maximize className="h-4 w-4" />
          </button>
        )}

        {/* PiP Thumbnail */}
        {pipStream && (
          <div
            className={`absolute z-20 safe-top ${
              chatOpen ? 'h-24 w-16 sm:h-32 sm:w-20' : 'h-36 w-24 sm:h-44 sm:w-28'
            } overflow-hidden rounded-2xl border border-white/25 bg-zinc-900 shadow-2xl transition-all duration-300 ${CORNER_CLASSES[pipCorner]}`}
            onClick={(e) => {
              e.stopPropagation();
              setSwapped((s) => !s);
            }}
            onDoubleClick={(e) => {
              e.stopPropagation();
              cyclePipCorner();
            }}
            title={t.pipTooltip}
          >
            <video
              ref={pipVideoRef}
              autoPlay
              playsInline
              muted={pipIsLocal || headphonePhoneMic}
              className={`h-full w-full object-cover ${
                pipIsLocal && mirrorLocal ? '-scale-x-100' : ''
              }`}
            />
            {pipIsLocal && cameraOff && (
              <div className="absolute inset-0 flex items-center justify-center bg-zinc-900/90 text-zinc-400">
                <VideoOff className="h-5 w-5" />
              </div>
            )}
          </div>
        )}

        {/* Optional Live Quality Stats Overlay */}
        {showStats && stats && (
          <div
            className="absolute left-3 top-16 z-20 safe-top rounded-2xl border border-white/15 bg-zinc-950/75 px-3 py-2 text-[11px] font-mono text-zinc-200 backdrop-blur-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              ↑ {stats.outboundResolution} • {stats.outboundFps}fps • {stats.outboundBitrateMbps}{' '}
              Mbps ({stats.outboundCodec})
            </div>
            <div>
              ↓ {stats.inboundResolution} • {stats.inboundFps}fps • {stats.inboundBitrateMbps} Mbps
              ({stats.inboundCodec})
            </div>
            <div className="text-emerald-400">Ping: {stats.rttMs} ms</div>
          </div>
        )}

        {/* Bottom Floating Icon Controls (Tap video to show / hide) */}
        <div
          className={`absolute bottom-0 left-0 right-0 z-30 flex justify-center safe-x ${
            chatOpen ? 'pb-3 landscape:safe-bottom' : 'safe-bottom'
          } transition-all duration-300 ${
            controlsVisible
              ? 'opacity-100 translate-y-0'
              : 'pointer-events-none opacity-0 translate-y-6'
          }`}
        >
          <div
            className="flex items-center gap-1.5 sm:gap-2.5 rounded-full border border-zinc-200/80 dark:border-white/15 bg-white/85 dark:bg-zinc-950/75 px-2.5 sm:px-3 py-2 shadow-2xl backdrop-blur-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Mute / Unmute Mic */}
            <button
              type="button"
              onClick={handleToggleMic}
              aria-label={micMuted ? t.unmuteMic : t.muteMic}
              className={`flex h-11 w-11 sm:h-12 sm:w-12 items-center justify-center rounded-full transition active:scale-90 ${
                micMuted
                  ? 'bg-rose-500 text-white shadow-lg shadow-rose-500/30'
                  : 'bg-zinc-900/10 dark:bg-white/12 text-zinc-900 dark:text-white hover:bg-zinc-900/20 dark:hover:bg-white/20'
              }`}
            >
              {micMuted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
            </button>

            {/* Camera On / Off */}
            <button
              type="button"
              onClick={handleToggleCamera}
              aria-label={cameraOff ? t.turnOnCamera : t.turnOffCamera}
              className={`flex h-11 w-11 sm:h-12 sm:w-12 items-center justify-center rounded-full transition active:scale-90 ${
                cameraOff
                  ? 'bg-rose-500 text-white shadow-lg shadow-rose-500/30'
                  : 'bg-zinc-900/10 dark:bg-white/12 text-zinc-900 dark:text-white hover:bg-zinc-900/20 dark:hover:bg-white/20'
              }`}
            >
              {cameraOff ? <VideoOff className="h-5 w-5" /> : <Video className="h-5 w-5" />}
            </button>

            {/* Multi-Camera / Lens Picker */}
            <button
              type="button"
              onClick={() => {
                setCameraError(null);
                void refreshDevices();
                setCameraSheetOpen(true);
              }}
              aria-label={t.pickCamera}
              className="relative flex h-11 w-11 sm:h-12 sm:w-12 items-center justify-center rounded-full bg-zinc-900/10 dark:bg-white/12 text-zinc-900 dark:text-white transition active:scale-90 hover:bg-zinc-900/20 dark:hover:bg-white/20"
            >
              <SwitchCamera className="h-5 w-5" />
              {videoDevices.length > 1 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-emerald-500 px-1 text-[10px] font-bold text-zinc-950">
                  {videoDevices.length}
                </span>
              )}
            </button>

            {/* Live Split-Screen Chat Toggle */}
            <button
              type="button"
              onClick={() => setChatOpen((open) => !open)}
              aria-label={chatOpen ? t.closeChat : t.openChat}
              className={`relative flex h-11 w-11 sm:h-12 sm:w-12 items-center justify-center rounded-full transition active:scale-90 ${
                chatOpen
                  ? 'bg-emerald-500 text-zinc-950 shadow-lg shadow-emerald-500/30'
                  : 'bg-zinc-900/10 dark:bg-white/12 text-zinc-900 dark:text-white hover:bg-zinc-900/20 dark:hover:bg-white/20'
              }`}
            >
              <MessageCircle className="h-5 w-5" />
              {!chatOpen && unreadCount > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>

            {/* Picture-in-Picture (Floating Mini Window across apps) */}
            {pipSupported && (
              <button
                type="button"
                onClick={() => void togglePip()}
                aria-label={isInPip ? t.exitPip : t.enterPip}
                className={`flex h-11 w-11 sm:h-12 sm:w-12 items-center justify-center rounded-full transition active:scale-90 ${
                  isInPip
                    ? 'bg-emerald-500 text-zinc-950 shadow-lg shadow-emerald-500/30'
                    : 'bg-zinc-900/10 dark:bg-white/12 text-zinc-900 dark:text-white hover:bg-zinc-900/20 dark:hover:bg-white/20'
                }`}
              >
                <PictureInPicture2 className="h-5 w-5" />
              </button>
            )}

            {/* Quality, Audio I/O, Theme, Language & Notifications */}
            <button
              type="button"
              onClick={() => {
                void refreshDevices();
                setSettingsSheetOpen(true);
              }}
              aria-label={t.openSettings}
              className="flex h-11 w-11 sm:h-12 sm:w-12 items-center justify-center rounded-full bg-zinc-900/10 dark:bg-white/12 text-zinc-900 dark:text-white transition active:scale-90 hover:bg-zinc-900/20 dark:hover:bg-white/20"
            >
              <SlidersHorizontal className="h-5 w-5" />
            </button>

            {/* Hangup */}
            <button
              type="button"
              onClick={() => void handleHangup()}
              aria-label={t.endCall}
              className="flex h-11 w-12 sm:h-12 sm:w-14 items-center justify-center rounded-full bg-rose-600 text-white shadow-lg shadow-rose-600/30 transition active:scale-90 hover:bg-rose-500"
            >
              <PhoneOff className="h-5 w-5" />
            </button>
          </div>
        </div>
      </div>

      {/* Split-Screen Live Chat Panel */}
      {chatOpen && (
        <ChatPanel
          messages={chatMessages}
          t={t}
          onSend={(text) => void handleSendChat(text)}
          onClose={() => setChatOpen(false)}
        />
      )}

      {/* Camera / Lens Selector Sheet */}
      <CameraPickerSheet
        open={cameraSheetOpen}
        devices={videoDevices}
        activeDeviceId={activeVideoDeviceId}
        switchingDeviceId={switchingDeviceId}
        errorMessage={cameraError}
        t={t}
        onSelect={(id) => void handleSelectCamera(id)}
        onRefresh={() => void refreshDevices()}
        onClose={() => setCameraSheetOpen(false)}
      />

      {/* Quality, Audio I/O, Theme, Language & Notifications Sheet */}
      <QualitySettingsSheet
        open={settingsSheetOpen}
        quality={quality}
        videoFit={videoFit}
        mirrorFlipped={mirrorFlipped}
        fullscreenSupported={fullscreenSupported}
        isFullscreen={isFullscreen}
        showStats={showStats}
        rawAudio={headphonePhoneMic}
        audioDevices={audioDevices}
        activeAudioDeviceId={activeAudioDeviceId}
        audioOutputDevices={audioOutputDevices}
        activeAudioOutputId={activeAudioOutputId}
        canSelectAudioOutput={canSelectAudioOutput}
        notificationStatus={notificationStatus}
        language={language}
        theme={theme}
        t={t}
        onChangeQuality={(q) => void handleChangeQuality(q)}
        onChangeVideoFit={setVideoFit}
        onToggleMirror={handleToggleMirror}
        onToggleFullscreen={() => void handleToggleFullscreen()}
        onToggleStats={() => setShowStats((s) => !s)}
        onToggleRawAudio={() => void handleToggleHeadphonePhoneMic()}
        onSelectAudioDevice={(id) => void handleSelectAudio(id)}
        onSelectAudioOutput={(id) => void handleSelectAudioOutput(id)}
        onPromptSystemSpeaker={() => void handlePromptSystemSpeaker()}
        onRequestNotifications={() => void handleRequestNotifications()}
        onChangeLanguage={onChangeLanguage}
        onChangeTheme={onChangeTheme}
        onClose={() => setSettingsSheetOpen(false)}
      />
    </div>
  );
}
