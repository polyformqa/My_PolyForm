import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { StatusPill } from "@/components/features/StatusPill";

const dateText = (iso) => {
  if (!iso) return "—";
  return new Date(iso).toLocaleString();
};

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
    <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-950" data-testid="admin-orders-table-wrapper">
      <Table>
        <TableHeader>
          <TableRow className="border-slate-800 hover:bg-slate-950">
            <TableHead className="text-slate-400">Order</TableHead>
            <TableHead className="text-slate-400">Status</TableHead>
            <TableHead className="text-slate-400">Material</TableHead>
            <TableHead className="text-slate-400">Qty</TableHead>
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
  );
};
