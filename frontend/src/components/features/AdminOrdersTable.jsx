import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { StatusPill } from "@/components/features/StatusPill";
import { ChevronRight } from "lucide-react";

const dateText = (iso) => {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString();
};

const OrderCard = ({ order, onOpenOrder }) => (
  <div
    className="rounded-xl border border-slate-800 bg-slate-950 p-4 active:bg-slate-900"
    onClick={() => onOpenOrder(order.id)}
    data-testid={`admin-order-card-${order.id}`}
  >
    <div className="flex items-start justify-between">
      <div className="space-y-1">
        <p className="text-sm font-bold text-white" data-testid={`admin-order-short-code-${order.id}`}>
          {order.orderShortCode}
        </p>
        <p className="text-xs text-slate-400" data-testid={`admin-order-created-${order.id}`}>
          {dateText(order.createdAt)}
        </p>
      </div>
      <StatusPill status={order.status} />
    </div>
    <div className="mt-3 flex items-center justify-between">
      <div className="flex gap-4 text-xs text-slate-400">
        <span data-testid={`admin-order-material-${order.id}`}>{order.material}</span>
        <span data-testid={`admin-order-quantity-${order.id}`}>Qty: {order.quantity}</span>
        {order.estimatedPriceQAR ? (
          <span className="font-semibold text-orange-400" data-testid={`admin-order-estimate-${order.id}`}>
            {order.estimatedPriceQAR.toFixed(2)} QAR
          </span>
        ) : null}
      </div>
      <ChevronRight className="h-4 w-4 text-slate-500" />
    </div>
  </div>
);

export const AdminOrdersTable = ({ orders, onOpenOrder, loading }) => {
  if (loading) {
    return (
      <div className="rounded-2xl border border-slate-800 bg-slate-950 p-6 text-sm text-slate-300" data-testid="admin-orders-loading">
        Loading orders...
      </div>
    );
  }

  if (!orders.length) {
    return (
      <div className="rounded-2xl border border-slate-800 bg-slate-950 p-6 text-sm text-slate-300" data-testid="admin-orders-empty">
        No orders found for the selected filters.
      </div>
    );
  }

  return (
    <>
      {/* Mobile card layout */}
      <div className="space-y-3 md:hidden" data-testid="admin-orders-mobile-list">
        {orders.map((order) => (
          <OrderCard key={order.id} order={order} onOpenOrder={onOpenOrder} />
        ))}
      </div>

      {/* Desktop table layout */}
      <div className="hidden overflow-hidden rounded-2xl border border-slate-800 bg-slate-950 md:block" data-testid="admin-orders-table-wrapper">
        <Table>
          <TableHeader>
            <TableRow className="border-slate-800 hover:bg-slate-950">
              <TableHead className="text-slate-400">Order</TableHead>
              <TableHead className="text-slate-400">Status</TableHead>
              <TableHead className="text-slate-400">Material</TableHead>
              <TableHead className="text-slate-400">Qty</TableHead>
              <TableHead className="text-slate-400">Estimate</TableHead>
              <TableHead className="text-slate-400">Customer</TableHead>
              <TableHead className="text-slate-400">Created</TableHead>
              <TableHead className="text-slate-400">Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {orders.map((order) => (
              <TableRow className="border-slate-800 text-slate-200 hover:bg-slate-900" key={order.id} data-testid={`admin-order-row-${order.id}`}>
                <TableCell className="font-semibold" data-testid={`admin-order-short-code-${order.id}`}>
                  {order.orderShortCode}
                </TableCell>
                <TableCell data-testid={`admin-order-status-${order.id}`}>
                  <StatusPill status={order.status} />
                </TableCell>
                <TableCell data-testid={`admin-order-material-${order.id}`}>{order.material}</TableCell>
                <TableCell data-testid={`admin-order-quantity-${order.id}`}>{order.quantity}</TableCell>
                <TableCell className="font-semibold text-orange-400" data-testid={`admin-order-estimate-${order.id}`}>
                  {order.estimatedPriceQAR ? `${order.estimatedPriceQAR.toFixed(2)} QAR` : "—"}
                </TableCell>
                <TableCell className="max-w-[220px] truncate" data-testid={`admin-order-email-${order.id}`}>
                  {order.customerEmail}
                </TableCell>
                <TableCell data-testid={`admin-order-created-${order.id}`}>{dateText(order.createdAt)}</TableCell>
                <TableCell>
                  <Button
                    size="sm"
                    className="h-9 rounded-full bg-orange-500 px-4 text-white hover:bg-orange-600"
                    onClick={() => onOpenOrder(order.id)}
                    data-testid={`admin-open-order-button-${order.id}`}
                  >
                    Open
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </>
  );
};
