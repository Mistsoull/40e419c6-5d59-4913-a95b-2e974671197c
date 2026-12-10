import { useState, type FormEvent } from 'react';
import { Delete, Lock, ShieldCheck, Video } from 'lucide-react';
import { getAppEnv } from '../config/env';
import { normalizeRoomName, verifyPin } from '../domain/roomAuth';

interface PinGateProps {
  onAuthenticated: (roomName: string, pin: string) => void;
}

export function PinGate({ onAuthenticated }: PinGateProps) {
  const env = getAppEnv();
  const [roomName, setRoomName] = useState(env.defaultRoom);
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [showRoomInput, setShowRoomInput] = useState(false);

  const submit = (candidatePin: string) => {
    if (!verifyPin(candidatePin, env.roomPin)) {
      setError('Giriş şifresi hatalı.');
      setPin('');
      return;
    }
    setError(null);
    onAuthenticated(normalizeRoomName(roomName), candidatePin.trim());
  };

  const handleFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    submit(pin);
  };

  const appendDigit = (digit: string) => {
    setError(null);
    const next = (pin + digit).slice(0, 8);
    setPin(next);
    if (next.length === env.roomPin.length) {
      // Short visual feedback then auto-enter if exact length matches
      window.setTimeout(() => {
        if (verifyPin(next, env.roomPin)) {
          onAuthenticated(normalizeRoomName(roomName), next);
        }
      }, 90);
    }
  };

  const removeDigit = () => {
    setError(null);
    setPin((prev) => prev.slice(0, -1));
  };

  return (
    <div className="fixed inset-0 flex flex-col items-center justify-center bg-zinc-950 px-5 safe-top safe-bottom safe-x overflow-y-auto">
      <div className="w-full max-w-sm rounded-3xl border border-white/10 bg-zinc-900/70 p-6 shadow-2xl backdrop-blur-2xl">
        <div className="flex flex-col items-center text-center">
          <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/30">
            <Video className="h-7 w-7" />
          </div>
          <h1 className="text-xl font-semibold tracking-tight text-white">Bizim Arama</h1>
          <p className="mt-1 text-xs text-zinc-400">
            Maksimum 2 kişi • Doğrudan P2P HD Görüntü
          </p>
        </div>

        <form onSubmit={handleFormSubmit} className="mt-6 space-y-4">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span className="inline-flex items-center gap-1.5">
              <Lock className="h-3.5 w-3.5 text-emerald-400" />
              Oda: <strong className="text-zinc-200">{normalizeRoomName(roomName)}</strong>
            </span>
            <button
              type="button"
              onClick={() => setShowRoomInput((v) => !v)}
              className="text-emerald-400 hover:text-emerald-300 underline-offset-2 hover:underline"
            >
              {showRoomInput ? 'Gizle' : 'Oda değiştir'}
            </button>
          </div>

          {showRoomInput && (
            <input
              type="text"
              value={roomName}
              onChange={(e) => setRoomName(e.target.value)}
              placeholder="Oda adı (örn. bizim-oda)"
              className="w-full rounded-xl border border-white/10 bg-zinc-950/80 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 outline-none focus:border-emerald-500/60"
            />
          )}

          {/* PIN Dots / Input */}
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
              placeholder="Giriş şifresi (PIN)"
              className="w-full rounded-2xl border border-white/10 bg-zinc-950/90 px-4 py-3 text-center text-lg tracking-[0.4em] text-white placeholder:tracking-normal placeholder:text-sm placeholder-zinc-500 outline-none focus:border-emerald-500/70"
            />
            {error && (
              <p className="mt-2 text-center text-xs font-medium text-rose-400" role="alert">
                {error}
              </p>
            )}
          </div>

          {/* Touch Keypad */}
          <div className="grid grid-cols-3 gap-2.5 pt-1">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => appendDigit(d)}
                className="h-12 rounded-2xl border border-white/8 bg-white/5 text-lg font-medium text-white transition active:scale-95 active:bg-white/15 hover:bg-white/10"
              >
                {d}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setPin('')}
              className="h-12 rounded-2xl border border-white/8 bg-white/5 text-xs font-medium text-zinc-400 transition active:scale-95 hover:bg-white/10"
            >
              Temizle
            </button>
            <button
              type="button"
              onClick={() => appendDigit('0')}
              className="h-12 rounded-2xl border border-white/8 bg-white/5 text-lg font-medium text-white transition active:scale-95 active:bg-white/15 hover:bg-white/10"
            >
              0
            </button>
            <button
              type="button"
              onClick={removeDigit}
              aria-label="Sil"
              className="flex h-12 items-center justify-center rounded-2xl border border-white/8 bg-white/5 text-zinc-300 transition active:scale-95 hover:bg-white/10"
            >
              <Delete className="h-5 w-5" />
            </button>
          </div>

          <button
            type="submit"
            disabled={!pin.trim()}
            className="w-full rounded-2xl bg-emerald-500 py-3.5 text-sm font-semibold text-zinc-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400 active:scale-[0.98] disabled:opacity-40"
          >
            Görüntülü Görüşmeye Gir
          </button>
        </form>

        <div className="mt-4 flex items-center justify-center gap-1.5 text-[11px] text-zinc-500">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-500/80" />
          <span>
            {env.hasSupabase
              ? 'Supabase Realtime hazır'
              : 'Yerel sekme test modu (Supabase .env eklenince canlı)'}
          </span>
        </div>
      </div>
    </div>
  );
}
