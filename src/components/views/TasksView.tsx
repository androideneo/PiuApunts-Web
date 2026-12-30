import { useState } from 'react';
import { CheckCircle2, Circle, Clock, Pencil, Plus, Trash2, X } from 'lucide-react';
import type { StudyTask, SubjectData, TaskPriority, TaskStatus } from '../../types/piu';

interface TasksViewProps {
  tasks: StudyTask[];
  subjects: SubjectData[];
  onAddTask: (task: StudyTask) => void;
  onUpdateTask: (task: StudyTask) => void;
  onDeleteTask: (id: string) => void;
}

const STATUS_LABEL: Record<TaskStatus, string> = {
  pendent: 'Pendent',
  en_curs: 'En curs',
  completada: 'Completada',
};

export function TasksView({
  tasks,
  subjects,
  onAddTask,
  onUpdateTask,
  onDeleteTask,
}: TasksViewProps) {
  const [statusFilter, setStatusFilter] = useState<'totes' | TaskStatus>('totes');
  const [subjectFilter, setSubjectFilter] = useState('totes');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<StudyTask | null>(null);

  const [title, setTitle] = useState('');
  const [subjectId, setSubjectId] = useState(subjects[0]?.id || 'matematiques');
  const [description, setDescription] = useState('');
  const [dueDate, setDueDate] = useState(new Date().toISOString().slice(0, 10));
  const [priority, setPriority] = useState<TaskPriority>('mitjana');
  const [status, setStatus] = useState<TaskStatus>('pendent');

  const openNew = () => {
    setEditingTask(null);
    setTitle('');
    setSubjectId(subjects[0]?.id || 'matematiques');
    setDescription('');
    setDueDate(new Date().toISOString().slice(0, 10));
    setPriority('mitjana');
    setStatus('pendent');
    setModalOpen(true);
  };

  const openEdit = (t: StudyTask) => {
    setEditingTask(t);
    setTitle(t.title);
    setSubjectId(t.subjectId);
    setDescription(t.description);
    setDueDate(t.dueDate);
    setPriority(t.priority);
    setStatus(t.status);
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    if (editingTask) {
      onUpdateTask({
        ...editingTask,
        title: title.trim(),
        subjectId,
        description: description.trim(),
        dueDate,
        priority,
        status,
      });
    } else {
      onAddTask({
        id: `task-${Date.now()}`,
        title: title.trim(),
        subjectId,
        description: description.trim(),
        dueDate,
        priority,
        status,
      });
    }
    setModalOpen(false);
  };

  const cycleStatus = (t: StudyTask) => {
    const next: TaskStatus =
      t.status === 'pendent'
        ? 'en_curs'
        : t.status === 'en_curs'
          ? 'completada'
          : 'pendent';
    onUpdateTask({ ...t, status: next });
  };

  const filtered = tasks
    .filter((t) => (statusFilter === 'totes' ? true : t.status === statusFilter))
    .filter((t) => (subjectFilter === 'totes' ? true : t.subjectId === subjectFilter))
    .sort((a, b) => {
      if ((a.status === 'completada') !== (b.status === 'completada')) {
        return a.status === 'completada' ? 1 : -1;
      }
      return a.dueDate.localeCompare(b.dueDate);
    });

  const counts = {
    totes: tasks.length,
    pendent: tasks.filter((t) => t.status === 'pendent').length,
    en_curs: tasks.filter((t) => t.status === 'en_curs').length,
    completada: tasks.filter((t) => t.status === 'completada').length,
  };

  return (
    <div className="space-y-5 piu-enter">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[var(--piu-navy)]">Tasques i deures</h1>
          <p className="text-sm text-[var(--piu-text-muted)] mt-0.5 tabular-nums">
            {counts.pendent} pendents · {counts.en_curs} en curs · {counts.completada} completades
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center gap-2 rounded-xl bg-[#F5C84C] text-[#1E2B3B] font-bold text-sm px-4 py-2.5 hover:brightness-95 cursor-pointer whitespace-nowrap"
        >
          <Plus className="w-4 h-4 shrink-0" />
          Nova tasca
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-1 border-b border-[var(--piu-border)] overflow-x-auto">
          {(
            [
              { id: 'totes', label: `Totes (${counts.totes})` },
              { id: 'pendent', label: `Pendents (${counts.pendent})` },
              { id: 'en_curs', label: `En curs (${counts.en_curs})` },
              { id: 'completada', label: `Completades (${counts.completada})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3.5 py-2 text-sm font-semibold border-b-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
                statusFilter === tab.id
                  ? 'border-[#F5C84C] text-[var(--piu-navy)]'
                  : 'border-transparent text-[var(--piu-text-muted)] hover:text-[var(--piu-navy)]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <select
          value={subjectFilter}
          onChange={(e) => setSubjectFilter(e.target.value)}
          aria-label="Filtra tasques per assignatura"
          className="rounded-xl border border-[var(--piu-border)] bg-[var(--piu-surface)] px-3 py-2 text-sm"
        >
          <option value="totes">Totes les assignatures</option>
          {subjects.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </div>

      {/* Task List */}
      <section className="rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-surface)] overflow-hidden">
        {filtered.length === 0 ? (
          <p className="p-8 text-center text-sm text-[var(--piu-text-muted)]">
            No hi ha tasques en aquesta vista.
          </p>
        ) : (
          <div className="divide-y divide-[var(--piu-border)]">
            {filtered.map((task) => {
              const subj = subjects.find((s) => s.id === task.subjectId);
              return (
                <div
                  key={task.id}
                  className="p-4 sm:p-5 flex items-start gap-3.5 hover:bg-[var(--piu-canvas)]/60 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => cycleStatus(task)}
                    title={`Estat: ${STATUS_LABEL[task.status]} (clica per canviar)`}
                    className="mt-0.5 cursor-pointer shrink-0"
                  >
                    {task.status === 'completada' ? (
                      <CheckCircle2 className="w-5 h-5 text-[#55B8A7]" />
                    ) : task.status === 'en_curs' ? (
                      <Clock className="w-5 h-5 text-[#D97706]" />
                    ) : (
                      <Circle className="w-5 h-5 text-[var(--piu-text-muted)] hover:text-[#55B8A7]" />
                    )}
                  </button>

                  <div className="min-w-0 flex-1">
                    <p
                      className={`text-sm font-bold ${
                        task.status === 'completada'
                          ? 'line-through text-[var(--piu-text-muted)]'
                          : 'text-[var(--piu-navy)]'
                      }`}
                    >
                      {task.title}
                    </p>
                    {task.description && (
                      <p className="text-xs text-[var(--piu-text-muted)] mt-1 leading-relaxed">
                        {task.description}
                      </p>
                    )}
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--piu-text-muted)] mt-2 tabular-nums">
                      <span className="inline-flex items-center gap-1.5">
                        <span
                          className="w-2 h-2 rounded-full"
                          style={{ backgroundColor: subj?.color || '#55B8A7' }}
                        />
                        {subj?.name || 'General'}
                      </span>
                      <span>·</span>
                      <span>Venciment: {task.dueDate}</span>
                      <span>·</span>
                      <span>{STATUS_LABEL[task.status]}</span>
                      <span>·</span>
                      <span
                        className={
                          task.priority === 'alta'
                            ? 'text-red-600 dark:text-red-400 font-semibold'
                            : task.priority === 'mitjana'
                              ? 'text-[#D97706] dark:text-[#F5C84C] font-semibold'
                              : ''
                        }
                      >
                        Prioritat {task.priority}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEdit(task)}
                      aria-label={`Edita ${task.title}`}
                      className="p-2 rounded-lg text-[var(--piu-text-muted)] hover:bg-[var(--piu-surface-muted)] cursor-pointer"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteTask(task.id)}
                      aria-label={`Elimina ${task.title}`}
                      className="p-2 rounded-lg text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/35 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label={editingTask ? 'Editar tasca' : 'Nova tasca'}
        >
          <form
            onSubmit={handleSave}
            className="w-full max-w-lg rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-surface)] p-6 space-y-4 shadow-xl piu-enter"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-[var(--piu-navy)]">
                {editingTask ? 'Editar tasca' : 'Afegir nova tasca'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-2 rounded-lg hover:bg-[var(--piu-surface-muted)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-[var(--piu-text-muted)] block mb-1">
                  Títol
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ex. Resoldre exercicis 1–6"
                  className="w-full rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-[var(--piu-text-muted)] block mb-1">
                    Assignatura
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
                  <label className="text-xs font-semibold text-[var(--piu-text-muted)] block mb-1">
                    Data límit
                  </label>
                  <input
                    type="date"
                    required
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-[var(--piu-text-muted)] block mb-1">
                    Prioritat
                  </label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as TaskPriority)}
                    className="w-full rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] px-3 py-2 text-sm"
                  >
                    <option value="baixa">Baixa</option>
                    <option value="mitjana">Mitjana</option>
                    <option value="alta">Alta</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-[var(--piu-text-muted)] block mb-1">
                    Estat
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as TaskStatus)}
                    className="w-full rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] px-3 py-2 text-sm"
                  >
                    <option value="pendent">Pendent</option>
                    <option value="en_curs">En curs</option>
                    <option value="completada">Completada</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-[var(--piu-text-muted)] block mb-1">
                  Descripció
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Detalls o pàgines del llibre..."
                  className="w-full rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] px-3 py-2 text-sm resize-none"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-xl border border-[var(--piu-border)] px-4 py-2 text-sm font-semibold cursor-pointer"
              >
                Cancel·la
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#F5C84C] text-[#1E2B3B] font-bold text-sm px-5 py-2 cursor-pointer"
              >
                Desa
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
