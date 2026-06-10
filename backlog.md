# Backlog

## P0

- 增加 CLI 顶层 help/version 自描述，并让版本来自 package.json。（进行中：顶层 flags + version --json）
- 增加安装包机器可读 manifest。（已落地：输出命令面、包边界、发布门禁和来源证据门禁）
- 增加产品状态自审计命令，说明哪些能力已交付、哪些只是部分支持、哪些仍在计划中。（已落地：`roadmap` 消费 `data/product-roadmap.json`，输出 releaseReadiness、capabilities、knownLimits、nextMilestones）
- 增加自动项目画像命令，避免用户手填项目画像。（已落地：`profile <projectPath>` 输出 stacks、surfaces、evidence、riskSnapshot、nextCommands，并接入 manifest/help/release smoke）
- 增加 CLI 管道输出健壮性，避免 CI/脚本消费者提前关闭 stdout 时泄漏 EPIPE/Node.js 栈。（已落地：0.47.0 输出错误处理、CLI 回归测试和安装后 release smoke）
- 增加发布元数据漂移检查，防止 package version、CHANGELOG 和 SDD 文档在交接包中不一致。（已落地：0.48.0 doctor 健康检查和安装后 release smoke 摘要）
- 增加包文件边界与发布门禁声明自检，防止 package.files 或 release gates 漂移。（已落地：0.49.0 doctor 健康检查和安装后 release smoke 摘要）
- 增加一键发布总门禁脚本，避免交接时漏跑语法、测试、来源、pack 和安装后烟测。（已落地：0.50.0 `npm run release:check`）
- 增加离线扫描报告对比命令，支撑团队迁移复盘和 CI 交接。（已落地：`compare <baseReport.json> <currentReport.json>` 输出 new/existing/resolved、Markdown 和 fail-on 门禁）
- 增加本地历史索引命令，支撑多次 scan 报告趋势复盘。（已落地：`history <reportsDir>` 输出报告序列、连续 transition、Markdown 和最新回归 fail-on 门禁）
- 增加多项目历史聚合命令，支撑负责人横向排序多个迁移项目。（进行中：`portfolio <historiesDir>` 消费多个 history JSON，输出项目排行、最新回归、重复新增规则、本地负责人映射和 CSV/JSONL 项目级导出）
- 增加 portfolio owner 负载摘要，支撑团队负责人按 owner/未分配项目做本地排期。（已落地：0.51.0 `ownerWorkload[]` JSON 与 Markdown 摘要）
- 增加 portfolio owners 模板生成，避免负责人手写 history 文件 ID 映射。（已落地：0.52.0 `portfolio --owners-template --out portfolio-owners.json`）
- 补齐 portfolio owners 模板生成产物边界，避免 README/烟测常用的 `portfolio-owners-template.json` 反向污染扫描和发布根目录检查。（已落地：0.53.0）
- 增加 portfolio owners stale 映射审计，避免负责人文件中已删除/改名项目 ID 被静默忽略。（已落地：0.54.0）
- 增加 portfolio owners placeholder 审计，避免 `TODO_OWNER` 模板被误算为真实负责人覆盖率。（已落地：0.55.0）
- 加固 portfolio owners 元数据 schema/historiesDir 绑定，避免其他 histories 目录的负责人映射被错套到当前组合项目交接报告。（已落地：0.83.0 `portfolio-owners.v1` / current historiesDir）
- 加固 portfolio owners 字符串解析和 owner/team readiness，阻止缺 team、空白 owner/team 或带空白的半成品负责人映射误过本地交接门禁。（已落地：0.84.0）
- 加固 portfolio owners projectId key 解析，阻止带空白的真实项目 ID 被误算 stale，并拒绝空白或 trim 后重复的 projectId 映射。（已落地：0.85.0）
- 增加 portfolio owner readiness 门禁，允许本地交接在缺 owner、未分配、placeholder 或 stale 映射时失败。（已落地：0.56.0）
- 增加 portfolio owner readiness 交接缺口清单，把缺 owner 文件、未分配、placeholder 和 stale 映射转成可派工的本地 action items。（已落地：0.57.0 `ownerReadinessItems[]`）
- 增加 portfolio owner readiness 缺口级 JSONL/CSV 导出，保证 stale 映射也能进入本地派工表。（已落地：0.58.0 `--format owner-readiness-jsonl|owner-readiness-csv`）
- 增加 portfolio owner readiness 稳定交接 ID，支持本地表格/脚本重复导入时去重。（已落地：0.59.0 `handoffId` / `ownerReadinessId`）
- 增加 portfolio 本地交付包导出，减少负责人手工拼接 Markdown、JSON、CSV 和 owner readiness 任务表的命令摩擦。（已落地：0.60.0 `--bundle-out <dir>` / `portfolio-bundle-manifest.json`）
- 增加 portfolio owner workload JSONL/CSV 导出，把 owner/未分配负载桶变成可被本地脚本和表格直接消费的排期视图，并纳入本地交付包。（已落地：0.61.0 `--format owner-workload-jsonl|owner-workload-csv`）
- 增加单项目 materials 本地交付包，减少迁移负责人手工拼接 materials JSON/Markdown 和 RN task 表格的摩擦。（已落地：0.69.0 `materials --bundle-out <dir>` / `materials-bundle-manifest.json`）
- 加固 portfolio/materials 本地交付包目录清洁合同，默认拒绝覆盖既有 bundle，`--force` 只覆盖已知 bundle 文件，脏目录仍失败且不删除无关内容。（已落地：0.86.0 `portfolio --bundle-out` / `materials --bundle-out`）
- 增加 DevEco/Hvigor 构建日志修复交接任务，把本地日志中的 task/module/resource/signing/dependency/toolchain/compile/artifact 失败信号转成 `devecoBuildLogTasks[]`、JSONL/CSV 导出和 materials bundle 文件。（已落地：0.105.0 `materials --format deveco-build-log-tasks-jsonl|deveco-build-log-tasks-csv`）
- 增加 DevEco/Hvigor 构建日志 first-failure 分诊顺序，把 `BUILD FAILED` 摘要、首个可修失败点和后续可能级联任务区分开，并在 `deveco-build-log-task.v2` JSONL/CSV 中输出 `triageOrder`、`isFirstFailure`、`blockedByTaskId`、`triageLane` 和 `triageReason`。（已落地：0.106.0）
- 增加 DevEco/Hvigor 构建日志重复错误聚合，把同文件、同错误类型、同规范化摘录的重复日志行压缩成一个可派工任务，并在 `deveco-build-log-task.v3` JSONL/CSV 中输出 `sourceIssueCount`、`duplicateIssueCount`、`relatedEvidenceRefs` 和 `dedupeReason`。（已落地：0.107.0）
- 增加 DevEco/Hvigor 构建日志 owner 分派建议，在 `deveco-build-log-task.v4` JSONL/CSV 中输出 `ownerLane`、`primaryOwnerRole`、`supportingOwnerRoles`、`ownerHandoffReason` 和 `ownerNextAction`，方便按主责角色交接而不创建外部工单。（已落地：0.108.0）
- 增加 DevEco/Hvigor 构建日志 owner workload JSONL/CSV 导出，把已有 build-log 修复任务按 owner lane 和 primary owner role 聚合为本地排期视图，并纳入 materials bundle 和 release smoke。（已落地：0.109.0 `materials --format deveco-build-log-owner-workload-jsonl|deveco-build-log-owner-workload-csv`）
- 增加 DevEco/Hvigor 构建日志 task owner 模板、真实 owner/team 合并、owner readiness JSONL/CSV 和 gate，把 build-log 修复任务从建议角色推进到可阻断的本地派工门禁。（已落地：0.110.0 `materials --build-log-task-owners-template` / `--build-log-task-owners` / `--fail-on-build-log-task-owner-gaps`）
- 增加 DevEco/Hvigor 构建日志 task evidence 模板、修复证据合并、evidence readiness JSONL/CSV 和 gate，把 build-log 修复任务从真实 owner 派工推进到本地修复证据闭环门禁。（已落地：0.111.0 `materials --build-log-task-evidence-template` / `--build-log-task-evidence` / `--fail-on-build-log-task-evidence-gaps` / `--format deveco-build-log-task-evidence-readiness-jsonl|deveco-build-log-task-evidence-readiness-csv`）
- 增加 DevEco/Hvigor 构建日志 task readiness 状态板和 repair-readiness gate，把 build-log 修复任务的 owner/evidence 两条本地元数据合同合并为一行一个当前任务的人工修复复核门禁。（已落地：0.112.0 `materials --format deveco-build-log-task-readiness-jsonl|deveco-build-log-task-readiness-csv` / `--fail-on-build-log-task-readiness-gaps`）
- 增加 DevEco/Hvigor 构建日志 task readiness 的 first-failure 分诊依赖门禁，当前置 `blockedByTaskId` 任务未 ready 时，下游 owner/evidence 已就绪任务仍进入 `triage_dependency_gap`，避免级联任务被提前复核。（已落地：0.113.0 `triageDependencyGapTaskCount` / `blocked_by_unready_task:<taskId>`）
- 增加 DevEco/Hvigor 构建日志 task readiness gate 的 blocker ID 输出，让 CI 和本地交接脚本直接拿到受阻下游任务和唯一前置 blocker，不必二次解析 JSONL 状态板。（已落地：0.114.0 `triageDependencyGapTaskIds[]` / `triageDependencyBlockerTaskIds[]`）
- 增加 DevEco/Hvigor 构建日志 task readiness gate 的状态桶 ID 输出，让 CI 和本地交接脚本直接拿到 ready、blocked、owner gap、evidence gap 和 owner+evidence gap 的当前任务列表，不必二次解析 JSONL 状态板。（已落地：0.115.0 `readyTaskIds[]` / `blockedTaskIds[]` / `ownerGapTaskIds[]` / `evidenceGapTaskIds[]` / `ownerAndEvidenceGapTaskIds[]`）
- 增加 Android validation task readiness gate 的状态桶 ID 输出，让 CI 和本地交接脚本直接拿到 ready、blocked、owner gap、evidence gap 和 owner+evidence gap 的当前 Android 验证任务列表，不必二次解析 JSONL 状态板。（已落地：0.116.0 `readyTaskIds[]` / `blockedTaskIds[]` / `ownerGapTaskIds[]` / `evidenceGapTaskIds[]` / `ownerAndEvidenceGapTaskIds[]`）
- 增加 Android validation 与 DevEco/Hvigor build-log task owner/evidence gates 的缺口 task ID 输出，让 CI 和交接脚本直接拿到 unassigned、placeholder、stale、open、missing evidence 和 blocked 的具体任务列表，不必二次解析 owner/evidence readiness JSONL。（已落地：0.117.0 `unassignedTaskIds[]` / `placeholderTaskIds[]` / `staleTaskIds[]` / `openTaskIds[]` / `missingTaskEvidenceIds[]` / `blockedTaskIds[]`）
- 增加 Android 地图 SDK/MapView 迁移与闭环证据切片，覆盖 Google Maps SDK、MapView、Marker/Overlay、Camera/Viewport、地图加载兜底、弱网/离线和目标真机地图矩阵，并把地图缺口纳入第 14 条 Android validation task。（已落地：0.87.0）
- 扩展 Android SDK 风险矩阵到统计/埋点、崩溃诊断和广告变现，覆盖 Firebase Analytics、Firebase Crashlytics、Google Mobile Ads / AdMob、广告标识和第三方 SDK 披露主题。（已落地：0.88.0）
- 增加 SDK 运营/诊断/广告交接清单，把统计/埋点、崩溃诊断和广告 SDK 库存转成负责人、检查项、验收口径和本地边界。（已落地：0.89.0）
- 增加 SDK 本地源码运行时信号，把 Firebase Analytics、Firebase Crashlytics 和 Google Mobile Ads / AdMob 的关键 API 使用证据挂接到 scan、materials 和 SDK 交接清单。（已落地：0.90.0）
- 增加 SDK 运行时闭环审查，把 analytics/crash/ads 的本地运行时信号转成 ready/issue 计数，并在缺采集开关、上传开关或广告请求配置时生成 `sdk_runtime` Android validation task。（已落地：0.91.0）
- 增加 SDK 隐私/用户控制运行时信号，把 Firebase Analytics `setConsent`、Firebase Crashlytics 未发送报告控制和 Google Mobile Ads 广告隐私配置接入 scan/materials/SDK 交接清单。（已落地：0.92.0）
- 收紧广告 SDK 请求配置闭环，只有 `MobileAds.setRequestConfiguration(...)` 已应用调用才算 `ads_request_configuration`，Builder 隐私配置继续作为单独 `ads_privacy_control` 证据。（已落地：0.93.0）
- 增加 Android validation task owner 模板、owner 合并和 task owner gate，把 Android 闭环验证任务从可导出清单推进到可分派团队行动项。（已落地：0.71.0 `materials --task-owners-template` / `--task-owners` / `--fail-on-task-owner-gaps`）
- 增加 Android validation task evidence 模板、evidence 合并和 task evidence gate，把 Android 闭环验证任务从可分派行动项推进到本地验收证据闭环。（已落地：0.72.0 `materials --task-evidence-template` / `--task-evidence` / `--fail-on-task-evidence-gaps`）
- 增加 Android validation task evidence readiness JSONL/CSV 缺口表，把 blocked/missing/placeholder/stale 验收证据缺口变成可导入表格和脚本的本地交接行。（已落地：0.73.0 `materials --format android-validation-task-evidence-readiness-jsonl|android-validation-task-evidence-readiness-csv`）
- 增加 Android validation task owner readiness JSONL/CSV 缺口表，把 unassigned/placeholder/stale 负责人缺口变成可导入表格和脚本的本地交接行。（已落地：0.74.0 `materials --format android-validation-task-owner-readiness-jsonl|android-validation-task-owner-readiness-csv`）
- 增加 Android validation task readiness JSONL/CSV 状态板，把 owner/evidence 是否就绪、阻塞原因和下一步动作合到一行一个当前任务的本地复核视图。（已落地：0.75.0 `materials --format android-validation-task-readiness-jsonl|android-validation-task-readiness-csv`）
- 增加 Android validation task readiness 发布前本地门禁，把状态板中的未就绪任务变成退出码 2，支撑 CI 或发布前人工复核。（已落地：0.76.0 `materials --fail-on-task-readiness-gaps`）
- 加固 Android validation task owner/team readiness，并把单项目 materials bundle manifest 的 Android validation owner/evidence/readiness 门禁做成结构化机器可读摘要。（已落地：0.77.0 `materials-bundle.v1` `gates.*`）
- 加固 Android validation task 本地 owner/evidence 元数据解析，trim 字符串并阻止空白 owner/team/reviewer 误过本地门禁。（已落地：0.78.0 `materials --task-owners` / `--task-evidence`）
- 加固 Android validation task 本地 owner/evidence 元数据 schema 合同，缺失或错误 `schemaVersion` 时先返回稳定 `invalid_config`，不进入 owner/evidence/readiness 门禁计算。（已落地：0.79.0 `android-validation-task-owners.v1` / `android-validation-task-evidence.v1`）
- 加固 Android validation task 本地 owner/evidence 元数据 taskId key 合同，trim `tasks` key、拒绝空白 taskId 和 trim 后重复 taskId，避免表格粘贴空格造成误判 stale 或无意义缺口。（已落地：0.80.0）
- 加固 Android validation task 本地 owner/evidence 元数据 projectPath 绑定，拒绝缺失、空白、非字符串或错项目路径，避免 A 项目的 owners/evidence 文件被套到 B 项目参与本地门禁。（已落地：0.81.0）
- 加固 Android validation task 本地 evidenceRefs 引用边界，拒绝 URL、绝对路径和越出当前项目的相对路径，避免远程或错项目证据引用伪装成本地验收闭环。（已落地：0.82.0）
- 增加 Android 账号登录/OAuth 迁移切片，覆盖账号 SDK、OAuth 回跳、token/session、退出/撤销授权、隐私披露和真机登录验收。（进行中：0.9.0 SDD + CLI 规则切片；0.35.0 增加账号登录闭环本地证据缺口检查）
- 加固账号登录/OAuth 能力识别负例，阻止 `build-profile.json5` 的 `signingConfig` / `signingConfigs` 构建签名字段被误判为 `账号登录` 或 `identity.account_auth_*`，同时保留 Android Google Sign-In / Credential Manager 和 ArkTS AccountKit 真阳性。（已落地：0.120.0 CLI 回归测试 + 安装后 release smoke）
- 增加 Android 分享/系统 Intent 迁移切片，覆盖 ACTION_SEND、Sharesheet、EXTRA_STREAM、FileProvider、URI 授权和分享接收入口。（进行中：0.10.0 SDD + CLI 规则切片；0.45.0 增加分享/系统 Intent 闭环本地证据缺口检查）
- 增加 Android 通知/推送韧性闭环证据切片，覆盖通知权限关闭降级、token 生命周期绑定/解绑、重复消息幂等、离线/弱网重试、点击 payload 校验和目标真机通知/推送矩阵。（已落地：0.46.0 SDD + CLI 规则切片）
- 增加 Android WebView/JSBridge/文件上传下载迁移切片，覆盖 WebView、JavaScript enablement、JSBridge、导航、文件上传、下载、DOM storage、mixed content、third-party cookies 和 file access 设置。（进行中：0.12.0 SDD + CLI 规则切片；0.37.0 增加 WebView 迁移闭环本地证据缺口检查）
- 增加 Android 深链/App Links 回调闭环证据切片，覆盖 Intent URI 接收、参数解析、路由分发、scheme/host allowlist、OAuth/支付 callback、错误回退和域名验证记录。（进行中：0.38.0 SDD + CLI 规则切片）
- 增加 Android 存储/文件读写闭环证据切片，覆盖 Content URI 读写流、应用私有目录、MediaStore scoped 写入、URI 权限生命周期、Provider 授权处理、MIME/大小校验和导入导出错误恢复。（已落地：0.39.0 SDD + CLI 规则切片）
- 增加 Android 相机/相册/媒体选择闭环证据切片，覆盖 ActivityResult 回调、拍摄输出 URI、CameraX 生命周期、媒体 URI 处理、EXIF 隐私、MIME/大小校验和取消/错误恢复。（已落地：0.40.0 SDD + CLI 规则切片）
- 增加 Android 蓝牙/BLE/NFC/扫码设备能力闭环证据切片，覆盖权限拒绝、蓝牙关闭/无硬件降级、BLE scan callback 失败处理、GATT 生命周期、NFC Tag 错误恢复、扫码成功/失败/取消和外设矩阵。（已落地：0.41.0 SDD + CLI 规则切片）
- 增加 Android 生物认证/Keystore/加密存储闭环证据切片，覆盖认证回调、认证器能力降级、密钥生命周期、密钥失效恢复、安全存储生命周期、加密测试向量和真机安全矩阵。（已落地：0.42.0 SDD + CLI 规则切片）
- 增加 Android 定位闭环证据切片，覆盖权限拒绝、粗略/精确降级、provider/GMS 降级、定位结果/错误回调、停止订阅、地理围栏事件/错误处理、频率耗电治理和真机定位矩阵。（已落地：0.43.0 SDD + CLI 规则切片）
- 增加 Android 后台任务调度闭环证据切片，覆盖 Worker 结果/重试/退避、唯一任务幂等、约束降级、精确闹钟拒绝降级、PendingIntent 取消/更新、开机/升级重排队、前台服务通知生命周期、电池/Doze 治理和目标真机后台任务矩阵。（已落地：0.44.0 SDD + CLI 规则切片）
- 增加 Android 定位迁移切片，覆盖定位权限、Fused Location、连续定位、前台服务、后台定位、地理围栏、高精度定位和无 GMS 设备替代。（进行中：0.13.0 SDD + CLI 规则切片）
- 增加 Android 相机/相册/媒体选择迁移切片，覆盖 Camera/READ_MEDIA 权限、Photo Picker、ActivityResult、系统相机 Intent、CameraX、MediaStore、EXIF 和媒体依赖。（已落地：0.14.0 SDD + CLI 规则切片）
- 增加 Android 后台任务调度迁移切片，覆盖 WorkManager、AlarmManager、JobScheduler、前台服务、开机重建、精确闹钟和省电策略。（已落地：0.15.0 SDD + CLI 规则切片）
- 增加 Android 蓝牙/BLE/NFC/扫码设备能力迁移切片，覆盖附近设备权限、硬件 feature、BLE 扫描/GATT、经典蓝牙、NFC Tag、ML Kit/ZXing 扫码和外设真机验证。（已落地：0.16.0 SDD + CLI 规则切片）
- 增加 Android 生物认证/Keystore/加密存储迁移切片，覆盖 BiometricPrompt、AndroidKeyStore、KeyGenParameterSpec、EncryptedSharedPreferences、Tink、密钥失效和算法兼容。（已落地：0.17.0 SDD + CLI 规则切片）
- 增加 JSON5 解析器，减少对正则提取的依赖。（进行中：0.11.0 加固 JSON5-like 注释、单引号、尾逗号、裸 key 和字符串保真解析）
- 增加 `module.json5` 权限 usedScene 解析。（已落地：0.18.0 校验 usedScene.abilities 与 module.abilities[*].name 一致性；0.19.0 校验 usedScene.when 仅允许 inuse/always）
- 增加 `oh-package.json5` 依赖版本风险矩阵。（进行中：先做版本声明可复现性）
- 增加依赖锁文件覆盖检查。（已落地：锁文件存在性、清单覆盖、materials 摘要和真实反馈来源）
- 增加依赖锁文件内容一致性检查。（已落地：直接依赖名覆盖、materials 摘要和真实反馈来源）
- 增加 React Native 原生模块与桥接信号识别。（进行中：已覆盖 NativeModules/TurboModule/原生组件、JS 方法调用、事件订阅、组件渲染、Android/iOS 导出方法清单、JS 到原生映射缺口、可认领迁移任务、RN migration task JSONL/CSV 本地导出、RN task owner/evidence 模板/门禁/readiness JSONL/CSV、本地 owner/evidence/readiness gap task ID 摘要和单项目 materials 交付包）
- 增加 React Native migration task owner 模板、真实 owner/team 合并、owner readiness JSONL/CSV 和 gate，把 RN 桥接迁移任务从导出清单推进到可阻断的本地派工门禁。（已落地：0.118.0 `materials --react-native-task-owners-template` / `--react-native-task-owners` / `--fail-on-react-native-task-owner-gaps`）
- 增加 React Native migration task evidence 模板、真实 reviewer/evidenceRefs 合并、evidence readiness JSONL/CSV、owner+evidence readiness JSONL/CSV 和 gate，把 RN 桥接迁移任务从“已分派”推进到可阻断的本地迁移复核门禁。（已落地：0.119.0 `materials --react-native-task-evidence-template` / `--react-native-task-evidence` / `--fail-on-react-native-task-evidence-gaps` / `--fail-on-react-native-task-readiness-gaps`）
- 增加 Flutter Platform Channel 迁移任务导出，把 `pubspec.yaml` 插件依赖、Dart MethodChannel/EventChannel/BasicMessageChannel/PlatformView 和根目录/嵌套 `ohos/` ArkTS/ETS 实现证据转成 `flutterMigration.migrationTasks[]`、JSONL/CSV 本地交接表和 materials bundle 文件。（已落地：0.121.0 `flutter.platform_channel_inventory` / `materials --format flutter-migration-tasks-jsonl|flutter-migration-tasks-csv`）
- 增加 Flutter migration task owner 模板、真实 owner/team 合并、owner readiness JSONL/CSV 和 gate，把 Flutter 插件/通道迁移任务从导出清单推进到可阻断的本地派工门禁。（已落地：0.121.0 `materials --flutter-task-owners-template` / `--flutter-task-owners` / `--fail-on-flutter-task-owner-gaps` / `--format flutter-task-owner-readiness-jsonl|flutter-task-owner-readiness-csv`）
- 增加 Flutter migration task evidence 模板、真实 reviewer/evidenceRefs 合并、evidence readiness JSONL/CSV 和 gate，把 Flutter 插件/通道迁移任务从派工门禁推进到可阻断的本地证据闭环门禁。（已落地：0.121.0 `materials --flutter-task-evidence-template` / `--flutter-task-evidence` / `--fail-on-flutter-task-evidence-gaps` / `--format flutter-task-evidence-readiness-jsonl|flutter-task-evidence-readiness-csv`）
- 增加 Flutter migration task owner+evidence readiness JSONL/CSV 和 gate，把 Flutter 插件/通道迁移任务从两条独立门禁推进到可阻断的本地迁移复核门禁。（已落地：0.121.0 `materials --format flutter-task-readiness-jsonl|flutter-task-readiness-csv` / `--fail-on-flutter-task-readiness-gaps` / `gates.flutterTaskReadiness`）
- 增加 Flutter channel contract 矩阵导出，把 Dart channel / PlatformView 用法和 OHOS ArkTS/ETS 实现证据对齐成 `flutterMigration.channelContracts[]`、JSONL/CSV 本地合同表、bundle 文件和 smoke 摘要。（已落地：0.121.0 `materials --format flutter-channel-contracts-jsonl|flutter-channel-contracts-csv`）
- 增加 Flutter OHOS 插件注册语义和目标设备复核证据切片，把 `registerWith`、registrar messenger、handler/PlatformView factory 和本地 target-device matrix 证据挂入 channel contract 与 migration task 行。（已落地：0.122.0 `registrationReady` / `targetDeviceEvidenceReady` / installed smoke）
- 增加 Flutter plugin API surface 映射，把 Dart `invokeMethod`/`receiveBroadcastStream`/`send` 与 OHOS handler/result 信号对齐成 channel contract 和 migration task 的 API 面状态、缺失方法、JSONL/CSV 字段和 bundle 计数。（已落地：0.123.0 `apiSurfaceReady` / `api_surface_matched` / `missing_ohos_api_surface` / installed smoke）
- 增加 Flutter API surface 权限/隐私复核提示，把 channel/viewType/API 名称映射成能力 hint、隐私主题 hint、复核动作和 bundle/smoke 计数，提醒人工补权限、隐私材料、第三方 SDK 或商业化证据，但不伪装成已合规。（已落地：0.124.0 `apiSurfaceReviewState` / `apiSurfaceCapabilityHints` / `apiSurfacePrivacyTopicHints` / installed smoke）
- 增加 Flutter API surface 权限/隐私复核闭环 metadata，把 review hints 推进到 `flutter-api-surface-review.v1` 本地模板、`--flutter-api-surface-review` 合并、`--fail-on-flutter-api-surface-review-gaps` 门禁、review readiness JSONL/CSV 和 bundle gate 摘要；只证明本地人工复核关闭，不证明权限声明、隐私合规、运行时验证、签名或上架成功。（已落地：0.125.0）
- 增加 ArkTS API/import 敏感能力识别。（进行中：先做 WebView、定位、相机/相册、录音/麦克风、网络请求、文件、推送、支付/IAP、蓝牙/BLE/NFC/扫码清单；0.94.0 增加 ArkTS 账号登录 API 到账号登录/OAuth materials 交接清单；0.95.0 增加 ArkTS AccountKit 账号闭环证据缺口、`sourceLanguage = "arkts"` issue 和账号 `validationReview` 交接；0.96.0 增加 ArkTS notificationManager 通知/推送闭环证据缺口、ArkTS 专属 finding 和通知/推送 validation task；0.97.0 增加 ArkTS WebView/ArkWeb 闭环证据缺口、ArkTS 专属 finding 和 WebView validation task；0.98.0 增加 ArkTS fs/photoAccessHelper 文件/媒体闭环证据缺口、ArkTS 专属 finding 和 storage_file validation task；0.99.0 增加 ArkTS geoLocationManager 定位闭环证据缺口、ArkTS 专属 finding 和 location validation task，且 ArkTS-only 定位样例不误触发 Android 定位迁移/validation 规则；0.100.0 增加 ArkTS camera/photoAccessHelper 相机/相册/媒体选择闭环证据缺口、ArkTS 专属 finding 和 media_picker validation task，且 ArkTS-only 媒体样例不误触发 Android media migration/validation 规则；0.101.0 增加 ArkTS audio/getAudioManager 音频/麦克风闭环证据缺口、ArkTS 专属 finding 和 audio_microphone validation task；0.102.0 增加 ArkTS http.createHttp/httpRequest.request 网络请求闭环证据缺口、ArkTS 专属 finding 和 network_request validation task；0.103.0 增加 ArkTS @kit.IAPKit/iap.createPurchase IAP/Purchase Kit 闭环证据缺口、ArkTS 专属 finding 和 iap validation task，且 ArkTS-only IAP 样例不误触发 Android BillingClient validation 规则；0.104.0 增加 ArkTS @ohos.bluetooth/@ohos.nfc/@kit.ScanKit 蓝牙/BLE/NFC/扫码设备能力闭环证据缺口、ArkTS 专属 finding 和 device_capability validation task，且 ArkTS-only 设备能力样例不误触发 Android device capability 规则）
- 增加 ArkTS API 与权限声明候选映射缺口识别。（进行中：已做定位、相机、相册、录音/麦克风；0.126.0 增加网络/http 到 `ohos.permission.INTERNET` 的候选权限缺口和安装后 release smoke；0.127.0 增加 `arkts-permission-gaps-jsonl|arkts-permission-gaps-csv` 本地交接导出与 installed release smoke；0.128.0 增加 `arkts-permission-gap-owners.v1` 本地 owner 元数据、owner readiness JSONL/CSV 和 `--fail-on-arkts-permission-gap-owner-gaps` 门禁；0.129.0 增加 `arkts-permission-gap-evidence.v1` 本地关闭证据元数据、evidence readiness JSONL/CSV 和 `--fail-on-arkts-permission-gap-evidence-gaps` 门禁）
- 增加规则解释审计材料输出。（已落地：`explain --json` + `explain --format markdown --out`，复用规则来源与 remediation）
- 增加来源证据覆盖报告。（已落地：`sources coverage` 展示真实反馈来源、规则证据缺口和下一步调研任务）
- 将来源证据门禁接入团队接入链路。（已落地：`init --ci` 生成来源覆盖门禁，`verify` 输出 `sources.coverage_gate`）
- 补规则真实反馈与官方边界来源。（已落地：当前规则集已清空 P0/P1/P2 来源调研任务）
- 增加发布烟测自动化。（已落地：`npm run --silent release:smoke -- --json` 在临时 consumer 中安装 tarball 并运行已安装 CLI）
- 增加 HarmonyOS 入口 Ability 和页面文件存在性检查。（已落地：scan 规则 + materials 工程结构就绪性）
- 增加配置缺失类规则，例如缺 `AppScope/app.json5`、缺签名配置、缺隐私材料线索。
- 支持 SARIF 输出，方便接入 CI。

