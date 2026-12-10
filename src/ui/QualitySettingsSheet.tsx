import {
  Activity,
  Bell,
  BellOff,
  BellRing,
  Check,
  FlipHorizontal2,
  Globe,
  Maximize,
  Maximize2,
  Mic,
  Minimize,
  Minimize2,
  Moon,
  SlidersHorizontal,
  Sun,
  Volume2,
  X,
} from 'lucide-react';
import { QUALITY_PROFILE_ORDER, type VideoQualityId } from '../domain/videoQuality';
import { isAndroidBrowser, type AudioDeviceOption } from '../domain/mediaDevices';
import type { Language, ThemeMode, Translations } from '../i18n/translations';
import type { NotificationStatus } from '../services/notifications';

interface QualitySettingsSheetProps {
  open: boolean;
  quality: VideoQualityId;
  videoFit: 'cover' | 'contain';
  mirrorFlipped: boolean;
  fullscreenSupported: boolean;
  isFullscreen: boolean;
  showStats: boolean;
  rawAudio: boolean;
  audioDevices: AudioDeviceOption[];
  activeAudioDeviceId?: string;
  audioOutputDevices: AudioDeviceOption[];
  activeAudioOutputId?: string;
  canSelectAudioOutput: boolean;
  notificationStatus: NotificationStatus;
  language: Language;
  theme: ThemeMode;
  t: Translations;
  onChangeQuality: (q: VideoQualityId) => void;
  onChangeVideoFit: (fit: 'cover' | 'contain') => void;
  onToggleMirror: () => void;
  onToggleFullscreen: () => void;
  onToggleStats: () => void;
  onToggleRawAudio: () => void;
  onSelectAudioDevice: (deviceId: string) => void;
  onSelectAudioOutput: (deviceId: string) => void;
  onPromptSystemSpeaker: () => void;
  onRequestNotifications: () => void;
  onChangeLanguage: (lang: Language) => void;
  onChangeTheme: (theme: ThemeMode) => void;
  onClose: () => void;
}

