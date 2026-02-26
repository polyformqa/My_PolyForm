import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";

export const TermsPage = () => {
  return (
    <div className="min-h-screen bg-slate-50" data-testid="terms-page">
      <SiteHeader />
      <main className="mx-auto max-w-4xl space-y-6 px-4 py-12 sm:px-6 lg:px-8">
        <h1 className="text-4xl font-extrabold text-slate-900" data-testid="terms-title">
          Terms of Service
        </h1>
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-8 text-sm leading-relaxed text-slate-700" data-testid="terms-content">
          <p>
            By submitting a quote request to POLYFORM, you confirm that you have the right to manufacture the uploaded
            design and you agree to provide accurate project details.
          </p>
          <p>
            Final pricing, timelines, and production feasibility are confirmed after technical review. POLYFORM may decline
            projects that are unsafe, restricted, or infeasible for the selected material/process.
          </p>
          <p>
            Lead times are estimates and may change based on queue load, file complexity, and material availability.
          </p>
          <p>
            For support, contact <a href="mailto:hello@polyform.qa" className="font-semibold text-orange-600">hello@polyform.qa</a>.
          </p>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
};
