/**
 * scripts/dev-supervisor.js
 * Unified local runner for Educatechs portfolio (:3000) + all 6 real white-label demo apps.
 * Run: node scripts/dev-supervisor.js
 */
const { spawn } = require("child_process");
const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "..");
const venvPy = path.join(root, "demos", ".venv", "Scripts", "python.exe");
const logDir = path.join(root, "demos", ".logs");
fs.mkdirSync(logDir, { recursive: true });

function findPhp() {
  const pkgRoot = path.join(process.env.LOCALAPPDATA || "", "Microsoft", "WinGet", "Packages");
  if (fs.existsSync(pkgRoot)) {
    for (const d of fs.readdirSync(pkgRoot)) {
      if (d.startsWith("PHP.PHP.")) {
        const candidate = path.join(pkgRoot, d, "php.exe");
        if (fs.existsSync(candidate)) return candidate;
      }
    }
  }
  return "php";
}

const phpExe = findPhp();
const npmCmd = process.platform === "win32" ? "npm.cmd" : "npm";
const npmShell = process.platform === "win32";

const services = [
  { name: "portfolio-web", cwd: root, cmd: npmCmd, args: ["run", "dev"], shell: npmShell },
  { name: "hrms-api", cwd: path.join(root, "demos", "hrms", "backend"), cmd: venvPy, args: ["-m", "uvicorn", "server:app", "--host", "127.0.0.1", "--port", "8101"] },
  { name: "hrms-web", cwd: path.join(root, "demos", "hrms", "frontend"), cmd: npmCmd, args: ["run", "dev", "--", "--host", "127.0.0.1", "--port", "3101"], shell: npmShell },
  { name: "connect-web", cwd: path.join(root, "demos", "connect"), cmd: npmCmd, args: ["run", "dev", "--", "-p", "3102"], shell: npmShell },
  { name: "lms-api", cwd: path.join(root, "demos", "lms", "backend"), cmd: venvPy, args: ["-m", "uvicorn", "server:app", "--host", "127.0.0.1", "--port", "8103"] },
  { name: "lms-web", cwd: path.join(root, "demos", "lms", "frontend"), cmd: npmCmd, args: ["run", "dev", "--", "--host", "127.0.0.1", "--port", "3103"], shell: npmShell },
  { name: "catering-api", cwd: path.join(root, "demos", "catering", "backend"), cmd: venvPy, args: ["-m", "uvicorn", "server:app", "--host", "127.0.0.1", "--port", "8104"] },
  { name: "catering-web", cwd: path.join(root, "demos", "catering", "frontend"), cmd: npmCmd, args: ["start"], shell: npmShell, env: { PORT: "3104", BROWSER: "none", CI: "false" } },
  { name: "erp-api", cwd: path.join(root, "demos", "mini-erp", "backend"), cmd: venvPy, args: ["-m", "uvicorn", "server:app", "--host", "127.0.0.1", "--port", "8105"] },
  { name: "erp-web", cwd: path.join(root, "demos", "mini-erp", "frontend"), cmd: npmCmd, args: ["run", "dev", "--", "--host", "127.0.0.1", "--port", "3105"], shell: npmShell },
  { name: "approval-web", cwd: path.join(root, "demos", "approval"), cmd: phpExe, args: ["artisan", "serve", "--host=127.0.0.1", "--port=3106"] },
];

const children = [];

for (const svc of services) {
  const out = fs.openSync(path.join(logDir, `${svc.name}.out.log`), "w");
  const err = fs.openSync(path.join(logDir, `${svc.name}.err.log`), "w");
  const child = spawn(svc.cmd, svc.args, {
    cwd: svc.cwd,
    env: { ...process.env, ...(svc.env || {}) },
    stdio: ["ignore", out, err],
    shell: Boolean(svc.shell),
  });
  child.on("exit", (code) => {
    console.log(`[${svc.name}] exited with code ${code}`);
  });
  child.on("error", (e) => {
    console.error(`[${svc.name}] error:`, e.message);
  });
  children.push({ name: svc.name, child });
  console.log(`[${svc.name}] started (PID ${child.pid})`);
}

function shutdown() {
  for (const { child } of children) {
    try {
      child.kill();
    } catch {}
  }
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
console.log("All 11 services launched. Logs: demos/.logs/*.log");
