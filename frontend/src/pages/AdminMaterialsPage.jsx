import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { ChevronDown, ChevronRight, Plus, Save, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { api } from "@/lib/api";

const SettingsCard = ({ settings, onSave }) => {
  const [handlingFee, setHandlingFee] = useState(settings?.handlingFee || 15);
  const [shippingFee, setShippingFee] = useState(settings?.shippingFee || 0);
  const [marginMultiplier, setMarginMultiplier] = useState(settings?.marginMultiplier || 1.5);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (settings) {
      setHandlingFee(settings.handlingFee);
      setShippingFee(settings.shippingFee || 0);
      setMarginMultiplier(settings.marginMultiplier);
    }
  }, [settings]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSave({ 
        handlingFee: Number(handlingFee), 
        shippingFee: Number(shippingFee),
        marginMultiplier: Number(marginMultiplier) 
      });
      toast.success("Settings saved");
    } catch {
      toast.error("Failed to save settings");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className="rounded-2xl border-slate-800 bg-slate-900/80">
      <CardHeader className="pb-3">
        <CardTitle className="text-lg font-bold text-white" data-testid="settings-card-title">
          Global Pricing Settings
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="space-y-2">
            <label className="text-sm font-medium text-slate-300">Handling Fee (QAR)</label>
            <Input
              type="number"
              min={0}
              step={0.5}
              value={handlingFee}
              onChange={(e) => setHandlingFee(e.target.value)}
              className="h-10 border-slate-700 bg-slate-950 text-slate-100"
              data-testid="settings-handling-fee-input"
            />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium text-slate-300">Shipping Fee (QAR)</label>
            <Input
              type="number"
              min={0}
              step={0.5}
              value={shippingFee}
              onChange={(e) => setShippingFee(e.target.value)}
              className="h-10 border-slate-700 bg-slate-950 text-slate-100"
              data-testid="settings-shipping-fee-input"
            />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium text-slate-300">Margin Multiplier</label>
            <Input
              type="number"
              min={1}
              max={20}
              step={0.1}
              value={marginMultiplier}
              onChange={(e) => setMarginMultiplier(e.target.value)}
              className="h-10 border-slate-700 bg-slate-950 text-slate-100"
              data-testid="settings-margin-input"
            />
          </div>
        </div>
        <p className="text-xs text-slate-500">
          Formula: Handling Fee + Shipping Fee + Setup Fee + (Material Cost × Margin Multiplier)
        </p>
        <Button
          onClick={handleSave}
          disabled={saving}
          className="h-10 rounded-full bg-orange-500 px-6 text-white hover:bg-orange-600"
          data-testid="settings-save-button"
        >
          <Save className="mr-2 h-4 w-4" />
          {saving ? "Saving..." : "Save Settings"}
        </Button>
      </CardContent>
    </Card>
  );
};

