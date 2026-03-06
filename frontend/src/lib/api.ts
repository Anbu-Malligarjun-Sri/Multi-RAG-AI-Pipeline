/**
 * API client for communicating with the Multi-RAG backend.
 */

import type { MultiRAGRequest, MultiRAGResponse } from "@/types/api";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "/api/v1";

class APIError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
    this.name = "APIError";
  }
}

async function request<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const url = `${API_BASE}${path}`;
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...((options.headers as Record<string, string>) || {}),
  };

  // Add auth token if available
  if (typeof window !== "undefined") {
    const token = localStorage.getItem("access_token");
    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    }
  }

  const res = await fetch(url, { ...options, headers });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new APIError(
      res.status,
      body.error_code || "UNKNOWN",
      body.message || `Request failed: ${res.status}`,
    );
  }

  return res.json();
}

// ── Public API ──────────────────────────────────────────────────────────────

export async function runMultiRAG(
  req: MultiRAGRequest,
): Promise<MultiRAGResponse> {
  return request<MultiRAGResponse>("/multi-rag", {
    method: "POST",
    body: JSON.stringify(req),
  });
}

export async function uploadDocument(file: File): Promise<{
  document_id: string;
  filename: string;
  chunks_created: number;
}> {
  const formData = new FormData();
  formData.append("file", file);

  const url = `${API_BASE}/documents/upload`;
  const headers: Record<string, string> = {};

  if (typeof window !== "undefined") {
    const token = localStorage.getItem("access_token");
    if (token) headers["Authorization"] = `Bearer ${token}`;
  }

  const res = await fetch(url, {
    method: "POST",
    body: formData,
    headers,
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new APIError(res.status, "UPLOAD_FAILED", body.detail || "Upload failed");
  }

  return res.json();
}

export async function healthCheck(): Promise<{
  status: string;
  version: string;
  environment: string;
}> {
  return request("/health");
}

export { APIError };
