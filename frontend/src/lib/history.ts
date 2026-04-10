/**
 * Pipeline History Management
 * Store, retrieve, and manage pipeline execution history
 */

import type { MultiRAGResponse } from "@/types/api";

export interface HistoryItem {
  id: string;
  timestamp: number;
  prompt: string;
  taskType: string;
  response: MultiRAGResponse;
  bookmarked: boolean;
  tags?: string[];
}

const STORAGE_KEY = "multirag-history";
const MAX_HISTORY_ITEMS = 100;

/**
 * Save a pipeline result to history
 */
export function saveToHistory(
  prompt: string,
  taskType: string,
  response: MultiRAGResponse
): HistoryItem {
  const history = getHistory();
  
  const item: HistoryItem = {
    id: response.request_id || `history-${Date.now()}`,
    timestamp: Date.now(),
    prompt,
    taskType,
    response,
    bookmarked: false,
  };

  // Add to beginning and limit size
  history.unshift(item);
  if (history.length > MAX_HISTORY_ITEMS) {
    history.splice(MAX_HISTORY_ITEMS);
  }

  saveHistory(history);
  return item;
}

/**
 * Get all history items
 */
export function getHistory(): HistoryItem[] {
  if (typeof window === "undefined") return [];
  
  try {
    const data = localStorage.getItem(STORAGE_KEY);
    return data ? JSON.parse(data) : [];
  } catch (error) {
    console.error("Failed to load history:", error);
    return [];
  }
}

/**
 * Get a specific history item
 */
export function getHistoryItem(id: string): HistoryItem | null {
  const history = getHistory();
  return history.find((item) => item.id === id) || null;
}

/**
 * Delete a history item
 */
export function deleteHistoryItem(id: string): void {
  const history = getHistory();
  const filtered = history.filter((item) => item.id !== id);
  saveHistory(filtered);
}

/**
 * Clear all history
 */
export function clearHistory(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem(STORAGE_KEY);
}

/**
 * Toggle bookmark on a history item
 */
export function toggleBookmark(id: string): void {
  const history = getHistory();
  const item = history.find((h) => h.id === id);
  if (item) {
    item.bookmarked = !item.bookmarked;
    saveHistory(history);
  }
}

/**
 * Add tags to a history item
 */
export function addTag(id: string, tag: string): void {
  const history = getHistory();
  const item = history.find((h) => h.id === id);
  if (item) {
    item.tags = item.tags || [];
    if (!item.tags.includes(tag)) {
      item.tags.push(tag);
      saveHistory(history);
    }
  }
}

/**
 * Remove tag from a history item
 */
export function removeTag(id: string, tag: string): void {
  const history = getHistory();
  const item = history.find((h) => h.id === id);
  if (item && item.tags) {
    item.tags = item.tags.filter((t) => t !== tag);
    saveHistory(history);
  }
}

/**
 * Get bookmarked items only
 */
export function getBookmarkedItems(): HistoryItem[] {
  return getHistory().filter((item) => item.bookmarked);
}

/**
 * Search history
 */
export function searchHistory(query: string): HistoryItem[] {
  const history = getHistory();
  const lowerQuery = query.toLowerCase();
  
  return history.filter((item) => {
    return (
      item.prompt.toLowerCase().includes(lowerQuery) ||
      item.response.final_answer?.toLowerCase().includes(lowerQuery) ||
      item.tags?.some((tag) => tag.toLowerCase().includes(lowerQuery))
    );
  });
}

/**
 * Get history statistics
 */
export interface HistoryStats {
  totalRuns: number;
  totalCost: number;
  averageCost: number;
  totalTokens: number;
  averageLatency: number;
  taskTypeDistribution: Record<string, number>;
  modelUsageCount: Record<string, number>;
}

export function getHistoryStats(): HistoryStats {
  const history = getHistory();
  
  const stats: HistoryStats = {
    totalRuns: history.length,
    totalCost: 0,
    averageCost: 0,
    totalTokens: 0,
    averageLatency: 0,
    taskTypeDistribution: {},
    modelUsageCount: {},
  };

  if (history.length === 0) return stats;

  let totalLatency = 0;

  history.forEach((item) => {
    // Cost and tokens
    if (item.response.metrics) {
      stats.totalCost += item.response.metrics.cost_usd || 0;
      stats.totalTokens += item.response.metrics.total_tokens || 0;
      totalLatency += item.response.metrics.latency_total_ms || 0;
    }

    // Task type distribution
    stats.taskTypeDistribution[item.taskType] =
      (stats.taskTypeDistribution[item.taskType] || 0) + 1;

    // Model usage
    if (item.response.per_model) {
      Object.keys(item.response.per_model).forEach((modelId) => {
        stats.modelUsageCount[modelId] =
          (stats.modelUsageCount[modelId] || 0) + 1;
      });
    }
  });

  stats.averageCost = stats.totalCost / history.length;
  stats.averageLatency = totalLatency / history.length;

  return stats;
}

/**
 * Export history as JSON
 */
export function exportHistory(): void {
  const history = getHistory();
  const dataStr = JSON.stringify(history, null, 2);
  const blob = new Blob([dataStr], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `multirag-history-${Date.now()}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Import history from JSON
 */
export function importHistory(file: File): Promise<void> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const imported = JSON.parse(e.target?.result as string) as HistoryItem[];
        const existing = getHistory();
        const merged = [...imported, ...existing];
        
        // Remove duplicates by ID
        const unique = Array.from(
          new Map(merged.map((item) => [item.id, item])).values()
        );
        
        saveHistory(unique.slice(0, MAX_HISTORY_ITEMS));
        resolve();
      } catch (error) {
        reject(error);
      }
    };
    reader.onerror = reject;
    reader.readAsText(file);
  });
}

/**
 * Helper to save history
 */
function saveHistory(history: HistoryItem[]): void {
  if (typeof window === "undefined") return;
  
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(history));
  } catch (error) {
    console.error("Failed to save history:", error);
  }
}
