import { describe, expect, it } from 'vitest';
import {
  accuracyText,
  candidateFromCommunityDish,
  communityLabel,
  communityMessage,
  dishFinalGrams,
  dishNutritionFor,
  servingGrams,
  validDisplayName,
} from '../community';

describe('communityLabel', () => {
  it('names the author when shown', () => {
    expect(communityLabel({ show_author: true, author_label: 'Asha', used_count: 3 })).toBe(
      'Community · by Asha · used by 3',
    );
  });
  it('is anonymous when hidden, even if a label is present', () => {
    expect(communityLabel({ show_author: false, author_label: 'Asha', used_count: 0 })).toBe(
      'Community · anonymous · used by 0',
    );
  });
  it('is anonymous when the author account is gone', () => {
    expect(communityLabel({ show_author: true, author_label: null, used_count: 1 })).toBe(
      'Community · anonymous · used by 1',
    );
  });
});

describe('accuracyText', () => {
  it('shows the average with one decimal and the count', () => {
    expect(accuracyText({ rating_count: 12, avg_accuracy: 4.25 })).toBe(
      'Accuracy 4.3/5 · 12 ratings',
    );
    expect(accuracyText({ rating_count: 3, avg_accuracy: 4 })).toBe('Accuracy 4.0/5 · 3 ratings');
  });
  it('needs 3 ratings', () => {
    expect(accuracyText({ rating_count: 2, avg_accuracy: 5 })).toBe('Not enough ratings yet');
    expect(accuracyText({ rating_count: 0, avg_accuracy: null })).toBe('Not enough ratings yet');
  });
});

describe('serving maths', () => {
  it('uses the cooked weight when known, else the ingredient sum', () => {
    expect(dishFinalGrams({ cooked_weight_g: 500 }, [200, 150])).toBe(500);
    expect(dishFinalGrams({ cooked_weight_g: null }, [200, 150])).toBe(350);
  });
  it('divides by servings (default 1)', () => {
    expect(servingGrams({ cooked_weight_g: null, servings: 2 }, [200, 150])).toBe(175);
    expect(servingGrams({ cooked_weight_g: null, servings: null }, [200, 150])).toBe(350);
    expect(servingGrams({ cooked_weight_g: 400, servings: 4 }, [])).toBe(100);
  });
  it('scales per-100 g values', () => {
    const d = { kcal_100g: 123, protein_100g: 4.4, fat_100g: 2, carbs_100g: 20 };
    expect(dishNutritionFor(d, 100)).toEqual({ kcal: 123, protein_g: 4.4, fat_g: 2, carbs_g: 20 });
    expect(dishNutritionFor(d, 250)).toEqual({ kcal: 308, protein_g: 11, fat_g: 5, carbs_g: 50 });
    expect(dishNutritionFor(d, 0).kcal).toBe(0);
  });
});

describe('communityMessage', () => {
  it('maps every share error from the task card', () => {
    expect(communityMessage('CUSTOM_FOOD', 'share')).toBe(
      'Replace your own custom foods with foods from the list to share this recipe.',
    );
    expect(communityMessage('DUPLICATE', 'share')).toBe('This dish is already shared.');
    expect(communityMessage('RATE_LIMIT', 'share')).toBe('You can share 5 recipes a day.');
    expect(communityMessage('BLOCKED_WORD', 'share')).toBe('Please change the name.');
    expect(communityMessage('BANNED', 'share')).toBe('Posting is turned off for your account.');
    expect(communityMessage('ENERGY_CHECK', 'share')).toBe(
      'The numbers for this recipe look wrong. Check the ingredient amounts.',
    );
  });
  it('uses other wording for comments and a generic fallback', () => {
    expect(communityMessage('BLOCKED_WORD', 'comment')).toBe('Please change the wording.');
    expect(communityMessage(null)).toBe("Couldn't save. Check internet and try again.");
  });
});

describe('validDisplayName', () => {
  it('needs 3 to 30 characters after trimming', () => {
    expect(validDisplayName('ab')).toBe(false);
    expect(validDisplayName('  abc  ')).toBe(true);
    expect(validDisplayName('a'.repeat(31))).toBe(false);
  });
});

describe('candidateFromCommunityDish', () => {
  const dish = {
    id: 'd1',
    name: 'Poha',
    show_author: false,
    author_label: null,
    used_count: 0,
    rating_count: 0,
    avg_accuracy: null,
    servings: 2,
    cooked_weight_g: null,
    kcal_100g: 120,
    protein_100g: 3,
    fat_100g: 2,
    carbs_100g: 22,
  };
  it('is never verified and offers a serving portion', () => {
    const c = candidateFromCommunityDish(dish, [200, 150]);
    expect(c.verified).toBe(false);
    expect(c.estimated).toBe(true);
    expect(c.portions).toEqual([{ unit: 'serving', grams: 175 }]);
    expect(c.per100.kcal).toBe(120);
  });
  it('has no portion when the weight is unknown', () => {
    expect(candidateFromCommunityDish(dish, []).portions).toEqual([]);
  });
  it('uses the cooked weight', () => {
    const c = candidateFromCommunityDish({ ...dish, cooked_weight_g: 400 }, [1]);
    expect(c.portions).toEqual([{ unit: 'serving', grams: 200 }]);
  });
});
