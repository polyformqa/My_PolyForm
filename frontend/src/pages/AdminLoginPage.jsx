import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api";

export const AdminLoginPage = () => {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [formError, setFormError] = useState("");

  const login = async (event) => {
    event.preventDefault();
    setFormError("");
    try {
      setLoading(true);
      const data = await api.adminLogin({ email, password });
      localStorage.setItem("polyform_admin_token", data.accessToken);
      localStorage.setItem("polyform_admin_refresh", data.refreshToken || "");
      localStorage.setItem("polyform_admin_email", data.user?.email || "");
      toast.success("Welcome back");
      navigate("/admin");
    } catch (error) {
      const message = error?.response?.data?.detail || "Login failed";
      setFormError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="admin-grid-bg flex min-h-screen items-center justify-center px-4" data-testid="admin-login-page">
      <Card className="w-full max-w-md rounded-3xl border-slate-800 bg-slate-950 text-slate-100 shadow-2xl">
        <CardHeader className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-orange-400" data-testid="admin-login-kicker">
            POLYFORM
          </p>
          <CardTitle className="text-3xl font-extrabold" data-testid="admin-login-title">
            Admin Login
          </CardTitle>
          <p className="text-sm text-slate-400" data-testid="admin-login-description">
            Secure access for operations and quote management.
          </p>
        </CardHeader>

        <CardContent>
          <form className="space-y-4" onSubmit={login} data-testid="admin-login-form">
            <div className="space-y-2">
              <label htmlFor="admin-email" className="text-sm font-semibold text-slate-200" data-testid="admin-login-email-label">
                Email
              </label>
              <Input
                id="admin-email"
                type="email"
                required
                className="h-12 border-slate-700 bg-slate-900 text-slate-100"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                data-testid="admin-login-email-input"
              />
            </div>

            <div className="space-y-2">
              <label htmlFor="admin-password" className="text-sm font-semibold text-slate-200" data-testid="admin-login-password-label">
                Password
              </label>
              <Input
                id="admin-password"
                type="password"
                required
                className="h-12 border-slate-700 bg-slate-900 text-slate-100"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                data-testid="admin-login-password-input"
              />
            </div>

            <Button
              type="submit"
              disabled={loading}
              className="h-12 w-full rounded-full bg-orange-500 text-base font-semibold text-white hover:bg-orange-600"
              data-testid="admin-login-submit-button"
            >
              {loading ? "Signing in..." : "Sign in"}
            </Button>

            {formError ? (
              <p className="text-sm font-medium text-red-400" data-testid="admin-login-form-error">
                {formError}
              </p>
            ) : null}
          </form>
        </CardContent>
      </Card>
    </div>
  );
};
