# ARCHITECTURE

## 架构原则

CLI 是第一入口，扫描引擎是核心，报告输出是结果。Web/API 只能作为后续外壳。

```text
bin/harmonyos-radar.js
  -> src/cli.js
    -> src/scanner.js
      -> src/parsers/*
      -> src/rules.js
        -> data/source-registry.json
    -> src/reporters/jsonReporter.js
    -> src/reporters/markdownReporter.js
    -> src/reporters/actionPlanReporter.js
```

## 模块

### `bin/harmonyos-radar.js`

可执行入口负责调用 CLI，并在顶层异常发生时按输出模式格式化错误。显式 `--json` 或 `--format json` 时，它必须把解析错误、命令错误和运行时错误写成稳定 JSON 错误对象输出到 stdout；非 JSON 模式继续输出人类可读 stderr。

### `src/cli.js`

解析命令和参数，处理退出码，保证 `--json` 输出不混入人类日志。`doctor --json` 同时输出 npm 包名、二进制名、版本、规则数量、来源数量、离线运行状态和健康检查 checks，作为安装后烟测和发布排障入口。

顶层 `--help`、`-h`、`--version`、`-V` 和 `version --json` 在进入扫描链路前处理；版本号从 `package.json` 读取，避免发布包版本和 CLI 输出漂移。

`manifest --json` 是安装包自描述清单。它只读取 `package.json`、规则库和来源注册表，不扫描用户项目、不联网、不调用 npm。该命令用于 release smoke 和交接审计，输出命令面、包文件边界、发布门禁、规则覆盖摘要、规则/来源统计和来源覆盖门禁状态。

`roadmap` 命令是产品状态自审计入口。它只读取随包发布的元数据、`data/product-roadmap.json`、命令面、规则库和来源覆盖结果，不扫描用户项目、不联网、不执行测试或 `npm pack`。它输出 shipped/partial/planned 能力、静态发布门禁摘要、已知限制和下一里程碑，用于判断当前包是不是可交接、哪些仍只是计划。

`profile` 命令复用 scanner 事实和 rules 评估结果，把项目目录自动归纳成技术栈、迁移/上架决策面、证据、风险快照和下一步命令。profile 不新增文件扫描路径，不要求用户手填画像，也不替代 scan 的完整 findings 或 materials 的材料明细。

`compare` 命令是报告差异层入口。它只读取两份既有 `scan --json` 报告，通过 finding fingerprint 对比新增、仍存在和已解决风险，不读取项目目录、不执行 scanner、不联网、不运行构建。它把 `scan --baseline` 的单次扫描阻断能力补成独立历史报告复盘能力。

`history` 命令是本地历史索引入口。它只读取一个目录中的既有 `scan --json` 报告，按 `generatedAt` 和文件名排序后复用 compare 口径生成连续 transition、趋势摘要和最新回归门禁。history 不维护账号、数据库、云端看板或跨项目状态。

`portfolio` 命令是多项目本地聚合入口。它只读取一个目录中的既有 `history --json` 输出文件，把多个项目的最新风险、最新回归和重复新增规则聚合成负责人可排序的视图。可选 `--owners-template` 从 history 文件 ID 生成本地 owners 模板；可选 `--owners` 只读取本地 JSON 映射，把 owner/team/status/priority/repo/notes 合并到项目摘要，计算 owner 覆盖，暴露 placeholder/stale owner 映射，并输出 owner workload 负载摘要和 `ownerReadinessItems[]` 交接缺口；可选 `--format owner-workload-jsonl|owner-workload-csv` 把 owner/unassigned 负载桶导出为本地排期表；可选 `--fail-on-owner-gaps` 只根据 owner readiness 返回门禁失败，不改变风险 findings；可选 `--bundle-out` 只把同一份 portfolio 报告渲染为本地交付包文件和 manifest。它不写回 owner 文件，不创建账号，不做鉴权。portfolio 不读取项目目录、不读取 scan 报告目录、不执行 scanner/rules、不联网、不保存数据库，也不假装是 hosted 团队看板。

