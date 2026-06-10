function buildProjectProfile({ tool, version, projectPath, generatedAt, scan, findings }) {
  const safeFindings = Array.isArray(findings) ? findings : [];
  const stacks = buildStackProfiles(scan);
  const surfaces = buildSurfaces(scan, safeFindings);
  const riskSnapshot = buildRiskSnapshot(safeFindings);
  const presentSurfaces = surfaces.filter((surface) => surface.status !== "absent");
  const summary = {
    primaryStack: stacks[0]?.name || "unknown",
    stacks: stacks.map((stack) => stack.name),
    confidence: overallConfidence(stacks, scan),
    detectedFileCount: (scan.detectedFiles || []).length,
    dependencyCount: (scan.dependencyDetails || []).length,
    permissionCount: (scan.permissionDetails || []).length,
    sensitivePermissionCount: (scan.permissionDetails || []).filter((item) => item.sensitivity !== "normal").length,
    riskSurfaceCount: presentSurfaces.length,
    findingCount: riskSnapshot.totalFindings,
    maxSeverity: riskSnapshot.maxSeverity
  };

  return {
    tool,
    version,
    generatedAt,
    projectPath,
    manualInputRequired: false,
    offline: true,
    summary,
    stacks,
    surfaces,
    riskSnapshot,
    nextCommands: [
      `harmonyos-radar scan ${quotePath(projectPath)} --json`,
      `harmonyos-radar materials ${quotePath(projectPath)} --format markdown --out harmonyos-materials.md`,
      `harmonyos-radar init ${quotePath(projectPath)} --ci github --json`
    ],
    limitations: [
      "profile only uses local files scanned by harmonyos-radar",
      "profile does not run DevEco, Gradle, npm, Flutter, or device tests",
      "profile does not replace scan findings or materials checklists"
    ]
  };
}

function renderProfile(report, format) {
  if (format === "json") return `${JSON.stringify(report, null, 2)}\n`;
  if (format === "markdown") return renderProfileMarkdown(report);
  throw new Error(`unsupported profile format: ${format}`);
}

function buildStackProfiles(scan) {
  const stackNames = scan.stacks || [];
  const stackBuilders = {
    HarmonyOS: harmonyStack,
    Android: androidStack,
    Flutter: simpleStack("Flutter", "stack.flutter", ["pubspec.yaml"]),
    "React Native": reactNativeStack,
    "uni-app": simpleStack("uni-app", "stack.uniapp", ["manifest.json"])
  };

  const profiles = [];
  for (const name of stackNames) {
    const build = stackBuilders[name] || simpleStack(name, `stack.${String(name).toLowerCase()}`, []);
    profiles.push(build(scan));
  }
  return profiles.sort(compareStacks);
}

function harmonyStack(scan) {
  const signals = [];
  if ((scan.detectedFiles || []).some((file) => /oh-package\.json5$/i.test(file))) signals.push("oh-package.json5");
  if ((scan.detectedFiles || []).some((file) => /module\.json5$/i.test(file))) signals.push("module.json5");
  if ((scan.detectedFiles || []).some((file) => /AppScope[\\/]+app\.json5$/i.test(file))) signals.push("AppScope/app.json5");
  if ((scan.detectedFiles || []).some((file) => /build-profile\.json5$/i.test(file))) signals.push("build-profile.json5");
  if ((scan.arktsApiUsages || []).length > 0) signals.push("ArkTS API/import");
  return {
    name: "HarmonyOS",
    confidence: signals.length >= 2 || (scan.moduleConfigs || []).length > 0 ? "high" : "medium",
    signals,
    evidence: evidenceForStack(scan, "harmonyos", ["oh-package.json5", "module.json5", "app.json5", "build-profile.json5"])
  };
}

function androidStack(scan) {
  const signals = [];
  if (scan.androidManifest) signals.push("AndroidManifest.xml");
  if ((scan.gradleDependencies || []).length > 0) signals.push("Gradle dependencies");
  if ((scan.detectedFiles || []).some((file) => /build\.gradle(\.kts)?$/i.test(file))) signals.push("Gradle build file");
  return {
    name: "Android",
    confidence: scan.androidManifest || (scan.gradleDependencies || []).length > 0 ? "high" : "medium",
    signals,
    evidence: evidenceForStack(scan, "android", ["AndroidManifest.xml", "build.gradle", "settings.gradle"])
  };
}

