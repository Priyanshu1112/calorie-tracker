import { describe, expect, it } from 'vitest';
import { ROLES, isRole, roleBadgeText, roleLabel, socialMessage } from '../social';

describe('roleBadgeText', () => {
  it('shows "not verified" for every role except user', () => {
    expect(roleBadgeText('trainer', false)).toBe('Trainer · not verified');
    expect(roleBadgeText('gym_owner', false)).toBe('Gym owner · not verified');
    expect(roleBadgeText('dietitian', false)).toBe('Dietitian · not verified');
    expect(roleBadgeText('physiotherapist', false)).toBe('Physiotherapist · not verified');
  });
  it('has no badge for user or unknown roles', () => {
    expect(roleBadgeText('user', false)).toBeNull();
    expect(roleBadgeText('wizard', false)).toBeNull();
  });
  it('verified branch (T-68) reads "verified"', () => {
    expect(roleBadgeText('trainer', true)).toBe('Trainer · verified');
    expect(roleBadgeText('user', true)).toBeNull();
  });
});

describe('roles', () => {
  it('lists the five roles and labels them', () => {
    expect(ROLES).toEqual(['user', 'trainer', 'gym_owner', 'dietitian', 'physiotherapist']);
    expect(roleLabel('gym_owner')).toBe('Gym owner');
    expect(roleLabel('nope')).toBe('User');
    expect(isRole('trainer')).toBe(true);
    expect(isRole('admin')).toBe(false);
  });
});

describe('socialMessage', () => {
  it('maps known errors to plain English', () => {
    expect(
      socialMessage('duplicate key value violates unique constraint "public_profiles_name_uq"'),
    ).toBe('That name is taken. Try another.');
    expect(socialMessage('RATE_LIMIT')).toContain('Too many follows');
    expect(socialMessage('BLOCKED_WORD')).toContain('blocked');
    expect(socialMessage('new row violates row-level security policy for table "follows"')).toBe(
      "You can't follow this person.",
    );
  });
  it('falls back to a generic message', () => {
    expect(socialMessage(undefined)).toContain('Check internet');
  });
});
