import { useEffect, useMemo, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2, ChevronDown, ChevronRight, Upload } from "lucide-react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { toast } from "sonner";
import { FileUploadZone } from "@/components/features/FileUploadZone";
import { ModelViewer3D } from "@/components/features/ModelViewer3D";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api";
import { INFILL_OPTIONS } from "@/lib/constants";
import { cn } from "@/lib/utils";

const quoteSchema = z.object({
  quantity: z.coerce.number().int().min(1),
  material: z.string().min(1),
  infillPercent: z.coerce.number().refine((value) => [20, 50, 100].includes(value), "Invalid infill"),
  color: z.string().min(1),
  customerEmail: z.string().email().optional().or(z.literal("")),
  customerWhatsapp: z.string().min(7, "Please enter a valid phone number"),
  notes: z.string().optional(),
  website: z.string().optional(),
});

const maxUploadBytes = 100 * 1024 * 1024;
const INFILL_BASE_SOLID_RATIO = 0.22;

const fallbackDescriptions = {
  PLA: { description: "Our most popular. Smooth, detailed — perfect for toys, models, and everyday items.", bestFor: "Toys, display models, creative pieces" },
  ASA: { description: "Built for the outdoors. Won't fade or weaken in the sun.", bestFor: "Outdoor parts, automotive" },
  TPU: { description: "Rubbery and flexible. Bends without breaking.", bestFor: "Phone cases, grips, gaskets" },
  PC: { description: "Serious strength. Handles heat and heavy use.", bestFor: "Engine bay parts, tooling" },
  "PA12-CF": { description: "Carbon fiber reinforced. Lightest and strongest option.", bestFor: "High-performance, structural parts" },
  "PPS-CF": { description: "Extreme heat and chemical resistance. Our toughest material.", bestFor: "Under-the-hood, industrial applications" },
};

const materialOrder = ["PLA", "ASA", "PC", "TPU", "PA12-CF", "PPS-CF"];

const defaultMaterialConfig = {
  PLA: { density: 1.24, rate: 80, setup: 15 },
  ASA: { density: 1.07, rate: 110, setup: 15 },
  TPU: { density: 1.21, rate: 150, setup: 20 },
  PC: { density: 1.2, rate: 160, setup: 20 },
  "PA12-CF": { density: 1.4, rate: 250, setup: 30 },
};

const round2 = (v) => Math.round(v * 100) / 100;

const getColorStyle = (name) => {
  const map = { Black: "#111", White: "#f8f8f8", Red: "#dc2626", Blue: "#2563eb", Green: "#16a34a", Yellow: "#eab308", Orange: "#f97316", Gray: "#6b7280", Silver: "#C0C0C0", Gold: "#DAA520", Navy: "#1e3a5f", Purple: "#9333ea", Beige: "#d4b895", Clear: "rgba(200,220,240,0.4)", Pink: "#ec4899" };
  const hex = map[name];
  return hex ? { style: { backgroundColor: hex }, className: "" } : { style: {}, className: "bg-slate-200" };
};

const estimateFromVolume = ({ volumeCm3, material, infillPercent, quantity, materialConfig }) => {
  if (!volumeCm3) return null;
  const config = materialConfig[material] || defaultMaterialConfig[material] || { density: 1.2, rate: 120, setup: 40 };
  const safeQuantity = Math.max(1, Number(quantity) || 1);
  const safeInfill = Math.max(0, Math.min(100, Number(infillPercent) || 20)) / 100;
  const effectiveSolidRatio = Math.min(1, INFILL_BASE_SOLID_RATIO + (1 - INFILL_BASE_SOLID_RATIO) * safeInfill);
  const estimatedWeightG = volumeCm3 * config.density * effectiveSolidRatio * safeQuantity;
  const materialCostQAR = (estimatedWeightG / 1000) * config.rate;
  const handlingFeeQAR = config.handlingFee ?? 15;
  const setupFeeQAR = config.setup;
  const marginMultiplier = config.marginMultiplier ?? 1.5;
  const materialCostWithMarginQAR = materialCostQAR * marginMultiplier;
  const estimatedPriceQAR = (handlingFeeQAR + setupFeeQAR) * safeQuantity + materialCostWithMarginQAR;
  return {
    estimatedWeightG: Number(estimatedWeightG.toFixed(3)),
    materialCostQAR: Number(materialCostQAR.toFixed(2)),
    handlingFeeQAR: Number((handlingFeeQAR * safeQuantity).toFixed(2)),
    setupFeeQAR: Number((setupFeeQAR * safeQuantity).toFixed(2)),
    estimatedPriceQAR: Number(estimatedPriceQAR.toFixed(2)),
  };
};

