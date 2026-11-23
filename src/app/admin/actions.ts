"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/admin/auth";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSessionClient } from "@/lib/supabase/server";
import {
  ALLOWED_IMAGE_TYPES,
  MAX_IMAGE_BYTES,
  collectionSchema,
  productSchema,
  rupeesToPaise,
  variantSchema,
} from "@/lib/validation/admin";
import { ORDER_STATUSES } from "@/types";

const str = (f: FormData, k: string) => (f.get(k) as string | null)?.toString() ?? "";
const bool = (f: FormData, k: string) => f.get(k) === "on";
const back = (path: string, kind: "ok" | "error", msg: string): never =>
  redirect(`${path}${path.includes("?") ? "&" : "?"}${kind}=${encodeURIComponent(msg)}`);

function refreshStorefront() {
  revalidatePath("/", "layout");
}

/** Translate known database error codes into plain messages. */
function dbMessage(message: string): string {
  if (message.includes("publish_requires_primary_image")) return "Upload and set a primary image before publishing.";
  if (message.includes("cannot_delete_primary_image")) return "Unpublish the product before deleting its primary image.";
  if (/duplicate key|unique/i.test(message)) return "That slug or SKU is already in use.";
  if (/violates check/i.test(message)) return "A value is out of range (price must be positive, stock cannot be negative).";
  return "Something went wrong. Please try again.";
}

/* ----------------------------------------------------------------- auth */
export async function loginAction(formData: FormData) {
  if (!isSupabaseConfigured()) back("/admin/login", "error", "Supabase is not configured.");
  const supabase = await createSessionClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: str(formData, "email").trim(),
    password: str(formData, "password"),
  });
  // Same generic message for every failure: no account enumeration.
  if (error) back("/admin/login", "error", "Invalid email or password.");

  const { data: { user } } = await supabase.auth.getUser();
  const { data: profile } = user
    ? await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle()
    : { data: null };
  if (profile?.role !== "admin") {
    await supabase.auth.signOut();
    back("/admin/login", "error", "Invalid email or password.");
  }
  redirect("/admin");
}

export async function logoutAction() {
  const supabase = await createSessionClient();
  await supabase.auth.signOut();
  redirect("/admin/login");
}

/* ------------------------------------------------------------- products */
function parseProduct(formData: FormData) {
  return productSchema.safeParse({
    name: str(formData, "name"),
    slug: str(formData, "slug"),
    shortDescription: str(formData, "shortDescription") || undefined,
    description: str(formData, "description") || undefined,
    price: str(formData, "price"),
    compareAtPrice: str(formData, "compareAtPrice"),
    collectionId: str(formData, "collectionId"),
    tags: str(formData, "tags") || undefined,
    isFeatured: bool(formData, "isFeatured"),
    isPublished: bool(formData, "isPublished"),
  });
}

function productRow(d: NonNullable<ReturnType<typeof parseProduct>["data"]>) {
  const compare = d.compareAtPrice ? rupeesToPaise.safeParse(d.compareAtPrice) : null;
  return {
    name: d.name,
    slug: d.slug,
    short_description: d.shortDescription ?? null,
    description: d.description ?? null,
    price: d.price,
    compare_at_price: compare?.success ? compare.data : null,
    collection_id: d.collectionId || null,
    tags: (d.tags ?? "").split(",").map((t) => t.trim().toLowerCase()).filter(Boolean),
    is_featured: d.isFeatured,
    is_published: d.isPublished,
  };
}

export async function createProductAction(formData: FormData) {
  const { supabase } = await requireAdmin();
  const parsed = parseProduct(formData);
  if (!parsed.success) back("/admin/products/new", "error", parsed.error.issues[0].message);
  const row = productRow(parsed.data!);
  // A brand-new product has no image yet, so it is always created as a draft.
  const { data, error } = await supabase.from("products").insert({ ...row, is_published: false }).select("id").single();
  if (error) back("/admin/products/new", "error", dbMessage(error.message));
  refreshStorefront();
  redirect(`/admin/products/${data!.id}?ok=${encodeURIComponent("Product created. Add images and variants, then publish.")}`);
}

export async function updateProductAction(formData: FormData) {
  const { supabase } = await requireAdmin();
  const id = str(formData, "id");
  const path = `/admin/products/${id}`;
  const parsed = parseProduct(formData);
  if (!parsed.success) back(path, "error", parsed.error.issues[0].message);
  const { error } = await supabase.from("products").update(productRow(parsed.data!)).eq("id", id);
  if (error) back(path, "error", dbMessage(error.message));
  refreshStorefront();
  back(path, "ok", "Saved.");
}

