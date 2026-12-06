export type ModelKey = "gpt" | "claude" | "gemini" | "grok";
export type ModelChoice = { key: ModelKey; label: string; hue: string };
export type ModelResponse = {
  id: string;
  round_id: string;
  model_key: ModelKey;
  model_id: string;
  attempt: number;
  status: "pending" | "complete" | "failed";
  content: string;
  error: string;
  cost: number | null;
  duration_ms: number | null;
  created_at: string;
};
export type ResearchSource = { title: string; url: string; highlights: string[]; publishedDate?: string };
export type Round = {
  id: string;
  idea_id: string;
  round_number: number;
  prompt: string;
  research_query: string;
  research: ResearchSource[];
  created_at: string;
  responses: ModelResponse[];
};
export type IdeaSummary = {
  id: string;
  title: string;
  description: string;
  decision: string;
  updated_at: string;
};
export type Idea = IdeaSummary & {
  notes: string;
  decision_reason: string;
  next_step: string;
  created_at: string;
  rounds: Round[];
};
export type Settings = { modelIds: Record<ModelKey, string>; requireZdr: boolean };

export const MODELS: ModelChoice[] = [
  { key: "gpt", label: "GPT", hue: "blue" },
  { key: "claude", label: "Claude", hue: "orange" },
  { key: "gemini", label: "Gemini", hue: "violet" },
  { key: "grok", label: "Grok", hue: "ink" },
];

export const REVIEW_TEMPLATE =
  "Review this product idea. Assess the user problem, target users, existing alternatives, differentiation, feasibility, key risks, and the best next step. Be specific and challenge weak assumptions.";
