import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { addUserFood, listUserFoods, softDeleteUserFood } from '../api/foods';
import type { UserFood, UserFoodInput } from '../api/foods';

const KEY = ['userFoods'] as const;

export function useUserFoods() {
  return useQuery({
    queryKey: KEY,
    queryFn: async (): Promise<UserFood[]> => {
      const { data, error } = await listUserFoods();
      if (error) throw error;
      return data as UserFood[];
    },
  });
}

export function useUserFoodMutations() {
  const qc = useQueryClient();
  const settle = () => {
    void qc.invalidateQueries({ queryKey: KEY });
    void qc.invalidateQueries({ queryKey: ['foodSearch'] });
  };
  const add = useMutation({
    mutationFn: async (f: UserFoodInput) => {
      const { error } = await addUserFood(f);
      if (error) throw error;
    },
    onSettled: settle,
  });
  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await softDeleteUserFood(id);
      if (error) throw error;
    },
    onSettled: settle,
  });
  return { add, remove };
}
