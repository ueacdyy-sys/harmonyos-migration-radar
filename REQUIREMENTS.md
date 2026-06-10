# REQUIREMENTS

## 功能需求

### FR-0 CLI 顶层自描述

工具必须支持安装后的帮助和版本查询，方便开发者、CI 和包管理器验证当前运行的 CLI 版本。

验收：

- `harmonyos-radar --help` 和 `harmonyos-radar -h` 返回 0，并输出 Usage、命令列表和示例。
- `harmonyos-radar --version` 和 `harmonyos-radar -V` 返回 0，并输出与 `package.json` 一致的版本号。
- `harmonyos-radar version --json` 返回 0，并输出 `name`、`bin` 和 `version`。
- CLI 版本号必须从 `package.json` 读取，不能在源码中另写一个容易漂移的常量。

### FR-0C 安装健康检查

工具必须支持安装后的 `doctor --json` 健康检查，证明当前 CLI 入口、运行文件、规则库、来源注册表和来源覆盖门禁都处于可用状态。

验收：

- `harmonyos-radar doctor --json` 返回 0，输出 `ok = true`。
- 输出包含 `runtime.node`、`runtime.cwd`、`runtime.packageRoot`、`runtime.offline = true` 和 `runtime.authRequired = false`。
- 输出包含 `summary.passed`、`summary.failed`、`summary.warnings`。
- 输出包含 `checks[]`，至少有 `cli.entrypoint`、`package.metadata`、`package.files_boundary`、`release.changelog_version`、`release.gates_defined`、`runtime.required_paths`、`sdd.documents`、`rules.available`、`sources.available` 和 `sources.coverage_gate`。
- `package.files_boundary` 必须检查 `package.json.files` 覆盖运行必需路径，并且没有直接声明 `tests/`、`research/`、`tmp-*`、`.tgz` 或工具生成报告产物。
- `runtime.required_paths` 必须检查随包发布的 `bin/`、`src/`、`data/`、`data/product-roadmap.json`、`examples/` 和 SDD/README/发布文档是否存在。
- `release.changelog_version` 必须检查 `CHANGELOG.md` 顶部版本与 `package.json.version` 一致。
- `release.gates_defined` 必须检查发布前必跑脚本和命令已在包元数据中声明，至少覆盖语法检查、测试、来源审计、来源覆盖门禁、pack dry-run、release smoke 和 `release:check` 聚合门禁。
- `sdd.documents` 必须检查随包发布的 SDD 文档存在且非空。
- 发布烟测必须从安装后的 CLI 执行 `doctor --json`，并校验 `ok`、`summary.failed = 0`、必需检查项、包边界、发布门禁、CHANGELOG/SDD 健康和离线/无鉴权状态。

### FR-0A 机器可读产品清单

工具必须支持安装后的 `manifest --json`，让发布烟测、交接方和后续自动化能直接读取 CLI 的包边界、命令面和证据门禁状态。

验收：

- `harmonyos-radar manifest --json` 返回 0，输出稳定 JSON。
- 输出包含 `packageName`、`bin`、`version`、`main`、`license` 和 `engines`。
- 输出包含 `commands[]`，覆盖 `doctor`、`manifest`、`roadmap`、`profile`、`compare`、`history`、`portfolio`、`init`、`verify`、`scan`、`materials`、`rules`、`sources`、`explain`。
- 输出包含 `packageBoundary.files[]`，来自 `package.json.files`，并列出必须包含的运行目录和必须排除的 `tests/`、`research/`、`tmp-*`、生成报告、SARIF、action-plan、materials 等产物。
- 输出包含 `releaseGates.required[]`，列出语法检查、测试、来源审计、来源覆盖门禁、pack dry-run、release smoke 和 `npm run release:check` 聚合门禁。
- 输出包含 `ruleCoverage.totalRules`、`ruleCoverage.bySeverity`、`ruleCoverage.byArea`、`ruleCoverage.byImpact` 和 `ruleCoverage.releaseReadiness`。
- `ruleCoverage.byArea` 必须覆盖 `migration`、`submission`、`commercial`、`testing`，每个 area 包含 `ruleCount`、`highOrCriticalRuleCount` 和 `ruleIds[]`。
- `ruleCoverage.byImpact` 必须覆盖 `migration`、`submission`、`deviceTesting`，每个 impact 包含 `ruleCount`、`highOrCriticalRuleCount` 和 `ruleIds[]`。
- `ruleCoverage.releaseReadiness` 必须暴露 high/critical 规则数量、官方来源覆盖规则数量、真实反馈覆盖规则数量和 strong decision grade 规则数量。
- 输出包含 `evidence.ruleCount`、`evidence.sourceCount`、`evidence.fieldFeedbackSourceCount`、`evidence.sourceCoverageGate.ok`、`failedChecks[]` 和 `researchTaskCount`。
- `manifest` 不扫描用户项目、不联网、不执行 `npm pack`，只读取随包发布的元数据、规则库和来源注册表。
- 发布烟测必须从安装后的 CLI 执行 `manifest --json`，并校验包名、版本、命令面、包边界、规则覆盖摘要和来源覆盖门禁。

### FR-0D 产品状态自审计

工具必须支持安装后的 `roadmap`，让交接方、发布前人工复核和产品决策可以直接读取当前能力边界。产品能力、限制和里程碑必须来自随包发布的 `data/product-roadmap.json`，不能只硬编码在 JS 里。`roadmap` 不扫描用户项目、不联网、不执行测试、不执行 `npm pack`、不执行 `release:check`，也不能伪称本次命令已经跑过 `npm test` 或 release smoke。

验收：

- `harmonyos-radar roadmap --json` 返回 0，输出稳定 JSON。
- 输出包含 `ok`、`packageName`、`version`、`generatedAt`、`offline = true` 和 `authRequired = false`。
- 输出包含 `productStatus.source = "data/product-roadmap.json"`、`productStatus.schemaVersion`、`productStatus.reviewedAt`、`productStatus.capabilityCount` 和 `productStatus.milestoneCount`。
- 输出包含 `releaseReadiness.status`、`releaseReadiness.gateSummary` 和 `releaseReadiness.gates[]`。
- `releaseReadiness.gates[]` 每项包含 `id`、`status = pass | fail | warn | planned`、`evidence[]` 和 `nextAction`。
- `releaseReadiness.gates[]` 必须覆盖包元数据、运行路径契约、manifest 命令面、doctor 健康契约、来源覆盖门禁、pack check 脚本、release smoke 脚本和 `release:check` 聚合门禁脚本。
- `capabilities[]` 每项包含 `id`、`title`、`status = shipped | partial | planned`、`evidence[]`、`limits[]` 和 `nextActions[]`。
- `capabilities[]` 必须至少覆盖发布打包、自动项目画像、真实项目扫描、报告对比、本地历史索引、materials、Flutter Platform Channel 清单、团队 CI 接入、来源证据门禁、SARIF/action-plan、DevEco 插件、Web/API/SaaS。
- 输出包含 `statusSummary`、`knownLimits[]` 和 `nextMilestones[]`，明确哪些能力已交付、哪些只是部分支持、哪些仍在计划中。
- `roadmap` 必须校验 `data/product-roadmap.json` 的 schemaVersion、capabilities、knownLimits 和 nextMilestones；缺少必需能力 ID 时返回失败门禁或测试失败，不能静默输出不完整状态。
- `roadmap --format markdown --out <file>` 可运行，Markdown 必须包含发布状态、能力状态、已知限制和下一里程碑。
- `manifest --json` 的 `commands[]` 必须包含 `roadmap`。
- 发布烟测必须从安装后的 CLI 执行 `roadmap --json`，并校验已交付能力、planned 能力、来源覆盖门禁和发布门禁摘要。

### FR-0E 扫描报告对比

工具必须支持 `compare <baseReport.json> <currentReport.json>`，直接对比两份既有 `scan --json` 报告，输出新增、仍存在和已解决风险。`compare` 不扫描项目目录、不联网、不执行构建，也不替代 `scan --baseline`；它用于版本间风险回归、CI 交接、迁移复盘和负责人排期。

验收：

- `harmonyos-radar compare <baseReport.json> <currentReport.json> --json` 返回 0，输出稳定 JSON。
- 输出包含 `ok`、`tool`、`version`、`generatedAt`、`baseReportPath`、`currentReportPath`、`summary`、`newFindings[]`、`existingFindings[]`、`resolvedFindings[]` 和 `gate`。
- `summary` 必须包含 `baseFindings`、`currentFindings`、`newFindings`、`existingFindings`、`resolvedFindings`、`maxNewSeverity`、`newBySeverity`、`resolvedBySeverity` 和 `projectChanged`。
- findings 对比必须优先使用稳定 `fingerprint`；旧报告缺 fingerprint 时，按 `ruleId + 主证据文件 + 行号 + 摘要` 归一化兜底。
- 每个输出 finding 至少包含 `fingerprint`、`ruleId`、`severity`、`title`、`evidence[]`、`remediation` 和 `sourceRefs[]`。
- `compare --format markdown --out <file>` 可运行，Markdown 必须包含对比摘要、门禁状态、新增风险、仍存在风险和已解决风险。
- `compare --fail-on high` 或 `compare --fail-on critical` 只基于新增风险判断；当新增风险达到阈值时返回退出码 2，并在 JSON 中输出 `ok = false`、`gate.ok = false` 和 `failedFindingCount`。
- 缺少 base/current 路径、无效 JSON、非扫描报告对象或缺少 `findings[]` 时，JSON 模式必须返回稳定错误，stderr 为空。
- `manifest --json` 的 `commands[]` 必须包含 `compare`。
- 发布烟测必须从安装后的 CLI 执行 `compare --json`，并校验报告差异、`--fail-on high` 门禁和 Markdown 落盘。

### FR-0F 本地历史索引

工具必须支持 `history <reportsDir>`，读取一个目录中的多份既有 `scan --json` 报告，按时间生成连续版本差异、趋势摘要和最新回归门禁。`history` 不扫描项目目录、不联网、不执行构建、不写数据库；它是本地历史索引，不是云端团队看板。

验收：

- `harmonyos-radar history <reportsDir> --json` 返回 0，输出稳定 JSON。
- 输出包含 `ok`、`tool`、`version`、`generatedAt`、`reportsDir`、`summary`、`reports[]`、`transitions[]` 和 `gate`。
- `summary` 必须包含 `reportCount`、`transitionCount`、`firstGeneratedAt`、`latestGeneratedAt`、`latestTotalFindings`、`latestMaxSeverity`、`totalNewFindings`、`totalResolvedFindings`、`latestNewFindings`、`latestResolvedFindings`、`latestMaxNewSeverity`、`regressionTransitions` 和 `projectPaths[]`。
- `reports[]` 每项包含 `reportPath`、`generatedAt`、`projectPath`、`totalFindings`、`maxSeverity` 和 `counts`。
- `transitions[]` 每项包含 `fromReportPath`、`toReportPath`、`fromGeneratedAt`、`toGeneratedAt`、`summary`、`newFindings[]` 和 `resolvedFindings[]`。
- `history --format markdown --out <file>` 可运行，Markdown 必须包含历史摘要、报告序列、连续变化和最新回归门禁。
- `history --fail-on high` 或 `history --fail-on critical` 只基于最新一次 transition 的新增风险判断；当最新新增风险达到阈值时返回退出码 2。
- 目录不存在、少于两份有效报告、无效 JSON、非扫描报告对象或缺少 `findings[]` 时，JSON 模式必须返回稳定错误，stderr 为空。
- `manifest --json` 的 `commands[]` 必须包含 `history`。
- 发布烟测必须从安装后的 CLI 执行 `history --json`，并校验报告序列、transition、`--fail-on high` 门禁和 Markdown 落盘。

### FR-0G 多项目历史聚合

工具必须支持 `portfolio <historiesDir>`，读取一个目录中的多份既有 `history --json` 输出文件，生成跨项目风险排行、最新回归门禁和重复新增规则摘要。`portfolio` 不扫描项目目录、不读取 scan 报告目录、不联网、不执行构建、不写数据库；它是本地多项目聚合，不是云端团队看板。工具还必须支持可选 `--owners <owners.json>`，且 owners 文件必须声明 `schemaVersion = "portfolio-owners.v1"` 并绑定当前 `historiesDir`，避免其他目录的负责人映射被错套到当前组合项目报告；通过合同校验后，工具 trim `projects` key 中的 projectId、本地负责人、团队、阶段、优先级和仓库元数据并合并到 portfolio 输出中，空白 projectId 或 trim 后重复 projectId 必须返回稳定 `invalid_config`，只有真实 owner 和真实 team 同时存在时才计入已分配，输出按真实 owner/未分配项目聚合的 `ownerWorkload[]`，暴露 owners 文件中已不匹配当前 histories 的 stale 项目 ID，暴露 `TODO_*` owner/team 占位、缺 team 和空白 owner/team 并防止其计入真实分配，输出可派工的 `ownerReadinessItems[]` 交接缺口，支持 `--fail-on-owner-gaps` 把 owner 缺口变成交接门禁，支持 `--owners-template` 从 histories 目录生成可编辑 owners 模板，支持 CSV/JSONL 项目级扁平导出、owner-workload CSV/JSONL 负载导出与 owner-readiness CSV/JSONL 交接缺口导出，并支持 `--bundle-out <dir>` 一次性写出本地组合项目交接包，但不得写回 owners 文件或改变 scan/history 报告合同。

验收：

- `harmonyos-radar portfolio <historiesDir> --json` 返回 0，输出稳定 JSON。
- 输出包含 `ok`、`tool`、`version`、`generatedAt`、`historiesDir`、可选 `ownersPath`、`summary`、`projects[]`、`worstProjects[]`、`regressionProjects[]`、`recurringRuleIds[]`、`ownerWorkload[]`、`ownerReadinessItems[]` 和 `gate`。
- 输出包含 `ownerGate`；未启用 `--fail-on-owner-gaps` 时 `ownerGate.enabled = false` 且 `ownerGate.ok = true`。
- `summary` 必须包含 `projectCount`、`historyReportCount`、`totalReports`、`totalTransitions`、`totalLatestFindings`、`totalLatestNewFindings`、`totalLatestResolvedFindings`、`highestLatestSeverity`、`highestLatestNewSeverity`、`regressionProjectCount`、`projectPaths[]` 和 `ownerCoverage`。
- `summary.ownerCoverage` 必须包含 `ownersPath`、`assignedProjectCount`、`unassignedProjectCount`、`unassignedProjectIds[]`、`placeholderProjectCount`、`placeholderProjectIds[]`、`staleProjectCount`、`staleProjectIds[]`、`byStatus` 和 `byPriority`。
- `projects[]` 每项包含 `id`、`historyReportPath`、`reportsDir`、`projectPaths[]`、`reportCount`、`transitionCount`、`latestGeneratedAt`、`latestTotalFindings`、`latestMaxSeverity`、`latestNewFindings`、`latestResolvedFindings`、`latestMaxNewSeverity`、`regressionTransitions` 和 `topNewRuleIds[]`。
- 当提供 `--owners` 时，`projects[]`、`worstProjects[]` 和 `regressionProjects[]` 每项包含 `ownership.matched`、`assignmentReady`、`placeholder`、`placeholderFields[]`、`owner`、`team`、`status`、`priority`、`repo` 和 `notes`。
- 当提供 `--owners` 时，`ownerWorkload[]` 必须按真实负责人和未分配项目聚合 `ownerKey`、`matched`、`owner`、`teams[]`、`byStatus`、`byPriority`、`projectCount`、`regressionProjectCount`、`latestTotalFindings`、`latestNewFindings`、`highestLatestSeverity`、`highestLatestNewSeverity` 和 `projectIds[]`；未提供 owners 时该数组为空；`TODO_*`、缺 team、空白 owner/team 或其他 `assignmentReady = false` 项目必须进入 `unassigned` workload。
- 当提供 `--owners` 或启用 `--fail-on-owner-gaps` 时，`ownerReadinessItems[]` 必须输出缺 owners 文件、未分配项目、placeholder owner/team 和 stale owner key 的可派工条目；每项包含 `recordType`、稳定 `handoffId = owner-readiness:<type>:<projectId>`、`type`、`projectId`、风险摘要、`suggestedPriority`、owner 映射状态、`reason` 和 `action`。未进入 owner 工作流时该数组为空。
- `owners.json` 必须是 JSON 对象，声明 `schemaVersion = "portfolio-owners.v1"`，声明匹配当前 `portfolio <historiesDir>` 的 `historiesDir`，并包含 `projects` 对象；缺失或错误 schemaVersion，以及缺失、空白、非字符串或错目录 `historiesDir` 必须返回稳定 `invalid_config`；带前后空白但匹配当前 histories 目录的 `historiesDir` 必须被 trim/规范化后接受；`projects` key 必须先 trim 后匹配 `projects[].id`，空白 projectId 或 trim 后重复 projectId 必须返回稳定 `invalid_config`；值字段均为可选字符串；字段若出现但为 `null`、数字、布尔值、数组或对象，必须视为非法类型；读取时必须 trim 字符串字段，纯空白 owner/team 视为缺失；`status` 只允许 `active | blocked | watch | done | unknown`，`priority` 只允许 `P0 | P1 | P2 | P3 | unknown`。
- `portfolio --owners-template --json` 可运行，输出 `schemaVersion = "portfolio-owners.v1"`、`generatedAt`、`historiesDir`、`projectCount` 和按 history 文件 ID 填好的 `projects`；每个项目必须包含可编辑的 owner/team/status/priority/repo/notes 字段。
- `portfolio --owners-template --out <file>` 可运行，写出的模板必须可被后续 `portfolio --owners <file> --json` 读取。
- 未编辑的 owners 模板中 `TODO_OWNER` 和 `TODO_TEAM` 必须被识别为 placeholder；直接用于 `portfolio --owners` 时 `assignedProjectCount = 0`，项目进入 `placeholderProjectIds[]` 和未分配 workload；只有真实 owner 和真实 team 同时存在时项目才可计入已分配。
- 未匹配 owner 的项目不失败，但必须进入 `summary.ownerCoverage.unassignedProjectIds[]`。
- owners 文件中不匹配当前 histories 的 project key 不失败，但必须进入 `summary.ownerCoverage.staleProjectIds[]`。
- `worstProjects[]` 必须按最新最高风险、最新风险总数、最新新增风险排序，让负责人能直接判断先看哪个项目。
- `regressionProjects[]` 只包含最新 transition 有新增风险的项目。
- `recurringRuleIds[]` 必须聚合跨项目最新新增风险中的 ruleId，输出 `ruleId`、`projectCount`、`findingCount`、`maxSeverity` 和 `projectIds[]`。
- `portfolio --format markdown --out <file>` 可运行，Markdown 必须包含多项目摘要、owner 覆盖、placeholder owner 映射、stale owner 映射、owner workload 负载摘要、项目排序、最新回归项目、重复新增规则和使用边界。
- `portfolio --format jsonl --out <file>` 可运行，一行一个项目，包含 `recordType = "portfolio_project"`、`generatedAt`、`historiesDir`、`ownersPath`、`gateOk`、项目风险排序字段、`topNewRuleIds[]`、`projectPaths[]`、`ownerAssignmentReady`、`ownerPlaceholder`、`ownerPlaceholderFields[]`、`ownerReadinessId` 和扁平 owner 字段。
- `portfolio --format csv --out <file>` 可运行，输出表头和一行一个项目，字段覆盖项目风险排序、owner 元数据、owner readiness 状态、历史报告路径和项目路径；数组字段用 `;` 拼接，CSV 必须正确转义双引号、逗号和换行。
- `portfolio --format owner-workload-jsonl --out <file>` 可运行，一行一个 `owner_workload`，包含 owner/unassigned 负载桶、项目数、回归项目数、风险摘要、团队、结构化 `byStatus`/`byPriority` 分布对象和 `projectIds[]`。
- `portfolio --format owner-workload-csv --out <file>` 可运行，输出表头和一行一个 owner/unassigned 负载桶；数组字段用 `;` 拼接，状态/优先级分布用稳定 `key:value` 串表示，CSV 必须正确转义双引号、逗号和换行。
- `portfolio --format owner-readiness-jsonl --out <file>` 可运行，一行一个 `owner_readiness_item`，包含稳定 `handoffId`、缺口类型、projectId、风险摘要、建议优先级、owner 映射状态、原因和动作；必须保留 stale owner mapping。
- `portfolio --format owner-readiness-csv --out <file>` 可运行，输出表头和一行一个 owner 交接缺口，字段覆盖 `handoffId`、`type`、`projectId`、风险摘要、建议优先级、owner 映射状态、`reason` 和 `action`；数组字段用 `;` 拼接，CSV 必须正确转义双引号、逗号和换行。
- `portfolio --bundle-out <dir>` 可运行，必须在指定目录一次性写出 `portfolio.json`、`portfolio.md`、`portfolio.jsonl`、`portfolio.csv`、`portfolio-owner-workload.jsonl`、`portfolio-owner-workload.csv`、`portfolio-owner-readiness.jsonl`、`portfolio-owner-readiness.csv` 和 `portfolio-bundle-manifest.json`。
- `portfolio-bundle-manifest.json` 必须输出 `recordType = "portfolio_handoff_bundle"`、`schemaVersion = "portfolio-bundle.v1"`、`bundleDir`、`historiesDir`、`ownersPath`、`summary`、`gates`、`files[]` 和本地边界；`files[]` 必须列出每个写出的交付文件，且 manifest 必须声明 offline/no-auth/no-writeback。
- `portfolio --bundle-out <dir>` 默认只能写入不存在或空目录；重复写入同一 bundle 目录且未传 `--force` 必须返回稳定 JSON 错误；传 `--force` 只能覆盖已知 bundle 文件；目标目录包含无关文件或子目录时必须失败且不得删除无关内容。
- `portfolio --fail-on high` 或 `portfolio --fail-on critical` 只基于各项目最新 transition 的新增风险判断；当任一项目最新新增风险达到阈值时返回退出码 2。
- `portfolio --fail-on-owner-gaps` 只基于 owner readiness 判断；当缺 owners 文件、存在未分配项目、缺真实 owner/team、空白 owner/team、存在 placeholder 项目或存在 stale owner key 时返回退出码 2，且 `ownerGate.ok = false`。
- `portfolio --fail-on-owner-gaps` 失败时必须同时输出对应 `ownerReadinessItems[]`，便于负责人直接修正 owners 文件或派发交接任务。
- 当所有当前项目都有真实 owner/team、没有 placeholder 且没有 stale owner key 时，`portfolio --fail-on-owner-gaps` 返回 0，且 `ownerGate.ok = true`。
- 目录不存在、少于两份 history JSON、无效 JSON、非 history 报告对象或缺少 `summary`/`reports[]`/`transitions[]` 时，JSON 模式必须返回稳定错误，stderr 为空。
- owners 文件不存在、无效 JSON、缺失或错误 `schemaVersion`、缺失/空白/非字符串/错目录 `historiesDir`、缺少 `projects` 对象、字段类型非法、status/priority 非法时，JSON 模式必须返回稳定错误，stderr 为空，`error.code = "invalid_config"`。
- `manifest --json` 的 `commands[]` 必须包含 `portfolio`。
- 发布烟测必须从安装后的 CLI 执行 `portfolio --json`、`portfolio --owners-template --out`、`portfolio --owners <owners.json> --json`、`portfolio --owners <owners.json> --json --fail-on-owner-gaps`、`portfolio --owners <generated-template.json> --json --fail-on-owner-gaps`、`portfolio --format jsonl --out`、`portfolio --format csv --out`、`portfolio --format owner-workload-jsonl --out`、`portfolio --format owner-workload-csv --out`、`portfolio --format owner-readiness-jsonl --out`、`portfolio --format owner-readiness-csv --out`、`portfolio --bundle-out <dir>`、`materials --task-owners-template --out`、`materials --task-owners <owners.json> --json --fail-on-task-owner-gaps`、`materials --format android-validation-task-readiness-jsonl|android-validation-task-readiness-csv --task-owners <owners.json> --task-evidence <evidence.json> --out`、`materials --task-owners <owners.json> --task-evidence <evidence.json> --json --fail-on-task-readiness-gaps`、`materials --format android-validation-task-owner-readiness-jsonl|android-validation-task-owner-readiness-csv --task-owners <owners.json> --out`、`materials --task-evidence-template --out`、`materials --task-evidence <evidence.json> --json --fail-on-task-evidence-gaps`、`materials --format android-validation-task-evidence-readiness-jsonl|android-validation-task-evidence-readiness-csv --task-evidence <evidence.json> --out`，并校验跨项目统计、owners 模板、portfolio owners schemaVersion/historiesDir 合同、trimmed historiesDir/projectId 接受、blank/duplicate projectId invalid_config、trimmed owner/team/status/priority 接受、missing/blank team gate 失败、placeholder 不计入已分配、owner 覆盖、stale owner 映射、owner workload、owner readiness 门禁、ownerReadinessItems 交接缺口、Android validation task owner 模板/gate/projectPath 合同/stale 合并、Android validation task readiness 状态板、Android validation task readiness 门禁、Android validation task owner readiness 导出、Android validation task evidence 模板/gate/projectPath 合同/evidenceRefs 项目内相对引用合同/stale 合并、Android validation task evidence readiness 导出、`--fail-on high` 门禁、Markdown/JSONL/CSV/owner-workload/owner-readiness 导出、bundle 交付包落盘、重复写入拒绝、`--force` 安全覆盖和脏目录拒绝。

### FR-0B 机器可读错误输出

工具必须保证 JSON 模式下成功和失败都能被 CI、Codex 与其他自动化稳定消费，不允许 `--json` 失败时退回人类 stderr 文本。

验收：

- `harmonyos-radar scan --json` 返回非 0，stdout 可解析为 JSON，`ok = false`，`error.code = "missing_argument"`。
- `harmonyos-radar --json --bad` 返回非 0，stdout 可解析为 JSON，`error.code = "unknown_flag"`。
- `harmonyos-radar explain does.not.exist --json` 返回非 0，stdout 可解析为 JSON，`error.code = "unknown_rule"`。
- `harmonyos-radar scan <projectPath> --json --config <bad-config.json>` 返回非 0，stdout 可解析为 JSON，`error.code = "invalid_config"`。
- `harmonyos-radar compare <bad.json> <report.json> --json` 返回非 0，stdout 可解析为 JSON，`error.code = "invalid_report"`。
- `harmonyos-radar portfolio <badDir> --json` 在输入不是 history JSON 集合时返回非 0，stdout 可解析为 JSON，`error.code = "invalid_report"`。
- `harmonyos-radar portfolio <historiesDir> --owners <bad-owners.json> --json` 返回非 0，stdout 可解析为 JSON，`error.code = "invalid_config"`。
- JSON 错误输出不向 stderr 混入人类日志。
- 错误消息必须脱敏明显 token、Bearer、api key、authorization、password、secret 等值。
- 发布烟测必须从 tarball 安装后的 CLI 复验上述错误契约，至少覆盖缺少项目路径、未知 flag、未知规则和无效配置。

