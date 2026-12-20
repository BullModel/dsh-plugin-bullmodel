---
translations:
  zh-CN: README.zh-CN.md
---
# BullModel for DeepSeek Harness

[BullModel](https://www.bullmodel.com/) multi-model provider and zero-key live pricing / budget estimation tools for [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness).

## What This Plugin Does

1. **Registers BullModel (`llm-pi-ai`)** via `cordis.patch.yml` (`https://api.bullmodel.com/v1`, OpenAI-compatible, `BULLMODEL_API_KEY`) with DeepSeek, OpenAI GPT, Claude and Gemini models preconfigured.
2. **Adds three read-only agent tools** (no API key required — uses the public price comparison feed with bundled snapshot fallback):
   - `bullmodel_models` — Search real-time USD/1M input & output token rates, discount %, and throughput across 240+ in-stock models.
   - `bullmodel_budget` — Estimate conversation/coding turns for a given USD budget (default `$1`) and compare against official vendor list prices.
   - `bullmodel_setup` — Print ready-to-use environment variables or JSON configs for DeepSeek Harness, Claude Code, Codex CLI, OpenCode, or the OpenAI SDK.

## Install

In DeepSeek Harness, open **Plugins -> Add plugin**, enter `dsh-bullmodel` (or `github:BullModel/dsh-plugin-bullmodel`), install and enable it.

Or install via CLI:

```sh
dsh plugin --profile web add dsh-bullmodel
```

Then open **Settings -> Models -> BullModel**, paste your API key from [bullmodel.com](https://www.bullmodel.com/), and save (`BULLMODEL_API_KEY`).

## Local Verification

```sh
npm run check
npm test
```

## License

MIT
