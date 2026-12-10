import { Activity, Check, Maximize2, Mic, Minimize2, SlidersHorizontal, X } from 'lucide-react';
import {
  QUALITY_PROFILE_ORDER,
  VIDEO_QUALITY_PROFILES,
  type VideoQualityId,
} from '../domain/videoQuality';
import type { AudioDeviceOption } from '../domain/mediaDevices';

interface QualitySettingsSheetProps {
  open: boolean;
  quality: VideoQualityId;
  videoFit: 'cover' | 'contain';
  showStats: boolean;
  rawAudio: boolean;
  audioDevices: AudioDeviceOption[];
  activeAudioDeviceId?: string;
  onChangeQuality: (q: VideoQualityId) => void;
  onChangeVideoFit: (fit: 'cover' | 'contain') => void;
  onToggleStats: () => void;
  onToggleRawAudio: () => void;
  onSelectAudioDevice: (deviceId: string) => void;
  onClose: () => void;
}

export function QualitySettingsSheet({
  open,
  quality,
  videoFit,
  showStats,
  rawAudio,
  audioDevices,
  activeAudioDeviceId,
  onChangeQuality,
  onChangeVideoFit,
  onToggleStats,
  onToggleRawAudio,
  onSelectAudioDevice,
  onClose,
}: QualitySettingsSheetProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-black/50 backdrop-blur-sm"
      onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
    >
      <div
        className="w-full max-w-md rounded-t-3xl border-t border-x border-white/15 bg-zinc-900/95 p-5 shadow-2xl backdrop-blur-2xl safe-bottom max-h-[80dvh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-5 w-5 text-emerald-400" />
            <h2 className="text-base font-semibold text-white">Kalite & Ayarlar</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white/8 text-zinc-300 hover:bg-white/15"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="overflow-y-auto space-y-5 pr-1">
          {/* Video Quality */}
          <section>
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              Görüntü Kalitesi
            </p>
            <div className="space-y-1.5">
              {QUALITY_PROFILE_ORDER.map((id) => {
                const p = VIDEO_QUALITY_PROFILES[id];
                const active = quality === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onChangeQuality(id)}
                    className={`flex w-full items-center justify-between rounded-2xl border px-3.5 py-2.5 text-left transition ${
                      active
                        ? 'border-emerald-500/60 bg-emerald-500/15 text-white'
                        : 'border-white/8 bg-white/5 text-zinc-200 hover:bg-white/10'
                    }`}
                  >
                    <div className="pr-2">
                      <p className="text-sm font-medium">{p.label}</p>
                      <p className="text-[11px] text-zinc-400">{p.description}</p>
                    </div>
                    {active && (
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-zinc-950">
                        <Check className="h-3.5 w-3.5 stroke-[3]" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Screen Fit & Stats */}
          <section className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onChangeVideoFit(videoFit === 'cover' ? 'contain' : 'cover')}
              className="flex items-center justify-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-3 py-2.5 text-xs font-medium text-zinc-200 hover:bg-white/10"
            >
              {videoFit === 'cover' ? (
                <>
                  <Minimize2 className="h-4 w-4 text-emerald-400" />
                  <span>Sığdır (Kırpmasız)</span>
                </>
              ) : (
                <>
                  <Maximize2 className="h-4 w-4 text-emerald-400" />
                  <span>Tam Ekran Doldur</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={onToggleStats}
              className={`flex items-center justify-center gap-2 rounded-2xl border px-3 py-2.5 text-xs font-medium transition ${
                showStats
                  ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-300'
                  : 'border-white/10 bg-white/5 text-zinc-200 hover:bg-white/10'
              }`}
            >
              <Activity className="h-4 w-4" />
              <span>Canlı Kalite Bilgisi</span>
            </button>
          </section>

          {/* Audio Devices & Raw Audio */}
          <section>
            <div className="mb-2 flex items-center justify-between">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                Mikrofon ({audioDevices.length})
              </p>
              <button
                type="button"
                onClick={onToggleRawAudio}
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium transition ${
                  rawAudio
                    ? 'bg-amber-500/20 text-amber-300 ring-1 ring-amber-500/40'
                    : 'bg-white/8 text-zinc-400'
                }`}
              >
                {rawAudio ? 'Ham Ses: Açık' : 'Yankı Önleme: Açık'}
              </button>
            </div>
            <div className="space-y-1.5">
              {audioDevices.map((mic) => {
                const active = mic.deviceId === activeAudioDeviceId;
                return (
                  <button
                    key={mic.deviceId}
                    type="button"
                    onClick={() => onSelectAudioDevice(mic.deviceId)}
                    className={`flex w-full items-center justify-between rounded-2xl border px-3.5 py-2.5 text-left transition ${
                      active
                        ? 'border-emerald-500/60 bg-emerald-500/15 text-white'
                        : 'border-white/8 bg-white/5 text-zinc-200 hover:bg-white/10'
                    }`}
                  >
                    <span className="flex items-center gap-2 truncate text-sm">
                      <Mic className="h-4 w-4 shrink-0 text-zinc-400" />
                      <span className="truncate">{mic.displayName}</span>
                    </span>
                    {active && <Check className="h-4 w-4 shrink-0 text-emerald-400" />}
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
