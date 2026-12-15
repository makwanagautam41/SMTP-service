import React, { useState, useRef, useEffect, useCallback, useMemo } from "react";
import {
  IconTerminal2,
  IconPlayerPlay,
  IconLoader2,
  IconTrash,
  IconTag,
  IconCheck,
  IconX,
  IconAlertTriangle,
  IconArrowRight,
} from "@tabler/icons-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  beginTrackedRequest,
  SMTP_API_BASE_URL,
} from "@/lib/api-client";
import { useTemplateVariablesQuery } from "@/hooks/useTemplateQueries";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function useDebounce(value, delay) {
  const [debouncedValue, setDebouncedValue] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedValue(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debouncedValue;
}

const TerminalEmailTester = ({ open = true, onClose }) => {
  const [apiKey, setApiKey] = useState("");
  const [toEmail, setToEmail] = useState("");
  const [subject, setSubject] = useState("");
  const [htmlBody, setHtmlBody] = useState("");
  const [templateId, setTemplateId] = useState("");
  const [variables, setVariables] = useState({});
  const [logs, setLogs] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [progressValue, setProgressValue] = useState(0);

  const logsEndRef = useRef(null);
  const debouncedTemplateId = useDebounce(templateId.trim(), 400);
  const isValidTplUuid = UUID_REGEX.test(debouncedTemplateId);

  const {
    data: templateData,
    isFetching: isFetchingTemplate,
    error: templateQueryError,
  } = useTemplateVariablesQuery(isValidTplUuid ? debouncedTemplateId : "");

  const templateInfo = isValidTplUuid ? templateData?.template || null : null;
  const templateVarKeys = useMemo(() => {
    return isValidTplUuid && Array.isArray(templateData?.variables)
      ? templateData.variables
      : [];
  }, [isValidTplUuid, templateData?.variables]);

  useEffect(() => {
    if (!templateVarKeys.length) {
      setVariables({});
      return;
    }
    setVariables((prev) => {
      const next = {};
      templateVarKeys.forEach((key) => {
        next[key] = prev[key] ?? "";
      });
      return next;
    });
  }, [templateVarKeys]);

  useEffect(() => {
    logsEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [logs]);

  const addLog = useCallback((message, type = "info") => {
    const timestamp = new Date().toLocaleTimeString();
    setLogs((prev) => [...prev, { message, type, timestamp }]);
  }, []);

  const listenForUpdates = async (emailId, usedApiKey) => {
    addLog("Listening for delivery events via SSE...", "info");
    setProgressValue(55);
    const releaseRequest = beginTrackedRequest();

    try {
      const response = await fetch(`${SMTP_API_BASE_URL}/api/email/events/${emailId}`, {
        headers: { "x-api-key": usedApiKey },
      });

      if (!response.ok || !response.body) {
        addLog(`SSE connection failed: HTTP ${response.status}`, "error");
        setProgressValue(0);
        setIsLoading(false);
        return;
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder("utf-8");
      let buffer = "";
      addLog("Connected to live delivery stream.", "success");

      while (true) {
        const { done, value } = await reader.read();
        if (done) {
          addLog("Stream closed by server.", "info");
          break;
        }

        buffer += decoder.decode(value, { stream: true });
        const parts = buffer.split(/\r?\n\r?\n/);
        buffer = parts.pop() || "";

        for (const part of parts) {
          if (!part.trim()) continue;
          const rawData = part
            .split(/\r?\n/)
            .filter((line) => line.startsWith("data:"))
            .map((line) => line.replace(/^data:\s?/, ""))
            .join("\n");
          if (!rawData) continue;

          try {
            const event = JSON.parse(rawData);
            if (event.status === "pending") {
              setProgressValue(65);
              addLog("Status: PENDING — Email queued for worker", "warning");
            } else if (event.status === "sending" || event.status === "processing") {
              setProgressValue(85);
              addLog("Status: SENDING — Relay dispatching message", "loading");
            } else if (event.status === "sent") {
              setProgressValue(100);
              addLog("Status: SENT — Email delivered successfully", "success");
              setIsLoading(false);
              reader.cancel().catch(() => {});
              return;
            } else if (event.status === "failed") {
              setProgressValue(100);
              addLog(
                `Status: FAILED — ${event.error || "Unknown error"}`,
                "error"
              );
              setIsLoading(false);
              reader.cancel().catch(() => {});
              return;
            } else if (event.status === "suppressed") {
              setProgressValue(100);
              addLog(
                `Status: SUPPRESSED — ${event.error || "Email delivery is disabled by an administrator"}`,
                "warning",
              );
              setIsLoading(false);
              reader.cancel().catch(() => {});
              return;
            }
          } catch {
            // ignore ping or malformed frame
          }
        }
      }
    } catch (error) {
      addLog(`Stream error: ${error.message}`, "error");
    } finally {
      releaseRequest();
      setIsLoading(false);
    }
  };

  const handleSend = async () => {
    const trimmedKey = apiKey.trim();
    const trimmedTo = toEmail.trim();
    const hasTemplate = Boolean(templateId.trim() && templateInfo);

    if (!trimmedKey) {
      addLog("API key is required.", "error");
      return;
    }
    if (!trimmedTo) {
      addLog("Recipient email is required.", "error");
      return;
    }
    if (!hasTemplate && !subject.trim()) {
      addLog("Subject is required when not using a template.", "error");
      return;
    }

    setIsLoading(true);
    setProgressValue(20);
    setLogs([]);

    addLog("Initializing SMTPLite request...", "info");
    addLog(`Recipient: ${trimmedTo}`, "info");
    if (hasTemplate) {
      addLog(`Template ID: ${templateId.trim()}`, "info");
    }

    try {
      const bodyPayload = hasTemplate
        ? {
            to: trimmedTo,
            templateId: templateId.trim(),
            variables,
            ...(subject.trim() ? { subject: subject.trim() } : {}),
          }
        : {
            to: trimmedTo,
            subject: subject.trim(),
            html:
              htmlBody.trim() ||
              `<div style="font-family: sans-serif; padding: 20px;"><h2>Test Email from SMTPLite</h2><p>API delivery test sent at ${new Date().toLocaleString()}.</p></div>`,
          };

      const releaseRequest = beginTrackedRequest();
      let response;
      let data;
      try {
        response = await fetch(`${SMTP_API_BASE_URL}/api/email/send`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-api-key": trimmedKey,
          },
          body: JSON.stringify(bodyPayload),
        });
        data = await response.json();
      } finally {
        releaseRequest();
      }

      if (!response.ok) {
        addLog(`HTTP ${response.status}: ${data?.error || "Request failed"}`, "error");
        setProgressValue(0);
        setIsLoading(false);
        return;
      }

      if (!data?.id) {
        addLog("Response missing email ID.", "error");
        setProgressValue(0);
        setIsLoading(false);
        return;
      }

      setProgressValue(40);
      addLog(`Queued successfully (ID: ${data.id})`, "success");
      await listenForUpdates(data.id, trimmedKey);
    } catch (error) {
      addLog(`Request error: ${error.message}`, "error");
      setProgressValue(0);
      setIsLoading(false);
    }
  };

  const renderLogIcon = (type) => {
    switch (type) {
      case "success":
        return <IconCheck className="size-3.5 shrink-0 text-foreground" />;
      case "error":
        return <IconX className="size-3.5 shrink-0 text-destructive" />;
      case "warning":
        return <IconAlertTriangle className="size-3.5 shrink-0 text-muted-foreground" />;
      case "loading":
        return <IconLoader2 className="size-3.5 shrink-0 animate-spin text-foreground" />;
      default:
        return <IconArrowRight className="size-3.5 shrink-0 text-muted-foreground" />;
    }
  };

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose?.()}>
      <DialogContent className="sm:max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-mono text-base">
            <IconTerminal2 className="size-4" />
            SMTPLite API Tester
          </DialogTitle>
          <DialogDescription>
            Queue a real email using your API key and stream live worker delivery events over SSE.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="tester-apikey" className="font-mono text-xs">
                API Key
              </Label>
              <Input
                id="tester-apikey"
                type="password"
                placeholder="lite..."
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                disabled={isLoading}
                className="font-mono text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="tester-to" className="font-mono text-xs">
                Recipient Email
              </Label>
              <Input
                id="tester-to"
                type="email"
                placeholder="recipient@example.com"
                value={toEmail}
                onChange={(e) => setToEmail(e.target.value)}
                disabled={isLoading}
                className="font-mono text-xs"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="tester-template" className="font-mono text-xs">
                Template ID (optional UUID)
              </Label>
              {isFetchingTemplate && (
                <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground font-mono">
                  <IconLoader2 className="size-3 animate-spin" /> Resolving variables...
                </span>
              )}
            </div>
            <Input
              id="tester-template"
              type="text"
              placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
              value={templateId}
              onChange={(e) => setTemplateId(e.target.value)}
              disabled={isLoading}
              className="font-mono text-xs"
            />
            {templateQueryError && isValidTplUuid && !isFetchingTemplate && (
              <p className="text-xs text-destructive">{templateQueryError.message}</p>
            )}
            {templateInfo && !isFetchingTemplate && (
              <div className="flex items-center gap-2 pt-1">
                <Badge variant="outline" className="gap-1 font-mono text-[10px]">
                  <IconTag className="size-3" />
                  {templateInfo.type || "template"} · {templateVarKeys.length} variable(s)
                </Badge>
              </div>
            )}
          </div>

          {!templateInfo && (
            <div className="grid sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="tester-subject" className="font-mono text-xs">
                  Subject
                </Label>
                <Input
                  id="tester-subject"
                  placeholder="Test Email from SMTPLite"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  disabled={isLoading}
                  className="font-mono text-xs"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="tester-html" className="font-mono text-xs">
                  HTML Body
                </Label>
                <Input
                  id="tester-html"
                  placeholder="<p>Hello from SMTPLite</p>"
                  value={htmlBody}
                  onChange={(e) => setHtmlBody(e.target.value)}
                  disabled={isLoading}
                  className="font-mono text-xs"
                />
              </div>
            </div>
          )}

          {templateVarKeys.length > 0 && (
            <div className="rounded-lg border border-border bg-muted/30 p-3 space-y-2.5">
              <p className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                Template Variables
              </p>
              <div className="grid sm:grid-cols-2 gap-2.5">
                {templateVarKeys.map((key) => (
                  <div key={key} className="space-y-1">
                    <Label className="font-mono text-[11px] text-muted-foreground">
                      {`{{${key}}}`}
                    </Label>
                    <Input
                      value={variables[key] ?? ""}
                      onChange={(e) =>
                        setVariables((prev) => ({ ...prev, [key]: e.target.value }))
                      }
                      placeholder={`Value for ${key}`}
                      disabled={isLoading}
                      className="h-8 font-mono text-xs"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {progressValue > 0 && <Progress value={progressValue} className="h-1.5" />}

          <div className="flex items-center gap-2">
            <Button onClick={handleSend} disabled={isLoading} className="gap-1.5 font-mono text-xs">
              {isLoading ? (
                <IconLoader2 className="size-3.5 animate-spin" />
              ) : (
                <IconPlayerPlay className="size-3.5" />
              )}
              {isLoading ? "Running..." : "Send test email"}
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                setLogs([]);
                setProgressValue(0);
              }}
              disabled={logs.length === 0 || isLoading}
              className="gap-1.5 font-mono text-xs"
            >
              <IconTrash className="size-3.5" />
              Clear log
            </Button>
          </div>

          <div className="rounded-lg border border-border bg-muted/40 p-4 font-mono text-xs min-h-[180px] max-h-[260px] overflow-y-auto space-y-1.5">
            {logs.length === 0 ? (
              <p className="text-muted-foreground text-center py-12">
                Enter an API key and recipient above to inspect live delivery events.
              </p>
            ) : (
              logs.map((log, index) => (
                <div
                  key={index}
                  className={`flex items-start gap-2 ${
                    log.type === "error" ? "text-destructive" : "text-foreground"
                  }`}
                >
                  <span className="text-muted-foreground shrink-0">[{log.timestamp}]</span>
                  <span className="mt-0.5">{renderLogIcon(log.type)}</span>
                  <span className="break-words">{log.message}</span>
                </div>
              ))
            )}
            <div ref={logsEndRef} />
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default TerminalEmailTester;
