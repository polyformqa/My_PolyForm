import { ArrowRight, CheckCircle2, Upload, Settings, Send, Box, Package } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { QuotePage } from "@/pages/QuotePage";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";

const faqItems = [
  {
    question: "How quickly can I receive a quote?",
    answer: "Most requests are reviewed the same day. Complex files may need additional review before final pricing.",
  },
  {
    question: "What file formats do you accept?",
    answer: "We accept .STL and .3MF files through our secure quote form.",
  },
  {
    question: "Can I request engineering-grade materials?",
    answer: "Yes. We offer PLA, ASA, PC, PA12-CF, and TPU depending on current availability.",
  },
];

const materialDetails = [
  {
    name: "PLA",
    description: "Best for prototypes and concept models. Easy to print, clean surface finish, and budget-friendly.",
    practicalUse: "Visual prototypes, display parts, fit checks",
    isEngineering: false,
  },
  {
    name: "ASA",
    description: "UV and weather resistant material for outdoor or high-heat exposure compared with PLA.",
    practicalUse: "Outdoor covers, enclosures, automotive trims",
    isEngineering: false,
  },
  {
    name: "PC",
    description: "Tough engineering plastic with high impact resistance and better thermal performance.",
    practicalUse: "Functional parts, tooling aids, stronger fixtures",
    isEngineering: false,
  },
  {
    name: "TPU",
    description: "Flexible rubber-like material for parts that need elasticity, grip, or vibration damping.",
    practicalUse: "Gaskets, seals, soft grips, protective bumpers",
    isEngineering: true,
  },
  {
    name: "PA12-CF",
    description: "Carbon-fiber reinforced nylon for lightweight, rigid, high-strength functional components.",
    practicalUse: "Brackets, robotics parts, load-bearing components",
    isEngineering: true,
  },
  {
    name: "PPS-CF",
    description: "High-performance carbon-fiber reinforced PPS with exceptional chemical and heat resistance.",
    practicalUse: "Chemical-resistant parts, high-temp applications, aerospace components",
    isEngineering: true,
  },
  {
    name: "PPA-CF",
    description: "Carbon-fiber reinforced PPA offering superior strength, stiffness, and thermal stability.",
    practicalUse: "Structural components, automotive parts, industrial tooling",
    isEngineering: true,
  },
];

const processSteps = [
  { icon: Upload, label: "Upload", description: "Upload your 3D file" },
  { icon: Settings, label: "Configure", description: "Choose material & options" },
  { icon: Send, label: "Submit", description: "Get a quick quotation" },
  { icon: Box, label: "Print", description: "We 3D print your part" },
  { icon: Package, label: "Deliver", description: "Ready for pickup/delivery" },
];

