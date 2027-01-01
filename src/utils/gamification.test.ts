import assert from 'node:assert/strict';
import test from 'node:test';
import { SUBJECTS_DATA, INITIAL_PROFILE } from '../data/seedData';
import {
  COLOR_UNLOCK_COST,
  DAILY_STUDY_STREAK_POINTS,
  STREAK_FREEZE_COST,
  applyImageBlendToRgb,
  applyPointsDelta,
  buyStreakFreeze,
  completeDailyStudyStreak,
  decodeShareableChallenge,
  detectSubjectAndTopicHeuristic,
  encodeShareableChallenge,
  getUnlockedMascots,
  makeEmailChatId,
  scoreMultiplayerDuelPoints,
  scoreOpenChallengePoints,
  scoreTestPoints,
  unlockBlendColorWithPoints,
  unlockMascotWithPoints,
} from './gamification';

test('new accounts start with no mascot unlocked', () => {
  assert.deepEqual(getUnlockedMascots(INITIAL_PROFILE), []);
});

test('unlockMascotWithPoints uses updated pricing and deducts spendablePoints', () => {
  const base: typeof INITIAL_PROFILE = {
    ...INITIAL_PROFILE,
    points: 600,
    spendablePoints: 600,
    unlockedMascots: [],
  };
  const okRes = unlockMascotWithPoints(base, 'piu', 100);
  assert.equal(okRes.ok, true);
  assert.equal(okRes.profile.spendablePoints, 500);
  assert.equal(okRes.profile.mascotId, 'piu');
  assert.deepEqual(okRes.profile.unlockedMascots, ['piu']);

  const dupRes = unlockMascotWithPoints(okRes.profile, 'piu', 100);
  assert.equal(dupRes.ok, false);
  assert.equal(dupRes.error, 'already_unlocked');

  const lowRes = unlockMascotWithPoints(okRes.profile, 'gatia', 5000);
  assert.equal(lowRes.ok, false);
  assert.equal(lowRes.error, 'insufficient_points');
});

test('unlockBlendColorWithPoints charges 100 pt for new hex colors and keeps #FFFFFF free', () => {
  const base: typeof INITIAL_PROFILE = {
    ...INITIAL_PROFILE,
    points: 150,
    spendablePoints: 150,
    purchasedBlendColors: ['#FFFFFF'],
  };
  const freeWhite = unlockBlendColorWithPoints(base, '#FFFFFF');
  assert.equal(freeWhite.ok, true);
  assert.equal(freeWhite.alreadyOwned, true);
  assert.equal(freeWhite.profile.spendablePoints, 150);

  const buyBlue = unlockBlendColorWithPoints(base, '#7dd3fc', COLOR_UNLOCK_COST);
  assert.equal(buyBlue.ok, true);
  assert.equal(buyBlue.alreadyOwned, false);
  assert.equal(buyBlue.profile.spendablePoints, 50);
  assert.equal(buyBlue.profile.mascotBlendColor, '#7DD3FC');

  const reEquipBlue = unlockBlendColorWithPoints(buyBlue.profile, '#7DD3FC');
  assert.equal(reEquipBlue.ok, true);
  assert.equal(reEquipBlue.alreadyOwned, true);
  assert.equal(reEquipBlue.profile.spendablePoints, 50);
});

test('completeDailyStudyStreak records flame date, handles freeze shields, and grants points once per day', () => {
  const p = {
    ...INITIAL_PROFILE,
    streak: 6,
    points: 100,
    spendablePoints: 100,
    streakFreezes: 1,
    lastDailyClaimDate: '2026-12-28',
    completedStreakDates: ['2026-12-28'],
  };
  const res = completeDailyStudyStreak(p, '2026-12-30');
  assert.equal(res.ok, true);
  assert.equal(res.alreadyCompletedToday, false);
  assert.equal(res.usedFreeze, true);
  assert.equal(res.profile.streak, 7);
  assert.equal(res.profile.streakFreezes, 0);
  assert.equal(res.awarded, DAILY_STUDY_STREAK_POINTS);
  assert.ok(res.profile.completedStreakDates?.includes('2026-12-30'));

  const dup = completeDailyStudyStreak(res.profile, '2026-12-30');
  assert.equal(dup.alreadyCompletedToday, true);
  assert.equal(dup.awarded, 0);
});

