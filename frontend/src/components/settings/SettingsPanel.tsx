"use client";

import React from "react";
import { RotateCcw } from "lucide-react";
import { ApiKeySection } from "./ApiKeySection";
import { ModelSelector } from "./ModelSelector";
import { DebateConfig } from "./DebateConfig";
import { GenerationParams } from "./GenerationParams";
import { CustomToggle } from "@/components/ui/CustomToggle";
import { DEFAULT_SETTINGS } from "@/lib/constants";
import { estimateApiCalls } from "@/lib/formatters";
import type { UserAPIKeys, DebateStrategy } from "@/types/api";

export interface PipelineSettings {
  models: string[];
  debate_rounds: number;
  debate_strategy: DebateStrategy;
  max_cost_usd: number;
  max_tokens: number;
  temperature: number;
  include_provenance: boolean;
  run_sandbox: boolean;
}

interface SettingsPanelProps {
  apiKeys: UserAPIKeys;
  onApiKeysChange: (keys: UserAPIKeys) => void;
  settings: PipelineSettings;
  onSettingsChange: (settings: PipelineSettings) => void;
}

export const SettingsPanel: React.FC<SettingsPanelProps> = ({
  apiKeys,
  onApiKeysChange,
  settings,
  onSettingsChange,
}) => {
  const update = <K extends keyof PipelineSettings>(
    key: K,
    value: PipelineSettings[K],
  ) => onSettingsChange({ ...settings, [key]: value });

  const resetDefaults = () =>
    onSettingsChange({
      models: DEFAULT_SETTINGS.models,
      debate_rounds: DEFAULT_SETTINGS.debate_rounds,
      debate_strategy: DEFAULT_SETTINGS.debate_strategy,
      max_cost_usd: DEFAULT_SETTINGS.max_cost_usd,
      max_tokens: DEFAULT_SETTINGS.max_tokens,
      temperature: DEFAULT_SETTINGS.temperature,
      include_provenance: DEFAULT_SETTINGS.include_provenance,
      run_sandbox: DEFAULT_SETTINGS.run_sandbox,
    });

  const estCalls = estimateApiCalls(settings.models.length, settings.debate_rounds);

  return (
    <div className="h-full overflow-y-auto">
      <div className="space-y-6 p-4 pb-8">
        <ApiKeySection keys={apiKeys} onChange={onApiKeysChange} />

        <div className="h-px bg-border" />

        <ModelSelector
          selected={settings.models}
          onChange={(m) => update("models", m)}
          apiKeys={apiKeys}
        />

        <div className="h-px bg-border" />

        <DebateConfig
          strategy={settings.debate_strategy}
          rounds={settings.debate_rounds}
          modelCount={settings.models.length}
          onStrategyChange={(s) => update("debate_strategy", s)}
          onRoundsChange={(r) => update("debate_rounds", r)}
        />

        <div className="h-px bg-border" />

        <GenerationParams
          temperature={settings.temperature}
          maxTokens={settings.max_tokens}
          maxCost={settings.max_cost_usd}
          onTemperatureChange={(v) => update("temperature", v)}
          onMaxTokensChange={(v) => update("max_tokens", v)}
          onMaxCostChange={(v) => update("max_cost_usd", v)}
        />

        <div className="h-px bg-border" />

        <div className="space-y-3">
          <h4 className="text-sm font-semibold">Advanced</h4>
          <CustomToggle
            checked={settings.include_provenance}
            onChange={(v) => update("include_provenance", v)}
            label="Include Provenance"
            description="Track which sources contributed to each claim"
          />
          <CustomToggle
            checked={settings.run_sandbox}
            onChange={(v) => update("run_sandbox", v)}
            label="Run in Sandbox"
            description="Execute generated code in isolation"
          />
        </div>

        <div className="h-px bg-border" />

        <div className="space-y-2">
          <button
            onClick={resetDefaults}
            className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
          >
            <RotateCcw className="h-3 w-3" />
            Reset to defaults
          </button>
          <div className="text-[10px] text-muted-foreground space-y-0.5">
            <p>Est. ~{estCalls} API calls per run</p>
            <p>Est. $0.02–$0.15 per run</p>
          </div>
        </div>
      </div>
    </div>
  );
};
