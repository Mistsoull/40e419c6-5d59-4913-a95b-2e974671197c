import { useEffect, useRef, useState, type FormEvent } from 'react';
import { MessageCircle, Send, X } from 'lucide-react';
import { formatMessageTime, sanitizeChatText, type ChatMessage } from '../domain/chat';
import type { Translations } from '../i18n/translations';

interface ChatPanelProps {
  messages: ChatMessage[];
  t: Translations;
  onSend: (text: string) => void;
  onClose: () => void;
}

export function ChatPanel({ messages, t, onSend, onClose }: ChatPanelProps) {
  const [draft, setDraft] = useState('');
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = sanitizeChatText(draft);
    if (!cleaned) return;
    onSend(cleaned);
    setDraft('');
  };

  return (
    <aside
      className="flex h-1/2 w-full landscape:h-full landscape:w-1/2 flex-col border-t landscape:border-t-0 landscape:border-l border-zinc-200 dark:border-white/12 bg-zinc-50 dark:bg-zinc-950/95 backdrop-blur-2xl"
      onClick={(e) => e.stopPropagation()}
      aria-label={t.chatTitle}
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-zinc-200 dark:border-white/10 px-4 py-3 landscape:safe-top">
        <div className="flex items-center gap-2">
          <MessageCircle className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">{t.chatTitle}</h2>
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400" />
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={t.closeChat}
          className="flex h-8 w-8 items-center justify-center rounded-full bg-zinc-200/80 dark:bg-white/8 text-zinc-700 dark:text-zinc-300 transition hover:bg-zinc-300 dark:hover:bg-white/15 active:scale-95"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Messages List */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2.5">
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center text-zinc-500 px-6">
            <MessageCircle className="mb-2 h-8 w-8 text-zinc-300 dark:text-zinc-700" />
            <p className="text-xs">{t.chatEmpty}</p>
          </div>
        ) : (
          messages.map((msg) => {
            const isSelf = msg.sender === 'self';
            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isSelf ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-sm leading-snug break-words whitespace-pre-wrap ${
                    isSelf
                      ? 'rounded-br-md bg-emerald-500 text-zinc-950 font-medium'
                      : 'rounded-bl-md border border-zinc-200 dark:border-white/10 bg-white dark:bg-zinc-800/90 text-zinc-900 dark:text-zinc-100 shadow-xs'
                  }`}
                >
                  {msg.text}
                </div>
                <span className="mt-1 px-1 text-[10px] text-zinc-500">
                  {formatMessageTime(msg.sentAt, t.locale)}
                </span>
              </div>
            );
          })
        )}
        <div ref={endRef} />
      </div>

      {/* Input Form */}
      <form
        onSubmit={handleSubmit}
        className="border-t border-zinc-200 dark:border-white/10 bg-white/90 dark:bg-zinc-900/70 px-3 py-2.5 safe-bottom"
      >
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={t.chatPlaceholder}
            maxLength={1000}
            className="flex-1 rounded-full border border-zinc-300 dark:border-white/10 bg-zinc-50 dark:bg-zinc-950/90 px-4 py-2.5 text-sm text-zinc-900 dark:text-white placeholder-zinc-400 dark:placeholder-zinc-500 outline-none focus:border-emerald-500/60"
          />
          <button
            type="submit"
            disabled={!draft.trim()}
            aria-label={t.sendMessage}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-zinc-950 shadow-md shadow-emerald-500/20 transition hover:bg-emerald-400 active:scale-90 disabled:opacity-35"
          >
            <Send className="h-4 w-4" />
          </button>
        </div>
      </form>
    </aside>
  );
}
