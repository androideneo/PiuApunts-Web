import assert from 'node:assert/strict';
import test from 'node:test';
import { SUBJECTS_DATA, INITIAL_PROFILE } from '../data/seedData';
import {
  applyImageBlendToRgb,
  applyPointsReward,
  buyStreakFreeze,
  claimDailyBonus,
  decodeShareableChallenge,
  detectSubjectAndTopicHeuristic,
  encodeShareableChallenge,
  getStreakMultiplier,
  makeEmailChatId,
  unlockMascotWithPoints,
} from './gamification';

test('getStreakMultiplier scales properly with streak tiers', () => {
  assert.equal(getStreakMultiplier(0), 1.0);
  assert.equal(getStreakMultiplier(2), 1.0);
  assert.equal(getStreakMultiplier(3), 1.25);
  assert.equal(getStreakMultiplier(7), 1.5);
  assert.equal(getStreakMultiplier(20), 2.0);
});

test('unlockMascotWithPoints deducts spendablePoints without lowering total XP level', () => {
  const base: typeof INITIAL_PROFILE = {
    ...INITIAL_PROFILE,
    points: 500,
    spendablePoints: 300,
    unlockedMascots: ['piu'],
  };
  const okRes = unlockMascotWithPoints(base, 'gatia', 150);
  assert.equal(okRes.ok, true);
  assert.equal(okRes.profile.points, 500);
  assert.equal(okRes.profile.spendablePoints, 150);
  assert.equal(okRes.profile.mascotId, 'gatia');
  assert.ok(okRes.profile.unlockedMascots?.includes('gatia'));

  const dupRes = unlockMascotWithPoints(okRes.profile, 'gatia', 150);
  assert.equal(dupRes.ok, false);
  assert.equal(dupRes.error, 'already_unlocked');

  const lowRes = unlockMascotWithPoints(okRes.profile, 'wakapaint', 420);
  assert.equal(lowRes.ok, false);
  assert.equal(lowRes.error, 'insufficient_points');
});

test('claimDailyBonus increments streak, applies multiplier, and uses freeze shield on 1-day miss', () => {
  const p = {
    ...INITIAL_PROFILE,
    streak: 6,
    points: 100,
    spendablePoints: 100,
    streakFreezes: 1,
    lastDailyClaimDate: '2026-12-28',
  };
  const res = claimDailyBonus(p, '2026-12-30');
  assert.equal(res.ok, true);
  assert.equal(res.usedFreeze, true);
  assert.equal(res.profile.streak, 7);
  // Used 1 freeze on 2-day gap, then earned 1 milestone freeze at day 7
  assert.equal(res.profile.streakFreezes, 1);
  assert.ok(res.awarded > 25);

  const dup = claimDailyBonus(res.profile, '2026-12-30');
  assert.equal(dup.ok, false);
  assert.equal(dup.error, 'already_claimed');
});

test('applyPointsReward records xpHistory and updates daily XP', () => {
  const p = { ...INITIAL_PROFILE, streak: 7, points: 100, spendablePoints: 50, dailyXp: 0 };
  const r = applyPointsReward(p, 40, 'Test', '2026-12-30');
  assert.equal(r.multiplier, 1.5);
  assert.equal(r.awarded, 60);
  assert.equal(r.profile.points, 160);
  assert.equal(r.profile.spendablePoints, 110);
  assert.equal(r.profile.dailyXp, 60);
  assert.equal(r.profile.xpHistory?.[0]?.label, 'Test');
});

test('buyStreakFreeze enforces balance and cap', () => {
  const p = { ...INITIAL_PROFILE, spendablePoints: 200, streakFreezes: 2 };
  const r1 = buyStreakFreeze(p, 120);
  assert.equal(r1.ok, true);
  assert.equal(r1.profile.streakFreezes, 3);
  const r2 = buyStreakFreeze({ ...r1.profile, spendablePoints: 500 }, 120);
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

  const eng = detectSubjectAndTopicHeuristic(
    'grammar_conditionals_sheet.docx',
    'first and second conditional sentences',
    SUBJECTS_DATA,
    'matematiques',
  );
  assert.equal(eng.subjectId, 'angles');
});

test('applyImageBlendToRgb matches GameMaker multiply formula', () => {
  // Original #FFFFFF leaves pixel unchanged
  assert.deepEqual(applyImageBlendToRgb(200, 150, 100, 255, 255, 255, 1), [200, 150, 100]);
  // Pure red #FF0000 zeroes green and blue at full strength
  assert.deepEqual(applyImageBlendToRgb(200, 150, 100, 255, 0, 0, 1), [200, 0, 0]);
  // 50% strength blends halfway toward #FFFFFF
  assert.deepEqual(applyImageBlendToRgb(200, 200, 200, 0, 0, 0, 0.5), [100, 100, 100]);
});
