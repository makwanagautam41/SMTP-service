import React, { useState } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  IconAlertCircle,
  IconArrowLeft,
  IconArrowRight,
  IconCircleCheck,
  IconEye,
  IconEyeOff,
  IconLoader2,
} from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { authEndpoints } from "@/lib/endpoints";

export default function ResetPassword() {
  const { token } = useParams();
  const navigate = useNavigate();

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState("");
  const [success, setSuccess] = useState(false);

  const tokenQuery = useQuery({
    queryKey: ["auth", "verify-reset-token", token],
    queryFn: () => authEndpoints.verifyResetToken(token),
    enabled: Boolean(token),
    retry: false,
  });

  const resetMutation = useMutation({
    mutationFn: (pwd) => authEndpoints.resetPassword(token, pwd),
    onSuccess: () => {
      setSuccess(true);
      setMessage("Password reset successfully. Redirecting to sign in...");
      setTimeout(() => navigate("/login"), 2000);
    },
    onError: (err) => {
      setMessage(err.message || "Failed to reset password");
    },
  });

  const validatePassword = (pwd) => {
    if (pwd.length < 8) return "Password must be at least 8 characters";
    if (!/[A-Z]/.test(pwd)) return "Password must contain at least one uppercase letter";
    if (!/[a-z]/.test(pwd)) return "Password must contain at least one lowercase letter";
    if (!/[0-9]/.test(pwd)) return "Password must contain at least one number";
    if (!/[^A-Za-z0-9]/.test(pwd)) return "Password must contain at least one special character";
    return null;
  };

  const onSubmit = (e) => {
    e.preventDefault();
    setMessage("");
    setSuccess(false);
    const pwdError = validatePassword(password);
    if (pwdError) {
      setMessage(pwdError);
      return;
    }
    if (password !== confirmPassword) {
      setMessage("Passwords do not match");
      return;
    }
    resetMutation.mutate(password);
  };

  if (tokenQuery.isLoading) {
    return (
      <div className="min-h-[calc(100vh-3.5rem)] flex items-center justify-center px-4">
        <div className="w-full max-w-sm space-y-3">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-4 w-48" />
        </div>
      </div>
    );
  }

  if (tokenQuery.isError || !token) {
    return (
      <div className="min-h-[calc(100vh-3.5rem)] flex items-center justify-center px-4">
        <div className="w-full max-w-sm text-center space-y-4">
          <div className="size-12 rounded-full bg-destructive/10 flex items-center justify-center mx-auto">
            <IconAlertCircle className="size-6 text-destructive" />
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Invalid or expired link
          </h1>
          <p className="text-sm text-muted-foreground">
            {tokenQuery.error?.message || "This reset token is no longer valid."}
          </p>
          <Button asChild className="w-full">
            <Link to="/forgot-password">Request a new link</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-3.5rem)] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm space-y-6">
        <Link
          to="/login"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          <IconArrowLeft className="size-4" /> Back to login
        </Link>

        <div>
          <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground mb-2">
            Account Recovery
          </p>
          <h1 className="text-3xl font-semibold tracking-tight text-foreground mb-1.5">
            Set new password
          </h1>
          <p className="text-sm text-muted-foreground">
            Choose a strong password for your account.
          </p>
        </div>

        <form onSubmit={onSubmit} className="space-y-4">
          {message && (
            <Alert variant={success ? "default" : "destructive"}>
              {success ? (
                <IconCircleCheck className="size-4" />
              ) : (
                <IconAlertCircle className="size-4" />
              )}
              <AlertDescription>{message}</AlertDescription>
            </Alert>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="password">New password</Label>
            <div className="relative">
              <Input
                id="password"
                type={showPassword ? "text" : "password"}
                placeholder="Enter new password"
                required
                className="pr-10"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                onClick={() => setShowPassword((s) => !s)}
                aria-label="Toggle password visibility"
              >
                {showPassword ? (
                  <IconEyeOff className="size-4" />
                ) : (
                  <IconEye className="size-4" />
                )}
              </button>
            </div>
            <p className="text-[11px] text-muted-foreground">
              Require 8+ characters with uppercase, lowercase, digit, and symbol.
            </p>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="confirm">Confirm password</Label>
            <Input
              id="confirm"
              type="password"
              placeholder="Confirm new password"
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
          </div>

          <Button type="submit" disabled={resetMutation.isPending} className="w-full gap-1.5">
            {resetMutation.isPending ? (
              <>
                <IconLoader2 className="size-4 animate-spin" />
                Updating...
              </>
            ) : (
              <>
                Reset password
                <IconArrowRight className="size-4" />
              </>
            )}
          </Button>
        </form>
      </div>
    </div>
  );
}
