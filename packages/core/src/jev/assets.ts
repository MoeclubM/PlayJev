import type { EntryValue, JevProject, ProjectImage } from "../types/project";
import type { ImageAsset, JevRequest } from "../types/api";

/**
 * Image helpers for the assets mechanism — docs/jev/images.md.
 *
 * Each image is listed once in the request's top-level `assets` map, keyed by a
 * reference string. The reference is written wherever the image belongs (as a
 * whole string value or inside a longer string) and the model receives the
 * image in its place. Every asset must be referenced somewhere, or the API
 * returns 400.
 */

/** Header that turns images/Box on — docs/jev/images.md#turning-on-images. */
export const IMAGES_HEADER = "TypeSafe-Danger-Zone-Images";

/** Limits — docs/jev/images.md#limits. */
export const IMAGE_MIN_SIDE = 256;
export const IMAGE_MAX_SIDE = 1568;
export const IMAGE_MIN_PIXELS = 78_400;
export const IMAGE_MAX_PIXELS = 2_458_624;
export const IMAGE_MAX_FILE_BYTES = 16 * 1024 * 1024;
export const ASSETS_BODY_LIMIT_BYTES = 32 * 1024 * 1024;

export type ImageFormat = ProjectImage["format"];

/** Reference ids are short, lowercase, and unambiguous in prose. */
export function makeImageRef(): string {
  const rand = () =>
    Math.floor(Math.random() * 0xffffffff)
      .toString(16)
      .padStart(8, "0");
  return `img_${rand()}`;
}

/** Unique reference id not already used in the project. */
export function uniqueImageRef(project: JevProject): string {
  const taken = new Set(Object.keys(project.images ?? {}));
  let ref = makeImageRef();
  while (taken.has(ref)) ref = makeImageRef();
  return ref;
}

const IMAGE_MIME: Record<ImageFormat, string> = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg" };

/** Preview URL for an embedded image (img src / Box overlay). */
export function imageDataUrl(image: ProjectImage): string {
  return `data:${IMAGE_MIME[image.format]};base64,${image.dataBase64}`;
}

/** Decoded file size in bytes (base64 ≈ 4/3 of the file). */
export function imageFileBytes(image: ProjectImage): number {
  const body = image.dataBase64.replace(/\s/g, "");
  const padding = body.endsWith("==") ? 2 : body.endsWith("=") ? 1 : 0;
  return Math.max(0, Math.floor((body.length * 3) / 4) - padding);
}

/** Validate one image against the API limits — docs/jev/images.md#limits. */
export function validateImage(image: ProjectImage): string | null {
  if (image.width < IMAGE_MIN_SIDE || image.height < IMAGE_MIN_SIDE) return "too_small_side";
  if (image.width > IMAGE_MAX_SIDE || image.height > IMAGE_MAX_SIDE) return "too_large_side";
  const pixels = image.width * image.height;
  if (pixels < IMAGE_MIN_PIXELS) return "too_few_pixels";
  if (pixels > IMAGE_MAX_PIXELS) return "too_many_pixels";
  if (imageFileBytes(image) > IMAGE_MAX_FILE_BYTES) return "file_too_large";
  return null;
}

/** Serialize one project image into its wire asset entry. */
export function serializeImageAsset(image: ProjectImage): ImageAsset {
  return { type: "image", format: image.format, data_base64: image.dataBase64 };
}

/** Collect every string leaf in the state plus all instructions/criteria text. */
export function collectRequestTexts(request: JevRequest): string[] {
  const out: string[] = [];
  const walk = (v: unknown) => {
    if (typeof v === "string") {
      out.push(v);
      return;
    }
    if (Array.isArray(v)) {
      v.forEach(walk);
      return;
    }
    if (v !== null && typeof v === "object") {
      // Object keys are never replaced — only values count (docs/jev/images.md#references).
      for (const value of Object.values(v as Record<string, unknown>)) walk(value);
    }
  };
  walk(request.state);
  for (const q of Object.values(request.questions)) {
    walk(q.instructions);
    if ("criteria" in q && q.criteria !== undefined) walk(q.criteria);
  }
  return out;
}

/**
 * References (plain-text substring match — docs/jev/images.md#references) that
 * appear anywhere in state/instructions/criteria.
 */
export function findUsedRefs(request: JevRequest, refs: string[]): Set<string> {
  const used = new Set<string>();
  if (refs.length === 0) return used;
  for (const text of collectRequestTexts(request)) {
    for (const ref of refs) {
      if (!used.has(ref) && text.includes(ref)) used.add(ref);
    }
    if (used.size === refs.length) break;
  }
  return used;
}

