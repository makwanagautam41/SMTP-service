import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { RotateCcw, CloudCheck, Loader2, Code2, Eye, Sparkles, Check, AlertCircle } from "lucide-react";
import { useEmailTemplate } from "../context/EmailTemplateContext";
import HtmlPreview from "../components/HtmlPreview";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import PageHeader from "@/components/site/page-header";

const TEMPLATE_STATUS = {
  ACTIVE: "active",
  INACTIVE: "inactive",
};

const TEMPLATE_VISIBILITY = {
  PUBLIC: "public",
  PRIVATE: "private",
};

const TEMPLATE_TYPE = {
  CUSTOM: "custom",
};

const DYNAMIC_VARIABLES = [
  { key: "{{name}}", value: "John Doe", description: "User's full name" },
  { key: "{{email}}", value: "john@example.com", description: "User's email address" },
  { key: "{{verifyUrl}}", value: "https://example.com/verify", description: "Verification link" },
  { key: "{{resetUrl}}", value: "https://example.com/reset", description: "Password reset link" },
  { key: "{{otp}}", value: "123456", description: "One-time password" },
  { key: "{{year}}", value: "2026", description: "Current year" },
  { key: "{{companyName}}", value: "Your Company", description: "Company name" },
];

const DEFAULT_PLACEHOLDER = `<div style="font-family: Arial, sans-serif; padding: 20px;">
  <h2>Hello {{name}},</h2>
  <p>Welcome to {{companyName}}! Click below to verify your account:</p>
  <a href="{{verifyUrl}}" style="background: #000000; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block;">Verify Account</a>
  <p style="color: #666; margin-top: 20px;">© {{year}} {{companyName}}</p>
</div>`;

