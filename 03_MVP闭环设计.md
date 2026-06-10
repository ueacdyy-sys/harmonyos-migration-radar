# 03 MVP 闭环设计

## MVP 名称

鸿蒙迁移雷达 CLI v0.3

## 输入

真实项目目录，而不是手填画像：

```powershell
harmonyos-radar scan C:\path\to\project
```

扫描器读取：

- 鸿蒙工程配置：`oh-package.json5`、`build-profile.json5`、`module.json5`、`AppScope/app.json5`、`hvigorfile.ts`。
- 跨端配置：`package.json`、`pubspec.yaml`、`manifest.json`。
- 源码线索：ArkTS、TS、JS、Dart、Vue 中的 WebView、IAP、推送、地图、文件、相册、后台任务关键词。

## 输出

- 稳定 JSON 报告。
- Markdown 报告。
- 风险 findings，每条包含证据文件、行号、命中规则、原因、建议、优先级、影响面。

## 验收标准

阶段 0 只有在以下条件满足时才算完成：

- CLI 可运行，不依赖网页。
- 样例鸿蒙/Flutter/uni-app 工程可扫描。
- `npm test` 执行真实 CLI 命令。
- 高风险样例可通过 `--fail-on high` 返回非 0 退出码。
- Markdown 可写入磁盘。

## 阶段 1 目标

找 10 个真实开发者试用，验证三个问题：

1. 真实项目扫描是否能命中他们的返工点。
2. 报告证据是否足够让他们采取行动。
3. 他们是否愿意把脱敏项目纳入规则库验证。

## 关键指标

- 扫描成功率。
- findings 与真实返工问题重合率。
- 开发者认为“证据可用”的比例。
- 愿意提供脱敏样本的人数。
- 愿意为减少审核返工付费的人数。
