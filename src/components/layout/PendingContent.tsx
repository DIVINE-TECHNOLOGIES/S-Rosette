/**
 * Shown on pages whose copy must come from the client (policies, FAQ, etc.).
 * The spec forbids inventing delivery timelines, return terms, tax or legal
 * wording, so these render an honest placeholder until real text is supplied.
 */
export function PendingContent({
  title,
  needs,
}: {
  title: string;
  needs: string[];
}) {
  return (
    <div className="mx-auto max-w-3xl px-4 py-14">
      <h1 className="text-4xl">{title}</h1>
      <div className="mt-6 border border-dashed border-line bg-cream p-6 text-sm">
        <p className="font-medium">Content pending client approval</p>
        <p className="mt-1">This page will be completed once the store owner supplies:</p>
        <ul className="mt-2 list-disc pl-5">
          {needs.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}
