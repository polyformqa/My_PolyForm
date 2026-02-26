import { useEffect, useMemo, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2, ChevronLeft, ChevronRight } from "lucide-react";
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
import { COLORS, INFILL_OPTIONS, MATERIALS } from "@/lib/constants";
import { cn } from "@/lib/utils";

const quoteSchema = z.object({
  quantity: z.coerce.number().int().min(1),
  material: z.string().min(1),
  infillPercent: z.coerce.number().refine((value) => [20, 50, 100].includes(value), "Invalid infill"),
  color: z.string().min(1),
  customerEmail: z.string().email(),
  customerWhatsapp: z.string().min(6),
  notes: z.string().optional(),
  website: z.string().optional(),
});

const steps = ["Upload", "Quantity", "Material", "Strength", "Color", "Details", "Review"];
const maxUploadBytes = 100 * 1024 * 1024;

const initialInventory = {
  materials: MATERIALS.map((name) => ({ name, available: true })),
  colors: COLORS.map((name) => ({ name, available: true })),
};

const materialConfig = {
  PLA: { density: 1.24, rate: 80, setup: 15 },
  ASA: { density: 1.07, rate: 100, setup: 15 },
  PC: { density: 1.2, rate: 120, setup: 40 },
  "PA12-CF": { density: 1.1, rate: 120, setup: 40 },
  TPU: { density: 1.21, rate: 120, setup: 40 },
};

const colorClassMap = {
  White: "bg-white",
  Black: "bg-black",
  Red: "bg-red-500",
  Blue: "bg-blue-500",
  Orange: "bg-orange-500",
  Pink: "bg-pink-500",
};

const estimateFromVolume = ({ volumeCm3, material, infillPercent, quantity }) => {
  if (!volumeCm3) return null;

  const config = materialConfig[material] || { density: 1.2, rate: 120, setup: 40 };
  const safeQuantity = Math.max(1, Number(quantity) || 1);
  const safeInfill = Math.max(0, Math.min(100, Number(infillPercent) || 20)) / 100;
  const estimatedWeightG = volumeCm3 * config.density * safeInfill * safeQuantity;
  const materialCostQAR = (estimatedWeightG / 1000) * config.rate;
  const handlingFeeQAR = 15;
  const setupFeeQAR = config.setup;
  const subtotalQAR = handlingFeeQAR + setupFeeQAR + materialCostQAR;
  const estimatedPriceQAR = subtotalQAR * 1.5;

  return {
    estimatedWeightG: Number(estimatedWeightG.toFixed(3)),
    materialCostQAR: Number(materialCostQAR.toFixed(2)),
    handlingFeeQAR,
    setupFeeQAR,
    estimatedPriceQAR: Number(estimatedPriceQAR.toFixed(2)),
  };
};

