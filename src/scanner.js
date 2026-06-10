const fs = require("node:fs/promises");
const path = require("node:path");
const { parseJsonLike } = require("./jsonLike");
const sdkRiskMatrix = require("../data/sdk-risk-matrix.json");

const IGNORED_DIRS = new Set([
  ".git",
  ".github",
  ".workflow",
  "node_modules",
  "oh_modules",
  "build",
  "dist",
  ".hvigor",
  ".idea",
  ".dart_tool",
  ".gradle",
  "materials-handoff-bundle"
]);

const GENERATED_RADAR_FILES = new Set([
  "harmonyos-radar.config.json",
  "harmonyos-radar-baseline.json",
  "harmonyos-source-coverage.json",
  "harmonyos-radar-report.json",
  "harmonyos-action-plan.md",
  "harmonyos-radar.sarif",
  "harmonyos-materials.json",
  "harmonyos-materials.md",
  "flutter-migration-tasks.jsonl",
  "flutter-migration-tasks.csv",
  "flutter-channel-contracts.jsonl",
  "flutter-channel-contracts.csv",
  "flutter-task-owners.json",
  "flutter-task-owners-template.json",
  "flutter-task-owner-readiness.jsonl",
  "flutter-task-owner-readiness.csv",
  "flutter-task-evidence.json",
  "flutter-task-evidence-template.json",
  "flutter-task-evidence-readiness.jsonl",
  "flutter-task-evidence-readiness.csv",
  "flutter-task-readiness.jsonl",
  "flutter-task-readiness.csv",
  "react-native-migration-tasks.jsonl",
  "react-native-migration-tasks.csv",
  "react-native-task-owners.json",
  "react-native-task-owners-template.json",
  "react-native-task-owner-readiness.jsonl",
  "react-native-task-owner-readiness.csv",
  "react-native-task-evidence.json",
  "react-native-task-evidence-template.json",
  "react-native-task-evidence-readiness.jsonl",
  "react-native-task-evidence-readiness.csv",
  "react-native-task-readiness.jsonl",
  "react-native-task-readiness.csv",
  "deveco-build-log-tasks.jsonl",
  "deveco-build-log-tasks.csv",
  "deveco-build-log-owner-workload.jsonl",
  "deveco-build-log-owner-workload.csv",
  "deveco-build-log-task-owners.json",
  "deveco-build-log-task-owners-template.json",
  "deveco-build-log-task-owner-readiness.jsonl",
  "deveco-build-log-task-owner-readiness.csv",
  "deveco-build-log-task-evidence.json",
  "deveco-build-log-task-evidence-template.json",
  "deveco-build-log-task-evidence-readiness.jsonl",
  "deveco-build-log-task-evidence-readiness.csv",
  "deveco-build-log-task-readiness.jsonl",
  "deveco-build-log-task-readiness.csv",
  "android-validation-tasks.jsonl",
  "android-validation-tasks.csv",
  "android-validation-task-readiness.jsonl",
  "android-validation-task-readiness.csv",
  "android-validation-task-owners.json",
  "android-validation-task-owners-template.json",
  "android-validation-task-owner-readiness.jsonl",
  "android-validation-task-owner-readiness.csv",
  "android-validation-task-evidence.json",
  "android-validation-task-evidence-template.json",
  "android-validation-task-evidence-readiness.jsonl",
  "android-validation-task-evidence-readiness.csv",
  "materials-bundle-manifest.json",
  "compare.md",
  "history.md",
  "portfolio.md",
  "portfolio.jsonl",
  "portfolio.csv",
  "portfolio-owner-workload.jsonl",
  "portfolio-owner-workload.csv",
  "portfolio-owner-readiness.jsonl",
  "portfolio-owner-readiness.csv",
  "portfolio-bundle-manifest.json",
  "portfolio-owners.json",
  "portfolio-owners-template.json"
]);

const DEPENDENCY_LOCKFILE_NAMES = new Set([
  "oh-package-lock.json5",
  "oh-package-lock.json",
  "package-lock.json",
  "npm-shrinkwrap.json",
  "pnpm-lock.yaml",
  "yarn.lock",
  "pubspec.lock",
  "gradle.lockfile",
  "buildscript-gradle.lockfile"
]);

const INTERESTING_FILES = new Set([
  "oh-package.json5",
  "build-profile.json5",
  "module.json5",
  "app.json5",
  "hvigorfile.ts",
  "package.json",
  "pubspec.yaml",
  "manifest.json",
  "AndroidManifest.xml",
  "build.gradle",
  "build.gradle.kts",
  "settings.gradle",
  "settings.gradle.kts",
  ...DEPENDENCY_LOCKFILE_NAMES
]);

const SOURCE_EXTENSIONS = new Set([".ets", ".ts", ".tsx", ".js", ".jsx", ".dart", ".vue", ".java", ".kt", ".kts", ".m", ".mm", ".swift", ".h", ".cpp", ".xml", ".json5", ".json", ".yaml", ".yml"]);
const BUILD_LOG_EXTENSIONS = new Set([".log", ".txt", ".err"]);
const ARKTS_SOURCE_EXTENSIONS = new Set([".ets", ".ts", ".js"]);
const SUBMISSION_MATERIAL_EXTENSIONS = new Set([".md", ".html", ".htm", ".txt"]);
const RESOURCE_EXTENSIONS = new Set([".json", ".json5", ".png", ".jpg", ".jpeg", ".webp", ".svg"]);
const BINARY_RESOURCE_EXTENSIONS = new Set([".png", ".jpg", ".jpeg", ".webp"]);
const SDK_DISCLOSURE_PRIVACY_TOPICS = [
  "payment",
  "iap",
  "account",
  "personal_information",
  "push",
  "location",
  "map",
  "file",
  "media",
  "audio",
  "camera",
  "barcode",
  "bluetooth",
  "ble",
  "nfc",
  "biometric",
  "authentication",
  "security",
  "secure_storage",
  "keystore",
  "crypto",
  "keyset",
  "background",
  "battery",
  "scheduler",
  "analytics",
  "crash_reporting",
  "diagnostics",
  "ads",
  "advertising_id",
  "device_identifier",
  "webview"
];
const ARKTS_API_PROFILES = [
  {
    category: "webview",
    capability: "WebView",
    evidenceKind: "capability.webview",
    topics: ["webview"],
    modulePatterns: [/^@ohos\.web\.webview$/i, /^@kit\.ArkWeb$/i],
    callPatterns: [/\bWeb\s*\(/, /\bWebviewController\b/]
  },
  {
    category: "location",
    capability: "地图定位",
    evidenceKind: "capability.location",
    topics: ["location"],
    modulePatterns: [/geoLocation/i, /location/i],
    callPatterns: [/\bgeoLocationManager\./, /\bgetCurrentLocation\b/, /\bgetLastLocation\b/, /\bon\s*\(\s*["']locationChange/i]
  },
  {
    category: "media",
    capability: "相册/相机",
    evidenceKind: "capability.media",
    topics: ["media"],
    modulePatterns: [/camera/i, /photoAccessHelper/i, /multimedia\.camera/i, /picker/i, /image/i],
    callPatterns: [/\bcamera\./, /\bgetCameraManager\b/, /\bphotoAccessHelper\./, /\bgetPhotoAccessHelper\b/, /\bPhotoViewPicker\b/, /\bImagePicker\b/]
  },
  {
    category: "audio",
    capability: "录音/麦克风",
    evidenceKind: "capability.audio",
    topics: ["audio", "media"],
    modulePatterns: [/audio/i, /AVRecorder/i, /media\.audio/i],
    callPatterns: [/\baudio\./i, /\bAVRecorder\b/i, /\bcreateAudioCapturer\b/i, /\bcreateAudioRecorder\b/i, /\bgetAudioManager\b/i, /\bstartRecording\b/i]
  },
  {
    category: "network",
    capability: "网络请求",
    evidenceKind: "capability.network",
    topics: ["network", "http"],
    modulePatterns: [/^@ohos\.net\.http$/i, /^@kit\.NetworkKit$/i, /net\.http/i],
    callPatterns: [/\bhttp\s*\.\s*createHttp\s*\(/i, /\bcreateHttp\s*\(/i, /\b(?:httpRequest|requestClient|networkClient|requestTask)\s*\.\s*request\s*\(/i]
  },
  {
    category: "device_capability",
    capability: "蓝牙/BLE/NFC/扫码",
    evidenceKind: "capability.device",
    topics: ["bluetooth", "ble", "nfc", "barcode", "device_testing"],
    modulePatterns: [/^@ohos\.bluetooth(?:\.[\w.]+)?$/i, /^@ohos\.nfc(?:\.[\w.]+)?$/i, /^@kit\.ConnectivityKit$/i, /^@kit\.ScanKit$/i, /bluetooth/i, /\bnfc\b/i, /scan/i, /barcode/i],
    callPatterns: [/\b(?:ble|connection|access|socket)\s*\./i, /\bstartBLEScan\b/i, /\bstopBLEScan\b/i, /\bcreateGattClientDevice\b/i, /\b(?:nfc|tag)\s*\./i, /\bgetNfcController\b/i, /\bscanBarcode\b/i, /\bstartScan\b/i]
  },
  {
    category: "file",
    capability: "文件访问",
    evidenceKind: "capability.file",
    topics: ["file"],
    modulePatterns: [/^@ohos\.file\.fs$/i, /fileio/i, /fileAccess/i],
    callPatterns: [/\bfs\.(?:openSync|open|readText|writeText|copyFile|mkdir|closeSync|close|unlink|access|statSync|stat)\b/, /\bfileIo\./i, /\bfileio\./i, /\bopenSync\b/, /\breadText\b/, /\bwriteText\b/, /\bcopyFile\b/]
  },
  {
    category: "push",
    capability: "推送",
    evidenceKind: "capability.push",
    topics: ["push"],
    modulePatterns: [/notification/i, /push/i],
    callPatterns: [/\bnotificationManager\./, /\brequestEnableNotification\b/, /\bpublish\s*\(/, /\bpushService\./i]
  },
  {
    category: "iap",
    capability: "IAP/订阅",
    evidenceKind: "capability.iap",
    topics: ["iap", "payment"],
    modulePatterns: [/iap/i, /purchase/i],
    callPatterns: [/\biap\./i, /\bcreatePurchase\b/i, /\bconsumePurchase\b/i, /\bpurchase\b/i, /\bsubscription\b/i]
  },
  {
    category: "payment",
    capability: "支付",
    evidenceKind: "capability.payment",
    topics: ["payment"],
    modulePatterns: [/payment/i, /pay/i],
    callPatterns: [/\bpayment\./i, /\bpay\./i, /\brequestPayment\b/i, /\bPay\s*\(/]
  },
  {
    category: "account_auth",
    capability: "账号登录",
    evidenceKind: "capability.account_auth",
    topics: ["account", "personal_information"],
    modulePatterns: [/account/i, /auth/i, /identity/i],
    callPatterns: [/\baccount\./i, /\bauthentication\./i, /\buserAuth\./i, /\bauthorize\s*\(/i, /\blogin\s*\(/i]
  }
];

async function scanProject(projectPath, options = {}) {
  const stat = await fs.stat(projectPath).catch(() => null);
  if (!stat || !stat.isDirectory()) throw new Error(`project path is not a directory: ${projectPath}`);

  const files = [];
  await walk(projectPath, projectPath, files, options.maxFiles || 5000);

  const facts = {
    projectPath,
    detectedFiles: [],
    missingHarmonyFiles: [],
    stacks: [],
    dependencies: [],
    dependencyDetails: [],
    dependencyManifests: [],
    dependencyLockfiles: [],
    dependencyLockfileIssues: [],
    dependencyLockfileCoverageIssues: [],
    sdkRiskMatrixVersion: sdkRiskMatrix.version || 1,
    permissions: [],
    permissionDetails: [],
    androidManifest: null,
    androidDeepLinks: [],
    deepLinkValidationSignals: [],
    deepLinkValidationIssues: [],
    androidWebViewSignals: [],
    webViewValidationSignals: [],
    webViewValidationIssues: [],
    androidLocationSignals: [],
    locationValidationSignals: [],
    locationValidationIssues: [],
    androidMapSignals: [],
    mapValidationSignals: [],
    mapValidationIssues: [],
    androidShareIntents: [],
    shareIntentValidationSignals: [],
    shareIntentValidationIssues: [],
    androidNotificationSignals: [],
    notificationPushValidationSignals: [],
    notificationPushValidationIssues: [],
    androidProviderBoundaries: [],
    androidBackgroundTaskSignals: [],
    backgroundTaskValidationSignals: [],
    backgroundTaskValidationIssues: [],
    androidStorageSignals: [],
    storageFileValidationSignals: [],
    storageFileValidationIssues: [],
    androidMediaSignals: [],
    mediaPickerValidationSignals: [],
    mediaPickerValidationIssues: [],
    audioMicrophoneSignals: [],
    audioMicrophoneValidationSignals: [],
    audioMicrophoneValidationIssues: [],
    networkRequestSignals: [],
    networkRequestValidationSignals: [],
    networkRequestValidationIssues: [],
    androidDeviceCapabilitySignals: [],
    deviceCapabilityValidationSignals: [],
    deviceCapabilityValidationIssues: [],
    androidSecuritySignals: [],
    securityAuthValidationSignals: [],
    securityAuthValidationIssues: [],
    iapValidationSignals: [],
    iapValidationIssues: [],
    accountAuthValidationSignals: [],
    accountAuthValidationIssues: [],
    sdkRuntimeSignals: [],
    gradleDependencies: [],
    reactNative: {
      bridgeUsages: [],
      nativeModules: [],
      bridgeMappings: []
    },
    flutter: {
      dependencies: [],
      channelUsages: [],
      channelApiUsages: [],
      ohosImplementations: [],
      ohosApiHandlers: [],
      pluginDeclarations: [],
      pluginRegistrationSignals: [],
      targetDeviceEvidence: []
    },
    arktsApiUsages: [],
    arktsPermissionGaps: [],
    devecoStructure: {
      buildProfileModules: [],
      detectedModules: [],
      issues: []
    },
    devecoBuildLogIssues: [],
    moduleConfigs: [],
    moduleConfigIssues: [],
    moduleEntryFileIssues: [],
    profilePages: [],
    resourceFiles: [],
    resourceReferences: [],
    resourceReferenceIssues: [],
    appConfig: null,
    appConfigIssues: [],
    buildProfile: null,
    buildProfileIssues: [],
    submissionMaterials: {
      privacyFiles: [],
      privacyTopics: [],
      sdkDisclosureRows: [],
      sdkDisclosureTableIssues: [],
      sdkDisclosureTableCellIssues: [],
      sdkDisclosureTableVagueCellIssues: [],
      sdkDisclosureTableCopyPasteIssues: [],
      sdkDisclosureTableVendorMismatchIssues: [],
      sdkDisclosureTableDuplicateRowIssues: [],
      sdkDisclosureTableConflictIssues: [],
      sdkDisclosureTableAmbiguityIssues: [],
      sdkDisclosureTableDependencyIssues: [],
      sdkDisclosureTableTopicIssues: [],
      sdkDisclosures: [],
      missingSdkDisclosures: [],
      missingSdkDisclosureTopics: []
    },
    capabilities: [],
    evidence: []
  };

  facts.resourceFiles = files
    .filter((file) => isResourceFile(file.relative))
    .map((file) => file.relative);

  for (const file of files) {
    const content = isBinaryResourceFile(file.relative)
      ? ""
      : await fs.readFile(file.absolute, "utf-8").catch(() => "");
    const lines = content.split(/\r?\n/);
    const name = path.basename(file.relative);
    if (INTERESTING_FILES.has(name) || isDependencyLockfileName(name) || isDevEcoBuildLogFile(file.relative) || file.relative.includes(`AppScope${path.sep}app.json5`)) {
      facts.detectedFiles.push(file.relative);
      addEvidence(facts, "file.detected", file.relative, 1, name, `检测到工程文件 ${name}`);
    }
    recordSubmissionMaterial(facts, file.relative, content);
    parseKnownFile(facts, file.relative, name, content, lines);
    if (!isResourceFile(file.relative) && !isDependencyLockfileName(name) && !isDevEcoBuildLogFile(file.relative)) {
      scanKeywords(facts, file.relative, lines);
      scanSdkRuntimeUsage(facts, file.relative, lines);
      scanAndroidShareIntentUsage(facts, file.relative, lines);
      scanAndroidShareIntentValidationUsage(facts, file.relative, lines);
      scanAndroidDeepLinkValidationUsage(facts, file.relative, lines);
      scanAndroidWebViewUsage(facts, file.relative, lines);
      scanAndroidWebViewValidationUsage(facts, file.relative, lines);
      scanAndroidLocationUsage(facts, file.relative, lines);
      scanAndroidLocationValidationUsage(facts, file.relative, lines);
      scanAndroidMapUsage(facts, file.relative, lines);
      scanAndroidMapValidationUsage(facts, file.relative, lines);
      scanAndroidBackgroundTaskUsage(facts, file.relative, lines);
      scanAndroidBackgroundTaskValidationUsage(facts, file.relative, lines);
      scanAndroidMediaUsage(facts, file.relative, lines);
      scanAndroidMediaPickerValidationUsage(facts, file.relative, lines);
      scanArktsAudioMicrophoneValidationUsage(facts, file.relative, lines);
      scanArktsNetworkRequestValidationUsage(facts, file.relative, lines);
      scanAndroidDeviceCapabilityUsage(facts, file.relative, lines);
      scanAndroidDeviceCapabilityValidationUsage(facts, file.relative, lines);
      scanArktsDeviceCapabilityValidationUsage(facts, file.relative, lines);
      scanAndroidSecurityUsage(facts, file.relative, lines);
      scanAndroidSecurityAuthValidationUsage(facts, file.relative, lines);
      scanAndroidIapValidationUsage(facts, file.relative, lines);
      scanArktsIapValidationUsage(facts, file.relative, lines);
      scanAndroidAccountAuthValidationUsage(facts, file.relative, lines);
      scanAndroidNotificationPushValidationUsage(facts, file.relative, lines);
      scanAndroidStorageFileValidationUsage(facts, file.relative, lines);
      scanFlutterSignals(facts, file.relative, lines);
      scanReactNativeSignals(facts, file.relative, lines);
      scanArktsApiUsage(facts, file.relative, lines);
    }
  }

  facts.stacks = unique(facts.stacks);
  facts.dependencies = unique(facts.dependencies);
  facts.dependencyDetails = dedupeDetails(facts.dependencyDetails, (item) => `${item.file}:${item.line}:${item.name}`);
  facts.submissionMaterials.privacyFiles = unique(facts.submissionMaterials.privacyFiles);
  facts.submissionMaterials.privacyTopics = unique(facts.submissionMaterials.privacyTopics);
  analyzeSdkDisclosureTableConflicts(facts);
  analyzeSdkDisclosureTableAmbiguity(facts);
  analyzeSdkDisclosureTableVendorMismatch(facts);
  analyzeSdkDisclosureTableCopyPaste(facts);
  analyzeSdkDisclosureTableDuplicateRows(facts);
  analyzeSdkDisclosureTableDependencyAlignment(facts);
  analyzeSdkDisclosureTableTopicAlignment(facts);
  await analyzePrivacySdkDisclosures(facts, files);
  facts.androidDeepLinks = dedupeDetails(facts.androidDeepLinks, (item) => `${item.componentName}:${item.scheme}:${item.host}:${item.path}:${item.pathPrefix}:${item.pathPattern}:${item.file}:${item.line}`);
  facts.deepLinkValidationSignals = dedupeDetails(facts.deepLinkValidationSignals, (item) => `${item.signal}:${item.api}:${item.file}:${item.line}:${item.excerpt}`);
  facts.deepLinkValidationIssues = analyzeDeepLinkValidationIssues(facts);
  facts.androidWebViewSignals = dedupeDetails(facts.androidWebViewSignals, (item) => `${item.sourceLanguage || ""}:${item.signal}:${item.api}:${item.file}:${item.line}:${item.excerpt}`);
  facts.webViewValidationSignals = dedupeDetails(facts.webViewValidationSignals, (item) => `${item.sourceLanguage || ""}:${item.signal}:${item.api}:${item.file}:${item.line}:${item.excerpt}`);
  facts.webViewValidationIssues = analyzeWebViewValidationIssues(facts);
  facts.androidLocationSignals = dedupeDetails(facts.androidLocationSignals, (item) => `${item.sourceLanguage || ""}:${item.kind}:${item.signal}:${item.api}:${item.file}:${item.line}:${item.excerpt}`);
  facts.locationValidationSignals = dedupeDetails(facts.locationValidationSignals, (item) => `${item.sourceLanguage || ""}:${item.signal}:${item.api}:${item.file}:${item.line}:${item.excerpt}`);
  facts.locationValidationIssues = analyzeLocationValidationIssues(facts);
  facts.androidMapSignals = dedupeDetails(facts.androidMapSignals, (item) => `${item.kind}:${item.signal}:${item.api}:${item.file}:${item.line}:${item.excerpt}`);
  facts.mapValidationSignals = dedupeDetails(facts.mapValidationSignals, (item) => `${item.signal}:${item.api}:${item.file}:${item.line}:${item.excerpt}`);
  facts.mapValidationIssues = analyzeMapValidationIssues(facts);
  facts.androidShareIntents = dedupeDetails(facts.androidShareIntents, (item) => `${item.kind}:${item.componentName}:${item.action}:${item.mimeType}:${item.file}:${item.line}:${item.excerpt}`);
  facts.shareIntentValidationSignals = dedupeDetails(facts.shareIntentValidationSignals, (item) => `${item.signal}:${item.api}:${item.file}:${item.line}:${item.excerpt}`);
  facts.shareIntentValidationIssues = analyzeShareIntentValidationIssues(facts);
  facts.androidNotificationSignals = dedupeDetails(facts.androidNotificationSignals, (item) => `${item.sourceLanguage || ""}:${item.kind}:${item.signal}:${item.file}:${item.line}:${item.name}`);
  facts.notificationPushValidationSignals = dedupeDetails(facts.notificationPushValidationSignals, (item) => `${item.sourceLanguage || ""}:${item.signal}:${item.api}:${item.file}:${item.line}:${item.excerpt}`);
  facts.notificationPushValidationIssues = analyzeNotificationPushValidationIssues(facts);
  facts.androidProviderBoundaries = dedupeDetails(facts.androidProviderBoundaries, (item) => `${item.name}:${item.authorities}:${item.file}:${item.line}`);
  facts.androidBackgroundTaskSignals = dedupeDetails(facts.androidBackgroundTaskSignals, (item) => `${item.kind}:${item.signal}:${item.api}:${item.file}:${item.line}:${item.name}`);
  facts.backgroundTaskValidationSignals = dedupeDetails(facts.backgroundTaskValidationSignals, (item) => `${item.signal}:${item.api}:${item.file}:${item.line}:${item.excerpt}`);
  facts.backgroundTaskValidationIssues = analyzeBackgroundTaskValidationIssues(facts);
  facts.androidStorageSignals = dedupeDetails(facts.androidStorageSignals, (item) => `${item.sourceLanguage || ""}:${item.kind}:${item.signal}:${item.file}:${item.line}:${item.name}`);
  facts.storageFileValidationSignals = dedupeDetails(facts.storageFileValidationSignals, (item) => `${item.sourceLanguage || ""}:${item.signal}:${item.api}:${item.file}:${item.line}:${item.excerpt}`);
  facts.storageFileValidationIssues = analyzeStorageFileValidationIssues(facts);
  facts.androidMediaSignals = dedupeDetails(facts.androidMediaSignals, (item) => `${item.sourceLanguage || "android"}:${item.kind}:${item.signal}:${item.api}:${item.file}:${item.line}:${item.name}`);
  facts.mediaPickerValidationSignals = dedupeDetails(facts.mediaPickerValidationSignals, (item) => `${item.sourceLanguage || "android"}:${item.signal}:${item.api}:${item.file}:${item.line}:${item.excerpt}`);
  facts.mediaPickerValidationIssues = analyzeMediaPickerValidationIssues(facts);
  facts.audioMicrophoneSignals = dedupeDetails(facts.audioMicrophoneSignals, (item) => `${item.sourceLanguage || "arkts"}:${item.kind}:${item.signal}:${item.api}:${item.file}:${item.line}:${item.name}`);
  facts.audioMicrophoneValidationSignals = dedupeDetails(facts.audioMicrophoneValidationSignals, (item) => `${item.sourceLanguage || "arkts"}:${item.signal}:${item.api}:${item.file}:${item.line}:${item.excerpt}`);
  facts.audioMicrophoneValidationIssues = analyzeAudioMicrophoneValidationIssues(facts);
  facts.networkRequestSignals = dedupeDetails(facts.networkRequestSignals, (item) => `${item.sourceLanguage || "arkts"}:${item.kind}:${item.signal}:${item.api}:${item.file}:${item.line}:${item.name}`);
  facts.networkRequestValidationSignals = dedupeDetails(facts.networkRequestValidationSignals, (item) => `${item.sourceLanguage || "arkts"}:${item.signal}:${item.api}:${item.file}:${item.line}:${item.excerpt}`);
  facts.networkRequestValidationIssues = analyzeNetworkRequestValidationIssues(facts);
  facts.androidDeviceCapabilitySignals = dedupeDetails(facts.androidDeviceCapabilitySignals, (item) => `${item.sourceLanguage || "android"}:${item.kind}:${item.signal}:${item.api}:${item.file}:${item.line}:${item.name}`);
  facts.deviceCapabilityValidationSignals = dedupeDetails(facts.deviceCapabilityValidationSignals, (item) => `${item.sourceLanguage || "android"}:${item.signal}:${item.api}:${item.file}:${item.line}:${item.excerpt}`);
  facts.deviceCapabilityValidationIssues = [
    ...analyzeDeviceCapabilityValidationIssues(facts, "android"),
    ...analyzeDeviceCapabilityValidationIssues(facts, "arkts")
  ];
  facts.androidSecuritySignals = dedupeDetails(facts.androidSecuritySignals, (item) => `${item.kind}:${item.signal}:${item.api}:${item.file}:${item.line}:${item.name}`);
  facts.securityAuthValidationSignals = dedupeDetails(facts.securityAuthValidationSignals, (item) => `${item.signal}:${item.api}:${item.file}:${item.line}:${item.excerpt}`);
  facts.securityAuthValidationIssues = analyzeSecurityAuthValidationIssues(facts);
  facts.iapValidationSignals = dedupeDetails(facts.iapValidationSignals, (item) => `${item.sourceLanguage || "android"}:${item.signal}:${item.api}:${item.file}:${item.line}:${item.excerpt}`);
  facts.iapValidationIssues = analyzeIapValidationIssues(facts);
  facts.accountAuthValidationSignals = dedupeDetails(facts.accountAuthValidationSignals, (item) => `${item.signal}:${item.api}:${item.file}:${item.line}:${item.excerpt}`);
  facts.accountAuthValidationIssues = analyzeAccountAuthValidationIssues(facts);
  facts.sdkRuntimeSignals = dedupeDetails(facts.sdkRuntimeSignals, (item) => `${item.kind}:${item.signal}:${item.api}:${item.matrixId}:${item.file}:${item.line}:${item.excerpt}`);
  facts.dependencyManifests = dedupeDetails(facts.dependencyManifests, (item) => `${item.manager}:${item.file}`);
  facts.dependencyLockfiles = dedupeDetails(facts.dependencyLockfiles, (item) => `${item.manager}:${item.file}`);
  const lockfileCoverage = analyzeDependencyLockfileCoverage(facts);
  facts.dependencyManifests = lockfileCoverage.manifests;
  facts.dependencyLockfiles = lockfileCoverage.lockfiles;
  facts.dependencyLockfileIssues = lockfileCoverage.issues;
  facts.dependencyLockfileCoverageIssues = lockfileCoverage.coverageIssues;
  facts.reactNative.bridgeUsages = dedupeDetails(facts.reactNative.bridgeUsages, (item) => `${item.type}:${item.file}:${item.line}:${item.excerpt}`);
  facts.reactNative.nativeModules = dedupeDetails(facts.reactNative.nativeModules, (item) => `${item.type}:${item.platform}:${item.file}:${item.name}`);
  facts.reactNative.bridgeMappings = buildReactNativeBridgeMappings(facts.reactNative);
  if (facts.reactNative.bridgeUsages.length > 0 || facts.reactNative.nativeModules.length > 0) facts.stacks.push("React Native");
  facts.flutter.dependencies = dedupeDetails(facts.flutter.dependencies, (item) => `${item.file}:${item.line}:${item.name}`);
  facts.flutter.channelUsages = dedupeDetails(facts.flutter.channelUsages, (item) => `${item.type}:${item.channelName}:${item.viewType}:${item.dartIdentifier || ""}:${item.file}:${item.line}:${item.excerpt}`);
  facts.flutter.channelApiUsages = dedupeDetails(facts.flutter.channelApiUsages, (item) => `${item.channelType}:${item.channelName}:${item.apiKind}:${item.methodName}:${item.messageName}:${item.eventName}:${item.dartIdentifier}:${item.file}:${item.line}:${item.excerpt}`);
  facts.flutter.ohosImplementations = dedupeDetails(facts.flutter.ohosImplementations, (item) => `${item.kind}:${item.file}:${item.line}`);
  facts.flutter.ohosApiHandlers = dedupeDetails(facts.flutter.ohosApiHandlers, (item) => `${item.channelType}:${item.channelName}:${item.apiKind}:${item.methodName}:${item.handlerSignal}:${item.file}:${item.line}:${item.excerpt}`);
  facts.flutter.pluginDeclarations = dedupeDetails(facts.flutter.pluginDeclarations, (item) => `${item.platform}:${item.file}:${item.line}`);
  facts.flutter.pluginRegistrationSignals = dedupeDetails(facts.flutter.pluginRegistrationSignals, (item) => `${item.signal}:${item.file}:${item.line}:${item.excerpt}`);
  facts.flutter.targetDeviceEvidence = dedupeDetails(facts.flutter.targetDeviceEvidence, (item) => `${item.signal}:${item.channelName}:${item.viewType}:${item.file}:${item.line}:${item.excerpt}`);
  if (facts.flutter.dependencies.length > 0 || facts.flutter.channelUsages.length > 0 || facts.flutter.ohosImplementations.length > 0) facts.stacks.push("Flutter");
  facts.arktsApiUsages = dedupeDetails(facts.arktsApiUsages, (item) => `${item.category}:${item.apiKind}:${item.module}:${item.file}:${item.line}:${item.excerpt}`);
  if (facts.arktsApiUsages.length > 0) facts.stacks.push("HarmonyOS");
  facts.stacks = unique(facts.stacks);
  facts.permissions = unique(facts.permissions);
  facts.permissionDetails = dedupePermissionDetails(facts.permissionDetails);
  facts.arktsPermissionGaps = detectArktsPermissionGaps(facts);
  facts.capabilities = unique(facts.capabilities);
  facts.resourceReferences = dedupeDetails(facts.resourceReferences, (item) => `${item.file}:${item.line}:${item.type}:${item.name}`);
  facts.profilePages = dedupeDetails(facts.profilePages, (item) => `${item.file}:${item.line}:${item.page}:${item.expectedPath}`);
  facts.resourceReferenceIssues = detectMissingResourceReferences(facts);
  facts.moduleEntryFileIssues = detectModuleEntryFileIssues(facts, files);
  facts.missingHarmonyFiles = detectMissingHarmonyFiles(facts);
  facts.devecoStructure = analyzeDevEcoStructure(facts, files);
  facts.devecoBuildLogIssues = dedupeDetails(facts.devecoBuildLogIssues, (item) => `${item.type}:${item.file}:${item.line}:${item.excerpt}`);
  return facts;
}

async function walk(root, current, files, maxFiles) {
  if (files.length >= maxFiles) return;
  const entries = await fs.readdir(current, { withFileTypes: true });
  for (const entry of entries) {
    if (files.length >= maxFiles) return;
    if (entry.name.startsWith(".") && entry.name !== ".env") {
      if (entry.isDirectory() && IGNORED_DIRS.has(entry.name)) continue;
    }
    const absolute = path.join(current, entry.name);
    if (entry.isDirectory()) {
      if (IGNORED_DIRS.has(entry.name)) continue;
      await walk(root, absolute, files, maxFiles);
      continue;
    }
    if (!entry.isFile()) continue;
    const ext = path.extname(entry.name);
    const relative = path.relative(root, absolute);
    if (isGeneratedRadarFile(relative)) continue;
    if (!INTERESTING_FILES.has(entry.name) && !isDependencyLockfileName(entry.name) && !SOURCE_EXTENSIONS.has(ext) && !isSubmissionMaterialFile(entry.name) && !isFlutterTargetDeviceEvidenceCandidateFile(relative) && !isResourceFile(relative) && !isDevEcoBuildLogFile(relative)) continue;
    files.push({
      absolute,
      relative
    });
  }
}

function parseKnownFile(facts, relative, name, content, lines) {
  if (isDevEcoBuildLogFile(relative)) {
    extractDevEcoBuildLog(facts, relative, lines);
  }

  if (isProfileResourceFile(relative)) {
    recordProfilePages(facts, relative, content, lines);
  }

  if (isDependencyLockfileName(name)) {
    recordDependencyLockfile(facts, relative, name, content);
  }

  if (name === "oh-package.json5") {
    facts.stacks.push("HarmonyOS");
    addEvidence(facts, "stack.harmonyos", relative, 1, "oh-package.json5", "检测到 HarmonyOS oh-package.json5");
    extractOhPackageDependencies(facts, relative, content, lines);
  }

  if (name === "build-profile.json5") {
    facts.stacks.push("HarmonyOS");
    extractBuildProfile(facts, relative, content, lines);
  }

  if (name === "hvigorfile.ts") {
    facts.stacks.push("HarmonyOS");
  }

  if (isAppScopeConfig(relative)) {
    facts.stacks.push("HarmonyOS");
    extractResourceReferences(facts, relative, content, lines);
    extractAppScopeConfig(facts, relative, content, lines);
  }

  if (name === "module.json5") {
    facts.stacks.push("HarmonyOS");
    extractResourceReferences(facts, relative, content, lines);
    extractModuleConfig(facts, relative, content, lines);
    extractPermissions(facts, relative, content, lines);
  }

  if (name === "package.json") {
    extractPackageJson(facts, relative, content);
  }

  if (name === "pubspec.yaml") {
    facts.stacks.push("Flutter");
    addEvidence(facts, "stack.flutter", relative, 1, "pubspec.yaml", "检测到 Flutter pubspec.yaml");
    extractPubspecDependencies(facts, relative, lines);
  }

  if (name === "manifest.json") {
    facts.stacks.push("uni-app");
    addEvidence(facts, "stack.uniapp", relative, 1, "manifest.json", "检测到 uni-app manifest.json");
  }

  if (name === "AndroidManifest.xml") {
    facts.stacks.push("Android");
    addEvidence(facts, "stack.android", relative, 1, "AndroidManifest.xml", "检测到 AndroidManifest.xml");
    extractAndroidManifest(facts, relative, content, lines);
  }

  if (isGradleFileName(name)) {
    extractGradleFile(facts, relative, name, content, lines);
  }
}

function extractAndroidManifest(facts, relative, content, lines) {
  const packageName = readXmlAttribute(content, "package");
  const manifest = {
    file: relative,
    line: 1,
    packageName,
    permissions: [],
    usesFeatures: [],
    components: []
  };
  facts.androidManifest = manifest;
  addEvidence(facts, "android_manifest.detected", relative, 1, "manifest", "检测到 Android Manifest", {
    packageName
  });

  const permissionMatches = content.matchAll(/<uses-permission\b[^>]*android:name\s*=\s*["']([^"']+)["'][^>]*>/gi);
  for (const match of permissionMatches) {
    const permissionName = match[1];
    const line = findLine(lines, permissionName);
    const detail = {
      name: permissionName,
      platform: "android",
      sensitivity: permissionSensitivity(permissionName),
      reason: "",
      usedSceneAbilities: [],
      usedSceneWhen: "",
      file: relative,
      line
    };
    manifest.permissions.push(permissionName);
    facts.permissions.push(permissionName);
    facts.permissionDetails.push(detail);
    addEvidence(facts, "android.permission.detected", relative, line, permissionName, `检测到 Android 权限 ${permissionName}`, {
      permission: permissionName,
      platform: "android",
      sensitivity: detail.sensitivity
    });
    if (isAndroidNotificationPermission(permissionName)) {
      addAndroidNotificationSignal(facts, {
        kind: "permission",
        signal: androidNotificationPermissionSignal(permissionName),
        name: permissionName,
        file: relative,
        line,
        excerpt: permissionName,
        details: {
          permission: permissionName
        }
      });
    }
    if (isAndroidStoragePermission(permissionName)) {
      addAndroidStorageSignal(facts, {
        kind: "permission",
        signal: androidStoragePermissionSignal(permissionName),
        name: permissionName,
        file: relative,
        line,
        excerpt: permissionName,
        topics: androidStoragePermissionTopics(permissionName),
        details: {
          permission: permissionName
        }
      });
    }
    if (isAndroidLocationPermission(permissionName)) {
      addAndroidLocationSignal(facts, {
        kind: "permission",
        signal: androidLocationPermissionSignal(permissionName),
        api: permissionName,
        name: permissionName,
        file: relative,
        line,
        excerpt: permissionName,
        topics: androidLocationPermissionTopics(permissionName),
        details: {
          permission: permissionName
        }
      });
    }
    if (isAndroidMediaPermission(permissionName)) {
      addAndroidMediaSignal(facts, {
        kind: "permission",
        signal: androidMediaPermissionSignal(permissionName),
        api: permissionName,
        name: permissionName,
        file: relative,
        line,
        excerpt: permissionName,
        topics: androidMediaPermissionTopics(permissionName),
        details: {
          permission: permissionName
        }
      });
    }
    if (isAndroidBackgroundTaskPermission(permissionName)) {
      addAndroidBackgroundTaskSignal(facts, {
        kind: "permission",
        signal: androidBackgroundTaskPermissionSignal(permissionName),
        api: permissionName,
        name: permissionName,
        permission: permissionName,
        file: relative,
        line,
        excerpt: permissionName,
        topics: androidBackgroundTaskPermissionTopics(permissionName),
        details: {
          permission: permissionName
        }
      });
    }
    if (isAndroidDeviceCapabilityPermission(permissionName)) {
      addAndroidDeviceCapabilitySignal(facts, {
        kind: "permission",
        signal: androidDevicePermissionSignal(permissionName),
        api: permissionName,
        name: permissionName,
        file: relative,
        line,
        excerpt: permissionName,
        topics: androidDevicePermissionTopics(permissionName),
        details: {
          permission: permissionName
        }
      });
    }
    if (isAndroidSecurityPermission(permissionName)) {
      addAndroidSecuritySignal(facts, {
        kind: "permission",
        signal: androidSecurityPermissionSignal(permissionName),
        api: permissionName,
        name: permissionName,
        file: relative,
        line,
        excerpt: permissionName,
        topics: androidSecurityPermissionTopics(permissionName),
        details: {
          permission: permissionName
        }
      });
    }
  }

  const featureMatches = content.matchAll(/<uses-feature\b([^>]*)>/gi);
  for (const match of featureMatches) {
    const attrs = match[1] || "";
    const featureName = readXmlAttribute(attrs, "android:name") || readXmlAttribute(attrs, "name");
    if (!featureName || !isAndroidDeviceCapabilityFeature(featureName)) continue;
    const line = findLine(lines, featureName);
    const required = readXmlAttribute(attrs, "android:required") || readXmlAttribute(attrs, "required") || "";
    const feature = {
      name: featureName,
      required,
      file: relative,
      line
    };
    manifest.usesFeatures.push(feature);
    addAndroidDeviceCapabilitySignal(facts, {
      kind: "manifest_feature",
      signal: androidDeviceFeatureSignal(featureName),
      api: featureName,
      name: featureName,
      file: relative,
      line,
      excerpt: featureName,
      topics: androidDeviceFeatureTopics(featureName),
      details: {
        feature: featureName,
        required
      }
    });
  }

  const componentMatches = content.matchAll(/<(activity|service|receiver|provider)\b([^>]*)>/gi);
  for (const match of componentMatches) {
    const tag = match[1].toLowerCase();
    const attrs = match[2] || "";
    const componentName = readXmlAttribute(attrs, "android:name") || readXmlAttribute(attrs, "name");
    if (!componentName) continue;
    const line = findLine(lines, componentName);
    const block = componentBlock(content, match.index || 0, tag);
    const intentActions = extractAndroidIntentNames(block, "action");
    const intentCategories = extractAndroidIntentNames(block, "category");
    const intentFilters = extractAndroidIntentFilters(block);
    const deepLinks = intentFilters.flatMap((filter) => androidDeepLinksForFilter(facts, relative, lines, tag, componentName, attrs, filter));
    const shareIntents = intentFilters.flatMap((filter) => androidShareIntentsForFilter(relative, lines, tag, componentName, attrs, filter));
    const mediaIntents = intentFilters.flatMap((filter) => androidMediaIntentsForFilter(relative, lines, tag, componentName, attrs, filter));
    const component = {
      type: tag,
      name: componentName,
      exported: readXmlAttribute(attrs, "android:exported") || "",
      intentFilters: countMatches(block, /<intent-filter\b/gi),
      intentActions,
      intentCategories,
      deepLinkCount: deepLinks.length,
      shareIntentCount: shareIntents.length,
      mediaIntentCount: mediaIntents.length,
      foregroundServiceType: tag === "service" ? (readXmlAttribute(attrs, "android:foregroundServiceType") || readXmlAttribute(attrs, "foregroundServiceType")) : "",
      permission: readXmlAttribute(attrs, "android:permission") || readXmlAttribute(attrs, "permission") || "",
      authorities: tag === "provider" ? (readXmlAttribute(attrs, "android:authorities") || readXmlAttribute(attrs, "authorities")) : "",
      readPermission: tag === "provider" ? (readXmlAttribute(attrs, "android:readPermission") || readXmlAttribute(attrs, "readPermission")) : "",
      writePermission: tag === "provider" ? (readXmlAttribute(attrs, "android:writePermission") || readXmlAttribute(attrs, "writePermission")) : "",
      grantUriPermissions: tag === "provider" ? (readXmlAttribute(attrs, "android:grantUriPermissions") || readXmlAttribute(attrs, "grantUriPermissions")) : "",
      grantUriPermissionCount: tag === "provider" ? countMatches(block, /<grant-uri-permission\b/gi) : 0,
      pathPermissionCount: tag === "provider" ? countMatches(block, /<path-permission\b/gi) : 0,
      file: relative,
      line
    };
    manifest.components.push(component);
    addEvidence(facts, "android.component.detected", relative, line, componentName, `检测到 Android ${tag} 组件 ${componentName}`, {
      componentType: tag,
      exported: component.exported,
      intentFilters: component.intentFilters,
      intentActions,
      intentCategories,
      deepLinkCount: component.deepLinkCount,
      shareIntentCount: component.shareIntentCount,
      mediaIntentCount: component.mediaIntentCount,
      foregroundServiceType: component.foregroundServiceType,
      permission: component.permission,
      authorities: component.authorities,
      readPermission: component.readPermission,
      writePermission: component.writePermission,
      grantUriPermissions: component.grantUriPermissions,
      grantUriPermissionCount: component.grantUriPermissionCount,
      pathPermissionCount: component.pathPermissionCount
    });
    if (isAndroidProviderBoundary(component)) {
      addAndroidProviderBoundary(facts, component);
    }
    deepLinks.forEach((item) => addAndroidDeepLink(facts, item));
    shareIntents.forEach((item) => addAndroidShareIntent(facts, item));
    mediaIntents.forEach((item) => addAndroidMediaSignal(facts, item));
    if (isAndroidStorageProvider(component)) {
      addAndroidStorageSignal(facts, {
        kind: "provider",
        signal: "provider_uri_sharing",
        name: component.name,
        file: relative,
        line,
        excerpt: component.name,
        topics: ["file", "data_sharing"],
        details: {
          provider: component.name,
          authorities: component.authorities,
          grantUriPermissions: component.grantUriPermissions,
          grantUriPermissionCount: component.grantUriPermissionCount,
          pathPermissionCount: component.pathPermissionCount
        }
      });
    }
    const signal = androidNotificationComponentSignal(component);
    if (signal) {
      addAndroidNotificationSignal(facts, {
        kind: "component",
        signal,
        name: component.name,
        file: relative,
        line,
        excerpt: component.name,
        details: {
          componentType: component.type,
          exported: component.exported,
          intentFilters: component.intentFilters,
          intentActions,
          intentCategories
        }
      });
    }
    if (isAndroidLocationService(component)) {
      addAndroidLocationSignal(facts, {
        kind: "component",
        signal: "foreground_location_service",
        api: "android:foregroundServiceType=location",
        name: component.name,
        file: relative,
        line,
        excerpt: component.name,
        topics: ["location", "background", "foreground_service"],
        details: {
          componentType: component.type,
          exported: component.exported,
          foregroundServiceType: component.foregroundServiceType
        }
      });
    }
    const backgroundTaskSignals = androidBackgroundTaskSignalsForComponent(component);
    backgroundTaskSignals.forEach((item) => addAndroidBackgroundTaskSignal(facts, item));
  }
}

function extractGradleFile(facts, relative, name, content, lines) {
  const androidSignals = /com\.android\.(application|library)|com\.android\.tools\.build:gradle|android\s*\{|compileSdk|minSdk|targetSdk|namespace\s*[=(]/i;
  const hasAndroidSignal = androidSignals.test(content);
  if (hasAndroidSignal) {
    facts.stacks.push("Android");
    addEvidence(facts, "stack.android", relative, 1, name, `检测到 Android Gradle 构建文件 ${name}`);
  }

  const pluginMatches = content.matchAll(/\bid\s*(?:\(\s*)?["'](com\.android\.(?:application|library))["']/gi);
  for (const match of pluginMatches) {
    addEvidence(facts, "android.gradle_plugin", relative, findLine(lines, match[1]), match[1], `检测到 Android Gradle 插件 ${match[1]}`);
  }

  const directDependencies = [];
  lines.forEach((line, index) => {
    const match = line.match(/\b(implementation|api|compileOnly|runtimeOnly|testImplementation|androidTestImplementation|kapt|annotationProcessor|classpath)\s*(?:\(\s*)?["']([A-Za-z0-9_.-]+:[A-Za-z0-9_.-]+(?::[^"')\s]+)?)["']/);
    if (!match) return;
    const configuration = match[1];
    const dep = match[2];
    directDependencies.push({
      name: dep,
      line: index + 1,
      versionSpec: versionSpecFromGradleCoordinate(dep)
    });
    const detail = {
      name: dep,
      configuration,
      file: relative,
      line: index + 1
    };
    facts.gradleDependencies.push(detail);
    facts.dependencies.push(dep);
    addDependencyEvidence(facts, relative, dep, index + 1, versionSpecFromGradleCoordinate(dep));
    const risk = dependencyRiskProfile(dep);
    if (risk.kind === "push") {
      addAndroidNotificationSignal(facts, {
        kind: "dependency",
        signal: "push_sdk_dependency",
        name: dep,
        file: relative,
        line: index + 1,
        excerpt: dep,
        details: {
          dependency: dep,
          dependencyKind: risk.kind,
          matrixId: risk.matrixId,
          vendor: risk.vendor,
          riskKind: risk.riskKind,
          topics: risk.topics || []
        }
      });
    }
    if (isAndroidStorageDependency(dep, risk)) {
      addAndroidStorageSignal(facts, {
        kind: "dependency",
        signal: "file_media_dependency",
        name: dep,
        file: relative,
        line: index + 1,
        excerpt: dep,
        topics: risk.topics || ["file", "media"],
        details: {
          dependency: dep,
          dependencyKind: risk.kind,
          matrixId: risk.matrixId,
          vendor: risk.vendor,
          riskKind: risk.riskKind,
          topics: risk.topics || []
        }
      });
    }
    const mediaDependency = androidMediaDependencySignal(dep, risk);
    if (mediaDependency) {
      addAndroidMediaSignal(facts, {
        kind: "dependency",
        signal: mediaDependency.signal,
        api: mediaDependency.api,
        name: dep,
        file: relative,
        line: index + 1,
        excerpt: dep,
        topics: mediaDependency.topics,
        details: {
          dependency: dep,
          dependencyKind: risk.kind,
          matrixId: risk.matrixId,
          vendor: risk.vendor,
          riskKind: risk.riskKind,
          topics: risk.topics || []
        }
      });
    }
    const backgroundTaskDependency = androidBackgroundTaskDependencySignal(dep, risk);
    if (backgroundTaskDependency) {
      addAndroidBackgroundTaskSignal(facts, {
        kind: "dependency",
        signal: backgroundTaskDependency.signal,
        api: backgroundTaskDependency.api,
        name: dep,
        file: relative,
        line: index + 1,
        excerpt: dep,
        topics: backgroundTaskDependency.topics,
        details: {
          dependency: dep,
          dependencyKind: risk.kind,
          matrixId: risk.matrixId,
          vendor: risk.vendor,
          riskKind: risk.riskKind,
          topics: risk.topics || []
        }
      });
    }
    const mapDependency = androidMapDependencySignal(dep, risk);
    if (mapDependency) {
      addAndroidMapSignal(facts, {
        kind: "dependency",
        signal: mapDependency.signal,
        api: mapDependency.api,
        name: dep,
        file: relative,
        line: index + 1,
        excerpt: dep,
        topics: mapDependency.topics,
        details: {
          dependency: dep,
          dependencyKind: risk.kind,
          matrixId: risk.matrixId,
          vendor: risk.vendor,
          riskKind: risk.riskKind,
          topics: risk.topics || []
        }
      });
    }
    const deviceCapabilityDependency = androidDeviceCapabilityDependencySignal(dep, risk);
    if (deviceCapabilityDependency) {
      addAndroidDeviceCapabilitySignal(facts, {
        kind: "dependency",
        signal: deviceCapabilityDependency.signal,
        api: deviceCapabilityDependency.api,
        name: dep,
        file: relative,
        line: index + 1,
        excerpt: dep,
        topics: deviceCapabilityDependency.topics,
        details: {
          dependency: dep,
          dependencyKind: risk.kind,
          matrixId: risk.matrixId,
          vendor: risk.vendor,
          riskKind: risk.riskKind,
          topics: risk.topics || []
        }
      });
    }
    const securityDependency = androidSecurityDependencySignal(dep, risk);
    if (securityDependency) {
      addAndroidSecuritySignal(facts, {
        kind: "dependency",
        signal: securityDependency.signal,
        api: securityDependency.api,
        name: dep,
        file: relative,
        line: index + 1,
        excerpt: dep,
        topics: securityDependency.topics,
        details: {
          dependency: dep,
          dependencyKind: risk.kind,
          matrixId: risk.matrixId,
          vendor: risk.vendor,
          riskKind: risk.riskKind,
          topics: risk.topics || []
        }
      });
    }
    addEvidence(facts, "android.gradle_dependency", relative, index + 1, dep, `检测到 Gradle 依赖 ${dep}`, {
      dependency: dep,
      configuration
    });
  });
  recordDependencyManifest(facts, "gradle", "gradle", relative, 1, directDependencies, expectedLockfilesForManager("gradle"));
}

function extractModuleConfig(facts, relative, content, lines) {
  const parsed = safeJsonLike(content);
  const moduleConfig = parsed?.module;
  if (!moduleConfig || typeof moduleConfig !== "object") {
    addModuleConfigIssue(facts, "missing_module_object", "module", relative, 1, "module", "module.json5 缺少 module 对象");
    return;
  }

  const abilities = Array.isArray(moduleConfig.abilities) ? moduleConfig.abilities : [];
  const config = {
    file: relative,
    line: 1,
    root: moduleRootForConfig(relative),
    name: moduleConfig.name || "",
    type: moduleConfig.type || "",
    srcEntry: moduleConfig.srcEntry || "",
    srcEntryLine: moduleConfig.srcEntry ? findLine(lines, moduleConfig.srcEntry) : findLine(lines, "srcEntry"),
    mainElement: moduleConfig.mainElement || "",
    pages: moduleConfig.pages || "",
    pagesLine: moduleConfig.pages ? findLine(lines, moduleConfig.pages) : findLine(lines, "pages"),
    abilityCount: abilities.length,
    abilities: abilities.map((ability) => ({
      name: ability?.name || "",
      srcEntry: ability?.srcEntry || "",
      line: findLine(lines, ability?.name || ability?.srcEntry || "abilities"),
      exported: ability?.exported,
      skillsCount: Array.isArray(ability?.skills) ? ability.skills.length : 0
    }))
  };
  facts.moduleConfigs.push(config);
  addEvidence(facts, "module_config.detected", relative, 1, "module", "检测到 module.json5 入口配置", {
    name: config.name,
    type: config.type,
    mainElement: config.mainElement,
    abilityCount: config.abilityCount
  });

  if (!config.name) {
    addModuleConfigIssue(facts, "module_missing_name", "module.name", relative, findLine(lines, "module"), "module.name", "module.json5 缺少 module.name");
  }
  if (!config.type) {
    addModuleConfigIssue(facts, "module_missing_type", "module.type", relative, findLine(lines, "module"), "module.type", "module.json5 缺少 module.type");
  }
  if (config.type === "entry" && !config.mainElement) {
    addModuleConfigIssue(facts, "missing_main_element", "module.mainElement", relative, findLine(lines, "module"), "mainElement", "entry 模块缺少 mainElement");
  }
  if (config.type === "entry" && !config.pages) {
    addModuleConfigIssue(facts, "missing_pages", "module.pages", relative, findLine(lines, "module"), "pages", "entry 模块缺少 pages 配置");
  }
  if (config.type === "entry" && abilities.length === 0) {
    addModuleConfigIssue(facts, "missing_abilities", "module.abilities", relative, findLine(lines, "module"), "abilities", "entry 模块缺少 abilities 配置");
  }
  if (config.mainElement && abilities.length > 0 && !abilities.some((ability) => ability?.name === config.mainElement)) {
    addModuleConfigIssue(facts, "main_element_unresolved", "module.mainElement", relative, findLine(lines, "mainElement"), config.mainElement, `mainElement ${config.mainElement} 未匹配任何 Ability`);
  }

  abilities.forEach((ability) => {
    const abilityLine = findLine(lines, ability?.name || "abilities");
    if (!ability?.name) {
      addModuleConfigIssue(facts, "ability_missing_name", "abilities.name", relative, abilityLine, "abilities.name", "Ability 缺少 name");
    } else {
      addEvidence(facts, "module_config.ability", relative, abilityLine, ability.name, `检测到 Ability ${ability.name}`, {
        ability: ability.name,
        srcEntry: ability.srcEntry || "",
        exported: ability.exported,
        skillsCount: Array.isArray(ability.skills) ? ability.skills.length : 0
      });
    }
    if (!ability?.srcEntry) {
      addModuleConfigIssue(facts, "ability_missing_src_entry", "abilities.srcEntry", relative, abilityLine, ability?.name || "Ability", "Ability 缺少 srcEntry");
    }
    if (ability?.exported === true && (!Array.isArray(ability.skills) || ability.skills.length === 0)) {
      addModuleConfigIssue(facts, "exported_ability_missing_skills", "abilities.skills", relative, abilityLine, ability?.name || "Ability", "exported Ability 缺少 skills");
    }
  });
}

function extractAppScopeConfig(facts, relative, content, lines) {
  const parsed = safeJsonLike(content);
  const app = parsed?.app;
  if (!app || typeof app !== "object") {
    addAppConfigIssue(facts, "missing_app_object", "app", relative, 1, "app", "AppScope/app.json5 缺少 app 对象");
    return;
  }

  const config = {
    file: relative,
    line: 1,
    bundleName: app.bundleName || "",
    vendor: app.vendor || "",
    versionCode: app.versionCode,
    versionName: app.versionName || "",
    icon: app.icon || "",
    label: app.label || ""
  };
  facts.appConfig = config;
  addEvidence(facts, "app_config.detected", relative, 1, "app", "检测到 AppScope 应用级配置");

  ["bundleName", "versionCode", "versionName", "icon", "label"].forEach((field) => {
    const value = app[field];
    if (value === undefined || value === null || value === "") {
      addAppConfigIssue(facts, "missing_required_field", field, relative, findLine(lines, "app"), field, `AppScope/app.json5 缺少 ${field}`);
      return;
    }
    addEvidence(facts, "app_config.field", relative, findLine(lines, field), field, `检测到 AppScope 字段 ${field}`, {
      field,
      value
    });
  });

  if (config.bundleName && !/^[a-zA-Z][a-zA-Z0-9_]*(\.[a-zA-Z][a-zA-Z0-9_]*)+$/.test(config.bundleName)) {
    addAppConfigIssue(facts, "invalid_bundle_name", "bundleName", relative, findLine(lines, "bundleName"), config.bundleName, "bundleName 不符合常见包名格式");
  }

  if (!Number.isInteger(config.versionCode) || config.versionCode <= 0) {
    addAppConfigIssue(facts, "invalid_version_code", "versionCode", relative, findLine(lines, "versionCode"), String(config.versionCode), "versionCode 必须是正整数");
  }
}

function extractBuildProfile(facts, relative, content, lines) {
  const parsed = safeJsonLike(content);
  if (!parsed || typeof parsed !== "object") {
    addBuildProfileIssue(facts, "parse_failed", "build-profile.json5", relative, 1, "build-profile.json5", "build-profile.json5 无法解析");
    return;
  }

  const app = parsed.app || {};
  const signingConfigs = Array.isArray(app.signingConfigs) ? app.signingConfigs : [];
  const products = Array.isArray(app.products) ? app.products : [];
  const modules = Array.isArray(parsed.modules) ? parsed.modules : [];
  const signingConfigNames = signingConfigs.map((item) => item?.name).filter(Boolean);

  facts.buildProfile = {
    file: relative,
    line: 1,
    signingConfigNames,
    productCount: products.length,
    moduleCount: modules.length,
    products: products.map((item) => ({
      name: item?.name || "",
      signingConfig: item?.signingConfig || ""
    })),
    modules: modules.map((item) => ({
      name: item?.name || "",
      srcPath: item?.srcPath || "",
      line: findLine(lines, item?.srcPath || item?.name || "modules")
    }))
  };
  addEvidence(facts, "build_profile.detected", relative, 1, "build-profile.json5", "检测到 build-profile.json5");

  if (!Array.isArray(app.signingConfigs) || signingConfigs.length === 0) {
    addBuildProfileIssue(facts, "empty_signing_configs", "signingConfigs", relative, findLine(lines, "signingConfigs"), "signingConfigs", "build-profile.json5 的 signingConfigs 为空或缺失");
  }
  if (!Array.isArray(app.products) || products.length === 0) {
    addBuildProfileIssue(facts, "missing_products", "products", relative, findLine(lines, "products"), "products", "build-profile.json5 缺少 products");
  }
  if (!Array.isArray(parsed.modules) || modules.length === 0) {
    addBuildProfileIssue(facts, "missing_modules", "modules", relative, findLine(lines, "modules"), "modules", "build-profile.json5 缺少 modules");
  }

  products.forEach((product) => {
    const productLine = findLine(lines, product?.name || "products");
    if (!product?.name) {
      addBuildProfileIssue(facts, "product_missing_name", "products.name", relative, productLine, "products.name", "build-profile.json5 的 product 缺少 name");
    }
    if (!product?.signingConfig) {
      addBuildProfileIssue(facts, "product_missing_signing_config", "products.signingConfig", relative, productLine, product?.name || "product", "product 缺少 signingConfig");
      return;
    }
    if (!signingConfigNames.includes(product.signingConfig)) {
      addBuildProfileIssue(facts, "unresolved_signing_config", "products.signingConfig", relative, findLine(lines, product.signingConfig), product.signingConfig, `product 引用了不存在的 signingConfig: ${product.signingConfig}`);
    }
  });

  modules.forEach((module) => {
    const moduleLine = findLine(lines, module?.name || "modules");
    if (!module?.name) {
      addBuildProfileIssue(facts, "module_missing_name", "modules.name", relative, moduleLine, "modules.name", "build-profile.json5 的 module 缺少 name");
    }
    if (!module?.srcPath) {
      addBuildProfileIssue(facts, "module_missing_src_path", "modules.srcPath", relative, moduleLine, module?.name || "module", "build-profile.json5 的 module 缺少 srcPath");
    }
  });
}

function extractPackageJson(facts, relative, content) {
  const parsed = safeJson(content);
  if (!parsed) return;
  const deps = {
    ...parsed.dependencies,
    ...parsed.devDependencies,
    ...parsed.peerDependencies
  };
  const depNames = Object.keys(deps || {});
  depNames.forEach((dep) => {
    facts.dependencies.push(dep);
    addDependencyEvidence(facts, relative, dep, findLine(linesFromContent(content), dep), deps[dep]);
  });
  recordDependencyManifest(facts, "package_json", "node", relative, 1, depNames.map((dep) => ({
    name: dep,
    line: findLine(linesFromContent(content), dep),
    versionSpec: deps[dep]
  })), expectedLockfilesForManager("node"));
  const depText = Object.keys(deps || {}).join("\n").toLowerCase();
  if (depText.includes("react-native")) facts.stacks.push("React Native");
  if (depText.includes("@dcloudio") || depText.includes("uni-app")) facts.stacks.push("uni-app");
}

function extractOhPackageDependencies(facts, relative, content, lines) {
  const parsed = safeJsonLike(content);
  const deps = {
    ...(parsed?.dependencies || {}),
    ...(parsed?.devDependencies || {}),
    ...(parsed?.dynamicDependencies || {})
  };
  const depNames = Object.keys(deps);
  depNames.forEach((dep) => {
    facts.dependencies.push(dep);
    addDependencyEvidence(facts, relative, dep, findLine(lines, dep), deps[dep]);
  });
  recordDependencyManifest(facts, "oh_package", "ohpm", relative, 1, depNames.map((dep) => ({
    name: dep,
    line: findLine(lines, dep),
    versionSpec: deps[dep]
  })), expectedLockfilesForManager("ohpm"));

  if (depNames.length === 0) {
    const matches = content.matchAll(/["'](@?[\w./-]+)["']\s*:/g);
    for (const match of matches) {
      const dep = match[1];
      if (dep.includes("/") || dep.startsWith("@")) {
        facts.dependencies.push(dep);
        addDependencyEvidence(facts, relative, dep, findLine(lines, dep), "");
      }
    }
  }
}

function extractPubspecDependencies(facts, relative, lines) {
  const directDependencies = [];
  let section = "";
  lines.forEach((line, index) => {
    const topLevel = line.match(/^([a-zA-Z0-9_]+):\s*(.*)$/);
    if (topLevel) {
      section = ["dependencies", "dev_dependencies", "dependency_overrides"].includes(topLevel[1])
        ? topLevel[1]
        : "";
      return;
    }
    if (!section) return;
    const match = line.match(/^\s{2}([a-zA-Z0-9_]+):\s*(.*)$/);
    if (!match) return;
    const dep = match[1];
    if (dep === "flutter") return;
    const versionSpec = cleanupVersionSpec(match[2]);
    const item = {
      name: dep,
      line: index + 1,
      versionSpec,
      section
    };
    directDependencies.push(item);
    facts.flutter.dependencies.push({
      ...item,
      source: "pubspec",
      file: relative
    });
    facts.dependencies.push(dep);
    addDependencyEvidence(facts, relative, dep, index + 1, versionSpec);
    addEvidence(facts, "flutter.dependency", relative, index + 1, dep, `检测到 Flutter 依赖 ${dep}`, {
      dependency: dep,
      versionSpec,
      section
    });
  });
  recordDependencyManifest(facts, "pubspec", "dart_pub", relative, 1, directDependencies, expectedLockfilesForManager("dart_pub"));
}

function scanFlutterSignals(facts, relative, lines) {
  const normalized = normalizeRelative(relative).toLowerCase();
  const ext = path.extname(normalized);
  if (ext === ".dart") {
    scanFlutterDartSignals(facts, relative, lines);
    return;
  }
  if (isFlutterOhosPath(normalized) && [".ets", ".ts", ".js", ".json", ".json5"].includes(ext)) {
    scanFlutterOhosImplementationSignals(facts, relative, lines);
    scanFlutterOhosApiHandlerSignals(facts, relative, lines);
    scanFlutterPluginRegistrationSignals(facts, relative, lines);
  }
  if (normalized.endsWith("pubspec.yaml")) {
    scanFlutterPluginDeclaration(facts, relative, lines);
  }
  if (isFlutterTargetDeviceEvidenceFile(normalized)) {
    scanFlutterTargetDeviceEvidence(facts, relative, lines);
  }
}

function isFlutterOhosPath(normalizedRelative) {
  return normalizedRelative.startsWith("ohos/") || normalizedRelative.includes("/ohos/");
}

function scanFlutterDartSignals(facts, relative, lines) {
  const channelIdentifiers = collectFlutterDartChannelIdentifiers(lines);
  lines.forEach((line, index) => {
    const text = String(line || "");
    const method = text.match(/\b(?:const\s+)?MethodChannel\s*\(\s*["']([^"']+)["']\s*\)/);
    if (method) {
      const dartIdentifier = flutterDartIdentifierForConstructorLine(channelIdentifiers, index + 1, "method_channel", method[1]);
      addFlutterChannelUsage(facts, {
        type: "method_channel",
        channelName: method[1],
        dartIdentifier,
        file: relative,
        line: index + 1,
        excerpt: text.trim()
      });
    }
    const event = text.match(/\b(?:const\s+)?EventChannel\s*\(\s*["']([^"']+)["']\s*\)/);
    if (event) {
      const dartIdentifier = flutterDartIdentifierForConstructorLine(channelIdentifiers, index + 1, "event_channel", event[1]);
      addFlutterChannelUsage(facts, {
        type: "event_channel",
        channelName: event[1],
        dartIdentifier,
        file: relative,
        line: index + 1,
        excerpt: text.trim()
      });
    }
    const basic = text.match(/\b(?:const\s+)?BasicMessageChannel\s*(?:<[^>]+>)?\s*\(\s*["']([^"']+)["']\s*,/);
    if (basic) {
      const dartIdentifier = flutterDartIdentifierForConstructorLine(channelIdentifiers, index + 1, "basic_message_channel", basic[1]);
      addFlutterChannelUsage(facts, {
        type: "basic_message_channel",
        channelName: basic[1],
        dartIdentifier,
        file: relative,
        line: index + 1,
        excerpt: text.trim()
      });
    }
    const platformView = text.match(/\b(AndroidView|UiKitView|PlatformViewLink)\b/);
    if (platformView) {
      const viewType = extractFlutterViewType(lines, index);
      addFlutterChannelUsage(facts, {
        type: "platform_view",
        viewType,
        file: relative,
        line: index + 1,
        excerpt: text.trim()
      });
    }
    scanFlutterDartApiUsageLine(facts, relative, index + 1, text, channelIdentifiers);
  });
}

function collectFlutterDartChannelIdentifiers(lines) {
  const identifiers = new Map();
  lines.forEach((line, index) => {
    const text = String(line || "");
    const declaration = text.match(/\b(?:const|final|late\s+final|var)?\s*(MethodChannel|EventChannel|BasicMessageChannel)(?:<[^>]+>)?\s+([A-Za-z_$][\w$]*)\s*=/);
    if (!declaration) return;
    const constructorWindow = lines.slice(index, Math.min(lines.length, index + 4)).join("\n");
    const constructor = constructorWindow.match(/\b(MethodChannel|EventChannel|BasicMessageChannel)\s*(?:<[^>]+>)?\s*\(\s*["']([^"']+)["']/);
    if (!constructor) return;
    const channelType = flutterChannelTypeFromConstructor(constructor[1]);
    identifiers.set(declaration[2], {
      dartIdentifier: declaration[2],
      channelType,
      channelName: constructor[2],
      declarationLine: index + 1
    });
  });
  return identifiers;
}

function flutterChannelTypeFromConstructor(name) {
  if (/^MethodChannel$/i.test(name)) return "method_channel";
  if (/^EventChannel$/i.test(name)) return "event_channel";
  if (/^BasicMessageChannel$/i.test(name)) return "basic_message_channel";
  return "channel";
}

function flutterDartIdentifierForConstructorLine(channelIdentifiers, line, channelType, channelName) {
  for (const entry of channelIdentifiers.values()) {
    if (entry.declarationLine <= line &&
        entry.channelType === channelType &&
        entry.channelName === channelName) {
      return entry.dartIdentifier;
    }
  }
  return "";
}

function scanFlutterDartApiUsageLine(facts, relative, line, text, channelIdentifiers) {
  const methodInvocation = text.match(/\b([A-Za-z_$][\w$]*)\s*\.\s*(invokeMethod|invokeListMethod|invokeMapMethod)\s*(?:<[^>]+>)?\s*\(\s*["']([^"']+)["']/);
  if (methodInvocation) {
    const channel = channelIdentifiers.get(methodInvocation[1]) || {};
    addFlutterChannelApiUsage(facts, {
      channelType: channel.channelType || "method_channel",
      channelName: channel.channelName || "",
      apiKind: "method_invocation",
      methodName: methodInvocation[3],
      dartIdentifier: methodInvocation[1],
      file: relative,
      line,
      excerpt: text.trim()
    });
  }
  const eventSubscription = text.match(/\b([A-Za-z_$][\w$]*)\s*\.\s*receiveBroadcastStream\s*(?:<[^>]+>)?\s*\(/);
  if (eventSubscription) {
    const channel = channelIdentifiers.get(eventSubscription[1]) || {};
    addFlutterChannelApiUsage(facts, {
      channelType: channel.channelType || "event_channel",
      channelName: channel.channelName || "",
      apiKind: "event_subscription",
      dartIdentifier: eventSubscription[1],
      file: relative,
      line,
      excerpt: text.trim()
    });
  }
  const basicMessageSend = text.match(/\b([A-Za-z_$][\w$]*)\s*\.\s*send\s*(?:<[^>]+>)?\s*\(\s*(["'])(.*?)\2/);
  if (basicMessageSend) {
    const channel = channelIdentifiers.get(basicMessageSend[1]) || {};
    addFlutterChannelApiUsage(facts, {
      channelType: channel.channelType || "basic_message_channel",
      channelName: channel.channelName || "",
      apiKind: "basic_message_send",
      messageName: basicMessageSend[3],
      dartIdentifier: basicMessageSend[1],
      file: relative,
      line,
      excerpt: text.trim()
    });
  }
}

function extractFlutterViewType(lines, index) {
  const window = lines.slice(index, Math.min(lines.length, index + 8)).join("\n");
  const viewType = window.match(/\bviewType\s*:\s*["']([^"']+)["']/);
  return viewType ? viewType[1] : "";
}

function scanFlutterOhosImplementationSignals(facts, relative, lines) {
  const fileName = path.basename(relative);
  if (fileName === "oh-package.json5") {
    addFlutterOhosImplementation(facts, "ohos_package", relative, 1, fileName);
  }
  if (fileName === "module.json5") {
    addFlutterOhosImplementation(facts, "ohos_module", relative, 1, fileName);
  }
  lines.forEach((line, index) => {
    const text = String(line || "");
    if (/@ohos\/flutter_ohos|@ohos\.flutter|flutter_ohos/i.test(text)) {
      addFlutterOhosImplementation(facts, "flutter_ohos_dependency", relative, index + 1, text.trim());
    }
    const method = text.match(/\bMethodChannel\s*\([^"']*["']([^"']+)["']/);
    if (method) {
      addFlutterOhosImplementation(facts, "method_channel_implementation", relative, index + 1, text.trim(), {
        channelName: method[1]
      });
    }
    const event = text.match(/\bEventChannel\s*\([^"']*["']([^"']+)["']/);
    if (event) {
      addFlutterOhosImplementation(facts, "event_channel_implementation", relative, index + 1, text.trim(), {
        channelName: event[1]
      });
    }
    const basic = text.match(/\bBasicMessageChannel\s*\([^"']*["']([^"']+)["']/);
    if (basic) {
      addFlutterOhosImplementation(facts, "basic_message_channel_implementation", relative, index + 1, text.trim(), {
        channelName: basic[1]
      });
    }
    if (/\bMethodChannel\b|\bEventChannel\b|\bBasicMessageChannel\b|\bPlatformView\b|\bPlatformViewFactory\b|\bregisterWith\b|\bGeneratedPluginRegistrant\b/i.test(text)) {
      addFlutterOhosImplementation(facts, "ohos_plugin_bridge", relative, index + 1, text.trim());
    }
  });
}

function scanFlutterOhosApiHandlerSignals(facts, relative, lines) {
  const channels = collectFlutterOhosChannelIdentifiers(lines);
  let currentMethodName = "";
  lines.forEach((line, index) => {
    const text = String(line || "");
    const methodGuard = text.match(/\bcall\.method\s*(?:===|==|!==|!=)\s*["']([^"']+)["']/);
    if (methodGuard) {
      currentMethodName = methodGuard[1];
      addFlutterOhosApiHandler(facts, {
        channelType: "method_channel",
        channelName: flutterOhosDefaultChannelName(channels, "method_channel"),
        apiKind: "method_handler",
        methodName: methodGuard[1],
        handlerSignal: "method_guard",
        file: relative,
        line: index + 1,
        excerpt: text.trim()
      });
    }
    if (/\bresult\.success\s*\(/i.test(text)) {
      addFlutterOhosApiHandler(facts, {
        channelType: "method_channel",
        channelName: flutterOhosDefaultChannelName(channels, "method_channel"),
        apiKind: "method_result",
        methodName: currentMethodName,
        handlerSignal: "result_success",
        file: relative,
        line: index + 1,
        excerpt: text.trim()
      });
    }
    if (/\bresult\.notImplemented\s*\(/i.test(text)) {
      addFlutterOhosApiHandler(facts, {
        channelType: "method_channel",
        channelName: flutterOhosDefaultChannelName(channels, "method_channel"),
        apiKind: "method_result",
        methodName: "",
        handlerSignal: "result_not_implemented",
        file: relative,
        line: index + 1,
        excerpt: text.trim()
      });
    }
    if (/\b(setStreamHandler|onListen|onCancel)\b/i.test(text)) {
      addFlutterOhosApiHandler(facts, {
        channelType: "event_channel",
        channelName: flutterOhosDefaultChannelName(channels, "event_channel"),
        apiKind: "event_stream_handler",
        handlerSignal: "event_stream_handler",
        file: relative,
        line: index + 1,
        excerpt: text.trim()
      });
    }
    if (/\bsetMessageHandler\s*\(/i.test(text)) {
      addFlutterOhosApiHandler(facts, {
        channelType: "basic_message_channel",
        channelName: flutterOhosDefaultChannelName(channels, "basic_message_channel"),
        apiKind: "basic_message_handler",
        handlerSignal: "basic_message_handler",
        file: relative,
        line: index + 1,
        excerpt: text.trim()
      });
    }
  });
}

function collectFlutterOhosChannelIdentifiers(lines) {
  const channels = [];
  lines.forEach((line, index) => {
    const text = String(line || "");
    const declaration = text.match(/\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:new\s+)?(MethodChannel|EventChannel|BasicMessageChannel)\b/);
    if (!declaration) return;
    channels.push({
      ohosIdentifier: declaration[1],
      channelType: flutterChannelTypeFromConstructor(declaration[2]),
      channelName: extractFlutterOhosChannelNameFromText(text),
      declarationLine: index + 1
    });
  });
  return channels;
}

function extractFlutterOhosChannelNameFromText(text) {
  const quoted = Array.from(String(text || "").matchAll(/["']([^"']+\/[^"']+)["']/g)).map((match) => match[1]);
  return quoted.length > 0 ? quoted[quoted.length - 1] : "";
}

function flutterOhosDefaultChannelName(channels, channelType) {
  const match = channels.find((entry) => entry.channelType === channelType && entry.channelName);
  return match ? match.channelName : "";
}

function scanFlutterPluginRegistrationSignals(facts, relative, lines) {
  lines.forEach((line, index) => {
    const text = String(line || "");
    if (/\bregisterWith\s*\(/i.test(text)) {
      addFlutterPluginRegistrationSignal(facts, "register_with_entrypoint", relative, index + 1, text.trim());
    }
    if (/\bregistrar\.messenger\s*\(/i.test(text)) {
      addFlutterPluginRegistrationSignal(facts, "registrar_messenger_binding", relative, index + 1, text.trim());
    }
    if (/\bsetMethodCallHandler\s*\(/i.test(text)) {
      addFlutterPluginRegistrationSignal(facts, "method_call_handler", relative, index + 1, text.trim());
    }
    if (/\b(setStreamHandler|onListen|onCancel)\b/i.test(text)) {
      addFlutterPluginRegistrationSignal(facts, "event_stream_handler", relative, index + 1, text.trim());
    }
    if (/\bsetMessageHandler\s*\(/i.test(text)) {
      addFlutterPluginRegistrationSignal(facts, "basic_message_handler", relative, index + 1, text.trim());
    }
    if (/\b(PlatformViewFactory|PlatformView|createPlatformView)\b/i.test(text)) {
      addFlutterPluginRegistrationSignal(facts, "platform_view_factory", relative, index + 1, text.trim());
    }
    if (/\bGeneratedPluginRegistrant\b/i.test(text)) {
      addFlutterPluginRegistrationSignal(facts, "generated_plugin_registrant", relative, index + 1, text.trim());
    }
  });
}

function isFlutterTargetDeviceEvidenceFile(normalizedRelative) {
  const ext = path.extname(normalizedRelative);
  return [".md", ".txt", ".csv", ".json", ".json5", ".yaml", ".yml"].includes(ext);
}

function isFlutterTargetDeviceEvidenceCandidateFile(relative) {
  const normalized = normalizeRelative(relative).toLowerCase();
  if (!isFlutterTargetDeviceEvidenceFile(normalized)) return false;
  return /flutter|platform[-_ ]?channel|method[-_ ]?channel|event[-_ ]?channel|basic[-_ ]?message|platform[-_ ]?view|target[-_ ]?device|device[-_ ]?matrix|目标真机|真机/.test(normalized);
}

function scanFlutterTargetDeviceEvidence(facts, relative, lines) {
  lines.forEach((line, index) => {
    const text = String(line || "");
    if (!isFlutterTargetDeviceEvidenceLine(text)) return;
    const channelName = extractFlutterEvidenceChannelName(text);
    const viewType = extractFlutterEvidenceViewType(text);
    addFlutterTargetDeviceEvidence(facts, flutterTargetDeviceSignal(text), relative, index + 1, text.trim(), {
      channelName,
      viewType
    });
  });
}

function isFlutterTargetDeviceEvidenceLine(text) {
  const hasFlutterContext = /\bFlutter\b|\bPlatform Channel\b|\bMethodChannel\b|\bEventChannel\b|\bBasicMessageChannel\b|\bPlatformView\b|\bviewType\b|平台通道|原生视图/i.test(text);
  const hasHarmonyContext = /\bHarmonyOS\b|\bOHOS\b|鸿蒙/i.test(text);
  const hasDeviceReviewContext = /目标真机|真机|目标设备|\btarget device\b|\bdevice matrix\b|机型/i.test(text);
  return hasFlutterContext && hasHarmonyContext && hasDeviceReviewContext;
}

function flutterTargetDeviceSignal(text) {
  if (/失败|异常|取消|拒绝|\bfail(?:ed|ure)?\b|\berror\b|\bcancel\b|\bdenied\b/i.test(text)) return "failure_path_device_evidence";
  if (/销毁|生命周期|后台|前台|\bdestroy\b|\bdispose\b|\blifecycle\b|\bbackground\b|\bforeground\b/i.test(text)) return "lifecycle_device_evidence";
  return "target_device_matrix";
}

function extractFlutterEvidenceChannelName(text) {
  const quoted = text.match(/["']([^"']+\/[^"']+)["']/);
  if (quoted) return quoted[1];
  const label = text.match(/\b(?:channel|MethodChannel|EventChannel|BasicMessageChannel)\s*[:=]\s*([A-Za-z0-9_.-]+\/[A-Za-z0-9_./-]+)/i);
  return label ? label[1] : "";
}

function extractFlutterEvidenceViewType(text) {
  const quoted = text.match(/\bviewType\s*[:=]\s*["']([^"']+)["']/i);
  if (quoted) return quoted[1];
  const label = text.match(/\bviewType\s*[:=]\s*([A-Za-z0-9_.-]+\/[A-Za-z0-9_./-]+)/i);
  return label ? label[1] : "";
}

function scanFlutterPluginDeclaration(facts, relative, lines) {
  let inPlugin = false;
  lines.forEach((line, index) => {
    if (/^\s*plugin\s*:\s*$/.test(line)) {
      inPlugin = true;
      return;
    }
    if (!inPlugin) return;
    const platform = line.match(/^\s{6}(android|ios|web|macos|windows|linux|ohos)\s*:\s*$/i);
    if (!platform) return;
    facts.flutter.pluginDeclarations.push({
      platform: platform[1].toLowerCase(),
      file: relative,
      line: index + 1,
      excerpt: line.trim()
    });
    addEvidence(facts, "flutter.plugin_platform", relative, index + 1, line.trim(), `检测到 Flutter 插件平台声明 ${platform[1].toLowerCase()}`, {
      platform: platform[1].toLowerCase()
    });
  });
}

function addFlutterChannelUsage(facts, usage) {
  const item = {
    type: usage.type || "",
    channelName: usage.channelName || "",
    viewType: usage.viewType || "",
    dartIdentifier: usage.dartIdentifier || "",
    file: usage.file || "",
    line: usage.line || 1,
    excerpt: usage.excerpt || ""
  };
  facts.flutter.channelUsages.push(item);
  addEvidence(facts, "flutter.channel_usage", item.file, item.line, item.excerpt, `检测到 Flutter ${item.type}`, {
    type: item.type,
    channelName: item.channelName,
    viewType: item.viewType,
    dartIdentifier: item.dartIdentifier
  });
}

function addFlutterChannelApiUsage(facts, usage) {
  const item = {
    channelType: usage.channelType || "",
    channelName: usage.channelName || "",
    apiKind: usage.apiKind || "",
    methodName: usage.methodName || "",
    messageName: usage.messageName || "",
    eventName: usage.eventName || "",
    dartIdentifier: usage.dartIdentifier || "",
    file: usage.file || "",
    line: usage.line || 1,
    excerpt: usage.excerpt || ""
  };
  facts.flutter.channelApiUsages.push(item);
  addEvidence(facts, "flutter.channel_api_usage", item.file, item.line, item.excerpt, `检测到 Flutter Dart channel API 调用 ${item.apiKind}`, {
    channelType: item.channelType,
    channelName: item.channelName,
    apiKind: item.apiKind,
    methodName: item.methodName,
    messageName: item.messageName,
    eventName: item.eventName,
    dartIdentifier: item.dartIdentifier
  });
}

function addFlutterOhosImplementation(facts, kind, relative, line, excerpt, details = {}) {
  facts.flutter.ohosImplementations.push({
    kind,
    channelName: details.channelName || "",
    viewType: details.viewType || "",
    file: relative,
    line,
    excerpt
  });
  addEvidence(facts, "flutter.ohos_implementation", relative, line, excerpt, `检测到 Flutter OHOS 实现证据 ${kind}`, {
    kind,
    channelName: details.channelName || "",
    viewType: details.viewType || ""
  });
}

function addFlutterOhosApiHandler(facts, handler) {
  const item = {
    channelType: handler.channelType || "",
    channelName: handler.channelName || "",
    apiKind: handler.apiKind || "",
    methodName: handler.methodName || "",
    handlerSignal: handler.handlerSignal || "",
    file: handler.file || "",
    line: handler.line || 1,
    excerpt: handler.excerpt || ""
  };
  facts.flutter.ohosApiHandlers.push(item);
  addEvidence(facts, "flutter.ohos_api_handler", item.file, item.line, item.excerpt, `检测到 Flutter OHOS channel API 处理证据 ${item.handlerSignal}`, {
    channelType: item.channelType,
    channelName: item.channelName,
    apiKind: item.apiKind,
    methodName: item.methodName,
    handlerSignal: item.handlerSignal
  });
}

function addFlutterPluginRegistrationSignal(facts, signal, relative, line, excerpt) {
  facts.flutter.pluginRegistrationSignals.push({
    signal,
    file: relative,
    line,
    excerpt
  });
  addEvidence(facts, "flutter.plugin_registration_signal", relative, line, excerpt, `检测到 Flutter OHOS 插件注册信号 ${signal}`, {
    signal
  });
}

function addFlutterTargetDeviceEvidence(facts, signal, relative, line, excerpt, details = {}) {
  facts.flutter.targetDeviceEvidence.push({
    signal,
    channelName: details.channelName || "",
    viewType: details.viewType || "",
    file: relative,
    line,
    excerpt
  });
  addEvidence(facts, "flutter.target_device_evidence", relative, line, excerpt, `检测到 Flutter 目标设备复核证据 ${signal}`, {
    signal,
    channelName: details.channelName || "",
    viewType: details.viewType || ""
  });
}

function recordDependencyManifest(facts, type, manager, relative, line, dependencies, expectedLockfiles) {
  const directDependencies = (dependencies || []).filter((item) => item?.name);
  if (directDependencies.length === 0) return;
  const manifest = {
    type,
    manager,
    file: relative,
    line,
    dependencyCount: directDependencies.length,
    dependencies: directDependencies.map((item) => ({
      name: item.name,
      line: item.line || line,
      versionSpec: normalizeVersionSpec(item.versionSpec || "")
    })),
    expectedLockfiles,
    lockfiles: [],
    hasLockfile: false
  };
  facts.dependencyManifests.push(manifest);
  addEvidence(facts, "dependency.manifest", relative, line, path.basename(relative), `检测到依赖清单 ${relative}`, {
    manager,
    manifestType: type,
    dependencyCount: directDependencies.length,
    expectedLockfiles
  });
}

function recordDependencyLockfile(facts, relative, name, content) {
  const manager = lockfileManager(name);
  if (!manager) return;
  const entries = extractLockfileEntries(manager, name, content);
  facts.dependencyLockfiles.push({
    manager,
    file: relative,
    line: 1,
    name,
    entries,
    entryCount: entries.length,
    covers: []
  });
  addEvidence(facts, "dependency.lockfile", relative, 1, name, `检测到依赖锁文件 ${name}`, {
    manager,
    lockfile: name,
    entryCount: entries.length
  });
}

function extractPermissions(facts, relative, content, lines) {
  const parsed = safeJsonLike(content);
  const moduleAbilities = Array.isArray(parsed?.module?.abilities) ? parsed.module.abilities : [];
  const declaredAbilityNames = unique(moduleAbilities.map((ability) => ability?.name).filter(Boolean));
  const permissions = parsed?.module?.requestPermissions;
  if (Array.isArray(permissions)) {
    permissions.forEach((item) => {
      const permissionName = item?.name;
      if (!permissionName) return;
      const line = findLine(lines, permissionName);
      const usedSceneAbilities = stringArray(item.usedScene?.abilities);
      const usedSceneWhen = typeof item.usedScene?.when === "string" ? item.usedScene.when : "";
      const usedSceneWhenValid = !usedSceneWhen || isValidUsedSceneWhen(usedSceneWhen);
      const usedSceneInvalidWhen = usedSceneWhenValid ? "" : usedSceneWhen;
      const unknownAbilities = declaredAbilityNames.length > 0
        ? usedSceneAbilities.filter((ability) => !declaredAbilityNames.includes(ability))
        : [];
      facts.permissions.push(permissionName);
      facts.permissionDetails.push({
        name: permissionName,
        platform: "harmonyos",
        sensitivity: permissionSensitivity(permissionName),
        reason: item.reason || "",
        usedSceneAbilities,
        usedSceneWhen,
        usedSceneWhenValid,
        usedSceneInvalidWhen,
        usedSceneUnknownAbilities: unknownAbilities,
        declaredAbilityNames,
        file: relative,
        line
      });
      addEvidence(facts, "permission.detected", relative, line, permissionName, `检测到权限 ${permissionName}`, {
        permission: permissionName,
        platform: "harmonyos",
        sensitivity: permissionSensitivity(permissionName),
        reason: item.reason || "",
        usedSceneAbilities,
        usedSceneWhen,
        usedSceneWhenValid,
        usedSceneInvalidWhen,
        usedSceneUnknownAbilities: unknownAbilities,
        declaredAbilityNames
      });
      if (item.usedScene) {
        addEvidence(facts, "permission.used_scene", relative, findLine(lines, "usedScene", line), "usedScene", `权限 ${permissionName} 声明 usedScene`, {
          permission: permissionName,
          sensitivity: permissionSensitivity(permissionName),
          usedSceneAbilities,
          usedSceneWhen,
          usedSceneWhenValid,
          usedSceneInvalidWhen,
          usedSceneUnknownAbilities: unknownAbilities,
          declaredAbilityNames
        });
      }
    });
    return;
  }

  lines.forEach((line, index) => {
    const permission = line.match(/ohos\.permission\.[A-Z0-9_]+/);
    if (!permission) return;
    facts.permissions.push(permission[0]);
    facts.permissionDetails.push({
      name: permission[0],
      platform: "harmonyos",
      sensitivity: permissionSensitivity(permission[0]),
      reason: "",
      usedSceneAbilities: [],
      usedSceneWhen: "",
      usedSceneWhenValid: true,
      usedSceneInvalidWhen: "",
      usedSceneUnknownAbilities: [],
      declaredAbilityNames,
      file: relative,
      line: index + 1
    });
    addEvidence(facts, "permission.detected", relative, index + 1, line.trim(), `检测到权限 ${permission[0]}`, {
      permission: permission[0],
      platform: "harmonyos",
      sensitivity: permissionSensitivity(permission[0])
    });
  });
}

function recordProfilePages(facts, relative, content, lines) {
  const parsed = safeJsonLike(content);
  const sources = Array.isArray(parsed?.src) ? parsed.src : [];
  const moduleRoot = moduleRootForResource(relative);
  sources
    .filter((item) => typeof item === "string" && item.trim())
    .forEach((page) => {
      const expectedPath = normalizeProfilePagePath(moduleRoot, page);
      const line = findLine(lines, page);
      facts.profilePages.push({
        file: relative,
        line,
        moduleRoot,
        page,
        expectedPath
      });
      addEvidence(facts, "profile.page", relative, line, page, `检测到页面 profile 路径 ${page}`, {
        moduleRoot,
        page,
        expectedPath
      });
    });
}

function scanKeywords(facts, relative, lines) {
  lines.forEach((line, index) => {
    const text = line.toLowerCase();
    const checks = [
      ["WebView", "capability.webview", /webview|web-view|webview_flutter|react-native-webview/i],
      ["IAP/订阅", "capability.iap", /iap|inapppurchase|in[-_]?app|subscription|purchase/i],
      ["支付", "capability.payment", /payment|pay|alipay|wechatpay|wxpay/i],
      ["账号登录", "capability.account_auth", isAccountAuthCapabilityText],
      ["推送", "capability.push", /push|notification|jpush|messaging/i],
      ["地图定位", "capability.location", /location|geolocation|geolocator|amap|map/i],
      ["文件访问", "capability.file", /filepicker|filesystem|fs\.|file_access|upload|download/i],
      ["相册/相机", "capability.media", /camera|imagepicker|image_picker|photo|album/i],
      ["后台任务", "capability.background", /background|workmanager|serviceextensionability/i],
      ["蓝牙/NFC", "capability.device", /bluetooth|\bble\b|\bnfc\b/i]
    ];
    checks.forEach(([capability, id, matcher]) => {
      const matched = typeof matcher === "function" ? matcher(line) : matcher.test(text);
      if (!matched) return;
      facts.capabilities.push(capability);
      addEvidence(facts, id, relative, index + 1, line.trim().slice(0, 160), `检测到能力 ${capability}`);
    });
  });
}

function isAccountAuthCapabilityText(value, options = {}) {
  const lower = String(value || "").toLowerCase();
  if (/oauth|openid|oidc|credential|accountkit|firebase[-_]?auth|firebaseauth|play-services-auth|googleid|hwid|huaweiid|auth0|okta|\bsso\b/.test(lower)) return true;
  if (/sign[-_ ]+in/.test(lower) || /signin(?!g)/.test(lower)) return true;
  if (/(^|[^a-z0-9])login(?=$|[^a-z0-9])/.test(lower) || /login(?:callback|result|request|response|manager|provider|activity|view|button)/.test(lower)) return true;
  if (options.allowGenericAccount && /(^|[^a-z0-9])account(?=$|[^a-z0-9])/.test(lower)) return true;
  if (options.allowGenericAuth && /(^|[^a-z0-9])auth(?=$|[^a-z0-9])/.test(lower)) return true;
  return false;
}

function scanSdkRuntimeUsage(facts, relative, lines) {
  const normalized = normalizeRelative(relative).toLowerCase();
  const ext = path.extname(normalized);
  if (![".java", ".kt", ".kts", ".xml"].includes(ext)) return;
  lines.forEach((line, index) => {
    const text = String(line || "");
    if (/^\s*import\s+/.test(text)) return;
    sdkRuntimeSourceSignals(text).forEach((signal) => {
      addSdkRuntimeSignal(facts, {
        ...signal,
        file: relative,
        line: index + 1,
        excerpt: text.trim().slice(0, 180)
      });
    });
  });
}

function sdkRuntimeSourceSignals(text) {
  const line = String(text || "");
  const checks = [
    {
      kind: "analytics",
      signal: "analytics_runtime",
      api: "FirebaseAnalytics",
      patternId: "firebase_analytics_runtime",
      pattern: /\bFirebaseAnalytics\b|\bcom\.google\.firebase\.analytics\b/i,
      topics: ["analytics", "third_party_sdk"]
    },
    {
      kind: "analytics",
      signal: "analytics_event",
      api: "logEvent",
      patternId: "firebase_analytics_log_event",
      pattern: /\blogEvent\s*\(/i,
      topics: ["analytics", "event_tracking"]
    },
    {
      kind: "analytics",
      signal: "analytics_user_property",
      api: "setUserProperty",
      patternId: "firebase_analytics_user_property",
      pattern: /\bsetUserProperty\s*\(/i,
      topics: ["analytics", "personal_information"]
    },
    {
      kind: "analytics",
      signal: "analytics_user_id",
      api: "FirebaseAnalytics.setUserId",
      patternId: "firebase_analytics_user_id",
      pattern: /\b(?:analytics|firebaseAnalytics|FirebaseAnalytics)\w*\.setUserId\s*\(/i,
      topics: ["analytics", "personal_information", "device_identifier"]
    },
    {
      kind: "analytics",
      signal: "analytics_collection_toggle",
      api: "setAnalyticsCollectionEnabled",
      patternId: "firebase_analytics_collection_toggle",
      pattern: /\bsetAnalyticsCollectionEnabled\s*\(/i,
      topics: ["analytics", "user_control"]
    },
    {
      kind: "analytics",
      signal: "analytics_consent_control",
      api: "FirebaseAnalytics.setConsent",
      patternId: "firebase_analytics_consent_control",
      pattern: /\bsetConsent\s*\(/i,
      topics: ["analytics", "user_control", "privacy_consent"]
    },
    {
      kind: "analytics",
      signal: "analytics_default_parameters",
      api: "setDefaultEventParameters",
      patternId: "firebase_analytics_default_parameters",
      pattern: /\bsetDefaultEventParameters\s*\(/i,
      topics: ["analytics", "event_tracking"]
    },
    {
      kind: "crash_reporting",
      signal: "crash_runtime",
      api: "FirebaseCrashlytics",
      patternId: "firebase_crashlytics_runtime",
      pattern: /\bFirebaseCrashlytics\b|\bcom\.google\.firebase\.crashlytics\b/i,
      topics: ["crash_reporting", "diagnostics", "third_party_sdk"]
    },
    {
      kind: "crash_reporting",
      signal: "crash_exception_recording",
      api: "recordException",
      patternId: "firebase_crashlytics_record_exception",
      pattern: /\brecordException\s*\(/i,
      topics: ["crash_reporting", "diagnostics"]
    },
    {
      kind: "crash_reporting",
      signal: "crash_custom_key",
      api: "setCustomKey",
      patternId: "firebase_crashlytics_custom_key",
      pattern: /\bsetCustomKey\s*\(/i,
      topics: ["crash_reporting", "personal_information", "diagnostics"]
    },
    {
      kind: "crash_reporting",
      signal: "crash_log",
      api: "FirebaseCrashlytics.log",
      patternId: "firebase_crashlytics_log",
      pattern: /\b(?:crashlytics|FirebaseCrashlytics)\w*\.log\s*\(/i,
      topics: ["crash_reporting", "diagnostics"]
    },
    {
      kind: "crash_reporting",
      signal: "crash_user_id",
      api: "FirebaseCrashlytics.setUserId",
      patternId: "firebase_crashlytics_user_id",
      pattern: /\b(?:crashlytics|FirebaseCrashlytics)\w*\.setUserId\s*\(/i,
      topics: ["crash_reporting", "personal_information"]
    },
    {
      kind: "crash_reporting",
      signal: "crash_collection_toggle",
      api: "setCrashlyticsCollectionEnabled",
      patternId: "firebase_crashlytics_collection_toggle",
      pattern: /\bsetCrashlyticsCollectionEnabled\s*\(/i,
      topics: ["crash_reporting", "user_control"]
    },
    {
      kind: "crash_reporting",
      signal: "crash_unsent_report_control",
      api: "Crashlytics unsent reports",
      patternId: "firebase_crashlytics_unsent_report_control",
      pattern: /\b(?:checkForUnsentReports|sendUnsentReports|deleteUnsentReports)\s*\(/i,
      topics: ["crash_reporting", "user_control", "diagnostics"]
    },
    {
      kind: "ads",
      signal: "ads_runtime",
      api: "MobileAds",
      patternId: "google_mobile_ads_runtime",
      pattern: /\bMobileAds\b|\bcom\.google\.android\.gms\.ads\b/i,
      topics: ["ads", "third_party_sdk"]
    },
    {
      kind: "ads",
      signal: "ads_initialization",
      api: "MobileAds.initialize",
      patternId: "google_mobile_ads_initialize",
      pattern: /\bMobileAds\.initialize\s*\(/i,
      topics: ["ads", "sdk_runtime"]
    },
    {
      kind: "ads",
      signal: "ads_request",
      api: "AdRequest",
      patternId: "google_mobile_ads_request",
      pattern: /\bAdRequest\b|\bnew\s+AdRequest\.Builder\s*\(/i,
      topics: ["ads", "advertising_id"]
    },
    {
      kind: "ads",
      signal: "ads_view",
      api: "AdView",
      patternId: "google_mobile_ads_view",
      pattern: /\bAdView\b|<\s*com\.google\.android\.gms\.ads\.AdView\b/i,
      topics: ["ads", "ui"]
    },
    {
      kind: "ads",
      signal: "ads_load",
      api: "loadAd",
      patternId: "google_mobile_ads_load",
      pattern: /\bloadAd\s*\(|\b(?:InterstitialAd|RewardedAd|AppOpenAd)\.load\s*\(/i,
      topics: ["ads", "sdk_runtime"]
    },
    {
      kind: "ads",
      signal: "ads_request_configuration",
      api: "MobileAds.setRequestConfiguration",
      patternId: "google_mobile_ads_request_configuration",
      pattern: /\b(?:MobileAds\.)?setRequestConfiguration\s*\(/i,
      topics: ["ads", "user_control", "advertising_id"]
    },
    {
      kind: "ads",
      signal: "ads_privacy_control",
      api: "RequestConfiguration privacy controls",
      patternId: "google_mobile_ads_privacy_control",
      pattern: /\bsetTagForChildDirectedTreatment\s*\(|\bsetTagForUnderAgeOfConsent\s*\(|\bsetPublisherPrivacyPersonalizationState\s*\(/i,
      topics: ["ads", "user_control", "privacy_consent", "advertising_id"]
    }
  ];
  return checks
    .filter((check) => check.pattern.test(line))
    .map((check) => ({
      kind: check.kind,
      signal: check.signal,
      api: check.api,
      matrixId: sdkRuntimeMatrixId(check.kind),
      vendor: sdkRuntimeVendor(check.kind),
      riskKind: sdkRuntimeRiskKind(check.kind),
      sourcePattern: check.patternId,
      topics: check.topics
    }));
}

function addSdkRuntimeSignal(facts, signal) {
  const normalized = {
    kind: signal.kind || "general",
    signal: signal.signal || "",
    api: signal.api || "",
    matrixId: signal.matrixId || sdkRuntimeMatrixId(signal.kind),
    vendor: signal.vendor || sdkRuntimeVendor(signal.kind),
    riskKind: signal.riskKind || sdkRuntimeRiskKind(signal.kind),
    sourcePattern: signal.sourcePattern || signal.signal || "",
    topics: signal.topics || topicsForDependencyKind(signal.kind),
    file: signal.file,
    line: signal.line || 1,
    excerpt: signal.excerpt || signal.api || signal.signal,
    action: sdkRuntimeSignalAction(signal.kind, signal.signal)
  };
  facts.sdkRuntimeSignals.push(normalized);
  if (normalized.kind === "analytics") facts.capabilities.push("统计/埋点");
  if (normalized.kind === "crash_reporting") facts.capabilities.push("崩溃诊断");
  if (normalized.kind === "ads") facts.capabilities.push("广告变现");
  addEvidence(facts, "android.sdk_runtime.signal", normalized.file, normalized.line, normalized.excerpt, `检测到 Android SDK 运行时信号 ${normalized.api || normalized.signal}`, {
    kind: normalized.kind,
    signal: normalized.signal,
    api: normalized.api,
    matrixId: normalized.matrixId,
    vendor: normalized.vendor,
    riskKind: normalized.riskKind,
    sourcePattern: normalized.sourcePattern,
    topics: normalized.topics,
    action: normalized.action
  });
}

function sdkRuntimeMatrixId(kind) {
  if (kind === "analytics") return "firebase-analytics";
  if (kind === "crash_reporting") return "firebase-crashlytics";
  if (kind === "ads") return "google-mobile-ads";
  return "";
}

function sdkRuntimeVendor(kind) {
  if (kind === "analytics") return "Google Firebase";
  if (kind === "crash_reporting") return "Google Firebase";
  if (kind === "ads") return "Google AdMob";
  return "";
}

function sdkRuntimeRiskKind(kind) {
  if (kind === "analytics") return "analytics_event_tracking";
  if (kind === "crash_reporting") return "crash_diagnostics";
  if (kind === "ads") return "ads_monetization_attribution";
  return "sdk_runtime";
}

function sdkRuntimeSignalAction(kind, signal) {
  if (kind === "analytics") {
    if (signal === "analytics_event") return "核对事件名、参数 schema、触发时机、采样策略和鸿蒙侧统计替代方案";
    if (signal === "analytics_user_property" || signal === "analytics_user_id") return "核对用户属性/标识是否最小化、可关闭、已披露，并确认迁移后标识策略";
    if (signal === "analytics_collection_toggle") return "核对用户关闭统计、初始化时机和无埋点降级路径";
    if (signal === "analytics_consent_control") return "核对统计 SDK 同意态、默认采集策略、撤回后的事件处理和本地复核记录";
    return "核对统计 SDK 初始化、事件清单、隐私披露和鸿蒙侧替代方案";
  }
  if (kind === "crash_reporting") {
    if (signal === "crash_exception_recording") return "核对异常采集范围、脱敏策略、离线缓存和鸿蒙侧崩溃诊断替代方案";
    if (signal === "crash_custom_key" || signal === "crash_user_id") return "核对自定义 key/用户标识是否脱敏、最小化并写入披露材料";
    if (signal === "crash_collection_toggle") return "核对关闭上传、未发送报告处理和发布后告警交接";
    if (signal === "crash_unsent_report_control") return "核对未发送崩溃报告的用户控制、发送/删除路径和发布后告警交接";
    return "核对崩溃诊断 SDK 初始化、日志、标识、脱敏和鸿蒙侧替代方案";
  }
  if (kind === "ads") {
    if (signal === "ads_initialization") return "核对广告 SDK 初始化时机、同意态、无广告降级和鸿蒙侧广告替代方案";
    if (signal === "ads_request" || signal === "ads_load") return "核对广告请求、广告位、频控、广告标识和测试广告位验收";
    if (signal === "ads_request_configuration") return "核对广告请求配置是否已应用到 SDK 会话、个性化广告、内容分级、儿童定向、同意态和披露材料";
    if (signal === "ads_privacy_control") return "核对广告同意态、儿童/未成年定向、个性化广告控制和无广告降级路径";
    return "核对广告 SDK、广告位、广告标识、收益结算和目标真机验收";
  }
  return "核对 SDK 运行时用途、数据主题、替代方案和本地验收证据";
}

function scanAndroidShareIntentUsage(facts, relative, lines) {
  const normalized = normalizeRelative(relative).toLowerCase();
  const ext = path.extname(normalized);
  if (![".java", ".kt", ".kts", ".ts", ".tsx", ".js", ".jsx"].includes(ext)) return;
  lines.forEach((line, index) => {
    const text = String(line || "");
    const signal = androidShareSourceSignal(text);
    if (!signal) return;
    addAndroidShareIntent(facts, {
      kind: "source_share_call",
      componentType: "",
      componentName: "",
      action: signal.action,
      actions: signal.action ? [signal.action] : [],
      categories: [],
      mimeType: extractMimeTypeFromLine(text),
      sourcePattern: signal.pattern,
      usesFileProvider: /FileProvider\.getUriForFile|getUriForFile/i.test(text),
      grantsReadPermission: /FLAG_GRANT_READ_URI_PERMISSION|grantUriPermission/i.test(text),
      file: relative,
      line: index + 1,
      excerpt: text.trim().slice(0, 160),
      migrationRisk: signal.risk,
      migrationAction: androidShareIntentAction(signal.risk)
    });
  });
}

function androidShareSourceSignal(text) {
  if (/ACTION_SEND_MULTIPLE|android\.intent\.action\.SEND_MULTIPLE/.test(text)) {
    return { action: "android.intent.action.SEND_MULTIPLE", pattern: "action_send_multiple", risk: "multiple_item_share" };
  }
  if (/ACTION_SEND|android\.intent\.action\.SEND/.test(text)) {
    return { action: "android.intent.action.SEND", pattern: "action_send", risk: "outbound_share" };
  }
  if (/Intent\.createChooser|ShareCompat|ChooserTarget/i.test(text)) {
    return { action: "", pattern: "sharesheet_chooser", risk: "sharesheet_flow" };
  }
  if (/EXTRA_STREAM|FileProvider\.getUriForFile|getUriForFile/i.test(text)) {
    return { action: "", pattern: "file_stream_share", risk: "file_uri_share" };
  }
  if (extractMimeTypeFromLine(text)) {
    return { action: "", pattern: "mime_type", risk: "file_uri_share" };
  }
  if (/FLAG_GRANT_READ_URI_PERMISSION|grantUriPermission/i.test(text)) {
    return { action: "", pattern: "uri_read_grant", risk: "uri_permission_grant" };
  }
  return null;
}

function scanAndroidShareIntentValidationUsage(facts, relative, lines) {
  const normalized = normalizeRelative(relative).toLowerCase();
  const ext = path.extname(normalized);
  if (![".java", ".kt", ".kts"].includes(ext)) return;
  lines.forEach((line, index) => {
    const text = String(line || "");
    const signals = shareIntentValidationSourceSignals(text);
    signals.forEach((signal) => {
      addShareIntentValidationSignal(facts, {
        signal: signal.signal,
        api: signal.api,
        file: relative,
        line: index + 1,
        excerpt: text.trim().slice(0, 180),
        topics: signal.topics || ["share"],
        action: shareIntentValidationSignalAction(signal.signal)
      });
    });
  });
}

function shareIntentValidationSourceSignals(text) {
  const line = String(text || "");
  const checks = [
    {
      signal: "share_no_target_fallback",
      api: "share target availability fallback",
      pattern: /\b(resolveActivity|queryIntentActivities)\s*\(|\bActivityNotFoundException\b|\b(handleNoShareTarget|showNoShareTarget|shareTargetUnavailable|chooserUnavailable)\s*\(/i,
      topics: ["share", "fallback", "receiver"]
    },
    {
      signal: "share_result_cancel_handling",
      api: "share result/cancel handling",
      pattern: /\bActivityResultContracts\.StartActivityForResult\b|\bregisterForActivityResult\s*\([^)]*StartActivityForResult|\bonActivityResult\s*\(|\b(Activity\.)?RESULT_CANCELED\b|\bIntentSender\b|\bShareResultReceiver\b|\b(handleShareCancel|recordShareResult)\s*\(/i,
      topics: ["share", "result", "cancel"]
    },
    {
      signal: "inbound_share_payload_handling",
      api: "inbound share payload handling",
      pattern: /\bgetIntent\s*\(\s*\)\.(getAction|getType|hasExtra)\s*\(|\bget(Parcelable|String)Extra\s*\(\s*Intent\.EXTRA_(TEXT|STREAM|SUBJECT)\b|\bgetParcelableArrayListExtra\s*\(\s*Intent\.EXTRA_STREAM\b|\bgetClipData\s*\(\s*\)|\bIntent\.ACTION_SEND(_MULTIPLE)?\b/i,
      topics: ["share", "inbound", "payload"]
    },
    {
      signal: "uri_grant_lifecycle",
      api: "URI grant lifecycle",
      pattern: /\bIntent\.FLAG_GRANT_READ_URI_PERMISSION\b|\bgrantUriPermission\s*\(|\brevokeUriPermission\s*\(|\bClipData\.newUri\s*\(|\bFileProvider\.getUriForFile\s*\(/i,
      topics: ["share", "file", "uri_grant"]
    },
    {
      signal: "mime_size_validation",
      api: "share MIME and size validation",
      pattern: /\bsetType\s*\(\s*["'][^"']+\/[^"']+["']\s*\)|\bMimeTypeMap\b|\bOpenableColumns\.(SIZE|DISPLAY_NAME)\b|\bgetType\s*\(\s*\w*uri\w*\s*\)|\b(validateShare(?:Mime|Type|Size)|allowedShareMimeTypes?|maxShare(?:Bytes|Size)|shareMimeWhitelist)\b/i,
      topics: ["share", "validation", "file"]
    },
    {
      signal: "multi_attachment_handling",
      api: "multiple attachment handling",
      pattern: /\bIntent\.ACTION_SEND_MULTIPLE\b|\bputParcelableArrayListExtra\s*\(\s*Intent\.EXTRA_STREAM\b|\bArrayList\s*<\s*Uri\s*>|\bClipData\.(newUri|addItem)\b|\bshareMultipleAttachments?\s*\(/i,
      topics: ["share", "multiple", "file"]
    },
    {
      signal: "share_target_matrix_evidence",
      api: "target-device share matrix",
      pattern: /\b(targetShare(?:Device)?Matrix|shareIntentMatrix|shareTargetAcceptanceMatrix|shareDeviceMatrix|shareCompatibilityMatrix|recordShareMatrixResult|shareNoTargetMatrix)\b/i,
      topics: ["share", "device_testing", "matrix"]
    }
  ];
  return checks
    .filter((check) => check.pattern.test(line))
    .map((check) => ({
      signal: check.signal,
      api: check.api,
      topics: check.topics
    }));
}

function addShareIntentValidationSignal(facts, item) {
  facts.shareIntentValidationSignals.push(item);
  addEvidence(facts, "android.share_intent_validation_signal", item.file, item.line, item.excerpt || item.api || item.signal, `检测到分享/系统 Intent 闭环信号 ${item.signal}`, {
    signal: item.signal,
    api: item.api,
    topics: item.topics || [],
    action: item.action || shareIntentValidationSignalAction(item.signal)
  });
}

function shareIntentValidationSignalAction(signal) {
  const actions = {
    share_no_target_fallback: "核对无可用接收端、目标应用不可用和 chooser 失败时的用户可见降级",
    share_result_cancel_handling: "核对分享完成、取消、失败回调和统计/业务状态恢复路径",
    inbound_share_payload_handling: "核对 ACTION_SEND/ACTION_SEND_MULTIPLE 接收入口的 text/stream/ClipData 解析和空值处理",
    uri_grant_lifecycle: "核对 FileProvider URI、临时读授权、ClipData、多附件授权和失败后撤销路径",
    mime_size_validation: "核对 MIME、文件大小、文件名、扩展名和接收端兼容边界",
    multi_attachment_handling: "核对多附件顺序、大小、MIME 混合、授权范围和接收端失败恢复",
    share_target_matrix_evidence: "核对目标机型、文本/链接/单附件/多附件、无接收端、取消和接收端失败矩阵记录"
  };
  return actions[signal] || "核对分享/系统 Intent 闭环和目标真机验收证据";
}

function analyzeShareIntentValidationIssues(facts) {
  const shareSignals = facts.androidShareIntents || [];
  if (shareSignals.length === 0) return [];
  const signals = facts.shareIntentValidationSignals || [];
  const presentSignals = unique(signals.map((item) => item.signal).filter(Boolean));
  const requiredSignals = [
    "share_no_target_fallback",
    "share_result_cancel_handling",
    "inbound_share_payload_handling",
    "uri_grant_lifecycle",
    "mime_size_validation",
    "multi_attachment_handling",
    "share_target_matrix_evidence"
  ];
  if (hasShareIntentClosureEvidence(presentSignals)) return [];
  const target = shareIntentValidationTarget(shareSignals);
  const issue = {
    type: "missing_share_intent_closure_evidence",
    requiredSignals,
    requiredPattern: "one dispatch/receiver closure signal plus one data/URI governance signal plus target-device share matrix evidence",
    presentSignals,
    signals: signals.map(shareIntentValidationSignalSummary),
    triggeringSignals: shareSignals.map(shareIntentTriggerSummary),
    evidence: {
      file: target.file,
      line: target.line || 1,
      excerpt: target.excerpt || target.action || target.sourcePattern || "android share intent"
    },
    action: "补充或指向无接收端降级、分享取消/失败回调、分享接收 payload 解析、URI 授权生命周期、MIME/大小校验、多附件处理和目标真机分享矩阵证据"
  };
  addEvidence(facts, "android.share_intent_validation_missing", issue.evidence.file, issue.evidence.line, issue.evidence.excerpt, "Android 分享/系统 Intent 缺少本地闭环证据", {
    type: issue.type,
    requiredSignals: issue.requiredSignals,
    requiredPattern: issue.requiredPattern,
    presentSignals: issue.presentSignals,
    signals: issue.signals,
    triggeringSignals: issue.triggeringSignals,
    action: issue.action
  });
  return [issue];
}

function hasShareIntentClosureEvidence(presentSignals) {
  const set = new Set(presentSignals || []);
  const hasDispatchOrReceiver = [
    "share_no_target_fallback",
    "share_result_cancel_handling",
    "inbound_share_payload_handling"
  ].some((signal) => set.has(signal));
  const hasDataGovernance = [
    "uri_grant_lifecycle",
    "mime_size_validation",
    "multi_attachment_handling"
  ].some((signal) => set.has(signal));
  return hasDispatchOrReceiver && hasDataGovernance && set.has("share_target_matrix_evidence");
}

function shareIntentValidationTarget(shareSignals) {
  return (shareSignals || []).slice().sort((a, b) => {
    const rankA = shareIntentValidationPriority(a);
    const rankB = shareIntentValidationPriority(b);
    if (rankA !== rankB) return rankA - rankB;
    return (a.line || 0) - (b.line || 0);
  })[0] || {};
}

function shareIntentValidationPriority(item) {
  if (item?.kind === "manifest_share_target") return 1;
  if (item?.sourcePattern === "file_stream_share") return 2;
  if (item?.action === "android.intent.action.SEND_MULTIPLE") return 3;
  if (item?.sourcePattern === "uri_read_grant") return 4;
  if (item?.sourcePattern === "sharesheet_chooser") return 5;
  if (item?.sourcePattern === "mime_type") return 6;
  return 9;
}

function shareIntentValidationSignalSummary(item) {
  return {
    signal: item.signal || "",
    api: item.api || "",
    topics: item.topics || [],
    file: item.file || "",
    line: item.line || 1,
    excerpt: item.excerpt || "",
    action: item.action || shareIntentValidationSignalAction(item.signal)
  };
}

function shareIntentTriggerSummary(item) {
  return {
    kind: item.kind || "",
    componentType: item.componentType || "",
    componentName: item.componentName || "",
    action: item.action || "",
    mimeType: item.mimeType || "",
    sourcePattern: item.sourcePattern || "",
    usesFileProvider: Boolean(item.usesFileProvider),
    grantsReadPermission: Boolean(item.grantsReadPermission),
    migrationRisk: item.migrationRisk || "",
    file: item.file || "",
    line: item.line || 1,
    excerpt: item.excerpt || ""
  };
}

function scanAndroidWebViewUsage(facts, relative, lines) {
  const normalized = normalizeRelative(relative).toLowerCase();
  const ext = path.extname(normalized);
  if (![".java", ".kt", ".kts", ".xml"].includes(ext)) return;
  lines.forEach((line, index) => {
    const text = String(line || "");
    const signals = androidWebViewSourceSignals(text);
    signals.forEach((signal) => {
      addAndroidWebViewSignal(facts, {
        signal: signal.signal,
        api: signal.api,
        sourcePattern: signal.pattern,
        file: relative,
        line: index + 1,
        excerpt: text.trim().slice(0, 180),
        topics: signal.topics || []
      });
    });
  });
}

function androidWebViewSourceSignals(text) {
  const signals = [];
  const line = String(text || "");
  const checks = [
    {
      signal: "webview_instance",
      api: "android.webkit.WebView",
      pattern: /\bandroid\.webkit\.WebView\b|\bimport\s+android\.webkit\.WebView\b|<\s*WebView\b|\bWebView\s*[<(]|\bWebView\s+\w+/,
      topics: ["webview"]
    },
    {
      signal: "javascript_enabled",
      api: "setJavaScriptEnabled",
      pattern: /\bsetJavaScriptEnabled\s*\(\s*true\s*\)|\bjavaScriptEnabled\s*=\s*true\b/i,
      topics: ["webview", "jsbridge"]
    },
    {
      signal: "js_bridge",
      api: "addJavascriptInterface",
      pattern: /\baddJavascriptInterface\s*\(/,
      topics: ["webview", "jsbridge", "security"]
    },
    {
      signal: "evaluate_javascript",
      api: "evaluateJavascript",
      pattern: /\bevaluateJavascript\s*\(/,
      topics: ["webview", "jsbridge"]
    },
    {
      signal: "url_loading",
      api: "loadUrl",
      pattern: /\bloadUrl\s*\(/,
      topics: ["webview", "navigation"]
    },
    {
      signal: "webview_client",
      api: "WebViewClient",
      pattern: /\bsetWebViewClient\s*\(|\bWebViewClient\b|\bshouldOverrideUrlLoading\s*\(/,
      topics: ["webview", "navigation"]
    },
    {
      signal: "webchrome_client",
      api: "WebChromeClient",
      pattern: /\bsetWebChromeClient\s*\(|\bWebChromeClient\b/,
      topics: ["webview", "file_upload"]
    },
    {
      signal: "file_chooser",
      api: "onShowFileChooser",
      pattern: /\bonShowFileChooser\s*\(|\bFileChooserParams\b|\bValueCallback\s*<\s*Uri\[\]\s*>/,
      topics: ["webview", "file_upload", "file"]
    },
    {
      signal: "download_listener",
      api: "setDownloadListener",
      pattern: /\bsetDownloadListener\s*\(|\bDownloadListener\b/,
      topics: ["webview", "download", "file"]
    },
    {
      signal: "dom_storage",
      api: "setDomStorageEnabled",
      pattern: /\bsetDomStorageEnabled\s*\(\s*true\s*\)|\bdomStorageEnabled\s*=\s*true\b/i,
      topics: ["webview", "storage", "account"]
    },
    {
      signal: "mixed_content",
      api: "setMixedContentMode",
      pattern: /\bsetMixedContentMode\s*\(|\bmixedContentMode\s*=/i,
      topics: ["webview", "security"]
    },
    {
      signal: "third_party_cookies",
      api: "setAcceptThirdPartyCookies",
      pattern: /\bsetAcceptThirdPartyCookies\s*\(/,
      topics: ["webview", "cookie", "account"]
    },
    {
      signal: "file_access",
      api: "setAllowFileAccess",
      pattern: /\bsetAllowFileAccess\s*\(\s*true\s*\)|\bsetAllowUniversalAccessFromFileURLs\s*\(\s*true\s*\)|\ballowFileAccess\s*=\s*true\b/i,
      topics: ["webview", "file", "security"]
    }
  ];
  checks.forEach((check) => {
    if (!check.pattern.test(line)) return;
    signals.push({
      signal: check.signal,
      api: check.api,
      pattern: check.signal,
      topics: check.topics
    });
  });
  return signals;
}

function scanAndroidDeepLinkValidationUsage(facts, relative, lines) {
  const normalized = normalizeRelative(relative).toLowerCase();
  const ext = path.extname(normalized);
  if (![".java", ".kt", ".kts"].includes(ext)) return;
  lines.forEach((line, index) => {
    const text = String(line || "");
    const signals = androidDeepLinkValidationSourceSignals(text);
    signals.forEach((signal) => {
      addDeepLinkValidationSignal(facts, {
        signal: signal.signal,
        api: signal.api,
        file: relative,
        line: index + 1,
        excerpt: text.trim().slice(0, 180),
        topics: signal.topics || ["deep_link"],
        action: deepLinkValidationSignalAction(signal.signal)
      });
    });
  });
}

function androidDeepLinkValidationSourceSignals(text) {
  const line = String(text || "");
  const checks = [
    {
      signal: "intent_uri_handler",
      api: "Intent URI handler",
      pattern: /\bonNewIntent\s*\(|\bgetIntent\s*\(\s*\)\.getData\s*\(|\bintent\.getData\s*\(\s*\)|\bsetIntent\s*\(|\bIntent\.ACTION_VIEW\b|\bhandleDeepLink(?:Intent|Uri|Callback)?\b/i,
      topics: ["deep_link", "intent", "callback"]
    },
    {
      signal: "uri_parameter_parsing",
      api: "URI parameter parsing",
      pattern: /\bgetQueryParameter(?:Names)?\s*\(|\bgetPathSegments\s*\(|\bgetScheme\s*\(|\bgetHost\s*\(|\bgetPath\s*\(|\bUri\.parse\s*\(/i,
      topics: ["deep_link", "uri", "parameters"]
    },
    {
      signal: "route_dispatch",
      api: "deep link route dispatch",
      pattern: /\brouteDeepLink\w*\b|\bdispatchDeepLink\w*\b|\bhandleDeepLinkRoute\w*\b|\bopenDeepLinkDestination\w*\b|\bnavigateTo\s*\(|\bnavController\.navigate\s*\(|\bNavController\.navigate\s*\(/i,
      topics: ["deep_link", "routing"]
    },
    {
      signal: "host_scheme_allowlist",
      api: "deep link host/scheme allowlist",
      pattern: /\ballowedDeepLink(?:Host|Hosts|Scheme|Schemes|Route|Routes|Origin|Origins|Url|Urls)?\b|\btrustedDeepLink(?:Host|Hosts|Scheme|Schemes|Route|Routes|Origin|Origins|Url|Urls)?\b|\bdeepLink(?:Host|Scheme)Allowlist\b|\bhostAllowlist\b|\bschemeAllowlist\b|\bisAllowedDeepLink\w*\b|\bisTrustedDeepLink\w*\b/i,
      topics: ["deep_link", "allowlist", "security"]
    },
    {
      signal: "oauth_callback_handling",
      api: "OAuth callback handling",
      pattern: /\bhandleOAuthCallback\w*\b|\bverifyOAuthState\w*\b|\bauthorizationCode\b|\bauthCode\b|\bserverAuthCode\b|\bnonce\b|\bgetQueryParameter\s*\(\s*["'](?:code|state|nonce)["']\s*\)/i,
      topics: ["deep_link", "oauth", "account"]
    },
    {
      signal: "payment_callback_handling",
      api: "payment callback handling",
      pattern: /\bpay(?:ment)?Callback\w*\b|\bverifyPaymentCallback\w*\b|\bpaymentResult\b|\borderId\b|\btradeNo\b|\btransactionId\b|\bpurchaseResult\b|\bgetQueryParameter\s*\(\s*["'](?:orderId|tradeNo|paymentResult|transactionId|out_trade_no)["']\s*\)/i,
      topics: ["deep_link", "payment", "callback"]
    },
    {
      signal: "fallback_error_handling",
      api: "deep link fallback/error handling",
      pattern: /\binvalidDeepLink\b|\bunsupportedLink\b|\bfallbackRoute\b|\bshowInvalidDeepLink\b|\bshowUnsupportedLink\b|\bhandleInvalidDeepLink\b|\bintent\s*==\s*null\b|\bgetData\s*\(\s*\)\s*==\s*null\b|\bdata\s*==\s*null\b/i,
      topics: ["deep_link", "fallback", "error_recovery"]
    },
    {
      signal: "app_link_verification_evidence",
      api: "App Links domain verification evidence",
      pattern: /\bassetlinks\.json\b|\bautoVerify\b|\bdomain verification\b|\bverifyAppLinks\b|\bDigital Asset Links\b/i,
      topics: ["deep_link", "app_links", "domain_verification"]
    }
  ];
  return checks
    .filter((check) => check.pattern.test(line))
    .map((check) => ({
      signal: check.signal,
      api: check.api,
      topics: check.topics
    }));
}

function addDeepLinkValidationSignal(facts, item) {
  facts.deepLinkValidationSignals.push(item);
  addEvidence(facts, "android.deep_link_validation_signal", item.file, item.line, item.excerpt || item.api || item.signal, `检测到深链/App Links 回调闭环信号 ${item.signal}`, {
    signal: item.signal,
    api: item.api,
    topics: item.topics || [],
    action: item.action || deepLinkValidationSignalAction(item.signal)
  });
}

function deepLinkValidationSignalAction(signal) {
  const actions = {
    intent_uri_handler: "核对 Intent URI 接收、冷启动/热启动 onNewIntent 和 data 为空的处理路径",
    uri_parameter_parsing: "核对 scheme、host、path、query 参数白名单和异常参数处理",
    route_dispatch: "核对深链到页面/Ability/业务路由的映射、幂等和重复触发行为",
    host_scheme_allowlist: "核对 scheme/host/path allowlist、渠道来源和未知链接拒绝策略",
    oauth_callback_handling: "核对 OAuth code/state/nonce 校验、会话绑定和取消/弱网回退",
    payment_callback_handling: "核对支付订单号、交易号、结果同步、服务端复核和重复回调幂等",
    fallback_error_handling: "核对无效链接、空 data、未知路由和用户可见降级路径",
    app_link_verification_evidence: "核对 App Links 域名验证资产、发布环境域名和目标真机验证记录"
  };
  return actions[signal] || "核对深链/App Links 回调闭环和目标真机验收证据";
}

function analyzeDeepLinkValidationIssues(facts) {
  const deepLinks = facts.androidDeepLinks || [];
  if (deepLinks.length === 0) return [];
  const signals = facts.deepLinkValidationSignals || [];
  const presentSignals = unique(signals.map((item) => item.signal).filter(Boolean));
  const requiredSignals = [
    "intent_uri_handler",
    "uri_parameter_parsing",
    "route_dispatch",
    "host_scheme_allowlist",
    "oauth_callback_handling",
    "payment_callback_handling",
    "fallback_error_handling",
    "app_link_verification_evidence"
  ];
  if (hasDeepLinkClosureEvidence(presentSignals)) return [];
  const target = deepLinkValidationTarget(deepLinks);
  const issue = {
    type: "missing_deep_link_closure_evidence",
    requiredSignals,
    requiredPattern: "intent_uri_handler plus one follow-through signal",
    presentSignals,
    signals: signals.map(deepLinkValidationSignalSummary),
    triggeringLinks: deepLinks.map(deepLinkValidationLinkSummary),
    evidence: {
      file: target.file,
      line: target.line || 1,
      excerpt: target.excerpt || target.host || target.scheme || target.componentName || "android deep link"
    },
    action: "补充或指向 Intent URI 接收、URI 参数解析、scheme/host allowlist、路由分发、OAuth/支付回调校验、错误回退或 App Links 域名验证记录，并跑通外部唤起、登录/支付回跳和目标真机验收"
  };
  addEvidence(facts, "android.deep_link_validation_missing", issue.evidence.file, issue.evidence.line, issue.evidence.excerpt, "深链/App Links 缺少本地回调闭环证据", {
    type: issue.type,
    requiredSignals: issue.requiredSignals,
    requiredPattern: issue.requiredPattern,
    presentSignals: issue.presentSignals,
    signals: issue.signals,
    triggeringLinks: issue.triggeringLinks,
    action: issue.action
  });
  return [issue];
}

function hasDeepLinkClosureEvidence(presentSignals) {
  const set = new Set(presentSignals || []);
  if (!set.has("intent_uri_handler")) return false;
  return [
    "uri_parameter_parsing",
    "route_dispatch",
    "host_scheme_allowlist",
    "oauth_callback_handling",
    "payment_callback_handling",
    "fallback_error_handling",
    "app_link_verification_evidence"
  ].some((signal) => set.has(signal));
}

function deepLinkValidationTarget(deepLinks) {
  return (deepLinks || []).slice().sort((a, b) => {
    const rankA = deepLinkValidationPriority(a);
    const rankB = deepLinkValidationPriority(b);
    if (rankA !== rankB) return rankA - rankB;
    return (a.line || 0) - (b.line || 0);
  })[0] || {};
}

function deepLinkValidationPriority(item) {
  const text = `${item?.scheme || ""} ${item?.host || ""} ${item?.path || ""} ${item?.pathPrefix || ""} ${item?.pathPattern || ""}`.toLowerCase();
  if (/oauth|login|auth|sso|callback/.test(text)) return 1;
  if (/pay|payment|order|trade|checkout/.test(text)) return 2;
  if (item?.autoVerify) return 3;
  if (item?.browsable) return 4;
  return 9;
}

function deepLinkValidationSignalSummary(item) {
  return {
    signal: item.signal || "",
    api: item.api || "",
    topics: item.topics || [],
    file: item.file || "",
    line: item.line || 1,
    excerpt: item.excerpt || "",
    action: item.action || deepLinkValidationSignalAction(item.signal)
  };
}

function deepLinkValidationLinkSummary(item) {
  return {
    componentType: item.componentType || "",
    componentName: item.componentName || "",
    autoVerify: Boolean(item.autoVerify),
    browsable: Boolean(item.browsable),
    scheme: item.scheme || "",
    host: item.host || "",
    path: item.path || "",
    pathPrefix: item.pathPrefix || "",
    pathPattern: item.pathPattern || "",
    migrationRisk: item.migrationRisk || "",
    file: item.file || "",
    line: item.line || 1,
    excerpt: item.excerpt || ""
  };
}

function scanAndroidWebViewValidationUsage(facts, relative, lines) {
  const normalized = normalizeRelative(relative).toLowerCase();
  const ext = path.extname(normalized);
  const isAndroidSource = [".java", ".kt", ".kts"].includes(ext);
  const isArktsSource = isArktsSourceFile(normalized, lines);
  if (!isAndroidSource && !isArktsSource) return;
  const sourceLanguage = isArktsSource ? "arkts" : "android";
  lines.forEach((line, index) => {
    const text = String(line || "");
    const signals = androidWebViewValidationSourceSignals(text, sourceLanguage);
    signals.forEach((signal) => {
      addWebViewValidationSignal(facts, {
        signal: signal.signal,
        api: signal.api,
        sourceLanguage,
        file: relative,
        line: index + 1,
        excerpt: text.trim().slice(0, 180),
        topics: signal.topics || ["webview"],
        action: webViewValidationSignalAction(signal.signal)
      });
    });
  });
}

function androidWebViewValidationSourceSignals(text, sourceLanguage = "android") {
  const line = String(text || "");
  const checks = [
    {
      signal: "navigation_allowlist",
      api: "WebView navigation allowlist",
      pattern: /\ballowed(?:WebView|ArkWeb)?(?:Host|Origin|Url)\b|\btrusted(?:WebView|ArkWeb)?(?:Host|Origin|Url)\b|\bisAllowed(?:WebView|ArkWeb)Url\b|\b(?:webView|arkWeb)?HostAllowlist\b|\ballowedHosts\b|\bblockedHosts\b|\bshouldOverrideUrlLoading\s*\(|\brequest\.getUrl\s*\(\s*\)\.getHost\s*\(|\bonOverrideUrlLoading\b|\bonInterceptRequest\b|\bonLoadIntercept\b/i,
      topics: ["webview", "navigation", "security"]
    },
    {
      signal: "jsbridge_input_validation",
      api: "JSBridge input validation",
      pattern: /\bvalidate(?:Bridge|Javascript|Js|WebView)(?:Payload|Command|Message|Params?)\w*\b|\ballowedBridgeCommand\b|\bbridgeCommandAllowlist\b|\bbridgePayloadSchema\b|\bsanitize(?:Bridge|Javascript|Js|WebView)\w*\b/i,
      topics: ["webview", "jsbridge", "security"]
    },
    {
      signal: "file_chooser_callback",
      api: "WebView file chooser callback",
      pattern: /\bfilePathCallback\.onReceiveValue\s*\(|\bonReceiveValue\s*\(\s*(?:new\s+Uri\[\]|uris?|results?)|\bgetAcceptTypes\s*\(|\bActivityResultContracts\.(OpenDocument|OpenMultipleDocuments|GetContent|GetMultipleContents)\b|\bonShowFileSelector\b|\bonFileSelectorShow\b|\bFileSelectorParam\b/i,
      topics: ["webview", "file_upload", "callback"]
    },
    {
      signal: "download_handling",
      api: "WebView download handling",
      pattern: /\bDownloadManager\.Request\b|\bdownloadManager\.enqueue\s*\(|\bsetDestinationInExternalFilesDir\s*\(|\bsetNotificationVisibility\s*\(|\bURLUtil\.guessFileName\s*\(|\bopen(?:WebView|ArkWeb)Download\w*\b|\bsave(?:WebView|ArkWeb)Download\w*\b|\bonDownloadStart\b|\bDownloadDelegate\b/i,
      topics: ["webview", "download", "file"]
    },
    {
      signal: "cookie_session_handling",
      api: "WebView cookie/session handling",
      pattern: /\bCookieManager\.getInstance\s*\(\s*\)\.(flush|removeSessionCookies|removeAllCookies|setCookie)\s*\(|\bclear(?:WebView|ArkWeb)Session\w*\b|\bsync(?:WebView|ArkWeb)Cookies\w*\b|\bremoveSessionCookies\s*\(|\bWebCookieManager\b|\bdeleteEntireCookie\s*\(|\bsaveCookieSync\s*\(/i,
      topics: ["webview", "cookie", "account"]
    },
    {
      signal: "webview_security_hardening",
      api: "WebView security hardening",
      pattern: /\bsetMixedContentMode\s*\(\s*WebSettings\.MIXED_CONTENT_NEVER_ALLOW\s*\)|\bsetAllowFileAccess\s*\(\s*false\s*\)|\bsetAllowContentAccess\s*\(\s*false\s*\)|\bsetAllowUniversalAccessFromFileURLs\s*\(\s*false\s*\)|\bsetSafeBrowsingEnabled\s*\(\s*true\s*\)|\bWebView\.setWebContentsDebuggingEnabled\s*\(\s*false\s*\)|\bsetWebDebuggingAccess\s*\(\s*false\s*\)|\bmixedMode\s*[:=]\s*(?:MixedMode\.)?None\b|\bfileAccess\s*[:=]\s*false\b/i,
      topics: ["webview", "security"]
    },
    {
      signal: "webview_error_recovery",
      api: "WebView error recovery",
      pattern: /\bonReceivedError\s*\(|\bonReceivedHttpError\s*\(|\bonReceivedSslError\s*\(|\brecover(?:WebView|ArkWeb)\w*\b|\breloadWithFallback\w*\b|\bonErrorReceive\b|\bonHttpErrorReceive\b|\bonSslErrorReceive\b/i,
      topics: ["webview", "error_recovery", "device_testing"]
    }
  ];
  return checks
    .filter((check) => check.pattern.test(line))
    .map((check) => ({
      signal: check.signal,
      api: check.api,
      topics: sourceLanguage === "arkts" ? unique([...(check.topics || []), "arkts"]) : check.topics
    }));
}

function addWebViewValidationSignal(facts, item) {
  facts.webViewValidationSignals.push(item);
  const evidenceKind = item.sourceLanguage === "arkts" ? "arkts.webview_validation_signal" : "android.webview_validation_signal";
  addEvidence(facts, evidenceKind, item.file, item.line, item.excerpt || item.api || item.signal, `检测到 WebView/ArkWeb 迁移闭环信号 ${item.signal}`, {
    signal: item.signal,
    api: item.api,
    sourceLanguage: item.sourceLanguage || "android",
    topics: item.topics || [],
    action: item.action || webViewValidationSignalAction(item.signal)
  });
}

function webViewValidationSignalAction(signal) {
  const actions = {
    navigation_allowlist: "核对 WebView 导航白名单、外部跳转、支付/登录回跳和拒绝策略",
    jsbridge_input_validation: "核对 JSBridge command/payload 白名单、参数校验、错误码和日志脱敏",
    file_chooser_callback: "核对文件选择 MIME、多选、取消、回调释放和鸿蒙侧 Picker 映射",
    download_handling: "核对下载文件名、MIME、保存目录、权限、失败重试和用户可见提示",
    cookie_session_handling: "核对 cookie/session 同步、刷新、退出清理和跨域回跳",
    webview_security_hardening: "核对 mixed content、file/content access、safe browsing 和调试开关策略",
    webview_error_recovery: "核对白屏、证书、HTTP 错误、离线和降级页回退路径"
  };
  return actions[signal] || "核对 WebView 迁移闭环和目标真机验收证据";
}

function analyzeWebViewValidationIssues(facts) {
  const webViewSignals = facts.androidWebViewSignals || [];
  if (webViewSignals.length === 0) return [];
  const signals = facts.webViewValidationSignals || [];
  const closureSignals = [
    "navigation_allowlist",
    "jsbridge_input_validation",
    "file_chooser_callback",
    "download_handling",
    "cookie_session_handling",
    "webview_security_hardening",
    "webview_error_recovery"
  ];
  const targets = webViewValidationTargets(webViewSignals);
  return targets.flatMap((target) => {
    const sourceLanguage = target.sourceLanguage || "android";
    const targetSignals = signals.filter((item) => (item.sourceLanguage || "android") === sourceLanguage);
    const presentSignals = unique(targetSignals.map((item) => item.signal).filter(Boolean));
    if (closureSignals.some((signal) => presentSignals.includes(signal))) return [];
    const triggeringSignals = webViewSignals
      .filter((item) => (item.sourceLanguage || "android") === sourceLanguage)
      .map(webViewSignalSummary);
    const issue = {
      type: "missing_webview_migration_closure_evidence",
      sourceLanguage,
      arktsApiUsage: target.arktsApiUsage || null,
      requiredSignals: closureSignals,
      requiredPattern: "at least one local migration closure signal for navigation, JSBridge, file chooser, download, cookie/session, security hardening or error recovery",
      presentSignals,
      signals: targetSignals.map(webViewValidationSignalSummary),
      triggeringSignals,
      evidence: target.evidence,
      action: "补充或指向导航 allowlist、JSBridge 参数/命令校验、文件选择回调、下载处理、cookie/session 清理同步、WebView 安全硬化或错误恢复的本地证据，并跑通 ArkWeb/Web 目标真机验收"
    };
    const evidenceKind = sourceLanguage === "arkts" ? "arkts.webview_validation_missing" : "android.webview_validation_missing";
    addEvidence(facts, evidenceKind, issue.evidence.file, issue.evidence.line, issue.evidence.excerpt, "WebView/ArkWeb 缺少本地迁移闭环证据", {
      type: issue.type,
      sourceLanguage: issue.sourceLanguage,
      arktsApiUsage: issue.arktsApiUsage,
      requiredSignals: issue.requiredSignals,
      requiredPattern: issue.requiredPattern,
      presentSignals: issue.presentSignals,
      signals: issue.signals,
      triggeringSignals: issue.triggeringSignals,
      action: issue.action
    });
    return [issue];
  });
}

function webViewValidationTargets(webViewSignals) {
  const targets = [];
  const androidSignals = (webViewSignals || []).filter((item) => (item.sourceLanguage || "android") !== "arkts");
  if (androidSignals.length > 0) {
    const target = webViewValidationTarget(androidSignals);
    targets.push({
      sourceLanguage: "android",
      evidence: {
        file: target.file,
        line: target.line || 1,
        excerpt: target.excerpt || target.api || target.signal || "android webview"
      }
    });
  }
  const arktsSignals = (webViewSignals || []).filter((item) => item.kind === "arkts_api" || item.sourceLanguage === "arkts");
  if (arktsSignals.length > 0) {
    const target = chooseRepresentativeArktsWebViewSignal(arktsSignals);
    targets.push({
      sourceLanguage: "arkts",
      arktsApiUsage: target.details?.arktsApiUsage || null,
      evidence: {
        file: target.file,
        line: target.line || 1,
        excerpt: target.excerpt || target.api || target.signal || "ArkTS WebView/ArkWeb API"
      }
    });
  }
  return targets;
}

function webViewValidationTarget(webViewSignals) {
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
  return (webViewSignals || []).slice().sort((a, b) => {
    const rankA = priority.get(a.signal) || 99;
    const rankB = priority.get(b.signal) || 99;
    if (rankA !== rankB) return rankA - rankB;
    return (a.line || 0) - (b.line || 0);
  })[0] || {};
}

function chooseRepresentativeArktsWebViewSignal(items) {
  const sorted = (items || []).slice().sort((a, b) => {
    const rankA = arktsWebViewSignalRank(a);
    const rankB = arktsWebViewSignalRank(b);
    if (rankA !== rankB) return rankA - rankB;
    const fileCompare = String(a.file || "").localeCompare(String(b.file || ""));
    if (fileCompare !== 0) return fileCompare;
    return Number(a.line || 1) - Number(b.line || 1);
  });
  return sorted[0] || {};
}

function arktsWebViewSignalRank(item) {
  const usage = item?.details?.arktsApiUsage || {};
  if (usage.symbol === "Web") return 0;
  if (usage.apiKind === "call") return 1;
  if (item?.kind === "arkts_api") return 2;
  return 3;
}

function webViewSignalSummary(item) {
  return {
    signal: item.signal || "",
    api: item.api || "",
    sourceLanguage: item.sourceLanguage || "",
    migrationRisk: item.migrationRisk || "",
    arktsApiUsage: item.details?.arktsApiUsage || null,
    file: item.file || "",
    line: item.line || 1,
    excerpt: item.excerpt || "",
    topics: item.topics || []
  };
}

function webViewValidationSignalSummary(item) {
  return {
    signal: item.signal || "",
    api: item.api || "",
    sourceLanguage: item.sourceLanguage || "",
    file: item.file || "",
    line: item.line || 1,
    excerpt: item.excerpt || "",
    topics: item.topics || [],
    action: item.action || webViewValidationSignalAction(item.signal)
  };
}

function scanAndroidLocationUsage(facts, relative, lines) {
  const normalized = normalizeRelative(relative).toLowerCase();
  const ext = path.extname(normalized);
  if (![".java", ".kt", ".kts"].includes(ext)) return;
  lines.forEach((line, index) => {
    const text = String(line || "");
    const signals = androidLocationSourceSignals(text);
    signals.forEach((signal) => {
      addAndroidLocationSignal(facts, {
        kind: "source_location_call",
        signal: signal.signal,
        api: signal.api,
        name: signal.api,
        sourcePattern: signal.pattern,
        file: relative,
        line: index + 1,
        excerpt: text.trim().slice(0, 180),
        topics: signal.topics || []
      });
    });
  });
}

function androidLocationSourceSignals(text) {
  const signals = [];
  const line = String(text || "");
  const checks = [
    {
      signal: "fused_location_client",
      api: "FusedLocationProviderClient",
      pattern: /\bFusedLocationProviderClient\b|\bLocationServices\.getFusedLocationProviderClient\s*\(/,
      topics: ["location", "sdk"]
    },
    {
      signal: "current_location_request",
      api: "getCurrentLocation",
      pattern: /\bgetCurrentLocation\s*\(/,
      topics: ["location", "foreground"]
    },
    {
      signal: "last_known_location",
      api: "getLastLocation",
      pattern: /\bgetLastLocation\s*\(|\bgetLastKnownLocation\s*\(/,
      topics: ["location", "cache"]
    },
    {
      signal: "continuous_location_updates",
      api: "requestLocationUpdates",
      pattern: /\brequestLocationUpdates\s*\(/,
      topics: ["location", "background", "battery"]
    },
    {
      signal: "location_callback",
      api: "LocationCallback",
      pattern: /\bLocationCallback\b|\bonLocationResult\s*\(/,
      topics: ["location", "callback"]
    },
    {
      signal: "location_request_config",
      api: "LocationRequest",
      pattern: /\bLocationRequest\b|\bsetInterval\s*\(|\bsetMinUpdateIntervalMillis\s*\(|\bsetPriority\s*\(/,
      topics: ["location", "battery"]
    },
    {
      signal: "high_accuracy_location",
      api: "PRIORITY_HIGH_ACCURACY",
      pattern: /\bPRIORITY_HIGH_ACCURACY\b|\bPriority\.PRIORITY_HIGH_ACCURACY\b|\bGPS_PROVIDER\b/,
      topics: ["location", "battery", "precision"]
    },
    {
      signal: "platform_location_manager",
      api: "LocationManager",
      pattern: /\bLocationManager\b|\bgetSystemService\s*\(\s*LOCATION_SERVICE\s*\)|\brequestSingleUpdate\s*\(/,
      topics: ["location", "platform_api"]
    },
    {
      signal: "geofencing",
      api: "GeofencingClient",
      pattern: /\bGeofencingClient\b|\baddGeofences\s*\(|\bGeofence\b|\bGeofencingRequest\b/,
      topics: ["location", "background", "geofence"]
    },
    {
      signal: "background_location_permission",
      api: "ACCESS_BACKGROUND_LOCATION",
      pattern: /\bACCESS_BACKGROUND_LOCATION\b|android\.permission\.ACCESS_BACKGROUND_LOCATION/,
      topics: ["location", "background", "privacy"]
    }
  ];
  checks.forEach((check) => {
    if (!check.pattern.test(line)) return;
    signals.push({
      signal: check.signal,
      api: check.api,
      pattern: check.signal,
      topics: check.topics
    });
  });
  return signals;
}

function scanAndroidLocationValidationUsage(facts, relative, lines) {
  const normalized = normalizeRelative(relative).toLowerCase();
  const ext = path.extname(normalized);
  const isAndroidSource = [".java", ".kt", ".kts"].includes(ext);
  const isArktsSource = isArktsSourceFile(normalized, lines);
  if (!isAndroidSource && !isArktsSource) return;
  const sourceLanguage = isArktsSource ? "arkts" : "android";
  lines.forEach((line, index) => {
    const text = String(line || "");
    const signals = androidLocationValidationSourceSignals(text, sourceLanguage);
    signals.forEach((signal) => {
      addLocationValidationSignal(facts, {
        signal: signal.signal,
        api: signal.api,
        sourceLanguage,
        file: relative,
        line: index + 1,
        excerpt: text.trim().slice(0, 180),
        topics: signal.topics || ["location"],
        action: locationValidationSignalAction(signal.signal)
      });
    });
  });
}

function androidLocationValidationSourceSignals(text, sourceLanguage = "android") {
  const line = String(text || "");
  const isArkts = sourceLanguage === "arkts";
  const checks = [
    {
      signal: "permission_state_handling",
      api: "location permission state handling",
      pattern: /\b(checkSelfPermission|requestPermissions|onRequestPermissionsResult|shouldShowRequestPermissionRationale)\b.*\b(ACCESS_FINE_LOCATION|ACCESS_COARSE_LOCATION|ACCESS_BACKGROUND_LOCATION|ohos\.permission\.(?:LOCATION|APPROXIMATELY_LOCATION))\b|\b(ACCESS_FINE_LOCATION|ACCESS_COARSE_LOCATION|ACCESS_BACKGROUND_LOCATION|ohos\.permission\.(?:LOCATION|APPROXIMATELY_LOCATION))\b.*\b(PERMISSION_GRANTED|PERMISSION_DENIED|grantStatus|PERMISSION_GRANTED|PERMISSION_DENIED)\b|\b(handle(?:Arkts|Harmony)?LocationPermission(?:Granted|Denied|Rationale)|requestLocationPermission|checkLocationPermission)\s*\(|\b(checkAccessToken|requestPermissionsFromUser|requestPermissions)\s*\(.*\b(?:LOCATION|APPROXIMATELY_LOCATION)\b|\bAtManager\b/i,
      topics: ["location", "permission", "error_recovery"]
    },
    {
      signal: "precision_fallback_handling",
      api: "precise/approximate location fallback",
      pattern: /\b(GRANULARITY_PERMISSION_LEVEL|GRANULARITY_COARSE|Granularity\.GRANULARITY|PRIORITY_BALANCED_POWER_ACCURACY|ACCESS_COARSE_LOCATION|APPROXIMATELY_LOCATION|LOCATION)\b.*\b(ACCESS_FINE_LOCATION|approximate|coarse|rough|fallback|degrade|enableHighAccuracy|locationAccuracy)\b|\b(handle(?:Arkts|Harmony)?ApproximateLocation|handleCoarseLocation|isPreciseLocationEnabled|showPreciseLocationRationale|isApproximateLocation|fallbackToApproximateLocation)\s*\(/i,
      topics: ["location", "precision", "fallback"]
    },
    {
      signal: "provider_gms_fallback",
      api: "provider/GMS availability fallback",
      pattern: /\bisGooglePlayServicesAvailable\s*\(|\bisProviderEnabled\s*\(|\bPROVIDERS_CHANGED_ACTION\b|\bgeoLocationManager\.isLocationEnabled\s*\(|\bisLocationEnabled\s*\(|\blocationServiceEnabled\b|\bhandle(?:Arkts|Harmony)?(?:LocationProvider|LocationService|Provider|Gms|NoGms)(?:Disabled|Unavailable|Fallback)\s*\(|\buse(Huawei|Hms|System|Harmony)Location(Fallback|Provider)?\s*\(/i,
      topics: ["location", "sdk", "fallback"]
    },
    {
      signal: "location_result_error_handling",
      api: "location result/error handling",
      pattern: isArkts
        ? /\b(location|lastLocation|currentLocation)\s*==\s*null\b|\bhandle(?:Arkts|Harmony)?Location(?:Unavailable|Failure|Error|Timeout|Empty)\s*\(|\bcatch\s*\([^)]*(?:BusinessError|Error)|\.catch\s*\(|\bBusinessError\b|\blocationChange\b/i
        : /\bonLocationResult\s*\(|\bonLocationAvailability\s*\(|\.addOn(Failure|Canceled|Complete)Listener\s*\(|\b(location|lastLocation|currentLocation)\s*==\s*null\b|\bhandleLocation(Unavailable|Failure|Error|Timeout|Empty)\s*\(/i,
      topics: ["location", "callback", "error_recovery"]
    },
    {
      signal: "update_lifecycle_cleanup",
      api: "location update lifecycle cleanup",
      pattern: /\bremoveLocationUpdates\s*\(|\bstopLocation(Updates|Tracking)?\s*\(|\bcancelLocationRequest\s*\(|\bon(Pause|Stop|Destroy)\s*\(\s*\).*location|\bDefaultLifecycleObserver\b|\bLifecycleEventObserver\b|\bgeoLocationManager\.off\s*\(\s*["']locationChange["']|\boff\s*\(\s*["']locationChange["']|\bunsubscribe(?:Location|GeoLocation)?\s*\(|\baboutToDisappear\s*\(/i,
      topics: ["location", "lifecycle", "battery"]
    },
    {
      signal: "geofence_transition_handling",
      api: "geofence transition/error handling",
      pattern: /\bGeofencingEvent\.fromIntent\s*\(|\bgeofencingEvent\.(hasError|getErrorCode|getGeofenceTransition|getTriggeringGeofences)\s*\(|\bGEOFENCE_TRANSITION_(ENTER|EXIT|DWELL)\b|\bremoveGeofences\s*\(|\bhandle(?:Arkts|Harmony)?Geofence(?:Error|Transition|Fallback)\s*\(|\bgeoFence(?:Transition|Error|Result)\b|\bgeofence(?:Transition|Error|Result)\b/i,
      topics: ["location", "geofence", "error_recovery"]
    },
    {
      signal: "battery_frequency_governance",
      api: "location frequency/battery governance",
      pattern: isArkts
        ? /\blocation(Battery|Frequency|Power|Throttle|Request)Policy\b|\bhandleLocationBatteryBudget\s*\(|\b(timeInterval|distanceInterval|interval|priority|accuracy)\s*[:=]|\blocationFrequencyPolicy\b|\bthrottleLocationUpdates\b/i
        : /\bset(MaxUpdateDelayMillis|MinUpdateDistanceMeters|DurationMillis|MaxUpdates|WaitForAccurateLocation|Granularity)\s*\(|\bsetIntervalMillis\s*\(|\blocation(Battery|Frequency|Power|Throttle)Policy\b|\bhandleLocationBatteryBudget\s*\(/i,
      topics: ["location", "battery", "frequency"]
    },
    {
      signal: "location_matrix_test_evidence",
      api: "target-device location test matrix",
      pattern: /\b(targetLocationDeviceMatrix|locationDeviceMatrix|locationAccuracyMatrix|gpsColdStartMatrix|backgroundLocationMatrix|locationAcceptanceMatrix|arktsLocationMatrix|harmonyLocationMatrix|recordLocationTestResult)\b/i,
      topics: ["location", "device_testing", "matrix"]
    }
  ];
  return checks
    .filter((check) => check.pattern.test(line))
    .map((check) => ({
      signal: check.signal,
      api: check.api,
      topics: sourceLanguage === "arkts" ? unique([...(check.topics || []), "arkts"]) : check.topics
    }));
}

function addLocationValidationSignal(facts, item) {
  facts.locationValidationSignals.push(item);
  const sourceLanguage = item.sourceLanguage || "android";
  const evidenceKind = sourceLanguage === "arkts" ? "arkts.location_validation_signal" : "android.location_validation_signal";
  addEvidence(facts, evidenceKind, item.file, item.line, item.excerpt || item.api || item.signal, `检测到定位闭环信号 ${item.signal}`, {
    signal: item.signal,
    api: item.api,
    sourceLanguage,
    topics: item.topics || [],
    action: item.action || locationValidationSignalAction(item.signal)
  });
}

function locationValidationSignalAction(signal) {
  const actions = {
    permission_state_handling: "核对精确、粗略、后台定位权限的授权、拒绝、解释、重试和永久拒绝路径",
    precision_fallback_handling: "核对精确定位不可用或用户只授权粗略定位时的业务降级、文案和验收指标",
    provider_gms_fallback: "核对无 GMS、定位 provider 关闭、系统定位不可用和华为/HarmonyOS 替代路径",
    location_result_error_handling: "核对定位结果为空、失败、取消、超时、弱网和可用性变化的用户可见处理",
    update_lifecycle_cleanup: "核对连续定位注册、前后台切换、停止订阅、页面销毁和资源释放",
    geofence_transition_handling: "核对地理围栏进入/离开/停留、错误码、后台触发、移除和业务回调",
    battery_frequency_governance: "核对定位间隔、距离、超时、最大次数、等待精确定位和耗电预算",
    location_matrix_test_evidence: "核对目标机型、精确/粗略、室内/室外、无 GMS、弱网、后台和地理围栏矩阵记录"
  };
  return actions[signal] || "核对定位迁移闭环和目标真机验收证据";
}

function analyzeLocationValidationIssues(facts) {
  const locationSignals = facts.androidLocationSignals || [];
  if (locationSignals.length === 0) return [];
  const signals = facts.locationValidationSignals || [];
  const requiredSignals = [
    "permission_state_handling",
    "precision_fallback_handling",
    "provider_gms_fallback",
    "location_result_error_handling",
    "update_lifecycle_cleanup",
    "geofence_transition_handling",
    "battery_frequency_governance",
    "location_matrix_test_evidence"
  ];
  const sourceLanguages = unique(locationSignals.map((item) => item.sourceLanguage === "arkts" ? "arkts" : "android"));
  return sourceLanguages.flatMap((sourceLanguage) => {
    const sourceSignals = locationSignals.filter((item) => (item.sourceLanguage === "arkts" ? "arkts" : "android") === sourceLanguage);
    const sourceValidationSignals = signals.filter((item) => (item.sourceLanguage === "arkts" ? "arkts" : "android") === sourceLanguage);
    const presentSignals = unique(sourceValidationSignals.map((item) => item.signal).filter(Boolean));
    if (hasLocationClosureEvidence(presentSignals)) return [];
    const target = locationValidationTarget(sourceSignals);
    const isArkts = sourceLanguage === "arkts";
    const issue = {
      type: "missing_location_closure_evidence",
      sourceLanguage,
      arktsApiUsage: target.details?.arktsApiUsage || null,
      requiredSignals,
      requiredPattern: "one permission/precision/provider governance signal plus one result/lifecycle/geofence runtime signal plus one battery/test-matrix signal",
      presentSignals,
      signals: sourceValidationSignals.map(locationValidationSignalSummary),
      triggeringSignals: sourceSignals.map(locationTriggerSummary),
      evidence: {
        file: target.file,
        line: target.line || 1,
        excerpt: target.excerpt || target.name || target.signal || (isArkts ? "ArkTS location API" : "android location runtime")
      },
      action: isArkts
        ? "补充或指向 ArkTS 定位闭环证据：权限授权/拒绝处理、精确/模糊定位降级、定位服务不可用兜底、定位结果/错误处理、locationChange 订阅清理、频率耗电治理和目标真机定位矩阵"
        : "补充或指向定位权限授权/拒绝处理、粗略/精确定位降级、provider/GMS 不可用降级、定位结果/错误回调、停止订阅、地理围栏事件/错误处理、频率耗电治理和目标真机定位矩阵证据"
    };
    const evidenceKind = isArkts ? "arkts.location_validation_missing" : "android.location_validation_missing";
    addEvidence(facts, evidenceKind, issue.evidence.file, issue.evidence.line, issue.evidence.excerpt, "定位缺少本地闭环证据", {
      type: issue.type,
      sourceLanguage: issue.sourceLanguage,
      arktsApiUsage: issue.arktsApiUsage,
      requiredSignals: issue.requiredSignals,
      requiredPattern: issue.requiredPattern,
      presentSignals: issue.presentSignals,
      signals: issue.signals,
      triggeringSignals: issue.triggeringSignals,
      action: issue.action
    });
    return [issue];
  });
}

function hasLocationClosureEvidence(presentSignals) {
  const set = new Set(presentSignals || []);
  const hasAccessGovernance = [
    "permission_state_handling",
    "precision_fallback_handling",
    "provider_gms_fallback"
  ].some((signal) => set.has(signal));
  const hasRuntimeClosure = [
    "location_result_error_handling",
    "update_lifecycle_cleanup",
    "geofence_transition_handling"
  ].some((signal) => set.has(signal));
  const hasValidationGovernance = [
    "battery_frequency_governance",
    "location_matrix_test_evidence"
  ].some((signal) => set.has(signal));
  return hasAccessGovernance && hasRuntimeClosure && hasValidationGovernance;
}

function locationValidationTarget(locationSignals) {
  return (locationSignals || []).slice().sort((a, b) => {
    const rankA = locationValidationPriority(a);
    const rankB = locationValidationPriority(b);
    if (rankA !== rankB) return rankA - rankB;
    return (a.line || 0) - (b.line || 0);
  })[0] || {};
}

function locationValidationPriority(item) {
  if (item?.sourceLanguage === "arkts" && item?.kind === "arkts_api" && item?.details?.arktsApiUsage?.apiKind === "call") {
    const usage = item.details.arktsApiUsage || {};
    const symbol = usage.symbol || item.api || item.name || "";
    if (/geoLocationManager\.getCurrentLocation|getCurrentLocation/i.test(symbol)) return 1;
    if (/geoLocationManager\.on|locationChange/i.test(symbol)) return 2;
    if (/geoLocationManager\.getLastLocation|getLastLocation/i.test(symbol)) return 3;
    return 4;
  }
  if (item?.sourceLanguage === "arkts" && item?.kind === "arkts_api") return 5;
  if (item?.signal === "background_location_permission") return 1;
  if (item?.signal === "foreground_location_service" || item?.signal === "foreground_service_location_permission") return 2;
  if (item?.signal === "continuous_location_updates") return 3;
  if (item?.signal === "geofencing") return 4;
  if (item?.signal === "high_accuracy_location") return 5;
  if (item?.signal === "fused_location_client") return 6;
  if (item?.signal === "current_location_request") return 7;
  if (item?.signal === "location_callback") return 8;
  if (item?.signal === "location_request_config") return 9;
  if (item?.signal === "platform_location_manager") return 10;
  if (item?.signal === "last_known_location") return 11;
  if (item?.kind === "permission") return 12;
  if (item?.kind === "dependency") return 13;
  return 19;
}

function locationValidationSignalSummary(item) {
  return {
    signal: item.signal || "",
    api: item.api || "",
    sourceLanguage: item.sourceLanguage || "",
    topics: item.topics || [],
    file: item.file || "",
    line: item.line || 1,
    excerpt: item.excerpt || "",
    action: item.action || locationValidationSignalAction(item.signal)
  };
}

function locationTriggerSummary(item) {
  return {
    kind: item.kind || "",
    signal: item.signal || "",
    api: item.api || "",
    name: item.name || "",
    sourceLanguage: item.sourceLanguage || "",
    arktsApiUsage: item.details?.arktsApiUsage || null,
    topics: item.topics || [],
    migrationRisk: item.migrationRisk || "",
    file: item.file || "",
    line: item.line || 1,
    excerpt: item.excerpt || "",
    details: item.details || {}
  };
}

function scanAndroidMapUsage(facts, relative, lines) {
  const normalized = normalizeRelative(relative).toLowerCase();
  const ext = path.extname(normalized);
  if (![".java", ".kt", ".kts"].includes(ext)) return;
  lines.forEach((line, index) => {
    const text = String(line || "");
    const signals = androidMapSourceSignals(text);
    signals.forEach((signal) => {
      addAndroidMapSignal(facts, {
        kind: "source_map_call",
        signal: signal.signal,
        api: signal.api,
        name: signal.api,
        sourcePattern: signal.pattern,
        file: relative,
        line: index + 1,
        excerpt: text.trim().slice(0, 180),
        topics: signal.topics || []
      });
    });
  });
}

function androidMapSourceSignals(text) {
  const signals = [];
  const line = String(text || "");
  const checks = [
    {
      signal: "mapview_container",
      api: "MapView",
      pattern: /\bMapView\b|\bSupportMapFragment\b|\bMapFragment\b/i,
      topics: ["map", "ui", "lifecycle"]
    },
    {
      signal: "map_ready_callback",
      api: "getMapAsync",
      pattern: /\bgetMapAsync\s*\(|\bOnMapReadyCallback\b|\bonMapReady\s*\(/i,
      topics: ["map", "callback"]
    },
    {
      signal: "google_map_controller",
      api: "GoogleMap",
      pattern: /\bGoogleMap\b|\bHuaweiMap\b|\bAMap\b/i,
      topics: ["map", "sdk"]
    },
    {
      signal: "map_marker_overlay",
      api: "MarkerOptions",
      pattern: /\baddMarker\s*\(|\bMarkerOptions\b|\bsetOnMarkerClickListener\s*\(/i,
      topics: ["map", "marker", "interaction"]
    },
    {
      signal: "map_camera_viewport",
      api: "CameraUpdateFactory",
      pattern: /\b(moveCamera|animateCamera)\s*\(|\bCameraUpdateFactory\b|\bLatLngBounds\b|\bnewLatLngBounds\s*\(/i,
      topics: ["map", "camera", "viewport"]
    },
    {
      signal: "map_shape_overlay",
      api: "PolylineOptions",
      pattern: /\b(addPolyline|addPolygon|addCircle|addGroundOverlay)\s*\(|\b(PolylineOptions|PolygonOptions|CircleOptions|GroundOverlayOptions)\b/i,
      topics: ["map", "overlay"]
    },
    {
      signal: "map_ui_settings",
      api: "UiSettings",
      pattern: /\bgetUiSettings\s*\(|\bUiSettings\b|\bsetMapStyle\s*\(|\bsetMyLocationEnabled\s*\(/i,
      topics: ["map", "ui", "location"]
    }
  ];
  checks.forEach((check) => {
    if (!check.pattern.test(line)) return;
    signals.push({
      signal: check.signal,
      api: check.api,
      pattern: check.signal,
      topics: check.topics
    });
  });
  return signals;
}

function scanAndroidMapValidationUsage(facts, relative, lines) {
  const normalized = normalizeRelative(relative).toLowerCase();
  const ext = path.extname(normalized);
  if (![".java", ".kt", ".kts"].includes(ext)) return;
  lines.forEach((line, index) => {
    const text = String(line || "");
    const signals = androidMapValidationSourceSignals(text);
    signals.forEach((signal) => {
      addMapValidationSignal(facts, {
        signal: signal.signal,
        api: signal.api,
        file: relative,
        line: index + 1,
        excerpt: text.trim().slice(0, 180),
        topics: signal.topics || ["map"],
        action: mapValidationSignalAction(signal.signal)
      });
    });
  });
}

function androidMapValidationSourceSignals(text) {
  const line = String(text || "");
  const checks = [
    {
      signal: "map_lifecycle_forwarding",
      api: "MapView lifecycle forwarding",
      pattern: /\bmapView\.on(Create|Resume|Pause|Destroy|LowMemory|SaveInstanceState)\s*\(|\bon(Create|Resume|Pause|Destroy|LowMemory|SaveInstanceState)\s*\(.*map(View)?/i,
      topics: ["map", "lifecycle"]
    },
    {
      signal: "map_ready_loaded_callback",
      api: "map ready/loaded callback",
      pattern: /\bonMapReady\s*\(|\bgetMapAsync\s*\(|\bsetOnMapLoadedCallback\s*\(|\bonMapLoaded\s*\(|\bOnMapLoadedCallback\b/i,
      topics: ["map", "callback", "loaded"]
    },
    {
      signal: "map_load_error_fallback",
      api: "map load/error fallback",
      pattern: /\b(handleMap(Load)?(Failure|Error|Unavailable)|showMapFallback|mapNetworkFallback|useStaticMapFallback|mapBlankFallback|mapSdkUnavailableFallback)\s*\(|\b(GoogleApiAvailability|getErrorDialog|isGooglePlayServicesAvailable)\s*\(/i,
      topics: ["map", "fallback", "error_recovery"]
    },
    {
      signal: "marker_overlay_verification",
      api: "marker/overlay verification",
      pattern: /\b(setOnMarkerClickListener|onMarkerClick|verifyMarker|assertMarker|recordMarker|verifyMapOverlay|assertPolyline|onPolylineClick)\s*\(/i,
      topics: ["map", "marker", "overlay"]
    },
    {
      signal: "camera_viewport_verification",
      api: "camera/viewport verification",
      pattern: /\b(setOnCameraIdleListener|onCameraIdle|LatLngBounds|newLatLngBounds|verifyCamera|assertCamera|recordCamera|cameraBounds|viewportBounds)\b/i,
      topics: ["map", "camera", "viewport"]
    },
    {
      signal: "offline_or_network_fallback",
      api: "offline/network fallback",
      pattern: /\b(handleMapOffline|mapOfflineFallback|mapNetworkFallback|offlineMapFallback|showMapOfflineState|networkUnavailableMapState)\s*\(/i,
      topics: ["map", "offline", "fallback"]
    },
    {
      signal: "map_matrix_test_evidence",
      api: "target-device map test matrix",
      pattern: /\b(targetMapDeviceMatrix|mapDeviceMatrix|mapAcceptanceMatrix|mapSdkMatrix|recordMapTestResult|recordMapLoadResult|mapRenderMatrix)\b/i,
      topics: ["map", "device_testing", "matrix"]
    }
  ];
  return checks
    .filter((check) => check.pattern.test(line))
    .map((check) => ({
      signal: check.signal,
      api: check.api,
      topics: check.topics
    }));
}

function addMapValidationSignal(facts, item) {
  facts.mapValidationSignals.push(item);
  addEvidence(facts, "android.map_validation_signal", item.file, item.line, item.excerpt || item.api || item.signal, `检测到地图闭环信号 ${item.signal}`, {
    signal: item.signal,
    api: item.api,
    topics: item.topics || [],
    action: item.action || mapValidationSignalAction(item.signal)
  });
}

function mapValidationSignalAction(signal) {
  const actions = {
    map_lifecycle_forwarding: "核对 MapView/Fragment 在 create、resume、pause、destroy、lowMemory 和状态保存中的生命周期转发",
    map_ready_loaded_callback: "核对地图异步初始化、加载完成、空白地图和首屏可见状态",
    map_load_error_fallback: "核对地图 SDK 不可用、API key/服务不可用、弱网或加载失败时的用户可见兜底",
    marker_overlay_verification: "核对 Marker、Polyline、Polygon、点击事件和业务数据绑定是否在目标真机可见可交互",
    camera_viewport_verification: "核对 Camera、缩放、边界、自适应视野、横竖屏和回到当前位置等视口行为",
    offline_or_network_fallback: "核对离线、弱网、地图瓦片失败和网络恢复后的状态同步",
    map_matrix_test_evidence: "核对目标机型、无 GMS/地图服务、弱网、离线、冷启动、Marker/Overlay 和 Camera 矩阵记录"
  };
  return actions[signal] || "核对地图 SDK/MapView 迁移闭环和目标真机验收证据";
}

function analyzeMapValidationIssues(facts) {
  const mapSignals = facts.androidMapSignals || [];
  if (mapSignals.length === 0) return [];
  const signals = facts.mapValidationSignals || [];
  const presentSignals = unique(signals.map((item) => item.signal).filter(Boolean));
  const requiredSignals = [
    "map_lifecycle_forwarding",
    "map_ready_loaded_callback",
    "map_load_error_fallback",
    "marker_overlay_verification",
    "camera_viewport_verification",
    "offline_or_network_fallback",
    "map_matrix_test_evidence"
  ];
  if (hasMapClosureEvidence(presentSignals)) return [];
  const target = mapValidationTarget(mapSignals);
  const issue = {
    type: "missing_map_sdk_closure_evidence",
    requiredSignals,
    requiredPattern: "one lifecycle/readiness/error fallback signal plus one marker/overlay/camera verification signal plus one offline/device-matrix evidence signal",
    presentSignals,
    signals: signals.map(mapValidationSignalSummary),
    triggeringSignals: mapSignals.map(mapTriggerSummary),
    evidence: {
      file: target.file,
      line: target.line || 1,
      excerpt: target.excerpt || target.name || target.signal || "android map runtime"
    },
    action: "补充或指向地图生命周期转发、异步加载完成/失败兜底、Marker/Overlay、Camera/Viewport、离线/弱网和目标真机地图矩阵证据"
  };
  addEvidence(facts, "android.map_validation_missing", issue.evidence.file, issue.evidence.line, issue.evidence.excerpt, "Android 地图 SDK/MapView 缺少本地闭环证据", {
    type: issue.type,
    requiredSignals: issue.requiredSignals,
    requiredPattern: issue.requiredPattern,
    presentSignals: issue.presentSignals,
    signals: issue.signals,
    triggeringSignals: issue.triggeringSignals,
    action: issue.action
  });
  return [issue];
}

function hasMapClosureEvidence(presentSignals) {
  const set = new Set(presentSignals || []);
  const hasRuntimeClosure = [
    "map_lifecycle_forwarding",
    "map_ready_loaded_callback",
    "map_load_error_fallback"
  ].some((signal) => set.has(signal));
  const hasVisualInteraction = [
    "marker_overlay_verification",
    "camera_viewport_verification"
  ].some((signal) => set.has(signal));
  const hasEnvironmentEvidence = [
    "offline_or_network_fallback",
    "map_matrix_test_evidence"
  ].some((signal) => set.has(signal));
  return hasRuntimeClosure && hasVisualInteraction && hasEnvironmentEvidence;
}

function mapValidationTarget(mapSignals) {
  return (mapSignals || []).slice().sort((a, b) => {
    const rankA = mapValidationPriority(a);
    const rankB = mapValidationPriority(b);
    if (rankA !== rankB) return rankA - rankB;
    return (a.line || 0) - (b.line || 0);
  })[0] || {};
}

function mapValidationPriority(item) {
  if (item?.kind === "dependency") return 1;
  if (item?.signal === "mapview_container") return 2;
  if (item?.signal === "map_ready_callback") return 3;
  if (item?.signal === "google_map_controller") return 4;
  if (item?.signal === "map_marker_overlay") return 5;
  if (item?.signal === "map_camera_viewport") return 6;
  if (item?.signal === "map_shape_overlay") return 7;
  if (item?.signal === "map_ui_settings") return 8;
  return 19;
}

function mapValidationSignalSummary(item) {
  return {
    signal: item.signal || "",
    api: item.api || "",
    topics: item.topics || [],
    file: item.file || "",
    line: item.line || 1,
    excerpt: item.excerpt || "",
    action: item.action || mapValidationSignalAction(item.signal)
  };
}

function mapTriggerSummary(item) {
  return {
    kind: item.kind || "",
    signal: item.signal || "",
    api: item.api || "",
    name: item.name || "",
    topics: item.topics || [],
    migrationRisk: item.migrationRisk || "",
    file: item.file || "",
    line: item.line || 1,
    excerpt: item.excerpt || "",
    details: item.details || {}
  };
}

function scanAndroidBackgroundTaskUsage(facts, relative, lines) {
  const normalized = normalizeRelative(relative).toLowerCase();
  const ext = path.extname(normalized);
  if (![".java", ".kt", ".kts", ".xml"].includes(ext)) return;
  lines.forEach((line, index) => {
    const text = String(line || "");
    const signals = androidBackgroundTaskSourceSignals(text);
    signals.forEach((signal) => {
      addAndroidBackgroundTaskSignal(facts, {
        kind: "source_background_task_call",
        signal: signal.signal,
        api: signal.api,
        name: signal.api,
        sourcePattern: signal.pattern,
        file: relative,
        line: index + 1,
        excerpt: text.trim().slice(0, 180),
        topics: signal.topics || []
      });
    });
  });
}

function androidBackgroundTaskSourceSignals(text) {
  const signals = [];
  const line = String(text || "");
  const checks = [
    {
      signal: "workmanager_enqueue",
      api: "WorkManager",
      pattern: /\bWorkManager\b|\bWorkManager\.getInstance\s*\(|\bworkManager\.enqueue\s*\(|\benqueueUniqueWork\s*\(/,
      topics: ["background", "workmanager", "persistent_work"]
    },
    {
      signal: "workmanager_periodic",
      api: "PeriodicWorkRequest",
      pattern: /\bPeriodicWorkRequest\b|\benqueueUniquePeriodicWork\s*\(|\bExistingPeriodicWorkPolicy\b/,
      topics: ["background", "workmanager", "periodic"]
    },
    {
      signal: "workmanager_constraints",
      api: "Constraints",
      pattern: /\bConstraints\.Builder\b|\bsetRequiredNetworkType\s*\(|\bsetRequiresCharging\s*\(|\bsetRequiresBatteryNotLow\s*\(|\bsetRequiresDeviceIdle\s*\(/,
      topics: ["background", "workmanager", "constraints", "battery"]
    },
    {
      signal: "workmanager_expedited",
      api: "setExpedited",
      pattern: /\bsetExpedited\s*\(|\bOutOfQuotaPolicy\b|\bForegroundInfo\b/,
      topics: ["background", "workmanager", "quota"]
    },
    {
      signal: "worker_class",
      api: "Worker",
      pattern: /\b(CoroutineWorker|ListenableWorker|RxWorker|Worker)\b|\bdoWork\s*\(/,
      topics: ["background", "worker", "lifecycle"]
    },
    {
      signal: "alarmmanager_exact",
      api: "AlarmManager",
      pattern: /\bAlarmManager\b|\bsetExact\s*\(|\bsetExactAndAllowWhileIdle\s*\(|\bsetAlarmClock\s*\(|\bcanScheduleExactAlarms\s*\(/,
      topics: ["background", "alarm", "exact_alarm", "battery"]
    },
    {
      signal: "alarmmanager_repeating",
      api: "setRepeating",
      pattern: /\bsetRepeating\s*\(|\bsetInexactRepeating\s*\(|\bsetWindow\s*\(/,
      topics: ["background", "alarm", "periodic", "battery"]
    },
    {
      signal: "exact_alarm_permission_request",
      api: "Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM",
      pattern: /\bACTION_REQUEST_SCHEDULE_EXACT_ALARM\b|android\.settings\.REQUEST_SCHEDULE_EXACT_ALARM/,
      topics: ["background", "alarm", "special_access"]
    },
    {
      signal: "jobscheduler_schedule",
      api: "JobScheduler",
      pattern: /\bJobScheduler\b|\bJobInfo\.Builder\b|\bJobService\b|\bjobScheduler\.schedule\s*\(/,
      topics: ["background", "jobscheduler", "constraints"]
    },
    {
      signal: "foreground_service_start",
      api: "startForegroundService",
      pattern: /\bstartForegroundService\s*\(|\bstartForeground\s*\(|\bServiceCompat\.startForeground\s*\(/,
      topics: ["background", "foreground_service", "notification"]
    },
    {
      signal: "battery_optimization_exemption",
      api: "PowerManager",
      pattern: /\bREQUEST_IGNORE_BATTERY_OPTIMIZATIONS\b|\bisIgnoringBatteryOptimizations\s*\(|\bACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS\b/,
      topics: ["background", "battery", "special_access"]
    },
    {
      signal: "boot_reschedule_source",
      api: "BOOT_COMPLETED",
      pattern: /\bBOOT_COMPLETED\b|\bLOCKED_BOOT_COMPLETED\b|\bMY_PACKAGE_REPLACED\b/,
      topics: ["background", "boot", "reschedule"]
    }
  ];
  checks.forEach((check) => {
    if (!check.pattern.test(line)) return;
    signals.push({
      signal: check.signal,
      api: check.api,
      pattern: check.signal,
      topics: check.topics
    });
  });
  return signals;
}

function scanAndroidMediaUsage(facts, relative, lines) {
  const normalized = normalizeRelative(relative).toLowerCase();
  const ext = path.extname(normalized);
  if (![".java", ".kt", ".kts", ".xml"].includes(ext)) return;
  lines.forEach((line, index) => {
    const text = String(line || "");
    const signals = androidMediaSourceSignals(text);
    signals.forEach((signal) => {
      addAndroidMediaSignal(facts, {
        kind: "source_media_call",
        signal: signal.signal,
        api: signal.api,
        name: signal.api,
        sourcePattern: signal.pattern,
        file: relative,
        line: index + 1,
        excerpt: text.trim().slice(0, 180),
        topics: signal.topics || []
      });
    });
  });
}

function androidMediaSourceSignals(text) {
  const signals = [];
  const line = String(text || "");
  const checks = [
    {
      signal: "camera_image_capture_intent",
      api: "MediaStore.ACTION_IMAGE_CAPTURE",
      pattern: /\bMediaStore\.ACTION_IMAGE_CAPTURE\b|\bACTION_IMAGE_CAPTURE\b|android\.media\.action\.IMAGE_CAPTURE/,
      topics: ["camera", "capture", "intent"]
    },
    {
      signal: "camera_video_capture_intent",
      api: "MediaStore.ACTION_VIDEO_CAPTURE",
      pattern: /\bMediaStore\.ACTION_VIDEO_CAPTURE\b|\bACTION_VIDEO_CAPTURE\b|android\.media\.action\.VIDEO_CAPTURE/,
      topics: ["camera", "video", "capture", "intent"]
    },
    {
      signal: "legacy_media_pick_intent",
      api: "Intent.ACTION_PICK",
      pattern: /\bIntent\.ACTION_PICK\b|\bACTION_PICK\b|android\.intent\.action\.PICK/,
      topics: ["media", "gallery", "intent"]
    },
    {
      signal: "get_content_media_picker",
      api: "Intent.ACTION_GET_CONTENT",
      pattern: /\bIntent\.ACTION_GET_CONTENT\b|\bACTION_GET_CONTENT\b|android\.intent\.action\.GET_CONTENT/,
      topics: ["media", "file", "picker"]
    },
    {
      signal: "open_document_media_picker",
      api: "Intent.ACTION_OPEN_DOCUMENT",
      pattern: /\bIntent\.ACTION_OPEN_DOCUMENT\b|\bACTION_OPEN_DOCUMENT\b|android\.intent\.action\.OPEN_DOCUMENT/,
      topics: ["media", "file", "picker", "document"]
    },
    {
      signal: "activity_result_camera",
      api: "ActivityResultContracts.TakePicture",
      pattern: /\bActivityResultContracts\.(TakePicture|TakePicturePreview|CaptureVideo)\b|\bTakePicturePreview\b|\bCaptureVideo\b/,
      topics: ["camera", "activity_result", "capture"]
    },
    {
      signal: "android_photo_picker",
      api: "ActivityResultContracts.PickVisualMedia",
      pattern: /\bActivityResultContracts\.(PickVisualMedia|PickMultipleVisualMedia)\b|\bPickVisualMediaRequest\b|\bPickVisualMedia\.(ImageOnly|VideoOnly|ImageAndVideo)\b/,
      topics: ["media", "photo_picker", "activity_result"]
    },
    {
      signal: "activity_result_content_picker",
      api: "ActivityResultContracts.GetContent",
      pattern: /\bActivityResultContracts\.(GetContent|GetMultipleContents|OpenDocument|OpenMultipleDocuments)\b|\bGetMultipleContents\b/,
      topics: ["media", "file", "activity_result"]
    },
    {
      signal: "camerax_runtime",
      api: "CameraX",
      pattern: /\bProcessCameraProvider\b|\bPreviewView\b|\bImageCapture\b|\bImageAnalysis\b|\bCameraSelector\b|\bbindToLifecycle\s*\(|\btakePicture\s*\(/,
      topics: ["camera", "camerax", "device_testing"]
    },
    {
      signal: "media_store_access",
      api: "MediaStore",
      pattern: /\bMediaStore\.(Images|Video|Audio|Files)\b|\bMediaStore\b.*\b(EXTERNAL_CONTENT_URI|MediaColumns)\b/,
      topics: ["media", "storage"]
    },
    {
      signal: "media_metadata_exif",
      api: "ExifInterface",
      pattern: /\bExifInterface\b|\bandroidx\.exifinterface\b/,
      topics: ["media", "metadata", "privacy"]
    }
  ];
  checks.forEach((check) => {
    if (!check.pattern.test(line)) return;
    signals.push({
      signal: check.signal,
      api: check.api,
      pattern: check.signal,
      topics: check.topics
    });
  });
  return signals;
}

function scanAndroidDeviceCapabilityUsage(facts, relative, lines) {
  const normalized = normalizeRelative(relative).toLowerCase();
  const ext = path.extname(normalized);
  if (![".java", ".kt", ".kts", ".xml"].includes(ext)) return;
  lines.forEach((line, index) => {
    const text = String(line || "");
    const signals = androidDeviceCapabilitySourceSignals(text);
    signals.forEach((signal) => {
      addAndroidDeviceCapabilitySignal(facts, {
        kind: "source_device_call",
        signal: signal.signal,
        api: signal.api,
        name: signal.api,
        sourcePattern: signal.pattern,
        file: relative,
        line: index + 1,
        excerpt: text.trim().slice(0, 180),
        topics: signal.topics || []
      });
    });
  });
}

function androidDeviceCapabilitySourceSignals(text) {
  const signals = [];
  const line = String(text || "");
  const checks = [
    {
      signal: "bluetooth_adapter_access",
      api: "BluetoothAdapter",
      pattern: /\bBluetoothAdapter\b|\bBluetoothManager\b|\bgetDefaultAdapter\s*\(|\bgetAdapter\s*\(/,
      topics: ["bluetooth", "device_state"]
    },
    {
      signal: "ble_scanner",
      api: "BluetoothLeScanner",
      pattern: /\bBluetoothLeScanner\b|\bScanCallback\b|\bScanFilter\b|\bScanSettings\b|\bstartScan\s*\(/,
      topics: ["bluetooth", "ble", "scan", "permission"]
    },
    {
      signal: "ble_gatt_client",
      api: "BluetoothGatt",
      pattern: /\bBluetoothGatt\b|\bBluetoothGattCallback\b|\bBluetoothGattService\b|\bBluetoothGattCharacteristic\b|\bconnectGatt\s*\(/,
      topics: ["bluetooth", "ble", "gatt", "connection"]
    },
    {
      signal: "classic_bluetooth_socket",
      api: "BluetoothSocket",
      pattern: /\bBluetoothSocket\b|\bBluetoothServerSocket\b|\bcreateRfcommSocketToServiceRecord\s*\(|\blistenUsingRfcommWithServiceRecord\s*\(/,
      topics: ["bluetooth", "classic", "connection"]
    },
    {
      signal: "nfc_adapter_access",
      api: "NfcAdapter",
      pattern: /\bNfcAdapter\b|\bACTION_(NDEF|TECH|TAG)_DISCOVERED\b|\benableReaderMode\s*\(|\bdisableReaderMode\s*\(/,
      topics: ["nfc", "tag", "dispatch"]
    },
    {
      signal: "nfc_tag_tech",
      api: "Nfc tag tech",
      pattern: /\bIsoDep\b|\bNdef\b|\bNdefMessage\b|\bNfcA\b|\bNfcB\b|\bandroid\.nfc\.Tag\b|\bTag\s+\w+\s*=|\bMifare(Classic|Ultralight)\b/,
      topics: ["nfc", "tag", "tech"]
    },
    {
      signal: "barcode_scanner_runtime",
      api: "BarcodeScanner",
      pattern: /\bBarcodeScanning\b|\bBarcodeScanner\b|\bBarcodeScannerOptions\b|\bcom\.google\.mlkit\.vision\.barcode\b|\bIntentIntegrator\b|\bIntentResult\b|\bDecoratedBarcodeView\b|\bBarcodeView\b|\bjourneyapps\.barcodescanner\b|\bcom\.google\.zxing\b/,
      topics: ["barcode", "camera", "device_testing"]
    }
  ];
  checks.forEach((check) => {
    if (!check.pattern.test(line)) return;
    signals.push({
      signal: check.signal,
      api: check.api,
      pattern: check.signal,
      topics: check.topics
    });
  });
  return signals;
}

function scanAndroidSecurityUsage(facts, relative, lines) {
  const normalized = normalizeRelative(relative).toLowerCase();
  const ext = path.extname(normalized);
  if (![".java", ".kt", ".kts", ".xml"].includes(ext)) return;
  lines.forEach((line, index) => {
    const text = String(line || "");
    const signals = androidSecuritySourceSignals(text);
    signals.forEach((signal) => {
      addAndroidSecuritySignal(facts, {
        kind: "source_security_call",
        signal: signal.signal,
        api: signal.api,
        name: signal.api,
        sourcePattern: signal.pattern,
        file: relative,
        line: index + 1,
        excerpt: text.trim().slice(0, 180),
        topics: signal.topics || []
      });
    });
  });
}

function androidSecuritySourceSignals(text) {
  const signals = [];
  const line = String(text || "");
  const checks = [
    {
      signal: "biometric_prompt_auth",
      api: "BiometricPrompt",
      pattern: /\bBiometricPrompt\b|\bBiometricPrompt\.PromptInfo\b|\bauthenticate\s*\(.*CryptoObject|\bCryptoObject\b/,
      topics: ["biometric", "authentication", "user_presence"]
    },
    {
      signal: "biometric_manager_check",
      api: "BiometricManager",
      pattern: /\bBiometricManager\b|\bcanAuthenticate\s*\(|\bAuthenticators\.(BIOMETRIC_STRONG|BIOMETRIC_WEAK|DEVICE_CREDENTIAL)\b/,
      topics: ["biometric", "capability_check", "fallback"]
    },
    {
      signal: "legacy_fingerprint_auth",
      api: "FingerprintManager",
      pattern: /\bFingerprintManager\b|\bFingerprintManagerCompat\b|\bUSE_FINGERPRINT\b/,
      topics: ["biometric", "fingerprint", "legacy"]
    },
    {
      signal: "android_keystore_access",
      api: "AndroidKeyStore",
      pattern: /\bAndroidKeyStore\b|\bKeyStore\.getInstance\s*\(\s*["']AndroidKeyStore["']\s*\)/,
      topics: ["keystore", "key_management", "secret_storage"]
    },
    {
      signal: "keystore_key_generation",
      api: "KeyGenParameterSpec",
      pattern: /\bKeyGenParameterSpec\b|\bKeyGenParameterSpec\.Builder\b|\bKeyProperties\b|\bKeyGenerator\.getInstance\s*\(/,
      topics: ["keystore", "key_generation", "crypto"]
    },
    {
      signal: "user_auth_bound_key",
      api: "setUserAuthenticationRequired",
      pattern: /\bsetUserAuthenticationRequired\s*\(\s*true\s*\)|\bsetUserAuthenticationParameters\s*\(|\bsetInvalidatedByBiometricEnrollment\s*\(/,
      topics: ["keystore", "biometric", "user_presence"]
    },
    {
      signal: "encrypted_shared_preferences",
      api: "EncryptedSharedPreferences",
      pattern: /\bEncryptedSharedPreferences\b|\bMasterKey\b|\bMasterKeys\b|\bsecurity\.crypto\b/,
      topics: ["secure_storage", "preferences", "keystore"]
    },
    {
      signal: "custom_crypto_primitive",
      api: "JCA cryptography",
      pattern: /\bCipher\.getInstance\s*\(|\bSignature\.getInstance\s*\(|\bMac\.getInstance\s*\(|\bMessageDigest\.getInstance\s*\(/,
      topics: ["crypto", "algorithm", "compatibility"]
    },
    {
      signal: "tink_crypto_runtime",
      api: "Tink",
      pattern: /\bAndroidKeysetManager\b|\bTinkConfig\b|\bAeadConfig\b|\bKeysetHandle\b|\bcom\.google\.crypto\.tink\b/,
      topics: ["crypto", "keyset", "third_party_sdk"]
    }
  ];
  checks.forEach((check) => {
    if (!check.pattern.test(line)) return;
    signals.push({
      signal: check.signal,
      api: check.api,
      pattern: check.signal,
      topics: check.topics
    });
  });
  return signals;
}

function scanAndroidIapValidationUsage(facts, relative, lines) {
  const normalized = normalizeRelative(relative).toLowerCase();
  const ext = path.extname(normalized);
  if (![".java", ".kt", ".kts"].includes(ext)) return;
  lines.forEach((line, index) => {
    const text = String(line || "");
    const signals = androidIapValidationSourceSignals(text);
    signals.forEach((signal) => {
      addIapValidationSignal(facts, {
        signal: signal.signal,
        api: signal.api,
        file: relative,
        line: index + 1,
        excerpt: text.trim().slice(0, 180),
        topics: signal.topics || ["iap"],
        action: iapValidationSignalAction(signal.signal)
      });
    });
  });
}

function scanArktsIapValidationUsage(facts, relative, lines) {
  const normalized = normalizeRelative(relative).toLowerCase();
  if (!isArktsSourceFile(normalized, lines)) return;
  lines.forEach((line, index) => {
    const text = String(line || "");
    const signals = arktsIapValidationSourceSignals(text);
    signals.forEach((signal) => {
      addIapValidationSignal(facts, {
        signal: signal.signal,
        api: signal.api,
        sourceLanguage: "arkts",
        file: relative,
        line: index + 1,
        excerpt: text.trim().slice(0, 180),
        topics: signal.topics || ["iap", "payment", "arkts"],
        action: iapValidationSignalAction(signal.signal)
      });
    });
  });
}

function arktsIapValidationSourceSignals(text) {
  const line = String(text || "");
  const checks = [
    {
      signal: "iap_sdk_runtime",
      api: "ArkTS IAPKit runtime",
      pattern: /@kit\.IAPKit|\biap\./i,
      topics: ["iap", "arkts"]
    },
    {
      signal: "iap_product_order_context",
      api: "IAP product/order context",
      pattern: /\b(productId|productIds|productType|productGroup|orderId|merchantOrder|developerPayload|sku|subscription)\b/i,
      topics: ["iap", "product", "order", "arkts"]
    },
    {
      signal: "iap_purchase_request",
      api: "createPurchase/requestPurchase",
      pattern: /\b(createPurchase|requestPurchase|purchaseProduct|startPurchase)\s*\(/i,
      topics: ["iap", "purchase_flow", "arkts"]
    },
    {
      signal: "purchase_result_handling",
      api: "IAP purchase result handling",
      pattern: /\b(purchaseResult|purchaseState|resultCode|returnCode|errCode|orderStatus|purchaseStatus|PaymentResult|IapResult)\b|\bhandle(?:Arkts|Harmony)?(?:Iap|IAP|Purchase|Order)(?:Result|Status|Error)\s*\(/i,
      topics: ["iap", "purchase_result", "arkts"]
    },
    {
      signal: "purchase_finalization",
      api: "confirm/consume/finish purchase",
      pattern: /\b(confirmPurchase|finishPurchase|consumePurchase|consumeOwnedPurchase|completePurchase|acknowledgePurchase)\s*\(/i,
      topics: ["iap", "purchase_finalization", "arkts"]
    },
    {
      signal: "purchase_token_or_order_id",
      api: "purchase token/order id binding",
      pattern: /\b(purchaseToken|purchaseData|purchaseId|receipt|receiptData|orderId|tradeNo|transactionId|developerPayload)\b/i,
      topics: ["iap", "receipt_token", "order", "arkts"]
    },
    {
      signal: "server_verification",
      api: "server purchase verification",
      pattern: /\bverify(?:Arkts|Harmony)?(?:Iap|IAP|Purchase|Receipt|Order)\w*\b|\bvalidate(?:Arkts|Harmony)?(?:Iap|IAP|Purchase|Receipt|Order)\w*\b|\breceiptVerification\b|\bserver.*(?:iap|purchase|receipt|order).*verif|\bbackend.*(?:iap|purchase|receipt|order).*valid/i,
      topics: ["iap", "server_verification", "arkts"]
    },
    {
      signal: "restore_purchase",
      api: "restore/query owned purchases",
      pattern: /\b(restorePurchases?|restoreSubscriptions?|obtainOwnedPurchases?|queryOwnedPurchases?|queryPurchases?|obtainPurchaseHistory|purchaseHistory)\b/i,
      topics: ["iap", "restore_purchase", "arkts"]
    },
    {
      signal: "entitlement_grant",
      api: "entitlement grant",
      pattern: /\bgrantEntitlement\b|\bdeliverEntitlement\b|\bfulfill(?:Purchase|Order)\b|\bunlockPremium\b|\bactivateSubscription\b|权益|发放/i,
      topics: ["iap", "entitlement", "arkts"]
    },
    {
      signal: "refund_subscription_governance",
      api: "refund/subscription governance",
      pattern: /\b(refund|refunds|renewal|cancelSubscription|revokeEntitlement|expireSubscription|subscriptionStatus|subscriptionRenewal|subscriptionCancel(?:lation)?|subscriptionExpire|subscriptionGovernance|subscriptionRefund)\b/i,
      topics: ["iap", "refund", "subscription", "arkts"]
    },
    {
      signal: "iap_matrix_test_evidence",
      api: "IAP sandbox/device matrix",
      pattern: /\b(iapSandboxMatrix|iapPurchaseMatrix|purchaseAcceptanceMatrix|refundRestoreMatrix|sandboxAccountMatrix|targetIapMatrix|iapAcceptanceMatrix)\b/i,
      topics: ["iap", "device_testing", "sandbox", "arkts"]
    }
  ];
  return checks
    .filter((check) => check.pattern.test(line))
    .map((check) => ({
      signal: check.signal,
      api: check.api,
      topics: check.topics
    }));
}

function androidIapValidationSourceSignals(text) {
  const line = String(text || "");
  const checks = [
    {
      signal: "billing_client_runtime",
      api: "BillingClient",
      pattern: /\bBillingClient\b|com\.android\.billingclient\.api/i,
      topics: ["iap", "billing_client"]
    },
    {
      signal: "purchase_listener",
      api: "PurchasesUpdatedListener",
      pattern: /\bPurchasesUpdatedListener\b|\bonPurchasesUpdated\s*\(/,
      topics: ["iap", "purchase_callback"]
    },
    {
      signal: "launch_billing_flow",
      api: "launchBillingFlow",
      pattern: /\blaunchBillingFlow\s*\(/,
      topics: ["iap", "purchase_flow"]
    },
    {
      signal: "query_purchase_state",
      api: "queryPurchasesAsync",
      pattern: /\bqueryPurchasesAsync\s*\(|\bqueryPurchaseHistoryAsync\s*\(/,
      topics: ["iap", "restore_purchase"]
    },
    {
      signal: "acknowledge_purchase",
      api: "acknowledgePurchase",
      pattern: /\backnowledgePurchase\s*\(|\bAcknowledgePurchaseParams\b/,
      topics: ["iap", "purchase_finalization"]
    },
    {
      signal: "consume_purchase",
      api: "consumeAsync",
      pattern: /\bconsumeAsync\s*\(|\bConsumeParams\b/,
      topics: ["iap", "purchase_finalization"]
    },
    {
      signal: "purchase_token",
      api: "purchaseToken",
      pattern: /\bgetPurchaseToken\s*\(|\bpurchaseToken\b|\bpurchase\.purchaseToken\b/i,
      topics: ["iap", "receipt_token"]
    },
    {
      signal: "server_verification",
      api: "server_purchase_verification",
      pattern: /\bverify(?:Purchase|Receipt|Order)\w*\b|\bvalidate(?:Purchase|Receipt|Order)\w*\b|\breceiptVerification\b|\bserver.*(?:purchase|receipt|order).*verif|\bbackend.*(?:purchase|receipt|order).*valid/i,
      topics: ["iap", "server_verification"]
    },
    {
      signal: "restore_purchase",
      api: "restorePurchases",
      pattern: /\brestorePurchases?\b|\brestoreSubscriptions?\b|\bqueryPurchaseHistoryAsync\s*\(/i,
      topics: ["iap", "restore_purchase"]
    },
    {
      signal: "entitlement_grant",
      api: "grantEntitlement",
      pattern: /\bgrantEntitlement\b|\bdeliverEntitlement\b|\bfulfill(?:Purchase|Order)\b|\bunlockPremium\b|\bactivateSubscription\b|权益|发放/,
      topics: ["iap", "entitlement"]
    }
  ];
  return checks
    .filter((check) => check.pattern.test(line))
    .map((check) => ({
      signal: check.signal,
      api: check.api,
      topics: check.topics
    }));
}

function addIapValidationSignal(facts, item) {
  facts.iapValidationSignals.push(item);
  addEvidence(facts, "commercial.iap_validation_signal", item.file, item.line, item.excerpt || item.api || item.signal, `检测到 IAP 购买闭环信号 ${item.signal}`, {
    signal: item.signal,
    api: item.api,
    sourceLanguage: item.sourceLanguage || "android",
    arktsApiUsage: item.arktsApiUsage || null,
    topics: item.topics || [],
    action: item.action || iapValidationSignalAction(item.signal)
  });
}

function iapValidationSignalAction(signal) {
  const actions = {
    iap_sdk_runtime: "核对 ArkTS IAPKit 初始化、异常码、账号/沙盒环境和平台能力边界",
    iap_product_order_context: "核对商品 ID、订阅周期、订单号、开发者透传字段和商品权益映射",
    iap_purchase_request: "核对 ArkTS createPurchase/requestPurchase 发起路径、商品 ID、沙盒账号和用户取消路径",
    purchase_result_handling: "核对购买结果、取消、失败、重复回调和错误码处理",
    purchase_finalization: "核对购买确认、消耗、finish/confirm 调用和超时未确认处理",
    billing_client_runtime: "核对 BillingClient 初始化、连接重试和异常码处理",
    purchase_listener: "核对购买回调是否处理成功、取消、失败和重复回调",
    launch_billing_flow: "核对购买发起路径、商品 ID 和沙盒账号",
    query_purchase_state: "核对恢复购买、订阅状态和幂等发放路径",
    acknowledge_purchase: "核对购买确认和超时未确认处理",
    consume_purchase: "核对消耗型商品的消耗和重复消耗处理",
    purchase_token: "核对 purchaseToken 的服务端校验、存储和脱敏日志策略",
    purchase_token_or_order_id: "核对 purchaseToken、receipt、orderId 或 transactionId 的服务端校验、存储和脱敏策略",
    server_verification: "核对服务端票据校验、回调幂等和异常重试",
    restore_purchase: "核对恢复购买、换机和重装后的权益恢复",
    entitlement_grant: "核对权益发放、撤销、退款和补偿路径",
    refund_subscription_governance: "核对退款、订阅续费/取消、权益撤销和客服补偿路径",
    iap_matrix_test_evidence: "核对 IAP 沙盒账号、目标真机、弱网、失败/取消、退款和恢复购买矩阵记录"
  };
  return actions[signal] || "核对 IAP 购买闭环和沙盒验收证据";
}

function analyzeIapValidationIssues(facts) {
  const dependencies = (facts.dependencyDetails || []).filter(isAndroidBillingClientDependency);
  const signals = facts.iapValidationSignals || [];
  const androidSignals = signals.filter((item) => (item.sourceLanguage || "android") !== "arkts");
  const arktsSignals = signals.filter((item) => item.sourceLanguage === "arkts");
  const androidPresentSignals = unique(androidSignals.map((item) => item.signal).filter(Boolean));
  const androidClosureSignals = [
    "acknowledge_purchase",
    "consume_purchase",
    "purchase_token",
    "server_verification",
    "restore_purchase",
    "entitlement_grant"
  ];
  const issues = [];
  if (dependencies.length > 0 && !androidClosureSignals.some((signal) => androidPresentSignals.includes(signal))) {
    dependencies.forEach((dependency) => {
      const issue = {
        type: "missing_purchase_closure_evidence",
        sourceLanguage: "android",
        dependency: dependency.name,
        matrixId: dependency.matrixId || "",
        vendor: dependency.vendor || "",
        requiredSignals: androidClosureSignals,
        presentSignals: androidPresentSignals,
        signals: androidSignals.map(iapValidationSignalSummary),
        evidence: {
          file: dependency.file,
          line: dependency.line,
          excerpt: dependency.name
        },
        action: "补充或指向购买确认、消耗、purchaseToken、服务端校验、恢复购买或权益发放的本地证据，并跑通 IAP 沙盒验收"
      };
      addEvidence(facts, "commercial.iap_validation_missing", dependency.file, dependency.line, dependency.name, "BillingClient 依赖缺少本地购买闭环证据", {
        type: issue.type,
        sourceLanguage: issue.sourceLanguage,
        dependency: issue.dependency,
        matrixId: issue.matrixId,
        vendor: issue.vendor,
        requiredSignals: issue.requiredSignals,
        presentSignals: issue.presentSignals,
        signals: issue.signals,
        action: issue.action
      });
      issues.push(issue);
    });
  }

  const arktsIapUsages = (facts.arktsApiUsages || []).filter((item) => item.category === "iap");
  if (arktsIapUsages.length > 0) {
    const arktsRequiredSignals = [
      "purchase_result_handling",
      "purchase_finalization",
      "purchase_token_or_order_id",
      "server_verification",
      "restore_purchase",
      "entitlement_grant",
      "refund_subscription_governance",
      "iap_matrix_test_evidence"
    ];
    const arktsPresentSignals = unique(arktsSignals.map((item) => item.signal).filter(Boolean));
    if (!hasArktsIapClosureEvidence(arktsPresentSignals)) {
      const target = arktsIapValidationTarget(arktsIapUsages);
      const triggeringSignals = arktsIapUsages.map((item) => ({
        kind: "arkts_api",
        signal: item.apiKind === "call" ? "iap_purchase_request" : "iap_sdk_runtime",
        api: item.symbol || item.module || "ArkTS IAP API",
        sourceLanguage: "arkts",
        topics: item.topics || [],
        file: item.file || "",
        line: item.line || 1,
        excerpt: item.excerpt || "",
        arktsApiUsage: iapArktsUsageSummary(item)
      }));
      const issue = {
        type: "missing_arkts_iap_closure_evidence",
        sourceLanguage: "arkts",
        arktsApiUsage: iapArktsUsageSummary(target),
        requiredSignals: arktsRequiredSignals,
        requiredPattern: "one purchase result or token/order signal plus one finalization/server verification signal plus one restore/entitlement/refund/matrix signal",
        presentSignals: arktsPresentSignals,
        signals: arktsSignals.map(iapValidationSignalSummary),
        triggeringSignals,
        evidence: {
          file: target.file,
          line: target.line || 1,
          excerpt: target.excerpt || target.symbol || target.module || "ArkTS IAP API"
        },
        action: "补充或指向 ArkTS IAP 购买闭环证据：商品/订单上下文、购买结果处理、确认/消耗/finish、purchaseToken/orderId 服务端校验、权益发放、恢复购买、退款订阅治理和 IAP 沙盒/目标真机矩阵"
      };
      addEvidence(facts, "arkts.iap_validation_missing", issue.evidence.file, issue.evidence.line, issue.evidence.excerpt, "ArkTS IAP 缺少本地购买闭环证据", {
        type: issue.type,
        sourceLanguage: issue.sourceLanguage,
        arktsApiUsage: issue.arktsApiUsage,
        requiredSignals: issue.requiredSignals,
        requiredPattern: issue.requiredPattern,
        presentSignals: issue.presentSignals,
        signals: issue.signals,
        triggeringSignals: issue.triggeringSignals,
        action: issue.action
      });
      issues.push(issue);
    }
  }
  return issues;
}

function hasArktsIapClosureEvidence(presentSignals) {
  const set = new Set(presentSignals || []);
  const hasResultOrToken = [
    "purchase_result_handling",
    "purchase_token_or_order_id"
  ].some((signal) => set.has(signal));
  const hasVerification = [
    "purchase_finalization",
    "server_verification"
  ].some((signal) => set.has(signal));
  const hasLifecycle = [
    "restore_purchase",
    "entitlement_grant",
    "refund_subscription_governance",
    "iap_matrix_test_evidence"
  ].some((signal) => set.has(signal));
  return hasResultOrToken && hasVerification && hasLifecycle;
}

function arktsIapValidationTarget(usages) {
  return (usages || []).slice().sort((a, b) => {
    const rankA = arktsIapValidationPriority(a);
    const rankB = arktsIapValidationPriority(b);
    if (rankA !== rankB) return rankA - rankB;
    return (a.line || 0) - (b.line || 0);
  })[0] || {};
}

function arktsIapValidationPriority(item) {
  const text = `${item?.module || ""} ${item?.symbol || ""} ${item?.excerpt || ""}`;
  if (/createPurchase|requestPurchase|purchaseProduct|startPurchase/i.test(text)) return 1;
  if (/consumePurchase|confirmPurchase|finishPurchase|obtainOwnedPurchase|restore/i.test(text)) return 2;
  if (/IAPKit|iap/i.test(text)) return 3;
  if (item?.apiKind === "call") return 4;
  return 9;
}

function iapValidationSourceLanguage(item) {
  return item.sourceLanguage === "arkts" ? "arkts" : (item.sourceLanguage || "android");
}

function iapValidationSignalSummary(item) {
  return {
    signal: item.signal || "",
    api: item.api || "",
    sourceLanguage: iapValidationSourceLanguage(item),
    arktsApiUsage: item.arktsApiUsage || null,
    file: item.file || "",
    line: item.line || 1,
    excerpt: item.excerpt || "",
    topics: item.topics || [],
    action: item.action || iapValidationSignalAction(item.signal)
  };
}

function isAndroidBillingClientDependency(item) {
  const name = String(item?.name || "");
  return item?.kind === "iap" && (
    item.matrixId === "google-play-billing" ||
    /com\.android\.billingclient:billing|billingclient|billing-ktx/i.test(name)
  );
}

function scanAndroidAccountAuthValidationUsage(facts, relative, lines) {
  const normalized = normalizeRelative(relative).toLowerCase();
  const ext = path.extname(normalized);
  const isAndroidSource = [".java", ".kt", ".kts"].includes(ext);
  const isArktsSource = isArktsSourceFile(normalized, lines);
  if (!isAndroidSource && !isArktsSource) return;
  const sourceLanguage = isArktsSource ? "arkts" : "android";
  lines.forEach((line, index) => {
    const text = String(line || "");
    const signals = accountAuthValidationSourceSignals(text);
    signals.forEach((signal) => {
      addAccountAuthValidationSignal(facts, {
        signal: signal.signal,
        api: signal.api,
        sourceLanguage,
        file: relative,
        line: index + 1,
        excerpt: text.trim().slice(0, 180),
        topics: signal.topics || ["account"],
        action: accountAuthValidationSignalAction(signal.signal)
      });
    });
  });
}

function isArktsSourceFile(normalizedRelative, lines) {
  const ext = path.extname(normalizedRelative);
  if (!ARKTS_SOURCE_EXTENSIONS.has(ext)) return false;
  if (ext === ".ets" || normalizedRelative.includes("/ets/")) return true;
  return (lines || []).some((line) => /['"]@(?:ohos|kit)[^'"]+['"]/.test(String(line || "")));
}

function accountAuthValidationSourceSignals(text) {
  const line = String(text || "");
  const checks = [
    {
      signal: "account_sdk_runtime",
      api: "Account sign-in SDK",
      pattern: /\bGoogleSignIn(?:Client|Options|Account)?\b|\bFirebaseAuth\b|\bCredentialManager\b|\bGetCredentialRequest\b|\bGetGoogleIdOption\b|\bGoogleIdTokenCredential\b|\bHuaweiIdAuth\b|\bAccountAuthManager\b|\bLoginManager\b|\bHuaweiIDProvider\b|\bAuthenticationController\b|\bcreateLoginWithHuaweiIDRequest\s*\(|\bexecuteRequest\s*\(/,
      topics: ["account", "identity_provider"]
    },
    {
      signal: "oauth_callback_handler",
      api: "OAuth callback",
      pattern: /\bhandleSignInResult\b|\bonActivityResult\s*\(|\bonNewIntent\s*\(|\bredirectUri\b|\bcallbackUri\b|\bOAuthRedirect\b/i,
      topics: ["account", "oauth_callback"]
    },
    {
      signal: "id_token_or_auth_code",
      api: "idToken/authCode",
      pattern: /\bgetIdToken\s*\(|\bidToken\b|\bGoogleIdTokenCredential\b|\bserverAuthCode\b|\bgetServerAuthCode\s*\(|\bauth(?:orization)?Code\b|\boidc\b|\bopenid\b|\bIDToken\b|\bauthorizationCode\b/i,
      topics: ["account", "token"]
    },
    {
      signal: "access_token",
      api: "accessToken",
      pattern: /\bgetAccessToken\s*\(|\baccessToken\b|\bAccessToken\b|\bOAuthToken\b/i,
      topics: ["account", "token"]
    },
    {
      signal: "session_persistence",
      api: "accountSession",
      pattern: /\bsaveAccountSession\b|\bsaveAuthSession\b|\baccountSession\b|\bauthSession\b|\boauthSession\b|\bsessionStore\b|\brefreshToken\b|\bgetRefreshToken\s*\(|\bsetAuthToken\s*\(|\bupdateSession\b|\bstoreAccountSession\b|\bpersistAccountSession\b/i,
      topics: ["account", "session"]
    },
    {
      signal: "backend_verification",
      api: "backend_token_verification",
      pattern: /\bverify(?:Google)?(?:IdToken|AuthCode|AccessToken|OAuth|Login|Session)\w*\b|\bvalidate(?:IdToken|AuthCode|AccessToken|OAuth|Login|Session)\w*\b|\bserver.*(?:token|auth|login|session).*verif|\bbackend.*(?:token|auth|login|session).*valid/i,
      topics: ["account", "server_verification"]
    },
    {
      signal: "sign_out",
      api: "signOut",
      pattern: /\bsignOut\s*\(|\blogout\s*\(|\blogOut\s*\(|\bclearAccountSession\s*\(|\bclearAuthSession\s*\(|\bdeleteAccountSession\s*\(/,
      topics: ["account", "logout"]
    },
    {
      signal: "revoke_access",
      api: "revokeAccess",
      pattern: /\brevokeAccess\s*\(|\brevokeAuthorization\s*\(|\brevokeToken\s*\(|\bdisconnectAccount\s*\(|\bcancelAuthorization\s*\(/,
      topics: ["account", "authorization_revocation"]
    }
  ];
  return checks
    .filter((check) => check.pattern.test(line))
    .map((check) => ({
      signal: check.signal,
      api: check.api,
      topics: check.topics
    }));
}

function addAccountAuthValidationSignal(facts, item) {
  facts.accountAuthValidationSignals.push(item);
  addEvidence(facts, "identity.account_auth_validation_signal", item.file, item.line, item.excerpt || item.api || item.signal, `检测到账号登录/OAuth 闭环信号 ${item.signal}`, {
    signal: item.signal,
    api: item.api,
    sourceLanguage: item.sourceLanguage || "",
    topics: item.topics || [],
    action: item.action || accountAuthValidationSignalAction(item.signal)
  });
}

function accountAuthValidationSignalAction(signal) {
  const actions = {
    account_sdk_runtime: "核对账号 SDK 初始化、账号提供方、授权范围和不可用服务回退",
    oauth_callback_handler: "核对 OAuth/登录回跳路由、参数白名单和失败回退",
    id_token_or_auth_code: "核对 ID token/auth code 的服务端交换、校验和脱敏日志策略",
    access_token: "核对 access token 生命周期、刷新、存储和撤销策略",
    session_persistence: "核对 token/session 持久化、刷新、过期和多设备一致性",
    backend_verification: "核对服务端 token/session 校验、异常重试和账号绑定策略",
    sign_out: "核对退出登录后的本地 session、cookie、缓存和服务端会话清理",
    revoke_access: "核对撤销授权、解绑账号和重新授权路径"
  };
  return actions[signal] || "核对账号登录/OAuth 闭环和真机验收证据";
}

function analyzeAccountAuthValidationIssues(facts) {
  const dependencies = (facts.dependencyDetails || []).filter(isAccountAuthDependency);
  const callbacks = (facts.androidDeepLinks || []).filter(isAccountAuthDeepLink);
  const arktsUsages = (facts.arktsApiUsages || []).filter((item) => item.category === "account_auth");
  if (dependencies.length === 0 && callbacks.length === 0 && arktsUsages.length === 0) return [];
  const signals = facts.accountAuthValidationSignals || [];
  const presentSignals = unique(signals.map((item) => item.signal).filter(Boolean));
  const closureSignals = [
    "id_token_or_auth_code",
    "access_token",
    "session_persistence",
    "backend_verification",
    "sign_out",
    "revoke_access"
  ];
  if (closureSignals.some((signal) => presentSignals.includes(signal))) return [];
  const signalSummaries = signals.map(accountAuthValidationSignalSummary);
  const callback = callbacks[0] ? accountAuthCallbackSummary(callbacks[0]) : null;
  const targets = [];
  if (dependencies.length > 0) {
    dependencies.forEach((dependency) => targets.push({ dependency, callback, arktsUsage: null }));
  } else if (callbacks.length > 0) {
    callbacks.forEach((item) => targets.push({ dependency: null, callback: accountAuthCallbackSummary(item), arktsUsage: null }));
  }
  if (arktsUsages.length > 0) {
    const alreadyRepresented = dependencies.length > 0 || callbacks.length > 0;
    if (!alreadyRepresented) {
      targets.push({ dependency: null, callback: null, arktsUsage: arktsUsages[0] });
    }
  }
  return targets.map((target) => {
    const evidence = target.dependency
      ? { file: target.dependency.file, line: target.dependency.line, excerpt: target.dependency.name }
      : target.arktsUsage
        ? { file: target.arktsUsage.file, line: target.arktsUsage.line, excerpt: target.arktsUsage.excerpt || target.arktsUsage.symbol || target.arktsUsage.module || "ArkTS account auth API" }
        : { file: target.callback?.file || "", line: target.callback?.line || 1, excerpt: target.callback?.excerpt || "account auth callback" };
    const issue = {
      type: "missing_account_auth_closure_evidence",
      sourceLanguage: target.arktsUsage ? "arkts" : "android",
      dependency: target.dependency?.name || "",
      matrixId: target.dependency?.matrixId || "",
      vendor: target.dependency?.vendor || "",
      callback: target.callback,
      arktsApiUsage: target.arktsUsage ? accountAuthArktsUsageSummary(target.arktsUsage) : null,
      requiredSignals: closureSignals,
      presentSignals,
      signals: signalSummaries,
      evidence,
      action: "补充或指向 ID token/auth code/access token、token/session、服务端校验、退出登录或撤销授权的本地证据，并跑通账号登录真机验收"
    };
    addEvidence(facts, "identity.account_auth_validation_missing", evidence.file, evidence.line, evidence.excerpt, "账号登录/OAuth 缺少本地闭环证据", {
      type: issue.type,
      dependency: issue.dependency,
      matrixId: issue.matrixId,
      vendor: issue.vendor,
      callback: issue.callback,
      sourceLanguage: issue.sourceLanguage,
      arktsApiUsage: issue.arktsApiUsage,
      requiredSignals: issue.requiredSignals,
      presentSignals: issue.presentSignals,
      signals: issue.signals,
      action: issue.action
    });
    return issue;
  });
}

function accountAuthValidationSignalSummary(item) {
  return {
    signal: item.signal || "",
    api: item.api || "",
    file: item.file || "",
    line: item.line || 1,
    excerpt: item.excerpt || "",
    topics: item.topics || [],
    sourceLanguage: item.sourceLanguage || "",
    action: item.action || accountAuthValidationSignalAction(item.signal)
  };
}

function accountAuthArktsUsageSummary(item) {
  return {
    category: item.category || "",
    capability: item.capability || "",
    apiKind: item.apiKind || "",
    module: item.module || "",
    symbol: item.symbol || "",
    topics: item.topics || [],
    file: item.file || "",
    line: item.line || 1,
    excerpt: item.excerpt || ""
  };
}

function isAccountAuthDependency(item) {
  const name = String(item?.name || "");
  return item?.kind === "account_auth" || isAccountAuthCapabilityText(name, { allowGenericAccount: true, allowGenericAuth: true });
}

function isAccountAuthDeepLink(item) {
  const text = [
    item.scheme,
    item.host,
    item.path,
    item.pathPrefix,
    item.pathPattern,
    item.componentName,
    item.excerpt
  ].join(" ").toLowerCase();
  return /oauth|openid|oidc|auth|login|signin|sign-in|sso|callback|account/.test(text);
}

function accountAuthCallbackSummary(item) {
  return {
    componentName: item.componentName || "",
    scheme: item.scheme || "",
    host: item.host || "",
    path: item.path || "",
    pathPrefix: item.pathPrefix || "",
    pathPattern: item.pathPattern || "",
    file: item.file || "",
    line: item.line || 1,
    excerpt: item.excerpt || ""
  };
}

function scanAndroidNotificationPushValidationUsage(facts, relative, lines) {
  const normalized = normalizeRelative(relative).toLowerCase();
  const ext = path.extname(normalized);
  const isAndroidSource = [".java", ".kt", ".kts"].includes(ext);
  const isArktsSource = isArktsSourceFile(normalized, lines);
  if (!isAndroidSource && !isArktsSource) return;
  const sourceLanguage = isArktsSource ? "arkts" : "android";
  lines.forEach((line, index) => {
    const text = String(line || "");
    const signals = notificationPushValidationSourceSignals(text, sourceLanguage);
    signals.forEach((signal) => {
      addNotificationPushValidationSignal(facts, {
        signal: signal.signal,
        api: signal.api,
        sourceLanguage,
        file: relative,
        line: index + 1,
        excerpt: text.trim().slice(0, 180),
        topics: signal.topics || ["push"],
        action: notificationPushValidationSignalAction(signal.signal)
      });
    });
  });
}

function notificationPushValidationSourceSignals(text, sourceLanguage = "android") {
  const line = String(text || "");
  const checks = [
    {
      signal: "push_runtime",
      api: "Push messaging service",
      pattern: /\bFirebaseMessagingService\b|\bHmsMessageService\b|\bJPushMessageReceiver\b|\bJPushInterface\b|\bRemoteMessage\b|\bcom\.google\.firebase\.messaging\b|\bcn\.jpush\b/i,
      topics: ["push", "sdk_runtime"]
    },
    {
      signal: "push_token",
      api: "push token",
      pattern: /\bonNewToken\s*\(|\bFirebaseMessaging\.getInstance\s*\(\s*\)\.getToken\s*\(|\bgetToken\s*\(\s*\)|\b(?:registration|push|device)Token\b|\bsetAlias\s*\(|\bsetTags\s*\(/i,
      topics: ["push", "token"]
    },
    {
      signal: "token_upload",
      api: "push token upload",
      pattern: /\b(?:upload|register|sync|bind|save|update)PushToken\w*\b|\bsendPushTokenToServer\b|\bpushToken.*(?:server|backend|api)|\b(?:server|backend|api).*pushToken/i,
      topics: ["push", "server_binding"]
    },
    {
      signal: "message_received",
      api: "message receive callback",
      pattern: /\bonMessageReceived\s*\(|\bRemoteMessage\b|\bJPushMessage\b|\bonNotifyMessageArrived\s*\(|\bonMessage\s*\(/i,
      topics: ["push", "message_receive"]
    },
    {
      signal: "notification_channel",
      api: "NotificationChannel",
      pattern: /\bNotificationChannel\b|\bcreateNotificationChannel(?:s)?\s*\(|\bNotificationManager\.IMPORTANCE_|\bNotificationSlot\b|\baddSlot\s*\(|\bsetSlot\s*\(|\bslotId\b/i,
      topics: ["push", "notification_channel"]
    },
    {
      signal: "notification_display",
      api: "Notification display",
      pattern: /\bNotificationCompat\.Builder\b|\bNotification\.Builder\b|\bNotificationManagerCompat\b|\bNotificationManager\b.*\.notify\s*\(|\bshowNotification\s*\(|\bnotificationManager\.publish\s*\(|\bpublish\s*\(\s*(?:notification|request|notificationRequest)?/i,
      topics: ["push", "notification_display"]
    },
    {
      signal: "notification_click",
      api: "notification click routing",
      pattern: /\bsetContentIntent\s*\(|\bsetDeleteIntent\s*\(|\bonNotificationOpened\w*\b|\bonNotifyMessageOpened\s*\(|\bnotificationClick\w*\b|\bclickAction\b|\bWantAgent\b|\bgetWantAgent\s*\(|\bnotificationAction\b|\btapDismissed\b/i,
      topics: ["push", "notification_click"]
    },
    {
      signal: "foreground_background_handling",
      api: "foreground/background push handling",
      pattern: /\bforeground(?:Message|Notification|Push)\w*\b|\bbackground(?:Message|Notification|Push)\w*\b|\bdata payload\b|\bnotification payload\b/i,
      topics: ["push", "lifecycle"]
    },
    {
      signal: "notification_permission_state_handling",
      api: "notification permission state",
      pattern: /\bManifest\.permission\.POST_NOTIFICATIONS\b|\bPOST_NOTIFICATIONS\b|\bareNotificationsEnabled\s*\(|\bNotificationManagerCompat\.from\s*\([^)]*\)\.areNotificationsEnabled\s*\(|\bshouldShowRequestPermissionRationale\s*\(|\b(requestNotificationPermission|handleNotificationsDisabled|notificationsDisabled|notificationPermissionDenied)\w*\b|\bisNotificationEnabled\s*\(|\brequestEnableNotification\s*\(|\bopenNotificationSettings\s*\(|\b1600004\b/i,
      topics: ["push", "permission", "fallback"]
    },
    {
      signal: "token_lifecycle_binding",
      api: "push token lifecycle binding",
      pattern: /\bonNewToken\s*\(|\bdeleteToken\s*\(|\bsubscribeToTopic\s*\(|\bunsubscribeFromTopic\s*\(|\b(removeAlias|deleteAlias|unbindPushToken|refreshPushToken|invalidatePushToken)\w*\b|\btokenExpired\b/i,
      topics: ["push", "token", "lifecycle", "server_binding"]
    },
    {
      signal: "message_dedup_idempotency",
      api: "push message idempotency",
      pattern: /\bgetMessageId\s*\(|\bgetCollapseKey\s*\(|\b(messageId|collapseKey|collapse_key)\b|\b(dedupe|dedup|idempotent|alreadyProcessed|seenMessageIds|processedMessageIds)\w*\b/i,
      topics: ["push", "message_receive", "idempotency"]
    },
    {
      signal: "offline_retry_compensation",
      api: "push offline retry compensation",
      pattern: /\b(push|notification|message)\w*(Retry|Backoff|OfflineQueue|Compensation|Ack|PendingSync)\w*\b|\b(Retry|Backoff|OfflineQueue|Compensation|Ack|PendingSync)\w*(Push|Notification|Message)\w*\b|\benqueueUniqueWork\s*\(\s*["'][^"']*(push|notification|message)[^"']*["']/i,
      topics: ["push", "offline", "retry"]
    },
    {
      signal: "click_payload_validation",
      api: "notification click payload validation",
      pattern: /\bgetIntent\s*\(\s*\)\.getExtras\s*\(|\bPendingIntent\.getActivity\s*\(|\b(validateNotificationPayload|allowedNotificationRoute|notificationRouteWhitelist|sanitizeNotificationParams)\w*\b|\bgetStringExtra\s*\(\s*["'](?:route|notification|push|deeplink|deepLink)/i,
      topics: ["push", "notification_click", "validation"]
    },
    {
      signal: "notification_push_matrix_evidence",
      api: "notification/push target-device matrix",
      pattern: /\b(targetNotificationMatrix|pushDeliveryMatrix|notificationPushMatrix|recordPushDeliveryResult|notificationClickMatrix|pushDeviceMatrix|notificationDeliveryMatrix)\b/i,
      topics: ["push", "device_testing", "matrix"]
    }
  ];
  return checks
    .filter((check) => check.pattern.test(line))
    .map((check) => ({
      signal: check.signal,
      api: check.api,
      topics: sourceLanguage === "arkts" ? unique([...(check.topics || []), "arkts"]) : check.topics
    }));
}

function addNotificationPushValidationSignal(facts, item) {
  facts.notificationPushValidationSignals.push(item);
  const evidenceKind = item.sourceLanguage === "arkts" ? "arkts.notification_push_validation_signal" : "android.notification_push_validation_signal";
  addEvidence(facts, evidenceKind, item.file, item.line, item.excerpt || item.api || item.signal, `检测到通知/推送闭环信号 ${item.signal}`, {
    signal: item.signal,
    api: item.api,
    sourceLanguage: item.sourceLanguage || "android",
    topics: item.topics || [],
    action: item.action || notificationPushValidationSignalAction(item.signal)
  });
}

function notificationPushValidationSignalAction(signal) {
  const actions = {
    push_runtime: "核对推送服务初始化、厂商 SDK 替代和无 GMS/无第三方服务时的降级路径",
    push_token: "核对推送 token 获取、刷新、失效和脱敏日志策略",
    token_upload: "核对 push token 与账号/设备/后端的绑定、解绑和重试策略",
    message_received: "核对前后台消息接收、幂等、去重和业务分发路径",
    notification_channel: "核对通知渠道、重要性、关闭通知后的降级和鸿蒙侧分类映射",
    notification_display: "核对通知样式、展示时机、前台展示和目标真机显示证据",
    notification_click: "核对通知点击跳转、参数白名单、冷启动和重复点击路径",
    foreground_background_handling: "核对前后台、离线、弱网、重试和长时真机验证记录",
    notification_permission_state_handling: "核对通知权限未授权、关闭通知、二次请求和用户可见降级路径",
    token_lifecycle_binding: "核对 token 刷新、解绑、失效、账号/设备绑定和服务端生命周期",
    message_dedup_idempotency: "核对 messageId/collapseKey 去重、重复消息幂等和补偿发放边界",
    offline_retry_compensation: "核对离线、弱网、ack 重试、后端补偿和失败恢复记录",
    click_payload_validation: "核对点击参数校验、路由白名单、冷启动和重复点击防护",
    notification_push_matrix_evidence: "核对目标机型、权限状态、前后台、离线弱网、重复消息和点击跳转矩阵记录"
  };
  return actions[signal] || "核对通知/推送闭环和目标真机验收证据";
}

function analyzeNotificationPushValidationIssues(facts) {
  const notificationSignals = facts.androidNotificationSignals || [];
  if (notificationSignals.length === 0) return [];
  const signals = facts.notificationPushValidationSignals || [];
  const requiredSignals = [
    "push_token",
    "token_upload",
    "message_received",
    "notification_channel",
    "notification_display",
    "notification_click",
    "notification_permission_state_handling",
    "token_lifecycle_binding",
    "message_dedup_idempotency",
    "offline_retry_compensation",
    "click_payload_validation",
    "notification_push_matrix_evidence"
  ];
  const targets = notificationPushValidationTargets(notificationSignals);
  return targets.flatMap((target) => {
    const sourceLanguage = target.sourceLanguage || "android";
    const targetSignals = signals.filter((item) => (item.sourceLanguage || "android") === sourceLanguage);
    const presentSignals = unique(targetSignals.map((item) => item.signal).filter(Boolean));
    if (hasNotificationPushClosureEvidence(presentSignals)) return [];
    const signalSummaries = targetSignals.map(notificationPushValidationSignalSummary);
    const triggeringSignals = notificationSignals
      .filter((item) => (item.sourceLanguage || "android") === sourceLanguage)
      .map(notificationPushTriggerSummary);
    const issue = {
      type: "missing_notification_push_closure_evidence",
      sourceLanguage,
      dependency: target.dependency || "",
      matrixId: target.matrixId || "",
      vendor: target.vendor || "",
      component: target.component || null,
      permission: target.permission || "",
      arktsApiUsage: target.arktsApiUsage || null,
      requiredSignals,
      requiredPattern: "one delivery signal plus one resilience/governance signal plus target-device notification/push matrix evidence",
      presentSignals,
      signals: signalSummaries,
      triggeringSignals,
      evidence: target.evidence,
      action: "补充或指向 push token 获取/上传、消息接收/展示/点击、通知权限关闭降级、token 生命周期、重复消息幂等、离线弱网重试、点击参数校验和目标真机通知/推送矩阵证据"
    };
    const evidenceKind = sourceLanguage === "arkts" ? "arkts.notification_push_validation_missing" : "android.notification_push_validation_missing";
    addEvidence(facts, evidenceKind, issue.evidence.file, issue.evidence.line, issue.evidence.excerpt, "通知/推送缺少本地闭环证据", {
      type: issue.type,
      sourceLanguage: issue.sourceLanguage,
      dependency: issue.dependency,
      matrixId: issue.matrixId,
      vendor: issue.vendor,
      component: issue.component,
      permission: issue.permission,
      arktsApiUsage: issue.arktsApiUsage,
      requiredSignals: issue.requiredSignals,
      requiredPattern: issue.requiredPattern,
      presentSignals: issue.presentSignals,
      signals: issue.signals,
      triggeringSignals: issue.triggeringSignals,
      action: issue.action
    });
    return [issue];
  });
}

function hasNotificationPushClosureEvidence(presentSignals) {
  const set = new Set(presentSignals || []);
  const hasDeliveryClosure = [
    "push_token",
    "token_upload",
    "message_received",
    "notification_channel",
    "notification_display",
    "notification_click"
  ].some((signal) => set.has(signal));
  const hasResilienceClosure = [
    "notification_permission_state_handling",
    "token_lifecycle_binding",
    "message_dedup_idempotency",
    "offline_retry_compensation",
    "click_payload_validation"
  ].some((signal) => set.has(signal));
  return hasDeliveryClosure && hasResilienceClosure && set.has("notification_push_matrix_evidence");
}

function notificationPushValidationTargets(notificationSignals) {
  const arktsSignals = notificationSignals
    .filter((item) => item.kind === "arkts_api" || item.sourceLanguage === "arkts");
  const arktsTargets = [];
  if (arktsSignals.length > 0) {
    const representative = chooseRepresentativeArktsNotificationSignal(arktsSignals);
    arktsTargets.push({
      sourceLanguage: "arkts",
      arktsApiUsage: representative.details?.arktsApiUsage || null,
      evidence: {
        file: representative.file,
        line: representative.line || 1,
        excerpt: representative.excerpt || representative.name || "ArkTS notification API"
      }
    });
  }
  const dependencyTargets = notificationSignals
    .filter((item) => item.kind === "dependency")
    .map((item) => ({
      sourceLanguage: "android",
      dependency: item.name || item.details?.dependency || "",
      matrixId: item.details?.matrixId || "",
      vendor: item.details?.vendor || "",
      evidence: {
        file: item.file,
        line: item.line || 1,
        excerpt: item.excerpt || item.name || "push dependency"
      }
    }));
  if (dependencyTargets.length > 0) return [...dependencyTargets, ...arktsTargets];

  const componentTargets = notificationSignals
    .filter((item) => item.kind === "component")
    .map((item) => ({
      sourceLanguage: "android",
      component: {
        name: item.name || "",
        type: item.details?.componentType || "",
        exported: item.details?.exported || "",
        intentFilters: item.details?.intentFilters || 0
      },
      evidence: {
        file: item.file,
        line: item.line || 1,
        excerpt: item.excerpt || item.name || "push component"
      }
    }));
  if (componentTargets.length > 0) return [...componentTargets, ...arktsTargets];

  const permissionTargets = notificationSignals
    .filter((item) => item.kind === "permission")
    .map((item) => ({
      sourceLanguage: "android",
      permission: item.name || item.details?.permission || "",
      evidence: {
        file: item.file,
        line: item.line || 1,
        excerpt: item.excerpt || item.name || "notification permission"
      }
    }));
  return [...permissionTargets, ...arktsTargets];
}

function chooseRepresentativeArktsNotificationSignal(items) {
  const sorted = (items || []).slice().sort((a, b) => {
    const rankA = arktsNotificationSignalRank(a);
    const rankB = arktsNotificationSignalRank(b);
    if (rankA !== rankB) return rankA - rankB;
    const fileCompare = String(a.file || "").localeCompare(String(b.file || ""));
    if (fileCompare !== 0) return fileCompare;
    return Number(a.line || 1) - Number(b.line || 1);
  });
  return sorted[0] || {};
}

function arktsNotificationSignalRank(item) {
  const usage = item?.details?.arktsApiUsage || {};
  if (usage.apiKind === "call") return 0;
  if (item?.kind === "arkts_api") return 1;
  return 2;
}

function notificationPushArktsUsageSummary(item) {
  return {
    category: item.category || "",
    capability: item.capability || "",
    apiKind: item.apiKind || "",
    module: item.module || "",
    symbol: item.symbol || "",
    topics: item.topics || [],
    file: item.file || "",
    line: item.line || 1,
    excerpt: item.excerpt || ""
  };
}

function notificationPushValidationSignalSummary(item) {
  return {
    signal: item.signal || "",
    api: item.api || "",
    sourceLanguage: item.sourceLanguage || "",
    file: item.file || "",
    line: item.line || 1,
    excerpt: item.excerpt || "",
    topics: item.topics || [],
    action: item.action || notificationPushValidationSignalAction(item.signal)
  };
}

function notificationPushTriggerSummary(item) {
  return {
    kind: item.kind || "",
    signal: item.signal || "",
    sourceLanguage: item.sourceLanguage || "",
    name: item.name || "",
    componentType: item.details?.componentType || "",
    dependency: item.details?.dependency || "",
    permission: item.name || item.details?.permission || "",
    arktsApiUsage: item.details?.arktsApiUsage || null,
    migrationRisk: item.migrationRisk || "",
    file: item.file || "",
    line: item.line || 1,
    excerpt: item.excerpt || ""
  };
}

function scanReactNativeSignals(facts, relative, lines) {
  const normalized = normalizeRelative(relative).toLowerCase();
  const ext = path.extname(normalized);
  const isJsLike = [".js", ".jsx", ".ts", ".tsx"].includes(ext);
  const isNativeLike = [".java", ".kt", ".m", ".mm", ".swift", ".h", ".cpp"].includes(ext);
  if (!isJsLike && !isNativeLike) return;

  const jsBindings = isJsLike ? collectReactNativeJsBindings(lines) : null;
  const nativeContainerName = isNativeLike ? extractNativeContainerName(lines) : "";
  const nativeExportName = isNativeLike ? extractReactNativeExportModuleName(lines) : "";
  const nativeComponentExport = isNativeLike ? extractReactNativeViewManagerExport(lines) : null;
  if (nativeComponentExport) {
    addReactNativeNativeModule(facts, "native_component_export", relative, nativeComponentExport.line, nativeComponentExport.sourceLine, nativeComponentExport.componentName, {
      moduleName: nativeContainerName,
      componentName: nativeComponentExport.componentName,
      exportKind: nativeComponentExport.exportKind
    });
  }

  lines.forEach((line, index) => {
    const lineNumber = index + 1;
    if (isJsLike) {
      if (/\bNativeModules\b/.test(line)) {
        const binding = extractNativeModuleBinding(line);
        const moduleName = binding?.moduleName || extractNativeModulesName(line);
        addReactNativeBridgeUsage(facts, "native_modules", relative, lineNumber, line, moduleName, {
          usageKind: binding ? "module_binding" : "module_reference",
          moduleName: moduleName === "NativeModules" ? "" : moduleName,
          jsIdentifier: binding?.alias || ""
        });
      }
      if (/\bTurboModuleRegistry\b/.test(line)) {
        const binding = extractTurboModuleBinding(line);
        const moduleName = binding?.moduleName || extractQuotedName(line) || "TurboModuleRegistry";
        addReactNativeBridgeUsage(facts, "turbo_module", relative, lineNumber, line, moduleName, {
          usageKind: binding ? "module_binding" : "module_reference",
          moduleName: moduleName === "TurboModuleRegistry" ? "" : moduleName,
          jsIdentifier: binding?.alias || ""
        });
      }
      if (/\brequireNativeComponent\b|codegenNativeComponent\b/.test(line)) {
        const binding = extractNativeComponentBinding(line);
        const componentName = binding?.componentName || extractQuotedName(line) || "native_component";
        addReactNativeBridgeUsage(facts, "native_component", relative, lineNumber, line, componentName, {
          usageKind: binding ? "component_binding" : "component_reference",
          componentName: componentName === "native_component" ? "" : componentName,
          jsIdentifier: binding?.alias || ""
        });
      }
      if (/\bNativeEventEmitter\b/.test(line)) {
        const emitter = extractNativeEventEmitterBinding(line, jsBindings);
        addReactNativeBridgeUsage(facts, "native_event_emitter", relative, lineNumber, line, emitter?.moduleName || "NativeEventEmitter", {
          usageKind: emitter ? "event_emitter_binding" : "event_emitter_reference",
          moduleName: emitter?.moduleName || "",
          jsIdentifier: emitter?.alias || ""
        });
      }
      scanReactNativeJsBridgeDetails(facts, relative, line, lineNumber, jsBindings);
    }

    if (isNativeLike) {
      if (/ReactContextBaseJavaModule|RCTBridgeModule|RCT_EXPORT_MODULE|RCT_EXTERN_MODULE|@ReactModule|TurboModule|NativeModule/i.test(line)) {
        addReactNativeNativeModule(facts, "native_module", relative, lineNumber, line, extractNativeClassOrModuleName(lines, index));
      }
      if (/ReactPackage|TurboReactPackage|createNativeModules/i.test(line)) {
        addReactNativeNativeModule(facts, "react_package", relative, lineNumber, line, extractNativeClassOrModuleName(lines, index));
      }
      if (/RCT_EXPORT_MODULE|RCT_EXTERN_MODULE/i.test(line)) {
        addReactNativeNativeModule(facts, "bridge_module_export", relative, lineNumber, line, extractQuotedName(line) || extractNativeClassOrModuleName(lines, index));
      }
      if (/@ReactMethod\b/i.test(line)) {
        const method = extractJavaReactMethod(lines, index);
        if (method.methodName) {
          const moduleName = nativeContainerName || extractNativeClassOrModuleName(lines, index);
          addReactNativeNativeModule(facts, "native_method", relative, method.line, method.sourceLine, reactNativeNativeMethodName(moduleName, method.methodName), {
            moduleName,
            methodName: method.methodName,
            exportKind: "ReactMethod"
          });
        }
      }
      if (/RCT_(?:EXPORT|REMAP|EXPORT_BLOCKING_SYNCHRONOUS)_METHOD/i.test(line)) {
        const methodName = extractObjcExportedMethodName(line);
        if (methodName) {
          const moduleName = nativeExportName || nativeContainerName || extractNativeClassOrModuleName(lines, index);
          addReactNativeNativeModule(facts, "native_method", relative, lineNumber, line, reactNativeNativeMethodName(moduleName, methodName), {
            moduleName,
            methodName,
            exportKind: "RCT_EXPORT_METHOD"
          });
        }
      }
      const event = extractReactNativeNativeEvent(lines, index);
      if (event.eventName) {
        const moduleName = nativeExportName || nativeContainerName || extractNativeClassOrModuleName(lines, index);
        addReactNativeNativeModule(facts, "native_event", relative, event.line, event.sourceLine, reactNativeNativeMethodName(moduleName, event.eventName), {
          moduleName,
          eventName: event.eventName,
          exportKind: event.exportKind
        });
      }
    }
  });
}

function scanArktsApiUsage(facts, relative, lines) {
  const normalized = normalizeRelative(relative).toLowerCase();
  const ext = path.extname(normalized);
  if (!ARKTS_SOURCE_EXTENSIONS.has(ext)) return;

  const contentHasHarmonyImport = lines.some((line) => /['"]@(?:ohos|kit)[^'"]+['"]/.test(line));
  const sourceLooksArkts = ext === ".ets" || normalized.includes("/ets/") || contentHasHarmonyImport;
  if (!sourceLooksArkts) return;

  lines.forEach((line, index) => {
    const lineNumber = index + 1;
    for (const moduleName of extractArktsImportModules(line)) {
      classifyArktsModule(moduleName).forEach((profile) => {
        addArktsApiUsage(facts, profile, "import", moduleName, relative, lineNumber, line, moduleName);
      });
    }

    if (/^\s*import\b/.test(line)) return;
    classifyArktsCall(line).forEach((profile) => {
      addArktsApiUsage(facts, profile, "call", "", relative, lineNumber, line, extractArktsCallSymbol(line, profile));
    });
  });
}

function extractArktsImportModules(line) {
  const modules = [];
  const text = String(line || "");
  const fromMatches = text.matchAll(/\bfrom\s*["'](@(?:ohos|kit)[^"']+)["']/g);
  for (const match of fromMatches) modules.push(match[1]);
  const sideEffectMatches = text.matchAll(/\bimport\s*["'](@(?:ohos|kit)[^"']+)["']/g);
  for (const match of sideEffectMatches) modules.push(match[1]);
  return modules;
}

function classifyArktsModule(moduleName) {
  return ARKTS_API_PROFILES.filter((profile) => profile.modulePatterns.some((pattern) => pattern.test(moduleName)));
}

function classifyArktsCall(line) {
  return ARKTS_API_PROFILES.filter((profile) => profile.callPatterns.some((pattern) => pattern.test(line)));
}

function extractArktsCallSymbol(line, profile) {
  const text = String(line || "");
  const memberCall = text.match(/\b([A-Za-z_]\w*)\s*\.\s*([A-Za-z_]\w*)\s*(?:<[^>]+>)?\s*\(/);
  if (memberCall) return `${memberCall[1]}.${memberCall[2]}`;
  const constructorCall = text.match(/\bnew\s+([A-Za-z_]\w*)\s*\.\s*([A-Za-z_]\w*)\s*(?:<[^>]+>)?\s*\(/);
  if (constructorCall) return `${constructorCall[1]}.${constructorCall[2]}`;
  for (const pattern of profile.callPatterns) {
    const match = text.match(pattern);
    if (match) return match[0].replace(/\s*\($/, "");
  }
  return profile.category;
}

function addArktsApiUsage(facts, profile, apiKind, moduleName, relative, line, sourceLine, symbol) {
  facts.stacks.push("HarmonyOS");
  facts.capabilities.push(profile.capability);
  const excerpt = String(sourceLine || "").trim().slice(0, 160);
  const details = {
    category: profile.category,
    capability: profile.capability,
    apiKind,
    module: moduleName || "",
    symbol: symbol || "",
    topics: profile.topics.slice()
  };
  const item = {
    ...details,
    file: relative,
    line,
    excerpt
  };
  facts.arktsApiUsages.push(item);
  addEvidence(facts, "arkts.api_usage", relative, line, excerpt, `检测到 ArkTS ${profile.capability} ${apiKind} 使用`, details);
  addEvidence(facts, profile.evidenceKind, relative, line, excerpt, `ArkTS API 暗示能力 ${profile.capability}`, {
    source: "arkts_api",
    capability: profile.capability,
    category: profile.category,
    apiKind,
    module: moduleName || "",
    topics: profile.topics.slice()
  });
  if (profile.category === "push") {
    addAndroidNotificationSignal(facts, {
      kind: "arkts_api",
      signal: "arkts_notification_api",
      name: symbol || moduleName || "ArkTS notification API",
      sourceLanguage: "arkts",
      file: relative,
      line,
      excerpt,
      details: {
        sourceLanguage: "arkts",
        category: profile.category,
        capability: profile.capability,
        apiKind,
        module: moduleName || "",
        symbol: symbol || "",
        topics: profile.topics.slice(),
        arktsApiUsage: notificationPushArktsUsageSummary(item)
      }
    });
  }
  if (profile.category === "webview") {
    addAndroidWebViewSignal(facts, {
      kind: "arkts_api",
      signal: "arkts_webview_api",
      api: symbol || moduleName || "ArkTS WebView/ArkWeb API",
      sourceLanguage: "arkts",
      file: relative,
      line,
      excerpt,
      topics: unique([...(profile.topics || []), "arkts"]),
      migrationRisk: "arkts_webview_api",
      migrationAction: "补齐 ArkTS Web/ArkWeb 页面加载、导航 allowlist、JSBridge、文件选择/下载、cookie/session、安全策略、异常恢复和目标真机验收。",
      details: {
        sourceLanguage: "arkts",
        category: profile.category,
        capability: profile.capability,
        apiKind,
        module: moduleName || "",
        symbol: symbol || "",
        topics: profile.topics.slice(),
        arktsApiUsage: webViewArktsUsageSummary(item)
      }
    });
  }
  if (profile.category === "location") {
    addAndroidLocationSignal(facts, {
      kind: "arkts_api",
      signal: "arkts_location_api",
      api: symbol || moduleName || "ArkTS location API",
      name: symbol || moduleName || "ArkTS location API",
      sourceLanguage: "arkts",
      file: relative,
      line,
      excerpt,
      topics: unique([...(profile.topics || []), "arkts"]),
      migrationRisk: "arkts_location_api",
      migrationAction: "补齐 ArkTS 定位权限授权/拒绝、精确/模糊定位降级、定位服务不可用兜底、结果/错误处理、订阅清理、频率耗电治理和目标真机验收。",
      details: {
        sourceLanguage: "arkts",
        category: profile.category,
        capability: profile.capability,
        apiKind,
        module: moduleName || "",
        symbol: symbol || "",
        topics: profile.topics.slice(),
        arktsApiUsage: locationArktsUsageSummary(item)
      }
    });
  }
  if (profile.category === "media") {
    addAndroidMediaSignal(facts, {
      kind: "arkts_api",
      signal: "arkts_media_picker_api",
      api: symbol || moduleName || "ArkTS camera/media API",
      name: symbol || moduleName || "ArkTS camera/media API",
      sourceLanguage: "arkts",
      file: relative,
      line,
      excerpt,
      topics: unique([...(profile.topics || []), "camera", "picker", "arkts"]),
      migrationRisk: "arkts_media_picker_api",
      migrationAction: "补齐 ArkTS 相机/相册/媒体选择权限授权/拒绝、拍摄/选择结果处理、MIME/大小校验、取消/错误恢复和目标真机验收。",
      details: {
        sourceLanguage: "arkts",
        category: profile.category,
        capability: profile.capability,
        apiKind,
        module: moduleName || "",
        symbol: symbol || "",
        topics: profile.topics.slice(),
        arktsApiUsage: mediaPickerArktsUsageSummary(item)
      }
    });
  }
  if (profile.category === "audio") {
    addAudioMicrophoneSignal(facts, {
      kind: "arkts_api",
      signal: "arkts_audio_microphone_api",
      api: symbol || moduleName || "ArkTS audio/microphone API",
      name: symbol || moduleName || "ArkTS audio/microphone API",
      sourceLanguage: "arkts",
      file: relative,
      line,
      excerpt,
      topics: unique([...(profile.topics || []), "microphone", "arkts"]),
      migrationRisk: "arkts_audio_microphone_api",
      migrationAction: "补齐 ArkTS 麦克风权限授权/拒绝、录音开始/停止、资源释放、文件格式/时长治理、隐私提示、异常恢复和目标真机验收。",
      details: {
        sourceLanguage: "arkts",
        category: profile.category,
        capability: profile.capability,
        apiKind,
        module: moduleName || "",
        symbol: symbol || "",
        topics: profile.topics.slice(),
        arktsApiUsage: audioMicrophoneArktsUsageSummary(item)
      }
    });
  }
  if (profile.category === "network") {
    addNetworkRequestSignal(facts, {
      kind: "arkts_api",
      signal: "arkts_network_request_api",
      api: symbol || moduleName || "ArkTS network request API",
      name: symbol || moduleName || "ArkTS network request API",
      sourceLanguage: "arkts",
      file: relative,
      line,
      excerpt,
      topics: unique([...(profile.topics || []), "arkts"]),
      migrationRisk: "arkts_network_request_api",
      migrationAction: "补齐 ArkTS 网络请求超时、响应码/解析、错误恢复、连接销毁、HTTPS/域名治理、弱网和目标真机验收。",
      details: {
        sourceLanguage: "arkts",
        category: profile.category,
        capability: profile.capability,
        apiKind,
        module: moduleName || "",
        symbol: symbol || "",
        topics: profile.topics.slice(),
        arktsApiUsage: networkRequestArktsUsageSummary(item)
      }
    });
  }
  if (profile.category === "device_capability") {
    addAndroidDeviceCapabilitySignal(facts, {
      kind: "arkts_api",
      signal: arktsDeviceCapabilitySignal(item),
      api: symbol || moduleName || "ArkTS device capability API",
      name: symbol || moduleName || "ArkTS device capability API",
      sourceLanguage: "arkts",
      file: relative,
      line,
      excerpt,
      topics: unique([...(profile.topics || []), ...arktsDeviceCapabilityTopics(item), "arkts"]),
      migrationRisk: arktsDeviceCapabilityMigrationRisk(item),
      migrationAction: arktsDeviceCapabilityMigrationAction(item),
      details: {
        sourceLanguage: "arkts",
        category: profile.category,
        capability: profile.capability,
        apiKind,
        module: moduleName || "",
        symbol: symbol || "",
        topics: profile.topics.slice(),
        arktsApiUsage: deviceCapabilityArktsUsageSummary(item)
      }
    });
  }
  if (profile.category === "iap") {
    addIapValidationSignal(facts, {
      signal: apiKind === "call" ? "iap_purchase_request" : "iap_sdk_runtime",
      api: symbol || moduleName || "ArkTS IAP API",
      sourceLanguage: "arkts",
      file: relative,
      line,
      excerpt,
      topics: unique([...(profile.topics || []), "arkts"]),
      arktsApiUsage: iapArktsUsageSummary(item),
      action: iapValidationSignalAction(apiKind === "call" ? "iap_purchase_request" : "iap_sdk_runtime")
    });
  }
  if (isArktsStorageFileApiUsage(item)) {
    addAndroidStorageSignal(facts, {
      kind: "arkts_api",
      signal: "arkts_storage_file_api",
      name: symbol || moduleName || "ArkTS file/media API",
      sourceLanguage: "arkts",
      file: relative,
      line,
      excerpt,
      topics: unique([...(profile.topics || []), "file", "arkts"]),
      migrationRisk: "arkts_file_media_api",
      migrationAction: "补齐 ArkTS 文件/Picker/媒体库读写、导入导出、MIME/大小校验、取消/失败恢复和目标真机验收。",
      details: {
        sourceLanguage: "arkts",
        category: profile.category,
        capability: profile.capability,
        apiKind,
        module: moduleName || "",
        symbol: symbol || "",
        topics: profile.topics.slice(),
        arktsApiUsage: storageFileArktsUsageSummary(item)
      }
    });
  }
}

function deviceCapabilityArktsUsageSummary(item) {
  return {
    category: item.category || "",
    capability: item.capability || "",
    apiKind: item.apiKind || "",
    module: item.module || "",
    symbol: item.symbol || "",
    topics: item.topics || [],
    file: item.file || "",
    line: item.line || 1,
    excerpt: item.excerpt || ""
  };
}

function arktsDeviceCapabilitySignal(item = {}) {
  const text = `${item.module || ""} ${item.symbol || ""} ${item.excerpt || ""}`;
  if (/\bnfc\b|tag|Ndef|IsoDep/i.test(text)) return "arkts_nfc_api";
  if (/gatt|BLE|ble|startBLEScan|GattClient/i.test(text)) return "arkts_ble_api";
  if (/bluetooth|connection|socket/i.test(text)) return "arkts_bluetooth_api";
  if (/scanBarcode|barcode|ScanKit/i.test(text)) return "arkts_barcode_scan_api";
  return "arkts_device_capability_api";
}

function arktsDeviceCapabilityTopics(item = {}) {
  const text = `${item.module || ""} ${item.symbol || ""} ${item.excerpt || ""}`;
  const topics = ["device"];
  if (/bluetooth|connection|socket/i.test(text)) topics.push("bluetooth");
  if (/gatt|BLE|ble|startBLEScan|GattClient/i.test(text)) topics.push("ble", "scan", "gatt");
  if (/\bnfc\b|tag|Ndef|IsoDep/i.test(text)) topics.push("nfc", "tag");
  if (/scanBarcode|barcode|ScanKit/i.test(text)) topics.push("barcode", "camera");
  return unique(topics);
}

function arktsDeviceCapabilityMigrationRisk(item = {}) {
  const signal = arktsDeviceCapabilitySignal(item);
  if (signal === "arkts_ble_api") return "arkts_ble_runtime";
  if (signal === "arkts_bluetooth_api") return "arkts_bluetooth_runtime";
  if (signal === "arkts_nfc_api") return "arkts_nfc_runtime";
  if (signal === "arkts_barcode_scan_api") return "arkts_barcode_scan_runtime";
  return "arkts_device_capability_runtime";
}

function arktsDeviceCapabilityMigrationAction(item = {}) {
  const risk = arktsDeviceCapabilityMigrationRisk(item);
  if (risk === "arkts_ble_runtime") return "补齐 ArkTS BLE 扫描、过滤、GATT 连接、读写/通知、断连清理、权限和外设矩阵验收。";
  if (risk === "arkts_bluetooth_runtime") return "补齐 ArkTS 蓝牙开关、配对/连接、权限拒绝、系统能力缺失和目标真机/外设验收。";
  if (risk === "arkts_nfc_runtime") return "补齐 ArkTS NFC Tag 发现、技术栈读写、TagLost/BusinessError 恢复、无 NFC 设备降级和卡型矩阵验收。";
  if (risk === "arkts_barcode_scan_runtime") return "补齐 ArkTS 扫码权限、成功/失败/取消、弱光/对焦/横竖屏、相机不可用和目标真机扫码矩阵验收。";
  return "补齐 ArkTS 蓝牙/BLE/NFC/扫码用户触发路径、权限/硬件状态、异常回调和目标真机/外设矩阵验收。";
}

function locationArktsUsageSummary(item) {
  return {
    category: item.category || "",
    capability: item.capability || "",
    apiKind: item.apiKind || "",
    module: item.module || "",
    symbol: item.symbol || "",
    topics: item.topics || [],
    file: item.file || "",
    line: item.line || 1,
    excerpt: item.excerpt || ""
  };
}

function mediaPickerArktsUsageSummary(item) {
  return {
    category: item.category || "",
    capability: item.capability || "",
    apiKind: item.apiKind || "",
    module: item.module || "",
    symbol: item.symbol || "",
    topics: item.topics || [],
    file: item.file || "",
    line: item.line || 1,
    excerpt: item.excerpt || ""
  };
}

function audioMicrophoneArktsUsageSummary(item) {
  return {
    category: item.category || "",
    capability: item.capability || "",
    apiKind: item.apiKind || "",
    module: item.module || "",
    symbol: item.symbol || "",
    topics: item.topics || [],
    file: item.file || "",
    line: item.line || 1,
    excerpt: item.excerpt || ""
  };
}

function networkRequestArktsUsageSummary(item) {
  return {
    category: item.category || "",
    capability: item.capability || "",
    apiKind: item.apiKind || "",
    module: item.module || "",
    symbol: item.symbol || "",
    topics: item.topics || [],
    file: item.file || "",
    line: item.line || 1,
    excerpt: item.excerpt || ""
  };
}

function iapArktsUsageSummary(item) {
  return {
    category: item.category || "",
    capability: item.capability || "",
    apiKind: item.apiKind || "",
    module: item.module || "",
    symbol: item.symbol || "",
    topics: item.topics || [],
    file: item.file || "",
    line: item.line || 1,
    excerpt: item.excerpt || ""
  };
}

function webViewArktsUsageSummary(item) {
  return {
    category: item.category || "",
    capability: item.capability || "",
    apiKind: item.apiKind || "",
    module: item.module || "",
    symbol: item.symbol || "",
    topics: item.topics || [],
    file: item.file || "",
    line: item.line || 1,
    excerpt: item.excerpt || ""
  };
}

function storageFileArktsUsageSummary(item) {
  return {
    category: item.category || "",
    capability: item.capability || "",
    apiKind: item.apiKind || "",
    module: item.module || "",
    symbol: item.symbol || "",
    topics: item.topics || [],
    file: item.file || "",
    line: item.line || 1,
    excerpt: item.excerpt || ""
  };
}

function isArktsStorageFileApiUsage(item) {
  if (!item) return false;
  if (item.category === "file") return true;
  if (item.category !== "media") return false;
  const text = `${item.module || ""} ${item.symbol || ""} ${item.excerpt || ""}`;
  return /photoAccessHelper|PhotoViewPicker|ImagePicker|picker|photo|image|file/i.test(text) &&
    !/getCameraManager|multimedia\.camera|camera\./i.test(text);
}

function detectArktsPermissionGaps(facts) {
  const declared = new Set((facts.permissionDetails || [])
    .filter((item) => (item.platform || "harmonyos") !== "android")
    .map((item) => item.name));
  const declaredPermissions = Array.from(declared).sort();
  const gaps = [];

  (facts.arktsApiUsages || []).forEach((usage) => {
    const missingGroups = arktsPermissionRequirementGroups(usage)
      .filter((group) => !group.permissions.some((permission) => declared.has(permission)));
    missingGroups.forEach((group) => {
      const gap = {
        type: "missing_permission_declaration",
        category: usage.category,
        capability: usage.capability,
        apiKind: usage.apiKind,
        module: usage.module || "",
        symbol: usage.symbol || "",
        expectedPermissions: group.permissions.slice(),
        missingPermissions: group.permissions.filter((permission) => !declared.has(permission)),
        declaredPermissions,
        topics: usage.topics || [],
        file: usage.file,
        line: usage.line,
        excerpt: usage.excerpt,
        message: `ArkTS ${usage.capability} 使用缺少候选权限声明`
      };
      gaps.push(gap);
      addEvidence(facts, "arkts.permission_gap", usage.file, usage.line, usage.excerpt, gap.message, {
        category: gap.category,
        capability: gap.capability,
        apiKind: gap.apiKind,
        module: gap.module,
        symbol: gap.symbol,
        expectedPermissions: gap.expectedPermissions,
        missingPermissions: gap.missingPermissions,
        declaredPermissions: gap.declaredPermissions,
        topics: gap.topics
      });
    });
  });

  return dedupeDetails(gaps, (item) => `${item.category}:${item.expectedPermissions.join("|")}:${item.file}:${item.line}:${item.excerpt}`);
}

function arktsPermissionRequirementGroups(usage) {
  const signal = `${usage.module || ""} ${usage.symbol || ""} ${usage.excerpt || ""}`.toLowerCase();
  if (usage.category === "location") {
    return [{ permissions: ["ohos.permission.LOCATION", "ohos.permission.APPROXIMATELY_LOCATION"] }];
  }
  if (usage.category === "audio") {
    return [{ permissions: ["ohos.permission.MICROPHONE"] }];
  }
  if (usage.category === "network") {
    return [{ permissions: ["ohos.permission.INTERNET"] }];
  }
  if (usage.category !== "media") return [];
  if (/camera|getcameramanager/.test(signal)) {
    return [{ permissions: ["ohos.permission.CAMERA"] }];
  }
  if (/photo|image|picker|getphotoaccesshelper/.test(signal)) {
    return [{ permissions: ["ohos.permission.READ_IMAGEVIDEO"] }];
  }
  return [];
}

function addReactNativeBridgeUsage(facts, type, relative, line, sourceLine, name, details = {}) {
  facts.stacks.push("React Native");
  const excerpt = sourceLine.trim().slice(0, 160);
  const item = {
    type,
    name: name || "",
    file: relative,
    line,
    excerpt
  };
  for (const field of ["usageKind", "moduleName", "methodName", "eventName", "componentName", "jsIdentifier", "emitterName"]) {
    if (details[field]) item[field] = details[field];
  }
  facts.reactNative.bridgeUsages.push(item);
  addEvidence(facts, "react_native.bridge_usage", relative, line, excerpt, `检测到 React Native JS 桥接信号 ${type}`, {
    type,
    name: item.name,
    ...reactNativeOptionalDetails(item)
  });
}

function addReactNativeNativeModule(facts, type, relative, line, sourceLine, name, details = {}) {
  facts.stacks.push("React Native");
  const platform = reactNativeNativePlatform(relative);
  const excerpt = sourceLine.trim().slice(0, 160);
  const item = {
    type,
    platform,
    name: name || path.basename(relative),
    file: relative,
    line,
    excerpt
  };
  for (const field of ["moduleName", "methodName", "eventName", "componentName", "exportKind"]) {
    if (details[field]) item[field] = details[field];
  }
  facts.reactNative.nativeModules.push(item);
  addEvidence(facts, "react_native.native_module", relative, line, excerpt, `检测到 React Native 原生模块信号 ${type}`, {
    type,
    platform,
    name: item.name,
    ...reactNativeOptionalDetails(item)
  });
}

function reactNativeOptionalDetails(item) {
  const details = {};
  for (const field of ["usageKind", "moduleName", "methodName", "eventName", "componentName", "jsIdentifier", "emitterName", "exportKind"]) {
    if (item[field]) details[field] = item[field];
  }
  return details;
}

function reactNativeNativePlatform(file) {
  const normalized = normalizeRelative(file).toLowerCase();
  const ext = path.extname(normalized);
  if (normalized.includes("/ios/") || [".m", ".mm", ".swift"].includes(ext)) return "ios";
  if (normalized.includes("/android/") || [".java", ".kt"].includes(ext)) return "android";
  return "native";
}

function extractNativeModulesName(line) {
  const match = String(line || "").match(/NativeModules\.([A-Za-z0-9_]+)/);
  return match ? match[1] : "NativeModules";
}

function collectReactNativeJsBindings(lines) {
  const bindings = {
    nativeModules: new Map(),
    turboModules: new Map(),
    eventEmitters: new Map(),
    nativeComponents: new Map()
  };

  lines.forEach((line) => {
    const nativeModule = extractNativeModuleBinding(line);
    if (nativeModule) bindings.nativeModules.set(nativeModule.alias, nativeModule.moduleName);

    for (const item of extractNativeModuleDestructuringBindings(line)) {
      bindings.nativeModules.set(item.alias, item.moduleName);
    }

    const turboModule = extractTurboModuleBinding(line);
    if (turboModule) bindings.turboModules.set(turboModule.alias, turboModule.moduleName);

    const nativeComponent = extractNativeComponentBinding(line);
    if (nativeComponent) bindings.nativeComponents.set(nativeComponent.alias, nativeComponent.componentName);

    const eventEmitter = extractNativeEventEmitterBinding(line, bindings);
    if (eventEmitter) bindings.eventEmitters.set(eventEmitter.alias, {
      moduleName: eventEmitter.moduleName,
      targetIdentifier: eventEmitter.targetIdentifier
    });
  });

  return bindings;
}

function scanReactNativeJsBridgeDetails(facts, relative, line, lineNumber, bindings) {
  if (!bindings) return;
  const text = String(line || "");

  for (const match of text.matchAll(/\bNativeModules\.([A-Za-z_$][\w$]*)\.([A-Za-z_$][\w$]*)\s*\(/g)) {
    addReactNativeBridgeUsage(facts, "native_module_method", relative, lineNumber, line, `${match[1]}.${match[2]}`, {
      usageKind: "method_call",
      moduleName: match[1],
      methodName: match[2]
    });
  }

  for (const [alias, moduleName] of bindings.nativeModules.entries()) {
    const pattern = new RegExp(`\\b${escapeRegExp(alias)}\\.([A-Za-z_$][\\w$]*)\\s*\\(`, "g");
    for (const match of text.matchAll(pattern)) {
      addReactNativeBridgeUsage(facts, "native_module_method", relative, lineNumber, line, `${moduleName}.${match[1]}`, {
        usageKind: "method_call",
        moduleName,
        methodName: match[1],
        jsIdentifier: alias
      });
    }
  }

  for (const [alias, moduleName] of bindings.turboModules.entries()) {
    const pattern = new RegExp(`\\b${escapeRegExp(alias)}\\.([A-Za-z_$][\\w$]*)\\s*\\(`, "g");
    for (const match of text.matchAll(pattern)) {
      addReactNativeBridgeUsage(facts, "turbo_module_method", relative, lineNumber, line, `${moduleName}.${match[1]}`, {
        usageKind: "method_call",
        moduleName,
        methodName: match[1],
        jsIdentifier: alias
      });
    }
  }

  for (const [emitterName, emitter] of bindings.eventEmitters.entries()) {
    const pattern = new RegExp(`\\b${escapeRegExp(emitterName)}\\.(addListener|once|emit)\\s*\\(\\s*["']([^"']+)["']`, "g");
    for (const match of text.matchAll(pattern)) {
      addReactNativeBridgeUsage(facts, "native_event_listener", relative, lineNumber, line, `${emitter.moduleName || emitterName}.${match[2]}`, {
        usageKind: match[1],
        moduleName: emitter.moduleName || "",
        eventName: match[2],
        emitterName,
        jsIdentifier: emitterName
      });
    }
  }

  for (const [alias, componentName] of bindings.nativeComponents.entries()) {
    const pattern = new RegExp(`<\\s*${escapeRegExp(alias)}(?:\\s|>|/)`);
    if (pattern.test(text)) {
      addReactNativeBridgeUsage(facts, "native_component_render", relative, lineNumber, line, componentName, {
        usageKind: "component_render",
        componentName,
        jsIdentifier: alias
      });
    }
  }
}

function extractNativeModuleBinding(line) {
  const text = String(line || "");
  const match = text.match(/\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*NativeModules\.([A-Za-z_$][\w$]*)\b/);
  return match ? { alias: match[1], moduleName: match[2] } : null;
}

function extractNativeModuleDestructuringBindings(line) {
  const text = String(line || "");
  const match = text.match(/\b(?:const|let|var)\s*\{([^}]+)\}\s*=\s*NativeModules\b/);
  if (!match) return [];
  return match[1].split(",")
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const aliasMatch = part.match(/^([A-Za-z_$][\w$]*)\s*:\s*([A-Za-z_$][\w$]*)$/);
      if (aliasMatch) return { moduleName: aliasMatch[1], alias: aliasMatch[2] };
      const nameMatch = part.match(/^([A-Za-z_$][\w$]*)$/);
      return nameMatch ? { moduleName: nameMatch[1], alias: nameMatch[1] } : null;
    })
    .filter(Boolean);
}

function extractTurboModuleBinding(line) {
  const text = String(line || "");
  const match = text.match(/\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*TurboModuleRegistry\.(?:get|getEnforcing)\s*\(\s*["']([^"']+)["']/);
  return match ? { alias: match[1], moduleName: match[2] } : null;
}

function extractNativeComponentBinding(line) {
  const text = String(line || "");
  const match = text.match(/\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:requireNativeComponent|codegenNativeComponent)(?:\s*<[^>]+>)?\s*\(\s*["']([^"']+)["']/);
  return match ? { alias: match[1], componentName: match[2] } : null;
}

function extractNativeEventEmitterBinding(line, bindings) {
  const text = String(line || "");
  const match = text.match(/\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*new\s+NativeEventEmitter\s*\(\s*([A-Za-z_$][\w$]*)?\s*\)/);
  if (!match) return null;
  const targetIdentifier = match[2] || "";
  const moduleName = targetIdentifier && bindings?.nativeModules?.has(targetIdentifier)
    ? bindings.nativeModules.get(targetIdentifier)
    : targetIdentifier;
  return {
    alias: match[1],
    targetIdentifier,
    moduleName
  };
}

function extractQuotedName(line) {
  const match = String(line || "").match(/["']([^"']+)["']/);
  return match ? match[1] : "";
}

function extractNativeContainerName(lines) {
  const content = lines.join("\n");
  const classMatch = content.match(/\bclass\s+([A-Za-z0-9_]+)/);
  if (classMatch) return classMatch[1];
  const implementationMatch = content.match(/@implementation\s+([A-Za-z0-9_]+)/);
  if (implementationMatch) return implementationMatch[1];
  const interfaceMatch = content.match(/@interface\s+([A-Za-z0-9_]+)/);
  if (interfaceMatch) return interfaceMatch[1];
  return "";
}

function extractReactNativeExportModuleName(lines) {
  const content = lines.join("\n");
  const match = content.match(/RCT_EXPORT_MODULE\s*\(\s*([A-Za-z0-9_]+)?\s*\)/);
  return match ? (match[1] || "RCT_EXPORT_MODULE") : "";
}

function extractReactNativeViewManagerExport(lines) {
  const content = lines.join("\n");
  const looksAndroidViewManager = /\bclass\s+[A-Za-z0-9_]+\s+extends\s+(?:[A-Za-z0-9_.]+\.)?(?:SimpleViewManager|ViewGroupManager|ReactViewManager|ViewManager)\b/.test(content);
  const looksIosViewManager = /@interface\s+[A-Za-z0-9_]+\s*:\s*RCTViewManager\b|@implementation\s+[A-Za-z0-9_]+Manager\b[\s\S]*RCT_EXPORT_MODULE/.test(content);
  if (!looksAndroidViewManager && !looksIosViewManager) return null;

  for (let index = 0; index < lines.length; index += 1) {
    if (!/\bgetName\s*\(/.test(lines[index])) continue;
    for (let offset = index + 1; offset < Math.min(lines.length, index + 8); offset += 1) {
      const match = String(lines[offset] || "").match(/\breturn\s+["']([^"']+)["']/);
      if (match) {
        return {
          componentName: match[1],
          line: offset + 1,
          sourceLine: lines[offset],
          exportKind: "ViewManager.getName"
        };
      }
    }
  }

  const exportMatch = content.match(/RCT_EXPORT_MODULE\s*\(\s*([A-Za-z0-9_]+)?\s*\)/);
  if (exportMatch && exportMatch[1]) {
    const line = findLineContaining(lines, exportMatch[1]) || 1;
    return {
      componentName: exportMatch[1],
      line,
      sourceLine: lines[line - 1] || exportMatch[0],
      exportKind: "RCTViewManager"
    };
  }
  return null;
}

function extractJavaReactMethod(lines, index) {
  const sameLine = String(lines[index] || "").match(/@ReactMethod\b.*?\b([A-Za-z_$][\w$]*)\s*\(/);
  if (sameLine) {
    return { methodName: sameLine[1], line: index + 1, sourceLine: lines[index] };
  }
  for (let offset = index + 1; offset < Math.min(lines.length, index + 8); offset += 1) {
    const text = String(lines[offset] || "").trim();
    if (!text || text.startsWith("@")) continue;
    const match = text.match(/\b(?:public|protected|private)?\s*(?:static\s+)?(?:final\s+)?[A-Za-z0-9_<>, ?\[\].]+\s+([A-Za-z_$][\w$]*)\s*\(/);
    if (match) return { methodName: match[1], line: offset + 1, sourceLine: lines[offset] };
  }
  return { methodName: "", line: index + 1, sourceLine: lines[index] };
}

function extractObjcExportedMethodName(line) {
  const text = String(line || "");
  const match = text.match(/RCT_(?:EXPORT|REMAP|EXPORT_BLOCKING_SYNCHRONOUS)_METHOD\s*\(\s*([A-Za-z_$][\w$]*)/);
  return match ? match[1] : "";
}

function reactNativeNativeMethodName(moduleName, methodName) {
  return moduleName ? `${moduleName}.${methodName}` : methodName;
}

function extractReactNativeNativeEvent(lines, index) {
  const line = String(lines[index] || "");
  const window = lines.slice(Math.max(0, index - 3), Math.min(lines.length, index + 4)).join("\n");
  if (!/supportedEvents|sendEvent|RCTDeviceEventEmitter|DeviceEventManagerModule|\.emit\s*\(/i.test(window)) {
    return { eventName: "", line: index + 1, sourceLine: line, exportKind: "" };
  }
  const match = line.match(/["']([^"']+)["']/);
  if (!match) return { eventName: "", line: index + 1, sourceLine: line, exportKind: "" };
  return {
    eventName: match[1],
    line: index + 1,
    sourceLine: line,
    exportKind: /supportedEvents/i.test(window) ? "supportedEvents" : "event_emitter"
  };
}

function buildReactNativeBridgeMappings(reactNative) {
  const bridgeUsages = reactNative?.bridgeUsages || [];
  const nativeModules = reactNative?.nativeModules || [];
  const mappings = [];
  const componentRenderUsages = bridgeUsages.filter((item) => item.type === "native_component_render" && item.componentName);
  const componentUsages = componentRenderUsages.length > 0
    ? componentRenderUsages
    : bridgeUsages.filter((item) => item.type === "native_component" && item.componentName);

  bridgeUsages
    .filter((item) => ["native_module_method", "turbo_module_method"].includes(item.type) && item.moduleName && item.methodName)
    .forEach((usage) => {
      const nativeTargets = nativeModules.filter((item) =>
        item.type === "native_method" &&
        item.moduleName === usage.moduleName &&
        item.methodName === usage.methodName
      );
      mappings.push(reactNativeBridgeMapping("method", usage, nativeTargets));
    });

  bridgeUsages
    .filter((item) => item.type === "native_event_listener" && item.eventName)
    .forEach((usage) => {
      const nativeTargets = nativeModules.filter((item) =>
        item.type === "native_event" &&
        item.eventName === usage.eventName &&
        (!usage.moduleName || item.moduleName === usage.moduleName)
      );
      mappings.push(reactNativeBridgeMapping("event", usage, nativeTargets));
    });

  componentUsages.forEach((usage) => {
    const nativeTargets = nativeModules.filter((item) =>
      item.type === "native_component_export" &&
      item.componentName === usage.componentName
    );
    mappings.push(reactNativeBridgeMapping("component", usage, nativeTargets));
  });

  return dedupeDetails(mappings, (item) => `${item.mappingType}:${item.key}:${item.jsUsage.file}:${item.jsUsage.line}`);
}

function reactNativeBridgeMapping(mappingType, usage, nativeTargets) {
  const key = reactNativeBridgeMappingKey(mappingType, usage);
  const status = reactNativeBridgeMappingStatus(mappingType, nativeTargets);
  return {
    mappingType,
    key,
    status,
    reviewRequired: status !== "matched",
    moduleName: usage.moduleName || "",
    methodName: usage.methodName || "",
    eventName: usage.eventName || "",
    componentName: usage.componentName || "",
    jsUsage: reactNativeUsageSummary(usage),
    nativeTargets: nativeTargets.map(reactNativeUsageSummary),
    targetPlatforms: unique(nativeTargets.map((item) => item.platform)).sort(),
    action: reactNativeBridgeMappingAction(mappingType, usage, status)
  };
}

function reactNativeBridgeMappingKey(mappingType, usage) {
  if (mappingType === "method") return `${usage.moduleName || usage.name}.${usage.methodName || ""}`;
  if (mappingType === "event") return `${usage.moduleName || usage.name}.${usage.eventName || ""}`;
  if (mappingType === "component") return usage.componentName || usage.name || "";
  return usage.name || "";
}

function reactNativeBridgeMappingStatus(mappingType, nativeTargets) {
  if (nativeTargets.length > 0) return "matched";
  if (mappingType === "method") return "missing_native_method";
  if (mappingType === "event") return "missing_native_event_export";
  if (mappingType === "component") return "missing_native_component_export";
  return "needs_review";
}

function reactNativeBridgeMappingAction(mappingType, usage, status) {
  if (status === "matched") return "把 JS 调用点、原生导出和鸿蒙侧替代实现写入同一迁移任务，并补参数、返回值、错误码和真机回归用例。";
  if (mappingType === "method") return `为 ${usage.moduleName || usage.name || "原生模块"} 补齐 ${usage.methodName || "JS 方法"} 的 Android/iOS 原生导出证据，或确认该 JS API 在鸿蒙版本下线。`;
  if (mappingType === "event") return `为事件 ${usage.eventName || usage.name || ""} 补齐原生发送/导出证据、payload 契约和取消订阅路径。`;
  if (mappingType === "component") return `为原生组件 ${usage.componentName || usage.name || ""} 补齐 ViewManager/RCTViewManager 导出证据、props、事件和布局生命周期清单。`;
  return "补齐 JS bridge 与原生导出之间的可审计映射。";
}

function reactNativeUsageSummary(item) {
  return {
    type: item.type || "",
    platform: item.platform || "",
    name: item.name || "",
    moduleName: item.moduleName || "",
    methodName: item.methodName || "",
    eventName: item.eventName || "",
    componentName: item.componentName || "",
    jsIdentifier: item.jsIdentifier || "",
    exportKind: item.exportKind || "",
    file: item.file || "",
    line: item.line || 1,
    excerpt: item.excerpt || ""
  };
}

function extractNativeClassOrModuleName(lines, index) {
  const window = lines.slice(Math.max(0, index - 4), Math.min(lines.length, index + 5)).join("\n");
  const exportMatch = window.match(/RCT_EXPORT_MODULE\s*\(\s*([A-Za-z0-9_]+)?\s*\)/);
  if (exportMatch) return exportMatch[1] || "RCT_EXPORT_MODULE";
  const externMatch = window.match(/RCT_EXTERN_MODULE\s*\(\s*([A-Za-z0-9_]+)/);
  if (externMatch) return externMatch[1];
  const classMatch = window.match(/\bclass\s+([A-Za-z0-9_]+)/);
  if (classMatch) return classMatch[1];
  const interfaceMatch = window.match(/@interface\s+([A-Za-z0-9_]+)/);
  if (interfaceMatch) return interfaceMatch[1];
  return "";
}

function addDependencyEvidence(facts, relative, dep, line = 1, versionSpec = "") {
  const risk = dependencyRiskProfile(dep);
  const dependencyKind = risk.kind;
  const normalizedVersionSpec = normalizeVersionSpec(versionSpec);
  const versionRisk = dependencyVersionRisk(normalizedVersionSpec);
  const emittedCapabilities = new Set();
  facts.dependencyDetails.push({
    name: dep,
    kind: dependencyKind,
    versionSpec: normalizedVersionSpec,
    versionRisk,
    source: risk.source,
    matrixId: risk.matrixId,
    vendor: risk.vendor,
    riskKind: risk.riskKind,
    topics: risk.topics,
    recommendation: risk.recommendation,
    file: relative,
    line
  });
  const capabilityMap = [
    [/webview/i, "WebView"],
    [/iap|purchase|subscription|billingclient|billing-ktx|billing\b/i, "IAP/订阅"],
    [/pay|payment|alipay|wechat/i, "支付"],
    [((value) => isAccountAuthCapabilityText(value, { allowGenericAccount: true, allowGenericAuth: true })), "账号登录"],
    [/push|notification|messaging/i, "推送"],
    [/analytics|firebase-analytics|measurement|tracking|埋点|统计/i, "统计/埋点"],
    [/crash|crashlytics|bugly|sentry|anr/i, "崩溃诊断"],
    [/\bads?\b|admob|advertis|play-services-ads/i, "广告变现"],
    [/map|maps|mapview|3dmap/i, "地图"],
    [/location|geolocator|amap/i, "地图定位"],
    [/file|picker|filesystem|upload|download/i, "文件访问"],
    [/camera|image|photo/i, "相册/相机"]
  ];
  addEvidence(facts, "dependency.detected", relative, line, dep, `检测到依赖 ${dep}`, {
    dependency: dep,
    dependencyKind,
    versionSpec: normalizedVersionSpec,
    versionRisk,
    source: risk.source,
    matrixId: risk.matrixId,
    vendor: risk.vendor,
    riskKind: risk.riskKind,
    topics: risk.topics
  });
  if (risk.source === "matrix") {
    addEvidence(facts, "dependency.sdk_matrix", relative, line, dep, `SDK 风险矩阵命中 ${dep}`, {
      dependency: dep,
      dependencyKind,
      versionSpec: normalizedVersionSpec,
      versionRisk,
      source: risk.source,
      matrixId: risk.matrixId,
      vendor: risk.vendor,
      riskKind: risk.riskKind,
      topics: risk.topics,
      recommendation: risk.recommendation
    });
  }
  const capabilityByKind = {
    webview: "WebView",
    iap: "IAP/订阅",
    payment: "支付",
    account_auth: "账号登录",
    push: "推送",
    location: "地图定位",
    map: "地图",
    file_media: "文件访问",
    analytics: "统计/埋点",
    crash_reporting: "崩溃诊断",
    ads: "广告变现"
  };
  const emitCapability = (capability) => {
    if (emittedCapabilities.has(capability)) return;
    emittedCapabilities.add(capability);
    facts.capabilities.push(capability);
    addEvidence(facts, "capability.from_dependency", relative, line, dep, `依赖 ${dep} 暗示能力 ${capability}`, {
      dependency: dep,
      capability,
      dependencyKind
    });
  };
  if (capabilityByKind[dependencyKind]) emitCapability(capabilityByKind[dependencyKind]);
  capabilityMap.forEach(([matcher, capability]) => {
    const matched = typeof matcher === "function" ? matcher(dep) : matcher.test(dep);
    if (!matched) return;
    emitCapability(capability);
  });
}

function extractResourceReferences(facts, relative, content, lines) {
  const matches = String(content || "").matchAll(/\$(string|media|profile):([A-Za-z0-9_.$-]+)/g);
  for (const match of matches) {
    const type = match[1];
    const name = match[2];
    const line = findLine(lines, match[0]);
    const reference = {
      type,
      name,
      value: match[0],
      file: relative,
      line
    };
    facts.resourceReferences.push(reference);
    addEvidence(facts, "resource.reference", relative, line, match[0], `检测到资源引用 ${match[0]}`, {
      type,
      name
    });
  }
}

function addEvidence(facts, kind, file, line, excerpt, message, details = undefined) {
  const evidence = { kind, file, line, excerpt, message };
  if (details) evidence.details = details;
  facts.evidence.push(evidence);
}

function addAppConfigIssue(facts, type, field, file, line, excerpt, message) {
  const issue = {
    kind: "app_config.issue",
    type,
    field,
    file,
    line,
    excerpt,
    message,
    details: { type, field }
  };
  facts.appConfigIssues.push(issue);
  facts.evidence.push(issue);
}

function addBuildProfileIssue(facts, type, field, file, line, excerpt, message) {
  const issue = {
    kind: "build_profile.issue",
    type,
    field,
    file,
    line,
    excerpt,
    message,
    details: { type, field }
  };
  facts.buildProfileIssues.push(issue);
  facts.evidence.push(issue);
}

function addModuleConfigIssue(facts, type, field, file, line, excerpt, message) {
  const issue = {
    kind: "module_config.issue",
    type,
    field,
    file,
    line,
    excerpt,
    message,
    details: { type, field }
  };
  facts.moduleConfigIssues.push(issue);
  facts.evidence.push(issue);
}

function addResourceReferenceIssue(facts, reference, expected) {
  const issue = {
    kind: "resource_reference.issue",
    type: "missing_resource",
    resourceType: reference.type,
    resourceName: reference.name,
    expected,
    file: reference.file,
    line: reference.line,
    excerpt: reference.value,
    message: `资源引用 ${reference.value} 未找到对应资源`,
    details: {
      type: "missing_resource",
      resourceType: reference.type,
      resourceName: reference.name,
      expected
    }
  };
  facts.evidence.push(issue);
  return issue;
}

function recordSubmissionMaterial(facts, relative, content) {
  if (!isSubmissionMaterialFile(relative)) return;
  const topics = detectPrivacyTopics(content);
  const disclosureRows = extractSdkDisclosureRows(relative, content);
  const tableIssues = sdkDisclosureTableIssuesForRows(disclosureRows);
  const tableCellIssues = sdkDisclosureTableCellIssuesForRows(disclosureRows);
  const tableVagueCellIssues = sdkDisclosureTableVagueCellIssuesForRows(disclosureRows);
  facts.submissionMaterials.privacyFiles.push(relative);
  facts.submissionMaterials.privacyTopics.push(...topics);
  facts.submissionMaterials.sdkDisclosureRows.push(...disclosureRows);
  facts.submissionMaterials.sdkDisclosureTableIssues.push(...tableIssues);
  facts.submissionMaterials.sdkDisclosureTableCellIssues.push(...tableCellIssues);
  facts.submissionMaterials.sdkDisclosureTableVagueCellIssues.push(...tableVagueCellIssues);
  addEvidence(facts, "submission.privacy_file", relative, 1, path.basename(relative), "检测到隐私政策/个人信息保护材料线索", {
    topics
  });
  topics.forEach((topic) => {
    addEvidence(facts, "submission.privacy_topic", relative, 1, topic, `隐私材料覆盖主题 ${topic}`, {
      topic
    });
  });
  disclosureRows.forEach((row) => {
    addEvidence(facts, "submission.sdk_disclosure_row", row.file, row.line, row.rowText, "检测到结构化第三方 SDK 披露表格行", {
      format: row.format,
      headers: row.headers,
      columnMap: row.columnMap,
      presentColumns: row.presentColumns,
      missingColumns: row.missingColumns,
      emptyRequiredCells: row.emptyRequiredCells
    });
  });
  tableIssues.forEach((issue) => {
    addEvidence(facts, "submission.sdk_disclosure_table_column_missing", issue.file, issue.line, issue.headers.join(" | "), "SDK 披露表格缺少关键列", {
      format: issue.format,
      headers: issue.headers,
      presentColumns: issue.presentColumns,
      missingColumns: issue.missingColumns,
      rowCount: issue.rowCount
    });
  });
  tableCellIssues.forEach((issue) => {
    addEvidence(facts, "submission.sdk_disclosure_table_cell_empty", issue.file, issue.line, issue.rowText || issue.sdkName || "sdk disclosure row", "SDK 披露表格关键单元格为空", {
      format: issue.format,
      tableId: issue.tableId,
      headers: issue.headers,
      cells: issue.cells,
      sdkName: issue.sdkName,
      presentColumns: issue.presentColumns,
      emptyColumns: issue.emptyColumns,
      emptyRequiredCells: issue.emptyRequiredCells
    });
  });
  tableVagueCellIssues.forEach((issue) => {
    addEvidence(facts, "submission.sdk_disclosure_table_vague_cell", issue.file, issue.line, issue.rowText || issue.sdkName || "sdk disclosure row", "SDK 披露表格关键单元格不可审查", {
      format: issue.format,
      tableId: issue.tableId,
      headers: issue.headers,
      cells: issue.cells,
      sdkName: issue.sdkName,
      vagueCells: issue.vagueCells,
      tableRowCount: issue.tableRowCount
    });
  });
}

function analyzeSdkDisclosureTableConflicts(facts) {
  const issues = sdkDisclosureTableConflictIssuesForRows(facts.submissionMaterials.sdkDisclosureRows || []);
  facts.submissionMaterials.sdkDisclosureTableConflictIssues = issues;
  issues.forEach((issue) => {
    const firstRow = issue.rows[0] || {};
    addEvidence(facts, "submission.sdk_disclosure_table_conflict", firstRow.file || "", firstRow.line || 1, issue.sdkName, "同一 SDK 在披露表格中存在不一致内容", {
      sdkName: issue.sdkName,
      normalizedSdkName: issue.normalizedSdkName,
      conflictingColumns: issue.conflictingColumns,
      valuesByColumn: issue.valuesByColumn,
      rowCount: issue.rowCount,
      rows: issue.rows
    });
  });
}

function analyzeSdkDisclosureTableAmbiguity(facts) {
  const issues = sdkDisclosureTableAmbiguityIssuesForFacts(facts);
  facts.submissionMaterials.sdkDisclosureTableAmbiguityIssues = issues;
  issues.forEach((issue) => {
    addEvidence(facts, "submission.sdk_disclosure_table_ambiguous", issue.row?.file || "", issue.row?.line || 1, issue.sdkName || "sdk disclosure row", "SDK 披露表格一行命中多个工程依赖", {
      type: issue.type,
      sdkName: issue.sdkName || "",
      normalizedSdkName: issue.normalizedSdkName || "",
      row: issue.row || null,
      matchedDependencies: issue.matchedDependencies || [],
      matchedNames: issue.matchedNames || [],
      tableRowCount: issue.tableRowCount || 0,
      tableFiles: issue.tableFiles || []
    });
  });
}

function analyzeSdkDisclosureTableVendorMismatch(facts) {
  const issues = sdkDisclosureTableVendorMismatchIssuesForFacts(facts);
  facts.submissionMaterials.sdkDisclosureTableVendorMismatchIssues = issues;
  issues.forEach((issue) => {
    addEvidence(facts, "submission.sdk_disclosure_table_vendor_mismatch", issue.row?.file || "", issue.row?.line || 1, issue.sdkName || issue.vendorValue || "sdk disclosure vendor", "SDK 披露表格供应商列与工程依赖不一致", {
      type: issue.type,
      sdkName: issue.sdkName,
      vendorValue: issue.vendorValue,
      expectedVendors: issue.expectedVendors,
      expectedNames: issue.expectedNames,
      mismatchReason: issue.mismatchReason,
      matchedDependency: issue.matchedDependency,
      otherDependencyMatches: issue.otherDependencyMatches,
      row: issue.row,
      tableRowCount: issue.tableRowCount,
      tableFiles: issue.tableFiles
    });
  });
}

function analyzeSdkDisclosureTableCopyPaste(facts) {
  const issues = sdkDisclosureTableCopyPasteIssuesForFacts(facts);
  facts.submissionMaterials.sdkDisclosureTableCopyPasteIssues = issues;
  issues.forEach((issue) => {
    const firstRow = issue.rows?.[0]?.row || {};
    addEvidence(facts, "submission.sdk_disclosure_table_copy_paste", firstRow.file || "", firstRow.line || 1, issue.signature || "sdk disclosure copy paste", "SDK 披露表格多行疑似复制粘贴", {
      type: issue.type,
      signature: issue.signature,
      repeatedColumns: issue.repeatedColumns,
      valuesByColumn: issue.valuesByColumn,
      rows: issue.rows,
      matchedDependencies: issue.matchedDependencies,
      tableRowCount: issue.tableRowCount,
      tableFiles: issue.tableFiles
    });
  });
}

function analyzeSdkDisclosureTableDuplicateRows(facts) {
  const issues = sdkDisclosureTableDuplicateRowIssuesForFacts(facts);
  facts.submissionMaterials.sdkDisclosureTableDuplicateRowIssues = issues;
  issues.forEach((issue) => {
    const firstRow = issue.rows?.[0]?.row || {};
    addEvidence(facts, "submission.sdk_disclosure_table_duplicate_row", firstRow.file || "", firstRow.line || 1, issue.signature || "sdk disclosure duplicate row", "同一 SDK 披露表格行重复", {
      type: issue.type,
      signature: issue.signature,
      repeatedColumns: issue.repeatedColumns,
      valuesByColumn: issue.valuesByColumn,
      sdkName: issue.sdkName,
      normalizedSdkName: issue.normalizedSdkName,
      matchedDependency: issue.matchedDependency,
      rows: issue.rows,
      rowCount: issue.rowCount,
      tableRowCount: issue.tableRowCount,
      tableFiles: issue.tableFiles
    });
  });
}

function analyzeSdkDisclosureTableDependencyAlignment(facts) {
  const issues = sdkDisclosureTableDependencyAlignmentIssues(facts);
  facts.submissionMaterials.sdkDisclosureTableDependencyIssues = issues;
  issues.forEach((issue) => {
    const isMissing = issue.type === "missing_table_row";
    const file = isMissing ? issue.evidence?.file : issue.row?.file;
    const line = isMissing ? issue.evidence?.line : issue.row?.line;
    const excerpt = isMissing ? issue.dependency : issue.sdkName;
    addEvidence(facts, "submission.sdk_disclosure_table_dependency_mismatch", file || "", line || 1, excerpt || "sdk disclosure table dependency mismatch", "SDK 披露表格与工程依赖不一致", {
      type: issue.type,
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
    });
  });
}

function analyzeSdkDisclosureTableTopicAlignment(facts) {
  const issues = sdkDisclosureTableTopicAlignmentIssues(facts);
  facts.submissionMaterials.sdkDisclosureTableTopicIssues = issues;
  issues.forEach((issue) => {
    const file = issue.row?.file || issue.evidence?.file || "";
    const line = issue.row?.line || issue.evidence?.line || 1;
    addEvidence(facts, "submission.sdk_disclosure_table_topic_mismatch", file, line, issue.dependency || issue.sdkName || issue.type, "SDK 披露表格主题与工程证据不一致", {
      type: issue.type,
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
    });
  });
}

async function analyzePrivacySdkDisclosures(facts, files) {
  const privacyFiles = new Map(
    files
      .filter((file) => facts.submissionMaterials.privacyFiles.includes(file.relative))
      .map((file) => [file.relative, file.absolute])
  );
  const disclosureRows = facts.submissionMaterials.sdkDisclosureRows || [];
  const dependencies = dedupeDetails(
    (facts.dependencyDetails || []).filter(requiresNamedSdkDisclosure),
    (item) => `${item.file}:${item.line}:${item.name}:${item.matrixId || ""}`
  );
  const reviews = [];
  for (const dependency of dependencies) {
    const expectedNames = sdkDisclosureAliases(dependency);
    const matches = await findSdkDisclosureMatches(privacyFiles, expectedNames);
    const tableEvidence = findSdkDisclosureTableRows(disclosureRows, expectedNames);
    const status = matches.length > 0 || tableEvidence.length > 0
      ? "covered"
      : (privacyFiles.size > 0 ? "missing_named_disclosure" : "missing_privacy_material");
    const requiredTopics = sdkDisclosureRequiredTopics(dependency);
    const globalTopicMatches = status === "covered"
      ? await findPrivacyTopicMatches(privacyFiles, requiredTopics)
      : [];
    const tableTopicMatches = status === "covered"
      ? findSdkDisclosureTableTopicMatches(tableEvidence, requiredTopics)
      : [];
    const boundTopicMatches = status === "covered"
      ? await findBoundPrivacyTopicMatches(privacyFiles, requiredTopics, matches)
      : [];
    const topicMatches = dedupeDetails(
      [...tableTopicMatches, ...boundTopicMatches],
      (item) => item.topic
    );
    const coveredTopics = unique(topicMatches.map((item) => item.topic));
    const globalCoveredTopics = unique(globalTopicMatches.map((item) => item.topic));
    const missingTopics = status === "covered"
      ? requiredTopics.filter((topic) => !coveredTopics.includes(topic))
      : [];
    const unboundTopics = status === "covered"
      ? missingTopics.filter((topic) => globalCoveredTopics.includes(topic))
      : [];
    const unboundTopicEvidence = globalTopicMatches.filter((item) => unboundTopics.includes(item.topic));
    const topicStatus = sdkDisclosureTopicStatus(status, requiredTopics, missingTopics);
    const review = {
      dependency: dependency.name,
      vendor: dependency.vendor || "",
      kind: dependency.kind || "general",
      source: dependency.source || "heuristic",
      matrixId: dependency.matrixId || "",
      riskKind: dependency.riskKind || "",
      expectedNames,
      matchedNames: unique(matches.map((item) => item.name)),
      topicBinding: tableEvidence.length > 0 ? "sdk_disclosure_table_row" : "near_sdk_name",
      requiredTopics,
      coveredTopics,
      missingTopics,
      globalCoveredTopics,
      unboundTopics,
      status,
      topicStatus,
      evidence: {
        file: dependency.file,
        line: dependency.line,
        excerpt: dependency.name
      },
      privacyEvidence: matches,
      topicEvidence: topicMatches,
      tableEvidence,
      unboundTopicEvidence,
      action: sdkDisclosureReviewAction(status, topicStatus, missingTopics, unboundTopics)
    };
    reviews.push(review);
    if (status === "covered") {
      const firstMatch = matches[0] || tableEvidence[0];
      addEvidence(facts, "submission.sdk_disclosure_match", firstMatch.file, firstMatch.line, firstMatch.excerpt || firstMatch.rowText, `隐私材料已具名披露 ${dependency.vendor || dependency.name}`, {
        dependency: dependency.name,
        vendor: dependency.vendor || "",
        matrixId: dependency.matrixId || "",
        matchedName: firstMatch.name || firstMatch.matchedName || ""
      });
      tableEvidence.forEach((row) => {
        addEvidence(facts, "submission.sdk_disclosure_table_match", row.file, row.line, row.rowText, `隐私材料 SDK 表格行已具名披露 ${dependency.vendor || dependency.name}`, {
          dependency: dependency.name,
          vendor: dependency.vendor || "",
          matrixId: dependency.matrixId || "",
          format: row.format,
          headers: row.headers,
          columnMap: row.columnMap,
          matchedName: row.matchedName || ""
        });
      });
      topicMatches.forEach((match) => {
        addEvidence(facts, "submission.sdk_disclosure_topic_match", match.file, match.line, match.excerpt, `隐私材料覆盖 SDK 用途/数据主题 ${match.topic}`, {
          dependency: dependency.name,
          vendor: dependency.vendor || "",
          matrixId: dependency.matrixId || "",
          topic: match.topic,
          keyword: match.keyword,
          binding: match.binding,
          sdkLine: match.sdkLine,
          sdkName: match.sdkName
        });
      });
      unboundTopicEvidence.forEach((match) => {
        addEvidence(facts, "submission.sdk_disclosure_topic_unbound", match.file, match.line, match.excerpt, `隐私材料主题 ${match.topic} 未绑定到 SDK 披露项`, {
          dependency: dependency.name,
          vendor: dependency.vendor || "",
          matrixId: dependency.matrixId || "",
          topic: match.topic,
          keyword: match.keyword,
          binding: "document_wide_only"
        });
      });
      if (topicStatus === "missing_topics") {
        addEvidence(facts, "submission.sdk_disclosure_topic_missing", dependency.file, dependency.line, dependency.name, `隐私材料缺少 SDK 用途/数据主题披露: ${missingTopics.join(", ")}`, {
          dependency: dependency.name,
          vendor: dependency.vendor || "",
          matrixId: dependency.matrixId || "",
          requiredTopics,
          coveredTopics,
          missingTopics,
          unboundTopics,
          privacyEvidence: matches.slice(0, 3)
        });
      }
    }
    if (status === "missing_named_disclosure") {
      addEvidence(facts, "submission.sdk_disclosure_missing", dependency.file, dependency.line, dependency.name, `隐私材料缺少 SDK 具名披露: ${dependency.vendor || dependency.name}`, {
        dependency: dependency.name,
        vendor: dependency.vendor || "",
        matrixId: dependency.matrixId || "",
        expectedNames
      });
    }
  }
  facts.submissionMaterials.sdkDisclosures = reviews;
  facts.submissionMaterials.missingSdkDisclosures = reviews.filter((item) => item.status === "missing_named_disclosure");
  facts.submissionMaterials.missingSdkDisclosureTopics = reviews.filter((item) => item.topicStatus === "missing_topics");
}

function sdkDisclosureRequiredTopics(item) {
  const matrixEntry = item.matrixId
    ? (sdkRiskMatrix.entries || []).find((entry) => entry.id === item.matrixId)
    : findSdkMatrixEntry(item.name);
  const topics = [
    ...(item.topics || []),
    ...(matrixEntry?.topics || []),
    ...topicsForDependencyKind(item.kind)
  ];
  return unique(topics)
    .filter((topic) => topic !== "third_party_sdk" && topic !== "device_testing")
    .filter((topic) => sdkDisclosurePrivacyTopicKeywords(topic).length > 0);
}

function sdkDisclosureTopicStatus(status, requiredTopics, missingTopics) {
  if (status !== "covered") return "not_checked";
  if (requiredTopics.length === 0) return "not_required";
  return missingTopics.length > 0 ? "missing_topics" : "covered";
}

function sdkDisclosureReviewAction(status, topicStatus, missingTopics, unboundTopics = []) {
  if (status !== "covered") {
    return "在隐私材料和第三方 SDK 清单中具名披露该依赖、供应商、用途和数据主题";
  }
  if (topicStatus === "missing_topics") {
    if (unboundTopics.length > 0) {
      return `把已在文档其他位置出现但未绑定到 SDK 项的主题补回该 SDK 披露项：${unboundTopics.join("、")}；并补齐仍缺失主题：${missingTopics.join("、")}`;
    }
    return `补齐已具名 SDK 的用途/数据主题说明：${missingTopics.join("、")}`;
  }
  return "保留隐私材料中已具名披露的 SDK/供应商说明，并与第三方 SDK 清单、用途和数据主题保持一致";
}

function requiresNamedSdkDisclosure(item) {
  if (!item || !item.name) return false;
  if (item.source === "matrix") return true;
  if ((item.topics || []).includes("third_party_sdk")) return true;
  return item.kind && item.kind !== "general";
}

function sdkDisclosureAliases(item) {
  const aliases = new Set();
  const matrixEntry = item.matrixId
    ? (sdkRiskMatrix.entries || []).find((entry) => entry.id === item.matrixId)
    : findSdkMatrixEntry(item.name);
  addSdkDisclosureAlias(aliases, item.name);
  addSdkDisclosureAlias(aliases, item.vendor);
  addSdkDisclosureAlias(aliases, item.matrixId);
  addSdkDisclosureAlias(aliases, matrixEntry?.name);
  (matrixEntry?.packagePatterns || []).forEach((pattern) => addSdkDisclosureAlias(aliases, pattern));
  sdkNameFragments(item.name).forEach((fragment) => addSdkDisclosureAlias(aliases, fragment));
  return Array.from(aliases)
    .filter((alias) => alias.length >= 3)
    .sort((a, b) => b.length - a.length || a.localeCompare(b));
}

function addSdkDisclosureAlias(aliases, value) {
  const alias = String(value || "")
    .trim()
    .replace(/^["']|["']$/g, "");
  if (!alias) return;
  aliases.add(alias);
}

function sdkNameFragments(name) {
  const text = String(name || "");
  const fragments = [];
  if (text.includes(":")) fragments.push(...text.split(":"));
  if (text.includes("/")) fragments.push(...text.split("/"));
  if (text.includes("@")) fragments.push(...text.split("@"));
  return fragments
    .map((item) => item.replace(/^[^a-zA-Z0-9]+|[^a-zA-Z0-9]+$/g, ""))
    .filter(Boolean);
}

async function findSdkDisclosureMatches(privacyFiles, aliases) {
  const matches = [];
  for (const [relative, absolute] of privacyFiles.entries()) {
    const content = await fs.readFile(absolute, "utf-8").catch(() => "");
    const lines = linesFromContent(content);
    for (const alias of aliases) {
      const line = findLineCaseInsensitive(lines, alias);
      if (!line) continue;
      matches.push({
        name: alias,
        file: relative,
        line,
        excerpt: lineExcerpt(lines[line - 1], alias)
      });
    }
  }
  return dedupeDetails(matches, (item) => `${item.file}:${item.line}:${item.name}`);
}

async function findPrivacyTopicMatches(privacyFiles, topics) {
  const matches = [];
  for (const [relative, absolute] of privacyFiles.entries()) {
    const content = await fs.readFile(absolute, "utf-8").catch(() => "");
    const lines = linesFromContent(content);
    for (const topic of topics) {
      const topicMatch = findPrivacyTopicLine(lines, topic);
      if (!topicMatch) continue;
      matches.push({
        topic,
        keyword: topicMatch.keyword,
        file: relative,
        line: topicMatch.line,
        excerpt: lineExcerpt(lines[topicMatch.line - 1], topicMatch.keyword)
      });
    }
  }
  return dedupeDetails(matches, (item) => `${item.file}:${item.line}:${item.topic}`);
}

function findSdkDisclosureTableRows(rows, aliases) {
  const matches = [];
  for (const row of rows) {
    for (const alias of aliases) {
      const matchedColumn = findSdkAliasColumn(row, alias);
      if (matchedColumn < 0) continue;
      matches.push({
        ...row,
        matchedName: alias,
        matchedColumn,
        excerpt: row.rowText
      });
      break;
    }
  }
  return dedupeDetails(matches, (item) => `${item.file}:${item.line}:${item.matchedName || ""}`);
}

function findSdkDisclosureTableTopicMatches(rows, topics) {
  const matches = [];
  for (const row of rows) {
    const topicText = sdkDisclosureTopicTextForRow(row);
    for (const topic of topics) {
      const topicMatch = findPrivacyTopicInText(topicText, topic);
      if (!topicMatch) continue;
      matches.push({
        topic,
        keyword: topicMatch.keyword,
        file: row.file,
        line: row.line,
        excerpt: row.rowText,
        binding: "sdk_disclosure_table_row",
        sdkLine: row.line,
        sdkName: row.matchedName || "",
        tableHeaders: row.headers,
        tableCells: row.cells,
        tableFormat: row.format
      });
    }
  }
  return dedupeDetails(matches, (item) => `${item.file}:${item.line}:${item.topic}`);
}

function sdkDisclosureTopicsForRow(row) {
  const topicText = sdkDisclosureTopicTextForRow(row);
  return SDK_DISCLOSURE_PRIVACY_TOPICS.filter((topic) => findPrivacyTopicInText(topicText, topic));
}

function findSdkAliasColumn(row, alias) {
  const lowerAlias = String(alias || "").toLowerCase();
  if (!lowerAlias) return -1;
  const candidateIndexes = (row.columnMap?.sdk || []).length > 0
    ? row.columnMap.sdk
    : row.cells.map((_, index) => index);
  const columnMatch = findSdkAliasColumnInIndexes(row, alias, candidateIndexes);
  if (columnMatch >= 0) return columnMatch;
  return String(row.rowText || "").toLowerCase().includes(lowerAlias) ? 0 : -1;
}

function findSdkAliasColumnInIndexes(row, alias, indexes) {
  const lowerAlias = String(alias || "").toLowerCase();
  if (!lowerAlias) return -1;
  for (const index of indexes || []) {
    if (String(row.cells?.[index] || "").toLowerCase().includes(lowerAlias)) return index;
  }
  return -1;
}

function sdkDisclosureTopicTextForRow(row) {
  const indexes = unique([
    ...(row.columnMap?.purpose || []),
    ...(row.columnMap?.data || []),
    ...(row.columnMap?.sharing || [])
  ]);
  if (indexes.length === 0) return row.rowText || "";
  return indexes.map((index) => row.cells[index] || "").join(" ");
}

function sdkDisclosureProjectTopics(facts) {
  const topics = new Set();
  (facts.permissionDetails || []).forEach((item) => addSdkDisclosureProjectTopicsForPermission(topics, item.name));
  (facts.dependencyDetails || []).forEach((item) => {
    (item.topics || []).forEach((topic) => addSdkDisclosureProjectTopic(topics, topic));
    topicsForDependencyKind(item.kind).forEach((topic) => addSdkDisclosureProjectTopic(topics, topic));
  });
  (facts.evidence || [])
    .filter((item) => String(item.kind || "").startsWith("capability.") && !isSubmissionMaterialFile(item.file || ""))
    .forEach((item) => {
      addSdkDisclosureProjectTopicsForCapability(topics, item.details?.capability);
      addSdkDisclosureProjectTopicsForCapabilityKind(topics, item.kind);
      addSdkDisclosureProjectTopicsFromList(topics, item.details?.topics);
    });
  (facts.arktsApiUsages || []).forEach((item) => addSdkDisclosureProjectTopicsFromList(topics, item.topics));
  [
    facts.androidMapSignals,
    facts.androidLocationSignals,
    facts.androidShareIntents,
    facts.androidNotificationSignals,
    facts.androidProviderBoundaries,
    facts.androidBackgroundTaskSignals,
    facts.androidStorageSignals,
    facts.androidMediaSignals,
    facts.audioMicrophoneSignals,
    facts.androidDeviceCapabilitySignals,
    facts.androidSecuritySignals
  ].forEach((items) => {
    (items || []).forEach((item) => addSdkDisclosureProjectTopicsFromList(topics, item.topics));
  });
  return Array.from(topics).filter((topic) => sdkDisclosurePrivacyTopicKeywords(topic).length > 0).sort();
}

function addSdkDisclosureProjectTopicsFromList(topics, values) {
  (values || []).forEach((topic) => addSdkDisclosureProjectTopic(topics, topic));
}

function addSdkDisclosureProjectTopic(topics, topic) {
  if (!topic || sdkDisclosurePrivacyTopicKeywords(topic).length === 0) return;
  topics.add(topic);
}

function addSdkDisclosureProjectTopicsForPermission(topics, permission) {
  const name = String(permission || "");
  if (/LOCATION/i.test(name)) topics.add("location");
  if (/CAMERA/i.test(name)) topics.add("camera");
  if (/CAMERA|READ_IMAGEVIDEO|WRITE_IMAGEVIDEO|READ_MEDIA|MEDIA|READ_EXTERNAL_STORAGE|WRITE_EXTERNAL_STORAGE/i.test(name)) topics.add("media");
  if (/MICROPHONE|RECORD_AUDIO/i.test(name)) topics.add("audio");
  if (/MICROPHONE|RECORD_AUDIO|CONTACTS|CALENDAR|HEALTH|SENSORS|PHONE_STATE|CALL_PHONE|READ_SMS|SEND_SMS/i.test(name)) topics.add("personal_information");
  if (/POST_NOTIFICATIONS|NOTIFICATION/i.test(name)) topics.add("push");
  if (/SCHEDULE_EXACT_ALARM|USE_EXACT_ALARM|RECEIVE_BOOT_COMPLETED|WAKE_LOCK|FOREGROUND_SERVICE|REQUEST_IGNORE_BATTERY_OPTIMIZATIONS/i.test(name)) {
    topics.add("background");
    topics.add("battery");
    topics.add("scheduler");
  }
  if (/BLUETOOTH/i.test(name)) topics.add("bluetooth");
  if (/BLUETOOTH_SCAN|BLUETOOTH_CONNECT|BLUETOOTH_ADVERTISE/i.test(name)) topics.add("ble");
  if (/NFC/i.test(name)) topics.add("nfc");
  if (/USE_BIOMETRIC|USE_FINGERPRINT/i.test(name)) {
    topics.add("biometric");
    topics.add("authentication");
  }
}

function addSdkDisclosureProjectTopicsForCapability(topics, capability) {
  const value = String(capability || "");
  if (value === "地图定位") topics.add("location");
  if (value === "地图") topics.add("map");
  if (value === "文件访问") topics.add("file");
  if (value === "相册/相机") {
    topics.add("media");
    topics.add("camera");
  }
  if (value === "支付") topics.add("payment");
  if (value === "IAP/订阅") {
    topics.add("iap");
    topics.add("payment");
  }
  if (value === "账号登录") {
    topics.add("account");
    topics.add("personal_information");
  }
  if (value === "推送") topics.add("push");
  if (value === "统计/埋点") {
    topics.add("analytics");
    topics.add("device_identifier");
  }
  if (value === "崩溃诊断") {
    topics.add("crash_reporting");
    topics.add("diagnostics");
  }
  if (value === "广告变现") {
    topics.add("ads");
    topics.add("advertising_id");
  }
  if (value === "后台任务") topics.add("background");
  if (value === "蓝牙" || value === "蓝牙/NFC") topics.add("bluetooth");
  if (value === "NFC" || value === "蓝牙/NFC") topics.add("nfc");
  if (value === "扫码") topics.add("barcode");
  if (value === "生物认证") {
    topics.add("biometric");
    topics.add("authentication");
  }
  if (value === "安全存储/加密") {
    topics.add("security");
    topics.add("secure_storage");
    topics.add("crypto");
    topics.add("keystore");
  }
  if (value === "WebView") topics.add("webview");
}

function addSdkDisclosureProjectTopicsForCapabilityKind(topics, kind) {
  const value = String(kind || "");
  if (value === "capability.location") topics.add("location");
  if (value === "capability.map") topics.add("map");
  if (value === "capability.file") topics.add("file");
  if (value === "capability.media") topics.add("media");
  if (value === "capability.payment") topics.add("payment");
  if (value === "capability.iap") {
    topics.add("iap");
    topics.add("payment");
  }
  if (value === "capability.account_auth") {
    topics.add("account");
    topics.add("personal_information");
  }
  if (value === "capability.push") topics.add("push");
  if (value === "capability.analytics") topics.add("analytics");
  if (value === "capability.crash_reporting") topics.add("crash_reporting");
  if (value === "capability.ads") topics.add("ads");
  if (value === "capability.background") topics.add("background");
  if (value === "capability.device") {
    topics.add("bluetooth");
    topics.add("nfc");
  }
  if (value === "capability.webview") topics.add("webview");
}

async function findBoundPrivacyTopicMatches(privacyFiles, topics, disclosureMatches) {
  const matches = [];
  const matchesByFile = new Map();
  for (const match of disclosureMatches) {
    if (!matchesByFile.has(match.file)) matchesByFile.set(match.file, []);
    matchesByFile.get(match.file).push(match);
  }
  for (const [relative, absolute] of privacyFiles.entries()) {
    const sdkMatches = matchesByFile.get(relative) || [];
    if (sdkMatches.length === 0) continue;
    const content = await fs.readFile(absolute, "utf-8").catch(() => "");
    const lines = linesFromContent(content);
    for (const topic of topics) {
      for (const sdkMatch of sdkMatches) {
        const range = sdkDisclosureBindingRange(lines, sdkMatch.line);
        const topicMatch = findPrivacyTopicLineInRange(lines, topic, range.start, range.end);
        if (!topicMatch) continue;
        matches.push({
          topic,
          keyword: topicMatch.keyword,
          file: relative,
          line: topicMatch.line,
          excerpt: lineExcerpt(lines[topicMatch.line - 1], topicMatch.keyword),
          binding: "near_sdk_name",
          sdkLine: sdkMatch.line,
          sdkName: sdkMatch.name
        });
        break;
      }
    }
  }
  return dedupeDetails(matches, (item) => `${item.file}:${item.line}:${item.topic}`);
}

function findPrivacyTopicLine(lines, topic) {
  return findPrivacyTopicLineInRange(lines, topic, 0, lines.length - 1);
}

function findPrivacyTopicLineInRange(lines, topic, start, end) {
  for (const keyword of sdkDisclosurePrivacyTopicKeywords(topic)) {
    const pattern = keyword instanceof RegExp
      ? keyword
      : new RegExp(escapeRegExp(String(keyword)), "i");
    for (let index = Math.max(0, start); index <= Math.min(lines.length - 1, end); index += 1) {
      if (pattern.test(String(lines[index]))) {
        return {
          line: index + 1,
          keyword: String(keyword)
        };
      }
    }
  }
  return null;
}

function findPrivacyTopicInText(text, topic) {
  const value = String(text || "");
  for (const keyword of sdkDisclosurePrivacyTopicKeywords(topic)) {
    const pattern = keyword instanceof RegExp
      ? keyword
      : new RegExp(escapeRegExp(String(keyword)), "i");
    if (pattern.test(value)) {
      return { keyword: String(keyword) };
    }
  }
  return null;
}

function sdkDisclosureBindingRange(lines, lineNumber) {
  const center = Math.max(0, Number(lineNumber || 1) - 1);
  let start = center;
  let end = center;
  while (start > 0 && !isBlankLine(lines[start - 1]) && center - start < 2) {
    start -= 1;
  }
  while (end < lines.length - 1 && !isBlankLine(lines[end + 1]) && end - center < 2) {
    end += 1;
  }
  return { start, end };
}

function isBlankLine(line) {
  return String(line || "").trim() === "";
}

function sdkDisclosurePrivacyTopicKeywords(topic) {
  const keywordMap = {
    payment: [/支付|付款|收款|订单|退款|交易|商户|\bpayments?\b|\bpay\b|\bpaid\b|\border\b|\brefund\b|\btransaction\b|\bcheckout\b/i],
    iap: [/内购|订阅|会员|虚拟商品|iap|in[- ]?app|subscription|purchase/i],
    account: [/账号|账户|登录|授权|身份|oauth|openid|profile|user/i],
    personal_information: [/个人信息|用户信息|手机号|邮箱|头像|昵称|身份信息|personal information|profile|email|phone/i],
    push: [/推送|通知|消息|离线消息|notification|push|message/i],
    location: [/定位|位置|地理|经纬度|location|geolocation|gps|地图/i],
    map: [/地图|地图渲染|地图服务|地图 SDK|标记点|覆盖物|路线|经纬度|map|maps|mapview|marker|overlay|camera|viewport/i],
    file: [/文件|上传|下载|导入|导出|file|upload|download|import|export/i],
    media: [/相册|图片|照片|媒体|拍摄|photo|image|album|media/i],
    audio: [/麦克风|录音|语音|音频|microphone|recording|voice|audio/i],
    camera: [/相机|摄像头|扫码|拍摄|camera|capture|preview/i],
    barcode: [/扫码|二维码|条形码|barcode|qr|zxing|scan/i],
    bluetooth: [/蓝牙|bluetooth/i],
    ble: [/低功耗蓝牙|ble|bluetooth le|gatt/i],
    nfc: [/nfc|近场通信|近距离无线通信|标签读取|tag dispatch/i],
    biometric: [/生物识别|指纹|人脸|biometric|fingerprint|face/i],
    authentication: [/认证|鉴权|登录|身份验证|authentication|auth/i],
    security: [/安全|加密|密钥|凭据|security|encrypt|key|credential/i],
    secure_storage: [/安全存储|加密存储|本地存储|encrypted storage|secure storage/i],
    keystore: [/keystore|密钥库|密钥/i],
    crypto: [/加密|解密|签名|算法|crypto|encrypt|decrypt|signature/i],
    keyset: [/keyset|密钥集|密钥/i],
    background: [/后台|后台任务|定时任务|background|workmanager/i],
    battery: [/电量|省电|耗电|battery/i],
    scheduler: [/调度|定时|周期|scheduler|schedule|alarm|job/i],
    analytics: [/统计|分析|埋点|事件|转化|归因|用户属性|analytics|event|tracking|measurement|conversion|attribution/i],
    crash_reporting: [/崩溃|闪退|异常|anr|crash|crashlytics|exception|stacktrace|stack trace/i],
    diagnostics: [/诊断|日志|调试|错误|diagnostic|log|error|debug|monitoring/i],
    ads: [/广告|激励视频|开屏|插屏|横幅|admob|ads?|advertis|monetization|rewarded|banner|interstitial/i],
    advertising_id: [/广告标识|广告 id|广告ID|advertising id|ad id|gaid|aaid|idfa/i],
    device_identifier: [/设备标识|设备 id|设备ID|device id|identifier|instance id|installation id|android id/i],
    webview: [/webview|web-view|网页容器|内嵌网页|arkweb/i]
  };
  return keywordMap[topic] || [];
}

function findLineCaseInsensitive(lines, needle) {
  const lowerNeedle = String(needle || "").toLowerCase();
  if (!lowerNeedle) return 0;
  for (let index = 0; index < lines.length; index += 1) {
    if (String(lines[index]).toLowerCase().includes(lowerNeedle)) return index + 1;
  }
  return 0;
}

function lineExcerpt(line, fallback) {
  const text = String(line || "").trim();
  if (!text) return String(fallback || "");
  return text.length > 160 ? text.slice(0, 160) : text;
}

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function safeJson(content) {
  try {
    return JSON.parse(content);
  } catch {
    return null;
  }
}

function safeJsonLike(content) {
  try {
    return parseJsonLike(content);
  } catch {
    return null;
  }
}

function linesFromContent(content) {
  return String(content || "").split(/\r?\n/);
}

function findLine(lines, needle, startLine = 1) {
  const from = Math.max(0, startLine - 1);
  for (let index = from; index < lines.length; index += 1) {
    if (String(lines[index]).includes(needle)) return index + 1;
  }
  for (let index = 0; index < from; index += 1) {
    if (String(lines[index]).includes(needle)) return index + 1;
  }
  return 1;
}

function dedupePermissionDetails(items) {
  return dedupeDetails(items, (item) => `${item.file}:${item.line}:${item.name}`);
}

function dedupeDetails(items, keyFn) {
  const seen = new Set();
  return items.filter((item) => {
    const key = keyFn(item);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function detectMissingHarmonyFiles(facts) {
  if (!facts.stacks.includes("HarmonyOS")) return [];
  const normalized = facts.detectedFiles.map((file) => file.replace(/\\/g, "/"));
  const hasFile = (name) => normalized.some((file) => file === name || file.endsWith(`/${name}`));
  const required = [
    { id: "appscope", path: "AppScope/app.json5", present: normalized.includes("AppScope/app.json5") },
    { id: "buildProfile", path: "build-profile.json5", present: hasFile("build-profile.json5") },
    { id: "hvigor", path: "hvigorfile.ts", present: hasFile("hvigorfile.ts") },
    { id: "module", path: "module.json5", present: hasFile("module.json5") },
    { id: "ohPackage", path: "oh-package.json5", present: hasFile("oh-package.json5") }
  ];
  return required.filter((item) => !item.present);
}

function analyzeDevEcoStructure(facts, files) {
  const normalizedFiles = files.map((file) => normalizeRelative(file.relative));
  const fileSet = new Set(normalizedFiles);
  const hasPathPrefix = (prefix) => normalizedFiles.some((file) => file === prefix || file.startsWith(`${prefix}/`));
  const issues = [];
  const buildProfileModules = (facts.buildProfile?.modules || []).map((item) => ({
    name: item.name || "",
    srcPath: item.srcPath || "",
    normalizedSrcPath: normalizeProjectPath(item.srcPath || ""),
    file: facts.buildProfile?.file || "",
    line: item.line || facts.buildProfile?.line || 1
  }));
  const detectedModules = (facts.moduleConfigs || []).map((item) => ({
    name: item.name || "",
    root: item.root || moduleRootForConfig(item.file),
    file: item.file,
    line: item.line || 1
  }));

  if (!facts.stacks.includes("HarmonyOS")) {
    return { buildProfileModules, detectedModules, issues };
  }

  for (const moduleRef of buildProfileModules) {
    if (!moduleRef.srcPath) continue;
    const root = moduleRef.normalizedSrcPath;
    const expectedModuleFile = `${root}/src/main/module.json5`;
    if (!hasPathPrefix(root)) {
      issues.push(addDevEcoStructureIssue(facts, {
        type: "module_src_path_missing",
        file: moduleRef.file,
        line: moduleRef.line,
        excerpt: moduleRef.srcPath,
        message: `build-profile 模块 ${moduleRef.name || moduleRef.srcPath} 的 srcPath 指向不存在的目录`,
        details: {
          moduleName: moduleRef.name,
          srcPath: moduleRef.srcPath,
          expected: root
        }
      }));
      continue;
    }
    if (!fileSet.has(expectedModuleFile)) {
      issues.push(addDevEcoStructureIssue(facts, {
        type: "module_src_path_missing_module_json",
        file: moduleRef.file,
        line: moduleRef.line,
        excerpt: moduleRef.srcPath,
        message: `build-profile 模块 ${moduleRef.name || moduleRef.srcPath} 的 srcPath 下缺少 src/main/module.json5`,
        details: {
          moduleName: moduleRef.name,
          srcPath: moduleRef.srcPath,
          expected: expectedModuleFile
        }
      }));
      continue;
    }
    const detected = detectedModules.find((item) => normalizeRelative(item.file) === expectedModuleFile);
    if (detected && moduleRef.name && detected.name && moduleRef.name !== detected.name) {
      issues.push(addDevEcoStructureIssue(facts, {
        type: "module_name_mismatch",
        file: detected.file,
        line: detected.line,
        excerpt: detected.name,
        message: `module.json5 的 module.name 与 build-profile 模块名不一致: ${detected.name} != ${moduleRef.name}`,
        details: {
          buildProfileModuleName: moduleRef.name,
          moduleJsonName: detected.name,
          srcPath: moduleRef.srcPath
        }
      }));
    }
  }

  const declaredRoots = new Set(buildProfileModules.map((item) => item.normalizedSrcPath).filter(Boolean));
  for (const detected of detectedModules) {
    if (!detected.root || declaredRoots.has(detected.root)) continue;
    issues.push(addDevEcoStructureIssue(facts, {
      type: "module_not_declared_in_build_profile",
      file: detected.file,
      line: detected.line,
      excerpt: detected.name || detected.root,
      message: `扫描到模块 ${detected.name || detected.root}，但 build-profile.json5 未声明该模块 srcPath`,
      details: {
        moduleName: detected.name,
        moduleRoot: detected.root
      }
    }));
  }

  return { buildProfileModules, detectedModules, issues };
}

const DEVECO_BUILD_LOG_PATTERNS = [
  {
    type: "build_failed",
    category: "task",
    message: "DevEco/Hvigor 构建任务失败",
    pattern: /(BUILD FAILED|Hvigor.*(?:ERROR|failed)|Execution failed for task|Task .* failed|Failed to execute hvigor|hvigor.*error)/i
  },
  {
    type: "module_missing",
    category: "module",
    message: "构建日志提示模块或 module.json5 缺失",
    pattern: /((module\.json5|module json|module descriptor).*(not found|missing|不存在|无法找到|cannot find)|((not found|missing|不存在|cannot find).*(module\.json5)))/i
  },
  {
    type: "resource_missing",
    category: "resource",
    message: "构建日志提示资源无法解析或缺失",
    pattern: /((resource|resources|资源|\$string|\$media|\$profile).*(not found|missing|cannot resolve|无法解析|不存在|找不到)|((cannot find|找不到).*(resource|资源)))/i
  },
  {
    type: "signing_config",
    category: "signing",
    message: "构建日志提示签名、证书或 Profile 配置异常",
    pattern: /((signingConfig|signing config|certificate|certpath|keystore|provision|p7b|cer|签名|证书).*(missing|not found|invalid|failed|不存在|无效|失败|未配置)|((missing|invalid).*(signingConfig|certificate|keystore)))/i
  },
  {
    type: "dependency_resolution",
    category: "dependency",
    message: "构建日志提示依赖或 ohpm 解析失败",
    pattern: /((ohpm|oh-package|dependency|dependencies|package|lockfile).*(failed|fail|not found|resolve|resolution|conflict|download|checksum|timeout|无法解析|冲突|下载失败)|((cannot resolve|failed to resolve).*(package|dependency|ohpm)))/i
  },
  {
    type: "sdk_toolchain",
    category: "toolchain",
    message: "构建日志提示 SDK、工具链或 Hvigor 环境异常",
    pattern: /((SDK|toolchain|DevEco|HarmonyOS SDK|OpenHarmony SDK|hvigor).*(missing|not found|install|version|invalid|unsupported|不存在|未安装|版本|不兼容)|((Cannot find|找不到).*(SDK|toolchain|hvigor)))/i
  },
  {
    type: "compile_syntax",
    category: "compile",
    message: "构建日志提示 ArkTS/TypeScript/JavaScript 编译或语法失败",
    pattern: /((ArkTS|TypeScript|JavaScript|ets|tsc|compile|compilation|syntax|TS\d{4}|ArkTSCheck|ArkCompiler).*(failed|error|syntax|compile|TS\d{4}|expected|unexpected|失败|错误|语法)|((syntax|compile|compilation|TS\d{4}|expected|unexpected).*(ArkTS|TypeScript|JavaScript|\.ets|\.ts|\.js)))/i
  },
  {
    type: "artifact_packaging",
    category: "artifact",
    message: "构建日志提示 HAP/HAR/HSP 打包或产物生成失败",
    pattern: /((HAP|HAR|HSP|app package|artifact|archive|bundle|产物|打包|归档).*(package|packaging|generate|build output|output|sign|failed|error|失败|生成|输出|签名)|((failed|error|失败).*(HAP|HAR|HSP|artifact|archive|bundle|产物|打包)))/i
  }
];

function extractDevEcoBuildLog(facts, relative, lines) {
  facts.stacks.push("HarmonyOS");
  addEvidence(facts, "deveco_build_log.detected", relative, 1, path.basename(relative), "检测到 DevEco/Hvigor 构建日志");

  lines.forEach((line, index) => {
    const text = String(line || "").trim();
    if (!text) return;
    for (const profile of DEVECO_BUILD_LOG_PATTERNS) {
      if (!profile.pattern.test(text)) continue;
      addDevEcoBuildLogIssue(facts, {
        type: profile.type,
        category: profile.category,
        file: relative,
        line: index + 1,
        excerpt: text.slice(0, 240),
        message: profile.message
      });
      break;
    }
  });
}

function addDevEcoBuildLogIssue(facts, issue) {
  const normalized = {
    kind: "deveco_build_log.issue",
    type: issue.type,
    category: issue.category,
    file: issue.file,
    line: issue.line || 1,
    excerpt: issue.excerpt || issue.type,
    message: issue.message,
    details: {
      type: issue.type,
      category: issue.category,
      reviewAction: devecoBuildLogReviewAction(issue.type)
    }
  };
  facts.devecoBuildLogIssues.push(normalized);
  facts.evidence.push(normalized);
  return normalized;
}

function devecoBuildLogReviewAction(type) {
  if (type === "module_missing") return "核对 build-profile modules[*].srcPath、模块目录和 src/main/module.json5 是否一致";
  if (type === "resource_missing") return "核对 $string/$media/$profile 引用和 resources/base 目录，重新执行构建";
  if (type === "signing_config") return "核对 signingConfigs、证书/Profile 路径和 release 构建配置";
  if (type === "dependency_resolution") return "核对 oh-package.json5、oh-package-lock.json5、ohpm 源和依赖版本锁定";
  if (type === "sdk_toolchain") return "核对 DevEco/Hvigor/HarmonyOS SDK 版本、组件安装和团队 CI 工具链";
  if (type === "compile_syntax") return "定位 ArkTS/TypeScript/JavaScript 编译报错文件和行号，修复语法或类型错误后重新执行构建";
  if (type === "artifact_packaging") return "核对 HAP/HAR/HSP 产物生成、签名后输出目录和 CI artifact 保存路径，重新生成可交付构建包";
  return "保留完整日志，按日志首个失败点修复后重新执行 DevEco/Hvigor 构建";
}

function detectMissingResourceReferences(facts) {
  const issues = [];
  for (const reference of facts.resourceReferences) {
    const expected = expectedResourcePath(reference);
    if (resourceExists(facts, reference)) continue;
    issues.push(addResourceReferenceIssue(facts, reference, expected));
  }
  return issues;
}

function detectModuleEntryFileIssues(facts, files) {
  if (!facts.stacks.includes("HarmonyOS")) return [];
  const fileSet = new Set(files.map((file) => normalizeRelative(file.relative)));
  const issues = [];

  (facts.moduleConfigs || []).forEach((config) => {
    if (config.srcEntry) {
      const expectedPath = normalizeModuleSourcePath(config.root, config.srcEntry);
      if (!fileSet.has(expectedPath)) {
        issues.push(addModuleEntryFileIssue(facts, {
          type: "module_src_entry_missing",
          field: "module.srcEntry",
          file: config.file,
          line: config.srcEntryLine || config.line || 1,
          excerpt: config.srcEntry,
          expectedPath,
          message: `module.srcEntry 指向的文件不存在: ${expectedPath}`
        }));
      }
    }

    (config.abilities || []).forEach((ability) => {
      if (!ability.srcEntry) return;
      const expectedPath = normalizeModuleSourcePath(config.root, ability.srcEntry);
      if (fileSet.has(expectedPath)) return;
      issues.push(addModuleEntryFileIssue(facts, {
        type: "ability_src_entry_missing",
        field: "abilities.srcEntry",
        file: config.file,
        line: ability.line || config.line || 1,
        excerpt: ability.srcEntry,
        expectedPath,
        message: `Ability ${ability.name || "unknown"} 的 srcEntry 指向的文件不存在: ${expectedPath}`,
        details: {
          ability: ability.name || ""
        }
      }));
    });
  });

  (facts.profilePages || []).forEach((page) => {
    if (fileSet.has(page.expectedPath)) return;
    issues.push(addModuleEntryFileIssue(facts, {
      type: "profile_page_missing",
      field: "profile.src",
      file: page.file,
      line: page.line || 1,
      excerpt: page.page,
      expectedPath: page.expectedPath,
      message: `页面 profile 指向的文件不存在: ${page.expectedPath}`,
      details: {
        moduleRoot: page.moduleRoot,
        page: page.page
      }
    }));
  });

  return dedupeDetails(issues, (item) => `${item.type}:${item.file}:${item.line}:${item.expectedPath}`);
}

function addModuleEntryFileIssue(facts, issue) {
  const normalized = {
    kind: "module_entry.file_missing",
    type: issue.type,
    field: issue.field,
    file: issue.file,
    line: issue.line || 1,
    excerpt: issue.excerpt || issue.expectedPath,
    message: issue.message,
    expectedPath: issue.expectedPath,
    details: {
      type: issue.type,
      field: issue.field,
      expectedPath: issue.expectedPath,
      ...(issue.details || {})
    }
  };
  facts.evidence.push(normalized);
  return normalized;
}

function addDevEcoStructureIssue(facts, issue) {
  const normalized = {
    kind: "deveco_structure.issue",
    type: issue.type,
    file: issue.file,
    line: issue.line || 1,
    excerpt: issue.excerpt || issue.type,
    message: issue.message,
    details: {
      type: issue.type,
      ...(issue.details || {})
    }
  };
  facts.evidence.push(normalized);
  return normalized;
}

function expectedResourcePath(reference) {
  if (reference.type === "string") return `resources/base/element/string.json:${reference.name}`;
  if (reference.type === "profile") return `resources/base/profile/${reference.name}.json`;
  if (reference.type === "media") return `resources/base/media/${reference.name}.*`;
  return `resources/base/${reference.type}/${reference.name}`;
}

function resourceExists(facts, reference) {
  const files = (facts.resourceFiles || []).map(normalizeRelative);
  if (reference.type === "profile") {
    const target = `/resources/base/profile/${reference.name}.json`.toLowerCase();
    return files.some((file) => `/${file}`.toLowerCase().endsWith(target));
  }
  if (reference.type === "media") {
    const targetPrefix = `/resources/base/media/${reference.name}.`.toLowerCase();
    return files.some((file) => `/${file}`.toLowerCase().includes(targetPrefix));
  }
  if (reference.type === "string") {
    const stringFiles = files.filter((file) => file.toLowerCase().endsWith("/resources/base/element/string.json"));
    return stringFiles.some((file) => stringResourceExists(facts.projectPath, file, reference.name));
  }
  return false;
}

function stringResourceExists(projectPath, relative, name) {
  try {
    const content = require("node:fs").readFileSync(path.join(projectPath, relative), "utf-8");
    const parsed = parseJsonLike(content);
    const strings = parsed?.string || parsed?.strings || [];
    if (Array.isArray(strings)) return strings.some((item) => item?.name === name);
    if (strings && typeof strings === "object") return Object.prototype.hasOwnProperty.call(strings, name);
    return content.includes(`"name"`) && content.includes(`"${name}"`);
  } catch {
    return false;
  }
}

function isAppScopeConfig(relative) {
  return normalizeRelative(relative).toLowerCase().endsWith("appscope/app.json5");
}

function isGradleFileName(name) {
  return ["build.gradle", "build.gradle.kts", "settings.gradle", "settings.gradle.kts"].includes(name);
}

function isDependencyLockfileName(name) {
  const lower = String(name || "").toLowerCase();
  return DEPENDENCY_LOCKFILE_NAMES.has(lower) || lower.endsWith(".lockfile");
}

function lockfileManager(name) {
  const lower = String(name || "").toLowerCase();
  if (lower === "oh-package-lock.json5" || lower === "oh-package-lock.json") return "ohpm";
  if (lower === "package-lock.json" || lower === "npm-shrinkwrap.json" || lower === "pnpm-lock.yaml" || lower === "yarn.lock") return "node";
  if (lower === "pubspec.lock") return "dart_pub";
  if (lower.endsWith(".lockfile")) return "gradle";
  return "";
}

function expectedLockfilesForManager(manager) {
  if (manager === "ohpm") return ["oh-package-lock.json5", "oh-package-lock.json"];
  if (manager === "node") return ["package-lock.json", "npm-shrinkwrap.json", "pnpm-lock.yaml", "yarn.lock"];
  if (manager === "dart_pub") return ["pubspec.lock"];
  if (manager === "gradle") return ["gradle.lockfile", "buildscript-gradle.lockfile", "*.lockfile"];
  return [];
}

function analyzeDependencyLockfileCoverage(facts) {
  const manifests = (facts.dependencyManifests || []).map((manifest) => {
    const lockfiles = (facts.dependencyLockfiles || [])
      .filter((lockfile) => lockfileCoversManifest(manifest, lockfile))
      .map((lockfile) => lockfile.file);
    return {
      ...manifest,
      lockfiles,
      hasLockfile: lockfiles.length > 0
    };
  });

  const lockfiles = (facts.dependencyLockfiles || []).map((lockfile) => ({
    ...lockfile,
    covers: manifests
      .filter((manifest) => manifest.lockfiles.includes(lockfile.file))
      .map((manifest) => manifest.file)
  }));

  const issues = manifests
    .filter((manifest) => !manifest.hasLockfile)
    .map((manifest) => addDependencyLockfileIssue(facts, manifest));

  const coverageIssues = manifests
    .filter((manifest) => manifest.hasLockfile)
    .flatMap((manifest) => dependencyLockfileContentIssues(facts, manifest, lockfiles));

  return { manifests, lockfiles, issues, coverageIssues };
}

function lockfileCoversManifest(manifest, lockfile) {
  if (!manifest || !lockfile || manifest.manager !== lockfile.manager) return false;
  const manifestDir = relativeDirname(manifest.file);
  const lockDir = relativeDirname(lockfile.file);
  if (manifest.manager === "ohpm" || manifest.manager === "dart_pub") {
    return lockDir === manifestDir;
  }
  return sameOrAncestorDir(lockDir, manifestDir);
}

function sameOrAncestorDir(candidateAncestor, childDir) {
  if (candidateAncestor === childDir) return true;
  if (!candidateAncestor) return true;
  return childDir.startsWith(`${candidateAncestor}/`);
}

function relativeDirname(file) {
  const dirname = path.dirname(normalizeRelative(file));
  return dirname === "." ? "" : dirname;
}

function addDependencyLockfileIssue(facts, manifest) {
  const issue = {
    kind: "dependency.lockfile_issue",
    type: "missing_lockfile",
    manager: manifest.manager,
    manifestType: manifest.type,
    file: manifest.file,
    line: manifest.line || 1,
    excerpt: path.basename(manifest.file),
    message: `依赖清单 ${manifest.file} 缺少对应锁文件覆盖`,
    details: {
      type: "missing_lockfile",
      manager: manifest.manager,
      manifestType: manifest.type,
      dependencyCount: manifest.dependencyCount,
      expectedLockfiles: manifest.expectedLockfiles,
      lockfiles: manifest.lockfiles || []
    }
  };
  facts.evidence.push(issue);
  return issue;
}

function dependencyLockfileContentIssues(facts, manifest, lockfiles) {
  const coveringLockfiles = (lockfiles || []).filter((lockfile) => (manifest.lockfiles || []).includes(lockfile.file));
  return (manifest.dependencies || [])
    .filter((dependency) => !dependencyCoveredByLockfiles(manifest.manager, dependency.name, coveringLockfiles))
    .map((dependency) => addDependencyLockfileCoverageIssue(facts, manifest, dependency, coveringLockfiles));
}

function dependencyCoveredByLockfiles(manager, dependencyName, lockfiles) {
  const expected = dependencyLookupKeys(manager, dependencyName);
  return (lockfiles || []).some((lockfile) => {
    const entries = new Set((lockfile.entries || []).map(normalizeLockfileEntry));
    return expected.some((key) => entries.has(normalizeLockfileEntry(key)));
  });
}

function dependencyLookupKeys(manager, dependencyName) {
  const name = String(dependencyName || "").trim();
  if (!name) return [];
  if (manager === "gradle") {
    const parts = name.split(":");
    const keys = [name];
    if (parts.length >= 2) keys.push(`${parts[0]}:${parts[1]}`);
    return Array.from(new Set(keys));
  }
  return [name];
}

function addDependencyLockfileCoverageIssue(facts, manifest, dependency, lockfiles) {
  const lockfilePaths = lockfiles.map((lockfile) => lockfile.file);
  const issue = {
    kind: "dependency.lockfile_content_issue",
    type: "dependency_missing_in_lockfile",
    manager: manifest.manager,
    manifestType: manifest.type,
    dependency: dependency.name,
    file: manifest.file,
    line: dependency.line || manifest.line || 1,
    excerpt: dependency.name,
    message: `依赖 ${dependency.name} 未出现在对应锁文件中`,
    details: {
      type: "dependency_missing_in_lockfile",
      manager: manifest.manager,
      manifestType: manifest.type,
      dependency: dependency.name,
      versionSpec: dependency.versionSpec || "",
      lockfiles: lockfilePaths
    }
  };
  facts.evidence.push(issue);
  return issue;
}

function extractLockfileEntries(manager, name, content) {
  const entries = new Set();
  const text = String(content || "");
  if (manager === "node") extractNodeLockfileEntries(entries, name, text);
  if (manager === "ohpm") extractJsonLikeLockfileEntries(entries, text);
  if (manager === "dart_pub") extractPubspecLockEntries(entries, text);
  if (manager === "gradle") extractGradleLockEntries(entries, text);
  extractGenericDependencyTokens(entries, text);
  return Array.from(entries).filter(Boolean).sort();
}

function extractNodeLockfileEntries(entries, name, content) {
  if (String(name || "").toLowerCase() === "yarn.lock") {
    extractYarnLockEntries(entries, content);
    return;
  }
  if (String(name || "").toLowerCase() === "pnpm-lock.yaml") {
    extractPnpmLockEntries(entries, content);
    return;
  }
  const parsed = safeJson(content);
  if (!parsed) return;
  collectDependencyObjectKeys(entries, parsed.dependencies);
  const packages = parsed.packages || {};
  Object.keys(packages || {}).forEach((packagePath) => {
    const depName = dependencyNameFromNodeModulesPath(packagePath);
    if (depName) entries.add(depName);
    collectDependencyObjectKeys(entries, packages[packagePath]?.dependencies);
    collectDependencyObjectKeys(entries, packages[packagePath]?.devDependencies);
    collectDependencyObjectKeys(entries, packages[packagePath]?.optionalDependencies);
  });
}

function extractJsonLikeLockfileEntries(entries, content) {
  const parsed = safeJsonLike(content);
  if (parsed) collectPackageTokens(entries, parsed);
}

function extractPubspecLockEntries(entries, content) {
  let inPackages = false;
  String(content || "").split(/\r?\n/).forEach((line) => {
    if (/^packages:\s*$/.test(line)) {
      inPackages = true;
      return;
    }
    if (inPackages && /^\S/.test(line) && !/^packages:\s*$/.test(line)) inPackages = false;
    if (!inPackages) return;
    const match = line.match(/^\s{2}([A-Za-z0-9_]+):\s*$/);
    if (match) entries.add(match[1]);
  });
}

function extractGradleLockEntries(entries, content) {
  String(content || "").split(/\r?\n/).forEach((line) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) return;
    const coordinate = trimmed.split("=")[0].trim();
    if (!coordinate.includes(":")) return;
    entries.add(coordinate);
    const parts = coordinate.split(":");
    if (parts.length >= 2) entries.add(`${parts[0]}:${parts[1]}`);
  });
}

function extractYarnLockEntries(entries, content) {
  String(content || "").split(/\r?\n/).forEach((line) => {
    const match = line.match(/^"?([^":]+?)(?:@npm:|@patch:|@workspace:|@file:|@[^:]+)?:/);
    if (match) addDependencyName(entries, match[1].replace(/^"|"$/g, ""));
  });
}

function extractPnpmLockEntries(entries, content) {
  String(content || "").split(/\r?\n/).forEach((line) => {
    const depMatch = line.match(/^\s{2,}((?:@[A-Za-z0-9_.-]+\/)?[A-Za-z0-9_.-]+):\s*(?:specifier:|version:|[~^<>=0-9"'])/);
    if (depMatch) addDependencyName(entries, depMatch[1]);
    const packageMatch = line.match(/^\s{2,}\/((?:@[A-Za-z0-9_.-]+\/)?[A-Za-z0-9_.-]+)@/);
    if (packageMatch) addDependencyName(entries, packageMatch[1]);
  });
}

function extractGenericDependencyTokens(entries, content) {
  const scopedMatches = String(content || "").matchAll(/@[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+/g);
  for (const match of scopedMatches) addDependencyName(entries, match[0]);
}

function collectDependencyObjectKeys(entries, value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return;
  Object.keys(value).forEach((key) => addDependencyName(entries, key));
}

function collectPackageTokens(entries, value) {
  if (!value || typeof value !== "object") return;
  if (Array.isArray(value)) {
    value.forEach((item) => collectPackageTokens(entries, item));
    return;
  }
  Object.entries(value).forEach(([key, item]) => {
    addDependencyName(entries, key);
    if (typeof item === "string") addDependencyName(entries, item);
    collectPackageTokens(entries, item);
  });
}

function dependencyNameFromNodeModulesPath(packagePath) {
  const normalized = normalizeRelative(packagePath);
  const marker = "node_modules/";
  const index = normalized.lastIndexOf(marker);
  if (index === -1) return "";
  return normalized.slice(index + marker.length);
}

function addDependencyName(entries, name) {
  const normalized = normalizeDependencyName(name);
  if (normalized) entries.add(normalized);
}

function normalizeDependencyName(name) {
  return String(name || "")
    .trim()
    .replace(/^["']|["']$/g, "")
    .replace(/^\/+/, "")
    .replace(/,$/, "");
}

function normalizeLockfileEntry(value) {
  return normalizeDependencyName(value).toLowerCase();
}

function isSubmissionMaterialFile(file) {
  const normalized = normalizeRelative(file).toLowerCase();
  const basename = normalized.split("/").pop() || "";
  const ext = path.extname(basename);
  if (!SUBMISSION_MATERIAL_EXTENSIONS.has(ext)) return false;
  return /privacy|隐私|个人信息|personal[-_ ]?information/.test(normalized);
}

function isResourceFile(file) {
  const normalized = normalizeRelative(file).toLowerCase();
  if (!normalized.includes("/resources/")) return false;
  return RESOURCE_EXTENSIONS.has(path.extname(normalized));
}

function isProfileResourceFile(file) {
  const normalized = normalizeRelative(file).toLowerCase();
  return normalized.includes("/resources/base/profile/") && [".json", ".json5"].includes(path.extname(normalized));
}

function isBinaryResourceFile(file) {
  return BINARY_RESOURCE_EXTENSIONS.has(path.extname(String(file || "").toLowerCase()));
}

function isDevEcoBuildLogFile(file) {
  const normalized = normalizeRelative(file).toLowerCase();
  const basename = normalized.split("/").pop() || "";
  const ext = path.extname(basename);
  if (!BUILD_LOG_EXTENSIONS.has(ext)) return false;
  const buildLogName = /(hvigor|deveco|build|compile|ohpm|hap|har|hsp|error)/.test(basename);
  const buildLogPath = /(^|\/)(logs?|build-logs?|deveco|hvigor)\//.test(normalized);
  return buildLogName || (buildLogPath && /(hvigor|deveco|build|compile|ohpm|error)/.test(normalized));
}

function isGeneratedRadarFile(file) {
  const normalized = normalizeRelative(file).toLowerCase();
  const basename = normalized.split("/").pop() || "";
  if (GENERATED_RADAR_FILES.has(basename)) return true;
  if (/^harmonyos-(radar|action).*\.(sarif|json|md)$/.test(basename)) return true;
  return normalized === ".github/workflows/harmonyos-radar.yml" || normalized === ".workflow/harmonyos-radar.yml";
}

function detectPrivacyTopics(content) {
  const text = String(content || "").toLowerCase();
  const checks = [
    ["location", /定位|位置|地理|location|geolocation|gps/],
    ["media", /相册|图片|照片|相机|媒体|拍摄|camera|photo|image|album|media/],
    ["audio", /麦克风|录音|语音|音频|microphone|recording|voice|audio/],
    ["file", /文件|上传|下载|导入|导出|file|upload|download|import|export/],
    ["payment", /支付|订单|退款|alipay|wechatpay|wxpay|payment|pay/],
    ["iap", /iap|订阅|会员|虚拟商品|内购|in[- ]?app|subscription|purchase/],
    ["push", /推送|通知|notification|push|message/],
    ["third_party_sdk", /第三方|sdk|alipay|wechat|amap|jpush|firebase|高德/]
  ];
  return checks.filter(([, pattern]) => pattern.test(text)).map(([topic]) => topic);
}

function extractSdkDisclosureRows(relative, content) {
  return [
    ...extractMarkdownSdkDisclosureRows(relative, content),
    ...extractHtmlSdkDisclosureRows(relative, content)
  ];
}

function extractMarkdownSdkDisclosureRows(relative, content) {
  const rows = [];
  const lines = linesFromContent(content);
  for (let index = 0; index < lines.length - 1; index += 1) {
    if (!isMarkdownTableLine(lines[index]) || !isMarkdownTableSeparator(lines[index + 1])) continue;
    const headers = splitMarkdownTableCells(lines[index]);
    if (!isSdkDisclosureHeaderSet(headers)) continue;
    const columnMap = sdkDisclosureColumnMap(headers);
    const tableId = `${relative}:${index + 1}:markdown_table`;
    const requiredColumns = sdkDisclosureRequiredTableColumns();
    const presentColumns = presentSdkDisclosureColumns(columnMap);
    const missingColumns = missingSdkDisclosureColumns(columnMap);
    let rowIndex = index + 2;
    while (rowIndex < lines.length && isMarkdownTableLine(lines[rowIndex])) {
      const cells = padCells(splitMarkdownTableCells(lines[rowIndex]), headers.length);
      if (cells.some(Boolean)) {
        const row = {
          format: "markdown_table",
          file: relative,
          line: rowIndex + 1,
          headerLine: index + 1,
          tableId,
          headers,
          cells,
          columnMap,
          requiredColumns,
          presentColumns,
          missingColumns,
          rowText: cells.join(" | ")
        };
        row.emptyRequiredCells = emptySdkDisclosureRequiredCells(row);
        rows.push(row);
      }
      rowIndex += 1;
    }
    index = rowIndex - 1;
  }
  return rows;
}

function extractHtmlSdkDisclosureRows(relative, content) {
  const rows = [];
  const html = String(content || "");
  const rowPattern = /<tr\b[^>]*>[\s\S]*?<\/tr>/gi;
  let headers = [];
  let columnMap = {};
  let tableId = "";
  let headerLine = 1;
  let requiredColumns = [];
  let presentColumns = [];
  let missingColumns = [];
  let match;
  while ((match = rowPattern.exec(html))) {
    const rowHtml = match[0];
    const thCells = extractHtmlCells(rowHtml, "th");
    const tdCells = extractHtmlCells(rowHtml, "td");
    if (thCells.length > 0) {
      headers = thCells;
      columnMap = sdkDisclosureColumnMap(headers);
      headerLine = lineNumberFromOffset(html, match.index);
      tableId = `${relative}:${headerLine}:html_table`;
      requiredColumns = sdkDisclosureRequiredTableColumns();
      presentColumns = presentSdkDisclosureColumns(columnMap);
      missingColumns = missingSdkDisclosureColumns(columnMap);
      continue;
    }
    if (tdCells.length === 0 || !isSdkDisclosureHeaderSet(headers)) continue;
    const cells = padCells(tdCells, headers.length);
    if (!cells.some(Boolean)) continue;
    const row = {
      format: "html_table",
      file: relative,
      line: lineNumberFromOffset(html, match.index),
      headerLine,
      tableId,
      headers,
      cells,
      columnMap,
      requiredColumns,
      presentColumns,
      missingColumns,
      rowText: cells.join(" | ")
    };
    row.emptyRequiredCells = emptySdkDisclosureRequiredCells(row);
    rows.push(row);
  }
  return rows;
}

function isMarkdownTableLine(line) {
  return String(line || "").includes("|") && splitMarkdownTableCells(line).length >= 2;
}

function isMarkdownTableSeparator(line) {
  const cells = splitMarkdownTableCells(line);
  return cells.length >= 2 && cells.every((cell) => /^:?-{3,}:?$/.test(cell.trim()));
}

function splitMarkdownTableCells(line) {
  return String(line || "")
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map(cleanDisclosureCell);
}

function extractHtmlCells(rowHtml, tag) {
  const cells = [];
  const pattern = new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)<\\/${tag}>`, "gi");
  let match;
  while ((match = pattern.exec(rowHtml))) {
    cells.push(cleanDisclosureCell(match[1].replace(/<[^>]+>/g, " ")));
  }
  return cells;
}

function cleanDisclosureCell(value) {
  return decodeHtmlEntities(String(value || ""))
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/[`*]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function decodeHtmlEntities(value) {
  return String(value || "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, "\"")
    .replace(/&#39;/gi, "'");
}

function lineNumberFromOffset(content, offset) {
  return String(content || "").slice(0, offset).split(/\r?\n/).length;
}

function padCells(cells, length) {
  const result = cells.slice(0, length);
  while (result.length < length) result.push("");
  return result;
}

function isSdkDisclosureHeaderSet(headers) {
  const map = sdkDisclosureColumnMap(headers);
  return map.sdk.length > 0 && (map.purpose.length > 0 || map.data.length > 0 || map.sharing.length > 0);
}

function sdkDisclosureTableIssuesForRows(rows) {
  const byTable = new Map();
  for (const row of rows) {
    if (!row.missingColumns || row.missingColumns.length === 0) continue;
    if (!byTable.has(row.tableId)) {
      byTable.set(row.tableId, {
        tableId: row.tableId,
        format: row.format,
        file: row.file,
        line: row.headerLine || row.line,
        headers: row.headers,
        columnMap: row.columnMap,
        requiredColumns: row.requiredColumns,
        presentColumns: row.presentColumns,
        missingColumns: row.missingColumns,
        rowCount: 0,
        rowLines: []
      });
    }
    const issue = byTable.get(row.tableId);
    issue.rowCount += 1;
    issue.rowLines.push(row.line);
  }
  return Array.from(byTable.values());
}

function sdkDisclosureTableCellIssuesForRows(rows) {
  return rows
    .filter((row) => (row.emptyRequiredCells || []).length > 0)
    .map((row) => ({
      tableId: row.tableId,
      format: row.format,
      file: row.file,
      line: row.line,
      headerLine: row.headerLine || row.line,
      headers: row.headers || [],
      cells: row.cells || [],
      columnMap: row.columnMap || {},
      requiredColumns: row.requiredColumns || sdkDisclosureRequiredTableColumns(),
      presentColumns: row.presentColumns || [],
      emptyColumns: row.emptyRequiredCells || [],
      emptyRequiredCells: row.emptyRequiredCells || [],
      sdkName: sdkDisclosureRowSdkName(row),
      rowText: row.rowText || (row.cells || []).join(" | ")
    }));
}

function sdkDisclosureTableVagueCellIssuesForRows(rows) {
  const rowCountByTable = new Map();
  rows.forEach((row) => {
    rowCountByTable.set(row.tableId, (rowCountByTable.get(row.tableId) || 0) + 1);
  });
  return rows
    .map((row) => {
      const vagueCells = sdkDisclosureVagueCellsForRow(row);
      if (vagueCells.length === 0) return null;
      return {
        tableId: row.tableId,
        format: row.format,
        file: row.file,
        line: row.line,
        headerLine: row.headerLine || row.line,
        headers: row.headers || [],
        cells: row.cells || [],
        columnMap: row.columnMap || {},
        sdkName: sdkDisclosureRowSdkName(row),
        vagueCells,
        tableRowCount: rowCountByTable.get(row.tableId) || rows.length,
        row: sdkDisclosureRowSummary(row),
        rowText: row.rowText || (row.cells || []).join(" | ")
      };
    })
    .filter(Boolean);
}

function sdkDisclosureVagueCellsForRow(row) {
  const vagueCells = [];
  for (const column of ["purpose", "data", "sharing"]) {
    const value = sdkDisclosureRowColumnValue(row, column);
    if (!String(value || "").trim()) continue;
    const reason = sdkDisclosureVagueCellReason(value, column);
    if (!reason) continue;
    vagueCells.push({
      column,
      value,
      reason
    });
  }
  return vagueCells;
}

function sdkDisclosureVagueCellReason(value, column) {
  const text = String(value || "").trim();
  const lower = text.toLowerCase();
  const compact = lower.replace(/[\s._/\\|，,。；;:：\-—–]+/g, "");
  if (/^(?:-|—|–|n\/?a|na|none|null)$/i.test(text) || ["无", "暂无", "不涉及", "不适用"].includes(compact)) {
    return "placeholder";
  }
  if (/见.*(隐私|政策|说明)|详见|参见|see\s+(privacy|policy)|refer\s+to|as\s+described/i.test(text)) {
    return "reference_only";
  }
  if (/业务需要|服务需要|运营需要|必要服务|提供服务|改善服务|as\s+needed|business\s+needs?|service\s+needs?|service\s+provision/i.test(text)) {
    return "generic_purpose";
  }
  if (/^(必要|相关|部分|业务|用户|个人|设备|基础|服务)?(信息|数据|资料)$/.test(compact)) {
    return column === "data" ? "generic_data_type" : "generic_description";
  }
  if (/^(necessary|related|business|user|personal|device|basic|service)\s+(information|data)$/.test(lower)) {
    return column === "data" ? "generic_data_type" : "generic_description";
  }
  if (/^(shared\s+with\s+)?(third\s+part(y|ies)|external\s+provider|partners?)$/i.test(text)) {
    return "generic_sharing";
  }
  if (/^(第三方|合作方|外部服务商|服务提供商)$/.test(compact)) {
    return "generic_sharing";
  }
  return "";
}

function sdkDisclosureCopyPasteSignatureForRow(row) {
  const repeatedColumns = ["purpose", "data", "sharing"];
  const valuesByColumn = {};
  const normalizedByColumn = {};
  for (const column of repeatedColumns) {
    const value = sdkDisclosureRowColumnValue(row, column);
    if (!String(value || "").trim()) return null;
    if (sdkDisclosureVagueCellReason(value, column)) return null;
    const normalized = normalizeSdkDisclosureCellValue(value);
    if (!normalized) return null;
    valuesByColumn[column] = value;
    normalizedByColumn[column] = normalized;
  }
  return {
    signature: repeatedColumns.map((column) => `${column}:${normalizedByColumn[column]}`).join("|"),
    repeatedColumns,
    valuesByColumn
  };
}

function sdkDisclosureTableConflictIssuesForRows(rows) {
  const groups = new Map();
  for (const row of rows) {
    const sdkName = sdkDisclosureRowSdkName(row);
    const normalizedSdkName = normalizeSdkDisclosureNameKey(sdkName);
    if (!normalizedSdkName) continue;
    if (!groups.has(normalizedSdkName)) {
      groups.set(normalizedSdkName, {
        sdkName,
        normalizedSdkName,
        rows: []
      });
    }
    groups.get(normalizedSdkName).rows.push(row);
  }

  const issues = [];
  for (const group of groups.values()) {
    if (group.rows.length < 2) continue;
    const valuesByColumn = {};
    const conflictingColumns = [];
    for (const column of ["purpose", "data", "sharing"]) {
      const values = sdkDisclosureConflictValuesForColumn(group.rows, column);
      if (values.length <= 1) continue;
      conflictingColumns.push(column);
      valuesByColumn[column] = values;
    }
    if (conflictingColumns.length === 0) continue;
    issues.push({
      sdkName: group.sdkName,
      normalizedSdkName: group.normalizedSdkName,
      conflictingColumns,
      valuesByColumn,
      rowCount: group.rows.length,
      rows: group.rows.map(sdkDisclosureRowSummary)
    });
  }
  return issues;
}

function sdkDisclosureTableDependencyAlignmentIssues(facts) {
  const rows = facts.submissionMaterials?.sdkDisclosureRows || [];
  if (rows.length === 0) return [];
  const dependencies = dedupeDetails(
    (facts.dependencyDetails || []).filter(requiresNamedSdkDisclosure),
    (item) => `${item.file}:${item.line}:${item.name}:${item.matrixId || ""}`
  );
  if (dependencies.length === 0) return [];
  const tableFiles = unique(rows.map((row) => row.file).filter(Boolean));
  const knownDependencies = dependencies.map(sdkDisclosureDependencySummary);
  const issues = [];

  dependencies.forEach((dependency) => {
    const expectedNames = sdkDisclosureAliases(dependency);
    const matches = findSdkDisclosureTableRows(rows, expectedNames);
    if (matches.length > 0) return;
    issues.push({
      type: "missing_table_row",
      dependency: dependency.name,
      vendor: dependency.vendor || "",
      matrixId: dependency.matrixId || "",
      expectedNames,
      evidence: {
        file: dependency.file,
        line: dependency.line,
        excerpt: dependency.name
      },
      tableRowCount: rows.length,
      tableFiles,
      knownDependencies
    });
  });

  rows.forEach((row) => {
    const sdkName = sdkDisclosureRowSdkName(row);
    const normalizedSdkName = normalizeSdkDisclosureNameKey(sdkName);
    if (!normalizedSdkName || isGenericSdkDisclosureName(sdkName)) return;
    const dependency = findDependencyForSdkDisclosureRow(row, dependencies);
    if (dependency) return;
    issues.push({
      type: "unmatched_table_row",
      sdkName,
      normalizedSdkName,
      row: sdkDisclosureRowSummary(row),
      tableRowCount: rows.length,
      tableFiles,
      knownDependencies
    });
  });

  return issues;
}

function sdkDisclosureTableAmbiguityIssuesForFacts(facts) {
  const rows = facts.submissionMaterials?.sdkDisclosureRows || [];
  if (rows.length === 0) return [];
  const dependencies = dedupeDetails(
    (facts.dependencyDetails || []).filter(requiresNamedSdkDisclosure),
    sdkDisclosureDependencyIdentity
  );
  if (dependencies.length < 2) return [];
  const tableFiles = unique(rows.map((row) => row.file).filter(Boolean));
  const issues = [];

  rows.forEach((row) => {
    const matches = findSdkDisclosureRowSdkNameDependencyMatches(row, dependencies);
    if (matches.length < 2) return;
    issues.push({
      type: "multi_dependency_row",
      sdkName: sdkDisclosureRowSdkName(row),
      normalizedSdkName: normalizeSdkDisclosureNameKey(sdkDisclosureRowSdkName(row)),
      row: sdkDisclosureRowSummary(row),
      matchedDependencies: matches.map((match) => ({
        ...sdkDisclosureDependencySummary(match.dependency),
        matchedName: match.matchedName,
        matchedColumn: match.matchedColumn
      })),
      matchedNames: unique(matches.map((match) => match.matchedName)),
      tableRowCount: rows.length,
      tableFiles
    });
  });

  return issues;
}

function sdkDisclosureTableVendorMismatchIssuesForFacts(facts) {
  const rows = facts.submissionMaterials?.sdkDisclosureRows || [];
  if (rows.length === 0) return [];
  const dependencies = dedupeDetails(
    (facts.dependencyDetails || []).filter(requiresNamedSdkDisclosure),
    sdkDisclosureDependencyIdentity
  );
  if (dependencies.length === 0) return [];
  const tableFiles = unique(rows.map((row) => row.file).filter(Boolean));
  const ambiguousRowKeys = new Set((facts.submissionMaterials?.sdkDisclosureTableAmbiguityIssues || [])
    .map((issue) => sdkDisclosureRowKey(issue.row)));
  const issues = [];

  rows.forEach((row) => {
    if (ambiguousRowKeys.has(sdkDisclosureRowKey(row))) return;
    const vendorValue = sdkDisclosureRowColumnValue(row, "vendor");
    if (!vendorValue) return;
    const match = findSdkDisclosureRowDependencyMatches(row, dependencies)[0];
    if (!match) return;
    const expectedNames = sdkDisclosureVendorAliases(match.dependency);
    if (sdkDisclosureTextMatchesAliases(vendorValue, expectedNames)) return;
    const otherDependencyMatches = dependencies
      .filter((dependency) => sdkDisclosureDependencyIdentity(dependency) !== sdkDisclosureDependencyIdentity(match.dependency))
      .map((dependency) => ({
        dependency,
        matchedName: sdkDisclosureMatchedAlias(vendorValue, sdkDisclosureVendorAliases(dependency))
      }))
      .filter((item) => item.matchedName)
      .map((item) => ({
        ...sdkDisclosureDependencySummary(item.dependency),
        matchedName: item.matchedName
      }));
    issues.push({
      type: "vendor_mismatch",
      sdkName: sdkDisclosureRowSdkName(row),
      vendorValue,
      expectedVendors: sdkDisclosureExpectedVendors(match.dependency),
      expectedNames,
      mismatchReason: otherDependencyMatches.length > 0 ? "matches_other_dependency_vendor" : "unexpected_vendor_value",
      matchedDependency: {
        ...sdkDisclosureDependencySummary(match.dependency),
        matchedName: match.matchedName,
        matchedColumn: match.matchedColumn
      },
      otherDependencyMatches,
      row: sdkDisclosureRowSummary(row),
      tableRowCount: rows.length,
      tableFiles
    });
  });

  return issues;
}

function sdkDisclosureTableCopyPasteIssuesForFacts(facts) {
  const rows = facts.submissionMaterials?.sdkDisclosureRows || [];
  if (rows.length < 2) return [];
  const dependencies = dedupeDetails(
    (facts.dependencyDetails || []).filter(requiresNamedSdkDisclosure),
    sdkDisclosureDependencyIdentity
  );
  if (dependencies.length < 2) return [];
  const tableFiles = unique(rows.map((row) => row.file).filter(Boolean));
  const ambiguousRowKeys = new Set((facts.submissionMaterials?.sdkDisclosureTableAmbiguityIssues || [])
    .map((issue) => sdkDisclosureRowKey(issue.row)));
  const groups = new Map();

  rows.forEach((row) => {
    if (ambiguousRowKeys.has(sdkDisclosureRowKey(row))) return;
    const sdkName = sdkDisclosureRowSdkName(row);
    const normalizedSdkName = normalizeSdkDisclosureNameKey(sdkName);
    if (!normalizedSdkName || isGenericSdkDisclosureName(sdkName)) return;
    const match = findSdkDisclosureRowDependencyMatches(row, dependencies)[0];
    if (!match) return;
    const signature = sdkDisclosureCopyPasteSignatureForRow(row);
    if (!signature) return;
    if (!groups.has(signature.signature)) {
      groups.set(signature.signature, {
        type: "duplicate_disclosure_signature",
        signature: signature.signature,
        repeatedColumns: signature.repeatedColumns,
        valuesByColumn: signature.valuesByColumn,
        rows: []
      });
    }
    groups.get(signature.signature).rows.push({
      sdkName,
      normalizedSdkName,
      row: sdkDisclosureRowSummary(row),
      matchedDependency: {
        ...sdkDisclosureDependencySummary(match.dependency),
        matchedName: match.matchedName,
        matchedColumn: match.matchedColumn
      }
    });
  });

  return Array.from(groups.values())
    .filter((issue) => {
      const sdkNames = new Set(issue.rows.map((row) => row.normalizedSdkName).filter(Boolean));
      const dependencyIds = new Set(issue.rows.map((row) => sdkDisclosureDependencyIdentity({
        name: row.matchedDependency?.dependency,
        vendor: row.matchedDependency?.vendor,
        matrixId: row.matchedDependency?.matrixId
      })));
      return issue.rows.length >= 2 && sdkNames.size >= 2 && dependencyIds.size >= 2;
    })
    .map((issue) => ({
      ...issue,
      matchedDependencies: issue.rows.map((row) => row.matchedDependency),
      tableRowCount: rows.length,
      tableFiles
    }));
}

function sdkDisclosureTableDuplicateRowIssuesForFacts(facts) {
  const rows = facts.submissionMaterials?.sdkDisclosureRows || [];
  if (rows.length < 2) return [];
  const dependencies = dedupeDetails(
    (facts.dependencyDetails || []).filter(requiresNamedSdkDisclosure),
    sdkDisclosureDependencyIdentity
  );
  if (dependencies.length === 0) return [];
  const tableFiles = unique(rows.map((row) => row.file).filter(Boolean));
  const ambiguousRowKeys = new Set((facts.submissionMaterials?.sdkDisclosureTableAmbiguityIssues || [])
    .map((issue) => sdkDisclosureRowKey(issue.row)));
  const conflictSdkNames = new Set((facts.submissionMaterials?.sdkDisclosureTableConflictIssues || [])
    .map((issue) => issue.normalizedSdkName)
    .filter(Boolean));
  const groups = new Map();

  rows.forEach((row) => {
    if (ambiguousRowKeys.has(sdkDisclosureRowKey(row))) return;
    const sdkName = sdkDisclosureRowSdkName(row);
    const normalizedSdkName = normalizeSdkDisclosureNameKey(sdkName);
    if (!normalizedSdkName || isGenericSdkDisclosureName(sdkName)) return;
    if (conflictSdkNames.has(normalizedSdkName)) return;
    const match = findSdkDisclosureRowDependencyMatches(row, dependencies)[0];
    if (!match) return;
    const signature = sdkDisclosureCopyPasteSignatureForRow(row);
    if (!signature) return;
    const dependencyId = sdkDisclosureDependencyIdentity(match.dependency);
    const key = `${normalizedSdkName}|${dependencyId}|${signature.signature}`;
    if (!groups.has(key)) {
      groups.set(key, {
        type: "duplicate_sdk_row",
        signature: signature.signature,
        repeatedColumns: signature.repeatedColumns,
        valuesByColumn: signature.valuesByColumn,
        sdkName,
        normalizedSdkName,
        matchedDependency: {
          ...sdkDisclosureDependencySummary(match.dependency),
          matchedName: match.matchedName,
          matchedColumn: match.matchedColumn
        },
        rows: []
      });
    }
    groups.get(key).rows.push({
      sdkName,
      normalizedSdkName,
      row: sdkDisclosureRowSummary(row),
      matchedDependency: {
        ...sdkDisclosureDependencySummary(match.dependency),
        matchedName: match.matchedName,
        matchedColumn: match.matchedColumn
      }
    });
  });

  return Array.from(groups.values())
    .filter((issue) => issue.rows.length >= 2)
    .map((issue) => ({
      ...issue,
      rowCount: issue.rows.length,
      tableRowCount: rows.length,
      tableFiles
    }));
}

function sdkDisclosureTableTopicAlignmentIssues(facts) {
  const rows = facts.submissionMaterials?.sdkDisclosureRows || [];
  if (rows.length === 0) return [];
  const dependencies = dedupeDetails(
    (facts.dependencyDetails || []).filter(requiresNamedSdkDisclosure),
    (item) => `${item.file}:${item.line}:${item.name}:${item.matrixId || ""}`
  );
  if (dependencies.length === 0) return [];
  const projectTopics = sdkDisclosureProjectTopics(facts);
  const tableFiles = unique(rows.map((row) => row.file).filter(Boolean));
  const ambiguousRowKeys = new Set((facts.submissionMaterials?.sdkDisclosureTableAmbiguityIssues || [])
    .map((issue) => sdkDisclosureRowKey(issue.row)));
  const issues = [];

  rows.forEach((row) => {
    if (ambiguousRowKeys.has(sdkDisclosureRowKey(row))) return;
    const dependency = findDependencyForSdkDisclosureRow(row, dependencies);
    if (!dependency) return;
    const rowTopics = sdkDisclosureTopicsForRow(row);
    const requiredTopics = sdkDisclosureRequiredTopics(dependency);
    const rowSummary = sdkDisclosureRowSummary(row);
    const common = {
      dependency: dependency.name,
      vendor: dependency.vendor || "",
      matrixId: dependency.matrixId || "",
      sdkName: sdkDisclosureRowSdkName(row),
      normalizedSdkName: normalizeSdkDisclosureNameKey(sdkDisclosureRowSdkName(row)),
      row: rowSummary,
      rowTopics,
      projectTopics,
      requiredTopics,
      tableRowCount: rows.length,
      tableFiles,
      dependencyEvidence: sdkDisclosureDependencySummary(dependency)
    };
    const unbackedTopics = rowTopics.filter((topic) => !projectTopics.includes(topic) && !requiredTopics.includes(topic));
    if (unbackedTopics.length > 0) {
      issues.push({
        type: "unbacked_table_topic",
        ...common,
        unbackedTopics
      });
    }
    const missingTopics = requiredTopics.filter((topic) => !rowTopics.includes(topic));
    if (missingTopics.length > 0) {
      issues.push({
        type: "missing_dependency_topic",
        ...common,
        missingTopics
      });
    }
  });

  return issues;
}

function findDependencyForSdkDisclosureRow(row, dependencies) {
  return findSdkDisclosureRowDependencyMatches(row, dependencies)[0]?.dependency || null;
}

function findSdkDisclosureRowDependencyMatches(row, dependencies) {
  const matches = [];
  const seen = new Set();
  for (const dependency of dependencies) {
    const identity = sdkDisclosureDependencyIdentity(dependency);
    if (seen.has(identity)) continue;
    const aliases = sdkDisclosureAliases(dependency);
    for (const alias of aliases) {
      const matchedColumn = findSdkAliasColumn(row, alias);
      if (matchedColumn < 0) continue;
      seen.add(identity);
      matches.push({
        dependency,
        matchedName: alias,
        matchedColumn
      });
      break;
    }
  }
  return matches;
}

function findSdkDisclosureRowSdkNameDependencyMatches(row, dependencies) {
  const sdkColumnIndexes = row.columnMap?.sdk || [];
  if (sdkColumnIndexes.length === 0) return findSdkDisclosureRowDependencyMatches(row, dependencies);
  const matches = [];
  const seen = new Set();
  for (const dependency of dependencies) {
    const identity = sdkDisclosureDependencyIdentity(dependency);
    if (seen.has(identity)) continue;
    const aliases = sdkDisclosureAliases(dependency);
    for (const alias of aliases) {
      const matchedColumn = findSdkAliasColumnInIndexes(row, alias, sdkColumnIndexes);
      if (matchedColumn < 0) continue;
      seen.add(identity);
      matches.push({
        dependency,
        matchedName: alias,
        matchedColumn
      });
      break;
    }
  }
  return matches;
}

function sdkDisclosureDependencyIdentity(dependency) {
  const matrixId = String(dependency?.matrixId || "").trim().toLowerCase();
  if (matrixId) return `matrix:${matrixId}`;
  const vendor = String(dependency?.vendor || "").trim().toLowerCase();
  const name = String(dependency?.name || "").trim().toLowerCase();
  return `${vendor}:${name}`;
}

function sdkDisclosureRowKey(row) {
  return `${row?.file || ""}:${row?.line || 1}:${row?.rowText || (row?.cells || []).join(" | ")}`;
}

function sdkDisclosureDependencySummary(dependency) {
  return {
    dependency: dependency.name || "",
    vendor: dependency.vendor || "",
    matrixId: dependency.matrixId || "",
    kind: dependency.kind || "general",
    source: dependency.source || "heuristic",
    evidence: {
      file: dependency.file || "",
      line: dependency.line || 1,
      excerpt: dependency.name || ""
    }
  };
}

function sdkDisclosureExpectedVendors(dependency) {
  const matrixEntry = dependency?.matrixId
    ? (sdkRiskMatrix.entries || []).find((entry) => entry.id === dependency.matrixId)
    : findSdkMatrixEntry(dependency?.name);
  return unique([
    dependency?.vendor,
    matrixEntry?.vendor,
    matrixEntry?.name
  ].filter(Boolean));
}

function sdkDisclosureVendorAliases(dependency) {
  const matrixEntry = dependency?.matrixId
    ? (sdkRiskMatrix.entries || []).find((entry) => entry.id === dependency.matrixId)
    : findSdkMatrixEntry(dependency?.name);
  const aliases = new Set();
  addSdkDisclosureAlias(aliases, dependency?.vendor);
  addSdkDisclosureAlias(aliases, matrixEntry?.vendor);
  addSdkDisclosureAlias(aliases, matrixEntry?.name);
  addSdkDisclosureAlias(aliases, dependency?.name);
  addSdkDisclosureAlias(aliases, dependency?.matrixId);
  (matrixEntry?.packagePatterns || []).forEach((pattern) => addSdkDisclosureAlias(aliases, pattern));
  sdkNameFragments(dependency?.name).forEach((fragment) => addSdkDisclosureAlias(aliases, fragment));
  return Array.from(aliases)
    .filter((alias) => alias.length >= 3)
    .sort((a, b) => b.length - a.length || a.localeCompare(b));
}

function sdkDisclosureTextMatchesAliases(value, aliases) {
  return Boolean(sdkDisclosureMatchedAlias(value, aliases));
}

function sdkDisclosureMatchedAlias(value, aliases) {
  const text = String(value || "").toLowerCase();
  const normalized = normalizeSdkDisclosureNameKey(value);
  for (const alias of aliases || []) {
    const lowerAlias = String(alias || "").toLowerCase();
    const normalizedAlias = normalizeSdkDisclosureNameKey(alias);
    if (!lowerAlias && !normalizedAlias) continue;
    if (lowerAlias && text.includes(lowerAlias)) return alias;
    if (normalizedAlias && normalized.includes(normalizedAlias)) return alias;
  }
  return "";
}

function sdkDisclosureConflictValuesForColumn(rows, column) {
  const byValue = new Map();
  for (const row of rows) {
    const value = sdkDisclosureRowColumnValue(row, column);
    const key = normalizeSdkDisclosureCellValue(value);
    if (!key) continue;
    if (!byValue.has(key)) {
      byValue.set(key, {
        value,
        scriptProfile: disclosureValueScriptProfile(value),
        rows: []
      });
    }
    byValue.get(key).rows.push(sdkDisclosureRowSummary(row));
  }
  const values = Array.from(byValue.values());
  const byScript = new Map();
  values.forEach((item) => {
    if (!byScript.has(item.scriptProfile)) byScript.set(item.scriptProfile, []);
    byScript.get(item.scriptProfile).push(item);
  });
  return Array.from(byScript.values()).find((items) => items.length > 1) || [];
}

function sdkDisclosureRowColumnValue(row, column) {
  const indexes = row.columnMap?.[column] || [];
  return indexes
    .map((index) => String(row.cells?.[index] || "").trim())
    .filter(Boolean)
    .join(" / ");
}

function emptySdkDisclosureRequiredCells(row) {
  return sdkDisclosureRequiredTableColumns().filter((column) => {
    const indexes = row.columnMap?.[column] || [];
    if (indexes.length === 0) return false;
    return indexes.every((index) => isEmptyDisclosureCell(row.cells?.[index]));
  });
}

function isEmptyDisclosureCell(value) {
  return String(value || "").trim() === "";
}

function sdkDisclosureRowSdkName(row) {
  const indexes = [
    ...(row.columnMap?.sdk || []),
    ...(row.columnMap?.vendor || [])
  ];
  for (const index of indexes) {
    const value = String(row.cells?.[index] || "").trim();
    if (value) return value;
  }
  return "";
}

function sdkDisclosureRowSummary(row) {
  return {
    file: row.file || "",
    line: row.line || 1,
    format: row.format || "",
    tableId: row.tableId || "",
    headers: row.headers || [],
    cells: row.cells || [],
    rowText: row.rowText || (row.cells || []).join(" | ")
  };
}

function normalizeSdkDisclosureNameKey(value) {
  return cleanDisclosureCell(value)
    .toLowerCase()
    .replace(/\bsdk\b/g, "")
    .replace(/第三方|服务|名称/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, "")
    .trim();
}

function isGenericSdkDisclosureName(value) {
  const text = cleanDisclosureCell(value).toLowerCase();
  if (!text) return true;
  return /^(sdk|third[- ]?party sdk|third party|第三方|第三方sdk|第三方 sdk|其他|others?)$/.test(text);
}

function normalizeSdkDisclosureCellValue(value) {
  return cleanDisclosureCell(value)
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/[，,。.;；:：、]/g, "")
    .trim();
}

function disclosureValueScriptProfile(value) {
  const text = String(value || "");
  const hasCjk = /[\u3400-\u9fff]/.test(text);
  const hasLatin = /[a-z]/i.test(text);
  if (hasCjk && hasLatin) return "mixed";
  if (hasCjk) return "cjk";
  if (hasLatin) return "latin";
  return "other";
}

function sdkDisclosureRequiredTableColumns() {
  return ["sdk", "purpose", "data", "sharing"];
}

function presentSdkDisclosureColumns(columnMap) {
  return sdkDisclosureRequiredTableColumns().filter((column) => (columnMap[column] || []).length > 0);
}

function missingSdkDisclosureColumns(columnMap) {
  return sdkDisclosureRequiredTableColumns().filter((column) => column !== "sdk" && (columnMap[column] || []).length === 0);
}

function sdkDisclosureColumnMap(headers) {
  const map = {
    sdk: [],
    vendor: [],
    purpose: [],
    data: [],
    sharing: []
  };
  headers.forEach((header, index) => {
    const value = String(header || "").toLowerCase();
    if (/sdk|第三方|名称|name|服务|service/.test(value)) map.sdk.push(index);
    if (/供应商|厂商|vendor|provider|company|主体/.test(value)) map.vendor.push(index);
    if (/用途|目的|场景|功能|purpose|use|usage|scene/.test(value)) map.purpose.push(index);
    if (/数据|信息|个人信息|类型|范围|data|information|type|scope/.test(value)) map.data.push(index);
    if (/共享|提供|传输|share|sharing|transfer/.test(value)) map.sharing.push(index);
  });
  return map;
}

function normalizeRelative(file) {
  return String(file || "").replace(/\\/g, "/");
}

function normalizeProjectPath(file) {
  const normalized = normalizeRelative(file).replace(/^\.?\//, "");
  return normalized.replace(/\/+$/, "");
}

function moduleRootForConfig(file) {
  const normalized = normalizeRelative(file);
  const suffix = "/src/main/module.json5";
  if (normalized.toLowerCase().endsWith(suffix)) {
    return normalized.slice(0, normalized.length - suffix.length);
  }
  const parts = normalized.split("/");
  const index = parts.findIndex((part, itemIndex) => part === "src" && parts[itemIndex + 1] === "main");
  if (index > 0) return parts.slice(0, index).join("/");
  return parts.slice(0, -1).join("/");
}

function moduleRootForResource(file) {
  const normalized = normalizeRelative(file);
  const marker = "/src/main/resources/";
  const index = normalized.toLowerCase().indexOf(marker);
  if (index !== -1) return normalized.slice(0, index);
  return moduleRootForConfig(file);
}

function normalizeModuleSourcePath(moduleRoot, sourcePath) {
  const root = normalizeProjectPath(moduleRoot);
  const source = normalizeProjectPath(sourcePath);
  if (!source) return root;
  if (root && source.startsWith(`${root}/`)) return source;
  if (source.startsWith("src/main/")) return root ? `${root}/${source}` : source;
  return root ? `${root}/src/main/${source}` : `src/main/${source}`;
}

function normalizeProfilePagePath(moduleRoot, page) {
  const root = normalizeProjectPath(moduleRoot);
  const source = normalizeProjectPath(page);
  const pageSource = path.extname(source) ? source : `${source}.ets`;
  return root ? `${root}/src/main/ets/${pageSource}` : `src/main/ets/${pageSource}`;
}

function readXmlAttribute(text, name) {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pattern = new RegExp(`${escaped}\\s*=\\s*["']([^"']+)["']`, "i");
  const match = String(text || "").match(pattern);
  return match ? match[1] : "";
}

function componentBlock(content, index, tag) {
  const text = String(content || "");
  const startTagEnd = text.indexOf(">", index);
  if (startTagEnd !== -1) {
    const startTag = text.slice(index, startTagEnd + 1);
    if (/\/\s*>$/.test(startTag)) return startTag;
  }
  const endTag = `</${tag}>`;
  const end = text.indexOf(endTag, index);
  if (end === -1) return text.slice(index, index + 400);
  return text.slice(index, end + endTag.length);
}

function countMatches(text, pattern) {
  return Array.from(String(text || "").matchAll(pattern)).length;
}

function extractAndroidIntentNames(block, tag) {
  const pattern = new RegExp(`<${tag}\\b[^>]*(?:android:)?name\\s*=\\s*["']([^"']+)["'][^>]*>`, "gi");
  return Array.from(String(block || "").matchAll(pattern)).map((match) => match[1]);
}

function extractAndroidIntentFilters(block) {
  const filters = [];
  const pattern = /<intent-filter\b([^>]*)>([\s\S]*?)<\/intent-filter>/gi;
  for (const match of String(block || "").matchAll(pattern)) {
    const text = match[0] || "";
    const attrs = match[1] || "";
    filters.push({
      text,
      attrs,
      autoVerify: readXmlAttribute(attrs, "android:autoVerify") || readXmlAttribute(attrs, "autoVerify"),
      actions: extractAndroidIntentNames(text, "action"),
      categories: extractAndroidIntentNames(text, "category"),
      data: extractAndroidIntentData(text)
    });
  }
  return filters;
}

function extractAndroidIntentData(block) {
  const data = [];
  const pattern = /<data\b([^>]*)\/?>/gi;
  for (const match of String(block || "").matchAll(pattern)) {
    const attrs = match[1] || "";
    data.push({
      scheme: readXmlAttribute(attrs, "android:scheme") || readXmlAttribute(attrs, "scheme"),
      host: readXmlAttribute(attrs, "android:host") || readXmlAttribute(attrs, "host"),
      port: readXmlAttribute(attrs, "android:port") || readXmlAttribute(attrs, "port"),
      path: readXmlAttribute(attrs, "android:path") || readXmlAttribute(attrs, "path"),
      pathPrefix: readXmlAttribute(attrs, "android:pathPrefix") || readXmlAttribute(attrs, "pathPrefix"),
      pathPattern: readXmlAttribute(attrs, "android:pathPattern") || readXmlAttribute(attrs, "pathPattern"),
      mimeType: readXmlAttribute(attrs, "android:mimeType") || readXmlAttribute(attrs, "mimeType"),
      raw: match[0] || ""
    });
  }
  return data;
}

function androidDeepLinksForFilter(facts, relative, lines, componentType, componentName, componentAttrs, filter) {
  const actions = filter.actions || [];
  const categories = filter.categories || [];
  const isView = actions.includes("android.intent.action.VIEW");
  const isBrowsable = categories.includes("android.intent.category.BROWSABLE");
  const autoVerify = String(filter.autoVerify || "").toLowerCase() === "true";
  if (actions.some(isAndroidShareAction) && !isView && !isBrowsable && !autoVerify) return [];
  const dataItems = (filter.data || []).filter((item) => item.scheme || item.host || item.path || item.pathPrefix || item.pathPattern || item.mimeType);
  if (!isView && !isBrowsable && !autoVerify && dataItems.length === 0) return [];
  const candidates = dataItems.length > 0 ? dataItems : [{ scheme: "", host: "", port: "", path: "", pathPrefix: "", pathPattern: "", mimeType: "", raw: "" }];
  return candidates.map((data) => {
    const excerpt = data.host || data.scheme || data.path || data.pathPrefix || data.pathPattern || componentName;
    return {
      componentType,
      componentName,
      exported: readXmlAttribute(componentAttrs, "android:exported") || "",
      actions,
      categories,
      autoVerify,
      browsable: isBrowsable,
      scheme: data.scheme || "",
      host: data.host || "",
      port: data.port || "",
      path: data.path || "",
      pathPrefix: data.pathPrefix || "",
      pathPattern: data.pathPattern || "",
      mimeType: data.mimeType || "",
      file: relative,
      line: findLine(lines, excerpt),
      excerpt,
      migrationRisk: androidDeepLinkMigrationRisk(data, autoVerify, isBrowsable),
      migrationAction: androidDeepLinkMigrationAction(data, autoVerify, isBrowsable)
    };
  });
}

function androidShareIntentsForFilter(relative, lines, componentType, componentName, componentAttrs, filter) {
  const actions = filter.actions || [];
  const categories = filter.categories || [];
  const shareActions = actions.filter(isAndroidShareAction);
  if (shareActions.length === 0) return [];
  const dataItems = filter.data && filter.data.length > 0 ? filter.data : [{ mimeType: "", raw: "" }];
  return shareActions.flatMap((action) => dataItems.map((data) => {
    const mimeType = data.mimeType || "";
    const excerpt = mimeType || action || componentName;
    const risk = androidShareIntentRisk({ action, mimeType, kind: "manifest_share_target" });
    return {
      kind: "manifest_share_target",
      componentType,
      componentName,
      exported: readXmlAttribute(componentAttrs, "android:exported") || "",
      action,
      actions,
      categories,
      mimeType,
      sourcePattern: "manifest_intent_filter",
      usesFileProvider: false,
      grantsReadPermission: false,
      file: relative,
      line: findLine(lines, excerpt),
      excerpt,
      migrationRisk: risk,
      migrationAction: androidShareIntentAction(risk)
    };
  }));
}

function androidMediaIntentsForFilter(relative, lines, componentType, componentName, componentAttrs, filter) {
  const actions = filter.actions || [];
  const categories = filter.categories || [];
  const mediaActions = actions.filter(isAndroidMediaAction);
  if (mediaActions.length === 0) return [];
  const dataItems = filter.data && filter.data.length > 0 ? filter.data : [{ mimeType: "", raw: "" }];
  return mediaActions.flatMap((action) => dataItems.map((data) => {
    const mimeType = data.mimeType || "";
    const signal = androidMediaActionSignal(action, mimeType);
    const excerpt = mimeType || action || componentName;
    return {
      kind: "manifest_media_intent",
      componentType,
      componentName,
      exported: readXmlAttribute(componentAttrs, "android:exported") || "",
      action,
      actions,
      categories,
      mimeType,
      signal,
      api: action,
      name: componentName,
      sourcePattern: "manifest_intent_filter",
      file: relative,
      line: findLine(lines, excerpt),
      excerpt,
      topics: androidMediaActionTopics(action, mimeType),
      migrationRisk: androidMediaMigrationRisk({ signal, action, mimeType, kind: "manifest_media_intent" }),
      migrationAction: androidMediaMigrationAction({ signal, action, mimeType, kind: "manifest_media_intent" })
    };
  }));
}

function addAndroidDeepLink(facts, link) {
  const normalized = {
    componentType: link.componentType || "",
    componentName: link.componentName || "",
    exported: link.exported || "",
    actions: link.actions || [],
    categories: link.categories || [],
    autoVerify: Boolean(link.autoVerify),
    browsable: Boolean(link.browsable),
    scheme: link.scheme || "",
    host: link.host || "",
    port: link.port || "",
    path: link.path || "",
    pathPrefix: link.pathPrefix || "",
    pathPattern: link.pathPattern || "",
    mimeType: link.mimeType || "",
    file: link.file,
    line: link.line || 1,
    excerpt: link.excerpt || link.host || link.scheme || link.componentName,
    migrationRisk: link.migrationRisk || androidDeepLinkMigrationRisk(link, link.autoVerify, link.browsable),
    migrationAction: link.migrationAction || androidDeepLinkMigrationAction(link, link.autoVerify, link.browsable)
  };
  facts.androidDeepLinks.push(normalized);
  facts.capabilities.push("深链/App Links");
  addEvidence(facts, "android.deep_link.detected", normalized.file, normalized.line, normalized.excerpt, `检测到 Android 深链/App Links 入口 ${normalized.componentName}`, {
    componentType: normalized.componentType,
    componentName: normalized.componentName,
    autoVerify: normalized.autoVerify,
    browsable: normalized.browsable,
    scheme: normalized.scheme,
    host: normalized.host,
    path: normalized.path,
    pathPrefix: normalized.pathPrefix,
    pathPattern: normalized.pathPattern,
    migrationRisk: normalized.migrationRisk,
    migrationAction: normalized.migrationAction
  });
}

function addAndroidShareIntent(facts, share) {
  const normalized = {
    kind: share.kind || "share_signal",
    componentType: share.componentType || "",
    componentName: share.componentName || "",
    exported: share.exported || "",
    action: share.action || "",
    actions: share.actions || [],
    categories: share.categories || [],
    mimeType: share.mimeType || "",
    sourcePattern: share.sourcePattern || "",
    usesFileProvider: Boolean(share.usesFileProvider),
    grantsReadPermission: Boolean(share.grantsReadPermission),
    file: share.file,
    line: share.line || 1,
    excerpt: share.excerpt || share.mimeType || share.action || share.componentName,
    migrationRisk: share.migrationRisk || androidShareIntentRisk(share),
    migrationAction: share.migrationAction || androidShareIntentAction(share.migrationRisk || androidShareIntentRisk(share))
  };
  facts.androidShareIntents.push(normalized);
  facts.capabilities.push("分享/系统 Intent");
  if (normalized.usesFileProvider || normalized.grantsReadPermission || /stream|file|image|video|pdf|octet/i.test(normalized.mimeType)) {
    facts.capabilities.push("文件访问");
  }
  addEvidence(facts, "android.share_intent.signal", normalized.file, normalized.line, normalized.excerpt, `检测到 Android 分享/系统 Intent 信号 ${normalized.action || normalized.sourcePattern}`, {
    kind: normalized.kind,
    componentType: normalized.componentType,
    componentName: normalized.componentName,
    action: normalized.action,
    mimeType: normalized.mimeType,
    sourcePattern: normalized.sourcePattern,
    usesFileProvider: normalized.usesFileProvider,
    grantsReadPermission: normalized.grantsReadPermission,
    migrationRisk: normalized.migrationRisk,
    migrationAction: normalized.migrationAction
  });
}

function addAndroidWebViewSignal(facts, signal) {
  const normalized = {
    kind: signal.kind || "source_webview_call",
    signal: signal.signal || "",
    api: signal.api || "",
    sourceLanguage: signal.sourceLanguage || "",
    sourcePattern: signal.sourcePattern || signal.signal || "",
    topics: signal.topics || [],
    file: signal.file,
    line: signal.line || 1,
    excerpt: signal.excerpt || signal.api || signal.signal,
    migrationRisk: signal.migrationRisk || androidWebViewMigrationRisk(signal),
    migrationAction: signal.migrationAction || androidWebViewMigrationAction(signal),
    details: signal.details || {}
  };
  facts.androidWebViewSignals.push(normalized);
  facts.capabilities.push("WebView");
  if ((normalized.topics || []).some((topic) => ["file", "file_upload", "download"].includes(topic))) {
    facts.capabilities.push("文件访问");
  }
  const evidenceKind = normalized.sourceLanguage === "arkts" ? "arkts.webview.signal" : "android.webview.signal";
  const label = normalized.sourceLanguage === "arkts" ? "ArkTS WebView/ArkWeb" : "Android WebView";
  addEvidence(facts, evidenceKind, normalized.file, normalized.line, normalized.excerpt, `检测到 ${label} 信号 ${normalized.api || normalized.signal}`, {
    kind: normalized.kind,
    signal: normalized.signal,
    api: normalized.api,
    sourceLanguage: normalized.sourceLanguage || "android",
    sourcePattern: normalized.sourcePattern,
    topics: normalized.topics,
    migrationRisk: normalized.migrationRisk,
    migrationAction: normalized.migrationAction,
    ...(normalized.details || {})
  });
}

function androidWebViewMigrationRisk(signal) {
  const kind = signal.signal || signal.sourcePattern || "";
  if (kind === "js_bridge" || kind === "javascript_enabled" || kind === "evaluate_javascript") return "jsbridge_surface";
  if (kind === "file_chooser") return "file_upload";
  if (kind === "download_listener") return "file_download";
  if (kind === "url_loading" || kind === "webview_client") return "navigation_callback";
  if (kind === "webchrome_client") return "web_chrome_callback";
  if (kind === "dom_storage") return "web_storage_state";
  if (kind === "third_party_cookies") return "cookie_login_state";
  if (kind === "mixed_content") return "mixed_content_security";
  if (kind === "file_access") return "webview_file_access";
  return "embedded_webview";
}

function androidWebViewMigrationAction(signal) {
  const risk = androidWebViewMigrationRisk(signal);
  if (risk === "jsbridge_surface") return "梳理 JSBridge 暴露对象、方法、参数、回调和错误码，映射到鸿蒙 ArkWeb/Web 组件通信方案并补安全边界和真机回归。";
  if (risk === "file_upload") return "梳理 WebView 文件上传入口、MIME 类型、相册/文件选择、取消和多选路径，映射到鸿蒙侧 Picker/文件沙箱并做真机验证。";
  if (risk === "file_download") return "梳理 WebView 下载入口、文件名、MIME、保存目录、权限和失败重试，映射到鸿蒙侧下载/保存/分享方案。";
  if (risk === "navigation_callback") return "梳理 loadUrl、shouldOverrideUrlLoading、白名单、登录/支付回跳和外部唤起规则，映射到鸿蒙侧路由与 WebView 导航验收。";
  if (risk === "web_chrome_callback") return "梳理 WebChromeClient 承载的弹窗、进度、权限、文件选择和 JS 交互回调，逐项映射到鸿蒙侧处理路径。";
  if (risk === "web_storage_state") return "梳理 DOM storage/localStorage/sessionStorage 依赖的登录态、草稿和缓存路径，验证鸿蒙侧存储生命周期和清理策略。";
  if (risk === "cookie_login_state") return "梳理三方 cookie、登录态、跨域回跳和退出/清理路径，验证鸿蒙侧 cookie/session 行为。";
  if (risk === "mixed_content_security") return "梳理 HTTP/HTTPS 混合内容、证书、白名单和降级路径，确认鸿蒙侧安全策略与上架材料。";
  if (risk === "webview_file_access") return "梳理 file://、本地资源、跨源访问和文件权限边界，迁移到鸿蒙侧可控沙箱或资源加载方案。";
  return "建立 Android WebView 到鸿蒙 ArkWeb/Web 迁移清单，覆盖加载、导航、JSBridge、上传下载、登录态和异常回退。";
}

function addAndroidLocationSignal(facts, signal) {
  const sourceLanguage = signal.sourceLanguage || "";
  const normalized = {
    kind: signal.kind || "location_signal",
    signal: signal.signal || "",
    api: signal.api || "",
    name: signal.name || signal.api || signal.signal,
    sourceLanguage,
    sourcePattern: signal.sourcePattern || signal.signal || "",
    topics: signal.topics || [],
    file: signal.file,
    line: signal.line || 1,
    excerpt: signal.excerpt || signal.api || signal.name || signal.signal,
    migrationRisk: signal.migrationRisk || androidLocationMigrationRisk(signal),
    migrationAction: signal.migrationAction || androidLocationMigrationAction(signal),
    details: signal.details || {}
  };
  facts.androidLocationSignals.push(normalized);
  facts.capabilities.push("地图定位");
  const evidenceKind = normalized.sourceLanguage === "arkts" ? "arkts.location.signal" : "android.location.signal";
  const label = normalized.sourceLanguage === "arkts" ? "ArkTS 定位" : "Android 定位";
  addEvidence(facts, evidenceKind, normalized.file, normalized.line, normalized.excerpt, `检测到 ${label} 信号 ${normalized.api || normalized.signal}`, {
    kind: normalized.kind,
    signal: normalized.signal,
    api: normalized.api,
    name: normalized.name,
    sourceLanguage: normalized.sourceLanguage || "android",
    sourcePattern: normalized.sourcePattern,
    topics: normalized.topics,
    migrationRisk: normalized.migrationRisk,
    migrationAction: normalized.migrationAction,
    ...(normalized.details || {})
  });
}

function isAndroidLocationPermission(permission) {
  return /ACCESS_FINE_LOCATION|ACCESS_COARSE_LOCATION|ACCESS_BACKGROUND_LOCATION|FOREGROUND_SERVICE_LOCATION/i.test(permission || "");
}

function androidLocationPermissionSignal(permission) {
  if (/ACCESS_BACKGROUND_LOCATION/i.test(permission || "")) return "background_location_permission";
  if (/ACCESS_FINE_LOCATION/i.test(permission || "")) return "fine_location_permission";
  if (/ACCESS_COARSE_LOCATION/i.test(permission || "")) return "coarse_location_permission";
  if (/FOREGROUND_SERVICE_LOCATION/i.test(permission || "")) return "foreground_service_location_permission";
  return "location_permission";
}

function androidLocationPermissionTopics(permission) {
  const topics = ["location", "privacy"];
  if (/ACCESS_BACKGROUND_LOCATION/i.test(permission || "")) topics.push("background");
  if (/ACCESS_FINE_LOCATION/i.test(permission || "")) topics.push("precision");
  if (/ACCESS_COARSE_LOCATION/i.test(permission || "")) topics.push("approximate");
  if (/FOREGROUND_SERVICE_LOCATION/i.test(permission || "")) topics.push("foreground_service");
  return topics;
}

function isAndroidLocationService(component) {
  if (!component || component.type !== "service") return false;
  return /location/i.test(component.foregroundServiceType || "");
}

function androidLocationMigrationRisk(signal) {
  if (signal.sourceLanguage === "arkts" || signal.kind === "arkts_api") return "arkts_location_api";
  const kind = signal.signal || signal.sourcePattern || "";
  if (kind === "background_location_permission") return "background_location_permission";
  if (kind === "foreground_location_service" || kind === "foreground_service_location_permission") return "foreground_location_service";
  if (kind === "continuous_location_updates") return "continuous_location_tracking";
  if (kind === "geofencing") return "geofence_background_trigger";
  if (kind === "high_accuracy_location" || kind === "fine_location_permission") return "high_accuracy_location";
  if (kind === "coarse_location_permission") return "approximate_location";
  if (kind === "location_request_config") return "location_update_policy";
  if (kind === "location_callback") return "location_callback_lifecycle";
  if (kind === "last_known_location") return "cached_location_dependency";
  if (kind === "platform_location_manager") return "platform_location_manager";
  if (kind === "fused_location_client" || kind === "current_location_request") return "fused_location_usage";
  return "location_usage";
}

function androidLocationMigrationAction(signal) {
  if (signal.sourceLanguage === "arkts" || signal.kind === "arkts_api") return "建立 ArkTS 定位复核清单，覆盖权限授权/拒绝、精确/模糊定位降级、定位服务不可用、结果/错误处理、订阅清理、耗电频率和目标真机矩阵。";
  const risk = androidLocationMigrationRisk(signal);
  if (risk === "background_location_permission") return "梳理后台定位触发场景、用户可见说明、隐私材料和鸿蒙侧后台定位/任务替代方案，并单独做真机和上线环境验证。";
  if (risk === "foreground_location_service") return "确认前台定位服务的通知、生命周期、停止条件和鸿蒙侧长时任务/定位替代方案，补关闭和弱网场景。";
  if (risk === "continuous_location_tracking") return "评估连续定位频率、耗电、前后台切换和取消订阅路径，迁移到鸿蒙侧定位订阅并保留真机轨迹证据。";
  if (risk === "geofence_background_trigger") return "梳理地理围栏半径、触发条件、后台唤起和通知/业务回调，确认鸿蒙侧围栏或业务替代方案。";
  if (risk === "high_accuracy_location") return "确认精确定位必要性、降级到粗略定位的业务影响、权限说明和目标真机精度验收。";
  if (risk === "approximate_location") return "确认粗略定位可接受场景、城市/附近服务降级路径和隐私材料表达。";
  if (risk === "location_update_policy") return "梳理定位间隔、优先级、最小更新间隔和超时策略，避免迁移后耗电或定位延迟失控。";
  if (risk === "location_callback_lifecycle") return "确认 LocationCallback 注册、解绑、前后台生命周期和失败回调，映射到鸿蒙侧订阅生命周期。";
  if (risk === "cached_location_dependency") return "确认 last-known location 为空、过期或权限被拒时的降级路径，并记录目标真机冷启动表现。";
  if (risk === "platform_location_manager") return "梳理 LocationManager/GPS provider 用法、权限和回调，迁移到鸿蒙侧定位 API 或 SDK 替代方案。";
  if (risk === "fused_location_usage") return "确认 Fused Location/Google Play services 依赖是否需要华为/HarmonyOS 定位能力替代，并验证无 GMS 设备行为。";
  return "建立 Android 定位迁移清单，覆盖权限、SDK 替代、前后台、精度、耗电、拒绝授权和真机定位表现。";
}

function addAndroidMapSignal(facts, signal) {
  const normalized = {
    kind: signal.kind || "map_signal",
    signal: signal.signal || "",
    api: signal.api || "",
    name: signal.name || signal.api || signal.signal,
    sourcePattern: signal.sourcePattern || signal.signal || "",
    topics: signal.topics || [],
    file: signal.file,
    line: signal.line || 1,
    excerpt: signal.excerpt || signal.api || signal.name || signal.signal,
    migrationRisk: signal.migrationRisk || androidMapMigrationRisk(signal),
    migrationAction: signal.migrationAction || androidMapMigrationAction(signal),
    details: signal.details || {}
  };
  facts.androidMapSignals.push(normalized);
  facts.capabilities.push("地图");
  addEvidence(facts, "android.map.signal", normalized.file, normalized.line, normalized.excerpt, `检测到 Android 地图信号 ${normalized.api || normalized.signal}`, {
    kind: normalized.kind,
    signal: normalized.signal,
    api: normalized.api,
    name: normalized.name,
    sourcePattern: normalized.sourcePattern,
    topics: normalized.topics,
    migrationRisk: normalized.migrationRisk,
    migrationAction: normalized.migrationAction,
    ...(normalized.details || {})
  });
}

function androidMapDependencySignal(dep, risk) {
  const name = String(dep || "");
  if (
    risk?.kind === "map" ||
    /com\.google\.android\.gms:play-services-maps|com\.google\.android\.libraries\.maps|maps-sdk|google.*maps/i.test(name)
  ) {
    return { signal: "map_sdk_dependency", api: "Google Maps SDK for Android", topics: risk?.topics || ["map", "third_party_sdk", "device_testing"] };
  }
  if (/com\.huawei\.hms:maps|hms.*maps|huawei.*map/i.test(name)) {
    return { signal: "map_sdk_dependency", api: "Huawei Map Kit", topics: risk?.topics || ["map", "third_party_sdk", "device_testing"] };
  }
  if (/com\.amap\.api:.*(map|3dmap)|3dmap|amap.*map/i.test(name)) {
    return { signal: "map_sdk_dependency", api: "Amap Map SDK", topics: risk?.topics || ["map", "third_party_sdk", "device_testing"] };
  }
  return null;
}

function androidMapMigrationRisk(signal) {
  const kind = signal.signal || signal.sourcePattern || "";
  if (kind === "map_sdk_dependency") return "map_sdk_runtime";
  if (kind === "mapview_container") return "mapview_lifecycle";
  if (kind === "map_ready_callback" || kind === "google_map_controller") return "map_async_initialization";
  if (kind === "map_marker_overlay") return "marker_overlay_interaction";
  if (kind === "map_camera_viewport") return "camera_viewport_behavior";
  if (kind === "map_shape_overlay") return "map_overlay_rendering";
  if (kind === "map_ui_settings") return "map_ui_location_controls";
  return "map_runtime";
}

function androidMapMigrationAction(signal) {
  const risk = androidMapMigrationRisk(signal);
  if (risk === "map_sdk_runtime") return "确认地图 SDK 供应商、API key/服务开通、鸿蒙侧 Map Kit 或业务替代方案、第三方 SDK 披露和目标真机加载表现。";
  if (risk === "mapview_lifecycle") return "梳理 MapView/Fragment 容器生命周期、状态保存和页面切换，迁移到鸿蒙侧地图组件时补 create/resume/pause/destroy 真机验证。";
  if (risk === "map_async_initialization") return "确认 getMapAsync/onMapReady、地图加载完成、失败兜底和首屏可见状态，避免迁移后空白地图或回调时序返工。";
  if (risk === "marker_overlay_interaction") return "梳理 Marker、InfoWindow、点击事件和业务数据绑定，验证鸿蒙侧标记点渲染、点击、刷新和密集点场景。";
  if (risk === "camera_viewport_behavior") return "梳理 moveCamera/animateCamera、缩放、边界、自适应视野和横竖屏，补目标真机视口验收。";
  if (risk === "map_overlay_rendering") return "梳理 Polyline、Polygon、Circle、GroundOverlay 等覆盖物样式、层级和性能，确认鸿蒙侧渲染方案。";
  if (risk === "map_ui_location_controls") return "确认地图 UI 控件、我的位置、地图样式和手势配置在鸿蒙侧的替代路径与权限边界。";
  return "建立 Android 地图 SDK/MapView 迁移清单，覆盖 SDK 替代、生命周期、加载、Marker/Overlay、Camera、离线/弱网和目标真机表现。";
}

function addAndroidBackgroundTaskSignal(facts, signal) {
  const normalized = {
    kind: signal.kind || "background_task_signal",
    signal: signal.signal || "",
    api: signal.api || "",
    name: signal.name || signal.api || signal.signal,
    permission: signal.permission || signal.details?.permission || "",
    action: signal.action || "",
    componentType: signal.componentType || signal.details?.componentType || "",
    componentName: signal.componentName || signal.details?.componentName || "",
    exported: signal.exported || signal.details?.exported || "",
    foregroundServiceType: signal.foregroundServiceType || signal.details?.foregroundServiceType || "",
    sourcePattern: signal.sourcePattern || signal.signal || "",
    topics: signal.topics || [],
    file: signal.file,
    line: signal.line || 1,
    excerpt: signal.excerpt || signal.api || signal.name || signal.signal,
    migrationRisk: signal.migrationRisk || androidBackgroundTaskMigrationRisk(signal),
    migrationAction: signal.migrationAction || androidBackgroundTaskMigrationAction(signal),
    details: signal.details || {}
  };
  facts.androidBackgroundTaskSignals.push(normalized);
  facts.capabilities.push("后台任务");
  if ((normalized.topics || []).includes("notification")) facts.capabilities.push("推送");
  addEvidence(facts, "android.background_task.signal", normalized.file, normalized.line, normalized.excerpt, `检测到 Android 后台任务调度信号 ${normalized.api || normalized.name}`, {
    kind: normalized.kind,
    signal: normalized.signal,
    api: normalized.api,
    name: normalized.name,
    permission: normalized.permission,
    action: normalized.action,
    componentType: normalized.componentType,
    componentName: normalized.componentName,
    exported: normalized.exported,
    foregroundServiceType: normalized.foregroundServiceType,
    sourcePattern: normalized.sourcePattern,
    topics: normalized.topics,
    migrationRisk: normalized.migrationRisk,
    migrationAction: normalized.migrationAction,
    ...(normalized.details || {})
  });
}

function isAndroidBackgroundTaskPermission(permission) {
  return /SCHEDULE_EXACT_ALARM|USE_EXACT_ALARM|RECEIVE_BOOT_COMPLETED|WAKE_LOCK|FOREGROUND_SERVICE|REQUEST_IGNORE_BATTERY_OPTIMIZATIONS/i.test(permission || "");
}

function androidBackgroundTaskPermissionSignal(permission) {
  if (/SCHEDULE_EXACT_ALARM/i.test(permission || "")) return "schedule_exact_alarm_permission";
  if (/USE_EXACT_ALARM/i.test(permission || "")) return "use_exact_alarm_permission";
  if (/RECEIVE_BOOT_COMPLETED/i.test(permission || "")) return "boot_completed_permission";
  if (/REQUEST_IGNORE_BATTERY_OPTIMIZATIONS/i.test(permission || "")) return "battery_optimization_permission";
  if (/WAKE_LOCK/i.test(permission || "")) return "wake_lock_permission";
  if (/FOREGROUND_SERVICE/i.test(permission || "")) return "foreground_service_permission";
  return "background_task_permission";
}

function androidBackgroundTaskPermissionTopics(permission) {
  const topics = ["background"];
  if (/EXACT_ALARM/i.test(permission || "")) topics.push("alarm", "special_access");
  if (/RECEIVE_BOOT_COMPLETED/i.test(permission || "")) topics.push("boot", "reschedule");
  if (/REQUEST_IGNORE_BATTERY_OPTIMIZATIONS|WAKE_LOCK/i.test(permission || "")) topics.push("battery");
  if (/FOREGROUND_SERVICE/i.test(permission || "")) topics.push("foreground_service", "notification");
  return topics;
}

function androidBackgroundTaskSignalsForComponent(component) {
  if (!component) return [];
  const signals = [];
  if (component.type === "receiver" && (component.intentActions || []).some((action) => /BOOT_COMPLETED|LOCKED_BOOT_COMPLETED|MY_PACKAGE_REPLACED|TIME_SET|TIMEZONE_CHANGED/i.test(action))) {
    signals.push({
      kind: "manifest_background_task",
      signal: "boot_reschedule_receiver",
      api: "BOOT_COMPLETED",
      name: component.name,
      action: (component.intentActions || []).join(","),
      componentType: component.type,
      componentName: component.name,
      exported: component.exported || "",
      file: component.file,
      line: component.line,
      excerpt: component.name,
      topics: ["background", "boot", "reschedule"],
      details: {
        componentType: component.type,
        componentName: component.name,
        exported: component.exported || "",
        intentActions: component.intentActions || []
      }
    });
  }
  if (component.type === "service" && /BIND_JOB_SERVICE|JobService/i.test(`${component.permission || ""} ${component.name || ""}`)) {
    signals.push({
      kind: "manifest_background_task",
      signal: "jobscheduler_service",
      api: "JobService",
      name: component.name,
      permission: component.permission || "",
      componentType: component.type,
      componentName: component.name,
      exported: component.exported || "",
      file: component.file,
      line: component.line,
      excerpt: component.name,
      topics: ["background", "jobscheduler", "constraints"],
      details: {
        componentType: component.type,
        componentName: component.name,
        exported: component.exported || "",
        permission: component.permission || ""
      }
    });
  }
  if (component.type === "service" && component.foregroundServiceType) {
    signals.push({
      kind: "manifest_background_task",
      signal: "foreground_service_manifest",
      api: "android:foregroundServiceType",
      name: component.name,
      componentType: component.type,
      componentName: component.name,
      exported: component.exported || "",
      foregroundServiceType: component.foregroundServiceType || "",
      file: component.file,
      line: component.line,
      excerpt: component.name,
      topics: ["background", "foreground_service", "notification"],
      details: {
        componentType: component.type,
        componentName: component.name,
        exported: component.exported || "",
        foregroundServiceType: component.foregroundServiceType || ""
      }
    });
  }
  return signals;
}

function androidBackgroundTaskDependencySignal(dep, risk) {
  const name = String(dep || "");
  if (/androidx\.work:work-|work-runtime|work-multiprocess|work-gcm|work-rxjava|workmanager/i.test(name) || risk?.kind === "background_task") {
    return { signal: "workmanager_dependency", api: "AndroidX WorkManager", topics: risk?.topics || ["background", "workmanager", "third_party_sdk"] };
  }
  if (/firebase-jobdispatcher|gcmnetworkmanager|gcm-network-manager/i.test(name)) {
    return { signal: "legacy_background_scheduler_dependency", api: "legacy background scheduler", topics: ["background", "legacy", "third_party_sdk"] };
  }
  return null;
}

function androidBackgroundTaskMigrationRisk(signal) {
  const kind = signal.signal || signal.sourcePattern || "";
  if (kind === "schedule_exact_alarm_permission" || kind === "use_exact_alarm_permission" || kind === "exact_alarm_permission_request") return "exact_alarm_special_access";
  if (kind === "alarmmanager_exact") return "alarm_exact_while_idle";
  if (kind === "alarmmanager_repeating") return "repeating_alarm_timing";
  if (kind === "boot_completed_permission" || kind === "boot_reschedule_receiver" || kind === "boot_reschedule_source") return "boot_reschedule";
  if (kind === "wake_lock_permission" || kind === "battery_optimization_permission" || kind === "battery_optimization_exemption") return "battery_power_management";
  if (kind === "foreground_service_permission" || kind === "foreground_service_start" || kind === "foreground_service_manifest") return "foreground_service_lifecycle";
  if (kind === "jobscheduler_schedule" || kind === "jobscheduler_service") return "jobscheduler_platform_job";
  if (kind === "workmanager_dependency" || kind === "workmanager_enqueue" || kind === "workmanager_periodic" || kind === "workmanager_constraints" || kind === "workmanager_expedited" || kind === "worker_class") return "workmanager_persistent_work";
  if (kind === "legacy_background_scheduler_dependency") return "legacy_background_scheduler";
  return "background_task_scheduling";
}

function androidBackgroundTaskMigrationAction(signal) {
  const risk = androidBackgroundTaskMigrationRisk(signal);
  if (risk === "exact_alarm_special_access") return "核对精确闹钟是否属于用户可感知、必须准点的场景，迁移前准备鸿蒙侧定时/提醒/任务替代方案、特殊权限说明和降级路径。";
  if (risk === "alarm_exact_while_idle") return "梳理 setExact/setExactAndAllowWhileIdle 触发时刻、Doze/省电行为、PendingIntent 目标和失败补偿，迁移到鸿蒙侧可用定时或提醒能力并做真机长时验证。";
  if (risk === "repeating_alarm_timing") return "确认周期任务频率、网络/充电条件、错过触发后的补偿和电量影响，避免按 Android AlarmManager 语义直接照搬。";
  if (risk === "boot_reschedule") return "梳理开机重建任务、应用升级后重排队和系统广播依赖，迁移到鸿蒙侧可用启动、事件或任务恢复方案。";
  if (risk === "battery_power_management") return "确认唤醒锁、省电白名单或电池优化豁免是否必要，补用户可见理由、拒绝后的降级和长时真机耗电验证。";
  if (risk === "foreground_service_lifecycle") return "拆解前台服务通知、启动限制、停止条件和异常重启策略，映射到鸿蒙侧长时任务、通知或业务前台流程。";
  if (risk === "jobscheduler_platform_job") return "盘点 JobScheduler/JobService 的网络、充电、周期和空闲约束，迁移到鸿蒙侧任务调度或服务端补偿方案并验证错过触发。";
  if (risk === "workmanager_persistent_work") return "盘点 WorkManager 一次性/周期/唯一任务、约束、重试、退避、加急任务和 Worker 输入输出，迁移到鸿蒙侧任务调度、后台模式或服务端补偿方案。";
  if (risk === "legacy_background_scheduler") return "替换 FirebaseJobDispatcher/GcmNetworkManager 等旧调度器，确认鸿蒙侧无 GMS 环境下的后台触发和失败补偿。";
  return "建立 Android 后台任务调度迁移清单，覆盖 WorkManager、AlarmManager、JobScheduler、前台服务、开机重建、省电策略和真机长时验证。";
}

function scanAndroidBackgroundTaskValidationUsage(facts, relative, lines) {
  const normalized = normalizeRelative(relative).toLowerCase();
  const ext = path.extname(normalized);
  if (![".java", ".kt", ".kts"].includes(ext)) return;
  lines.forEach((line, index) => {
    const text = String(line || "");
    const signals = backgroundTaskValidationSourceSignals(text);
    signals.forEach((signal) => {
      addBackgroundTaskValidationSignal(facts, {
        signal: signal.signal,
        api: signal.api,
        file: relative,
        line: index + 1,
        excerpt: text.trim().slice(0, 180),
        topics: signal.topics || ["background"],
        action: backgroundTaskValidationSignalAction(signal.signal)
      });
    });
  });
}

function backgroundTaskValidationSourceSignals(text) {
  const line = String(text || "");
  const checks = [
    {
      signal: "work_result_retry_handling",
      api: "Worker Result/retry/backoff handling",
      pattern: /\bResult\.(success|retry|failure)\s*\(|\bsetBackoffCriteria\s*\(|\brunAttemptCount\b|\bdoWork\s*\(/i,
      topics: ["background", "workmanager", "retry"]
    },
    {
      signal: "unique_work_idempotency",
      api: "unique WorkManager idempotency",
      pattern: /\b(enqueueUniqueWork|enqueueUniquePeriodicWork|beginUniqueWork|beginUniquePeriodicWork|ExistingWorkPolicy|ExistingPeriodicWorkPolicy)\b|\b(idempotent|dedupe|deduplicate|alreadyEnqueued|uniqueWorkName|stableWorkName)\b/i,
      topics: ["background", "workmanager", "idempotency"]
    },
    {
      signal: "constraint_state_fallback",
      api: "background task constraint fallback",
      pattern: /\b(handleWorkConstraint|handleConstraint|constraintsNotMet|onConstraintsChanged|fallbackForConstraint|deferUntilNetwork|retryWhenNetworkAvailable|constraintFallback)\s*\(|\b(NetworkType\.(UNMETERED|CONNECTED|NOT_ROAMING)|setRequiresCharging|setRequiresBatteryNotLow|setRequiresDeviceIdle)\b.*\b(fallback|retry|defer|not\s*met|unavailable|denied|disabled|skip|compensat)/i,
      topics: ["background", "constraints", "fallback"]
    },
    {
      signal: "exact_alarm_permission_fallback",
      api: "exact alarm permission fallback",
      pattern: /\bACTION_REQUEST_SCHEDULE_EXACT_ALARM\b|\bREQUEST_SCHEDULE_EXACT_ALARM\b|\b!\s*\w+\.canScheduleExactAlarms\s*\(|\bcanScheduleExactAlarms\s*\(\s*\)\s*==\s*false\b|\b(handleExactAlarmDenied|scheduleInexactFallback|scheduleFallbackAlarm|useInexactAlarmFallback)\s*\(/i,
      topics: ["background", "alarm", "special_access", "fallback"]
    },
    {
      signal: "alarm_pending_intent_cancellation",
      api: "AlarmManager/PendingIntent cancellation",
      pattern: /\b(alarmManager|AlarmManager)\.cancel\s*\(|\bPendingIntent\.FLAG_(CANCEL_CURRENT|UPDATE_CURRENT|NO_CREATE)\b|\b(cancelBackgroundAlarm|cancelScheduledAlarm|replaceAlarmIntent)\s*\(/,
      topics: ["background", "alarm", "lifecycle"]
    },
    {
      signal: "boot_reschedule_closure",
      api: "boot/package-replaced reschedule closure",
      pattern: /\b(ACTION_BOOT_COMPLETED|BOOT_COMPLETED|ACTION_MY_PACKAGE_REPLACED|MY_PACKAGE_REPLACED|LOCKED_BOOT_COMPLETED)\b.*\b(enqueue|schedule|reschedule|restore|rebuild)|\b(rescheduleBackgroundWork|restoreScheduledWork|scheduleAllBackgroundTasks|rebuildWorkQueue)\s*\(/i,
      topics: ["background", "boot", "reschedule"]
    },
    {
      signal: "foreground_service_notification_lifecycle",
      api: "foreground service notification lifecycle",
      pattern: /\b(startForeground|ServiceCompat\.startForeground|NotificationChannel|NotificationCompat\.Builder|stopForeground|stopSelf)\b/,
      topics: ["background", "foreground_service", "notification"]
    },
    {
      signal: "battery_doze_policy_evidence",
      api: "battery/Doze policy evidence",
      pattern: /\bisIgnoringBatteryOptimizations\s*\(|\bACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS\b|\bREQUEST_IGNORE_BATTERY_OPTIMIZATIONS\b|\b(backgroundBatteryPolicy|dozeTestPlan|handleBatteryOptimizationDenied|recordBatteryDrain)\b/i,
      topics: ["background", "battery", "doze"]
    },
    {
      signal: "background_task_matrix_evidence",
      api: "target-device background task matrix",
      pattern: /\b(targetBackgroundTaskMatrix|backgroundTaskMatrix|backgroundTaskAcceptanceMatrix|backgroundTaskDeviceMatrix|exactAlarmMatrix|workManagerLongRunMatrix|recordBackgroundTaskResult)\b/i,
      topics: ["background", "device_testing", "matrix"]
    }
  ];
  return checks
    .filter((check) => check.pattern.test(line))
    .map((check) => ({
      signal: check.signal,
      api: check.api,
      topics: check.topics
    }));
}

function addBackgroundTaskValidationSignal(facts, item) {
  facts.backgroundTaskValidationSignals.push(item);
  addEvidence(facts, "android.background_task_validation_signal", item.file, item.line, item.excerpt || item.api || item.signal, `检测到后台任务闭环信号 ${item.signal}`, {
    signal: item.signal,
    api: item.api,
    topics: item.topics || [],
    action: item.action || backgroundTaskValidationSignalAction(item.signal)
  });
}

function backgroundTaskValidationSignalAction(signal) {
  const actions = {
    work_result_retry_handling: "核对 Worker 成功、失败、重试、退避、最大尝试次数和失败补偿路径",
    unique_work_idempotency: "核对唯一任务名称、ExistingWorkPolicy、重复入队、幂等执行和并发触发保护",
    constraint_state_fallback: "核对网络、充电、电量、空闲等约束不可满足时的降级、延迟、重试或服务端补偿",
    exact_alarm_permission_fallback: "核对精确闹钟特殊权限拒绝、不可申请、不可准点时的提醒/非精确闹钟降级路径",
    alarm_pending_intent_cancellation: "核对 PendingIntent requestCode、更新/取消策略、重复闹钟清理和重排队行为",
    boot_reschedule_closure: "核对开机、锁定开机、应用升级后任务恢复、重复恢复和失败补偿",
    foreground_service_notification_lifecycle: "核对前台服务通知渠道、startForeground、停止通知、stopForeground/stopSelf 和用户取消路径",
    battery_doze_policy_evidence: "核对 Doze、省电优化、电池白名单申请/拒绝、耗电预算和低电量降级",
    background_task_matrix_evidence: "核对目标机型、长时运行、准点触发、重启恢复、低电量、弱网、通知关闭和权限拒绝矩阵记录"
  };
  return actions[signal] || "核对后台任务调度闭环和目标真机验收证据";
}

function analyzeBackgroundTaskValidationIssues(facts) {
  const backgroundSignals = facts.androidBackgroundTaskSignals || [];
  if (backgroundSignals.length === 0) return [];
  const signals = facts.backgroundTaskValidationSignals || [];
  const presentSignals = unique(signals.map((item) => item.signal).filter(Boolean));
  const requiredSignals = [
    "work_result_retry_handling",
    "unique_work_idempotency",
    "constraint_state_fallback",
    "exact_alarm_permission_fallback",
    "alarm_pending_intent_cancellation",
    "boot_reschedule_closure",
    "foreground_service_notification_lifecycle",
    "battery_doze_policy_evidence",
    "background_task_matrix_evidence"
  ];
  if (hasBackgroundTaskClosureEvidence(presentSignals)) return [];
  const target = backgroundTaskValidationTarget(backgroundSignals);
  const issue = {
    type: "missing_background_task_closure_evidence",
    requiredSignals,
    requiredPattern: "one scheduling/result signal plus one system-state/lifecycle signal plus target-device background-task matrix evidence",
    presentSignals,
    signals: signals.map(backgroundTaskValidationSignalSummary),
    triggeringSignals: backgroundSignals.map(backgroundTaskTriggerSummary),
    evidence: {
      file: target.file,
      line: target.line || 1,
      excerpt: target.excerpt || target.name || target.signal || "android background task scheduling"
    },
    action: "补充或指向 Worker 结果/重试/退避、唯一任务幂等、约束不可满足降级、精确闹钟拒绝降级、PendingIntent 取消/更新、开机/升级重排队、前台服务通知生命周期、电池/Doze 治理和目标真机后台任务矩阵证据"
  };
  addEvidence(facts, "android.background_task_validation_missing", issue.evidence.file, issue.evidence.line, issue.evidence.excerpt, "Android 后台任务缺少本地闭环证据", {
    type: issue.type,
    requiredSignals: issue.requiredSignals,
    requiredPattern: issue.requiredPattern,
    presentSignals: issue.presentSignals,
    signals: issue.signals,
    triggeringSignals: issue.triggeringSignals,
    action: issue.action
  });
  return [issue];
}

function hasBackgroundTaskClosureEvidence(presentSignals) {
  const set = new Set(presentSignals || []);
  const hasSchedulingClosure = [
    "work_result_retry_handling",
    "unique_work_idempotency"
  ].some((signal) => set.has(signal));
  const hasSystemClosure = [
    "constraint_state_fallback",
    "exact_alarm_permission_fallback",
    "alarm_pending_intent_cancellation",
    "boot_reschedule_closure",
    "foreground_service_notification_lifecycle",
    "battery_doze_policy_evidence"
  ].some((signal) => set.has(signal));
  return hasSchedulingClosure && hasSystemClosure && set.has("background_task_matrix_evidence");
}

function backgroundTaskValidationTarget(backgroundSignals) {
  return (backgroundSignals || []).slice().sort((a, b) => {
    const rankA = backgroundTaskValidationPriority(a);
    const rankB = backgroundTaskValidationPriority(b);
    if (rankA !== rankB) return rankA - rankB;
    return (a.line || 0) - (b.line || 0);
  })[0] || {};
}

function backgroundTaskValidationPriority(item) {
  if (item?.signal === "workmanager_periodic" || item?.signal === "workmanager_dependency") return 1;
  if (item?.signal === "worker_class" || item?.signal === "workmanager_enqueue") return 2;
  if (item?.signal === "alarmmanager_exact" || item?.signal === "schedule_exact_alarm_permission") return 3;
  if (item?.signal === "jobscheduler_schedule" || item?.signal === "jobscheduler_service") return 4;
  if (item?.signal === "foreground_service_start" || item?.signal === "foreground_service_manifest") return 5;
  if (item?.signal === "boot_reschedule_receiver" || item?.signal === "boot_completed_permission") return 6;
  if (item?.kind === "permission") return 7;
  if (item?.kind === "dependency") return 8;
  return 19;
}

function backgroundTaskValidationSignalSummary(item) {
  return {
    signal: item.signal || "",
    api: item.api || "",
    topics: item.topics || [],
    file: item.file || "",
    line: item.line || 1,
    excerpt: item.excerpt || "",
    action: item.action || backgroundTaskValidationSignalAction(item.signal)
  };
}

function backgroundTaskTriggerSummary(item) {
  return {
    kind: item.kind || "",
    signal: item.signal || "",
    api: item.api || "",
    name: item.name || "",
    permission: item.permission || item.details?.permission || "",
    componentType: item.componentType || item.details?.componentType || "",
    componentName: item.componentName || item.details?.componentName || "",
    topics: item.topics || [],
    migrationRisk: item.migrationRisk || "",
    file: item.file || "",
    line: item.line || 1,
    excerpt: item.excerpt || "",
    details: item.details || {}
  };
}

function addAndroidMediaSignal(facts, signal) {
  const normalized = {
    kind: signal.kind || "media_signal",
    signal: signal.signal || "",
    api: signal.api || "",
    name: signal.name || signal.api || signal.signal,
    sourceLanguage: signal.sourceLanguage || signal.details?.sourceLanguage || "",
    action: signal.action || "",
    componentType: signal.componentType || "",
    componentName: signal.componentName || "",
    exported: signal.exported || "",
    mimeType: signal.mimeType || "",
    sourcePattern: signal.sourcePattern || signal.signal || "",
    topics: signal.topics || [],
    file: signal.file,
    line: signal.line || 1,
    excerpt: signal.excerpt || signal.api || signal.name || signal.signal,
    migrationRisk: signal.migrationRisk || androidMediaMigrationRisk(signal),
    migrationAction: signal.migrationAction || androidMediaMigrationAction(signal),
    details: signal.details || {}
  };
  facts.androidMediaSignals.push(normalized);
  facts.capabilities.push("相册/相机");
  if ((normalized.topics || []).some((topic) => ["file", "storage", "picker", "photo_picker", "document"].includes(topic))) {
    facts.capabilities.push("文件访问");
  }
  const sourceLanguage = normalized.sourceLanguage === "arkts" ? "arkts" : "android";
  const evidenceKind = sourceLanguage === "arkts" ? "arkts.media_picker.signal" : "android.media_picker.signal";
  const label = sourceLanguage === "arkts" ? "ArkTS 相机/相册/媒体选择" : "Android 相机/相册/媒体选择";
  addEvidence(facts, evidenceKind, normalized.file, normalized.line, normalized.excerpt, `检测到 ${label} 信号 ${normalized.api || normalized.name}`, {
    kind: normalized.kind,
    signal: normalized.signal,
    api: normalized.api,
    name: normalized.name,
    sourceLanguage,
    action: normalized.action,
    componentType: normalized.componentType,
    componentName: normalized.componentName,
    mimeType: normalized.mimeType,
    sourcePattern: normalized.sourcePattern,
    topics: normalized.topics,
    migrationRisk: normalized.migrationRisk,
    migrationAction: normalized.migrationAction,
    ...(normalized.details || {})
  });
}

function isAndroidMediaPermission(permission) {
  return /CAMERA|READ_MEDIA_IMAGES|READ_MEDIA_VIDEO|READ_MEDIA_VISUAL_USER_SELECTED|ACCESS_MEDIA_LOCATION|READ_EXTERNAL_STORAGE/i.test(permission || "");
}

function androidMediaPermissionSignal(permission) {
  if (/CAMERA/i.test(permission || "")) return "camera_permission";
  if (/READ_MEDIA_VISUAL_USER_SELECTED/i.test(permission || "")) return "selected_media_permission";
  if (/READ_MEDIA_IMAGES/i.test(permission || "")) return "media_images_permission";
  if (/READ_MEDIA_VIDEO/i.test(permission || "")) return "media_video_permission";
  if (/ACCESS_MEDIA_LOCATION/i.test(permission || "")) return "media_location_permission";
  if (/READ_EXTERNAL_STORAGE/i.test(permission || "")) return "legacy_gallery_permission";
  return "media_permission";
}

function androidMediaPermissionTopics(permission) {
  const topics = ["media", "privacy"];
  if (/CAMERA/i.test(permission || "")) topics.push("camera", "capture");
  if (/READ_MEDIA_IMAGES|READ_EXTERNAL_STORAGE/i.test(permission || "")) topics.push("photo", "gallery");
  if (/READ_MEDIA_VIDEO/i.test(permission || "")) topics.push("video", "gallery");
  if (/READ_MEDIA_VISUAL_USER_SELECTED/i.test(permission || "")) topics.push("photo_picker", "user_selected");
  if (/ACCESS_MEDIA_LOCATION/i.test(permission || "")) topics.push("metadata", "location");
  return topics;
}

function isAndroidMediaAction(action) {
  return /android\.media\.action\.(IMAGE_CAPTURE|VIDEO_CAPTURE|STILL_IMAGE_CAMERA|VIDEO_CAMERA)|android\.provider\.action\.PICK_IMAGES|android\.intent\.action\.(PICK|GET_CONTENT|OPEN_DOCUMENT)/i.test(action || "");
}

function androidMediaActionSignal(action, mimeType = "") {
  const text = `${action || ""} ${mimeType || ""}`;
  if (/IMAGE_CAPTURE|STILL_IMAGE_CAMERA/i.test(text)) return "camera_image_capture_intent";
  if (/VIDEO_CAPTURE|VIDEO_CAMERA/i.test(text)) return "camera_video_capture_intent";
  if (/PICK_IMAGES/i.test(text)) return "android_photo_picker";
  if (/OPEN_DOCUMENT/i.test(text)) return "open_document_media_picker";
  if (/GET_CONTENT/i.test(text)) return "get_content_media_picker";
  if (/PICK/i.test(text)) return "legacy_media_pick_intent";
  return "media_intent";
}

function androidMediaActionTopics(action, mimeType = "") {
  const topics = ["media", "intent"];
  const text = `${action || ""} ${mimeType || ""}`;
  if (/IMAGE|image\//i.test(text)) topics.push("photo");
  if (/VIDEO|video\//i.test(text)) topics.push("video");
  if (/CAMERA|CAPTURE/i.test(text)) topics.push("camera", "capture");
  if (/GET_CONTENT|OPEN_DOCUMENT|PICK/i.test(text)) topics.push("picker");
  return topics;
}

function androidMediaDependencySignal(dep, risk) {
  const name = String(dep || "");
  if (/androidx\.camera:|camera-core|camera-camera2|camera-lifecycle|camera-view|camerax/i.test(name)) {
    return { signal: "camerax_dependency", api: "CameraX", topics: ["camera", "camerax", "device_testing"] };
  }
  if (/androidx\.exifinterface:exifinterface|exifinterface/i.test(name)) {
    return { signal: "media_metadata_dependency", api: "ExifInterface", topics: ["media", "metadata", "privacy"] };
  }
  if (/image_picker|imagepicker|photo|camera|media.*picker|picker.*media/i.test(name) || (risk?.kind === "file_media" && (risk.topics || []).includes("media"))) {
    return { signal: "media_picker_dependency", api: "media dependency", topics: risk?.topics || ["media", "file"] };
  }
  return null;
}

function isAndroidStorageDependency(dep, risk) {
  if (risk?.kind !== "file_media") return false;
  const name = String(dep || "");
  return !/androidx\.camera:|camera-core|camera-camera2|camera-lifecycle|camera-view|camerax|androidx\.exifinterface:exifinterface|exifinterface/i.test(name);
}

function androidMediaMigrationRisk(signal) {
  const kind = signal.signal || signal.sourcePattern || "";
  if (kind === "camera_permission") return "camera_permission";
  if (kind === "selected_media_permission") return "selected_media_access";
  if (kind === "media_images_permission" || kind === "media_video_permission" || kind === "legacy_gallery_permission") return "gallery_permission";
  if (kind === "media_location_permission") return "media_metadata_location";
  if (kind === "camera_image_capture_intent" || kind === "camera_video_capture_intent") return "camera_capture_intent";
  if (kind === "activity_result_camera") return "activity_result_camera";
  if (kind === "android_photo_picker") return "android_photo_picker";
  if (kind === "get_content_media_picker" || kind === "open_document_media_picker" || kind === "legacy_media_pick_intent" || kind === "activity_result_content_picker") return "media_picker_contract";
  if (kind === "camerax_runtime" || kind === "camerax_dependency") return "camerax_runtime";
  if (kind === "media_store_access") return "mediastore_access";
  if (kind === "media_metadata_exif" || kind === "media_metadata_dependency") return "media_metadata_privacy";
  if (kind === "media_picker_dependency") return "media_picker_dependency";
  return "media_capture_picker";
}

function androidMediaMigrationAction(signal) {
  const risk = androidMediaMigrationRisk(signal);
  if (risk === "camera_permission") return "梳理拍照/录像触发路径、权限弹窗、拒绝授权降级和鸿蒙侧相机能力替代方案，补隐私材料和真机验证。";
  if (risk === "selected_media_access") return "确认 Android 选择性媒体访问与鸿蒙侧相册/Picker 授权口径，覆盖多选、撤销授权和重新选择路径。";
  if (risk === "gallery_permission") return "把相册读取范围拆成图片、视频、旧版外部存储和用户选择路径，迁移到鸿蒙侧相册/Picker/文件沙箱并补权限说明。";
  if (risk === "media_metadata_location") return "确认 EXIF/媒体位置信息是否真的需要，补隐私披露、权限说明和去标识化或不读取方案。";
  if (risk === "camera_capture_intent") return "拆解系统相机 Intent 拍照/录像、输出 URI、取消和失败路径，映射到鸿蒙侧相机拍摄或业务内拍摄流程。";
  if (risk === "activity_result_camera") return "梳理 ActivityResult 相机合约、输出文件、生命周期恢复和权限失败路径，补鸿蒙侧等价流程和真机回归。";
  if (risk === "android_photo_picker") return "梳理 Android Photo Picker 单选/多选、图片/视频过滤、取消、权限差异和返回 URI 处理，映射到鸿蒙侧 Picker/相册方案。";
  if (risk === "media_picker_contract") return "梳理 ACTION_PICK/GET_CONTENT/OPEN_DOCUMENT 和 ActivityResult 内容选择合约，覆盖 MIME、持久授权、取消和多选。";
  if (risk === "camerax_runtime") return "拆解 CameraX Preview/ImageCapture/VideoCapture/ImageAnalysis 生命周期、权限、设备兼容和异常路径，评估鸿蒙侧相机 API 或 SDK 替代。";
  if (risk === "mediastore_access") return "确认 MediaStore 读写范围、媒体类型、URI 持久化和 Android 版本权限差异，迁移到鸿蒙侧媒体库/相册/沙箱方案。";
  if (risk === "media_metadata_privacy") return "核对 EXIF 和媒体元数据读取、清除或上传路径，补隐私材料、位置数据处理和测试证据。";
  if (risk === "media_picker_dependency") return "评估相机/相册/媒体选择依赖的鸿蒙可用版本或替代方案，验证选择、拍摄、裁剪、压缩、取消和权限关闭路径。";
  return "建立 Android 相机/相册/媒体选择迁移清单，覆盖权限、Picker、CameraX/Intent、URI、元数据、取消和真机兼容。";
}

function scanAndroidMediaPickerValidationUsage(facts, relative, lines) {
  const normalized = normalizeRelative(relative).toLowerCase();
  const ext = path.extname(normalized);
  const isAndroidSource = [".java", ".kt", ".kts"].includes(ext);
  const isArktsSource = isArktsSourceFile(normalized, lines);
  if (!isAndroidSource && !isArktsSource) return;
  const sourceLanguage = isArktsSource ? "arkts" : "android";
  lines.forEach((line, index) => {
    const text = String(line || "");
    const signals = androidMediaPickerValidationSourceSignals(text, sourceLanguage);
    signals.forEach((signal) => {
      addMediaPickerValidationSignal(facts, {
        signal: signal.signal,
        api: signal.api,
        sourceLanguage,
        file: relative,
        line: index + 1,
        excerpt: text.trim().slice(0, 180),
        topics: signal.topics || ["media"],
        action: mediaPickerValidationSignalAction(signal.signal)
      });
    });
  });
}

function androidMediaPickerValidationSourceSignals(text, sourceLanguage = "android") {
  const line = String(text || "");
  const isArkts = sourceLanguage === "arkts";
  const checks = [
    {
      signal: "activity_result_callback_handling",
      api: "ActivityResult callback handling",
      pattern: isArkts
        ? /\b(PhotoViewPicker|ImagePicker|MediaPicker|DocumentViewPicker)\b|\bselect\s*\([^)]*\)\s*\.(then|catch)\s*\(|\bhandle(?:Arkts|Harmony)?(?:Media|Photo|Image|Picker)(?:Result|Selection|Callback)\s*\(/i
        : /\bregisterForActivityResult\s*\(|\bonActivityResult\s*\(|\bActivityResultCallback\s*<|\bActivityResultCallback\s+\w+\s*=|\bActivityResultLauncher\s*</i,
      topics: ["media", "activity_result", "callback"]
    },
    {
      signal: "capture_output_uri",
      api: "capture output URI",
      pattern: isArkts
        ? /\bprepare(?:Arkts|Harmony)?(?:Camera|Photo|Video)?Output(?:Uri|Path|File)\s*\(|\bcreate(?:Photo|Video|Camera)?Output\s*\(|\bPhotoOutput\b|\bVideoOutput\b|\bcaptureOutput\b|\bphotoOutput\b/i
        : /\bFileProvider\.getUriForFile\s*\(|\bUri\.fromFile\s*\(|\bMediaStore\.EXTRA_OUTPUT\b|\bcreateImageUri\s*\(|\bprepareCaptureOutputUri\s*\(|\bImageCapture\.OutputFileOptions\b/i,
      topics: ["camera", "capture", "uri"]
    },
    {
      signal: "camerax_lifecycle_handling",
      api: isArkts ? "ArkTS camera lifecycle handling" : "CameraX lifecycle handling",
      pattern: isArkts
        ? /\b(getCameraManager|createCameraInput|createCaptureSession|createPhotoOutput|createVideoOutput)\s*\(|\b(cameraInput|captureSession|photoOutput|videoOutput)\.(open|close|start|stop|release|on|off)\s*\(|\brelease(?:Arkts|Harmony)?Camera(Session|Input|Output)?\s*\(/i
        : /\bProcessCameraProvider\.getInstance\s*\(|\bbindToLifecycle\s*\(|\bunbindAll\s*\(|\bImageAnalysis\.Analyzer\b|\bOnImageSavedCallback\b|\.\s*takePicture\s*\(/,
      topics: ["camera", "camerax", "lifecycle"]
    },
    {
      signal: "media_uri_processing",
      api: "selected media URI processing",
      pattern: isArkts
        ? /\bhandle(?:Arkts|Harmony)?Selected(?:Media|Photo|Image)(?:Uri|File|Asset)?\s*\(|\b(photoUris|selectedUri|selectedUris|mediaUri|mediaUris)\b|\bPhotoSelectResult\b|\bgetAssets\s*\(|\bgetPhotoAccessHelper\s*\(/i
        : /\bhandleSelectedMediaUri\s*\(|\bselectedUri\b|\bClipData\b|\bgetContentResolver\s*\(\s*\)\.openInputStream\s*\(|\bcontentResolver\.openInputStream\s*\(|\bDocumentFile\.fromSingleUri\s*\(/i,
      topics: ["media", "content_uri", "picker"]
    },
    {
      signal: "exif_privacy_handling",
      api: "EXIF privacy handling",
      pattern: /\b(stripExifLocation|clearExifLocation|removeExifLocation|removeGpsMetadata|clearGpsMetadata|removeAttribute)\s*\(|\bExifInterface\.(TAG_GPS_LATITUDE|TAG_GPS_LONGITUDE|TAG_GPS_ALTITUDE|TAG_GPS_PROCESSING_METHOD)\b|\bsetLatLong\s*\(|\bsaveAttributes\s*\(/i,
      topics: ["media", "metadata", "privacy"]
    },
    {
      signal: "mime_size_validation",
      api: "media MIME and size validation",
      pattern: /\bOpenableColumns\.(SIZE|DISPLAY_NAME)\b|\bMimeTypeMap\b|\bgetType\s*\(\s*uri\s*\)|\bgetType\s*\(\s*selectedUri\s*\)|\bvalidateMedia(?:Size|Mime|Type)\w*\b|\ballowed(?:Mime|Media)Types?\b/i,
      topics: ["media", "validation", "privacy"]
    },
    {
      signal: "cancel_error_recovery",
      api: "media cancel/error recovery",
      pattern: isArkts
        ? /\bhandle(?:Arkts|Harmony)?(?:Media|Photo|Image|Camera|Picker)(?:Cancel|Error|Fail|Failure|Denied)\w*\s*\(|\bshow(?:Media|Photo|Image|Camera|Picker)(?:Error|Denied)\w*\s*\(|\bBusinessError\b|\bcatch\s*\([^)]*(?:BusinessError|Error)|\.catch\s*\(|\bif\s*\(\s*(uri|selectedUri|photoUris|result)\s*==\s*null\s*\)/i
        : /\bhandleMedia(?:Cancel|Error|CancelOrError)\w*\s*\(|\bshowMedia(?:Picker|Capture|Save)?Error\w*\s*\(|\bImageCaptureException\b|\bonImageSavedError\s*\(|\bif\s*\(\s*(uri|selectedUri|captureUri|outputUri|result)\s*==\s*null\s*\)/i,
      topics: ["media", "error_recovery", "testing"]
    }
  ];
  return checks
    .filter((check) => check.pattern.test(line))
    .map((check) => ({
      signal: check.signal,
      api: check.api,
      topics: sourceLanguage === "arkts" ? unique([...(check.topics || []), "arkts"]) : check.topics
    }));
}

function addMediaPickerValidationSignal(facts, item) {
  facts.mediaPickerValidationSignals.push(item);
  const sourceLanguage = item.sourceLanguage || "android";
  const evidenceKind = sourceLanguage === "arkts" ? "arkts.media_picker_validation_signal" : "android.media_picker_validation_signal";
  addEvidence(facts, evidenceKind, item.file, item.line, item.excerpt || item.api || item.signal, `检测到相机/相册/媒体选择闭环信号 ${item.signal}`, {
    signal: item.signal,
    api: item.api,
    sourceLanguage,
    topics: item.topics || [],
    action: item.action || mediaPickerValidationSignalAction(item.signal)
  });
}

function mediaPickerValidationSignalAction(signal) {
  const actions = {
    activity_result_callback_handling: "核对 ActivityResult 回调是否处理成功、取消、空 URI、权限拒绝和生命周期恢复",
    capture_output_uri: "核对拍摄输出 URI、FileProvider/MediaStore 输出、授权范围和相机应用兼容",
    camerax_lifecycle_handling: "核对 CameraX 绑定、解绑、拍照/分析回调、异常和目标机型生命周期",
    media_uri_processing: "核对选择结果 URI 的读取、持久化授权、多选、空结果和大文件处理",
    exif_privacy_handling: "核对 EXIF/位置元数据读取、清除、保存和隐私材料披露",
    mime_size_validation: "核对媒体 MIME、大小、文件名、数量、图片/视频类型和业务限制",
    cancel_error_recovery: "核对取消、权限拒绝、拍摄失败、选择失败、空间不足和用户可见错误提示"
  };
  return actions[signal] || "核对相机/相册/媒体选择闭环和目标真机验收证据";
}

function analyzeMediaPickerValidationIssues(facts) {
  const mediaSignals = facts.androidMediaSignals || [];
  if (mediaSignals.length === 0) return [];
  const signals = facts.mediaPickerValidationSignals || [];
  const requiredSignals = [
    "activity_result_callback_handling",
    "capture_output_uri",
    "camerax_lifecycle_handling",
    "media_uri_processing",
    "exif_privacy_handling",
    "mime_size_validation",
    "cancel_error_recovery"
  ];
  const sourceLanguages = unique(mediaSignals.map((item) => item.sourceLanguage === "arkts" ? "arkts" : "android"));
  return sourceLanguages.flatMap((sourceLanguage) => {
    const sourceSignals = mediaSignals.filter((item) => (item.sourceLanguage === "arkts" ? "arkts" : "android") === sourceLanguage);
    const sourceValidationSignals = signals.filter((item) => (item.sourceLanguage === "arkts" ? "arkts" : "android") === sourceLanguage);
    const presentSignals = unique(sourceValidationSignals.map((item) => item.signal).filter(Boolean));
    if (hasMediaPickerClosureEvidence(presentSignals)) return [];
    const target = mediaPickerValidationTarget(sourceSignals);
    const isArkts = sourceLanguage === "arkts";
    const issue = {
      type: "missing_media_picker_closure_evidence",
      sourceLanguage,
      arktsApiUsage: target.details?.arktsApiUsage || null,
      requiredSignals,
      requiredPattern: "one callback/capture/media-processing signal plus one validation/privacy/error signal",
      presentSignals,
      signals: sourceValidationSignals.map(mediaPickerValidationSignalSummary),
      triggeringSignals: sourceSignals.map(mediaPickerTriggerSummary),
      evidence: {
        file: target.file,
        line: target.line || 1,
        excerpt: target.excerpt || target.name || target.signal || (isArkts ? "ArkTS camera/media API" : "android camera/gallery/media picker")
      },
      action: isArkts
        ? "补充或指向 ArkTS 相机/相册/媒体选择闭环证据：Picker 结果处理、拍摄输出、相机会话生命周期、媒体 URI 处理、EXIF/隐私处理、MIME/大小校验、取消/权限拒绝/错误恢复和目标真机验收"
        : "补充或指向 ActivityResult 回调处理、拍摄输出 URI、CameraX 生命周期、媒体 URI 处理，以及 EXIF 隐私、MIME/大小校验或取消/错误恢复证据，并跑通拍照、录像、单选、多选、取消、拒绝授权、大文件和目标真机验收"
    };
    const evidenceKind = isArkts ? "arkts.media_picker_validation_missing" : "android.media_picker_validation_missing";
    addEvidence(facts, evidenceKind, issue.evidence.file, issue.evidence.line, issue.evidence.excerpt, "相机/相册/媒体选择缺少本地闭环证据", {
      type: issue.type,
      sourceLanguage: issue.sourceLanguage,
      arktsApiUsage: issue.arktsApiUsage,
      requiredSignals: issue.requiredSignals,
      requiredPattern: issue.requiredPattern,
      presentSignals: issue.presentSignals,
      signals: issue.signals,
      triggeringSignals: issue.triggeringSignals,
      action: issue.action
    });
    return [issue];
  });
}

function hasMediaPickerClosureEvidence(presentSignals) {
  const set = new Set(presentSignals || []);
  const hasCore = [
    "activity_result_callback_handling",
    "capture_output_uri",
    "camerax_lifecycle_handling",
    "media_uri_processing"
  ].some((signal) => set.has(signal));
  const hasGovernance = [
    "exif_privacy_handling",
    "mime_size_validation",
    "cancel_error_recovery"
  ].some((signal) => set.has(signal));
  return hasCore && hasGovernance;
}

function mediaPickerValidationTarget(mediaSignals) {
  return (mediaSignals || []).slice().sort((a, b) => {
    const rankA = mediaPickerValidationPriority(a);
    const rankB = mediaPickerValidationPriority(b);
    if (rankA !== rankB) return rankA - rankB;
    return (a.line || 0) - (b.line || 0);
  })[0] || {};
}

function mediaPickerValidationPriority(item) {
  if (item?.sourceLanguage === "arkts" || item?.kind === "arkts_api") {
    const text = item?.api || item?.name || item?.signal || "";
    if (/getCameraManager|createCameraInput|createCaptureSession|createPhotoOutput|createVideoOutput/i.test(text)) return 1;
    if (/PhotoViewPicker|photoAccessHelper|getPhotoAccessHelper|ImagePicker/i.test(item?.api || item?.name || item?.signal || "")) return 2;
    if (/multimedia\.camera|camera/i.test(text)) return 3;
    return 4;
  }
  if (item?.signal === "android_photo_picker") return 1;
  if (item?.signal === "activity_result_camera") return 2;
  if (item?.signal === "camera_image_capture_intent" || item?.signal === "camera_video_capture_intent") return 3;
  if (item?.signal === "camerax_runtime" || item?.signal === "camerax_dependency") return 4;
  if (item?.signal === "media_metadata_exif" || item?.signal === "media_metadata_dependency") return 5;
  if (item?.kind === "permission") return 6;
  if (item?.kind === "dependency") return 7;
  return 9;
}

function mediaPickerValidationSignalSummary(item) {
  return {
    signal: item.signal || "",
    api: item.api || "",
    sourceLanguage: item.sourceLanguage || "android",
    topics: item.topics || [],
    file: item.file || "",
    line: item.line || 1,
    excerpt: item.excerpt || "",
    action: item.action || mediaPickerValidationSignalAction(item.signal)
  };
}

function mediaPickerTriggerSummary(item) {
  return {
    kind: item.kind || "",
    signal: item.signal || "",
    api: item.api || "",
    name: item.name || "",
    sourceLanguage: item.sourceLanguage || "android",
    topics: item.topics || [],
    migrationRisk: item.migrationRisk || "",
    file: item.file || "",
    line: item.line || 1,
    excerpt: item.excerpt || "",
    details: item.details || {},
    arktsApiUsage: item.details?.arktsApiUsage || null
  };
}

function addAudioMicrophoneSignal(facts, signal) {
  const normalized = {
    kind: signal.kind || "audio_microphone_signal",
    signal: signal.signal || "",
    api: signal.api || "",
    name: signal.name || signal.api || signal.signal,
    sourceLanguage: signal.sourceLanguage || signal.details?.sourceLanguage || "arkts",
    sourcePattern: signal.sourcePattern || signal.signal || "",
    topics: signal.topics || [],
    file: signal.file,
    line: signal.line || 1,
    excerpt: signal.excerpt || signal.api || signal.name || signal.signal,
    migrationRisk: signal.migrationRisk || "arkts_audio_microphone_api",
    migrationAction: signal.migrationAction || "建立 ArkTS 音频/麦克风复核清单，覆盖权限、开始/停止录音、资源释放、格式/时长、隐私提示、异常恢复和目标真机矩阵。",
    details: signal.details || {}
  };
  facts.audioMicrophoneSignals.push(normalized);
  facts.capabilities.push("录音/麦克风");
  addEvidence(facts, "arkts.audio_microphone.signal", normalized.file, normalized.line, normalized.excerpt, `检测到 ArkTS 音频/麦克风信号 ${normalized.api || normalized.name}`, {
    kind: normalized.kind,
    signal: normalized.signal,
    api: normalized.api,
    name: normalized.name,
    sourceLanguage: normalized.sourceLanguage,
    sourcePattern: normalized.sourcePattern,
    topics: normalized.topics,
    migrationRisk: normalized.migrationRisk,
    migrationAction: normalized.migrationAction,
    ...(normalized.details || {})
  });
}

function scanArktsAudioMicrophoneValidationUsage(facts, relative, lines) {
  const normalized = normalizeRelative(relative).toLowerCase();
  if (!isArktsSourceFile(normalized, lines)) return;
  lines.forEach((line, index) => {
    const text = String(line || "");
    const signals = arktsAudioMicrophoneValidationSourceSignals(text);
    signals.forEach((signal) => {
      addAudioMicrophoneValidationSignal(facts, {
        signal: signal.signal,
        api: signal.api,
        sourceLanguage: "arkts",
        file: relative,
        line: index + 1,
        excerpt: text.trim().slice(0, 180),
        topics: signal.topics || ["audio", "microphone", "arkts"],
        action: audioMicrophoneValidationSignalAction(signal.signal)
      });
    });
  });
}

function arktsAudioMicrophoneValidationSourceSignals(text) {
  const line = String(text || "");
  const checks = [
    {
      signal: "permission_state_handling",
      api: "microphone permission state handling",
      pattern: /\b(ohos\.permission\.MICROPHONE|MICROPHONE)\b.*\b(grantStatus|PERMISSION_GRANTED|PERMISSION_DENIED|requestPermissionsFromUser|checkAccessToken|requestPermissions|denied|reject|rationale)\b|\b(requestPermissionsFromUser|checkAccessToken|requestPermissions)\s*\([^)]*\bMICROPHONE\b|\b(handle(?:Arkts|Harmony)?(?:Microphone|Audio|Record)(?:Permission)?(?:Granted|Denied|Rationale)|requestMicrophonePermission|checkMicrophonePermission)\s*\(|\bAtManager\b/i,
      topics: ["audio", "microphone", "permission", "error_recovery", "arkts"]
    },
    {
      signal: "audio_capture_start_stop",
      api: "audio capture start/stop",
      pattern: /\b(createAudioCapturer|createAudioRecorder|AVRecorder|audioCapturer|avRecorder)\b.*\b(start|stop|startRecording|stopRecording)\b|\b(audioCapturer|avRecorder|recorder)\.(start|stop|startRecording|stopRecording)\s*\(|\bstart(?:Arkts|Harmony)?(?:Audio|Voice|Microphone)?Recording\s*\(|\bstop(?:Arkts|Harmony)?(?:Audio|Voice|Microphone)?Recording\s*\(/i,
      topics: ["audio", "microphone", "recording", "lifecycle", "arkts"]
    },
    {
      signal: "audio_lifecycle_release",
      api: "audio capture lifecycle release",
      pattern: /\b(audioCapturer|avRecorder|recorder|audioRenderer)\.(release|destroy|close|off)\s*\(|\brelease(?:Arkts|Harmony)?(?:Audio|Voice|Microphone|Recorder|Capturer)\s*\(|\baboutToDisappear\s*\([^)]*\).*?(audio|record|microphone)|\bon(?:Page)?(?:Hide|Destroy|Disappear)\s*\([^)]*\).*?(audio|record|microphone)/i,
      topics: ["audio", "microphone", "lifecycle", "resource_release", "arkts"]
    },
    {
      signal: "audio_error_recovery",
      api: "audio BusinessError/error recovery",
      pattern: /\bBusinessError\b|\bcatch\s*\([^)]*(?:BusinessError|Error)|\.catch\s*\(|\bhandle(?:Arkts|Harmony)?(?:Audio|Microphone|Record|Recorder|Recording)(?:Error|Fail|Failure|Denied|Interrupted|Unavailable)\w*\s*\(|\bshow(?:Audio|Microphone|Recording)(?:Error|Denied|Unavailable)\w*\s*\(/i,
      topics: ["audio", "microphone", "error_recovery", "arkts"]
    },
    {
      signal: "audio_file_format_duration_governance",
      api: "audio file format/duration governance",
      pattern: /\b(AudioCapturerOptions|AVRecorderConfig|audioEncoder|audioEncodeBitRate|audioSampleRate|sampleRate|bitRate|bitrate|channelCount|AudioSampleFormat|AudioEncodingType|containerFormat|fileFormat|codec|mimeType|maxDuration|maxRecordingDuration|durationLimit|maxFileSize|validateAudio(?:Format|Duration|Size|Mime))\b/i,
      topics: ["audio", "microphone", "validation", "file", "arkts"]
    },
    {
      signal: "audio_privacy_indicator_governance",
      api: "audio privacy notice/indicator governance",
      pattern: /\b(recordingIndicator|microphoneIndicator|audioPrivacyNotice|recordingPrivacyNotice|microphonePrivacyNotice|audioPurposeNotice|showRecordingNotice|showMicrophoneNotice|privacyMaterial|privacyStatement|consentForRecording|recordingConsent|audioDataUsage)\b/i,
      topics: ["audio", "microphone", "privacy", "submission", "arkts"]
    },
    {
      signal: "audio_device_matrix_evidence",
      api: "target-device audio/microphone test matrix",
      pattern: /\b(targetAudioDeviceMatrix|microphoneDeviceMatrix|audioAcceptanceMatrix|recordingAcceptanceMatrix|arktsAudioMatrix|harmonyAudioMatrix|recordAudioTestResult|microphoneInterruptionMatrix|weakNoiseRecordingMatrix|backgroundRecordingMatrix)\b/i,
      topics: ["audio", "microphone", "device_testing", "matrix", "arkts"]
    }
  ];
  return checks
    .filter((check) => check.pattern.test(line))
    .map((check) => ({
      signal: check.signal,
      api: check.api,
      topics: check.topics
    }));
}

function addAudioMicrophoneValidationSignal(facts, item) {
  facts.audioMicrophoneValidationSignals.push(item);
  addEvidence(facts, "arkts.audio_microphone_validation_signal", item.file, item.line, item.excerpt || item.api || item.signal, `检测到音频/麦克风闭环信号 ${item.signal}`, {
    signal: item.signal,
    api: item.api,
    sourceLanguage: item.sourceLanguage || "arkts",
    topics: item.topics || [],
    action: item.action || audioMicrophoneValidationSignalAction(item.signal)
  });
}

function audioMicrophoneValidationSignalAction(signal) {
  const actions = {
    permission_state_handling: "核对 MICROPHONE 权限授权、拒绝、永久拒绝、解释文案、重试和无麦克风能力降级路径",
    audio_capture_start_stop: "核对录音/采集 start、stop、暂停、重复点击、弱网/前后台切换和用户取消路径",
    audio_lifecycle_release: "核对 AudioCapturer/AVRecorder 页面退出、异常、前后台切换后的 release/destroy/off 资源释放",
    audio_error_recovery: "核对 BusinessError、麦克风占用、权限关闭、录音中断、存储失败和用户可见恢复",
    audio_file_format_duration_governance: "核对音频格式、编码、采样率、码率、时长、文件大小、MIME 和上传/保存限制",
    audio_privacy_indicator_governance: "核对录音前提示、用途说明、隐私材料、录音状态提示和敏感场景人工复核",
    audio_device_matrix_evidence: "核对目标机型麦克风、耳机/蓝牙、弱噪声、来电/中断、前后台、权限拒绝和长录音矩阵记录"
  };
  return actions[signal] || "核对音频/麦克风迁移闭环和目标真机验收证据";
}

function analyzeAudioMicrophoneValidationIssues(facts) {
  const audioSignals = facts.audioMicrophoneSignals || [];
  if (audioSignals.length === 0) return [];
  const validationSignals = facts.audioMicrophoneValidationSignals || [];
  const requiredSignals = [
    "permission_state_handling",
    "audio_capture_start_stop",
    "audio_lifecycle_release",
    "audio_error_recovery",
    "audio_file_format_duration_governance",
    "audio_privacy_indicator_governance",
    "audio_device_matrix_evidence"
  ];
  const sourceLanguages = unique(audioSignals.map((item) => item.sourceLanguage === "arkts" ? "arkts" : "unknown")).filter((item) => item !== "unknown");
  return sourceLanguages.flatMap((sourceLanguage) => {
    const sourceSignals = audioSignals.filter((item) => (item.sourceLanguage === "arkts" ? "arkts" : "unknown") === sourceLanguage);
    const sourceValidationSignals = validationSignals.filter((item) => (item.sourceLanguage === "arkts" ? "arkts" : "unknown") === sourceLanguage);
    const presentSignals = unique(sourceValidationSignals.map((item) => item.signal).filter(Boolean));
    if (hasAudioMicrophoneClosureEvidence(presentSignals)) return [];
    const target = audioMicrophoneValidationTarget(sourceSignals);
    const issue = {
      type: "missing_audio_microphone_closure_evidence",
      sourceLanguage,
      arktsApiUsage: target.details?.arktsApiUsage || null,
      requiredSignals,
      requiredPattern: "one permission-state signal plus one capture/lifecycle signal plus one recovery/format/privacy/device-matrix signal",
      presentSignals,
      signals: sourceValidationSignals.map(audioMicrophoneValidationSignalSummary),
      triggeringSignals: sourceSignals.map(audioMicrophoneTriggerSummary),
      evidence: {
        file: target.file,
        line: target.line || 1,
        excerpt: target.excerpt || target.name || target.signal || "ArkTS audio/microphone API"
      },
      action: "补充或指向 ArkTS 音频/麦克风闭环证据：MICROPHONE 授权/拒绝处理、AudioCapturer/AVRecorder 开始和停止、页面退出资源释放、BusinessError/中断恢复、音频格式/时长/大小治理、录音提示/隐私材料和目标真机麦克风矩阵"
    };
    addEvidence(facts, "arkts.audio_microphone_validation_missing", issue.evidence.file, issue.evidence.line, issue.evidence.excerpt, "音频/麦克风缺少本地闭环证据", {
      type: issue.type,
      sourceLanguage: issue.sourceLanguage,
      arktsApiUsage: issue.arktsApiUsage,
      requiredSignals: issue.requiredSignals,
      requiredPattern: issue.requiredPattern,
      presentSignals: issue.presentSignals,
      signals: issue.signals,
      triggeringSignals: issue.triggeringSignals,
      action: issue.action
    });
    return [issue];
  });
}

function hasAudioMicrophoneClosureEvidence(presentSignals) {
  const set = new Set(presentSignals || []);
  const hasPermission = set.has("permission_state_handling");
  const hasRuntimeClosure = [
    "audio_capture_start_stop",
    "audio_lifecycle_release"
  ].some((signal) => set.has(signal));
  const hasGovernance = [
    "audio_error_recovery",
    "audio_file_format_duration_governance",
    "audio_privacy_indicator_governance",
    "audio_device_matrix_evidence"
  ].some((signal) => set.has(signal));
  return hasPermission && hasRuntimeClosure && hasGovernance;
}

function audioMicrophoneValidationTarget(audioSignals) {
  return (audioSignals || []).slice().sort((a, b) => {
    const rankA = audioMicrophoneValidationPriority(a);
    const rankB = audioMicrophoneValidationPriority(b);
    if (rankA !== rankB) return rankA - rankB;
    return (a.line || 0) - (b.line || 0);
  })[0] || {};
}

function audioMicrophoneValidationPriority(item) {
  const text = `${item?.api || ""} ${item?.name || ""} ${item?.signal || ""}`;
  if (/createAudioCapturer|createAudioRecorder|AVRecorder|startRecording/i.test(text)) return 1;
  if (/getAudioManager/i.test(text)) return 2;
  if (/multimedia\.audio|audio/i.test(text)) return 3;
  if (item?.kind === "arkts_api") return 4;
  return 9;
}

function audioMicrophoneValidationSignalSummary(item) {
  return {
    signal: item.signal || "",
    api: item.api || "",
    sourceLanguage: item.sourceLanguage || "arkts",
    topics: item.topics || [],
    file: item.file || "",
    line: item.line || 1,
    excerpt: item.excerpt || "",
    action: item.action || audioMicrophoneValidationSignalAction(item.signal)
  };
}

function audioMicrophoneTriggerSummary(item) {
  return {
    kind: item.kind || "",
    signal: item.signal || "",
    api: item.api || "",
    name: item.name || "",
    sourceLanguage: item.sourceLanguage || "arkts",
    topics: item.topics || [],
    migrationRisk: item.migrationRisk || "",
    file: item.file || "",
    line: item.line || 1,
    excerpt: item.excerpt || "",
    details: item.details || {},
    arktsApiUsage: item.details?.arktsApiUsage || null
  };
}

function addNetworkRequestSignal(facts, signal) {
  const normalized = {
    kind: signal.kind || "network_request_signal",
    signal: signal.signal || "",
    api: signal.api || "",
    name: signal.name || signal.api || signal.signal,
    sourceLanguage: signal.sourceLanguage || signal.details?.sourceLanguage || "arkts",
    sourcePattern: signal.sourcePattern || signal.signal || "",
    topics: signal.topics || [],
    file: signal.file,
    line: signal.line || 1,
    excerpt: signal.excerpt || signal.api || signal.name || signal.signal,
    migrationRisk: signal.migrationRisk || "arkts_network_request_api",
    migrationAction: signal.migrationAction || "建立 ArkTS 网络请求复核清单，覆盖响应处理、错误/超时恢复、资源销毁、HTTPS/域名治理、上传下载和弱网真机矩阵。",
    details: signal.details || {}
  };
  facts.networkRequestSignals.push(normalized);
  facts.capabilities.push("网络请求");
  addEvidence(facts, "arkts.network_request.signal", normalized.file, normalized.line, normalized.excerpt, `检测到 ArkTS 网络请求信号 ${normalized.api || normalized.name}`, {
    kind: normalized.kind,
    signal: normalized.signal,
    api: normalized.api,
    name: normalized.name,
    sourceLanguage: normalized.sourceLanguage,
    sourcePattern: normalized.sourcePattern,
    topics: normalized.topics,
    migrationRisk: normalized.migrationRisk,
    migrationAction: normalized.migrationAction,
    ...(normalized.details || {})
  });
}

function scanArktsNetworkRequestValidationUsage(facts, relative, lines) {
  const normalized = normalizeRelative(relative).toLowerCase();
  if (!isArktsSourceFile(normalized, lines)) return;
  lines.forEach((line, index) => {
    const text = String(line || "");
    const signals = arktsNetworkRequestValidationSourceSignals(text);
    signals.forEach((signal) => {
      addNetworkRequestValidationSignal(facts, {
        signal: signal.signal,
        api: signal.api,
        sourceLanguage: "arkts",
        file: relative,
        line: index + 1,
        excerpt: text.trim().slice(0, 180),
        topics: signal.topics || ["network", "http", "arkts"],
        action: networkRequestValidationSignalAction(signal.signal)
      });
    });
  });
}

function arktsNetworkRequestValidationSourceSignals(text) {
  const line = String(text || "");
  const checks = [
    {
      signal: "network_response_handling",
      api: "HTTP response status/body handling",
      pattern: /\b(response|httpResponse|result)\.(responseCode|statusCode|result|headers|body)\b|\b(responseCode|statusCode|HttpResponse)\b|\bJSON\.parse\s*\(|\bhandle(?:Arkts|Harmony)?(?:Http|Network|Api)?(?:Response|Result|Status)\s*\(/i,
      topics: ["network", "http", "response", "arkts"]
    },
    {
      signal: "network_error_recovery",
      api: "HTTP BusinessError/error recovery",
      pattern: /\bBusinessError\b|\bcatch\s*\([^)]*(?:BusinessError|Error)|\.catch\s*\(|\bhandle(?:Arkts|Harmony)?(?:Http|Network|Api)(?:Error|Fail|Failure|Unavailable)\w*\s*\(|\bshow(?:Network|Http|Api)(?:Error|Offline|Unavailable)\w*\s*\(/i,
      topics: ["network", "error_recovery", "arkts"]
    },
    {
      signal: "network_timeout_retry",
      api: "HTTP timeout/retry/backoff governance",
      pattern: /\b(connectTimeout|readTimeout|timeout|requestTimeout|retry|retryCount|backoff|RetryPolicy|exponentialBackoff|networkRetry)\b/i,
      topics: ["network", "timeout", "retry", "arkts"]
    },
    {
      signal: "network_resource_cleanup",
      api: "HTTP request destroy/cancel cleanup",
      pattern: /\b(httpRequest|requestClient|networkClient|requestTask)\.(destroy|cancel|off)\s*\(|\bdestroy(?:Arkts|Harmony)?(?:Http|Network|Request)\s*\(|\bfinally\s*\([^)]*\).*?(destroy|cancel)|\bfinally\s*\{/i,
      topics: ["network", "lifecycle", "resource_release", "arkts"]
    },
    {
      signal: "network_security_governance",
      api: "HTTPS/domain/header security governance",
      pattern: /\b(?:httpRequest|requestClient|networkClient|http|request|api)\b.*https:\/\/|https:\/\/.*\b(?:httpRequest|request|api|network)\b|\b(tls|ssl|certificate|certPinning|pinning|caCert|cleartext|httpProxy|proxy|domainAllowlist|hostAllowlist|allowedHosts|authorizationHeader|sanitizeHeaders|redact(?:Token|Authorization))\b/i,
      topics: ["network", "security", "privacy", "arkts"]
    },
    {
      signal: "network_upload_download_governance",
      api: "HTTP upload/download/body size governance",
      pattern: /\b(upload|download|multipart|FormData|contentLength|maxBodySize|maxUploadSize|maxDownloadSize|progress|onProgress|Range|resumeDownload|chunk)\b/i,
      topics: ["network", "upload", "download", "file", "arkts"]
    },
    {
      signal: "network_device_matrix_evidence",
      api: "target-device weak-network test matrix",
      pattern: /\b(targetNetworkMatrix|weakNetworkMatrix|cellularWifiMatrix|httpAcceptanceMatrix|networkAcceptanceMatrix|dnsFallbackMatrix|airplaneModeNetworkMatrix|networkSwitchMatrix|apiCompatibilityMatrix)\b/i,
      topics: ["network", "device_testing", "matrix", "arkts"]
    }
  ];
  return checks
    .filter((check) => check.pattern.test(line))
    .map((check) => ({
      signal: check.signal,
      api: check.api,
      topics: check.topics
    }));
}

function addNetworkRequestValidationSignal(facts, item) {
  facts.networkRequestValidationSignals.push(item);
  addEvidence(facts, "arkts.network_request_validation_signal", item.file, item.line, item.excerpt || item.api || item.signal, `检测到网络请求闭环信号 ${item.signal}`, {
    signal: item.signal,
    api: item.api,
    sourceLanguage: item.sourceLanguage || "arkts",
    topics: item.topics || [],
    action: item.action || networkRequestValidationSignalAction(item.signal)
  });
}

function networkRequestValidationSignalAction(signal) {
  const actions = {
    network_response_handling: "核对 HTTP responseCode/status、headers、body/result 解析、空响应和业务错误码处理",
    network_error_recovery: "核对 BusinessError、断网、DNS 失败、证书失败、服务端 4xx/5xx 和用户可见恢复",
    network_timeout_retry: "核对 connect/read/request timeout、重试次数、退避、幂等和重复提交治理",
    network_resource_cleanup: "核对 httpRequest.destroy/cancel/off、页面退出、重复请求取消和资源释放",
    network_security_governance: "核对 HTTPS、域名 allowlist、证书/TLS、header/token 脱敏和明文 HTTP 风险",
    network_upload_download_governance: "核对上传/下载大小、分片/续传、进度、取消、失败重试和文件落盘边界",
    network_device_matrix_evidence: "核对 Wi-Fi/蜂窝切换、弱网、飞行模式、DNS 异常、证书异常和目标真机矩阵记录"
  };
  return actions[signal] || "核对 ArkTS 网络请求闭环和目标真机验收证据";
}

function analyzeNetworkRequestValidationIssues(facts) {
  const networkSignals = facts.networkRequestSignals || [];
  if (networkSignals.length === 0) return [];
  const validationSignals = facts.networkRequestValidationSignals || [];
  const requiredSignals = [
    "network_response_handling",
    "network_error_recovery",
    "network_timeout_retry",
    "network_resource_cleanup",
    "network_security_governance",
    "network_upload_download_governance",
    "network_device_matrix_evidence"
  ];
  const sourceLanguages = unique(networkSignals.map((item) => item.sourceLanguage === "arkts" ? "arkts" : "unknown")).filter((item) => item !== "unknown");
  return sourceLanguages.flatMap((sourceLanguage) => {
    const sourceSignals = networkSignals.filter((item) => (item.sourceLanguage === "arkts" ? "arkts" : "unknown") === sourceLanguage);
    const sourceValidationSignals = validationSignals.filter((item) => (item.sourceLanguage === "arkts" ? "arkts" : "unknown") === sourceLanguage);
    const presentSignals = unique(sourceValidationSignals.map((item) => item.signal).filter(Boolean));
    if (hasNetworkRequestClosureEvidence(presentSignals)) return [];
    const target = networkRequestValidationTarget(sourceSignals);
    const issue = {
      type: "missing_network_request_closure_evidence",
      sourceLanguage,
      arktsApiUsage: target.details?.arktsApiUsage || null,
      requiredSignals,
      requiredPattern: "one response-handling signal plus one error/timeout signal plus one cleanup/security/upload-download/device-matrix signal",
      presentSignals,
      signals: sourceValidationSignals.map(networkRequestValidationSignalSummary),
      triggeringSignals: sourceSignals.map(networkRequestTriggerSummary),
      evidence: {
        file: target.file,
        line: target.line || 1,
        excerpt: target.excerpt || target.name || target.signal || "ArkTS network request API"
      },
      action: "补充或指向 ArkTS 网络请求闭环证据：响应码/结果解析、BusinessError/断网/超时恢复、重试和幂等、httpRequest.destroy/cancel 资源释放、HTTPS/域名/header 治理、上传下载限制和目标真机弱网矩阵"
    };
    addEvidence(facts, "arkts.network_request_validation_missing", issue.evidence.file, issue.evidence.line, issue.evidence.excerpt, "网络请求缺少本地闭环证据", {
      type: issue.type,
      sourceLanguage: issue.sourceLanguage,
      arktsApiUsage: issue.arktsApiUsage,
      requiredSignals: issue.requiredSignals,
      requiredPattern: issue.requiredPattern,
      presentSignals: issue.presentSignals,
      signals: issue.signals,
      triggeringSignals: issue.triggeringSignals,
      action: issue.action
    });
    return [issue];
  });
}

function hasNetworkRequestClosureEvidence(presentSignals) {
  const set = new Set(presentSignals || []);
  const hasResponse = set.has("network_response_handling");
  const hasRecovery = [
    "network_error_recovery",
    "network_timeout_retry"
  ].some((signal) => set.has(signal));
  const hasGovernance = [
    "network_resource_cleanup",
    "network_security_governance",
    "network_upload_download_governance",
    "network_device_matrix_evidence"
  ].some((signal) => set.has(signal));
  return hasResponse && hasRecovery && hasGovernance;
}

function networkRequestValidationTarget(networkSignals) {
  return (networkSignals || []).slice().sort((a, b) => {
    const rankA = networkRequestValidationPriority(a);
    const rankB = networkRequestValidationPriority(b);
    if (rankA !== rankB) return rankA - rankB;
    return (a.line || 0) - (b.line || 0);
  })[0] || {};
}

function networkRequestValidationPriority(item) {
  const text = `${item?.api || ""} ${item?.name || ""} ${item?.signal || ""}`;
  if (/\.request|requestTask|requestClient/i.test(text)) return 1;
  if (/createHttp/i.test(text)) return 2;
  if (/net\.http|NetworkKit/i.test(text)) return 3;
  if (item?.kind === "arkts_api") return 4;
  return 9;
}

function networkRequestValidationSignalSummary(item) {
  return {
    signal: item.signal || "",
    api: item.api || "",
    sourceLanguage: item.sourceLanguage || "arkts",
    topics: item.topics || [],
    file: item.file || "",
    line: item.line || 1,
    excerpt: item.excerpt || "",
    action: item.action || networkRequestValidationSignalAction(item.signal)
  };
}

function networkRequestTriggerSummary(item) {
  return {
    kind: item.kind || "",
    signal: item.signal || "",
    api: item.api || "",
    name: item.name || "",
    sourceLanguage: item.sourceLanguage || "arkts",
    topics: item.topics || [],
    migrationRisk: item.migrationRisk || "",
    file: item.file || "",
    line: item.line || 1,
    excerpt: item.excerpt || "",
    details: item.details || {},
    arktsApiUsage: item.details?.arktsApiUsage || null
  };
}

function scanAndroidDeviceCapabilityValidationUsage(facts, relative, lines) {
  const normalized = normalizeRelative(relative).toLowerCase();
  const ext = path.extname(normalized);
  if (![".java", ".kt", ".kts"].includes(ext)) return;
  lines.forEach((line, index) => {
    const text = String(line || "");
    const signals = androidDeviceCapabilityValidationSourceSignals(text);
    signals.forEach((signal) => {
      addDeviceCapabilityValidationSignal(facts, {
        signal: signal.signal,
        api: signal.api,
        file: relative,
        line: index + 1,
        excerpt: text.trim().slice(0, 180),
        topics: signal.topics || ["device_testing"],
        action: deviceCapabilityValidationSignalAction(signal.signal)
      });
    });
  });
}

function scanArktsDeviceCapabilityValidationUsage(facts, relative, lines) {
  const normalized = normalizeRelative(relative).toLowerCase();
  const ext = path.extname(normalized);
  if (![".ets", ".ts"].includes(ext)) return;
  lines.forEach((line, index) => {
    const text = String(line || "");
    const signals = arktsDeviceCapabilityValidationSourceSignals(text);
    signals.forEach((signal) => {
      addDeviceCapabilityValidationSignal(facts, {
        signal: signal.signal,
        api: signal.api,
        sourceLanguage: "arkts",
        file: relative,
        line: index + 1,
        excerpt: text.trim().slice(0, 180),
        topics: signal.topics || ["device_testing"],
        action: deviceCapabilityValidationSignalAction(signal.signal)
      });
    });
  });
}

function androidDeviceCapabilityValidationSourceSignals(text) {
  const line = String(text || "");
  const checks = [
    {
      signal: "permission_state_handling",
      api: "device permission state handling",
      pattern: /\b(checkSelfPermission|ContextCompat\.checkSelfPermission|ActivityCompat\.checkSelfPermission|requestPermissions|ActivityCompat\.requestPermissions|onRequestPermissionsResult|shouldShowRequestPermissionRationale)\b|\bPackageManager\.PERMISSION_(GRANTED|DENIED)\b|\bManifest\.permission\.BLUETOOTH_(SCAN|CONNECT|ADVERTISE)\b/i,
      topics: ["permission", "nearby_device", "error_recovery"]
    },
    {
      signal: "hardware_state_fallback",
      api: "device hardware/state fallback",
      pattern: /\bBluetoothAdapter\.ACTION_REQUEST_ENABLE\b|\bhasSystemFeature\s*\(\s*PackageManager\.FEATURE_(BLUETOOTH|BLUETOOTH_LE|NFC)\b|\bNfcAdapter\.getDefaultAdapter\s*\(|\b(adapter|bluetoothAdapter|nfcAdapter)\s*==\s*null\b|\b!\s*(adapter|bluetoothAdapter|nfcAdapter)\.isEnabled\s*\(|\bhandleNoDeviceCapability\s*\(/i,
      topics: ["hardware", "fallback", "device_testing"]
    },
    {
      signal: "ble_scan_callback_handling",
      api: "BLE scan callback handling",
      pattern: /\bonScanResult\s*\(|\bonBatchScanResults\s*\(|\bonScanFailed\s*\(|\bstopScan\s*\(|\bScanCallback\.SCAN_FAILED_[A-Z_]+\b|\bhandleScanFailure\s*\(/,
      topics: ["bluetooth", "ble", "scan", "error_recovery"]
    },
    {
      signal: "gatt_connection_lifecycle",
      api: "BLE GATT connection lifecycle",
      pattern: /\bonConnectionStateChange\s*\(|\bonServicesDiscovered\s*\(|\bonCharacteristic(Read|Write|Changed)\s*\(|\bonDescriptor(Read|Write)\s*\(|\bBluetoothProfile\.STATE_(CONNECTED|DISCONNECTED)\b|\bgatt\s*\.\s*(disconnect|close|discoverServices)\s*\(/,
      topics: ["bluetooth", "ble", "gatt", "connection"]
    },
    {
      signal: "nfc_tag_error_recovery",
      api: "NFC Tag error recovery",
      pattern: /\bTagLostException\b|\bIsoDep\.get\s*\(|\bNdef\.get\s*\(|\b(tag|discoveredTag)\s*==\s*null\b|\b(isoDep|ndef|tagTechnology)\s*\.\s*(transceive|connect|close)\s*\(|\bcatch\s*\(\s*(IOException|TagLostException)\b|\bhandleNfcError\s*\(/,
      topics: ["nfc", "tag", "error_recovery"]
    },
    {
      signal: "barcode_result_error_handling",
      api: "barcode result/error handling",
      pattern: /\bBarcodeScanner\.process\s*\(|\.process\s*\([^)]*\)\s*\.|\baddOn(Success|Failure|Complete)Listener\s*\(|\bIntentResult\b|\bparseActivityResult\s*\(|\bRESULT_CANCELED\b|\bhandleBarcode(Results?|Failure|Cancel)\s*\(/,
      topics: ["barcode", "camera", "error_recovery"]
    },
    {
      signal: "device_matrix_test_evidence",
      api: "external device test matrix",
      pattern: /\b(targetDeviceMatrix|bleDeviceMatrix|nfcTestMatrix|barcodeTestMatrix|externalDeviceTestPlan|deviceCapabilityMatrix|recordDeviceCapabilityResult)\b/i,
      topics: ["device_testing", "matrix", "acceptance"]
    }
  ];
  return checks
    .filter((check) => check.pattern.test(line))
    .map((check) => ({
      signal: check.signal,
      api: check.api,
      topics: check.topics
    }));
}

function arktsDeviceCapabilityValidationSourceSignals(text) {
  const line = String(text || "");
  const checks = [
    {
      signal: "permission_state_handling",
      api: "ArkTS device permission state handling",
      pattern: /\b(checkAccessToken|requestPermissionsFromUser|requestPermission|abilityAccessCtrl|AtManager|GrantStatus|PERMISSION_(GRANTED|DENIED))\b|ohos\.permission\.(BLUETOOTH|NFC|CAMERA)/i,
      topics: ["permission", "nearby_device", "error_recovery"]
    },
    {
      signal: "hardware_state_fallback",
      api: "ArkTS device hardware/state fallback",
      pattern: /\b(isBluetoothEnabled|getBluetoothState|isNfcAvailable|getNfcState|hasSystemCapability|canIUse|STATE_(OFF|ON|UNAVAILABLE)|handleNoDeviceCapability|handleNoBluetooth|handleNoNfc)\b/i,
      topics: ["hardware", "fallback", "device_testing"]
    },
    {
      signal: "ble_scan_callback_handling",
      api: "ArkTS BLE scan callback handling",
      pattern: /\b(startBLEScan|stopBLEScan|BLEDeviceFind|onBLEDeviceFind|on\s*\(\s*["']BLEDeviceFind|handleBleScan(?:Result|Failure)|bleScanTimeout)\b/i,
      topics: ["bluetooth", "ble", "scan", "error_recovery"]
    },
    {
      signal: "gatt_connection_lifecycle",
      api: "ArkTS BLE GATT connection lifecycle",
      pattern: /\b(createGattClientDevice|GattClientDevice|connectGatt|getServices|readCharacteristicValue|writeCharacteristicValue|setCharacteristicChangeNotification|BLECharacteristic|onCharacteristicChange|onBLEConnectionStateChange)\b|\bgattClient\s*\.\s*(connect|disconnect|close)\s*\(/i,
      topics: ["bluetooth", "ble", "gatt", "connection"]
    },
    {
      signal: "nfc_tag_error_recovery",
      api: "ArkTS NFC Tag error recovery",
      pattern: /\b(NfcTag|TagInfo|Ndef|IsoDep|tagSession|nfcTag|readNfcTag|transceive|TagLost|handleNfcError|nfcBusinessError)\b/i,
      topics: ["nfc", "tag", "error_recovery"]
    },
    {
      signal: "barcode_result_error_handling",
      api: "ArkTS barcode result/error handling",
      pattern: /\b(scanBarcode|ScanResult|scanForResult|ScanKit|onScanResult|handleBarcode(?:Result|Failure|Cancel)|scanCancelled|barcodeError)\b/i,
      topics: ["barcode", "camera", "error_recovery"]
    },
    {
      signal: "device_matrix_test_evidence",
      api: "ArkTS external device test matrix",
      pattern: /\b(targetDeviceMatrix|bleDeviceMatrix|nfcTestMatrix|barcodeTestMatrix|externalDeviceTestPlan|deviceCapabilityMatrix|recordDeviceCapabilityResult)\b/i,
      topics: ["device_testing", "matrix", "acceptance"]
    }
  ];
  return checks
    .filter((check) => check.pattern.test(line))
    .map((check) => ({
      signal: check.signal,
      api: check.api,
      topics: check.topics
    }));
}

function addDeviceCapabilityValidationSignal(facts, item) {
  const normalized = {
    ...item,
    sourceLanguage: item.sourceLanguage || "android"
  };
  facts.deviceCapabilityValidationSignals.push(normalized);
  const evidenceKind = normalized.sourceLanguage === "arkts" ? "arkts.device_capability_validation_signal" : "android.device_capability_validation_signal";
  addEvidence(facts, evidenceKind, normalized.file, normalized.line, normalized.excerpt || normalized.api || normalized.signal, `检测到蓝牙/BLE/NFC/扫码设备能力闭环信号 ${normalized.signal}`, {
    sourceLanguage: normalized.sourceLanguage,
    signal: normalized.signal,
    api: normalized.api,
    topics: normalized.topics || [],
    action: normalized.action || deviceCapabilityValidationSignalAction(normalized.signal)
  });
}

function deviceCapabilityValidationSignalAction(signal) {
  const actions = {
    permission_state_handling: "核对附近设备、蓝牙、NFC 或相机权限的授权、拒绝、解释和重试路径",
    hardware_state_fallback: "核对蓝牙关闭、无 BLE/NFC 硬件、系统能力缺失和用户取消启用时的降级体验",
    ble_scan_callback_handling: "核对 BLE 扫描结果、批量结果、扫描失败、停止扫描、超时和重试策略",
    gatt_connection_lifecycle: "核对 GATT 连接状态、服务发现、特征读写、通知订阅、断连、关闭和重连策略",
    nfc_tag_error_recovery: "核对 NFC Tag 空值、不支持技术、TagLost、IOException、关闭资源和用户可见错误",
    barcode_result_error_handling: "核对扫码成功、失败、取消、空结果、相机权限拒绝和弱光/对焦异常路径",
    device_matrix_test_evidence: "核对目标机型、BLE 外设、NFC 卡型、扫码场景和失败路径的矩阵记录"
  };
  return actions[signal] || "核对蓝牙/BLE/NFC/扫码设备能力闭环和目标真机/外设验收证据";
}

function analyzeDeviceCapabilityValidationIssues(facts, sourceLanguage = "android") {
  const deviceSignals = deviceCapabilitySignalsForLanguage(facts.androidDeviceCapabilitySignals || [], sourceLanguage);
  if (deviceSignals.length === 0) return [];
  const signals = deviceCapabilitySignalsForLanguage(facts.deviceCapabilityValidationSignals || [], sourceLanguage);
  const presentSignals = unique(signals.map((item) => item.signal).filter(Boolean));
  const requiredSignals = [
    "permission_state_handling",
    "hardware_state_fallback",
    "ble_scan_callback_handling",
    "gatt_connection_lifecycle",
    "nfc_tag_error_recovery",
    "barcode_result_error_handling",
    "device_matrix_test_evidence"
  ];
  if (hasDeviceCapabilityClosureEvidence(presentSignals)) return [];
  const target = deviceCapabilityValidationTarget(deviceSignals);
  const issue = {
    type: "missing_device_capability_closure_evidence",
    sourceLanguage,
    arktsApiUsage: sourceLanguage === "arkts" ? (target.details?.arktsApiUsage || null) : null,
    requiredSignals,
    requiredPattern: "one permission/hardware/device-matrix governance signal plus one BLE/GATT/NFC/barcode runtime closure signal",
    presentSignals,
    signals: signals.map(deviceCapabilityValidationSignalSummary),
    triggeringSignals: deviceSignals.map(deviceCapabilityTriggerSummary),
    evidence: {
      file: target.file,
      line: target.line || 1,
      excerpt: target.excerpt || target.name || target.signal || `${sourceLanguage} bluetooth ble nfc barcode device capability`
    },
    action: "补充或指向权限拒绝处理、蓝牙关闭/无硬件降级、BLE 扫描回调/失败处理、GATT 服务发现/读写/通知/断连清理、NFC Tag 错误恢复、扫码成功/失败/取消和外设/目标真机矩阵证据"
  };
  const evidenceKind = sourceLanguage === "arkts" ? "arkts.device_capability_validation_missing" : "android.device_capability_validation_missing";
  addEvidence(facts, evidenceKind, issue.evidence.file, issue.evidence.line, issue.evidence.excerpt, "蓝牙/BLE/NFC/扫码设备能力缺少本地闭环证据", {
    type: issue.type,
    sourceLanguage: issue.sourceLanguage,
    arktsApiUsage: issue.arktsApiUsage,
    requiredSignals: issue.requiredSignals,
    requiredPattern: issue.requiredPattern,
    presentSignals: issue.presentSignals,
    signals: issue.signals,
    triggeringSignals: issue.triggeringSignals,
    action: issue.action
  });
  return [issue];
}

function deviceCapabilitySignalsForLanguage(signals, sourceLanguage = "android") {
  if (sourceLanguage === "arkts") {
    return (signals || []).filter((item) => item.sourceLanguage === "arkts");
  }
  return (signals || []).filter((item) => (item.sourceLanguage || "android") !== "arkts");
}

function hasDeviceCapabilityClosureEvidence(presentSignals) {
  const set = new Set(presentSignals || []);
  const hasGovernance = [
    "permission_state_handling",
    "hardware_state_fallback",
    "device_matrix_test_evidence"
  ].some((signal) => set.has(signal));
  const hasRuntimeClosure = [
    "ble_scan_callback_handling",
    "gatt_connection_lifecycle",
    "nfc_tag_error_recovery",
    "barcode_result_error_handling"
  ].some((signal) => set.has(signal));
  return hasGovernance && hasRuntimeClosure;
}

function deviceCapabilityValidationTarget(deviceSignals) {
  return (deviceSignals || []).slice().sort((a, b) => {
    const rankA = deviceCapabilityValidationPriority(a);
    const rankB = deviceCapabilityValidationPriority(b);
    if (rankA !== rankB) return rankA - rankB;
    return (a.line || 0) - (b.line || 0);
  })[0] || {};
}

function deviceCapabilityValidationPriority(item) {
  if (item?.signal === "ble_scanner") return 1;
  if (item?.signal === "ble_gatt_client") return 2;
  if (item?.signal === "nfc_adapter_access") return 3;
  if (item?.signal === "nfc_tag_tech") return 4;
  if (item?.signal === "barcode_scanner_runtime") return 5;
  if (item?.signal === "mlkit_barcode_dependency") return 6;
  if (item?.signal === "zxing_barcode_dependency") return 7;
  if (item?.signal === "bluetooth_scan_permission") return 8;
  if (item?.kind === "permission") return 9;
  if (item?.kind === "dependency") return 10;
  return 19;
}

function deviceCapabilityValidationSignalSummary(item) {
  return {
    signal: item.signal || "",
    api: item.api || "",
    sourceLanguage: item.sourceLanguage || "android",
    topics: item.topics || [],
    file: item.file || "",
    line: item.line || 1,
    excerpt: item.excerpt || "",
    action: item.action || deviceCapabilityValidationSignalAction(item.signal)
  };
}

function deviceCapabilityTriggerSummary(item) {
  return {
    kind: item.kind || "",
    signal: item.signal || "",
    api: item.api || "",
    name: item.name || "",
    sourceLanguage: item.sourceLanguage || "android",
    topics: item.topics || [],
    migrationRisk: item.migrationRisk || "",
    file: item.file || "",
    line: item.line || 1,
    excerpt: item.excerpt || "",
    details: item.details || {},
    arktsApiUsage: item.details?.arktsApiUsage || null
  };
}

function addAndroidDeviceCapabilitySignal(facts, signal) {
  const normalized = {
    kind: signal.kind || "device_capability_signal",
    signal: signal.signal || "",
    api: signal.api || "",
    name: signal.name || signal.api || signal.signal,
    sourceLanguage: signal.sourceLanguage || "android",
    sourcePattern: signal.sourcePattern || signal.signal || "",
    topics: signal.topics || [],
    file: signal.file,
    line: signal.line || 1,
    excerpt: signal.excerpt || signal.api || signal.name || signal.signal,
    migrationRisk: signal.migrationRisk || androidDeviceCapabilityMigrationRisk(signal),
    migrationAction: signal.migrationAction || androidDeviceCapabilityMigrationAction(signal),
    details: signal.details || {}
  };
  facts.androidDeviceCapabilitySignals.push(normalized);
  if ((normalized.topics || []).includes("bluetooth")) facts.capabilities.push("蓝牙");
  if ((normalized.topics || []).includes("nfc")) facts.capabilities.push("NFC");
  if ((normalized.topics || []).includes("barcode")) facts.capabilities.push("扫码");
  if ((normalized.topics || []).includes("camera")) facts.capabilities.push("相册/相机");
  const platformLabel = normalized.sourceLanguage === "arkts" ? "ArkTS" : "Android";
  addEvidence(facts, "android.device_capability.signal", normalized.file, normalized.line, normalized.excerpt, `检测到 ${platformLabel} 设备能力信号 ${normalized.api || normalized.name}`, {
    kind: normalized.kind,
    signal: normalized.signal,
    api: normalized.api,
    name: normalized.name,
    sourceLanguage: normalized.sourceLanguage,
    sourcePattern: normalized.sourcePattern,
    topics: normalized.topics,
    migrationRisk: normalized.migrationRisk,
    migrationAction: normalized.migrationAction,
    ...(normalized.details || {})
  });
}

function isAndroidDeviceCapabilityPermission(permission) {
  return /BLUETOOTH|NFC|UWB_RANGING/i.test(permission || "");
}

function androidDevicePermissionSignal(permission) {
  if (/BLUETOOTH_SCAN/i.test(permission || "")) return "bluetooth_scan_permission";
  if (/BLUETOOTH_CONNECT/i.test(permission || "")) return "bluetooth_connect_permission";
  if (/BLUETOOTH_ADVERTISE/i.test(permission || "")) return "bluetooth_advertise_permission";
  if (/BLUETOOTH_ADMIN|BLUETOOTH\b/i.test(permission || "")) return "legacy_bluetooth_permission";
  if (/NFC/i.test(permission || "")) return "nfc_permission";
  if (/UWB_RANGING/i.test(permission || "")) return "uwb_ranging_permission";
  return "device_capability_permission";
}

function androidDevicePermissionTopics(permission) {
  const topics = ["device", "permission"];
  if (/BLUETOOTH/i.test(permission || "")) topics.push("bluetooth");
  if (/BLUETOOTH_SCAN|BLUETOOTH_CONNECT|BLUETOOTH_ADVERTISE/i.test(permission || "")) topics.push("nearby_device");
  if (/BLUETOOTH_SCAN/i.test(permission || "")) topics.push("scan");
  if (/BLUETOOTH_CONNECT/i.test(permission || "")) topics.push("connection");
  if (/BLUETOOTH_ADVERTISE/i.test(permission || "")) topics.push("advertise");
  if (/NFC/i.test(permission || "")) topics.push("nfc", "tag");
  if (/UWB_RANGING/i.test(permission || "")) topics.push("uwb", "ranging");
  return topics;
}

function isAndroidDeviceCapabilityFeature(feature) {
  return /android\.hardware\.(bluetooth|bluetooth_le|nfc|nfc\.hce|uwb)/i.test(feature || "");
}

function androidDeviceFeatureSignal(feature) {
  if (/bluetooth_le/i.test(feature || "")) return "bluetooth_le_feature";
  if (/bluetooth/i.test(feature || "")) return "bluetooth_feature";
  if (/nfc/i.test(feature || "")) return "nfc_feature";
  if (/uwb/i.test(feature || "")) return "uwb_feature";
  return "device_hardware_feature";
}

function androidDeviceFeatureTopics(feature) {
  const topics = ["device", "feature"];
  if (/bluetooth/i.test(feature || "")) topics.push("bluetooth");
  if (/bluetooth_le/i.test(feature || "")) topics.push("ble");
  if (/nfc/i.test(feature || "")) topics.push("nfc", "tag");
  if (/uwb/i.test(feature || "")) topics.push("uwb", "ranging");
  return topics;
}

function androidDeviceCapabilityDependencySignal(dep, risk) {
  const name = String(dep || "");
  if (/com\.google\.mlkit:barcode-scanning|play-services-mlkit-barcode-scanning|mlkit.*barcode|barcode-scanning/i.test(name)) {
    return { signal: "mlkit_barcode_dependency", api: "ML Kit BarcodeScanning", topics: ["barcode", "camera", "mlkit", "device_testing"] };
  }
  if (/com\.journeyapps:zxing-android-embedded|com\.google\.zxing:core|zxing|barcode_scanner|flutter_barcode_scanner/i.test(name)) {
    return { signal: "zxing_barcode_dependency", api: "ZXing", topics: ["barcode", "camera", "zxing", "device_testing"] };
  }
  if (/rxandroidble|nordic.*ble|androidx\.bluetooth:bluetooth|bluetooth.*le|ble/i.test(name) || risk?.kind === "device_capability") {
    return { signal: "ble_dependency", api: "BLE dependency", topics: risk?.topics || ["bluetooth", "ble", "third_party_sdk"] };
  }
  return null;
}

function androidDeviceCapabilityMigrationRisk(signal) {
  const kind = signal.signal || signal.sourcePattern || "";
  if (kind === "bluetooth_scan_permission" || kind === "bluetooth_connect_permission") return "bluetooth_runtime_permission";
  if (kind === "bluetooth_advertise_permission") return "bluetooth_advertise_runtime";
  if (kind === "legacy_bluetooth_permission") return "legacy_bluetooth_permission";
  if (kind === "bluetooth_le_feature" || kind === "bluetooth_feature") return "device_feature_requirement";
  if (kind === "bluetooth_adapter_access") return "bluetooth_adapter_state";
  if (kind === "ble_scanner") return "ble_scan_runtime";
  if (kind === "ble_gatt_client") return "ble_gatt_connection";
  if (kind === "classic_bluetooth_socket") return "classic_bluetooth_connection";
  if (kind === "nfc_permission") return "nfc_capability_permission";
  if (kind === "nfc_feature") return "device_feature_requirement";
  if (kind === "nfc_adapter_access") return "nfc_tag_dispatch";
  if (kind === "nfc_tag_tech") return "nfc_tag_tech_mapping";
  if (kind === "barcode_scanner_runtime") return "barcode_camera_runtime";
  if (kind === "mlkit_barcode_dependency") return "mlkit_barcode_dependency";
  if (kind === "zxing_barcode_dependency") return "zxing_barcode_dependency";
  if (kind === "ble_dependency") return "ble_dependency";
  if (kind === "uwb_ranging_permission" || kind === "uwb_feature") return "uwb_device_capability";
  return "device_capability_runtime";
}

function androidDeviceCapabilityMigrationAction(signal) {
  const risk = androidDeviceCapabilityMigrationRisk(signal);
  if (risk === "bluetooth_runtime_permission") return "梳理蓝牙扫描/连接的用户触发路径、附近设备权限、拒绝授权降级、后台扫描边界和鸿蒙侧蓝牙能力替代方案。";
  if (risk === "bluetooth_advertise_runtime") return "确认蓝牙广播模式、广播数据、连接配对和权限说明，迁移到鸿蒙侧广播能力后做真机扫描与连接验证。";
  if (risk === "legacy_bluetooth_permission") return "区分旧版 BLUETOOTH/BLUETOOTH_ADMIN 与 Android 12+ 运行时附近设备权限，补鸿蒙侧权限与兼容验证清单。";
  if (risk === "device_feature_requirement") return "确认蓝牙/BLE/NFC 硬件是否为上架必需能力，梳理无硬件设备的降级、应用市场设备过滤和真机覆盖范围。";
  if (risk === "bluetooth_adapter_state") return "拆解蓝牙开关状态、设备发现、已配对设备、异常关闭和用户取消路径，迁移时避免假设系统状态一致。";
  if (risk === "ble_scan_runtime") return "梳理 BLE 扫描过滤、扫描时长、前后台限制、位置/附近设备权限和扫描失败重试，建立鸿蒙侧 BLE 扫描真机验收。";
  if (risk === "ble_gatt_connection") return "盘点 GATT 连接、服务发现、特征读写、通知订阅、断线重连和超时错误码，迁移到鸿蒙侧 BLE GATT 后做外设联调。";
  if (risk === "classic_bluetooth_connection") return "确认经典蓝牙配对、Socket 连接、协议帧、断连重试和外设兼容，补鸿蒙侧替代和实物设备测试。";
  if (risk === "nfc_capability_permission") return "核对 NFC 是否是核心能力，补权限/能力声明、无 NFC 设备降级和鸿蒙侧 NFC Tag 验证路径。";
  if (risk === "nfc_tag_dispatch") return "拆解 NDEF/TECH/TAG 分发、前台调度、ReaderMode、Tag intent 参数和取消路径，迁移到鸿蒙侧 NFC Tag 读写流程。";
  if (risk === "nfc_tag_tech_mapping") return "确认 IsoDep/Ndef/NfcA 等 Tag 技术栈、读写命令、超时和错误码，准备鸿蒙侧等价 Tag 技术验证。";
  if (risk === "barcode_camera_runtime") return "梳理扫码相机权限、取景生命周期、弱光/对焦/横竖屏、离线识别和取消路径，映射到鸿蒙侧扫码或相机能力。";
  if (risk === "mlkit_barcode_dependency") return "评估 ML Kit 扫码依赖在鸿蒙目标环境的可用性或替代方案，覆盖相机输入、离线模型、失败重试和隐私披露。";
  if (risk === "zxing_barcode_dependency") return "评估 ZXing 扫码页面、取景器、权限、横竖屏和解码性能在鸿蒙侧的替代或重写成本。";
  if (risk === "ble_dependency") return "评估 BLE 第三方库的鸿蒙可用版本或重写成本，补扫描、连接、GATT、断线重连和外设矩阵测试。";
  if (risk === "uwb_device_capability") return "确认 UWB 测距硬件、权限和目标设备覆盖范围，无法覆盖时给出禁用或替代能力结论。";
  return "建立 Android 蓝牙/BLE/NFC/扫码设备能力迁移清单，覆盖权限、硬件能力、SDK 替代、异常降级和目标真机/外设验证。";
}

function scanAndroidSecurityAuthValidationUsage(facts, relative, lines) {
  const normalized = normalizeRelative(relative).toLowerCase();
  const ext = path.extname(normalized);
  if (![".java", ".kt", ".kts"].includes(ext)) return;
  lines.forEach((line, index) => {
    const text = String(line || "");
    const signals = androidSecurityAuthValidationSourceSignals(text);
    signals.forEach((signal) => {
      addSecurityAuthValidationSignal(facts, {
        signal: signal.signal,
        api: signal.api,
        file: relative,
        line: index + 1,
        excerpt: text.trim().slice(0, 180),
        topics: signal.topics || ["security"],
        action: securityAuthValidationSignalAction(signal.signal)
      });
    });
  });
}

function androidSecurityAuthValidationSourceSignals(text) {
  const line = String(text || "");
  const checks = [
    {
      signal: "authentication_callback_handling",
      api: "BiometricPrompt authentication callback handling",
      pattern: /\bonAuthentication(Succeeded|Error|Failed)\s*\(|\bAuthenticationResult\b|\bhandleBiometric(Success|Error|Failure|Cancel)\s*\(|\bERROR_(CANCELED|LOCKOUT|NEGATIVE_BUTTON|NO_BIOMETRICS)\b/i,
      topics: ["biometric", "authentication", "callback"]
    },
    {
      signal: "authenticator_capability_fallback",
      api: "authenticator capability fallback",
      pattern: /\bBIOMETRIC_(SUCCESS|ERROR_NO_HARDWARE|ERROR_HW_UNAVAILABLE|ERROR_NONE_ENROLLED|ERROR_SECURITY_UPDATE_REQUIRED|ERROR_UNSUPPORTED|STATUS_UNKNOWN)\b|\bhandleNoAuthenticator\s*\(|\bshowBiometricEnrollment\s*\(|\bcanAuthenticate\s*\([^)]*\)\s*[!=]=/i,
      topics: ["biometric", "capability_check", "fallback"]
    },
    {
      signal: "keystore_key_lifecycle",
      api: "Android Keystore key lifecycle",
      pattern: /\bcontainsAlias\s*\(|\bgetKey\s*\(|\bdeleteEntry\s*\(|\baliases\s*\(|\bKeyGenerator\.getInstance\s*\(|\bgenerator\.init\s*\(|\bgenerateKey\s*\(|\bKeyGenParameterSpec\.Builder\b/i,
      topics: ["keystore", "key_generation", "key_lifecycle"]
    },
    {
      signal: "key_invalidation_recovery",
      api: "key invalidation recovery",
      pattern: /\bKeyPermanentlyInvalidatedException\b|\bUserNotAuthenticatedException\b|\bInvalidKeyException\b|\bcatch\s*\(\s*(KeyPermanentlyInvalidatedException|UserNotAuthenticatedException|InvalidKeyException)\b|\bhandleKey(Invalidated|Expired|AuthRequired)\s*\(|\bregenerate(AuthBound)?Key\s*\(/,
      topics: ["keystore", "recovery", "authentication"]
    },
    {
      signal: "encrypted_storage_lifecycle",
      api: "encrypted storage lifecycle",
      pattern: /\bEncryptedSharedPreferences\.create\s*\(|\bMasterKey\.Builder\b|\.getString\s*\(\s*["'][^"']*(token|secret|key|credential|session)|\.putString\s*\(\s*["'][^"']*(token|secret|key|credential|session)|\.remove\s*\(\s*["'][^"']*(token|secret|key|credential|session)|\.clear\s*\(\s*\)|\bmigrateSecure(Storage|Token)\s*\(/i,
      topics: ["secure_storage", "token", "lifecycle"]
    },
    {
      signal: "crypto_test_vector_evidence",
      api: "crypto test vector evidence",
      pattern: /\b(doFinal|verify|sign|digest)\s*\(|\bMac\.getInstance\s*\([^)]*\).*doFinal|\baead\.(encrypt|decrypt)\s*\(|\btest(Vector|Cipher|Aead|Signature|Mac|Digest)\b|\bknownAnswer(Test|Vector)\b/i,
      topics: ["crypto", "algorithm", "testing"]
    },
    {
      signal: "secure_storage_error_recovery",
      api: "secure storage error recovery",
      pattern: /\bGeneralSecurityException\b|\bAEADBadTagException\b|\bBadPaddingException\b|\bKeyStoreException\b|\bUnrecoverableKeyException\b|\bcatch\s*\(\s*(GeneralSecurityException|AEADBadTagException|BadPaddingException|KeyStoreException|UnrecoverableKeyException)\b|\bhandle(Security|Crypto|SecureStorage)(Error|Failure|MigrationFailure)\s*\(/,
      topics: ["security", "error_recovery", "secure_storage"]
    },
    {
      signal: "security_matrix_test_evidence",
      api: "security target-device matrix",
      pattern: /\b(targetSecurityDeviceMatrix|biometricTestMatrix|keystoreTestVector|securityAuthMatrix|cryptoCompatibilityMatrix|recordSecurityAuthResult)\b/i,
      topics: ["security", "device_testing", "matrix"]
    }
  ];
  return checks
    .filter((check) => check.pattern.test(line))
    .map((check) => ({
      signal: check.signal,
      api: check.api,
      topics: check.topics
    }));
}

function addSecurityAuthValidationSignal(facts, item) {
  facts.securityAuthValidationSignals.push(item);
  addEvidence(facts, "android.security_auth_validation_signal", item.file, item.line, item.excerpt || item.api || item.signal, `检测到生物认证/Keystore/加密存储闭环信号 ${item.signal}`, {
    signal: item.signal,
    api: item.api,
    topics: item.topics || [],
    action: item.action || securityAuthValidationSignalAction(item.signal)
  });
}

function securityAuthValidationSignalAction(signal) {
  const actions = {
    authentication_callback_handling: "核对认证成功、失败、错误、取消、锁定和用户可见提示路径",
    authenticator_capability_fallback: "核对无硬件、未录入、硬件不可用、设备凭据回退和引导设置路径",
    keystore_key_lifecycle: "核对密钥别名、生成、读取、删除、用途、有效期和升级迁移路径",
    key_invalidation_recovery: "核对密钥永久失效、用户未认证、InvalidKey 和重新生成/重新注册路径",
    encrypted_storage_lifecycle: "核对 token/凭据的加密写入、读取、清理、迁移和退出登录删除路径",
    crypto_test_vector_evidence: "核对加密/签名/MAC/摘要算法测试向量、编码、Provider 和跨端兼容",
    secure_storage_error_recovery: "核对安全存储、Tink、Keystore 和 crypto 异常恢复及用户可见降级",
    security_matrix_test_evidence: "核对目标机型、生物特征状态、设备凭据、密钥失效、升级和清除路径矩阵记录"
  };
  return actions[signal] || "核对生物认证/Keystore/加密存储闭环和目标真机安全验收证据";
}

function analyzeSecurityAuthValidationIssues(facts) {
  const securitySignals = facts.androidSecuritySignals || [];
  if (securitySignals.length === 0) return [];
  const signals = facts.securityAuthValidationSignals || [];
  const presentSignals = unique(signals.map((item) => item.signal).filter(Boolean));
  const requiredSignals = [
    "authentication_callback_handling",
    "authenticator_capability_fallback",
    "keystore_key_lifecycle",
    "key_invalidation_recovery",
    "encrypted_storage_lifecycle",
    "crypto_test_vector_evidence",
    "secure_storage_error_recovery",
    "security_matrix_test_evidence"
  ];
  if (hasSecurityAuthClosureEvidence(presentSignals)) return [];
  const target = securityAuthValidationTarget(securitySignals);
  const issue = {
    type: "missing_security_auth_closure_evidence",
    requiredSignals,
    requiredPattern: "one authentication/capability signal plus one key/storage/crypto lifecycle signal plus one recovery/test/device-matrix signal",
    presentSignals,
    signals: signals.map(securityAuthValidationSignalSummary),
    triggeringSignals: securitySignals.map(securityAuthTriggerSummary),
    evidence: {
      file: target.file,
      line: target.line || 1,
      excerpt: target.excerpt || target.name || target.signal || "android biometric keystore encrypted storage"
    },
    action: "补充或指向认证成功/失败/取消回调、认证器能力降级、KeyStore alias 生成/读取/删除、密钥失效恢复、EncryptedSharedPreferences 读写/清理/迁移、crypto 测试向量、安全存储异常恢复和目标真机安全矩阵证据"
  };
  addEvidence(facts, "android.security_auth_validation_missing", issue.evidence.file, issue.evidence.line, issue.evidence.excerpt, "生物认证/Keystore/加密存储缺少本地闭环证据", {
    type: issue.type,
    requiredSignals: issue.requiredSignals,
    requiredPattern: issue.requiredPattern,
    presentSignals: issue.presentSignals,
    signals: issue.signals,
    triggeringSignals: issue.triggeringSignals,
    action: issue.action
  });
  return [issue];
}

function hasSecurityAuthClosureEvidence(presentSignals) {
  const set = new Set(presentSignals || []);
  const hasAuth = [
    "authentication_callback_handling",
    "authenticator_capability_fallback"
  ].some((signal) => set.has(signal));
  const hasLifecycle = [
    "keystore_key_lifecycle",
    "encrypted_storage_lifecycle",
    "crypto_test_vector_evidence"
  ].some((signal) => set.has(signal));
  const hasRecovery = [
    "key_invalidation_recovery",
    "secure_storage_error_recovery",
    "security_matrix_test_evidence"
  ].some((signal) => set.has(signal));
  return hasAuth && hasLifecycle && hasRecovery;
}

function securityAuthValidationTarget(securitySignals) {
  return (securitySignals || []).slice().sort((a, b) => {
    const rankA = securityAuthValidationPriority(a);
    const rankB = securityAuthValidationPriority(b);
    if (rankA !== rankB) return rankA - rankB;
    return (a.line || 0) - (b.line || 0);
  })[0] || {};
}

function securityAuthValidationPriority(item) {
  if (item?.signal === "biometric_prompt_auth") return 1;
  if (item?.signal === "biometric_manager_check") return 2;
  if (item?.signal === "user_auth_bound_key") return 3;
  if (item?.signal === "android_keystore_access") return 4;
  if (item?.signal === "encrypted_shared_preferences") return 5;
  if (item?.signal === "tink_crypto_runtime") return 6;
  if (item?.signal === "custom_crypto_primitive") return 7;
  if (item?.kind === "permission") return 8;
  if (item?.kind === "dependency") return 9;
  return 19;
}

function securityAuthValidationSignalSummary(item) {
  return {
    signal: item.signal || "",
    api: item.api || "",
    topics: item.topics || [],
    file: item.file || "",
    line: item.line || 1,
    excerpt: item.excerpt || "",
    action: item.action || securityAuthValidationSignalAction(item.signal)
  };
}

function securityAuthTriggerSummary(item) {
  return {
    kind: item.kind || "",
    signal: item.signal || "",
    api: item.api || "",
    name: item.name || "",
    topics: item.topics || [],
    migrationRisk: item.migrationRisk || "",
    file: item.file || "",
    line: item.line || 1,
    excerpt: item.excerpt || "",
    details: item.details || {}
  };
}

function addAndroidSecuritySignal(facts, signal) {
  const normalized = {
    kind: signal.kind || "security_signal",
    signal: signal.signal || "",
    api: signal.api || "",
    name: signal.name || signal.api || signal.signal,
    sourcePattern: signal.sourcePattern || signal.signal || "",
    topics: signal.topics || [],
    file: signal.file,
    line: signal.line || 1,
    excerpt: signal.excerpt || signal.api || signal.name || signal.signal,
    migrationRisk: signal.migrationRisk || androidSecurityMigrationRisk(signal),
    migrationAction: signal.migrationAction || androidSecurityMigrationAction(signal),
    details: signal.details || {}
  };
  facts.androidSecuritySignals.push(normalized);
  if ((normalized.topics || []).includes("biometric")) facts.capabilities.push("生物认证");
  if ((normalized.topics || []).some((topic) => ["keystore", "secure_storage", "crypto", "secret_storage"].includes(topic))) {
    facts.capabilities.push("安全存储/加密");
  }
  addEvidence(facts, "android.security.signal", normalized.file, normalized.line, normalized.excerpt, `检测到 Android 生物认证/Keystore/加密存储信号 ${normalized.api || normalized.name}`, {
    kind: normalized.kind,
    signal: normalized.signal,
    api: normalized.api,
    name: normalized.name,
    sourcePattern: normalized.sourcePattern,
    topics: normalized.topics,
    migrationRisk: normalized.migrationRisk,
    migrationAction: normalized.migrationAction,
    ...(normalized.details || {})
  });
}

function isAndroidSecurityPermission(permission) {
  return /USE_BIOMETRIC|USE_FINGERPRINT/i.test(permission || "");
}

function androidSecurityPermissionSignal(permission) {
  if (/USE_BIOMETRIC/i.test(permission || "")) return "biometric_permission";
  if (/USE_FINGERPRINT/i.test(permission || "")) return "legacy_fingerprint_permission";
  return "security_permission";
}

function androidSecurityPermissionTopics(permission) {
  const topics = ["security", "authentication"];
  if (/USE_BIOMETRIC/i.test(permission || "")) topics.push("biometric", "user_presence");
  if (/USE_FINGERPRINT/i.test(permission || "")) topics.push("biometric", "fingerprint", "legacy");
  return topics;
}

function androidSecurityDependencySignal(dep, risk) {
  const name = String(dep || "");
  if (/androidx\.biometric:biometric|androidx\.biometric|biometric/i.test(name)) {
    return { signal: "androidx_biometric_dependency", api: "AndroidX Biometric", topics: ["biometric", "authentication", "third_party_sdk"] };
  }
  if (/androidx\.security:security-crypto|security-crypto|encryptedsharedpreferences/i.test(name)) {
    return { signal: "androidx_security_crypto_dependency", api: "AndroidX Security Crypto", topics: ["secure_storage", "keystore", "third_party_sdk"] };
  }
  if (/com\.google\.crypto\.tink:tink-android|tink-android|google.*tink/i.test(name)) {
    return { signal: "tink_android_dependency", api: "Tink Android", topics: ["crypto", "keyset", "third_party_sdk"] };
  }
  if (risk?.kind === "security_auth") {
    return { signal: "security_auth_dependency", api: "security/auth dependency", topics: risk.topics || ["security", "authentication"] };
  }
  return null;
}

function androidSecurityMigrationRisk(signal) {
  const kind = signal.signal || signal.sourcePattern || "";
  if (kind === "biometric_permission") return "biometric_permission";
  if (kind === "legacy_fingerprint_permission" || kind === "legacy_fingerprint_auth") return "legacy_fingerprint_api";
  if (kind === "biometric_prompt_auth" || kind === "androidx_biometric_dependency") return "biometric_prompt_auth";
  if (kind === "biometric_manager_check") return "biometric_capability_fallback";
  if (kind === "android_keystore_access") return "android_keystore_access";
  if (kind === "keystore_key_generation") return "keystore_key_generation";
  if (kind === "user_auth_bound_key") return "user_auth_bound_key";
  if (kind === "encrypted_shared_preferences" || kind === "androidx_security_crypto_dependency") return "encrypted_local_storage";
  if (kind === "custom_crypto_primitive") return "custom_crypto_compatibility";
  if (kind === "tink_crypto_runtime" || kind === "tink_android_dependency") return "tink_keyset_crypto";
  if (kind === "security_auth_dependency") return "security_auth_dependency";
  return "security_auth_storage";
}

function androidSecurityMigrationAction(signal) {
  const risk = androidSecurityMigrationRisk(signal);
  if (risk === "biometric_permission") return "梳理生物认证触发场景、设备凭据回退、拒绝/锁定/无生物特征路径，迁移到鸿蒙侧用户认证能力并补真机验收。";
  if (risk === "legacy_fingerprint_api") return "替换 FingerprintManager/USE_FINGERPRINT 旧接口，确认鸿蒙侧认证能力、设备凭据回退和老设备降级策略。";
  if (risk === "biometric_prompt_auth") return "拆解 BiometricPrompt、PromptInfo、CryptoObject、取消/失败回调和设备凭据回退，映射到鸿蒙侧用户认证流程。";
  if (risk === "biometric_capability_fallback") return "确认 canAuthenticate 能力判断、BIOMETRIC_STRONG/WEAK/DEVICE_CREDENTIAL 分支和无可用认证器降级。";
  if (risk === "android_keystore_access") return "盘点 AndroidKeyStore 别名、密钥用途、导入/生成方式和硬件保护假设，迁移到鸿蒙侧 HUKS/密钥管理后做兼容验证。";
  if (risk === "keystore_key_generation") return "确认 KeyGenParameterSpec、KeyProperties、算法、BlockMode、Padding、有效期和用途标记，避免直接照搬到鸿蒙密钥参数。";
  if (risk === "user_auth_bound_key") return "梳理 setUserAuthenticationRequired、认证有效期、生物特征变更失效和设备锁变化，补密钥失效与重新注册路径。";
  if (risk === "encrypted_local_storage") return "盘点 EncryptedSharedPreferences/MasterKey 中保存的 token、账号或业务密钥，迁移到鸿蒙侧安全存储并验证升级、备份和清除路径。";
  if (risk === "custom_crypto_compatibility") return "核对 Cipher/Signature/Mac/MessageDigest 算法、Provider、编码和跨端兼容，补测试向量和密钥轮换方案。";
  if (risk === "tink_keyset_crypto") return "确认 Tink keyset、AEAD/签名 primitive、Android Keystore 包裹密钥和迁移后 keyset 解封装路径。";
  if (risk === "security_auth_dependency") return "评估安全认证/加密依赖在鸿蒙目标环境的可用版本或替代方案，并补密钥、认证、存储和异常路径验收。";
  return "建立 Android 生物认证、Keystore 和加密存储迁移清单，覆盖权限、认证回调、密钥生成/失效、安全存储、算法兼容和真机验证。";
}

function androidDeepLinkMigrationRisk(data, autoVerify, browsable) {
  const scheme = String(data?.scheme || "").toLowerCase();
  if ((scheme === "https" || scheme === "http") && autoVerify) return "verified_app_link";
  if (scheme === "https" || scheme === "http") return "web_deep_link";
  if (scheme) return "custom_scheme_link";
  if (browsable) return "browsable_view_intent";
  return "intent_data_link";
}

function isAndroidShareAction(action) {
  return action === "android.intent.action.SEND" || action === "android.intent.action.SEND_MULTIPLE";
}

function extractMimeTypeFromLine(line) {
  const text = String(line || "");
  const match = text.match(/setType\s*\(\s*["']([^"']+)["']\s*\)|type\s*=\s*["']([^"']+)["']/i);
  return match ? (match[1] || match[2] || "") : "";
}

function androidShareIntentRisk(item) {
  if (item.kind === "manifest_share_target") return "inbound_share_target";
  if (item.usesFileProvider || item.grantsReadPermission || /stream|file|image|video|pdf|octet/i.test(item.mimeType || "")) return "file_uri_share";
  if (item.action === "android.intent.action.SEND_MULTIPLE") return "multiple_item_share";
  if (item.sourcePattern === "sharesheet_chooser") return "sharesheet_flow";
  if (item.sourcePattern === "uri_read_grant") return "uri_permission_grant";
  return "outbound_share";
}

function androidShareIntentAction(risk) {
  if (risk === "file_uri_share") return "梳理 FileProvider/EXTRA_STREAM、URI 授权、文件 MIME 类型和接收端兼容，迁移到鸿蒙侧分享、沙箱文件和权限授予方案。";
  if (risk === "multiple_item_share") return "确认多附件分享的数据量、MIME 类型、取消/失败路径和鸿蒙侧多文件分享替代方案。";
  if (risk === "inbound_share_target") return "确认该组件是否作为系统分享接收入口，映射鸿蒙侧分享接收、Ability 参数和 MIME 类型处理。";
  if (risk === "sharesheet_flow") return "确认 Sharesheet/chooser 的目标应用、回退路径、取消行为和鸿蒙侧分享面板替代方案。";
  if (risk === "uri_permission_grant") return "确认 URI 临时授权、读权限释放、接收端失败和鸿蒙侧文件共享权限边界。";
  return "确认文本/链接分享内容、目标应用、失败回退和鸿蒙侧分享能力替代方案。";
}

function androidDeepLinkMigrationAction(data, autoVerify, browsable) {
  const scheme = String(data?.scheme || "").toLowerCase();
  if ((scheme === "https" || scheme === "http") && autoVerify) {
    return "迁移 App Links 域名、路径和验证资产，补齐鸿蒙侧外部唤起、域名校验和回退测试。";
  }
  if (scheme === "https" || scheme === "http") {
    return "梳理 Web URL 到鸿蒙页面/Ability 路由的映射，验证营销链接、分享链接、登录回跳和浏览器回退路径。";
  }
  if (scheme) {
    return "梳理自定义 scheme 的调用方、参数、冲突和安全校验，迁移到鸿蒙侧链接/路由方案并补回跳测试。";
  }
  if (browsable) return "确认 BROWSABLE VIEW intent 的外部入口来源、参数和鸿蒙侧路由替代方案。";
  return "确认 intent data 入口职责、外部调用方和鸿蒙侧链接替代方案。";
}

function isAndroidNotificationPermission(permission) {
  return /POST_NOTIFICATIONS|ACCESS_NOTIFICATION_POLICY|BIND_NOTIFICATION_LISTENER_SERVICE|C2D_MESSAGE|PUSH|NOTIFICATION/i.test(permission || "");
}

function androidNotificationPermissionSignal(permission) {
  if (/POST_NOTIFICATIONS/i.test(permission || "")) return "post_notifications_permission";
  if (/C2D_MESSAGE|PUSH/i.test(permission || "")) return "push_permission";
  return "notification_permission";
}

function androidNotificationComponentSignal(component) {
  if (!component || !["service", "receiver"].includes(component.type)) return "";
  const signalText = [
    component.name,
    ...(component.intentActions || []),
    ...(component.intentCategories || [])
  ].join(" ");
  if (/firebase|fcm|gcm|jpush|push|notification|messaging|message/i.test(signalText)) {
    return `${component.type}_notification_push`;
  }
  return "";
}

function addAndroidNotificationSignal(facts, signal) {
  const normalized = {
    kind: signal.kind,
    signal: signal.signal,
    name: signal.name,
    sourceLanguage: signal.sourceLanguage || signal.details?.sourceLanguage || "android",
    file: signal.file,
    line: signal.line || 1,
    excerpt: signal.excerpt || signal.name || signal.signal,
    migrationRisk: androidNotificationMigrationRisk(signal),
    migrationAction: androidNotificationMigrationAction(signal),
    details: signal.details || {}
  };
  facts.androidNotificationSignals.push(normalized);
  facts.capabilities.push("推送");
  const evidenceKind = normalized.sourceLanguage === "arkts" ? "arkts.notification_push.signal" : "android.notification_push.signal";
  const message = normalized.sourceLanguage === "arkts"
    ? `检测到 ArkTS 通知/推送信号 ${normalized.name}`
    : `检测到 Android 通知/推送信号 ${normalized.name}`;
  addEvidence(facts, evidenceKind, normalized.file, normalized.line, normalized.excerpt, message, {
    kind: normalized.kind,
    signal: normalized.signal,
    name: normalized.name,
    sourceLanguage: normalized.sourceLanguage,
    migrationRisk: normalized.migrationRisk,
    migrationAction: normalized.migrationAction,
    ...(normalized.details || {})
  });
}

function androidNotificationMigrationRisk(signal) {
  if (signal.kind === "arkts_api" || signal.sourceLanguage === "arkts") return "arkts_notification_api";
  if (signal.kind === "permission") return "notification_permission";
  if (signal.kind === "dependency") return "push_sdk";
  if (signal.kind === "component" && signal.details?.componentType === "service") return "push_service";
  if (signal.kind === "component" && signal.details?.componentType === "receiver") return "push_callback";
  return "notification_push";
}

function androidNotificationMigrationAction(signal) {
  if (signal.kind === "arkts_api" || signal.sourceLanguage === "arkts") return "复核 ArkTS 通知授权、发布、点击跳转、关闭通知降级和目标真机通知矩阵证据；不把 requestEnableNotification 误当成 module.json5 权限声明。";
  if (signal.kind === "permission") return "映射通知授权与用户开关，确认鸿蒙侧权限说明、关闭通知后的降级提示和上架材料。";
  if (signal.kind === "dependency") return "评估推送 SDK 在鸿蒙侧的可用版本或替代方案，验证离线消息、到达率、点击跳转和第三方 SDK 披露。";
  if (signal.details?.componentType === "service") return "拆解推送消息接收、前后台生命周期、重试和幂等逻辑，映射到鸿蒙侧通知/推送或后台任务方案。";
  if (signal.details?.componentType === "receiver") return "拆解通知点击、消息到达或厂商回调，改造为鸿蒙侧事件、通知点击跳转或业务回调。";
  return "建立通知/推送迁移清单，覆盖授权、到达、展示、点击跳转、关闭通知和异常重试。";
}

function isAndroidProviderBoundary(component) {
  if (!component || component.type !== "provider") return false;
  return Boolean(
    component.authorities ||
    component.exported === "true" ||
    component.readPermission ||
    component.writePermission ||
    component.grantUriPermissions ||
    Number(component.grantUriPermissionCount) > 0 ||
    Number(component.pathPermissionCount) > 0
  );
}

function addAndroidProviderBoundary(facts, component) {
  const boundary = {
    name: component.name,
    authorities: component.authorities || "",
    exported: component.exported || "",
    readPermission: component.readPermission || "",
    writePermission: component.writePermission || "",
    grantUriPermissions: component.grantUriPermissions || "",
    grantUriPermissionCount: component.grantUriPermissionCount || 0,
    pathPermissionCount: component.pathPermissionCount || 0,
    file: component.file,
    line: component.line || 1,
    excerpt: component.name,
    migrationRisk: androidProviderMigrationRisk(component),
    migrationAction: androidProviderMigrationAction(component)
  };
  facts.androidProviderBoundaries.push(boundary);
  addEvidence(facts, "android.provider.boundary", boundary.file, boundary.line, boundary.excerpt, `检测到 Android Provider 数据边界 ${boundary.name}`, {
    name: boundary.name,
    authorities: boundary.authorities,
    exported: boundary.exported,
    readPermission: boundary.readPermission,
    writePermission: boundary.writePermission,
    grantUriPermissions: boundary.grantUriPermissions,
    grantUriPermissionCount: boundary.grantUriPermissionCount,
    pathPermissionCount: boundary.pathPermissionCount,
    migrationRisk: boundary.migrationRisk,
    migrationAction: boundary.migrationAction
  });
}

function androidProviderMigrationRisk(component) {
  if (component.exported === "true") return "external_data_provider";
  if (component.grantUriPermissions === "true" || Number(component.grantUriPermissionCount) > 0) return "uri_grant_boundary";
  if (component.readPermission || component.writePermission) return "permission_guarded_provider";
  if (Number(component.pathPermissionCount) > 0) return "path_scoped_provider";
  if (component.authorities) return "authority_data_boundary";
  return "content_provider";
}

function androidProviderMigrationAction(component) {
  if (component.exported === "true") return "确认跨应用数据访问方、读写权限和最小暴露面，映射到鸿蒙侧可控共享或业务 API。";
  if (component.grantUriPermissions === "true" || Number(component.grantUriPermissionCount) > 0) return "梳理 URI 临时授权、文件分享和撤销路径，映射到鸿蒙侧文件/数据共享方案并补真机用例。";
  if (component.readPermission || component.writePermission) return "核对读写权限边界、调用方和隐私材料，确认鸿蒙侧权限或业务鉴权替代方案。";
  if (Number(component.pathPermissionCount) > 0) return "拆解 path-permission 范围，确认每个路径的数据类型、读写范围和鸿蒙侧存储/共享替代方案。";
  return "梳理 Provider authorities、数据表/文件范围、调用方和鸿蒙侧存储/共享替代方案。";
}

function isAndroidStoragePermission(permission) {
  return /READ_EXTERNAL_STORAGE|WRITE_EXTERNAL_STORAGE|MANAGE_EXTERNAL_STORAGE|READ_MEDIA|ACCESS_MEDIA_LOCATION|READ_IMAGEVIDEO|WRITE_IMAGEVIDEO/i.test(permission || "");
}

function androidStoragePermissionSignal(permission) {
  if (/MANAGE_EXTERNAL_STORAGE/i.test(permission || "")) return "manage_external_storage_permission";
  if (/READ_MEDIA|READ_IMAGEVIDEO|WRITE_IMAGEVIDEO|ACCESS_MEDIA_LOCATION/i.test(permission || "")) return "media_storage_permission";
  return "external_storage_permission";
}

function androidStoragePermissionTopics(permission) {
  const topics = ["file"];
  if (/READ_MEDIA|MEDIA|IMAGE|VIDEO|PHOTO|ACCESS_MEDIA_LOCATION/i.test(permission || "")) topics.push("media");
  if (/MANAGE_EXTERNAL_STORAGE|WRITE_EXTERNAL_STORAGE/i.test(permission || "")) topics.push("storage");
  return topics;
}

function isAndroidStorageProvider(component) {
  if (!component || component.type !== "provider") return false;
  return component.grantUriPermissions === "true" ||
    Number(component.grantUriPermissionCount) > 0 ||
    /file|media|image|photo|storage|share|document|download|export/i.test(`${component.name || ""} ${component.authorities || ""}`);
}

function addAndroidStorageSignal(facts, signal) {
  const sourceLanguage = signal.sourceLanguage || "android";
  const normalized = {
    kind: signal.kind,
    signal: signal.signal,
    name: signal.name,
    sourceLanguage,
    file: signal.file,
    line: signal.line || 1,
    excerpt: signal.excerpt || signal.name || signal.signal,
    topics: signal.topics || [],
    migrationRisk: signal.migrationRisk || androidStorageMigrationRisk(signal),
    migrationAction: signal.migrationAction || androidStorageMigrationAction(signal),
    details: signal.details || {}
  };
  facts.androidStorageSignals.push(normalized);
  facts.capabilities.push("文件访问");
  if ((normalized.topics || []).includes("media")) facts.capabilities.push("相册/相机");
  const evidenceKind = sourceLanguage === "arkts" ? "arkts.storage_file.signal" : "android.storage_file.signal";
  const label = sourceLanguage === "arkts" ? "ArkTS 文件/媒体访问" : "Android 存储/文件";
  addEvidence(facts, evidenceKind, normalized.file, normalized.line, normalized.excerpt, `检测到 ${label} 信号 ${normalized.name}`, {
    kind: normalized.kind,
    signal: normalized.signal,
    name: normalized.name,
    sourceLanguage,
    topics: normalized.topics,
    migrationRisk: normalized.migrationRisk,
    migrationAction: normalized.migrationAction,
    ...(normalized.details || {})
  });
}

function androidStorageMigrationRisk(signal) {
  if (signal.sourceLanguage === "arkts") return "arkts_file_media_api";
  if (signal.kind === "permission" && signal.signal === "manage_external_storage_permission") return "broad_storage_permission";
  if (signal.kind === "permission" && signal.signal === "media_storage_permission") return "media_storage_permission";
  if (signal.kind === "permission") return "external_storage_permission";
  if (signal.kind === "provider") return "provider_uri_file_share";
  if (signal.kind === "dependency") return "file_media_dependency";
  return "storage_file_access";
}

function androidStorageMigrationAction(signal) {
  if (signal.sourceLanguage === "arkts") return "建立 ArkTS 文件/媒体访问复核清单，覆盖沙箱文件读写、Picker/媒体库选择、导入导出、上传下载、权限拒绝、取消和异常恢复。";
  if (signal.kind === "permission" && signal.signal === "manage_external_storage_permission") return "拆解全量外部存储访问范围，尽量收敛为鸿蒙侧沙箱、用户选择器、相册或业务导入导出流程。";
  if (signal.kind === "permission" && signal.signal === "media_storage_permission") return "映射媒体读取/写入到鸿蒙相册、媒体库或用户选择流程，并补授权、拒绝、取消和隐私材料。";
  if (signal.kind === "permission") return "确认外部存储读写用途、数据类型和用户触发路径，映射到鸿蒙侧文件沙箱、Picker、导入导出或共享方案。";
  if (signal.kind === "provider") return "梳理 Provider URI 分享的数据范围、授权和撤销路径，映射到鸿蒙侧文件/数据共享方案并补真机用例。";
  if (signal.kind === "dependency") return "评估文件/媒体依赖在鸿蒙侧的可用版本或替代方案，验证选择、导入、上传、下载、保存和异常路径。";
  return "建立存储/文件迁移清单，覆盖权限、数据范围、导入导出、共享、取消和异常恢复。";
}

function scanAndroidStorageFileValidationUsage(facts, relative, lines) {
  const normalized = normalizeRelative(relative).toLowerCase();
  const ext = path.extname(normalized);
  const isAndroidSource = [".java", ".kt", ".kts"].includes(ext);
  const isArktsSource = isArktsSourceFile(normalized, lines);
  if (!isAndroidSource && !isArktsSource) return;
  const sourceLanguage = isArktsSource ? "arkts" : "android";
  lines.forEach((line, index) => {
    const text = String(line || "");
    const signals = androidStorageFileValidationSourceSignals(text, sourceLanguage);
    signals.forEach((signal) => {
      addStorageFileValidationSignal(facts, {
        signal: signal.signal,
        api: signal.api,
        sourceLanguage,
        file: relative,
        line: index + 1,
        excerpt: text.trim().slice(0, 180),
        topics: signal.topics || ["file"],
        action: storageFileValidationSignalAction(signal.signal)
      });
    });
  });
}

function androidStorageFileValidationSourceSignals(text, sourceLanguage = "android") {
  const line = String(text || "");
  const checks = [
    {
      signal: "content_uri_stream_handling",
      api: "ContentResolver URI stream handling",
      pattern: /\bgetContentResolver\s*\(\s*\)\.(openInputStream|openOutputStream|openFileDescriptor)\s*\(|\bcontentResolver\.(openInputStream|openOutputStream|openFileDescriptor)\s*\(|\bDocumentFile\.(fromSingleUri|fromTreeUri)\s*\(|\bphotoAccessHelper\.getPhotoAccessHelper\s*\(|\bgetPhotoAccessHelper\s*\(|\bPhotoViewPicker\b|\bImagePicker\b|\bDocumentViewPicker\b|\bselect\s*\(\s*\{?\s*(?:MIMEType|mediaType|photoSelectOptions)/i,
      topics: ["file", "content_uri", "import_export"]
    },
    {
      signal: "app_private_storage_destination",
      api: "app private storage destination",
      pattern: /\bgetExternalFilesDir\s*\(|\bgetFilesDir\s*\(|\bgetCacheDir\s*\(|\bcontext\.(filesDir|cacheDir)\b|\bFile\s*\(\s*context\.(filesDir|cacheDir)\b|\bfs\.(open|openSync|readText|writeText|copyFile|mkdir|close|closeSync|unlink|access)\b|\bgetContext\s*\([^)]*\)\.(filesDir|cacheDir)\b/i,
      topics: ["file", "sandbox", "storage"]
    },
    {
      signal: "media_store_write_lifecycle",
      api: "MediaStore scoped write lifecycle",
      pattern: /\bMediaStore\.MediaColumns\.(RELATIVE_PATH|IS_PENDING|DISPLAY_NAME|MIME_TYPE)\b|\bContentValues\b|\bcontentResolver\.insert\s*\(|\bgetContentResolver\s*\(\s*\)\.insert\s*\(/i,
      topics: ["file", "media", "scoped_storage"]
    },
    {
      signal: "uri_permission_lifecycle",
      api: "URI permission lifecycle",
      pattern: /\btakePersistableUriPermission\s*\(|\breleasePersistableUriPermission\s*\(|\brevokeUriPermission\s*\(|\bIntent\.FLAG_GRANT_PERSISTABLE_URI_PERMISSION\b|\bIntent\.FLAG_GRANT_PREFIX_URI_PERMISSION\b|\brelease(?:File|Media|Photo|Picker)Access\w*\b|\bclear(?:File|Media|Photo|Picker)Grant\w*\b/i,
      topics: ["file", "permission", "uri_grant"]
    },
    {
      signal: "provider_uri_grant_handling",
      api: "Provider URI grant handling",
      pattern: /\bFileProvider\.getUriForFile\s*\(|\bIntent\.FLAG_GRANT_READ_URI_PERMISSION\b|\bIntent\.FLAG_GRANT_WRITE_URI_PERMISSION\b|\bgrantUriPermission\s*\(|\bClipData\.newUri\s*\(/i,
      topics: ["file", "provider", "uri_grant"]
    },
    {
      signal: "mime_size_validation",
      api: "MIME and file size validation",
      pattern: /\bOpenableColumns\.(SIZE|DISPLAY_NAME)\b|\bMimeTypeMap\b|\bgetType\s*\(\s*uri\s*\)|\bgetType\s*\(\s*selectedUri\s*\)|\bvalidate(?:Arkts|Harmony)?(?:File|Media|Photo)?(?:Size|Mime|Type)\w*\b|\ballowed(?:Mime|Media|File|Photo)Types?\b|\bfs\.stat(?:Sync)?\s*\(|\bstat\.size\b|\bfile(?:Size|Type|Name)\b/i,
      topics: ["file", "validation", "privacy"]
    },
    {
      signal: "import_export_error_recovery",
      api: "file import/export error recovery",
      pattern: /\bhandle(?:Arkts|Harmony)?(?:File|Media|Photo|Picker)?(?:Import|Export|Save|Copy|Select)?Error\w*\b|\bshow(?:File|Media|Photo|Picker)?(?:Import|Export|Save|Copy|Select)?Error\w*\b|\bfallback(?:File|Media|Photo|Picker)?(?:Import|Export|Save|Copy|Select)\w*\b|\bon(?:File|Media|Photo|Picker)(?:Cancel|Error|Fail)\w*\b/i,
      topics: ["file", "error_recovery", "testing"]
    },
    {
      signal: "download_save_closure",
      api: "download/save closure",
      pattern: /\bDownloadManager\.Request\b|\bdownloadManager\.enqueue\s*\(|\bsetDestinationInExternalFilesDir\s*\(|\bopenFileOutput\s*\(|\bFileOutputStream\b|\bsave(?:Arkts|Harmony)?(?:File|Media|Photo|Download)\w*\b|\bwrite(?:File|DownloadedFile)\w*\b/i,
      topics: ["file", "download", "save"]
    }
  ];
  return checks
    .filter((check) => check.pattern.test(line))
    .map((check) => ({
      signal: check.signal,
      api: check.api,
      topics: sourceLanguage === "arkts" ? unique([...(check.topics || []), "arkts"]) : check.topics
    }));
}

function addStorageFileValidationSignal(facts, item) {
  facts.storageFileValidationSignals.push(item);
  const sourceLanguage = item.sourceLanguage || "android";
  const evidenceKind = sourceLanguage === "arkts" ? "arkts.storage_file_validation_signal" : "android.storage_file_validation_signal";
  addEvidence(facts, evidenceKind, item.file, item.line, item.excerpt || item.api || item.signal, `检测到存储/文件闭环信号 ${item.signal}`, {
    signal: item.signal,
    api: item.api,
    sourceLanguage,
    topics: item.topics || [],
    action: item.action || storageFileValidationSignalAction(item.signal)
  });
}

function storageFileValidationSignalAction(signal) {
  const actions = {
    content_uri_stream_handling: "核对 Content URI 输入/输出流、关闭资源、取消选择和大文件处理",
    app_private_storage_destination: "核对应用私有目录、缓存目录、导入导出目录和清理策略",
    media_store_write_lifecycle: "核对 MediaStore scoped 写入、IS_PENDING、RELATIVE_PATH、MIME 和失败回滚",
    uri_permission_lifecycle: "核对 URI 持久化授权、释放、撤销和重启后恢复路径",
    provider_uri_grant_handling: "核对 FileProvider URI 授权范围、ClipData、多附件和接收端失败撤销",
    mime_size_validation: "核对 MIME、扩展名、文件大小、文件名和隐私数据类型校验",
    import_export_error_recovery: "核对导入导出异常、权限拒绝、取消、空间不足和用户可见错误提示",
    download_save_closure: "核对下载保存目录、文件名、通知、失败重试和用户可见结果"
  };
  return actions[signal] || "核对存储/文件闭环和目标真机验收证据";
}

function analyzeStorageFileValidationIssues(facts) {
  const storageSignals = facts.androidStorageSignals || [];
  if (storageSignals.length === 0) return [];
  const signals = facts.storageFileValidationSignals || [];
  const requiredSignals = [
    "content_uri_stream_handling",
    "app_private_storage_destination",
    "media_store_write_lifecycle",
    "uri_permission_lifecycle",
    "provider_uri_grant_handling",
    "mime_size_validation",
    "import_export_error_recovery",
    "download_save_closure"
  ];
  const sourceLanguages = unique(storageSignals.map((item) => item.sourceLanguage === "arkts" ? "arkts" : "android"));
  return sourceLanguages.flatMap((sourceLanguage) => {
    const sourceSignals = storageSignals.filter((item) => (item.sourceLanguage === "arkts" ? "arkts" : "android") === sourceLanguage);
    const sourceValidationSignals = signals.filter((item) => (item.sourceLanguage === "arkts" ? "arkts" : "android") === sourceLanguage);
    const presentSignals = unique(sourceValidationSignals.map((item) => item.signal).filter(Boolean));
    if (hasStorageFileClosureEvidence(presentSignals)) return [];
    const target = storageFileValidationTarget(sourceSignals);
    const isArkts = sourceLanguage === "arkts";
    const issue = {
      type: "missing_storage_file_closure_evidence",
      sourceLanguage,
      arktsApiUsage: target.details?.arktsApiUsage || null,
      requiredSignals,
      requiredPattern: "one core read/write signal plus one governance signal",
      presentSignals,
      signals: sourceValidationSignals.map(storageFileValidationSignalSummary),
      triggeringSignals: sourceSignals.map(storageFileTriggerSummary),
      evidence: {
        file: target.file,
        line: target.line || 1,
        excerpt: target.excerpt || target.name || target.signal || (isArkts ? "ArkTS file/media API" : "android storage/file")
      },
      action: isArkts
        ? "补充或指向 ArkTS 文件/媒体访问闭环证据：沙箱读写、Picker/媒体库选择结果处理、MIME/大小校验、取消/权限拒绝/空间不足/失败恢复和目标真机验收"
        : "补充或指向 Content URI 输入/输出流、应用私有目录或 MediaStore scoped 写入，以及 URI 授权生命周期、Provider 授权处理、MIME/大小校验或导入导出错误恢复证据，并跑通导入、导出、分享、上传下载、取消和异常路径目标真机验收"
    };
    const evidenceKind = isArkts ? "arkts.storage_file_validation_missing" : "android.storage_file_validation_missing";
    addEvidence(facts, evidenceKind, issue.evidence.file, issue.evidence.line, issue.evidence.excerpt, "存储/文件缺少本地读写闭环证据", {
      type: issue.type,
      sourceLanguage: issue.sourceLanguage,
      arktsApiUsage: issue.arktsApiUsage,
      requiredSignals: issue.requiredSignals,
      requiredPattern: issue.requiredPattern,
      presentSignals: issue.presentSignals,
      signals: issue.signals,
      triggeringSignals: issue.triggeringSignals,
      action: issue.action
    });
    return [issue];
  });
}

function hasStorageFileClosureEvidence(presentSignals) {
  const set = new Set(presentSignals || []);
  const hasCore = [
    "content_uri_stream_handling",
    "app_private_storage_destination",
    "media_store_write_lifecycle",
    "download_save_closure"
  ].some((signal) => set.has(signal));
  const hasGovernance = [
    "uri_permission_lifecycle",
    "provider_uri_grant_handling",
    "mime_size_validation",
    "import_export_error_recovery"
  ].some((signal) => set.has(signal));
  return hasCore && hasGovernance;
}

function storageFileValidationTarget(storageSignals) {
  return (storageSignals || []).slice().sort((a, b) => {
    const rankA = storageFileValidationPriority(a);
    const rankB = storageFileValidationPriority(b);
    if (rankA !== rankB) return rankA - rankB;
    return (a.line || 0) - (b.line || 0);
  })[0] || {};
}

function storageFileValidationPriority(item) {
  if (item?.sourceLanguage === "arkts" && item?.kind === "arkts_api" && item?.details?.arktsApiUsage?.apiKind === "call") {
    const usage = item.details.arktsApiUsage || {};
    const symbol = usage.symbol || item.name || "";
    if (usage.category === "file" && /\bfs\.(?:openSync|open|writeText|readText|copyFile|statSync|stat)\b/i.test(symbol)) return 1;
    if (usage.category === "file") return 2;
    if (/\b(?:PhotoViewPicker|ImagePicker|DocumentViewPicker)\b/i.test(symbol)) return 3;
    if (usage.category === "media") return 4;
    return 5;
  }
  if (item?.sourceLanguage === "arkts" && item?.kind === "arkts_api") return 2;
  if (item?.kind === "provider") return 1;
  if (item?.signal === "manage_external_storage_permission") return 2;
  if (item?.signal === "external_storage_permission") return 3;
  if (item?.signal === "media_storage_permission") return 4;
  if (item?.kind === "dependency") return 5;
  return 9;
}

function storageFileValidationSignalSummary(item) {
  return {
    signal: item.signal || "",
    api: item.api || "",
    sourceLanguage: item.sourceLanguage || "",
    topics: item.topics || [],
    file: item.file || "",
    line: item.line || 1,
    excerpt: item.excerpt || "",
    action: item.action || storageFileValidationSignalAction(item.signal)
  };
}

function storageFileTriggerSummary(item) {
  return {
    kind: item.kind || "",
    signal: item.signal || "",
    name: item.name || "",
    sourceLanguage: item.sourceLanguage || "",
    arktsApiUsage: item.details?.arktsApiUsage || null,
    topics: item.topics || [],
    migrationRisk: item.migrationRisk || "",
    file: item.file || "",
    line: item.line || 1,
    excerpt: item.excerpt || "",
    details: item.details || {}
  };
}

function permissionSensitivity(permission) {
  if (/LOCATION|CAMERA|MICROPHONE|RECORD_AUDIO|READ_IMAGEVIDEO|WRITE_IMAGEVIDEO|READ_MEDIA|MEDIA|READ_EXTERNAL_STORAGE|WRITE_EXTERNAL_STORAGE|CONTACTS|CALENDAR|HEALTH|SENSORS|PHONE_STATE|CALL_PHONE|READ_SMS|SEND_SMS|DISTRIBUTED_DATASYNC/i.test(permission)) {
    return "sensitive";
  }
  if (/MANAGE|SYSTEM|INSTALL|SECURITY|BACKGROUND|APPROXIMATELY_LOCATION|QUERY_ALL_PACKAGES|SYSTEM_ALERT_WINDOW|PACKAGE_USAGE_STATS|REQUEST_INSTALL_PACKAGES/i.test(permission)) {
    return "restricted";
  }
  return "normal";
}

function dependencyRiskKind(dep) {
  if (/iap|purchase|subscription|billingclient|billing-ktx|com\.android\.billingclient:billing/i.test(dep)) return "iap";
  if (isAccountAuthCapabilityText(dep, { allowGenericAccount: true, allowGenericAuth: true })) return "account_auth";
  if (/pay|payment|alipay|wechat|cashier/i.test(dep)) return "payment";
  if (/push|notification|messaging|jpush/i.test(dep)) return "push";
  if (/androidx\.work|work-runtime|workmanager|jobscheduler|jobdispatcher|gcmnetworkmanager|gcm-network-manager/i.test(dep)) return "background_task";
  if (/webview/i.test(dep)) return "webview";
  if (/play-services-maps|com\.google\.android\.libraries\.maps|maps-sdk|com\.huawei\.hms:maps|3dmap|mapview|google.*maps|huawei.*map|amap.*map/i.test(dep)) return "map";
  if (/location|geolocator|amap/i.test(dep)) return "location";
  if (/bluetooth|\bble\b|nfc|barcode|zxing|mlkit.*barcode/i.test(dep)) return "device_capability";
  if (/androidx\.biometric|biometric|security-crypto|encryptedsharedpreferences|tink-android|androidkeystore|keystore/i.test(dep)) return "security_auth";
  if (/file|picker|filesystem|upload|download|camera|image|photo/i.test(dep)) return "file_media";
  return "general";
}

function dependencyRiskProfile(dep) {
  const match = findSdkMatrixEntry(dep);
  if (match) {
    return {
      kind: match.kind,
      source: "matrix",
      matrixId: match.id,
      vendor: match.vendor,
      riskKind: match.riskKind,
      topics: match.topics || [],
      recommendation: match.recommendation || ""
    };
  }
  const kind = dependencyRiskKind(dep);
  return {
    kind,
    source: "heuristic",
    matrixId: "",
    vendor: "",
    riskKind: kind === "general" ? "general" : `heuristic_${kind}`,
    topics: topicsForDependencyKind(kind),
    recommendation: ""
  };
}

function normalizeVersionSpec(versionSpec) {
  if (versionSpec === undefined || versionSpec === null) return "";
  if (typeof versionSpec === "object") return JSON.stringify(versionSpec);
  return String(versionSpec).trim();
}

function cleanupVersionSpec(text) {
  return String(text || "")
    .replace(/#.*/, "")
    .trim()
    .replace(/^["']|["']$/g, "");
}

function versionSpecFromGradleCoordinate(dep) {
  const parts = String(dep || "").split(":");
  if (parts.length < 3) return "";
  return parts.slice(2).join(":");
}

function dependencyVersionRisk(versionSpec) {
  const spec = normalizeVersionSpec(versionSpec);
  const lower = spec.toLowerCase();
  if (!spec) {
    return {
      kind: "unknown",
      reproducible: false,
      reason: "依赖没有可识别版本声明，需要人工确认锁定方式"
    };
  }
  if (/^(file|path|link|workspace):/.test(lower) || lower.includes("file:") || lower.includes("../") || lower.includes("./")) {
    return {
      kind: "local_path",
      reproducible: false,
      reason: "本地路径依赖依赖机器目录结构，CI 和团队成员不一定可复现"
    };
  }
  if (/^(git|github|http|https):/.test(lower) || lower.includes("git+")) {
    return {
      kind: "remote_reference",
      reproducible: false,
      reason: "远程引用依赖外部仓库或网络状态，未锁定提交时不可稳定复现"
    };
  }
  if (lower === "latest" || lower === "*" || /\bx\b/.test(lower) || lower.includes("*")) {
    return {
      kind: "wildcard",
      reproducible: false,
      reason: "latest、通配符或 x 版本会随时间解析到不同版本"
    };
  }
  if (/^[\^~]/.test(spec) || /[<>=|]/.test(spec) || /\s+-\s+/.test(spec)) {
    return {
      kind: "range",
      reproducible: false,
      reason: "范围版本会随解析时间和锁文件变化，迁移前应固定或提交锁文件"
    };
  }
  return {
    kind: "pinned",
    reproducible: true,
    reason: "依赖使用精确版本声明"
  };
}

function findSdkMatrixEntry(dep) {
  const lower = String(dep || "").toLowerCase();
  return (sdkRiskMatrix.entries || []).find((entry) => {
    return (entry.packagePatterns || []).some((pattern) => lower.includes(String(pattern).toLowerCase()));
  });
}

function topicsForDependencyKind(kind) {
  if (kind === "payment") return ["payment"];
  if (kind === "iap") return ["iap", "payment"];
  if (kind === "account_auth") return ["account", "personal_information", "third_party_sdk"];
  if (kind === "push") return ["push"];
  if (kind === "location") return ["location"];
  if (kind === "map") return ["map", "location", "device_testing"];
  if (kind === "file_media") return ["file", "media"];
  if (kind === "background_task") return ["background", "battery"];
  if (kind === "analytics") return ["analytics", "device_identifier", "personal_information", "third_party_sdk"];
  if (kind === "crash_reporting") return ["crash_reporting", "diagnostics", "device_identifier", "third_party_sdk"];
  if (kind === "ads") return ["ads", "advertising_id", "personal_information", "third_party_sdk"];
  if (kind === "webview") return ["webview"];
  if (kind === "device_capability") return ["bluetooth", "nfc", "barcode", "device_testing"];
  if (kind === "security_auth") return ["security", "authentication", "keystore", "crypto"];
  return [];
}

function unique(items) {
  return Array.from(new Set(items.filter(Boolean)));
}

function stringArray(value) {
  if (!Array.isArray(value)) return [];
  return value.filter((item) => typeof item === "string" && item.trim()).map((item) => item.trim());
}

function isValidUsedSceneWhen(value) {
  return ["inuse", "always"].includes(String(value || "").trim());
}

module.exports = {
  scanProject
};

