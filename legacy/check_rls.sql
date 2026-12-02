-- Run this in Supabase SQL Editor (Dashboard → SQL Editor)
-- This checks and fixes all RLS policies

-- 1. Check existing policies
SELECT schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
FROM pg_policies
WHERE schemaname = 'public';

