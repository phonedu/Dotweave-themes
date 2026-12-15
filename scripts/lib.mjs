// Shared helpers for Dotweave-themes scripts. Zero dependencies so CI is just
// Node.js; the JSON Schema in schema/theme.schema.json is the contract.

import { existsSync, lstatSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const THEMES_DIR = path.join(ROOT, "themes");
export const SCHEMA_PATH = path.join(ROOT, "schema", "theme.schema.json");
export const INDEX_PATH = path.join(ROOT, "index.json");
export const PREVIEW_WIDTH = 512;
export const PREVIEW_HEIGHT = 320;
export const DEFAULT_LICENSE = "Apache-2.0";
export const ID_PATTERN = /^[a-z0-9][a-z0-9-]{0,47}$/;

export const CORE_TOKENS = [
  "surface-desk", "surface-chrome", "surface-panel", "surface-menu", "surface-status",
  "text-primary", "text-secondary", "text-tertiary", "text-disabled", "on-brand",
  "line-hairline", "line-soft", "focus",
  "brand", "brand-fill", "brand-text",
  "status-success", "status-warning", "status-danger", "status-danger-fill", "status-danger-text", "status-info",
  "state-hover", "state-active", "state-selected", "state-disabled",
];

export const ADVANCED_TOKENS = [
  "checker-a", "checker-b", "canvas-grid", "canvas-edge", "select-ink", "select-ink-alt",
  "cursor-ink", "onion-prev", "onion-next", "guide",
];

export const ALLOWED_THEME_FILES = new Set(["theme.json", "preview.png", "README.md"]);

export function readSchema() {
  return JSON.parse(readFileSync(SCHEMA_PATH, "utf8"));
}

function typeOf(value) {
  if (value === null) return "null";
  if (Array.isArray(value)) return "array";
  if (typeof value === "number") return Number.isInteger(value) ? "integer" : "number";
  return typeof value;
}

function typeMatches(expected, value) {
  const actual = typeOf(value);
  if (expected === "number") return actual === "number" || actual === "integer";
  if (expected === "integer") return actual === "integer";
  return actual === expected;
}

function resolveRef(root, ref) {
  if (!ref.startsWith("#/")) throw new Error(`unsupported $ref ${ref}`);
  let node = root;
  for (const part of ref.slice(2).split("/")) node = node?.[part];
  if (!node) throw new Error(`unresolved $ref ${ref}`);
  return node;
}

// Minimal JSON Schema (2020-12 subset used by schema/theme.schema.json).
// Returns a list of `path: message` errors.
export function validateSchema(root, schema, value, at = "$") {
  if (schema.$ref) return validateSchema(root, resolveRef(root, schema.$ref), value, at);
  const errors = [];
  if ("const" in schema && value !== schema.const) {
    errors.push(`${at}: expected ${JSON.stringify(schema.const)}`);
  }
  if (schema.enum && !schema.enum.includes(value)) {
    errors.push(`${at}: expected one of ${schema.enum.join(", ")}`);
  }
  if (schema.type && !typeMatches(schema.type, value)) {
    errors.push(`${at}: expected ${schema.type}`);
    return errors;
  }
  if (typeof value === "string") {
    if (schema.minLength != null && value.length < schema.minLength) {
      errors.push(`${at}: shorter than ${schema.minLength}`);
    }
    if (schema.maxLength != null && value.length > schema.maxLength) {
      errors.push(`${at}: longer than ${schema.maxLength}`);
    }
    if (schema.pattern && !new RegExp(schema.pattern).test(value)) {
      errors.push(`${at}: does not match ${schema.pattern}`);
    }
  }
  if (typeof value === "number") {
    if (schema.minimum != null && value < schema.minimum) {
      errors.push(`${at}: below ${schema.minimum}`);
    }
    if (schema.maximum != null && value > schema.maximum) {
      errors.push(`${at}: above ${schema.maximum}`);
    }
  }
  if (Array.isArray(value)) {
    if (schema.minItems != null && value.length < schema.minItems) {
      errors.push(`${at}: fewer than ${schema.minItems} items`);
    }
    if (schema.maxItems != null && value.length > schema.maxItems) {
      errors.push(`${at}: more than ${schema.maxItems} items`);
    }
    if (schema.uniqueItems) {
      const seen = new Set();
      for (const item of value) {
        const key = JSON.stringify(item);
        if (seen.has(key)) errors.push(`${at}: duplicate item ${key}`);
        seen.add(key);
      }
    }
    if (schema.items) {
      value.forEach((item, index) => {
        errors.push(...validateSchema(root, schema.items, item, `${at}[${index}]`));
      });
    }
  }
  if (value && typeof value === "object" && !Array.isArray(value)) {
    for (const key of schema.required || []) {
      if (!(key in value)) errors.push(`${at}: missing required property ${key}`);
    }
    const props = schema.properties || {};
    for (const [key, child] of Object.entries(value)) {
      if (props[key]) {
        errors.push(...validateSchema(root, props[key], child, `${at}.${key}`));
      } else if (schema.additionalProperties === false) {
        errors.push(`${at}: unexpected property ${key}`);
      }
    }
  }
  return errors;
}

// ---------- color math (mirrors src/web/themes.js) ----------

function clamp01(value) {
  return Math.min(1, Math.max(0, value));
}

function parseHex(value) {
  if (typeof value !== "string") return null;
  const match = /^#([0-9a-fA-F]{6})([0-9a-fA-F]{2})?$/.exec(value.trim());
  if (!match) return null;
  const hex = match[1];
  return {
    r: parseInt(hex.slice(0, 2), 16),
    g: parseInt(hex.slice(2, 4), 16),
    b: parseInt(hex.slice(4, 6), 16),
    a: match[2] ? parseInt(match[2], 16) / 255 : 1,
  };
}

function over(top, bottom) {
  const a = top.a + bottom.a * (1 - top.a);
  if (a <= 0) return { r: 0, g: 0, b: 0, a: 0 };
  return {
    r: (top.r * top.a + bottom.r * bottom.a * (1 - top.a)) / a,
    g: (top.g * top.a + bottom.g * bottom.a * (1 - top.a)) / a,
    b: (top.b * top.a + bottom.b * bottom.a * (1 - top.a)) / a,
    a,
  };
}

function hexOf(color) {
  const hex = (value) => Math.min(255, Math.max(0, Math.round(value))).toString(16).padStart(2, "0").toUpperCase();
  return `#${hex(color.r)}${hex(color.g)}${hex(color.b)}`;
}

function luminance(color) {
  const channel = (value) => {
    const c = value / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(color.r) + 0.7152 * channel(color.g) + 0.0722 * channel(color.b);
}

function flattenOver(colorValue, backdropValue) {
  const base = parseHex(colorValue) || { r: 0, g: 0, b: 0, a: 1 };
  const backdrop = parseHex(backdropValue) || { r: 0, g: 0, b: 0, a: 1 };
  return hexOf({ ...over(base, backdrop), a: 1 });
}

export function contrastRatio(foreground, background, backdrop = "#000000") {
  const base = parseHex(background) || { r: 0, g: 0, b: 0, a: 1 };
  const behind = parseHex(backdrop) || { r: 0, g: 0, b: 0, a: 1 };
  const bg = over(base, behind);
  const fg = over(parseHex(foreground) || { r: 0, g: 0, b: 0, a: 1 }, bg);
  const l1 = luminance(fg);
  const l2 = luminance(bg);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

function panelAlpha(theme) {
  const raw = Number(theme.options?.panelAlpha);
  if (Number.isFinite(raw)) return Math.min(1, Math.max(0.5, raw));
  if (theme.base === "light") return 0.92;
  if (theme.base === "hc") return 0.96;
  return 0.90;
}

export function contrastRows(theme) {
  const colors = theme.colors || {};
  const backdrop = theme.base === "light" ? "#FFFFFF" : "#000000";
  const desk = flattenOver(colors["surface-desk"], backdrop);
  const alpha = panelAlpha(theme);
  const panel = parseHex(colors["surface-panel"]);
  const panelHex = panel ? hexOf(over({ ...panel, a: alpha }, parseHex(desk))) : colors["surface-panel"];
  const surfaces = [
    ["桌面", desk],
    ["顶栏", flattenOver(colors["surface-chrome"], desk)],
    ["面板", flattenOver(panelHex, desk)],
    ["卡片", flattenOver(colors["surface-menu"], desk)],
    ["状态栏", flattenOver(colors["surface-status"], desk)],
  ];
  const worst = (foreground) => {
    let result = { ratio: Infinity, label: "卡片" };
    for (const [label, background] of surfaces) {
      const ratio = contrastRatio(foreground, background, backdrop);
      if (ratio < result.ratio) result = { ratio, label };
    }
    return result;
  };
  const textRow = (key, label, foreground, min) => {
    const row = worst(foreground);
    return { key, label: `${label} / ${row.label}`, ratio: row.ratio, min, pass: row.ratio + 1e-9 >= min };
  };
  const filledRow = (key, label, foreground, background) => {
    const ratio = contrastRatio(foreground, background, backdrop);
    return { key, label, ratio, min: 4.5, pass: ratio + 1e-9 >= 4.5 };
  };
  const textMin = theme.base === "hc" ? 7 : 4.5;
  return [
    textRow("primary", "正文", colors["text-primary"], textMin),
    textRow("secondary", "次级文字", colors["text-secondary"], 4.5),
    textRow("tertiary", "三级文字", colors["text-tertiary"], 4.5),
    textRow("brand", "品牌文字", colors["brand-text"], 4.5),
    textRow("danger", "错误文字", colors["status-danger-text"], 4.5),
    textRow("success", "成功状态", colors["status-success"], 4.5),
    filledRow("button", "按钮文字 / 实心按钮", colors["on-brand"], colors["brand-fill"]),
    filledRow("danger-button", "按钮文字 / 错误按钮", colors["on-brand"], colors["status-danger-fill"]),
  ];
}

export function contrastFailures(theme) {
  return contrastRows(theme).filter((row) => !row.pass);
}

// ---------- repository model ----------

export function themeEntries() {
  if (!existsSync(THEMES_DIR)) return [];
  return readdirSync(THEMES_DIR, { withFileTypes: true })
    .map((entry) => {
      const full = path.join(THEMES_DIR, entry.name);
      const info = lstatSync(full);
      return { name: entry.name, symlink: info.isSymbolicLink(), directory: info.isDirectory() };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

export const RESERVED_IDS = new Set(["system", "dark", "light", "hc"]);

export function validDateOnly(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

/** Metadata rules the app also enforces (trimmed, unique tags, non-empty text fields). */
export function metadataErrors(theme) {
  const errors = [];
  if (typeof theme?.description === "string" && !theme.description.trim()) errors.push("description must not be blank");
  if (theme?.author && typeof theme.author === "object") {
    if (typeof theme.author.name === "string" && !theme.author.name.trim()) errors.push("author.name must not be blank");
  }
  if (typeof theme?.license === "string" && !theme.license.trim()) errors.push("license must not be blank");
  if (theme?.updatedAt != null && (typeof theme.updatedAt !== "string" || !validDateOnly(theme.updatedAt))) {
    errors.push("updatedAt must be a real YYYY-MM-DD date");
  }
  if (Array.isArray(theme?.tags)) {
    const normalized = theme.tags.map((tag) => (typeof tag === "string" ? tag.trim() : tag));
    if (normalized.some((tag) => tag === "")) errors.push("tags must not be blank");
    if (new Set(normalized).size !== normalized.length) errors.push("tags must be unique after trimming");
  }
  return errors;
}

export function buildIndexEntry(id, theme, hasPreview) {
  const entry = {
    id,
    name: theme.name,
    version: theme.version,
    base: theme.base,
    description: theme.description,
    author: theme.author,
    license: theme.license || DEFAULT_LICENSE,
    tags: theme.tags || [],
    path: `themes/${id}/theme.json`,
    preview: hasPreview ? `themes/${id}/preview.png` : null,
    updatedAt: theme.updatedAt,
  };
  return entry;
}

export function buildIndexObject(entries) {
  return {
    schemaVersion: 1,
    themes: [...entries].sort((a, b) => a.id.localeCompare(b.id)),
  };
}

export function serializeIndex(index) {
  return `${JSON.stringify(index, null, 2)}\n`;
}

export function inspectThemeDir(id) {
  const dir = path.join(THEMES_DIR, id);
  const stat = lstatSync(dir);
  const files = [];
  if (stat.isSymbolicLink()) return { error: "theme directory must not be a symlink", files };
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    const info = lstatSync(full);
    if (info.isSymbolicLink()) files.push({ name: entry.name, symlink: true });
    else files.push({ name: entry.name, directory: entry.isDirectory() });
  }
  return { files };
}

export function readPngSize(file) {
  const buf = readFileSync(file);
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  if (buf.length < 24 || !buf.subarray(0, 8).equals(signature)) {
    return { error: "not a PNG file" };
  }
  if (buf.toString("ascii", 12, 16) !== "IHDR") return { error: "missing IHDR chunk" };
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20), bytes: buf.length };
}

export function serializeTheme(theme) {
  return `${JSON.stringify(theme, null, 2)}\n`;
}
