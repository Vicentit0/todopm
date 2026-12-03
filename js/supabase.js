import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

const SUPABASE_URL = "https://mgbvktbbwmzhizspxcom.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_pweEmUqfOmF3C0-tFWDSIg_iMcjhwOy";

export const supabase = createClient(
  SUPABASE_URL,
  SUPABASE_PUBLISHABLE_KEY
);
