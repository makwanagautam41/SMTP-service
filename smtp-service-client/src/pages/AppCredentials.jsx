import React, { useState, useMemo } from "react";
import { useAppCredentials } from "../context/AppCredentialsContext";
import {
  Eye,
  EyeOff,
  Loader2,
  Trash2,
  Shield,
  AlertCircle,
  Plus,
} from "lucide-react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import ConfirmDeleteModal from "../components/ConfirmDeleteModal";
import PageHeader from "@/components/site/page-header";

const AppCredentials = ({ embedded = false }) => {
  const {
    appCredentials,
    loading,
    createAppCredentials,
    deleteAppCredentials,
    viewDecryptedPassword,
  } = useAppCredentials();

  const [formData, setFormData] = useState({
    appName: "",
    appUserEmail: "",
    appPassword: "",
  });

  const [creating, setCreating] = useState(false);
  const [revealedPassword, setRevealedPassword] = useState(null);
  const [revealing, setRevealing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [targetIdToDelete, setTargetIdToDelete] = useState(null);

  // Normalize appCredentials whether null, a single object, nested, or an array
  const credentialsList = useMemo(() => {
    if (!appCredentials) return [];
    if (Array.isArray(appCredentials)) return appCredentials;
    if (Array.isArray(appCredentials.data)) return appCredentials.data;
    if (Array.isArray(appCredentials.credentials)) return appCredentials.credentials;
    if (typeof appCredentials === "object" && (appCredentials.appName || appCredentials._id)) return [appCredentials];
    return [];
  }, [appCredentials]);

  const handleChange = (e) => {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setErrorMessage("");

    if (!formData.appName || !formData.appUserEmail || !formData.appPassword) {
      setErrorMessage("All fields are required.");
      return;
    }

    setCreating(true);
    const res = await createAppCredentials(formData);
    setCreating(false);

    if (!res.success) {
      setErrorMessage(res.message);
      return;
    }

    setFormData({ appName: "", appUserEmail: "", appPassword: "" });
  };

  const handleViewPassword = async (id) => {
    if (revealedPassword && revealedPassword.id === id) {
      setRevealedPassword(null);
      return;
    }
    setRevealing(true);
    const decrypted = await viewDecryptedPassword(id);
    setRevealing(false);

    if (decrypted) {
      const plainPassword = typeof decrypted === "string" ? decrypted : (decrypted.password || decrypted.decryptedAppPassword || String(decrypted));
      setRevealedPassword({ id, password: plainPassword });
    } else {
      setErrorMessage("Could not retrieve decrypted password.");
    }
  };

  const confirmDelete = (id) => {
    setTargetIdToDelete(id);
    setShowConfirmModal(true);
  };

  const executeDelete = async () => {
    if (!targetIdToDelete) return;
    setDeleting(true);
    await deleteAppCredentials(targetIdToDelete);
    setDeleting(false);
    setShowConfirmModal(false);
    setTargetIdToDelete(null);
  };

  return (
    <div className={embedded ? "w-full" : "min-h-screen bg-background text-foreground"}>
      {!embedded && (
        <PageHeader
          eyebrow="Identity settings"
          title="SMTP App Credentials"
          description="Connect your Gmail or SMTP accounts securely with AES-256 encrypted passwords."
        />
      )}

      <div className={embedded ? "space-y-6" : "mx-auto w-full max-w-5xl px-4 sm:px-6 lg:px-8 py-8 space-y-6"}>
        {errorMessage && (
          <div className="p-3.5 rounded-lg border border-destructive/30 bg-destructive/10 text-destructive text-sm flex items-start gap-2.5">
            <AlertCircle size={16} className="mt-0.5 shrink-0" />
            <div>
              <p className="font-semibold">Action failed</p>
              <p className="text-xs opacity-90">{errorMessage}</p>
            </div>
          </div>
        )}

        {/* Create Card */}
        <Card className="shadow-xs">
          <CardHeader>
            <CardTitle className="text-base font-semibold">Add SMTP Credentials</CardTitle>
            <CardDescription>
              Use a Google App Password (16 characters) generated under your Google account 2-Step Verification.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreate} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="appName">App Name</Label>
                  <Input
                    id="appName"
                    name="appName"
                    placeholder="e.g. Production Mailer"
                    value={formData.appName}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="appUserEmail">Google Account Email</Label>
                  <Input
                    id="appUserEmail"
                    name="appUserEmail"
                    type="email"
                    placeholder="mailer@company.com"
                    value={formData.appUserEmail}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="appPassword">App Password</Label>
                  <Input
                    id="appPassword"
                    name="appPassword"
                    type="password"
                    placeholder="16-character code"
                    value={formData.appPassword}
                    onChange={handleChange}
                    required
                  />
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <Button type="submit" disabled={creating} className="gap-2">
                  {creating ? <Loader2 size={15} className="animate-spin" /> : <Plus size={15} />}
                  Save credentials
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        {/* Existing Credentials List */}
        <div className="space-y-3">
          <h2 className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
            Configured Credentials ({loading ? "…" : credentialsList.length})
          </h2>

          {loading ? (
            <div className="flex items-center justify-center py-12 text-sm text-muted-foreground gap-2">
              <Loader2 size={16} className="animate-spin" /> Loading credentials…
            </div>
          ) : credentialsList.length === 0 ? (
            <Card className="p-8 text-center shadow-xs">
              <Shield size={28} className="mx-auto text-muted-foreground mb-2 opacity-50" />
              <p className="text-sm font-medium text-foreground">No credentials configured</p>
              <p className="text-xs text-muted-foreground mt-1">
                Add an SMTP sending identity above to begin dispatching live emails.
              </p>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {credentialsList.map((cred) => {
                const isRevealed = revealedPassword && revealedPassword.id === cred._id;
                return (
                  <Card key={cred._id || cred.appName} className="p-5 shadow-xs hover:border-foreground/20 transition-colors flex flex-col justify-between gap-4">
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="font-semibold text-sm text-foreground">{cred.appName}</h3>
                          <p className="text-xs font-mono text-muted-foreground mt-0.5">{cred.appUserEmail}</p>
                        </div>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => confirmDelete(cred._id)}
                          className="h-8 w-8 text-muted-foreground hover:text-destructive"
                          aria-label="Delete credentials"
                        >
                          <Trash2 size={14} />
                        </Button>
                      </div>

                      <div className="p-2.5 rounded-md border border-border bg-muted/40 flex items-center justify-between gap-2 text-xs font-mono">
                        <span className="text-muted-foreground truncate">
                          {isRevealed ? revealedPassword.password : "••••••••••••••••"}
                        </span>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleViewPassword(cred._id)}
                          disabled={revealing}
                          className="h-6 px-2 text-[11px] gap-1 text-muted-foreground hover:text-foreground"
                        >
                          {revealing ? (
                            <Loader2 size={12} className="animate-spin" />
                          ) : isRevealed ? (
                            <>
                              <EyeOff size={12} /> Hide
                            </>
                          ) : (
                            <>
                              <Eye size={12} /> Reveal
                            </>
                          )}
                        </Button>
                      </div>
                    </div>

                    <p className="text-[10px] text-muted-foreground font-mono">
                      Added on {cred.createdAt ? new Date(cred.createdAt).toLocaleDateString() : "Active"}
                    </p>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <ConfirmDeleteModal
        isOpen={showConfirmModal}
        onClose={() => setShowConfirmModal(false)}
        onConfirm={executeDelete}
        title="Delete App Credentials"
        message="Are you sure you want to delete these SMTP credentials? Any active email sends relying on them will fail."
        loading={deleting}
      />
    </div>
  );
};

export default AppCredentials;
