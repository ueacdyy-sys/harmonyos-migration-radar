# 鸿蒙迁移雷达 CLI

面向 Android / HarmonyOS / Flutter / React Native / uni-app / WebView 混合项目的迁移和上架前检查。命令直接扫描真实项目目录，读取源码、配置、依赖、权限、隐私材料和构建证据，输出风险、证据、优先级和行动清单。

核心判断：鸿蒙生态扩张的瓶颈不是“缺一个展示页”，而是开发者迁移时面对的不可控成本。迁移门禁应把不可控成本转成可复核证据、稳定规则、优先级和下一步动作。

## 公开阻塞说明

HarmonyOS / HarmonyOS NEXT 上线前必须分别验证签名、Profile、`hdc` 真机、安装启动、权限弹窗和隐私材料。构建成功、HDB/ADB 连接、USB 序列号或静态扫描结果不能替代真机上线验收。详细证据口径见 [BLOCKERS.zh-CN.md](BLOCKERS.zh-CN.md)。

## 快速使用

```powershell
npm run check
npm test
npm run release:check
npm pack --dry-run --json
npm run --silent release:smoke -- --json
node bin/harmonyos-radar.js --help
node bin/harmonyos-radar.js --version
node bin/harmonyos-radar.js version --json
node bin/harmonyos-radar.js manifest --json
node bin/harmonyos-radar.js roadmap --json
node bin/harmonyos-radar.js profile examples/harmonyos-entry --json
node bin/harmonyos-radar.js toolchain examples/harmonyos-entry --json
node bin/harmonyos-radar.js toolchain C:\path\to\harmonyos-project --json --task assembleApp --require-build --require-device --require-signing --require-privacy-profile
$radarTmp = Join-Path $env:TEMP "harmonyos-radar-smoke"
New-Item -ItemType Directory -Force $radarTmp | Out-Null
$radarProject = Join-Path $radarTmp "project"
if (Test-Path $radarProject) { Remove-Item -Recurse -Force $radarProject }
Copy-Item -Recurse examples/harmonyos-entry $radarProject
node bin/harmonyos-radar.js doctor --json
node bin/harmonyos-radar.js init $radarProject --ci github --json
node bin/harmonyos-radar.js verify $radarProject --json
node bin/harmonyos-radar.js scan examples/harmonyos-entry --json
node bin/harmonyos-radar.js scan examples/android-native --json
node bin/harmonyos-radar.js materials examples/android-native --json
node bin/harmonyos-radar.js materials examples/android-native --format markdown --out "$radarTmp\materials.md"
node bin/harmonyos-radar.js materials examples/android-native --format android-validation-tasks-jsonl --out "$radarTmp\android-validation-tasks.jsonl"
node bin/harmonyos-radar.js materials examples/android-native --format android-validation-tasks-csv --out "$radarTmp\android-validation-tasks.csv"
node bin/harmonyos-radar.js materials examples/android-native --task-owners-template --out "$radarTmp\android-validation-task-owners-template.json"
node bin/harmonyos-radar.js materials examples/android-native --task-owners "$radarTmp\android-validation-task-owners-template.json" --json
node bin/harmonyos-radar.js materials examples/android-native --format android-validation-task-owner-readiness-jsonl --task-owners "$radarTmp\android-validation-task-owners-template.json" --out "$radarTmp\android-validation-task-owner-readiness.jsonl"
node bin/harmonyos-radar.js materials examples/android-native --format android-validation-task-owner-readiness-csv --task-owners "$radarTmp\android-validation-task-owners-template.json" --out "$radarTmp\android-validation-task-owner-readiness.csv"
node bin/harmonyos-radar.js materials examples/android-native --task-evidence-template --out "$radarTmp\android-validation-task-evidence-template.json"
node bin/harmonyos-radar.js materials examples/android-native --task-evidence "$radarTmp\android-validation-task-evidence-template.json" --json
node bin/harmonyos-radar.js materials examples/android-native --format android-validation-task-readiness-jsonl --task-owners "$radarTmp\android-validation-task-owners-template.json" --task-evidence "$radarTmp\android-validation-task-evidence-template.json" --out "$radarTmp\android-validation-task-readiness.jsonl"
node bin/harmonyos-radar.js materials examples/android-native --format android-validation-task-readiness-csv --task-owners "$radarTmp\android-validation-task-owners-template.json" --task-evidence "$radarTmp\android-validation-task-evidence-template.json" --out "$radarTmp\android-validation-task-readiness.csv"
node bin/harmonyos-radar.js materials examples/android-native --format android-validation-task-evidence-readiness-jsonl --task-evidence "$radarTmp\android-validation-task-evidence-template.json" --out "$radarTmp\android-validation-task-evidence-readiness.jsonl"
node bin/harmonyos-radar.js materials examples/android-native --format android-validation-task-evidence-readiness-csv --task-evidence "$radarTmp\android-validation-task-evidence-template.json" --out "$radarTmp\android-validation-task-evidence-readiness.csv"
node bin/harmonyos-radar.js scan examples/flutter-hybrid --json
node bin/harmonyos-radar.js materials examples/flutter-hybrid --json
node bin/harmonyos-radar.js materials examples/flutter-hybrid --format flutter-migration-tasks-jsonl --out "$radarTmp\flutter-migration-tasks.jsonl"
node bin/harmonyos-radar.js materials examples/flutter-hybrid --format flutter-migration-tasks-csv --out "$radarTmp\flutter-migration-tasks.csv"
node bin/harmonyos-radar.js materials examples/flutter-hybrid --format flutter-channel-contracts-jsonl --out "$radarTmp\flutter-channel-contracts.jsonl"
node bin/harmonyos-radar.js materials examples/flutter-hybrid --format flutter-channel-contracts-csv --out "$radarTmp\flutter-channel-contracts.csv"
node bin/harmonyos-radar.js materials examples/flutter-hybrid --flutter-api-surface-review-template --out "$radarTmp\flutter-api-surface-review-template.json"
node bin/harmonyos-radar.js materials examples/flutter-hybrid --flutter-api-surface-review "$radarTmp\flutter-api-surface-review-template.json" --json --fail-on-flutter-api-surface-review-gaps
node bin/harmonyos-radar.js materials examples/flutter-hybrid --format flutter-api-surface-review-readiness-jsonl --flutter-api-surface-review "$radarTmp\flutter-api-surface-review-template.json" --out "$radarTmp\flutter-api-surface-review-readiness.jsonl"
node bin/harmonyos-radar.js materials examples/flutter-hybrid --format flutter-api-surface-review-readiness-csv --flutter-api-surface-review "$radarTmp\flutter-api-surface-review-template.json" --out "$radarTmp\flutter-api-surface-review-readiness.csv"
node bin/harmonyos-radar.js materials examples/flutter-hybrid --flutter-task-owners-template --out "$radarTmp\flutter-task-owners-template.json"
node bin/harmonyos-radar.js materials examples/flutter-hybrid --flutter-task-owners "$radarTmp\flutter-task-owners-template.json" --json --fail-on-flutter-task-owner-gaps
node bin/harmonyos-radar.js materials examples/flutter-hybrid --format flutter-task-owner-readiness-jsonl --flutter-task-owners "$radarTmp\flutter-task-owners-template.json" --out "$radarTmp\flutter-task-owner-readiness.jsonl"
node bin/harmonyos-radar.js materials examples/flutter-hybrid --format flutter-task-owner-readiness-csv --flutter-task-owners "$radarTmp\flutter-task-owners-template.json" --out "$radarTmp\flutter-task-owner-readiness.csv"
node bin/harmonyos-radar.js materials examples/flutter-hybrid --flutter-task-evidence-template --out "$radarTmp\flutter-task-evidence-template.json"
node bin/harmonyos-radar.js materials examples/flutter-hybrid --flutter-task-evidence "$radarTmp\flutter-task-evidence-template.json" --json --fail-on-flutter-task-evidence-gaps
node bin/harmonyos-radar.js materials examples/flutter-hybrid --format flutter-task-evidence-readiness-jsonl --flutter-task-evidence "$radarTmp\flutter-task-evidence-template.json" --out "$radarTmp\flutter-task-evidence-readiness.jsonl"
node bin/harmonyos-radar.js materials examples/flutter-hybrid --format flutter-task-evidence-readiness-csv --flutter-task-evidence "$radarTmp\flutter-task-evidence-template.json" --out "$radarTmp\flutter-task-evidence-readiness.csv"
node bin/harmonyos-radar.js materials examples/flutter-hybrid --format flutter-task-readiness-jsonl --flutter-task-owners "$radarTmp\flutter-task-owners-template.json" --flutter-task-evidence "$radarTmp\flutter-task-evidence-template.json" --out "$radarTmp\flutter-task-readiness.jsonl"
node bin/harmonyos-radar.js materials examples/flutter-hybrid --flutter-task-owners "$radarTmp\flutter-task-owners-template.json" --flutter-task-evidence "$radarTmp\flutter-task-evidence-template.json" --json --fail-on-flutter-task-readiness-gaps
node bin/harmonyos-radar.js materials examples/harmonyos-arkts-permission-gap --format arkts-permission-gaps-jsonl --out "$radarTmp\arkts-permission-gaps.jsonl"
node bin/harmonyos-radar.js materials examples/harmonyos-arkts-permission-gap --format arkts-permission-gaps-csv --out "$radarTmp\arkts-permission-gaps.csv"
node bin/harmonyos-radar.js materials examples/react-native-bridge --format react-native-tasks-jsonl --out "$radarTmp\react-native-migration-tasks.jsonl"
node bin/harmonyos-radar.js materials examples/react-native-bridge --format react-native-tasks-csv --out "$radarTmp\react-native-migration-tasks.csv"
node bin/harmonyos-radar.js materials examples/react-native-bridge --react-native-task-owners-template --out "$radarTmp\react-native-task-owners-template.json"
node bin/harmonyos-radar.js materials examples/react-native-bridge --react-native-task-owners "$radarTmp\react-native-task-owners-template.json" --json --fail-on-react-native-task-owner-gaps
node bin/harmonyos-radar.js materials examples/react-native-bridge --format react-native-task-owner-readiness-jsonl --react-native-task-owners "$radarTmp\react-native-task-owners-template.json" --out "$radarTmp\react-native-task-owner-readiness.jsonl"
node bin/harmonyos-radar.js materials examples/react-native-bridge --format react-native-task-owner-readiness-csv --react-native-task-owners "$radarTmp\react-native-task-owners-template.json" --out "$radarTmp\react-native-task-owner-readiness.csv"
node bin/harmonyos-radar.js materials examples/react-native-bridge --react-native-task-evidence-template --out "$radarTmp\react-native-task-evidence-template.json"
node bin/harmonyos-radar.js materials examples/react-native-bridge --react-native-task-evidence "$radarTmp\react-native-task-evidence-template.json" --json --fail-on-react-native-task-evidence-gaps
node bin/harmonyos-radar.js materials examples/react-native-bridge --format react-native-task-evidence-readiness-jsonl --react-native-task-evidence "$radarTmp\react-native-task-evidence-template.json" --out "$radarTmp\react-native-task-evidence-readiness.jsonl"
node bin/harmonyos-radar.js materials examples/react-native-bridge --format react-native-task-evidence-readiness-csv --react-native-task-evidence "$radarTmp\react-native-task-evidence-template.json" --out "$radarTmp\react-native-task-evidence-readiness.csv"
node bin/harmonyos-radar.js materials examples/react-native-bridge --format react-native-task-readiness-jsonl --react-native-task-owners "$radarTmp\react-native-task-owners-template.json" --react-native-task-evidence "$radarTmp\react-native-task-evidence-template.json" --out "$radarTmp\react-native-task-readiness.jsonl"
node bin/harmonyos-radar.js materials examples/react-native-bridge --format react-native-task-readiness-csv --react-native-task-owners "$radarTmp\react-native-task-owners-template.json" --react-native-task-evidence "$radarTmp\react-native-task-evidence-template.json" --out "$radarTmp\react-native-task-readiness.csv"
node bin/harmonyos-radar.js materials examples/harmonyos-build-log --format deveco-build-log-tasks-jsonl --out "$radarTmp\deveco-build-log-tasks.jsonl"
node bin/harmonyos-radar.js materials examples/harmonyos-build-log --format deveco-build-log-tasks-csv --out "$radarTmp\deveco-build-log-tasks.csv"
node bin/harmonyos-radar.js materials examples/harmonyos-build-log --format deveco-build-log-owner-workload-jsonl --out "$radarTmp\deveco-build-log-owner-workload.jsonl"
node bin/harmonyos-radar.js materials examples/harmonyos-build-log --format deveco-build-log-owner-workload-csv --out "$radarTmp\deveco-build-log-owner-workload.csv"
node bin/harmonyos-radar.js materials examples/harmonyos-build-log --build-log-task-owners-template --out "$radarTmp\deveco-build-log-task-owners-template.json"
node bin/harmonyos-radar.js materials examples/harmonyos-build-log --build-log-task-owners "$radarTmp\deveco-build-log-task-owners-template.json" --json
node bin/harmonyos-radar.js materials examples/harmonyos-build-log --format deveco-build-log-task-owner-readiness-jsonl --build-log-task-owners "$radarTmp\deveco-build-log-task-owners-template.json" --out "$radarTmp\deveco-build-log-task-owner-readiness.jsonl"
node bin/harmonyos-radar.js materials examples/harmonyos-build-log --format deveco-build-log-task-owner-readiness-csv --build-log-task-owners "$radarTmp\deveco-build-log-task-owners-template.json" --out "$radarTmp\deveco-build-log-task-owner-readiness.csv"
node bin/harmonyos-radar.js materials examples/harmonyos-build-log --build-log-task-evidence-template --out "$radarTmp\deveco-build-log-task-evidence-template.json"
node bin/harmonyos-radar.js materials examples/harmonyos-build-log --build-log-task-evidence "$radarTmp\deveco-build-log-task-evidence-template.json" --json
node bin/harmonyos-radar.js materials examples/harmonyos-build-log --format deveco-build-log-task-evidence-readiness-jsonl --build-log-task-evidence "$radarTmp\deveco-build-log-task-evidence-template.json" --out "$radarTmp\deveco-build-log-task-evidence-readiness.jsonl"
node bin/harmonyos-radar.js materials examples/harmonyos-build-log --format deveco-build-log-task-evidence-readiness-csv --build-log-task-evidence "$radarTmp\deveco-build-log-task-evidence-template.json" --out "$radarTmp\deveco-build-log-task-evidence-readiness.csv"
node bin/harmonyos-radar.js materials examples/harmonyos-build-log --format deveco-build-log-task-readiness-jsonl --build-log-task-owners "$radarTmp\deveco-build-log-task-owners-template.json" --build-log-task-evidence "$radarTmp\deveco-build-log-task-evidence-template.json" --out "$radarTmp\deveco-build-log-task-readiness.jsonl"
node bin/harmonyos-radar.js materials examples/harmonyos-build-log --format deveco-build-log-task-readiness-csv --build-log-task-owners "$radarTmp\deveco-build-log-task-owners-template.json" --build-log-task-evidence "$radarTmp\deveco-build-log-task-evidence-template.json" --out "$radarTmp\deveco-build-log-task-readiness.csv"
node bin/harmonyos-radar.js materials examples/react-native-bridge --bundle-out "$radarTmp\materials-handoff-bundle"
node bin/harmonyos-radar.js explain dependency.sdk_matrix_risk --json
node bin/harmonyos-radar.js explain config.module_entry_files --format markdown --out "$radarTmp\rule.md"
node bin/harmonyos-radar.js scan examples/harmonyos-entry --json --config examples/team-ci-config.json
node bin/harmonyos-radar.js scan examples/flutter-hybrid --format markdown --out "$radarTmp\report.md"
node bin/harmonyos-radar.js scan examples/harmonyos-entry --json --out "$radarTmp\base-report.json"
node bin/harmonyos-radar.js scan examples/harmonyos-entry-file-missing --json --out "$radarTmp\current-report.json"
node bin/harmonyos-radar.js compare "$radarTmp\base-report.json" "$radarTmp\current-report.json" --json
node bin/harmonyos-radar.js compare "$radarTmp\base-report.json" "$radarTmp\current-report.json" --format markdown --out "$radarTmp\compare.md"
node bin/harmonyos-radar.js history $radarTmp --json
node bin/harmonyos-radar.js history $radarTmp --format markdown --out "$radarTmp\history.md"
New-Item -ItemType Directory -Force "$radarTmp\portfolio" | Out-Null
node bin/harmonyos-radar.js history $radarTmp --json --out "$radarTmp\portfolio\project-a-history.json"
node bin/harmonyos-radar.js history $radarTmp --json --out "$radarTmp\portfolio\project-b-history.json"
node bin/harmonyos-radar.js portfolio "$radarTmp\portfolio" --json
node bin/harmonyos-radar.js portfolio "$radarTmp\portfolio" --owners-template --out "$radarTmp\portfolio-owners-template.json"
$portfolioOwners = @{
  schemaVersion = "portfolio-owners.v1"
  historiesDir = "$radarTmp\portfolio"
  projects = @{
    "project-a-history" = @{
      owner = "alice"
      team = "client"
      status = "active"
      priority = "P0"
    }
  }
} | ConvertTo-Json -Depth 6
$portfolioOwners | Set-Content -Encoding UTF8 "$radarTmp\portfolio-owners.json"
node bin/harmonyos-radar.js portfolio "$radarTmp\portfolio" --owners "$radarTmp\portfolio-owners.json" --json
node bin/harmonyos-radar.js portfolio "$radarTmp\portfolio" --owners "$radarTmp\portfolio-owners.json" --json --fail-on-owner-gaps
node bin/harmonyos-radar.js portfolio "$radarTmp\portfolio" --format markdown --out "$radarTmp\portfolio.md"
node bin/harmonyos-radar.js portfolio "$radarTmp\portfolio" --owners "$radarTmp\portfolio-owners.json" --format jsonl --out "$radarTmp\portfolio.jsonl"
node bin/harmonyos-radar.js portfolio "$radarTmp\portfolio" --owners "$radarTmp\portfolio-owners.json" --format csv --out "$radarTmp\portfolio.csv"
node bin/harmonyos-radar.js portfolio "$radarTmp\portfolio" --owners "$radarTmp\portfolio-owners.json" --format owner-workload-jsonl --out "$radarTmp\portfolio-owner-workload.jsonl"
node bin/harmonyos-radar.js portfolio "$radarTmp\portfolio" --owners "$radarTmp\portfolio-owners.json" --format owner-workload-csv --out "$radarTmp\portfolio-owner-workload.csv"
node bin/harmonyos-radar.js portfolio "$radarTmp\portfolio" --owners "$radarTmp\portfolio-owners.json" --format owner-readiness-jsonl --out "$radarTmp\portfolio-owner-readiness.jsonl"
node bin/harmonyos-radar.js portfolio "$radarTmp\portfolio" --owners "$radarTmp\portfolio-owners.json" --format owner-readiness-csv --out "$radarTmp\portfolio-owner-readiness.csv"
node bin/harmonyos-radar.js portfolio "$radarTmp\portfolio" --owners "$radarTmp\portfolio-owners.json" --bundle-out "$radarTmp\portfolio-handoff-bundle"
# 若要覆盖同一交付包目录中的既有 bundle 文件，显式加 --force；未知文件仍会被拒绝。
node bin/harmonyos-radar.js portfolio "$radarTmp\portfolio" --owners "$radarTmp\portfolio-owners.json" --bundle-out "$radarTmp\portfolio-handoff-bundle" --force
```

