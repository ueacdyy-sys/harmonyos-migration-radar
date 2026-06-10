const SOURCE_REGISTRY = require("../data/source-registry.json");

const SOURCE_BY_ID = new Map(SOURCE_REGISTRY.map((source) => [source.id, source]));
const EVIDENCE_STRENGTH_RANK = {
  heuristic: 1,
  field_report: 2,
  implementation: 3,
  normative: 4
};
const SOURCE_TYPES = new Set(["official", "repository", "community", "internal"]);
const SOURCE_SCOPES = new Set(["migration", "submission", "testing", "commercial", "ci"]);
const PRODUCT_REFS = new Set(["ci.github_workflow", "ci.gitee_workflow", "research.source_index"]);

const RULES = [
  {
    id: "project.harmony_structure",
    title: "识别到鸿蒙工程结构",
    severity: "low",
    area: "migration",
    sourceRefs: ["official.harmonyos_sdk", "repository.harmonyos_samples", "repository.openharmony_docs_app_icon_issue"],
    when: (scan) => scan.stacks.includes("HarmonyOS"),
    evidenceKinds: ["stack.harmonyos", "file.detected"],
    reason: "项目包含鸿蒙工程配置，需要按鸿蒙模块、权限、构建和上架流程审查。",
    recommendation: "优先检查 module.json5、AppScope/app.json5、build-profile.json5 和 oh-package.json5 是否完整。",
    impact: { migration: true, submission: true, deviceTesting: false }
  },
  {
    id: "stack.flutter",
    title: "Flutter 迁移需要插件替代矩阵",
    severity: "high",
    area: "migration",
    sourceRefs: ["repository.flutter_packages", "repository.flutter_flutter", "official.harmonyos_sdk"],
    when: (scan) => scan.stacks.includes("Flutter"),
    evidenceKinds: ["stack.flutter", "dependency.detected"],
    reason: "Flutter 鸿蒙迁移的主要风险通常来自插件替代、WebView、构建配置和真机行为差异。",
    recommendation: "列出 pubspec.yaml 依赖，逐项标注可用、需替代、无替代和未知，并先验证 WebView/支付/推送插件。",
    impact: { migration: true, submission: false, deviceTesting: true }
  },
  {
    id: "flutter.platform_channel_inventory",
    title: "Flutter 插件和 Platform Channel 需要迁移任务清单",
    severity: "high",
    area: "migration",
    sourceRefs: ["official.harmonyos_sdk", "repository.flutter_packages", "repository.flutter_flutter", "repository.flutter_flutter_hvigor_build_issue"],
    when: (scan) => (scan.flutter?.dependencies || []).length > 0 ||
      (scan.flutter?.channelUsages || []).length > 0 ||
      (scan.flutter?.ohosImplementations || []).length > 0 ||
      (scan.flutter?.pluginDeclarations || []).length > 0,
    customEvidence: (scan) => flutterPlatformChannelInventoryEvidence(scan),
    reason: "Flutter 鸿蒙迁移不能只看是否存在 Flutter 工程；pubspec 插件、MethodChannel/EventChannel/BasicMessageChannel、PlatformView 和 ohos 插件实现会共同决定实际迁移工作量。",
    recommendation: "从本地 pubspec.yaml、Dart 通道调用和 ohos/ 实现文件生成迁移任务表，逐项确认 OHOS 插件实现、事件/消息契约、PlatformView 生命周期和目标真机验证。",
    impact: { migration: true, submission: false, deviceTesting: true },
    properties: { framework: "flutter", inventory: "plugin_platform_channel" }
  },
  {
    id: "stack.react_native",
    title: "React Native 迁移需要验证容器和原生模块",
    severity: "high",
    area: "migration",
    sourceRefs: ["repository.react_native", "official.harmonyos_sdk"],
    when: (scan) => scan.stacks.includes("React Native"),
    evidenceText: /react-native/i,
    reason: "React Native 鸿蒙迁移常见风险来自容器、原生模块桥接和组件行为差异。",
    recommendation: "优先验证 ohos_react_native 版本、原生模块替代、导航、列表、输入和 WebView 组件。",
    impact: { migration: true, submission: false, deviceTesting: true }
  },
  {
    id: "react_native.native_bridge_inventory",
    title: "React Native 原生模块和桥接需要迁移清单",
    severity: "high",
    area: "migration",
    sourceRefs: ["repository.react_native", "official.harmonyos_sdk", "official.developer_testing"],
    when: (scan) => (scan.reactNative?.bridgeUsages || []).length > 0 || (scan.reactNative?.nativeModules || []).length > 0,
    customEvidence: (scan) => reactNativeBridgeInventoryEvidence(scan),
    reason: "React Native 的 JS API 往往依赖 Android/iOS 原生模块、导出方法、事件桥接、原生组件或 TurboModule；迁移到鸿蒙时这些调用点需要逐项替代或重写。",
    recommendation: "列出每个 JS 桥接调用和原生模块，确认鸿蒙侧替代实现、JS API 兼容、事件回调、错误码和真机测试用例。",
    impact: { migration: true, submission: false, deviceTesting: true },
    properties: { framework: "react_native", inventory: "native_bridge" }
  },
  {
    id: "arkts.sensitive_api_usage",
    title: "ArkTS 敏感系统能力需要迁移和上架清单",
    severity: "high",
    area: "migration",
    sourceRefs: ["official.harmonyos_sdk", "official.module_config", "official.harmonyos_bluetooth", "official.huawei_scan_kit", "official.developer_testing", "official.submit_app", "repository.openharmony_docs_permission_issue", "repository.openharmony_bluetooth_ble_connection_issue", "community.itying_permission_install_failure", "community.reddit_android_ble_nfc_barcode"],
    when: (scan) => (scan.arktsApiUsages || []).length > 0,
    customEvidence: (scan) => arktsApiUsageEvidence(scan),
    reason: "ArkTS 源码直接调用 WebView、定位、相机/相册、录音/麦克风、文件、推送、蓝牙/BLE/NFC/扫码或支付/IAP 等系统能力时，风险会落到权限、隐私材料、真机/外设路径和替代方案上，不能只看配置文件。工具只做本地静态清单，不声明 API 是否废弃、漏洞或官方推荐版本。",
    recommendation: "把每个 ArkTS API/import 映射到权限、隐私主题、真机/外设验证用例和降级方案；支付/IAP、定位、相册/相机、录音/麦克风、文件、推送和蓝牙/BLE/NFC/扫码要同步上架材料。",
    impact: { migration: true, submission: true, deviceTesting: true },
    properties: { sourceLanguage: "arkts", inventory: "sensitive_api_usage" }
  },
  {
    id: "arkts.permission_mapping_gap",
    title: "ArkTS API 使用缺少候选权限声明",
    severity: "high",
    area: "submission",
    sourceRefs: ["official.module_config", "official.harmonyos_sdk", "official.developer_testing", "official.submit_app", "repository.openharmony_docs_permission_issue", "community.itying_permission_install_failure"],
    when: (scan) => (scan.arktsPermissionGaps || []).length > 0,
    customEvidence: (scan) => (scan.arktsPermissionGaps || []).slice(0, 8).map((item) => ({
      kind: "arkts.permission_gap",
      file: item.file,
      line: item.line,
      excerpt: item.excerpt,
      message: item.message || `ArkTS ${item.capability} 使用缺少候选权限声明`,
      details: {
        category: item.category,
        capability: item.capability,
        apiKind: item.apiKind,
        module: item.module,
        symbol: item.symbol,
        expectedPermissions: item.expectedPermissions || [],
        missingPermissions: item.missingPermissions || [],
        declaredPermissions: item.declaredPermissions || [],
        topics: item.topics || []
      }
    })),
    reason: "ArkTS 源码已经调用定位、相机、相册或录音/麦克风能力，但 HarmonyOS module.json5 中没有对应候选权限声明，真机授权、隐私说明和上架材料可能出现返工。该规则只做静态候选映射，不替代官方编译器或运行时权限校验。",
    recommendation: "核对 API 实际使用场景，在 requestPermissions 中补齐候选权限、reason 和 usedScene，并同步隐私材料与真机授权测试。",
    impact: { migration: true, submission: true, deviceTesting: true },
    properties: { sourceLanguage: "arkts", check: "permission_mapping" }
  },
  {
    id: "stack.uniapp",
    title: "uni-app 迁移需要检查插件和鸿蒙专项配置",
    severity: "high",
    area: "migration",
    sourceRefs: ["community.dcloud_uniapp", "official.harmonyos_sdk"],
    when: (scan) => scan.stacks.includes("uni-app"),
    evidenceKinds: ["stack.uniapp", "dependency.detected"],
    reason: "uni-app 项目迁移深水区在插件市场、原生能力桥接、manifest 配置和平台差异。",
    recommendation: "检查 manifest.json、uni_modules 和 @dcloudio 依赖，先验证地图、文件、支付、推送等能力。",
    impact: { migration: true, submission: true, deviceTesting: true }
  },
  {
    id: "stack.android",
    title: "Android 原生项目迁移需要先做能力盘点",
    severity: "high",
    area: "migration",
    sourceRefs: ["official.android_manifest", "official.gradle_dependencies", "official.harmonyos_sdk", "community.v2ex_cross_platform_harmony", "community.csdn_android_harmony_migration", "community.itying_android_push_permission"],
    when: (scan) => scan.stacks.includes("Android"),
    evidenceKinds: ["stack.android", "android_manifest.detected", "android.gradle_plugin", "android.gradle_dependency"],
    reason: "Android 原生项目迁移到鸿蒙时，风险通常先藏在 Manifest 权限、组件入口、Gradle 依赖和第三方 SDK 替代路径里。",
    recommendation: "先把 Manifest 权限、Activity/Service/Receiver/Provider、Gradle 依赖和核心真机路径整理成迁移清单，再逐项映射到鸿蒙能力、权限和替代 SDK。",
    impact: { migration: true, submission: true, deviceTesting: true },
    properties: { sourcePlatform: "android" }
  },
  {
    id: "android.manifest_sensitive_permissions",
    title: "Android Manifest 敏感权限需要迁移映射",
    severity: "high",
    area: "migration",
    sourceRefs: ["official.android_permissions", "official.android_manifest", "official.harmonyos_sdk", "community.csdn_android_harmony_migration", "community.itying_android_push_permission"],
    when: (scan) => (scan.permissionDetails || []).some(isAndroidSensitivePermission),
    customEvidence: (scan) => (scan.permissionDetails || [])
      .filter(isAndroidSensitivePermission)
      .map((item) => ({
        kind: "android.permission.sensitive",
        file: item.file,
        line: item.line,
        excerpt: item.name,
        message: `Android 敏感权限 ${item.name} 需要迁移映射`,
        details: {
          permission: item.name,
          platform: "android",
          sensitivity: item.sensitivity
        }
      })),
    reason: "Android 权限不会自动等价为鸿蒙权限。定位、相机、存储、通讯录、音频等敏感权限需要重新映射到鸿蒙授权、隐私材料和真机测试路径。",
    recommendation: "为每个 Android 敏感权限建立迁移映射：鸿蒙权限/能力、触发场景、用户授权说明、隐私材料、真机验证用例和无法直接替代的降级方案。",
    impact: { migration: true, submission: true, deviceTesting: true },
    properties: { permissionPlatform: "android" }
  },
  {
    id: "android.component_entrypoint_migration",
    title: "Android 组件入口需要迁移映射",
    severity: "high",
    area: "migration",
    sourceRefs: ["official.android_manifest", "official.harmonyos_sdk", "official.developer_testing", "community.csdn_android_harmony_migration", "community.itying_android_push_permission"],
    when: (scan) => (scan.androidManifest?.components || []).some(isAndroidEntrypointComponent),
    customEvidence: (scan) => (scan.androidManifest?.components || [])
      .filter(isAndroidEntrypointComponent)
      .map((item) => ({
        kind: "android.component.entrypoint",
        file: item.file,
        line: item.line,
        excerpt: item.name,
        message: `Android ${item.type} 组件 ${item.name} 需要迁移入口映射`,
        details: {
          componentType: item.type,
          name: item.name,
          exported: item.exported || "",
          intentFilters: item.intentFilters || 0,
          migrationAction: androidComponentAction(item)
        }
      })),
    reason: "Android exported 组件或带 intent-filter 的 Activity、Service、Receiver、Provider 通常承担启动入口、外部唤起、推送/支付回调、后台任务或数据共享边界；迁移到鸿蒙时需要明确 Ability、Extension、事件、任务或存储替代方案。",
    recommendation: "逐个组件确认职责、触发条件、外部调用方、权限边界和真机验证路径；把 Activity 映射到页面/Ability，把 Service/Receiver/Provider 映射到鸿蒙侧可行的任务、事件、通知、Extension 或存储共享方案。",
    impact: { migration: true, submission: true, deviceTesting: true },
    properties: { sourcePlatform: "android", inventory: "component_entrypoint" }
  },
  {
    id: "android.background_component_migration",
    title: "Android 后台/回调组件需要迁移方案",
    severity: "high",
    area: "migration",
    sourceRefs: ["official.android_manifest", "official.harmonyos_sdk", "official.developer_testing", "community.csdn_android_harmony_migration", "community.itying_android_push_permission"],
    when: (scan) => (scan.androidManifest?.components || []).some(isAndroidBackgroundComponent),
    customEvidence: (scan) => (scan.androidManifest?.components || [])
      .filter(isAndroidBackgroundComponent)
      .map((item) => ({
        kind: "android.component.background",
        file: item.file,
        line: item.line,
        excerpt: item.name,
        message: `Android ${item.type} 组件 ${item.name} 需要后台/回调迁移方案`,
        details: {
          componentType: item.type,
          name: item.name,
          exported: item.exported || "",
          intentFilters: item.intentFilters || 0,
          migrationRisk: androidComponentMigrationRisk(item),
          migrationAction: androidComponentAction(item)
        }
      })),
    reason: "Android Service、Receiver、Provider 即使没有 exported 或 intent-filter，也可能承载后台任务、推送、支付结果回调、广播事件、跨组件数据共享或文件边界；迁移到鸿蒙时不能只按页面入口处理。",
    recommendation: "逐个确认后台/回调组件的触发源、生命周期、权限边界、重试/幂等和失败降级路径，并映射到鸿蒙侧任务、事件、通知、Extension、数据存储或业务回调方案。",
    impact: { migration: true, submission: true, deviceTesting: true },
    properties: { sourcePlatform: "android", inventory: "background_callback_component" }
  },
  {
    id: "android.background_task_migration",
    title: "Android 后台任务调度链路需要迁移验证清单",
    severity: "high",
    area: "migration",
    sourceRefs: ["official.android_background_tasks", "official.android_workmanager", "official.android_alarmmanager", "official.android_jobscheduler", "official.harmonyos_background_tasks", "official.developer_testing", "official.submit_app", "internal.sdk_risk_matrix", "community.reddit_android_background_scheduling"],
    when: (scan) => (scan.androidBackgroundTaskSignals || []).length > 0,
    customEvidence: (scan) => prioritizedAndroidBackgroundTaskSignals(scan).map((item) => ({
      kind: "android.background_task.signal",
      file: item.file,
      line: item.line,
      excerpt: item.excerpt || item.name,
      message: `Android 后台任务调度信号 ${item.api || item.signal} 需要迁移验证`,
      details: {
        kind: item.kind,
        signal: item.signal,
        api: item.api,
        name: item.name || "",
        permission: item.permission || "",
        action: item.action || "",
        componentType: item.componentType || "",
        componentName: item.componentName || "",
        exported: item.exported || "",
        foregroundServiceType: item.foregroundServiceType || "",
        sourcePattern: item.sourcePattern || "",
        topics: item.topics || [],
        migrationRisk: item.migrationRisk || "",
        migrationAction: item.migrationAction || "",
        ...(item.details || {})
      }
    })),
    reason: "Android 后台任务常由 WorkManager、AlarmManager、JobScheduler、前台服务、开机广播、精确闹钟和电池优化策略共同支撑；迁移到鸿蒙时如果只看 Service/Receiver/Provider，会漏掉周期任务、约束、重试、准点触发、开机重建和长时真机稳定性。",
    recommendation: "为每个后台调度信号建立迁移清单，逐项确认触发条件、任务频率、约束、重试/幂等、耗电、通知、开机重建、权限说明和鸿蒙侧后台任务/提醒/服务端补偿方案。",
    impact: { migration: true, submission: true, deviceTesting: true },
    properties: { sourcePlatform: "android", inventory: "background_task_scheduling" }
  },
  {
    id: "android.background_task_validation_evidence",
    title: "Android 后台任务调度缺少本地可见闭环证据",
    severity: "high",
    area: "migration",
    sourceRefs: ["official.android_background_tasks", "official.android_workmanager", "official.android_alarmmanager", "official.android_jobscheduler", "official.harmonyos_background_tasks", "official.developer_testing", "official.submit_app", "internal.sdk_risk_matrix", "community.reddit_android_background_scheduling"],
    when: (scan) => backgroundTaskValidationIssues(scan).length > 0,
    customEvidence: backgroundTaskValidationEvidence,
    reason: "WorkManager、AlarmManager、JobScheduler、前台服务、开机重建、精确闹钟和省电策略只能证明项目有后台调度入口；如果本地仓库看不到 Worker 结果/重试/退避、唯一任务幂等、约束不可满足降级、精确闹钟拒绝降级、PendingIntent 取消/更新、开机/升级重排队、前台服务通知生命周期、电池/Doze 治理或目标真机后台任务矩阵，迁移到鸿蒙侧后台任务、提醒、长时任务或服务端补偿后容易在长时、准点、重启、低电量和权限拒绝场景返工。",
    recommendation: "补充或指向后台任务闭环证据：Worker 结果/重试/退避、唯一任务幂等、网络/充电/电量约束不可满足降级、精确闹钟权限拒绝降级、PendingIntent 更新/取消、开机/升级重排队、前台服务通知生命周期、Doze/省电治理和目标真机后台任务矩阵记录。",
    impact: { migration: true, submission: true, deviceTesting: true },
    properties: { sourcePlatform: "android", check: "background_task_closure_evidence" }
  },
  {
    id: "android.deep_link_migration",
    title: "Android 深链/App Links 需要迁移和验证清单",
    severity: "high",
    area: "migration",
    sourceRefs: ["official.android_manifest", "official.android_app_links", "official.harmonyos_sdk", "official.developer_testing", "community.csdn_android_harmony_migration", "community.reddit_android_app_links_production"],
    when: (scan) => (scan.androidDeepLinks || []).length > 0,
    customEvidence: (scan) => (scan.androidDeepLinks || []).map((item) => ({
      kind: "android.deep_link.signal",
      file: item.file,
      line: item.line,
      excerpt: item.excerpt,
      message: `Android 深链/App Links ${item.scheme || "intent"}://${item.host || item.componentName} 需要迁移验证`,
      details: {
        componentType: item.componentType,
        componentName: item.componentName,
        exported: item.exported || "",
        actions: item.actions || [],
        categories: item.categories || [],
        autoVerify: Boolean(item.autoVerify),
        browsable: Boolean(item.browsable),
        scheme: item.scheme || "",
        host: item.host || "",
        port: item.port || "",
        path: item.path || "",
        pathPrefix: item.pathPrefix || "",
        pathPattern: item.pathPattern || "",
        mimeType: item.mimeType || "",
        migrationRisk: item.migrationRisk,
        migrationAction: item.migrationAction
      }
    })),
    reason: "Android 深链和 App Links 常承载外部唤起、OAuth/登录回跳、支付回跳、营销链接和域名验证；迁移到鸿蒙时如果只统计 intent-filter 数量，容易漏掉路由、参数、回退和渠道验证。",
    recommendation: "为每个 scheme/host/path 建立鸿蒙侧链接或路由映射，确认调用方、参数白名单、域名验证、登录/支付回跳、弱网和未安装/未授权回退路径。",
    impact: { migration: true, submission: true, deviceTesting: true },
    properties: { sourcePlatform: "android", inventory: "deep_link_app_link" }
  },
  {
    id: "android.deep_link_validation_evidence",
    title: "Android 深链/App Links 缺少本地可见回调闭环证据",
    severity: "high",
    area: "migration",
    sourceRefs: ["official.android_manifest", "official.android_app_links", "official.harmonyos_sdk", "official.developer_testing", "community.csdn_android_harmony_migration", "community.reddit_android_app_links_production"],
    when: (scan) => deepLinkValidationIssues(scan).length > 0,
    customEvidence: deepLinkValidationEvidence,
    reason: "Manifest 中的 ACTION_VIEW、BROWSABLE、scheme/host/path 或 autoVerify 只能证明项目有深链/App Links 入口；如果本地仓库看不到 Intent URI 接收、参数解析、路由分发、scheme/host allowlist、OAuth/支付回调校验、错误回退或域名验证记录，迁移到鸿蒙侧链接/路由后容易在登录回跳、支付回跳、营销链接和外部唤起上返工。",
    recommendation: "补充或指向深链回调闭环证据：冷启动/热启动 Intent URI 接收、scheme/host/path allowlist、query/path 参数解析、业务路由分发、OAuth state/code 校验、支付订单/交易回调校验、无效链接回退和 App Links 域名验证记录。",
    impact: { migration: true, submission: true, deviceTesting: true },
    properties: { sourcePlatform: "android", check: "deep_link_callback_closure_evidence" }
  },
  {
    id: "android.webview_migration",
    title: "Android WebView/JSBridge 需要迁移验证清单",
    severity: "high",
    area: "migration",
    sourceRefs: ["official.android_webview", "official.android_webchromeclient", "official.harmonyos_arkweb", "official.developer_testing", "community.reddit_android_webview_file_upload", "community.reddit_android_webview_jsbridge"],
    when: (scan) => androidOnlyWebViewSignals(scan).length > 0,
    customEvidence: (scan) => prioritizedAndroidWebViewSignals(scan).map((item) => ({
      kind: "android.webview.signal",
      file: item.file,
      line: item.line,
      excerpt: item.excerpt,
      message: `Android WebView 信号 ${item.api || item.signal} 需要迁移验证`,
      details: {
        kind: item.kind,
        signal: item.signal,
        api: item.api,
        sourcePattern: item.sourcePattern || "",
        topics: item.topics || [],
        migrationRisk: item.migrationRisk || "",
        migrationAction: item.migrationAction || ""
      }
    })),
    reason: "Android WebView 常把页面加载、JSBridge、登录态、文件上传、下载、支付/登录回跳和安全策略混在同一条链路里；迁移到鸿蒙 ArkWeb/Web 时如果只识别“有 WebView”，会漏掉回调、权限、存储和真机兼容验收。",
    recommendation: "按 WebView 源码信号建立迁移清单，逐项映射 ArkWeb/Web、JSBridge、文件选择/下载、导航白名单、DOM storage、cookie/login state、mixed content 和异常回退测试。",
    impact: { migration: true, submission: true, deviceTesting: true },
    properties: { sourcePlatform: "android", inventory: "webview_jsbridge_file_transfer" }
  },
  {
    id: "android.webview_validation_evidence",
    title: "Android WebView/JSBridge 缺少本地可见迁移闭环证据",
    severity: "high",
    area: "migration",
    sourceRefs: ["official.android_webview", "official.android_webchromeclient", "official.harmonyos_arkweb", "official.developer_testing", "community.reddit_android_webview_file_upload", "community.reddit_android_webview_jsbridge"],
    when: (scan) => androidWebViewValidationIssues(scan).length > 0,
    customEvidence: androidWebViewValidationEvidence,
    reason: "WebView、JSBridge、文件上传、下载、cookie/session 和 mixed content 信号只能证明项目有 WebView 迁移入口；如果本地仓库看不到导航白名单、JSBridge 校验、文件选择回调、下载处理、cookie/session 清理同步或安全硬化证据，迁移到 ArkWeb/Web 后很容易在加载、桥接、上传下载、登录态和白屏回退上返工。",
    recommendation: "补充或指向 WebView 迁移闭环证据：导航 allowlist、JSBridge command/payload 校验、文件选择回调释放、下载保存处理、cookie/session 生命周期、mixed content/file access 策略和目标真机回归记录。",
    impact: { migration: true, submission: true, deviceTesting: true },
    properties: { sourcePlatform: "android", check: "webview_migration_closure_evidence" }
  },
  {
    id: "arkts.webview_validation_evidence",
    title: "ArkTS WebView/ArkWeb 缺少本地可见迁移闭环证据",
    severity: "high",
    area: "migration",
    sourceRefs: ["official.harmonyos_arkweb", "official.developer_testing", "official.submit_app", "community.reddit_android_webview_file_upload", "community.reddit_android_webview_jsbridge"],
    when: (scan) => arktsWebViewValidationIssues(scan).length > 0,
    customEvidence: arktsWebViewValidationEvidence,
    reason: "ArkTS Web/ArkWeb 或 WebviewController 只能证明项目内嵌网页入口存在；如果本地仓库看不到导航 allowlist、JSBridge 参数校验、文件选择/下载处理、cookie/session 生命周期、安全策略或异常恢复证据，发布前仍可能在白屏、登录态、上传下载、桥接和外部回跳上返工。",
    recommendation: "补充或指向 ArkTS WebView/ArkWeb 闭环证据：导航 allowlist、JSBridge command/payload 校验、文件选择/下载、cookie/session 清理同步、mixed content/file access/debug 策略、白屏/证书/离线回退和目标真机记录。",
    impact: { migration: true, submission: true, deviceTesting: true },
    properties: { sourceLanguage: "arkts", check: "webview_migration_closure_evidence" }
  },
  {
    id: "android.map_sdk_migration",
    title: "Android 地图 SDK/MapView 链路需要迁移验证清单",
    severity: "high",
    area: "migration",
    sourceRefs: ["official.android_maps_sdk", "official.huawei_map_kit", "official.developer_testing", "official.submit_app", "internal.sdk_risk_matrix", "community.reddit_android_maps_sdk"],
    when: (scan) => (scan.androidMapSignals || []).length > 0,
    customEvidence: (scan) => prioritizedAndroidMapSignals(scan).map((item) => ({
      kind: "android.map.signal",
      file: item.file,
      line: item.line,
      excerpt: item.excerpt,
      message: `Android 地图信号 ${item.api || item.signal} 需要迁移验证`,
      details: {
        kind: item.kind,
        signal: item.signal,
        api: item.api,
        name: item.name || "",
        sourcePattern: item.sourcePattern || "",
        topics: item.topics || [],
        migrationRisk: item.migrationRisk || "",
        migrationAction: item.migrationAction || "",
        ...(item.details || {})
      }
    })),
    reason: "Android 地图链路常把 Google Maps、MapView/SupportMapFragment、API key、异步加载、Marker/Overlay、Camera/Viewport、我的位置控件和地图服务可用性绑定在一起；迁移到鸿蒙时如果只把它当成“定位”处理，会漏掉地图渲染、空白地图、交互和目标真机兼容验收。",
    recommendation: "为每个地图 SDK、MapView/Fragment、Marker/Overlay、Camera/Viewport 和地图 UI 信号建立迁移清单，逐项确认鸿蒙 Map Kit 或业务替代方案、第三方 SDK 披露、API key/服务开通、加载失败兜底和目标真机表现。",
    impact: { migration: true, submission: true, deviceTesting: true },
    properties: { sourcePlatform: "android", inventory: "map_sdk_mapview_runtime" }
  },
  {
    id: "android.map_validation_evidence",
    title: "Android 地图 SDK/MapView 缺少本地可见闭环证据",
    severity: "high",
    area: "migration",
    sourceRefs: ["official.android_maps_sdk", "official.huawei_map_kit", "official.developer_testing", "official.submit_app", "internal.sdk_risk_matrix", "community.reddit_android_maps_sdk"],
    when: (scan) => mapValidationIssues(scan).length > 0,
    customEvidence: mapValidationEvidence,
    reason: "地图 SDK 依赖、MapView、getMapAsync、GoogleMap、Marker、Overlay 或 Camera 信号只能证明项目有地图入口；如果本地仓库看不到生命周期转发、地图加载完成/失败兜底、Marker/Overlay 校验、Camera/Viewport 校验、离线/弱网兜底或目标真机矩阵，迁移到鸿蒙 Map Kit 或替代地图方案后容易在空白地图、标记点错位、视野异常和无地图服务设备上返工。",
    recommendation: "补充或指向地图迁移闭环证据：MapView/Fragment 生命周期、onMapReady/onMapLoaded、地图加载失败兜底、Marker/Overlay 交互、Camera/Viewport、离线/弱网恢复和目标真机地图矩阵记录。",
    impact: { migration: true, submission: true, deviceTesting: true },
    properties: { sourcePlatform: "android", check: "map_sdk_closure_evidence" }
  },
  {
    id: "android.location_migration",
    title: "Android 定位链路需要迁移验证清单",
    severity: "high",
    area: "migration",
    sourceRefs: ["official.android_location_updates", "official.android_location_permissions", "official.huawei_location_kit", "official.developer_testing", "official.submit_app", "internal.sdk_risk_matrix", "community.itying_location_release_permission", "community.reddit_android_background_location"],
    when: (scan) => androidOnlyLocationSignals(scan).length > 0,
    customEvidence: (scan) => prioritizedAndroidLocationSignals(scan).map((item) => ({
      kind: "android.location.signal",
      file: item.file,
      line: item.line,
      excerpt: item.excerpt,
      message: `Android 定位信号 ${item.api || item.signal} 需要迁移验证`,
      details: {
        kind: item.kind,
        signal: item.signal,
        api: item.api,
        name: item.name || "",
        sourcePattern: item.sourcePattern || "",
        topics: item.topics || [],
        migrationRisk: item.migrationRisk || "",
        migrationAction: item.migrationAction || "",
        ...(item.details || {})
      }
    })),
    reason: "Android 定位链路常横跨精确/粗略/后台定位权限、Fused Location、Google Play services、连续更新、前台服务、地理围栏、耗电策略和隐私披露；迁移到鸿蒙时如果只看权限或依赖名，会漏掉前后台生命周期、精度降级、无 GMS 设备行为和真机稳定性。",
    recommendation: "为每个定位信号建立鸿蒙侧定位/地图 SDK 替代、权限说明、后台/前台策略、精度与耗电验收、拒绝授权降级和目标真机验证清单。",
    impact: { migration: true, submission: true, deviceTesting: true },
    properties: { sourcePlatform: "android", inventory: "location_runtime_permission_sdk" }
  },
  {
    id: "android.location_validation_evidence",
    title: "Android 定位缺少本地可见闭环证据",
    severity: "high",
    area: "migration",
    sourceRefs: ["official.android_location_updates", "official.android_location_permissions", "official.huawei_location_kit", "official.developer_testing", "official.submit_app", "internal.sdk_risk_matrix", "community.itying_location_release_permission", "community.reddit_android_background_location"],
    when: (scan) => androidLocationValidationIssues(scan).length > 0,
    customEvidence: androidLocationValidationEvidence,
    reason: "Android 精确/粗略/后台定位权限、Fused Location、前台定位服务、LocationManager、连续更新或地理围栏只能证明项目有定位入口；如果本地仓库看不到权限拒绝处理、精度降级、provider/GMS 不可用降级、定位结果/错误回调、停止订阅、地理围栏事件/错误处理、频率耗电治理或目标真机定位矩阵，迁移到鸿蒙侧定位能力后容易在授权、无 GMS、前后台、耗电和位置精度上返工。",
    recommendation: "补充或指向定位闭环证据：权限授权/拒绝处理、粗略/精确定位降级、provider/GMS 不可用降级、定位结果/错误回调、停止订阅、地理围栏事件/错误处理、定位频率/距离/超时治理和目标真机定位矩阵记录。",
    impact: { migration: true, submission: true, deviceTesting: true },
    properties: { sourcePlatform: "android", check: "location_closure_evidence" }
  },
  {
    id: "arkts.location_validation_evidence",
    title: "ArkTS 定位缺少本地可见闭环证据",
    severity: "high",
    area: "migration",
    sourceRefs: ["official.harmonyos_sdk", "official.huawei_location_kit", "official.developer_testing", "official.submit_app", "community.itying_location_release_permission", "community.reddit_android_background_location"],
    when: (scan) => arktsLocationValidationIssues(scan).length > 0,
    customEvidence: arktsLocationValidationEvidence,
    reason: "ArkTS geoLocationManager 或定位 API 调用只能证明项目存在定位入口；如果本地仓库看不到权限拒绝处理、精确/模糊定位降级、定位服务不可用兜底、定位结果/错误处理、订阅清理、频率耗电治理和目标真机定位矩阵，迁移和上架前仍容易在授权、定位精度、前后台、耗电和异常恢复上返工。",
    recommendation: "补充或指向 ArkTS 定位闭环证据：requestPermissions/checkAccessToken 授权状态、LOCATION/APPROXIMATELY_LOCATION 精度降级、isLocationEnabled/服务不可用兜底、BusinessError/空结果处理、locationChange off/unsubscribe、interval/distance/accuracy 治理和目标真机矩阵记录。",
    impact: { migration: true, submission: true, deviceTesting: true },
    properties: { sourceLanguage: "arkts", check: "location_closure_evidence" }
  },
  {
    id: "android.media_picker_migration",
    title: "Android 相机/相册/媒体选择链路需要迁移验证清单",
    severity: "high",
    area: "migration",
    sourceRefs: ["official.android_photo_picker", "official.android_camera_intents", "official.android_camerax", "official.harmonyos_camera_picker", "official.developer_testing", "official.submit_app", "internal.sdk_risk_matrix", "community.itying_flutter_image_picker_permission", "community.reddit_android_photo_picker"],
    when: (scan) => androidOnlyMediaSignals(scan).length > 0,
    customEvidence: (scan) => prioritizedAndroidMediaSignals({ androidMediaSignals: androidOnlyMediaSignals(scan) }).map((item) => ({
      kind: "android.media_picker.signal",
      file: item.file,
      line: item.line,
      excerpt: item.excerpt || item.name,
      message: `Android 相机/相册/媒体选择信号 ${item.api || item.signal} 需要迁移验证`,
      details: {
        kind: item.kind,
        signal: item.signal,
        api: item.api,
        name: item.name || "",
        action: item.action || "",
        componentType: item.componentType || "",
        componentName: item.componentName || "",
        mimeType: item.mimeType || "",
        sourcePattern: item.sourcePattern || "",
        topics: item.topics || [],
        migrationRisk: item.migrationRisk || "",
        migrationAction: item.migrationAction || "",
        ...(item.details || {})
      }
    })),
    reason: "Android 相机/相册链路常同时包含 Camera 权限、Photo Picker、ACTION_PICK/GET_CONTENT/OPEN_DOCUMENT、系统相机 Intent、CameraX、MediaStore、EXIF 元数据和 URI 输出；迁移到鸿蒙时如果只看文件权限或通用“相册/相机”关键词，会漏掉拍摄、选择、取消、多选、元数据隐私和真机兼容验收。",
    recommendation: "为每个相机/相册/媒体选择信号建立鸿蒙侧相机、相册、Picker、媒体库或文件沙箱替代方案，逐项验证权限授权/拒绝、拍照录像、单选/多选、取消、URI/文件输出、EXIF/位置信息和目标真机兼容。",
    impact: { migration: true, submission: true, deviceTesting: true },
    properties: { sourcePlatform: "android", inventory: "camera_gallery_media_picker" }
  },
  {
    id: "android.media_picker_validation_evidence",
    title: "Android 相机/相册/媒体选择缺少本地可见闭环证据",
    severity: "high",
    area: "migration",
    sourceRefs: ["official.android_photo_picker", "official.android_camera_intents", "official.android_camerax", "official.harmonyos_camera_picker", "official.developer_testing", "official.submit_app", "internal.sdk_risk_matrix", "community.itying_flutter_image_picker_permission", "community.reddit_android_photo_picker"],
    when: (scan) => androidMediaPickerValidationIssues(scan).length > 0,
    customEvidence: androidMediaPickerValidationEvidence,
    reason: "Android 相机权限、Photo Picker、系统相机 Intent、CameraX、MediaStore、EXIF 或媒体依赖只能证明项目存在拍摄/选择入口；如果本地仓库看不到回调处理、输出 URI、CameraX 生命周期、媒体 URI 处理、EXIF 隐私、MIME/大小校验或取消/错误恢复证据，迁移到鸿蒙侧相机、相册、Picker 或媒体库后容易在权限、取消、大文件、元数据和真机兼容上返工。",
    recommendation: "补充或指向相机/相册/媒体选择闭环证据：ActivityResult 回调处理、拍摄输出 URI、CameraX 绑定/解绑和失败处理、选择结果 URI 读取、EXIF/位置信息处理、MIME/大小校验、取消/错误恢复和目标真机记录。",
    impact: { migration: true, submission: true, deviceTesting: true },
    properties: { sourcePlatform: "android", check: "media_picker_closure_evidence" }
  },
  {
    id: "arkts.media_picker_validation_evidence",
    title: "ArkTS 相机/相册/媒体选择缺少本地可见闭环证据",
    severity: "high",
    area: "migration",
    sourceRefs: ["official.harmonyos_camera_picker", "official.developer_testing", "official.submit_app", "community.itying_flutter_image_picker_permission", "community.reddit_android_photo_picker"],
    when: (scan) => arktsMediaPickerValidationIssues(scan).length > 0,
    customEvidence: arktsMediaPickerValidationEvidence,
    reason: "ArkTS camera、PhotoViewPicker、ImagePicker 或 photoAccessHelper 调用只能证明项目存在拍摄/选择入口；如果本地仓库看不到 Picker 结果处理、拍摄输出、相机会话生命周期、媒体 URI 处理、EXIF/隐私处理、MIME/大小校验或取消/错误恢复证据，迁移和上架前仍容易在授权、取消、大文件、异常恢复和真机兼容上返工。",
    recommendation: "补充或指向 ArkTS 相机/相册/媒体选择闭环证据：Picker 结果处理、拍摄输出路径、相机会话 start/stop/release、媒体 URI/asset 处理、EXIF/隐私治理、MIME/大小校验、BusinessError/取消/权限拒绝恢复和目标真机记录。",
    impact: { migration: true, submission: true, deviceTesting: true },
    properties: { sourceLanguage: "arkts", check: "media_picker_closure_evidence" }
  },
  {
    id: "arkts.audio_microphone_validation_evidence",
    title: "ArkTS 音频/麦克风缺少本地可见闭环证据",
    severity: "high",
    area: "migration",
    sourceRefs: ["official.harmonyos_sdk", "official.developer_testing", "official.submit_app", "community.itying_permission_install_failure", "repository.openharmony_docs_permission_issue"],
    when: (scan) => arktsAudioMicrophoneValidationIssues(scan).length > 0,
    customEvidence: arktsAudioMicrophoneValidationEvidence,
    reason: "ArkTS audio、AudioCapturer、AVRecorder 或 getAudioManager 调用只能证明项目存在音频/麦克风入口；如果本地仓库看不到 MICROPHONE 授权/拒绝处理、录音开始/停止、资源释放、BusinessError/中断恢复、格式/时长/大小治理、录音提示/隐私材料和目标真机麦克风矩阵，迁移和上架前仍容易在授权、麦克风占用、录音中断、隐私说明和真机兼容上返工。",
    recommendation: "补充或指向 ArkTS 音频/麦克风闭环证据：requestPermissions/checkAccessToken 授权状态、AudioCapturer/AVRecorder start/stop/release、BusinessError/中断恢复、采样率/码率/时长/文件大小治理、录音状态提示、隐私材料和目标真机麦克风矩阵记录。",
    impact: { migration: true, submission: true, deviceTesting: true },
    properties: { sourceLanguage: "arkts", check: "audio_microphone_closure_evidence" }
  },
  {
    id: "arkts.network_request_validation_evidence",
    title: "ArkTS 网络请求缺少本地可见闭环证据",
    severity: "high",
    area: "migration",
    sourceRefs: ["official.harmonyos_http_request", "official.developer_testing", "official.submit_app", "community.itying_network_request_mobile", "repository.openharmony_docs_permission_issue"],
    when: (scan) => arktsNetworkRequestValidationIssues(scan).length > 0,
    customEvidence: arktsNetworkRequestValidationEvidence,
    reason: "ArkTS http.createHttp、request 或 NetworkKit 调用只能证明项目存在网络入口；如果本地仓库看不到响应码/结果解析、BusinessError/断网/超时恢复、重试和幂等、httpRequest.destroy/cancel 资源释放、HTTPS/域名/header 治理、上传下载限制或目标真机弱网矩阵，迁移和上架前仍容易在弱网、移动网络、证书、重复提交、资源泄露和隐私材料上返工。",
    recommendation: "补充或指向 ArkTS 网络请求闭环证据：HTTP responseCode/status/body 解析、BusinessError/断网/超时恢复、重试退避和幂等、httpRequest.destroy/cancel、HTTPS/域名 allowlist/header 脱敏、上传下载限制和 Wi-Fi/蜂窝/弱网/飞行模式真机矩阵记录。",
    impact: { migration: true, submission: true, deviceTesting: true },
    properties: { sourceLanguage: "arkts", check: "network_request_closure_evidence" }
  },
  {
    id: "android.device_capability_migration",
    title: "Android 蓝牙/BLE/NFC/扫码设备能力需要迁移验证清单",
    severity: "high",
    area: "migration",
    sourceRefs: ["official.android_bluetooth_permissions", "official.android_ble_overview", "official.android_nfc", "official.mlkit_barcode_scanning", "official.harmonyos_bluetooth", "official.huawei_scan_kit", "official.developer_testing", "official.submit_app", "internal.sdk_risk_matrix", "repository.openharmony_bluetooth_ble_connection_issue", "community.reddit_android_ble_nfc_barcode"],
    when: (scan) => androidOnlyDeviceCapabilitySignals(scan).length > 0,
    customEvidence: (scan) => prioritizedAndroidDeviceCapabilitySignals(scan).map((item) => ({
      kind: "android.device_capability.signal",
      file: item.file,
      line: item.line,
      excerpt: item.excerpt || item.name,
      message: `Android 设备能力信号 ${item.api || item.signal} 需要迁移验证`,
      details: {
        kind: item.kind,
        signal: item.signal,
        api: item.api,
        name: item.name || "",
        sourcePattern: item.sourcePattern || "",
        topics: item.topics || [],
        migrationRisk: item.migrationRisk || "",
        migrationAction: item.migrationAction || "",
        ...(item.details || {})
      }
    })),
    reason: "Android 蓝牙/BLE/NFC/扫码链路经常横跨运行时权限、附近设备授权、硬件 feature、GATT 外设协议、NFC Tag 分发、相机取景和第三方扫码 SDK；迁移到鸿蒙时如果只看通用“蓝牙/NFC”关键词，会漏掉权限拒绝、无硬件降级、外设联调、扫码弱光/对焦和目标真机覆盖。",
    recommendation: "为每个蓝牙/BLE/NFC/扫码信号建立鸿蒙侧蓝牙、BLE、NFC Tag、扫码或相机替代方案，逐项验证权限授权/拒绝、硬件不存在、扫描/连接/读写/断线、扫码取消和目标真机/外设矩阵。",
    impact: { migration: true, submission: true, deviceTesting: true },
    properties: { sourcePlatform: "android", inventory: "bluetooth_ble_nfc_barcode" }
  },
  {
    id: "android.device_capability_validation_evidence",
    title: "Android 蓝牙/BLE/NFC/扫码设备能力缺少本地可见闭环证据",
    severity: "high",
    area: "migration",
    sourceRefs: ["official.android_bluetooth_permissions", "official.android_ble_overview", "official.android_nfc", "official.mlkit_barcode_scanning", "official.harmonyos_bluetooth", "official.huawei_scan_kit", "official.developer_testing", "official.submit_app", "internal.sdk_risk_matrix", "repository.openharmony_bluetooth_ble_connection_issue", "community.reddit_android_ble_nfc_barcode"],
    when: (scan) => androidDeviceCapabilityValidationIssues(scan).length > 0,
    customEvidence: androidDeviceCapabilityValidationEvidence,
    reason: "Android 蓝牙/BLE/NFC/扫码权限、硬件 feature、BLE 扫描、GATT 连接、NFC Tag、扫码 SDK 或外设依赖只能证明项目存在设备能力入口；如果本地仓库看不到权限拒绝、无硬件/蓝牙关闭降级、BLE scan callback、GATT 生命周期、NFC 异常恢复、扫码结果/失败处理或外设矩阵证据，迁移到鸿蒙后容易在目标真机和实物外设上返工。",
    recommendation: "补充或指向设备能力闭环证据：权限授权/拒绝处理、蓝牙关闭和无 BLE/NFC 硬件降级、BLE 扫描成功/失败/停止、GATT 服务发现/读写/通知/断连清理、NFC Tag null/TagLost/IOException 恢复、扫码成功/失败/取消和外设/目标真机矩阵记录。",
    impact: { migration: true, submission: true, deviceTesting: true },
    properties: { sourcePlatform: "android", check: "device_capability_closure_evidence" }
  },
  {
    id: "arkts.device_capability_validation_evidence",
    title: "ArkTS 蓝牙/BLE/NFC/扫码设备能力缺少本地可见闭环证据",
    severity: "high",
    area: "migration",
    sourceRefs: ["official.harmonyos_sdk", "official.harmonyos_bluetooth", "official.huawei_scan_kit", "official.developer_testing", "official.submit_app", "repository.openharmony_bluetooth_ble_connection_issue", "community.reddit_android_ble_nfc_barcode"],
    when: (scan) => arktsDeviceCapabilityValidationIssues(scan).length > 0,
    customEvidence: arktsDeviceCapabilityValidationEvidence,
    reason: "ArkTS 蓝牙、BLE、NFC Tag 或扫码 API 只能证明项目存在设备能力入口；如果本地仓库看不到权限状态处理、蓝牙/硬件不可用降级、BLE 扫描与 GATT 生命周期、NFC Tag 异常恢复、扫码结果/失败/取消或目标真机/外设矩阵，迁移负责人仍会在实物外设、扫码场景和上架材料复核阶段返工。",
    recommendation: "补充或指向 ArkTS 设备能力闭环证据：requestPermissions/checkAccessToken 授权状态、蓝牙/NFC 系统能力和关闭状态降级、BLE scan callback、GATT 连接读写/通知/断连清理、NFC Tag 错误恢复、扫码成功/失败/取消和目标真机/外设矩阵记录。",
    impact: { migration: true, submission: true, deviceTesting: true },
    properties: { sourceLanguage: "arkts", check: "device_capability_closure_evidence" }
  },
  {
    id: "android.security_auth_storage_migration",
    title: "Android 生物认证/Keystore/加密存储需要迁移验证清单",
    severity: "high",
    area: "migration",
    sourceRefs: ["official.android_biometric_auth", "official.android_keystore", "official.androidx_security_crypto", "official.harmonyos_user_authentication", "official.harmonyos_huks", "official.developer_testing", "official.submit_app", "internal.sdk_risk_matrix", "repository.openharmony_huks_crypto_issue", "community.reddit_android_keystore_biometric"],
    when: (scan) => (scan.androidSecuritySignals || []).length > 0,
    customEvidence: (scan) => prioritizedAndroidSecuritySignals(scan).map((item) => ({
      kind: "android.security.signal",
      file: item.file,
      line: item.line,
      excerpt: item.excerpt || item.name,
      message: `Android 安全认证/加密存储信号 ${item.api || item.signal} 需要迁移验证`,
      details: {
        kind: item.kind,
        signal: item.signal,
        api: item.api,
        name: item.name || "",
        sourcePattern: item.sourcePattern || "",
        topics: item.topics || [],
        migrationRisk: item.migrationRisk || "",
        migrationAction: item.migrationAction || "",
        ...(item.details || {})
      }
    })),
    reason: "Android 生物认证、Keystore、EncryptedSharedPreferences 和加密 primitive 经常承载登录态、支付凭据、token、本地敏感数据和密钥失效策略；迁移到鸿蒙时如果只看账号 SDK 或普通依赖，会漏掉用户认证回退、密钥别名/用途、算法兼容、安全存储升级和真机认证失败路径。",
    recommendation: "为每个生物认证、Keystore、加密存储和 crypto 信号建立鸿蒙侧用户认证、HUKS/密钥管理、安全存储或加密框架替代方案，逐项验证授权/取消/锁定、密钥生成/失效、token 迁移、算法测试向量和目标真机兼容。",
    impact: { migration: true, submission: true, deviceTesting: true },
    properties: { sourcePlatform: "android", inventory: "security_auth_keystore_crypto" }
  },
  {
    id: "android.security_auth_validation_evidence",
    title: "Android 生物认证/Keystore/加密存储缺少本地可见闭环证据",
    severity: "high",
    area: "migration",
    sourceRefs: ["official.android_biometric_auth", "official.android_keystore", "official.androidx_security_crypto", "official.harmonyos_user_authentication", "official.harmonyos_huks", "official.developer_testing", "official.submit_app", "internal.sdk_risk_matrix", "repository.openharmony_huks_crypto_issue", "community.reddit_android_keystore_biometric"],
    when: (scan) => securityAuthValidationIssues(scan).length > 0,
    customEvidence: securityAuthValidationEvidence,
    reason: "Android 生物认证、Keystore、EncryptedSharedPreferences、Tink 和 crypto primitive 只能证明项目存在认证、密钥或安全存储入口；如果本地仓库看不到认证回调、认证器能力降级、密钥生命周期、密钥失效恢复、安全存储生命周期、算法测试向量、异常恢复或目标真机安全矩阵证据，迁移到鸿蒙侧用户认证、HUKS 或安全存储后容易在认证失败、密钥失效、token 迁移和算法兼容上返工。",
    recommendation: "补充或指向安全认证闭环证据：认证成功/失败/取消回调、canAuthenticate 降级、KeyStore alias 生成/读取/删除、KeyPermanentlyInvalidatedException/UserNotAuthenticatedException/InvalidKeyException 恢复、EncryptedSharedPreferences 读写/清理/迁移、crypto 测试向量、安全存储异常恢复和目标真机安全矩阵记录。",
    impact: { migration: true, submission: true, deviceTesting: true },
    properties: { sourcePlatform: "android", check: "security_auth_closure_evidence" }
  },
  {
    id: "android.share_intent_migration",
    title: "Android 分享 Intent/FileProvider 需要迁移验证清单",
    severity: "high",
    area: "migration",
    sourceRefs: ["official.android_sharing", "official.android_common_intents", "official.huawei_share_kit", "official.harmonyos_sdk", "official.developer_testing", "official.android_manifest", "repository.openharmony_docs_fileio_permission_issue", "community.reddit_android_share_fileprovider"],
    when: (scan) => (scan.androidShareIntents || []).length > 0,
    customEvidence: (scan) => (scan.androidShareIntents || []).map((item) => ({
      kind: "android.share_intent.signal",
      file: item.file,
      line: item.line,
      excerpt: item.excerpt,
      message: `Android 分享/系统 Intent ${item.action || item.sourcePattern || item.kind} 需要迁移验证`,
      details: {
        kind: item.kind,
        componentType: item.componentType,
        componentName: item.componentName,
        exported: item.exported || "",
        action: item.action || "",
        actions: item.actions || [],
        categories: item.categories || [],
        mimeType: item.mimeType || "",
        sourcePattern: item.sourcePattern || "",
        usesFileProvider: Boolean(item.usesFileProvider),
        grantsReadPermission: Boolean(item.grantsReadPermission),
        migrationRisk: item.migrationRisk || "",
        migrationAction: item.migrationAction || ""
      }
    })),
    reason: "Android 分享链路常由 ACTION_SEND/ACTION_SEND_MULTIPLE、Sharesheet、EXTRA_STREAM、FileProvider 和 URI 临时授权共同组成；迁移到鸿蒙时如果只看普通文件权限或 Provider，会漏掉分享入口、接收端兼容、MIME 类型和授权边界。",
    recommendation: "为每个分享入口和分享调用建立鸿蒙侧分享/接收替代方案，梳理 MIME 类型、附件大小、URI 授权、取消/失败/无接收端路径、接收端兼容和真机验证证据。",
    impact: { migration: true, submission: true, deviceTesting: true },
    properties: { sourcePlatform: "android", inventory: "share_intent_fileprovider" }
  },
  {
    id: "android.share_intent_validation_evidence",
    title: "Android 分享/系统 Intent 缺少本地可见闭环证据",
    severity: "high",
    area: "migration",
    sourceRefs: ["official.android_sharing", "official.android_common_intents", "official.huawei_share_kit", "official.harmonyos_sdk", "official.developer_testing", "official.android_manifest", "repository.openharmony_docs_fileio_permission_issue", "community.reddit_android_share_fileprovider"],
    when: (scan) => shareIntentValidationIssues(scan).length > 0,
    customEvidence: shareIntentValidationEvidence,
    reason: "Android 分享链路中的 ACTION_SEND/ACTION_SEND_MULTIPLE、Sharesheet、EXTRA_STREAM、FileProvider、URI 授权和分享接收入口只能证明项目有分享入口；如果本地仓库看不到无接收端降级、分享取消/失败回调、接收 payload 解析、URI 授权生命周期、MIME/大小校验、多附件处理或目标真机分享矩阵，迁移到鸿蒙侧分享、分享接收或文件共享后容易在取消、失败、接收端兼容和授权边界上返工。",
    recommendation: "补充或指向分享/系统 Intent 闭环证据：无可用接收端降级、分享完成/取消/失败回调、ACTION_SEND/ACTION_SEND_MULTIPLE 接收 payload 解析、FileProvider/ClipData/URI 临时授权和撤销、MIME/文件大小校验、多附件处理，以及文本、链接、单附件、多附件、无接收端、取消和接收端失败目标真机矩阵。",
    impact: { migration: true, submission: true, deviceTesting: true },
    properties: { sourcePlatform: "android", check: "share_intent_closure_evidence" }
  },
  {
    id: "identity.account_auth_migration",
    title: "账号登录/OAuth 依赖和回跳需要专项迁移方案",
    severity: "high",
    area: "migration",
    sourceRefs: ["official.android_credential_manager", "official.huawei_account_kit", "official.harmonyos_sdk", "official.submit_app", "official.developer_testing", "internal.sdk_risk_matrix", "community.v2ex_iap_account", "community.reddit_android_auth_credential_manager"],
    when: (scan) => accountAuthDependencies(scan).length > 0 || accountAuthDeepLinks(scan).length > 0 || (scan.capabilities || []).includes("账号登录"),
    evidenceKinds: ["capability.account_auth", "capability.from_dependency"],
    evidenceFilter: (item) => item.kind !== "capability.from_dependency" || item.details?.dependencyKind === "account_auth" || item.details?.capability === "账号登录",
    customEvidence: (scan) => [
      ...accountAuthDependencies(scan).map((item) => ({
        kind: "identity.account_auth_sdk",
        file: item.file,
        line: item.line,
        excerpt: item.name,
        message: `检测到账号登录/OAuth 依赖 ${item.name}`,
        details: {
          dependency: item.name,
          provider: item.vendor || "",
          dependencyKind: item.kind,
          matrixId: item.matrixId || "",
          riskKind: item.riskKind || "",
          topics: item.topics || [],
          recommendation: item.recommendation || ""
        }
      })),
      ...accountAuthDeepLinks(scan).map((item) => ({
        kind: "identity.account_auth_callback",
        file: item.file,
        line: item.line,
        excerpt: item.excerpt,
        message: `检测到账号登录/OAuth 回跳入口 ${item.scheme || "intent"}://${item.host || item.componentName}`,
        details: {
          componentType: item.componentType,
          componentName: item.componentName,
          scheme: item.scheme || "",
          host: item.host || "",
          path: item.path || "",
          pathPrefix: item.pathPrefix || "",
          pathPattern: item.pathPattern || "",
          autoVerify: Boolean(item.autoVerify),
          browsable: Boolean(item.browsable),
          migrationRisk: item.migrationRisk || ""
        }
      })),
      ...accountAuthArktsApiUsages(scan).map((item) => ({
        kind: "identity.account_auth_arkts_api",
        file: item.file,
        line: item.line,
        excerpt: item.excerpt,
        message: `检测到 ArkTS 账号登录 API ${item.module || item.symbol || item.capability}`,
        details: {
          capability: item.capability,
          category: item.category,
          apiKind: item.apiKind,
          module: item.module || "",
          symbol: item.symbol || "",
          topics: item.topics || []
        }
      }))
    ],
    reason: "账号登录和 OAuth 迁移会牵涉账号提供方、授权范围、回调链接、token/session 生命周期、退出与撤销授权、隐私披露和真机登录稳定性；如果只把相关 SDK 当普通依赖，迁移排期和上架材料会漏项。",
    recommendation: "为每个账号 SDK 或登录回跳建立账号提供方替代方案，梳理 OAuth callback、授权范围、用户资料字段、token/session 刷新、退出/撤销授权、弱网取消和真机登录验收用例。",
    impact: { migration: true, submission: true, deviceTesting: true },
    properties: { sourcePlatform: "android_or_cross_platform", inventory: "account_auth_oauth" }
  },
  {
    id: "identity.account_auth_validation_evidence",
    title: "账号登录/OAuth 缺少本地可见闭环证据",
    severity: "high",
    area: "migration",
    sourceRefs: ["official.android_credential_manager", "official.huawei_account_kit", "official.submit_app", "official.developer_testing", "internal.sdk_risk_matrix", "community.reddit_android_auth_credential_manager"],
    when: (scan) => accountAuthValidationIssues(scan).length > 0,
    customEvidence: accountAuthValidationEvidence,
    reason: "账号 SDK 依赖或 OAuth 回跳只能证明存在登录入口；如果本地仓库看不到 ID token/auth code/access token、token/session、服务端校验、退出登录或撤销授权信号，账号迁移和真机验收阶段很容易返工。",
    recommendation: "补充或指向账号登录闭环证据：授权结果处理、ID token/auth code/access token 服务端校验、session 刷新与过期、退出登录、撤销授权、弱网取消和多设备真机验收。",
    impact: { migration: true, submission: true, deviceTesting: true },
    properties: { dependencyKind: "account_auth", check: "account_auth_closure_evidence" }
  },
  {
    id: "android.notification_push_migration",
    title: "Android 通知/推送链路需要专项迁移方案",
    severity: "high",
    area: "migration",
    sourceRefs: ["official.android_permissions", "official.android_manifest", "official.firebase_fcm_android_receive", "official.harmonyos_sdk", "official.developer_testing", "internal.sdk_risk_matrix", "community.itying_android_push_permission", "community.reddit_android_fcm_notification_delivery"],
    when: (scan) => androidOnlyNotificationSignals(scan).length > 0,
    customEvidence: (scan) => androidOnlyNotificationSignals(scan).map((item) => ({
      kind: "android.notification_push.signal",
      file: item.file,
      line: item.line,
      excerpt: item.excerpt || item.name,
      message: `Android 通知/推送信号 ${item.name} 需要迁移方案`,
      details: {
        kind: item.kind,
        signal: item.signal,
        name: item.name,
        migrationRisk: item.migrationRisk,
        migrationAction: item.migrationAction,
        ...(item.details || {})
      }
    })),
    reason: "Android 通知/推送通常横跨运行时通知权限、厂商或第三方推送 SDK、Service/Receiver 回调、离线消息、点击跳转和前后台生命周期；迁移到鸿蒙时不能只把它当成普通依赖或普通组件处理。",
    recommendation: "逐项拆解通知授权、推送 SDK 替代、消息到达、展示样式、点击跳转、关闭通知后的降级、离线和弱网行为，并在目标真机保存可复现验证证据。",
    impact: { migration: true, submission: true, deviceTesting: true },
    properties: { sourcePlatform: "android", inventory: "notification_push" }
  },
  {
    id: "android.notification_push_validation_evidence",
    title: "Android 通知/推送缺少本地可见闭环证据",
    severity: "high",
    area: "migration",
    sourceRefs: ["official.android_permissions", "official.android_manifest", "official.firebase_fcm_android_receive", "official.developer_testing", "internal.sdk_risk_matrix", "community.itying_android_push_permission", "community.reddit_android_fcm_notification_delivery"],
    when: (scan) => androidNotificationPushValidationIssues(scan).length > 0,
    customEvidence: androidNotificationPushValidationEvidence,
    reason: "通知权限、push 组件或推送 SDK 只能证明项目有通知/推送入口；如果本地仓库看不到交付信号、权限/生命周期/幂等等韧性治理信号和目标真机矩阵证据，迁移到鸿蒙后到达、展示、点击和异常降级验收很容易返工。",
    recommendation: "补充或指向通知/推送韧性闭环证据：push token 注册、刷新、后端绑定/解绑，前后台消息接收，通知渠道、展示和点击跳转，关闭通知降级，重复消息幂等，离线/弱网重试，点击参数校验和目标真机矩阵记录。",
    impact: { migration: true, submission: true, deviceTesting: true },
    properties: { sourcePlatform: "android", check: "notification_push_closure_evidence" }
  },
  {
    id: "arkts.notification_push_validation_evidence",
    title: "ArkTS 通知/推送缺少本地可见闭环证据",
    severity: "high",
    area: "migration",
    sourceRefs: ["official.harmonyos_sdk", "official.developer_testing", "official.submit_app", "community.itying_android_push_permission"],
    when: (scan) => arktsNotificationPushValidationIssues(scan).length > 0,
    customEvidence: arktsNotificationPushValidationEvidence,
    reason: "ArkTS Notification Kit 或 notificationManager 调用只能证明项目有通知授权、发布或推送入口；如果本地仓库看不到通知授权状态处理、发布/展示、点击跳转、关闭通知降级和目标真机矩阵证据，迁移和上架前仍然需要人工补齐可复核闭环。",
    recommendation: "补充或指向 ArkTS 通知/推送闭环证据：isNotificationEnabled/requestEnableNotification 的状态处理、通知发布/展示、点击或取消路由、关闭通知降级、离线弱网和目标真机矩阵记录。",
    impact: { migration: true, submission: true, deviceTesting: true },
    properties: { sourceLanguage: "arkts", check: "notification_push_closure_evidence" }
  },
  {
    id: "android.provider_data_boundary_migration",
    title: "Android Provider 数据边界需要迁移方案",
    severity: "high",
    area: "migration",
    sourceRefs: ["official.android_manifest", "official.android_permissions", "official.harmonyos_sdk", "official.developer_testing", "community.csdn_android_harmony_migration", "repository.openharmony_docs_fileio_permission_issue"],
    when: (scan) => (scan.androidProviderBoundaries || []).length > 0,
    customEvidence: (scan) => (scan.androidProviderBoundaries || []).map((item) => ({
      kind: "android.provider.boundary",
      file: item.file,
      line: item.line,
      excerpt: item.excerpt || item.name,
      message: `Android Provider ${item.name} 需要数据边界迁移方案`,
      details: {
        name: item.name,
        authorities: item.authorities,
        exported: item.exported || "",
        readPermission: item.readPermission || "",
        writePermission: item.writePermission || "",
        grantUriPermissions: item.grantUriPermissions || "",
        grantUriPermissionCount: item.grantUriPermissionCount || 0,
        pathPermissionCount: item.pathPermissionCount || 0,
        migrationRisk: item.migrationRisk,
        migrationAction: item.migrationAction
      }
    })),
    reason: "Android ContentProvider 往往承担跨组件或跨应用数据共享、文件暴露、URI 临时授权和读写权限边界；迁移到鸿蒙时需要明确数据范围、调用方、授权模型、隐私材料和真机验证路径。",
    recommendation: "逐个 Provider 拆解 authorities、数据类型、读写调用方、URI 授权、path-permission 和撤销路径，并映射到鸿蒙侧存储、共享、权限或业务 API 替代方案。",
    impact: { migration: true, submission: true, deviceTesting: true },
    properties: { sourcePlatform: "android", inventory: "provider_data_boundary" }
  },
  {
    id: "android.storage_file_migration",
    title: "Android 存储/文件访问需要专项迁移方案",
    severity: "high",
    area: "migration",
    sourceRefs: ["official.android_permissions", "official.android_manifest", "official.harmonyos_sdk", "official.developer_testing", "official.submit_app", "internal.sdk_risk_matrix", "repository.openharmony_docs_fileio_permission_issue", "community.itying_flutter_image_picker_permission"],
    when: (scan) => androidOnlyStorageSignals(scan).length > 0,
    customEvidence: (scan) => androidOnlyStorageSignals(scan).map((item) => ({
      kind: "android.storage_file.signal",
      file: item.file,
      line: item.line,
      excerpt: item.excerpt || item.name,
      message: `Android 存储/文件信号 ${item.name} 需要迁移方案`,
      details: {
        kind: item.kind,
        signal: item.signal,
        name: item.name,
        topics: item.topics || [],
        migrationRisk: item.migrationRisk,
        migrationAction: item.migrationAction,
        ...(item.details || {})
      }
    })),
    reason: "Android 外部存储、媒体访问、文件依赖和 Provider URI 分享在迁移时会同时影响权限、隐私材料、沙箱路径、导入导出、分享撤销和真机行为，不能只作为普通文件能力提示处理。",
    recommendation: "逐项拆解存储权限、数据类型、文件来源/去向、Provider URI 分享、第三方文件依赖和异常路径，映射到鸿蒙侧文件沙箱、Picker、相册、导入导出或共享替代方案。",
    impact: { migration: true, submission: true, deviceTesting: true },
    properties: { sourcePlatform: "android", inventory: "storage_file" }
  },
  {
    id: "android.storage_file_validation_evidence",
    title: "Android 存储/文件缺少本地可见读写闭环证据",
    severity: "high",
    area: "migration",
    sourceRefs: ["official.android_permissions", "official.android_manifest", "official.harmonyos_sdk", "official.developer_testing", "official.submit_app", "internal.sdk_risk_matrix", "repository.openharmony_docs_fileio_permission_issue", "community.itying_flutter_image_picker_permission"],
    when: (scan) => androidStorageFileValidationIssues(scan).length > 0,
    customEvidence: androidStorageFileValidationEvidence,
    reason: "Android 存储权限、Provider URI 分享和文件/媒体依赖只能证明项目存在文件入口；如果本地仓库看不到 Content URI 读写、应用私有或 MediaStore scoped 写入、URI 权限生命周期、Provider 授权处理、MIME/大小校验或导入导出错误恢复证据，迁移到鸿蒙侧沙箱、Picker、相册、共享或上传下载链路后容易在权限、取消、失败重试和隐私材料上返工。",
    recommendation: "补充或指向存储/文件闭环证据：ContentResolver 输入/输出流、应用私有目录或 MediaStore scoped 写入、URI 持久化授权与撤销、FileProvider/ClipData 授权、MIME/大小校验、导入导出异常恢复和目标真机记录。",
    impact: { migration: true, submission: true, deviceTesting: true },
    properties: { sourcePlatform: "android", check: "storage_file_read_write_closure_evidence" }
  },
  {
    id: "arkts.storage_file_validation_evidence",
    title: "ArkTS 文件/媒体访问缺少本地可见读写闭环证据",
    severity: "high",
    area: "migration",
    sourceRefs: ["official.harmonyos_sdk", "official.developer_testing", "official.submit_app", "repository.openharmony_docs_fileio_permission_issue", "community.itying_flutter_image_picker_permission"],
    when: (scan) => arktsStorageFileValidationIssues(scan).length > 0,
    customEvidence: arktsStorageFileValidationEvidence,
    reason: "ArkTS fs、file picker、photoAccessHelper 或媒体库调用只能证明项目存在文件/媒体访问入口；如果本地仓库看不到沙箱读写、Picker 结果处理、MIME/大小校验、取消/权限拒绝/失败恢复证据，迁移和上架前仍容易在导入导出、上传下载、隐私材料和真机权限路径上返工。",
    recommendation: "补充或指向 ArkTS 文件/媒体访问闭环证据：沙箱文件读写、Picker/媒体库选择结果处理、MIME/大小/文件名校验、取消/权限拒绝/空间不足/失败恢复、目标真机记录和隐私材料同步。",
    impact: { migration: true, submission: true, deviceTesting: true },
    properties: { sourceLanguage: "arkts", check: "storage_file_read_write_closure_evidence" }
  },
  {
    id: "permission.sensitive",
    title: "敏感权限需要上架前解释",
    severity: "high",
    area: "submission",
    sourceRefs: ["official.module_config", "official.submit_app", "community.v2ex_review_friction"],
    when: (scan) => (scan.permissionDetails || []).some((item) => isHarmonyPermissionDetail(item) && item.sensitivity !== "normal"),
    evidenceKinds: ["permission.detected", "permission.used_scene"],
    evidenceFilter: (item) => (item.details?.platform || "harmonyos") !== "android" && item.details?.sensitivity !== "normal",
    reason: "权限声明会直接影响上架审核，敏感权限若缺少用途说明容易被要求整改。",
    recommendation: "为每个 requestPermissions 权限补齐用途、触发场景、用户可控性和隐私政策说明。",
    impact: { migration: false, submission: true, deviceTesting: true }
  },
  {
    id: "permission.sensitive_missing_metadata",
    title: "敏感权限缺少 reason 或 usedScene",
    severity: "high",
    area: "submission",
    sourceRefs: ["official.module_config", "official.submit_app", "community.v2ex_review_friction"],
    when: (scan) => scan.permissionDetails.some((item) => isHarmonyPermissionDetail(item) && item.sensitivity !== "normal" && (!item.reason || !item.usedSceneWhen || item.usedSceneAbilities.length === 0)),
    evidenceKinds: ["permission.detected"],
    customEvidence: (scan) => {
      const missing = scan.permissionDetails.filter((item) => isHarmonyPermissionDetail(item) && item.sensitivity !== "normal" && (!item.reason || !item.usedSceneWhen || item.usedSceneAbilities.length === 0));
      return missing.map((item) => ({
        kind: "permission.missing_metadata",
        file: item.file,
        line: item.line,
        excerpt: item.name,
        message: `敏感权限 ${item.name} 缺少 reason 或 usedScene`,
        details: {
          permission: item.name,
          sensitivity: item.sensitivity,
          hasReason: Boolean(item.reason),
          hasUsedSceneWhen: Boolean(item.usedSceneWhen),
          hasUsedSceneAbilities: item.usedSceneAbilities.length > 0
        }
      }));
    },
    reason: "敏感权限如果缺少用途说明或使用场景，容易在上架审核、隐私说明和用户授权流程中产生返工。",
    recommendation: "为敏感权限补齐 reason、usedScene.abilities、usedScene.when，并同步隐私政策和权限弹窗说明。",
    impact: { migration: false, submission: true, deviceTesting: true },
    properties: { permissionSensitivity: "sensitive" }
  },
  {
    id: "permission.used_scene_ability_mismatch",
    title: "权限 usedScene 引用了不存在的 Ability",
    severity: "high",
    area: "submission",
    sourceRefs: ["official.module_config", "official.submit_app", "repository.openharmony_docs_permission_issue", "community.itying_permission_install_failure"],
    when: (scan) => scan.permissionDetails.some((item) => isHarmonyPermissionDetail(item) && (item.usedSceneUnknownAbilities || []).length > 0),
    customEvidence: (scan) => {
      const mismatches = scan.permissionDetails.filter((item) => isHarmonyPermissionDetail(item) && (item.usedSceneUnknownAbilities || []).length > 0);
      return mismatches.map((item) => ({
        kind: "permission.used_scene_ability_mismatch",
        file: item.file,
        line: item.line,
        excerpt: item.name,
        message: `权限 ${item.name} 的 usedScene.abilities 引用了不存在的 Ability: ${item.usedSceneUnknownAbilities.join(", ")}`,
        details: {
          permission: item.name,
          usedSceneAbilities: item.usedSceneAbilities || [],
          unknownAbilities: item.usedSceneUnknownAbilities || [],
          declaredAbilityNames: item.declaredAbilityNames || []
        }
      }));
    },
    reason: "usedScene.abilities 是权限用途和触发场景的关键审查线索；如果它引用了 module.json5 中不存在的 Ability，权限说明、授权弹窗、真机路径和审核材料都可能与真实入口不一致。",
    recommendation: "核对 requestPermissions.usedScene.abilities 与 module.abilities[*].name，修正拼写或补齐对应 Ability，并同步权限 reason、隐私材料和真机授权路径。",
    impact: { migration: false, submission: true, deviceTesting: true },
    properties: { configFile: "module.json5", configArea: "permission_used_scene" }
  },
  {
    id: "permission.used_scene_when_invalid",
    title: "权限 usedScene.when 取值非法",
    severity: "high",
    area: "submission",
    sourceRefs: ["official.module_config", "official.submit_app", "repository.openharmony_docs_permission_issue", "community.itying_permission_install_failure"],
    when: (scan) => scan.permissionDetails.some((item) => isHarmonyPermissionDetail(item) && item.usedSceneInvalidWhen),
    customEvidence: (scan) => {
      const invalid = scan.permissionDetails.filter((item) => isHarmonyPermissionDetail(item) && item.usedSceneInvalidWhen);
      return invalid.map((item) => ({
        kind: "permission.used_scene_when_invalid",
        file: item.file,
        line: item.line,
        excerpt: item.name,
        message: `权限 ${item.name} 的 usedScene.when 取值非法: ${item.usedSceneInvalidWhen}`,
        details: {
          permission: item.name,
          usedSceneWhen: item.usedSceneWhen || "",
          allowedValues: ["inuse", "always"]
        }
      }));
    },
    reason: "usedScene.when 约束权限使用场景；拼写错误或非平台取值会让权限说明、审核材料和真机授权路径失去可核对性。",
    recommendation: "将 requestPermissions.usedScene.when 修正为 inuse 或 always，并复核对应 Ability、reason、隐私材料和真机授权触发路径。",
    impact: { migration: false, submission: true, deviceTesting: true },
    properties: { configFile: "module.json5", configArea: "permission_used_scene" }
  },
  {
    id: "submission.privacy_material_missing",
    title: "存在敏感权限/能力但缺少隐私材料线索",
    severity: "high",
    area: "submission",
    sourceRefs: ["official.submit_app", "community.v2ex_review_friction", "community.v2ex_listing_failure"],
    when: (scan) => hasPrivacySensitiveSurface(scan) && !hasPrivacyMaterial(scan),
    customEvidence: privacyMaterialTriggerEvidence,
    reason: "敏感权限、定位、文件/相册、支付或 IAP 会触发隐私政策、个人信息处理说明和审核材料要求；仓库内没有可识别材料会增加上架返工概率。",
    recommendation: "补充隐私政策或个人信息保护材料文件，并确保权限用途、采集范围、第三方 SDK、支付/IAP 场景与应用内说明一致。",
    impact: { migration: false, submission: true, deviceTesting: false },
    properties: { material: "privacy_policy" }
  },
  {
    id: "submission.privacy_material_incomplete",
    title: "隐私材料未覆盖扫描到的敏感面",
    severity: "high",
    area: "submission",
    sourceRefs: ["official.submit_app", "community.v2ex_review_friction", "community.v2ex_listing_failure"],
    when: (scan) => hasPrivacyMaterial(scan) && missingPrivacyTopics(scan).length > 0,
    customEvidence: privacyMaterialIncompleteEvidence,
    reason: "仓库内虽然存在隐私材料，但内容没有覆盖扫描到的敏感权限、支付/IAP、定位、文件/相册或第三方 SDK 主题，仍可能造成上架材料返工。",
    recommendation: "补充隐私材料内容，逐项说明权限用途、数据类型、第三方 SDK、支付/IAP 场景、用户控制方式和撤回方式。",
    impact: { migration: false, submission: true, deviceTesting: false },
    properties: { material: "privacy_policy", check: "topic_coverage" }
  },
  {
    id: "submission.sdk_disclosure_incomplete",
    title: "隐私材料缺少第三方 SDK 具名披露",
    severity: "high",
    area: "submission",
    sourceRefs: ["official.submit_app", "internal.sdk_risk_matrix", "community.v2ex_review_friction", "community.v2ex_listing_failure"],
    when: (scan) => hasPrivacyMaterial(scan) && missingSdkDisclosures(scan).length > 0,
    customEvidence: sdkDisclosureIncompleteEvidence,
    reason: "隐私材料只写“第三方 SDK”或泛化数据处理主题，不能直接证明具体依赖、供应商、用途和数据主题已经进入上架/合规复核清单。",
    recommendation: "把缺失的 SDK/供应商名称、用途、处理的数据主题、共享方式和用户控制方式补进隐私材料，并与第三方 SDK 清单保持一致。",
    impact: { migration: false, submission: true, deviceTesting: false },
    properties: { material: "privacy_policy", check: "sdk_named_disclosure" }
  },
  {
    id: "submission.sdk_disclosure_topic_incomplete",
    title: "第三方 SDK 披露缺少用途/数据主题",
    severity: "high",
    area: "submission",
    sourceRefs: ["official.submit_app", "internal.sdk_risk_matrix", "community.v2ex_review_friction", "community.v2ex_listing_failure"],
    when: (scan) => hasPrivacyMaterial(scan) && missingSdkDisclosureTopics(scan).length > 0,
    customEvidence: sdkDisclosureTopicIncompleteEvidence,
    reason: "隐私材料已经写出 SDK/供应商名称，仍需要把该 SDK 对应的使用目的、数据主题或处理场景绑定到具体 SDK 披露项，否则上架/合规复核无法直接核对材料质量。",
    recommendation: "按 missingTopics 逐项补齐已具名 SDK 的用途、处理的数据主题、共享方式和用户控制方式；如果主题只在文档其他位置出现，应移动或补充到该 SDK 披露项附近。",
    impact: { migration: false, submission: true, deviceTesting: false },
    properties: { material: "privacy_policy", check: "sdk_disclosure_topics" }
  },
  {
    id: "submission.sdk_disclosure_table_incomplete",
    title: "第三方 SDK 披露表格缺少关键列",
    severity: "high",
    area: "submission",
    sourceRefs: ["official.submit_app", "internal.sdk_risk_matrix", "community.v2ex_review_friction", "community.v2ex_listing_failure"],
    when: (scan) => hasPrivacyMaterial(scan) && sdkDisclosureTableIssues(scan).length > 0,
    customEvidence: sdkDisclosureTableIncompleteEvidence,
    reason: "第三方 SDK 清单表格需要让上架/合规负责人逐项核对 SDK 名称、用途、数据类型和共享方式；缺少关键列会让材料无法直接复核。",
    recommendation: "补齐 SDK 披露表格的用途/目的、数据类型/个人信息类型和共享/提供方式列，并为每个 SDK 行填写对应内容。",
    impact: { migration: false, submission: true, deviceTesting: false },
    properties: { material: "privacy_policy", check: "sdk_disclosure_table_columns" }
  },
  {
    id: "submission.sdk_disclosure_table_cell_incomplete",
    title: "第三方 SDK 披露表格关键单元格为空",
    severity: "high",
    area: "submission",
    sourceRefs: ["official.submit_app", "internal.sdk_risk_matrix", "community.v2ex_review_friction", "community.v2ex_listing_failure"],
    when: (scan) => hasPrivacyMaterial(scan) && sdkDisclosureTableCellIssues(scan).length > 0,
    customEvidence: sdkDisclosureTableCellIncompleteEvidence,
    reason: "第三方 SDK 清单即使表头完整，如果某个 SDK 行的数据类型、共享方式或其他关键单元格为空，仍无法让上架/合规负责人逐项核对材料内容。",
    recommendation: "逐行补齐 SDK 名称、用途/目的、数据类型/个人信息类型和共享/提供方式，确保空白单元格有明确内容或可审查说明。",
    impact: { migration: false, submission: true, deviceTesting: false },
    properties: { material: "privacy_policy", check: "sdk_disclosure_table_cells" }
  },
  {
    id: "submission.sdk_disclosure_table_vague_cell",
    title: "第三方 SDK 披露表格关键单元格不可审查",
    severity: "high",
    area: "submission",
    sourceRefs: ["official.submit_app", "internal.sdk_risk_matrix", "community.v2ex_review_friction", "community.v2ex_listing_failure"],
    when: (scan) => hasPrivacyMaterial(scan) && sdkDisclosureTableVagueCellIssues(scan).length > 0,
    customEvidence: sdkDisclosureTableVagueCellEvidence,
    reason: "第三方 SDK 清单即使关键单元格非空，如果只写必要信息、相关数据、见隐私政策或 N/A 等占位内容，仍无法让上架/合规负责人逐项核对用途、数据类型和共享方式。",
    recommendation: "把不可审查的占位或泛化单元格改成可复核描述，明确每个 SDK 的具体用途、处理的数据类型、共享对象和处理方式。",
    impact: { migration: false, submission: true, deviceTesting: false },
    properties: { material: "privacy_policy", check: "sdk_disclosure_table_vague_cells" }
  },
  {
    id: "submission.sdk_disclosure_table_copy_paste",
    title: "第三方 SDK 披露表格多行疑似复制粘贴",
    severity: "high",
    area: "submission",
    sourceRefs: ["official.submit_app", "internal.sdk_risk_matrix", "community.v2ex_review_friction", "community.v2ex_listing_failure"],
    when: (scan) => hasPrivacyMaterial(scan) && sdkDisclosureTableCopyPasteIssues(scan).length > 0,
    customEvidence: sdkDisclosureTableCopyPasteEvidence,
    reason: "第三方 SDK 清单中不同 SDK 行如果完全复用同一套用途、数据类型和共享方式，虽然表格非空，也可能只是模板复制，无法证明每个 SDK 的真实处理边界已经逐项复核。",
    recommendation: "逐行核对重复披露签名涉及的 SDK，确认每个 SDK 的用途、处理的数据类型、共享对象和处理方式与工程依赖、供应商能力和实际业务场景一一对应。",
    impact: { migration: false, submission: true, deviceTesting: false },
    properties: { material: "privacy_policy", check: "sdk_disclosure_table_copy_paste" }
  },
  {
    id: "submission.sdk_disclosure_table_duplicate_row",
    title: "同一 SDK 披露表格行重复",
    severity: "medium",
    area: "submission",
    sourceRefs: ["official.submit_app", "internal.sdk_risk_matrix", "community.v2ex_review_friction", "community.v2ex_listing_failure"],
    when: (scan) => hasPrivacyMaterial(scan) && sdkDisclosureTableDuplicateRowIssues(scan).length > 0,
    customEvidence: sdkDisclosureTableDuplicateRowEvidence,
    reason: "同一个 SDK 在结构化清单中重复出现且披露内容完全一致，虽然不构成冲突，但会让上架/合规负责人难以判断唯一维护来源，并增加旧模板残留或后续漏改风险。",
    recommendation: "合并重复 SDK 行，或保留必要重复时补充清晰场景/材料来源说明，确保隐私政策、第三方 SDK 清单和补充材料只有一个可维护口径。",
    impact: { migration: false, submission: true, deviceTesting: false },
    properties: { material: "privacy_policy", check: "sdk_disclosure_table_duplicate_rows" }
  },
  {
    id: "submission.sdk_disclosure_table_vendor_mismatch",
    title: "第三方 SDK 披露表格供应商列与工程依赖不一致",
    severity: "high",
    area: "submission",
    sourceRefs: ["official.submit_app", "internal.sdk_risk_matrix", "community.v2ex_review_friction", "community.v2ex_listing_failure"],
    when: (scan) => hasPrivacyMaterial(scan) && sdkDisclosureTableVendorMismatchIssues(scan).length > 0,
    customEvidence: sdkDisclosureTableVendorMismatchEvidence,
    reason: "第三方 SDK 清单如果已经填写供应商/厂商列，该值应能和工程依赖、SDK 矩阵供应商或别名互相印证；供应商列写错会让材料行无法稳定绑定到真实 SDK 提供方。",
    recommendation: "核对供应商列、SDK 名称、工程依赖和 SDK 矩阵候选；把供应商值改成能支撑逐项复核的实际 SDK 提供方，或补充人工复核说明。",
    impact: { migration: false, submission: true, deviceTesting: false },
    properties: { material: "privacy_policy", check: "sdk_disclosure_table_vendor_alignment" }
  },
  {
    id: "submission.sdk_disclosure_table_conflict",
    title: "同一 SDK 披露表格内容不一致",
    severity: "high",
    area: "submission",
    sourceRefs: ["official.submit_app", "internal.sdk_risk_matrix", "community.v2ex_review_friction", "community.v2ex_listing_failure"],
    when: (scan) => hasPrivacyMaterial(scan) && sdkDisclosureTableConflictIssues(scan).length > 0,
    customEvidence: sdkDisclosureTableConflictEvidence,
    reason: "同一个 SDK 在多张表或多行材料中出现不同用途、数据类型或共享方式，会让上架/合规负责人无法判断哪一份材料代表真实处理口径。",
    recommendation: "统一同一 SDK 在隐私政策、第三方 SDK 清单和补充材料中的用途、数据类型和共享方式；保留必要差异时应拆分场景并给出明确说明。",
    impact: { migration: false, submission: true, deviceTesting: false },
    properties: { material: "privacy_policy", check: "sdk_disclosure_table_conflicts" }
  },
  {
    id: "submission.sdk_disclosure_table_dependency_mismatch",
    title: "SDK 披露表格与工程依赖不一致",
    severity: "high",
    area: "submission",
    sourceRefs: ["official.submit_app", "internal.sdk_risk_matrix", "community.v2ex_review_friction", "community.v2ex_listing_failure"],
    when: (scan) => hasPrivacyMaterial(scan) && sdkDisclosureTableDependencyIssues(scan).length > 0,
    customEvidence: sdkDisclosureTableDependencyMismatchEvidence,
    reason: "第三方 SDK 清单应能和工程依赖互相核对；工程已集成但表格缺行，或表格存在本地依赖证据未支撑的 SDK 行，都可能说明材料漏写、陈旧或依赖扫描范围需要复核。",
    recommendation: "核对 SDK 表格、oh-package/package/Gradle/pubspec 依赖和实际集成路径；补齐缺失表格行，或解释/删除未被本地工程依赖支撑的 SDK 披露行。",
    impact: { migration: false, submission: true, deviceTesting: false },
    properties: { material: "privacy_policy", check: "sdk_disclosure_table_dependency_alignment" }
  },
  {
    id: "submission.sdk_disclosure_table_ambiguous",
    title: "SDK 披露表格一行命中多个工程依赖",
    severity: "high",
    area: "submission",
    sourceRefs: ["official.submit_app", "internal.sdk_risk_matrix", "community.v2ex_review_friction", "community.v2ex_listing_failure"],
    when: (scan) => hasPrivacyMaterial(scan) && sdkDisclosureTableAmbiguityIssues(scan).length > 0,
    customEvidence: sdkDisclosureTableAmbiguityEvidence,
    reason: "第三方 SDK 清单应把用途、数据类型和共享方式稳定绑定到具体 SDK；一行混写多个工程依赖会让上架/合规负责人无法判断每个 SDK 分别处理哪些数据。",
    recommendation: "把同一行中的多个 SDK 拆成独立表格行，或补充每个 SDK 各自的用途、数据类型、共享方式和用户控制说明。",
    impact: { migration: false, submission: true, deviceTesting: false },
    properties: { material: "privacy_policy", check: "sdk_disclosure_table_ambiguity" }
  },
  {
    id: "submission.sdk_disclosure_table_topic_mismatch",
    title: "SDK 披露表格主题与工程证据不一致",
    severity: "high",
    area: "submission",
    sourceRefs: ["official.submit_app", "internal.sdk_risk_matrix", "community.v2ex_review_friction", "community.v2ex_listing_failure"],
    when: (scan) => hasPrivacyMaterial(scan) && sdkDisclosureTableTopicIssues(scan).length > 0,
    customEvidence: sdkDisclosureTableTopicMismatchEvidence,
    reason: "第三方 SDK 清单行即使能匹配工程依赖，也需要核对用途/数据主题是否被本地工程证据和依赖矩阵支撑；表格行多写无工程证据主题或漏写依赖要求主题，会让上架材料与真实实现脱节。",
    recommendation: "逐行核对 SDK 表格的用途、数据类型和共享方式；删除或解释无工程证据支撑的主题，并补齐依赖矩阵要求的用途/数据主题。",
    impact: { migration: false, submission: true, deviceTesting: false },
    properties: { material: "privacy_policy", check: "sdk_disclosure_table_topics" }
  },
  {
    id: "webview.detected",
    title: "WebView 混合栈需要专项验证",
    severity: "critical",
    area: "migration",
    sourceRefs: ["official.developer_testing", "community.v2ex_review_friction", "repository.flutter_packages", "repository.flutter_flutter"],
    when: (scan) => scan.capabilities.includes("WebView"),
    evidenceKinds: ["capability.webview", "capability.from_dependency"],
    evidenceFilter: (item) => item.kind !== "capability.from_dependency" || item.details?.capability === "WebView",
    reason: "WebView 在鸿蒙迁移中常见白屏、跳转、文件上传、登录态和支付回调差异。",
    recommendation: "建立 WebView 专项测试页，覆盖登录态、跳转、白屏、文件上传、JSBridge 和支付回调。",
    impact: { migration: true, submission: false, deviceTesting: true }
  },
  {
    id: "commercial.iap",
    title: "IAP/订阅需要提前跑通沙盒和商户流程",
    severity: "critical",
    area: "commercial",
    sourceRefs: ["official.submit_app", "official.huawei_iap", "official.android_play_billing", "community.v2ex_iap_account"],
    when: (scan) => scan.capabilities.includes("IAP/订阅"),
    evidenceKinds: ["capability.iap", "capability.from_dependency"],
    evidenceFilter: (item) => item.kind !== "capability.from_dependency" || item.details?.capability === "IAP/订阅",
    reason: "涉及虚拟商品、会员或订阅时，IAP、证书、profile、沙盒、回调和商户流程会成为上线阻塞。",
    recommendation: "在开发主线前单独跑通 IAP 沙盒，记录证书、profile、商品、回调、异常码和退款流程。",
    impact: { migration: false, submission: true, deviceTesting: true }
  },
  {
    id: "commercial.iap_validation_evidence",
    title: "IAP 购买闭环缺少本地可见校验证据",
    severity: "high",
    area: "commercial",
    sourceRefs: ["official.submit_app", "official.huawei_iap", "official.android_play_billing", "community.v2ex_iap_account"],
    when: (scan) => androidIapValidationIssues(scan).length > 0,
    customEvidence: iapValidationEvidence,
    reason: "Android BillingClient/IAP 依赖只是商业化入口；如果本地仓库看不到购买确认、消耗、purchaseToken、服务端校验、恢复购买或权益发放信号，迁移和上架验收阶段很容易返工。",
    recommendation: "补充或指向 IAP 购买闭环证据：购买确认/消耗、purchaseToken 服务端校验、权益发放、恢复购买、退款和异常重试，并把沙盒验收结果纳入商业化材料。",
    impact: { migration: false, submission: true, deviceTesting: true },
    properties: { dependencyKind: "iap", check: "iap_purchase_closure_evidence" }
  },
  {
    id: "arkts.iap_validation_evidence",
    title: "ArkTS IAP 购买闭环缺少本地可见校验证据",
    severity: "high",
    area: "commercial",
    sourceRefs: ["official.submit_app", "official.harmonyos_iap_kit", "official.developer_testing", "community.v2ex_iap_account"],
    when: (scan) => arktsIapValidationIssues(scan).length > 0,
    customEvidence: arktsIapValidationEvidence,
    reason: "ArkTS IAPKit 的 createPurchase 等调用只能证明项目有购买入口；如果本地仓库看不到购买结果处理、确认/消耗、订单或票据服务端校验、权益发放、恢复购买、退款订阅治理和沙盒/真机矩阵，迁移与上架验收仍容易阻塞。",
    recommendation: "补充或指向 ArkTS IAP 购买闭环证据：商品/订单上下文、购买结果、确认或消耗、purchaseToken/orderId 服务端校验、权益发放、恢复购买、退款订阅和沙盒/目标真机矩阵。",
    impact: { migration: false, submission: true, deviceTesting: true },
    properties: { dependencyKind: "iap", sourceLanguage: "arkts", check: "arkts_iap_purchase_closure_evidence" }
  },
  {
    id: "commercial.payment",
    title: "支付能力需要合规和回调验证",
    severity: "high",
    area: "commercial",
    sourceRefs: ["official.submit_app", "community.v2ex_iap_account", "internal.sdk_risk_matrix"],
    when: (scan) => scan.capabilities.includes("支付"),
    evidenceKinds: ["capability.payment", "capability.from_dependency"],
    evidenceFilter: (item) => item.kind !== "capability.from_dependency" || item.details?.capability === "支付",
    reason: "支付涉及业务资质、平台规则、回调安全、退款说明和审核材料。",
    recommendation: "明确支付场景是否属于实物/服务/虚拟商品，分别准备资质、条款、回调测试和截图材料。",
    impact: { migration: false, submission: true, deviceTesting: true }
  },
  {
    id: "dependency.payment_sdk",
    title: "第三方支付/IAP 依赖需要商业化专项预检",
    severity: "high",
    area: "commercial",
    sourceRefs: ["internal.sdk_risk_matrix", "official.submit_app", "official.huawei_iap", "official.android_play_billing", "community.v2ex_iap_account"],
    when: (scan) => scan.dependencyDetails.some((item) => item.kind === "payment" || item.kind === "iap"),
    evidenceKinds: ["dependency.detected", "capability.from_dependency"],
    evidenceFilter: (item) => ["payment", "iap"].includes(item.details?.dependencyKind),
    customEvidence: (scan) => scan.dependencyDetails
      .filter((item) => item.kind === "payment" || item.kind === "iap")
      .map((item) => ({
        kind: "dependency.payment_sdk",
        file: item.file,
        line: item.line,
        excerpt: item.name,
        message: `检测到 ${item.kind} 依赖 ${item.name}`,
        details: { dependency: item.name, dependencyKind: item.kind }
      })),
    reason: "支付/IAP 依赖会影响商户配置、平台规则、回调安全、商品权益和审核材料。",
    recommendation: "在主迁移前建立商业化接入清单：商户、证书、商品、沙盒、回调、退款、截图和条款说明。",
    impact: { migration: false, submission: true, deviceTesting: true },
    properties: { dependencyKind: "payment_or_iap" }
  },
  {
    id: "dependency.sdk_matrix_risk",
    title: "第三方 SDK 命中外置风险矩阵",
    severity: "high",
    area: "migration",
    sourceRefs: [
      "official.harmonyos_sdk",
      "official.submit_app",
      "official.developer_testing",
      "official.huawei_iap",
      "official.android_play_billing",
      "official.android_credential_manager",
      "official.huawei_account_kit",
      "official.android_camerax",
      "official.android_background_tasks",
      "official.android_workmanager",
      "official.android_ble_overview",
      "official.mlkit_barcode_scanning",
      "official.huawei_scan_kit",
      "official.android_biometric_auth",
      "official.android_keystore",
      "official.androidx_security_crypto",
      "official.harmonyos_user_authentication",
      "official.harmonyos_huks",
      "official.firebase_analytics_android",
      "official.firebase_crashlytics_android",
      "official.google_mobile_ads_android",
      "official.android_ad_id",
      "internal.sdk_risk_matrix",
      "repository.flutter_packages",
      "community.dcloud_uniapp",
      "community.reddit_android_auth_credential_manager",
      "community.reddit_android_photo_picker",
      "community.reddit_android_background_scheduling",
      "community.reddit_android_ble_nfc_barcode",
      "community.reddit_android_keystore_biometric",
      "community.reddit_android_analytics_ads_crash"
    ],
    when: (scan) => (scan.dependencyDetails || []).some((item) => item.source === "matrix"),
    customEvidence: (scan) => (scan.dependencyDetails || [])
      .filter((item) => item.source === "matrix")
      .map((item) => ({
        kind: "dependency.sdk_matrix",
        file: item.file,
        line: item.line,
        excerpt: item.name,
        message: `SDK 风险矩阵命中 ${item.name}`,
        details: {
          dependency: item.name,
          source: item.source,
          matrixId: item.matrixId,
          vendor: item.vendor,
          dependencyKind: item.kind,
          riskKind: item.riskKind,
          topics: item.topics,
          recommendation: item.recommendation
        }
      })),
    reason: "外置 SDK 风险矩阵命中的依赖通常对应支付、推送、地图、WebView 或文件/相册等迁移和上架高摩擦能力。",
    recommendation: "按矩阵建议逐项验证替代方案、权限/隐私披露、真机行为、商业化配置和上架材料。",
    impact: { migration: true, submission: true, deviceTesting: true },
    properties: { source: "sdk-risk-matrix" }
  },
  {
    id: "dependency.version_reproducibility",
    title: "依赖版本声明不可稳定复现",
    severity: "medium",
    area: "migration",
    sourceRefs: [
      "internal.sdk_risk_matrix",
      "official.harmonyos_sdk",
      "official.gradle_dependencies",
      "community.csdn_oh_package_dependency_management",
      "community.itying_oh_package_lock_changes"
    ],
    when: (scan) => (scan.dependencyDetails || []).some(hasDependencyVersionRisk),
    customEvidence: (scan) => (scan.dependencyDetails || [])
      .filter(hasDependencyVersionRisk)
      .map((item) => ({
        kind: "dependency.version_risk",
        file: item.file,
        line: item.line,
        excerpt: `${item.name}@${item.versionSpec || "unknown"}`,
        message: `依赖 ${item.name} 的版本声明不可稳定复现: ${item.versionSpec || "unknown"}`,
        details: {
          dependency: item.name,
          dependencyKind: item.kind,
          versionSpec: item.versionSpec,
          versionRisk: item.versionRisk
        }
      })),
    reason: "latest、通配符、范围版本、Git/HTTP 或本地路径依赖会让 CI、团队成员和迁移验证在不同时间解析到不同代码，增加复现和回滚成本。",
    recommendation: "迁移前锁定关键依赖版本，提交锁文件；对本地路径或远程引用依赖，改成可审计包版本或锁定提交哈希并记录来源。",
    impact: { migration: true, submission: false, deviceTesting: true },
    properties: { versionPolicy: "reproducibility" }
  },
  {
    id: "dependency.lockfile_coverage",
    title: "依赖清单缺少锁文件覆盖",
    severity: "medium",
    area: "migration",
    sourceRefs: [
      "official.harmonyos_sdk",
      "repository.harmonyos_samples",
      "official.npm_package_lock",
      "official.pnpm_install_lockfile",
      "official.yarn_lockfile",
      "official.dart_pub_lockfile",
      "official.gradle_dependency_locking",
      "community.itying_oh_package_lock_changes"
    ],
    when: (scan) => (scan.dependencyLockfileIssues || []).length > 0,
    customEvidence: (scan) => (scan.dependencyLockfileIssues || []).map((item) => ({
      kind: "dependency.lockfile_missing",
      file: item.file,
      line: item.line,
      excerpt: item.excerpt,
      message: item.message,
      details: {
        manager: item.manager,
        manifestType: item.manifestType,
        dependencyCount: item.details?.dependencyCount || 0,
        expectedLockfiles: item.details?.expectedLockfiles || [],
        lockfiles: item.details?.lockfiles || []
      }
    })),
    reason: "直接依赖版本不等于完整依赖树可复现；缺少锁文件会让 CI、团队成员和迁移验证在不同时间解析到不同的间接依赖。",
    recommendation: "按依赖管理器提交对应锁文件，并在 CI 使用锁文件安装模式；对 Gradle 动态依赖启用 dependency locking 或改成固定版本。",
    impact: { migration: true, submission: false, deviceTesting: true },
    properties: { versionPolicy: "lockfile_coverage" }
  },
  {
    id: "dependency.lockfile_consistency",
    title: "锁文件未覆盖清单直接依赖",
    severity: "medium",
    area: "migration",
    sourceRefs: [
      "official.harmonyos_sdk",
      "repository.harmonyos_samples",
      "official.npm_package_lock",
      "official.pnpm_install_lockfile",
      "official.yarn_lockfile",
      "official.dart_pub_lockfile",
      "official.gradle_dependency_locking",
      "community.itying_oh_package_lock_changes"
    ],
    when: (scan) => (scan.dependencyLockfileCoverageIssues || []).length > 0,
    customEvidence: (scan) => (scan.dependencyLockfileCoverageIssues || []).map((item) => ({
      kind: "dependency.lockfile_dependency_missing",
      file: item.file,
      line: item.line,
      excerpt: item.excerpt,
      message: item.message,
      details: {
        manager: item.manager,
        manifestType: item.manifestType,
        dependency: item.dependency,
        versionSpec: item.details?.versionSpec || "",
        lockfiles: item.details?.lockfiles || []
      }
    })),
    reason: "锁文件存在但没有覆盖清单中的直接依赖，通常意味着锁文件过期、空锁文件被提交，或清单变更后没有重新安装并提交解析结果。",
    recommendation: "重新使用对应包管理器安装或刷新锁文件，确认直接依赖进入 lockfile；CI 中应拒绝清单与锁文件不一致的提交。",
    impact: { migration: true, submission: false, deviceTesting: true },
    properties: { versionPolicy: "lockfile_content_consistency" }
  },
  {
    id: "config.missing_appscope",
    title: "鸿蒙工程缺少 AppScope/app.json5",
    severity: "high",
    area: "submission",
    sourceRefs: ["official.harmonyos_sdk", "repository.harmonyos_samples", "official.submit_app", "repository.openharmony_docs_app_icon_issue"],
    when: (scan) => hasMissing(scan, "appscope"),
    evidenceKinds: ["stack.harmonyos", "file.detected"],
    reason: "AppScope/app.json5 承载应用级 bundle、版本、图标、标签等上架和构建基础信息，缺失会阻断完整应用交付。",
    recommendation: "补齐 AppScope/app.json5，并核对 bundleName、versionCode、versionName、icon、label 等应用级字段。",
    impact: { migration: true, submission: true, deviceTesting: false }
  },
  {
    id: "config.missing_build_profile",
    title: "鸿蒙工程缺少 build-profile.json5",
    severity: "medium",
    area: "migration",
    sourceRefs: ["official.harmonyos_sdk", "repository.harmonyos_samples", "repository.flutter_flutter_hvigor_build_issue"],
    when: (scan) => hasMissing(scan, "buildProfile"),
    evidenceKinds: ["stack.harmonyos", "file.detected"],
    reason: "build-profile.json5 缺失会影响产品、模块、签名和构建配置审查。",
    recommendation: "补齐 build-profile.json5，并检查 products、modules、signingConfigs 是否符合目标上架流程。",
    impact: { migration: true, submission: false, deviceTesting: false }
  },
  {
    id: "config.missing_hvigor",
    title: "鸿蒙工程缺少 hvigorfile.ts",
    severity: "medium",
    area: "migration",
    sourceRefs: ["official.harmonyos_sdk", "repository.harmonyos_samples", "repository.flutter_flutter_hvigor_build_issue"],
    when: (scan) => hasMissing(scan, "hvigor"),
    evidenceKinds: ["stack.harmonyos", "file.detected"],
    reason: "hvigorfile.ts 缺失会影响构建入口、插件和自动化流水线配置。",
    recommendation: "补齐 hvigorfile.ts，并确认 Hvigor 插件、模块构建和 CI 命令可运行。",
    impact: { migration: true, submission: false, deviceTesting: false }
  },
  {
    id: "config.appscope_required_fields",
    title: "AppScope 应用级配置字段缺失或非法",
    severity: "high",
    area: "submission",
    sourceRefs: ["official.harmonyos_sdk", "repository.harmonyos_samples", "official.submit_app", "repository.openharmony_docs_app_icon_issue"],
    when: (scan) => (scan.appConfigIssues || []).length > 0,
    customEvidence: (scan) => scan.appConfigIssues || [],
    reason: "AppScope/app.json5 承载包名、版本、图标和应用名称等上架基础信息，缺失或明显非法会阻断构建、审核材料准备或应用识别。",
    recommendation: "修正 AppScope/app.json5，至少核对 bundleName、versionCode、versionName、icon、label，并保持与应用市场后台信息一致。",
    impact: { migration: true, submission: true, deviceTesting: false },
    properties: { configFile: "AppScope/app.json5" }
  },
  {
    id: "config.module_entry_consistency",
    title: "module.json5 入口 Ability 配置不一致",
    severity: "high",
    area: "migration",
    sourceRefs: ["official.module_config", "repository.harmonyos_samples", "official.developer_testing", "repository.openharmony_docs_app_icon_issue"],
    when: (scan) => hasModuleIssue(scan, ["missing_main_element", "missing_abilities", "main_element_unresolved", "module_missing_name", "module_missing_type", "missing_module_object"]),
    customEvidence: (scan) => filterModuleIssues(scan, ["missing_main_element", "missing_abilities", "main_element_unresolved", "module_missing_name", "module_missing_type", "missing_module_object"]),
    reason: "入口模块的 mainElement、module 信息和 abilities 配置无法形成清晰入口时，容易导致启动、构建、真机安装或审核材料核对失败。",
    recommendation: "补齐 module.name、module.type、mainElement 和 abilities，并确保 mainElement 与某个 Ability.name 精确匹配。",
    impact: { migration: true, submission: true, deviceTesting: true },
    properties: { configFile: "module.json5", configArea: "entry_ability" }
  },
  {
    id: "config.module_ability_metadata",
    title: "module.json5 Ability 元数据不完整",
    severity: "medium",
    area: "testing",
    sourceRefs: ["official.module_config", "repository.harmonyos_samples", "official.developer_testing", "repository.openharmony_docs_app_icon_issue"],
    when: (scan) => hasModuleIssue(scan, ["missing_pages", "ability_missing_name", "ability_missing_src_entry", "exported_ability_missing_skills"]),
    customEvidence: (scan) => filterModuleIssues(scan, ["missing_pages", "ability_missing_name", "ability_missing_src_entry", "exported_ability_missing_skills"]),
    reason: "Ability 的 srcEntry、pages 或 exported skills 不完整，会影响页面路由、启动入口、外部唤起和真机行为验证。",
    recommendation: "补齐 pages、Ability.name、Ability.srcEntry；如果 Ability 需要 exported，明确配置 skills 并验证外部唤起行为。",
    impact: { migration: true, submission: false, deviceTesting: true },
    properties: { configFile: "module.json5", configArea: "ability_metadata" }
  },
  {
    id: "config.module_entry_files",
    title: "module.json5 入口文件或页面文件不存在",
    severity: "high",
    area: "migration",
    sourceRefs: ["official.module_config", "repository.harmonyos_samples", "official.developer_testing", "repository.openharmony_docs_app_icon_issue"],
    when: (scan) => (scan.moduleEntryFileIssues || []).length > 0,
    customEvidence: (scan) => scan.moduleEntryFileIssues || [],
    reason: "module.srcEntry、Ability srcEntry 或页面 profile 指向不存在的 ArkTS 文件时，DevEco 打开、构建、启动入口或页面路由会在真实工程里断裂。",
    recommendation: "补齐缺失的 EntryAbility/Page ArkTS 文件，或修正 module.json5 与 profile 中的路径，随后用 DevEco/Hvigor 和真机启动路径复验。",
    impact: { migration: true, submission: false, deviceTesting: true },
    properties: { configFile: "module.json5", configArea: "entry_files" }
  },
  {
    id: "config.resource_reference_missing",
    title: "配置引用的资源不存在",
    severity: "high",
    area: "migration",
    sourceRefs: ["official.module_config", "repository.harmonyos_samples", "official.developer_testing", "repository.openharmony_docs_app_icon_issue"],
    when: (scan) => (scan.resourceReferenceIssues || []).length > 0,
    customEvidence: (scan) => scan.resourceReferenceIssues || [],
    reason: "配置中的 $string、$media、$profile 资源引用如果无法在资源目录中解析，会影响构建、启动展示、应用名称图标和页面路由。",
    recommendation: "补齐 resources/base 下对应 string、media、profile 资源，或修正配置中的资源引用名称。",
    impact: { migration: true, submission: true, deviceTesting: true },
    properties: { configArea: "resource_reference" }
  },
  {
    id: "config.build_profile_signing",
    title: "build-profile 签名配置不一致",
    severity: "high",
    area: "submission",
    sourceRefs: ["official.harmonyos_sdk", "repository.harmonyos_samples", "official.submit_app", "repository.flutter_flutter_hvigor_build_issue"],
    when: (scan) => hasBuildIssue(scan, ["empty_signing_configs", "product_missing_signing_config", "unresolved_signing_config"]),
    customEvidence: (scan) => filterBuildIssues(scan, ["empty_signing_configs", "product_missing_signing_config", "unresolved_signing_config"]),
    reason: "产品引用缺失或不存在的 signingConfig 会影响签名、CI 构建、真机安装和上架包产出。",
    recommendation: "补齐 signingConfigs，并确保每个 product.signingConfig 都能匹配到已定义的签名配置；分别验证 debug、release 与上架包构建。",
    impact: { migration: true, submission: true, deviceTesting: true },
    properties: { configFile: "build-profile.json5", configArea: "signing" }
  },
  {
    id: "config.build_profile_modules",
    title: "build-profile 模块或产品配置不完整",
    severity: "medium",
    area: "migration",
    sourceRefs: ["official.harmonyos_sdk", "repository.harmonyos_samples", "repository.flutter_flutter_hvigor_build_issue"],
    when: (scan) => hasBuildIssue(scan, ["missing_products", "missing_modules", "product_missing_name", "module_missing_name", "module_missing_src_path", "parse_failed"]),
    customEvidence: (scan) => filterBuildIssues(scan, ["missing_products", "missing_modules", "product_missing_name", "module_missing_name", "module_missing_src_path", "parse_failed"]),
    reason: "产品和模块配置不完整会影响 Hvigor 构建入口、模块发现和后续自动化迁移检查。",
    recommendation: "补齐 products、modules、module.name、module.srcPath，并确保 srcPath 指向真实模块目录。",
    impact: { migration: true, submission: false, deviceTesting: false },
    properties: { configFile: "build-profile.json5", configArea: "modules" }
  },
  {
    id: "deveco.structure_consistency",
    title: "DevEco/Hvigor 模块目录结构不一致",
    severity: "high",
    area: "migration",
    sourceRefs: ["official.harmonyos_sdk", "repository.harmonyos_samples", "official.developer_testing", "repository.flutter_flutter_hvigor_build_issue"],
    when: (scan) => (scan.devecoStructure?.issues || []).length > 0,
    customEvidence: (scan) => scan.devecoStructure?.issues || [],
    reason: "DevEco Studio 和 Hvigor 依赖 build-profile 模块声明、模块目录和 module.json5 共同定位模块；拓扑不一致会导致模块无法发现、构建入口错误或 IDE 打开异常。",
    recommendation: "核对 build-profile.json5 的 modules[*].srcPath、模块目录、src/main/module.json5 和 module.name，确保每个真实模块都被声明且名称一致。",
    impact: { migration: true, submission: false, deviceTesting: true },
    properties: { configArea: "deveco_structure" }
  },
  {
    id: "deveco.hvigor_build_log_errors",
    title: "DevEco/Hvigor 构建日志包含失败信号",
    severity: "high",
    area: "migration",
    sourceRefs: ["official.harmonyos_sdk", "official.developer_testing", "repository.flutter_flutter_hvigor_build_issue"],
    when: (scan) => (scan.devecoBuildLogIssues || []).length > 0,
    customEvidence: (scan) => scan.devecoBuildLogIssues || [],
    reason: "已有构建日志里的失败信号是迁移返工的直接证据，常指向模块、资源、签名、依赖解析、SDK/工具链、ArkTS/TypeScript/JavaScript 编译或 HAP/HAR/HSP 产物生成问题。",
    recommendation: "保留完整日志，先按首个失败分类修复配置、资源、签名、依赖、工具链、编译语法或产物打包问题，再重新执行 DevEco/Hvigor 构建并归档新日志。",
    impact: { migration: true, submission: false, deviceTesting: true },
    properties: { configArea: "deveco_build_log" }
  },
  {
    id: "push.detected",
    title: "推送通知需要前后台真机验证",
    severity: "medium",
    area: "testing",
    sourceRefs: ["official.developer_testing", "internal.sdk_risk_matrix", "community.itying_android_push_permission"],
    when: (scan) => scan.capabilities.includes("推送"),
    evidenceKinds: ["capability.push", "capability.from_dependency"],
    evidenceFilter: (item) => item.kind !== "capability.from_dependency" || item.details?.capability === "推送",
    reason: "推送能力在前台、后台、离线、权限关闭等状态下行为不同。",
    recommendation: "建立推送测试矩阵，覆盖授权、关闭通知、离线、弱网、点击跳转和后台恢复。",
    impact: { migration: true, submission: false, deviceTesting: true }
  },
  {
    id: "map.location",
    title: "地图定位权限需要明确用途",
    severity: "high",
    area: "submission",
    sourceRefs: ["official.module_config", "official.submit_app", "internal.sdk_risk_matrix", "community.itying_location_release_permission"],
    when: (scan) => scan.capabilities.includes("地图定位"),
    evidenceKinds: ["capability.location", "capability.from_dependency"],
    evidenceFilter: (item) => item.kind !== "capability.from_dependency" || item.details?.capability === "地图定位",
    reason: "定位能力同时影响权限审核、隐私政策和真机行为。",
    recommendation: "说明定位用途、触发时机、是否后台定位，并验证地图 SDK 在鸿蒙侧的替代方案。",
    impact: { migration: true, submission: true, deviceTesting: true }
  },
  {
    id: "file.access",
    title: "文件访问需要验证目录隔离和导入导出",
    severity: "high",
    area: "testing",
    sourceRefs: ["official.developer_testing", "official.submit_app", "internal.sdk_risk_matrix", "repository.openharmony_docs_fileio_permission_issue", "community.itying_flutter_image_picker_permission"],
    when: (scan) => scan.capabilities.includes("文件访问"),
    evidenceKinds: ["capability.file", "capability.from_dependency"],
    evidenceFilter: (item) => item.kind !== "capability.from_dependency" || item.details?.capability === "文件访问",
    reason: "文件访问容易在目录隔离、导入导出、分享、上传下载和备份流程中出现断裂。",
    recommendation: "用真机验证文件选择、保存、分享、上传下载、异常权限和用户取消流程。",
    impact: { migration: true, submission: true, deviceTesting: true }
  }
];

