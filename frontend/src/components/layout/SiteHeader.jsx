import { Link, useLocation, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";

export const SiteHeader = () => {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const isHome = pathname === "/";

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/95 backdrop-blur" data-testid="site-header">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
        <Link to="/" className="flex items-center" data-testid="site-logo-link">
          <img 
            src="/polyform-logo.png" 
            alt="POLYFORM" 
            className="h-16 w-auto object-contain sm:h-20"
            data-testid="site-logo-image"
          />
        </Link>

        <nav className="hidden items-center gap-6 md:flex" data-testid="site-primary-nav">
          <button
            type="button"
            className="text-sm font-semibold text-slate-700 hover:text-slate-900"
            onClick={() => {
              if (!isHome) {
                navigate("/");
                return;
              }
              window.history.replaceState(null, "", "/");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            data-testid="nav-home-link"
          >
            Home
          </button>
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
          <Link to="/gallery" className="text-sm font-semibold text-slate-700 hover:text-slate-900" data-testid="nav-gallery-link">
            Gallery
          </Link>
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
