import { useEffect, useRef, useState } from 'react';
import {
  BellRing,
  BookOpen,
  ExternalLink,
  FileAudio,
  FileText,
  FolderOpen,
  Globe,
  History,
  Link2,
  Loader2,
  Paperclip,
  Plus,
  RotateCw,
  Save,
  Send,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { applyMascotCatchphrase, getAiThinkingPhrases, getMascotDef } from '../../data/mascots';
import { getLanguageMeta, getTranslations } from '../../i18n/translations';
import type {
  AiBackgroundJob,
  AiChatMessage,
  AiChatThread,
  AiFlashcard,
  AiStudioTab,
  AppLanguage,
  ConceptMapDocument,
  OutlineDocument,
  QuizQuestion,
  StudyNote,
  SubjectData,
  UserProfile,
} from '../../types/piu';
import { MascotAvatar } from '../MascotAvatar';
import { RichText } from '../RichText';
import { TypingText } from '../TypingText';

export interface AiStudioSharedState {
  activeTab: AiStudioTab;
  activeThreadId: string | null;
  busyChatThreadIds: string[];
  toolBusy: string | null;
  toolError: string;
  generatedTitle: string;
  generatedText: string;
  generatedOutline?: OutlineDocument | null;
  generatedConceptMap?: ConceptMapDocument | null;
  generatedCards: AiFlashcard[];
  pendingQuiz: {
    title: string;
    subjectId: string;
    subjectName: string;
    topic: string;
    questions: QuizQuestion[];
  } | null;
  researchBusy: boolean;
  researchError: string;
  researchReport: string;
  researchCitations: Array<{ title: string; url: string }>;
  researchModeNote: string;
  fileBusy: boolean;
  fileError: string;
  fileResult: string;
  fileResultName: string;
  activeJobs: AiBackgroundJob[];
}

interface AiStudioViewProps {
  profile: UserProfile;
  language: AppLanguage;
  subjects: SubjectData[];
  notes: StudyNote[];
  chatThreads: AiChatThread[];
  sharedState: AiStudioSharedState;
  initialSubjectId?: string;
  initialNoteId?: string;
  browserNotificationsEnabled: boolean;
  onChangeActiveTab: (tab: AiStudioTab) => void;
  onChangeActiveThreadId: (threadId: string | null) => void;
  onEnableBrowserNotifications: () => Promise<void>;
  onUpsertChatThread: (thread: AiChatThread) => void;
  onDeleteChatThread: (chatId: string) => void;
  onSaveGeneratedNote: (note: StudyNote) => void;
  onOpenOrganizedNote?: (subjectId: string) => void;
  onLaunchPendingQuiz: () => void;
  onRunChat: (params: {
    threadId: string;
    subjectId: string;
    subjectName: string;
    topic: string;
    title: string;
    prompt: string;
    baseHistory: AiChatMessage[];
    thinkingLevel: 'low' | 'medium' | 'high';
    selectedNotes: Array<{ title: string; topic: string; content: string }>;
    languageName: string;
    attachment?: {
      fileName: string;
      mimeType: string;
      base64Data: string;
    };
  }) => void;
  onRunTool: (params: {
    tool: 'resum' | 'esquema' | 'mapa' | 'targetes' | 'test';
    subjectId: string;
    subjectName: string;
    subjectShortName: string;
    topic: string;
    difficulty: string;
    sourceTitle: string;
    sourceContent: string;
    languageName: string;
  }) => void;
  onRunResearch: (params: {
    topic: string;
    subjectName: string;
    languageName: string;
  }) => void;
  onRunFileAnalysis: (params: {
    fileName: string;
    mimeType: string;
    base64Data: string;
    isAudio: boolean;
    prompt?: string;
    subjectName: string;
  }) => void;
  onSetFileError: (msg: string) => void;
  onSetToolError: (msg: string) => void;
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const idx = result.indexOf(',');
      resolve(idx >= 0 ? result.slice(idx + 1) : result);
    };
    reader.onerror = () => reject(new Error("No s'ha pogut llegir el fitxer."));
    reader.readAsDataURL(file);
  });
}

function makeWelcomeMessage(): AiChatMessage {
  return {
    id: 'welcome-ai',
    role: 'assistant',
    text: `Hola! Sóc l'assistent d'**Estudi IA de PiuApunts**. Selecciona els teus apunts i pregunta'm qualsevol dubte: et respondré pas a pas en l'idioma que hagis triat.`,
    timestamp: 'Ara',
    modelLabel: 'Equilibrat',
  };
}

