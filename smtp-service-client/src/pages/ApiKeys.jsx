import React, { useState } from "react";
import { useApiKeys } from "../context/ApiKeyContext";
import { motion, AnimatePresence } from "motion/react";
import {
  Copy,
  Trash2,
  KeyRound,
  Loader2,
  Check,
  ToggleLeft,
  ToggleRight,
  AlertTriangle,
  Plus,
} from "lucide-react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import PageHeader from "@/components/site/page-header";

const ApiKeys = ({ embedded = false }) => {
  const { apiKeys, loading, createApiKey, deleteApiKey, toggleApiKey } =
    useApiKeys();

  const keysList = Array.isArray(apiKeys) ? apiKeys : [];

  const [name, setName] = useState("");
  const [creating, setCreating] = useState(false);
  const [copiedKeyId, setCopiedKeyId] = useState(null);
  const [togglingIds, setTogglingIds] = useState([]);
  const [deletingIds, setDeletingIds] = useState([]);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  const handleCreate = async (e) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (!name.trim()) {
      setError("Please enter a name for your API key.");
      return;
    }

    setCreating(true);
    const res = await createApiKey(name);
    setCreating(false);

    if (!res.success) {
      setError(res.message);
      return;
    }

    setSuccess(res.message || "API Key created successfully!");
    setName("");
  };

  const handleCopy = (id, key) => {
    navigator.clipboard.writeText(key);
    setCopiedKeyId(id);
    setTimeout(() => setCopiedKeyId(null), 2000);
  };

  const handleDelete = async (id) => {
    setError(null);
    setSuccess(null);
    setDeletingIds((prev) => [...prev, id]);
    const res = await deleteApiKey(id);
    if (res.success) setSuccess(res.message);
    else setError(res.message);
    setDeletingIds((prev) => prev.filter((keyId) => keyId !== id));
  };

  const handleToggle = async (id) => {
    setError(null);
    setSuccess(null);
    setTogglingIds((prev) => [...prev, id]);
    const res = await toggleApiKey(id);
    if (res.success) setSuccess(res.message);
    else setError(res.message);
    setTogglingIds((prev) => prev.filter((keyId) => keyId !== id));
  };

  return (
    <div className={embedded ? "w-full" : "min-h-screen bg-background text-foreground"}>
      {!embedded && (
        <PageHeader
          eyebrow="Developer settings"
          title="API Keys"
          description="Create and manage secret keys to authenticate against the SMTPLite REST API."
        />
      )}

      <div className={embedded ? "space-y-6" : "mx-auto w-full max-w-5xl px-4 sm:px-6 lg:px-8 py-8 space-y-6"}>
        {/* Alerts */}
        <AnimatePresence>
          {error && (
            <motion.div
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="p-3.5 rounded-lg border border-destructive/30 bg-destructive/10 text-destructive text-sm flex items-start gap-2.5"
            >
              <AlertTriangle size={16} className="mt-0.5 shrink-0" />
              <div>
                <p className="font-semibold">Error</p>
                <p className="text-xs opacity-90">{error}</p>
              </div>
            </motion.div>
          )}

          {success && (
            <motion.div
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="p-3.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-sm flex items-start gap-2.5"
            >
              <Check size={16} className="mt-0.5 shrink-0" />
              <div>
                <p className="font-semibold">Success</p>
                <p className="text-xs opacity-90">{success}</p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Create Card */}
        <Card className="shadow-xs">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-semibold">Generate new API key</CardTitle>
            <CardDescription>
              Keys carry full sending privileges. Store them securely in environment variables.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreate} className="flex flex-col sm:flex-row gap-3">
              <Input
                type="text"
                placeholder="e.g. Production Key, Staging, CLI..."
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="flex-1"
              />
              <Button type="submit" disabled={creating} className="shrink-0 gap-2">
                {creating ? <Loader2 size={15} className="animate-spin" /> : <Plus size={15} />}
                Generate key
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Keys List */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
              Active Keys ({loading ? "…" : keysList.length})
            </h2>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-12 text-sm text-muted-foreground gap-2">
              <Loader2 size={16} className="animate-spin" /> Loading keys…
            </div>
          ) : keysList.length === 0 ? (
            <Card className="p-8 text-center shadow-xs">
              <KeyRound size={28} className="mx-auto text-muted-foreground mb-2 opacity-50" />
              <p className="text-sm font-medium text-foreground">No API keys generated</p>
              <p className="text-xs text-muted-foreground mt-1">
                Create your first key above to begin authenticating API requests.
              </p>
            </Card>
          ) : (
            <div className="space-y-2">
              {keysList.map((k) => {
                const isToggling = togglingIds.includes(k._id);
                const isDeleting = deletingIds.includes(k._id);
                const isCopied = copiedKeyId === k._id;

                return (
                  <Card key={k._id} className="p-4 shadow-xs hover:border-foreground/20 transition-colors">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-sm text-foreground truncate">
                            {k.name}
                          </span>
                          <Badge
                            variant={k.status === "active" ? "default" : "secondary"}
                            className="text-[10px] uppercase font-mono px-1.5 py-0"
                          >
                            {k.status}
                          </Badge>
                        </div>
                        <div className="flex items-center gap-2 text-xs font-mono text-muted-foreground">
                          <span className="bg-muted px-2 py-0.5 rounded border border-border truncate max-w-xs sm:max-w-md">
                            {k.key}
                          </span>
                        </div>
                        <p className="text-[11px] text-muted-foreground font-mono">
                          Created: {new Date(k.createdAt).toLocaleDateString()}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleCopy(k._id, k.key)}
                          className="h-8 gap-1.5 text-xs font-mono"
                        >
                          {isCopied ? <Check size={13} className="text-emerald-500" /> : <Copy size={13} />}
                          {isCopied ? "Copied" : "Copy"}
                        </Button>

                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={isToggling}
                          onClick={() => handleToggle(k._id)}
                          className="h-8 text-xs gap-1.5 text-muted-foreground hover:text-foreground"
                        >
                          {isToggling ? (
                            <Loader2 size={14} className="animate-spin" />
                          ) : k.status === "active" ? (
                            <>
                              <ToggleRight size={16} className="text-emerald-500" />
                              Deactivate
                            </>
                          ) : (
                            <>
                              <ToggleLeft size={16} />
                              Activate
                            </>
                          )}
                        </Button>

                        <Button
                          variant="ghost"
                          size="icon"
                          disabled={isDeleting}
                          onClick={() => handleDelete(k._id)}
                          className="h-8 w-8 text-muted-foreground hover:text-destructive"
                          aria-label="Delete key"
                        >
                          {isDeleting ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
                        </Button>
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ApiKeys;
