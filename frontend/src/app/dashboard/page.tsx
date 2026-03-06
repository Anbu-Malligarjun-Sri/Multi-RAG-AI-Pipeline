"use client";

import { useMemo, useState, useEffect } from "react";
import Link from "next/link";
import { Search, Inbox } from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { KpiCards } from "@/components/dashboard/KpiCards";
import { ModelUsageChart } from "@/components/dashboard/ModelUsageChart";
import { TaskDistributionChart } from "@/components/dashboard/TaskDistributionChart";
import { CostTimelineChart } from "@/components/dashboard/CostTimelineChart";
import { HistoryList } from "@/components/dashboard/HistoryList";
import { EmptyState } from "@/components/ui/EmptyState";
import { MOCK_ANALYTICS, MOCK_HISTORY } from "@/lib/mock-data";
import { cn } from "@/lib/utils";
import type { DashboardAnalytics, HistoryItem } from "@/types/api";

const TABS = ["Overview", "History"] as const;

export default function DashboardPage() {
  const [tab, setTab] = useState<(typeof TABS)[number]>("Overview");
  const [search, setSearch] = useState("");
  const [analytics, setAnalytics] = useState<DashboardAnalytics>(MOCK_ANALYTICS);
  const [history, setHistory] = useState<HistoryItem[]>(MOCK_HISTORY.items);

  useEffect(() => {
    const load = async () => {
      try {
        const [analyticsRes, historyRes] = await Promise.all([
          fetch("/api/v1/dashboard/analytics", { cache: "no-store" }),
          fetch("/api/v1/dashboard/history?limit=100", { cache: "no-store" }),
        ]);

        if (analyticsRes.ok) {
          const a = (await analyticsRes.json()) as DashboardAnalytics;
          setAnalytics(a);
        }
        if (historyRes.ok) {
          const h = (await historyRes.json()) as { items: HistoryItem[] };
          setHistory(h.items ?? []);
        }
      } catch {
        // Keep mock fallback if backend is unavailable
      }
    };

    load();
  }, []);

  const filteredHistory = useMemo(
    () => history.filter((item) => item.prompt.toLowerCase().includes(search.toLowerCase())),
    [history, search],
  );

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />

      <main className="flex-1 overflow-y-auto">
        <div className="max-w-6xl mx-auto px-4 py-6 space-y-6">
          <h1 className="text-xl font-bold">Dashboard</h1>

          <div className="inline-flex p-0.5 rounded-lg bg-muted">
            {TABS.map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={cn(
                  "px-4 py-1.5 rounded-md text-sm font-medium transition-all",
                  tab === t
                    ? "bg-background shadow-sm text-foreground"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {t}
              </button>
            ))}
          </div>

          {tab === "Overview" && (
            <div className="space-y-6">
              <KpiCards analytics={analytics} />
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <ModelUsageChart data={analytics.model_distribution} />
                <TaskDistributionChart data={analytics.task_type_distribution} />
              </div>
              <CostTimelineChart data={analytics.cost_over_time} />
            </div>
          )}

          {tab === "History" && (
            <div className="space-y-4">
              <div className="relative max-w-sm">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search prompts..."
                  className="w-full h-9 pl-9 pr-3 rounded-lg border border-border bg-background text-sm outline-none focus:ring-1 focus:ring-ring"
                />
              </div>

              {filteredHistory.length > 0 ? (
                <HistoryList items={filteredHistory} />
              ) : (
                <EmptyState
                  icon={Inbox}
                  title="No requests yet"
                  description="Run your first pipeline query to see results here."
                  action={
                    <Link
                      href="/"
                      className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
                    >
                      Go to Pipeline →
                    </Link>
                  }
                />
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
