import { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { useConfirm } from "@/context/ConfirmContext";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { CalendarBlank, ArrowsClockwise, Plus, Trash, CaretLeft, CaretRight, GoogleLogo, FloppyDisk, Palette } from "@phosphor-icons/react";
import { toast } from "sonner";

const BULAN = ["Januari","Februari","Maret","April","Mei","Juni","Juli","Agustus","September","Oktober","November","Desember"];
const HARI = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

const CAT_META = {
  libur_nasional: { label: "Libur Nasional", badge: "bg-red-50 text-[#DC2626] border-red-200", pill: "bg-red-100 text-red-800", solid: "#DC2626" },
  libur_semester: { label: "Libur Semester / Kenaikan", badge: "bg-amber-50 text-amber-800 border-amber-300", pill: "bg-amber-100 text-amber-900", solid: "#D97706" },
  libur_akademik: { label: "Libur Akademik", badge: "bg-orange-50 text-orange-800 border-orange-200", pill: "bg-orange-100 text-orange-900", solid: "#EA580C" },
  jadwal_akademik: { label: "Jadwal Akademik", badge: "bg-emerald-50 text-[#047857] border-emerald-200", pill: "bg-emerald-100 text-emerald-900", solid: "#047857" },
};

const isHexColor = (c) => /^#[0-9a-fA-F]{6}$/.test(String(c || "").trim());
const getBarBgColor = (ev) => (isHexColor(ev?.color) ? ev.color : (CAT_META[ev?.category]?.solid || "#047857"));
const getBadgeStyle = (color) => isHexColor(color)
  ? { backgroundColor: `${color}18`, borderColor: `${color}66`, color: "#0f172a" }
  : undefined;

const toLocalIso = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export default function CalendarPage() {
  const { user } = useAuth();
  const { confirm } = useConfirm();
  const isAdmin = ["admin", "kabid_sdm"].includes(user?.role);

  const now = new Date();
  const [bulan, setBulan] = useState(now.getMonth() + 1);
  const [tahun, setTahun] = useState(now.getFullYear());
  const [catFilter, setCatFilter] = useState("all");
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(false);

  // Manual add event dialog & day overflow dialog
  const [openAdd, setOpenAdd] = useState(false);
  const [newEv, setNewEv] = useState({ title: "", start_date: "", end_date: "", category: "jadwal_akademik", color: "", description: "" });
  const [savingEv, setSavingEv] = useState(false);
  const [selectedDay, setSelectedDay] = useState(null); // { iso, label, events }
  const [selectedEvent, setSelectedEvent] = useState(null);

  // Google Calendar sources & tag color rules
  const [sources, setSources] = useState([]);
  const [colorRules, setColorRules] = useState([]);
  const [newRule, setNewRule] = useState({ keyword: "", color: "#2563EB" });
  const [detectingTags, setDetectingTags] = useState(false);
  const [apiKeyInput, setApiKeyInput] = useState("");
  const [apiKeySet, setApiKeySet] = useState(false);
  const [newSrc, setNewSrc] = useState({ name: "", url_or_id: "", category: "jadwal_akademik", color: "" });
  const [syncing, setSyncing] = useState(false);
  const [savingSrc, setSavingSrc] = useState(false);

  const loadEvents = useCallback(async () => {
    setLoading(true);
    try {
      const params = { bulan, tahun };
      if (catFilter !== "all") params.category = catFilter;
      const { data } = await api.get("/calendar/events", { params });
      setEvents(data || []);
    } catch {
      toast.error("Gagal memuat kalender akademik");
    } finally {
      setLoading(false);
    }
  }, [bulan, tahun, catFilter]);

  const loadSources = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const { data } = await api.get("/calendar/sources");
      setSources(data.google_calendars || []);
      setColorRules(data.calendar_color_rules || []);
      setApiKeySet(Boolean(data.google_calendar_api_key_set));
    } catch { /* ignore */ }
  }, [isAdmin]);

  useEffect(() => { loadEvents(); }, [loadEvents]);
  useEffect(() => { loadSources(); }, [loadSources]);

  const prevMonth = () => {
    if (bulan === 1) { setBulan(12); setTahun(t => t - 1); }
    else setBulan(b => b - 1);
  };
  const nextMonth = () => {
    if (bulan === 12) { setBulan(1); setTahun(t => t + 1); }
    else setBulan(b => b + 1);
  };

  // Build Google Calendar-style week rows (Sunday-first, full weeks with spanning multi-day event lanes)
  const MAX_VISIBLE_LANES = 4;
  const calendarWeeks = useMemo(() => {
    const firstDay = new Date(tahun, bulan - 1, 1);
    const lastDay = new Date(tahun, bulan, 0);
    const startDate = new Date(firstDay);
    startDate.setDate(firstDay.getDate() - firstDay.getDay()); // Sunday of first week
    const endDate = new Date(lastDay);
    endDate.setDate(lastDay.getDate() + (6 - lastDay.getDay())); // Saturday of last week

    const weeks = [];
    const cur = new Date(startDate);
    while (cur <= endDate) {
      const days = [];
      for (let i = 0; i < 7; i++) {
        const dObj = new Date(cur);
        days.push({
          day: dObj.getDate(),
          iso: toLocalIso(dObj),
          inMonth: dObj.getMonth() + 1 === bulan,
          isSunday: i === 0,
        });
        cur.setDate(cur.getDate() + 1);
      }
      const weekStart = days[0].iso;
      const weekEnd = days[6].iso;

      // Collect and sort events overlapping this week (longer spanning bars placed on top)
      const overlapping = events
        .filter((ev) => ev.start_date <= weekEnd && (ev.end_date || ev.start_date) >= weekStart)
        .map((ev) => {
          const evEnd = ev.end_date && ev.end_date >= ev.start_date ? ev.end_date : ev.start_date;
          const sIso = ev.start_date > weekStart ? ev.start_date : weekStart;
          const eIso = evEnd < weekEnd ? evEnd : weekEnd;
          const startCol = days.findIndex((d) => d.iso === sIso);
          const endCol = days.findIndex((d) => d.iso === eIso);
          return {
            ev,
            startCol: startCol < 0 ? 0 : startCol,
            endCol: endCol < 0 ? 6 : endCol,
            span: Math.max(1, (endCol < 0 ? 6 : endCol) - (startCol < 0 ? 0 : startCol) + 1),
            continuesLeft: ev.start_date < weekStart,
            continuesRight: evEnd > weekEnd,
          };
        })
        .sort((a, b) => {
          if (a.startCol !== b.startCol) return a.startCol - b.startCol;
          if (b.span !== a.span) return b.span - a.span;
          return String(a.ev.title || "").localeCompare(String(b.ev.title || ""));
        });

      const lanes = [];
      const laneEnd = [];
      const overflowCounts = [0, 0, 0, 0, 0, 0, 0];

      overlapping.forEach((seg) => {
        let placed = -1;
        for (let li = 0; li < lanes.length; li++) {
          if (laneEnd[li] < seg.startCol) {
            placed = li;
            break;
          }
        }
        if (placed === -1) {
          placed = lanes.length;
          lanes.push([]);
          laneEnd.push(-1);
        }
        lanes[placed].push(seg);
        laneEnd[placed] = seg.endCol;
        if (placed >= MAX_VISIBLE_LANES) {
          for (let c = seg.startCol; c <= seg.endCol; c++) {
            overflowCounts[c] += 1;
          }
        }
      });

      const dayAllEvents = days.map((d) =>
        events.filter((ev) => ev.start_date <= d.iso && (ev.end_date || ev.start_date) >= d.iso)
      );

      weeks.push({
        key: weekStart,
        days,
        visibleLanes: lanes.slice(0, MAX_VISIBLE_LANES),
        overflowCounts,
        dayAllEvents,
      });
    }
    return weeks;
  }, [bulan, tahun, events]);

  const addManualEvent = async (e) => {
    e.preventDefault();
    if (!newEv.title.trim() || !newEv.start_date) return toast.error("Judul & tanggal mulai wajib diisi");
    setSavingEv(true);
    try {
      await api.post("/calendar/events", { ...newEv, end_date: newEv.end_date || newEv.start_date });
      toast.success("Agenda kalender ditambahkan");
      setOpenAdd(false);
      setNewEv({ title: "", start_date: "", end_date: "", category: "jadwal_akademik", description: "" });
      loadEvents();
    } catch (err) {
      toast.error(err.response?.data?.detail || "Gagal menambahkan agenda");
    } finally {
      setSavingEv(false);
    }
  };

  const delEvent = async (id) => {
    const ok = await confirm({
      title: "Hapus Agenda Kalender",
      description: "Hapus agenda kalender ini?",
      confirmLabel: "Hapus",
      variant: "destructive",
    });
    if (!ok) return;
    try {
      await api.delete(`/calendar/events/${id}`);
      toast.success("Agenda dihapus");
      loadEvents();
    } catch {
      toast.error("Gagal menghapus agenda");
    }
  };

  const addIndonesiaHolidayPreset = () => {
    const presetId = "id.indonesian#holiday@group.v.calendar.google.com";
    if (sources.some(s => s.url_or_id === presetId)) {
      return toast.info("Kalender Libur Nasional Indonesia sudah ada di daftar");
    }
    setSources(prev => [
      ...prev,
      { id: `id_holiday_${Date.now()}`, name: "Libur Nasional Indonesia (Google)", url_or_id: presetId, category: "libur_nasional", enabled: true },
    ]);
    toast.success("Ditambahkan ke daftar — klik Simpan & Sinkronkan");
  };

  const addCustomSource = () => {
    if (!newSrc.name.trim() || !newSrc.url_or_id.trim()) {
      return toast.error("Isi nama kalender dan URL iCal / Calendar ID");
    }
    setSources(prev => [
      ...prev,
      { id: `cal_${Date.now()}`, name: newSrc.name.trim(), url_or_id: newSrc.url_or_id.trim(), category: newSrc.category, color: newSrc.color || "", enabled: true },
    ]);
    setNewSrc({ name: "", url_or_id: "", category: "jadwal_akademik", color: "" });
  };

  const removeSource = (id) => setSources(prev => prev.filter(s => s.id !== id));

  const saveAndSync = async (doSync = true) => {
    const trimmedKey = apiKeyInput.trim();
    if (trimmedKey && (trimmedKey.toLowerCase().startsWith("http") || trimmedKey.toLowerCase().includes(".ics"))) {
      return toast.error("URL iCal (.ics) ditempel di kolom API Key. Pindahkan ke kolom 'URL iCal (.ics) / Calendar ID' di atas.");
    }
    let nextSources = sources;
    if (newSrc.url_or_id.trim()) {
      nextSources = [
        ...sources,
        {
          id: `cal_${Date.now()}`,
          name: newSrc.name.trim() || "Kalender Sekolah",
          url_or_id: newSrc.url_or_id.trim(),
          category: newSrc.category,
          color: newSrc.color || "",
          enabled: true,
        },
      ];
      setSources(nextSources);
      setNewSrc({ name: "", url_or_id: "", category: "jadwal_akademik", color: "" });
    }
    setSavingSrc(true);
    try {
      const { data: saveRes } = await api.put("/calendar/sources", {
        google_calendars: nextSources,
        calendar_color_rules: colorRules,
        google_calendar_api_key: trimmedKey || undefined,
      });
      if (trimmedKey) { setApiKeySet(true); setApiKeyInput(""); }
      if (!doSync) {
        toast.success(`Pengaturan kalender tersimpan${saveRes?.recolored ? ` (${saveRes.recolored} agenda diwarnai ulang)` : ""}`);
        loadEvents();
        return;
      }
      setSyncing(true);
      const { data } = await api.post("/calendar/sync", {});
      const hasIcalOnly = (data.details || []).some(d => d.mode === "google_ical");
      const hasApiNoColorId = (data.details || []).some(d => d.mode === "google_api" && (d.with_color_id || 0) === 0);
      if (data.errors?.length) {
        toast.warning(`Tersinkron ${data.synced_events} agenda, sebagian gagal: ${data.errors.join("; ")}`);
      } else if (data.synced_events > 0 && (data.colored_events || 0) === 0 && hasIcalOnly) {
        toast.info(`Tersinkron ${data.synced_events} agenda via iCal (.ics). Catatan: feed .ics Google tidak mengirim warna — isi API Key + buat kalender Public (atau pilih warna manual di daftar sumber).`, { duration: 9000 });
      } else if (data.synced_events > 0 && (data.colored_events || 0) === 0 && hasApiNoColorId) {
        toast.info(`Tersinkron ${data.synced_events} agenda via Google API, namun Google tidak menyertakan colorId pada event (kemungkinan event memakai warna default kalender — pilih warna kalender di daftar sumber jika perlu).`, { duration: 9000 });
      } else {
        toast.success(`Sinkronisasi selesai: ${data.synced_events} agenda diperbarui (${data.colored_events || 0} berwarna) dari ${data.calendars} kalender`);
      }
      loadEvents();
    } catch (err) {
      toast.error(err.response?.data?.detail || "Gagal sinkronisasi Google Calendar");
    } finally {
      setSavingSrc(false);
      setSyncing(false);
    }
  };

  const clearApiKey = async () => {
    try {
      await api.put("/calendar/sources", { google_calendars: sources, clear_api_key: true });
      setApiKeySet(false);
      setApiKeyInput("");
      toast.success("Google Calendar API Key dihapus");
    } catch {
      toast.error("Gagal menghapus API Key");
    }
  };

  const syncOnly = async () => {
    setSyncing(true);
    try {
      const { data } = await api.post("/calendar/sync", {});
      const hasIcalOnly = (data.details || []).some(d => d.mode === "google_ical");
      const hasApiNoColorId = (data.details || []).some(d => d.mode === "google_api" && (d.with_color_id || 0) === 0);
      if (data.errors?.length) {
        toast.warning(`Tersinkron ${data.synced_events} agenda, error: ${data.errors.join("; ")}`);
      } else if (data.synced_events > 0 && (data.colored_events || 0) === 0 && hasIcalOnly) {
        toast.info(`Tersinkron ${data.synced_events} agenda via iCal (.ics). Catatan: feed .ics Google tidak mengirim warna — isi API Key + buat kalender Public (atau pilih warna manual di daftar sumber).`, { duration: 9000 });
      } else if (data.synced_events > 0 && (data.colored_events || 0) === 0 && hasApiNoColorId) {
        toast.info(`Tersinkron ${data.synced_events} agenda via Google API, namun Google tidak menyertakan colorId pada event (kemungkinan event memakai warna default kalender — pilih warna kalender di daftar sumber jika perlu).`, { duration: 9000 });
      } else {
        toast.success(`Sinkronisasi selesai: ${data.synced_events} agenda diperbarui (${data.colored_events || 0} berwarna)`);
      }
      loadEvents();
    } catch (err) {
      toast.error(err.response?.data?.detail || "Gagal sinkronisasi Google Calendar");
    } finally {
      setSyncing(false);
    }
  };

  const detectTagsFromCalendar = async () => {
    setDetectingTags(true);
    try {
      const { data } = await api.get("/calendar/detect-tags");
      const list = Array.isArray(data) ? data : [];
      if (list.length === 0) {
        return toast.info("Belum ditemukan tag seperti [TK Nusantara] atau [SD Nusantara 01] pada agenda yang ada.");
      }
      const existingKeys = new Set(colorRules.map(r => r.keyword.toLowerCase()));
      const additions = list
        .filter(t => !existingKeys.has(t.keyword.toLowerCase()))
        .map(t => ({ keyword: t.keyword, color: t.suggested_color }));
      if (additions.length === 0) {
        return toast.info(`Semua ${list.length} tag sudah ada di daftar aturan warna.`);
      }
      const merged = [...colorRules, ...additions];
      setColorRules(merged);
      const { data: saveRes } = await api.put("/calendar/sources", {
        google_calendars: sources,
        calendar_color_rules: merged,
      });
      loadEvents();
      toast.success(`${additions.length} tag terdeteksi & langsung diterapkan (${saveRes?.recolored || 0} agenda diperbarui)`);
    } catch (err) {
      toast.error(err.response?.data?.detail || "Gagal mendeteksi tag agenda");
    } finally {
      setDetectingTags(false);
    }
  };

  const addColorRule = () => {
    const kw = newRule.keyword.trim();
    if (!kw) return toast.error("Isi kata kunci atau tag (mis. [TK Nusantara])");
    if (colorRules.some(r => r.keyword.toLowerCase() === kw.toLowerCase())) {
      return toast.info("Kata kunci tersebut sudah ada di daftar");
    }
    setColorRules(prev => [...prev, { keyword: kw, color: newRule.color || "#2563EB" }]);
    setNewRule({ keyword: "", color: "#2563EB" });
  };

  const removeColorRule = (kw) => setColorRules(prev => prev.filter(r => r.keyword !== kw));

  const applyColorRulesNow = async () => {
    setSavingSrc(true);
    try {
      const { data } = await api.put("/calendar/sources", {
        google_calendars: sources,
        calendar_color_rules: colorRules,
      });
      loadEvents();
      toast.success(`Aturan warna diterapkan (${data?.recolored || 0} agenda diperbarui)`);
    } catch (err) {
      toast.error(err.response?.data?.detail || "Gagal menerapkan aturan warna");
    } finally {
      setSavingSrc(false);
    }
  };

  return (
    <div className="p-6 sm:p-8 lg:p-12 max-w-[1400px]">
      <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
        <div>
          <p className="text-xs font-mono tracking-[0.3em] uppercase text-[#047857] mb-2">/ Kalender Sekolah</p>
          <h1 className="font-display text-3xl sm:text-4xl font-black tracking-tight flex items-center gap-3">
            <CalendarBlank size={34} weight="duotone" className="text-[#047857]" />
            Kalender Akademik &amp; Libur
          </h1>
          <p className="text-slate-600 mt-1 text-sm">
            Terintegrasi dengan Google Calendar untuk Hari Libur Nasional, Libur Semester / Kenaikan Kelas, dan Jadwal Akademik sekolah.
          </p>
        </div>

        {isAdmin && (
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" onClick={syncOnly} disabled={syncing} className="rounded-sm h-10" data-testid="sync-gcal-btn">
              <ArrowsClockwise size={15} weight="bold" className={`mr-2 text-[#047857] ${syncing ? "animate-spin" : ""}`} />
              {syncing ? "Menyinkronkan..." : "Sinkron Google Calendar"}
            </Button>
            <Button onClick={() => setOpenAdd(true)} className="rounded-sm h-10 bg-[#047857] hover:bg-[#065F46] text-white" data-testid="add-cal-event-btn">
              <Plus size={15} weight="bold" className="mr-1.5" /> Tambah Agenda / Libur
            </Button>
          </div>
        )}
      </div>

      {/* Month & Filter Controls */}
      <Card className="rounded-sm border border-[#E4E4E7] shadow-none bg-white p-4 mb-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Button size="icon" variant="outline" onClick={prevMonth} className="h-9 w-9 rounded-sm"><CaretLeft size={16} weight="bold" /></Button>
            <span className="font-display text-lg font-bold min-w-[170px] text-center">{BULAN[bulan - 1]} {tahun}</span>
            <Button size="icon" variant="outline" onClick={nextMonth} className="h-9 w-9 rounded-sm"><CaretRight size={16} weight="bold" /></Button>
            <Button size="sm" variant="ghost" onClick={() => { setBulan(now.getMonth() + 1); setTahun(now.getFullYear()); }} className="h-9 rounded-sm text-xs">
              Bulan Ini
            </Button>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <Select value={catFilter} onValueChange={setCatFilter}>
              <SelectTrigger className="w-56 h-9 rounded-sm text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua Kategori Agenda</SelectItem>
                <SelectItem value="libur_nasional">Libur Nasional</SelectItem>
                <SelectItem value="libur_semester">Libur Semester / Kenaikan</SelectItem>
                <SelectItem value="libur_akademik">Libur Akademik</SelectItem>
                <SelectItem value="jadwal_akademik">Jadwal Akademik</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </Card>

      {/* Calendar Grid + Event List */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
        <Card className="lg:col-span-2 rounded-sm border border-[#E4E4E7] shadow-none bg-white overflow-x-auto">
          <div className="min-w-[680px]" data-testid="gcal-month-grid">
            {/* Day of Week Header */}
            <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50/70">
              {HARI.map((h, i) => (
                <div
                  key={h}
                  className={`text-center text-[11px] font-mono uppercase py-2 font-semibold border-r last:border-r-0 border-slate-200 ${i === 0 ? "text-[#DC2626]" : "text-slate-500"}`}
                >
                  {h}
                </div>
              ))}
            </div>

            {/* Week Rows with Continuous Multi-Day Bars */}
            {calendarWeeks.map((week) => {
              const todayIso = toLocalIso(now);
              const hasOverflow = week.overflowCounts.some((n) => n > 0);
              return (
                <div key={week.key} className="relative border-b last:border-b-0 border-slate-200 min-h-[132px]">
                  {/* Background 7-Column Grid Cells */}
                  <div className="grid grid-cols-7 absolute inset-0 pointer-events-none">
                    {week.days.map((d) => {
                      const isToday = d.iso === todayIso;
                      return (
                        <div
                          key={d.iso}
                          className={`border-r last:border-r-0 border-slate-200 ${
                            isToday ? "bg-emerald-50/40" : !d.inMonth ? "bg-slate-50/60" : "bg-white"
                          }`}
                        />
                      );
                    })}
                  </div>

                  {/* Foreground Date Header + Spanning Event Lanes */}
                  <div className="relative z-10 pb-1.5">
                    {/* Date numbers row */}
                    <div className="grid grid-cols-7">
                      {week.days.map((d, di) => {
                        const isToday = d.iso === todayIso;
                        return (
                          <div key={d.iso} className="px-1.5 pt-1.5 pb-1 flex items-center justify-center">
                            <button
                              type="button"
                              onClick={() => setSelectedDay({ iso: d.iso, events: week.dayAllEvents[di] })}
                              className={`w-6 h-6 rounded-full font-mono text-[11px] font-bold flex items-center justify-center transition-colors ${
                                isToday
                                  ? "bg-[#047857] text-white"
                                  : !d.inMonth
                                    ? "text-slate-400 hover:bg-slate-100"
                                    : d.isSunday
                                      ? "text-[#DC2626] hover:bg-red-50"
                                      : "text-slate-700 hover:bg-slate-100"
                              }`}
                              title={`Lihat semua agenda ${d.iso}`}
                            >
                              {d.day}
                            </button>
                          </div>
                        );
                      })}
                    </div>

                    {/* Spanning event lanes */}
                    <div className="space-y-[3px] px-0.5">
                      {week.visibleLanes.map((lane, lIdx) => (
                        <div key={lIdx} className="grid grid-cols-7 gap-x-0.5 items-center">
                          {lane.map((seg) => {
                            const bg = getBarBgColor(seg.ev);
                            const roundCls = `${seg.continuesLeft ? "rounded-l-none pl-1.5" : "rounded-l-[4px] pl-2"} ${seg.continuesRight ? "rounded-r-none pr-2" : "rounded-r-[4px] pr-2"}`;
                            return (
                              <button
                                key={`${seg.ev.id}-${week.key}`}
                                type="button"
                                onClick={() => setSelectedEvent(seg.ev)}
                                style={{
                                  gridColumn: `${seg.startCol + 1} / span ${seg.span}`,
                                  backgroundColor: bg,
                                  clipPath: seg.continuesRight
                                    ? "polygon(0 0, calc(100% - 6px) 0, 100% 50%, calc(100% - 6px) 100%, 0 100%)"
                                    : undefined,
                                }}
                                title={`${seg.ev.title} (${seg.ev.start_date}${seg.ev.end_date !== seg.ev.start_date ? " s/d " + seg.ev.end_date : ""})`}
                                className={`h-[21px] text-left text-[11px] font-medium text-white truncate shadow-[0_1px_1px_rgba(0,0,0,0.08)] hover:brightness-95 transition ${roundCls}`}
                              >
                                {seg.continuesLeft ? `↳ ${seg.ev.title}` : seg.ev.title}
                              </button>
                            );
                          })}
                        </div>
                      ))}

                      {/* Overflow "+N lainnya" indicators per day */}
                      {hasOverflow && (
                        <div className="grid grid-cols-7 pt-0.5">
                          {week.overflowCounts.map((cnt, di) => (
                            <div key={week.days[di].iso} className="px-1.5">
                              {cnt > 0 && (
                                <button
                                  type="button"
                                  onClick={() => setSelectedDay({ iso: week.days[di].iso, events: week.dayAllEvents[di] })}
                                  className="text-[10px] font-semibold text-slate-600 hover:text-[#047857] hover:underline leading-tight"
                                >
                                  +{cnt} lainnya
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>

        <Card className="rounded-sm border border-[#E4E4E7] shadow-none bg-white flex flex-col">
          <div className="p-4 border-b border-[#E4E4E7]">
            <h3 className="font-display font-bold text-base">Agenda {BULAN[bulan - 1]} {tahun}</h3>
            <p className="text-xs text-slate-500 font-mono">{events.length} kegiatan / hari libur</p>
          </div>
          <div className="divide-y divide-slate-100 flex-1 overflow-y-auto max-h-[520px]">
            {loading ? (
              <p className="p-6 text-center text-xs font-mono text-slate-400">Memuat...</p>
            ) : events.length === 0 ? (
              <p className="p-6 text-center text-xs font-mono text-slate-400">Belum ada agenda pada bulan ini.</p>
            ) : (
              events.map(ev => {
                const m = CAT_META[ev.category] || CAT_META.jadwal_akademik;
                return (
                  <div key={ev.id} className="p-3.5 flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <Badge variant="outline" style={getBadgeStyle(ev.color)} className={`rounded-sm text-[9px] font-mono uppercase mb-1 ${isHexColor(ev.color) ? "" : m.badge}`}>
                        {isHexColor(ev.color) && <span className="inline-block w-2 h-2 rounded-full mr-1.5" style={{ backgroundColor: ev.color }} />}
                        {m.label}
                      </Badge>
                      <p className="font-semibold text-sm text-slate-900">{ev.title}</p>
                      <p className="text-xs font-mono text-slate-500 mt-0.5">
                        {ev.start_date}{ev.end_date && ev.end_date !== ev.start_date ? ` s/d ${ev.end_date}` : ""}
                      </p>
                      {ev.description && <p className="text-xs text-slate-600 mt-1 line-clamp-2">{ev.description}</p>}
                      <p className="text-[10px] font-mono text-slate-400 mt-1">{ev.calendar_name}</p>
                    </div>
                    {isAdmin && (
                      <Button size="icon" variant="ghost" onClick={() => delEvent(ev.id)} className="h-7 w-7 text-slate-400 hover:text-[#DC2626] shrink-0">
                        <Trash size={13} weight="bold" />
                      </Button>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </Card>
      </div>

      {/* Google Calendar Integration Panel (Admin & Kabid SDM) */}
      {isAdmin && (
        <Card className="rounded-sm border border-[#E4E4E7] shadow-none bg-white p-6">
          <div className="flex flex-wrap items-start justify-between gap-4 mb-4">
            <div>
              <h3 className="font-display text-lg font-bold flex items-center gap-2">
                <GoogleLogo size={20} weight="bold" className="text-[#047857]" />
                Sumber Integrasi Google Calendar Sekolah
              </h3>
              <p className="text-xs text-slate-600 mt-1">
                Hubungkan kalender Libur Nasional dan Kalender Akademik sekolah via URL iCal (<code>.ics</code>) dari Google Calendar atau Google Calendar ID.
              </p>
            </div>
            <Button type="button" size="sm" variant="outline" onClick={addIndonesiaHolidayPreset} className="rounded-sm text-xs">
              + Libur Nasional Indonesia (Google)
            </Button>
          </div>

          {/* Existing Sources */}
          <div className="space-y-2 mb-5">
            {sources.length === 0 ? (
              <p className="text-xs text-slate-400 font-mono py-3 border border-dashed border-slate-200 rounded-sm text-center">
                Belum ada sumber Google Calendar ditambahkan. Klik tombol preset di atas atau tambahkan URL iCal sekolah di bawah.
              </p>
            ) : sources.map((s) => (
              <div key={s.id} className="p-3 rounded-sm border border-slate-200 bg-slate-50/50 flex flex-wrap items-center gap-3">
                <div className="flex-1 min-w-[200px]">
                  <p className="font-semibold text-sm text-slate-900">{s.name}</p>
                  <p className="text-[11px] font-mono text-slate-500 truncate max-w-xl">{s.url_or_id}</p>
                </div>
                <label className="inline-flex items-center gap-1.5 text-[11px] font-mono text-slate-600 cursor-pointer" title="Warna kalender (opsional, menimpa default jika Google iCal tidak mengirim warna)">
                  <input
                    type="color"
                    value={isHexColor(s.color) ? s.color : "#047857"}
                    onChange={(e) => setSources(prev => prev.map(item => item.id === s.id ? { ...item, color: e.target.value.toUpperCase() } : item))}
                    className="w-7 h-7 p-0.5 rounded-sm border border-slate-300 bg-white cursor-pointer"
                  />
                  <span>{isHexColor(s.color) ? s.color : "Otomatis"}</span>
                </label>
                {isHexColor(s.color) && (
                  <button
                    type="button"
                    onClick={() => setSources(prev => prev.map(item => item.id === s.id ? { ...item, color: "" } : item))}
                    className="text-[10px] font-mono text-slate-400 hover:text-slate-700 underline"
                  >
                    Reset
                  </button>
                )}
                <Badge variant="outline" className={`rounded-sm text-[10px] font-mono uppercase ${(CAT_META[s.category] || CAT_META.jadwal_akademik).badge}`}>
                  {(CAT_META[s.category] || CAT_META.jadwal_akademik).label}
                </Badge>
                <Button size="icon" variant="ghost" onClick={() => removeSource(s.id)} className="h-8 w-8 text-slate-400 hover:text-[#DC2626]">
                  <Trash size={14} weight="bold" />
                </Button>
              </div>
            ))}
          </div>

          {/* Add New Calendar Source */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end p-4 rounded-sm border border-slate-200 bg-slate-50/40 mb-4">
            <div>
              <Label htmlFor="cal-src-name" className="text-xs font-mono uppercase text-slate-600 block mb-1">Nama Kalender</Label>
              <Input
                id="cal-src-name"
                value={newSrc.name}
                onChange={e => setNewSrc({ ...newSrc, name: e.target.value })}
                placeholder="Mis. Kalender Akademik TA 26/27"
                className="rounded-sm bg-white h-9 text-xs"
              />
            </div>
            <div>
              <Label htmlFor="cal-src-url" className="text-xs font-mono uppercase text-slate-600 block mb-1">URL iCal (.ics) / Calendar ID</Label>
              <Input
                id="cal-src-url"
                value={newSrc.url_or_id}
                onChange={e => setNewSrc({ ...newSrc, url_or_id: e.target.value })}
                placeholder="https://calendar.google.com/calendar/ical/.../basic.ics"
                className="rounded-sm bg-white h-9 font-mono text-xs"
              />
            </div>
            <div>
              <Label htmlFor="cal-src-category" className="text-xs font-mono uppercase text-slate-600 block mb-1">Kategori Default</Label>
              <Select value={newSrc.category} onValueChange={v => setNewSrc({ ...newSrc, category: v })}>
                <SelectTrigger id="cal-src-category" className="rounded-sm bg-white h-9 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="jadwal_akademik">Jadwal Akademik</SelectItem>
                  <SelectItem value="libur_semester">Libur Semester / Kenaikan</SelectItem>
                  <SelectItem value="libur_akademik">Libur Akademik</SelectItem>
                  <SelectItem value="libur_nasional">Libur Nasional</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button type="button" variant="outline" onClick={addCustomSource} className="rounded-sm h-9 text-xs">
              <Plus size={14} weight="bold" className="mr-1.5" /> Tambah Sumber
            </Button>
          </div>

          {/* Pewarnaan Otomatis per Tag / Unit */}
          <div className="p-4 rounded-sm border border-slate-200 bg-slate-50/40 mb-4 space-y-3" data-testid="calendar-color-rules">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-semibold text-sm text-slate-900 flex items-center gap-1.5">
                  <Palette size={16} weight="bold" className="text-[#047857]" />
                  Pewarnaan Otomatis per Tag / Unit
                </p>
                <p className="text-[11px] text-slate-500">
                  Beri warna berbeda secara otomatis berdasarkan tag atau kata kunci pada judul agenda (mis. <code className="bg-slate-100 px-1 rounded">[TK Nusantara]</code>, <code className="bg-slate-100 px-1 rounded">[SD Nusantara 01]</code>, <code className="bg-slate-100 px-1 rounded">RAPAT</code>).
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Button type="button" size="sm" variant="outline" onClick={detectTagsFromCalendar} disabled={detectingTags} className="rounded-sm h-8 text-xs bg-white" data-testid="detect-tags-btn">
                  {detectingTags ? "Mendeteksi..." : "Deteksi Tag [Unit] Otomatis"}
                </Button>
                {colorRules.length > 0 && (
                  <Button type="button" size="sm" onClick={applyColorRulesNow} disabled={savingSrc} className="rounded-sm h-8 text-xs bg-[#047857] hover:bg-[#065F46] text-white" data-testid="apply-color-rules-btn">
                    Terapkan Warna
                  </Button>
                )}
              </div>
            </div>

            {colorRules.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {colorRules.map((r) => (
                  <div key={r.keyword} className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-sm bg-white border border-slate-200 text-xs">
                    <input
                      type="color"
                      value={isHexColor(r.color) ? r.color : "#2563EB"}
                      onChange={(e) => setColorRules(prev => prev.map(item => item.keyword === r.keyword ? { ...item, color: e.target.value.toUpperCase() } : item))}
                      className="w-5 h-5 p-0 rounded-sm border border-slate-300 cursor-pointer"
                    />
                    <span className="font-mono font-medium text-slate-800">{r.keyword}</span>
                    <button
                      type="button"
                      onClick={() => removeColorRule(r.keyword)}
                      className="text-slate-400 hover:text-[#DC2626] font-bold leading-none ml-1"
                      title="Hapus aturan warna"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <Input
                value={newRule.keyword}
                onChange={(e) => setNewRule(prev => ({ ...prev, keyword: e.target.value }))}
                placeholder="Kata kunci / tag (mis. [SMP Nusantara 01])"
                className="rounded-sm bg-white h-8 text-xs w-64 font-mono"
              />
              <input
                type="color"
                value={isHexColor(newRule.color) ? newRule.color : "#2563EB"}
                onChange={(e) => setNewRule(prev => ({ ...prev, color: e.target.value.toUpperCase() }))}
                className="w-8 h-8 p-0.5 rounded-sm border border-slate-300 bg-white cursor-pointer"
              />
              <Button type="button" size="sm" variant="outline" onClick={addColorRule} className="rounded-sm h-8 text-xs bg-white">
                <Plus size={13} weight="bold" className="mr-1" /> Tambah Aturan Warna
              </Button>
            </div>
          </div>

          <div className="flex flex-wrap items-start justify-between gap-4 pt-3 border-t border-slate-100">
            <details className="w-full sm:w-96 text-xs text-slate-600">
              <summary className="cursor-pointer font-mono text-[11px] text-slate-500 hover:text-slate-800">
                Opsi Lanjutan: Google Calendar API Key (tidak perlu jika memakai URL .ics)
              </summary>
              <div className="mt-2 flex items-center gap-2">
                <Input
                  type="password"
                  value={apiKeyInput}
                  onChange={e => setApiKeyInput(e.target.value)}
                  placeholder={apiKeySet ? "******** (tersimpan)" : "AIza... (API Key, bukan URL .ics)"}
                  className="rounded-sm h-9 font-mono text-xs flex-1"
                />
                {apiKeySet && (
                  <Button type="button" size="sm" variant="ghost" onClick={clearApiKey} className="h-9 text-xs text-[#DC2626] hover:bg-red-50">
                    Hapus
                  </Button>
                )}
              </div>
            </details>
            <div className="flex items-center gap-2">
              <Button type="button" variant="outline" onClick={() => saveAndSync(false)} disabled={savingSrc} className="rounded-sm h-9">
                <FloppyDisk size={14} weight="bold" className="mr-1.5" /> Simpan Daftar
              </Button>
              <Button type="button" onClick={() => saveAndSync(true)} disabled={savingSrc || syncing} className="rounded-sm h-9 bg-[#047857] hover:bg-[#065F46] text-white" data-testid="save-sync-gcal-btn">
                <ArrowsClockwise size={14} weight="bold" className="mr-1.5" /> Simpan &amp; Sinkronkan
              </Button>
            </div>
          </div>

          <p className="text-[11px] text-slate-500 mt-4 leading-relaxed">
            <strong>Cara ambil URL Google Calendar sekolah:</strong> Buka <em>Google Calendar → Settings → klik kalender sekolah Anda → Integrate calendar → salin "Secret address in iCal format" (untuk kalender privat) atau "Public address in iCal format"</em>, lalu tempel di kolom di atas. Hari libur yang tersinkron otomatis tidak memotong kuota Cuti Tahunan saat pengajuan cuti.
          </p>
        </Card>
      )}

      {/* Dialog Tambah Event Manual */}
      <Dialog open={openAdd} onOpenChange={setOpenAdd}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display">Tambah Agenda / Hari Libur Sekolah</DialogTitle>
          </DialogHeader>
          <form onSubmit={addManualEvent} className="space-y-3 py-1">
            <div>
              <Label htmlFor="cal-ev-title" className="text-xs block mb-1">Judul Agenda / Libur *</Label>
              <Input id="cal-ev-title" required value={newEv.title} onChange={e => setNewEv({ ...newEv, title: e.target.value })} placeholder="Mis. Libur Semester Ganjil / Rapat Kerja" className="rounded-sm" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="cal-ev-start" className="text-xs block mb-1">Tanggal Mulai *</Label>
                <Input id="cal-ev-start" required type="date" value={newEv.start_date} onChange={e => setNewEv({ ...newEv, start_date: e.target.value, end_date: newEv.end_date || e.target.value })} className="rounded-sm font-mono" />
              </div>
              <div>
                <Label htmlFor="cal-ev-end" className="text-xs block mb-1">Tanggal Selesai *</Label>
                <Input id="cal-ev-end" required type="date" value={newEv.end_date} onChange={e => setNewEv({ ...newEv, end_date: e.target.value })} className="rounded-sm font-mono" />
              </div>
            </div>
            <div>
              <Label htmlFor="cal-ev-category" className="text-xs block mb-1">Kategori &amp; Warna (Opsional)</Label>
              <div className="flex items-center gap-2">
                <div className="flex-1">
                  <Select value={newEv.category} onValueChange={v => setNewEv({ ...newEv, category: v })}>
                    <SelectTrigger id="cal-ev-category" className="rounded-sm"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="jadwal_akademik">Jadwal Akademik</SelectItem>
                      <SelectItem value="libur_semester">Libur Semester / Kenaikan Kelas</SelectItem>
                      <SelectItem value="libur_akademik">Libur Akademik</SelectItem>
                      <SelectItem value="libur_nasional">Libur Nasional</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <input
                  type="color"
                  title="Warna agenda (opsional)"
                  value={isHexColor(newEv.color) ? newEv.color : "#047857"}
                  onChange={e => setNewEv({ ...newEv, color: e.target.value.toUpperCase() })}
                  className="w-9 h-9 p-0.5 rounded-sm border border-slate-300 bg-white cursor-pointer"
                />
                {isHexColor(newEv.color) && (
                  <Button type="button" variant="ghost" size="sm" onClick={() => setNewEv({ ...newEv, color: "" })} className="h-9 px-2 text-xs text-slate-500">
                    Reset
                  </Button>
                )}
              </div>
            </div>
            <div>
              <Label htmlFor="cal-ev-description" className="text-xs block mb-1">Keterangan (Opsional)</Label>
              <Textarea id="cal-ev-description" rows={2} value={newEv.description} onChange={e => setNewEv({ ...newEv, description: e.target.value })} className="rounded-sm" />
            </div>
            <DialogFooter className="pt-2">
              <Button type="button" variant="outline" onClick={() => setOpenAdd(false)} className="rounded-sm">Batal</Button>
              <Button type="submit" disabled={savingEv} className="rounded-sm bg-[#047857] hover:bg-[#065F46] text-white">
                {savingEv ? "Menyimpan..." : "Simpan Agenda"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dialog Semua Agenda pada Tanggal Terpilih */}
      <Dialog open={Boolean(selectedDay)} onOpenChange={(o) => !o && setSelectedDay(null)}>
        <DialogContent className="sm:max-w-md max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-display">Agenda Tanggal {selectedDay?.iso}</DialogTitle>
          </DialogHeader>
          <div className="space-y-2 py-1">
            {!selectedDay?.events?.length ? (
              <p className="text-xs font-mono text-slate-400 py-4 text-center">Tidak ada agenda pada tanggal ini.</p>
            ) : selectedDay.events.map((ev) => {
              const bg = getBarBgColor(ev);
              const m = CAT_META[ev.category] || CAT_META.jadwal_akademik;
              return (
                <div
                  key={ev.id}
                  onClick={() => { setSelectedDay(null); setSelectedEvent(ev); }}
                  className="p-2.5 rounded-sm border border-slate-200 hover:bg-slate-50 cursor-pointer flex items-start gap-2.5"
                >
                  <span className="w-2.5 h-2.5 rounded-full mt-1 shrink-0" style={{ backgroundColor: bg }} />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-sm text-slate-900">{ev.title}</p>
                    <p className="text-[11px] font-mono text-slate-500">
                      {ev.start_date}{ev.end_date && ev.end_date !== ev.start_date ? ` s/d ${ev.end_date}` : ""} · {m.label}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
          <DialogFooter>
            {isAdmin && selectedDay?.iso && (
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  const iso = selectedDay.iso;
                  setSelectedDay(null);
                  setNewEv({ title: "", start_date: iso, end_date: iso, category: "jadwal_akademik", color: "", description: "" });
                  setOpenAdd(true);
                }}
                className="rounded-sm bg-[#047857] hover:bg-[#065F46] text-white"
              >
                <Plus size={13} weight="bold" className="mr-1" /> Tambah di Tanggal Ini
              </Button>
            )}
            <Button type="button" variant="outline" size="sm" onClick={() => setSelectedDay(null)} className="rounded-sm">Tutup</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Detail Agenda */}
      <Dialog open={Boolean(selectedEvent)} onOpenChange={(o) => !o && setSelectedEvent(null)}>
        <DialogContent className="sm:max-w-md">
          {selectedEvent && (() => {
            const bg = getBarBgColor(selectedEvent);
            const m = CAT_META[selectedEvent.category] || CAT_META.jadwal_akademik;
            return (
              <>
                <DialogHeader>
                  <DialogTitle className="font-display flex items-start gap-2.5 pr-4">
                    <span className="w-3.5 h-3.5 rounded-sm mt-1 shrink-0" style={{ backgroundColor: bg }} />
                    <span>{selectedEvent.title}</span>
                  </DialogTitle>
                </DialogHeader>
                <div className="space-y-2.5 text-sm py-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Badge variant="outline" style={getBadgeStyle(selectedEvent.color)} className={`rounded-sm text-[10px] font-mono uppercase ${isHexColor(selectedEvent.color) ? "" : m.badge}`}>
                      {m.label}
                    </Badge>
                    <span className="text-xs font-mono text-slate-600">
                      {selectedEvent.start_date}{selectedEvent.end_date && selectedEvent.end_date !== selectedEvent.start_date ? ` s/d ${selectedEvent.end_date}` : ""}
                    </span>
                  </div>
                  {selectedEvent.description && (
                    <p className="text-xs text-slate-700 whitespace-pre-wrap bg-slate-50 p-2.5 rounded-sm border border-slate-100">
                      {selectedEvent.description}
                    </p>
                  )}
                  <p className="text-[11px] font-mono text-slate-400">Sumber: {selectedEvent.calendar_name || "-"}</p>
                </div>
                <DialogFooter className="pt-2">
                  {isAdmin && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={async () => {
                        const id = selectedEvent.id;
                        setSelectedEvent(null);
                        await delEvent(id);
                      }}
                      className="rounded-sm text-[#DC2626] border-red-200 hover:bg-red-50"
                    >
                      <Trash size={13} weight="bold" className="mr-1" /> Hapus
                    </Button>
                  )}
                  <Button type="button" variant="outline" size="sm" onClick={() => setSelectedEvent(null)} className="rounded-sm">Tutup</Button>
                </DialogFooter>
              </>
            );
          })()}
        </DialogContent>
      </Dialog>
    </div>
  );
}
