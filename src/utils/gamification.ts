import type {
  MascotId,
  QuizQuestion,
  ShareableChallenge,
  SubjectData,
  UserProfile,
} from '../types/piu';

export const STREAK_FREEZE_COST = 120;
export const MAX_STREAK_FREEZES = 3;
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

export function getEffectiveSpendablePoints(profile: Pick<UserProfile, 'points' | 'spendablePoints'>): number {
  if (typeof profile.spendablePoints === 'number' && Number.isFinite(profile.spendablePoints)) {
    return Math.max(0, Math.floor(profile.spendablePoints));
  }
  return Math.max(0, Math.floor(profile.points || 0));
}

export function getUnlockedMascots(profile: Pick<UserProfile, 'unlockedMascots'>): MascotId[] {
  const base: MascotId[] = Array.isArray(profile.unlockedMascots)
    ? profile.unlockedMascots.filter(Boolean)
    : ['piu'];
  if (!base.includes('piu')) base.unshift('piu');
  return Array.from(new Set(base));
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
  const currentSpendable = getEffectiveSpendablePoints(profile);
  const currentDaily = profile.dailyXpDate === dateKey ? Math.max(0, profile.dailyXp || 0) : 0;
  const entry = {
    id: `xp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    label,
    amount: awarded,
    createdAt: new Date().toISOString(),
  };

  return {
    awarded,
    multiplier,
    profile: {
      ...profile,
      points: Math.max(0, (profile.points || 0) + awarded),
      spendablePoints: currentSpendable + awarded,
      dailyXp: currentDaily + awarded,
      dailyXpDate: dateKey,
      xpHistory: [entry, ...(profile.xpHistory || [])].slice(0, 15),
    },
  };
}

export function unlockMascotWithPoints(
  profile: UserProfile,
  mascotId: MascotId,
  cost: number,
): { ok: boolean; profile: UserProfile; error?: 'already_unlocked' | 'insufficient_points' } {
  const unlocked = getUnlockedMascots(profile);
  if (unlocked.includes(mascotId)) {
    return { ok: false, profile, error: 'already_unlocked' };
  }
  const balance = getEffectiveSpendablePoints(profile);
  const safeCost = Math.max(0, Math.floor(cost));
  if (balance < safeCost) {
    return { ok: false, profile, error: 'insufficient_points' };
  }
  return {
    ok: true,
    profile: {
      ...profile,
      spendablePoints: balance - safeCost,
      unlockedMascots: [...unlocked, mascotId],
      mascotId,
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
  const balance = getEffectiveSpendablePoints(profile);
  if (balance < cost) {
    return { ok: false, profile, error: 'insufficient_points' };
  }
  return {
    ok: true,
    profile: {
      ...profile,
      spendablePoints: balance - cost,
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

export function claimDailyBonus(
  profile: UserProfile,
  todayKey: string = getTodayKey(),
): {
  ok: boolean;
  profile: UserProfile;
  awarded: number;
  usedFreeze: boolean;
  error?: 'already_claimed';
} {
  if (profile.lastDailyClaimDate === todayKey) {
    return { ok: false, profile, awarded: 0, usedFreeze: false, error: 'already_claimed' };
  }
  let nextStreak = Math.max(1, profile.streak || 0);
  let nextFreezes = Math.max(0, profile.streakFreezes || 0);
  let usedFreeze = false;

  if (profile.lastDailyClaimDate) {
    const gap = dayDiff(profile.lastDailyClaimDate, todayKey);
    if (gap === 1) {
      nextStreak += 1;
    } else if (gap === 2 && nextFreezes > 0) {
      nextFreezes -= 1;
      nextStreak += 1;
      usedFreeze = true;
    } else if (gap > 1) {
      nextStreak = 1;
    }
  } else {
    nextStreak = Math.max(1, nextStreak + 1);
  }

  // Every 7-day milestone grants a bonus streak freeze shield (up to max)
  if (nextStreak > 0 && nextStreak % 7 === 0 && nextFreezes < MAX_STREAK_FREEZES) {
    nextFreezes += 1;
  }

  const baseBonus = 25 + Math.min(25, Math.floor(nextStreak / 3) * 5);
  const updatedBase: UserProfile = {
    ...profile,
    streak: nextStreak,
    streakFreezes: nextFreezes,
    lastDailyClaimDate: todayKey,
  };
  const rewarded = applyPointsReward(updatedBase, baseBonus, 'Bonus diari de ratxa', todayKey);

  return {
    ok: true,
    profile: rewarded.profile,
    awarded: rewarded.awarded,
    usedFreeze,
  };
}

/**
 * Deterministic email-based chat ID matching Firestore chats/{chatId} style.
 * Normalizes emails so `A@x.com` + `B@x.com` always maps to the same thread.
 */
export function makeEmailChatId(emailA: string, emailB: string): string {
  const clean = (e: string) =>
    e
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '_');
  const pair = [clean(emailA), clean(emailB)].sort();
  return `dm_${pair[0]}__${pair[1]}`.slice(0, 120);
}

/**
 * Safe compact URL encoding/decoding for shareable challenges so invite links work
 * seamlessly across Web AND offline/demo accounts as well as Firestore.
 */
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
      creatorMascotId: (raw.cm || 'piu') as MascotId,
      creatorBlendColor: String(raw.cb || '#FFFFFF'),
      creatorScore: typeof raw.cs === 'number' ? raw.cs : null,
      creatorTimeSec: typeof raw.ct === 'number' ? raw.ct : null,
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

/**
 * Classifies an attached file into the best matching subject & topic based on keywords.
 * Used as an instant deterministic fallback alongside AI auto-classification.
 */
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

/**
 * Pure RGB multiplicative `image_blend` matching GameMaker Studio's `image_blend`.
 */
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
