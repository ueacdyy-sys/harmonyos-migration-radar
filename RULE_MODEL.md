# RULE MODEL

## Finding Schema

```json
{
  "ruleId": "webview.mixed_stack",
  "title": "WebView 混合栈需要专项验证",
  "severity": "high",
  "area": "migration",
  "reason": "WebView 在鸿蒙迁移中常见白屏、跳转、文件上传、登录态和支付回调差异。",
  "recommendation": "建立 WebView 专项测试页，覆盖登录态、跳转、白屏、文件上传和支付回调。",
  "impact": {
    "migration": true,
    "submission": false,
    "deviceTesting": true
  },
  "properties": {
    "permissionSensitivity": "sensitive",
    "dependencyKind": "payment"
  },
  "remediation": {
    "owner": "上架/合规负责人",
    "checklist": [
      "补齐 requestPermissions.reason",
      "补齐 usedScene.abilities 与 usedScene.when"
    ],
    "acceptance": [
      "重新扫描后该规则不再出现",
      "隐私材料同步说明权限用途"
    ]
  },
  "sourceRefs": [
    "official.module_config",
    "community.v2ex_review_friction"
  ],
  "sources": [
    {
      "id": "official.module_config",
      "type": "official",
      "title": "module.json5 配置文件",
      "url": "https://developer.huawei.com/consumer/cn/doc/harmonyos-guides-V5/module-configuration-file-V5",
      "use": "确认 module.json5、权限和入口配置的官方字段语义。",
      "evidenceStrength": "normative",
      "reviewedAt": "2026-05-30",
      "scope": ["migration", "submission"]
    }
  ],
  "sourceSummary": {
    "types": {
      "official": 1,
      "community": 1
    },
    "evidenceStrengths": ["normative", "field_report"],
    "strongestEvidence": "normative",
    "hasOfficial": true,
    "hasFieldFeedback": true,
    "decisionGrade": "strong"
  },
  "fingerprint": "permission.sensitive|entry/src/main/module.json5|12|requestPermissions",
  "baselineStatus": "new",
  "originalSeverity": "high",
  "evidence": [
    {
      "file": "entry/src/main/module.json5",
      "line": 12,
      "excerpt": "requestPermissions",
      "details": {
        "permission": "ohos.permission.LOCATION",
        "usedSceneWhen": "inuse"
      }
    }
  ]
}
```

## Severity

- `critical`：可能直接阻断迁移或上架，必须先处理。
- `high`：高概率导致返工或审核退回。
- `medium`：需要专项验证，但不一定阻断。
- `low`：提示项或优化项。

## Area

- `migration`：迁移和适配风险。
- `submission`：上架审核风险。
- `commercial`：商业化接入风险。
- `testing`：真机测试和稳定性风险。

## Evidence

证据必须来自真实文件，不允许只凭用户手填。

证据可以是：

- 配置字段。
- 依赖名。
- 权限名。
- usedScene。
- module.json5 入口与 Ability 字段。
- AppScope 应用级字段。
- build-profile 产品、模块和签名配置字段。
- 隐私材料文件存在与内容主题覆盖。
- 第三方 SDK/供应商在隐私材料中的具名披露匹配状态。
- 已具名 SDK 披露的用途/数据主题覆盖状态。
- 已具名 SDK 披露项和用途/数据主题之间的局部绑定状态。
- 隐私材料中第三方 SDK 清单表格的表头、单元格和行级绑定证据。
- 隐私材料中第三方 SDK 清单表格的关键列缺口。
- `$string`、`$media`、`$profile` 等资源引用。
- SDK 风险矩阵命中记录。
- 源码关键词。
- 文件存在。

规则可以声明 `customEvidence` 生成特定证据，也可以声明 `evidenceKinds` 引用扫描器证据。两者同时存在时必须合并并按 `kind + file + line + excerpt` 去重，不能以其中一类覆盖另一类。

当多个规则复用同一类泛化证据，例如 `capability.from_dependency`，规则必须按 `details.capability`、`details.dependencyKind` 或等价字段过滤，避免 WebView 风险混入支付证据、地图风险混入文件证据。

## Properties

`properties` 用于机器可读扩展信息，例如：

- `permissionSensitivity`：权限敏感度。
- `dependencyKind`：依赖风险类型。

规则定义的 `properties` 必须进入 JSON finding，并在 SARIF driver rule 与 result properties 中保留。

## Remediation

`remediation` 用于把风险转成可执行修复任务，供 JSON、explain、action-plan 和 CI 消费。

结构：

- `owner`：建议负责人，例如迁移负责人、上架/合规负责人、商业化负责人、测试负责人。
- `checklist`：修复检查项，必须是具体动作，不应是泛泛描述。
- `acceptance`：验收口径，说明修到什么程度才算完成。

规则可以定义专门的 `remediation`。没有专门配置时，工具必须从规则领域、影响面和 recommendation 生成保守默认值，保证每条 finding 都有可执行下一步。

## CLI Output Contract

规则输出协议必须能被自动化稳定消费。JSON、Markdown、SARIF、action-plan、materials、sources coverage、compare、history 和 portfolio 等输出命令不得因为下游消费者提前关闭 stdout/stderr 而泄漏 Node.js `EPIPE`、`ECONNRESET`、`ERR_STREAM_DESTROYED` 或 broken pipe 栈。broken pipe 属于输出消费者生命周期事件，不应改变 finding、sourceRefs、sources、sourceSummary、remediation、properties 或 fail-on 的业务语义。

`portfolio --owners-template`、`portfolio --owners`、`portfolio --format owner-workload-jsonl|owner-workload-csv` 和 `portfolio --bundle-out` 的 `ownerWorkload[]`、`ownerReadinessItems[]`、placeholder owner 映射、stale owner 映射与 `ownerGate` 只聚合既有 history 报告和本地 owners 元数据，不改变任何 finding、rule、sourceRefs 或 remediation 判断。它们是团队排期和交接视图，不是规则判定输入，也不会写回 owners 文件或创建账号/角色状态。portfolio owners JSON 必须先声明 `schemaVersion = "portfolio-owners.v1"`，且 `historiesDir` 必须匹配当前 portfolio histories 目录；缺失或错误 schemaVersion，以及缺失、空白、非字符串或错目录 `historiesDir` 都属于本地元数据合同错误，必须在合并 owner 元数据和计算 owner/readiness gate 前返回稳定 `invalid_config`。带前后空白但指向当前 histories 目录的 `historiesDir` 会被 trim/规范化后接受；读取 owners JSON 时会 trim `projects` key 中的 projectId 和字符串字段，带前后空白但匹配当前项目的 projectId 会被规范化，空白 projectId 或 trim 后重复 projectId 属于本地元数据合同错误，必须返回 `invalid_config`，不得被静默计入 stale owner mapping 或覆盖；纯空白 owner/team 会被视为缺失；只有真实非占位 owner 和真实非占位 team 同时存在时才提升 owner 覆盖率，缺失或空白 team 不代表团队归属已确认。该绑定、projectId 规范化和 readiness 只防止跨目录复用 owners 文件及部分元数据误过本地交接门禁，不证明 owner、team、repo、notes 或 projectId 的组织真实性。`portfolio-owners.json`、`portfolio-owners-template.json`、`portfolio-owner-workload.jsonl`、`portfolio-owner-workload.csv`、`portfolio-owner-readiness.jsonl`、`portfolio-owner-readiness.csv` 与 `portfolio-bundle-manifest.json` 都是生成产物边界内的本地文件，不得进入规则事实或 finding 证据；`TODO_*` owner/team 占位不代表真实 owner，不得提升 owner 覆盖率。owner workload JSONL 面向本地脚本，保留状态/优先级分布对象；owner workload CSV 面向表格导入，把状态/优先级分布扁平化为稳定 `key:value` 串。`ownerReadinessItems[]` 的 `handoffId` 只用于本地重复导出去重，不是 finding fingerprint、外部任务 ID 或权限主体；reason/action 只解释 owners 文件需要人工修正的本地缺口，不自动分配负责人、不删除 stale 映射、不代表组织权限事实。`portfolio-bundle-manifest.json` 只描述本地交付包文件清单和门禁摘要，不代表发布签名、远程同步状态或合规通过结论。`portfolio --bundle-out` 默认只允许写入不存在或空目录；若目录中只存在本工具定义的 bundle 文件，必须显式 `--force` 才能覆盖；若目录中存在未知文件、子目录或非普通文件，即使 `--force` 也必须拒绝，且不得删除或移动这些无关内容。

`materials --task-owners-template`、`materials --task-owners`、`materials --fail-on-task-owner-gaps` 和 `materials --format android-validation-task-owner-readiness-jsonl|android-validation-task-owner-readiness-csv` 只把 `androidValidationTasks[]` 的本地交接清单与本地 task owners JSON 元数据合并，输出 owner 覆盖、`androidValidationTaskOwnerReadinessItems[]`、`androidValidationTaskOwnerGate` 和缺口级本地表格。这些字段不改变任何 finding、rule、sourceRefs、sourceSummary 或 validationReview 判断；它们只是团队派工和门禁视图。`androidValidationTaskOwnerGate` 必须按 owner gap 类型输出 `unassignedTaskIds[]`、`placeholderTaskIds[]`、`staleTaskIds[]` 和 `failedTaskIds[]`，供 CI 和本地交接脚本直接消费。task owners JSON 必须先声明 `schemaVersion = "android-validation-task-owners.v1"`，且 `projectPath` 必须匹配当前扫描项目；缺失或错误 schemaVersion，以及缺失、空白、非字符串或错项目 `projectPath` 都属于本地元数据合同错误，必须在合并 owner 元数据和计算 owner/readiness gate 前返回稳定 `invalid_config`。读取 owners JSON 时会 trim/规范化 `projectPath`、`tasks` key 中的 taskId 和字符串字段，带前后空格但指向当前项目的 `projectPath`、真实 taskId、owner/team 会被规范化，纯空白 owner/team 会被视为缺失；空白 taskId 或 trim 后重复 taskId 属于本地元数据合同错误，必须返回 `invalid_config`，不得被静默计入 stale owner mapping。`android-validation-task-owners.json`、`android-validation-task-owners-template.json`、`android-validation-task-owner-readiness.jsonl` 与 `android-validation-task-owner-readiness.csv` 是生成产物边界内的本地文件，不得进入规则事实或 finding 证据；`TODO_*` owner/team 占位不代表真实 owner，缺失或空白 team 也不代表团队归属已确认，不得提升 assigned task 覆盖率。`androidValidationTaskOwnerReadinessItems[].handoffId` 只用于本地重复导出去重，不是 finding fingerprint、外部任务 ID 或权限主体；reason/action 只解释 task owners 文件需要人工修正的本地缺口，不自动分配负责人、不删除 stale 映射、不代表组织权限事实。

