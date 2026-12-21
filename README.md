---
translations:
  zh-CN: README.zh-CN.md
---
# BullModel for DeepSeek Harness

[BullModel](https://www.bullmodel.com/) multi-model provider and zero-key live pricing / budget estimation tools for [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness).

## What This Plugin Does

1. **Registers BullModel (`llm-pi-ai`)** via `cordis.patch.yml` (`https://api.bullmodel.com/v1`, OpenAI-compatible external gateway). Model inference requires a funded `BULLMODEL_API_KEY` from [bullmodel.com](https://www.bullmodel.com/), with preconfigured entries including DeepSeek (`deepseek-v4.1-flash-*`, `deepseek-v4-pro`), OpenAI (`gpt-6.*`), Claude (`claude-opus-5.5`, `claude-sonnet-4.6`), and Gemini models.
2. **Adds three read-only agent tools** (no API key required — uses the public price comparison feed `price-compare.json` with a bundled offline snapshot fallback):
   - `bullmodel_models` — Search live USD/1M input & output token rates, official discount %, and throughput from the public model pricing feed.
   - `bullmodel_budget` — Estimate conversation/coding turns for a given USD budget (default `$1`) and compare against official vendor list prices.
   - `bullmodel_setup` — Print ready-to-use environment variables or JSON configs for DeepSeek Harness, Claude Code, Codex CLI, OpenCode, or the OpenAI SDK.

## Install

Install directly from GitHub (`dsh-bullmodel` is distributed via GitHub rather than the public npm registry; the standalone read-only MCP pricing server is available on npm via `npx -y bullmodel-mcp`):

In DeepSeek Harness, open **Plugins -> Add plugin**, enter `github:BullModel/dsh-plugin-bullmodel`, install and enable it.

Or install via CLI:

```sh
dsh plugin --profile web add github:BullModel/dsh-plugin-bullmodel
```

Then open **Settings -> Models -> BullModel**, paste your API key from [bullmodel.com](https://www.bullmodel.com/), and save (`BULLMODEL_API_KEY`).

## Local Verification

```sh
npm run check
npm test
```

## License

MIT
