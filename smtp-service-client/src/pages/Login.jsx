import React, { useState } from "react";
import { useAuth } from "../context/AuthContext";
import { useNavigate, useSearchParams, Navigate, Link } from "react-router-dom";
import { motion } from "motion/react";
import { Mail, Sparkles, AlertCircle, ArrowRight, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";

const Login = () => {
  const { user, handleLogin } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirectPath = searchParams.get("redirect") || "/dashboard";

  const [email, setEmail]       = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading]   = useState(false);
  const [error, setError]       = useState("");

  const validatePassword = (pwd) => {
    if (pwd.length < 8)              return "Password must be at least 8 characters";
    if (!/[A-Z]/.test(pwd))          return "Password must contain at least one uppercase letter";
    if (!/[a-z]/.test(pwd))          return "Password must contain at least one lowercase letter";
    if (!/[0-9]/.test(pwd))          return "Password must contain at least one number";
    if (!/[^A-Za-z0-9]/.test(pwd))   return "Password must contain at least one special character";
    return null;
  };

  if (user) return <Navigate to={redirectPath} replace />;

  const onSubmit = async (e) => {
    e.preventDefault();
    setError("");
    const pwdError = validatePassword(password);
    if (pwdError) { setError(pwdError); return; }
    setLoading(true);
    const result = await handleLogin(email, password);
    if (result.success) navigate(redirectPath, { replace: true });
    else setError(result.message);
    setLoading(false);
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] flex">
      {/* Form pane */}
      <div className="flex-1 flex items-center justify-center px-4 sm:px-8 py-16">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
          className="w-full max-w-sm"
        >
          <div className="mb-8">
            <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground mb-3">
              Account
            </p>
            <h1 className="text-4xl font-semibold tracking-tight text-foreground mb-2">
              Welcome back
            </h1>
            <p className="text-muted-foreground text-sm">
              Enter your credentials to access your dashboard.
            </p>
          </div>

          <form onSubmit={onSubmit} className="flex flex-col gap-4">
            {error && (
              <motion.div
                initial={{ opacity: 0, scale: 0.97 }}
                animate={{ opacity: 1, scale: 1 }}
                className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-sm text-destructive"
              >
                <AlertCircle size={15} className="flex-shrink-0" />
                {error}
              </motion.div>
            )}

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="email">Email address</Label>
              <Input
                id="email"
                type="email"
                placeholder="you@example.com"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div className="flex flex-col gap-1.5">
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
                placeholder="••••••••"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            <Button type="submit" disabled={loading} className="w-full mt-2">
              {loading ? (
                <><Loader2 size={16} className="animate-spin" /> Authenticating…</>
              ) : (
                <>Sign in <ArrowRight size={15} /></>
              )}
            </Button>

            <p className="text-center text-sm text-muted-foreground mt-2">
              Don't have an account?{" "}
              <Link to="/register" className="text-foreground font-medium hover:underline">
                Sign up for free
              </Link>
            </p>
          </form>
        </motion.div>
      </div>

      {/* Right decorative pane — desktop only */}
      <div className="hidden lg:flex flex-1 flex-col items-center justify-center bg-muted border-l border-border px-12 py-16">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.7, delay: 0.15, ease: "easeOut" }}
          className="max-w-sm text-center"
        >
          <div className="w-16 h-16 mx-auto rounded-xl bg-foreground text-background flex items-center justify-center mb-6">
            <Sparkles size={28} />
          </div>
          <h2 className="text-3xl font-semibold tracking-tight text-foreground mb-4">
            Build powerful email workflows in minutes.
          </h2>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Join thousands of developers prioritising deliverability, speed, and
            modern architectural standards.
          </p>
        </motion.div>
      </div>
    </div>
  );
};

export default Login;
