import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Badge } from "@/components/ui/badge";
import { Users } from "@phosphor-icons/react";
import { toast } from "sonner";

const AVATAR_COLORS = [
  "bg-emerald-600 text-white",
  "bg-sky-600 text-white",
  "bg-amber-600 text-white",
  "bg-violet-600 text-white",
  "bg-rose-600 text-white",
  "bg-teal-600 text-white",
  "bg-indigo-600 text-white",
  "bg-orange-600 text-white",
];

function colorForUser(uid = "") {
  let h = 0;
  for (let i = 0; i < uid.length; i++) h = (h * 31 + uid.charCodeAt(i)) >>> 0;
  return AVATAR_COLORS[h % AVATAR_COLORS.length];
}

function initials(name = "") {
  const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "U";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

function resolvePageLabel(pathname = "") {
  if (pathname.startsWith("/dashboard")) return "Dashboard";
  if (pathname.startsWith("/pegawai")) return "Data Pegawai";
  if (pathname.startsWith("/gaji")) return "Data Gaji";
  if (pathname.startsWith("/layanan")) return "Layanan Kepegawaian";
  if (pathname.startsWith("/cuti")) return "Cuti & Izin";
  if (pathname.startsWith("/presensi")) return "Presensi";
  if (pathname.startsWith("/penilaian")) return "Penilaian";
  if (pathname.startsWith("/upa")) return "Halaqoh / UPA";
  if (pathname.startsWith("/pengumuman")) return "Pengumuman";
  if (pathname.startsWith("/kalender")) return "Kalender Akademik";
  if (pathname.startsWith("/rekap")) return "Rekap Gaji";
  if (pathname.startsWith("/analytics")) return "Analytics SDM";
  if (pathname.startsWith("/pengguna")) return "Pengguna";
  if (pathname.startsWith("/aktivitas")) return "Log Aktivitas";
  if (pathname.startsWith("/master")) return "Data Master";
  if (pathname.startsWith("/keamanan")) return "Keamanan Akun";
  return "HRMS";
}

export default function OnlineUsersBar({ compact = false }) {
  const { user } = useAuth();
  const location = useLocation();
  const [onlineUsers, setOnlineUsers] = useState([]);
  const [open, setOpen] = useState(false);

  const initializedRef = useRef(false);
  const seenOnlineRef = useRef(new Set());
  const lastNotifiedRef = useRef(new Map());

  const sendHeartbeat = useCallback(async () => {
    if (!user?.user_id) return;
    if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
    try {
      const { data } = await api.post("/presence/heartbeat", {
        path: location.pathname,
        page_label: resolvePageLabel(location.pathname),
      });
      const list = Array.isArray(data?.online) ? data.online : [];
      setOnlineUsers(list);

      const nextSet = new Set(list.map((u) => u.user_id));
      if (!initializedRef.current) {
        initializedRef.current = true;
        seenOnlineRef.current = nextSet;
        return;
      }

      const now = Date.now();
      for (const u of list) {
        if (u.is_self || seenOnlineRef.current.has(u.user_id)) continue;
        const lastAt = lastNotifiedRef.current.get(u.user_id) || 0;
        if (now - lastAt > 120000) {
          lastNotifiedRef.current.set(u.user_id, now);
          toast.info(`${u.name} sedang online`, {
            description: u.page_label ? `Membuka ${u.page_label}` : "Aktif di HRMS",
            duration: 3500,
          });
        }
      }
      seenOnlineRef.current = nextSet;
    } catch {
      /* ignore */
    }
  }, [user?.user_id, location.pathname]);

  useEffect(() => {
    if (!user?.user_id) return;
    sendHeartbeat();
    const iv = setInterval(sendHeartbeat, 20000);
    const onVis = () => {
      if (document.visibilityState === "visible") sendHeartbeat();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      clearInterval(iv);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [user?.user_id, sendHeartbeat]);

  if (!user?.user_id) return null;

  const visibleLimit = compact ? 3 : 5;
  const visibleUsers = onlineUsers.slice(0, visibleLimit);
  const overflow = Math.max(0, onlineUsers.length - visibleUsers.length);

  return (
    <TooltipProvider delayDuration={250}>
      <Popover open={open} onOpenChange={setOpen}>
        <Tooltip>
          <TooltipTrigger asChild>
            <PopoverTrigger asChild>
              <button
                type="button"
                data-testid="online-users-trigger"
                aria-label="Lihat pengguna yang sedang online"
                className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-full bg-white border border-[#E4E4E7] shadow-sm hover:border-emerald-300 hover:bg-emerald-50/40 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/70"
              >
                <span className="relative flex h-2 w-2 shrink-0">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-600" />
                </span>

                <div className="flex items-center -space-x-2">
                  {visibleUsers.map((u) => (
                    <Tooltip key={u.user_id}>
                      <TooltipTrigger asChild>
                        <span
                          className={`inline-flex items-center justify-center h-6 w-6 rounded-full ring-2 ring-white text-[10px] font-bold overflow-hidden ${colorForUser(u.user_id)}`}
                        >
                          {u.picture ? (
                            <img src={u.picture} alt={u.name} className="h-full w-full object-cover" />
                          ) : (
                            initials(u.name)
                          )}
                        </span>
                      </TooltipTrigger>
                      <TooltipContent side="bottom" className="text-[11px]">
                        {u.name}
                        {u.is_self ? " (Anda)" : ""} — {u.page_label || "Online"}
                      </TooltipContent>
                    </Tooltip>
                  ))}
                  {overflow > 0 && (
                    <span className="inline-flex items-center justify-center h-6 w-6 rounded-full ring-2 ring-white bg-slate-700 text-white text-[10px] font-mono font-bold">
                      +{overflow}
                    </span>
                  )}
                </div>

                <span className="text-[11px] font-mono font-medium text-slate-700 whitespace-nowrap">
                  {onlineUsers.length} Online
                </span>
              </button>
            </PopoverTrigger>
          </TooltipTrigger>
          <TooltipContent side="bottom" className="text-[11px]">
            Lihat pengguna yang sedang online
          </TooltipContent>
        </Tooltip>

      <PopoverContent align="end" className="w-80 p-0 rounded-sm border border-[#E4E4E7] shadow-lg bg-white">
        <div className="px-3.5 py-2.5 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
          <div className="flex items-center gap-2">
            <Users size={15} weight="bold" className="text-[#047857]" />
            <span className="font-display font-bold text-xs text-slate-800">Pengguna Sedang Online</span>
          </div>
          <Badge variant="outline" className="rounded-sm text-[10px] font-mono border-emerald-300 bg-emerald-50 text-[#047857]">
            {onlineUsers.length} aktif
          </Badge>
        </div>

        <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
          {onlineUsers.length === 0 ? (
            <p className="p-4 text-xs font-mono text-slate-400 text-center">Memuat status online...</p>
          ) : (
            onlineUsers.map((u) => (
              <div key={u.user_id} className="px-3.5 py-2.5 flex items-center gap-2.5 hover:bg-slate-50/70">
                <div className="relative shrink-0">
                  <span
                    className={`inline-flex items-center justify-center h-8 w-8 rounded-full text-xs font-bold overflow-hidden ${colorForUser(u.user_id)}`}
                  >
                    {u.picture ? (
                      <img src={u.picture} alt={u.name} className="h-full w-full object-cover" />
                    ) : (
                      initials(u.name)
                    )}
                  </span>
                  <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-white" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-semibold text-slate-900 truncate">
                      {u.name}
                    </span>
                    {u.is_self && (
                      <span className="text-[9px] font-mono px-1 py-0 rounded-sm bg-emerald-100 text-[#047857]">
                        Anda
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 text-[10px] font-mono text-slate-500 truncate">
                    <span className="uppercase">{u.role || "-"}</span>
                    {u.page_label && (
                      <>
                        <span>·</span>
                        <span className="text-slate-600 truncate">Di {u.page_label}</span>
                      </>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </PopoverContent>
    </Popover>
    </TooltipProvider>
  );
}
