---
translations:
  en: README.md
---
# BullModel for DeepSeek Harness

面向 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) 的 [BullModel](https://www.bullmodel.com/) 多模型聚合插件，开箱注入 OpenAI 兼容模型通道与零 Key 实时比价 / 预算估算工具。

## 功能概览

1. **自动注册 BullModel 模型源（`llm-pi-ai`）**：通过 `cordis.patch.yml` 注册第三方聚合网关 `https://api.bullmodel.com/v1`（OpenAI 兼容协议），预置 DeepSeek（`deepseek-v4.1-flash-*`、`deepseek-v4-pro`）、OpenAI（`gpt-6.*`）、Claude 与 Gemini 常用模型。**实际调用模型推理需前往 [bullmodel.com](https://www.bullmodel.com/) 获取并充入余额的 API Key（环境变量 `BULLMODEL_API_KEY`）**。
2. **内置 3 个只读工具**（**无需 API Key**，读取公开比价源 `price-compare.json` 并附带离线快照回退）：
   - `bullmodel_models` — 按模型关键词或厂商检索公开比价目录中的实时美元报价、官方折扣率与吞吐速度。
   - `bullmodel_budget` — 估算指定美元预算（默认 `$1`）可运行的对话/编码轮次，并对比官网原价节省金额。
   - `bullmodel_setup` — 一键生成 DeepSeek Harness、Claude Code、Codex CLI、OpenCode 与 OpenAI SDK 的接入配置模板。

## 安装与配置

本插件目前通过 GitHub 仓库分发安装（公开 npm 上尚未单独发布 `dsh-bullmodel`，免 Key 的独立 MCP 比价服务可通过 `npx -y bullmodel-mcp` 使用）：

在 DeepSeek Harness 中打开 **插件 -> 添加插件**，输入 `github:BullModel/dsh-plugin-bullmodel` 安装并启用。

或使用命令行安装：

```sh
dsh plugin --profile web add github:BullModel/dsh-plugin-bullmodel
```

然后在 **设置 -> 模型 -> BullModel** 中填入你在 [bullmodel.com](https://www.bullmodel.com/) 获取的 API Key（环境变量 `BULLMODEL_API_KEY`）即可使用。

## 本地检查与测试

```sh
npm run check
npm test
```

## 开源协议

MIT
