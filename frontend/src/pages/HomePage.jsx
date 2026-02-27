import { ArrowRight, CheckCircle2, Upload, Send, MessageCircle } from "lucide-react";

const Printer3D = ({ className, strokeWidth = 2 }) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className}>
    {/* Frame uprights */}
    <line x1="4" y1="3" x2="4" y2="21" />
    <line x1="20" y1="3" x2="20" y2="21" />
    {/* Top bar */}
    <line x1="4" y1="3" x2="20" y2="3" />
    {/* Gantry bar with nozzle */}
    <line x1="4" y1="9" x2="20" y2="9" />
    <line x1="12" y1="9" x2="12" y2="12" />
    <polygon points="10.5,12 13.5,12 12,14.5" fill="currentColor" stroke="none" />
    {/* Build plate */}
    <rect x="6" y="17" width="12" height="2" rx="0.5" />
    {/* Printed layers on plate */}
    <line x1="8" y1="17" x2="16" y2="17" />
    <line x1="9" y1="15.5" x2="15" y2="15.5" />
  </svg>
);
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
    answer: "We accept .STL, .3MF, .OBJ, and .STEP files through our secure quote form.",
  },
  {
    question: "Can I request engineering-grade materials?",
    answer: "Yes. We offer PLA, ASA, PC, PA12-CF, TPU, PPS-CF, and PPA-CF depending on current availability.",
  },
  {
    question: "Do you offer design services?",
    answer: "Yes! If you need help designing a part or have a concept you'd like us to model, reach out via WhatsApp and we'll discuss your requirements.",
  },
];