`materials --task-evidence-template`、`materials --task-evidence`、`materials --fail-on-task-evidence-gaps` 和 `materials --format android-validation-task-evidence-readiness-jsonl|android-validation-task-evidence-readiness-csv` 只把 `androidValidationTasks[]` 的本地交接清单与本地 task evidence JSON 元数据合并，输出 evidence 覆盖、`androidValidationTaskEvidenceReadinessItems[]`、`androidValidationTaskEvidenceGate` 和缺口级本地表格。这些字段不改变任何 finding、rule、sourceRefs、sourceSummary 或 validationReview 判断；它们只是 QA/迁移验收的本地证据门禁视图。`androidValidationTaskEvidenceGate` 必须按 evidence gap 类型输出 `openTaskIds[]`、`missingTaskEvidenceIds[]`、`placeholderTaskIds[]`、`blockedTaskIds[]`、`staleTaskIds[]` 和 `failedTaskIds[]`，供 CI 和本地交接脚本直接消费。task evidence JSON 必须先声明 `schemaVersion = "android-validation-task-evidence.v1"`，且 `projectPath` 必须匹配当前扫描项目；缺失或错误 schemaVersion，以及缺失、空白、非字符串或错项目 `projectPath` 都属于本地元数据合同错误，必须在合并 evidence 元数据和计算 evidence/readiness gate 前返回稳定 `invalid_config`。读取 evidence JSON 时会 trim/规范化 `projectPath`、`tasks` key 中的 taskId 和字符串字段，带前后空格但指向当前项目的 `projectPath`、真实 taskId、reviewer/evidenceRefs 会被规范化，纯空白 reviewer 会被视为缺失；非占位 `evidenceRefs[]` 必须是当前项目内的相对本地引用，URL、绝对路径或项目外引用属于本地元数据合同错误，必须返回 `invalid_config`，但该校验不验证文件存在或内容真实性；空白 taskId 或 trim 后重复 taskId 属于本地元数据合同错误，必须返回 `invalid_config`，不得被静默计入 stale evidence mapping。`android-validation-task-evidence.json`、`android-validation-task-evidence-template.json`、`android-validation-task-evidence-readiness.jsonl` 与 `android-validation-task-evidence-readiness.csv` 是生成产物边界内的本地文件，不得进入规则事实或 finding 证据；`TODO_REVIEWER` / `TODO_EVIDENCE_REF` 占位不代表真实验收证据，空白 reviewer 也不代表验收人已确认，不得提升 closed task 覆盖率。`androidValidationTaskEvidenceReadinessItems[].handoffId` 只用于本地重复导出去重，不是 finding fingerprint、外部任务 ID、测试报告 ID 或审核凭证；reason/action 只解释 task evidence 文件需要人工修正的本地缺口，不自动运行测试、不伪造验收、不删除 stale 映射、不代表上架审核通过。

`materials --format android-validation-task-readiness-jsonl|android-validation-task-readiness-csv` 和 `materials --fail-on-task-readiness-gaps` 只把当前 `androidValidationTasks[]` 与本地 task owners/evidence 元数据合并成任务级状态板和本地 release readiness 门禁，输出 `readinessState`、`readyForReleaseReview`、`blockingReasons`、owner/evidence 下一步动作和 `androidValidationTaskReadinessGate`。gate 必须按 readiness state 输出 `readyTaskIds[]`、`blockedTaskIds[]`、`ownerGapTaskIds[]`、`evidenceGapTaskIds[]` 和 `ownerAndEvidenceGapTaskIds[]`，供 CI 和本地交接脚本直接消费。它不改变 finding、rule、sourceRefs、sourceSummary 或 validationReview 判断；`android-validation-task-readiness.jsonl` 与 `android-validation-task-readiness.csv` 是生成产物边界内的本地文件，不得进入规则事实或 finding 证据。状态板和门禁只覆盖当前 task 行，不负责保留 stale owner/evidence 映射；stale 映射仍由 owner/evidence readiness 缺口表表达。`readyForReleaseReview` 和 gate ok 只表示本地 owner 与 evidence 元数据已具备人工复核条件，不代表测试真实执行、审核通过、证书可用或应用已提交。

`doctor --json` 的发布健康检查不改变规则判断模型，但它必须保护规则模型的交付边界：`package.json.files`、发布门禁脚本、必跑命令、`release:check` 聚合门禁、包版本、`CHANGELOG.md` 顶部版本和随包 SDD 文档必须一致且可审计，避免规则、来源和验收口径在交接时漂移。

## Sources

`sourceRefs` 用于把规则连接到来源注册表，避免规则只成为工具内部判断。

来源注册表位于 `data/source-registry.json`。每个来源包含：

- `id`：稳定 ID，例如 `official.module_config`。
- `type`：`official | community | repository | internal`。
- `title`：来源标题。
- `url`：来源链接或本地文件路径。
- `use`：该来源在规则判断中的用途。
- `evidenceStrength`：`normative | implementation | field_report | heuristic`。
- `reviewedAt`：本工具注册表复核日期，不等于来源网页最后更新时间。
- `scope`：来源适用范围，例如 `migration`、`submission`、`testing`、`commercial`、`ci`。
- `productRefs`：可选，来源支撑的非规则产品能力，例如 `ci.github_workflow`、`ci.gitee_workflow`、`research.source_index`。

每条规则至少引用一个来源 ID。规则输出 finding 时必须同时带 `sourceRefs`、解析后的 `sources` 和 `sourceSummary`。`rules`、`explain`、JSON、Markdown、action-plan 和 SARIF 都必须保留来源信息。未知来源 ID 是规则质量错误，必须由测试捕获。

`explain` Markdown 不能重新发明规则解释模型；它必须从 `publicRule(rule, true)` 的同一份数据渲染标题、原因、建议、影响面、remediation、sourceSummary、sources、properties、evidenceKinds 和 `hasCustomEvidence`，保证人类材料与机器 JSON 一致。

`sourceSummary` 从 `sources` 推导，不能手写。字段：

- `types`：按来源类型计数。
- `evidenceStrengths`：去重后的证据强度。
- `strongestEvidence`：按 `normative > implementation > field_report > heuristic` 选最高强度。
- `hasOfficial`：是否包含官方来源。
- `hasFieldFeedback`：是否包含社区来源或仓库 issue 反馈；普通样例仓库只算实现佐证，不冒充真实反馈。
- `decisionGrade`：`strong | moderate | exploratory`。

高风险规则的来源质量目标是：官方规范解释“应该怎么做”，真实 issue/社区反馈解释“开发者为什么会返工”。如果规则只引用官方规范而没有真实反馈，`sources coverage` 必须继续把它列入下一步调研任务。

对 `dependency.sdk_matrix_risk` 这类工具内置矩阵规则，官方来源只证明平台能力、提交审核和开发者测试这些约束边界；矩阵条目的 vendor、riskKind、topics 和 recommendation 仍来自 `data/sdk-risk-matrix.json`。因此该规则必须同时引用官方平台边界、内置矩阵和真实反馈来源，不能把官方来源描述成同名风险矩阵。

`decisionGrade` 规则：

- `strong`：有官方规范来源，并且还有至少一个实现、社区、仓库或内置矩阵佐证。
- `moderate`：有官方/实现/内置来源，但缺少交叉佐证。
- `exploratory`：只有社区反馈或启发式来源。

## Source Audit

`harmonyos-radar sources` 用于把来源注册表作为一等产品对象审计。输出必须展示每个来源被哪些规则使用。

`harmonyos-radar sources verify` 是离线审计，不访问外网。它检查：

- 来源 ID 唯一。
- 来源字段完整。
- `type`、`evidenceStrength`、`scope` 枚举合法。
- 每条规则至少引用一个来源。
- 规则引用的来源 ID 存在于注册表。
- 来源至少被规则或产品能力引用。
- 未被规则或产品能力引用的来源以 warn 输出，便于后续清理或补规则。

`harmonyos-radar sources coverage` 是证据覆盖报告。它不访问外网，只基于当前注册表和规则库输出：

- `summary`：规则数、来源数、真实反馈来源数、各来源类型、各证据强度、各 `decisionGrade` 数量。
- `fieldFeedbackSources`：社区来源或仓库 issue 来源，以及被哪些规则引用。
- `gaps.missingOfficial`：缺少官方规范来源的规则。
- `gaps.missingFieldFeedback`：缺少社区或仓库 issue 佐证的规则。
- `gaps.exploratory`：只有社区反馈或启发式来源的规则。
- `researchTasks`：由缺口自动生成的调研任务，包含 `taskId`、`priority`、`ruleId`、`gapTypes`、`suggestedChannels`、`queries`。
- `gate`：发布前证据门禁，包含 `ok`、`failedChecks[]` 和 `checks[]`。门禁检查项为 missing official、missing field feedback、exploratory rules 和 pending research tasks。
- `rules`：每条规则的来源类型、证据强度、官方依据、真实反馈、决策等级和 sourceRefs。

`sources coverage --fail-on-gaps` 使用 `gate.ok` 作为退出码依据。该参数不改变覆盖报告内容，只把证据缺口变成 CI 可拦截的失败。`init --ci` 生成的工作流必须把该命令放在扫描前，并写出 `harmonyos-source-coverage.json` 作为可留存证据；`verify` 必须把同一个 gate 作为 `sources.coverage_gate` check 输出，防止规则证据退化但团队接入仍显示通过。

`researchTasks.priority` 规则：

- `P0`：high/critical 规则缺少官方依据。
- `P1`：high/critical 规则缺少真实反馈佐证。
- `P2`：medium/low 规则缺少来源佐证，或 exploratory 级规则需要补交叉证据。

当前发布规则集的目标是没有待办调研任务：所有规则至少应有官方或实现依据，并且至少有社区反馈或仓库 issue 支撑真实开发摩擦。后续新增规则允许先产生 P2，但合入发布前应补齐或明确降级为探索性规则。

## Fingerprint 与 Baseline

每条 finding 必须生成稳定 `fingerprint`，用于 baseline 对比。最小组成：

- `ruleId`
- 主证据文件路径，统一为 `/`
- 主证据行号
- 主证据摘录

使用 baseline 时：

- 当前 fingerprint 存在于历史报告：`baselineStatus = existing`
- 当前 fingerprint 不存在于历史报告：`baselineStatus = new`
- 历史 fingerprint 不在当前报告：计入 `baseline.resolvedFindings`

## Config Override

配置文件只能作用于规则输出，不允许修改扫描事实。

- `enabled = false`：禁用规则，finding 不进入报告。
- `severity`：覆盖 finding 严重级别，并保留 `originalSeverity`。
- `failOn`：设置默认失败阈值；命令行 `--fail-on` 优先。

## Materials Model

`materials` 命令不新增风险规则。它从扫描事实推导以下材料对象：

