import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Check,
  CheckCheck,
  Clock,
  Flame,
  Loader2,
  Mail,
  MessageSquarePlus,
  Paperclip,
  Plus,
  Reply,
  Search,
  Send,
  Smile,
  Sparkles,
  Swords,
  Trash2,
  X,
} from 'lucide-react';
import { getOfficeHoursForSubject, isWithinOfficeHours } from '../../data/esoSubjects';
import { getMascotDef } from '../../data/mascots';
import { findPublicProfileByEmail, subscribeDirectChatMessages } from '../../lib/firebase';
import type {
  ChatAttachment,
  ChatMessage,
  ConversationThread,
  MascotId,
  StudentStatus,
  StudentStatusKind,
  StudyNote,
  SubjectData,
  UserProfile,
} from '../../types/piu';
import { validateEmailFormat } from '../../utils/academicLogic';
import { getUnlockedMascots, makeEmailChatId } from '../../utils/gamification';
import { playMascotSound, playNotificationSound, playUiSound } from '../../utils/soundManager';
import { MascotAvatar } from '../MascotAvatar';
import { RichText } from '../RichText';

interface CommunicationViewProps {
  myUid?: string;
  myEmail: string;
  myName: string;
  profile?: UserProfile;
  notes?: StudyNote[];
  statuses?: StudentStatus[];
  course?: string;
  languageName?: string;
  hasCloudSession: boolean;
  threads: ConversationThread[];
  subjects?: SubjectData[];
  initialThreadId?: string | null;
  onSendMessage: (
    threadId: string,
    text: string,
    attachment?: ChatAttachment,
    extra?: {
      challengeUrl?: string;
      challengeTitle?: string;
      replyToId?: string;
      replyToText?: string;
      replyToSender?: string;
    },
  ) => void;
  onAppendIncomingMessage?: (
    threadId: string,
    senderName: string,
    senderEmail: string,
    text: string,
  ) => void;
  onCreateEmailThread: (thread: ConversationThread) => void;
  onSyncCloudMessages?: (threadId: string, msgs: ChatMessage[]) => void;
  onMarkChatRead?: (threadId: string, msgIds: string[]) => void;
  onToggleReaction?: (threadId: string, msgId: string, emoji: string) => void;
  onPublishStatus?: (status: StudentStatus) => void;
  onDeleteStatus?: (statusId: string) => void;
  onChallengeFriend: (friendEmailOrName: string) => void;
  onOpenChallengeUrl?: (url: string) => void;
}

const QUICK_EMOJIS = ['😊', '👏', '🔥', '📚', '✅', '💡', '🎯', '🚀', '👍', '😄', '❤️', '😂', '😮', '🎉', '✨', '🧠'];
const REACTION_EMOJIS = ['👍', '❤️', '😂', '🔥', '👏', '😮'];
const TEACHER_QUICK_PROMPTS = [
  "Pots explicar-me aquest tema pas a pas?",
  "Què entrarà a l'examen?",
  "Em poses un exercici de pràctica?",
];

