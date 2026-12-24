"use server";

import { z } from "zod";
import { randomUUID } from "node:crypto";
import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/admin/auth";
import { PRODUCT_IMAGE_BUCKET, PRODUCT_VIDEO_BUCKET, isSupabaseConfigured } from "@/lib/supabase/config";
import { createSessionClient } from "@/lib/supabase/server";
import {
  ALLOWED_IMAGE_TYPES,
  MAX_IMAGE_BYTES,
  collectionSchema,
  productSchema, newProductSchema, imagePath, videoPath,
  rupeesToPaise,
  variantSchema,
} from "@/lib/validation/admin";
import { isValidUpiId } from "@/lib/payments/upi";
import { markCodPaid, markRefunded, mapDbError, rejectPayment, verifyPayment, type Outcome } from "@/services/payments";
import { ORDER_STATUSES } from "@/types";

const str = (f: FormData, k: string) => (f.get(k) as string | null)?.toString() ?? "";
const bool = (f: FormData, k: string) => f.get(k) === "on";
const back = (path: string, kind: "ok" | "error", msg: string): never =>
  redirect(`${path}${path.includes("?") ? "&" : "?"}${kind}=${encodeURIComponent(msg)}`);

function refreshStorefront() {
  updateTag("catalog");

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
function slugBase(name: string): string {
  const s = name.toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 70).replace(/-$/, "");
  return s || "item";
}
async function uniqueSlug(supabase: Awaited<ReturnType<typeof requireAdmin>>["supabase"], table: "products" | "collections", name: string): Promise<string> {
  const base = slugBase(name);
  for (let i = 0; i < 50; i++) {
    const candidate = i === 0 ? base : `${base}-${i + 1}`;
    const { data } = await supabase.from(table).select("id").eq("slug", candidate).maybeSingle();
    if (!data) return candidate;
  }
  return `${base}-${Date.now()}`;
}

