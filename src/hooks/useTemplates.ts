import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { addFoodLogs } from '../api/foodLogs';
import {
  addTemplate,
  addTemplateItems,
  listAllTemplateItems,
  listTemplateItems,
  listTemplates,
  softDeleteTemplate,
  softDeleteTemplateItem,
} from '../api/templates';
import type { MealTemplate, MealTemplateItem } from '../api/templates';
import type { FoodLog } from '../api/foodLogs';
import type { FoodCandidate, Meal } from '../lib/foodSearch';
import { applyTemplateItems, logsToTemplateItems } from '../lib/fastLog';
import type { NewTemplateItem } from '../lib/fastLog';
import { loadCandidates } from './useRecentFoods';

const TEMPLATES = ['templates'] as const;
const ITEMS = ['templateItems'] as const;

export function useTemplates() {
  return useQuery({
    queryKey: TEMPLATES,
    queryFn: async (): Promise<MealTemplate[]> => {
      const { data, error } = await listTemplates();
      if (error) throw error;
      return data as MealTemplate[];
    },
  });
}

/** Item counts and rows of every template (small lists, one request). */
export function useAllTemplateItems() {
  return useQuery({
    queryKey: ITEMS,
    queryFn: async (): Promise<MealTemplateItem[]> => {
      const { data, error } = await listAllTemplateItems();
      if (error) throw error;
      return data as MealTemplateItem[];
    },
  });
}

export interface TemplateItemView {
  item: MealTemplateItem;
  food: FoodCandidate | null;
}

/** The items of one template with their current food data (for the editor). */
export function useTemplateItems(templateId: string | null) {
  return useQuery({
    queryKey: [...ITEMS, templateId],
    enabled: templateId !== null,
    queryFn: async (): Promise<TemplateItemView[]> => {
      const { data, error } = await listTemplateItems(templateId as string);
      if (error) throw error;
      const items = data as MealTemplateItem[];
      const foods = await loadCandidates(
        items.map((i) =>
          i.food_id !== null
            ? { kind: 'food' as const, id: i.food_id }
            : { kind: 'user' as const, id: i.user_food_id ?? '' },
        ),
      );
      return items.map((item) => ({
        item,
        food:
          foods.get(item.food_id !== null ? `food:${item.food_id}` : `user:${item.user_food_id}`) ??
          null,
      }));
    },
  });
}

export function useTemplateMutations() {
  const qc = useQueryClient();
  const settle = () => {
    void qc.invalidateQueries({ queryKey: TEMPLATES });
    void qc.invalidateQueries({ queryKey: ITEMS });
  };

  // Creates the template, then all its items in one batch. If the items fail the empty template
  // is removed again so no half-saved template is left behind.
  const create = useMutation({
    mutationFn: async (v: { name: string; items?: (templateId: string) => NewTemplateItem[] }) => {
      const id = crypto.randomUUID();
      const t = await addTemplate({ id, name: v.name });
      if (t.error) throw t.error;
      const items = v.items ? v.items(id) : [];
      if (items.length > 0) {
        const r = await addTemplateItems(items);
        if (r.error) {
          await softDeleteTemplate(id);
          throw r.error;
        }
      }
      return id;
    },
    onSettled: settle,
  });

  const addItem = useMutation({
    mutationFn: async (item: NewTemplateItem) => {
      const { error } = await addTemplateItems([item]);
      if (error) throw error;
    },
    onSettled: settle,
  });

  const removeItem = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await softDeleteTemplateItem(id);
      if (error) throw error;
    },
    onSettled: settle,
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await softDeleteTemplate(id);
      if (error) throw error;
    },
    onSettled: settle,
  });

  /** "Save as template" from the logs of one meal. */
  const saveMeal = (name: string, logs: readonly FoodLog[]) =>
    create.mutateAsync({
      name,
      items: (tid) => logsToTemplateItems(logs, tid, () => crypto.randomUUID()),
    });

  return { create, addItem, removeItem, remove, saveMeal };
}

/** Inserts all items of a template into `meal` on `date` with one batch upsert. */
export function useApplyTemplate(date: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: { templateId: string; meal: Meal }): Promise<{ skipped: number }> => {
      const { data, error } = await listTemplateItems(v.templateId);
      if (error) throw error;
      const items = data as MealTemplateItem[];
      const foods = await loadCandidates(
        items.map((i) =>
          i.food_id !== null
            ? { kind: 'food' as const, id: i.food_id }
            : { kind: 'user' as const, id: i.user_food_id ?? '' },
        ),
      );
      const { logs, skipped } = applyTemplateItems(items, foods, v.meal, date, () =>
        crypto.randomUUID(),
      );
      if (logs.length > 0) {
        const r = await addFoodLogs(logs);
        if (r.error) throw r.error;
      }
      return { skipped };
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ['foodLogs', date] }),
  });
}
