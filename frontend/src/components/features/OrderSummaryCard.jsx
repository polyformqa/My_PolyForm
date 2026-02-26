import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const OrderSummaryCard = ({ values, fileName }) => {
  const rows = [
    { label: "Material", value: values.material || "—" },
    { label: "Color", value: values.color || "—" },
    { label: "Infill", value: values.infillPercent ? `${values.infillPercent}%` : "—" },
    { label: "Quantity", value: values.quantity || "—" },
    { label: "File", value: fileName || "Upload file" },
    { label: "Est. Weight", value: "— g" },
    { label: "Dimensions", value: "—" },
  ];

  return (
    <Card className="sticky top-24 rounded-3xl border-slate-800 bg-slate-950 text-slate-100 shadow-2xl" data-testid="quote-summary-card">
      <CardHeader>
        <CardTitle className="text-2xl font-extrabold tracking-[0.12em] uppercase text-white" data-testid="quote-summary-title">
          Order Summary
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {rows.map((row) => (
          <div
            key={row.label}
            className="flex items-center justify-between border-b border-slate-800 pb-3 text-sm"
            data-testid={`quote-summary-row-${row.label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}
          >
            <span className="text-slate-400">{row.label}</span>
            <span className="max-w-[160px] truncate text-right font-semibold text-white">{row.value}</span>
          </div>
        ))}
        <p className="pt-4 text-xs font-semibold uppercase tracking-[0.2em] text-orange-400" data-testid="quote-summary-footer-note">
          Estimated price only after file analysis
        </p>
      </CardContent>
    </Card>
  );
};
