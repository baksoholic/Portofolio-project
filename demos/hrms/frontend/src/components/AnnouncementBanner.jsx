import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Megaphone, X, Info, WarningCircle, CheckCircle, Check } from "@phosphor-icons/react";

const iconFor = (l) => l === "warning" ? WarningCircle : l === "success" ? CheckCircle : Info;
const styleFor = (l) => l === "warning"
  ? "bg-amber-50 border-[#D97706] text-[#78350F]"
  : l === "success" ? "bg-green-50 border-[#16A34A] text-[#14532D]"
  : "bg-emerald-50 border-[#047857] text-[#0F172A]";

export default function AnnouncementBanner() {
  const { user } = useAuth();
  const isPegawai = user?.role === "pegawai";
  const [items, setItems] = useState([]);
  const [popupOpen, setPopupOpen] = useState(false);
  const [markingId, setMarkingId] = useState(null);

  useEffect(() => {
    if (!user) return;
    (async () => {
      try {
        const { data } = await api.get("/announcements", { params: { active_only: true } });
        const list = Array.isArray(data) ? data : [];
        setItems(list);
        if (user.role === "pegawai" && list.length > 0) {
          setPopupOpen(true);
        }
      } catch {}
    })();
  }, [user?.user_id]);

  const markAsRead = async (id) => {
    setMarkingId(id);
    try {
      await api.post(`/announcements/${id}/dismiss`);
      setItems(prev => {
        const next = prev.filter(x => x.id !== id);
        if (next.length === 0) setPopupOpen(false);
        return next;
      });
    } catch {}
    finally {
      setMarkingId(null);
    }
  };

  const markAllAsRead = async () => {
    setMarkingId("all");
    try {
      await Promise.all(items.map(a => api.post(`/announcements/${a.id}/dismiss`)));
      setItems([]);
      setPopupOpen(false);
    } catch {}
    finally {
      setMarkingId(null);
    }
  };

  const dismissBannerOnly = (id) => {
    setItems(prev => prev.filter(x => x.id !== id));
  };

  if (items.length === 0) return null;

  return (
    <>
      {isPegawai && (
        <Dialog open={popupOpen} onOpenChange={setPopupOpen}>
          <DialogContent className="rounded-sm max-w-lg max-h-[85vh] overflow-y-auto" data-testid="ann-login-popup">
            <DialogHeader>
              <DialogTitle className="font-display flex items-center gap-2 text-lg">
                <Megaphone size={20} weight="bold" className="text-[#047857]" />
                Pengumuman Terbaru ({items.length})
              </DialogTitle>
              <DialogDescription className="text-xs">
                Pengumuman ini akan terus tampil setiap kali Anda login sampai Anda menandai <strong>Telah Dibaca</strong>.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3 my-1">
              {items.map(a => {
                const Ic = iconFor(a.level);
                return (
                  <div key={a.id} className={`border rounded-sm p-3.5 space-y-2 ${styleFor(a.level)}`}>
                    <div className="flex items-start gap-2.5">
                      <Ic size={18} weight="bold" className="mt-0.5 shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="font-display font-bold text-sm">{a.title}</p>
                        <p className="text-xs mt-1 whitespace-pre-wrap leading-relaxed">{a.message}</p>
                        <p className="text-[10px] font-mono opacity-70 mt-1.5">— {a.author_name}</p>
                      </div>
                    </div>
                    <div className="flex justify-end pt-1">
                      <Button
                        size="sm"
                        onClick={() => markAsRead(a.id)}
                        disabled={markingId !== null}
                        data-testid={`mark-read-ann-${a.id}`}
                        className="h-7 text-[11px] rounded-sm bg-[#047857] hover:bg-[#065F46] text-white"
                      >
                        <Check size={12} weight="bold" className="mr-1" />
                        {markingId === a.id ? "Menyimpan..." : "Tandai Telah Dibaca"}
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>

            <DialogFooter className="gap-2 sm:gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setPopupOpen(false)}
                className="rounded-sm text-xs"
                data-testid="ann-popup-close-temp"
              >
                Tutup Sementara
              </Button>
              {items.length > 1 && (
                <Button
                  type="button"
                  onClick={markAllAsRead}
                  disabled={markingId !== null}
                  className="rounded-sm text-xs bg-[#047857] hover:bg-[#065F46] text-white"
                  data-testid="mark-all-read-ann"
                >
                  <Check size={13} weight="bold" className="mr-1.5" />
                  Tandai Semua Telah Dibaca
                </Button>
              )}
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      <div className="space-y-2 mb-6" data-testid="ann-banner">
        {items.slice(0, 3).map(a => {
          const Ic = iconFor(a.level);
          return (
            <div key={a.id} className={`border rounded-sm p-3 flex items-start gap-3 ${styleFor(a.level)}`}>
              <Ic size={18} weight="bold" className="mt-0.5 shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="font-display font-bold text-sm">{a.title}</p>
                <p className="text-xs mt-0.5 whitespace-pre-wrap">{a.message}</p>
                <p className="text-[10px] font-mono opacity-60 mt-1">— {a.author_name}</p>
              </div>
              {isPegawai ? (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => markAsRead(a.id)}
                  disabled={markingId !== null}
                  className="h-7 text-[10px] rounded-sm bg-white/80 shrink-0"
                  data-testid={`dismiss-${a.id}`}
                >
                  <Check size={12} weight="bold" className="mr-1" /> Telah Dibaca
                </Button>
              ) : (
                <button onClick={() => dismissBannerOnly(a.id)} className="opacity-60 hover:opacity-100" data-testid={`dismiss-${a.id}`}>
                  <X size={14} weight="bold" />
                </button>
              )}
            </div>
          );
        })}
      </div>
    </>
  );
}
