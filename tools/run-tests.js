#!/usr/bin/env node
/**
 * run-tests.js
 *
 * tests/ 配下のテストファイル(*.test.js / *.test.cjs / *.test.mjs)をすべて集めて
 * node --test で実行する。シェルのglob展開に頼らないため、Windowsでも Linux でも同じ動きになる。
 *
 * 使い方:
 *   npm test
 */

const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

const ROOT = path.resolve(__dirname, "..");
const TESTS_DIR = path.join(ROOT, "tests");
const TEST_FILE_RE = /\.test\.(?:[cm]?js)$/;

/**
 * dir 以下を再帰的にたどり、テストファイルの絶対パスを集める。
 */
function collectTests(dir) {
  const found = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      found.push(...collectTests(full));
    } else if (entry.isFile() && TEST_FILE_RE.test(entry.name)) {
      found.push(full);
    }
  }
  return found;
}

function main() {
  if (!fs.existsSync(TESTS_DIR)) {
    console.error(`[error] テストディレクトリが見つかりません: ${path.relative(ROOT, TESTS_DIR)}`);
    return 1;
  }

  // OSに依存せず実行順が安定するよう、ルートからの相対パスを辞書順に並べる
  const files = collectTests(TESTS_DIR)
    .map((file) => path.relative(ROOT, file))
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));

  if (files.length === 0) {
    console.error("[error] 実行するテストファイルが見つかりません: tests/**/*.test.{js,cjs,mjs}");
    return 1;
  }

  console.log(`run-tests: ${files.length} files`);

  // 子プロセスの終了コードをそのまま返す(シグナル終了などで status が null の場合は失敗扱い)
  const result = spawnSync(
    process.execPath,
    ["--experimental-vm-modules", "--test", ...files],
    { cwd: ROOT, stdio: "inherit" }
  );
  if (result.error) {
    console.error(`[error] ${result.error.message}`);
    return 1;
  }
  return result.status === null ? 1 : result.status;
}

process.exitCode = main();
