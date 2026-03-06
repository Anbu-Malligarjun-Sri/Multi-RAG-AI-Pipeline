"use client";

import { useState, useCallback } from "react";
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
import { useStreamingPipeline } from "@/hooks/useStreamingPipeline";
import { useLocalStorage } from "@/hooks/useLocalStorage";
import { DEFAULT_SETTINGS } from "@/lib/constants";
import type { TaskType, UserAPIKeys } from "@/types/api";
import { useIsMobile } from "@/hooks/useIsMobile";

export default function HomePage() {
  const isMobile = useIsMobile();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [prompt, setPrompt] = useState("");
  const [taskType, setTaskType] = useState<TaskType>(DEFAULT_SETTINGS.task_type);
  const [tone, setTone] = useState(DEFAULT_SETTINGS.tone);
  const [apiKeys, setApiKeys] = useState<UserAPIKeys>({});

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
    run({
      prompt,
      task_type: taskType,
      user_api_keys: apiKeys,
      tone: tone === "Auto" ? undefined : tone,
      options: {
        models: settings.models,
        debate_rounds: settings.debate_rounds,
        debate_strategy: settings.debate_strategy,
        max_cost_usd: settings.max_cost_usd,
        max_tokens: settings.max_tokens,
        temperature: settings.temperature,
        include_provenance: settings.include_provenance,
        run_sandbox: settings.run_sandbox,
      },
    });
  }, [prompt, taskType, apiKeys, tone, settings, state.isRunning, run, reset]);

  const settingsContent = (
    <SettingsPanel
      apiKeys={apiKeys}
      onApiKeysChange={setApiKeys}
      settings={settings}
      onSettingsChange={setSettings}
    />
  );

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar
        onToggleSettings={() => setSidebarOpen(!sidebarOpen)}
        showSettingsToggle
      />

      <div className="flex flex-1 overflow-hidden">
        <main className="flex-1 overflow-y-auto">
          <div className="max-w-4xl mx-auto px-4 py-6 space-y-6">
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
              <div className="space-y-8">
                <ResultsPanel response={state.response} />
                <ModelComparison perModel={state.response.per_model} />
                {state.response.debate_log.length > 0 && (
                  <DebateTimeline entries={state.response.debate_log} />
                )}
              </div>
            )}
          </div>
        </main>

        {!isMobile && sidebarOpen && (
          <aside className="w-80 border-l border-border bg-card shrink-0 overflow-hidden">
            {settingsContent}
          </aside>
        )}
      </div>

      {isMobile && sidebarOpen && (
        <div className="fixed inset-0 z-50 bg-black/50" onClick={() => setSidebarOpen(false)}>
          <aside
            className="absolute right-0 top-0 h-full w-full max-w-sm bg-card border-l border-border"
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
          </aside>
        </div>
      )}
    </div>
  );
}
