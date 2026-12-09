import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  IconBookmarkPlus,
  IconCheck,
  IconDotsVertical,
  IconEye,
  IconFileCode,
  IconLoader2,
  IconPlus,
  IconSearch,
  IconTemplate,
  IconTrash,
  IconUser,
} from "@tabler/icons-react";
import { toast } from "sonner";
import TemplatePreviewModal from "../components/TemplatePreviewModal";
import HtmlPreview from "../components/HtmlPreview";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import PageHeader from "@/components/site/page-header";
import ConfirmAlertDialog from "@/components/shared/ConfirmAlertDialog";
import { EmptyState, ErrorState } from "@/components/shared/StateViews";
import { useAuthStore, selectUser } from "@/stores/useAuthStore";
import {
  useDeleteTemplateMutation,
  useMyTemplatesQuery,
  usePublicTemplatesQuery,
  useSaveTemplateCopyMutation,
} from "@/hooks/useTemplateQueries";
import { useRouteQuery } from "@/hooks/useRouteQueryParam";

const PAGE_LIMIT = 9;

function buildPageNumbers(currentPage, totalPages) {
  if (totalPages <= 5) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const pages = [1];
  if (currentPage > 3) pages.push("ellipsis-start");
  const start = Math.max(2, currentPage - 1);
  const end = Math.min(totalPages - 1, currentPage + 1);
  for (let i = start; i <= end; i++) pages.push(i);
  if (currentPage < totalPages - 2) pages.push("ellipsis-end");
  pages.push(totalPages);
  return pages;
}