安装到本机命令：

```powershell
npm link
harmonyos-radar scan C:\path\to\project --json
```

## 命令

```text
harmonyos-radar --help | -h
harmonyos-radar --version | -V
harmonyos-radar version [--json]
harmonyos-radar doctor [--json]
harmonyos-radar manifest [--json]
harmonyos-radar roadmap [--json] [--format json|markdown] [--out <file>]
harmonyos-radar profile <projectPath> [--json] [--format json|markdown] [--out <file>] [--max-files <n>]
harmonyos-radar compare <baseReport.json> <currentReport.json> [--json] [--format json|markdown] [--out <file>] [--fail-on high|critical]
harmonyos-radar history <reportsDir> [--json] [--format json|markdown] [--out <file>] [--fail-on high|critical]
harmonyos-radar portfolio <historiesDir> [--json] [--format json|markdown|jsonl|csv|owner-workload-jsonl|owner-workload-csv|owner-readiness-jsonl|owner-readiness-csv] [--out <file>] [--bundle-out <dir>] [--force] [--fail-on high|critical] [--fail-on-owner-gaps] [--owners <owners.json>] [--owners-template]
harmonyos-radar init [projectPath] [--json] [--config-out <file>] [--baseline-out <file>] [--ci github|gitee|all] [--force]
harmonyos-radar verify <projectPath> [--json] [--config <config.json>] [--baseline <report.json>] [--max-files <n>]
harmonyos-radar rules [--json]
harmonyos-radar sources [--json]
harmonyos-radar sources verify [--json]
harmonyos-radar sources coverage [--json] [--format json|markdown] [--out <file>] [--fail-on-gaps]
harmonyos-radar explain <ruleId> [--json] [--format json|markdown] [--out <file>]
harmonyos-radar materials <projectPath> [--json] [--format json|markdown|flutter-migration-tasks-jsonl|flutter-migration-tasks-csv|flutter-channel-contracts-jsonl|flutter-channel-contracts-csv|flutter-api-surface-review-readiness-jsonl|flutter-api-surface-review-readiness-csv|flutter-task-owner-readiness-jsonl|flutter-task-owner-readiness-csv|flutter-task-evidence-readiness-jsonl|flutter-task-evidence-readiness-csv|flutter-task-readiness-jsonl|flutter-task-readiness-csv|arkts-permission-gaps-jsonl|arkts-permission-gaps-csv|react-native-tasks-jsonl|react-native-tasks-csv|react-native-task-owner-readiness-jsonl|react-native-task-owner-readiness-csv|react-native-task-evidence-readiness-jsonl|react-native-task-evidence-readiness-csv|react-native-task-readiness-jsonl|react-native-task-readiness-csv|deveco-build-log-tasks-jsonl|deveco-build-log-tasks-csv|deveco-build-log-owner-workload-jsonl|deveco-build-log-owner-workload-csv|deveco-build-log-task-owner-readiness-jsonl|deveco-build-log-task-owner-readiness-csv|deveco-build-log-task-evidence-readiness-jsonl|deveco-build-log-task-evidence-readiness-csv|deveco-build-log-task-readiness-jsonl|deveco-build-log-task-readiness-csv|android-validation-tasks-jsonl|android-validation-tasks-csv|android-validation-task-readiness-jsonl|android-validation-task-readiness-csv|android-validation-task-owner-readiness-jsonl|android-validation-task-owner-readiness-csv|android-validation-task-evidence-readiness-jsonl|android-validation-task-evidence-readiness-csv] [--out <file>] [--bundle-out <dir>] [--force] [--flutter-api-surface-review <review.json>] [--flutter-api-surface-review-template] [--fail-on-flutter-api-surface-review-gaps] [--flutter-task-owners <owners.json>] [--flutter-task-owners-template] [--fail-on-flutter-task-owner-gaps] [--flutter-task-evidence <evidence.json>] [--flutter-task-evidence-template] [--fail-on-flutter-task-evidence-gaps] [--react-native-task-owners <owners.json>] [--react-native-task-owners-template] [--fail-on-react-native-task-owner-gaps] [--react-native-task-evidence <evidence.json>] [--react-native-task-evidence-template] [--fail-on-react-native-task-evidence-gaps] [--fail-on-react-native-task-readiness-gaps] [--build-log-task-owners <owners.json>] [--build-log-task-owners-template] [--fail-on-build-log-task-owner-gaps] [--build-log-task-evidence <evidence.json>] [--build-log-task-evidence-template] [--fail-on-build-log-task-evidence-gaps] [--fail-on-build-log-task-readiness-gaps] [--task-owners <owners.json>] [--task-owners-template] [--fail-on-task-owner-gaps] [--task-evidence <evidence.json>] [--task-evidence-template] [--fail-on-task-evidence-gaps] [--fail-on-task-readiness-gaps] [--max-files <n>]
harmonyos-radar scan <projectPath> [--json] [--format json|markdown|sarif|action-plan] [--out <file>] [--config <config.json>] [--baseline <report.json>] [--fail-on high|critical] [--max-files <n>]
```

