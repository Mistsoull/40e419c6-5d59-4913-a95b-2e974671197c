import { useState, type FormEvent } from 'react';
import { Bell, BellOff, BellRing, Delete, Headphones, Lock, Moon, Sun, Video } from 'lucide-react';
import { getAppEnv } from '../config/env';
import { enterImmersiveFullscreen } from '../domain/fullscreen';
import { normalizeRoomName, verifyPin } from '../domain/roomAuth';
import type { Language, ThemeMode, Translations } from '../i18n/translations';
import {
  getNotificationStatus,
  requestNotificationPermission,
  type NotificationStatus,
} from '../services/notifications';

interface PinGateProps {
  language: Language;
  onChangeLanguage: (lang: Language) => void;
  theme: ThemeMode;
  onChangeTheme: (theme: ThemeMode) => void;
  headphonePhoneMic: boolean;
  onToggleHeadphonePhoneMic: () => void;
  t: Translations;
  onAuthenticated: (roomName: string, pin: string) => void;
}

export function PinGate({
  language,
  onChangeLanguage,
  theme,
  onChangeTheme,
  headphonePhoneMic,
  onToggleHeadphonePhoneMic,
  t,
  onAuthenticated,
}: PinGateProps) {
  const env = getAppEnv();
  const [roomName, setRoomName] = useState(env.defaultRoom);
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [showRoomInput, setShowRoomInput] = useState(false);
  const [notifStatus, setNotifStatus] = useState<NotificationStatus>(() => getNotificationStatus());

  const handleEnableNotifications = async () => {
    const res = await requestNotificationPermission();
    setNotifStatus(res);
  };

  const enterCall = (validPin: string) => {
    // Request Android/Desktop immersive fullscreen synchronously inside user gesture
    void enterImmersiveFullscreen();
    onAuthenticated(normalizeRoomName(roomName), validPin.trim());
  };

  const submit = (candidatePin: string) => {
    if (!verifyPin(candidatePin, env.roomPin)) {
      setError(t.wrongPin);
      setPin('');
      return;
    }
    setError(null);
    enterCall(candidatePin);
  };

  const handleFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    submit(pin);
  };

  const appendDigit = (digit: string) => {
    setError(null);
    const next = (pin + digit).slice(0, 8);
    setPin(next);
    if (next.length === env.roomPin.length && verifyPin(next, env.roomPin)) {
      // Trigger fullscreen immediately inside the trusted button tap!
      void enterImmersiveFullscreen();
      window.setTimeout(() => {
        onAuthenticated(normalizeRoomName(roomName), next);
      }, 60);
    }
  };

  const removeDigit = () => {
    setError(null);
    setPin((prev) => prev.slice(0, -1));
  };

  return (
    <div className="fixed inset-0 flex flex-col items-center justify-center bg-zinc-100 dark:bg-zinc-950 px-5 safe-top safe-bottom safe-x overflow-y-auto transition-colors duration-200">
      <div className="w-full max-w-sm rounded-3xl border border-zinc-200 dark:border-white/10 bg-white/90 dark:bg-zinc-900/75 p-6 shadow-xl dark:shadow-2xl backdrop-blur-2xl">
        {/* Top Controls: Language (TR/DE) + Notifications + Theme */}
        <div className="mb-4 flex items-center justify-between">
          <div
            className="inline-flex rounded-full border border-zinc-200 dark:border-white/10 bg-zinc-100 dark:bg-zinc-950/70 p-0.5 text-xs font-semibold"
            role="group"
            aria-label={t.languageLabel}
          >
            <button
              type="button"
              onClick={() => onChangeLanguage('tr')}
              className={`rounded-full px-2.5 py-1 transition ${
                language === 'tr'
                  ? 'bg-emerald-500 text-zinc-950 shadow-sm'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
              }`}
            >
              TR
            </button>
            <button
              type="button"
              onClick={() => onChangeLanguage('de')}
              className={`rounded-full px-2.5 py-1 transition ${
                language === 'de'
                  ? 'bg-emerald-500 text-zinc-950 shadow-sm'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
              }`}
            >
              DE
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            {notifStatus !== 'unsupported' && (
              <button
                type="button"
                onClick={() => void handleEnableNotifications()}
                title={
                  notifStatus === 'granted'
                    ? t.notificationsEnabled
                    : notifStatus === 'denied'
                      ? t.notificationsBlocked
                      : t.enableNotifications
                }
                aria-label={
                  notifStatus === 'granted' ? t.notificationsEnabled : t.enableNotifications
                }
                className={`flex h-8 w-8 items-center justify-center rounded-full border transition active:scale-95 ${
                  notifStatus === 'granted'
                    ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                    : notifStatus === 'denied'
                      ? 'border-rose-500/30 bg-rose-500/10 text-rose-500'
                      : 'border-zinc-200 dark:border-white/10 bg-zinc-100 dark:bg-zinc-950/70 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-white/10'
                }`}
              >
                {notifStatus === 'granted' ? (
                  <BellRing className="h-4 w-4" />
                ) : notifStatus === 'denied' ? (
                  <BellOff className="h-4 w-4" />
                ) : (
                  <Bell className="h-4 w-4" />
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() => onChangeTheme(theme === 'dark' ? 'light' : 'dark')}
              aria-label={theme === 'dark' ? t.themeLight : t.themeDark}
              className="flex h-8 w-8 items-center justify-center rounded-full border border-zinc-200 dark:border-white/10 bg-zinc-100 dark:bg-zinc-950/70 text-zinc-700 dark:text-zinc-300 transition hover:bg-zinc-200 dark:hover:bg-white/10 active:scale-95"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4 text-amber-400" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>

        <div className="flex flex-col items-center text-center">
          <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 ring-1 ring-emerald-500/30">
            <Video className="h-7 w-7" />
          </div>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-white">
            {t.appTitle}
          </h1>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">{t.subtitle}</p>
        </div>

        <form onSubmit={handleFormSubmit} className="mt-5 space-y-3.5">
          <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
            <span className="inline-flex items-center gap-1.5">
              <Lock className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              {t.roomLabel}:{' '}
              <strong className="text-zinc-800 dark:text-zinc-200">
                {normalizeRoomName(roomName)}
              </strong>
            </span>
            <button
              type="button"
              onClick={() => setShowRoomInput((v) => !v)}
              className="text-emerald-600 dark:text-emerald-400 hover:text-emerald-500 dark:hover:text-emerald-300 underline-offset-2 hover:underline"
            >
              {showRoomInput ? t.hideRoom : t.changeRoom}
            </button>
          </div>

          {showRoomInput && (
            <input
              type="text"
              value={roomName}
              onChange={(e) => setRoomName(e.target.value)}
              placeholder={t.roomPlaceholder}
              className="w-full rounded-xl border border-zinc-300 dark:border-white/10 bg-zinc-50 dark:bg-zinc-950/80 px-3.5 py-2.5 text-sm text-zinc-900 dark:text-white placeholder-zinc-400 dark:placeholder-zinc-500 outline-none focus:border-emerald-500/60"
            />
          )}

          {/* Pre-call Headphone (A2DP Media) + Phone Mic Mode Toggle */}
          <button
            type="button"
            onClick={onToggleHeadphonePhoneMic}
            className={`flex w-full items-center justify-between rounded-2xl border px-3.5 py-2 text-left text-xs transition ${
              headphonePhoneMic
                ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-800 dark:text-emerald-200'
                : 'border-zinc-200 dark:border-white/10 bg-zinc-100/70 dark:bg-white/5 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200/70 dark:hover:bg-white/10'
            }`}
          >
            <span className="flex items-center gap-2 font-medium truncate pr-2">
              <Headphones className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <span className="truncate">{t.headphoneMicTitle}</span>
            </span>
            <span
              className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                headphonePhoneMic
                  ? 'bg-emerald-500 text-zinc-950'
                  : 'bg-zinc-200 dark:bg-white/10 text-zinc-600 dark:text-zinc-400'
              }`}
            >
              {headphonePhoneMic ? t.rawAudioOn : t.echoCancelOn}
            </span>
          </button>

          {/* PIN Input */}
          <div>
            <input
              type="password"
              inputMode="numeric"
              autoComplete="one-time-code"
              value={pin}
              onChange={(e) => {
                setError(null);
                setPin(e.target.value);
              }}
              placeholder={t.pinPlaceholder}
              className="w-full rounded-2xl border border-zinc-300 dark:border-white/10 bg-zinc-50 dark:bg-zinc-950/90 px-4 py-3 text-center text-lg tracking-[0.4em] text-zinc-900 dark:text-white placeholder:tracking-normal placeholder:text-sm placeholder-zinc-400 dark:placeholder-zinc-500 outline-none focus:border-emerald-500/70"
            />
            {error && (
              <p
                className="mt-2 text-center text-xs font-medium text-rose-500 dark:text-rose-400"
                role="alert"
              >
                {error}
              </p>
            )}
          </div>

          {/* Touch Keypad */}
          <div className="grid grid-cols-3 gap-2.5 pt-0.5">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => appendDigit(d)}
                className="h-11 rounded-2xl border border-zinc-200 dark:border-white/8 bg-zinc-100/80 dark:bg-white/5 text-lg font-medium text-zinc-900 dark:text-white transition active:scale-95 active:bg-zinc-200 dark:active:bg-white/15 hover:bg-zinc-200/70 dark:hover:bg-white/10"
              >
                {d}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setPin('')}
              className="h-11 rounded-2xl border border-zinc-200 dark:border-white/8 bg-zinc-100/80 dark:bg-white/5 text-xs font-medium text-zinc-500 dark:text-zinc-400 transition active:scale-95 hover:bg-zinc-200/70 dark:hover:bg-white/10"
            >
              {t.clear}
            </button>
            <button
              type="button"
              onClick={() => appendDigit('0')}
              className="h-11 rounded-2xl border border-zinc-200 dark:border-white/8 bg-zinc-100/80 dark:bg-white/5 text-lg font-medium text-zinc-900 dark:text-white transition active:scale-95 active:bg-zinc-200 dark:active:bg-white/15 hover:bg-zinc-200/70 dark:hover:bg-white/10"
            >
              0
            </button>
            <button
              type="button"
              onClick={removeDigit}
              aria-label={t.deleteDigit}
              className="flex h-11 items-center justify-center rounded-2xl border border-zinc-200 dark:border-white/8 bg-zinc-100/80 dark:bg-white/5 text-zinc-600 dark:text-zinc-300 transition active:scale-95 hover:bg-zinc-200/70 dark:hover:bg-white/10"
            >
              <Delete className="h-5 w-5" />
            </button>
          </div>

          <button
            type="submit"
            disabled={!pin.trim()}
            className="w-full rounded-2xl bg-emerald-500 py-3.5 text-sm font-semibold text-zinc-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400 active:scale-[0.98] disabled:opacity-40"
          >
            {t.enterCall}
          </button>
        </form>

        <p className="mt-4 text-center text-[11px] font-mono text-zinc-400 dark:text-zinc-500">
          {typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : 'v1.6.0'}
        </p>
      </div>
    </div>
  );
}
