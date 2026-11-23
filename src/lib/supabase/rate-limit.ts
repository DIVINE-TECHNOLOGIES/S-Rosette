import "server-only";
import { createServiceClient } from "@/lib/supabase/admin";

/** Returns true if the request is allowed. Fails OPEN on infrastructure errors
 *  so a limiter outage can't take checkout down (the DB still enforces integrity). */
export async function allow(key: string, limit: number, windowSeconds: number): Promise<boolean> {
  const { data, error } = await createServiceClient().rpc("rate_limit_hit", {
    p_key: key,
    p_limit: limit,
    p_window_seconds: windowSeconds,
  });
  if (error) {
    console.error("rate limiter error", error.code);
    return true;
  }
  return data === true;
}
