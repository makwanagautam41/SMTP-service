import React, { useState } from "react";
import {
  IconCopy,
  IconDeviceMobile,
  IconShieldCheck,
  IconTrash,
} from "@tabler/icons-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { Label } from "@/components/ui/label";
import { QRCodeSVG } from "qrcode.react";
import PageHeader from "@/components/site/page-header";
import { ErrorState, ListSkeleton } from "@/components/shared/StateViews";
import {
  useConsoleAuthenticatorDisableMutation,
  useConsoleAuthenticatorEnableMutation,
  useConsoleAuthenticatorQuery,
  useConsoleAuthenticatorSetupMutation,
  useConsoleRevokeTrustedDevicesMutation,
} from "@/hooks/useConsoleQueries";
import { toast } from "sonner";

export default function ConsoleSecurity() {
  const [password, setPassword] = useState("");
  const [setupInfo, setSetupInfo] = useState(null);
  const [setupCode, setSetupCode] = useState("");
  const [disableCode, setDisableCode] = useState("");
  const status = useConsoleAuthenticatorQuery();
  const setup = useConsoleAuthenticatorSetupMutation();
  const enable = useConsoleAuthenticatorEnableMutation();
  const disable = useConsoleAuthenticatorDisableMutation();
  const revokeDevices = useConsoleRevokeTrustedDevicesMutation();

  const beginSetup = async (event) => {
    event.preventDefault();
    try {
      const result = await setup.mutateAsync(password);
      setSetupInfo(result);
      setPassword("");
      setSetupCode("");
    } catch (error) {
      toast.error(error.message || "Unable to start authenticator setup");
    }
  };

  const confirmSetup = async (event) => {
    event.preventDefault();
    try {
      await enable.mutateAsync(setupCode);
      setSetupInfo(null);
      setSetupCode("");
    } catch (error) {
      toast.error(error.message || "Unable to enable the authenticator");
    }
  };

  const disableAuthenticator = async (event) => {
    event.preventDefault();
    try {
      await disable.mutateAsync(disableCode);
      setDisableCode("");
    } catch (error) {
      toast.error(error.message || "Unable to disable the authenticator");
    }
  };

  const copyValue = async (value) => {
    try {
      await navigator.clipboard.writeText(value);
      toast.success("Copied to clipboard");
    } catch {
      toast.error("Clipboard access is unavailable in this browser");
    }
  };

  return (
    <>
      <PageHeader
        eyebrow="Account security"
        title="Console security"
        description="Use an authenticator app for console sign-in and manage browsers that can skip the second step."
      />

      <div className="mx-auto grid w-full max-w-7xl gap-4 px-4 py-8 sm:px-6 lg:px-8 lg:grid-cols-2">
        {status.isError ? (
          <div className="lg:col-span-2">
            <ErrorState
              description={status.error?.message || "Unable to load security settings."}
              onRetry={() => status.refetch()}
              retrying={status.isFetching}
            />
          </div>
        ) : status.isLoading ? (
          <div className="space-y-4 lg:col-span-2">
            <ListSkeleton rows={4} />
          </div>
        ) : (
          <>
            <Card className="shadow-xs">
              <CardHeader>
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <CardTitle className="text-base">Authenticator app</CardTitle>
                    <CardDescription className="mt-1">
                      Sign in with a time-based code generated on your device.
                    </CardDescription>
                  </div>
                  <Badge variant={status.data?.authenticatorEnabled ? "default" : "outline"}>
                    {status.data?.authenticatorEnabled ? "Enabled" : "Not enabled"}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {status.data?.authenticatorEnabled ? (
                  <>
                    <Alert>
                      <AlertDescription>
                        Keep your authenticator app available. Console sign-in will require its
                        code unless you explicitly trust a browser.
                      </AlertDescription>
                    </Alert>
                    <form onSubmit={disableAuthenticator} className="space-y-3">
                      <Label htmlFor="disable-authenticator-code">
                        Confirm with your current code
                      </Label>
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                        <InputOTP
                          id="disable-authenticator-code"
                          value={disableCode}
                          onChange={setDisableCode}
                          maxLength={6}
                          aria-label="Current authenticator code"
                        >
                          <InputOTPGroup>
                            {[0, 1, 2, 3, 4, 5].map((index) => (
                              <InputOTPSlot key={index} index={index} />
                            ))}
                          </InputOTPGroup>
                        </InputOTP>
                        <Button
                          type="submit"
                          variant="outline"
                          disabled={disable.isPending || disableCode.length !== 6}
                        >
                          {disable.isPending ? "Disabling…" : "Disable authenticator"}
                        </Button>
                      </div>
                    </form>
                  </>
                ) : setupInfo ? (
                  <div className="space-y-4">
                    <Alert>
                      <AlertDescription>
                        Add this account in your authenticator app, then enter the current
                        six-digit code to confirm setup. The secret is shown only during setup
                        and expires in ten minutes. If you just enabled it, wait for the next
                        code before using it to sign in.
                      </AlertDescription>
                    </Alert>
                    <div className="flex flex-col items-center gap-2 rounded-lg border border-border p-4">
                      <QRCodeSVG
                        value={setupInfo.otpauthUri}
                        size={192}
                        level="M"
                        title="Authenticator setup QR code"
                      />
                      <p className="text-sm text-muted-foreground">
                        Scan this code with your authenticator app.
                      </p>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="authenticator-secret">Setup key</Label>
                      <div className="flex gap-2">
                        <Input
                          id="authenticator-secret"
                          readOnly
                          value={setupInfo.secret}
                          className="font-mono"
                        />
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          aria-label="Copy authenticator setup key"
                          onClick={() => copyValue(setupInfo.secret)}
                        >
                          <IconCopy className="size-4" />
                        </Button>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="authenticator-uri">Manual setup URI</Label>
                      <Input
                        id="authenticator-uri"
                        readOnly
                        value={setupInfo.otpauthUri}
                        className="font-mono text-xs"
                      />
                    </div>
                    <form onSubmit={confirmSetup} className="space-y-3">
                      <Label htmlFor="enable-authenticator-code">
                        Verification code
                      </Label>
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                        <InputOTP
                          id="enable-authenticator-code"
                          value={setupCode}
                          onChange={setSetupCode}
                          maxLength={6}
                          aria-label="Authenticator setup verification code"
                        >
                          <InputOTPGroup>
                            {[0, 1, 2, 3, 4, 5].map((index) => (
                              <InputOTPSlot key={index} index={index} />
                            ))}
                          </InputOTPGroup>
                        </InputOTP>
                        <Button
                          type="submit"
                          disabled={enable.isPending || setupCode.length !== 6}
                        >
                          {enable.isPending ? "Confirming…" : "Enable"}
                        </Button>
                      </div>
                    </form>
                  </div>
                ) : (
                  <form onSubmit={beginSetup} className="space-y-3">
                    <div className="space-y-2">
                      <Label htmlFor="security-password">Confirm your password</Label>
                      <Input
                        id="security-password"
                        type="password"
                        autoComplete="current-password"
                        value={password}
                        onChange={(event) => setPassword(event.target.value)}
                        required
                      />
                    </div>
                    <Button type="submit" disabled={setup.isPending}>
                      <IconShieldCheck className="mr-2 size-4" />
                      {setup.isPending ? "Preparing…" : "Set up authenticator"}
                    </Button>
                  </form>
                )}
              </CardContent>
            </Card>

            <Card className="shadow-xs">
              <CardHeader>
                <CardTitle className="text-base">Remembered browsers</CardTitle>
                <CardDescription>
                  A remembered browser uses an HTTP-only cookie and skips authenticator
                  verification for up to 30 days. Your password is still required.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center gap-3 rounded-lg border border-border p-3">
                  <span className="grid size-9 place-items-center rounded-md bg-muted">
                    <IconDeviceMobile className="size-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium">Active remembered browsers</p>
                    <p className="text-xs text-muted-foreground">
                      Expired and revoked browser tokens cannot be used to sign in.
                    </p>
                  </div>
                  <Badge variant="outline" className="font-mono">
                    {status.data?.trustedDevices ?? "—"}
                  </Badge>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  className="gap-2"
                  disabled={
                    revokeDevices.isPending || !status.data?.trustedDevices
                  }
                  onClick={() => revokeDevices.mutate()}
                >
                  <IconTrash className="size-4" />
                  {revokeDevices.isPending
                    ? "Revoking…"
                    : "Revoke all remembered browsers"}
                </Button>
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </>
  );
}
