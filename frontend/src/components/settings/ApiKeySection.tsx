"use client";

import React, { useState } from "react";
import { Eye, EyeOff, Shield, X } from "lucide-react";
import { PROVIDER_COLORS, type Provider } from "@/lib/constants";
import type { UserAPIKeys } from "@/types/api";

interface ApiKeySectionProps {
  keys: UserAPIKeys;
  onChange: (keys: UserAPIKeys) => void;
}

const PROVIDERS: {
  key: keyof UserAPIKeys;
  provider: Provider;
  placeholder: string;
}[] = [
  { key: "openai", provider: "openai", placeholder: "sk-..." },
  { key: "gemini", provider: "gemini", placeholder: "AIza..." },
  { key: "claude", provider: "claude", placeholder: "sk-ant-..." },
];

export const ApiKeySection: React.FC<ApiKeySectionProps> = ({ keys, onChange }) => {
  const [visible, setVisible] = useState<Record<string, boolean>>({});

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <h4 className="text-sm font-semibold">API Keys</h4>
        <Shield className="h-3.5 w-3.5 text-muted-foreground" />
      </div>
      <p className="text-[11px] text-muted-foreground">
        Keys are sent per-request and never stored on our servers.
      </p>

      {PROVIDERS.map(({ key, provider, placeholder }) => {
        const hasKey = !!(keys[key] && keys[key]!.length > 0);
        return (
          <div key={key} className="space-y-1.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <div
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: PROVIDER_COLORS[provider].hex }}
                />
                <span className="text-xs font-medium">
                  {PROVIDER_COLORS[provider].label}
                </span>
              </div>
              {hasKey && (
                <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-success/10 text-success font-medium">
                  Connected
                </span>
              )}
            </div>
            <div className="relative">
              <input
                type={visible[key] ? "text" : "password"}
                value={keys[key] ?? ""}
                onChange={(e) => onChange({ ...keys, [key]: e.target.value })}
                placeholder={placeholder}
                className="w-full h-8 px-3 pr-16 rounded-md border border-border bg-background text-xs font-mono outline-none focus:ring-1 focus:ring-ring transition"
              />
              <div className="absolute right-1 top-1 flex gap-0.5">
                <button
                  onClick={() => setVisible((v) => ({ ...v, [key]: !v[key] }))}
                  className="p-1 rounded text-muted-foreground hover:text-foreground transition-colors"
                  aria-label={visible[key] ? "Hide" : "Show"}
                >
                  {visible[key] ? (
                    <EyeOff className="h-3 w-3" />
                  ) : (
                    <Eye className="h-3 w-3" />
                  )}
                </button>
                {hasKey && (
                  <button
                    onClick={() => onChange({ ...keys, [key]: "" })}
                    className="p-1 rounded text-muted-foreground hover:text-foreground transition-colors"
                    aria-label="Clear"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};
