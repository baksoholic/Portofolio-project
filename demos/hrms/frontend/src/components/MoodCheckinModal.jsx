import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { CheckCircle, Sparkle, MoonStars, BookOpen } from "@phosphor-icons/react";
import { toast } from "sonner";

const MOOD_CARDS = [
  { key: "gembira", label: "Gembira", emoji: "🤩", anim: "mood-anim-gembira", accent: "border-amber-400 bg-amber-50/70" },
  { key: "senang", label: "Senang", emoji: "😄", anim: "mood-anim-senang", accent: "border-emerald-400 bg-emerald-50/70" },
  { key: "biasa", label: "Biasa", emoji: "🙂", anim: "mood-anim-biasa", accent: "border-sky-400 bg-sky-50/70" },
  { key: "bosan", label: "Bosan", emoji: "🥱", anim: "mood-anim-bosan", accent: "border-slate-400 bg-slate-100/80" },
  { key: "lapar", label: "Lapar", emoji: "😋", anim: "mood-anim-lapar", accent: "border-orange-400 bg-orange-50/70" },
  { key: "sedih", label: "Sedih", emoji: "😢", anim: "mood-anim-sedih", accent: "border-blue-400 bg-blue-50/70" },
  { key: "marah", label: "Marah", emoji: "😠", anim: "mood-anim-marah", accent: "border-red-400 bg-red-50/70" },
  { key: "lelah", label: "Lelah", emoji: "😴", anim: "mood-anim-lelah", accent: "border-violet-400 bg-violet-50/70" },
];