const MaterialCard = ({ material, onUpdate, onDelete, onAddColor, onToggleColor, onRemoveColor }) => {
  const [expanded, setExpanded] = useState(false);
  const [editing, setEditing] = useState(false);
  const [pricePerKg, setPricePerKg] = useState(material.price_per_kg);
  const [setupFee, setSetupFee] = useState(material.setup_fee);
  const [density, setDensity] = useState(material.density);
  const [description, setDescription] = useState(material.description || "");
  const [bestFor, setBestFor] = useState(material.best_for || "");
  const [newColor, setNewColor] = useState("");
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    try {
      await onUpdate(material.name, {
        pricePerKg: Number(pricePerKg),
        setupFee: Number(setupFee),
        density: Number(density),
        description: description,
        bestFor: bestFor,
      });
      setEditing(false);
      toast.success(`${material.name} updated`);
    } catch {
      toast.error("Failed to update material");
    } finally {
      setSaving(false);
    }
  };

  const handleAddColor = async () => {
    if (!newColor.trim()) return;
    try {
      await onAddColor(material.name, newColor.trim());
      setNewColor("");
      toast.success(`Color added to ${material.name}`);
    } catch (err) {
      toast.error(err?.response?.data?.detail || "Failed to add color");
    }
  };

  return (
    <Card className="rounded-xl border-slate-700 bg-slate-900/60">
      <div
        className="flex cursor-pointer items-center justify-between p-4"
        onClick={() => setExpanded(!expanded)}
        data-testid={`material-card-${material.name.toLowerCase()}`}
      >
        <div className="flex items-center gap-3">
          {expanded ? <ChevronDown className="h-5 w-5 text-slate-400" /> : <ChevronRight className="h-5 w-5 text-slate-400" />}
          <div>
            <h3 className="font-semibold text-white">{material.name}</h3>
            <p className="text-sm text-slate-400">
              {material.price_per_kg} QAR/kg · Setup: {material.setup_fee} QAR · {material.colors?.length || 0} colors
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3" onClick={(e) => e.stopPropagation()}>
          <Switch
            checked={material.available}
            onCheckedChange={(val) => onUpdate(material.name, { available: val })}
            data-testid={`material-toggle-${material.name.toLowerCase()}`}
          />
          <Button
            variant="ghost"
            size="sm"
            className="h-8 w-8 p-0 text-red-400 hover:bg-red-500/20 hover:text-red-300"
            onClick={() => onDelete(material.name)}
            data-testid={`material-delete-${material.name.toLowerCase()}`}
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {expanded && (
        <CardContent className="border-t border-slate-800 pt-4">
          <div className="space-y-4">
            {/* Pricing Edit Section */}
            <div className="rounded-lg border border-slate-700 bg-slate-950 p-4">
              <h4 className="mb-3 text-sm font-semibold text-slate-300">Pricing & Properties</h4>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="space-y-1">
                  <label className="text-xs text-slate-400">Price/kg (QAR)</label>
                  <Input
                    type="number"
                    min={0}
                    step={5}
                    value={pricePerKg}
                    onChange={(e) => { setPricePerKg(e.target.value); setEditing(true); }}
                    className="h-9 border-slate-600 bg-slate-900 text-sm text-slate-100"
                    data-testid={`material-price-${material.name.toLowerCase()}`}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-slate-400">Setup Fee (QAR)</label>
                  <Input
                    type="number"
                    min={0}
                    step={5}
                    value={setupFee}
                    onChange={(e) => { setSetupFee(e.target.value); setEditing(true); }}
                    className="h-9 border-slate-600 bg-slate-900 text-sm text-slate-100"
                    data-testid={`material-setup-${material.name.toLowerCase()}`}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-slate-400">Density (g/cm³)</label>
                  <Input
                    type="number"
                    min={0.1}
                    max={10}
                    step={0.01}
                    value={density}
                    onChange={(e) => { setDensity(e.target.value); setEditing(true); }}
                    className="h-9 border-slate-600 bg-slate-900 text-sm text-slate-100"
                    data-testid={`material-density-${material.name.toLowerCase()}`}
                  />
                </div>
              </div>
              
              {/* Description Fields */}
              <div className="mt-4 space-y-3">
                <div className="space-y-1">
                  <label className="text-xs text-slate-400">Description (shown in quote form)</label>
                  <Input
                    type="text"
                    value={description}
                    onChange={(e) => { setDescription(e.target.value); setEditing(true); }}
                    placeholder="e.g., Best for prototypes and concept models..."
                    className="h-9 border-slate-600 bg-slate-900 text-sm text-slate-100"
                    data-testid={`material-description-${material.name.toLowerCase()}`}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-slate-400">Best For (shown in quote form)</label>
                  <Input
                    type="text"
                    value={bestFor}
                    onChange={(e) => { setBestFor(e.target.value); setEditing(true); }}
                    placeholder="e.g., Visual prototypes, display parts, fit checks"
                    className="h-9 border-slate-600 bg-slate-900 text-sm text-slate-100"
                    data-testid={`material-bestfor-${material.name.toLowerCase()}`}
                  />
                </div>
              </div>
              
              {editing && (
                <Button
                  onClick={handleSave}
                  disabled={saving}
                  className="mt-3 h-9 rounded-full bg-orange-500 px-4 text-sm text-white hover:bg-orange-600"
                  data-testid={`material-save-${material.name.toLowerCase()}`}
                >
                  {saving ? "Saving..." : "Save Changes"}
                </Button>
              )}
            </div>

            {/* Colors Section */}
            <div className="rounded-lg border border-slate-700 bg-slate-950 p-4">
              <h4 className="mb-3 text-sm font-semibold text-slate-300">Available Colors</h4>
              <div className="flex flex-wrap gap-2">
                {material.colors?.map((color) => (
                  <div
                    key={color.name}
                    className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm ${
                      color.available
                        ? "border-slate-600 bg-slate-800 text-slate-200"
                        : "border-slate-700 bg-slate-900 text-slate-500 line-through"
                    }`}
                    data-testid={`color-chip-${material.name.toLowerCase()}-${color.name.toLowerCase().replace(/\s+/g, "-")}`}
                  >
                    <span>{color.name}</span>
                    <button
                      onClick={() => onToggleColor(material.name, color.name, !color.available)}
                      className={`h-4 w-4 rounded-full ${color.available ? "bg-green-500" : "bg-slate-600"}`}
                      title={color.available ? "Disable" : "Enable"}
                    />
                    <button
                      onClick={() => onRemoveColor(material.name, color.name)}
                      className="text-slate-500 hover:text-red-400"
                      title="Remove color"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
              <div className="mt-3 flex gap-2">
                <Input
                  type="text"
                  placeholder="Add new color..."
                  value={newColor}
                  onChange={(e) => setNewColor(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleAddColor()}
                  className="h-9 flex-1 border-slate-600 bg-slate-900 text-sm text-slate-100"
                  data-testid={`add-color-input-${material.name.toLowerCase()}`}
                />
                <Button
                  onClick={handleAddColor}
                  className="h-9 rounded-full bg-slate-700 px-4 text-sm text-white hover:bg-slate-600"
                  data-testid={`add-color-button-${material.name.toLowerCase()}`}
                >
                  <Plus className="mr-1 h-4 w-4" /> Add
                </Button>
              </div>
            </div>
          </div>
        </CardContent>
      )}
    </Card>
  );
};

const AddMaterialForm = ({ onAdd, onCancel }) => {
  const [name, setName] = useState("");
  const [pricePerKg, setPricePerKg] = useState(100);
  const [setupFee, setSetupFee] = useState(15);
  const [density, setDensity] = useState(1.2);
  const [colors, setColors] = useState("");
  const [description, setDescription] = useState("");
  const [bestFor, setBestFor] = useState("");
  const [saving, setSaving] = useState(false);

  const handleSubmit = async () => {
    if (!name.trim()) {
      toast.error("Material name is required");
      return;
    }
    setSaving(true);
    try {
      const colorList = colors.split(",").map((c) => c.trim()).filter(Boolean);
      await onAdd({
        name: name.trim(),
        pricePerKg: Number(pricePerKg),
        setupFee: Number(setupFee),
        density: Number(density),
        colors: colorList,
        description: description,
        bestFor: bestFor,
      });
      toast.success(`Material "${name}" created`);
    } catch (err) {
      toast.error(err?.response?.data?.detail || "Failed to create material");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className="rounded-xl border-orange-500/50 bg-slate-900/80">
      <CardHeader className="pb-3">
        <CardTitle className="text-lg font-bold text-white">Add New Material</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <label className="text-sm font-medium text-slate-300">Material Name</label>
            <Input
              type="text"
              placeholder="e.g., PETG"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="h-10 border-slate-700 bg-slate-950 text-slate-100"
              data-testid="new-material-name-input"
            />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium text-slate-300">Density (g/cm³)</label>
            <Input
              type="number"
              min={0.1}
              max={10}
              step={0.01}
              value={density}
              onChange={(e) => setDensity(e.target.value)}
              className="h-10 border-slate-700 bg-slate-950 text-slate-100"
              data-testid="new-material-density-input"
            />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <label className="text-sm font-medium text-slate-300">Price per kg (QAR)</label>
            <Input
              type="number"
              min={0}
              step={5}
              value={pricePerKg}
              onChange={(e) => setPricePerKg(e.target.value)}
              className="h-10 border-slate-700 bg-slate-950 text-slate-100"
              data-testid="new-material-price-input"
            />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium text-slate-300">Setup Fee (QAR)</label>
            <Input
              type="number"
              min={0}
              step={5}
              value={setupFee}
              onChange={(e) => setSetupFee(e.target.value)}
              className="h-10 border-slate-700 bg-slate-950 text-slate-100"
              data-testid="new-material-setup-input"
            />
          </div>
        </div>
        <div className="space-y-2">
          <label className="text-sm font-medium text-slate-300">Description (shown in quote form)</label>
          <Input
            type="text"
            placeholder="e.g., Best for prototypes and concept models..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="h-10 border-slate-700 bg-slate-950 text-slate-100"
            data-testid="new-material-description-input"
          />
        </div>
        <div className="space-y-2">
          <label className="text-sm font-medium text-slate-300">Best For (shown in quote form)</label>
          <Input
            type="text"
            placeholder="e.g., Visual prototypes, display parts, fit checks"
            value={bestFor}
            onChange={(e) => setBestFor(e.target.value)}
            className="h-10 border-slate-700 bg-slate-950 text-slate-100"
            data-testid="new-material-bestfor-input"
          />
        </div>
        <div className="space-y-2">
          <label className="text-sm font-medium text-slate-300">Colors (comma-separated)</label>
          <Input
            type="text"
            placeholder="e.g., White, Black, Clear"
            value={colors}
            onChange={(e) => setColors(e.target.value)}
            className="h-10 border-slate-700 bg-slate-950 text-slate-100"
            data-testid="new-material-colors-input"
          />
        </div>
        <div className="flex gap-3">
          <Button
            onClick={handleSubmit}
            disabled={saving}
            className="h-10 rounded-full bg-orange-500 px-6 text-white hover:bg-orange-600"
            data-testid="new-material-submit-button"
          >
            {saving ? "Creating..." : "Create Material"}
          </Button>
          <Button
            onClick={onCancel}
            variant="outline"
            className="h-10 rounded-full border-slate-700 bg-slate-900 text-slate-100"
            data-testid="new-material-cancel-button"
          >
            Cancel
          </Button>
        </div>
      </CardContent>
    </Card>
  );
};

export const AdminMaterialsPage = () => {
  const navigate = useNavigate();
  const [materials, setMaterials] = useState([]);
  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showAddForm, setShowAddForm] = useState(false);

  const loadData = async () => {
    try {
      setLoading(true);
      const [inventoryRes, settingsRes] = await Promise.all([
        api.getAdminInventory(),
        api.getSettings(),
      ]);
      setMaterials(inventoryRes.materials || []);
      setSettings(settingsRes);
    } catch (err) {
      if (err?.response?.status === 401 || err?.response?.status === 403) {
        localStorage.removeItem("polyform_admin_token");
        navigate("/admin/login");
      }
      toast.error("Failed to load data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleUpdateSettings = async (payload) => {
    await api.updateSettings(payload);
    await loadData();
  };

  const handleUpdateMaterial = async (materialName, payload) => {
    await api.updateMaterial(materialName, payload);
    await loadData();
  };

  const handleDeleteMaterial = async (materialName) => {
    if (!window.confirm(`Delete material "${materialName}"? This cannot be undone.`)) return;
    try {
      await api.deleteMaterial(materialName);
      toast.success(`Material "${materialName}" deleted`);
      await loadData();
    } catch {
      toast.error("Failed to delete material");
    }
  };

  const handleCreateMaterial = async (payload) => {
    await api.createMaterial(payload);
    setShowAddForm(false);
    await loadData();
  };

  const handleAddColor = async (materialName, colorName) => {
    await api.addColorToMaterial(materialName, colorName);
    await loadData();
  };

  const handleToggleColor = async (materialName, colorName, available) => {
    await api.toggleMaterialColor(materialName, colorName, available);
    await loadData();
  };

  const handleRemoveColor = async (materialName, colorName) => {
    try {
      await api.removeColorFromMaterial(materialName, colorName);
      toast.success(`Color removed from ${materialName}`);
      await loadData();
    } catch {
      toast.error("Failed to remove color");
    }
  };

  const logout = () => {
    localStorage.removeItem("polyform_admin_token");
    localStorage.removeItem("polyform_admin_refresh");
    localStorage.removeItem("polyform_admin_email");
    navigate("/admin/login");
  };

  if (loading) {
    return (
      <div className="admin-grid-bg flex min-h-screen items-center justify-center text-slate-200">
        Loading...
      </div>
    );
  }

  return (
    <div className="admin-grid-bg min-h-screen text-slate-100" data-testid="admin-materials-page">
      <header className="border-b border-slate-800 bg-slate-950/90">
        <div className="mx-auto max-w-5xl px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-orange-400">
                POLYFORM ADMIN
              </p>
              <h1 className="text-xl font-extrabold sm:text-2xl" data-testid="admin-materials-title">
                Materials & Pricing
              </h1>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                className="h-9 rounded-full border-slate-700 bg-slate-900 px-3 text-sm text-slate-100 sm:h-10 sm:px-4"
                onClick={() => navigate("/admin")}
                data-testid="back-to-dashboard-button"
              >
                <span className="hidden sm:inline">Back to Orders</span>
                <span className="sm:hidden">Orders</span>
              </Button>
              <Button
                variant="outline"
                className="h-9 rounded-full border-slate-700 bg-slate-900 px-3 text-sm text-slate-100 sm:h-10 sm:px-4"
                onClick={logout}
                data-testid="admin-logout-button"
              >
                Logout
              </Button>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        {/* Global Settings */}
        <SettingsCard settings={settings} onSave={handleUpdateSettings} />

        {/* Materials List */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-white">Materials</h2>
            {!showAddForm && (
              <Button
                onClick={() => setShowAddForm(true)}
                className="h-10 rounded-full bg-orange-500 px-4 text-white hover:bg-orange-600"
                data-testid="add-material-button"
              >
                <Plus className="mr-2 h-4 w-4" /> Add Material
              </Button>
            )}
          </div>

          {showAddForm && (
            <AddMaterialForm onAdd={handleCreateMaterial} onCancel={() => setShowAddForm(false)} />
          )}

          <div className="space-y-3">
            {materials.map((mat) => (
              <MaterialCard
                key={mat.name}
                material={mat}
                onUpdate={handleUpdateMaterial}
                onDelete={handleDeleteMaterial}
                onAddColor={handleAddColor}
                onToggleColor={handleToggleColor}
                onRemoveColor={handleRemoveColor}
              />
            ))}
          </div>
        </div>
      </main>
    </div>
  );
};
