import { createClient } from "@supabase/supabase-js";

/**
 * Anonymous, cookie-free client for public catalogue reads. Safe for static
 * rendering. Row Level Security limits it to published products and active
 * collections — it can never read orders, customers or payments.
 */
export function createPublicClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}