function reactNativeStack(scan) {
  const bridgeCount = scan.reactNative?.bridgeUsages?.length || 0;
  const nativeCount = scan.reactNative?.nativeModules?.length || 0;
  const signals = [];
  if (bridgeCount > 0) signals.push("JS bridge usage");
  if (nativeCount > 0) signals.push("native module source");
  if ((scan.dependencies || []).some((name) => /react-native/i.test(name))) signals.push("react-native dependency");
  return {
    name: "React Native",
    confidence: bridgeCount > 0 || nativeCount > 0 ? "high" : "medium",
    signals,
    evidence: reactNativeDetailedEvidence(scan, 4)
  };
}

function simpleStack(name, evidenceKind, fileSignals) {
  return (scan) => {
    const signals = fileSignals.filter((signal) => (scan.detectedFiles || []).some((file) => file.endsWith(signal)));
    return {
      name,
      confidence: signals.length > 0 ? "high" : "medium",
      signals,
      evidence: evidenceForStack(scan, evidenceKind.replace(/^stack\./, ""), fileSignals)
    };
  };
}

function buildSurfaces(scan, findings) {
  return [
    harmonySurface(scan),
    androidSurface(scan),
    permissionsSurface(scan),
    sdkSurface(scan),
    accountIdentitySurface(scan),
    commercialSurface(scan),
    reactNativeSurface(scan),
    arktsSurface(scan),
    deviceTestingSurface(scan, findings)
  ];
}

function harmonySurface(scan) {
  const hasHarmony = (scan.stacks || []).includes("HarmonyOS");
  const issues = [
    ...(scan.missingHarmonyFiles || []),
    ...(scan.moduleConfigIssues || []),
    ...(scan.moduleEntryFileIssues || []),
    ...(scan.resourceReferenceIssues || []),
    ...(scan.appConfigIssues || []),
    ...(scan.buildProfileIssues || []),
    ...(scan.devecoStructure?.issues || []),
    ...(scan.devecoBuildLogIssues || [])
  ];
  return surface({
    id: "harmonyos_structure",
    title: "HarmonyOS 工程结构",
    present: hasHarmony,
    review: issues.length > 0,
    facts: {
      detectedFiles: (scan.detectedFiles || []).filter((file) => /oh-package|module\.json5|app\.json5|build-profile|hvigor/i.test(file)),
      moduleCount: (scan.moduleConfigs || []).length,
      buildProfileModuleCount: scan.devecoStructure?.buildProfileModules?.length || 0,
      buildLogIssueCount: (scan.devecoBuildLogIssues || []).length,
      issueCount: issues.length
    },
    evidence: firstEvidence([
      ...(scan.moduleConfigs || []),
      scan.appConfig,
      scan.buildProfile,
      ...(scan.devecoStructure?.detectedModules || []),
      ...(scan.devecoBuildLogIssues || [])
    ].filter(Boolean), 4),
    nextActions: issues.length > 0
      ? ["修正 HarmonyOS 配置、资源引用、入口文件、DevEco/Hvigor 模块拓扑或构建日志首个失败点", "运行 scan 查看完整 finding 和 remediation"]
      : ["保留 DevEco/Hvigor 构建日志和真机启动记录"]
  });
}

