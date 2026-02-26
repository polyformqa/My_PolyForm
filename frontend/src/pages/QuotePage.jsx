import { useEffect, useMemo, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2, ChevronLeft, ChevronRight, Info } from "lucide-react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { toast } from "sonner";
import { FileUploadZone } from "@/components/features/FileUploadZone";
import { ModelViewer3D } from "@/components/features/ModelViewer3D";
import { OrderSummaryCard } from "@/components/features/OrderSummaryCard";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
  customerWhatsapp: z.string().min(8, "Please enter a valid WhatsApp number"),
  notes: z.string().optional(),
  website: z.string().optional(),
});

const steps = ["Upload", "Quantity", "Material", "Strength", "Color", "Details", "Review"];
const maxUploadBytes = 100 * 1024 * 1024;
const INFILL_BASE_SOLID_RATIO = 0.22;

// Fallback material descriptions (used if backend doesn't provide them)
const fallbackDescriptions = {
  PLA: { description: "Easy to print, smooth finish. Great for visual models and concept testing.", bestFor: "Display models, prototypes, fit checks" },
  ASA: { description: "Similar to ABS but with better UV resistance. Good for outdoor use.", bestFor: "Outdoor parts, enclosures, automotive" },
  TPU: { description: "Elastic material with excellent impact resistance and grip.", bestFor: "Gaskets, seals, grips, bumpers" },
  PC: { description: "Engineering-grade plastic with excellent toughness and temperature resistance.", bestFor: "Functional parts, tooling, fixtures" },
  "PA12-CF": { description: "Lightweight yet extremely rigid. Premium option for demanding applications.", bestFor: "Brackets, robotics, load-bearing parts" },
};

// Order materials from most basic to most specialized
const materialOrder = ["PLA", "ASA", "PC", "TPU", "PA12-CF"];

// Default material config for local calculations (fallback)
const defaultMaterialConfig = {
  PLA: { density: 1.24, rate: 80, setup: 15 },
  ASA: { density: 1.07, rate: 100, setup: 15 },
  TPU: { density: 1.21, rate: 120, setup: 40 },
  PC: { density: 1.2, rate: 120, setup: 40 },
  "PA12-CF": { density: 1.1, rate: 120, setup: 40 },
};

// Known CSS classes for common colors
const colorClassMap = {
  White: "bg-white border-slate-300",
  Black: "bg-gray-900",
  Red: "bg-red-500",
  Blue: "bg-blue-500",
  Orange: "bg-[#F5A623]",
  Pink: "bg-pink-400",
  Green: "bg-green-500",
  Yellow: "bg-yellow-400",
  Gray: "bg-gray-500",
  Grey: "bg-gray-500",
  Clear: "bg-gradient-to-br from-white to-slate-200 border-slate-300",
  Purple: "bg-purple-500",
  Violet: "bg-violet-500",
  Brown: "bg-amber-700",
  Beige: "bg-amber-200",
  Navy: "bg-blue-900",
  Teal: "bg-teal-500",
  Cyan: "bg-cyan-500",
  Magenta: "bg-fuchsia-500",
  Gold: "bg-yellow-600",
  Silver: "bg-slate-400",
};

// Get color class or generate inline style for unknown colors
const getColorStyle = (colorName) => {
  if (!colorName) return { className: "bg-slate-200", style: {} };
  
  const normalized = colorName.trim();
  
  // Check known colors
  if (colorClassMap[normalized]) {
    return { className: colorClassMap[normalized], style: {} };
  }
  
  // Check case-insensitive
  const lowerName = normalized.toLowerCase();
  for (const [key, value] of Object.entries(colorClassMap)) {
    if (key.toLowerCase() === lowerName) {
      return { className: value, style: {} };
    }
  }
  
  // Generate a color from the string for unknown colors
  let hash = 0;
  for (let i = 0; i < normalized.length; i++) {
    hash = normalized.charCodeAt(i) + ((hash << 5) - hash);
  }
  const h = Math.abs(hash % 360);
  return { 
    className: "", 
    style: { backgroundColor: `hsl(${h}, 70%, 50%)` } 
  };
};

