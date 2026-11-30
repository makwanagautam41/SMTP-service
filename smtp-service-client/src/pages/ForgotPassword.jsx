import React, { useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Mail, AlertCircle, CheckCircle2, ArrowLeft, Loader2 } from "lucide-react";
import { forgotPassword } from "../services/authServices.js";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const ForgotPassword = () => {
  const [email, setEmail]   = useState("");
  const [step, setStep]     = useState("request"); // "request" | "success"
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const onSubmit = async (e) => {
    e.preventDefault();
    setMessage("");
    setLoading(true);
    const result = await forgotPassword(email);
    if (result.success) {
      setMessage(result.data.message || "If an account exists, a password reset email will be sent.");
      setStep("success");
    } else {
      setMessage(result.message);
    }
    setLoading(false);
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-4 py-16">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-sm"
      >
        <Link
          to="/login"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors mb-8"
        >
          <ArrowLeft size={14} /> Back to login
        </Link>

        <div className="mb-8">
          <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground mb-3">
            Account
          </p>
          <h1 className="text-4xl font-semibold tracking-tight text-foreground mb-2">
            {step === "request" ? "Forgot password?" : "Check your email"}
          </h1>
          <p className="text-sm text-muted-foreground">
            {step === "request"
              ? "Enter your email and we'll send you a reset link."
              : "We've sent a password reset link to your inbox."}
          </p>
        </div>

        {step === "request" ? (
          <form onSubmit={onSubmit} className="flex flex-col gap-4">
            {message && (
              <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-sm text-destructive">
                <AlertCircle size={15} className="flex-shrink-0" />
                {message}
              </div>
            )}
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="email">Email address</Label>
              <Input
                id="email"
                type="email"
                placeholder="you@example.com"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <Button type="submit" disabled={loading} className="w-full mt-2">
              {loading
                ? <><Loader2 size={16} className="animate-spin" /> Sending…</>
                : "Send reset link"}
            </Button>
          </form>
        ) : (
          <div className="flex flex-col gap-4">
            <div className="flex items-start gap-2 rounded-lg border border-green-500/30 bg-green-500/10 px-3 py-2.5 text-sm text-green-600 dark:text-green-400">
              <CheckCircle2 size={15} className="flex-shrink-0 mt-0.5" />
              <span>{message}</span>
            </div>
            <Button asChild variant="outline" className="w-full">
              <Link to="/login">Back to login</Link>
            </Button>
          </div>
        )}
      </motion.div>
    </div>
  );
};

export default ForgotPassword;
