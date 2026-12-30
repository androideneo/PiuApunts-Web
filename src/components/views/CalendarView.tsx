import { useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, Trash2, X } from 'lucide-react';
import type { CalendarEventItem, CalendarEventKind, SubjectData } from '../../types/piu';

interface CalendarViewProps {
  events: CalendarEventItem[];
  subjects: SubjectData[];
  onAddEvent: (event: CalendarEventItem) => void;
  onDeleteEvent: (id: string) => void;
}

const WEEKDAYS = ['Dl', 'Dt', 'Dc', 'Dj', 'Dv', 'Ds', 'Dg'];
const MONTHS = [
  'Gener', 'Febrer', 'Març', 'Abril', 'Maig', 'Juny',
  'Juliol', 'Agost', 'Setembre', 'Octubre', 'Novembre', 'Desembre',
];

const KIND_META: Record<CalendarEventKind, { label: string; dot: string }> = {
  examen: { label: 'Examen', dot: '#DC2626' },
  entrega: { label: 'Entrega', dot: '#D97706' },
  estudi: { label: 'Sessió d’estudi', dot: '#55B8A7' },
  repte: { label: 'Repte', dot: '#2563EB' },
};

function toIso(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function CalendarView({
  events,
  subjects,
  onAddEvent,
  onDeleteEvent,
}: CalendarViewProps) {
  const [viewMode, setViewMode] = useState<'mes' | 'setmana' | 'dia'>('mes');
  const [cursor, setCursor] = useState(() => new Date(2026, 11, 29)); // Aligns with sample events
  const [selectedIso, setSelectedIso] = useState(() => toIso(new Date(2026, 11, 30)));
  const [showAdd, setShowAdd] = useState(false);

  const [title, setTitle] = useState('');
  const [subjectId, setSubjectId] = useState(subjects[0]?.id || 'matematiques');
  const [date, setDate] = useState(selectedIso);
  const [time, setTime] = useState('17:00');
  const [kind, setKind] = useState<CalendarEventKind>('estudi');
  const [notes, setNotes] = useState('');

  const handleOpenAdd = (prefillDate?: string) => {
    setDate(prefillDate || selectedIso);
    setTitle('');
    setNotes('');
    setShowAdd(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onAddEvent({
      id: `ev-${Date.now()}`,
      title: title.trim(),
      subjectId,
      date,
      time,
      kind,
      notes: notes.trim(),
    });
    setSelectedIso(date);
    setShowAdd(false);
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

  // Month grid cells
  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const firstDay = new Date(year, month, 1);
  const startOffset = (firstDay.getDay() + 6) % 7; // Monday = 0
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

  // Week days around cursor
  const weekOffset = (cursor.getDay() + 6) % 7;
  const weekStart = new Date(cursor);
  weekStart.setDate(cursor.getDate() - weekOffset);
  const weekDays = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(weekStart);
    d.setDate(weekStart.getDate() + i);
    return d;
  });

  const selectedDayEvents = events
    .filter((ev) => ev.date === selectedIso)
    .sort((a, b) => a.time.localeCompare(b.time));

  return (
    <div className="space-y-5 piu-enter">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[var(--piu-navy)]">Calendari d&apos;estudi</h1>
          <p className="text-sm text-[var(--piu-text-muted)] mt-0.5">
            Planifica exàmens, entregues i sessions curtes de repàs.
          </p>
        </div>
        <button
          type="button"
          onClick={() => handleOpenAdd()}
          className="inline-flex items-center gap-2 rounded-xl bg-[#F5C84C] text-[#1E2B3B] font-bold text-sm px-4 py-2.5 hover:brightness-95 cursor-pointer whitespace-nowrap"
        >
          <Plus className="w-4 h-4 shrink-0" />
          Nou esdeveniment
        </button>
      </div>

      {/* Controls */}
      <div className="rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-surface)] p-4 flex flex-wrap items-center justify-between gap-3">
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

        <div className="flex items-center gap-1 rounded-xl bg-[var(--piu-surface-muted)] p-1">
          {(['dia', 'setmana', 'mes'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setViewMode(m)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize cursor-pointer whitespace-nowrap ${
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
                  const dayEvents = events.filter((ev) => ev.date === cell.iso);
                  const active = selectedIso === cell.iso;
                  return (
                    <button
                      key={cell.iso}
                      type="button"
                      onClick={() => setSelectedIso(cell.iso)}
                      className={`min-h-[64px] sm:min-h-[78px] rounded-xl border p-1.5 sm:p-2 text-left flex flex-col justify-between transition-colors cursor-pointer ${
                        active
                          ? 'border-[#F5C84C] bg-[var(--piu-yellow-soft)]'
                          : cell.inMonth
                            ? 'border-[var(--piu-border)] hover:bg-[var(--piu-surface-muted)]'
                            : 'border-transparent opacity-40'
                      }`}
                    >
                      <span className="text-xs font-bold text-[var(--piu-navy)] tabular-nums">
                        {cell.day}
                      </span>
                      <div className="flex flex-wrap gap-1 mt-1">
                        {dayEvents.slice(0, 3).map((ev) => (
                          <span
                            key={ev.id}
                            className="w-2 h-2 rounded-full"
                            style={{ backgroundColor: KIND_META[ev.kind].dot }}
                            title={ev.title}
                          />
                        ))}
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
                const dayEvents = events.filter((ev) => ev.date === iso);
                return (
                  <button
                    key={iso}
                    type="button"
                    onClick={() => setSelectedIso(iso)}
                    className={`rounded-xl border p-3 text-left min-h-[120px] cursor-pointer transition-colors ${
                      selectedIso === iso
                        ? 'border-[#F5C84C] bg-[var(--piu-yellow-soft)]'
                        : 'border-[var(--piu-border)] hover:bg-[var(--piu-surface-muted)]'
                    }`}
                  >
                    <p className="text-xs font-semibold text-[var(--piu-text-muted)]">
                      {WEEKDAYS[idx]}
                    </p>
                    <p className="text-lg font-extrabold text-[var(--piu-navy)] tabular-nums">
                      {d.getDate()}
                    </p>
                    <div className="mt-2 space-y-1">
                      {dayEvents.map((ev) => (
                        <div key={ev.id} className="text-[11px] font-medium truncate flex items-center gap-1">
                          <span
                            className="w-1.5 h-1.5 rounded-full shrink-0"
                            style={{ backgroundColor: KIND_META[ev.kind].dot }}
                          />
                          <span className="truncate">{ev.title}</span>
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
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-[var(--piu-navy)] tabular-nums">
                  Agenda del {selectedIso}
                </h3>
                <button
                  type="button"
                  onClick={() => handleOpenAdd(selectedIso)}
                  className="text-xs font-semibold text-[#55B8A7] hover:underline cursor-pointer"
                >
                  + Afegir aquest dia
                </button>
              </div>
              {selectedDayEvents.length === 0 ? (
                <p className="text-sm text-[var(--piu-text-muted)] py-8 text-center">
                  Cap esdeveniment programat per aquest dia.
                </p>
              ) : (
                selectedDayEvents.map((ev) => (
                  <div
                    key={ev.id}
                    className="rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] p-4 flex items-start justify-between gap-3"
                  >
                    <div>
                      <p className="text-xs font-mono text-[var(--piu-text-muted)] tabular-nums">
                        {ev.time} · {KIND_META[ev.kind].label}
                      </p>
                      <p className="text-sm font-bold text-[var(--piu-navy)] mt-0.5">{ev.title}</p>
                      {ev.notes && (
                        <p className="text-xs text-[var(--piu-text-muted)] mt-1">{ev.notes}</p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteEvent(ev.id)}
                      className="p-2 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/35 rounded-lg cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))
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
          </div>
        </div>

        {/* Selected day sidebar */}
        <section className="rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-surface)] p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-xs text-[var(--piu-text-muted)]">Dia seleccionat</p>
              <h3 className="text-lg font-bold text-[var(--piu-navy)] tabular-nums">
                {selectedIso}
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

          {selectedDayEvents.length === 0 ? (
            <p className="text-xs text-[var(--piu-text-muted)] leading-relaxed">
              No tens cap activitat aquest dia. Aprofita per descansar o fer un repàs curt de 15 minuts.
            </p>
          ) : (
            <div className="space-y-3">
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
                          <span className="text-[var(--piu-text-muted)]">· {subj?.shortName || 'General'}</span>
                        </p>
                        <p className="text-sm font-bold text-[var(--piu-navy)] mt-1">{ev.title}</p>
                        {ev.notes && (
                          <p className="text-xs text-[var(--piu-text-muted)] mt-1">{ev.notes}</p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeleteEvent(ev.id)}
                        aria-label={`Elimina ${ev.title}`}
                        className="p-1.5 rounded-lg text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/35 cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="pt-3 border-t border-[var(--piu-border)]">
            <h4 className="text-xs font-bold text-[var(--piu-navy)] mb-2">Propers esdeveniments</h4>
            <div className="space-y-2 text-xs">
              {[...events]
                .sort((a, b) => a.date.localeCompare(b.date))
                .slice(0, 4)
                .map((ev) => (
                  <button
                    key={ev.id}
                    type="button"
                    onClick={() => setSelectedIso(ev.date)}
                    className="w-full flex items-center justify-between gap-2 text-left hover:underline cursor-pointer"
                  >
                    <span className="truncate text-[var(--piu-text)]">{ev.title}</span>
                    <span className="font-mono text-[var(--piu-text-muted)] tabular-nums shrink-0">
                      {ev.date.slice(5)}
                    </span>
                  </button>
                ))}
            </div>
          </div>
        </section>
      </div>

      {showAdd && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Nou esdeveniment"
        >
          <form
            onSubmit={handleSubmit}
            className="w-full max-w-md rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-surface)] p-6 space-y-4 shadow-xl piu-enter"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-[var(--piu-navy)]">Afegir esdeveniment</h2>
              <button
                type="button"
                onClick={() => setShowAdd(false)}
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
                onClick={() => setShowAdd(false)}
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
