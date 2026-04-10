/**
 * Export & Share Utilities
 * Handle exporting pipeline results in various formats
 */

import type { MultiRAGResponse } from "@/types/api";


function extractFencedCode(text: string | undefined): string | null {
  if (!text) return null;
  const match = text.match(/```(?:\w+)?\n([\s\S]*?)```/);
  return match?.[1]?.trim() || null;
}


export function getResponseCode(response: MultiRAGResponse): string | null {
  if (response.executable_code?.trim()) {
    return response.executable_code.trim();
  }

  for (const model of Object.values(response.per_model || {})) {
    if (model.executable_code?.trim()) {
      return model.executable_code.trim();
    }
  }

  return extractFencedCode(response.final_answer);
}


export function buildCopyText(response: MultiRAGResponse): string {
  const parts = [response.final_answer.trim()];
  const code = getResponseCode(response);

  if (code) {
    parts.push("", "Code:", "```python", code, "```");
  }

  return parts.filter(Boolean).join("\n");
}

export interface ExportOptions {
  format: "json" | "markdown" | "pdf" | "html";
  includeMetrics?: boolean;
  includeDebate?: boolean;
  includeProvenance?: boolean;
}

/**
 * Export pipeline result as JSON
 */
export function exportAsJSON(response: MultiRAGResponse): void {
  const dataStr = JSON.stringify(response, null, 2);
  downloadFile(dataStr, `pipeline-result-${response.request_id}.json`, "application/json");
}

/**
 * Export pipeline result as Markdown
 */
export function exportAsMarkdown(
  response: MultiRAGResponse,
  options: ExportOptions = { format: "markdown" },
): void {
  let markdown = `# Multi-RAG Pipeline Result\n\n`;
  markdown += `**Request ID:** ${response.request_id}\n`;
  markdown += `**Status:** ${response.status}\n`;
  markdown += `**Generated:** ${new Date().toLocaleString()}\n\n`;

  // Final Answer
  markdown += `## Final Answer\n\n${response.final_answer}\n\n`;

  const responseCode = getResponseCode(response);
  if (responseCode) {
    markdown += "## Code\n\n```python\n" + responseCode + "\n```\n\n";
  }

  // Metrics
  if (options.includeMetrics !== false && response.metrics) {
    markdown += `## Metrics\n\n`;
    markdown += `- **Total Cost:** $${response.metrics.cost_usd?.toFixed(4) || "N/A"}\n`;
    markdown += `- **Latency:** ${response.metrics.latency_total_ms}ms\n`;
    markdown += `- **Tokens:** ${response.metrics.total_tokens}\n`;
    markdown += `- **Models Used:** ${response.metrics.models_called}\n\n`;
  }

  // Per-Model Outputs
  const modelEntries = Object.entries(response.per_model || {});
  if (modelEntries.length > 0) {
    markdown += `## Model Outputs\n\n`;
    modelEntries.forEach(([modelId, model]) => {
      markdown += `### ${modelId}\n\n`;
      markdown += `**Confidence:** ${(model.confidence * 100).toFixed(1)}%\n`;
      markdown += `**Cost:** $${model.cost_usd?.toFixed(4)}\n`;
      markdown += `**Latency:** ${model.latency_ms}ms\n\n`;
      markdown += `${model.answer}\n\n`;
    });
  }

  // Debate Log
  if (options.includeDebate !== false && response.debate_log && response.debate_log.length > 0) {
    markdown += `## Debate Log\n\n`;
    response.debate_log.forEach((entry) => {
      markdown += `### Round ${entry.round} - ${entry.model}\n\n`;
      if (entry.rebuttal_points?.length) {
        markdown += `**Rebuttal Points:** ${entry.rebuttal_points.join(", ")}\n\n`;
      }
      markdown += `**Changed Answer:** ${entry.changed_answer ? "Yes" : "No"}\n\n`;
      if (entry.revised_answer) {
        markdown += `**Revised Answer:** ${entry.revised_answer}\n\n`;
      }
    });
  }

  // Provenance
  if (options.includeProvenance !== false && response.provenance && response.provenance.length > 0) {
    markdown += `## Provenance\n\n`;
    response.provenance.forEach((prov) => {
      markdown += `- **Model:** ${prov.model}\n`;
      markdown += `  - Contribution: ${prov.contribution}\n\n`;
    });
  }

  downloadFile(markdown, `pipeline-result-${response.request_id}.md`, "text/markdown");
}

/**
 * Generate shareable link (saves to clipboard)
 */
export async function generateShareLink(response: MultiRAGResponse): Promise<string> {
  // In a real implementation, this would upload to a backend endpoint
  // For now, we'll create a data URL or use localStorage
  const shareId = `share-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  
  try {
    localStorage.setItem(shareId, JSON.stringify(response));
    const shareUrl = `${window.location.origin}/share/${shareId}`;
    await navigator.clipboard.writeText(shareUrl);
    return shareUrl;
  } catch (error) {
    console.error("Failed to generate share link:", error);
    throw new Error("Failed to generate share link");
  }
}

/**
 * Copy result to clipboard
 */
export async function copyToClipboard(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
  } catch (error) {
    // Fallback for older browsers
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    document.execCommand("copy");
    document.body.removeChild(textarea);
  }
}

/**
 * Download file helper
 */
function downloadFile(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Print result (opens print dialog)
 */
export function printResult(response: MultiRAGResponse): void {
  const printWindow = window.open("", "_blank");
  if (!printWindow) return;

  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <title>Pipeline Result - ${response.request_id}</title>
        <style>
          body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
            max-width: 800px;
            margin: 40px auto;
            padding: 20px;
            line-height: 1.6;
          }
          h1, h2, h3 { color: #1a1a1a; }
          .metrics { 
            background: #f5f5f5; 
            padding: 16px; 
            border-radius: 8px;
            margin: 20px 0;
          }
          .model-output {
            border-left: 4px solid #3b82f6;
            padding-left: 16px;
            margin: 20px 0;
          }
          @media print {
            body { margin: 0; }
          }
        </style>
      </head>
      <body>
        <h1>Multi-RAG Pipeline Result</h1>
        <p><strong>Request ID:</strong> ${response.request_id}</p>
        <p><strong>Status:</strong> ${response.status}</p>
        
        <h2>Final Answer</h2>
        <div>${response.final_answer}</div>

        ${getResponseCode(response) ? `
          <h2>Code</h2>
          <pre><code>${getResponseCode(response)}</code></pre>
        ` : ''}
        
        ${response.metrics ? `
          <div class="metrics">
            <h3>Metrics</h3>
            <p><strong>Cost:</strong> $${response.metrics.cost_usd?.toFixed(4)}</p>
            <p><strong>Latency:</strong> ${response.metrics.latency_total_ms}ms</p>
            <p><strong>Tokens:</strong> ${response.metrics.total_tokens}</p>
          </div>
        ` : ''}
        
        ${Object.keys(response.per_model || {}).length > 0 ? `
          <h2>Model Outputs</h2>
          ${Object.entries(response.per_model).map(([modelId, m]) => `
            <div class="model-output">
              <h3>${modelId}</h3>
              <p><strong>Confidence:</strong> ${(m.confidence * 100).toFixed(1)}%</p>
              <div>${m.answer}</div>
            </div>
          `).join('')}
        ` : ''}
      </body>
    </html>
  `;

  printWindow.document.write(html);
  printWindow.document.close();
  setTimeout(() => {
    printWindow.print();
  }, 250);
}
