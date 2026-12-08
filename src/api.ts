import type { Idea, IdeaSummary, ModelKey, ModelResponse, ResearchSource, Settings } from "./types";

export type IdeaDraft = {
  prompt: string;
  selectedModels: ModelKey[];
  researchEnabled: boolean;
  researchQuery: string;
};
export type NewIdeaDraft = { newTitle: string; newDescription: string };

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    headers: { "content-type": "application/json", ...(init?.headers ?? {}) },
    credentials: "same-origin",
  });
  const data = await response.json().catch(() => ({})) as { error?: string };
  if (!response.ok) throw new Error(data.error ?? `Request failed (${response.status}).`);
  return data as T;
}

export const api = {
  me: () => request<{ user: { email: string } | null }>("/api/auth/me"),
  login: (email: string, password: string) => request<{ user: { email: string } }>("/api/auth/login", {
    method: "POST", body: JSON.stringify({ email, password }),
  }),
  logout: () => request<{ ok: boolean }>("/api/auth/logout", { method: "POST", body: "{}" }),
  register: (email: string, password: string) => request<{ user: { email: string } }>("/api/auth/register", {
    method: "POST", body: JSON.stringify({ email, password }),
  }),
  forgotPassword: (email: string) => request<{ ok: boolean }>("/api/auth/forgot-password", {
    method: "POST", body: JSON.stringify({ email }),
  }),
  resetPassword: (token: string, newPassword: string) => request<{ ok: boolean }>("/api/auth/reset-password", {
    method: "POST", body: JSON.stringify({ token, newPassword }),
  }),
  password: (currentPassword: string, newPassword: string) => request<{ ok: boolean }>("/api/auth/password", {
    method: "POST", body: JSON.stringify({ currentPassword, newPassword }),
  }),
  ideas: () => request<{ ideas: IdeaSummary[] }>("/api/ideas"),
  idea: (id: string) => request<Idea>(`/api/ideas/${id}`),
  createIdea: (title: string, description: string) => request<IdeaSummary>("/api/ideas", {
    method: "POST", body: JSON.stringify({ title, description }),
  }),
  patchIdea: (id: string, patch: Record<string, unknown>) => request<{ ok: boolean }>(`/api/ideas/${id}`, {
    method: "PATCH", body: JSON.stringify(patch),
  }),
  draft: (key: string) => request<{ draft: IdeaDraft | NewIdeaDraft | null }>(`/api/drafts/${encodeURIComponent(key)}`),
  saveDraft: (key: string, draft: IdeaDraft | NewIdeaDraft) => request<{ ok: boolean }>(`/api/drafts/${encodeURIComponent(key)}`, {
    method: "PUT", body: JSON.stringify(draft),
  }),
  deleteDraft: (key: string) => request<{ ok: boolean }>(`/api/drafts/${encodeURIComponent(key)}`, { method: "DELETE" }),
  settings: () => request<Settings>("/api/settings"),
  saveSettings: (settings: Settings) => request<Settings>("/api/settings", {
    method: "PATCH", body: JSON.stringify(settings),
  }),
  exportIdea: async (id: string) => {
    const response = await fetch(`/api/ideas/${id}/export`, { credentials: "same-origin" });
    if (!response.ok) {
      const error = await response.json().catch(() => ({})) as { error?: string };
      throw new Error(error.error ?? "Export failed.");
    }
    return {
      text: await response.text(),
      filename: response.headers.get("content-disposition")?.split("filename*=UTF-8''")[1] ?? "idea.md",
    };
  },
};

type RoundRequest = {
  prompt: string;
  modelKeys: ModelKey[];
  researchEnabled: boolean;
  researchQuery: string;
};
type StreamHandlers = {
  started: (data: { roundId: string; roundNumber: number; responses: ModelResponse[] }) => void;
  research: (data: { sources: ResearchSource[] }) => void;
  research_error: (data: { error: string }) => void;
  response: (data: ModelResponse) => void;
  complete: () => void;
};

async function consumeEvents(response: Response, handlers: StreamHandlers) {
  if (!response.ok) {
    const error = await response.json().catch(() => ({})) as { error?: string };
    throw new Error(error.error ?? `Request failed (${response.status}).`);
  }
  if (!response.body) throw new Error("The server returned an empty response.");
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  while (true) {
    const { done, value } = await reader.read();
    buffer += decoder.decode(value, { stream: !done });
    let boundary = buffer.indexOf("\n\n");
    while (boundary >= 0) {
      const block = buffer.slice(0, boundary);
      buffer = buffer.slice(boundary + 2);
      const event = block.match(/^event: (.+)$/m)?.[1];
      const payload = block.match(/^data: (.+)$/m)?.[1];
      if (event && payload) {
        const data = JSON.parse(payload);
        if (event === "started") handlers.started(data);
        else if (event === "research") handlers.research(data);
        else if (event === "research_error") handlers.research_error(data);
        else if (event === "response") handlers.response(data);
        else if (event === "complete") handlers.complete();
      }
      boundary = buffer.indexOf("\n\n");
    }
    if (done) break;
  }
}

export function runRound(ideaId: string, input: RoundRequest, handlers: StreamHandlers) {
  return fetch(`/api/ideas/${ideaId}/rounds`, {
    method: "POST", credentials: "same-origin", headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
  }).then((response) => consumeEvents(response, handlers));
}

export function retryResponse(roundId: string, modelKey: ModelKey, handlers: StreamHandlers) {
  return fetch(`/api/rounds/${roundId}/retry`, {
    method: "POST", credentials: "same-origin", headers: { "content-type": "application/json" },
    body: JSON.stringify({ modelKey }),
  }).then((response) => consumeEvents(response, handlers));
}