const materialDetails = [
  {
    name: "PLA",
    description: "Our most popular material. Smooth finish, vibrant colors — great for toys, models, creative pieces, and quick prototypes.",
    practicalUse: "Toys, display models, creative projects, fit checks",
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
  { num: "1", icon: Upload, label: "Upload & Configure", description: "Drop your 3D file and pick material, color & strength" },
  { num: "2", icon: Send, label: "Get a Quote", description: "Receive a price estimate for review" },
  { num: "3", icon: Printer3D, label: "We Print & Deliver", description: "Precision-printed and shipped to you" },
];

// WhatsApp number - replace with actual number
const WHATSAPP_NUMBER = "97466711805";
const WHATSAPP_MESSAGE = "Hi POLYFORM! I have a question about your 3D printing services.";
const POLYFORM_EMAIL = "info@polyform.qa";

const WhatsAppButton = () => (
  <a
    href={`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(WHATSAPP_MESSAGE)}`}
    target="_blank"
    rel="noopener noreferrer"
    className="fixed bottom-20 right-5 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-[#25D366] text-white shadow-lg transition-all hover:bg-[#20bd5a] hover:shadow-xl sm:bottom-6 sm:right-6"
    data-testid="whatsapp-floating-button"
    aria-label="Chat on WhatsApp"
  >
    <svg viewBox="0 0 24 24" className="h-7 w-7" fill="white"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>
  </a>
);

const HeroBackground = () => (
  <div className="absolute inset-0 overflow-hidden" aria-hidden="true">
    {/* Gradient orbs */}
    <div className="absolute -top-40 -right-40 h-96 w-96 rounded-full bg-[#F5A623]/20 blur-3xl" />
    <div className="absolute top-20 -left-20 h-72 w-72 rounded-full bg-blue-500/10 blur-3xl" />
    <div className="absolute bottom-0 right-1/4 h-64 w-64 rounded-full bg-[#F5A623]/10 blur-3xl" />
    
    {/* Grid pattern */}
    <div 
      className="absolute inset-0 opacity-[0.03]"
      style={{
        backgroundImage: `linear-gradient(#000 1px, transparent 1px), linear-gradient(90deg, #000 1px, transparent 1px)`,
        backgroundSize: '60px 60px',
      }}
    />
    
    {/* Decorative 3D shapes */}
    <svg className="absolute right-10 top-32 h-32 w-32 text-[#F5A623]/20 sm:right-20 sm:h-48 sm:w-48" viewBox="0 0 100 100" fill="none">
      <path d="M50 5L95 30V70L50 95L5 70V30L50 5Z" stroke="currentColor" strokeWidth="2" fill="currentColor" fillOpacity="0.1"/>
      <path d="M50 5L50 95" stroke="currentColor" strokeWidth="1" strokeOpacity="0.5"/>
      <path d="M5 30L95 70" stroke="currentColor" strokeWidth="1" strokeOpacity="0.3"/>
      <path d="M95 30L5 70" stroke="currentColor" strokeWidth="1" strokeOpacity="0.3"/>
    </svg>
    
    <svg className="absolute left-5 bottom-20 h-24 w-24 text-slate-300/30 sm:left-16 sm:h-36 sm:w-36" viewBox="0 0 100 100" fill="none">
      <rect x="20" y="20" width="60" height="60" rx="4" stroke="currentColor" strokeWidth="2" fill="currentColor" fillOpacity="0.05"/>
      <rect x="30" y="30" width="40" height="40" rx="2" stroke="currentColor" strokeWidth="1" strokeOpacity="0.5"/>
    </svg>
    
    <svg className="absolute right-1/4 bottom-10 h-20 w-20 text-blue-400/20 sm:h-28 sm:w-28" viewBox="0 0 100 100" fill="none">
      <circle cx="50" cy="50" r="40" stroke="currentColor" strokeWidth="2" fill="currentColor" fillOpacity="0.1"/>
      <circle cx="50" cy="50" r="25" stroke="currentColor" strokeWidth="1" strokeOpacity="0.5"/>
    </svg>
  </div>
);

export const HomePage = () => {
  return (
    <div id="top" className="mesh-background min-h-screen" data-testid="home-page">
      <SiteHeader />
      <WhatsAppButton />

      <main>
        {/* Hero Section with How It Works */}
        <section className="relative mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-20" data-testid="home-hero-section">
          <HeroBackground />
          
          <div className="relative text-center">
            <p className="inline-flex items-center gap-2 text-sm font-semibold uppercase tracking-[0.22em] text-slate-500" data-testid="home-hero-kicker">
              Professional 3D Printing in Qatar
              <span className="text-3xl leading-none">🇶🇦</span>
            </p>
            <h1 className="mt-4 text-4xl font-extrabold leading-tight text-slate-900 sm:text-5xl lg:text-6xl" data-testid="home-hero-title">
              From Design to <span className="text-[#F5A623]">Reality</span>
            </h1>
            <p className="mx-auto mt-4 max-w-2xl text-base text-slate-600 sm:text-lg" data-testid="home-hero-description">
              From engine bay components built to handle the heat, to custom keychains and toys — if you can imagine it, we can print it.
            </p>
          </div>

          {/* How It Works Flow */}
          <div className="relative mt-12" data-testid="home-how-it-works-flow">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_auto_1fr_auto_1fr] sm:items-center sm:gap-3">
              {processSteps.map((step, index) => (
                <div key={step.label} className="contents">
                  <div className="flex flex-col items-center text-center">
                    <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FFF5E0] text-[#F5A623]">
                      <step.icon className="h-6 w-6" strokeWidth={2.2} />
                    </div>
                    <p className="mt-3 text-sm font-bold text-slate-900">{step.label}</p>
                    <p className="mt-1 max-w-[200px] text-xs text-slate-500">{step.description}</p>
                  </div>
                  {index < processSteps.length - 1 && (
                    <>
                      <div className="flex justify-center py-1 sm:hidden">
                        <ArrowRight className="h-8 w-8 rotate-90 text-[#F5A623]" strokeWidth={3} />
                      </div>
                      <div className="hidden sm:flex sm:justify-center">
                        <ArrowRight className="h-9 w-9 text-[#F5A623]" strokeWidth={3} />
                      </div>
                    </>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* CTA Buttons */}
          <div className="relative mt-10 flex flex-wrap justify-center gap-4">
            <a href="#quote" data-testid="home-hero-get-quote-link">
              <Button className="h-12 rounded-full bg-[#F5A623] px-8 text-base font-bold text-white hover:bg-[#E09000]" data-testid="home-hero-get-quote-button">
                Get Quote Now
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </a>
            <a 
              href={`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent("Hi POLYFORM! I need help designing a custom part.")}`}
              target="_blank"
              rel="noopener noreferrer"
              data-testid="home-hero-design-link"
            >
              <Button variant="outline" className="h-12 rounded-full border-[#25D366] bg-white px-8 text-base text-[#25D366] hover:bg-[#25D366] hover:text-white" data-testid="home-hero-design-button">
                <MessageCircle className="mr-2 h-5 w-5" />
                Need Custom Design?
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
                Polyform is a Qatar-based 3D printing company turning digital designs into real-world objects — from durable engine-bay components to custom keychains, models, toys, and creative pieces.
              </p>
              <p className="max-w-4xl text-sm leading-relaxed text-slate-600 sm:text-base">
                We print in both everyday and high-performance engineering materials, allowing us to support quick prototypes, functional parts, replacement components, and small production runs. Every file is reviewed before printing to ensure the right material, strength, and finish are used.
              </p>
              <p className="max-w-4xl text-sm leading-relaxed text-slate-600 sm:text-base">
                Whether you're an engineer testing an idea, a business needing reliable parts, or someone who just wants to bring a creative concept to life, Polyform helps move your design from screen to reality.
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
                  <br />
                  <a href={`mailto:${POLYFORM_EMAIL}`} className="text-[#F5A623] hover:underline">{POLYFORM_EMAIL}</a>
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <a href="#quote" data-testid="home-contact-quote-link">
                  <Button className="h-12 rounded-full bg-[#F5A623] px-8 font-semibold text-white hover:bg-[#E09000]" data-testid="home-contact-quote-button">
                    Get Quote
                  </Button>
                </a>
                <a 
                  href={`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(WHATSAPP_MESSAGE)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid="home-contact-whatsapp-link"
                >
                  <Button className="h-12 rounded-full bg-[#25D366] px-8 font-semibold text-white hover:bg-[#20bd5a]" data-testid="home-contact-whatsapp-button">
                    <MessageCircle className="mr-2 h-5 w-5" />
                    WhatsApp Us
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
