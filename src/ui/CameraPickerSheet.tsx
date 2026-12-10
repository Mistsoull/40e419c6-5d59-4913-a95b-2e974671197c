import { Camera, Check, RefreshCw, X } from 'lucide-react';
import type { CameraGroup, VideoDeviceOption } from '../domain/mediaDevices';

interface CameraPickerSheetProps {
  open: boolean;
  devices: VideoDeviceOption[];
  activeDeviceId?: string;
  switching: boolean;
  onSelect: (deviceId: string) => void;
  onRefresh: () => void;
  onClose: () => void;
}

const GROUP_TITLES: Record<CameraGroup, string> = {
  front: 'Ön Kameralar',
  back: 'Arka Kameralar & Lensler',
  external: 'Harici / Sanal Kameralar (Camo, OBS vb.)',
};

const GROUP_ORDER: CameraGroup[] = ['front', 'back', 'external'];

export function CameraPickerSheet({
  open,
  devices,
  activeDeviceId,
  switching,
  onSelect,
  onRefresh,
  onClose,
}: CameraPickerSheetProps) {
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
        className="w-full max-w-md rounded-t-3xl border-t border-x border-white/15 bg-zinc-900/95 p-5 shadow-2xl backdrop-blur-2xl safe-bottom max-h-[75dvh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Camera className="h-5 w-5 text-emerald-400" />
            <h2 className="text-base font-semibold text-white">
              Kamera & Lens Seç ({devices.length})
            </h2>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onRefresh}
              aria-label="Kameraları yenile"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-white/8 text-zinc-300 hover:bg-white/15"
            >
              <RefreshCw className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Kapat"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-white/8 text-zinc-300 hover:bg-white/15"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="overflow-y-auto space-y-4 pr-1">
          {devices.length === 0 ? (
            <p className="py-6 text-center text-sm text-zinc-400">
              Kamera listesi alınamadı. Tarayıcı kamera iznini kontrol edin.
            </p>
          ) : (
            GROUP_ORDER.map((group) => {
              const items = devices.filter((d) => d.group === group);
              if (items.length === 0) return null;
              return (
                <div key={group}>
                  <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    {GROUP_TITLES[group]}
                  </p>
                  <div className="space-y-1.5">
                    {items.map((dev) => {
                      const isActive = dev.deviceId === activeDeviceId;
                      return (
                        <button
                          key={dev.deviceId}
                          type="button"
                          disabled={switching}
                          onClick={() => onSelect(dev.deviceId)}
                          className={`flex w-full items-center justify-between rounded-2xl border px-3.5 py-3 text-left transition active:scale-[0.99] ${
                            isActive
                              ? 'border-emerald-500/60 bg-emerald-500/15 text-white'
                              : 'border-white/8 bg-white/5 text-zinc-200 hover:bg-white/10'
                          }`}
                        >
                          <div className="min-w-0 pr-3">
                            <p className="truncate text-sm font-medium">{dev.displayName}</p>
                            <span className="mt-0.5 inline-block rounded-md bg-white/10 px-1.5 py-0.5 text-[10px] font-medium text-zinc-300">
                              {dev.badge}
                            </span>
                          </div>
                          {isActive && (
                            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-zinc-950">
                              <Check className="h-3.5 w-3.5 stroke-[3]" />
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
