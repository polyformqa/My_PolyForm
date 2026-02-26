import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { MATERIALS, ORDER_STATUSES } from "@/lib/constants";

export const AdminOrderFilters = ({ filters, onChange, onApply, onReset, onExport, loading }) => {
  return (
    <div className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-700 bg-slate-900/80 p-4 sm:grid-cols-2 lg:grid-cols-6" data-testid="admin-order-filters">
      <Input
        value={filters.search}
        onChange={(event) => onChange("search", event.target.value)}
        className="h-11 border-slate-700 bg-slate-950 text-slate-100"
        placeholder="Search email / WhatsApp / order"
        data-testid="admin-filter-search-input"
      />

      <Select value={filters.status || "all"} onValueChange={(value) => onChange("status", value === "all" ? "" : value)}>
        <SelectTrigger className="h-11 border-slate-700 bg-slate-950 text-slate-100" data-testid="admin-filter-status-select">
          <SelectValue placeholder="Status" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all" data-testid="admin-filter-status-all">All statuses</SelectItem>
          {ORDER_STATUSES.map((status) => (
            <SelectItem value={status} key={status} data-testid={`admin-filter-status-${status.toLowerCase()}`}>
              {status}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Select value={filters.material || "all"} onValueChange={(value) => onChange("material", value === "all" ? "" : value)}>
        <SelectTrigger className="h-11 border-slate-700 bg-slate-950 text-slate-100" data-testid="admin-filter-material-select">
          <SelectValue placeholder="Material" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all" data-testid="admin-filter-material-all">All materials</SelectItem>
          {MATERIALS.map((material) => (
            <SelectItem value={material} key={material} data-testid={`admin-filter-material-${material.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}>
              {material}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Input
        type="date"
        value={filters.fromDate}
        onChange={(event) => onChange("fromDate", event.target.value)}
        className="h-11 border-slate-700 bg-slate-950 text-slate-100"
        data-testid="admin-filter-from-date"
      />

      <Input
        type="date"
        value={filters.toDate}
        onChange={(event) => onChange("toDate", event.target.value)}
        className="h-11 border-slate-700 bg-slate-950 text-slate-100"
        data-testid="admin-filter-to-date"
      />

      <div className="flex flex-wrap gap-2">
        <Button
          onClick={onApply}
          className="h-11 rounded-xl bg-orange-500 text-white hover:bg-orange-600"
          disabled={loading}
          data-testid="admin-filter-apply-button"
        >
          Apply
        </Button>
        <Button
          onClick={onReset}
          variant="outline"
          className="h-11 rounded-xl border-slate-700 bg-slate-950 text-slate-100"
          data-testid="admin-filter-reset-button"
        >
          Reset
        </Button>
        <Button
          onClick={onExport}
          variant="outline"
          className="h-11 rounded-xl border-slate-700 bg-slate-950 text-slate-100"
          data-testid="admin-export-csv-button"
        >
          Export CSV
        </Button>
      </div>
    </div>
  );
};
