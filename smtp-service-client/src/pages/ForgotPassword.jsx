import React, { useState } from "react";
import { Link } from "react-router-dom";
import { IconAlertCircle, IconArrowLeft, IconCircleCheck, IconLoader2 } from "@tabler/icons-react";
import { useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { authEndpoints } from "@/lib/endpoints";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [step, setStep] = useState("request");
  const [message, setMessage] = useState("");

  const mutation = useMutation({
    mutationFn: (targetEmail) => authEndpoints.forgotPassword(targetEmail),
    onSuccess: (data) => {
      setMessage(
        data?.message || "If an account exists for that email, a password reset link has been sent."
      );
      setStep("success");
    },
    onError: (err) => {
      setMessage(err.message || "Unable to send reset link");
    },
  });

  const onSubmit = (e) => {
    e.preventDefault();
    setMessage("");
    mutation.mutate(email.trim().toLowerCase());
  };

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
            {step === "request" ? "Reset password" : "Check your email"}
          </h1>
          <p className="text-sm text-muted-foreground">
            {step === "request"
              ? "Enter your account email and we will send a password reset link."
              : "Follow the link in your email to choose a new password."}
          </p>
        </div>

        {step === "request" ? (
          <form onSubmit={onSubmit} className="space-y-4">
            {message && (
              <Alert variant="destructive">
                <IconAlertCircle className="size-4" />
                <AlertDescription>{message}</AlertDescription>
              </Alert>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="email">Email address</Label>
              <Input
                id="email"
                type="email"
                placeholder="you@company.com"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <Button type="submit" disabled={mutation.isPending} className="w-full gap-1.5">
              {mutation.isPending && <IconLoader2 className="size-4 animate-spin" />}
              {mutation.isPending ? "Sending..." : "Send reset link"}
            </Button>
          </form>
        ) : (
          <div className="space-y-4">
            <Alert>
              <IconCircleCheck className="size-4" />
              <AlertDescription>{message}</AlertDescription>
            </Alert>
            <Button asChild variant="outline" className="w-full">
              <Link to="/login">Back to login</Link>
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
