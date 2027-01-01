import { useEffect, useState } from "react";
import { todayWIB } from "@/lib/date";
import { MoonStars, X } from "@phosphor-icons/react";

const DISMISS_KEY = "hris_lembur_dismissed_date";

function isMidnightOvertime(date = new Date()) {
  const hour = date.getHours();
  return hour >= 0 && hour < 5;
}

function GlassWaterIcon({ className = "w-7 h-7" }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <path d="M8 6h16l-2 20a2 2 0 0 1-2 1.8h-8a2 2 0 0 1-2-1.8L8 6Z" fill="#E0F2FE" stroke="#0284C7" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M9.4 14.5c2.2-1.2 4.3 1.2 6.6 0 2.2-1.2 4.4 1.1 6.6 0l-.9 10.6a1 1 0 0 1-1 .9h-9.4a1 1 0 0 1-1-.9l-.9-10.6Z" fill="#38BDF8" opacity="0.7" />
      <path d="M19 4l2.5 5" stroke="#0284C7" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function PillowIcon({ className = "w-7 h-7" }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <path
        d="M6 11c2.5-1.5 17.5-1.5 20 0 1.4 2.5 1.4 7.5 0 10-2.5 1.5-17.5 1.5-20 0-1.4-2.5-1.4-7.5 0-10Z"
        fill="#EEF2FF"
        stroke="#4F46E5"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path d="M9.5 14c3.5 1.2 9.5 1.2 13 0" stroke="#818CF8" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

export default function LemburReminder() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const check = () => {
      const now = new Date();
      if (!isMidnightOvertime(now)) {
        setVisible(false);
        return;
      }
      const todayKey = todayWIB();
      try {
        if (sessionStorage.getItem(DISMISS_KEY) === todayKey) return;
      } catch {
        /* ignore */
      }
      setVisible(true);
    };

    check();
    const iv = setInterval(check, 60000);
    return () => clearInterval(iv);
  }, []);

  const dismiss = () => {
    setVisible(false);
    try {
      sessionStorage.setItem(DISMISS_KEY, todayWIB());
    } catch {
      /* ignore */
    }
  };

  if (!visible) return null;

  return (
    <div
      data-testid="lembur-reminder-popup"
      role="status"
      aria-live="polite"
      className="no-print fixed bottom-5 left-5 z-50 max-w-xs sm:max-w-sm rounded-xl border border-indigo-200 bg-slate-900/95 text-white shadow-2xl backdrop-blur-md p-4 animate-in fade-in slide-in-from-bottom-4 duration-300"
    >
      <div className="flex items-start gap-3">
        <div className="flex items-center gap-1 bg-slate-800/90 border border-slate-700 rounded-lg p-1.5 shrink-0">
          <PillowIcon className="w-6 h-6" />
          <GlassWaterIcon className="w-6 h-6" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.2em] text-indigo-300 mb-1">
            <MoonStars size={13} weight="fill" className="text-amber-300" />
            Mode Lembur
          </div>
          <p className="text-xs sm:text-sm font-medium leading-relaxed text-slate-100">
            Sudah malam, jangan lupa tidur dan perbanyak minum air putih.
          </p>
        </div>
        <button
          type="button"
          onClick={dismiss}
          aria-label="Tutup pengingat lembur"
          className="text-slate-400 hover:text-white p-1 -mr-1 -mt-1 rounded-sm transition-colors cursor-pointer"
        >
          <X size={15} weight="bold" />
        </button>
      </div>
    </div>
  );
}
