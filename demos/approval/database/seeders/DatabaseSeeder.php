<?php

namespace Database\Seeders;

use App\Models\Form;
use App\Models\FormApprover;
use App\Models\FormField;
use App\Models\Role;
use App\Models\Setting;
use App\Models\Submission;
use App\Models\SubmissionApproval;
use App\Models\SubmissionValue;
use App\Models\User;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    /**
     * Seed the application's database with clean white-label demo data.
     */
    public function run(): void
    {
        // Create Roles
        $superadminRole = Role::firstOrCreate(['key' => 'superadmin'], ['name' => 'Superadmin']);
        $userRole = Role::firstOrCreate(['key' => 'user'], ['name' => 'User']);
        $archiverRole = Role::firstOrCreate(['key' => 'archiver'], ['name' => 'Archiver']);
        $processorRole = Role::firstOrCreate(['key' => 'processor'], ['name' => 'Processor']);

        $demoPassword = env('DEMO_DEFAULT_PASSWORD', 'DemoUser#2027');

        // Default white-label settings
        Setting::updateOrCreate(['key' => 'app_name'], ['value' => 'ApproveFlow Demo']);
        Setting::updateOrCreate(['key' => 'institution_name'], ['value' => 'Edu Nusantara Demo']);

        // Create Superadmin User
        $admin = User::firstOrCreate(
            ['email' => 'admin.approval@educatech.my.id'],
            [
                'name' => 'Super Admin Demo',
                'password' => bcrypt($demoPassword),
                'role_id' => $superadminRole->id,
                'email_verified_at' => now(),
            ]
        );

        // Create Demo Users
        $applicant = User::firstOrCreate(
            ['email' => 'user1@test.com'],
            [
                'name' => 'Budi Santoso (Pemohon Demo)',
                'password' => bcrypt($demoPassword),
                'role_id' => $userRole->id,
                'email_verified_at' => now(),
            ]
        );

        $approver1 = User::firstOrCreate(
            ['email' => 'approver1@test.com'],
            [
                'name' => 'Dewi Lestari (Approver 1)',
                'password' => bcrypt($demoPassword),
                'role_id' => $userRole->id,
                'email_verified_at' => now(),
            ]
        );

        $approver2 = User::firstOrCreate(
            ['email' => 'approver2@test.com'],
            [
                'name' => 'Agus Hidayat (Approver 2)',
                'password' => bcrypt($demoPassword),
                'role_id' => $userRole->id,
                'email_verified_at' => now(),
            ]
        );

        User::firstOrCreate(
            ['email' => 'archiver@demo.educatech.my.id'],
            [
                'name' => 'Archiver User Demo',
                'password' => bcrypt($demoPassword),
                'role_id' => $archiverRole->id,
                'email_verified_at' => now(),
            ]
        );

        $processor = User::firstOrCreate(
            ['email' => 'processor@demo.educatech.my.id'],
            [
                'name' => 'Processor Keuangan Demo',
                'password' => bcrypt($demoPassword),
                'role_id' => $processorRole->id,
                'email_verified_at' => now(),
            ]
        );

        // Seed sample dynamic forms & submissions (only if empty)
        if (Form::count() === 0) {
            // Form 1: Pengajuan Anggaran Operasional
            $formAnggaran = Form::create([
                'name' => 'Pengajuan Anggaran Operasional',
                'description' => 'Formulir pengajuan biaya operasional, konsumsi rapat, dan kebutuhan unit kerja (data dummy).',
                'approval_type' => 'sequential',
                'processor_id' => $processor->id,
                'is_active' => true,
            ]);

            $f1Judul = FormField::create(['form_id' => $formAnggaran->id, 'label' => 'Judul Pengajuan', 'name' => 'judul_pengajuan', 'type' => 'text', 'order' => 1, 'required' => true]);
            $f1Unit = FormField::create(['form_id' => $formAnggaran->id, 'label' => 'Unit Kerja', 'name' => 'unit_kerja', 'type' => 'select', 'options' => ['Kantor Pusat', 'Unit A', 'Unit B', 'Unit C'], 'order' => 2, 'required' => true]);
            $f1Nominal = FormField::create(['form_id' => $formAnggaran->id, 'label' => 'Estimasi Nominal (Rp)', 'name' => 'nominal', 'type' => 'number', 'order' => 3, 'required' => true]);
            $f1Ket = FormField::create(['form_id' => $formAnggaran->id, 'label' => 'Keterangan Kebutuhan', 'name' => 'keterangan', 'type' => 'text', 'order' => 4, 'required' => false]);

            FormApprover::create(['form_id' => $formAnggaran->id, 'user_id' => $approver1->id, 'order' => 1]);
            FormApprover::create(['form_id' => $formAnggaran->id, 'user_id' => $approver2->id, 'order' => 2]);

            // Form 2: Pengajuan Izin Kegiatan
            $formKegiatan = Form::create([
                'name' => 'Pengajuan Izin Kegiatan & Acara',
                'description' => 'Formulir persetujuan pelaksanaan kegiatan internal, workshop, atau seminar.',
                'approval_type' => 'sequential',
                'processor_id' => $admin->id,
                'is_active' => true,
            ]);

            $f2Nama = FormField::create(['form_id' => $formKegiatan->id, 'label' => 'Nama Kegiatan', 'name' => 'nama_kegiatan', 'type' => 'text', 'order' => 1, 'required' => true]);
            $f2Peserta = FormField::create(['form_id' => $formKegiatan->id, 'label' => 'Estimasi Jumlah Peserta', 'name' => 'jumlah_peserta', 'type' => 'number', 'order' => 2, 'required' => true]);
            FormApprover::create(['form_id' => $formKegiatan->id, 'user_id' => $approver1->id, 'order' => 1]);

            // Form 3: Pengajuan Pengadaan Barang
            $formBarang = Form::create([
                'name' => 'Pengajuan Pengadaan Barang',
                'description' => 'Pengajuan pembelian perangkat kerja, ATK, atau inventaris ruang kerja.',
                'approval_type' => 'parallel',
                'processor_id' => $processor->id,
                'is_active' => true,
            ]);

            $f3Barang = FormField::create(['form_id' => $formBarang->id, 'label' => 'Nama Barang / Spesifikasi', 'name' => 'nama_barang', 'type' => 'text', 'order' => 1, 'required' => true]);
            $f3Jumlah = FormField::create(['form_id' => $formBarang->id, 'label' => 'Jumlah Unit', 'name' => 'jumlah_unit', 'type' => 'number', 'order' => 2, 'required' => true]);
            FormApprover::create(['form_id' => $formBarang->id, 'user_id' => $approver1->id, 'order' => 1]);
            FormApprover::create(['form_id' => $formBarang->id, 'user_id' => $approver2->id, 'order' => 2]);

            // Sample Submission 1: Approved
            $sub1 = Submission::create([
                'form_id' => $formAnggaran->id,
                'user_id' => $applicant->id,
                'subject' => 'Anggaran Workshop Digitalisasi Q1',
                'status' => 'approved',
                'processing_status' => 'completed',
                'processed_by' => $processor->id,
                'processed_at' => now()->subDays(2),
                'processing_note' => 'Dana simulasi telah dicairkan.',
            ]);
            SubmissionValue::create(['submission_id' => $sub1->id, 'form_field_id' => $f1Judul->id, 'value' => 'Workshop Digitalisasi Q1']);
            SubmissionValue::create(['submission_id' => $sub1->id, 'form_field_id' => $f1Unit->id, 'value' => 'Kantor Pusat']);
            SubmissionValue::create(['submission_id' => $sub1->id, 'form_field_id' => $f1Nominal->id, 'value' => '4500000']);
            SubmissionValue::create(['submission_id' => $sub1->id, 'form_field_id' => $f1Ket->id, 'value' => 'Konsumsi dan modul peserta (data dummy).']);
            SubmissionApproval::create(['submission_id' => $sub1->id, 'user_id' => $approver1->id, 'status' => 'approved', 'note' => 'Sesuai rencana kerja.', 'order' => 1]);
            SubmissionApproval::create(['submission_id' => $sub1->id, 'user_id' => $approver2->id, 'status' => 'approved', 'note' => 'Disetujui untuk diproses.', 'order' => 2]);

            // Sample Submission 2: Pending
            $sub2 = Submission::create([
                'form_id' => $formAnggaran->id,
                'user_id' => $applicant->id,
                'subject' => 'Biaya Pemeliharaan AC Ruang Rapat',
                'status' => 'pending',
            ]);
            SubmissionValue::create(['submission_id' => $sub2->id, 'form_field_id' => $f1Judul->id, 'value' => 'Servis Rutin AC Ruang Rapat']);
            SubmissionValue::create(['submission_id' => $sub2->id, 'form_field_id' => $f1Unit->id, 'value' => 'Unit A']);
            SubmissionValue::create(['submission_id' => $sub2->id, 'form_field_id' => $f1Nominal->id, 'value' => '1750000']);
            SubmissionApproval::create(['submission_id' => $sub2->id, 'user_id' => $approver1->id, 'status' => 'pending', 'order' => 1]);
            SubmissionApproval::create(['submission_id' => $sub2->id, 'user_id' => $approver2->id, 'status' => 'pending', 'order' => 2]);

            // Sample Submission 3: Pending Activity
            $sub3 = Submission::create([
                'form_id' => $formKegiatan->id,
                'user_id' => $applicant->id,
                'subject' => 'Pelatihan Keamanan Siber Internal',
                'status' => 'pending',
            ]);
            SubmissionValue::create(['submission_id' => $sub3->id, 'form_field_id' => $f2Nama->id, 'value' => 'Pelatihan Keamanan Siber Internal']);
            SubmissionValue::create(['submission_id' => $sub3->id, 'form_field_id' => $f2Peserta->id, 'value' => '45']);
            SubmissionApproval::create(['submission_id' => $sub3->id, 'user_id' => $approver1->id, 'status' => 'pending', 'order' => 1]);

            // Sample Submission 4: Rejected
            $sub4 = Submission::create([
                'form_id' => $formBarang->id,
                'user_id' => $applicant->id,
                'subject' => 'Pengadaan Monitor Ultrawide 5 Unit',
                'status' => 'rejected',
            ]);
            SubmissionValue::create(['submission_id' => $sub4->id, 'form_field_id' => $f3Barang->id, 'value' => 'Monitor Ultrawide 34 Inch']);
            SubmissionValue::create(['submission_id' => $sub4->id, 'form_field_id' => $f3Jumlah->id, 'value' => '5']);
            SubmissionApproval::create(['submission_id' => $sub4->id, 'user_id' => $approver1->id, 'status' => 'rejected', 'note' => 'Mohon ajukan ulang pada kuartal berikutnya.', 'order' => 1]);
            SubmissionApproval::create(['submission_id' => $sub4->id, 'user_id' => $approver2->id, 'status' => 'pending', 'order' => 2]);
        }
    }
}