### FR-0BA 输出管道健壮性

工具必须能被 CI、PowerShell、Unix shell 和脚本消费者安全管道消费；当 stdout 或 stderr 的下游消费者提前关闭时，不允许泄漏 Node.js broken pipe 栈，也不能把消费者关闭当成扫描业务失败。

验收：

- `harmonyos-radar scan <projectPath> --json` 输出被下游提前关闭 stdout 时返回 0。
- stdout 至少能被消费者采样到一段内容。
- stderr 不包含 `EPIPE`、`ECONNRESET`、`ERR_STREAM_DESTROYED`、`Unhandled 'error' event`、`broken pipe` 或 Node.js 栈。
- 输出层仅收束 broken pipe 类错误；非管道类输出错误不得被静默吞掉。
- 发布烟测必须从 tarball 安装后的 CLI 复验 closed stdout 管道契约。

### FR-1A 自动项目画像

工具必须支持 `profile <projectPath>`，从真实项目目录自动推断项目画像，不要求开发者手填技术栈、能力清单、迁移来源或上架材料状态。

验收：

- `harmonyos-radar profile examples/harmonyos-entry --json` 返回 0，输出 `manualInputRequired = false`、`offline = true`。
- 输出包含 `summary.primaryStack`、`summary.stacks[]`、`summary.confidence`、`summary.detectedFileCount`、`summary.riskSurfaceCount`、`summary.findingCount` 和 `summary.maxSeverity`。
- 输出包含 `stacks[]`，每个 stack 至少有 `name`、`confidence`、`signals[]` 和 `evidence[]`。
- 输出包含 `surfaces[]`，首批覆盖 `harmonyos_structure`、`android_migration_source`、`permissions_privacy`、`sdk_dependencies`、`account_identity`、`commercialization`、`react_native_bridge`、`arkts_api`、`device_testing`。
- 每个 present/review surface 必须有证据文件或下一步动作，不能只给抽象标签。
- 输出包含 `riskSnapshot`，其 findings 统计来自同一次扫描事实上的规则评估。
- 输出包含 `nextCommands[]`，引导进入 `scan`、`materials` 和团队接入。
- `manifest --json` 的 `commands[]` 必须包含 `profile`。
- 发布烟测必须从安装后的 CLI 执行 `profile <bundled sample> --json`，并校验自动画像、技术栈、决策面和风险快照。

### FR-1 真实目录扫描

工具必须扫描真实项目目录，而不是要求用户填写项目画像。

验收：

- `harmonyos-radar scan examples/harmonyos-entry` 能输出报告。
- 报告包含读取到的真实文件路径。

### FR-2 鸿蒙工程结构识别

必须识别以下文件：

- `oh-package.json5`
- `build-profile.json5`
- `module.json5`
- `AppScope/app.json5`
- `hvigorfile.ts`

验收：

- 样例鸿蒙项目中上述文件被列入 `detectedFiles`。
- `module.json5` 中的 `requestPermissions` 能生成权限相关证据。
- `module.json5` 中的 `usedScene` 能进入证据链。

### FR-3 跨端工程识别

必须识别：

- `package.json` 中的 npm 依赖。
- `pubspec.yaml` 中的 Flutter 依赖。
- Dart 源码中的 `MethodChannel`、`EventChannel`、`BasicMessageChannel` 和 PlatformView / `AndroidView` 用法。
- Dart 源码中 Platform Channel 的 API 调用面，包括 `invokeMethod`、`receiveBroadcastStream().listen(...)` 和 `BasicMessageChannel.send(...)`。
- 根目录或嵌套 `ohos/` 下的 Flutter 插件 ArkTS/ETS 实现证据。
- 根目录或嵌套 `ohos/` 下的 Flutter channel handler 证据，包括 `call.method` 分支、`result.success`、`result.notImplemented`、stream handler 和 message handler 信号。
- `ohos/` 下 Flutter 插件注册语义证据，包括 `registerWith`、registrar messenger、handler 和 PlatformView factory 信号。
- 命名为 Flutter/channel/target-device/device-matrix 等窄范围本地材料中的目标真机复核证据，并能按 channelName 或 viewType 关联回通道合同。
- `manifest.json` 中的 uni-app 配置。

验收：

- Flutter 样例能识别 `Flutter`、`WebView`、`IAP/订阅`、推送、Platform Channel 用法、Dart channel API 调用面、OHOS 插件实现证据、OHOS channel handler 证据和 OHOS 插件注册语义信号。
- 补充本地 Flutter channel target-device 矩阵材料后，scan/materials 能把目标真机复核证据挂回对应 MethodChannel 或 PlatformView contract。
- uni-app 样例能识别 `uni-app`、`地图定位`、`文件访问`。

### FR-4 可审计风险

每条风险必须包含证据文件、命中规则、风险原因、修复建议、优先级、影响面。

验收：

- JSON 输出中 `findings[*].evidence[*].file` 非空。
- JSON 输出中 `findings[*].ruleId`、`severity`、`recommendation`、`impact` 非空。
- JSON 输出中 `findings[*].remediation.owner`、`checklist`、`acceptance` 非空。

### FR-4A 结构化修复建议

每条规则必须能输出结构化修复建议，帮助团队直接分配负责人和验收标准。

验收：

- `scan --json` 的每条 finding 包含 `remediation.owner`、`remediation.checklist[]`、`remediation.acceptance[]`。
- `explain <ruleId> --json` 输出该规则的 `remediation`。
- action-plan 优先使用 finding 的 `remediation`，而不是临时拼接泛化文案。
- 高摩擦规则如权限元数据、签名配置、隐私材料、SDK 矩阵必须有专门 checklist。

### FR-5 稳定 JSON 输出

`--json` 输出必须是机器可读 JSON，不能混入日志。

验收：

- `node -e` 可解析命令输出。

### FR-6 Markdown 报告

必须能输出面向开发者的 Markdown 报告。

验收：

- `--format markdown --out report.md` 生成文件。
- Markdown 包含总风险、主要发现、证据和行动清单。

### FR-7 自动化测试

必须有样例工程和测试覆盖。

验收：

- `npm test` 通过。
- 测试覆盖鸿蒙配置、Flutter 依赖、uni-app 配置、JSON 输出和 Markdown 输出。
- 测试覆盖行动计划输出。

### FR-8 SARIF 输出

必须能输出 SARIF 2.1.0，方便接入 CI 或代码扫描平台。

验收：

- `--format sarif --out report.sarif` 生成可解析 JSON。
- SARIF `runs[0].results[*].locations[*].physicalLocation.artifactLocation.uri` 指向证据文件。

### FR-8A 行动计划输出

必须能输出面向团队修复排期的行动计划，把风险列表转成可执行任务。

验收：

- `--format action-plan --out action-plan.md` 生成 Markdown 文件。
- 报告包含 `P0 立即处理`、`P1 本周处理`、`P2 后续验证` 三类分组。
- 每条任务包含规则 ID、严重级别、负责人建议、验收口径、修复建议、证据和影响面。
- 每条任务的负责人建议和验收口径必须来自 finding.remediation 或其默认生成结果。
- 当 baseline 存在时，新增风险排在历史风险之前，并显示 baseline 状态。

### FR-9 JSON5 配置解析

鸿蒙配置文件常用 JSON5 风格。工具必须支持注释、尾随逗号和普通未引号键。

验收：

- 样例 `module.json5` 带注释和尾随逗号时仍能识别权限。
- 样例 `oh-package.json5` 带注释和尾随逗号时仍能识别依赖。

### FR-10 鸿蒙配置完整性检查

当项目被识别为 HarmonyOS 工程时，必须检查关键配置是否缺失。

验收：

- 缺少 `AppScope/app.json5` 时输出上架风险。
- 缺少 `build-profile.json5` 或 `hvigorfile.ts` 时输出迁移/构建风险。
- 缺失类 finding 仍必须带证据文件，证据可指向已存在的鸿蒙配置文件。

### FR-11 权限敏感度与元数据检查

权限必须分级。敏感权限缺少 `reason` 或 `usedScene` 时要输出独立风险。

验收：

- `ohos.permission.LOCATION` 标记为 sensitive。
- `ohos.permission.READ_IMAGEVIDEO` 缺少 `reason` 或 `usedScene` 时产生 finding。

### FR-11A 权限 usedScene Ability 一致性检查

工具必须校验 `requestPermissions.usedScene.abilities` 与同一 `module.json5` 中的 `module.abilities[*].name` 是否一致，避免权限用途说明指向不存在的运行入口。

验收：

- `scan.permissionDetails[]` 包含 `declaredAbilityNames[]` 和 `usedSceneUnknownAbilities[]`。
- 当 `usedScene.abilities` 引用不存在的 Ability 名称时触发 `permission.used_scene_ability_mismatch` finding。
- finding 证据包含权限名、声明的 usedScene Ability、无法解析的 Ability 和已声明 Ability 清单。
- `materials.permissionStatements[]` 必须把无法解析的 usedScene Ability 纳入 `existingUsedScene.unknownAbilities[]` 和待办动作。
- 该能力只做本地静态一致性检查，不启动 DevEco Studio、不执行 Ability、不触发权限弹窗、不提交应用。

### FR-11B 权限 usedScene.when 枚举检查

工具必须校验 `requestPermissions.usedScene.when` 是否为平台支持的 `inuse` 或 `always`，避免拼写错误或任意字符串进入权限说明、隐私材料和真机验收清单。

验收：

- `scan.permissionDetails[]` 包含 `usedSceneWhenValid` 和 `usedSceneInvalidWhen`。
- 当 `usedScene.when` 存在但不是 `inuse` 或 `always` 时触发 `permission.used_scene_when_invalid` finding。
- finding 证据包含权限名、当前 `usedScene.when`、允许取值和证据文件行号。
- `materials.permissionStatements[]` 必须把非法取值纳入 `existingUsedScene.invalidWhen` 和待办动作。
- 该能力只做本地静态枚举检查，不执行权限申请、不判断业务是否应该使用后台授权、不替代真机验证或上架审核。

### FR-12 依赖风险矩阵

工具必须从依赖名识别第一批高风险能力：支付/IAP、推送、地图定位、WebView、文件/相册。

验收：

- `@cashier_alipay/cashiersdk` 产生支付商业化风险。
- `com.android.billingclient:billing` 或 `com.android.billingclient:billing-ktx` 产生 IAP/订阅商业化风险，而不是被归类为普通依赖。
- `webview_flutter` 产生 WebView 迁移/真机测试风险。

### FR-12A Android BillingClient/IAP 购买闭环证据

工具必须在 Android Google Play Billing / BillingClient 依赖存在时，扫描本地 Android Java/Kotlin 源码中的购买闭环信号，帮助商业化负责人判断当前仓库是否具备可审查的 IAP 沙盒、票据校验、权益发放和恢复购买准备证据。

验收：

- `scan.iapValidationSignals[]` 输出 `signal`、`api`、`file`、`line`、`excerpt`、`topics[]` 和 `action`。
- 第一批信号必须覆盖 `BillingClient`、`PurchasesUpdatedListener`、`launchBillingFlow`、`queryPurchasesAsync`、`acknowledgePurchase`、`consumeAsync`、`purchaseToken`、服务端/票据校验关键词、恢复购买和权益发放关键词。
- `scan.iapValidationIssues[]` 输出 `type`、`dependency`、`matrixId`、`vendor`、`requiredSignals[]`、`presentSignals[]`、`signals[]`、`evidence` 和 `action`。
- 当 BillingClient 依赖存在，但本地源码没有出现 `acknowledge_purchase`、`consume_purchase`、`purchase_token`、`server_verification`、`restore_purchase` 或 `entitlement_grant` 任一闭环信号时，触发 `commercial.iap_validation_evidence` finding。
- materials 的 `commercialChecklist[]` 中 IAP 项必须包含 `validationReview.signals[]`、`validationReview.issues[]` 和对应复核动作。
- 该能力只提示“本仓库缺少本地可见购买闭环证据”，不执行支付、不读取 token、不探测服务端、不判断业务一定缺失校验、不替代沙盒或上架审核。

### FR-12A.1 ArkTS IAP/Purchase Kit 购买闭环证据

工具必须在 ArkTS/TS/JS 源码出现 HarmonyOS IAP/Purchase Kit 入口时，把“看见了购买 API”推进到可交接的购买闭环证据缺口，帮助商业化负责人、服务端负责人和 QA 判断当前仓库是否具备本地可审查的商品/订单、购买结果、确认/消耗、票据校验、权益发放、恢复购买、退款/订阅治理和 IAP 沙盒/真机矩阵证据。

验收：

- 扫描 `.ets`、`.ts` 和 `.js` ArkTS/TS/JS 源文件。
- ArkTS `@kit.IAPKit`、`iap.createPurchase(...)`、商品/订单上下文、购买结果处理、确认/消耗/finish、purchaseToken/orderId 或 receipt 绑定、服务端校验、恢复购买、权益发放、退款/订阅治理和 IAP 沙盒/目标真机矩阵信号必须进入 `scan.iapValidationSignals[]`，并保留 `sourceLanguage = "arkts"`、`arktsApiUsage`、证据文件、行号、摘录和复核动作。
- ArkTS IAP 入口存在但本地源码缺少购买闭环证据组合时，必须生成 `scan.iapValidationIssues[]` 中 `sourceLanguage = "arkts"` 的 issue，包含 `arktsApiUsage`、`requiredSignals[]`、`presentSignals[]`、`triggeringSignals[]`、证据和动作。
- ArkTS IAP 缺口必须触发 `arkts.iap_validation_evidence` finding，不得误触发 Android BillingClient 专属的 `commercial.iap_validation_evidence`。
- materials 的 `commercialChecklist[]` 中 ArkTS IAP 行必须包含 `riskKind = "arkts_iap_api"`、`sourceLanguage = "arkts"`、`arktsApiUsages[]` 和 `validationReview`。
- `androidValidationTasks[]` 必须为 ArkTS IAP 缺口生成 `category = "iap"`、`sourceLanguage = "arkts"`、`targetName = "iap.createPurchase"` 等稳定字段的本地交接任务。
- 该能力只提示“本仓库缺少本地可见 ArkTS IAP 购买闭环证据”，不执行支付、不跑沙盒购买、不读取 token/order/session、不探测后端、不创建外部工单、不判断业务一定缺失校验、不替代 IAP 接入、真机沙盒或上架审核。

### FR-12B Android 和 ArkTS 账号登录/OAuth 闭环证据

工具必须在 Android 账号登录/OAuth 依赖、登录回跳深链或 ArkTS 账号登录 API/import 存在时，扫描本地 Android Java/Kotlin 与 ArkTS/HarmonyOS 源码中的登录闭环信号，帮助账号负责人判断当前仓库是否具备可审查的账号提供方、token/session、服务端校验、退出/撤销授权和真机登录验收准备证据。

验收：

- `scan.accountAuthValidationSignals[]` 输出 `signal`、`api`、`sourceLanguage`、`file`、`line`、`excerpt`、`topics[]` 和 `action`。
- 第一批信号必须覆盖 `GoogleSignIn` / Credential Manager / FirebaseAuth / Huawei Account / `@kit.AccountKit` 等账号 SDK 运行时、OAuth callback handler、ID token/auth code/access token、token/session 保存或刷新、服务端校验、退出登录和撤销授权关键词。
- `scan.accountAuthValidationIssues[]` 输出 `type`、`sourceLanguage`、`dependency`、`matrixId`、`vendor`、`callback`、`arktsApiUsage`、`requiredSignals[]`、`presentSignals[]`、`signals[]`、`evidence` 和 `action`。
- 当账号登录/OAuth 依赖、登录回跳或 ArkTS `@kit.AccountKit` 账号 API 存在，但本地源码没有出现 `id_token_or_auth_code`、`access_token`、`session_persistence`、`backend_verification`、`sign_out` 或 `revoke_access` 任一闭环信号时，触发 `identity.account_auth_validation_evidence` finding。
- `build-profile.json5` 中的 `signingConfig` / `signingConfigs`、证书、签名和 profile 配置字段只属于构建/上架签名配置事实，不得被 `sign-in` / `signin` 关键词误判为账号登录/OAuth 能力。
- materials 的 `accountAuthChecklist[]` 中对应账号项必须包含 `validationReview.signals[]`、`validationReview.issues[]` 和对应复核动作。
- 该能力只提示“本仓库缺少本地可见账号闭环证据”，不执行登录、不请求 OAuth token、不读取或导出 token、不探测服务端、不判断业务一定缺失校验、不替代账号接入、真机登录或上架审核。

### FR-13 规则属性与证据合并

规则可以输出机器可读 `properties`，用于权限敏感度、依赖风险类型等后续 CI 或平台消费场景。规则自定义证据必须与扫描器证据合并，不能因规则同时声明 `customEvidence` 和 `evidenceKinds` 而丢失任何一侧证据。

验收：

- JSON finding 中保留规则定义的 `properties`。
- SARIF `tool.driver.rules[*].properties` 和 `results[*].properties` 保留规则扩展属性。
- 自定义证据与 `evidenceKinds` 证据同时存在时，输出证据数组包含两类证据并按 `kind + file + line + excerpt` 去重。

### FR-14 AppScope 应用级配置字段审查

工具必须解析 `AppScope/app.json5`，检查上架基础字段是否存在且基础格式合理。

验收：

- 完整样例能读取 `bundleName`、`versionCode`、`versionName`、`icon`、`label`。
- 缺少 `icon` 或 `label` 时产生上架风险 finding。
- `bundleName` 明显不符合包名格式或 `versionCode` 不是正整数时产生配置风险 finding。

### FR-15 build-profile 构建与签名一致性审查

工具必须解析 `build-profile.json5`，检查产品、模块和签名配置之间的基础一致性。

验收：

- `products`、`modules`、`signingConfigs` 被提取进扫描事实。
- 产品引用不存在的 `signingConfig` 时产生构建/上架风险 finding。
- 模块缺少 `name` 或 `srcPath` 时产生构建风险 finding。
- `signingConfig` / `signingConfigs` 只能触发 build-profile 签名一致性风险，不得触发 `账号登录` 能力、`identity.account_auth_migration` 或 `identity.account_auth_validation_evidence`。

### FR-16 隐私材料线索检测

当项目存在敏感权限、定位、文件/相册、支付/IAP 等敏感面时，工具必须检查仓库内是否存在隐私政策或个人信息保护材料线索。

验收：

- 存在 `privacy-policy.md`、`privacy.md` 或 `隐私政策.md` 时进入 `scan.submissionMaterials.privacyFiles`。
- 不存在隐私材料且存在敏感权限时产生 `submission.privacy_material_missing` finding。
- finding 证据指向触发风险的权限、依赖或能力文件。

### FR-17 module.json5 入口与 Ability 一致性审查

工具必须解析 `module.json5` 的入口配置，检查入口模块与 Ability 声明是否能形成可运行入口。

验收：

- 完整样例能读取 `mainElement`、`pages`、`abilities[*].name`、`abilities[*].srcEntry`、`abilities[*].exported`。
- 入口模块缺少 `abilities` 时产生配置风险 finding。
- `mainElement` 无法匹配任何 Ability 名称时产生配置风险 finding。
- Ability 缺少 `srcEntry` 时产生构建/真机风险 finding。

### FR-18 隐私材料内容覆盖检测

工具必须对隐私政策/个人信息保护材料做本地关键词扫描，判断是否覆盖项目中检测到的敏感面。

验收：

- 隐私材料包含定位、相册/图片、支付/第三方 SDK 等关键词时记录到 `scan.submissionMaterials.privacyTopics`。
- 存在敏感权限但隐私材料未覆盖对应主题时产生 `submission.privacy_material_incomplete` finding。
- finding 同时包含触发风险的敏感面证据和已有隐私材料文件证据。

### FR-18A 第三方 SDK 具名披露检测

工具必须在本地隐私材料中检查需要披露的第三方 SDK/依赖是否具名出现，不能只把“第三方 SDK”泛化关键词当成完整披露。

验收：

- `scan.submissionMaterials.sdkDisclosures[]` 记录每个需要披露的依赖、供应商、矩阵 ID、候选名称、匹配状态和证据。
- `scan.submissionMaterials.missingSdkDisclosures[]` 记录已有隐私材料但未具名披露的 SDK/依赖。
- 隐私材料存在且 SDK 具名披露缺失时产生 `submission.sdk_disclosure_incomplete` finding。
- finding 证据包含依赖声明位置、已有隐私材料文件和缺失的 dependency/vendor/matrixId。
- 该能力只做本地文本匹配，不上传隐私材料、不判断最终合规性、不要求用户手填 SDK 清单。

### FR-18B 第三方 SDK 披露用途/数据主题检测

工具必须把 SDK 风险矩阵中的 topics 转成隐私材料应覆盖的用途/数据主题，检查具名披露后的材料是否仍缺少关键主题说明。

验收：

- `scan.submissionMaterials.sdkDisclosures[]` 每项包含 `requiredTopics[]`、`coveredTopics[]`、`missingTopics[]` 和 `topicStatus`。
- 隐私材料已具名披露 SDK，但缺少该 SDK 对应用途/数据主题时产生 `submission.sdk_disclosure_topic_incomplete` finding。
- finding 证据包含依赖声明位置、命中的隐私材料位置、requiredTopics、coveredTopics 和 missingTopics。
- materials 的 `sdkDisclosureReview` 输出 `topicMissing[]`，用于上架/合规负责人逐项补齐。
- 该能力只做本地关键词和矩阵主题匹配，不生成法务文本、不判断最终合规性、不要求用户手填 SDK 用途。

### FR-18C 第三方 SDK 披露主题局部绑定检测

工具必须区分“隐私材料全篇出现了某个主题词”和“该主题词绑定到了具体 SDK 披露项”。只有 SDK 名称附近、同段落或同表格行出现的用途/数据主题才算作该 SDK 的覆盖。

验收：

- `scan.submissionMaterials.sdkDisclosures[]` 每项包含 `topicBinding`、`unboundTopics[]` 和 `unboundTopicEvidence[]`。
- 当隐私材料已具名披露 SDK，且全篇存在 required topic 关键词，但这些关键词没有绑定到该 SDK 披露项时，仍产生 `submission.sdk_disclosure_topic_incomplete` finding。
- finding 证据包含依赖声明位置、SDK 具名命中位置、局部绑定的 `coveredTopics[]`、未绑定的 `unboundTopics[]` 和仍需补齐的 `missingTopics[]`。
- materials 的 `sdkDisclosureReview.topicMissing[]` 输出未绑定主题证据，便于负责人把散落描述移动或补充到对应 SDK 项。
- 该能力只做本地邻近文本/段落/表格行匹配，不判断法务合规、不生成隐私政策文本、不替开发者提交材料。

### FR-18D 第三方 SDK 披露表格结构识别

工具必须解析隐私材料中的 Markdown/HTML 第三方 SDK 清单表格，把 SDK 行、表头、单元格和用途/数据列作为结构化事实，支撑上架材料负责人逐行核对。

验收：

- `scan.submissionMaterials.sdkDisclosureRows[]` 输出 `format`、`file`、`line`、`headers[]`、`cells[]`、`columnMap` 和 `rowText`。
- 当 SDK/供应商名称出现在结构化表格行，且 required topic 出现在同一行的用途/数据单元格时，对应 `topicEvidence[].binding` 为 `sdk_disclosure_table_row`。
- `scan.submissionMaterials.sdkDisclosures[]` 每项包含 `tableEvidence[]`，用于定位支撑该 SDK 披露的具体表格行。
- materials 的 `sdkDisclosureReview.required[]` 输出 `tableEvidence[]`，包含表格格式、表头、单元格和行号。
- 该能力只解析本地 Markdown/HTML 表格，不补写表格内容、不上传材料、不判断最终合规。

### FR-18E 第三方 SDK 披露表格关键列检查

工具必须检查已识别的 SDK 披露表格是否具备关键列。第一批关键列为 SDK 名称、用途/目的、数据类型/个人信息类型、共享/提供方式。缺少用途、数据类型或共享方式时必须输出独立风险。

验收：

- `scan.submissionMaterials.sdkDisclosureRows[]` 每行包含 `presentColumns[]`、`missingColumns[]`、`requiredColumns[]` 和 `tableId`。
- `scan.submissionMaterials.sdkDisclosureTableIssues[]` 输出 `file`、`line`、`format`、`headers[]`、`presentColumns[]`、`missingColumns[]` 和 `rowCount`。
- 缺少用途、数据类型或共享方式列时产生 `submission.sdk_disclosure_table_incomplete` finding。
- materials 的 `sdkDisclosureReview.tableIssues[]` 输出表格列缺口，供上架负责人补齐表头和对应单元格。
- 该能力只做本地表头/列映射检查，不生成法务文案、不上传材料、不判断最终合规。

### FR-18F 第三方 SDK 披露表格关键单元格检查

工具必须检查已识别 SDK 披露表格中每个数据行的关键单元格是否填写。第一批逐行关键单元格为 SDK 名称、用途/目的、数据类型/个人信息类型、共享/提供方式；当表头存在但对应行单元格为空时必须输出独立风险。

验收：

- `scan.submissionMaterials.sdkDisclosureRows[]` 每行包含 `emptyRequiredCells[]`，表示该行已存在关键列但内容为空的列。
- `scan.submissionMaterials.sdkDisclosureTableCellIssues[]` 输出 `file`、`line`、`format`、`tableId`、`headers[]`、`cells[]`、`sdkName`、`emptyColumns[]` 和 `emptyRequiredCells[]`。
- 表头完整但某行数据类型或共享方式单元格为空时产生 `submission.sdk_disclosure_table_cell_incomplete` finding。
- 该 finding 不应替代 `submission.sdk_disclosure_table_incomplete`；表头缺失仍由列级规则负责，表头存在但单元格空白由单元格规则负责。
- materials 的 `sdkDisclosureReview.tableCellIssues[]` 输出表格行内容缺口，供上架负责人逐行补齐。
- 该能力只做本地静态表格单元格检查，不推断应填内容、不生成法务文案、不上传材料、不判断最终合规。

### FR-18G 第三方 SDK 披露表格重复冲突检查

工具必须跨隐私政策、第三方 SDK 清单和其他本地隐私材料聚合同一 SDK 的结构化表格行。若同一 SDK 名称在多行中出现，且用途/目的、数据类型/个人信息类型或共享/提供方式存在多个非空且不同的值，应输出独立冲突风险。

验收：

