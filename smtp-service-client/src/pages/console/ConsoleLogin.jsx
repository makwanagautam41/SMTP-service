import React, { useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import {
  IconArrowLeft,
  IconLock,
  IconMail,
  IconShieldCheck,
} from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "@/components/ui/input-otp";
import {
  useConsoleRequestOtpMutation,
  useConsoleVerifyOtpMutation,
} from "@/hooks/useConsoleQueries";
import { getConsoleToken } from "@/lib/api-client";

export default function ConsoleLogin() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirect = searchParams.get("redirect") || "/console";
  const [step, setStep] = useState("credentials");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [maskedEmail, setMaskedEmail] = useState("");
  const [method, setMethod] = useState("email");
  const [trustDevice, setTrustDevice] = useState(false);
  const [error, setError] = useState("");

  const requestOtp = useConsoleRequestOtpMutation();
  const verifyOtp = useConsoleVerifyOtpMutation();

  if (getConsoleToken()) {
    return <Navigate to={redirect} replace />;
  }

  const onSubmitCredentials = async (event) => {
    event.preventDefault();
    setError("");
    try {
      const data = await requestOtp.mutateAsync({
        email: email.trim().toLowerCase(),
        password,
      });
      if (data?.token) {
        navigate(redirect, { replace: true });
        return;
      }
      setMaskedEmail(data?.maskedEmail || "");
      setMethod(data?.method || "email");
      setStep("otp");
    } catch (err) {
      setError(err.message || "Unable to start console login");
    }
  };

  const onSubmitOtp = async (event) => {
    event.preventDefault();
    setError("");
    if (otp.length !== 6) {
      setError(
        method === "authenticator"
          ? "Enter the 6-digit code from your authenticator app"
          : "Enter the 6-digit code from your email",
      );
      return;
    }
    try {
      await verifyOtp.mutateAsync({
        email: email.trim().toLowerCase(),
        otp,
        trustDevice: method === "authenticator" && trustDevice,
      });
      navigate(redirect, { replace: true });
    } catch (err) {
      setError(err.message || "Invalid or expired code");
    }
  };

  const resend = async () => {
    setError("");
    try {
      const data = await requestOtp.mutateAsync({
        email: email.trim().toLowerCase(),
        password,
      });
      if (data?.token) {
        navigate(redirect, { replace: true });
        return;
      }
      setMethod(data?.method || "email");
      setMaskedEmail(data?.maskedEmail || "");
    } catch (err) {
      setError(err.message || "Unable to resend code");
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-md flex-col px-4 py-14 md:py-20">
      <div className="mb-6 text-center">
        <div className="mx-auto mb-4 grid size-11 place-items-center rounded-xl border border-border bg-foreground text-background">
          <IconShieldCheck className="size-5" />
        </div>
        <Badge variant="outline" className="mb-3 font-mono text-[10px] uppercase tracking-widest">
          Restricted area
        </Badge>
        <h1 className="text-2xl font-semibold tracking-tight">Administrative console</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Sessions lock after five minutes without activity and end after twelve hours.
          Authenticator sign-in can remember this browser for thirty days.
        </p>
      </div>

      <Card className="shadow-xs">
        <CardHeader className="border-b border-border">
          <CardTitle className="text-base">
            {step === "credentials" ? "Sign in" : "Verify your identity"}
          </CardTitle>
          <CardDescription>
            {step === "credentials"
              ? "Only accounts with employee, admin, or administrative access can continue."
              : method === "authenticator"
                ? "Enter the current six-digit code from your authenticator app."
                : `A six-digit code was sent${maskedEmail ? ` to ${maskedEmail}` : ""}. It expires in five minutes.`}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5 pt-5">
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {step === "credentials" ? (
            <form onSubmit={onSubmitCredentials} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="console-email">Work email</Label>
                <div className="relative">
                  <IconMail className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="console-email"
                    type="email"
                    autoComplete="email"
                    placeholder="you@company.com"
                    className="pl-9"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    required
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="console-password">Password</Label>
                <div className="relative">
                  <IconLock className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="console-password"
                    type="password"
                    autoComplete="current-password"
                    placeholder="••••••••"
                    className="pl-9"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    required
                  />
                </div>
              </div>
              <Button
                type="submit"
                className="w-full"
                disabled={requestOtp.isPending}
              >
                {requestOtp.isPending ? "Verifying…" : "Continue"}
              </Button>
            </form>
          ) : (
            <form onSubmit={onSubmitOtp} className="space-y-5">
              <div className="flex justify-center">
                <InputOTP
                  value={otp}
                  onChange={setOtp}
                  maxLength={6}
                  aria-label="Six digit verification code"
                >
                  <InputOTPGroup>
                    {[0, 1, 2, 3, 4, 5].map((index) => (
                      <InputOTPSlot key={index} index={index} />
                    ))}
                  </InputOTPGroup>
                </InputOTP>
              </div>
              {method === "authenticator" && (
                <div className="flex items-start gap-2">
                  <Checkbox
                    id="trust-console-device"
                    checked={trustDevice}
                    onCheckedChange={(checked) => setTrustDevice(checked === true)}
                  />
                  <Label
                    htmlFor="trust-console-device"
                    className="text-xs leading-relaxed text-muted-foreground"
                  >
                    Do not ask for an authenticator code on this browser for 30 days.
                    Only select this on a private device.
                  </Label>
                </div>
              )}
              <Button type="submit" className="w-full" disabled={verifyOtp.isPending}>
                {verifyOtp.isPending ? "Checking…" : "Unlock console"}
              </Button>
              <div className="flex items-center justify-between text-xs">
                <button
                  type="button"
                  className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground"
                  onClick={() => {
                    setStep("credentials");
                    setOtp("");
                    setMethod("email");
                    setTrustDevice(false);
                    setError("");
                  }}
                >
                  <IconArrowLeft className="size-3.5" />
                  Use another account
                </button>
                {method === "email" ? (
                  <button
                    type="button"
                    className="text-muted-foreground hover:text-foreground"
                    onClick={resend}
                    disabled={requestOtp.isPending}
                  >
                    Resend code
                  </button>
                ) : (
                  <span className="text-muted-foreground">
                    {maskedEmail ? `Account ${maskedEmail}` : "Authenticator verification"}
                  </span>
                )}
              </div>
            </form>
          )}

          <p className="text-center text-[11px] leading-relaxed text-muted-foreground">
            Not an administrator?{" "}
            <Link to="/contact" className="text-foreground underline underline-offset-4">
              Contact support
            </Link>{" "}
            or return to your{" "}
            <Link to="/dashboard" className="text-foreground underline underline-offset-4">
              dashboard
            </Link>
            .
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
