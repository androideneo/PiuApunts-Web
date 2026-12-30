import { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  ExternalLink,
  FileAudio,
  FileText,
  Globe,
  Loader2,
  RotateCw,
  Save,
  Send,
  Sparkles,
  Upload,
} from 'lucide-react';
import type {
  AiChatMessage,
  QuizQuestion,
  StudyNote,
  SubjectData,
  UserProfile,
} from '../../types/piu';
import { MascotAvatar } from '../MascotAvatar';
import { RichText } from '../RichText';

interface AiStudioViewProps {
  profile: UserProfile;
  subjects: SubjectData[];
  notes: StudyNote[];
  initialSubjectId?: string;
  initialNoteId?: string;
  onSaveGeneratedNote: (note: StudyNote) => void;
  onLaunchGeneratedQuiz: (params: {
    title: string;
    subjectId: string;
    subjectName: string;
    topic: string;
    questions: QuizQuestion[];
  }) => void;
}

interface Flashcard {
  front: string;
  back: string;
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

export function AiStudioView({
  profile,
  subjects,
  notes,
  initialSubjectId,
  initialNoteId,
  onSaveGeneratedNote,
  onLaunchGeneratedQuiz,
}: AiStudioViewProps) {
  const [tab, setTab] = useState<'xat' | 'eines' | 'recerca' | 'fitxers'>('xat');
  const [subjectId, setSubjectId] = useState(initialSubjectId || subjects[0]?.id || 'matematiques');
  const [selectedNoteIds, setSelectedNoteIds] = useState<string[]>(() =>
    initialNoteId ? [initialNoteId] : notes[0] ? [notes[0].id] : [],
  );
  const [thinkingLevel, setThinkingLevel] = useState<'low' | 'medium' | 'high'>('medium');

  // Chat state
  const [chatInput, setChatInput] = useState('');
  const [chatBusy, setChatBusy] = useState(false);
  const [messages, setMessages] = useState<AiChatMessage[]>([
    {
      id: 'welcome-ai',
      role: 'assistant',
      text: `Hola! Sóc l'assistent d'**Estudi IA de PiuApunts**. Selecciona els teus apunts a l'esquerra i pregunta'm qualsevol dubte: et respondré en català, pas a pas i prioritzant els teus materials de classe.`,
      timestamp: 'Ara',
      modelLabel: 'Equilibrat',
    },
  ]);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  // Study tools state
  const [toolBusy, setToolBusy] = useState<string | null>(null);
  const [toolError, setToolError] = useState('');
  const [generatedTitle, setGeneratedTitle] = useState('');
  const [generatedText, setGeneratedText] = useState('');
  const [generatedCards, setGeneratedCards] = useState<Flashcard[]>([]);
  const [flippedMap, setFlippedMap] = useState<Record<number, boolean>>({});
  const [savedFeedback, setSavedFeedback] = useState('');

  // Grounded web research state
  const [researchTopic, setResearchTopic] = useState('');
  const [researchBusy, setResearchBusy] = useState(false);
  const [researchError, setResearchError] = useState('');
  const [researchReport, setResearchReport] = useState('');
  const [researchCitations, setResearchCitations] = useState<Array<{ title: string; url: string }>>([]);
  const [researchModeNote, setResearchModeNote] = useState('');

  // File / audio analysis state
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [filePrompt, setFilePrompt] = useState('');
  const [fileBusy, setFileBusy] = useState(false);
  const [fileError, setFileError] = useState('');
  const [fileResult, setFileResult] = useState('');
  const [fileResultName, setFileResultName] = useState('');

  useEffect(() => {
    if (initialSubjectId) setSubjectId(initialSubjectId);
  }, [initialSubjectId]);

  useEffect(() => {
    if (initialNoteId) {
      setSelectedNoteIds((prev) => (prev.includes(initialNoteId) ? prev : [initialNoteId, ...prev.slice(0, 4)]));
    }
  }, [initialNoteId]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, chatBusy]);

  const activeSubject = subjects.find((s) => s.id === subjectId) || subjects[0];
  const selectedNotes = notes.filter((n) => selectedNoteIds.includes(n.id));

  const toggleNote = (id: string) => {
    setSelectedNoteIds((prev) =>
      prev.includes(id)
        ? prev.filter((item) => item !== id)
        : prev.length >= 5
          ? [...prev.slice(1), id]
          : [...prev, id],
    );
  };

  const handleSendChat = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const prompt = chatInput.trim();
    if (!prompt || chatBusy) return;

    const userMsg: AiChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: prompt,
      timestamp: new Date().toLocaleTimeString('ca-ES', { hour: '2-digit', minute: '2-digit' }),
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setChatInput('');
    setChatBusy(true);