- `scan.submissionMaterials.sdkDisclosureTableConflictIssues[]` 输出 `sdkName`、`normalizedSdkName`、`conflictingColumns[]`、`valuesByColumn`、`rows[]` 和 `rowCount`。
- `rows[]` 必须包含 `file`、`line`、`format`、`tableId`、`headers[]`、`cells[]` 和 `rowText`，用于定位冲突材料。
- 同一 SDK 在两张表或两行里 `Data Type` / `Sharing` 非空但不一致时产生 `submission.sdk_disclosure_table_conflict` finding。
- 空白单元格不作为冲突值；表头存在但单元格为空仍由 `submission.sdk_disclosure_table_cell_incomplete` 负责。
- materials 的 `sdkDisclosureReview.tableConflictIssues[]` 输出冲突列、冲突值和涉及行，供上架负责人统一口径。
- 该能力只做本地静态一致性提示，不判断哪个值正确、不合并材料、不生成法务文案、不上传材料、不判断最终合规。

### FR-18H 第三方 SDK 披露表格与工程依赖互证

工具必须把结构化 SDK 披露表格与本地扫描到的需披露依赖互相核对。当仓库已经存在 SDK 披露表格时，每个需披露依赖应能在表格行中命中候选名称；每个非泛化 SDK 表格行也应能匹配到本地扫描到的需披露依赖或矩阵别名。

验收：

- `scan.submissionMaterials.sdkDisclosureTableDependencyIssues[]` 输出 `type`、`tableRowCount`、`tableFiles[]` 和 `knownDependencies[]`。
- 当需披露依赖没有任何 SDK 表格行命中时，输出 `type = missing_table_row`，并包含 `dependency`、`vendor`、`matrixId`、`expectedNames[]` 和依赖声明证据。
- 当 SDK 表格行无法匹配任一需披露依赖时，输出 `type = unmatched_table_row`，并包含 `sdkName`、`normalizedSdkName`、`row` 和候选依赖摘要。
- 任一互证问题产生 `submission.sdk_disclosure_table_dependency_mismatch` finding。
- materials 的 `sdkDisclosureReview.tableDependencyIssues[]` 输出缺失依赖行与未匹配材料行，供上架负责人核对材料是否漏写或陈旧。
- 该能力只做本地扫描证据的一致性提示，不判断 SDK 一定不存在、不删除材料、不上传材料、不判断最终合规。

### FR-18I 第三方 SDK 披露表格主题与工程能力互证

工具必须把已匹配工程依赖的 SDK 表格行做主题互证。表格行中的用途/数据主题来自用途、数据类型和共享方式单元格；工程主题来自权限、依赖矩阵、能力信号、ArkTS API 和 Android 静态信号。第一批互证主题包括支付/IAP、账号/个人信息、定位、文件/媒体/相机、推送、蓝牙/NFC/扫码、生物认证/安全、后台任务等。

验收：

- `scan.submissionMaterials.sdkDisclosureTableTopicIssues[]` 输出 `type`、`dependency`、`vendor`、`matrixId`、`rowTopics[]`、`projectTopics[]`、`requiredTopics[]`、`row` 和 `tableRowCount`。
- 当表格行声明定位、相册/相机、推送、账号、支付、IAP、生物认证、蓝牙/NFC/扫码或后台任务等主题，但本地工程主题没有对应证据时，输出 `type = unbacked_table_topic`，并包含 `unbackedTopics[]`。
- 当表格行匹配到需披露依赖，但未覆盖依赖矩阵要求主题时，输出 `type = missing_dependency_topic`，并包含 `missingTopics[]`。
- 任一主题互证问题产生 `submission.sdk_disclosure_table_topic_mismatch` finding。
- materials 的 `sdkDisclosureReview.tableTopicIssues[]` 输出主题缺口、工程主题和表格行，供上架负责人复核表格是否夸写、漏写或依赖扫描范围不足。
- 该能力只做本地静态一致性提示，不执行 SDK、不请求设备权限、不上传材料、不判断最终合规。

### FR-18J 第三方 SDK 披露表格行级绑定歧义

工具必须识别同一 SDK 披露表格行同时命中多个本地需披露依赖的情况。多个 SDK 混写在一行时，表格的用途、数据类型和共享方式无法稳定绑定到具体 SDK，应该提示拆分或补充说明。

验收：

- `scan.submissionMaterials.sdkDisclosureTableAmbiguityIssues[]` 输出 `type`、`sdkName`、`row`、`matchedDependencies[]`、`matchedNames[]` 和 `tableRowCount`。
- 当一个表格行同时命中两个及以上不同依赖或矩阵 SDK 时，输出 `type = multi_dependency_row`。
- 任一行级绑定歧义产生 `submission.sdk_disclosure_table_ambiguous` finding。
- materials 的 `sdkDisclosureReview.tableAmbiguityIssues[]` 输出歧义行、匹配依赖和拆分动作，供上架负责人把多个 SDK 拆成独立行或补充绑定说明。
- 该能力只做本地静态一致性提示，不自动拆表、不生成隐私政策、不上传材料、不判断最终合规。

### FR-18K 第三方 SDK 披露表格非空但不可审查单元格

工具必须识别 SDK 披露表格中用途、数据类型或共享方式关键单元格虽然非空，但内容只是占位、泛化或跳转式描述的情况。第一批不可审查写法包括 `-`、`N/A`、`无`、`必要信息`、`相关数据`、`用户信息`、`业务需要`、`见隐私政策`、`see privacy policy`、`as needed` 等。

验收：

- `scan.submissionMaterials.sdkDisclosureTableVagueCellIssues[]` 输出 `file`、`line`、`format`、`tableId`、`sdkName`、`row`、`vagueCells[]` 和 `tableRowCount`。
- `vagueCells[]` 必须包含 `column`、`value` 和 `reason`，用于定位不可审查单元格。
- 非空但不可审查单元格产生 `submission.sdk_disclosure_table_vague_cell` finding。
- 空白单元格仍由 `submission.sdk_disclosure_table_cell_incomplete` 负责；该规则只处理非空占位或泛化文本。
- materials 的 `sdkDisclosureReview.tableVagueCellIssues[]` 输出不可审查单元格和改写动作，供上架负责人补成可复核描述。
- 该能力只做本地静态一致性提示，不生成隐私政策、不上传材料、不判断最终合规。

### FR-18L 第三方 SDK 披露表格疑似复制粘贴行

工具必须识别 SDK 披露表格中两个及以上不同工程依赖对应的 SDK 行完全复用同一组用途、数据类型和共享方式的情况。该问题常见于用旧模板批量填表：每个单元格都非空，也未必命中占位词，但不同 SDK 的实际处理边界仍无法逐项复核。

验收：

- `scan.submissionMaterials.sdkDisclosureTableCopyPasteIssues[]` 输出 `type`、`signature`、`repeatedColumns[]`、`valuesByColumn`、`rows[]`、`matchedDependencies[]`、`tableFiles[]` 和 `tableRowCount`。
- 只有不同 SDK 行分别匹配到两个及以上不同本地需披露依赖，并且用途、数据类型、共享方式三个关键列都非空、非占位且归一化后完全一致时，才产生 copy-paste issue。
- 复制粘贴问题产生 `submission.sdk_disclosure_table_copy_paste` finding。
- 空白单元格仍由 `submission.sdk_disclosure_table_cell_incomplete` 负责；占位/泛化单元格仍由 `submission.sdk_disclosure_table_vague_cell` 负责；同一行命中多依赖仍由 `submission.sdk_disclosure_table_ambiguous` 负责。
- materials 的 `sdkDisclosureReview.tableCopyPasteIssues[]` 输出重复签名、涉及 SDK 行、匹配依赖和逐行复核动作。
- 该能力只做本地静态一致性提示，不生成隐私政策、不上传材料、不判断最终合规。

### FR-18M 第三方 SDK 披露表格供应商列一致性

工具必须在 SDK 披露表格已经存在供应商/厂商/Provider/Vendor 列时，把该列的值与本地匹配到的需披露依赖供应商、矩阵 SDK 名称和别名做一致性核对。该能力不要求所有 SDK 表格必须新增供应商列，只审查已经存在的供应商列。

验收：

- `scan.submissionMaterials.sdkDisclosureTableVendorMismatchIssues[]` 输出 `type`、`sdkName`、`vendorValue`、`expectedVendors[]`、`expectedNames[]`、`matchedDependency`、`otherDependencyMatches[]`、`row`、`tableFiles[]` 和 `tableRowCount`。
- 只有表格行已匹配到一个本地需披露依赖、供应商列存在且非空、该供应商值无法匹配当前依赖的供应商/矩阵别名时，才产生 vendor mismatch issue。
- 当供应商值命中另一个本地需披露依赖的供应商或别名时，`mismatchReason = "matches_other_dependency_vendor"`；否则为 `mismatchReason = "unexpected_vendor_value"`。
- 供应商列不一致产生 `submission.sdk_disclosure_table_vendor_mismatch` finding。
- 未提供供应商列不产生该 finding；无法匹配工程依赖的 SDK 行仍由 `submission.sdk_disclosure_table_dependency_mismatch` 负责；同一行命中多依赖仍由 `submission.sdk_disclosure_table_ambiguous` 负责。
- materials 的 `sdkDisclosureReview.tableVendorMismatchIssues[]` 输出供应商值、期望候选、匹配依赖、行证据和复核动作。
- 该能力只做本地静态一致性提示，不联网验证公司主体、不生成隐私政策、不上传材料、不判断最终合规。

### FR-18N 第三方 SDK 披露表格重复行

工具必须识别同一个本地需披露依赖对应的 SDK 在结构化披露表格中重复出现，且用途、数据类型和共享方式完全一致的情况。重复行不一定互相冲突，但会让上架/合规负责人无法判断唯一维护来源，也会提高旧模板残留和后续漏改风险。

验收：

- `scan.submissionMaterials.sdkDisclosureTableDuplicateRowIssues[]` 输出 `type`、`signature`、`repeatedColumns[]`、`valuesByColumn`、`sdkName`、`normalizedSdkName`、`matchedDependency`、`rows[]`、`tableFiles[]` 和 `tableRowCount`。
- 只有同一 SDK 名称归一化后相同、匹配到同一个本地需披露依赖、用途/数据类型/共享方式三个关键列都非空、非占位且归一化后完全一致时，才产生 duplicate-row issue。
- 重复行产生 `submission.sdk_disclosure_table_duplicate_row` finding。
- 内容不一致仍由 `submission.sdk_disclosure_table_conflict` 负责；不同 SDK 复用同一披露口径仍由 `submission.sdk_disclosure_table_copy_paste` 负责；空白或占位单元格仍由对应完整性/不可审查规则负责；同一行命中多依赖仍由 `submission.sdk_disclosure_table_ambiguous` 负责。
- materials 的 `sdkDisclosureReview.tableDuplicateRowIssues[]` 输出重复签名、匹配依赖、涉及行和合并/解释动作。
- 该能力只做本地静态一致性提示，不自动合并表格、不删除材料、不生成隐私政策、不上传材料、不判断最终合规。

### FR-19 配置资源引用存在性检查

工具必须从 `AppScope/app.json5`、`module.json5` 等配置中提取资源引用，并验证项目资源目录中是否存在对应文件或条目。

验收：

- `$string:app_name` 能匹配 `resources/base/element/string.json` 中的 `app_name`。
- `$profile:main_pages` 能匹配 `resources/base/profile/main_pages.json`。
- `$media:app_icon` 能匹配 `resources/base/media/app_icon.*`。
- 缺失资源引用产生 `config.resource_reference_missing` finding，证据包含引用文件、行号、资源类型和资源名。

### FR-20 外置第三方 SDK 风险矩阵

工具必须从本地数据文件加载第三方 SDK 风险矩阵，而不是只依赖代码中的硬编码正则。

SDK 风险矩阵的官方证据边界必须清晰：官方 HarmonyOS SDK、应用提交和开发者测试来源用于支撑平台能力、上架和真机验证约束；本地 `data/sdk-risk-matrix.json` 仍是工具维护的分类矩阵，不能伪称为官方矩阵。

验收：

- `data/sdk-risk-matrix.json` 存在并包含支付、推送、地图、WebView、文件/相册、统计/埋点、崩溃诊断和广告变现类第一批条目。
- 矩阵必须覆盖 Android Google Play Billing / BillingClient 依赖，并把它们归类为 `kind = iap`、`riskKind = commercial_iap`。
- 矩阵必须覆盖 Google Sign-In、AndroidX Credential Manager、Huawei Account Kit、Firebase Auth、Facebook Login 等账号登录/OAuth 依赖，并把它们归类为 `kind = account_auth`。
- 矩阵必须覆盖 Firebase Analytics、Firebase Crashlytics 和 Google Mobile Ads / AdMob 依赖，并分别归类为 `kind = analytics`、`kind = crash_reporting`、`kind = ads`，输出 analytics、crash_reporting、ads、advertising_id、device_identifier 等材料主题。
- `@cashier_alipay/cashiersdk` 命中矩阵，`dependencyDetails[*].source = "matrix"`。
- 矩阵命中的依赖生成 `dependency.sdk_matrix_risk` finding，包含 vendor、riskKind、topics 和建议。
- 未命中矩阵的依赖仍可走保守启发式分类，`source = "heuristic"`。
- `dependency.sdk_matrix_risk` 的 `sourceRefs` 同时包含内置矩阵、官方平台/提交/测试来源和真实反馈来源。
- `harmonyos-radar explain dependency.sdk_matrix_risk --json` 输出 `sourceSummary.hasOfficial = true`、`hasFieldFeedback = true`、`decisionGrade = "strong"`。

### FR-21 规则解释命令

开发者必须能通过规则 ID 查询规则原因和修复建议。

验收：

- `harmonyos-radar explain dependency.sdk_matrix_risk --json` 输出该规则的 `id`、`title`、`severity`、`area`、`reason`、`recommendation`、`impact`、`properties`。
- `harmonyos-radar explain <ruleId> --format markdown --out <file>` 可写出面向开发者阅读的规则解释材料。
- Markdown 输出包含规则 ID、标题、严重级别、领域、影响面、原因、建议、负责人、检查项、验收口径、来源和规则边界字段。
- `arkts.permission_mapping_gap` 和 `config.module_entry_files` 的 explain 输出必须带专门 remediation，避免高摩擦规则退回泛化建议。
- 不存在的规则 ID 返回非 0 并输出明确错误。

### FR-22 baseline 对比

工具必须支持以历史 JSON 报告为基线，标记当前风险是新增还是已存在，并让 CI 只拦新增风险。

验收：

- `scan --baseline baseline.json --json` 输出 `baseline` 汇总。
- 每条 finding 包含 `fingerprint` 和 `baselineStatus`。
- 使用同一项目报告作为 baseline 再扫描同一项目时，`baseline.newFindings = 0`。
- `--baseline baseline.json --fail-on high` 在无新增高风险时退出码为 0，即使当前报告仍有历史高风险。

### FR-23 团队配置文件

工具必须支持通过配置文件调整规则策略，让不同团队可以在不改代码的情况下接入 CI。

验收：

- `scan --config examples/team-ci-config.json --json` 能读取配置。
- 配置中 `rules.<ruleId>.enabled = false` 时，该规则不进入 findings。
- 配置中 `rules.<ruleId>.severity = "medium"` 时，finding 严重级别被覆盖，并保留 `originalSeverity`。
- 配置中的 `failOn` 可作为默认失败阈值；CLI `--fail-on` 优先级高于配置。
- 未知规则 ID 或非法 severity 返回非 0。

### FR-24 初始化命令

工具必须提供 `init` 命令，帮助团队一次生成配置模板和当前风险 baseline。

验收：

- `harmonyos-radar init <projectPath> --json` 输出初始化摘要。
- 默认生成 `harmonyos-radar.config.json` 和 `harmonyos-radar-baseline.json`。
- baseline 必须来自真实扫描结果，包含 findings、summary、scan。
- 输出文件已存在且未传 `--force` 时返回非 0。
- `--config-out`、`--baseline-out`、`--force` 可用。

### FR-25 发布包边界

工具必须能生成可审计的 npm tarball，且发布包只包含运行 CLI 所需文件、样例工程和必要说明文档。

验收：

- `npm pack --dry-run --json` 返回 0。
- `npm run release:check` 返回 0，并聚合语法检查、CLI 测试、来源注册表审计、来源覆盖门禁、pack dry-run 和安装后 release smoke。
- tarball 包含 `bin/harmonyos-radar.js`、`src/cli.js`、`src/scanner.js`、`src/rules.js`、`src/reporters.js`、`src/jsonLike.js`、`data/sdk-risk-matrix.json`。
- tarball 包含 `CHANGELOG.md`、发布检查清单和 SDD 文档，方便安装包被交接和审计。
- tarball 不包含 `tmp-*`、`tests/`、测试报告、测试 baseline 或本地临时目录。
- `doctor --json` 输出 `packageName`、`bin`、`version`、`ruleCount` 和 `sourceCount`，用于安装后烟测证明运行入口正确。
- 测试用输出必须写到系统临时目录，不能污染项目根目录。
- `npm run --silent release:smoke -- --json` 可运行，并在临时 consumer 项目中安装刚打出的 tarball。
- 发布烟测必须调用安装后的 `harmonyos-radar` 二进制，而不是直接调用源码路径。
- 发布烟测必须覆盖 `doctor --json`、`manifest --json`、`sources verify --json`、真实样例 `scan --json`、真实样例 `materials --json`、`sources coverage --json --fail-on-gaps`、安装后 JSON 错误契约、closed stdout 管道契约、包文件边界、发布门禁声明、CHANGELOG 版本一致性和 SDD 文档非空检查。
- 发布烟测完成后必须确认仓库根目录没有 `.tgz`、`tmp-*`、生成报告、SARIF、action-plan 或 materials 残留。

### FR-26 CI 初始化

工具必须能在 `init` 阶段生成团队可提交的 CI 工作流，帮助开发者把扫描结果纳入日常合入门禁。

验收：

- `harmonyos-radar init <projectPath> --ci github --json` 生成 `.github/workflows/harmonyos-radar.yml`。
- `harmonyos-radar init <projectPath> --ci gitee --json` 生成 `.workflow/harmonyos-radar.yml`。
- `--ci all` 同时生成 GitHub 与 Gitee 工作流。
- 工作流命令必须先生成 `harmonyos-source-coverage.json`，再生成 `harmonyos-radar-report.json`、`harmonyos-action-plan.md`、`harmonyos-radar.sarif`。
- 第一条阻断命令必须包含 `sources coverage`、`--json`、`--fail-on-gaps`、`--out harmonyos-source-coverage.json`，确保规则来源证据退化时 CI 先失败。
- 最后一个项目风险阻断命令必须包含 `scan .`、`--config harmonyos-radar.config.json`、`--baseline harmonyos-radar-baseline.json`、`--format sarif`、`--out harmonyos-radar.sarif`、`--fail-on high`。
- 默认生成的 `harmonyos-radar.config.json` 必须把 `dependency.lockfile_coverage` 与 `dependency.lockfile_consistency` 配置为 `severity = high`，让 CI 拦截新增锁文件问题。
- GitHub 工作流必须使用 `actions/upload-artifact` 上传来源覆盖 JSON、扫描 JSON、action-plan 和 SARIF 产物，并使用 `github/codeql-action/upload-sarif` 上传 SARIF。
- CI 文件已存在且未传 `--force` 时返回非 0。
- 当 `--config-out` 或 `--baseline-out` 指向项目目录外时，`--ci` 必须失败，避免生成不可运行流水线。
- `--json` 输出必须包含 `ciFiles` 清单。

### FR-27 自生成文件隔离

工具生成的配置、baseline、来源覆盖报告、JSON 报告、行动计划、SARIF 和 CI 工作流不能被后续扫描当成业务代码或上架材料。

验收：

- `init <projectPath> --ci all --json` 后，立刻运行 `scan <projectPath> --baseline <projectPath>/harmonyos-radar-baseline.json --json`，`baseline.newFindings = 0`。
- 扫描器忽略 `.github/workflows/harmonyos-radar.yml` 和 `.workflow/harmonyos-radar.yml`。
- 扫描器忽略 `harmonyos-radar.config.json`、`harmonyos-radar-baseline.json`、`harmonyos-source-coverage.json`、`harmonyos-radar-report.json`、`harmonyos-action-plan.md`、`harmonyos-radar.sarif`、`harmonyos-materials.json`、`harmonyos-materials.md`、`flutter-migration-tasks.jsonl`、`flutter-migration-tasks.csv`、`flutter-task-owners.json`、`flutter-task-owners-template.json`、`flutter-task-owner-readiness.jsonl`、`flutter-task-owner-readiness.csv`、`flutter-task-evidence.json`、`flutter-task-evidence-template.json`、`flutter-task-evidence-readiness.jsonl`、`flutter-task-evidence-readiness.csv`、`react-native-migration-tasks.jsonl`、`react-native-migration-tasks.csv`、`react-native-task-owners.json`、`react-native-task-owners-template.json`、`react-native-task-owner-readiness.jsonl`、`react-native-task-owner-readiness.csv`、`react-native-task-evidence.json`、`react-native-task-evidence-template.json`、`react-native-task-evidence-readiness.jsonl`、`react-native-task-evidence-readiness.csv`、`react-native-task-readiness.jsonl`、`react-native-task-readiness.csv`、`deveco-build-log-tasks.jsonl`、`deveco-build-log-tasks.csv`、`deveco-build-log-owner-workload.jsonl`、`deveco-build-log-owner-workload.csv`、`deveco-build-log-task-owners.json`、`deveco-build-log-task-owners-template.json`、`deveco-build-log-task-owner-readiness.jsonl`、`deveco-build-log-task-owner-readiness.csv`、`deveco-build-log-task-evidence.json`、`deveco-build-log-task-evidence-template.json`、`deveco-build-log-task-evidence-readiness.jsonl`、`deveco-build-log-task-evidence-readiness.csv`、`deveco-build-log-task-readiness.jsonl`、`deveco-build-log-task-readiness.csv`、`android-validation-tasks.jsonl`、`android-validation-tasks.csv`、`android-validation-task-readiness.jsonl`、`android-validation-task-readiness.csv`、`android-validation-task-owners.json`、`android-validation-task-owners-template.json`、`android-validation-task-owner-readiness.jsonl`、`android-validation-task-owner-readiness.csv`、`android-validation-task-evidence.json`、`android-validation-task-evidence-template.json`、`android-validation-task-evidence-readiness.jsonl`、`android-validation-task-evidence-readiness.csv`、`materials-bundle-manifest.json`、`materials-handoff-bundle`、`compare.md`、`history.md`、`portfolio.md`、`portfolio.jsonl`、`portfolio.csv`、`portfolio-owner-workload.jsonl`、`portfolio-owner-workload.csv`、`portfolio-owner-readiness.jsonl`、`portfolio-owner-readiness.csv`、`portfolio-bundle-manifest.json`、`portfolio-owners.json` 和 `portfolio-owners-template.json`。

### FR-28 接入完整性验证

工具必须提供 `verify` 命令，帮助团队在提交配置、baseline 和 CI 工作流前确认本地接入真实可用。

验收：

- `harmonyos-radar verify <projectPath> --json` 可运行。
- 默认读取 `<projectPath>/harmonyos-radar.config.json` 和 `<projectPath>/harmonyos-radar-baseline.json`。
- `--config`、`--baseline`、`--max-files` 可用。
- 当前规则库来源证据门禁失败时返回非 0，并输出 `sources.coverage_gate` 失败 check。
- config 缺失、baseline 缺失、baseline 非 JSON、baseline 缺少真实 `findings`/`summary`/`scan` 时返回非 0，并输出失败 check。
- config 缺少依赖锁文件 high 门禁，或显式禁用 `dependency.lockfile_coverage` / `dependency.lockfile_consistency` 时返回非 0，并输出 `config.lockfile_gate` 失败 check。
- 使用 config/baseline 进行真实扫描；当 `baseline.newFindings = 0` 时通过对应 check。
- 若存在 GitHub Actions 工作流，必须检查来源覆盖门禁、config/baseline 引用、JSON/action-plan/SARIF 产物命令、SARIF `--fail-on high`、artifact 上传和 SARIF 上传步骤。
- 若存在 Gitee Go 工作流，必须检查来源覆盖门禁、config/baseline 引用、JSON/action-plan/SARIF 产物命令和 SARIF `--fail-on high`。
- `verify --json` 输出 `ok`、`summary`、`checks[]`、`recommendations[]`，且不混入日志。
- 存在任一失败 check 时退出码非 0；只有 warn 时不阻断。

### FR-29 规则来源可追溯

工具必须把规则判断背后的官方资料、开发者反馈和内置矩阵来源结构化输出，避免规则只表现为工具自己的主观判断。

验收：

- 项目包含 `data/source-registry.json`，每个来源包含 `id`、`type`、`title`、`url`、`use`。
- 每条规则至少包含一个 `sourceRefs`。
- `rules --json` 输出每条规则的 `sourceRefs[]` 和解析后的 `sources[]`。
- `explain <ruleId> --json` 输出该规则的 `sourceRefs[]` 和 `sources[]`。
- `scan --json` 的每条 finding 输出 `sourceRefs[]` 和 `sources[]`。
- Markdown 与 action-plan 输出每条 finding 的来源摘要。
- SARIF `tool.driver.rules[*].properties` 和 `results[*].properties` 保留 `sourceRefs` 与 `sources`。
- 测试必须验证所有规则引用的来源 ID 都存在于注册表；未知来源 ID 不能静默通过。

### FR-30 来源质量分级

工具必须对来源本身做质量分级，让开发者区分规范性依据、实现参照、开发者反馈和内部启发式判断。

验收：

- `data/source-registry.json` 中每个来源包含 `evidenceStrength`、`reviewedAt`、`scope[]`。
- `evidenceStrength` 只允许 `normative`、`implementation`、`field_report`、`heuristic`。
- `rules --json`、`explain --json` 和 `scan --json` 输出 `sourceSummary`。
- `sourceSummary` 包含 `types`、`evidenceStrengths`、`strongestEvidence`、`hasOfficial`、`hasFieldFeedback`、`decisionGrade`。
- `decisionGrade` 只允许 `strong`、`moderate`、`exploratory`。
- Markdown、action-plan 输出显示来源等级。
- SARIF `tool.driver.rules[*].properties` 和 `results[*].properties` 保留 `sourceSummary`。
- 测试必须验证每条规则的 `sourceSummary` 能由其 `sources` 推导，不能手写不一致摘要。

### FR-31 来源注册表审计命令

工具必须提供 `sources` 命令，让开发者独立审计来源注册表，而不是只能在规则输出里间接看到来源。

验收：

