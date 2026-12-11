#!/usr/bin/env node
/**
 * Cloudflare Workers Static Assetsへ渡す2つの配信ツリーを作る。
 *
 * 原因: apps/ と labs/ はどちらも /shared/... を参照するが、Workersは
 *       assets.directoryで指定したディレクトリだけを配信する。
 * 修正: 各公開ルートをdistへコピーし、その中へshared/を複製する。
 * 理由: サイト側の絶対URLを変えず、VPSと同じ公開パスを維持できる。
 */

const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const DIST_DIR = path.join(ROOT, "dist");
const SHARED_DIR = path.join(ROOT, "shared");
const FREE_PLAN_FILE_LIMIT = 20_000;
const ASSET_SIZE_LIMIT = 25 * 1024 * 1024;

const targets = [
  {
    name: "main",
    source: path.join(ROOT, "apps"),
    output: path.join(DIST_DIR, "main"),
    notFound: path.join(SHARED_DIR, "404.html"),
  },
  {
    name: "labs",
    source: path.join(ROOT, "labs"),
    output: path.join(DIST_DIR, "labs"),
    notFound: path.join(ROOT, "labs", "404.html"),
  },
];

if (process.argv.includes("--clean")) {
  // 原因: 前回のdistが残るとcheck-jsが公開元と生成物を重複検査する。
  // 修正: verifyより前に生成物だけを削除できる専用モードを用意する。
  // 理由: 検査件数を常にリポジトリのソースだけに固定するため。
  fs.rmSync(DIST_DIR, { recursive: true, force: true });
  console.log("build-deploy: cleaned dist");
  process.exit(0);
}

function copyDirectory(source, destination) {
  if (!fs.existsSync(source)) {
    throw new Error(`copy source not found: ${path.relative(ROOT, source)}`);
  }

  fs.cpSync(source, destination, {
    recursive: true,
    force: true,
  });
}

function listFiles(directory) {
  const files = [];
  const entries = fs.readdirSync(directory, { withFileTypes: true });

  for (const entry of entries) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...listFiles(fullPath));
    } else if (entry.isFile()) {
      files.push(fullPath);
    }
  }

  return files;
}

function validateOutput(target) {
  const requiredFiles = [
    path.join(target.output, "index.html"),
    path.join(target.output, "404.html"),
    // Static Assets向けの保護・キャッシュヘッダ定義が両配信ツリーに含まれることを検証する。
    path.join(target.output, "_headers"),
    path.join(target.output, "shared", "shared.css"),
    path.join(target.output, "shared", "nav.js"),
  ];

  // 本体の旧URL転送ルールが配信ツリーへ確実に含まれることを検証する。
  if (target.name === "main") {
    requiredFiles.push(path.join(target.output, "_redirects"));
  }

  for (const requiredFile of requiredFiles) {
    if (!fs.existsSync(requiredFile)) {
      throw new Error(`required deploy file not found: ${path.relative(ROOT, requiredFile)}`);
    }
  }

  const files = listFiles(target.output);
  if (files.length > FREE_PLAN_FILE_LIMIT) {
    throw new Error(`${target.name}: ${files.length} files exceeds Cloudflare's free-plan limit`);
  }

  for (const file of files) {
    const size = fs.statSync(file).size;
    if (size > ASSET_SIZE_LIMIT) {
      throw new Error(`${path.relative(ROOT, file)} exceeds Cloudflare's 25 MiB asset limit`);
    }
  }

  const totalBytes = files.reduce((sum, file) => sum + fs.statSync(file).size, 0);
  console.log(
    `  ${target.name}: ${files.length} files, ${(totalBytes / 1024 / 1024).toFixed(2)} MiB`
  );
}

fs.rmSync(DIST_DIR, { recursive: true, force: true });
fs.mkdirSync(DIST_DIR, { recursive: true });

console.log("build-deploy:");
for (const target of targets) {
  copyDirectory(target.source, target.output);
  copyDirectory(SHARED_DIR, path.join(target.output, "shared"));

  // Workersの404-pageは配信ルート直下に404.htmlが必要。
  fs.copyFileSync(target.notFound, path.join(target.output, "404.html"));
  validateOutput(target);
}

console.log("done.");