function androidSurface(scan) {
  const hasAndroid = (scan.stacks || []).includes("Android");
  const manifest = scan.androidManifest || {};
  return surface({
    id: "android_migration_source",
    title: "Android 原生迁移源",
    present: hasAndroid,
    review: hasAndroid,
    facts: {
      packageName: manifest.packageName || "",
      permissionCount: (manifest.permissions || []).length,
      componentCount: (manifest.components || []).length,
      deepLinkCount: (scan.androidDeepLinks || []).length,
      webViewSignalCount: (scan.androidWebViewSignals || []).length,
      locationSignalCount: (scan.androidLocationSignals || []).length,
      shareIntentCount: (scan.androidShareIntents || []).length,
      shareIntentValidationIssueCount: (scan.shareIntentValidationIssues || []).length,
      notificationSignalCount: (scan.androidNotificationSignals || []).length,
      providerBoundaryCount: (scan.androidProviderBoundaries || []).length,
      backgroundTaskSignalCount: (scan.androidBackgroundTaskSignals || []).length,
      backgroundTaskValidationIssueCount: (scan.backgroundTaskValidationIssues || []).length,
      storageSignalCount: (scan.androidStorageSignals || []).length,
      mediaSignalCount: (scan.androidMediaSignals || []).length,
      deviceCapabilitySignalCount: (scan.androidDeviceCapabilitySignals || []).length,
      securitySignalCount: (scan.androidSecuritySignals || []).length,
      gradleDependencyCount: (scan.gradleDependencies || []).length
    },
    evidence: firstEvidence([manifest, ...(manifest.components || []), ...(scan.androidDeepLinks || []), ...(scan.androidWebViewSignals || []), ...(scan.androidLocationSignals || []), ...(scan.androidShareIntents || []), ...(scan.androidNotificationSignals || []), ...(scan.androidProviderBoundaries || []), ...(scan.androidBackgroundTaskSignals || []), ...(scan.androidStorageSignals || []), ...(scan.androidMediaSignals || []), ...(scan.androidDeviceCapabilitySignals || []), ...(scan.androidSecuritySignals || []), ...(scan.gradleDependencies || [])], 4),
    nextActions: [
      "把 Android 权限、组件入口、深链/App Links、WebView/JSBridge、定位、相机/相册、蓝牙/BLE/NFC/扫码、生物认证/Keystore/加密存储、分享/系统 Intent、通知/推送信号、Provider 数据边界、后台任务调度、存储/文件信号和 Gradle 依赖映射成 HarmonyOS 权限、Ability/Page、ArkWeb/定位/相机/Picker/设备能力/用户认证/安全存储/后台任务替代和真机测试项",
      "运行 materials 生成 Android 组件、深链/App Links、WebView/JSBridge、定位、相机/相册、蓝牙/BLE/NFC/扫码、生物认证/Keystore/加密存储、分享/系统 Intent 闭环复核、通知/推送、Provider 数据边界、后台任务调度闭环复核与存储/文件迁移清单"
    ]
  });
}

function permissionsSurface(scan) {
  const permissionDetails = scan.permissionDetails || [];
  const privacy = privacyTopicSummary(scan);
  const sensitiveCount = permissionDetails.filter((item) => item.sensitivity !== "normal").length;
  return surface({
    id: "permissions_privacy",
    title: "权限与隐私材料",
    present: permissionDetails.length > 0 || privacy.required.length > 0,
    review: sensitiveCount > 0 || privacy.missing.length > 0,
    facts: {
      permissionCount: permissionDetails.length,
      sensitivePermissionCount: sensitiveCount,
      privacyTopicsRequired: privacy.required,
      privacyTopicsCovered: privacy.covered,
      privacyTopicsMissing: privacy.missing
    },
    evidence: firstEvidence(permissionDetails, 5),
    nextActions: privacy.missing.length > 0
      ? ["补齐权限用途、usedScene、隐私政策主题和拒绝授权后的降级说明"]
      : ["确认权限用途与功能入口、隐私材料和真机授权弹窗一致"]
  });
}

function sdkSurface(scan) {
  const dependencies = scan.dependencyDetails || [];
  const unreproducible = dependencies.filter((item) => item.versionRisk && item.versionRisk.reproducible === false);
  const matrixHits = dependencies.filter((item) => item.source === "matrix");
  const lockIssues = [
    ...(scan.dependencyLockfileIssues || []),
    ...(scan.dependencyLockfileCoverageIssues || [])
  ];
  return surface({
    id: "sdk_dependencies",
    title: "SDK 与依赖可复现性",
    present: dependencies.length > 0 || (scan.dependencyManifests || []).length > 0,
    review: matrixHits.length > 0 || unreproducible.length > 0 || lockIssues.length > 0,
    facts: {
      dependencyCount: dependencies.length,
      dependencyManifestCount: (scan.dependencyManifests || []).length,
      sdkMatrixHitCount: matrixHits.length,
      unreproducibleVersionCount: unreproducible.length,
      lockfileIssueCount: lockIssues.length
    },
    evidence: firstEvidence([...dependencies, ...(scan.dependencyManifests || []), ...lockIssues], 5),
    nextActions: [
      "核对第三方 SDK 是否有 HarmonyOS 可用版本、替代方案、隐私披露和真机验证路径",
      "提交对应锁文件并让 CI 使用锁文件安装或校验模式"
    ]
  });
}

