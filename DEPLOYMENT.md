# DEPLOYMENT

## 第一上线形态

第一上线形态是 CLI，不是 Web 服务。

可分发方式：

1. 仓库源码运行：`node bin/harmonyos-radar.js scan <project>`
2. 本机安装：`npm link`
3. npm 包发布：发布后 `npm install -g harmonyos-migration-radar`

## 发布包门禁

```powershell
npm run check
npm test
node bin/harmonyos-radar.js sources verify --json
node bin/harmonyos-radar.js sources coverage --json --fail-on-gaps
npm pack --dry-run --json
npm run --silent release:smoke -- --json
```

发布包必须只包含运行文件、规则数据、样例工程、SDD 文档、`CHANGELOG.md` 和发布检查清单，不允许包含 `tmp-*`、测试报告、测试 baseline、`tests/`、`research/` 或立项草稿。

## 本机安装

```powershell
npm run check
npm test
npm pack --dry-run
npm run release:smoke
npm link
harmonyos-radar doctor --json
harmonyos-radar manifest --json
harmonyos-radar scan examples/harmonyos-entry --json
harmonyos-radar materials examples/harmonyos-entry-file-missing --json
```

## CI 使用

```powershell
harmonyos-radar scan . --json --fail-on high
```

如果发现 high 或 critical 风险，命令返回非 0 退出码。

也可以在项目内初始化 CI 文件：

```powershell
harmonyos-radar init . --ci github --json
harmonyos-radar init . --ci gitee --json
harmonyos-radar verify . --json
```

GitHub Actions 文件默认写入 `.github/workflows/harmonyos-radar.yml`。Gitee Go 文件默认写入 `.workflow/harmonyos-radar.yml`。两者都会先运行 `sources coverage --json --fail-on-gaps --out harmonyos-source-coverage.json`，再使用本地生成的 config 和 baseline 输出 `harmonyos-radar-report.json`、`harmonyos-action-plan.md` 和 `harmonyos-radar.sarif`。

提交 CI 文件前建议运行 `harmonyos-radar verify . --json`。它会检查来源证据门禁、config、baseline、CI workflow 是否可用，并确认当前扫描相对 baseline 没有新增风险。

## 安全说明

- 默认只在本地读取文件。
- 不上传项目代码。
- 不需要账号、token 或外部服务。
- 后续 Web/API 必须保留本地 CLI 能力，不能替代它。