`explain` 命令只读取规则库公开元数据，不扫描项目；JSON 输出服务自动化，Markdown 输出服务开发者和团队评审。两种输出必须复用同一份 rule/remediation/sourceSummary，不得各自拼一套口径。

`init` 命令复用扫描、规则和报告输出链路生成 baseline，同时写出团队配置模板；它不引入新的扫描逻辑。

开启 `--ci` 时，CLI 只负责基于已生成的 config/baseline 路径渲染工作流模板；CI 模板不得绕过 scanner/rules/reporter 链路，也不得把本机绝对路径写入仓库工作流。

`verify` 命令是接入自检层。它可以读取 config、baseline 和 CI 工作流文件，但不新增业务扫描规则；真实风险仍由 scanner/rules 产出，verify 只判断当前规则库来源覆盖门禁、接入文件是否存在、可解析、互相引用正确，以及 baseline 对当前扫描是否仍为 0 新增风险。

依赖锁文件门禁通过配置层表达：`init` 默认把 `dependency.lockfile_coverage` 与 `dependency.lockfile_consistency` 提升为 high，CI 仍使用统一的 `scan --fail-on high`。来源证据门禁通过 `sources coverage --json --fail-on-gaps --out harmonyos-source-coverage.json` 表达，必须出现在 init 生成的 CI 工作流扫描前。`verify` 检查这两类门禁是否保留，不在工作流里重新实现依赖安装或包管理器逻辑。

`materials` 命令复用 scanner 事实，不新增扫描路径；它把权限、依赖、依赖可复现性、HarmonyOS 工程结构就绪性、DevEco/Hvigor 构建日志问题与修复交接任务、DevEco/Hvigor build-log task first-failure triage、前置 `blockedByTaskId` readiness 依赖、readiness 状态桶 task ID、重复错误聚合、owner 分派建议、owner workload 汇总、build-log task owner 模板/合并/门禁/readiness 导出、build-log task owner gate 缺口 task ID、build-log task evidence 模板/合并/门禁/readiness 导出、build-log task evidence gate 缺口 task ID、build-log task owner+evidence readiness 状态板和 gate、商业化能力、ArkTS IAP/Purchase Kit 闭环复核、账号登录/OAuth、隐私主题、WebView/ArkWeb Android/ArkTS 闭环复核、Android/ArkTS 定位闭环复核、Android/ArkTS 相机/相册/媒体选择闭环复核、ArkTS 音频/麦克风闭环复核、ArkTS 网络请求闭环复核、Android/ArkTS 蓝牙/BLE/NFC/扫码设备能力闭环复核、Android 组件、Android 分享/系统 Intent、Android 通知/推送、Android Provider 数据边界、Android/ArkTS 存储/文件闭环复核、Android 闭环验证任务、Android validation task owner 模板/合并/门禁和缺口 task ID、Android validation task evidence 模板/合并/门禁/evidence readiness 导出和缺口 task ID、Android validation task readiness 状态桶 task ID、React Native 原生模块、RN migration task 导出、RN task owner 模板/合并/门禁/readiness 导出、RN task evidence 模板/合并/门禁/readiness 导出、RN owner+evidence migration readiness 状态板和 gate、RN owner/evidence/readiness gate 缺口 task ID、单项目 materials handoff bundle 和 ArkTS API 使用整理成材料清单。materials 不改变规则命中结果，也不要求用户手填画像。

### `src/profile.js`

画像层只做事实归纳和决策入口编排。输入是 scanner facts 与 rules findings，输出稳定 JSON/Markdown。它可以计算置信度、决策面状态和下一步动作，但不得重新读取项目目录或引入与 scanner 不一致的规则判断。

### `src/compare.js`

