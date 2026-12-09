import React, { useState } from "react";
import { useNavigate, Link, Navigate } from "react-router-dom";
import {
  IconAlertCircle,
  IconArrowRight,
  IconCircleCheck,
  IconLoader2,
  IconShieldLock,
} from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useAuthStore, selectUser } from "@/stores/useAuthStore";
import { useRegisterMutation } from "@/hooks/useAuthQueries";

export default function Register() {
  const user = useAuthStore(selectUser);
  const registerMutation = useRegisterMutation();
  const navigate = useNavigate();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [success, setSuccess] = useState(false);

  if (user) return <Navigate to="/dashboard" replace />;

  const validatePassword = (pwd) => {
    if (pwd.length < 8) return "Password must be at least 8 characters";
    if (!/[A-Z]/.test(pwd)) return "Password must contain at least one uppercase letter";
    if (!/[a-z]/.test(pwd)) return "Password must contain at least one lowercase letter";
    if (!/[0-9]/.test(pwd)) return "Password must contain at least one number";
    if (!/[^A-Za-z0-9]/.test(pwd)) return "Password must contain at least one special character";
    return null;
  };

  const validateEmail = (em) => {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) return "Please enter a valid email address";
    return null;
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    setMessage("");
    setSuccess(false);

    if (!name.trim()) {
      setMessage("Full name is required");
      return;
    }
    const emailErr = validateEmail(email.trim());
    if (emailErr) {
      setMessage(emailErr);
      return;
    }
    const pwdErr = validatePassword(password);
    if (pwdErr) {
      setMessage(pwdErr);
      return;
    }

    try {
      const data = await registerMutation.mutateAsync({
        name: name.trim(),
        email: email.trim().toLowerCase(),
        password,
      });
      setSuccess(true);
      setMessage(
        data?.message ||
          "Account created. Check your inbox to verify your email address before signing in."
      );
      setTimeout(() => navigate("/login"), 3000);
    } catch (err) {
      setMessage(err.message || "Registration failed");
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
              Create your account
            </h1>
            <p className="text-muted-foreground text-sm">
              Set up your SMTPLite workspace to manage SMTP credentials, API keys, and templates.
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
              <Label htmlFor="name">Full name</Label>
              <Input
                id="name"
                type="text"
                placeholder="Alex Morgan"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="email">Email address</Label>
              <Input
                id="email"
                type="email"
                placeholder="alex@company.com"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                placeholder="Minimum 8 characters"
                required
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <p className="text-[11px] text-muted-foreground">
                Require 8+ characters with uppercase, lowercase, digit, and symbol.
              </p>
            </div>

            <Button type="submit" disabled={registerMutation.isPending} className="w-full gap-1.5">
              {registerMutation.isPending ? (
                <>
                  <IconLoader2 className="size-4 animate-spin" />
                  Creating account...
                </>
              ) : (
                <>
                  Create account
                  <IconArrowRight className="size-4" />
                </>
              )}
            </Button>

            <p className="text-center text-sm text-muted-foreground">
              Already registered?{" "}
              <Link to="/login" className="text-foreground font-medium hover:underline">
                Sign in
              </Link>
            </p>
          </form>
        </div>
      </div>

      <div className="hidden lg:flex flex-1 flex-col items-center justify-center bg-muted/40 border-l border-border px-12 py-12">
        <div className="max-w-sm text-center space-y-4">
          <div className="size-12 mx-auto rounded-lg bg-foreground text-background flex items-center justify-center">
            <IconShieldLock className="size-6" />
          </div>
          <h2 className="text-2xl font-semibold tracking-tight text-foreground">
            AES-256-GCM credential protection built in.
          </h2>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Connect multiple sender accounts, issue scoped API keys per environment, and stream
            live delivery statuses without writing boilerplate SMTP handlers.
          </p>
        </div>
      </div>
    </div>
  );
}
