import React from "react";
import { Check, X, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import type { PipelineStepState, PipelineStep } from "@/types/api";

interface PipelineStepperProps {
  steps: PipelineStepState[];
}

const STEP_LABELS: Record<PipelineStep, string> = {
  retrieve: "Retrieve",
  query: "Query Models",
  debate: "Debate",
  adjudicate: "Adjudicate",
  done: "Done",
};

export const PipelineStepper: React.FC<PipelineStepperProps> = ({ steps }) => (
  <div className="flex items-center justify-between w-full overflow-x-auto py-2">
    {steps.map((step, i) => (
      <React.Fragment key={step.step}>
        {/* Step node */}
        <div className="flex flex-col items-center gap-1.5 min-w-[80px]">
          <div
            className={cn(
              "h-10 w-10 rounded-full flex items-center justify-center text-sm font-semibold transition-all duration-300 border-2",
              step.status === "pending" &&
                "border-border bg-muted text-muted-foreground",
              step.status === "active" &&
                "border-primary bg-primary/10 text-primary animate-pulse-glow",
              step.status === "complete" &&
                "border-success bg-success/10 text-success",
              step.status === "error" &&
                "border-destructive bg-destructive/10 text-destructive",
            )}
          >
            {step.status === "complete" ? (
              <Check className="h-5 w-5" />
            ) : step.status === "error" ? (
              <X className="h-5 w-5" />
            ) : step.status === "active" ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              i + 1
            )}
          </div>
          <span
            className={cn(
              "text-xs font-medium text-center",
              step.status === "active"
                ? "text-primary"
                : step.status === "complete"
                  ? "text-success"
                  : "text-muted-foreground",
            )}
          >
            {STEP_LABELS[step.step]}
          </span>
          {step.detail && (
            <span className="text-[10px] text-muted-foreground text-center">
              {step.detail}
            </span>
          )}
        </div>

        {/* Connector line */}
        {i < steps.length - 1 && (
          <div className="flex-1 mx-2 h-0.5 min-w-[24px] rounded-full relative overflow-hidden">
            <div
              className={cn(
                "absolute inset-0 rounded-full transition-all duration-500",
                steps[i + 1].status !== "pending"
                  ? "bg-gradient-to-r from-brand-blue via-brand-purple to-brand-pink"
                  : step.status === "complete"
                    ? "bg-success"
                    : "bg-border",
              )}
            />
            {step.status === "active" && (
              <div className="absolute inset-0 bg-gradient-to-r from-transparent via-primary/60 to-transparent animate-shimmer bg-[length:200%_100%]" />
            )}
          </div>
        )}
      </React.Fragment>
    ))}
  </div>
);