function accountIdentitySurface(scan) {
  const dependencies = (scan.dependencyDetails || []).filter((item) => item.kind === "account_auth");
  const callbacks = (scan.androidDeepLinks || []).filter(isAccountAuthDeepLink);
  const hasCapability = (scan.capabilities || []).includes("账号登录");
  return surface({
    id: "account_identity",
    title: "账号登录/OAuth",
    present: dependencies.length > 0 || callbacks.length > 0 || hasCapability,
    review: dependencies.length > 0 || callbacks.length > 0 || hasCapability,
    facts: {
      accountAuthDependencyCount: dependencies.length,
      oauthCallbackCount: callbacks.length,
      providers: unique(dependencies.map((item) => item.vendor).filter(Boolean)),
      capabilityDetected: hasCapability
    },
    evidence: firstEvidence([...dependencies, ...callbacks, ...evidenceByKind(scan, "capability.account_auth")], 5),
    nextActions: [
      "确认账号提供方替代方案、授权范围、OAuth 回跳、token/session 和服务端校验链路",
      "补齐退出登录、撤销授权、弱网、取消登录、隐私披露和目标真机登录验收"
    ]
  });
}

function commercialSurface(scan) {
  const dependencies = scan.dependencyDetails || [];
  const commercialDeps = dependencies.filter((item) => ["payment", "iap"].includes(item.kind));
  const hasCapability = (scan.capabilities || []).some((item) => item === "支付" || item === "IAP/订阅");
  return surface({
    id: "commercialization",
    title: "支付/IAP 商业化",
    present: commercialDeps.length > 0 || hasCapability,
    review: commercialDeps.length > 0 || hasCapability,
    facts: {
      paymentDependencyCount: commercialDeps.filter((item) => item.kind === "payment").length,
      iapDependencyCount: commercialDeps.filter((item) => item.kind === "iap").length,
      capabilityDetected: hasCapability
    },
    evidence: firstEvidence(commercialDeps.length > 0 ? commercialDeps : evidenceByKind(scan, "capability.payment"), 4),
    nextActions: [
      "准备支付/IAP 沙盒验证、商户配置、回调验签、退款流程、截图和上架材料",
      "在第三方 SDK 清单和隐私材料中披露商业化 SDK"
    ]
  });
}

function reactNativeSurface(scan) {
  const bridge = scan.reactNative?.bridgeUsages || [];
  const nativeModules = scan.reactNative?.nativeModules || [];
  const bridgeMappings = scan.reactNative?.bridgeMappings || [];
  return surface({
    id: "react_native_bridge",
    title: "React Native 桥接与原生模块",
    present: bridge.length > 0 || nativeModules.length > 0,
    review: bridge.length > 0 || nativeModules.length > 0,
    facts: {
      bridgeUsageCount: bridge.length,
      bridgeMethodCount: bridge.filter((item) => item.methodName).length,
      bridgeEventCount: bridge.filter((item) => item.eventName).length,
      bridgeComponentCount: bridge.filter((item) => item.componentName).length,
      nativeModuleCount: nativeModules.length,
      nativeMethodCount: nativeModules.filter((item) => item.methodName).length,
      bridgeMappingCount: bridgeMappings.length,
      bridgeMappingGapCount: bridgeMappings.filter((item) => item.reviewRequired).length,
      migrationTaskCount: bridgeMappings.length,
      migrationGapTaskCount: bridgeMappings.filter((item) => item.reviewRequired).length,
      migrationReadyTaskCount: bridgeMappings.filter((item) => item.reviewRequired !== true).length
    },
    evidence: reactNativeDetailedEvidence(scan, 5),
    nextActions: [
      "梳理 JS API、原生模块、事件和原生组件映射，确认 HarmonyOS 侧等价实现或替代路径",
      "为桥接调用补真机回归用例"
    ]
  });
}

