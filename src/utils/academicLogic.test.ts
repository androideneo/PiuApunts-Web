import test from 'node:test';
import assert from 'node:assert/strict';
import {
  gradeQuizAttempt,
  resolveDuelWinner,
  calculateLevelInfo,
  cosineSimilarity,
  parseInlineFormatting,
  validateEmailFormat,
  validatePasswordChange,
} from './academicLogic';

test('gradeQuizAttempt separates mastered and to-review concepts accurately', () => {
  const questions = [
    {
      id: 'q1',
      question: 'Suma 3x² + 5x²',
      options: ['8x²', '15x²', '8x⁴', '2x²'],
      correctIndex: 0,
      explanation: 'Sumem coeficients.',
      concept: 'Suma de polinomis',
    },
    {
      id: 'q2',
      question: 'Grau de 2x³ + x',
      options: ['1', '2', '3', '4'],
      correctIndex: 2,
      explanation: 'L’exponent més alt és 3.',
      concept: 'Grau d’un polinomi',
    },
  ];
  const result = gradeQuizAttempt(questions, { 0: 0, 1: 1 });
  assert.equal(result.correct, 1);
  assert.equal(result.total, 2);
  assert.equal(result.percentage, 50);
  assert.deepEqual(result.mastered, ['Suma de polinomis']);
  assert.deepEqual(result.toReview, ['Grau d’un polinomi']);
  assert.match(result.recommendation, /Grau d’un polinomi/);
});

test('resolveDuelWinner prioritizes accuracy over speed and breaks ties by speed', () => {
  const accuracyWin = resolveDuelWinner({
    myCorrect: 4,
    myTimeSec: 120,
    friendCorrect: 3,
    friendTimeSec: 40,
    friendName: 'Alitson',
  });
  assert.equal(accuracyWin.winner, 'me');

  const tieBreakFriend = resolveDuelWinner({
    myCorrect: 4,
    myTimeSec: 80,
    friendCorrect: 4,
    friendTimeSec: 55,
    friendName: 'Eric',
  });
  assert.equal(tieBreakFriend.winner, 'friend');

  const exactTie = resolveDuelWinner({
    myCorrect: 5,
    myTimeSec: 60,
    friendCorrect: 5,
    friendTimeSec: 60,
    friendName: 'Maria Andrea',
  });
  assert.equal(exactTie.winner, 'tie');
});

test('calculateLevelInfo returns level, XP remainder, and capped title', () => {
  const info = calculateLevelInfo(850);
  assert.equal(info.level, 3);
  assert.equal(info.currentXp, 250);
  assert.equal(info.nextLevelXp, 300);
  assert.equal(info.title, 'Explorador del coneixement');
  assert.equal(calculateLevelInfo(-50).level, 1);
});

test('cosineSimilarity handles identical, orthogonal, and empty vectors', () => {
  assert.equal(Math.round(cosineSimilarity([1, 2, 3], [1, 2, 3]) * 1000) / 1000, 1);
  assert.equal(cosineSimilarity([1, 0], [0, 1]), 0);
  assert.equal(cosineSimilarity([], []), 0);
});

test('parseInlineFormatting safely splits bold and math/code tokens', () => {
  const tokens = parseInlineFormatting('Calcula **Δ** amb `b² - 4ac`.');
  assert.deepEqual(tokens, [
    { type: 'text', value: 'Calcula ' },
    { type: 'bold', value: 'Δ' },
    { type: 'text', value: ' amb ' },
    { type: 'code', value: 'b² - 4ac' },
    { type: 'text', value: '.' },
  ]);
});

test('validateEmailFormat accepts valid emails and rejects invalid ones', () => {
  assert.equal(validateEmailFormat('estudiant@savi.cat'), true);
  assert.equal(validateEmailFormat(' sense-domini '), false);
  assert.equal(validateEmailFormat('a@b'), false);
});

test('validatePasswordChange enforces current password, length, confirmation, and change', () => {
  assert.deepEqual(
    validatePasswordChange({
      requireCurrent: true,
      currentPassword: '',
      newPassword: 'Password123',
      confirmPassword: 'Password123',
    }),
    { ok: false, error: 'current_required' },
  );
  assert.deepEqual(
    validatePasswordChange({
      requireCurrent: false,
      currentPassword: '',
      newPassword: 'short',
      confirmPassword: 'short',
    }),
    { ok: false, error: 'too_short' },
  );
  assert.deepEqual(
    validatePasswordChange({
      requireCurrent: true,
      currentPassword: 'OldPassword1',
      newPassword: 'NewPassword1',
      confirmPassword: 'NewPassword2',
    }),
    { ok: false, error: 'mismatch' },
  );
  assert.deepEqual(
    validatePasswordChange({
      requireCurrent: true,
      currentPassword: 'SamePassword1',
      newPassword: 'SamePassword1',
      confirmPassword: 'SamePassword1',
    }),
    { ok: false, error: 'same_as_current' },
  );
  assert.deepEqual(
    validatePasswordChange({
      requireCurrent: true,
      currentPassword: 'OldPassword1',
      newPassword: 'NewPassword1',
      confirmPassword: 'NewPassword1',
    }),
    { ok: true },
  );
});