export const HomePage = () => {
  return (
    <div id="top" className="mesh-background min-h-screen" data-testid="home-page">
      <SiteHeader />

      <main>
        {/* Hero Section with How It Works */}
        <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16" data-testid="home-hero-section">
          <div className="text-center">
            <p className="text-sm font-semibold uppercase tracking-[0.22em] text-slate-500" data-testid="home-hero-kicker">
              Professional 3D Printing in Qatar <span className="inline-block">🇶🇦</span>
            </p>
            <h1 className="mt-4 text-4xl font-extrabold leading-tight text-slate-900 sm:text-5xl lg:text-6xl" data-testid="home-hero-title">
              From Design to <span className="text-[#F5A623]">Reality</span>
            </h1>
            <p className="mx-auto mt-4 max-w-2xl text-base text-slate-600 sm:text-lg" data-testid="home-hero-description">
              Upload your 3D model, get an instant quote, and we'll bring your ideas to life with precision manufacturing.
            </p>
          </div>

          {/* How It Works Flow */}
          <div className="mt-12" data-testid="home-how-it-works-flow">
            <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-4">
              {processSteps.map((step, index) => (
                <div key={step.label} className="flex items-center">
                  <div className="flex flex-col items-center">
                    <div className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-slate-200 bg-white shadow-sm sm:h-16 sm:w-16">
                      <step.icon className="h-6 w-6 text-[#F5A623] sm:h-7 sm:w-7" />
                    </div>
                    <p className="mt-2 text-xs font-bold text-slate-800 sm:text-sm">{step.label}</p>
                    <p className="hidden text-xs text-slate-500 sm:block">{step.description}</p>
                  </div>
                  {index < processSteps.length - 1 && (
                    <div className="mx-1 flex h-14 items-center sm:mx-2 sm:h-16">
                      <div className="h-0.5 w-4 bg-slate-300 sm:w-8" />
                      <ArrowRight className="h-4 w-4 text-slate-400" />
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* CTA Buttons */}
          <div className="mt-10 flex flex-wrap justify-center gap-4">
            <a href="#quote" data-testid="home-hero-get-quote-link">
              <Button className="h-12 rounded-full bg-[#F5A623] px-8 text-base font-bold text-white hover:bg-[#E09000]" data-testid="home-hero-get-quote-button">
                Get Quote Now
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </a>
            <a href="#materials" data-testid="home-hero-materials-link">
              <Button variant="outline" className="h-12 rounded-full border-slate-300 px-8 text-base" data-testid="home-hero-materials-button">
                View Materials
              </Button>
            </a>
          </div>
        </section>

        {/* Quote Section */}
        <section className="mx-auto max-w-7xl px-4 pb-4 sm:px-6 lg:px-8" data-testid="home-quote-section">
          <QuotePage embedded />
        </section>

        {/* About Section */}
        <section id="about" className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8" data-testid="home-about-section">
          <Card className="rounded-3xl border-slate-200 shadow-sm">
            <CardContent className="space-y-5 p-8 sm:p-12">
              <h2 className="text-3xl font-extrabold text-slate-900 sm:text-4xl" data-testid="home-about-title">
                About POLYFORM
              </h2>
              <p className="max-w-4xl text-sm leading-relaxed text-slate-600 sm:text-base" data-testid="home-about-description">
                We are your premier destination for professional 3D printing in Qatar. Our mission is to translate your
                ideas into high-quality solid forms using reliable workflows, strict quality control, and engineering-grade
                materials for prototypes, manufacturing support, and custom production runs.
              </p>
            </CardContent>
          </Card>
        </section>

        {/* Materials Section */}
        <section id="materials" className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8" data-testid="home-materials-section">
          <div className="flex items-end justify-between gap-4">
            <h2 className="text-3xl font-extrabold text-slate-900 sm:text-4xl" data-testid="home-materials-title">
              Materials
            </h2>
            <a href="#quote" className="text-sm font-semibold text-[#F5A623] hover:text-[#E09000]" data-testid="home-materials-cta-link">
              Start your quote
            </a>
          </div>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {materialDetails.map((material) => (
              <Card key={material.name} className={`rounded-2xl ${material.isEngineering ? "border-2 border-[#F5A623]/50" : "border-slate-200"}`}>
                <CardContent className="space-y-3 p-5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <CheckCircle2 className="h-5 w-5 text-[#F5A623]" />
                      <span className="font-semibold text-slate-800" data-testid={`home-material-${material.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}>
                        {material.name}
                      </span>
                    </div>
                    {material.isEngineering && (
                      <span className="text-xs font-medium text-[#F5A623] bg-[#F5A623]/10 px-2 py-1 rounded-full">
                        Engineering Grade
                      </span>
                    )}
                  </div>
                  <p className="text-sm leading-relaxed text-slate-600" data-testid={`home-material-description-${material.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}>
                    {material.description}
                  </p>
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500" data-testid={`home-material-usage-${material.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}>
                    Best for: {material.practicalUse}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>

        {/* FAQ Section */}
        <section id="faq" className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8" data-testid="home-faq-section">
          <h2 className="text-3xl font-extrabold text-slate-900 sm:text-4xl" data-testid="home-faq-title">
            Frequently asked questions
          </h2>
          <Card className="mt-8 rounded-3xl border-slate-200">
            <CardContent className="p-6">
              <Accordion type="single" collapsible>
                {faqItems.map((item, index) => (
                  <AccordionItem value={`item-${index}`} key={item.question}>
                    <AccordionTrigger data-testid={`home-faq-question-${index + 1}`}>{item.question}</AccordionTrigger>
                    <AccordionContent data-testid={`home-faq-answer-${index + 1}`}>{item.answer}</AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            </CardContent>
          </Card>
        </section>

        {/* Contact Section */}
        <section id="contact" className="mx-auto max-w-7xl px-4 pb-20 pt-14 sm:px-6 lg:px-8" data-testid="home-contact-section">
          <Card className="rounded-3xl border-slate-900 bg-slate-900 text-white shadow-xl">
            <CardContent className="flex flex-col gap-6 p-8 sm:p-10 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <h2 className="text-3xl font-extrabold" data-testid="home-contact-title">
                  Ready to build your next part?
                </h2>
                <p className="mt-2 text-sm text-slate-300" data-testid="home-contact-description">
                  Send your file and requirements. We'll follow up quickly with a clear quotation.
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <a href="#quote" data-testid="home-contact-quote-link">
                  <Button className="h-12 rounded-full bg-[#F5A623] px-8 font-semibold text-white hover:bg-[#E09000]" data-testid="home-contact-quote-button">
                    Get Quote
                  </Button>
                </a>
                <a href="mailto:hello@polyform.qa" data-testid="home-contact-email-link">
                  <Button variant="secondary" className="h-12 rounded-full px-8 font-semibold" data-testid="home-contact-email-button">
                    Email us
                  </Button>
                </a>
              </div>
            </CardContent>
          </Card>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
};