function arktsSurface(scan) {
  const usages = scan.arktsApiUsages || [];
  const gaps = scan.arktsPermissionGaps || [];
  return surface({
    id: "arkts_api",
    title: "ArkTS 系统能力 API",
    present: usages.length > 0,
    review: usages.length > 0 || gaps.length > 0,
    facts: {
      apiUsageCount: usages.length,
      permissionGapCount: gaps.length,
      categories: unique(usages.map((item) => item.category))
    },
    evidence: firstEvidence([...usages, ...gaps], 5),
    nextActions: gaps.length > 0
      ? ["补齐 ArkTS API 对应的 HarmonyOS 候选权限、隐私主题和真机测试用例"]
      : ["把 ArkTS API 使用转成权限、隐私和真机测试清单"]
  });
}

function deviceTestingSurface(scan, findings) {
  const testingFindings = findings.filter((finding) => finding.impact && finding.impact.deviceTesting);
  const testingCapabilities = (scan.capabilities || []).filter((item) => ["WebView", "地图定位", "相册/相机", "录音/麦克风", "文件访问", "推送", "支付", "IAP/订阅", "账号登录", "分享/系统 Intent"].includes(item));
  return surface({
    id: "device_testing",
    title: "真机测试面",
    present: testingFindings.length > 0 || testingCapabilities.length > 0,
    review: testingFindings.length > 0 || testingCapabilities.length > 0,
    facts: {
      capabilityCount: testingCapabilities.length,
      capabilities: unique(testingCapabilities),
      deviceTestingFindingCount: testingFindings.length
    },
    evidence: firstEvidence(testingFindings.flatMap((finding) => finding.evidence || []), 5),
    nextActions: [
      "按 WebView/JSBridge、上传下载、定位、相册/文件、分享、推送、支付/IAP、账号登录建立目标真机用例",
      "保留授权弹窗、异常路径、弱网和前后台行为证据"
    ]
  });
}

function surface({ id, title, present, review, facts, evidence, nextActions }) {
  return {
    id,
    title,
    status: present ? (review ? "review" : "present") : "absent",
    confidence: present ? (evidence && evidence.length > 0 ? "high" : "medium") : "low",
    facts,
    evidence: evidence || [],
    nextActions: present ? nextActions : []
  };
}

function buildRiskSnapshot(findings) {
  const counts = { critical: 0, high: 0, medium: 0, low: 0 };
  findings.forEach((finding) => {
    if (counts[finding.severity] !== undefined) counts[finding.severity] += 1;
  });
  const maxSeverity = findings.reduce((current, finding) => (
    severityRank(finding.severity) > severityRank(current) ? finding.severity : current
  ), "none");
  return {
    totalFindings: findings.length,
    maxSeverity,
    counts,
    highOrCriticalCount: counts.critical + counts.high,
    topRuleIds: findings
      .slice()
      .sort((a, b) => severityRank(b.severity) - severityRank(a.severity))
      .slice(0, 8)
      .map((finding) => finding.ruleId)
  };
}

