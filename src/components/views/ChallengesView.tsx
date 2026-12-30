import { useEffect, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Flame,
  Loader2,
  Sparkles,
  Swords,
  Trophy,
  Users,
} from 'lucide-react';
import type {
  AchievementItem,
  ChallengeItem,
  FriendDuelState,
  MascotAccessory,
  MascotTint,
  QuizQuestion,
  SubjectData,
  UserProfile,
} from '../../types/piu';
import { calculateLevelInfo, resolveDuelWinner } from '../../utils/academicLogic';
import { MascotAvatar } from '../MascotAvatar';

interface ChallengesViewProps {
  profile: UserProfile;
  subjects: SubjectData[];
  challenges: ChallengeItem[];
  achievements: AchievementItem[];
  preselectedFriend?: string | null;
  onClaimChallenge: (id: string) => void;
  onUpdateMascot: (updates: {
    mascotName?: string;
    mascotTint?: MascotTint;
    mascotAccessory?: MascotAccessory;
  }) => void;
  onLaunchDailyQuiz: (params: {
    title: string;
    subjectId: string;
    subjectName: string;
    topic: string;
    questions: QuizQuestion[];
  }) => void;
  onAddPoints: (pts: number) => void;
}

const TINT_OPTIONS: Array<{ id: MascotTint; label: string; swatch: string }> = [
  { id: 'groc', label: 'Groc clàssic', swatch: '#F5C84C' },
  { id: 'blanc', label: 'Blanc closca', swatch: '#E2E8F0' },
  { id: 'blau', label: 'Blau cel', swatch: '#38BDF8' },
  { id: 'rosa', label: 'Rosa viu', swatch: '#F472B6' },
  { id: 'menta', label: 'Verd menta', swatch: '#55B8A7' },
];

const ACCESSORY_OPTIONS: Array<{ id: MascotAccessory; label: string }> = [
  { id: 'cap', label: 'Cap' },
  { id: 'ulleres', label: 'Ulleres' },
  { id: 'corbata', label: 'Corbata' },
  { id: 'gorra', label: 'Gorra' },
  { id: 'brillantor', label: 'Estrella' },
];

const FRIENDS = ['Alitson', 'Eric Cid', 'Maria Andrea'];

