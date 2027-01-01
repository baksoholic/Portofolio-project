import { Loader2, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

export const PageHeader = ({ title, desc, children }) => (
  <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6 no-print">
    <div>
      <h1 className="text-2xl font-semibold tracking-tight text-slate-900" data-testid="page-title">{title}</h1>
      {desc && <p className="text-sm text-slate-500 mt-1 max-w-2xl">{desc}</p>}
    </div>
    {children && <div className="flex flex-wrap gap-2">{children}</div>}
  </div>
);

export const Panel = ({ children, className, ...p }) => (
  <div className={cn("bg-white border border-slate-200 rounded-lg", className)} {...p}>{children}</div>
);

export const Field = ({ label, children, className, hint }) => (
  <label className={cn("block", className)}>
    <span className="block text-xs font-medium text-slate-600 mb-1">{label}</span>
    {children}
    {hint && <span className="block text-xs text-slate-500 mt-1">{hint}</span>}
  </label>
);

export const inputCls = "h-9 w-full rounded-md border border-slate-300 bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600 disabled:bg-slate-100";

export const NSelect = ({ className, children, ...p }) => (
  <select className={cn(inputCls, "pr-8", className)} {...p}>{children}</select>
);

export const NInput = ({ className, ...p }) => <input className={cn(inputCls, className)} {...p} />;

const PILL = {
  Lunas: "bg-green-50 text-green-800", Sebagian: "bg-amber-50 text-amber-800", "Belum Lunas": "bg-red-50 text-red-800",
  Tervalidasi: "bg-green-50 text-green-800", Menunggu: "bg-blue-50 text-blue-800", Ditagih: "bg-slate-100 text-slate-700",
  masuk: "bg-green-50 text-green-800", keluar: "bg-red-50 text-red-800", penyesuaian: "bg-amber-50 text-amber-800",
  debit: "bg-green-50 text-green-800", kredit: "bg-red-50 text-red-800",
};
export const StatusPill = ({ status, label, testid }) => (
  <span data-testid={testid} className={cn("inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap", PILL[status] || "bg-slate-100 text-slate-700")}>
    {label || status}
  </span>
);

export const Kpi = ({ label, value, testid, tone, sub }) => (
  <div className="p-4 min-w-0">
    <div className="text-xs font-medium text-slate-500">{label}</div>
    <div data-testid={testid} className={cn("mt-1 text-base sm:text-xl xl:text-2xl font-semibold tnum break-words", tone === "neg" ? "text-red-700" : tone === "pos" ? "text-emerald-700" : "text-slate-900")}>{value}</div>
    {sub && <div className="text-xs text-slate-500 mt-0.5">{sub}</div>}
  </div>
);

export const KpiRow = ({ children, cols = 4 }) => (
  <Panel className={cn("grid grid-cols-2 divide-slate-200 mb-6 [&>*]:border-slate-200 [&>*]:border-b sm:[&>*]:border-b-0 sm:[&>*:not(:first-child)]:border-l", cols === 5 ? "lg:grid-cols-5 sm:grid-cols-3" : cols === 3 ? "sm:grid-cols-3" : "sm:grid-cols-4")}>
    {children}
  </Panel>
);

export const DateRange = ({ start, end, setStart, setEnd, prefix = "filter" }) => (
  <>
    <Field label="Periode awal"><NInput type="date" value={start} onChange={(e) => setStart(e.target.value)} data-testid={`${prefix}-start`} /></Field>
    <Field label="Periode akhir"><NInput type="date" value={end} onChange={(e) => setEnd(e.target.value)} data-testid={`${prefix}-end`} /></Field>
  </>
);

export const FilterBar = ({ children }) => (
  <Panel className="p-4 mb-4 grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-3 items-end no-print">{children}</Panel>
);

export const DeleteButton = ({ onConfirm, testid, title = "Hapus data ini?", desc = "Data yang dihapus tidak dapat dikembalikan." }) => (
  <AlertDialog>
    <AlertDialogTrigger asChild>
      <Button variant="ghost" size="icon" className="h-8 w-8 text-red-700 hover:bg-red-50" data-testid={testid} aria-label="Hapus">
        <Trash2 className="h-4 w-4" />
      </Button>
    </AlertDialogTrigger>
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle>{title}</AlertDialogTitle>
        <AlertDialogDescription>{desc}</AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel data-testid="confirm-cancel">Batal</AlertDialogCancel>
        <AlertDialogAction className="bg-red-700 hover:bg-red-800" onClick={onConfirm} data-testid="confirm-delete">Hapus</AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
);

export const Loading = () => (
  <div className="flex items-center gap-2 text-sm text-slate-500 p-6"><Loader2 className="h-4 w-4 animate-spin" /> Memuat data...</div>
);

export const EmptyRow = ({ colSpan, text = "Belum ada data pada periode ini." }) => (
  <tr><td colSpan={colSpan} className="text-center text-slate-500 py-10">{text}</td></tr>
);

export const TableWrap = ({ children, className }) => (
  <Panel className={cn("overflow-auto max-h-[70vh]", className)}>{children}</Panel>
);

export const SaveButton = ({ saving, children, ...p }) => (
  <Button disabled={saving} className="bg-emerald-700 hover:bg-emerald-800" {...p}>
    {saving && <Loader2 className="h-4 w-4 animate-spin mr-1" />}{children}
  </Button>
);
