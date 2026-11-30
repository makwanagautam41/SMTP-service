import React, { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { motion } from "motion/react";
import { CheckCircle2, Loader2, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";

const VerifyAccount = () => {
  const { verifyAccount } = useAuth();
  const { token }  = useParams();
  const navigate   = useNavigate();
  const [loading, setLoading]   = useState(true);
  const [verified, setVerified] = useState(false);

  useEffect(() => {
    if (!token) { setLoading(false); return; }
    (async () => {
      const result = await verifyAccount(token);
      setVerified(result?.success ?? false);
      setLoading(false);
    })();
  }, []);

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-4">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="w-full max-w-sm border border-border rounded-lg p-8 text-center bg-card"
      >
        <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground mb-6">
          Account verification
        </p>

        {loading ? (
          <div className="flex flex-col items-center gap-3">
            <Loader2 size={32} className="animate-spin text-muted-foreground" />
            <p className="text-sm text-muted-foreground">Verifying your account…</p>
          </div>
        ) : verified ? (
          <div className="flex flex-col items-center gap-4">
            <div className="w-14 h-14 rounded-full bg-green-500/10 flex items-center justify-center">
              <CheckCircle2 size={28} className="text-green-500" />
            </div>
            <div>
              <h1 className="text-xl font-semibold tracking-tight text-foreground mb-1">Account verified!</h1>
              <p className="text-sm text-muted-foreground">Your account has been verified successfully.</p>
            </div>
            <Button onClick={() => navigate("/login")} className="w-full mt-2">
              Go to login
            </Button>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-4">
            <div className="w-14 h-14 rounded-full bg-destructive/10 flex items-center justify-center">
              <XCircle size={28} className="text-destructive" />
            </div>
            <div>
              <h1 className="text-xl font-semibold tracking-tight text-foreground mb-1">Verification failed</h1>
              <p className="text-sm text-muted-foreground">The link may be invalid or expired. Please try again.</p>
            </div>
            <Button asChild variant="outline" className="w-full">
              <a href="/register">Back to register</a>
            </Button>
          </div>
        )}
      </motion.div>
    </div>
  );
};

export default VerifyAccount;
