const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding database Connect Suite Demo (Educatech)...');

  // 1. Roles (RBAC)
  const roles = [
    { name: 'SUPERADMIN', description: 'Super Admin - Akses penuh seluruh fitur, setting, pengguna, master KPI & input KPI' },
    { name: 'YAYASAN', description: 'Pengurus Eksekutif (Ketua, Bendahara, Sekretaris) - Akses semua dokumen, approval, & lihat KPI' },
    { name: 'KEPALA_BIDANG', description: 'Kepala Bidang (Pendidikan, Keuangan, Sarpras, Bisnis) - Dokumen izin, KPI bidang & ajukan approval' },
    { name: 'KEPALA_UNIT', description: 'Kepala Unit - Dokumen izin & KPI unit sendiri' },
    { name: 'STAFF_TU', description: 'Staff TU Unit - Kelola dokumen internal unit (penomoran terpisah), tanpa akses KPI' },
    { name: 'PIC_KPI', description: 'Penanggung jawab input realisasi indikator KPI' },
    { name: 'REVIEWER', description: 'Tim Monitoring & Evaluasi - Review dan verifikasi realisasi KPI' },
  ];

  const roleMap = {};
  for (const r of roles) {
    const role = await prisma.role.upsert({
      where: { name: r.name },
      update: { description: r.description },
      create: r,
    });
    roleMap[r.name] = role.id;
  }

  // 2. Struktur Organisasi Demo (Netral, tanpa identitas lembaga asli)
  const rootOrg = await prisma.unit.upsert({
    where: { code: 'YAYASAN' },
    update: { name: 'Pengurus Pusat Edu Nusantara', category: 'YAYASAN' },
    create: { code: 'YAYASAN', name: 'Pengurus Pusat Edu Nusantara', category: 'YAYASAN' },
  });

  const unitsData = [
    { code: 'BID_PENDIDIKAN', name: 'Bidang Pendidikan', category: 'BIDANG', parentId: rootOrg.id },
    { code: 'BID_KEUANGAN', name: 'Bidang Keuangan', category: 'BIDANG', parentId: rootOrg.id },
    { code: 'BID_SARPRAS', name: 'Bidang Sarana & Prasarana', category: 'BIDANG', parentId: rootOrg.id },
    { code: 'BID_BISNIS', name: 'Bidang Bisnis', category: 'BIDANG', parentId: rootOrg.id },
    { code: 'SATGAS_MONEV', name: 'Tim Monitoring, Evaluasi & Mutu', category: 'SATGAS', parentId: rootOrg.id },
    { code: 'UNIT_TK', name: 'TK Nusantara Demo', category: 'UNIT', parentId: rootOrg.id },
    { code: 'UNIT_SD1', name: 'SD Nusantara 01 Demo', category: 'UNIT', parentId: rootOrg.id },
    { code: 'UNIT_SMP1', name: 'SMP Nusantara 01 Demo', category: 'UNIT', parentId: rootOrg.id },
    { code: 'UNIT_SMA1', name: 'SMA Nusantara 01 Demo', category: 'UNIT', parentId: rootOrg.id },
    { code: 'UNIT_PAUD', name: 'PAUD Cendekia Demo', category: 'UNIT', parentId: rootOrg.id },
    { code: 'UNIT_SD2', name: 'SD Nusantara 02 Demo', category: 'UNIT', parentId: rootOrg.id },
    { code: 'UNIT_SMP2', name: 'SMP Nusantara 02 Demo', category: 'UNIT', parentId: rootOrg.id },
    { code: 'UNIT_SD3', name: 'SD Nusantara 03 Demo', category: 'UNIT', parentId: rootOrg.id },
  ];

  const unitMap = { YAYASAN: rootOrg.id };
  for (const u of unitsData) {
    const unit = await prisma.unit.upsert({
      where: { code: u.code },
      update: { name: u.name, category: u.category, parentId: u.parentId },
      create: u,
    });
    unitMap[u.code] = unit.id;
  }

  // 3. Default Superadmin & Akun Demo
  const defaultPassword = process.env.DEMO_DEFAULT_PASSWORD || 'DemoUser#2027';
  const passwordHash = await bcrypt.hash(defaultPassword, 10);

  const primaryAdmin = await prisma.user.upsert({
    where: { email: 'admin.demo@educatech.my.id' },
    update: {
      name: 'Super Admin Demo',
      roleId: roleMap['SUPERADMIN'],
      unitId: unitMap['YAYASAN'],
      roleLocked: true,
      isEmailVerified: true,
      isActive: true,
    },
    create: {
      name: 'Super Admin Demo',
      email: 'admin.demo@educatech.my.id',
      passwordHash,
      roleId: roleMap['SUPERADMIN'],
      unitId: unitMap['YAYASAN'],
      roleLocked: true,
      isEmailVerified: true,
      isActive: true,
      mustChangePassword: false,
    },
  });

  const demoUsers = [
    {
      name: 'Budi Santoso (Ketua Demo)',
      email: 'ketua.yayasan@demo.educatech.my.id',
      passwordHash,
      roleId: roleMap['YAYASAN'],
      unitId: unitMap['YAYASAN'],
      subRole: 'KETUA',
      position: 'Ketua Pengurus',
      isEmailVerified: true,
    },
    {
      name: 'Rina Marlina (Bendahara Demo)',
      email: 'bendahara.yayasan@demo.educatech.my.id',
      passwordHash,
      roleId: roleMap['YAYASAN'],
      unitId: unitMap['YAYASAN'],
      subRole: 'BENDAHARA',
      position: 'Bendahara',
      isEmailVerified: true,
    },
    {
      name: 'Agus Hidayat (Sekretaris Demo)',
      email: 'sekretaris.yayasan@demo.educatech.my.id',
      passwordHash,
      roleId: roleMap['YAYASAN'],
      unitId: unitMap['YAYASAN'],
      subRole: 'SEKRETARIS',
      position: 'Sekretaris',
      isEmailVerified: true,
    },
    {
      name: 'Dewi Anggraini (Kabid Pendidikan Demo)',
      email: 'kabid.pendidikan@demo.educatech.my.id',
      passwordHash,
      roleId: roleMap['KEPALA_BIDANG'],
      unitId: unitMap['BID_PENDIDIKAN'],
      position: 'Kepala Bidang Pendidikan',
      isEmailVerified: true,
    },
    {
      name: 'Fajar Pratama (Kepala Unit SD Demo)',
      email: 'kepala.unit@demo.educatech.my.id',
      passwordHash,
      roleId: roleMap['KEPALA_UNIT'],
      unitId: unitMap['UNIT_SD1'],
      position: 'Kepala SD Nusantara 01',
      isEmailVerified: true,
    },
  ];

  const userMap = { 'admin.demo@educatech.my.id': primaryAdmin.id };
  for (const u of demoUsers) {
    const created = await prisma.user.upsert({
      where: { email: u.email },
      update: {
        name: u.name,
        roleId: u.roleId,
        unitId: u.unitId,
        subRole: u.subRole || null,
        position: u.position || null,
        isEmailVerified: true,
      },
      create: u,
    });
    userMap[u.email] = created.id;
  }

  // 4. Default Alur Persetujuan Berjenjang
  const defaultFlows = [
    { documentCategory: 'PROPOSAL', stepOrder: 1, stepName: 'Verifikasi Kepala Bidang', approverRole: 'KEPALA_BIDANG', approverSubRole: null },
    { documentCategory: 'PROPOSAL', stepOrder: 2, stepName: 'Persetujuan Sekretaris', approverRole: 'YAYASAN', approverSubRole: 'SEKRETARIS' },
    { documentCategory: 'PROPOSAL', stepOrder: 3, stepName: 'Approval Ketua', approverRole: 'YAYASAN', approverSubRole: 'KETUA' },
    { documentCategory: 'LAPORAN_KEUANGAN', stepOrder: 1, stepName: 'Verifikasi Kabid Keuangan', approverRole: 'KEPALA_BIDANG', approverSubRole: null },
    { documentCategory: 'LAPORAN_KEUANGAN', stepOrder: 2, stepName: 'Approval Bendahara', approverRole: 'YAYASAN', approverSubRole: 'BENDAHARA' },
    { documentCategory: 'SURAT_MASUK', stepOrder: 1, stepName: 'Persetujuan Sekretaris', approverRole: 'YAYASAN', approverSubRole: 'SEKRETARIS' },
  ];

  for (const f of defaultFlows) {
    const exists = await prisma.approvalFlow.findFirst({
      where: { documentCategory: f.documentCategory, stepName: f.stepName },
    });
    if (!exists) await prisma.approvalFlow.create({ data: f });
  }

  // 5. Periode Akademik 2026/2027
  const period2627 = await prisma.academicPeriod.upsert({
    where: { name: '2026/2027' },
    update: { isActive: true },
    create: {
      name: '2026/2027',
      label: 'Tahun Pelajaran 2026/2027 (Juli 2026 – Juni 2027)',
      startDate: new Date('2026-07-01T00:00:00Z'),
      endDate: new Date('2027-06-30T23:59:59Z'),
      isActive: true,
    },
  });

  // 6. Perspektif Balanced Scorecard
  const perspectives = [
    { code: 'FINANCIAL', name: 'Financial', description: 'Keberlanjutan keuangan, efisiensi anggaran, dan akuntabilitas finansial', sortOrder: 1 },
    { code: 'CUSTOMER', name: 'Customer', description: 'Kepuasan siswa, orang tua, mitra, pertumbuhan penerimaan, dan citra lembaga', sortOrder: 2 },
    { code: 'INTERNAL_PROCESS', name: 'Internal Process', description: 'Mutu pembelajaran, SOP, digitalisasi, dan tata kelola', sortOrder: 3 },
    { code: 'LEARN_GROWTH', name: 'Learn & Growth', description: 'Kompetensi SDM, kepemimpinan, pelatihan guru/pegawai, dan inovasi', sortOrder: 4 },
  ];

  const perspMap = {};
  for (const p of perspectives) {
    const created = await prisma.strategicPerspective.upsert({
      where: { code: p.code },
      update: { name: p.name, description: p.description, sortOrder: p.sortOrder },
      create: p,
    });
    perspMap[p.code] = created.id;
  }

  // 7. Kategori KPI
  const categories = [
    { name: 'Akademik & Kurikulum', description: 'Indikator mutu pembelajaran dan hasil belajar' },
    { name: 'Tata Kelola & Mutu', description: 'Kepatuhan SOP, audit mutu, dan kepuasan pemangku kepentingan' },
    { name: 'SDM & Pengembangan Guru', description: 'Pelatihan, kehadiran, dan kinerja tenaga pendidik' },
    { name: 'Keuangan & Sarpras', description: 'Realisasi anggaran, efisiensi biaya, dan pemeliharaan fasilitas' },
    { name: 'Digital', description: 'Digitalisasi layanan administrasi, HRIS, dan tata kelola persuratan' },
    { name: 'PPDB & Kemitraan', description: 'Penerimaan peserta didik baru dan kerjasama eksternal' },
  ];

  const catMap = {};
  for (const c of categories) {
    const created = await prisma.kpiCategory.upsert({
      where: { name: c.name },
      update: { description: c.description },
      create: c,
    });
    catMap[c.name] = created.id;
  }

  // 8. Sample KPI Indicators, Realizations & Work Programs (dummy)
  const kpiSeed = [
    {
      code: 'KPI-FIN-01',
      name: 'Rasio Serapan Anggaran Operasional',
      description: 'Persentase realisasi anggaran dibanding rencana kerja tahunan (data dummy).',
      perspectiveId: perspMap['FINANCIAL'],
      categoryId: catMap['Keuangan & Sarpras'],
      bidangId: unitMap['BID_KEUANGAN'],
      unitId: unitMap['YAYASAN'],
      picId: userMap['bendahara.yayasan@demo.educatech.my.id'],
      measurementUnit: '%',
      annualTarget: 95,
      q1Target: 25,
      q2Target: 50,
      q3Target: 75,
      q4Target: 95,
      weight: 15,
      q1Real: 24,
      q2Real: 48,
    },
    {
      code: 'KPI-CUS-01',
      name: 'Indeks Kepuasan Orang Tua & Siswa',
      description: 'Hasil survei kepuasan layanan pendidikan semesteran skala 0–100 (dummy).',
      perspectiveId: perspMap['CUSTOMER'],
      categoryId: catMap['Tata Kelola & Mutu'],
      bidangId: unitMap['BID_PENDIDIKAN'],
      unitId: unitMap['UNIT_SD1'],
      picId: userMap['kepala.unit@demo.educatech.my.id'],
      measurementUnit: 'Skor',
      annualTarget: 88,
      q1Target: 82,
      q2Target: 85,
      q3Target: 87,
      q4Target: 88,
      weight: 20,
      q1Real: 84,
      q2Real: 86,
    },
    {
      code: 'KPI-CUS-02',
      name: 'Pencapaian Target Penerimaan Siswa Baru',
      description: 'Persentase ketercapaian kuota peserta didik baru tahun ajaran (dummy).',
      perspectiveId: perspMap['CUSTOMER'],
      categoryId: catMap['PPDB & Kemitraan'],
      bidangId: unitMap['BID_PENDIDIKAN'],
      unitId: unitMap['UNIT_SMP1'],
      picId: userMap['kabid.pendidikan@demo.educatech.my.id'],
      measurementUnit: '%',
      annualTarget: 100,
      q1Target: 30,
      q2Target: 65,
      q3Target: 90,
      q4Target: 100,
      weight: 15,
      q1Real: 34,
      q2Real: 60,
    },
    {
      code: 'KPI-INT-01',
      name: 'Kepatuhan Pelaporan Administrasi Digital',
      description: 'Persentase unit yang mengunggah laporan tepat waktu via portal (dummy).',
      perspectiveId: perspMap['INTERNAL_PROCESS'],
      categoryId: catMap['Digital'],
      bidangId: unitMap['BID_SARPRAS'],
      unitId: unitMap['YAYASAN'],
      picId: userMap['sekretaris.yayasan@demo.educatech.my.id'],
      measurementUnit: '%',
      annualTarget: 98,
      q1Target: 90,
      q2Target: 94,
      q3Target: 96,
      q4Target: 98,
      weight: 20,
      q1Real: 88,
      q2Real: 95,
    },
    {
      code: 'KPI-INT-02',
      name: 'Ketuntasan Modul Ajar & Kurikulum',
      description: 'Persentase guru dengan perangkat pembelajaran terverifikasi (dummy).',
      perspectiveId: perspMap['INTERNAL_PROCESS'],
      categoryId: catMap['Akademik & Kurikulum'],
      bidangId: unitMap['BID_PENDIDIKAN'],
      unitId: unitMap['UNIT_SD1'],
      picId: userMap['kepala.unit@demo.educatech.my.id'],
      measurementUnit: '%',
      annualTarget: 100,
      q1Target: 85,
      q2Target: 92,
      q3Target: 97,
      q4Target: 100,
      weight: 15,
      q1Real: 86,
      q2Real: 90,
    },
    {
      code: 'KPI-LRN-01',
      name: 'Partisipasi Pelatihan & Sertifikasi Guru',
      description: 'Jumlah jam pelatihan per pendidik selama 1 tahun ajaran (dummy).',
      perspectiveId: perspMap['LEARN_GROWTH'],
      categoryId: catMap['SDM & Pengembangan Guru'],
      bidangId: unitMap['BID_PENDIDIKAN'],
      unitId: unitMap['YAYASAN'],
      picId: userMap['kabid.pendidikan@demo.educatech.my.id'],
      measurementUnit: 'Jam',
      annualTarget: 40,
      q1Target: 10,
      q2Target: 20,
      q3Target: 30,
      q4Target: 40,
      weight: 15,
      q1Real: 12,
      q2Real: 22,
    },
  ];

  const indicatorIds = {};
  for (const item of kpiSeed) {
    const ind = await prisma.kpiIndicator.upsert({
      where: { code_periodId: { code: item.code, periodId: period2627.id } },
      update: { name: item.name, description: item.description },
      create: {
        code: item.code,
        name: item.name,
        description: item.description,
        periodId: period2627.id,
        perspectiveId: item.perspectiveId,
        categoryId: item.categoryId,
        bidangId: item.bidangId,
        unitId: item.unitId,
        picId: item.picId,
        measurementUnit: item.measurementUnit,
        annualTarget: item.annualTarget,
        q1Target: item.q1Target,
        q2Target: item.q2Target,
        q3Target: item.q3Target,
        q4Target: item.q4Target,
        weight: item.weight,
      },
    });
    indicatorIds[item.code] = ind.id;

    for (const [q, tgt, realVal, wfStatus] of [
      [1, item.q1Target, item.q1Real, 'APPROVED'],
      [2, item.q2Target, item.q2Real, 'SUBMITTED'],
    ]) {
      const pct = tgt > 0 ? Math.min(120, Math.round((realVal / tgt) * 1000) / 10) : 0;
      const color = pct >= 95 ? 'GREEN' : pct >= 80 ? 'YELLOW' : 'RED';
      const weighted = Math.round(((Math.min(pct, 100) * item.weight) / 100) * 100) / 100;
      await prisma.kpiRealization.upsert({
        where: { indicatorId_periodId_quarter: { indicatorId: ind.id, periodId: period2627.id, quarter: q } },
        update: {},
        create: {
          indicatorId: ind.id,
          periodId: period2627.id,
          quarter: q,
          targetValue: tgt,
          realizationValue: realVal,
          achievementPct: pct,
          weightedScore: weighted,
          statusColor: color,
          workflowStatus: wfStatus,
          achievementNote: `Data simulasi capaian Triwulan ${q} untuk demonstrasi dashboard.`,
          submittedById: item.picId,
          submittedAt: new Date(),
          ...(wfStatus === 'APPROVED' ? { approvedById: primaryAdmin.id, approvedAt: new Date() } : {}),
        },
      });
    }
  }

  // Sample Work Programs
  if ((await prisma.workProgram.count()) === 0) {
    const wp1 = await prisma.workProgram.create({
      data: {
        name: 'Digitalisasi Arsip & Persuratan Terpadu',
        objective: 'Mengurangi penggunaan kertas hingga 80% dengan alur persetujuan elektronik.',
        successIndicator: 'Seluruh unit aktif mengirim surat & laporan melalui portal',
        target: '100% unit terintegrasi Q2',
        timeline: 'Juli – Desember 2026',
        budget: 25000000,
        status: 'IN_PROGRESS',
        realizationPct: 75,
        unitId: unitMap['BID_SARPRAS'],
        periodId: period2627.id,
        picId: primaryAdmin.id,
      },
    });
    const wp2 = await prisma.workProgram.create({
      data: {
        name: 'Program Upskilling Pendidik 40 JP',
        objective: 'Meningkatkan kompetensi pedagogik dan asesmen digital guru.',
        successIndicator: '95% guru menyelesaikan modul pelatihan tahunan',
        target: '40 JP per guru / tahun',
        timeline: 'Agustus 2026 – Mei 2027',
        budget: 45000000,
        status: 'IN_PROGRESS',
        realizationPct: 55,
        unitId: unitMap['BID_PENDIDIKAN'],
        periodId: period2627.id,
        picId: userMap['kabid.pendidikan@demo.educatech.my.id'],
      },
    });
    const wp3 = await prisma.workProgram.create({
      data: {
        name: 'Audit Efisiensi Anggaran & Pengadaan',
        objective: 'Menjaga akuntabilitas dan keseimbangan arus kas operasional.',
        successIndicator: 'Selisih realisasi vs RKAS maksimal 5%',
        target: 'Laporan audit bulanan tepat waktu',
        timeline: 'Juli 2026 – Juni 2027',
        budget: 15000000,
        status: 'COMPLETED',
        realizationPct: 100,
        unitId: unitMap['BID_KEUANGAN'],
        periodId: period2627.id,
        picId: userMap['bendahara.yayasan@demo.educatech.my.id'],
      },
    });
    await prisma.workProgramKpi.createMany({
      data: [
        { workProgramId: wp1.id, indicatorId: indicatorIds['KPI-INT-01'] },
        { workProgramId: wp2.id, indicatorId: indicatorIds['KPI-LRN-01'] },
        { workProgramId: wp3.id, indicatorId: indicatorIds['KPI-FIN-01'] },
      ],
    });
  }

  // 9. Sample Kalender Akademik TP 2026/2027
  if ((await prisma.academicEvent.count()) === 0) {
    await prisma.academicEvent.createMany({
      data: [
        {
          title: 'Awal Tahun Pelajaran 2026/2027 & MPLS',
          description: 'Hari pertama masuk sekolah dan masa pengenalan lingkungan seluruh unit demo.',
          category: 'KEGIATAN_AKADEMIK',
          startDate: new Date('2026-07-13T07:00:00Z'),
          endDate: new Date('2026-07-15T15:00:00Z'),
          periodId: period2627.id,
        },
        {
          title: 'HUT Kemerdekaan RI ke-81',
          description: 'Libur Nasional & upacara peringatan kemerdekaan di lingkungan kampus demo.',
          category: 'LIBUR_NASIONAL',
          startDate: new Date('2026-08-17T00:00:00Z'),
          endDate: new Date('2026-08-17T23:59:59Z'),
          periodId: period2627.id,
        },
        {
          title: 'Penilaian Tengah Semester (PTS) Ganjil',
          description: 'Pelaksanaan asesmen sumatif tengah semester ganjil seluruh unit.',
          category: 'UJIAN_ASESMEN',
          startDate: new Date('2026-09-21T07:00:00Z'),
          endDate: new Date('2026-09-25T14:00:00Z'),
          periodId: period2627.id,
        },
        {
          title: 'Batas Input Realisasi KPI Triwulan 1',
          description: 'Batas akhir pelaporan realisasi KPI Triwulan 1 oleh Kepala Bidang & Unit.',
          category: 'DEADLINE_KPI',
          startDate: new Date('2026-10-05T08:00:00Z'),
          endDate: new Date('2026-10-05T17:00:00Z'),
          periodId: period2627.id,
        },
        {
          title: 'Rapat Koordinasi & Evaluasi Kinerja',
          description: 'Quarterly Executive Review bersama pimpinan bidang dan kepala unit.',
          category: 'RAPAT_YAYASAN',
          startDate: new Date('2026-12-14T08:30:00Z'),
          endDate: new Date('2026-12-14T15:30:00Z'),
          periodId: period2627.id,
        },
        {
          title: 'Batas Input Realisasi KPI Triwulan 2',
          description: 'Batas akhir pelaporan realisasi KPI Triwulan 2 (Oktober–Desember 2026).',
          category: 'DEADLINE_KPI',
          startDate: new Date('2027-01-05T08:00:00Z'),
          endDate: new Date('2027-01-05T17:00:00Z'),
          periodId: period2627.id,
        },
      ],
    });
  }

  // 10. Master Tipe / Jenis Dokumen
  const defaultDocTypes = [
    { code: 'SURAT_MASUK', name: 'Surat Masuk', direction: 'MASUK', description: 'Surat resmi yang diterima dari pihak eksternal atau antar unit', sortOrder: 1 },
    { code: 'SURAT_KELUAR', name: 'Surat Keluar', direction: 'KELUAR', description: 'Surat resmi yang diterbitkan oleh unit atau kantor pusat', sortOrder: 2 },
    { code: 'APPROVAL', name: 'Approval / Pengajuan Persetujuan', direction: 'KELUAR', description: 'Dokumen pengajuan persetujuan resmi ke pimpinan', sortOrder: 3 },
    { code: 'NOTULENSI', name: 'Notulensi Rapat', direction: 'BOTH', description: 'Catatan resmi hasil rapat koordinasi', sortOrder: 4 },
    { code: 'LAPORAN_BULANAN', name: 'Laporan Bulanan', direction: 'MASUK', description: 'Laporan rutin bulanan unit kerja dan bidang', sortOrder: 5 },
    { code: 'LAPORAN_KEUANGAN', name: 'Laporan Keuangan', direction: 'MASUK', description: 'Laporan realisasi anggaran dan keuangan', sortOrder: 6 },
    { code: 'LAPORAN_KEGIATAN', name: 'Laporan Kegiatan', direction: 'MASUK', description: 'Laporan pertanggungjawaban pelaksanaan kegiatan', sortOrder: 7 },
    { code: 'PROPOSAL', name: 'Proposal', direction: 'KELUAR', description: 'Proposal pengajuan program kerja atau kegiatan baru', sortOrder: 8 },
    { code: 'LAINNYA', name: 'Lainnya', direction: 'BOTH', description: 'Dokumen pendukung atau arsip umum lainnya', sortOrder: 9 },
  ];

  for (const dt of defaultDocTypes) {
    await prisma.documentType.upsert({
      where: { code: dt.code },
      update: { name: dt.name, description: dt.description, sortOrder: dt.sortOrder },
      create: dt,
    });
  }

  // 11. Sample Documents (data dummy)
  if ((await prisma.document.count()) === 0) {
    const sampleDocs = [
      {
        documentNumber: '001/SM/DEMO/VII/2026',
        title: 'Undangan Forum Koordinasi Pendidikan Daerah',
        description: 'Contoh surat masuk eksternal untuk simulasi disposisi.',
        category: 'SURAT_MASUK',
        mainCategory: 'SURAT_MASUK',
        documentYear: 2026,
        documentDate: new Date('2026-07-10T08:00:00Z'),
        originalFilename: 'undangan-forum-demo.pdf',
        storedFilename: 'demo-doc-001.pdf',
        gdriveFileId: 'demo-local-001',
        gdriveWebViewLink: '#',
        gdriveDownloadLink: '#',
        mimeType: 'application/pdf',
        fileSizeBytes: 124500,
        uploaderId: primaryAdmin.id,
        unitId: unitMap['YAYASAN'],
        status: 'APPROVED',
        approvedById: userMap['sekretaris.yayasan@demo.educatech.my.id'],
        approvedAt: new Date('2026-07-11T09:00:00Z'),
      },
      {
        documentNumber: '002/PROP/DEMO/IX/2026',
        title: 'Proposal Pengadaan Laboratorium Komputer Unit SD',
        description: 'Contoh dokumen proposal dengan persetujuan berjenjang (menunggu review).',
        category: 'PROPOSAL',
        mainCategory: 'DOKUMEN',
        documentYear: 2026,
        documentDate: new Date('2026-09-14T08:00:00Z'),
        originalFilename: 'proposal-lab-komputer-demo.pdf',
        storedFilename: 'demo-doc-002.pdf',
        gdriveFileId: 'demo-local-002',
        gdriveWebViewLink: '#',
        gdriveDownloadLink: '#',
        mimeType: 'application/pdf',
        fileSizeBytes: 482000,
        uploaderId: userMap['kepala.unit@demo.educatech.my.id'],
        unitId: unitMap['UNIT_SD1'],
        status: 'SUBMITTED',
      },
      {
        documentNumber: '003/LK/DEMO/X/2026',
        title: 'Laporan Realisasi Anggaran Triwulan I TP 2026/2027',
        description: 'Rekapitulasi serapan anggaran seluruh unit kerja (dummy).',
        category: 'LAPORAN_KEUANGAN',
        mainCategory: 'LAPORAN',
        reportPeriod: 'Triwulan I 2026/2027',
        documentYear: 2026,
        documentDate: new Date('2026-10-06T08:00:00Z'),
        originalFilename: 'laporan-keuangan-q1-demo.pdf',
        storedFilename: 'demo-doc-003.pdf',
        gdriveFileId: 'demo-local-003',
        gdriveWebViewLink: '#',
        gdriveDownloadLink: '#',
        mimeType: 'application/pdf',
        fileSizeBytes: 315000,
        uploaderId: userMap['bendahara.yayasan@demo.educatech.my.id'],
        unitId: unitMap['BID_KEUANGAN'],
        status: 'APPROVED',
        approvedById: userMap['ketua.yayasan@demo.educatech.my.id'],
        approvedAt: new Date('2026-10-08T10:00:00Z'),
      },
      {
        documentNumber: '004/NOT/DEMO/XI/2026',
        title: 'Notulensi Rapat Koordinasi Evaluasi Mutu Semester Ganjil',
        description: 'Rangkuman keputusan rapat pimpinan bidang dan unit.',
        category: 'NOTULENSI',
        mainCategory: 'DOKUMEN',
        documentYear: 2026,
        documentDate: new Date('2026-11-18T08:00:00Z'),
        originalFilename: 'notulensi-evaluasi-demo.pdf',
        storedFilename: 'demo-doc-004.pdf',
        gdriveFileId: 'demo-local-004',
        gdriveWebViewLink: '#',
        gdriveDownloadLink: '#',
        mimeType: 'application/pdf',
        fileSizeBytes: 189000,
        uploaderId: userMap['sekretaris.yayasan@demo.educatech.my.id'],
        unitId: unitMap['SATGAS_MONEV'],
        status: 'APPROVED',
        approvedById: primaryAdmin.id,
        approvedAt: new Date('2026-11-19T08:00:00Z'),
      },
    ];
    for (const d of sampleDocs) {
      await prisma.document.create({ data: d });
    }
  }

  console.log('Seeding Connect Suite Demo selesai! Default Superadmin: admin.demo@educatech.my.id');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
