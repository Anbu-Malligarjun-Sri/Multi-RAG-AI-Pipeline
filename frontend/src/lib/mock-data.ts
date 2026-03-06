import type {
  MultiRAGResponse,
  DashboardAnalytics,
  DashboardHistory,
  PipelineEvent,
  ModelOutput,
  DebateEntry,
} from "@/types/api";

// ── Mock Model Outputs ─────────────────────────────────────────────

const mockModelOutputs: Record<string, ModelOutput> = {
  "openai:gpt-4o": {
    model: "gpt-4o",
    provider: "openai",
    answer:
      "Quantum computing leverages quantum mechanical phenomena like superposition and entanglement to process information in fundamentally different ways than classical computers. While classical bits exist as either 0 or 1, quantum bits (qubits) can exist in a superposition of both states simultaneously.\n\nThis enables quantum computers to explore multiple solutions in parallel, providing exponential speedups for specific problem classes including:\n\n1. **Cryptography** — Shor's algorithm can factor large numbers exponentially faster\n2. **Optimization** — Grover's algorithm provides quadratic speedups for search problems\n3. **Simulation** — Modeling molecular interactions for drug discovery\n4. **Machine Learning** — Quantum kernel methods and variational circuits\n\n```python\nfrom qiskit import QuantumCircuit\nqc = QuantumCircuit(2)\nqc.h(0)  # Hadamard gate creates superposition\nqc.cx(0, 1)  # CNOT creates entanglement\n```\n\nHowever, current quantum computers face significant challenges including decoherence, error rates, and the need for extreme cooling to near absolute zero temperatures.",
    rationale: [
      "Comprehensive coverage of quantum computing fundamentals with practical examples",
      "Included executable code demonstrating basic quantum circuit concepts",
      "Balanced perspective covering both capabilities and current limitations",
    ],
    confidence: 0.92,
    provenance: ["DOC_1", "DOC_3", "web:arxiv.org/quantum-review-2024"],
    executable_code:
      "from qiskit import QuantumCircuit\nqc = QuantumCircuit(2)\nqc.h(0)\nqc.cx(0, 1)\nprint(qc.draw())",
    tokens_used: 1847,
    cost_usd: 0.0185,
    latency_ms: 3420,
  },
  "gemini:gemini-1.5-pro": {
    model: "gemini-1.5-pro",
    provider: "gemini",
    answer:
      "Quantum computing represents a paradigm shift in computational capability by harnessing quantum mechanical principles. The key distinction from classical computing lies in three fundamental concepts:\n\n**Superposition** allows qubits to represent both 0 and 1 simultaneously, enabling parallel computation paths. **Entanglement** creates correlations between qubits that persist regardless of distance. **Quantum interference** amplifies correct answers and cancels wrong ones.\n\nPractical applications emerging today include:\n- Drug discovery through molecular simulation (estimated 10^47 speedup for certain molecules)\n- Financial portfolio optimization using quantum annealing\n- Climate modeling with enhanced atmospheric simulations\n- Cryptographic security via quantum key distribution\n\nGoogle's Willow chip (2024) demonstrated quantum error correction at scale for the first time, completing a computation in 5 minutes that would take classical supercomputers 10 septillion years.",
    rationale: [
      "Focused on the three core quantum principles with clear explanations",
      "Referenced the latest breakthrough (Google Willow) for currency",
      "Provided specific quantitative examples of speedup advantages",
    ],
    confidence: 0.88,
    provenance: ["DOC_1", "DOC_2", "web:blog.google/quantum-willow"],
    tokens_used: 1523,
    cost_usd: 0.0122,
    latency_ms: 2890,
  },
  "claude:claude-sonnet-4-20250514": {
    model: "claude-sonnet-4-20250514",
    provider: "claude",
    answer:
      "Quantum computing is best understood through the lens of computational complexity theory. Classical computers, regardless of speed, face fundamental walls when solving certain problem classes. Quantum computers potentially break through these walls.\n\n**The Computational Advantage:**\n\nClassical computers operate in complexity class P (polynomial time). Quantum computers access BQP (bounded-error quantum polynomial time), which is believed to be strictly larger. This means problems intractable for classical computers become feasible.\n\n**Current State of the Art (2024-2025):**\n\n| Metric | Best Classical | Best Quantum |\n|--------|---------------|-------------|\n| Qubits | N/A | 1,121 (IBM Condor) |\n| Error Rate | N/A | ~0.1% (Google Willow) |\n| Logical Qubits | N/A | ~12 (with error correction) |\n\n**Key Insight:** We are in the \"NISQ era\" (Noisy Intermediate-Scale Quantum) — machines are powerful enough for research but not yet for production workloads. The transition to fault-tolerant quantum computing is expected between 2028-2035.\n\nThe most impactful near-term application is likely quantum chemistry simulation, where even small advantages over classical methods could accelerate drug discovery by years.",
    rationale: [
      "Framed the explanation through complexity theory for precision",
      "Included a comparison table for easy reference",
      "Provided timeline context for practical expectations",
      "Focused on the most impactful near-term application",
    ],
    confidence: 0.95,
    provenance: ["DOC_1", "DOC_2", "DOC_3", "web:nature.com/quantum-roadmap"],
    tokens_used: 1692,
    cost_usd: 0.0169,
    latency_ms: 4100,
  },
};

