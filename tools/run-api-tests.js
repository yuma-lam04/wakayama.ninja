#!/usr/bin/env node

const { spawnSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");

const candidates = [
  process.env.PYTHON,
  path.join(ROOT, ".venv-api", "Scripts", "python.exe"),
  path.join(ROOT, ".venv-api", "bin", "python"),
  "python",
  "python3",
  "py",
].filter(Boolean);

function commandExists(command) {
  if (command.includes(path.sep)) {
    return fs.existsSync(command);
  }

  const result = spawnSync(command, ["--version"], {
    encoding: "utf8",
    shell: process.platform === "win32",
    stdio: "pipe",
  });
  return result.status === 0;
}

function runPython(command) {
  const args = command === "py"
    ? ["-3", "-m", "pytest", "-p", "no:cacheprovider", "tests"]
    : ["-m", "pytest", "-p", "no:cacheprovider", "tests"];

  return spawnSync(command, args, {
    cwd: ROOT,
    shell: process.platform === "win32",
    stdio: "inherit",
  });
}

const python = candidates.find(commandExists);
if (!python) {
  console.error("No Python executable found. Create .venv-api or add python to PATH.");
  process.exit(1);
}

const result = runPython(python);
process.exit(result.status || 0);