export default function EmailTemplate() {
  const user = useAuthStore(selectUser);
  const navigate = useNavigate();
  const { getParam, setParams } = useRouteQuery();

  const rawTab = getParam("tab", "public");
  const activeTab = user && rawTab === "my" ? "my" : "public";
  const page = Math.max(parseInt(getParam("page", "1"), 10) || 1, 1);
  const urlSearch = getParam("search", "");
  const previewId = getParam("preview", "");
  const rawPreviewMode = getParam("mode", "template");
  const previewMode = rawPreviewMode === "details" ? "details" : "template";
  const deleteId = getParam("delete", "");

  const [searchInput, setSearchInput] = useState(urlSearch);
  const [savingTemplateId, setSavingTemplateId] = useState(null);

  useEffect(() => {
    setSearchInput(urlSearch);
  }, [urlSearch]);

  useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed === urlSearch) return;
    const timer = setTimeout(() => {
      setParams({ search: trimmed || null, page: null }, { replace: true });
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput, urlSearch, setParams]);

  const queryParams = {
    page,
    limit: PAGE_LIMIT,
    search: urlSearch,
  };

  const publicQuery = usePublicTemplatesQuery(queryParams, activeTab === "public");
  const myQuery = useMyTemplatesQuery(queryParams, activeTab === "my");

  const activeQuery = activeTab === "public" ? publicQuery : myQuery;
  const templates = activeQuery.data?.templates || [];
  const pagination = activeQuery.data?.pagination || {
    page: 1,
    totalPages: 1,
    total: 0,
    hasNextPage: false,
    hasPrevPage: false,
  };

  const selectedTemplate = previewId
    ? templates.find((t) => String(t._id) === String(previewId)) || null
    : null;
  const isPreviewOpen = Boolean(selectedTemplate);
  const deleteTarget = deleteId
    ? templates.find((t) => String(t._id) === String(deleteId)) || null
    : null;

  const deleteMutation = useDeleteTemplateMutation();
  const saveCopyMutation = useSaveTemplateCopyMutation();

  const handleTabChange = (nextTab) => {
    setParams({
      tab: nextTab === "public" ? null : nextTab,
      page: null,
    });
  };

  const handlePageChange = (nextPage) => {
    if (nextPage < 1 || nextPage > pagination.totalPages) return;
    setParams({ page: nextPage <= 1 ? null : nextPage });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const openPreview = (template, mode) => {
    setParams({
      preview: template._id,
      mode: mode === "template" ? null : mode,
    });
  };

  const handleSaveToMyTemplates = async (template) => {
    if (!user) {
      toast.info("Sign in to save templates to your library.");
      navigate(`/login?redirect=${encodeURIComponent("/email-template")}`);
      return;
    }
    if (template.isSavedByMe || savingTemplateId === template._id) {
      return;
    }
    setSavingTemplateId(template._id);
    try {
      await saveCopyMutation.mutateAsync(template);
    } finally {
      setSavingTemplateId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    await deleteMutation.mutateAsync(deleteTarget._id);
    setParams({ delete: null }, { replace: true });
  };

  const pageNumbers = buildPageNumbers(pagination.page || page, pagination.totalPages || 1);

  return (
    <div className="bg-background min-h-screen">
      <PageHeader
        eyebrow="Templates"
        title="Email Templates"
        description="Browse shared HTML templates, save independent copies under your account, or create custom templates."
        actions={
          <Button asChild size="sm" className="gap-1.5">
            <Link to="/create-template">
              <IconPlus className="size-4" />
              Create template
            </Link>
          </Button>
        }
      />

      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* Filter & Tab Controls */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3 flex-wrap">
            {user && (
              <Tabs value={activeTab} onValueChange={handleTabChange}>
                <TabsList>
                  <TabsTrigger value="public">Public Gallery</TabsTrigger>
                  <TabsTrigger value="my">My Templates</TabsTrigger>
                </TabsList>
              </Tabs>
            )}
            {activeQuery.isFetching && !activeQuery.isLoading && (
              <span className="inline-flex items-center gap-1.5 text-xs font-mono text-muted-foreground">
                <IconLoader2 className="size-3.5 animate-spin" />
                Updating...
              </span>
            )}
          </div>

          <div className="relative w-full sm:w-72">
            <IconSearch className="size-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              type="search"
              placeholder="Search templates by subject..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="pl-9"
            />
          </div>
        </div>

        {/* Loading State */}
        {activeQuery.isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <Card key={i}>
                <CardContent className="pt-6 space-y-3">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-36 w-full" />
                  <Skeleton className="h-9 w-full" />
                </CardContent>
              </Card>
            ))}
          </div>
        ) : activeQuery.isError ? (
          <ErrorState
            title="Could not load templates"
            description={activeQuery.error?.message || "Please try again."}
            onRetry={activeQuery.refetch}
            retrying={activeQuery.isFetching}
          />
        ) : templates.length === 0 ? (
          <EmptyState
            icon={IconTemplate}
            title={urlSearch ? "No matching templates" : "No templates found"}
            description={
              urlSearch
                ? `No templates match "${urlSearch}".`
                : activeTab === "my"
                  ? "Create a template or save one from the Public Gallery to start using it with your API keys."
                  : "No public templates are currently available."
            }
            action={
              urlSearch ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setSearchInput("");
                    setParams({ search: null, page: null }, { replace: true });
                  }}
                >
                  Clear search
                </Button>
              ) : (
                <Button asChild size="sm">
                  <Link to="/create-template">Create template</Link>
                </Button>
              )
            }
          />
        ) : (
          <>
            {/* Template Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {templates.map((template) => {
                const isOwner = Boolean(
                  user &&
                    (template.owner?._id === user._id ||
                      template.owner === user._id ||
                      activeTab === "my")
                );
                const isSavingThis = savingTemplateId === template._id;
                const alreadySaved = Boolean(template.isSavedByMe);

                return (
                  <Card
                    key={template._id}
                    className="h-full flex flex-col hover:border-foreground/20 transition-colors"
                  >
                    <CardContent className="pt-5 flex flex-col h-full gap-3.5">
                      {/* Header row: owner + ownership dropdown menu */}
                      <div className="flex items-center justify-between gap-2">
                        <div className="inline-flex items-center gap-1.5 rounded-md border border-border bg-muted/40 px-2.5 py-1 min-w-0">
                          <IconUser className="size-3.5 text-muted-foreground shrink-0" />
                          <span className="text-xs font-medium text-foreground truncate max-w-[140px]">
                            {template.owner?.name || "Account owner"}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {template.copiedFrom && (
                            <Badge variant="outline" className="text-[10px] font-mono">
                              Saved copy
                            </Badge>
                          )}
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                aria-label={`Options for ${template.subject}`}
                              >
                                <IconDotsVertical className="size-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              {isOwner ? (
                                <DropdownMenuItem
                                  variant="destructive"
                                  onClick={() => setParams({ delete: template._id })}
                                >
                                  <IconTrash className="size-4" />
                                  Delete
                                </DropdownMenuItem>
                              ) : (
                                <DropdownMenuItem
                                  disabled={alreadySaved || isSavingThis}
                                  onClick={() => handleSaveToMyTemplates(template)}
                                >
                                  {isSavingThis ? (
                                    <IconLoader2 className="size-4 animate-spin" />
                                  ) : alreadySaved ? (
                                    <IconCheck className="size-4" />
                                  ) : (
                                    <IconBookmarkPlus className="size-4" />
                                  )}
                                  {alreadySaved ? "Saved to My Templates" : "Save to My Templates"}
                                </DropdownMenuItem>
                              )}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      </div>

                      <h3 className="font-semibold text-sm text-foreground line-clamp-2 leading-snug">
                        {template.subject}
                      </h3>

                      <div className="rounded-lg border border-border overflow-hidden h-[144px] bg-white">
                        <HtmlPreview html={template.html} scale={0.5} />
                      </div>

                      <div className="mt-auto flex items-center gap-2">
                        <Button
                          size="sm"
                          className="flex-1 gap-1.5"
                          onClick={() => openPreview(template, "template")}
                        >
                          <IconEye className="size-4" />
                          Preview
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => openPreview(template, "details")}
                          aria-label="Inspect template ID and variables"
                          title="Inspect template ID & variables"
                        >
                          <IconFileCode className="size-4" />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>

            {/* Server-side Pagination */}
            {pagination.totalPages > 1 && (
              <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 border-t border-border">
                <p className="text-xs font-mono text-muted-foreground">
                  Page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
                </p>

                <Pagination className="w-auto mx-0">
                  <PaginationContent>
                    <PaginationItem>
                      <PaginationPrevious
                        href="#"
                        onClick={(e) => {
                          e.preventDefault();
                          handlePageChange(pagination.page - 1);
                        }}
                        aria-disabled={!pagination.hasPrevPage}
                        className={!pagination.hasPrevPage ? "pointer-events-none opacity-50" : ""}
                      />
                    </PaginationItem>

                    {pageNumbers.map((num, idx) =>
                      typeof num === "string" ? (
                        <PaginationItem key={`${num}-${idx}`}>
                          <PaginationEllipsis />
                        </PaginationItem>
                      ) : (
                        <PaginationItem key={num}>
                          <PaginationLink
                            href="#"
                            isActive={num === pagination.page}
                            onClick={(e) => {
                              e.preventDefault();
                              handlePageChange(num);
                            }}
                          >
                            {num}
                          </PaginationLink>
                        </PaginationItem>
                      )
                    )}

                    <PaginationItem>
                      <PaginationNext
                        href="#"
                        onClick={(e) => {
                          e.preventDefault();
                          handlePageChange(pagination.page + 1);
                        }}
                        aria-disabled={!pagination.hasNextPage}
                        className={!pagination.hasNextPage ? "pointer-events-none opacity-50" : ""}
                      />
                    </PaginationItem>
                  </PaginationContent>
                </Pagination>
              </div>
            )}
          </>
        )}
      </div>

      <TemplatePreviewModal
        isOpen={isPreviewOpen}
        template={selectedTemplate}
        previewMode={previewMode}
        onClose={() => setParams({ preview: null, mode: null }, { replace: true })}
      />

      <ConfirmAlertDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setParams({ delete: null }, { replace: true });
        }}
        onConfirm={handleConfirmDelete}
        loading={deleteMutation.isPending}
        title="Delete Email Template"
        description={`Are you sure you want to delete "${deleteTarget?.subject}"? Any independent copies saved by other users will remain unaffected, but API calls targeting your templateId directly will fail.`}
        confirmLabel="Delete template"
      />
    </div>
  );
}
