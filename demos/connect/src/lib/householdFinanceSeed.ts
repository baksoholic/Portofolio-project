/**
 * Data Dummy Simulasi — Modul Kas Operasional & Kerumahtanggaan (Connect Suite Demo)
 * Seluruh nominal, keterangan, dan tanggal bersifat fiktif untuk keperluan demonstrasi.
 */

export interface HouseholdSeedItem {
  rowNumber: number;
  type: "INCOME" | "EXPENSE";
  transactionDate: string; // YYYY-MM-DD
  category: string;
  description: string;
  amount: number;
  notes?: string | null;
  receiptName?: string | null;
  receiptUrl?: string | null;
  source: "EXCEL_IMPORT";
}

export const INITIAL_HOUSEHOLD_INCOMES: HouseholdSeedItem[] = [
  { rowNumber: 1, type: "INCOME", transactionDate: "2026-07-05", category: "Dana Operasional Bulanan", description: "Alokasi dana operasional kantor pusat bulan Juli 2026", amount: 8000000, source: "EXCEL_IMPORT" },
  { rowNumber: 2, type: "INCOME", transactionDate: "2026-08-05", category: "Dana Operasional Bulanan", description: "Alokasi dana operasional kantor pusat bulan Agustus 2026", amount: 8000000, source: "EXCEL_IMPORT" },
  { rowNumber: 3, type: "INCOME", transactionDate: "2026-09-05", category: "Dana Operasional Bulanan", description: "Alokasi dana operasional kantor pusat bulan September 2026", amount: 8500000, source: "EXCEL_IMPORT" },
  { rowNumber: 4, type: "INCOME", transactionDate: "2026-10-05", category: "Dana Operasional Bulanan", description: "Alokasi dana operasional & perawatan gedung Oktober 2026", amount: 9000000, source: "EXCEL_IMPORT" },
  { rowNumber: 5, type: "INCOME", transactionDate: "2026-11-05", category: "Dana Operasional Bulanan", description: "Alokasi dana operasional kantor pusat November 2026", amount: 8500000, source: "EXCEL_IMPORT" },
  { rowNumber: 6, type: "INCOME", transactionDate: "2026-12-05", category: "Dana Kegiatan Tahunan", description: "Dana rapat evaluasi tahunan & konsumsi tamu", amount: 6000000, source: "EXCEL_IMPORT" },
];

export const INITIAL_HOUSEHOLD_EXPENSES: HouseholdSeedItem[] = [
  { rowNumber: 1, type: "EXPENSE", transactionDate: "2026-07-10", category: "Pulsa Internet/Jasa", amount: 450000, description: "Langganan internet fiber kantor (dummy)", receiptName: "nota-internet-jul.pdf", receiptUrl: null, source: "EXCEL_IMPORT" },
  { rowNumber: 2, type: "EXPENSE", transactionDate: "2026-07-18", category: "Snack Rapat", amount: 320000, description: "Konsumsi snack rapat koordinasi mingguan", receiptName: "nota-snack-jul.pdf", receiptUrl: null, source: "EXCEL_IMPORT" },
  { rowNumber: 3, type: "EXPENSE", transactionDate: "2026-07-25", category: "ATK/Peralatan", amount: 585000, description: "Kertas HVS A4, tinta printer, dan map arsip", receiptName: "nota-atk-jul.pdf", receiptUrl: null, source: "EXCEL_IMPORT" },
  { rowNumber: 4, type: "EXPENSE", transactionDate: "2026-08-11", category: "Makan Siang/ Malam", amount: 740000, description: "Makan siang rapat penyusunan program kerja", receiptName: null, receiptUrl: null, source: "EXCEL_IMPORT" },
  { rowNumber: 5, type: "EXPENSE", transactionDate: "2026-08-19", category: "Perjalanan Dinas", amount: 420000, description: "BBM dan tol kunjungan evaluasi ke Unit B", receiptName: "nota-perjadin-agu.pdf", receiptUrl: null, source: "EXCEL_IMPORT" },
  { rowNumber: 6, type: "EXPENSE", transactionDate: "2026-09-08", category: "Pulsa Internet/Jasa", amount: 450000, description: "Langganan internet fiber kantor (dummy)", receiptName: null, receiptUrl: null, source: "EXCEL_IMPORT" },
  { rowNumber: 7, type: "EXPENSE", transactionDate: "2026-09-16", category: "Bingkisan", amount: 375000, description: "Parcel buah untuk tamu kunjungan studi banding", receiptName: null, receiptUrl: null, source: "EXCEL_IMPORT" },
  { rowNumber: 8, type: "EXPENSE", transactionDate: "2026-10-03", category: "ATK/Peralatan", amount: 690000, description: "Kabel jaringan LAN dan switch 8-port ruang rapat", receiptName: "nota-lan-okt.pdf", receiptUrl: null, source: "EXCEL_IMPORT" },
  { rowNumber: 9, type: "EXPENSE", transactionDate: "2026-10-20", category: "Snack Rapat", amount: 410000, description: "Snack dan air mineral rapat evaluasi Q1", receiptName: null, receiptUrl: null, source: "EXCEL_IMPORT" },
  { rowNumber: 10, type: "EXPENSE", transactionDate: "2026-11-12", category: "Makan Siang/ Malam", amount: 880000, description: "Konsumsi workshop digitalisasi administrasi", receiptName: "nota-workshop-nov.pdf", receiptUrl: null, source: "EXCEL_IMPORT" },
  { rowNumber: 11, type: "EXPENSE", transactionDate: "2026-11-24", category: "Perjalanan Dinas", amount: 510000, description: "Transportasi koordinasi akreditasi ke Unit C", receiptName: null, receiptUrl: null, source: "EXCEL_IMPORT" },
  { rowNumber: 12, type: "EXPENSE", transactionDate: "2026-12-09", category: "Pengurusan Perizinan", amount: 1250000, description: "Biaya legalisasi dokumen & materai operasional", receiptName: "nota-izin-des.pdf", receiptUrl: null, source: "EXCEL_IMPORT" },
];

export const ALL_INITIAL_HOUSEHOLD_TRANSACTIONS: HouseholdSeedItem[] = [
  ...INITIAL_HOUSEHOLD_INCOMES,
  ...INITIAL_HOUSEHOLD_EXPENSES,
];
