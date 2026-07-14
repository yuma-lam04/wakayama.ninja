#!/usr/bin/env node

const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");
const vm = require("vm");

const ROOT = path.resolve(__dirname, "..");
const SKIP_DIRS = new Set([
  ".git",
  ".codex-python-deps",
  ".pytest_cache",
  ".test-tmp",
  ".venv",
  ".venv-api",
  ".wrangler",
  "dist",
  "node_modules",
  "vendor_py",
]);

function collectJsFiles(dir, files = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name) && !entry.name.startsWith("pytest-cache-files-")) {
        collectJsFiles(path.join(dir, entry.name), files);
      }
      continue;
    }

    if (entry.isFile() && (entry.name.endsWith(".js") || entry.name.endsWith(".mjs"))) {
      files.push(path.join(dir, entry.name));
    }
  }

  return files;
}

const files = collectJsFiles(ROOT);

for (const file of files) {
  const source = fs.readFileSync(file, "utf8").replace(/^#!.*\r?\n/, "");
  try {
    if (file.endsWith(".mjs")) {
      // 原因: vm.ScriptはES moduleのimport/export構文をscriptとして扱い失敗する。
      // 修正: .mjsだけNode自身の--checkへ渡す。
      // 理由: 静的ページのscript検査を維持しながらWorker entrypointもverify対象にするため。
      const result = spawnSync(process.execPath, ["--check", file], { encoding: "utf8" });
      if (result.status !== 0) {
        throw new Error((result.stderr || result.stdout).trim());
      }
    } else {
      new vm.Script(source, { filename: path.relative(ROOT, file) });
    }
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}

console.log(`ok: ${files.length} JavaScript files parsed`);