ArkTS permission gap 的 owner/evidence 闭环参数包括 `--arkts-permission-gap-owners <owners.json>`、`--arkts-permission-gap-owners-template`、`--fail-on-arkts-permission-gap-owner-gaps`、`--arkts-permission-gap-evidence <evidence.json>`、`--arkts-permission-gap-evidence-template`、`--fail-on-arkts-permission-gap-evidence-gaps`，并支持 `arkts-permission-gap-owner-readiness-jsonl|csv` 与 `arkts-permission-gap-evidence-readiness-jsonl|csv` 导出。以 `harmonyos-radar materials --help` 为完整参数源。

`portfolio --owners <owners.json>` 只接受 `schemaVersion = "portfolio-owners.v1"` 且 `historiesDir` 匹配当前 `portfolio <historiesDir>` 的本地元数据文件；缺失或错误 schemaVersion，以及缺失、空白、非字符串或错目录 `historiesDir` 会返回稳定 `invalid_config`，带前后空白但指向当前 histories 目录的值会被 trim/规范化后接受。通过合同校验后，它会 trim `projects` key 中的 projectId 和本地 owner/team/status/priority/repo/notes 字段；空白 projectId 或 trim 后重复 projectId 会返回稳定 `invalid_config`，避免负责人映射被误算成 stale 或静默覆盖。合并后会额外输出 `ownerWorkload[]`，用于按负责人或未分配项目查看项目数、最新新增风险、最高风险和项目清单。只有真实非占位 owner 和真实非占位 team 同时存在时，项目才会计入 `assignedProjectCount`；缺 team、空白 owner/team 或 `TODO_*` 占位都会进入 `summary.ownerCoverage.unassignedProjectIds[]` / `placeholderProjectIds[]` 和未分配负载。owners 文件里已不匹配当前 histories 的过期项目 ID 会进入 `summary.ownerCoverage.staleProjectIds[]`，避免负责人映射静默失效。它还会输出 `ownerReadinessItems[]`，把缺 owners 文件、未分配项目、模板占位和 stale 映射转成可派工的本地交接清单，包含风险摘要、建议优先级、原因和下一步动作。它只读本地 JSON，不创建账号、不上传报告、不写回 owner 文件。

`portfolio --fail-on-owner-gaps` 会启用 `ownerGate`：缺 owners 文件、未分配项目、缺真实 owner/team、空白 owner/team、`TODO_*` 占位或 stale 映射都会让命令返回退出码 2。它和风险 `--fail-on high|critical` 是两套门禁，分别回答“项目是否最新回归”和“项目是否有人和团队真实负责”；失败时 `ownerReadinessItems[]` 给出具体该改哪个 projectId、为什么失败、建议优先级和动作。

`portfolio --format owner-workload-jsonl|owner-workload-csv` 会把 `ownerWorkload[]` 单独导出成一行一个 owner/未分配负载桶的排期表，包含项目数、最新新增风险、最高风险、团队、状态/优先级分布和 projectIds。JSONL 保留结构化 `byStatus` / `byPriority` 对象，方便本地脚本消费；CSV 把分布扁平化成稳定 `key:value` 单元格，方便表格导入。它服务本地排期和表格汇总，不创建账号、不自动分配负责人、不写回 owners 文件。

`portfolio --format owner-readiness-jsonl|owner-readiness-csv` 会把 `ownerReadinessItems[]` 单独导出成一行一个交接缺口的任务表，包含 missing owners 文件、未分配项目、模板占位和 stale 映射。每条缺口都有稳定 `handoffId = owner-readiness:<type>:<projectId>`，方便表格或本地脚本重复导入时去重。它和 `jsonl|csv` 项目级导出分开：项目级导出只是一行一个当前项目，owner readiness 导出是一行一个待处理缺口，因此能完整保留 stale owner mapping 这类没有当前项目行的问题。

`portfolio --bundle-out <dir>` 会一次性把组合项目交接需要的 `portfolio.json`、`portfolio.md`、项目级 JSONL/CSV、owner-workload JSONL/CSV、owner-readiness JSONL/CSV 和 `portfolio-bundle-manifest.json` 写入指定目录。默认只写入不存在或空目录；如果目录里已有本工具生成的同名 bundle 文件，必须显式加 `--force` 才会覆盖；如果目录里有无关文件或子目录，即使加 `--force` 也会拒绝，避免交付包混入旧材料。manifest 使用 `portfolio-bundle.v1`，列出文件清单、风险门禁、owner workload 数量、owner readiness 门禁、交接缺口数量和本地边界，方便把同一目录交给项目经理、迁移负责人或本地脚本；它不上传、不写回 owners 文件、不创建外部任务、不删除无关文件。

`portfolio --owners-template --out portfolio-owners.json` 会从 histories 目录生成可编辑 owners 模板，自动填入项目 ID、建议状态/优先级和风险备注，避免手写文件名映射。模板仍是本地文件，需要负责人把 `TODO_OWNER` / `TODO_TEAM` 都改成真实值后才会被算入已分配项目。`portfolio-owners.json` 和 `portfolio-owners-template.json` 都被视为工具自生成产物，后续扫描、verify 和发布根目录检查不会把它们误判成项目源码或上架材料。

`materials --format flutter-migration-tasks-jsonl|flutter-migration-tasks-csv` 会把 `flutterMigration.migrationTasks[]` 单独导出成一行一个 Flutter 插件 / Platform Channel 迁移任务的本地交接表。任务来自真实 `pubspec.yaml`、Dart `MethodChannel` / `EventChannel` / `BasicMessageChannel` / PlatformView 用法、Dart channel API 调用面，以及根目录或嵌套 `ohos/` 下 ArkTS/ETS 实现和 handler 证据。它保留稳定 taskId、channel/viewType、OHOS evidence 数量、channel contract 回链、`apiSurfaceReady` / `apiSurfaceState` / API 证据 refs、`apiSurfaceReviewState`、`apiSurfaceCapabilityHints[]`、`apiSurfacePrivacyTopicHints[]`、`apiSurfaceReviewActions[]`、优先级、状态、下一步、验收口径、测试矩阵和 offline/no-auth/no-writeback 边界；不运行 Flutter、DevEco/Hvigor、Gradle、Metro、Xcode 或真机测试，不生成鸿蒙插件代码，不写回项目，不签名也不提交应用。API surface review hints 只是基于本地 channel/viewType/API 名称的复核提示，不证明真实权限已声明、隐私材料已合规或目标真机已通过。

`materials --format flutter-channel-contracts-jsonl|flutter-channel-contracts-csv` 会把 `flutterMigration.channelContracts[]` 单独导出成一行一个 Dart channel / PlatformView 到 OHOS 实现证据的合同矩阵。JSONL 行使用 `recordType = "flutter_channel_contract"`、`schemaVersion = "flutter-channel-contract.v1"`，保留 `contractId`、`channelType`、`channelName`、`viewType`、`contractState`、`implementationReady`、`ohosImplementationCount`、`ohosImplementationKinds`、`registrationReady`、`registrationState`、`registrationSignals[]`、`targetDeviceEvidenceReady`、`targetDeviceReviewState`、`apiSurfaceApplicable`、`apiSurfaceReady`、`apiSurfaceState`、`dartApiSurface[]`、`ohosApiSurface[]`、`apiSurfaceMissingMethods[]`、`apiSurfaceReviewState`、`apiSurfaceCapabilityHints[]`、`apiSurfacePrivacyTopicHints[]`、`apiSurfaceReviewActions[]`、`dartEvidenceRef`、`ohosEvidenceRefs`、`targetDeviceEvidenceRefs`、`contractAction`、`reviewChecklist`、`testMatrix` 和 offline/no-auth/no-writeback 边界。它只把本地 Dart 用法、本地 ArkTS/ETS 证据、OHOS 注册语义、Dart API 调用面、API 名称推导出的权限/隐私复核提示和本地目标设备复核材料对齐成可复核表，不运行 Flutter/DevEco/Hvigor，不生成插件代码，不签名、不提交应用。

`materials --flutter-api-surface-review-template --out flutter-api-surface-review-template.json` 会从当前需要权限/隐私复核的 Flutter channel contract 生成 `flutter-api-surface-review.v1` 本地复核模板。`materials --flutter-api-surface-review <review.json>` 只接受 schemaVersion 和 projectPath 匹配当前项目的本地元数据，并把 status/result/reviewer/evidenceRefs/permissionConclusion/privacyConclusion/thirdPartySdkConclusion/storeMaterialConclusion/notes 合并回 channel contract 和 migration task 行；URL、绝对路径或越出项目的 evidenceRefs 会返回稳定 `invalid_config`。只有 `status = done`、`result = passed`、真实 reviewer、真实 evidenceRefs、非占位 permissionConclusion 和 privacyConclusion 同时满足时才算本地复核关闭。`--fail-on-flutter-api-surface-review-gaps` 会输出 `flutterApiSurfaceReviewGate`，暴露 missing/open/placeholder/blocked/stale/failed review IDs；`flutter-api-surface-review-readiness-jsonl|flutter-api-surface-review-readiness-csv` 会导出一行一个复核缺口。它只证明本地人工复核元数据闭环，不证明权限已经声明、隐私材料合规、运行时验证通过、签名完成、商店就绪或提交成功。

