import { Link, NavLink, useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";

export const SiteHeader = () => {
  const { pathname } = useLocation();
  const isHome = pathname === "/";

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/95 backdrop-blur" data-testid="site-header">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
        <Link to="/" className="text-3xl font-extrabold tracking-tight" data-testid="site-logo-link">
          <span className="text-slate-900">POLY</span>
          <span className="text-orange-500">FORM</span>
        </Link>

        <nav className="hidden items-center gap-6 md:flex" data-testid="site-primary-nav">
          <NavLink to="/" className="text-sm font-semibold text-slate-700 hover:text-slate-900" data-testid="nav-home-link">
            Home
          </NavLink>
          <a
            href={isHome ? "#materials" : "/#materials"}
            className="text-sm font-semibold text-slate-700 hover:text-slate-900"
            data-testid="nav-materials-link"
          >
            Materials
          </a>
          <a
            href={isHome ? "#faq" : "/#faq"}
            className="text-sm font-semibold text-slate-700 hover:text-slate-900"
            data-testid="nav-faq-link"
          >
            FAQ
          </a>
          <a
            href={isHome ? "#contact" : "/#contact"}
            className="text-sm font-semibold text-slate-700 hover:text-slate-900"
            data-testid="nav-contact-link"
          >
            Contact
          </a>
        </nav>

        <a href={isHome ? "#quote" : "/#quote"} data-testid="nav-get-quote-link">
          <Button
            className="h-12 rounded-full bg-slate-900 px-8 text-sm font-bold tracking-[0.16em] uppercase text-white hover:bg-slate-800"
            data-testid="nav-get-quote-button"
          >
            Get Quote
          </Button>
        </a>
      </div>
    </header>
  );
};
