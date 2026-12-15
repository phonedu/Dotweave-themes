#!/usr/bin/env node
// Regenerate index.json from themes/*/theme.json. CI checks it does not drift.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import {
  ALLOWED_THEME_FILES,
  INDEX_PATH,
  ROOT,
  buildIndexEntry,
  buildIndexObject,
  inspectThemeDir,
  serializeIndex,
  themeEntries,
} from "./lib.mjs";

const entries = [];
for (const entry of themeEntries()) {
  const id = entry.name;
  if (entry.symlink || !entry.directory) {
    console.error(`build-index: themes/${id} must be a real theme directory (no symlinks or loose files)`);
    process.exit(1);
  }
  const inspected = inspectThemeDir(id);
  if (inspected.error || inspected.files.some((file) => file.symlink || file.directory || !ALLOWED_THEME_FILES.has(file.name))) {
    console.error(`build-index: themes/${id} contains a symlink, nested directory or unexpected file`);
    process.exit(1);
  }
  const themePath = path.join(ROOT, "themes", id, "theme.json");
  if (!existsSync(themePath)) {
    console.error(`build-index: themes/${id} has no theme.json`);
    process.exit(1);
  }
  let theme;
  try {
    theme = JSON.parse(readFileSync(themePath, "utf8"));
  } catch (error) {
    console.error(`build-index: themes/${id}/theme.json: ${error.message}`);
    process.exit(1);
  }
  const hasPreview = existsSync(path.join(ROOT, "themes", id, "preview.png"));
  entries.push(buildIndexEntry(id, theme, hasPreview));
}
const output = serializeIndex(buildIndexObject(entries));
writeFileSync(INDEX_PATH, output);
console.log(`wrote index.json (${entries.length} themes)`);
