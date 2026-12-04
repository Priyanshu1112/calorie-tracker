import { describe, expect, it } from 'vitest';
import { bmr, tdee } from '../targets';
import { postedDietFit } from '../postedDietFit';

// fitness-science test values: male 65 kg, 180 cm, 25 y, moderate -> BMR 1655, TDEE 2565.
const maleBmr = bmr({ sex: 'male', kg: 65, cm: 180, age: 25 });
const male = { bmr: maleBmr, tdee: tdee(maleBmr, 'moderate'), sex: 'male' as const };
// female 60 kg, 165 cm, 30 y, sedentary: BMR 600 + 1031.25 - 150 - 161 = 1320.25 (above the 1200
// floor, so BMR binds); TDEE round(1320.25 x 1.2) = 1584; deficit cap 1188 is below BMR.
const femaleBmr = bmr({ sex: 'female', kg: 60, cm: 165, age: 30 });
const female = { bmr: femaleBmr, tdee: tdee(femaleBmr, 'sedentary'), sex: 'female' as const };

describe('postedDietFit', () => {
  it('uses the known viewer values', () => {
    expect(male.bmr).toBe(1655);
    expect(male.tdee).toBe(2565);
    expect(female.bmr).toBe(1320.25);
    expect(female.tdee).toBe(1584);
  });
  it('male: the deficit cap 2565 x 0.75 = 1923.75 binds above max(1655, 1500)', () => {
    expect(postedDietFit([1924, 2500], male)).toBe('ok');
    expect(postedDietFit([2500, 1923], male)).toBe('over_deficit_cap');
  });
  it('male: surplus cap TDEE + 500 = 3065', () => {
    expect(postedDietFit([3065], male)).toBe('ok');
    expect(postedDietFit([2400, 3066], male)).toBe('over_surplus_cap');
  });
  it('male: below the floor max(BMR, 1500) wins over the deficit cap', () => {
    expect(postedDietFit([1654, 2500], male)).toBe('below_floor');
    expect(postedDietFit([1000], male)).toBe('below_floor');
  });
  it('female: BMR 1320.25 binds above the 1200 floor', () => {
    expect(postedDietFit([1321, 1584], female)).toBe('ok');
    expect(postedDietFit([1320], female)).toBe('below_floor');
  });
  it('female: the 1200 floor binds when BMR is lower', () => {
    // 45 kg, 150 cm, 50 y: BMR 450 + 937.5 - 250 - 161 = 976.5, TDEE round(976.5 x 1.725) = 1684
    const low = { bmr: 976.5, tdee: 1684, sex: 'female' as const };
    expect(postedDietFit([1263], low)).toBe('ok'); // 1684 x 0.75 = 1263, above the 1200 floor
    expect(postedDietFit([1199, 1700], low)).toBe('below_floor');
    expect(postedDietFit([1262], low)).toBe('over_deficit_cap');
  });
  it('rejects empty, negative and non-finite input', () => {
    expect(() => postedDietFit([], male)).toThrow(RangeError);
    expect(() => postedDietFit([Number.NaN], male)).toThrow(RangeError);
    expect(() => postedDietFit([-1], male)).toThrow(RangeError);
    expect(() => postedDietFit([2000], { ...male, tdee: 0 })).toThrow(RangeError);
  });
});
