import { useRef, useState } from 'react';
import { Paperclip, Send, Swords, User } from 'lucide-react';
import type { ChatAttachment, ConversationThread } from '../../types/piu';
import { RichText } from '../RichText';

interface CommunicationViewProps {
  threads: ConversationThread[];
  initialThreadId?: string | null;
  onSendMessage: (threadId: string, text: string, attachment?: ChatAttachment) => void;
  onChallengeFriend: (friendName: string) => void;
}

export function CommunicationView({
  threads,
  initialThreadId,
  onSendMessage,
  onChallengeFriend,
}: CommunicationViewProps) {
  const [tab, setTab] = useState<'professor' | 'company'>('professor');
  const [activeId, setActiveId] = useState<string>(
    initialThreadId || threads.find((t) => t.kind === 'professor')?.id || '',
  );
  const [input, setInput] = useState('');
  const [pendingAttachment, setPendingAttachment] = useState<ChatAttachment | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const visibleThreads = threads.filter((t) => t.kind === tab);
  const activeThread = threads.find((t) => t.id === activeId) || visibleThreads[0] || null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeThread || (!input.trim() && !pendingAttachment)) return;
    onSendMessage(activeThread.id, input.trim() || 'Fitxer adjuntat', pendingAttachment || undefined);
    setInput('');
    setPendingAttachment(null);
  };

  const handleFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const kb = Math.max(1, Math.round(file.size / 1024));
    setPendingAttachment({
      name: file.name,
      type: file.name.split('.').pop()?.toUpperCase() || 'FITXER',
      sizeLabel: kb >= 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${kb} KB`,
    });
    e.target.value = '';
  };

  return (
    <div className="space-y-5 piu-enter">
      <div>
        <h1 className="text-2xl font-extrabold text-[var(--piu-navy)]">Comunicació</h1>
        <p className="text-sm text-[var(--piu-text-muted)] mt-0.5">
          Canal amb professorat (rols genèrics de mostra) i companys de classe.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 min-h-[60vh]">
        {/* Thread list */}
        <aside className="rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-surface)] p-4 flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-[var(--piu-surface-muted)] p-1">
            {(
              [
                { id: 'professor', label: 'Professors' },
                { id: 'company', label: 'Companys' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setTab(item.id);
                  const first = threads.find((t) => t.kind === item.id);
                  if (first) setActiveId(first.id);
                }}
                className={`rounded-lg py-2 text-xs font-bold cursor-pointer ${
                  tab === item.id
                    ? 'bg-[var(--piu-surface)] text-[var(--piu-navy)] shadow-xs'
                    : 'text-[var(--piu-text-muted)]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="space-y-1.5 overflow-y-auto piu-scroll">
            {visibleThreads.map((t) => {
              const active = activeThread?.id === t.id;
              const last = t.messages[t.messages.length - 1];
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveId(t.id)}
                  className={`w-full rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                    active
                      ? 'border-[#F5C84C] bg-[var(--piu-yellow-soft)]'
                      : 'border-transparent hover:bg-[var(--piu-surface-muted)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-[var(--piu-navy)] truncate">
                      {t.name}
                    </span>
                    {t.unread > 0 && (
                      <span className="w-2 h-2 rounded-full bg-[#55B8A7] shrink-0" />
                    )}
                  </div>
                  <p className="text-[11px] text-[var(--piu-text-muted)] mt-0.5 truncate">
                    {last?.text || t.subtitle}
                  </p>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Conversation */}
        <section className="lg:col-span-2 rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-surface)] flex flex-col">
          {activeThread ? (
            <>
              <div className="p-4 border-b border-[var(--piu-border)] flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-[var(--piu-surface-muted)] flex items-center justify-center shrink-0">
                    <User className="w-5 h-5 text-[var(--piu-navy)]" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-sm font-bold text-[var(--piu-navy)] truncate">
                      {activeThread.name}
                    </h2>
                    <p className="text-xs text-[var(--piu-text-muted)] truncate">
                      {activeThread.subtitle}
                    </p>
                  </div>
                </div>
                {activeThread.kind === 'company' && (
                  <button
                    type="button"
                    onClick={() => onChallengeFriend(activeThread.name)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#F5C84C] text-[#1E2B3B] text-xs font-bold px-3.5 py-2 hover:brightness-95 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Swords className="w-3.5 h-3.5" />
                    Repte amistós
                  </button>
                )}
              </div>

              <div className="flex-1 p-4 sm:p-5 space-y-3 overflow-y-auto piu-scroll max-h-[48vh]">
                {activeThread.messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex ${msg.sender === 'me' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[82%] rounded-2xl px-4 py-3 text-sm ${
                        msg.sender === 'me'
                          ? 'bg-[#26364A] text-white'
                          : 'border border-[var(--piu-border)] bg-[var(--piu-canvas)] text-[var(--piu-text)]'
                      }`}
                    >
                      {msg.sender === 'me' ? (
                        <p className="break-words">{msg.text}</p>
                      ) : (
                        <RichText content={msg.text} />
                      )}
                      {msg.attachment && (
                        <div
                          className={`mt-2 inline-flex items-center gap-1.5 text-[11px] font-mono rounded-lg px-2.5 py-1 ${
                            msg.sender === 'me'
                              ? 'bg-white/15 text-white'
                              : 'bg-[var(--piu-surface-muted)] text-[var(--piu-navy)]'
                          }`}
                        >
                          <Paperclip className="w-3 h-3" />
                          {msg.attachment.name} · {msg.attachment.sizeLabel}
                        </div>
                      )}
                      <p
                        className={`text-[11px] mt-1.5 tabular-nums ${
                          msg.sender === 'me' ? 'text-white/70' : 'text-[var(--piu-text-muted)]'
                        }`}
                      >
                        {msg.timestamp}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              <form onSubmit={handleSubmit} className="p-3 sm:p-4 border-t border-[var(--piu-border)] space-y-2">
                {pendingAttachment && (
                  <div className="flex items-center justify-between text-xs rounded-lg bg-[var(--piu-teal-soft)] px-3 py-1.5">
                    <span className="truncate font-medium">
                      Adjunt: {pendingAttachment.name} ({pendingAttachment.sizeLabel})
                    </span>
                    <button
                      type="button"
                      onClick={() => setPendingAttachment(null)}
                      className="font-bold text-[var(--piu-navy)] cursor-pointer"
                    >
                      ×
                    </button>
                  </div>
                )}
                <div className="flex items-center gap-2">
                  <input ref={fileRef} type="file" className="hidden" onChange={handleFilePick} />
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    aria-label="Adjunta un fitxer"
                    className="p-2.5 rounded-xl border border-[var(--piu-border)] hover:bg-[var(--piu-surface-muted)] cursor-pointer shrink-0"
                  >
                    <Paperclip className="w-4 h-4 text-[var(--piu-text-muted)]" />
                  </button>
                  <input
                    type="text"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder={`Escriu un missatge a ${activeThread.name}...`}
                    className="flex-1 rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] px-4 py-2.5 text-sm"
                  />
                  <button
                    type="submit"
                    disabled={!input.trim() && !pendingAttachment}
                    aria-label="Envia missatge"
                    className="p-2.5 rounded-xl bg-[#F5C84C] text-[#1E2B3B] hover:brightness-95 disabled:opacity-50 cursor-pointer shrink-0"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </div>
              </form>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center p-8 text-sm text-[var(--piu-text-muted)]">
              Selecciona una conversa per començar.
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
