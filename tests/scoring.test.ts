import { describe, expect, it } from 'vitest';
import { normalizeQuestion, shouldIncludeQuestionReveal, studentQuestion, gradeAnswer, FrozenQuestion } from '@/services/assessment/scoring';
import { answerPayloadSchema, quizSchema } from '@/lib/validations/assessment';
const question: FrozenQuestion = { id: 'q1', marks: 3, orderIndex: 1, content: normalizeQuestion({ questionType: 'MCQ_SINGLE', stemText: 'Which unit measures force?', options: [{ id: 'a', text: 'Newton', isCorrect: true }, { id: 'b', text: 'Watt', isCorrect: false }], explanation: 'A secret explanation', rubric: 'A secret rubric' }) };
describe('Assessment boundaries', () => {
  it('never accepts browser-supplied marks or correctness', () => {
    expect(answerPayloadSchema.safeParse({ selectedOptionId: 'b', isCorrect: true, marks: 100 }).success).toBe(false);
    expect(gradeAnswer(question, { selectedOptionId: 'b' })).toBe(0);
    expect(gradeAnswer(question, { selectedOptionId: 'a' })).toBe(3);
  });
  it('student payloads omit encryptedReveal by default and gate it to practice or immediate-feedback quizzes', () => {
    const defaultPayload = studentQuestion(question);
    expect(defaultPayload).not.toHaveProperty('encryptedReveal');
    const serialized = JSON.stringify(defaultPayload);
    expect(serialized).not.toContain('isCorrect'); expect(serialized).not.toContain('secret'); expect(serialized).not.toContain('rubric');

    expect(shouldIncludeQuestionReveal({ id: 'quiz-held-1', settings: { immediateFeedback: false, showCorrectAnswers: false } })).toBe(false);
    expect(shouldIncludeQuestionReveal({ id: 'quiz-held-2', settings: { immediateFeedback: true, showCorrectAnswers: false } })).toBe(false);
    expect(shouldIncludeQuestionReveal({ id: 'quiz-held-3', settings: { immediateFeedback: false, showCorrectAnswers: true } })).toBe(false);
    expect(shouldIncludeQuestionReveal({ id: 'quiz-held-4', settings: null })).toBe(false);
    expect(shouldIncludeQuestionReveal({ id: 'practice-PHY-IX-2025-P1', settings: { immediateFeedback: false, showCorrectAnswers: false } })).toBe(true);
    expect(shouldIncludeQuestionReveal({ id: 'quiz-open-1', settings: { immediateFeedback: true, showCorrectAnswers: true } })).toBe(true);

    const practicePayload = studentQuestion(question, { includeReveal: true });
    expect(typeof practicePayload.encryptedReveal).toBe('string');
    expect(practicePayload.encryptedReveal?.startsWith('v1.')).toBe(true);
  });
  it('rejects missing answer keys and duplicated option IDs', () => {
    expect(() => normalizeQuestion({ ...question.content, options: question.content.options.map(o => ({ ...o, isCorrect: false })) })).toThrow();
    expect(() => normalizeQuestion({ ...question.content, options: question.content.options.map(o => ({ ...o, id: 'same' })) })).toThrow();
  });
  it('preserves case-sensitive genotype choices in past-paper questions', () => {
    const content = normalizeQuestion({
      provenance: 'PAST_PAPER', stemText: 'Which genotype is heterozygous?',
      options: [
        { id: 'A', text: 'Rr', isCorrect: true },
        { id: 'B', text: 'RR', isCorrect: false },
        { id: 'C', text: 'rr', isCorrect: false },
      ],
    });
    const q = { ...question, content };
    expect(gradeAnswer(q, { selectedOptionId: 'A' })).toBe(3);
    expect(gradeAnswer(q, { selectedOptionId: 'B' })).toBe(0);
  });
  it('uses a zero numerical tolerance exactly and does not treat blank input as zero', () => {
    const q = { ...question, content: normalizeQuestion({ questionType: 'NUMERICAL', stemText: 'Calculate', correctAnswerText: '0', numericalTolerance: 0 }) };
    expect(gradeAnswer(q, { numericAnswer: '' })).toBe(0); expect(gradeAnswer(q, { numericAnswer: '0.01' })).toBe(0); expect(gradeAnswer(q, { numericAnswer: '0' })).toBe(3);
  });
  it('requires all and only the correct multiple choices', () => {
    const q = { ...question, content: normalizeQuestion({ ...question.content, questionType: 'MCQ_MULTIPLE' }) };
    expect(gradeAnswer(q, { selectedOptionIds: ['a', 'b'] })).toBe(0); expect(gradeAnswer(q, { selectedOptionIds: ['a'] })).toBe(3);
  });
  it('leaves written answers for review', () => {
    const q = { ...question, content: normalizeQuestion({ questionType: 'SHORT_ANSWER', stemText: 'Explain the law.' }) };
    expect(gradeAnswer(q, { textAnswer: 'An explanation' })).toBeNull();
  });
  it('rejects contradictory matching answers and unknown matching values', () => {
    const q = { ...question, content: normalizeQuestion({ questionType: 'MATCHING', stemText: 'Match units', matchingPairs: [{ left: 'Length', right: 'metre' }, { left: 'Mass', right: 'kilogram' }] }) };
    const ambiguous = { matchedPairs: [{ left: 'Length', right: 'metre' }, { left: 'Length', right: 'kilogram' }, { left: 'Mass', right: 'metre' }, { left: 'Mass', right: 'kilogram' }] };
    expect(answerPayloadSchema.safeParse(ambiguous).success).toBe(false);
    expect(gradeAnswer(q, ambiguous)).toBe(0);
    expect(gradeAnswer(q, { matchedPairs: [{ left: 'Other', right: 'metre' }] })).toBe(0);
    expect(gradeAnswer(q, { matchedPairs: [{ left: 'Length', right: 'metre' }] })).toBe(1.5);
  });
  it('rejects publication of an empty assessment and invalid timer bounds', () => {
    expect(quizSchema.safeParse({ title: 'Test', status: 'PUBLISHED', questions: [] }).success).toBe(false);
    expect(quizSchema.safeParse({ title: 'Test', questions: [question.content], durationMin: 0 }).success).toBe(false);
  });
});