function evaluateRules(scan) {
  const findings = [];
  for (const rule of RULES) {
    if (!rule.when(scan)) continue;
    const evidence = collectEvidence(scan, rule);
    if (evidence.length === 0) continue;
    findings.push({
      ruleId: rule.id,
      title: rule.title,
      severity: rule.severity,
      area: rule.area,
      reason: rule.reason,
      recommendation: rule.recommendation,
      impact: rule.impact,
      properties: rule.properties || {},
      sourceRefs: sourceRefsForRule(rule),
      sources: sourcesForRule(rule),
      sourceSummary: sourceSummaryForRule(rule),
      remediation: remediationForRule(rule),
      fingerprint: findingFingerprint(rule.id, evidence),
      evidence
    });
  }
  return findings.sort((a, b) => severityRank(b.severity) - severityRank(a.severity));
}

function collectEvidence(scan, rule) {
  let evidence = [];
  if (rule.customEvidence) {
    evidence = evidence.concat(rule.customEvidence(scan));
  }
  if (rule.evidenceKinds) {
    let matchingEvidence = scan.evidence.filter((item) => rule.evidenceKinds.includes(item.kind));
    if (rule.evidenceFilter) {
      matchingEvidence = matchingEvidence.filter((item) => rule.evidenceFilter(item, scan));
    }
    evidence = evidence.concat(filterEvidenceForCustomMatches(matchingEvidence, evidence));
  }
  if (rule.evidenceText) {
    evidence = evidence.concat(scan.evidence.filter((item) => rule.evidenceText.test(item.excerpt) || rule.evidenceText.test(item.message)));
  }
  return dedupeEvidence(evidence).slice(0, 8);
}

