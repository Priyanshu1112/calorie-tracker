import { supabase } from './client';
import type { Database } from '../types/db';

export type TrainingProgram = Database['public']['Tables']['training_programs']['Row'];
export type TemplateId = 'full_body_3' | 'upper_lower_4' | 'ppl_6' | 'home_3';

export async function getActiveProgram(userId: string) {
  return supabase
    .from('training_programs')
    .select('*')
    .eq('user_id', userId)
    .eq('active', true)
    .is('deleted_at', null)
    .maybeSingle();
}

// Only one active program per user is allowed, so deactivate the current one first.
export async function startProgram(templateId: TemplateId, startDate: string) {
  const { error: deactivateError } = await supabase
    .from('training_programs')
    .update({ active: false })
    .eq('active', true)
    .is('deleted_at', null);
  if (deactivateError) return { data: null, error: deactivateError };
  return supabase
    .from('training_programs')
    .upsert(
      { id: crypto.randomUUID(), template_id: templateId, start_date: startDate, active: true },
      { onConflict: 'id' },
    )
    .select()
    .single();
}

export async function endProgram(id: string) {
  return supabase
    .from('training_programs')
    .update({ active: false })
    .eq('id', id)
    .is('deleted_at', null)
    .select()
    .single();
}
