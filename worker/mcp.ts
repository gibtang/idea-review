// Minimal MCP Streamable HTTP endpoint: stateless JSON-RPC 2.0, no SDK.

type RpcId = string | number | null;

type RpcMessage = {
  id?: RpcId;
  method?: string;
  params?: { name?: string };
};

const PROTOCOL_VERSION = "2025-06-18";
const PUBLIC_PAGES = ["https://idea-review.com/"];
const SITE_INFO_FALLBACK = [
  "Idea Review (idea-review.com) is a private workspace for pressure-testing product ideas:",
  "one idea, one prompt, sent in parallel to frontier AI models (GPT, Claude, Gemini, Grok)",
  "with optional research sources attached, the full audit trail preserved, and a decision",
  "(pursue / pause / drop) recorded. Core concepts: idea, round, model response, follow-up,",
  "audit trail, idea decision. The product is login-gated; the home page is the only public",
  "content. Accounts are free and email-based.",
].join("\n");

const TOOLS = [
  {
    name: "site_info",
    description: "Summary of idea-review.com: purpose, core concepts, and login-gating (mirrors /llms.txt).",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "public_pages",
    description: "List of public (non-login) pages on idea-review.com.",
    inputSchema: { type: "object", properties: {} },
  },
];

function rpcOk(id: RpcId, result: unknown) {
  return { jsonrpc: "2.0", id, result };
}

function rpcErr(id: RpcId, code: number, message: string) {
  return { jsonrpc: "2.0", id, error: { code, message } };
}

function jsonRpc(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

export async function handleMcp(request: Request, env: { ASSETS: Fetcher }): Promise<Response> {
  if (request.method !== "POST") return new Response(null, { status: 405, headers: { allow: "POST" } });

  let message: RpcMessage;
  try {
    message = (await request.json()) as RpcMessage;
  } catch {
    return jsonRpc(rpcErr(null, -32700, "Parse error"));
  }

  switch (message.method) {
    case "initialize":
      return jsonRpc(
        rpcOk(message.id ?? null, {
          protocolVersion: PROTOCOL_VERSION,
          capabilities: { tools: {} },
          serverInfo: { name: "idea-review", version: "0.1.0" },
        }),
      );
    case "notifications/initialized":
      return new Response(null, { status: 202 });
    case "tools/list":
      return jsonRpc(rpcOk(message.id ?? null, { tools: TOOLS }));
    case "tools/call": {
      const id = message.id ?? null;
      if (message.params?.name === "site_info") {
        const page = await env.ASSETS.fetch(new URL("/llms.txt", request.url));
        const text = page.ok ? await page.text() : SITE_INFO_FALLBACK;
        return jsonRpc(rpcOk(id, { content: [{ type: "text", text }] }));
      }
      if (message.params?.name === "public_pages") {
        return jsonRpc(
          rpcOk(id, {
            content: [{ type: "text", text: PUBLIC_PAGES.join("\n") }],
            structuredContent: { pages: PUBLIC_PAGES },
          }),
        );
      }
      return jsonRpc(rpcErr(id, -32602, `Unknown tool: ${message.params?.name ?? ""}`));
    }
    default:
      return jsonRpc(rpcErr(message.id ?? null, -32601, "Method not found"));
  }
}