function arktsApiUsageEvidence(scan) {
  const usages = scan.arktsApiUsages || [];
  const selected = [];
  const seenCategory = new Set();
  const priorityCategories = [
    "webview",
    "iap",
    "payment",
    "account_auth",
    "device_capability",
    "location",
    "media",
    "audio",
    "network",
    "file",
    "push"
  ];
  for (const category of priorityCategories) {
    const item = usages.find((usage) => usage.category === category);
    if (!item || seenCategory.has(category)) continue;
    seenCategory.add(category);
    selected.push(item);
  }
  for (const item of usages) {
    if (selected.length >= 8) break;
    const category = item.category || "unknown";
    if (seenCategory.has(category)) continue;
    seenCategory.add(category);
    selected.push(item);
  }
  for (const item of usages) {
    if (selected.length >= 8) break;
    if (selected.includes(item)) continue;
    selected.push(item);
  }
  return selected.slice(0, 8).map((item) => ({
    kind: "arkts.api_usage",
    file: item.file,
    line: item.line,
    excerpt: item.excerpt,
    message: `ArkTS ${item.capability} ${item.apiKind} 使用`,
    details: {
      category: item.category,
      capability: item.capability,
      apiKind: item.apiKind,
      module: item.module,
      symbol: item.symbol,
      topics: item.topics || []
    }
  }));
}