`materials --flutter-task-owners-template --out flutter-task-owners-template.json` 会从当前 `flutterMigration.migrationTasks[]` 生成 `flutter-task-owners.v1` 本地负责人模板。`materials --flutter-task-owners <owners.json>` 只接受 `schemaVersion = "flutter-task-owners.v1"` 且 `projectPath` 匹配当前项目的本地元数据文件，会把 owner/team/status/priority/notes 合并到 Flutter migration task 行；`TODO_OWNER` / `TODO_TEAM`、空白 owner/team、缺 team 和 stale taskId 映射都不会被算作真实分派。`--fail-on-flutter-task-owner-gaps` 会把缺 owners 文件、未分配、placeholder 或 stale 映射转成退出码 2，并输出 `flutterTaskOwnerGate.unassignedTaskIds[]`、`placeholderTaskIds[]`、`staleTaskIds[]` 和 `failedTaskIds[]`。`flutter-task-owner-readiness-jsonl|flutter-task-owner-readiness-csv` 会导出一行一个负责人缺口，行内包含 `recordType = "flutter_task_owner_readiness_item"`、`schemaVersion = "flutter-task-owner-readiness.v1"`、稳定 `handoffId = "flutter-owner-readiness:<type>:<taskId>"` 和 offline/no-auth/no-writeback 边界。它只做本地派工门禁，不创建外部工单、不写回项目、不运行 Flutter/DevEco/Hvigor/Gradle/Metro/Xcode、不签名、不提交应用。

`materials --flutter-task-evidence-template --out flutter-task-evidence-template.json` 会从当前 `flutterMigration.migrationTasks[]` 生成 `flutter-task-evidence.v1` 本地证据模板。`materials --flutter-task-evidence <evidence.json>` 只接受 `schemaVersion = "flutter-task-evidence.v1"` 且 `projectPath` 匹配当前项目的本地元数据文件，会把 status/result/reviewer/evidenceRefs/notes 合并到 Flutter migration task 行；非占位 `evidenceRefs[]` 必须是当前项目内的相对本地引用，URL、绝对路径或 `../` 越出项目的引用会返回稳定 `invalid_config`，但不会验证文件真实存在。只有真实 reviewer、至少一个真实 evidenceRef、`status = done` 且 `result = passed` 同时满足时才算本地证据闭环；空白 reviewer、TODO 占位、blocked/open/failed 或 stale taskId 映射都会进入 `flutterTaskEvidenceReadinessItems[]`。`--fail-on-flutter-task-evidence-gaps` 会输出 `flutterTaskEvidenceGate`，scope 固定为 `flutter_task_evidence_closure`，并暴露 `openTaskIds[]`、`missingTaskEvidenceIds[]`、`placeholderTaskIds[]`、`blockedTaskIds[]`、`staleTaskIds[]` 和 `failedTaskIds[]`。`flutter-task-evidence-readiness-jsonl|flutter-task-evidence-readiness-csv` 会导出一行一个证据缺口，行内包含 `recordType = "flutter_task_evidence_readiness_item"`、`schemaVersion = "flutter-task-evidence-readiness.v1"` 和 offline/no-auth/no-writeback 边界。它只做本地证据门禁，不运行 Flutter/DevEco/Hvigor/Gradle/Metro/Xcode、不签名、不提交应用、不写回项目。

`materials --format flutter-task-readiness-jsonl|flutter-task-readiness-csv` 会把当前 Flutter migration task 的 owner/evidence 元数据合成一行一个任务的状态板，输出 `recordType = "flutter_task_readiness"`、`schemaVersion = "flutter-task-readiness.v1"`、`readinessState`、`readyForMigrationReview`、`blockingReasons` 和下一步 owner/evidence 动作。`--fail-on-flutter-task-readiness-gaps` 会启用 `flutterTaskReadinessGate`，scope 固定为 `flutter_task_migration_readiness`；缺 owner/evidence 文件，或任一当前 task 没有真实 owner/team 与 done/passed/reviewer/evidenceRefs 闭环时返回 2，并输出 `readyTaskIds[]`、`blockedTaskIds[]`、`ownerGapTaskIds[]`、`evidenceGapTaskIds[]`、`ownerAndEvidenceGapTaskIds[]` 和 `failedTaskIds[]`。它只判断本地迁移复核就绪，不运行 Flutter/DevEco/Hvigor/Gradle、不验证 evidenceRefs 文件存在、不生成插件代码、不签名、不提交应用。

`materials --format arkts-permission-gaps-jsonl|arkts-permission-gaps-csv` 会把 `arktsPermissionGaps[]` 单独导出成一行一个 ArkTS 候选权限声明缺口的本地交接表。JSONL 行使用 `recordType = "arkts_permission_gap"`、`schemaVersion = "arkts-permission-gap.v1"`，保留稳定 `gapId`、能力分类、API kind、module/symbol、候选权限、缺失权限、已声明权限、隐私主题、证据文件/行号/摘录、下一步动作、验收口径和 offline/no-auth/no-writeback 边界。它只把本地静态扫描出的候选权限缺口交给迁移负责人、上架/合规负责人复核，不声明权限、不运行 DevEco/Hvigor、不验证运行时弹窗、不签名、不证明隐私合规、不提交应用。

`materials --arkts-permission-gap-owners-template --out arkts-permission-gap-owners-template.json` 会从当前 `arktsPermissionGaps[]` 生成 `arkts-permission-gap-owners.v1` 本地负责人模板，按稳定 `gapId` 写入 `gaps` 映射。`materials --arkts-permission-gap-owners <owners.json>` 只接受 schemaVersion 和 projectPath 匹配当前项目的本地元数据文件，会把 owner/team/status/priority/notes 合并到 `arktsPermissionGaps[]` 和 ArkTS permission gap JSONL/CSV 行；`TODO_OWNER` / `TODO_TEAM`、空白 owner/team 和 stale gapId 映射都不会被算作真实分派。`--fail-on-arkts-permission-gap-owner-gaps` 会在缺 owners 文件、未分配、placeholder 或 stale 映射存在时返回退出码 2，并输出 `arktsPermissionGapOwnerGate.unassignedGapIds[]`、`placeholderGapIds[]`、`staleGapIds[]` 和 `failedGapIds[]`。`arkts-permission-gap-owner-readiness-jsonl|arkts-permission-gap-owner-readiness-csv` 会导出一行一个负责人缺口，行内包含 `recordType = "arkts_permission_gap_owner_readiness_item"`、`schemaVersion = "arkts-permission-gap-owner-readiness.v1"`、稳定 `handoffId = "arkts-permission-gap-owner-readiness:<type>:<gapId>"` 和 offline/no-auth/no-writeback 边界。它只做本地权限缺口派工门禁，不创建外部工单、不写回项目、不声明权限、不运行 DevEco/Hvigor、不验证运行时弹窗、不签名、不提交应用。

`materials --arkts-permission-gap-evidence-template --out arkts-permission-gap-evidence-template.json` 会从当前 `arktsPermissionGaps[]` 生成 `arkts-permission-gap-evidence.v1` 本地关闭证据模板。`materials --arkts-permission-gap-evidence <evidence.json>` 只接受 schemaVersion 和 projectPath 匹配当前项目的本地元数据文件，会把 status/result/reviewer/evidenceRefs/notes 合并到 `arktsPermissionGaps[]` 和 ArkTS permission gap JSONL/CSV 行；非占位 `evidenceRefs[]` 必须是当前项目内的相对本地引用，URL、绝对路径或 `../` 越出项目的引用会返回稳定 `invalid_config`，但不会验证文件真实存在。只有 `status = done`、`result = passed`、真实 reviewer 和至少一个真实 evidenceRef 同时满足时才算本地关闭；`TODO_REVIEWER`、`TODO_EVIDENCE_REF`、空 evidenceRefs、open/blocked/failed 或 stale gapId 映射都会进入 readiness 缺口。`--fail-on-arkts-permission-gap-evidence-gaps` 会在缺 evidence 文件、缺 gap 记录、placeholder、blocked/failed、未 done/passed 或 stale 映射存在时返回退出码 2，并输出 `arktsPermissionGapEvidenceGate.openGapIds[]`、`missingGapEvidenceIds[]`、`placeholderGapIds[]`、`blockedGapIds[]`、`staleGapIds[]` 和 `failedGapIds[]`。`arkts-permission-gap-evidence-readiness-jsonl|arkts-permission-gap-evidence-readiness-csv` 会导出一行一个证据缺口。它只做本地证据门禁，不声明权限、不运行 DevEco/Hvigor、不验证运行时弹窗、不签名、不证明隐私合规、不提交应用。

`materials --format react-native-tasks-jsonl|react-native-tasks-csv` 会把 `reactNativeModules.migrationTasks[]` 单独导出成一行一个 RN 桥接迁移任务的本地交接表。JSONL 保留数组字段和 native evidence 结构，方便本地脚本消费；CSV 把平台、证据、下一步、验收口径和测试矩阵扁平化，方便导入表格。它只导出本地扫描证据和任务建议，不创建外部工单、不分配真实负责人、不写回仓库、不运行 Metro/Gradle/Xcode/DevEco。

`materials --react-native-task-owners-template --out react-native-task-owners-template.json` 会从当前 `reactNativeModules.migrationTasks[]` 生成可编辑本地负责人模板，并写入当前项目的 `projectPath`。模板中的 `TODO_OWNER` / `TODO_TEAM` 只是占位，不会被算作真实认领。`materials --react-native-task-owners <owners.json>` 只接受 `schemaVersion = "react-native-task-owners.v1"` 且 `projectPath` 匹配当前项目的本地元数据文件，会把 owner/team/status/priority/notes 合并到 RN migration tasks、Markdown 和 RN task JSONL/CSV；缺真实 owner/team、`TODO_*` 占位或 stale taskId 映射会进入 `reactNativeTaskOwnerReadinessItems[]`。`--fail-on-react-native-task-owner-gaps` 会在这些缺口存在时返回退出码 2，并输出 `reactNativeTaskOwnerGate` 的 `unassignedTaskIds[]`、`placeholderTaskIds[]`、`staleTaskIds[]` 和 `failedTaskIds[]`。它只做本地 RN 迁移派工门禁，不创建外部工单、不写回仓库、不自动分配真实用户、不运行 Metro/Gradle/Xcode/DevEco。

`materials --format react-native-task-owner-readiness-jsonl|react-native-task-owner-readiness-csv` 会把 `reactNativeTaskOwnerReadinessItems[]` 单独导出成一行一个 RN 负责人缺口的任务表，包含 missing owners 文件、未分配 task、模板占位和 stale owner 映射。每条缺口都有稳定 `handoffId = react-native-owner-readiness:<type>:<taskId>`，方便表格或本地脚本重复导入时去重。

