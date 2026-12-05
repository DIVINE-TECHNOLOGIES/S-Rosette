import "server-only";
import { json } from "@/lib/request";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSessionClient } from "@/lib/supabase/server";

/** Admin guard for route handlers: JSON 401/403 instead of redirects. */
export async function requireAdminApi() {
  if (!isSupabaseConfigured()) return { error: json({ ok: false, code: "not_configured" }, 503) } as const;
  const supabase = await createSessionClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: json({ ok: false, code: "unauthenticated" }, 401) } as const;
  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
  if (profile?.role !== "admin") return { error: json({ ok: false, code: "forbidden" }, 403) } as const;
  return { supabase, user } as const;
}