function reactNativeBridgeInventoryEvidence(scan) {
  const mappings = prioritizeReactNativeMappings(scan.reactNative?.bridgeMappings || []).slice(0, 3).map((item) => ({
    kind: "react_native.bridge_mapping",
    file: item.jsUsage?.file || "",
    line: item.jsUsage?.line || 1,
    excerpt: item.jsUsage?.excerpt || item.key,
    message: reactNativeMappingEvidenceMessage(item),
    details: {
      mappingType: item.mappingType,
      key: item.key,
      status: item.status,
      reviewRequired: item.reviewRequired,
      moduleName: item.moduleName,
      methodName: item.methodName,
      eventName: item.eventName,
      componentName: item.componentName,
      targetPlatforms: item.targetPlatforms || [],
      nativeTargetCount: (item.nativeTargets || []).length
    }
  }));

  const bridge = prioritizeReactNativeEvidence(scan.reactNative?.bridgeUsages || [], [
    "native_module_method",
    "native_event_listener",
    "native_component_render",
    "native_component",
    "turbo_module",
    "native_event_emitter",
    "native_modules"
  ]).slice(0, 3).map((item) => ({
    kind: "react_native.bridge_usage",
    file: item.file,
    line: item.line,
    excerpt: item.excerpt,
    message: reactNativeBridgeEvidenceMessage(item),
    details: {
      type: item.type,
      name: item.name,
      ...reactNativeEvidenceDetails(item)
    }
  }));

  const nativeModules = prioritizeReactNativeEvidence(scan.reactNative?.nativeModules || [], [
    "native_method",
    "bridge_module_export",
    "react_package",
    "native_module"
  ]).slice(0, 3).map((item) => ({
    kind: "react_native.native_module",
    file: item.file,
    line: item.line,
    excerpt: item.excerpt,
    message: reactNativeNativeEvidenceMessage(item),
    details: {
      type: item.type,
      platform: item.platform,
      name: item.name,
      ...reactNativeEvidenceDetails(item)
    }
  }));

  return [...mappings, ...bridge, ...nativeModules];
}

function flutterPlatformChannelInventoryEvidence(scan) {
  const dependencies = (scan.flutter?.dependencies || []).slice(0, 3).map((item) => ({
    kind: "flutter.dependency",
    file: item.file,
    line: item.line,
    excerpt: item.name,
    message: `Flutter 依赖 ${item.name} 需要 OHOS 插件适配复核`,
    details: {
      dependency: item.name,
      versionSpec: item.versionSpec || "",
      section: item.section || ""
    }
  }));
  const channels = (scan.flutter?.channelUsages || []).slice(0, 4).map((item) => ({
    kind: "flutter.channel_usage",
    file: item.file,
    line: item.line,
    excerpt: item.excerpt || item.channelName || item.viewType,
    message: `Flutter ${item.type} 需要 OHOS 侧实现和真机验证`,
    details: {
      type: item.type,
      channelName: item.channelName || "",
      viewType: item.viewType || ""
    }
  }));
  const implementations = (scan.flutter?.ohosImplementations || []).slice(0, 2).map((item) => ({
    kind: "flutter.ohos_implementation",
    file: item.file,
    line: item.line,
    excerpt: item.excerpt || item.kind,
    message: `本地可见 Flutter OHOS 实现证据 ${item.kind}`,
    details: {
      kind: item.kind,
      channelName: item.channelName || "",
      viewType: item.viewType || ""
    }
  }));
  return [...dependencies, ...channels, ...implementations].slice(0, 8);
}

function prioritizeReactNativeEvidence(items, typePriority) {
  const priority = new Map(typePriority.map((type, index) => [type, index]));
  return items.slice().sort((a, b) => {
    const rankA = priority.has(a.type) ? priority.get(a.type) : typePriority.length;
    const rankB = priority.has(b.type) ? priority.get(b.type) : typePriority.length;
    if (rankA !== rankB) return rankA - rankB;
    const fileCompare = String(a.file || "").localeCompare(String(b.file || ""));
    if (fileCompare !== 0) return fileCompare;
    return Number(a.line || 1) - Number(b.line || 1);
  });
}

function prioritizeReactNativeMappings(items) {
  const statusRank = {
    missing_native_method: 0,
    missing_native_event_export: 1,
    missing_native_component_export: 2,
    needs_review: 3,
    matched: 4
  };
  return items.slice().sort((a, b) => {
    const rankA = statusRank[a.status] ?? 9;
    const rankB = statusRank[b.status] ?? 9;
    if (rankA !== rankB) return rankA - rankB;
    return String(a.key || "").localeCompare(String(b.key || ""));
  });
}

function reactNativeMappingEvidenceMessage(item) {
  if (item.status === "matched") return `React Native JS 到原生映射已匹配 ${item.key}`;
  return `React Native JS 到原生映射缺口 ${item.key}: ${item.status}`;
}

function reactNativeBridgeEvidenceMessage(item) {
  if (item.methodName) return `React Native JS 桥接方法 ${item.moduleName || item.name}.${item.methodName}`;
  if (item.eventName) return `React Native 事件订阅 ${item.eventName}`;
  if (item.componentName) return `React Native 原生组件 ${item.componentName}`;
  return `React Native JS 桥接信号 ${item.type}`;
}

function reactNativeNativeEvidenceMessage(item) {
  if (item.methodName) return `React Native 原生导出方法 ${item.moduleName || item.name}.${item.methodName}`;
  return `React Native 原生模块信号 ${item.type}`;
}

function reactNativeEvidenceDetails(item) {
  const details = {};
  for (const field of ["usageKind", "moduleName", "methodName", "eventName", "componentName", "jsIdentifier", "emitterName", "exportKind"]) {
    if (item[field]) details[field] = item[field];
  }
  return details;
}

function accountAuthDependencies(scan) {
  return (scan.dependencyDetails || []).filter((item) => item.kind === "account_auth");
}

function accountAuthDeepLinks(scan) {
  return (scan.androidDeepLinks || []).filter(isAccountAuthDeepLink);
}

function accountAuthArktsApiUsages(scan) {
  return (scan.arktsApiUsages || []).filter((item) => item.category === "account_auth");
}

function isAccountAuthDeepLink(item) {
  const text = [
    item?.scheme,
    item?.host,
    item?.path,
    item?.pathPrefix,
    item?.pathPattern,
    item?.componentName,
    ...(item?.actions || []),
    ...(item?.categories || [])
  ].filter(Boolean).join(" ").toLowerCase();
  return /oauth|openid|oidc|auth|login|signin|sign-in|sso|callback|account/.test(text);
}

function prioritizedAndroidWebViewSignals(scan) {
  const priority = new Map([
    ["js_bridge", 1],
    ["javascript_enabled", 2],
    ["file_chooser", 3],
    ["download_listener", 4],
    ["url_loading", 5],
    ["evaluate_javascript", 6],
    ["third_party_cookies", 7],
    ["dom_storage", 8],
    ["mixed_content", 9],
    ["file_access", 10],
    ["webview_client", 11],
    ["webchrome_client", 12],
    ["webview_instance", 13]
  ]);
  return androidOnlyWebViewSignals(scan).slice().sort((a, b) => {
    const rankA = priority.get(a.signal) || 99;
    const rankB = priority.get(b.signal) || 99;
    if (rankA !== rankB) return rankA - rankB;
    if ((a.file || "") !== (b.file || "")) return String(a.file || "").localeCompare(String(b.file || ""));
    return (a.line || 0) - (b.line || 0);
  });
}

function prioritizedAndroidMapSignals(scan) {
  const priority = new Map([
    ["map_sdk_dependency", 1],
    ["mapview_container", 2],
    ["map_ready_callback", 3],
    ["google_map_controller", 4],
    ["map_marker_overlay", 5],
    ["map_camera_viewport", 6],
    ["map_shape_overlay", 7],
    ["map_ui_settings", 8]
  ]);
  const sorted = (scan.androidMapSignals || []).slice().sort((a, b) => {
    const rankA = priority.get(a.signal) || 99;
    const rankB = priority.get(b.signal) || 99;
    if (rankA !== rankB) return rankA - rankB;
    if ((a.file || "") !== (b.file || "")) return String(a.file || "").localeCompare(String(b.file || ""));
    return (a.line || 0) - (b.line || 0);
  });
  return prioritizeDistinctSignals(sorted);
}

function prioritizeDistinctSignals(items) {
  const selected = [];
  const seenSignals = new Set();
  for (const item of items) {
    const signal = item.signal || "unknown";
    if (seenSignals.has(signal)) continue;
    seenSignals.add(signal);
    selected.push(item);
  }
  for (const item of items) {
    if (selected.includes(item)) continue;
    selected.push(item);
  }
  return selected;
}

function prioritizedAndroidLocationSignals(scan) {
  const priority = new Map([
    ["background_location_permission", 1],
    ["foreground_location_service", 2],
    ["foreground_service_location_permission", 3],
    ["continuous_location_updates", 4],
    ["geofencing", 5],
    ["high_accuracy_location", 6],
    ["fused_location_client", 7],
    ["current_location_request", 8],
    ["location_callback", 9],
    ["location_request_config", 10],
    ["platform_location_manager", 11],
    ["last_known_location", 12],
    ["fine_location_permission", 13],
    ["coarse_location_permission", 14]
  ]);
  const sorted = androidOnlyLocationSignals(scan).slice().sort((a, b) => {
    const rankA = priority.get(a.signal) || 99;
    const rankB = priority.get(b.signal) || 99;
    if (rankA !== rankB) return rankA - rankB;
    if ((a.file || "") !== (b.file || "")) return String(a.file || "").localeCompare(String(b.file || ""));
    return (a.line || 0) - (b.line || 0);
  });
  const seenSignals = new Set();
  const primary = [];
  const duplicates = [];
  sorted.forEach((item) => {
    const key = item.signal || item.api || item.excerpt;
    if (seenSignals.has(key)) {
      duplicates.push(item);
      return;
    }
    seenSignals.add(key);
    primary.push(item);
  });
  return primary.concat(duplicates);
}

