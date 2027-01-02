import { useMemo, useState } from 'react';
import {
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flame,
  Loader2,
  Pencil,
  Plus,
  Snowflake,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { CalendarEventItem, CalendarEventKind, StudyTask, SubjectData } from '../../types/piu';

interface CalendarViewProps {
  events: CalendarEventItem[];
  subjects: SubjectData[];
  completedStreakDates?: string[];
  frozenStreakDates?: string[];
  dailyAccumulatedSec?: number;
  dailyGoalMinutes?: number;
  tasks?: StudyTask[];
  languageName?: string;
  onAddEvent: (event: CalendarEventItem) => void;
  onUpdateEvent?: (event: CalendarEventItem) => void;
  onDeleteEvent: (id: string) => void;
}

const WEEKDAYS = ['Dl', 'Dt', 'Dc', 'Dj', 'Dv', 'Ds', 'Dg'];
const MONTHS = [
  'Gener', 'Febrer', 'Març', 'Abril', 'Maig', 'Juny',
  'Juliol', 'Agost', 'Setembre', 'Octubre', 'Novembre', 'Desembre',
];

const KIND_META: Record<CalendarEventKind, { label: string; dot: string; chip: string }> = {
  examen: {
    label: 'Examen',
    dot: '#DC2626',
    chip: 'bg-red-100 text-red-800 dark:bg-red-950/60 dark:text-red-200',
  },
  entrega: {
    label: 'Entrega',
    dot: '#D97706',
    chip: 'bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-200',
  },
  estudi: {
    label: 'Sessió d’estudi',
    dot: '#55B8A7',
    chip: 'bg-teal-100 text-teal-900 dark:bg-teal-950/60 dark:text-teal-200',
  },
  repte: {
    label: 'Repte',
    dot: '#2563EB',
    chip: 'bg-blue-100 text-blue-900 dark:bg-blue-950/60 dark:text-blue-200',
  },
};

function toIso(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatMmSs(totalSec: number): string {
  const safe = Math.max(0, Math.floor(totalSec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function daysUntil(iso: string, todayIso: string): number {
  const a = new Date(`${todayIso}T00:00:00`).getTime();
  const b = new Date(`${iso}T00:00:00`).getTime();
  return Math.round((b - a) / (1000 * 60 * 60 * 24));
}

export function CalendarView({
  events,
  subjects,
  completedStreakDates = [],
  frozenStreakDates = [],
  dailyAccumulatedSec = 0,
  dailyGoalMinutes = 25,
  tasks = [],
  languageName = 'Català',
  onAddEvent,
  onUpdateEvent,
  onDeleteEvent,
}: CalendarViewProps) {
  const todayIso = toIso(new Date());
  const [viewMode, setViewMode] = useState<'mes' | 'setmana' | 'dia'>('mes');
  const [cursor, setCursor] = useState(() => new Date());
  const [selectedIso, setSelectedIso] = useState(todayIso);
  const [kindFilter, setKindFilter] = useState<'tots' | CalendarEventKind>('tots');
  const [subjectFilter, setSubjectFilter] = useState<string>('totes');
  const [showTasksOverlay, setShowTasksOverlay] = useState(true);

  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [subjectId, setSubjectId] = useState(subjects[0]?.id || 'matematiques');
  const [date, setDate] = useState(selectedIso);
  const [time, setTime] = useState('17:00');
  const [kind, setKind] = useState<CalendarEventKind>('estudi');
  const [notes, setNotes] = useState('');

  // Calendar AI Assistant state
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const [aiFeedback, setAiFeedback] = useState('');
  const [aiError, setAiError] = useState('');

  const streakSet = useMemo(() => new Set(completedStreakDates), [completedStreakDates]);
  const frozenSet = useMemo(() => new Set(frozenStreakDates), [frozenStreakDates]);

  const filteredEvents = useMemo(
    () =>
      events.filter((ev) => {
        if (kindFilter !== 'tots' && ev.kind !== kindFilter) return false;
        if (subjectFilter !== 'totes' && ev.subjectId !== subjectFilter) return false;
        return true;
      }),
    [events, kindFilter, subjectFilter],
  );

  const pendingTasks = useMemo(
    () =>
      tasks.filter((tk) => {
        if (tk.status === 'completada') return false;
        if (subjectFilter !== 'totes' && tk.subjectId !== subjectFilter) return false;
        return true;
      }),
    [tasks, subjectFilter],
  );

  const handleOpenAdd = (prefillDate?: string) => {
    setEditingId(null);
    setDate(prefillDate || selectedIso);
    setTitle('');
    setSubjectId(subjects[0]?.id || 'matematiques');
    setTime('17:00');
    setKind('estudi');
    setNotes('');
    setShowModal(true);
  };

  const handleOpenEdit = (ev: CalendarEventItem) => {
    setEditingId(ev.id);
    setTitle(ev.title);
    setSubjectId(ev.subjectId);
    setDate(ev.date);
    setTime(ev.time);
    setKind(ev.kind);
    setNotes(ev.notes || '');
    setShowModal(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const payload: CalendarEventItem = {
      id: editingId || `ev-${Date.now()}`,
      title: title.trim(),
      subjectId,
      date,
      time,
      kind,
      notes: notes.trim(),
    };
    if (editingId && onUpdateEvent) {
      onUpdateEvent(payload);
    } else if (editingId) {
      onDeleteEvent(editingId);
      onAddEvent(payload);
    } else {
      onAddEvent(payload);
    }
    setSelectedIso(date);
    const [y, m, d] = date.split('-').map(Number);
    if (y && m && d) setCursor(new Date(y, m - 1, d));
    setShowModal(false);
    setEditingId(null);
  };

  const handleAiCalendarSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = aiPrompt.trim();
    if (clean.length < 3 || aiBusy) return;
    setAiBusy(true);
    setAiError('');
    setAiFeedback('');
    try {
      const resp = await fetch('/api/ai/calendar-events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: clean,
          todayDate: todayIso,
          subjects: subjects.map((s) => ({ id: s.id, name: s.name })),
          language: languageName,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setAiError(data.error || "No s'han pogut afegir els esdeveniments al calendari.");
        return;
      }
      const parsedEvents = Array.isArray(data.events) ? (data.events as CalendarEventItem[]) : [];
      if (parsedEvents.length === 0) {
        setAiFeedback(data.reply || 'No he detectat cap data o esdeveniment concret.');
        return;
      }
      parsedEvents.forEach((ev) => onAddEvent(ev));
      const firstDate = parsedEvents[0].date;
      if (firstDate) {
        setSelectedIso(firstDate);
        const [y, m, d] = firstDate.split('-').map(Number);
        if (y && m && d) setCursor(new Date(y, m - 1, d));
      }
      setAiPrompt('');
      setAiFeedback(`${data.reply || 'Afegit al calendari!'} (${parsedEvents.length} esdeveniment/s)`);
    } catch {
      setAiError('Error de connexió amb l’assistent IA del calendari.');
    } finally {
      setAiBusy(false);
    }
  };

  const navigate = (delta: number) => {
    const next = new Date(cursor);
    if (viewMode === 'mes') next.setMonth(next.getMonth() + delta);
    else if (viewMode === 'setmana') next.setDate(next.getDate() + delta * 7);
    else {
      next.setDate(next.getDate() + delta);
      setSelectedIso(toIso(next));
    }
    setCursor(next);
  };

  const jumpToToday = () => {
    const now = new Date();
    setCursor(now);
    setSelectedIso(toIso(now));
  };

  // Month grid cells
  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const monthPrefix = `${year}-${String(month + 1).padStart(2, '0')}`;
  const firstDay = new Date(year, month, 1);
  const startOffset = (firstDay.getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const monthCells: Array<{ iso: string; day: number; inMonth: boolean }> = [];
  for (let i = 0; i < startOffset; i++) {
    const d = new Date(year, month, 1 - (startOffset - i));
    monthCells.push({ iso: toIso(d), day: d.getDate(), inMonth: false });
  }
  for (let d = 1; d <= daysInMonth; d++) {
    monthCells.push({ iso: toIso(new Date(year, month, d)), day: d, inMonth: true });
  }
  while (monthCells.length % 7 !== 0) {
    const d = new Date(year, month + 1, monthCells.length - (startOffset + daysInMonth) + 1);
    monthCells.push({ iso: toIso(d), day: d.getDate(), inMonth: false });
  }

  // Monthly streak & freeze stats
  const monthStreakDays = completedStreakDates.filter((d) => d.startsWith(monthPrefix)).length;
  const monthFrozenDays = frozenStreakDates.filter((d) => d.startsWith(monthPrefix)).length;
  const monthExamsCount = events.filter((e) => e.date.startsWith(monthPrefix) && e.kind === 'examen').length;

  // Week days around cursor
  const weekOffset = (cursor.getDay() + 6) % 7;
  const weekStart = new Date(cursor);
  weekStart.setDate(cursor.getDate() - weekOffset);
  const weekDays = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(weekStart);
    d.setDate(weekStart.getDate() + i);
    return d;
  });

  const selectedDayEvents = filteredEvents
    .filter((ev) => ev.date === selectedIso)
    .sort((a, b) => a.time.localeCompare(b.time));
  const selectedDayTasks = showTasksOverlay
    ? pendingTasks.filter((tk) => tk.dueDate === selectedIso)
    : [];

  const upcomingCountdowns = useMemo(
    () =>
      filteredEvents
        .filter((ev) => ev.date >= todayIso)
        .sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time))
        .slice(0, 6),
    [filteredEvents, todayIso],
  );

  const goalSec = Math.max(60, dailyGoalMinutes * 60);
  const studiedToday = streakSet.has(todayIso);
  const frozenToday = frozenSet.has(todayIso);
  const todayProgressPct = studiedToday
    ? 100
    : Math.min(100, Math.round((dailyAccumulatedSec / goalSec) * 100));

  return (
    <div className="space-y-5 piu-enter">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[var(--piu-navy)]">Calendari d&apos;estudi</h1>
          <p className="text-sm text-[var(--piu-text-muted)] mt-0.5">
            Planifica exàmens, entregues, tasques, ratxes i dies congelats en un sol lloc.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={jumpToToday}
            className="rounded-xl border border-[var(--piu-border)] bg-[var(--piu-surface)] text-xs font-bold text-[var(--piu-navy)] px-3.5 py-2.5 hover:bg-[var(--piu-surface-muted)] cursor-pointer whitespace-nowrap"
          >
            Avui
          </button>
          <button
            type="button"
            onClick={() => handleOpenAdd()}
            className="inline-flex items-center gap-2 rounded-xl bg-[#F5C84C] text-[#1E2B3B] font-bold text-sm px-4 py-2.5 hover:brightness-95 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4 shrink-0" />
            Nou esdeveniment
          </button>
        </div>
      </div>

      {/* Today's Accumulated Study Progress + Monthly Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-3">
        <div className="lg:col-span-2 rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-surface)] p-4 flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-extrabold text-[var(--piu-navy)] flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-[#55B8A7]" />
              Progrés d&apos;estudi acumulat avui
            </p>
            <span className="text-xs font-mono font-bold text-[var(--piu-navy)] tabular-nums">
              {studiedToday
                ? 'Objectiu completat!'
                : `${formatMmSs(dailyAccumulatedSec)} / ${dailyGoalMinutes}:00`}
            </span>
          </div>
          <div className="h-2.5 rounded-full bg-[var(--piu-surface-muted)] overflow-hidden">
            <div
              className={`h-full transition-all duration-300 ${
                studiedToday ? 'bg-[#F59E0B]' : frozenToday ? 'bg-[#38BDF8]' : 'bg-[#55B8A7]'
              }`}
              style={{ width: `${todayProgressPct}%` }}
            />
          </div>
          <p className="text-[11px] text-[var(--piu-text-muted)]">
            {studiedToday
              ? 'Ratxa activada avui amb foc al calendari.'
              : frozenToday
                ? 'Avui tens la ratxa congelada i protegida.'
                : 'Els minuts s’acumulen encara que aturis o pausis la sessió.'}
          </p>
        </div>

        <div className="rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-surface)] p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-950/60 flex items-center justify-center shrink-0">
            <Flame className="w-5 h-5 text-[#EA580C] fill-[#F59E0B]" />
          </div>
          <div>
            <p className="text-[11px] text-[var(--piu-text-muted)]">Ratxes aquest mes</p>
            <p className="text-xl font-extrabold text-[var(--piu-navy)] tabular-nums">
              {monthStreakDays} dies
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-surface)] p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-sky-100 dark:bg-sky-950/60 flex items-center justify-center shrink-0">
            <Snowflake className="w-5 h-5 text-[#0284C7] dark:text-[#38BDF8]" />
          </div>
          <div>
            <p className="text-[11px] text-[var(--piu-text-muted)]">Congelats / Exàmens</p>
            <p className="text-xl font-extrabold text-[var(--piu-navy)] tabular-nums">
              {monthFrozenDays} · {monthExamsCount}
            </p>
          </div>
        </div>
      </div>

      {/* Natural-language Calendar AI Assistant */}
      <section className="rounded-2xl border border-[#55B8A7]/40 bg-[var(--piu-teal-soft)]/55 p-4 sm:p-5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#55B8A7] shrink-0" />
            <h2 className="text-sm font-extrabold text-[var(--piu-navy)]">
              Assistent IA de Calendari
            </h2>
          </div>
          <span className="text-[11px] text-[var(--piu-text-muted)]">
            Escriu els teus exàmens o entregues i els apunto automàticament al dia correcte.
          </span>
        </div>

        <form onSubmit={handleAiCalendarSubmit} className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={aiPrompt}
            onChange={(e) => setAiPrompt(e.target.value)}
            placeholder="Ex. Examen de mates divendres a les 9 i entrega de català dilluns a la tarda"
            className="flex-1 rounded-xl border border-[var(--piu-border)] bg-[var(--piu-surface)] px-3.5 py-2 text-sm text-[var(--piu-text)]"
          />
          <button
            type="submit"
            disabled={aiBusy || aiPrompt.trim().length < 3}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#26364A] dark:bg-[#F5C84C] text-white dark:text-[#1E2B3B] font-bold text-xs sm:text-sm px-4 py-2 disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            {aiBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            Apunta-ho amb IA
          </button>
        </form>

        <div className="flex flex-wrap gap-1.5">
          {[
            'Examen de mates divendres a les 09:00',
            'Entrega redacció de català dilluns a les 20:00',
            'Sessió de repàs de biologia demà a les 17:30',
          ].map((ex) => (
            <button
              key={ex}
              type="button"
              onClick={() => setAiPrompt(ex)}
              className="text-[11px] rounded-lg border border-[var(--piu-border)] bg-[var(--piu-surface)] px-2.5 py-1 text-[var(--piu-text-muted)] hover:text-[var(--piu-navy)] cursor-pointer"
            >
              {ex}
            </button>
          ))}
        </div>

        {aiFeedback && (
          <p className="text-xs font-semibold text-[#0F766E] dark:text-[#6EE7B7]">{aiFeedback}</p>
        )}
        {aiError && (
          <p className="text-xs font-semibold text-red-600 dark:text-red-400">{aiError}</p>
        )}
      </section>

      {/* Controls + Filters */}
      <div className="rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-surface)] p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => navigate(-1)}
            aria-label="Anterior"
            className="p-2 rounded-lg border border-[var(--piu-border)] hover:bg-[var(--piu-surface-muted)] cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <h2 className="text-base font-bold text-[var(--piu-navy)] min-w-[140px] text-center">
            {MONTHS[month]} {year}
          </h2>
          <button
            type="button"
            onClick={() => navigate(1)}
            aria-label="Següent"
            className="p-2 rounded-lg border border-[var(--piu-border)] hover:bg-[var(--piu-surface-muted)] cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={kindFilter}
            onChange={(e) => setKindFilter(e.target.value as 'tots' | CalendarEventKind)}
            aria-label="Filtra per tipus"
            className="rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] px-2.5 py-1.5 text-xs font-semibold"
          >
            <option value="tots">Tots els tipus</option>
            <option value="examen">Exàmens</option>
            <option value="entrega">Entregues</option>
            <option value="estudi">Estudi</option>
            <option value="repte">Reptes</option>
          </select>

          <select
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value)}
            aria-label="Filtra per assignatura"
            className="rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] px-2.5 py-1.5 text-xs font-semibold"
          >
            <option value="totes">Totes les assignatures</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.shortName}
              </option>
            ))}
          </select>

          <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--piu-text-muted)] cursor-pointer px-1.5">
            <input
              type="checkbox"
              checked={showTasksOverlay}
              onChange={(e) => setShowTasksOverlay(e.target.checked)}
              className="accent-[#55B8A7]"
            />
            Tasques
          </label>

          <div className="flex items-center gap-1 rounded-xl bg-[var(--piu-surface-muted)] p-1">
            {(['dia', 'setmana', 'mes'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setViewMode(m)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap ${
                  viewMode === m
                    ? 'bg-[var(--piu-surface)] text-[var(--piu-navy)] shadow-xs'
                    : 'text-[var(--piu-text-muted)]'
                }`}
              >
                {m === 'dia' ? 'Dia' : m === 'setmana' ? 'Setmana' : 'Mes'}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <div className="xl:col-span-2 rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-surface)] p-4 sm:p-5">
          {viewMode === 'mes' && (
            <>
              <div className="grid grid-cols-7 gap-1 mb-2 text-center text-xs font-semibold text-[var(--piu-text-muted)]">
                {WEEKDAYS.map((wd) => (
                  <div key={wd} className="py-1">
                    {wd}
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-1">
                {monthCells.map((cell) => {
                  const dayEvents = filteredEvents.filter((ev) => ev.date === cell.iso);
                  const dayTasks = showTasksOverlay
                    ? pendingTasks.filter((tk) => tk.dueDate === cell.iso)
                    : [];
                  const active = selectedIso === cell.iso;
                  const isToday = cell.iso === todayIso;
                  const hasFlame = streakSet.has(cell.iso);
                  const hasFreeze = frozenSet.has(cell.iso) && !hasFlame;
                  return (
                    <button
                      key={cell.iso}
                      type="button"
                      onClick={() => setSelectedIso(cell.iso)}
                      className={`min-h-[72px] sm:min-h-[90px] rounded-xl border p-1.5 text-left flex flex-col justify-between transition-colors cursor-pointer overflow-hidden ${
                        active
                          ? 'border-[#F5C84C] bg-[var(--piu-yellow-soft)]'
                          : isToday
                            ? 'border-[#55B8A7] bg-[var(--piu-teal-soft)]/35'
                            : cell.inMonth
                              ? 'border-[var(--piu-border)] hover:bg-[var(--piu-surface-muted)]'
                              : 'border-transparent opacity-40'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1 w-full">
                        <span
                          className={`text-xs font-bold tabular-nums ${
                            isToday
                              ? 'text-[#0F766E] dark:text-[#6EE7B7]'
                              : 'text-[var(--piu-navy)]'
                          }`}
                        >
                          {cell.day}
                        </span>
                        <span className="inline-flex items-center gap-0.5">
                          {hasFlame && (
                            <Flame
                              className="w-3.5 h-3.5 text-[#EA580C] fill-[#F59E0B]"
                              aria-label="Ratxa completada"
                            />
                          )}
                          {hasFreeze && (
                            <Snowflake
                              className="w-3.5 h-3.5 text-[#0284C7] dark:text-[#38BDF8]"
                              aria-label="Ratxa congelada"
                            />
                          )}
                        </span>
                      </div>

                      <div className="space-y-0.5 w-full mt-1">
                        {dayEvents.slice(0, 2).map((ev) => (
                          <div
                            key={ev.id}
                            title={`${ev.time} · ${ev.title}`}
                            className={`hidden sm:block text-[10px] font-semibold truncate rounded px-1 py-0.5 leading-tight ${KIND_META[ev.kind].chip}`}
                          >
                            {ev.title}
                          </div>
                        ))}
                        <div className="flex sm:hidden flex-wrap gap-1">
                          {dayEvents.slice(0, 3).map((ev) => (
                            <span
                              key={ev.id}
                              className="w-2 h-2 rounded-full"
                              style={{ backgroundColor: KIND_META[ev.kind].dot }}
                            />
                          ))}
                        </div>
                        {dayEvents.length > 2 && (
                          <span className="hidden sm:block text-[9px] font-bold text-[var(--piu-text-muted)] px-0.5">
                            +{dayEvents.length - 2} més
                          </span>
                        )}
                        {dayTasks.length > 0 && (
                          <div className="text-[9px] font-bold text-[#0F766E] dark:text-[#6EE7B7] truncate flex items-center gap-0.5">
                            <CheckSquare className="w-2.5 h-2.5 shrink-0" />
                            <span className="hidden sm:inline truncate">{dayTasks.length} tasca</span>
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {viewMode === 'setmana' && (
            <div className="grid grid-cols-1 sm:grid-cols-7 gap-2">
              {weekDays.map((d, idx) => {
                const iso = toIso(d);
                const dayEvents = filteredEvents
                  .filter((ev) => ev.date === iso)
                  .sort((a, b) => a.time.localeCompare(b.time));
                const dayTasks = showTasksOverlay
                  ? pendingTasks.filter((tk) => tk.dueDate === iso)
                  : [];
                const hasFlame = streakSet.has(iso);
                const hasFreeze = frozenSet.has(iso) && !hasFlame;
                const isToday = iso === todayIso;
                return (
                  <button
                    key={iso}
                    type="button"
                    onClick={() => setSelectedIso(iso)}
                    className={`rounded-xl border p-3 text-left min-h-[140px] cursor-pointer transition-colors ${
                      selectedIso === iso
                        ? 'border-[#F5C84C] bg-[var(--piu-yellow-soft)]'
                        : isToday
                          ? 'border-[#55B8A7] bg-[var(--piu-teal-soft)]/30'
                          : 'border-[var(--piu-border)] hover:bg-[var(--piu-surface-muted)]'
                    }`}
                  >
                    <p className="text-xs font-semibold text-[var(--piu-text-muted)]">
                      {WEEKDAYS[idx]}
                    </p>
                    <div className="flex items-center justify-between gap-1">
                      <p className="text-lg font-extrabold text-[var(--piu-navy)] tabular-nums">
                        {d.getDate()}
                      </p>
                      {hasFlame && (
                        <Flame className="w-4 h-4 text-[#EA580C] fill-[#F59E0B]" />
                      )}
                      {hasFreeze && (
                        <Snowflake className="w-4 h-4 text-[#0284C7] dark:text-[#38BDF8]" />
                      )}
                    </div>
                    <div className="mt-2 space-y-1">
                      {dayEvents.map((ev) => (
                        <div
                          key={ev.id}
                          className={`text-[10px] font-semibold truncate rounded px-1.5 py-0.5 ${KIND_META[ev.kind].chip}`}
                        >
                          {ev.time} {ev.title}
                        </div>
                      ))}
                      {dayTasks.map((tk) => (
                        <div
                          key={tk.id}
                          className="text-[10px] font-semibold text-[#0F766E] dark:text-[#6EE7B7] truncate flex items-center gap-1"
                        >
                          <CheckSquare className="w-2.5 h-2.5 shrink-0" />
                          <span className="truncate">{tk.title}</span>
                        </div>
                      ))}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {viewMode === 'dia' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-base font-bold text-[var(--piu-navy)] tabular-nums flex flex-wrap items-center gap-2">
                  Agenda del {selectedIso}
                  {streakSet.has(selectedIso) && (
                    <span className="inline-flex items-center gap-1 rounded-lg bg-[#FFF7ED] dark:bg-[#431407] px-2 py-0.5 text-[11px] font-bold text-[#EA580C]">
                      <Flame className="w-3.5 h-3.5 fill-[#F59E0B]" />
                      Ratxa completada
                    </span>
                  )}
                  {frozenSet.has(selectedIso) && !streakSet.has(selectedIso) && (
                    <span className="inline-flex items-center gap-1 rounded-lg bg-sky-100 dark:bg-sky-950/60 px-2 py-0.5 text-[11px] font-bold text-[#0284C7] dark:text-[#38BDF8]">
                      <Snowflake className="w-3.5 h-3.5" />
                      Ratxa congelada
                    </span>
                  )}
                </h3>
                <button
                  type="button"
                  onClick={() => handleOpenAdd(selectedIso)}
                  className="text-xs font-semibold text-[#55B8A7] hover:underline cursor-pointer"
                >
                  + Afegir aquest dia
                </button>
              </div>
              {selectedDayEvents.length === 0 && selectedDayTasks.length === 0 ? (
                <p className="text-sm text-[var(--piu-text-muted)] py-8 text-center">
                  Cap esdeveniment ni tasca programada per aquest dia.
                </p>
              ) : (
                <>
                  {selectedDayEvents.map((ev) => (
                    <div
                      key={ev.id}
                      className="rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] p-4 flex items-start justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-mono text-[var(--piu-text-muted)] tabular-nums">
                          {ev.time} · {KIND_META[ev.kind].label}
                        </p>
                        <p className="text-sm font-bold text-[var(--piu-navy)] mt-0.5">{ev.title}</p>
                        {ev.notes && (
                          <p className="text-xs text-[var(--piu-text-muted)] mt-1">{ev.notes}</p>
                        )}
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(ev)}
                          aria-label={`Edita ${ev.title}`}
                          className="p-2 text-[var(--piu-navy)] hover:bg-[var(--piu-surface-muted)] rounded-lg cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteEvent(ev.id)}
                          aria-label={`Elimina ${ev.title}`}
                          className="p-2 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/35 rounded-lg cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                  {selectedDayTasks.map((tk) => (
                    <div
                      key={tk.id}
                      className="rounded-xl border border-[#55B8A7]/40 bg-[var(--piu-teal-soft)]/35 p-3.5 flex items-center gap-2.5 text-xs"
                    >
                      <CheckSquare className="w-4 h-4 text-[#55B8A7] shrink-0" />
                      <div className="min-w-0">
                        <p className="font-bold text-[var(--piu-navy)] truncate">{tk.title}</p>
                        <p className="text-[11px] text-[var(--piu-text-muted)]">
                          Venciment de tasca · Prioritat {tk.priority}
                        </p>
                      </div>
                    </div>
                  ))}
                </>
              )}
            </div>
          )}

          {/* Legend */}
          <div className="flex flex-wrap items-center gap-4 mt-4 pt-4 border-t border-[var(--piu-border)] text-xs text-[var(--piu-text-muted)]">
            {Object.entries(KIND_META).map(([k, meta]) => (
              <span key={k} className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: meta.dot }} />
                {meta.label}
              </span>
            ))}
            <span className="inline-flex items-center gap-1">
              <Flame className="w-3.5 h-3.5 text-[#EA580C] fill-[#F59E0B]" />
              Ratxa completada
            </span>
            <span className="inline-flex items-center gap-1">
              <Snowflake className="w-3.5 h-3.5 text-[#0284C7] dark:text-[#38BDF8]" />
              Ratxa congelada
            </span>
          </div>
        </div>

        {/* Selected day sidebar */}
        <section className="rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-surface)] p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-xs text-[var(--piu-text-muted)]">Dia seleccionat</p>
              <h3 className="text-lg font-bold text-[var(--piu-navy)] tabular-nums flex items-center gap-2">
                {selectedIso}
                {streakSet.has(selectedIso) && (
                  <Flame className="w-4 h-4 text-[#EA580C] fill-[#F59E0B]" />
                )}
                {frozenSet.has(selectedIso) && !streakSet.has(selectedIso) && (
                  <Snowflake className="w-4 h-4 text-[#0284C7] dark:text-[#38BDF8]" />
                )}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => handleOpenAdd(selectedIso)}
              className="p-2 rounded-lg bg-[var(--piu-surface-muted)] hover:bg-[#F5C84C]/30 cursor-pointer"
              aria-label="Afegir esdeveniment en aquest dia"
            >
              <Plus className="w-4 h-4 text-[var(--piu-navy)]" />
            </button>
          </div>

          {selectedDayEvents.length === 0 && selectedDayTasks.length === 0 ? (
            <p className="text-xs text-[var(--piu-text-muted)] leading-relaxed">
              No tens cap activitat aquest dia. Aprofita per descansar o fer una sessió curta per mantenir la ratxa.
            </p>
          ) : (
            <div className="space-y-2.5">
              {selectedDayEvents.map((ev) => {
                const subj = subjects.find((s) => s.id === ev.subjectId);
                return (
                  <div
                    key={ev.id}
                    className="rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] p-3.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold flex items-center gap-1.5">
                          <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{ backgroundColor: KIND_META[ev.kind].dot }}
                          />
                          <span className="tabular-nums">{ev.time}</span>
                          <span className="text-[var(--piu-text-muted)]">
                            · {subj?.shortName || 'General'}
                          </span>
                        </p>
                        <p className="text-sm font-bold text-[var(--piu-navy)] mt-1">{ev.title}</p>
                        {ev.notes && (
                          <p className="text-xs text-[var(--piu-text-muted)] mt-1">{ev.notes}</p>
                        )}
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(ev)}
                          aria-label={`Edita ${ev.title}`}
                          className="p-1.5 rounded-lg text-[var(--piu-navy)] hover:bg-[var(--piu-surface-muted)] cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteEvent(ev.id)}
                          aria-label={`Elimina ${ev.title}`}
                          className="p-1.5 rounded-lg text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/35 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}

              {selectedDayTasks.map((tk) => (
                <div
                  key={tk.id}
                  className="rounded-xl border border-[#55B8A7]/40 bg-[var(--piu-teal-soft)]/35 p-3 flex items-center gap-2 text-xs"
                >
                  <CheckSquare className="w-3.5 h-3.5 text-[#55B8A7] shrink-0" />
                  <span className="font-bold text-[var(--piu-navy)] truncate">{tk.title}</span>
                </div>
              ))}
            </div>
          )}

          <div className="pt-3 border-t border-[var(--piu-border)]">
            <h4 className="text-xs font-bold text-[var(--piu-navy)] mb-2">
              Propers esdeveniments i compte enrere
            </h4>
            {upcomingCountdowns.length === 0 ? (
              <p className="text-[11px] text-[var(--piu-text-muted)]">Cap esdeveniment proper.</p>
            ) : (
              <div className="space-y-2 text-xs">
                {upcomingCountdowns.map((ev) => {
                  const diff = daysUntil(ev.date, todayIso);
                  const badge =
                    diff === 0
                      ? 'Avui'
                      : diff === 1
                        ? 'Demà'
                        : `En ${diff}d`;
                  return (
                    <button
                      key={ev.id}
                      type="button"
                      onClick={() => {
                        setSelectedIso(ev.date);
                        const [y, m, d] = ev.date.split('-').map(Number);
                        if (y && m && d) setCursor(new Date(y, m - 1, d));
                      }}
                      className="w-full flex items-center justify-between gap-2 text-left rounded-lg hover:bg-[var(--piu-surface-muted)] px-2 py-1.5 cursor-pointer"
                    >
                      <span className="flex items-center gap-1.5 min-w-0">
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: KIND_META[ev.kind].dot }}
                        />
                        <span className="truncate text-[var(--piu-text)] font-medium">
                          {ev.title}
                        </span>
                      </span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-md tabular-nums shrink-0 ${
                          ev.kind === 'examen' && diff <= 3
                            ? 'bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300'
                            : 'bg-[var(--piu-surface-muted)] text-[var(--piu-text-muted)]'
                        }`}
                      >
                        {badge}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </div>

      {showModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label={editingId ? 'Edita esdeveniment' : 'Nou esdeveniment'}
        >
          <form
            onSubmit={handleSubmit}
            className="w-full max-w-md rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-surface)] p-6 space-y-4 shadow-xl piu-enter"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-[var(--piu-navy)]">
                {editingId ? 'Edita esdeveniment' : 'Afegir esdeveniment'}
              </h2>
              <button
                type="button"
                onClick={() => setShowModal(false)}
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
                  placeholder="Ex. Examen d'Anglès"
                  className="w-full rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-[var(--piu-text-muted)] block mb-1">
                    Data
                  </label>
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[var(--piu-text-muted)] block mb-1">
                    Hora
                  </label>
                  <input
                    type="time"
                    value={time}
                    onChange={(e) => setTime(e.target.value)}
                    className="w-full rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-[var(--piu-text-muted)] block mb-1">
                    Tipus
                  </label>
                  <select
                    value={kind}
                    onChange={(e) => setKind(e.target.value as CalendarEventKind)}
                    className="w-full rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] px-3 py-2 text-sm"
                  >
                    <option value="examen">Examen</option>
                    <option value="entrega">Entrega</option>
                    <option value="estudi">Sessió d&apos;estudi</option>
                    <option value="repte">Repte</option>
                  </select>
                </div>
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
              </div>
              <div>
                <label className="text-xs font-semibold text-[var(--piu-text-muted)] block mb-1">
                  Notes
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Material necessari o temari..."
                  className="w-full rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] px-3 py-2 text-sm resize-none"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="rounded-xl border border-[var(--piu-border)] px-4 py-2 text-sm font-semibold cursor-pointer"
              >
                Cancel·la
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#F5C84C] text-[#1E2B3B] font-bold text-sm px-5 py-2 cursor-pointer"
              >
                {editingId ? 'Desa canvis' : 'Desa'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
