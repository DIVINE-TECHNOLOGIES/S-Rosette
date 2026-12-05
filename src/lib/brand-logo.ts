import "server-only";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";

/**
 * Finds the brand logo the owner dropped into public/logo/. Any png/svg/webp/jpg works;
 * the banner file is ignored, and a file with "logo" in its name wins. Returns null when
 * none exists, and the site falls back to the text name.
 */
export function getBrandLogo(): string | null {
  const dir = join(process.cwd(), "public", "logo");
  if (!existsSync(dir)) return null;
  const files = readdirSync(dir).filter((f) => /\.(png|svg|webp|jpe?g)$/i.test(f) && !/banner/i.test(f));
  const pick = files.find((f) => /logo/i.test(f)) ?? files[0];
  return pick ? `/logo/${encodeURIComponent(pick)}` : null;
}