function prioritizedAndroidBackgroundTaskSignals(scan) {
  const priority = new Map([
    ["schedule_exact_alarm_permission", 1],
    ["use_exact_alarm_permission", 2],
    ["alarmmanager_exact", 3],
    ["exact_alarm_permission_request", 4],
    ["workmanager_dependency", 5],
    ["workmanager_periodic", 6],
    ["workmanager_enqueue", 7],
    ["workmanager_constraints", 8],
    ["workmanager_expedited", 9],
    ["worker_class", 10],
    ["jobscheduler_service", 11],
    ["jobscheduler_schedule", 12],
    ["boot_completed_permission", 13],
    ["boot_reschedule_receiver", 14],
    ["boot_reschedule_source", 15],
    ["foreground_service_permission", 16],
    ["foreground_service_manifest", 17],
    ["foreground_service_start", 18],
    ["wake_lock_permission", 19],
    ["battery_optimization_permission", 20],
    ["battery_optimization_exemption", 21],
    ["alarmmanager_repeating", 22],
    ["legacy_background_scheduler_dependency", 23]
  ]);
  const sorted = (scan.androidBackgroundTaskSignals || []).slice().sort((a, b) => {
    const rankA = priority.get(a.signal) || 99;
    const rankB = priority.get(b.signal) || 99;
    if (rankA !== rankB) return rankA - rankB;
    if ((a.file || "") !== (b.file || "")) return String(a.file || "").localeCompare(String(b.file || ""));
    return (a.line || 0) - (b.line || 0);
  });
  const seenSignals = new Set();
  const primary = [];
  const duplicates = [];
  sorted.forEach((item) => {
    const key = item.signal || item.api || item.excerpt;
    if (seenSignals.has(key)) {
      duplicates.push(item);
      return;
    }
    seenSignals.add(key);
    primary.push(item);
  });
  return primary.concat(duplicates);
}

function prioritizedAndroidMediaSignals(scan) {
  const priority = new Map([
    ["camera_permission", 1],
    ["selected_media_permission", 2],
    ["media_images_permission", 3],
    ["media_video_permission", 4],
    ["camera_image_capture_intent", 5],
    ["camera_video_capture_intent", 6],
    ["android_photo_picker", 7],
    ["camerax_runtime", 8],
    ["camerax_dependency", 9],
    ["activity_result_camera", 10],
    ["get_content_media_picker", 11],
    ["open_document_media_picker", 12],
    ["legacy_media_pick_intent", 13],
    ["activity_result_content_picker", 14],
    ["media_store_access", 15],
    ["media_metadata_exif", 16],
    ["media_metadata_dependency", 17],
    ["media_picker_dependency", 18]
  ]);
  const sorted = (scan.androidMediaSignals || []).slice().sort((a, b) => {
    const rankA = priority.get(a.signal) || 99;
    const rankB = priority.get(b.signal) || 99;
    if (rankA !== rankB) return rankA - rankB;
    if ((a.file || "") !== (b.file || "")) return String(a.file || "").localeCompare(String(b.file || ""));
    return (a.line || 0) - (b.line || 0);
  });
  const seenSignals = new Set();
  const primary = [];
  const duplicates = [];
  sorted.forEach((item) => {
    const key = item.signal || item.api || item.excerpt;
    if (seenSignals.has(key)) {
      duplicates.push(item);
      return;
    }
    seenSignals.add(key);
    primary.push(item);
  });
  return primary.concat(duplicates);
}

function androidOnlyDeviceCapabilitySignals(scan) {
  return (scan.androidDeviceCapabilitySignals || []).filter((item) => (item.sourceLanguage || "android") !== "arkts");
}

function arktsDeviceCapabilitySignals(scan) {
  return (scan.androidDeviceCapabilitySignals || []).filter((item) => item.sourceLanguage === "arkts");
}

function prioritizedAndroidDeviceCapabilitySignals(scan) {
  const priority = new Map([
    ["bluetooth_scan_permission", 1],
    ["ble_scanner", 2],
    ["ble_gatt_client", 3],
    ["nfc_adapter_access", 4],
    ["barcode_scanner_runtime", 5],
    ["mlkit_barcode_dependency", 6],
    ["bluetooth_connect_permission", 7],
    ["nfc_permission", 8],
    ["bluetooth_advertise_permission", 9],
    ["legacy_bluetooth_permission", 10],
    ["bluetooth_le_feature", 11],
    ["bluetooth_feature", 12],
    ["bluetooth_adapter_access", 13],
    ["classic_bluetooth_socket", 14],
    ["nfc_feature", 15],
    ["nfc_tag_tech", 16],
    ["zxing_barcode_dependency", 17],
    ["ble_dependency", 18]
  ]);
  const sorted = androidOnlyDeviceCapabilitySignals(scan).slice().sort((a, b) => {
    const rankA = priority.get(a.signal) || 99;
    const rankB = priority.get(b.signal) || 99;
    if (rankA !== rankB) return rankA - rankB;
    if ((a.file || "") !== (b.file || "")) return String(a.file || "").localeCompare(String(b.file || ""));
    return (a.line || 0) - (b.line || 0);
  });
  const seenSignals = new Set();
  const primary = [];
  const duplicates = [];
  sorted.forEach((item) => {
    const key = item.signal || item.api || item.excerpt;
    if (seenSignals.has(key)) {
      duplicates.push(item);
      return;
    }
    seenSignals.add(key);
    primary.push(item);
  });
  return primary.concat(duplicates);
}

function prioritizedAndroidSecuritySignals(scan) {
  const priority = new Map([
    ["biometric_permission", 1],
    ["biometric_prompt_auth", 2],
    ["biometric_manager_check", 3],
    ["android_keystore_access", 4],
    ["keystore_key_generation", 5],
    ["user_auth_bound_key", 6],
    ["encrypted_shared_preferences", 7],
    ["androidx_biometric_dependency", 8],
    ["androidx_security_crypto_dependency", 9],
    ["tink_crypto_runtime", 10],
    ["tink_android_dependency", 11],
    ["custom_crypto_primitive", 12],
    ["legacy_fingerprint_permission", 13],
    ["legacy_fingerprint_auth", 14],
    ["security_auth_dependency", 15]
  ]);
  const sorted = (scan.androidSecuritySignals || []).slice().sort((a, b) => {
    const rankA = priority.get(a.signal) || 99;
    const rankB = priority.get(b.signal) || 99;
    if (rankA !== rankB) return rankA - rankB;
    if ((a.file || "") !== (b.file || "")) return String(a.file || "").localeCompare(String(b.file || ""));
    return (a.line || 0) - (b.line || 0);
  });
  const seenSignals = new Set();
  const primary = [];
  const duplicates = [];
  sorted.forEach((item) => {
    const key = item.signal || item.api || item.excerpt;
    if (seenSignals.has(key)) {
      duplicates.push(item);
      return;
    }
    seenSignals.add(key);
    primary.push(item);
  });
  return primary.concat(duplicates);
}

function filterEvidenceForCustomMatches(evidence, existingEvidence) {
  if (existingEvidence.length === 0) return evidence;
  const existingLocations = new Set(existingEvidence.map((item) => `${item.file}:${item.line}`));
  return evidence.filter((item) => existingLocations.has(`${item.file}:${item.line}`));
}

