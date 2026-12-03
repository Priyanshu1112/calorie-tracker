// PAR-Q style health questions: our own wording (the official PAR-Q+ form is copyrighted).
// Rules: fitness-science skill, "PAR-Q screen". We store the answers only; the user decides.

export const PARQ_VERSION = '2026-12-v1';

export const PARQ_QUESTIONS: readonly string[] = [
  'Has a doctor ever told you that you have a heart condition or high blood pressure?',
  'Do you feel pain in your chest when resting, during daily activities, or when you exercise?',
  'In the last 12 months, have you lost your balance because of dizziness, or fainted?',
  'Do you have any other long-term medical condition?',
  'Do you take medicine prescribed for a long-term medical condition?',
  'Do you have a bone, joint or muscle problem that could get worse if you are more active?',
  'Has a doctor ever said you should only exercise under medical supervision?',
];

// Word for word from the fitness-science skill.
export const PARQ_CLEARANCE_MESSAGE =
  'Please get clearance from a doctor before starting this training plan.';

export type ParqState = 'not_started' | 'clear' | 'needs_clearance' | 'cleared_by_doctor';

/**
 * Where the user stands. No row, or an answer set from an older question version, means the
 * questions must be asked again. Any "yes" answer, or any safety flag (including pregnancy),
 * needs a doctor; training stays locked until the user confirms the doctor cleared them.
 */
export function parqState(
  row: { answers: boolean[]; doctor_cleared: boolean; version: string } | null,
  safetyFlags: readonly string[],
): ParqState {
  if (!row || row.version !== PARQ_VERSION) return 'not_started';
  if (row.answers.some((a) => a) || safetyFlags.length > 0) {
    return row.doctor_cleared ? 'cleared_by_doctor' : 'needs_clearance';
  }
  return 'clear';
}