- `harmonyos-radar sources --json` 可运行。
- 输出包含 `sources[]` 与 `summary`。
- 每个来源包含 `ruleIds[]`、`ruleCount` 和 `productRefs[]`，能反查被哪些规则或产品能力使用。
- `harmonyos-radar sources verify --json` 可运行。
- `sources verify` 离线检查来源 ID 唯一、字段完整、枚举值合法、规则来源引用存在、每条规则至少有来源、来源至少被规则或产品能力使用。
- `sources verify` 输出 `ok`、`summary`、`checks[]`、`recommendations[]`。
- 存在 fail check 时退出码非 0；只有 warn 时退出码为 0。
- 未被规则或产品能力引用的来源输出 warn，便于清理调研来源或补规则。
- `harmonyos-radar sources coverage --json` 可运行，输出每条规则的 `hasOfficial`、`hasFieldFeedback`、`decisionGrade`、`sourceRefs` 和 `sourceTypes`。
- `harmonyos-radar sources coverage --format markdown --out <file>` 可运行，输出真实反馈来源、规则证据缺口和规则覆盖明细。
- `harmonyos-radar sources coverage --json --fail-on-gaps` 可运行，并在当前发布规则集无缺口时返回 0。
- `hasFieldFeedback` 只允许由社区来源或仓库 issue 来源触发；普通样例仓库只能作为 implementation 佐证。
- `sources coverage` 必须列出缺少官方依据、缺少真实反馈佐证和 exploratory 级规则，帮助后续调研优先级排序。
- `sources coverage` 必须输出 `researchTasks[]`，把缺口转成可执行调研任务；每个任务包含 `taskId`、`priority`、`ruleId`、`gapTypes[]`、`suggestedChannels[]` 和 `queries[]`。
- `sources coverage` 必须输出 `gate.ok`、`gate.failedChecks[]` 和 `gate.checks[]`；缺少官方依据、缺少真实反馈、存在 exploratory 规则或存在调研任务时门禁失败。
- 传入 `--fail-on-gaps` 且 `gate.ok = false` 时，命令返回非 0；若使用 `--out`，仍应写出覆盖报告供 CI 留存。
- 缺少官方依据且严重级别为 high/critical 的任务优先级为 P0；缺少真实反馈且严重级别为 high/critical 的任务优先级为 P1；medium/low 缺口为 P2。
- 当 `dependency.sdk_matrix_risk` 已有官方平台约束来源和真实反馈来源时，不应再出现在 `gaps.missingOfficial`，也不应再生成 `P0 research.dependency_sdk_matrix_risk`。
- 当前发布规则集应补齐 P2 真实反馈缺口：`project.harmony_structure`、`dependency.version_reproducibility`、`dependency.lockfile_coverage`、`dependency.lockfile_consistency` 不应出现在 `gaps.missingFieldFeedback`，`researchTasks[]` 应为空。
- high/critical 规则一旦补入真实反馈来源，`rules --json`、`explain --json`、`scan --json`、Markdown、action-plan 和 SARIF 都必须透传该来源，不能只在 coverage 中显示。
- 新增真实反馈来源必须是可复核链接，例如 Gitee issue、华为/OpenHarmony 开发者论坛、DCloud/V2EX/其他开发者社区问题页；普通代码仓库首页不得算作真实反馈。

### FR-32 Android 原生迁移入口扫描

工具必须能扫描 Android 原生项目的迁移源事实，避免只对已经改成鸿蒙工程的项目有价值。

验收：

- `harmonyos-radar scan examples/android-native --json` 可运行。
- 扫描器识别 `Android` 技术栈，并记录 `AndroidManifest.xml`、`build.gradle` / `build.gradle.kts` 等关键文件。
- 扫描事实包含 `androidManifest.packageName`、`androidManifest.permissions[]`、`androidManifest.components[]`、`gradleDependencies[]`。
- Manifest 中的 `uses-permission` 进入权限清单，并带 `platform = "android"`，但不能触发鸿蒙 `permission.sensitive_missing_metadata`。
- Android 敏感权限触发独立规则 `android.manifest_sensitive_permissions`。
- Manifest 中 `exported=true` 或包含 `intent-filter` 的 Activity/Service/Receiver/Provider 触发独立规则 `android.component_entrypoint_migration`。
- `android.component_entrypoint_migration` finding 必须输出组件类型、名称、`exported`、intent-filter 数和迁移动作，用于把启动入口、服务、广播回调或 provider 共享边界转成鸿蒙侧 Ability/Extension/任务/事件/存储替代清单。
- Manifest 中 Service、Receiver、Provider 即使未 exported、未包含 intent-filter，也触发独立规则 `android.background_component_migration`。
- `android.background_component_migration` finding 必须输出组件类型、名称、`exported`、intent-filter 数、迁移风险分类和迁移动作，用于把后台任务、推送/支付回调、广播事件和 provider 数据共享边界转成鸿蒙侧任务、事件、Extension、通知或存储替代清单。
- Manifest 中带 `ACTION_VIEW`、`BROWSABLE`、`<data>` scheme/host/path 或 `android:autoVerify` 的 intent-filter 必须进入 `androidDeepLinks[]`。
- Android 深链/App Links 信号触发独立规则 `android.deep_link_migration`。
- `android.deep_link_migration` finding 必须输出组件、scheme、host、path、autoVerify、BROWSABLE、迁移风险和迁移动作，用于把外部唤起、OAuth/登录回跳、支付回跳、营销链接和域名验证转成鸿蒙侧链接/路由/验收清单。
- Android 深链/App Links 入口存在但本地源码缺少 Intent URI 接收，以及 URI 参数解析、路由分发、scheme/host allowlist、OAuth callback、支付 callback、错误回退或 App Links 域名验证记录中的至少一类后续闭环信号时，必须触发 `android.deep_link_validation_evidence`，并进入 materials 的深链 `validationReview`。
- `android.deep_link_validation_evidence` finding 必须输出触发深链、期望信号、已发现信号、证据文件和复核动作；该规则不打开深链、不访问域名、不验证 Digital Asset Links、不执行 OAuth/支付回调、不读取 token、不判断路由正确性、不替开发者提交应用。
- Android 账号登录/OAuth 依赖或登录回跳深链必须触发独立规则 `identity.account_auth_migration`。
- `identity.account_auth_migration` finding 必须输出账号 SDK、供应商、riskKind、topics、OAuth/登录回跳证据和迁移动作，用于把 Google Sign-In、Credential Manager、Huawei Account Kit、Firebase Auth、Facebook Login 等账号能力转成鸿蒙侧账号提供方、回调、token/session、退出/撤销授权、隐私披露和真机登录验收清单。
- Android Manifest 分享接收入口或源码分享调用必须进入 `androidShareIntents[]`。
- `android.share_intent_migration` finding 必须输出 ACTION_SEND/ACTION_SEND_MULTIPLE、Sharesheet、EXTRA_STREAM、FileProvider、URI 授权、MIME 类型、风险分类和迁移动作，用于把 Android 分享发送/接收、文件 URI 授权和接收端兼容转成鸿蒙侧分享/接收/沙箱文件/真机验收清单。
- Android 分享/系统 Intent 入口存在但本地源码没有同时出现至少一类发送/接收闭环信号（无接收端降级、分享结果/取消处理或接收 payload 解析）、至少一类数据/URI 治理信号（URI 授权生命周期、MIME/大小校验或多附件处理）和目标真机分享矩阵证据时，必须触发 `android.share_intent_validation_evidence`，并进入 materials 的分享 `validationReview`。
- `android.share_intent_validation_evidence` finding 必须输出触发分享信号、期望信号、已发现信号、证据文件和复核动作；该规则不执行分享、不探测接收端、不打开或上传文件、不读取分享内容、不判断接收端一定兼容、不生成 HarmonyOS 分享代码。
- Manifest 通知/推送权限、push/notification/messaging Service 或 Receiver、Gradle 推送 SDK 依赖必须进入 `androidNotificationSignals[]`。
- Android 通知/推送信号触发独立规则 `android.notification_push_migration`。
- `android.notification_push_migration` finding 必须输出信号类型、名称、证据文件、风险分类和迁移动作，用于把通知授权、推送 SDK 替代、离线消息、点击跳转、前后台回调和真机验证拆成专项迁移清单。
- Android 通知/推送权限、push 组件或推送 SDK 依赖存在但本地源码没有同时出现至少一类交付信号（push token 获取/上传、消息接收、通知渠道、通知展示或点击跳转）、至少一类韧性治理信号（通知权限状态处理、token 生命周期绑定、重复消息幂等、离线/弱网重试补偿或点击 payload 校验）和目标真机通知/推送矩阵证据时，必须触发 `android.notification_push_validation_evidence`，并进入 materials 的通知/推送 `validationReview`。
- `android.notification_push_validation_evidence` finding 必须输出触发目标、期望信号、期望组合、已发现信号、触发信号、证据文件和复核动作；该规则不发送推送、不注册厂商云、不读取或导出 push token、不探测设备权限或通知开关。
- ArkTS `@ohos.notificationManager`、Notification Kit 或 `notificationManager.*` 通知入口必须以 `sourceLanguage = "arkts"` 进入通知/推送扫描事实，并保留 `arktsApiUsage` 的模块、符号、文件和行号。
- ArkTS 通知/推送入口存在但本地源码缺少通知展示、点击路由、关闭通知降级、离线弱网/重复消息治理和目标真机通知/推送矩阵证据时，必须触发 `arkts.notification_push_validation_evidence`，并进入 materials 通知/推送 `validationReview` 和 `androidValidationTasks[]` 交接任务。
- `arkts.notification_push_validation_evidence` 只读取本地 ArkTS/TS 源码，不发送推送、不注册厂商云、不读取或导出 push token、不探测设备通知开关、不创建外部工单、不替开发者提交应用。
- ArkTS `@ohos.web.webview`、`@kit.ArkWeb`、`WebviewController` 或 `Web(...)` 入口必须以 `sourceLanguage = "arkts"` 进入 WebView/ArkWeb 扫描事实，并保留 `arktsApiUsage` 的模块、符号、文件和行号。
- ArkTS WebView/ArkWeb 入口存在但本地源码缺少导航 allowlist、JSBridge 校验、文件选择回调、下载处理、cookie/session 清理同步、Web/ArkWeb 安全硬化或错误恢复信号时，必须触发 `arkts.webview_validation_evidence`，并进入 materials WebView/ArkWeb `validationReview` 和 `androidValidationTasks[]` 交接任务。
- `arkts.webview_validation_evidence` 只读取本地 ArkTS/TS 源码，不执行 WebView/ArkWeb、不访问 URL、不调用 JavaScript、不上传或下载文件、不读取 cookie/token、不创建外部工单、不替开发者完成 ArkWeb 接入或上架审核。
- Android WebView/JSBridge、文件上传、下载、cookie/session 或 mixed-content 信号存在但本地源码缺少导航 allowlist、JSBridge 校验、文件选择回调、下载处理、cookie/session 清理同步或 WebView 安全硬化信号时，必须触发 `android.webview_validation_evidence`，并进入 materials 的 WebView `validationReview`。
- `android.webview_validation_evidence` finding 必须输出触发 WebView 信号、期望信号、已发现信号、证据文件和复核动作；该规则不执行 WebView、不访问网络、不调用 JavaScript、不上传/下载文件、不读取 cookie/token、不输出安全合规结论。
- Android 地图 SDK/MapView 依赖或源码信号必须进入 `androidMapSignals[]`。
- Android 地图 SDK/MapView 信号触发独立规则 `android.map_sdk_migration`。
- `android.map_sdk_migration` finding 必须输出地图 SDK 依赖、MapView/GoogleMap、Marker/Overlay、Camera/Viewport、地图 UI、证据文件、风险分类和迁移动作，用于把地图服务开通、地图渲染、交互、第三方 SDK 披露和目标真机地图矩阵拆成专项迁移清单。
- Android 地图 SDK/MapView 入口存在但本地源码没有满足生命周期/加载/错误兜底信号、Marker/Overlay 或 Camera/Viewport 校验信号、弱网/离线/目标真机地图矩阵证据组合时，必须触发 `android.map_validation_evidence`，并进入 materials 的地图 `validationReview`。
- `android.map_validation_evidence` finding 必须输出触发地图信号、期望组合、已发现信号、缺失信号、证据文件和复核动作；该规则不运行地图 SDK、不请求定位、不访问地图服务、不探测 GMS/HMS、不生成 HarmonyOS 地图代码。
- Provider 的 `authorities`、`exported`、`readPermission`、`writePermission`、`grantUriPermissions` 和 `path-permission` 数量必须进入 `androidProviderBoundaries[]`。
- Android Provider 数据边界信号触发独立规则 `android.provider_data_boundary_migration`。
- `android.provider_data_boundary_migration` finding 必须输出 Provider 名称、authorities、读写权限、URI 授权、风险分类和迁移动作，用于把 Android ContentProvider 数据共享边界映射到鸿蒙侧存储、共享、权限和真机验证方案。
- Android 存储/媒体权限、Provider URI 分享边界和文件类 Gradle 依赖必须进入 `androidStorageSignals[]`。
- Android 存储/文件信号触发独立规则 `android.storage_file_migration`。
- `android.storage_file_migration` finding 必须输出信号类型、名称、数据主题、证据文件、风险分类和迁移动作，用于把 Android 外部存储、媒体访问、文件导入导出和 URI 分享映射到鸿蒙侧文件、相册、沙箱、共享和隐私材料方案。
- Android 存储权限、Provider URI 分享或文件/媒体依赖存在但本地源码缺少 Content URI 输入/输出流、应用私有目录或 MediaStore scoped 写入核心信号，或缺少 URI 权限生命周期、Provider 授权处理、MIME/大小校验、导入导出错误恢复等配套治理信号时，必须触发 `android.storage_file_validation_evidence`，并进入 materials 的存储/文件 `validationReview`。
- `android.storage_file_validation_evidence` finding 必须输出触发目标、期望信号、已发现信号、证据文件和复核动作；该规则不读取文件、不打开相册、不触发权限弹窗、不执行上传/下载、不输出隐私合规结论、不替开发者提交应用。
- ArkTS `@ohos.file.fs`、`@ohos.file.photoAccessHelper`、`photoAccessHelper.getPhotoAccessHelper(...)`、`fs.openSync(...)`、Picker 或文件/媒体访问入口必须以 `sourceLanguage = "arkts"` 进入存储/文件扫描事实，并保留 `arktsApiUsage` 的模块、符号、调用类型、文件和行号。
- ArkTS 文件/媒体入口存在但本地源码缺少沙箱读写、Picker/媒体结果处理、MIME/大小校验、取消/权限拒绝/空间不足/导入导出错误恢复或目标真机文件/媒体矩阵证据时，必须触发 `arkts.storage_file_validation_evidence`，并进入 materials 存储/文件 `validationReview` 和 `androidValidationTasks[]` 交接任务。
- `arkts.storage_file_validation_evidence` 只读取本地 ArkTS/TS 源码，不执行 SDK、不打开文件或相册、不触发权限弹窗、不访问 URL、不上传或下载文件、不读取 cookie/token/session、不创建外部工单、不替开发者完成文件/媒体接入或提交审核。
- Android Camera 权限、READ_MEDIA/选择性媒体权限、Photo Picker、ActivityResult 相机/媒体选择、系统相机 Intent、ACTION_PICK/GET_CONTENT/OPEN_DOCUMENT、CameraX、MediaStore、EXIF 和媒体依赖必须进入 `androidMediaSignals[]`。
- Android 相机/相册/媒体选择信号触发独立规则 `android.media_picker_migration`。
- Android 相机/相册/媒体选择入口存在但本地源码没有同时出现至少一类核心处理信号（ActivityResult 回调处理、拍摄输出 URI、CameraX 生命周期或媒体 URI 处理）和至少一类治理/恢复信号（EXIF 隐私处理、MIME/大小校验或取消/错误恢复）时，必须触发 `android.media_picker_validation_evidence`，并进入 materials 的相机/相册/媒体选择 `validationReview`。
- `android.media_picker_validation_evidence` finding 必须输出触发媒体信号、期望信号、已发现信号、证据文件和复核动作；该规则不打开相机、不读取照片/视频、不触发权限弹窗、不上传媒体、不抽取 EXIF 内容、不输出隐私合规结论、不替开发者提交应用。
- Android WorkManager、AlarmManager、JobScheduler、JobService、前台服务、开机重建、精确闹钟、唤醒锁、电池优化豁免和 AndroidX WorkManager 依赖必须进入 `androidBackgroundTaskSignals[]`。
- Android 后台任务调度信号触发独立规则 `android.background_task_migration`。
- Android 后台任务调度入口存在但本地源码没有同时出现至少一类调度/结果信号（Worker 结果/重试/退避或唯一任务幂等）、至少一类系统状态/生命周期信号（约束不可满足降级、精确闹钟拒绝降级、PendingIntent 取消/更新、开机/升级重排队、前台服务通知生命周期或电池/Doze 治理）和目标真机后台任务矩阵证据时，必须触发 `android.background_task_validation_evidence`，并进入 materials 的后台任务 `validationReview`。
- `android.background_task_validation_evidence` finding 必须输出触发后台任务信号、期望信号、已发现信号、证据文件和复核动作；该规则不执行后台任务、不设置闹钟、不调度 Job、不触发开机广播、不探测电池优化状态、不发送通知、不生成 HarmonyOS 后台任务代码。
- `android.media_picker_migration` finding 必须输出信号类型、API/权限/依赖、媒体主题、证据文件、风险分类和迁移动作，用于把拍照、录像、相册选择、媒体 URI、元数据隐私、权限授权/拒绝、取消和真机兼容映射到鸿蒙侧相机、相册、Picker、媒体库或文件沙箱方案。
- Android 工程触发 `stack.android`，提示建立权限、组件、SDK 和真机路径迁移清单。
- Gradle 依赖坐标复用外置 SDK 风险矩阵；支付、IAP/订阅、地图 SDK/MapView、定位、推送、统计/埋点、崩溃诊断和广告变现类依赖应进入 `dependencyDetails`，并能触发对应 SDK/能力风险。
- `com.google.android.gms:play-services-maps` 必须命中矩阵 `google-maps-android`，输出 `kind = "map"`、`riskKind = "map_sdk_runtime"`、vendor、topics 和地图迁移动作。
- `com.google.android.gms:play-services-location` 必须命中矩阵 `google-play-services-location`，输出 `kind = "location"`、`riskKind = "fused_location_runtime"`、vendor、topics 和定位验收动作，不能退回 heuristic。
- `com.google.firebase:firebase-analytics`、`com.google.firebase:firebase-crashlytics` 和 `com.google.android.gms:play-services-ads` 必须分别命中矩阵 `firebase-analytics`、`firebase-crashlytics` 和 `google-mobile-ads`，输出 vendor、riskKind、topics、披露建议和 `统计/埋点`、`崩溃诊断`、`广告变现` 能力；该能力只做本地依赖识别，不执行 SDK、不读取广告标识、不上传埋点或崩溃日志。
- Android Google Play Billing / BillingClient 依赖必须触发 `commercial.iap`、`dependency.payment_sdk`、`dependency.sdk_matrix_risk` 和 materials 的 `iap-readiness` 检查清单。
- Android Google Play Billing / BillingClient 依赖存在但缺少本地购买闭环信号时，必须触发 `commercial.iap_validation_evidence`，并进入 materials 的 IAP `validationReview`。
- ArkTS `@kit.IAPKit`、`iap.createPurchase(...)` 或同类 IAP/Purchase Kit 入口存在但缺少本地购买闭环证据组合时，必须触发 `arkts.iap_validation_evidence`，并进入 materials 的 IAP `validationReview` 和 `category = "iap"` 的 validation task；该规则不得误触发 Android BillingClient validation finding。
- Android 账号登录/OAuth 依赖必须触发 `identity.account_auth_migration`、`dependency.sdk_matrix_risk` 和 materials 的 `accountAuthChecklist[]`；ArkTS `@kit.AccountKit` 账号 API 必须进入同一账号交接清单并保留 ArkTS API 证据。
- Android 账号登录/OAuth 依赖、登录回跳或 ArkTS `@kit.AccountKit` 账号 API 存在但缺少本地登录闭环信号时，必须触发 `identity.account_auth_validation_evidence`，并进入 materials 的账号 `validationReview`。
- Android 通知/推送入口存在但缺少本地交付信号、韧性治理信号和目标真机矩阵组合证据时，必须触发 `android.notification_push_validation_evidence`，并进入 materials 的通知/推送 `validationReview`。
- Android WebView 入口存在但缺少本地迁移闭环信号时，必须触发 `android.webview_validation_evidence`，并进入 materials 的 WebView `validationReview`。
- Android 后台任务入口存在但缺少本地调度、系统状态、生命周期和真机矩阵闭环证据时，必须触发 `android.background_task_validation_evidence`，并进入 materials 的后台任务 `validationReview`。
- Android 分享/系统 Intent 信号必须触发 `android.share_intent_migration` 和 materials 的 `androidShareIntents[]`。
- Android 分享/系统 Intent 入口存在但缺少本地发送/接收、授权、校验、多附件和真机矩阵闭环证据时，必须触发 `android.share_intent_validation_evidence`，并进入 materials 的分享 `validationReview`。
- 新增 Android 规则必须有 `sourceRefs`，来源注册表审计必须通过。

### FR-32A JSON5-like 配置解析稳健性

工具必须稳定读取 DevEco/HarmonyOS 常见 JSON5-like 配置文件，避免真实工程因为注释、单引号、尾逗号或裸 key 被误判为缺配置。

验收：

- `parseJsonLike` 支持行注释、块注释、单引号字符串、尾逗号和裸 key。
- 注释、尾逗号和裸 key 只能在字符串外被处理；字符串里的 `//`、`/* ... */`、`,`、`}`、`]` 和引号必须保留原义。
- `parseJsonLike` 不执行 JavaScript，不允许函数、表达式或动态配置求值。
- 现有 `app.json5`、`module.json5`、`build-profile.json5`、`oh-package.json5` 解析链路继续复用该解析器，并保持扫描、材料、profile 和 release smoke 可运行。

### FR-33 迁移与上架材料清单

工具必须提供 `materials` 命令，把扫描事实转成权限说明、第三方 SDK 清单、SDK 具名披露检查、SDK 本地源码运行时信号、SDK 运营/诊断/广告交接清单、HarmonyOS 工程结构就绪性、DevEco/Hvigor 构建日志问题、修复交接任务与 owner workload 负载视图、支付/IAP 检查项、ArkTS IAP/Purchase Kit 闭环复核、账号登录/OAuth 迁移清单、ArkTS 账号 API 交接清单与账号闭环证据复核、WebView/ArkWeb 迁移清单与 Android/ArkTS 闭环复核、通知/推送迁移清单与 Android/ArkTS 闭环复核、ArkTS 音频/麦克风闭环复核、ArkTS 网络请求闭环复核、Android 组件迁移清单、Android 深链/App Links 迁移清单、Android 分享/系统 Intent 迁移清单与闭环证据复核、Android Provider 数据边界清单、Android 后台任务调度迁移清单与闭环证据复核、Android/ArkTS 存储/文件迁移清单与闭环证据复核、Android/ArkTS 相机/相册/媒体选择迁移清单与闭环证据复核、Android/ArkTS 蓝牙/BLE/NFC/扫码设备能力迁移清单与闭环证据复核和 Android/ArkTS 闭环验证任务，供团队继续补齐材料。

验收：