export function ChallengesView({
  profile,
  subjects,
  challenges,
  achievements,
  preselectedFriend,
  onClaimChallenge,
  onUpdateMascot,
  onLaunchDailyQuiz,
  onAddPoints,
}: ChallengesViewProps) {
  const [dailyBusy, setDailyBusy] = useState(false);
  const [dailyError, setDailyError] = useState('');
  const [dailySubjectId, setDailySubjectId] = useState(subjects[0]?.id || 'matematiques');
  const [mascotNameDraft, setMascotNameDraft] = useState(profile.mascotName);

  // Friend Duel state
  const [duelFriend, setDuelFriend] = useState(preselectedFriend || FRIENDS[0]);
  const [duelSubjectId, setDuelSubjectId] = useState(subjects[0]?.id || 'matematiques');
  const [duel, setDuel] = useState<FriendDuelState | null>(null);
  const [duelPicked, setDuelPicked] = useState<number | null>(null);

  useEffect(() => {
    if (preselectedFriend) setDuelFriend(preselectedFriend);
  }, [preselectedFriend]);

  // Simulate opponent gradual progress during an active friend duel (clearly labeled simulated)
  useEffect(() => {
    if (!duel || duel.finished) return;
    if (duel.friendAnswered >= duel.questions.length) return;
    const timer = setTimeout(() => {
      setDuel((prev) => {
        if (!prev || prev.finished || prev.friendAnswered >= prev.questions.length) return prev;
        const gotRight = Math.random() < 0.68 ? 1 : 0;
        const nextAns = prev.friendAnswered + 1;
        const friendTime =
          nextAns >= prev.questions.length
            ? Math.max(1, Math.round((Date.now() - prev.startedAt) / 1000))
            : prev.friendDoneTimeSec;
        return {
          ...prev,
          friendAnswered: nextAns,
          friendCorrect: prev.friendCorrect + gotRight,
          friendDoneTimeSec: friendTime,
        };
      });
    }, 5500);
    return () => clearTimeout(timer);
  }, [duel]);

  const levelInfo = calculateLevelInfo(profile.points);

  const handleDailyQuiz = async () => {
    setDailyBusy(true);
    setDailyError('');
    const subj = subjects.find((s) => s.id === dailySubjectId) || subjects[0];
    try {
      const resp = await fetch('/api/ai/daily-quiz', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject: subj.name,
          course: profile.course,
          dateKey: new Date().toISOString().slice(0, 10),
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setDailyError(
          data.error ||
            "No s'ha pogut generar el repte d'avui amb IA. Pots practicar igualment amb el test de l'assignatura.",
        );
        return;
      }
      const rawQuestions = Array.isArray(data.questions) ? data.questions : [];
      if (rawQuestions.length === 0) throw new Error('Sense preguntes');
      onLaunchDailyQuiz({
        title: data.title || `Repte diari: ${subj.shortName}`,
        subjectId: subj.id,
        subjectName: subj.name,
        topic: data.topic || 'Repte diari',
        questions: rawQuestions.map((q: Partial<QuizQuestion>, idx: number) => ({
          id: `daily-${Date.now()}-${idx}`,
          question: String(q.question || ''),
          options: Array.isArray(q.options) ? q.options.slice(0, 4).map(String) : [],
          correctIndex: typeof q.correctIndex === 'number' ? Math.max(0, Math.min(3, q.correctIndex)) : 0,
          explanation: String(q.explanation || ''),
          concept: String(q.concept || 'Concepte'),
        })),
      });
    } catch {
      setDailyError("No s'ha pogut connectar amb el servidor. Prova el test local de la matèria!");
    } finally {
      setDailyBusy(false);
    }
  };

  const startFriendDuel = () => {
    const subj = subjects.find((s) => s.id === duelSubjectId) || subjects[0];
    setDuelPicked(null);
    setDuel({
      friendName: duelFriend,
      subjectId: subj.id,
      startedAt: Date.now(),
      currentIndex: 0,
      myCorrect: 0,
      myAnswered: 0,
      myDoneTimeSec: null,
      friendCorrect: 0,
      friendAnswered: 0,
      friendDoneTimeSec: null,
      finished: false,
      questions: subj.quiz.slice(0, 5),
    });
  };

  const answerDuelQuestion = (optIdx: number) => {
    if (!duel || duelPicked !== null || duel.finished) return;
    setDuelPicked(optIdx);
    const q = duel.questions[duel.currentIndex];
    const isRight = optIdx === q.correctIndex;

    setTimeout(() => {
      setDuelPicked(null);
      setDuel((prev) => {
        if (!prev) return prev;
        const nextMyCorrect = prev.myCorrect + (isRight ? 1 : 0);
        const nextMyAnswered = prev.myAnswered + 1;
        const isDone = nextMyAnswered >= prev.questions.length;
        const elapsed = Math.max(1, Math.round((Date.now() - prev.startedAt) / 1000));
        if (isDone) {
          onAddPoints(nextMyCorrect * 10 + 20);
        }
        return {
          ...prev,
          myCorrect: nextMyCorrect,
          myAnswered: nextMyAnswered,
          myDoneTimeSec: isDone ? elapsed : prev.myDoneTimeSec,
          currentIndex: isDone ? prev.currentIndex : prev.currentIndex + 1,
          finished: isDone,
          friendAnswered: isDone ? prev.questions.length : prev.friendAnswered,
          friendCorrect:
            isDone && prev.friendAnswered < prev.questions.length
              ? Math.min(prev.questions.length, prev.friendCorrect + Math.round((prev.questions.length - prev.friendAnswered) * 0.6))
              : prev.friendCorrect,
          friendDoneTimeSec: isDone ? prev.friendDoneTimeSec || elapsed + 3 : prev.friendDoneTimeSec,
        };
      });
    }, 600);
  };

  const duelOutcome =
    duel && duel.finished
      ? resolveDuelWinner({
          myCorrect: duel.myCorrect,
          myTimeSec: duel.myDoneTimeSec || 10,
          friendCorrect: duel.friendCorrect,
          friendTimeSec: duel.friendDoneTimeSec || 12,
          friendName: duel.friendName,
        })
      : null;

  return (
    <div className="space-y-6 piu-enter">
      {/* Header + Stats */}
      <section className="rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-surface)] p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="flex items-center gap-4">
          <MascotAvatar
            variant={duelOutcome?.winner === 'me' ? 'celebrating' : 'happy'}
            tint={profile.mascotTint}
            accessory={profile.mascotAccessory}
            size={76}
            floating
          />
          <div>
            <p className="text-xs font-semibold text-[#55B8A7]">
              Nivell {levelInfo.level} · {levelInfo.title}
            </p>
            <h1 className="text-2xl font-extrabold text-[var(--piu-navy)]">
              Reptes, punts i {profile.mascotName}
            </h1>
            <p className="text-sm text-[var(--piu-text-muted)] mt-0.5">
              Premiem la constància, l&apos;esforç i la millora personal, no només les notes altes.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-6 shrink-0">
          <div>
            <p className="text-xs text-[var(--piu-text-muted)] flex items-center gap-1">
              <Flame className="w-3.5 h-3.5 text-[#D97706]" />
              Ratxa
            </p>
            <p className="text-2xl font-extrabold text-[var(--piu-navy)] tabular-nums">
              {profile.streak} dies
            </p>
          </div>
          <div>
            <p className="text-xs text-[var(--piu-text-muted)] flex items-center gap-1">
              <Trophy className="w-3.5 h-3.5 text-[#55B8A7]" />
              Punts
            </p>
            <p className="text-2xl font-extrabold text-[var(--piu-navy)] tabular-nums">
              {profile.points} pts
            </p>
          </div>
        </div>
      </section>

      {/* Daily AI Quiz Banner */}
      <section className="rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-yellow-soft)] p-5 sm:p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs font-bold text-[#92400E] dark:text-[#F5C84C]">
              Repte diari generat avui
            </p>
            <h2 className="text-lg font-extrabold text-[var(--piu-navy)] mt-0.5">
              5 preguntes noves adaptades a {profile.course}
            </h2>
            <p className="text-xs text-[var(--piu-text-muted)] mt-1">
              Tria una assignatura i posa&apos;t a prova per sumar +40 punts i reforçar la teva ratxa.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <select
              value={dailySubjectId}
              onChange={(e) => setDailySubjectId(e.target.value)}
              aria-label="Assignatura del repte diari"
              className="rounded-xl border border-[var(--piu-border)] bg-[var(--piu-surface)] px-3 py-2.5 text-sm"
            >
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.shortName}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={dailyBusy}
              onClick={handleDailyQuiz}
              className="inline-flex items-center gap-2 rounded-xl bg-[#26364A] text-white font-bold text-sm px-5 py-2.5 disabled:opacity-60 cursor-pointer whitespace-nowrap"
            >
              {dailyBusy ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Sparkles className="w-4 h-4 text-[#F5C84C]" />
              )}
              Generar repte d&apos;avui
            </button>
          </div>
        </div>
        {dailyError && (
          <div className="mt-3 rounded-xl bg-[var(--piu-surface)] border border-red-300 dark:border-red-900 px-4 py-2.5 text-xs text-red-700 dark:text-red-300 flex flex-wrap items-center justify-between gap-2">
            <span>{dailyError}</span>
            <button
              type="button"
              onClick={() => {
                const subj = subjects.find((s) => s.id === dailySubjectId) || subjects[0];
                onLaunchDailyQuiz({
                  title: `Test de mostra: ${subj.shortName}`,
                  subjectId: subj.id,
                  subjectName: subj.name,
                  topic: 'Pràctica diària',
                  questions: subj.quiz,
                });
              }}
              className="font-bold underline cursor-pointer"
            >
              Fes el test de mostra
            </button>
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Objectives */}
        <div className="xl:col-span-2 space-y-4">
          <section className="rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-surface)] p-5 sm:p-6 space-y-4">
            <h2 className="text-lg font-bold text-[var(--piu-navy)]">Objectius actius</h2>
            <div className="space-y-3">
              {challenges.map((ch) => {
                const pct = Math.min(100, Math.round((ch.progress / ch.goal) * 100));
                const canClaim = ch.progress >= ch.goal && !ch.claimed;
                return (
                  <div
                    key={ch.id}
                    className="rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-[#55B8A7]">
                        {ch.period} · +{ch.rewardPoints} pts
                      </p>
                      <h3 className="text-sm font-bold text-[var(--piu-navy)] mt-0.5">{ch.title}</h3>
                      <p className="text-xs text-[var(--piu-text-muted)] mt-0.5">{ch.description}</p>
                      <div className="mt-2.5 flex items-center gap-3">
                        <div className="flex-1 h-2 rounded-full bg-[var(--piu-border)] overflow-hidden">
                          <div
                            className="h-full bg-[#55B8A7] transition-all duration-300"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="text-xs font-mono text-[var(--piu-text-muted)] tabular-nums shrink-0">
                          {ch.progress}/{ch.goal}
                        </span>
                      </div>
                    </div>

                    {ch.claimed ? (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-[#55B8A7] shrink-0">
                        <CheckCircle2 className="w-4 h-4" />
                        Reclamat
                      </span>
                    ) : canClaim ? (
                      <button
                        type="button"
                        onClick={() => onClaimChallenge(ch.id)}
                        className="rounded-xl bg-[#F5C84C] text-[#1E2B3B] text-xs font-bold px-4 py-2 hover:brightness-95 cursor-pointer whitespace-nowrap shrink-0"
                      >
                        Recull +{ch.rewardPoints}
                      </button>
                    ) : (
                      <span className="text-xs text-[var(--piu-text-muted)] shrink-0">En curs</span>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {/* Interactive Friend Challenge */}
          <section className="rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-surface)] p-5 sm:p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-[var(--piu-navy)] flex items-center gap-2">
                  <Swords className="w-5 h-5 text-[#D97706]" />
                  Reptes amb amics
                </h2>
                <p className="text-xs text-[var(--piu-text-muted)] mt-0.5">
                  Guanya qui encerta més preguntes; el temps només decideix en cas d&apos;empat. Competició simulada de mostra.
                </p>
              </div>
              <Users className="w-5 h-5 text-[#55B8A7] shrink-0" />
            </div>

            {!duel ? (
              <div className="flex flex-col sm:flex-row gap-3">
                <select
                  value={duelFriend}
                  onChange={(e) => setDuelFriend(e.target.value)}
                  className="flex-1 rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] px-3 py-2.5 text-sm"
                >
                  {FRIENDS.map((f) => (
                    <option key={f} value={f}>
                      {f} (company/a de mostra)
                    </option>
                  ))}
                </select>
                <select
                  value={duelSubjectId}
                  onChange={(e) => setDuelSubjectId(e.target.value)}
                  className="flex-1 rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] px-3 py-2.5 text-sm"
                >
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={startFriendDuel}
                  className="rounded-xl bg-[#F5C84C] text-[#1E2B3B] font-bold text-sm px-5 py-2.5 hover:brightness-95 cursor-pointer whitespace-nowrap"
                >
                  Començar duel
                </button>
              </div>
            ) : (
              <div className="space-y-4 rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] p-4">
                <div className="grid grid-cols-2 gap-4 text-xs">
                  <div>
                    <div className="flex justify-between font-bold text-[var(--piu-navy)] mb-1 tabular-nums">
                      <span>Tu</span>
                      <span>
                        {duel.myCorrect}/{duel.questions.length}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-[var(--piu-border)] overflow-hidden">
                      <div
                        className="h-full bg-[#F5C84C] transition-all duration-300"
                        style={{ width: `${(duel.myAnswered / duel.questions.length) * 100}%` }}
                      />
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between font-bold text-[var(--piu-navy)] mb-1 tabular-nums">
                      <span>{duel.friendName}</span>
                      <span>
                        {duel.friendCorrect}/{duel.questions.length}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-[var(--piu-border)] overflow-hidden">
                      <div
                        className="h-full bg-[#55B8A7] transition-all duration-300"
                        style={{ width: `${(duel.friendAnswered / duel.questions.length) * 100}%` }}
                      />
                    </div>
                  </div>
                </div>

                {!duel.finished ? (
                  <div className="space-y-3 pt-2">
                    <p className="text-xs font-mono text-[var(--piu-text-muted)] tabular-nums">
                      Pregunta {duel.currentIndex + 1} de {duel.questions.length}
                    </p>
                    <p className="text-sm font-bold text-[var(--piu-navy)]">
                      {duel.questions[duel.currentIndex].question}
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {duel.questions[duel.currentIndex].options.map((opt, idx) => {
                        const chosen = duelPicked === idx;
                        const isRight = idx === duel.questions[duel.currentIndex].correctIndex;
                        return (
                          <button
                            key={idx}
                            type="button"
                            disabled={duelPicked !== null}
                            onClick={() => answerDuelQuestion(idx)}
                            className={`rounded-xl border px-3 py-2.5 text-left text-xs font-semibold cursor-pointer transition-colors ${
                              duelPicked !== null && isRight
                                ? 'border-[#55B8A7] bg-[var(--piu-teal-soft)]'
                                : chosen
                                  ? 'border-red-400 bg-red-50 dark:bg-red-950/35'
                                  : 'border-[var(--piu-border)] bg-[var(--piu-surface)] hover:bg-[var(--piu-surface-muted)]'
                            }`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <div className="text-center space-y-2 py-2">
                    <p className="text-lg font-extrabold text-[var(--piu-navy)]">
                      {duelOutcome?.winner === 'me'
                        ? 'Has guanyat el repte!'
                        : duelOutcome?.winner === 'friend'
                          ? `${duel.friendName} ha guanyat aquesta vegada`
                          : 'Empat absolut!'}
                    </p>
                    <p className="text-xs text-[var(--piu-text-muted)]">{duelOutcome?.reason}</p>
                    <button
                      type="button"
                      onClick={() => setDuel(null)}
                      className="mt-2 rounded-xl bg-[#26364A] dark:bg-[#F5C84C] text-white dark:text-[#1E2B3B] text-xs font-bold px-4 py-2 cursor-pointer"
                    >
                      Nou duel
                    </button>
                  </div>
                )}
              </div>
            )}
          </section>
        </div>

        {/* Mascot Customization + Badges */}
        <div className="space-y-6">
          <section className="rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-surface)] p-5 space-y-4">
            <h2 className="text-base font-bold text-[var(--piu-navy)]">Personalitza la mascota</h2>
            <div className="flex flex-col items-center rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] py-5">
              <MascotAvatar
                variant="happy"
                tint={profile.mascotTint}
                accessory={profile.mascotAccessory}
                size={96}
                floating
              />
              <p className="text-sm font-bold text-[var(--piu-navy)] mt-2">{profile.mascotName}</p>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-[var(--piu-text-muted)] block mb-1">
                  Nom del pollet
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={mascotNameDraft}
                    onChange={(e) => setMascotNameDraft(e.target.value)}
                    className="flex-1 rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] px-3 py-1.5 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateMascot({ mascotName: mascotNameDraft.trim() || 'Piu' })
                    }
                    className="rounded-xl bg-[#26364A] dark:bg-[#F5C84C] text-white dark:text-[#1E2B3B] text-xs font-bold px-3 py-1.5 cursor-pointer"
                  >
                    Desa
                  </button>
                </div>
              </div>

              <div>
                <p className="text-xs font-semibold text-[var(--piu-text-muted)] mb-1.5">Color</p>
                <div className="flex flex-wrap gap-2">
                  {TINT_OPTIONS.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => onUpdateMascot({ mascotTint: t.id })}
                      aria-label={t.label}
                      className={`w-8 h-8 rounded-full border-2 cursor-pointer transition-transform ${
                        profile.mascotTint === t.id
                          ? 'border-[#26364A] dark:border-white scale-110'
                          : 'border-transparent'
                      }`}
                      style={{ backgroundColor: t.swatch }}
                    />
                  ))}
                </div>
              </div>

              <div>
                <p className="text-xs font-semibold text-[var(--piu-text-muted)] mb-1.5">
                  Accessori
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {ACCESSORY_OPTIONS.map((acc) => (
                    <button
                      key={acc.id}
                      type="button"
                      onClick={() => onUpdateMascot({ mascotAccessory: acc.id })}
                      className={`rounded-lg border px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                        profile.mascotAccessory === acc.id
                          ? 'border-[#F5C84C] bg-[var(--piu-yellow-soft)] text-[var(--piu-navy)]'
                          : 'border-[var(--piu-border)] text-[var(--piu-text-muted)]'
                      }`}
                    >
                      {acc.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-surface)] p-5 space-y-3">
            <h2 className="text-base font-bold text-[var(--piu-navy)] flex items-center gap-2">
              <Award className="w-4 h-4 text-[#F5C84C]" />
              Assoliments
            </h2>
            <div className="space-y-2.5">
              {achievements.map((ach) => (
                <div
                  key={ach.id}
                  className={`rounded-xl border p-3 ${
                    ach.unlocked
                      ? 'border-[#55B8A7]/40 bg-[var(--piu-teal-soft)]'
                      : 'border-[var(--piu-border)] bg-[var(--piu-canvas)] opacity-60'
                  }`}
                >
                  <p className="text-xs font-bold text-[var(--piu-navy)]">{ach.title}</p>
                  <p className="text-[11px] text-[var(--piu-text-muted)] mt-0.5">
                    {ach.description}
                  </p>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
