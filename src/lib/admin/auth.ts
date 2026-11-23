import "server-only";
import { redirect } from "next/navigation";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSessionClient } from "@/lib/supabase/server";

/**
 * Real authorisation, enforced on the server. Called by the admin layout AND by
 * every admin server action (hiding links or relying on proxy.ts is not enough).
 * Uses getUser(), which validates the token with Supabase, not just the cookie.
 */
export async function requireAdmin() {
  if (!isSupabaseConfigured()) redirect("/admin/login");
  const supabase = await createSessionClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/admin/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();
  if (profile?.role !== "admin") redirect("/admin/login");

  return { supabase, user };
}
