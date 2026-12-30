import { useEffect, useState } from 'react';
import {
  Award,
  Check,
  CheckCircle2,
  Coins,
  Copy,
  Crown,
  Flame,
  Gift,
  Link2,
  Loader2,
  Lock,
  Palette,
  Send,
  Share2,
  Shield,
  Sparkles,
  Swords,
  Trophy,
  Zap,
} from 'lucide-react';
import {
  IMAGE_BLEND_PRESETS,
  MASCOT_CATALOG,
  getMascotDef,
} from '../../data/mascots';
import type {
  AchievementItem,
  ChallengeItem,
  FriendDuelState,
  MascotAccessory,
  MascotId,
  MascotTint,
  QuizQuestion,
  ShareableChallenge,
  SubjectData,
  UserProfile,
} from '../../types/piu';
import { calculateLevelInfo, resolveDuelWinner } from '../../utils/academicLogic';
import {
  DAILY_XP_GOAL,
  MAX_STREAK_FREEZES,
  STREAK_FREEZE_COST,
  buildChallengeShareUrl,
  getEffectiveSpendablePoints,
  getStreakMultiplier,
  getTodayKey,
  getUnlockedMascots,
} from '../../utils/gamification';
import { MascotAvatar } from '../MascotAvatar';

interface ChallengesViewProps {
  profile: UserProfile;
  subjects: SubjectData[];
  challenges: ChallengeItem[];
  achievements: AchievementItem[];
  sharedChallenges: ShareableChallenge[];
  pendingInvitedChallenge?: ShareableChallenge | null;
  preselectedFriend?: string | null;
  onClaimChallenge: (id: string) => void;
  onClaimDailyBonus: () => void;
  onBuyStreakFreeze: () => void;
  onUnlockMascot: (mascotId: MascotId, cost: number) => boolean;
  onUpdateMascot: (updates: {
    mascotId?: MascotId;
    mascotName?: string;
    mascotTint?: MascotTint;
    mascotBlendColor?: string;
    mascotBlendStrength?: number;
    mascotAccessory?: MascotAccessory;
  }) => void;
  onLaunchDailyQuiz: (params: {
    title: string;
    subjectId: string;
    subjectName: string;
    topic: string;
    questions: QuizQuestion[];
  }) => void;
  onRewardPoints: (basePoints: number, label: string) => void;
  onSaveSharedChallenge: (ch: ShareableChallenge) => Promise<void>;
  onSendChallengeInChat?: (challenge: ShareableChallenge, shareUrl: string, targetEmail?: string) => void;
  onDismissInvitedChallenge?: () => void;
}

const ACCESSORY_OPTIONS: Array<{ id: MascotAccessory; label: string }> = [
  { id: 'cap', label: 'Cap' },
  { id: 'ulleres', label: 'Ulleres' },
  { id: 'corbata', label: 'Corbata' },
  { id: 'gorra', label: 'Gorra' },
  { id: 'brillantor', label: 'Estrella' },
];

