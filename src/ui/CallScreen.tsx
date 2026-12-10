import { useEffect, useMemo, useRef, useState } from 'react';
import {
  MessageCircle,
  Mic,
  MicOff,
  PhoneOff,
  SlidersHorizontal,
  SwitchCamera,
  Video,
  VideoOff,
  Wifi,
} from 'lucide-react';
import { appendChatMessage, type ChatMessage } from '../domain/chat';
import { deriveRoomChannelKey, generateClientId } from '../domain/roomAuth';
import { shouldMirrorCamera } from '../domain/mediaDevices';
import { VIDEO_QUALITY_PROFILES, type VideoQualityId } from '../domain/videoQuality';
import {
  WebRtcCallEngine,
  type CallConnectionState,
  type CallStatsSnapshot,
} from '../services/webrtcEngine';
import { useMediaDevices } from '../hooks/useMediaDevices';
import { useWakeLock } from '../hooks/useWakeLock';
import { CameraPickerSheet } from './CameraPickerSheet';
import { ChatPanel } from './ChatPanel';
import { QualitySettingsSheet } from './QualitySettingsSheet';

interface CallScreenProps {
  roomName: string;
  pin: string;
  onExit: () => void;
}

type PipCorner = 'top-right' | 'top-left' | 'bottom-right' | 'bottom-left';

const CORNER_CLASSES: Record<PipCorner, string> = {
  'top-right': 'top-14 right-3',
  'top-left': 'top-14 left-3',
  'bottom-right': 'bottom-20 right-3',
  'bottom-left': 'bottom-20 left-3',
};

const CORNER_CYCLE: PipCorner[] = ['top-right', 'bottom-right', 'bottom-left', 'top-left'];