`materials --format deveco-build-log-tasks-jsonl|deveco-build-log-tasks-csv` 会把 `devecoBuildLogTasks[]` 单独导出成一行一个 DevEco/Hvigor 构建日志修复交接任务的本地表格。任务来自已有本地日志中的 task、module、resource、signing、dependency、toolchain、compile 和 artifact 失败信号，保留原始日志文件、行号、摘录、优先级、ownerRole、下一步动作、验收口径、测试矩阵和 offline/no-auth/no-writeback 边界。导出行使用 `schemaVersion = "deveco-build-log-task.v5"`，并额外保留 `triageOrder`、`isFirstFailure`、`blockedByTaskId`、`triageLane`、`triageReason`、`dedupeKey`、`sourceIssueCount`、`duplicateIssueCount`、`relatedEvidenceCount`、`relatedEvidenceRefs`、`dedupeReason`、`ownerLane`、`primaryOwnerRole`、`supportingOwnerRoles`、`ownerHandoffReason`、`ownerNextAction`、task owner/gate 字段、task evidence/gate/readiness 字段和 task readiness 相关字段，用于提示先修首个可修失败点、合并重复日志刷屏、保留全部证据行，并把任务交给更具体的主责/协作角色，同时把本地修复证据与人工复核就绪状态写到任务行；`BUILD FAILED` 这类摘要行不会被冒充为完整根因。它不运行 DevEco/Hvigor、不定位完整根因、不生成 HAP/HAR/HSP、不签名、不创建外部工单、不分配真实账号、不提交应用。

`materials --format deveco-build-log-owner-workload-jsonl|deveco-build-log-owner-workload-csv` 会把 `devecoBuildLogOwnerWorkload[]` 单独导出成一行一个 owner lane 负载桶的本地排期表。它按已有 build-log 修复任务的 `ownerLane` 和 `primaryOwnerRole` 汇总任务数、P0/P1 数、首个失败数、阻塞数、聚合任务数、重复 issue 数、sourceIssueTypes 和 taskIds，方便构建负责人、发布负责人、模块负责人或 QA 先看谁背了多少修复负载。导出行使用 `schemaVersion = "deveco-build-log-owner-workload.v1"`。它只汇总本地任务，不运行 DevEco/Hvigor、不创建外部工单、不分配真实账号、不改变 finding、不提交应用。

`materials --build-log-task-owners-template --out deveco-build-log-task-owners-template.json` 会从当前 `devecoBuildLogTasks[]` 生成可编辑本地负责人模板，并写入当前项目的 `projectPath`。模板中的 `TODO_OWNER` / `TODO_TEAM` 只是占位，不会被算作真实认领。`materials --build-log-task-owners <owners.json>` 只接受 `schemaVersion = "deveco-build-log-task-owners.v1"` 且 `projectPath` 匹配当前项目的本地元数据文件，会把 owner/team/status/priority/notes 合并到 `devecoBuildLogTasks[]`、Markdown 和 DevEco/Hvigor build-log task JSONL/CSV；读取时会 trim/规范化 `projectPath`、`tasks` key 里的 taskId 和字符串字段，缺失、空白、非字符串或错项目 `projectPath` 会返回稳定 `invalid_config`，空白 taskId 或 trim 后重复 taskId 会返回稳定 `invalid_config`，空白 owner/team 会被视为缺失。`--fail-on-build-log-task-owner-gaps` 会在缺 owners 文件、未分配、缺真实 owner/team、`TODO_*` 占位或 stale taskId 映射时返回退出码 2，并输出 `devecoBuildLogTaskOwnerReadinessItems[]` 和 `devecoBuildLogTaskOwnerGate`；gate 同步暴露 `unassignedTaskIds[]`、`placeholderTaskIds[]`、`staleTaskIds[]` 和 `failedTaskIds[]`，让 CI 或交接脚本不用解析 owner readiness JSONL 就能定位具体缺口 task。它只做本地 build-log 修复派工门禁，不创建外部账号、不写回仓库、不运行 DevEco/Hvigor、不自动分配真实用户。

`materials --format deveco-build-log-task-owner-readiness-jsonl|deveco-build-log-task-owner-readiness-csv` 会把 `devecoBuildLogTaskOwnerReadinessItems[]` 单独导出成一行一个负责人缺口的任务表，包含 missing owners 文件、未分配 task、模板占位和 stale owner 映射。每条缺口都有稳定 `handoffId = deveco-build-log-owner-readiness:<type>:<taskId>`，方便表格或本地脚本重复导入时去重。它和 build-log task 行表分开：task 行表是一行一个当前 task，owner readiness 导出是一行一个待处理负责人缺口，因此能完整保留 stale owner mapping 这类没有当前 task 行的问题。

`materials --build-log-task-evidence-template --out deveco-build-log-task-evidence-template.json` 会从当前 `devecoBuildLogTasks[]` 生成可编辑本地修复证据模板，并写入当前项目的 `projectPath`。模板中的 `TODO_REVIEWER` / `TODO_EVIDENCE_REF` 只是占位，不会被算作已关闭修复任务。`materials --build-log-task-evidence <evidence.json>` 只接受 `schemaVersion = "deveco-build-log-task-evidence.v1"` 且 `projectPath` 匹配当前项目的本地元数据文件，会把 status/result/reviewer/evidenceRefs/notes 合并到 `devecoBuildLogTasks[]`、Markdown 和 DevEco/Hvigor build-log task JSONL/CSV；非占位 `evidenceRefs[]` 必须是当前项目内的相对本地引用，URL、绝对路径或 `../` 越出项目的引用会返回稳定 `invalid_config`。只有 `status = done`、`result = passed` 且 reviewer/evidenceRefs 不再是 TODO 占位时，任务才算本地修复证据闭环。`--fail-on-build-log-task-evidence-gaps` 会在缺 evidence 文件、缺 task 记录、空白 reviewer、open/blocked/failed、placeholder 或 stale taskId 映射时返回退出码 2，并输出 `devecoBuildLogTaskEvidenceReadinessItems[]` 和 `devecoBuildLogTaskEvidenceGate`；gate 同步暴露 `openTaskIds[]`、`missingTaskEvidenceIds[]`、`placeholderTaskIds[]`、`blockedTaskIds[]`、`staleTaskIds[]` 和 `failedTaskIds[]`，让本地脚本直接显示哪些 build-log 修复任务缺证据、仍是占位、被阻塞或已过期。它只做本地修复证据门禁，不运行 DevEco/Hvigor、不检查 evidenceRefs 文件真实存在、不伪造验收、不写回仓库、不自动上架。

`materials --format deveco-build-log-task-evidence-readiness-jsonl|deveco-build-log-task-evidence-readiness-csv` 会把 `devecoBuildLogTaskEvidenceReadinessItems[]` 单独导出成一行一个修复证据缺口的任务表，包含 missing evidence 文件、缺 task 记录、模板占位、open/blocked/failed task 和 stale evidence 映射。每条缺口都有稳定 `handoffId = deveco-build-log-evidence-readiness:<type>:<taskId>`，方便表格或本地脚本重复导入时去重。它和 build-log task 行表分开：task 行表是一行一个当前 task，evidence readiness 导出是一行一个待处理证据缺口，因此能完整保留 stale evidence mapping 这类没有当前 task 行的问题。

`materials --format deveco-build-log-task-readiness-jsonl|deveco-build-log-task-readiness-csv` 会把当前 `devecoBuildLogTasks[]` 导出成一行一个 build-log 修复任务的状态板，同时合并 build-log task owner 与 task evidence 元数据，输出 `readinessState`、`readyForRepairReview`、`blockingReasons`、`triageDependencyReady`、`triageDependencyGap`、`triageDependencyReadinessState`、owner/evidence 下一步动作和本地边界。它回答“这条构建日志修复任务现在是否可进入人工修复复核”，不是缺口级表；如果当前任务 owner/evidence 都已就绪但 `blockedByTaskId` 指向的首个可修失败任务仍未 ready，当前任务会进入 `triage_dependency_gap` 并输出 `blocked_by_unready_task:<taskId>`，避免把可能级联任务提前标成可复核。stale owner/evidence 映射仍由 owner/evidence readiness 缺口表保留。

`materials --fail-on-build-log-task-readiness-gaps` 会启用 `devecoBuildLogTaskReadinessGate`：只有当前每条 DevEco/Hvigor build-log repair task 都有真实 owner/team、owner 未 blocked、真实 reviewer/evidenceRefs、`status = done`、`result = passed`、evidence 未 blocked，并且 `blockedByTaskId` 指向的前置任务也已 ready 时才返回 0；缺 owner/evidence 文件、partial 元数据、blocked task 或前置任务未就绪都返回退出码 2。gate 会输出 `readyTaskIds`、`blockedTaskIds`、`ownerGapTaskIds`、`evidenceGapTaskIds`、`ownerAndEvidenceGapTaskIds`、`triageDependencyGapTaskIds` 和 `triageDependencyBlockerTaskIds`，让 CI 或交接脚本直接显示“哪些任务可复核、哪些任务缺 owner/evidence、哪些下游任务被卡住、先修哪个前置任务”。它只是本地人工修复复核门禁，不运行 DevEco/Hvigor、不生成构建产物、不检查 evidenceRefs 文件真实存在、不签名、不写回仓库、不自动上架。

`materials --format android-validation-tasks-jsonl|android-validation-tasks-csv` 会把 `androidValidationTasks[]` 单独导出成一行一个 Android/ArkTS 闭环验证任务的本地交接表，覆盖 IAP、账号/OAuth、Deep Link、WebView/ArkWeb、地图 SDK/MapView、定位、分享/Intent、通知/推送、后台任务、存储/文件、媒体选择、设备能力和安全认证缺口。它保留 sourceLanguage、required/present signals、触发证据、负责人角色、下一步、验收口径、测试矩阵和 offline/no-auth/no-writeback 边界；不创建外部工单、不分配真实负责人、不写回仓库、不运行 Gradle/DevEco。

`materials --json` 会把统计/埋点、崩溃诊断和广告 SDK 的本地运行时证据进一步整理到 `sdkOperationalChecklist[].runtimeValidationReview`。默认 Android 样例中 Firebase Analytics、Firebase Crashlytics 和 Google Mobile Ads / AdMob 需要分别具备事件/异常/广告初始化加载证据，以及采集开关、崩溃上传开关或已经调用 `MobileAds.setRequestConfiguration(...)` 的广告请求配置应用证据；同时会暴露 `setConsent`、Crashlytics 未发送报告控制和广告隐私配置等用户控制信号，方便负责人复核同意态、撤回、无数据/无广告降级和披露材料。缺少最低闭环信号时，`summary.sdkRuntimeValidationIssueCount` 会增加，并生成 `category = "sdk_runtime"` 的 Android validation task。它只做静态本地源码审查，不执行 SDK、不发送统计/崩溃/广告数据、不读取设备或广告标识、不判断隐私合规通过。

`materials --task-owners-template --out android-validation-task-owners-template.json` 会从当前 `androidValidationTasks[]` 生成可编辑本地负责人模板，并写入当前项目的 `projectPath`。模板中的 `TODO_OWNER` / `TODO_TEAM` 只是占位，不会被算作真实认领。`materials --task-owners <owners.json>` 只接受 `schemaVersion = "android-validation-task-owners.v1"` 且 `projectPath` 匹配当前项目的本地元数据文件，会把 owner/team/status/priority/notes 合并到 `androidValidationTasks[]`、Markdown 和 Android validation task JSONL/CSV；读取时会 trim/规范化 `projectPath`、`tasks` key 里的 taskId 和字符串字段，缺失、空白、非字符串或错项目 `projectPath` 会返回稳定 `invalid_config`，空白 taskId 或 trim 后重复 taskId 会返回稳定 `invalid_config`，空白 owner/team 会被视为缺失。`--fail-on-task-owner-gaps` 会在缺 owner 文件、未分配、缺真实 owner/team、`TODO_*` 占位或 stale taskId 映射时返回退出码 2，并输出 `androidValidationTaskOwnerReadinessItems[]` 和 `androidValidationTaskOwnerGate`；gate 同步暴露 `unassignedTaskIds[]`、`placeholderTaskIds[]`、`staleTaskIds[]` 和 `failedTaskIds[]`，让本地发布前脚本直接定位缺 owner/team、模板占位或过期映射的验证任务。它只做本地派工门禁，不创建外部账号、不写回仓库、不自动分配真实用户。

