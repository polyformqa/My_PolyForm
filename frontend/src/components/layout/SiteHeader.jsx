import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";

export const SiteHeader = () => {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const isHome = pathname === "/";
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    { label: "Home", href: null, action: () => { if (!isHome) { navigate("/"); } else { window.scrollTo({ top: 0, behavior: "smooth" }); } }, testId: "nav-home-link" },
    { label: "Materials", href: isHome ? "#materials" : "/#materials", testId: "nav-materials-link" },
    { label: "FAQ", href: isHome ? "#faq" : "/#faq", testId: "nav-faq-link" },
    { label: "Contact", href: isHome ? "#contact" : "/#contact", testId: "nav-contact-link" },
    { label: "Gallery", href: "/gallery", isRoute: true, testId: "nav-gallery-link" },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/95 backdrop-blur" data-testid="site-header">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
        <Link to="/" className="flex items-center gap-1.5" data-testid="site-logo-link">
          <img
            src="/polyform-logo.png"
            alt="POLYFORM"
            className="h-16 w-auto object-contain sm:h-20"
            data-testid="site-logo-image"
          />
          <span className="text-[10px] font-medium text-slate-400 self-end mb-3 sm:mb-4">by</span>
          <img
            src="/whitegrain-logo.jpeg"
            alt="White Grain"
            className="h-10 w-auto object-contain self-end mb-1.5 sm:h-12 sm:mb-2"
            data-testid="whitegrain-logo-image"
          />
        </Link>

        {/* Desktop nav */}
        <nav className="hidden items-center gap-6 md:flex" data-testid="site-primary-nav">
          {navItems.map((item) =>
            item.isRoute ? (
              <Link key={item.label} to={item.href} className="text-sm font-semibold text-slate-700 hover:text-slate-900" data-testid={item.testId}>
                {item.label}
              </Link>
            ) : item.action ? (
              <button key={item.label} type="button" className="text-sm font-semibold text-slate-700 hover:text-slate-900" onClick={item.action} data-testid={item.testId}>
                {item.label}
              </button>
            ) : (
              <a key={item.label} href={item.href} className="text-sm font-semibold text-slate-700 hover:text-slate-900" data-testid={item.testId}>
                {item.label}
              </a>
            )
          )}
        </nav>

        <div className="flex items-center gap-3">
          <a href={isHome ? "#quote" : "/#quote"} data-testid="nav-get-quote-link">
            <Button
              className="h-12 rounded-full bg-slate-900 px-8 text-sm font-bold tracking-[0.16em] uppercase text-white hover:bg-slate-800"
              data-testid="nav-get-quote-button"
            >
              Get Quote
            </Button>
          </a>

          {/* Mobile hamburger */}
          <button
            type="button"
            className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100 md:hidden"
            onClick={() => setMobileOpen((v) => !v)}
            data-testid="mobile-menu-toggle"
          >
            {mobileOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>
      </div>

      {/* Mobile menu */}
      {mobileOpen && (
        <nav className="border-t border-slate-200 bg-white px-4 pb-4 pt-2 md:hidden" data-testid="mobile-nav-menu">
          {navItems.map((item) =>
            item.isRoute ? (
              <Link
                key={item.label}
                to={item.href}
                className="block rounded-lg px-3 py-3 text-base font-semibold text-slate-700 hover:bg-slate-50"
                onClick={() => setMobileOpen(false)}
                data-testid={`mobile-${item.testId}`}
              >
                {item.label}
              </Link>
            ) : item.action ? (
              <button
                key={item.label}
                type="button"
                className="block w-full rounded-lg px-3 py-3 text-left text-base font-semibold text-slate-700 hover:bg-slate-50"
                onClick={() => { item.action(); setMobileOpen(false); }}
                data-testid={`mobile-${item.testId}`}
              >
                {item.label}
              </button>
            ) : (
              <a
                key={item.label}
                href={item.href}
                className="block rounded-lg px-3 py-3 text-base font-semibold text-slate-700 hover:bg-slate-50"
                onClick={() => setMobileOpen(false)}
                data-testid={`mobile-${item.testId}`}
              >
                {item.label}
              </a>
            )
          )}
        </nav>
      )}
    </header>
  );
};
