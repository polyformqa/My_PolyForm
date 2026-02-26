import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { AdminInventoryPanel } from "@/components/features/AdminInventoryPanel";
import { AdminOrderFilters } from "@/components/features/AdminOrderFilters";
import { AdminOrdersTable } from "@/components/features/AdminOrdersTable";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { api } from "@/lib/api";

const defaultFilters = {
  status: "",
  material: "",
  fromDate: "",
  toDate: "",
  search: "",
};

export const AdminDashboardPage = () => {
  const navigate = useNavigate();
  const [filters, setFilters] = useState(defaultFilters);
  const [orders, setOrders] = useState([]);
  const [inventory, setInventory] = useState({ materials: [], colors: [] });
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);

  const loadOrders = async (nextPage = page, nextFilters = filters) => {
    try {
      setLoading(true);
      const response = await api.listOrders({ ...nextFilters, page: nextPage, limit: 20 });
      setOrders(response.items || []);
      setTotal(response.total || 0);
      setPage(nextPage);
    } catch (error) {
      if (error?.response?.status === 401 || error?.response?.status === 403) {
        localStorage.removeItem("polyform_admin_token");
        navigate("/admin/login");
      }
      toast.error(error?.response?.data?.detail || "Failed to load orders");
    } finally {
      setLoading(false);
    }
  };

  const loadInventory = async () => {
    try {
      const data = await api.getAdminInventory();
      setInventory(data);
    } catch {
      toast.error("Failed to load inventory");
    }
  };

  useEffect(() => {
    loadOrders(1, defaultFilters);
    loadInventory();
  }, []);

  const handleExport = async () => {
    try {
      const blob = await api.exportOrdersCsv(filters);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "polyform-orders.csv";
      a.click();
      window.URL.revokeObjectURL(url);
      toast.success("CSV downloaded");
    } catch {
      toast.error("Export failed");
    }
  };

  const logout = () => {
    localStorage.removeItem("polyform_admin_token");
    localStorage.removeItem("polyform_admin_refresh");
    localStorage.removeItem("polyform_admin_email");
    navigate("/admin/login");
  };

  const pagesCount = Math.max(1, Math.ceil(total / 20));

  return (
    <div className="admin-grid-bg min-h-screen text-slate-100" data-testid="admin-dashboard-page">
      <header className="border-b border-slate-800 bg-slate-950/90" data-testid="admin-dashboard-header">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6 lg:px-8">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-orange-400" data-testid="admin-dashboard-kicker">
              POLYFORM ADMIN
            </p>
            <h1 className="text-2xl font-extrabold" data-testid="admin-dashboard-title">
              Orders Dashboard
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <p className="text-sm text-slate-300" data-testid="admin-dashboard-user-email">
              {localStorage.getItem("polyform_admin_email") || "Admin"}
            </p>
            <Button
              variant="outline"
              className="h-10 rounded-full border-slate-700 bg-slate-900 text-slate-100"
              onClick={logout}
              data-testid="admin-logout-button"
            >
              Logout
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-7xl gap-5 px-4 py-6 sm:px-6 lg:grid-cols-[1.6fr_0.9fr] lg:px-8" data-testid="admin-dashboard-content">
        <section className="space-y-4">
          <Card className="rounded-2xl border-slate-800 bg-slate-900/80">
            <CardContent className="p-4">
              <AdminOrderFilters
                filters={filters}
                onChange={(key, value) => setFilters((prev) => ({ ...prev, [key]: value }))}
                onApply={() => loadOrders(1, filters)}
                onReset={() => {
                  setFilters(defaultFilters);
                  loadOrders(1, defaultFilters);
                }}
                onExport={handleExport}
                loading={loading}
              />
            </CardContent>
          </Card>

          <Card className="rounded-2xl border-slate-800 bg-slate-900/80">
            <CardContent className="space-y-4 p-4">
              <div className="flex items-center justify-between" data-testid="admin-orders-meta">
                <p className="text-sm text-slate-400" data-testid="admin-orders-total-text">
                  Total orders: <span className="font-semibold text-white">{total}</span>
                </p>
                <p className="text-sm text-slate-400" data-testid="admin-orders-page-text">
                  Page {page} / {pagesCount}
                </p>
              </div>

              <AdminOrdersTable orders={orders} loading={loading} onOpenOrder={(id) => navigate(`/admin/orders/${id}`)} />

              <div className="flex items-center justify-end gap-2" data-testid="admin-pagination-controls">
                <Button
                  variant="outline"
                  className="h-10 rounded-full border-slate-700 bg-slate-950 text-slate-100"
                  disabled={page <= 1 || loading}
                  onClick={() => loadOrders(page - 1)}
                  data-testid="admin-pagination-prev"
                >
                  Prev
                </Button>
                <Button
                  variant="outline"
                  className="h-10 rounded-full border-slate-700 bg-slate-950 text-slate-100"
                  disabled={page >= pagesCount || loading}
                  onClick={() => loadOrders(page + 1)}
                  data-testid="admin-pagination-next"
                >
                  Next
                </Button>
              </div>
            </CardContent>
          </Card>
        </section>

        <aside>
          <AdminInventoryPanel
            inventory={inventory}
            onMaterialToggle={async (name, value) => {
              try {
                await api.toggleMaterial(name, value);
                await loadInventory();
                toast.success(`${name} updated`);
              } catch {
                toast.error("Material toggle failed");
              }
            }}
            onColorToggle={async (name, value) => {
              try {
                await api.toggleColor(name, value);
                await loadInventory();
                toast.success(`${name} updated`);
              } catch {
                toast.error("Color toggle failed");
              }
            }}
          />
        </aside>
      </main>
    </div>
  );
};