`materials --format android-validation-task-owner-readiness-jsonl|android-validation-task-owner-readiness-csv` 会把 `androidValidationTaskOwnerReadinessItems[]` 单独导出成一行一个负责人缺口的任务表，包含 missing owners 文件、未分配 task、模板占位和 stale owner 映射。每条缺口都有稳定 `handoffId = android-validation-owner-readiness:<type>:<taskId>`，方便表格或本地脚本重复导入时去重。它和 Android task 行表分开：task 行表是一行一个当前 task，owner readiness 导出是一行一个待处理负责人缺口，因此能完整保留 stale owner mapping 这类没有当前 task 行的问题。

`materials --task-evidence-template --out android-validation-task-evidence-template.json` 会从当前 `androidValidationTasks[]` 生成可编辑本地验收证据模板，并写入当前项目的 `projectPath`。模板中的 `TODO_REVIEWER` / `TODO_EVIDENCE_REF` 只是占位，不会被算作已关闭任务。`materials --task-evidence <evidence.json>` 只接受 `schemaVersion = "android-validation-task-evidence.v1"` 且 `projectPath` 匹配当前项目的本地元数据文件，会把 status/result/reviewer/evidenceRefs/notes 合并到 `androidValidationTasks[]`、Markdown 和 Android validation task JSONL/CSV；读取时会 trim/规范化 `projectPath`、`tasks` key 里的 taskId 和字符串字段，缺失、空白、非字符串或错项目 `projectPath` 会返回稳定 `invalid_config`，空白 taskId 或 trim 后重复 taskId 会返回稳定 `invalid_config`，非占位 `evidenceRefs[]` 必须是当前项目内的相对本地引用，URL、绝对路径或 `../` 越出项目的引用会返回稳定 `invalid_config`，空白 reviewer 会被视为缺失。只有 `status = done`、`result = passed` 且 reviewer/evidenceRefs 不再是 TODO 占位时，任务才算 closure ready。`--fail-on-task-evidence-gaps` 会在缺 evidence 文件、缺 task 记录、空白 reviewer、open/blocked/failed、placeholder 或 stale taskId 映射时返回退出码 2，并输出 `androidValidationTaskEvidenceReadinessItems[]` 和 `androidValidationTaskEvidenceGate`；gate 同步暴露 `openTaskIds[]`、`missingTaskEvidenceIds[]`、`placeholderTaskIds[]`、`blockedTaskIds[]`、`staleTaskIds[]` 和 `failedTaskIds[]`，让本地 QA 或发布前脚本直接定位缺证据、占位、blocked/open/failed 或过期映射的验证任务。它只做本地 QA/迁移证据门禁，不运行真机测试、不检查 evidenceRefs 文件真实存在、不伪造验收、不写回仓库、不自动上架。

`materials --format android-validation-task-evidence-readiness-jsonl|android-validation-task-evidence-readiness-csv` 会把 `androidValidationTaskEvidenceReadinessItems[]` 单独导出成一行一个验收证据缺口的任务表，包含 missing evidence 文件、缺 task 记录、模板占位、open/blocked/failed task 和 stale evidence 映射。每条缺口都有稳定 `handoffId = android-validation-evidence-readiness:<type>:<taskId>`，方便表格或本地脚本重复导入时去重。它和 Android task 行表分开：task 行表是一行一个当前 task，evidence readiness 导出是一行一个待处理证据缺口，因此能完整保留 stale evidence mapping 这类没有当前 task 行的问题。

`materials --format android-validation-task-readiness-jsonl|android-validation-task-readiness-csv` 会把当前 `androidValidationTasks[]` 导出成一行一个 task 的状态板，同时合并 task owner 与 task evidence 元数据，输出 `readinessState`、`readyForReleaseReview`、`blockingReasons`、owner/evidence 下一步动作和本地边界。它回答“这条验证任务现在是否可进入人工发布前复核”，不是缺口级表；stale owner/evidence 映射仍由 owner/evidence readiness 缺口表保留。

`materials --fail-on-task-readiness-gaps` 会启用 `androidValidationTaskReadinessGate`：只有当前每条 Android validation task 都有真实 owner/team、owner 未 blocked、真实 reviewer/evidenceRefs、`status = done`、`result = passed` 且 evidence 未 blocked 时才返回 0；缺 owner/evidence 文件、partial 元数据或 blocked task 都返回退出码 2。gate 会输出 `readyTaskIds`、`blockedTaskIds`、`ownerGapTaskIds`、`evidenceGapTaskIds` 和 `ownerAndEvidenceGapTaskIds`，让 CI 或本地发布前复核脚本无需解析 JSONL 状态板即可显示哪些任务可复核、哪些任务缺 owner/evidence、哪些任务被 blocked。它只是本地发布前人工复核门禁，不运行真机测试、不伪造验收、不写回仓库、不自动上架。

`materials --bundle-out <dir>` 会一次性写出 `harmonyos-materials.json`、`harmonyos-materials.md`、Flutter migration task JSONL/CSV、Flutter channel contract JSONL/CSV、Flutter API surface review readiness JSONL/CSV、Flutter task owner readiness JSONL/CSV、Flutter task evidence readiness JSONL/CSV、Flutter task readiness JSONL/CSV、ArkTS permission gap JSONL/CSV、ArkTS permission gap owner readiness JSONL/CSV、ArkTS permission gap evidence readiness JSONL/CSV、RN migration task JSONL/CSV、RN task owner readiness JSONL/CSV、DevEco/Hvigor build-log task JSONL/CSV、DevEco/Hvigor build-log owner workload JSONL/CSV、DevEco/Hvigor build-log task owner readiness JSONL/CSV、DevEco/Hvigor build-log task evidence readiness JSONL/CSV、DevEco/Hvigor build-log task readiness JSONL/CSV、Android validation task JSONL/CSV、Android validation task readiness JSONL/CSV、Android validation task owner readiness JSONL/CSV、Android validation task evidence readiness JSONL/CSV 和 `materials-bundle-manifest.json`。默认只写入不存在或空目录；如果目录里已有本工具生成的同名 bundle 文件，必须显式加 `--force` 才会覆盖；如果目录里有无关文件或子目录，即使加 `--force` 也会拒绝，避免交付包混入旧材料。manifest 使用 `materials-bundle.v1`，列出文件清单、关键材料计数、ArkTS 权限映射缺口计数、ArkTS permission gap owner/evidence readiness 缺口与 `gates.arktsPermissionGapOwner` / `gates.arktsPermissionGapEvidence`、Flutter 迁移任务计数、Flutter channel contract ready/gap 计数、Flutter API surface ready/gap、review hint 计数、API surface review closure 缺口与 `gates.flutterApiSurfaceReview`、Flutter task owner/evidence/readiness 缺口与 gate 摘要、`gates.flutterTaskOwner`、`gates.flutterTaskEvidence`、`gates.flutterTaskReadiness`、SDK 运行时闭环 ready/issue 计数、RN 任务计数、RN task owner readiness 缺口计数、`gates.reactNativeTaskOwner`、DevEco/Hvigor 构建日志任务计数、DevEco/Hvigor 构建日志 owner workload 计数、DevEco/Hvigor build-log owner/evidence/readiness gate 和 readiness 缺口计数、Android validation task 计数、task readiness 计数、owner/evidence readiness 缺口计数、`gates.devecoBuildLogTaskOwner`、`gates.devecoBuildLogTaskEvidence`、`gates.devecoBuildLogTaskReadiness`、`gates.androidValidationTaskOwner`、`gates.androidValidationTaskEvidence`、`gates.androidValidationTaskReadiness`、owner/evidence/readiness gate 的缺口 ID 数组和本地边界，方便把同一目录交给迁移负责人、QA 或本地脚本；它不上传、不创建工单、不分配真实负责人、不执行构建、不提交应用、不删除无关文件。

## 当前能力

能识别：

