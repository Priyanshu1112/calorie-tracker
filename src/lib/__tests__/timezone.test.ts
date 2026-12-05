import { describe, expect, it } from 'vitest';
import { canonicalTimezone } from '../timezone';

describe('canonicalTimezone', () => {
  it('maps legacy Asia/Calcutta to Asia/Kolkata', () => {
    expect(canonicalTimezone('Asia/Calcutta')).toBe('Asia/Kolkata');
  });
  it('leaves canonical names unchanged', () => {
    expect(canonicalTimezone('Asia/Kolkata')).toBe('Asia/Kolkata');
    expect(canonicalTimezone('Europe/London')).toBe('Europe/London');
  });
});
