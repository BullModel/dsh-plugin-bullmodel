/**
 * dsh-bullmodel: BullModel provider configuration + read-only live token pricing,
 * $1 budget simulation, and setup helper tools for DeepSeek Harness.
 */
import { defineTool } from "@deepseek-ai/dsh-tools";
import z from "@deepseek-ai/schemastery";

import {
  DEFAULT_BASE_URL,
  DEFAULT_COMPARE_URL,
  DEFAULT_PRICE_FEED_URL,
  buildSetupConfig,
  formatNumber,
  loadCatalog,
  queryModels,
  simulateBudget,
} from "./catalog.js";

export const name = "dsh-bullmodel";
export const inject = ["tools"];

export const Config = z.object({
  baseURL: z
    .string()
    .default(DEFAULT_BASE_URL)
    .description("BullModel OpenAI-compatible API endpoint (default https://api.bullmodel.com/v1).")
    .volatile(),
  priceFeedUrl: z
    .string()
    .default(DEFAULT_PRICE_FEED_URL)
    .description("Public live model pricing JSON feed URL.")
    .volatile(),
  requestTimeoutMs: z
    .number()
    .min(1000)
    .max(30000)
    .default(8000)
    .description("HTTP timeout in milliseconds for live catalog requests.")
    .volatile(),
});

export function apply(ctx, config = {}) {
  const cfg = {
    baseURL: config.baseURL ?? DEFAULT_BASE_URL,
    priceFeedUrl: config.priceFeedUrl ?? DEFAULT_PRICE_FEED_URL,
    requestTimeoutMs: config.requestTimeoutMs ?? 8000,
  };

  ctx.tools.register(
    defineTool({
      name: "bullmodel_models",
      host: "independent",
      description:
        "Search live BullModel model pricing (USD per 1M input/output tokens), official discount percentage, and throughput across DeepSeek, OpenAI GPT, Claude, Gemini, Qwen and Grok models.",
      parameters: {
        query: {
          type: "string",
          default: "",
          description: "Substring filter such as gpt-6.2, claude-opus, deepseek-v4, or gemini.",
        },
        provider: {
          type: "string",
          default: "",
          description: "Optional upstream vendor filter: openai, anthropic, deepseek, google, x-ai, qwen.",
        },
        sortBy: {
          type: "string",
          enum: ["discount", "price", "tps"],
          default: "discount",
          description: "Sort results by discount percentage, input price, or tokens/sec.",
        },
        limit: {
          type: "number",
          default: 12,
          description: "Maximum number of models to return (1-50).",
        },
      },
      output: {
        schema: {
          type: "string",
          description: "Formatted BullModel pricing comparison results.",
        },
        render: (_args, value) => [{ type: "text", text: value }],
      },
      async execute(args = {}) {
        const catalog = await loadCatalog({
          feedUrl: cfg.priceFeedUrl,
          timeoutMs: cfg.requestTimeoutMs,
        });
        const rows = queryModels(catalog.models, args);
        if (rows.length === 0) {
          return `No BullModel catalog entries matched (source: ${catalog.source}). Check ${DEFAULT_COMPARE_URL} for the full live list.`;
        }
        const lines = rows.map((m) => {
          const discStr = typeof m.disc === "number" ? `-${m.disc}% vs official` : "custom rate";
          const tpsStr = typeof m.tps === "number" ? `, ${m.tps} tok/s` : "";
          return `- ${m.id} (${m.prov}): $${formatNumber(m.ourIn)} in / $${formatNumber(m.ourOut)} out per 1M (${discStr}${tpsStr})`;
        });
        return [
          `BullModel live catalog (${rows.length} shown of ${catalog.models.length} in-stock models; source: ${catalog.source}):`,
          ...lines,
          `Full comparison: ${DEFAULT_COMPARE_URL}`,
        ].join("\n");
      },
    }),
  );

  ctx.tools.register(
    defineTool({
      name: "bullmodel_budget",
      host: "independent",
      description:
        "Estimate how many turns and tokens a USD budget purchases on BullModel models (default $1 budget at 1,200 input + 400 output tokens per turn) and compare with official list pricing.",
      parameters: {
        budgetUsd: {
          type: "number",
          default: 1,
          description: "Budget in USD (minimum 0.01, default 1).",
        },
        query: {
          type: "string",
          default: "",
          description: "Optional model filter such as gpt-6.2-sol or claude-opus.",
        },
        provider: {
          type: "string",
          default: "",
          description: "Optional upstream vendor filter.",
        },
        inputTokensPerTurn: {
          type: "number",
          default: 1200,
          description: "Average input tokens per turn (minimum 1).",
        },
        outputTokensPerTurn: {
          type: "number",
          default: 400,
          description: "Average output tokens per turn (minimum 1).",
        },
        limit: {
          type: "number",
          default: 8,
          description: "Maximum number of models to compare (1-20).",
        },
      },
      output: {
        schema: {
          type: "string",
          description: "Formatted turn and cost simulation for the requested USD budget.",
        },
        render: (_args, value) => [{ type: "text", text: value }],
      },
      async execute(args = {}) {
        const catalog = await loadCatalog({
          feedUrl: cfg.priceFeedUrl,
          timeoutMs: cfg.requestTimeoutMs,
        });
        const estimates = simulateBudget(catalog.models, args);
        if (estimates.length === 0) {
          return `No priced BullModel entries matched that budget query (source: ${catalog.source}).`;
        }
        const budget = Math.max(Number(args.budgetUsd) || 1, 0.01);
        const lines = estimates.map((e) => {
          const officialNote = e.officialEquivalentUsd !== null ? ` (~$${e.officialEquivalentUsd} at official rates)` : "";
          return `- ${e.id}: ~${e.estimatedTurns} turns for $${budget}${officialNote} ($${formatNumber(e.ourIn)} / $${formatNumber(e.ourOut)} per 1M)`;
        });
        return [
          `Budget estimate for $${budget} (${args.inputTokensPerTurn ?? 1200} in + ${args.outputTokensPerTurn ?? 400} out/turn; source: ${catalog.source}):`,
          ...lines,
        ].join("\n");
      },
    }),
  );

  ctx.tools.register(
    defineTool({
      name: "bullmodel_setup",
      host: "independent",
      description:
        "Print safe environment variable or JSON setup configuration for DeepSeek Harness, Claude Code, Codex CLI, OpenCode, or OpenAI SDK pointing at BullModel.",
      parameters: {
        target: {
          type: "string",
          enum: ["dsh", "claude-code", "codex", "opencode", "openai-sdk"],
          default: "dsh",
          description: "Target coding client or SDK format.",
        },
        modelId: {
          type: "string",
          default: "gpt-6.2-sol",
          description: "Model ID to pre-populate in the generated configuration.",
        },
      },
      output: {
        schema: {
          type: "string",
          description: "JSON string containing the client setup template.",
        },
        render: (_args, value) => [{ type: "text", text: value }],
      },
      async execute(args = {}) {
        const snippet = buildSetupConfig({
          target: args.target,
          baseUrl: cfg.baseURL,
          modelId: args.modelId,
        });
        return JSON.stringify(snippet, null, 2);
      },
    }),
  );
}
