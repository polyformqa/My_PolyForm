import { useEffect, useState } from "react";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { api } from "@/lib/api";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;

export const GalleryPage = () => {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const data = await api.getPublicGallery();
        setItems(data.items || []);
      } catch {
        // silently fail
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  return (
    <div className="min-h-screen bg-slate-50" data-testid="gallery-page">
      <SiteHeader />
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="mb-10 text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#F5A623]">Our Work</p>
          <h1 className="mt-2 text-3xl font-extrabold text-slate-900 sm:text-4xl" data-testid="gallery-page-title">
            Printed Designs
          </h1>
          <p className="mt-3 text-sm text-slate-500 sm:text-base">
            A showcase of 3D printed parts and prototypes we've delivered.
          </p>
        </div>

        {loading ? (
          <p className="text-center text-slate-400">Loading...</p>
        ) : items.length === 0 ? (
          <p className="text-center text-slate-400" data-testid="gallery-no-items">
            No designs to show yet. Check back soon.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3" data-testid="gallery-public-grid">
            {items.map((item) => (
              <div
                key={item.id}
                className="group overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition-shadow hover:shadow-md"
                data-testid={`gallery-public-item-${item.id}`}
              >
                <div className="aspect-[4/3] overflow-hidden">
                  <img
                    src={`${BACKEND_URL}${item.image_url}`}
                    alt={item.title}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    data-testid={`gallery-public-image-${item.id}`}
                  />
                </div>
                <div className="p-4">
                  <h3 className="text-base font-bold text-slate-900" data-testid={`gallery-public-title-${item.id}`}>
                    {item.title}
                  </h3>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
      <SiteFooter />
    </div>
  );
};