export function CallScreen({ roomName, pin, onExit }: CallScreenProps) {
  const engineRef = useRef<WebRtcCallEngine | null>(null);
  const mainVideoRef = useRef<HTMLVideoElement | null>(null);
  const pipVideoRef = useRef<HTMLVideoElement | null>(null);
  const chatOpenRef = useRef(false);
  const toastTimerRef = useRef<number | null>(null);

  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [callState, setCallState] = useState<CallConnectionState>('joining');
  const [statusMessage, setStatusMessage] = useState<string>('Kamera hazırlanıyor...');
  const [signalingMode, setSignalingMode] = useState<'supabase' | 'local'>('supabase');
  const [stats, setStats] = useState<CallStatsSnapshot | null>(null);

  // Tap-to-toggle HUD visibility (tap video to show / hide icons)
  const [controlsVisible, setControlsVisible] = useState(true);
  const [cameraSheetOpen, setCameraSheetOpen] = useState(false);
  const [settingsSheetOpen, setSettingsSheetOpen] = useState(false);

  // Split-screen live chat state
  const [chatOpen, setChatOpen] = useState(false);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [incomingPreview, setIncomingPreview] = useState<ChatMessage | null>(null);

  // Media controls
  const [micMuted, setMicMuted] = useState(false);
  const [cameraOff, setCameraOff] = useState(false);
  const [quality, setQuality] = useState<VideoQualityId>('max');
  const [videoFit, setVideoFit] = useState<'cover' | 'contain'>('cover');
  const [showStats, setShowStats] = useState(false);
  const [rawAudio, setRawAudio] = useState(false);
  const [switchingDeviceId, setSwitchingDeviceId] = useState<string | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [activeVideoDeviceId, setActiveVideoDeviceId] = useState<string | undefined>();
  const [activeAudioDeviceId, setActiveAudioDeviceId] = useState<string | undefined>();

  // PiP swap & corner
  const [swapped, setSwapped] = useState(false);
  const [pipCorner, setPipCorner] = useState<PipCorner>('top-right');

  const { videoDevices, audioDevices, refreshDevices } = useMediaDevices();
  useWakeLock(callState !== 'idle' && callState !== 'room-full' && callState !== 'error');

  useEffect(() => {
    chatOpenRef.current = chatOpen;
    if (chatOpen) {
      setUnreadCount(0);
      setIncomingPreview(null);
    }
  }, [chatOpen]);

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
          if (msg) setStatusMessage(msg);
        }
      },
      onSignalingMode: (mode) => {
        if (!cancelled) setSignalingMode(mode);
      },
      onStats: (snap) => {
        if (!cancelled) setStats(snap);
      },
      onChatMessage: (message) => {
        if (cancelled) return;
        setChatMessages((prev) => appendChatMessage(prev, message));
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
        await engine.acquireLocalMedia('max');
        await refreshDevices();
        if (cancelled) return;
        const channelKey = await deriveRoomChannelKey(roomName, pin);
        const clientId = generateClientId();
        await engine.joinRoom(channelKey, clientId);
      } catch (err) {
        if (!cancelled) {
          const message =
            err instanceof Error
              ? err.message
              : 'Kamera veya mikrofon izni alınamadı. Tarayıcı izinlerini kontrol edin.';
          setCallState('error');
          setStatusMessage(message);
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

  const activeVideoDevice = useMemo(
    () => videoDevices.find((d) => d.deviceId === activeVideoDeviceId),
    [videoDevices, activeVideoDeviceId],
  );
  const mirrorLocal = shouldMirrorCamera(activeVideoDevice);

  const hasRemote = Boolean(remoteStream);
  const mainStream = hasRemote ? (swapped ? localStream : remoteStream) : localStream;
  const pipStream = hasRemote ? (swapped ? remoteStream : localStream) : null;
  const mainIsLocal = !hasRemote || swapped;
  const pipIsLocal = hasRemote && !swapped;

  useEffect(() => {
    const el = mainVideoRef.current;
    if (!el) return;
    el.srcObject = mainStream;
    if (mainStream) {
      void el.play().catch(() => {});
    }
  }, [mainStream]);

  useEffect(() => {
    const el = pipVideoRef.current;
    if (!el) return;
    el.srcObject = pipStream;
    if (pipStream) {
      void el.play().catch(() => {});
    }
  }, [pipStream]);

  const handleVideoAreaTap = () => {
    if (cameraSheetOpen || settingsSheetOpen) {
      setCameraSheetOpen(false);
      setSettingsSheetOpen(false);
      return;
    }
    setControlsVisible((v) => !v);
  };

  const handleToggleMic = () => {
    const next = !micMuted;
    setMicMuted(next);
    engineRef.current?.setMicMuted(next);
  };

  const handleToggleCamera = () => {
    const next = !cameraOff;
    setCameraOff(next);
    engineRef.current?.setCameraOff(next);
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
      setCameraError(`Bu kamera açılamadı. Başka bir lens veya kamera seçin.${detail}`);
    } finally {
      setSwitchingDeviceId(null);
    }
  };

  const handleChangeQuality = async (q: VideoQualityId) => {
    setQuality(q);
    if (!engineRef.current) return;
    try {
      await engineRef.current.setQualityProfile(q);
    } catch {
      // Ignore if device refuses constraints
    }
  };

  const handleSelectAudio = async (deviceId: string) => {
    if (!engineRef.current) return;
    try {
      await engineRef.current.switchMicrophone(deviceId, rawAudio);
      setActiveAudioDeviceId(engineRef.current.getActiveAudioDeviceId());
    } catch {
      // Ignore
    }
  };

  const handleToggleRawAudio = async () => {
    const next = !rawAudio;
    setRawAudio(next);
    if (engineRef.current && activeAudioDeviceId) {
      try {
        await engineRef.current.switchMicrophone(activeAudioDeviceId, next);
      } catch {
        // Ignore
      }
    }
  };

  const handleSendChat = async (text: string) => {
    if (!engineRef.current) return;
    const sent = await engineRef.current.sendChatMessage(text);
    if (sent) {
      setChatMessages((prev) => appendChatMessage(prev, sent));
    }
  };

  const handleHangup = async () => {
    await engineRef.current?.hangup();
    onExit();
  };

  const cyclePipCorner = () => {
    const idx = CORNER_CYCLE.indexOf(pipCorner);
    setPipCorner(CORNER_CYCLE[(idx + 1) % CORNER_CYCLE.length]);
  };

  return (
    <div className="fixed inset-0 flex flex-col landscape:flex-row bg-black overflow-hidden">
      {/* Video Pane (100% fullscreen when chat closed, 50% split when chat open) */}
      <div
        className={`relative overflow-hidden bg-black touch-manipulation transition-all duration-300 ${
          chatOpen ? 'h-1/2 w-full landscape:h-full landscape:w-1/2' : 'h-full w-full'
        }`}
        onClick={handleVideoAreaTap}
      >
        {/* Main Video */}
        <video
          ref={mainVideoRef}
          autoPlay
          playsInline
          muted={mainIsLocal}
          className={`h-full w-full transition-all duration-200 ${
            videoFit === 'cover' ? 'object-cover' : 'object-contain'
          } ${mainIsLocal && mirrorLocal ? '-scale-x-100' : ''}`}
        />

        {/* Waiting / Room Full / Error Status Banner */}
        {callState !== 'connected' && (
          <div
            className="pointer-events-none absolute inset-0 flex items-center justify-center p-4"
            aria-live="polite"
          >
            <div className="pointer-events-auto max-w-xs rounded-3xl border border-white/15 bg-zinc-950/75 px-5 py-4 text-center shadow-2xl backdrop-blur-xl">
              <div className="mx-auto mb-2 flex h-9 w-9 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-400">
                <Wifi className="h-4 w-4 animate-pulse" />
              </div>
              <p className="text-sm font-medium text-white">{statusMessage}</p>
              <p className="mt-1 text-xs text-zinc-400">
                Oda: <span className="text-zinc-200">{roomName}</span>
                {signalingMode === 'local' ? ' • Yerel Test' : ''}
              </p>
              {(callState === 'room-full' || callState === 'error') && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    void handleHangup();
                  }}
                  className="mt-3.5 w-full rounded-xl bg-white/12 py-2 text-xs font-semibold text-white hover:bg-white/20"
                >
                  Giriş Ekranına Dön
                </button>
              )}
            </div>
          </div>
        )}

        {/* PiP Thumbnail */}
        {pipStream && (
          <div
            className={`absolute z-20 ${
              chatOpen ? 'h-24 w-16 sm:h-32 sm:w-20' : 'h-36 w-24 sm:h-44 sm:w-28'
            } overflow-hidden rounded-2xl border border-white/20 bg-zinc-900 shadow-2xl transition-all duration-300 ${CORNER_CLASSES[pipCorner]}`}
            onClick={(e) => {
              e.stopPropagation();
              setSwapped((s) => !s);
            }}
            onDoubleClick={(e) => {
              e.stopPropagation();
              cyclePipCorner();
            }}
            title="Değiştirmek için dokun, köşe değiştirmek için çift dokun"
          >
            <video
              ref={pipVideoRef}
              autoPlay
              playsInline
              muted={pipIsLocal}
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

        {/* Top Subtle Status Pill (toggles with tap) */}
        <div
          className={`absolute top-0 left-0 right-0 z-30 flex justify-center safe-top safe-x transition-all duration-300 ${
            controlsVisible
              ? 'opacity-100 translate-y-0'
              : 'pointer-events-none opacity-0 -translate-y-4'
          }`}
        >
          <div
            className="flex items-center gap-2 rounded-full border border-white/12 bg-zinc-950/60 px-3.5 py-1.5 text-xs text-zinc-200 backdrop-blur-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                callState === 'connected'
                  ? 'bg-emerald-400'
                  : callState === 'reconnecting'
                    ? 'bg-amber-400 animate-pulse'
                    : 'bg-zinc-400 animate-pulse'
              }`}
            />
            <span className="font-medium">{roomName}</span>
            <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
              {VIDEO_QUALITY_PROFILES[quality].shortLabel}
            </span>
          </div>
        </div>

        {/* Optional Live Quality Stats Overlay */}
        {showStats && stats && (
          <div
            className="absolute left-3 top-14 z-20 rounded-2xl border border-white/12 bg-zinc-950/70 px-3 py-2 text-[11px] font-mono text-zinc-200 backdrop-blur-xl"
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

        {/* Incoming Chat Preview Toast when chat is closed */}
        {!chatOpen && incomingPreview && (
          <div
            className={`absolute left-0 right-0 z-30 flex justify-center px-4 transition-all duration-300 ${
              controlsVisible ? 'bottom-24' : 'bottom-6'
            }`}
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setChatOpen(true);
              }}
              className="flex max-w-xs items-center gap-2.5 rounded-2xl border border-emerald-500/30 bg-zinc-950/85 px-4 py-2.5 text-left text-xs text-zinc-100 shadow-2xl backdrop-blur-xl"
            >
              <MessageCircle className="h-4 w-4 shrink-0 text-emerald-400" />
              <span className="truncate">{incomingPreview.text}</span>
            </button>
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
            className="flex items-center gap-2 sm:gap-2.5 rounded-full border border-white/15 bg-zinc-950/75 px-3 py-2 shadow-2xl backdrop-blur-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Mute / Unmute Mic */}
            <button
              type="button"
              onClick={handleToggleMic}
              aria-label={micMuted ? 'Mikrofonu aç' : 'Mikrofonu sustur'}
              className={`flex h-11 w-11 sm:h-12 sm:w-12 items-center justify-center rounded-full transition active:scale-90 ${
                micMuted
                  ? 'bg-rose-500 text-white shadow-lg shadow-rose-500/30'
                  : 'bg-white/12 text-white hover:bg-white/20'
              }`}
            >
              {micMuted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
            </button>

            {/* Camera On / Off */}
            <button
              type="button"
              onClick={handleToggleCamera}
              aria-label={cameraOff ? 'Kamerayı aç' : 'Kamerayı kapat'}
              className={`flex h-11 w-11 sm:h-12 sm:w-12 items-center justify-center rounded-full transition active:scale-90 ${
                cameraOff
                  ? 'bg-rose-500 text-white shadow-lg shadow-rose-500/30'
                  : 'bg-white/12 text-white hover:bg-white/20'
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
              aria-label="Kamera ve lens seç"
              className="relative flex h-11 w-11 sm:h-12 sm:w-12 items-center justify-center rounded-full bg-white/12 text-white transition active:scale-90 hover:bg-white/20"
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
              aria-label={chatOpen ? 'Sohbeti kapat' : 'Sohbeti aç'}
              className={`relative flex h-11 w-11 sm:h-12 sm:w-12 items-center justify-center rounded-full transition active:scale-90 ${
                chatOpen
                  ? 'bg-emerald-500 text-zinc-950 shadow-lg shadow-emerald-500/30'
                  : 'bg-white/12 text-white hover:bg-white/20'
              }`}
            >
              <MessageCircle className="h-5 w-5" />
              {!chatOpen && unreadCount > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>

            {/* Quality & Audio Settings */}
            <button
              type="button"
              onClick={() => {
                void refreshDevices();
                setSettingsSheetOpen(true);
              }}
              aria-label="Kalite ve ses ayarları"
              className="flex h-11 w-11 sm:h-12 sm:w-12 items-center justify-center rounded-full bg-white/12 text-white transition active:scale-90 hover:bg-white/20"
            >
              <SlidersHorizontal className="h-5 w-5" />
            </button>

            {/* Hangup */}
            <button
              type="button"
              onClick={() => void handleHangup()}
              aria-label="Görüşmeyi sonlandır"
              className="flex h-11 w-12 sm:h-12 sm:w-14 items-center justify-center rounded-full bg-rose-600 text-white shadow-lg shadow-rose-600/30 transition active:scale-90 hover:bg-rose-500"
            >
              <PhoneOff className="h-5 w-5" />
            </button>
          </div>
        </div>
      </div>

      {/* Split-Screen Live Chat Panel (50% bottom in portrait, 50% right in landscape) */}
      {chatOpen && (
        <ChatPanel
          messages={chatMessages}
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
        onSelect={(id) => void handleSelectCamera(id)}
        onRefresh={() => void refreshDevices()}
        onClose={() => setCameraSheetOpen(false)}
      />

      {/* Quality & Audio Settings Sheet */}
      <QualitySettingsSheet
        open={settingsSheetOpen}
        quality={quality}
        videoFit={videoFit}
        showStats={showStats}
        rawAudio={rawAudio}
        audioDevices={audioDevices}
        activeAudioDeviceId={activeAudioDeviceId}
        onChangeQuality={(q) => void handleChangeQuality(q)}
        onChangeVideoFit={setVideoFit}
        onToggleStats={() => setShowStats((s) => !s)}
        onToggleRawAudio={() => void handleToggleRawAudio()}
        onSelectAudioDevice={(id) => void handleSelectAudio(id)}
        onClose={() => setSettingsSheetOpen(false)}
      />
    </div>
  );
}
