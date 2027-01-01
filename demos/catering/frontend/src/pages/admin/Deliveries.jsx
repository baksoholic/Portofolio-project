import { useMemo, useState } from "react";
import { Plus, Pencil, CheckCircle2, Printer } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { useApi, useData, errMsg } from "@/lib/api";
import { rp, tgl, today, num } from "@/lib/format";
import { PageHeader, Field, NSelect, NInput, DateRange, FilterBar, DeleteButton, EmptyRow, TableWrap, SaveButton, StatusPill, Kpi, KpiRow } from "@/components/admin/common";
import { useMe } from "@/components/admin/AdminLayout";
import { Letterhead } from "@/pages/admin/InvoiceDetail";

const empty = () => ({ date: today(), customer_id: "", package: "", qty: "", price: "", note: "", status: "Tervalidasi" });

function DeliveryForm({ initial, customers, canValidate, onClose, onSaved }) {
  const api = useApi();
  const [f, setF] = useState(initial);
  const [saving, setSaving] = useState(false);
  const cust = customers.find((c) => c.id === f.customer_id);
  const pkgs = cust?.packages || [];
  const pickCustomer = (id) => {
    const c = customers.find((x) => x.id === id);
    const p = c?.packages?.[0];
    setF({ ...f, customer_id: id, package: p?.name || "", price: p?.price ?? "", note: f.note || c?.location || "" });
  };
  const pickPackage = (name) => setF({ ...f, package: name, price: pkgs.find((p) => p.name === name)?.price ?? f.price });
  const total = Number(f.qty || 0) * Number(f.price || 0);
  const save = async () => {
    if (!f.customer_id || !f.package || !f.qty) return toast.error("Customer, paket, dan jumlah porsi wajib diisi");
    setSaving(true);
    try {
      const body = { ...f, qty: Number(f.qty), price: Number(f.price || 0) };
      if (f.id) await api.put(`/deliveries/${f.id}`, body); else await api.post("/deliveries", body);
      toast.success("Pengiriman tersimpan");
      onSaved();
    } catch (e) { toast.error(errMsg(e)); } finally { setSaving(false); }
  };
  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-lg max-h-[92vh] overflow-y-auto" data-testid="delivery-dialog">
        <DialogHeader><DialogTitle>{f.id ? "Ubah pengiriman" : "Input pengiriman harian"}</DialogTitle></DialogHeader>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Tanggal"><NInput type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} data-testid="delivery-date" /></Field>
          <Field label="Customer">
            <NSelect value={f.customer_id} onChange={(e) => pickCustomer(e.target.value)} data-testid="delivery-customer">
              <option value="">Pilih customer...</option>
              {customers.filter((c) => c.active || c.id === f.customer_id).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </NSelect>
          </Field>
          <Field label="Jenis layanan / paket" className="col-span-2">
            <NSelect value={f.package} onChange={(e) => pickPackage(e.target.value)} data-testid="delivery-package">
              <option value="">Pilih paket...</option>
              {pkgs.map((p) => <option key={p.name} value={p.name}>{p.name} — {rp(p.price)}</option>)}
              {f.package && !pkgs.some((p) => p.name === f.package) && <option value={f.package}>{f.package}</option>}
            </NSelect>
          </Field>
          <Field label="Jumlah porsi (qty)"><NInput type="number" min="1" inputMode="numeric" value={f.qty} onChange={(e) => setF({ ...f, qty: e.target.value })} data-testid="delivery-qty" /></Field>
          <Field label="Harga satuan (Rp)" hint="Otomatis dari master, bisa disesuaikan"><NInput type="number" min="0" value={f.price} onChange={(e) => setF({ ...f, price: e.target.value })} data-testid="delivery-price" /></Field>
          <Field label="Keterangan (shift / line / lokasi)" className="col-span-2"><NInput value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} data-testid="delivery-note" /></Field>
          <Field label="Status validasi" hint={!canValidate ? "Akan divalidasi oleh Admin Keuangan" : undefined}>
            <NSelect
              value={canValidate ? f.status : "Menunggu"}
              disabled={!canValidate}
              onChange={(e) => setF({ ...f, status: e.target.value })}
              data-testid="delivery-status"
            >
              <option>Tervalidasi</option><option>Menunggu</option>
            </NSelect>
          </Field>
          <div className="bg-emerald-50 rounded-md p-3">
            <div className="text-xs text-slate-600">Total harga</div>
            <div className="text-lg font-semibold tnum text-emerald-800" data-testid="delivery-total">{rp(total)}</div>
          </div>
        </div>
        <DialogFooter><SaveButton saving={saving} onClick={save} data-testid="delivery-save">Simpan</SaveButton></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function SuratJalanDialog({ delivery, customer, company, onClose }) {
  const sjNumber = `SJ/NCD/${delivery.date.replace(/-/g, "")}/${delivery.id.slice(0, 4).toUpperCase()}`;
  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[92vh] overflow-y-auto" data-testid="surat-jalan-dialog">
        <DialogHeader className="no-print">
          <DialogTitle>Surat Jalan Pengiriman</DialogTitle>
        </DialogHeader>
        <div className="print-area bg-white p-6 border border-slate-200 rounded-md space-y-5 text-sm">
          {company && <Letterhead c={company} />}
          <div className="flex flex-wrap justify-between gap-3 border-t border-slate-200 pt-4">
            <div>
              <div className="text-lg font-bold tracking-tight">SURAT JALAN</div>
              <div className="text-xs text-slate-600">No: {sjNumber}</div>
            </div>
            <div className="text-right text-xs text-slate-600">
              <div>Tanggal kirim: <b className="text-slate-900">{tgl(delivery.date)}</b></div>
              <div>Kepada: <b className="text-slate-900">{delivery.customer_name}</b></div>
              {customer?.address && <div>{customer.address}</div>}
            </div>
          </div>
          <table className="tbl border border-slate-200">
            <thead>
              <tr>
                <th>No</th>
                <th>Jenis Layanan / Paket</th>
                <th>Keterangan (Shift / Lokasi)</th>
                <th className="num">Jumlah Porsi</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>1</td>
                <td className="font-medium">{delivery.package}</td>
                <td>{delivery.note || "-"}</td>
                <td className="num font-semibold">{num(delivery.qty)} porsi</td>
              </tr>
            </tbody>
          </table>
          <div className="text-xs text-slate-600">
            Harap diperiksa jumlah dan kondisi makanan saat diterima. Surat jalan ini menjadi bukti pengiriman resmi untuk rekap &amp; penagihan.
          </div>
          <div className="grid grid-cols-2 gap-8 pt-6 text-center text-xs">
            <div>
              <div>Pengirim,</div>
              <div className="h-16" />
              <div className="font-semibold border-t border-slate-300 pt-1 mx-6">{company?.short_name || "NCD"} / Kurir</div>
            </div>
            <div>
              <div>Penerima,</div>
              <div className="h-16" />
              <div className="font-semibold border-t border-slate-300 pt-1 mx-6">{customer?.pic || "PIC Customer"}</div>
            </div>
          </div>
        </div>
        <DialogFooter className="no-print">
          <Button variant="outline" onClick={onClose}>Tutup</Button>
          <Button className="bg-emerald-700 hover:bg-emerald-800" onClick={() => window.print()} data-testid="surat-jalan-print">
            <Printer className="h-4 w-4 mr-1" /> Cetak Surat Jalan
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function Deliveries() {
  const api = useApi();
  const me = useMe();
  const canWrite = !me.perms.includes("readonly");
  const canValidate = me.role === "admin" || me.role === "keuangan";
  const t = today();
  const [start, setStart] = useState(t.slice(0, 8) + "01");
  const [end, setEnd] = useState(t);
  const [cid, setCid] = useState("");
  const [status, setStatus] = useState("");
  const { data, reload } = useData("/deliveries", { start, end, customer_id: cid || undefined, status: status || undefined });
  const { data: customers } = useData("/customers");
  const { data: company } = useData("/settings");
  const [form, setForm] = useState(null);
  const [printRow, setPrintRow] = useState(null);
  const rows = data || [];
  const sum = useMemo(() => ({ qty: rows.reduce((s, r) => s + r.qty, 0), total: rows.reduce((s, r) => s + r.total, 0), wait: rows.filter((r) => r.status === "Menunggu").length }), [rows]);
  const del = async (id) => { try { await api.delete(`/deliveries/${id}`); toast.success("Data dihapus"); reload(); } catch (e) { toast.error(errMsg(e)); } };
  const validate = async (r) => {
    try { await api.put(`/deliveries/${r.id}`, { ...r, status: "Tervalidasi" }); toast.success("Pengiriman divalidasi"); reload(); } catch (e) { toast.error(errMsg(e)); }
  };
  return (
    <div data-testid="deliveries-page">
      <PageHeader title="Pengiriman Harian ke Customer" desc="Admin Katering input pengiriman (status Menunggu); Admin Keuangan dapat mengoreksi manual dan memvalidasi sebelum ditarik ke invoice.">
        {canWrite && <Button className="bg-emerald-700 hover:bg-emerald-800" onClick={() => setForm({ ...empty(), status: canValidate ? "Tervalidasi" : "Menunggu" })} data-testid="delivery-add-btn"><Plus className="h-4 w-4 mr-1" />Input pengiriman</Button>}
      </PageHeader>
      <FilterBar>
        <DateRange start={start} end={end} setStart={setStart} setEnd={setEnd} />
        <Field label="Customer">
          <NSelect value={cid} onChange={(e) => setCid(e.target.value)} data-testid="filter-customer">
            <option value="">Semua customer</option>
            {(customers || []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </NSelect>
        </Field>
        <Field label="Status">
          <NSelect value={status} onChange={(e) => setStatus(e.target.value)} data-testid="filter-status">
            <option value="">Semua</option><option>Tervalidasi</option><option>Menunggu</option>
          </NSelect>
        </Field>
      </FilterBar>
      <KpiRow cols={3}>
        <Kpi label="Total porsi" value={num(sum.qty)} testid="delivery-sum-qty" />
        <Kpi label="Total nilai pengiriman" value={rp(sum.total)} testid="delivery-sum-total" />
        <Kpi label="Menunggu validasi" value={sum.wait} />
      </KpiRow>
      <TableWrap>
        <table className="tbl" data-testid="delivery-table">
          <thead><tr><th>Tanggal</th><th>Customer</th><th>Paket</th><th>Keterangan</th><th className="num">Porsi</th><th className="num">Harga</th><th className="num">Total</th><th>Status</th><th></th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} data-testid="delivery-row">
                <td className="whitespace-nowrap">{tgl(r.date)}</td>
                <td className="font-medium min-w-[120px]">{r.customer_name}</td>
                <td className="min-w-[140px]">{r.package}</td>
                <td className="text-slate-600">{r.note || "-"}</td>
                <td className="num">{num(r.qty)}</td>
                <td className="num">{rp(r.price)}</td>
                <td className="num font-medium">{rp(r.total)}</td>
                <td><div className="flex flex-col gap-1 items-start"><StatusPill status={r.status} />{r.invoice_id && <StatusPill status="Ditagih" />}</div></td>
                <td className="whitespace-nowrap">
                  <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-600" title="Cetak Surat Jalan" aria-label="Cetak Surat Jalan" onClick={() => setPrintRow(r)} data-testid="delivery-print-sj"><Printer className="h-4 w-4" /></Button>
                  {canWrite && !r.invoice_id && (canValidate || r.status === "Menunggu") && (
                    <>
                      {canValidate && r.status === "Menunggu" && <Button variant="ghost" size="icon" className="h-8 w-8 text-emerald-700" title="Validasi pengiriman" aria-label="Validasi" onClick={() => validate(r)} data-testid="delivery-validate"><CheckCircle2 className="h-4 w-4" /></Button>}
                      <Button variant="ghost" size="icon" className="h-8 w-8" title="Ubah / koreksi manual" aria-label="Ubah" onClick={() => setForm(r)} data-testid="delivery-edit"><Pencil className="h-4 w-4" /></Button>
                      <DeleteButton onConfirm={() => del(r.id)} testid="delivery-delete" />
                    </>
                  )}
                </td>
              </tr>
            ))}
            {!rows.length && <EmptyRow colSpan={9} />}
          </tbody>
        </table>
      </TableWrap>
      {form && <DeliveryForm key={form.id || "new"} initial={form} customers={customers || []} canValidate={canValidate} onClose={() => setForm(null)} onSaved={() => { setForm(null); reload(); }} />}
      {printRow && (
        <SuratJalanDialog
          delivery={printRow}
          customer={(customers || []).find((c) => c.id === printRow.customer_id)}
          company={company}
          onClose={() => setPrintRow(null)}
        />
      )}
    </div>
  );
}
