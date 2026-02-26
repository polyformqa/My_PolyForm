import "@/App.css";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Toaster } from "sonner";
import { AdminDashboardPage } from "@/pages/AdminDashboardPage";
import { AdminGalleryPage } from "@/pages/AdminGalleryPage";
import { AdminLoginPage } from "@/pages/AdminLoginPage";
import { AdminMaterialsPage } from "@/pages/AdminMaterialsPage";
import { AdminOrderDetailPage } from "@/pages/AdminOrderDetailPage";
import { GalleryPage } from "@/pages/GalleryPage";
import { HomePage } from "@/pages/HomePage";
import { PrivacyPage } from "@/pages/PrivacyPage";
import { TermsPage } from "@/pages/TermsPage";

const ProtectedAdminRoute = ({ children }) => {
  const token = localStorage.getItem("polyform_admin_token");
  if (!token) {
    return <Navigate to="/admin/login" replace />;
  }
  return children;
};

function App() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900" data-testid="polyform-app-root">
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/quote" element={<Navigate to="/#quote" replace />} />
          <Route path="/terms" element={<TermsPage />} />
          <Route path="/privacy" element={<PrivacyPage />} />
          <Route path="/gallery" element={<GalleryPage />} />
          <Route path="/admin/login" element={<AdminLoginPage />} />
          <Route
            path="/admin"
            element={
              <ProtectedAdminRoute>
                <AdminDashboardPage />
              </ProtectedAdminRoute>
            }
          />
          <Route
            path="/admin/orders/:orderId"
            element={
              <ProtectedAdminRoute>
                <AdminOrderDetailPage />
              </ProtectedAdminRoute>
            }
          />
          <Route
            path="/admin/materials"
            element={
              <ProtectedAdminRoute>
                <AdminMaterialsPage />
              </ProtectedAdminRoute>
            }
          />
          <Route
            path="/admin/gallery"
            element={
              <ProtectedAdminRoute>
                <AdminGalleryPage />
              </ProtectedAdminRoute>
            }
          />
        </Routes>
      </BrowserRouter>
      <Toaster position="top-right" richColors />
    </div>
  );
}

export default App;
