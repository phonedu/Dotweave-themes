# Dotweave Themes（点织主题仓库）

[Dotweave（点织）](https://github.com/phonedu/Dotweave) 的官方主题仓库。这里只放主题 JSON 与预览图，不包含应用代码。

## 安装主题

**应用内直接安装（0.1.9+）**：打开 Dotweave → 首页「设置 → 外观」，页面会自动拉取本仓库的主题列表；在「主题仓库」分组点「安装」/「更新」即可。拉取失败会显示「主题仓库拉取失败」并可点「重试」。

**手动安装（离线兜底）**：

1. 在 `themes/<id>/` 找到 `theme.json`，下载到本机（或在 GitHub 打开 raw 内容另存）。
2. 打开 Dotweave → 首页「设置 → 外观」→「更多主题」→「导入…」，选择 `theme.json`。
3. 导入后主题会出现在「更多主题」列表；应用会按对比度门槛重新校验，低对比主题会被拒绝。
4. 主题可随时删除；删除当前主题会回退到深色。主题只保存在当前设备/浏览器，换设备需重新安装或导入。

> 主题 JSON 复用应用的 `schemaVersion: 1` 格式（26 核心色 + 10 画布色 + options）。背景图只存本机，不在主题仓库中。应用只读取本仓库 `index.json`、`themes/<id>/theme.json` 与 `themes/<id>/preview.png`，不加载远程代码或样式。

## 主题列表

| id | 名称 | base | 版本 | 许可 |
|---|---|---|---|---|
| [`retro-print`](themes/retro-print/theme.json) | 复古印刷 | hc | 1.0.0 | Apache-2.0 |
| [`paper-ink`](themes/paper-ink/theme.json) | 纸墨 | light | 1.0.0 | Apache-2.0 |
| [`midnight-blue`](themes/midnight-blue/theme.json) | 午夜蓝 | dark | 1.0.0 | Apache-2.0 |
| [`forest`](themes/forest/theme.json) | 森林 | dark | 1.0.0 | Apache-2.0 |
| [`steamwave`](themes/steamwave/theme.json) | 蒸汽波 | dark | 1.0.0 | Apache-2.0 |
| [`mono-slate`](themes/mono-slate/theme.json) | 单色石板 | light | 1.0.0 | Apache-2.0 |

每个主题目录包含：

- `theme.json` — 主题颜色与元数据（必须）
- `preview.png` — 512×320 预览图（必须）
- `README.md` — 可选说明

索引 [`index.json`](index.json) 由 `scripts/build-index.mjs` 从主题文件生成，`scripts/validate.mjs` 会检查它是否与主题文件一致。

## 校验

仓库脚本零依赖，只需要 Node.js 22：

```bash
npm run validate      # schema、颜色、26 核心 token、对比度、id/路径、重复 id、index 不漂移
npm run build:index   # 修改主题后重新生成 index.json
```

校验规则：

- JSON 符合 [`schema/theme.schema.json`](schema/theme.schema.json)；颜色为 `#RRGGBB` 或 `#RRGGBBAA`。
- 26 核心 token 必须全部提供；可选 10 个画布辅助 token。
- 对比度门槛与应用一致：正文/次级文字/三级文字/品牌文字/错误文字/成功状态 ≥4.5:1（`base: "hc"` 时正文 ≥7:1），实心按钮/错误按钮上的文字 ≥4.5:1。
- `id` 为稳定小写 slug（`[a-z0-9-]`，最长 48 位），与目录名一致；保留 `system`/`dark`/`light`/`hc` 与 `custom-*` 前缀；升级只改 `version`/`updatedAt`，不改 `id`。
- 元数据非空且规范：`description`/`author.name`/`license` 去空白后不能为空；`author.url` 仅 https；`tags` 去空白后非空且不重复；`updatedAt` 为真实日期 `YYYY-MM-DD`。
- 不允许 `background`/`homeBackground`（背景图只存本机）；不允许符号链接与多余文件。
- `preview.png` 必须是 512×320 PNG。
- 提交的改动会在 GitHub Actions 上自动跑同一校验。

## 许可

仓库与默认主题采用 [Apache-2.0](LICENSE)。贡献指南见 [CONTRIBUTING.md](CONTRIBUTING.md)。

主题是 Dotweave 的界面配色数据，不包含应用代码；Dotweave 本身见 <https://github.com/phonedu/Dotweave>。