- `permissionStatements[]`：权限说明模板，包含 `permission`、`platform`、`sensitivity`、`purposeTemplate`、`privacyTopics`、`actions[]` 和证据位置。
- `sdkInventory[]`：第三方 SDK 清单，包含 `dependency`、`vendor`、`kind`、`source`、`riskKind`、`topics[]`、`recommendation` 和证据位置。
- `sdkDisclosureReview`：SDK 具名披露检查，包含 `required[]`、`missing[]`、`topicMissing[]`、`tableIssues[]`、`tableDuplicateRowIssues[]`、依赖名、供应商、矩阵 ID、候选名称、命中材料位置、`topicBinding`、`requiredTopics[]`、`coveredTopics[]`、`missingTopics[]`、`unboundTopics[]`、`unboundTopicEvidence[]`、`tableEvidence[]` 和补充动作。
- `sdkRuntimeSignals[]`：统计/埋点、崩溃诊断和广告变现 SDK 的本地源码运行时信号，包含 kind、signal、api、matrixId、vendor、riskKind、evidence 和 action；包括 analytics consent、Crashlytics unsent reports 和 ads privacy-control 等用户控制/同意态信号；只做静态源码证据抽取，不执行 SDK、不证明运行成功或合规通过。
- `sdkOperationalChecklist[]`：统计/埋点、崩溃诊断和广告变现 SDK 的本地交接清单，包含 owner、dependency、kind、matrixId、topics、evidence、runtimeSignalCount、runtimeSignals、runtimeValidationReview、checklist、acceptance 和 local-only boundary。
- `sdkOperationalChecklist[].runtimeValidationReview`：从本地 `runtimeSignals[]` 判断 SDK 最低运行时闭环是否 ready。Analytics 要求 `analytics_event` 和 `analytics_collection_toggle`；Crash reporting 要求 `crash_exception_recording` 和 `crash_collection_toggle`；Ads 要求 `ads_initialization`、`ads_load` 和来自 `MobileAds.setRequestConfiguration(...)` 的 `ads_request_configuration`。构造 `RequestConfiguration.Builder` 或设置广告隐私 Builder 字段只能作为 `ads_privacy_control`，不能替代已应用配置信号。缺口只生成本地 review issue 和 `sdk_runtime` Android validation task，不新增 finding、不执行 SDK、不判断隐私合规。
- `arktsApiInventory[]`：ArkTS/TS 系统能力 import 和 API 调用清单，包含能力、模块、调用类型、隐私主题和证据位置。
- `arktsApiInventory[].permissionReview`：ArkTS API 对应的候选权限映射状态，包含候选权限、已声明权限、缺失权限和状态。
- `commercialChecklist[]`：支付/IAP/订阅接入检查项，包含负责人、检查项、验收口径、证据位置、可选 `sourceLanguage`、可选 `arktsApiUsages[]` 和可选 `validationReview`。
- `commercialChecklist[].arktsApiUsages[]`：ArkTS IAP/Purchase Kit API/import 证据，包含 category、capability、apiKind、module、symbol、topics 和 evidence，用于把 `@kit.IAPKit`、`iap.createPurchase(...)` 等本地源码证据交给商业化负责人复核。
- `iapValidationSignals[]` / `iapValidationIssues[]`：Android BillingClient 与 ArkTS IAP/Purchase Kit 本地购买闭环复核。Android 依赖来源缺口必须保留 Android dependency evidence；ArkTS 缺口必须保留 `sourceLanguage = "arkts"`、`arktsApiUsage`、required/present signals、triggering signals 和证据位置，用于把购买结果处理、确认/消耗/finish、purchaseToken/orderId、服务端校验、权益发放、恢复购买、退款/订阅治理和 IAP 沙盒/真机矩阵缺口转成本地交接任务。该模型不执行支付、不读取 token/order/session、不探测服务端。
- `accountAuthChecklist[]`：账号登录/OAuth 迁移检查项，包含账号提供方、SDK 依赖、OAuth/登录回跳、ArkTS 账号 API 证据、token/session、退出/撤销授权、隐私披露和真机验收口径。
- `accountAuthChecklist[].arktsApiUsages[]`：ArkTS 账号登录 API/import 证据，包含 category、capability、apiKind、module、symbol、topics 和 evidence，用于把 `@kit.AccountKit` 等本地源码证据交给账号负责人复核。
- `accountAuthChecklist[].validationReview`：账号登录/OAuth 本地闭环复核，包含 `signals[]` 和 `issues[]`。ArkTS AccountKit 触发的缺口必须保留 `sourceLanguage = "arkts"`、`arktsApiUsage`、required/present signals 和证据位置，用于把 token/session、服务端校验、退出或撤销授权缺口转成本地交接任务。
- `androidComponents[]`：Android 组件迁移清单，包含组件类型、名称、`exported`、intent-filter 数、reviewRequired、migrationRisk 和迁移动作。
- `androidDeepLinks[]`：Android 深链/App Links 迁移清单，包含组件、scheme、host、path、autoVerify、BROWSABLE、migrationRisk、evidence、validationReview 和 migrationAction。
- `deepLinkValidationSignals[]` / `deepLinkValidationIssues[]`：Android 深链/App Links 本地回调闭环证据，覆盖 Intent URI 接收、URI 参数解析、路由分发、scheme/host allowlist、OAuth callback、支付 callback、错误回退和 App Links 域名验证记录。
- `androidShareIntents[]`：Android 分享/系统 Intent 迁移清单，包含 ACTION_SEND/ACTION_SEND_MULTIPLE、Sharesheet、EXTRA_STREAM、FileProvider、URI 授权、MIME 类型、migrationRisk、evidence、validationReview 和 migrationAction。
- `shareIntentValidationSignals[]` / `shareIntentValidationIssues[]`：Android 分享/系统 Intent 本地闭环证据，覆盖无接收端降级、分享完成/取消/失败回调、接收 payload 解析、URI 授权生命周期、MIME/大小校验、多附件处理和目标真机分享矩阵证据。
- `androidWebViewSignals[]`：WebView/ArkWeb 迁移清单，包含 Android WebView/JSBridge/导航/文件上传/下载/cookie/session/mixed content 信号和 ArkTS `@ohos.web.webview`、`@kit.ArkWeb`、`WebviewController`、`Web(...)` 信号；每行包含 `sourceLanguage`、migrationRisk、evidence、可选 `arktsApiUsage`、可选 `validationReview` 和 migrationAction。Android 专属规则只能消费 `sourceLanguage != "arkts"` 的行，ArkTS 专属规则只能消费 `sourceLanguage = "arkts"` 的行。
- `androidNotificationSignals[]`：通知/推送迁移清单，包含 Android Manifest 权限、push/notification 组件、推送 SDK 依赖，以及 ArkTS notification API 行；ArkTS 行必须带 `sourceLanguage = "arkts"` 和 `arktsApiUsage`，Android 专属规则只能消费 Android 来源行。
- `notificationPushValidationSignals[]` / `notificationPushValidationIssues[]`：通知/推送本地闭环证据，覆盖交付、权限状态、token 生命周期、幂等、离线/弱网、点击 payload 校验和目标真机矩阵；ArkTS 缺口必须保留 `sourceLanguage = "arkts"` 与 `arktsApiUsage`。
- `androidProviderBoundaries[]`：Android Provider 数据边界清单，包含 Provider 名称、authorities、`exported`、读写权限、URI 授权、path-permission 数量、migrationRisk、evidence 和 migrationAction。
- `androidBackgroundTaskSignals[]`：Android 后台任务调度迁移清单，包含 WorkManager、AlarmManager、JobScheduler、JobService、前台服务、开机重建、精确闹钟、省电策略、依赖、topics、migrationRisk、evidence、validationReview 和 migrationAction。
- `backgroundTaskValidationSignals[]` / `backgroundTaskValidationIssues[]`：Android 后台任务调度本地闭环证据，覆盖 Worker 结果/重试/退避、唯一任务幂等、约束不可满足降级、精确闹钟拒绝降级、PendingIntent 取消/更新、开机/升级重排队、前台服务通知生命周期、电池/Doze 治理和目标真机后台任务矩阵证据。
- `androidStorageSignals[]`：Android/ArkTS 存储/文件迁移清单，包含 Android 外部存储/媒体权限、Provider URI 分享、文件类依赖，以及 ArkTS `@ohos.file.fs`、`@ohos.file.photoAccessHelper`、`photoAccessHelper.getPhotoAccessHelper(...)`、`fs.openSync(...)` 等文件/媒体 API 行；ArkTS 行必须带 `sourceLanguage = "arkts"` 和 `arktsApiUsage`，Android 专属规则只能消费 Android 来源行。
- `storageFileValidationSignals[]` / `storageFileValidationIssues[]`：Android/ArkTS 存储/文件本地闭环证据，Android 覆盖 Content URI 读写流、应用私有目录、MediaStore scoped 写入、URI 权限生命周期、Provider URI 授权处理、MIME/大小校验和导入导出错误恢复；ArkTS 覆盖沙箱读写、Picker/媒体结果处理、MIME/大小校验、取消/权限拒绝/空间不足/错误恢复和目标真机矩阵证据，并保留 `sourceLanguage` 与 `arktsApiUsage`。
- `androidMediaSignals[]`：Android/ArkTS 相机/相册/媒体选择迁移清单，包含 Camera/READ_MEDIA 权限、Photo Picker、ActivityResult、系统相机 Intent、CameraX、MediaStore、EXIF、媒体依赖、ArkTS camera/photoAccessHelper API、topics、migrationRisk、evidence、validationReview 和 migrationAction；ArkTS 行必须带 `sourceLanguage = "arkts"` 和 `arktsApiUsage`，Android 专属规则只能消费 Android 来源行。
- `mediaPickerValidationSignals[]` / `mediaPickerValidationIssues[]`：Android/ArkTS 相机/相册/媒体选择本地闭环证据，覆盖 ActivityResult/Picker 回调处理、拍摄输出 URI/路径、CameraX 或 ArkTS 相机会话生命周期/失败处理、媒体 URI/asset 处理、EXIF 隐私处理、MIME/大小校验和取消/错误恢复。
- `androidDeviceCapabilitySignals[]`：Android/ArkTS 蓝牙/BLE/NFC/扫码设备能力迁移清单。Android 行包含蓝牙/NFC 权限、硬件 feature、Bluetooth/BLE/NFC/扫码源码调用、ML Kit/ZXing/BLE 依赖、topics、migrationRisk、evidence、validationReview 和 migrationAction；ArkTS 行必须保留 `sourceLanguage = "arkts"`、`kind = "arkts_api"`、`arktsApiUsage`、API/import/call 证据和 ArkTS 设备能力迁移动作。
- `deviceCapabilityValidationSignals[]` / `deviceCapabilityValidationIssues[]`：Android/ArkTS 蓝牙/BLE/NFC/扫码设备能力本地闭环证据，覆盖权限状态处理、无硬件/蓝牙关闭降级、BLE 扫描回调与失败处理、GATT 生命周期、NFC Tag 错误恢复、扫码结果/失败/取消处理和外设/真机矩阵证据。ArkTS issue 必须保留 `sourceLanguage = "arkts"` 和 `arktsApiUsage`；Android rule 只消费非 ArkTS issue，ArkTS rule 只消费 ArkTS issue。
- `androidSecuritySignals[]`：Android 生物认证/Keystore/加密存储迁移清单，包含 USE_BIOMETRIC/USE_FINGERPRINT 权限、BiometricPrompt、AndroidKeyStore、KeyGenParameterSpec、EncryptedSharedPreferences、Tink、crypto primitive、topics、migrationRisk、evidence、validationReview 和 migrationAction。
- `securityAuthValidationSignals[]` / `securityAuthValidationIssues[]`：Android 生物认证/Keystore/加密存储本地闭环证据，覆盖认证回调、认证器能力降级、密钥生命周期、密钥失效恢复、安全存储生命周期、加密测试向量、安全存储异常恢复和目标真机安全矩阵证据。
- `reactNativeModules`：React Native JS 桥接、方法、事件、原生组件、JS 到原生映射矩阵、可认领 migration tasks 和 Android/iOS 原生模块导出迁移清单。`materials --format react-native-tasks-jsonl|react-native-tasks-csv` 只把 `migrationTasks[]` 渲染为本地交接表，行类型为 `react_native_migration_task`，schema 为 `react-native-migration-task.v1`，可携带本地 RN task owner/gate 字段；不新增 finding、不创建外部工单、不写回仓库、不运行 Metro/Gradle/Xcode/DevEco。
- `flutterMigration`：Flutter 插件依赖、Dart Platform Channel / PlatformView 用法、Dart channel API surface、根目录或嵌套 `ohos/` ArkTS/ETS 实现证据、OHOS handler API surface、`channelContracts[]` 和可认领 migration tasks。`materials --format flutter-migration-tasks-jsonl|flutter-migration-tasks-csv` 只把 `migrationTasks[]` 渲染为本地交接表，行类型为 `flutter_migration_task`，schema 为 `flutter-migration-task.v1`，保留 channel/viewType、OHOS evidence 数量、channelContractId/channelContractState/channelImplementationReady、apiSurfaceState/apiSurfaceReady/apiSurfaceMissingMethods、Dart/OHOS API surface refs、apiSurfaceReviewState、apiSurfaceCapabilityHints、apiSurfacePrivacyTopicHints、apiSurfaceReviewActions、优先级、状态、nextActions、acceptanceCriteria、testMatrix 和 offline/no-auth/no-writeback 边界；`materials --format flutter-channel-contracts-jsonl|flutter-channel-contracts-csv` 只把 `channelContracts[]` 渲染为 Dart channel / PlatformView 到 OHOS 实现证据、API surface 对齐状态和权限/隐私复核提示的本地合同矩阵，行类型为 `flutter_channel_contract`，schema 为 `flutter-channel-contract.v1`，保留 contractId、contractState、implementationReady、apiSurfaceApplicable/apiSurfaceReady/apiSurfaceState、Dart API surface、OHOS API surface、missing OHOS API surface、apiSurfaceReviewState、apiSurfaceCapabilityHints、apiSurfacePrivacyTopicHints、apiSurfaceReviewActions、Dart evidence、OHOS evidence refs、reviewChecklist、testMatrix 和 offline/no-auth/no-writeback 边界；不新增 finding、不创建外部工单、不写回仓库、不运行 Flutter/DevEco/Hvigor/Gradle/Metro/Xcode，不证明插件代码可编译、签名或上架。API surface review hints 只来自本地名称关键词，提示人工复核权限、隐私材料、第三方 SDK 或商业化主题，不代表真实权限声明或合规结论。
- `flutterApiSurfaceReviewReadinessItems` / `flutterApiSurfaceReviewGate`：`materials --flutter-api-surface-review-template`、`materials --flutter-api-surface-review <review.json>`、`materials --fail-on-flutter-api-surface-review-gaps` 和 `materials --format flutter-api-surface-review-readiness-jsonl|flutter-api-surface-review-readiness-csv` 只把当前需要权限/隐私复核的 `flutterMigration.channelContracts[]` 与本地 review JSON 元数据合并，输出 closed/open/missing/placeholder/blocked/stale 缺口、`flutterApiSurfaceReviewReadinessItems[]` 和 gate。review JSON 必须声明 `schemaVersion = "flutter-api-surface-review.v1"` 且 `projectPath` 匹配当前扫描项目；wrong schema、wrong projectPath、URL evidenceRef、绝对路径 evidenceRef 或项目外 evidenceRef 都必须在合并前返回稳定 `invalid_config`。只有真实 reviewer、至少一个真实 evidenceRef、`status = done`、`result = passed`、非占位 permissionConclusion 和非占位 privacyConclusion 同时满足时，`apiSurfaceReviewClosureReady` 才能为 true；TODO 占位、open/blocked/failed、空白结论和 stale contractId 都不得提升 closed review 覆盖率。`flutterApiSurfaceReviewGate` 的 scope 必须是 `flutter_api_surface_permission_privacy_review`，并按 review gap 类型输出 `openReviewIds[]`、`missingReviewIds[]`、`placeholderReviewIds[]`、`blockedReviewIds[]`、`staleReviewIds[]` 和 `failedReviewIds[]`。`flutter-api-surface-review.json`、`flutter-api-surface-review-template.json`、`flutter-api-surface-review-readiness.jsonl` 和 `flutter-api-surface-review-readiness.csv` 是生成产物边界内的本地文件，不得进入规则事实或 finding 证据。该门禁只表示本地人工复核 metadata 已关闭，不证明权限声明、隐私合规、运行时验证、签名、商店就绪或提交成功。
- `flutterTaskOwnerReadinessItems` / `flutterTaskOwnerGate`：`materials --flutter-task-owners-template`、`materials --flutter-task-owners <owners.json>`、`materials --fail-on-flutter-task-owner-gaps` 和 `materials --format flutter-task-owner-readiness-jsonl|flutter-task-owner-readiness-csv` 只把 `flutterMigration.migrationTasks[]` 的本地交接清单与 Flutter task owners JSON 元数据合并，输出真实 owner 覆盖、unassigned/placeholder/stale 缺口、`flutterTaskOwnerReadinessItems[]` 和 gate。`flutterTaskOwnerGate` 的 scope 必须是 `flutter_task_owner_readiness`，并按 owner gap 类型输出 `unassignedTaskIds[]`、`placeholderTaskIds[]`、`staleTaskIds[]` 和 `failedTaskIds[]`，供 CI 和本地交接脚本直接消费。owners JSON 必须先声明 `schemaVersion = "flutter-task-owners.v1"`，且 `projectPath` 必须匹配当前扫描项目；缺失或错误 schemaVersion，以及缺失、空白、非字符串或错项目 `projectPath` 都属于本地元数据合同错误，必须在合并 owner 元数据和计算 gate 前返回稳定 `invalid_config`。只有真实非占位 owner 和真实非占位 team 同时存在时，`ownership.assignmentReady` 才能为 true；`TODO_*` owner/team、空白 owner/team 或缺 team 都不得提升 assigned task 覆盖率。`flutter-task-owners.json`、`flutter-task-owners-template.json`、`flutter-task-owner-readiness.jsonl` 和 `flutter-task-owner-readiness.csv` 是生成产物边界内的本地文件，不得进入规则事实或 finding 证据。`flutterTaskOwnerReadinessItems[].handoffId` 必须使用 `flutter-owner-readiness:<type>:<taskId>` 前缀，只用于本地重复导出去重，不是 finding fingerprint、外部任务 ID 或权限主体；reason/action 只解释 Flutter owners 文件需要人工修正的本地缺口，不自动分配负责人、不删除 stale 映射、不代表组织权限事实。
- `flutterTaskEvidenceReadinessItems` / `flutterTaskEvidenceGate`：`materials --flutter-task-evidence-template`、`materials --flutter-task-evidence <evidence.json>`、`materials --fail-on-flutter-task-evidence-gaps` 和 `materials --format flutter-task-evidence-readiness-jsonl|flutter-task-evidence-readiness-csv` 只把 `flutterMigration.migrationTasks[]` 的本地交接清单与 Flutter task evidence JSON 元数据合并，输出 closed/open/missing/placeholder/blocked/stale 缺口、`flutterTaskEvidenceReadinessItems[]` 和 gate。`flutterTaskEvidenceGate` 的 scope 必须是 `flutter_task_evidence_closure`，并按 evidence gap 类型输出 `openTaskIds[]`、`missingTaskEvidenceIds[]`、`placeholderTaskIds[]`、`blockedTaskIds[]`、`staleTaskIds[]` 和 `failedTaskIds[]`，供 CI 和本地交接脚本直接消费。evidence JSON 必须先声明 `schemaVersion = "flutter-task-evidence.v1"`，且 `projectPath` 必须匹配当前扫描项目；缺失或错误 schemaVersion，以及错项目 `projectPath` 都属于本地元数据合同错误，必须在合并 evidence 元数据和计算 gate 前返回稳定 `invalid_config`。非占位 `evidenceRefs[]` 必须是当前项目内的相对本地引用，URL、绝对路径或项目外引用属于本地元数据合同错误，必须返回 `invalid_config`，但该校验不验证文件存在或内容真实性。只有真实非占位 reviewer、至少一个真实 evidenceRef、`status = done` 且 `result = passed` 同时存在时，`evidenceClosure.closureReady` 才能为 true；`TODO_*` 占位、空白 reviewer、open/blocked/failed task 或 stale taskId 映射都不得提升 closed task 覆盖率。`flutter-task-evidence.json`、`flutter-task-evidence-template.json`、`flutter-task-evidence-readiness.jsonl` 和 `flutter-task-evidence-readiness.csv` 是生成产物边界内的本地文件，不得进入规则事实或 finding 证据。`flutterTaskEvidenceReadinessItems[].handoffId` 必须使用 `flutter-evidence-readiness:<type>:<taskId>` 前缀，只用于本地重复导出去重，不是 finding fingerprint、外部任务 ID 或审核结论；reason/action 只解释 Flutter evidence 文件需要人工修正的本地缺口，不自动验证证据、不写回项目、不代表应用可上架。
- `flutterTaskReadinessGate` / Flutter task readiness 导出：`materials --format flutter-task-readiness-jsonl|flutter-task-readiness-csv` 和 `materials --fail-on-flutter-task-readiness-gaps` 只把当前 `flutterMigration.migrationTasks[]` 与本地 Flutter task owners/evidence 元数据合并为任务级迁移复核状态板，输出 `readinessState`、`readyForMigrationReview`、`blockingReasons`、owner/evidence 下一步动作和 `flutterTaskReadinessGate`。gate 的 scope 必须是 `flutter_task_migration_readiness`，并按状态输出 `readyTaskIds[]`、`blockedTaskIds[]`、`ownerGapTaskIds[]`、`evidenceGapTaskIds[]`、`ownerAndEvidenceGapTaskIds[]` 和 `failedTaskIds[]`，供 CI 和本地交接脚本直接消费。`flutter-task-readiness.jsonl` 与 `flutter-task-readiness.csv` 是生成产物边界内的本地文件，不得进入规则事实或 finding 证据。状态板和门禁只覆盖当前 task 行，不负责保留 stale owner/evidence 映射；stale 映射仍由 owner/evidence readiness 缺口表表达。`readyForMigrationReview` 和 gate ok 只表示本地 owner 与 evidence 元数据已具备人工迁移复核条件，不代表 Flutter/DevEco/Hvigor/Gradle 已运行、插件代码已生成、证据引用文件真实存在、签名完成或应用已提交。
- `reactNativeTaskOwnerReadinessItems` / `reactNativeTaskOwnerGate`：`materials --react-native-task-owners-template`、`materials --react-native-task-owners <owners.json>`、`materials --fail-on-react-native-task-owner-gaps` 和 `materials --format react-native-task-owner-readiness-jsonl|react-native-task-owner-readiness-csv` 只把 `reactNativeModules.migrationTasks[]` 的本地交接清单与 RN task owners JSON 元数据合并，输出真实 owner 覆盖、unassigned/placeholder/stale 缺口、`reactNativeTaskOwnerReadinessItems[]` 和 gate。`reactNativeTaskOwnerGate` 的 scope 必须是 `react_native_task_owner_readiness`，并按 owner gap 类型输出 `unassignedTaskIds[]`、`placeholderTaskIds[]`、`staleTaskIds[]` 和 `failedTaskIds[]`，供 CI 和本地交接脚本直接消费。owners JSON 必须先声明 `schemaVersion = "react-native-task-owners.v1"`，且 `projectPath` 必须匹配当前扫描项目；缺失或错误 schemaVersion，以及缺失、空白、非字符串或错项目 `projectPath` 都属于本地元数据合同错误，必须在合并 owner 元数据和计算 gate 前返回稳定 `invalid_config`。只有真实非占位 owner 和真实非占位 team 同时存在时，`ownership.assignmentReady` 才能为 true；`TODO_*` owner/team、空白 owner/team 或缺 team 都不得提升 assigned task 覆盖率。`react-native-task-owners.json`、`react-native-task-owners-template.json`、`react-native-task-owner-readiness.jsonl` 和 `react-native-task-owner-readiness.csv` 是生成产物边界内的本地文件，不得进入规则事实或 finding 证据。`reactNativeTaskOwnerReadinessItems[].handoffId` 必须使用 `react-native-owner-readiness:<type>:<taskId>` 前缀，只用于本地重复导出去重，不是 finding fingerprint、外部任务 ID 或权限主体；reason/action 只解释 RN owners 文件需要人工修正的本地缺口，不自动分配负责人、不删除 stale 映射、不代表组织权限事实。
- `reactNativeTaskEvidenceReadinessItems` / `reactNativeTaskEvidenceGate` / `reactNativeTaskReadinessGate`：`materials --react-native-task-evidence-template`、`materials --react-native-task-evidence <evidence.json>`、`materials --fail-on-react-native-task-evidence-gaps`、`materials --format react-native-task-evidence-readiness-jsonl|react-native-task-evidence-readiness-csv`、`materials --format react-native-task-readiness-jsonl|react-native-task-readiness-csv` 和 `materials --fail-on-react-native-task-readiness-gaps` 只把当前 RN migration tasks 与本地 evidence JSON、owner JSON 合并为证据关闭和迁移复核状态。evidence JSON 必须声明 `schemaVersion = "react-native-task-evidence.v1"` 且 `projectPath` 匹配当前项目；非占位 `evidenceRefs[]` 必须是当前项目内相对路径，URL、绝对路径或项目外引用必须在合并前返回稳定 `invalid_config`。只有真实 reviewer、至少一个真实 evidenceRef、`status = done` 且 `result = passed` 同时满足时，`evidenceClosure.closureReady` 才能为 true；空白 reviewer、TODO 占位、open/blocked/failed 和 stale taskId 都必须进入缺口。`reactNativeTaskEvidenceGate` 的 scope 必须是 `react_native_task_evidence_closure`，输出 `openTaskIds[]`、`missingTaskEvidenceIds[]`、`placeholderTaskIds[]`、`blockedTaskIds[]`、`staleTaskIds[]` 和 `failedTaskIds[]`；`reactNativeTaskReadinessGate` 的 scope 必须是 `react_native_task_migration_readiness`，只覆盖当前 task，输出 `readyTaskIds[]`、`blockedTaskIds[]`、`ownerGapTaskIds[]`、`evidenceGapTaskIds[]`、`ownerAndEvidenceGapTaskIds[]` 和 `failedTaskIds[]`。`react-native-task-evidence.json`、`react-native-task-evidence-template.json`、`react-native-task-evidence-readiness.jsonl`、`react-native-task-evidence-readiness.csv`、`react-native-task-readiness.jsonl` 和 `react-native-task-readiness.csv` 是本地生成/交接产物，不得进入规则事实或 finding 证据；这些门禁不检查 evidenceRefs 文件真实存在，不执行 RN/原生构建，不创建外部任务，不证明迁移完成或可上架。
- `devecoBuildLogTasks`：从 `projectStructureReadiness.buildLogIssues[]` 生成的 DevEco/Hvigor 构建日志修复交接任务，字段包含 `taskId`、`taskType = "deveco_build_log_repair"`、category、categoryLabel、sourceIssueType、title、priority、status、ownerRole、`ownerLane`、`primaryOwnerRole`、`supportingOwnerRoles[]`、`ownerHandoffReason`、`ownerNextAction`、`triageOrder`、`isFirstFailure`、`blockedByTaskId`、`triageLane`、`triageReason`、`dedupeKey`、`sourceIssueCount`、`duplicateIssueCount`、`relatedEvidence[]`、`dedupeReason`、evidence、nextActions、acceptanceCriteria、testMatrix、handoffNote、localBoundary 和可选 `ownership`、`evidenceClosure`。`materials --format deveco-build-log-tasks-jsonl|deveco-build-log-tasks-csv` 只把这些任务渲染为本地交接表，行类型为 `deveco_build_log_task`，schema 为 `deveco-build-log-task.v5`，可携带 task owner/gate 字段、task evidence/gate/readiness 字段；不新增 finding、不运行 DevEco/Hvigor、不创建外部工单、不写回仓库、不生成或签名构建产物。owner lane 字段只表示本地交接建议，不创建真实账号分配；`ownership` 只来自本地 `--build-log-task-owners` 元数据，不证明组织账号真实性；`evidenceClosure` 只来自本地 `--build-log-task-evidence` 元数据，不证明引用文件真实存在或完整根因已修复；分诊字段只表示基于日志顺序的复修建议；聚合字段只把相同日志文件、错误类型和规范化摘录的重复失败压缩成一个任务，并通过 `relatedEvidence[]` / `relatedEvidenceRefs` 保留全部证据行。
- `devecoBuildLogOwnerWorkload`：从 `devecoBuildLogTasks[]` 按 `ownerLane` 和 `primaryOwnerRole` 聚合出来的 DevEco/Hvigor 构建日志 owner lane 负载视图，字段包含 `workloadId`、`ownerLane`、`primaryOwnerRole`、`supportingOwnerRoles[]`、`taskCount`、`p0TaskCount`、`p1TaskCount`、`firstFailureTaskCount`、`blockedTaskCount`、`groupedTaskCount`、`duplicateIssueCount`、`sourceIssueTypes[]`、`sourceIssueTypeCount`、`taskIds[]`、`nextAction`、`workloadReason`、`handoffNote` 和 localBoundary。`materials --format deveco-build-log-owner-workload-jsonl|deveco-build-log-owner-workload-csv` 只把这些聚合桶渲染为本地排期/交接表，行类型为 `deveco_build_log_owner_workload`，schema 为 `deveco-build-log-owner-workload.v1`，不新增 finding、不改变任务优先级、不运行 DevEco/Hvigor、不创建外部 ticket、不分配真实账号、不写回仓库、不生成或签名构建产物。
- `devecoBuildLogTaskOwnerReadinessItems` / `devecoBuildLogTaskOwnerGate`：`materials --build-log-task-owners-template`、`materials --build-log-task-owners <owners.json>`、`materials --fail-on-build-log-task-owner-gaps` 和 `materials --format deveco-build-log-task-owner-readiness-jsonl|deveco-build-log-task-owner-readiness-csv` 只把 `devecoBuildLogTasks[]` 的本地交接清单与 build-log task owners JSON 元数据合并，输出真实 owner 覆盖、unassigned/placeholder/stale 缺口、`devecoBuildLogTaskOwnerReadinessItems[]` 和 gate。`devecoBuildLogTaskOwnerGate` 必须按 owner gap 类型输出 `unassignedTaskIds[]`、`placeholderTaskIds[]`、`staleTaskIds[]` 和 `failedTaskIds[]`，供 CI 和本地交接脚本直接消费。owners JSON 必须先声明 `schemaVersion = "deveco-build-log-task-owners.v1"`，且 `projectPath` 必须匹配当前扫描项目；缺失或错误 schemaVersion，以及缺失、空白、非字符串或错项目 `projectPath` 都属于本地元数据合同错误，必须在合并 owner 元数据和计算 gate 前返回稳定 `invalid_config`。读取 owners JSON 时会 trim/规范化 `projectPath`、`tasks` key 中的 taskId 和字符串字段，带前后空格但指向当前项目的 `projectPath`、真实 taskId、owner/team 会被规范化，纯空白 owner/team 会被视为缺失；空白 taskId 或 trim 后重复 taskId 属于本地元数据合同错误，必须返回 `invalid_config`，不得被静默计入 stale owner mapping。`deveco-build-log-task-owners.json`、`deveco-build-log-task-owners-template.json`、`deveco-build-log-task-owner-readiness.jsonl` 和 `deveco-build-log-task-owner-readiness.csv` 是生成产物边界内的本地文件，不得进入规则事实或 finding 证据；`TODO_*` owner/team 占位不代表真实 owner，缺失或空白 team 也不代表团队归属已确认，不得提升 assigned task 覆盖率。`devecoBuildLogTaskOwnerReadinessItems[].handoffId` 只用于本地重复导出去重，不是 finding fingerprint、外部任务 ID 或权限主体；reason/action 只解释 owners 文件需要人工修正的本地缺口，不自动分配负责人、不删除 stale 映射、不代表组织权限事实。
- `devecoBuildLogTaskEvidenceReadinessItems` / `devecoBuildLogTaskEvidenceGate`：`materials --build-log-task-evidence-template`、`materials --build-log-task-evidence <evidence.json>`、`materials --fail-on-build-log-task-evidence-gaps` 和 `materials --format deveco-build-log-task-evidence-readiness-jsonl|deveco-build-log-task-evidence-readiness-csv` 只把 `devecoBuildLogTasks[]` 的本地修复清单与 build-log task evidence JSON 元数据合并，输出 closed/open/missing/placeholder/blocked/stale 缺口、`devecoBuildLogTaskEvidenceReadinessItems[]` 和 gate。`devecoBuildLogTaskEvidenceGate` 必须按 evidence gap 类型输出 `openTaskIds[]`、`missingTaskEvidenceIds[]`、`placeholderTaskIds[]`、`blockedTaskIds[]`、`staleTaskIds[]` 和 `failedTaskIds[]`，供 CI 和本地交接脚本直接消费。evidence JSON 必须先声明 `schemaVersion = "deveco-build-log-task-evidence.v1"`，且 `projectPath` 必须匹配当前扫描项目；缺失或错误 schemaVersion，以及缺失、空白、非字符串或错项目 `projectPath` 都属于本地元数据合同错误，必须在合并 evidence 元数据和计算 gate 前返回稳定 `invalid_config`。读取 evidence JSON 时会 trim/规范化 `projectPath`、`tasks` key 中的 taskId、reviewer、status、result、notes 和 evidenceRefs 字符串；空白 taskId 或 trim 后重复 taskId 必须返回 `invalid_config`，不得被静默计入 stale evidence mapping。非占位 `evidenceRefs[]` 必须是当前项目内的相对本地引用，URL、绝对路径或 `../` 越出当前项目都属于 `invalid_config`；该校验只保护当前项目边界，不验证引用文件真实存在。只有真实非占位 reviewer、至少一个真实 evidenceRef、`status = done` 且 `result = passed` 同时成立时，`evidenceClosure.closureReady` 才能为 true；open/blocked/failed、空白 reviewer 或 TODO 占位都不得提升 closed task 覆盖率。`deveco-build-log-task-evidence.json`、`deveco-build-log-task-evidence-template.json`、`deveco-build-log-task-evidence-readiness.jsonl` 和 `deveco-build-log-task-evidence-readiness.csv` 是生成产物边界内的本地文件，不得进入规则事实或 finding 证据；`devecoBuildLogTaskEvidenceReadinessItems[].handoffId` 只用于本地重复导出去重，不是 finding fingerprint、外部任务 ID、构建产物 ID 或审核记录；reason/action 只解释 evidence 文件需要人工修正的本地缺口，不运行 DevEco/Hvigor、不证明完整根因已修复、不生成签名包、不提交应用。
- `devecoBuildLogTaskReadinessGate` / build-log task readiness 导出：`materials --format deveco-build-log-task-readiness-jsonl|deveco-build-log-task-readiness-csv` 只把当前 `devecoBuildLogTasks[]` 渲染为一行一个本地修复复核状态，行类型为 `deveco_build_log_task_readiness`，schema 为 `deveco-build-log-task-readiness.v1`。状态行合并 owner/evidence 元数据和 first-failure 分诊依赖，输出 `readinessState`、`readyForRepairReview`、`blockingReasons`、`triageDependencyReady`、`triageDependencyGap`、`triageDependencyReadinessState`、owner/evidence 下一步动作和 offline/no-auth/no-writeback 边界；它只覆盖当前任务，不输出 stale owner/evidence 映射，stale 映射仍由 owner/evidence readiness 缺口表保留。`materials --fail-on-build-log-task-readiness-gaps` 的 gate scope 为 `deveco_build_log_task_repair_readiness`；只有当前每个 build-log task 都有真实 owner/team、owner 未 blocked、真实 reviewer/evidenceRefs、`status = done`、`result = passed`、evidence 未 blocked，且 `blockedByTaskId` 指向的前置任务也已 ready 时，gate 才能 `ok = true`。如果当前任务自身 owner/evidence 已 ready 但前置 first-failure task 未 ready，状态必须为 `triage_dependency_gap`，并且不得把该下游任务提前标成 `ready_for_repair_review`；gate 必须按 readiness state 输出 `readyTaskIds[]`、`blockedTaskIds[]`、`ownerGapTaskIds[]`、`evidenceGapTaskIds[]`、`ownerAndEvidenceGapTaskIds[]`，并把下游受阻任务写入 `triageDependencyGapTaskIds[]`，把唯一前置 blocker 写入 `triageDependencyBlockerTaskIds[]`，供 CI 和本地交接脚本直接消费。该门禁不运行 DevEco/Hvigor、不验证 evidenceRefs 文件真实存在、不生成构建产物、不签名、不写回 owners/evidence 文件、不创建外部 ticket、不声称应用可上架或审核通过。
- `androidValidationTasks`：从 materials 各类 `validationReview.issues[]` 与 SDK `runtimeValidationReview.issues[]` 去重生成的 Android/ArkTS 闭环验证任务，覆盖 SDK 运行时闭环、IAP、账号/OAuth、Deep Link、WebView、地图 SDK/MapView、定位、分享/Intent、通知/推送、后台任务、存储/文件、媒体选择、设备能力和安全认证缺口，并保留 `sourceLanguage`。`materials --format android-validation-tasks-jsonl|android-validation-tasks-csv` 只把这些任务渲染为本地交接表，行类型为 `android_validation_task`，schema 为 `android-validation-task.v1`，可携带 task owner、owner readiness、task evidence 和 evidence readiness 字段；`materials --format android-validation-task-readiness-jsonl|android-validation-task-readiness-csv` 只把当前 task 渲染为任务级状态板，行类型为 `android_validation_task_readiness`，schema 为 `android-validation-task-readiness.v1`；`materials --format android-validation-task-owner-readiness-jsonl|android-validation-task-owner-readiness-csv` 只把 owner readiness 缺口渲染为本地交接表，行类型为 `android_validation_task_owner_readiness_item`，schema 为 `android-validation-task-owner-readiness.v1`；`materials --format android-validation-task-evidence-readiness-jsonl|android-validation-task-evidence-readiness-csv` 只把 evidence readiness 缺口渲染为本地交接表，行类型为 `android_validation_task_evidence_readiness_item`，schema 为 `android-validation-task-evidence-readiness.v1`。这些导出不新增 finding、不创建外部工单、不写回仓库、不运行 Gradle/DevEco。
- `privacyTopics`：从权限、依赖和能力推导的 `required`、`covered`、`missing` 主题。
- `dependencyReproducibility`：依赖清单、锁文件、锁文件覆盖缺口和锁文件内容缺口，用于迁移前构建复现检查。
- `projectStructureReadiness`：HarmonyOS 工程结构就绪性清单，包含 build-profile 模块、扫描到的 module.json5 模块、入口 Ability、profile 页面、DevEco/Hvigor 拓扑问题、构建日志问题、构建日志修复交接任务来源、入口文件缺口和待补动作。
- `projectStructureReadiness.buildLogIssues[]`：DevEco/Hvigor 构建日志问题清单，包含错误分类、日志证据、摘录和复验动作；`compile_syntax` 表示日志中已有 ArkTS/TypeScript/JavaScript 编译或语法失败信号，`artifact_packaging` 表示 HAP/HAR/HSP 产物打包或输出失败信号。

