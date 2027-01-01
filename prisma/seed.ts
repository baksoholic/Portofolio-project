import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  console.log("🌱 Seeding database educatech.my.id ...");

  // 1. Admin User (credentials strictly from .env with safe placeholder default for first local run)
  const adminEmail = (process.env.ADMIN_EMAIL || "admin@educatech.my.id").toLowerCase().trim();
  const adminPassword = process.env.ADMIN_PASSWORD || "ChangeMe_Admin2027!";
  const adminName = process.env.ADMIN_NAME || "Administrator Educatech";
  const passwordHash = await bcrypt.hash(adminPassword, 12);

  await prisma.adminUser.upsert({
    where: { email: adminEmail },
    update: {
      name: adminName,
    },
    create: {
      email: adminEmail,
      name: adminName,
      passwordHash,
      role: "SUPERADMIN",
      isActive: true,
    },
  });
  console.log(`  ✓ Admin user ready: ${adminEmail}`);

  // 2. Site Settings
  const defaultStats = [
    { label: "Sistem Siap Deploy", value: 7, suffix: "+", note: "Bundle demo interaktif" },
    { label: "Modul Bisnis Terintegrasi", value: 48, suffix: "+", note: "SDM, LMS, ERP, Approval" },
    { label: "Efisiensi Operasional", value: 70, suffix: "%", note: "Estimasi penghematan waktu" },
    { label: "Mode Sandbox Aman", value: 100, suffix: "%", note: "Data dummy terisolasi" },
  ];

  await prisma.siteSetting.upsert({
    where: { id: "default" },
    update: {},
    create: {
      id: "default",
      brandName: "Educatech",
      domain: "educatech.my.id",
      tagline: "Sistem Aplikasi Siap Pakai, Instalasi & Kustomisasi End-to-End",
      heroTitle: "Bangun Infrastruktur Digital Institusi & Bisnis Lebih Cepat",
      heroSubtitle:
        "7 sistem perangkat lunak siap produksi dengan demo interaktif terisolasi, arsitektur rapi, serta layanan instalasi server dan kustomisasi sesuai kebutuhan Anda.",
      contactEmail: "halo@educatech.my.id",
      whatsappNumber: "6281234567890",
      githubUrl: "https://github.com/baksoholic",
      linkedinUrl: "",
      instagramUrl: "",
      websiteUrl: "https://educatech.my.id",
      priceDisplayMode: "AUTO",
      paymentMode: process.env.PAYMENT_MODE === "production" ? "production" : "mock",
      heroStatsJson: JSON.stringify(defaultStats),
      footerNote: "Independent Software Engineer & Systems Architect — educatech.my.id",
    },
  });
  console.log("  ✓ Site settings ready");

  // 3. Katalog 7 Proyek Utama (sesuai audit folder lokal)
  const products = [
    {
      slug: "hrms",
      name: "HRMS (Human Resource Management System)",
      caseStudySublabel: null,
      category: "SDM & Operasional",
      shortSummary:
        "Sistem manajemen kepegawaian terpadu: database pegawai, presensi mesin absensi, cuti bertingkat, evaluasi kinerja radar, dan penggajian PPh 21 otomatis.",
      fullDescription:
        "Platform HRMS lengkap yang dirancang untuk institusi pendidikan, yayasan, dan perusahaan modern. Mencakup siklus hidup pegawai mulai dari profil lengkap, impor log kehadiran Fingerspot (CSV/Excel), pengajuan cuti dengan approval 2 tahap, penilaian kinerja berjenjang dengan grafik radar, hingga kalkulasi gaji dinamis & PPh 21 progresif lengkap dengan slip gaji QR Code.",
      featuresJson: JSON.stringify([
        "Data induk pegawai, keluarga, pendidikan, karir & pelatihan",
        "Presensi & impor log Fingerspot (CSV/Excel) dengan aturan jam per jabatan",
        "Alur pengajuan & persetujuan cuti/izin 2 tahap (Atasan → HR)",
        "Penilaian kinerja pegawai Tier 1 & Tier 2 + grafik radar",
        "Penggajian dinamis (PTY/PTTY/PKWT/Freelance) + PPh 21 progresif",
        "Slip gaji PDF siap cetak dengan QR Code verifikasi & RBAC lengkap",
      ]),
      modulesJson: JSON.stringify([
        { name: "Direktori Pegawai", desc: "Profil, riwayat karir, dokumen & kontrak." },
        { name: "Presensi & Keterlambatan", desc: "Rekap harian, batas masuk per jabatan, impor log." },
        { name: "Cuti & Perizinan", desc: "Saldo cuti, pengajuan online & approval 2 tingkat." },
        { name: "Payroll & PPh 21", desc: "Formula dinamis, tunjangan transport & slip digital." },
        { name: "Evaluasi Kinerja", desc: "Penilaian 360/berjenjang & visualisasi radar." },
        { name: "RBAC & Ekspor Excel", desc: "Multi-role (Admin, Kabid, Keuangan, Pegawai, Viewer)." },
      ]),
      techStackJson: JSON.stringify(["FastAPI", "MongoDB", "React 19", "Vite", "Tailwind CSS", "Recharts", "ReportLab"]),
      serverRequirements: "VPS 2 vCPU, 4 GB RAM, 40 GB SSD, Docker Compose, MongoDB 7",
      installEstimate: "3–5 hari kerja",
      accentToken: "indigo",
      bentoSpan: "wide",
      sourceFolder: "demos/hrms",
      demoAdapterType: "sandbox",
      demoEnabled: true,
      demoUrl: process.env.DEMO_HRMS_URL || "/demo/hrms",
      status: "PUBLISHED",
      sortOrder: 1,
    },
    {
      slug: "connect",
      name: "Connect Suite — KPI Tracking & Manajemen Dokumen",
      caseStudySublabel: "Portal Arsip, Persuratan & KPI",
      category: "SDM & Operasional",
      shortSummary:
        "Portal tata kelola persuratan dinas, disposisi dokumen cloud, pelacakan KPI kuartalan, program kerja, dan manajemen aset dalam satu ruang kerja.",
      fullDescription:
        "Connect Suite menyatukan manajemen dokumen resmi (Surat Masuk, Surat Keluar bernomor otomatis, Laporan Unit), persetujuan berjenjang lintas pimpinan, serta dashboard KPI strategis (BSC/kuartalan) dengan histori realisasi & unggah bukti. Mendukung RBAC 3+ level, integrasi Google Drive API v3 dengan fallback lokal, dan notifikasi email otomatis.",
      featuresJson: JSON.stringify([
        "Manajemen dokumen & penomoran surat keluar otomatis terstandarisasi",
        "Persetujuan berjenjang (Multi-stage Approval Flow) & jejak audit",
        "Tracking KPI kuartalan (Q1–Q4), bobot skor & indikator warna status",
        "Tautan program kerja ke indikator KPI & realisasi anggaran",
        "Integrasi Google Drive API v3 (dengan fallback penyimpanan lokal)",
        "RBAC Superadmin, Eksekutif (Read-Only), dan Kepala Unit/Bidang",
      ]),
      modulesJson: JSON.stringify([
        { name: "Arsip & Persuratan", desc: "Penomoran otomatis, distribusi & tanda terima digital." },
        { name: "KPI Scorecard", desc: "Target tahunan/kuartalan, bobot, bukti & status warna." },
        { name: "Program Kerja", desc: "Pantau progres inisiatif unit & keterkaitan KPI." },
        { name: "Alur Persetujuan", desc: "Konfigurasi urutan verifikasi & riwayat aksi." },
        { name: "Peta Aset & Kas RT", desc: "Inventaris aset strategis & transaksi operasional." },
        { name: "Audit Log & Notifikasi", desc: "Pencatatan aktivitas lengkap & pemberitahuan email." },
      ]),
      techStackJson: JSON.stringify(["Next.js 14", "TypeScript", "Prisma", "SQLite/PostgreSQL", "NextAuth", "Google Drive API"]),
      serverRequirements: "VPS 2 vCPU, 2–4 GB RAM, 30 GB SSD, Node.js 20+ atau Docker",
      installEstimate: "2–4 hari kerja",
      accentToken: "cyan",
      bentoSpan: "normal",
      sourceFolder: "demos/connect",
      demoAdapterType: "sandbox",
      demoEnabled: true,
      demoUrl: process.env.DEMO_CONNECT_URL || "/demo/connect",
      status: "PUBLISHED",
      sortOrder: 2,
    },
    {
      slug: "lms",
      name: "Modern LMS Platform",
      caseStudySublabel: "Platform E-Learning & Sertifikasi",
      category: "Pendidikan",
      shortSummary:
        "Platform e-learning internal dengan builder kursus, modul video & PDF, tugas esai, ujian akhir berbatas waktu, pelatihan offline, dan sertifikat QR Code.",
      fullDescription:
        "Learning Management System modern yang dirancang untuk program pelatihan guru, staf, maupun peserta didik. Menyediakan penargetan kursus per unit/jabatan, manajemen modul multimedia, antrean penilaian fasilitator, ujian akhir berbatas waktu yang divalidasi server, pencatatan pelatihan luring (JP), serta penerbitan sertifikat PDF otomatis dengan halaman verifikasi QR.",
      featuresJson: JSON.stringify([
        "Course builder dengan target unit & jabatan peserta",
        "Modul video embed, dokumen materi & progres penyelesaian",
        "Kuis/tugas esai dengan antrean penilaian fasilitator",
        "Ujian akhir berbatas waktu (server-enforced timer)",
        "Manajemen pelatihan offline (JP) & sinkronisasi riwayat diklat",
        "Sertifikat PDF otomatis lengkap dengan nomor seri & QR verify",
      ]),
      modulesJson: JSON.stringify([
        { name: "Katalog & Course Builder", desc: "Susun kurikulum, modul, dan target peserta." },
        { name: "Ruang Belajar Peserta", desc: "Video, materi unduhan & tracker progres belajar." },
        { name: "Asesmen & Review Queue", desc: "Penilaian esai & ujian akhir berbatas waktu." },
        { name: "Pelatihan Offline (JP)", desc: "Input diklat luring & generate sertifikat massal." },
        { name: "Verifikasi Sertifikat QR", desc: "Validasi keaslian nomor seri secara publik." },
        { name: "Analitik & Integrasi SSO", desc: "Pantau kelulusan per unit & opsi SSO HRMS." },
      ]),
      techStackJson: JSON.stringify(["FastAPI", "MongoDB", "React 19", "TypeScript", "Tailwind v4", "ReportLab", "QRCode"]),
      serverRequirements: "VPS 2 vCPU, 4 GB RAM, 40 GB SSD, Docker Compose, MongoDB 4.4+",
      installEstimate: "3–5 hari kerja",
      accentToken: "violet",
      bentoSpan: "normal",
      sourceFolder: "demos/lms",
      demoAdapterType: "sandbox",
      demoEnabled: true,
      demoUrl: process.env.DEMO_LMS_URL || "/demo/lms",
      status: "PUBLISHED",
      sortOrder: 3,
    },
    {
      slug: "catering",
      name: "Aplikasi Pengelolaan Katering",
      caseStudySublabel: null,
      category: "Bisnis & F&B",
      shortSummary:
        "Sistem operasional katering menyeluruh: katalog paket, pengiriman harian per pelanggan, pengeluaran dapur, stok bahan logistik, buku kas, dan invoice otomatis.",
      fullDescription:
        "Dibangun khusus untuk pelaku usaha katering harian, katering kantor, maupun katering sekolah. Menghubungkan pencatatan belanja harian langsung ke buku kas dan mutasi stok logistik, merekap pengiriman per pelanggan dan paket, serta menerbitkan tagihan otomatis dengan perhitungan pajak, kartu piutang, dan laporan laba rugi.",
      featuresJson: JSON.stringify([
        "Manajemen pengiriman harian per pelanggan & paket menu",
        "Belanja & pengeluaran dapur terintegrasi otomatis ke buku kas",
        "Logistik stok bahan baku, mutasi masuk/keluar & stock opname",
        "Pembuatan invoice otomatis dengan perhitungan PPh & status lunas",
        "Buku kas, kartu piutang pelanggan & laporan laba rugi bulanan",
        "Multi-role (Admin, Keuangan, Logistik) + profil publik katering",
      ]),
      modulesJson: JSON.stringify([
        { name: "Ringkasan Keuangan", desc: "Omzet, belanja dapur, saldo kas & piutang aktif." },
        { name: "Jadwal Pengiriman", desc: "Pencatatan porsi harian per klien & paket menu." },
        { name: "Belanja & Logistik", desc: "Master bahan, mutasi stok & opname berkala." },
        { name: "Invoice & Piutang", desc: "Tagihan otomatis, cetak PDF & pelunasan bertahap." },
        { name: "Laporan Laba Rugi", desc: "Rekap margin per periode & kategori biaya." },
        { name: "Manajemen Klien", desc: "Data pelanggan korporat, kontrak & histori order." },
      ]),
      techStackJson: JSON.stringify(["FastAPI", "MongoDB", "React 19", "Tailwind CSS", "Recharts", "PyJWT", "bcrypt"]),
      serverRequirements: "VPS 2 vCPU, 2–4 GB RAM, 30 GB SSD, Docker Compose, MongoDB 7",
      installEstimate: "2–4 hari kerja",
      accentToken: "cyan",
      bentoSpan: "normal",
      sourceFolder: "demos/catering",
      demoAdapterType: "sandbox",
      demoEnabled: true,
      demoUrl: process.env.DEMO_CATERING_URL || "/demo/catering",
      status: "PUBLISHED",
      sortOrder: 4,
    },
    {
      slug: "mini-erp",
      name: "Aplikasi Mini-ERP (POS, Katering & Usaha Lainnya)",
      caseStudySublabel: null,
      category: "Bisnis & F&B",
      shortSummary:
        "Mini-ERP multi-unit usaha dengan POS kasir retail, katering internal, pembiayaan pegawai, program klub/bimbel, serta akuntansi double-entry otomatis.",
      fullDescription:
        "Sistem ERP ringkas namun menyeluruh untuk organisasi atau grup usaha yang mengelola beberapa lini bisnis sekaligus (Retail/Mart, Katering, Pembiayaan/Cicilan, serta Kelas/Bimbel/Olahraga). Setiap transaksi di kasir, katering, maupun cicilan langsung membentuk jurnal akuntansi berpasangan (double-entry) sehingga neraca, laba rugi, buku kas, dan kartu piutang selalu seimbang.",
      featuresJson: JSON.stringify([
        "Point of Sale (POS) retail dengan diskon member, poin & struk email",
        "Katering internal dengan tagihan otomatis per divisi/pelanggan",
        "Modul pembiayaan & angsuran bulanan + margin ditangguhkan",
        "Unit layanan tambahan (Bimbel, Klub Olahraga, dll) & tagihan SPP",
        "Akuntansi double-entry otomatis: Neraca, Laba Rugi, Kas & Piutang",
        "Manajemen rekening Kas/Bank/QRIS & ekspor laporan Excel/PDF",
      ]),
      modulesJson: JSON.stringify([
        { name: "POS Kasir & Stok", desc: "Keranjang cepat, member NIP/HP & kontrol stok menipis." },
        { name: "Katering Multi-Unit", desc: "Pesanan harian, penagihan kolektif & status kirim." },
        { name: "Pembiayaan & Angsuran", desc: "Jadwal cicilan otomatis & rekonsiliasi payroll." },
        { name: "Program & Divisi Usaha", desc: "Kelola bimbel/klub, peserta & pengingat tagihan." },
        { name: "Akuntansi Double-Entry", desc: "Jurnal otomatis, Laba Rugi konsolidasi & Neraca." },
        { name: "Portal Anggota & Slip", desc: "Riwayat belanja & slip potongan bulanan mandiri." },
      ]),
      techStackJson: JSON.stringify(["FastAPI", "MongoDB", "React 19", "TypeScript", "Tailwind v4", "Motion", "Recharts"]),
      serverRequirements: "VPS 2 vCPU, 4 GB RAM, 50 GB SSD, Docker Compose, MongoDB 7",
      installEstimate: "4–7 hari kerja",
      accentToken: "indigo",
      bentoSpan: "wide",
      sourceFolder: "demos/mini-erp",
      demoAdapterType: "sandbox",
      demoEnabled: true,
      demoUrl: process.env.DEMO_MINI_ERP_URL || "/demo/mini-erp",
      status: "PUBLISHED",
      sortOrder: 5,
    },
    {
      slug: "approval",
      name: "Aplikasi Approval (Workflow Persetujuan Digital)",
      caseStudySublabel: null,
      category: "Workflow",
      shortSummary:
        "Mesin pengajuan & persetujuan dokumen dinamis dengan drag-and-drop form builder, rantai approval multi-level, notifikasi real-time, dan audit trail.",
      fullDescription:
        "Permudah birokrasi internal dengan sistem workflow persetujuan digital yang fleksibel. Admin dapat merancang formulir pengajuan kustom (teks, angka, tanggal, dropdown, lampiran) lengkap dengan urutan approver berjenjang. Mendukung aksi Setujui, Tolak, dan Kembalikan untuk Revisi, WebSocket notifikasi real-time, serta penyimpanan lampiran ke cloud atau disk lokal.",
      featuresJson: JSON.stringify([
        "Dynamic Form Builder drag-and-drop dengan aturan validasi fleksibel",
        "Rantai persetujuan multi-tahap (Approve, Reject, Revisi)",
        "Activity Log & audit trail lengkap untuk setiap tindakan",
        "Notifikasi real-time & email otomatis pada tiap perubahan status",
        "Lampiran dokumen terintegrasi Google Drive / penyimpanan lokal",
        "Role-based access (Superadmin, Approver, Archiver, Pemohon)",
      ]),
      modulesJson: JSON.stringify([
        { name: "Dynamic Form Builder", desc: "Susun kolom formulir & urutan drag-and-drop." },
        { name: "Rantai Approval", desc: "Konfigurasi approver berjenjang per jenis formulir." },
        { name: "Inbox Persetujuan", desc: "Filter menunggu review, setujui, tolak, atau revisi." },
        { name: "Riwayat & Tracking", desc: "Pantau posisi dokumen secara real-time." },
        { name: "Arsip Digital", desc: "Dokumen final tersimpan aman & mudah dicari." },
        { name: "Audit Trail", desc: "Log stempel waktu, aktor & catatan keputusan." },
      ]),
      techStackJson: JSON.stringify(["Laravel 12", "PHP 8.2+", "Inertia.js", "React 18", "MySQL 8", "Redis", "TipTap", "DnD Kit"]),
      serverRequirements: "VPS 2 vCPU, 4 GB RAM, 40 GB SSD, Docker Compose (MySQL 8 + Redis 7)",
      installEstimate: "3–5 hari kerja",
      accentToken: "violet",
      bentoSpan: "normal",
      sourceFolder: "demos/approval",
      demoAdapterType: "sandbox",
      demoEnabled: true,
      demoUrl: process.env.DEMO_APPROVAL_URL || "/demo/approval",
      status: "PUBLISHED",
      sortOrder: 6,
    },
    {
      slug: "quran-learning",
      name: "Aplikasi Pengelolaan Pembelajaran Qur'an",
      caseStudySublabel: null,
      category: "Pendidikan",
      shortSummary:
        "Sistem manajemen halaqah, mutaba'ah setoran tilawah & tahfidz, evaluasi makhraj/tajwid, absensi santri, dan rapor perkembangan digital.",
      fullDescription:
        "Dirancang untuk rumah tahfidz, sekolah Islam, dan lembaga pendidikan Al-Qur'an guna memantau perkembangan belajar setiap santri secara terstruktur. Memudahkan ustadz/ustadzah mencatat setoran jilid & juz harian, menilai aspek makhraj/kelancaran/tajwid, menjadwalkan ujian kenaikan jilid (munaqasyah), serta menyediakan laporan perkembangan yang transparan bagi orang tua.",
      featuresJson: JSON.stringify([
        "Manajemen halaqah, kelompok level jilid/tahfidz & pembimbing",
        "Input mutaba'ah setoran harian (Ziyadah, Muraja'ah, Tilawah)",
        "Penilaian kualitas bacaan (Makhraj, Tajwid, Kelancaran & Catatan)",
        "Tracking progres kenaikan jilid & target hafalan juz per santri",
        "Penjadwalan evaluasi / munaqasyah & rekap kehadiran santri",
        "Ringkasan rapor digital & indikator santri perlu pendampingan",
      ]),
      modulesJson: JSON.stringify([
        { name: "Data Santri & Halaqah", desc: "Kelompok belajar, pengampu & target capaian." },
        { name: "Mutaba'ah Harian", desc: "Catat setoran halaman/ayat & nilai instan." },
        { name: "Evaluasi Tajwid", desc: "Skor makhraj, ghunnah, mad & kelancaran." },
        { name: "Jadwal Munaqasyah", desc: "Antrean ujian kenaikan jilid/tahfidz." },
        { name: "Rapor & Progres", desc: "Visualisasi grafik hafalan & rekap orang tua." },
        { name: "Absensi Pertemuan", desc: "Presensi harian santri & kehadiran pengampu." },
      ]),
      techStackJson: JSON.stringify(["Next.js", "TypeScript", "Tailwind CSS", "Prisma", "PostgreSQL", "Recharts"]),
      serverRequirements: "VPS 1–2 vCPU, 2 GB RAM, 20 GB SSD, Docker Compose",
      installEstimate: "2–4 hari kerja",
      accentToken: "cyan",
      bentoSpan: "normal",
      sourceFolder: "standalone-adapter",
      demoAdapterType: "fallback_adapter",
      demoEnabled: true,
      demoUrl: process.env.DEMO_QURAN_URL || "/demo/quran-learning",
      status: "PUBLISHED",
      sortOrder: 7,
    },
  ];

  const productMap = new Map<string, string>();
  for (const prod of products) {
    const record = await prisma.product.upsert({
      where: { slug: prod.slug },
      update: {},
      create: prod,
    });
    productMap.set(prod.slug, record.id);
  }
  console.log(`  ✓ ${products.length} products seeded`);

  // 4. Default Pricing Packages (Placeholder Rp 0 / Atur Harga di Admin — idempotent check)
  const existingPackageCount = await prisma.pricingPackage.count();
  if (existingPackageCount === 0) {
    // Global service tiers shown on landing page & usable across projects
    const globalPackages = [
      {
        productId: null,
        name: "Paket Lisensi Source / Siap Pakai",
        type: "LICENSE",
        description: "Cocok untuk tim IT internal yang ingin meng-host dan mengelola aplikasi di server sendiri.",
        priceIdr: 0,
        compareAtPrice: null,
        isPriceVisible: false, // Tampilkan "Atur Harga di Admin" / "Hubungi untuk Harga" sampai diset
        deliveryEstimate: "Serah terima 1–2 hari kerja",
        benefitsJson: JSON.stringify([
          "Akses bundling aplikasi & dokumentasi teknis lengkap",
          "Panduan Docker Compose & contoh konfigurasi .env",
          "Skema database & script seed awal",
          "Sesi onboarding teknis (1x online call)",
        ]),
        isRecommended: false,
        sortOrder: 1,
      },
      {
        productId: null,
        name: "Paket Instalasi & Deploy Server",
        type: "INSTALLATION",
        description: "Instalasi menyeluruh di VPS Anda lengkap dengan domain, SSL HTTPS, backup otomatis & siap pakai.",
        priceIdr: 0,
        compareAtPrice: null,
        isPriceVisible: false,
        deliveryEstimate: "2–5 hari kerja",
        benefitsJson: JSON.stringify([
          "Setup Docker, Reverse Proxy (Caddy/Nginx) & HTTPS otomatis",
          "Konfigurasi database, backup terjadwal & domain pilihan Anda",
          "Penyesuaian logo, warna identitas, dan akun admin awal",
          "Pelatihan penggunaan tim admin & garansi bug 30 hari",
        ]),
        isRecommended: true,
        sortOrder: 2,
      },
      {
        productId: null,
        name: "Paket Kustomisasi & Integrasi Khusus",
        type: "CUSTOMIZATION",
        description: "Modifikasi alur kerja, laporan, integrasi SSO/WhatsApp/Payment, atau penambahan modul baru.",
        priceIdr: 0,
        compareAtPrice: null,
        isPriceVisible: false,
        deliveryEstimate: "Estimasi sesuai scope (1–4 minggu)",
        benefitsJson: JSON.stringify([
          "Discovery & perancangan kebutuhan bisnis bersama Anda",
          "Pengembangan fitur, role, atau integrasi API pihak ketiga",
          "UAT (User Acceptance Test) & migrasi data awal",
          "Prioritas dukungan teknis & dokumentasi perubahan",
        ]),
        isRecommended: false,
        sortOrder: 3,
      },
      {
        productId: null,
        name: "Add-on: Setup Domain, Email & Monitoring",
        type: "ADDON",
        description: "Konfigurasi DNS, SPF/DKIM email domain sendiri (Resend/SMTP), serta uptime monitoring.",
        priceIdr: 0,
        compareAtPrice: null,
        isPriceVisible: false,
        deliveryEstimate: "1 hari kerja",
        benefitsJson: JSON.stringify([
          "Verifikasi DNS SPF, DKIM, DMARC untuk email domain",
          "Pengujian pengiriman email invoice & notifikasi",
          "Alert status server via email/Telegram",
        ]),
        isRecommended: false,
        sortOrder: 4,
      },
      {
        productId: null,
        name: "Add-on: Pelatihan Tim & SOP Digital",
        type: "ADDON",
        description: "Sesi pelatihan interaktif bagi admin/staf lengkap dengan panduan ringkas penggunaan.",
        priceIdr: 0,
        compareAtPrice: null,
        isPriceVisible: false,
        deliveryEstimate: "1–2 sesi daring/luring",
        benefitsJson: JSON.stringify([
          "Modul ringkas operasional per role pengguna",
          "Sesi Q&A dan simulasi kasus harian",
          "Rekaman sesi untuk onboarding staf baru",
        ]),
        isRecommended: false,
        sortOrder: 5,
      },
    ];

    await prisma.pricingPackage.createMany({ data: globalPackages });

    // Product-specific starter packages (editable in /admin/pricing)
    for (const prod of products) {
      const pid = productMap.get(prod.slug);
      if (!pid) continue;
      await prisma.pricingPackage.createMany({
        data: [
          {
            productId: pid,
            name: `Lisensi & Instalasi — ${prod.slug.toUpperCase()}`,
            type: "INSTALLATION",
            description: `Pemasangan lengkap ${prod.name} di server Anda beserta penyesuaian brand & akun admin.`,
            priceIdr: 0,
            isPriceVisible: false,
            deliveryEstimate: prod.installEstimate,
            benefitsJson: JSON.stringify([
              "Deploy Docker Compose + domain & HTTPS otomatis",
              "Rebranding identitas (logo, warna, nama institusi)",
              "Inisialisasi database & pelatihan admin",
            ]),
            isRecommended: true,
            sortOrder: 1,
          },
          {
            productId: pid,
            name: `Lisensi Sistem — ${prod.slug.toUpperCase()}`,
            type: "LICENSE",
            description: `Paket bundling sistem ${prod.name} untuk dijalankan secara mandiri oleh tim Anda.`,
            priceIdr: 0,
            isPriceVisible: false,
            deliveryEstimate: "1–2 hari kerja",
            benefitsJson: JSON.stringify([
              "Source code / container bundle siap deploy",
              "File migrasi & seed database awal",
              "Dokumentasi instalasi & panduan teknis",
            ]),
            isRecommended: false,
            sortOrder: 2,
          },
          {
            productId: pid,
            name: `Kustomisasi Modul — ${prod.slug.toUpperCase()}`,
            type: "CUSTOMIZATION",
            description: `Penyesuaian alur kerja, laporan khusus, atau integrasi API untuk ${prod.name}.`,
            priceIdr: 0,
            isPriceVisible: false,
            deliveryEstimate: "Sesuai ruang lingkup",
            benefitsJson: JSON.stringify([
              "Analisis kebutuhan & wireframe perubahan",
              "Penyesuaian modul, laporan PDF/Excel, atau webhook",
              "Pengujian menyeluruh sebelum go-live",
            ]),
            isRecommended: false,
            sortOrder: 3,
          },
        ],
      });
    }
    console.log("  ✓ Default pricing packages seeded (placeholder Rp 0 — atur dari /admin/pricing)");
  }

  // 5. Default FAQ Items
  const existingFaqCount = await prisma.faqItem.count();
  if (existingFaqCount === 0) {
    await prisma.faqItem.createMany({
      data: [
        {
          question: "Apakah data pada Live Demo aman dan terpisah dari data produksi?",
          answer:
            "Ya. Seluruh demo di educatech.my.id berjalan dalam sandbox terisolasi menggunakan data dummy realistis Bahasa Indonesia. Perubahan yang Anda lakukan selama mencoba hanya tersimpan di browser Anda dan dapat di-reset kapan saja melalui tombol 'Reset Data Demo'.",
          sortOrder: 1,
          isActive: true,
        },
        {
          question: "Bagaimana sistem harga dan penentuan biaya kustomisasi bekerja?",
          answer:
            "Harga paket lisensi, instalasi, dan add-on dikelola secara dinamis melalui panel backend. Untuk kebutuhan kustomisasi khusus atau integrasi API pihak ketiga, Anda dapat mengirim permintaan penawaran melalui checkout agar kami kirimkan rincian estimasi biaya dan waktu pengerjaan.",
          sortOrder: 2,
          isActive: true,
        },
        {
          question: "Apakah aplikasi bisa di-deploy di VPS atau server milik sendiri (self-hosted)?",
          answer:
            "Sangat bisa. Semua sistem disiapkan dengan arsitektur Docker Compose dan reverse proxy (Caddy/Nginx) sehingga mudah di-deploy di VPS Ubuntu milik Anda sendiri tanpa ketergantungan vendor (vendor lock-in).",
          sortOrder: 3,
          isActive: true,
        },
        {
          question: "Apakah logo, warna brand, dan alur approval bisa disesuaikan?",
          answer:
            "Ya. Layanan instalasi sudah mencakup penyesuaian identitas visual dasar (nama organisasi, logo, domain, dan email pengirim). Perubahan alur kerja, struktur laporan, atau integrasi eksternal tersedia melalui paket Kustomisasi.",
          sortOrder: 4,
          isActive: true,
        },
        {
          question: "Berapa lama estimasi instalasi sampai sistem siap digunakan?",
          answer:
            "Rata-rata instalasi standar membutuhkan 2–5 hari kerja setelah akses server, domain, dan kebutuhan konfigurasi dasar lengkap. Untuk proyek dengan kustomisasi modul, estimasi disesuaikan dengan ruang lingkup fitur.",
          sortOrder: 5,
          isActive: true,
        },
        {
          question: "Metode pembayaran apa saja yang didukung?",
          answer:
            "Platform mendukung integrasi Midtrans Snap (Virtual Account, QRIS, e-Wallet, kartu) serta mode sandbox/simulasi untuk pengujian lokal. Setiap pembuatan invoice dan pembaruan status pembayaran otomatis mengirimkan notifikasi email.",
          sortOrder: 6,
          isActive: true,
        },
      ],
    });
    console.log("  ✓ 6 FAQ items seeded");
  }

  console.log("✅ Seed selesai.");
}

main()
  .catch((err) => {
    console.error("❌ Gagal menjalankan seed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
