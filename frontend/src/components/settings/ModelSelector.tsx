"use client";

import React from "react";
import { MODELS_BY_PROVIDER, PROVIDER_COLORS, type Provider } from "@/lib/constants";
import { costIndicator } from "@/lib/formatters";
import type { UserAPIKeys } from "@/types/api";

interface ModelSelectorProps {
  selected: string[];
  onChange: (models: string[]) => void;
  apiKeys: UserAPIKeys;
}

export const ModelSelector: React.FC<ModelSelectorProps> = ({
  selected,
  onChange,
  apiKeys,
}) => {
  const toggle = (id: string) => {
    onChange(
      selected.includes(id)
        ? selected.filter((m) => m !== id)
        : [...selected, id],
    );
  };

  const selectAll = () => {
    const all = Object.values(MODELS_BY_PROVIDER)
      .flat()
      .map((m) => m.id);
    onChange(all);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h4 className="text-sm font-semibold">Models</h4>
        <div className="flex gap-2">
          <button
            onClick={selectAll}
            className="text-[10px] text-primary hover:underline"
          >
            Select all
          </button>
          <button
            onClick={() => onChange([])}
            className="text-[10px] text-muted-foreground hover:underline"
          >
            Clear
          </button>
        </div>
      </div>

      {selected.length === 0 && (
        <p className="text-[11px] text-warning">⚠ Select at least one model</p>
      )}

      {(Object.entries(MODELS_BY_PROVIDER) as [
        Provider,
        (typeof MODELS_BY_PROVIDER)[Provider],
      ][]).map(([provider, models]) => {
        const hasKey = !!apiKeys[provider as keyof UserAPIKeys];
        return (
          <div key={provider} className="space-y-1">
            <div className="flex items-center gap-1.5">
              <div
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: PROVIDER_COLORS[provider].hex }}
              />
              <span className="text-[11px] font-medium text-muted-foreground">
                {PROVIDER_COLORS[provider].label}
              </span>
              {!hasKey && (
                <span className="text-[10px] text-muted-foreground/60 italic">
                  no key
                </span>
              )}
            </div>
            {models.map((model) => (
              <label
                key={model.id}
                className="flex items-center gap-2 px-2 py-1 rounded-md cursor-pointer hover:bg-muted/50 transition-colors"
              >
                <input
                  type="checkbox"
                  checked={selected.includes(model.id)}
                  onChange={() => toggle(model.id)}
                  className="rounded border-border text-primary focus:ring-primary h-3.5 w-3.5"
                />
                <span className="text-xs flex-1">{model.displayName}</span>
                <span className="text-[10px] text-muted-foreground font-mono">
                  {costIndicator(model.cost)}
                </span>
              </label>
            ))}
          </div>
        );
      })}
    </div>
  );
};
