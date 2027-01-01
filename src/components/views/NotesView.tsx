import { useRef, useState } from 'react';
import {
  Bookmark,
  FileAudio,
  FileText,
  Loader2,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { NoteFileType, StudyNote, SubjectData } from '../../types/piu';
import { RichText } from '../RichText';

interface NotesViewProps {
  notes: StudyNote[];
  subjects: SubjectData[];
  initialSubjectFilter?: string;
  onAddNote: (note: StudyNote) => void;
  onAddCustomTopic?: (subjectId: string, topicTitle: string, description?: string) => void;
  onDeleteNote: (id: string) => void;
  onToggleBookmark: (id: string) => void;
  onOpenInAi: (noteId: string) => void;
}

function inferFileType(fileName: string): NoteFileType {
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.pdf')) return 'pdf';
  if (lower.endsWith('.docx') || lower.endsWith('.doc')) return 'docx';
  if (lower.endsWith('.xlsx') || lower.endsWith('.xls')) return 'xlsx';
  if (lower.endsWith('.pptx') || lower.endsWith('.ppt')) return 'pptx';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'jpg';
  if (lower.endsWith('.png') || lower.endsWith('.webp')) return 'png';
  if (/\.(mp3|wav|m4a|webm|ogg)$/.test(lower)) return 'audio';
  return 'txt';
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

export function NotesView({
  notes,
  subjects,
  initialSubjectFilter = 'totes',
  onAddNote,
  onAddCustomTopic,
  onDeleteNote,
  onToggleBookmark,
  onOpenInAi,
}: NotesViewProps) {
  const [subjectFilter, setSubjectFilter] = useState(initialSubjectFilter);
  const [searchQuery, setSearchQuery] = useState('');
  const [semanticScores, setSemanticScores] = useState<Record<string, number> | null>(null);
  const [semanticBusy, setSemanticBusy] = useState(false);
  const [aiError, setAiError] = useState('');
  const [activeNoteId, setActiveNoteId] = useState<string | null>(notes[0]?.id || null);

  // Add manual note modal
  const [showNewModal, setShowNewModal] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newSubject, setNewSubject] = useState(subjects[0]?.id || 'matematiques');
  const [newTopic, setNewTopic] = useState(subjects[0]?.topics[0]?.title || '');
  const [useCustomTopic, setUseCustomTopic] = useState(false);
  const [customTopicTitle, setCustomTopicTitle] = useState('');
  const [newContent, setNewContent] = useState('');

  // File upload / AI extraction
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadStatus, setUploadStatus] = useState('');

  const filteredNotes = notes
    .filter((n) => (subjectFilter === 'totes' ? true : n.subjectId === subjectFilter))
    .filter((n) => {
      if (semanticScores) return true;
      const q = searchQuery.trim().toLowerCase();
      if (!q) return true;
      return (
        n.title.toLowerCase().includes(q) ||
        n.topic.toLowerCase().includes(q) ||
        n.content.toLowerCase().includes(q)
      );
    })
    .sort((a, b) => {
      if (semanticScores) {
        return (semanticScores[b.id] ?? 0) - (semanticScores[a.id] ?? 0);
      }
      if (Boolean(b.bookmarked) !== Boolean(a.bookmarked)) {
        return b.bookmarked ? 1 : -1;
      }
      return b.uploadedAt.localeCompare(a.uploadedAt);
    });

  const activeNote = notes.find((n) => n.id === activeNoteId) || filteredNotes[0] || null;

  const handleSemanticSearch = async () => {
    const q = searchQuery.trim();
    if (q.length < 2) {
      setSemanticScores(null);
      return;
    }
    setSemanticBusy(true);
    setAiError('');
    try {
      const response = await fetch('/api/ai/semantic-search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: q,
          items: notes.slice(0, 30).map((n) => ({
            id: n.id,
            title: n.title,
            text: n.content.slice(0, 2000),
          })),
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        setAiError(data.error || "No s'ha pogut fer la cerca intel·ligent.");
        return;
      }
      const scores: Record<string, number> = {};
      for (const item of data.results || []) {
        scores[item.id] = item.score;
      }
      setSemanticScores(scores);
      if (data.results?.[0]?.id) {
        setActiveNoteId(data.results[0].id);
      }
    } catch {
      setAiError('Error de connexió amb el servidor de cerca intel·ligent.');
    } finally {
      setSemanticBusy(false);
    }
  };

  const selectedManualSubject = subjects.find((s) => s.id === newSubject) || subjects[0];

  const handleCreateManualNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newContent.trim()) return;
    const chosenTopic = useCustomTopic
      ? customTopicTitle.trim() || 'General'
      : newTopic.trim() || selectedManualSubject?.topics[0]?.title || 'General';
    if (
      useCustomTopic &&
      customTopicTitle.trim() &&
      onAddCustomTopic &&
      !selectedManualSubject?.topics.some(
        (t) => t.title.toLowerCase() === customTopicTitle.trim().toLowerCase(),
      )
    ) {
      onAddCustomTopic(newSubject, customTopicTitle.trim(), 'Tema creat des d’Apunts.');
    }
    const note: StudyNote = {
      id: `note-${Date.now()}`,
      title: newTitle.trim(),
      subjectId: newSubject,
      topic: chosenTopic,
      fileType: 'txt',
      content: newContent.trim(),
      sourceLabel: 'Apunts propis',
      uploadedAt: new Date().toISOString().slice(0, 10),
      aiExtractable: true,
    };
    onAddNote(note);
    setActiveNoteId(note.id);
    setUploadStatus(`"${note.title}" desat als apunts (+10 pts)!`);
    setTimeout(() => setUploadStatus(''), 4000);
    setNewTitle('');
    setNewTopic(selectedManualSubject?.topics[0]?.title || '');
    setUseCustomTopic(false);
    setCustomTopicTitle('');
    setNewContent('');
    setShowNewModal(false);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) {
      setAiError('El fitxer supera el límit de 8 MB per a l’anàlisi automàtica.');
      e.target.value = '';
      return;
    }

    setUploading(true);
    setAiError('');
    const fileType = inferFileType(file.name);
    const subjId = subjectFilter !== 'totes' ? subjectFilter : subjects[0]?.id || 'matematiques';
    const subjName = subjects.find((s) => s.id === subjId)?.name || 'General';

    try {
      let extractedContent = '';

      if (file.type === 'text/plain' || file.name.toLowerCase().endsWith('.txt')) {
        extractedContent = await file.text();
      } else if (file.type.startsWith('audio/')) {
        setUploadStatus("Transcrivint l'àudio d'estudi...");
        const base64Audio = await fileToBase64(file);
        const resp = await fetch('/api/ai/transcribe', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            base64Audio,
            mimeType: file.type,
            fileName: file.name,
          }),
        });
        const data = await resp.json();
        if (!resp.ok) {
          throw new Error(data.error || "No s'ha pogut transcriure l'àudio.");
        }
        extractedContent = data.transcript || 'Transcripció buida.';
      } else {
        setUploadStatus('Analitzant document amb Estudi IA...');
        const base64Data = await fileToBase64(file);
        const resp = await fetch('/api/ai/analyze-file', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fileName: file.name,
            mimeType: file.type || 'application/octet-stream',
            base64Data,
            subject: subjName,
          }),
        });
        const data = await resp.json();
        if (!resp.ok) {
          throw new Error(data.error || "No s'ha pogut analitzar el fitxer.");
        }
        extractedContent = data.analysis || 'Fitxer pujat sense text extret.';
      }

      const note: StudyNote = {
        id: `note-${Date.now()}`,
        title: file.name.replace(/\.[^.]+$/, ''),
        subjectId: subjId,
        topic: subjects.find((s) => s.id === subjId)?.topics[0]?.title || 'Document pujat',
        fileType,
        content: extractedContent,
        sourceLabel: `Fitxer: ${file.name}`,
        uploadedAt: new Date().toISOString().slice(0, 10),
        aiExtractable: true,
      };
      onAddNote(note);
      setActiveNoteId(note.id);
      setUploadStatus(`"${file.name}" afegit a ${subjName} (+10 pts)!`);
      setTimeout(() => setUploadStatus(''), 4000);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : "Error en pujar el fitxer.");
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-5 piu-enter">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[var(--piu-navy)]">Apunts i documents</h1>
          <p className="text-sm text-[var(--piu-text-muted)] mt-0.5">
            Puja PDF, imatges, TXT o àudios de classe. Estudi IA els llegeix per respondre amb les teves fonts.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.docx,.xlsx,.pptx,.txt,.jpg,.jpeg,.png,.webp,.mp3,.wav,.m4a,.webm,.mp4"
            className="hidden"
            onChange={handleFileUpload}
          />
          <button
            type="button"
            disabled={uploading}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-xl bg-[#F5C84C] text-[#1E2B3B] font-bold text-sm px-4 py-2.5 hover:brightness-95 disabled:opacity-60 cursor-pointer whitespace-nowrap"
          >
            {uploading ? (
              <Loader2 className="w-4 h-4 animate-spin shrink-0" />
            ) : (
              <Upload className="w-4 h-4 shrink-0" />
            )}
            Puja fitxer o àudio
          </button>
          <button
            type="button"
            onClick={() => setShowNewModal(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-[#26364A] dark:bg-[var(--piu-surface-muted)] dark:border dark:border-[var(--piu-border)] text-white dark:text-[var(--piu-text)] font-semibold text-sm px-4 py-2.5 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4 shrink-0" />
            Nova nota
          </button>
        </div>
      </div>

      {/* Filters & Smart Semantic Search */}
      <div className="flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[var(--piu-text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              if (!e.target.value.trim()) setSemanticScores(null);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleSemanticSearch();
            }}
            placeholder="Cerca per paraula o idea (ex. 'com funciona una resistència LED')..."
            className="w-full rounded-xl border border-[var(--piu-border)] bg-[var(--piu-surface)] pl-9 pr-3 py-2.5 text-sm text-[var(--piu-text)] placeholder:text-[var(--piu-text-muted)]"
          />
        </div>
        <button
          type="button"
          disabled={semanticBusy || searchQuery.trim().length < 2}
          onClick={handleSemanticSearch}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-[var(--piu-border)] bg-[var(--piu-surface)] px-4 py-2.5 text-sm font-semibold text-[var(--piu-navy)] hover:bg-[var(--piu-surface-muted)] disabled:opacity-50 cursor-pointer whitespace-nowrap"
        >
          {semanticBusy ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Sparkles className="w-4 h-4 text-[#55B8A7]" />
          )}
          Cerca semàntica
        </button>
        <select
          value={subjectFilter}
          onChange={(e) => setSubjectFilter(e.target.value)}
          aria-label="Filtra per assignatura"
          className="rounded-xl border border-[var(--piu-border)] bg-[var(--piu-surface)] px-3 py-2.5 text-sm text-[var(--piu-text)]"
        >
          <option value="totes">Totes les assignatures</option>
          {subjects.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </div>

      {uploadStatus && (
        <div className="rounded-xl border border-[#55B8A7]/40 bg-[var(--piu-teal-soft)] px-4 py-2.5 text-sm font-medium text-[var(--piu-navy)]">
          {uploadStatus}
        </div>
      )}

      {aiError && (
        <div className="rounded-xl border border-red-300 dark:border-red-900 bg-red-50 dark:bg-red-950/35 px-4 py-2.5 text-sm text-red-800 dark:text-red-200 flex items-center justify-between gap-2">
          <span>{aiError}</span>
          <button type="button" onClick={() => setAiError('')} className="cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {semanticScores && (
        <div className="flex items-center justify-between text-xs text-[var(--piu-text-muted)]">
          <span>Resultats ordenats per similitud semàntica amb «{searchQuery}».</span>
          <button
            type="button"
            onClick={() => {
              setSemanticScores(null);
              setSearchQuery('');
            }}
            className="text-[#55B8A7] font-semibold hover:underline cursor-pointer"
          >
            Restablir ordre
          </button>
        </div>
      )}

      {/* Split Library + Viewer */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
        <div className="lg:col-span-2 space-y-2.5 max-h-[68vh] overflow-y-auto piu-scroll pr-1">
          {filteredNotes.length === 0 ? (
            <div className="rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-surface)] p-6 text-center text-sm text-[var(--piu-text-muted)]">
              No s&apos;ha trobat cap document amb aquest filtre.
            </div>
          ) : (
            filteredNotes.map((note) => {
              const subj = subjects.find((s) => s.id === note.subjectId);
              const isActive = activeNote?.id === note.id;
              const score = semanticScores?.[note.id];
              return (
                <button
                  key={note.id}
                  type="button"
                  onClick={() => setActiveNoteId(note.id)}
                  className={`w-full rounded-xl border p-4 text-left transition-colors cursor-pointer ${
                    isActive
                      ? 'border-[#F5C84C] bg-[var(--piu-yellow-soft)]'
                      : 'border-[var(--piu-border)] bg-[var(--piu-surface)] hover:bg-[var(--piu-surface-muted)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs text-[var(--piu-text-muted)]">
                    <span className="flex items-center gap-1.5 min-w-0">
                      {note.fileType === 'audio' ? (
                        <FileAudio className="w-3.5 h-3.5 text-[#55B8A7] shrink-0" />
                      ) : (
                        <FileText className="w-3.5 h-3.5 text-[#55B8A7] shrink-0" />
                      )}
                      <span className="uppercase font-mono">{note.fileType}</span>
                      <span>·</span>
                      <span className="truncate">{subj?.shortName || 'General'}</span>
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      {score !== undefined && (
                        <span className="font-mono text-[11px] font-bold text-[#0F766E] dark:text-[#62C7B6] tabular-nums">
                          {Math.round(score * 100)}%
                        </span>
                      )}
                      {note.bookmarked && (
                        <Bookmark className="w-3.5 h-3.5 text-[#D97706] fill-[#F5C84C]" />
                      )}
                    </div>
                  </div>
                  <p className="text-sm font-bold text-[var(--piu-navy)] mt-1.5 line-clamp-2">
                    {note.title}
                  </p>
                  <p className="text-xs text-[var(--piu-text-muted)] mt-1 tabular-nums">
                    {note.topic} · {note.uploadedAt}
                  </p>
                </button>
              );
            })
          )}
        </div>

        <div className="lg:col-span-3">
          {activeNote ? (
            <div className="rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-surface)] p-5 sm:p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[var(--piu-border)]">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#55B8A7]">
                    {subjects.find((s) => s.id === activeNote.subjectId)?.name || 'General'} ·{' '}
                    {activeNote.sourceLabel}
                  </p>
                  <h2 className="text-xl font-bold text-[var(--piu-navy)] mt-1">
                    {activeNote.title}
                  </h2>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onToggleBookmark(activeNote.id)}
                    aria-label="Destaca aquest document"
                    className="p-2 rounded-lg border border-[var(--piu-border)] hover:bg-[var(--piu-surface-muted)] cursor-pointer"
                  >
                    <Bookmark
                      className={`w-4 h-4 ${
                        activeNote.bookmarked
                          ? 'text-[#D97706] fill-[#F5C84C]'
                          : 'text-[var(--piu-text-muted)]'
                      }`}
                    />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onDeleteNote(activeNote.id);
                      setActiveNoteId(null);
                    }}
                    aria-label="Elimina aquest document"
                    className="p-2 rounded-lg border border-[var(--piu-border)] text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/35 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] p-4 sm:p-5 max-h-[44vh] overflow-y-auto piu-scroll">
                <RichText content={activeNote.content} />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs text-[var(--piu-text-muted)]">
                  Actualitzat el {activeNote.uploadedAt}
                  {activeNote.isSample ? ' · Material de mostra' : ''}
                </span>
                <button
                  type="button"
                  onClick={() => onOpenInAi(activeNote.id)}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#26364A] dark:bg-[#F5C84C] text-white dark:text-[#1E2B3B] font-bold text-sm px-4 py-2.5 cursor-pointer"
                >
                  <Sparkles className="w-4 h-4 shrink-0" />
                  Generar resum, esquema o test
                </button>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-surface)] p-10 text-center text-sm text-[var(--piu-text-muted)]">
              Selecciona un apunt de la llista o puja un fitxer nou per visualitzar-lo aquí.
            </div>
          )}
        </div>
      </div>

      {/* Create Manual Note Modal */}
      {showNewModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Nova nota d'estudi"
        >
          <form
            onSubmit={handleCreateManualNote}
            className="w-full max-w-lg rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-surface)] p-6 space-y-4 shadow-xl piu-enter"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-[var(--piu-navy)]">Afegir nota manual</h2>
              <button
                type="button"
                onClick={() => setShowNewModal(false)}
                className="p-2 rounded-lg hover:bg-[var(--piu-surface-muted)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-[var(--piu-text-muted)] block mb-1">
                  Títol dels apunts
                </label>
                <input
                  type="text"
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="Ex. Tema 4: Equacions de segon grau"
                  className="w-full rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-[var(--piu-text-muted)] block mb-1">
                    Assignatura
                  </label>
                  <select
                    value={newSubject}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setNewSubject(nextId);
                      const nextSubj = subjects.find((s) => s.id === nextId);
                      setNewTopic(nextSubj?.topics[0]?.title || '');
                      setUseCustomTopic(false);
                    }}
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
                  <label className="text-xs font-semibold text-[var(--piu-text-muted)] block mb-1">
                    Tema
                  </label>
                  <select
                    value={useCustomTopic ? '__custom__' : newTopic}
                    onChange={(e) => {
                      if (e.target.value === '__custom__') {
                        setUseCustomTopic(true);
                      } else {
                        setUseCustomTopic(false);
                        setNewTopic(e.target.value);
                      }
                    }}
                    className="w-full rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] px-3 py-2 text-sm"
                  >
                    {(selectedManualSubject?.topics || []).map((t) => (
                      <option key={t.id} value={t.title}>
                        {t.title}
                      </option>
                    ))}
                    <option value="General">General</option>
                    <option value="__custom__">+ Nou tema personalitzat...</option>
                  </select>
                </div>
              </div>
              {useCustomTopic && (
                <div>
                  <label className="text-xs font-semibold text-[var(--piu-text-muted)] block mb-1">
                    Nom del nou tema (s&apos;afegirà a l&apos;assignatura)
                  </label>
                  <input
                    type="text"
                    required
                    value={customTopicTitle}
                    onChange={(e) => setCustomTopicTitle(e.target.value)}
                    placeholder="Ex. Logaritmes i exponencials"
                    className="w-full rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] px-3 py-2 text-sm"
                  />
                </div>
              )}
              <div>
                <label className="text-xs font-semibold text-[var(--piu-text-muted)] block mb-1">
                  Contingut (pots usar **negreta** i `fórmules`)
                </label>
                <textarea
                  required
                  rows={6}
                  value={newContent}
                  onChange={(e) => setNewContent(e.target.value)}
                  placeholder="Escriu o enganxa aquí el resum de classe..."
                  className="w-full rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] px-3 py-2 text-sm resize-y"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowNewModal(false)}
                className="rounded-xl border border-[var(--piu-border)] px-4 py-2 text-sm font-semibold cursor-pointer"
              >
                Cancel·la
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#F5C84C] text-[#1E2B3B] font-bold text-sm px-5 py-2 cursor-pointer"
              >
                Desa els apunts
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