## P1

- 支持扫描 Gradle/Android Manifest。（进行中：已覆盖 Manifest 权限、组件入口、深链/App Links、Android WebView/JSBridge/文件上传下载、Android WebView 迁移闭环证据缺口、Android 定位运行时链路、Android 相机/相册/媒体选择链路、Android 相机/相册/媒体选择闭环证据缺口、Android 后台任务调度链路、Android 后台任务调度闭环证据缺口、Android 蓝牙/BLE/NFC/扫码设备能力链路、Android 蓝牙/BLE/NFC/扫码设备能力闭环证据缺口、Android 生物认证/Keystore/加密存储链路、Android 生物认证/Keystore/加密存储闭环证据缺口、Service/Receiver/Provider 后台回调风险、通知/推送迁移信号、通知/推送韧性闭环证据缺口、Provider 数据边界、存储/文件迁移信号、存储/文件读写闭环证据缺口与 Gradle 依赖；继续补 SDK 专项规则）
- 支持扫描 DevEco Studio 工程结构异常。（已落地：scan 规则 + materials 工程结构就绪性）
- 支持读取 DevEco/Hvigor 构建日志。（进行中：从已有日志中提取 build failed、资源、签名、依赖、SDK/工具链、ArkTS/TypeScript/JavaScript 编译语法失败和 HAP/HAR/HSP 产物打包失败信号，并把任务、分诊、重复聚合、owner 分派和 owner workload 作为本地交接表导出）
- 增加权限说明模板。（进行中：`materials` 命令统一输出）
- 增加第三方 SDK 清单模板。（进行中：`materials` 命令统一输出；0.20.0 增加隐私材料中的 SDK 具名披露缺口检查；0.21.0 增加已具名 SDK 的用途/数据主题缺口检查；0.22.0 增加 SDK 项与主题的局部绑定检查；0.23.0 增加 Markdown/HTML SDK 表格行结构化证据；0.24.0 增加 SDK 表格关键列缺口检查；0.25.0 增加 SDK 表格关键单元格缺口检查；0.26.0 增加 SDK 表格重复冲突检查；0.27.0 增加 SDK 表格与工程依赖互证检查；0.28.0 增加 SDK 表格主题与工程证据互证检查；0.29.0 增加 SDK 表格一行命中多依赖的绑定歧义检查；0.30.0 增加 SDK 表格非空但不可审查占位单元格检查；0.31.0 增加 SDK 表格多行疑似复制粘贴检查；0.32.0 增加 SDK 表格供应商列与工程依赖互证检查；0.33.0 增加同一 SDK 表格重复行检查）
- 增加 IAP 接入检查清单。（进行中：`materials` 命令统一输出；0.34.0 增加 Android BillingClient 购买闭环本地证据缺口检查；0.103.0 增加 ArkTS IAP/Purchase Kit 购买闭环本地证据缺口检查和 materials 交接任务；继续补商业化依赖专项识别）

## P2

- 做成 DevEco Studio 插件。
- 做成 CI 检查器。
- 做团队协作版，支持多个项目报告历史。（进行中：已落地本地 report compare、history index、portfolio 聚合、owner 元数据、owner workload 排期导出、owner readiness 交接缺口、缺口级导出、CSV/JSONL 项目级导出和本地交付包；团队看板仍未上线）
- Web/API/SaaS 展示层。

## 不做

- 不做绕审核功能。
- 不做灰区兼容功能。
- 不做泛资讯内容站。
- 不做要求用户手填画像的主流程。