- `oh-package.json5`
- `build-profile.json5`
- `module.json5`
- `AppScope/app.json5`
- `hvigorfile.ts`
- `package.json`
- `pubspec.yaml`
- Flutter `MethodChannel` / `EventChannel` / `BasicMessageChannel` / PlatformView 用法
- Flutter Dart channel API 调用面与 OHOS handler 证据
- Flutter `ohos/` ArkTS/ETS 插件实现证据和注册语义信号
- Flutter/channel/target-device 命名本地材料中的目标真机复核证据
- `.js` / `.jsx` / `.ts` / `.tsx` / Android/iOS React Native 桥接和原生模块源码
- `.ets` / `.ts` / `.js` 中的 `@ohos.*`、`@kit.*` import 和 ArkTS API 使用
- `oh-package-lock.json5`
- `package-lock.json`
- `pnpm-lock.yaml`
- `yarn.lock`
- `pubspec.lock`
- `gradle.lockfile`
- `manifest.json`
- `AndroidManifest.xml`
- `build.gradle` / `build.gradle.kts`
- `settings.gradle` / `settings.gradle.kts`
- 权限声明
- `requestPermissions.usedScene`
- 三方依赖
- WebView
- IAP/订阅
- 推送
- 地图 SDK/MapView
- 地图定位
- 文件访问
- 相册/相机
- 后台任务
- 蓝牙/BLE/NFC/扫码
- 生物认证/Keystore/加密存储
- 鸿蒙配置缺失
- AppScope 应用级字段缺失/非法
- build-profile 产品、模块和签名配置不一致
- DevEco/Hvigor 模块目录拓扑异常
- DevEco/Hvigor 构建日志失败信号，包括 ArkTS/TypeScript/JavaScript 编译或语法失败、HAP/HAR/HSP 产物打包或输出失败
- 隐私政策/个人信息保护材料线索
- module.json5 入口 Ability 一致性
- module.json5 入口 Ability 和 profile 页面文件存在性
- 隐私材料内容覆盖不足
- 第三方 SDK 具名披露缺口
- 第三方 SDK 披露用途/数据主题缺口
- 第三方 SDK 披露用途/数据主题未绑定到 SDK 项
- 第三方 SDK 披露表格结构证据
- 第三方 SDK 披露表格关键列缺口
- 第三方 SDK 披露表格关键单元格缺口
- 第三方 SDK 披露表格重复冲突
- 第三方 SDK 披露表格与工程依赖互证缺口
- 配置资源引用缺失
- 外置第三方 SDK 风险矩阵
- Android 统计/埋点、崩溃诊断、广告变现 SDK 风险矩阵，用于识别 Firebase Analytics、Firebase Crashlytics、Google Mobile Ads / AdMob、广告标识和第三方 SDK 披露主题
- SDK 运营/诊断/广告交接清单，用于把统计、崩溃诊断和广告 SDK 转成负责人、检查项、验收口径、本地源码运行时信号和本地边界
- 依赖版本声明可复现性风险
- 依赖锁文件覆盖风险
- 依赖锁文件内容一致性风险
- DevEco/HarmonyOS JSON5-like 配置解析稳健性，覆盖注释、单引号、尾逗号、裸 key，并保留字符串里的注释符、逗号、括号和引号
- React Native 原生模块/桥接迁移风险
- ArkTS API/import 敏感能力风险，包括 WebView/ArkWeb、定位、相机/相册、录音/麦克风、网络请求、蓝牙/BLE/NFC/扫码、文件、推送、支付/IAP 和账号登录
- ArkTS WebView/ArkWeb 本地闭环证据缺口，用于把 `@ohos.web.webview`、`WebviewController` 和 `Web(...)` 等源码入口转成导航 allowlist、JSBridge 校验、上传下载、cookie/session、安全策略和异常恢复复核任务
- ArkTS 文件/媒体访问本地闭环证据缺口，用于把 `@ohos.file.fs`、`@ohos.file.photoAccessHelper`、`photoAccessHelper.getPhotoAccessHelper(...)` 和 `fs.openSync(...)` 等源码入口转成沙箱读写、Picker/媒体选择、MIME/大小校验、取消/权限拒绝/空间不足/失败恢复和目标真机复核任务
- ArkTS 相机/相册/媒体选择本地闭环证据缺口，用于把 `@ohos.multimedia.camera`、`@ohos.file.photoAccessHelper`、`camera.getCameraManager(...)` 和 `photoAccessHelper.getPhotoAccessHelper(...)` 等源码入口转成 Picker 结果处理、拍摄输出、相机会话生命周期、媒体 URI、EXIF/隐私、MIME/大小校验、取消/错误恢复和目标真机复核任务
- ArkTS 音频/麦克风本地闭环证据缺口，用于把 `@ohos.multimedia.audio`、`audio.getAudioManager(...)`、`AudioCapturer` 和 `AVRecorder` 等源码入口转成 MICROPHONE 授权/拒绝、录音开始/停止、资源释放、BusinessError/中断恢复、格式/时长/大小治理、录音提示/隐私材料和目标真机复核任务
- ArkTS 网络请求本地闭环证据缺口，用于把 `@ohos.net.http`、`http.createHttp(...)` 和 `httpRequest.request(...)` 等源码入口转成响应码/结果解析、BusinessError/断网/超时恢复、重试幂等、destroy/cancel 资源释放、HTTPS/域名/header 治理、上传下载限制和弱网真机矩阵复核任务
- ArkTS 蓝牙/BLE/NFC/扫码设备能力本地闭环证据缺口，用于把 `@ohos.bluetooth.*`、`@ohos.nfc.*`、`@kit.ScanKit`、`ble.startBLEScan(...)`、`ble.createGattClientDevice(...)`、`nfc.getNfcTagInfo(...)` 和 `scanBarcode(...)` 等源码入口转成权限状态、硬件不可用降级、BLE 扫描/GATT、NFC Tag 错误恢复、扫码结果/失败/取消和目标真机/外设矩阵复核任务
- ArkTS IAP/Purchase Kit 本地闭环证据缺口，用于把 `@kit.IAPKit`、`iap.createPurchase(...)` 等源码入口转成购买结果处理、确认/消耗/finish、purchaseToken/orderId 服务端校验、权益发放、恢复购买、退款/订阅治理和 IAP 沙盒/目标真机矩阵复核任务
- ArkTS 账号登录 API 交接清单和闭环证据缺口，把 `@kit.AccountKit` / 账号登录 ArkTS 调用转成账号登录/OAuth materials 行，并在缺少 token/session、服务端校验、退出或撤销授权证据时进入账号 `validationReview`
- ArkTS 定位 API 闭环证据缺口，用于把 `@ohos.geoLocationManager`、`geoLocationManager.getCurrentLocation(...)`、`getLastLocation(...)` 和 `locationChange` 等源码入口转成权限授权/拒绝、精确/模糊定位降级、定位服务不可用兜底、结果/错误处理、订阅清理、频率耗电治理和目标真机矩阵复核任务
- ArkTS API 与权限声明候选映射缺口，包括定位、相机、相册、录音/麦克风和网络/http `ohos.permission.INTERNET` 候选权限，并可导出 `arkts-permission-gaps-jsonl|arkts-permission-gaps-csv` 本地交接表
- 敏感权限元数据缺失
- 权限 `usedScene.abilities` 引用不存在 Ability 的上架/真机路径错配
- 权限 `usedScene.when` 非 `inuse` / `always` 的上架材料错配
- 第三方支付/IAP 依赖风险
- Android Google Play Billing / BillingClient IAP 依赖风险
- Android 账号登录/OAuth SDK 迁移风险，用于拆解 Google Sign-In、Credential Manager、Huawei Account Kit、Firebase Auth、Facebook Login、OAuth 回调、token/session 和隐私披露
- Android 账号登录/OAuth 本地闭环证据缺口，用于复核 ID token/auth code/access token、服务端校验、session、退出登录和撤销授权
- Android Manifest 权限、组件入口和 Gradle 依赖
- Android 原生迁移源风险，且不会把 Android 权限误报成鸿蒙 usedScene 元数据缺失
- Android exported 或 intent-filter 组件入口迁移风险，用于拆解 Activity、Service、Receiver、Provider 到鸿蒙侧替代方案
- Android 深链/App Links 迁移风险，用于拆解 ACTION_VIEW/BROWSABLE、scheme、host、path、autoVerify、外部唤起、登录/OAuth 回跳、支付回跳和营销链接
- Android 深链/App Links 本地回调闭环证据缺口，用于复核 Intent URI 接收、URI 参数解析、路由分发、scheme/host allowlist、OAuth/支付回调、错误回退和域名验证记录
- WebView/ArkWeb/JSBridge/文件上传下载迁移风险，用于拆解 `android.webkit.WebView`、ArkTS Web/ArkWeb、JavaScript enablement、JSBridge、导航、文件上传、下载、DOM storage、mixed content、third-party cookies 和 file access 设置
- WebView/ArkWeb/JSBridge 本地闭环证据缺口，用于复核导航白名单、JSBridge 入参边界、文件选择回调、下载处理、cookie/session、安全硬化和错误恢复
- Android 地图 SDK/MapView 迁移风险，用于拆解 Google Maps SDK、Huawei Map Kit、AMap、MapView、GoogleMap、Marker/Overlay、Camera/Viewport、地图 UI、API key、地图服务可用性和目标真机地图矩阵
- Android 地图 SDK/MapView 本地闭环证据缺口，用于复核生命周期转发、地图异步加载完成/失败兜底、Marker/Overlay、Camera/Viewport、弱网/离线、无地图服务设备和地图矩阵证据
- Android 定位迁移风险，用于拆解精确/粗略/后台定位权限、前台定位服务、Fused Location、LocationManager、连续定位、高精度定位、地理围栏、耗电和无 GMS 设备替代
- Android 定位本地闭环证据缺口，用于复核权限拒绝、粗略/精确降级、provider/GMS 降级、定位结果/错误回调、停止订阅、地理围栏事件、频率耗电治理和真机定位矩阵
- Android 相机/相册/媒体选择迁移风险，用于拆解 Camera/READ_MEDIA 权限、Photo Picker、ActivityResult、系统相机 Intent、CameraX、MediaStore、EXIF、媒体 URI、取消/拒绝和真机兼容
- Android 后台任务调度迁移风险与闭环证据复核，用于拆解 WorkManager、AlarmManager、JobScheduler、前台服务、开机重建、精确闹钟、唤醒锁、电池优化豁免、任务约束、重试/幂等、权限拒绝、生命周期、省电治理和目标真机矩阵验证
- Android 蓝牙/BLE/NFC/扫码设备能力迁移风险，用于拆解附近设备权限、硬件 feature、BLE 扫描/GATT、经典蓝牙连接、NFC Tag、ML Kit/ZXing 扫码、外设联调和无硬件降级
- Android 蓝牙/BLE/NFC/扫码设备能力本地闭环证据缺口，用于复核权限拒绝、蓝牙关闭/无硬件降级、BLE 扫描失败、GATT 生命周期、NFC Tag 异常、扫码成功/失败/取消和外设/真机矩阵
- Android 生物认证/Keystore/加密存储迁移风险，用于拆解 BiometricPrompt、设备凭据回退、AndroidKeyStore、KeyGenParameterSpec、EncryptedSharedPreferences、Tink、密钥失效、token 存储和算法兼容
- Android 生物认证/Keystore/加密存储本地闭环证据缺口，用于复核认证成功/失败/取消回调、认证器能力降级、密钥生命周期、密钥失效恢复、安全存储读写/清理、加密测试向量和真机安全矩阵
- Android 分享/系统 Intent 迁移风险，用于拆解 ACTION_SEND、Sharesheet、EXTRA_STREAM、FileProvider、URI 授权、MIME 类型和鸿蒙侧分享/接收替代
- Android 分享/系统 Intent 本地闭环证据缺口，用于复核无接收端降级、分享取消/失败回调、接收 payload 解析、URI 授权生命周期、MIME/大小校验、多附件处理和真机分享矩阵
- Android Service、Receiver、Provider 后台/回调组件迁移风险，用于拆解后台任务、推送/支付回调和数据共享边界
- Android 通知/推送迁移风险，用于拆解 Manifest 通知权限、push/notification 组件、推送 SDK 替代、离线消息、点击跳转和真机验证
- ArkTS 通知/推送本地闭环证据缺口，用于把 `@ohos.notificationManager`、`notificationManager.requestEnableNotification()` 等源码入口转成通知授权、展示、点击、关闭通知降级和目标真机矩阵复核任务
- Android 存储/文件本地闭环证据缺口，用于复核 Content URI 读写、应用私有目录、MediaStore scoped 写入、URI 权限生命周期、Provider 授权处理、MIME/大小校验和错误恢复
- Android 相机/相册/媒体选择本地闭环证据缺口，用于复核 ActivityResult 回调、拍摄输出 URI、CameraX 生命周期、媒体 URI 处理、EXIF 隐私、MIME/大小校验和取消/错误恢复
- Android 通知/推送本地韧性闭环证据缺口，用于复核 push token 获取/上传、消息接收、通知渠道、通知展示、点击跳转、通知权限关闭降级、token 生命周期、重复消息幂等、离线/弱网重试、点击 payload 校验和真机通知/推送矩阵
- Android Provider 数据边界迁移风险，用于拆解 authorities、读写权限、URI 授权、path-permission 和鸿蒙侧存储/共享替代
- Android 存储/文件迁移风险，用于拆解外部存储/媒体权限、Provider URI 分享、文件类依赖、导入导出和鸿蒙侧沙箱/相册/分享替代

每条风险都包含证据文件、行号、命中规则、风险原因、修复建议、优先级和影响面。

输出格式：