报告对比层只消费 scan JSON 报告。输入是两个报告对象、报告路径、生成时间和可选 fail-on 阈值；输出稳定 JSON/Markdown。它可以归一化旧报告缺失的 fingerprint、计算 severity 摘要和 gate，但不得重新扫描项目、调用 rules、读取用户项目文件或改写原始报告。

### `src/history.js`

本地历史层只消费 scan JSON 报告目录。输入是报告目录、生成时间和可选 fail-on 阈值；输出稳定 JSON/Markdown 的报告序列、连续 transition 和最新回归门禁。它复用 compare 的报告加载与 finding 对比口径，不读取用户项目目录，不调用 scanner/rules，不保存数据库。

### `src/portfolio.js`

多项目聚合层只消费 history JSON 输出文件目录和可选 owners JSON 映射文件。输入是 histories 目录、生成时间、可选 fail-on 阈值、可选 ownersPath 和 owner readiness 门禁开关；输出稳定 JSON/Markdown/JSONL/CSV 的项目排序、owners 模板、owner 覆盖、placeholder/stale owner 映射、owner workload 负载摘要、ownerReadinessItems 交接缺口、ownerGate、最新回归项目、重复新增规则和跨项目门禁。JSONL/CSV 只做项目级扁平导出，方便表格、BI 或脚本消费，并携带当前项目的 owner readiness 状态；owner-workload JSONL/CSV 一行一个 owner/unassigned 负载桶，服务本地排期和表格汇总；owner-readiness JSONL/CSV 一行一个交接缺口，专门保留 stale 映射这类没有当前项目行的问题。`writePortfolioBundle` 复用同一份 report 和 renderer，把 JSON、Markdown、项目级导出、owner-workload 导出、owner-readiness 导出和 `portfolio-bundle-manifest.json` 写到用户指定目录；manifest 只描述本地文件清单、门禁摘要和边界。每个 owner readiness 交接缺口都有稳定 `handoffId = owner-readiness:<type>:<projectId>`，用于本地重复导出去重，不代表外部任务系统 ID。它信任 history 的报告序列和 transition 合同，不重新读取 scan 报告，不读取用户项目目录，不调用 scanner/rules，不保存数据库。

### `src/roadmap.js`

产品状态层只做随包能力归纳。输入是 `data/product-roadmap.json`、package metadata、CLI 命令面、规则统计和来源覆盖结果，输出稳定 JSON/Markdown。它可以根据静态证据把元数据声明为 shipped 的能力降为 partial，但不得把 planned 自动升为 shipped；不得执行测试、打包、构建、网络请求或真实项目扫描，也不得把 release smoke 的存在描述成“本次已经执行”。

### `data/product-roadmap.json`

产品状态元数据。它定义 roadmap 的 schemaVersion、reviewedAt、必需能力 ID、能力清单、已知限制和下一里程碑。该文件必须进入 npm tarball，避免产品状态只藏在 JS 代码里。

### `src/scanner.js`

扫描文件系统，识别项目类型，收集证据。只输出事实，不直接下判断。

### `src/parsers/*`

解析不同文件类型：

