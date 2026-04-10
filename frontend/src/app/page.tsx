"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  Download,
  Share2,
  Bookmark,
  Copy,
  FileText,
  Zap,
  Settings as SettingsIcon,
  History,
  BarChart3,
} from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { TaskTypeSelector } from "@/components/pipeline/TaskTypeSelector";
import { PromptInput } from "@/components/pipeline/PromptInput";
import { PipelineProgress } from "@/components/pipeline/PipelineProgress";
import { ResultsPanel } from "@/components/results/ResultsPanel";
import { ModelComparison } from "@/components/results/ModelComparison";
import { DebateTimeline } from "@/components/debate/DebateTimeline";
import {
  SettingsPanel,
  type PipelineSettings,
} from "@/components/settings/SettingsPanel";
import { CommandPalette, useCommandPalette, type Command } from "@/components/ui/CommandPalette";
import { GlassFAB } from "@/components/ui/GlassCard";
import { useToast } from "@/components/ui/Toast";
import { useStreamingPipeline } from "@/hooks/useStreamingPipeline";
import { useLocalStorage } from "@/hooks/useLocalStorage";
import { useKeyboardShortcuts } from "@/hooks/useKeyboardShortcuts";
import { DEFAULT_SETTINGS } from "@/lib/constants";
import { saveToHistory } from "@/lib/history";
import {
  exportAsJSON,
  exportAsMarkdown,
  generateShareLink,
  buildCopyText,
  copyToClipboard,
  printResult,
} from "@/lib/export";
import { fadeInUp } from "@/lib/animations";
import type { TaskType, UserAPIKeys } from "@/types/api";
import { useIsMobile } from "@/hooks/useIsMobile";


function looksLikeCodeRequest(prompt: string): boolean {
  const normalized = prompt.toLowerCase();
  return [
    "write code",
    "give me code",
    "python code",
    "javascript code",
    "typescript code",
    "implement",
    "algorithm",
    "function",
    "class",
    "script",
    "snippet",
  ].some((hint) => normalized.includes(hint));
}