- `harmonyos-radar materials <projectPath> --json` 可运行。
- `harmonyos-radar materials <projectPath> --format markdown --out <file>` 可运行。
- `harmonyos-radar materials <projectPath> --format flutter-migration-tasks-jsonl --out <file>` 可运行，并输出一行一个 Flutter 插件 / Platform Channel 迁移任务。
- `harmonyos-radar materials <projectPath> --format flutter-migration-tasks-csv --out <file>` 可运行，并输出可导入表格的一行一个 Flutter 插件 / Platform Channel 迁移任务 CSV。
- `harmonyos-radar materials <projectPath> --format flutter-channel-contracts-jsonl --out <file>` 可运行，并输出一行一个 `flutter_channel_contract`，`schemaVersion = "flutter-channel-contract.v1"`，包含 Dart channel/PlatformView 证据、OHOS 实现证据、`implementationReady`、`contractState`、`registrationReady`、`targetDeviceEvidenceReady`、`apiSurfaceApplicable`、`apiSurfaceReady`、`apiSurfaceState`、`dartApiSurface[]`、`ohosApiSurface[]`、`apiSurfaceMissingMethods[]`、`apiSurfaceReviewState`、`apiSurfaceCapabilityHints[]`、`apiSurfacePrivacyTopicHints[]`、`apiSurfaceReviewActions[]`、reviewChecklist、testMatrix 和 offline/no-auth/no-writeback 边界。
- `harmonyos-radar materials <projectPath> --format flutter-channel-contracts-csv --out <file>` 可运行，并输出可导入表格的一行一个 Flutter channel contract CSV；ready/gap 合同状态必须能由 `implementation_evidence_found` / `missing_ohos_implementation`、`api_surface_matched` / `missing_ohos_api_surface`、`review_hints_found` / `no_privacy_topic_hint` 等稳定值脚本化消费。
- Flutter migration task 行必须能回链 `channelContractId`、`channelContractState`、`channelImplementationReady`、`channelImplementationKinds`、`apiSurfaceReady`、`apiSurfaceState`、`dartApiSurfaceRefs[]`、`ohosApiSurfaceRefs[]`、`apiSurfaceReviewState`、`apiSurfaceCapabilityHints[]`、`apiSurfacePrivacyTopicHints[]` 和 `apiSurfaceReviewActions[]`，帮助负责人从迁移任务直接定位 Dart API、OHOS handler 缺口以及权限/隐私材料复核提示。
- `harmonyos-radar materials <projectPath> --flutter-api-surface-review-template --out <file>` 可运行，并从当前需要权限/隐私复核的 Flutter channel contract 生成 `schemaVersion = "flutter-api-surface-review.v1"` 的可编辑本地复核模板。
- `harmonyos-radar materials <projectPath> --flutter-api-surface-review <review.json> --json` 可运行，并把 status/result/reviewer/evidenceRefs/permissionConclusion/privacyConclusion/thirdPartySdkConclusion/storeMaterialConclusion/notes 合并到 Flutter channel contracts 和 migration tasks。
- `materials --flutter-api-surface-review <review.json>` 必须要求本地 review 文件声明 `schemaVersion = "flutter-api-surface-review.v1"` 和匹配当前扫描项目的 `projectPath`；错误 schema、错项目路径、URL、绝对路径或越出项目的 `evidenceRefs[]` 必须返回稳定 `invalid_config`，不得进入 review 合并或 gate 计算。
- `materials --flutter-api-surface-review <generated-template.json>` 必须把 `TODO_REVIEWER`、`TODO_EVIDENCE_REF`、`TODO_PERMISSION_CONCLUSION` 和 `TODO_PRIVACY_CONCLUSION` 识别为 placeholder，不得计入已关闭 API surface review。
- `materials --fail-on-flutter-api-surface-review-gaps` 必须在缺 review 文件、存在未关闭 review、缺真实 reviewer/evidenceRefs、缺真实 permission/privacy conclusion、placeholder、blocked review 或 stale contractId 映射时返回退出码 2，并输出 `flutterApiSurfaceReviewGate.ok = false`。
- `flutterApiSurfaceReviewGate` 必须同步输出 `scope = "flutter_api_surface_permission_privacy_review"`、`openReviewIds[]`、`missingReviewIds[]`、`placeholderReviewIds[]`、`blockedReviewIds[]`、`staleReviewIds[]` 和 `failedReviewIds[]`，让 CI 或本地交接脚本直接定位具体 Flutter API surface 权限/隐私复核缺口。
- `harmonyos-radar materials <projectPath> --format flutter-api-surface-review-readiness-jsonl --flutter-api-surface-review <review.json> --out <file>` 可运行，并输出一行一个 Flutter API surface review readiness 缺口，包含 blocked 和 stale mapping。
- `harmonyos-radar materials <projectPath> --format flutter-api-surface-review-readiness-csv --flutter-api-surface-review <review.json> --out <file>` 可运行，并输出可导入表格的一行一个 Flutter API surface review readiness 缺口 CSV。
- `harmonyos-radar materials <projectPath> --flutter-task-owners-template --out <file>` 可运行，并从当前 Flutter migration taskId 生成 `schemaVersion = "flutter-task-owners.v1"` 的可编辑本地负责人模板。
- `harmonyos-radar materials <projectPath> --flutter-task-owners <owners.json> --json` 可运行，并把 owner/team/status/priority/notes 合并到 Flutter migration tasks。
- `materials --flutter-task-owners <owners.json>` 必须要求本地 owners 文件声明 `schemaVersion = "flutter-task-owners.v1"` 和匹配当前扫描项目的 `projectPath`；错误 schema 或错项目路径必须返回稳定 `invalid_config`，不得进入 owner 合并或 gate 计算。
- `materials --flutter-task-owners <generated-template.json>` 必须把 `TODO_OWNER` / `TODO_TEAM` 识别为 placeholder，不得计入已分配 Flutter task。
- `materials --fail-on-flutter-task-owner-gaps` 必须在缺 owners 文件、存在未分配 task、缺真实 owner/team、placeholder 或 stale taskId 映射时返回退出码 2，并输出 `flutterTaskOwnerGate.ok = false`。
- `flutterTaskOwnerGate` 必须同步输出 `scope = "flutter_task_owner_readiness"`、`unassignedTaskIds[]`、`placeholderTaskIds[]`、`staleTaskIds[]` 和 `failedTaskIds[]`，让 CI 或本地交接脚本直接定位具体 Flutter owner/team 缺口任务。
- `harmonyos-radar materials <projectPath> --format flutter-task-owner-readiness-jsonl --flutter-task-owners <owners.json> --out <file>` 可运行，并输出一行一个 Flutter task owner readiness 缺口，包含 stale owner mapping。
- `harmonyos-radar materials <projectPath> --format flutter-task-owner-readiness-csv --flutter-task-owners <owners.json> --out <file>` 可运行，并输出可导入表格的一行一个 Flutter task owner readiness 缺口 CSV。
- `harmonyos-radar materials <projectPath> --flutter-task-evidence-template --out <file>` 可运行，并从当前 Flutter migration taskId 生成 `schemaVersion = "flutter-task-evidence.v1"` 的可编辑本地证据模板。
- `harmonyos-radar materials <projectPath> --flutter-task-evidence <evidence.json> --json` 可运行，并把 status/result/reviewer/evidenceRefs/notes 合并到 Flutter migration tasks。
- `materials --flutter-task-evidence <evidence.json>` 必须要求本地 evidence 文件声明 `schemaVersion = "flutter-task-evidence.v1"` 和匹配当前扫描项目的 `projectPath`；错误 schema、错项目路径、URL、绝对路径或越出项目的 `evidenceRefs[]` 必须返回稳定 `invalid_config`，不得进入 evidence 合并或 gate 计算。
- `materials --flutter-task-evidence <generated-template.json>` 必须把 `TODO_REVIEWER` / `TODO_EVIDENCE_REF` 识别为 placeholder，不得计入已关闭 Flutter task。
- `materials --fail-on-flutter-task-evidence-gaps` 必须在缺 evidence 文件、存在未关闭 task、缺真实 reviewer/evidenceRefs、placeholder、blocked task 或 stale taskId 映射时返回退出码 2，并输出 `flutterTaskEvidenceGate.ok = false`。
- `flutterTaskEvidenceGate` 必须同步输出 `scope = "flutter_task_evidence_closure"`、`openTaskIds[]`、`missingTaskEvidenceIds[]`、`placeholderTaskIds[]`、`blockedTaskIds[]`、`staleTaskIds[]` 和 `failedTaskIds[]`，让 CI 或本地交接脚本直接定位具体 Flutter 证据缺口任务。
- `harmonyos-radar materials <projectPath> --format flutter-task-evidence-readiness-jsonl --flutter-task-evidence <evidence.json> --out <file>` 可运行，并输出一行一个 Flutter task evidence readiness 缺口，包含 stale evidence mapping。
- `harmonyos-radar materials <projectPath> --format flutter-task-evidence-readiness-csv --flutter-task-evidence <evidence.json> --out <file>` 可运行，并输出可导入表格的一行一个 Flutter task evidence readiness 缺口 CSV。
- `harmonyos-radar materials <projectPath> --format flutter-task-readiness-jsonl --flutter-task-owners <owners.json> --flutter-task-evidence <evidence.json> --out <file>` 可运行，并输出一行一个当前 Flutter migration task 的 owner/evidence 合并就绪状态。
- `harmonyos-radar materials <projectPath> --format flutter-task-readiness-csv --flutter-task-owners <owners.json> --flutter-task-evidence <evidence.json> --out <file>` 可运行，并输出可导入表格的一行一个 Flutter migration task readiness 状态板。
- `materials --fail-on-flutter-task-readiness-gaps` 必须在缺 owner/evidence 文件、缺真实 owner/team、owner blocked、缺真实 reviewer/evidenceRefs、open/blocked/failed 或 partial 元数据时返回退出码 2；全部当前 Flutter task 均具备 ready owner 和 closed evidence 时返回 0，并输出 `flutterTaskReadinessGate.ok = true`。
- `flutterTaskReadinessGate` 必须同步输出 `scope = "flutter_task_migration_readiness"`、`readyTaskIds[]`、`blockedTaskIds[]`、`ownerGapTaskIds[]`、`evidenceGapTaskIds[]`、`ownerAndEvidenceGapTaskIds[]` 和 `failedTaskIds[]`，让 CI 或本地交接脚本直接定位具体 Flutter 迁移复核缺口任务。
- `harmonyos-radar materials <projectPath> --format react-native-tasks-jsonl --out <file>` 可运行，并输出一行一个 RN 桥接迁移任务。
- `harmonyos-radar materials <projectPath> --format react-native-tasks-csv --out <file>` 可运行，并输出可导入表格的一行一个 RN 桥接迁移任务 CSV。
- `harmonyos-radar materials <projectPath> --react-native-task-owners-template --out <file>` 可运行，并从当前 RN migration taskId 生成 `schemaVersion = "react-native-task-owners.v1"` 的可编辑本地负责人模板。
- `harmonyos-radar materials <projectPath> --react-native-task-owners <owners.json> --json` 可运行，并把 owner/team/status/priority/notes 合并到 RN migration tasks。
- `materials --react-native-task-owners <owners.json>` 必须要求本地 owners 文件声明 `schemaVersion = "react-native-task-owners.v1"` 和匹配当前扫描项目的 `projectPath`；错误 schema 或错项目路径必须返回稳定 `invalid_config`，不得进入 owner 合并或 gate 计算。
- `materials --react-native-task-owners <generated-template.json>` 必须把 `TODO_OWNER` / `TODO_TEAM` 识别为 placeholder，不得计入已分配 RN task。
- `materials --fail-on-react-native-task-owner-gaps` 必须在缺 owners 文件、存在未分配 task、缺真实 owner/team、placeholder 或 stale taskId 映射时返回退出码 2，并输出 `reactNativeTaskOwnerGate.ok = false`。
- `reactNativeTaskOwnerGate` 必须同步输出 `unassignedTaskIds[]`、`placeholderTaskIds[]`、`staleTaskIds[]` 和 `failedTaskIds[]`，让 CI 或本地交接脚本直接定位具体 RN owner/team 缺口任务。
- `harmonyos-radar materials <projectPath> --format react-native-task-owner-readiness-jsonl --react-native-task-owners <owners.json> --out <file>` 可运行，并输出一行一个 RN task owner readiness 缺口，包含 stale owner mapping。
- `harmonyos-radar materials <projectPath> --format react-native-task-owner-readiness-csv --react-native-task-owners <owners.json> --out <file>` 可运行，并输出可导入表格的一行一个 RN task owner readiness 缺口 CSV。
- `harmonyos-radar materials <projectPath> --react-native-task-evidence-template --out <file>` 可运行，并从当前 RN migration taskId 生成 `schemaVersion = "react-native-task-evidence.v1"` 的可编辑本地证据模板。
- `harmonyos-radar materials <projectPath> --react-native-task-evidence <evidence.json> --json` 可运行，并把 status/result/reviewer/evidenceRefs/notes 合并到 RN migration tasks。
- `materials --react-native-task-evidence <evidence.json>` 必须要求本地 evidence 文件声明 `schemaVersion = "react-native-task-evidence.v1"` 和匹配当前扫描项目的 `projectPath`；错误 schema、错项目路径、URL、绝对路径或越出当前项目的 evidenceRefs 必须返回稳定 `invalid_config`，不得进入 evidence 合并或 gate 计算；该校验不验证引用文件真实存在。
- `materials --fail-on-react-native-task-evidence-gaps` 必须在缺 evidence 文件、缺 task 记录、placeholder、空白 reviewer、open/blocked/failed 或 stale taskId 映射时返回退出码 2，并输出 `reactNativeTaskEvidenceGate.ok = false`；全部当前 RN task 有真实 reviewer/evidenceRefs 且 `status = done`、`result = passed` 时返回 0。
- `harmonyos-radar materials <projectPath> --format react-native-task-evidence-readiness-jsonl|react-native-task-evidence-readiness-csv --react-native-task-evidence <evidence.json> --out <file>` 可运行，并输出一行一个 RN task evidence readiness 缺口，包含 placeholder、blocked、missing 和 stale evidence mapping。
- `harmonyos-radar materials <projectPath> --format react-native-task-readiness-jsonl|react-native-task-readiness-csv --react-native-task-owners <owners.json> --react-native-task-evidence <evidence.json> --out <file>` 可运行，并输出一行一个 RN migration task 的 owner/evidence 合并就绪状态。
- `materials --fail-on-react-native-task-readiness-gaps` 必须在缺 owner/evidence 文件、缺真实 owner/team、owner blocked、缺真实 reviewer/evidenceRefs、open/blocked/failed 或 partial 元数据时返回退出码 2；全部当前 RN task 均具备 ready owner 和 closed evidence 时返回 0，并输出 `reactNativeTaskReadinessGate.ok = true`。
- `harmonyos-radar materials <projectPath> --format deveco-build-log-tasks-jsonl --out <file>` 可运行，并输出一行一个 DevEco/Hvigor 构建日志修复交接任务。
- `harmonyos-radar materials <projectPath> --format deveco-build-log-tasks-csv --out <file>` 可运行，并输出可导入表格的一行一个 DevEco/Hvigor 构建日志修复交接任务 CSV。
- `harmonyos-radar materials <projectPath> --format deveco-build-log-owner-workload-jsonl --out <file>` 可运行，并输出一行一个 DevEco/Hvigor 构建日志 owner workload。
- `harmonyos-radar materials <projectPath> --format deveco-build-log-owner-workload-csv --out <file>` 可运行，并输出可导入表格的一行一个 DevEco/Hvigor 构建日志 owner workload CSV。
- `harmonyos-radar materials <projectPath> --build-log-task-owners-template --out <file>` 可运行，并输出 `schemaVersion = "deveco-build-log-task-owners.v1"` 的本地 owner 模板。
- `harmonyos-radar materials <projectPath> --build-log-task-owners <owners.json> --json --fail-on-build-log-task-owner-gaps` 可运行，并在缺 owner/team、placeholder 或 stale 映射时返回退出码 2，在真实 owner/team 全部补齐时返回 0。
- `harmonyos-radar materials <projectPath> --format deveco-build-log-task-owner-readiness-jsonl|deveco-build-log-task-owner-readiness-csv --build-log-task-owners <owners.json> --out <file>` 可运行，并输出一行一个 DevEco/Hvigor build-log owner 交接缺口。
- `harmonyos-radar materials <projectPath> --build-log-task-evidence-template --out <file>` 可运行，并输出 `schemaVersion = "deveco-build-log-task-evidence.v1"` 的本地修复证据模板。
- `harmonyos-radar materials <projectPath> --build-log-task-evidence <evidence.json> --json --fail-on-build-log-task-evidence-gaps` 可运行，并在缺 evidence 记录、placeholder、blocked/open/failed 或 stale 映射时返回退出码 2，在真实 reviewer/evidenceRefs 且 `status = done`、`result = passed` 全部补齐时返回 0。
- `harmonyos-radar materials <projectPath> --format deveco-build-log-task-evidence-readiness-jsonl|deveco-build-log-task-evidence-readiness-csv --build-log-task-evidence <evidence.json> --out <file>` 可运行，并输出一行一个 DevEco/Hvigor build-log 修复证据缺口。
- `harmonyos-radar materials <projectPath> --format deveco-build-log-task-readiness-jsonl|deveco-build-log-task-readiness-csv --build-log-task-owners <owners.json> --build-log-task-evidence <evidence.json> --out <file>` 可运行，并输出一行一个当前 DevEco/Hvigor build-log 修复任务的 owner/evidence 合并就绪状态。
- `harmonyos-radar materials <projectPath> --build-log-task-owners <owners.json> --build-log-task-evidence <evidence.json> --json --fail-on-build-log-task-readiness-gaps` 可运行，并在缺 owner/evidence 文件、缺真实 owner/team、owner blocked、缺真实 reviewer/evidenceRefs、open/blocked/failed 或 partial 元数据时返回退出码 2，在全部当前 build-log task 均 ready for repair review 时返回 0。
- `harmonyos-radar materials <projectPath> --format android-validation-tasks-jsonl --out <file>` 可运行，并输出一行一个 Android 闭环验证任务。
- `harmonyos-radar materials <projectPath> --format android-validation-tasks-csv --out <file>` 可运行，并输出可导入表格的一行一个 Android 闭环验证任务 CSV。
- `harmonyos-radar materials <projectPath> --format android-validation-task-readiness-jsonl --task-owners <owners.json> --task-evidence <evidence.json> --out <file>` 可运行，并输出一行一个当前 Android validation task 的 owner/evidence 就绪状态。
- `harmonyos-radar materials <projectPath> --format android-validation-task-readiness-csv --task-owners <owners.json> --task-evidence <evidence.json> --out <file>` 可运行，并输出可导入表格的一行一个 Android validation task readiness 状态板。
- `materials --fail-on-task-readiness-gaps` 必须在缺 owner/evidence 文件，或任一当前 task 未同时具备 ready owner 与 closed evidence 时返回退出码 2，并输出 `androidValidationTaskReadinessGate.ok = false`。
- `materials --task-owners <complete-owners.json> --task-evidence <complete-evidence.json> --fail-on-task-readiness-gaps` 必须在所有当前 task 都有真实 owner/team、owner 未 blocked、真实 reviewer/evidenceRefs、`status = done`、`result = passed` 且没有 blocked evidence 时返回 0。
- `harmonyos-radar materials <projectPath> --task-owners-template --out <file>` 可运行，并从当前 Android 闭环验证 taskId 生成可编辑本地负责人模板。
- `harmonyos-radar materials <projectPath> --task-owners <owners.json> --json` 可运行，并把 owner/team/status/priority/notes 合并到 Android 闭环验证任务。
- `materials --task-owners <owners.json>` 必须要求本地 owners 文件声明 `schemaVersion = "android-validation-task-owners.v1"`；缺失或错误 schemaVersion 必须返回稳定 `invalid_config`。
- `materials --task-owners <owners.json>` 必须要求本地 owners 文件声明匹配当前扫描项目的 `projectPath`；缺失、空白、非字符串或错项目 `projectPath` 必须返回稳定 `invalid_config`，不得进入 owner 合并或 gate 计算；带前后空白但指向当前项目的 `projectPath` 必须被 trim/规范化后接受。
- `materials --task-owners <owners.json>` 必须 trim 本地 owner 元数据字符串和 `tasks` key 中的 taskId；空白 `owner` 或 `team` 必须视为缺失，不得计入 assigned task；空白 taskId 或 trim 后重复 taskId 必须返回稳定 `invalid_config`，不得被静默计入 stale owner mapping。
- `materials --task-owners <generated-template.json>` 必须把 `TODO_OWNER` / `TODO_TEAM` 识别为 placeholder，不得计入已分配 task。
- `materials --fail-on-task-owner-gaps` 必须在缺 owners 文件、存在未分配 task、缺真实 owner/team、placeholder 或 stale taskId 映射时返回退出码 2，并输出 `androidValidationTaskOwnerGate.ok = false`。
- `androidValidationTaskOwnerGate` 必须同步输出 `unassignedTaskIds[]`、`placeholderTaskIds[]`、`staleTaskIds[]` 和 `failedTaskIds[]`，让 CI 或本地交接脚本直接定位具体 owner/team 缺口任务，而不是二次解析 owner readiness JSONL。
- `materials --task-owners <complete-owners.json> --fail-on-task-owner-gaps` 必须在所有当前 task 都有真实 owner/team 且没有 stale taskId 时返回 0。
- `harmonyos-radar materials <projectPath> --format android-validation-task-owner-readiness-jsonl --task-owners <owners.json> --out <file>` 可运行，并输出一行一个 Android validation task owner readiness 缺口，包含 stale owner mapping。
- `harmonyos-radar materials <projectPath> --format android-validation-task-owner-readiness-csv --task-owners <owners.json> --out <file>` 可运行，并输出可导入表格的一行一个 Android validation task owner readiness 缺口 CSV。
- `harmonyos-radar materials <projectPath> --task-evidence-template --out <file>` 可运行，并从当前 Android 闭环验证 taskId 生成可编辑本地 evidence 模板。
- `harmonyos-radar materials <projectPath> --task-evidence <evidence.json> --json` 可运行，并把 status/result/reviewer/evidenceRefs/notes 合并到 Android 闭环验证任务。
- `materials --task-evidence <evidence.json>` 必须要求本地 evidence 文件声明 `schemaVersion = "android-validation-task-evidence.v1"`；缺失或错误 schemaVersion 必须返回稳定 `invalid_config`。
- `materials --task-evidence <evidence.json>` 必须要求本地 evidence 文件声明匹配当前扫描项目的 `projectPath`；缺失、空白、非字符串或错项目 `projectPath` 必须返回稳定 `invalid_config`，不得进入 evidence 合并或 gate 计算；带前后空白但指向当前项目的 `projectPath` 必须被 trim/规范化后接受。
- `materials --task-evidence <evidence.json>` 必须要求非占位 `evidenceRefs[]` 是当前项目内的相对本地引用；URL、绝对路径或解析后越出当前项目的引用必须返回稳定 `invalid_config`，不得进入 evidence 合并或 gate 计算；该校验不验证引用文件真实存在。
- `materials --task-evidence <evidence.json>` 必须 trim 本地 evidence 元数据字符串和 `tasks` key 中的 taskId；空白 `reviewer` 必须视为缺失，不得计入 closed task；空白 taskId 或 trim 后重复 taskId 必须返回稳定 `invalid_config`，不得被静默计入 stale evidence mapping。
- `materials --task-evidence <generated-template.json>` 必须把 `TODO_REVIEWER` / `TODO_EVIDENCE_REF` 识别为 placeholder，不得计入已关闭 task。
- `materials --fail-on-task-evidence-gaps` 必须在缺 evidence 文件、缺 task 记录、placeholder、open/blocked/failed 或 stale taskId 映射时返回退出码 2，并输出 `androidValidationTaskEvidenceGate.ok = false`。
- `androidValidationTaskEvidenceGate` 必须同步输出 `openTaskIds[]`、`missingTaskEvidenceIds[]`、`placeholderTaskIds[]`、`blockedTaskIds[]`、`staleTaskIds[]` 和 `failedTaskIds[]`，让 CI 或本地交接脚本直接定位具体 QA/验收证据缺口任务，而不是二次解析 evidence readiness JSONL。
- `materials --task-evidence <complete-evidence.json> --fail-on-task-evidence-gaps` 必须在所有当前 task 都有真实 reviewer、真实 evidenceRefs、`status = done`、`result = passed` 且没有 stale taskId 时返回 0。
- `harmonyos-radar materials <projectPath> --format android-validation-task-evidence-readiness-jsonl --task-evidence <evidence.json> --out <file>` 可运行，并输出一行一个 Android validation task evidence readiness 缺口，包含 stale evidence mapping。
- `harmonyos-radar materials <projectPath> --format android-validation-task-evidence-readiness-csv --task-evidence <evidence.json> --out <file>` 可运行，并输出可导入表格的一行一个 Android validation task evidence readiness 缺口 CSV。
- `harmonyos-radar materials <projectPath> --bundle-out <dir>` 可运行，并在指定目录写出 `harmonyos-materials.json`、`harmonyos-materials.md`、`flutter-migration-tasks.jsonl`、`flutter-migration-tasks.csv`、`flutter-channel-contracts.jsonl`、`flutter-channel-contracts.csv`、`flutter-task-owner-readiness.jsonl`、`flutter-task-owner-readiness.csv`、`flutter-task-evidence-readiness.jsonl`、`flutter-task-evidence-readiness.csv`、`flutter-task-readiness.jsonl`、`flutter-task-readiness.csv`、`react-native-migration-tasks.jsonl`、`react-native-migration-tasks.csv`、`react-native-task-owner-readiness.jsonl`、`react-native-task-owner-readiness.csv`、`react-native-task-evidence-readiness.jsonl`、`react-native-task-evidence-readiness.csv`、`react-native-task-readiness.jsonl`、`react-native-task-readiness.csv`、`deveco-build-log-tasks.jsonl`、`deveco-build-log-tasks.csv`、`deveco-build-log-owner-workload.jsonl`、`deveco-build-log-owner-workload.csv`、`deveco-build-log-task-owner-readiness.jsonl`、`deveco-build-log-task-owner-readiness.csv`、`deveco-build-log-task-evidence-readiness.jsonl`、`deveco-build-log-task-evidence-readiness.csv`、`deveco-build-log-task-readiness.jsonl`、`deveco-build-log-task-readiness.csv`、`android-validation-tasks.jsonl`、`android-validation-tasks.csv`、`android-validation-task-readiness.jsonl`、`android-validation-task-readiness.csv`、`android-validation-task-owner-readiness.jsonl`、`android-validation-task-owner-readiness.csv`、`android-validation-task-evidence-readiness.jsonl`、`android-validation-task-evidence-readiness.csv` 和 `materials-bundle-manifest.json`。
- `materials-bundle-manifest.json` 必须包含 `recordType = "materials_handoff_bundle"`、`schemaVersion = "materials-bundle.v1"`、文件清单、关键材料计数、Flutter 迁移任务计数、Flutter channel contract count/ready/gap 计数、Flutter API surface ready/gap 计数、Flutter API surface review hint 计数、Flutter API surface capability/privacy topic hint 计数、Flutter API surface review readiness item 计数、`gates.flutterApiSurfaceReview`、Flutter task owner/evidence/readiness 缺口计数、Flutter readiness 摘要、`gates.flutterTaskOwner`、`gates.flutterTaskEvidence`、`gates.flutterTaskReadiness`、SDK 运营交接清单计数、SDK 本地运行时信号计数、SDK 运行时闭环 issue/ready 计数、RN 迁移任务计数、RN task owner/evidence readiness 缺口计数、RN task readiness 摘要、`gates.reactNativeTaskOwner`、`gates.reactNativeTaskEvidence`、`gates.reactNativeTaskReadiness`、DevEco/Hvigor 构建日志任务计数和 P0/P1 计数、DevEco/Hvigor 构建日志 owner workload 计数、DevEco/Hvigor build-log task owner/evidence/readiness 缺口计数、Android validation task 计数、Android validation task readiness gate 摘要、Android validation task owner/evidence readiness 缺口计数、`gates.devecoBuildLogTaskOwner`、`gates.devecoBuildLogTaskEvidence`、`gates.devecoBuildLogTaskReadiness`、`gates.androidValidationTaskOwner`、`gates.androidValidationTaskEvidence`、`gates.androidValidationTaskReadiness` 以及 offline/no-auth/no-writeback 边界。
- `materials-bundle-manifest.json` 的结构化 `gates` 必须保留每个 Flutter、React Native、DevEco/Hvigor 和 Android validation task 本地门禁的 `enabled`、`ok`、`scope`、失败计数和 `failedTaskIds[]`；owner gate 必须保留 `unassignedTaskIds[]`、`placeholderTaskIds[]` 和 `staleTaskIds[]`，evidence gate 必须保留 `openTaskIds[]`、`missingTaskEvidenceIds[]`、`placeholderTaskIds[]`、`blockedTaskIds[]` 和 `staleTaskIds[]`，readiness gate 必须保留 `readyTaskIds[]`、`blockedTaskIds[]`、`ownerGapTaskIds[]`、`evidenceGapTaskIds[]` 和 `ownerAndEvidenceGapTaskIds[]`；ready bundle 在 owner/evidence/readiness 三个门禁都启用且通过时必须可由 manifest 直接判定。
- `materials --bundle-out <dir>` 默认只能写入不存在或空目录；重复写入同一 bundle 目录且未传 `--force` 必须返回稳定 JSON 错误；传 `--force` 只能覆盖已知 bundle 文件；目标目录包含无关文件或子目录时必须失败且不得删除无关内容。
- Android validation task readiness gate 必须在 owner/evidence 文件存在但包含空白 `owner`、`team` 或 `reviewer` 时返回退出码 2，且不得把空白字符串当作 ready owner 或 closed evidence。
- `materials` 只读取真实项目文件，不要求用户手填项目画像。
- JSON 输出包含 `summary`、`permissionStatements[]`、`sdkInventory[]`、`sdkRuntimeSignals[]`、`sdkDisclosureReview`、`sdkOperationalChecklist[]`、`projectStructureReadiness`、`devecoBuildLogTasks[]`、`commercialChecklist[]`、`accountAuthChecklist[]`、`androidComponents[]`、`androidDeepLinks[]`、`androidShareIntents[]`、`androidNotificationSignals[]`、`androidProviderBoundaries[]`、`androidBackgroundTaskSignals[]`、`androidStorageSignals[]`、`androidMediaSignals[]`、`androidDeviceCapabilitySignals[]`、`androidSecuritySignals[]`、`privacyTopics`。
- `sdkRuntimeSignals[]` 必须来自本地静态源码扫描，覆盖统计/埋点、崩溃诊断和广告 SDK 的 API 使用证据，至少包含 `kind`、`signal`、`api`、`matrixId`、`vendor`、`riskKind`、`evidence` 和建议动作；第一批还必须覆盖 Firebase Analytics `analytics_consent_control`、Firebase Crashlytics `crash_unsent_report_control` 和 Google Mobile Ads `ads_privacy_control` 等用户控制/同意态信号；它不执行 SDK、不证明运行成功、不采集或上传数据、不读取设备标识、不判断隐私合规通过。
- `sdkOperationalChecklist[]` 必须从 `sdkInventory[]` 中的 `analytics`、`crash_reporting` 和 `ads` 矩阵命中项生成，包含 `id`、`title`、`owner`、`dependency`、`kind`、`matrixId`、`vendor`、`riskKind`、`topics[]`、`evidence`、`runtimeSignalCount`、`runtimeSignals[]`、`runtimeValidationReview`、`checklist[]`、`acceptance[]` 和本地边界说明；该清单不执行 SDK、不采集或上传数据、不读取设备标识、不创建外部任务、不判断隐私合规通过。
- `sdkOperationalChecklist[].runtimeValidationReview` 必须基于本地 `runtimeSignals[]` 判断统计/埋点、崩溃诊断和广告 SDK 是否具备最低运行时闭环证据。Analytics 至少要求 `analytics_event` 与 `analytics_collection_toggle`；Crash reporting 至少要求 `crash_exception_recording` 与 `crash_collection_toggle`；Ads 至少要求 `ads_initialization`、`ads_load` 与 `ads_request_configuration`，其中 `ads_request_configuration` 必须来自 `MobileAds.setRequestConfiguration(...)` 这类已应用配置调用，不能只因为出现 `RequestConfiguration.Builder`、内容分级或儿童定向 Builder 调用就算通过。输出必须包含 `ready`、`requiredSignals[]`、`presentSignals[]`、`missingSignals[]`、`signals[]` 和 `issues[]`。
- `summary.sdkRuntimeValidationIssueCount` 必须统计 `sdkOperationalChecklist[].runtimeValidationReview.issues[]` 总数，`summary.sdkRuntimeValidationReadyCount` 必须统计 `runtimeValidationReview.ready = true` 的 SDK 交接项数量。
- `androidComponents[]` 每项包含 `type`、`name`、`exported`、`intentFilters`、`reviewRequired`、`migrationRisk`、`evidence` 和 `migrationAction`；Service、Receiver、Provider 的 `reviewRequired` 必须为 true。
- `androidDeepLinks[]` 每项包含 `componentType`、`componentName`、`scheme`、`host`、`path`、`pathPrefix`、`pathPattern`、`autoVerify`、`browsable`、`migrationRisk`、`evidence`、`validationReview` 和 `migrationAction`。
- `androidWebViewSignals[]` 每项包含 `kind`、`signal`、`api`、`sourceLanguage`、`topics[]`、`migrationRisk`、`evidence`、可选 `arktsApiUsage`、可选 `validationReview` 和 `migrationAction`；Android 专属规则只能消费 Android 来源行。
- `accountAuthChecklist[]` 每项包含 `id`、`title`、`owner`、`provider`、`dependency`、`riskKind`、`topics[]`、`evidence`、`checklist[]`、`acceptance[]` 和 `validationReview`；OAuth/登录回跳深链命中时必须带 callback 证据，ArkTS 账号 API 命中时必须带 `arktsApiUsages[]` 证据，并在缺少账号闭环信号时保留 `sourceLanguage = "arkts"` 的 `validationReview.issues[]`。
- `androidShareIntents[]` 每项包含 `kind`、`action`、`mimeType`、`sourcePattern`、`usesFileProvider`、`grantsReadPermission`、`migrationRisk`、`evidence`、`validationReview` 和 `migrationAction`。
- `androidNotificationSignals[]` 每项包含 `kind`、`signal`、`name`、可选 `sourceLanguage`、可选 `arktsApiUsage`、`migrationRisk`、`evidence`、可选 `validationReview` 和 `migrationAction`，并能区分 Android 权限、组件、SDK 依赖和 ArkTS notification API 来源。
- `androidProviderBoundaries[]` 每项包含 `name`、`authorities`、`exported`、`readPermission`、`writePermission`、`grantUriPermissions`、`pathPermissionCount`、`migrationRisk`、`evidence` 和 `migrationAction`。
- `androidStorageSignals[]` 每项包含 `kind`、`signal`、`name`、`topics[]`、可选 `sourceLanguage`、可选 `arktsApiUsage`、`migrationRisk`、`evidence`、`validationReview` 和 `migrationAction`，并能区分 Android 权限、Provider URI 分享、依赖来源和 ArkTS 文件/媒体 API 来源；Android 专属规则只能消费 Android 来源行。
- `androidMediaSignals[]` 每项包含 `kind`、`signal`、`api`、`name`、`topics[]`、`migrationRisk`、`evidence`、`validationReview` 和 `migrationAction`，并能区分权限、源码调用、Manifest intent-filter 和依赖来源。
- `androidDeviceCapabilitySignals[]` 每项包含 `kind`、`signal`、`api`、`name`、`topics[]`、`migrationRisk`、`evidence` 和 `migrationAction`，并能区分权限、Manifest hardware feature、源码调用和依赖来源。
- `androidSecuritySignals[]` 每项包含 `kind`、`signal`、`api`、`name`、`topics[]`、`migrationRisk`、`evidence` 和 `migrationAction`，并能区分权限、源码调用和依赖来源。
- `androidBackgroundTaskSignals[]` 每项包含 `kind`、`signal`、`api`、`name`、`permission`、`componentName`、`dependency`、`topics[]`、`migrationRisk`、`evidence`、`validationReview` 和 `migrationAction`，并能区分权限、源码调用、Manifest 组件和依赖来源。
- `androidValidationTasks[]` 必须从材料中的 `validationReview.issues[]` 或 SDK `runtimeValidationReview.issues[]` 去重生成，覆盖 SDK 运行时闭环、IAP、账号/OAuth、Deep Link、WebView、地图 SDK/MapView、定位、分享/Intent、通知/推送、后台任务、存储/文件、媒体选择、设备能力和安全认证缺口，并保留 Android 或 ArkTS 来源语言。
- 当 analytics、crash reporting 或 ads SDK 缺少最低运行时闭环证据时，`androidValidationTasks[]` 必须生成 `category = "sdk_runtime"` 的 P1 本地验证任务，保留缺失 signal、依赖证据、触发证据、负责人角色和测试矩阵；该任务只要求人工补证和复核，不执行 SDK、不上传数据、不自动提交应用。
- `androidValidationTasks[]` 每项必须包含 `taskId`、`category`、`categoryLabel`、`taskType`、`title`、`priority`、`status`、`ownerRole`、`targetName`、`sourceLanguage`、`evidence`、`requiredSignals[]`、`presentSignals[]`、`sourceItemRefs[]`、`triggeringEvidenceRefs[]`、`nextActions[]`、`acceptanceCriteria[]`、`testMatrix[]` 和本地边界说明。
- 当提供 task owners 文件时，`androidValidationTasks[]` 每项必须包含 `ownership`，形态为 `{ matched, assignmentReady, placeholder, placeholderFields, owner, team, status, priority, notes }`。
- `summary` 必须输出 Android task owner 覆盖计数：assigned、unassigned、placeholder、stale、readiness item count 和 gate ok。
- `androidValidationTaskOwnerReadinessItems[]` 必须把缺 owners 文件、未分配 task、模板占位和 stale taskId 映射转成可派工缺口；每项必须包含稳定 `handoffId = android-validation-owner-readiness:<type>:<taskId>`、`type`、`taskId`、任务摘要、owner 映射状态、`reason` 和 `action`。
- Android validation task owner readiness JSONL/CSV 导出必须包含 `recordType = "android_validation_task_owner_readiness_item"`、`schemaVersion = "android-validation-task-owner-readiness.v1"`、`handoffId`、`type`、`taskId`、owner/team/status/priority、reason/action、owner gate 摘要和 offline/no-auth/no-writeback 边界。
- Android validation task readiness JSONL/CSV 导出必须包含 `recordType = "android_validation_task_readiness"`、`schemaVersion = "android-validation-task-readiness.v1"`、`taskId`、owner/evidence 元数据、`readinessState`、`readyForReleaseReview`、`blockingReasons`、下一步 owner/evidence 动作和 offline/no-auth/no-writeback 边界；它只能输出当前 task 行，不得把 stale owner/evidence 映射伪装成当前任务。
- Android validation task readiness gate 必须输出 `androidValidationTaskReadinessGate`，并在 `--fail-on-task-readiness-gaps` 启用时用 `ok`、missing owner/evidence 文件、ready/failed/blocked/gap 计数、`readyTaskIds[]`、`blockedTaskIds[]`、`ownerGapTaskIds[]`、`evidenceGapTaskIds[]`、`ownerAndEvidenceGapTaskIds[]` 和 `failedTaskIds[]` 表达当前 task 是否全部可进入人工发布前复核。
- 当提供 task evidence 文件时，`androidValidationTasks[]` 每项必须包含 `evidenceClosure`，形态为 `{ matched, evidenceReady, closureReady, blocked, placeholder, placeholderFields, reviewer, status, result, evidenceRefs, notes }`。
- `summary` 必须输出 Android task evidence 覆盖计数：closed、open、missing、placeholder、blocked、stale、readiness item count 和 gate ok。
- `androidValidationTaskEvidenceReadinessItems[]` 必须把缺 evidence 文件、缺 task 记录、模板占位、blocked/failed/open task 和 stale taskId 映射转成可复核缺口；每项必须包含稳定 `handoffId = android-validation-evidence-readiness:<type>:<taskId>`、`type`、`taskId`、任务摘要、evidence 映射状态、`reason` 和 `action`。
- Android validation task JSONL/CSV 导出必须包含 task owner 字段、owner readiness 字段、owner gate 摘要字段、task evidence 字段、evidence readiness 字段和 evidence gate 摘要字段，方便本地表格或脚本继续派工和验收。
- Android validation task evidence readiness JSONL/CSV 导出必须包含 `recordType = "android_validation_task_evidence_readiness_item"`、`schemaVersion = "android-validation-task-evidence-readiness.v1"`、`handoffId`、`type`、`taskId`、证据状态、reviewer、evidenceRefs、reason/action、evidence gate 摘要和 offline/no-auth/no-writeback 边界。
- 权限说明模板包含权限名、平台、敏感度、证据位置、建议用途说明、隐私主题和待补动作。
- SDK 清单包含依赖名、供应商、风险类型、来源、涉及主题、建议动作和证据位置。
- SDK 具名披露检查包含 `required[]`、`missing[]`、`topicMissing[]`、`tableIssues[]`、`tableDuplicateRowIssues[]`、`dependency`、`vendor`、`matrixId`、`expectedNames[]`、`matchedNames[]`、`topicBinding`、`requiredTopics[]`、`coveredTopics[]`、`missingTopics[]`、`unboundTopics[]`、`unboundTopicEvidence[]`、`tableEvidence[]`、`evidence` 和 `action`。
- 工程结构就绪性包含 build-profile 模块、扫描到的 module.json5 模块、入口 Ability、profile 页面、DevEco/Hvigor 拓扑问题、构建日志问题、构建日志修复交接任务、入口文件缺口和待补动作。
- 支付/IAP 检查清单至少覆盖商户、商品/权益、沙盒、回调、退款、截图和条款说明。
- IAP 检查清单必须能由 Android BillingClient 依赖自动触发，证据指向 Gradle 依赖声明，不要求用户手填项目画像。
- ArkTS IAP/Purchase Kit 清单必须能由 `@kit.IAPKit` 或 `iap.createPurchase(...)` 自动触发，证据指向本地 ArkTS 源码行，保留 `sourceLanguage = "arkts"`、`arktsApiUsages[]`、购买闭环 `validationReview` 和 `category = "iap"` 的 validation task，不要求用户手填项目画像。
- 账号登录/OAuth 迁移清单至少覆盖账号提供方、授权范围、OAuth/登录回跳、ArkTS 账号 API 证据、token/session、退出/撤销授权、隐私披露和真机登录验收。
- Android 组件清单包含组件类型、名称、`exported`、intent-filter 数、reviewRequired、migrationRisk 和迁移动作。
- Android 深链/App Links 清单包含 scheme、host、path、autoVerify、BROWSABLE、组件名、迁移风险和专项验证动作。
- Android WebView/JSBridge 清单包含 WebView、JSBridge、文件上传、下载、cookie/session、mixed content、迁移风险、迁移闭环证据复核和专项验证动作。
- Android 分享/系统 Intent 清单包含分享 action、MIME 类型、Sharesheet、FileProvider、URI 授权、风险分类、闭环证据复核和专项验证动作。
- Android 通知/推送清单包含通知权限、推送组件、推送 SDK 依赖、迁移风险、交付/韧性闭环证据复核和专项验证动作。
- ArkTS 通知/推送清单包含 notification API 模块/符号、`sourceLanguage = "arkts"`、`arktsApiUsage`、证据行、闭环缺口复核和专项验证动作。
- Android Provider 数据边界清单包含 authorities、读写权限、URI 授权、path-permission 数量、迁移风险和专项验证动作。
- Android 存储/文件清单包含外部存储/媒体权限、Provider URI 分享、文件类 SDK/依赖、数据主题、迁移风险和专项验证动作。
- Android/ArkTS 相机/相册/媒体选择清单包含 Camera/READ_MEDIA 权限、Photo Picker、ActivityResult、系统相机 Intent、CameraX、MediaStore、EXIF、媒体依赖、ArkTS camera/photoAccessHelper API、媒体主题、迁移风险和专项验证动作。
- ArkTS 音频/麦克风清单包含 audio 模块/符号、`sourceLanguage = "arkts"`、`arktsApiUsage`、证据行、闭环缺口复核、隐私主题和专项验证动作。
- Android 后台任务调度清单包含 WorkManager、AlarmManager、JobScheduler、JobService、前台服务、开机重建、精确闹钟、唤醒锁、电池优化豁免、任务主题、迁移风险、调度/生命周期/真机矩阵闭环复核和专项验证动作。
- Markdown 输出必须是可直接给迁移/合规/商业化负责人继续补齐的材料清单，不只是重复 scan finding。

