import { useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  FileText,
  MessageSquare,
  Play,
  Plus,
  Search,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import type { StudyNote, StudyTask, SubjectData } from '../../types/piu';
import { RichText } from '../RichText';

interface SubjectsViewProps {
  subjects: SubjectData[];
  allBaseSubjects: SubjectData[];
  notes: StudyNote[];
  tasks: StudyTask[];
  selectedSubjectId: string | null;
  onSelectSubject: (id: string | null) => void;
  onStartQuiz: (subject: SubjectData) => void;
  onOpenAiWithSubject: (subjectId: string) => void;
  onOpenTeacherChat: (subjectId: string) => void;
  onOpenNotesForSubject: (subjectId: string) => void;
  onToggleTaskStatus: (taskId: string) => void;
  onToggleSubjectActive: (subjectId: string, enabled: boolean) => void;
  onCreateCustomSubject: (params: {
    name: string;
    shortName: string;
    color: string;
    firstTopic: string;
  }) => void;
  onAddCustomTopic: (subjectId: string, topicTitle: string, description?: string) => void;
}

const SUBJECT_COLOR_SWATCHES = [
  '#2563EB',
  '#0D9488',
  '#D97706',
  '#DC2626',
  '#9333EA',
  '#16A34A',
  '#EC4899',
  '#0284C7',
];

export function SubjectsView({
  subjects,
  allBaseSubjects,
  notes,
  tasks,
  selectedSubjectId,
  onSelectSubject,
  onStartQuiz,
  onOpenAiWithSubject,
  onOpenTeacherChat,
  onOpenNotesForSubject,
  onToggleTaskStatus,
  onToggleSubjectActive,
  onCreateCustomSubject,
  onAddCustomTopic,
}: SubjectsViewProps) {
  const [search, setSearch] = useState('');
  const [activeTab, setActiveTab] = useState<'temes' | 'apunts' | 'tasques'>('temes');
  const [expandedTopic, setExpandedTopic] = useState<string | null>(null);

  // Manage ESO subjects modal
  const [showManageEso, setShowManageEso] = useState(false);

  // Create custom subject modal
  const [showCreateSubject, setShowCreateSubject] = useState(false);
  const [customSubName, setCustomSubName] = useState('');
  const [customSubShort, setCustomSubShort] = useState('');
  const [customSubColor, setCustomSubColor] = useState(SUBJECT_COLOR_SWATCHES[0]);
  const [customFirstTopic, setCustomFirstTopic] = useState('');

  // Inline custom topic form inside active subject
  const [newTopicTitle, setNewTopicTitle] = useState('');
  const [newTopicDesc, setNewTopicDesc] = useState('');

  const activeSubject = subjects.find((s) => s.id === selectedSubjectId) || null;
  const activeSubjectIds = new Set(subjects.map((s) => s.id));
  const customOnlySubjects = subjects.filter(
    (s) => s.isCustom && !allBaseSubjects.some((b) => b.id === s.id),
  );
  const manageableSubjects = [...allBaseSubjects, ...customOnlySubjects];

  const filteredSubjects = subjects.filter((s) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      s.name.toLowerCase().includes(q) ||
      s.topics.some((t) => t.title.toLowerCase().includes(q))
    );
  });

  const handleSubmitCustomSubject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customSubName.trim()) return;
    onCreateCustomSubject({
      name: customSubName.trim(),
      shortName: customSubShort.trim() || customSubName.trim().slice(0, 12),
      color: customSubColor,
      firstTopic: customFirstTopic.trim(),
    });
    setCustomSubName('');
    setCustomSubShort('');
    setCustomFirstTopic('');
    setShowCreateSubject(false);
  };

  const handleAddTopicSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSubject || !newTopicTitle.trim()) return;
    onAddCustomTopic(activeSubject.id, newTopicTitle.trim(), newTopicDesc.trim());
    setNewTopicTitle('');
    setNewTopicDesc('');
  };

  if (activeSubject) {
    const subjectNotes = notes.filter((n) => n.subjectId === activeSubject.id);
    const subjectTasks = tasks.filter((t) => t.subjectId === activeSubject.id);
    const hasQuiz = activeSubject.quiz.length > 0;

    return (
      <div className="space-y-6 piu-enter">
        <button
          type="button"
          onClick={() => onSelectSubject(null)}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--piu-text-muted)] hover:text-[var(--piu-navy)] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Torna a assignatures
        </button>

        <section className="rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-surface)] p-5 sm:p-7">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs font-semibold text-[var(--piu-text-muted)] flex-wrap">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: activeSubject.color }}
                />
                <span>{activeSubject.teacherRole}</span>
                {activeSubject.officeHours && (
                  <>
                    <span>·</span>
                    <span>Horari: {activeSubject.officeHours.label}</span>
                  </>
                )}
                <span>·</span>
                <span className="tabular-nums">{activeSubject.progress}% completat</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-[var(--piu-navy)] mt-1">
                {activeSubject.name}
              </h1>
              <div className="mt-3 max-w-sm h-2 rounded-full bg-[var(--piu-surface-muted)] overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{ width: `${activeSubject.progress}%`, backgroundColor: activeSubject.color }}
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-2.5 shrink-0">
              {hasQuiz ? (
                <button
                  type="button"
                  onClick={() => onStartQuiz(activeSubject)}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#F5C84C] text-[#1E2B3B] font-bold text-sm px-4 py-2.5 hover:brightness-95 cursor-pointer whitespace-nowrap"
                >
                  <Play className="w-4 h-4 shrink-0" />
                  Fes el test ({activeSubject.quiz.length} preg.)
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onOpenAiWithSubject(activeSubject.id)}
                  className="inline-flex items-center gap-2 rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] text-[var(--piu-navy)] font-semibold text-xs sm:text-sm px-4 py-2.5 hover:bg-[var(--piu-surface-muted)] cursor-pointer whitespace-nowrap"
                >
                  <Sparkles className="w-4 h-4 text-[#55B8A7] shrink-0" />
                  Sense test propi encara — prova Estudi IA
                </button>
              )}
              <button
                type="button"
                onClick={() => onOpenAiWithSubject(activeSubject.id)}
                className="inline-flex items-center gap-2 rounded-xl bg-[#26364A] dark:bg-[var(--piu-surface-muted)] dark:border dark:border-[var(--piu-border)] text-white dark:text-[var(--piu-text)] font-semibold text-sm px-4 py-2.5 cursor-pointer whitespace-nowrap"
              >
                <Sparkles className="w-4 h-4 text-[#F5C84C] shrink-0" />
                Estudiar amb IA
              </button>
              <button
                type="button"
                onClick={() => onOpenTeacherChat(activeSubject.id)}
                className="inline-flex items-center gap-2 rounded-xl border border-[var(--piu-border)] text-[var(--piu-text)] font-semibold text-sm px-4 py-2.5 hover:bg-[var(--piu-surface-muted)] cursor-pointer whitespace-nowrap"
              >
                <MessageSquare className="w-4 h-4 shrink-0" />
                Professor/a
              </button>
            </div>
          </div>

          {/* 3 clean tabs */}
          <div className="flex items-center gap-1 border-b border-[var(--piu-border)] mt-6 overflow-x-auto">
            {[
              { id: 'temes' as const, label: `Temes (${activeSubject.topics.length})`, icon: BookOpen },
              { id: 'apunts' as const, label: `Apunts (${subjectNotes.length})`, icon: FileText },
              { id: 'tasques' as const, label: `Tasques (${subjectTasks.length})`, icon: ClipboardList },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    active
                      ? 'border-[#F5C84C] text-[var(--piu-navy)]'
                      : 'border-transparent text-[var(--piu-text-muted)] hover:text-[var(--piu-navy)]'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {tab.label}
                </button>
              );
            })}
          </div>
        </section>

        {activeTab === 'temes' && (
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
            <div className="lg:col-span-2 space-y-3">
              {activeSubject.topics.length === 0 ? (
                <div className="rounded-xl border border-[var(--piu-border)] bg-[var(--piu-surface)] p-4 text-xs text-[var(--piu-text-muted)]">
                  Encara no hi ha temes en aquesta assignatura. Afegeix-ne un a sota!
                </div>
              ) : (
                activeSubject.topics.map((topic) => {
                  const open = expandedTopic === topic.id;
                  return (
                    <div
                      key={topic.id}
                      className="rounded-xl border border-[var(--piu-border)] bg-[var(--piu-surface)] overflow-hidden"
                    >
                      <button
                        type="button"
                        onClick={() => setExpandedTopic(open ? null : topic.id)}
                        className="w-full p-4 flex items-center justify-between gap-3 text-left cursor-pointer hover:bg-[var(--piu-surface-muted)] transition-colors"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-[var(--piu-navy)]">{topic.title}</p>
                          <p className="text-xs text-[var(--piu-text-muted)] tabular-nums mt-0.5">
                            Progrés: {topic.progress}%
                          </p>
                        </div>
                        {open ? (
                          <ChevronUp className="w-4 h-4 text-[var(--piu-text-muted)] shrink-0" />
                        ) : (
                          <ChevronDown className="w-4 h-4 text-[var(--piu-text-muted)] shrink-0" />
                        )}
                      </button>
                      {open && (
                        <div className="px-4 pb-4 pt-1 border-t border-[var(--piu-border)] space-y-3">
                          <p className="text-xs text-[var(--piu-text-muted)] leading-relaxed">
                            {topic.description}
                          </p>
                          <div className="h-1.5 rounded-full bg-[var(--piu-surface-muted)] overflow-hidden">
                            <div
                              className="h-full rounded-full"
                              style={{ width: `${topic.progress}%`, backgroundColor: activeSubject.color }}
                            />
                          </div>
                          <button
                            type="button"
                            onClick={() => onOpenAiWithSubject(activeSubject.id)}
                            className="text-xs font-semibold text-[#55B8A7] hover:underline cursor-pointer"
                          >
                            Demana una explicació pas a pas a Estudi IA
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}

              {/* Inline Add Custom Topic */}
              <form
                onSubmit={handleAddTopicSubmit}
                className="rounded-xl border border-dashed border-[var(--piu-border)] bg-[var(--piu-surface)] p-4 space-y-2.5"
              >
                <p className="text-xs font-bold text-[var(--piu-navy)] flex items-center gap-1.5">
                  <Plus className="w-3.5 h-3.5 text-[#55B8A7]" />
                  Afegeix un tema nou
                </p>
                <input
                  type="text"
                  value={newTopicTitle}
                  onChange={(e) => setNewTopicTitle(e.target.value)}
                  placeholder="Nom del tema (ex. Unitat 5: Logaritmes)"
                  className="w-full rounded-lg border border-[var(--piu-border)] bg-[var(--piu-canvas)] px-3 py-2 text-xs text-[var(--piu-text)]"
                />
                <input
                  type="text"
                  value={newTopicDesc}
                  onChange={(e) => setNewTopicDesc(e.target.value)}
                  placeholder="Descripció breu (opcional)"
                  className="w-full rounded-lg border border-[var(--piu-border)] bg-[var(--piu-canvas)] px-3 py-2 text-xs text-[var(--piu-text)]"
                />
                <button
                  type="submit"
                  disabled={!newTopicTitle.trim()}
                  className="w-full rounded-lg bg-[#26364A] dark:bg-[#F5C84C] text-white dark:text-[#1E2B3B] font-bold text-xs py-2 disabled:opacity-45 cursor-pointer"
                >
                  + Afegir tema
                </button>
              </form>
            </div>

            <div className="lg:col-span-3 rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-surface)] p-5 sm:p-6 space-y-5">
              <div>
                <p className="text-xs font-semibold text-[#55B8A7]">Resum de referència</p>
                <h2 className="text-xl font-bold text-[var(--piu-navy)] mt-0.5">
                  {activeSubject.summary.title}
                </h2>
                <p className="text-sm text-[var(--piu-text-muted)] mt-2 leading-relaxed">
                  {activeSubject.summary.intro}
                </p>
              </div>

              <div className="space-y-4">
                {activeSubject.summary.sections.map((sec) => (
                  <div
                    key={sec.heading}
                    className="rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] p-4 space-y-2"
                  >
                    <h3 className="text-sm font-bold text-[var(--piu-navy)]">{sec.heading}</h3>
                    <RichText content={sec.body} className="text-[var(--piu-text)]" />
                    {sec.formula && (
                      <div className="font-mono text-xs bg-[var(--piu-surface)] border border-[var(--piu-border)] rounded-lg px-3 py-2 text-[var(--piu-navy)] overflow-x-auto">
                        {sec.formula}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              <div>
                <h3 className="text-sm font-bold text-[var(--piu-navy)] mb-2">Idees clau</h3>
                <ul className="space-y-1.5 text-sm">
                  {activeSubject.summary.keyIdeas.map((idea) => (
                    <li key={idea} className="flex items-start gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-[#55B8A7] shrink-0 mt-0.5" />
                      <RichText content={idea} className="flex-1 min-w-0" />
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'apunts' && (
          <section className="rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-surface)] p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-bold text-[var(--piu-navy)]">
                Materials de {activeSubject.shortName}
              </h2>
              <button
                type="button"
                onClick={() => onOpenNotesForSubject(activeSubject.id)}
                className="text-xs font-semibold text-[#55B8A7] hover:underline cursor-pointer"
              >
                Gestionar tots els apunts
              </button>
            </div>
            {subjectNotes.length === 0 ? (
              <p className="text-sm text-[var(--piu-text-muted)] py-4">
                Encara no hi ha apunts pujats per a aquesta assignatura. Ves a Apunts per afegir el teu primer PDF o resum.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {subjectNotes.map((note) => (
                  <div
                    key={note.id}
                    className="rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] p-4 space-y-2"
                  >
                    <p className="text-xs text-[var(--piu-text-muted)] uppercase font-mono">
                      {note.fileType} · {note.uploadedAt}
                    </p>
                    <h3 className="text-sm font-bold text-[var(--piu-navy)]">{note.title}</h3>
                    <p className="text-xs text-[var(--piu-text-muted)] line-clamp-3">
                      {note.content}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {activeTab === 'tasques' && (
          <section className="rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-surface)] p-5 sm:p-6 space-y-4">
            <h2 className="text-lg font-bold text-[var(--piu-navy)]">
              Tasques de {activeSubject.shortName}
            </h2>
            {subjectTasks.length === 0 ? (
              <p className="text-sm text-[var(--piu-text-muted)] py-4">
                No tens tasques pendents d&apos;aquesta matèria.
              </p>
            ) : (
              <div className="divide-y divide-[var(--piu-border)]">
                {subjectTasks.map((t) => (
                  <div key={t.id} className="py-3 flex items-start gap-3">
                    <button
                      type="button"
                      onClick={() => onToggleTaskStatus(t.id)}
                      aria-label={`Canvia estat de ${t.title}`}
                      className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center cursor-pointer shrink-0 ${
                        t.status === 'completada'
                          ? 'bg-[#55B8A7] border-[#55B8A7] text-white'
                          : 'border-[var(--piu-border)] text-transparent hover:border-[#55B8A7]'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    </button>
                    <div className="min-w-0 flex-1">
                      <p
                        className={`text-sm font-semibold ${
                          t.status === 'completada'
                            ? 'line-through text-[var(--piu-text-muted)]'
                            : 'text-[var(--piu-navy)]'
                        }`}
                      >
                        {t.title}
                      </p>
                      <p className="text-xs text-[var(--piu-text-muted)] mt-0.5">
                        {t.description} · Venciment {t.dueDate}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6 piu-enter">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[var(--piu-navy)]">Assignatures</h1>
          <p className="text-sm text-[var(--piu-text-muted)] mt-0.5">
            Tria les matèries d&apos;ESO que fas aquest curs, treu optatives o crea assignatures i temes nous.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative w-full sm:w-60">
            <Search className="w-4 h-4 text-[var(--piu-text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cerca assignatura o tema..."
              className="w-full rounded-xl border border-[var(--piu-border)] bg-[var(--piu-surface)] pl-9 pr-3 py-2 text-sm text-[var(--piu-text)] placeholder:text-[var(--piu-text-muted)]"
            />
          </div>
          <button
            type="button"
            onClick={() => setShowManageEso(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--piu-border)] bg-[var(--piu-surface)] px-3.5 py-2 text-xs sm:text-sm font-semibold text-[var(--piu-navy)] hover:bg-[var(--piu-surface-muted)] cursor-pointer whitespace-nowrap"
          >
            <SlidersHorizontal className="w-4 h-4 text-[#55B8A7]" />
            Gestionar ESO
          </button>
          <button
            type="button"
            onClick={() => setShowCreateSubject(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#F5C84C] text-[#1E2B3B] font-bold text-xs sm:text-sm px-3.5 py-2 hover:brightness-95 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Nova assignatura
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {filteredSubjects.map((subj) => {
          const noteCount = notes.filter((n) => n.subjectId === subj.id).length;
          const pendingCount = tasks.filter(
            (t) => t.subjectId === subj.id && t.status !== 'completada',
          ).length;

          return (
            <div
              key={subj.id}
              className="rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-surface)] p-5 flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-3 h-3 rounded-full shrink-0"
                      style={{ backgroundColor: subj.color }}
                    />
                    <h2 className="text-base font-bold text-[var(--piu-navy)] truncate">
                      {subj.name}
                    </h2>
                  </span>
                  <span className="text-xs font-bold text-[var(--piu-navy)] tabular-nums shrink-0">
                    {subj.progress}%
                  </span>
                </div>
                <p className="text-xs text-[var(--piu-text-muted)] mt-1.5">
                  {subj.topics.length} temes · {noteCount} apunts · {pendingCount} tasques pendents
                </p>
                <div className="mt-3 h-1.5 rounded-full bg-[var(--piu-surface-muted)] overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{ width: `${subj.progress}%`, backgroundColor: subj.color }}
                  />
                </div>
                <ul className="mt-3 space-y-1 text-xs text-[var(--piu-text-muted)]">
                  {subj.topics.slice(0, 3).map((topic) => (
                    <li key={topic.id} className="truncate">
                      · {topic.title}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="flex items-center gap-2 pt-3 border-t border-[var(--piu-border)]">
                <button
                  type="button"
                  onClick={() => onSelectSubject(subj.id)}
                  className="flex-1 rounded-xl bg-[#26364A] dark:bg-[var(--piu-surface-muted)] dark:border dark:border-[var(--piu-border)] text-white dark:text-[var(--piu-text)] text-xs font-bold py-2 px-3 cursor-pointer"
                >
                  Obrir matèria
                </button>
                {subj.quiz.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => onStartQuiz(subj)}
                    className="rounded-xl bg-[#F5C84C] text-[#1E2B3B] text-xs font-bold py-2 px-3 hover:brightness-95 cursor-pointer whitespace-nowrap"
                  >
                    Test
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onOpenAiWithSubject(subj.id)}
                    className="rounded-xl border border-[var(--piu-border)] text-[var(--piu-navy)] text-xs font-bold py-2 px-3 hover:bg-[var(--piu-surface-muted)] cursor-pointer whitespace-nowrap"
                  >
                    IA
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Manage ESO & Optional Subjects Modal */}
      {showManageEso && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Gestionar assignatures d'ESO"
        >
          <div className="w-full max-w-2xl rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-surface)] p-5 sm:p-6 space-y-4 shadow-2xl max-h-[85vh] flex flex-col piu-enter">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-extrabold text-[var(--piu-navy)]">
                  Assignatures d&apos;ESO ({subjects.length} actives)
                </h2>
                <p className="text-xs text-[var(--piu-text-muted)]">
                  Marca les assignatures i optatives que curses i desmarca les que no fas.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowManageEso(false)}
                className="p-2 rounded-lg hover:bg-[var(--piu-surface-muted)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-y-auto piu-scroll pr-1 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {manageableSubjects.map((s) => {
                const enabled = activeSubjectIds.has(s.id);
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => onToggleSubjectActive(s.id, !enabled)}
                    className={`rounded-xl border p-3 text-left flex items-center justify-between gap-2.5 transition-colors cursor-pointer ${
                      enabled
                        ? 'border-[#55B8A7] bg-[var(--piu-teal-soft)]/50'
                        : 'border-[var(--piu-border)] bg-[var(--piu-canvas)] opacity-75 hover:opacity-100'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-3 h-3 rounded-full shrink-0"
                        style={{ backgroundColor: s.color }}
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[var(--piu-navy)] truncate">{s.name}</p>
                        <p className="text-[10px] text-[var(--piu-text-muted)]">
                          {s.isCustom ? 'Personalitzada' : s.isOptional ? 'Optativa ESO' : 'Troncal ESO'}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${
                        enabled
                          ? 'bg-[#55B8A7] border-[#55B8A7] text-white'
                          : 'border-[var(--piu-border)] text-transparent'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" />
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex justify-end pt-2 border-t border-[var(--piu-border)]">
              <button
                type="button"
                onClick={() => setShowManageEso(false)}
                className="rounded-xl bg-[#26364A] dark:bg-[#F5C84C] text-white dark:text-[#1E2B3B] font-bold text-xs px-5 py-2 cursor-pointer"
              >
                Fet
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create Custom Subject Modal */}
      {showCreateSubject && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Nova assignatura personalitzada"
        >
          <form
            onSubmit={handleSubmitCustomSubject}
            className="w-full max-w-md rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-surface)] p-6 space-y-4 shadow-2xl piu-enter"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold text-[var(--piu-navy)]">
                Crea una assignatura
              </h2>
              <button
                type="button"
                onClick={() => setShowCreateSubject(false)}
                className="p-2 rounded-lg hover:bg-[var(--piu-surface-muted)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-[var(--piu-text-muted)] block mb-1">
                  Nom complet *
                </label>
                <input
                  type="text"
                  required
                  value={customSubName}
                  onChange={(e) => setCustomSubName(e.target.value)}
                  placeholder="Ex. Robòtica i Emprenedoria"
                  className="w-full rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-[var(--piu-text-muted)] block mb-1">
                  Nom curt (opcional)
                </label>
                <input
                  type="text"
                  value={customSubShort}
                  onChange={(e) => setCustomSubShort(e.target.value)}
                  placeholder="Ex. Robòtica"
                  className="w-full rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-[var(--piu-text-muted)] block mb-1">
                  Primer tema (opcional)
                </label>
                <input
                  type="text"
                  value={customFirstTopic}
                  onChange={(e) => setCustomFirstTopic(e.target.value)}
                  placeholder="Ex. Sensors i Arduino"
                  className="w-full rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-[var(--piu-text-muted)] block mb-1.5">
                  Color identificatiu
                </label>
                <div className="flex flex-wrap gap-2">
                  {SUBJECT_COLOR_SWATCHES.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setCustomSubColor(hex)}
                      aria-label={`Color ${hex}`}
                      className={`w-7 h-7 rounded-full border-2 cursor-pointer transition-transform ${
                        customSubColor === hex
                          ? 'border-[var(--piu-navy)] scale-110'
                          : 'border-transparent'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowCreateSubject(false)}
                className="rounded-xl border border-[var(--piu-border)] px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                Cancel·la
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#F5C84C] text-[#1E2B3B] font-bold text-xs px-5 py-2 cursor-pointer"
              >
                Crea assignatura
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