- JSON / JSON5 近似解析。
- YAML 依赖解析。
- AppScope 应用级配置事实提取。
- build-profile 构建/签名配置事实提取。
- module.json5 入口与 Ability 配置事实提取。
- module.json5 `srcEntry` 与 profile 页面路径对应 ArkTS 文件存在性事实提取。
- DevEco/Hvigor 模块目录拓扑事实提取，校验 build-profile `srcPath` 与真实模块目录。
- DevEco/Hvigor 构建日志事实提取，只读取已有日志文件，不执行构建，并把任务失败、模块缺失、资源缺失、签名/证书、依赖解析、SDK/工具链失败、ArkTS/TypeScript/JavaScript 编译语法失败和 HAP/HAR/HSP 产物打包失败转成扫描事实。
- 配置资源引用事实提取与资源目录索引匹配。
- AndroidManifest.xml 权限、包名和组件入口事实提取；exported 或 intent-filter 组件在规则层转成独立迁移入口风险，Service/Receiver/Provider 转成后台/回调组件迁移风险；ACTION_VIEW/BROWSABLE、scheme/host/path 和 autoVerify 转成 Android 深链/App Links 迁移信号；登录/OAuth callback 语义和账号 SDK 依赖转成账号迁移信号；ACTION_SEND/ACTION_SEND_MULTIPLE、Sharesheet、EXTRA_STREAM、FileProvider 和 URI 授权转成 Android 分享/系统 Intent 迁移信号；通知权限、push/notification 组件和推送 SDK 依赖转成 Android 通知/推送迁移信号；Provider authorities、读写权限、URI 授权和 path-permission 转成数据边界迁移信号；外部存储/媒体权限、Provider URI 分享和文件类依赖转成 Android 存储/文件迁移信号；Google Play Billing / BillingClient Gradle 依赖通过 SDK 风险矩阵归入 IAP/订阅商业化迁移信号。
- Gradle 构建脚本依赖坐标提取。
- React Native JS 桥接、方法调用、事件订阅、原生组件渲染和 Android/iOS 原生模块导出信号提取，并在扫描收尾阶段生成 JS 到 native 导出证据的映射矩阵。
- ArkTS/TS/JS 源码中的 `@ohos.*`、`@kit.*` import 与敏感系统能力 API 信号提取，包括 WebView、定位、相机/相册、录音/麦克风、网络请求、文件、推送和支付/IAP；ArkTS WebView/ArkWeb 入口同时进入 WebView/ArkWeb 闭环证据检查，ArkTS `fs`、`photoAccessHelper`、Picker 或文件/媒体入口同时进入存储/文件闭环证据检查，ArkTS `camera`、`getCameraManager`、PhotoViewPicker、ImagePicker 或 `photoAccessHelper` 媒体入口同时进入相机/相册/媒体选择闭环证据检查，ArkTS `audio`、`getAudioManager`、`AudioCapturer` 或 `AVRecorder` 入口同时进入音频/麦克风闭环证据检查，ArkTS `http.createHttp`、`httpRequest.request` 或 NetworkKit 入口同时进入网络请求闭环证据检查，ArkTS `@kit.IAPKit`、`iap.createPurchase(...)` 或 Purchase Kit 入口同时进入 IAP 购买闭环证据检查，ArkTS `geoLocationManager`、`getCurrentLocation`、`getLastLocation` 或 `locationChange` 入口同时进入定位闭环证据检查；这些 ArkTS handoff 行必须保留 `sourceLanguage = "arkts"` 和 `arktsApiUsage`，但不执行 SDK、不执行 WebView、不访问 URL、不发送 HTTP 请求、不扫描 URL、不调用 JavaScript、不读取 cookie/token/order/session、不探测后端、不执行支付、不跑沙盒购买、不打开相机、文件或相册、不读取照片/视频、不请求设备定位、不请求麦克风权限、不录音、不触发权限弹窗。
- ArkTS 定位、相机、相册、录音/麦克风 API 与 HarmonyOS `requestPermissions` 的候选权限映射缺口提取。
- 依赖清单与锁文件覆盖事实提取。
- 隐私材料文件名线索提取。
- 隐私材料内容主题提取。
- 外置 SDK 风险矩阵加载与依赖风险归类。
- 源码关键词扫描。

### `src/rules.js`

规则库和规则执行器。输入扫描事实，输出 findings。

规则必须引用 `data/source-registry.json` 中的来源 ID，并在 public rule 与 finding 中输出解析后的来源摘要。规则层只读取来源注册表和 SDK 风险矩阵这类静态产品数据，不读取用户项目文件系统。

### `src/reporters/*`

把扫描结果和 findings 输出为 JSON、Markdown、SARIF 或 action-plan。Action-plan 只做排序、分组和任务化表达，不改变 finding 的事实、严重级别或 baseline 状态。