export const QuotePage = ({ embedded = false }) => {
  const [step, setStep] = useState(1);
  const [file, setFile] = useState(null);
  const [fileError, setFileError] = useState("");
  const [analyzing, setAnalyzing] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [analysis, setAnalysis] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [confirmation, setConfirmation] = useState(null);
  const [inventory, setInventory] = useState(null);
  const [materialConfig, setMaterialConfig] = useState(defaultMaterialConfig);
  const [showAdvanced, setShowAdvanced] = useState(false);

  const { register, setValue, watch, trigger, getValues, formState: { errors } } = useForm({
    resolver: zodResolver(quoteSchema),
    defaultValues: { quantity: 1, material: "PLA", infillPercent: 20, color: "Other/Not sure", customerEmail: "", customerWhatsapp: "", notes: "", website: "" },
  });

  const values = watch();

  useEffect(() => {
    const loadInventory = async () => {
      try {
        const data = await api.getInventory();
        setInventory(data);
        const config = {};
        for (const mat of data.materials || []) {
          config[mat.name] = { density: mat.density || 1.2, rate: mat.price_per_kg || 120, setup: mat.setup_fee || 15 };
        }
        try {
          const settings = await api.getPublicSettings();
          for (const key of Object.keys(config)) {
            config[key].handlingFee = settings.handlingFee ?? 15;
            config[key].marginMultiplier = settings.marginMultiplier ?? 1.5;
          }
        } catch {}
        if (Object.keys(config).length > 0) setMaterialConfig(config);
        // Smart default: select first available material and color
        const firstMat = (data.materials || []).sort((a, b) => (materialOrder.indexOf(a.name) === -1 ? 99 : materialOrder.indexOf(a.name)) - (materialOrder.indexOf(b.name) === -1 ? 99 : materialOrder.indexOf(b.name))).find((m) => m.available);
        if (firstMat) {
          setValue("material", firstMat.name);
          const firstColor = (firstMat.colors || []).find((c) => c.available);
          if (firstColor) setValue("color", firstColor.name);
        }
      } catch {}
    };
    loadInventory();
  }, [setValue]);

  const sortedMaterials = useMemo(() => {
    if (!inventory?.materials) return [];
    return [...inventory.materials].sort((a, b) => (materialOrder.indexOf(a.name) === -1 ? 99 : materialOrder.indexOf(a.name)) - (materialOrder.indexOf(b.name) === -1 ? 99 : materialOrder.indexOf(b.name)));
  }, [inventory]);

  const availableColors = useMemo(() => {
    const mat = sortedMaterials.find((m) => m.name === values.material);
    if (!mat?.colors?.length) return [{ name: "Other/Not sure", available: true }];
    const colors = mat.colors.filter((c) => c.available);
    return [...colors, { name: "Other/Not sure", available: true }];
  }, [sortedMaterials, values.material]);

  const liveEstimate = useMemo(() => estimateFromVolume({
    volumeCm3: analysis?.computedVolume, material: values.material, infillPercent: values.infillPercent, quantity: values.quantity, materialConfig,
  }), [analysis, values.material, values.infillPercent, values.quantity, materialConfig]);

  const analyzeFile = async (targetFile, payload) => {
    try {
      setAnalyzing(true);
      setUploadProgress(0);
      const formData = new FormData();
      formData.append("file", targetFile);
      formData.append("quantity", String(payload.quantity));
      formData.append("material", payload.material);
      formData.append("infillPercent", String(payload.infillPercent));
      const response = await api.analyzeModel(formData, (progressEvent) => {
        if (progressEvent.total) setUploadProgress(Math.round((progressEvent.loaded * 100) / progressEvent.total));
      });
      setAnalysis(response);
    } catch (error) {
      setAnalysis(null);
      if (error?.code === "ECONNABORTED" || error?.message?.includes("timeout")) {
        setFileError("Analysis timed out. The file may be too complex.");
      } else {
        setFileError(error?.response?.data?.detail || "Unable to analyze the uploaded model. Please try again.");
      }
    } finally {
      setAnalyzing(false);
      setUploadProgress(0);
    }
  };

  const onFileSelect = async (nextFile) => {
    setFileError("");
    if (!nextFile) return;
    const ext = nextFile.name.split(".").pop()?.toLowerCase() || "";
    if (!["stl", "3mf", "obj", "step", "stp"].includes(ext)) {
      setFileError("Please upload a .STL, .3MF, .OBJ, or .STEP file.");
      return;
    }
    if (nextFile.size > maxUploadBytes) {
      setFileError("File exceeds 100 MB limit.");
      setFile(null);
      return;
    }
    setFile(nextFile);
    await analyzeFile(nextFile, { quantity: values.quantity, material: values.material, infillPercent: values.infillPercent });
  };

  const goToStep2 = async () => {
    if (!file) { setFileError("Please upload a 3D file."); return; }
    const ext = file.name.split(".").pop()?.toLowerCase() || "";
    if (["stl", "3mf", "obj"].includes(ext) && !analysis?.computedVolume) {
      setFileError("Please wait for analysis to complete."); return;
    }
    const matValid = await trigger("material");
    const colorValid = await trigger("color");
    const qtyValid = await trigger("quantity");
    if (!matValid || !colorValid || !qtyValid) return;
    setStep(2);
    // Scroll to top of quote section
    document.getElementById("quote")?.scrollIntoView({ behavior: "smooth" });
  };

  const submit = async () => {
    const valid = await trigger();
    if (!valid || !file) { toast.error("Please complete all required fields."); return; }
    try {
      setSubmitting(true);
      const payload = getValues();
      const formData = new FormData();
      formData.append("file", file);
      formData.append("quantity", String(payload.quantity));
      formData.append("material", payload.material);
      formData.append("infillPercent", String(payload.infillPercent));
      formData.append("color", payload.color);
      formData.append("customerEmail", payload.customerEmail);
      formData.append("customerWhatsapp", "+974" + payload.customerWhatsapp.replace(/\s/g, ""));
      formData.append("notes", payload.notes || "");
      formData.append("website", payload.website || "");
      const response = await api.submitQuote(formData);
      setConfirmation(response);
      toast.success("Quote submitted!");
    } catch (error) {
      toast.error(error?.response?.data?.detail || "Failed to submit quote");
    } finally {
      setSubmitting(false);
    }
  };

  // ── Confirmation Screen ──
  if (confirmation) {
    return (
      <div className={embedded ? "w-full" : "min-h-screen bg-slate-50"} data-testid="quote-standalone-page">
        {!embedded && <SiteHeader />}
        <section id="quote" className="mx-auto max-w-2xl px-4 py-16 sm:px-6" data-testid="quote-confirmation-section">
          <Card className="rounded-3xl border-slate-200 shadow-sm overflow-hidden" data-testid="quote-confirmation-card">
            <div className="bg-emerald-50 px-8 py-10 text-center">
              <CheckCircle2 className="mx-auto h-14 w-14 text-emerald-500" />
              <h1 className="mt-4 text-2xl font-extrabold text-slate-900" data-testid="quote-confirmation-title">
                Quote Request Submitted
              </h1>
              <p className="mt-1 text-sm text-slate-600">Order ID: <span className="font-bold">{confirmation?.orderShortCode}</span></p>
            </div>
            <CardContent className="space-y-6 p-8">
              <div className="text-center">
                <p className="text-xs font-semibold uppercase tracking-widest text-slate-400">Estimated Price</p>
                <p className="mt-1 text-4xl font-extrabold text-[#F5A623]" data-testid="quote-confirmation-estimated-price">
                  {confirmation?.estimatedPriceQAR > 0 ? `${confirmation.estimatedPriceQAR.toFixed(2)} QAR` : "We'll review and send you a quote"}
                </p>
              </div>

              <div className="rounded-2xl bg-slate-50 p-5 text-center">
                <p className="text-sm text-slate-600">
                  We'll review your model and get back to you on <strong>WhatsApp</strong> with a confirmed quote. This usually takes less than 24 hours.
                </p>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
                <Button
                  variant="outline"
                  className="h-12 rounded-full px-8"
                  onClick={() => { setConfirmation(null); setStep(1); setFile(null); setAnalysis(null); }}
                  data-testid="quote-confirmation-new-request-button"
                >
                  Submit Another Quote
                </Button>
              </div>
            </CardContent>
          </Card>
        </section>
        {!embedded && <SiteFooter />}
      </div>
    );
  }

  // ── Main Quote Form ──
  const isLightColor = (name) => ["White", "Clear", "Beige", "Silver", "Yellow", "Gold", "Pink"].some((c) => name.toLowerCase() === c.toLowerCase());

  const mainContent = (
    <section id="quote" className="mx-auto max-w-3xl px-4 py-8 sm:px-6 lg:py-12" data-testid="quote-page">
      {/* Progress */}
      <div className="mb-6" data-testid="quote-progress-wrapper">
        <div className="flex items-center justify-between text-sm font-semibold text-slate-500 mb-2">
          <span className={step === 1 ? "text-[#F5A623]" : "text-slate-400"}>Step 1 — Configure</span>
          <span className={step === 2 ? "text-[#F5A623]" : "text-slate-400"}>Step 2 — Submit</span>
        </div>
        <Progress value={step === 1 ? 50 : 100} className="h-2 bg-slate-200" data-testid="quote-progress" />
      </div>

      <input type="text" className="hidden" tabIndex={-1} autoComplete="off" {...register("website")} data-testid="quote-bot-protection-field" />

      {step === 1 && (
        <div className="space-y-6" data-testid="quote-step-1">
          {/* Upload */}
          <Card className="rounded-2xl border-slate-200 shadow-sm" data-testid="quote-upload-card">
            <CardContent className="p-5 space-y-4">
              {!file ? (
                <FileUploadZone file={file} onFileSelect={onFileSelect} error={fileError} />
              ) : (
                <>
                  <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
                    <div className="flex items-center gap-2 truncate">
                      <Upload className="h-4 w-4 text-slate-400 shrink-0" />
                      <p className="text-sm font-semibold text-slate-800 truncate" data-testid="quote-uploaded-file-name">{file.name}</p>
                    </div>
                    <button type="button" className="shrink-0 text-xs font-semibold text-orange-600 hover:text-orange-700" onClick={() => { setFile(null); setAnalysis(null); setFileError(""); }} data-testid="quote-change-file-button">
                      Change
                    </button>
                  </div>
                  <ModelViewer3D file={file} selectedColor={values.color} />
                </>
              )}

              {analyzing && (
                <div className="space-y-2" data-testid="quote-model-analyzing-state">
                  <p className="text-sm font-medium text-slate-600">
                    {uploadProgress > 0 && uploadProgress < 100 ? `Uploading... ${uploadProgress}%` : "Analyzing model..."}
                  </p>
                  {uploadProgress > 0 && uploadProgress < 100 && <Progress value={uploadProgress} className="h-2" />}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Big Price Display */}
          {analysis?.computedVolume > 0 && liveEstimate ? (
            <div className="rounded-2xl bg-slate-900 p-6 text-center" data-testid="quote-price-display">
              <p className="text-xs font-semibold uppercase tracking-widest text-slate-400">Estimated Price</p>
              <p className="mt-1 text-4xl font-extrabold text-[#F5A623]" data-testid="quote-price-value">
                {liveEstimate.estimatedPriceQAR} QAR
              </p>
              <p className="mt-2 text-xs text-slate-500">
                {round2(analysis.computedDimensionsX)} × {round2(analysis.computedDimensionsY)} × {round2(analysis.computedDimensionsZ)} mm
                &nbsp;·&nbsp;{round2(analysis.computedVolume)} cm³
              </p>
            </div>
          ) : analysis && analysis.analysisSupported === false ? (
            <div className="rounded-2xl border border-blue-200 bg-blue-50 p-5 text-center" data-testid="quote-step-pending-review">
              <p className="text-sm font-semibold text-blue-800">File accepted — pricing pending review</p>
              <p className="mt-1 text-xs text-blue-600">STEP files require manual review. We'll provide a quote after you submit.</p>
            </div>
          ) : null}

          {/* Material */}
          <Card className="rounded-2xl border-slate-200 shadow-sm" data-testid="quote-material-card">
            <CardContent className="p-5 space-y-3">
              <h3 className="text-base font-bold text-slate-800">Material</h3>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3" data-testid="quote-material-grid">
                {sortedMaterials.map((item) => {
                  const selected = values.material === item.name;
                  const fallback = fallbackDescriptions[item.name];
                  const desc = item.description || fallback?.description || "";
                  return (
                    <button key={item.name} type="button" disabled={!item.available}
                      onClick={() => {
                        setValue("material", item.name, { shouldValidate: true });
                        const mat = sortedMaterials.find((m) => m.name === item.name);
                        const firstColor = (mat?.colors || []).find((c) => c.available);
                        if (firstColor) setValue("color", firstColor.name, { shouldValidate: true });
                      }}
                      className={cn(
                        "flex flex-col items-start rounded-xl border p-3 text-left transition-all",
                        selected ? "border-[#F5A623] bg-amber-50 ring-2 ring-amber-200" : "border-slate-200 bg-white hover:border-slate-300",
                        !item.available && "cursor-not-allowed opacity-50",
                      )}
                      data-testid={`quote-material-${item.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}
                    >
                      <div className="flex items-center gap-1.5">
                        <span className={cn("text-sm font-bold", selected ? "text-[#E09000]" : "text-slate-800")}>{item.name}</span>
                        {item.name === "PLA" && <span className="rounded-full bg-[#F5A623] px-1.5 py-0.5 text-[9px] font-bold leading-none text-white">Popular</span>}
                      </div>
                      {desc && <p className="mt-0.5 text-[11px] leading-tight text-slate-500">{desc}</p>}
                    </button>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          {/* Color */}
          <Card className="rounded-2xl border-slate-200 shadow-sm" data-testid="quote-color-card">
            <CardContent className="p-5 space-y-3">
              <h3 className="text-base font-bold text-slate-800">Color</h3>
              <div className="flex flex-wrap gap-2" data-testid="quote-color-grid">
                {availableColors.map((item) => {
                  const selected = values.color === item.name;
                  const isOther = item.name === "Other/Not sure";
                  const colorStyle = getColorStyle(item.name);
                  return (
                    <button key={item.name} type="button" disabled={!item.available}
                      onClick={() => setValue("color", item.name, { shouldValidate: true })}
                      className={cn(
                        "flex h-10 min-w-[90px] items-center justify-center rounded-full border px-3 text-xs font-semibold transition-all",
                        selected ? "ring-2 ring-[#F5A623] ring-offset-2" : "",
                        !isOther && colorStyle.className,
                        isOther && "bg-white border-slate-300 text-slate-600",
                        !isOther && (isLightColor(item.name) ? "text-slate-700" : "text-white"),
                        !item.available && "cursor-not-allowed opacity-45",
                      )}
                      style={isOther ? {} : colorStyle.style}
                      data-testid={`quote-color-${item.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}
                    >
                      {item.name}
                    </button>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          {/* Quantity */}
          <Card className="rounded-2xl border-slate-200 shadow-sm" data-testid="quote-quantity-card">
            <CardContent className="p-5">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-slate-800">Quantity</h3>
                <Input
                  type="number" min={1} className="h-10 w-24 text-center text-lg font-bold"
                  data-testid="quote-quantity-input" {...register("quantity")}
                />
              </div>
              {errors.quantity && <p className="mt-1 text-sm text-red-600">{errors.quantity.message}</p>}
            </CardContent>
          </Card>

          {/* Advanced Options (Print Strength) */}
          <button type="button" onClick={() => setShowAdvanced(!showAdvanced)}
            className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-50 transition-colors"
            data-testid="quote-advanced-toggle"
          >
            Advanced Options
            <ChevronDown className={cn("h-4 w-4 transition-transform", showAdvanced && "rotate-180")} />
          </button>

          {showAdvanced && (
            <Card className="rounded-2xl border-slate-200 shadow-sm" data-testid="quote-strength-card">
              <CardContent className="p-5 space-y-3">
                <div>
                  <h3 className="text-base font-bold text-slate-800">Print Strength</h3>
                  <p className="text-xs text-slate-500">Internal fill density — most parts do fine with Standard</p>
                </div>
                <div className="grid grid-cols-3 gap-2" data-testid="quote-infill-grid">
                  {INFILL_OPTIONS.map((option) => {
                    const selected = Number(values.infillPercent) === option.value;
                    return (
                      <button key={option.value} type="button"
                        onClick={() => setValue("infillPercent", option.value, { shouldValidate: true })}
                        className={cn(
                          "flex flex-col items-center rounded-xl border px-2 py-3 transition-colors",
                          selected ? "border-[#F5A623] bg-[#F5A623] text-white" : "border-slate-200 bg-white text-slate-800 hover:border-slate-300",
                        )}
                        data-testid={`quote-infill-${option.value}`}
                      >
                        <span className="text-sm font-bold">{option.label}</span>
                        <span className={cn("mt-0.5 text-[11px]", selected ? "text-white/80" : "text-slate-500")}>{option.description}</span>
                      </button>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Notes */}
          <Card className="rounded-2xl border-slate-200 shadow-sm" data-testid="quote-notes-card">
            <CardContent className="p-5 space-y-1.5">
              <label className="text-base font-bold text-slate-800" htmlFor="notes">
                Notes <span className="text-slate-400 text-sm font-normal">(optional)</span>
              </label>
              <Textarea id="notes" placeholder="Deadline, finishing, any special requirements..." data-testid="quote-notes-input" {...register("notes")} />
            </CardContent>
          </Card>

          {/* Continue Button — sticky on mobile */}
          <div className="sticky bottom-4 z-30 sm:static" data-testid="quote-step1-actions">
            <Button
              type="button"
              className="h-14 w-full rounded-2xl bg-slate-900 text-base font-bold text-white shadow-lg hover:bg-slate-800 sm:h-12 sm:rounded-full"
              onClick={goToStep2}
              disabled={analyzing || !file}
              data-testid="quote-continue-button"
            >
              Continue to Contact Details
              <ChevronRight className="ml-2 h-5 w-5" />
            </Button>
          </div>

          {analysis?.computedVolume > 0 && (
            <p className="text-center text-xs text-amber-700" data-testid="quote-estimate-disclaimer">
              This is an automated estimate. Final price may vary after our review.
            </p>
          )}
        </div>
      )}

      {step === 2 && (
        <div className="space-y-6" data-testid="quote-step-2">
          {/* Quick summary */}
          <div className="rounded-2xl bg-slate-900 p-5" data-testid="quote-step2-summary">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-slate-400">{file?.name}</p>
                <p className="text-sm font-semibold text-white">{values.material} · {values.color} · Qty {values.quantity}</p>
              </div>
              {liveEstimate?.estimatedPriceQAR > 0 ? (
                <p className="text-2xl font-extrabold text-[#F5A623]" data-testid="quote-step2-price">{liveEstimate.estimatedPriceQAR} QAR</p>
              ) : (
                <p className="text-sm font-semibold text-blue-400" data-testid="quote-step2-price">Price after review</p>
              )}
            </div>
            <button type="button" className="mt-2 text-xs font-semibold text-slate-400 hover:text-white" onClick={() => setStep(1)} data-testid="quote-back-to-step1">
              Edit configuration
            </button>
          </div>

          {/* Contact Info */}
          <Card className="rounded-2xl border-slate-200 shadow-sm" data-testid="quote-contact-card">
            <CardContent className="p-5 space-y-4">
              <h3 className="text-base font-bold text-slate-800">How can we reach you?</h3>

              <div className="space-y-1.5">
                <label className="text-sm font-bold text-slate-700" htmlFor="whatsapp">
                  WhatsApp Number <span className="text-red-500">*</span>
                </label>
                <div className="flex h-12 items-center overflow-hidden rounded-md border border-input">
                  <span className="flex h-full items-center bg-slate-100 px-3 text-sm font-semibold text-slate-600 select-none">+974</span>
                  <Input id="whatsapp" type="tel" className="h-full border-0 rounded-none focus-visible:ring-0" placeholder="XXXX XXXX" data-testid="quote-whatsapp-input" {...register("customerWhatsapp")} />
                </div>
                {errors.customerWhatsapp && <p className="text-sm text-red-600" data-testid="quote-whatsapp-error">{errors.customerWhatsapp.message}</p>}
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-bold text-slate-700" htmlFor="email">
                  Email <span className="text-slate-400 font-normal">(optional)</span>
                </label>
                <Input id="email" type="email" className="h-12" placeholder="you@example.com" data-testid="quote-email-input" {...register("customerEmail")} />
                {errors.customerEmail && <p className="text-sm text-red-600">{errors.customerEmail.message}</p>}
              </div>
            </CardContent>
          </Card>

          {/* Actions — sticky on mobile */}
          <div className="sticky bottom-4 z-30 space-y-2 sm:static" data-testid="quote-step2-actions">
            <Button
              type="button"
              className="h-14 w-full rounded-2xl bg-[#F5A623] text-base font-bold text-white shadow-lg hover:bg-[#E09000] sm:h-12 sm:rounded-full"
              onClick={submit}
              disabled={submitting || analyzing}
              data-testid="quote-submit-button"
            >
              {submitting ? "Submitting..." : "Request Quote"}
            </Button>
            <button
              type="button"
              className="w-full py-2 text-sm font-semibold text-slate-500 hover:text-slate-700"
              onClick={() => setStep(1)}
              data-testid="quote-step2-back-button"
            >
              Back to configuration
            </button>
          </div>
        </div>
      )}
    </section>
  );

  if (embedded) return <div className="w-full" data-testid="quote-embedded-wrapper">{mainContent}</div>;

  return (
    <div className="min-h-screen bg-slate-50" data-testid="quote-standalone-page">
      <SiteHeader />
      {mainContent}
      <SiteFooter />
    </div>
  );
};
