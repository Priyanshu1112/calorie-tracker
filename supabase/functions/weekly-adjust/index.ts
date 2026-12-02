import { adminClient, userClient } from '../_shared/supabase.ts';
import { handler } from './handler.ts';

Deno.serve((req) => handler(req, { userClient, adminClient, now: () => new Date() }));