### `src/materials.js`

把扫描事实转换成迁移/上架材料模型，包括权限说明、第三方 SDK 清单、依赖可复现性摘要、HarmonyOS 工程结构就绪性、DevEco/Hvigor 构建日志问题、DevEco/Hvigor 构建日志修复交接任务、首个可修失败点和后续可能级联任务排序、前置任务 readiness 依赖、dependency blocker ID 摘要、readiness 状态桶 task ID 摘要、重复日志错误聚合、owner 分派建议、owner workload 汇总、build-log task owner 模板、owner 合并、owner readiness 交接缺口、build-log owner gate 和 owner gap task ID、build-log task evidence 模板、evidence 合并、evidence readiness 交接缺口、build-log evidence gate 和 evidence gap task ID、build-log task readiness 状态板、JSONL/CSV 导出和 repair-readiness gate、商业化检查项、ArkTS IAP/Purchase Kit 闭环复核、WebView/ArkWeb Android/ArkTS 迁移清单与闭环复核、Android/ArkTS 定位迁移清单与闭环复核、Android/ArkTS 相机/相册/媒体选择迁移清单与闭环复核、ArkTS 音频/麦克风迁移清单与闭环复核、ArkTS 网络请求迁移清单与闭环复核、Android/ArkTS 蓝牙/BLE/NFC/扫码设备能力迁移清单与闭环复核、Android 组件迁移清单、Android 深链/App Links 迁移清单、通知/推送迁移清单、Android Provider 数据边界清单、Android/ArkTS 存储/文件迁移清单与闭环复核、Android 闭环验证任务、Android validation task owner 模板、owner 合并、owner readiness 交接缺口、task owner gate 和 owner gap task ID、Android validation task evidence 模板、evidence 合并、evidence readiness 交接缺口、evidence readiness JSONL/CSV 导出、task evidence gate 和 evidence gap task ID、Android validation task readiness 状态板、JSONL/CSV 导出、release-readiness gate 和状态桶 task ID 摘要、React Native JS 方法/事件/组件、JS 到原生映射矩阵、可认领迁移任务、RN migration task JSONL/CSV 本地导出、RN task owner 模板、owner 合并、owner readiness 交接缺口、RN owner gate 和 owner gap task ID、RN task evidence 模板、evidence 合并、evidence readiness 交接缺口、RN evidence gate 和 evidence gap task ID、RN owner+evidence migration readiness 状态板、JSONL/CSV 导出和 readiness gate、RN task owner/evidence/readiness JSONL/CSV 本地导出、DevEco/Hvigor build-log task JSONL/CSV 本地导出、DevEco/Hvigor build-log owner workload JSONL/CSV 本地导出、DevEco/Hvigor build-log owner/evidence/task readiness JSONL/CSV 本地导出、Android validation task JSONL/CSV 本地导出、Android validation task readiness JSONL/CSV 本地导出、materials 本地交付包和原生导出方法迁移清单、ArkTS API 使用清单和隐私主题缺口。该模块只消费 scanner 输出、可选本地 RN task owners JSON、可选本地 RN task evidence JSON、可选本地 build-log task owners JSON、可选本地 build-log task evidence JSON、可选本地 task owners JSON 和可选本地 task evidence JSON，不执行规则判断，不运行 Metro/Gradle/Xcode/DevEco，不检查 evidenceRefs 文件真实存在，不创建外部 ticket，不分配真实账号，不生成或签名构建产物，不写回用户项目。

### CI workflow templates

第一版由 `src/cli.js` 内部函数生成 GitHub Actions 与 Gitee Go YAML。模板只描述如何调用 CLI，不承载扫描规则。模板必须先运行来源证据门禁并保留 `harmonyos-source-coverage.json`，再运行扫描 JSON、action-plan 和 SARIF 输出。后续模板复杂度上升时，应拆出 `src/ciTemplates.js`，但扫描核心仍保持在 `scanner` 与 `rules`。