export function ChallengesView({
  profile,
  subjects,
  challenges,
  achievements,
  sharedChallenges,
  pendingInvitedChallenge,
  preselectedFriend,
  onClaimChallenge,
  onClaimDailyBonus,
  onBuyStreakFreeze,
  onUnlockMascot,
  onUpdateMascot,
  onLaunchDailyQuiz,
  onRewardPoints,
  onSaveSharedChallenge,
  onSendChallengeInChat,
  onDismissInvitedChallenge,
}: ChallengesViewProps) {
  const [dailyBusy, setDailyBusy] = useState(false);
  const [dailyError, setDailyError] = useState('');
  const [dailySubjectId, setDailySubjectId] = useState(subjects[0]?.id || 'matematiques');
  const [mascotNameDraft, setMascotNameDraft] = useState(profile.mascotName);
  const [feedbackBanner, setFeedbackBanner] = useState('');

  // Custom Shareable Challenge Creator
  const [challengeTitle, setChallengeTitle] = useState('');
  const [challengeSubjectId, setChallengeSubjectId] = useState(subjects[0]?.id || 'matematiques');
  const [challengeOpponentEmail, setChallengeOpponentEmail] = useState('');
  const [challengeQuestionCount, setChallengeQuestionCount] = useState<3 | 5>(5);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Active Duel / Shareable Challenge Runner
  const [duel, setDuel] = useState<FriendDuelState | null>(null);
  const [duelPicked, setDuelPicked] = useState<number | null>(null);
  const [activeChallengeObj, setActiveChallengeObj] = useState<ShareableChallenge | null>(null);

  const unlockedMascots = getUnlockedMascots(profile);
  const spendable = getEffectiveSpendablePoints(profile);
  const multiplier = getStreakMultiplier(profile.streak);
  const todayKey = getTodayKey();
  const dailyClaimed = profile.lastDailyClaimDate === todayKey;
  const dailyXp = profile.dailyXpDate === todayKey ? profile.dailyXp || 0 : 0;
  const dailyPct = Math.min(100, Math.round((dailyXp / DAILY_XP_GOAL) * 100));
  const freezes = Math.max(0, profile.streakFreezes || 0);
  const levelInfo = calculateLevelInfo(profile.points);
  const activeMascotDef = getMascotDef(profile.mascotId);
  const blendColor = (profile.mascotBlendColor || '#FFFFFF').toUpperCase();
  const blendStrength =
    typeof profile.mascotBlendStrength === 'number' ? profile.mascotBlendStrength : 85;

  useEffect(() => {
    setMascotNameDraft(profile.mascotName);
  }, [profile.mascotName]);

  useEffect(() => {
    if (preselectedFriend) {
      if (preselectedFriend.includes('@')) {
        setChallengeOpponentEmail(preselectedFriend);
      } else {
        setChallengeTitle(`Repte contra ${preselectedFriend}`);
      }
    }
  }, [preselectedFriend]);

  // Simulate opponent gradual progress only for non-real local demo duels
  useEffect(() => {
    if (!duel || duel.finished || duel.isRealChallenge) return;
    if (duel.friendAnswered >= duel.questions.length) return;
    const timer = setTimeout(() => {
      setDuel((prev) => {
        if (!prev || prev.finished || prev.friendAnswered >= prev.questions.length) return prev;
        const gotRight = Math.random() < 0.65 ? 1 : 0;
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

  const flashBanner = (msg: string) => {
    setFeedbackBanner(msg);
    window.setTimeout(() => setFeedbackBanner((curr) => (curr === msg ? '' : curr)), 3500);
  };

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
          dateKey: todayKey,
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
          correctIndex:
            typeof q.correctIndex === 'number' ? Math.max(0, Math.min(3, q.correctIndex)) : 0,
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

  const createAndStartShareableChallenge = async () => {
    const subj = subjects.find((s) => s.id === challengeSubjectId) || subjects[0];
    const pickedQuestions = subj.quiz.slice(0, challengeQuestionCount);
    const chId = `ch_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const newCh: ShareableChallenge = {
      id: chId,
      title: challengeTitle.trim() || `Duel de ${subj.shortName}`,
      subjectId: subj.id,
      subjectName: subj.name,
      topic: subj.topics[0]?.title || 'Repàs general',
      creatorName: profile.fullName.split(' ')[0] || 'Estudiant',
      creatorEmail: (profile.email || '').trim().toLowerCase(),
      creatorMascotId: profile.mascotId || 'piu',
      creatorBlendColor: blendColor,
      creatorScore: null,
      creatorTimeSec: null,
      opponentEmail: challengeOpponentEmail.trim().toLowerCase() || undefined,
      questions: pickedQuestions,
      createdAt: new Date().toISOString(),
      status: 'open',
    };
    await onSaveSharedChallenge(newCh);
    setActiveChallengeObj(newCh);
    setDuelPicked(null);
    setDuel({
      challengeId: newCh.id,
      shareUrl: buildChallengeShareUrl(window.location.origin + window.location.pathname, newCh),
      isRealChallenge: true,
      friendName: challengeOpponentEmail.trim().split('@')[0] || 'Rival (enllaç)',
      friendEmail: challengeOpponentEmail.trim().toLowerCase() || undefined,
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
      questions: pickedQuestions,
    });
    flashBanner('Repte creat! Completa’l i comparteix l’enllaç amb el teu rival.');
  };

  const playInvitedChallenge = (ch: ShareableChallenge) => {
    setActiveChallengeObj(ch);
    setDuelPicked(null);
    const isCreator =
      ch.creatorEmail &&
      profile.email &&
      ch.creatorEmail.toLowerCase() === profile.email.toLowerCase();
    const rivalName = isCreator ? ch.opponentName || 'Rival' : ch.creatorName;
    const rivalScore = isCreator ? ch.opponentScore ?? 0 : ch.creatorScore ?? 0;
    const rivalTime = isCreator ? ch.opponentTimeSec ?? null : ch.creatorTimeSec ?? null;
    setDuel({
      challengeId: ch.id,
      shareUrl: buildChallengeShareUrl(window.location.origin + window.location.pathname, ch),
      isRealChallenge: true,
      friendName: rivalName,
      friendEmail: isCreator ? ch.opponentEmail : ch.creatorEmail,
      friendMascotId: isCreator ? ch.opponentMascotId : ch.creatorMascotId,
      friendBlendColor: isCreator ? ch.opponentBlendColor : ch.creatorBlendColor,
      subjectId: ch.subjectId,
      startedAt: Date.now(),
      currentIndex: 0,
      myCorrect: 0,
      myAnswered: 0,
      myDoneTimeSec: null,
      friendCorrect: rivalScore,
      friendAnswered: rivalTime !== null ? ch.questions.length : 0,
      friendDoneTimeSec: rivalTime,
      finished: false,
      questions: ch.questions,
    });
    onDismissInvitedChallenge?.();
  };

  const answerDuelQuestion = (optIdx: number) => {
    if (!duel || duelPicked !== null || duel.finished) return;
    setDuelPicked(optIdx);
    const q = duel.questions[duel.currentIndex];
    const isRight = optIdx === q.correctIndex;

    window.setTimeout(() => {
      setDuelPicked(null);
      setDuel((prev) => {
        if (!prev) return prev;
        const nextMyCorrect = prev.myCorrect + (isRight ? 1 : 0);
        const nextMyAnswered = prev.myAnswered + 1;
        const isDone = nextMyAnswered >= prev.questions.length;
        const elapsed = Math.max(1, Math.round((Date.now() - prev.startedAt) / 1000));

        if (isDone) {
          onRewardPoints(nextMyCorrect * 12 + 25, `Repte: ${activeChallengeObj?.title || 'Duel'}`);
          if (activeChallengeObj) {
            const isCreator =
              !activeChallengeObj.creatorEmail ||
              activeChallengeObj.creatorEmail.toLowerCase() === (profile.email || '').toLowerCase();
            const updated: ShareableChallenge = isCreator
              ? {
                  ...activeChallengeObj,
                  creatorScore: nextMyCorrect,
                  creatorTimeSec: elapsed,
                  creatorMascotId: profile.mascotId || 'piu',
                  creatorBlendColor: blendColor,
                }
              : {
                  ...activeChallengeObj,
                  opponentName: profile.fullName.split(' ')[0] || 'Rival',
                  opponentEmail: (profile.email || '').toLowerCase(),
                  opponentMascotId: profile.mascotId || 'piu',
                  opponentBlendColor: blendColor,
                  opponentScore: nextMyCorrect,
                  opponentTimeSec: elapsed,
                  status: 'completed',
                };
            setActiveChallengeObj(updated);
            void onSaveSharedChallenge(updated);
            return {
              ...prev,
              shareUrl: buildChallengeShareUrl(window.location.origin + window.location.pathname, updated),
              myCorrect: nextMyCorrect,
              myAnswered: nextMyAnswered,
              myDoneTimeSec: elapsed,
              finished: true,
            };
          }
        }
        return {
          ...prev,
          myCorrect: nextMyCorrect,
          myAnswered: nextMyAnswered,
          myDoneTimeSec: isDone ? elapsed : prev.myDoneTimeSec,
          currentIndex: isDone ? prev.currentIndex : prev.currentIndex + 1,
          finished: isDone,
        };
      });
    }, 520);
  };

  const copyShareUrl = async (ch: ShareableChallenge) => {
    const shareUrl = buildChallengeShareUrl(window.location.origin + window.location.pathname, ch);
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedId(ch.id);
      flashBanner('Enllaç del repte copiat! Envia’l per xat, WhatsApp o a l’app Android.');
      window.setTimeout(() => setCopiedId((c) => (c === ch.id ? null : c)), 2500);
    } catch {
      flashBanner("No s'ha pogut copiar automàticament.");
    }
  };

  const nativeShareChallenge = async (ch: ShareableChallenge) => {
    const shareUrl = buildChallengeShareUrl(window.location.origin + window.location.pathname, ch);
    if (navigator.share) {
      try {
        await navigator.share({
          title: `Repte PiuApunts: ${ch.title}`,
          text: `${profile.fullName.split(' ')[0]} et repta a ${ch.subjectName} (${ch.questions.length} preguntes)!`,
          url: shareUrl,
        });
        return;
      } catch {
        // Fallback to copy
      }
    }
    await copyShareUrl(ch);
  };

  const duelOutcome =
    duel && duel.finished && duel.friendAnswered >= duel.questions.length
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
      {/* Feedback Toast Banner */}
      {feedbackBanner && (
        <div className="rounded-xl border border-[#55B8A7]/50 bg-[var(--piu-teal-soft)] px-4 py-2.5 text-xs font-bold text-[var(--piu-navy)] flex items-center gap-2 piu-enter">
          <Sparkles className="w-4 h-4 text-[#55B8A7] shrink-0" />
          <span>{feedbackBanner}</span>
        </div>
      )}

      {/* Pending Invited Challenge Banner (when opened via ?challenge=... link) */}
      {pendingInvitedChallenge && (
        <section className="rounded-2xl border-2 border-[#F5C84C] bg-[var(--piu-yellow-soft)] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 piu-enter">
          <div className="flex items-center gap-3.5 min-w-0">
            <MascotAvatar
              mascotId={pendingInvitedChallenge.creatorMascotId}
              blendColor={pendingInvitedChallenge.creatorBlendColor}
              size={58}
              floating
            />
            <div className="min-w-0">
              <p className="text-xs font-extrabold uppercase tracking-wide text-[#92400E] dark:text-[#F5C84C]">
                T&apos;han reptat!
              </p>
              <h2 className="text-lg font-extrabold text-[var(--piu-navy)] truncate">
                {pendingInvitedChallenge.title}
              </h2>
              <p className="text-xs text-[var(--piu-text-muted)]">
                {pendingInvitedChallenge.creatorName} · {pendingInvitedChallenge.subjectName} ·{' '}
                {pendingInvitedChallenge.questions.length} preguntes
                {pendingInvitedChallenge.creatorScore !== null
                  ? ` · Va fer ${pendingInvitedChallenge.creatorScore}/${pendingInvitedChallenge.questions.length}`
                  : ''}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => playInvitedChallenge(pendingInvitedChallenge)}
              className="rounded-xl bg-[#26364A] dark:bg-[#F5C84C] text-white dark:text-[#1E2B3B] font-bold text-sm px-5 py-2.5 cursor-pointer"
            >
              Accepta i juga
            </button>
            <button
              type="button"
              onClick={() => onDismissInvitedChallenge?.()}
              className="rounded-xl border border-[var(--piu-border)] bg-[var(--piu-surface)] text-xs font-semibold px-3 py-2.5 cursor-pointer"
            >
              Més tard
            </button>
          </div>
        </section>
      )}

      {/* Hero Header + Upgraded Points / Streak / Level Bar */}
      <section className="rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-surface)] p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            <MascotAvatar
              mascotId={profile.mascotId}
              variant={duelOutcome?.winner === 'me' ? 'celebrating' : 'happy'}
              tint={profile.mascotTint}
              blendColor={blendColor}
              blendStrength={blendStrength}
              accessory={profile.mascotAccessory}
              size={82}
              floating
            />
            <div>
              <p className="text-xs font-bold text-[#55B8A7] flex flex-wrap items-center gap-2">
                <span>
                  Nivell {levelInfo.level} · {levelInfo.title}
                </span>
                <span className="inline-flex items-center gap-1 rounded-md bg-[var(--piu-yellow-soft)] px-2 py-0.5 text-[11px] font-extrabold text-[#92400E] dark:text-[#F5C84C]">
                  <Zap className="w-3 h-3" />
                  Multiplicador x{multiplier.toFixed(2).replace(/\.00$/, '.0')}
                </span>
              </p>
              <h1 className="text-2xl font-extrabold text-[var(--piu-navy)] mt-0.5">
                Reptes, mascotes i {profile.mascotName}
              </h1>
              <p className="text-sm text-[var(--piu-text-muted)] mt-0.5">
                Guanya XP cada dia, desbloqueja mascotes i competeix amb amics per enllaç.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 shrink-0">
            <div className="rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] px-3.5 py-2.5">
              <p className="text-[11px] text-[var(--piu-text-muted)] flex items-center gap-1">
                <Flame className="w-3.5 h-3.5 text-[#D97706]" />
                Ratxa
              </p>
              <p className="text-xl font-extrabold text-[var(--piu-navy)] tabular-nums">
                {profile.streak} dies
              </p>
            </div>
            <div className="rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] px-3.5 py-2.5">
              <p className="text-[11px] text-[var(--piu-text-muted)] flex items-center gap-1">
                <Coins className="w-3.5 h-3.5 text-[#F5C84C]" />
                Per gastar
              </p>
              <p className="text-xl font-extrabold text-[var(--piu-navy)] tabular-nums">
                {spendable} pts
              </p>
            </div>
            <div className="rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] px-3.5 py-2.5">
              <p className="text-[11px] text-[var(--piu-text-muted)] flex items-center gap-1">
                <Trophy className="w-3.5 h-3.5 text-[#55B8A7]" />
                XP total
              </p>
              <p className="text-xl font-extrabold text-[var(--piu-navy)] tabular-nums">
                {profile.points}
              </p>
            </div>
          </div>
        </div>

        {/* Daily Goal + Level Progress + Streak Freeze */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-4 border-t border-[var(--piu-border)]">
          <div className="rounded-xl bg-[var(--piu-canvas)] p-3.5 space-y-1.5">
            <div className="flex justify-between text-xs font-bold text-[var(--piu-navy)]">
              <span>Progrés de nivell {levelInfo.level}</span>
              <span className="tabular-nums">
                {levelInfo.currentXp}/{levelInfo.nextLevelXp} XP
              </span>
            </div>
            <div className="h-2 rounded-full bg-[var(--piu-border)] overflow-hidden">
              <div
                className="h-full bg-[#55B8A7] transition-all duration-300"
                style={{ width: `${levelInfo.progressPercent}%` }}
              />
            </div>
          </div>

          <div className="rounded-xl bg-[var(--piu-canvas)] p-3.5 space-y-1.5">
            <div className="flex justify-between text-xs font-bold text-[var(--piu-navy)]">
              <span>Objectiu diari</span>
              <span className="tabular-nums">
                {dailyXp}/{DAILY_XP_GOAL} XP
              </span>
            </div>
            <div className="h-2 rounded-full bg-[var(--piu-border)] overflow-hidden">
              <div
                className="h-full bg-[#F5C84C] transition-all duration-300"
                style={{ width: `${dailyPct}%` }}
              />
            </div>
          </div>

          <div className="rounded-xl bg-[var(--piu-canvas)] p-3.5 flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-bold text-[var(--piu-navy)] flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5 text-[#38BDF8]" />
                Escuts de ratxa ({freezes}/{MAX_STREAK_FREEZES})
              </p>
              <p className="text-[11px] text-[var(--piu-text-muted)]">
                Protegeix la ratxa 1 dia si falles.
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {!dailyClaimed && (
                <button
                  type="button"
                  onClick={() => {
                    onClaimDailyBonus();
                    flashBanner('Bonus diari reclamat! La teva ratxa continua creixent.');
                  }}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#F5C84C] text-[#1E2B3B] text-[11px] font-bold px-2.5 py-1.5 cursor-pointer"
                >
                  <Gift className="w-3.5 h-3.5" />
                  Bonus
                </button>
              )}
              <button
                type="button"
                disabled={freezes >= MAX_STREAK_FREEZES || spendable < STREAK_FREEZE_COST}
                onClick={() => {
                  onBuyStreakFreeze();
                  flashBanner('Has aconseguit un escut protector de ratxa!');
                }}
                className="rounded-lg border border-[var(--piu-border)] bg-[var(--piu-surface)] text-[11px] font-bold px-2.5 py-1.5 disabled:opacity-45 cursor-pointer"
              >
                +{STREAK_FREEZE_COST}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Mascot Gallery + GameMaker image_blend Studio */}
      <section className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-surface)] p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-extrabold text-[var(--piu-navy)]">
                Col·lecció i botiga de mascotes
              </h2>
              <p className="text-xs text-[var(--piu-text-muted)]">
                Desbloqueja amb els teus punts (no perds nivell!). La mascota activa apareix al perfil i escrivint a Estudi IA.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--piu-yellow-soft)] px-3 py-1.5 text-xs font-extrabold text-[var(--piu-navy)] tabular-nums">
              <Coins className="w-4 h-4 text-[#D97706]" />
              {spendable} pts disponibles
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {MASCOT_CATALOG.map((m) => {
              const isUnlocked = unlockedMascots.includes(m.id);
              const isEquipped = (profile.mascotId || 'piu') === m.id;
              const canAfford = spendable >= m.cost;
              return (
                <div
                  key={m.id}
                  className={`rounded-2xl border p-4 flex flex-col justify-between gap-3 transition-all ${
                    isEquipped
                      ? 'border-[#55B8A7] bg-[var(--piu-teal-soft)]/50 ring-1 ring-[#55B8A7]/40'
                      : 'border-[var(--piu-border)] bg-[var(--piu-canvas)]'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-[var(--piu-surface)] border border-[var(--piu-border)] text-[var(--piu-text-muted)]">
                        {m.rarity}
                      </span>
                      {isEquipped ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0F766E] dark:text-[#6EE7B7]">
                          <Check className="w-3.5 h-3.5" />
                          Activa
                        </span>
                      ) : !isUnlocked ? (
                        <Lock className="w-3.5 h-3.5 text-[var(--piu-text-muted)]" />
                      ) : null}
                    </div>
                    <div className="flex justify-center py-2">
                      <MascotAvatar
                        mascotId={m.id}
                        variant={isEquipped ? 'happy' : 'static'}
                        blendColor={isEquipped ? blendColor : '#FFFFFF'}
                        blendStrength={isEquipped ? blendStrength : 0}
                        size={86}
                        floating={isEquipped}
                        className={!isUnlocked ? 'grayscale-[45%] opacity-85' : ''}
                      />
                    </div>
                    <h3 className="text-sm font-extrabold text-[var(--piu-navy)] text-center mt-1">
                      {m.name}
                    </h3>
                    <p className="text-[11px] font-semibold text-[#55B8A7] text-center">
                      {m.specialty}
                    </p>
                    <p className="text-[11px] text-[var(--piu-text-muted)] mt-1.5 leading-snug text-center">
                      {m.description}
                    </p>
                  </div>

                  {isEquipped ? (
                    <button
                      type="button"
                      disabled
                      className="w-full rounded-xl bg-[#55B8A7]/20 text-[#0F766E] dark:text-[#6EE7B7] font-bold text-xs py-2"
                    >
                      Equipada al perfil
                    </button>
                  ) : isUnlocked ? (
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateMascot({
                          mascotId: m.id,
                          mascotName: m.id === 'piu' ? 'Piu' : m.name,
                        });
                        flashBanner(`${m.name} equipada com a foto de perfil i assistent IA!`);
                      }}
                      className="w-full rounded-xl bg-[#26364A] dark:bg-[#F5C84C] text-white dark:text-[#1E2B3B] font-bold text-xs py-2 hover:opacity-95 cursor-pointer"
                    >
                      Equipar
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={!canAfford}
                      onClick={() => {
                        const ok = onUnlockMascot(m.id, m.cost);
                        if (ok) flashBanner(`Has desbloquejat ${m.name}!`);
                      }}
                      className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#F5C84C] text-[#1E2B3B] font-bold text-xs py-2 hover:brightness-95 disabled:opacity-45 cursor-pointer"
                    >
                      <Coins className="w-3.5 h-3.5" />
                      Desbloquejar ({m.cost} pts)
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* GameMaker-style image_blend Color Customizer */}
        <div className="rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-surface)] p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Palette className="w-4 h-4 text-[#F5C84C]" />
            <h2 className="text-base font-extrabold text-[var(--piu-navy)]">
              Color image_blend
            </h2>
          </div>
          <p className="text-xs text-[var(--piu-text-muted)]">
            Tenyeix la teva mascota multiplicant el color com a GameMaker (`image_blend`), mantenint els detalls i el fons transparent.
          </p>

          <div className="flex flex-col items-center rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] py-5">
            <MascotAvatar
              mascotId={profile.mascotId}
              variant="writing"
              blendColor={blendColor}
              blendStrength={blendStrength}
              accessory={profile.mascotAccessory}
              size={112}
            />
            <p className="text-sm font-bold text-[var(--piu-navy)] mt-2">
              {profile.mascotName} · {activeMascotDef.name}
            </p>
            <p className="text-[11px] font-mono text-[var(--piu-text-muted)]">
              {blendColor} · {blendStrength}%
            </p>
          </div>

          <div className="space-y-3">
            <div>
              <label className="text-xs font-semibold text-[var(--piu-text-muted)] block mb-1">
                Nom de la mascota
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
                  onClick={() => {
                    onUpdateMascot({ mascotName: mascotNameDraft.trim() || activeMascotDef.name });
                    flashBanner('Nom de la mascota desat.');
                  }}
                  className="rounded-xl bg-[#26364A] dark:bg-[#F5C84C] text-white dark:text-[#1E2B3B] text-xs font-bold px-3 py-1.5 cursor-pointer"
                >
                  Desa
                </button>
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold text-[var(--piu-text-muted)] mb-1.5">
                Presets de tint
              </p>
              <div className="flex flex-wrap gap-2">
                {IMAGE_BLEND_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => onUpdateMascot({ mascotBlendColor: preset.hex })}
                    aria-label={preset.label}
                    title={preset.label}
                    className={`w-7 h-7 rounded-full border-2 cursor-pointer transition-transform ${
                      blendColor === preset.hex.toUpperCase()
                        ? 'border-[#26364A] dark:border-white scale-110'
                        : 'border-[var(--piu-border)]'
                    }`}
                    style={{ backgroundColor: preset.hex }}
                  />
                ))}
                <label
                  className="w-7 h-7 rounded-full border-2 border-dashed border-[var(--piu-navy)]/50 overflow-hidden cursor-pointer flex items-center justify-center"
                  title="Tria qualsevol color personalitzat"
                >
                  <input
                    type="color"
                    value={blendColor}
                    onChange={(e) =>
                      onUpdateMascot({ mascotBlendColor: e.target.value.toUpperCase() })
                    }
                    className="w-10 h-10 -m-1 cursor-pointer border-0 bg-transparent"
                  />
                </label>
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs font-semibold text-[var(--piu-text-muted)] mb-1">
                <span>Intensitat del tint</span>
                <span className="tabular-nums font-mono">{blendStrength}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={blendStrength}
                onChange={(e) =>
                  onUpdateMascot({ mascotBlendStrength: Number(e.target.value) })
                }
                className="w-full accent-[#55B8A7] cursor-pointer"
              />
            </div>

            <div>
              <p className="text-xs font-semibold text-[var(--piu-text-muted)] mb-1.5">Accessori</p>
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
              Tria una assignatura i posa&apos;t a prova per sumar punts amb el multiplicador x
              {multiplier.toFixed(2).replace(/\.00$/, '.0')}.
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
        {/* Shareable Challenges + Active Objectives */}
        <div className="xl:col-span-2 space-y-6">
          {/* Functional Shareable Challenges */}
          <section className="rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-surface)] p-5 sm:p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-extrabold text-[var(--piu-navy)] flex items-center gap-2">
                  <Swords className="w-5 h-5 text-[#D97706]" />
                  Reptes compartibles (Web i App Android)
                </h2>
                <p className="text-xs text-[var(--piu-text-muted)] mt-0.5">
                  Crea un duel real, copia l&apos;enllaç o envia&apos;l per correu/xat perquè el teu rival competeixi des del mòbil o l&apos;ordinador.
                </p>
              </div>
              <Link2 className="w-5 h-5 text-[#55B8A7] shrink-0" />
            </div>

            {!duel ? (
              <div className="space-y-3 rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] p-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    value={challengeTitle}
                    onChange={(e) => setChallengeTitle(e.target.value)}
                    placeholder="Títol (ex. Duel de Polinomis)"
                    className="rounded-xl border border-[var(--piu-border)] bg-[var(--piu-surface)] px-3 py-2 text-sm"
                  />
                  <input
                    type="email"
                    value={challengeOpponentEmail}
                    onChange={(e) => setChallengeOpponentEmail(e.target.value)}
                    placeholder="Correu del rival (opcional)"
                    className="rounded-xl border border-[var(--piu-border)] bg-[var(--piu-surface)] px-3 py-2 text-sm"
                  />
                  <select
                    value={challengeSubjectId}
                    onChange={(e) => setChallengeSubjectId(e.target.value)}
                    className="rounded-xl border border-[var(--piu-border)] bg-[var(--piu-surface)] px-3 py-2 text-sm"
                  >
                    {subjects.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                  <select
                    value={challengeQuestionCount}
                    onChange={(e) => setChallengeQuestionCount(Number(e.target.value) as 3 | 5)}
                    className="rounded-xl border border-[var(--piu-border)] bg-[var(--piu-surface)] px-3 py-2 text-sm"
                  >
                    <option value={3}>3 preguntes ràpides</option>
                    <option value={5}>5 preguntes completes</option>
                  </select>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void createAndStartShareableChallenge()}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#F5C84C] text-[#1E2B3B] font-bold text-sm px-5 py-2.5 hover:brightness-95 cursor-pointer"
                  >
                    <Swords className="w-4 h-4" />
                    Crea i comença el repte
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4 rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] p-4">
                <div className="grid grid-cols-2 gap-4 text-xs">
                  <div className="flex items-center gap-2.5">
                    <MascotAvatar
                      mascotId={profile.mascotId}
                      blendColor={blendColor}
                      size={40}
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex justify-between font-bold text-[var(--piu-navy)] mb-1 tabular-nums">
                        <span className="truncate">Tu</span>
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
                  </div>
                  <div className="flex items-center gap-2.5">
                    <MascotAvatar
                      mascotId={duel.friendMascotId || 'gatia'}
                      blendColor={duel.friendBlendColor || '#FFFFFF'}
                      size={40}
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex justify-between font-bold text-[var(--piu-navy)] mb-1 tabular-nums">
                        <span className="truncate">{duel.friendName}</span>
                        <span>
                          {duel.friendCorrect}/{duel.questions.length}
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-[var(--piu-border)] overflow-hidden">
                        <div
                          className="h-full bg-[#55B8A7] transition-all duration-300"
                          style={{
                            width: `${(duel.friendAnswered / duel.questions.length) * 100}%`,
                          }}
                        />
                      </div>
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
                  <div className="text-center space-y-3 py-2">
                    {duelOutcome ? (
                      <>
                        <p className="text-lg font-extrabold text-[var(--piu-navy)] flex items-center justify-center gap-2">
                          {duelOutcome.winner === 'me' && (
                            <Crown className="w-5 h-5 text-[#F5C84C]" />
                          )}
                          {duelOutcome.winner === 'me'
                            ? 'Has guanyat el repte!'
                            : duelOutcome.winner === 'friend'
                              ? `${duel.friendName} ha guanyat aquesta vegada`
                              : 'Empat absolut!'}
                        </p>
                        <p className="text-xs text-[var(--piu-text-muted)]">{duelOutcome.reason}</p>
                      </>
                    ) : (
                      <>
                        <p className="text-lg font-extrabold text-[var(--piu-navy)]">
                          Puntuació registrada: {duel.myCorrect}/{duel.questions.length} en{' '}
                          {duel.myDoneTimeSec}s!
                        </p>
                        <p className="text-xs text-[var(--piu-text-muted)]">
                          Comparteix l&apos;enllaç perquè el teu rival intenti superar-te a la web o a l&apos;app Android.
                        </p>
                      </>
                    )}

                    {activeChallengeObj && (
                      <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => void copyShareUrl(activeChallengeObj)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-[#F5C84C] text-[#1E2B3B] text-xs font-bold px-4 py-2 cursor-pointer"
                        >
                          {copiedId === activeChallengeObj.id ? (
                            <Check className="w-3.5 h-3.5" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          {copiedId === activeChallengeObj.id ? 'Copiat!' : 'Copia enllaç del repte'}
                        </button>
                        <button
                          type="button"
                          onClick={() => void nativeShareChallenge(activeChallengeObj)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--piu-border)] bg-[var(--piu-surface)] text-xs font-bold px-3.5 py-2 cursor-pointer"
                        >
                          <Share2 className="w-3.5 h-3.5" />
                          Compartir
                        </button>
                        {onSendChallengeInChat && (
                          <button
                            type="button"
                            onClick={() =>
                              onSendChallengeInChat(
                                activeChallengeObj,
                                buildChallengeShareUrl(
                                  window.location.origin + window.location.pathname,
                                  activeChallengeObj,
                                ),
                                activeChallengeObj.opponentEmail,
                              )
                            }
                            className="inline-flex items-center gap-1.5 rounded-xl bg-[#26364A] text-white text-xs font-bold px-3.5 py-2 cursor-pointer"
                          >
                            <Send className="w-3.5 h-3.5" />
                            Envia per xat
                          </button>
                        )}
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setDuel(null);
                        setActiveChallengeObj(null);
                      }}
                      className="rounded-xl border border-[var(--piu-border)] text-xs font-semibold px-4 py-2 cursor-pointer"
                    >
                      Tornar als reptes
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* List of Created / Shared Challenges */}
            {sharedChallenges.length > 0 && (
              <div className="space-y-2 pt-2">
                <p className="text-xs font-bold text-[var(--piu-navy)]">
                  Els teus reptes creats ({sharedChallenges.length})
                </p>
                <div className="space-y-2 max-h-64 overflow-y-auto piu-scroll">
                  {sharedChallenges.map((ch) => (
                    <div
                      key={ch.id}
                      className="rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] p-3 flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-[var(--piu-navy)] truncate">{ch.title}</p>
                        <p className="text-[11px] text-[var(--piu-text-muted)]">
                          {ch.subjectName} · {ch.questions.length} preguntes ·{' '}
                          {ch.creatorScore !== null
                            ? `Tu: ${ch.creatorScore}/${ch.questions.length} (${ch.creatorTimeSec}s)`
                            : 'Pendent'}
                          {ch.opponentScore !== undefined && ch.opponentScore !== null
                            ? ` vs ${ch.opponentName || 'Rival'}: ${ch.opponentScore}/${ch.questions.length}`
                            : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => void copyShareUrl(ch)}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#F5C84C] text-[#1E2B3B] font-bold px-2.5 py-1.5 cursor-pointer"
                        >
                          {copiedId === ch.id ? (
                            <Check className="w-3.5 h-3.5" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          Enllaç
                        </button>
                        {onSendChallengeInChat && (
                          <button
                            type="button"
                            onClick={() =>
                              onSendChallengeInChat(
                                ch,
                                buildChallengeShareUrl(window.location.origin + window.location.pathname, ch),
                                ch.opponentEmail,
                              )
                            }
                            className="inline-flex items-center gap-1 rounded-lg bg-[#26364A] text-white font-bold px-2.5 py-1.5 cursor-pointer"
                          >
                            <Send className="w-3 h-3" />
                            Xat
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* Active Objectives */}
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
                      <p className="text-xs text-[var(--piu-text-muted)] mt-0.5">
                        {ch.description}
                      </p>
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
        </div>

        {/* Right Column: Recent XP Feed + Achievements */}
        <div className="space-y-6">
          <section className="rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-surface)] p-5 space-y-3">
            <h2 className="text-base font-bold text-[var(--piu-navy)] flex items-center gap-2">
              <Zap className="w-4 h-4 text-[#F5C84C]" />
              Últims punts guanyats
            </h2>
            {profile.xpHistory && profile.xpHistory.length > 0 ? (
              <div className="space-y-2 max-h-56 overflow-y-auto piu-scroll">
                {profile.xpHistory.slice(0, 8).map((entry) => (
                  <div
                    key={entry.id}
                    className="flex items-center justify-between gap-2 rounded-xl bg-[var(--piu-canvas)] px-3 py-2 text-xs"
                  >
                    <span className="text-[var(--piu-navy)] font-medium truncate">
                      {entry.label}
                    </span>
                    <span className="font-mono font-extrabold text-[#55B8A7] shrink-0 tabular-nums">
                      +{entry.amount}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[var(--piu-text-muted)]">
                Completa tasques, xats o reptes per veure aquí el teu historial de punts!
              </p>
            )}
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