/** Serialized request carries only referenced images (unreferenced → 400). */
export function serializeAssets(
  images: Record<string, ProjectImage> | undefined,
  request: JevRequest
): Record<string, ImageAsset> | undefined {
  if (!images) return undefined;
  const refs = Object.keys(images);
  if (refs.length === 0) return undefined;
  const used = findUsedRefs(request, refs);
  if (used.size === 0) return undefined;
  const assets: Record<string, ImageAsset> = {};
  for (const ref of used) assets[ref] = serializeImageAsset(images[ref]!);
  return assets;
}

/** True when the request needs the images header (assets or any Box question). */
export function requestNeedsImagesHeader(request: JevRequest): boolean {
  if (request.assets && Object.keys(request.assets).length > 0) return true;
  return Object.values(request.questions).some((q) => q.type === "box");
}

/** Box questions need Jev 1.14: `jev-preview` or `jev-1.14.0` — docs/jev/primitives/box.md. */
export function modelSupportsBox(model: string): boolean {
  const m = model.trim().toLowerCase();
  return m === "jev-preview" || m.startsWith("jev-1.14");
}

/** Images are accepted by Jev 1.13 and 1.14 — docs/jev/images.md. */
export function modelSupportsImages(model: string): boolean {
  const m = model.trim().toLowerCase();
  if (m === "jev-latest" || m === "jev-preview") return true;
  return m.startsWith("jev-1.13") || m.startsWith("jev-1.14");
}

/** Human-readable size, e.g. "2.4 MB" for asset lists. */
export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Decode a data URL from a file picker into a storable image (without dimensions). */
export function parseDataUrl(
  dataUrl: string
): { format: ImageFormat; dataBase64: string } | null {
  const match = /^data:(image\/(png|jpe?g));base64,([A-Za-z0-9+/=\s]+)$/.exec(dataUrl.trim());
  if (!match) return null;
  const subtype = match[2]!.toLowerCase();
  const format: ImageFormat = subtype === "png" ? "png" : subtype === "jpeg" ? "jpeg" : "jpg";
  return { format, dataBase64: match[3]!.replace(/\s/g, "") };
}

/** EntryValue-aware text walk reused by lint for reference checks. */
export function entryTexts(value: EntryValue | string | undefined): string[] {
  const out: string[] = [];
  const walk = (v: unknown) => {
    if (typeof v === "string") {
      out.push(v);
      return;
    }
    if (Array.isArray(v)) {
      v.forEach(walk);
      return;
    }
    if (v !== null && typeof v === "object") {
      for (const val of Object.values(v as Record<string, unknown>)) walk(val);
    }
  };
  if (value !== undefined) walk(value);
  return out;
}

/**
 * Build a runnable curl command for a serialized request — docs/jev/api.md
 * endpoint shape plus the images header when needed (docs/jev/images.md).
 * The API key travels as `$TYPESAFE_API_KEY` so copied snippets never leak it.
 */
export function buildCurl(request: JevRequest, upstream = "https://api.typesafe.ai/v1/systemone"): string {
  const lines = [
    `curl ${upstream} \\`,
    `  -H "Authorization: Bearer $TYPESAFE_API_KEY" \\`,
    `  -H "Content-Type: application/json" \\`,
  ];
  if (requestNeedsImagesHeader(request)) {
    lines.push(`  -H "${IMAGES_HEADER}: true" \\`);
  }
  // Single-quoted JSON body; escape embedded single quotes for shell safety.
  const body = JSON.stringify(request).replace(/'/g, `'\\''`);
  lines.push(`  -d '${body}'`);
  return lines.join("\n");
}

/**
 * Build a runnable Python snippet (stdlib only) for a serialized request.
 * Mirrors buildCurl: same headers, key from the TYPESAFE_API_KEY env var.
 */
export function buildPython(request: JevRequest, upstream = "https://api.typesafe.ai/v1/systemone"): string {
  const body = JSON.stringify(request, null, 2);
  const headerLines = [`    "Authorization": f"Bearer {os.environ['TYPESAFE_API_KEY']}",`, `    "Content-Type": "application/json",`];
  if (requestNeedsImagesHeader(request)) {
    headerLines.push(`    "${IMAGES_HEADER}": "true",`);
  }
  return [
    "import json",
    "import os",
    "import urllib.request",
    "",
    `payload = json.loads(${JSON.stringify(body)})`,
    "req = urllib.request.Request(",
    `    "${upstream}",`,
    "    data=json.dumps(payload).encode(),",
    "    headers={",
    ...headerLines,
    "    },",
    ")",
    "with urllib.request.urlopen(req) as res:",
    '    print(json.dumps(json.loads(res.read()), indent=2))',
    "",
  ].join("\n");
}