## 数据流

1. CLI 接收项目路径。
2. Scanner 枚举文件，忽略 `node_modules`、`.git`、构建产物。
   Scanner 同时忽略本工具自生成的 config、baseline、来源覆盖报告、SARIF、RN/Android 任务导出、RN task owners 模板/元数据/readiness 导出、RN task evidence 模板/元数据/readiness 导出、RN task owner+evidence readiness 状态板、DevEco/Hvigor build-log 任务、owner workload、task owners/evidence 和 owner/evidence readiness 导出、Android validation task owners/evidence 文件、materials/portfolio bundle manifest、portfolio owners 模板和 CI workflow，避免工具输出污染后续扫描事实。
3. Parser 从文件中提取依赖、权限、配置、源码关键词和 ArkTS API/import 使用。
   Android 源项目的 Manifest 权限只作为迁移源事实进入 Android 专属规则，不复用鸿蒙 `requestPermissions.usedScene` 元数据规则。
   DevEco/Hvigor 拓扑检查在文件枚举和配置解析后执行，只比较扫描事实和文件清单，不读取规则层。
   DevEco/Hvigor 构建日志摄取只读取已被文件枚举纳入的日志候选文件，不启动 DevEco Studio、不执行 Hvigor、不把日志单行错误解释成完整根因。
   入口文件存在性检查在 module.json5、profile 资源和文件清单解析后执行，只判断本地路径是否存在。
   依赖锁文件覆盖和内容一致性检查在文件枚举、依赖清单解析和锁文件条目提取后执行，只记录清单、锁文件、缺失锁文件和缺失依赖条目事实。
   ArkTS API/import 识别只记录本地静态证据：能力分类、模块名、调用类型、隐私主题、文件和行号；ArkTS WebView/ArkWeb 行保留 `sourceLanguage = "arkts"` 与 `arktsApiUsage` 进入 WebView/ArkWeb handoff，ArkTS 文件/媒体行保留 `sourceLanguage = "arkts"` 与 `arktsApiUsage` 进入存储/文件 handoff 和 validation review，ArkTS camera/photoAccessHelper 媒体选择行保留 `sourceLanguage = "arkts"` 与 `arktsApiUsage` 进入 media picker handoff、`arkts.media_picker_validation_evidence` 和 media_picker validation task，ArkTS audio/getAudioManager 音频行保留 `sourceLanguage = "arkts"` 与 `arktsApiUsage` 进入 audio/microphone handoff、`arkts.audio_microphone_validation_evidence` 和 audio_microphone validation task，ArkTS http.createHttp/httpRequest.request 网络请求行保留 `sourceLanguage = "arkts"` 与 `arktsApiUsage` 进入 network request handoff、`arkts.network_request_validation_evidence` 和 network_request validation task，ArkTS `@kit.IAPKit`/`iap.createPurchase` 行保留 `sourceLanguage = "arkts"` 与 `arktsApiUsage` 进入 IAP handoff、`arkts.iap_validation_evidence` 和 iap validation task，ArkTS 定位行保留 `sourceLanguage = "arkts"` 与 `arktsApiUsage` 进入定位 handoff、`arkts.location_validation_evidence` 和 location validation task，不判断 API 是否废弃、是否存在漏洞或是否为官方推荐版本。
   ArkTS 权限映射缺口在权限解析和 ArkTS API 识别之后执行，只对定位、相机、相册、录音/麦克风这类稳定候选权限做静态一致性检查，不替代官方编译器或运行时权限校验。
