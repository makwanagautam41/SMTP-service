import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  IconCheck,
  IconLayoutDashboard,
  IconLoader2,
  IconLogout,
  IconMail,
  IconPencil,
  IconShieldCheck,
  IconUser,
} from "@tabler/icons-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSeparator,
  InputOTPSlot,
} from "@/components/ui/input-otp";
import PageHeader from "@/components/site/page-header";
import { ErrorState, PageLoadingSkeleton } from "@/components/shared/StateViews";
import {
  useLogoutMutation,
  useRequestEmailOtpMutation,
  useSessionQuery,
  useUpdateProfileMutation,
  useVerifyEmailOtpMutation,
} from "@/hooks/useAuthQueries";
import { useRouteQuery } from "@/hooks/useRouteQueryParam";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function Profile() {
  const navigate = useNavigate();
  const { getParam, setParams } = useRouteQuery();
  const { data: user, isLoading, isError, refetch, isFetching } = useSessionQuery();
  const updateProfileMutation = useUpdateProfileMutation();
  const requestOtpMutation = useRequestEmailOtpMutation();
  const verifyOtpMutation = useVerifyEmailOtpMutation();
  const logoutMutation = useLogoutMutation();

  const emailDialogOpen = getParam("modal") === "change-email";
  const emailStep = getParam("step", "request") === "verify" ? "verify" : "request";

  const [nameInput, setNameInput] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (user?.name) {
      setNameInput(user.name);
    }
  }, [user?.name]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  if (isLoading) {
    return <PageLoadingSkeleton />;
  }

  if (isError || !user) {
    return (
      <div className="mx-auto w-full max-w-4xl px-4 sm:px-6 lg:px-8 py-10">
        <ErrorState
          title="Unable to load profile"
          description="We could not retrieve your account information."
          onRetry={refetch}
          retrying={isFetching}
        />
      </div>
    );
  }

  const handleSaveName = async (e) => {
    e.preventDefault();
    const trimmed = nameInput.trim();
    if (trimmed.length < 2) {
      toast.error("Name must be at least 2 characters.");
      return;
    }
    if (trimmed === user.name) {
      toast.info("No changes to save.");
      return;
    }
    await updateProfileMutation.mutateAsync({ name: trimmed });
  };

  const openEmailChangeDialog = () => {
    setNewEmail("");
    setOtp("");
    setParams({ modal: "change-email", step: null });
  };

  const closeEmailChangeDialog = () => {
    setParams({ modal: null, step: null }, { replace: true });
  };

  const handleSendOtp = async (e) => {
    e?.preventDefault();
    const trimmed = newEmail.trim().toLowerCase();
    if (!EMAIL_PATTERN.test(trimmed)) {
      toast.error("Enter a valid email address.");
      return;
    }
    if (trimmed === user.email?.toLowerCase()) {
      toast.error("New email must be different from your current email.");
      return;
    }
    await requestOtpMutation.mutateAsync(trimmed);
    setParams({ modal: "change-email", step: "verify" });
    setOtp("");
    setCooldown(60);
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    if (otp.length !== 6) {
      toast.error("Enter the 6-digit verification code.");
      return;
    }
    await verifyOtpMutation.mutateAsync(otp);
    closeEmailChangeDialog();
  };

  const handleSignOut = async () => {
    await logoutMutation.mutateAsync();
    navigate("/");
  };

  return (
    <main className="min-h-screen bg-background text-foreground">
      <PageHeader
        eyebrow="Account"
        title="Profile & Identity"
        description="Review and update your personal details. Email changes are protected by one-time code verification."
        actions={
          <div className="flex items-center gap-2">
            <Button asChild variant="outline" size="sm" className="gap-1.5">
              <Link to="/dashboard">
                <IconLayoutDashboard className="size-4" /> Dashboard
              </Link>
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleSignOut}
              disabled={logoutMutation.isPending}
              className="gap-1.5 text-destructive hover:text-destructive"
            >
              {logoutMutation.isPending ? (
                <IconLoader2 className="size-4 animate-spin" />
              ) : (
                <IconLogout className="size-4" />
              )}
              Sign out
            </Button>
          </div>
        }
      />

      <div className="mx-auto w-full max-w-4xl px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* Account Overview Card */}
        <Card className="shadow-xs">
          <CardContent className="pt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4 min-w-0">
              <div className="size-12 rounded-lg bg-foreground text-background flex items-center justify-center font-semibold text-lg shrink-0">
                {user.name?.charAt(0)?.toUpperCase() || "U"}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="font-semibold text-base text-foreground truncate">
                    {user.name}
                  </h2>
                  <Badge variant="outline" className="gap-1 font-mono text-[10px]">
                    <IconShieldCheck className="size-3" />
                    Verified
                  </Badge>
                </div>
                <p className="text-xs font-mono text-muted-foreground truncate mt-0.5">
                  {user.email}
                </p>
              </div>
            </div>

            {user.createdAt && (
              <div className="text-xs text-muted-foreground font-mono shrink-0">
                Member since {new Date(user.createdAt).toLocaleDateString()}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Editable Name Card */}
        <Card className="shadow-xs">
          <CardHeader>
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <IconUser className="size-4 text-muted-foreground" />
              Personal Information
            </CardTitle>
            <CardDescription>
              Update the display name shown across your templates and workspace.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveName} className="space-y-4">
              <div className="space-y-1.5 max-w-md">
                <Label htmlFor="profile-name">Full name</Label>
                <Input
                  id="profile-name"
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder="Your name"
                  required
                  minLength={2}
                  maxLength={80}
                />
              </div>

              <Button
                type="submit"
                size="sm"
                disabled={updateProfileMutation.isPending || nameInput.trim() === user.name}
                className="gap-1.5"
              >
                {updateProfileMutation.isPending ? (
                  <IconLoader2 className="size-4 animate-spin" />
                ) : (
                  <IconCheck className="size-4" />
                )}
                {updateProfileMutation.isPending ? "Saving..." : "Save changes"}
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Email Security Card */}
        <Card className="shadow-xs">
          <CardHeader>
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <IconMail className="size-4 text-muted-foreground" />
              Primary Email Address
            </CardTitle>
            <CardDescription>
              Used for signing in and security notices. Changing your email requires OTP verification.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="p-3 rounded-lg border border-border bg-muted/40 font-mono text-sm text-foreground flex-1 min-w-0 truncate">
              {user.email}
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={openEmailChangeDialog}
              className="gap-1.5 shrink-0"
            >
              <IconPencil className="size-4" />
              Change email
            </Button>
          </CardContent>
        </Card>

        <Separator />

        {/* Session Actions */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-lg border border-border bg-card p-5">
          <div>
            <h3 className="text-sm font-semibold text-foreground">Session</h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              Sign out from your current browser session.
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={handleSignOut}
            disabled={logoutMutation.isPending}
            className="gap-1.5 text-destructive hover:text-destructive self-start sm:self-center"
          >
            {logoutMutation.isPending ? (
              <IconLoader2 className="size-4 animate-spin" />
            ) : (
              <IconLogout className="size-4" />
            )}
            Sign out
          </Button>
        </div>
      </div>

      {/* Email Change + Input OTP Dialog */}
      <Dialog
        open={emailDialogOpen}
        onOpenChange={(open) => {
          if (!open) closeEmailChangeDialog();
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {emailStep === "request" ? "Change email address" : "Verify your new email"}
            </DialogTitle>
            <DialogDescription>
              {emailStep === "request"
                ? "We will send a 6-digit verification code to your new email address before saving."
                : `Enter the 6-digit code sent to ${newEmail}. It expires in 10 minutes.`}
            </DialogDescription>
          </DialogHeader>

          {emailStep === "request" ? (
            <form onSubmit={handleSendOtp} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="new-email-input">New email address</Label>
                <Input
                  id="new-email-input"
                  type="email"
                  placeholder="new-address@company.com"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  required
                  autoFocus
                />
              </div>

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={closeEmailChangeDialog}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={requestOtpMutation.isPending} className="gap-1.5">
                  {requestOtpMutation.isPending && (
                    <IconLoader2 className="size-4 animate-spin" />
                  )}
                  Send verification code
                </Button>
              </DialogFooter>
            </form>
          ) : (
            <form onSubmit={handleVerifyOtp} className="space-y-5">
              <div className="flex flex-col items-center gap-3 py-2">
                <InputOTP
                  maxLength={6}
                  value={otp}
                  onChange={setOtp}
                  disabled={verifyOtpMutation.isPending}
                >
                  <InputOTPGroup>
                    <InputOTPSlot index={0} />
                    <InputOTPSlot index={1} />
                    <InputOTPSlot index={2} />
                  </InputOTPGroup>
                  <InputOTPSeparator />
                  <InputOTPGroup>
                    <InputOTPSlot index={3} />
                    <InputOTPSlot index={4} />
                    <InputOTPSlot index={5} />
                  </InputOTPGroup>
                </InputOTP>

                <div className="flex items-center gap-3 text-xs text-muted-foreground">
                  <button
                    type="button"
                    disabled={cooldown > 0 || requestOtpMutation.isPending}
                    onClick={handleSendOtp}
                    className="underline disabled:no-underline disabled:opacity-50 cursor-pointer"
                  >
                    {cooldown > 0 ? `Resend in ${cooldown}s` : "Resend code"}
                  </button>
                  <span>·</span>
                  <button
                    type="button"
                    onClick={() => setParams({ modal: "change-email", step: null })}
                    className="underline cursor-pointer"
                  >
                    Change email
                  </button>
                </div>
              </div>

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={closeEmailChangeDialog}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={otp.length !== 6 || verifyOtpMutation.isPending}
                  className="gap-1.5"
                >
                  {verifyOtpMutation.isPending && (
                    <IconLoader2 className="size-4 animate-spin" />
                  )}
                  Verify &amp; save email
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </main>
  );
}
