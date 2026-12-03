import { supabase } from './client';
import type { Database } from '../types/db';

export type MealTemplate = Database['public']['Tables']['meal_templates']['Row'];
export type MealTemplateInput = Omit<
  Database['public']['Tables']['meal_templates']['Insert'],
  'user_id'
>;
export type MealTemplateUpdate = Omit<
  Database['public']['Tables']['meal_templates']['Update'],
  'user_id'
>;
export type MealTemplateItem = Database['public']['Tables']['meal_template_items']['Row'];
export type MealTemplateItemInput = Omit<
  Database['public']['Tables']['meal_template_items']['Insert'],
  'user_id'
>;
export type MealTemplateItemUpdate = Omit<
  Database['public']['Tables']['meal_template_items']['Update'],
  'user_id'
>;

export async function listTemplates() {
  return supabase.from('meal_templates').select('*').is('deleted_at', null).order('name');
}

export async function addTemplate(t: MealTemplateInput) {
  return supabase.from('meal_templates').upsert(t, { onConflict: 'id' }).select().single();
}

export async function updateTemplate(id: string, t: MealTemplateUpdate) {
  return supabase
    .from('meal_templates')
    .update(t)
    .eq('id', id)
    .is('deleted_at', null)
    .select()
    .single();
}

export async function softDeleteTemplate(id: string) {
  return supabase
    .from('meal_templates')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', id);
}

export async function listTemplateItems(templateId: string) {
  return supabase
    .from('meal_template_items')
    .select('*')
    .eq('template_id', templateId)
    .is('deleted_at', null)
    .order('created_at');
}

export async function addTemplateItem(i: MealTemplateItemInput) {
  return supabase.from('meal_template_items').upsert(i, { onConflict: 'id' }).select().single();
}

export async function updateTemplateItem(id: string, i: MealTemplateItemUpdate) {
  return supabase
    .from('meal_template_items')
    .update(i)
    .eq('id', id)
    .is('deleted_at', null)
    .select()
    .single();
}

export async function listAllTemplateItems() {
  return supabase.from('meal_template_items').select('*').is('deleted_at', null);
}

/** Batch insert of template items (one request). */
export async function addTemplateItems(items: MealTemplateItemInput[]) {
  return supabase.from('meal_template_items').upsert(items, { onConflict: 'id' });
}

export async function softDeleteTemplateItem(id: string) {
  return supabase
    .from('meal_template_items')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', id);
}
