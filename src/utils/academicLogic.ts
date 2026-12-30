import type { QuizQuestion } from '../types/piu';

export interface QuizGradeResult {
  correct: number;
  total: number;
  percentage: number;
  mastered: string[];
  toReview: string[];
  recommendation: string;
}

export function gradeQuizAttempt(
  questions: QuizQuestion[],
  selectedAnswers: Record<number, number>,
): QuizGradeResult {
  const mastered: string[] = [];
  const toReview: string[] = [];
  let correct = 0;

  questions.forEach((q, idx) => {
    const picked = selectedAnswers[idx];
    const concept = q.concept || `Pregunta ${idx + 1}`;
    if (picked === q.correctIndex) {
      correct += 1;
      if (!mastered.includes(concept)) mastered.push(concept);
    } else if (!toReview.includes(concept)) {
      toReview.push(concept);
    }
  });

  const total = questions.length;
  const percentage = total > 0 ? Math.round((correct / total) * 100) : 0;

  let recommendation: string;
  if (total === 0) {
    recommendation = 'Encara no hi ha preguntes en aquest test.';
  } else if (toReview.length === 0) {
    recommendation = 'Excel·lent! Domines tots els conceptes d’aquest bloc. Pots passar al següent tema o ajudar un company.';
  } else if (percentage >= 60) {
    recommendation = `Bon treball! Et recomanem repassar: ${toReview.join(', ')} abans de continuar.`;
  } else {
    recommendation = `Anem pas a pas: revisa els apunts de ${toReview.join(', ')} i torna a provar el test amb calma.`;
  }

  return { correct, total, percentage, mastered, toReview, recommendation };
}

export interface DuelOutcome {
  winner: 'me' | 'friend' | 'tie';
  reason: string;
}

/**
 * Friend challenge winner rule:
 * 1) Higher number of correct answers wins (never reward speed over accuracy).
 * 2) Only on an exact tie in correct answers does faster completion time win.
 */
export function resolveDuelWinner(params: {
  myCorrect: number;
  myTimeSec: number;
  friendCorrect: number;
  friendTimeSec: number;
  friendName: string;
}): DuelOutcome {
  const { myCorrect, myTimeSec, friendCorrect, friendTimeSec, friendName } = params;
  if (myCorrect > friendCorrect) {
    return {
      winner: 'me',
      reason: `Has encertat més preguntes (${myCorrect} vs ${friendCorrect}). La precisió sempre mana!`,
    };
  }
  if (friendCorrect > myCorrect) {
    return {
      winner: 'friend',
      reason: `${friendName} ha encertat més preguntes (${friendCorrect} vs ${myCorrect}). Continua practicant!`,
    };
  }
  if (myTimeSec < friendTimeSec) {
    return {
      winner: 'me',
      reason: `Empat a ${myCorrect} encerts! Guanyes per haver acabat abans (${myTimeSec}s vs ${friendTimeSec}s).`,
    };
  }
  if (friendTimeSec < myTimeSec) {
    return {
      winner: 'friend',
      reason: `Empat a ${myCorrect} encerts! ${friendName} ha acabat abans (${friendTimeSec}s vs ${myTimeSec}s).`,
    };
  }
  return {
    winner: 'tie',
    reason: `Empat exacte (${myCorrect} encerts en ${myTimeSec}s)! Bona feina tots dos.`,
  };
}

export interface LevelInfo {
  level: number;
  title: string;
  currentXp: number;
  nextLevelXp: number;
  progressPercent: number;
}

const LEVEL_TITLES = [
  'Primer piu',
  'Organitzador constant',
  'Explorador del coneixement',
  'Mestre dels apunts',
  'Estratega d’estudi',
  'Referent de la classe',
];

export function calculateLevelInfo(points: number): LevelInfo {
  const safePoints = Math.max(0, Math.floor(points));
  const step = 300;
  const level = Math.floor(safePoints / step) + 1;
  const currentXp = safePoints % step;
  const progressPercent = Math.min(100, Math.round((currentXp / step) * 100));
  const title = LEVEL_TITLES[Math.min(level - 1, LEVEL_TITLES.length - 1)];
  return {
    level,
    title,
    currentXp,
    nextLevelXp: step,
    progressPercent,
  };
}

export function cosineSimilarity(a: number[], b: number[]): number {
  const len = Math.min(a.length, b.length);
  if (len === 0) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < len; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

export interface InlineToken {
  type: 'text' | 'bold' | 'code';
  value: string;
}

/**
 * Safely tokenizes inline markdown (`**bold**` and `` `code/math` ``) without HTML injection.
 */
export function parseInlineFormatting(line: string): InlineToken[] {
  const tokens: InlineToken[] = [];
  const regex = /(\*\*[^*]+\*\*|`[^`]+`)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(line)) !== null) {
    if (match.index > lastIndex) {
      tokens.push({ type: 'text', value: line.slice(lastIndex, match.index) });
    }
    const raw = match[0];
    if (raw.startsWith('**') && raw.endsWith('**')) {
      tokens.push({ type: 'bold', value: raw.slice(2, -2) });
    } else if (raw.startsWith('`') && raw.endsWith('`')) {
      tokens.push({ type: 'code', value: raw.slice(1, -1) });
    }
    lastIndex = match.index + raw.length;
  }

  if (lastIndex < line.length) {
    tokens.push({ type: 'text', value: line.slice(lastIndex) });
  }

  return tokens;
}

export function validateEmailFormat(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
}

export function isMobileUserAgent(userAgent: string): boolean {
  return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(userAgent);
}

export type PasswordValidationError =
  | 'current_required'
  | 'too_short'
  | 'mismatch'
  | 'same_as_current';

export function validatePasswordChange(params: {
  requireCurrent: boolean;
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}): { ok: boolean; error?: PasswordValidationError } {
  const { requireCurrent, currentPassword, newPassword, confirmPassword } = params;
  if (requireCurrent && !currentPassword) {
    return { ok: false, error: 'current_required' };
  }
  if (newPassword.length < 8) {
    return { ok: false, error: 'too_short' };
  }
  if (newPassword !== confirmPassword) {
    return { ok: false, error: 'mismatch' };
  }
  if (requireCurrent && currentPassword === newPassword) {
    return { ok: false, error: 'same_as_current' };
  }
  return { ok: true };
}

