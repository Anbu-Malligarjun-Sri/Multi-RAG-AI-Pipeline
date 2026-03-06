"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { HEALTH_POLL_INTERVAL, API_BASE_URL } from "@/lib/constants";

export type HealthStatus = "online" | "offline" | "checking";

export interface HealthData {
  status: HealthStatus;
  latencyMs: number | null;
  lastChecked: Date | null;
}

export function useHealthCheck() {
  const [health, setHealth] = useState<HealthData>({
    status: "checking",
    latencyMs: null,
    lastChecked: null,
  });
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const check = useCallback(async () => {
    const start = performance.now();
    try {
      const res = await fetch(`${API_BASE_URL}/health`, {
        cache: "no-store",
        signal: AbortSignal.timeout(5000),
      });
      const latencyMs = Math.round(performance.now() - start);
      setHealth({
        status: res.ok ? "online" : "offline",
        latencyMs: res.ok ? latencyMs : null,
        lastChecked: new Date(),
      });
    } catch {
      setHealth({
        status: "offline",
        latencyMs: null,
        lastChecked: new Date(),
      });
    }
  }, []);

  useEffect(() => {
    check();
    timerRef.current = setInterval(check, HEALTH_POLL_INTERVAL);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [check]);

  return health;
}