// ── Mock Debate Log ────────────────────────────────────────────────

const mockDebateLog: DebateEntry[] = [
  {
    round: 1,
    model: "gemini-1.5-pro",
    rebuttal_points: [
      "GPT-4o's code example, while illustrative, is too basic to demonstrate quantum advantage",
      "The claim about 'exponential speedups' should be qualified — only for specific problem classes in BQP",
      "Missing discussion of the NISQ era limitations and timeline to fault tolerance",
    ],
    changed_answer: false,
  },
  {
    round: 1,
    model: "gpt-4o",
    rebuttal_points: [
      "Claude's complexity theory framing, while precise, may be too abstract for a general explanation",
      "Gemini's reference to Willow should note it was a proof-of-concept, not a production system",
    ],
    revised_answer:
      "I've expanded my explanation to include NISQ era context and qualified the speedup claims to specific problem classes within BQP.",
    changed_answer: true,
  },
  {
    round: 1,
    model: "claude-sonnet-4-20250514",
    rebuttal_points: [
      "Both responses could benefit from mentioning quantum error correction as the key bottleneck",
      "The practical applications section should distinguish between near-term (NISQ) and long-term (fault-tolerant) use cases",
    ],
    changed_answer: false,
  },
];

// ── Full Mock Response ─────────────────────────────────────────────

export const MOCK_RESPONSE: MultiRAGResponse = {
  request_id: "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
  status: "completed",
  final_answer:
    "# Quantum Computing: A Comprehensive Overview\n\nQuantum computing harnesses quantum mechanical phenomena — specifically **superposition**, **entanglement**, and **quantum interference** — to process information in ways fundamentally impossible for classical computers.\n\n## How It Works\n\nClassical computers use bits (0 or 1). Quantum computers use **qubits** that can exist in superposition of both states. When multiple qubits are entangled, they create an exponentially large computational space: *n* qubits can represent 2^n states simultaneously.\n\n## Key Applications\n\n| Domain | Application | Estimated Advantage |\n|--------|------------|--------------------|\n| Cryptography | Integer factoring (Shor's) | Exponential |\n| Search | Unstructured search (Grover's) | Quadratic |\n| Chemistry | Molecular simulation | Up to 10^47x |\n| ML | Quantum kernel methods | Problem-dependent |\n\n## Current State (2024-2025)\n\nWe are in the **NISQ era** (Noisy Intermediate-Scale Quantum). Key milestones:\n- **IBM Condor**: 1,121 qubits (largest processor)\n- **Google Willow**: First demonstration of quantum error correction at scale\n- **~12 logical qubits** achieved with error correction\n\nFault-tolerant quantum computing is projected for **2028-2035**.\n\n## Code Example\n\n```python\nfrom qiskit import QuantumCircuit\nqc = QuantumCircuit(2)\nqc.h(0)       # Create superposition\nqc.cx(0, 1)   # Create entanglement\nprint(qc.draw())\n```\n\n## Bottom Line\n\nQuantum computing won't replace classical computing but will **complement it** for specific problem classes. The most impactful near-term application is quantum chemistry simulation for drug discovery, where even modest advantages could accelerate timelines by years.\n\n*Sources: Multi-model synthesis from GPT-4o, Gemini 1.5 Pro, and Claude Sonnet 4 with single-round debate.*",
  adjudicator_reasoning:
    "Claude's response provided the most rigorous framework through complexity theory and the NISQ era timeline. GPT-4o contributed the most practical code example and accessible explanation. Gemini offered the most current reference (Google Willow) and specific quantitative advantages. The synthesis combines Claude's structural framework, GPT-4o's code examples and balanced perspective, and Gemini's latest data points. The table format was chosen to make the key applications and current state easily scannable.",
  provenance: [
    { model: "claude-sonnet-4-20250514", contribution: "Complexity theory framework, NISQ era timeline, comparison table structure" },
    { model: "openai:gpt-4o", contribution: "Code example, balanced perspective on limitations, application categories" },
    { model: "gemini:gemini-1.5-pro", contribution: "Google Willow reference, quantitative speedup estimates, practical applications" },
  ],
  per_model: mockModelOutputs,
  debate_log: mockDebateLog,
  metrics: {
    total_tokens: 5062,
    prompt_tokens: 1240,
    completion_tokens: 3822,
    cost_usd: 0.0476,
    models_called: 3,
    debate_rounds_executed: 1,
    latency_total_ms: 12850,
  },
  created_at: new Date().toISOString(),
};

