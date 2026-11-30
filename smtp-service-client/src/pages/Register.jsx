import React, { useState } from "react";
import { useAuth } from "../context/AuthContext";
import { useNavigate, Link } from "react-router-dom";
import { motion } from "motion/react";
import { Rocket, AlertCircle, ArrowRight, CheckCircle2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const Register = () => {
  const { handleRegister } = useAuth();
  const navigate = useNavigate();

  const [name, setName]       = useState("");
  const [email, setEmail]     = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [success, setSuccess] = useState(false);

  const validatePassword = (pwd) => {
    if (pwd.length < 8)             return "Password must be at least 8 characters";
    if (!/[A-Z]/.test(pwd))         return "Password must contain at least one uppercase letter";
    if (!/[a-z]/.test(pwd))         return "Password must contain at least one lowercase letter";
    if (!/[0-9]/.test(pwd))         return "Password must contain at least one number";
    if (!/[^A-Za-z0-9]/.test(pwd))  return "Password must contain at least one special character";
    return null;
  };

  const validateEmail = (em) => {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) return "Please enter a valid email address";
    return null;
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    setMessage(""); setSuccess(false);
    if (!name.trim()) { setMessage("Full name is required"); return; }
    const emailErr = validateEmail(email);
    if (emailErr) { setMessage(emailErr); return; }
    const pwdErr = validatePassword(password);
    if (pwdErr) { setMessage(pwdErr); return; }
    setLoading(true);
    const result = await handleRegister(name, email, password);
    if (result.success) {
      setSuccess(true);
      setMessage("Registration successful! Please check your email to verify your account (check inbox or spam).");
      setTimeout(() => navigate("/login"), 3000);
    } else {
      setMessage(result.message);
    }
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
              Create an account
            </h1>
            <p className="text-muted-foreground text-sm">
              Get started with SMTPLite. No credit card required.
            </p>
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
              <Label htmlFor="name">Full name</Label>
              <Input id="name" type="text" placeholder="Ada Lovelace" required value={name} onChange={(e) => setName(e.target.value)} />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="email">Email address</Label>
              <Input id="email" type="email" placeholder="ada@example.com" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="password">Password</Label>
              <Input id="password" type="password" placeholder="••••••••" required autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
              <p className="text-[11px] text-muted-foreground">Min 8 chars, upper, lower, number & special character.</p>
            </div>

            <Button type="submit" disabled={loading} className="w-full mt-2">
              {loading
                ? <><Loader2 size={16} className="animate-spin" /> Creating account…</>
                : <>Create account <ArrowRight size={15} /></>}
            </Button>

            <p className="text-center text-sm text-muted-foreground mt-2">
              Already have an account?{" "}
              <Link to="/login" className="text-foreground font-medium hover:underline">
                Sign in instead
              </Link>
            </p>
          </form>
        </motion.div>
      </div>

      {/* Right decorative pane — desktop only */}
      <div className="hidden lg:flex flex-1 items-center justify-center bg-muted border-l border-border px-12 py-16">
        <motion.div
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.7, delay: 0.15, ease: "easeOut" }}
          className="max-w-sm"
        >
          <div className="w-16 h-16 rounded-xl bg-foreground text-background flex items-center justify-center mb-6">
            <Rocket size={28} />
          </div>
          <blockquote className="text-2xl font-semibold tracking-tight text-foreground leading-snug mb-6">
            "Since integrating SMTPLite, our deliverability rates have skyrocketed."
          </blockquote>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-border overflow-hidden">
              <img src="https://api.dicebear.com/7.x/avataaars/svg?seed=Felix" alt="" className="w-full h-full object-cover" />
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground">Jane Doe</p>
              <p className="text-xs text-muted-foreground">Lead Engineer, TechStartup</p>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
};

export default Register;
