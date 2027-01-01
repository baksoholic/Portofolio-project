const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function ensureSeed() {
  try {
    const userCount = await prisma.user.count();
    if (userCount === 0) {
      console.log('Database kosong terdeteksi. Menjalankan seeding awal Connect Suite...');
      await prisma.$disconnect();
      require('./seed.js');
      return;
    }

    // Pastikan akun Superadmin utama tetap berstatus SUPERADMIN, aktif, dan terkunci dari timpaan HRMS
    const superadminRole = await prisma.role.findUnique({ where: { name: 'SUPERADMIN' } });
    if (superadminRole) {
      const updated = await prisma.user.updateMany({
        where: { email: 'admin.demo@educatech.my.id' },
        data: {
          roleId: superadminRole.id,
          roleLocked: true,
          isActive: true,
          isEmailVerified: true,
        },
      });
      if (updated.count > 0) {
        console.log('Hak akses Superadmin utama (admin.demo@educatech.my.id) dipastikan aktif & terkunci.');
      }
    }

    console.log(`Database sudah berisi ${userCount} pengguna. Melewati auto-seed.`);
    await prisma.$disconnect();
  } catch (err) {
    console.error('Gagal memeriksa auto-seed:', err);
    await prisma.$disconnect();
    process.exit(0);
  }
}

ensureSeed();
