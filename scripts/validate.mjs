#!/usr/bin/env node
// Validate the theme repository: schema, colours, 26 core tokens, contrast
// thresholds, id/path safety, duplicate ids, preview images and index drift.
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import {
  ALLOWED_THEME_FILES,
  CORE_TOKENS,
  ID_PATTERN,
  INDEX_PATH,
  PREVIEW_HEIGHT,
  PREVIEW_WIDTH,
  RESERVED_IDS,
  ROOT,
  SCHEMA_PATH,
  buildIndexEntry,
  buildIndexObject,
  contrastFailures,
  inspectThemeDir,
  metadataErrors,
  readPngSize,
  readSchema,
  serializeIndex,
  themeEntries,
  validateSchema,
} from "./lib.mjs";

const errors = [];
const fail = (message) => errors.push(message);

for (const required of ["README.md", "LICENSE", "CONTRIBUTING.md", "schema/theme.schema.json", "index.json"]) {
  if (!existsSync(path.join(ROOT, required))) fail(`missing required file ${required}`);
}

const schema = readSchema();
const entries = [];
const seenIds = new Map();

for (const entry of themeEntries()) {
  const id = entry.name;
  const prefix = `themes/${id}`;
  if (entry.symlink) {
    fail(`${prefix}: symlinks are not allowed`);
    continue;
  }
  if (!entry.directory) {
    fail(`${prefix}: unexpected entry under themes/ (only theme directories are allowed)`);
    continue;
  }
  if (!ID_PATTERN.test(id)) {
    fail(`${prefix}: directory name must be a lowercase slug ([a-z0-9-], max 48)`);
    continue;
  }
  if (RESERVED_IDS.has(id)) {
    fail(`${prefix}: reserved theme id (system, dark, light and hc are built in and cannot be repository themes)`);
    continue;
  }
  if (id.startsWith("custom-")) {
    fail(`${prefix}: theme id must not start with custom- (reserved for local themes)`);
    continue;
  }
  const inspected = inspectThemeDir(id);
  if (inspected.error) {
    fail(`${prefix}: ${inspected.error}`);
    continue;
  }
  let badFile = false;
  for (const file of inspected.files) {
    if (file.symlink) {
      fail(`${prefix}/${file.name}: symlinks are not allowed`);
      badFile = true;
    } else if (file.directory) {
      fail(`${prefix}/${file.name}: nested directories are not allowed`);
      badFile = true;
    } else if (!ALLOWED_THEME_FILES.has(file.name)) {
      fail(`${prefix}/${file.name}: unexpected file (allowed: theme.json, preview.png, README.md)`);
    }
  }
  if (badFile) continue;

  const themePath = path.join(ROOT, "themes", id, "theme.json");
  if (!existsSync(themePath)) {
    fail(`${prefix}: missing theme.json`);
    continue;
  }
  let theme;
  try {
    theme = JSON.parse(readFileSync(themePath, "utf8"));
  } catch (error) {
    fail(`${prefix}/theme.json: invalid JSON (${error.message})`);
    continue;
  }
  for (const message of validateSchema(schema, schema, theme)) {
    fail(`${prefix}/theme.json ${message}`);
  }
  for (const message of metadataErrors(theme)) {
    fail(`${prefix}/theme.json: ${message}`);
  }
  if (typeof theme.id !== "string" || !ID_PATTERN.test(theme.id)) {
    fail(`${prefix}/theme.json: invalid id ${JSON.stringify(theme.id)}`);
  } else if (RESERVED_IDS.has(theme.id) || theme.id.startsWith("custom-")) {
    fail(`${prefix}/theme.json: reserved id ${theme.id}`);
  } else if (theme.id !== id) {
    fail(`${prefix}/theme.json: id ${theme.id} must match its directory name ${id}`);
  }
  if (theme.colors && typeof theme.colors === "object") {
    for (const token of CORE_TOKENS) {
      if (!(token in theme.colors)) fail(`${prefix}/theme.json: missing core token ${token}`);
    }
  }
  if ("background" in theme || "homeBackground" in theme) {
    fail(`${prefix}/theme.json: background images are local-only and must not be in repository themes`);
  }
  if (theme.base && theme.colors) {
    for (const row of contrastFailures(theme)) {
      fail(`${prefix}: contrast ${row.label} = ${row.ratio.toFixed(2)}:1, needs ≥${row.min}:1`);
    }
  }

  const previewPath = path.join(ROOT, "themes", id, "preview.png");
  if (!existsSync(previewPath)) {
    fail(`${prefix}: missing preview.png`);
  } else {
    const png = readPngSize(previewPath);
    if (png.error) fail(`${prefix}/preview.png: ${png.error}`);
    else if (png.width !== PREVIEW_WIDTH || png.height !== PREVIEW_HEIGHT) {
      fail(`${prefix}/preview.png: must be ${PREVIEW_WIDTH}×${PREVIEW_HEIGHT}, got ${png.width}×${png.height}`);
    }
  }

  if (seenIds.has(theme.id)) fail(`${prefix}: duplicate theme id (also in ${seenIds.get(theme.id)})`);
  else seenIds.set(theme.id, prefix);

  if (!errors.some((message) => message.startsWith(`${prefix}`))) {
    entries.push(buildIndexEntry(id, theme, true));
  }
}

let index = null;
if (existsSync(INDEX_PATH)) {
  try {
    index = JSON.parse(readFileSync(INDEX_PATH, "utf8"));
  } catch (error) {
    fail(`index.json: invalid JSON (${error.message})`);
  }
}
if (index) {
  const expected = buildIndexObject(entries);
  if (serializeIndex(index) !== serializeIndex(expected)) {
    fail("index.json: out of date; run `npm run build:index`");
  }
  const indexIds = (index.themes || []).map((theme) => theme.id);
  const duplicates = indexIds.filter((id, index) => indexIds.indexOf(id) !== index);
  for (const id of new Set(duplicates)) fail(`index.json: duplicate id ${id}`);
}

if (errors.length) {
  for (const error of errors) console.error(`validate: ${error}`);
  process.exit(1);
}
console.log(`validate ok (${entries.length} themes)`);