export async function archiveProductAction(formData: FormData) {
  const { supabase } = await requireAdmin();
  const id = str(formData, "id");
  const restore = str(formData, "restore") === "1";
  const { error } = await supabase
    .from("products")
    .update({ is_archived: !restore, is_published: false })
    .eq("id", id);
  if (error) back(`/admin/products/${id}`, "error", dbMessage(error.message));
  refreshStorefront();
  back(`/admin/products/${id}`, "ok", restore ? "Restored as a draft." : "Archived.");
}

/* ------------------------------------------------------------- variants */
export async function addVariantAction(formData: FormData) {
  const { supabase } = await requireAdmin();
  const parsed = variantSchema.safeParse({
    productId: str(formData, "productId"),
    phoneModel: str(formData, "phoneModel"),
    colour: str(formData, "colour") || undefined,
    sku: str(formData, "sku") || undefined,
    stockQuantity: str(formData, "stockQuantity"),
    priceOverride: str(formData, "priceOverride") || undefined,
  });
  const path = `/admin/products/${str(formData, "productId")}`;
  if (!parsed.success) back(path, "error", parsed.error.issues[0].message);
  const d = parsed.data!;
  const override = d.priceOverride ? rupeesToPaise.safeParse(d.priceOverride) : null;
  if (override && !override.success) back(path, "error", "Price override: " + override.error.issues[0].message);

  const { error } = await supabase.from("product_variants").insert({
    product_id: d.productId,
    phone_model: d.phoneModel,
    colour: d.colour ?? null,
    sku: d.sku ?? null,
    stock_quantity: d.stockQuantity,
    price_override: override?.success ? override.data : null,
  });
  if (error) back(path, "error", dbMessage(error.message));
  refreshStorefront();
  back(path, "ok", "Variant added.");
}

export async function updateVariantAction(formData: FormData) {
  const { supabase } = await requireAdmin();
  const path = `/admin/products/${str(formData, "productId")}`;
  const stock = Number(str(formData, "stockQuantity"));
  if (!Number.isInteger(stock) || stock < 0 || stock > 100000) back(path, "error", "Stock must be a whole number, 0 or more.");
  const { error } = await supabase
    .from("product_variants")
    .update({ stock_quantity: stock, is_active: bool(formData, "isActive") })
    .eq("id", str(formData, "variantId"));
  if (error) back(path, "error", dbMessage(error.message));
  refreshStorefront();
  back(path, "ok", "Variant updated.");
}

/* --------------------------------------------------------------- images */
export async function uploadImageAction(formData: FormData) {
  const { supabase } = await requireAdmin();
  const productId = str(formData, "productId");
  const path = `/admin/products/${productId}`;
  const files = formData.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);
  if (files.length === 0) back(path, "error", "Choose at least one image.");

  const { data: existing } = await supabase.from("product_images").select("sort_order, is_primary").eq("product_id", productId);
  let order = Math.max(-1, ...(existing ?? []).map((i) => i.sort_order)) + 1;
  let hasPrimary = (existing ?? []).some((i) => i.is_primary);

  for (const file of files) {
    if (!(ALLOWED_IMAGE_TYPES as readonly string[]).includes(file.type)) back(path, "error", "Only JPEG, PNG, WebP or AVIF images are allowed.");
    if (file.size > MAX_IMAGE_BYTES) back(path, "error", "Each image must be 5 MB or smaller.");

    const ext = file.type.split("/")[1];
    const storagePath = `${productId}/${randomUUID()}.${ext}`;
    const { error: upErr } = await supabase.storage.from("product-images").upload(storagePath, file, { contentType: file.type });
    if (upErr) back(path, "error", "Upload failed. Please try again.");

    const { error } = await supabase.from("product_images").insert({
      product_id: productId,
      storage_path: storagePath,
      alt_text: str(formData, "altText") || null,
      sort_order: order++,
      is_primary: !hasPrimary,
    });
    if (error) {
      await supabase.storage.from("product-images").remove([storagePath]);
      back(path, "error", dbMessage(error.message));
    }
    hasPrimary = true;
  }
  refreshStorefront();
  back(path, "ok", "Image uploaded.");
}

export async function updateImageAction(formData: FormData) {
  const { supabase } = await requireAdmin();
  const path = `/admin/products/${str(formData, "productId")}`;
  const sort = Number(str(formData, "sortOrder"));
  const { error } = await supabase
    .from("product_images")
    .update({ alt_text: str(formData, "altText") || null, sort_order: Number.isInteger(sort) ? sort : 0 })
    .eq("id", str(formData, "imageId"));
  if (error) back(path, "error", dbMessage(error.message));
  refreshStorefront();
  back(path, "ok", "Image updated.");
}