/* ------------------------------------------------------------- products */
function parseProduct(formData: FormData) {
  return productSchema.safeParse({
    name: str(formData, "name"),
    slug: "auto",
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

export type UploadRequest = { kind: "image" | "video"; type: string; size: number };

export async function createUploadTicketsAction(files: UploadRequest[]) {
  const { supabase } = await requireAdmin();
  const parsed = z.array(z.object({
    kind: z.enum(["image", "video"]), type: z.string(), size: z.number().int().positive(),
  })).min(1).max(51).safeParse(files);
  if (!parsed.success) return { ok: false as const, error: "Check the number and size of the files." };

  const tickets = [];
  for (const file of parsed.data) {
    const video = file.kind === "video";
    const types: readonly string[] = video ? ["video/mp4", "video/webm", "video/quicktime"] : ALLOWED_IMAGE_TYPES;
    if (!types.includes(file.type) || file.size > (video ? 30 * 1024 * 1024 : MAX_IMAGE_BYTES)) {
      return { ok: false as const, error: video
        ? "Choose an MP4, WebM or MOV video up to 30 MB."
        : "Choose JPEG, PNG, WebP or AVIF photos up to 5 MB each after resizing." };
    }
    const bucket = video ? PRODUCT_VIDEO_BUCKET : PRODUCT_IMAGE_BUCKET;
    const ext = file.type === "video/quicktime" ? "mov" : file.type.split("/")[1];
    const path = `uploads/${randomUUID()}.${ext}`;
    const { data, error } = await supabase.storage.from(bucket).createSignedUploadUrl(path);
    if (error) return { ok: false as const, error: "Could not start the upload. Check storage settings and try again." };
    tickets.push({ bucket, path, token: data.token });
  }
  return { ok: true as const, tickets };
}

export async function createFullProductAction(input: z.input<typeof newProductSchema>) {
  const { supabase } = await requireAdmin();
  const result = newProductSchema.safeParse(input);
  if (!result.success) return { ok: false as const, error: result.error.issues[0].message };
  const d = result.data;
  const slug = await uniqueSlug(supabase, "products", d.name);
  const details = productRow({ ...d, slug, isPublished: d.publish, isFeatured: false });
  const { error } = await supabase.rpc("create_full_product", {
    details: { ...details, slug, video_path: d.videoPath },
    models: d.models, colours: d.colours.map(c => c.name), stock: d.stock,
    photos: [
      ...d.photoPaths.map(path => ({ path })),
      ...d.colours.flatMap(c => c.photoPath ? [{ path: c.photoPath, colour: c.name }] : []),
    ],
  });
  if (error) return { ok: false as const, error: error.code === "PGRST202"
    ? "The product editor database migration is missing." : dbMessage(error.message) };
  refreshStorefront();
  return { ok: true as const, published: d.publish };
}

export async function deleteProductAction(formData: FormData) {
  const { supabase } = await requireAdmin();
  const id = str(formData, "id");
  const path = "/admin/products";
  const { data: product } = await supabase.from("products")
    .select("name, video_path, product_images(storage_path)").eq("id", id).single();
  if (!product) return back(path, "error", "Could not load this product. Refresh and try again.");
  const { error } = await supabase.from("products").delete().eq("id", id).select("id").single();
  if (error) return back(path, "error", dbMessage(error.message));
  refreshStorefront();
  const images = product.product_images.map(i => i.storage_path as string)
    .filter(p => !p.startsWith("/") && !/^https?:/i.test(p));
  const cleanup = await Promise.allSettled([
    ...(images.length ? [supabase.storage.from(PRODUCT_IMAGE_BUCKET).remove(images)] : []),
    ...(product.video_path ? [supabase.storage.from(PRODUCT_VIDEO_BUCKET).remove([product.video_path])] : []),
  ]);
  if (cleanup.some(r => r.status === "rejected" || r.value.error)) {
    return back(path, "error", "Product deleted. Some media files could not be removed from storage.");
  }
  back(path, "ok", `Deleted “${product.name}”.`);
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
export async function addUploadedPhotosAction(productId: string, photos: { path: string; colour: string }[]) {
  const { supabase } = await requireAdmin();
  const parsed = z.array(z.object({ path: imagePath, colour: z.string().trim().max(40) })).min(1).max(51).safeParse(photos);
  if (!parsed.success) return { ok: false, error: "Check the photos and colour name (up to 40 characters)." };
  const { data } = await supabase.from("product_images").select("sort_order,is_primary").eq("product_id", productId);
  if (!data) return { ok: false, error: "Could not load existing photos." };
  const start = Math.max(-1, ...data.map(i => i.sort_order)) + 1;
  const { error } = await supabase.from("product_images").insert(parsed.data.map((p, i) => ({
    product_id: productId, storage_path: p.path, colour: p.colour || null,
    sort_order: start + i, is_primary: i === 0 && !data.some(row => row.is_primary),
  })));
  if (error) return { ok: false, error: dbMessage(error.message) };
  refreshStorefront();
  return { ok: true };
}

export async function setProductVideoAction(id: string, path: string | null) {
  const { supabase } = await requireAdmin();
  if (!videoPath.nullable().safeParse(path).success) return { ok: false, error: "Invalid video." };
  const { data } = await supabase.from("products").select("video_path").eq("id", id).single();
  if (!data) return { ok: false, error: "Could not load this product." };
  const { error } = await supabase.from("products").update({ video_path: path }).eq("id", id).select("id").single();
  if (error) return { ok: false, error: dbMessage(error.message) };
  refreshStorefront();
  if (data.video_path && data.video_path !== path) {
    const removed = await supabase.storage.from(PRODUCT_VIDEO_BUCKET).remove([data.video_path]);
    if (removed.error) return { ok: false, error: "Saved, but the old video remains in storage." };
  }
  return { ok: true };
}

export async function updateImageAction(formData: FormData) {
  const { supabase } = await requireAdmin();
  const path = `/admin/products/${str(formData, "productId")}`;
  const sort = Number(str(formData, "sortOrder"));
  const { error } = await supabase
    .from("product_images")
    .update({ alt_text: str(formData, "altText") || null, colour: str(formData, "colour").trim().slice(0, 40) || null, sort_order: Number.isInteger(sort) ? sort : 0 })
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
    slug: "auto",
    description: str(formData, "description") || undefined,
    sortOrder: str(formData, "sortOrder") || "0",
    isActive: bool(formData, "isActive"),
  });
  if (!parsed.success) back("/admin/collections", "error", parsed.error.issues[0].message);
  const d = parsed.data!;
  const row = { name: d.name, description: d.description ?? null, sort_order: d.sortOrder, is_active: d.isActive };
  const id = str(formData, "id");
  const { error } = id
    ? await supabase.from("collections").update(row).eq("id", id)
    : await supabase.from("collections").insert({ ...row, slug: await uniqueSlug(supabase, "collections", d.name) });
  if (error) back("/admin/collections", "error", dbMessage(error.message));
  refreshStorefront();
  back("/admin/collections", "ok", "Saved.");
}

/* --------------------------------------------------------------- orders */
function orderMessage(message: string): string {
  return mapDbError(message).message;
}

/** Only ever redirect back into the admin area (no open redirects). */
function safeReturn(formData: FormData, fallback: string): string {
  const r = str(formData, "returnTo");
  return r.startsWith("/admin/") && !r.startsWith("//") && !r.includes("\\") ? r : fallback;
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

/* ------------------------------------------------------------- payments */
async function paymentOutcome(formData: FormData, fallback: string, okMsg: string, run: (db: Awaited<ReturnType<typeof requireAdmin>>["supabase"]) => Promise<Outcome>): Promise<never> {
  const { supabase } = await requireAdmin();
  const path = safeReturn(formData, fallback);
  const r = await run(supabase);
  revalidatePath("/admin", "layout");
  return back(path, r.ok ? "ok" : "error", r.ok ? okMsg : r.message);
}

export async function verifyPaymentAction(formData: FormData) {
  const id = str(formData, "paymentId");
  await paymentOutcome(formData, "/admin/payments", "Payment verified. The order is now paid.", (db) => verifyPayment(db, id));
}
export async function rejectPaymentAction(formData: FormData) {
  const id = str(formData, "paymentId");
  const reason = str(formData, "reason").trim();
  await paymentOutcome(formData, "/admin/payments", "Payment rejected. The customer can resubmit.", (db) => rejectPayment(db, id, reason));
}
export async function markCodPaidAction(formData: FormData) {
  const id = str(formData, "orderId");
  await paymentOutcome(formData, "/admin/payments", "COD payment recorded as collected.", (db) => markCodPaid(db, id));
}
export async function markRefundedAction(formData: FormData) {
  const id = str(formData, "paymentId");
  await paymentOutcome(formData, "/admin/payments", "Marked as refunded. Remember to return the money yourself.", (db) => markRefunded(db, id));
}

/* ----------------------------------------------------- payment settings */
const QR_TYPES = ["image/jpeg", "image/png", "image/webp"];

export async function savePaymentSettingsAction(formData: FormData) {
  const { supabase } = await requireAdmin();
  const path = "/admin/settings";
  const upiId = str(formData, "upiId").trim();
  const businessName = str(formData, "businessName").trim();
  const instructions = str(formData, "instructions").trim();
  const upiEnabled = bool(formData, "upiEnabled");
  const codEnabled = bool(formData, "codEnabled");

  if (upiId && !isValidUpiId(upiId)) back(path, "error", "Enter a valid UPI ID, like name@bank.");
  if (businessName.length > 100) back(path, "error", "Business name must be 100 characters or fewer.");
  if (instructions.length > 1000) back(path, "error", "Instructions must be 1000 characters or fewer.");
  if (upiEnabled && (!upiId || !businessName)) back(path, "error", "Add a UPI ID and business name before turning UPI on.");
  if (!upiEnabled && !codEnabled) {
    back(path, "error", "Keep at least one payment method on, or customers can't check out.");
  }

  const update: Record<string, unknown> = {
    upi_id: upiId || null,
    business_name: businessName || null,
    instructions: instructions || null,
    upi_enabled: upiEnabled,
    cod_enabled: codEnabled,
  };

  const file = formData.get("qr");
  let newPath: string | null = null;
  if (file instanceof File && file.size > 0) {
    if (!QR_TYPES.includes(file.type)) back(path, "error", "The QR image must be JPEG, PNG or WebP.");
    if (file.size > MAX_IMAGE_BYTES) back(path, "error", "The QR image must be 5 MB or smaller.");
    newPath = `payment/qr-${randomUUID()}.${file.type.split("/")[1]}`;
    const { error: upErr } = await supabase.storage.from("product-images").upload(newPath, file, { contentType: file.type });
    if (upErr) back(path, "error", "QR upload failed. Please try again.");
    update.qr_image_path = newPath;
  } else if (bool(formData, "removeQr")) {
    update.qr_image_path = null;
  }

  const { data: prev } = await supabase.from("payment_settings").select("qr_image_path").maybeSingle();
  const { error } = await supabase.from("payment_settings").update(update).eq("id", true);
  if (error) {
    if (newPath) await supabase.storage.from("product-images").remove([newPath]);
    back(path, "error", "Couldn't save the settings. Please try again.");
  }
  if ("qr_image_path" in update && prev?.qr_image_path) {
    await supabase.storage.from("product-images").remove([prev.qr_image_path]);
  }
  revalidatePath("/checkout");
  back(path, "ok", "Payment settings saved.");
}

/* --------------------------------------------------------- site content */
export async function saveSiteContentAction(formData: FormData) {
  const { supabase } = await requireAdmin();
  const path = "/admin/content";
  const f = (k: string, max: number) => {
    const v = str(formData, k).trim();
    if (v.length > max) back(path, "error", `"${k}" is too long (max ${max} characters).`);
    return v || null;
  };
  const email = f("contactEmail", 254);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) back(path, "error", "Enter a valid email address.");
  const update: Record<string, unknown> = {
    announcement_text: f("announcementText", 160),
    announcement_enabled: bool(formData, "announcementEnabled"),
    hero_heading: f("heroHeading", 120),
    hero_support: f("heroSupport", 300),
    hero_cta: f("heroCta", 40),
    brand_story: f("brandStory", 600),
    about_text: f("aboutText", 4000),
    contact_email: email,
    contact_phone: f("contactPhone", 30),
    contact_whatsapp: f("contactWhatsapp", 30),
    contact_instagram: f("contactInstagram", 100),
  };

  const file = formData.get("heroImage");
  let newPath: string | null = null;
  if (file instanceof File && file.size > 0) {
    if (!QR_TYPES.includes(file.type)) back(path, "error", "The banner must be JPEG, PNG or WebP.");
    if (file.size > MAX_IMAGE_BYTES) back(path, "error", "The banner must be 5 MB or smaller.");
    newPath = `site/hero-${randomUUID()}.${file.type.split("/")[1]}`;
    const { error: upErr } = await supabase.storage.from("product-images").upload(newPath, file, { contentType: file.type });
    if (upErr) back(path, "error", "Banner upload failed. Please try again.");
    update.hero_image_path = newPath;
  } else if (bool(formData, "removeHeroImage")) {
    update.hero_image_path = null;
  }

  const { data: prev } = await supabase.from("site_content").select("hero_image_path").maybeSingle();
  const { error } = await supabase.from("site_content").update(update).eq("id", true);
  if (error) {
    if (newPath) await supabase.storage.from("product-images").remove([newPath]);
    back(path, "error", "Couldn't save. Please try again.");
  }
  if ("hero_image_path" in update && prev?.hero_image_path && !String(prev.hero_image_path).startsWith("/")) {
    await supabase.storage.from("product-images").remove([prev.hero_image_path]);
  }
  updateTag("site-content");
  revalidatePath("/", "layout");
  back(path, "ok", "Website content saved. It's live now.");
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