materials 输出是材料准备入口，不改变 finding、sourceRefs、baseline 或 fail-on。

`materials --bundle-out <dir>` 只把同一份 materials 报告渲染成本地交付目录，固定包含 JSON、Markdown、Flutter migration task JSONL/CSV、Flutter channel contract JSONL/CSV、Flutter API surface review readiness JSONL/CSV、Flutter task owner readiness JSONL/CSV、Flutter task evidence readiness JSONL/CSV、RN task JSONL/CSV、RN task owner readiness JSONL/CSV、RN task evidence readiness JSONL/CSV、RN task readiness JSONL/CSV、DevEco/Hvigor build-log task JSONL/CSV、DevEco/Hvigor build-log owner workload JSONL/CSV、DevEco/Hvigor build-log task owner readiness JSONL/CSV、DevEco/Hvigor build-log task evidence readiness JSONL/CSV、DevEco/Hvigor build-log task readiness JSONL/CSV、Android validation task JSONL/CSV、Android validation task readiness JSONL/CSV、Android validation task owner readiness JSONL/CSV、Android validation task evidence readiness JSONL/CSV 和 `materials-bundle-manifest.json`。manifest 的 `materials-bundle.v1` 只描述本地文件清单、关键计数、Flutter migration task/gap/ready 计数、Flutter channel contract count/ready/gap 计数、Flutter channel API usage count、Flutter OHOS API handler count、Flutter API surface ready/gap 计数、Flutter API surface review hint 计数、Flutter API surface review readiness item 计数、Flutter capability/privacy topic hint 计数、`gates.flutterApiSurfaceReview`、Flutter task owner/evidence readiness 缺口计数、`gates.flutterTaskOwner`、`gates.flutterTaskEvidence`、SDK 运营交接清单计数、SDK 本地运行时信号计数、SDK runtime validation issue/ready 计数、RN 任务计数、RN task owner/evidence readiness 缺口计数、RN task readiness 摘要、`gates.reactNativeTaskOwner`、`gates.reactNativeTaskEvidence`、`gates.reactNativeTaskReadiness`、DevEco/Hvigor 构建日志任务计数、DevEco/Hvigor 构建日志 owner workload 计数、DevEco/Hvigor build-log owner/evidence/readiness gate 和 readiness 缺口计数、build-log task readiness 计数、Android task readiness 计数、owner/evidence readiness 缺口计数、结构化本地 gate 摘要和 offline/no-auth/no-writeback 边界，不代表外部任务、发布签名、审核通过、DevEco 构建或应用提交状态。`gates.flutterApiSurfaceReview`、`gates.flutterTaskOwner`、`gates.flutterTaskEvidence`、`gates.reactNativeTaskOwner`、`gates.reactNativeTaskEvidence`、`gates.reactNativeTaskReadiness`、`gates.devecoBuildLogTaskOwner`、`gates.devecoBuildLogTaskEvidence`、`gates.devecoBuildLogTaskReadiness`、`gates.androidValidationTaskOwner`、`gates.androidValidationTaskEvidence` 和 `gates.androidValidationTaskReadiness` 只复述同一份 materials 报告里的本地门禁状态，方便脚本读取；普通 bundle 未提供 Flutter/RN review/owners/evidence 文件且未启用对应 fail gate 时，Flutter API surface review/owner/evidence gate 与 RN owner/evidence/readiness gates 必须 `enabled = false` 且 `ok = true`。这些 gate 不重新判定规则、不运行测试、不证明证据文件真实存在或应用可上架。`materials --bundle-out` 默认只允许写入不存在或空目录；若目录中只存在本工具定义的 bundle 文件，必须显式 `--force` 才能覆盖；若目录中存在未知文件、子目录或非普通文件，即使 `--force` 也必须拒绝，且不得删除或移动这些无关内容。

