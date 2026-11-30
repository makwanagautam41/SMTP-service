import { useEffect, useState } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import {
  Activity,
  AlertCircle,
  ArrowUpRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Filter,
  RefreshCw,
  Send,
  X,
  XCircle,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import PageHeader from "@/components/site/page-header";

const DashboardSkeleton = () => (
  <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8 py-8 space-y-6 animate-pulse" aria-label="Loading dashboard">
    <div className="h-28 rounded-lg border border-border bg-card p-6" />
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      {[1, 2, 3, 4].map((item) => (
        <div key={item} className="h-28 rounded-lg border border-border bg-card p-4" />
      ))}
    </div>
    <div className="grid lg:grid-cols-5 gap-6">
      <div className="h-72 lg:col-span-3 rounded-lg border border-border bg-card" />
      <div className="h-72 lg:col-span-2 rounded-lg border border-border bg-card" />
    </div>
    <div className="h-96 rounded-lg border border-border bg-card" />
  </div>
);

const Dashboard = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState("all");
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [selectedEmail, setSelectedEmail] = useState(null);
  const { getDashboardData } = useAuth();

  const fetchData = async (showRefreshIndicator = false) => {
    if (showRefreshIndicator) setRefreshing(true);
    else setLoading(true);
    try {
      const result = await getDashboardData(currentPage, statusFilter);
      if (result) {
        setData(result);
        setLastUpdated(new Date());
      }
    } catch (error) {
      console.error("Dashboard Fetch Error:", error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [currentPage, statusFilter]);

  if (loading && !data) {
    return (
      <main className="min-h-screen bg-background">
        <DashboardSkeleton />
      </main>
    );
  }

  if (!data) {
    return (
      <main className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-4 bg-background">
        <Card className="max-w-md p-8 text-center">
          <AlertCircle className="mx-auto mb-3 text-destructive" size={36} />
          <h1 className="font-semibold text-lg text-foreground">Dashboard unavailable</h1>
          <p className="text-sm mt-2 text-muted-foreground">We could not load your delivery data.</p>
          <Button onClick={() => fetchData(true)} className="mt-5" size="sm">
            Try again
          </Button>
        </Card>
      </main>
    );
  }

  const { summary = {}, recentEmails = [], pagination } = data;
  const stats = [
    { label: "Total sent", value: summary.totalEmails || 0, icon: Send, badge: "neutral" },
    { label: "Delivered", value: summary.sentEmails || 0, icon: CheckCircle2, badge: "success" },
    { label: "Needs attention", value: summary.failedEmails || 0, icon: XCircle, badge: "destructive" },
    { label: "In queue", value: summary.pendingEmails || 0, icon: Clock3, badge: "warning" },
  ];

  const chartData = [
    { name: "Delivered", value: summary.sentEmails || 0 },
    { name: "Failed", value: summary.failedEmails || 0 },
    { name: "Queued", value: summary.pendingEmails || 0 },
  ];

  const pieData = [
    { name: "Delivered", value: summary.sentEmails || 0, color: "var(--foreground)" },
    { name: "Failed", value: summary.failedEmails || 0, color: "var(--destructive)" },
    { name: "Queued", value: summary.pendingEmails || 0, color: "var(--muted-foreground)" },
  ];

  const renderStatusBadge = (status) => {
    switch (status) {
      case "sent":
        return (
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-mono font-medium bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
            <CheckCircle2 size={12} /> Delivered
          </span>
        );
      case "failed":
        return (
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-mono font-medium bg-destructive/10 text-destructive border border-destructive/20">
            <XCircle size={12} /> Failed
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-mono font-medium bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
            <Clock3 size={12} /> Queued
          </span>
        );
    }
  };

  return (
    <main className="min-h-screen bg-background text-foreground">
      <PageHeader
        eyebrow="Delivery command center"
        title="Email performance, at a glance."
        description="A clear view of your queue, delivery health, and the latest messages moving through SMTPLite."
      />

      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* Controls row */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="text-xs text-muted-foreground font-mono">
            {lastUpdated ? `Last synchronized at ${lastUpdated.toLocaleTimeString()}` : "Live data"}
          </div>
          <Button
            onClick={() => fetchData(true)}
            disabled={refreshing}
            variant="outline"
            size="sm"
            className="gap-2"
          >
            <RefreshCw size={14} className={refreshing ? "animate-spin" : ""} />
            {refreshing ? "Refreshing…" : "Refresh"}
          </Button>
        </div>

        {/* 4 Stats Cards */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4" aria-label="Email summary">
          {stats.map(({ label, value, icon: Icon }) => (
            <Card key={label} className="hover:border-foreground/20 transition-colors shadow-xs">
              <CardContent className="pt-5">
                <div className="flex items-center justify-between text-muted-foreground">
                  <span className="w-8 h-8 rounded-md bg-muted border border-border flex items-center justify-center text-foreground">
                    <Icon size={16} />
                  </span>
                  <ArrowUpRight size={14} />
                </div>
                <p className="font-mono text-xs text-muted-foreground uppercase tracking-wider mt-4">
                  {label}
                </p>
                <p className="text-2xl md:text-3xl font-semibold tracking-tight text-foreground tabular-nums mt-1">
                  {value.toLocaleString()}
                </p>
              </CardContent>
            </Card>
          ))}
        </section>

        {/* Charts Grid */}
        <div className="grid lg:grid-cols-5 gap-6">
          <Card className="lg:col-span-3 min-w-0 shadow-xs">
            <CardHeader>
              <CardTitle className="text-base font-semibold">Delivery Volume</CardTitle>
              <CardDescription>Breakdown by delivery status</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="h-60 w-full min-w-0">
                <ResponsiveContainer width="100%" height={240} minWidth={0}>
                  <BarChart data={chartData}>
                    <XAxis
                      dataKey="name"
                      stroke="var(--muted-foreground)"
                      fontSize={11}
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis
                      stroke="var(--muted-foreground)"
                      fontSize={11}
                      tickLine={false}
                      axisLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "var(--card)",
                        borderColor: "var(--border)",
                        borderRadius: "8px",
                        fontSize: "12px",
                      }}
                    />
                    <Bar dataKey="value" fill="var(--foreground)" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          <Card className="lg:col-span-2 min-w-0 shadow-xs">
            <CardHeader>
              <CardTitle className="text-base font-semibold">Status Ratio</CardTitle>
              <CardDescription>Proportion of delivered vs pending vs failed</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="h-60 w-full min-w-0 flex items-center justify-center">
                <ResponsiveContainer width="100%" height={240} minWidth={0}>
                  <PieChart>
                    <Pie
                      data={pieData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={50}
                      outerRadius={75}
                      stroke="var(--card)"
                      strokeWidth={2}
                    >
                      {pieData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "var(--card)",
                        borderColor: "var(--border)",
                        borderRadius: "8px",
                        fontSize: "12px",
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Email Logs Table */}
        <Card className="shadow-xs overflow-hidden">
          <CardHeader className="border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <CardTitle className="text-base font-semibold">Message Logs</CardTitle>
              <CardDescription>Recent transactional emails sent through your account</CardDescription>
            </div>
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-xs text-muted-foreground mr-1 flex items-center gap-1 font-mono">
                <Filter size={12} /> Filter:
              </span>
              {["all", "sent", "failed", "pending"].map((status) => (
                <Button
                  key={status}
                  variant={statusFilter === status ? "default" : "outline"}
                  size="sm"
                  onClick={() => {
                    setStatusFilter(status);
                    setCurrentPage(1);
                  }}
                  className="h-7 px-2.5 text-xs capitalize"
                >
                  {status}
                </Button>
              ))}
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-muted/50 border-b border-border text-muted-foreground font-mono uppercase tracking-wider">
                  <tr>
                    <th className="px-4 py-3">Subject</th>
                    <th className="px-4 py-3">Recipient</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Queued At</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {recentEmails.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-4 py-12 text-center text-muted-foreground">
                        No messages found for this filter.
                      </td>
                    </tr>
                  ) : (
                    recentEmails.map((email) => (
                      <tr
                        key={email._id}
                        onClick={() => setSelectedEmail(email)}
                        className="hover:bg-muted/50 transition-colors cursor-pointer"
                      >
                        <td className="px-4 py-3 font-medium text-foreground max-w-[240px] truncate">
                          {email.subject || "(No subject)"}
                        </td>
                        <td className="px-4 py-3 text-muted-foreground max-w-[200px] truncate font-mono">
                          {email.to}
                        </td>
                        <td className="px-4 py-3">{renderStatusBadge(email.status)}</td>
                        <td className="px-4 py-3 text-muted-foreground font-mono">
                          {new Date(email.createdAt).toLocaleString()}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {pagination && pagination.totalPages > 1 && (
              <div className="p-3 border-t border-border flex items-center justify-between text-xs text-muted-foreground">
                <span className="font-mono">
                  Page {pagination.page} of {pagination.totalPages} ({pagination.totalFiltered} messages)
                </span>
                <div className="flex items-center gap-1">
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    disabled={currentPage === 1}
                    className="h-7 w-7"
                  >
                    <ChevronLeft size={14} />
                  </Button>
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={() => setCurrentPage((p) => Math.min(pagination.totalPages, p + 1))}
                    disabled={currentPage === pagination.totalPages}
                    className="h-7 w-7"
                  >
                    <ChevronRight size={14} />
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Detail Dialog */}
      {selectedEmail && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
          onClick={() => setSelectedEmail(null)}
        >
          <div
            className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-lg border border-border bg-card p-6 shadow-2xl space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-start gap-4">
              <div>
                <p className="font-mono text-xs text-muted-foreground uppercase tracking-wider">
                  Delivery record
                </p>
                <h2 className="text-lg font-semibold tracking-tight text-foreground mt-1">
                  {selectedEmail.subject || "(No subject)"}
                </h2>
                <p className="font-mono text-[11px] text-muted-foreground mt-0.5 break-all">
                  {selectedEmail._id}
                </p>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setSelectedEmail(null)}
                className="h-7 w-7 rounded-md"
              >
                <X size={15} />
              </Button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              {[
                ["From", selectedEmail.from || "SMTPLite"],
                ["To", selectedEmail.to],
                ["Status", selectedEmail.status],
                ["Attempts", selectedEmail.attempts || 0],
                ["Queued", selectedEmail.createdAt && new Date(selectedEmail.createdAt).toLocaleString()],
                ["Updated", selectedEmail.updatedAt && new Date(selectedEmail.updatedAt).toLocaleString()],
              ].map(([lbl, val]) => (
                <div key={lbl} className="p-2.5 rounded-md border border-border bg-muted/40">
                  <p className="font-mono text-[10px] text-muted-foreground uppercase">{lbl}</p>
                  <p className="font-medium text-foreground mt-0.5 break-words">{val}</p>
                </div>
              ))}
            </div>

            {selectedEmail.lastError && (
              <div className="p-3 rounded-md border border-destructive/30 bg-destructive/10 text-xs text-destructive">
                <strong>Latest error:</strong> {selectedEmail.lastError}
              </div>
            )}
          </div>
        </div>
      )}
    </main>
  );
};

export default Dashboard;
