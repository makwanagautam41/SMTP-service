import React, { useState, useEffect } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import { Lock, AlertCircle, CheckCircle2, ArrowRight, Eye, EyeOff, ArrowLeft, Loader2 } from "lucide-react";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";

const ResetPassword = () => {
  const { token }    = useParams();
  const navigate     = useNavigate();

  const [password, setPassword]           = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword]   = useState(false);
  const [loading, setLoading]             = useState(false);
  const [message, setMessage]             = useState("");
  const [success, setSuccess]             = useState(false);
  const [tokenValid, setTokenValid]       = useState(null);
  const [checkingToken, setCheckingToken] = useState(true);

  useEffect(() => {
    const verifyToken = async () => {
      const { verifyResetToken } = await import("../services/authServices.js");
      const result = await verifyResetToken(token);
      setTokenValid(result.success);
      setCheckingToken(false);
      if (!result.success) setMessage(result.message);
    };
    verifyToken();
  }, [token]);

  const validatePassword = (pwd) => {
    if (pwd.length < 8)             return "Password must be at least 8 characters";
    if (!/[A-Z]/.test(pwd))         return "Password must contain at least one uppercase letter";
    if (!/[a-z]/.test(pwd))         return "Password must contain at least one lowercase letter";
    if (!/[0-9]/.test(pwd))         return "Password must contain at least one number";
    if (!/[^A-Za-z0-9]/.test(pwd))  return "Password must contain at least one special character";
    return null;
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    setMessage(""); setSuccess(false);
    const pwdError = validatePassword(password);
    if (pwdError) { setMessage(pwdError); return; }
    if (password !== confirmPassword) { setMessage("Passwords do not match"); return; }
    setLoading(true);
    const { resetPassword } = await import("../services/authServices.js");
    const result = await resetPassword(token, password);
    if (result.success) {
      setSuccess(true);
      setMessage("Password reset successfully! Redirecting to login…");
      setTimeout(() => navigate("/login"), 2000);
    } else {
      setMessage(result.message);
    }
    setLoading(false);
  };

  /* Loading state */
  if (checkingToken) {
    return (
      <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-4">
        <div className="w-full max-w-sm space-y-3">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-4 w-48" />
        </div>
      </div>
    );
  }

  /* Invalid token */
  if (!tokenValid) {
    return (
      <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-4">
        <div className="w-full max-w-sm text-center">
          <div className="w-12 h-12 rounded-full bg-destructive/10 flex items-center justify-center mx-auto mb-4">
            <AlertCircle size={22} className="text-destructive" />
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground mb-2">Invalid or expired link</h1>
          <p className="text-sm text-muted-foreground mb-6">{message}</p>
          <Button asChild className="w-full">
            <Link to="/forgot-password">Request a new link</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-4 py-16">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-sm"
      >
        <Link to="/login" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors mb-8">
          <ArrowLeft size={14} /> Back to login
        </Link>

        <div className="mb-8">
          <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground mb-3">Account</p>
          <h1 className="text-4xl font-semibold tracking-tight text-foreground mb-2">Set new password</h1>
          <p className="text-sm text-muted-foreground">Choose a strong password for your account.</p>
        </div>

        <form onSubmit={onSubmit} className="flex flex-col gap-4">
          {message && (
            <motion.div
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              className={[
                "flex items-start gap-2 rounded-lg border px-3 py-2.5 text-sm",
                success
                  ? "border-green-500/30 bg-green-500/10 text-green-600 dark:text-green-400"
                  : "border-destructive/30 bg-destructive/10 text-destructive",
              ].join(" ")}
            >
              {success
                ? <CheckCircle2 size={15} className="flex-shrink-0 mt-0.5" />
                : <AlertCircle  size={15} className="flex-shrink-0 mt-0.5" />}
              <span>{message}</span>
            </motion.div>
          )}

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="password">New password</Label>
            <div className="relative">
              <Input
                id="password"
                type={showPassword ? "text" : "password"}
                placeholder="••••••••"
                required
                className="pr-10"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                onClick={() => setShowPassword((s) => !s)}
              >
                {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
            <p className="text-[11px] text-muted-foreground">Min 8 chars, upper, lower, number & special character.</p>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="confirm">Confirm password</Label>
            <Input
              id="confirm"
              type="password"
              placeholder="••••••••"
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
          </div>

          <Button type="submit" disabled={loading} className="w-full mt-2">
            {loading
              ? <><Loader2 size={16} className="animate-spin" /> Resetting…</>
              : <>Reset password <ArrowRight size={15} /></>}
          </Button>
        </form>
      </motion.div>
    </div>
  );
};

export default ResetPassword;