## 第一批规则

- `project.harmony_structure`：识别鸿蒙工程结构。
  - 来源要求：除官方 SDK 和样例工程外，还应引用 AppScope/module 配置差异相关真实 issue 或社区反馈。
- `permission.sensitive`：识别敏感权限。
- `webview.detected`：识别 WebView。
- `commercial.iap`：识别 IAP/订阅/支付。
- `commercial.iap_validation_evidence`：识别 Android BillingClient/IAP 依赖存在但本地源码缺少购买确认、消耗、purchaseToken、服务端校验、恢复购买或权益发放闭环证据。
- `arkts.iap_validation_evidence`：识别 ArkTS IAP/Purchase Kit 入口存在但本地源码缺少购买结果处理、确认/消耗/finish、purchaseToken/orderId、服务端校验、权益发放、恢复购买、退款/订阅治理或 IAP 沙盒/真机矩阵闭环证据。
- `arkts.device_capability_validation_evidence`：识别 ArkTS 蓝牙、BLE、NFC Tag 或扫码入口存在但本地源码缺少权限状态处理、硬件降级、BLE scan callback、GATT 生命周期、NFC Tag 错误恢复、扫码结果/失败/取消或目标真机/外设矩阵闭环证据。
- `identity.account_auth_validation_evidence`：识别 Android 账号登录/OAuth 依赖、登录回跳或 ArkTS `@kit.AccountKit` 账号 API 存在但本地源码缺少 ID token/auth code/access token、token/session、服务端校验、退出登录或撤销授权闭环证据。
- `android.webview_validation_evidence`：识别 Android WebView/JSBridge 入口存在但本地源码缺少导航 allowlist、JSBridge 校验、文件选择回调、下载处理、cookie/session 清理同步或 WebView 安全硬化闭环证据。
- `arkts.webview_validation_evidence`：识别 ArkTS WebView/ArkWeb 入口存在但本地源码缺少导航 allowlist、JSBridge 校验、文件选择/下载、cookie/session、安全策略或错误恢复闭环证据。
- `android.notification_push_validation_evidence`：识别 Android 通知/推送入口存在但本地源码缺少“交付信号 + 韧性治理信号 + 目标真机通知/推送矩阵”组合证据。
- `arkts.notification_push_validation_evidence`：识别 ArkTS Notification Kit / `notificationManager` 入口存在但本地源码缺少通知授权状态处理、展示、点击、关闭通知降级和目标真机矩阵组合证据。
- `android.storage_file_validation_evidence`：识别 Android 存储/文件入口存在但本地源码缺少读写、授权、校验或错误恢复闭环证据。
- `arkts.storage_file_validation_evidence`：识别 ArkTS fs、photoAccessHelper、Picker 或文件/媒体 API 入口存在但本地源码缺少沙箱读写、Picker/媒体结果处理、MIME/大小校验、取消/权限拒绝/空间不足/错误恢复或目标真机矩阵证据。
- `android.media_picker_validation_evidence`：识别 Android 相机/相册/媒体选择入口存在但本地源码缺少拍摄、选择、回调、元数据或错误恢复闭环证据。
- `arkts.media_picker_validation_evidence`：识别 ArkTS camera、PhotoViewPicker、ImagePicker 或 photoAccessHelper 入口存在但本地源码缺少 Picker 结果处理、拍摄输出、相机会话生命周期、媒体 URI、EXIF/隐私、MIME/大小校验或取消/错误恢复闭环证据。
- `arkts.audio_microphone_validation_evidence`：识别 ArkTS audio、AudioCapturer、AVRecorder 或 getAudioManager 入口存在但本地源码缺少 MICROPHONE 授权/拒绝、录音开始/停止、资源释放、BusinessError/中断恢复、格式/时长/大小治理、隐私提示或真机麦克风矩阵闭环证据。
- `arkts.network_request_validation_evidence`：识别 ArkTS http.createHttp、request 或 NetworkKit 入口存在但本地源码缺少响应解析、错误/超时恢复、重试幂等、资源释放、HTTPS/header 治理、上传下载限制或弱网真机矩阵闭环证据。
- `android.background_task_validation_evidence`：识别 Android 后台任务入口存在但本地源码缺少调度/结果、系统状态/生命周期或目标真机矩阵闭环证据。
- `push.detected`：识别推送。
- `map.location`：识别地图定位。
- `file.access`：识别文件访问。
- `stack.flutter`：识别 Flutter。
- `flutter.platform_channel_inventory`：识别 Flutter `pubspec.yaml` 插件依赖、Dart MethodChannel/EventChannel/BasicMessageChannel/PlatformView 用法、Dart invokeMethod/send/receiveBroadcastStream API surface、根目录或嵌套 `ohos/` ArkTS/ETS 实现证据、OHOS setMethodCallHandler/result/stream/message handler API surface、API 名称推导的权限/隐私复核提示、OHOS 插件注册语义信号、目标设备复核证据和迁移任务/通道合同清单。
- `stack.uniapp`：识别 uni-app。
- `stack.android`：识别 Android 原生迁移源工程，并要求建立权限、组件、SDK 和真机路径清单。
- `arkts.sensitive_api_usage`：识别 ArkTS/TS 中 WebView、定位、相机/相册、录音/麦克风、文件、推送、支付/IAP、账号登录等敏感能力 import 或调用。
- `arkts.permission_mapping_gap`：识别 ArkTS 定位、相机、相册、录音/麦克风 API 使用与 HarmonyOS `requestPermissions` 候选权限声明之间的缺口。
- `react_native.native_bridge_inventory`：识别 React Native `NativeModules`、TurboModule、原生组件、JS 方法调用、事件订阅、组件渲染、JS 到原生映射缺口和 Android/iOS 原生 module/export/method 信号。
- `android.manifest_sensitive_permissions`：识别 AndroidManifest 中的敏感权限，作为迁移源权限盘点，不误用鸿蒙 usedScene 元数据规则。
- `android.component_entrypoint_migration`：识别 AndroidManifest 中 exported 或带 intent-filter 的组件入口，作为 Activity/Service/Receiver/Provider 到鸿蒙 Ability/Extension/事件/任务/存储替代方案的迁移清单。
- `android.background_component_migration`：识别 AndroidManifest 中的 Service、Receiver、Provider 后台/回调/数据共享组件，即使未 exported 也要求迁移审查。
- `android.background_task_migration`：识别 Android 源项目中的 WorkManager、AlarmManager、JobScheduler、JobService、前台服务、开机广播、精确闹钟、唤醒锁、电池优化豁免和 WorkManager 依赖。
- `android.background_task_validation_evidence`：识别 Android 后台任务入口存在但本地源码缺少调度、幂等、约束、权限拒绝、生命周期、省电或目标真机矩阵闭环证据。
  - 来源要求：必须同时包含 Android 后台任务/WorkManager/AlarmManager/JobScheduler、HarmonyOS 后台任务替代、开发者真实反馈和当前本地扫描证据。
  - 边界：不执行 WorkManager、不设置闹钟、不调度 Job、不触发开机广播、不探测电池优化状态、不发送通知、不生成 HarmonyOS 后台任务代码。
