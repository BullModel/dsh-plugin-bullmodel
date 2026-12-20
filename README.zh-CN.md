---
translations:
  en: README.md
---
# BullModel for DeepSeek Harness

面向 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) 的 [BullModel](https://www.bullmodel.com/) 多模型聚合插件，开箱注入 OpenAI 兼容模型通道与零 Key 实时比价 / 预算估算工具。

## 功能概览

1. **自动注册 BullModel 模型源（`llm-pi-ai`）**：通过 `cordis.patch.yml` 注册 `https://api.bullmodel.com/v1`（环境变量 `BULLMODEL_API_KEY`），预置 DeepSeek、OpenAI GPT、Claude 与 Gemini 主流模型。
2. **内置 3 个只读工具**（无需填写 API Key，读取公开比价源并附带离线快照回退）：
   - `bullmodel_models` — 按模型关键词或厂商检索 240+ 在库模型的实时美元报价、官方折扣率与吞吐速度。
   - `bullmodel_budget` — 估算指定美元预算（默认 `$1`）可运行的对话/编码轮次，并对比官网原价节省金额。
   - `bullmodel_setup` — 一键生成 DeepSeek Harness、Claude Code、Codex CLI、OpenCode 与 OpenAI SDK 的接入配置模板。

## 安装与配置

在 DeepSeek Harness 中打开 **插件 -> 添加插件**，输入 `dsh-bullmodel`（或 `github:BullModel/dsh-plugin-bullmodel`）安装并启用。

或使用命令行安装：

```sh
dsh plugin --profile web add dsh-bullmodel
```

然后在 **设置 -> 模型 -> BullModel** 中填入你在 [bullmodel.com](https://www.bullmodel.com/) 获取的 API Key（环境变量 `BULLMODEL_API_KEY`）即可使用。

## 本地检查与测试

```sh
npm run check
npm test
```

## 开源协议

MIT