### FR-34 DevEco/Hvigor 工程结构一致性

工具必须检查 DevEco Studio/Hvigor 工程的模块目录拓扑，不能只检查 `build-profile.json5` 字段是否存在。

验收：

- `harmonyos-radar scan examples/harmonyos-deveco-bad --json` 可运行。
- 扫描事实包含 `devecoStructure.buildProfileModules[]`、`devecoStructure.detectedModules[]`、`devecoStructure.issues[]`。
- 当 `build-profile.json5` 中 `modules[*].srcPath` 指向的目录不存在时，输出 `module_src_path_missing` issue。
- 当 `srcPath` 目录存在但缺少 `src/main/module.json5` 时，输出 `module_src_path_missing_module_json` issue。
- 当 build-profile 模块名与 `module.json5` 的 `module.name` 不一致时，输出 `module_name_mismatch` issue。
- 当扫描到的 `module.json5` 没有被 build-profile 的 `modules[*].srcPath` 覆盖时，输出 `module_not_declared_in_build_profile` issue。
- 以上 issue 触发独立规则 `deveco.structure_consistency`，且 finding 带证据文件、行号、建议、来源和 remediation。

### FR-35 依赖版本可复现性矩阵

工具必须从依赖声明中提取版本信息，并识别会影响迁移复现、CI 构建和团队协作的版本声明风险。

验收：

- `harmonyos-radar scan examples/harmonyos-version-risk --json` 可运行。
- `dependencyDetails[]` 包含 `versionSpec` 与 `versionRisk`。
- `oh-package.json5` 的依赖版本能被提取，例如 `^15.8.32`、`latest`、`file:../local`。
- `package.json`、`pubspec.yaml` 和 Gradle 坐标中的版本声明继续保留在 `dependencyDetails`。
- `latest`、通配符、范围版本、Git/HTTP/本地路径依赖触发 `dependency.version_reproducibility` finding。
- 精确版本不触发版本可复现性风险。
- 版本风险 finding 包含依赖名、版本声明、风险类型、证据位置、修复建议和 remediation。
- 该能力不声称某个 SDK 版本是“最新”或“安全”，只判断版本声明是否可复现。

### FR-36 依赖锁文件覆盖检查

工具必须识别依赖清单和锁文件，判断项目是否具备可复现依赖树证据。

验收：

- 扫描器识别 `oh-package-lock.json5`、`oh-package-lock.json`、`package-lock.json`、`npm-shrinkwrap.json`、`pnpm-lock.yaml`、`yarn.lock`、`pubspec.lock`、`gradle.lockfile` 和 `buildscript-gradle.lockfile`。
- `scan.dependencyManifests[]` 记录依赖清单类型、依赖数量、期望锁文件、匹配到的锁文件和覆盖状态。
- `scan.dependencyLockfiles[]` 记录真实发现的锁文件。
- 有依赖清单但缺少对应锁文件时触发 `dependency.lockfile_coverage` finding。
- finding 证据指向缺失锁文件覆盖的真实清单文件，并包含期望锁文件列表。
- `materials` 输出依赖可复现性摘要，显示依赖清单、锁文件和缺口。
- 该能力只判断锁文件覆盖，不声称依赖版本最新、安全或兼容。

### FR-37 依赖锁文件内容一致性检查

工具必须检查依赖清单中的直接依赖是否出现在对应锁文件内容中，识别提交了空锁文件、过期锁文件或与清单不匹配的锁文件。

验收：

- `scan.dependencyManifests[]` 记录清单直接依赖列表。
- `scan.dependencyLockfiles[]` 记录锁文件可识别的依赖条目数量。
- 有锁文件但直接依赖没有出现在锁文件内容中时，触发 `dependency.lockfile_consistency` finding。
- `dependency.lockfile_consistency` finding 证据包含清单文件、缺失依赖名、匹配到的锁文件和负责人/验收口径。
- 已提交且包含直接依赖的锁文件不触发 `dependency.lockfile_consistency`。
- `materials` 的依赖可复现性摘要输出锁文件内容缺口。

### FR-37A P2 来源反馈闭环

工具必须把低/中风险规则的真实反馈也纳入来源审计，避免 `sources coverage` 长期留下低优先级但无人处理的调研任务。

验收：

- `sources coverage --json` 输出 `summary.rulesWithoutFieldFeedback = 0`。
- `sources coverage --json` 输出空 `gaps.missingOfficial`、空 `gaps.missingFieldFeedback`、空 `gaps.exploratory` 和空 `researchTasks[]`。
- 依赖版本、锁文件覆盖、锁文件内容一致性规则必须包含 `oh-package.json5`/`oh-package-lock.json5` 相关开发者反馈来源。
- 鸿蒙工程结构识别规则必须包含 AppScope/module 配置差异相关真实 issue 或社区反馈来源。
- 第一版只判断直接依赖名或 Gradle 坐标覆盖，不声称依赖安全、兼容或最新。

### FR-37B 来源覆盖门禁

工具必须能把来源覆盖报告变成 CI/发布前门禁，而不是只给人工阅读。

验收：

- `sources coverage --json` 输出 `gate.ok = true`、`gate.failedChecks = []` 和 `gate.checks[]`。
- `sources coverage --json --fail-on-gaps` 在当前规则集返回 0。
- 当存在缺口时，`--fail-on-gaps` 返回非 0，并保留 JSON/Markdown 报告输出。
- `init --ci` 生成的工作流必须包含 `sources coverage --json --fail-on-gaps --out harmonyos-source-coverage.json`。
- `verify --json` 必须输出 `sources.coverage_gate` check，并在 CI 文件缺少来源覆盖门禁时失败。
- 发布烟测必须从安装后的 CLI 执行 `sources coverage --json --fail-on-gaps`。

### FR-38 React Native 原生模块迁移识别

工具必须从真实 React Native 项目中识别 JS 桥接调用和 Android/iOS 原生模块信号，输出可执行迁移清单。

验收：

