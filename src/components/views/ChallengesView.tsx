import { useEffect, useMemo, useState } from 'react';
import {
  Award,
  Check,
  CheckCircle2,
  Coins,
  Copy,
  Crown,
  Flame,
  HelpCircle,
  Link2,
  Loader2,
  Lock,
  Medal,
  Palette,
  PenLine,
  Send,
  Share2,
  Shield,
  Sparkles,
  Swords,
  Trophy,
  UserX,
  Users,
  Zap,
} from 'lucide-react';
import {
  IMAGE_BLEND_PRESETS,
  MASCOT_CATALOG,
  getMascotDef,
} from '../../data/mascots';
import { OPEN_CHALLENGE_PROMPTS } from '../../data/seedData';
import type {
  AchievementItem,
  ChallengeItem,
  ChallengeParticipantResult,
  FriendDuelState,
  MascotAccessory,
  MascotId,
  MascotTint,
  OpenChallengeGradeResult,
  PublicRankingEntry,
  QuizQuestion,
  ShareableChallenge,
  SubjectData,
  UserProfile,
} from '../../types/piu';
import { calculateLevelInfo, resolveDuelWinner } from '../../utils/academicLogic';
import {
  COLOR_UNLOCK_COST,
  DAILY_XP_GOAL,
  MAX_STREAK_FREEZES,
  STREAK_FREEZE_COST,
  buildChallengeShareUrl,
  getEffectiveSpendablePoints,
  getPurchasedBlendColors,
  getStreakMultiplier,
  getTodayKey,
  getUnlockedMascots,
  scoreMultiplayerDuelPoints,
} from '../../utils/gamification';
import { MascotAvatar } from '../MascotAvatar';

type ChallengesSubtab = 'reptes' | 'ranquing' | 'botiga';

interface ChallengesViewProps {
  profile: UserProfile;
  languageName?: string;
  subjects: SubjectData[];
  challenges: ChallengeItem[];
  achievements: AchievementItem[];
  sharedChallenges: ShareableChallenge[];
  rankingEntries: PublicRankingEntry[];
  focusLockActive?: boolean;
  pendingInvitedChallenge?: ShareableChallenge | null;
  preselectedFriend?: string | null;
  onClaimChallenge: (id: string) => void;
  onBuyStreakFreeze: () => void;
  onUnlockMascot: (mascotId: Exclude<MascotId, 'none'>, cost: number) => boolean;
  onUnlockBlendColor: (hex: string) => { ok: boolean; alreadyOwned: boolean };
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
  onPointsDelta: (delta: number, label: string) => void;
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

function getParticipantsList(ch: ShareableChallenge): ChallengeParticipantResult[] {
  const map = new Map<string, ChallengeParticipantResult>();
  if (Array.isArray(ch.participants)) {
    for (const p of ch.participants) {
      const key = (p.email || p.name || '').trim().toLowerCase();
      if (key) map.set(key, p);
    }
  }
  if (ch.creatorScore !== null && ch.creatorScore !== undefined) {
    const key = (ch.creatorEmail || ch.creatorName || 'creator').trim().toLowerCase();
    if (!map.has(key)) {
      map.set(key, {
        email: ch.creatorEmail || '',
        name: ch.creatorName || 'Creador',
        mascotId: ch.creatorMascotId || 'none',
        mascotBlendColor: ch.creatorBlendColor || '#FFFFFF',
        score: ch.creatorScore,
        timeSec: ch.creatorTimeSec || 0,
        finishedAt: ch.createdAt,
      });
    }
  }
  if (ch.opponentScore !== null && ch.opponentScore !== undefined) {
    const key = (ch.opponentEmail || ch.opponentName || 'opponent').trim().toLowerCase();
    if (!map.has(key)) {
      map.set(key, {
        email: ch.opponentEmail || '',
        name: ch.opponentName || 'Rival',
        mascotId: ch.opponentMascotId || 'none',
        mascotBlendColor: ch.opponentBlendColor || '#FFFFFF',
        score: ch.opponentScore,
        timeSec: ch.opponentTimeSec || 0,
        finishedAt: ch.createdAt,
      });
    }
  }
  return Array.from(map.values()).sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.timeSec - b.timeSec;
  });
}

function evaluateParticipantSettlement(
  participants: ChallengeParticipantResult[],
  myEmail: string,
  myName: string,
): { pointsDelta: number; summaryText: string } | null {
  if (participants.length < 2) return null;
  const sorted = [...participants].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.timeSec - b.timeSec;
  });
  const topScore = sorted[0].score;
  const topTime = sorted[0].timeSec;
  const tiedFirst = sorted.filter((p) => p.score === topScore && p.timeSec === topTime);
  const isTieForFirst = tiedFirst.length > 1;
  const cleanEmail = myEmail.trim().toLowerCase();
  const cleanName = myName.trim().toLowerCase();
  const isMe = (p: ChallengeParticipantResult) =>
    (cleanEmail && p.email.trim().toLowerCase() === cleanEmail) ||
    (!cleanEmail && p.name.trim().toLowerCase() === cleanName);

  const meInTop = tiedFirst.some(isMe);
  const isWinner = !isTieForFirst && isMe(sorted[0]);
  const delta = scoreMultiplayerDuelPoints({
    participantCount: participants.length,
    isWinner,
    isTieForFirst: isTieForFirst && meInTop,
  });

  if (isTieForFirst && meInTop) {
    return {
      pointsDelta: delta,
      summaryText: `Empat al 1r lloc entre ${participants.length} participants (+${delta} pts)`,
    };
  }
  if (isWinner) {
    return {
      pointsDelta: delta,
      summaryText: `Victòria al duel de ${participants.length} jugadors (+${delta} pts)`,
    };
  }
  return {
    pointsDelta: delta,
    summaryText: `Duel finalitzat (${participants.length} jugadors, ${delta} pts)`,
  };
}

