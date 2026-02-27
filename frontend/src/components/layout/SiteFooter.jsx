import { Link } from "react-router-dom";

export const SiteFooter = () => {
  return (
    <footer className="border-t border-slate-200 bg-white" data-testid="site-footer">
      <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-8 text-sm text-slate-600 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <p data-testid="footer-copyright">© {new Date().getFullYear()} POLYFORM by White Grain. All rights reserved.</p>
        <div className="flex items-center gap-5">
          <Link className="font-medium text-slate-700 hover:text-slate-900" to="/terms" data-testid="footer-terms-link">
            Terms
          </Link>
          <Link className="font-medium text-slate-700 hover:text-slate-900" to="/privacy" data-testid="footer-privacy-link">
            Privacy
          </Link>
          <Link className="font-medium text-slate-700 hover:text-slate-900" to="/admin/login" data-testid="footer-admin-link">
            Admin
          </Link>
          <a
            className="font-medium text-slate-700 hover:text-slate-900"
            href="mailto:info@polyform.qa"
            data-testid="footer-email-link"
          >
            info@polyform.qa
          </a>
        </div>
      </div>
    </footer>
  );
};