export default function HomePage() {
  const router = useRouter();
  const isMobile = useIsMobile();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [prompt, setPrompt] = useState("");
  const [taskType, setTaskType] = useState<TaskType>(DEFAULT_SETTINGS.task_type);
  const [tone, setTone] = useState(DEFAULT_SETTINGS.tone);
  const [apiKeys, setApiKeys] = useState<UserAPIKeys>({});
  const { success, error: showError, info } = useToast();
  const lastSavedHistoryId = useRef<string | null>(null);

  const [settings, setSettings] = useLocalStorage<PipelineSettings>(
    "multirag-settings",
    {
      models: DEFAULT_SETTINGS.models,
      debate_rounds: DEFAULT_SETTINGS.debate_rounds,
      debate_strategy: DEFAULT_SETTINGS.debate_strategy,
      max_cost_usd: DEFAULT_SETTINGS.max_cost_usd,
      max_tokens: DEFAULT_SETTINGS.max_tokens,
      temperature: DEFAULT_SETTINGS.temperature,
      include_provenance: DEFAULT_SETTINGS.include_provenance,
      run_sandbox: DEFAULT_SETTINGS.run_sandbox,
    },
  );

  const { state, run, cancel, reset } = useStreamingPipeline();

  const handleSubmit = useCallback(() => {
    if (!prompt.trim() || state.isRunning) return;
    reset();
    const effectiveTaskType = looksLikeCodeRequest(prompt) ? "code" : taskType;
    const isCodeTask = effectiveTaskType === "code";
    
    // For code tasks, use higher token limit (up to 4096) to ensure complete code generation
    const codeOptimizedTokens = Math.min(Math.max(settings.max_tokens, 2048), 4096);
    
    run({
      prompt,
      task_type: effectiveTaskType,
      user_api_keys: apiKeys,
      tone: tone === "Auto" ? undefined : tone,
      options: {
        models: settings.models,
        debate_rounds: settings.debate_rounds,
        debate_strategy: settings.debate_strategy,
        max_cost_usd: settings.max_cost_usd,
        max_tokens: isCodeTask ? codeOptimizedTokens : settings.max_tokens,
        temperature: settings.temperature,
        include_provenance: settings.include_provenance,
        run_sandbox: settings.run_sandbox,
        fetch_code: isCodeTask, // Explicitly request code extraction and fallback synthesis
      },
    });
  }, [prompt, taskType, apiKeys, tone, settings, state.isRunning, run, reset]);

  // Save to history when pipeline completes
  useEffect(() => {
    if (
      state.response &&
      !state.isRunning &&
      state.response.request_id !== lastSavedHistoryId.current
    ) {
      saveToHistory(prompt, taskType, state.response);
      lastSavedHistoryId.current = state.response.request_id;
    }
  }, [state.response, state.isRunning, prompt, taskType]);

  // Export handlers
  const handleExportJSON = useCallback(() => {
    if (!state.response) return;
    try {
      exportAsJSON(state.response);
      success("Exported", "Result saved as JSON");
    } catch (err) {
      showError("Export failed", "Could not export result");
    }
  }, [state.response, success, showError]);

  const handleExportMarkdown = useCallback(() => {
    if (!state.response) return;
    try {
      exportAsMarkdown(state.response);
      success("Exported", "Result saved as Markdown");
    } catch (err) {
      showError("Export failed", "Could not export result");
    }
  }, [state.response, success, showError]);

  const handleShare = useCallback(async () => {
    if (!state.response) return;
    try {
      await generateShareLink(state.response);
      success("Link copied", "Share link copied to clipboard");
    } catch (err) {
      showError("Share failed", "Could not generate share link");
    }
  }, [state.response, success, showError]);

  const handleCopyAnswer = useCallback(async () => {
    if (!state.response) return;
    try {
      await copyToClipboard(buildCopyText(state.response));
      success("Copied", "Answer copied to clipboard");
    } catch (err) {
      showError("Copy failed", "Could not copy to clipboard");
    }
  }, [state.response, success, showError]);

  const handlePrint = useCallback(() => {
    if (!state.response) return;
    printResult(state.response);
  }, [state.response]);

  // Command Palette
  const commands: Command[] = [
    {
      id: "run-pipeline",
      label: "Run Pipeline",
      description: "Execute the current prompt",
      icon: Zap,
      category: "Actions",
      shortcut: "Ctrl+Enter",
      action: handleSubmit,
    },
    {
      id: "export-json",
      label: "Export as JSON",
      description: "Download result as JSON file",
      icon: Download,
      category: "Export",
      shortcut: "Ctrl+E",
      action: handleExportJSON,
    },
    {
      id: "export-markdown",
      label: "Export as Markdown",
      description: "Download result as Markdown file",
      icon: FileText,
      category: "Export",
      action: handleExportMarkdown,
    },
    {
      id: "share",
      label: "Share Result",
      description: "Generate shareable link",
      icon: Share2,
      category: "Actions",
      shortcut: "Ctrl+S",
      action: handleShare,
    },
    {
      id: "copy-answer",
      label: "Copy Answer",
      description: "Copy final answer to clipboard",
      icon: Copy,
      category: "Actions",
      action: handleCopyAnswer,
    },
    {
      id: "print",
      label: "Print Result",
      description: "Print the pipeline result",
      icon: FileText,
      category: "Export",
      action: handlePrint,
    },
    {
      id: "history",
      label: "View History",
      description: "See past pipeline executions",
      icon: History,
      category: "Navigation",
      shortcut: "Ctrl+H",
      action: () => router.push("/history"),
    },
    {
      id: "dashboard",
      label: "View Dashboard",
      description: "Open analytics dashboard",
      icon: BarChart3,
      category: "Navigation",
      shortcut: "Ctrl+D",
      action: () => router.push("/dashboard"),
    },
    {
      id: "toggle-settings",
      label: "Toggle Settings",
      description: "Show/hide settings panel",
      icon: SettingsIcon,
      category: "UI",
      shortcut: "Ctrl+,",
      action: () => setSidebarOpen((prev) => !prev),
    },
  ];

  const commandPalette = useCommandPalette(commands);

  // Keyboard shortcuts
  useKeyboardShortcuts([
    {
      key: "Enter",
      ctrl: true,
      description: "Run pipeline",
      handler: handleSubmit,
      enabled: !state.isRunning && prompt.trim().length > 0,
    },
    {
      key: "Escape",
      description: "Cancel pipeline",
      handler: cancel,
      enabled: state.isRunning,
    },
    {
      key: "e",
      ctrl: true,
      description: "Export as JSON",
      handler: handleExportJSON,
      enabled: !!state.response,
    },
    {
      key: "s",
      ctrl: true,
      description: "Share result",
      handler: handleShare,
      enabled: !!state.response,
    },
    {
      key: "h",
      ctrl: true,
      description: "View history",
      handler: () => router.push("/history"),
    },
    {
      key: "d",
      ctrl: true,
      description: "View dashboard",
      handler: () => router.push("/dashboard"),
    },
    {
      key: ",",
      ctrl: true,
      description: "Toggle settings",
      handler: () => setSidebarOpen((prev) => !prev),
    },
  ]);

  const settingsContent = (
    <SettingsPanel
      apiKeys={apiKeys}
      onApiKeysChange={setApiKeys}
      settings={settings}
      onSettingsChange={setSettings}
    />
  );

  return (
    <>
      <div className="min-h-screen flex flex-col">
        <Navbar
          onToggleSettings={() => setSidebarOpen(!sidebarOpen)}
          showSettingsToggle
        />

        <div className="flex flex-1 overflow-hidden">
          <main className="flex-1 overflow-y-auto">
            <motion.div
              className="max-w-4xl mx-auto px-4 py-6 space-y-6"
              initial="initial"
              animate="animate"
              variants={fadeInUp}
            >
              <TaskTypeSelector
                value={taskType}
                onChange={setTaskType}
                disabled={state.isRunning}
              />

              <PromptInput
                value={prompt}
                onChange={setPrompt}
                onSubmit={handleSubmit}
                onCancel={cancel}
                isRunning={state.isRunning}
                tone={tone}
                onToneChange={setTone}
              />

              <PipelineProgress state={state} />

              {state.response && (
                <motion.div
                  className="space-y-8"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.2 }}
                >
                  <ResultsPanel response={state.response} />
                  <ModelComparison perModel={state.response.per_model} />
                  {state.response.debate_log.length > 0 && (
                    <DebateTimeline entries={state.response.debate_log} />
                  )}
                </motion.div>
              )}
            </motion.div>
          </main>

          {!isMobile && sidebarOpen && (
            <motion.aside
              className="w-80 border-l border-border bg-card shrink-0 overflow-hidden"
              initial={{ x: 320 }}
              animate={{ x: 0 }}
              exit={{ x: 320 }}
              transition={{ type: "spring", stiffness: 300, damping: 30 }}
            >
              {settingsContent}
            </motion.aside>
          )}
        </div>

        {isMobile && sidebarOpen && (
          <motion.div
            className="fixed inset-0 z-50 bg-black/50"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSidebarOpen(false)}
          >
            <motion.aside
              className="absolute right-0 top-0 h-full w-full max-w-sm bg-card border-l border-border"
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", stiffness: 300, damping: 30 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="p-4 border-b border-border flex items-center justify-between">
                <h3 className="font-semibold">Settings</h3>
                <button
                  className="text-sm text-muted-foreground hover:text-foreground"
                  onClick={() => setSidebarOpen(false)}
                >
                  Close
                </button>
              </div>
              {settingsContent}
            </motion.aside>
          </motion.div>
        )}

        {/* Floating Action Buttons */}
        {state.response && !isMobile && (
          <motion.div
            className="fixed bottom-6 right-6 flex flex-col gap-3"
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.5 }}
          >
            <GlassFAB
              icon={<Download className="w-4 h-4" />}
              onClick={handleExportJSON}
              className="shadow-xl"
            />
            <GlassFAB
              icon={<Share2 className="w-4 h-4" />}
              onClick={handleShare}
              className="shadow-xl"
            />
            <GlassFAB
              icon={<Copy className="w-4 h-4" />}
              onClick={handleCopyAnswer}
              className="shadow-xl"
            />
          </motion.div>
        )}
      </div>

      {/* Command Palette */}
      <CommandPalette
        isOpen={commandPalette.isOpen}
        onClose={commandPalette.close}
        commands={commands}
      />
    </>
  );
}
