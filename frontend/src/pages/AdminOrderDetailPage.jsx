import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { StatusPill } from "@/components/features/StatusPill";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api";
import { ORDER_STATUSES } from "@/lib/constants";

const displayDate = (iso) => (iso ? new Date(iso).toLocaleString() : "—");

export const AdminOrderDetailPage = () => {
  const { orderId } = useParams();
  const navigate = useNavigate();
  const [order, setOrder] = useState(null);
  const [status, setStatus] = useState("NEW");
  const [quotedPriceQAR, setQuotedPriceQAR] = useState("");
  const [internalNotes, setInternalNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadOrder = async () => {
    try {
      setLoading(true);
      const data = await api.getOrder(orderId);
      setOrder(data);
      setStatus(data.status || "NEW");
      setQuotedPriceQAR(data.quotedPriceQAR ?? "");
      setInternalNotes(data.internalNotes || "");
    } catch (error) {
      if (error?.response?.status === 401 || error?.response?.status === 403) {
        localStorage.removeItem("polyform_admin_token");
        navigate("/admin/login");
        return;
      }
      toast.error(error?.response?.data?.detail || "Failed to load order");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrder();
  }, [orderId]);

  const save = async () => {
    try {
      setSaving(true);
      await api.updateOrder(orderId, {
        status,
        quotedPriceQAR: quotedPriceQAR === "" ? null : Number(quotedPriceQAR),
        internalNotes,
      });
      toast.success("Order updated");
      await loadOrder();
    } catch (error) {
      toast.error(error?.response?.data?.detail || "Failed to update order");
    } finally {
      setSaving(false);
    }
  };

  const downloadFile = async () => {
    try {
      const data = await api.getDownloadUrl(orderId);
      const token = localStorage.getItem("polyform_admin_token");
      const response = await fetch(`${process.env.REACT_APP_BACKEND_URL}${data.signedUrl}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error("Download failed");
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = order?.fileOriginalName || "file";
      a.click();
      window.URL.revokeObjectURL(url);
    } catch {
      toast.error("Could not download file");
    }
  };

  if (loading) {
    return (
      <div className="admin-grid-bg flex min-h-screen items-center justify-center text-slate-200" data-testid="admin-order-loading">
        Loading order details...
      </div>
    );
  }

  if (!order) {
    return (
      <div className="admin-grid-bg flex min-h-screen items-center justify-center text-slate-200" data-testid="admin-order-not-found">
        Order not found.
      </div>
    );
  }

  return (
    <div className="admin-grid-bg min-h-screen text-slate-100" data-testid="admin-order-detail-page">
      <header className="border-b border-slate-800 bg-slate-950/90" data-testid="admin-order-header">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-4 sm:px-6 lg:px-8">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-orange-400" data-testid="admin-order-kicker">
              Order Detail
            </p>
            <h1 className="truncate text-lg font-extrabold sm:text-2xl" data-testid="admin-order-title">
              {order.orderShortCode}
            </h1>
          </div>
          <Link to="/admin" data-testid="admin-order-back-link" className="shrink-0">
            <Button variant="outline" className="h-9 rounded-full border-slate-700 bg-slate-900 px-3 text-sm text-slate-100 sm:h-10 sm:px-5" data-testid="admin-order-back-button">
              <span className="hidden sm:inline">Back to dashboard</span>
              <span className="sm:hidden">Back</span>
            </Button>
          </Link>
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl gap-5 px-4 py-6 sm:px-6 lg:grid-cols-[1.1fr_0.9fr] lg:px-8">
        <Card className="rounded-2xl border-slate-800 bg-slate-900/80">
          <CardHeader className="px-4 pb-3 pt-5 sm:px-6">
            <CardTitle className="text-lg font-bold text-white sm:text-xl" data-testid="admin-order-overview-title">
              Order Overview
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 px-4 text-sm sm:space-y-4 sm:px-6">
            {[
              ["Status", <StatusPill status={order.status} key="status" />],
              ["Created", displayDate(order.createdAt)],
              ["Last Updated", displayDate(order.lastUpdatedAt)],
              ["Customer Email", order.customerEmail],
              ["WhatsApp", order.customerWhatsapp],
              ["Material", order.material],
              ["Infill", `${order.infillPercent}%`],
              ["Color", order.color],
              ["Quantity", order.quantity],
              ["File", order.fileOriginalName],
              ["Dimensions", order.computedDimensionsX ? `${order.computedDimensionsX} × ${order.computedDimensionsY} × ${order.computedDimensionsZ}` : "—"],
              ["Computed Volume", order.computedVolume || "—"],
              ["Estimated Weight", order.estimatedWeightG ? `${order.estimatedWeightG} g` : "—"],
              ["Estimated Price", order.estimatedPriceQAR ? `${order.estimatedPriceQAR.toFixed(2)} QAR` : "—"],
              ["Customer Notes", order.notes || "—"],
            ].map(([label, value]) => (
              <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-2 sm:gap-6 sm:pb-3" key={label} data-testid={`admin-order-overview-${String(label).toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}>
                <dt className="shrink-0 text-xs text-slate-400 sm:text-sm">{label}</dt>
                <dd className="min-w-0 break-words text-right text-xs font-medium text-slate-100 sm:text-sm">{value}</dd>
              </div>
            ))}

            <Button
              onClick={downloadFile}
              className="h-11 rounded-full bg-orange-500 px-6 text-white hover:bg-orange-600"
              data-testid="admin-order-download-button"
            >
              Download uploaded file
            </Button>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-slate-800 bg-slate-900/80">
          <CardHeader>
            <CardTitle className="text-xl font-bold text-white" data-testid="admin-order-actions-title">
              Manage Order
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-semibold text-slate-200" data-testid="admin-order-status-label">
                Update Status
              </label>
              <Select value={status} onValueChange={setStatus}>
                <SelectTrigger className="h-11 border-slate-700 bg-slate-950 text-slate-100" data-testid="admin-order-status-select">
                  <SelectValue placeholder="Select status" />
                </SelectTrigger>
                <SelectContent>
                  {ORDER_STATUSES.map((item) => (
                    <SelectItem value={item} key={item} data-testid={`admin-order-status-option-${item.toLowerCase()}`}>
                      {item}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-semibold text-slate-200" htmlFor="quoted-price" data-testid="admin-order-quoted-price-label">
                Quoted Price (QAR)
              </label>
              <Input
                id="quoted-price"
                type="number"
                min={0}
                value={quotedPriceQAR}
                onChange={(event) => setQuotedPriceQAR(event.target.value)}
                className="h-11 border-slate-700 bg-slate-950 text-slate-100"
                data-testid="admin-order-quoted-price-input"
              />
            </div>

            <div className="space-y-2">
              <label className="text-sm font-semibold text-slate-200" htmlFor="internal-notes" data-testid="admin-order-internal-notes-label">
                Internal Notes
              </label>
              <Textarea
                id="internal-notes"
                value={internalNotes}
                onChange={(event) => setInternalNotes(event.target.value)}
                className="min-h-[130px] border-slate-700 bg-slate-950 text-slate-100"
                data-testid="admin-order-internal-notes-input"
              />
            </div>

            <Button
              onClick={save}
              disabled={saving}
              className="h-11 w-full rounded-full bg-orange-500 text-white hover:bg-orange-600"
              data-testid="admin-order-save-button"
            >
              {saving ? "Saving..." : "Save updates"}
            </Button>
          </CardContent>
        </Card>
      </main>
    </div>
  );
};
