import React from "react";
import { IconMailCog } from "@tabler/icons-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import PageHeader from "@/components/site/page-header";
import { ErrorState, ListSkeleton } from "@/components/shared/StateViews";
import {
  useConsoleEmailDeliverySettingsQuery,
  useConsoleUpdateEmailDeliverySettingMutation,
} from "@/hooks/useConsoleQueries";
import { toast } from "sonner";

const EMAIL_CATEGORIES = [
  {
    type: "user_api_delivery",
    title: "User/API email delivery",
    description: "Messages submitted through user API keys and app credentials.",
  },
  {
    type: "account_verification",
    title: "Account verification",
    description: "Required for users to activate newly registered accounts.",
    critical: true,
  },
  {
    type: "password_reset",
    title: "Password reset",
    description: "Password recovery links requested by users.",
    critical: true,
  },
  {
    type: "email_change_otp",
    title: "Email-change verification",
    description: "One-time codes for changing an account's primary email.",
    critical: true,
  },
  {
    type: "email_changed_notice",
    title: "Email-change security notice",
    description: "Notifies the previous address after an account email changes.",
  },
  {
    type: "console_otp",
    title: "Console email verification",
    description: "Used only by console users who have not enrolled an authenticator.",
    critical: true,
  },
  {
    type: "support_acknowledgment",
    title: "Support acknowledgments",
    description: "Confirms that a support request was received.",
  },
  {
    type: "support_resolution",
    title: "Support resolution notices",
    description: "Notifies users when support tickets are resolved.",
  },
  {
    type: "admin_alert",
    title: "Administrator alerts",
    description: "Operational and security notifications sent to administrators.",
  },
  {
    type: "app_credentials_created",
    title: "Credential-created notices",
    description: "Confirms creation of SMTP app credentials.",
  },
  {
    type: "app_credentials_deleted",
    title: "Credential-deleted notices",
    description: "Confirms deletion of SMTP app credentials.",
  },
  {
    type: "system_other",
    title: "Other system messages",
    description: "System-generated messages not matched to a category above.",
  },
];

export default function ConsoleEmailSettings() {
  const query = useConsoleEmailDeliverySettingsQuery();
  const update = useConsoleUpdateEmailDeliverySettingMutation();

  const changeSetting = (type, enabled) => {
    update.mutate(
      { type, enabled },
      {
        onError: (error) => {
          toast.error(error.message || "Unable to update email delivery settings");
        },
      },
    );
  };

  return (
    <>
      <PageHeader
        eyebrow="Delivery policy"
        title="Email controls"
        description="Enable or pause outbound email categories globally. The policy is checked before enqueueing and again before delivery."
      />

      <div className="mx-auto w-full max-w-5xl space-y-4 px-4 py-8 sm:px-6 lg:px-8">
        <Alert variant="destructive">
          <AlertTitle>Disabling security email can block account access</AlertTitle>
          <AlertDescription>
            Turning off account verification, password reset, email-change, or console
            verification messages prevents those flows from completing by email. Console
            verification cannot be disabled until every verified console user has enrolled an
            authenticator. Users must re-enable console verification before disabling their
            authenticator.
          </AlertDescription>
        </Alert>

        {query.isError ? (
          <ErrorState
            description={query.error?.message || "Unable to load email delivery settings."}
            onRetry={() => query.refetch()}
            retrying={query.isFetching}
          />
        ) : query.isLoading ? (
          <ListSkeleton rows={6} />
        ) : (
          <Card className="shadow-xs">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <IconMailCog className="size-4" />
                Outbound categories
              </CardTitle>
              <CardDescription>
                New settings apply within a few seconds. Already sent messages cannot be recalled.
              </CardDescription>
            </CardHeader>
            <CardContent className="divide-y divide-border">
              {EMAIL_CATEGORIES.map((category) => {
                const enabled = query.data?.types?.[category.type] !== false;
                const id = `email-policy-${category.type}`;
                return (
                  <div
                    key={category.type}
                    className="flex items-start justify-between gap-4 py-4 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0 space-y-1">
                      <label
                        htmlFor={id}
                        className="cursor-pointer text-sm font-medium leading-none"
                      >
                        {category.title}
                      </label>
                      <p className="text-xs leading-relaxed text-muted-foreground">
                        {category.description}
                      </p>
                      {category.critical && (
                        <p className="font-mono text-[10px] uppercase tracking-wide text-destructive">
                          Access-sensitive
                        </p>
                      )}
                    </div>
                    <Switch
                      id={id}
                      checked={enabled}
                      disabled={update.isPending}
                      aria-label={`${enabled ? "Disable" : "Enable"} ${category.title}`}
                      onCheckedChange={(checked) =>
                        changeSetting(category.type, checked)
                      }
                    />
                  </div>
                );
              })}
            </CardContent>
          </Card>
        )}
      </div>
    </>
  );
}