export async function setPrimaryImageAction(formData: FormData) {
  const { supabase } = await requireAdmin();
  const path = `/admin/products/${str(formData, "productId")}`;
  const { error } = await supabase.rpc("admin_set_primary_image", { p_image_id: str(formData, "imageId") });
  if (error) back(path, "error", dbMessage(error.message));
  refreshStorefront();
  back(path, "ok", "Primary image set.");
}

export async function deleteImageAction(formData: FormData) {
  const { supabase } = await requireAdmin();
  const path = `/admin/products/${str(formData, "productId")}`;
  const id = str(formData, "imageId");
  const { data: img } = await supabase.from("product_images").select("storage_path").eq("id", id).maybeSingle();
  const { error } = await supabase.from("product_images").delete().eq("id", id);
  if (error) back(path, "error", dbMessage(error.message));
  if (img && !img.storage_path.startsWith("/")) await supabase.storage.from("product-images").remove([img.storage_path]);
  refreshStorefront();
  back(path, "ok", "Image deleted.");
}

/* ---------------------------------------------------------- collections */
export async function saveCollectionAction(formData: FormData) {
  const { supabase } = await requireAdmin();
  const parsed = collectionSchema.safeParse({
    name: str(formData, "name"),
    slug: str(formData, "slug"),
    description: str(formData, "description") || undefined,
    sortOrder: str(formData, "sortOrder") || "0",
    isActive: bool(formData, "isActive"),
  });
  if (!parsed.success) back("/admin/collections", "error", parsed.error.issues[0].message);
  const d = parsed.data!;
  const row = { name: d.name, slug: d.slug, description: d.description ?? null, sort_order: d.sortOrder, is_active: d.isActive };
  const id = str(formData, "id");
  const { error } = id
    ? await supabase.from("collections").update(row).eq("id", id)
    : await supabase.from("collections").insert(row);
  if (error) back("/admin/collections", "error", dbMessage(error.message));
  refreshStorefront();
  back("/admin/collections", "ok", "Saved.");
}

/* --------------------------------------------------------------- orders */
function orderMessage(message: string): string {
  const map: Record<string, string> = {
    payment_not_captured: "An online order can't be fulfilled until the payment is confirmed by Razorpay.",
    order_cancelled: "This order is already cancelled.",
    order_refunded: "This order has been refunded.",
    cod_already_recorded: "COD collection was already recorded.",
    not_a_cod_order: "Only cash-on-delivery orders can be marked collected.",
    forbidden: "You don't have permission to do that.",
  };
  return Object.entries(map).find(([k]) => message.includes(k))?.[1] ?? "Something went wrong. Please try again.";
}

export async function setOrderStatusAction(formData: FormData) {
  const { supabase } = await requireAdmin();
  const id = str(formData, "orderId");
  const status = str(formData, "status");
  const path = `/admin/orders/${id}`;
  if (!(ORDER_STATUSES as string[]).includes(status)) back(path, "error", "Invalid status.");
  const { error } = await supabase.rpc("admin_set_order_status", { p_order_id: id, p_status: status });
  if (error) back(path, "error", orderMessage(error.message));
  back(path, "ok", "Status updated.");
}

export async function recordCodAction(formData: FormData) {
  const { supabase } = await requireAdmin();
  const id = str(formData, "orderId");
  const { error } = await supabase.rpc("admin_record_cod_collection", { p_order_id: id });
  if (error) back(`/admin/orders/${id}`, "error", orderMessage(error.message));
  back(`/admin/orders/${id}`, "ok", "COD collection recorded.");
}

export async function setOrderNoteAction(formData: FormData) {
  const { supabase } = await requireAdmin();
  const id = str(formData, "orderId");
  const { error } = await supabase.rpc("admin_set_order_note", { p_order_id: id, p_note: str(formData, "note").slice(0, 2000) });
  if (error) back(`/admin/orders/${id}`, "error", orderMessage(error.message));
  back(`/admin/orders/${id}`, "ok", "Note saved.");
}

export async function clearReviewAction(formData: FormData) {
  const { supabase } = await requireAdmin();
  const id = str(formData, "orderId");
  const { error } = await supabase.rpc("admin_clear_review", { p_order_id: id });
  if (error) back(`/admin/orders/${id}`, "error", orderMessage(error.message));
  back(`/admin/orders/${id}`, "ok", "Review flag cleared.");
}
