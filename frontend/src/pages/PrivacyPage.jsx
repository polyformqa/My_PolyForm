import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";

export const PrivacyPage = () => {
  return (
    <div className="min-h-screen bg-slate-50" data-testid="privacy-page">
      <SiteHeader />
      <main className="mx-auto max-w-4xl space-y-6 px-4 py-12 sm:px-6 lg:px-8">
        <h1 className="text-4xl font-extrabold text-slate-900" data-testid="privacy-title">
          Privacy Policy
        </h1>
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-8 text-sm leading-relaxed text-slate-700" data-testid="privacy-content">
          <p>
            POLYFORM collects only the information required to process quote requests: contact details, selected print
            options, and uploaded files.
          </p>
          <p>
            Uploaded files are stored privately and are only accessible to authorized admin users. We do not publish files
            publicly.
          </p>
          <p>
            Contact details are used for quote communication and order updates. We do not sell personal information.
          </p>
          <p>
            To request data updates/removal, email <a href="mailto:hello@polyform.qa" className="font-semibold text-orange-600">hello@polyform.qa</a>.
          </p>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
};
