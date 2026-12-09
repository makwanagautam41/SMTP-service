import React from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { IconCircleCheck, IconCircleX, IconLoader2 } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { authEndpoints } from "@/lib/endpoints";

export default function VerifyAccount() {
  const { token } = useParams();
  const navigate = useNavigate();

  const query = useQuery({
    queryKey: ["auth", "verify-account", token],
    queryFn: () => authEndpoints.verifyAccount(token),
    enabled: Boolean(token),
    retry: false,
  });

  return (
    <div className="min-h-[calc(100vh-3.5rem)] flex items-center justify-center px-4">
      <Card className="w-full max-w-sm text-center">
        <CardContent className="pt-8 pb-8 space-y-5">
          <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground">
            Account Verification
          </p>

          {query.isLoading ? (
            <div className="flex flex-col items-center gap-3 py-4">
              <IconLoader2 className="size-8 animate-spin text-muted-foreground" />
              <p className="text-sm text-muted-foreground">Verifying your email address...</p>
            </div>
          ) : query.isSuccess ? (
            <div className="flex flex-col items-center gap-4">
              <div className="size-12 rounded-full bg-muted border border-border flex items-center justify-center">
                <IconCircleCheck className="size-6 text-foreground" />
              </div>
              <div>
                <h1 className="text-xl font-semibold tracking-tight text-foreground mb-1">
                  Account verified
                </h1>
                <p className="text-sm text-muted-foreground">
                  {query.data?.message || "Your account is verified and ready to use."}
                </p>
              </div>
              <Button onClick={() => navigate("/login")} className="w-full">
                Sign in
              </Button>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-4">
              <div className="size-12 rounded-full bg-destructive/10 flex items-center justify-center">
                <IconCircleX className="size-6 text-destructive" />
              </div>
              <div>
                <h1 className="text-xl font-semibold tracking-tight text-foreground mb-1">
                  Verification failed
                </h1>
                <p className="text-sm text-muted-foreground">
                  {query.error?.message || "The verification link is invalid or expired."}
                </p>
              </div>
              <Button asChild variant="outline" className="w-full">
                <Link to="/register">Back to registration</Link>
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