export function ChallengesView({
  profile,
  languageName = 'català (Catalunya)',
  subjects,
  challenges,
  achievements,
  sharedChallenges,
  rankingEntries,
  focusLockActive = false,
  pendingInvitedChallenge,
  preselectedFriend,
  onClaimChallenge,
  onBuyStreakFreeze,
  onUnlockMascot,
  onUnlockBlendColor,
  onUpdateMascot,
  onLaunchDailyQuiz,
  onPointsDelta,
  onSaveSharedChallenge,
  onSendChallengeInChat,
  onDismissInvitedChallenge,
}: ChallengesViewProps) {
  const [subtab, setSubtab] = useState<ChallengesSubtab>('reptes');
  const [dailyBusy, setDailyBusy] = useState(false);
  const [dailyError, setDailyError] = useState('');
  const subjectsWithQuiz = useMemo(() => subjects.filter((s) => s.quiz.length > 0), [subjects]);
  const [dailySubjectId, setDailySubjectId] = useState(
    subjectsWithQuiz[0]?.id || subjects[0]?.id || 'matematiques',
  );
  const [mascotNameDraft, setMascotNameDraft] = useState(profile.mascotName);
  const [feedbackBanner, setFeedbackBanner] = useState('');
  const [customHexDraft, setCustomHexDraft] = useState(
    (profile.mascotBlendColor || '#FFFFFF').toUpperCase(),
  );

  // Open AI-graded Challenge State
  const [selectedPromptId, setSelectedPromptId] = useState(OPEN_CHALLENGE_PROMPTS[0]?.id || '');
  const [showPromptHint, setShowPromptHint] = useState(false);
  const [openAnswer, setOpenAnswer] = useState('');
  const [openBusy, setOpenBusy] = useState(false);
  const [openError, setOpenError] = useState('');
  const [openResult, setOpenResult] = useState<OpenChallengeGradeResult | null>(null);

  // Custom Shareable Challenge Creator
  const [challengeTitle, setChallengeTitle] = useState('');
  const [challengeSubjectId, setChallengeSubjectId] = useState(
    subjectsWithQuiz[0]?.id || subjects[0]?.id || 'matematiques',
  );
  const [challengeOpponentEmail, setChallengeOpponentEmail] = useState('');
  const [challengeQuestionCount, setChallengeQuestionCount] = useState<3 | 5>(5);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Active Duel / Shareable Challenge Runner
  const [duel, setDuel] = useState<FriendDuelState | null>(null);
  const [duelPicked, setDuelPicked] = useState<number | null>(null);
  const [activeChallengeObj, setActiveChallengeObj] = useState<ShareableChallenge | null>(null);

  const unlockedMascots = getUnlockedMascots(profile);
  const ownedBlendColors = getPurchasedBlendColors(profile);
  const spendable = getEffectiveSpendablePoints(profile);
  const multiplier = getStreakMultiplier(profile.streak);
  const todayKey = getTodayKey();
  const dailyXp = profile.dailyXpDate === todayKey ? profile.dailyXp || 0 : 0;
  const dailyPct = Math.min(100, Math.round((dailyXp / DAILY_XP_GOAL) * 100));
  const freezes = Math.max(0, profile.streakFreezes || 0);
  const levelInfo = calculateLevelInfo(profile.points);
  const activeMascotDef = getMascotDef(profile.mascotId);
  const activeMascotLabel = activeMascotDef?.name || 'Sense mascota';
  const blendColor = (profile.mascotBlendColor || '#FFFFFF').toUpperCase();
  const blendStrength =
    typeof profile.mascotBlendStrength === 'number' ? profile.mascotBlendStrength : 85;

  const selectedOpenPrompt =
    OPEN_CHALLENGE_PROMPTS.find((p) => p.id === selectedPromptId) || OPEN_CHALLENGE_PROMPTS[0];

  useEffect(() => {
    setMascotNameDraft(profile.mascotName);
  }, [profile.mascotName]);

  useEffect(() => {
    setCustomHexDraft((profile.mascotBlendColor || '#FFFFFF').toUpperCase());
  }, [profile.mascotBlendColor]);

  useEffect(() => {
    if (pendingInvitedChallenge || preselectedFriend) {
      setSubtab('reptes');
    }
    if (preselectedFriend) {
      if (preselectedFriend.includes('@')) {
        setChallengeOpponentEmail(preselectedFriend);
      } else {
        setChallengeTitle(`Repte contra ${preselectedFriend}`);
      }
    }
  }, [pendingInvitedChallenge, preselectedFriend]);

  // Sorted Live Leaderboard (reflecting current user live stats)
  const sortedRanking = useMemo(() => {
    const myEmailLower = (profile.email || '').trim().toLowerCase();
    const map = new Map<string, PublicRankingEntry>();
    for (const entry of rankingEntries) {
      const key = (entry.email || entry.uid || entry.displayName).trim().toLowerCase();
      map.set(key, entry);
    }
    if (myEmailLower) {
      const existing = map.get(myEmailLower);
      map.set(myEmailLower, {
        uid: existing?.uid || `local_${myEmailLower}`,
        email: myEmailLower,
        displayName: profile.fullName || existing?.displayName || 'Tu',
        school: profile.school || existing?.school || 'Institut',
        course: profile.course || existing?.course || "4t d'ESO",
        mascotId: profile.mascotId || 'none',
        mascotBlendColor: blendColor,
        streak: profile.streak || 0,
        points: profile.points || 0,
      });
    }
    return Array.from(map.values()).sort((a, b) => {
      if (b.points !== a.points) return b.points - a.points;
      if (b.streak !== a.streak) return b.streak - a.streak;
      return a.displayName.localeCompare(b.displayName);
    });
  }, [rankingEntries, profile, blendColor]);

  const myRankPosition = useMemo(() => {
    const myEmailLower = (profile.email || '').trim().toLowerCase();
    const idx = sortedRanking.findIndex(
      (r) => (r.email || '').trim().toLowerCase() === myEmailLower,
    );
    return idx >= 0 ? idx + 1 : null;
  }, [sortedRanking, profile.email]);

  const flashBanner = (msg: string) => {
    setFeedbackBanner(msg);
    window.setTimeout(() => setFeedbackBanner((curr) => (curr === msg ? '' : curr)), 3800);
  };

  const handleDailyQuiz = async () => {
    setDailyBusy(true);
    setDailyError('');
    const subj = subjects.find((s) => s.id === dailySubjectId) || subjectsWithQuiz[0] || subjects[0];
    if (!subj) {
      setDailyBusy(false);
      setDailyError('Activa almenys una assignatura per generar el repte diari.');
      return;
    }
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
      setDailyError("No s'ha pogut connectar amb el servidor. Prova un test local!");
    } finally {
      setDailyBusy(false);
    }
  };

  const handleGradeOpenChallenge = async () => {
    if (!selectedOpenPrompt || !openAnswer.trim()) return;
    setOpenBusy(true);
    setOpenError('');
    const subj = subjects.find((s) => s.id === selectedOpenPrompt.subjectId);
    try {
      const resp = await fetch('/api/ai/grade-challenge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          promptTitle: selectedOpenPrompt.title,
          promptQuestion: selectedOpenPrompt.question,
          studentAnswer: openAnswer.trim(),
          subject: subj?.name || selectedOpenPrompt.subjectId,
          course: profile.course,
          language: languageName,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setOpenError(data.error || "No s'ha pogut corregir el repte ara mateix.");
        return;
      }
      const grade: OpenChallengeGradeResult = {
        promptId: selectedOpenPrompt.id,
        score0to10: Number(data.score0to10) || 0,
        passed: Boolean(data.passed),
        pointsDelta: Number(data.pointsDelta) || 0,
        feedback: String(data.feedback || ''),
        gradedAt: new Date().toISOString(),
      };
      setOpenResult(grade);
      onPointsDelta(
        grade.pointsDelta,
        `Repte escrit (${grade.score0to10}/10): ${selectedOpenPrompt.title}`,
      );
      flashBanner(
        grade.pointsDelta >= 0
          ? `Nota: ${grade.score0to10}/10 · Has sumat +${grade.pointsDelta} pts!`
          : `Nota: ${grade.score0to10}/10 · Aquest cop resta ${Math.abs(grade.pointsDelta)} pts.`,
      );
    } catch {
      setOpenError("Error de connexió en corregir el repte.");
    } finally {
      setOpenBusy(false);
    }
  };

  const createAndStartShareableChallenge = async () => {
    const subj =
      subjectsWithQuiz.find((s) => s.id === challengeSubjectId) || subjectsWithQuiz[0];
    if (!subj || subj.quiz.length === 0) {
      flashBanner('Aquesta assignatura no té preguntes de test encara.');
      return;
    }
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
      creatorMascotId: profile.mascotId || 'none',
      creatorBlendColor: blendColor,
      creatorScore: null,
      creatorTimeSec: null,
      participants: [],
      settled: false,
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
      friendMascotId: 'none',
      friendBlendColor: '#FFFFFF',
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
    flashBanner('Repte creat! Completa’l i comparteix l’enllaç amb els teus companys.');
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
      friendMascotId: (isCreator ? ch.opponentMascotId : ch.creatorMascotId) || 'none',
      friendBlendColor: (isCreator ? ch.opponentBlendColor : ch.creatorBlendColor) || '#FFFFFF',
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

        if (isDone && activeChallengeObj) {
          const myEmail = (profile.email || '').trim().toLowerCase();
          const myFirstName = profile.fullName.split(' ')[0] || 'Estudiant';
          const isCreator =
            !activeChallengeObj.creatorEmail ||
            activeChallengeObj.creatorEmail.toLowerCase() === myEmail;

          const myResult: ChallengeParticipantResult = {
            email: myEmail,
            name: myFirstName,
            mascotId: profile.mascotId || 'none',
            mascotBlendColor: blendColor,
            score: nextMyCorrect,
            timeSec: elapsed,
            finishedAt: new Date().toISOString(),
          };

          const existingParticipants = getParticipantsList(activeChallengeObj).filter(
            (p) =>
              !(
                (myEmail && p.email.trim().toLowerCase() === myEmail) ||
                (!myEmail && p.name.trim().toLowerCase() === myFirstName.toLowerCase())
              ),
          );
          const mergedParticipants = [...existingParticipants, myResult];
          const settlement =
            !activeChallengeObj.settled && mergedParticipants.length >= 2
              ? evaluateParticipantSettlement(mergedParticipants, myEmail, myFirstName)
              : null;

          if (settlement) {
            onPointsDelta(settlement.pointsDelta, settlement.summaryText);
            flashBanner(settlement.summaryText);
          }

          const updated: ShareableChallenge = {
            ...activeChallengeObj,
            creatorScore: isCreator ? nextMyCorrect : activeChallengeObj.creatorScore,
            creatorTimeSec: isCreator ? elapsed : activeChallengeObj.creatorTimeSec,
            creatorMascotId: isCreator
              ? profile.mascotId || 'none'
              : activeChallengeObj.creatorMascotId,
            creatorBlendColor: isCreator ? blendColor : activeChallengeObj.creatorBlendColor,
            opponentName: !isCreator ? myFirstName : activeChallengeObj.opponentName,
            opponentEmail: !isCreator ? myEmail : activeChallengeObj.opponentEmail,
            opponentMascotId: !isCreator
              ? profile.mascotId || 'none'
              : activeChallengeObj.opponentMascotId,
            opponentBlendColor: !isCreator ? blendColor : activeChallengeObj.opponentBlendColor,
            opponentScore: !isCreator ? nextMyCorrect : activeChallengeObj.opponentScore,
            opponentTimeSec: !isCreator ? elapsed : activeChallengeObj.opponentTimeSec,
            participants: mergedParticipants,
            settled: Boolean(activeChallengeObj.settled || settlement),
            status: mergedParticipants.length >= 2 ? 'completed' : activeChallengeObj.status,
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

  const settleListedChallenge = async (ch: ShareableChallenge) => {
    if (ch.settled) return;
    const participants = getParticipantsList(ch);
    const settlement = evaluateParticipantSettlement(
      participants,
      profile.email || '',
      profile.fullName.split(' ')[0] || 'Estudiant',
    );
    if (!settlement) {
      flashBanner('Cal que com a mínim 2 jugadors completin el repte.');
      return;
    }
    onPointsDelta(settlement.pointsDelta, settlement.summaryText);
    const updated: ShareableChallenge = { ...ch, settled: true, status: 'completed' };
    await onSaveSharedChallenge(updated);
    flashBanner(settlement.summaryText);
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

  const handleTryUnlockColor = (hexRaw: string) => {
    const hex = hexRaw.trim().toUpperCase();
    if (focusLockActive) {
      flashBanner('Mode estudi actiu: acaba la sessió abans de fer compres a la botiga.');
      return;
    }
    const res = onUnlockBlendColor(hex);
    if (!res.ok) {
      flashBanner(`Et falten punts! Cada color nou costa ${COLOR_UNLOCK_COST} pts.`);
      return;
    }
    if (res.alreadyOwned) {
      flashBanner(`Color ${hex} aplicat.`);
    } else {
      flashBanner(`Color ${hex} desbloquejat per ${COLOR_UNLOCK_COST} pts!`);
    }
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

  const activeParticipants = activeChallengeObj ? getParticipantsList(activeChallengeObj) : [];
  const customHexNormalized = customHexDraft.trim().toUpperCase();
  const isCustomHexOwned = ownedBlendColors.includes(customHexNormalized);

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
              mascotId={pendingInvitedChallenge.creatorMascotId || 'none'}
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
              onClick={() => {
                setSubtab('reptes');
                playInvitedChallenge(pendingInvitedChallenge);
              }}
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

      {/* Hero Header + Points / Streak / Level Bar */}
      <section className="rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-surface)] p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            <MascotAvatar
              mascotId={profile.mascotId || 'none'}
              variant={duelOutcome?.winner === 'me' ? 'celebrating' : 'happy'}
              tint={profile.mascotTint}
              blendColor={blendColor}
              blendStrength={blendStrength}
              accessory={profile.mascotAccessory}
              size={82}
              floating={(profile.mascotId || 'none') !== 'none'}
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
                {myRankPosition && (
                  <span className="inline-flex items-center gap-1 rounded-md bg-[var(--piu-teal-soft)] px-2 py-0.5 text-[11px] font-extrabold text-[#0F766E] dark:text-[#6EE7B7]">
                    <Medal className="w-3 h-3" />
                    #{myRankPosition} al rànquing
                  </span>
                )}
              </p>
              <h1 className="text-2xl font-extrabold text-[var(--piu-navy)] mt-0.5">
                {profile.mascotId && profile.mascotId !== 'none'
                  ? `Reptes, rànquing i ${profile.mascotName}`
                  : 'Reptes, rànquing i botiga'}
              </h1>
              <p className="text-sm text-[var(--piu-text-muted)] mt-0.5">
                Guanya punts amb tests, apunts, sessions d’estudi i duels; escala al rànquing i desbloqueja mascotes.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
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
                Punts rànquing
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
              <span>Punts d’avui</span>
              <span className="tabular-nums">
                {dailyXp}/{DAILY_XP_GOAL} pts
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
                Salva 1 dia si falles la sessió ({STREAK_FREEZE_COST} pts).
              </p>
            </div>
            <button
              type="button"
              disabled={focusLockActive || freezes >= MAX_STREAK_FREEZES || spendable < STREAK_FREEZE_COST}
              onClick={() => {
                onBuyStreakFreeze();
                flashBanner('Has aconseguit un escut protector de ratxa!');
              }}
              className="rounded-lg border border-[var(--piu-border)] bg-[var(--piu-surface)] text-[11px] font-bold px-3 py-1.5 disabled:opacity-45 cursor-pointer shrink-0"
            >
              +{STREAK_FREEZE_COST} pts
            </button>
          </div>
        </div>

        {/* Subtab Switcher */}
        <div className="flex flex-wrap gap-2 pt-1">
          <button
            type="button"
            onClick={() => setSubtab('reptes')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-extrabold cursor-pointer transition-colors ${
              subtab === 'reptes'
                ? 'bg-[#26364A] text-white dark:bg-[#F5C84C] dark:text-[#1E2B3B]'
                : 'border border-[var(--piu-border)] bg-[var(--piu-canvas)] text-[var(--piu-text-muted)]'
            }`}
          >
            <Swords className="w-4 h-4" />
            Reptes i Duels
          </button>
          <button
            type="button"
            onClick={() => setSubtab('ranquing')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-extrabold cursor-pointer transition-colors ${
              subtab === 'ranquing'
                ? 'bg-[#26364A] text-white dark:bg-[#F5C84C] dark:text-[#1E2B3B]'
                : 'border border-[var(--piu-border)] bg-[var(--piu-canvas)] text-[var(--piu-text-muted)]'
            }`}
          >
            <Trophy className="w-4 h-4" />
            Rànquing ({sortedRanking.length})
          </button>
          <button
            type="button"
            onClick={() => setSubtab('botiga')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-extrabold cursor-pointer transition-colors ${
              subtab === 'botiga'
                ? 'bg-[#26364A] text-white dark:bg-[#F5C84C] dark:text-[#1E2B3B]'
                : 'border border-[var(--piu-border)] bg-[var(--piu-canvas)] text-[var(--piu-text-muted)]'
            }`}
          >
            <Palette className="w-4 h-4" />
            Botiga i Mascotes
          </button>
        </div>
      </section>

      {/* SUBTAB: RÀNQUING */}
      {subtab === 'ranquing' && (
        <section className="rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-surface)] p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-extrabold text-[var(--piu-navy)] flex items-center gap-2">
                <Trophy className="w-5 h-5 text-[#F5C84C]" />
                Rànquing general de PiuApunts
              </h2>
              <p className="text-xs text-[var(--piu-text-muted)]">
                Classificació en directe sincronitzada al núvol amb la mascota, ratxa i punts de cada compte.
              </p>
            </div>
            <span className="text-xs font-bold text-[#55B8A7]">
              {sortedRanking.length} estudiants
            </span>
          </div>

          <div className="space-y-2.5">
            {sortedRanking.map((entry, idx) => {
              const isMe =
                (entry.email || '').trim().toLowerCase() === (profile.email || '').trim().toLowerCase();
              const rankNum = idx + 1;
              return (
                <div
                  key={entry.uid || entry.email || idx}
                  className={`rounded-2xl border p-3.5 sm:px-4 flex items-center justify-between gap-3 ${
                    isMe
                      ? 'border-[#55B8A7] bg-[var(--piu-teal-soft)]/50'
                      : 'border-[var(--piu-border)] bg-[var(--piu-canvas)]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-8 h-8 rounded-xl flex items-center justify-center text-xs font-extrabold shrink-0 tabular-nums ${
                        rankNum === 1
                          ? 'bg-[#F5C84C] text-[#1E2B3B]'
                          : rankNum === 2
                            ? 'bg-slate-200 dark:bg-slate-700 text-[var(--piu-navy)]'
                            : rankNum === 3
                              ? 'bg-amber-200/80 dark:bg-amber-900/50 text-[var(--piu-navy)]'
                              : 'bg-[var(--piu-surface)] border border-[var(--piu-border)] text-[var(--piu-text-muted)]'
                      }`}
                    >
                      #{rankNum}
                    </span>
                    <MascotAvatar
                      mascotId={entry.mascotId || 'none'}
                      blendColor={entry.mascotBlendColor || '#FFFFFF'}
                      size={44}
                      roundedClassName="rounded-full"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-extrabold text-[var(--piu-navy)] truncate flex items-center gap-1.5">
                        <span className="truncate">{entry.displayName}</span>
                        {isMe && (
                          <span className="rounded-md bg-[#26364A] text-white dark:bg-[#F5C84C] dark:text-[#1E2B3B] px-1.5 py-0.5 text-[10px] font-bold">
                            Tu
                          </span>
                        )}
                      </p>
                      <p className="text-[11px] text-[var(--piu-text-muted)] truncate">
                        {entry.school} · {entry.course}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <div className="text-right hidden sm:block">
                      <p className="text-[10px] text-[var(--piu-text-muted)]">Ratxa</p>
                      <p className="text-xs font-bold text-[var(--piu-navy)] flex items-center justify-end gap-1 tabular-nums">
                        <Flame className="w-3.5 h-3.5 text-[#D97706]" />
                        {entry.streak}d
                      </p>
                    </div>
                    <div className="rounded-xl bg-[var(--piu-surface)] border border-[var(--piu-border)] px-3 py-1.5 text-right min-w-[78px]">
                      <p className="text-sm font-extrabold text-[var(--piu-navy)] tabular-nums">
                        {entry.points}
                      </p>
                      <p className="text-[10px] text-[var(--piu-text-muted)]">punts</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* SUBTAB: BOTIGA I MASCOTES */}
      {subtab === 'botiga' && (
        <div className="space-y-5">
          {focusLockActive && (
            <div className="rounded-2xl border border-[#D97706]/50 bg-[var(--piu-yellow-soft)] px-4 py-3 text-xs font-bold text-[#92400E] dark:text-[#F5C84C] flex items-center gap-2">
              <Lock className="w-4 h-4 shrink-0" />
              <span>
                Sessió d’estudi en marxa: la botiga està bloquejada fins que acabis el temporitzador.
              </span>
            </div>
          )}

          <section className="grid grid-cols-1 xl:grid-cols-3 gap-6">
            <div className="xl:col-span-2 rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-surface)] p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-lg font-extrabold text-[var(--piu-navy)]">
                    Botiga de mascotes
                  </h2>
                  <p className="text-xs text-[var(--piu-text-muted)]">
                    Comences sense mascota. Desbloqueja-les amb punts (no perds posició al rànquing!).
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--piu-yellow-soft)] px-3 py-1.5 text-xs font-extrabold text-[var(--piu-navy)] tabular-nums">
                  <Coins className="w-4 h-4 text-[#D97706]" />
                  {spendable} pts disponibles
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {/* No Mascot Card */}
                <div
                  className={`rounded-2xl border p-4 flex flex-col justify-between gap-3 transition-all ${
                    (profile.mascotId || 'none') === 'none'
                      ? 'border-[#55B8A7] bg-[var(--piu-teal-soft)]/50 ring-1 ring-[#55B8A7]/40'
                      : 'border-[var(--piu-border)] bg-[var(--piu-canvas)]'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[11px] font-bold text-[var(--piu-text-muted)]">
                        Predeterminat
                      </span>
                      {(profile.mascotId || 'none') === 'none' && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0F766E] dark:text-[#6EE7B7]">
                          <Check className="w-3.5 h-3.5" />
                          Activa
                        </span>
                      )}
                    </div>
                    <div className="flex justify-center py-2">
                      <MascotAvatar mascotId="none" size={86} roundedClassName="rounded-full" />
                    </div>
                    <h3 className="text-sm font-extrabold text-[var(--piu-navy)] text-center mt-1">
                      Sense mascota
                    </h3>
                    <p className="text-[11px] text-[var(--piu-text-muted)] mt-1.5 leading-snug text-center">
                      Perfil neutre clàssic i respostes directes a la IA sense frase inicial.
                    </p>
                  </div>
                  {(profile.mascotId || 'none') === 'none' ? (
                    <button
                      type="button"
                      disabled
                      className="w-full rounded-xl bg-[#55B8A7]/20 text-[#0F766E] dark:text-[#6EE7B7] font-bold text-xs py-2"
                    >
                      Activa al perfil
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={focusLockActive}
                      onClick={() => {
                        onUpdateMascot({ mascotId: 'none', mascotName: 'Sense mascota' });
                        flashBanner('Has tret la mascota del perfil.');
                      }}
                      className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--piu-border)] bg-[var(--piu-surface)] text-xs font-bold py-2 disabled:opacity-45 cursor-pointer"
                    >
                      <UserX className="w-3.5 h-3.5" />
                      Desequipa
                    </button>
                  )}
                </div>

                {/* Catalog Mascots in Exact Order: PiuSavi (100), Borradog (500), Waka Paint (750), PlumaGrafica (1000), GATIA (5000) */}
                {MASCOT_CATALOG.map((m) => {
                  const isUnlocked = unlockedMascots.includes(m.id);
                  const isEquipped = profile.mascotId === m.id;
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
                          <span className="text-[11px] font-bold text-[#D97706] tabular-nums">
                            {isUnlocked ? 'Desbloquejada' : `${m.cost} pts`}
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
                          disabled={focusLockActive}
                          onClick={() => {
                            onUpdateMascot({
                              mascotId: m.id,
                              mascotName: m.name,
                            });
                            flashBanner(`${m.name} equipada al perfil i a Estudi IA!`);
                          }}
                          className="w-full rounded-xl bg-[#26364A] dark:bg-[#F5C84C] text-white dark:text-[#1E2B3B] font-bold text-xs py-2 hover:opacity-95 disabled:opacity-45 cursor-pointer"
                        >
                          Equipar
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={focusLockActive || !canAfford}
                          onClick={() => {
                            const ok = onUnlockMascot(m.id, m.cost);
                            if (ok) flashBanner(`Has desbloquejat ${m.name}!`);
                          }}
                          className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#F5C84C] text-[#1E2B3B] font-bold text-xs py-2 hover:brightness-95 disabled:opacity-45 cursor-pointer"
                        >
                          <Coins className="w-3.5 h-3.5" />
                          Compra ({m.cost} pts)
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* GameMaker-style image_blend Color Customizer (Paid 100 pts per new color) */}
            <div className="rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-surface)] p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Palette className="w-4 h-4 text-[#F5C84C]" />
                  <h2 className="text-base font-extrabold text-[var(--piu-navy)]">
                    Color image_blend
                  </h2>
                </div>
                <span className="text-[11px] font-bold text-[#D97706]">
                  {COLOR_UNLOCK_COST} pts / color
                </span>
              </div>
              <p className="text-xs text-[var(--piu-text-muted)]">
                L’original (`#FFFFFF`) és gratis. Cada color nou costa {COLOR_UNLOCK_COST} pts i queda desbloquejat per sempre.
              </p>

              <div className="flex flex-col items-center rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] py-5">
                <MascotAvatar
                  mascotId={profile.mascotId || 'none'}
                  variant="writing"
                  blendColor={blendColor}
                  blendStrength={blendStrength}
                  accessory={profile.mascotAccessory}
                  size={108}
                />
                <p className="text-sm font-bold text-[var(--piu-navy)] mt-2">
                  {profile.mascotName} · {activeMascotLabel}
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
                      disabled={focusLockActive}
                      onChange={(e) => setMascotNameDraft(e.target.value)}
                      className="flex-1 rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] px-3 py-1.5 text-sm"
                    />
                    <button
                      type="button"
                      disabled={focusLockActive}
                      onClick={() => {
                        onUpdateMascot({ mascotName: mascotNameDraft.trim() || activeMascotLabel });
                        flashBanner('Nom de la mascota desat.');
                      }}
                      className="rounded-xl bg-[#26364A] dark:bg-[#F5C84C] text-white dark:text-[#1E2B3B] text-xs font-bold px-3 py-1.5 disabled:opacity-45 cursor-pointer"
                    >
                      Desa
                    </button>
                  </div>
                </div>

                <div>
                  <p className="text-xs font-semibold text-[var(--piu-text-muted)] mb-1.5">
                    Presets de tint (#FFFFFF gratis, la resta {COLOR_UNLOCK_COST} pts)
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {IMAGE_BLEND_PRESETS.map((preset) => {
                      const hex = preset.hex.toUpperCase();
                      const isOwned = ownedBlendColors.includes(hex);
                      const isSelected = blendColor === hex;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          disabled={focusLockActive}
                          onClick={() => handleTryUnlockColor(hex)}
                          aria-label={`${preset.label} (${isOwned ? 'Desbloquejat' : `${COLOR_UNLOCK_COST} pts`})`}
                          title={`${preset.label} · ${isOwned ? 'Desbloquejat' : `${COLOR_UNLOCK_COST} pts`}`}
                          className={`relative w-8 h-8 rounded-full border-2 cursor-pointer transition-transform disabled:opacity-45 ${
                            isSelected
                              ? 'border-[#26364A] dark:border-white scale-110'
                              : 'border-[var(--piu-border)]'
                          }`}
                          style={{ backgroundColor: preset.hex }}
                        >
                          {!isOwned && (
                            <span className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-[#26364A] text-white flex items-center justify-center">
                              <Lock className="w-2.5 h-2.5" />
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Explicit Custom Color Picker with Buy/Apply button so dragging never double-charges */}
                <div className="rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] p-2.5 flex items-center gap-2.5">
                  <input
                    type="color"
                    value={customHexDraft}
                    disabled={focusLockActive}
                    onChange={(e) => setCustomHexDraft(e.target.value.toUpperCase())}
                    className="w-9 h-9 rounded-lg cursor-pointer border-0 bg-transparent shrink-0"
                    title="Tria un color personalitzat"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-mono font-bold text-[var(--piu-navy)]">
                      {customHexNormalized}
                    </p>
                    <p className="text-[10px] text-[var(--piu-text-muted)]">
                      {isCustomHexOwned ? 'Color ja desbloquejat' : `Color nou: ${COLOR_UNLOCK_COST} pts`}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={
                      focusLockActive || (!isCustomHexOwned && spendable < COLOR_UNLOCK_COST)
                    }
                    onClick={() => handleTryUnlockColor(customHexNormalized)}
                    className="rounded-lg bg-[#F5C84C] text-[#1E2B3B] text-[11px] font-bold px-2.5 py-1.5 disabled:opacity-45 cursor-pointer shrink-0"
                  >
                    {isCustomHexOwned ? 'Aplica' : `Desbloqueja (${COLOR_UNLOCK_COST})`}
                  </button>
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
                    disabled={focusLockActive}
                    onChange={(e) =>
                      onUpdateMascot({ mascotBlendStrength: Number(e.target.value) })
                    }
                    className="w-full accent-[#55B8A7] cursor-pointer"
                  />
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
                        disabled={focusLockActive}
                        onClick={() => onUpdateMascot({ mascotAccessory: acc.id })}
                        className={`rounded-lg border px-2.5 py-1 text-xs font-semibold cursor-pointer disabled:opacity-45 ${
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
        </div>
      )}

      {/* SUBTAB: REPTES I DUELS */}
      {subtab === 'reptes' && (
        <div className="space-y-6">
          {/* Daily AI Quiz Banner */}
          <section className="rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-yellow-soft)] p-5 sm:p-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#92400E] dark:text-[#F5C84C]">
                  Repte diari tipus test (5 preguntes)
                </p>
                <h2 className="text-lg font-extrabold text-[var(--piu-navy)] mt-0.5">
                  100% encerts: +40 pts · Aprovat (≥50%): +20 pts · Suspes: -20 pts
                </h2>
                <p className="text-xs text-[var(--piu-text-muted)] mt-1">
                  Generat a mida per a {profile.course}.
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
                  Genera repte d&apos;avui
                </button>
              </div>
            </div>
            {dailyError && (
              <div className="mt-3 rounded-xl bg-[var(--piu-surface)] border border-red-300 dark:border-red-900 px-4 py-2.5 text-xs text-red-700 dark:text-red-300 flex flex-wrap items-center justify-between gap-2">
                <span>{dailyError}</span>
                {subjectsWithQuiz.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      const subj =
                        subjectsWithQuiz.find((s) => s.id === dailySubjectId) || subjectsWithQuiz[0];
                      onLaunchDailyQuiz({
                        title: `Test de pràctica: ${subj.shortName}`,
                        subjectId: subj.id,
                        subjectName: subj.name,
                        topic: 'Pràctica diària',
                        questions: subj.quiz,
                      });
                    }}
                    className="font-bold underline cursor-pointer"
                  >
                    Fes el test de pràctica
                  </button>
                )}
              </div>
            )}
          </section>

          <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
            <div className="xl:col-span-2 space-y-6">
              {/* Open AI-Graded Written Challenge */}
              {selectedOpenPrompt && (
                <section className="rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-surface)] p-5 sm:p-6 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 className="text-lg font-extrabold text-[var(--piu-navy)] flex items-center gap-2">
                        <PenLine className="w-5 h-5 text-[#55B8A7]" />
                        Repte escrit corregit per IA (0 a 10)
                      </h2>
                      <p className="text-xs text-[var(--piu-text-muted)] mt-0.5">
                        Aprovat (5 a 10): +20 a +40 pts · Suspès (&lt;5): -5 a -20 pts.
                      </p>
                    </div>
                    <select
                      value={selectedOpenPrompt.id}
                      onChange={(e) => {
                        setSelectedPromptId(e.target.value);
                        setOpenResult(null);
                        setOpenError('');
                      }}
                      className="rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] px-3 py-1.5 text-xs font-semibold"
                    >
                      {OPEN_CHALLENGE_PROMPTS.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.title}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] p-4 space-y-3">
                    <p className="text-sm font-bold text-[var(--piu-navy)]">
                      {selectedOpenPrompt.question}
                    </p>
                    <div>
                      <button
                        type="button"
                        onClick={() => setShowPromptHint((v) => !v)}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-[#55B8A7] cursor-pointer"
                      >
                        <HelpCircle className="w-3.5 h-3.5" />
                        {showPromptHint ? 'Amaga pista' : 'Mostra pista'}
                      </button>
                      {showPromptHint && (
                        <p className="mt-1 text-xs text-[var(--piu-text-muted)]">
                          {selectedOpenPrompt.hint}
                        </p>
                      )}
                    </div>
                    <textarea
                      rows={3}
                      value={openAnswer}
                      onChange={(e) => setOpenAnswer(e.target.value)}
                      placeholder="Escriu aquí la teva resposta explicada..."
                      className="w-full rounded-xl border border-[var(--piu-border)] bg-[var(--piu-surface)] px-3.5 py-2.5 text-sm"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        disabled={openBusy || openAnswer.trim().length < 3}
                        onClick={() => void handleGradeOpenChallenge()}
                        className="inline-flex items-center gap-2 rounded-xl bg-[#26364A] dark:bg-[#F5C84C] text-white dark:text-[#1E2B3B] font-bold text-xs px-4 py-2.5 disabled:opacity-45 cursor-pointer"
                      >
                        {openBusy ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Sparkles className="w-4 h-4" />
                        )}
                        Envia i corregeix amb IA
                      </button>
                      {openError && <span className="text-xs text-red-500 font-semibold">{openError}</span>}
                    </div>

                    {openResult && (
                      <div
                        className={`rounded-xl border p-3.5 space-y-1.5 text-xs ${
                          openResult.passed
                            ? 'border-[#55B8A7]/50 bg-[var(--piu-teal-soft)]/50'
                            : 'border-red-300 dark:border-red-900 bg-red-50/70 dark:bg-red-950/30'
                        }`}
                      >
                        <div className="flex items-center justify-between font-extrabold text-[var(--piu-navy)]">
                          <span>
                            Nota: {openResult.score0to10}/10 ·{' '}
                            {openResult.passed ? 'Superat' : 'Cal repassar'}
                          </span>
                          <span
                            className={`tabular-nums ${
                              openResult.pointsDelta >= 0 ? 'text-[#0F766E] dark:text-[#6EE7B7]' : 'text-red-600'
                            }`}
                          >
                            {openResult.pointsDelta >= 0
                              ? `+${openResult.pointsDelta}`
                              : openResult.pointsDelta}{' '}
                            pts
                          </span>
                        </div>
                        <p className="text-[var(--piu-text-muted)] leading-relaxed">
                          {openResult.feedback}
                        </p>
                      </div>
                    )}
                  </div>
                </section>
              )}

              {/* Functional Shareable Multiplayer Challenges */}
              <section className="rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-surface)] p-5 sm:p-6 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-extrabold text-[var(--piu-navy)] flex items-center gap-2">
                      <Swords className="w-5 h-5 text-[#D97706]" />
                      Duels compartibles (Web i App Android)
                    </h2>
                    <p className="text-xs text-[var(--piu-text-muted)] mt-0.5">
                      Guanyador: +20 pts (o +10 pts per jugador si sou més de 2) · Empat: +10 · Derrota: -10 pts.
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
                        {subjectsWithQuiz.map((s) => (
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
                    <button
                      type="button"
                      disabled={subjectsWithQuiz.length === 0}
                      onClick={() => void createAndStartShareableChallenge()}
                      className="inline-flex items-center gap-2 rounded-xl bg-[#F5C84C] text-[#1E2B3B] font-bold text-sm px-5 py-2.5 hover:brightness-95 disabled:opacity-45 cursor-pointer"
                    >
                      <Swords className="w-4 h-4" />
                      Crea i comença el repte
                    </button>
                  </div>
                ) : (
                  <div className="space-y-4 rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] p-4">
                    <div className="grid grid-cols-2 gap-4 text-xs">
                      <div className="flex items-center gap-2.5">
                        <MascotAvatar
                          mascotId={profile.mascotId || 'none'}
                          blendColor={blendColor}
                          size={40}
                          roundedClassName="rounded-full"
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
                          mascotId={duel.friendMascotId || 'none'}
                          blendColor={duel.friendBlendColor || '#FFFFFF'}
                          size={40}
                          roundedClassName="rounded-full"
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
                              {duel.myDoneTimeSec}s
                            </p>
                            <p className="text-xs text-[var(--piu-text-muted)]">
                              Comparteix l&apos;enllaç! Els punts s’assignen quan hi participin com a mínim 2 persones.
                            </p>
                          </>
                        )}

                        {activeParticipants.length > 0 && (
                          <div className="rounded-xl border border-[var(--piu-border)] bg-[var(--piu-surface)] p-3 text-left space-y-1.5">
                            <p className="text-[11px] font-bold text-[var(--piu-navy)] flex items-center gap-1.5">
                              <Users className="w-3.5 h-3.5 text-[#55B8A7]" />
                              Classificació del repte ({activeParticipants.length})
                            </p>
                            {activeParticipants.map((p, i) => (
                              <div
                                key={`${p.email}-${i}`}
                                className="flex items-center justify-between text-xs py-1 border-b last:border-b-0 border-[var(--piu-border)]"
                              >
                                <span className="font-semibold text-[var(--piu-navy)]">
                                  #{i + 1} {p.name}
                                </span>
                                <span className="font-mono text-[var(--piu-text-muted)] tabular-nums">
                                  {p.score}/{duel.questions.length} · {p.timeSec}s
                                </span>
                              </div>
                            ))}
                          </div>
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
                              {copiedId === activeChallengeObj.id
                                ? 'Copiat!'
                                : 'Copia enllaç del repte'}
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

                {sharedChallenges.length > 0 && (
                  <div className="space-y-2 pt-2">
                    <p className="text-xs font-bold text-[var(--piu-navy)]">
                      Els teus reptes compartits ({sharedChallenges.length})
                    </p>
                    <div className="space-y-2 max-h-64 overflow-y-auto piu-scroll">
                      {sharedChallenges.map((ch) => {
                        const participants = getParticipantsList(ch);
                        const canSettle = !ch.settled && participants.length >= 2;
                        return (
                          <div
                            key={ch.id}
                            className="rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] p-3 flex flex-wrap items-center justify-between gap-2 text-xs"
                          >
                            <div className="min-w-0">
                              <p className="font-bold text-[var(--piu-navy)] truncate">{ch.title}</p>
                              <p className="text-[11px] text-[var(--piu-text-muted)]">
                                {ch.subjectName} · {ch.questions.length} preguntes ·{' '}
                                {participants.length > 0
                                  ? participants
                                      .map((p) => `${p.name}: ${p.score}/${ch.questions.length}`)
                                      .join(' · ')
                                  : 'Pendent'}
                              </p>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              {canSettle && (
                                <button
                                  type="button"
                                  onClick={() => void settleListedChallenge(ch)}
                                  className="rounded-lg bg-[#55B8A7] text-white font-bold px-2.5 py-1.5 cursor-pointer"
                                >
                                  Calcula punts
                                </button>
                              )}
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
                                      buildChallengeShareUrl(
                                        window.location.origin + window.location.pathname,
                                        ch,
                                      ),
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
                        );
                      })}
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
                          <h3 className="text-sm font-bold text-[var(--piu-navy)] mt-0.5">
                            {ch.title}
                          </h3>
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

            {/* Right Column: Recent Points Feed + Achievements */}
            <div className="space-y-6">
              <section className="rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-surface)] p-5 space-y-3">
                <h2 className="text-base font-bold text-[var(--piu-navy)] flex items-center gap-2">
                  <Zap className="w-4 h-4 text-[#F5C84C]" />
                  Moviments de punts
                </h2>
                {profile.xpHistory && profile.xpHistory.length > 0 ? (
                  <div className="space-y-2 max-h-60 overflow-y-auto piu-scroll">
                    {profile.xpHistory.slice(0, 10).map((entry) => {
                      const positive = entry.amount >= 0;
                      return (
                        <div
                          key={entry.id}
                          className="flex items-center justify-between gap-2 rounded-xl bg-[var(--piu-canvas)] px-3 py-2 text-xs"
                        >
                          <span className="text-[var(--piu-navy)] font-medium truncate">
                            {entry.label}
                          </span>
                          <span
                            className={`font-mono font-extrabold shrink-0 tabular-nums ${
                              positive ? 'text-[#55B8A7]' : 'text-red-500'
                            }`}
                          >
                            {positive ? `+${entry.amount}` : entry.amount}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-xs text-[var(--piu-text-muted)]">
                    Puja apunts, fes tests o completa sessions d’estudi per sumar punts!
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
      )}
    </div>
  );
}
