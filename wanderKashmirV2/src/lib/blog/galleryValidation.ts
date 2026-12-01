/**
 * WanderKashmir V2 - Blog Bento Gallery Data Contract & Validation
 *
 * Reuses URL safety and text sanitization from places/galleryValidation.ts
 * and extends it with layout options and Bento tile size hints.
 */

import {
  GalleryImageItem,
  isValidImageUrl,
  MAX_GALLERY_IMAGES,
  sanitizeText,
} from "@/lib/places/galleryValidation";

export type BlogGalleryLayout = "bento" | "equal" | "masonry";
export type BentoTileSize = "large" | "medium" | "small";

export interface BlogGalleryImage extends GalleryImageItem {
  size?: BentoTileSize;
  width?: number | null;
  height?: number | null;
}

export interface BlogBentoGalleryConfig {
  enabled: boolean;
  layout: BlogGalleryLayout;
  items: BlogGalleryImage[];
}

export interface BlogGalleryValidationResult {
  valid: boolean;
  data: BlogBentoGalleryConfig;
  errors: string[];
}

const VALID_LAYOUTS = new Set<BlogGalleryLayout>(["bento", "equal", "masonry"]);
const VALID_TILE_SIZES = new Set<BentoTileSize>(["large", "medium", "small"]);

export function createEmptyBlogGallery(): BlogBentoGalleryConfig {
  return {
    enabled: false,
    layout: "bento",
    items: [],
  };
}

/**
 * Safely parses stored database JSON into a BlogBentoGalleryConfig.
 * Always returns a safe structure for backward compatibility with older blogs.
 */
export function parseBlogGallery(raw: unknown): BlogBentoGalleryConfig {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return createEmptyBlogGallery();
  }

  const obj = raw as Record<string, unknown>;
  const layout: BlogGalleryLayout = VALID_LAYOUTS.has(obj.layout as BlogGalleryLayout)
    ? (obj.layout as BlogGalleryLayout)
    : "bento";
  const enabled = Boolean(obj.enabled);
  const rawItems = Array.isArray(obj.items) ? obj.items : [];

  const items: BlogGalleryImage[] = [];
  for (let i = 0; i < rawItems.length; i++) {
    const entry = rawItems[i];
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) continue;
    const rec = entry as Record<string, unknown>;
    const url = typeof rec.url === "string" ? rec.url.trim() : "";
    if (!url || !isValidImageUrl(url)) continue;

    const size: BentoTileSize = VALID_TILE_SIZES.has(rec.size as BentoTileSize)
      ? (rec.size as BentoTileSize)
      : i === 0
      ? "large"
      : "small";

    items.push({
      url,
      alt: sanitizeText(typeof rec.alt === "string" ? rec.alt : ""),
      caption: rec.caption ? sanitizeText(String(rec.caption)) : null,
      order: typeof rec.order === "number" && Number.isInteger(rec.order) && rec.order >= 0 ? rec.order : i,
      isFeatured: Boolean(rec.isFeatured),
      size,
      width: typeof rec.width === "number" && rec.width > 0 ? rec.width : null,
      height: typeof rec.height === "number" && rec.height > 0 ? rec.height : null,
    });
  }

  items.sort((a, b) => a.order - b.order);
  const normalized = items.map((item, idx) => ({ ...item, order: idx }));

  return {
    enabled,
    layout,
    items: normalized,
  };
}

/**
 * Validates and normalizes Blog Bento Gallery payloads before saving to the database.
 */
export function validateBlogGalleryData(input: unknown): BlogGalleryValidationResult {
  const errors: string[] = [];

  if (input === null || input === undefined || input === "") {
    return { valid: true, data: createEmptyBlogGallery(), errors: [] };
  }

  if (typeof input !== "object" || Array.isArray(input)) {
    return {
      valid: false,
      data: createEmptyBlogGallery(),
      errors: ["Gallery configuration must be a valid object."],
    };
  }

  const obj = input as Record<string, unknown>;
  const enabled = Boolean(obj.enabled);
  const layout: BlogGalleryLayout = VALID_LAYOUTS.has(obj.layout as BlogGalleryLayout)
    ? (obj.layout as BlogGalleryLayout)
    : "bento";

  const rawItems = Array.isArray(obj.items) ? obj.items : [];
  if (rawItems.length > MAX_GALLERY_IMAGES) {
    errors.push(`Gallery exceeds maximum allowed image count (${MAX_GALLERY_IMAGES}).`);
  }

  const validatedItems: BlogGalleryImage[] = [];

  for (let i = 0; i < rawItems.length; i++) {
    const entry = rawItems[i];
    const prefix = `Gallery image #${i + 1}`;
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
      errors.push(`${prefix} is invalid.`);
      continue;
    }

    const rec = entry as Record<string, unknown>;
    const url = typeof rec.url === "string" ? rec.url.trim() : "";
    if (!url) {
      errors.push(`${prefix}: Image URL is required.`);
      continue;
    }
    if (!isValidImageUrl(url)) {
      errors.push(`${prefix}: Must be an HTTPS URL from an approved image host or local path.`);
      continue;
    }

    const alt = sanitizeText(typeof rec.alt === "string" ? rec.alt : "");
    if (!alt) {
      errors.push(`${prefix}: Descriptive alt text is required for SEO and accessibility.`);
    } else if (alt.length > 250) {
      errors.push(`${prefix}: Alt text must not exceed 250 characters.`);
    }

    let caption: string | null = null;
    if (rec.caption !== undefined && rec.caption !== null && rec.caption !== "") {
      caption = sanitizeText(String(rec.caption));
      if (caption.length > 400) {
        errors.push(`${prefix}: Caption must not exceed 400 characters.`);
      }
    }

    const size: BentoTileSize = VALID_TILE_SIZES.has(rec.size as BentoTileSize)
      ? (rec.size as BentoTileSize)
      : i === 0
      ? "large"
      : "small";

    const order =
      typeof rec.order === "number" && Number.isInteger(rec.order) && rec.order >= 0 ? rec.order : i;

    validatedItems.push({
      url,
      alt,
      caption,
      order,
      isFeatured: Boolean(rec.isFeatured),
      size,
      width: typeof rec.width === "number" && rec.width > 0 ? rec.width : null,
      height: typeof rec.height === "number" && rec.height > 0 ? rec.height : null,
    });
  }

  validatedItems.sort((a, b) => a.order - b.order);
  const normalized = validatedItems.map((item, idx) => ({ ...item, order: idx }));

  // Ensure at most one featured image if any are marked; if none marked and items exist, keep user's choice or first
  const hasFeatured = normalized.some((item) => item.isFeatured);
  if (!hasFeatured && normalized.length > 0) {
    normalized[0].isFeatured = true;
  }

  return {
    valid: errors.length === 0,
    data: {
      enabled,
      layout,
      items: normalized,
    },
    errors,
  };
}
