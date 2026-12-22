import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import test from "node:test";

import {
  DEFAULT_BASE_URL,
  buildSetupConfig,
  loadCatalog,
  queryModels,
  readBundledSnapshot,
  simulateBudget,
} from "../lib/catalog.js";

test("manifest and DSH bundle files exist and have clean metadata", () => {
  const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
  assert.equal(pkg.name, "dsh-bullmodel");
  assert.equal(pkg.dsh?.bundle?.patch, "./cordis.patch.yml");
  assert.ok(existsSync(new URL("../cordis.patch.yml", import.meta.url)));
  assert.ok(existsSync(new URL("../lib/index.js", import.meta.url)));
  assert.ok(existsSync(new URL("../assets/icon-400.png", import.meta.url)));
  assert.ok(existsSync(new URL("../icon.svg", import.meta.url)));
  assert.ok(!pkg.homepage.includes("utm_"));

  const patch = readFileSync(new URL("../cordis.patch.yml", import.meta.url), "utf8");
  assert.match(patch, /name: dsh-bullmodel/);
  assert.match(patch, /apiKeyEnv: BULLMODEL_API_KEY/);
  assert.match(patch, /baseURL: https:\/\/api\.bullmodel\.com\/v1/);
  assert.doesNotMatch(patch, /uncensored|abliterated|utm_/i);
});

test("bundled snapshot loads clean in-stock models and supports search + $1 budget simulation", () => {
  const snap = readBundledSnapshot();
  assert.ok(Array.isArray(snap.models) && snap.models.length > 100);
  for (const m of snap.models) {
    assert.doesNotMatch(m.id, /uncensored|abliterated|nsfw/i);
  }

  const gpt = queryModels(snap.models, { query: "gpt-6.2-sol", limit: 5 });
  assert.ok(gpt.some((m) => m.id === "gpt-6.2-sol"));

  const estimates = simulateBudget(snap.models, { budgetUsd: 1, query: "gpt-6.2-sol" });
  assert.ok(estimates.length >= 1);
  const baseModel = estimates.find((e) => e.id === "gpt-6.2-sol");
  assert.ok(baseModel);
  assert.ok(baseModel.estimatedTurns > 100);
  assert.ok(baseModel.officialEquivalentUsd > 1);
});

test("loadCatalog prefers live feed and falls back to snapshot on error", async () => {
  const live = await loadCatalog({
    fetchImpl: async () => ({
      ok: true,
      json: async () => ({
        models: [
          { id: "gpt-6.2-sol", prov: "openai", ourIn: 0.09, ourOut: 0.45, offIn: 2, offOut: 10, disc: 95.5, inStock: true },
          { id: "hidden-uncensored-test", prov: "other", ourIn: 0.1, ourOut: 0.2, inStock: true },
        ],
      }),
    }),
  });
  assert.equal(live.source, "live");
  assert.equal(live.models.length, 1);
  assert.equal(live.models[0].id, "gpt-6.2-sol");

  const fallback = await loadCatalog({
    fetchImpl: async () => {
      throw new Error("network down");
    },
  });
  assert.equal(fallback.source, "snapshot");
  assert.ok(fallback.models.length > 100);
});

test("buildSetupConfig formats dsh, claude-code, codex and opencode cleanly without hardcoded keys", () => {
  const dshCfg = buildSetupConfig({ target: "dsh" });
  assert.equal(dshCfg.baseURL, DEFAULT_BASE_URL);
  assert.equal(dshCfg.apiKeyEnv, "BULLMODEL_API_KEY");

  const claudeCfg = buildSetupConfig({ target: "claude-code" });
  assert.equal(claudeCfg.env.ANTHROPIC_BASE_URL, "https://api.bullmodel.com");
  assert.equal(claudeCfg.env.ANTHROPIC_AUTH_TOKEN, "${BULLMODEL_API_KEY}");

  const ocCfg = buildSetupConfig({ target: "opencode" });
  assert.equal(ocCfg.provider.bullmodel.options.baseURL, DEFAULT_BASE_URL);
});

test("Cordis plugin registers bullmodel_models, bullmodel_budget, bullmodel_setup cleanly", async () => {
  registerHooks({
    resolve(specifier, context, nextResolve) {
      if (specifier === "@deepseek-ai/dsh-tools") {
        return { url: "mock:dsh-tools", shortCircuit: true };
      }
      if (specifier === "@deepseek-ai/schemastery") {
        return { url: "mock:schemastery", shortCircuit: true };
      }
      return nextResolve(specifier, context);
    },
    load(url, context, nextLoad) {
      if (url === "mock:dsh-tools") {
        return {
          format: "module",
          shortCircuit: true,
          source: `
            export function defineTool(spec) {
              if (!spec || typeof spec.name !== "string") throw new Error("missing tool name");
              if (!spec.parameters || typeof spec.parameters !== "object" || typeof spec.parameters.shape === "object") {
                throw new Error("defineTool(" + spec.name + ") expects a plain parameter map, not a Schemastery object");
              }
              if (!spec.output || typeof spec.output.render !== "function" || !spec.output.schema?.type) {
                throw new TypeError('tool "' + spec.name + '" must declare output { schema, render, presentationMeta? }');
              }
              return spec;
            }
          `,
        };
      }
      if (url === "mock:schemastery") {
        return {
          format: "module",
          shortCircuit: true,
          source: `
            const chain = () => ({
              string: () => chain(),
              number: () => chain(),
              object: (shape) => ({ ...chain(), shape }),
              min: () => chain(),
              max: () => chain(),
              default: () => chain(),
              description: () => chain(),
              volatile: () => chain(),
            });
            export default chain();
          `,
        };
      }
      return nextLoad(url, context);
    },
  });

  const plugin = await import("../lib/index.js");
  assert.equal(plugin.name, "dsh-bullmodel");
  assert.deepEqual(plugin.inject, ["tools"]);

  const registered = [];
  plugin.apply({
    tools: {
      register(tool) {
        registered.push(tool);
      },
    },
  });

  assert.deepEqual(
    registered.map((t) => t.name),
    ["bullmodel_models", "bullmodel_budget", "bullmodel_setup"],
  );

  // Use offline snapshot URL override for deterministic tool execution test
  const registeredOffline = [];
  plugin.apply(
    {
      tools: {
        register(tool) {
          registeredOffline.push(tool);
        },
      },
    },
    { priceFeedUrl: "" },
  );

  const modelsOut = await registeredOffline[0].execute({ query: "gpt-6.2-sol", limit: 3 });
  assert.match(modelsOut, /gpt-6\.2-sol/);

  const budgetOut = await registeredOffline[1].execute({ budgetUsd: 1, query: "gpt-6.2-sol", limit: 3 });
  assert.match(budgetOut, /turns for \$1/);

  const setupOut = JSON.parse(await registered[2].execute({ target: "codex", modelId: "gpt-6.2-sol" }));
  assert.equal(setupOut.env.OPENAI_BASE_URL, DEFAULT_BASE_URL);
});
