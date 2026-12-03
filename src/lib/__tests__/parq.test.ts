import { describe, expect, it } from 'vitest';
import { PARQ_QUESTIONS, PARQ_VERSION, parqState } from '../parq';

const row = (
  over: Partial<{ answers: boolean[]; doctor_cleared: boolean; version: string }> = {},
) => ({
  answers: PARQ_QUESTIONS.map(() => false),
  doctor_cleared: false,
  version: PARQ_VERSION,
  ...over,
});
const oneYes = [true, ...PARQ_QUESTIONS.slice(1).map(() => false)];

describe('parqState', () => {
  it('has exactly 7 questions', () => expect(PARQ_QUESTIONS).toHaveLength(7));
  it('null row is not_started', () => expect(parqState(null, [])).toBe('not_started'));
  it('all No and no flags is clear', () => expect(parqState(row(), [])).toBe('clear'));
  it('one Yes needs clearance', () =>
    expect(parqState(row({ answers: oneYes }), [])).toBe('needs_clearance'));
  it('one Yes plus doctor_cleared is cleared_by_doctor', () =>
    expect(parqState(row({ answers: oneYes, doctor_cleared: true }), [])).toBe(
      'cleared_by_doctor',
    ));
  it('all No with pregnancy flag needs clearance', () =>
    expect(parqState(row(), ['pregnancy'])).toBe('needs_clearance'));
  it('flag plus doctor_cleared is cleared_by_doctor', () =>
    expect(parqState(row({ doctor_cleared: true }), ['medical'])).toBe('cleared_by_doctor'));
  it('old version is not_started', () =>
    expect(parqState(row({ version: '2020-01-v0' }), [])).toBe('not_started'));
});