4. Rule engine 根据事实命中规则。
5. Reporter 输出报告。
6. Verify 复用同一条 source coverage 与 scan/rules/config/baseline 链路检查团队接入完整性。
7. Materials 复用 scanner 事实生成材料清单，并在渲染阶段导出 RN migration task JSONL/CSV、RN task owner readiness JSONL/CSV、RN task evidence readiness JSONL/CSV、RN task owner+evidence readiness JSONL/CSV、DevEco/Hvigor build-log task v5 JSONL/CSV、DevEco/Hvigor build-log owner workload JSONL/CSV、DevEco/Hvigor build-log owner/evidence readiness JSONL/CSV、DevEco/Hvigor build-log task readiness JSONL/CSV、Android validation task JSONL/CSV、Android validation task readiness JSONL/CSV 或写出本地 handoff bundle，本身不参与 fail-on 或 baseline 判断；RN task owner gate 只检查本地 RN owners JSON 是否补齐真实 owner/team 并输出可脚本消费的 owner gap task IDs；RN task evidence gate 只检查本地 RN evidence JSON 是否补齐 reviewer/evidenceRefs/status/result、并保持 evidenceRefs 在当前项目内，同时输出可脚本消费的 evidence gap task IDs；RN task readiness gate 只把当前 RN task 的 owner/evidence readiness 合并为本地迁移复核条件，并输出可脚本消费的 readiness 状态桶 task IDs；普通 bundle 未提供 RN owners/evidence 文件且未启用 RN fail gate 时只输出 disabled/ok 的 gate 摘要；DevEco/Hvigor build-log task v5 只按已有日志顺序给出 first-failure/blocked-by 交接建议，把重复错误聚合为保留全部证据行的较少任务，并给出本地 owner 分派建议和可选真实 owner/team 元数据；owner workload 只汇总这些本地任务的 owner lane 负载，build-log owner gate 只检查本地 owners JSON 是否补齐真实 owner/team 并输出可脚本消费的 owner gap task IDs，build-log evidence gate 只检查本地 evidence JSON 是否补齐 reviewer/evidenceRefs/status/result 并保持 evidenceRefs 在当前项目内，同时输出可脚本消费的 evidence gap task IDs，build-log task readiness gate 只把同一当前任务的 owner/evidence readiness 与 first-failure 前置依赖合并为本地人工修复复核条件，并输出可脚本消费的 readiness 状态桶 task IDs；Android validation task owner/evidence gates 只检查本地 owners/evidence JSON 的派工与验收元数据并输出可脚本消费的 owner/evidence gap task IDs；Android validation task readiness gate 只把当前 Android 验证任务的 owner/evidence readiness 合并为本地发布前人工复核条件，并输出可脚本消费的 readiness 状态桶 task IDs；它不执行构建、不证明完整根因、不检查证据文件真实存在、不创建真实任务或账号分配。
8. Compare 读取两个已生成 scan JSON 报告，用 fingerprint 做离线差异分析，不重新进入 scanner/rules。
9. History 读取报告目录，按时间生成连续 compare transition，不重新进入 scanner/rules。
10. Portfolio 读取多个 history JSON 文件，按需生成 owners 模板，或读取可选 owners JSON 聚合项目排序、owner 覆盖、placeholder/stale owner 映射、owner workload、ownerReadinessItems 交接缺口、owner readiness 门禁和最新回归门禁，不重新进入 scanner/rules/compare；owner-workload 与 owner-readiness 导出只在渲染阶段生成本地表格；`--bundle-out` 只在渲染阶段把这些本地输出写成一个交付目录。

## 设计边界

- Scanner 不做风险判断。
- Rules 不读用户项目文件系统；只可读取随包发布的静态规则数据。
- Reporter 不改变结果。
- Compare 不读用户项目文件系统，不调用 scanner/rules，只比较报告 findings。
- History 不读用户项目文件系统，不调用 scanner/rules，只读取报告目录中的 scan JSON。
- Portfolio 不读用户项目文件系统，不调用 scanner/rules，只读取目录中的 history JSON 和可选 owners JSON。
- CLI 不直接解析业务文件；verify 只解析本工具生成的 config、baseline 和 CI workflow。

这种边界让规则可以被测试，扫描可以被替换，输出可以扩展。
