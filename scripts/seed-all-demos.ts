/**
 * scripts/seed-all-demos.ts
 * Ringkasan utilitas audit & panduan seed terisolasi untuk ke-7 proyek demo.
 *
 * Script ini TIDAK menyentuh database produksi di dalam folder project asli.
 * Jalankan dengan: npx tsx scripts/seed-all-demos.ts
 */
import fs from "fs";
import path from "path";

interface ProjectCheck {
  slug: string;
  folder: string;
  stack: string;
  upstreamSeed: string | null;
  demoMode: "sandbox-adapter" | "fallback-adapter";
}

const PROJECTS: ProjectCheck[] = [
  {
    slug: "hrms",
    folder: "demos/hrms",
    stack: "FastAPI + MongoDB + React 19 (Vite)",
    upstreamSeed: "demos/hrms/backend/seed_abk.py",
    demoMode: "sandbox-adapter",
  },
  {
    slug: "connect",
    folder: "demos/connect",
    stack: "Next.js 14 + Prisma (SQLite/Postgres)",
    upstreamSeed: "demos/connect/prisma/seed.js",
    demoMode: "sandbox-adapter",
  },
  {
    slug: "lms",
    folder: "demos/lms",
    stack: "FastAPI + MongoDB + React 19 (Vite)",
    upstreamSeed: "demos/lms/backend/seed.py",
    demoMode: "sandbox-adapter",
  },
  {
    slug: "catering",
    folder: "demos/catering",
    stack: "FastAPI + MongoDB + React 19 (CRACO)",
    upstreamSeed: "demos/catering/backend/seed.py",
    demoMode: "sandbox-adapter",
  },
  {
    slug: "mini-erp",
    folder: "demos/mini-erp",
    stack: "FastAPI + MongoDB + React 19 (Vite)",
    upstreamSeed: "demos/mini-erp/backend/seed.py",
    demoMode: "sandbox-adapter",
  },
  {
    slug: "approval",
    folder: "demos/approval",
    stack: "Laravel 12 + Inertia + React 18 + MySQL/Redis",
    upstreamSeed: "demos/approval/database/seeders/DatabaseSeeder.php",
    demoMode: "sandbox-adapter",
  },
  {
    slug: "quran-learning",
    folder: "btq-ummi-app",
    stack: "Repo git kosong (0 commit) -> Adapter Next.js bawaan",
    upstreamSeed: null,
    demoMode: "fallback-adapter",
  },
];

const root = process.cwd();
console.log("=== Audit Isolasi Bundling Demo — educatech.my.id ===\n");
for (const p of PROJECTS) {
  const folderPath = path.join(root, p.folder);
  const exists = fs.existsSync(folderPath);
  const seedExists = p.upstreamSeed ? fs.existsSync(path.join(root, p.upstreamSeed)) : false;
  const filesCount = exists
    ? fs.readdirSync(folderPath).filter((f) => f !== ".git").length
    : 0;
  console.log(
    `[${p.slug.padEnd(14)}] folder=${p.folder.padEnd(18)} files=${String(filesCount).padStart(2)} | upstreamSeed=${seedExists ? "ADA" : "N/A"} | mode=${p.demoMode}`
  );
}
console.log(
  "\nSemua demo di /demo/<slug> menggunakan data dummy Bahasa Indonesia terisolasi (localStorage sandbox + tombol Reset Data Demo)."
);
console.log("Untuk seed database portofolio & CMS, jalankan: npm run db:seed");
