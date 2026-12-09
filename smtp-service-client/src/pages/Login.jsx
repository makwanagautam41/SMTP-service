import React, { useState } from "react";
import { useNavigate, useSearchParams, Navigate, Link } from "react-router-dom";
import { IconAlertCircle, IconArrowRight, IconLoader2, IconMail } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useAuthStore, selectUser } from "@/stores/useAuthStore";
import { useLoginMutation } from "@/hooks/useAuthQueries";

export default function Login() {
  const user = useAuthStore(selectUser);
  const loginMutation = useLoginMutation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirectPath = searchParams.get("redirect") || "/dashboard";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  if (user) return <Navigate to={redirectPath} replace />;

  const validatePassword = (pwd) => {
    if (pwd.length < 8) return "Password must be at least 8 characters";
    if (!/[A-Z]/.test(pwd)) return "Password must contain at least one uppercase letter";
    if (!/[a-z]/.test(pwd)) return "Password must contain at least one lowercase letter";
    if (!/[0-9]/.test(pwd)) return "Password must contain at least one number";
    if (!/[^A-Za-z0-9]/.test(pwd)) return "Password must contain at least one special character";
    return null;
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    setError("");
    const pwdError = validatePassword(password);
    if (pwdError) {
      setError(pwdError);
      return;
    }
    try {
      await loginMutation.mutateAsync({ email: email.trim().toLowerCase(), password });
      navigate(redirectPath, { replace: true });
    } catch (err) {
      setError(err.message || "Invalid credentials");
    }
  };

  return (
    <div className="min-h-[calc(100vh-3.5rem)] flex">
      <div className="flex-1 flex items-center justify-center px-4 sm:px-8 py-12">
        <div className="w-full max-w-sm space-y-6">
          <div>
            <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground mb-2">
              Account
            </p>
            <h1 className="text-3xl font-semibold tracking-tight text-foreground mb-1.5">
              Sign in to SMTPLite
            </h1>
            <p className="text-muted-foreground text-sm">
              Access your delivery dashboard, API keys, and SMTP credentials.
            </p>
          </div>

          <form onSubmit={onSubmit} className="space-y-4">
            {error && (
              <Alert variant="destructive">
                <IconAlertCircle className="size-4" />
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="email">Email address</Label>
              <Input
                id="email"
                type="email"
                placeholder="you@company.com"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between items-center">
                <Label htmlFor="password">Password</Label>
                <Link
                  to="/forgot-password"
                  className="text-xs text-muted-foreground hover:text-foreground transition-colors"
                >
                  Forgot password?
                </Link>
              </div>
              <Input
                id="password"
                type="password"
                placeholder="Enter password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            <Button type="submit" disabled={loginMutation.isPending} className="w-full gap-1.5">
              {loginMutation.isPending ? (
                <>
                  <IconLoader2 className="size-4 animate-spin" />
                  Signing in...
                </>
              ) : (
                <>
                  Sign in
                  <IconArrowRight className="size-4" />
                </>
              )}
            </Button>

            <p className="text-center text-sm text-muted-foreground">
              Need an account?{" "}
              <Link to="/register" className="text-foreground font-medium hover:underline">
                Create account
              </Link>
            </p>
          </form>
        </div>
      </div>

      <div className="hidden lg:flex flex-1 flex-col items-center justify-center bg-muted/40 border-l border-border px-12 py-12">
        <div className="max-w-sm text-center space-y-4">
          <div className="size-12 mx-auto rounded-lg bg-foreground text-background flex items-center justify-center">
            <IconMail className="size-6" />
          </div>
          <h2 className="text-2xl font-semibold tracking-tight text-foreground">
            Isolated SMTP routing with real-time observability.
          </h2>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Configure sender credentials once, issue scoped API keys, and monitor every message
            transition via SSE.
          </p>
        </div>
      </div>
    </div>
  );
}
