
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "adjustments": {
                  Row: {
                    "created_at": string,"deleted_at": string | null,"id": string,"inputs": NonNullable<Json>,"new_kcal": number | null,"old_kcal": number | null,"reason": string,"status": string,"updated_at": string,"user_id": string,"week_start": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"deleted_at"?: string | null,"id"?: string,"inputs": NonNullable<Json>,"new_kcal"?: number | null,"old_kcal"?: number | null,"reason": string,"status"?: string,"updated_at"?: string,"user_id"?: string,"week_start": string
                  }
                  Update: {
                    "created_at"?: string,"deleted_at"?: string | null,"id"?: string,"inputs"?: NonNullable<Json>,"new_kcal"?: number | null,"old_kcal"?: number | null,"reason"?: string,"status"?: string,"updated_at"?: string,"user_id"?: string,"week_start"?: string
                  }
                  Relationships: [
                    
                  ]
                },"anime_profiles": {
                  Row: {
                    "aura_color": string,"beard": string,"body_arm": number,"body_chest": number,"body_fat": number,"body_shoulder": number,"body_waist": number,"body_week": string | null,"created_at": string,"deleted_at": string | null,"enabled": boolean,"face_shape": string,"glasses": boolean,"hair_color": string,"hair_length": string,"id": string,"intensity": string,"outfit": string,"pose": string,"rank": string | null,"rank_week": string | null,"sfx": boolean,"skin_tone": number,"theme": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "aura_color"?: string,"beard"?: string,"body_arm"?: number,"body_chest"?: number,"body_fat"?: number,"body_shoulder"?: number,"body_waist"?: number,"body_week"?: string | null,"created_at"?: string,"deleted_at"?: string | null,"enabled"?: boolean,"face_shape"?: string,"glasses"?: boolean,"hair_color"?: string,"hair_length"?: string,"id"?: string,"intensity"?: string,"outfit"?: string,"pose"?: string,"rank"?: string | null,"rank_week"?: string | null,"sfx"?: boolean,"skin_tone"?: number,"theme"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "aura_color"?: string,"beard"?: string,"body_arm"?: number,"body_chest"?: number,"body_fat"?: number,"body_shoulder"?: number,"body_waist"?: number,"body_week"?: string | null,"created_at"?: string,"deleted_at"?: string | null,"enabled"?: boolean,"face_shape"?: string,"glasses"?: boolean,"hair_color"?: string,"hair_length"?: string,"id"?: string,"intensity"?: string,"outfit"?: string,"pose"?: string,"rank"?: string | null,"rank_week"?: string | null,"sfx"?: boolean,"skin_tone"?: number,"theme"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"community_comments": {
                  Row: {
                    "body": string,"created_at": string,"deleted_at": string | null,"dish_id": string,"hidden": boolean,"id": string,"report_count": number,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body": string,"created_at"?: string,"deleted_at"?: string | null,"dish_id": string,"hidden"?: boolean,"id"?: string,"report_count"?: number,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "body"?: string,"created_at"?: string,"deleted_at"?: string | null,"dish_id"?: string,"hidden"?: boolean,"id"?: string,"report_count"?: number,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "community_comments_dish_id_fkey"
      columns: ["dish_id"]
isOneToOne: false
      referencedRelation: "community_dishes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "community_comments_dish_id_fkey"
      columns: ["dish_id"]
isOneToOne: false
      referencedRelation: "community_dishes_public"
      referencedColumns: ["id"]
    }
                  ]
                },"community_dish_items": {
                  Row: {
                    "dish_id": string,"food_id": string,"grams": number,"id": string,"name_snapshot": string
                  }
                  ComputedFields: never
                  Insert: {
                    "dish_id": string,"food_id": string,"grams": number,"id"?: string,"name_snapshot": string
                  }
                  Update: {
                    "dish_id"?: string,"food_id"?: string,"grams"?: number,"id"?: string,"name_snapshot"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "community_dish_items_dish_id_fkey"
      columns: ["dish_id"]
isOneToOne: false
      referencedRelation: "community_dishes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "community_dish_items_dish_id_fkey"
      columns: ["dish_id"]
isOneToOne: false
      referencedRelation: "community_dishes_public"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "community_dish_items_food_id_fkey"
      columns: ["food_id"]
isOneToOne: false
      referencedRelation: "foods"
      referencedColumns: ["id"]
    }
                  ]
                },"community_dishes": {
                  Row: {
                    "author_id": string | null,"carbs_100g": number,"cooked_weight_g": number | null,"created_at": string,"deleted_at": string | null,"diet_tags": (string)[],"fat_100g": number,"fiber_100g": number,"hidden": boolean,"hidden_reason": string | null,"id": string,"ingredients_hash": string,"kcal_100g": number,"name": string,"normalized_name": string,"protein_100g": number,"rating_count": number,"rating_sum": number,"report_count": number,"servings": number | null,"show_author": boolean,"updated_at": string,"used_count": number
                  }
                  ComputedFields: never
                  Insert: {
                    "author_id"?: string | null,"carbs_100g": number,"cooked_weight_g"?: number | null,"created_at"?: string,"deleted_at"?: string | null,"diet_tags"?: (string)[],"fat_100g": number,"fiber_100g": number,"hidden"?: boolean,"hidden_reason"?: string | null,"id"?: string,"ingredients_hash": string,"kcal_100g": number,"name": string,"normalized_name": string,"protein_100g": number,"rating_count"?: number,"rating_sum"?: number,"report_count"?: number,"servings"?: number | null,"show_author": boolean,"updated_at"?: string,"used_count"?: number
                  }
                  Update: {
                    "author_id"?: string | null,"carbs_100g"?: number,"cooked_weight_g"?: number | null,"created_at"?: string,"deleted_at"?: string | null,"diet_tags"?: (string)[],"fat_100g"?: number,"fiber_100g"?: number,"hidden"?: boolean,"hidden_reason"?: string | null,"id"?: string,"ingredients_hash"?: string,"kcal_100g"?: number,"name"?: string,"normalized_name"?: string,"protein_100g"?: number,"rating_count"?: number,"rating_sum"?: number,"report_count"?: number,"servings"?: number | null,"show_author"?: boolean,"updated_at"?: string,"used_count"?: number
                  }
                  Relationships: [
                    
                  ]
                },"community_ratings": {
                  Row: {
                    "accuracy": number,"created_at": string,"deleted_at": string | null,"dish_id": string,"id": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "accuracy": number,"created_at"?: string,"deleted_at"?: string | null,"dish_id": string,"id"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "accuracy"?: number,"created_at"?: string,"deleted_at"?: string | null,"dish_id"?: string,"id"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "community_ratings_dish_id_fkey"
      columns: ["dish_id"]
isOneToOne: false
      referencedRelation: "community_dishes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "community_ratings_dish_id_fkey"
      columns: ["dish_id"]
isOneToOne: false
      referencedRelation: "community_dishes_public"
      referencedColumns: ["id"]
    }
                  ]
                },"community_reports": {
                  Row: {
                    "comment_id": string | null,"created_at": string,"deleted_at": string | null,"diet_comment_id": string | null,"diet_id": string | null,"dish_id": string | null,"id": string,"note": string | null,"reason": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "comment_id"?: string | null,"created_at"?: string,"deleted_at"?: string | null,"diet_comment_id"?: string | null,"diet_id"?: string | null,"dish_id"?: string | null,"id"?: string,"note"?: string | null,"reason": string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "comment_id"?: string | null,"created_at"?: string,"deleted_at"?: string | null,"diet_comment_id"?: string | null,"diet_id"?: string | null,"dish_id"?: string | null,"id"?: string,"note"?: string | null,"reason"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "community_reports_comment_id_fkey"
      columns: ["comment_id"]
isOneToOne: false
      referencedRelation: "community_comments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "community_reports_comment_id_fkey"
      columns: ["comment_id"]
isOneToOne: false
      referencedRelation: "community_comments_public"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "community_reports_diet_comment_id_fkey"
      columns: ["diet_comment_id"]
isOneToOne: false
      referencedRelation: "posted_diet_comments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "community_reports_diet_comment_id_fkey"
      columns: ["diet_comment_id"]
isOneToOne: false
      referencedRelation: "posted_diet_comments_public"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "community_reports_diet_id_fkey"
      columns: ["diet_id"]
isOneToOne: false
      referencedRelation: "posted_diets"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "community_reports_diet_id_fkey"
      columns: ["diet_id"]
isOneToOne: false
      referencedRelation: "posted_diets_public"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "community_reports_dish_id_fkey"
      columns: ["dish_id"]
isOneToOne: false
      referencedRelation: "community_dishes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "community_reports_dish_id_fkey"
      columns: ["dish_id"]
isOneToOne: false
      referencedRelation: "community_dishes_public"
      referencedColumns: ["id"]
    }
                  ]
                },"community_uses": {
                  Row: {
                    "created_at": string,"dish_id": string,"recipe_id": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"dish_id": string,"recipe_id"?: string | null,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"dish_id"?: string,"recipe_id"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "community_uses_dish_id_fkey"
      columns: ["dish_id"]
isOneToOne: false
      referencedRelation: "community_dishes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "community_uses_dish_id_fkey"
      columns: ["dish_id"]
isOneToOne: false
      referencedRelation: "community_dishes_public"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "community_uses_recipe_id_fkey"
      columns: ["recipe_id"]
isOneToOne: false
      referencedRelation: "recipes"
      referencedColumns: ["id"]
    }
                  ]
                },"day_status": {
                  Row: {
                    "complete": boolean,"created_at": string,"date": string,"deleted_at": string | null,"id": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "complete"?: boolean,"created_at"?: string,"date": string,"deleted_at"?: string | null,"id"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "complete"?: boolean,"created_at"?: string,"date"?: string,"deleted_at"?: string | null,"id"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"deletion_log": {
                  Row: {
                    "deleted_at": string,"id": string,"user_hash": string
                  }
                  ComputedFields: never
                  Insert: {
                    "deleted_at"?: string,"id"?: string,"user_hash": string
                  }
                  Update: {
                    "deleted_at"?: string,"id"?: string,"user_hash"?: string
                  }
                  Relationships: [
                    
                  ]
                },"exercises": {
                  Row: {
                    "created_at": string,"cues": (string)[],"description": string,"easier_id": string | null,"equipment": string,"harder_id": string | null,"id": string,"kind": string,"name": string,"primary_muscles": (string)[],"secondary_muscles": (string)[],"source": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"cues"?: (string)[],"description": string,"easier_id"?: string | null,"equipment": string,"harder_id"?: string | null,"id": string,"kind": string,"name": string,"primary_muscles": (string)[],"secondary_muscles"?: (string)[],"source"?: string
                  }
                  Update: {
                    "created_at"?: string,"cues"?: (string)[],"description"?: string,"easier_id"?: string | null,"equipment"?: string,"harder_id"?: string | null,"id"?: string,"kind"?: string,"name"?: string,"primary_muscles"?: (string)[],"secondary_muscles"?: (string)[],"source"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "exercises_easier_id_fkey"
      columns: ["easier_id"]
isOneToOne: false
      referencedRelation: "exercises"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "exercises_harder_id_fkey"
      columns: ["harder_id"]
isOneToOne: false
      referencedRelation: "exercises"
      referencedColumns: ["id"]
    }
                  ]
                },"follow_log": {
                  Row: {
                    "created_at": string,"follower_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"follower_id": string
                  }
                  Update: {
                    "created_at"?: string,"follower_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"follows": {
                  Row: {
                    "created_at": string,"followee_id": string,"follower_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"followee_id": string,"follower_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"followee_id"?: string,"follower_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"food_logs": {
                  Row: {
                    "carbs_g": number,"created_at": string,"date": string,"deleted_at": string | null,"fat_g": number,"food_id": string | null,"grams": number,"id": string,"kcal": number,"meal": string | null,"name_snapshot": string,"off_barcode": string | null,"protein_g": number,"qty": number,"quick_kcal": number | null,"unit": string,"unverified": boolean,"updated_at": string,"user_food_id": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "carbs_g": number,"created_at"?: string,"date": string,"deleted_at"?: string | null,"fat_g": number,"food_id"?: string | null,"grams": number,"id"?: string,"kcal": number,"meal"?: string | null,"name_snapshot": string,"off_barcode"?: string | null,"protein_g": number,"qty": number,"quick_kcal"?: number | null,"unit": string,"unverified"?: boolean,"updated_at"?: string,"user_food_id"?: string | null,"user_id"?: string
                  }
                  Update: {
                    "carbs_g"?: number,"created_at"?: string,"date"?: string,"deleted_at"?: string | null,"fat_g"?: number,"food_id"?: string | null,"grams"?: number,"id"?: string,"kcal"?: number,"meal"?: string | null,"name_snapshot"?: string,"off_barcode"?: string | null,"protein_g"?: number,"qty"?: number,"quick_kcal"?: number | null,"unit"?: string,"unverified"?: boolean,"updated_at"?: string,"user_food_id"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "food_logs_food_id_fkey"
      columns: ["food_id"]
isOneToOne: false
      referencedRelation: "foods"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "food_logs_off_barcode_fkey"
      columns: ["off_barcode"]
isOneToOne: false
      referencedRelation: "off_products"
      referencedColumns: ["barcode"]
    },{
      foreignKeyName: "food_logs_user_food_id_user_id_fkey"
      columns: ["user_food_id","user_id"]
isOneToOne: false
      referencedRelation: "user_foods"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"foods": {
                  Row: {
                    "carbs_100g": number,"created_at": string,"diet_tags": (string)[] | null,"fat_100g": number,"fiber_100g": number | null,"id": string,"kcal_100g": number,"name": string,"name_hi": string | null,"portions": NonNullable<Json>,"protein_100g": number,"search": unknown,"source": string,"source_type": string,"usda_fdc_id": number | null,"verified": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "carbs_100g": number,"created_at"?: string,"diet_tags"?: (string)[] | null,"fat_100g": number,"fiber_100g"?: number | null,"id"?: string,"kcal_100g": number,"name": string,"name_hi"?: string | null,"portions"?: NonNullable<Json>,"protein_100g": number,"search"?: never,"source": string,"source_type"?: string,"usda_fdc_id"?: number | null,"verified"?: boolean
                  }
                  Update: {
                    "carbs_100g"?: number,"created_at"?: string,"diet_tags"?: (string)[] | null,"fat_100g"?: number,"fiber_100g"?: number | null,"id"?: string,"kcal_100g"?: number,"name"?: string,"name_hi"?: string | null,"portions"?: NonNullable<Json>,"protein_100g"?: number,"search"?: never,"source"?: string,"source_type"?: string,"usda_fdc_id"?: number | null,"verified"?: boolean
                  }
                  Relationships: [
                    
                  ]
                },"meal_plan_items": {
                  Row: {
                    "carbs_g": number,"created_at": string,"day_index": number,"deleted_at": string | null,"fat_g": number,"food_id": string | null,"grams": number,"id": string,"kcal": number,"meal": string,"name_snapshot": string,"plan_id": string,"protein_g": number,"qty": number,"recipe_id": string | null,"unit": string,"updated_at": string,"user_food_id": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "carbs_g": number,"created_at"?: string,"day_index": number,"deleted_at"?: string | null,"fat_g": number,"food_id"?: string | null,"grams": number,"id"?: string,"kcal": number,"meal": string,"name_snapshot": string,"plan_id": string,"protein_g": number,"qty": number,"recipe_id"?: string | null,"unit": string,"updated_at"?: string,"user_food_id"?: string | null,"user_id"?: string
                  }
                  Update: {
                    "carbs_g"?: number,"created_at"?: string,"day_index"?: number,"deleted_at"?: string | null,"fat_g"?: number,"food_id"?: string | null,"grams"?: number,"id"?: string,"kcal"?: number,"meal"?: string,"name_snapshot"?: string,"plan_id"?: string,"protein_g"?: number,"qty"?: number,"recipe_id"?: string | null,"unit"?: string,"updated_at"?: string,"user_food_id"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "meal_plan_items_food_id_fkey"
      columns: ["food_id"]
isOneToOne: false
      referencedRelation: "foods"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "meal_plan_items_plan_id_user_id_fkey"
      columns: ["plan_id","user_id"]
isOneToOne: false
      referencedRelation: "meal_plans"
      referencedColumns: ["id","user_id"]
    },{
      foreignKeyName: "meal_plan_items_recipe_id_user_id_fkey"
      columns: ["recipe_id","user_id"]
isOneToOne: false
      referencedRelation: "recipes"
      referencedColumns: ["id","user_id"]
    },{
      foreignKeyName: "meal_plan_items_user_food_id_user_id_fkey"
      columns: ["user_food_id","user_id"]
isOneToOne: false
      referencedRelation: "user_foods"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"meal_plans": {
                  Row: {
                    "created_at": string,"deleted_at": string | null,"diet_type": string,"id": string,"target_carbs_g": number,"target_fat_g": number,"target_kcal": number,"target_protein_g": number,"updated_at": string,"user_id": string,"week_start": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"deleted_at"?: string | null,"diet_type": string,"id"?: string,"target_carbs_g": number,"target_fat_g": number,"target_kcal": number,"target_protein_g": number,"updated_at"?: string,"user_id"?: string,"week_start": string
                  }
                  Update: {
                    "created_at"?: string,"deleted_at"?: string | null,"diet_type"?: string,"id"?: string,"target_carbs_g"?: number,"target_fat_g"?: number,"target_kcal"?: number,"target_protein_g"?: number,"updated_at"?: string,"user_id"?: string,"week_start"?: string
                  }
                  Relationships: [
                    
                  ]
                },"meal_template_items": {
                  Row: {
                    "created_at": string,"deleted_at": string | null,"food_id": string | null,"grams": number,"id": string,"qty": number,"template_id": string,"unit": string,"updated_at": string,"user_food_id": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"deleted_at"?: string | null,"food_id"?: string | null,"grams": number,"id"?: string,"qty": number,"template_id": string,"unit": string,"updated_at"?: string,"user_food_id"?: string | null,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"deleted_at"?: string | null,"food_id"?: string | null,"grams"?: number,"id"?: string,"qty"?: number,"template_id"?: string,"unit"?: string,"updated_at"?: string,"user_food_id"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "meal_template_items_food_id_fkey"
      columns: ["food_id"]
isOneToOne: false
      referencedRelation: "foods"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "meal_template_items_template_id_user_id_fkey"
      columns: ["template_id","user_id"]
isOneToOne: false
      referencedRelation: "meal_templates"
      referencedColumns: ["id","user_id"]
    },{
      foreignKeyName: "meal_template_items_user_food_id_user_id_fkey"
      columns: ["user_food_id","user_id"]
isOneToOne: false
      referencedRelation: "user_foods"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"meal_templates": {
                  Row: {
                    "created_at": string,"deleted_at": string | null,"id": string,"name": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"deleted_at"?: string | null,"id"?: string,"name": string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"deleted_at"?: string | null,"id"?: string,"name"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"measurements": {
                  Row: {
                    "arm_cm": number | null,"chest_cm": number | null,"created_at": string,"date": string,"deleted_at": string | null,"id": string,"shoulder_cm": number | null,"updated_at": string,"user_id": string,"waist_cm": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "arm_cm"?: number | null,"chest_cm"?: number | null,"created_at"?: string,"date": string,"deleted_at"?: string | null,"id"?: string,"shoulder_cm"?: number | null,"updated_at"?: string,"user_id"?: string,"waist_cm"?: number | null
                  }
                  Update: {
                    "arm_cm"?: number | null,"chest_cm"?: number | null,"created_at"?: string,"date"?: string,"deleted_at"?: string | null,"id"?: string,"shoulder_cm"?: number | null,"updated_at"?: string,"user_id"?: string,"waist_cm"?: number | null
                  }
                  Relationships: [
                    
                  ]
                },"moderation_words": {
                  Row: {
                    "word": string
                  }
                  ComputedFields: never
                  Insert: {
                    "word": string
                  }
                  Update: {
                    "word"?: string
                  }
                  Relationships: [
                    
                  ]
                },"off_products": {
                  Row: {
                    "barcode": string,"brand": string | null,"carbs_100g": number,"fat_100g": number,"fetched_at": string,"fiber_100g": number | null,"kcal_100g": number,"name": string,"protein_100g": number,"serving_g": number | null,"source": string,"verified": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "barcode": string,"brand"?: string | null,"carbs_100g": number,"fat_100g": number,"fetched_at"?: string,"fiber_100g"?: number | null,"kcal_100g": number,"name": string,"protein_100g": number,"serving_g"?: number | null,"source"?: string,"verified"?: boolean
                  }
                  Update: {
                    "barcode"?: string,"brand"?: string | null,"carbs_100g"?: number,"fat_100g"?: number,"fetched_at"?: string,"fiber_100g"?: number | null,"kcal_100g"?: number,"name"?: string,"protein_100g"?: number,"serving_g"?: number | null,"source"?: string,"verified"?: boolean
                  }
                  Relationships: [
                    
                  ]
                },"parq_responses": {
                  Row: {
                    "answers": (boolean)[],"any_yes": boolean | null,"created_at": string,"deleted_at": string | null,"doctor_cleared": boolean,"id": string,"updated_at": string,"user_id": string,"version": string
                  }
                  ComputedFields: never
                  Insert: {
                    "answers": (boolean)[],"any_yes"?: never,"created_at"?: string,"deleted_at"?: string | null,"doctor_cleared"?: boolean,"id"?: string,"updated_at"?: string,"user_id"?: string,"version"?: string
                  }
                  Update: {
                    "answers"?: (boolean)[],"any_yes"?: never,"created_at"?: string,"deleted_at"?: string | null,"doctor_cleared"?: boolean,"id"?: string,"updated_at"?: string,"user_id"?: string,"version"?: string
                  }
                  Relationships: [
                    
                  ]
                },"posted_diet_comments": {
                  Row: {
                    "body": string,"created_at": string,"deleted_at": string | null,"diet_id": string,"hidden": boolean,"id": string,"report_count": number,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body": string,"created_at"?: string,"deleted_at"?: string | null,"diet_id": string,"hidden"?: boolean,"id"?: string,"report_count"?: number,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "body"?: string,"created_at"?: string,"deleted_at"?: string | null,"diet_id"?: string,"hidden"?: boolean,"id"?: string,"report_count"?: number,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "posted_diet_comments_diet_id_fkey"
      columns: ["diet_id"]
isOneToOne: false
      referencedRelation: "posted_diets"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "posted_diet_comments_diet_id_fkey"
      columns: ["diet_id"]
isOneToOne: false
      referencedRelation: "posted_diets_public"
      referencedColumns: ["id"]
    }
                  ]
                },"posted_diet_items": {
                  Row: {
                    "day_index": number,"diet_id": string,"food_id": string,"grams": number,"id": string,"meal": string,"name_snapshot": string
                  }
                  ComputedFields: never
                  Insert: {
                    "day_index": number,"diet_id": string,"food_id": string,"grams": number,"id"?: string,"meal": string,"name_snapshot": string
                  }
                  Update: {
                    "day_index"?: number,"diet_id"?: string,"food_id"?: string,"grams"?: number,"id"?: string,"meal"?: string,"name_snapshot"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "posted_diet_items_diet_id_fkey"
      columns: ["diet_id"]
isOneToOne: false
      referencedRelation: "posted_diets"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "posted_diet_items_diet_id_fkey"
      columns: ["diet_id"]
isOneToOne: false
      referencedRelation: "posted_diets_public"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "posted_diet_items_food_id_fkey"
      columns: ["food_id"]
isOneToOne: false
      referencedRelation: "foods"
      referencedColumns: ["id"]
    }
                  ]
                },"posted_diet_ratings": {
                  Row: {
                    "created_at": string,"diet_id": string,"id": string,"updated_at": string,"useful": number,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"diet_id": string,"id"?: string,"updated_at"?: string,"useful": number,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"diet_id"?: string,"id"?: string,"updated_at"?: string,"useful"?: number,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "posted_diet_ratings_diet_id_fkey"
      columns: ["diet_id"]
isOneToOne: false
      referencedRelation: "posted_diets"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "posted_diet_ratings_diet_id_fkey"
      columns: ["diet_id"]
isOneToOne: false
      referencedRelation: "posted_diets_public"
      referencedColumns: ["id"]
    }
                  ]
                },"posted_diets": {
                  Row: {
                    "author_id": string,"avg_carbs_g": number,"avg_fat_g": number,"avg_protein_g": number,"created_at": string,"day_kcal": (number)[],"deleted_at": string | null,"description": string | null,"diet_type": string,"for_sex": string,"hidden": boolean,"hidden_reason": string | null,"id": string,"rating_count": number,"rating_sum": number,"report_count": number,"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "author_id": string,"avg_carbs_g": number,"avg_fat_g": number,"avg_protein_g": number,"created_at"?: string,"day_kcal": (number)[],"deleted_at"?: string | null,"description"?: string | null,"diet_type": string,"for_sex": string,"hidden"?: boolean,"hidden_reason"?: string | null,"id"?: string,"rating_count"?: number,"rating_sum"?: number,"report_count"?: number,"title": string,"updated_at"?: string
                  }
                  Update: {
                    "author_id"?: string,"avg_carbs_g"?: number,"avg_fat_g"?: number,"avg_protein_g"?: number,"created_at"?: string,"day_kcal"?: (number)[],"deleted_at"?: string | null,"description"?: string | null,"diet_type"?: string,"for_sex"?: string,"hidden"?: boolean,"hidden_reason"?: string | null,"id"?: string,"rating_count"?: number,"rating_sum"?: number,"report_count"?: number,"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"profiles": {
                  Row: {
                    "activity": string,"allergies": (string)[],"consent_at": string | null,"consent_version": string | null,"created_at": string,"diet_type": string,"dob": string,"goal": string,"height_cm": number,"inactivity_notice_at": string | null,"last_active_at": string,"physique_goal": string,"safety_flags": (string)[],"sex": string,"timezone": string,"updated_at": string,"user_id": string,"waist_cm": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "activity": string,"allergies"?: (string)[],"consent_at"?: string | null,"consent_version"?: string | null,"created_at"?: string,"diet_type": string,"dob": string,"goal": string,"height_cm": number,"inactivity_notice_at"?: string | null,"last_active_at"?: string,"physique_goal": string,"safety_flags"?: (string)[],"sex": string,"timezone"?: string,"updated_at"?: string,"user_id"?: string,"waist_cm"?: number | null
                  }
                  Update: {
                    "activity"?: string,"allergies"?: (string)[],"consent_at"?: string | null,"consent_version"?: string | null,"created_at"?: string,"diet_type"?: string,"dob"?: string,"goal"?: string,"height_cm"?: number,"inactivity_notice_at"?: string | null,"last_active_at"?: string,"physique_goal"?: string,"safety_flags"?: (string)[],"sex"?: string,"timezone"?: string,"updated_at"?: string,"user_id"?: string,"waist_cm"?: number | null
                  }
                  Relationships: [
                    
                  ]
                },"public_profiles": {
                  Row: {
                    "bio": string | null,"created_at": string,"display_name": string,"mode": string,"public_consent_at": string | null,"role": string,"role_verified": boolean,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "bio"?: string | null,"created_at"?: string,"display_name": string,"mode"?: string,"public_consent_at"?: string | null,"role"?: string,"role_verified"?: boolean,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "bio"?: string | null,"created_at"?: string,"display_name"?: string,"mode"?: string,"public_consent_at"?: string | null,"role"?: string,"role_verified"?: boolean,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"push_subscriptions": {
                  Row: {
                    "auth": string,"created_at": string,"deleted_at": string | null,"endpoint": string,"id": string,"last_sent_on": string | null,"p256dh": string,"remind_at": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "auth": string,"created_at"?: string,"deleted_at"?: string | null,"endpoint": string,"id"?: string,"last_sent_on"?: string | null,"p256dh": string,"remind_at"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "auth"?: string,"created_at"?: string,"deleted_at"?: string | null,"endpoint"?: string,"id"?: string,"last_sent_on"?: string | null,"p256dh"?: string,"remind_at"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"recipe_items": {
                  Row: {
                    "created_at": string,"deleted_at": string | null,"food_id": string | null,"grams": number,"id": string,"qty": number,"recipe_id": string,"unit": string,"updated_at": string,"user_food_id": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"deleted_at"?: string | null,"food_id"?: string | null,"grams": number,"id"?: string,"qty": number,"recipe_id": string,"unit": string,"updated_at"?: string,"user_food_id"?: string | null,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"deleted_at"?: string | null,"food_id"?: string | null,"grams"?: number,"id"?: string,"qty"?: number,"recipe_id"?: string,"unit"?: string,"updated_at"?: string,"user_food_id"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "recipe_items_food_id_fkey"
      columns: ["food_id"]
isOneToOne: false
      referencedRelation: "foods"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "recipe_items_recipe_id_user_id_fkey"
      columns: ["recipe_id","user_id"]
isOneToOne: false
      referencedRelation: "recipes"
      referencedColumns: ["id","user_id"]
    },{
      foreignKeyName: "recipe_items_user_food_id_user_id_fkey"
      columns: ["user_food_id","user_id"]
isOneToOne: false
      referencedRelation: "user_foods"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"recipes": {
                  Row: {
                    "cooked_weight_g": number | null,"created_at": string,"deleted_at": string | null,"id": string,"name": string,"oil_answered": boolean,"servings": number,"updated_at": string,"user_food_id": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "cooked_weight_g"?: number | null,"created_at"?: string,"deleted_at"?: string | null,"id"?: string,"name": string,"oil_answered"?: boolean,"servings": number,"updated_at"?: string,"user_food_id"?: string | null,"user_id"?: string
                  }
                  Update: {
                    "cooked_weight_g"?: number | null,"created_at"?: string,"deleted_at"?: string | null,"id"?: string,"name"?: string,"oil_answered"?: boolean,"servings"?: number,"updated_at"?: string,"user_food_id"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "recipes_user_food_id_user_id_fkey"
      columns: ["user_food_id","user_id"]
isOneToOne: false
      referencedRelation: "user_foods"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"targets": {
                  Row: {
                    "carbs_g": number | null,"created_at": string,"date_from": string,"deleted_at": string | null,"fat_g": number | null,"hidden": boolean,"id": string,"kcal": number | null,"protein_g": number | null,"source": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "carbs_g"?: number | null,"created_at"?: string,"date_from": string,"deleted_at"?: string | null,"fat_g"?: number | null,"hidden"?: boolean,"id"?: string,"kcal"?: number | null,"protein_g"?: number | null,"source": string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "carbs_g"?: number | null,"created_at"?: string,"date_from"?: string,"deleted_at"?: string | null,"fat_g"?: number | null,"hidden"?: boolean,"id"?: string,"kcal"?: number | null,"protein_g"?: number | null,"source"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"training_programs": {
                  Row: {
                    "active": boolean,"created_at": string,"deleted_at": string | null,"id": string,"start_date": string,"template_id": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"created_at"?: string,"deleted_at"?: string | null,"id"?: string,"start_date": string,"template_id": string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "active"?: boolean,"created_at"?: string,"deleted_at"?: string | null,"id"?: string,"start_date"?: string,"template_id"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"training_suggestions": {
                  Row: {
                    "created_at": string,"deleted_at": string | null,"exercise_id": string | null,"from_kg": number | null,"id": string,"kind": string,"responded_at": string | null,"status": string,"to_exercise_id": string | null,"to_kg": number | null,"updated_at": string,"user_id": string,"week_start": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"deleted_at"?: string | null,"exercise_id"?: string | null,"from_kg"?: number | null,"id"?: string,"kind": string,"responded_at"?: string | null,"status"?: string,"to_exercise_id"?: string | null,"to_kg"?: number | null,"updated_at"?: string,"user_id"?: string,"week_start": string
                  }
                  Update: {
                    "created_at"?: string,"deleted_at"?: string | null,"exercise_id"?: string | null,"from_kg"?: number | null,"id"?: string,"kind"?: string,"responded_at"?: string | null,"status"?: string,"to_exercise_id"?: string | null,"to_kg"?: number | null,"updated_at"?: string,"user_id"?: string,"week_start"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "training_suggestions_exercise_id_fkey"
      columns: ["exercise_id"]
isOneToOne: false
      referencedRelation: "exercises"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "training_suggestions_to_exercise_id_fkey"
      columns: ["to_exercise_id"]
isOneToOne: false
      referencedRelation: "exercises"
      referencedColumns: ["id"]
    }
                  ]
                },"user_bans": {
                  Row: {
                    "created_at": string,"reason": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"reason": string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"reason"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"user_foods": {
                  Row: {
                    "carbs_100g": number,"created_at": string,"deleted_at": string | null,"diet_tags": (string)[] | null,"fat_100g": number,"fiber_100g": number | null,"id": string,"kcal_100g": number,"name": string,"name_hi": string | null,"portions": NonNullable<Json>,"protein_100g": number,"recipe_id": string | null,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "carbs_100g": number,"created_at"?: string,"deleted_at"?: string | null,"diet_tags"?: (string)[] | null,"fat_100g": number,"fiber_100g"?: number | null,"id"?: string,"kcal_100g": number,"name": string,"name_hi"?: string | null,"portions"?: NonNullable<Json>,"protein_100g": number,"recipe_id"?: string | null,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "carbs_100g"?: number,"created_at"?: string,"deleted_at"?: string | null,"diet_tags"?: (string)[] | null,"fat_100g"?: number,"fiber_100g"?: number | null,"id"?: string,"kcal_100g"?: number,"name"?: string,"name_hi"?: string | null,"portions"?: NonNullable<Json>,"protein_100g"?: number,"recipe_id"?: string | null,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "user_foods_recipe_fk"
      columns: ["recipe_id"]
isOneToOne: false
      referencedRelation: "recipes"
      referencedColumns: ["id"]
    }
                  ]
                },"weights": {
                  Row: {
                    "created_at": string,"date": string,"deleted_at": string | null,"id": string,"kg": number,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"date": string,"deleted_at"?: string | null,"id"?: string,"kg": number,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"date"?: string,"deleted_at"?: string | null,"id"?: string,"kg"?: number,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"workout_sessions": {
                  Row: {
                    "created_at": string,"date": string,"day_key": string,"deleted_at": string | null,"deload": boolean,"finished_at": string | null,"id": string,"program_id": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"date": string,"day_key": string,"deleted_at"?: string | null,"deload"?: boolean,"finished_at"?: string | null,"id"?: string,"program_id": string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"date"?: string,"day_key"?: string,"deleted_at"?: string | null,"deload"?: boolean,"finished_at"?: string | null,"id"?: string,"program_id"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "workout_sessions_program_id_user_id_fkey"
      columns: ["program_id","user_id"]
isOneToOne: false
      referencedRelation: "training_programs"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"workout_sets": {
                  Row: {
                    "created_at": string,"deleted_at": string | null,"exercise_id": string,"id": string,"kg": number,"reps": number,"session_id": string,"set_index": number,"updated_at": string,"user_id": string,"warmup": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"deleted_at"?: string | null,"exercise_id": string,"id"?: string,"kg"?: number,"reps": number,"session_id": string,"set_index": number,"updated_at"?: string,"user_id"?: string,"warmup"?: boolean
                  }
                  Update: {
                    "created_at"?: string,"deleted_at"?: string | null,"exercise_id"?: string,"id"?: string,"kg"?: number,"reps"?: number,"session_id"?: string,"set_index"?: number,"updated_at"?: string,"user_id"?: string,"warmup"?: boolean
                  }
                  Relationships: [
                    {
      foreignKeyName: "workout_sets_exercise_id_fkey"
      columns: ["exercise_id"]
isOneToOne: false
      referencedRelation: "exercises"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "workout_sets_session_id_user_id_fkey"
      columns: ["session_id","user_id"]
isOneToOne: false
      referencedRelation: "workout_sessions"
      referencedColumns: ["id","user_id"]
    }
                  ]
                }
          }
          Views: {
            "community_comments_public": {
                  Row: {
                    "body": string,"created_at": string,"dish_id": string,"hidden": boolean,"id": string,"is_mine": boolean | null
                  }
                  ComputedFields: never
                  Insert: {
                           "body"?: string | null,"created_at"?: string | null,"dish_id"?: string | null,"hidden"?: boolean | null,"id"?: string | null,"is_mine"?: never
                         }
                        Update: {
                           "body"?: string | null,"created_at"?: string | null,"dish_id"?: string | null,"hidden"?: boolean | null,"id"?: string | null,"is_mine"?: never
                         }
                        Relationships: [
                    {
      foreignKeyName: "community_comments_dish_id_fkey"
      columns: ["dish_id"]
isOneToOne: false
      referencedRelation: "community_dishes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "community_comments_dish_id_fkey"
      columns: ["dish_id"]
isOneToOne: false
      referencedRelation: "community_dishes_public"
      referencedColumns: ["id"]
    }
                  ]
                },"community_dishes_public": {
                  Row: {
                    "author_label": string | null,"avg_accuracy": number | null,"carbs_100g": number,"cooked_weight_g": number | null,"created_at": string,"diet_tags": (string)[],"fat_100g": number,"fiber_100g": number,"hidden": boolean,"hidden_reason": string | null,"id": string,"ingredients_hash": string,"is_mine": boolean | null,"kcal_100g": number,"name": string,"normalized_name": string,"protein_100g": number,"rating_count": number,"rating_sum": number,"servings": number | null,"show_author": boolean,"updated_at": string,"used_count": number
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                },"posted_diet_comments_public": {
                  Row: {
                    "body": string,"created_at": string,"diet_id": string,"hidden": boolean,"id": string,"is_mine": boolean | null
                  }
                  ComputedFields: never
                  Insert: {
                           "body"?: string | null,"created_at"?: string | null,"diet_id"?: string | null,"hidden"?: boolean | null,"id"?: string | null,"is_mine"?: never
                         }
                        Update: {
                           "body"?: string | null,"created_at"?: string | null,"diet_id"?: string | null,"hidden"?: boolean | null,"id"?: string | null,"is_mine"?: never
                         }
                        Relationships: [
                    {
      foreignKeyName: "posted_diet_comments_diet_id_fkey"
      columns: ["diet_id"]
isOneToOne: false
      referencedRelation: "posted_diets"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "posted_diet_comments_diet_id_fkey"
      columns: ["diet_id"]
isOneToOne: false
      referencedRelation: "posted_diets_public"
      referencedColumns: ["id"]
    }
                  ]
                },"posted_diets_public": {
                  Row: {
                    "author_name": string | null,"author_role": string | null,"author_role_verified": boolean | null,"avg_carbs_g": number,"avg_fat_g": number,"avg_protein_g": number,"avg_rating": number | null,"created_at": string,"day_kcal": (number)[],"description": string | null,"diet_type": string,"for_sex": string,"hidden": boolean,"hidden_reason": string | null,"id": string,"is_mine": boolean | null,"rating_count": number,"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                }
          }
          Functions: {
            "cache_off_product":
{ Args: { "p": Json }; Returns: undefined
                           },
"comment_diet":
{ Args: { "p_body": string,"p_id": string }; Returns: string
                           },
"comment_dish":
{ Args: { "p_body": string,"p_id": string }; Returns: string
                           },
"community_guard":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"consent_at_least":
{ Args: { "p_minimum": string,"p_version": string }; Returns: boolean
                           },
"copy_diet_to_plan":
{ Args: { "p_id": string,"p_week_start": string }; Returns: string
                           },
"delete_comment":
{ Args: { "p_id": string }; Returns: undefined
                           },
"delete_diet_comment":
{ Args: { "p_id": string }; Returns: undefined
                           },
"diet_guard":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"export_my_community_dishes":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"export_my_follows":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"export_my_posted_diets":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"has_blocked_word":
{ Args: { "t": string }; Returns: boolean
                           },
"is_banned":
{ Args: { "uid": string }; Returns: boolean
                           },
"is_flagged":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"normalize_dish_name":
{ Args: { "n": string }; Returns: string
                           },
"posted_diet_kcal_ok":
{ Args: { "k": (number)[],"sex": string }; Returns: boolean
                           },
"profile_counts":
{ Args: { "p_user": string }; Returns: {
              "followers": number,"following": number
            }[]
                           },
"profile_dishes":
{ Args: { "p_user": string }; Returns: {
              "id": string,"name": string,"used_count": number
            }[]
                           },
"publish_diet":
{ Args: { "p": Json }; Returns: string
                           },
"purge_soft_deleted":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"rate_diet":
{ Args: { "p_id": string,"p_useful": number }; Returns: undefined
                           },
"rate_dish":
{ Args: { "p_accuracy": number,"p_id": string }; Returns: undefined
                           },
"report_item":
{ Args: { "p_comment_id"?: string,"p_diet_comment_id"?: string,"p_diet_id"?: string,"p_dish_id"?: string,"p_note"?: string,"p_reason"?: string }; Returns: undefined
                           },
"respond_adjustment":
{ Args: { "p_accept": boolean,"p_id": string }; Returns: undefined
                           },
"save_recipe":
{ Args: { "p": Json }; Returns: string
                           },
"search_profiles":
{ Args: { "p_q": string,"p_role"?: string }; Returns: {
              "bio": string,"display_name": string,"followers": number,"role": string,"role_verified": boolean,"user_id": string
            }[]
                           },
"share_recipe":
{ Args: { "p_recipe_id": string,"p_show_author": boolean }; Returns: string
                           },
"unpublish_diet":
{ Args: { "p_id": string }; Returns: undefined
                           },
"unshare_dish":
{ Args: { "p_id": string }; Returns: undefined
                           },
"use_dish":
{ Args: { "p_id": string }; Returns: string
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            
          }
        }
} as const