export default function MoodCheckinModal() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState(null);
  const [burstKey, setBurstKey] = useState(0);
  const [saving, setSaving] = useState(false);
  const [ramadhanInfo, setRamadhanInfo] = useState(null);
  const [dailyAyat, setDailyAyat] = useState(null);

  useEffect(() => {
    if (!user?.user_id) {
      setOpen(false);
      return;
    }
    let mounted = true;
    api
      .get("/mood/today")
      .then(({ data }) => {
        if (mounted && data && !data.checked_in) {
          setSelected(null);
          setOpen(true);
          api.get("/ramadhan/info", { params: { refresh: true } })
            .then(({ data: rData }) => {
              if (!mounted) return;
              setRamadhanInfo(rData?.countdown || null);
              setDailyAyat(rData?.daily_ayat || null);
            })
            .catch(() => {});
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [user?.user_id]);

  if (!open) return null;

  const handlePick = (key) => {
    setSelected(key);
    setBurstKey((k) => k + 1);
  };

  const handleSubmit = async () => {
    if (!selected || saving) return;
    setSaving(true);
    try {
      const { data } = await api.post("/mood/checkin", { mood: selected });
      const chosen = MOOD_CARDS.find((m) => m.key === selected);
      toast.success(`Mood hari ini tercatat: ${chosen?.emoji || ""} ${data.label || chosen?.label}`);
      window.dispatchEvent(new Event("mood-updated"));
      setOpen(false);
    } catch (e) {
      toast.error(e.response?.data?.detail || "Gagal menyimpan mood hari ini");
    } finally {
      setSaving(false);
    }
  };

  const pickedCard = MOOD_CARDS.find((m) => m.key === selected);

  return (
    <Dialog open={open}>
      <DialogContent
        hideCloseButton
        data-testid="mood-checkin-modal"
        onEscapeKeyDown={(e) => e.preventDefault()}
        onPointerDownOutside={(e) => e.preventDefault()}
        onInteractOutside={(e) => e.preventDefault()}
        className="w-[calc(100%-2rem)] max-w-2xl max-h-[92vh] overflow-y-auto rounded-xl bg-white border border-slate-200 shadow-2xl p-5 sm:p-7 gap-0 block"
      >
        {/* Ramadhan Countdown & One Day One Ayat Tadabbur */}
        {(ramadhanInfo || dailyAyat) && (
          <div className="mb-5 rounded-lg bg-gradient-to-br from-[#022c22] via-[#064e3b] to-[#0f3f3c] text-white p-4 relative overflow-hidden border border-emerald-700/40" data-testid="checkin-ramadhan-ayat">
            <Sparkle size={12} weight="fill" className="absolute top-3 right-10 text-amber-300/80 ramadhan-twinkle-1" />
            <Sparkle size={10} weight="fill" className="absolute bottom-3 left-6 text-amber-200/60 ramadhan-twinkle-2" />
            {ramadhanInfo && (
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-white/15">
                <div className="flex items-center gap-2">
                  <MoonStars size={18} weight="duotone" className="text-amber-300 ramadhan-float" />
                  <span className="text-xs font-mono font-semibold text-amber-200">
                    {ramadhanInfo.label}
                  </span>
                </div>
                {!ramadhanInfo.is_ramadhan && (
                  <span className="px-2.5 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/40 text-amber-200 font-mono text-xs font-bold">
                    H-{ramadhanInfo.days_left}
                  </span>
                )}
              </div>
            )}
            {dailyAyat && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 text-[10px] font-mono uppercase tracking-wider text-amber-300">
                    <BookOpen size={12} weight="bold" /> One Day One Ayat Tadabbur
                  </span>
                  <span className="text-[10px] font-mono text-emerald-100 bg-white/10 px-2 py-0.5 rounded-sm">
                    QS. {dailyAyat.nama_surat} : {dailyAyat.nomor_ayat}
                  </span>
                </div>
                <p dir="rtl" lang="ar" className="font-arabic text-right text-lg sm:text-xl text-amber-100 leading-loose">
                  {dailyAyat.teks_arab}
                </p>
                <p className="text-xs text-white/95 leading-relaxed border-l-2 border-amber-300/70 pl-2.5">
                  &ldquo;{dailyAyat.teks_indonesia}&rdquo;
                </p>
              </div>
            )}
          </div>
        )}

        <div className="text-center mb-5">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-[#047857] text-[11px] font-mono uppercase tracking-wider mb-3">
            <Sparkle size={13} weight="fill" /> Check-in Harian Pegawai
          </div>
          <DialogTitle className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
            Apa mood mu hari ini?
          </DialogTitle>
          <DialogDescription className="text-sm text-slate-600 mt-1.5">
            <strong className="text-slate-800">Tekan salah satu kartu mood</strong> untuk mengaktifkan tombol Masuk.
          </DialogDescription>
          <p className="text-xs text-slate-500 mt-0.5">
            Pilih mood dulu, lalu tekan <strong className="text-[#047857]">Masuk</strong>.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
          {MOOD_CARDS.map((m) => {
            const isActive = selected === m.key;
            return (
              <motion.button
                key={m.key}
                type="button"
                data-testid={`mood-card-${m.key}`}
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.96 }}
                transition={{ type: "spring", stiffness: 450, damping: 28 }}
                onClick={() => handlePick(m.key)}
                className={`group relative flex flex-col items-center justify-center rounded-xl border-2 p-4 transition-colors duration-200 cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[#047857] ${
                  isActive
                    ? `${m.accent} shadow-md ring-2 ring-[#047857]/30`
                    : "border-slate-200 bg-white hover:border-emerald-300 hover:bg-slate-50/70"
                }`}
              >
                {isActive && (
                  <CheckCircle
                    size={16}
                    weight="fill"
                    className="absolute top-2 right-2 text-[#047857]"
                  />
                )}
                <span
                  key={isActive ? `${m.key}-${burstKey}` : m.key}
                  className={`text-4xl sm:text-[42px] leading-none mb-2.5 inline-block transition-transform duration-200 ${
                    isActive ? m.anim : "group-hover:scale-110"
                  }`}
                  role="img"
                  aria-label={m.label}
                >
                  {m.emoji}
                </span>
                <span className={`text-sm font-semibold ${isActive ? "text-slate-900" : "text-slate-700"}`}>
                  {m.label}
                </span>
              </motion.button>
            );
          })}
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t border-slate-100">
          <div className="text-xs text-slate-500">
            {pickedCard ? (
              <span>
                Mood dipilih:{" "}
                <strong className="text-slate-900">
                  {pickedCard.emoji} {pickedCard.label}
                </strong>
              </span>
            ) : (
              <span>Belum ada mood yang dipilih</span>
            )}
          </div>
          <Button
            type="button"
            data-testid="mood-submit-btn"
            disabled={!selected || saving}
            onClick={handleSubmit}
            className="w-full sm:w-auto min-w-[180px] h-10 rounded-md bg-[#047857] hover:bg-[#065F46] text-white font-semibold disabled:opacity-45"
          >
            {saving ? "Menyimpan..." : "Masuk ke Aplikasi"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
