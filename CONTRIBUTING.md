# 贡献主题

欢迎提交新主题或改进现有主题。提交即表示按本仓库的 [Apache-2.0](LICENSE) 许可授权（如 `theme.json` 的 `license` 字段指定了其它 SPDX 许可，以该字段为准并在 PR 中说明）。

## 新增主题

1. 复制一个现有主题目录，命名为新的稳定 slug：`themes/<id>/`，例如 `themes/sunset/`。
2. 编辑 `theme.json`：
   - `schemaVersion` 固定为 `1`。
   - `id` 与目录名一致，使用小写字母、数字与连字符（`^[a-z0-9][a-z0-9-]{0,47}$`）；不能是保留 id（`system`/`dark`/`light`/`hc`）或以 `custom-` 开头；发布后不要改 `id`，升级只改 `version` 与 `updatedAt`。
   - `name` ≤60 字；`description` ≤140 字且非空；`author` 为 `{ name, url? }`（`url` 必须是 https）；`license` 为 SPDX 表达式，省略时默认 `Apache-2.0`；`version` 语义化版本（如 `1.2.0`）；`updatedAt` 为真实日期 `YYYY-MM-DD`；`tags` 去掉首尾空白后非空且不重复。
   - `base` 为 `dark`、`light` 或 `hc`；`hc` 的正文对比度门槛为 7:1。
   - `colors` 提供全部 26 个核心 token，颜色用 `#RRGGBB` 或 `#RRGGBBAA`；可选提供 10 个画布辅助 token。
   - `options` 可选：`shadowStrength`（0–1）、`blur`（0–48 整数）、`panelAlpha`（0.5–1）、`lineStrength`（0–1）。
   - 不要包含 `background` / `homeBackground`：背景图只存本机，不属于主题仓库。
3. 放一张 512×320 的 `preview.png`（PNG；建议展示该主题的界面与配色）。
4. 可选写 `themes/<id>/README.md` 说明设计意图。
5. 重新生成索引并校验：

```bash
npm run build:index
npm run validate
```

6. 提交 PR。CI 会运行 `node scripts/validate.mjs`；校验会检查 JSON Schema、颜色格式、26 核心 token、对比度门槛、id/目录安全、重复 id、预览图尺寸，以及 `index.json` 是否漂移。

## 修改现有主题

- 保持 `id` 不变；递增 `version` 并更新 `updatedAt`。
- 修改后运行 `npm run build:index && npm run validate`，把 `index.json` 一起提交。
- 对比度门槛不达标时校验会失败并列出具体颜色对与当前比值；调整颜色直到通过。

## 对比度门槛

与 Dotweave 应用内置校验一致：

- 正文、次级文字、三级文字、品牌文字、错误文字、成功状态：对 5 个表面（桌面/顶栏/面板/卡片/状态栏，考虑 `panelAlpha`）取最差一对比值，要求 ≥4.5:1；`base: "hc"` 时正文要求 ≥7:1。
- 实心按钮与错误按钮上的 `on-brand` 文字：≥4.5:1。

## 提交与行为

- 一次 PR 只做一件事；不要提交生成物、临时文件或个人路径。
- 不要在主题中放远程资源、脚本或可执行内容：主题只能是颜色与选项数据。
- 主题名称/作者/说明请避免侵权或误导；不要复制第三方商业主题的配色资源而不说明来源。
- 有疑问先开 Issue 讨论。
