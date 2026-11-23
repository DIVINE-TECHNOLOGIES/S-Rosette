import type { Metadata } from "next";
import { Flash } from "@/components/admin/Flash";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { loginAction } from "../actions";

export const metadata: Metadata = { title: "Admin sign in", robots: { index: false, follow: false } };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return (
    <div className="mx-auto w-full max-w-sm px-4 py-20">
      <h1 className="text-4xl">Admin</h1>
      {!isSupabaseConfigured() && (
        <p className="mt-4 border border-dashed border-line bg-cream p-3 text-sm">
          Supabase isn&apos;t configured yet, so sign-in is unavailable. See the README.
        </p>
      )}
      <form action={loginAction} className="mt-6 space-y-4">
        <Flash error={error} />
        <label className="block"><span className="mb-1 block text-sm">Email</span>
          <input name="email" type="email" required autoComplete="username" className="field" /></label>
        <label className="block"><span className="mb-1 block text-sm">Password</span>
          <input name="password" type="password" required autoComplete="current-password" className="field" /></label>
        <button className="btn w-full" type="submit">Sign in</button>
      </form>
    </div>
  );
}
