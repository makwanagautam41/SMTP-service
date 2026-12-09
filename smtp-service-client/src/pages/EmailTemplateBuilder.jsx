import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  IconArrowLeft,
  IconBraces,
  IconCloudUpload,
  IconCode,
  IconEye,
  IconLoader2,
  IconRotate,
} from "@tabler/icons-react";
import { toast } from "sonner";
import HtmlPreview from "../components/HtmlPreview";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import PageHeader from "@/components/site/page-header";
import { useCreateTemplateMutation } from "@/hooks/useTemplateQueries";
import { useRouteQuery } from "@/hooks/useRouteQueryParam";

const DYNAMIC_VARIABLES = [
  { key: "{{name}}", value: "Alex Morgan", description: "Recipient full name" },
  { key: "{{email}}", value: "alex@company.com", description: "Recipient email" },
  { key: "{{verifyUrl}}", value: "https://example.com/verify", description: "Verification link" },
  { key: "{{resetUrl}}", value: "https://example.com/reset", description: "Password reset link" },
  { key: "{{otp}}", value: "482910", description: "Verification code" },
  { key: "{{year}}", value: "2026", description: "Current year" },
  { key: "{{companyName}}", value: "Acme Corp", description: "Company name" },
];

const DEFAULT_PLACEHOLDER = `<div style="font-family: system-ui, sans-serif; padding: 24px; color: #111;">
  <h2 style="margin: 0 0 12px;">Hello {{name}},</h2>
  <p style="line-height: 1.6;">Welcome to {{companyName}}. Confirm your address using the link below:</p>
  <a href="{{verifyUrl}}" style="background: #0a0a0a; color: #ffffff; padding: 10px 20px; text-decoration: none; border-radius: 6px; display: inline-block; margin-top: 12px;">Verify Account</a>
  <p style="color: #666666; margin-top: 24px; font-size: 12px;">© {{year}} {{companyName}}</p>
</div>`;

