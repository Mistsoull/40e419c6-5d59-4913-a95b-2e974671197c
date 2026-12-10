import { AlertCircle, Camera, Check, Loader2, RefreshCw, X } from 'lucide-react';
import type { CameraGroup, VideoDeviceOption } from '../domain/mediaDevices';
import type { Translations } from '../i18n/translations';

interface CameraPickerSheetProps {
  open: boolean;
  devices: VideoDeviceOption[];
  activeDeviceId?: string;
  switchingDeviceId: string | null;
  errorMessage: string | null;
  t: Translations;
  onSelect: (deviceId: string) => void;
  onRefresh: () => void;
  onClose: () => void;
}

const GROUP_ORDER: CameraGroup[] = ['front', 'back', 'external'];

export function CameraPickerSheet({
  open,
  devices,
  activeDeviceId,
  switchingDeviceId,
  errorMessage,
  t,
  onSelect,
  onRefresh,
  onClose,
}: CameraPickerSheetProps) {
  if (!open) return null;

  const isBusy = switchingDeviceId !== null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 backdrop-blur-sm"
      onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
    >
      <div
        className="w-full max-w-md rounded-t-3xl border-t border-x border-zinc-200 dark:border-white/15 bg-white/95 dark:bg-zinc-900/95 p-5 shadow-2xl backdrop-blur-2xl safe-bottom max-h-[75dvh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Camera className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
            <h2 className="text-base font-semibold text-zinc-900 dark:text-white">
              {t.cameraSheetTitle} ({devices.length})
            </h2>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onRefresh}
              disabled={isBusy}
              aria-label={t.refreshCameras}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-zinc-100 dark:bg-white/8 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-white/15 disabled:opacity-40"
            >
              <RefreshCw className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label={t.close}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-zinc-100 dark:bg-white/8 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-white/15"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="mb-3 flex items-start gap-2 rounded-2xl border border-rose-500/30 bg-rose-500/10 dark:bg-rose-500/15 px-3 py-2.5 text-xs text-rose-700 dark:text-rose-200"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500 dark:text-rose-400" />
            <span>{errorMessage}</span>
          </div>
        )}

        <div className="overflow-y-auto space-y-4 pr-1">
          {devices.length === 0 ? (
            <p className="py-6 text-center text-sm text-zinc-500 dark:text-zinc-400">
              {t.noCamerasFound}
            </p>
          ) : (
            GROUP_ORDER.map((group) => {
              const items = devices.filter((d) => d.group === group);
              if (items.length === 0) return null;
              return (
                <div key={group}>
                  <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                    {t.cameraGroups[group]}
                  </p>
                  <div className="space-y-1.5">
                    {items.map((dev) => {
                      const isActive = dev.deviceId === activeDeviceId;
                      const isSwitchingThis = switchingDeviceId === dev.deviceId;
                      return (
                        <button
                          key={dev.deviceId}
                          type="button"
                          disabled={isBusy}
                          onClick={() => onSelect(dev.deviceId)}
                          className={`flex w-full items-center justify-between rounded-2xl border px-3.5 py-3 text-left transition active:scale-[0.99] disabled:opacity-60 ${
                            isActive
                              ? 'border-emerald-500/60 bg-emerald-500/15 text-zinc-900 dark:text-white'
                              : 'border-zinc-200 dark:border-white/8 bg-zinc-100/70 dark:bg-white/5 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-200/70 dark:hover:bg-white/10'
                          }`}
                        >
                          <div className="min-w-0 pr-3">
                            <p className="truncate text-sm font-medium">{dev.displayName}</p>
                            <span className="mt-0.5 inline-block rounded-md bg-zinc-200/80 dark:bg-white/10 px-1.5 py-0.5 text-[10px] font-medium text-zinc-600 dark:text-zinc-300">
                              {dev.badge}
                            </span>
                          </div>
                          {isSwitchingThis ? (
                            <Loader2 className="h-5 w-5 shrink-0 animate-spin text-emerald-500 dark:text-emerald-400" />
                          ) : isActive ? (
                            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-zinc-950">
                              <Check className="h-3.5 w-3.5 stroke-[3]" />
                            </span>
                          ) : null}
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
