import { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { WarningCircle, X } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";

const STORAGE_KEY_PREFIX = "hris_ack_no_checkin_late_2027_";

export default function PresensiPolicyNotice({ mode = "inline" }) {
  const { user } = useAuth();
  const [dismissed, setDismissed] = useState(false);

  const storageKey = `${STORAGE_KEY_PREFIX}${user?.user_id || "anon"}`;

  useEffect(() => {
    if (mode !== "banner" || !user) return;
    try {
      setDismissed(localStorage.getItem(storageKey) === "1");
    } catch {
      setDismissed(false);
    }
  }, [mode, storageKey, user]);

  const acknowledge = () => {
    try {
      localStorage.setItem(storageKey, "1");
    } catch {}
    setDismissed(true);
  };

  if (mode === "banner" && (!user || dismissed)) return null;

  if (mode === "banner") {
    return (
      <div
        data-testid="presensi-policy-notification"
        className="mx-4 sm:mx-8 lg:mx-12 mt-4 mb-2 p-3.5 rounded-sm border border-amber-300 bg-amber-50 text-amber-950 flex items-start gap-3"
      >
        <WarningCircle size={18} weight="bold" className="text-[#D97706] shrink-0 mt-0.5" />
        <div className="flex-1 text-xs leading-relaxed">
          <p className="font-bold uppercase tracking-wider text-[11px] text-[#B45309]">
            Pemberitahuan Kebijakan Presensi
          </p>
          <p className="mt-0.5">
            Pegawai yang <strong>tidak melakukan presensi masuk</strong> pada hari kerja
            otomatis tercatat sebagai <strong>Terlambat</strong> dalam data dan rekap presensi. Pastikan selalu melakukan scan/presensi masuk tepat waktu.
          </p>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <Button
            type="button"
            size="sm"
            variant="outline"
            data-testid="ack-presensi-policy-btn"
            onClick={acknowledge}
            className="h-7 px-2.5 text-[11px] rounded-sm border-amber-400 bg-white hover:bg-amber-100 text-amber-950"
          >
            Saya Mengerti
          </Button>
          <button
            type="button"
            onClick={acknowledge}
            aria-label="Tutup notifikasi"
            className="p-1 text-amber-700 hover:text-amber-950"
          >
            <X size={14} weight="bold" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      data-testid="presensi-policy-inline"
      className="mb-5 p-3.5 rounded-sm border border-amber-200 bg-amber-50/70 text-amber-950 flex items-start gap-2.5 text-xs"
    >
      <WarningCircle size={16} weight="bold" className="text-[#D97706] shrink-0 mt-0.5" />
      <div>
        <span className="font-semibold text-[#B45309]">Ketentuan Presensi: </span>
        Pegawai yang <strong>tidak presensi masuk</strong> pada hari kerja otomatis dianggap <strong>Terlambat</strong> dan diberikan keterangan{" "}
        <em>&ldquo;Tidak presensi masuk&rdquo;</em>.
      </div>
    </div>
  );
}