function renderProfileMarkdown(report) {
  const lines = [];
  lines.push("# 鸿蒙迁移项目画像");
  lines.push("");
  lines.push(`- 项目路径：\`${report.projectPath}\``);
  lines.push(`- 生成时间：${report.generatedAt}`);
  lines.push(`- 手填画像：${report.manualInputRequired ? "需要" : "不需要"}`);
  lines.push(`- 离线运行：${report.offline ? "是" : "否"}`);
  lines.push(`- 主技术栈：${report.summary.primaryStack}`);
  lines.push(`- 画像置信度：${report.summary.confidence}`);
  lines.push(`- 识别文件：${report.summary.detectedFileCount} 个`);
  lines.push(`- 决策面：${report.summary.riskSurfaceCount} 个需要关注`);
  lines.push(`- 风险快照：${report.riskSnapshot.totalFindings} 条，最高 ${report.riskSnapshot.maxSeverity}`);
  lines.push("");

  lines.push("## 技术栈");
  lines.push("");
  if (report.stacks.length === 0) lines.push("未识别到明确技术栈。");
  report.stacks.forEach((stack) => {
    lines.push(`- ${stack.name}：${stack.confidence}；信号=${stack.signals.join("、") || "无"}`);
    stack.evidence.forEach((item) => lines.push(`  - 证据：\`${item.file}:${item.line}\` ${item.excerpt || ""}`.trimEnd()));
  });
  lines.push("");

  lines.push("## 决策面");
  lines.push("");
  report.surfaces.forEach((surfaceItem) => {
    lines.push(`### ${surfaceItem.title}`);
    lines.push("");
    lines.push(`- 状态：${surfaceItem.status}`);
    lines.push(`- 置信度：${surfaceItem.confidence}`);
    lines.push(`- 事实：${JSON.stringify(surfaceItem.facts)}`);
    if (surfaceItem.evidence.length > 0) {
      lines.push("- 证据：");
      surfaceItem.evidence.forEach((item) => lines.push(`  - \`${item.file}:${item.line}\` ${item.excerpt || ""}`.trimEnd()));
    }
    if (surfaceItem.nextActions.length > 0) {
      lines.push("- 下一步：");
      surfaceItem.nextActions.forEach((action) => lines.push(`  - ${action}`));
    }
    lines.push("");
  });

  lines.push("## 风险快照");
  lines.push("");
  lines.push(`- critical：${report.riskSnapshot.counts.critical}`);
  lines.push(`- high：${report.riskSnapshot.counts.high}`);
  lines.push(`- medium：${report.riskSnapshot.counts.medium}`);
  lines.push(`- low：${report.riskSnapshot.counts.low}`);
  lines.push(`- 重点规则：${report.riskSnapshot.topRuleIds.join("、") || "无"}`);
  lines.push("");

  lines.push("## 下一步命令");
  lines.push("");
  report.nextCommands.forEach((command) => lines.push(`- \`${command}\``));
  lines.push("");
  return `${lines.join("\n")}\n`;
}

function evidenceForStack(scan, kind, fileSignals) {
  const evidence = [];
  evidence.push(...evidenceByKind(scan, `stack.${kind}`));
  for (const signal of fileSignals) {
    const match = (scan.detectedFiles || []).find((file) => file.endsWith(signal) || file.includes(signal));
    if (match) evidence.push(evidenceItem(match, 1, signal, "file.detected"));
  }
  return dedupeEvidence(evidence).slice(0, 4);
}

function evidenceByKind(scan, kind) {
  return (scan.evidence || [])
    .filter((item) => item.kind === kind)
    .map((item) => evidenceItem(item.file, item.line, item.excerpt, item.kind));
}

function firstEvidence(items, limit) {
  return dedupeEvidence((items || [])
    .filter(Boolean)
    .map((item) => evidenceItem(item.file, item.line, item.excerpt || item.name || item.packageName || item.ruleId || item.message, item.kind || item.type || "")))
    .slice(0, limit);
}

function reactNativeDetailedEvidence(scan, limit) {
  const priority = new Map([
    ["bridge_mapping", 0],
    ["native_module_method", 1],
    ["native_event_listener", 2],
    ["native_component_render", 3],
    ["native_method", 4],
    ["native_component", 5],
    ["turbo_module", 6],
    ["native_event_emitter", 7],
    ["native_modules", 8],
    ["bridge_module_export", 9],
    ["react_package", 10],
    ["native_module", 11]
  ]);
  const items = [
    ...(scan.reactNative?.bridgeMappings || []).map((item) => ({
      type: "bridge_mapping",
      file: item.jsUsage?.file,
      line: item.jsUsage?.line,
      excerpt: `${item.key} ${item.status}`
    })),
    ...(scan.reactNative?.bridgeUsages || []),
    ...(scan.reactNative?.nativeModules || [])
  ].slice().sort((a, b) => {
    const rankA = priority.has(a.type) ? priority.get(a.type) : 99;
    const rankB = priority.has(b.type) ? priority.get(b.type) : 99;
    if (rankA !== rankB) return rankA - rankB;
    const fileCompare = String(a.file || "").localeCompare(String(b.file || ""));
    if (fileCompare !== 0) return fileCompare;
    return Number(a.line || 1) - Number(b.line || 1);
  });
  return firstEvidence(items, limit);
}

function evidenceItem(file, line, excerpt, kind) {
  return {
    file: file || "",
    line: line || 1,
    excerpt: excerpt || "",
    kind: kind || ""
  };
}