- `android.deep_link_migration`：识别 Android ACTION_VIEW/BROWSABLE、scheme/host/path 和 autoVerify 深链/App Links 入口，作为外部唤起、OAuth/登录回跳、支付回跳、营销链接和域名验证迁移清单。
- `android.deep_link_validation_evidence`：识别 Android 深链/App Links 入口存在但本地源码缺少回调闭环证据。
- `android.webview_migration`：识别 Android WebView、JSBridge、文件上传、下载、导航、DOM storage、cookie、mixed content 和 file access 源码信号，作为 ArkWeb/Web 替代和真机验证清单。
- `android.webview_validation_evidence`：识别 Android WebView/JSBridge 入口存在但本地源码缺少迁移闭环证据。
  - 来源要求：必须同时包含 Android WebView/WebChromeClient、HarmonyOS ArkWeb、开发者真实反馈和当前本地扫描证据。
  - 边界：不执行 WebView、不访问网络、不调用 JavaScript、不上传或下载文件、不读取 cookie/token、不输出安全合规结论。
- `arkts.webview_validation_evidence`：识别 ArkTS Web/ArkWeb、WebviewController 或 `Web(...)` 入口存在但本地源码缺少迁移闭环证据。
  - 来源要求：必须同时包含 HarmonyOS ArkWeb/Web 官方资料、开发者真实反馈和当前本地扫描证据，并与 Android WebView 规则分开归因。
  - 边界：不执行 ArkWeb/Web，不访问 URL，不调用 JavaScript，不上传或下载文件，不读取 cookie/token，不创建外部工单，不生成鸿蒙 ArkWeb 代码，不输出上架或合规通过结论。
