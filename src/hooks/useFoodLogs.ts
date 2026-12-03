import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { addFoodLog, listFoodLogs, softDeleteFoodLog, updateFoodLog } from '../api/foodLogs';
import type { FoodLog, FoodLogInput } from '../api/foodLogs';

const key = (date: string | null) => ['foodLogs', date] as const;

export function useFoodLogs(date: string | null) {
  return useQuery({
    queryKey: key(date),
    enabled: date !== null,
    queryFn: async (): Promise<FoodLog[]> => {
      const { data, error } = await listFoodLogs(date as string);
      if (error) throw error;
      return data as FoodLog[];
    },
  });
}

interface Ctx {
  previous: FoodLog[] | undefined;
}

// Optimistic mutations: the list updates at once; on error the previous list is restored and the
// caller shows a toast. The server state is re-read when the mutation settles.
export function useFoodLogMutations(date: string, userId: string) {
  const qc = useQueryClient();
  const k = key(date);

  const begin = async (apply: (rows: FoodLog[]) => FoodLog[]): Promise<Ctx> => {
    await qc.cancelQueries({ queryKey: k });
    const previous = qc.getQueryData<FoodLog[]>(k);
    qc.setQueryData<FoodLog[]>(k, (rows) => apply(rows ?? []));
    return { previous };
  };
  const rollback = (_e: unknown, _v: unknown, ctx: Ctx | undefined) => {
    qc.setQueryData(k, ctx?.previous);
  };
  const settle = () => qc.invalidateQueries({ queryKey: k });

  const add = useMutation({
    mutationFn: async (l: FoodLogInput) => {
      const { error } = await addFoodLog(l);
      if (error) throw error;
    },
    onMutate: (l) => {
      const now = new Date().toISOString();
      const row: FoodLog = {
        id: l.id ?? crypto.randomUUID(),
        user_id: userId,
        date: l.date,
        meal: l.meal ?? null,
        food_id: l.food_id ?? null,
        user_food_id: l.user_food_id ?? null,
        quick_kcal: l.quick_kcal ?? null,
        off_barcode: l.off_barcode ?? null,
        name_snapshot: l.name_snapshot,
        qty: l.qty,
        unit: l.unit,
        grams: l.grams,
        kcal: l.kcal,
        protein_g: l.protein_g,
        fat_g: l.fat_g,
        carbs_g: l.carbs_g,
        unverified: l.unverified ?? false,
        created_at: now,
        updated_at: now,
        deleted_at: null,
      };
      return begin((rows) => [...rows, row]);
    },
    onError: rollback,
    onSettled: settle,
  });

  const update = useMutation({
    mutationFn: async (v: {
      id: string;
      patch: Pick<FoodLog, 'qty' | 'grams' | 'kcal' | 'protein_g' | 'fat_g' | 'carbs_g'>;
    }) => {
      const { error } = await updateFoodLog(v.id, v.patch);
      if (error) throw error;
    },
    onMutate: (v) => begin((rows) => rows.map((r) => (r.id === v.id ? { ...r, ...v.patch } : r))),
    onError: rollback,
    onSettled: settle,
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await softDeleteFoodLog(id);
      if (error) throw error;
    },
    onMutate: (id) => begin((rows) => rows.filter((r) => r.id !== id)),
    onError: rollback,
    onSettled: settle,
  });

  return { add, update, remove };
}