- `package.json` 中出现 `react-native` 时识别 `React Native` 技术栈。
- 扫描 `.js`、`.jsx`、`.ts`、`.tsx`、`.java`、`.kt`、`.m`、`.mm`、`.swift` 等源码文件。
- `scan.reactNative.bridgeUsages[]` 记录 `NativeModules`、`TurboModuleRegistry`、`requireNativeComponent`、`NativeEventEmitter` 等 JS 桥接信号，并在可识别时补充 `moduleName`、`methodName`、`eventName`、`componentName`、`jsIdentifier` 和 `usageKind`。
- `scan.reactNative.nativeModules[]` 记录 Android/iOS 原生模块、Package、module export 和导出方法信号，并在可识别时补充 `moduleName`、`methodName` 和 `exportKind`。
- `scan.reactNative.bridgeMappings[]` 记录 JS 方法、事件、原生组件到本地原生导出证据的映射，包含 `mappingType`、`key`、`status`、`reviewRequired`、`jsUsage`、`nativeTargets[]`、`targetPlatforms[]` 和 `action`。
- `bridgeMappings[].status` 至少覆盖 `matched`、`missing_native_method`、`missing_native_event_export` 和 `missing_native_component_export`。
- 存在 RN 桥接或原生模块信号时触发 `react_native.native_bridge_inventory` finding。
- finding 证据优先包含 JS 到原生映射状态、JS 方法调用、事件订阅、原生组件渲染、原生导出方法、原生模块文件、迁移动作建议和 remediation。
- `materials` 输出 React Native 原生模块迁移清单，并汇总 bridge 方法、事件、组件、native 导出方法、映射数量和映射缺口数量。
- `materials.reactNativeModules.migrationTasks[]` 必须从映射矩阵生成可认领任务，包含 `taskId`、`taskType`、`priority`、`status`、`ownerRole`、`sourceKey`、`mappingStatus`、`evidence`、`nativeEvidence[]`、`nextActions[]`、`acceptanceCriteria[]` 和 `testMatrix[]`。
- `materials --format react-native-tasks-jsonl|react-native-tasks-csv` 必须把 `migrationTasks[]` 导出为本地交接表，包含 `recordType = "react_native_migration_task"`、`schemaVersion = "react-native-migration-task.v1"`、项目路径、任务 ID、优先级、状态、ownerRole、映射状态、本地证据、native evidence 数量、下一步动作、验收口径、测试矩阵和 offline/no-auth/no-writeback 边界。
- `materials --react-native-task-owners-template` 必须从 `reactNativeModules.migrationTasks[]` 生成本地 owners 模板；`materials --react-native-task-owners <owners.json>` 只接受 `schemaVersion = "react-native-task-owners.v1"` 且 `projectPath` 匹配当前扫描项目的本地元数据文件，必须把真实 owner/team/status/priority/notes 合并到 RN migration tasks。只有真实非占位 owner 和真实非占位 team 同时存在时才算 assigned；`--fail-on-react-native-task-owner-gaps` 必须在缺 owners 文件、未分配、缺真实 owner/team、`TODO_*` 占位或 stale taskId 映射时返回退出码 2。
- `materials --format react-native-task-owner-readiness-jsonl|react-native-task-owner-readiness-csv` 必须把 `reactNativeTaskOwnerReadinessItems[]` 导出为本地交接表，包含 `recordType = "react_native_task_owner_readiness_item"`、`schemaVersion = "react-native-task-owner-readiness.v1"`、stable `handoffId`、type、task/owner 字段、reason/action、gate 摘要和 offline/no-auth/no-writeback 边界。
- `materials --react-native-task-evidence-template` 必须从 `reactNativeModules.migrationTasks[]` 生成本地 evidence 模板；`materials --react-native-task-evidence <evidence.json>` 只接受 `schemaVersion = "react-native-task-evidence.v1"` 且 `projectPath` 匹配当前扫描项目的本地元数据文件，必须拒绝 URL、绝对路径和越出项目根目录的 `evidenceRefs[]`，但不验证引用文件存在。
- `materials --react-native-task-evidence <evidence.json>` 必须把真实 status/result/reviewer/evidenceRefs/notes 合并到 RN migration tasks。只有真实非占位 reviewer、至少一个真实 evidenceRef、`status = done` 且 `result = passed` 同时满足时，`evidenceClosure.closureReady` 才能为 true；`--fail-on-react-native-task-evidence-gaps` 必须在缺 evidence 文件、缺 task 记录、placeholder、空白 reviewer、open/blocked/failed 或 stale taskId 映射时返回退出码 2。
- `materials --format react-native-task-evidence-readiness-jsonl|react-native-task-evidence-readiness-csv` 必须把 `reactNativeTaskEvidenceReadinessItems[]` 导出为本地交接表，包含 `recordType = "react_native_task_evidence_readiness_item"`、`schemaVersion = "react-native-task-evidence-readiness.v1"`、stable `handoffId`、type、task/evidence 字段、reason/action、gate 摘要和 offline/no-auth/no-writeback 边界。
- `materials --format react-native-task-readiness-jsonl|react-native-task-readiness-csv` 必须把当前 `reactNativeModules.migrationTasks[]` 导出为一行一个 RN migration task 的本地迁移复核状态板，包含 `recordType = "react_native_task_readiness"`、`schemaVersion = "react-native-task-readiness.v1"`、`readinessState`、`readyForMigrationReview`、`blockingReasons`、owner/evidence 下一步动作、task owner/evidence 合并字段和 offline/no-auth/no-writeback 边界；`--fail-on-react-native-task-readiness-gaps` 必须在任一当前 RN task 未同时具备 ready owner 与 closed evidence 时返回退出码 2。
- `materials --format deveco-build-log-tasks-jsonl|deveco-build-log-tasks-csv` 必须把 `devecoBuildLogTasks[]` 导出为本地交接表，包含 `recordType = "deveco_build_log_task"`、`schemaVersion = "deveco-build-log-task.v5"`、项目路径、任务 ID、类别、sourceIssueType、`triageOrder`、`isFirstFailure`、`blockedByTaskId`、`triageLane`、`triageReason`、`dedupeKey`、`sourceIssueCount`、`duplicateIssueCount`、`relatedEvidenceCount`、`relatedEvidenceRefs`、`dedupeReason`、`ownerLane`、`primaryOwnerRole`、`supportingOwnerRoles`、`ownerHandoffReason`、`ownerNextAction`、task owner/gate 字段、task evidence/gate/readiness 字段、task readiness 字段、优先级、状态、ownerRole、日志证据、下一步动作、验收口径、测试矩阵和 offline/no-auth/no-writeback 边界。
- `materials --format deveco-build-log-owner-workload-jsonl|deveco-build-log-owner-workload-csv` 必须把 `devecoBuildLogOwnerWorkload[]` 导出为本地 owner 负载表，包含 `recordType = "deveco_build_log_owner_workload"`、`schemaVersion = "deveco-build-log-owner-workload.v1"`、项目路径、workloadId、ownerLane、primaryOwnerRole、supportingOwnerRoles、taskCount、p0TaskCount、p1TaskCount、firstFailureTaskCount、blockedTaskCount、groupedTaskCount、duplicateIssueCount、sourceIssueTypes、sourceIssueTypeCount、taskIds、nextAction、workloadReason、handoffNote 和 offline/no-auth/no-writeback 边界。
- `materials --build-log-task-owners-template` 必须从 `devecoBuildLogTasks[]` 生成本地 owners 模板；`materials --build-log-task-owners <owners.json>` 只接受 `schemaVersion = "deveco-build-log-task-owners.v1"` 且 `projectPath` 匹配当前扫描项目的本地元数据文件，必须 trim/规范化 `projectPath`、`tasks` key 中的 taskId 和字符串字段，空白 taskId 或 trim 后重复 taskId 必须返回稳定 `invalid_config`。
- `materials --build-log-task-owners <owners.json>` 必须把真实 owner/team/status/priority/notes 合并到 `devecoBuildLogTasks[]`；只有真实非占位 owner 和真实非占位 team 同时存在时才算 assigned。`--fail-on-build-log-task-owner-gaps` 必须在缺 owners 文件、未分配、缺真实 owner/team、`TODO_*` 占位或 stale taskId 映射时返回退出码 2。
- `materials --format deveco-build-log-task-owner-readiness-jsonl|deveco-build-log-task-owner-readiness-csv` 必须把 `devecoBuildLogTaskOwnerReadinessItems[]` 导出为本地交接表，包含 `recordType = "deveco_build_log_task_owner_readiness_item"`、`schemaVersion = "deveco-build-log-task-owner-readiness.v1"`、stable `handoffId`、type、task/owner 字段、reason/action、gate 摘要和 offline/no-auth/no-writeback 边界。
- `materials --build-log-task-evidence-template` 必须从 `devecoBuildLogTasks[]` 生成本地 evidence 模板；`materials --build-log-task-evidence <evidence.json>` 只接受 `schemaVersion = "deveco-build-log-task-evidence.v1"` 且 `projectPath` 匹配当前扫描项目的本地元数据文件，必须 trim/规范化 `projectPath`、`tasks` key 中的 taskId 和字符串字段，空白 taskId 或 trim 后重复 taskId 必须返回稳定 `invalid_config`。
- `materials --build-log-task-evidence <evidence.json>` 必须要求非占位 `evidenceRefs[]` 是当前项目内的相对本地引用；URL、绝对路径或解析后越出当前项目的引用必须返回稳定 `invalid_config`，但不验证引用文件真实存在。只有真实非占位 reviewer、至少一个真实 evidenceRef、`status = done` 且 `result = passed` 同时满足时，`evidenceClosure.closureReady` 才能为 true；`--fail-on-build-log-task-evidence-gaps` 必须在缺 evidence 文件、缺 task 记录、placeholder、open/blocked/failed 或 stale taskId 映射时返回退出码 2。
- `materials --format deveco-build-log-task-evidence-readiness-jsonl|deveco-build-log-task-evidence-readiness-csv` 必须把 `devecoBuildLogTaskEvidenceReadinessItems[]` 导出为本地交接表，包含 `recordType = "deveco_build_log_task_evidence_readiness_item"`、`schemaVersion = "deveco-build-log-task-evidence-readiness.v1"`、stable `handoffId`、type、task/evidence 字段、reason/action、gate 摘要和 offline/no-auth/no-writeback 边界。
- `materials --format deveco-build-log-task-readiness-jsonl|deveco-build-log-task-readiness-csv` 必须把当前 `devecoBuildLogTasks[]` 导出为一行一个当前任务的本地复核状态板，包含 `recordType = "deveco_build_log_task_readiness"`、`schemaVersion = "deveco-build-log-task-readiness.v1"`、`readinessState`、`readyForRepairReview`、`blockingReasons`、`triageDependencyReady`、`triageDependencyGap`、`triageDependencyReadinessState`、owner/evidence 下一步动作、task owner/evidence 合并字段和 offline/no-auth/no-writeback 边界；该导出不得输出 stale owner/evidence 映射，stale 仍由 owner/evidence readiness 缺口表表达。
- `materials --fail-on-build-log-task-readiness-gaps` 必须输出 `devecoBuildLogTaskReadinessGate`，gate scope 为 `deveco_build_log_task_repair_readiness`；只有当前每个 build-log task 都有真实 owner/team、owner 未 blocked、真实 reviewer/evidenceRefs、`status = done`、`result = passed`、evidence 未 blocked，且 `blockedByTaskId` 指向的前置任务也 ready 时 `ok = true`。如果当前任务自身 owner/evidence ready 但前置任务未 ready，当前任务必须输出 `readinessState = "triage_dependency_gap"`、`triageDependencyGap = true` 和 `blocked_by_unready_task:<taskId>` 阻塞原因；gate 还必须输出 `readyTaskIds[]`、`blockedTaskIds[]`、`ownerGapTaskIds[]`、`evidenceGapTaskIds[]`、`ownerAndEvidenceGapTaskIds[]`、`triageDependencyGapTaskIds[]` 和 `triageDependencyBlockerTaskIds[]`，供 CI 或本地脚本直接定位可复核任务、下游受阻任务与前置 blocker。该 gate 不运行 DevEco/Hvigor、不检查 evidenceRefs 文件真实存在、不生成或签名构建产物、不写回 owners/evidence 文件、不声称上架或审核通过。
- `materials --format android-validation-tasks-jsonl|android-validation-tasks-csv` 必须把 `androidValidationTasks[]` 导出为本地交接表，包含 `recordType = "android_validation_task"`、`schemaVersion = "android-validation-task.v1"`、项目路径、任务 ID、类别、优先级、状态、ownerRole、本地证据、required/present signals、触发证据、task owner 字段、owner readiness 字段、task evidence 字段、evidence readiness 字段、下一步动作、验收口径、测试矩阵和 offline/no-auth/no-writeback 边界。
- `materials --format android-validation-task-readiness-jsonl|android-validation-task-readiness-csv` 必须把 `androidValidationTasks[]` 导出为本地任务状态板，包含 owner/evidence 是否就绪、readyForReleaseReview、blockingReasons 和下一步动作，方便负责人判断哪些任务可进入人工发布前复核；`--fail-on-task-readiness-gaps` 必须把这些判断提升为本地门禁退出码，并输出 `readyTaskIds[]`、`blockedTaskIds[]`、`ownerGapTaskIds[]`、`evidenceGapTaskIds[]` 和 `ownerAndEvidenceGapTaskIds[]` 供 CI 或本地脚本直接消费。
- `materials --format android-validation-task-owner-readiness-jsonl|android-validation-task-owner-readiness-csv` 必须把 `androidValidationTaskOwnerReadinessItems[]` 导出为本地交接表，包含缺 owners 文件、未分配 task、placeholder 和 stale owner mapping，保证没有当前 task 行的 stale 映射也能进入表格或脚本。
- `materials --format android-validation-task-evidence-readiness-jsonl|android-validation-task-evidence-readiness-csv` 必须把 `androidValidationTaskEvidenceReadinessItems[]` 导出为本地交接表，包含缺 evidence 文件、缺 task 记录、placeholder、open/blocked/failed 和 stale evidence mapping，保证没有当前 task 行的 stale 映射也能进入表格或脚本。
- migration task 只做本地交接材料，不创建外部 ticket、不写回仓库、不声明已完成 HarmonyOS 实现。

### FR-39 ArkTS API/import 风险识别

工具必须从 HarmonyOS ArkTS/TS 源码中识别敏感系统能力 import 和典型 API 调用，输出权限、隐私和真机测试清单。

验收：

- 扫描 `.ets`、`.ts`、`.js` 源码中的 `@ohos.*`、`@kit.*` import。
- `scan.arktsApiUsages[]` 记录能力分类、来源模块、调用类型、证据文件和行号。
- 能识别 WebView、定位、相机/相册、录音/麦克风、文件、推送、支付/IAP、账号登录等第一批能力。
- 存在敏感 ArkTS API 使用时触发 `arkts.sensitive_api_usage` finding。
- finding 证据包含 import 或调用行、能力分类、隐私主题和 remediation。
- `materials` 输出 ArkTS API 使用清单。
- ArkTS 账号登录 API/import 必须进入 `materials.accountAuthChecklist[]`，并在 `accountAuthChecklist[].arktsApiUsages[]` 中保留模块、调用类型、符号、主题和证据位置；当缺少 token/session、服务端校验、退出或撤销授权等本地闭环信号时，必须进入 `accountAuthChecklist[].validationReview.issues[]`。
- ArkTS notification API/import 必须进入 materials 通知/推送清单，并在缺少通知授权状态处理、展示、点击、关闭通知降级和目标真机矩阵证据时，输出 `sourceLanguage = "arkts"` 的 `notificationPushValidationIssues[]`、`arkts.notification_push_validation_evidence` 和通知/推送 `validationReview.issues[]`。
- ArkTS 文件/媒体 API/import 必须进入 materials 存储/文件清单，并在缺少沙箱读写、Picker/媒体结果处理、MIME/大小校验、取消/权限拒绝/空间不足/错误恢复和目标真机矩阵证据时，输出 `sourceLanguage = "arkts"` 的 `storageFileValidationIssues[]`、`arkts.storage_file_validation_evidence`、存储/文件 `validationReview.issues[]` 和 `category = "storage_file"` 的 validation task。
- ArkTS 相机/相册/媒体选择 API/import 必须进入 materials 相机/相册/媒体选择清单，并在缺少 Picker 结果处理、拍摄输出、相机会话生命周期、媒体 URI、EXIF/隐私、MIME/大小校验、取消/错误恢复和目标真机矩阵证据时，输出 `sourceLanguage = "arkts"` 的 `mediaPickerValidationIssues[]`、`arkts.media_picker_validation_evidence`、媒体 `validationReview.issues[]` 和 `category = "media_picker"` 的 validation task。
- ArkTS 音频/麦克风 API/import 必须进入 materials 音频/麦克风清单，并在缺少 MICROPHONE 授权/拒绝处理、录音开始/停止、资源释放、BusinessError/中断恢复、格式/时长/大小治理、录音提示/隐私材料或目标真机麦克风矩阵证据时，输出 `sourceLanguage = "arkts"` 的 `audioMicrophoneValidationIssues[]`、`arkts.audio_microphone_validation_evidence`、音频 `validationReview.issues[]` 和 `category = "audio_microphone"` 的 validation task。
- ArkTS 网络请求 API/import 必须进入 materials 网络请求清单，并在缺少响应码/结果解析、BusinessError/断网/超时恢复、重试幂等、destroy/cancel 资源释放、HTTPS/域名/header 治理、上传下载限制或目标真机弱网矩阵证据时，输出 `sourceLanguage = "arkts"` 的 `networkRequestValidationIssues[]`、`arkts.network_request_validation_evidence`、网络请求 `validationReview.issues[]` 和 `category = "network_request"` 的 validation task。
- ArkTS IAP/Purchase Kit API/import 必须进入 materials 支付/IAP 清单，并在缺少购买结果处理、确认/消耗/finish、purchaseToken/orderId 或 receipt 绑定、服务端校验、权益发放、恢复购买、退款/订阅治理或 IAP 沙盒/目标真机矩阵证据时，输出 `sourceLanguage = "arkts"` 的 `iapValidationIssues[]`、`arkts.iap_validation_evidence`、IAP `validationReview.issues[]` 和 `category = "iap"` 的 validation task。
- ArkTS `@ohos.geoLocationManager`、`geoLocationManager.getCurrentLocation(...)`、`getLastLocation(...)` 或 `locationChange` API/import 必须进入定位闭环证据链，保留 `sourceLanguage = "arkts"` 和 `arktsApiUsage`；当缺少权限授权/拒绝处理、精确/模糊定位降级、定位服务不可用兜底、结果/错误处理、订阅清理、频率耗电治理或目标真机矩阵证据时，输出 `arkts.location_validation_evidence`、`sourceLanguage = "arkts"` 的 `locationValidationIssues[]`、定位 `validationReview.issues[]` 和 `category = "location"` 的 validation task，且 ArkTS-only 样例不得触发 `android.location_migration` 或 `android.location_validation_evidence`。
- 该能力只做本地静态清单，不声称 API 废弃、漏洞或版本推荐。

### FR-40A Android WebView/JSBridge/文件上传下载迁移识别

工具必须从真实 Android 源项目中识别原生 WebView 高风险用法，输出 WebView、JSBridge、文件上传、下载、导航、存储和 cookie 相关迁移清单。

验收：

- 扫描 `.java`、`.kt`、`.kts` 和 Android XML 源文件。
- `scan.androidWebViewSignals[]` 记录信号类型、API、来源语言、ArkTS API 证据、证据文件、行号、迁移风险和迁移动作。
- 能识别 `android.webkit.WebView`、`setJavaScriptEnabled(true)`、`addJavascriptInterface`、`evaluateJavascript`、`loadUrl`、`WebViewClient`、`WebChromeClient`、`onShowFileChooser`、`setDownloadListener`、DOM storage、mixed content、third-party cookies 和 file access 设置。
- 存在 Android WebView 信号时触发 `android.webview_migration` finding。
- finding 证据包含源码行、API、风险分类、迁移动作和来源证据。
- `materials` 输出 Android WebView/JSBridge 迁移清单。
- `profile --json` 的 Android 迁移源决策面输出 `webViewSignalCount`。
- 该能力只做本地静态清单，不加载 URL、不执行 JavaScript、不读取 cookie/login state、不生成 HarmonyOS ArkWeb 代码。

### FR-40B Android 定位运行时链路迁移识别

工具必须从真实 Android 源项目中识别定位权限、定位 SDK、前后台定位、连续更新、地理围栏和高精度定位风险，输出定位迁移清单。

验收：

- 扫描 `AndroidManifest.xml`、`.java`、`.kt` 和 `.kts` 源文件。
- `scan.androidLocationSignals[]` 记录信号类型、API/权限、证据文件、行号、迁移风险和迁移动作。
- 能识别 `ACCESS_FINE_LOCATION`、`ACCESS_COARSE_LOCATION`、`ACCESS_BACKGROUND_LOCATION`、`FOREGROUND_SERVICE_LOCATION`、`android:foregroundServiceType="location"`、`FusedLocationProviderClient`、`LocationServices.getFusedLocationProviderClient`、`getCurrentLocation`、`getLastLocation`、`requestLocationUpdates`、`LocationCallback`、`LocationRequest`、高精度定位、`LocationManager` 和 `GeofencingClient/addGeofences`。
- 存在 Android 定位信号时触发 `android.location_migration` finding。
- finding 证据包含源码或 Manifest 行、API/权限、风险分类、迁移动作和来源证据。
- `materials` 输出 Android 定位迁移清单。
- `profile --json` 的 Android 迁移源决策面输出 `locationSignalCount`。
- 该能力只做本地静态清单，不请求设备定位、不运行地图 SDK、不触发权限弹窗、不生成 HarmonyOS 定位代码。

### FR-40B.1 Android 定位闭环证据

工具必须在识别 Android 定位入口后，继续检查仓库中是否存在本地可见的权限、精度降级、provider/GMS 降级、定位结果、订阅生命周期、地理围栏、耗电频率和目标真机矩阵闭环证据。

验收：

- 扫描 `.java`、`.kt` 和 `.kts` 源文件。
- `scan.locationValidationSignals[]` 记录闭环信号类型、API、证据文件、行号、主题和复核动作。
- 能识别定位权限授权/拒绝处理、粗略/精确定位降级、Google Play services 或系统 provider 不可用降级、`onLocationResult` / `onLocationAvailability` / failure listener、`removeLocationUpdates`、`GeofencingEvent` / 地理围栏错误处理、定位请求频率/距离/超时治理和目标真机定位矩阵记录。
- 存在 Android 定位信号但缺少闭环证据组合时触发 `android.location_validation_evidence` finding。
- finding 证据包含触发定位信号、已发现闭环信号、缺失信号、证据文件、行号、复核动作和来源证据。
- `materials` 在 `androidLocationSignals[].validationReview` 中输出定位闭环证据和缺口。
- `materials.summary` 输出 `locationValidationSignalCount` 与 `locationValidationIssueCount`。
- 该能力只做本地静态检查，不请求设备定位、不运行地图 SDK、不触发权限弹窗、不探测 GMS/HMS、不注册地理围栏、不生成 HarmonyOS 定位代码。

### FR-40B.1A ArkTS 定位闭环证据

工具必须把 ArkTS 定位 API/import 从普通能力清单推进到可交接的定位闭环证据缺口，而不是让 HarmonyOS 源码只停留在“看见了 geoLocationManager”。

验收：

- 扫描 `.ets`、`.ts` 和 `.js` ArkTS/TS/JS 源文件。
- `scan.androidLocationSignals[]` 中的 ArkTS 定位行必须保留 `sourceLanguage = "arkts"`、`kind = "arkts_api"`、`arktsApiUsage`、证据文件、行号、迁移风险和复核动作；该数组沿用既有定位 materials 模型承载 Android/ArkTS 定位事实，但规则归因必须按 `sourceLanguage` 分开。
- `scan.locationValidationSignals[]` 必须能记录 ArkTS 定位闭环信号，包含权限状态处理、精确/模糊定位降级、定位服务不可用兜底、结果/错误处理、订阅清理、频率/耗电治理和目标真机定位矩阵证据。
- 当 ArkTS 定位入口存在但本地缺少闭环证据组合时，触发 `arkts.location_validation_evidence` finding；finding 证据包含触发 API、`sourceLanguage = "arkts"`、`arktsApiUsage`、已发现闭环信号、缺失信号、证据文件、行号、复核动作和来源证据。
- ArkTS-only 定位样例不得触发 `android.location_migration` 或 `android.location_validation_evidence`；Android 定位规则只能消费 Android 来源信号。
- `materials` 在 `androidLocationSignals[].validationReview` 中输出 ArkTS 定位闭环证据和缺口，并在 `summary` 中输出 `arktsLocationSignalCount`、`arktsLocationValidationSignalCount` 和 `arktsLocationValidationIssueCount`。
- `androidValidationTasks[]` 必须为 ArkTS 定位缺口生成 `category = "location"`、`sourceLanguage = "arkts"`、`targetName = "geoLocationManager.getCurrentLocation"` 等稳定字段的本地交接任务。
- 该能力只做本地静态检查，不请求设备定位、不执行 HarmonyOS SDK、不触发权限弹窗、不读取设备位置、不探测定位服务状态、不生成 HarmonyOS 定位代码、不给上架或合规通过结论。

### FR-40B.1B ArkTS 相机/相册/媒体选择闭环证据

工具必须把 ArkTS 相机、相册、媒体选择 API/import 从普通能力清单推进到可交接的拍摄/选择闭环证据缺口，而不是让 HarmonyOS 源码只停留在“看见了 camera/photoAccessHelper”。

验收：

- 扫描 `.ets`、`.ts` 和 `.js` ArkTS/TS/JS 源文件。
- `scan.androidMediaSignals[]` 中的 ArkTS 媒体行必须保留 `sourceLanguage = "arkts"`、`kind = "arkts_api"`、`arktsApiUsage`、证据文件、行号、迁移风险和复核动作；该数组沿用既有 media picker materials 模型承载 Android/ArkTS 媒体事实，但规则归因必须按 `sourceLanguage` 分开。
- `scan.mediaPickerValidationSignals[]` 必须能记录 ArkTS 媒体闭环信号，包含 Picker 结果处理、拍摄输出、相机会话生命周期、媒体 URI/asset 处理、EXIF/隐私处理、MIME/大小校验和取消/BusinessError/权限拒绝恢复。
- 当 ArkTS 相机/相册/媒体入口存在但本地缺少闭环证据组合时，触发 `arkts.media_picker_validation_evidence` finding；finding 证据包含触发 API、`sourceLanguage = "arkts"`、`arktsApiUsage`、已发现闭环信号、缺失信号、证据文件、行号、复核动作和来源证据。
- ArkTS-only 媒体样例不得触发 `android.media_picker_migration` 或 `android.media_picker_validation_evidence`；Android 媒体规则只能消费 Android 来源信号。
- `materials` 在 `androidMediaSignals[].validationReview` 中输出 ArkTS 媒体闭环证据和缺口，并在 `summary` 中输出 `arktsMediaSignalCount`、`arktsMediaPickerValidationSignalCount` 和 `arktsMediaPickerValidationIssueCount`。
- `androidValidationTasks[]` 必须为 ArkTS 媒体缺口生成 `category = "media_picker"`、`sourceLanguage = "arkts"`、`targetName = "camera.getCameraManager"` 等稳定字段的本地交接任务。
- 该能力只做本地静态检查，不打开相机、不读取照片或视频、不执行 HarmonyOS SDK、不触发权限弹窗、不抽取 EXIF 内容、不上传媒体、不生成 HarmonyOS 相机或 Picker 代码、不给上架或合规通过结论。

### FR-40B.1C ArkTS 音频/麦克风闭环证据

工具必须把 ArkTS 音频、录音和麦克风 API/import 从普通能力清单推进到可交接的录音闭环证据缺口，而不是让 HarmonyOS 源码只停留在“看见了 audio/getAudioManager”。

验收：

- 扫描 `.ets`、`.ts` 和 `.js` ArkTS/TS/JS 源文件。
- `scan.audioMicrophoneSignals[]` 中的 ArkTS 音频行必须保留 `sourceLanguage = "arkts"`、`kind = "arkts_api"`、`arktsApiUsage`、证据文件、行号、迁移风险和复核动作。
- `scan.audioMicrophoneValidationSignals[]` 必须能记录 MICROPHONE 授权/拒绝、录音开始/停止、资源释放、BusinessError/中断恢复、格式/时长/大小治理、录音提示/隐私材料和目标真机麦克风矩阵信号。
- 当 ArkTS 音频/麦克风入口存在但本地缺少闭环证据组合时，触发 `arkts.audio_microphone_validation_evidence` finding；finding 证据包含触发 API、`sourceLanguage = "arkts"`、`arktsApiUsage`、已发现闭环信号、缺失信号、证据文件、行号、复核动作和来源证据。
- `materials` 在 `audioMicrophoneSignals[].validationReview` 中输出 ArkTS 音频/麦克风闭环证据和缺口，并在 `summary` 中输出 `arktsAudioMicrophoneSignalCount`、`arktsAudioMicrophoneValidationSignalCount` 和 `arktsAudioMicrophoneValidationIssueCount`。
- `androidValidationTasks[]` 必须为 ArkTS 音频缺口生成 `category = "audio_microphone"`、`sourceLanguage = "arkts"`、`targetName = "audio.getAudioManager"` 等稳定字段的本地交接任务。
- 该能力只做本地静态检查，不请求麦克风权限、不录音、不打开文件、不执行 HarmonyOS SDK、不触发权限弹窗、不生成录音代码、不给上架或合规通过结论。

### FR-40B.1D ArkTS 网络请求闭环证据

工具必须把 ArkTS HTTP、NetworkKit 和网络请求 API/import 从普通能力清单推进到可交接的网络闭环证据缺口，而不是让 HarmonyOS 源码只停留在“看见了 http.createHttp/request”。

验收：

- 扫描 `.ets`、`.ts` 和 `.js` ArkTS/TS/JS 源文件。
- `scan.networkRequestSignals[]` 中的 ArkTS 网络请求行必须保留 `sourceLanguage = "arkts"`、`kind = "arkts_api"`、`arktsApiUsage`、证据文件、行号、迁移风险和复核动作。
- `scan.networkRequestValidationSignals[]` 必须能记录响应码/结果解析、BusinessError/断网/超时恢复、重试/退避/幂等、destroy/cancel/off 资源释放、HTTPS/域名/header/token 治理、上传下载限制和目标真机弱网矩阵信号。
- 当 ArkTS 网络请求入口存在但本地缺少闭环证据组合时，触发 `arkts.network_request_validation_evidence` finding；finding 证据包含触发 API、`sourceLanguage = "arkts"`、`arktsApiUsage`、已发现闭环信号、缺失信号、证据文件、行号、复核动作和来源证据。
- `materials` 在 `networkRequestSignals[].validationReview` 中输出 ArkTS 网络请求闭环证据和缺口，并在 `summary` 中输出 `arktsNetworkRequestSignalCount`、`arktsNetworkRequestValidationSignalCount` 和 `arktsNetworkRequestValidationIssueCount`。
- `androidValidationTasks[]` 必须为 ArkTS 网络请求缺口生成 `category = "network_request"`、`sourceLanguage = "arkts"`、`targetName = "httpRequest.request"` 等稳定字段的本地交接任务。
- 该能力只做本地静态检查，不发送 HTTP 请求、不扫描 URL、不读取 token/cookie/session、不执行 HarmonyOS SDK、不触发权限弹窗、不生成网络请求代码、不给上架或合规通过结论。

### FR-40B.2 Android 地图 SDK/MapView 迁移识别

工具必须从真实 Android 源项目中识别地图 SDK、MapView、地图控制器、Marker/Overlay、Camera/Viewport 和地图 UI 设置风险，输出地图迁移清单。

验收：

- 扫描 Gradle 依赖、`.java`、`.kt`、`.kts` 和相关 XML 源文件。
- `scan.androidMapSignals[]` 记录信号类型、API/依赖、证据文件、行号、迁移风险和迁移动作。
- 能识别 `com.google.android.gms:play-services-maps`、`com.google.android.libraries.maps`、`com.huawei.hms:maps`、AMap 地图依赖、`MapView`、`GoogleMap`、`getMapAsync`、`MarkerOptions`、`PolylineOptions`、`CameraUpdateFactory`、`LatLngBounds` 和 `UiSettings`。
- 存在 Android 地图信号时触发 `android.map_sdk_migration` finding。
- finding 证据必须优先覆盖不同地图信号类型，至少能同时暴露 SDK 依赖、MapView、getMapAsync、GoogleMap、Marker/Overlay、Camera/Viewport 和地图 UI 代表证据。
- `materials` 输出 Android 地图 SDK/MapView 迁移清单。
- `materials.summary` 输出 `androidMapSignalCount`。
- 该能力只做本地静态清单，不运行地图 SDK、不请求设备定位、不访问地图服务、不生成 HarmonyOS 地图代码。

