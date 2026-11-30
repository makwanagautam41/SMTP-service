import React, { useEffect, useState, useCallback, useRef } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Loader2, Eye, ChevronLeft, ChevronRight, FileCode, Plus } from "lucide-react";
import { useEmailTemplate } from "../context/EmailTemplateContext";
import { useAuth } from "../context/AuthContext";
import TemplatePreviewModal from "../components/TemplatePreviewModal";
import HtmlPreview from "../components/HtmlPreview";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import PageHeader from "@/components/site/page-header";
import CTABanner from "@/components/site/cta-banner";

const ITEMS_PER_PAGE = 9;

const EmailTemplate = () => {
  const { publicTemplates, myTemplates, pagination, loading, fetchPublicTemplates, fetchMyTemplates } = useEmailTemplate();
  const { user } = useAuth();

  const [activeTab, setActiveTab]           = useState("public");
  const [clientPage, setClientPage]         = useState(1);
  const [isLoadingMore, setIsLoadingMore]   = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState(null);
  const [isPreviewOpen, setIsPreviewOpen]   = useState(false);
  const [previewMode, setPreviewMode]       = useState("template");

  const hasFetchedPublic = useRef(false);
  const hasFetchedMy     = useRef(false);

  const fetchPublicData = useCallback(() => {
    if (!hasFetchedPublic.current) { hasFetchedPublic.current = true; fetchPublicTemplates({ page: 1, limit: 10 }); }
  }, [fetchPublicTemplates]);

  const fetchMyData = useCallback(() => {
    if (!hasFetchedMy.current) { hasFetchedMy.current = true; fetchMyTemplates(); }
  }, [fetchMyTemplates]);

  useEffect(() => {
    setClientPage(1);
    if (activeTab === "public") fetchPublicData();
    else fetchMyData();
  }, [activeTab, fetchPublicData, fetchMyData]);

  const rawTemplates = activeTab === "public" ? publicTemplates : myTemplates;
  const displayedTemplates = Array.isArray(rawTemplates) ? rawTemplates : [];
  const totalClientPages   = Math.ceil(displayedTemplates.length / ITEMS_PER_PAGE);
  const paginatedTemplates = displayedTemplates.slice((clientPage - 1) * ITEMS_PER_PAGE, clientPage * ITEMS_PER_PAGE);

  const handleClientPageChange = (page) => {
    if (page < 1 || page > totalClientPages) return;
    setClientPage(page);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleLoadMore = async () => {
    if (!pagination?.hasNextPage || isLoadingMore) return;
    setIsLoadingMore(true);
    await fetchPublicTemplates({ page: pagination.page + 1, limit: pagination.limit });
    setIsLoadingMore(false);
  };

  const openPreview = (template, mode) => {
    setSelectedTemplate(template);
    setPreviewMode(mode);
    setIsPreviewOpen(true);
  };

  return (
    <div className="bg-background min-h-screen">
      <PageHeader
        eyebrow="Templates"
        title="Email templates."
        description="Browse and reuse pre-built templates, or create your own."
      />

      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8 py-10">
        {/* Controls row */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
          {user && (
            <Tabs value={activeTab} onValueChange={setActiveTab}>
              <TabsList>
                <TabsTrigger value="public">Public</TabsTrigger>
                <TabsTrigger value="my">My templates</TabsTrigger>
              </TabsList>
            </Tabs>
          )}
          <Button asChild className="sm:ml-auto">
            <Link to="/create-template">
              <Plus size={15} /> Create template
            </Link>
          </Button>
        </div>

        {/* Loading skeletons */}
        {loading && displayedTemplates.length === 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <Card key={i}>
                <CardContent className="pt-6 space-y-3">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-36 w-full" />
                  <Skeleton className="h-9 w-full" />
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* Empty state */}
        {!loading && displayedTemplates.length === 0 && (
          <Card className="py-16 text-center">
            <CardContent>
              <p className="text-muted-foreground text-sm">No templates found.</p>
              <Button asChild className="mt-4" size="sm">
                <Link to="/create-template">Create your first template</Link>
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {paginatedTemplates.map((template) => (
            <motion.div
              key={template._id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
            >
              <Card className="h-full flex flex-col hover:border-foreground/20 hover:shadow-xs transition-all duration-200 group">
                <CardContent className="pt-5 flex flex-col h-full gap-4">
                  {/* Owner */}
                  <div className="flex items-center gap-2 rounded-full border border-border bg-background px-3 py-1.5 w-fit">
                    <img
                      src={template.owner?.profilePic}
                      alt={template.owner?.name}
                      className="w-6 h-6 rounded-full object-cover"
                    />
                    <p className="text-xs font-medium text-foreground truncate max-w-[140px]">
                      {template.owner?.name}
                    </p>
                  </div>

                  <h3 className="font-semibold text-sm text-foreground line-clamp-2 leading-snug">
                    {template.subject}
                  </h3>

                  {/* Preview thumbnail */}
                  <div className="rounded-lg border border-border overflow-hidden" style={{ height: 140 }}>
                    <HtmlPreview html={template.html} scale={0.5} className="bg-white" />
                  </div>

                  {/* Actions */}
                  <div className="mt-auto flex gap-2">
                    <Button
                      size="sm"
                      className="flex-1"
                      onClick={() => openPreview(template, "template")}
                    >
                      <Eye size={14} /> Preview
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => openPreview(template, "details")}
                      aria-label="View code"
                    >
                      <FileCode size={14} />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>

        {/* Client pagination */}
        {totalClientPages > 1 && (
          <div className="flex justify-center items-center gap-4 mt-10">
            <Button
              variant="outline"
              size="icon"
              onClick={() => handleClientPageChange(clientPage - 1)}
              disabled={clientPage === 1}
              aria-label="Previous page"
            >
              <ChevronLeft size={16} />
            </Button>
            <span className="text-sm text-muted-foreground tabular-nums">
              {clientPage} / {totalClientPages}
            </span>
            <Button
              variant="outline"
              size="icon"
              onClick={() => handleClientPageChange(clientPage + 1)}
              disabled={clientPage === totalClientPages}
              aria-label="Next page"
            >
              <ChevronRight size={16} />
            </Button>
          </div>
        )}

        {/* Load more (public only) */}
        {activeTab === "public" && pagination?.hasNextPage && (
          <div className="flex justify-center mt-8">
            <Button variant="outline" onClick={handleLoadMore} disabled={isLoadingMore}>
              {isLoadingMore ? <><Loader2 size={15} className="animate-spin" /> Loading…</> : "Load more"}
            </Button>
          </div>
        )}
      </div>

      <TemplatePreviewModal
        isOpen={isPreviewOpen}
        template={selectedTemplate}
        previewMode={previewMode}
        onClose={() => setIsPreviewOpen(false)}
      />
    </div>
  );
};

export default EmailTemplate;