const EmailTemplateBuilder = () => {
  const [emailSubject, setEmailSubject] = useState("");
  const [htmlContent, setHtmlContent] = useState("");
  const [templateStatus, setTemplateStatus] = useState(TEMPLATE_STATUS.INACTIVE);
  const [templateVisibility, setTemplateVisibility] = useState(TEMPLATE_VISIBILITY.PRIVATE);
  const [showVariableGuide, setShowVariableGuide] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [saveError, setSaveError] = useState("");

  const { createEmailTemplate, fetchTemplates } = useEmailTemplate();

  const isTemplateActive = templateStatus === TEMPLATE_STATUS.ACTIVE;
  const isTemplatePublic = templateVisibility === TEMPLATE_VISIBILITY.PUBLIC;

  const replaceVariablesInTemplate = (template) => {
    let processedTemplate = template;
    DYNAMIC_VARIABLES.forEach((variable) => {
      const regex = new RegExp(variable.key.replace(/[{}]/g, "\\$&"), "g");
      processedTemplate = processedTemplate.replace(regex, variable.value);
    });
    return processedTemplate;
  };

  const resetTemplate = () => {
    setEmailSubject("");
    setHtmlContent("");
    setTemplateStatus(TEMPLATE_STATUS.INACTIVE);
    setTemplateVisibility(TEMPLATE_VISIBILITY.PRIVATE);
    setSaveSuccess(false);
    setSaveError("");
  };

  const insertVariable = (key) => {
    setHtmlContent((prev) => (prev ? `${prev} ${key}` : key));
  };

  const saveTemplate = async () => {
    if (!emailSubject.trim() || !htmlContent.trim()) {
      setSaveError("Please provide both subject and HTML content");
      setTimeout(() => setSaveError(""), 3000);
      return;
    }

    setIsSaving(true);
    setSaveSuccess(false);
    setSaveError("");

    const templatePayload = {
      subject: emailSubject,
      html: htmlContent,
      status: templateStatus,
      visibility: templateVisibility,
      createdAt: new Date().toISOString(),
      type: TEMPLATE_TYPE.CUSTOM,
    };

    try {
      const result = await createEmailTemplate(templatePayload);

      if (result?.success) {
        setSaveSuccess(true);
        await fetchTemplates({ page: 1, limit: 10 });
        setTimeout(() => setSaveSuccess(false), 3000);
      } else {
        setSaveError(result?.message || "Failed to save template");
        setTimeout(() => setSaveError(""), 3000);
      }
    } catch (_error) {
      setSaveError("An error occurred while saving");
      setTimeout(() => setSaveError(""), 3000);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <PageHeader
        eyebrow="Design tools"
        title="Email Template Builder"
        description="Craft, configure, and test HTML email templates with dynamic variable interpolation."
      />

      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-8 items-start">
          {/* Left Config + Code Editor Column */}
          <div className="lg:col-span-3 space-y-6">
            {/* Configuration Card */}
            <Card className="shadow-xs">
              <CardHeader className="pb-4">
                <CardTitle className="text-base font-semibold">Template Settings</CardTitle>
                <CardDescription>
                  Configure metadata, status, and sharing visibility.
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
                    placeholder="Welcome to {{companyName}}, {{name}}!"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                  <div className="flex items-center justify-between p-3.5 rounded-lg border border-border bg-muted/30">
                    <div>
                      <p className="font-semibold text-xs text-foreground">Status</p>
                      <p className="text-[11px] text-muted-foreground mt-0.5">
                        {isTemplateActive ? "Active — ready to send" : "Inactive — draft"}
                      </p>
                    </div>
                    <Switch
                      checked={isTemplateActive}
                      onCheckedChange={(checked) =>
                        setTemplateStatus(checked ? TEMPLATE_STATUS.ACTIVE : TEMPLATE_STATUS.INACTIVE)
                      }
                    />
                  </div>

                  <div className="flex items-center justify-between p-3.5 rounded-lg border border-border bg-muted/30">
                    <div>
                      <p className="font-semibold text-xs text-foreground">Visibility</p>
                      <p className="text-[11px] text-muted-foreground mt-0.5">
                        {isTemplatePublic ? "Public gallery" : "Private only"}
                      </p>
                    </div>
                    <Switch
                      checked={isTemplatePublic}
                      onCheckedChange={(checked) =>
                        setTemplateVisibility(checked ? TEMPLATE_VISIBILITY.PUBLIC : TEMPLATE_VISIBILITY.PRIVATE)
                      }
                    />
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Editor Card */}
            <Card className="shadow-xs">
              <CardHeader className="flex flex-row items-center justify-between pb-3">
                <div>
                  <CardTitle className="text-base font-semibold">HTML Template Source</CardTitle>
                  <CardDescription>Write HTML and interpolate double-curly variables.</CardDescription>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowVariableGuide(!showVariableGuide)}
                  className="text-xs gap-1.5 font-mono"
                >
                  <Sparkles size={13} />
                  Variables ({DYNAMIC_VARIABLES.length})
                </Button>
              </CardHeader>

              <CardContent className="space-y-4">
                {/* Dynamic Variables Guide Dropdown */}
                <AnimatePresence>
                  {showVariableGuide && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      className="overflow-hidden"
                    >
                      <div className="p-4 rounded-lg border border-border bg-muted/40 space-y-3">
                        <div className="flex items-center justify-between">
                          <p className="font-mono text-xs uppercase tracking-wider text-muted-foreground font-semibold">
                            Available Dynamic Variables
                          </p>
                          <span className="text-[11px] text-muted-foreground">Click tag to insert into template</span>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {DYNAMIC_VARIABLES.map((v) => (
                            <button
                              key={v.key}
                              type="button"
                              onClick={() => insertVariable(v.key)}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-border bg-background text-xs font-mono text-foreground hover:bg-muted transition-colors cursor-pointer group"
                              title={`${v.description} (example: ${v.value})`}
                            >
                              <span>{v.key}</span>
                              <span className="text-[10px] text-muted-foreground font-sans">
                                {v.description}
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* HTML Textarea */}
                <textarea
                  id="htmlContent"
                  value={htmlContent}
                  onChange={(e) => setHtmlContent(e.target.value)}
                  placeholder={DEFAULT_PLACEHOLDER}
                  rows={18}
                  className="w-full p-4 rounded-lg border border-border bg-muted/20 font-mono text-xs leading-relaxed text-foreground placeholder:text-muted-foreground/60 outline-none focus:ring-1 focus:ring-foreground transition-all resize-y min-h-[420px]"
                  aria-label="HTML template source content"
                />
              </CardContent>
            </Card>
          </div>

          {/* Right Live Preview Column */}
          <div className="lg:col-span-2 lg:sticky lg:top-20 space-y-4">
            <Card className="shadow-xs overflow-hidden">
              <CardHeader className="bg-muted/40 border-b border-border py-3 px-4 flex flex-row items-center justify-between">
                <div className="flex items-center gap-2">
                  <Eye size={15} className="text-muted-foreground" />
                  <span className="font-semibold text-xs uppercase tracking-wider font-mono text-foreground">
                    Live Preview
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={resetTemplate}
                    disabled={isSaving}
                    className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground"
                    title="Reset template"
                  >
                    <RotateCcw size={13} className="mr-1" /> Reset
                  </Button>
                  <Button
                    size="sm"
                    onClick={saveTemplate}
                    disabled={isSaving}
                    className="h-7 px-3 text-xs gap-1.5"
                  >
                    {isSaving ? (
                      <Loader2 size={13} className="animate-spin" />
                    ) : (
                      <CloudCheck size={14} />
                    )}
                    {isSaving ? "Saving…" : "Save template"}
                  </Button>
                </div>
              </CardHeader>

              {/* Status Alert Banner */}
              <AnimatePresence>
                {saveSuccess && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    className="bg-emerald-500/10 border-b border-emerald-500/20 px-4 py-2 text-xs text-emerald-600 dark:text-emerald-400 font-medium flex items-center gap-2"
                  >
                    <Check size={14} /> Template saved successfully!
                  </motion.div>
                )}
                {saveError && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    className="bg-destructive/10 border-b border-destructive/20 px-4 py-2 text-xs text-destructive font-medium flex items-center gap-2"
                  >
                    <AlertCircle size={14} /> {saveError}
                  </motion.div>
                )}
              </AnimatePresence>

              <CardContent className="p-4">
                <div className="rounded-lg border border-border bg-white overflow-hidden min-h-[460px] flex flex-col justify-center">
                  {htmlContent ? (
                    <HtmlPreview
                      html={replaceVariablesInTemplate(htmlContent)}
                      pointerEvents="auto"
                      className="w-full h-[460px]"
                    />
                  ) : (
                    <div className="p-8 text-center text-muted-foreground space-y-2">
                      <Code2 size={36} className="mx-auto opacity-30" />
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
};

export default EmailTemplateBuilder;
