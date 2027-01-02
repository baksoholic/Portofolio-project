/**
 * Data Dummy Simulasi — Modul Inventaris Aset Tanah & Bangunan (Connect Suite Demo)
 * Seluruh data lokasi, luas, valuasi, dan nomor dokumen bersifat fiktif.
 */

export interface InitialLandAssetItem {
  assetNumber: number;
  name: string;
  assetType: string;
  location: string;
  areaSqm: number | null;
  valuation: number | null;
  ownershipStatus: string;
  ownershipNumber: string;
  scanDocumentName: string;
  scanDocumentUrl: string;
  action: string;
  priority: string;
  progressStatus: string;
  targetCompletion: string;
}

export const INITIAL_LAND_ASSETS: InitialLandAssetItem[] = [
  {
    assetNumber: 1,
    name: "Lahan Kampus Utama — Blok A",
    assetType: "Tanah & Bangunan",
    location: "Kawasan Pendidikan Utara (Demo)",
    areaSqm: 1250,
    valuation: 4500000000,
    ownershipStatus: "SHM",
    ownershipNumber: "SHM-DEMO-00101 (Fiktif)",
    scanDocumentName: "dokumen-dummy-aset-01.pdf",
    scanDocumentUrl: "",
    action: "Arsip Digital Lengkap",
    priority: "Rendah",
    progressStatus: "Selesai",
    targetCompletion: "Juni 2026",
  },
  {
    assetNumber: 2,
    name: "Lahan Gedung Unit SD Nusantara 01",
    assetType: "Tanah & Bangunan",
    location: "Kompleks Edu Nusantara Blok B",
    areaSqm: 840,
    valuation: 3100000000,
    ownershipStatus: "HGB",
    ownershipNumber: "HGB-DEMO-00204 (Fiktif)",
    scanDocumentName: "dokumen-dummy-aset-02.pdf",
    scanDocumentUrl: "",
    action: "Perpanjangan Masa Berlaku",
    priority: "Sedang",
    progressStatus: "Dalam Proses",
    targetCompletion: "Desember 2027",
  },
  {
    assetNumber: 3,
    name: "Lahan Parkir & Lapangan Olahraga",
    assetType: "Tanah",
    location: "Sektor Timur Kampus (Demo)",
    areaSqm: 620,
    valuation: 1850000000,
    ownershipStatus: "SHM",
    ownershipNumber: "SHM-DEMO-00309 (Fiktif)",
    scanDocumentName: "dokumen-dummy-aset-03.pdf",
    scanDocumentUrl: "",
    action: "Pemasangan Pagar Keliling",
    priority: "Sedang",
    progressStatus: "Dalam Proses",
    targetCompletion: "Oktober 2027",
  },
  {
    assetNumber: 4,
    name: "Kavling Gedung Unit SMP Nusantara 02",
    assetType: "Tanah",
    location: "Kawasan Pengembangan Barat (Demo)",
    areaSqm: 980,
    valuation: 2450000000,
    ownershipStatus: "AJB",
    ownershipNumber: "AJB-DEMO-00412 (Fiktif)",
    scanDocumentName: "dokumen-dummy-aset-04.pdf",
    scanDocumentUrl: "",
    action: "Pengurusan Sertifikat Induk",
    priority: "Tinggi",
    progressStatus: "Dalam Proses",
    targetCompletion: "Maret 2027",
  },
  {
    assetNumber: 5,
    name: "Ruko Koperasi & Dapur Katering",
    assetType: "Bangunan",
    location: "Jl. Contoh Niaga No. 12 (Demo)",
    areaSqm: 180,
    valuation: 1200000000,
    ownershipStatus: "SHM",
    ownershipNumber: "SHM-DEMO-00505 (Fiktif)",
    scanDocumentName: "dokumen-dummy-aset-05.pdf",
    scanDocumentUrl: "",
    action: "Renovasi Interior Gudang",
    priority: "Rendah",
    progressStatus: "Belum Dimulai",
    targetCompletion: "Agustus 2027",
  },
  {
    assetNumber: 6,
    name: "Lahan Asrama & Pusat Pelatihan",
    assetType: "Tanah",
    location: "Kawasan Perbukitan Selatan (Demo)",
    areaSqm: 1500,
    valuation: 2900000000,
    ownershipStatus: "SHM",
    ownershipNumber: "SHM-DEMO-00618 (Fiktif)",
    scanDocumentName: "dokumen-dummy-aset-06.pdf",
    scanDocumentUrl: "",
    action: "Survey Topografi & Siteplan",
    priority: "Sedang",
    progressStatus: "Belum Dimulai",
    targetCompletion: "November 2027",
  },
];