export const QuotePage = ({ embedded = false }) => {
  const [currentStep, setCurrentStep] = useState(1);
  const [file, setFile] = useState(null);
  const [fileError, setFileError] = useState("");
  const [analyzing, setAnalyzing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [confirmation, setConfirmation] = useState(null);
  const [analysis, setAnalysis] = useState(null);
  const [inventory, setInventory] = useState(initialInventory);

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
      customerWhatsapp: "",
      notes: "",
      website: "",
    },
  });

  const values = watch();
  const progress = (currentStep / steps.length) * 100;

  const availableMaterials = useMemo(() => inventory.materials || [], [inventory.materials]);
  const availableColors = useMemo(() => inventory.colors || [], [inventory.colors]);

  const liveEstimate = useMemo(
    () =>
      estimateFromVolume({
        volumeCm3: analysis?.computedVolume,
        material: values.material,
        infillPercent: values.infillPercent,
        quantity: values.quantity,
      }),
    [analysis?.computedVolume, values.material, values.infillPercent, values.quantity],
  );

  useEffect(() => {
    const loadInventory = async () => {
      try {
        const data = await api.getInventory();
        setInventory(data);
      } catch {}
    };
    loadInventory();
  }, []);

  const analyzeFile = async (targetFile, payload) => {
    try {
      setAnalyzing(true);
      const formData = new FormData();
      formData.append("file", targetFile);
      formData.append("quantity", String(payload.quantity));
      formData.append("material", payload.material);
      formData.append("infillPercent", String(payload.infillPercent));
      const response = await api.analyzeModel(formData);
      setAnalysis(response);
    } catch (error) {
      setAnalysis(null);
      setFileError(error?.response?.data?.detail || "Unable to analyze the uploaded model.");
    } finally {
      setAnalyzing(false);
    }
  };

  const onFileSelect = async (nextFile) => {
    setFileError("");
    setAnalysis(null);
    if (!nextFile) return;

    const ext = nextFile.name.split(".").pop()?.toLowerCase() || "";
    if (!["stl", "3mf"].includes(ext)) {
      setFileError("Only STL and 3MF files are accepted.");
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
      if (!analysis?.computedVolume) {
        setFileError("Please wait until model analysis is complete.");
        return false;
      }
      return true;
    }
    if (currentStep === 2) return trigger("quantity");
    if (currentStep === 3) return trigger("material");
    if (currentStep === 4) return trigger("infillPercent");
    if (currentStep === 5) return trigger("color");
    if (currentStep === 6) return trigger(["customerEmail", "customerWhatsapp"]);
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
        <div className="space-y-4" data-testid="quote-upload-step-content">
          <FileUploadZone file={file} onFileSelect={onFileSelect} error={fileError} />

          {file ? <ModelViewer3D file={file} /> : null}

          {analyzing ? (
            <p className="text-sm font-medium text-slate-600" data-testid="quote-model-analyzing-state">
              Analyzing model geometry...
            </p>
          ) : null}

          {analysis?.computedVolume ? (
            <div className="grid gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-3" data-testid="quote-analysis-metrics-card">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.15em] text-slate-500">Volume</p>
                <p className="text-lg font-bold text-slate-900" data-testid="quote-analysis-volume-value">
                  {analysis.computedVolume} cm³
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.15em] text-slate-500">Dimensions</p>
                <p className="text-sm font-semibold text-slate-900" data-testid="quote-analysis-dimensions-value">
                  {analysis.computedDimensionsX} × {analysis.computedDimensionsY} × {analysis.computedDimensionsZ} mm
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.15em] text-slate-500">Live Estimate</p>
                <p className="text-lg font-bold text-orange-600" data-testid="quote-analysis-estimate-value">
                  {liveEstimate?.estimatedPriceQAR ? `${liveEstimate.estimatedPriceQAR} QAR` : "—"}
                </p>
              </div>
            </div>
          ) : null}
        </div>
      );
    }

    if (currentStep === 2) {
      return (
        <div className="space-y-3">
          <label className="text-sm font-semibold text-slate-700" htmlFor="quantity" data-testid="quote-quantity-label">
            Quantity
          </label>
          <Input
            id="quantity"
            type="number"
            min={1}
            className="h-12 text-lg"
            data-testid="quote-quantity-input"
            {...register("quantity")}
            onBlur={async () => {
              if (file && analysis?.computedVolume) {
                await analyzeFile(file, {
                  quantity: getValues("quantity"),
                  material: getValues("material"),
                  infillPercent: getValues("infillPercent"),
                });
              }
            }}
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
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2" data-testid="quote-material-grid">
          {availableMaterials.map((item) => {
            const selected = values.material === item.name;
            return (
              <button
                key={item.name}
                type="button"
                disabled={!item.available}
                onClick={async () => {
                  setValue("material", item.name, { shouldValidate: true });
                  if (file && analysis?.computedVolume) {
                    await analyzeFile(file, {
                      quantity: getValues("quantity"),
                      material: item.name,
                      infillPercent: getValues("infillPercent"),
                    });
                  }
                }}
                className={cn(
                  "h-12 rounded-xl border text-sm font-bold transition-colors",
                  selected ? "border-orange-500 bg-orange-500 text-white" : "border-slate-300 bg-white text-slate-800",
                  !item.available && "cursor-not-allowed bg-slate-100 text-slate-400",
                )}
                data-testid={`quote-material-${item.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}
              >
                {item.name}
                {!item.available ? " (Out of stock)" : ""}
              </button>
            );
          })}
        </div>
      );
    }

    if (currentStep === 4) {
      return (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3" data-testid="quote-infill-grid">
          {INFILL_OPTIONS.map((option) => {
            const selected = Number(values.infillPercent) === option.value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={async () => {
                  setValue("infillPercent", option.value, { shouldValidate: true });
                  if (file && analysis?.computedVolume) {
                    await analyzeFile(file, {
                      quantity: getValues("quantity"),
                      material: getValues("material"),
                      infillPercent: option.value,
                    });
                  }
                }}
                className={cn(
                  "h-14 rounded-xl border px-3 text-sm font-bold transition-colors",
                  selected ? "border-orange-500 bg-orange-500 text-white" : "border-slate-300 bg-white text-slate-800",
                )}
                data-testid={`quote-infill-${option.value}`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      );
    }

    if (currentStep === 5) {
      return (
        <div className="flex flex-wrap gap-3" data-testid="quote-color-grid">
          {availableColors.map((item) => {
            const selected = values.color === item.name;
            const colorClass = colorClassMap[item.name] || "bg-slate-200";
            return (
              <button
                key={item.name}
                type="button"
                disabled={!item.available}
                onClick={() => setValue("color", item.name, { shouldValidate: true })}
                className={cn(
                  "flex h-11 min-w-[116px] items-center justify-center rounded-full border px-4 text-xs font-semibold transition-all",
                  selected ? "border-orange-500 ring-2 ring-orange-200" : "border-slate-300",
                  item.name !== "Other/Not sure" && colorClass,
                  item.name === "White" && "text-slate-700",
                  item.name !== "White" && item.name !== "Other/Not sure" && "text-white",
                  item.name === "Other/Not sure" && "bg-slate-100 text-slate-700",
                  !item.available && "cursor-not-allowed opacity-45",
                )}
                data-testid={`quote-color-${item.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}
              >
                {item.name}
              </button>
            );
          })}
        </div>
      );
    }

    if (currentStep === 6) {
      return (
        <div className="space-y-4">
          <div className="space-y-2">
            <label className="text-sm font-semibold text-slate-700" htmlFor="email" data-testid="quote-email-label">
              Email
            </label>
            <Input id="email" type="email" className="h-12" placeholder="you@example.com" data-testid="quote-email-input" {...register("customerEmail")} />
            {errors.customerEmail ? (
              <p className="text-sm text-red-600" data-testid="quote-email-error">
                {errors.customerEmail.message}
              </p>
            ) : null}
          </div>

          <div className="space-y-2">
            <label className="text-sm font-semibold text-slate-700" htmlFor="whatsapp" data-testid="quote-whatsapp-label">
              WhatsApp number
            </label>
            <Input id="whatsapp" type="tel" className="h-12" placeholder="+974..." data-testid="quote-whatsapp-input" {...register("customerWhatsapp")} />
            {errors.customerWhatsapp ? (
              <p className="text-sm text-red-600" data-testid="quote-whatsapp-error">
                {errors.customerWhatsapp.message}
              </p>
            ) : null}
          </div>

          <div className="space-y-2">
            <label className="text-sm font-semibold text-slate-700" htmlFor="notes" data-testid="quote-notes-label">
              Notes (optional)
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
              ["Infill", `${values.infillPercent}%`],
              ["Color", values.color],
              ["Volume", analysis?.computedVolume ? `${analysis.computedVolume} cm³` : "—"],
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
          <p className="mt-2 text-2xl font-extrabold text-orange-600" data-testid="quote-confirmation-estimated-price">
            {confirmation?.estimatedPriceQAR ? `${confirmation.estimatedPriceQAR} QAR` : "—"}
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          {confirmation?.whatsappChatLink ? (
            <a href={confirmation?.whatsappChatLink} target="_blank" rel="noreferrer" data-testid="quote-confirmation-whatsapp-link">
              <Button className="h-12 rounded-full bg-orange-500 px-7 text-white hover:bg-orange-600" data-testid="quote-confirmation-whatsapp-button">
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
                className="h-12 rounded-full bg-orange-500 px-7 text-white hover:bg-orange-600"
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

      <OrderSummaryCard values={values} fileName={file?.name} analysis={analysis} estimate={liveEstimate} />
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