    try {
      const resp = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: nextHistory
            .filter((m) => !m.isError)
            .slice(-16)
            .map((m) => ({ role: m.role, text: m.text })),
          subject: activeSubject?.name || 'General',
          course: profile.course,
          thinkingLevel,
          selectedNotes: selectedNotes.map((n) => ({
            title: n.title,
            topic: n.topic,
            content: n.content.slice(0, 6000),
          })),
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setMessages((prev) => [
          ...prev,
          {
            id: `err-${Date.now()}`,
            role: 'assistant',
            text: data.error || "No s'ha pogut obtenir resposta ara mateix.",
            timestamp: new Date().toLocaleTimeString('ca-ES', { hour: '2-digit', minute: '2-digit' }),
            isError: true,
          },
        ]);
        return;
      }
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: data.reply,
          timestamp: new Date().toLocaleTimeString('ca-ES', { hour: '2-digit', minute: '2-digit' }),
          sources: data.sources || [],
          modelLabel: data.modelLabel,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          text: "No hi ha connexió amb el servidor d'Estudi IA. Torna-ho a provar en uns segons.",
          timestamp: 'Ara',
          isError: true,
        },
      ]);
    } finally {
      setChatBusy(false);
    }
  };

  const handleGenerateTool = async (tool: 'resum' | 'esquema' | 'mapa' | 'targetes' | 'test') => {
    setToolError('');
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
      setToolError('Selecciona almenys un apunt amb contingut per generar aquest material.');
      return;
    }

    setToolBusy(tool);
    try {
      const resp = await fetch('/api/ai/generate-resource', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tool,
          subject: activeSubject?.name || 'General',
          topic: selectedNotes[0]?.topic || activeSubject?.topics[0]?.title || 'General',
          course: profile.course,
          difficulty: thinkingLevel === 'low' ? 'senzill' : thinkingLevel === 'high' ? 'avançat' : 'estàndard',
          sourceTitle,
          sourceContent: sourceContent.slice(0, 11000),
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setToolError(data.error || "No s'ha pogut generar el recurs.");
        return;
      }

      if (tool === 'targetes') {
        setGeneratedTitle(data.data?.title || `Targetes de ${activeSubject?.shortName}`);
        setGeneratedCards(Array.isArray(data.data?.cards) ? data.data.cards : []);
        setGeneratedText('');
        setFlippedMap({});
      } else if (tool === 'test') {
        const rawQuestions = Array.isArray(data.data?.questions) ? data.data.questions : [];
        if (rawQuestions.length === 0) {
          setToolError("No s'han pogut crear les preguntes del test.");
          return;
        }
        onLaunchGeneratedQuiz({
          title: data.data?.title || `Test generat: ${activeSubject?.shortName}`,
          subjectId: activeSubject?.id || 'matematiques',
          subjectName: activeSubject?.name || 'General',
          topic: selectedNotes[0]?.topic || 'Repàs dels teus apunts',
          questions: rawQuestions.map((q: Partial<QuizQuestion>, idx: number) => ({
            id: `ai-q-${Date.now()}-${idx}`,
            question: String(q.question || ''),
            options: Array.isArray(q.options) ? q.options.slice(0, 4).map(String) : [],
            correctIndex: typeof q.correctIndex === 'number' ? Math.max(0, Math.min(3, q.correctIndex)) : 0,
            explanation: String(q.explanation || ''),
            concept: String(q.concept || 'Concepte clau'),
          })),
        });
      } else {
        setGeneratedCards([]);
        setGeneratedTitle(data.title || 'Recurs generat');
        setGeneratedText(data.content || '');
      }
    } catch {
      setToolError("Error de connexió amb el servidor d'Estudi IA.");
    } finally {
      setToolBusy(null);
    }
  };

  const handleSaveGenerated = () => {
    const content =
      generatedText ||
      generatedCards.map((c, i) => `**Targeta ${i + 1}:** ${c.front}\n- Resposta: ${c.back}`).join('\n\n');
    if (!content) return;
    onSaveGeneratedNote({
      id: `note-ai-${Date.now()}`,
      title: generatedTitle || `Resum de ${activeSubject?.shortName}`,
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

  const handleResearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (researchTopic.trim().length < 3 || researchBusy) return;
    setResearchBusy(true);
    setResearchError('');
    setResearchReport('');
    setResearchCitations([]);
    try {
      const resp = await fetch('/api/ai/research', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: researchTopic.trim(),
          subject: activeSubject?.name || 'General',
          course: profile.course,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setResearchError(data.error || "No s'ha pogut completar la recerca.");
        return;
      }
      setResearchReport(data.report || '');
      setResearchCitations(Array.isArray(data.citations) ? data.citations : []);
      setResearchModeNote(data.modeNote || '');
    } catch {
      setResearchError('Error de connexió amb el servidor de recerca.');
    } finally {
      setResearchBusy(false);
    }
  };

  const handleFileAnalyze = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) {
      setFileError('El fitxer supera el màxim de 8 MB.');
      e.target.value = '';
      return;
    }

    setFileBusy(true);
    setFileError('');
    setFileResult('');
    setFileResultName(file.name);

    try {
      const base64 = await fileToBase64(file);
      if (file.type.startsWith('audio/')) {
        const resp = await fetch('/api/ai/transcribe', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            base64Audio: base64,
            mimeType: file.type,
            fileName: file.name,
          }),
        });
        const data = await resp.json();
        if (!resp.ok) throw new Error(data.error || "Error en transcriure l'àudio.");
        setFileResult(data.transcript || '');
      } else {
        const resp = await fetch('/api/ai/analyze-file', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fileName: file.name,
            mimeType: file.type || 'application/octet-stream',
            base64Data: base64,
            prompt: filePrompt.trim() || undefined,
            subject: activeSubject?.name,
          }),
        });
        const data = await resp.json();
        if (!resp.ok) throw new Error(data.error || "Error en analitzar el fitxer.");
        setFileResult(data.analysis || '');
      }
    } catch (err) {
      setFileError(err instanceof Error ? err.message : 'Error inesperat en analitzar el fitxer.');
    } finally {
      setFileBusy(false);
      e.target.value = '';
    }
  };

  const isLoadingAny = chatBusy || Boolean(toolBusy) || researchBusy || fileBusy;

  return (
    <div className="space-y-5 piu-enter">
      {/* Header */}
      <div className="rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-surface)] p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <MascotAvatar
            variant={isLoadingAny ? 'thinking' : 'happy'}
            tint={profile.mascotTint}
            accessory={profile.mascotAccessory}
            size={60}
            alt={`Assistent Estudi IA amb ${profile.mascotName}`}
          />
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-[var(--piu-navy)]">
              Estudi IA de PiuApunts
            </h1>
            <p className="text-xs sm:text-sm text-[var(--piu-text-muted)] mt-0.5">
              Treballa sobre els teus apunts en català, pas a pas i al teu nivell ({profile.course}).
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 border-b md:border-b-0 border-[var(--piu-border)] overflow-x-auto">
          {[
            { id: 'xat' as const, label: 'Assistent', icon: Sparkles },
            { id: 'eines' as const, label: 'Eines d’estudi', icon: BookOpen },
            { id: 'recerca' as const, label: 'Recerca web', icon: Globe },
            { id: 'fitxers' as const, label: 'Fitxers i àudio', icon: FileAudio },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#26364A] dark:bg-[#F5C84C] text-white dark:text-[#1E2B3B]'
                    : 'text-[var(--piu-text-muted)] hover:bg-[var(--piu-surface-muted)]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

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
        </aside>

        {/* Main Panel */}
        <section className="xl:col-span-3">
          {tab === 'xat' && (
            <div className="rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-surface)] flex flex-col h-[64vh] min-h-[440px]">
              <div className="flex-1 overflow-y-auto piu-scroll p-4 sm:p-5 space-y-4">
                {messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[88%] sm:max-w-[78%] rounded-2xl px-4 py-3 text-sm ${
                        msg.role === 'user'
                          ? 'bg-[#26364A] text-white'
                          : msg.isError
                            ? 'border border-red-300 dark:border-red-900 bg-red-50 dark:bg-red-950/35 text-red-800 dark:text-red-200'
                            : 'border border-[var(--piu-border)] bg-[var(--piu-canvas)] text-[var(--piu-text)]'
                      }`}
                    >
                      {msg.role === 'user' ? (
                        <p className="whitespace-pre-wrap break-words">{msg.text}</p>
                      ) : (
                        <RichText content={msg.text} />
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
                ))}
                {chatBusy && (
                  <div className="flex items-center gap-2.5 text-xs text-[var(--piu-text-muted)] pl-1">
                    <Loader2 className="w-4 h-4 animate-spin text-[#55B8A7]" />
                    <span>{profile.mascotName} està consultant els teus apunts...</span>
                  </div>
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
                <form onSubmit={handleSendChat} className="flex gap-2">
                  <input
                    type="text"
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    placeholder="Pregunta un dubte sobre els teus apunts..."
                    className="flex-1 rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] px-4 py-2.5 text-sm"
                  />
                  <button
                    type="submit"
                    disabled={chatBusy || !chatInput.trim()}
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
                      {toolBusy === tool.id && <Loader2 className="w-4 h-4 animate-spin text-[#55B8A7]" />}
                    </div>
                    <p className="text-xs text-[var(--piu-text-muted)] mt-1 leading-relaxed">
                      {tool.desc}
                    </p>
                  </button>
                ))}
              </div>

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

              {(generatedText || generatedCards.length > 0) && (
                <div className="rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-surface)] p-5 sm:p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h2 className="text-lg font-bold text-[var(--piu-navy)]">{generatedTitle}</h2>
                    <button
                      type="button"
                      onClick={handleSaveGenerated}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#26364A] dark:bg-[#F5C84C] text-white dark:text-[#1E2B3B] text-xs font-bold px-3.5 py-2 cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" />
                      Desa als meus apunts
                    </button>
                  </div>

                  {generatedText && (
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
                            onClick={() => setFlippedMap((prev) => ({ ...prev, [idx]: !prev[idx] }))}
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
                    {fileBusy ? `Processant ${fileResultName}...` : 'Tria un fitxer o gravació per analitzar'}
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