- `android.location_migration`：识别 Android 定位权限、Fused Location、LocationManager、连续定位、前台服务、后台定位、地理围栏和高精度定位信号，作为定位 SDK 替代、权限隐私和真机验证清单。
- `android.location_validation_evidence`：识别 Android 定位入口存在但本地源码缺少权限、精度、provider/GMS、结果回调、停止订阅、地理围栏、耗电频率或真机矩阵闭环证据。
  - 来源要求：必须同时包含 Android 定位权限/更新、HarmonyOS/华为定位替代、开发者真实反馈和当前本地扫描证据。
  - 边界：不请求设备定位、不运行地图 SDK、不触发权限弹窗、不探测 GMS/HMS、不注册地理围栏、不生成鸿蒙定位代码。
- `arkts.location_validation_evidence`：识别 ArkTS `geoLocationManager`、`getCurrentLocation`、`getLastLocation` 或 `locationChange` 入口存在但本地源码缺少权限授权/拒绝、精确/模糊定位降级、定位服务不可用、结果/错误处理、订阅清理、频率耗电治理或真机矩阵闭环证据。
  - 来源要求：必须同时包含 HarmonyOS/华为定位官方资料、开发者真实反馈和当前本地扫描证据，并与 Android 定位规则分开归因。
  - 边界：不请求设备定位、不执行 HarmonyOS SDK、不触发权限弹窗、不读取设备位置、不探测定位服务状态、不生成 HarmonyOS 定位代码、不输出上架或合规通过结论。
- `arkts.audio_microphone_validation_evidence`：识别 ArkTS `@ohos.multimedia.audio`、`audio.getAudioManager(...)`、`AudioCapturer` 或 `AVRecorder` 入口存在但本地源码缺少录音闭环证据。
  - 来源要求：必须同时包含 HarmonyOS SDK 官方资料、开发者测试/提交边界、真实权限问题反馈和当前本地扫描证据，并与相机/媒体选择规则分开归因。
  - 边界：不请求麦克风权限、不录音、不打开文件、不执行 HarmonyOS SDK、不触发权限弹窗、不生成录音代码、不输出上架或合规通过结论。
- `arkts.network_request_validation_evidence`：识别 ArkTS `@ohos.net.http`、`http.createHttp(...)` 或 `httpRequest.request(...)` 入口存在但本地源码缺少网络请求闭环证据。
  - 来源要求：必须同时包含 HarmonyOS HTTP 请求官方资料、开发者测试/提交边界、真实移动网络/请求失败反馈和当前本地扫描证据，并与 WebView/ArkWeb URL 规则分开归因。
  - 边界：不发送 HTTP 请求、不扫描 URL、不读取 token/cookie/session、不执行 HarmonyOS SDK、不触发权限弹窗、不生成网络请求代码、不输出上架或合规通过结论。
- `android.map_sdk_migration`：识别 Android 地图 SDK/MapView、GoogleMap、Marker/Overlay、Camera/Viewport、地图 UI 和地图依赖信号，作为地图服务、交互、第三方 SDK 披露和真机地图矩阵迁移清单。
- `android.map_validation_evidence`：识别 Android 地图入口存在但本地源码缺少生命周期/加载/错误兜底、Marker/Overlay 或 Camera/Viewport 校验、弱网/离线兜底或目标真机地图矩阵闭环证据。
  - 来源要求：必须同时包含 Android Maps SDK、华为 Map Kit、开发者真实反馈、内置 SDK 风险矩阵和当前本地扫描证据。
  - 边界：不运行地图 SDK、不请求设备定位、不访问地图服务、不探测 GMS/HMS、不生成鸿蒙地图代码。
