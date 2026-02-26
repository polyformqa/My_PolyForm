import { Badge } from "@/components/ui/badge";

const statusClass = {
  NEW: "bg-blue-100 text-blue-700",
  REVIEWING: "bg-indigo-100 text-indigo-700",
  QUOTED: "bg-amber-100 text-amber-700",
  APPROVED: "bg-emerald-100 text-emerald-700",
  IN_PRINT: "bg-orange-100 text-orange-700",
  READY: "bg-teal-100 text-teal-700",
  DELIVERED: "bg-green-100 text-green-700",
  CANCELED: "bg-rose-100 text-rose-700",
};

export const StatusPill = ({ status }) => {
  return (
    <Badge
      className={`rounded-full border-0 px-3 py-1 text-xs font-semibold ${statusClass[status] || "bg-slate-100 text-slate-700"}`}
      data-testid={`order-status-${String(status).toLowerCase()}`}
    >
      {status}
    </Badge>
  );
};