export function CommunicationView({
  myUid,
  myEmail,
  myName,
  profile,
  notes = [],
  statuses = [],
  languageName = 'Català',
  hasCloudSession,
  threads,
  subjects = [],
  initialThreadId,
  onSendMessage,
  onAppendIncomingMessage,
  onCreateEmailThread,
  onSyncCloudMessages,
  onMarkChatRead,
  onToggleReaction,
  onPublishStatus,
  onDeleteStatus,
  onChallengeFriend,
  onOpenChallengeUrl,
}: CommunicationViewProps) {
  const [filterKind, setFilterKind] = useState<'tots' | 'company' | 'professor'>('tots');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeId, setActiveId] = useState<string>(initialThreadId || threads[0]?.id || '');
  const [mobileShowChat, setMobileShowChat] = useState<boolean>(Boolean(initialThreadId));
  const [input, setInput] = useState('');
  const [showEmoji, setShowEmoji] = useState(false);
  const [reactionTargetId, setReactionTargetId] = useState<string | null>(null);
  const [pendingAttachment, setPendingAttachment] = useState<ChatAttachment | null>(null);
  const [replyingTo, setReplyingTo] = useState<ChatMessage | null>(null);
  const [typingThreadIds, setTypingThreadIds] = useState<string[]>([]);

  // New chat by email modal state
  const [newChatOpen, setNewChatOpen] = useState(false);
  const [newEmail, setNewEmail] = useState('');
  const [newName, setNewName] = useState('');
  const [newChatBusy, setNewChatBusy] = useState(false);
  const [newChatError, setNewChatError] = useState('');

  // Statuses (Estats): strictly limited to apunts | mascota | ratxa
  const [statusModalOpen, setStatusModalOpen] = useState(false);
  const [statusKind, setStatusKind] = useState<StudentStatusKind>('apunts');
  const [selectedStatusNoteId, setSelectedStatusNoteId] = useState<string>(notes[0]?.id || '');
  const [selectedStatusMascotId, setSelectedStatusMascotId] = useState<Exclude<MascotId, 'none'> | ''>('');
  const [viewingStatus, setViewingStatus] = useState<StudentStatus | null>(null);
  const [statusFeedback, setStatusFeedback] = useState('');

  const fileRef = useRef<HTMLInputElement | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);
  const onSyncRef = useRef(onSyncCloudMessages);
  const onMarkReadRef = useRef(onMarkChatRead);
  const seenMsgIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    onSyncRef.current = onSyncCloudMessages;
  }, [onSyncCloudMessages]);

  useEffect(() => {
    onMarkReadRef.current = onMarkChatRead;
  }, [onMarkChatRead]);

  const normalizedMe = (myEmail || '').trim().toLowerCase();

  const unlockedMascots = useMemo(() => {
    if (!profile) return [] as Exclude<MascotId, 'none'>[];
    const base = getUnlockedMascots(profile);
    if (profile.mascotId && profile.mascotId !== 'none' && !base.includes(profile.mascotId)) {
      return [profile.mascotId, ...base];
    }
    return base;
  }, [profile]);

  useEffect(() => {
    if (!selectedStatusNoteId && notes.length > 0) {
      setSelectedStatusNoteId(notes[0].id);
    }
  }, [notes, selectedStatusNoteId]);

  useEffect(() => {
    if (!selectedStatusMascotId && unlockedMascots.length > 0) {
      setSelectedStatusMascotId(unlockedMascots[0]);
    }
  }, [unlockedMascots, selectedStatusMascotId]);

  const activeStatuses = useMemo(() => {
    const nowIso = new Date().toISOString();
    return statuses.filter((s) => !s.expiresAtIso || s.expiresAtIso >= nowIso);
  }, [statuses]);

  const visibleThreads = threads.filter((t) => {
    if (filterKind !== 'tots' && t.kind !== filterKind) return false;
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      t.name.toLowerCase().includes(q) ||
      (t.email || '').toLowerCase().includes(q) ||
      t.subtitle.toLowerCase().includes(q)
    );
  });

  const activeThread = threads.find((t) => t.id === activeId) || visibleThreads[0] || null;
  const resolveThreadHours = (t: ConversationThread) =>
    t.officeHours ||
    subjects.find((s) => s.id === t.subjectId)?.officeHours ||
    getOfficeHoursForSubject(t.subjectId || t.id);

  const activeTeacherHours =
    activeThread?.kind === 'professor' ? resolveThreadHours(activeThread) : undefined;
  const activeTeacherAvailable =
    activeThread?.kind === 'professor' ? isWithinOfficeHours(activeTeacherHours) : true;
  const isActiveTeacherTyping = Boolean(
    activeThread && typingThreadIds.includes(activeThread.id),
  );

  useEffect(() => {
    if (initialThreadId) {
      setActiveId(initialThreadId);
      setMobileShowChat(true);
    }
  }, [initialThreadId]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeThread?.id, activeThread?.messages.length, isActiveTeacherTyping]);

  // Real-time Firestore listener for email-based cloud chats (WhatsApp-style read receipts)
  useEffect(() => {
    if (!hasCloudSession || !activeThread?.isCloudSynced || !normalizedMe) return undefined;
    const threadId = activeThread.id;
    let primed = false;
    const unsub = subscribeDirectChatMessages(threadId, normalizedMe, (cloudMsgs) => {
      if (cloudMsgs.length > 0) {
        if (primed) {
          const hasNewIncoming = cloudMsgs.some(
            (m) => m.sender === 'other' && !seenMsgIdsRef.current.has(m.id),
          );
          if (hasNewIncoming) playNotificationSound();
        }
        cloudMsgs.forEach((m) => seenMsgIdsRef.current.add(m.id));
        primed = true;
        onSyncRef.current?.(threadId, cloudMsgs);

        const unreadIncomingIds = cloudMsgs
          .filter(
            (m) =>
              m.sender === 'other' &&
              !(m.readBy || []).map((e) => e.toLowerCase()).includes(normalizedMe),
          )
          .map((m) => m.id);
        if (unreadIncomingIds.length > 0) {
          onMarkReadRef.current?.(threadId, unreadIncomingIds);
        }
      }
    });
    return () => unsub();
  }, [hasCloudSession, activeThread?.id, activeThread?.isCloudSynced, normalizedMe]);

  const handleTeacherReply = async (thread: ConversationThread, messageText: string) => {
    if (!onAppendIncomingMessage) return;
    const hours = resolveThreadHours(thread);
    const available = isWithinOfficeHours(hours);

    // Outside office hours: teacher must stay completely silent (no typing dots, no auto-reply).
    if (!available) {
      return;
    }

    const subjName =
      subjects.find((s) => s.id === thread.subjectId)?.name ||
      thread.name.replace(/^Professor\/a d[e']?\s*/i, '');

    setTypingThreadIds((prev) => (prev.includes(thread.id) ? prev : [...prev, thread.id]));

    try {
      const resp = await fetch('/api/ai/teacher-reply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subjectId: thread.subjectId,
          subjectName: subjName,
          teacherRole: thread.name,
          officeHoursLabel: hours.label,
          studentMessage: messageText,
          history: thread.messages.slice(-8).map((m) => ({ sender: m.sender, text: m.text })),
          language: languageName,
        }),
      });
      const data = await resp.json();
      if (!resp.ok || typeof data.reply !== 'string' || !data.reply.trim()) {
        return;
      }
      onAppendIncomingMessage(thread.id, thread.name, thread.email || '', data.reply.trim());
      playNotificationSound();
    } catch {
      // Keep quiet on transient network failure for realism
    } finally {
      setTypingThreadIds((prev) => prev.filter((id) => id !== thread.id));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeThread || (!input.trim() && !pendingAttachment)) return;
    const messageText = input.trim() || 'Fitxer adjuntat';
    const currentThread = activeThread;
    onSendMessage(
      currentThread.id,
      messageText,
      pendingAttachment || undefined,
      replyingTo
        ? {
            replyToId: replyingTo.id,
            replyToText: replyingTo.text.slice(0, 140),
            replyToSender: replyingTo.sender === 'me' ? 'Tu' : replyingTo.senderName || currentThread.name,
          }
        : undefined,
    );
    playUiSound('click');
    setInput('');
    setPendingAttachment(null);
    setReplyingTo(null);
    setShowEmoji(false);
    setReactionTargetId(null);

    if (currentThread.kind === 'professor') {
      void handleTeacherReply(currentThread, messageText);
    }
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

  const handleCreateChatByEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setNewChatError('');
    const cleanEmail = newEmail.trim().toLowerCase();
    if (!validateEmailFormat(cleanEmail)) {
      setNewChatError('Introdueix un correu electrònic vàlid (ex. amic@savi.cat).');
      return;
    }
    if (normalizedMe && cleanEmail === normalizedMe) {
      setNewChatError('No pots obrir un xat amb el teu propi correu.');
      return;
    }

    const existing = threads.find((t) => t.email?.toLowerCase() === cleanEmail);
    if (existing) {
      setActiveId(existing.id);
      setMobileShowChat(true);
      setNewChatOpen(false);
      setNewEmail('');
      setNewName('');
      return;
    }

    setNewChatBusy(true);
    try {
      const found = hasCloudSession ? await findPublicProfileByEmail(cleanEmail) : null;
      const chatId = makeEmailChatId(myEmail || 'demo@piuapunts.local', cleanEmail);
      const newThread: ConversationThread = {
        id: chatId,
        kind: 'company',
        name: found?.displayName || newName.trim() || cleanEmail.split('@')[0],
        email: cleanEmail,
        subtitle: found ? `${found.school}${found.course ? ` · ${found.course}` : ''}` : cleanEmail,
        school: found?.school,
        mascotId: found?.mascotId || 'none',
        mascotBlendColor: found?.mascotBlendColor || '#FFFFFF',
        isOnline: Boolean(found),
        isCloudSynced: hasCloudSession,
        unread: 0,
        messages: [],
      };
      onCreateEmailThread(newThread);
      setActiveId(newThread.id);
      setMobileShowChat(true);
      setNewChatOpen(false);
      setNewEmail('');
      setNewName('');
    } finally {
      setNewChatBusy(false);
    }
  };

  const handlePublishSelectedStatus = () => {
    if (!onPublishStatus) return;
    setStatusFeedback('');
    const now = new Date();
    const expires = new Date(now.getTime() + 24 * 60 * 60 * 1000);
    const authorMascotId: MascotId = profile?.mascotId || 'none';
    const authorBlendColor = (profile?.mascotBlendColor || '#FFFFFF').toUpperCase();

    let payload: StudentStatus | null = null;
    if (statusKind === 'apunts') {
      const note = notes.find((n) => n.id === selectedStatusNoteId);
      if (!note) {
        setStatusFeedback('Primer puja o crea uns apunts per poder compartir-los a un estat.');
        return;
      }
      const subjName = subjects.find((s) => s.id === note.subjectId)?.name || 'Apunts';
      payload = {
        id: `st-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        authorUid: myUid,
        authorEmail: normalizedMe || 'estudiant@piuapunts.local',
        authorName: myName || 'Estudiant',
        authorMascotId,
        authorBlendColor,
        kind: 'apunts',
        title: note.title,
        subtitle: `${subjName}${note.topic ? ` · ${note.topic}` : ''}`,
        noteId: note.id,
        noteContent: note.content.slice(0, 1200),
        createdAtIso: now.toISOString(),
        expiresAtIso: expires.toISOString(),
      };
    } else if (statusKind === 'mascota') {
      const chosen = selectedStatusMascotId || unlockedMascots[0];
      if (!chosen) {
        setStatusFeedback('Encara no tens cap mascota desbloquejada. Visita la Botiga!');
        return;
      }
      const def = getMascotDef(chosen);
      payload = {
        id: `st-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        authorUid: myUid,
        authorEmail: normalizedMe || 'estudiant@piuapunts.local',
        authorName: myName || 'Estudiant',
        authorMascotId,
        authorBlendColor,
        kind: 'mascota',
        title: `He aconseguit ${def?.name || chosen}!`,
        subtitle: def?.specialty || 'Mascota de PiuApunts',
        mascotId: chosen,
        createdAtIso: now.toISOString(),
        expiresAtIso: expires.toISOString(),
      };
      playMascotSound(chosen, 'celebrating');
    } else {
      const streak = Math.max(0, profile?.streak || 0);
      if (streak <= 0) {
        setStatusFeedback('Completa la teva primera ratxa d’estudi per publicar aquest estat.');
        return;
      }
      payload = {
        id: `st-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        authorUid: myUid,
        authorEmail: normalizedMe || 'estudiant@piuapunts.local',
        authorName: myName || 'Estudiant',
        authorMascotId,
        authorBlendColor,
        kind: 'ratxa',
        title: `Ratxa de ${streak} ${streak === 1 ? 'dia' : 'dies'}!`,
        subtitle: 'Objectiu diari d’estudi completat',
        streakCount: streak,
        createdAtIso: now.toISOString(),
        expiresAtIso: expires.toISOString(),
      };
      playUiSound('streak');
    }

    onPublishStatus(payload);
    setStatusModalOpen(false);
  };

  return (
    <div className="space-y-4 piu-enter">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-[var(--piu-navy)]">Comunicació</h1>
          <p className="text-xs sm:text-sm text-[var(--piu-text-muted)] mt-0.5">
            Xats per correu, estats d’estudi i professorat · El teu correu:{' '}
            <span className="font-mono font-semibold text-[var(--piu-navy)]">{myEmail}</span>
          </p>
        </div>
        <button
          type="button"
          onClick={() => setNewChatOpen(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-[#26364A] dark:bg-[#F5C84C] text-white dark:text-[#1E2B3B] font-bold text-xs sm:text-sm px-4 py-2.5 hover:opacity-95 cursor-pointer"
        >
          <MessageSquarePlus className="w-4 h-4" />
          Nou xat per correu
        </button>
      </div>

      {/* WhatsApp-style Study Statuses Strip (strictly Apunts, Mascota, or Ratxa) */}
      <div className="rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-surface)] px-4 py-3">
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <p className="text-xs font-extrabold text-[var(--piu-navy)]">Estats (només apunts, mascotes o ratxes)</p>
          <span className="text-[10px] font-semibold text-[var(--piu-text-muted)]">
            {activeStatuses.length} {activeStatuses.length === 1 ? 'actiu' : 'actius'} · 24h
          </span>
        </div>
        <div className="flex items-center gap-3 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => {
              setStatusFeedback('');
              setStatusModalOpen(true);
            }}
            className="flex flex-col items-center gap-1 shrink-0 cursor-pointer group"
          >
            <span className="relative w-12 h-12 rounded-full border-2 border-dashed border-[#00A884] bg-[#00A884]/10 flex items-center justify-center group-hover:bg-[#00A884]/20 transition-colors">
              <Plus className="w-5 h-5 text-[#00A884]" />
            </span>
            <span className="text-[10px] font-bold text-[var(--piu-navy)] max-w-[64px] truncate">
              El meu estat
            </span>
          </button>

          {activeStatuses.map((st) => {
            const ringColor =
              st.kind === 'apunts'
                ? 'ring-[#55B8A7]'
                : st.kind === 'mascota'
                  ? 'ring-[#F5C84C]'
                  : 'ring-[#EA580C]';
            const BadgeIcon = st.kind === 'apunts' ? BookOpen : st.kind === 'mascota' ? Sparkles : Flame;
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => setViewingStatus(st)}
                className="flex flex-col items-center gap-1 shrink-0 cursor-pointer"
              >
                <span className={`relative rounded-full p-0.5 ring-2 ${ringColor}`}>
                  <MascotAvatar
                    mascotId={st.kind === 'mascota' && st.mascotId ? st.mascotId : st.authorMascotId}
                    blendColor={st.authorBlendColor}
                    size={42}
                    roundedClassName="rounded-full"
                  />
                  <span className="absolute -bottom-0.5 -end-0.5 w-4 h-4 rounded-full bg-[var(--piu-surface)] border border-[var(--piu-border)] flex items-center justify-center">
                    <BadgeIcon className="w-2.5 h-2.5 text-[var(--piu-navy)]" />
                  </span>
                </span>
                <span className="text-[10px] font-semibold text-[var(--piu-text-muted)] max-w-[66px] truncate">
                  {st.authorEmail === normalizedMe ? 'Tu' : st.authorName.split(' ')[0]}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* WhatsApp-style Split Messenger */}
      <div className="rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-surface)] overflow-hidden grid grid-cols-1 lg:grid-cols-[340px_1fr] h-[64vh] min-h-[480px]">
        {/* Left Sidebar */}
        <aside
          className={`border-e border-[var(--piu-border)] flex flex-col min-h-0 ${
            mobileShowChat ? 'hidden lg:flex' : 'flex'
          }`}
        >
          <div className="p-3 border-b border-[var(--piu-border)] space-y-2.5 bg-[var(--piu-surface)]">
            <div className="relative">
              <Search className="w-4 h-4 text-[var(--piu-text-muted)] absolute start-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cerca per nom o correu..."
                className="w-full rounded-xl bg-[var(--piu-surface-muted)] ps-9 pe-3 py-2 text-xs outline-none"
              />
            </div>

            <div className="grid grid-cols-3 gap-1 rounded-xl bg-[var(--piu-surface-muted)] p-1">
              {(
                [
                  { id: 'tots', label: 'Tots' },
                  { id: 'company', label: 'Companys' },
                  { id: 'professor', label: 'Professorat' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setFilterKind(item.id)}
                  className={`rounded-lg py-1.5 text-[11px] font-bold cursor-pointer ${
                    filterKind === item.id
                      ? 'bg-[var(--piu-surface)] text-[var(--piu-navy)] shadow-xs'
                      : 'text-[var(--piu-text-muted)]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto piu-scroll divide-y divide-[var(--piu-border)]/60">
            {visibleThreads.length === 0 ? (
              <div className="p-6 text-center text-xs text-[var(--piu-text-muted)] space-y-2">
                <Mail className="w-6 h-6 mx-auto opacity-50" />
                <p>No hi ha converses que coincideixin.</p>
                <button
                  type="button"
                  onClick={() => setNewChatOpen(true)}
                  className="font-bold text-[#55B8A7] underline cursor-pointer"
                >
                  Inicia un xat amb un correu
                </button>
              </div>
            ) : (
              visibleThreads.map((t) => {
                const active = activeThread?.id === t.id;
                const last = t.messages[t.messages.length - 1];
                const isTeacher = t.kind === 'professor';
                const hours = isTeacher ? resolveThreadHours(t) : undefined;
                const availableNow = isTeacher ? isWithinOfficeHours(hours) : t.isOnline;
                const isTyping = typingThreadIds.includes(t.id);
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setActiveId(t.id);
                      setMobileShowChat(true);
                      setReactionTargetId(null);
                    }}
                    className={`w-full px-3.5 py-3 text-left flex items-center gap-3 transition-colors cursor-pointer ${
                      active
                        ? 'bg-[var(--piu-yellow-soft)]/70'
                        : 'hover:bg-[var(--piu-surface-muted)]/60'
                    }`}
                  >
                    <div className="relative shrink-0">
                      <MascotAvatar
                        mascotId={t.mascotId || 'none'}
                        blendColor={t.mascotBlendColor || '#FFFFFF'}
                        size={42}
                        roundedClassName="rounded-full"
                      />
                      {availableNow && (
                        <span className="absolute bottom-0 end-0 w-2.5 h-2.5 rounded-full bg-[#22C55E] ring-2 ring-[var(--piu-surface)]" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-[var(--piu-navy)] truncate">
                          {t.name}
                        </span>
                        <span className="text-[10px] text-[var(--piu-text-muted)] shrink-0 tabular-nums">
                          {last?.timestamp || ''}
                        </span>
                      </div>
                      <p className="text-[10px] font-mono text-[#55B8A7] truncate">
                        {isTeacher && hours
                          ? `${hours.label} · ${availableNow ? 'Disponible' : 'Fora d’horari'}`
                          : t.email || t.subtitle}
                      </p>
                      <div className="flex items-center justify-between gap-2 mt-0.5">
                        <p className="text-xs text-[var(--piu-text-muted)] truncate flex items-center gap-1">
                          {last?.sender === 'me' && !isTyping && (
                            last.status === 'sent' ? (
                              <Check className="w-3 h-3 shrink-0" />
                            ) : (
                              <CheckCheck
                                className={`w-3.5 h-3.5 shrink-0 ${
                                  last.status === 'read' ? 'text-[#53BDEB]' : ''
                                }`}
                              />
                            )
                          )}
                          <span className="truncate">
                            {isTyping
                              ? 'escribint...'
                              : last
                                ? last.text
                                : 'Comença a xatejar'}
                          </span>
                        </p>
                        {t.unread > 0 && (
                          <span className="min-w-[18px] h-[18px] rounded-full bg-[#22C55E] text-white text-[10px] font-extrabold flex items-center justify-center px-1 shrink-0 tabular-nums">
                            {t.unread}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Right Conversation Canvas */}
        <section
          className={`flex flex-col min-h-0 ${!mobileShowChat ? 'hidden lg:flex' : 'flex'}`}
        >
          {activeThread ? (
            <>
              {/* Chat Header */}
              <div className="px-4 py-3 border-b border-[var(--piu-border)] bg-[var(--piu-surface)] flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => setMobileShowChat(false)}
                    aria-label="Torna a la llista de xats"
                    className="lg:hidden p-1.5 rounded-lg hover:bg-[var(--piu-surface-muted)] cursor-pointer shrink-0"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <div className="relative shrink-0">
                    <MascotAvatar
                      mascotId={activeThread.mascotId || 'none'}
                      blendColor={activeThread.mascotBlendColor || '#FFFFFF'}
                      size={40}
                      roundedClassName="rounded-full"
                    />
                    {(activeThread.kind === 'professor' ? activeTeacherAvailable : activeThread.isOnline) && (
                      <span className="absolute bottom-0 end-0 w-2.5 h-2.5 rounded-full bg-[#22C55E] ring-2 ring-[var(--piu-surface)]" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-sm font-extrabold text-[var(--piu-navy)] truncate">
                      {activeThread.name}
                    </h2>
                    {activeThread.kind === 'professor' && activeTeacherHours ? (
                      <p className="text-[11px] text-[var(--piu-text-muted)] truncate flex items-center gap-1.5">
                        <Clock className="w-3 h-3 shrink-0" />
                        <span>
                          {isActiveTeacherTyping
                            ? 'escribint...'
                            : `Horari de dubtes: ${activeTeacherHours.label} (${
                                activeTeacherAvailable ? 'Disponible ara' : 'Fora d’horari'
                              })`}
                        </span>
                      </p>
                    ) : (
                      <p className="text-[11px] text-[var(--piu-text-muted)] truncate font-mono">
                        {activeThread.email || activeThread.subtitle}
                        {activeThread.isOnline ? ' · en línia' : ''}
                      </p>
                    )}
                  </div>
                </div>

                {activeThread.kind === 'company' && (
                  <button
                    type="button"
                    onClick={() => onChallengeFriend(activeThread.email || activeThread.name)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#F5C84C] text-[#1E2B3B] text-xs font-bold px-3.5 py-2 hover:brightness-95 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Swords className="w-3.5 h-3.5" />
                    Envia repte
                  </button>
                )}
              </div>

              {/* WhatsApp-style Message Feed */}
              <div className="flex-1 overflow-y-auto piu-scroll p-4 sm:p-5 space-y-3 piu-wa-pattern">
                <div className="flex justify-center mb-2">
                  <span className="rounded-lg bg-[var(--piu-surface)]/90 border border-[var(--piu-border)] px-3 py-1 text-[10px] font-semibold text-[var(--piu-text-muted)] shadow-2xs">
                    {activeThread.kind === 'professor' && activeTeacherHours
                      ? `Tutoria de ${activeThread.name} · Horari ${activeTeacherHours.label}`
                      : activeThread.isCloudSynced
                        ? 'Sincronitzat al núvol amb Web i App Android'
                        : 'Conversa guardada localment · connecta el teu compte per sincronitzar'}
                  </span>
                </div>

                {activeThread.messages.length === 0 && (
                  <div className="text-center py-8">
                    <p className="inline-block rounded-xl bg-[var(--piu-surface)]/90 px-4 py-2 text-xs text-[var(--piu-text-muted)] shadow-2xs">
                      Escriu el primer missatge a {activeThread.name} ({activeThread.email}).
                    </p>
                  </div>
                )}

                {activeThread.messages.map((msg) => {
                  const isMe = msg.sender === 'me';
                  const reactionEntries = Object.entries(msg.reactions || {}).filter(
                    ([, users]) => Array.isArray(users) && users.length > 0,
                  );
                  const showReactBar = reactionTargetId === msg.id;

                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${isMe ? 'items-end' : 'items-start'} piu-enter`}
                    >
                      <div
                        className={`group flex ${isMe ? 'justify-end' : 'justify-start'} items-end gap-1.5 w-full relative`}
                      >
                        {isMe && (
                          <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                            <button
                              type="button"
                              onClick={() => setReactionTargetId(showReactBar ? null : msg.id)}
                              aria-label="Reacciona amb emoji"
                              className="p-1 rounded-lg bg-[var(--piu-surface)]/90 text-[var(--piu-text-muted)] hover:text-[var(--piu-navy)] cursor-pointer"
                            >
                              <Smile className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setReplyingTo(msg)}
                              aria-label="Respon a aquest missatge"
                              className="p-1 rounded-lg bg-[var(--piu-surface)]/90 text-[var(--piu-text-muted)] hover:text-[var(--piu-navy)] cursor-pointer"
                            >
                              <Reply className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}

                        <div
                          className={`max-w-[82%] sm:max-w-[70%] rounded-2xl px-3.5 py-2.5 text-sm shadow-2xs relative ${
                            isMe
                              ? 'bg-[#D9FDD3] dark:bg-[#005C4B] text-[#111B21] dark:text-[#E9EDEF] rounded-tr-xs'
                              : 'bg-white dark:bg-[#202C33] text-[#111B21] dark:text-[#E9EDEF] rounded-tl-xs'
                          }`}
                        >
                          {showReactBar && (
                            <div
                              className={`absolute -top-10 z-20 flex items-center gap-0.5 rounded-full border border-[var(--piu-border)] bg-[var(--piu-surface)] px-1.5 py-1 shadow-lg ${
                                isMe ? 'end-0' : 'start-0'
                              }`}
                            >
                              {REACTION_EMOJIS.map((em) => (
                                <button
                                  key={em}
                                  type="button"
                                  onClick={() => {
                                    onToggleReaction?.(activeThread.id, msg.id, em);
                                    setReactionTargetId(null);
                                    playUiSound('click');
                                  }}
                                  className="text-base px-1 py-0.5 rounded-full hover:bg-[var(--piu-surface-muted)] cursor-pointer"
                                >
                                  {em}
                                </button>
                              ))}
                            </div>
                          )}

                          {msg.replyToText && (
                            <div className="mb-1.5 rounded-lg border-s-2 border-[#00A884] bg-black/5 dark:bg-white/10 px-2.5 py-1 text-[11px]">
                              <p className="font-bold text-[#0F766E] dark:text-[#6EE7B7]">
                                {msg.replyToSender || 'Missatge'}
                              </p>
                              <p className="truncate opacity-80">{msg.replyToText}</p>
                            </div>
                          )}

                          {isMe ? (
                            <p className="whitespace-pre-wrap break-words">{msg.text}</p>
                          ) : (
                            <RichText content={msg.text} />
                          )}

                          {msg.challengeUrl && (
                            <div className="mt-2 rounded-xl border border-[#F5C84C] bg-[#FFFDF5] dark:bg-[#1A2634] p-2.5 flex items-center justify-between gap-2 text-xs">
                              <div className="flex items-center gap-2 min-w-0">
                                <Swords className="w-4 h-4 text-[#D97706] shrink-0" />
                                <span className="font-bold text-[var(--piu-navy)] truncate">
                                  {msg.challengeTitle || 'Repte de PiuApunts'}
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  if (onOpenChallengeUrl) {
                                    onOpenChallengeUrl(msg.challengeUrl!);
                                  } else {
                                    window.location.href = msg.challengeUrl!;
                                  }
                                }}
                                className="rounded-lg bg-[#F5C84C] text-[#1E2B3B] font-bold px-2.5 py-1 text-[11px] cursor-pointer whitespace-nowrap shrink-0"
                              >
                                Juga
                              </button>
                            </div>
                          )}

                          {msg.attachment && (
                            <div className="mt-1.5 inline-flex items-center gap-1.5 text-[11px] font-mono rounded-lg px-2 py-1 bg-black/5 dark:bg-white/10">
                              <Paperclip className="w-3 h-3" />
                              {msg.attachment.name} · {msg.attachment.sizeLabel}
                            </div>
                          )}

                          <div className="flex items-center justify-end gap-1 mt-1 text-[10px] opacity-75 tabular-nums">
                            <span>{msg.timestamp}</span>
                            {isMe && (
                              msg.status === 'sent' ? (
                                <Check className="w-3.5 h-3.5 opacity-75" />
                              ) : (
                                <CheckCheck
                                  className={`w-3.5 h-3.5 ${
                                    msg.status === 'read' ? 'text-[#53BDEB]' : 'opacity-75'
                                  }`}
                                />
                              )
                            )}
                          </div>
                        </div>

                        {!isMe && (
                          <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                            <button
                              type="button"
                              onClick={() => setReactionTargetId(showReactBar ? null : msg.id)}
                              aria-label="Reacciona amb emoji"
                              className="p-1 rounded-lg bg-[var(--piu-surface)]/90 text-[var(--piu-text-muted)] hover:text-[var(--piu-navy)] cursor-pointer"
                            >
                              <Smile className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setReplyingTo(msg)}
                              aria-label="Respon a aquest missatge"
                              className="p-1 rounded-lg bg-[var(--piu-surface)]/90 text-[var(--piu-text-muted)] hover:text-[var(--piu-navy)] cursor-pointer"
                            >
                              <Reply className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>

                      {reactionEntries.length > 0 && (
                        <div className={`flex flex-wrap gap-1 mt-1 ${isMe ? 'pe-1' : 'ps-1'}`}>
                          {reactionEntries.map(([emoji, users]) => {
                            const iReacted = users.includes(normalizedMe);
                            return (
                              <button
                                key={emoji}
                                type="button"
                                onClick={() => {
                                  onToggleReaction?.(activeThread.id, msg.id, emoji);
                                  playUiSound('click');
                                }}
                                className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-bold cursor-pointer transition-colors ${
                                  iReacted
                                    ? 'border-[#00A884] bg-[#00A884]/15 text-[var(--piu-navy)]'
                                    : 'border-[var(--piu-border)] bg-[var(--piu-surface)] text-[var(--piu-text-muted)]'
                                }`}
                              >
                                <span>{emoji}</span>
                                <span className="tabular-nums text-[10px]">{users.length}</span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}

                {/* WhatsApp-style typing dots animation (only when teacher is actually online & replying) */}
                {isActiveTeacherTyping && (
                  <div className="flex justify-start piu-enter">
                    <div className="rounded-2xl rounded-tl-xs bg-white dark:bg-[#202C33] px-4 py-3 shadow-2xs flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-[#8696A0] animate-bounce" />
                      <span
                        className="w-2 h-2 rounded-full bg-[#8696A0] animate-bounce"
                        style={{ animationDelay: '0.16s' }}
                      />
                      <span
                        className="w-2 h-2 rounded-full bg-[#8696A0] animate-bounce"
                        style={{ animationDelay: '0.32s' }}
                      />
                    </div>
                  </div>
                )}

                <div ref={endRef} />
              </div>

              {/* Composer */}
              <form
                onSubmit={handleSubmit}
                className="px-3 py-2.5 border-t border-[var(--piu-border)] bg-[var(--piu-surface)] space-y-2 relative"
              >
                {showEmoji && (
                  <div className="flex flex-wrap gap-1 rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] p-2">
                    {QUICK_EMOJIS.map((em) => (
                      <button
                        key={em}
                        type="button"
                        onClick={() => setInput((prev) => prev + em)}
                        className="text-lg px-1.5 py-0.5 rounded-lg hover:bg-[var(--piu-surface-muted)] cursor-pointer"
                      >
                        {em}
                      </button>
                    ))}
                  </div>
                )}

                {activeThread.kind === 'professor' && (
                  <div className="flex flex-wrap gap-1.5">
                    {TEACHER_QUICK_PROMPTS.map((chip) => (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => setInput(chip)}
                        className="rounded-lg border border-[var(--piu-border)] bg-[var(--piu-canvas)] px-2.5 py-1 text-[11px] font-medium text-[var(--piu-text-muted)] hover:text-[var(--piu-navy)] cursor-pointer"
                      >
                        {chip}
                      </button>
                    ))}
                  </div>
                )}

                {replyingTo && (
                  <div className="flex items-center justify-between gap-2 rounded-xl border-s-4 border-[#00A884] bg-[var(--piu-canvas)] px-3 py-1.5 text-xs">
                    <div className="min-w-0">
                      <p className="font-bold text-[#0F766E] dark:text-[#6EE7B7]">
                        Responent a {replyingTo.sender === 'me' ? 'tu' : replyingTo.senderName || activeThread.name}
                      </p>
                      <p className="truncate text-[var(--piu-text-muted)]">{replyingTo.text}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setReplyingTo(null)}
                      className="p-1 rounded hover:bg-[var(--piu-surface-muted)] cursor-pointer shrink-0"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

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
                  <button
                    type="button"
                    onClick={() => setShowEmoji((v) => !v)}
                    aria-label="Afegeix emoji"
                    className="p-2 rounded-xl hover:bg-[var(--piu-surface-muted)] cursor-pointer shrink-0"
                  >
                    <Smile className="w-5 h-5 text-[var(--piu-text-muted)]" />
                  </button>
                  <input ref={fileRef} type="file" className="hidden" onChange={handleFilePick} />
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    aria-label="Adjunta un fitxer"
                    className="p-2 rounded-xl hover:bg-[var(--piu-surface-muted)] cursor-pointer shrink-0"
                  >
                    <Paperclip className="w-5 h-5 text-[var(--piu-text-muted)]" />
                  </button>
                  <input
                    type="text"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder={
                      activeThread.kind === 'professor'
                        ? activeTeacherAvailable
                          ? `Pregunta un dubte concret...`
                          : `Fora d'horari (${activeTeacherHours?.label}) — no respondrà fins a tornar`
                        : `Missatge per a ${activeThread.name}...`
                    }
                    className="flex-1 rounded-full border border-[var(--piu-border)] bg-[var(--piu-canvas)] px-4 py-2 text-sm outline-none"
                  />
                  <button
                    type="submit"
                    disabled={!input.trim() && !pendingAttachment}
                    aria-label="Envia missatge"
                    className="w-10 h-10 rounded-full bg-[#00A884] text-white flex items-center justify-center hover:brightness-95 disabled:opacity-45 cursor-pointer shrink-0"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </div>
              </form>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-sm text-[var(--piu-text-muted)] gap-3 piu-wa-pattern">
              <div className="rounded-2xl bg-[var(--piu-surface)] border border-[var(--piu-border)] p-6 max-w-sm shadow-xs space-y-2">
                <Mail className="w-8 h-8 text-[#55B8A7] mx-auto" />
                <p className="font-bold text-[var(--piu-navy)]">Selecciona un xat o crea&apos;n un de nou</p>
                <p className="text-xs">
                  Només necessites el correu electrònic del teu company o companya de PiuApunts.
                </p>
                <button
                  type="button"
                  onClick={() => setNewChatOpen(true)}
                  className="mt-2 rounded-xl bg-[#F5C84C] text-[#1E2B3B] font-bold text-xs px-4 py-2 cursor-pointer"
                >
                  Nou xat per correu
                </button>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Publish Study Status Modal (STRICTLY Apunts, Mascota, or Ratxa) */}
      {statusModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-surface)] p-5 space-y-4 shadow-2xl piu-enter">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-extrabold text-[var(--piu-navy)]">Publica un estat (24h)</h2>
              <button
                type="button"
                onClick={() => setStatusModalOpen(false)}
                className="p-1 rounded-lg hover:bg-[var(--piu-surface-muted)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[var(--piu-text-muted)]">
              Als estats de PiuApunts només pots compartir apunts, una mascota aconseguida o la teva ratxa completada.
            </p>

            <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-[var(--piu-surface-muted)] p-1">
              {(
                [
                  { id: 'apunts', label: 'Apunts', icon: BookOpen },
                  { id: 'mascota', label: 'Mascota', icon: Sparkles },
                  { id: 'ratxa', label: 'Ratxa', icon: Flame },
                ] as const
              ).map((item) => {
                const Icon = item.icon;
                const active = statusKind === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setStatusKind(item.id);
                      setStatusFeedback('');
                    }}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold cursor-pointer ${
                      active
                        ? 'bg-[var(--piu-surface)] text-[var(--piu-navy)] shadow-xs'
                        : 'text-[var(--piu-text-muted)]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {item.label}
                  </button>
                );
              })}
            </div>

            {statusKind === 'apunts' && (
              <div className="space-y-2">
                <label className="text-xs font-bold text-[var(--piu-navy)] block">
                  Tria uns apunts teus per compartir:
                </label>
                {notes.length === 0 ? (
                  <p className="text-xs text-[var(--piu-text-muted)] rounded-xl border border-[var(--piu-border)] p-3">
                    No tens cap apunt guardat encara.
                  </p>
                ) : (
                  <select
                    value={selectedStatusNoteId}
                    onChange={(e) => setSelectedStatusNoteId(e.target.value)}
                    className="w-full rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] px-3 py-2 text-xs font-semibold"
                  >
                    {notes.map((n) => (
                      <option key={n.id} value={n.id}>
                        {n.title} ({n.topic || 'General'})
                      </option>
                    ))}
                  </select>
                )}
              </div>
            )}

            {statusKind === 'mascota' && (
              <div className="space-y-2">
                <label className="text-xs font-bold text-[var(--piu-navy)] block">
                  Tria una mascota aconseguida:
                </label>
                {unlockedMascots.length === 0 ? (
                  <p className="text-xs text-[var(--piu-text-muted)] rounded-xl border border-[var(--piu-border)] p-3">
                    Encara no has comprat cap mascota. Ves a la Botiga per desbloquejar-ne una!
                  </p>
                ) : (
                  <div className="grid grid-cols-3 gap-2">
                    {unlockedMascots.map((mid) => {
                      const def = getMascotDef(mid);
                      const active = selectedStatusMascotId === mid;
                      return (
                        <button
                          key={mid}
                          type="button"
                          onClick={() => setSelectedStatusMascotId(mid)}
                          className={`rounded-xl border p-2.5 flex flex-col items-center gap-1 cursor-pointer ${
                            active
                              ? 'border-[#F5C84C] bg-[var(--piu-yellow-soft)]'
                              : 'border-[var(--piu-border)]'
                          }`}
                        >
                          <MascotAvatar
                            mascotId={mid}
                            blendColor={profile?.mascotBlendColor}
                            size={44}
                            roundedClassName="rounded-xl"
                          />
                          <span className="text-[11px] font-bold text-[var(--piu-navy)] truncate max-w-full">
                            {def?.name || mid}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {statusKind === 'ratxa' && (
              <div className="rounded-2xl border border-[#EA580C]/40 bg-orange-50 dark:bg-orange-950/30 p-4 flex items-center gap-3">
                <Flame className="w-8 h-8 text-[#EA580C] shrink-0" />
                <div>
                  <p className="text-sm font-extrabold text-[var(--piu-navy)]">
                    Ratxa de {profile?.streak || 0} {(profile?.streak || 0) === 1 ? 'dia' : 'dies'}
                  </p>
                  <p className="text-xs text-[var(--piu-text-muted)]">
                    Comparteix la teva constància diària amb la classe.
                  </p>
                </div>
              </div>
            )}

            {statusFeedback && (
              <p className="text-xs font-semibold text-red-600 dark:text-red-400">{statusFeedback}</p>
            )}

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setStatusModalOpen(false)}
                className="rounded-xl border border-[var(--piu-border)] text-xs font-semibold px-4 py-2 cursor-pointer"
              >
                Cancel·la
              </button>
              <button
                type="button"
                onClick={handlePublishSelectedStatus}
                className="rounded-xl bg-[#00A884] text-white font-bold text-xs px-4 py-2 cursor-pointer"
              >
                Publica estat
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Status Viewer Modal */}
      {viewingStatus && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-3xl border border-[var(--piu-border)] bg-[var(--piu-surface)] overflow-hidden shadow-2xl piu-enter">
            <div className="h-1 bg-[var(--piu-border)]">
              <div className="h-full bg-[#00A884] w-full" />
            </div>
            <div className="p-4 flex items-center justify-between border-b border-[var(--piu-border)]">
              <div className="flex items-center gap-2.5 min-w-0">
                <MascotAvatar
                  mascotId={viewingStatus.authorMascotId}
                  blendColor={viewingStatus.authorBlendColor}
                  size={34}
                  roundedClassName="rounded-full"
                />
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-[var(--piu-navy)] truncate">
                    {viewingStatus.authorName}
                  </p>
                  <p className="text-[10px] text-[var(--piu-text-muted)] uppercase font-semibold">
                    {viewingStatus.kind === 'apunts'
                      ? 'Apunts compartits'
                      : viewingStatus.kind === 'mascota'
                        ? 'Mascota aconseguida'
                        : 'Ratxa completada'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1">
                {viewingStatus.authorEmail === normalizedMe && onDeleteStatus && (
                  <button
                    type="button"
                    aria-label="Elimina estat"
                    onClick={() => {
                      onDeleteStatus(viewingStatus.id);
                      setViewingStatus(null);
                    }}
                    className="p-1.5 rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setViewingStatus(null)}
                  className="p-1.5 rounded-lg hover:bg-[var(--piu-surface-muted)] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-6 text-center space-y-4">
              {viewingStatus.kind === 'mascota' && viewingStatus.mascotId && (
                <div className="flex justify-center">
                  <MascotAvatar
                    mascotId={viewingStatus.mascotId}
                    variant="celebrating"
                    blendColor={viewingStatus.authorBlendColor}
                    size={128}
                    floating
                    interactiveSound
                  />
                </div>
              )}
              {viewingStatus.kind === 'ratxa' && (
                <div className="w-20 h-20 rounded-full bg-orange-100 dark:bg-orange-950/50 mx-auto flex items-center justify-center">
                  <Flame className="w-10 h-10 text-[#EA580C]" />
                </div>
              )}
              {viewingStatus.kind === 'apunts' && (
                <div className="w-16 h-16 rounded-2xl bg-[var(--piu-teal-soft)] mx-auto flex items-center justify-center">
                  <BookOpen className="w-8 h-8 text-[#55B8A7]" />
                </div>
              )}

              <div>
                <h3 className="text-lg font-extrabold text-[var(--piu-navy)]">{viewingStatus.title}</h3>
                <p className="text-xs font-semibold text-[#55B8A7] mt-1">{viewingStatus.subtitle}</p>
              </div>

              {viewingStatus.kind === 'apunts' && viewingStatus.noteContent && (
                <div className="rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] p-3.5 text-start text-xs text-[var(--piu-text)] max-h-48 overflow-y-auto whitespace-pre-wrap">
                  {viewingStatus.noteContent}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* New Chat by Email Modal */}
      {newChatOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateChatByEmail}
            className="w-full max-w-md rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-surface)] p-5 space-y-4 shadow-2xl piu-enter"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-extrabold text-[var(--piu-navy)] flex items-center gap-2">
                <Mail className="w-4 h-4 text-[#55B8A7]" />
                Nou xat per correu electrònic
              </h2>
              <button
                type="button"
                onClick={() => setNewChatOpen(false)}
                className="p-1 rounded-lg hover:bg-[var(--piu-surface-muted)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[var(--piu-text-muted)]">
              Igual que WhatsApp, però amb correus de PiuApunts en comptes de números de telèfon.
            </p>
            <div className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-[var(--piu-text-muted)] block mb-1">
                  Correu electrònic *
                </label>
                <input
                  type="email"
                  required
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="exemple@savi.cat"
                  className="w-full rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] px-3.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-[var(--piu-text-muted)] block mb-1">
                  Nom (opcional si ja té compte)
                </label>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Ex. Marc V."
                  className="w-full rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] px-3.5 py-2 text-sm"
                />
              </div>
              {newChatError && (
                <p className="text-xs font-medium text-red-600 dark:text-red-400">{newChatError}</p>
              )}
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setNewChatOpen(false)}
                className="rounded-xl border border-[var(--piu-border)] text-xs font-semibold px-4 py-2 cursor-pointer"
              >
                Cancel·la
              </button>
              <button
                type="submit"
                disabled={newChatBusy}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#00A884] text-white font-bold text-xs px-4 py-2 disabled:opacity-60 cursor-pointer"
              >
                {newChatBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Obrir xat
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
