export function Flash({ ok, error }: { ok?: string; error?: string }) {
  if (!ok && !error) return null;
  return (
    <p role={error ? "alert" : "status"} className={`mb-4 border p-3 text-sm ${error ? "border-danger text-danger" : "border-sage"}`}>
      {error ?? ok}
    </p>
  );
}