export default function EmailTemplateBuilder() {
  const navigate = useNavigate();
  const { getParam, setParams } = useRouteQuery();
  const createTemplateMutation = useCreateTemplateMutation();

  const [emailSubject, setEmailSubject] = useState("");
  const [htmlContent, setHtmlContent] = useState("");
  const [templateStatus, setTemplateStatus] = useState("active");
  const [templateVisibility, setTemplateVisibility] = useState("private");
  const showVariableGuide = getParam("variables") === "1";
  const setShowVariableGuide = (updater) => {
    const next = typeof updater === "function" ? updater(showVariableGuide) : updater;
    setParams({ variables: next ? "1" : null }, { replace: true });
  };

  const isTemplateActive = templateStatus === "active";
  const isTemplatePublic = templateVisibility === "public";

  const replaceVariablesInTemplate = (template) => {
    let processed = template;
    DYNAMIC_VARIABLES.forEach((variable) => {
      const regex = new RegExp(variable.key.replace(/[{}]/g, "\\$&"), "g");
      processed = processed.replace(regex, variable.value);
    });
    return processed;
  };

  const resetTemplate = () => {
    setEmailSubject("");
    setHtmlContent("");
    setTemplateStatus("active");
    setTemplateVisibility("private");
  };

  const insertVariable = (key) => {
    setHtmlContent((prev) => (prev ? `${prev} ${key}` : key));
  };

  const saveTemplate = async () => {
    if (!emailSubject.trim() || !htmlContent.trim()) {
      toast.error("Please provide both subject and HTML content.");
      return;
    }

    await createTemplateMutation.mutateAsync({
      subject: emailSubject.trim(),
      html: htmlContent,
      status: templateStatus,
      visibility: templateVisibility,
      type: "custom",
    });

    navigate("/email-template");
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <PageHeader
        eyebrow="Template Authoring"
        title="Email Template Builder"
        description="Compose transactional HTML templates with double-curly placeholders and live variable interpolation."
        actions={
          <Button asChild variant="outline" size="sm" className="gap-1.5">
            <Link to="/email-template">
              <IconArrowLeft className="size-4" />
              Back to templates
            </Link>
          </Button>
        }
      />

      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 items-start">
          {/* Left Editor */}
          <div className="lg:col-span-3 space-y-6">
            <Card className="shadow-xs">
              <CardHeader className="pb-4">
                <CardTitle className="text-base font-semibold">Template Settings</CardTitle>
                <CardDescription>
                  Configure subject line, activation status, and sharing visibility.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="emailSubject">Email Subject</Label>
                  <Input
                    id="emailSubject"
                    type="text"
                    value={emailSubject}
                    onChange={(e) => setEmailSubject(e.target.value)}
                    placeholder="Welcome to {{companyName}}, {{name}}"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                  <div className="flex items-center justify-between p-3.5 rounded-lg border border-border bg-muted/30">
                    <div>
                      <p className="font-semibold text-xs text-foreground">Status</p>
                      <p className="text-[11px] text-muted-foreground mt-0.5">
                        {isTemplateActive ? "Active — ready for API sends" : "Inactive — draft"}
                      </p>
                    </div>
                    <Switch
                      checked={isTemplateActive}
                      onCheckedChange={(checked) =>
                        setTemplateStatus(checked ? "active" : "inactive")
                      }
                    />
                  </div>

                  <div className="flex items-center justify-between p-3.5 rounded-lg border border-border bg-muted/30">
                    <div>
                      <p className="font-semibold text-xs text-foreground">Visibility</p>
                      <p className="text-[11px] text-muted-foreground mt-0.5">
                        {isTemplatePublic ? "Public gallery" : "Private to your account"}
                      </p>
                    </div>
                    <Switch
                      checked={isTemplatePublic}
                      onCheckedChange={(checked) =>
                        setTemplateVisibility(checked ? "public" : "private")
                      }
                    />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="shadow-xs">
              <CardHeader className="flex flex-row items-center justify-between pb-3 gap-2">
                <div>
                  <CardTitle className="text-base font-semibold">HTML Source</CardTitle>
                  <CardDescription>
                    Write inline-styled HTML with {`{{variable}}`} placeholders.
                  </CardDescription>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setShowVariableGuide((prev) => !prev)}
                  className="text-xs gap-1.5 font-mono shrink-0"
                >
                  <IconBraces className="size-3.5" />
                  Variables ({DYNAMIC_VARIABLES.length})
                </Button>
              </CardHeader>

              <CardContent className="space-y-4">
                {showVariableGuide && (
                  <div className="p-4 rounded-lg border border-border bg-muted/40 space-y-3">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <p className="font-mono text-xs uppercase tracking-wider text-muted-foreground font-semibold">
                        Dynamic Placeholders
                      </p>
                      <span className="text-[11px] text-muted-foreground">
                        Click a tag to insert into source
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {DYNAMIC_VARIABLES.map((v) => (
                        <Button
                          key={v.key}
                          type="button"
                          variant="outline"
                          size="xs"
                          onClick={() => insertVariable(v.key)}
                          className="font-mono gap-1.5"
                          title={`${v.description} (${v.value})`}
                        >
                          <span>{v.key}</span>
                          <span className="text-[10px] text-muted-foreground font-sans">
                            {v.description}
                          </span>
                        </Button>
                      ))}
                    </div>
                  </div>
                )}

                <Textarea
                  id="htmlContent"
                  value={htmlContent}
                  onChange={(e) => setHtmlContent(e.target.value)}
                  placeholder={DEFAULT_PLACEHOLDER}
                  rows={16}
                  className="font-mono text-xs leading-relaxed min-h-[380px]"
                  aria-label="HTML template source content"
                />
              </CardContent>
            </Card>
          </div>

          {/* Right Live Preview */}
          <div className="lg:col-span-2 lg:sticky lg:top-20 space-y-4">
            <Card className="shadow-xs overflow-hidden">
              <CardHeader className="bg-muted/40 border-b border-border py-3 px-4 flex flex-row items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <IconEye className="size-4 text-muted-foreground" />
                  <span className="font-semibold text-xs uppercase tracking-wider font-mono text-foreground">
                    Live Preview
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={resetTemplate}
                    disabled={createTemplateMutation.isPending}
                    className="gap-1 text-xs text-muted-foreground hover:text-foreground"
                  >
                    <IconRotate className="size-3.5" />
                    Reset
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    onClick={saveTemplate}
                    disabled={createTemplateMutation.isPending}
                    className="gap-1.5 text-xs"
                  >
                    {createTemplateMutation.isPending ? (
                      <IconLoader2 className="size-3.5 animate-spin" />
                    ) : (
                      <IconCloudUpload className="size-4" />
                    )}
                    {createTemplateMutation.isPending ? "Saving..." : "Save template"}
                  </Button>
                </div>
              </CardHeader>

              <CardContent className="p-4">
                <div className="rounded-lg border border-border bg-white overflow-hidden min-h-[440px] flex flex-col justify-center">
                  {htmlContent ? (
                    <HtmlPreview
                      html={replaceVariablesInTemplate(htmlContent)}
                      pointerEvents="auto"
                      className="w-full h-[440px]"
                    />
                  ) : (
                    <div className="p-8 text-center text-muted-foreground space-y-2">
                      <IconCode className="size-8 mx-auto opacity-30" />
                      <p className="text-xs font-mono">No preview content yet</p>
                      <p className="text-[11px] text-muted-foreground">
                        Type or paste HTML in the source editor to render live output.
                      </p>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