function dedupeEvidence(evidence) {
  const seen = new Set();
  return evidence.filter((item) => {
    const key = `${item.kind}:${item.file}:${item.line}:${item.excerpt}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function severityRank(severity) {
  return { low: 1, medium: 2, high: 3, critical: 4 }[severity] || 0;
}

function listRules() {
  return RULES.map(publicRule);
}

function listSources() {
  const usage = sourceUsageById();
  return SOURCE_REGISTRY.map((source) => ({
    ...publicSource(source),
    ruleIds: usage.get(source.id) || [],
    ruleCount: (usage.get(source.id) || []).length
  }));
}

function sourceCoverage() {
  const sources = listSources();
  const rules = listRules().map(sourceCoverageRule);
  const fieldFeedbackSources = sources.filter(isFieldFeedbackSource);
  const byDecisionGrade = rules.reduce((counts, rule) => {
    counts[rule.decisionGrade] = (counts[rule.decisionGrade] || 0) + 1;
    return counts;
  }, {});
  const gaps = {
    missingOfficial: rules.filter((rule) => !rule.hasOfficial),
    missingFieldFeedback: rules.filter((rule) => !rule.hasFieldFeedback),
    exploratory: rules.filter((rule) => rule.decisionGrade === "exploratory")
  };

  const researchTasks = buildSourceResearchTasks(rules);
  const payload = {
    summary: {
      totalSources: sources.length,
      totalRules: rules.length,
      fieldFeedbackSourceCount: fieldFeedbackSources.length,
      rulesWithOfficial: rules.filter((rule) => rule.hasOfficial).length,
      rulesWithFieldFeedback: rules.filter((rule) => rule.hasFieldFeedback).length,
      rulesWithoutOfficial: gaps.missingOfficial.length,
      rulesWithoutFieldFeedback: gaps.missingFieldFeedback.length,
      byType: countBy(sources, "type"),
      byEvidenceStrength: countBy(sources, "evidenceStrength"),
      byDecisionGrade
    },
    fieldFeedbackSources,
    gaps: {
      missingOfficial: gaps.missingOfficial.map(sourceCoverageGap),
      missingFieldFeedback: gaps.missingFieldFeedback.map(sourceCoverageGap),
      exploratory: gaps.exploratory.map(sourceCoverageGap)
    },
    researchTasks,
    rules
  };
  return {
    ...payload,
    gate: sourceCoverageGate(payload)
  };
}

function sourceCoverageGate(payload) {
  const checks = [
    {
      id: "coverage.missing_official",
      status: payload.gaps.missingOfficial.length === 0 ? "pass" : "fail",
      message: "No rules are missing official sources",
      count: payload.gaps.missingOfficial.length
    },
    {
      id: "coverage.missing_field_feedback",
      status: payload.gaps.missingFieldFeedback.length === 0 ? "pass" : "fail",
      message: "No rules are missing field-feedback sources",
      count: payload.gaps.missingFieldFeedback.length
    },
    {
      id: "coverage.exploratory",
      status: payload.gaps.exploratory.length === 0 ? "pass" : "fail",
      message: "No rules remain exploratory",
      count: payload.gaps.exploratory.length
    },
    {
      id: "coverage.research_tasks",
      status: payload.researchTasks.length === 0 ? "pass" : "fail",
      message: "No source research tasks remain",
      count: payload.researchTasks.length
    }
  ];
  const failedChecks = checks.filter((check) => check.status !== "pass").map((check) => check.id);
  return {
    ok: failedChecks.length === 0,
    failedChecks,
    checks
  };
}

function sourceCoverageRule(rule) {
  const sourceTypes = Object.keys(rule.sourceSummary.types);
  return {
    id: rule.id,
    title: rule.title,
    severity: rule.severity,
    area: rule.area,
    sourceRefs: rule.sourceRefs,
    sourceTypes,
    evidenceStrengths: rule.sourceSummary.evidenceStrengths,
    hasOfficial: rule.sourceSummary.hasOfficial,
    hasFieldFeedback: rule.sourceSummary.hasFieldFeedback,
    decisionGrade: rule.sourceSummary.decisionGrade
  };
}

function sourceCoverageGap(rule) {
  return {
    id: rule.id,
    title: rule.title,
    severity: rule.severity,
    area: rule.area,
    decisionGrade: rule.decisionGrade,
    sourceRefs: rule.sourceRefs,
    sourceTypes: rule.sourceTypes
  };
}

function buildSourceResearchTasks(rules) {
  const tasks = [];
  for (const rule of rules) {
    const gapTypes = [];
    if (!rule.hasOfficial) gapTypes.push("missing_official");
    if (!rule.hasFieldFeedback) gapTypes.push("missing_field_feedback");
    if (rule.decisionGrade === "exploratory") gapTypes.push("exploratory");
    if (gapTypes.length === 0) continue;
    tasks.push({
      taskId: `research.${rule.id.replace(/[^a-zA-Z0-9]+/g, "_")}`,
      priority: researchPriority(rule, gapTypes),
      ruleId: rule.id,
      title: rule.title,
      severity: rule.severity,
      area: rule.area,
      gapTypes,
      suggestedChannels: suggestedResearchChannels(rule, gapTypes),
      queries: researchQueries(rule, gapTypes)
    });
  }
  return tasks.sort((a, b) => {
    const priority = { P0: 0, P1: 1, P2: 2 };
    const byPriority = priority[a.priority] - priority[b.priority];
    if (byPriority !== 0) return byPriority;
    const bySeverity = severityRank(b.severity) - severityRank(a.severity);
    if (bySeverity !== 0) return bySeverity;
    return a.ruleId.localeCompare(b.ruleId);
  });
}

function researchPriority(rule, gapTypes) {
  const highImpact = severityRank(rule.severity) >= severityRank("high");
  if (highImpact && gapTypes.includes("missing_official")) return "P0";
  if (highImpact && gapTypes.includes("missing_field_feedback")) return "P1";
  return "P2";
}

function suggestedResearchChannels(rule, gapTypes) {
  const channels = [];
  if (gapTypes.includes("missing_official")) {
    channels.push("华为开发者官方文档", "华为开发者论坛");
  }
  if (gapTypes.includes("missing_field_feedback")) {
    channels.push("华为开发者论坛", "Gitee Issues", "DCloud/V2EX 开发者反馈");
  }
  if (rule.area === "commercial") channels.push("支付/IAP 开发者反馈");
  if (rule.area === "testing") channels.push("真机测试反馈");
  return Array.from(new Set(channels));
}

function researchQueries(rule, gapTypes) {
  const base = [rule.title, rule.id, "HarmonyOS", "鸿蒙"].join(" ");
  const queries = [];
  if (gapTypes.includes("missing_official")) {
    queries.push(`${base} 官方 文档 规范`);
  }
  if (gapTypes.includes("missing_field_feedback")) {
    queries.push(`${base} 开发者 反馈 问题`);
    queries.push(`${base} issue bug 踩坑`);
  }
  if (gapTypes.includes("exploratory")) {
    queries.push(`${base} 官方 佐证 真实案例`);
  }
  return queries;
}

function auditSources() {
  const checks = [];
  const recommendations = [];
  const sourceIds = new Set();
  const duplicateIds = [];

  for (const source of SOURCE_REGISTRY) {
    if (sourceIds.has(source.id)) duplicateIds.push(source.id);
    sourceIds.add(source.id);
  }
  addAuditCheck(checks, "sources.unique_ids", duplicateIds.length === 0 ? "pass" : "fail", "Source IDs are unique", { duplicateIds });
  if (duplicateIds.length > 0) recommendations.push("Rename duplicate source IDs in data/source-registry.json.");

  const invalidSources = [];
  for (const source of SOURCE_REGISTRY) {
    try {
      validateSource(source);
    } catch (error) {
      invalidSources.push({ id: source.id || "unknown", error: error.message });
    }
  }
  addAuditCheck(checks, "sources.schema", invalidSources.length === 0 ? "pass" : "fail", "Source registry entries match required schema", { invalidSources });
  if (invalidSources.length > 0) recommendations.push("Fix source registry schema errors before changing rules.");

  const missingRuleSources = [];
  const unknownSourceRefs = [];
  for (const rule of RULES) {
    if (!Array.isArray(rule.sourceRefs) || rule.sourceRefs.length === 0) {
      missingRuleSources.push(rule.id);
      continue;
    }
    const missing = rule.sourceRefs.filter((sourceId) => !sourceIds.has(sourceId));
    if (missing.length > 0) unknownSourceRefs.push({ ruleId: rule.id, sourceRefs: missing });
  }
  addAuditCheck(checks, "rules.source_refs_present", missingRuleSources.length === 0 ? "pass" : "fail", "Every rule declares at least one sourceRef", { ruleIds: missingRuleSources });
  if (missingRuleSources.length > 0) recommendations.push("Add sourceRefs to every rule before publishing the rule set.");
  addAuditCheck(checks, "rules.source_refs_resolve", unknownSourceRefs.length === 0 ? "pass" : "fail", "Every rule sourceRef resolves to the registry", { unknownSourceRefs });
  if (unknownSourceRefs.length > 0) recommendations.push("Register missing source IDs or remove stale sourceRefs from rules.");

  const usage = sourceUsageById();
  const unusedSources = SOURCE_REGISTRY
    .filter((source) => !usage.has(source.id) && normalizedProductRefs(source).length === 0)
    .map((source) => source.id);
  addAuditCheck(checks, "sources.used_by_rules_or_products", unusedSources.length === 0 ? "pass" : "warn", "Every registered source is used by at least one rule or product capability", { sourceIds: unusedSources });
  if (unusedSources.length > 0) recommendations.push("Connect unused sources to rules, productRefs, or remove them from the registry.");

  const summary = summarizeSourceAudit(checks);
  return {
    ok: summary.failed === 0,
    summary: {
      ...summary,
      totalSources: SOURCE_REGISTRY.length,
      totalRules: RULES.length,
      byType: countBy(listSources(), "type"),
      byEvidenceStrength: countBy(listSources(), "evidenceStrength")
    },
    checks,
    recommendations: Array.from(new Set(recommendations))
  };
}

function getRule(ruleId) {
  const rule = RULES.find((item) => item.id === ruleId);
  return rule ? publicRule(rule, true) : null;
}

function publicSource(source) {
  validateSource(source);
  return {
    id: source.id,
    type: source.type,
    title: source.title,
    url: source.url,
    use: source.use,
    evidenceStrength: source.evidenceStrength,
    reviewedAt: source.reviewedAt,
    scope: source.scope.slice(),
    productRefs: normalizedProductRefs(source)
  };
}

function sourceUsageById() {
  const usage = new Map();
  for (const rule of RULES) {
    if (!Array.isArray(rule.sourceRefs)) continue;
    for (const sourceId of rule.sourceRefs) {
      if (!usage.has(sourceId)) usage.set(sourceId, []);
      usage.get(sourceId).push(rule.id);
    }
  }
  return usage;
}

function publicRule(rule, detailed = false) {
  const base = {
    id: rule.id,
    title: rule.title,
    severity: rule.severity,
    area: rule.area,
    impact: rule.impact,
    sourceRefs: sourceRefsForRule(rule),
    sources: sourcesForRule(rule),
    sourceSummary: sourceSummaryForRule(rule)
  };
  if (!detailed) return base;
  return {
    ...base,
    reason: rule.reason,
    recommendation: rule.recommendation,
    properties: rule.properties || {},
    remediation: remediationForRule(rule),
    evidenceKinds: rule.evidenceKinds || [],
    hasCustomEvidence: Boolean(rule.customEvidence)
  };
}

function sourceRefsForRule(rule) {
  if (!Array.isArray(rule.sourceRefs) || rule.sourceRefs.length === 0) {
    throw new Error(`rule has no sourceRefs: ${rule.id}`);
  }
  const missing = rule.sourceRefs.filter((sourceId) => !SOURCE_BY_ID.has(sourceId));
  if (missing.length > 0) {
    throw new Error(`rule references unknown sourceRefs: ${rule.id} -> ${missing.join(", ")}`);
  }
  return rule.sourceRefs;
}

function sourcesForRule(rule) {
  return sourceRefsForRule(rule).map((sourceId) => {
    const source = SOURCE_BY_ID.get(sourceId);
    return publicSource(source);
  });
}

function validateSource(source) {
  if (!source || typeof source !== "object" || Array.isArray(source)) {
    throw new Error("invalid source registry entry");
  }
  for (const field of ["id", "type", "title", "url", "use", "evidenceStrength", "reviewedAt"]) {
    if (!source[field]) throw new Error(`source registry entry missing ${field}: ${source.id || "unknown"}`);
  }
  if (!SOURCE_TYPES.has(source.type)) {
    throw new Error(`invalid source type: ${source.id} -> ${source.type}`);
  }
  if (!Array.isArray(source.scope) || source.scope.length === 0) {
    throw new Error(`source registry entry missing scope: ${source.id}`);
  }
  const invalidScopes = source.scope.filter((scope) => !SOURCE_SCOPES.has(scope));
  if (invalidScopes.length > 0) {
    throw new Error(`invalid source scope: ${source.id} -> ${invalidScopes.join(", ")}`);
  }
  const invalidProductRefs = normalizedProductRefs(source).filter((ref) => !PRODUCT_REFS.has(ref));
  if (invalidProductRefs.length > 0) {
    throw new Error(`invalid source productRefs: ${source.id} -> ${invalidProductRefs.join(", ")}`);
  }
  if (!EVIDENCE_STRENGTH_RANK[source.evidenceStrength]) {
    throw new Error(`invalid source evidenceStrength: ${source.id} -> ${source.evidenceStrength}`);
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(source.reviewedAt)) {
    throw new Error(`invalid source reviewedAt: ${source.id} -> ${source.reviewedAt}`);
  }
}

function normalizedProductRefs(source) {
  if (source.productRefs === undefined) return [];
  if (!Array.isArray(source.productRefs)) {
    throw new Error(`source productRefs must be an array: ${source.id}`);
  }
  return source.productRefs.slice();
}

function sourceSummaryForRule(rule) {
  return summarizeSources(sourcesForRule(rule));
}

function summarizeSources(sources) {
  const types = {};
  const strengths = new Set();
  for (const source of sources) {
    types[source.type] = (types[source.type] || 0) + 1;
    strengths.add(source.evidenceStrength);
  }
  const evidenceStrengths = Array.from(strengths).sort((a, b) => EVIDENCE_STRENGTH_RANK[b] - EVIDENCE_STRENGTH_RANK[a]);
  const strongestEvidence = evidenceStrengths[0] || "heuristic";
  const hasOfficial = Boolean(types.official);
  const hasFieldFeedback = sources.some(isFieldFeedbackSource);
  return {
    types,
    evidenceStrengths,
    strongestEvidence,
    hasOfficial,
    hasFieldFeedback,
    decisionGrade: decisionGradeForSources(types, sources.length)
  };
}

function decisionGradeForSources(types, sourceCount) {
  const hasOfficial = Boolean(types.official);
  const hasCrossEvidence = sourceCount > 1 && Boolean(types.repository || types.community || types.internal);
  if (hasOfficial && hasCrossEvidence) return "strong";
  if (hasOfficial || types.repository || types.internal) return "moderate";
  return "exploratory";
}

function isFieldFeedbackSource(source) {
  return source.type === "community" || String(source.url || "").includes("/issues");
}

function addAuditCheck(checks, id, status, message, details = undefined) {
  const check = { id, status, message };
  if (details !== undefined) check.details = details;
  checks.push(check);
}

function summarizeSourceAudit(checks) {
  return checks.reduce((summary, check) => {
    summary.total += 1;
    if (check.status === "pass") summary.passed += 1;
    if (check.status === "fail") summary.failed += 1;
    if (check.status === "warn") summary.warnings += 1;
    return summary;
  }, { total: 0, passed: 0, failed: 0, warnings: 0 });
}

function countBy(items, field) {
  return items.reduce((counts, item) => {
    counts[item[field]] = (counts[item[field]] || 0) + 1;
    return counts;
  }, {});
}

const REMEDIATION_BY_RULE = {
  "android.manifest_sensitive_permissions": {
    owner: "迁移负责人 + 上架/合规负责人",
    checklist: [
      "列出每个 Android 敏感权限的实际触发场景",
      "映射到鸿蒙权限、系统能力或替代实现",
      "补齐隐私材料和应用内权限说明",
      "用真机验证授权、拒绝、取消和降级路径"
    ],
    acceptance: [
      "每个 Android 敏感权限都有鸿蒙侧映射或明确降级方案",
      "核心权限路径在目标真机可复现验证"
    ]
  },
  "android.component_entrypoint_migration": {
    owner: "迁移负责人 + 客户端负责人",
    checklist: [
      "列出每个 exported 或带 intent-filter 的 Android 组件职责",
      "标注外部触发方、启动参数、权限边界和失败降级路径",
      "映射到鸿蒙 Ability、Extension、事件、任务、通知或存储共享方案",
      "补齐真机测试用例，覆盖启动、后台、回调、重复触发和权限关闭路径"
    ],
    acceptance: [
      "每个 Android 组件入口都有鸿蒙侧替代方案或明确废弃依据",
      "核心入口、推送/支付回调或共享边界在目标真机可复现验证"
    ]
  },
  "android.background_component_migration": {
    owner: "迁移负责人 + 客户端负责人 + 测试负责人",
    checklist: [
      "列出每个 Service、Receiver、Provider 的职责和触发源",
      "标注后台任务、推送/支付回调、广播事件或数据共享边界",
      "确认鸿蒙侧任务、事件、通知、Extension、存储或业务回调替代方案",
      "补齐生命周期、重复触发、弱网、权限关闭和异常重试真机测试用例"
    ],
    acceptance: [
      "每个后台/回调组件都有鸿蒙侧替代方案或明确废弃依据",
      "推送、支付回调、后台任务和数据共享核心路径在目标真机可复现验证"
    ]
  },
  "android.background_task_migration": {
    owner: "迁移负责人 + 客户端负责人 + 测试负责人 + 服务端负责人",
    checklist: [
      "列出每个 WorkManager、AlarmManager、JobScheduler、前台服务、开机广播和省电策略信号",
      "标注触发条件、任务频率、网络/充电/空闲约束、重试/退避、幂等和失败补偿策略",
      "确认鸿蒙侧后台任务、提醒、长时任务、通知、事件或服务端补偿替代方案",
      "补齐长时运行、重启后重建、低电量、弱网、通知关闭和权限拒绝真机测试用例"
    ],
    acceptance: [
      "每个后台任务调度入口都有鸿蒙侧替代方案、降级方案或明确废弃依据",
      "周期任务、精确触发、开机恢复和长时任务核心路径在目标真机可复现验证"
    ]
  },
  "android.background_task_validation_evidence": {
    owner: "迁移负责人 + 客户端负责人 + 测试负责人 + 服务端负责人",
    checklist: [
      "补齐 Worker 成功/失败/重试/退避、最大尝试次数和失败补偿证据",
      "补齐唯一任务名称、ExistingWorkPolicy、重复入队和幂等执行证据",
      "补齐网络/充电/电量/空闲约束不可满足时的降级、延迟、重试或服务端补偿证据",
      "补齐精确闹钟特殊权限拒绝、PendingIntent 更新/取消、开机/升级重排队和前台服务通知生命周期证据",
      "补齐 Doze/省电治理、低电量、弱网、重启、通知关闭和权限拒绝目标真机矩阵"
    ],
    acceptance: [
      "重新扫描后 scan.backgroundTaskValidationIssues 为空，或每个缺口都有可审查的外部证据说明",
      "长时、准点、重启、低电量、弱网、通知关闭和权限拒绝场景有目标真机验收记录"
    ]
  },
  "android.deep_link_migration": {
    owner: "迁移负责人 + 客户端负责人 + 测试负责人",
    checklist: [
      "列出每个 Android scheme、host、path、autoVerify 和 BROWSABLE 入口",
      "标注外部调用方、业务场景、参数白名单、登录/OAuth 回跳、支付回跳和营销链接归属",
      "映射到鸿蒙侧链接、路由、Ability 参数和回退方案",
      "补齐域名验证、未安装/未授权、弱网、重复触发和错误参数真机测试用例"
    ],
    acceptance: [
      "每个深链/App Links 入口都有鸿蒙侧替代方案或明确废弃依据",
      "核心外部唤起、登录/OAuth 回跳、支付回跳和营销链接在目标真机可复现验证"
    ]
  },
  "android.deep_link_validation_evidence": {
    owner: "迁移负责人 + 客户端负责人 + 测试负责人 + 服务端负责人",
    checklist: [
      "确认每个深链/App Links 入口对应的外部调用方、业务场景、scheme、host、path 和参数",
      "补齐 Intent URI 接收、URI 参数解析、scheme/host allowlist、业务路由分发、OAuth state/code 校验、支付订单回调校验和错误回退证据",
      "记录冷启动、热启动、重复点击、无效参数、未安装/未授权、弱网、登录回跳、支付回跳和 App Links 域名验证的目标真机结果"
    ],
    acceptance: [
      "重新扫描后 scan.deepLinkValidationIssues 为空，或每个缺口都有可审查的外部证据说明",
      "核心外部唤起、登录/OAuth 回跳、支付回跳和营销链接路径在目标真机可复现"
    ]
  },
  "android.share_intent_migration": {
    owner: "迁移负责人 + 客户端负责人 + 测试负责人",
    checklist: [
      "列出每个 ACTION_SEND/ACTION_SEND_MULTIPLE、Sharesheet、EXTRA_STREAM、FileProvider 和 URI 授权信号",
      "标注分享方向、文本/链接/附件类型、MIME 类型、目标应用、接收端兼容和无接收端回退",
      "映射到鸿蒙侧分享、分享接收、沙箱文件、URI/文件权限和 Share Kit/系统分享替代方案",
      "补齐取消分享、弱网、大文件、多附件、接收端失败和权限关闭真机测试用例"
    ],
    acceptance: [
      "每个分享入口或调用都有鸿蒙侧替代方案或明确废弃依据",
      "文本、链接、单附件、多附件和 FileProvider/URI 授权核心路径在目标真机可复现验证"
    ]
  },
  "android.share_intent_validation_evidence": {
    owner: "迁移负责人 + 客户端负责人 + 测试负责人",
    checklist: [
      "补齐无可用分享接收端、目标应用不可用和 chooser 失败时的降级证据",
      "补齐分享完成、取消、失败回调和业务状态恢复证据",
      "补齐 ACTION_SEND/ACTION_SEND_MULTIPLE 接收 payload、EXTRA_TEXT、EXTRA_STREAM、ClipData 和空值处理证据",
      "补齐 FileProvider URI、临时授权、撤销、多附件授权、MIME、文件大小和接收端兼容证据",
      "补齐文本、链接、单附件、多附件、无接收端、用户取消、接收端失败和权限关闭目标真机矩阵"
    ],
    acceptance: [
      "重新扫描后 scan.shareIntentValidationIssues 为空，或每个缺口都有可审查的外部证据说明",
      "核心分享发送、分享接收、文件 URI 授权和取消/失败路径在目标真机可复现"
    ]
  },
  "identity.account_auth_migration": {
    owner: "账号负责人 + 客户端负责人 + 测试负责人",
    checklist: [
      "列出每个账号登录 SDK、身份提供方、授权范围和用户资料字段",
      "标注 OAuth/登录回跳 scheme、host、path、server auth code、token/session 刷新和后端校验链路",
      "确认鸿蒙侧华为账号、自有账号或其他可用替代方案，并补齐隐私披露和第三方 SDK 信息",
      "补齐取消登录、弱网、token 过期、退出登录、撤销授权、未安装/不可用服务和多设备真机测试用例"
    ],
    acceptance: [
      "每个账号登录入口都有鸿蒙侧替代方案或明确废弃依据",
      "核心登录、回跳、会话刷新、退出和撤销授权路径在目标真机可复现验证"
    ]
  },
  "identity.account_auth_validation_evidence": {
    owner: "账号负责人 + 客户端负责人 + 服务端负责人",
    checklist: [
      "确认每个账号 SDK 或 OAuth 回跳对应的账号提供方、授权范围和用户资料字段",
      "补齐 ID token/auth code/access token、服务端校验、token/session 保存或刷新、退出登录和撤销授权证据",
      "记录取消登录、弱网、token 过期、未安装/不可用服务、多设备和重新授权真机结果"
    ],
    acceptance: [
      "重新扫描后 scan.accountAuthValidationIssues 为空，或每个缺口都有可审查的外部证据说明",
      "账号登录验收记录能证明回跳、服务端校验、session 生命周期、退出和撤销授权可复现"
    ]
  },
  "android.notification_push_migration": {
    owner: "迁移负责人 + 客户端负责人 + 测试负责人",
    checklist: [
      "列出 Android 通知权限、推送 Service/Receiver 和推送 SDK 依赖",
      "确认鸿蒙侧通知/推送能力、第三方 SDK 替代方案和配置材料",
      "验证通知授权、关闭通知、前后台、离线、弱网、点击跳转和重复消息路径",
      "同步隐私材料、第三方 SDK 披露和上架/测试证据"
    ],
    acceptance: [
      "每个通知/推送信号都有鸿蒙侧替代方案或明确废弃依据",
      "通知展示、消息到达、点击跳转和异常降级在目标真机可复现验证"
    ]
  },
  "android.notification_push_validation_evidence": {
    owner: "客户端负责人 + 服务端负责人 + 测试负责人",
    checklist: [
      "确认每个推送 SDK、通知权限或 push 组件对应的业务场景、消息类型和目标人群",
      "补齐 push token 获取/刷新、后端绑定/解绑、消息接收、通知渠道、通知展示和点击跳转证据",
      "补齐通知权限关闭降级、token 失效恢复、重复消息幂等、离线/弱网重试和点击 payload 校验证据",
      "记录关闭通知、前后台、离线、弱网、重复消息、冷启动点击和目标真机通知/推送矩阵结果"
    ],
    acceptance: [
      "重新扫描后 scan.notificationPushValidationIssues 为空，或每个缺口都有可审查的外部证据说明",
      "通知到达、展示、点击、关闭通知降级、token 生命周期、幂等/重试和点击参数校验在目标真机可复现"
    ]
  },
  "arkts.notification_push_validation_evidence": {
    owner: "鸿蒙客户端负责人 + 测试负责人 + 上架/合规负责人",
    checklist: [
      "确认每个 ArkTS notificationManager 或 Notification Kit 调用对应的业务场景、通知类型和用户触发路径",
      "补齐 isNotificationEnabled/requestEnableNotification 状态处理、通知发布/展示、点击或取消路由和关闭通知降级证据",
      "记录目标真机通知授权、前后台、关闭通知、离线弱网、重复消息和点击跳转矩阵结果",
      "同步隐私材料、用户可见说明和上架前人工复核结论"
    ],
    acceptance: [
      "重新扫描后 ArkTS notificationPushValidationIssues 为空，或每个缺口都有可审查的外部证据说明",
      "ArkTS 通知授权、展示、点击、关闭通知降级和目标真机矩阵在发布前可复现"
    ]
  },
  "android.provider_data_boundary_migration": {
    owner: "迁移负责人 + 数据/隐私负责人 + 测试负责人",
    checklist: [
      "列出每个 Provider 的 authorities、数据范围、调用方和读写路径",
      "核对 exported、readPermission、writePermission、grantUriPermissions 和 path-permission",
      "映射到鸿蒙侧存储、共享、权限或业务 API 替代方案",
      "补齐隐私材料、第三方共享说明和真机读写/撤销/异常测试证据"
    ],
    acceptance: [
      "每个 Provider 数据边界都有鸿蒙侧替代方案或明确废弃依据",
      "跨应用/跨组件读写、URI 授权和撤销路径在目标真机可复现验证"
    ]
  },
  "android.storage_file_migration": {
    owner: "迁移负责人 + 数据/隐私负责人 + 测试负责人",
    checklist: [
      "列出每个 Android 存储/媒体权限、Provider URI 分享和文件类依赖",
      "标注数据类型、来源、去向、用户触发路径和拒绝/取消后的降级方案",
      "映射到鸿蒙侧文件沙箱、Picker、相册、导入导出、共享或替代 SDK",
      "补齐隐私材料、权限说明、第三方 SDK 披露和真机上传/下载/保存/分享测试证据"
    ],
    acceptance: [
      "每个存储/文件信号都有鸿蒙侧替代方案或明确废弃依据",
      "导入、导出、上传、下载、保存、分享、取消和异常恢复路径在目标真机可复现验证"
    ]
  },
  "android.storage_file_validation_evidence": {
    owner: "迁移负责人 + 客户端负责人 + 数据/隐私负责人 + 测试负责人",
    checklist: [
      "确认每个存储权限、Provider URI 分享或文件/媒体依赖对应的数据类型、来源、去向和用户触发路径",
      "补齐 Content URI 输入/输出流、应用私有目录或 MediaStore scoped 写入、URI 权限持久化/撤销、Provider 授权处理、MIME/大小校验和导入导出错误恢复证据",
      "记录权限拒绝、取消选择、空间不足、大文件、无接收端、分享失败、上传下载失败和目标真机验证结果"
    ],
    acceptance: [
      "重新扫描后 scan.storageFileValidationIssues 为空，或每个缺口都有可审查的外部证据说明",
      "导入、导出、保存、分享、上传下载、取消和异常恢复路径在目标真机可复现"
    ]
  },
  "arkts.storage_file_validation_evidence": {
    owner: "鸿蒙文件/媒体能力负责人 + 数据/隐私负责人 + 测试负责人",
    checklist: [
      "确认每个 ArkTS fs、file picker、photoAccessHelper、媒体库或文件/媒体 API 对应的数据类型、来源、去向和用户触发路径",
      "补齐沙箱文件读写、Picker/媒体库选择结果处理、MIME/大小/文件名校验、取消/权限拒绝/空间不足/失败恢复和目标真机矩阵证据",
      "同步权限说明、隐私材料、上传下载/导入导出说明和上架前人工复核结论"
    ],
    acceptance: [
      "重新扫描后 ArkTS storageFileValidationIssues 为空，或每个缺口都有可审查的外部证据说明",
      "ArkTS 文件选择、媒体库读取、沙箱读写、导入导出、上传下载、取消和异常恢复路径在目标真机可复现"
    ]
  },
  "android.webview_migration": {
    owner: "迁移负责人 + WebView/前端负责人 + 测试负责人",
    checklist: [
      "列出每个 Android WebView、JSBridge、导航、上传、下载、存储、cookie 和安全策略信号",
      "确认 ArkWeb/Web 组件替代方案、JSBridge 暴露面、参数、回调、错误码和安全白名单",
      "为文件上传、下载保存、登录态、支付/登录回跳、mixed content 和异常回退补目标真机用例",
      "同步权限说明、隐私材料、第三方页面/SDK 披露和上线验收截图"
    ],
    acceptance: [
      "每个 Android WebView 信号都有鸿蒙侧替代方案、保留决策或下线依据",
      "加载、导航、JSBridge、上传、下载、登录态、支付/登录回跳和异常路径在目标真机可复现验证"
    ]
  },
  "android.webview_validation_evidence": {
    owner: "WebView/前端负责人 + 客户端负责人 + 测试负责人",
    checklist: [
      "确认每个 WebView 页面、JSBridge 对象、导航入口、文件上传、下载和 cookie/session 场景",
      "补齐导航 allowlist、JSBridge command/payload 校验、文件选择回调、下载保存处理、cookie/session 清理同步和 WebView 安全硬化证据",
      "记录白屏、证书错误、离线、关闭 cookie、取消上传、下载失败、登录/支付回跳和目标真机结果"
    ],
    acceptance: [
      "重新扫描后 scan.webViewValidationIssues 为空，或每个缺口都有可审查的外部证据说明",
      "加载、导航、JSBridge、上传、下载、cookie/session、mixed content 和异常回退在目标真机可复现"
    ]
  },
  "arkts.webview_validation_evidence": {
    owner: "鸿蒙 Web 容器负责人 + 安全负责人 + 测试负责人",
    checklist: [
      "确认每个 ArkTS Web/ArkWeb 页面、WebviewController、JSBridge、导航入口、文件上传、下载和 cookie/session 场景",
      "补齐导航 allowlist、JSBridge command/payload 校验、文件选择/下载处理、cookie/session 清理同步、Web/ArkWeb 安全策略和错误恢复证据",
      "记录白屏、证书错误、离线、关闭 cookie、取消上传、下载失败、登录/支付回跳和目标真机结果",
      "同步隐私材料、第三方页面/SDK 披露、权限说明和上架前人工复核结论"
    ],
    acceptance: [
      "重新扫描后 ArkTS webViewValidationIssues 为空，或每个缺口都有可审查的外部证据说明",
      "ArkTS Web/ArkWeb 加载、导航、JSBridge、上传、下载、cookie/session、安全策略和异常回退在目标真机可复现"
    ]
  },
  "android.map_sdk_migration": {
    owner: "迁移负责人 + 地图功能负责人 + 上架/合规负责人 + 测试负责人",
    checklist: [
      "列出每个 Android 地图 SDK 依赖、MapView/SupportMapFragment、getMapAsync/onMapReady、GoogleMap/HuaweiMap/AMap、Marker/Overlay、Camera/Viewport 和地图 UI 信号",
      "确认鸿蒙 Map Kit、自研地图、静态地图或下线方案，记录 API key/服务开通、无 GMS/地图服务不可用和第三方 SDK 披露边界",
      "为地图加载、Marker/Overlay 交互、Camera/缩放/边界、我的位置、弱网/离线和冷启动补目标真机用例",
      "同步隐私政策、SDK 披露、权限说明和上线环境验证证据"
    ],
    acceptance: [
      "每个 Android 地图信号都有鸿蒙侧替代方案、保留决策或下线依据",
      "地图加载、标记点/覆盖物、Camera/Viewport、弱网/离线、无地图服务和目标真机路径可复现验证"
    ]
  },
  "android.map_validation_evidence": {
    owner: "迁移负责人 + 地图功能负责人 + 客户端负责人 + 测试负责人",
    checklist: [
      "确认每个 MapView/Fragment、getMapAsync/onMapReady、Marker/Overlay、Camera/Viewport 和地图 SDK 依赖对应的用户触发路径",
      "补齐 MapView 生命周期转发、地图加载完成/失败兜底、Marker/Overlay 校验、Camera/Viewport 校验、离线/弱网恢复证据",
      "记录目标机型、无 GMS/地图服务、弱网、离线、冷启动、Marker/Overlay、Camera 和横竖屏矩阵结果"
    ],
    acceptance: [
      "重新扫描后 scan.mapValidationIssues 为空，或每个缺口都有可审查的外部证据说明",
      "地图加载、空白地图兜底、Marker/Overlay、Camera/Viewport、弱网/离线和目标真机路径可复现"
    ]
  },
  "android.location_migration": {
    owner: "迁移负责人 + 地图/定位负责人 + 上架/合规负责人 + 测试负责人",
    checklist: [
      "列出每个 Android 定位权限、Fused Location、LocationManager、连续定位、前台服务、后台定位和地理围栏信号",
      "确认鸿蒙侧定位/地图 SDK 替代方案、GMS 依赖替换、精确/粗略定位降级和无定位权限降级路径",
      "为后台定位、前台服务通知、连续更新频率、耗电、冷启动、弱网和无 GMS 设备补目标真机用例",
      "同步权限说明、隐私材料、第三方 SDK 披露和上线环境验证证据"
    ],
    acceptance: [
      "每个 Android 定位信号都有鸿蒙侧替代方案、保留决策或下线依据",
      "前台、后台、拒绝授权、粗略定位、精确定位、连续更新和地理围栏路径在目标真机可复现验证"
    ]
  },
  "android.location_validation_evidence": {
    owner: "迁移负责人 + 地图/定位负责人 + 客户端负责人 + 测试负责人",
    checklist: [
      "确认每个定位权限、Fused Location、前台定位服务、LocationManager、连续更新和地理围栏对应的用户触发路径",
      "补齐权限拒绝处理、粗略/精确定位降级、provider/GMS 不可用降级、定位结果/错误回调、停止订阅和地理围栏事件/错误处理证据",
      "记录定位频率、距离、超时、耗电预算、无 GMS、弱网、室内/室外、前后台和目标真机矩阵结果"
    ],
    acceptance: [
      "重新扫描后 scan.locationValidationIssues 为空，或每个缺口都有可审查的外部证据说明",
      "授权、拒绝授权、粗略定位、精确定位、无 GMS、连续更新、停止订阅、地理围栏和异常恢复路径在目标真机可复现"
    ]
  },
  "arkts.location_validation_evidence": {
    owner: "鸿蒙定位能力负责人 + 客户端负责人 + 测试负责人 + 上架/合规负责人",
    checklist: [
      "确认每个 ArkTS geoLocationManager、getCurrentLocation、getLastLocation 或 locationChange 调用对应的业务场景、用户触发路径和数据用途",
      "补齐 LOCATION/APPROXIMATELY_LOCATION 授权状态处理、拒绝授权降级、精确/模糊定位 fallback、定位服务关闭兜底和用户可见说明",
      "补齐定位结果为空、BusinessError、超时/失败、locationChange 订阅清理、频率/距离/精度/耗电策略和目标真机矩阵证据",
      "同步权限说明、隐私材料、定位用途说明和上架前人工复核结论"
    ],
    acceptance: [
      "重新扫描后 ArkTS locationValidationIssues 为空，或每个缺口都有可审查的外部证据说明",
      "ArkTS 授权、拒绝授权、精确定位、模糊定位、定位服务关闭、连续订阅清理、弱网和目标真机定位路径在发布前可复现"
    ]
  },
  "android.media_picker_migration": {
    owner: "迁移负责人 + 相机/媒体负责人 + 上架/合规负责人 + 测试负责人",
    checklist: [
      "列出每个 Android Camera 权限、READ_MEDIA/相册权限、Photo Picker、ACTION_PICK/GET_CONTENT/OPEN_DOCUMENT、系统相机 Intent、CameraX、MediaStore 和 EXIF 信号",
      "确认鸿蒙侧相机、相册、Picker、媒体库、文件沙箱或替代 SDK 方案",
      "为拍照、录像、单选、多选、裁剪/压缩、取消、权限拒绝、URI 输出、EXIF/位置元数据和大文件路径补目标真机用例",
      "同步权限说明、隐私材料、第三方 SDK 披露和上线审核材料"
    ],
    acceptance: [
      "每个 Android 相机/相册/媒体选择信号都有鸿蒙侧替代方案、保留决策或下线依据",
      "拍照、录像、相册选择、Photo Picker、取消、拒绝授权、元数据处理和异常路径在目标真机可复现验证"
    ]
  },
  "android.media_picker_validation_evidence": {
    owner: "迁移负责人 + 相机/媒体负责人 + 客户端负责人 + 测试负责人",
    checklist: [
      "确认每个相机权限、Photo Picker、系统相机 Intent、CameraX、MediaStore、EXIF 或媒体依赖对应的用户触发路径和数据类型",
      "补齐 ActivityResult 回调处理、拍摄输出 URI、CameraX 生命周期/失败处理、媒体 URI 处理、EXIF 隐私处理、MIME/大小校验和取消/错误恢复证据",
      "记录拍照、录像、单选、多选、取消、权限拒绝、大文件、空结果、元数据处理和目标真机验证结果"
    ],
    acceptance: [
      "重新扫描后 scan.mediaPickerValidationIssues 为空，或每个缺口都有可审查的外部证据说明",
      "拍摄、选择、取消、拒绝授权、URI 输出、元数据处理、大文件和异常恢复路径在目标真机可复现"
    ]
  },
  "arkts.media_picker_validation_evidence": {
    owner: "鸿蒙相机/媒体负责人 + 客户端负责人 + 测试负责人 + 上架/合规负责人",
    checklist: [
      "确认每个 ArkTS camera、PhotoViewPicker、ImagePicker 或 photoAccessHelper 调用对应的用户触发路径、数据类型和用途",
      "补齐 Picker 结果处理、拍摄输出路径、相机会话 start/stop/release、媒体 URI/asset 处理、EXIF/隐私处理、MIME/大小校验和 BusinessError/取消/权限拒绝恢复证据",
      "记录拍照、录像、单选、多选、取消、拒绝授权、大文件、空结果、元数据处理和目标真机验证结果",
      "同步权限说明、隐私材料、相机/相册用途说明和上架前人工复核结论"
    ],
    acceptance: [
      "重新扫描后 ArkTS mediaPickerValidationIssues 为空，或每个缺口都有可审查的外部证据说明",
      "ArkTS 拍摄、选择、取消、拒绝授权、媒体结果处理、大文件、元数据处理和异常恢复路径在目标真机可复现"
    ]
  },
  "arkts.audio_microphone_validation_evidence": {
    owner: "鸿蒙音频能力负责人 + 客户端负责人 + 测试负责人 + 上架/合规负责人",
    checklist: [
      "确认每个 ArkTS audio、AudioCapturer、AVRecorder 或 getAudioManager 调用对应的业务场景、用户触发路径和音频数据用途",
      "补齐 MICROPHONE 授权状态处理、拒绝授权降级、录音开始/停止、页面退出资源释放、BusinessError/中断恢复和麦克风占用处理证据",
      "补齐采样率、码率、声道、编码、文件格式、时长、大小限制、录音状态提示、隐私材料和目标真机麦克风矩阵记录",
      "同步权限说明、录音用途说明、隐私材料、用户提示文案和上架前人工复核结论"
    ],
    acceptance: [
      "重新扫描后 ArkTS audioMicrophoneValidationIssues 为空，或每个缺口都有可审查的外部证据说明",
      "ArkTS 授权、拒绝授权、开始录音、停止录音、资源释放、麦克风占用、中断恢复、长录音和目标真机音频路径在发布前可复现"
    ]
  },
  "arkts.network_request_validation_evidence": {
    owner: "鸿蒙网络/API 负责人 + 服务端负责人 + 测试负责人 + 上架/合规负责人",
    checklist: [
      "确认每个 ArkTS http.createHttp、request 或 NetworkKit 调用对应的业务 API、用户触发路径、数据类型和鉴权方式",
      "补齐 HTTP responseCode/status、headers、body/result 解析、BusinessError/断网/DNS/证书失败、超时、重试、幂等和重复提交治理证据",
      "补齐 httpRequest.destroy/cancel/off 资源释放、HTTPS/域名 allowlist、header/token 脱敏、上传下载大小/进度/取消/失败恢复证据",
      "记录 Wi-Fi/蜂窝切换、弱网、飞行模式、DNS 异常、证书异常、服务端 4xx/5xx 和目标真机网络矩阵"
    ],
    acceptance: [
      "重新扫描后 ArkTS networkRequestValidationIssues 为空，或每个缺口都有可审查的外部证据说明",
      "ArkTS 请求成功、失败、超时、重试、取消、页面退出、上传下载和目标真机弱网路径在发布前可复现"
    ]
  },
  "android.device_capability_migration": {
    owner: "迁移负责人 + 设备能力负责人 + 上架/合规负责人 + 测试负责人",
    checklist: [
      "列出每个 Android 蓝牙、BLE、NFC、扫码权限、硬件 feature、源码调用和第三方依赖信号",
      "确认鸿蒙侧蓝牙、BLE GATT、NFC Tag、扫码/相机或替代 SDK 方案，并标记不可替代能力",
      "为权限授权/拒绝、无硬件设备、蓝牙开关关闭、BLE 扫描/连接/GATT 读写、NFC Tag 读写、扫码取消/弱光/横竖屏和外设断连补目标真机或实物外设用例",
      "同步权限说明、硬件能力要求、第三方 SDK 披露和上架审核材料"
    ],
    acceptance: [
      "每个 Android 设备能力信号都有鸿蒙侧替代方案、保留决策或下线依据",
      "蓝牙/BLE/NFC/扫码核心路径、拒绝授权、无硬件降级和外设异常路径在目标真机可复现验证"
    ]
  },
  "android.device_capability_validation_evidence": {
    owner: "迁移负责人 + 设备能力负责人 + 外设/测试负责人 + 上架/合规负责人",
    checklist: [
      "确认每个蓝牙、BLE、NFC、扫码权限、硬件 feature、源码调用和第三方依赖对应的用户触发路径和外设/设备要求",
      "补齐权限授权/拒绝、蓝牙关闭/无 BLE 或 NFC 硬件、BLE scan callback 成功/失败/停止、GATT 服务发现/读写/通知/断连清理、NFC Tag null/TagLost/IOException 和扫码成功/失败/取消证据",
      "记录目标机型、BLE 外设、NFC 卡型、扫码场景、权限关闭、无硬件设备和异常断连的矩阵验证结果"
    ],
    acceptance: [
      "重新扫描后 scan.deviceCapabilityValidationIssues 为空，或每个缺口都有可审查的外部证据说明",
      "蓝牙/BLE/NFC/扫码权限、硬件状态、外设协议、扫码异常和目标真机矩阵路径可复现"
    ]
  },
  "arkts.device_capability_validation_evidence": {
    owner: "鸿蒙设备能力负责人 + 外设/测试负责人 + 上架/合规负责人",
    checklist: [
      "确认每个 ArkTS 蓝牙、BLE、NFC 或扫码 API 对应的业务场景、用户触发路径、权限声明、硬件/外设要求和隐私材料",
      "补齐 requestPermissions/checkAccessToken 授权状态、蓝牙/NFC 不可用降级、BLE scan callback、GATT 连接读写/通知/断连清理、NFC Tag 错误恢复和扫码成功/失败/取消证据",
      "记录目标机型、BLE 外设、NFC 卡型、扫码场景、权限关闭、无硬件设备和异常断连的矩阵验证结果"
    ],
    acceptance: [
      "重新扫描后 ArkTS sourceLanguage 的 scan.deviceCapabilityValidationIssues 为空，或每个缺口都有可审查的外部证据说明",
      "ArkTS 蓝牙/BLE/NFC/扫码权限、硬件状态、外设协议、扫码异常和目标真机矩阵路径可复现"
    ]
  },
  "android.security_auth_storage_migration": {
    owner: "迁移负责人 + 安全/账号负责人 + 上架/合规负责人 + 测试负责人",
    checklist: [
      "列出每个 Android 生物认证权限、BiometricPrompt、FingerprintManager、AndroidKeyStore、KeyGenParameterSpec、EncryptedSharedPreferences、Tink 和 crypto primitive 信号",
      "确认鸿蒙侧用户认证、HUKS/密钥管理、安全存储、加密框架或替代 SDK 方案，并标记不可迁移密钥或需要重新注册的凭据",
      "为授权成功、取消、锁定、无生物特征、设备凭据回退、密钥生成/失效、重新注册、token 迁移、算法测试向量和升级/清除路径补目标真机用例",
      "同步权限说明、隐私材料、第三方 SDK 披露和安全验收记录"
    ],
    acceptance: [
      "每个 Android 生物认证/Keystore/加密存储信号都有鸿蒙侧替代方案、保留决策或下线依据",
      "登录态、支付凭据、token、本地密钥和生物认证异常路径在目标真机可复现验证"
    ]
  },
  "android.security_auth_validation_evidence": {
    owner: "迁移负责人 + 安全/账号负责人 + 客户端负责人 + 测试负责人",
    checklist: [
      "确认每个 BiometricPrompt、BiometricManager、AndroidKeyStore、KeyGenParameterSpec、EncryptedSharedPreferences、Tink 和 crypto primitive 对应的用户触发路径、密钥别名和敏感数据范围",
      "补齐认证成功/失败/取消回调、认证器能力降级、KeyStore alias 生命周期、密钥失效/用户未认证异常恢复、安全存储读写/清理/迁移和 crypto 测试向量证据",
      "记录目标机型、生物特征状态、设备凭据回退、密钥失效、升级/清除、退出登录和算法兼容矩阵验证结果"
    ],
    acceptance: [
      "重新扫描后 scan.securityAuthValidationIssues 为空，或每个缺口都有可审查的外部证据说明",
      "认证回调、能力降级、密钥生命周期、密钥失效恢复、安全存储生命周期和算法兼容路径在目标真机可复现"
    ]
  },
  "permission.sensitive_missing_metadata": {
    owner: "上架/合规负责人",
    checklist: [
      "为每个敏感权限补齐 requestPermissions.reason",
      "为每个敏感权限补齐 usedScene.abilities",
      "为每个敏感权限补齐 usedScene.when",
      "同步隐私政策和权限弹窗中的用途说明"
    ],
    acceptance: [
      "重新扫描后 permission.sensitive_missing_metadata 不再出现",
      "隐私材料覆盖对应权限的数据类型、使用场景和用户控制方式"
    ]
  },
  "permission.used_scene_ability_mismatch": {
    owner: "上架/合规负责人 + 测试负责人",
    checklist: [
      "核对每个 usedScene.abilities 名称是否存在于 module.abilities[*].name",
      "修正拼写错误或补齐对应 Ability",
      "同步权限 reason、隐私材料和真机授权触发路径"
    ],
    acceptance: [
      "重新扫描后 permission.used_scene_ability_mismatch 不再出现",
      "每个敏感权限的 usedScene.abilities 都能映射到真实 Ability"
    ]
  },
  "permission.used_scene_when_invalid": {
    owner: "上架/合规负责人 + 测试负责人",
    checklist: [
      "核对每个 usedScene.when 是否为 inuse 或 always",
      "修正拼写错误或非法取值",
      "同步权限 reason、隐私材料和真机授权触发路径"
    ],
    acceptance: [
      "重新扫描后 permission.used_scene_when_invalid 不再出现",
      "每个敏感权限的 usedScene.when 都使用平台支持取值"
    ]
  },
  "submission.privacy_material_missing": {
    owner: "上架/合规负责人",
    checklist: [
      "在仓库内新增隐私政策或个人信息保护材料文件",
      "写明权限用途、数据类型、使用场景和撤回方式",
      "披露支付、定位、文件/相册或第三方 SDK 相关处理场景"
    ],
    acceptance: [
      "重新扫描后 submission.privacy_material_missing 不再出现",
      "scan.submissionMaterials.privacyFiles 能识别到材料文件"
    ]
  },
  "submission.privacy_material_incomplete": {
    owner: "上架/合规负责人",
    checklist: [
      "补齐缺失的敏感主题说明",
      "把权限用途、第三方 SDK、支付/IAP、定位、文件/相册逐项写入材料",
      "确认应用内权限说明、隐私材料和实际功能一致"
    ],
    acceptance: [
      "重新扫描后 submission.privacy_material_incomplete 不再出现",
      "scan.submissionMaterials.privacyTopics 覆盖扫描到的敏感面"
    ]
  },
  "submission.sdk_disclosure_incomplete": {
    owner: "上架/合规负责人 + SDK 负责人",
    checklist: [
      "逐项核对 missingSdkDisclosures 中的 dependency、vendor 和 matrixId",
      "在隐私材料中具名披露 SDK/供应商、使用目的、处理的数据主题和共享方式",
      "确认第三方 SDK 清单、隐私政策和应用内说明中的名称保持一致"
    ],
    acceptance: [
      "重新扫描后 submission.sdk_disclosure_incomplete 不再出现",
      "scan.submissionMaterials.sdkDisclosures 中对应 SDK 的 status 为 covered"
    ]
  },
  "submission.sdk_disclosure_topic_incomplete": {
    owner: "上架/合规负责人 + SDK 负责人",
    checklist: [
      "逐项核对 missingSdkDisclosureTopics 中的 dependency、vendor、matrixId 和 missingTopics",
      "核对 unboundTopics，确认全篇已有但未绑定到 SDK 项的主题是否需要移回对应 SDK 段落或表格行",
      "在已具名披露的 SDK 段落或清单中补齐对应用途、处理的数据主题、共享方式和用户控制方式",
      "确认第三方 SDK 清单、隐私政策和应用内说明中的用途/数据主题一致"
    ],
    acceptance: [
      "重新扫描后 submission.sdk_disclosure_topic_incomplete 不再出现",
      "scan.submissionMaterials.sdkDisclosures 中对应 SDK 的 topicStatus 为 covered"
    ]
  },
  "submission.sdk_disclosure_table_incomplete": {
    owner: "上架/合规负责人 + SDK 负责人",
    checklist: [
      "逐项核对 sdkDisclosureTableIssues 中的 file、headers 和 missingColumns",
      "补齐用途/目的、数据类型/个人信息类型、共享/提供方式等缺失表头",
      "为每个 SDK 行补齐对应单元格，并与隐私政策正文和第三方 SDK 清单保持一致"
    ],
    acceptance: [
      "重新扫描后 submission.sdk_disclosure_table_incomplete 不再出现",
      "scan.submissionMaterials.sdkDisclosureTableIssues 为空"
    ]
  },
  "submission.sdk_disclosure_table_cell_incomplete": {
    owner: "上架/合规负责人 + SDK 负责人",
    checklist: [
      "逐项核对 sdkDisclosureTableCellIssues 中的 file、line、sdkName 和 emptyColumns",
      "补齐每个 SDK 行的用途/目的、数据类型/个人信息类型和共享/提供方式单元格",
      "确认第三方 SDK 清单、隐私政策正文和应用实际 SDK 使用场景一致"
    ],
    acceptance: [
      "重新扫描后 submission.sdk_disclosure_table_cell_incomplete 不再出现",
      "scan.submissionMaterials.sdkDisclosureTableCellIssues 为空"
    ]
  },
  "submission.sdk_disclosure_table_vague_cell": {
    owner: "上架/合规负责人 + SDK 负责人",
    checklist: [
      "逐项核对 sdkDisclosureTableVagueCellIssues 中的 sdkName、vagueCells、column、value 和 reason",
      "把必要信息、相关数据、见隐私政策、N/A、- 等占位内容改成具体用途、数据类型和共享方式",
      "确认改写后的表格行能独立支撑 SDK 清单复核，不需要依赖模糊跳转或人工猜测"
    ],
    acceptance: [
      "重新扫描后 submission.sdk_disclosure_table_vague_cell 不再出现",
      "scan.submissionMaterials.sdkDisclosureTableVagueCellIssues 为空"
    ]
  },
  "submission.sdk_disclosure_table_copy_paste": {
    owner: "上架/合规负责人 + SDK 负责人",
    checklist: [
      "逐项核对 sdkDisclosureTableCopyPasteIssues 中的 repeatedColumns、valuesByColumn、rows 和 matchedDependencies",
      "确认重复披露签名涉及的每个 SDK 是否真的共享同一用途、数据类型和共享方式",
      "把模板化行改成能单独支撑该 SDK 复核的具体描述，或补充能解释相同口径的工程/供应商证据"
    ],
    acceptance: [
      "重新扫描后 submission.sdk_disclosure_table_copy_paste 不再出现",
      "scan.submissionMaterials.sdkDisclosureTableCopyPasteIssues 为空"
    ]
  },
  "submission.sdk_disclosure_table_duplicate_row": {
    owner: "上架/合规负责人 + SDK 负责人",
    checklist: [
      "逐项核对 sdkDisclosureTableDuplicateRowIssues 中的 sdkName、signature、matchedDependency 和 rows",
      "确认重复行是否来自同一份材料的复制、跨材料重复维护，或确有不同业务场景但未拆分说明",
      "合并重复 SDK 行，或为必须保留的重复行补充场景和唯一维护来源说明"
    ],
    acceptance: [
      "重新扫描后 submission.sdk_disclosure_table_duplicate_row 不再出现",
      "scan.submissionMaterials.sdkDisclosureTableDuplicateRowIssues 为空"
    ]
  },
  "submission.sdk_disclosure_table_vendor_mismatch": {
    owner: "上架/合规负责人 + SDK 负责人",
    checklist: [
      "逐项核对 sdkDisclosureTableVendorMismatchIssues 中的 sdkName、vendorValue、expectedVendors 和 matchedDependency",
      "确认供应商列是否写错、复用了其他 SDK 供应商，或矩阵别名需要人工补充说明",
      "把供应商列改成能和工程依赖、SDK 名称和实际提供方一致的可复核值"
    ],
    acceptance: [
      "重新扫描后 submission.sdk_disclosure_table_vendor_mismatch 不再出现",
      "scan.submissionMaterials.sdkDisclosureTableVendorMismatchIssues 为空"
    ]
  },
  "submission.sdk_disclosure_table_conflict": {
    owner: "上架/合规负责人 + SDK 负责人",
    checklist: [
      "逐项核对 sdkDisclosureTableConflictIssues 中的 sdkName、conflictingColumns 和 valuesByColumn",
      "统一同一 SDK 在隐私政策、第三方 SDK 清单和补充材料中的用途、数据类型和共享方式",
      "如果同一 SDK 确实有多个业务场景，应拆分披露项或补充场景说明，并保持应用内说明一致"
    ],
    acceptance: [
      "重新扫描后 submission.sdk_disclosure_table_conflict 不再出现",
      "scan.submissionMaterials.sdkDisclosureTableConflictIssues 为空"
    ]
  },
  "submission.sdk_disclosure_table_dependency_mismatch": {
    owner: "上架/合规负责人 + SDK 负责人",
    checklist: [
      "逐项核对 sdkDisclosureTableDependencyIssues 中的 type、dependency、sdkName 和 tableFiles",
      "对 missing_table_row 补齐工程依赖对应的 SDK 表格行，或确认该依赖无需披露的证据",
      "对 unmatched_table_row 核对材料是否陈旧、依赖是否漏扫、SDK 是否通过二进制/平台能力间接集成",
      "确认第三方 SDK 清单、隐私材料正文和工程依赖声明保持一致"
    ],
    acceptance: [
      "重新扫描后 submission.sdk_disclosure_table_dependency_mismatch 不再出现",
      "scan.submissionMaterials.sdkDisclosureTableDependencyIssues 为空"
    ]
  },
  "submission.sdk_disclosure_table_ambiguous": {
    owner: "上架/合规负责人 + SDK 负责人",
    checklist: [
      "逐项核对 sdkDisclosureTableAmbiguityIssues 中的 sdkName、matchedDependencies 和 matchedNames",
      "把同一行中混写的多个 SDK 拆成独立表格行，分别填写用途、数据类型和共享方式",
      "如果确需合并披露，补充每个 SDK 与用途/数据主题的绑定说明，并保留人工复核证据",
      "确认拆分后的 SDK 清单、隐私材料正文和工程依赖声明保持一致"
    ],
    acceptance: [
      "重新扫描后 submission.sdk_disclosure_table_ambiguous 不再出现",
      "scan.submissionMaterials.sdkDisclosureTableAmbiguityIssues 为空"
    ]
  },
  "submission.sdk_disclosure_table_topic_mismatch": {
    owner: "上架/合规负责人 + SDK 负责人",
    checklist: [
      "逐项核对 sdkDisclosureTableTopicIssues 中的 type、dependency、rowTopics、projectTopics 和 requiredTopics",
      "对 unbacked_table_topic 确认表格行主题是否真实存在工程能力、权限、依赖或 ArkTS/Android 调用证据",
      "对 missing_dependency_topic 补齐依赖矩阵要求的 SDK 用途/数据主题，或记录该依赖不涉及对应主题的证据",
      "确认 SDK 清单、隐私材料正文、工程依赖和应用内说明保持一致"
    ],
    acceptance: [
      "重新扫描后 submission.sdk_disclosure_table_topic_mismatch 不再出现",
      "scan.submissionMaterials.sdkDisclosureTableTopicIssues 为空"
    ]
  },
  "config.build_profile_signing": {
    owner: "构建/发布负责人",
    checklist: [
      "补齐 build-profile.json5 的 signingConfigs",
      "确认每个 product.signingConfig 都能匹配已定义签名配置",
      "分别验证 debug、release 和上架包构建"
    ],
    acceptance: [
      "重新扫描后 config.build_profile_signing 不再出现",
      "CI 或本机构建能产出可安装/可上架包"
    ]
  },
  "config.appscope_required_fields": {
    owner: "上架/发布负责人",
    checklist: [
      "核对 bundleName 是否符合包名格式",
      "确认 versionCode 为正整数且按发布规则递增",
      "补齐 versionName、icon、label 并同步应用市场后台信息"
    ],
    acceptance: [
      "重新扫描后 config.appscope_required_fields 不再出现",
      "AppScope/app.json5 的关键字段与上架材料一致"
    ]
  },
  "config.module_entry_consistency": {
    owner: "迁移负责人",
    checklist: [
      "补齐 module.name、module.type 和 mainElement",
      "补齐 abilities 并确保 mainElement 精确匹配 Ability.name",
      "验证应用入口可启动并能在真机安装运行"
    ],
    acceptance: [
      "重新扫描后 config.module_entry_consistency 不再出现",
      "入口 Ability 在真机上可启动"
    ]
  },
  "deveco.structure_consistency": {
    owner: "迁移负责人 + 构建负责人",
    checklist: [
      "核对 build-profile.json5 的 modules[*].srcPath 是否指向真实模块目录",
      "确保每个模块目录下存在 src/main/module.json5",
      "确保 build-profile 模块名与 module.json5 的 module.name 一致",
      "把扫描到但未声明的模块补进 build-profile.json5，或移除无效目录"
    ],
    acceptance: [
      "重新扫描后 deveco.structure_consistency 不再出现",
      "DevEco Studio 能识别模块，Hvigor 构建入口可运行"
    ]
  },
  "deveco.hvigor_build_log_errors": {
    owner: "迁移负责人 + 构建负责人",
    checklist: [
      "按日志首个失败点分类确认是模块、资源、签名、依赖、SDK/工具链、编译语法还是产物打包问题",
      "补齐或修正对应配置、资源、证书/Profile、依赖锁文件、SDK 组件、ArkTS/TypeScript/JavaScript 源码或 HAP/HAR/HSP 输出路径",
      "重新执行 DevEco/Hvigor 构建并保存新的通过日志或失败日志",
      "把构建日志结论同步到迁移验收材料"
    ],
    acceptance: [
      "重新扫描后 deveco.hvigor_build_log_errors 不再出现，或日志问题已被替换成新的可处理失败点",
      "DevEco/Hvigor 构建日志能证明目标模块至少完成一次可复现构建"
    ]
  },
  "config.resource_reference_missing": {
    owner: "迁移负责人",
    checklist: [
      "补齐缺失的 $string、$media 或 $profile 资源",
      "或修正配置文件中的资源引用名称",
      "验证应用名称、图标、页面 profile 和权限 reason 均能解析"
    ],
    acceptance: [
      "重新扫描后 config.resource_reference_missing 不再出现",
      "资源引用在构建和真机启动时不报错"
    ]
  },
  "config.module_entry_files": {
    owner: "迁移负责人 + 测试负责人",
    checklist: [
      "核对 module.srcEntry 和 abilities[*].srcEntry 是否指向真实 ArkTS 文件",
      "核对 profile main_pages 中的页面路径是否存在于 src/main/ets 下",
      "补齐缺失 EntryAbility/Page 文件，或修正 module.json5/profile 路径",
      "用 DevEco/Hvigor 构建和真机启动入口复验"
    ],
    acceptance: [
      "重新扫描后 config.module_entry_files 不再出现",
      "入口 Ability 和 profile 页面在真机启动路径可打开"
    ]
  },
  "dependency.sdk_matrix_risk": {
    owner: "迁移负责人 + 对应业务负责人",
    checklist: [
      "按 SDK 风险矩阵确认供应商、风险类型和涉及主题",
      "验证是否存在 HarmonyOS 可用版本或替代方案",
      "补齐权限、隐私披露、真机行为和上架材料"
    ],
    acceptance: [
      "关键 SDK 在真机核心路径验证通过",
      "相关隐私/第三方 SDK 披露材料已补齐"
    ]
  },
  "dependency.version_reproducibility": {
    owner: "迁移负责人 + 构建负责人",
    checklist: [
      "把 latest、通配符和范围版本改成迁移验证过的精确版本",
      "对 Git/HTTP 依赖锁定提交哈希并记录来源",
      "对 file/path/workspace 依赖改成可审计包版本，或在 CI 中提供稳定路径",
      "提交并复核 lockfile，确保 CI 与本地解析一致"
    ],
    acceptance: [
      "重新扫描后 dependency.version_reproducibility 不再出现",
      "CI 和本地安装解析到同一批依赖版本"
    ]
  },
  "dependency.lockfile_coverage": {
    owner: "迁移负责人 + 构建负责人",
    checklist: [
      "确认每个依赖清单对应的包管理器",
      "提交 oh-package-lock、package-lock、pnpm-lock、yarn.lock、pubspec.lock 或 Gradle lockfile",
      "在 CI 中使用锁文件安装或校验模式",
      "对 Gradle 动态依赖启用 dependency locking，或改成固定版本"
    ],
    acceptance: [
      "重新扫描后 dependency.lockfile_coverage 不再出现",
      "CI 和本地安装能基于锁文件复现同一批依赖树"
    ]
  },
  "dependency.lockfile_consistency": {
    owner: "迁移负责人 + 构建负责人",
    checklist: [
      "重新运行对应包管理器安装命令生成锁文件",
      "确认清单中的直接依赖进入对应 lockfile",
      "把清单变更和锁文件变更放在同一次提交里",
      "在 CI 中开启锁文件一致性校验或 frozen lockfile 模式"
    ],
    acceptance: [
      "重新扫描后 dependency.lockfile_consistency 不再出现",
      "清单直接依赖能在对应 lockfile 中找到"
    ]
  },
  "react_native.native_bridge_inventory": {
    owner: "迁移负责人 + RN 原生模块负责人",
    checklist: [
      "列出 NativeModules、TurboModule、requireNativeComponent、NativeEventEmitter、JS 方法调用、事件订阅和原生组件渲染点",
      "列出 Android/iOS 原生 Module、Package、ViewManager、RCT export 文件和导出方法",
      "确认鸿蒙侧替代模块、JS API 名称、参数、事件、组件 props 和错误码保持兼容",
      "为每个原生模块补真机验证用例和降级路径"
    ],
    acceptance: [
      "每个 RN 原生模块都有鸿蒙替代或明确下线结论",
      "JS 调用、事件回调和异常路径在目标真机验证通过"
    ]
  },
  "flutter.platform_channel_inventory": {
    owner: "迁移负责人 + Flutter 插件负责人 + QA",
    checklist: [
      "从 pubspec.yaml 列出 Flutter 插件依赖，并标注可用、需替代、无替代或下线结论",
      "逐项确认 MethodChannel、EventChannel、BasicMessageChannel 和 PlatformView 的 Dart 侧契约、参数、事件和错误码",
      "核对 ohos/ 下 ArkTS/ETS 插件实现、registerWith、MethodChannel/EventChannel/PlatformView 生命周期和通道名匹配关系",
      "为每个插件和通道补目标真机验证用例、降级路径和负责人，不以 Flutter/DevEco 构建结果替代静态证据"
    ],
    acceptance: [
      "导出的 flutter-migration-tasks.jsonl/csv 能指向本地文件证据，且 offline/authRequired/writeback 边界为本地只读",
      "每个 Flutter 插件或通道都有 OHOS 实现证据、明确替代方案或下线结论",
      "MethodChannel、EventChannel、BasicMessageChannel、PlatformView 核心路径在目标真机完成迁移复核，不宣称签名、提交或审核通过"
    ]
  },
  "arkts.sensitive_api_usage": {
    owner: "迁移负责人 + 上架/合规负责人",
    checklist: [
      "逐项确认 ArkTS API/import 对应的系统能力、权限和隐私主题",
      "为 WebView、定位、相机/相册、录音/麦克风、文件、推送、支付/IAP 建立真机测试路径",
      "补齐隐私政策、权限说明、第三方 SDK 或商业化材料中的对应场景",
      "记录不可替代 API 的降级方案、截图证据和负责人"
    ],
    acceptance: [
      "scan.arktsApiUsages 中每个敏感能力都有处理结论",
      "核心路径在目标真机可复现通过，隐私和上架材料覆盖对应主题"
    ]
  },
  "arkts.permission_mapping_gap": {
    owner: "迁移负责人 + 上架/合规负责人",
    checklist: [
      "核对每个 ArkTS 定位、相机、相册、录音/麦克风 API 的用户触发场景",
      "在 module.json5 requestPermissions 中补齐候选权限",
      "为敏感权限补齐 reason、usedScene.abilities 和 usedScene.when",
      "同步隐私政策、权限弹窗说明和真机授权/拒绝测试"
    ],
    acceptance: [
      "重新扫描后 arkts.permission_mapping_gap 不再出现，或每个缺口都有明确不声明权限的验证依据",
      "涉及定位、相机、相册、录音/麦克风的核心路径在目标真机验证通过"
    ]
  },
  "dependency.payment_sdk": {
    owner: "商业化负责人",
    checklist: [
      "确认支付/IAP 场景属于实物服务、虚拟商品还是订阅",
      "准备商户、证书、商品、沙盒、回调、退款和截图材料",
      "验证支付成功、失败、取消、退款和回调幂等"
    ],
    acceptance: [
      "支付/IAP 沙盒链路可复现通过",
      "上架材料能解释商品权益、支付流程和退款方式"
    ]
  },
  "commercial.iap_validation_evidence": {
    owner: "商业化负责人 + 服务端负责人",
    checklist: [
      "确认 BillingClient 商品、订阅、消耗型商品和恢复购买路径",
      "补齐购买确认/消耗、purchaseToken、服务端票据校验、权益发放和退款恢复证据",
      "记录沙盒购买、取消、失败、重复回调、弱网和异常重试结果"
    ],
    acceptance: [
      "重新扫描后 scan.iapValidationIssues 为空，或每个缺口都有可审查的外部证据说明",
      "IAP 沙盒验收记录能证明购买闭环、票据校验和权益发放可复现"
    ]
  },
  "arkts.iap_validation_evidence": {
    owner: "商业化负责人 + 服务端负责人 + QA",
    checklist: [
      "确认 ArkTS IAPKit 商品、订阅、订单号、沙盒账号和用户取消路径",
      "补齐购买结果处理、确认/消耗/finish、purchaseToken/orderId 服务端票据校验、权益发放和恢复购买证据",
      "记录退款、订阅续费/取消、重复回调、弱网、失败/取消和目标真机矩阵结果"
    ],
    acceptance: [
      "重新扫描后 scan.iapValidationIssues 中不再存在 sourceLanguage=arkts 的缺口，或每个缺口都有可审查的外部证据说明",
      "ArkTS IAP 沙盒和目标真机验收记录能证明购买闭环、票据校验、权益发放、恢复购买和退款/订阅治理可复现"
    ]
  },
  "webview.detected": {
    owner: "迁移负责人 + 测试负责人",
    checklist: [
      "建立 WebView 专项测试页",
      "覆盖登录态、跳转、白屏、文件上传、JSBridge 和支付回调",
      "记录真机、网络异常和回退路径表现"
    ],
    acceptance: [
      "WebView 核心路径在目标真机通过",
      "白屏、跳转、上传和回调异常有可复现处理方案"
    ]
  }
};

function remediationForRule(rule) {
  return REMEDIATION_BY_RULE[rule.id] || {
    owner: defaultOwnerForRule(rule),
    checklist: [rule.recommendation],
    acceptance: [`重新扫描后确认 ${rule.id} 不再出现，或证据已更新为可接受状态`]
  };
}

function defaultOwnerForRule(rule) {
  if (rule.area === "submission") return "上架/合规负责人";
  if (rule.area === "commercial") return "商业化负责人";
  if (rule.area === "testing") return "测试负责人";
  if (rule.impact?.submission) return "迁移负责人 + 上架/合规负责人";
  return "迁移负责人";
}

function hasMissing(scan, id) {
  return (scan.missingHarmonyFiles || []).some((item) => item.id === id);
}

function hasPrivacyMaterial(scan) {
  return (scan.submissionMaterials?.privacyFiles || []).length > 0;
}

function webViewValidationIssues(scan) {
  return scan.webViewValidationIssues || [];
}

function androidOnlyWebViewSignals(scan) {
  return (scan.androidWebViewSignals || []).filter((item) => (item.sourceLanguage || "android") !== "arkts");
}

function androidWebViewValidationIssues(scan) {
  return webViewValidationIssues(scan).filter((issue) => (issue.sourceLanguage || "android") !== "arkts");
}

function arktsWebViewValidationIssues(scan) {
  return webViewValidationIssues(scan).filter((issue) => issue.sourceLanguage === "arkts");
}

function locationValidationIssues(scan) {
  return scan.locationValidationIssues || [];
}

function mapValidationIssues(scan) {
  return scan.mapValidationIssues || [];
}

function mapValidationEvidence(scan) {
  return mapValidationIssues(scan).map((issue) => ({
    kind: "android.map_validation_missing",
    file: issue.evidence?.file || "",
    line: issue.evidence?.line || 1,
    excerpt: issue.evidence?.excerpt || "map validation evidence",
    message: "Android 地图 SDK/MapView 缺少本地可见闭环证据",
    details: {
      type: issue.type || "",
      requiredSignals: issue.requiredSignals || [],
      requiredPattern: issue.requiredPattern || "",
      presentSignals: issue.presentSignals || [],
      signals: issue.signals || [],
      triggeringSignals: issue.triggeringSignals || [],
      action: issue.action || ""
    }
  }));
}

function locationValidationEvidence(scan) {
  return locationValidationEvidenceFromIssues(locationValidationIssues(scan), "location_validation_missing");
}

function androidOnlyLocationSignals(scan) {
  return (scan.androidLocationSignals || []).filter((item) => (item.sourceLanguage || "android") !== "arkts");
}

function androidLocationValidationIssues(scan) {
  return locationValidationIssues(scan).filter((issue) => (issue.sourceLanguage || "android") !== "arkts");
}

function arktsLocationValidationIssues(scan) {
  return locationValidationIssues(scan).filter((issue) => issue.sourceLanguage === "arkts");
}

function androidLocationValidationEvidence(scan) {
  return locationValidationEvidenceFromIssues(androidLocationValidationIssues(scan), "android.location_validation_missing");
}

function arktsLocationValidationEvidence(scan) {
  return locationValidationEvidenceFromIssues(arktsLocationValidationIssues(scan), "arkts.location_validation_missing");
}

function locationValidationEvidenceFromIssues(issues, kind) {
  return issues.map((issue) => ({
    kind,
    file: issue.evidence?.file || "",
    line: issue.evidence?.line || 1,
    excerpt: issue.evidence?.excerpt || issue.arktsApiUsage?.symbol || "location validation evidence",
    message: `定位缺少本地可见闭环证据: ${issue.arktsApiUsage?.module || issue.arktsApiUsage?.symbol || "location"}`,
    details: {
      type: issue.type || "",
      sourceLanguage: issue.sourceLanguage || "",
      arktsApiUsage: issue.arktsApiUsage || null,
      requiredSignals: issue.requiredSignals || [],
      requiredPattern: issue.requiredPattern || "",
      presentSignals: issue.presentSignals || [],
      signals: issue.signals || [],
      triggeringSignals: issue.triggeringSignals || [],
      action: issue.action || ""
    }
  }));
}

function backgroundTaskValidationIssues(scan) {
  return scan.backgroundTaskValidationIssues || [];
}

function backgroundTaskValidationEvidence(scan) {
  return backgroundTaskValidationIssues(scan).map((issue) => ({
    kind: "android.background_task_validation_missing",
    file: issue.evidence?.file || "",
    line: issue.evidence?.line || 1,
    excerpt: issue.evidence?.excerpt || "background task validation evidence",
    message: "Android 后台任务调度缺少本地可见闭环证据",
    details: {
      type: issue.type || "",
      requiredSignals: issue.requiredSignals || [],
      requiredPattern: issue.requiredPattern || "",
      presentSignals: issue.presentSignals || [],
      signals: issue.signals || [],
      triggeringSignals: issue.triggeringSignals || [],
      action: issue.action || ""
    }
  }));
}

function shareIntentValidationIssues(scan) {
  return scan.shareIntentValidationIssues || [];
}

function shareIntentValidationEvidence(scan) {
  return shareIntentValidationIssues(scan).map((issue) => ({
    kind: "android.share_intent_validation_missing",
    file: issue.evidence?.file || "",
    line: issue.evidence?.line || 1,
    excerpt: issue.evidence?.excerpt || "share intent validation evidence",
    message: "Android 分享/系统 Intent 缺少本地可见闭环证据",
    details: {
      type: issue.type || "",
      requiredSignals: issue.requiredSignals || [],
      requiredPattern: issue.requiredPattern || "",
      presentSignals: issue.presentSignals || [],
      signals: issue.signals || [],
      triggeringSignals: issue.triggeringSignals || [],
      action: issue.action || ""
    }
  }));
}

function deepLinkValidationIssues(scan) {
  return scan.deepLinkValidationIssues || [];
}

function deepLinkValidationEvidence(scan) {
  return deepLinkValidationIssues(scan).map((issue) => ({
    kind: "android.deep_link_validation_missing",
    file: issue.evidence?.file || "",
    line: issue.evidence?.line || 1,
    excerpt: issue.evidence?.excerpt || "deep link validation evidence",
    message: "深链/App Links 缺少本地可见回调闭环证据",
    details: {
      type: issue.type || "",
      requiredSignals: issue.requiredSignals || [],
      requiredPattern: issue.requiredPattern || "",
      presentSignals: issue.presentSignals || [],
      signals: issue.signals || [],
      triggeringLinks: issue.triggeringLinks || [],
      action: issue.action || ""
    }
  }));
}

function androidWebViewValidationEvidence(scan) {
  return webViewValidationEvidenceFromIssues(androidWebViewValidationIssues(scan), "android.webview_validation_missing");
}

function arktsWebViewValidationEvidence(scan) {
  return webViewValidationEvidenceFromIssues(arktsWebViewValidationIssues(scan), "arkts.webview_validation_missing");
}

function webViewValidationEvidence(scan) {
  return webViewValidationEvidenceFromIssues(webViewValidationIssues(scan), "webview_validation_missing");
}

function webViewValidationEvidenceFromIssues(issues, kind) {
  return issues.map((issue) => ({
    kind,
    file: issue.evidence?.file || "",
    line: issue.evidence?.line || 1,
    excerpt: issue.evidence?.excerpt || issue.arktsApiUsage?.symbol || "webview validation evidence",
    message: `WebView/ArkWeb 缺少本地可见迁移闭环证据: ${issue.arktsApiUsage?.module || issue.arktsApiUsage?.symbol || "webview"}`,
    details: {
      type: issue.type || "",
      sourceLanguage: issue.sourceLanguage || "",
      arktsApiUsage: issue.arktsApiUsage || null,
      requiredSignals: issue.requiredSignals || [],
      requiredPattern: issue.requiredPattern || "",
      presentSignals: issue.presentSignals || [],
      signals: issue.signals || [],
      triggeringSignals: issue.triggeringSignals || [],
      action: issue.action || ""
    }
  }));
}

function iapValidationIssues(scan) {
  return scan.iapValidationIssues || [];
}

function androidIapValidationIssues(scan) {
  return iapValidationIssues(scan).filter((issue) => issue.sourceLanguage !== "arkts");
}

function arktsIapValidationIssues(scan) {
  return iapValidationIssues(scan).filter((issue) => issue.sourceLanguage === "arkts");
}

function iapValidationEvidence(scan) {
  return androidIapValidationIssues(scan).map((issue) => ({
    kind: "commercial.iap_validation_missing",
    file: issue.evidence?.file || "",
    line: issue.evidence?.line || 1,
    excerpt: issue.evidence?.excerpt || issue.dependency || "iap validation evidence",
    message: `IAP 购买闭环缺少本地可见校验证据: ${issue.dependency || "BillingClient"}`,
    details: {
      type: issue.type || "",
      dependency: issue.dependency || "",
      matrixId: issue.matrixId || "",
      vendor: issue.vendor || "",
      requiredSignals: issue.requiredSignals || [],
      presentSignals: issue.presentSignals || [],
      signals: issue.signals || [],
      sourceLanguage: issue.sourceLanguage || "android",
      action: issue.action || ""
    }
  }));
}

function arktsIapValidationEvidence(scan) {
  return arktsIapValidationIssues(scan).map((issue) => ({
    kind: "arkts.iap_validation_missing",
    file: issue.evidence?.file || "",
    line: issue.evidence?.line || 1,
    excerpt: issue.evidence?.excerpt || issue.arktsApiUsage?.symbol || "ArkTS IAP validation evidence",
    message: `ArkTS IAP 购买闭环缺少本地可见校验证据: ${issue.arktsApiUsage?.symbol || issue.arktsApiUsage?.module || "IAPKit"}`,
    details: {
      type: issue.type || "",
      sourceLanguage: "arkts",
      arktsApiUsage: issue.arktsApiUsage || null,
      requiredSignals: issue.requiredSignals || [],
      requiredPattern: issue.requiredPattern || "",
      presentSignals: issue.presentSignals || [],
      signals: issue.signals || [],
      triggeringSignals: issue.triggeringSignals || [],
      action: issue.action || ""
    }
  }));
}

function accountAuthValidationIssues(scan) {
  return scan.accountAuthValidationIssues || [];
}

function accountAuthValidationEvidence(scan) {
  return accountAuthValidationIssues(scan).map((issue) => ({
    kind: "identity.account_auth_validation_missing",
    file: issue.evidence?.file || "",
    line: issue.evidence?.line || 1,
    excerpt: issue.evidence?.excerpt || issue.dependency || issue.arktsApiUsage?.symbol || "account auth validation evidence",
    message: `账号登录/OAuth 缺少本地可见闭环证据: ${issue.dependency || issue.callback?.host || issue.arktsApiUsage?.module || "account callback"}`,
    details: {
      type: issue.type || "",
      sourceLanguage: issue.sourceLanguage || "",
      dependency: issue.dependency || "",
      matrixId: issue.matrixId || "",
      vendor: issue.vendor || "",
      callback: issue.callback || null,
      arktsApiUsage: issue.arktsApiUsage || null,
      requiredSignals: issue.requiredSignals || [],
      presentSignals: issue.presentSignals || [],
      signals: issue.signals || [],
      action: issue.action || ""
    }
  }));
}

function notificationPushValidationIssues(scan) {
  return scan.notificationPushValidationIssues || [];
}

function androidOnlyNotificationSignals(scan) {
  return (scan.androidNotificationSignals || []).filter((item) => (item.sourceLanguage || "android") !== "arkts");
}

function androidNotificationPushValidationIssues(scan) {
  return notificationPushValidationIssues(scan).filter((issue) => (issue.sourceLanguage || "android") !== "arkts");
}

function arktsNotificationPushValidationIssues(scan) {
  return notificationPushValidationIssues(scan).filter((issue) => issue.sourceLanguage === "arkts");
}

function androidNotificationPushValidationEvidence(scan) {
  return notificationPushValidationEvidenceFromIssues(androidNotificationPushValidationIssues(scan), "android.notification_push_validation_missing");
}

function arktsNotificationPushValidationEvidence(scan) {
  return notificationPushValidationEvidenceFromIssues(arktsNotificationPushValidationIssues(scan), "arkts.notification_push_validation_missing");
}

function mediaPickerValidationIssues(scan) {
  return scan.mediaPickerValidationIssues || [];
}

function androidOnlyMediaSignals(scan) {
  return (scan.androidMediaSignals || []).filter((item) => (item.sourceLanguage || "android") !== "arkts");
}

function androidMediaPickerValidationIssues(scan) {
  return mediaPickerValidationIssues(scan).filter((issue) => (issue.sourceLanguage || "android") !== "arkts");
}

function arktsMediaPickerValidationIssues(scan) {
  return mediaPickerValidationIssues(scan).filter((issue) => issue.sourceLanguage === "arkts");
}

function androidMediaPickerValidationEvidence(scan) {
  return mediaPickerValidationEvidenceFromIssues(androidMediaPickerValidationIssues(scan), "android.media_picker_validation_missing");
}

function arktsMediaPickerValidationEvidence(scan) {
  return mediaPickerValidationEvidenceFromIssues(arktsMediaPickerValidationIssues(scan), "arkts.media_picker_validation_missing");
}

function mediaPickerValidationEvidenceFromIssues(issues, evidenceKind) {
  return issues.map((issue) => ({
    kind: evidenceKind,
    file: issue.evidence?.file || "",
    line: issue.evidence?.line || 1,
    excerpt: issue.evidence?.excerpt || "media picker validation evidence",
    message: "相机/相册/媒体选择缺少本地可见闭环证据",
    details: {
      type: issue.type || "",
      sourceLanguage: issue.sourceLanguage || "android",
      arktsApiUsage: issue.arktsApiUsage || null,
      requiredSignals: issue.requiredSignals || [],
      requiredPattern: issue.requiredPattern || "",
      presentSignals: issue.presentSignals || [],
      signals: issue.signals || [],
      triggeringSignals: issue.triggeringSignals || [],
      action: issue.action || ""
    }
  }));
}

function audioMicrophoneValidationIssues(scan) {
  return scan.audioMicrophoneValidationIssues || [];
}

function arktsAudioMicrophoneValidationIssues(scan) {
  return audioMicrophoneValidationIssues(scan).filter((issue) => issue.sourceLanguage === "arkts");
}

function arktsAudioMicrophoneValidationEvidence(scan) {
  return audioMicrophoneValidationEvidenceFromIssues(arktsAudioMicrophoneValidationIssues(scan), "arkts.audio_microphone_validation_missing");
}

function audioMicrophoneValidationEvidenceFromIssues(issues, evidenceKind) {
  return issues.map((issue) => ({
    kind: evidenceKind,
    file: issue.evidence?.file || "",
    line: issue.evidence?.line || 1,
    excerpt: issue.evidence?.excerpt || "audio microphone validation evidence",
    message: "音频/麦克风缺少本地可见闭环证据",
    details: {
      type: issue.type || "",
      sourceLanguage: issue.sourceLanguage || "arkts",
      arktsApiUsage: issue.arktsApiUsage || null,
      requiredSignals: issue.requiredSignals || [],
      requiredPattern: issue.requiredPattern || "",
      presentSignals: issue.presentSignals || [],
      signals: issue.signals || [],
      triggeringSignals: issue.triggeringSignals || [],
      action: issue.action || ""
    }
  }));
}

function networkRequestValidationIssues(scan) {
  return scan.networkRequestValidationIssues || [];
}

function arktsNetworkRequestValidationIssues(scan) {
  return networkRequestValidationIssues(scan).filter((issue) => issue.sourceLanguage === "arkts");
}

function arktsNetworkRequestValidationEvidence(scan) {
  return networkRequestValidationEvidenceFromIssues(arktsNetworkRequestValidationIssues(scan), "arkts.network_request_validation_missing");
}

function networkRequestValidationEvidenceFromIssues(issues, evidenceKind) {
  return issues.map((issue) => ({
    kind: evidenceKind,
    file: issue.evidence?.file || "",
    line: issue.evidence?.line || 1,
    excerpt: issue.evidence?.excerpt || "network request validation evidence",
    message: "网络请求缺少本地可见闭环证据",
    details: {
      type: issue.type || "",
      sourceLanguage: issue.sourceLanguage || "arkts",
      arktsApiUsage: issue.arktsApiUsage || null,
      requiredSignals: issue.requiredSignals || [],
      requiredPattern: issue.requiredPattern || "",
      presentSignals: issue.presentSignals || [],
      signals: issue.signals || [],
      triggeringSignals: issue.triggeringSignals || [],
      action: issue.action || ""
    }
  }));
}

function storageFileValidationIssues(scan) {
  return scan.storageFileValidationIssues || [];
}

function androidOnlyStorageSignals(scan) {
  return (scan.androidStorageSignals || []).filter((item) => (item.sourceLanguage || "android") !== "arkts");
}

function androidStorageFileValidationIssues(scan) {
  return storageFileValidationIssues(scan).filter((issue) => (issue.sourceLanguage || "android") !== "arkts");
}

function arktsStorageFileValidationIssues(scan) {
  return storageFileValidationIssues(scan).filter((issue) => issue.sourceLanguage === "arkts");
}

function androidStorageFileValidationEvidence(scan) {
  return storageFileValidationEvidenceFromIssues(androidStorageFileValidationIssues(scan), "android.storage_file_validation_missing");
}

function arktsStorageFileValidationEvidence(scan) {
  return storageFileValidationEvidenceFromIssues(arktsStorageFileValidationIssues(scan), "arkts.storage_file_validation_missing");
}

function storageFileValidationEvidence(scan) {
  return storageFileValidationEvidenceFromIssues(storageFileValidationIssues(scan), "storage_file_validation_missing");
}

function storageFileValidationEvidenceFromIssues(issues, kind) {
  return issues.map((issue) => ({
    kind,
    file: issue.evidence?.file || "",
    line: issue.evidence?.line || 1,
    excerpt: issue.evidence?.excerpt || issue.arktsApiUsage?.symbol || "storage file validation evidence",
    message: `存储/文件缺少本地可见读写闭环证据: ${issue.arktsApiUsage?.module || issue.arktsApiUsage?.symbol || "storage/file"}`,
    details: {
      type: issue.type || "",
      sourceLanguage: issue.sourceLanguage || "",
      arktsApiUsage: issue.arktsApiUsage || null,
      requiredSignals: issue.requiredSignals || [],
      requiredPattern: issue.requiredPattern || "",
      presentSignals: issue.presentSignals || [],
      signals: issue.signals || [],
      triggeringSignals: issue.triggeringSignals || [],
      action: issue.action || ""
    }
  }));
}

function deviceCapabilityValidationIssues(scan) {
  return scan.deviceCapabilityValidationIssues || [];
}

function androidDeviceCapabilityValidationIssues(scan) {
  return deviceCapabilityValidationIssues(scan).filter((issue) => (issue.sourceLanguage || "android") !== "arkts");
}

function arktsDeviceCapabilityValidationIssues(scan) {
  return deviceCapabilityValidationIssues(scan).filter((issue) => issue.sourceLanguage === "arkts");
}

function androidDeviceCapabilityValidationEvidence(scan) {
  return deviceCapabilityValidationEvidenceFromIssues(androidDeviceCapabilityValidationIssues(scan), "android.device_capability_validation_missing");
}

function arktsDeviceCapabilityValidationEvidence(scan) {
  return deviceCapabilityValidationEvidenceFromIssues(arktsDeviceCapabilityValidationIssues(scan), "arkts.device_capability_validation_missing");
}

function deviceCapabilityValidationEvidence(scan) {
  return deviceCapabilityValidationEvidenceFromIssues(deviceCapabilityValidationIssues(scan), "device_capability_validation_missing");
}

function deviceCapabilityValidationEvidenceFromIssues(issues, kind) {
  return issues.map((issue) => ({
    kind,
    file: issue.evidence?.file || "",
    line: issue.evidence?.line || 1,
    excerpt: issue.evidence?.excerpt || "device capability validation evidence",
    message: "蓝牙/BLE/NFC/扫码设备能力缺少本地可见闭环证据",
    details: {
      type: issue.type || "",
      sourceLanguage: issue.sourceLanguage || "android",
      arktsApiUsage: issue.arktsApiUsage || null,
      requiredSignals: issue.requiredSignals || [],
      requiredPattern: issue.requiredPattern || "",
      presentSignals: issue.presentSignals || [],
      signals: issue.signals || [],
      triggeringSignals: issue.triggeringSignals || [],
      action: issue.action || ""
    }
  }));
}

function securityAuthValidationIssues(scan) {
  return scan.securityAuthValidationIssues || [];
}

function securityAuthValidationEvidence(scan) {
  return securityAuthValidationIssues(scan).map((issue) => ({
    kind: "android.security_auth_validation_missing",
    file: issue.evidence?.file || "",
    line: issue.evidence?.line || 1,
    excerpt: issue.evidence?.excerpt || "security auth validation evidence",
    message: "生物认证/Keystore/加密存储缺少本地可见闭环证据",
    details: {
      type: issue.type || "",
      requiredSignals: issue.requiredSignals || [],
      requiredPattern: issue.requiredPattern || "",
      presentSignals: issue.presentSignals || [],
      signals: issue.signals || [],
      triggeringSignals: issue.triggeringSignals || [],
      action: issue.action || ""
    }
  }));
}

function notificationPushValidationEvidence(scan) {
  return notificationPushValidationEvidenceFromIssues(notificationPushValidationIssues(scan), "notification_push_validation_missing");
}

function notificationPushValidationEvidenceFromIssues(issues, kind) {
  return issues.map((issue) => ({
    kind,
    file: issue.evidence?.file || "",
    line: issue.evidence?.line || 1,
    excerpt: issue.evidence?.excerpt || issue.dependency || issue.component?.name || issue.permission || issue.arktsApiUsage?.symbol || "notification push validation evidence",
    message: `通知/推送缺少本地可见闭环证据: ${issue.dependency || issue.component?.name || issue.permission || issue.arktsApiUsage?.module || issue.arktsApiUsage?.symbol || "notification/push"}`,
    details: {
      type: issue.type || "",
      sourceLanguage: issue.sourceLanguage || "",
      dependency: issue.dependency || "",
      matrixId: issue.matrixId || "",
      vendor: issue.vendor || "",
      component: issue.component || null,
      permission: issue.permission || "",
      arktsApiUsage: issue.arktsApiUsage || null,
      requiredSignals: issue.requiredSignals || [],
      requiredPattern: issue.requiredPattern || "",
      presentSignals: issue.presentSignals || [],
      signals: issue.signals || [],
      triggeringSignals: issue.triggeringSignals || [],
      action: issue.action || ""
    }
  }));
}

function isHarmonyPermissionDetail(item) {
  return (item?.platform || "harmonyos") !== "android";
}

function isAndroidSensitivePermission(item) {
  return item?.platform === "android" && item.sensitivity !== "normal";
}

function isAndroidEntrypointComponent(item) {
  if (!item) return false;
  return item.exported === "true" || Number(item.intentFilters) > 0;
}

function isAndroidBackgroundComponent(item) {
  return Boolean(item && ["service", "receiver", "provider"].includes(item.type));
}

function androidComponentAction(item) {
  if (item.type === "activity") return "映射为鸿蒙页面/Ability 入口，确认启动参数、外部唤起和路由行为";
  if (item.type === "service") return "评估是否需要后台任务、长任务、通知或系统能力替代，并验证生命周期差异";
  if (item.type === "receiver") return "梳理广播触发来源，改造为鸿蒙事件、通知、任务或业务回调";
  if (item.type === "provider") return "评估数据共享边界、权限控制和鸿蒙侧替代存储/共享方案";
  return "记录组件职责、入口条件和鸿蒙侧替代方案";
}

function androidComponentMigrationRisk(item) {
  if (item.exported === "true") return "external_entry";
  if (Number(item.intentFilters) > 0) return "intent_entry";
  if (item.type === "service") return "background_component";
  if (item.type === "receiver") return "callback_component";
  if (item.type === "provider") return "data_sharing_boundary";
  return "internal_component";
}

function hasDependencyVersionRisk(item) {
  if (!item?.versionRisk || item.versionRisk.reproducible) return false;
  if (item.versionRisk.kind === "unknown" && item.kind === "general" && item.source !== "matrix") return false;
  return true;
}

function hasPrivacySensitiveSurface(scan) {
  const sensitivePermission = (scan.permissionDetails || []).some((item) => item.sensitivity !== "normal");
  const sensitiveCapability = (scan.capabilities || []).some((item) => ["IAP/订阅", "支付", "地图定位", "文件访问", "相册/相机", "录音/麦克风"].includes(item));
  const sensitiveDependency = (scan.dependencyDetails || []).some((item) => ["payment", "iap", "location", "file_media"].includes(item.kind));
  const sensitiveArktsApi = (scan.arktsApiUsages || []).some((item) => (item.topics || []).some((topic) => ["payment", "iap", "location", "file", "media", "audio", "push"].includes(topic)));
  return sensitivePermission || sensitiveCapability || sensitiveDependency || sensitiveArktsApi;
}

function requiredPrivacyTopics(scan) {
  const topics = new Set();
  (scan.permissionDetails || []).forEach((item) => {
    if (item.sensitivity === "normal") return;
    addTopicsForPermission(topics, item.name);
  });
  (scan.dependencyDetails || []).forEach((item) => {
    addTopicsForDependencyKind(topics, item.kind);
  });
  (scan.capabilities || []).forEach((item) => {
    addTopicsForCapability(topics, item);
  });
  (scan.arktsApiUsages || []).forEach((item) => {
    (item.topics || []).filter(isPrivacyMaterialTopic).forEach((topic) => topics.add(topic));
  });
  return Array.from(topics);
}

function missingPrivacyTopics(scan) {
  const covered = new Set(scan.submissionMaterials?.privacyTopics || []);
  return requiredPrivacyTopics(scan).filter((topic) => !covered.has(topic));
}

function privacyMaterialIncompleteEvidence(scan) {
  const missing = new Set(missingPrivacyTopics(scan));
  const evidence = privacyMaterialTriggerEvidence(scan).filter((item) => {
    return evidencePrivacyTopics(item).some((topic) => missing.has(topic));
  });
  (scan.evidence || [])
    .filter((item) => item.kind === "submission.privacy_file" || item.kind === "submission.privacy_topic")
    .forEach((item) => evidence.push(item));
  return evidence;
}

function missingSdkDisclosures(scan) {
  return scan.submissionMaterials?.missingSdkDisclosures || [];
}

function sdkDisclosureIncompleteEvidence(scan) {
  const evidence = missingSdkDisclosures(scan).map((item) => ({
    kind: "submission.sdk_disclosure_missing",
    file: item.evidence?.file || "",
    line: item.evidence?.line || 1,
    excerpt: item.dependency || item.vendor || "sdk",
    message: `隐私材料缺少 SDK 具名披露: ${item.vendor || item.dependency}`,
    details: {
      dependency: item.dependency,
      vendor: item.vendor || "",
      matrixId: item.matrixId || "",
      expectedNames: item.expectedNames || []
    }
  }));
  (scan.evidence || [])
    .filter((item) => item.kind === "submission.privacy_file")
    .forEach((item) => evidence.push(item));
  return evidence;
}

function missingSdkDisclosureTopics(scan) {
  return scan.submissionMaterials?.missingSdkDisclosureTopics
    || (scan.submissionMaterials?.sdkDisclosures || []).filter((item) => item.topicStatus === "missing_topics");
}

function sdkDisclosureTopicIncompleteEvidence(scan) {
  const evidence = missingSdkDisclosureTopics(scan).map((item) => ({
    kind: "submission.sdk_disclosure_topic_missing",
    file: item.evidence?.file || "",
    line: item.evidence?.line || 1,
    excerpt: item.dependency || item.vendor || "sdk",
    message: `隐私材料缺少 SDK 用途/数据主题披露: ${(item.missingTopics || []).join(", ")}`,
    details: {
      dependency: item.dependency,
      vendor: item.vendor || "",
      matrixId: item.matrixId || "",
      requiredTopics: item.requiredTopics || [],
      coveredTopics: item.coveredTopics || [],
      missingTopics: item.missingTopics || [],
      unboundTopics: item.unboundTopics || [],
      topicBinding: item.topicBinding || "near_sdk_name",
      tableEvidence: (item.tableEvidence || []).map((row) => ({
        file: row.file,
        line: row.line,
        format: row.format,
        headers: row.headers || [],
        cells: row.cells || []
      }))
    }
  }));
  missingSdkDisclosureTopics(scan).forEach((item) => {
    (item.tableEvidence || []).forEach((row) => {
      evidence.push({
        kind: "submission.sdk_disclosure_table_match",
        file: row.file,
        line: row.line,
        excerpt: row.rowText || item.dependency,
        message: `隐私材料 SDK 表格行已具名披露 ${item.vendor || item.dependency}`,
        details: {
          dependency: item.dependency,
          vendor: item.vendor || "",
          matrixId: item.matrixId || "",
          format: row.format || "",
          headers: row.headers || [],
          columnMap: row.columnMap || {},
          matchedName: row.matchedName || ""
        }
      });
    });
    (item.privacyEvidence || []).forEach((match) => {
      evidence.push({
        kind: "submission.sdk_disclosure_match",
        file: match.file,
        line: match.line,
        excerpt: match.excerpt || match.name || item.dependency,
        message: `隐私材料已具名披露 ${item.vendor || item.dependency}`,
        details: {
          dependency: item.dependency,
          vendor: item.vendor || "",
          matrixId: item.matrixId || "",
          matchedName: match.name || ""
        }
      });
    });
    (item.topicEvidence || []).forEach((match) => {
      evidence.push({
        kind: "submission.sdk_disclosure_topic_match",
        file: match.file,
        line: match.line,
        excerpt: match.excerpt || match.topic,
        message: `隐私材料覆盖 SDK 用途/数据主题 ${match.topic}`,
        details: {
          dependency: item.dependency,
          vendor: item.vendor || "",
          matrixId: item.matrixId || "",
          topic: match.topic,
          keyword: match.keyword || "",
          binding: match.binding || ""
        }
      });
    });
    (item.unboundTopicEvidence || []).forEach((match) => {
      evidence.push({
        kind: "submission.sdk_disclosure_topic_unbound",
        file: match.file,
        line: match.line,
        excerpt: match.excerpt || match.topic,
        message: `隐私材料主题 ${match.topic} 未绑定到 SDK 披露项`,
        details: {
          dependency: item.dependency,
          vendor: item.vendor || "",
          matrixId: item.matrixId || "",
          topic: match.topic,
          keyword: match.keyword || "",
          binding: match.binding || "document_wide_only"
        }
      });
    });
  });
  (scan.evidence || [])
    .filter((item) => item.kind === "submission.privacy_file")
    .forEach((item) => evidence.push(item));
  return evidence;
}

function sdkDisclosureTableIssues(scan) {
  return scan.submissionMaterials?.sdkDisclosureTableIssues || [];
}

function sdkDisclosureTableIncompleteEvidence(scan) {
  return sdkDisclosureTableIssues(scan).map((issue) => ({
    kind: "submission.sdk_disclosure_table_column_missing",
    file: issue.file || "",
    line: issue.line || 1,
    excerpt: (issue.headers || []).join(" | ") || "sdk disclosure table",
    message: `SDK 披露表格缺少关键列: ${(issue.missingColumns || []).join(", ")}`,
    details: {
      format: issue.format || "",
      headers: issue.headers || [],
      presentColumns: issue.presentColumns || [],
      missingColumns: issue.missingColumns || [],
      rowCount: issue.rowCount || 0,
      rowLines: issue.rowLines || []
    }
  }));
}

function sdkDisclosureTableCellIssues(scan) {
  return scan.submissionMaterials?.sdkDisclosureTableCellIssues || [];
}

function sdkDisclosureTableCellIncompleteEvidence(scan) {
  return sdkDisclosureTableCellIssues(scan).map((issue) => ({
    kind: "submission.sdk_disclosure_table_cell_empty",
    file: issue.file || "",
    line: issue.line || 1,
    excerpt: issue.rowText || issue.sdkName || "sdk disclosure row",
    message: `SDK 披露表格关键单元格为空: ${(issue.emptyColumns || []).join(", ")}`,
    details: {
      tableId: issue.tableId || "",
      format: issue.format || "",
      headers: issue.headers || [],
      cells: issue.cells || [],
      sdkName: issue.sdkName || "",
      presentColumns: issue.presentColumns || [],
      emptyColumns: issue.emptyColumns || [],
      emptyRequiredCells: issue.emptyRequiredCells || issue.emptyColumns || [],
      requiredColumns: issue.requiredColumns || []
    }
  }));
}

function sdkDisclosureTableVagueCellIssues(scan) {
  return scan.submissionMaterials?.sdkDisclosureTableVagueCellIssues || [];
}

function sdkDisclosureTableVagueCellEvidence(scan) {
  return sdkDisclosureTableVagueCellIssues(scan).map((issue) => ({
    kind: "submission.sdk_disclosure_table_vague_cell",
    file: issue.file || "",
    line: issue.line || 1,
    excerpt: issue.rowText || issue.sdkName || "sdk disclosure row",
    message: `SDK 披露表格关键单元格不可审查: ${(issue.vagueCells || []).map((cell) => cell.column).join(", ")}`,
    details: {
      tableId: issue.tableId || "",
      format: issue.format || "",
      headers: issue.headers || [],
      cells: issue.cells || [],
      sdkName: issue.sdkName || "",
      vagueCells: issue.vagueCells || [],
      tableRowCount: issue.tableRowCount || 0,
      row: issue.row || null
    }
  }));
}

function sdkDisclosureTableCopyPasteIssues(scan) {
  return scan.submissionMaterials?.sdkDisclosureTableCopyPasteIssues || [];
}

function sdkDisclosureTableCopyPasteEvidence(scan) {
  return sdkDisclosureTableCopyPasteIssues(scan).map((issue) => ({
    kind: "submission.sdk_disclosure_table_copy_paste",
    file: issue.rows?.[0]?.row?.file || "",
    line: issue.rows?.[0]?.row?.line || 1,
    excerpt: issue.signature || "sdk disclosure copy paste",
    message: `SDK 披露表格多行疑似复制粘贴: ${(issue.rows || []).map((row) => row.sdkName).filter(Boolean).join(", ")}`,
    details: {
      type: issue.type || "",
      signature: issue.signature || "",
      repeatedColumns: issue.repeatedColumns || [],
      valuesByColumn: issue.valuesByColumn || {},
      rows: issue.rows || [],
      matchedDependencies: issue.matchedDependencies || [],
      tableRowCount: issue.tableRowCount || 0,
      tableFiles: issue.tableFiles || []
    }
  }));
}

function sdkDisclosureTableDuplicateRowIssues(scan) {
  return scan.submissionMaterials?.sdkDisclosureTableDuplicateRowIssues || [];
}

function sdkDisclosureTableDuplicateRowEvidence(scan) {
  return sdkDisclosureTableDuplicateRowIssues(scan).map((issue) => ({
    kind: "submission.sdk_disclosure_table_duplicate_row",
    file: issue.rows?.[0]?.row?.file || "",
    line: issue.rows?.[0]?.row?.line || 1,
    excerpt: issue.sdkName || issue.signature || "sdk disclosure duplicate row",
    message: `同一 SDK 披露表格行重复: ${issue.sdkName || issue.normalizedSdkName || "未命名 SDK"}`,
    details: {
      type: issue.type || "",
      signature: issue.signature || "",
      repeatedColumns: issue.repeatedColumns || [],
      valuesByColumn: issue.valuesByColumn || {},
      sdkName: issue.sdkName || "",
      normalizedSdkName: issue.normalizedSdkName || "",
      matchedDependency: issue.matchedDependency || {},
      rows: issue.rows || [],
      rowCount: issue.rowCount || 0,
      tableRowCount: issue.tableRowCount || 0,
      tableFiles: issue.tableFiles || []
    }
  }));
}

function sdkDisclosureTableVendorMismatchIssues(scan) {
  return scan.submissionMaterials?.sdkDisclosureTableVendorMismatchIssues || [];
}

function sdkDisclosureTableVendorMismatchEvidence(scan) {
  return sdkDisclosureTableVendorMismatchIssues(scan).map((issue) => ({
    kind: "submission.sdk_disclosure_table_vendor_mismatch",
    file: issue.row?.file || "",
    line: issue.row?.line || 1,
    excerpt: issue.sdkName || issue.vendorValue || "sdk disclosure vendor mismatch",
    message: `SDK 披露表格供应商列不一致: ${issue.sdkName || "未命名 SDK 行"} -> ${issue.vendorValue || "未填写供应商"}`,
    details: {
      type: issue.type || "",
      sdkName: issue.sdkName || "",
      vendorValue: issue.vendorValue || "",
      expectedVendors: issue.expectedVendors || [],
      expectedNames: issue.expectedNames || [],
      mismatchReason: issue.mismatchReason || "",
      matchedDependency: issue.matchedDependency || {},
      otherDependencyMatches: issue.otherDependencyMatches || [],
      row: issue.row || null,
      tableRowCount: issue.tableRowCount || 0,
      tableFiles: issue.tableFiles || []
    }
  }));
}

function sdkDisclosureTableConflictIssues(scan) {
  return scan.submissionMaterials?.sdkDisclosureTableConflictIssues || [];
}

function sdkDisclosureTableConflictEvidence(scan) {
  return sdkDisclosureTableConflictIssues(scan).map((issue) => ({
    kind: "submission.sdk_disclosure_table_conflict",
    file: issue.rows?.[0]?.file || "",
    line: issue.rows?.[0]?.line || 1,
    excerpt: issue.sdkName || "sdk disclosure conflict",
    message: `同一 SDK 披露表格内容不一致: ${issue.sdkName || issue.normalizedSdkName}`,
    details: {
      sdkName: issue.sdkName || "",
      normalizedSdkName: issue.normalizedSdkName || "",
      conflictingColumns: issue.conflictingColumns || [],
      valuesByColumn: issue.valuesByColumn || {},
      rowCount: issue.rowCount || 0,
      rows: issue.rows || []
    }
  }));
}

function sdkDisclosureTableDependencyIssues(scan) {
  return scan.submissionMaterials?.sdkDisclosureTableDependencyIssues || [];
}

function sdkDisclosureTableDependencyMismatchEvidence(scan) {
  return sdkDisclosureTableDependencyIssues(scan).map((issue) => ({
    kind: "submission.sdk_disclosure_table_dependency_mismatch",
    file: issue.evidence?.file || issue.row?.file || "",
    line: issue.evidence?.line || issue.row?.line || 1,
    excerpt: issue.dependency || issue.sdkName || issue.type || "sdk disclosure table dependency mismatch",
    message: issue.type === "missing_table_row"
      ? `SDK 披露表格缺少工程依赖行: ${issue.vendor || issue.dependency}`
      : `SDK 披露表格行未匹配工程依赖: ${issue.sdkName}`,
    details: {
      type: issue.type || "",
      dependency: issue.dependency || "",
      vendor: issue.vendor || "",
      matrixId: issue.matrixId || "",
      expectedNames: issue.expectedNames || [],
      sdkName: issue.sdkName || "",
      normalizedSdkName: issue.normalizedSdkName || "",
      row: issue.row || null,
      tableRowCount: issue.tableRowCount || 0,
      tableFiles: issue.tableFiles || [],
      knownDependencies: issue.knownDependencies || []
    }
  }));
}

function sdkDisclosureTableAmbiguityIssues(scan) {
  return scan.submissionMaterials?.sdkDisclosureTableAmbiguityIssues || [];
}

function sdkDisclosureTableAmbiguityEvidence(scan) {
  return sdkDisclosureTableAmbiguityIssues(scan).map((issue) => ({
    kind: "submission.sdk_disclosure_table_ambiguous",
    file: issue.row?.file || "",
    line: issue.row?.line || 1,
    excerpt: issue.sdkName || issue.type || "sdk disclosure table ambiguity",
    message: `SDK 披露表格一行命中多个工程依赖: ${(issue.matchedNames || []).join(", ")}`,
    details: {
      type: issue.type || "",
      sdkName: issue.sdkName || "",
      normalizedSdkName: issue.normalizedSdkName || "",
      row: issue.row || null,
      matchedDependencies: issue.matchedDependencies || [],
      matchedNames: issue.matchedNames || [],
      tableRowCount: issue.tableRowCount || 0,
      tableFiles: issue.tableFiles || []
    }
  }));
}

function sdkDisclosureTableTopicIssues(scan) {
  return scan.submissionMaterials?.sdkDisclosureTableTopicIssues || [];
}

function sdkDisclosureTableTopicMismatchEvidence(scan) {
  return sdkDisclosureTableTopicIssues(scan).map((issue) => ({
    kind: "submission.sdk_disclosure_table_topic_mismatch",
    file: issue.row?.file || issue.evidence?.file || "",
    line: issue.row?.line || issue.evidence?.line || 1,
    excerpt: `${issue.dependency || issue.sdkName || "sdk disclosure table"}:${issue.type || "topic_mismatch"}`,
    message: issue.type === "unbacked_table_topic"
      ? `SDK 表格行存在工程证据未支撑主题: ${(issue.unbackedTopics || []).join(", ")}`
      : `SDK 表格行缺少依赖要求主题: ${(issue.missingTopics || []).join(", ")}`,
    details: {
      type: issue.type || "",
      dependency: issue.dependency || "",
      vendor: issue.vendor || "",
      matrixId: issue.matrixId || "",
      sdkName: issue.sdkName || "",
      normalizedSdkName: issue.normalizedSdkName || "",
      rowTopics: issue.rowTopics || [],
      projectTopics: issue.projectTopics || [],
      requiredTopics: issue.requiredTopics || [],
      unbackedTopics: issue.unbackedTopics || [],
      missingTopics: issue.missingTopics || [],
      row: issue.row || null,
      tableRowCount: issue.tableRowCount || 0
    }
  }));
}

function evidencePrivacyTopics(item) {
  const topics = new Set();
  if (item.details?.permission) addTopicsForPermission(topics, item.details.permission);
  if (item.details?.dependencyKind) addTopicsForDependencyKind(topics, item.details.dependencyKind);
  if (item.details?.capability) addTopicsForCapability(topics, item.details.capability);
  if (item.details?.originalKind) addTopicsForCapabilityKind(topics, item.details.originalKind);
  if (Array.isArray(item.details?.topics)) item.details.topics.forEach((topic) => topics.add(topic));
  return Array.from(topics);
}

function addTopicsForPermission(topics, permission) {
  if (/LOCATION/i.test(permission)) topics.add("location");
  if (/CAMERA|READ_IMAGEVIDEO|WRITE_IMAGEVIDEO|READ_MEDIA|MEDIA|READ_EXTERNAL_STORAGE|WRITE_EXTERNAL_STORAGE/i.test(permission)) topics.add("media");
  if (/MICROPHONE|RECORD_AUDIO/i.test(permission)) {
    topics.add("audio");
    topics.add("media");
  }
  if (/CONTACTS|CALENDAR|HEALTH|SENSORS|PHONE_STATE|CALL_PHONE|READ_SMS|SEND_SMS/i.test(permission)) topics.add("personal_information");
}

function addTopicsForDependencyKind(topics, kind) {
  if (kind === "payment") {
    topics.add("payment");
    topics.add("third_party_sdk");
  }
  if (kind === "iap") {
    topics.add("iap");
    topics.add("payment");
  }
  if (kind === "location") topics.add("location");
  if (kind === "file_media") {
    topics.add("file");
    topics.add("media");
  }
  if (kind === "push") topics.add("push");
  if (kind === "analytics") {
    topics.add("analytics");
    topics.add("device_identifier");
    topics.add("personal_information");
  }
  if (kind === "crash_reporting") {
    topics.add("crash_reporting");
    topics.add("diagnostics");
    topics.add("device_identifier");
  }
  if (kind === "ads") {
    topics.add("ads");
    topics.add("advertising_id");
    topics.add("personal_information");
  }
}

function addTopicsForCapability(topics, capability) {
  if (capability === "地图定位") topics.add("location");
  if (capability === "文件访问") topics.add("file");
  if (capability === "相册/相机") topics.add("media");
  if (capability === "录音/麦克风") {
    topics.add("audio");
    topics.add("media");
  }
  if (capability === "支付") topics.add("payment");
  if (capability === "IAP/订阅") topics.add("iap");
  if (capability === "推送") topics.add("push");
}

function addTopicsForCapabilityKind(topics, kind) {
  if (kind === "capability.location") topics.add("location");
  if (kind === "capability.file") topics.add("file");
  if (kind === "capability.media") topics.add("media");
  if (kind === "capability.audio") {
    topics.add("audio");
    topics.add("media");
  }
  if (kind === "capability.payment") topics.add("payment");
  if (kind === "capability.iap") topics.add("iap");
  if (kind === "capability.push") topics.add("push");
}

function isPrivacyMaterialTopic(topic) {
  return ["payment", "iap", "location", "file", "media", "audio", "push", "third_party_sdk", "personal_information"].includes(topic);
}

function privacyMaterialTriggerEvidence(scan) {
  const evidence = [];
  (scan.permissionDetails || [])
    .filter((item) => item.sensitivity !== "normal")
    .forEach((item) => evidence.push({
      kind: "submission.privacy_trigger",
      file: item.file,
      line: item.line,
      excerpt: item.name,
      message: `敏感权限 ${item.name} 需要隐私材料说明`,
      details: {
        source: "permission",
        permission: item.name,
        sensitivity: item.sensitivity
      }
    }));

  (scan.dependencyDetails || [])
    .filter((item) => ["payment", "iap", "location", "file_media"].includes(item.kind))
    .forEach((item) => evidence.push({
      kind: "submission.privacy_trigger",
      file: item.file,
      line: item.line,
      excerpt: item.name,
      message: `${item.kind} 依赖 ${item.name} 需要隐私或第三方 SDK 材料说明`,
      details: {
        source: "dependency",
        dependency: item.name,
        dependencyKind: item.kind
      }
    }));

  const capabilityKinds = new Set(["capability.iap", "capability.payment", "capability.location", "capability.file", "capability.media", "capability.audio", "capability.from_dependency"]);
  (scan.evidence || [])
    .filter((item) => capabilityKinds.has(item.kind))
    .forEach((item) => evidence.push({
      kind: "submission.privacy_trigger",
      file: item.file,
      line: item.line,
      excerpt: item.excerpt,
      message: `${item.message}，需要隐私材料说明`,
      details: {
        source: "capability",
        originalKind: item.kind,
        ...(item.details || {})
      }
    }));
  (scan.arktsApiUsages || [])
    .filter((item) => (item.topics || []).some((topic) => ["payment", "iap", "location", "file", "media", "audio", "push"].includes(topic)))
    .forEach((item) => evidence.push({
      kind: "submission.privacy_trigger",
      file: item.file,
      line: item.line,
      excerpt: item.excerpt,
      message: `ArkTS ${item.capability} API 使用需要隐私材料说明`,
      details: {
        source: "arkts_api",
        capability: item.capability,
        category: item.category,
        apiKind: item.apiKind,
        module: item.module,
        topics: item.topics || []
      }
    }));
  return evidence;
}

function hasBuildIssue(scan, types) {
  return filterBuildIssues(scan, types).length > 0;
}

function filterBuildIssues(scan, types) {
  const allowed = new Set(types);
  return (scan.buildProfileIssues || []).filter((item) => allowed.has(item.type));
}

function hasModuleIssue(scan, types) {
  return filterModuleIssues(scan, types).length > 0;
}

function filterModuleIssues(scan, types) {
  const allowed = new Set(types);
  return (scan.moduleConfigIssues || []).filter((item) => allowed.has(item.type));
}

function findingFingerprint(ruleId, evidence) {
  const primary = evidence[0] || {};
  const file = normalizeFingerprintPart(primary.file || "");
  const line = String(primary.line || 1);
  const excerpt = normalizeFingerprintPart(primary.excerpt || primary.message || "");
  return `${ruleId}|${file}|${line}|${excerpt}`;
}

function normalizeFingerprintPart(value) {
  return String(value || "").replace(/\\/g, "/").trim().replace(/\s+/g, " ");
}

module.exports = {
  auditSources,
  evaluateRules,
  getRule,
  listSources,
  listRules,
  sourceCoverage,
  sourceCoverageGate,
  severityRank
};
