/**
 * History Page
 * View and manage pipeline execution history
 */

"use client";

import { useState, useMemo } from "react";
import { motion } from "framer-motion";
import {
  Clock,
  Bookmark,
  BookmarkCheck,
  Trash2,
  Search,
  Download,
  Upload,
  Filter,
  XCircle,
} from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { GlassCard, GlassBadge } from "@/components/ui/GlassCard";
import { MetricCard } from "@/components/ui/DataViz";
import { useToast } from "@/components/ui/Toast";
import {
  getHistory,
  deleteHistoryItem,
  toggleBookmark,
  searchHistory,
  getHistoryStats,
  exportHistory,
  importHistory,
  type HistoryItem,
} from "@/lib/history";
import { staggerContainer, staggerItem } from "@/lib/animations";

export default function HistoryPage() {
  const [history, setHistory] = useState<HistoryItem[]>(() => getHistory());
  const [searchQuery, setSearchQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "bookmarked">("all");
  const { success, error: showError } = useToast();

  const filteredHistory = useMemo(() => {
    let items = filter === "bookmarked" ? history.filter((h) => h.bookmarked) : history;
    
    if (searchQuery.trim()) {
      items = searchHistory(searchQuery);
    }
    
    return items;
  }, [history, searchQuery, filter]);

  const stats = useMemo(() => getHistoryStats(), [history]);

  const handleDelete = (id: string) => {
    if (confirm("Delete this history item?")) {
      deleteHistoryItem(id);
      setHistory(getHistory());
      success("Deleted", "History item removed");
    }
  };

  const handleToggleBookmark = (id: string) => {
    toggleBookmark(id);
    setHistory(getHistory());
  };

  const handleExport = () => {
    exportHistory();
    success("Exported", "History downloaded as JSON");
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      await importHistory(file);
      setHistory(getHistory());
      success("Imported", "History imported successfully");
    } catch (err) {
      showError("Import failed", "Could not import history file");
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />

      <main className="flex-1 px-4 py-6 max-w-7xl mx-auto w-full">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold mb-2">Pipeline History</h1>
          <p className="text-muted-foreground">
            View and manage your past pipeline executions
          </p>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          <MetricCard
            label="Total Runs"
            value={stats.totalRuns}
            icon={<Clock className="w-4 h-4" />}
          />
          <MetricCard
            label="Total Cost"
            value={`$${stats.totalCost.toFixed(2)}`}
            icon={<Clock className="w-4 h-4" />}
          />
          <MetricCard
            label="Avg Latency"
            value={`${Math.round(stats.averageLatency)}ms`}
            icon={<Clock className="w-4 h-4" />}
          />
          <MetricCard
            label="Total Tokens"
            value={stats.totalTokens.toLocaleString()}
            icon={<Clock className="w-4 h-4" />}
          />
        </div>

        {/* Controls */}
        <div className="flex flex-col sm:flex-row gap-4 mb-6">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search history..."
              className="w-full pl-10 pr-4 py-2 bg-card border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery("")}
                className="absolute right-3 top-1/2 transform -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                <XCircle className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex gap-2">
            <button
              onClick={() => setFilter("all")}
              className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                filter === "all"
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground hover:text-foreground"
              }`}
            >
              All
            </button>
            <button
              onClick={() => setFilter("bookmarked")}
              className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                filter === "bookmarked"
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground hover:text-foreground"
              }`}
            >
              <Bookmark className="w-4 h-4 inline mr-1" />
              Bookmarked
            </button>
          </div>

          <div className="flex gap-2">
            <button
              onClick={handleExport}
              className="px-4 py-2 bg-muted hover:bg-muted/80 rounded-lg transition-colors"
              title="Export history"
            >
              <Download className="w-4 h-4" />
            </button>
            <label className="px-4 py-2 bg-muted hover:bg-muted/80 rounded-lg transition-colors cursor-pointer">
              <Upload className="w-4 h-4" />
              <input
                type="file"
                accept="application/json"
                onChange={handleImport}
                className="hidden"
              />
            </label>
          </div>
        </div>

        {/* History List */}
        {filteredHistory.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground">
            {searchQuery ? "No results found" : "No history yet"}
          </div>
        ) : (
          <motion.div
            className="space-y-4"
            variants={staggerContainer}
            initial="initial"
            animate="animate"
          >
            {filteredHistory.map((item) => (
              <motion.div key={item.id} variants={staggerItem}>
                <GlassCard hoverable className="p-6">
                  <div className="flex items-start gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-2">
                        <GlassBadge>{item.taskType}</GlassBadge>
                        <span className="text-xs text-muted-foreground">
                          {new Date(item.timestamp).toLocaleString()}
                        </span>
                      </div>
                      
                      <div className="font-medium mb-2 truncate">{item.prompt}</div>
                      
                      <div className="text-sm text-muted-foreground line-clamp-2">
                        {item.response.final_answer}
                      </div>

                      <div className="flex items-center gap-4 mt-3 text-xs text-muted-foreground">
                        {item.response.metrics && (
                          <>
                            <span>${item.response.metrics.cost_usd?.toFixed(4)}</span>
                            <span>{item.response.metrics.latency_total_ms}ms</span>
                            <span>{item.response.metrics.total_tokens} tokens</span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        onClick={() => handleToggleBookmark(item.id)}
                        className="p-2 hover:bg-muted rounded-lg transition-colors"
                        title={item.bookmarked ? "Remove bookmark" : "Bookmark"}
                      >
                        {item.bookmarked ? (
                          <BookmarkCheck className="w-4 h-4 text-primary" />
                        ) : (
                          <Bookmark className="w-4 h-4" />
                        )}
                      </button>
                      <button
                        onClick={() => handleDelete(item.id)}
                        className="p-2 hover:bg-red-500/10 hover:text-red-500 rounded-lg transition-colors"
                        title="Delete"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </GlassCard>
              </motion.div>
            ))}
          </motion.div>
        )}
      </main>
    </div>
  );
}
