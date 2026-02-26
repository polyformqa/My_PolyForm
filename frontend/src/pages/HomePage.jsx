import { Link } from "react-router-dom";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { MATERIALS } from "@/lib/constants";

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

export const HomePage = () => {
  return (
    <div className="mesh-background min-h-screen" data-testid="home-page">
      <SiteHeader />

      <main>
        <section className="mx-auto grid max-w-7xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:items-center lg:px-8 lg:py-24" data-testid="home-hero-section">
          <div className="space-y-6">
            <p className="text-sm font-semibold uppercase tracking-[0.22em] text-slate-500" data-testid="home-hero-kicker">
              High-Precision 3D Printing in Qatar
            </p>
            <h1 className="text-4xl font-extrabold leading-tight text-slate-900 sm:text-5xl lg:text-6xl" data-testid="home-hero-title">
              Limitless Ideas in <span className="text-orange-500">Solid Form</span>
            </h1>
            <p className="max-w-xl text-sm text-slate-600 sm:text-base" data-testid="home-hero-description">
              POLYFORM transforms your concepts into durable production-ready components with premium print quality,
              engineering-focused materials, and responsive support.
            </p>
            <div className="flex flex-wrap gap-4">
              <Link to="/quote" data-testid="home-hero-get-quote-link">
                <Button className="h-12 rounded-full bg-orange-500 px-8 text-base font-bold text-white hover:bg-orange-600" data-testid="home-hero-get-quote-button">
                  Get Quote
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </Link>
              <a href="#how-it-works" data-testid="home-hero-how-link">
                <Button variant="outline" className="h-12 rounded-full px-8 text-base" data-testid="home-hero-how-button">
                  How it works
                </Button>
              </a>
            </div>
          </div>

          <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl" data-testid="home-hero-image-card">
            <img
              src="https://images.pexels.com/photos/33866372/pexels-photo-33866372.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=900&w=1400"
              alt="3D printer production"
              className="h-full w-full object-cover"
              data-testid="home-hero-image"
            />
          </div>
        </section>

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

        <section id="how-it-works" className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8" data-testid="home-how-section">
          <h2 className="text-3xl font-extrabold text-slate-900 sm:text-4xl" data-testid="home-how-title">
            How it works
          </h2>
          <div className="mt-8 grid gap-5 md:grid-cols-3">
            {[
              "Upload your STL or 3MF file and choose print settings.",
              "Our team reviews your request and prepares a precise quote.",
              "Approve and we move your part into production and delivery.",
            ].map((item, index) => (
              <Card key={item} className="rounded-2xl border-slate-200">
                <CardContent className="space-y-4 p-6">
                  <p className="text-xs font-bold uppercase tracking-[0.2em] text-orange-500" data-testid={`home-how-step-index-${index + 1}`}>
                    Step {index + 1}
                  </p>
                  <p className="text-sm leading-relaxed text-slate-700" data-testid={`home-how-step-text-${index + 1}`}>
                    {item}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>

        <section id="materials" className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8" data-testid="home-materials-section">
          <div className="flex items-end justify-between gap-4">
            <h2 className="text-3xl font-extrabold text-slate-900 sm:text-4xl" data-testid="home-materials-title">
              Materials
            </h2>
            <Link to="/quote" className="text-sm font-semibold text-orange-600 hover:text-orange-700" data-testid="home-materials-cta-link">
              Start your quote
            </Link>
          </div>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {MATERIALS.map((material) => (
              <Card key={material} className="rounded-2xl border-slate-200">
                <CardContent className="flex items-center gap-3 p-5">
                  <CheckCircle2 className="h-5 w-5 text-orange-500" />
                  <span className="font-semibold text-slate-800" data-testid={`home-material-${material.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}>
                    {material}
                  </span>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>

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

        <section id="contact" className="mx-auto max-w-7xl px-4 pb-20 pt-14 sm:px-6 lg:px-8" data-testid="home-contact-section">
          <Card className="rounded-3xl border-slate-900 bg-slate-900 text-white shadow-xl">
            <CardContent className="flex flex-col gap-6 p-8 sm:p-10 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <h2 className="text-3xl font-extrabold" data-testid="home-contact-title">
                  Ready to build your next part?
                </h2>
                <p className="mt-2 text-sm text-slate-300" data-testid="home-contact-description">
                  Send your file and requirements. We’ll follow up quickly with a clear quotation.
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <Link to="/quote" data-testid="home-contact-quote-link">
                  <Button className="h-12 rounded-full bg-orange-500 px-8 font-semibold text-white hover:bg-orange-600" data-testid="home-contact-quote-button">
                    Get Quote
                  </Button>
                </Link>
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