### FR-40B.3 Android 地图 SDK/MapView 闭环证据

工具必须在识别 Android 地图入口后，继续检查仓库中是否存在本地可见的地图生命周期、加载完成/失败兜底、Marker/Overlay、Camera/Viewport、弱网/离线和目标真机地图矩阵闭环证据。

验收：

- 扫描 `.java`、`.kt`、`.kts` 和本地材料文件。
- `scan.mapValidationSignals[]` 记录闭环信号类型、API、证据文件、行号、主题和复核动作。
- 能识别地图生命周期转发、`getMapAsync`/`onMapReady`、地图加载完成或失败兜底、Marker/Overlay 验证、Camera/Viewport 验证、弱网/离线兜底和目标真机地图矩阵记录。
- 存在 Android 地图信号但缺少闭环证据组合时触发 `android.map_validation_evidence` finding。
- finding 证据包含触发地图信号、已发现闭环信号、缺失信号、证据文件、行号、复核动作和来源证据。
- `materials` 在 `androidMapSignals[].validationReview` 中输出地图闭环证据和缺口。
- `materials.summary` 输出 `mapValidationSignalCount` 与 `mapValidationIssueCount`。
- `androidValidationTasks[]` 必须为地图缺口生成 `category = "map_sdk"` 的本地交接任务，保留 required/present signals、triggeringEvidenceRefs、testMatrix 和 offline/no-auth/no-writeback 边界。
- 该能力只做本地静态检查，不运行地图 SDK、不请求设备定位、不访问地图服务、不探测 GMS/HMS、不生成 HarmonyOS 地图代码。

### FR-40C Android 相机/相册/媒体选择迁移识别

工具必须从真实 Android 源项目中识别相机权限、相册/媒体选择、系统相机 Intent、CameraX、MediaStore、EXIF 元数据和媒体依赖风险，输出相机/相册/媒体选择迁移清单。

验收：

- 扫描 `AndroidManifest.xml`、Gradle 依赖、`.java`、`.kt`、`.kts` 和相关 XML 源文件。
- `scan.androidMediaSignals[]` 记录信号类型、API/权限/依赖、证据文件、行号、媒体主题、迁移风险和迁移动作。
- 能识别 `android.permission.CAMERA`、`READ_MEDIA_IMAGES`、`READ_MEDIA_VIDEO`、`READ_MEDIA_VISUAL_USER_SELECTED`、`ACCESS_MEDIA_LOCATION`、`MediaStore.ACTION_IMAGE_CAPTURE`、`MediaStore.ACTION_VIDEO_CAPTURE`、`Intent.ACTION_PICK`、`Intent.ACTION_GET_CONTENT`、`Intent.ACTION_OPEN_DOCUMENT`、`ActivityResultContracts.PickVisualMedia`、`ActivityResultContracts.TakePicture`、CameraX `ProcessCameraProvider` / `ImageCapture` / `PreviewView`、MediaStore 和 `ExifInterface`。
- Gradle 中 CameraX、相册/媒体选择或 EXIF 相关依赖必须进入媒体迁移清单；CameraX 依赖命中 SDK 风险矩阵。
- 存在 Android 相机/相册/媒体选择信号时触发 `android.media_picker_migration` finding。
- finding 证据包含源码、Manifest 或 Gradle 行、API/权限/依赖、风险分类、迁移动作和来源证据。
- `materials` 输出 Android 相机/相册/媒体选择迁移清单。
- `profile --json` 的 Android 迁移源决策面输出 `mediaSignalCount`。
- 该能力只做本地静态清单，不打开相机、不读取照片/视频、不触发权限弹窗、不运行 CameraX、不生成 HarmonyOS 相机或 Picker 代码。

### FR-40D Android 后台任务调度迁移识别

工具必须从真实 Android 源项目中识别 WorkManager、AlarmManager、JobScheduler、前台服务、开机重建、精确闹钟和电池策略风险，输出后台任务调度迁移清单。

验收：

- 扫描 `AndroidManifest.xml`、Gradle 依赖、`.java`、`.kt`、`.kts` 和相关 XML 源文件。
- `scan.androidBackgroundTaskSignals[]` 记录信号类型、API/权限/组件/依赖、证据文件、行号、任务主题、迁移风险和迁移动作。
- 能识别 `SCHEDULE_EXACT_ALARM`、`USE_EXACT_ALARM`、`RECEIVE_BOOT_COMPLETED`、`WAKE_LOCK`、`FOREGROUND_SERVICE`、`REQUEST_IGNORE_BATTERY_OPTIMIZATIONS`、`WorkManager`、`OneTimeWorkRequest`、`PeriodicWorkRequest`、`Constraints`、`Worker`、`AlarmManager`、`setExactAndAllowWhileIdle`、`Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM`、`JobScheduler`、`JobInfo.Builder`、`JobService`、开机 receiver 和前台服务声明。
- Gradle 中 AndroidX WorkManager 相关依赖必须进入后台任务迁移清单，并命中 SDK 风险矩阵。
- 存在 Android 后台任务调度信号时触发 `android.background_task_migration` finding。
- finding 证据包含源码、Manifest 或 Gradle 行、API/权限/组件/依赖、风险分类、迁移动作和来源证据。
- `materials` 输出 Android 后台任务调度迁移清单。
- `profile --json` 的 Android 迁移源决策面输出 `backgroundTaskSignalCount`。
- 该能力只做本地静态清单，不执行后台任务、不设置闹钟、不调度 Job、不触发开机广播、不探测电池优化状态、不生成 HarmonyOS 后台任务代码。

### FR-40D.1 Android 后台任务调度闭环证据

工具必须在识别 Android 后台任务调度入口后，继续检查仓库中是否存在本地可见的调度结果、幂等、系统约束、权限拒绝、生命周期、省电和目标真机矩阵证据。

验收：

- 扫描 `.java`、`.kt` 和 `.kts` 源文件，但不执行 WorkManager、不设置闹钟、不调度 Job、不触发开机广播、不探测电池优化状态、不发送通知。
- `scan.backgroundTaskValidationSignals[]` 记录闭环信号类型、API、证据文件、行号、主题和复核动作。
- 能识别 Worker `Result.success/retry/failure`、`setBackoffCriteria`、`runAttemptCount`、`enqueueUniqueWork` / `enqueueUniquePeriodicWork` / `ExistingWorkPolicy`、约束不可满足降级、`ACTION_REQUEST_SCHEDULE_EXACT_ALARM` / 精确闹钟拒绝降级、`AlarmManager.cancel` / PendingIntent 更新取消、`BOOT_COMPLETED` / `MY_PACKAGE_REPLACED` 重排队、`startForeground` / `NotificationChannel` / `stopForeground` / `stopSelf`、Doze/电池优化治理和目标真机后台任务矩阵记录。
- 存在 Android 后台任务调度信号但缺少“调度/结果闭环 + 系统状态/生命周期闭环 + 目标真机后台任务矩阵”组合时触发 `android.background_task_validation_evidence` finding。
- finding 证据包含触发后台任务信号、已发现闭环信号、缺失信号、证据文件、行号、复核动作和来源证据。
- `materials` 在 `androidBackgroundTaskSignals[].validationReview` 中输出后台任务闭环证据和缺口。
- `materials.summary` 输出 `backgroundTaskValidationSignalCount` 与 `backgroundTaskValidationIssueCount`。
- 该能力只做本地静态检查，不执行后台任务、不设置闹钟、不调度 Job、不触发开机广播、不申请特殊权限、不探测电池优化状态、不发送通知、不生成 HarmonyOS 后台任务代码。

### FR-40E Android 蓝牙/BLE/NFC/扫码设备能力迁移识别

工具必须从真实 Android 源项目中识别蓝牙、BLE、NFC、扫码和相关设备能力风险，输出设备能力迁移清单。

验收：

- 扫描 `AndroidManifest.xml`、Gradle 依赖、`.java`、`.kt`、`.kts` 和相关 XML 源文件。
- `scan.androidDeviceCapabilitySignals[]` 记录信号类型、API/权限/feature/依赖、证据文件、行号、设备主题、迁移风险和迁移动作。
- 能识别 `BLUETOOTH`、`BLUETOOTH_ADMIN`、`BLUETOOTH_SCAN`、`BLUETOOTH_CONNECT`、`BLUETOOTH_ADVERTISE`、`NFC`、`android.hardware.bluetooth_le`、`android.hardware.nfc`、`BluetoothAdapter`、`BluetoothLeScanner`、`ScanCallback`、`BluetoothGatt`、`BluetoothSocket`、`NfcAdapter`、`IsoDep`、`Ndef`、`BarcodeScanning`、`BarcodeScanner`、ZXing `IntentIntegrator` / `BarcodeView`。
- Gradle 中 ML Kit BarcodeScanning、ZXing 和 BLE 相关依赖必须进入设备能力迁移清单，并命中 SDK 风险矩阵。
- 存在 Android 蓝牙/BLE/NFC/扫码信号时触发 `android.device_capability_migration` finding。
- finding 证据包含源码、Manifest 或 Gradle 行、API/权限/feature/依赖、风险分类、迁移动作和来源证据。
- `materials` 输出 Android 蓝牙/BLE/NFC/扫码设备能力迁移清单。
- `profile --json` 的 Android 迁移源决策面输出 `deviceCapabilitySignalCount`。
- 该能力只做本地静态清单，不探测蓝牙/NFC 硬件、不打开相机、不触发权限弹窗、不连接外设、不读取 NFC Tag、不生成 HarmonyOS 设备 API 代码。

### FR-40E.1 Android 蓝牙/BLE/NFC/扫码设备能力闭环证据

工具必须在识别 Android 设备能力入口后，继续检查仓库中是否存在本地可见的权限、硬件状态、外设协议、扫码结果和测试矩阵闭环证据。

验收：

- 扫描 `.java`、`.kt` 和 `.kts` 源文件，但不探测硬件、不打开相机、不触发权限、不连接外设、不读取 NFC Tag。
- `scan.deviceCapabilityValidationSignals[]` 记录闭环信号、API/证据类别、文件、行号、主题和复核动作。
- 能识别权限状态处理、无硬件/蓝牙关闭降级、BLE scan callback 成功/失败/停止、GATT 连接状态/服务发现/特征读写/通知/断连清理、NFC Tag null/unsupported tech/TagLost/IOException/close、扫码成功/失败/取消和外设/真机矩阵证据。
- 当 `scan.androidDeviceCapabilitySignals[]` 非空，但没有同时出现至少一类权限/硬件/测试矩阵治理信号和至少一类 BLE/GATT/NFC/扫码运行时闭环信号时，触发 `android.device_capability_validation_evidence` finding。
- finding 证据包含触发设备能力信号、期望信号、已发现信号、本地证据位置和复核动作。
- `materials` 在 Android 蓝牙/BLE/NFC/扫码设备能力迁移清单中输出 `validationReview`，包含闭环信号和缺口。
- 该能力只提示“本地仓库缺少可见设备能力闭环证据”，不声称业务一定不可上线，不替代目标真机、实物外设或应用市场审核。

### FR-40E.2 ArkTS 蓝牙/BLE/NFC/扫码设备能力闭环证据

工具必须在 ArkTS/HarmonyOS 源码出现蓝牙、BLE、NFC 或扫码 API 入口时，把“看见了设备能力 API”推进到可交接的设备/外设闭环证据缺口。

验收：

- 扫描 `.ets` 和 `.ts` 源文件，但不请求权限、不扫描蓝牙设备、不连接外设、不读取 NFC Tag、不打开相机、不执行 Scan Kit。
- 能识别 `@ohos.bluetooth.*`、`@ohos.nfc.*`、`@kit.ScanKit`、`ble.startBLEScan(...)`、`ble.createGattClientDevice(...)`、`nfc.getNfcTagInfo(...)` 和 `scanBarcode(...)` 等 ArkTS API/import/call。
- `scan.androidDeviceCapabilitySignals[]` 中 ArkTS 行必须保留 `sourceLanguage = "arkts"`、`kind = "arkts_api"`、`arktsApiUsage`、migrationRisk、migrationAction、文件、行号和证据摘录。
- ArkTS 设备能力入口存在但本地源码缺少闭环证据组合时，必须生成 `scan.deviceCapabilityValidationIssues[]` 中 `sourceLanguage = "arkts"` 的 issue，包含 `arktsApiUsage`、required/present signals、triggering signals、证据和动作。
- ArkTS 设备能力缺口必须触发 `arkts.device_capability_validation_evidence` finding，不得误触发 Android 专属的 `android.device_capability_migration` 或 `android.device_capability_validation_evidence`。
- materials 的设备能力清单中 ArkTS 行必须包含 `sourceLanguage = "arkts"` 和 `validationReview.issues[]`。
- `androidValidationTasks[]` 必须为 ArkTS 设备能力缺口生成 `category = "device_capability"`、`sourceLanguage = "arkts"` 的本地交接任务。
- 临时补权限状态处理、硬件/蓝牙关闭降级、BLE scan callback、GATT 生命周期、NFC Tag 错误恢复、扫码结果/失败/取消和目标真机/外设矩阵证据后，不再触发 ArkTS 设备能力缺口。
- 该能力只提示“本仓库缺少本地可见 ArkTS 设备能力闭环证据”，不判断硬件可用性、不替代实物外设联调、不创建外部工单、不替代上架审核。

### FR-40F Android 生物认证/Keystore/加密存储迁移识别

工具必须从真实 Android 源项目中识别生物认证、Android Keystore、加密存储和密码学调用风险，输出安全认证与加密存储迁移清单。

验收：

- 扫描 `AndroidManifest.xml`、Gradle 依赖、`.java`、`.kt`、`.kts` 和相关 XML 源文件。
- `scan.androidSecuritySignals[]` 记录信号类型、API/权限/依赖、证据文件、行号、安全主题、迁移风险和迁移动作。
- 能识别 `USE_BIOMETRIC`、`USE_FINGERPRINT`、`BiometricPrompt`、`BiometricManager`、`BiometricPrompt.CryptoObject`、`FingerprintManager`、`AndroidKeyStore`、`KeyStore.getInstance("AndroidKeyStore")`、`KeyGenParameterSpec`、`KeyProperties`、`setUserAuthenticationRequired(true)`、`setUserAuthenticationParameters`、`setInvalidatedByBiometricEnrollment`、`EncryptedSharedPreferences`、`MasterKey`、Tink `AndroidKeysetManager` / `KeysetHandle` 和 JCA `Cipher` / `Signature` / `Mac` / `MessageDigest`。
- Gradle 中 AndroidX Biometric、AndroidX Security Crypto 和 Tink Android 相关依赖必须进入安全认证迁移清单，并命中 SDK 风险矩阵。
- 存在 Android 生物认证/Keystore/加密存储信号时触发 `android.security_auth_storage_migration` finding。
- finding 证据包含源码、Manifest 或 Gradle 行、API/权限/依赖、风险分类、迁移动作和来源证据。
- `materials` 输出 Android 生物认证/Keystore/加密存储迁移清单。
- `profile --json` 的 Android 迁移源决策面输出 `securitySignalCount`。
- 该能力只做本地静态清单，不触发生物认证、不读取 token、不导出密钥、不解密数据、不声称硬件安全等级、不生成 HarmonyOS 安全代码。

### FR-40F.1 Android 生物认证/Keystore/加密存储闭环证据

工具必须在识别 Android 安全认证入口后，继续检查仓库中是否存在本地可见的认证回调、能力降级、密钥生命周期、密钥失效恢复、安全存储生命周期、算法兼容和真机安全矩阵证据。

验收：

- 扫描 `.java`、`.kt` 和 `.kts` 源文件，但不触发生物认证、不读取 token、不导出密钥、不解密数据、不声称硬件安全等级。
- `scan.securityAuthValidationSignals[]` 记录闭环信号、API/证据类别、文件、行号、主题和复核动作。
- 能识别 BiometricPrompt 成功/失败/错误/取消回调、canAuthenticate 结果和无硬件/未录入/锁定降级、KeyStore alias 生成/读取/删除生命周期、密钥失效和用户未认证异常恢复、EncryptedSharedPreferences 读写/清理/迁移、Cipher/Signature/Mac/MessageDigest/Tink 测试向量或 doFinal/verify/sign 证据、安全存储异常恢复和目标真机安全矩阵记录。
- 当 `scan.androidSecuritySignals[]` 非空，但没有同时出现至少一类认证/能力处理信号、一类密钥/存储/算法生命周期信号和一类恢复/测试/矩阵信号时，触发 `android.security_auth_validation_evidence` finding。
- finding 证据包含触发安全信号、期望信号、已发现信号、本地证据位置和复核动作。
- `materials` 在 Android 生物认证/Keystore/加密存储迁移清单中输出 `validationReview`，包含闭环信号和缺口。
- 该能力只提示“本地仓库缺少可见安全认证闭环证据”，不声称业务一定不可上线，不替代目标真机、安全评审、密钥迁移演练或应用市场审核。

### FR-40 ArkTS API 与权限声明候选映射

工具必须把已识别的 ArkTS 定位、相机、相册、录音/麦克风、网络/http API/import 与 HarmonyOS `requestPermissions` 做候选映射，帮助开发者发现源码已使用能力但配置未声明权限的缺口。

验收：

- 扫描事实包含 `scan.arktsPermissionGaps[]`。
- `scan.arktsPermissionGaps[]` 记录能力分类、候选权限、已声明权限、API 证据文件和行号。
- 仅对当前可稳定静态识别的定位、相机、相册、录音/麦克风和网络/http 类 API 做候选映射；网络/http 候选权限为 `ohos.permission.INTERNET`；文件、WebView、推送、支付/IAP 不强行推断权限缺口。
- 存在候选权限缺口时触发 `arkts.permission_mapping_gap` finding。
- finding 证据包含 API 使用点、候选权限、已声明权限和 remediation。
- `materials` 的 ArkTS API 使用清单必须显示权限映射状态。
- `materials --format arkts-permission-gaps-jsonl|arkts-permission-gaps-csv` 必须一行一个导出 `scan.arktsPermissionGaps[]`，包含稳定 `gapId`、`recordType`、`schemaVersion`、缺失权限、证据位置、下一步动作、验收口径和 offline/no-auth/no-writeback 本地边界字段。
- `materials --arkts-permission-gap-owners-template` 必须生成 `arkts-permission-gap-owners.v1` 本地 owner 模板，按稳定 `gapId` 写入 `gaps` 映射。
- `materials --arkts-permission-gap-owners <owners.json>` 必须把 owner/team/status/priority/notes 合并回 `arktsPermissionGaps[]` 和 ArkTS permission gap JSONL/CSV 行；TODO/空白 owner/team 不算真实分派。
- `--fail-on-arkts-permission-gap-owner-gaps` 必须在缺 owners 文件、未分配、placeholder 或 stale gap owner mapping 存在时返回退出码 2，并输出 `arktsPermissionGapOwnerGate` 的缺口 ID 数组。
- `arkts-permission-gap-owner-readiness-jsonl|arkts-permission-gap-owner-readiness-csv` 必须一行一个导出 owner readiness 缺口，包含 `handoffId`、缺口类型、gapId、owner 字段和 offline/no-auth/no-writeback 本地边界。
- `materials --arkts-permission-gap-evidence-template` 必须生成 `arkts-permission-gap-evidence.v1` 本地 evidence 模板，按稳定 `gapId` 写入 `gaps` 映射，并默认填入 `status=open`、`result=not_run`、`reviewer=TODO_REVIEWER` 和 `evidenceRefs=["TODO_EVIDENCE_REF"]`。
- `materials --arkts-permission-gap-evidence <evidence.json>` 必须把 status/result/reviewer/evidenceRefs/notes 合并回 `arktsPermissionGaps[]` 和 ArkTS permission gap JSONL/CSV 行；只有 `status=done`、`result=passed`、真实 reviewer 和至少一个非占位 evidenceRef 同时满足才算本地关闭。
- ArkTS permission gap evidence 的 `evidenceRefs[]` 必须是当前项目内的相对路径；URL、绝对路径或越出项目目录的引用必须返回稳定 `invalid_config`。工具不验证 evidenceRefs 文件是否真实存在。
- `--fail-on-arkts-permission-gap-evidence-gaps` 必须在缺 evidence 文件、缺 gap 记录、placeholder、blocked/failed、未 done/passed 或 stale gap evidence mapping 存在时返回退出码 2，并输出 `arktsPermissionGapEvidenceGate` 的缺口 ID 数组。
- `arkts-permission-gap-evidence-readiness-jsonl|arkts-permission-gap-evidence-readiness-csv` 必须一行一个导出 evidence readiness 缺口，包含 `handoffId`、缺口类型、gapId、reviewer/evidence/status/result 字段和 offline/no-auth/no-writeback 本地边界。
- 该能力只做本地静态候选映射，不声称完整覆盖官方权限体系或编译器权限检查。

### FR-41 HarmonyOS 入口文件存在性检查

工具必须验证 `module.json5` 中声明的入口文件和页面 profile 指向的 ArkTS 文件是否真实存在，避免只看字段存在而漏掉 DevEco 打开、构建或真机启动缺口。

验收：

- 扫描事实包含 `scan.moduleEntryFileIssues[]`。
- 能检查 `module.srcEntry` 和 `abilities[*].srcEntry` 对应的 `.ets` 文件是否存在。
- 能读取 `resources/base/profile/*.json` 中的 `src[]` 页面路径，并检查 `src/main/ets/<page>.ets` 是否存在。
- 存在入口文件缺口时触发 `config.module_entry_files` finding。
- finding 证据包含声明文件、缺失路径、字段类型和 remediation。
- `materials` 的 `projectStructureReadiness` 必须展示入口文件缺口，并给出修正路径、补文件或复验动作。
- 该能力只做本地文件存在性检查，不执行 ArkTS 编译或运行时路由推断。

### FR-42 DevEco/Hvigor 构建日志摄取

工具必须能读取开发者已经导出的 DevEco/Hvigor 构建日志，把真实构建失败信号纳入扫描报告和材料清单。该能力不启动 DevEco Studio、不执行 Hvigor 构建、不联网，也不把日志里的单行错误伪装成完整根因分析。

验收：

- 扫描器识别 `hvigor-build.log`、`deveco-build.log`、`build-error.log`、`compile.log` 等构建日志候选文件。
- 扫描事实包含 `scan.devecoBuildLogIssues[]`。
- `scan.devecoBuildLogIssues[]` 每项包含 `type`、`category`、`file`、`line`、`excerpt`、`message`、`details`。
- 能识别至少以下日志信号：Hvigor/Build failed、模块或 `module.json5` 缺失、资源无法解析、签名/证书缺失、依赖或 ohpm 解析失败、SDK/工具链缺失、ArkTS/TypeScript/JavaScript 编译或语法失败、HAP/HAR/HSP 产物打包或输出失败。
- 存在日志失败信号时触发 `deveco.hvigor_build_log_errors` finding。
- finding 证据来自真实日志文件和行号，包含错误分类和复验动作。
- `materials` 的 `projectStructureReadiness` 必须输出构建日志问题清单和待补动作。
- `materials` 必须输出 `devecoBuildLogTasks[]`，把构建日志问题转成可认领修复任务，并支持 `deveco-build-log-tasks-jsonl|deveco-build-log-tasks-csv` 本地导出。任务必须标出首个可修复失败点、构建摘要行和后续可能级联任务；当日志先出现 `BUILD FAILED` 摘要再出现具体错误时，不得把摘要行当成完整根因。
- `materials` 必须输出 `devecoBuildLogOwnerWorkload[]`，把构建日志任务按 ownerLane 和 primaryOwnerRole 汇总成 owner 负载视图，并支持 `deveco-build-log-owner-workload-jsonl|deveco-build-log-owner-workload-csv` 本地导出；该视图不得创建外部工单、不得分配真实账号、不得改变 finding 或扫描结论。
- `materials` 必须输出 `devecoBuildLogTaskOwnerReadinessItems[]` 和 `devecoBuildLogTaskOwnerGate`，把 build-log 修复任务从建议角色推进到真实 owner/team 本地门禁；`devecoBuildLogTaskOwnerGate` 必须同步输出 `unassignedTaskIds[]`、`placeholderTaskIds[]`、`staleTaskIds[]` 和 `failedTaskIds[]`，让 CI 或本地交接脚本直接定位具体 owner/team 缺口任务；该门禁不得创建外部工单、不得写回 owners 文件、不得运行 DevEco/Hvigor、不得证明组织账号真实性。
- `materials` 必须输出 `devecoBuildLogTaskEvidenceReadinessItems[]` 和 `devecoBuildLogTaskEvidenceGate`，把 build-log 修复任务从真实 owner 派工推进到本地修复证据闭环门禁；`devecoBuildLogTaskEvidenceGate` 必须同步输出 `openTaskIds[]`、`missingTaskEvidenceIds[]`、`placeholderTaskIds[]`、`blockedTaskIds[]`、`staleTaskIds[]` 和 `failedTaskIds[]`，让 CI 或本地交接脚本直接定位具体修复证据缺口任务；该门禁不得执行构建、不得检查 evidenceRefs 文件真实存在、不得写回 evidence 文件、不得生成或签名构建产物、不得声称上架或审核通过。
- `materials` 必须输出 `devecoBuildLogTaskReadinessGate`，把 build-log task owner 和 evidence 元数据合并为本地人工修复复核门禁；该门禁只覆盖当前 `devecoBuildLogTasks[]`，不得把 stale owner/evidence 映射计作当前任务行，不得执行构建、不得检查 evidenceRefs 文件真实存在、不得写回本地元数据文件、不得生成或签名构建产物、不得声称上架或审核通过。
- `profile --json` 的 HarmonyOS 工程结构或真机测试决策面应能反映构建日志问题数量。
- 该能力只消费已有日志，不执行构建，不声称能替代 DevEco/Hvigor 的完整诊断。

## 非功能需求

### NFR-1 本地优先

第一版不得上传用户项目代码，不依赖云服务。

### NFR-2 可上线

CLI 应能作为 npm 包或仓库命令安装运行。

可上线的最低门槛包括：语法检查、CLI 级测试、来源注册表审计、pack dry-run、从 tarball 安装后的 `harmonyos-radar doctor --json`、真实样例扫描/材料生成、来源覆盖门禁、JSON 错误契约烟测和 closed stdout 管道烟测，并确认根目录没有 `.tgz`、`tmp-*` 或生成报告残留。

### NFR-3 可扩展规则

新增规则不应修改扫描流程，只应修改规则库或新增独立规则模块。

第三方 SDK 风险新增优先更新 `data/sdk-risk-matrix.json`，不得为了新增一个 SDK 就修改扫描器代码。

团队阈值和规则策略新增优先更新配置文件，不应修改规则库默认值。

### NFR-4 安全边界

工具不提供绕过审核、绕过权限、规避平台规则的建议。所有建议必须指向合规修复。