- JSON：机器可读报告。
- Markdown：给开发者看的行动报告。
- SARIF：给 CI 和代码扫描平台消费。
- Action-plan：给团队排期用的 P0/P1/P2 修复清单。
- Profile：从真实文件自动生成项目画像，输出技术栈、迁移/上架决策面、证据、风险快照和下一步命令，不要求用户手填画像。
- Baseline：用历史 JSON 报告标记 new/existing/resolved，配合 `--fail-on` 只拦新增高风险。
- Compare：对比两份既有 scan JSON 报告，输出新增、仍存在和已解决风险，支持 Markdown 交接报告和新增风险 fail-on 门禁，不重新扫描项目。
- History：读取一个目录中的多份 scan JSON 报告，生成本地历史索引、连续版本差异和最新回归门禁，不需要账号、数据库或云端看板。
- Config：用团队配置禁用规则、覆盖严重级别、设置默认 fail-on。
- Init：一条命令生成团队配置模板和当前风险 baseline。
- CI Init：初始化 GitHub Actions 或 Gitee Go 工作流，先跑来源证据门禁，再把扫描接进团队合入门禁。
- Verify：本地检查来源证据门禁、config、baseline、CI 工作流、依赖锁文件 high 门禁和 baseline 新增风险，证明团队接入不是只生成文件。
- Manifest：安装包自报包边界、命令面、发布门禁、规则覆盖摘要和来源证据门禁，供 release smoke 和交接审计使用。
- Roadmap：安装包自报产品状态，基于随包 `data/product-roadmap.json` 输出 shipped/partial/planned 能力、发布门禁摘要、已知限制和下一里程碑；它不扫描项目、不联网、不执行测试，也不把 planned 能力伪装成已上线。
- Doctor：安装健康检查，输出 runtime、summary 和 checks，验证 CLI 入口、包元数据、包文件边界、发布门禁声明、CHANGELOG 顶部版本、运行必需路径、SDD 文档、规则库、来源注册表和来源覆盖门禁；工具离线运行，不需要账号或 token。
- Sources：独立审计来源注册表，查看来源被哪些规则或产品能力使用，用 `sources verify` 做离线质量检查，用 `sources coverage` 查看真实反馈来源、规则证据缺口和下一步调研任务；发布或 CI 中可加 `--fail-on-gaps` 把来源缺口变成失败门禁。
- Materials：从真实扫描事实生成权限说明模板、第三方 SDK 清单、SDK 具名披露与用途/数据主题检查、SDK 表格关键列/关键单元格/重复冲突/工程依赖互证缺口、SDK 本地源码运行时信号、SDK 运营/诊断/广告交接清单、依赖可复现性摘要、HarmonyOS 工程结构就绪性、DevEco/Hvigor 构建日志问题与修复交接任务、DevEco/Hvigor 构建日志任务 JSONL/CSV 本地导出、build-log owner/evidence/readiness 本地门禁和状态板、支付/IAP 检查清单、ArkTS IAP/Purchase Kit 闭环复核、账号登录/OAuth 迁移清单、ArkTS 账号登录 API 交接清单与闭环缺口复核、WebView/ArkWeb 迁移清单与 Android/ArkTS 闭环复核、通知/推送迁移清单与 Android/ArkTS 闭环复核、Android/ArkTS 定位迁移清单与闭环复核、ArkTS 音频/麦克风闭环复核、ArkTS 网络请求闭环复核、ArkTS 权限映射缺口 JSONL/CSV 交接表、Android 组件迁移清单、Android 深链/App Links 迁移清单与回调闭环复核、Android 地图 SDK/MapView 迁移清单与闭环复核、Android 分享/系统 Intent 迁移清单与闭环复核、Android Provider 数据边界清单、Android 后台任务调度迁移清单与调度/生命周期/真机矩阵闭环复核、Android 存储/文件迁移清单与 Android/ArkTS 文件/媒体读写闭环复核、Android/ArkTS 相机/相册/媒体选择迁移清单与拍摄选择闭环复核、Android/ArkTS 蓝牙/BLE/NFC/扫码设备能力迁移清单与设备/外设闭环复核、Android 生物认证/Keystore/加密存储迁移清单与认证/密钥闭环复核、React Native JS 方法/事件/组件、JS 到原生映射缺口、可认领迁移任务、RN 迁移任务 JSONL/CSV 本地导出、单项目 materials 交付包和原生导出方法迁移清单、ArkTS API 使用清单。

JSON 错误契约：

- 显式 `--json` 或 `--format json` 时，失败也输出稳定 JSON：`{ "ok": false, "error": { "code": "...", "message": "..." } }`。
- JSON 模式下 stderr 不混入人类日志，方便 CI 和 Codex 只读取 stdout。
- 错误码覆盖未知 flag/命令、缺少参数、未知规则、无效配置、无效项目路径和不支持的格式；错误消息会脱敏明显 token、Bearer、api key、authorization、password、secret 等值。
- CLI 对管道消费者提前关闭 stdout/stderr 做 broken pipe 安全处理；`EPIPE`、`ECONNRESET` 和 `ERR_STREAM_DESTROYED` 不会泄漏 Node.js 栈，适合 CI 短读取和脚本管道。

`0.127.0` 起，安装后 release smoke 还会实跑 `materials examples/harmonyos-arkts-permission-gap --format arkts-permission-gaps-jsonl|arkts-permission-gaps-csv --out ...`，确认打包后的 CLI 能写出 ArkTS 权限缺口交接行，并在摘要中报告写出状态、导出行数和麦克风缺口行数。

## SDD 文档

- `SPEC.md`：产品规格。
- `REQUIREMENTS.md`：需求与非需求。
- `ACCEPTANCE_CRITERIA.md`：验收标准。
- `ARCHITECTURE.md`：架构。
- `RULE_MODEL.md`：规则模型。
- `TEST_PLAN.md`：测试计划。
- `data/source-registry.json`：规则来源注册表。
- `data/product-roadmap.json`：产品状态元数据，供 `roadmap` 输出能力状态、已知限制和下一里程碑。
- `CHANGELOG.md`：发布变更记录。
- `RELEASE_CHECKLIST.md`：发布前门禁清单。

## 样例工程

- `examples/harmonyos-entry`
- `examples/harmonyos-entry-file-missing`
- `examples/harmonyos-incomplete`
- `examples/harmonyos-bad-config`
- `examples/harmonyos-deveco-bad`
- `examples/harmonyos-build-log`
- `examples/harmonyos-build-log-duplicates`
- `examples/harmonyos-version-risk`
- `examples/dependency-lockfile-missing`
- `examples/dependency-lockfile-covered`
- `examples/dependency-lockfile-stale`
- `examples/harmonyos-weak-privacy`
- `examples/harmonyos-arkts-api`
- `examples/harmonyos-arkts-permission-gap`
- `examples/flutter-hybrid`
- `examples/react-native-bridge`
- `examples/uniapp-risky`
- `examples/android-native`
- `examples/team-ci-config.json`

## 强判断

先做本地扫描器，再做规则库，再考虑 Web/API/SaaS。任何不能扫描真实项目目录的形态都不是第一版产品。

发布前必须通过 `npm pack --dry-run --json` 审查 tarball 内容，保证包里没有 `tmp-*`、测试报告、测试 baseline 或 `tests/`。

发布前可以运行 `npm run release:check` 作为自动化总门禁。它聚合语法检查、CLI 测试、来源注册表审计、来源覆盖门禁、pack dry-run 和安装后 release smoke；它不替代人工复核发布清单，也不代表已经 npm 发布。

发布前还必须运行 `npm run --silent release:smoke -- --json`。它会在系统临时目录打包、创建干净 consumer、安装刚生成的 tarball，并从安装后的 `harmonyos-radar` 二进制运行 `doctor`、`manifest`、`roadmap`、真实样例 `profile`、`sources verify`、真实样例 `scan`、报告 `compare`、本地 `history`、多项目 `portfolio`、带本地 owner 元数据的 `portfolio --owners`、portfolio owners schemaVersion/historiesDir 合同、projectId trim/blank/duplicate 合同、owner/team trim、missing/blank team gate、owner readiness `--fail-on-owner-gaps`、owner 交接缺口 `ownerReadinessItems[]`、`portfolio` 的 Markdown/JSONL/CSV、owner-workload JSONL/CSV、owner-readiness JSONL/CSV 和 `--bundle-out` 交付包落盘/重复写入拒绝/`--force` 安全覆盖/脏目录拒绝、真实样例 `materials`、Flutter Dart channel API surface、OHOS handler surface、Flutter migration task JSONL/CSV 导出、Flutter channel contract JSONL/CSV 导出、Flutter task owner 模板、owner gate、invalid_config 合同和 readiness JSONL/CSV 导出、DevEco/Hvigor 构建日志样例、`devecoBuildLogTasks[]`、DevEco build-log task JSONL/CSV 导出、build-log owner/evidence/readiness 模板、JSONL/CSV、缺失/partial/完整 gate 和 ready bundle manifest、Android 地图 SDK/MapView inventory、map validation issue 和 `map_sdk` validation task、ArkTS `geoLocationManager` 定位闭环 issue、`arkts.location_validation_evidence`、定位 materials 行和 `location` validation task 且不误触发 Android 定位 finding、ArkTS `camera.getCameraManager(...)` media picker 闭环 issue、`arkts.media_picker_validation_evidence`、media picker materials 行和 `media_picker` validation task 且不误触发 Android media finding、ArkTS `audio.getAudioManager(...)` 音频/麦克风闭环 issue、`arkts.audio_microphone_validation_evidence`、audio materials 行和 `audio_microphone` validation task、ArkTS `httpRequest.request(...)` 网络请求闭环 issue、`arkts.network_request_validation_evidence`、network materials 行和 `network_request` validation task、删除 `ohos.permission.INTERNET` 后的 ArkTS 网络权限映射缺口、ArkTS `iap.createPurchase(...)` IAP 闭环 issue、`arkts.iap_validation_evidence`、IAP materials 行和 `iap` validation task 且不误触发 Android BillingClient validation finding、RN task JSONL/CSV、Android validation task JSONL/CSV、Android validation task readiness JSONL/CSV 状态板、Android validation task readiness `--fail-on-task-readiness-gaps` 缺失/partial/完整门禁及状态桶 taskId、Android validation task owner/evidence 模板、placeholder gate、完整 gate、partial/stale 合并、owner readiness JSONL/CSV 缺口表、evidence readiness JSONL/CSV 缺口表、materials handoff bundle 落盘/重复写入拒绝/`--force` 安全覆盖/脏目录拒绝、`sources coverage --json --fail-on-gaps`、JSON 错误契约烟测、closed stdout 管道烟测、包文件边界、发布门禁声明、CHANGELOG 版本一致性和 SDD 文档非空检查。每个烟测子命令都有默认 180 秒超时；需要临时调整时可设置 `HARMONYOS_RADAR_RELEASE_SMOKE_COMMAND_TIMEOUT_MS`。

其中 ArkTS permission gap 路径必须覆盖 owner 和 evidence 双链路：模板生成、placeholder gate exit 2、ready gate exit 0、wrong schema/projectPath `invalid_config`、URL/绝对路径/越界 evidenceRefs `invalid_config`、partial/stale 合并、readiness JSONL/CSV、gap 行字段回填和 bundle manifest 中 `gates.arktsPermissionGapOwner` / `gates.arktsPermissionGapEvidence` 的 disabled/ok 状态。

发布前还必须更新 `CHANGELOG.md`，按 `RELEASE_CHECKLIST.md` 跑完语法检查、CLI 测试、来源注册表审计、pack dry-run、tarball 安装烟测和根目录副产物清理。

每条规则必须带来源。官方文档、开发者社区反馈、开源仓库 issue 和内置 SDK 风险矩阵会进入 `sourceRefs`/`sources`，并汇总成 `sourceSummary`，方便团队判断某个风险是官方约束、社区高频摩擦，还是工具内置经验。

## 许可证

[MIT + NO CLAUDE License (MITNC-1.0)](LICENSE)