// ── Mock Streaming Events ──────────────────────────────────────────

export function createMockEventSequence(models: string[]): { event: PipelineEvent; delayMs: number }[] {
  const requestId = "mock-" + Math.random().toString(36).slice(2, 10);
  const now = () => new Date().toISOString();

  return [
    { delayMs: 0, event: { event: "pipeline_start", request_id: requestId, timestamp: now(), data: { models, debate_rounds: 1, task_type: "explanation" } } },
    { delayMs: 500, event: { event: "retrieval_start", request_id: requestId, timestamp: now(), data: {} } },
    { delayMs: 1800, event: { event: "retrieval_complete", request_id: requestId, timestamp: now(), data: { chunks_found: 8 } } },
    ...models.map((m, i) => ({
      delayMs: 2200 + i * 300,
      event: { event: "model_start" as const, request_id: requestId, timestamp: now(), data: { model: m } },
    })),
    ...models.map((m, i) => {
      const output = mockModelOutputs[m];
      return {
        delayMs: 4500 + i * 1200,
        event: {
          event: "model_complete" as const,
          request_id: requestId,
          timestamp: now(),
          data: {
            model: m,
            answer_preview: output?.answer.slice(0, 200) ?? "Model response generated successfully.",
            confidence: output?.confidence ?? 0.85,
            tokens: output?.tokens_used ?? 1500,
            cost_usd: output?.cost_usd ?? 0.015,
            latency_ms: output?.latency_ms ?? 3000,
          },
        },
      };
    }),
    { delayMs: 8500, event: { event: "debate_round_start", request_id: requestId, timestamp: now(), data: { round: 1 } } },
    { delayMs: 11500, event: { event: "debate_round_complete", request_id: requestId, timestamp: now(), data: { round: 1, entries: mockDebateLog } } },
    { delayMs: 12000, event: { event: "adjudication_start", request_id: requestId, timestamp: now(), data: {} } },
    { delayMs: 14000, event: { event: "adjudication_complete", request_id: requestId, timestamp: now(), data: { final_answer_preview: MOCK_RESPONSE.final_answer.slice(0, 300) } } },
    { delayMs: 14500, event: { event: "pipeline_complete", request_id: requestId, timestamp: now(), data: { response: MOCK_RESPONSE } } },
  ];
}

// ── Mock Dashboard Data ────────────────────────────────────────────

export const MOCK_ANALYTICS: DashboardAnalytics = {
  total_requests: 1247,
  total_cost_usd: 18.92,
  total_tokens: 2_341_567,
  avg_latency_ms: 8420,
  success_rate: 0.967,
  model_distribution: {
    "openai:gpt-4o": 423,
    "gemini:gemini-1.5-pro": 387,
    "claude:claude-sonnet-4-20250514": 312,
    "openai:gpt-4o-mini": 198,
    "gemini:gemini-1.5-flash": 156,
    "claude:claude-3-haiku-20240307": 89,
  },
  task_type_distribution: {
    explanation: 489,
    code: 342,
    summarization: 234,
    multi: 112,
    image: 70,
  },
  cost_over_time: Array.from({ length: 30 }, (_, i) => ({
    timestamp: new Date(Date.now() - (29 - i) * 86400000).toISOString(),
    cost_usd: +(Math.random() * 1.2 + 0.1).toFixed(4),
    tokens: Math.floor(Math.random() * 120000 + 20000),
  })),
  top_models_by_usage: [
    { model: "openai:gpt-4o", count: 423 },
    { model: "gemini:gemini-1.5-pro", count: 387 },
    { model: "claude:claude-sonnet-4-20250514", count: 312 },
  ],
};

