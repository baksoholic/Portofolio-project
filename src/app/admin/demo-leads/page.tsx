"use client";

import * as React from "react";
import { toast } from "sonner";
import {
  Download,
  Loader2,
  MessageCircle,
  RefreshCw,
  Search,
  Trash2,
} from "lucide-react";
import { AdminShell } from "@/components/admin/admin-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { buildWhatsappLink, DEMO_PROJECTS, formatDateId } from "@/lib/utils";

interface DemoLeadRow {
  id: string;
  productSlug: string;
  productName: string;
  fullName: string;
  email: string;
  phone: string;
  organization: string;
  emailStatus: string;
  emailProvider: string;
  emailError: string | null;
  createdAt: string;
}

function escapeCsvCell(value: string): string {
  const str = String(value ?? "");
  const trimmedStart = str.replace(/^[ ]+/, "");
  const neutralized =
    /^[=+\-@\t\r]/.test(str) || /^[=+\-@\t\r]/.test(trimmedStart) ? `'${str}` : str;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

export default function AdminDemoLeadsPage() {
  const [leads, setLeads] = React.useState<DemoLeadRow[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [query, setQuery] = React.useState("");
  const [productFilter, setProductFilter] = React.useState("all");

  const load = React.useCallback(async (q = query, slug = productFilter) => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set("q", q.trim());
      if (slug && slug !== "all") params.set("productSlug", slug);
      const res = await fetch(`/api/admin/demo-leads?${params.toString()}`);
      const data = await res.json();
      setLeads(data.leads || []);
    } finally {
      setLoading(false);
    }
  }, [query, productFilter]);

  React.useEffect(() => {
    const timer = setTimeout(() => {
      load(query, productFilter);
    }, 250);
    return () => clearTimeout(timer);
  }, [query, productFilter, load]);

  const handleDelete = async (id: string, name: string) => {
    if (!window.confirm(`Hapus data permintaan demo dari "${name}"?`)) return;
    const res = await fetch(`/api/admin/demo-leads/${id}`, { method: "DELETE" });
    if (res.ok) {
      toast.success("Data lead demo dihapus.");
      await load();
    } else {
      toast.error("Gagal menghapus data.");
    }
  };

  const handleExportCsv = () => {
    if (leads.length === 0) {
      toast.info("Belum ada data untuk diekspor.");
      return;
    }
    const header = ["Tanggal", "Nama", "Email", "Kontak", "Lembaga", "Produk", "Status Email", "Provider"];
    const lines = [
      header.join(","),
      ...leads.map((l) =>
        [
          formatDateId(l.createdAt, true),
          l.fullName,
          l.email,
          l.phone,
          l.organization,
          l.productName,
          l.emailStatus,
          l.emailProvider,
        ]
          .map(escapeCsvCell)
          .join(",")
      ),
    ];
    const blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `educatech-demo-leads-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <AdminShell
      title="Leads Permintaan Demo"
      subtitle="Daftar calon pelanggan yang mengisi form Nama, Email, Kontak & Lembaga untuk mencoba demo."
    >
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center max-w-2xl">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Cari nama, email, kontak, lembaga..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="pl-9"
            />
          </div>
          <Select value={productFilter} onValueChange={setProductFilter}>
            <SelectTrigger className="sm:w-48">
              <SelectValue placeholder="Semua Demo" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Semua Produk Demo</SelectItem>
              {DEMO_PROJECTS.map((d) => (
                <SelectItem key={d.slug} value={d.slug}>
                  {d.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => load()}>
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </Button>
          <Button variant="secondary" size="sm" onClick={handleExportCsv}>
            <Download className="h-3.5 w-3.5" /> Export CSV
          </Button>
        </div>
      </div>

      <p className="mb-4 text-xs text-muted-foreground">
        Menampilkan <strong className="text-foreground">{leads.length}</strong> permintaan demo.
      </p>

      {loading ? (
        <div className="py-16 flex justify-center text-muted-foreground gap-2 text-sm">
          <Loader2 className="h-4 w-4 animate-spin" /> Memuat leads demo...
        </div>
      ) : (
        <Table label="Daftar leads demo">
          <TableHeader>
            <TableRow>
              <TableHead>Waktu</TableHead>
              <TableHead>Pemohon</TableHead>
              <TableHead>Kontak / WA</TableHead>
              <TableHead>Lembaga</TableHead>
              <TableHead>Demo Diminta</TableHead>
              <TableHead>Status Email</TableHead>
              <TableHead className="text-right">Aksi</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {leads.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="py-10 text-center text-muted-foreground">
                  Belum ada pengunjung yang mengisi formulir akses demo.
                </TableCell>
              </TableRow>
            ) : (
              leads.map((lead) => {
                const waUrl = buildWhatsappLink(
                  lead.phone,
                  `Halo ${lead.fullName} dari ${lead.organization}, apakah sudah menerima password demo ${lead.productName} di email ${lead.email}? Ada yang bisa kami bantu?`
                );
                return (
                  <TableRow key={lead.id}>
                    <TableCell className="text-xs whitespace-nowrap">
                      {formatDateId(lead.createdAt, true)}
                    </TableCell>
                    <TableCell>
                      <div className="font-semibold text-foreground text-sm">{lead.fullName}</div>
                      <div className="font-mono text-[11px] text-muted-foreground">{lead.email}</div>
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-mono text-xs text-cyan-600 dark:text-cyan-400 hover:underline"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        {lead.phone}
                      </a>
                    </TableCell>
                    <TableCell className="text-xs">{lead.organization}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="font-mono text-[11px]">
                        {lead.productSlug}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          lead.emailStatus === "SENT"
                            ? "cyan"
                            : lead.emailStatus === "FAILED"
                            ? "destructive"
                            : "warning"
                        }
                      >
                        {lead.emailStatus}
                      </Badge>
                      <div className="mt-0.5 font-mono text-[10px] uppercase text-muted-foreground">
                        {lead.emailProvider}
                      </div>
                      {lead.emailError && (
                        <div
                          className="max-w-[200px] truncate text-[10px] text-rose-500"
                          title={lead.emailError}
                        >
                          {lead.emailError}
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleDelete(lead.id, lead.fullName)}
                        aria-label={`Hapus ${lead.fullName}`}
                        className="text-rose-500 hover:text-rose-500"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      )}
    </AdminShell>
  );
}