function dedupeEvidence(items) {
  const seen = new Set();
  return items.filter((item) => {
    if (!item.file) return false;
    const key = `${item.file}:${item.line}:${item.excerpt}:${item.kind}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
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

function privacyTopicSummary(scan) {
  const required = new Set();
  (scan.permissionDetails || []).forEach((item) => {
    if (item.sensitivity !== "normal") topicsForPermission(item.name).forEach((topic) => required.add(topic));
  });
  (scan.dependencyDetails || []).forEach((item) => {
    (item.topics || topicsForDependencyKind(item.kind)).forEach((topic) => required.add(topic));
  });
  (scan.capabilities || []).forEach((capability) => {
    topicsForCapability(capability).forEach((topic) => required.add(topic));
  });
  (scan.arktsApiUsages || []).forEach((item) => {
    (item.topics || []).forEach((topic) => required.add(topic));
  });
  const covered = new Set(scan.submissionMaterials?.privacyTopics || []);
  const requiredList = Array.from(required).sort();
  const coveredList = Array.from(covered).sort();
  return {
    required: requiredList,
    covered: coveredList,
    missing: requiredList.filter((topic) => !covered.has(topic))
  };
}

function topicsForPermission(permission) {
  const topics = [];
  if (/LOCATION/i.test(permission)) topics.push("location");
  if (/CAMERA|READ_IMAGEVIDEO|WRITE_IMAGEVIDEO|READ_MEDIA|MEDIA|READ_EXTERNAL_STORAGE|WRITE_EXTERNAL_STORAGE/i.test(permission)) topics.push("media");
  if (/MICROPHONE|RECORD_AUDIO/i.test(permission)) topics.push("audio", "media");
  if (/CONTACTS|CALENDAR|HEALTH|SENSORS|PHONE_STATE|CALL_PHONE|READ_SMS|SEND_SMS/i.test(permission)) topics.push("personal_information");
  if (/POST_NOTIFICATIONS|NOTIFICATION/i.test(permission)) topics.push("push");
  return unique(topics);
}

function topicsForDependencyKind(kind) {
  if (kind === "payment") return ["payment", "third_party_sdk"];
  if (kind === "iap") return ["iap", "payment"];
  if (kind === "location") return ["location", "third_party_sdk"];
  if (kind === "file_media") return ["file", "media"];
  if (kind === "push") return ["push", "third_party_sdk"];
  if (kind === "webview") return ["webview"];
  if (kind === "account_auth") return ["account", "personal_information", "third_party_sdk"];
  return [];
}

function topicsForCapability(capability) {
  if (capability === "地图定位") return ["location"];
  if (capability === "文件访问") return ["file"];
  if (capability === "相册/相机") return ["media"];
  if (capability === "录音/麦克风") return ["audio", "media"];
  if (capability === "支付") return ["payment"];
  if (capability === "IAP/订阅") return ["iap"];
  if (capability === "账号登录") return ["account", "personal_information"];
  if (capability === "推送") return ["push"];
  if (capability === "WebView") return ["webview"];
  if (capability === "分享/系统 Intent") return ["file", "personal_information"];
  return [];
}

function overallConfidence(stacks, scan) {
  if (stacks.some((stack) => stack.confidence === "high") && (scan.detectedFiles || []).length >= 2) return "high";
  if (stacks.length > 0 || (scan.detectedFiles || []).length > 0) return "medium";
  return "low";
}

function compareStacks(a, b) {
  const rankDelta = confidenceRank(b.confidence) - confidenceRank(a.confidence);
  if (rankDelta !== 0) return rankDelta;
  return a.name.localeCompare(b.name);
}

function confidenceRank(value) {
  return { low: 1, medium: 2, high: 3 }[value] || 0;
}

function severityRank(severity) {
  return { none: 0, low: 1, medium: 2, high: 3, critical: 4 }[severity] || 0;
}

function unique(items) {
  return Array.from(new Set((items || []).filter(Boolean)));
}

function quotePath(value) {
  const text = String(value || ".");
  return /\s/.test(text) ? `"${text.replace(/"/g, '\\"')}"` : text;
}

module.exports = {
  buildProjectProfile,
  renderProfile
};