export function QualitySettingsSheet({
  open,
  quality,
  videoFit,
  mirrorFlipped,
  fullscreenSupported,
  isFullscreen,
  showStats,
  rawAudio,
  audioDevices,
  activeAudioDeviceId,
  audioOutputDevices,
  activeAudioOutputId,
  canSelectAudioOutput,
  notificationStatus,
  language,
  theme,
  t,
  onChangeQuality,
  onChangeVideoFit,
  onToggleMirror,
  onToggleFullscreen,
  onToggleStats,
  onToggleRawAudio,
  onSelectAudioDevice,
  onSelectAudioOutput,
  onPromptSystemSpeaker,
  onRequestNotifications,
  onChangeLanguage,
  onChangeTheme,
  onClose,
}: QualitySettingsSheetProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 backdrop-blur-sm"
      onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
    >
      <div
        className="w-full max-w-md rounded-t-3xl border-t border-x border-zinc-200 dark:border-white/15 bg-white/95 dark:bg-zinc-900/95 p-5 shadow-2xl backdrop-blur-2xl safe-bottom max-h-[84dvh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
            <h2 className="text-base font-semibold text-zinc-900 dark:text-white">
              {t.settingsTitle}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-zinc-100 dark:bg-white/8 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-white/15"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="overflow-y-auto space-y-5 pr-1">
          {/* Theme, Language & Notifications */}
          <section className="space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              {t.appearanceSection}
            </p>
            <div className="grid grid-cols-2 gap-2">
              <div className="flex items-center justify-between rounded-2xl border border-zinc-200 dark:border-white/10 bg-zinc-100/80 dark:bg-white/5 px-3 py-2">
                <span className="flex items-center gap-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  <Globe className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                  {t.languageLabel}
                </span>
                <div className="inline-flex rounded-full bg-zinc-200/80 dark:bg-zinc-950/70 p-0.5 text-[11px] font-semibold">
                  <button
                    type="button"
                    onClick={() => onChangeLanguage('tr')}
                    className={`rounded-full px-2 py-0.5 transition ${
                      language === 'tr'
                        ? 'bg-emerald-500 text-zinc-950'
                        : 'text-zinc-600 dark:text-zinc-400'
                    }`}
                  >
                    TR
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeLanguage('de')}
                    className={`rounded-full px-2 py-0.5 transition ${
                      language === 'de'
                        ? 'bg-emerald-500 text-zinc-950'
                        : 'text-zinc-600 dark:text-zinc-400'
                    }`}
                  >
                    DE
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onChangeTheme(theme === 'dark' ? 'light' : 'dark')}
                className="flex items-center justify-between rounded-2xl border border-zinc-200 dark:border-white/10 bg-zinc-100/80 dark:bg-white/5 px-3 py-2 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-200/70 dark:hover:bg-white/10"
              >
                <span>{t.themeLabel}</span>
                <span className="inline-flex items-center gap-1 rounded-full bg-zinc-200/80 dark:bg-zinc-950/70 px-2 py-0.5 text-[11px] font-semibold">
                  {theme === 'dark' ? (
                    <>
                      <Moon className="h-3 w-3 text-emerald-400" />
                      {t.themeDark}
                    </>
                  ) : (
                    <>
                      <Sun className="h-3 w-3 text-amber-500" />
                      {t.themeLight}
                    </>
                  )}
                </span>
              </button>
            </div>

            {notificationStatus !== 'unsupported' && (
              <button
                type="button"
                onClick={onRequestNotifications}
                disabled={notificationStatus === 'denied'}
                className={`flex w-full items-center justify-between rounded-2xl border px-3.5 py-2.5 text-xs font-medium transition ${
                  notificationStatus === 'granted'
                    ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                    : notificationStatus === 'denied'
                      ? 'border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-300 opacity-75'
                      : 'border-zinc-200 dark:border-white/10 bg-zinc-100/80 dark:bg-white/5 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-200/70 dark:hover:bg-white/10'
                }`}
              >
                <span className="flex items-center gap-2">
                  {notificationStatus === 'granted' ? (
                    <BellRing className="h-4 w-4" />
                  ) : notificationStatus === 'denied' ? (
                    <BellOff className="h-4 w-4" />
                  ) : (
                    <Bell className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  )}
                  <span>
                    {notificationStatus === 'granted'
                      ? t.notificationsEnabled
                      : notificationStatus === 'denied'
                        ? t.notificationsBlocked
                        : t.enableNotifications}
                  </span>
                </span>
                {notificationStatus === 'granted' && <Check className="h-4 w-4" />}
              </button>
            )}
          </section>

          {/* Video Quality */}
          <section>
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              {t.videoQualitySection}
            </p>
            <div className="space-y-1.5">
              {QUALITY_PROFILE_ORDER.map((id) => {
                const qText = t.qualityLabels[id];
                const active = quality === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onChangeQuality(id)}
                    className={`flex w-full items-center justify-between rounded-2xl border px-3.5 py-2.5 text-left transition ${
                      active
                        ? 'border-emerald-500/60 bg-emerald-500/15 text-zinc-900 dark:text-white'
                        : 'border-zinc-200 dark:border-white/8 bg-zinc-100/70 dark:bg-white/5 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-200/70 dark:hover:bg-white/10'
                    }`}
                  >
                    <div className="pr-2">
                      <p className="text-sm font-medium">{qText.label}</p>
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                        {qText.description}
                      </p>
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

          {/* Screen Fit, Mirror Self View & Stats */}
          <section className="space-y-2">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onChangeVideoFit(videoFit === 'cover' ? 'contain' : 'cover')}
                className="flex items-center justify-center gap-2 rounded-2xl border border-zinc-200 dark:border-white/10 bg-zinc-100/80 dark:bg-white/5 px-3 py-2.5 text-xs font-medium text-zinc-800 dark:text-zinc-200 hover:bg-zinc-200/70 dark:hover:bg-white/10"
              >
                {videoFit === 'cover' ? (
                  <>
                    <Minimize2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                    <span>{t.fitContain}</span>
                  </>
                ) : (
                  <>
                    <Maximize2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                    <span>{t.fitCover}</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={onToggleStats}
                className={`flex items-center justify-center gap-2 rounded-2xl border px-3 py-2.5 text-xs font-medium transition ${
                  showStats
                    ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                    : 'border-zinc-200 dark:border-white/10 bg-zinc-100/80 dark:bg-white/5 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-200/70 dark:hover:bg-white/10'
                }`}
              >
                <Activity className="h-4 w-4" />
                <span>{t.liveStats}</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onToggleMirror}
              className={`flex w-full items-center justify-between rounded-2xl border px-3.5 py-2.5 text-xs font-medium transition ${
                mirrorFlipped
                  ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                  : 'border-zinc-200 dark:border-white/10 bg-zinc-100/80 dark:bg-white/5 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-200/70 dark:hover:bg-white/10'
              }`}
            >
              <span className="flex items-center gap-2">
                <FlipHorizontal2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                <span>{t.mirrorSelfView}</span>
              </span>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  mirrorFlipped
                    ? 'bg-emerald-500 text-zinc-950'
                    : 'bg-zinc-200 dark:bg-white/10 text-zinc-600 dark:text-zinc-400'
                }`}
              >
                {mirrorFlipped ? t.rawAudioOn : t.echoCancelOn}
              </span>
            </button>

            {fullscreenSupported && (
              <button
                type="button"
                onClick={onToggleFullscreen}
                className={`flex w-full items-center justify-between rounded-2xl border px-3.5 py-2.5 text-xs font-medium transition ${
                  isFullscreen
                    ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                    : 'border-zinc-200 dark:border-white/10 bg-zinc-100/80 dark:bg-white/5 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-200/70 dark:hover:bg-white/10'
                }`}
              >
                <span className="flex items-center gap-2">
                  {isFullscreen ? (
                    <Minimize className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <Maximize className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  )}
                  <span>{isFullscreen ? t.fullscreenExit : t.fullscreenEnter}</span>
                </span>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    isFullscreen
                      ? 'bg-emerald-500 text-zinc-950'
                      : 'bg-zinc-200 dark:bg-white/10 text-zinc-600 dark:text-zinc-400'
                  }`}
                >
                  {isFullscreen ? t.rawAudioOn : t.echoCancelOn}
                </span>
              </button>
            )}
          </section>

          {/* Audio Input: Microphone */}
          <section className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                {t.microphoneInputSection} ({audioDevices.length})
              </p>
            </div>

            {/* Dedicated Headphone Playback + Phone Mic Toggle */}
            <button
              type="button"
              onClick={onToggleRawAudio}
              className={`flex w-full items-start justify-between gap-3 rounded-2xl border px-3.5 py-2.5 text-left transition ${
                rawAudio
                  ? 'border-emerald-500/60 bg-emerald-500/15 text-zinc-900 dark:text-white'
                  : 'border-zinc-200 dark:border-white/10 bg-zinc-100/80 dark:bg-white/5 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-200/70 dark:hover:bg-white/10'
              }`}
            >
              <div className="min-w-0">
                <p className="text-xs font-semibold">{t.headphoneMicTitle}</p>
                <p className="mt-0.5 text-[11px] leading-snug text-zinc-500 dark:text-zinc-400">
                  {t.headphoneMicDesc}
                </p>
              </div>
              <span
                className={`mt-0.5 shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  rawAudio
                    ? 'bg-emerald-500 text-zinc-950'
                    : 'bg-zinc-200 dark:bg-white/10 text-zinc-600 dark:text-zinc-400'
                }`}
              >
                {rawAudio ? t.rawAudioOn : t.echoCancelOn}
              </span>
            </button>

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
                        ? 'border-emerald-500/60 bg-emerald-500/15 text-zinc-900 dark:text-white'
                        : 'border-zinc-200 dark:border-white/8 bg-zinc-100/70 dark:bg-white/5 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-200/70 dark:hover:bg-white/10'
                    }`}
                  >
                    <span className="flex items-center gap-2 truncate text-sm">
                      <Mic className="h-4 w-4 shrink-0 text-zinc-500 dark:text-zinc-400" />
                      <span className="truncate">{mic.displayName}</span>
                    </span>
                    {active && (
                      <Check className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    )}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Audio Output: Speaker */}
          <section>
            <div className="mb-2 flex items-center justify-between">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                {t.speakerOutputSection}{' '}
                {audioOutputDevices.length > 0 ? `(${audioOutputDevices.length})` : ''}
              </p>
              {canSelectAudioOutput && audioOutputDevices.length === 0 && (
                <button
                  type="button"
                  onClick={onPromptSystemSpeaker}
                  className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300"
                >
                  {t.pickSystemSpeaker}
                </button>
              )}
            </div>

            {!canSelectAudioOutput ? (
              <p className="rounded-2xl border border-zinc-200 dark:border-white/8 bg-zinc-100/70 dark:bg-white/5 px-3.5 py-2.5 text-xs text-zinc-500 dark:text-zinc-400">
                {t.iosSpeakerHint}
              </p>
            ) : audioOutputDevices.length <= 1 && isAndroidBrowser() ? (
              <p className="rounded-2xl border border-zinc-200 dark:border-white/8 bg-zinc-100/70 dark:bg-white/5 px-3.5 py-2.5 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                {t.androidSpeakerHint}
              </p>
            ) : audioOutputDevices.length === 0 ? (
              <div className="rounded-2xl border border-zinc-200 dark:border-white/8 bg-zinc-100/70 dark:bg-white/5 px-3.5 py-2.5 text-xs text-zinc-500 dark:text-zinc-400">
                {t.defaultSpeaker}
              </div>
            ) : (
              <div className="space-y-1.5">
                {audioOutputDevices.map((spk) => {
                  const active =
                    spk.deviceId === activeAudioOutputId ||
                    (!activeAudioOutputId && spk.deviceId === 'default');
                  return (
                    <button
                      key={spk.deviceId}
                      type="button"
                      onClick={() => onSelectAudioOutput(spk.deviceId)}
                      className={`flex w-full items-center justify-between rounded-2xl border px-3.5 py-2.5 text-left transition ${
                        active
                          ? 'border-emerald-500/60 bg-emerald-500/15 text-zinc-900 dark:text-white'
                          : 'border-zinc-200 dark:border-white/8 bg-zinc-100/70 dark:bg-white/5 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-200/70 dark:hover:bg-white/10'
                      }`}
                    >
                      <span className="flex items-center gap-2 truncate text-sm">
                        <Volume2 className="h-4 w-4 shrink-0 text-zinc-500 dark:text-zinc-400" />
                        <span className="truncate">{spk.displayName}</span>
                      </span>
                      {active && (
                        <Check className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
