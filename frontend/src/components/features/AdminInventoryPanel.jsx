import { Switch } from "@/components/ui/switch";

const ToggleRow = ({ label, enabled, onToggle, testId }) => (
  <div className="flex items-center justify-between rounded-xl border border-slate-700 bg-slate-950 p-3" data-testid={`${testId}-row`}>
    <p className="text-sm font-medium text-slate-200" data-testid={`${testId}-label`}>
      {label}
    </p>
    <Switch checked={enabled} onCheckedChange={onToggle} data-testid={`${testId}-switch`} />
  </div>
);

export const AdminInventoryPanel = ({ inventory, onMaterialToggle, onColorToggle }) => {
  return (
    <div className="space-y-5 rounded-2xl border border-slate-800 bg-slate-900/80 p-4" data-testid="admin-inventory-panel">
      <div>
        <h3 className="text-sm font-bold uppercase tracking-[0.16em] text-slate-300" data-testid="admin-inventory-materials-title">
          Materials availability
        </h3>
        <div className="mt-3 space-y-2">
          {inventory.materials?.map((item) => (
            <ToggleRow
              key={item.name}
              label={item.name}
              enabled={item.available}
              onToggle={(value) => onMaterialToggle(item.name, value)}
              testId={`admin-material-toggle-${item.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}
            />
          ))}
        </div>
      </div>

      <div>
        <h3 className="text-sm font-bold uppercase tracking-[0.16em] text-slate-300" data-testid="admin-inventory-colors-title">
          Colors availability
        </h3>
        <div className="mt-3 space-y-2">
          {inventory.colors?.map((item) => (
            <ToggleRow
              key={item.name}
              label={item.name}
              enabled={item.available}
              onToggle={(value) => onColorToggle(item.name, value)}
              testId={`admin-color-toggle-${item.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}
            />
          ))}
        </div>
      </div>
    </div>
  );
};