export function AiStudioView({
  profile,
  language,
  subjects,
  notes,
  chatThreads,
  sharedState,
  initialSubjectId,
  initialNoteId,
  browserNotificationsEnabled,
  onChangeActiveTab,
  onChangeActiveThreadId,
  onEnableBrowserNotifications,
  onUpsertChatThread,
  onDeleteChatThread,
  onSaveGeneratedNote,
  onOpenOrganizedNote,
  onLaunchPendingQuiz,
  onRunChat,
  onRunTool,
  onRunResearch,
  onRunFileAnalysis,
  onSetFileError,
  onSetToolError,
}: AiStudioViewProps) {
  const t = getTranslations(language);
  const langMeta = getLanguageMeta(language);
  const {
    activeTab: tab,
    activeThreadId,
    busyChatThreadIds,
    toolBusy,
    toolError,
    generatedTitle,
    generatedText,
    generatedOutline,
    generatedConceptMap,
    generatedCards,
    pendingQuiz,
    researchBusy,
    researchError,
    researchReport,
    researchCitations,
    researchModeNote,
    fileBusy,
    fileError,
    fileResult,
    fileResultName,
    activeJobs,
  } = sharedState;

  const activeThread = activeThreadId
    ? chatThreads.find((th) => th.id === activeThreadId) || null
    : chatThreads[0] || null;
  const resolvedThreadId = activeThread?.id || activeThreadId;

  const [subjectId, setSubjectId] = useState(
    initialSubjectId || activeThread?.subjectId || subjects[0]?.id || 'matematiques',
  );
  const [historyFilterSubject, setHistoryFilterSubject] = useState<string>('totes');
  const [threadTopic, setThreadTopic] = useState<string>(() => activeThread?.topic || '');
  const [selectedNoteIds, setSelectedNoteIds] = useState<string[]>(() =>
    initialNoteId ? [initialNoteId] : notes[0] ? [notes[0].id] : [],
  );
  const [thinkingLevel, setThinkingLevel] = useState<'low' | 'medium' | 'high'>('medium');

  // Local UI-only states (inputs, direct attachment, thinking phrase rotation)
  const [chatInput, setChatInput] = useState('');
  const [chatAttachment, setChatAttachment] = useState<{
    fileName: string;
    mimeType: string;
    base64Data: string;
    sizeLabel: string;
  } | null>(null);
  const [chatAttachError, setChatAttachError] = useState('');
  const [chatDragging, setChatDragging] = useState(false);
  const [thinkingPhraseIdx, setThinkingPhraseIdx] = useState(0);
  const [finishedTypingIds, setFinishedTypingIds] = useState<Record<string, boolean>>({});
  const [flippedMap, setFlippedMap] = useState<Record<number, boolean>>({});
  const [savedFeedback, setSavedFeedback] = useState('');
  const [researchTopic, setResearchTopic] = useState('');
  const [filePrompt, setFilePrompt] = useState('');
  const [notifPerm, setNotifPerm] = useState<string>(() =>
    typeof window !== 'undefined' && 'Notification' in window
      ? Notification.permission
      : 'unsupported',
  );

  const [editableOutline, setEditableOutline] = useState<OutlineDocument | null>(null);
  const [editableMap, setEditableMap] = useState<ConceptMapDocument | null>(null);
  const [selectedMapNodeId, setSelectedMapNodeId] = useState<string | null>(null);
  const [connectFromId, setConnectFromId] = useState<string>('');
  const [connectToId, setConnectToId] = useState<string>('');
  const [connectLabel, setConnectLabel] = useState<string>('es relaciona amb');
  const draggingNodeRef = useRef<{ id: string; startX: number; startY: number } | null>(null);
  const svgMapRef = useRef<SVGSVGElement | null>(null);

  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const chatFileRef = useRef<HTMLInputElement | null>(null);

  const hasMascot = Boolean(profile.mascotId && profile.mascotId !== 'none');
  const mascotDef = getMascotDef(profile.mascotId);
  const displayMascotName = profile.mascotName || mascotDef?.name || 'Sense mascota';
  const thinkingPhrases = getAiThinkingPhrases(language, profile.mascotId, profile.mascotName);

  const messages: AiChatMessage[] =
    activeThread && activeThread.messages.length > 0
      ? activeThread.messages
      : [makeWelcomeMessage()];
  const currentChatBusy = resolvedThreadId ? busyChatThreadIds.includes(resolvedThreadId) : false;

  useEffect(() => {
    if (!currentChatBusy) {
      setThinkingPhraseIdx(0);
      return;
    }
    const timer = window.setInterval(() => {
      setThinkingPhraseIdx((idx) => (idx + 1) % thinkingPhrases.length);
    }, 2400);
    return () => window.clearInterval(timer);
  }, [currentChatBusy, thinkingPhrases.length]);

  useEffect(() => {
    if (initialSubjectId) setSubjectId(initialSubjectId);
  }, [initialSubjectId]);

  useEffect(() => {
    if (initialNoteId) {
      setSelectedNoteIds((prev) =>
        prev.includes(initialNoteId) ? prev : [initialNoteId, ...prev.slice(0, 4)],
      );
    }
  }, [initialNoteId]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, currentChatBusy, resolvedThreadId]);

  useEffect(() => {
    setFlippedMap({});
  }, [generatedTitle, generatedCards.length]);

  useEffect(() => {
    setEditableOutline(
      generatedOutline ? JSON.parse(JSON.stringify(generatedOutline)) : null,
    );
  }, [generatedOutline]);

  useEffect(() => {
    if (generatedConceptMap) {
      const cloned: ConceptMapDocument = JSON.parse(JSON.stringify(generatedConceptMap));
      setEditableMap(cloned);
      setSelectedMapNodeId(cloned.nodes[0]?.id || null);
      setConnectFromId(cloned.nodes[0]?.id || '');
      setConnectToId(cloned.nodes[1]?.id || cloned.nodes[0]?.id || '');
    } else {
      setEditableMap(null);
      setSelectedMapNodeId(null);
    }
  }, [generatedConceptMap]);

  const activeSubject = subjects.find((s) => s.id === subjectId) || subjects[0];
  const selectedNotes = notes.filter((n) => selectedNoteIds.includes(n.id));
  const filteredThreads = [...chatThreads]
    .filter((th) => historyFilterSubject === 'totes' || th.subjectId === historyFilterSubject)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  const startNewChat = () => {
    const newId = `chat-${Date.now()}`;
    const welcome = makeWelcomeMessage();
    const cleanTopic = selectedNotes[0]?.topic || activeSubject?.topics[0]?.title || 'General';
    const newThread: AiChatThread = {
      id: newId,
      title: `${activeSubject?.shortName || 'Estudi'} · ${cleanTopic}`.slice(0, 80),
      subjectId,
      topic: cleanTopic,
      messages: [welcome],
      updatedAt: new Date().toISOString(),
    };
    onUpsertChatThread(newThread);
    onChangeActiveThreadId(newId);
    setThreadTopic(cleanTopic);
    onChangeActiveTab('xat');
  };

  const openChatThread = (thread: AiChatThread) => {
    onChangeActiveThreadId(thread.id);
    setSubjectId(thread.subjectId);
    setThreadTopic(thread.topic);
    onChangeActiveTab('xat');
  };

  const handleDeleteThread = (chatId: string) => {
    onDeleteChatThread(chatId);
    if (resolvedThreadId === chatId) {
      const next = chatThreads.find((th) => th.id !== chatId) || null;
      if (next) {
        onChangeActiveThreadId(next.id);
        setSubjectId(next.subjectId);
        setThreadTopic(next.topic);
      } else {
        onChangeActiveThreadId(null);
        setThreadTopic('');
      }
    }
  };

  const toggleNote = (id: string) => {
    setSelectedNoteIds((prev) =>
      prev.includes(id)
        ? prev.filter((item) => item !== id)
        : prev.length >= 5
          ? [...prev.slice(1), id]
          : [...prev, id],
    );
  };

  const attachFileToChat = async (file: File) => {
    setChatAttachError('');
    if (file.size > 8 * 1024 * 1024) {
      setChatAttachError('El fitxer supera el màxim de 8 MB.');
      return;
    }
    const allowed = [
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      'text/plain',
      'image/png',
      'image/jpeg',
      'image/webp',
    ];
    const mimeType =
      file.type ||
      (file.name.toLowerCase().endsWith('.txt') || file.name.toLowerCase().endsWith('.md')
        ? 'text/plain'
        : file.name.toLowerCase().endsWith('.pdf')
          ? 'application/pdf'
          : '');
    if (!allowed.includes(mimeType)) {
      setChatAttachError('Format compatible: PDF, DOCX, TXT, PNG, JPG o WEBP.');
      return;
    }
    try {
      const base64Data = await fileToBase64(file);
      const kb = Math.max(1, Math.round(file.size / 1024));
      setChatAttachment({
        fileName: file.name,
        mimeType,
        base64Data,
        sizeLabel: kb >= 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${kb} KB`,
      });
    } catch {
      setChatAttachError("No s'ha pogut llegir el fitxer.");
    }
  };

  const handleSendChat = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const typedPrompt = chatInput.trim();
    if ((!typedPrompt && !chatAttachment) || currentChatBusy) return;
    const prompt =
      typedPrompt ||
      `Analitza i resumeix aquest fitxer adjunt («${chatAttachment?.fileName}») i organitza'l per matèria i tema.`;

    const currentThreadId = resolvedThreadId || `chat-${Date.now()}`;
    const existing = chatThreads.find((th) => th.id === currentThreadId);
    const resolvedTopic =
      threadTopic.trim() || existing?.topic || selectedNotes[0]?.topic || 'General';
    const baseHistory = existing?.messages?.length ? existing.messages : [makeWelcomeMessage()];
    const existingUserCount = baseHistory.filter((m) => m.role === 'user').length;
    const title =
      existing && existingUserCount > 0
        ? existing.title
        : (chatAttachment ? chatAttachment.fileName : prompt).slice(0, 60) ||
          `${activeSubject?.shortName || 'Xat'} · ${resolvedTopic}`;

    const pendingAttach = chatAttachment
      ? {
          fileName: chatAttachment.fileName,
          mimeType: chatAttachment.mimeType,
          base64Data: chatAttachment.base64Data,
        }
      : undefined;

    onChangeActiveThreadId(currentThreadId);
    setChatInput('');
    setChatAttachment(null);
    setChatAttachError('');

    onRunChat({
      threadId: currentThreadId,
      subjectId,
      subjectName: activeSubject?.name || 'General',
      topic: resolvedTopic,
      title,
      prompt,
      baseHistory,
      thinkingLevel,
      selectedNotes: selectedNotes.map((n) => ({
        title: n.title,
        topic: n.topic,
        content: n.content.slice(0, 6000),
      })),
      languageName: langMeta.aiName,
      attachment: pendingAttach,
    });
  };

  const handleGenerateTool = (tool: 'resum' | 'esquema' | 'mapa' | 'targetes' | 'test') => {
    onSetToolError('');
    setSavedFeedback('');
    const sourceContent =
      selectedNotes.length > 0
        ? selectedNotes.map((n) => `## ${n.title}\n${n.content}`).join('\n\n')
        : activeSubject?.summary.sections.map((s) => `## ${s.heading}\n${s.body}`).join('\n\n') || '';
    const sourceTitle =
      selectedNotes.length > 0
        ? selectedNotes.map((n) => n.title).join(', ')
        : activeSubject?.summary.title || 'Resum de referència';

    if (sourceContent.trim().length < 10) {
      onSetToolError('Selecciona almenys un apunt amb contingut per generar aquest material.');
      return;
    }

    onRunTool({
      tool,
      subjectId: activeSubject?.id || 'matematiques',
      subjectName: activeSubject?.name || 'General',
      subjectShortName: activeSubject?.shortName || 'Estudi',
      topic: selectedNotes[0]?.topic || activeSubject?.topics[0]?.title || 'General',
      difficulty:
        thinkingLevel === 'low' ? 'senzill' : thinkingLevel === 'high' ? 'avançat' : 'estàndard',
      sourceTitle,
      sourceContent: sourceContent.slice(0, 11000),
      languageName: langMeta.aiName,
    });
  };

  const serializeOutlineToMarkdown = (doc: OutlineDocument): string => {
    const lines: string[] = [`# ${doc.rootTitle || doc.title}`];
    for (const sec of doc.sections) {
      lines.push(`\n## ${sec.title}`);
      for (const b of sec.bullets) lines.push(`- ${b}`);
      for (const sub of sec.children || []) {
        lines.push(`### ${sub.title}`);
        for (const sb of sub.bullets) lines.push(`  - ${sb}`);
      }
    }
    return lines.join('\n');
  };

  const serializeMapToMarkdown = (map: ConceptMapDocument): string => {
    const nodeNames = new Map(map.nodes.map((n) => [n.id, n.label]));
    const lines: string[] = [
      `# ${map.title}`,
      '\n**Conceptes principals:**',
      ...map.nodes.map((n) => `- ${n.label}`),
      '\n**Relacions:**',
      ...map.edges.map(
        (e) =>
          `- **${nodeNames.get(e.from) || e.from}** — *${e.label || 'connecta amb'}* → **${nodeNames.get(e.to) || e.to}**`,
      ),
    ];
    return lines.join('\n');
  };

  const handleSaveGenerated = () => {
    const content = editableOutline
      ? serializeOutlineToMarkdown(editableOutline)
      : editableMap
        ? serializeMapToMarkdown(editableMap)
        : generatedText ||
          generatedCards
            .map((c, i) => `**Targeta ${i + 1}:** ${c.front}\n- Resposta: ${c.back}`)
            .join('\n\n');
    if (!content) return;
    onSaveGeneratedNote({
      id: `note-ai-${Date.now()}`,
      title:
        editableOutline?.title ||
        editableMap?.title ||
        generatedTitle ||
        `Resum de ${activeSubject?.shortName}`,
      subjectId: activeSubject?.id || 'matematiques',
      topic: selectedNotes[0]?.topic || 'Generat a Estudi IA',
      fileType: 'resum',
      content,
      sourceLabel: 'Creat a Estudi IA de PiuApunts',
      uploadedAt: new Date().toISOString().slice(0, 10),
      aiExtractable: true,
    });
    setSavedFeedback('Desat correctament a la teva biblioteca d’apunts!');
    setTimeout(() => setSavedFeedback(''), 3500);
  };

  const handleResearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (researchTopic.trim().length < 3 || researchBusy) return;
    onRunResearch({
      topic: researchTopic.trim(),
      subjectName: activeSubject?.name || 'General',
      languageName: langMeta.aiName,
    });
  };

  const handleFileAnalyze = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) {
      onSetFileError('El fitxer supera el màxim de 8 MB.');
      e.target.value = '';
      return;
    }

    try {
      const base64 = await fileToBase64(file);
      onRunFileAnalysis({
        fileName: file.name,
        mimeType: file.type || 'application/octet-stream',
        base64Data: base64,
        isAudio: file.type.startsWith('audio/'),
        prompt: filePrompt.trim() || undefined,
        subjectName: activeSubject?.name || 'General',
      });
    } catch (err) {
      onSetFileError(err instanceof Error ? err.message : 'Error inesperat en llegir el fitxer.');
    } finally {
      e.target.value = '';
    }
  };

  const handleAskNotifPerm = async () => {
    await onEnableBrowserNotifications();
    if (typeof window !== 'undefined' && 'Notification' in window) {
      setNotifPerm(Notification.permission);
    }
  };

  const isLoadingAny =
    activeJobs.length > 0 || busyChatThreadIds.length > 0 || Boolean(toolBusy) || researchBusy || fileBusy;

  return (
    <div className="space-y-5 piu-enter">
      {/* Header */}
      <div className="rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-surface)] p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <MascotAvatar
            mascotId={profile.mascotId}
            variant={isLoadingAny ? 'writing' : 'happy'}
            tint={profile.mascotTint}
            blendColor={profile.mascotBlendColor}
            blendStrength={profile.mascotBlendStrength}
            accessory={profile.mascotAccessory}
            size={62}
            floating={!isLoadingAny}
            alt={`Assistent Estudi IA amb ${displayMascotName}`}
          />
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-[var(--piu-navy)]">
              {t.aiTitle}
            </h1>
            <p className="text-xs sm:text-sm text-[var(--piu-text-muted)] mt-0.5">
              {langMeta.nativeName} · {profile.course}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 border-b md:border-b-0 border-[var(--piu-border)] overflow-x-auto">
          {[
            { id: 'xat' as const, label: 'Assistent', icon: Sparkles, busy: busyChatThreadIds.length > 0 },
            { id: 'eines' as const, label: 'Eines d’estudi', icon: BookOpen, busy: Boolean(toolBusy) },
            { id: 'recerca' as const, label: 'Recerca web', icon: Globe, busy: researchBusy },
            { id: 'fitxers' as const, label: 'Fitxers i àudio', icon: FileAudio, busy: fileBusy },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onChangeActiveTab(item.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#26364A] dark:bg-[#F5C84C] text-white dark:text-[#1E2B3B]'
                    : 'text-[var(--piu-text-muted)] hover:bg-[var(--piu-surface-muted)]'
                }`}
              >
                {item.busy ? (
                  <Loader2 className="w-4 h-4 shrink-0 animate-spin text-[#55B8A7]" />
                ) : (
                  <Icon className="w-4 h-4 shrink-0" />
                )}
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Background running banner */}
      {isLoadingAny && (
        <div className="rounded-xl border border-[#55B8A7]/40 bg-[var(--piu-teal-soft)] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-[var(--piu-navy)] font-medium">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#55B8A7] shrink-0" />
            <span>
              Estudi IA treballa en segon pla ({activeJobs.length}). Pots canviar de xat o de pestanya i t&apos;avisarem quan acabi.
            </span>
          </div>
          {notifPerm === 'default' && !browserNotificationsEnabled && (
            <button
              type="button"
              onClick={() => void handleAskNotifPerm()}
              className="inline-flex items-center gap-1 rounded-lg bg-[#26364A] dark:bg-[#F5C84C] text-white dark:text-[#1E2B3B] font-bold px-2.5 py-1 text-[11px] cursor-pointer whitespace-nowrap"
            >
              <BellRing className="w-3 h-3" />
              Activa avisos del navegador
            </button>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-4 gap-5">
        {/* Left Context Selector */}
        <aside className="xl:col-span-1 space-y-4">
          <div className="rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-surface)] p-4 space-y-4">
            <div>
              <label className="text-xs font-bold text-[var(--piu-navy)] block mb-1.5">
                Assignatura activa
              </label>
              <select
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
                className="w-full rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] px-3 py-2 text-sm"
              >
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-bold text-[var(--piu-navy)] block mb-1.5">
                Profunditat de resposta
              </label>
              <div className="grid grid-cols-3 gap-1 rounded-xl bg-[var(--piu-surface-muted)] p-1">
                {(
                  [
                    { id: 'low', label: 'Ràpid' },
                    { id: 'medium', label: 'Equilibrat' },
                    { id: 'high', label: 'Profund' },
                  ] as const
                ).map((lvl) => (
                  <button
                    key={lvl.id}
                    type="button"
                    onClick={() => setThinkingLevel(lvl.id)}
                    className={`rounded-lg py-1.5 text-[11px] font-semibold cursor-pointer ${
                      thinkingLevel === lvl.id
                        ? 'bg-[var(--piu-surface)] text-[var(--piu-navy)] shadow-xs'
                        : 'text-[var(--piu-text-muted)]'
                    }`}
                  >
                    {lvl.label}
                  </button>
                ))}
              </div>
              <p className="text-[11px] text-[var(--piu-text-muted)] mt-1.5">
                Mode gratuït actiu. Cap cost addicional ni claus externes requerides.
              </p>
            </div>

            <div>
              <p className="text-xs font-bold text-[var(--piu-navy)] mb-1.5">
                Apunts seleccionats ({selectedNoteIds.length}/5)
              </p>
              <div className="space-y-1.5 max-h-60 overflow-y-auto piu-scroll pr-1">
                {notes.map((n) => {
                  const checked = selectedNoteIds.includes(n.id);
                  return (
                    <label
                      key={n.id}
                      className={`flex items-start gap-2.5 rounded-xl border p-2.5 text-xs cursor-pointer transition-colors ${
                        checked
                          ? 'border-[#F5C84C] bg-[var(--piu-yellow-soft)]'
                          : 'border-[var(--piu-border)] hover:bg-[var(--piu-surface-muted)]'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleNote(n.id)}
                        className="mt-0.5 accent-[#26364A]"
                      />
                      <span className="min-w-0 leading-snug">
                        <span className="font-semibold text-[var(--piu-navy)] block truncate">
                          {n.title}
                        </span>
                        <span className="text-[11px] text-[var(--piu-text-muted)]">{n.topic}</span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Saved Chat History by Subject & Topic */}
          <div className="rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-surface)] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xs font-bold text-[var(--piu-navy)] flex items-center gap-1.5">
                <History className="w-3.5 h-3.5 text-[#55B8A7]" />
                {t.aiHistory}
              </h2>
              <button
                type="button"
                onClick={startNewChat}
                className="inline-flex items-center gap-1 rounded-lg bg-[#F5C84C] text-[#1E2B3B] text-[11px] font-bold px-2.5 py-1 hover:brightness-95 cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3 h-3" />
                {t.newChat}
              </button>
            </div>

            <input
              type="text"
              value={threadTopic}
              onChange={(e) => setThreadTopic(e.target.value)}
              placeholder={t.topicPlaceholder}
              className="w-full rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] px-3 py-1.5 text-xs outline-none"
            />

            <select
              value={historyFilterSubject}
              onChange={(e) => setHistoryFilterSubject(e.target.value)}
              aria-label={t.allSubjects}
              className="w-full rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] px-2.5 py-1.5 text-xs outline-none"
            >
              <option value="totes">{t.allSubjects}</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.shortName}
                </option>
              ))}
            </select>

            <div className="space-y-1.5 max-h-48 overflow-y-auto piu-scroll pr-1">
              {filteredThreads.length === 0 ? (
                <p className="text-[11px] text-[var(--piu-text-muted)] py-2 text-center">
                  Encara no hi ha xats desats en aquesta assignatura.
                </p>
              ) : (
                filteredThreads.map((th) => {
                  const subj = subjects.find((s) => s.id === th.subjectId);
                  const isActive = th.id === resolvedThreadId;
                  const isBusy = busyChatThreadIds.includes(th.id);
                  return (
                    <div
                      key={th.id}
                      className={`group flex items-center justify-between gap-2 rounded-xl border px-2.5 py-2 text-xs transition-colors ${
                        isActive
                          ? 'border-[#55B8A7] bg-[var(--piu-teal-soft)]'
                          : 'border-[var(--piu-border)] hover:bg-[var(--piu-surface-muted)]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => openChatThread(th)}
                        className="flex-1 text-start min-w-0 cursor-pointer flex items-center gap-2"
                      >
                        {isBusy && (
                          <Loader2 className="w-3.5 h-3.5 animate-spin text-[#55B8A7] shrink-0" />
                        )}
                        <span className="min-w-0 block">
                          <span className="font-semibold text-[var(--piu-navy)] block truncate">
                            {th.title}
                          </span>
                          <span className="text-[10px] text-[var(--piu-text-muted)] block truncate">
                            {subj?.shortName || th.subjectId} · {th.topic} · {th.messages.length} msg
                          </span>
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteThread(th.id)}
                        aria-label={`Elimina ${th.title}`}
                        className="p-1 rounded-md text-[var(--piu-text-muted)] hover:text-red-600 cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </aside>

        {/* Main Panel */}
        <section className="xl:col-span-3">
          {tab === 'xat' && (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setChatDragging(true);
              }}
              onDragLeave={() => setChatDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setChatDragging(false);
                const dropped = e.dataTransfer.files?.[0];
                if (dropped) void attachFileToChat(dropped);
              }}
              className={`rounded-2xl border bg-[var(--piu-surface)] flex flex-col h-[64vh] min-h-[460px] transition-colors relative ${
                chatDragging ? 'border-[#55B8A7] ring-2 ring-[#55B8A7]/30' : 'border-[var(--piu-border)]'
              }`}
            >
              {chatDragging && (
                <div className="absolute inset-2 z-20 rounded-xl border-2 border-dashed border-[#55B8A7] bg-[var(--piu-teal-soft)]/95 flex flex-col items-center justify-center gap-2 pointer-events-none">
                  <Upload className="w-8 h-8 text-[#55B8A7]" />
                  <p className="text-sm font-bold text-[var(--piu-navy)]">
                    Deixa anar el fitxer per analitzar-lo i organitzar-lo automàticament
                  </p>
                </div>
              )}

              <div className="flex-1 overflow-y-auto piu-scroll p-4 sm:p-5 space-y-4">
                {messages.map((msg, idx) => {
                  const isLastAssistant =
                    msg.role === 'assistant' && idx === messages.length - 1 && !msg.isError;
                  const shouldType = Boolean(
                    isLastAssistant && msg.animateTyping && !finishedTypingIds[msg.id],
                  );
                  return (
                    <div
                      key={msg.id}
                      className={`flex items-end gap-2.5 ${
                        msg.role === 'user' ? 'justify-end' : 'justify-start'
                      } piu-enter`}
                    >
                      {msg.role === 'assistant' && (
                        <MascotAvatar
                          mascotId={profile.mascotId}
                          variant={shouldType ? 'writing' : 'static'}
                          tint={profile.mascotTint}
                          blendColor={profile.mascotBlendColor}
                          blendStrength={profile.mascotBlendStrength}
                          size={34}
                          className="mb-1 hidden sm:inline-flex"
                        />
                      )}
                      <div
                        className={`max-w-[88%] sm:max-w-[78%] rounded-2xl px-4 py-3 text-sm ${
                          msg.role === 'user'
                            ? 'bg-[#26364A] text-white'
                            : msg.isError
                              ? 'border border-red-300 dark:border-red-900 bg-red-50 dark:bg-red-950/35 text-red-800 dark:text-red-200'
                              : 'border border-[var(--piu-border)] bg-[var(--piu-canvas)] text-[var(--piu-text)]'
                        }`}
                      >
                        {msg.attachmentName && (
                          <div
                            className={`mb-2 inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                              msg.role === 'user'
                                ? 'bg-white/15 text-white'
                                : 'bg-[var(--piu-surface-muted)] text-[var(--piu-navy)]'
                            }`}
                          >
                            <FileText className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate max-w-[220px]">{msg.attachmentName}</span>
                          </div>
                        )}

                        {msg.role === 'user' ? (
                          <p className="whitespace-pre-wrap break-words">{msg.text}</p>
                        ) : (
                          <TypingText
                            content={
                              !msg.isError && msg.id !== 'welcome-ai' && hasMascot
                                ? applyMascotCatchphrase(msg.text, profile.mascotId, language)
                                : msg.text
                            }
                            animate={shouldType}
                            onDone={() =>
                              setFinishedTypingIds((prev) => ({ ...prev, [msg.id]: true }))
                            }
                            onProgress={() => chatEndRef.current?.scrollIntoView({ behavior: 'auto' })}
                          />
                        )}

                        {msg.organizedNote && (
                          <div className="mt-3 rounded-xl border border-[#55B8A7]/45 bg-[var(--piu-teal-soft)] p-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                            <div className="flex items-center gap-2 min-w-0">
                              <FolderOpen className="w-4 h-4 text-[#55B8A7] shrink-0" />
                              <div className="min-w-0">
                                <p className="font-bold text-[var(--piu-navy)] truncate">
                                  Organitzat a {msg.organizedNote.subjectName} · {msg.organizedNote.topic}
                                </p>
                                <p className="text-[11px] text-[var(--piu-text-muted)] truncate">
                                  Desat com «{msg.organizedNote.title}» a Apunts
                                </p>
                              </div>
                            </div>
                            {onOpenOrganizedNote && (
                              <button
                                type="button"
                                onClick={() => onOpenOrganizedNote(msg.organizedNote!.subjectId)}
                                className="rounded-lg bg-[#26364A] dark:bg-[#F5C84C] text-white dark:text-[#1E2B3B] font-bold px-2.5 py-1 text-[11px] cursor-pointer whitespace-nowrap"
                              >
                                Veure apunts
                              </button>
                            )}
                          </div>
                        )}

                        <div
                          className={`flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] mt-2 ${
                            msg.role === 'user' ? 'text-white/70' : 'text-[var(--piu-text-muted)]'
                          }`}
                        >
                          <span className="tabular-nums">{msg.timestamp}</span>
                          {msg.modelLabel && <span>· {msg.modelLabel}</span>}
                          {msg.sources && msg.sources.length > 0 && (
                            <span>· Fonts: {msg.sources.join(', ')}</span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}

                {currentChatBusy && (
                  hasMascot ? (
                    <div className="flex items-end gap-3 piu-enter">
                      <MascotAvatar
                        mascotId={profile.mascotId}
                        variant="writing"
                        tint={profile.mascotTint}
                        blendColor={profile.mascotBlendColor}
                        blendStrength={profile.mascotBlendStrength}
                        size={52}
                      />
                      <div className="rounded-2xl border border-[#55B8A7]/45 bg-[var(--piu-teal-soft)]/75 px-4 py-3 max-w-md">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-[var(--piu-navy)]">
                            {thinkingPhrases[thinkingPhraseIdx % thinkingPhrases.length]}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 mt-1.5">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#55B8A7] animate-bounce" />
                          <span
                            className="w-1.5 h-1.5 rounded-full bg-[#F5C84C] animate-bounce"
                            style={{ animationDelay: '0.15s' }}
                          />
                          <span
                            className="w-1.5 h-1.5 rounded-full bg-[#26364A] dark:bg-white animate-bounce"
                            style={{ animationDelay: '0.3s' }}
                          />
                          <span className="text-[11px] text-[var(--piu-text-muted)] ms-1">
                            Pots sortir i t&apos;avisarem quan acabi
                          </span>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-end gap-2.5 piu-enter">
                      <div className="rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] px-4 py-3">
                        <div className="flex items-center gap-1.5">
                          <span className="w-2 h-2 rounded-full bg-[var(--piu-text-muted)] animate-bounce" />
                          <span
                            className="w-2 h-2 rounded-full bg-[var(--piu-text-muted)] animate-bounce"
                            style={{ animationDelay: '0.15s' }}
                          />
                          <span
                            className="w-2 h-2 rounded-full bg-[var(--piu-text-muted)] animate-bounce"
                            style={{ animationDelay: '0.3s' }}
                          />
                        </div>
                      </div>
                    </div>
                  )
                )}
                <div ref={chatEndRef} />
              </div>

              <div className="p-3 sm:p-4 border-t border-[var(--piu-border)] space-y-2.5">
                <div className="flex flex-wrap gap-1.5">
                  {[
                    "Explica'm aquest tema amb un exemple quotidià",
                    'Fes-me 3 preguntes curtes per practicar',
                    'Quines fórmules clau he de recordar?',
                  ].map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => setChatInput(prompt)}
                      className="text-[11px] font-medium rounded-lg border border-[var(--piu-border)] bg-[var(--piu-canvas)] px-2.5 py-1 hover:bg-[var(--piu-surface-muted)] cursor-pointer"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>

                {chatAttachError && (
                  <p className="text-[11px] text-red-600 dark:text-red-400 font-medium">
                    {chatAttachError}
                  </p>
                )}

                {chatAttachment && (
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-[#55B8A7]/50 bg-[var(--piu-teal-soft)] px-3 py-2 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <FileText className="w-4 h-4 text-[#55B8A7] shrink-0" />
                      <span className="font-semibold text-[var(--piu-navy)] truncate">
                        {chatAttachment.fileName}
                      </span>
                      <span className="text-[11px] text-[var(--piu-text-muted)] shrink-0">
                        ({chatAttachment.sizeLabel}) · S&apos;organitzarà per matèria i tema
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setChatAttachment(null)}
                      aria-label="Treu fitxer adjunt"
                      className="p-1 rounded-lg hover:bg-black/5 cursor-pointer shrink-0"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                <form onSubmit={handleSendChat} className="flex gap-2 items-center">
                  <input
                    ref={chatFileRef}
                    type="file"
                    accept=".pdf,.docx,.xlsx,.pptx,.txt,.md,.png,.jpg,.jpeg,.webp"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void attachFileToChat(f);
                      e.target.value = '';
                    }}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={currentChatBusy}
                    onClick={() => chatFileRef.current?.click()}
                    aria-label="Adjunta un fitxer al xat"
                    title="Adjunta PDF, DOCX, TXT o imatge per analitzar i organitzar"
                    className="inline-flex items-center justify-center rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] p-2.5 text-[var(--piu-navy)] hover:bg-[var(--piu-surface-muted)] disabled:opacity-50 cursor-pointer shrink-0"
                  >
                    <Paperclip className="w-4 h-4" />
                  </button>
                  <input
                    type="text"
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    placeholder={t.chatPlaceholder}
                    className="flex-1 rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] px-4 py-2.5 text-sm"
                  />
                  <button
                    type="submit"
                    disabled={currentChatBusy || (!chatInput.trim() && !chatAttachment)}
                    aria-label="Envia la pregunta"
                    className="inline-flex items-center justify-center rounded-xl bg-[#F5C84C] text-[#1E2B3B] font-bold px-4 py-2.5 hover:brightness-95 disabled:opacity-50 cursor-pointer shrink-0"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </form>
              </div>
            </div>
          )}

          {tab === 'eines' && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {[
                  { id: 'resum' as const, title: 'Resum estructurat', desc: 'Idees clau, definicions i punts per recordar.' },
                  { id: 'esquema' as const, title: 'Esquema jeràrquic', desc: 'Guió visual ràpid per repassar abans de l’examen.' },
                  { id: 'mapa' as const, title: 'Mapa conceptual', desc: 'Relacions amb fletxes entre conceptes principals.' },
                  { id: 'targetes' as const, title: 'Targetes (Flashcards)', desc: 'Targetes giratòries de pregunta i resposta.' },
                  { id: 'test' as const, title: 'Test interactiu', desc: '5 preguntes tipus examen amb correcció adaptativa.' },
                ].map((tool) => (
                  <button
                    key={tool.id}
                    type="button"
                    disabled={Boolean(toolBusy)}
                    onClick={() => handleGenerateTool(tool.id)}
                    className="rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-surface)] p-4 text-left hover:bg-[var(--piu-surface-muted)] transition-colors disabled:opacity-60 cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-bold text-[var(--piu-navy)]">{tool.title}</h3>
                      {toolBusy === tool.id && (
                        <Loader2 className="w-4 h-4 animate-spin text-[#55B8A7]" />
                      )}
                    </div>
                    <p className="text-xs text-[var(--piu-text-muted)] mt-1 leading-relaxed">
                      {tool.desc}
                    </p>
                  </button>
                ))}
              </div>

              {pendingQuiz && (
                <div className="rounded-2xl border border-[#F5C84C] bg-[var(--piu-yellow-soft)] px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
                  <div className="text-sm">
                    <p className="font-bold text-[var(--piu-navy)]">
                      Test llest: {pendingQuiz.title}
                    </p>
                    <p className="text-xs text-[var(--piu-text-muted)]">
                      {pendingQuiz.questions.length} preguntes generades en segon pla
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onLaunchPendingQuiz}
                    className="rounded-xl bg-[#26364A] dark:bg-[#F5C84C] text-white dark:text-[#1E2B3B] font-bold text-xs px-4 py-2 cursor-pointer"
                  >
                    Comença el test
                  </button>
                </div>
              )}

              {toolError && (
                <div className="rounded-xl border border-red-300 dark:border-red-900 bg-red-50 dark:bg-red-950/35 px-4 py-3 text-sm text-red-800 dark:text-red-200">
                  {toolError}
                </div>
              )}

              {savedFeedback && (
                <div className="rounded-xl border border-[#55B8A7]/40 bg-[var(--piu-teal-soft)] px-4 py-2.5 text-sm font-medium text-[var(--piu-navy)]">
                  {savedFeedback}
                </div>
              )}

              {(generatedText || generatedCards.length > 0 || editableOutline || editableMap) && (
                <div className="rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-surface)] p-5 sm:p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h2 className="text-lg font-bold text-[var(--piu-navy)]">
                      {editableOutline?.title || editableMap?.title || generatedTitle}
                    </h2>
                    <button
                      type="button"
                      onClick={handleSaveGenerated}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#26364A] dark:bg-[#F5C84C] text-white dark:text-[#1E2B3B] text-xs font-bold px-3.5 py-2 cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" />
                      Desa als meus apunts
                    </button>
                  </div>

                  {/* Interactive Hierarchical Outline Editor */}
                  {editableOutline && (
                    <div className="space-y-4 rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <input
                          type="text"
                          value={editableOutline.rootTitle}
                          onChange={(e) =>
                            setEditableOutline((prev) =>
                              prev ? { ...prev, rootTitle: e.target.value } : prev,
                            )
                          }
                          aria-label="Títol central de l'esquema"
                          className="flex-1 min-w-[200px] rounded-lg border border-[var(--piu-border)] bg-[var(--piu-surface)] px-3 py-2 text-sm font-extrabold text-[var(--piu-navy)]"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setEditableOutline((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    sections: [
                                      ...prev.sections,
                                      {
                                        id: `sec-${Date.now()}`,
                                        title: 'Nova secció',
                                        bullets: ['Punt clau'],
                                        children: [],
                                      },
                                    ],
                                  }
                                : prev,
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-lg bg-[#55B8A7] text-white text-xs font-bold px-3 py-2 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Afegeix secció
                        </button>
                      </div>

                      <div className="space-y-3">
                        {editableOutline.sections.map((sec, sIdx) => (
                          <div
                            key={sec.id}
                            className="rounded-xl border border-[var(--piu-border)] bg-[var(--piu-surface)] p-3.5 space-y-2.5"
                          >
                            <div className="flex items-center gap-2">
                              <span className="w-2.5 h-2.5 rounded-full bg-[#F5C84C] shrink-0" />
                              <input
                                type="text"
                                value={sec.title}
                                onChange={(e) =>
                                  setEditableOutline((prev) => {
                                    if (!prev) return prev;
                                    const next = [...prev.sections];
                                    next[sIdx] = { ...sec, title: e.target.value };
                                    return { ...prev, sections: next };
                                  })
                                }
                                className="flex-1 rounded-lg border border-[var(--piu-border)] bg-[var(--piu-canvas)] px-2.5 py-1.5 text-sm font-bold text-[var(--piu-navy)]"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  setEditableOutline((prev) =>
                                    prev
                                      ? {
                                          ...prev,
                                          sections: prev.sections.filter((_, idx) => idx !== sIdx),
                                        }
                                      : prev,
                                  )
                                }
                                aria-label="Elimina secció"
                                className="p-1.5 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-lg cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>

                            <div className="pl-4 border-l-2 border-[#55B8A7]/40 space-y-1.5">
                              {sec.bullets.map((b, bIdx) => (
                                <div key={bIdx} className="flex items-center gap-1.5">
                                  <span className="text-xs text-[#55B8A7]">•</span>
                                  <input
                                    type="text"
                                    value={b}
                                    onChange={(e) =>
                                      setEditableOutline((prev) => {
                                        if (!prev) return prev;
                                        const nextSecs = [...prev.sections];
                                        const nextBullets = [...sec.bullets];
                                        nextBullets[bIdx] = e.target.value;
                                        nextSecs[sIdx] = { ...sec, bullets: nextBullets };
                                        return { ...prev, sections: nextSecs };
                                      })
                                    }
                                    className="flex-1 rounded-md border border-[var(--piu-border)] bg-[var(--piu-canvas)] px-2.5 py-1 text-xs"
                                  />
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setEditableOutline((prev) => {
                                        if (!prev) return prev;
                                        const nextSecs = [...prev.sections];
                                        nextSecs[sIdx] = {
                                          ...sec,
                                          bullets: sec.bullets.filter((_, idx) => idx !== bIdx),
                                        };
                                        return { ...prev, sections: nextSecs };
                                      })
                                    }
                                    className="p-1 text-[var(--piu-text-muted)] hover:text-red-500 cursor-pointer"
                                  >
                                    <X className="w-3 h-3" />
                                  </button>
                                </div>
                              ))}
                              <div className="flex flex-wrap gap-2 pt-1">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setEditableOutline((prev) => {
                                      if (!prev) return prev;
                                      const nextSecs = [...prev.sections];
                                      nextSecs[sIdx] = {
                                        ...sec,
                                        bullets: [...sec.bullets, 'Nou punt clau'],
                                      };
                                      return { ...prev, sections: nextSecs };
                                    })
                                  }
                                  className="text-[11px] font-semibold text-[#55B8A7] hover:underline cursor-pointer"
                                >
                                  + Afegir punt
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setEditableOutline((prev) => {
                                      if (!prev) return prev;
                                      const nextSecs = [...prev.sections];
                                      nextSecs[sIdx] = {
                                        ...sec,
                                        children: [
                                          ...(sec.children || []),
                                          {
                                            id: `sub-${Date.now()}`,
                                            title: 'Subapartat',
                                            bullets: ['Detall'],
                                          },
                                        ],
                                      };
                                      return { ...prev, sections: nextSecs };
                                    })
                                  }
                                  className="text-[11px] font-semibold text-[#D97706] hover:underline cursor-pointer"
                                >
                                  + Afegir subapartat
                                </button>
                              </div>

                              {(sec.children || []).map((sub, subIdx) => (
                                <div
                                  key={sub.id}
                                  className="mt-2 rounded-lg border border-[var(--piu-border)] bg-[var(--piu-canvas)] p-2.5 space-y-1.5"
                                >
                                  <div className="flex items-center gap-1.5">
                                    <input
                                      type="text"
                                      value={sub.title}
                                      onChange={(e) =>
                                        setEditableOutline((prev) => {
                                          if (!prev) return prev;
                                          const nextSecs = [...prev.sections];
                                          const nextSubs = [...(sec.children || [])];
                                          nextSubs[subIdx] = { ...sub, title: e.target.value };
                                          nextSecs[sIdx] = { ...sec, children: nextSubs };
                                          return { ...prev, sections: nextSecs };
                                        })
                                      }
                                      className="flex-1 rounded-md border border-[var(--piu-border)] bg-[var(--piu-surface)] px-2 py-1 text-xs font-bold text-[var(--piu-navy)]"
                                    />
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setEditableOutline((prev) => {
                                          if (!prev) return prev;
                                          const nextSecs = [...prev.sections];
                                          nextSecs[sIdx] = {
                                            ...sec,
                                            children: (sec.children || []).filter(
                                              (_, idx) => idx !== subIdx,
                                            ),
                                          };
                                          return { ...prev, sections: nextSecs };
                                        })
                                      }
                                      className="p-1 text-red-500 cursor-pointer"
                                    >
                                      <X className="w-3 h-3" />
                                    </button>
                                  </div>
                                  {sub.bullets.map((sb, sbIdx) => (
                                    <div key={sbIdx} className="flex items-center gap-1.5 pl-2">
                                      <span className="text-[10px] text-[var(--piu-text-muted)]">–</span>
                                      <input
                                        type="text"
                                        value={sb}
                                        onChange={(e) =>
                                          setEditableOutline((prev) => {
                                            if (!prev) return prev;
                                            const nextSecs = [...prev.sections];
                                            const nextSubs = [...(sec.children || [])];
                                            const nextSb = [...sub.bullets];
                                            nextSb[sbIdx] = e.target.value;
                                            nextSubs[subIdx] = { ...sub, bullets: nextSb };
                                            nextSecs[sIdx] = { ...sec, children: nextSubs };
                                            return { ...prev, sections: nextSecs };
                                          })
                                        }
                                        className="flex-1 rounded-md border border-[var(--piu-border)] bg-[var(--piu-surface)] px-2 py-1 text-[11px]"
                                      />
                                    </div>
                                  ))}
                                </div>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Interactive SVG Concept Map Editor */}
                  {editableMap && (
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="text-[var(--piu-text-muted)]">
                          Arrossega els conceptes per organitzar-los o fes clic per editar-los.
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            const newId = `node-${Date.now()}`;
                            const newNode = {
                              id: newId,
                              label: 'Nou concepte',
                              x: 160 + (editableMap.nodes.length % 4) * 140,
                              y: 90 + Math.floor(editableMap.nodes.length / 4) * 110,
                              color: '#55B8A7',
                            };
                            setEditableMap((prev) =>
                              prev ? { ...prev, nodes: [...prev.nodes, newNode] } : prev,
                            );
                            setSelectedMapNodeId(newId);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#55B8A7] text-white font-bold px-3 py-1.5 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Afegeix node
                        </button>
                      </div>

                      <div className="rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] overflow-hidden">
                        <svg
                          ref={svgMapRef}
                          viewBox="0 0 760 440"
                          className="w-full h-[360px] sm:h-[420px] select-none touch-none"
                          onPointerMove={(e) => {
                            const drag = draggingNodeRef.current;
                            const svg = svgMapRef.current;
                            if (!drag || !svg) return;
                            const rect = svg.getBoundingClientRect();
                            const x = Math.max(70, Math.min(690, ((e.clientX - rect.left) / rect.width) * 760));
                            const y = Math.max(36, Math.min(404, ((e.clientY - rect.top) / rect.height) * 440));
                            setEditableMap((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    nodes: prev.nodes.map((n) =>
                                      n.id === drag.id ? { ...n, x: Math.round(x), y: Math.round(y) } : n,
                                    ),
                                  }
                                : prev,
                            );
                          }}
                          onPointerUp={() => {
                            draggingNodeRef.current = null;
                          }}
                          onPointerLeave={() => {
                            draggingNodeRef.current = null;
                          }}
                        >
                          <defs>
                            <marker
                              id="piu-arrow"
                              viewBox="0 0 10 10"
                              refX="9"
                              refY="5"
                              markerWidth="6"
                              markerHeight="6"
                              orient="auto-start-reverse"
                            >
                              <path d="M 0 1 L 10 5 L 0 9 z" fill="#55B8A7" />
                            </marker>
                          </defs>

                          {editableMap.edges.map((edge) => {
                            const fromNode = editableMap.nodes.find((n) => n.id === edge.from);
                            const toNode = editableMap.nodes.find((n) => n.id === edge.to);
                            if (!fromNode || !toNode) return null;
                            const midX = (fromNode.x + toNode.x) / 2;
                            const midY = (fromNode.y + toNode.y) / 2;
                            return (
                              <g key={edge.id}>
                                <line
                                  x1={fromNode.x}
                                  y1={fromNode.y}
                                  x2={toNode.x}
                                  y2={toNode.y}
                                  stroke="#55B8A7"
                                  strokeWidth="2"
                                  strokeOpacity="0.7"
                                  markerEnd="url(#piu-arrow)"
                                />
                                {edge.label && (
                                  <g>
                                    <rect
                                      x={midX - Math.min(75, edge.label.length * 3.4 + 8)}
                                      y={midY - 10}
                                      width={Math.min(150, edge.label.length * 6.8 + 16)}
                                      height={20}
                                      rx="6"
                                      fill="var(--piu-surface)"
                                      stroke="var(--piu-border)"
                                    />
                                    <text
                                      x={midX}
                                      y={midY + 3.5}
                                      textAnchor="middle"
                                      fontSize="10"
                                      fontWeight="600"
                                      fill="var(--piu-text-muted)"
                                    >
                                      {edge.label.slice(0, 22)}
                                    </text>
                                  </g>
                                )}
                              </g>
                            );
                          })}

                          {editableMap.nodes.map((node) => {
                            const isSelected = selectedMapNodeId === node.id;
                            const width = Math.max(118, Math.min(180, node.label.length * 7.2 + 28));
                            return (
                              <g
                                key={node.id}
                                transform={`translate(${node.x}, ${node.y})`}
                                className="cursor-grab active:cursor-grabbing"
                                onPointerDown={(e) => {
                                  e.stopPropagation();
                                  setSelectedMapNodeId(node.id);
                                  draggingNodeRef.current = { id: node.id, startX: node.x, startY: node.y };
                                }}
                              >
                                <rect
                                  x={-width / 2}
                                  y={-22}
                                  width={width}
                                  height={44}
                                  rx="12"
                                  fill="var(--piu-surface)"
                                  stroke={isSelected ? '#F5C84C' : node.color || '#55B8A7'}
                                  strokeWidth={isSelected ? '3' : '2'}
                                />
                                <text
                                  x="0"
                                  y="4"
                                  textAnchor="middle"
                                  fontSize="12"
                                  fontWeight="700"
                                  fill="var(--piu-navy)"
                                >
                                  {node.label.slice(0, 24)}
                                </text>
                              </g>
                            );
                          })}
                        </svg>
                      </div>

                      {/* Node & Edge Inspector */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                        {(() => {
                          const sel = editableMap.nodes.find((n) => n.id === selectedMapNodeId);
                          if (!sel) return null;
                          return (
                            <div className="rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] p-3 space-y-2">
                              <div className="flex items-center justify-between">
                                <span className="font-bold text-[var(--piu-navy)]">Edita node</span>
                                {editableMap.nodes.length > 1 && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditableMap((prev) =>
                                        prev
                                          ? {
                                              ...prev,
                                              nodes: prev.nodes.filter((n) => n.id !== sel.id),
                                              edges: prev.edges.filter(
                                                (ed) => ed.from !== sel.id && ed.to !== sel.id,
                                              ),
                                            }
                                          : prev,
                                      );
                                      setSelectedMapNodeId(null);
                                    }}
                                    className="text-red-500 font-semibold hover:underline cursor-pointer"
                                  >
                                    Elimina node
                                  </button>
                                )}
                              </div>
                              <input
                                type="text"
                                value={sel.label}
                                onChange={(e) =>
                                  setEditableMap((prev) =>
                                    prev
                                      ? {
                                          ...prev,
                                          nodes: prev.nodes.map((n) =>
                                            n.id === sel.id ? { ...n, label: e.target.value } : n,
                                          ),
                                        }
                                      : prev,
                                  )
                                }
                                className="w-full rounded-lg border border-[var(--piu-border)] bg-[var(--piu-surface)] px-2.5 py-1.5 text-xs font-semibold"
                              />
                              <div className="flex items-center gap-1.5">
                                {['#55B8A7', '#F5C84C', '#2563EB', '#EC4899', '#16A34A'].map((col) => (
                                  <button
                                    key={col}
                                    type="button"
                                    onClick={() =>
                                      setEditableMap((prev) =>
                                        prev
                                          ? {
                                              ...prev,
                                              nodes: prev.nodes.map((n) =>
                                                n.id === sel.id ? { ...n, color: col } : n,
                                              ),
                                            }
                                          : prev,
                                      )
                                    }
                                    className={`w-5 h-5 rounded-full border cursor-pointer ${
                                      sel.color === col ? 'ring-2 ring-[var(--piu-navy)]' : ''
                                    }`}
                                    style={{ backgroundColor: col }}
                                  />
                                ))}
                              </div>
                            </div>
                          );
                        })()}

                        <div className="rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] p-3 space-y-2">
                          <p className="font-bold text-[var(--piu-navy)] flex items-center gap-1.5">
                            <Link2 className="w-3.5 h-3.5 text-[#55B8A7]" />
                            Connecta dos nodes
                          </p>
                          <div className="grid grid-cols-2 gap-1.5">
                            <select
                              value={connectFromId}
                              onChange={(e) => setConnectFromId(e.target.value)}
                              className="rounded-lg border border-[var(--piu-border)] bg-[var(--piu-surface)] px-2 py-1 text-[11px]"
                            >
                              {editableMap.nodes.map((n) => (
                                <option key={n.id} value={n.id}>
                                  {n.label}
                                </option>
                              ))}
                            </select>
                            <select
                              value={connectToId}
                              onChange={(e) => setConnectToId(e.target.value)}
                              className="rounded-lg border border-[var(--piu-border)] bg-[var(--piu-surface)] px-2 py-1 text-[11px]"
                            >
                              {editableMap.nodes.map((n) => (
                                <option key={n.id} value={n.id}>
                                  {n.label}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div className="flex gap-1.5">
                            <input
                              type="text"
                              value={connectLabel}
                              onChange={(e) => setConnectLabel(e.target.value)}
                              placeholder="Etiqueta de relació"
                              className="flex-1 rounded-lg border border-[var(--piu-border)] bg-[var(--piu-surface)] px-2 py-1 text-[11px]"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                if (!connectFromId || !connectToId || connectFromId === connectToId) return;
                                setEditableMap((prev) =>
                                  prev
                                    ? {
                                        ...prev,
                                        edges: [
                                          ...prev.edges,
                                          {
                                            id: `edge-${Date.now()}`,
                                            from: connectFromId,
                                            to: connectToId,
                                            label: connectLabel.trim() || 'connecta amb',
                                          },
                                        ],
                                      }
                                    : prev,
                                );
                              }}
                              className="rounded-lg bg-[#26364A] dark:bg-[#F5C84C] text-white dark:text-[#1E2B3B] font-bold px-2.5 py-1 text-[11px] cursor-pointer"
                            >
                              Connectar
                            </button>
                          </div>
                          {editableMap.edges.length > 0 && (
                            <div className="flex flex-wrap gap-1 pt-1 max-h-16 overflow-y-auto">
                              {editableMap.edges.map((ed) => {
                                const fn = editableMap.nodes.find((n) => n.id === ed.from)?.label || '';
                                const tn = editableMap.nodes.find((n) => n.id === ed.to)?.label || '';
                                return (
                                  <button
                                    key={ed.id}
                                    type="button"
                                    onClick={() =>
                                      setEditableMap((prev) =>
                                        prev
                                          ? { ...prev, edges: prev.edges.filter((x) => x.id !== ed.id) }
                                          : prev,
                                      )
                                    }
                                    title="Clica per eliminar aquesta connexió"
                                    className="inline-flex items-center gap-1 rounded-md border border-[var(--piu-border)] bg-[var(--piu-surface)] px-1.5 py-0.5 text-[10px] hover:border-red-400 cursor-pointer"
                                  >
                                    <span className="truncate max-w-[140px]">
                                      {fn} → {tn}
                                    </span>
                                    <X className="w-2.5 h-2.5 text-red-500" />
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  {!editableOutline && !editableMap && generatedText && (
                    <div className="rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] p-4 sm:p-5">
                      <RichText content={generatedText} />
                    </div>
                  )}

                  {generatedCards.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {generatedCards.map((card, idx) => {
                        const flipped = Boolean(flippedMap[idx]);
                        return (
                          <button
                            key={idx}
                            type="button"
                            onClick={() =>
                              setFlippedMap((prev) => ({ ...prev, [idx]: !prev[idx] }))
                            }
                            className={`min-h-[128px] rounded-xl border p-4 text-left flex flex-col justify-between transition-colors cursor-pointer ${
                              flipped
                                ? 'border-[#55B8A7] bg-[var(--piu-teal-soft)]'
                                : 'border-[var(--piu-border)] bg-[var(--piu-canvas)] hover:bg-[var(--piu-surface-muted)]'
                            }`}
                          >
                            <span className="text-[11px] font-mono text-[var(--piu-text-muted)] uppercase">
                              {flipped ? `Resposta ${idx + 1}` : `Pregunta ${idx + 1}`}
                            </span>
                            <p className="text-sm font-semibold text-[var(--piu-navy)] my-2">
                              {flipped ? card.back : card.front}
                            </p>
                            <span className="inline-flex items-center gap-1 text-[11px] text-[#55B8A7] font-semibold">
                              <RotateCw className="w-3 h-3" />
                              Clica per girar
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {tab === 'recerca' && (
            <div className="rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-surface)] p-5 sm:p-6 space-y-5">
              <div>
                <h2 className="text-lg font-bold text-[var(--piu-navy)]">
                  Recerca web amb fonts citades
                </h2>
                <p className="text-xs text-[var(--piu-text-muted)] mt-1">
                  Consulta informació contrastada per a treballs o dubtes fora dels teus apunts (mode gratuït amb cerca web estàndard).
                </p>
              </div>

              <form onSubmit={handleResearch} className="flex flex-col sm:flex-row gap-2.5">
                <input
                  type="text"
                  value={researchTopic}
                  onChange={(e) => setResearchTopic(e.target.value)}
                  placeholder="Ex. Impacte de les energies renovables al Baix Camp"
                  className="flex-1 rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] px-4 py-2.5 text-sm"
                />
                <button
                  type="submit"
                  disabled={researchBusy || researchTopic.trim().length < 3}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#F5C84C] text-[#1E2B3B] font-bold text-sm px-5 py-2.5 disabled:opacity-50 cursor-pointer whitespace-nowrap"
                >
                  {researchBusy ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Globe className="w-4 h-4" />
                  )}
                  Cerca i resumeix
                </button>
              </form>

              {researchError && (
                <div className="rounded-xl border border-red-300 dark:border-red-900 bg-red-50 dark:bg-red-950/35 px-4 py-3 text-sm text-red-800 dark:text-red-200">
                  {researchError}
                </div>
              )}

              {researchReport && (
                <div className="space-y-4">
                  <div className="rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] p-4 sm:p-5">
                    <RichText content={researchReport} />
                  </div>
                  {researchModeNote && (
                    <p className="text-[11px] text-[var(--piu-text-muted)]">{researchModeNote}</p>
                  )}
                  {researchCitations.length > 0 && (
                    <div>
                      <h3 className="text-xs font-bold text-[var(--piu-navy)] mb-2">
                        Fonts consultades
                      </h3>
                      <ul className="space-y-1.5">
                        {researchCitations.map((cit) => (
                          <li key={cit.url}>
                            <a
                              href={cit.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 text-xs text-[#2563EB] dark:text-[#60A5FA] hover:underline break-all"
                            >
                              <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                              {cit.title}
                            </a>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {tab === 'fitxers' && (
            <div className="rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-surface)] p-5 sm:p-6 space-y-5">
              <div>
                <h2 className="text-lg font-bold text-[var(--piu-navy)]">
                  Analitza fitxers o transcriu àudios de classe
                </h2>
                <p className="text-xs text-[var(--piu-text-muted)] mt-1">
                  Compatible amb PDF, DOCX, XLSX, PPTX, TXT, JPG, PNG, MP4, MP3, WAV i M4A (màxim 8 MB).
                </p>
              </div>

              <div className="space-y-3">
                <input
                  type="text"
                  value={filePrompt}
                  onChange={(e) => setFilePrompt(e.target.value)}
                  placeholder="Instrucció opcional (ex. 'Extreu només les fórmules i 3 exercicis tipus')"
                  className="w-full rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] px-4 py-2.5 text-sm"
                />
                <input
                  ref={fileRef}
                  type="file"
                  accept=".pdf,.docx,.xlsx,.pptx,.txt,.jpg,.jpeg,.png,.webp,.mp4,.webm,.mp3,.wav,.m4a"
                  className="hidden"
                  onChange={handleFileAnalyze}
                />
                <button
                  type="button"
                  disabled={fileBusy}
                  onClick={() => fileRef.current?.click()}
                  className="w-full rounded-2xl border-2 border-dashed border-[var(--piu-border)] hover:border-[#F5C84C] bg-[var(--piu-canvas)] p-8 text-center transition-colors cursor-pointer disabled:opacity-60"
                >
                  {fileBusy ? (
                    <Loader2 className="w-7 h-7 animate-spin text-[#55B8A7] mx-auto mb-2" />
                  ) : (
                    <Upload className="w-7 h-7 text-[#55B8A7] mx-auto mb-2" />
                  )}
                  <p className="text-sm font-bold text-[var(--piu-navy)]">
                    {fileBusy
                      ? `Processant ${fileResultName}...`
                      : 'Tria un fitxer o gravació per analitzar'}
                  </p>
                  <p className="text-xs text-[var(--piu-text-muted)] mt-1">
                    Els àudios es transcriuen automàticament amb resum final
                  </p>
                </button>
              </div>

              {fileError && (
                <div className="rounded-xl border border-red-300 dark:border-red-900 bg-red-50 dark:bg-red-950/35 px-4 py-3 text-sm text-red-800 dark:text-red-200">
                  {fileError}
                </div>
              )}

              {fileResult && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-bold text-[var(--piu-navy)] flex items-center gap-2">
                      <FileText className="w-4 h-4 text-[#55B8A7]" />
                      Resultat de «{fileResultName}»
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        onSaveGeneratedNote({
                          id: `note-file-${Date.now()}`,
                          title: `Anàlisi: ${fileResultName}`,
                          subjectId: activeSubject?.id || 'matematiques',
                          topic: 'Anàlisi de fitxer',
                          fileType: 'resum',
                          content: fileResult,
                          sourceLabel: `Analitzat a Estudi IA (${fileResultName})`,
                          uploadedAt: new Date().toISOString().slice(0, 10),
                          aiExtractable: true,
                        });
                        setSavedFeedback('Anàlisi desada als teus apunts!');
                        setTimeout(() => setSavedFeedback(''), 3500);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#26364A] dark:bg-[#F5C84C] text-white dark:text-[#1E2B3B] text-xs font-bold px-3.5 py-2 cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" />
                      Desa als apunts
                    </button>
                  </div>
                  {savedFeedback && (
                    <p className="text-xs font-semibold text-[#55B8A7]">{savedFeedback}</p>
                  )}
                  <div className="rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] p-4 sm:p-5">
                    <RichText content={fileResult} />
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
