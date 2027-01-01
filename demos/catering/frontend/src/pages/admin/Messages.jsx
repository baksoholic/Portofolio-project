import { toast } from "sonner";
import { useApi, useData, errMsg } from "@/lib/api";
import { tgl } from "@/lib/format";
import { PageHeader, Panel, DeleteButton, Loading } from "@/components/admin/common";

export default function Messages() {
  const api = useApi();
  const { data, loading, reload } = useData("/messages");
  const del = async (id) => { try { await api.delete(`/messages/${id}`); reload(); } catch (e) { toast.error(errMsg(e)); } };
  if (loading && !data) return <Loading />;
  return (
    <div data-testid="messages-page">
      <PageHeader title="Pesan Masuk" desc="Permintaan penawaran dari form kontak landing page." />
      <div className="space-y-3">
        {(data || []).map((m) => (
          <Panel key={m.id} className="p-4" data-testid="message-item">
            <div className="flex justify-between gap-3">
              <div>
                <div className="font-semibold">{m.name} {m.company && <span className="text-slate-500 font-normal">· {m.company}</span>}</div>
                <div className="text-sm text-slate-600">{m.phone} {m.portions && `· ${m.portions} porsi/hari`} · {tgl(m.created_at)}</div>
              </div>
              <DeleteButton onConfirm={() => del(m.id)} testid="message-delete" />
            </div>
            <p className="text-sm mt-2 whitespace-pre-line">{m.message}</p>
          </Panel>
        ))}
        {!(data || []).length && <Panel className="p-8 text-center text-sm text-slate-500">Belum ada pesan masuk.</Panel>}
      </div>
    </div>
  );
}
