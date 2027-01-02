import type {
  MascotId,
  QuizQuestion,
  ShareableChallenge,
  SubjectData,
  UserProfile,
} from '../types/piu';

export const STREAK_FREEZE_COST = 200;
export const COLOR_UNLOCK_COST = 100;
export const NOTE_UPLOAD_POINTS = 10;
export const DAILY_STUDY_STREAK_POINTS = 15;
export const MAX_STREAK_FREEZES = 15;
export const DAILY_XP_GOAL = 120;

export function getTodayKey(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function getStreakMultiplier(streak: number): number {
  const s = Math.max(0, Math.floor(streak));
  if (s >= 14) return 2.0;
  if (s >= 7) return 1.5;
  if (s >= 3) return 1.25;
  return 1.0;
}

export function hasInfinitePoints(profile?: Pick<UserProfile, 'planId'> | null): boolean {
  return profile?.planId === 'gall';
}

export function getEffectiveSpendablePoints(profile: Pick<UserProfile, 'points' | 'spendablePoints'>): number {
  if (typeof profile.spendablePoints === 'number' && Number.isFinite(profile.spendablePoints)) {
    return Math.max(0, Math.floor(profile.spendablePoints));
  }
  return Math.max(0, Math.floor(profile.points || 0));
}

export function formatSpendablePoints(
  profile: Pick<UserProfile, 'points' | 'spendablePoints' | 'planId'>,
): string {
  if (hasInfinitePoints(profile)) return '∞';
  return String(getEffectiveSpendablePoints(profile));
}

export function getUnlockedMascots(profile: Pick<UserProfile, 'unlockedMascots'>): Exclude<MascotId, 'none'>[] {
  const base = Array.isArray(profile.unlockedMascots)
    ? profile.unlockedMascots.filter(
        (id): id is Exclude<MascotId, 'none'> => Boolean(id) && id !== 'none',
      )
    : [];
  return Array.from(new Set(base));
}

export function getPurchasedBlendColors(
  profile: Pick<UserProfile, 'purchasedBlendColors'>,
): string[] {
  const raw = Array.isArray(profile.purchasedBlendColors) ? profile.purchasedBlendColors : [];
  const normalized = raw
    .map((c) => String(c || '').trim().toUpperCase())
    .filter((c) => /^#[0-9A-F]{6}$/.test(c));
  if (!normalized.includes('#FFFFFF')) {
    normalized.unshift('#FFFFFF');
  }
  return Array.from(new Set(normalized));
}

function normalizeHexList(raw: unknown): string[] {
  const list = Array.isArray(raw) ? raw : [];
  const normalized = list
    .map((c) => String(c || '').trim().toUpperCase())
    .filter((c) => /^#[0-9A-F]{6}$/.test(c));
  if (!normalized.includes('#FFFFFF')) {
    normalized.unshift('#FFFFFF');
  }
  return Array.from(new Set(normalized));
}

/**
 * Per-mascot color inventory. `#FFFFFF` (Original) is always free on every mascot.
 * Legacy migration: only if `purchasedColorsByMascot` is completely absent, seed the
 * currently equipped mascot from `profile.purchasedBlendColors` (never sharing across mascots).
 */
export function getPurchasedBlendColorsForMascot(
  profile: Pick<UserProfile, 'purchasedColorsByMascot' | 'purchasedBlendColors' | 'mascotId'>,
  mascotId: Exclude<MascotId, 'none'>,
): string[] {
  const map = profile.purchasedColorsByMascot;
  if (map && typeof map === 'object' && Array.isArray(map[mascotId])) {
    return normalizeHexList(map[mascotId]);
  }
  if (!map && profile.mascotId === mascotId && Array.isArray(profile.purchasedBlendColors)) {
    return normalizeHexList(profile.purchasedBlendColors);
  }
  return ['#FFFFFF'];
}

export function getMascotBlendColor(
  profile: Pick<UserProfile, 'mascotBlendColors' | 'mascotBlendColor' | 'mascotId'>,
  mascotId?: MascotId,
): string {
  if (!mascotId || mascotId === 'none') {
    const fallback = (profile.mascotBlendColor || '#FFFFFF').trim().toUpperCase();
    return /^#[0-9A-F]{6}$/.test(fallback) ? fallback : '#FFFFFF';
  }
  const perMascot = profile.mascotBlendColors?.[mascotId];
  if (perMascot && /^#[0-9A-F]{6}$/.test(perMascot.trim().toUpperCase())) {
    return perMascot.trim().toUpperCase();
  }
  if (profile.mascotId === mascotId && profile.mascotBlendColor) {
    const clean = profile.mascotBlendColor.trim().toUpperCase();
    if (/^#[0-9A-F]{6}$/.test(clean)) return clean;
  }
  return '#FFFFFF';
}

/**
 * Applies an exact signed points delta (+ or -).
 * Total ranking points and spendable balance never drop below 0.
 */
export function applyPointsDelta(
  profile: UserProfile,
  delta: number,
  label: string,
  dateKey: string = getTodayKey(),
): { profile: UserProfile; delta: number } {
  const rounded = Math.round(delta);
  const currentTotal = Math.max(0, Math.floor(profile.points || 0));
  const currentSpendable = getEffectiveSpendablePoints(profile);
  const nextTotal = Math.max(0, currentTotal + rounded);
  const nextSpendable = Math.max(0, currentSpendable + rounded);
  const currentDaily = profile.dailyXpDate === dateKey ? Math.max(0, profile.dailyXp || 0) : 0;

  const entry = {
    id: `xp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    label,
    amount: rounded,
    createdAt: new Date().toISOString(),
  };

  return {
    delta: rounded,
    profile: {
      ...profile,
      points: nextTotal,
      spendablePoints: nextSpendable,
      dailyXp: Math.max(0, currentDaily + rounded),
      dailyXpDate: dateKey,
      xpHistory: [entry, ...(profile.xpHistory || [])].slice(0, 20),
    },
  };
}

export function applyPointsReward(
  profile: UserProfile,
  basePoints: number,
  label: string,
  dateKey: string = getTodayKey(),
): { profile: UserProfile; awarded: number; multiplier: number } {
  const safeBase = Math.max(0, Math.round(basePoints));
  const multiplier = getStreakMultiplier(profile.streak);
  const awarded = Math.max(1, Math.round(safeBase * multiplier));
  const updated = applyPointsDelta(profile, awarded, label, dateKey);
  return {
    awarded,
    multiplier,
    profile: updated.profile,
  };
}

/**
 * Scoring rules for quizzes / tests:
 * - 100% -> +40 pt
 * - >= 50% -> +20 pt
 * - < 50% -> -20 pt
 */
export function scoreTestPoints(correct: number, total: number): number {
  if (total <= 0) return 0;
  const ratio = correct / total;
  if (ratio >= 1) return 40;
  if (ratio >= 0.5) return 20;
  return -20;
}

/**
 * Scoring rules for AI-graded open written challenges (0-10):
 * - 5/10 -> +20 pt, scaling linearly up to 10/10 -> +40 pt
 * - < 5/10 -> subtracts between -5 and -20 pt
 */
export function scoreOpenChallengePoints(score0to10: number): number {
  const score = Math.max(0, Math.min(10, score0to10));
  if (score >= 5) {
    return 20 + Math.round(((score - 5) / 5) * 20);
  }
  return -(5 + Math.round(((5 - score) / 5) * 15));
}

/**
 * Competitive multiplayer challenge scoring:
 * - Tie for 1st: +10 pt
 * - Winner among N >= 2 players: max(20, N * 10) pt (2p -> +20, 3p -> +30, etc.)
 * - Non-winner: -10 pt
 */
export function scoreMultiplayerDuelPoints(params: {
  participantCount: number;
  isWinner: boolean;
  isTieForFirst?: boolean;
}): number {
  const count = Math.max(2, Math.floor(params.participantCount));
  if (params.isTieForFirst) return 10;
  if (params.isWinner) return Math.max(20, count * 10);
  return -10;
}

export function unlockMascotWithPoints(
  profile: UserProfile,
  mascotId: Exclude<MascotId, 'none'>,
  cost: number,
): { ok: boolean; profile: UserProfile; error?: 'already_unlocked' | 'insufficient_points' } {
  const unlocked = getUnlockedMascots(profile);
  if (unlocked.includes(mascotId)) {
    return { ok: false, profile, error: 'already_unlocked' };
  }
  const infinite = hasInfinitePoints(profile);
  const balance = getEffectiveSpendablePoints(profile);
  const safeCost = Math.max(0, Math.floor(cost));
  if (!infinite && balance < safeCost) {
    return { ok: false, profile, error: 'insufficient_points' };
  }
  const nextProfile: UserProfile = {
    ...profile,
    spendablePoints: infinite ? balance : balance - safeCost,
    unlockedMascots: [...unlocked, mascotId],
    mascotId,
  };
  return { ok: true, profile: nextProfile };
}

export function unlockBlendColorWithPoints(
  profile: UserProfile,
  rawHex: string,
  cost: number = COLOR_UNLOCK_COST,
  targetMascotId?: Exclude<MascotId, 'none'>,
): {
  ok: boolean;
  profile: UserProfile;
  alreadyOwned: boolean;
  targetMascotId: Exclude<MascotId, 'none'>;
  error?: 'invalid_color' | 'insufficient_points';
} {
  const resolvedTarget: Exclude<MascotId, 'none'> =
    targetMascotId || (profile.mascotId && profile.mascotId !== 'none' ? profile.mascotId : 'piu');
  const hex = rawHex.trim().toUpperCase();
  if (!/^#[0-9A-F]{6}$/.test(hex)) {
    return { ok: false, profile, alreadyOwned: false, targetMascotId: resolvedTarget, error: 'invalid_color' };
  }

  const ownedForTarget = getPurchasedBlendColorsForMascot(profile, resolvedTarget);
  const existingMap: Partial<Record<Exclude<MascotId, 'none'>, string[]>> = {
    ...(profile.purchasedColorsByMascot || {}),
  };
  // Preserve legacy colors on the currently equipped mascot the first time per-mascot map is initialized
  if (!profile.purchasedColorsByMascot && profile.mascotId && profile.mascotId !== 'none' && Array.isArray(profile.purchasedBlendColors)) {
    existingMap[profile.mascotId] = normalizeHexList(profile.purchasedBlendColors);
  }
  const existingEquippedMap: Partial<Record<Exclude<MascotId, 'none'>, string>> = {
    ...(profile.mascotBlendColors || {}),
  };

  if (ownedForTarget.includes(hex)) {
    const nextMap = { ...existingMap, [resolvedTarget]: ownedForTarget };
    const nextEquippedMap = { ...existingEquippedMap, [resolvedTarget]: hex };
    return {
      ok: true,
      alreadyOwned: true,
      targetMascotId: resolvedTarget,
      profile: {
        ...profile,
        mascotBlendColor: profile.mascotId === resolvedTarget ? hex : profile.mascotBlendColor,
        mascotBlendColors: nextEquippedMap,
        purchasedColorsByMascot: nextMap,
        purchasedBlendColors: getPurchasedBlendColors({
          purchasedBlendColors: [...(profile.purchasedBlendColors || []), hex],
        }),
      },
    };
  }

  const infinite = hasInfinitePoints(profile);
  const balance = getEffectiveSpendablePoints(profile);
  const safeCost = Math.max(0, Math.floor(cost));
  if (!infinite && balance < safeCost) {
    return { ok: false, profile, alreadyOwned: false, targetMascotId: resolvedTarget, error: 'insufficient_points' };
  }
  const nextOwnedForTarget = Array.from(new Set([...ownedForTarget, hex]));
  const nextMap = { ...existingMap, [resolvedTarget]: nextOwnedForTarget };
  const nextEquippedMap = { ...existingEquippedMap, [resolvedTarget]: hex };
  return {
    ok: true,
    alreadyOwned: false,
    targetMascotId: resolvedTarget,
    profile: {
      ...profile,
      spendablePoints: infinite ? balance : balance - safeCost,
      mascotBlendColor: profile.mascotId === resolvedTarget ? hex : profile.mascotBlendColor,
      mascotBlendColors: nextEquippedMap,
      purchasedColorsByMascot: nextMap,
      purchasedBlendColors: getPurchasedBlendColors({
        purchasedBlendColors: [...(profile.purchasedBlendColors || []), hex],
      }),
    },
  };
}

export function buyStreakFreeze(
  profile: UserProfile,
  cost: number = STREAK_FREEZE_COST,
): { ok: boolean; profile: UserProfile; error?: 'max_reached' | 'insufficient_points' } {
  const current = Math.max(0, profile.streakFreezes || 0);
  if (current >= MAX_STREAK_FREEZES) {
    return { ok: false, profile, error: 'max_reached' };
  }
  const infinite = hasInfinitePoints(profile);
  const balance = getEffectiveSpendablePoints(profile);
  if (!infinite && balance < cost) {
    return { ok: false, profile, error: 'insufficient_points' };
  }
  return {
    ok: true,
    profile: {
      ...profile,
      spendablePoints: infinite ? balance : balance - cost,
      streakFreezes: current + 1,
    },
  };
}

function dayDiff(fromDateKey: string, toDateKey: string): number {
  const a = Date.parse(`${fromDateKey}T00:00:00Z`);
  const b = Date.parse(`${toDateKey}T00:00:00Z`);
  if (Number.isNaN(a) || Number.isNaN(b)) return 999;
  return Math.round((b - a) / 86_400_000);
}

/**
 * Progressive streak freeze cost in freeze items:
 * 1st frozen day = 1 freeze, 2nd = 2 freezes, 3rd = 3 freezes, etc.
 */
export function getNextFreezeCostCount(
  profile: Pick<UserProfile, 'streakFreezeDaysUsed'>,
): number {
  return Math.max(0, Math.floor(profile.streakFreezeDaysUsed || 0)) + 1;
}

export function getDailyAccumulatedSec(
  profile: Pick<UserProfile, 'dailyStudyAccumulatedSec' | 'dailyStudyAccumulatedDate'>,
  todayKey: string = getTodayKey(),
): number {
  if (profile.dailyStudyAccumulatedDate !== todayKey) return 0;
  return Math.max(0, Math.floor(profile.dailyStudyAccumulatedSec || 0));
}

export function addDailyStudySeconds(
  profile: UserProfile,
  addedSeconds: number,
  todayKey: string = getTodayKey(),
): UserProfile {
  const safeAdd = Math.max(0, Math.floor(addedSeconds));
  const current = getDailyAccumulatedSec(profile, todayKey);
  return {
    ...profile,
    dailyStudyAccumulatedSec: current + safeAdd,
    dailyStudyAccumulatedDate: todayKey,
  };
}

/**
 * Merges permanent account purchases (mascots & colors) monotonically so
 * cross-device sync never drops an item bought on Web or Android.
 */
export function mergePermanentUnlocks(
  local: UserProfile,
  cloud: Partial<UserProfile>,
): {
  unlockedMascots: MascotId[];
  purchasedBlendColors: string[];
  purchasedColorsByMascot: Partial<Record<Exclude<MascotId, 'none'>, string[]>>;
  mascotBlendColors: Partial<Record<Exclude<MascotId, 'none'>, string>>;
  frozenStreakDates: string[];
  completedStreakDates: string[];
} {
  const unlockedMascots = Array.from(
    new Set([
      ...getUnlockedMascots(local),
      ...(Array.isArray(cloud.unlockedMascots)
        ? cloud.unlockedMascots.filter((id): id is Exclude<MascotId, 'none'> => Boolean(id) && id !== 'none')
        : []),
    ]),
  ) as MascotId[];
  const purchasedBlendColors = getPurchasedBlendColors({
    purchasedBlendColors: [
      ...(local.purchasedBlendColors || []),
      ...(cloud.purchasedBlendColors || []),
    ],
  });
  const mascotKeys: Array<Exclude<MascotId, 'none'>> = [
    'piu',
    'borradog',
    'wakapaint',
    'plumagrafica',
    'gatia',
  ];
  const purchasedColorsByMascot: Partial<Record<Exclude<MascotId, 'none'>, string[]>> = {};
  const mascotBlendColors: Partial<Record<Exclude<MascotId, 'none'>, string>> = {
    ...(local.mascotBlendColors || {}),
    ...(cloud.mascotBlendColors || {}),
  };
  for (const key of mascotKeys) {
    const localList = local.purchasedColorsByMascot?.[key];
    const cloudList = cloud.purchasedColorsByMascot?.[key];
    if (Array.isArray(localList) || Array.isArray(cloudList)) {
      purchasedColorsByMascot[key] = normalizeHexList([
        ...(localList || []),
        ...(cloudList || []),
      ]);
    }
  }
  const frozenStreakDates = Array.from(
    new Set([...(local.frozenStreakDates || []), ...(cloud.frozenStreakDates || [])]),
  ).sort();
  const completedStreakDates = Array.from(
    new Set([...(local.completedStreakDates || []), ...(cloud.completedStreakDates || [])]),
  ).sort();
  return {
    unlockedMascots,
    purchasedBlendColors,
    purchasedColorsByMascot,
    mascotBlendColors,
    frozenStreakDates,
    completedStreakDates,
  };
}

/**
 * Manually freezes today's streak using the progressive freeze count (1, 2, 3...).
 */
export function useManualStreakFreeze(
  profile: UserProfile,
  todayKey: string = getTodayKey(),
): {
  ok: boolean;
  profile: UserProfile;
  consumed: number;
  required: number;
  error?: 'already_completed' | 'already_frozen' | 'not_enough_freezes';
} {
  const completedDates = Array.isArray(profile.completedStreakDates)
    ? Array.from(new Set(profile.completedStreakDates))
    : [];
  const frozenDates = Array.isArray(profile.frozenStreakDates)
    ? Array.from(new Set(profile.frozenStreakDates))
    : [];

  if (completedDates.includes(todayKey) || profile.lastDailyClaimDate === todayKey) {
    return { ok: false, profile, consumed: 0, required: 0, error: 'already_completed' };
  }
  if (frozenDates.includes(todayKey)) {
    return { ok: false, profile, consumed: 0, required: 0, error: 'already_frozen' };
  }

  const required = getNextFreezeCostCount(profile);
  const owned = Math.max(0, Math.floor(profile.streakFreezes || 0));
  if (owned < required) {
    return { ok: false, profile, consumed: 0, required, error: 'not_enough_freezes' };
  }

  const nextFrozen = Array.from(new Set([...frozenDates, todayKey])).sort();
  const nextDaysUsed = Math.max(0, Math.floor(profile.streakFreezeDaysUsed || 0)) + 1;
  return {
    ok: true,
    consumed: required,
    required,
    profile: {
      ...profile,
      streakFreezes: owned - required,
      streakFreezeDaysUsed: nextDaysUsed,
      frozenStreakDates: nextFrozen,
      lastDailyClaimDate: todayKey,
    },
  };
}

/**
 * Completes today's focus study session, sets calendar flame, increments streak, and grants points.
 * Uses progressive streak freeze costs for missed days: 1st frozen day = 1 freeze, 2nd = 2, etc.
 */
export function completeDailyStudyStreak(
  profile: UserProfile,
  todayKey: string = getTodayKey(),
): {
  ok: boolean;
  profile: UserProfile;
  awarded: number;
  usedFreeze: boolean;
  freezesConsumed: number;
  alreadyCompletedToday: boolean;
} {
  const completedDates = Array.isArray(profile.completedStreakDates)
    ? Array.from(new Set(profile.completedStreakDates))
    : [];
  const frozenDates = Array.isArray(profile.frozenStreakDates)
    ? Array.from(new Set(profile.frozenStreakDates))
    : [];

  if (completedDates.includes(todayKey)) {
    return {
      ok: true,
      profile: {
        ...profile,
        dailyStudyAccumulatedSec: 0,
        dailyStudyAccumulatedDate: todayKey,
      },
      awarded: 0,
      usedFreeze: false,
      freezesConsumed: 0,
      alreadyCompletedToday: true,
    };
  }

  let nextStreak = Math.max(0, profile.streak || 0);
  let nextFreezes = Math.max(0, Math.floor(profile.streakFreezes || 0));
  let nextDaysUsed = Math.max(0, Math.floor(profile.streakFreezeDaysUsed || 0));
  let usedFreeze = false;
  let freezesConsumed = 0;
  let nextFrozenDates = [...frozenDates];

  if (profile.lastDailyClaimDate) {
    const gap = dayDiff(profile.lastDailyClaimDate, todayKey);
    if (gap === 0 && frozenDates.includes(todayKey)) {
      nextStreak += 1;
    } else if (gap === 1) {
      nextStreak += 1;
    } else if (gap > 1) {
      const missedDays = gap - 1;
      let needed = 0;
      for (let i = 1; i <= missedDays; i++) {
        needed += nextDaysUsed + i;
      }
      if (nextFreezes >= needed && missedDays <= 5) {
        nextFreezes -= needed;
        freezesConsumed = needed;
        usedFreeze = true;
        nextDaysUsed += missedDays;
        nextStreak += 1;
        const baseMs = Date.parse(`${profile.lastDailyClaimDate}T00:00:00Z`);
        for (let i = 1; i <= missedDays; i++) {
          const d = new Date(baseMs + i * 86_400_000).toISOString().slice(0, 10);
          if (!nextFrozenDates.includes(d)) nextFrozenDates.push(d);
        }
        nextFrozenDates.sort();
      } else {
        nextStreak = 1;
        nextDaysUsed = 0;
      }
    }
  } else {
    nextStreak = Math.max(1, nextStreak + 1);
  }

  const nextDates = Array.from(new Set([...completedDates, todayKey])).sort();
  const baseProfile: UserProfile = {
    ...profile,
    streak: nextStreak,
    streakFreezes: nextFreezes,
    streakFreezeDaysUsed: nextDaysUsed,
    frozenStreakDates: nextFrozenDates,
    lastDailyClaimDate: todayKey,
    completedStreakDates: nextDates,
    dailyStudyAccumulatedSec: 0,
    dailyStudyAccumulatedDate: todayKey,
  };
  const updated = applyPointsDelta(
    baseProfile,
    DAILY_STUDY_STREAK_POINTS,
    `Sessió d'estudi completada (${profile.dailyStudyMinutes || 25} min)`,
    todayKey,
  );

  return {
    ok: true,
    profile: updated.profile,
    awarded: DAILY_STUDY_STREAK_POINTS,
    usedFreeze,
    freezesConsumed,
    alreadyCompletedToday: false,
  };
}

export function makeEmailChatId(emailA: string, emailB: string): string {
  const clean = (e: string) =>
    e
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '_');
  const pair = [clean(emailA), clean(emailB)].sort();
  return `dm_${pair[0]}__${pair[1]}`.slice(0, 120);
}

function toBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(b64: string): string {
  const padded = b64.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function encodeShareableChallenge(ch: ShareableChallenge): string {
  const compact = {
    i: ch.id,
    t: ch.title.slice(0, 80),
    s: ch.subjectId,
    sn: ch.subjectName,
    tp: ch.topic.slice(0, 80),
    cn: ch.creatorName.slice(0, 60),
    ce: ch.creatorEmail.slice(0, 100),
    cm: ch.creatorMascotId,
    cb: ch.creatorBlendColor,
    cs: ch.creatorScore,
    ct: ch.creatorTimeSec,
    q: ch.questions.slice(0, 8).map((q: QuizQuestion) => ({
      q: q.question,
      o: q.options.slice(0, 4),
      a: q.correctIndex,
      e: q.explanation.slice(0, 200),
      c: q.concept.slice(0, 60),
    })),
  };
  return toBase64Url(JSON.stringify(compact));
}

export function decodeShareableChallenge(token: string): ShareableChallenge | null {
  try {
    const raw = JSON.parse(fromBase64Url(token)) as {
      i?: string;
      t?: string;
      s?: string;
      sn?: string;
      tp?: string;
      cn?: string;
      ce?: string;
      cm?: MascotId;
      cb?: string;
      cs?: number | null;
      ct?: number | null;
      q?: Array<{ q: string; o: string[]; a: number; e?: string; c?: string }>;
    };
    if (!raw || !raw.i || !Array.isArray(raw.q) || raw.q.length === 0) return null;
    return {
      id: String(raw.i),
      title: String(raw.t || 'Repte de PiuApunts'),
      subjectId: String(raw.s || 'matematiques'),
      subjectName: String(raw.sn || 'Matemàtiques'),
      topic: String(raw.tp || 'General'),
      creatorName: String(raw.cn || 'Estudiant'),
      creatorEmail: String(raw.ce || ''),
      creatorMascotId: (raw.cm || 'none') as MascotId,
      creatorBlendColor: String(raw.cb || '#FFFFFF'),
      creatorScore: typeof raw.cs === 'number' ? raw.cs : null,
      creatorTimeSec: typeof raw.ct === 'number' ? raw.ct : null,
      participants:
        typeof raw.cs === 'number'
          ? [
              {
                email: String(raw.ce || ''),
                name: String(raw.cn || 'Estudiant'),
                mascotId: (raw.cm || 'none') as MascotId,
                mascotBlendColor: String(raw.cb || '#FFFFFF'),
                score: raw.cs,
                timeSec: raw.ct || 0,
                finishedAt: new Date().toISOString(),
              },
            ]
          : [],
      questions: raw.q.map((item, idx) => ({
        id: `shq-${idx}`,
        question: String(item.q || ''),
        options: Array.isArray(item.o) ? item.o.map(String).slice(0, 4) : [],
        correctIndex:
          typeof item.a === 'number' ? Math.max(0, Math.min(3, Math.floor(item.a))) : 0,
        explanation: String(item.e || ''),
        concept: String(item.c || 'Concepte'),
      })),
      createdAt: new Date().toISOString(),
      status: 'open',
      isCloudSynced: false,
    };
  } catch {
    return null;
  }
}

export function buildChallengeShareUrl(
  baseUrl: string,
  challenge: ShareableChallenge,
): string {
  const url = new URL(baseUrl);
  url.search = '';
  url.searchParams.set('challenge', challenge.id);
  url.hash = `chdata=${encodeShareableChallenge(challenge)}`;
  return url.toString();
}

export function detectSubjectAndTopicHeuristic(
  fileName: string,
  textHint: string,
  subjects: SubjectData[],
  fallbackSubjectId: string,
): { subjectId: string; topic: string } {
  const hay = `${fileName} ${textHint}`.toLowerCase();
  const keywordMap: Array<{ id: string; words: string[] }> = [
    { id: 'matematiques', words: ['polinomi', 'equaci', 'matem', 'ruffini', 'funci', 'geometr', 'trigonometr', 'derivad', 'integral', 'algebra', 'calcul'] },
    { id: 'catala', words: ['catal', 'accent', 'pronom', 'modernisme', 'noucentisme', 'literatura', 'dièresi', 'diacrit'] },
    { id: 'castella', words: ['castell', 'sintaxi', 'oración', 'generación', 'complemento', 'literatura española', 'texto argumentativo'] },
    { id: 'angles', words: ['english', 'angl', 'grammar', 'conditional', 'passive', 'writing', 'vocabulary', 'verb', 'tense'] },
    { id: 'socials', words: ['històr', 'histor', 'revolució', 'industrial', 'guerra', 'geograf', 'socials', 'segle', 'ods', 'economia'] },
    { id: 'biologia', words: ['adn', 'dna', 'genètic', 'mendel', 'cèl·lul', 'biolog', 'geolog', 'ecosistem', 'mitosi', 'evoluc'] },
    { id: 'tecnologia', words: ['ohm', 'circuit', 'led', 'resist', 'tecnolog', 'arduino', 'robot', 'programac', 'electron'] },
    { id: 'fisica-quimica', words: ['física', 'fisica', 'químic', 'quimic', 'àtom', 'atom', 'newton', 'força', 'energia', 'mol', 'velocit'] },
    { id: 'frances', words: ['français', 'francès', 'être', 'avoir', 'passé composé'] },
    { id: 'musica', words: ['música', 'musica', 'compàs', 'solfeig', 'mozart', 'barroc'] },
  ];

  let matchedId = fallbackSubjectId;
  let bestHits = 0;
  for (const entry of keywordMap) {
    const hits = entry.words.reduce((sum, w) => sum + (hay.includes(w) ? 1 : 0), 0);
    if (hits > bestHits && subjects.some((s) => s.id === entry.id)) {
      bestHits = hits;
      matchedId = entry.id;
    }
  }

  const subj = subjects.find((s) => s.id === matchedId) || subjects[0];
  let matchedTopic = subj?.topics[0]?.title || 'General';
  if (subj) {
    let bestTopicHits = 0;
    for (const topic of subj.topics) {
      const tokens = topic.title
        .toLowerCase()
        .split(/[^a-zà-ü0-9]+/)
        .filter((w) => w.length >= 4);
      const hits = tokens.reduce((sum, tk) => sum + (hay.includes(tk) ? 1 : 0), 0);
      if (hits > bestTopicHits) {
        bestTopicHits = hits;
        matchedTopic = topic.title;
      }
    }
  }
  return { subjectId: subj?.id || fallbackSubjectId, topic: matchedTopic };
}

export function applyImageBlendToRgb(
  r: number,
  g: number,
  b: number,
  blendR: number,
  blendG: number,
  blendB: number,
  strength: number,
): [number, number, number] {
  const s = Math.max(0, Math.min(1, strength));
  const effR = (blendR * s + 255 * (1 - s)) / 255;
  const effG = (blendG * s + 255 * (1 - s)) / 255;
  const effB = (blendB * s + 255 * (1 - s)) / 255;
  return [
    Math.round(Math.max(0, Math.min(255, r * effR))),
    Math.round(Math.max(0, Math.min(255, g * effG))),
    Math.round(Math.max(0, Math.min(255, b * effB))),
  ];
}
