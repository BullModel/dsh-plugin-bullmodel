import { readFileSync } from "node:fs";

export const DEFAULT_BASE_URL = "https://api.bullmodel.com/v1";
export const DEFAULT_PRICE_FEED_URL = "https://www.bullmodel.com/assets/price-compare.json";
export const DEFAULT_SITE_URL = "https://www.bullmodel.com/";
export const DEFAULT_COMPARE_URL = "https://www.bullmodel.com/compare/";

const BLOCKED_TERMS = ["uncensored", "abliterated", "nsfw"];

let cachedSnapshot = null;

export function readBundledSnapshot() {
  if (cachedSnapshot) return cachedSnapshot;
  const raw = readFileSync(new URL("./snapshot.json", import.meta.url), "utf8");
  cachedSnapshot = JSON.parse(raw);
  return cachedSnapshot;
}

export function isCleanModel(model) {
  if (!model || typeof model.id !== "string" || model.id.trim().length === 0) return false;
  const lower = model.id.toLowerCase();
  return !BLOCKED_TERMS.some((term) => lower.includes(term));
}

function normalizeModels(payload) {
  const list = Array.isArray(payload?.models) ? payload.models : Array.isArray(payload) ? payload : [];
  return list.filter(isCleanModel);
}

/**
 * Loads live BullModel model pricing from the public feed and falls back to the
 * bundled snapshot when offline or rate-limited.
 */
export async function loadCatalog({
  fetchImpl = globalThis.fetch,
  feedUrl = DEFAULT_PRICE_FEED_URL,
  timeoutMs = 8000,
} = {}) {
  if (typeof fetchImpl === "function" && feedUrl) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const res = await fetchImpl(feedUrl, {
          headers: { accept: "application/json", "user-agent": "dsh-bullmodel/0.1.0" },
          signal: controller.signal,
        });
        if (res.ok) {
          const data = await res.json();
          const models = normalizeModels(data);
          if (models.length > 0) {
            return { source: "live", feedUrl, models };
          }
        }
      } finally {
        clearTimeout(timer);
      }
    } catch {
      // Fall back to the bundled snapshot below.
    }
  }
  const snap = readBundledSnapshot();
  return {
    source: "snapshot",
    feedUrl,
    generatedAt: snap.generatedAt ?? null,
    models: normalizeModels(snap),
  };
}

export function queryModels(
  models,
  { query = "", provider = "", onlyInStock = true, sortBy = "discount", limit = 15 } = {},
) {
  const q = String(query ?? "").trim().toLowerCase();
  const p = String(provider ?? "").trim().toLowerCase();
  const cap = Math.min(Math.max(Number(limit) || 15, 1), 50);

  let filtered = models.filter((m) => {
    if (onlyInStock && m.inStock === false) return false;
    if (p && String(m.prov ?? "").toLowerCase() !== p) return false;
    if (q) {
      const hay = `${m.id} ${m.prov ?? ""}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  filtered = [...filtered].sort((a, b) => {
    if (sortBy === "price") {
      return (a.ourIn ?? Number.POSITIVE_INFINITY) - (b.ourIn ?? Number.POSITIVE_INFINITY);
    }
    if (sortBy === "tps") {
      return (b.tps ?? -1) - (a.tps ?? -1);
    }
    return (b.disc ?? -1) - (a.disc ?? -1) || (a.ourIn ?? Number.POSITIVE_INFINITY) - (b.ourIn ?? Number.POSITIVE_INFINITY);
  });

  return filtered.slice(0, cap);
}

/**
 * Estimates total tokens and coding/chat turns for a given USD budget using
 * weighted input:output proportions (default 3:1).
 */
export function simulateBudget(
  models,
  { budgetUsd = 1, query = "", provider = "", inputTokensPerTurn = 1200, outputTokensPerTurn = 400, limit = 8 } = {},
) {
  const budget = Math.max(Number(budgetUsd) || 1, 0.01);
  const inTurn = Math.max(Number(inputTokensPerTurn) || 1200, 1);
  const outTurn = Math.max(Number(outputTokensPerTurn) || 400, 1);

  const candidates = queryModels(models, { query, provider, onlyInStock: true, sortBy: "discount", limit: 30 })
    .filter((m) => typeof m.ourIn === "number" && m.ourIn > 0 && typeof m.ourOut === "number" && m.ourOut > 0);

  return candidates.slice(0, Math.min(Math.max(Number(limit) || 8, 1), 20)).map((m) => {
    const bullCostPerTurn = (inTurn * m.ourIn + outTurn * m.ourOut) / 1_000_000;
    const estimatedTurns = bullCostPerTurn > 0 ? Math.floor(budget / bullCostPerTurn) : 0;
    const hasOfficial = typeof m.offIn === "number" && m.offIn > 0 && typeof m.offOut === "number" && m.offOut > 0;
    const offCostPerTurn = hasOfficial ? (inTurn * m.offIn + outTurn * m.offOut) / 1_000_000 : null;
    const officialEquivalentUsd = offCostPerTurn !== null ? Number((estimatedTurns * offCostPerTurn).toFixed(2)) : null;

    return {
      id: m.id,
      prov: m.prov,
      ourIn: m.ourIn,
      ourOut: m.ourOut,
      offIn: m.offIn ?? null,
      offOut: m.offOut ?? null,
      disc: m.disc ?? null,
      tps: m.tps ?? null,
      estimatedTurns,
      officialEquivalentUsd,
    };
  });
}

export function buildSetupConfig({
  target = "dsh",
  baseUrl = DEFAULT_BASE_URL,
  apiKeyEnv = "BULLMODEL_API_KEY",
  modelId = "gpt-6.2-sol",
} = {}) {
  const normalized = String(target ?? "dsh").toLowerCase();
  const placeholder = `\${${apiKeyEnv}}`;

  if (normalized === "claude-code") {
    return {
      target: "claude-code",
      env: {
        ANTHROPIC_BASE_URL: "https://api.bullmodel.com",
        ANTHROPIC_AUTH_TOKEN: placeholder,
        ANTHROPIC_MODEL: modelId === "gpt-6.2-sol" ? "claude-opus-5.5" : modelId,
      },
      notes: "Use Anthropic-compatible endpoint https://api.bullmodel.com with Claude Code.",
    };
  }
  if (normalized === "codex" || normalized === "openai-sdk") {
    return {
      target: normalized,
      env: {
        OPENAI_BASE_URL: baseUrl,
        OPENAI_API_KEY: placeholder,
        OPENAI_MODEL: modelId,
      },
      notes: `OpenAI-compatible baseURL ${baseUrl} with model ${modelId}.`,
    };
  }
  if (normalized === "opencode") {
    return {
      target: "opencode",
      provider: {
        bullmodel: {
          npm: "@ai-sdk/openai-compatible",
          options: {
            baseURL: baseUrl,
            apiKey: placeholder,
          },
          models: {
            [modelId]: { name: modelId },
          },
        },
      },
      notes: "Add under provider.bullmodel in opencode.json.",
    };
  }
  return {
    target: "dsh",
    providerId: "bullmodel",
    api: "openai-completions",
    baseURL: baseUrl,
    apiKeyEnv,
    defaultModel: modelId,
    notes: "Save BULLMODEL_API_KEY in DeepSeek Harness Settings -> Models -> BullModel.",
  };
}

export function formatNumber(n, digits = 4) {
  if (typeof n !== "number" || !Number.isFinite(n)) return "-";
  return Number(n.toFixed(digits)).toString();
}