- `android.media_picker_migration`：识别 Android 相机权限、READ_MEDIA/选择性媒体权限、Photo Picker、ActivityResult、系统相机 Intent、CameraX、MediaStore、EXIF 和媒体依赖，作为鸿蒙侧相机、相册、Picker、媒体库、文件沙箱、隐私材料和真机验证清单。
- `identity.account_auth_migration`：识别 Android 账号登录/OAuth SDK 依赖和登录回跳深链，作为账号提供方替换、OAuth callback、token/session、退出/撤销授权、隐私披露和真机登录验收清单。
- `android.share_intent_migration`：识别 Android 分享 Intent、Sharesheet、EXTRA_STREAM、FileProvider 和 URI 授权信号，作为鸿蒙侧分享、分享接收、沙箱文件和接收端兼容验证清单。
- `android.share_intent_validation_evidence`：识别 Android 分享/系统 Intent 入口存在但本地源码缺少发送/接收、授权、校验、多附件或目标真机矩阵闭环证据。
  - 来源要求：必须同时包含 Android 分享/常见 Intent、HarmonyOS/华为分享替代、文件授权边界、开发者真实反馈和当前本地扫描证据。
  - 边界：不执行分享、不探测接收端、不打开或上传文件、不读取分享内容、不判断接收端一定兼容、不生成 HarmonyOS 分享代码。
- `android.notification_push_migration`：识别 Android 通知权限、push/notification Service/Receiver 和推送 SDK 依赖，作为鸿蒙侧通知/推送替代、权限说明、离线消息、点击跳转和真机验证清单。
- `android.notification_push_validation_evidence`：识别 Android 通知/推送入口存在但本地源码缺少交付、权限状态、token 生命周期、幂等、离线/弱网、点击 payload 校验或目标真机矩阵组合证据。
  - 来源要求：必须同时包含 Android 权限/Manifest、Firebase/推送 SDK 边界、开发者真实反馈和当前本地扫描证据。
  - 边界：不发送推送、不注册厂商云、不读取或导出 push token、不探测设备权限或通知开关、不声称业务一定缺失推送闭环。
- `arkts.notification_push_validation_evidence`：识别 ArkTS `@ohos.notificationManager`、Notification Kit 或 `notificationManager.*` 入口存在但本地源码缺少通知展示、点击路由、关闭通知降级和目标真机矩阵证据。
  - 来源要求：必须同时包含 HarmonyOS 官方能力边界、开发者测试/上架来源、开发者真实反馈和当前本地扫描证据。
  - 边界：不发送推送、不注册厂商云、不读取或导出 push token、不探测设备通知开关、不声称业务一定缺失通知闭环，不触发 Android 专属通知规则。
- `android.provider_data_boundary_migration`：识别 Android Provider authorities、读写权限、URI 授权和 path-permission，作为鸿蒙侧数据存储、共享、访问控制和隐私材料迁移清单。
- `android.storage_file_migration`：识别 Android 外部存储/媒体权限、Provider URI 分享和文件类依赖，作为鸿蒙侧文件、相册、沙箱、分享和隐私材料迁移清单。
- `submission.missing_privacy`：识别缺少隐私/权限材料线索。
- `config.missing_appscope`：识别鸿蒙工程缺少 `AppScope/app.json5`。
- `config.missing_build_profile`：识别缺少构建配置。
- `config.missing_hvigor`：识别缺少 Hvigor 构建入口。
- `permission.sensitive_missing_metadata`：识别敏感权限缺少 `reason` 或 `usedScene`。
- `permission.used_scene_ability_mismatch`：识别 `requestPermissions.usedScene.abilities` 引用同一 `module.json5` 中不存在的 Ability。
- `permission.used_scene_when_invalid`：识别 `requestPermissions.usedScene.when` 不是 `inuse` 或 `always` 的非法取值。
- `dependency.payment_sdk`：识别支付/IAP 类第三方依赖。
  - Android Google Play Billing / BillingClient 坐标属于 IAP/订阅，不得落入 `general`。
- `commercial.iap_validation_evidence`：识别 Android BillingClient/IAP 依赖存在但本地源码缺少购买闭环证据。
  - 来源要求：必须同时包含 Android Play Billing、HarmonyOS/IAP 或提交审核边界、开发者真实反馈和当前本地扫描证据。
  - 边界：不执行购买、不读取 token、不探测服务端、不声称业务一定缺失校验。
- `arkts.iap_validation_evidence`：识别 ArkTS `@kit.IAPKit`、`iap.createPurchase(...)` 或同类 IAP/Purchase Kit 入口存在但本地源码缺少购买闭环证据。
- `arkts.device_capability_validation_evidence`：识别 ArkTS `@ohos.bluetooth.*`、`@ohos.nfc.*`、`@kit.ScanKit`、`ble.startBLEScan(...)`、`ble.createGattClientDevice(...)`、`nfc.getNfcTagInfo(...)` 或 `scanBarcode(...)` 入口存在但本地源码缺少设备/外设闭环证据。
  - 来源要求：必须同时包含 HarmonyOS IAP Kit 官方资料、开发者测试/提交边界、开发者真实反馈和当前本地扫描证据，并与 Android BillingClient 规则分开归因。
  - 边界：不执行购买、不跑沙盒购买、不读取 token/order/session、不探测服务端、不创建外部工单、不声称业务一定缺失校验，不触发 Android BillingClient 专属 validation 规则。
- `identity.account_auth_migration`：
  - Google Sign-In、AndroidX Credential Manager、Huawei Account Kit、Firebase Auth、Facebook Login 等坐标属于 `account_auth`，不得落入 `general`。
  - 来源必须同时包含 Android/Huawei 官方账号或身份文档、开发者真实反馈和内置 SDK 风险矩阵，避免把账号迁移判断降级成主观经验。
  - 负例合同：`build-profile.json5` 的 `signingConfig` / `signingConfigs`、签名证书、keystore 和 profile 字段属于构建签名配置，不得因包含 `signing` 字符串而触发账号登录/OAuth 能力或账号迁移 finding。
- `identity.account_auth_validation_evidence`：识别 Android 账号登录/OAuth 依赖、登录回跳或 ArkTS AccountKit 使用存在但本地源码缺少登录闭环证据。
  - 来源要求：必须同时包含 Android/Huawei 官方账号或身份文档、上架/测试边界、开发者真实反馈和当前本地扫描证据。
  - 边界：不执行登录、不请求 OAuth token、不读取或导出 token、不探测服务端、不声称业务一定缺失校验。
- `config.appscope_required_fields`：识别 `AppScope/app.json5` 关键字段缺失或明显非法。
- `config.build_profile_signing`：识别产品引用缺失签名配置或签名配置为空。
  - 该规则承接 build-profile 签名配置缺口；其证据不得被账号登录/OAuth 规则复用为 `capability.account_auth`。
- `config.build_profile_modules`：识别模块配置缺少 `name` 或 `srcPath`。
- `deveco.structure_consistency`：识别 build-profile `srcPath`、真实模块目录和 `module.json5` 声明不一致。
- `deveco.hvigor_build_log_errors`：识别已有 DevEco/Hvigor 构建日志中的失败信号，包括任务、模块、资源、签名、依赖、SDK/工具链、编译语法失败和 HAP/HAR/HSP 产物打包失败。
- `dependency.version_reproducibility`：识别 latest、通配符、范围版本、Git/HTTP/本地路径等不可稳定复现的依赖版本声明。
- `dependency.lockfile_coverage`：识别依赖清单缺少对应锁文件覆盖，提示团队补齐可复现依赖树证据。
- `dependency.lockfile_consistency`：识别依赖清单中的直接依赖没有进入对应锁文件内容。
  - 来源要求：依赖可复现性三条规则必须引用 `oh-package.json5` 依赖版本管理和 `oh-package-lock.json5` 团队协作/CI 反馈来源，避免只停留在包管理器官方定义。
- `submission.privacy_material_missing`：识别存在敏感权限/能力但缺少隐私材料线索。
- `config.module_entry_consistency`：识别入口模块缺少 `mainElement`、缺少 `abilities` 或 `mainElement` 无法匹配 Ability。
- `config.module_ability_metadata`：识别 Ability 缺少 `srcEntry`、入口模块缺少 `pages` 或 exported Ability 缺少 skills。
- `config.module_entry_files`：识别 `module.srcEntry`、`abilities[*].srcEntry` 或 profile 页面路径指向不存在的 ArkTS 文件。
- `submission.privacy_material_incomplete`：识别隐私材料存在但没有覆盖扫描到的敏感主题。
- `submission.sdk_disclosure_incomplete`：识别隐私材料存在但没有具名披露扫描到的第三方 SDK/供应商。
- `submission.sdk_disclosure_topic_incomplete`：识别隐私材料已具名披露 SDK/供应商但没有在 SDK 名称附近、同段落或同表格行覆盖该 SDK 矩阵 topics 对应的用途/数据主题；全篇出现但未绑定到 SDK 项的主题只能作为 unbound evidence。
- `submission.sdk_disclosure_table_incomplete`：识别已解析的第三方 SDK 披露表格缺少用途、数据类型或共享方式关键列。
- `submission.sdk_disclosure_table_cell_incomplete`：识别已解析的第三方 SDK 披露表格中表头存在但某个 SDK 行关键单元格为空。
- `submission.sdk_disclosure_table_conflict`：识别同一 SDK 在多行或多材料 SDK 披露表格中的用途、数据类型或共享方式非空值不一致。
- `submission.sdk_disclosure_table_dependency_mismatch`：识别结构化 SDK 披露表格与本地扫描到的需披露依赖不一致，包括工程依赖缺少表格行和表格 SDK 行未匹配工程依赖。
- `submission.sdk_disclosure_table_topic_mismatch`：识别结构化 SDK 表格行声明的用途/数据主题与本地工程主题或依赖矩阵要求不一致。
- `submission.sdk_disclosure_table_ambiguous`：识别同一结构化 SDK 表格行同时命中多个本地需披露依赖，导致用途/数据主题无法稳定绑定到具体 SDK。
- `submission.sdk_disclosure_table_vague_cell`：识别结构化 SDK 表格关键单元格非空但内容是占位、泛化或跳转式描述，无法支撑逐项复核。
- `submission.sdk_disclosure_table_copy_paste`：识别不同工程依赖对应的 SDK 表格行完全复用同一组用途、数据类型和共享方式，导致不同 SDK 的处理边界疑似模板复制。
- `submission.sdk_disclosure_table_vendor_mismatch`：识别已存在供应商/厂商列的结构化 SDK 表格中，供应商值与本地匹配依赖的矩阵供应商或别名不一致。
- `submission.sdk_disclosure_table_duplicate_row`：识别同一工程依赖对应的同一 SDK 在结构化表格中重复出现，且用途、数据类型和共享方式完全一致，导致材料唯一维护来源不清。
- `config.resource_reference_missing`：识别配置中引用但资源目录中不存在的 string/media/profile 资源。
- `dependency.sdk_matrix_risk`：识别外置 SDK 风险矩阵命中的第三方依赖。
  - 来源要求：同时包含 HarmonyOS SDK/提交/测试等官方边界来源、`internal.sdk_risk_matrix` 和至少一个真实反馈来源；coverage 中不得再作为缺少官方依据的 P0 调研任务。
  - Android 统计/埋点、崩溃诊断和广告变现条目可以引用 Firebase Analytics、Firebase Crashlytics、Google Mobile Ads 与 Android advertising ID 官方文档作为平台/SDK 边界来源，但 vendor、riskKind、topics 和 disclosure recommendation 仍以本地矩阵为准，不声称官方提供同名迁移风险结论。

## 规则原则

规则输出必须保守：宁可提示“需要验证”，不要夸大成“必定失败”。不提供绕过审核建议。
