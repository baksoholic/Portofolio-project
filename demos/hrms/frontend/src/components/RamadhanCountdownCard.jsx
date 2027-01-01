import { useEffect, useMemo, useRef, useState } from "react";
import { api } from "@/lib/api";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { MoonStars, Sparkle, ArrowsClockwise, BookOpen, SpeakerHigh, Stop } from "@phosphor-icons/react";

function computeRemaining(targetIso) {
  if (!targetIso) return { days: 0, hours: 0, minutes: 0, seconds: 0 };
  const target = new Date(`${targetIso}T00:00:00+07:00`).getTime();
  const diff = Math.max(0, target - Date.now());
  const days = Math.floor(diff / 86400000);
  const hours = Math.floor((diff % 86400000) / 3600000);
  const minutes = Math.floor((diff % 3600000) / 60000);
  const seconds = Math.floor((diff % 60000) / 1000);
  return { days, hours, minutes, seconds };
}

export default function RamadhanCountdownCard({ className = "", compact = false }) {
  const [info, setInfo] = useState(null);
  const [ayat, setAyat] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [tick, setTick] = useState(0);
  const audioRef = useRef(null);

  useEffect(() => {
    let mounted = true;
    api
      .get("/ramadhan/info", { params: { refresh: true } })
      .then(({ data }) => {
        if (!mounted) return;
        setInfo(data?.countdown || null);
        setAyat(data?.daily_ayat || null);
      })
      .catch(() => {});
    return () => {
      mounted = false;
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    const timer = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(timer);
  }, []);

  const remaining = useMemo(
    () => computeRemaining(info?.start_date),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [info?.start_date, tick]
  );

  const refreshAyat = async () => {
    setRefreshing(true);
    try {
      if (audioRef.current) {
        audioRef.current.pause();
        setPlaying(false);
      }
      const { data } = await api.get("/ramadhan/daily-ayat", { params: { refresh: true } });
      setAyat(data);
    } catch {
      /* ignore */
    } finally {
      setRefreshing(false);
    }
  };

  const toggleAudio = () => {
    if (!ayat?.audio_url) return;
    if (playing && audioRef.current) {
      audioRef.current.pause();
      setPlaying(false);
      return;
    }
    if (audioRef.current) audioRef.current.pause();
    const audio = new Audio(ayat.audio_url);
    audioRef.current = audio;
    audio.onended = () => setPlaying(false);
    audio.onerror = () => setPlaying(false);
    audio.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
  };

  if (!info && !ayat) return null;

  const isRamadhan = Boolean(info?.is_ramadhan);

  return (
    <Card
      data-testid="ramadhan-countdown-card"
      className={`relative overflow-hidden rounded-sm border border-emerald-800/30 shadow-sm bg-gradient-to-br from-[#022c22] via-[#064e3b] to-[#0f3f3c] text-white ${
        compact ? "p-4" : "p-6"
      } ${className}`}
    >
      {/* Decorative Animated Stars & Crescent Glow */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -right-10 -top-10 h-44 w-44 rounded-full bg-amber-400/10 blur-2xl" />
        <div className="absolute -left-10 -bottom-10 h-36 w-36 rounded-full bg-emerald-400/10 blur-2xl" />
        <Sparkle size={14} weight="fill" className="absolute top-4 right-20 text-amber-300/80 ramadhan-twinkle-1" />
        <Sparkle size={10} weight="fill" className="absolute top-12 right-8 text-amber-200/70 ramadhan-twinkle-2" />
        <Sparkle size={12} weight="fill" className="absolute bottom-6 left-1/3 text-emerald-200/50 ramadhan-twinkle-3" />
      </div>

      <div className={`relative z-10 grid grid-cols-1 ${compact ? "gap-4" : "lg:grid-cols-12 gap-6 items-center"}`}>
        {/* Left: Countdown Ramadhan */}
        <div className={compact ? "" : "lg:col-span-5 space-y-3"}>
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 rounded-full bg-amber-400/15 border border-amber-300/40 flex items-center justify-center shrink-0 ramadhan-float ramadhan-glow">
              <MoonStars size={24} weight="duotone" className="text-amber-300" />
            </div>
            <div>
              <p className="text-[10px] font-mono tracking-[0.25em] uppercase text-amber-300">
                {isRamadhan ? "Ramadhan Mubarak" : "Countdown Ramadhan"}
              </p>
              <h3 className="font-display text-lg sm:text-xl font-bold text-white leading-tight">
                {info?.label || "Menuju Ramadhan 1448 H"}
              </h3>
            </div>
          </div>

          {isRamadhan ? (
            <div className="mt-3 p-3.5 rounded-sm bg-white/10 border border-amber-300/30 backdrop-blur-sm">
              <p className="text-xs text-emerald-100">
                Selamat menjalankan ibadah puasa hari ke-<strong className="text-amber-300 text-base font-mono">{info.ramadhan_day}</strong>. Semoga setiap amal &amp; pekerjaan bernilai ibadah.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-4 gap-2 mt-3">
              {[
                { val: remaining.days, lbl: "Hari" },
                { val: String(remaining.hours).padStart(2, "0"), lbl: "Jam" },
                { val: String(remaining.minutes).padStart(2, "0"), lbl: "Menit" },
                { val: String(remaining.seconds).padStart(2, "0"), lbl: "Detik" },
              ].map((b) => (
                <div
                  key={b.lbl}
                  className="rounded-sm bg-white/10 border border-white/15 backdrop-blur-sm py-2.5 px-1 text-center"
                >
                  <div className="font-mono text-xl sm:text-2xl font-bold text-amber-300 tabular leading-none">
                    {b.val}
                  </div>
                  <div className="text-[10px] font-mono uppercase tracking-wider text-emerald-100/80 mt-1">
                    {b.lbl}
                  </div>
                </div>
              ))}
            </div>
          )}
          {info?.start_date && !isRamadhan && (
            <p className="text-[11px] font-mono text-emerald-200/80 mt-2">
              Perkiraan 1 Ramadhan {info.hijri_year} H: <strong>{info.start_date}</strong>
            </p>
          )}
        </div>

        {/* Right: One Day One Ayat Tadabbur */}
        {ayat && (
          <div className={`${compact ? "" : "lg:col-span-7"} rounded-sm bg-white/10 border border-white/15 backdrop-blur-sm p-4 space-y-2.5`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[10px] font-mono tracking-[0.2em] uppercase text-amber-300">
                <BookOpen size={14} weight="bold" /> One Day One Ayat Tadabbur
              </span>
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-mono px-2 py-0.5 rounded-sm bg-emerald-950/60 border border-emerald-400/30 text-emerald-100">
                  QS. {ayat.nama_surat} : {ayat.nomor_ayat}
                </span>
                {ayat.audio_url && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={toggleAudio}
                    title={playing ? "Hentikan Audio" : "Putar Murottal"}
                    className="h-7 px-2 text-amber-200 hover:text-amber-100 hover:bg-white/10"
                  >
                    {playing ? <Stop size={14} weight="bold" /> : <SpeakerHigh size={14} weight="bold" />}
                  </Button>
                )}
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={refreshAyat}
                  disabled={refreshing}
                  title="Tampilkan Ayat Inspirasi Lainnya"
                  className="h-7 px-2 text-emerald-100 hover:text-white hover:bg-white/10 text-[11px] font-mono"
                >
                  <ArrowsClockwise size={13} className={refreshing ? "animate-spin" : ""} />
                </Button>
              </div>
            </div>

            <p
              dir="rtl"
              lang="ar"
              className="font-arabic text-right text-xl sm:text-2xl text-amber-100 leading-loose pt-1"
            >
              {ayat.teks_arab}
            </p>

            {ayat.teks_latin && !compact && (
              <p className="text-[11px] italic text-emerald-200/85 leading-relaxed">
                {ayat.teks_latin}
              </p>
            )}

            <p className="text-xs sm:text-sm text-white/95 leading-relaxed border-l-2 border-amber-300/70 pl-3">
              &ldquo;{ayat.teks_indonesia}&rdquo;
            </p>
          </div>
        )}
      </div>
    </Card>
  );
}
