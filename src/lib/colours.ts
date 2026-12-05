/** Colour name → swatch. Unknown names get a stable colour so a swatch always renders. */
const KNOWN: Record<string, string> = {
  black: "#262626", white: "#f2f2f0", cream: "#efe6d7", ivory: "#f8f4ec", butter: "#e5d27a",
  yellow: "#f2cf4a", gold: "#b69a59", sage: "#9ba58a", green: "#4f8a5b", olive: "#7a7f4a",
  mint: "#b8dcc8", blush: "#f2c4c4", pink: "#f0a8bd", rose: "#d98a96", red: "#c0392b",
  maroon: "#6b2a3a", fig: "#5a2d3c", orange: "#e8833a", peach: "#f4c3a1", cocoa: "#73543e",
  brown: "#7a5236", tan: "#c9a77c", beige: "#d8c8ad", grey: "#9a9a9a", gray: "#9a9a9a",
  slate: "#7d8ea3", charcoal: "#3a3a3a", carbon: "#3d3b3a", blue: "#2f5597", navy: "#1f2f55",
  indigo: "#2f4e8a", lagoon: "#7f95b8", sky: "#9ec5e8", lavender: "#b9a7d6", purple: "#7b5ea7",
  lilac: "#cdb8e0", teal: "#2f8a8a", pearl: "#ece8e1", sand: "#dccdb0", coral: "#ee7b6c",
};

export function colourHex(name: string): string {
  const raw = name.trim();
  const hex = raw.match(/#(?:[0-9a-f]{6}|[0-9a-f]{3})\b/i);
  if (hex) return hex[0];
  const key = raw.toLowerCase();
  if (KNOWN[key]) return KNOWN[key];
  for (const w of key.split(/[\s/-]+/)) if (KNOWN[w]) return KNOWN[w];
  let h = 0;
  for (const ch of key) h = (h * 31 + ch.charCodeAt(0)) % 360;
  return `hsl(${h} 35% 62%)`;
}

/** Display name without any "#hex" suffix. */
export function colourLabel(name: string): string {
  return name.replace(/#(?:[0-9a-f]{6}|[0-9a-f]{3})\b/i, "").trim() || name;
}
