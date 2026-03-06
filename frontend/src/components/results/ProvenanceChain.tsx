import React from "react";
import { ArrowRight } from "lucide-react";
import { Chip } from "@/components/ui/Chip";
import { PROVIDER_COLORS, AVAILABLE_MODELS, type Provider } from "@/lib/constants";
import type { ProvenanceItem } from "@/types/api";

interface ProvenanceChainProps {
  items: ProvenanceItem[];
}

function getProvider(modelStr: string): Provider {
  const m = AVAILABLE_MODELS.find(
    (a) =>
      a.id === modelStr ||
      a.displayName === modelStr ||
      modelStr.includes(a.id.split(":")[1] ?? ""),
  );
  return m?.provider ?? "openai";
}

export const ProvenanceChain: React.FC<ProvenanceChainProps> = ({ items }) => (
  <div className="space-y-2">
    <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
      Provenance Chain
    </h4>
    <div className="flex flex-wrap items-center gap-2">
      {items.map((item, i) => {
        const provider = getProvider(item.model);
        return (
          <React.Fragment key={i}>
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-muted/50 border border-border">
              <div
                className="h-2.5 w-2.5 rounded-full shrink-0"
                style={{
                  backgroundColor: PROVIDER_COLORS[provider]?.hex,
                }}
              />
              <span className="text-xs font-medium">
                {item.model.split(":").pop()?.split("-")[0] ?? item.model}
              </span>
              <span className="text-[10px] text-muted-foreground max-w-[200px] truncate">
                "{item.contribution}"
              </span>
            </div>
            {i < items.length - 1 && (
              <ArrowRight className="h-3 w-3 text-muted-foreground shrink-0" />
            )}
          </React.Fragment>
        );
      })}
    </div>
  </div>
);