const round2 = (value) => Number(value || 0).toFixed(2);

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
  const [currentStep, setCurrentStep] = useState(1);
  const [file, setFile] = useState(null);
  const [fileError, setFileError] = useState("");
  const [analyzing, setAnalyzing] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [confirmation, setConfirmation] = useState(null);
  const [analysis, setAnalysis] = useState(null);
  const [inventory, setInventory] = useState({ materials: [] });
  const [materialConfig, setMaterialConfig] = useState(defaultMaterialConfig);

  const {
    register,
    setValue,
    watch,
    trigger,
    getValues,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(quoteSchema),
    defaultValues: {
      quantity: 1,
      material: "PLA",
      infillPercent: 20,
      color: "White",
      customerEmail: "",
      customerWhatsapp: "+974 ",
      notes: "",
      website: "",
    },
  });

  const values = watch();
  const progress = (currentStep / steps.length) * 100;

  // Sort materials according to our preferred order
  const sortedMaterials = useMemo(() => {
    const materials = inventory.materials || [];
    return [...materials].sort((a, b) => {
      const indexA = materialOrder.indexOf(a.name);
      const indexB = materialOrder.indexOf(b.name);
      if (indexA === -1 && indexB === -1) return a.name.localeCompare(b.name);
      if (indexA === -1) return 1;
      if (indexB === -1) return -1;
      return indexA - indexB;
    });
  }, [inventory.materials]);

  // Get colors for currently selected material
  const availableColors = useMemo(() => {
    const selectedMaterial = inventory.materials?.find((m) => m.name === values.material);
    if (!selectedMaterial?.colors) {
      return [{ name: "Other/Not sure", available: true }];
    }
    const colors = selectedMaterial.colors.filter((c) => c.available);
    // Always add "Other/Not sure" option
    if (!colors.find((c) => c.name === "Other/Not sure")) {
      colors.push({ name: "Other/Not sure", available: true });
    }
    return colors;
  }, [inventory.materials, values.material]);

  // Reset color when material changes if current color is not available
  useEffect(() => {
    const colorNames = availableColors.map((c) => c.name);
    // Force white if available and current selection is default/empty/invalid
    if (!values.color || values.color === "Other/Not sure" || !colorNames.includes(values.color)) {
      const preferredColor = colorNames.includes("White") ? "White" : availableColors[0]?.name || "Other/Not sure";
      if (preferredColor !== values.color) {
        setValue("color", preferredColor);
      }
    }
  }, [availableColors, values.color, setValue]);

  const liveEstimate = useMemo(
    () =>
      estimateFromVolume({
        volumeCm3: analysis?.computedVolume,
        material: values.material,
        infillPercent: values.infillPercent,
        quantity: values.quantity,
        materialConfig,
      }),
    [analysis?.computedVolume, values.material, values.infillPercent, values.quantity, materialConfig],
  );

  useEffect(() => {
    const loadInventory = async () => {
      try {
        const data = await api.getInventory();
        setInventory(data);
        
        // Build material config from inventory for accurate local calculations
        const config = {};
        for (const mat of data.materials || []) {
          config[mat.name] = {
            density: mat.density || 1.2,
            rate: mat.price_per_kg || 120,
            setup: mat.setup_fee || 15,
          };
        }

        // Fetch global pricing settings
        try {
          const settings = await api.getPublicSettings();
          for (const key of Object.keys(config)) {
            config[key].handlingFee = settings.handlingFee ?? 15;
            config[key].shippingFee = settings.shippingFee ?? 0;
            config[key].marginMultiplier = settings.marginMultiplier ?? 1.5;
          }
        } catch {}

        if (Object.keys(config).length > 0) {
          setMaterialConfig(config);
        }
      } catch {}
    };
    loadInventory();
  }, []);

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
        if (progressEvent.total) {
          setUploadProgress(Math.round((progressEvent.loaded * 100) / progressEvent.total));
        }
      });
      setAnalysis(response);
    } catch (error) {
      setAnalysis(null);
      if (error?.code === "ECONNABORTED" || error?.message?.includes("timeout")) {
        setFileError("Analysis timed out. The file may be too complex. Please try a simpler model.");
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
    setAnalysis(null);
    if (!nextFile) return;

    const ext = nextFile.name.split(".").pop()?.toLowerCase() || "";
    if (!["stl", "3mf", "obj", "step", "stp"].includes(ext)) {
      setFileError("Only STL, 3MF, OBJ, and STEP files are accepted.");
      setFile(null);
      return;
    }
    if (nextFile.size > maxUploadBytes) {
      setFileError("File exceeds 100MB limit.");
      setFile(null);
      return;
    }

    setFile(nextFile);
    await analyzeFile(nextFile, {
      quantity: values.quantity,
      material: values.material,
      infillPercent: values.infillPercent,
    });
  };

  const validateCurrentStep = async () => {
    if (currentStep === 1) {
      if (!file) {
        setFileError("Please upload a 3D file before continuing.");
        return false;
      }
      const ext = file.name.split(".").pop()?.toLowerCase() || "";
      const needsAnalysis = ["stl", "3mf", "obj"].includes(ext);
      if (needsAnalysis && !analysis?.computedVolume) {
        setFileError("Please wait until model analysis is complete.");
        return false;
      }
      return true;
    }
    if (currentStep === 2) return trigger("quantity");
    if (currentStep === 3) return trigger("material");
    if (currentStep === 4) return trigger("infillPercent");
    if (currentStep === 5) return trigger("color");
    if (currentStep === 6) return trigger("customerWhatsapp");
    return true;
  };

  const goNext = async () => {
    const isValid = await validateCurrentStep();
    if (!isValid) return;
    setCurrentStep((prev) => Math.min(prev + 1, steps.length));
  };

  const goBack = () => {
    setCurrentStep((prev) => Math.max(prev - 1, 1));
  };

  const submit = async () => {
    const valid = await trigger();
    if (!valid || !file) {
      toast.error("Please complete all required fields.");
      return;
    }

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
      formData.append("customerWhatsapp", payload.customerWhatsapp);
      formData.append("notes", payload.notes || "");
      formData.append("website", payload.website || "");

      const response = await api.submitQuote(formData);
      setConfirmation(response);
      toast.success("Quote submitted successfully");
    } catch (error) {
      const message = error?.response?.data?.detail || "Failed to submit quote";
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  const renderStepContent = () => {
    if (currentStep === 1) {
      return (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4" data-testid="quote-upload-step-content">
          <p className="text-sm font-semibold text-[#E09000]" data-testid="quote-upload-step-help-text">
            Upload your file above. Then click <strong>Next</strong> to continue with quantity, material, and other options below the viewer.
          </p>
        </div>
      );
    }

    if (currentStep === 2) {
      return (
        <div className="space-y-3">
          <label className="text-base font-bold text-slate-800" htmlFor="quantity" data-testid="quote-quantity-label">
            Quantity
          </label>
          <Input
            id="quantity"
            type="number"
            min={1}
            className="h-12 text-lg"
            data-testid="quote-quantity-input"
            {...register("quantity")}
          />
          {errors.quantity ? (
            <p className="text-sm text-red-600" data-testid="quote-quantity-error">
              {errors.quantity.message}
            </p>
          ) : null}
        </div>
      );
    }

    if (currentStep === 3) {
      return (
        <div className="space-y-4">
          <div>
            <h3 className="text-base font-bold text-slate-800">Select Material</h3>
            <p className="text-sm text-slate-500">Choose the material that best fits your needs</p>
          </div>
          <div className="grid grid-cols-1 gap-3" data-testid="quote-material-grid">
            {sortedMaterials.map((item) => {
              const selected = values.material === item.name;
              const fallback = fallbackDescriptions[item.name];
              const desc = item.description || fallback?.description || "";
              const bestFor = item.best_for || fallback?.bestFor || "";
              return (
                <button
                  key={item.name}
                  type="button"
                  disabled={!item.available}
                  onClick={() => {
                    setValue("material", item.name, { shouldValidate: true });
                  }}
                  className={cn(
                    "flex flex-col items-start rounded-xl border p-4 text-left transition-all",
                    selected ? "border-[#F5A623] bg-amber-50 ring-2 ring-amber-200" : "border-slate-200 bg-white hover:border-slate-300",
                    !item.available && "cursor-not-allowed bg-slate-100 opacity-60",
                  )}
                  data-testid={`quote-material-${item.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}
                >
                  <span className={cn("text-base font-bold", selected ? "text-[#E09000]" : "text-slate-800")}>
                    {item.name}
                  </span>
                  {desc && (
                    <p className="mt-1 text-xs text-slate-500">{desc}</p>
                  )}
                  {bestFor && (
                    <p className="mt-1.5 text-xs font-medium text-slate-400">
                      Best for: {bestFor}
                    </p>
                  )}
                  {!item.available && (
                    <p className="mt-1 text-xs font-semibold text-red-500">Currently unavailable</p>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      );
    }

    if (currentStep === 4) {
      return (
        <div className="space-y-4">
          <div>
            <h3 className="text-base font-bold text-slate-800">Print Strength</h3>
            <p className="text-sm text-slate-500">Choose the internal fill density of your part</p>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3" data-testid="quote-infill-grid">
            {INFILL_OPTIONS.map((option) => {
              const selected = Number(values.infillPercent) === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => {
                    setValue("infillPercent", option.value, { shouldValidate: true });
                  }}
                  className={cn(
                    "flex flex-col items-center justify-center rounded-xl border px-3 py-4 transition-colors",
                    selected ? "border-[#F5A623] bg-[#F5A623] text-white" : "border-slate-300 bg-white text-slate-800",
                  )}
                  data-testid={`quote-infill-${option.value}`}
                >
                  <span className="text-sm font-bold">{option.label}</span>
                  <span className={cn("mt-1 text-xs", selected ? "text-white/80" : "text-slate-500")}>{option.description}</span>
                </button>
              );
            })}
          </div>
        </div>
      );
    }

    if (currentStep === 5) {
      return (
        <div className="space-y-4">
          <div>
            <h3 className="text-base font-bold text-slate-800">Select Color</h3>
            <p className="text-sm text-slate-500">
              Colors available for <strong>{values.material}</strong>
            </p>
          </div>
          <div className="flex flex-wrap gap-3" data-testid="quote-color-grid">
            {availableColors.map((item) => {
              const selected = values.color === item.name;
              const isOther = item.name === "Other/Not sure";
              const colorStyle = getColorStyle(item.name);
              const isLightColor = ["White", "Clear", "Beige", "Silver", "Yellow", "Gold"].some(
                (c) => item.name.toLowerCase() === c.toLowerCase()
              );
              return (
                <button
                  key={item.name}
                  type="button"
                  disabled={!item.available}
                  onClick={() => setValue("color", item.name, { shouldValidate: true })}
                  className={cn(
                    "flex h-11 min-w-[100px] items-center justify-center rounded-full border px-4 text-xs font-semibold transition-all",
                    selected ? "ring-2 ring-[#F5A623] ring-offset-2" : "",
                    !isOther && colorStyle.className,
                    isOther && "bg-white border-slate-300 text-slate-600",
                    !isOther && (isLightColor ? "text-slate-700" : "text-white"),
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
          {availableColors.length === 1 && availableColors[0].name === "Other/Not sure" && (
            <p className="text-xs text-amber-600">
              This material has limited color options. Select "Other/Not sure" and specify in notes.
            </p>
          )}
        </div>
      );
    }

    if (currentStep === 6) {
      return (
        <div className="space-y-4">
          <div>
            <h3 className="text-base font-bold text-slate-800">Contact Details</h3>
            <p className="text-sm text-slate-500">We'll reach out to confirm your quotation</p>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-bold text-slate-700" htmlFor="whatsapp" data-testid="quote-whatsapp-label">
              WhatsApp Number <span className="text-red-500">*</span>
            </label>
            <Input id="whatsapp" type="tel" className="h-12" placeholder="+974 XXXX XXXX" data-testid="quote-whatsapp-input" {...register("customerWhatsapp")} />
            {errors.customerWhatsapp ? (
              <p className="text-sm text-red-600" data-testid="quote-whatsapp-error">
                {errors.customerWhatsapp.message}
              </p>
            ) : null}
          </div>

          <div className="space-y-2">
            <label className="text-sm font-bold text-slate-700" htmlFor="email" data-testid="quote-email-label">
              Email <span className="text-slate-400 font-normal">(optional)</span>
            </label>
            <Input id="email" type="email" className="h-12" placeholder="you@example.com" data-testid="quote-email-input" {...register("customerEmail")} />
            {errors.customerEmail ? (
              <p className="text-sm text-red-600" data-testid="quote-email-error">
                {errors.customerEmail.message}
              </p>
            ) : null}
          </div>

          <div className="space-y-2">
            <label className="text-sm font-bold text-slate-700" htmlFor="notes" data-testid="quote-notes-label">
              Notes <span className="text-slate-400 font-normal">(optional)</span>
            </label>
            <Textarea
              id="notes"
              placeholder="Deadline, intended use, finishing preference, and any additional details"
              data-testid="quote-notes-input"
              {...register("notes")}
            />
          </div>
        </div>
      );
    }

    return (
      <div className="space-y-4" data-testid="quote-review-step">
        <p className="text-sm text-slate-600">Review your request details before sending.</p>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <dl className="space-y-3 text-sm">
            {[
              ["File", file?.name || "—"],
              ["Quantity", values.quantity],
              ["Material", values.material],
              ["Print Strength", INFILL_OPTIONS.find((o) => o.value === Number(values.infillPercent))?.label || "—"],
              ["Color", values.color],
              ["Volume", analysis?.computedVolume ? `${round2(analysis.computedVolume)} cm³` : "—"],
              ["Estimated Price", liveEstimate?.estimatedPriceQAR ? `${liveEstimate.estimatedPriceQAR} QAR` : "—"],
              ["Email", values.customerEmail],
              ["WhatsApp", values.customerWhatsapp],
            ].map(([label, value]) => (
              <div key={label} className="flex items-center justify-between border-b border-slate-100 pb-2" data-testid={`quote-review-${String(label).toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}>
                <dt className="text-slate-500">{label}</dt>
                <dd className="font-semibold text-slate-900">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    );
  };

  const confirmationContent = (
    <Card className="rounded-3xl border-slate-200 shadow-sm" data-testid="quote-confirmation-card">
      <CardContent className="space-y-6 p-8 sm:p-12">
        <div className="flex items-center gap-3 text-emerald-600" data-testid="quote-confirmation-icon-row">
          <CheckCircle2 className="h-7 w-7" />
          <p className="text-lg font-semibold">Quote request submitted</p>
        </div>

        <h1 className="text-3xl font-extrabold text-slate-900" data-testid="quote-confirmation-title">
          Thank you. Your Order ID is {confirmation?.orderShortCode}
        </h1>

        <p className="text-sm text-slate-600" data-testid="quote-confirmation-message">
          We will contact you on WhatsApp/email with the next step and confirmed quotation.
        </p>

        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5" data-testid="quote-confirmation-order-meta">
          <p className="text-xs font-semibold uppercase tracking-[0.15em] text-slate-500">Estimated price</p>
          <p className="mt-2 text-2xl font-extrabold text-[#F5A623]" data-testid="quote-confirmation-estimated-price">
            {confirmation?.estimatedPriceQAR ? `${confirmation.estimatedPriceQAR} QAR` : "—"}
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          {confirmation?.whatsappChatLink ? (
            <a href={confirmation?.whatsappChatLink} target="_blank" rel="noreferrer" data-testid="quote-confirmation-whatsapp-link">
              <Button className="h-12 rounded-full bg-[#F5A623] px-7 text-white hover:bg-[#E09000]" data-testid="quote-confirmation-whatsapp-button">
                Open WhatsApp chat
              </Button>
            </a>
          ) : null}
          <Button
            variant="outline"
            className="h-12 rounded-full px-7"
            onClick={() => {
              setConfirmation(null);
              setCurrentStep(1);
            }}
            data-testid="quote-confirmation-new-request-button"
          >
            Start another request
          </Button>
        </div>
      </CardContent>
    </Card>
  );

  const quoteFormContent = (
    <>
      <Card className="rounded-3xl border-slate-200 shadow-sm" data-testid="quote-form-card">
        <CardHeader>
          <CardTitle className="text-3xl font-extrabold text-slate-900" data-testid="quote-form-title">
            Get Quote
          </CardTitle>
          <p className="text-sm text-slate-500" data-testid="quote-step-label">
            Step {currentStep} of {steps.length}: {steps[currentStep - 1]}
          </p>
          <Progress value={progress} className="h-2 bg-slate-200" data-testid="quote-progress" />
        </CardHeader>

        <CardContent className="space-y-6">
          <input type="text" className="hidden" tabIndex={-1} autoComplete="off" {...register("website")} data-testid="quote-bot-protection-field" />

          <div className="space-y-4" data-testid="quote-model-panel-persistent">
            {!file && <FileUploadZone file={file} onFileSelect={onFileSelect} error={fileError} />}
            {file ? (
              <>
                <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
                  <p className="text-sm font-semibold text-slate-800 truncate" data-testid="quote-uploaded-file-name">{file.name}</p>
                  <button
                    type="button"
                    className="ml-3 shrink-0 text-xs font-semibold text-orange-600 hover:text-orange-700"
                    onClick={() => { setFile(null); setAnalysis(null); setFileError(""); }}
                    data-testid="quote-change-file-button"
                  >
                    Change file
                  </button>
                </div>
                <ModelViewer3D file={file} selectedColor={values.color} />
              </>
            ) : null}

            {analyzing ? (
              <div className="space-y-2" data-testid="quote-model-analyzing-state">
                <p className="text-sm font-medium text-slate-600">
                  {uploadProgress > 0 && uploadProgress < 100 ? `Uploading file... ${uploadProgress}%` : "Analyzing model geometry..."}
                </p>
                {uploadProgress > 0 && uploadProgress < 100 ? (
                  <Progress value={uploadProgress} className="h-2" />
                ) : null}
              </div>
            ) : null}

            {analysis?.computedVolume ? (
              <>
                <div className="grid gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-3" data-testid="quote-analysis-metrics-card">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.15em] text-slate-500">Estimated Volume</p>
                    <p className="text-lg font-bold text-slate-900" data-testid="quote-analysis-volume-value">
                      {round2(analysis.computedVolume)} cm³
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.15em] text-slate-500">Dimensions</p>
                    <p className="text-sm font-semibold text-slate-900" data-testid="quote-analysis-dimensions-value">
                      {analysis.computedDimensionsX} × {analysis.computedDimensionsY} × {analysis.computedDimensionsZ} mm
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.15em] text-slate-500">Estimated Price</p>
                    <p className="text-lg font-bold text-[#F5A623]" data-testid="quote-analysis-estimate-value">
                      {liveEstimate?.estimatedPriceQAR ? `${liveEstimate.estimatedPriceQAR} QAR` : "—"}
                    </p>
                  </div>
                </div>
              </>
            ) : null}
          </div>

          <div className="step-enter" data-testid={`quote-step-${currentStep}`}>
            {renderStepContent()}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
            <Button
              type="button"
              variant="outline"
              className="h-12 rounded-full px-6"
              disabled={currentStep === 1 || submitting}
              onClick={goBack}
              data-testid="quote-back-button"
            >
              <ChevronLeft className="mr-2 h-4 w-4" />
              Back
            </Button>

            {currentStep < steps.length ? (
              <Button
                type="button"
                className="h-12 rounded-full bg-slate-900 px-7 text-white hover:bg-slate-800"
                onClick={goNext}
                disabled={analyzing}
                data-testid="quote-next-button"
              >
                Next
                <ChevronRight className="ml-2 h-4 w-4" />
              </Button>
            ) : (
              <Button
                type="button"
                className="h-12 rounded-full bg-[#F5A623] px-7 text-white hover:bg-[#E09000]"
                onClick={submit}
                disabled={submitting || analyzing}
                data-testid="quote-submit-button"
              >
                {submitting ? "Submitting..." : "Request Quote"}
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      <div className="space-y-4">
        {analysis?.computedVolume && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3" data-testid="quote-estimate-disclaimer">
            <p className="text-xs text-amber-700">
              <strong>Note:</strong> This is an automated estimate based on your 3D model. The final price may vary depending on model complexity and print requirements. You will receive a formal quotation from our team after review.
            </p>
          </div>
        )}
        <OrderSummaryCard values={values} fileName={file?.name} analysis={analysis} estimate={liveEstimate} />
      </div>
    </>
  );

  const mainSection = (
    <section id="quote" className={cn("mx-auto grid max-w-7xl gap-8 px-4 sm:px-6 lg:grid-cols-[1.4fr_0.9fr] lg:px-8", embedded ? "py-8" : "py-10")} data-testid="quote-page">
      {confirmation ? confirmationContent : quoteFormContent}
    </section>
  );

  if (embedded) {
    return (
      <div className="w-full" data-testid="quote-embedded-wrapper">
        {mainSection}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50" data-testid="quote-standalone-page">
      <SiteHeader />
      {mainSection}
      <SiteFooter />
    </div>
  );
};