test('strict scoring rules for tests, open challenges, and N-player duels', () => {
  assert.equal(scoreTestPoints(5, 5), 40);
  assert.equal(scoreTestPoints(3, 5), 20);
  assert.equal(scoreTestPoints(2, 5), -20);

  assert.equal(scoreOpenChallengePoints(5), 20);
  assert.equal(scoreOpenChallengePoints(10), 40);
  assert.ok(scoreOpenChallengePoints(3) < 0);

  assert.equal(scoreMultiplayerDuelPoints({ participantCount: 2, isWinner: true }), 20);
  assert.equal(scoreMultiplayerDuelPoints({ participantCount: 3, isWinner: true }), 30);
  assert.equal(scoreMultiplayerDuelPoints({ participantCount: 3, isWinner: false }), -10);
  assert.equal(scoreMultiplayerDuelPoints({ participantCount: 2, isWinner: false, isTieForFirst: true }), 10);

  const p = { ...INITIAL_PROFILE, points: 10, spendablePoints: 10 };
  const floored = applyPointsDelta(p, -20, 'Test suspès');
  assert.equal(floored.profile.points, 0);
  assert.equal(floored.profile.spendablePoints, 0);
});

test('buyStreakFreeze costs 200 pt and enforces cap of 3', () => {
  assert.equal(STREAK_FREEZE_COST, 200);
  const p = { ...INITIAL_PROFILE, spendablePoints: 250, streakFreezes: 2 };
  const r1 = buyStreakFreeze(p);
  assert.equal(r1.ok, true);
  assert.equal(r1.profile.streakFreezes, 3);
  assert.equal(r1.profile.spendablePoints, 50);

  const r2 = buyStreakFreeze({ ...r1.profile, spendablePoints: 500 });
  assert.equal(r2.ok, false);
  assert.equal(r2.error, 'max_reached');
});

test('makeEmailChatId is deterministic regardless of email order or case', () => {
  assert.equal(
    makeEmailChatId('Alitson@Savi.cat', 'reinaldo@savi.cat'),
    makeEmailChatId('REINALDO@savi.cat', 'alitson@savi.cat'),
  );
});

test('encodeShareableChallenge and decodeShareableChallenge roundtrip cleanly', () => {
  const sample = {
    id: 'ch-test-123',
    title: 'Duel de polinomis',
    subjectId: 'matematiques',
    subjectName: 'Matemàtiques',
    topic: 'Polinomis i factorització',
    creatorName: 'Reinaldo',
    creatorEmail: 'r@savi.cat',
    creatorMascotId: 'gatia' as const,
    creatorBlendColor: '#7DD3FC',
    creatorScore: 4,
    creatorTimeSec: 28,
    questions: SUBJECTS_DATA[0].quiz.slice(0, 3),
    createdAt: '2026-12-30T10:00:00Z',
    status: 'open' as const,
  };
  const decoded = decodeShareableChallenge(encodeShareableChallenge(sample));
  assert.ok(decoded);
  assert.equal(decoded?.id, sample.id);
  assert.equal(decoded?.creatorMascotId, 'gatia');
  assert.equal(decoded?.creatorBlendColor, '#7DD3FC');
  assert.equal(decoded?.questions.length, 3);
});

test('detectSubjectAndTopicHeuristic maps files to matching subject and topic', () => {
  const bio = detectSubjectAndTopicHeuristic(
    'apunts_ADN_mendel.pdf',
    'exercicis de genètica i lleis de Mendel',
    SUBJECTS_DATA,
    'matematiques',
  );
  assert.equal(bio.subjectId, 'biologia');
});

test('applyImageBlendToRgb matches GameMaker multiply formula', () => {
  assert.deepEqual(applyImageBlendToRgb(200, 150, 100, 255, 255, 255, 1), [200, 150, 100]);
  assert.deepEqual(applyImageBlendToRgb(200, 150, 100, 255, 0, 0, 1), [200, 0, 0]);
  assert.deepEqual(applyImageBlendToRgb(200, 200, 200, 0, 0, 0, 0.5), [100, 100, 100]);
});
