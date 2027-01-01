import { useEffect, useState } from 'react';
import { CheckCircle2, X, XCircle, ArrowRight, RotateCcw, BookOpen } from 'lucide-react';
import type { MascotAccessory, MascotId, MascotTint, QuizQuestion } from '../types/piu';
import { gradeQuizAttempt } from '../utils/academicLogic';
import { scoreTestPoints } from '../utils/gamification';
import { MascotAvatar } from './MascotAvatar';
import { RichText } from './RichText';

interface QuizRunnerModalProps {
  open: boolean;
  title: string;
  subjectName: string;
  subjectId: string;
  topic: string;
  questions: QuizQuestion[];
  mascotId?: MascotId;
  mascotTint: MascotTint;
  mascotBlendColor?: string;
  mascotBlendStrength?: number;
  mascotAccessory: MascotAccessory;
  onClose: () => void;
  onComplete: (result: {
    subjectId: string;
    topic: string;
    correct: number;
    total: number;
    durationSec: number;
    mastered: string[];
    toReview: string[];
  }) => void;
  onOpenNotes?: () => void;
}

export function QuizRunnerModal({
  open,
  title,
  subjectName,
  subjectId,
  topic,
  questions,
  mascotId,
  mascotTint,
  mascotBlendColor,
  mascotBlendStrength,
  mascotAccessory,
  onClose,
  onComplete,
  onOpenNotes,
}: QuizRunnerModalProps) {
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [checked, setChecked] = useState(false);
  const [finished, setFinished] = useState(false);
  const [startedAt, setStartedAt] = useState(() => Date.now());
  const [durationSec, setDurationSec] = useState(0);

  useEffect(() => {
    if (open) {
      setIndex(0);
      setAnswers({});
      setChecked(false);
      setFinished(false);
      setStartedAt(Date.now());
      setDurationSec(0);
    }
  }, [open, title]);

  if (!open || questions.length === 0) return null;

  const current = questions[index];
  const picked = answers[index];
  const isCorrect = checked && picked === current.correctIndex;
  const grade = gradeQuizAttempt(questions, answers);

  const handleCheck = () => {
    if (picked === undefined) return;
    setChecked(true);
  };

  const handleNext = () => {
    if (index + 1 < questions.length) {
      setIndex(index + 1);
      setChecked(false);
    } else {
      const elapsed = Math.max(1, Math.round((Date.now() - startedAt) / 1000));
      setDurationSec(elapsed);
      setFinished(true);
      onComplete({
        subjectId,
        topic,
        correct: grade.correct,
        total: grade.total,
        durationSec: elapsed,
        mastered: grade.mastered,
        toReview: grade.toReview,
      });
    }
  };

  const handleRetry = () => {
    setIndex(0);
    setAnswers({});
    setChecked(false);
    setFinished(false);
    setStartedAt(Date.now());
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="w-full max-w-2xl max-h-[92vh] overflow-y-auto piu-scroll rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-surface)] p-6 sm:p-7 text-[var(--piu-text)] shadow-xl piu-enter">
        <div className="flex items-start justify-between gap-4 mb-5">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#55B8A7]">
              {subjectName} · {topic}
            </p>
            <h2 className="text-xl font-bold text-[var(--piu-navy)] mt-0.5">{title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Surt del test"
            className="p-2 rounded-lg text-[var(--piu-text-muted)] hover:bg-[var(--piu-surface-muted)] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {!finished ? (
          <div className="space-y-5">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs text-[var(--piu-text-muted)] tabular-nums">
                <span>
                  Pregunta {index + 1} de {questions.length}
                </span>
                <span>Concepte: {current.concept}</span>
              </div>
              <div className="h-2 rounded-full bg-[var(--piu-surface-muted)] overflow-hidden">
                <div
                  className="h-full bg-[#F5C84C] transition-all duration-300"
                  style={{ width: `${((index + (checked ? 1 : 0)) / questions.length) * 100}%` }}
                />
              </div>
            </div>

            <div className="rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] p-5">
              <RichText content={current.question} className="font-semibold text-[var(--piu-navy)]" />
            </div>

            <div className="grid grid-cols-1 gap-2.5">
              {current.options.map((opt, optIdx) => {
                const selected = picked === optIdx;
                const letter = ['A', 'B', 'C', 'D'][optIdx] || String(optIdx + 1);
                let style =
                  'border-[var(--piu-border)] bg-[var(--piu-surface)] hover:bg-[var(--piu-surface-muted)] text-[var(--piu-text)]';
                if (checked) {
                  if (optIdx === current.correctIndex) {
                    style =
                      'border-[#55B8A7] bg-[var(--piu-teal-soft)] text-[var(--piu-navy)]';
                  } else if (selected) {
                    style =
                      'border-red-400 bg-red-50 dark:bg-red-950/40 text-red-800 dark:text-red-200';
                  }
                } else if (selected) {
                  style =
                    'border-[#F5C84C] bg-[var(--piu-yellow-soft)] text-[var(--piu-navy)]';
                }

                return (
                  <button
                    key={optIdx}
                    type="button"
                    disabled={checked}
                    onClick={() => setAnswers((prev) => ({ ...prev, [index]: optIdx }))}
                    className={`w-full text-left rounded-xl border px-4 py-3.5 text-sm flex items-start gap-3 transition-colors cursor-pointer disabled:cursor-default ${style}`}
                  >
                    <span className="font-mono text-xs font-bold mt-0.5 shrink-0">{letter}.</span>
                    <span className="flex-1 min-w-0 break-words">{opt}</span>
                    {checked && optIdx === current.correctIndex && (
                      <CheckCircle2 className="w-4 h-4 text-[#55B8A7] shrink-0 mt-0.5" />
                    )}
                    {checked && selected && optIdx !== current.correctIndex && (
                      <XCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                    )}
                  </button>
                );
              })}
            </div>

            {checked && (
              <div className="rounded-xl border border-[var(--piu-border)] bg-[var(--piu-surface-muted)] p-4 flex items-start gap-3">
                <MascotAvatar
                  mascotId={mascotId}
                  variant={isCorrect ? 'happy' : 'thinking'}
                  tint={mascotTint}
                  blendColor={mascotBlendColor}
                  blendStrength={mascotBlendStrength}
                  accessory={mascotAccessory}
                  size={48}
                />
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[var(--piu-navy)]">
                    {isCorrect ? 'Molt bé! Resposta correcta' : 'Quasi! Revisem-ho junts'}
                  </p>
                  <p className="text-xs text-[var(--piu-text-muted)] mt-1 leading-relaxed">
                    {current.explanation}
                  </p>
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="text-xs font-semibold text-[var(--piu-text-muted)] hover:text-[var(--piu-navy)] cursor-pointer"
              >
                Sortir del test
              </button>
              {!checked ? (
                <button
                  type="button"
                  disabled={picked === undefined}
                  onClick={handleCheck}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#26364A] dark:bg-[#F5C84C] text-white dark:text-[#1E2B3B] font-bold text-sm px-5 py-2.5 disabled:opacity-50 cursor-pointer"
                >
                  Comprovar resposta
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleNext}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#F5C84C] text-[#1E2B3B] font-bold text-sm px-5 py-2.5 hover:brightness-95 cursor-pointer"
                >
                  {index + 1 < questions.length ? 'Següent pregunta' : 'Veure resultats'}
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row items-center gap-5 rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] p-5">
              <MascotAvatar
                mascotId={mascotId}
                variant={grade.percentage >= 60 ? 'celebrating' : 'happy'}
                tint={mascotTint}
                blendColor={mascotBlendColor}
                blendStrength={mascotBlendStrength}
                accessory={mascotAccessory}
                size={84}
                floating
              />
              <div className="text-center sm:text-left">
                <p className="text-3xl font-extrabold text-[var(--piu-navy)] tabular-nums">
                  {grade.correct} de {grade.total} ({grade.percentage}%)
                </p>
                {(() => {
                  const ptsDelta = scoreTestPoints(grade.correct, grade.total);
                  return (
                    <p className="text-xs text-[var(--piu-text-muted)] mt-1 tabular-nums">
                      Temps: {durationSec} s ·{' '}
                      <span
                        className={
                          ptsDelta >= 0
                            ? 'font-bold text-[#0F766E] dark:text-[#55B8A7]'
                            : 'font-bold text-red-600 dark:text-red-400'
                        }
                      >
                        {ptsDelta >= 0 ? `+${ptsDelta}` : ptsDelta} pt
                      </span>
                    </p>
                  );
                })()}
                <p className="text-sm mt-2">{grade.recommendation}</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="rounded-xl border border-[var(--piu-border)] bg-[var(--piu-teal-soft)] p-4">
                <h3 className="text-sm font-bold text-[var(--piu-navy)] mb-2">
                  El que ja domines
                </h3>
                {grade.mastered.length > 0 ? (
                  <ul className="space-y-1.5 text-xs">
                    {grade.mastered.map((c) => (
                      <li key={c} className="flex items-center gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#55B8A7] shrink-0" />
                        <span>{c}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-[var(--piu-text-muted)]">
                    Encara estàs construint aquest bloc. Torna-ho a intentar amb calma!
                  </p>
                )}
              </div>

              <div className="rounded-xl border border-[var(--piu-border)] bg-[var(--piu-yellow-soft)] p-4">
                <h3 className="text-sm font-bold text-[var(--piu-navy)] mb-2">Cal repassar</h3>
                {grade.toReview.length > 0 ? (
                  <ul className="space-y-1.5 text-xs">
                    {grade.toReview.map((c) => (
                      <li key={c} className="flex items-center gap-2">
                        <XCircle className="w-3.5 h-3.5 text-[#D97706] shrink-0" />
                        <span>{c}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-[var(--piu-text-muted)]">
                    Tot correcte! Cap concepte pendent de reforç.
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={handleRetry}
                className="inline-flex items-center gap-2 rounded-xl border border-[var(--piu-border)] px-4 py-2.5 text-sm font-semibold hover:bg-[var(--piu-surface-muted)] cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Tornar a practicar
              </button>
              {onOpenNotes && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenNotes();
                  }}
                  className="inline-flex items-center gap-2 rounded-xl border border-[var(--piu-border)] px-4 py-2.5 text-sm font-semibold hover:bg-[var(--piu-surface-muted)] cursor-pointer"
                >
                  <BookOpen className="w-4 h-4" />
                  Veure els apunts
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="inline-flex items-center gap-2 rounded-xl bg-[#26364A] dark:bg-[#F5C84C] text-white dark:text-[#1E2B3B] font-bold text-sm px-5 py-2.5 cursor-pointer"
              >
                Tanca
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