export const MOCK_HISTORY: DashboardHistory = {
  total: 47,
  limit: 20,
  offset: 0,
  items: [
    {
      id: "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
      prompt: "Explain quantum computing and its practical applications in modern technology, including recent breakthroughs.",
      task_type: "explanation",
      models: ["openai:gpt-4o", "gemini:gemini-1.5-pro", "claude:claude-sonnet-4-20250514"],
      debate_rounds: 1,
      debate_strategy: "parallel_adjudicate",
      status: "completed",
      final_answer_preview: "Quantum computing harnesses quantum mechanical phenomena — specifically superposition, entanglement, and quantum interference — to process information in ways fundamentally impossible...",
      total_tokens: 5062,
      cost_usd: 0.0476,
      latency_ms: 12850,
      models_used: 3,
      debate_rounds_executed: 1,
      created_at: new Date(Date.now() - 3600000).toISOString(),
    },
    {
      id: "b2c3d4e5-f6a7-8901-bcde-f12345678901",
      prompt: "Write a Python function to implement a red-black tree with insert, delete, and search operations.",
      task_type: "code",
      models: ["openai:gpt-4o", "claude:claude-sonnet-4-20250514"],
      debate_rounds: 2,
      debate_strategy: "pairwise_rebuttal",
      status: "completed",
      final_answer_preview: "Here's a complete implementation of a red-black tree in Python with insert, delete, and search operations...",
      total_tokens: 8934,
      cost_usd: 0.0891,
      latency_ms: 18420,
      models_used: 2,
      debate_rounds_executed: 2,
      created_at: new Date(Date.now() - 7200000).toISOString(),
    },
    {
      id: "c3d4e5f6-a7b8-9012-cdef-123456789012",
      prompt: "Summarize the key findings from the latest IPCC climate report and their implications for policy.",
      task_type: "summarization",
      models: ["gemini:gemini-1.5-pro", "claude:claude-sonnet-4-20250514", "openai:gpt-4o-mini"],
      debate_rounds: 0,
      debate_strategy: "weighted_ensemble",
      status: "completed",
      final_answer_preview: "The IPCC Sixth Assessment Report (AR6) presents several critical findings regarding global climate change...",
      total_tokens: 3421,
      cost_usd: 0.0234,
      latency_ms: 6780,
      models_used: 3,
      debate_rounds_executed: 0,
      created_at: new Date(Date.now() - 86400000).toISOString(),
    },
    {
      id: "d4e5f6a7-b8c9-0123-defa-234567890123",
      prompt: "Compare and contrast microservices vs monolithic architecture for a high-traffic e-commerce platform.",
      task_type: "explanation",
      models: ["openai:gpt-4o", "gemini:gemini-1.5-pro"],
      debate_rounds: 1,
      debate_strategy: "round_robin",
      status: "failed",
      final_answer_preview: "",
      total_tokens: 890,
      cost_usd: 0.0089,
      latency_ms: 4200,
      models_used: 2,
      debate_rounds_executed: 0,
      created_at: new Date(Date.now() - 172800000).toISOString(),
    },
    {
      id: "e5f6a7b8-c9d0-1234-efab-345678901234",
      prompt: "Generate a comprehensive analysis of transformer architectures and attention mechanisms in deep learning.",
      task_type: "multi",
      models: ["openai:gpt-4o", "gemini:gemini-1.5-pro", "claude:claude-sonnet-4-20250514"],
      debate_rounds: 2,
      debate_strategy: "parallel_adjudicate",
      status: "completed",
      final_answer_preview: "Transformer architectures have revolutionized deep learning through self-attention mechanisms that enable...",
      total_tokens: 12456,
      cost_usd: 0.1245,
      latency_ms: 24560,
      models_used: 3,
      debate_rounds_executed: 2,
      created_at: new Date(Date.now() - 259200000).toISOString(),
    },
  ],
};
