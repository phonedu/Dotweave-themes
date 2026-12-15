#!/usr/bin/env node
// Regenerate index.json from themes/*/theme.json. CI checks it does not drift.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import {
  INDEX_PATH,
  ROOT,
  buildIndexEntry,
  buildIndexObject,
  serializeIndex,
  themeDirs,
} from "./lib.mjs";

const entries = [];
for (const id of themeDirs()) {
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
