"use client";

import { deleteProductAction } from "@/app/admin/actions";

export function DeleteProductButton({ id, name }: { id: string; name: string }) {
  return (
    <form action={deleteProductAction} onSubmit={(e) => { if (!confirm(`Delete "${name}" for good? Its photos and video will be removed too. This cannot be undone.`)) e.preventDefault(); }}>
      <input type="hidden" name="id" value={id} />
      <button type="submit" aria-label={`Delete ${name}`} className="py-3 text-sm text-danger underline">Delete</button>
    </form>
  );
}