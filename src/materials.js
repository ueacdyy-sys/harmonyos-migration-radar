const fs = require("node:fs/promises");
const path = require("node:path");

const TASK_OWNER_STATUSES = new Set(["active", "blocked", "watch", "done", "unknown"]);
const TASK_OWNER_PRIORITIES = new Set(["P0", "P1", "P2", "P3", "unknown"]);
const TASK_OWNER_FIELDS = ["owner", "team", "status", "priority", "notes"];
const TASK_OWNER_PLACEHOLDER_PATTERN = /^TODO(?:_|$)/i;
const TASK_OWNERS_SCHEMA_VERSION = "android-validation-task-owners.v1";
const DEVECO_BUILD_LOG_TASK_OWNERS_SCHEMA_VERSION = "deveco-build-log-task-owners.v1";
const REACT_NATIVE_TASK_OWNERS_SCHEMA_VERSION = "react-native-task-owners.v1";
const FLUTTER_TASK_OWNERS_SCHEMA_VERSION = "flutter-task-owners.v1";
const ARKTS_PERMISSION_GAP_OWNERS_SCHEMA_VERSION = "arkts-permission-gap-owners.v1";
const ARKTS_PERMISSION_GAP_EVIDENCE_SCHEMA_VERSION = "arkts-permission-gap-evidence.v1";
const FLUTTER_API_SURFACE_REVIEW_SCHEMA_VERSION = "flutter-api-surface-review.v1";
const TASK_EVIDENCE_STATUSES = new Set(["open", "done", "blocked", "failed", "waived", "unknown"]);
const TASK_EVIDENCE_RESULTS = new Set(["passed", "failed", "blocked", "not_run", "unknown"]);
const TASK_EVIDENCE_FIELDS = ["status", "result", "reviewer", "notes"];
const FLUTTER_API_SURFACE_REVIEW_FIELDS = [
  "status",
  "result",
  "reviewer",
  "permissionConclusion",
  "privacyConclusion",
  "thirdPartySdkConclusion",
  "storeMaterialConclusion",
  "notes"
];
const TASK_EVIDENCE_PLACEHOLDER_PATTERN = /^TODO(?:_|$)/i;
const TASK_EVIDENCE_SCHEMA_VERSION = "android-validation-task-evidence.v1";
const DEVECO_BUILD_LOG_TASK_EVIDENCE_SCHEMA_VERSION = "deveco-build-log-task-evidence.v1";
const REACT_NATIVE_TASK_EVIDENCE_SCHEMA_VERSION = "react-native-task-evidence.v1";
const FLUTTER_TASK_EVIDENCE_SCHEMA_VERSION = "flutter-task-evidence.v1";
const DEVECO_BUILD_LOG_TASK_SCHEMA_VERSION = "deveco-build-log-task.v5";
const DEVECO_BUILD_LOG_OWNER_WORKLOAD_SCHEMA_VERSION = "deveco-build-log-owner-workload.v1";
const MATERIALS_BUNDLE_MANIFEST = "materials-bundle-manifest.json";
const MATERIALS_BUNDLE_FILES = [
  { kind: "materials_json", fileName: "harmonyos-materials.json", format: "json" },
  { kind: "materials_markdown", fileName: "harmonyos-materials.md", format: "markdown" },
  { kind: "flutter_tasks_jsonl", fileName: "flutter-migration-tasks.jsonl", format: "flutter-migration-tasks-jsonl" },
  { kind: "flutter_tasks_csv", fileName: "flutter-migration-tasks.csv", format: "flutter-migration-tasks-csv" },
  { kind: "flutter_channel_contracts_jsonl", fileName: "flutter-channel-contracts.jsonl", format: "flutter-channel-contracts-jsonl" },
  { kind: "flutter_channel_contracts_csv", fileName: "flutter-channel-contracts.csv", format: "flutter-channel-contracts-csv" },
  { kind: "flutter_api_surface_review_readiness_jsonl", fileName: "flutter-api-surface-review-readiness.jsonl", format: "flutter-api-surface-review-readiness-jsonl" },
  { kind: "flutter_api_surface_review_readiness_csv", fileName: "flutter-api-surface-review-readiness.csv", format: "flutter-api-surface-review-readiness-csv" },
  { kind: "flutter_task_owner_readiness_jsonl", fileName: "flutter-task-owner-readiness.jsonl", format: "flutter-task-owner-readiness-jsonl" },
  { kind: "flutter_task_owner_readiness_csv", fileName: "flutter-task-owner-readiness.csv", format: "flutter-task-owner-readiness-csv" },
  { kind: "flutter_task_evidence_readiness_jsonl", fileName: "flutter-task-evidence-readiness.jsonl", format: "flutter-task-evidence-readiness-jsonl" },
  { kind: "flutter_task_evidence_readiness_csv", fileName: "flutter-task-evidence-readiness.csv", format: "flutter-task-evidence-readiness-csv" },
  { kind: "flutter_task_readiness_jsonl", fileName: "flutter-task-readiness.jsonl", format: "flutter-task-readiness-jsonl" },
  { kind: "flutter_task_readiness_csv", fileName: "flutter-task-readiness.csv", format: "flutter-task-readiness-csv" },
  { kind: "arkts_permission_gaps_jsonl", fileName: "arkts-permission-gaps.jsonl", format: "arkts-permission-gaps-jsonl" },
  { kind: "arkts_permission_gaps_csv", fileName: "arkts-permission-gaps.csv", format: "arkts-permission-gaps-csv" },
  { kind: "arkts_permission_gap_owner_readiness_jsonl", fileName: "arkts-permission-gap-owner-readiness.jsonl", format: "arkts-permission-gap-owner-readiness-jsonl" },
  { kind: "arkts_permission_gap_owner_readiness_csv", fileName: "arkts-permission-gap-owner-readiness.csv", format: "arkts-permission-gap-owner-readiness-csv" },
  { kind: "arkts_permission_gap_evidence_readiness_jsonl", fileName: "arkts-permission-gap-evidence-readiness.jsonl", format: "arkts-permission-gap-evidence-readiness-jsonl" },
  { kind: "arkts_permission_gap_evidence_readiness_csv", fileName: "arkts-permission-gap-evidence-readiness.csv", format: "arkts-permission-gap-evidence-readiness-csv" },
  { kind: "react_native_tasks_jsonl", fileName: "react-native-migration-tasks.jsonl", format: "react-native-tasks-jsonl" },
  { kind: "react_native_tasks_csv", fileName: "react-native-migration-tasks.csv", format: "react-native-tasks-csv" },
  { kind: "react_native_task_owner_readiness_jsonl", fileName: "react-native-task-owner-readiness.jsonl", format: "react-native-task-owner-readiness-jsonl" },
  { kind: "react_native_task_owner_readiness_csv", fileName: "react-native-task-owner-readiness.csv", format: "react-native-task-owner-readiness-csv" },
  { kind: "react_native_task_evidence_readiness_jsonl", fileName: "react-native-task-evidence-readiness.jsonl", format: "react-native-task-evidence-readiness-jsonl" },
  { kind: "react_native_task_evidence_readiness_csv", fileName: "react-native-task-evidence-readiness.csv", format: "react-native-task-evidence-readiness-csv" },
  { kind: "react_native_task_readiness_jsonl", fileName: "react-native-task-readiness.jsonl", format: "react-native-task-readiness-jsonl" },
  { kind: "react_native_task_readiness_csv", fileName: "react-native-task-readiness.csv", format: "react-native-task-readiness-csv" },
  { kind: "deveco_build_log_tasks_jsonl", fileName: "deveco-build-log-tasks.jsonl", format: "deveco-build-log-tasks-jsonl" },
  { kind: "deveco_build_log_tasks_csv", fileName: "deveco-build-log-tasks.csv", format: "deveco-build-log-tasks-csv" },
  { kind: "deveco_build_log_owner_workload_jsonl", fileName: "deveco-build-log-owner-workload.jsonl", format: "deveco-build-log-owner-workload-jsonl" },
  { kind: "deveco_build_log_owner_workload_csv", fileName: "deveco-build-log-owner-workload.csv", format: "deveco-build-log-owner-workload-csv" },
  { kind: "deveco_build_log_task_owner_readiness_jsonl", fileName: "deveco-build-log-task-owner-readiness.jsonl", format: "deveco-build-log-task-owner-readiness-jsonl" },
  { kind: "deveco_build_log_task_owner_readiness_csv", fileName: "deveco-build-log-task-owner-readiness.csv", format: "deveco-build-log-task-owner-readiness-csv" },
  { kind: "deveco_build_log_task_evidence_readiness_jsonl", fileName: "deveco-build-log-task-evidence-readiness.jsonl", format: "deveco-build-log-task-evidence-readiness-jsonl" },
  { kind: "deveco_build_log_task_evidence_readiness_csv", fileName: "deveco-build-log-task-evidence-readiness.csv", format: "deveco-build-log-task-evidence-readiness-csv" },
  { kind: "deveco_build_log_task_readiness_jsonl", fileName: "deveco-build-log-task-readiness.jsonl", format: "deveco-build-log-task-readiness-jsonl" },
  { kind: "deveco_build_log_task_readiness_csv", fileName: "deveco-build-log-task-readiness.csv", format: "deveco-build-log-task-readiness-csv" },
  { kind: "android_validation_tasks_jsonl", fileName: "android-validation-tasks.jsonl", format: "android-validation-tasks-jsonl" },
  { kind: "android_validation_tasks_csv", fileName: "android-validation-tasks.csv", format: "android-validation-tasks-csv" },
  { kind: "android_validation_task_readiness_jsonl", fileName: "android-validation-task-readiness.jsonl", format: "android-validation-task-readiness-jsonl" },
  { kind: "android_validation_task_readiness_csv", fileName: "android-validation-task-readiness.csv", format: "android-validation-task-readiness-csv" },
  { kind: "android_validation_task_owner_readiness_jsonl", fileName: "android-validation-task-owner-readiness.jsonl", format: "android-validation-task-owner-readiness-jsonl" },
  { kind: "android_validation_task_owner_readiness_csv", fileName: "android-validation-task-owner-readiness.csv", format: "android-validation-task-owner-readiness-csv" },
  { kind: "android_validation_task_evidence_readiness_jsonl", fileName: "android-validation-task-evidence-readiness.jsonl", format: "android-validation-task-evidence-readiness-jsonl" },
  { kind: "android_validation_task_evidence_readiness_csv", fileName: "android-validation-task-evidence-readiness.csv", format: "android-validation-task-evidence-readiness-csv" }
];

function buildMaterialsReport({
  tool,
  version,
  projectPath,
  generatedAt,
  scan,
  flutterTaskOwners = null,
  flutterTaskOwnersPath = null,
  flutterTaskEvidence = null,
  flutterTaskEvidencePath = null,
  flutterApiSurfaceReview = null,
  flutterApiSurfaceReviewPath = null,
  devecoBuildLogTaskOwners = null,
  devecoBuildLogTaskOwnersPath = null,
  devecoBuildLogTaskEvidence = null,
  devecoBuildLogTaskEvidencePath = null,
  reactNativeTaskOwners = null,
  reactNativeTaskOwnersPath = null,
  reactNativeTaskEvidence = null,
  reactNativeTaskEvidencePath = null,
  arktsPermissionGapOwners = null,
  arktsPermissionGapOwnersPath = null,
  arktsPermissionGapEvidence = null,
  arktsPermissionGapEvidencePath = null,
  androidValidationTaskOwners = null,
  androidValidationTaskOwnersPath = null,
  androidValidationTaskEvidence = null,
  androidValidationTaskEvidencePath = null,
  failOnFlutterTaskOwnerGaps = false,
  failOnFlutterTaskEvidenceGaps = false,
  failOnFlutterTaskReadinessGaps = false,
  failOnFlutterApiSurfaceReviewGaps = false,
  failOnBuildLogTaskOwnerGaps = false,
  failOnBuildLogTaskEvidenceGaps = false,
  failOnBuildLogTaskReadinessGaps = false,
  failOnReactNativeTaskOwnerGaps = false,
  failOnReactNativeTaskEvidenceGaps = false,
  failOnReactNativeTaskReadinessGaps = false,
  failOnArktsPermissionGapOwnerGaps = false,
  failOnArktsPermissionGapEvidenceGaps = false,
  failOnTaskOwnerGaps = false,
  failOnTaskEvidenceGaps = false,
  failOnTaskReadinessGaps = false
}) {
  const permissionStatements = buildPermissionStatements(scan);
  const sdkInventory = buildSdkInventory(scan);
  const sdkRuntimeSignals = buildSdkRuntimeSignals(scan);
  const sdkDisclosureReview = buildSdkDisclosureReview(scan);
  const dependencyReproducibility = buildDependencyReproducibility(scan);
  const projectStructureReadiness = buildProjectStructureReadiness(scan);
  const devecoBuildLogTasks = buildDevEcoBuildLogTasks(projectStructureReadiness);
  applyDevEcoBuildLogTaskOwners(devecoBuildLogTasks, devecoBuildLogTaskOwners);
  applyDevEcoBuildLogTaskEvidence(devecoBuildLogTasks, devecoBuildLogTaskEvidence);
  const devecoBuildLogOwnerWorkload = buildDevEcoBuildLogOwnerWorkload(devecoBuildLogTasks);
  const devecoBuildLogTaskOwnerCoverage = summarizeDevEcoBuildLogTaskOwnerCoverage(
    devecoBuildLogTasks,
    devecoBuildLogTaskOwners,
    Boolean(devecoBuildLogTaskOwnersPath || failOnBuildLogTaskOwnerGaps)
  );
  const devecoBuildLogTaskOwnerReadinessItems = buildDevEcoBuildLogTaskOwnerReadinessItems({
    enabled: Boolean(devecoBuildLogTaskOwnersPath || failOnBuildLogTaskOwnerGaps),
    taskOwnersPath: devecoBuildLogTaskOwnersPath,
    taskOwners: devecoBuildLogTaskOwners,
    tasks: devecoBuildLogTasks
  });
  const devecoBuildLogTaskOwnerGate = buildDevEcoBuildLogTaskOwnerGate({
    enabled: Boolean(failOnBuildLogTaskOwnerGaps),
    taskOwnersPath: devecoBuildLogTaskOwnersPath,
    tasks: devecoBuildLogTasks,
    ownerCoverage: devecoBuildLogTaskOwnerCoverage
  });
  const devecoBuildLogTaskEvidenceCoverage = summarizeDevEcoBuildLogTaskEvidenceCoverage(
    devecoBuildLogTasks,
    devecoBuildLogTaskEvidence,
    Boolean(devecoBuildLogTaskEvidencePath || failOnBuildLogTaskEvidenceGaps)
  );
  const devecoBuildLogTaskEvidenceReadinessItems = buildDevEcoBuildLogTaskEvidenceReadinessItems({
    enabled: Boolean(devecoBuildLogTaskEvidencePath || failOnBuildLogTaskEvidenceGaps),
    taskEvidencePath: devecoBuildLogTaskEvidencePath,
    taskEvidence: devecoBuildLogTaskEvidence,
    tasks: devecoBuildLogTasks
  });
  const devecoBuildLogTaskEvidenceGate = buildDevEcoBuildLogTaskEvidenceGate({
    enabled: Boolean(failOnBuildLogTaskEvidenceGaps),
    taskEvidencePath: devecoBuildLogTaskEvidencePath,
    tasks: devecoBuildLogTasks,
    evidenceCoverage: devecoBuildLogTaskEvidenceCoverage
  });
  const devecoBuildLogTaskReadinessSummary = summarizeDevEcoBuildLogTaskReadiness(devecoBuildLogTasks);
  const devecoBuildLogTaskReadinessGate = buildDevEcoBuildLogTaskReadinessGate({
    enabled: Boolean(failOnBuildLogTaskReadinessGaps),
    taskOwnersPath: devecoBuildLogTaskOwnersPath,
    taskEvidencePath: devecoBuildLogTaskEvidencePath,
    tasks: devecoBuildLogTasks,
    readinessSummary: devecoBuildLogTaskReadinessSummary
  });
  const commercialChecklist = buildCommercialChecklist(scan);
  const accountAuthChecklist = buildAccountAuthChecklist(scan);
  const sdkOperationalChecklist = buildSdkOperationalChecklist(sdkInventory, sdkRuntimeSignals);
  const androidComponents = buildAndroidComponents(scan);
  const androidDeepLinks = buildAndroidDeepLinks(scan);
  const androidWebViewSignals = buildAndroidWebViewSignals(scan);
  const androidMapSignals = buildAndroidMapSignals(scan);
  const androidLocationSignals = buildAndroidLocationSignals(scan);
  const androidShareIntents = buildAndroidShareIntents(scan);
  const androidNotificationSignals = buildAndroidNotificationSignals(scan);
  const androidProviderBoundaries = buildAndroidProviderBoundaries(scan);
  const androidBackgroundTaskSignals = buildAndroidBackgroundTaskSignals(scan);
  const androidStorageSignals = buildAndroidStorageSignals(scan);
  const androidMediaSignals = buildAndroidMediaSignals(scan);
  const audioMicrophoneSignals = buildAudioMicrophoneSignals(scan);
  const networkRequestSignals = buildNetworkRequestSignals(scan);
  const androidDeviceCapabilitySignals = buildAndroidDeviceCapabilitySignals(scan);
  const androidSecuritySignals = buildAndroidSecuritySignals(scan);
  const flutterMigration = buildFlutterMigration(scan);
  applyFlutterTaskOwners(flutterMigration.migrationTasks, flutterTaskOwners);
  applyFlutterTaskEvidence(flutterMigration.migrationTasks, flutterTaskEvidence);
  applyFlutterApiSurfaceReview(flutterMigration.channelContracts, flutterApiSurfaceReview);
  syncFlutterApiSurfaceReviewToMigrationTasks(flutterMigration.migrationTasks, flutterMigration.channelContracts);
  const flutterApiSurfaceReviewCoverage = summarizeFlutterApiSurfaceReviewCoverage(
    flutterMigration.channelContracts,
    flutterApiSurfaceReview,
    Boolean(flutterApiSurfaceReviewPath || failOnFlutterApiSurfaceReviewGaps)
  );
  const flutterApiSurfaceReviewReadinessItems = buildFlutterApiSurfaceReviewReadinessItems({
    enabled: Boolean(flutterApiSurfaceReviewPath || failOnFlutterApiSurfaceReviewGaps),
    reviewPath: flutterApiSurfaceReviewPath,
    reviewMetadata: flutterApiSurfaceReview,
    contracts: flutterMigration.channelContracts
  });
  const flutterApiSurfaceReviewGate = buildFlutterApiSurfaceReviewGate({
    enabled: Boolean(failOnFlutterApiSurfaceReviewGaps),
    reviewPath: flutterApiSurfaceReviewPath,
    contracts: flutterMigration.channelContracts,
    coverage: flutterApiSurfaceReviewCoverage
  });
  const flutterTaskOwnerCoverage = summarizeFlutterTaskOwnerCoverage(
    flutterMigration.migrationTasks,
    flutterTaskOwners,
    Boolean(flutterTaskOwnersPath || failOnFlutterTaskOwnerGaps)
  );
  const flutterTaskOwnerReadinessItems = buildFlutterTaskOwnerReadinessItems({
    enabled: Boolean(flutterTaskOwnersPath || failOnFlutterTaskOwnerGaps),
    taskOwnersPath: flutterTaskOwnersPath,
    taskOwners: flutterTaskOwners,
    tasks: flutterMigration.migrationTasks
  });
  const flutterTaskOwnerGate = buildFlutterTaskOwnerGate({
    enabled: Boolean(failOnFlutterTaskOwnerGaps),
    taskOwnersPath: flutterTaskOwnersPath,
    tasks: flutterMigration.migrationTasks,
    ownerCoverage: flutterTaskOwnerCoverage
  });
  const flutterTaskEvidenceCoverage = summarizeFlutterTaskEvidenceCoverage(
    flutterMigration.migrationTasks,
    flutterTaskEvidence,
    Boolean(flutterTaskEvidencePath || failOnFlutterTaskEvidenceGaps)
  );
  const flutterTaskEvidenceReadinessItems = buildFlutterTaskEvidenceReadinessItems({
    enabled: Boolean(flutterTaskEvidencePath || failOnFlutterTaskEvidenceGaps),
    taskEvidencePath: flutterTaskEvidencePath,
    taskEvidence: flutterTaskEvidence,
    tasks: flutterMigration.migrationTasks
  });
  const flutterTaskEvidenceGate = buildFlutterTaskEvidenceGate({
    enabled: Boolean(failOnFlutterTaskEvidenceGaps),
    taskEvidencePath: flutterTaskEvidencePath,
    tasks: flutterMigration.migrationTasks,
    evidenceCoverage: flutterTaskEvidenceCoverage
  });
  const flutterTaskReadinessSummary = summarizeFlutterTaskReadiness(flutterMigration.migrationTasks);
  const flutterTaskReadinessGate = buildFlutterTaskReadinessGate({
    enabled: Boolean(failOnFlutterTaskReadinessGaps),
    taskOwnersPath: flutterTaskOwnersPath,
    taskEvidencePath: flutterTaskEvidencePath,
    tasks: flutterMigration.migrationTasks,
    readinessSummary: flutterTaskReadinessSummary
  });
  const reactNativeModules = buildReactNativeModules(scan);
  applyReactNativeTaskOwners(reactNativeModules.migrationTasks, reactNativeTaskOwners);
  applyReactNativeTaskEvidence(reactNativeModules.migrationTasks, reactNativeTaskEvidence);
  const reactNativeTaskOwnerCoverage = summarizeReactNativeTaskOwnerCoverage(
    reactNativeModules.migrationTasks,
    reactNativeTaskOwners,
    Boolean(reactNativeTaskOwnersPath || failOnReactNativeTaskOwnerGaps)
  );
  const reactNativeTaskOwnerReadinessItems = buildReactNativeTaskOwnerReadinessItems({
    enabled: Boolean(reactNativeTaskOwnersPath || failOnReactNativeTaskOwnerGaps),
    taskOwnersPath: reactNativeTaskOwnersPath,
    taskOwners: reactNativeTaskOwners,
    tasks: reactNativeModules.migrationTasks
  });
  const reactNativeTaskOwnerGate = buildReactNativeTaskOwnerGate({
    enabled: Boolean(failOnReactNativeTaskOwnerGaps),
    taskOwnersPath: reactNativeTaskOwnersPath,
    tasks: reactNativeModules.migrationTasks,
    ownerCoverage: reactNativeTaskOwnerCoverage
  });
  const reactNativeTaskEvidenceCoverage = summarizeReactNativeTaskEvidenceCoverage(
    reactNativeModules.migrationTasks,
    reactNativeTaskEvidence,
    Boolean(reactNativeTaskEvidencePath || failOnReactNativeTaskEvidenceGaps)
  );
  const reactNativeTaskEvidenceReadinessItems = buildReactNativeTaskEvidenceReadinessItems({
    enabled: Boolean(reactNativeTaskEvidencePath || failOnReactNativeTaskEvidenceGaps),
    taskEvidencePath: reactNativeTaskEvidencePath,
    taskEvidence: reactNativeTaskEvidence,
    tasks: reactNativeModules.migrationTasks
  });
  const reactNativeTaskEvidenceGate = buildReactNativeTaskEvidenceGate({
    enabled: Boolean(failOnReactNativeTaskEvidenceGaps),
    taskEvidencePath: reactNativeTaskEvidencePath,
    tasks: reactNativeModules.migrationTasks,
    evidenceCoverage: reactNativeTaskEvidenceCoverage
  });
  const reactNativeTaskReadinessSummary = summarizeReactNativeTaskReadiness(reactNativeModules.migrationTasks);
  const reactNativeTaskReadinessGate = buildReactNativeTaskReadinessGate({
    enabled: Boolean(failOnReactNativeTaskReadinessGaps),
    taskOwnersPath: reactNativeTaskOwnersPath,
    taskEvidencePath: reactNativeTaskEvidencePath,
    tasks: reactNativeModules.migrationTasks,
    readinessSummary: reactNativeTaskReadinessSummary
  });
  const arktsApiInventory = buildArktsApiInventory(scan);
  const arktsPermissionGaps = buildArktsPermissionGaps(scan);
  applyArktsPermissionGapOwners(arktsPermissionGaps, arktsPermissionGapOwners);
  applyArktsPermissionGapEvidence(arktsPermissionGaps, arktsPermissionGapEvidence);
  const arktsPermissionGapOwnerCoverage = summarizeArktsPermissionGapOwnerCoverage(
    arktsPermissionGaps,
    arktsPermissionGapOwners,
    Boolean(arktsPermissionGapOwnersPath || failOnArktsPermissionGapOwnerGaps)
  );
  const arktsPermissionGapOwnerReadinessItems = buildArktsPermissionGapOwnerReadinessItems({
    enabled: Boolean(arktsPermissionGapOwnersPath || failOnArktsPermissionGapOwnerGaps),
    gapOwnersPath: arktsPermissionGapOwnersPath,
    gapOwners: arktsPermissionGapOwners,
    gaps: arktsPermissionGaps
  });
  const arktsPermissionGapEvidenceCoverage = summarizeArktsPermissionGapEvidenceCoverage(
    arktsPermissionGaps,
    arktsPermissionGapEvidence,
    Boolean(arktsPermissionGapEvidencePath || failOnArktsPermissionGapEvidenceGaps)
  );
  const arktsPermissionGapEvidenceReadinessItems = buildArktsPermissionGapEvidenceReadinessItems({
    enabled: Boolean(arktsPermissionGapEvidencePath || failOnArktsPermissionGapEvidenceGaps),
    gapEvidencePath: arktsPermissionGapEvidencePath,
    gapEvidence: arktsPermissionGapEvidence,
    gaps: arktsPermissionGaps
  });
  const arktsPermissionGapOwnerGate = buildArktsPermissionGapOwnerGate({
    enabled: Boolean(failOnArktsPermissionGapOwnerGaps),
    gapOwnersPath: arktsPermissionGapOwnersPath,
    gaps: arktsPermissionGaps,
    ownerCoverage: arktsPermissionGapOwnerCoverage
  });
  const arktsPermissionGapEvidenceGate = buildArktsPermissionGapEvidenceGate({
    enabled: Boolean(failOnArktsPermissionGapEvidenceGaps),
    gapEvidencePath: arktsPermissionGapEvidencePath,
    gaps: arktsPermissionGaps,
    evidenceCoverage: arktsPermissionGapEvidenceCoverage
  });
  const privacyTopics = buildPrivacyTopics(scan);
  const androidValidationTasks = buildAndroidValidationTasks({
    commercialChecklist,
    accountAuthChecklist,
    sdkOperationalChecklist,
    androidDeepLinks,
    androidWebViewSignals,
    androidMapSignals,
    androidLocationSignals,
    androidShareIntents,
    androidNotificationSignals,
    androidBackgroundTaskSignals,
    androidStorageSignals,
    androidMediaSignals,
    audioMicrophoneSignals,
    networkRequestSignals,
    androidDeviceCapabilitySignals,
    androidSecuritySignals
  });
  applyAndroidValidationTaskOwners(androidValidationTasks, androidValidationTaskOwners);
  applyAndroidValidationTaskEvidence(androidValidationTasks, androidValidationTaskEvidence);
  const androidValidationTaskOwnerCoverage = summarizeAndroidValidationTaskOwnerCoverage(
    androidValidationTasks,
    androidValidationTaskOwners,
    Boolean(androidValidationTaskOwnersPath || failOnTaskOwnerGaps)
  );
  const androidValidationTaskOwnerReadinessItems = buildAndroidValidationTaskOwnerReadinessItems({
    enabled: Boolean(androidValidationTaskOwnersPath || failOnTaskOwnerGaps),
    taskOwnersPath: androidValidationTaskOwnersPath,
    taskOwners: androidValidationTaskOwners,
    tasks: androidValidationTasks
  });
  const androidValidationTaskOwnerGate = buildAndroidValidationTaskOwnerGate({
    enabled: Boolean(failOnTaskOwnerGaps),
    taskOwnersPath: androidValidationTaskOwnersPath,
    tasks: androidValidationTasks,
    ownerCoverage: androidValidationTaskOwnerCoverage
  });
  const androidValidationTaskEvidenceCoverage = summarizeAndroidValidationTaskEvidenceCoverage(
    androidValidationTasks,
    androidValidationTaskEvidence,
    Boolean(androidValidationTaskEvidencePath || failOnTaskEvidenceGaps)
  );
  const androidValidationTaskEvidenceReadinessItems = buildAndroidValidationTaskEvidenceReadinessItems({
    enabled: Boolean(androidValidationTaskEvidencePath || failOnTaskEvidenceGaps),
    taskEvidencePath: androidValidationTaskEvidencePath,
    taskEvidence: androidValidationTaskEvidence,
    tasks: androidValidationTasks
  });
  const androidValidationTaskEvidenceGate = buildAndroidValidationTaskEvidenceGate({
    enabled: Boolean(failOnTaskEvidenceGaps),
    taskEvidencePath: androidValidationTaskEvidencePath,
    tasks: androidValidationTasks,
    evidenceCoverage: androidValidationTaskEvidenceCoverage
  });
  const androidValidationTaskReadinessSummary = summarizeAndroidValidationTaskReadiness(androidValidationTasks);
  const androidValidationTaskReadinessGate = buildAndroidValidationTaskReadinessGate({
    enabled: Boolean(failOnTaskReadinessGaps),
    taskOwnersPath: androidValidationTaskOwnersPath,
    taskEvidencePath: androidValidationTaskEvidencePath,
    tasks: androidValidationTasks,
    readinessSummary: androidValidationTaskReadinessSummary
  });

  return {
    tool,
    version,
    generatedAt,
    projectPath,
    flutterTaskOwnersPath: flutterTaskOwnersPath || null,
    flutterTaskEvidencePath: flutterTaskEvidencePath || null,
    flutterApiSurfaceReviewPath: flutterApiSurfaceReviewPath || null,
    devecoBuildLogTaskOwnersPath: devecoBuildLogTaskOwnersPath || null,
    devecoBuildLogTaskEvidencePath: devecoBuildLogTaskEvidencePath || null,
    reactNativeTaskOwnersPath: reactNativeTaskOwnersPath || null,
    reactNativeTaskEvidencePath: reactNativeTaskEvidencePath || null,
    arktsPermissionGapOwnersPath: arktsPermissionGapOwnersPath || null,
    arktsPermissionGapEvidencePath: arktsPermissionGapEvidencePath || null,
    androidValidationTaskOwnersPath: androidValidationTaskOwnersPath || null,
    androidValidationTaskEvidencePath: androidValidationTaskEvidencePath || null,
    summary: {
      permissionCount: permissionStatements.length,
      sensitivePermissionCount: permissionStatements.filter((item) => item.sensitivity !== "normal").length,
      sdkCount: sdkInventory.length,
      sdkDisclosureRequiredCount: sdkDisclosureReview.required.length,
      sdkDisclosureGapCount: sdkDisclosureReview.missing.length,
      sdkDisclosureTopicGapCount: sdkDisclosureReview.topicMissing.length,
      sdkDisclosureUnboundTopicCount: sdkDisclosureReview.required.filter((item) => item.unboundTopics.length > 0).length,
      sdkDisclosureTableRowCount: (scan.submissionMaterials?.sdkDisclosureRows || []).length,
      sdkDisclosureTableIssueCount: sdkDisclosureReview.tableIssues.length,
      sdkDisclosureTableCellIssueCount: sdkDisclosureReview.tableCellIssues.length,
      sdkDisclosureTableVagueCellIssueCount: sdkDisclosureReview.tableVagueCellIssues.length,
      sdkDisclosureTableCopyPasteIssueCount: sdkDisclosureReview.tableCopyPasteIssues.length,
      sdkDisclosureTableDuplicateRowIssueCount: sdkDisclosureReview.tableDuplicateRowIssues.length,
      sdkDisclosureTableVendorMismatchIssueCount: sdkDisclosureReview.tableVendorMismatchIssues.length,
      sdkDisclosureTableConflictIssueCount: sdkDisclosureReview.tableConflictIssues.length,
      sdkDisclosureTableDependencyIssueCount: sdkDisclosureReview.tableDependencyIssues.length,
      sdkDisclosureTableAmbiguityIssueCount: sdkDisclosureReview.tableAmbiguityIssues.length,
      sdkDisclosureTableTopicIssueCount: sdkDisclosureReview.tableTopicIssues.length,
      dependencyManifestCount: dependencyReproducibility.manifests.length,
      dependencyLockfileCount: dependencyReproducibility.lockfiles.length,
      lockfileIssueCount: dependencyReproducibility.issues.length,
      lockfileCoverageIssueCount: dependencyReproducibility.coverageIssues.length,
      buildProfileModuleCount: projectStructureReadiness.buildProfileModules.length,
      detectedModuleCount: projectStructureReadiness.detectedModules.length,
      moduleEntrypointCount: projectStructureReadiness.moduleEntrypoints.length,
      profilePageCount: projectStructureReadiness.profilePages.length,
      devecoStructureIssueCount: projectStructureReadiness.devecoIssues.length,
      devecoBuildLogIssueCount: projectStructureReadiness.buildLogIssues.length,
      devecoBuildLogTaskCount: devecoBuildLogTasks.length,
      devecoBuildLogP0TaskCount: devecoBuildLogTasks.filter((item) => item.priority === "P0").length,
      devecoBuildLogP1TaskCount: devecoBuildLogTasks.filter((item) => item.priority === "P1").length,
      devecoBuildLogFirstFailureTaskCount: devecoBuildLogTasks.filter((item) => item.isFirstFailure === true).length,
      devecoBuildLogBlockedTaskCount: devecoBuildLogTasks.filter((item) => item.blockedByTaskId).length,
      devecoBuildLogGroupedTaskCount: devecoBuildLogTasks.filter((item) => (item.sourceIssueCount || 0) > 1).length,
      devecoBuildLogDuplicateIssueCount: devecoBuildLogTasks.reduce((count, item) => count + (item.duplicateIssueCount || 0), 0),
      devecoBuildLogOwnerAssignedTaskCount: devecoBuildLogTasks.filter((item) => item.primaryOwnerRole).length,
      devecoBuildLogOwnerLaneCount: new Set(devecoBuildLogTasks.map((item) => item.ownerLane).filter(Boolean)).size,
      devecoBuildLogOwnerWorkloadCount: devecoBuildLogOwnerWorkload.length,
      devecoBuildLogPrimaryOwnerRoleCount: new Set(devecoBuildLogOwnerWorkload.map((item) => item.primaryOwnerRole).filter(Boolean)).size,
      devecoBuildLogRealOwnerAssignedTaskCount: devecoBuildLogTaskOwnerCoverage.assignedTaskCount,
      devecoBuildLogUnassignedTaskCount: devecoBuildLogTaskOwnerCoverage.unassignedTaskCount,
      devecoBuildLogPlaceholderTaskOwnerCount: devecoBuildLogTaskOwnerCoverage.placeholderTaskCount,
      devecoBuildLogStaleTaskOwnerMappingCount: devecoBuildLogTaskOwnerCoverage.staleTaskCount,
      devecoBuildLogTaskOwnerReadinessItemCount: devecoBuildLogTaskOwnerReadinessItems.length,
      devecoBuildLogTaskOwnerGateOk: devecoBuildLogTaskOwnerGate.ok,
      devecoBuildLogTaskOwnerCoverage,
      devecoBuildLogEvidenceClosedTaskCount: devecoBuildLogTaskEvidenceCoverage.closedTaskCount,
      devecoBuildLogEvidenceOpenTaskCount: devecoBuildLogTaskEvidenceCoverage.openTaskCount,
      devecoBuildLogMissingTaskEvidenceCount: devecoBuildLogTaskEvidenceCoverage.missingTaskEvidenceCount,
      devecoBuildLogEvidencePlaceholderTaskCount: devecoBuildLogTaskEvidenceCoverage.placeholderTaskCount,
      devecoBuildLogEvidenceBlockedTaskCount: devecoBuildLogTaskEvidenceCoverage.blockedTaskCount,
      devecoBuildLogStaleTaskEvidenceMappingCount: devecoBuildLogTaskEvidenceCoverage.staleTaskCount,
      devecoBuildLogTaskEvidenceReadinessItemCount: devecoBuildLogTaskEvidenceReadinessItems.length,
      devecoBuildLogTaskEvidenceGateOk: devecoBuildLogTaskEvidenceGate.ok,
      devecoBuildLogTaskEvidenceCoverage,
      devecoBuildLogTaskReadinessReadyCount: devecoBuildLogTaskReadinessSummary.readyTaskCount,
      devecoBuildLogTaskReadinessBlockedCount: devecoBuildLogTaskReadinessSummary.blockedTaskCount,
      devecoBuildLogTaskReadinessOwnerReadyCount: devecoBuildLogTaskReadinessSummary.ownerReadyTaskCount,
      devecoBuildLogTaskReadinessEvidenceReadyCount: devecoBuildLogTaskReadinessSummary.evidenceReadyTaskCount,
      devecoBuildLogTaskReadinessTriageDependencyGapCount: devecoBuildLogTaskReadinessSummary.triageDependencyGapTaskCount,
      devecoBuildLogTaskReadinessTriageDependencyBlockerCount: devecoBuildLogTaskReadinessSummary.triageDependencyBlockerTaskCount,
      devecoBuildLogTaskReadinessGateOk: devecoBuildLogTaskReadinessGate.ok,
      devecoBuildLogTaskReadinessGateFailedCount: devecoBuildLogTaskReadinessGate.failedTaskCount,
      moduleEntryFileIssueCount: projectStructureReadiness.entryFileIssues.length,
      commercialChecklistCount: commercialChecklist.length,
      iapValidationSignalCount: (scan.iapValidationSignals || []).length,
      iapValidationIssueCount: (scan.iapValidationIssues || []).length,
      arktsIapValidationSignalCount: (scan.iapValidationSignals || []).filter((item) => item.sourceLanguage === "arkts").length,
      arktsIapValidationIssueCount: (scan.iapValidationIssues || []).filter((item) => item.sourceLanguage === "arkts").length,
      accountAuthValidationSignalCount: (scan.accountAuthValidationSignals || []).length,
      accountAuthValidationIssueCount: (scan.accountAuthValidationIssues || []).length,
      sdkRuntimeSignalCount: sdkRuntimeSignals.length,
      sdkRuntimeValidationIssueCount: sdkOperationalChecklist.reduce((count, item) => count + (item.runtimeValidationReview?.issues || []).length, 0),
      sdkRuntimeValidationReadyCount: sdkOperationalChecklist.filter((item) => item.runtimeValidationReview?.ready === true).length,
      accountAuthChecklistCount: accountAuthChecklist.length,
      sdkOperationalChecklistCount: sdkOperationalChecklist.length,
      androidComponentCount: androidComponents.length,
      androidDeepLinkCount: androidDeepLinks.length,
      deepLinkValidationSignalCount: (scan.deepLinkValidationSignals || []).length,
      deepLinkValidationIssueCount: (scan.deepLinkValidationIssues || []).length,
      androidWebViewSignalCount: androidWebViewSignals.length,
      arktsWebViewSignalCount: androidWebViewSignals.filter((item) => item.sourceLanguage === "arkts").length,
      webViewValidationSignalCount: (scan.webViewValidationSignals || []).length,
      webViewValidationIssueCount: (scan.webViewValidationIssues || []).length,
      arktsWebViewValidationSignalCount: (scan.webViewValidationSignals || []).filter((item) => item.sourceLanguage === "arkts").length,
      arktsWebViewValidationIssueCount: (scan.webViewValidationIssues || []).filter((item) => item.sourceLanguage === "arkts").length,
      androidMapSignalCount: androidMapSignals.length,
      mapValidationSignalCount: (scan.mapValidationSignals || []).length,
      mapValidationIssueCount: (scan.mapValidationIssues || []).length,
      androidLocationSignalCount: androidLocationSignals.length,
      arktsLocationSignalCount: androidLocationSignals.filter((item) => item.sourceLanguage === "arkts").length,
      locationValidationSignalCount: (scan.locationValidationSignals || []).length,
      locationValidationIssueCount: (scan.locationValidationIssues || []).length,
      arktsLocationValidationSignalCount: (scan.locationValidationSignals || []).filter((item) => item.sourceLanguage === "arkts").length,
      arktsLocationValidationIssueCount: (scan.locationValidationIssues || []).filter((item) => item.sourceLanguage === "arkts").length,
      androidShareIntentCount: androidShareIntents.length,
      shareIntentValidationSignalCount: (scan.shareIntentValidationSignals || []).length,
      shareIntentValidationIssueCount: (scan.shareIntentValidationIssues || []).length,
      androidNotificationSignalCount: androidNotificationSignals.length,
      notificationPushValidationSignalCount: (scan.notificationPushValidationSignals || []).length,
      notificationPushValidationIssueCount: (scan.notificationPushValidationIssues || []).length,
      androidProviderBoundaryCount: androidProviderBoundaries.length,
      androidBackgroundTaskSignalCount: androidBackgroundTaskSignals.length,
      backgroundTaskValidationSignalCount: (scan.backgroundTaskValidationSignals || []).length,
      backgroundTaskValidationIssueCount: (scan.backgroundTaskValidationIssues || []).length,
      androidStorageSignalCount: androidStorageSignals.length,
      arktsStorageFileSignalCount: androidStorageSignals.filter((item) => item.sourceLanguage === "arkts").length,
      storageFileValidationSignalCount: (scan.storageFileValidationSignals || []).length,
      storageFileValidationIssueCount: (scan.storageFileValidationIssues || []).length,
      arktsStorageFileValidationSignalCount: (scan.storageFileValidationSignals || []).filter((item) => item.sourceLanguage === "arkts").length,
      arktsStorageFileValidationIssueCount: (scan.storageFileValidationIssues || []).filter((item) => item.sourceLanguage === "arkts").length,
      androidMediaSignalCount: androidMediaSignals.length,
      arktsMediaSignalCount: androidMediaSignals.filter((item) => item.sourceLanguage === "arkts").length,
      mediaPickerValidationSignalCount: (scan.mediaPickerValidationSignals || []).length,
      mediaPickerValidationIssueCount: (scan.mediaPickerValidationIssues || []).length,
      arktsMediaPickerValidationSignalCount: (scan.mediaPickerValidationSignals || []).filter((item) => item.sourceLanguage === "arkts").length,
      arktsMediaPickerValidationIssueCount: (scan.mediaPickerValidationIssues || []).filter((item) => item.sourceLanguage === "arkts").length,
      audioMicrophoneSignalCount: audioMicrophoneSignals.length,
      arktsAudioMicrophoneSignalCount: audioMicrophoneSignals.filter((item) => item.sourceLanguage === "arkts").length,
      audioMicrophoneValidationSignalCount: (scan.audioMicrophoneValidationSignals || []).length,
      audioMicrophoneValidationIssueCount: (scan.audioMicrophoneValidationIssues || []).length,
      arktsAudioMicrophoneValidationSignalCount: (scan.audioMicrophoneValidationSignals || []).filter((item) => item.sourceLanguage === "arkts").length,
      arktsAudioMicrophoneValidationIssueCount: (scan.audioMicrophoneValidationIssues || []).filter((item) => item.sourceLanguage === "arkts").length,
      networkRequestSignalCount: networkRequestSignals.length,
      arktsNetworkRequestSignalCount: networkRequestSignals.filter((item) => item.sourceLanguage === "arkts").length,
      networkRequestValidationSignalCount: (scan.networkRequestValidationSignals || []).length,
      networkRequestValidationIssueCount: (scan.networkRequestValidationIssues || []).length,
      arktsNetworkRequestValidationSignalCount: (scan.networkRequestValidationSignals || []).filter((item) => item.sourceLanguage === "arkts").length,
      arktsNetworkRequestValidationIssueCount: (scan.networkRequestValidationIssues || []).filter((item) => item.sourceLanguage === "arkts").length,
      androidDeviceCapabilitySignalCount: androidDeviceCapabilitySignals.length,
      arktsDeviceCapabilitySignalCount: androidDeviceCapabilitySignals.filter((item) => item.sourceLanguage === "arkts").length,
      deviceCapabilityValidationSignalCount: (scan.deviceCapabilityValidationSignals || []).length,
      deviceCapabilityValidationIssueCount: (scan.deviceCapabilityValidationIssues || []).length,
      arktsDeviceCapabilityValidationSignalCount: (scan.deviceCapabilityValidationSignals || []).filter((item) => item.sourceLanguage === "arkts").length,
      arktsDeviceCapabilityValidationIssueCount: (scan.deviceCapabilityValidationIssues || []).filter((item) => item.sourceLanguage === "arkts").length,
      androidSecuritySignalCount: androidSecuritySignals.length,
      securityAuthValidationSignalCount: (scan.securityAuthValidationSignals || []).length,
      securityAuthValidationIssueCount: (scan.securityAuthValidationIssues || []).length,
      flutterDependencyCount: flutterMigration.dependencies.length,
      flutterChannelUsageCount: flutterMigration.channelUsages.length,
      flutterChannelApiUsageCount: flutterMigration.channelApiUsages.length,
      flutterPlatformViewCount: flutterMigration.channelUsages.filter((item) => item.type === "platform_view").length,
      flutterOhosImplementationCount: flutterMigration.ohosImplementations.length,
      flutterOhosApiHandlerCount: flutterMigration.ohosApiHandlers.length,
      flutterPluginDeclarationCount: flutterMigration.pluginDeclarations.length,
      flutterPluginRegistrationSignalCount: flutterMigration.pluginRegistrationSignals.length,
      flutterTargetDeviceEvidenceCount: flutterMigration.targetDeviceEvidence.length,
      flutterChannelContractCount: flutterMigration.channelContracts.length,
      flutterChannelContractReadyCount: flutterMigration.channelContracts.filter((item) => item.implementationReady).length,
      flutterChannelContractGapCount: flutterMigration.channelContracts.filter((item) => !item.implementationReady).length,
      flutterChannelRegistrationReadyCount: flutterMigration.channelContracts.filter((item) => item.registrationReady).length,
      flutterChannelRegistrationGapCount: flutterMigration.channelContracts.filter((item) => !item.registrationReady).length,
      flutterTargetDeviceEvidenceReadyCount: flutterMigration.channelContracts.filter((item) => item.targetDeviceEvidenceReady).length,
      flutterTargetDeviceEvidenceGapCount: flutterMigration.channelContracts.filter((item) => !item.targetDeviceEvidenceReady).length,
      flutterApiSurfaceReadyCount: flutterMigration.channelContracts.filter((item) => item.apiSurfaceApplicable && item.apiSurfaceReady).length,
      flutterApiSurfaceGapCount: flutterMigration.channelContracts.filter((item) => item.apiSurfaceApplicable && !item.apiSurfaceReady).length,
      flutterApiSurfaceReviewHintCount: flutterMigration.channelContracts.filter((item) => item.apiSurfaceReviewState === "review_hints_found").length,
      flutterApiSurfaceCapabilityHintCount: unique(flutterMigration.channelContracts.flatMap((item) => item.apiSurfaceCapabilityHints || [])).length,
      flutterApiSurfacePrivacyTopicHintCount: unique(flutterMigration.channelContracts.flatMap((item) => item.apiSurfacePrivacyTopicHints || [])).length,
      flutterApiSurfaceReviewRequiredCount: flutterApiSurfaceReviewCoverage.requiredReviewCount,
      flutterApiSurfaceReviewClosedCount: flutterApiSurfaceReviewCoverage.closedReviewCount,
      flutterApiSurfaceReviewOpenCount: flutterApiSurfaceReviewCoverage.openReviewCount,
      flutterApiSurfaceReviewMissingCount: flutterApiSurfaceReviewCoverage.missingReviewCount,
      flutterApiSurfaceReviewPlaceholderCount: flutterApiSurfaceReviewCoverage.placeholderReviewCount,
      flutterApiSurfaceReviewBlockedCount: flutterApiSurfaceReviewCoverage.blockedReviewCount,
      flutterApiSurfaceReviewStaleCount: flutterApiSurfaceReviewCoverage.staleReviewCount,
      flutterApiSurfaceReviewReadinessItemCount: flutterApiSurfaceReviewReadinessItems.length,
      flutterApiSurfaceReviewGateOk: flutterApiSurfaceReviewGate.ok,
      flutterApiSurfaceReviewGateFailedCount: flutterApiSurfaceReviewGate.failedReviewCount,
      flutterApiSurfaceReviewCoverage,
      flutterMigrationTaskCount: flutterMigration.migrationTasks.length,
      flutterMigrationGapTaskCount: flutterMigration.migrationTasks.filter((item) => item.status === "needs_ohos_mapping").length,
      flutterMigrationReadyTaskCount: flutterMigration.migrationTasks.filter((item) => item.status === "ready_for_validation").length,
      flutterAssignedTaskCount: flutterTaskOwnerCoverage.assignedTaskCount,
      flutterUnassignedTaskCount: flutterTaskOwnerCoverage.unassignedTaskCount,
      flutterPlaceholderTaskOwnerCount: flutterTaskOwnerCoverage.placeholderTaskCount,
      flutterStaleTaskOwnerMappingCount: flutterTaskOwnerCoverage.staleTaskCount,
      flutterTaskOwnerReadinessItemCount: flutterTaskOwnerReadinessItems.length,
      flutterTaskOwnerGateOk: flutterTaskOwnerGate.ok,
      flutterTaskOwnerCoverage,
      flutterEvidenceClosedTaskCount: flutterTaskEvidenceCoverage.closedTaskCount,
      flutterEvidenceOpenTaskCount: flutterTaskEvidenceCoverage.openTaskCount,
      flutterMissingTaskEvidenceCount: flutterTaskEvidenceCoverage.missingTaskEvidenceCount,
      flutterEvidencePlaceholderTaskCount: flutterTaskEvidenceCoverage.placeholderTaskCount,
      flutterEvidenceBlockedTaskCount: flutterTaskEvidenceCoverage.blockedTaskCount,
      flutterStaleTaskEvidenceMappingCount: flutterTaskEvidenceCoverage.staleTaskCount,
      flutterTaskEvidenceReadinessItemCount: flutterTaskEvidenceReadinessItems.length,
      flutterTaskEvidenceGateOk: flutterTaskEvidenceGate.ok,
      flutterTaskEvidenceCoverage,
      flutterTaskReadinessReadyCount: flutterTaskReadinessSummary.readyTaskCount,
      flutterTaskReadinessBlockedCount: flutterTaskReadinessSummary.blockedTaskCount,
      flutterTaskReadinessOwnerReadyCount: flutterTaskReadinessSummary.ownerReadyTaskCount,
      flutterTaskReadinessEvidenceReadyCount: flutterTaskReadinessSummary.evidenceReadyTaskCount,
      flutterTaskReadinessGateOk: flutterTaskReadinessGate.ok,
      flutterTaskReadinessGateFailedCount: flutterTaskReadinessGate.failedTaskCount,
      androidValidationTaskCount: androidValidationTasks.length,
      androidValidationP0TaskCount: androidValidationTasks.filter((item) => item.priority === "P0").length,
      androidValidationP1TaskCount: androidValidationTasks.filter((item) => item.priority === "P1").length,
      androidValidationOpenTaskCount: androidValidationTasks.filter((item) => item.status === "needs_validation_evidence").length,
      androidValidationTaskReadinessReadyCount: androidValidationTaskReadinessSummary.readyTaskCount,
      androidValidationTaskReadinessBlockedCount: androidValidationTaskReadinessSummary.blockedTaskCount,
      androidValidationTaskReadinessOwnerReadyCount: androidValidationTaskReadinessSummary.ownerReadyTaskCount,
      androidValidationTaskReadinessEvidenceReadyCount: androidValidationTaskReadinessSummary.evidenceReadyTaskCount,
      androidValidationTaskReadinessGateOk: androidValidationTaskReadinessGate.ok,
      androidValidationTaskReadinessGateFailedCount: androidValidationTaskReadinessGate.failedTaskCount,
      androidValidationAssignedTaskCount: androidValidationTaskOwnerCoverage.assignedTaskCount,
      androidValidationUnassignedTaskCount: androidValidationTaskOwnerCoverage.unassignedTaskCount,
      androidValidationPlaceholderTaskCount: androidValidationTaskOwnerCoverage.placeholderTaskCount,
      androidValidationStaleTaskOwnerMappingCount: androidValidationTaskOwnerCoverage.staleTaskCount,
      androidValidationTaskOwnerReadinessItemCount: androidValidationTaskOwnerReadinessItems.length,
      androidValidationTaskOwnerGateOk: androidValidationTaskOwnerGate.ok,
      androidValidationTaskOwnerCoverage,
      androidValidationEvidenceClosedTaskCount: androidValidationTaskEvidenceCoverage.closedTaskCount,
      androidValidationEvidenceOpenTaskCount: androidValidationTaskEvidenceCoverage.openTaskCount,
      androidValidationMissingTaskEvidenceCount: androidValidationTaskEvidenceCoverage.missingTaskEvidenceCount,
      androidValidationEvidencePlaceholderTaskCount: androidValidationTaskEvidenceCoverage.placeholderTaskCount,
      androidValidationEvidenceBlockedTaskCount: androidValidationTaskEvidenceCoverage.blockedTaskCount,
      androidValidationStaleTaskEvidenceMappingCount: androidValidationTaskEvidenceCoverage.staleTaskCount,
      androidValidationTaskEvidenceReadinessItemCount: androidValidationTaskEvidenceReadinessItems.length,
      androidValidationTaskEvidenceGateOk: androidValidationTaskEvidenceGate.ok,
      androidValidationTaskEvidenceCoverage,
      reactNativeBridgeUsageCount: reactNativeModules.bridgeUsages.length,
      reactNativeBridgeMethodCount: reactNativeModules.bridgeUsages.filter((item) => item.methodName).length,
      reactNativeBridgeEventCount: reactNativeModules.bridgeUsages.filter((item) => item.eventName).length,
      reactNativeBridgeComponentCount: reactNativeModules.bridgeUsages.filter((item) => item.componentName).length,
      reactNativeNativeModuleCount: reactNativeModules.nativeModules.length,
      reactNativeNativeMethodCount: reactNativeModules.nativeModules.filter((item) => item.methodName).length,
      reactNativeBridgeMappingCount: reactNativeModules.bridgeMappings.length,
      reactNativeBridgeMappingGapCount: reactNativeModules.bridgeMappings.filter((item) => item.reviewRequired).length,
      reactNativeMigrationTaskCount: reactNativeModules.migrationTasks.length,
      reactNativeMigrationGapTaskCount: reactNativeModules.migrationTasks.filter((item) => item.status === "needs_native_evidence").length,
      reactNativeMigrationReadyTaskCount: reactNativeModules.migrationTasks.filter((item) => item.status === "ready_for_harmony_mapping").length,
      reactNativeAssignedTaskCount: reactNativeTaskOwnerCoverage.assignedTaskCount,
      reactNativeUnassignedTaskCount: reactNativeTaskOwnerCoverage.unassignedTaskCount,
      reactNativePlaceholderTaskOwnerCount: reactNativeTaskOwnerCoverage.placeholderTaskCount,
      reactNativeStaleTaskOwnerMappingCount: reactNativeTaskOwnerCoverage.staleTaskCount,
      reactNativeTaskOwnerReadinessItemCount: reactNativeTaskOwnerReadinessItems.length,
      reactNativeTaskOwnerGateOk: reactNativeTaskOwnerGate.ok,
      reactNativeTaskOwnerCoverage,
      reactNativeEvidenceClosedTaskCount: reactNativeTaskEvidenceCoverage.closedTaskCount,
      reactNativeEvidenceOpenTaskCount: reactNativeTaskEvidenceCoverage.openTaskCount,
      reactNativeMissingTaskEvidenceCount: reactNativeTaskEvidenceCoverage.missingTaskEvidenceCount,
      reactNativeEvidencePlaceholderTaskCount: reactNativeTaskEvidenceCoverage.placeholderTaskCount,
      reactNativeEvidenceBlockedTaskCount: reactNativeTaskEvidenceCoverage.blockedTaskCount,
      reactNativeStaleTaskEvidenceMappingCount: reactNativeTaskEvidenceCoverage.staleTaskCount,
      reactNativeTaskEvidenceReadinessItemCount: reactNativeTaskEvidenceReadinessItems.length,
      reactNativeTaskEvidenceGateOk: reactNativeTaskEvidenceGate.ok,
      reactNativeTaskEvidenceCoverage,
      reactNativeTaskReadinessReadyCount: reactNativeTaskReadinessSummary.readyTaskCount,
      reactNativeTaskReadinessBlockedCount: reactNativeTaskReadinessSummary.blockedTaskCount,
      reactNativeTaskReadinessOwnerReadyCount: reactNativeTaskReadinessSummary.ownerReadyTaskCount,
      reactNativeTaskReadinessEvidenceReadyCount: reactNativeTaskReadinessSummary.evidenceReadyTaskCount,
      reactNativeTaskReadinessGateOk: reactNativeTaskReadinessGate.ok,
      reactNativeTaskReadinessGateFailedCount: reactNativeTaskReadinessGate.failedTaskCount,
      arktsApiUsageCount: arktsApiInventory.length,
      arktsPermissionGapCount: arktsPermissionGaps.length,
      arktsPermissionGapAssignedCount: arktsPermissionGapOwnerCoverage.assignedGapCount,
      arktsPermissionGapUnassignedCount: arktsPermissionGapOwnerCoverage.unassignedGapCount,
      arktsPermissionGapPlaceholderOwnerCount: arktsPermissionGapOwnerCoverage.placeholderGapCount,
      arktsPermissionGapStaleOwnerMappingCount: arktsPermissionGapOwnerCoverage.staleGapCount,
      arktsPermissionGapOwnerReadinessItemCount: arktsPermissionGapOwnerReadinessItems.length,
      arktsPermissionGapOwnerGateOk: arktsPermissionGapOwnerGate.ok,
      arktsPermissionGapOwnerCoverage,
      arktsPermissionGapEvidenceClosedCount: arktsPermissionGapEvidenceCoverage.closedGapCount,
      arktsPermissionGapEvidenceOpenCount: arktsPermissionGapEvidenceCoverage.openGapCount,
      arktsPermissionGapMissingEvidenceCount: arktsPermissionGapEvidenceCoverage.missingGapEvidenceCount,
      arktsPermissionGapEvidencePlaceholderCount: arktsPermissionGapEvidenceCoverage.placeholderGapCount,
      arktsPermissionGapEvidenceBlockedCount: arktsPermissionGapEvidenceCoverage.blockedGapCount,
      arktsPermissionGapStaleEvidenceMappingCount: arktsPermissionGapEvidenceCoverage.staleGapCount,
      arktsPermissionGapEvidenceReadinessItemCount: arktsPermissionGapEvidenceReadinessItems.length,
      arktsPermissionGapEvidenceGateOk: arktsPermissionGapEvidenceGate.ok,
      arktsPermissionGapEvidenceCoverage,
      missingPrivacyTopicCount: privacyTopics.missing.length
    },
    permissionStatements,
    sdkInventory,
    sdkRuntimeSignals,
    sdkDisclosureReview,
    dependencyReproducibility,
    projectStructureReadiness,
    devecoBuildLogTasks,
    devecoBuildLogOwnerWorkload,
    devecoBuildLogTaskOwnerReadinessItems,
    devecoBuildLogTaskOwnerGate,
    devecoBuildLogTaskEvidenceReadinessItems,
    devecoBuildLogTaskEvidenceGate,
    devecoBuildLogTaskReadinessGate,
    commercialChecklist,
    accountAuthChecklist,
    sdkOperationalChecklist,
    androidComponents,
    androidDeepLinks,
    androidWebViewSignals,
    androidMapSignals,
    androidLocationSignals,
    androidShareIntents,
    androidNotificationSignals,
    androidProviderBoundaries,
    androidBackgroundTaskSignals,
    androidStorageSignals,
    androidMediaSignals,
    audioMicrophoneSignals,
    networkRequestSignals,
    androidDeviceCapabilitySignals,
    androidSecuritySignals,
    flutterMigration,
    flutterApiSurfaceReviewReadinessItems,
    flutterApiSurfaceReviewGate,
    flutterTaskOwnerReadinessItems,
    flutterTaskOwnerGate,
    flutterTaskEvidenceReadinessItems,
    flutterTaskEvidenceGate,
    flutterTaskReadinessGate,
    androidValidationTasks,
    androidValidationTaskReadinessGate,
    androidValidationTaskOwnerReadinessItems,
    androidValidationTaskOwnerGate,
    androidValidationTaskEvidenceReadinessItems,
    androidValidationTaskEvidenceGate,
    reactNativeModules,
    reactNativeTaskOwnerReadinessItems,
    reactNativeTaskOwnerGate,
    reactNativeTaskEvidenceReadinessItems,
    reactNativeTaskEvidenceGate,
    reactNativeTaskReadinessGate,
    arktsApiInventory,
    arktsPermissionGaps,
    arktsPermissionGapOwnerReadinessItems,
    arktsPermissionGapOwnerGate,
    arktsPermissionGapEvidenceReadinessItems,
    arktsPermissionGapEvidenceGate,
    privacyTopics
  };
}

function buildAndroidValidationTaskOwnersTemplate(report) {
  const tasks = {};
  for (const task of report.androidValidationTasks || []) {
    tasks[task.taskId] = {
      owner: "TODO_OWNER",
      team: "TODO_TEAM",
      status: "active",
      priority: task.priority || "unknown",
      notes: [
        `Generated from materials android validation task: ${task.categoryLabel || task.category || "unknown"}`,
        `target=${task.targetName || "unknown"}`,
        `evidence=${evidenceRef(task.evidence) || "none"}`
      ].join("; ")
    };
  }
  return {
    schemaVersion: TASK_OWNERS_SCHEMA_VERSION,
    generatedAt: report.generatedAt,
    projectPath: report.projectPath,
    taskCount: Object.keys(tasks).length,
    tasks,
    limits: [
      "template is local editable metadata only",
      "TODO_* values are placeholders and do not count as real task ownership",
      "the CLI does not create external tickets, assign real users, write back to the project, run Gradle/DevEco or submit apps"
    ]
  };
}

function buildArktsPermissionGapOwnersTemplate(report) {
  const gaps = {};
  for (const gap of report.arktsPermissionGaps || []) {
    const gapId = gap.gapId || arktsPermissionGapId(gap);
    gaps[gapId] = {
      owner: "TODO_OWNER",
      team: "TODO_TEAM",
      status: "active",
      priority: gap.suggestedPriority || arktsPermissionGapPriority(gap),
      notes: [
        `Generated from ArkTS permission gap: ${gap.category || "unknown"}`,
        `missingPermissions=${(gap.missingPermissions || []).join("|") || "unknown"}`,
        `api=${gap.symbol || gap.module || gap.capability || "unknown"}`,
        `evidence=${evidenceRef(gap.evidence) || "none"}`
      ].join("; ")
    };
  }
  return {
    schemaVersion: ARKTS_PERMISSION_GAP_OWNERS_SCHEMA_VERSION,
    generatedAt: report.generatedAt,
    projectPath: report.projectPath,
    gapCount: Object.keys(gaps).length,
    gaps,
    limits: [
      "template is local editable metadata only",
      "TODO_* values are placeholders and do not count as real ArkTS permission gap ownership",
      "the CLI does not declare permissions, run DevEco/Hvigor, validate runtime permission prompts, prove privacy compliance, sign packages or submit apps"
    ]
  };
}

function buildArktsPermissionGapEvidenceTemplate(report) {
  const gaps = {};
  for (const gap of report.arktsPermissionGaps || []) {
    const gapId = gap.gapId || arktsPermissionGapId(gap);
    gaps[gapId] = {
      status: "open",
      result: "not_run",
      reviewer: "TODO_REVIEWER",
      evidenceRefs: ["TODO_EVIDENCE_REF"],
      notes: [
        `Generated from ArkTS permission gap: ${gap.category || "unknown"}`,
        `missingPermissions=${(gap.missingPermissions || []).join("|") || "unknown"}`,
        `api=${gap.symbol || gap.module || gap.capability || "unknown"}`,
        `sourceEvidence=${evidenceRef(gap.evidence) || "none"}`
      ].join("; ")
    };
  }
  return {
    schemaVersion: ARKTS_PERMISSION_GAP_EVIDENCE_SCHEMA_VERSION,
    generatedAt: report.generatedAt,
    projectPath: report.projectPath,
    gapCount: Object.keys(gaps).length,
    gaps,
    closeRule: {
      status: "done",
      result: "passed",
      requiredFields: ["reviewer", "evidenceRefs"],
      placeholderPattern: "TODO_*"
    },
    limits: [
      "template is local editable closure metadata only",
      "TODO_* values and empty evidenceRefs do not count as real ArkTS permission gap evidence",
      "the CLI does not declare permissions, verify evidence files exist, run DevEco/Hvigor, validate runtime permission prompts, prove privacy compliance, sign packages or submit apps"
    ]
  };
}

function buildAndroidValidationTaskEvidenceTemplate(report) {
  const tasks = {};
  for (const task of report.androidValidationTasks || []) {
    tasks[task.taskId] = {
      status: "open",
      result: "not_run",
      reviewer: "TODO_REVIEWER",
      evidenceRefs: ["TODO_EVIDENCE_REF"],
      notes: [
        `Generated from materials android validation task: ${task.categoryLabel || task.category || "unknown"}`,
        `target=${task.targetName || "unknown"}`,
        `sourceEvidence=${evidenceRef(task.evidence) || "none"}`
      ].join("; ")
    };
  }
  return {
    schemaVersion: TASK_EVIDENCE_SCHEMA_VERSION,
    generatedAt: report.generatedAt,
    projectPath: report.projectPath,
    taskCount: Object.keys(tasks).length,
    tasks,
    closeRule: {
      status: "done",
      result: "passed",
      requiredFields: ["reviewer", "evidenceRefs"],
      placeholderPattern: "TODO_*"
    },
    limits: [
      "template is local editable closure metadata only",
      "TODO_* values and empty evidenceRefs do not count as real validation evidence",
      "the CLI does not verify files exist, run test suites, run Gradle/DevEco, upload evidence, write back tickets or submit apps"
    ]
  };
}

function buildFlutterTaskOwnersTemplate(report) {
  const tasks = {};
  for (const task of report.flutterMigration?.migrationTasks || []) {
    tasks[task.taskId] = {
      owner: "TODO_OWNER",
      team: "TODO_TEAM",
      status: "active",
      priority: task.priority || "unknown",
      notes: [
        `Generated from Flutter migration task: ${task.taskType || "unknown"}`,
        `sourceKey=${task.sourceKey || "unknown"}`,
        `status=${task.status || "unknown"}`,
        `evidence=${evidenceRef(task.evidence) || "none"}`
      ].join("; ")
    };
  }
  return {
    schemaVersion: FLUTTER_TASK_OWNERS_SCHEMA_VERSION,
    generatedAt: report.generatedAt,
    projectPath: report.projectPath,
    taskCount: Object.keys(tasks).length,
    tasks,
    limits: [
      "template is local editable metadata only",
      "TODO_* values are placeholders and do not count as real Flutter task ownership",
      "the CLI does not create external tickets, assign real users, write back to the project, run Flutter, DevEco, Gradle, Metro, Xcode or submit apps"
    ]
  };
}

function buildFlutterTaskEvidenceTemplate(report) {
  const tasks = {};
  for (const task of report.flutterMigration?.migrationTasks || []) {
    tasks[task.taskId] = {
      status: "open",
      result: "not_run",
      reviewer: "TODO_REVIEWER",
      evidenceRefs: ["TODO_EVIDENCE_REF"],
      notes: [
        `Generated from Flutter migration task: ${task.taskType || "unknown"}`,
        `sourceKey=${task.sourceKey || "unknown"}`,
        `status=${task.status || "unknown"}`,
        `sourceEvidence=${evidenceRef(task.evidence) || "none"}`
      ].join("; ")
    };
  }
  return {
    schemaVersion: FLUTTER_TASK_EVIDENCE_SCHEMA_VERSION,
    generatedAt: report.generatedAt,
    projectPath: report.projectPath,
    taskCount: Object.keys(tasks).length,
    tasks,
    closeRule: {
      status: "done",
      result: "passed",
      requiredFields: ["reviewer", "evidenceRefs"],
      placeholderPattern: "TODO_*"
    },
    limits: [
      "template is local editable closure metadata only",
      "TODO_* values and empty evidenceRefs do not count as real Flutter migration evidence",
      "the CLI checks local metadata shape only and does not verify evidence files exist, run Flutter, DevEco, Gradle, Metro, Xcode, create external tickets, write back to the project, sign packages or submit apps"
    ]
  };
}

function buildFlutterApiSurfaceReviewTemplate(report) {
  const reviews = {};
  for (const contract of flutterApiSurfaceReviewRequiredContracts(report.flutterMigration?.channelContracts || [])) {
    reviews[contract.contractId] = {
      status: "open",
      result: "not_run",
      reviewer: "TODO_REVIEWER",
      evidenceRefs: ["TODO_EVIDENCE_REF"],
      permissionConclusion: "TODO_PERMISSION_CONCLUSION",
      privacyConclusion: "TODO_PRIVACY_CONCLUSION",
      thirdPartySdkConclusion: "TODO_THIRD_PARTY_SDK_CONCLUSION",
      storeMaterialConclusion: "TODO_STORE_MATERIAL_CONCLUSION",
      notes: [
        `Generated from Flutter API surface review hint: ${contract.channelType || "unknown"}`,
        `channelName=${contract.channelName || "none"}`,
        `viewType=${contract.viewType || "none"}`,
        `capabilities=${(contract.apiSurfaceCapabilityHints || []).join("|") || "none"}`,
        `privacyTopics=${(contract.apiSurfacePrivacyTopicHints || []).join("|") || "none"}`,
        `sourceEvidence=${evidenceRef(contract.dartEvidence) || "none"}`
      ].join("; ")
    };
  }
  return {
    schemaVersion: FLUTTER_API_SURFACE_REVIEW_SCHEMA_VERSION,
    generatedAt: report.generatedAt,
    projectPath: report.projectPath,
    reviewCount: Object.keys(reviews).length,
    reviews,
    closeRule: {
      status: "done",
      result: "passed",
      requiredFields: ["reviewer", "evidenceRefs", "permissionConclusion", "privacyConclusion"],
      placeholderPattern: "TODO_*"
    },
    limits: [
      "template is local editable API surface review metadata only",
      "TODO_* values and empty evidenceRefs do not count as real permission/privacy review evidence",
      "the CLI checks local metadata shape only and does not prove permission declaration, privacy compliance, runtime validation, signing, app-store readiness or submission success"
    ]
  };
}

function buildReactNativeTaskOwnersTemplate(report) {
  const tasks = {};
  for (const task of report.reactNativeModules?.migrationTasks || []) {
    tasks[task.taskId] = {
      owner: "TODO_OWNER",
      team: "TODO_TEAM",
      status: "active",
      priority: task.priority || "unknown",
      notes: [
        `Generated from React Native migration task: ${task.taskType || "unknown"}`,
        `sourceKey=${task.sourceKey || "unknown"}`,
        `mappingStatus=${task.mappingStatus || "unknown"}`,
        `evidence=${evidenceRef(task.evidence) || "none"}`
      ].join("; ")
    };
  }
  return {
    schemaVersion: REACT_NATIVE_TASK_OWNERS_SCHEMA_VERSION,
    generatedAt: report.generatedAt,
    projectPath: report.projectPath,
    taskCount: Object.keys(tasks).length,
    tasks,
    limits: [
      "template is local editable metadata only",
      "TODO_* values are placeholders and do not count as real React Native task ownership",
      "the CLI does not create external tickets, assign real users, write back to the project, run Metro, Gradle, Xcode, DevEco or submit apps"
    ]
  };
}

function buildReactNativeTaskEvidenceTemplate(report) {
  const tasks = {};
  for (const task of report.reactNativeModules?.migrationTasks || []) {
    tasks[task.taskId] = {
      status: "open",
      result: "not_run",
      reviewer: "TODO_REVIEWER",
      evidenceRefs: ["TODO_EVIDENCE_REF"],
      notes: [
        `Generated from React Native migration task: ${task.taskType || "unknown"}`,
        `sourceKey=${task.sourceKey || "unknown"}`,
        `mappingStatus=${task.mappingStatus || "unknown"}`,
        `sourceEvidence=${evidenceRef(task.evidence) || "none"}`
      ].join("; ")
    };
  }
  return {
    schemaVersion: REACT_NATIVE_TASK_EVIDENCE_SCHEMA_VERSION,
    generatedAt: report.generatedAt,
    projectPath: report.projectPath,
    taskCount: Object.keys(tasks).length,
    tasks,
    closeRule: {
      status: "done",
      result: "passed",
      requiredFields: ["reviewer", "evidenceRefs"],
      placeholderPattern: "TODO_*"
    },
    limits: [
      "template is local editable closure metadata only",
      "TODO_* values and empty evidenceRefs do not count as real React Native migration evidence",
      "the CLI checks local metadata shape only and does not verify evidence files exist, run Metro, Gradle, Xcode, DevEco, create external tickets, write back to the project, sign packages or submit apps"
    ]
  };
}

function buildDevEcoBuildLogTaskOwnersTemplate(report) {
  const tasks = {};
  for (const task of report.devecoBuildLogTasks || []) {
    tasks[task.taskId] = {
      owner: "TODO_OWNER",
      team: "TODO_TEAM",
      status: "active",
      priority: task.priority || "unknown",
      notes: [
        `Generated from DevEco/Hvigor build-log task: ${task.sourceIssueType || "unknown"}`,
        `ownerLane=${task.ownerLane || "unknown"}`,
        `sourceIssueCount=${task.sourceIssueCount || 1}`,
        `evidence=${evidenceRef(task.evidence) || "none"}`
      ].join("; ")
    };
  }
  return {
    schemaVersion: DEVECO_BUILD_LOG_TASK_OWNERS_SCHEMA_VERSION,
    generatedAt: report.generatedAt,
    projectPath: report.projectPath,
    taskCount: Object.keys(tasks).length,
    tasks,
    limits: [
      "template is local editable metadata only",
      "TODO_* values are placeholders and do not count as real build-log task ownership",
      "the CLI does not run DevEco Studio or Hvigor, create external tickets, assign real users, write back to the project, sign packages or submit apps"
    ]
  };
}

function buildDevEcoBuildLogTaskEvidenceTemplate(report) {
  const tasks = {};
  for (const task of report.devecoBuildLogTasks || []) {
    tasks[task.taskId] = {
      status: "open",
      result: "not_run",
      reviewer: "TODO_REVIEWER",
      evidenceRefs: ["TODO_EVIDENCE_REF"],
      notes: [
        `Generated from DevEco/Hvigor build-log task: ${task.sourceIssueType || "unknown"}`,
        `triageOrder=${task.triageOrder ?? "unknown"}`,
        `firstFailure=${task.isFirstFailure === true}`,
        `blockedByTaskId=${task.blockedByTaskId || "none"}`,
        `evidence=${evidenceRef(task.evidence) || "none"}`
      ].join("; ")
    };
  }
  return {
    schemaVersion: DEVECO_BUILD_LOG_TASK_EVIDENCE_SCHEMA_VERSION,
    generatedAt: report.generatedAt,
    projectPath: report.projectPath,
    taskCount: Object.keys(tasks).length,
    tasks,
    closeRule: {
      status: "done",
      result: "passed",
      requiredFields: ["reviewer", "evidenceRefs"],
      placeholderPattern: "TODO_*"
    },
    limits: [
      "template is local editable closure metadata only",
      "TODO_* values and empty evidenceRefs do not count as real build-log repair evidence",
      "the CLI checks local metadata shape only and does not verify evidence files exist, run DevEco Studio, run Hvigor, create external tickets, write back to the project, sign packages or submit apps"
    ]
  };
}

async function loadAndroidValidationTaskOwners(taskOwnersPath, options = {}) {
  let content;
  try {
    content = await fs.readFile(taskOwnersPath, "utf-8");
  } catch (error) {
    throw new Error(`invalid android validation task owners: ${taskOwnersPath}: ${error.message}`);
  }

  let payload;
  try {
    payload = JSON.parse(content);
  } catch (error) {
    throw new Error(`invalid android validation task owners: ${taskOwnersPath}: JSON parse failed: ${error.message}`);
  }

  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new Error(`invalid android validation task owners: ${taskOwnersPath}: expected task owners object`);
  }
  validateAndroidValidationMetadataSchema({
    payload,
    metadataPath: taskOwnersPath,
    expectedSchemaVersion: TASK_OWNERS_SCHEMA_VERSION,
    label: "android validation task owners"
  });
  const projectPath = validateAndroidValidationMetadataProjectPath({
    payload,
    metadataPath: taskOwnersPath,
    expectedProjectPath: options.expectedProjectPath,
    label: "android validation task owners"
  });
  if (!payload.tasks || typeof payload.tasks !== "object" || Array.isArray(payload.tasks)) {
    throw new Error(`invalid android validation task owners: ${taskOwnersPath}: tasks must be an object`);
  }

  const tasks = new Map();
  for (const [taskId, metadata] of Object.entries(payload.tasks)) {
    const normalizedTaskId = normalizeAndroidValidationMetadataTaskId({
      taskId,
      metadataPath: taskOwnersPath,
      label: "android validation task owners",
      tasks
    });
    if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) {
      throw new Error(`invalid android validation task owners: ${taskOwnersPath}: task ${normalizedTaskId} must be an object`);
    }
    const normalized = {};
    for (const field of TASK_OWNER_FIELDS) {
      const hasField = Object.prototype.hasOwnProperty.call(metadata, field);
      if (!hasField) continue;
      const value = metadata[field];
      if (typeof value !== "string") {
        throw new Error(`invalid android validation task owners: ${taskOwnersPath}: task ${normalizedTaskId}.${field} must be a string`);
      }
      const normalizedValue = value.trim();
      if (normalizedValue === "") continue;
      normalized[field] = normalizedValue;
    }
    if (normalized.status && !TASK_OWNER_STATUSES.has(normalized.status)) {
      throw new Error(`invalid android validation task owners: ${taskOwnersPath}: task ${normalizedTaskId}.status must be one of ${Array.from(TASK_OWNER_STATUSES).join(", ")}`);
    }
    if (normalized.priority && !TASK_OWNER_PRIORITIES.has(normalized.priority)) {
      throw new Error(`invalid android validation task owners: ${taskOwnersPath}: task ${normalizedTaskId}.priority must be one of ${Array.from(TASK_OWNER_PRIORITIES).join(", ")}`);
    }
    tasks.set(normalizedTaskId, normalized);
  }

  return { taskOwnersPath, projectPath, tasks };
}

async function loadDevEcoBuildLogTaskOwners(taskOwnersPath, options = {}) {
  let content;
  try {
    content = await fs.readFile(taskOwnersPath, "utf-8");
  } catch (error) {
    throw new Error(`invalid DevEco/Hvigor build-log task owners: ${taskOwnersPath}: ${error.message}`);
  }

  let payload;
  try {
    payload = JSON.parse(content);
  } catch (error) {
    throw new Error(`invalid DevEco/Hvigor build-log task owners: ${taskOwnersPath}: JSON parse failed: ${error.message}`);
  }

  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new Error(`invalid DevEco/Hvigor build-log task owners: ${taskOwnersPath}: expected task owners object`);
  }
  validateAndroidValidationMetadataSchema({
    payload,
    metadataPath: taskOwnersPath,
    expectedSchemaVersion: DEVECO_BUILD_LOG_TASK_OWNERS_SCHEMA_VERSION,
    label: "DevEco/Hvigor build-log task owners"
  });
  const projectPath = validateAndroidValidationMetadataProjectPath({
    payload,
    metadataPath: taskOwnersPath,
    expectedProjectPath: options.expectedProjectPath,
    label: "DevEco/Hvigor build-log task owners"
  });
  if (!payload.tasks || typeof payload.tasks !== "object" || Array.isArray(payload.tasks)) {
    throw new Error(`invalid DevEco/Hvigor build-log task owners: ${taskOwnersPath}: tasks must be an object`);
  }

  const tasks = new Map();
  for (const [taskId, metadata] of Object.entries(payload.tasks)) {
    const normalizedTaskId = normalizeAndroidValidationMetadataTaskId({
      taskId,
      metadataPath: taskOwnersPath,
      label: "DevEco/Hvigor build-log task owners",
      tasks
    });
    if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) {
      throw new Error(`invalid DevEco/Hvigor build-log task owners: ${taskOwnersPath}: task ${normalizedTaskId} must be an object`);
    }
    const normalized = {};
    for (const field of TASK_OWNER_FIELDS) {
      const hasField = Object.prototype.hasOwnProperty.call(metadata, field);
      if (!hasField) continue;
      const value = metadata[field];
      if (typeof value !== "string") {
        throw new Error(`invalid DevEco/Hvigor build-log task owners: ${taskOwnersPath}: task ${normalizedTaskId}.${field} must be a string`);
      }
      const normalizedValue = value.trim();
      if (normalizedValue === "") continue;
      normalized[field] = normalizedValue;
    }
    if (normalized.status && !TASK_OWNER_STATUSES.has(normalized.status)) {
      throw new Error(`invalid DevEco/Hvigor build-log task owners: ${taskOwnersPath}: task ${normalizedTaskId}.status must be one of ${Array.from(TASK_OWNER_STATUSES).join(", ")}`);
    }
    if (normalized.priority && !TASK_OWNER_PRIORITIES.has(normalized.priority)) {
      throw new Error(`invalid DevEco/Hvigor build-log task owners: ${taskOwnersPath}: task ${normalizedTaskId}.priority must be one of ${Array.from(TASK_OWNER_PRIORITIES).join(", ")}`);
    }
    tasks.set(normalizedTaskId, normalized);
  }

  return { taskOwnersPath, projectPath, tasks };
}

async function loadReactNativeTaskOwners(taskOwnersPath, options = {}) {
  let content;
  try {
    content = await fs.readFile(taskOwnersPath, "utf-8");
  } catch (error) {
    throw new Error(`invalid React Native task owners: ${taskOwnersPath}: ${error.message}`);
  }

  let payload;
  try {
    payload = JSON.parse(content);
  } catch (error) {
    throw new Error(`invalid React Native task owners: ${taskOwnersPath}: JSON parse failed: ${error.message}`);
  }

  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new Error(`invalid React Native task owners: ${taskOwnersPath}: expected task owners object`);
  }
  validateAndroidValidationMetadataSchema({
    payload,
    metadataPath: taskOwnersPath,
    expectedSchemaVersion: REACT_NATIVE_TASK_OWNERS_SCHEMA_VERSION,
    label: "React Native task owners"
  });
  const projectPath = validateAndroidValidationMetadataProjectPath({
    payload,
    metadataPath: taskOwnersPath,
    expectedProjectPath: options.expectedProjectPath,
    label: "React Native task owners"
  });
  if (!payload.tasks || typeof payload.tasks !== "object" || Array.isArray(payload.tasks)) {
    throw new Error(`invalid React Native task owners: ${taskOwnersPath}: tasks must be an object`);
  }

  const tasks = new Map();
  for (const [taskId, metadata] of Object.entries(payload.tasks)) {
    const normalizedTaskId = normalizeAndroidValidationMetadataTaskId({
      taskId,
      metadataPath: taskOwnersPath,
      label: "React Native task owners",
      tasks
    });
    if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) {
      throw new Error(`invalid React Native task owners: ${taskOwnersPath}: task ${normalizedTaskId} must be an object`);
    }
    const normalized = {};
    for (const field of TASK_OWNER_FIELDS) {
      const hasField = Object.prototype.hasOwnProperty.call(metadata, field);
      if (!hasField) continue;
      const value = metadata[field];
      if (typeof value !== "string") {
        throw new Error(`invalid React Native task owners: ${taskOwnersPath}: task ${normalizedTaskId}.${field} must be a string`);
      }
      const normalizedValue = value.trim();
      if (normalizedValue === "") continue;
      normalized[field] = normalizedValue;
    }
    if (normalized.status && !TASK_OWNER_STATUSES.has(normalized.status)) {
      throw new Error(`invalid React Native task owners: ${taskOwnersPath}: task ${normalizedTaskId}.status must be one of ${Array.from(TASK_OWNER_STATUSES).join(", ")}`);
    }
    if (normalized.priority && !TASK_OWNER_PRIORITIES.has(normalized.priority)) {
      throw new Error(`invalid React Native task owners: ${taskOwnersPath}: task ${normalizedTaskId}.priority must be one of ${Array.from(TASK_OWNER_PRIORITIES).join(", ")}`);
    }
    tasks.set(normalizedTaskId, normalized);
  }

  return { taskOwnersPath, projectPath, tasks };
}

async function loadFlutterTaskOwners(taskOwnersPath, options = {}) {
  let content;
  try {
    content = await fs.readFile(taskOwnersPath, "utf-8");
  } catch (error) {
    throw new Error(`invalid Flutter task owners: ${taskOwnersPath}: ${error.message}`);
  }

  let payload;
  try {
    payload = JSON.parse(content);
  } catch (error) {
    throw new Error(`invalid Flutter task owners: ${taskOwnersPath}: JSON parse failed: ${error.message}`);
  }

  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new Error(`invalid Flutter task owners: ${taskOwnersPath}: expected task owners object`);
  }
  validateAndroidValidationMetadataSchema({
    payload,
    metadataPath: taskOwnersPath,
    expectedSchemaVersion: FLUTTER_TASK_OWNERS_SCHEMA_VERSION,
    label: "Flutter task owners"
  });
  const projectPath = validateAndroidValidationMetadataProjectPath({
    payload,
    metadataPath: taskOwnersPath,
    expectedProjectPath: options.expectedProjectPath,
    label: "Flutter task owners"
  });
  if (!payload.tasks || typeof payload.tasks !== "object" || Array.isArray(payload.tasks)) {
    throw new Error(`invalid Flutter task owners: ${taskOwnersPath}: tasks must be an object`);
  }

  const tasks = new Map();
  for (const [taskId, metadata] of Object.entries(payload.tasks)) {
    const normalizedTaskId = normalizeAndroidValidationMetadataTaskId({
      taskId,
      metadataPath: taskOwnersPath,
      label: "Flutter task owners",
      tasks
    });
    if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) {
      throw new Error(`invalid Flutter task owners: ${taskOwnersPath}: task ${normalizedTaskId} must be an object`);
    }
    const normalized = {};
    for (const field of TASK_OWNER_FIELDS) {
      const hasField = Object.prototype.hasOwnProperty.call(metadata, field);
      if (!hasField) continue;
      const value = metadata[field];
      if (typeof value !== "string") {
        throw new Error(`invalid Flutter task owners: ${taskOwnersPath}: task ${normalizedTaskId}.${field} must be a string`);
      }
      const normalizedValue = value.trim();
      if (normalizedValue === "") continue;
      normalized[field] = normalizedValue;
    }
    if (normalized.status && !TASK_OWNER_STATUSES.has(normalized.status)) {
      throw new Error(`invalid Flutter task owners: ${taskOwnersPath}: task ${normalizedTaskId}.status must be one of ${Array.from(TASK_OWNER_STATUSES).join(", ")}`);
    }
    if (normalized.priority && !TASK_OWNER_PRIORITIES.has(normalized.priority)) {
      throw new Error(`invalid Flutter task owners: ${taskOwnersPath}: task ${normalizedTaskId}.priority must be one of ${Array.from(TASK_OWNER_PRIORITIES).join(", ")}`);
    }
    tasks.set(normalizedTaskId, normalized);
  }

  return { taskOwnersPath, projectPath, tasks };
}

async function loadArktsPermissionGapOwners(gapOwnersPath, options = {}) {
  let content;
  try {
    content = await fs.readFile(gapOwnersPath, "utf-8");
  } catch (error) {
    throw new Error(`invalid ArkTS permission gap owners: ${gapOwnersPath}: ${error.message}`);
  }

  let payload;
  try {
    payload = JSON.parse(content);
  } catch (error) {
    throw new Error(`invalid ArkTS permission gap owners: ${gapOwnersPath}: JSON parse failed: ${error.message}`);
  }

  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new Error(`invalid ArkTS permission gap owners: ${gapOwnersPath}: expected gap owners object`);
  }
  validateAndroidValidationMetadataSchema({
    payload,
    metadataPath: gapOwnersPath,
    expectedSchemaVersion: ARKTS_PERMISSION_GAP_OWNERS_SCHEMA_VERSION,
    label: "ArkTS permission gap owners"
  });
  const projectPath = validateAndroidValidationMetadataProjectPath({
    payload,
    metadataPath: gapOwnersPath,
    expectedProjectPath: options.expectedProjectPath,
    label: "ArkTS permission gap owners"
  });
  if (!payload.gaps || typeof payload.gaps !== "object" || Array.isArray(payload.gaps)) {
    throw new Error(`invalid ArkTS permission gap owners: ${gapOwnersPath}: gaps must be an object`);
  }

  const gaps = new Map();
  for (const [gapId, metadata] of Object.entries(payload.gaps)) {
    const normalizedGapId = normalizeAndroidValidationMetadataTaskId({
      taskId: gapId,
      metadataPath: gapOwnersPath,
      label: "ArkTS permission gap owners",
      tasks: gaps
    });
    if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) {
      throw new Error(`invalid ArkTS permission gap owners: ${gapOwnersPath}: gap ${normalizedGapId} must be an object`);
    }
    const normalized = {};
    for (const field of TASK_OWNER_FIELDS) {
      const hasField = Object.prototype.hasOwnProperty.call(metadata, field);
      if (!hasField) continue;
      const value = metadata[field];
      if (typeof value !== "string") {
        throw new Error(`invalid ArkTS permission gap owners: ${gapOwnersPath}: gap ${normalizedGapId}.${field} must be a string`);
      }
      const normalizedValue = value.trim();
      if (normalizedValue === "") continue;
      normalized[field] = normalizedValue;
    }
    if (normalized.status && !TASK_OWNER_STATUSES.has(normalized.status)) {
      throw new Error(`invalid ArkTS permission gap owners: ${gapOwnersPath}: gap ${normalizedGapId}.status must be one of ${Array.from(TASK_OWNER_STATUSES).join(", ")}`);
    }
    if (normalized.priority && !TASK_OWNER_PRIORITIES.has(normalized.priority)) {
      throw new Error(`invalid ArkTS permission gap owners: ${gapOwnersPath}: gap ${normalizedGapId}.priority must be one of ${Array.from(TASK_OWNER_PRIORITIES).join(", ")}`);
    }
    gaps.set(normalizedGapId, normalized);
  }

  return { gapOwnersPath, projectPath, gaps };
}

async function loadArktsPermissionGapEvidence(gapEvidencePath, options = {}) {
  let content;
  try {
    content = await fs.readFile(gapEvidencePath, "utf-8");
  } catch (error) {
    throw new Error(`invalid ArkTS permission gap evidence: ${gapEvidencePath}: ${error.message}`);
  }

  let payload;
  try {
    payload = JSON.parse(content);
  } catch (error) {
    throw new Error(`invalid ArkTS permission gap evidence: ${gapEvidencePath}: JSON parse failed: ${error.message}`);
  }

  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new Error(`invalid ArkTS permission gap evidence: ${gapEvidencePath}: expected gap evidence object`);
  }
  validateAndroidValidationMetadataSchema({
    payload,
    metadataPath: gapEvidencePath,
    expectedSchemaVersion: ARKTS_PERMISSION_GAP_EVIDENCE_SCHEMA_VERSION,
    label: "ArkTS permission gap evidence"
  });
  const projectPath = validateAndroidValidationMetadataProjectPath({
    payload,
    metadataPath: gapEvidencePath,
    expectedProjectPath: options.expectedProjectPath,
    label: "ArkTS permission gap evidence"
  });
  if (!payload.gaps || typeof payload.gaps !== "object" || Array.isArray(payload.gaps)) {
    throw new Error(`invalid ArkTS permission gap evidence: ${gapEvidencePath}: gaps must be an object`);
  }

  const gaps = new Map();
  for (const [gapId, metadata] of Object.entries(payload.gaps)) {
    const normalizedGapId = normalizeAndroidValidationMetadataTaskId({
      taskId: gapId,
      metadataPath: gapEvidencePath,
      label: "ArkTS permission gap evidence",
      tasks: gaps
    });
    if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) {
      throw new Error(`invalid ArkTS permission gap evidence: ${gapEvidencePath}: gap ${normalizedGapId} must be an object`);
    }
    const normalized = {};
    for (const field of TASK_EVIDENCE_FIELDS) {
      const hasField = Object.prototype.hasOwnProperty.call(metadata, field);
      if (!hasField) continue;
      const value = metadata[field];
      if (typeof value !== "string") {
        throw new Error(`invalid ArkTS permission gap evidence: ${gapEvidencePath}: gap ${normalizedGapId}.${field} must be a string`);
      }
      const normalizedValue = value.trim();
      if (normalizedValue === "") continue;
      normalized[field] = normalizedValue;
    }
    if (Object.prototype.hasOwnProperty.call(metadata, "evidenceRefs")) {
      if (!Array.isArray(metadata.evidenceRefs)) {
        throw new Error(`invalid ArkTS permission gap evidence: ${gapEvidencePath}: gap ${normalizedGapId}.evidenceRefs must be an array`);
      }
      normalized.evidenceRefs = metadata.evidenceRefs.map((value, index) => {
        if (typeof value !== "string") {
          throw new Error(`invalid ArkTS permission gap evidence: ${gapEvidencePath}: gap ${normalizedGapId}.evidenceRefs[${index}] must be a string`);
        }
        const normalizedValue = value.trim();
        if (normalizedValue) {
          validateArktsPermissionGapEvidenceRef({
            evidenceRef: normalizedValue,
            metadataPath: gapEvidencePath,
            gapId: normalizedGapId,
            index,
            expectedProjectPath: options.expectedProjectPath
          });
        }
        return normalizedValue;
      }).filter(Boolean);
    }
    if (normalized.status && !TASK_EVIDENCE_STATUSES.has(normalized.status)) {
      throw new Error(`invalid ArkTS permission gap evidence: ${gapEvidencePath}: gap ${normalizedGapId}.status must be one of ${Array.from(TASK_EVIDENCE_STATUSES).join(", ")}`);
    }
    if (normalized.result && !TASK_EVIDENCE_RESULTS.has(normalized.result)) {
      throw new Error(`invalid ArkTS permission gap evidence: ${gapEvidencePath}: gap ${normalizedGapId}.result must be one of ${Array.from(TASK_EVIDENCE_RESULTS).join(", ")}`);
    }
    gaps.set(normalizedGapId, normalized);
  }

  return { gapEvidencePath, projectPath, gaps };
}

async function loadFlutterTaskEvidence(taskEvidencePath, options = {}) {
  let content;
  try {
    content = await fs.readFile(taskEvidencePath, "utf-8");
  } catch (error) {
    throw new Error(`invalid Flutter task evidence: ${taskEvidencePath}: ${error.message}`);
  }

  let payload;
  try {
    payload = JSON.parse(content);
  } catch (error) {
    throw new Error(`invalid Flutter task evidence: ${taskEvidencePath}: JSON parse failed: ${error.message}`);
  }

  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new Error(`invalid Flutter task evidence: ${taskEvidencePath}: expected task evidence object`);
  }
  validateAndroidValidationMetadataSchema({
    payload,
    metadataPath: taskEvidencePath,
    expectedSchemaVersion: FLUTTER_TASK_EVIDENCE_SCHEMA_VERSION,
    label: "Flutter task evidence"
  });
  const projectPath = validateAndroidValidationMetadataProjectPath({
    payload,
    metadataPath: taskEvidencePath,
    expectedProjectPath: options.expectedProjectPath,
    label: "Flutter task evidence"
  });
  if (!payload.tasks || typeof payload.tasks !== "object" || Array.isArray(payload.tasks)) {
    throw new Error(`invalid Flutter task evidence: ${taskEvidencePath}: tasks must be an object`);
  }

  const tasks = new Map();
  for (const [taskId, metadata] of Object.entries(payload.tasks)) {
    const normalizedTaskId = normalizeAndroidValidationMetadataTaskId({
      taskId,
      metadataPath: taskEvidencePath,
      label: "Flutter task evidence",
      tasks
    });
    if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) {
      throw new Error(`invalid Flutter task evidence: ${taskEvidencePath}: task ${normalizedTaskId} must be an object`);
    }
    const normalized = {};
    for (const field of TASK_EVIDENCE_FIELDS) {
      const hasField = Object.prototype.hasOwnProperty.call(metadata, field);
      if (!hasField) continue;
      const value = metadata[field];
      if (typeof value !== "string") {
        throw new Error(`invalid Flutter task evidence: ${taskEvidencePath}: task ${normalizedTaskId}.${field} must be a string`);
      }
      const normalizedValue = value.trim();
      if (normalizedValue === "") continue;
      normalized[field] = normalizedValue;
    }
    if (Object.prototype.hasOwnProperty.call(metadata, "evidenceRefs")) {
      if (!Array.isArray(metadata.evidenceRefs)) {
        throw new Error(`invalid Flutter task evidence: ${taskEvidencePath}: task ${normalizedTaskId}.evidenceRefs must be an array`);
      }
      normalized.evidenceRefs = metadata.evidenceRefs.map((value, index) => {
        if (typeof value !== "string") {
          throw new Error(`invalid Flutter task evidence: ${taskEvidencePath}: task ${normalizedTaskId}.evidenceRefs[${index}] must be a string`);
        }
        const normalizedValue = value.trim();
        if (normalizedValue) {
          validateFlutterTaskEvidenceRef({
            evidenceRef: normalizedValue,
            metadataPath: taskEvidencePath,
            taskId: normalizedTaskId,
            index,
            expectedProjectPath: options.expectedProjectPath
          });
        }
        return normalizedValue;
      }).filter(Boolean);
    }
    if (normalized.status && !TASK_EVIDENCE_STATUSES.has(normalized.status)) {
      throw new Error(`invalid Flutter task evidence: ${taskEvidencePath}: task ${normalizedTaskId}.status must be one of ${Array.from(TASK_EVIDENCE_STATUSES).join(", ")}`);
    }
    if (normalized.result && !TASK_EVIDENCE_RESULTS.has(normalized.result)) {
      throw new Error(`invalid Flutter task evidence: ${taskEvidencePath}: task ${normalizedTaskId}.result must be one of ${Array.from(TASK_EVIDENCE_RESULTS).join(", ")}`);
    }
    tasks.set(normalizedTaskId, normalized);
  }

  return { taskEvidencePath, projectPath, tasks };
}

async function loadFlutterApiSurfaceReview(reviewPath, options = {}) {
  let content;
  try {
    content = await fs.readFile(reviewPath, "utf-8");
  } catch (error) {
    throw new Error(`invalid Flutter API surface review: ${reviewPath}: ${error.message}`);
  }

  let payload;
  try {
    payload = JSON.parse(content);
  } catch (error) {
    throw new Error(`invalid Flutter API surface review: ${reviewPath}: JSON parse failed: ${error.message}`);
  }

  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new Error(`invalid Flutter API surface review: ${reviewPath}: expected review object`);
  }
  validateAndroidValidationMetadataSchema({
    payload,
    metadataPath: reviewPath,
    expectedSchemaVersion: FLUTTER_API_SURFACE_REVIEW_SCHEMA_VERSION,
    label: "Flutter API surface review"
  });
  const projectPath = validateAndroidValidationMetadataProjectPath({
    payload,
    metadataPath: reviewPath,
    expectedProjectPath: options.expectedProjectPath,
    label: "Flutter API surface review"
  });
  if (!payload.reviews || typeof payload.reviews !== "object" || Array.isArray(payload.reviews)) {
    throw new Error(`invalid Flutter API surface review: ${reviewPath}: reviews must be an object`);
  }

  const reviews = new Map();
  for (const [contractId, metadata] of Object.entries(payload.reviews)) {
    const normalizedContractId = normalizeAndroidValidationMetadataTaskId({
      taskId: contractId,
      metadataPath: reviewPath,
      label: "Flutter API surface review",
      tasks: reviews
    });
    if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) {
      throw new Error(`invalid Flutter API surface review: ${reviewPath}: review ${normalizedContractId} must be an object`);
    }
    const normalized = {};
    for (const field of FLUTTER_API_SURFACE_REVIEW_FIELDS) {
      const hasField = Object.prototype.hasOwnProperty.call(metadata, field);
      if (!hasField) continue;
      const value = metadata[field];
      if (typeof value !== "string") {
        throw new Error(`invalid Flutter API surface review: ${reviewPath}: review ${normalizedContractId}.${field} must be a string`);
      }
      const normalizedValue = value.trim();
      if (normalizedValue === "") continue;
      normalized[field] = normalizedValue;
    }
    if (Object.prototype.hasOwnProperty.call(metadata, "evidenceRefs")) {
      if (!Array.isArray(metadata.evidenceRefs)) {
        throw new Error(`invalid Flutter API surface review: ${reviewPath}: review ${normalizedContractId}.evidenceRefs must be an array`);
      }
      normalized.evidenceRefs = metadata.evidenceRefs.map((value, index) => {
        if (typeof value !== "string") {
          throw new Error(`invalid Flutter API surface review: ${reviewPath}: review ${normalizedContractId}.evidenceRefs[${index}] must be a string`);
        }
        const normalizedValue = value.trim();
        if (normalizedValue) {
          validateFlutterApiSurfaceReviewRef({
            evidenceRef: normalizedValue,
            metadataPath: reviewPath,
            contractId: normalizedContractId,
            index,
            expectedProjectPath: options.expectedProjectPath
          });
        }
        return normalizedValue;
      }).filter(Boolean);
    }
    if (normalized.status && !TASK_EVIDENCE_STATUSES.has(normalized.status)) {
      throw new Error(`invalid Flutter API surface review: ${reviewPath}: review ${normalizedContractId}.status must be one of ${Array.from(TASK_EVIDENCE_STATUSES).join(", ")}`);
    }
    if (normalized.result && !TASK_EVIDENCE_RESULTS.has(normalized.result)) {
      throw new Error(`invalid Flutter API surface review: ${reviewPath}: review ${normalizedContractId}.result must be one of ${Array.from(TASK_EVIDENCE_RESULTS).join(", ")}`);
    }
    reviews.set(normalizedContractId, normalized);
  }

  return { reviewPath, projectPath, reviews };
}

async function loadAndroidValidationTaskEvidence(taskEvidencePath, options = {}) {
  let content;
  try {
    content = await fs.readFile(taskEvidencePath, "utf-8");
  } catch (error) {
    throw new Error(`invalid android validation task evidence: ${taskEvidencePath}: ${error.message}`);
  }

  let payload;
  try {
    payload = JSON.parse(content);
  } catch (error) {
    throw new Error(`invalid android validation task evidence: ${taskEvidencePath}: JSON parse failed: ${error.message}`);
  }

  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new Error(`invalid android validation task evidence: ${taskEvidencePath}: expected task evidence object`);
  }
  validateAndroidValidationMetadataSchema({
    payload,
    metadataPath: taskEvidencePath,
    expectedSchemaVersion: TASK_EVIDENCE_SCHEMA_VERSION,
    label: "android validation task evidence"
  });
  const projectPath = validateAndroidValidationMetadataProjectPath({
    payload,
    metadataPath: taskEvidencePath,
    expectedProjectPath: options.expectedProjectPath,
    label: "android validation task evidence"
  });
  if (!payload.tasks || typeof payload.tasks !== "object" || Array.isArray(payload.tasks)) {
    throw new Error(`invalid android validation task evidence: ${taskEvidencePath}: tasks must be an object`);
  }

  const tasks = new Map();
  for (const [taskId, metadata] of Object.entries(payload.tasks)) {
    const normalizedTaskId = normalizeAndroidValidationMetadataTaskId({
      taskId,
      metadataPath: taskEvidencePath,
      label: "android validation task evidence",
      tasks
    });
    if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) {
      throw new Error(`invalid android validation task evidence: ${taskEvidencePath}: task ${normalizedTaskId} must be an object`);
    }
    const normalized = {};
    for (const field of TASK_EVIDENCE_FIELDS) {
      const hasField = Object.prototype.hasOwnProperty.call(metadata, field);
      if (!hasField) continue;
      const value = metadata[field];
      if (typeof value !== "string") {
        throw new Error(`invalid android validation task evidence: ${taskEvidencePath}: task ${normalizedTaskId}.${field} must be a string`);
      }
      const normalizedValue = value.trim();
      if (normalizedValue === "") continue;
      normalized[field] = normalizedValue;
    }
    if (Object.prototype.hasOwnProperty.call(metadata, "evidenceRefs")) {
      if (!Array.isArray(metadata.evidenceRefs)) {
        throw new Error(`invalid android validation task evidence: ${taskEvidencePath}: task ${normalizedTaskId}.evidenceRefs must be an array`);
      }
      normalized.evidenceRefs = metadata.evidenceRefs.map((value, index) => {
        if (typeof value !== "string") {
          throw new Error(`invalid android validation task evidence: ${taskEvidencePath}: task ${normalizedTaskId}.evidenceRefs[${index}] must be a string`);
        }
        const normalizedValue = value.trim();
        if (normalizedValue) {
          validateAndroidValidationTaskEvidenceRef({
            evidenceRef: normalizedValue,
            metadataPath: taskEvidencePath,
            taskId: normalizedTaskId,
            index,
            expectedProjectPath: options.expectedProjectPath
          });
        }
        return normalizedValue;
      }).filter(Boolean);
    }
    if (normalized.status && !TASK_EVIDENCE_STATUSES.has(normalized.status)) {
      throw new Error(`invalid android validation task evidence: ${taskEvidencePath}: task ${normalizedTaskId}.status must be one of ${Array.from(TASK_EVIDENCE_STATUSES).join(", ")}`);
    }
    if (normalized.result && !TASK_EVIDENCE_RESULTS.has(normalized.result)) {
      throw new Error(`invalid android validation task evidence: ${taskEvidencePath}: task ${normalizedTaskId}.result must be one of ${Array.from(TASK_EVIDENCE_RESULTS).join(", ")}`);
    }
    tasks.set(normalizedTaskId, normalized);
  }

  return { taskEvidencePath, projectPath, tasks };
}

async function loadDevEcoBuildLogTaskEvidence(taskEvidencePath, options = {}) {
  let content;
  try {
    content = await fs.readFile(taskEvidencePath, "utf-8");
  } catch (error) {
    throw new Error(`invalid DevEco/Hvigor build-log task evidence: ${taskEvidencePath}: ${error.message}`);
  }

  let payload;
  try {
    payload = JSON.parse(content);
  } catch (error) {
    throw new Error(`invalid DevEco/Hvigor build-log task evidence: ${taskEvidencePath}: JSON parse failed: ${error.message}`);
  }

  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new Error(`invalid DevEco/Hvigor build-log task evidence: ${taskEvidencePath}: expected task evidence object`);
  }
  validateAndroidValidationMetadataSchema({
    payload,
    metadataPath: taskEvidencePath,
    expectedSchemaVersion: DEVECO_BUILD_LOG_TASK_EVIDENCE_SCHEMA_VERSION,
    label: "DevEco/Hvigor build-log task evidence"
  });
  const projectPath = validateAndroidValidationMetadataProjectPath({
    payload,
    metadataPath: taskEvidencePath,
    expectedProjectPath: options.expectedProjectPath,
    label: "DevEco/Hvigor build-log task evidence"
  });
  if (!payload.tasks || typeof payload.tasks !== "object" || Array.isArray(payload.tasks)) {
    throw new Error(`invalid DevEco/Hvigor build-log task evidence: ${taskEvidencePath}: tasks must be an object`);
  }

  const tasks = new Map();
  for (const [taskId, metadata] of Object.entries(payload.tasks)) {
    const normalizedTaskId = normalizeAndroidValidationMetadataTaskId({
      taskId,
      metadataPath: taskEvidencePath,
      label: "DevEco/Hvigor build-log task evidence",
      tasks
    });
    if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) {
      throw new Error(`invalid DevEco/Hvigor build-log task evidence: ${taskEvidencePath}: task ${normalizedTaskId} must be an object`);
    }
    const normalized = {};
    for (const field of TASK_EVIDENCE_FIELDS) {
      const hasField = Object.prototype.hasOwnProperty.call(metadata, field);
      if (!hasField) continue;
      const value = metadata[field];
      if (typeof value !== "string") {
        throw new Error(`invalid DevEco/Hvigor build-log task evidence: ${taskEvidencePath}: task ${normalizedTaskId}.${field} must be a string`);
      }
      const normalizedValue = value.trim();
      if (normalizedValue === "") continue;
      normalized[field] = normalizedValue;
    }
    if (Object.prototype.hasOwnProperty.call(metadata, "evidenceRefs")) {
      if (!Array.isArray(metadata.evidenceRefs)) {
        throw new Error(`invalid DevEco/Hvigor build-log task evidence: ${taskEvidencePath}: task ${normalizedTaskId}.evidenceRefs must be an array`);
      }
      normalized.evidenceRefs = metadata.evidenceRefs.map((value, index) => {
        if (typeof value !== "string") {
          throw new Error(`invalid DevEco/Hvigor build-log task evidence: ${taskEvidencePath}: task ${normalizedTaskId}.evidenceRefs[${index}] must be a string`);
        }
        const normalizedValue = value.trim();
        if (normalizedValue) {
          validateDevEcoBuildLogTaskEvidenceRef({
            evidenceRef: normalizedValue,
            metadataPath: taskEvidencePath,
            taskId: normalizedTaskId,
            index,
            expectedProjectPath: options.expectedProjectPath
          });
        }
        return normalizedValue;
      }).filter(Boolean);
    }
    if (normalized.status && !TASK_EVIDENCE_STATUSES.has(normalized.status)) {
      throw new Error(`invalid DevEco/Hvigor build-log task evidence: ${taskEvidencePath}: task ${normalizedTaskId}.status must be one of ${Array.from(TASK_EVIDENCE_STATUSES).join(", ")}`);
    }
    if (normalized.result && !TASK_EVIDENCE_RESULTS.has(normalized.result)) {
      throw new Error(`invalid DevEco/Hvigor build-log task evidence: ${taskEvidencePath}: task ${normalizedTaskId}.result must be one of ${Array.from(TASK_EVIDENCE_RESULTS).join(", ")}`);
    }
    tasks.set(normalizedTaskId, normalized);
  }

  return { taskEvidencePath, projectPath, tasks };
}

async function loadReactNativeTaskEvidence(taskEvidencePath, options = {}) {
  let content;
  try {
    content = await fs.readFile(taskEvidencePath, "utf-8");
  } catch (error) {
    throw new Error(`invalid React Native task evidence: ${taskEvidencePath}: ${error.message}`);
  }

  let payload;
  try {
    payload = JSON.parse(content);
  } catch (error) {
    throw new Error(`invalid React Native task evidence: ${taskEvidencePath}: JSON parse failed: ${error.message}`);
  }

  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new Error(`invalid React Native task evidence: ${taskEvidencePath}: expected task evidence object`);
  }
  validateAndroidValidationMetadataSchema({
    payload,
    metadataPath: taskEvidencePath,
    expectedSchemaVersion: REACT_NATIVE_TASK_EVIDENCE_SCHEMA_VERSION,
    label: "React Native task evidence"
  });
  const projectPath = validateAndroidValidationMetadataProjectPath({
    payload,
    metadataPath: taskEvidencePath,
    expectedProjectPath: options.expectedProjectPath,
    label: "React Native task evidence"
  });
  if (!payload.tasks || typeof payload.tasks !== "object" || Array.isArray(payload.tasks)) {
    throw new Error(`invalid React Native task evidence: ${taskEvidencePath}: tasks must be an object`);
  }

  const tasks = new Map();
  for (const [taskId, metadata] of Object.entries(payload.tasks)) {
    const normalizedTaskId = normalizeAndroidValidationMetadataTaskId({
      taskId,
      metadataPath: taskEvidencePath,
      label: "React Native task evidence",
      tasks
    });
    if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) {
      throw new Error(`invalid React Native task evidence: ${taskEvidencePath}: task ${normalizedTaskId} must be an object`);
    }
    const normalized = {};
    for (const field of TASK_EVIDENCE_FIELDS) {
      const hasField = Object.prototype.hasOwnProperty.call(metadata, field);
      if (!hasField) continue;
      const value = metadata[field];
      if (typeof value !== "string") {
        throw new Error(`invalid React Native task evidence: ${taskEvidencePath}: task ${normalizedTaskId}.${field} must be a string`);
      }
      const normalizedValue = value.trim();
      if (normalizedValue === "") continue;
      normalized[field] = normalizedValue;
    }
    if (Object.prototype.hasOwnProperty.call(metadata, "evidenceRefs")) {
      if (!Array.isArray(metadata.evidenceRefs)) {
        throw new Error(`invalid React Native task evidence: ${taskEvidencePath}: task ${normalizedTaskId}.evidenceRefs must be an array`);
      }
      normalized.evidenceRefs = metadata.evidenceRefs.map((value, index) => {
        if (typeof value !== "string") {
          throw new Error(`invalid React Native task evidence: ${taskEvidencePath}: task ${normalizedTaskId}.evidenceRefs[${index}] must be a string`);
        }
        const normalizedValue = value.trim();
        if (normalizedValue) {
          validateReactNativeTaskEvidenceRef({
            evidenceRef: normalizedValue,
            metadataPath: taskEvidencePath,
            taskId: normalizedTaskId,
            index,
            expectedProjectPath: options.expectedProjectPath
          });
        }
        return normalizedValue;
      }).filter(Boolean);
    }
    if (normalized.status && !TASK_EVIDENCE_STATUSES.has(normalized.status)) {
      throw new Error(`invalid React Native task evidence: ${taskEvidencePath}: task ${normalizedTaskId}.status must be one of ${Array.from(TASK_EVIDENCE_STATUSES).join(", ")}`);
    }
    if (normalized.result && !TASK_EVIDENCE_RESULTS.has(normalized.result)) {
      throw new Error(`invalid React Native task evidence: ${taskEvidencePath}: task ${normalizedTaskId}.result must be one of ${Array.from(TASK_EVIDENCE_RESULTS).join(", ")}`);
    }
    tasks.set(normalizedTaskId, normalized);
  }

  return { taskEvidencePath, projectPath, tasks };
}

function validateAndroidValidationMetadataSchema({
  payload,
  metadataPath,
  expectedSchemaVersion,
  label
}) {
  if (payload.schemaVersion !== expectedSchemaVersion) {
    throw new Error(`invalid ${label}: ${metadataPath}: schemaVersion must be ${expectedSchemaVersion}`);
  }
}

function validateAndroidValidationMetadataProjectPath({
  payload,
  metadataPath,
  expectedProjectPath,
  label
}) {
  if (!expectedProjectPath) return null;
  if (typeof payload.projectPath !== "string") {
    throw new Error(`invalid ${label}: ${metadataPath}: projectPath must be a string`);
  }
  const rawProjectPath = payload.projectPath.trim();
  if (!rawProjectPath) {
    throw new Error(`invalid ${label}: ${metadataPath}: projectPath must be a string`);
  }
  const normalizedProjectPath = normalizeLocalPathForComparison(rawProjectPath);
  const normalizedExpectedProjectPath = normalizeLocalPathForComparison(expectedProjectPath);
  if (!normalizedProjectPath) {
    throw new Error(`invalid ${label}: ${metadataPath}: projectPath must be a string`);
  }
  if (normalizedProjectPath !== normalizedExpectedProjectPath) {
    throw new Error(`invalid ${label}: ${metadataPath}: projectPath must match current project`);
  }
  return normalizedProjectPath;
}

function normalizeLocalPathForComparison(value) {
  const normalized = path.resolve(value);
  return process.platform === "win32" ? normalized.toLowerCase() : normalized;
}

function validateAndroidValidationTaskEvidenceRef({
  evidenceRef,
  metadataPath,
  taskId,
  index,
  expectedProjectPath
}) {
  if (!expectedProjectPath || isTaskEvidenceRefPlaceholder(evidenceRef)) return;
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(evidenceRef)) {
    throw new Error(`invalid android validation task evidence: ${metadataPath}: task ${taskId}.evidenceRefs[${index}] must be a relative project path`);
  }
  const evidencePath = evidenceRef.split("#")[0].trim();
  if (!evidencePath || path.isAbsolute(evidencePath) || (process.platform === "win32" && /^[a-zA-Z]:/.test(evidencePath))) {
    throw new Error(`invalid android validation task evidence: ${metadataPath}: task ${taskId}.evidenceRefs[${index}] must be a relative project path`);
  }
  const projectRoot = normalizeLocalPathForComparison(expectedProjectPath);
  const resolvedEvidencePath = normalizeLocalPathForComparison(path.resolve(expectedProjectPath, evidencePath));
  if (!isSameOrInsidePath(projectRoot, resolvedEvidencePath)) {
    throw new Error(`invalid android validation task evidence: ${metadataPath}: task ${taskId}.evidenceRefs[${index}] must stay within current project`);
  }
}

function validateDevEcoBuildLogTaskEvidenceRef({
  evidenceRef,
  metadataPath,
  taskId,
  index,
  expectedProjectPath
}) {
  if (!expectedProjectPath || isTaskEvidenceRefPlaceholder(evidenceRef)) return;
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(evidenceRef)) {
    throw new Error(`invalid DevEco/Hvigor build-log task evidence: ${metadataPath}: task ${taskId}.evidenceRefs[${index}] must be a relative project path`);
  }
  const evidencePath = evidenceRef.split("#")[0].trim();
  if (!evidencePath || path.isAbsolute(evidencePath) || (process.platform === "win32" && /^[a-zA-Z]:/.test(evidencePath))) {
    throw new Error(`invalid DevEco/Hvigor build-log task evidence: ${metadataPath}: task ${taskId}.evidenceRefs[${index}] must be a relative project path`);
  }
  const projectRoot = normalizeLocalPathForComparison(expectedProjectPath);
  const resolvedEvidencePath = normalizeLocalPathForComparison(path.resolve(expectedProjectPath, evidencePath));
  if (!isSameOrInsidePath(projectRoot, resolvedEvidencePath)) {
    throw new Error(`invalid DevEco/Hvigor build-log task evidence: ${metadataPath}: task ${taskId}.evidenceRefs[${index}] must stay within current project`);
  }
}

function validateReactNativeTaskEvidenceRef({
  evidenceRef,
  metadataPath,
  taskId,
  index,
  expectedProjectPath
}) {
  if (!expectedProjectPath || isTaskEvidenceRefPlaceholder(evidenceRef)) return;
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(evidenceRef)) {
    throw new Error(`invalid React Native task evidence: ${metadataPath}: task ${taskId}.evidenceRefs[${index}] must be a relative project path`);
  }
  const evidencePath = evidenceRef.split("#")[0].trim();
  if (!evidencePath || path.isAbsolute(evidencePath) || (process.platform === "win32" && /^[a-zA-Z]:/.test(evidencePath))) {
    throw new Error(`invalid React Native task evidence: ${metadataPath}: task ${taskId}.evidenceRefs[${index}] must be a relative project path`);
  }
  const projectRoot = normalizeLocalPathForComparison(expectedProjectPath);
  const resolvedEvidencePath = normalizeLocalPathForComparison(path.resolve(expectedProjectPath, evidencePath));
  if (!isSameOrInsidePath(projectRoot, resolvedEvidencePath)) {
    throw new Error(`invalid React Native task evidence: ${metadataPath}: task ${taskId}.evidenceRefs[${index}] must stay within current project`);
  }
}

function validateFlutterTaskEvidenceRef({
  evidenceRef,
  metadataPath,
  taskId,
  index,
  expectedProjectPath
}) {
  if (!expectedProjectPath || isTaskEvidenceRefPlaceholder(evidenceRef)) return;
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(evidenceRef)) {
    throw new Error(`invalid Flutter task evidence: ${metadataPath}: task ${taskId}.evidenceRefs[${index}] must be a relative project path`);
  }
  const evidencePath = evidenceRef.split("#")[0].trim();
  if (!evidencePath || path.isAbsolute(evidencePath) || (process.platform === "win32" && /^[a-zA-Z]:/.test(evidencePath))) {
    throw new Error(`invalid Flutter task evidence: ${metadataPath}: task ${taskId}.evidenceRefs[${index}] must be a relative project path`);
  }
  const projectRoot = normalizeLocalPathForComparison(expectedProjectPath);
  const resolvedEvidencePath = normalizeLocalPathForComparison(path.resolve(expectedProjectPath, evidencePath));
  if (!isSameOrInsidePath(projectRoot, resolvedEvidencePath)) {
    throw new Error(`invalid Flutter task evidence: ${metadataPath}: task ${taskId}.evidenceRefs[${index}] must stay within current project`);
  }
}

function validateArktsPermissionGapEvidenceRef({
  evidenceRef,
  metadataPath,
  gapId,
  index,
  expectedProjectPath
}) {
  if (!expectedProjectPath || isTaskEvidenceRefPlaceholder(evidenceRef)) return;
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(evidenceRef)) {
    throw new Error(`invalid ArkTS permission gap evidence: ${metadataPath}: gap ${gapId}.evidenceRefs[${index}] must be a relative project path`);
  }
  const evidencePath = evidenceRef.split("#")[0].trim();
  if (!evidencePath || path.isAbsolute(evidencePath) || (process.platform === "win32" && /^[a-zA-Z]:/.test(evidencePath))) {
    throw new Error(`invalid ArkTS permission gap evidence: ${metadataPath}: gap ${gapId}.evidenceRefs[${index}] must be a relative project path`);
  }
  const projectRoot = normalizeLocalPathForComparison(expectedProjectPath);
  const resolvedEvidencePath = normalizeLocalPathForComparison(path.resolve(expectedProjectPath, evidencePath));
  if (!isSameOrInsidePath(projectRoot, resolvedEvidencePath)) {
    throw new Error(`invalid ArkTS permission gap evidence: ${metadataPath}: gap ${gapId}.evidenceRefs[${index}] must stay within current project`);
  }
}

function validateFlutterApiSurfaceReviewRef({
  evidenceRef,
  metadataPath,
  contractId,
  index,
  expectedProjectPath
}) {
  if (!expectedProjectPath || isTaskEvidenceRefPlaceholder(evidenceRef)) return;
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(evidenceRef)) {
    throw new Error(`invalid Flutter API surface review: ${metadataPath}: review ${contractId}.evidenceRefs[${index}] must be a relative project path`);
  }
  const evidencePath = evidenceRef.split("#")[0].trim();
  if (!evidencePath || path.isAbsolute(evidencePath) || (process.platform === "win32" && /^[a-zA-Z]:/.test(evidencePath))) {
    throw new Error(`invalid Flutter API surface review: ${metadataPath}: review ${contractId}.evidenceRefs[${index}] must be a relative project path`);
  }
  const projectRoot = normalizeLocalPathForComparison(expectedProjectPath);
  const resolvedEvidencePath = normalizeLocalPathForComparison(path.resolve(expectedProjectPath, evidencePath));
  if (!isSameOrInsidePath(projectRoot, resolvedEvidencePath)) {
    throw new Error(`invalid Flutter API surface review: ${metadataPath}: review ${contractId}.evidenceRefs[${index}] must stay within current project`);
  }
}

function isSameOrInsidePath(rootPath, candidatePath) {
  const relative = path.relative(rootPath, candidatePath);
  return relative === "" || (!relative.startsWith("..") && !path.isAbsolute(relative));
}

function normalizeAndroidValidationMetadataTaskId({
  taskId,
  metadataPath,
  label,
  tasks
}) {
  const normalizedTaskId = taskId.trim();
  if (!normalizedTaskId) {
    throw new Error(`invalid ${label}: ${metadataPath}: task id must not be blank`);
  }
  if (tasks.has(normalizedTaskId)) {
    throw new Error(`invalid ${label}: ${metadataPath}: duplicate task id after trimming: ${normalizedTaskId}`);
  }
  return normalizedTaskId;
}

function applyAndroidValidationTaskOwners(tasks, taskOwners) {
  if (!taskOwners) return;
  for (const task of tasks) {
    task.ownership = androidValidationTaskOwnershipFor(task.taskId, taskOwners);
  }
}

function applyFlutterTaskOwners(tasks, taskOwners) {
  if (!taskOwners) return;
  for (const task of tasks) {
    task.ownership = flutterTaskOwnershipFor(task.taskId, taskOwners);
  }
}

function applyFlutterTaskEvidence(tasks, taskEvidence) {
  if (!taskEvidence) return;
  for (const task of tasks) {
    task.evidenceClosure = flutterTaskEvidenceFor(task.taskId, taskEvidence);
  }
}

function applyFlutterApiSurfaceReview(contracts, reviewMetadata) {
  if (!reviewMetadata) return;
  for (const contract of contracts) {
    contract.apiSurfaceReviewClosure = flutterApiSurfaceReviewClosureFor(contract.contractId, reviewMetadata);
  }
}

function applyArktsPermissionGapOwners(gaps, gapOwners) {
  if (!gapOwners) return;
  for (const gap of gaps) {
    gap.ownership = arktsPermissionGapOwnershipFor(gap.gapId, gapOwners);
  }
}

function applyArktsPermissionGapEvidence(gaps, gapEvidence) {
  if (!gapEvidence) return;
  for (const gap of gaps) {
    gap.evidenceClosure = arktsPermissionGapEvidenceFor(gap.gapId, gapEvidence);
  }
}

function syncFlutterApiSurfaceReviewToMigrationTasks(tasks, contracts) {
  const contractById = new Map((contracts || []).map((contract) => [contract.contractId, contract]));
  for (const task of tasks || []) {
    const contract = contractById.get(task.channelContractId);
    if (!contract) continue;
    task.apiSurfaceReviewRequired = flutterApiSurfaceReviewRequired(contract);
    task.apiSurfaceReviewClosure = contract.apiSurfaceReviewClosure || {};
  }
}

function applyReactNativeTaskOwners(tasks, taskOwners) {
  if (!taskOwners) return;
  for (const task of tasks) {
    task.ownership = reactNativeTaskOwnershipFor(task.taskId, taskOwners);
  }
}

function applyReactNativeTaskEvidence(tasks, taskEvidence) {
  if (!taskEvidence) return;
  for (const task of tasks) {
    task.evidenceClosure = reactNativeTaskEvidenceFor(task.taskId, taskEvidence);
  }
}

function applyDevEcoBuildLogTaskOwners(tasks, taskOwners) {
  if (!taskOwners) return;
  for (const task of tasks) {
    task.ownership = devEcoBuildLogTaskOwnershipFor(task.taskId, taskOwners);
  }
}

function applyDevEcoBuildLogTaskEvidence(tasks, taskEvidence) {
  if (!taskEvidence) return;
  for (const task of tasks) {
    task.evidenceClosure = devEcoBuildLogTaskEvidenceFor(task.taskId, taskEvidence);
  }
}

function applyAndroidValidationTaskEvidence(tasks, taskEvidence) {
  if (!taskEvidence) return;
  for (const task of tasks) {
    task.evidenceClosure = androidValidationTaskEvidenceFor(task.taskId, taskEvidence);
  }
}

function summarizeDevEcoBuildLogTaskOwnerCoverage(tasks, taskOwners, ownerCoverageEnabled = false) {
  if (!taskOwners) {
    return {
      taskOwnersPath: null,
      assignedTaskCount: 0,
      unassignedTaskCount: ownerCoverageEnabled ? tasks.length : 0,
      unassignedTaskIds: ownerCoverageEnabled ? tasks.map((task) => task.taskId).sort() : [],
      placeholderTaskCount: 0,
      placeholderTaskIds: [],
      staleTaskCount: 0,
      staleTaskIds: [],
      byStatus: {},
      byPriority: {}
    };
  }

  const assigned = tasks.filter((task) => task.ownership && task.ownership.assignmentReady);
  const unassigned = tasks.filter((task) => !task.ownership || !task.ownership.assignmentReady);
  const placeholder = tasks.filter((task) => task.ownership && task.ownership.placeholder);
  const currentTaskIds = new Set(tasks.map((task) => task.taskId));
  const staleTaskIds = Array.from(taskOwners.tasks.keys()).filter((taskId) => !currentTaskIds.has(taskId)).sort();
  return {
    taskOwnersPath: taskOwners.taskOwnersPath,
    assignedTaskCount: assigned.length,
    unassignedTaskCount: unassigned.length,
    unassignedTaskIds: unassigned.map((task) => task.taskId).sort(),
    placeholderTaskCount: placeholder.length,
    placeholderTaskIds: placeholder.map((task) => task.taskId).sort(),
    staleTaskCount: staleTaskIds.length,
    staleTaskIds,
    byStatus: countTaskOwnership(assigned, "status"),
    byPriority: countTaskOwnership(assigned, "priority")
  };
}

function buildDevEcoBuildLogTaskOwnerGate({ enabled, taskOwnersPath, tasks, ownerCoverage }) {
  const scope = "deveco_build_log_task_owner_readiness";
  if (!enabled) {
    return {
      enabled: false,
      scope,
      ok: true,
      missingTaskOwnersPath: false,
      failedTaskCount: 0,
      unassignedTaskCount: 0,
      unassignedTaskIds: [],
      placeholderTaskCount: 0,
      placeholderTaskIds: [],
      staleTaskCount: 0,
      staleTaskIds: [],
      failedTaskIds: []
    };
  }

  const missingTaskOwnersPath = !taskOwnersPath;
  const allTaskIds = tasks.map((task) => task.taskId).sort();
  const unassignedTaskIds = missingTaskOwnersPath ? allTaskIds : (ownerCoverage.unassignedTaskIds || []);
  const placeholderTaskIds = ownerCoverage.placeholderTaskIds || [];
  const staleTaskIds = ownerCoverage.staleTaskIds || [];
  const failedTaskIds = Array.from(new Set([
    ...unassignedTaskIds,
    ...placeholderTaskIds,
    ...staleTaskIds
  ])).sort();
  return {
    enabled: true,
    scope,
    ok: !missingTaskOwnersPath && failedTaskIds.length === 0,
    missingTaskOwnersPath,
    failedTaskCount: failedTaskIds.length,
    unassignedTaskCount: unassignedTaskIds.length,
    unassignedTaskIds,
    placeholderTaskCount: placeholderTaskIds.length,
    placeholderTaskIds,
    staleTaskCount: staleTaskIds.length,
    staleTaskIds,
    failedTaskIds
  };
}

function buildDevEcoBuildLogTaskOwnerReadinessItems({ enabled, taskOwnersPath, taskOwners, tasks }) {
  const items = [];
  if (!enabled) return items;

  if (!taskOwnersPath) {
    for (const task of tasks) {
      items.push(devEcoBuildLogTaskOwnerReadinessItem({
        type: "missing_task_owners_file",
        task,
        reason: "未提供 build-log task owners 文件，无法确认该 DevEco/Hvigor 构建日志修复任务是否已有真实负责人。",
        action: "先用 materials --build-log-task-owners-template 生成模板，再为该 taskId 填入真实 owner/team。"
      }));
    }
    return items.sort(compareDevEcoBuildLogTaskOwnerReadinessItems);
  }

  for (const task of tasks) {
    const ownership = task.ownership || {};
    if (ownership.assignmentReady && !ownership.placeholder) continue;
    const placeholder = Boolean(ownership.placeholder);
    const missingFields = taskOwnerMissingFieldsFromOwnership(ownership);
    items.push(devEcoBuildLogTaskOwnerReadinessItem({
      type: placeholder ? "placeholder_owner" : "unassigned_task",
      task,
      reason: placeholder
        ? `owner/team 仍是模板占位：${ownership.placeholderFields.join("、")}`
        : `当前 DevEco/Hvigor 构建日志修复任务存在，但 build-log task owners 文件缺少真实 ${missingFields.join("、")}。`,
      action: placeholder
        ? "把 TODO_* 占位替换为真实 owner/team，必要时补 status/priority/notes。"
        : `在 build-log task owners 文件 tasks 中补充该 taskId 的真实 ${missingFields.join("、")}。`
    }));
  }

  const currentTaskIds = new Set(tasks.map((task) => task.taskId));
  if (taskOwners) {
    for (const [taskId, metadata] of taskOwners.tasks.entries()) {
      if (currentTaskIds.has(taskId)) continue;
      items.push({
        recordType: "deveco_build_log_task_owner_readiness_item",
        handoffId: devEcoBuildLogTaskOwnerReadinessHandoffId("stale_task_owner_mapping", taskId),
        type: "stale_task_owner_mapping",
        taskId,
        category: null,
        categoryLabel: null,
        sourceIssueType: null,
        taskType: null,
        title: null,
        priority: null,
        status: null,
        ownerRole: null,
        ownerLane: null,
        primaryOwnerRole: null,
        triageOrder: null,
        evidenceRef: null,
        suggestedPriority: metadata.priority || "unknown",
        ownerMatched: true,
        ownerAssignmentReady: false,
        ownerPlaceholder: taskOwnerPlaceholderFields(metadata).length > 0,
        ownerPlaceholderFields: taskOwnerPlaceholderFields(metadata),
        owner: metadata.owner || null,
        team: metadata.team || null,
        taskOwnerStatus: metadata.status || null,
        taskOwnerPriority: metadata.priority || null,
        notes: metadata.notes || null,
        reason: "build-log task owners 文件包含当前 materials 报告中不存在的 taskId。",
        action: "删除该 stale 映射，或重新生成 build-log task owners 模板后迁移真实负责人信息。"
      });
    }
  }

  return items.sort(compareDevEcoBuildLogTaskOwnerReadinessItems);
}

function summarizeDevEcoBuildLogTaskEvidenceCoverage(tasks, taskEvidence, evidenceCoverageEnabled = false) {
  return summarizeAndroidValidationTaskEvidenceCoverage(tasks, taskEvidence, evidenceCoverageEnabled);
}

function buildDevEcoBuildLogTaskEvidenceGate({ enabled, taskEvidencePath, tasks, evidenceCoverage }) {
  const scope = "deveco_build_log_task_evidence_closure";
  if (!enabled) {
    return {
      enabled: false,
      scope,
      ok: true,
      missingTaskEvidencePath: false,
      failedTaskCount: 0,
      openTaskCount: 0,
      openTaskIds: [],
      missingTaskEvidenceCount: 0,
      missingTaskEvidenceIds: [],
      placeholderTaskCount: 0,
      placeholderTaskIds: [],
      blockedTaskCount: 0,
      blockedTaskIds: [],
      staleTaskCount: 0,
      staleTaskIds: [],
      failedTaskIds: []
    };
  }

  const missingTaskEvidencePath = !taskEvidencePath;
  const allTaskIds = tasks.map((task) => task.taskId).sort();
  const openTaskIds = missingTaskEvidencePath ? allTaskIds : (evidenceCoverage.openTaskIds || []);
  const missingTaskEvidenceIds = missingTaskEvidencePath ? allTaskIds : (evidenceCoverage.missingTaskEvidenceIds || []);
  const placeholderTaskIds = evidenceCoverage.placeholderTaskIds || [];
  const blockedTaskIds = evidenceCoverage.blockedTaskIds || [];
  const staleTaskIds = evidenceCoverage.staleTaskIds || [];
  const failedTaskIds = Array.from(new Set([
    ...openTaskIds,
    ...staleTaskIds
  ])).sort();
  return {
    enabled: true,
    scope,
    ok: !missingTaskEvidencePath && failedTaskIds.length === 0,
    missingTaskEvidencePath,
    failedTaskCount: failedTaskIds.length,
    openTaskCount: openTaskIds.length,
    openTaskIds,
    missingTaskEvidenceCount: missingTaskEvidencePath ? allTaskIds.length : (evidenceCoverage.missingTaskEvidenceCount || 0),
    missingTaskEvidenceIds,
    placeholderTaskCount: evidenceCoverage.placeholderTaskCount || 0,
    placeholderTaskIds,
    blockedTaskCount: evidenceCoverage.blockedTaskCount || 0,
    blockedTaskIds,
    staleTaskCount: staleTaskIds.length,
    staleTaskIds,
    failedTaskIds
  };
}

function summarizeDevEcoBuildLogTaskReadiness(tasks) {
  const list = Array.isArray(tasks) ? tasks : [];
  const snapshots = buildDevEcoBuildLogTaskReadinessSnapshots(list);
  const ownerReady = snapshots.filter((item) => item.ownerReady);
  const evidenceReady = snapshots.filter((item) => item.evidenceReady);
  const triageDependencyGap = snapshots.filter((item) => item.readinessState === "triage_dependency_gap");
  const triageDependencyBlockerTaskIds = uniqueSorted(triageDependencyGap.map((item) => item.blockedByTaskId).filter(Boolean));
  return {
    ownerReadyTaskCount: ownerReady.length,
    evidenceReadyTaskCount: evidenceReady.length,
    readyTaskCount: snapshots.filter((item) => item.readyForRepairReview).length,
    blockedTaskCount: snapshots.filter((item) => item.readinessState === "blocked").length,
    ownerGapTaskCount: snapshots.filter((item) => item.readinessState === "owner_gap").length,
    evidenceGapTaskCount: snapshots.filter((item) => item.readinessState === "evidence_gap").length,
    triageDependencyGapTaskCount: triageDependencyGap.length,
    triageDependencyBlockerTaskCount: triageDependencyBlockerTaskIds.length,
    ownerAndEvidenceGapTaskCount: snapshots.filter((item) => item.readinessState === "owner_and_evidence_gaps").length,
    notReadyTaskCount: snapshots.filter((item) => item.readinessState !== "ready_for_repair_review").length
  };
}

function buildDevEcoBuildLogTaskReadinessGate({
  enabled,
  taskOwnersPath,
  taskEvidencePath,
  tasks,
  readinessSummary
}) {
  const scope = "deveco_build_log_task_repair_readiness";
  if (!enabled) {
    return {
      enabled: false,
      scope,
      ok: true,
      missingTaskOwnersPath: false,
      missingTaskEvidencePath: false,
      readyTaskCount: 0,
      readyTaskIds: [],
      failedTaskCount: 0,
      blockedTaskCount: 0,
      blockedTaskIds: [],
      ownerGapTaskCount: 0,
      ownerGapTaskIds: [],
      evidenceGapTaskCount: 0,
      evidenceGapTaskIds: [],
      triageDependencyGapTaskCount: 0,
      triageDependencyGapTaskIds: [],
      triageDependencyBlockerTaskIds: [],
      ownerAndEvidenceGapTaskCount: 0,
      ownerAndEvidenceGapTaskIds: [],
      failedTaskIds: []
    };
  }

  const list = Array.isArray(tasks) ? tasks : [];
  const snapshots = buildDevEcoBuildLogTaskReadinessSnapshots(list);
  const failed = snapshots.filter((item) => !item.readyForRepairReview);
  const taskIdsByState = (state) => snapshots.filter((item) => item.readinessState === state).map((item) => item.taskId).sort();
  const readyTaskIds = snapshots.filter((item) => item.readyForRepairReview).map((item) => item.taskId).sort();
  const failedTaskIds = failed.map((item) => item.taskId).sort();
  const triageDependencyGap = snapshots.filter((item) => item.readinessState === "triage_dependency_gap");
  const triageDependencyGapTaskIds = triageDependencyGap.map((item) => item.taskId).sort();
  const triageDependencyBlockerTaskIds = uniqueSorted(triageDependencyGap.map((item) => item.blockedByTaskId).filter(Boolean));
  const missingTaskOwnersPath = list.length > 0 && !taskOwnersPath;
  const missingTaskEvidencePath = list.length > 0 && !taskEvidencePath;
  return {
    enabled: true,
    scope,
    ok: !missingTaskOwnersPath && !missingTaskEvidencePath && failedTaskIds.length === 0,
    missingTaskOwnersPath,
    missingTaskEvidencePath,
    readyTaskCount: readinessSummary?.readyTaskCount || 0,
    readyTaskIds,
    failedTaskCount: failedTaskIds.length,
    blockedTaskCount: readinessSummary?.blockedTaskCount || 0,
    blockedTaskIds: taskIdsByState("blocked"),
    ownerGapTaskCount: readinessSummary?.ownerGapTaskCount || 0,
    ownerGapTaskIds: taskIdsByState("owner_gap"),
    evidenceGapTaskCount: readinessSummary?.evidenceGapTaskCount || 0,
    evidenceGapTaskIds: taskIdsByState("evidence_gap"),
    triageDependencyGapTaskCount: readinessSummary?.triageDependencyGapTaskCount || 0,
    triageDependencyGapTaskIds,
    triageDependencyBlockerTaskIds,
    ownerAndEvidenceGapTaskCount: readinessSummary?.ownerAndEvidenceGapTaskCount || 0,
    ownerAndEvidenceGapTaskIds: taskIdsByState("owner_and_evidence_gaps"),
    failedTaskIds
  };
}

function uniqueSorted(items) {
  const list = Array.isArray(items) ? items : [];
  return Array.from(new Set(list.filter((item) => typeof item === "string" && item))).sort();
}

function buildDevEcoBuildLogTaskReadinessSnapshots(tasks) {
  const list = Array.isArray(tasks) ? tasks : [];
  const snapshots = list.map(devEcoBuildLogTaskReadinessSnapshot);
  const byTaskId = new Map(snapshots.map((item) => [item.taskId, item]));
  const memo = new Map();

  const resolve = (snapshot, seen = new Set()) => {
    if (!snapshot) return null;
    if (memo.has(snapshot.taskId)) return memo.get(snapshot.taskId);
    const nextSeen = new Set(seen);
    nextSeen.add(snapshot.taskId);
    let triageDependencyReady = true;
    let triageDependencyReadinessState = null;
    if (snapshot.blockedByTaskId) {
      const dependency = byTaskId.get(snapshot.blockedByTaskId);
      if (!dependency || nextSeen.has(snapshot.blockedByTaskId)) {
        triageDependencyReady = false;
        triageDependencyReadinessState = dependency ? "cyclic_dependency" : "missing_dependency_task";
      } else {
        const dependencySnapshot = resolve(dependency, nextSeen);
        triageDependencyReady = dependencySnapshot?.readyForRepairReview === true;
        triageDependencyReadinessState = dependencySnapshot?.readinessState || "not_ready";
      }
    }
    const triageDependencyGap = snapshot.ownerReady && snapshot.evidenceReady && !triageDependencyReady;
    const readyForRepairReview = snapshot.ownerReady && snapshot.evidenceReady && triageDependencyReady;
    const readinessState = devEcoBuildLogTaskReadinessState({
      taskAssignmentReady: snapshot.taskAssignmentReady,
      taskClosureReady: snapshot.taskClosureReady,
      ownerBlocked: snapshot.ownerBlocked,
      evidenceBlocked: snapshot.evidenceBlocked,
      triageDependencyGap,
      readyForRepairReview
    });
    const resolved = {
      ...snapshot,
      triageDependencyReady,
      triageDependencyGap,
      triageDependencyReadinessState,
      readyForRepairReview,
      readinessState
    };
    memo.set(snapshot.taskId, resolved);
    return resolved;
  };

  return snapshots.map((snapshot) => resolve(snapshot)).filter(Boolean);
}

function devEcoBuildLogTaskReadinessSnapshot(task) {
  const ownership = task?.ownership || {};
  const evidenceClosure = task?.evidenceClosure || {};
  const taskAssignmentReady = ownership.assignmentReady === true;
  const taskClosureReady = evidenceClosure.closureReady === true;
  const ownerBlocked = ownership.status === "blocked";
  const evidenceBlocked = evidenceClosure.blocked === true;
  const ownerReady = taskAssignmentReady && !ownerBlocked;
  const evidenceReady = taskClosureReady && !evidenceBlocked;
  const readyForRepairReview = ownerReady && evidenceReady;
  const readinessState = devEcoBuildLogTaskReadinessState({
    taskAssignmentReady,
    taskClosureReady,
    ownerBlocked,
    evidenceBlocked,
    triageDependencyGap: false,
    readyForRepairReview
  });
  return {
    taskId: task?.taskId || "unknown",
    blockedByTaskId: task?.blockedByTaskId || null,
    taskAssignmentReady,
    taskClosureReady,
    ownerBlocked,
    evidenceBlocked,
    ownerReady,
    evidenceReady,
    triageDependencyReady: true,
    triageDependencyGap: false,
    triageDependencyReadinessState: null,
    readyForRepairReview,
    readinessState
  };
}

function buildDevEcoBuildLogTaskEvidenceReadinessItems({ enabled, taskEvidencePath, taskEvidence, tasks }) {
  const items = [];
  if (!enabled) return items;

  if (!taskEvidencePath) {
    for (const task of tasks) {
      items.push(devEcoBuildLogTaskEvidenceReadinessItem({
        type: "missing_task_evidence_file",
        task,
        reason: "未提供 build-log task evidence 文件，无法确认该 DevEco/Hvigor 构建日志修复任务是否已有本地修复证据。",
        action: "先用 materials --build-log-task-evidence-template 生成模板，再为该 taskId 填入真实 reviewer、evidenceRefs、status/result。"
      }));
    }
    return items.sort(compareDevEcoBuildLogTaskEvidenceReadinessItems);
  }

  for (const task of tasks) {
    const evidenceClosure = task.evidenceClosure || {};
    if (evidenceClosure.closureReady && !evidenceClosure.placeholder) continue;
    const placeholder = Boolean(evidenceClosure.placeholder);
    const blocked = Boolean(evidenceClosure.blocked);
    const missing = !evidenceClosure.matched;
    items.push(devEcoBuildLogTaskEvidenceReadinessItem({
      type: missing
        ? "missing_task_evidence"
        : (placeholder ? "placeholder_evidence" : (blocked ? "blocked_task_evidence" : "unclosed_task_evidence")),
      task,
      reason: devEcoBuildLogTaskEvidenceGapReason({ evidenceClosure, missing, placeholder, blocked }),
      action: devEcoBuildLogTaskEvidenceGapAction({ missing, placeholder, blocked })
    }));
  }

  const currentTaskIds = new Set(tasks.map((task) => task.taskId));
  if (taskEvidence) {
    for (const [taskId, metadata] of taskEvidence.tasks.entries()) {
      if (currentTaskIds.has(taskId)) continue;
      items.push({
        recordType: "deveco_build_log_task_evidence_readiness_item",
        handoffId: devEcoBuildLogTaskEvidenceReadinessHandoffId("stale_task_evidence_mapping", taskId),
        type: "stale_task_evidence_mapping",
        taskId,
        category: null,
        categoryLabel: null,
        sourceIssueType: null,
        taskType: null,
        title: null,
        priority: null,
        status: null,
        ownerRole: null,
        ownerLane: null,
        primaryOwnerRole: null,
        triageOrder: null,
        sourceEvidenceRef: null,
        suggestedPriority: metadata.priority || "unknown",
        evidenceMatched: true,
        evidenceReady: false,
        closureReady: false,
        evidenceBlocked: taskEvidenceBlocked(metadata),
        evidencePlaceholder: taskEvidencePlaceholderFields(metadata).length > 0,
        evidencePlaceholderFields: taskEvidencePlaceholderFields(metadata),
        reviewer: metadata.reviewer || null,
        taskEvidenceStatus: metadata.status || null,
        taskEvidenceResult: metadata.result || null,
        evidenceRefs: Array.isArray(metadata.evidenceRefs) ? metadata.evidenceRefs : [],
        notes: metadata.notes || null,
        reason: "build-log task evidence 文件包含当前 materials 报告中不存在的 taskId。",
        action: "删除该 stale 映射，或重新生成 build-log task evidence 模板后迁移真实修复证据信息。"
      });
    }
  }

  return items.sort(compareDevEcoBuildLogTaskEvidenceReadinessItems);
}

function summarizeAndroidValidationTaskOwnerCoverage(tasks, taskOwners, ownerCoverageEnabled = false) {
  if (!taskOwners) {
    return {
      taskOwnersPath: null,
      assignedTaskCount: 0,
      unassignedTaskCount: ownerCoverageEnabled ? tasks.length : 0,
      unassignedTaskIds: ownerCoverageEnabled ? tasks.map((task) => task.taskId).sort() : [],
      placeholderTaskCount: 0,
      placeholderTaskIds: [],
      staleTaskCount: 0,
      staleTaskIds: [],
      byStatus: {},
      byPriority: {}
    };
  }

  const assigned = tasks.filter((task) => task.ownership && task.ownership.assignmentReady);
  const unassigned = tasks.filter((task) => !task.ownership || !task.ownership.assignmentReady);
  const placeholder = tasks.filter((task) => task.ownership && task.ownership.placeholder);
  const currentTaskIds = new Set(tasks.map((task) => task.taskId));
  const staleTaskIds = Array.from(taskOwners.tasks.keys()).filter((taskId) => !currentTaskIds.has(taskId)).sort();
  return {
    taskOwnersPath: taskOwners.taskOwnersPath,
    assignedTaskCount: assigned.length,
    unassignedTaskCount: unassigned.length,
    unassignedTaskIds: unassigned.map((task) => task.taskId).sort(),
    placeholderTaskCount: placeholder.length,
    placeholderTaskIds: placeholder.map((task) => task.taskId).sort(),
    staleTaskCount: staleTaskIds.length,
    staleTaskIds,
    byStatus: countTaskOwnership(assigned, "status"),
    byPriority: countTaskOwnership(assigned, "priority")
  };
}

function buildAndroidValidationTaskOwnerGate({ enabled, taskOwnersPath, tasks, ownerCoverage }) {
  const scope = "android_validation_task_owner_readiness";
  if (!enabled) {
    return {
      enabled: false,
      scope,
      ok: true,
      missingTaskOwnersPath: false,
      failedTaskCount: 0,
      unassignedTaskCount: 0,
      unassignedTaskIds: [],
      placeholderTaskCount: 0,
      placeholderTaskIds: [],
      staleTaskCount: 0,
      staleTaskIds: [],
      failedTaskIds: []
    };
  }

  const missingTaskOwnersPath = !taskOwnersPath;
  const allTaskIds = tasks.map((task) => task.taskId).sort();
  const unassignedTaskIds = missingTaskOwnersPath ? allTaskIds : (ownerCoverage.unassignedTaskIds || []);
  const placeholderTaskIds = ownerCoverage.placeholderTaskIds || [];
  const staleTaskIds = ownerCoverage.staleTaskIds || [];
  const failedTaskIds = Array.from(new Set([
    ...unassignedTaskIds,
    ...placeholderTaskIds,
    ...staleTaskIds
  ])).sort();
  return {
    enabled: true,
    scope,
    ok: !missingTaskOwnersPath && failedTaskIds.length === 0,
    missingTaskOwnersPath,
    failedTaskCount: failedTaskIds.length,
    unassignedTaskCount: unassignedTaskIds.length,
    unassignedTaskIds,
    placeholderTaskCount: placeholderTaskIds.length,
    placeholderTaskIds,
    staleTaskCount: staleTaskIds.length,
    staleTaskIds,
    failedTaskIds
  };
}

function buildAndroidValidationTaskOwnerReadinessItems({ enabled, taskOwnersPath, taskOwners, tasks }) {
  const items = [];
  if (!enabled) return items;

  if (!taskOwnersPath) {
    for (const task of tasks) {
      items.push(androidValidationTaskOwnerReadinessItem({
        type: "missing_task_owners_file",
        task,
        reason: "未提供 task owners 文件，无法确认该 Android 验证任务是否已有真实负责人。",
        action: "先用 materials --task-owners-template 生成模板，再为该 taskId 填入真实 owner/team。"
      }));
    }
    return items.sort(compareAndroidValidationTaskOwnerReadinessItems);
  }

  for (const task of tasks) {
    const ownership = task.ownership || {};
    if (ownership.assignmentReady && !ownership.placeholder) continue;
    const placeholder = Boolean(ownership.placeholder);
    const missingFields = taskOwnerMissingFieldsFromOwnership(ownership);
    items.push(androidValidationTaskOwnerReadinessItem({
      type: placeholder ? "placeholder_owner" : "unassigned_task",
      task,
      reason: placeholder
        ? `owner/team 仍是模板占位：${ownership.placeholderFields.join("、")}`
        : `当前 Android 验证任务存在，但 task owners 文件缺少真实 ${missingFields.join("、")}。`,
      action: placeholder
        ? "把 TODO_* 占位替换为真实 owner/team，必要时补 status/priority/notes。"
        : `在 task owners 文件 tasks 中补充该 taskId 的真实 ${missingFields.join("、")}。`
    }));
  }

  const currentTaskIds = new Set(tasks.map((task) => task.taskId));
  if (taskOwners) {
    for (const [taskId, metadata] of taskOwners.tasks.entries()) {
      if (currentTaskIds.has(taskId)) continue;
      items.push({
        recordType: "android_validation_task_owner_readiness_item",
        handoffId: androidValidationTaskOwnerReadinessHandoffId("stale_task_owner_mapping", taskId),
        type: "stale_task_owner_mapping",
        taskId,
        category: null,
        categoryLabel: null,
        taskType: null,
        title: null,
        priority: null,
        status: null,
        ownerRole: null,
        targetName: null,
        evidenceRef: null,
        suggestedPriority: metadata.priority || "unknown",
        ownerMatched: true,
        ownerAssignmentReady: false,
        ownerPlaceholder: taskOwnerPlaceholderFields(metadata).length > 0,
        ownerPlaceholderFields: taskOwnerPlaceholderFields(metadata),
        owner: metadata.owner || null,
        team: metadata.team || null,
        taskOwnerStatus: metadata.status || null,
        taskOwnerPriority: metadata.priority || null,
        notes: metadata.notes || null,
        reason: "task owners 文件包含当前 materials 报告中不存在的 taskId。",
        action: "删除该 stale 映射，或重新生成 task owners 模板后迁移真实负责人信息。"
      });
    }
  }

  return items.sort(compareAndroidValidationTaskOwnerReadinessItems);
}

function summarizeArktsPermissionGapOwnerCoverage(gaps, gapOwners, ownerCoverageEnabled = false) {
  if (!gapOwners) {
    return {
      gapOwnersPath: null,
      assignedGapCount: 0,
      unassignedGapCount: ownerCoverageEnabled ? gaps.length : 0,
      unassignedGapIds: ownerCoverageEnabled ? gaps.map((gap) => gap.gapId).sort() : [],
      placeholderGapCount: 0,
      placeholderGapIds: [],
      staleGapCount: 0,
      staleGapIds: [],
      byStatus: {},
      byPriority: {}
    };
  }

  const assigned = gaps.filter((gap) => gap.ownership && gap.ownership.assignmentReady);
  const unassigned = gaps.filter((gap) => !gap.ownership || !gap.ownership.assignmentReady);
  const placeholder = gaps.filter((gap) => gap.ownership && gap.ownership.placeholder);
  const currentGapIds = new Set(gaps.map((gap) => gap.gapId));
  const staleGapIds = Array.from(gapOwners.gaps.keys()).filter((gapId) => !currentGapIds.has(gapId)).sort();
  return {
    gapOwnersPath: gapOwners.gapOwnersPath,
    assignedGapCount: assigned.length,
    unassignedGapCount: unassigned.length,
    unassignedGapIds: unassigned.map((gap) => gap.gapId).sort(),
    placeholderGapCount: placeholder.length,
    placeholderGapIds: placeholder.map((gap) => gap.gapId).sort(),
    staleGapCount: staleGapIds.length,
    staleGapIds,
    byStatus: countArktsPermissionGapOwnership(assigned, "status"),
    byPriority: countArktsPermissionGapOwnership(assigned, "priority")
  };
}

function buildArktsPermissionGapOwnerGate({ enabled, gapOwnersPath, gaps, ownerCoverage }) {
  const scope = "arkts_permission_gap_owner_readiness";
  if (!enabled) {
    return {
      enabled: false,
      scope,
      ok: true,
      missingGapOwnersPath: false,
      failedGapCount: 0,
      unassignedGapCount: 0,
      unassignedGapIds: [],
      placeholderGapCount: 0,
      placeholderGapIds: [],
      staleGapCount: 0,
      staleGapIds: [],
      failedGapIds: []
    };
  }

  const missingGapOwnersPath = !gapOwnersPath;
  const allGapIds = gaps.map((gap) => gap.gapId).sort();
  const unassignedGapIds = missingGapOwnersPath ? allGapIds : (ownerCoverage.unassignedGapIds || []);
  const placeholderGapIds = ownerCoverage.placeholderGapIds || [];
  const staleGapIds = ownerCoverage.staleGapIds || [];
  const failedGapIds = Array.from(new Set([
    ...unassignedGapIds,
    ...placeholderGapIds,
    ...staleGapIds
  ])).sort();
  return {
    enabled: true,
    scope,
    ok: !missingGapOwnersPath && failedGapIds.length === 0,
    missingGapOwnersPath,
    failedGapCount: failedGapIds.length,
    unassignedGapCount: unassignedGapIds.length,
    unassignedGapIds,
    placeholderGapCount: placeholderGapIds.length,
    placeholderGapIds,
    staleGapCount: staleGapIds.length,
    staleGapIds,
    failedGapIds
  };
}

function buildArktsPermissionGapOwnerReadinessItems({ enabled, gapOwnersPath, gapOwners, gaps }) {
  const items = [];
  if (!enabled) return items;

  if (!gapOwnersPath) {
    for (const gap of gaps) {
      items.push(arktsPermissionGapOwnerReadinessItem({
        type: "missing_gap_owners_file",
        gap,
        reason: "未提供 ArkTS permission gap owners 文件，无法确认该权限缺口是否已有真实负责人。",
        action: "先用 materials --arkts-permission-gap-owners-template 生成模板，再为该 gapId 填入真实 owner/team。"
      }));
    }
    return items.sort(compareArktsPermissionGapOwnerReadinessItems);
  }

  for (const gap of gaps) {
    const ownership = gap.ownership || {};
    if (ownership.assignmentReady && !ownership.placeholder) continue;
    const placeholder = Boolean(ownership.placeholder);
    const missingFields = taskOwnerMissingFieldsFromOwnership(ownership);
    items.push(arktsPermissionGapOwnerReadinessItem({
      type: placeholder ? "placeholder_owner" : "unassigned_gap",
      gap,
      reason: placeholder
        ? `owner/team 仍是模板占位：${ownership.placeholderFields.join("、")}`
        : `当前 ArkTS 权限缺口存在，但 gap owners 文件缺少真实 ${missingFields.join("、")}。`,
      action: placeholder
        ? "把 TODO_* 占位替换为真实 owner/team，必要时补 status/priority/notes。"
        : `在 gap owners 文件 gaps 中补充该 gapId 的真实 ${missingFields.join("、")}。`
    }));
  }

  const currentGapIds = new Set(gaps.map((gap) => gap.gapId));
  if (gapOwners) {
    for (const [gapId, metadata] of gapOwners.gaps.entries()) {
      if (currentGapIds.has(gapId)) continue;
      items.push({
        recordType: "arkts_permission_gap_owner_readiness_item",
        handoffId: arktsPermissionGapOwnerReadinessHandoffId("stale_gap_owner_mapping", gapId),
        type: "stale_gap_owner_mapping",
        gapId,
        category: null,
        capability: null,
        apiKind: null,
        module: null,
        symbol: null,
        missingPermissions: [],
        evidenceRef: null,
        suggestedPriority: metadata.priority || "unknown",
        ownerMatched: true,
        ownerAssignmentReady: false,
        ownerPlaceholder: taskOwnerPlaceholderFields(metadata).length > 0,
        ownerPlaceholderFields: taskOwnerPlaceholderFields(metadata),
        owner: metadata.owner || null,
        team: metadata.team || null,
        gapOwnerStatus: metadata.status || null,
        gapOwnerPriority: metadata.priority || null,
        notes: metadata.notes || null,
        reason: "gap owners 文件包含当前 materials 报告中不存在的 gapId。",
        action: "删除该 stale 映射，或重新生成 ArkTS permission gap owners 模板后迁移真实负责人信息。"
      });
    }
  }

  return items.sort(compareArktsPermissionGapOwnerReadinessItems);
}

function summarizeArktsPermissionGapEvidenceCoverage(gaps, gapEvidence, evidenceCoverageEnabled = false) {
  if (!gapEvidence) {
    return {
      gapEvidencePath: null,
      closedGapCount: 0,
      openGapCount: evidenceCoverageEnabled ? gaps.length : 0,
      openGapIds: evidenceCoverageEnabled ? gaps.map((gap) => gap.gapId).sort() : [],
      missingGapEvidenceCount: evidenceCoverageEnabled ? gaps.length : 0,
      missingGapEvidenceIds: evidenceCoverageEnabled ? gaps.map((gap) => gap.gapId).sort() : [],
      placeholderGapCount: 0,
      placeholderGapIds: [],
      blockedGapCount: 0,
      blockedGapIds: [],
      staleGapCount: 0,
      staleGapIds: [],
      byStatus: {},
      byResult: {}
    };
  }

  const closed = gaps.filter((gap) => gap.evidenceClosure && gap.evidenceClosure.closureReady);
  const open = gaps.filter((gap) => !gap.evidenceClosure || !gap.evidenceClosure.closureReady);
  const missing = gaps.filter((gap) => !gap.evidenceClosure || !gap.evidenceClosure.matched);
  const placeholder = gaps.filter((gap) => gap.evidenceClosure && gap.evidenceClosure.placeholder);
  const blocked = gaps.filter((gap) => gap.evidenceClosure && gap.evidenceClosure.blocked);
  const currentGapIds = new Set(gaps.map((gap) => gap.gapId));
  const staleGapIds = Array.from(gapEvidence.gaps.keys()).filter((gapId) => !currentGapIds.has(gapId)).sort();
  const matched = gaps.filter((gap) => gap.evidenceClosure && gap.evidenceClosure.matched);
  return {
    gapEvidencePath: gapEvidence.gapEvidencePath,
    closedGapCount: closed.length,
    openGapCount: open.length,
    openGapIds: open.map((gap) => gap.gapId).sort(),
    missingGapEvidenceCount: missing.length,
    missingGapEvidenceIds: missing.map((gap) => gap.gapId).sort(),
    placeholderGapCount: placeholder.length,
    placeholderGapIds: placeholder.map((gap) => gap.gapId).sort(),
    blockedGapCount: blocked.length,
    blockedGapIds: blocked.map((gap) => gap.gapId).sort(),
    staleGapCount: staleGapIds.length,
    staleGapIds,
    byStatus: countTaskEvidence(matched, "status"),
    byResult: countTaskEvidence(matched, "result")
  };
}

function buildArktsPermissionGapEvidenceGate({ enabled, gapEvidencePath, gaps, evidenceCoverage }) {
  const scope = "arkts_permission_gap_evidence_closure";
  if (!enabled) {
    return {
      enabled: false,
      scope,
      ok: true,
      missingGapEvidencePath: false,
      failedGapCount: 0,
      openGapCount: 0,
      openGapIds: [],
      missingGapEvidenceCount: 0,
      missingGapEvidenceIds: [],
      placeholderGapCount: 0,
      placeholderGapIds: [],
      blockedGapCount: 0,
      blockedGapIds: [],
      staleGapCount: 0,
      staleGapIds: [],
      failedGapIds: []
    };
  }

  const missingGapEvidencePath = !gapEvidencePath;
  const allGapIds = gaps.map((gap) => gap.gapId).sort();
  const openGapIds = missingGapEvidencePath ? allGapIds : (evidenceCoverage.openGapIds || []);
  const missingGapEvidenceIds = missingGapEvidencePath ? allGapIds : (evidenceCoverage.missingGapEvidenceIds || []);
  const placeholderGapIds = evidenceCoverage.placeholderGapIds || [];
  const blockedGapIds = evidenceCoverage.blockedGapIds || [];
  const staleGapIds = evidenceCoverage.staleGapIds || [];
  const failedGapIds = Array.from(new Set([
    ...openGapIds,
    ...staleGapIds
  ])).sort();
  return {
    enabled: true,
    scope,
    ok: !missingGapEvidencePath && failedGapIds.length === 0,
    missingGapEvidencePath,
    failedGapCount: failedGapIds.length,
    openGapCount: openGapIds.length,
    openGapIds,
    missingGapEvidenceCount: missingGapEvidencePath ? allGapIds.length : (evidenceCoverage.missingGapEvidenceCount || 0),
    missingGapEvidenceIds,
    placeholderGapCount: evidenceCoverage.placeholderGapCount || 0,
    placeholderGapIds,
    blockedGapCount: evidenceCoverage.blockedGapCount || 0,
    blockedGapIds,
    staleGapCount: staleGapIds.length,
    staleGapIds,
    failedGapIds
  };
}

function buildArktsPermissionGapEvidenceReadinessItems({ enabled, gapEvidencePath, gapEvidence, gaps }) {
  const items = [];
  if (!enabled) return items;

  if (!gapEvidencePath) {
    for (const gap of gaps) {
      items.push(arktsPermissionGapEvidenceReadinessItem({
        type: "missing_gap_evidence_file",
        gap,
        reason: "未提供 ArkTS permission gap evidence 文件，无法确认该权限缺口是否已有本地关闭证据。",
        action: "先用 materials --arkts-permission-gap-evidence-template 生成模板，再为该 gapId 填入真实 reviewer、evidenceRefs、status/result。"
      }));
    }
    return items.sort(compareArktsPermissionGapEvidenceReadinessItems);
  }

  for (const gap of gaps) {
    const evidenceClosure = gap.evidenceClosure || {};
    if (evidenceClosure.closureReady && !evidenceClosure.placeholder) continue;
    const placeholder = Boolean(evidenceClosure.placeholder);
    const blocked = Boolean(evidenceClosure.blocked);
    const missing = !evidenceClosure.matched;
    items.push(arktsPermissionGapEvidenceReadinessItem({
      type: missing
        ? "missing_gap_evidence"
        : (placeholder ? "placeholder_evidence" : (blocked ? "blocked_gap_evidence" : "unclosed_gap_evidence")),
      gap,
      reason: arktsPermissionGapEvidenceGapReason({ evidenceClosure, missing, placeholder, blocked }),
      action: arktsPermissionGapEvidenceGapAction({ missing, placeholder, blocked })
    }));
  }

  const currentGapIds = new Set(gaps.map((gap) => gap.gapId));
  if (gapEvidence) {
    for (const [gapId, metadata] of gapEvidence.gaps.entries()) {
      if (currentGapIds.has(gapId)) continue;
      items.push({
        recordType: "arkts_permission_gap_evidence_readiness_item",
        handoffId: arktsPermissionGapEvidenceReadinessHandoffId("stale_gap_evidence_mapping", gapId),
        type: "stale_gap_evidence_mapping",
        gapId,
        category: null,
        capability: null,
        apiKind: null,
        module: null,
        symbol: null,
        missingPermissions: [],
        sourceEvidenceRef: null,
        suggestedPriority: metadata.priority || "unknown",
        evidenceMatched: true,
        evidenceReady: false,
        closureReady: false,
        evidenceBlocked: taskEvidenceBlocked(metadata),
        evidencePlaceholder: taskEvidencePlaceholderFields(metadata).length > 0,
        evidencePlaceholderFields: taskEvidencePlaceholderFields(metadata),
        reviewer: metadata.reviewer || null,
        gapEvidenceStatus: metadata.status || null,
        gapEvidenceResult: metadata.result || null,
        evidenceRefs: Array.isArray(metadata.evidenceRefs) ? metadata.evidenceRefs : [],
        notes: metadata.notes || null,
        reason: "gap evidence 文件包含当前 materials 报告中不存在的 gapId。",
        action: "删除该 stale 映射，或重新生成 ArkTS permission gap evidence 模板后迁移真实关闭证据信息。"
      });
    }
  }

  return items.sort(compareArktsPermissionGapEvidenceReadinessItems);
}

function summarizeReactNativeTaskOwnerCoverage(tasks, taskOwners, ownerCoverageEnabled = false) {
  return summarizeAndroidValidationTaskOwnerCoverage(tasks, taskOwners, ownerCoverageEnabled);
}

function summarizeFlutterTaskOwnerCoverage(tasks, taskOwners, ownerCoverageEnabled = false) {
  return summarizeAndroidValidationTaskOwnerCoverage(tasks, taskOwners, ownerCoverageEnabled);
}

function buildFlutterTaskOwnerGate({ enabled, taskOwnersPath, tasks, ownerCoverage }) {
  const scope = "flutter_task_owner_readiness";
  if (!enabled) {
    return {
      enabled: false,
      scope,
      ok: true,
      missingTaskOwnersPath: false,
      failedTaskCount: 0,
      unassignedTaskCount: 0,
      unassignedTaskIds: [],
      placeholderTaskCount: 0,
      placeholderTaskIds: [],
      staleTaskCount: 0,
      staleTaskIds: [],
      failedTaskIds: []
    };
  }

  const missingTaskOwnersPath = !taskOwnersPath;
  const allTaskIds = tasks.map((task) => task.taskId).sort();
  const unassignedTaskIds = missingTaskOwnersPath ? allTaskIds : (ownerCoverage.unassignedTaskIds || []);
  const placeholderTaskIds = ownerCoverage.placeholderTaskIds || [];
  const staleTaskIds = ownerCoverage.staleTaskIds || [];
  const failedTaskIds = Array.from(new Set([
    ...unassignedTaskIds,
    ...placeholderTaskIds,
    ...staleTaskIds
  ])).sort();
  return {
    enabled: true,
    scope,
    ok: !missingTaskOwnersPath && failedTaskIds.length === 0,
    missingTaskOwnersPath,
    failedTaskCount: failedTaskIds.length,
    unassignedTaskCount: unassignedTaskIds.length,
    unassignedTaskIds,
    placeholderTaskCount: placeholderTaskIds.length,
    placeholderTaskIds,
    staleTaskCount: staleTaskIds.length,
    staleTaskIds,
    failedTaskIds
  };
}

function buildFlutterTaskOwnerReadinessItems({ enabled, taskOwnersPath, taskOwners, tasks }) {
  const items = [];
  if (!enabled) return items;

  if (!taskOwnersPath) {
    for (const task of tasks) {
      items.push(flutterTaskOwnerReadinessItem({
        type: "missing_task_owners_file",
        task,
        reason: "未提供 Flutter task owners 文件，无法确认该 Flutter 迁移任务是否已有真实负责人。",
        action: "先用 materials --flutter-task-owners-template 生成模板，再为该 taskId 填入真实 owner/team。"
      }));
    }
    return items.sort(compareFlutterTaskOwnerReadinessItems);
  }

  for (const task of tasks) {
    const ownership = task.ownership || {};
    if (ownership.assignmentReady && !ownership.placeholder) continue;
    const placeholder = Boolean(ownership.placeholder);
    const missingFields = taskOwnerMissingFieldsFromOwnership(ownership);
    items.push(flutterTaskOwnerReadinessItem({
      type: placeholder ? "placeholder_owner" : "unassigned_task",
      task,
      reason: placeholder
        ? `owner/team 仍是模板占位：${ownership.placeholderFields.join("、")}`
        : `当前 Flutter 迁移任务存在，但 Flutter task owners 文件缺少真实 ${missingFields.join("、")}。`,
      action: placeholder
        ? "把 TODO_* 占位替换为真实 owner/team，必要时补 status/priority/notes。"
        : `在 Flutter task owners 文件 tasks 中补充该 taskId 的真实 ${missingFields.join("、")}。`
    }));
  }

  const currentTaskIds = new Set(tasks.map((task) => task.taskId));
  if (taskOwners) {
    for (const [taskId, metadata] of taskOwners.tasks.entries()) {
      if (currentTaskIds.has(taskId)) continue;
      items.push({
        recordType: "flutter_task_owner_readiness_item",
        handoffId: flutterTaskOwnerReadinessHandoffId("stale_task_owner_mapping", taskId),
        type: "stale_task_owner_mapping",
        taskId,
        taskType: null,
        title: null,
        priority: null,
        status: null,
        ownerRole: null,
        sourceKey: null,
        dependencyName: null,
        channelName: null,
        viewType: null,
        evidenceRef: null,
        suggestedPriority: metadata.priority || "unknown",
        ownerMatched: true,
        ownerAssignmentReady: false,
        ownerPlaceholder: taskOwnerPlaceholderFields(metadata).length > 0,
        ownerPlaceholderFields: taskOwnerPlaceholderFields(metadata),
        owner: metadata.owner || null,
        team: metadata.team || null,
        taskOwnerStatus: metadata.status || null,
        taskOwnerPriority: metadata.priority || null,
        notes: metadata.notes || null,
        reason: "Flutter task owners 文件包含当前 materials 报告中不存在的 taskId。",
        action: "删除该 stale 映射，或重新生成 Flutter task owners 模板后迁移真实负责人信息。"
      });
    }
  }

  return items.sort(compareFlutterTaskOwnerReadinessItems);
}

function summarizeFlutterTaskEvidenceCoverage(tasks, taskEvidence, evidenceCoverageEnabled = false) {
  return summarizeAndroidValidationTaskEvidenceCoverage(tasks, taskEvidence, evidenceCoverageEnabled);
}

function buildFlutterTaskEvidenceGate({ enabled, taskEvidencePath, tasks, evidenceCoverage }) {
  const scope = "flutter_task_evidence_closure";
  if (!enabled) {
    return {
      enabled: false,
      scope,
      ok: true,
      missingTaskEvidencePath: false,
      failedTaskCount: 0,
      openTaskCount: 0,
      openTaskIds: [],
      missingTaskEvidenceCount: 0,
      missingTaskEvidenceIds: [],
      placeholderTaskCount: 0,
      placeholderTaskIds: [],
      blockedTaskCount: 0,
      blockedTaskIds: [],
      staleTaskCount: 0,
      staleTaskIds: [],
      failedTaskIds: []
    };
  }

  const missingTaskEvidencePath = !taskEvidencePath;
  const allTaskIds = tasks.map((task) => task.taskId).sort();
  const openTaskIds = missingTaskEvidencePath ? allTaskIds : (evidenceCoverage.openTaskIds || []);
  const missingTaskEvidenceIds = missingTaskEvidencePath ? allTaskIds : (evidenceCoverage.missingTaskEvidenceIds || []);
  const placeholderTaskIds = evidenceCoverage.placeholderTaskIds || [];
  const blockedTaskIds = evidenceCoverage.blockedTaskIds || [];
  const staleTaskIds = evidenceCoverage.staleTaskIds || [];
  const failedTaskIds = Array.from(new Set([
    ...openTaskIds,
    ...staleTaskIds
  ])).sort();
  return {
    enabled: true,
    scope,
    ok: !missingTaskEvidencePath && failedTaskIds.length === 0,
    missingTaskEvidencePath,
    failedTaskCount: failedTaskIds.length,
    openTaskCount: openTaskIds.length,
    openTaskIds,
    missingTaskEvidenceCount: missingTaskEvidencePath ? allTaskIds.length : (evidenceCoverage.missingTaskEvidenceCount || 0),
    missingTaskEvidenceIds,
    placeholderTaskCount: evidenceCoverage.placeholderTaskCount || 0,
    placeholderTaskIds,
    blockedTaskCount: evidenceCoverage.blockedTaskCount || 0,
    blockedTaskIds,
    staleTaskCount: staleTaskIds.length,
    staleTaskIds,
    failedTaskIds
  };
}

function buildFlutterTaskEvidenceReadinessItems({ enabled, taskEvidencePath, taskEvidence, tasks }) {
  const items = [];
  if (!enabled) return items;

  if (!taskEvidencePath) {
    for (const task of tasks) {
      items.push(flutterTaskEvidenceReadinessItem({
        type: "missing_task_evidence_file",
        task,
        reason: "未提供 Flutter task evidence 文件，无法确认该 Flutter 迁移任务是否已有本地迁移证据。",
        action: "先用 materials --flutter-task-evidence-template 生成模板，再为该 taskId 填入真实 reviewer、evidenceRefs、status/result。"
      }));
    }
    return items.sort(compareFlutterTaskEvidenceReadinessItems);
  }

  for (const task of tasks) {
    const evidenceClosure = task.evidenceClosure || {};
    if (evidenceClosure.closureReady && !evidenceClosure.placeholder) continue;
    const placeholder = Boolean(evidenceClosure.placeholder);
    const blocked = Boolean(evidenceClosure.blocked);
    const missing = !evidenceClosure.matched;
    items.push(flutterTaskEvidenceReadinessItem({
      type: missing
        ? "missing_task_evidence"
        : (placeholder ? "placeholder_evidence" : (blocked ? "blocked_task_evidence" : "unclosed_task_evidence")),
      task,
      reason: flutterTaskEvidenceGapReason({ evidenceClosure, missing, placeholder, blocked }),
      action: flutterTaskEvidenceGapAction({ missing, placeholder, blocked })
    }));
  }

  const currentTaskIds = new Set(tasks.map((task) => task.taskId));
  if (taskEvidence) {
    for (const [taskId, metadata] of taskEvidence.tasks.entries()) {
      if (currentTaskIds.has(taskId)) continue;
      items.push({
        recordType: "flutter_task_evidence_readiness_item",
        handoffId: flutterTaskEvidenceReadinessHandoffId("stale_task_evidence_mapping", taskId),
        type: "stale_task_evidence_mapping",
        taskId,
        taskType: null,
        title: null,
        priority: null,
        status: null,
        ownerRole: null,
        sourceKey: null,
        dependencyName: null,
        channelName: null,
        viewType: null,
        sourceEvidenceRef: null,
        suggestedPriority: metadata.priority || "unknown",
        evidenceMatched: true,
        evidenceReady: false,
        closureReady: false,
        evidenceBlocked: taskEvidenceBlocked(metadata),
        evidencePlaceholder: taskEvidencePlaceholderFields(metadata).length > 0,
        evidencePlaceholderFields: taskEvidencePlaceholderFields(metadata),
        reviewer: metadata.reviewer || null,
        taskEvidenceStatus: metadata.status || null,
        taskEvidenceResult: metadata.result || null,
        evidenceRefs: Array.isArray(metadata.evidenceRefs) ? metadata.evidenceRefs : [],
        notes: metadata.notes || null,
        reason: "Flutter task evidence 文件包含当前 materials 报告中不存在的 taskId。",
        action: "删除该 stale 映射，或重新生成 Flutter task evidence 模板后迁移真实迁移证据信息。"
      });
    }
  }

  return items.sort(compareFlutterTaskEvidenceReadinessItems);
}

function flutterApiSurfaceReviewRequired(contract) {
  return contract?.apiSurfaceReviewState === "review_hints_found";
}

function flutterApiSurfaceReviewRequiredContracts(contracts) {
  return (Array.isArray(contracts) ? contracts : []).filter(flutterApiSurfaceReviewRequired);
}

function summarizeFlutterApiSurfaceReviewCoverage(contracts, reviewMetadata, enabled = false) {
  const requiredContracts = flutterApiSurfaceReviewRequiredContracts(contracts);
  if (!reviewMetadata) {
    return {
      reviewPath: null,
      requiredReviewCount: requiredContracts.length,
      closedReviewCount: 0,
      openReviewCount: enabled ? requiredContracts.length : 0,
      missingReviewCount: enabled ? requiredContracts.length : 0,
      missingReviewIds: enabled ? requiredContracts.map((contract) => contract.contractId).sort() : [],
      placeholderReviewCount: 0,
      placeholderReviewIds: [],
      blockedReviewCount: 0,
      blockedReviewIds: [],
      staleReviewCount: 0,
      staleReviewIds: [],
      byStatus: {},
      byResult: {}
    };
  }

  const openContracts = requiredContracts.filter((contract) => {
    const closure = contract.apiSurfaceReviewClosure || {};
    return !closure.closureReady;
  });
  const closedContracts = requiredContracts.filter((contract) => {
    const closure = contract.apiSurfaceReviewClosure || {};
    return closure.closureReady === true;
  });
  const missingContracts = requiredContracts.filter((contract) => {
    const closure = contract.apiSurfaceReviewClosure || {};
    return !closure.matched;
  });
  const placeholderContracts = requiredContracts.filter((contract) => {
    const closure = contract.apiSurfaceReviewClosure || {};
    return closure.placeholder === true;
  });
  const blockedContracts = requiredContracts.filter((contract) => {
    const closure = contract.apiSurfaceReviewClosure || {};
    return closure.blocked === true;
  });
  const currentIds = new Set(requiredContracts.map((contract) => contract.contractId));
  const staleReviewIds = Array.from(reviewMetadata.reviews.keys()).filter((contractId) => !currentIds.has(contractId)).sort();
  return {
    reviewPath: reviewMetadata.reviewPath,
    requiredReviewCount: requiredContracts.length,
    closedReviewCount: closedContracts.length,
    openReviewCount: openContracts.length,
    missingReviewCount: missingContracts.length,
    missingReviewIds: missingContracts.map((contract) => contract.contractId).sort(),
    placeholderReviewCount: placeholderContracts.length,
    placeholderReviewIds: placeholderContracts.map((contract) => contract.contractId).sort(),
    blockedReviewCount: blockedContracts.length,
    blockedReviewIds: blockedContracts.map((contract) => contract.contractId).sort(),
    staleReviewCount: staleReviewIds.length,
    staleReviewIds,
    byStatus: countFlutterApiSurfaceReviewClosures(closedContracts.concat(openContracts), "status"),
    byResult: countFlutterApiSurfaceReviewClosures(closedContracts.concat(openContracts), "result")
  };
}

function buildFlutterApiSurfaceReviewGate({ enabled, reviewPath, contracts, coverage }) {
  const scope = "flutter_api_surface_permission_privacy_review";
  if (!enabled) {
    return {
      enabled: false,
      scope,
      ok: true,
      missingReviewPath: false,
      failedReviewCount: 0,
      openReviewCount: 0,
      openReviewIds: [],
      missingReviewCount: 0,
      missingReviewIds: [],
      placeholderReviewCount: 0,
      placeholderReviewIds: [],
      blockedReviewCount: 0,
      blockedReviewIds: [],
      staleReviewCount: 0,
      staleReviewIds: [],
      failedReviewIds: []
    };
  }

  const requiredContracts = flutterApiSurfaceReviewRequiredContracts(contracts);
  const allReviewIds = requiredContracts.map((contract) => contract.contractId).sort();
  const missingReviewPath = !reviewPath;
  const openReviewIds = missingReviewPath ? allReviewIds : requiredContracts
    .filter((contract) => !contract.apiSurfaceReviewClosure?.closureReady)
    .map((contract) => contract.contractId)
    .sort();
  const missingReviewIds = missingReviewPath ? allReviewIds : (coverage.missingReviewIds || []);
  const placeholderReviewIds = coverage.placeholderReviewIds || [];
  const blockedReviewIds = coverage.blockedReviewIds || [];
  const staleReviewIds = coverage.staleReviewIds || [];
  const failedReviewIds = Array.from(new Set([
    ...openReviewIds,
    ...staleReviewIds
  ])).sort();
  return {
    enabled: true,
    scope,
    ok: !missingReviewPath && failedReviewIds.length === 0,
    missingReviewPath,
    failedReviewCount: failedReviewIds.length,
    openReviewCount: openReviewIds.length,
    openReviewIds,
    missingReviewCount: missingReviewPath ? allReviewIds.length : (coverage.missingReviewCount || 0),
    missingReviewIds,
    placeholderReviewCount: coverage.placeholderReviewCount || 0,
    placeholderReviewIds,
    blockedReviewCount: coverage.blockedReviewCount || 0,
    blockedReviewIds,
    staleReviewCount: staleReviewIds.length,
    staleReviewIds,
    failedReviewIds
  };
}

function buildFlutterApiSurfaceReviewReadinessItems({ enabled, reviewPath, reviewMetadata, contracts }) {
  const items = [];
  if (!enabled) return items;
  const requiredContracts = flutterApiSurfaceReviewRequiredContracts(contracts);

  if (!reviewPath) {
    for (const contract of requiredContracts) {
      items.push(flutterApiSurfaceReviewReadinessItem({
        type: "missing_api_surface_review_file",
        contract,
        reason: "未提供 Flutter API surface review 文件，无法确认该 channel/viewType 的权限、隐私、第三方 SDK 或上架材料复核是否闭合。",
        action: "先用 materials --flutter-api-surface-review-template 生成模板，再为该 contractId 填入真实 reviewer、evidenceRefs、permissionConclusion、privacyConclusion、status/result。"
      }));
    }
    return items.sort(compareFlutterApiSurfaceReviewReadinessItems);
  }

  for (const contract of requiredContracts) {
    const closure = contract.apiSurfaceReviewClosure || {};
    if (closure.closureReady && !closure.placeholder) continue;
    const missing = !closure.matched;
    const placeholder = Boolean(closure.placeholder);
    const blocked = Boolean(closure.blocked);
    items.push(flutterApiSurfaceReviewReadinessItem({
      type: missing
        ? "missing_api_surface_review"
        : (placeholder ? "placeholder_api_surface_review" : (blocked ? "blocked_api_surface_review" : "unclosed_api_surface_review")),
      contract,
      reason: flutterApiSurfaceReviewGapReason({ closure, missing, placeholder, blocked }),
      action: flutterApiSurfaceReviewGapAction({ missing, placeholder, blocked })
    }));
  }

  const currentIds = new Set(requiredContracts.map((contract) => contract.contractId));
  if (reviewMetadata) {
    for (const [contractId, metadata] of reviewMetadata.reviews.entries()) {
      if (currentIds.has(contractId)) continue;
      items.push({
        recordType: "flutter_api_surface_review_readiness_item",
        handoffId: flutterApiSurfaceReviewReadinessHandoffId("stale_api_surface_review_mapping", contractId),
        type: "stale_api_surface_review_mapping",
        contractId,
        channelType: null,
        channelName: null,
        viewType: null,
        sourceEvidenceRef: null,
        apiSurfaceReviewState: null,
        capabilityHints: [],
        privacyTopicHints: [],
        reviewActions: [],
        reviewMatched: true,
        reviewReady: false,
        closureReady: false,
        reviewBlocked: taskEvidenceBlocked(metadata),
        reviewPlaceholder: flutterApiSurfaceReviewPlaceholderFields(metadata).length > 0,
        reviewPlaceholderFields: flutterApiSurfaceReviewPlaceholderFields(metadata),
        reviewer: metadata.reviewer || null,
        reviewStatus: metadata.status || null,
        reviewResult: metadata.result || null,
        evidenceRefs: Array.isArray(metadata.evidenceRefs) ? metadata.evidenceRefs : [],
        permissionConclusion: metadata.permissionConclusion || null,
        privacyConclusion: metadata.privacyConclusion || null,
        thirdPartySdkConclusion: metadata.thirdPartySdkConclusion || null,
        storeMaterialConclusion: metadata.storeMaterialConclusion || null,
        notes: metadata.notes || null,
        reason: "Flutter API surface review 文件包含当前 materials 报告中不存在或不再需要复核的 contractId。",
        action: "删除该 stale 映射，或重新生成 Flutter API surface review 模板后迁移真实复核结论。"
      });
    }
  }

  return items.sort(compareFlutterApiSurfaceReviewReadinessItems);
}

function buildReactNativeTaskOwnerGate({ enabled, taskOwnersPath, tasks, ownerCoverage }) {
  const scope = "react_native_task_owner_readiness";
  if (!enabled) {
    return {
      enabled: false,
      scope,
      ok: true,
      missingTaskOwnersPath: false,
      failedTaskCount: 0,
      unassignedTaskCount: 0,
      unassignedTaskIds: [],
      placeholderTaskCount: 0,
      placeholderTaskIds: [],
      staleTaskCount: 0,
      staleTaskIds: [],
      failedTaskIds: []
    };
  }

  const missingTaskOwnersPath = !taskOwnersPath;
  const allTaskIds = tasks.map((task) => task.taskId).sort();
  const unassignedTaskIds = missingTaskOwnersPath ? allTaskIds : (ownerCoverage.unassignedTaskIds || []);
  const placeholderTaskIds = ownerCoverage.placeholderTaskIds || [];
  const staleTaskIds = ownerCoverage.staleTaskIds || [];
  const failedTaskIds = Array.from(new Set([
    ...unassignedTaskIds,
    ...placeholderTaskIds,
    ...staleTaskIds
  ])).sort();
  return {
    enabled: true,
    scope,
    ok: !missingTaskOwnersPath && failedTaskIds.length === 0,
    missingTaskOwnersPath,
    failedTaskCount: failedTaskIds.length,
    unassignedTaskCount: unassignedTaskIds.length,
    unassignedTaskIds,
    placeholderTaskCount: placeholderTaskIds.length,
    placeholderTaskIds,
    staleTaskCount: staleTaskIds.length,
    staleTaskIds,
    failedTaskIds
  };
}

function buildReactNativeTaskOwnerReadinessItems({ enabled, taskOwnersPath, taskOwners, tasks }) {
  const items = [];
  if (!enabled) return items;

  if (!taskOwnersPath) {
    for (const task of tasks) {
      items.push(reactNativeTaskOwnerReadinessItem({
        type: "missing_task_owners_file",
        task,
        reason: "未提供 React Native task owners 文件，无法确认该 RN 迁移任务是否已有真实负责人。",
        action: "先用 materials --react-native-task-owners-template 生成模板，再为该 taskId 填入真实 owner/team。"
      }));
    }
    return items.sort(compareReactNativeTaskOwnerReadinessItems);
  }

  for (const task of tasks) {
    const ownership = task.ownership || {};
    if (ownership.assignmentReady && !ownership.placeholder) continue;
    const placeholder = Boolean(ownership.placeholder);
    const missingFields = taskOwnerMissingFieldsFromOwnership(ownership);
    items.push(reactNativeTaskOwnerReadinessItem({
      type: placeholder ? "placeholder_owner" : "unassigned_task",
      task,
      reason: placeholder
        ? `owner/team 仍是模板占位：${ownership.placeholderFields.join("、")}`
        : `当前 RN 迁移任务存在，但 React Native task owners 文件缺少真实 ${missingFields.join("、")}。`,
      action: placeholder
        ? "把 TODO_* 占位替换为真实 owner/team，必要时补 status/priority/notes。"
        : `在 React Native task owners 文件 tasks 中补充该 taskId 的真实 ${missingFields.join("、")}。`
    }));
  }

  const currentTaskIds = new Set(tasks.map((task) => task.taskId));
  if (taskOwners) {
    for (const [taskId, metadata] of taskOwners.tasks.entries()) {
      if (currentTaskIds.has(taskId)) continue;
      items.push({
        recordType: "react_native_task_owner_readiness_item",
        handoffId: reactNativeTaskOwnerReadinessHandoffId("stale_task_owner_mapping", taskId),
        type: "stale_task_owner_mapping",
        taskId,
        taskType: null,
        title: null,
        priority: null,
        status: null,
        ownerRole: null,
        sourceKey: null,
        mappingStatus: null,
        moduleName: null,
        methodName: null,
        eventName: null,
        componentName: null,
        evidenceRef: null,
        suggestedPriority: metadata.priority || "unknown",
        ownerMatched: true,
        ownerAssignmentReady: false,
        ownerPlaceholder: taskOwnerPlaceholderFields(metadata).length > 0,
        ownerPlaceholderFields: taskOwnerPlaceholderFields(metadata),
        owner: metadata.owner || null,
        team: metadata.team || null,
        taskOwnerStatus: metadata.status || null,
        taskOwnerPriority: metadata.priority || null,
        notes: metadata.notes || null,
        reason: "React Native task owners 文件包含当前 materials 报告中不存在的 taskId。",
        action: "删除该 stale 映射，或重新生成 React Native task owners 模板后迁移真实负责人信息。"
      });
    }
  }

  return items.sort(compareReactNativeTaskOwnerReadinessItems);
}

function summarizeReactNativeTaskEvidenceCoverage(tasks, taskEvidence, evidenceCoverageEnabled = false) {
  return summarizeAndroidValidationTaskEvidenceCoverage(tasks, taskEvidence, evidenceCoverageEnabled);
}

function buildReactNativeTaskEvidenceGate({ enabled, taskEvidencePath, tasks, evidenceCoverage }) {
  const scope = "react_native_task_evidence_closure";
  if (!enabled) {
    return {
      enabled: false,
      scope,
      ok: true,
      missingTaskEvidencePath: false,
      failedTaskCount: 0,
      openTaskCount: 0,
      openTaskIds: [],
      missingTaskEvidenceCount: 0,
      missingTaskEvidenceIds: [],
      placeholderTaskCount: 0,
      placeholderTaskIds: [],
      blockedTaskCount: 0,
      blockedTaskIds: [],
      staleTaskCount: 0,
      staleTaskIds: [],
      failedTaskIds: []
    };
  }

  const missingTaskEvidencePath = !taskEvidencePath;
  const allTaskIds = tasks.map((task) => task.taskId).sort();
  const openTaskIds = missingTaskEvidencePath ? allTaskIds : (evidenceCoverage.openTaskIds || []);
  const missingTaskEvidenceIds = missingTaskEvidencePath ? allTaskIds : (evidenceCoverage.missingTaskEvidenceIds || []);
  const placeholderTaskIds = evidenceCoverage.placeholderTaskIds || [];
  const blockedTaskIds = evidenceCoverage.blockedTaskIds || [];
  const staleTaskIds = evidenceCoverage.staleTaskIds || [];
  const failedTaskIds = Array.from(new Set([
    ...openTaskIds,
    ...staleTaskIds
  ])).sort();
  return {
    enabled: true,
    scope,
    ok: !missingTaskEvidencePath && failedTaskIds.length === 0,
    missingTaskEvidencePath,
    failedTaskCount: failedTaskIds.length,
    openTaskCount: openTaskIds.length,
    openTaskIds,
    missingTaskEvidenceCount: missingTaskEvidencePath ? allTaskIds.length : (evidenceCoverage.missingTaskEvidenceCount || 0),
    missingTaskEvidenceIds,
    placeholderTaskCount: evidenceCoverage.placeholderTaskCount || 0,
    placeholderTaskIds,
    blockedTaskCount: evidenceCoverage.blockedTaskCount || 0,
    blockedTaskIds,
    staleTaskCount: staleTaskIds.length,
    staleTaskIds,
    failedTaskIds
  };
}

function summarizeFlutterTaskReadiness(tasks) {
  const list = Array.isArray(tasks) ? tasks : [];
  const snapshots = list.map(flutterTaskReadinessSnapshot);
  const ownerReady = snapshots.filter((item) => item.ownerReady);
  const evidenceReady = snapshots.filter((item) => item.evidenceReady);
  return {
    ownerReadyTaskCount: ownerReady.length,
    evidenceReadyTaskCount: evidenceReady.length,
    readyTaskCount: snapshots.filter((item) => item.readyForMigrationReview).length,
    blockedTaskCount: snapshots.filter((item) => item.readinessState === "blocked").length,
    ownerGapTaskCount: snapshots.filter((item) => item.readinessState === "owner_gap").length,
    evidenceGapTaskCount: snapshots.filter((item) => item.readinessState === "evidence_gap").length,
    ownerAndEvidenceGapTaskCount: snapshots.filter((item) => item.readinessState === "owner_and_evidence_gaps").length,
    notReadyTaskCount: snapshots.filter((item) => item.readinessState !== "ready_for_migration_review").length
  };
}

function buildFlutterTaskReadinessGate({
  enabled,
  taskOwnersPath,
  taskEvidencePath,
  tasks,
  readinessSummary
}) {
  const scope = "flutter_task_migration_readiness";
  if (!enabled) {
    return {
      enabled: false,
      scope,
      ok: true,
      missingTaskOwnersPath: false,
      missingTaskEvidencePath: false,
      readyTaskCount: 0,
      failedTaskCount: 0,
      blockedTaskCount: 0,
      ownerGapTaskCount: 0,
      evidenceGapTaskCount: 0,
      ownerAndEvidenceGapTaskCount: 0,
      readyTaskIds: [],
      blockedTaskIds: [],
      ownerGapTaskIds: [],
      evidenceGapTaskIds: [],
      ownerAndEvidenceGapTaskIds: [],
      failedTaskIds: []
    };
  }

  const list = Array.isArray(tasks) ? tasks : [];
  const snapshots = list.map(flutterTaskReadinessSnapshot);
  const taskIdsByState = (state) => snapshots.filter((item) => item.readinessState === state).map((item) => item.taskId).sort();
  const readyTaskIds = snapshots.filter((item) => item.readyForMigrationReview).map((item) => item.taskId).sort();
  const failed = snapshots.filter((item) => !item.readyForMigrationReview);
  const failedTaskIds = failed.map((item) => item.taskId).sort();
  const missingTaskOwnersPath = list.length > 0 && !taskOwnersPath;
  const missingTaskEvidencePath = list.length > 0 && !taskEvidencePath;
  return {
    enabled: true,
    scope,
    ok: !missingTaskOwnersPath && !missingTaskEvidencePath && failedTaskIds.length === 0,
    missingTaskOwnersPath,
    missingTaskEvidencePath,
    readyTaskCount: readinessSummary?.readyTaskCount || 0,
    failedTaskCount: failedTaskIds.length,
    blockedTaskCount: readinessSummary?.blockedTaskCount || 0,
    ownerGapTaskCount: readinessSummary?.ownerGapTaskCount || 0,
    evidenceGapTaskCount: readinessSummary?.evidenceGapTaskCount || 0,
    ownerAndEvidenceGapTaskCount: readinessSummary?.ownerAndEvidenceGapTaskCount || 0,
    readyTaskIds,
    blockedTaskIds: taskIdsByState("blocked"),
    ownerGapTaskIds: taskIdsByState("owner_gap"),
    evidenceGapTaskIds: taskIdsByState("evidence_gap"),
    ownerAndEvidenceGapTaskIds: taskIdsByState("owner_and_evidence_gaps"),
    failedTaskIds
  };
}

function flutterTaskReadinessSnapshot(task) {
  const ownership = task?.ownership || {};
  const evidenceClosure = task?.evidenceClosure || {};
  const taskAssignmentReady = ownership.assignmentReady === true;
  const taskClosureReady = evidenceClosure.closureReady === true;
  const ownerBlocked = ownership.status === "blocked";
  const evidenceBlocked = evidenceClosure.blocked === true;
  const ownerReady = taskAssignmentReady && !ownerBlocked;
  const evidenceReady = taskClosureReady && !evidenceBlocked;
  const readyForMigrationReview = ownerReady && evidenceReady;
  const readinessState = flutterTaskReadinessState({
    taskAssignmentReady,
    taskClosureReady,
    ownerBlocked,
    evidenceBlocked,
    readyForMigrationReview
  });
  return {
    taskId: task?.taskId || "unknown",
    ownerReady,
    evidenceReady,
    readyForMigrationReview,
    readinessState
  };
}

function summarizeReactNativeTaskReadiness(tasks) {
  const list = Array.isArray(tasks) ? tasks : [];
  const snapshots = list.map(reactNativeTaskReadinessSnapshot);
  const ownerReady = snapshots.filter((item) => item.ownerReady);
  const evidenceReady = snapshots.filter((item) => item.evidenceReady);
  return {
    ownerReadyTaskCount: ownerReady.length,
    evidenceReadyTaskCount: evidenceReady.length,
    readyTaskCount: snapshots.filter((item) => item.readyForMigrationReview).length,
    blockedTaskCount: snapshots.filter((item) => item.readinessState === "blocked").length,
    ownerGapTaskCount: snapshots.filter((item) => item.readinessState === "owner_gap").length,
    evidenceGapTaskCount: snapshots.filter((item) => item.readinessState === "evidence_gap").length,
    ownerAndEvidenceGapTaskCount: snapshots.filter((item) => item.readinessState === "owner_and_evidence_gaps").length,
    notReadyTaskCount: snapshots.filter((item) => item.readinessState !== "ready_for_migration_review").length
  };
}

function buildReactNativeTaskReadinessGate({
  enabled,
  taskOwnersPath,
  taskEvidencePath,
  tasks,
  readinessSummary
}) {
  const scope = "react_native_task_migration_readiness";
  if (!enabled) {
    return {
      enabled: false,
      scope,
      ok: true,
      missingTaskOwnersPath: false,
      missingTaskEvidencePath: false,
      readyTaskCount: 0,
      failedTaskCount: 0,
      blockedTaskCount: 0,
      ownerGapTaskCount: 0,
      evidenceGapTaskCount: 0,
      ownerAndEvidenceGapTaskCount: 0,
      readyTaskIds: [],
      blockedTaskIds: [],
      ownerGapTaskIds: [],
      evidenceGapTaskIds: [],
      ownerAndEvidenceGapTaskIds: [],
      failedTaskIds: []
    };
  }

  const list = Array.isArray(tasks) ? tasks : [];
  const snapshots = list.map(reactNativeTaskReadinessSnapshot);
  const taskIdsByState = (state) => snapshots.filter((item) => item.readinessState === state).map((item) => item.taskId).sort();
  const readyTaskIds = snapshots.filter((item) => item.readyForMigrationReview).map((item) => item.taskId).sort();
  const failed = snapshots.filter((item) => !item.readyForMigrationReview);
  const failedTaskIds = failed.map((item) => item.taskId).sort();
  const missingTaskOwnersPath = list.length > 0 && !taskOwnersPath;
  const missingTaskEvidencePath = list.length > 0 && !taskEvidencePath;
  return {
    enabled: true,
    scope,
    ok: !missingTaskOwnersPath && !missingTaskEvidencePath && failedTaskIds.length === 0,
    missingTaskOwnersPath,
    missingTaskEvidencePath,
    readyTaskCount: readinessSummary?.readyTaskCount || 0,
    failedTaskCount: failedTaskIds.length,
    blockedTaskCount: readinessSummary?.blockedTaskCount || 0,
    ownerGapTaskCount: readinessSummary?.ownerGapTaskCount || 0,
    evidenceGapTaskCount: readinessSummary?.evidenceGapTaskCount || 0,
    ownerAndEvidenceGapTaskCount: readinessSummary?.ownerAndEvidenceGapTaskCount || 0,
    readyTaskIds,
    blockedTaskIds: taskIdsByState("blocked"),
    ownerGapTaskIds: taskIdsByState("owner_gap"),
    evidenceGapTaskIds: taskIdsByState("evidence_gap"),
    ownerAndEvidenceGapTaskIds: taskIdsByState("owner_and_evidence_gaps"),
    failedTaskIds
  };
}

function reactNativeTaskReadinessSnapshot(task) {
  const ownership = task?.ownership || {};
  const evidenceClosure = task?.evidenceClosure || {};
  const taskAssignmentReady = ownership.assignmentReady === true;
  const taskClosureReady = evidenceClosure.closureReady === true;
  const ownerBlocked = ownership.status === "blocked";
  const evidenceBlocked = evidenceClosure.blocked === true;
  const ownerReady = taskAssignmentReady && !ownerBlocked;
  const evidenceReady = taskClosureReady && !evidenceBlocked;
  const readyForMigrationReview = ownerReady && evidenceReady;
  const readinessState = reactNativeTaskReadinessState({
    taskAssignmentReady,
    taskClosureReady,
    ownerBlocked,
    evidenceBlocked,
    readyForMigrationReview
  });
  return {
    taskId: task?.taskId || "unknown",
    ownerReady,
    evidenceReady,
    readyForMigrationReview,
    readinessState
  };
}

function buildReactNativeTaskEvidenceReadinessItems({ enabled, taskEvidencePath, taskEvidence, tasks }) {
  const items = [];
  if (!enabled) return items;

  if (!taskEvidencePath) {
    for (const task of tasks) {
      items.push(reactNativeTaskEvidenceReadinessItem({
        type: "missing_task_evidence_file",
        task,
        reason: "未提供 React Native task evidence 文件，无法确认该 RN 迁移任务是否已有本地迁移证据。",
        action: "先用 materials --react-native-task-evidence-template 生成模板，再为该 taskId 填入真实 reviewer、evidenceRefs、status/result。"
      }));
    }
    return items.sort(compareReactNativeTaskEvidenceReadinessItems);
  }

  for (const task of tasks) {
    const evidenceClosure = task.evidenceClosure || {};
    if (evidenceClosure.closureReady && !evidenceClosure.placeholder) continue;
    const placeholder = Boolean(evidenceClosure.placeholder);
    const blocked = Boolean(evidenceClosure.blocked);
    const missing = !evidenceClosure.matched;
    items.push(reactNativeTaskEvidenceReadinessItem({
      type: missing
        ? "missing_task_evidence"
        : (placeholder ? "placeholder_evidence" : (blocked ? "blocked_task_evidence" : "unclosed_task_evidence")),
      task,
      reason: reactNativeTaskEvidenceGapReason({ evidenceClosure, missing, placeholder, blocked }),
      action: reactNativeTaskEvidenceGapAction({ missing, placeholder, blocked })
    }));
  }

  const currentTaskIds = new Set(tasks.map((task) => task.taskId));
  if (taskEvidence) {
    for (const [taskId, metadata] of taskEvidence.tasks.entries()) {
      if (currentTaskIds.has(taskId)) continue;
      items.push({
        recordType: "react_native_task_evidence_readiness_item",
        handoffId: reactNativeTaskEvidenceReadinessHandoffId("stale_task_evidence_mapping", taskId),
        type: "stale_task_evidence_mapping",
        taskId,
        taskType: null,
        title: null,
        priority: null,
        status: null,
        ownerRole: null,
        sourceKey: null,
        mappingStatus: null,
        moduleName: null,
        methodName: null,
        eventName: null,
        componentName: null,
        sourceEvidenceRef: null,
        suggestedPriority: metadata.priority || "unknown",
        evidenceMatched: true,
        evidenceReady: false,
        closureReady: false,
        evidenceBlocked: taskEvidenceBlocked(metadata),
        evidencePlaceholder: taskEvidencePlaceholderFields(metadata).length > 0,
        evidencePlaceholderFields: taskEvidencePlaceholderFields(metadata),
        reviewer: metadata.reviewer || null,
        taskEvidenceStatus: metadata.status || null,
        taskEvidenceResult: metadata.result || null,
        evidenceRefs: Array.isArray(metadata.evidenceRefs) ? metadata.evidenceRefs : [],
        notes: metadata.notes || null,
        reason: "React Native task evidence 文件包含当前 materials 报告中不存在的 taskId。",
        action: "删除该 stale 映射，或重新生成 React Native task evidence 模板后迁移真实迁移证据信息。"
      });
    }
  }

  return items.sort(compareReactNativeTaskEvidenceReadinessItems);
}

function summarizeAndroidValidationTaskEvidenceCoverage(tasks, taskEvidence, evidenceCoverageEnabled = false) {
  if (!taskEvidence) {
    return {
      taskEvidencePath: null,
      closedTaskCount: 0,
      openTaskCount: evidenceCoverageEnabled ? tasks.length : 0,
      openTaskIds: evidenceCoverageEnabled ? tasks.map((task) => task.taskId).sort() : [],
      missingTaskEvidenceCount: evidenceCoverageEnabled ? tasks.length : 0,
      missingTaskEvidenceIds: evidenceCoverageEnabled ? tasks.map((task) => task.taskId).sort() : [],
      placeholderTaskCount: 0,
      placeholderTaskIds: [],
      blockedTaskCount: 0,
      blockedTaskIds: [],
      staleTaskCount: 0,
      staleTaskIds: [],
      byStatus: {},
      byResult: {}
    };
  }

  const closed = tasks.filter((task) => task.evidenceClosure && task.evidenceClosure.closureReady);
  const open = tasks.filter((task) => !task.evidenceClosure || !task.evidenceClosure.closureReady);
  const missing = tasks.filter((task) => !task.evidenceClosure || !task.evidenceClosure.matched);
  const placeholder = tasks.filter((task) => task.evidenceClosure && task.evidenceClosure.placeholder);
  const blocked = tasks.filter((task) => task.evidenceClosure && task.evidenceClosure.blocked);
  const currentTaskIds = new Set(tasks.map((task) => task.taskId));
  const staleTaskIds = Array.from(taskEvidence.tasks.keys()).filter((taskId) => !currentTaskIds.has(taskId)).sort();
  const matched = tasks.filter((task) => task.evidenceClosure && task.evidenceClosure.matched);
  return {
    taskEvidencePath: taskEvidence.taskEvidencePath,
    closedTaskCount: closed.length,
    openTaskCount: open.length,
    openTaskIds: open.map((task) => task.taskId).sort(),
    missingTaskEvidenceCount: missing.length,
    missingTaskEvidenceIds: missing.map((task) => task.taskId).sort(),
    placeholderTaskCount: placeholder.length,
    placeholderTaskIds: placeholder.map((task) => task.taskId).sort(),
    blockedTaskCount: blocked.length,
    blockedTaskIds: blocked.map((task) => task.taskId).sort(),
    staleTaskCount: staleTaskIds.length,
    staleTaskIds,
    byStatus: countTaskEvidence(matched, "status"),
    byResult: countTaskEvidence(matched, "result")
  };
}

function buildAndroidValidationTaskEvidenceGate({ enabled, taskEvidencePath, tasks, evidenceCoverage }) {
  const scope = "android_validation_task_evidence_closure";
  if (!enabled) {
    return {
      enabled: false,
      scope,
      ok: true,
      missingTaskEvidencePath: false,
      failedTaskCount: 0,
      openTaskCount: 0,
      openTaskIds: [],
      missingTaskEvidenceCount: 0,
      missingTaskEvidenceIds: [],
      placeholderTaskCount: 0,
      placeholderTaskIds: [],
      blockedTaskCount: 0,
      blockedTaskIds: [],
      staleTaskCount: 0,
      staleTaskIds: [],
      failedTaskIds: []
    };
  }

  const missingTaskEvidencePath = !taskEvidencePath;
  const allTaskIds = tasks.map((task) => task.taskId).sort();
  const openTaskIds = missingTaskEvidencePath ? allTaskIds : (evidenceCoverage.openTaskIds || []);
  const missingTaskEvidenceIds = missingTaskEvidencePath ? allTaskIds : (evidenceCoverage.missingTaskEvidenceIds || []);
  const placeholderTaskIds = evidenceCoverage.placeholderTaskIds || [];
  const blockedTaskIds = evidenceCoverage.blockedTaskIds || [];
  const staleTaskIds = evidenceCoverage.staleTaskIds || [];
  const failedTaskIds = Array.from(new Set([
    ...openTaskIds,
    ...staleTaskIds
  ])).sort();
  return {
    enabled: true,
    scope,
    ok: !missingTaskEvidencePath && failedTaskIds.length === 0,
    missingTaskEvidencePath,
    failedTaskCount: failedTaskIds.length,
    openTaskCount: openTaskIds.length,
    openTaskIds,
    missingTaskEvidenceCount: missingTaskEvidencePath ? allTaskIds.length : (evidenceCoverage.missingTaskEvidenceCount || 0),
    missingTaskEvidenceIds,
    placeholderTaskCount: evidenceCoverage.placeholderTaskCount || 0,
    placeholderTaskIds,
    blockedTaskCount: evidenceCoverage.blockedTaskCount || 0,
    blockedTaskIds,
    staleTaskCount: staleTaskIds.length,
    staleTaskIds,
    failedTaskIds
  };
}

function summarizeAndroidValidationTaskReadiness(tasks) {
  const list = Array.isArray(tasks) ? tasks : [];
  const snapshots = list.map(androidValidationTaskReadinessSnapshot);
  const ownerReady = snapshots.filter((item) => item.ownerReady);
  const evidenceReady = snapshots.filter((item) => item.evidenceReady);
  return {
    ownerReadyTaskCount: ownerReady.length,
    evidenceReadyTaskCount: evidenceReady.length,
    readyTaskCount: snapshots.filter((item) => item.readyForReleaseReview).length,
    blockedTaskCount: snapshots.filter((item) => item.readinessState === "blocked").length,
    ownerGapTaskCount: snapshots.filter((item) => item.readinessState === "owner_gap").length,
    evidenceGapTaskCount: snapshots.filter((item) => item.readinessState === "evidence_gap").length,
    ownerAndEvidenceGapTaskCount: snapshots.filter((item) => item.readinessState === "owner_and_evidence_gaps").length,
    notReadyTaskCount: snapshots.filter((item) => item.readinessState !== "ready_for_release_review").length
  };
}

function buildAndroidValidationTaskReadinessGate({
  enabled,
  taskOwnersPath,
  taskEvidencePath,
  tasks,
  readinessSummary
}) {
  const scope = "android_validation_task_release_readiness";
  if (!enabled) {
    return {
      enabled: false,
      scope,
      ok: true,
      missingTaskOwnersPath: false,
      missingTaskEvidencePath: false,
      readyTaskCount: 0,
      failedTaskCount: 0,
      blockedTaskCount: 0,
      ownerGapTaskCount: 0,
      evidenceGapTaskCount: 0,
      ownerAndEvidenceGapTaskCount: 0,
      readyTaskIds: [],
      blockedTaskIds: [],
      ownerGapTaskIds: [],
      evidenceGapTaskIds: [],
      ownerAndEvidenceGapTaskIds: [],
      failedTaskIds: []
    };
  }

  const list = Array.isArray(tasks) ? tasks : [];
  const snapshots = list.map(androidValidationTaskReadinessSnapshot);
  const taskIdsByState = (state) => snapshots.filter((item) => item.readinessState === state).map((item) => item.taskId).sort();
  const readyTaskIds = snapshots.filter((item) => item.readyForReleaseReview).map((item) => item.taskId).sort();
  const failed = snapshots.filter((item) => !item.readyForReleaseReview);
  const failedTaskIds = failed.map((item) => item.taskId).sort();
  const missingTaskOwnersPath = list.length > 0 && !taskOwnersPath;
  const missingTaskEvidencePath = list.length > 0 && !taskEvidencePath;
  return {
    enabled: true,
    scope,
    ok: !missingTaskOwnersPath && !missingTaskEvidencePath && failedTaskIds.length === 0,
    missingTaskOwnersPath,
    missingTaskEvidencePath,
    readyTaskCount: readinessSummary?.readyTaskCount || 0,
    failedTaskCount: failedTaskIds.length,
    blockedTaskCount: readinessSummary?.blockedTaskCount || 0,
    ownerGapTaskCount: readinessSummary?.ownerGapTaskCount || 0,
    evidenceGapTaskCount: readinessSummary?.evidenceGapTaskCount || 0,
    ownerAndEvidenceGapTaskCount: readinessSummary?.ownerAndEvidenceGapTaskCount || 0,
    readyTaskIds,
    blockedTaskIds: taskIdsByState("blocked"),
    ownerGapTaskIds: taskIdsByState("owner_gap"),
    evidenceGapTaskIds: taskIdsByState("evidence_gap"),
    ownerAndEvidenceGapTaskIds: taskIdsByState("owner_and_evidence_gaps"),
    failedTaskIds
  };
}

function androidValidationTaskReadinessSnapshot(task) {
  const ownership = task?.ownership || {};
  const evidenceClosure = task?.evidenceClosure || {};
  const taskAssignmentReady = ownership.assignmentReady === true;
  const taskClosureReady = evidenceClosure.closureReady === true;
  const ownerBlocked = ownership.status === "blocked";
  const evidenceBlocked = evidenceClosure.blocked === true;
  const ownerReady = taskAssignmentReady && !ownerBlocked;
  const evidenceReady = taskClosureReady && !evidenceBlocked;
  const readyForReleaseReview = ownerReady && evidenceReady;
  const readinessState = androidValidationTaskReadinessState({
    taskAssignmentReady,
    taskClosureReady,
    ownerBlocked,
    evidenceBlocked,
    readyForReleaseReview
  });
  return {
    taskId: task?.taskId || "unknown",
    ownerReady,
    evidenceReady,
    readyForReleaseReview,
    readinessState
  };
}

function buildAndroidValidationTaskEvidenceReadinessItems({ enabled, taskEvidencePath, taskEvidence, tasks }) {
  const items = [];
  if (!enabled) return items;

  if (!taskEvidencePath) {
    for (const task of tasks) {
      items.push(androidValidationTaskEvidenceReadinessItem({
        type: "missing_task_evidence_file",
        task,
        reason: "未提供 task evidence 文件，无法确认该 Android 验证任务是否已有本地验收证据。",
        action: "先用 materials --task-evidence-template 生成模板，再为该 taskId 填入真实 reviewer、evidenceRefs、status/result。"
      }));
    }
    return items.sort(compareAndroidValidationTaskEvidenceReadinessItems);
  }

  for (const task of tasks) {
    const evidenceClosure = task.evidenceClosure || {};
    if (evidenceClosure.closureReady && !evidenceClosure.placeholder) continue;
    const placeholder = Boolean(evidenceClosure.placeholder);
    const blocked = Boolean(evidenceClosure.blocked);
    const missing = !evidenceClosure.matched;
    items.push(androidValidationTaskEvidenceReadinessItem({
      type: missing
        ? "missing_task_evidence"
        : (placeholder ? "placeholder_evidence" : (blocked ? "blocked_task_evidence" : "unclosed_task_evidence")),
      task,
      reason: androidValidationTaskEvidenceGapReason({ evidenceClosure, missing, placeholder, blocked }),
      action: androidValidationTaskEvidenceGapAction({ missing, placeholder, blocked })
    }));
  }

  const currentTaskIds = new Set(tasks.map((task) => task.taskId));
  if (taskEvidence) {
    for (const [taskId, metadata] of taskEvidence.tasks.entries()) {
      if (currentTaskIds.has(taskId)) continue;
      items.push({
        recordType: "android_validation_task_evidence_readiness_item",
        handoffId: androidValidationTaskEvidenceReadinessHandoffId("stale_task_evidence_mapping", taskId),
        type: "stale_task_evidence_mapping",
        taskId,
        category: null,
        categoryLabel: null,
        taskType: null,
        title: null,
        priority: null,
        status: null,
        ownerRole: null,
        targetName: null,
        sourceEvidenceRef: null,
        suggestedPriority: metadata.priority || "unknown",
        evidenceMatched: true,
        evidenceReady: false,
        closureReady: false,
        evidenceBlocked: taskEvidenceBlocked(metadata),
        evidencePlaceholder: taskEvidencePlaceholderFields(metadata).length > 0,
        evidencePlaceholderFields: taskEvidencePlaceholderFields(metadata),
        reviewer: metadata.reviewer || null,
        taskEvidenceStatus: metadata.status || null,
        taskEvidenceResult: metadata.result || null,
        evidenceRefs: Array.isArray(metadata.evidenceRefs) ? metadata.evidenceRefs : [],
        notes: metadata.notes || null,
        reason: "task evidence 文件包含当前 materials 报告中不存在的 taskId。",
        action: "删除该 stale 映射，或重新生成 task evidence 模板后迁移真实验收证据信息。"
      });
    }
  }

  return items.sort(compareAndroidValidationTaskEvidenceReadinessItems);
}

function androidValidationTaskOwnerReadinessItem({ type, task, reason, action }) {
  const ownership = task.ownership || {};
  return {
    recordType: "android_validation_task_owner_readiness_item",
    handoffId: androidValidationTaskOwnerReadinessHandoffId(type, task.taskId),
    type,
    taskId: task.taskId,
    category: task.category,
    categoryLabel: task.categoryLabel,
    taskType: task.taskType,
    title: task.title,
    priority: task.priority,
    status: task.status,
    ownerRole: task.ownerRole,
    targetName: task.targetName || null,
    evidenceRef: evidenceRef(task.evidence),
    suggestedPriority: task.priority || "unknown",
    ownerMatched: Boolean(ownership.matched),
    ownerAssignmentReady: Boolean(ownership.assignmentReady),
    ownerPlaceholder: Boolean(ownership.placeholder),
    ownerPlaceholderFields: Array.isArray(ownership.placeholderFields) ? ownership.placeholderFields : [],
    owner: ownership.owner || null,
    team: ownership.team || null,
    taskOwnerStatus: ownership.status || null,
    taskOwnerPriority: ownership.priority || null,
    notes: ownership.notes || null,
    reason,
    action
  };
}

function arktsPermissionGapOwnerReadinessItem({ type, gap, reason, action }) {
  const ownership = gap.ownership || {};
  return {
    recordType: "arkts_permission_gap_owner_readiness_item",
    handoffId: arktsPermissionGapOwnerReadinessHandoffId(type, gap.gapId),
    type,
    gapId: gap.gapId,
    category: gap.category,
    capability: gap.capability,
    apiKind: gap.apiKind,
    module: gap.module || null,
    symbol: gap.symbol || null,
    missingPermissions: Array.isArray(gap.missingPermissions) ? gap.missingPermissions : [],
    evidenceRef: evidenceRef(gap.evidence),
    suggestedPriority: gap.suggestedPriority || arktsPermissionGapPriority(gap),
    ownerMatched: Boolean(ownership.matched),
    ownerAssignmentReady: Boolean(ownership.assignmentReady),
    ownerPlaceholder: Boolean(ownership.placeholder),
    ownerPlaceholderFields: Array.isArray(ownership.placeholderFields) ? ownership.placeholderFields : [],
    owner: ownership.owner || null,
    team: ownership.team || null,
    gapOwnerStatus: ownership.status || null,
    gapOwnerPriority: ownership.priority || null,
    notes: ownership.notes || null,
    reason,
    action
  };
}

function arktsPermissionGapEvidenceReadinessItem({ type, gap, reason, action }) {
  const evidenceClosure = gap.evidenceClosure || {};
  return {
    recordType: "arkts_permission_gap_evidence_readiness_item",
    handoffId: arktsPermissionGapEvidenceReadinessHandoffId(type, gap.gapId),
    type,
    gapId: gap.gapId,
    category: gap.category,
    capability: gap.capability,
    apiKind: gap.apiKind,
    module: gap.module || null,
    symbol: gap.symbol || null,
    missingPermissions: Array.isArray(gap.missingPermissions) ? gap.missingPermissions : [],
    sourceEvidenceRef: evidenceRef(gap.evidence),
    suggestedPriority: gap.suggestedPriority || arktsPermissionGapPriority(gap),
    evidenceMatched: Boolean(evidenceClosure.matched),
    evidenceReady: Boolean(evidenceClosure.evidenceReady),
    closureReady: Boolean(evidenceClosure.closureReady),
    evidenceBlocked: Boolean(evidenceClosure.blocked),
    evidencePlaceholder: Boolean(evidenceClosure.placeholder),
    evidencePlaceholderFields: Array.isArray(evidenceClosure.placeholderFields) ? evidenceClosure.placeholderFields : [],
    reviewer: evidenceClosure.reviewer || null,
    gapEvidenceStatus: evidenceClosure.status || null,
    gapEvidenceResult: evidenceClosure.result || null,
    evidenceRefs: Array.isArray(evidenceClosure.evidenceRefs) ? evidenceClosure.evidenceRefs : [],
    notes: evidenceClosure.notes || null,
    reason,
    action
  };
}

function flutterTaskOwnerReadinessItem({ type, task, reason, action }) {
  const ownership = task.ownership || {};
  return {
    recordType: "flutter_task_owner_readiness_item",
    handoffId: flutterTaskOwnerReadinessHandoffId(type, task.taskId),
    type,
    taskId: task.taskId,
    taskType: task.taskType,
    title: task.title,
    priority: task.priority,
    status: task.status,
    ownerRole: task.ownerRole,
    sourceKey: task.sourceKey || null,
    dependencyName: task.dependencyName || null,
    channelName: task.channelName || null,
    viewType: task.viewType || null,
    evidenceRef: evidenceRef(task.evidence),
    suggestedPriority: task.priority || "unknown",
    ownerMatched: Boolean(ownership.matched),
    ownerAssignmentReady: Boolean(ownership.assignmentReady),
    ownerPlaceholder: Boolean(ownership.placeholder),
    ownerPlaceholderFields: Array.isArray(ownership.placeholderFields) ? ownership.placeholderFields : [],
    owner: ownership.owner || null,
    team: ownership.team || null,
    taskOwnerStatus: ownership.status || null,
    taskOwnerPriority: ownership.priority || null,
    notes: ownership.notes || null,
    reason,
    action
  };
}

function flutterTaskEvidenceReadinessItem({ type, task, reason, action }) {
  const evidenceClosure = task.evidenceClosure || {};
  return {
    recordType: "flutter_task_evidence_readiness_item",
    handoffId: flutterTaskEvidenceReadinessHandoffId(type, task.taskId),
    type,
    taskId: task.taskId,
    taskType: task.taskType,
    title: task.title,
    priority: task.priority,
    status: task.status,
    ownerRole: task.ownerRole,
    sourceKey: task.sourceKey || null,
    dependencyName: task.dependencyName || null,
    channelName: task.channelName || null,
    viewType: task.viewType || null,
    sourceEvidenceRef: evidenceRef(task.evidence),
    suggestedPriority: task.priority || "unknown",
    evidenceMatched: Boolean(evidenceClosure.matched),
    evidenceReady: Boolean(evidenceClosure.evidenceReady),
    closureReady: Boolean(evidenceClosure.closureReady),
    evidenceBlocked: Boolean(evidenceClosure.blocked),
    evidencePlaceholder: Boolean(evidenceClosure.placeholder),
    evidencePlaceholderFields: Array.isArray(evidenceClosure.placeholderFields) ? evidenceClosure.placeholderFields : [],
    reviewer: evidenceClosure.reviewer || null,
    taskEvidenceStatus: evidenceClosure.status || null,
    taskEvidenceResult: evidenceClosure.result || null,
    evidenceRefs: Array.isArray(evidenceClosure.evidenceRefs) ? evidenceClosure.evidenceRefs : [],
    notes: evidenceClosure.notes || null,
    reason,
    action
  };
}

function reactNativeTaskOwnerReadinessItem({ type, task, reason, action }) {
  const ownership = task.ownership || {};
  return {
    recordType: "react_native_task_owner_readiness_item",
    handoffId: reactNativeTaskOwnerReadinessHandoffId(type, task.taskId),
    type,
    taskId: task.taskId,
    taskType: task.taskType,
    title: task.title,
    priority: task.priority,
    status: task.status,
    ownerRole: task.ownerRole,
    sourceKey: task.sourceKey || null,
    mappingStatus: task.mappingStatus || null,
    moduleName: task.moduleName || null,
    methodName: task.methodName || null,
    eventName: task.eventName || null,
    componentName: task.componentName || null,
    evidenceRef: evidenceRef(task.evidence),
    suggestedPriority: task.priority || "unknown",
    ownerMatched: Boolean(ownership.matched),
    ownerAssignmentReady: Boolean(ownership.assignmentReady),
    ownerPlaceholder: Boolean(ownership.placeholder),
    ownerPlaceholderFields: Array.isArray(ownership.placeholderFields) ? ownership.placeholderFields : [],
    owner: ownership.owner || null,
    team: ownership.team || null,
    taskOwnerStatus: ownership.status || null,
    taskOwnerPriority: ownership.priority || null,
    notes: ownership.notes || null,
    reason,
    action
  };
}

function reactNativeTaskEvidenceReadinessItem({ type, task, reason, action }) {
  const evidenceClosure = task.evidenceClosure || {};
  return {
    recordType: "react_native_task_evidence_readiness_item",
    handoffId: reactNativeTaskEvidenceReadinessHandoffId(type, task.taskId),
    type,
    taskId: task.taskId,
    taskType: task.taskType,
    title: task.title,
    priority: task.priority,
    status: task.status,
    ownerRole: task.ownerRole,
    sourceKey: task.sourceKey || null,
    mappingStatus: task.mappingStatus || null,
    moduleName: task.moduleName || null,
    methodName: task.methodName || null,
    eventName: task.eventName || null,
    componentName: task.componentName || null,
    sourceEvidenceRef: evidenceRef(task.evidence),
    suggestedPriority: task.priority || "unknown",
    evidenceMatched: Boolean(evidenceClosure.matched),
    evidenceReady: Boolean(evidenceClosure.evidenceReady),
    closureReady: Boolean(evidenceClosure.closureReady),
    evidenceBlocked: Boolean(evidenceClosure.blocked),
    evidencePlaceholder: Boolean(evidenceClosure.placeholder),
    evidencePlaceholderFields: Array.isArray(evidenceClosure.placeholderFields) ? evidenceClosure.placeholderFields : [],
    reviewer: evidenceClosure.reviewer || null,
    taskEvidenceStatus: evidenceClosure.status || null,
    taskEvidenceResult: evidenceClosure.result || null,
    evidenceRefs: Array.isArray(evidenceClosure.evidenceRefs) ? evidenceClosure.evidenceRefs : [],
    notes: evidenceClosure.notes || null,
    reason,
    action
  };
}

function devEcoBuildLogTaskOwnerReadinessItem({ type, task, reason, action }) {
  const ownership = task.ownership || {};
  return {
    recordType: "deveco_build_log_task_owner_readiness_item",
    handoffId: devEcoBuildLogTaskOwnerReadinessHandoffId(type, task.taskId),
    type,
    taskId: task.taskId,
    category: task.category,
    categoryLabel: task.categoryLabel,
    sourceIssueType: task.sourceIssueType,
    taskType: task.taskType,
    title: task.title,
    priority: task.priority,
    status: task.status,
    ownerRole: task.ownerRole,
    ownerLane: task.ownerLane || null,
    primaryOwnerRole: task.primaryOwnerRole || null,
    triageOrder: task.triageOrder ?? null,
    evidenceRef: evidenceRef(task.evidence),
    suggestedPriority: task.priority || "unknown",
    ownerMatched: Boolean(ownership.matched),
    ownerAssignmentReady: Boolean(ownership.assignmentReady),
    ownerPlaceholder: Boolean(ownership.placeholder),
    ownerPlaceholderFields: Array.isArray(ownership.placeholderFields) ? ownership.placeholderFields : [],
    owner: ownership.owner || null,
    team: ownership.team || null,
    taskOwnerStatus: ownership.status || null,
    taskOwnerPriority: ownership.priority || null,
    notes: ownership.notes || null,
    reason,
    action
  };
}

function devEcoBuildLogTaskEvidenceReadinessItem({ type, task, reason, action }) {
  const evidenceClosure = task.evidenceClosure || {};
  return {
    recordType: "deveco_build_log_task_evidence_readiness_item",
    handoffId: devEcoBuildLogTaskEvidenceReadinessHandoffId(type, task.taskId),
    type,
    taskId: task.taskId,
    category: task.category,
    categoryLabel: task.categoryLabel,
    sourceIssueType: task.sourceIssueType,
    taskType: task.taskType,
    title: task.title,
    priority: task.priority,
    status: task.status,
    ownerRole: task.ownerRole,
    ownerLane: task.ownerLane || null,
    primaryOwnerRole: task.primaryOwnerRole || null,
    triageOrder: task.triageOrder ?? null,
    sourceEvidenceRef: evidenceRef(task.evidence),
    suggestedPriority: task.priority || "unknown",
    evidenceMatched: Boolean(evidenceClosure.matched),
    evidenceReady: Boolean(evidenceClosure.evidenceReady),
    closureReady: Boolean(evidenceClosure.closureReady),
    evidenceBlocked: Boolean(evidenceClosure.blocked),
    evidencePlaceholder: Boolean(evidenceClosure.placeholder),
    evidencePlaceholderFields: Array.isArray(evidenceClosure.placeholderFields) ? evidenceClosure.placeholderFields : [],
    reviewer: evidenceClosure.reviewer || null,
    taskEvidenceStatus: evidenceClosure.status || null,
    taskEvidenceResult: evidenceClosure.result || null,
    evidenceRefs: Array.isArray(evidenceClosure.evidenceRefs) ? evidenceClosure.evidenceRefs : [],
    notes: evidenceClosure.notes || null,
    reason,
    action
  };
}

function androidValidationTaskEvidenceReadinessItem({ type, task, reason, action }) {
  const evidenceClosure = task.evidenceClosure || {};
  return {
    recordType: "android_validation_task_evidence_readiness_item",
    handoffId: androidValidationTaskEvidenceReadinessHandoffId(type, task.taskId),
    type,
    taskId: task.taskId,
    category: task.category,
    categoryLabel: task.categoryLabel,
    taskType: task.taskType,
    title: task.title,
    priority: task.priority,
    status: task.status,
    ownerRole: task.ownerRole,
    targetName: task.targetName || null,
    sourceEvidenceRef: evidenceRef(task.evidence),
    suggestedPriority: task.priority || "unknown",
    evidenceMatched: Boolean(evidenceClosure.matched),
    evidenceReady: Boolean(evidenceClosure.evidenceReady),
    closureReady: Boolean(evidenceClosure.closureReady),
    evidenceBlocked: Boolean(evidenceClosure.blocked),
    evidencePlaceholder: Boolean(evidenceClosure.placeholder),
    evidencePlaceholderFields: Array.isArray(evidenceClosure.placeholderFields) ? evidenceClosure.placeholderFields : [],
    reviewer: evidenceClosure.reviewer || null,
    taskEvidenceStatus: evidenceClosure.status || null,
    taskEvidenceResult: evidenceClosure.result || null,
    evidenceRefs: Array.isArray(evidenceClosure.evidenceRefs) ? evidenceClosure.evidenceRefs : [],
    notes: evidenceClosure.notes || null,
    reason,
    action
  };
}

function flutterApiSurfaceReviewReadinessItem({ type, contract, reason, action }) {
  const closure = contract.apiSurfaceReviewClosure || {};
  return {
    recordType: "flutter_api_surface_review_readiness_item",
    handoffId: flutterApiSurfaceReviewReadinessHandoffId(type, contract.contractId),
    type,
    contractId: contract.contractId,
    channelType: contract.channelType,
    channelName: contract.channelName || null,
    viewType: contract.viewType || null,
    sourceEvidenceRef: evidenceRef(contract.dartEvidence),
    apiSurfaceReviewState: contract.apiSurfaceReviewState || null,
    capabilityHints: Array.isArray(contract.apiSurfaceCapabilityHints) ? contract.apiSurfaceCapabilityHints : [],
    privacyTopicHints: Array.isArray(contract.apiSurfacePrivacyTopicHints) ? contract.apiSurfacePrivacyTopicHints : [],
    reviewActions: Array.isArray(contract.apiSurfaceReviewActions) ? contract.apiSurfaceReviewActions : [],
    reviewMatched: Boolean(closure.matched),
    reviewReady: Boolean(closure.reviewReady),
    closureReady: Boolean(closure.closureReady),
    reviewBlocked: Boolean(closure.blocked),
    reviewPlaceholder: Boolean(closure.placeholder),
    reviewPlaceholderFields: Array.isArray(closure.placeholderFields) ? closure.placeholderFields : [],
    reviewer: closure.reviewer || null,
    reviewStatus: closure.status || null,
    reviewResult: closure.result || null,
    evidenceRefs: Array.isArray(closure.evidenceRefs) ? closure.evidenceRefs : [],
    permissionConclusion: closure.permissionConclusion || null,
    privacyConclusion: closure.privacyConclusion || null,
    thirdPartySdkConclusion: closure.thirdPartySdkConclusion || null,
    storeMaterialConclusion: closure.storeMaterialConclusion || null,
    notes: closure.notes || null,
    reason,
    action
  };
}

function androidValidationTaskOwnershipFor(taskId, taskOwners) {
  const metadata = taskOwners.tasks.get(taskId);
  const placeholderFields = taskOwnerPlaceholderFields(metadata);
  const ownerReady = Boolean(metadata?.owner) && !isTaskOwnerPlaceholder(metadata.owner);
  const teamReady = Boolean(metadata?.team) && !isTaskOwnerPlaceholder(metadata.team);
  const assignmentReady = ownerReady && teamReady;
  const missingFields = taskOwnerMissingFields(metadata);
  return {
    matched: Boolean(metadata),
    assignmentReady,
    ownerReady,
    teamReady,
    missingFields,
    placeholder: placeholderFields.length > 0,
    placeholderFields,
    owner: metadata?.owner || null,
    team: metadata?.team || null,
    status: metadata?.status || (metadata ? "unknown" : null),
    priority: metadata?.priority || (metadata ? "unknown" : null),
    notes: metadata?.notes || null
  };
}

function devEcoBuildLogTaskOwnershipFor(taskId, taskOwners) {
  return androidValidationTaskOwnershipFor(taskId, taskOwners);
}

function reactNativeTaskOwnershipFor(taskId, taskOwners) {
  return androidValidationTaskOwnershipFor(taskId, taskOwners);
}

function flutterTaskOwnershipFor(taskId, taskOwners) {
  return androidValidationTaskOwnershipFor(taskId, taskOwners);
}

function arktsPermissionGapOwnershipFor(gapId, gapOwners) {
  return androidValidationTaskOwnershipFor(gapId, { tasks: gapOwners.gaps });
}

function arktsPermissionGapEvidenceFor(gapId, gapEvidence) {
  return androidValidationTaskEvidenceFor(gapId, { tasks: gapEvidence.gaps });
}

function flutterTaskEvidenceFor(taskId, taskEvidence) {
  return androidValidationTaskEvidenceFor(taskId, taskEvidence);
}

function flutterApiSurfaceReviewClosureFor(contractId, reviewMetadata) {
  const metadata = reviewMetadata.reviews.get(contractId);
  const placeholderFields = flutterApiSurfaceReviewPlaceholderFields(metadata);
  const evidenceRefs = Array.isArray(metadata?.evidenceRefs) ? metadata.evidenceRefs : [];
  const reviewerReady = Boolean(metadata?.reviewer) && !isTaskEvidencePlaceholder(metadata.reviewer);
  const evidenceRefsReady = evidenceRefs.some((ref) => !isTaskEvidenceRefPlaceholder(ref));
  const permissionConclusionReady = Boolean(metadata?.permissionConclusion) && !isTaskEvidencePlaceholder(metadata.permissionConclusion);
  const privacyConclusionReady = Boolean(metadata?.privacyConclusion) && !isTaskEvidencePlaceholder(metadata.privacyConclusion);
  const reviewReady = reviewerReady &&
    evidenceRefsReady &&
    permissionConclusionReady &&
    privacyConclusionReady &&
    placeholderFields.length === 0;
  const status = metadata?.status || (metadata ? "unknown" : null);
  const result = metadata?.result || (metadata ? "unknown" : null);
  return {
    matched: Boolean(metadata),
    reviewReady,
    closureReady: reviewReady && status === "done" && result === "passed",
    blocked: taskEvidenceBlocked(metadata),
    placeholder: placeholderFields.length > 0,
    placeholderFields,
    reviewer: metadata?.reviewer || null,
    status,
    result,
    evidenceRefs,
    permissionConclusion: metadata?.permissionConclusion || null,
    privacyConclusion: metadata?.privacyConclusion || null,
    thirdPartySdkConclusion: metadata?.thirdPartySdkConclusion || null,
    storeMaterialConclusion: metadata?.storeMaterialConclusion || null,
    notes: metadata?.notes || null
  };
}

function reactNativeTaskEvidenceFor(taskId, taskEvidence) {
  return androidValidationTaskEvidenceFor(taskId, taskEvidence);
}

function devEcoBuildLogTaskEvidenceFor(taskId, taskEvidence) {
  return androidValidationTaskEvidenceFor(taskId, taskEvidence);
}

function androidValidationTaskEvidenceFor(taskId, taskEvidence) {
  const metadata = taskEvidence.tasks.get(taskId);
  const placeholderFields = taskEvidencePlaceholderFields(metadata);
  const evidenceRefs = Array.isArray(metadata?.evidenceRefs) ? metadata.evidenceRefs : [];
  const reviewerReady = Boolean(metadata?.reviewer) && !isTaskEvidencePlaceholder(metadata.reviewer);
  const evidenceRefsReady = evidenceRefs.some((ref) => !isTaskEvidenceRefPlaceholder(ref));
  const evidenceReady = reviewerReady && evidenceRefsReady && placeholderFields.length === 0;
  const status = metadata?.status || (metadata ? "unknown" : null);
  const result = metadata?.result || (metadata ? "unknown" : null);
  return {
    matched: Boolean(metadata),
    evidenceReady,
    closureReady: evidenceReady && status === "done" && result === "passed",
    blocked: taskEvidenceBlocked(metadata),
    placeholder: placeholderFields.length > 0,
    placeholderFields,
    reviewer: metadata?.reviewer || null,
    status,
    result,
    evidenceRefs,
    notes: metadata?.notes || null
  };
}

function taskOwnerPlaceholderFields(metadata) {
  if (!metadata) return [];
  return ["owner", "team"].filter((field) => isTaskOwnerPlaceholder(metadata[field]));
}

function taskOwnerMissingFields(metadata) {
  if (!metadata) return ["owner", "team"];
  return ["owner", "team"].filter((field) => !metadata[field]);
}

function taskOwnerMissingFieldsFromOwnership(ownership) {
  const fields = Array.isArray(ownership.missingFields) ? ownership.missingFields : [];
  return fields.length > 0 ? fields : ["owner", "team"];
}

function taskEvidencePlaceholderFields(metadata) {
  if (!metadata) return [];
  const fields = [];
  if (isTaskEvidencePlaceholder(metadata.reviewer)) fields.push("reviewer");
  const evidenceRefs = Array.isArray(metadata.evidenceRefs) ? metadata.evidenceRefs : [];
  if (evidenceRefs.length === 0 || evidenceRefs.some(isTaskEvidenceRefPlaceholder)) fields.push("evidenceRefs");
  return fields;
}

function flutterApiSurfaceReviewPlaceholderFields(metadata) {
  if (!metadata) return [];
  const fields = taskEvidencePlaceholderFields(metadata);
  for (const field of ["permissionConclusion", "privacyConclusion"]) {
    if (isTaskEvidencePlaceholder(metadata[field])) fields.push(field);
  }
  return fields;
}

function isTaskOwnerPlaceholder(value) {
  return typeof value === "string" && TASK_OWNER_PLACEHOLDER_PATTERN.test(value.trim());
}

function isTaskEvidencePlaceholder(value) {
  return typeof value === "string" && TASK_EVIDENCE_PLACEHOLDER_PATTERN.test(value.trim());
}

function isTaskEvidenceRefPlaceholder(value) {
  if (typeof value !== "string") return true;
  const text = value.trim();
  return !text || TASK_EVIDENCE_PLACEHOLDER_PATTERN.test(text);
}

function taskEvidenceBlocked(metadata) {
  if (!metadata) return false;
  return ["blocked", "failed"].includes(metadata.status) || ["blocked", "failed"].includes(metadata.result);
}

function androidValidationTaskEvidenceGapReason({ evidenceClosure, missing, placeholder, blocked }) {
  if (missing) return "当前 Android 验证任务存在，但 task evidence 文件没有该 taskId 的验收记录。";
  if (placeholder) return `reviewer/evidenceRefs 仍是模板占位或为空：${evidenceClosure.placeholderFields.join("、")}`;
  if (blocked) return `该任务已有证据记录，但 status/result 显示阻断或失败：${evidenceClosure.status || "unknown"} / ${evidenceClosure.result || "unknown"}`;
  if (!evidenceClosure.evidenceReady) return "该任务缺少真实 reviewer 或 evidenceRefs，不能作为上线前关闭证据。";
  return `该任务已有证据记录，但尚未达到 done/passed：${evidenceClosure.status || "unknown"} / ${evidenceClosure.result || "unknown"}`;
}

function androidValidationTaskEvidenceGapAction({ missing, placeholder, blocked }) {
  if (missing) return "在 task evidence 文件 tasks 中补充该 taskId 的 reviewer、evidenceRefs、status 和 result。";
  if (placeholder) return "把 TODO_* 占位替换为真实评审人和本地证据引用，例如测试矩阵、截图索引、日志或代码位置。";
  if (blocked) return "保留阻断证据并修复问题；上线门禁通过前需要把该任务推进到 status=done 且 result=passed。";
  return "补齐证据并把已通过任务标记为 status=done、result=passed；未通过任务保留 blocked/failed 供决策。";
}

function arktsPermissionGapEvidenceGapReason({ evidenceClosure, missing, placeholder, blocked }) {
  if (missing) return "当前 ArkTS 权限缺口存在，但 gap evidence 文件没有该 gapId 的关闭证据记录。";
  if (placeholder) return `reviewer/evidenceRefs 仍是模板占位或为空：${evidenceClosure.placeholderFields.join("、")}`;
  if (blocked) return `该权限缺口已有证据记录，但 status/result 显示阻断或失败：${evidenceClosure.status || "unknown"} / ${evidenceClosure.result || "unknown"}`;
  if (!evidenceClosure.evidenceReady) return "该权限缺口缺少真实 reviewer 或 evidenceRefs，不能作为上架前关闭证据。";
  return `该权限缺口已有证据记录，但尚未达到 done/passed：${evidenceClosure.status || "unknown"} / ${evidenceClosure.result || "unknown"}`;
}

function arktsPermissionGapEvidenceGapAction({ missing, placeholder, blocked }) {
  if (missing) return "在 gap evidence 文件 gaps 中补充该 gapId 的 reviewer、evidenceRefs、status 和 result。";
  if (placeholder) return "把 TODO_* 占位替换为真实评审人和本地证据引用，例如权限声明 diff、隐私材料索引、授权/拒绝测试记录或截图日志。";
  if (blocked) return "保留阻断证据并修复问题；上架前门禁通过前需要把该权限缺口推进到 status=done 且 result=passed。";
  return "补齐关闭证据并把已通过缺口标记为 status=done、result=passed；未通过缺口保留 blocked/failed 供决策。";
}

function devEcoBuildLogTaskEvidenceGapReason({ evidenceClosure, missing, placeholder, blocked }) {
  if (missing) return "当前 DevEco/Hvigor 构建日志修复任务存在，但 build-log task evidence 文件没有该 taskId 的修复证据记录。";
  if (placeholder) return `reviewer/evidenceRefs 仍是模板占位或为空：${evidenceClosure.placeholderFields.join("、")}`;
  if (blocked) return `该 build-log 修复任务已有证据记录，但 status/result 显示阻断或失败：${evidenceClosure.status || "unknown"} / ${evidenceClosure.result || "unknown"}`;
  if (!evidenceClosure.evidenceReady) return "该 build-log 修复任务缺少真实 reviewer 或 evidenceRefs，不能作为发布前修复闭环证据。";
  return `该 build-log 修复任务已有证据记录，但尚未达到 done/passed：${evidenceClosure.status || "unknown"} / ${evidenceClosure.result || "unknown"}`;
}

function devEcoBuildLogTaskEvidenceGapAction({ missing, placeholder, blocked }) {
  if (missing) return "在 build-log task evidence 文件 tasks 中补充该 taskId 的 reviewer、evidenceRefs、status 和 result。";
  if (placeholder) return "把 TODO_* 占位替换为真实评审人和本地证据引用，例如复验日志、构建截图索引、修复提交或测试矩阵。";
  if (blocked) return "保留阻断证据并修复问题；发布前门禁通过前需要把该任务推进到 status=done 且 result=passed。";
  return "补齐修复证据并把已通过任务标记为 status=done、result=passed；未通过任务保留 blocked/failed 供决策。";
}

function reactNativeTaskEvidenceGapReason({ evidenceClosure, missing, placeholder, blocked }) {
  if (missing) return "当前 RN 迁移任务存在，但 React Native task evidence 文件没有该 taskId 的迁移证据记录。";
  if (placeholder) return `reviewer/evidenceRefs 仍是模板占位或为空：${evidenceClosure.placeholderFields.join("、")}`;
  if (blocked) return `该 RN 迁移任务已有证据记录，但 status/result 显示阻断或失败：${evidenceClosure.status || "unknown"} / ${evidenceClosure.result || "unknown"}`;
  if (!evidenceClosure.evidenceReady) return "该 RN 迁移任务缺少真实 reviewer 或 evidenceRefs，不能作为迁移复核关闭证据。";
  return `该 RN 迁移任务已有证据记录，但尚未达到 done/passed：${evidenceClosure.status || "unknown"} / ${evidenceClosure.result || "unknown"}`;
}

function reactNativeTaskEvidenceGapAction({ missing, placeholder, blocked }) {
  if (missing) return "在 React Native task evidence 文件 tasks 中补充该 taskId 的 reviewer、evidenceRefs、status 和 result。";
  if (placeholder) return "把 TODO_* 占位替换为真实评审人和本地证据引用，例如 ArkTS 替代实现、桥接映射表、测试矩阵、截图索引或日志。";
  if (blocked) return "保留阻断证据并修复问题；迁移复核门禁通过前需要把该任务推进到 status=done 且 result=passed。";
  return "补齐迁移证据并把已通过任务标记为 status=done、result=passed；未通过任务保留 blocked/failed 供决策。";
}

function flutterTaskEvidenceGapReason({ evidenceClosure, missing, placeholder, blocked }) {
  if (missing) return "当前 Flutter 迁移任务存在，但 Flutter task evidence 文件没有该 taskId 的迁移证据记录。";
  if (placeholder) return `reviewer/evidenceRefs 仍是模板占位或为空：${evidenceClosure.placeholderFields.join("、")}`;
  if (blocked) return `该 Flutter 迁移任务已有证据记录，但 status/result 显示阻断或失败：${evidenceClosure.status || "unknown"} / ${evidenceClosure.result || "unknown"}`;
  if (!evidenceClosure.evidenceReady) return "该 Flutter 迁移任务缺少真实 reviewer 或 evidenceRefs，不能作为迁移复核关闭证据。";
  return `该 Flutter 迁移任务已有证据记录，但尚未达到 done/passed：${evidenceClosure.status || "unknown"} / ${evidenceClosure.result || "unknown"}`;
}

function flutterTaskEvidenceGapAction({ missing, placeholder, blocked }) {
  if (missing) return "在 Flutter task evidence 文件 tasks 中补充该 taskId 的 reviewer、evidenceRefs、status 和 result。";
  if (placeholder) return "把 TODO_* 占位替换为真实评审人和本地证据引用，例如 OHOS 插件实现、MethodChannel/PlatformView 映射表、测试矩阵、截图索引或日志。";
  if (blocked) return "保留阻断证据并修复问题；迁移复核门禁通过前需要把该任务推进到 status=done 且 result=passed。";
  return "补齐迁移证据并把已通过任务标记为 status=done、result=passed；未通过任务保留 blocked/failed 供决策。";
}

function flutterApiSurfaceReviewGapReason({ closure, missing, placeholder, blocked }) {
  if (missing) return "当前 Flutter API surface 命中权限/隐私复核 hint，但 review 文件没有该 contractId 的复核记录。";
  if (placeholder) return `reviewer/evidenceRefs/permissionConclusion/privacyConclusion 仍是模板占位或为空：${closure.placeholderFields.join("、")}`;
  if (blocked) return `该 API surface 复核已有记录，但 status/result 显示阻断或失败：${closure.status || "unknown"} / ${closure.result || "unknown"}`;
  if (!closure.reviewReady) return "该 API surface 复核缺少真实 reviewer、evidenceRefs、permissionConclusion 或 privacyConclusion，不能作为权限/隐私闭环证据。";
  return `该 API surface 复核已有记录，但尚未达到 done/passed：${closure.status || "unknown"} / ${closure.result || "unknown"}`;
}

function flutterApiSurfaceReviewGapAction({ missing, placeholder, blocked }) {
  if (missing) return "在 Flutter API surface review 文件 reviews 中补充该 contractId 的 reviewer、evidenceRefs、permissionConclusion、privacyConclusion、status 和 result。";
  if (placeholder) return "把 TODO_* 占位替换为真实复核人、本地证据引用和权限/隐私结论，例如权限映射表、隐私材料索引、第三方 SDK 披露表或测试矩阵。";
  if (blocked) return "保留阻断证据并修复权限、隐私、第三方 SDK 或商业化材料问题；门禁通过前需要推进到 status=done 且 result=passed。";
  return "补齐复核结论并把已通过 API surface 标记为 status=done、result=passed；未通过项保留 blocked/failed 供决策。";
}

function countTaskOwnership(tasks, field) {
  const counts = {};
  for (const task of tasks) {
    const value = task.ownership?.[field] || "unknown";
    counts[value] = (counts[value] || 0) + 1;
  }
  return counts;
}

function countArktsPermissionGapOwnership(gaps, field) {
  const counts = {};
  for (const gap of gaps) {
    const value = gap.ownership?.[field] || "unknown";
    counts[value] = (counts[value] || 0) + 1;
  }
  return counts;
}

function countTaskEvidence(tasks, field) {
  const counts = {};
  for (const task of tasks) {
    const value = task.evidenceClosure?.[field] || "unknown";
    counts[value] = (counts[value] || 0) + 1;
  }
  return counts;
}

function countFlutterApiSurfaceReviewClosures(contracts, field) {
  const counts = {};
  for (const contract of contracts) {
    const value = contract.apiSurfaceReviewClosure?.[field] || "unknown";
    counts[value] = (counts[value] || 0) + 1;
  }
  return counts;
}

function compareAndroidValidationTaskOwnerReadinessItems(a, b) {
  const priorityDelta = taskPriorityRank(a.suggestedPriority) - taskPriorityRank(b.suggestedPriority);
  if (priorityDelta !== 0) return priorityDelta;
  const typeDelta = String(a.type || "").localeCompare(String(b.type || ""));
  if (typeDelta !== 0) return typeDelta;
  return String(a.taskId || "").localeCompare(String(b.taskId || ""));
}

function compareArktsPermissionGapOwnerReadinessItems(a, b) {
  const priorityDelta = taskPriorityRank(a.suggestedPriority) - taskPriorityRank(b.suggestedPriority);
  if (priorityDelta !== 0) return priorityDelta;
  const typeDelta = String(a.type || "").localeCompare(String(b.type || ""));
  if (typeDelta !== 0) return typeDelta;
  return String(a.gapId || "").localeCompare(String(b.gapId || ""));
}

function compareArktsPermissionGapEvidenceReadinessItems(a, b) {
  const priorityDelta = taskPriorityRank(a.suggestedPriority) - taskPriorityRank(b.suggestedPriority);
  if (priorityDelta !== 0) return priorityDelta;
  const typeDelta = String(a.type || "").localeCompare(String(b.type || ""));
  if (typeDelta !== 0) return typeDelta;
  return String(a.gapId || "").localeCompare(String(b.gapId || ""));
}

function compareReactNativeTaskOwnerReadinessItems(a, b) {
  const priorityDelta = taskPriorityRank(a.suggestedPriority) - taskPriorityRank(b.suggestedPriority);
  if (priorityDelta !== 0) return priorityDelta;
  const typeDelta = String(a.type || "").localeCompare(String(b.type || ""));
  if (typeDelta !== 0) return typeDelta;
  return String(a.taskId || "").localeCompare(String(b.taskId || ""));
}

function compareFlutterTaskOwnerReadinessItems(a, b) {
  const priorityDelta = taskPriorityRank(a.suggestedPriority) - taskPriorityRank(b.suggestedPriority);
  if (priorityDelta !== 0) return priorityDelta;
  const typeDelta = String(a.type || "").localeCompare(String(b.type || ""));
  if (typeDelta !== 0) return typeDelta;
  return String(a.taskId || "").localeCompare(String(b.taskId || ""));
}

function compareFlutterTaskEvidenceReadinessItems(a, b) {
  const priorityDelta = taskPriorityRank(a.suggestedPriority) - taskPriorityRank(b.suggestedPriority);
  if (priorityDelta !== 0) return priorityDelta;
  const typeDelta = String(a.type || "").localeCompare(String(b.type || ""));
  if (typeDelta !== 0) return typeDelta;
  return String(a.taskId || "").localeCompare(String(b.taskId || ""));
}

function compareFlutterApiSurfaceReviewReadinessItems(a, b) {
  const typeDelta = String(a.type || "").localeCompare(String(b.type || ""));
  if (typeDelta !== 0) return typeDelta;
  return String(a.contractId || "").localeCompare(String(b.contractId || ""));
}

function compareReactNativeTaskEvidenceReadinessItems(a, b) {
  const priorityDelta = taskPriorityRank(a.suggestedPriority) - taskPriorityRank(b.suggestedPriority);
  if (priorityDelta !== 0) return priorityDelta;
  const typeDelta = String(a.type || "").localeCompare(String(b.type || ""));
  if (typeDelta !== 0) return typeDelta;
  return String(a.taskId || "").localeCompare(String(b.taskId || ""));
}

function compareAndroidValidationTaskEvidenceReadinessItems(a, b) {
  const priorityDelta = taskPriorityRank(a.suggestedPriority) - taskPriorityRank(b.suggestedPriority);
  if (priorityDelta !== 0) return priorityDelta;
  const typeDelta = String(a.type || "").localeCompare(String(b.type || ""));
  if (typeDelta !== 0) return typeDelta;
  return String(a.taskId || "").localeCompare(String(b.taskId || ""));
}

function compareDevEcoBuildLogTaskOwnerReadinessItems(a, b) {
  const priorityDelta = taskPriorityRank(a.suggestedPriority) - taskPriorityRank(b.suggestedPriority);
  if (priorityDelta !== 0) return priorityDelta;
  const triageDelta = (a.triageOrder || 9999) - (b.triageOrder || 9999);
  if (triageDelta !== 0) return triageDelta;
  const typeDelta = String(a.type || "").localeCompare(String(b.type || ""));
  if (typeDelta !== 0) return typeDelta;
  return String(a.taskId || "").localeCompare(String(b.taskId || ""));
}

function compareDevEcoBuildLogTaskEvidenceReadinessItems(a, b) {
  const priorityDelta = taskPriorityRank(a.suggestedPriority) - taskPriorityRank(b.suggestedPriority);
  if (priorityDelta !== 0) return priorityDelta;
  const triageDelta = (a.triageOrder || 9999) - (b.triageOrder || 9999);
  if (triageDelta !== 0) return triageDelta;
  const typeDelta = String(a.type || "").localeCompare(String(b.type || ""));
  if (typeDelta !== 0) return typeDelta;
  return String(a.taskId || "").localeCompare(String(b.taskId || ""));
}

function taskPriorityRank(priority) {
  return { P0: 0, P1: 1, P2: 2, P3: 3, unknown: 4 }[priority] ?? 4;
}

function devEcoBuildLogTaskOwnerReadinessHandoffId(type, taskId) {
  return `deveco-build-log-owner-readiness:${type}:${taskId}`;
}

function devEcoBuildLogTaskEvidenceReadinessHandoffId(type, taskId) {
  return `deveco-build-log-evidence-readiness:${type}:${taskId}`;
}

function androidValidationTaskOwnerReadinessHandoffId(type, taskId) {
  return `android-validation-owner-readiness:${type}:${taskId}`;
}

function arktsPermissionGapOwnerReadinessHandoffId(type, gapId) {
  return `arkts-permission-gap-owner-readiness:${type}:${gapId}`;
}

function arktsPermissionGapEvidenceReadinessHandoffId(type, gapId) {
  return `arkts-permission-gap-evidence-readiness:${type}:${gapId}`;
}

function reactNativeTaskOwnerReadinessHandoffId(type, taskId) {
  return `react-native-owner-readiness:${type}:${taskId}`;
}

function flutterTaskOwnerReadinessHandoffId(type, taskId) {
  return `flutter-owner-readiness:${type}:${taskId}`;
}

function flutterTaskEvidenceReadinessHandoffId(type, taskId) {
  return `flutter-evidence-readiness:${type}:${taskId}`;
}

function flutterApiSurfaceReviewReadinessHandoffId(type, contractId) {
  return `flutter-api-surface-review-readiness:${type}:${contractId}`;
}

function reactNativeTaskEvidenceReadinessHandoffId(type, taskId) {
  return `react-native-evidence-readiness:${type}:${taskId}`;
}

function androidValidationTaskEvidenceReadinessHandoffId(type, taskId) {
  return `android-validation-evidence-readiness:${type}:${taskId}`;
}

function renderMaterials(report, format) {
  if (format === "json") return `${JSON.stringify(report, null, 2)}\n`;
  if (format === "markdown") return renderMaterialsMarkdown(report);
  if (format === "flutter-migration-tasks-jsonl") return renderFlutterMigrationTasksJsonl(report);
  if (format === "flutter-migration-tasks-csv") return renderFlutterMigrationTasksCsv(report);
  if (format === "flutter-channel-contracts-jsonl") return renderFlutterChannelContractsJsonl(report);
  if (format === "flutter-channel-contracts-csv") return renderFlutterChannelContractsCsv(report);
  if (format === "flutter-api-surface-review-readiness-jsonl") return renderFlutterApiSurfaceReviewReadinessJsonl(report);
  if (format === "flutter-api-surface-review-readiness-csv") return renderFlutterApiSurfaceReviewReadinessCsv(report);
  if (format === "flutter-task-owner-readiness-jsonl") return renderFlutterTaskOwnerReadinessJsonl(report);
  if (format === "flutter-task-owner-readiness-csv") return renderFlutterTaskOwnerReadinessCsv(report);
  if (format === "flutter-task-evidence-readiness-jsonl") return renderFlutterTaskEvidenceReadinessJsonl(report);
  if (format === "flutter-task-evidence-readiness-csv") return renderFlutterTaskEvidenceReadinessCsv(report);
  if (format === "flutter-task-readiness-jsonl") return renderFlutterTaskReadinessJsonl(report);
  if (format === "flutter-task-readiness-csv") return renderFlutterTaskReadinessCsv(report);
  if (format === "arkts-permission-gaps-jsonl") return renderArktsPermissionGapsJsonl(report);
  if (format === "arkts-permission-gaps-csv") return renderArktsPermissionGapsCsv(report);
  if (format === "arkts-permission-gap-owner-readiness-jsonl") return renderArktsPermissionGapOwnerReadinessJsonl(report);
  if (format === "arkts-permission-gap-owner-readiness-csv") return renderArktsPermissionGapOwnerReadinessCsv(report);
  if (format === "arkts-permission-gap-evidence-readiness-jsonl") return renderArktsPermissionGapEvidenceReadinessJsonl(report);
  if (format === "arkts-permission-gap-evidence-readiness-csv") return renderArktsPermissionGapEvidenceReadinessCsv(report);
  if (format === "react-native-tasks-jsonl") return renderReactNativeMigrationTasksJsonl(report);
  if (format === "react-native-tasks-csv") return renderReactNativeMigrationTasksCsv(report);
  if (format === "react-native-task-owner-readiness-jsonl") return renderReactNativeTaskOwnerReadinessJsonl(report);
  if (format === "react-native-task-owner-readiness-csv") return renderReactNativeTaskOwnerReadinessCsv(report);
  if (format === "react-native-task-evidence-readiness-jsonl") return renderReactNativeTaskEvidenceReadinessJsonl(report);
  if (format === "react-native-task-evidence-readiness-csv") return renderReactNativeTaskEvidenceReadinessCsv(report);
  if (format === "react-native-task-readiness-jsonl") return renderReactNativeTaskReadinessJsonl(report);
  if (format === "react-native-task-readiness-csv") return renderReactNativeTaskReadinessCsv(report);
  if (format === "deveco-build-log-tasks-jsonl") return renderDevEcoBuildLogTasksJsonl(report);
  if (format === "deveco-build-log-tasks-csv") return renderDevEcoBuildLogTasksCsv(report);
  if (format === "deveco-build-log-owner-workload-jsonl") return renderDevEcoBuildLogOwnerWorkloadJsonl(report);
  if (format === "deveco-build-log-owner-workload-csv") return renderDevEcoBuildLogOwnerWorkloadCsv(report);
  if (format === "deveco-build-log-task-owner-readiness-jsonl") return renderDevEcoBuildLogTaskOwnerReadinessJsonl(report);
  if (format === "deveco-build-log-task-owner-readiness-csv") return renderDevEcoBuildLogTaskOwnerReadinessCsv(report);
  if (format === "deveco-build-log-task-evidence-readiness-jsonl") return renderDevEcoBuildLogTaskEvidenceReadinessJsonl(report);
  if (format === "deveco-build-log-task-evidence-readiness-csv") return renderDevEcoBuildLogTaskEvidenceReadinessCsv(report);
  if (format === "deveco-build-log-task-readiness-jsonl") return renderDevEcoBuildLogTaskReadinessJsonl(report);
  if (format === "deveco-build-log-task-readiness-csv") return renderDevEcoBuildLogTaskReadinessCsv(report);
  if (format === "android-validation-tasks-jsonl") return renderAndroidValidationTasksJsonl(report);
  if (format === "android-validation-tasks-csv") return renderAndroidValidationTasksCsv(report);
  if (format === "android-validation-task-readiness-jsonl") return renderAndroidValidationTaskReadinessJsonl(report);
  if (format === "android-validation-task-readiness-csv") return renderAndroidValidationTaskReadinessCsv(report);
  if (format === "android-validation-task-owner-readiness-jsonl") return renderAndroidValidationTaskOwnerReadinessJsonl(report);
  if (format === "android-validation-task-owner-readiness-csv") return renderAndroidValidationTaskOwnerReadinessCsv(report);
  if (format === "android-validation-task-evidence-readiness-jsonl") return renderAndroidValidationTaskEvidenceReadinessJsonl(report);
  if (format === "android-validation-task-evidence-readiness-csv") return renderAndroidValidationTaskEvidenceReadinessCsv(report);
  throw new Error(`unknown materials format: ${format}`);
}

async function writeMaterialsBundle(report, bundleDir, options = {}) {
  if (!bundleDir) throw new Error("materials --bundle-out requires a directory");
  const resolvedBundleDir = path.resolve(bundleDir);
  const bundleFileNames = [
    ...MATERIALS_BUNDLE_FILES.map((spec) => spec.fileName),
    MATERIALS_BUNDLE_MANIFEST
  ];
  await prepareBundleDirectory({
    bundleDir: resolvedBundleDir,
    allowedFileNames: bundleFileNames,
    force: Boolean(options.force),
    label: "materials bundle"
  });

  const files = [];
  for (const spec of MATERIALS_BUNDLE_FILES) {
    const content = renderMaterials(report, spec.format);
    const filePath = path.join(resolvedBundleDir, spec.fileName);
    await fs.writeFile(filePath, content, "utf-8");
    files.push({
      kind: spec.kind,
      fileName: spec.fileName,
      path: filePath,
      format: spec.format,
      recordCount: materialsBundleRecordCount(report, spec.kind)
    });
  }

  const manifest = buildMaterialsBundleManifest({
    report,
    bundleDir: resolvedBundleDir,
    files: [
      ...files,
      {
        kind: "materials_bundle_manifest",
        fileName: MATERIALS_BUNDLE_MANIFEST,
        path: path.join(resolvedBundleDir, MATERIALS_BUNDLE_MANIFEST),
        format: "json",
        recordCount: 1
      }
    ]
  });
  await fs.writeFile(path.join(resolvedBundleDir, MATERIALS_BUNDLE_MANIFEST), `${JSON.stringify(manifest, null, 2)}\n`, "utf-8");
  return manifest;
}

async function prepareBundleDirectory({ bundleDir, allowedFileNames, force, label }) {
  let entries = [];
  try {
    entries = await fs.readdir(bundleDir, { withFileTypes: true });
  } catch (error) {
    if (error.code !== "ENOENT") {
      throw new Error(`invalid ${label}: ${bundleDir}: ${error.message}`);
    }
    await fs.mkdir(bundleDir, { recursive: true });
    return;
  }

  const allowed = new Set(allowedFileNames);
  const entryNames = entries.map((entry) => entry.name);
  if (entryNames.length === 0) return;
  const unknownNames = entries
    .filter((entry) => !entry.isFile() || !allowed.has(entry.name))
    .map((entry) => entry.name)
    .sort();
  if (unknownNames.length > 0) {
    throw new Error(`invalid ${label}: ${bundleDir}: refusing to write into a directory with unrelated files: ${unknownNames.join(", ")}`);
  }
  if (!force) {
    throw new Error(`invalid ${label}: ${bundleDir}: refusing to overwrite existing bundle files without --force`);
  }
}

function buildMaterialsBundleManifest({ report, bundleDir, files }) {
  const summary = report.summary || {};
  const gates = buildMaterialsBundleGates(report);
  return {
    recordType: "materials_handoff_bundle",
    schemaVersion: "materials-bundle.v1",
    generatedAt: report.generatedAt,
    tool: report.tool,
    version: report.version,
    offline: true,
    authRequired: false,
    writeback: false,
    bundleDir,
    projectPath: report.projectPath,
    summary: {
      permissionCount: summary.permissionCount || 0,
      sensitivePermissionCount: summary.sensitivePermissionCount || 0,
      sdkCount: summary.sdkCount || 0,
      sdkDisclosureGapCount: summary.sdkDisclosureGapCount || 0,
      sdkOperationalChecklistCount: summary.sdkOperationalChecklistCount || 0,
      sdkRuntimeSignalCount: summary.sdkRuntimeSignalCount || 0,
      sdkRuntimeValidationIssueCount: summary.sdkRuntimeValidationIssueCount || 0,
      sdkRuntimeValidationReadyCount: summary.sdkRuntimeValidationReadyCount || 0,
      flutterDependencyCount: summary.flutterDependencyCount || 0,
      flutterChannelUsageCount: summary.flutterChannelUsageCount || 0,
      flutterChannelApiUsageCount: summary.flutterChannelApiUsageCount || 0,
      flutterPlatformViewCount: summary.flutterPlatformViewCount || 0,
      flutterOhosImplementationCount: summary.flutterOhosImplementationCount || 0,
      flutterOhosApiHandlerCount: summary.flutterOhosApiHandlerCount || 0,
      flutterPluginDeclarationCount: summary.flutterPluginDeclarationCount || 0,
      flutterPluginRegistrationSignalCount: summary.flutterPluginRegistrationSignalCount || 0,
      flutterTargetDeviceEvidenceCount: summary.flutterTargetDeviceEvidenceCount || 0,
      flutterChannelContractCount: summary.flutterChannelContractCount || 0,
      flutterChannelContractReadyCount: summary.flutterChannelContractReadyCount || 0,
      flutterChannelContractGapCount: summary.flutterChannelContractGapCount || 0,
      flutterChannelRegistrationReadyCount: summary.flutterChannelRegistrationReadyCount || 0,
      flutterChannelRegistrationGapCount: summary.flutterChannelRegistrationGapCount || 0,
      flutterTargetDeviceEvidenceReadyCount: summary.flutterTargetDeviceEvidenceReadyCount || 0,
      flutterTargetDeviceEvidenceGapCount: summary.flutterTargetDeviceEvidenceGapCount || 0,
      flutterApiSurfaceReadyCount: summary.flutterApiSurfaceReadyCount || 0,
      flutterApiSurfaceGapCount: summary.flutterApiSurfaceGapCount || 0,
      flutterApiSurfaceReviewHintCount: summary.flutterApiSurfaceReviewHintCount || 0,
      flutterApiSurfaceCapabilityHintCount: summary.flutterApiSurfaceCapabilityHintCount || 0,
      flutterApiSurfacePrivacyTopicHintCount: summary.flutterApiSurfacePrivacyTopicHintCount || 0,
      flutterApiSurfaceReviewRequiredCount: summary.flutterApiSurfaceReviewRequiredCount || 0,
      flutterApiSurfaceReviewClosedCount: summary.flutterApiSurfaceReviewClosedCount || 0,
      flutterApiSurfaceReviewOpenCount: summary.flutterApiSurfaceReviewOpenCount || 0,
      flutterApiSurfaceReviewMissingCount: summary.flutterApiSurfaceReviewMissingCount || 0,
      flutterApiSurfaceReviewPlaceholderCount: summary.flutterApiSurfaceReviewPlaceholderCount || 0,
      flutterApiSurfaceReviewBlockedCount: summary.flutterApiSurfaceReviewBlockedCount || 0,
      flutterApiSurfaceReviewStaleCount: summary.flutterApiSurfaceReviewStaleCount || 0,
      flutterApiSurfaceReviewReadinessItemCount: summary.flutterApiSurfaceReviewReadinessItemCount || 0,
      flutterApiSurfaceReviewGateOk: summary.flutterApiSurfaceReviewGateOk !== false,
      flutterApiSurfaceReviewGateFailedCount: summary.flutterApiSurfaceReviewGateFailedCount || 0,
      flutterMigrationTaskCount: summary.flutterMigrationTaskCount || 0,
      flutterMigrationGapTaskCount: summary.flutterMigrationGapTaskCount || 0,
      flutterMigrationReadyTaskCount: summary.flutterMigrationReadyTaskCount || 0,
      flutterAssignedTaskCount: summary.flutterAssignedTaskCount || 0,
      flutterUnassignedTaskCount: summary.flutterUnassignedTaskCount || 0,
      flutterPlaceholderTaskOwnerCount: summary.flutterPlaceholderTaskOwnerCount || 0,
      flutterStaleTaskOwnerMappingCount: summary.flutterStaleTaskOwnerMappingCount || 0,
      flutterTaskOwnerReadinessItemCount: summary.flutterTaskOwnerReadinessItemCount || 0,
      flutterTaskOwnerGateOk: summary.flutterTaskOwnerGateOk !== false,
      flutterEvidenceClosedTaskCount: summary.flutterEvidenceClosedTaskCount || 0,
      flutterEvidenceOpenTaskCount: summary.flutterEvidenceOpenTaskCount || 0,
      flutterMissingTaskEvidenceCount: summary.flutterMissingTaskEvidenceCount || 0,
      flutterEvidencePlaceholderTaskCount: summary.flutterEvidencePlaceholderTaskCount || 0,
      flutterEvidenceBlockedTaskCount: summary.flutterEvidenceBlockedTaskCount || 0,
      flutterStaleTaskEvidenceMappingCount: summary.flutterStaleTaskEvidenceMappingCount || 0,
      flutterTaskEvidenceReadinessItemCount: summary.flutterTaskEvidenceReadinessItemCount || 0,
      flutterTaskEvidenceGateOk: summary.flutterTaskEvidenceGateOk !== false,
      flutterTaskReadinessReadyCount: summary.flutterTaskReadinessReadyCount || 0,
      flutterTaskReadinessBlockedCount: summary.flutterTaskReadinessBlockedCount || 0,
      flutterTaskReadinessOwnerReadyCount: summary.flutterTaskReadinessOwnerReadyCount || 0,
      flutterTaskReadinessEvidenceReadyCount: summary.flutterTaskReadinessEvidenceReadyCount || 0,
      flutterTaskReadinessGateOk: summary.flutterTaskReadinessGateOk !== false,
      flutterTaskReadinessGateFailedCount: summary.flutterTaskReadinessGateFailedCount || 0,
      lockfileIssueCount: summary.lockfileIssueCount || 0,
      devecoStructureIssueCount: summary.devecoStructureIssueCount || 0,
      devecoBuildLogIssueCount: summary.devecoBuildLogIssueCount || 0,
      devecoBuildLogTaskCount: summary.devecoBuildLogTaskCount || 0,
      devecoBuildLogP0TaskCount: summary.devecoBuildLogP0TaskCount || 0,
      devecoBuildLogP1TaskCount: summary.devecoBuildLogP1TaskCount || 0,
      devecoBuildLogFirstFailureTaskCount: summary.devecoBuildLogFirstFailureTaskCount || 0,
      devecoBuildLogBlockedTaskCount: summary.devecoBuildLogBlockedTaskCount || 0,
      devecoBuildLogGroupedTaskCount: summary.devecoBuildLogGroupedTaskCount || 0,
      devecoBuildLogDuplicateIssueCount: summary.devecoBuildLogDuplicateIssueCount || 0,
      devecoBuildLogOwnerAssignedTaskCount: summary.devecoBuildLogOwnerAssignedTaskCount || 0,
      devecoBuildLogOwnerLaneCount: summary.devecoBuildLogOwnerLaneCount || 0,
      devecoBuildLogOwnerWorkloadCount: summary.devecoBuildLogOwnerWorkloadCount || 0,
      devecoBuildLogPrimaryOwnerRoleCount: summary.devecoBuildLogPrimaryOwnerRoleCount || 0,
      devecoBuildLogRealOwnerAssignedTaskCount: summary.devecoBuildLogRealOwnerAssignedTaskCount || 0,
      devecoBuildLogUnassignedTaskCount: summary.devecoBuildLogUnassignedTaskCount || 0,
      devecoBuildLogPlaceholderTaskOwnerCount: summary.devecoBuildLogPlaceholderTaskOwnerCount || 0,
      devecoBuildLogStaleTaskOwnerMappingCount: summary.devecoBuildLogStaleTaskOwnerMappingCount || 0,
      devecoBuildLogTaskOwnerReadinessItemCount: summary.devecoBuildLogTaskOwnerReadinessItemCount || 0,
      devecoBuildLogTaskOwnerGateOk: summary.devecoBuildLogTaskOwnerGateOk !== false,
      devecoBuildLogEvidenceClosedTaskCount: summary.devecoBuildLogEvidenceClosedTaskCount || 0,
      devecoBuildLogEvidenceOpenTaskCount: summary.devecoBuildLogEvidenceOpenTaskCount || 0,
      devecoBuildLogMissingTaskEvidenceCount: summary.devecoBuildLogMissingTaskEvidenceCount || 0,
      devecoBuildLogEvidencePlaceholderTaskCount: summary.devecoBuildLogEvidencePlaceholderTaskCount || 0,
      devecoBuildLogEvidenceBlockedTaskCount: summary.devecoBuildLogEvidenceBlockedTaskCount || 0,
      devecoBuildLogStaleTaskEvidenceMappingCount: summary.devecoBuildLogStaleTaskEvidenceMappingCount || 0,
      devecoBuildLogTaskEvidenceReadinessItemCount: summary.devecoBuildLogTaskEvidenceReadinessItemCount || 0,
      devecoBuildLogTaskEvidenceGateOk: summary.devecoBuildLogTaskEvidenceGateOk !== false,
      devecoBuildLogTaskReadinessReadyCount: summary.devecoBuildLogTaskReadinessReadyCount || 0,
      devecoBuildLogTaskReadinessBlockedCount: summary.devecoBuildLogTaskReadinessBlockedCount || 0,
      devecoBuildLogTaskReadinessOwnerReadyCount: summary.devecoBuildLogTaskReadinessOwnerReadyCount || 0,
      devecoBuildLogTaskReadinessEvidenceReadyCount: summary.devecoBuildLogTaskReadinessEvidenceReadyCount || 0,
      devecoBuildLogTaskReadinessTriageDependencyGapCount: summary.devecoBuildLogTaskReadinessTriageDependencyGapCount || 0,
      devecoBuildLogTaskReadinessGateOk: summary.devecoBuildLogTaskReadinessGateOk !== false,
      devecoBuildLogTaskReadinessGateFailedCount: summary.devecoBuildLogTaskReadinessGateFailedCount || 0,
      commercialChecklistCount: summary.commercialChecklistCount || 0,
      arktsIapValidationSignalCount: summary.arktsIapValidationSignalCount || 0,
      arktsIapValidationIssueCount: summary.arktsIapValidationIssueCount || 0,
      androidComponentCount: summary.androidComponentCount || 0,
      androidValidationTaskCount: summary.androidValidationTaskCount || 0,
      androidValidationP0TaskCount: summary.androidValidationP0TaskCount || 0,
      androidValidationP1TaskCount: summary.androidValidationP1TaskCount || 0,
      androidValidationOpenTaskCount: summary.androidValidationOpenTaskCount || 0,
      androidValidationTaskReadinessReadyCount: summary.androidValidationTaskReadinessReadyCount || 0,
      androidValidationTaskReadinessBlockedCount: summary.androidValidationTaskReadinessBlockedCount || 0,
      androidValidationTaskReadinessOwnerReadyCount: summary.androidValidationTaskReadinessOwnerReadyCount || 0,
      androidValidationTaskReadinessEvidenceReadyCount: summary.androidValidationTaskReadinessEvidenceReadyCount || 0,
      androidValidationTaskReadinessGateOk: summary.androidValidationTaskReadinessGateOk !== false,
      androidValidationTaskReadinessGateFailedCount: summary.androidValidationTaskReadinessGateFailedCount || 0,
      androidValidationAssignedTaskCount: summary.androidValidationAssignedTaskCount || 0,
      androidValidationUnassignedTaskCount: summary.androidValidationUnassignedTaskCount || 0,
      androidValidationPlaceholderTaskCount: summary.androidValidationPlaceholderTaskCount || 0,
      androidValidationStaleTaskOwnerMappingCount: summary.androidValidationStaleTaskOwnerMappingCount || 0,
      androidValidationTaskOwnerReadinessItemCount: summary.androidValidationTaskOwnerReadinessItemCount || 0,
      androidValidationTaskOwnerGateOk: summary.androidValidationTaskOwnerGateOk !== false,
      androidValidationEvidenceClosedTaskCount: summary.androidValidationEvidenceClosedTaskCount || 0,
      androidValidationEvidenceOpenTaskCount: summary.androidValidationEvidenceOpenTaskCount || 0,
      androidValidationMissingTaskEvidenceCount: summary.androidValidationMissingTaskEvidenceCount || 0,
      androidValidationEvidencePlaceholderTaskCount: summary.androidValidationEvidencePlaceholderTaskCount || 0,
      androidValidationEvidenceBlockedTaskCount: summary.androidValidationEvidenceBlockedTaskCount || 0,
      androidValidationStaleTaskEvidenceMappingCount: summary.androidValidationStaleTaskEvidenceMappingCount || 0,
      androidValidationTaskEvidenceReadinessItemCount: summary.androidValidationTaskEvidenceReadinessItemCount || 0,
      androidValidationTaskEvidenceGateOk: summary.androidValidationTaskEvidenceGateOk !== false,
      reactNativeMigrationTaskCount: summary.reactNativeMigrationTaskCount || 0,
      reactNativeMigrationGapTaskCount: summary.reactNativeMigrationGapTaskCount || 0,
      reactNativeMigrationReadyTaskCount: summary.reactNativeMigrationReadyTaskCount || 0,
      reactNativeAssignedTaskCount: summary.reactNativeAssignedTaskCount || 0,
      reactNativeUnassignedTaskCount: summary.reactNativeUnassignedTaskCount || 0,
      reactNativePlaceholderTaskOwnerCount: summary.reactNativePlaceholderTaskOwnerCount || 0,
      reactNativeStaleTaskOwnerMappingCount: summary.reactNativeStaleTaskOwnerMappingCount || 0,
      reactNativeTaskOwnerReadinessItemCount: summary.reactNativeTaskOwnerReadinessItemCount || 0,
      reactNativeTaskOwnerGateOk: summary.reactNativeTaskOwnerGateOk !== false,
      reactNativeEvidenceClosedTaskCount: summary.reactNativeEvidenceClosedTaskCount || 0,
      reactNativeEvidenceOpenTaskCount: summary.reactNativeEvidenceOpenTaskCount || 0,
      reactNativeMissingTaskEvidenceCount: summary.reactNativeMissingTaskEvidenceCount || 0,
      reactNativeEvidencePlaceholderTaskCount: summary.reactNativeEvidencePlaceholderTaskCount || 0,
      reactNativeEvidenceBlockedTaskCount: summary.reactNativeEvidenceBlockedTaskCount || 0,
      reactNativeStaleTaskEvidenceMappingCount: summary.reactNativeStaleTaskEvidenceMappingCount || 0,
      reactNativeTaskEvidenceReadinessItemCount: summary.reactNativeTaskEvidenceReadinessItemCount || 0,
      reactNativeTaskEvidenceGateOk: summary.reactNativeTaskEvidenceGateOk !== false,
      reactNativeTaskReadinessReadyCount: summary.reactNativeTaskReadinessReadyCount || 0,
      reactNativeTaskReadinessBlockedCount: summary.reactNativeTaskReadinessBlockedCount || 0,
      reactNativeTaskReadinessOwnerReadyCount: summary.reactNativeTaskReadinessOwnerReadyCount || 0,
      reactNativeTaskReadinessEvidenceReadyCount: summary.reactNativeTaskReadinessEvidenceReadyCount || 0,
      reactNativeTaskReadinessGateOk: summary.reactNativeTaskReadinessGateOk !== false,
      reactNativeTaskReadinessGateFailedCount: summary.reactNativeTaskReadinessGateFailedCount || 0,
      arktsApiUsageCount: summary.arktsApiUsageCount || 0,
      arktsPermissionGapCount: summary.arktsPermissionGapCount || 0,
      arktsPermissionGapAssignedCount: summary.arktsPermissionGapAssignedCount || 0,
      arktsPermissionGapUnassignedCount: summary.arktsPermissionGapUnassignedCount || 0,
      arktsPermissionGapPlaceholderOwnerCount: summary.arktsPermissionGapPlaceholderOwnerCount || 0,
      arktsPermissionGapStaleOwnerMappingCount: summary.arktsPermissionGapStaleOwnerMappingCount || 0,
      arktsPermissionGapOwnerReadinessItemCount: summary.arktsPermissionGapOwnerReadinessItemCount || 0,
      arktsPermissionGapOwnerGateOk: summary.arktsPermissionGapOwnerGateOk !== false,
      arktsPermissionGapEvidenceClosedCount: summary.arktsPermissionGapEvidenceClosedCount || 0,
      arktsPermissionGapEvidenceOpenCount: summary.arktsPermissionGapEvidenceOpenCount || 0,
      arktsPermissionGapMissingEvidenceCount: summary.arktsPermissionGapMissingEvidenceCount || 0,
      arktsPermissionGapEvidencePlaceholderCount: summary.arktsPermissionGapEvidencePlaceholderCount || 0,
      arktsPermissionGapEvidenceBlockedCount: summary.arktsPermissionGapEvidenceBlockedCount || 0,
      arktsPermissionGapStaleEvidenceMappingCount: summary.arktsPermissionGapStaleEvidenceMappingCount || 0,
      arktsPermissionGapEvidenceReadinessItemCount: summary.arktsPermissionGapEvidenceReadinessItemCount || 0,
      arktsPermissionGapEvidenceGateOk: summary.arktsPermissionGapEvidenceGateOk !== false,
      missingPrivacyTopicCount: summary.missingPrivacyTopicCount || 0
    },
    gates,
    files,
    limits: [
      "bundle only writes local materials handoff files",
      "bundle does not upload reports, create tickets, assign owners, run Metro, Gradle, Xcode, DevEco or submit apps"
    ]
  };
}

function buildMaterialsBundleGates(report) {
  const buildLogOwnerGate = report.devecoBuildLogTaskOwnerGate || {};
  const buildLogEvidenceGate = report.devecoBuildLogTaskEvidenceGate || {};
  const buildLogReadinessGate = report.devecoBuildLogTaskReadinessGate || {};
  const flutterOwnerGate = report.flutterTaskOwnerGate || {};
  const flutterEvidenceGate = report.flutterTaskEvidenceGate || {};
  const flutterReadinessGate = report.flutterTaskReadinessGate || {};
  const flutterApiSurfaceReviewGate = report.flutterApiSurfaceReviewGate || {};
  const reactNativeOwnerGate = report.reactNativeTaskOwnerGate || {};
  const reactNativeEvidenceGate = report.reactNativeTaskEvidenceGate || {};
  const reactNativeReadinessGate = report.reactNativeTaskReadinessGate || {};
  const arktsPermissionGapOwnerGate = report.arktsPermissionGapOwnerGate || {};
  const arktsPermissionGapEvidenceGate = report.arktsPermissionGapEvidenceGate || {};
  const ownerGate = report.androidValidationTaskOwnerGate || {};
  const evidenceGate = report.androidValidationTaskEvidenceGate || {};
  const readinessGate = report.androidValidationTaskReadinessGate || {};
  return {
    devecoBuildLogTaskOwner: {
      enabled: Boolean(buildLogOwnerGate.enabled),
      ok: buildLogOwnerGate.ok !== false,
      scope: buildLogOwnerGate.scope || "deveco_build_log_task_owner_readiness",
      missingTaskOwnersPath: Boolean(buildLogOwnerGate.missingTaskOwnersPath),
      failedTaskCount: buildLogOwnerGate.failedTaskCount || 0,
      unassignedTaskCount: buildLogOwnerGate.unassignedTaskCount || 0,
      unassignedTaskIds: Array.isArray(buildLogOwnerGate.unassignedTaskIds) ? buildLogOwnerGate.unassignedTaskIds : [],
      placeholderTaskCount: buildLogOwnerGate.placeholderTaskCount || 0,
      placeholderTaskIds: Array.isArray(buildLogOwnerGate.placeholderTaskIds) ? buildLogOwnerGate.placeholderTaskIds : [],
      staleTaskCount: buildLogOwnerGate.staleTaskCount || 0,
      staleTaskIds: Array.isArray(buildLogOwnerGate.staleTaskIds) ? buildLogOwnerGate.staleTaskIds : [],
      failedTaskIds: Array.isArray(buildLogOwnerGate.failedTaskIds) ? buildLogOwnerGate.failedTaskIds : []
    },
    devecoBuildLogTaskEvidence: {
      enabled: Boolean(buildLogEvidenceGate.enabled),
      ok: buildLogEvidenceGate.ok !== false,
      scope: buildLogEvidenceGate.scope || "deveco_build_log_task_evidence_closure",
      missingTaskEvidencePath: Boolean(buildLogEvidenceGate.missingTaskEvidencePath),
      failedTaskCount: buildLogEvidenceGate.failedTaskCount || 0,
      openTaskCount: buildLogEvidenceGate.openTaskCount || 0,
      openTaskIds: Array.isArray(buildLogEvidenceGate.openTaskIds) ? buildLogEvidenceGate.openTaskIds : [],
      missingTaskEvidenceCount: buildLogEvidenceGate.missingTaskEvidenceCount || 0,
      missingTaskEvidenceIds: Array.isArray(buildLogEvidenceGate.missingTaskEvidenceIds) ? buildLogEvidenceGate.missingTaskEvidenceIds : [],
      placeholderTaskCount: buildLogEvidenceGate.placeholderTaskCount || 0,
      placeholderTaskIds: Array.isArray(buildLogEvidenceGate.placeholderTaskIds) ? buildLogEvidenceGate.placeholderTaskIds : [],
      blockedTaskCount: buildLogEvidenceGate.blockedTaskCount || 0,
      blockedTaskIds: Array.isArray(buildLogEvidenceGate.blockedTaskIds) ? buildLogEvidenceGate.blockedTaskIds : [],
      staleTaskCount: buildLogEvidenceGate.staleTaskCount || 0,
      staleTaskIds: Array.isArray(buildLogEvidenceGate.staleTaskIds) ? buildLogEvidenceGate.staleTaskIds : [],
      failedTaskIds: Array.isArray(buildLogEvidenceGate.failedTaskIds) ? buildLogEvidenceGate.failedTaskIds : []
    },
    devecoBuildLogTaskReadiness: {
      enabled: Boolean(buildLogReadinessGate.enabled),
      ok: buildLogReadinessGate.ok !== false,
      scope: buildLogReadinessGate.scope || "deveco_build_log_task_repair_readiness",
      missingTaskOwnersPath: Boolean(buildLogReadinessGate.missingTaskOwnersPath),
      missingTaskEvidencePath: Boolean(buildLogReadinessGate.missingTaskEvidencePath),
      readyTaskCount: buildLogReadinessGate.readyTaskCount || 0,
      readyTaskIds: Array.isArray(buildLogReadinessGate.readyTaskIds) ? buildLogReadinessGate.readyTaskIds : [],
      failedTaskCount: buildLogReadinessGate.failedTaskCount || 0,
      blockedTaskCount: buildLogReadinessGate.blockedTaskCount || 0,
      blockedTaskIds: Array.isArray(buildLogReadinessGate.blockedTaskIds) ? buildLogReadinessGate.blockedTaskIds : [],
      ownerGapTaskCount: buildLogReadinessGate.ownerGapTaskCount || 0,
      ownerGapTaskIds: Array.isArray(buildLogReadinessGate.ownerGapTaskIds) ? buildLogReadinessGate.ownerGapTaskIds : [],
      evidenceGapTaskCount: buildLogReadinessGate.evidenceGapTaskCount || 0,
      evidenceGapTaskIds: Array.isArray(buildLogReadinessGate.evidenceGapTaskIds) ? buildLogReadinessGate.evidenceGapTaskIds : [],
      triageDependencyGapTaskCount: buildLogReadinessGate.triageDependencyGapTaskCount || 0,
      triageDependencyGapTaskIds: Array.isArray(buildLogReadinessGate.triageDependencyGapTaskIds) ? buildLogReadinessGate.triageDependencyGapTaskIds : [],
      triageDependencyBlockerTaskIds: Array.isArray(buildLogReadinessGate.triageDependencyBlockerTaskIds) ? buildLogReadinessGate.triageDependencyBlockerTaskIds : [],
      ownerAndEvidenceGapTaskCount: buildLogReadinessGate.ownerAndEvidenceGapTaskCount || 0,
      ownerAndEvidenceGapTaskIds: Array.isArray(buildLogReadinessGate.ownerAndEvidenceGapTaskIds) ? buildLogReadinessGate.ownerAndEvidenceGapTaskIds : [],
      failedTaskIds: Array.isArray(buildLogReadinessGate.failedTaskIds) ? buildLogReadinessGate.failedTaskIds : []
    },
    flutterTaskOwner: {
      enabled: Boolean(flutterOwnerGate.enabled),
      ok: flutterOwnerGate.ok !== false,
      scope: flutterOwnerGate.scope || "flutter_task_owner_readiness",
      missingTaskOwnersPath: Boolean(flutterOwnerGate.missingTaskOwnersPath),
      failedTaskCount: flutterOwnerGate.failedTaskCount || 0,
      unassignedTaskCount: flutterOwnerGate.unassignedTaskCount || 0,
      unassignedTaskIds: Array.isArray(flutterOwnerGate.unassignedTaskIds) ? flutterOwnerGate.unassignedTaskIds : [],
      placeholderTaskCount: flutterOwnerGate.placeholderTaskCount || 0,
      placeholderTaskIds: Array.isArray(flutterOwnerGate.placeholderTaskIds) ? flutterOwnerGate.placeholderTaskIds : [],
      staleTaskCount: flutterOwnerGate.staleTaskCount || 0,
      staleTaskIds: Array.isArray(flutterOwnerGate.staleTaskIds) ? flutterOwnerGate.staleTaskIds : [],
      failedTaskIds: Array.isArray(flutterOwnerGate.failedTaskIds) ? flutterOwnerGate.failedTaskIds : []
    },
    flutterTaskEvidence: {
      enabled: Boolean(flutterEvidenceGate.enabled),
      ok: flutterEvidenceGate.ok !== false,
      scope: flutterEvidenceGate.scope || "flutter_task_evidence_closure",
      missingTaskEvidencePath: Boolean(flutterEvidenceGate.missingTaskEvidencePath),
      failedTaskCount: flutterEvidenceGate.failedTaskCount || 0,
      openTaskCount: flutterEvidenceGate.openTaskCount || 0,
      openTaskIds: Array.isArray(flutterEvidenceGate.openTaskIds) ? flutterEvidenceGate.openTaskIds : [],
      missingTaskEvidenceCount: flutterEvidenceGate.missingTaskEvidenceCount || 0,
      missingTaskEvidenceIds: Array.isArray(flutterEvidenceGate.missingTaskEvidenceIds) ? flutterEvidenceGate.missingTaskEvidenceIds : [],
      placeholderTaskCount: flutterEvidenceGate.placeholderTaskCount || 0,
      placeholderTaskIds: Array.isArray(flutterEvidenceGate.placeholderTaskIds) ? flutterEvidenceGate.placeholderTaskIds : [],
      blockedTaskCount: flutterEvidenceGate.blockedTaskCount || 0,
      blockedTaskIds: Array.isArray(flutterEvidenceGate.blockedTaskIds) ? flutterEvidenceGate.blockedTaskIds : [],
      staleTaskCount: flutterEvidenceGate.staleTaskCount || 0,
      staleTaskIds: Array.isArray(flutterEvidenceGate.staleTaskIds) ? flutterEvidenceGate.staleTaskIds : [],
      failedTaskIds: Array.isArray(flutterEvidenceGate.failedTaskIds) ? flutterEvidenceGate.failedTaskIds : []
    },
    flutterTaskReadiness: {
      enabled: Boolean(flutterReadinessGate.enabled),
      ok: flutterReadinessGate.ok !== false,
      scope: flutterReadinessGate.scope || "flutter_task_migration_readiness",
      missingTaskOwnersPath: Boolean(flutterReadinessGate.missingTaskOwnersPath),
      missingTaskEvidencePath: Boolean(flutterReadinessGate.missingTaskEvidencePath),
      readyTaskCount: flutterReadinessGate.readyTaskCount || 0,
      readyTaskIds: Array.isArray(flutterReadinessGate.readyTaskIds) ? flutterReadinessGate.readyTaskIds : [],
      failedTaskCount: flutterReadinessGate.failedTaskCount || 0,
      blockedTaskCount: flutterReadinessGate.blockedTaskCount || 0,
      blockedTaskIds: Array.isArray(flutterReadinessGate.blockedTaskIds) ? flutterReadinessGate.blockedTaskIds : [],
      ownerGapTaskCount: flutterReadinessGate.ownerGapTaskCount || 0,
      ownerGapTaskIds: Array.isArray(flutterReadinessGate.ownerGapTaskIds) ? flutterReadinessGate.ownerGapTaskIds : [],
      evidenceGapTaskCount: flutterReadinessGate.evidenceGapTaskCount || 0,
      evidenceGapTaskIds: Array.isArray(flutterReadinessGate.evidenceGapTaskIds) ? flutterReadinessGate.evidenceGapTaskIds : [],
      ownerAndEvidenceGapTaskCount: flutterReadinessGate.ownerAndEvidenceGapTaskCount || 0,
      ownerAndEvidenceGapTaskIds: Array.isArray(flutterReadinessGate.ownerAndEvidenceGapTaskIds) ? flutterReadinessGate.ownerAndEvidenceGapTaskIds : [],
      failedTaskIds: Array.isArray(flutterReadinessGate.failedTaskIds) ? flutterReadinessGate.failedTaskIds : []
    },
    flutterApiSurfaceReview: {
      enabled: Boolean(flutterApiSurfaceReviewGate.enabled),
      ok: flutterApiSurfaceReviewGate.ok !== false,
      scope: flutterApiSurfaceReviewGate.scope || "flutter_api_surface_permission_privacy_review",
      missingReviewPath: Boolean(flutterApiSurfaceReviewGate.missingReviewPath),
      failedReviewCount: flutterApiSurfaceReviewGate.failedReviewCount || 0,
      openReviewCount: flutterApiSurfaceReviewGate.openReviewCount || 0,
      openReviewIds: Array.isArray(flutterApiSurfaceReviewGate.openReviewIds) ? flutterApiSurfaceReviewGate.openReviewIds : [],
      missingReviewCount: flutterApiSurfaceReviewGate.missingReviewCount || 0,
      missingReviewIds: Array.isArray(flutterApiSurfaceReviewGate.missingReviewIds) ? flutterApiSurfaceReviewGate.missingReviewIds : [],
      placeholderReviewCount: flutterApiSurfaceReviewGate.placeholderReviewCount || 0,
      placeholderReviewIds: Array.isArray(flutterApiSurfaceReviewGate.placeholderReviewIds) ? flutterApiSurfaceReviewGate.placeholderReviewIds : [],
      blockedReviewCount: flutterApiSurfaceReviewGate.blockedReviewCount || 0,
      blockedReviewIds: Array.isArray(flutterApiSurfaceReviewGate.blockedReviewIds) ? flutterApiSurfaceReviewGate.blockedReviewIds : [],
      staleReviewCount: flutterApiSurfaceReviewGate.staleReviewCount || 0,
      staleReviewIds: Array.isArray(flutterApiSurfaceReviewGate.staleReviewIds) ? flutterApiSurfaceReviewGate.staleReviewIds : [],
      failedReviewIds: Array.isArray(flutterApiSurfaceReviewGate.failedReviewIds) ? flutterApiSurfaceReviewGate.failedReviewIds : []
    },
    reactNativeTaskOwner: {
      enabled: Boolean(reactNativeOwnerGate.enabled),
      ok: reactNativeOwnerGate.ok !== false,
      scope: reactNativeOwnerGate.scope || "react_native_task_owner_readiness",
      missingTaskOwnersPath: Boolean(reactNativeOwnerGate.missingTaskOwnersPath),
      failedTaskCount: reactNativeOwnerGate.failedTaskCount || 0,
      unassignedTaskCount: reactNativeOwnerGate.unassignedTaskCount || 0,
      unassignedTaskIds: Array.isArray(reactNativeOwnerGate.unassignedTaskIds) ? reactNativeOwnerGate.unassignedTaskIds : [],
      placeholderTaskCount: reactNativeOwnerGate.placeholderTaskCount || 0,
      placeholderTaskIds: Array.isArray(reactNativeOwnerGate.placeholderTaskIds) ? reactNativeOwnerGate.placeholderTaskIds : [],
      staleTaskCount: reactNativeOwnerGate.staleTaskCount || 0,
      staleTaskIds: Array.isArray(reactNativeOwnerGate.staleTaskIds) ? reactNativeOwnerGate.staleTaskIds : [],
      failedTaskIds: Array.isArray(reactNativeOwnerGate.failedTaskIds) ? reactNativeOwnerGate.failedTaskIds : []
    },
    reactNativeTaskEvidence: {
      enabled: Boolean(reactNativeEvidenceGate.enabled),
      ok: reactNativeEvidenceGate.ok !== false,
      scope: reactNativeEvidenceGate.scope || "react_native_task_evidence_closure",
      missingTaskEvidencePath: Boolean(reactNativeEvidenceGate.missingTaskEvidencePath),
      failedTaskCount: reactNativeEvidenceGate.failedTaskCount || 0,
      openTaskCount: reactNativeEvidenceGate.openTaskCount || 0,
      openTaskIds: Array.isArray(reactNativeEvidenceGate.openTaskIds) ? reactNativeEvidenceGate.openTaskIds : [],
      missingTaskEvidenceCount: reactNativeEvidenceGate.missingTaskEvidenceCount || 0,
      missingTaskEvidenceIds: Array.isArray(reactNativeEvidenceGate.missingTaskEvidenceIds) ? reactNativeEvidenceGate.missingTaskEvidenceIds : [],
      placeholderTaskCount: reactNativeEvidenceGate.placeholderTaskCount || 0,
      placeholderTaskIds: Array.isArray(reactNativeEvidenceGate.placeholderTaskIds) ? reactNativeEvidenceGate.placeholderTaskIds : [],
      blockedTaskCount: reactNativeEvidenceGate.blockedTaskCount || 0,
      blockedTaskIds: Array.isArray(reactNativeEvidenceGate.blockedTaskIds) ? reactNativeEvidenceGate.blockedTaskIds : [],
      staleTaskCount: reactNativeEvidenceGate.staleTaskCount || 0,
      staleTaskIds: Array.isArray(reactNativeEvidenceGate.staleTaskIds) ? reactNativeEvidenceGate.staleTaskIds : [],
      failedTaskIds: Array.isArray(reactNativeEvidenceGate.failedTaskIds) ? reactNativeEvidenceGate.failedTaskIds : []
    },
    reactNativeTaskReadiness: {
      enabled: Boolean(reactNativeReadinessGate.enabled),
      ok: reactNativeReadinessGate.ok !== false,
      scope: reactNativeReadinessGate.scope || "react_native_task_migration_readiness",
      missingTaskOwnersPath: Boolean(reactNativeReadinessGate.missingTaskOwnersPath),
      missingTaskEvidencePath: Boolean(reactNativeReadinessGate.missingTaskEvidencePath),
      readyTaskCount: reactNativeReadinessGate.readyTaskCount || 0,
      readyTaskIds: Array.isArray(reactNativeReadinessGate.readyTaskIds) ? reactNativeReadinessGate.readyTaskIds : [],
      failedTaskCount: reactNativeReadinessGate.failedTaskCount || 0,
      blockedTaskCount: reactNativeReadinessGate.blockedTaskCount || 0,
      blockedTaskIds: Array.isArray(reactNativeReadinessGate.blockedTaskIds) ? reactNativeReadinessGate.blockedTaskIds : [],
      ownerGapTaskCount: reactNativeReadinessGate.ownerGapTaskCount || 0,
      ownerGapTaskIds: Array.isArray(reactNativeReadinessGate.ownerGapTaskIds) ? reactNativeReadinessGate.ownerGapTaskIds : [],
      evidenceGapTaskCount: reactNativeReadinessGate.evidenceGapTaskCount || 0,
      evidenceGapTaskIds: Array.isArray(reactNativeReadinessGate.evidenceGapTaskIds) ? reactNativeReadinessGate.evidenceGapTaskIds : [],
      ownerAndEvidenceGapTaskCount: reactNativeReadinessGate.ownerAndEvidenceGapTaskCount || 0,
      ownerAndEvidenceGapTaskIds: Array.isArray(reactNativeReadinessGate.ownerAndEvidenceGapTaskIds) ? reactNativeReadinessGate.ownerAndEvidenceGapTaskIds : [],
      failedTaskIds: Array.isArray(reactNativeReadinessGate.failedTaskIds) ? reactNativeReadinessGate.failedTaskIds : []
    },
    arktsPermissionGapOwner: {
      enabled: Boolean(arktsPermissionGapOwnerGate.enabled),
      ok: arktsPermissionGapOwnerGate.ok !== false,
      scope: arktsPermissionGapOwnerGate.scope || "arkts_permission_gap_owner_readiness",
      missingGapOwnersPath: Boolean(arktsPermissionGapOwnerGate.missingGapOwnersPath),
      failedGapCount: arktsPermissionGapOwnerGate.failedGapCount || 0,
      unassignedGapCount: arktsPermissionGapOwnerGate.unassignedGapCount || 0,
      unassignedGapIds: Array.isArray(arktsPermissionGapOwnerGate.unassignedGapIds) ? arktsPermissionGapOwnerGate.unassignedGapIds : [],
      placeholderGapCount: arktsPermissionGapOwnerGate.placeholderGapCount || 0,
      placeholderGapIds: Array.isArray(arktsPermissionGapOwnerGate.placeholderGapIds) ? arktsPermissionGapOwnerGate.placeholderGapIds : [],
      staleGapCount: arktsPermissionGapOwnerGate.staleGapCount || 0,
      staleGapIds: Array.isArray(arktsPermissionGapOwnerGate.staleGapIds) ? arktsPermissionGapOwnerGate.staleGapIds : [],
      failedGapIds: Array.isArray(arktsPermissionGapOwnerGate.failedGapIds) ? arktsPermissionGapOwnerGate.failedGapIds : []
    },
    arktsPermissionGapEvidence: {
      enabled: Boolean(arktsPermissionGapEvidenceGate.enabled),
      ok: arktsPermissionGapEvidenceGate.ok !== false,
      scope: arktsPermissionGapEvidenceGate.scope || "arkts_permission_gap_evidence_closure",
      missingGapEvidencePath: Boolean(arktsPermissionGapEvidenceGate.missingGapEvidencePath),
      failedGapCount: arktsPermissionGapEvidenceGate.failedGapCount || 0,
      openGapCount: arktsPermissionGapEvidenceGate.openGapCount || 0,
      openGapIds: Array.isArray(arktsPermissionGapEvidenceGate.openGapIds) ? arktsPermissionGapEvidenceGate.openGapIds : [],
      missingGapEvidenceCount: arktsPermissionGapEvidenceGate.missingGapEvidenceCount || 0,
      missingGapEvidenceIds: Array.isArray(arktsPermissionGapEvidenceGate.missingGapEvidenceIds) ? arktsPermissionGapEvidenceGate.missingGapEvidenceIds : [],
      placeholderGapCount: arktsPermissionGapEvidenceGate.placeholderGapCount || 0,
      placeholderGapIds: Array.isArray(arktsPermissionGapEvidenceGate.placeholderGapIds) ? arktsPermissionGapEvidenceGate.placeholderGapIds : [],
      blockedGapCount: arktsPermissionGapEvidenceGate.blockedGapCount || 0,
      blockedGapIds: Array.isArray(arktsPermissionGapEvidenceGate.blockedGapIds) ? arktsPermissionGapEvidenceGate.blockedGapIds : [],
      staleGapCount: arktsPermissionGapEvidenceGate.staleGapCount || 0,
      staleGapIds: Array.isArray(arktsPermissionGapEvidenceGate.staleGapIds) ? arktsPermissionGapEvidenceGate.staleGapIds : [],
      failedGapIds: Array.isArray(arktsPermissionGapEvidenceGate.failedGapIds) ? arktsPermissionGapEvidenceGate.failedGapIds : []
    },
    androidValidationTaskOwner: {
      enabled: Boolean(ownerGate.enabled),
      ok: ownerGate.ok !== false,
      scope: ownerGate.scope || "android_validation_task_owner_readiness",
      missingTaskOwnersPath: Boolean(ownerGate.missingTaskOwnersPath),
      failedTaskCount: ownerGate.failedTaskCount || 0,
      unassignedTaskCount: ownerGate.unassignedTaskCount || 0,
      unassignedTaskIds: Array.isArray(ownerGate.unassignedTaskIds) ? ownerGate.unassignedTaskIds : [],
      placeholderTaskCount: ownerGate.placeholderTaskCount || 0,
      placeholderTaskIds: Array.isArray(ownerGate.placeholderTaskIds) ? ownerGate.placeholderTaskIds : [],
      staleTaskCount: ownerGate.staleTaskCount || 0,
      staleTaskIds: Array.isArray(ownerGate.staleTaskIds) ? ownerGate.staleTaskIds : [],
      failedTaskIds: Array.isArray(ownerGate.failedTaskIds) ? ownerGate.failedTaskIds : []
    },
    androidValidationTaskEvidence: {
      enabled: Boolean(evidenceGate.enabled),
      ok: evidenceGate.ok !== false,
      scope: evidenceGate.scope || "android_validation_task_evidence_closure",
      missingTaskEvidencePath: Boolean(evidenceGate.missingTaskEvidencePath),
      failedTaskCount: evidenceGate.failedTaskCount || 0,
      openTaskCount: evidenceGate.openTaskCount || 0,
      openTaskIds: Array.isArray(evidenceGate.openTaskIds) ? evidenceGate.openTaskIds : [],
      missingTaskEvidenceCount: evidenceGate.missingTaskEvidenceCount || 0,
      missingTaskEvidenceIds: Array.isArray(evidenceGate.missingTaskEvidenceIds) ? evidenceGate.missingTaskEvidenceIds : [],
      placeholderTaskCount: evidenceGate.placeholderTaskCount || 0,
      placeholderTaskIds: Array.isArray(evidenceGate.placeholderTaskIds) ? evidenceGate.placeholderTaskIds : [],
      blockedTaskCount: evidenceGate.blockedTaskCount || 0,
      blockedTaskIds: Array.isArray(evidenceGate.blockedTaskIds) ? evidenceGate.blockedTaskIds : [],
      staleTaskCount: evidenceGate.staleTaskCount || 0,
      staleTaskIds: Array.isArray(evidenceGate.staleTaskIds) ? evidenceGate.staleTaskIds : [],
      failedTaskIds: Array.isArray(evidenceGate.failedTaskIds) ? evidenceGate.failedTaskIds : []
    },
    androidValidationTaskReadiness: {
      enabled: Boolean(readinessGate.enabled),
      ok: readinessGate.ok !== false,
      scope: readinessGate.scope || "android_validation_task_release_readiness",
      missingTaskOwnersPath: Boolean(readinessGate.missingTaskOwnersPath),
      missingTaskEvidencePath: Boolean(readinessGate.missingTaskEvidencePath),
      readyTaskCount: readinessGate.readyTaskCount || 0,
      readyTaskIds: Array.isArray(readinessGate.readyTaskIds) ? readinessGate.readyTaskIds : [],
      failedTaskCount: readinessGate.failedTaskCount || 0,
      blockedTaskCount: readinessGate.blockedTaskCount || 0,
      blockedTaskIds: Array.isArray(readinessGate.blockedTaskIds) ? readinessGate.blockedTaskIds : [],
      ownerGapTaskCount: readinessGate.ownerGapTaskCount || 0,
      ownerGapTaskIds: Array.isArray(readinessGate.ownerGapTaskIds) ? readinessGate.ownerGapTaskIds : [],
      evidenceGapTaskCount: readinessGate.evidenceGapTaskCount || 0,
      evidenceGapTaskIds: Array.isArray(readinessGate.evidenceGapTaskIds) ? readinessGate.evidenceGapTaskIds : [],
      ownerAndEvidenceGapTaskCount: readinessGate.ownerAndEvidenceGapTaskCount || 0,
      ownerAndEvidenceGapTaskIds: Array.isArray(readinessGate.ownerAndEvidenceGapTaskIds) ? readinessGate.ownerAndEvidenceGapTaskIds : [],
      failedTaskIds: Array.isArray(readinessGate.failedTaskIds) ? readinessGate.failedTaskIds : []
    }
  };
}

function materialsBundleRecordCount(report, kind) {
  if (kind === "materials_json" || kind === "materials_markdown") return 1;
  if (kind === "flutter_tasks_jsonl" || kind === "flutter_tasks_csv") return Array.isArray(report.flutterMigration?.migrationTasks) ? report.flutterMigration.migrationTasks.length : 0;
  if (kind === "flutter_channel_contracts_jsonl" || kind === "flutter_channel_contracts_csv") return Array.isArray(report.flutterMigration?.channelContracts) ? report.flutterMigration.channelContracts.length : 0;
  if (kind === "flutter_api_surface_review_readiness_jsonl" || kind === "flutter_api_surface_review_readiness_csv") return Array.isArray(report.flutterApiSurfaceReviewReadinessItems) ? report.flutterApiSurfaceReviewReadinessItems.length : 0;
  if (kind === "flutter_task_owner_readiness_jsonl" || kind === "flutter_task_owner_readiness_csv") return Array.isArray(report.flutterTaskOwnerReadinessItems) ? report.flutterTaskOwnerReadinessItems.length : 0;
  if (kind === "flutter_task_evidence_readiness_jsonl" || kind === "flutter_task_evidence_readiness_csv") return Array.isArray(report.flutterTaskEvidenceReadinessItems) ? report.flutterTaskEvidenceReadinessItems.length : 0;
  if (kind === "flutter_task_readiness_jsonl" || kind === "flutter_task_readiness_csv") return Array.isArray(report.flutterMigration?.migrationTasks) ? report.flutterMigration.migrationTasks.length : 0;
  if (kind === "arkts_permission_gaps_jsonl" || kind === "arkts_permission_gaps_csv") return Array.isArray(report.arktsPermissionGaps) ? report.arktsPermissionGaps.length : 0;
  if (kind === "arkts_permission_gap_owner_readiness_jsonl" || kind === "arkts_permission_gap_owner_readiness_csv") return Array.isArray(report.arktsPermissionGapOwnerReadinessItems) ? report.arktsPermissionGapOwnerReadinessItems.length : 0;
  if (kind === "arkts_permission_gap_evidence_readiness_jsonl" || kind === "arkts_permission_gap_evidence_readiness_csv") return Array.isArray(report.arktsPermissionGapEvidenceReadinessItems) ? report.arktsPermissionGapEvidenceReadinessItems.length : 0;
  if (kind === "react_native_tasks_jsonl" || kind === "react_native_tasks_csv") return Array.isArray(report.reactNativeModules?.migrationTasks) ? report.reactNativeModules.migrationTasks.length : 0;
  if (kind === "react_native_task_owner_readiness_jsonl" || kind === "react_native_task_owner_readiness_csv") return Array.isArray(report.reactNativeTaskOwnerReadinessItems) ? report.reactNativeTaskOwnerReadinessItems.length : 0;
  if (kind === "react_native_task_evidence_readiness_jsonl" || kind === "react_native_task_evidence_readiness_csv") return Array.isArray(report.reactNativeTaskEvidenceReadinessItems) ? report.reactNativeTaskEvidenceReadinessItems.length : 0;
  if (kind === "react_native_task_readiness_jsonl" || kind === "react_native_task_readiness_csv") return Array.isArray(report.reactNativeModules?.migrationTasks) ? report.reactNativeModules.migrationTasks.length : 0;
  if (kind === "deveco_build_log_tasks_jsonl" || kind === "deveco_build_log_tasks_csv") return Array.isArray(report.devecoBuildLogTasks) ? report.devecoBuildLogTasks.length : 0;
  if (kind === "deveco_build_log_owner_workload_jsonl" || kind === "deveco_build_log_owner_workload_csv") return Array.isArray(report.devecoBuildLogOwnerWorkload) ? report.devecoBuildLogOwnerWorkload.length : 0;
  if (kind === "deveco_build_log_task_owner_readiness_jsonl" || kind === "deveco_build_log_task_owner_readiness_csv") return Array.isArray(report.devecoBuildLogTaskOwnerReadinessItems) ? report.devecoBuildLogTaskOwnerReadinessItems.length : 0;
  if (kind === "deveco_build_log_task_evidence_readiness_jsonl" || kind === "deveco_build_log_task_evidence_readiness_csv") return Array.isArray(report.devecoBuildLogTaskEvidenceReadinessItems) ? report.devecoBuildLogTaskEvidenceReadinessItems.length : 0;
  if (kind === "deveco_build_log_task_readiness_jsonl" || kind === "deveco_build_log_task_readiness_csv") return Array.isArray(report.devecoBuildLogTasks) ? report.devecoBuildLogTasks.length : 0;
  if (kind === "android_validation_tasks_jsonl" || kind === "android_validation_tasks_csv") return Array.isArray(report.androidValidationTasks) ? report.androidValidationTasks.length : 0;
  if (kind === "android_validation_task_readiness_jsonl" || kind === "android_validation_task_readiness_csv") return Array.isArray(report.androidValidationTasks) ? report.androidValidationTasks.length : 0;
  if (kind === "android_validation_task_owner_readiness_jsonl" || kind === "android_validation_task_owner_readiness_csv") return Array.isArray(report.androidValidationTaskOwnerReadinessItems) ? report.androidValidationTaskOwnerReadinessItems.length : 0;
  if (kind === "android_validation_task_evidence_readiness_jsonl" || kind === "android_validation_task_evidence_readiness_csv") return Array.isArray(report.androidValidationTaskEvidenceReadinessItems) ? report.androidValidationTaskEvidenceReadinessItems.length : 0;
  return 0;
}

function renderArktsPermissionGapsJsonl(report) {
  const rows = arktsPermissionGapRows(report);
  return rows.length > 0 ? `${rows.map((row) => JSON.stringify(row)).join("\n")}\n` : "";
}

function renderArktsPermissionGapsCsv(report) {
  const headers = [
    "recordType",
    "schemaVersion",
    "generatedAt",
    "tool",
    "version",
    "projectPath",
    "offline",
    "authRequired",
    "writeback",
    "rank",
    "gapId",
    "category",
    "capability",
    "apiKind",
    "module",
    "symbol",
    "expectedPermissions",
    "missingPermissions",
    "declaredPermissions",
    "topics",
    "gapOwnerMatched",
    "gapAssignmentReady",
    "gapOwnerPlaceholder",
    "gapOwnerPlaceholderFields",
    "gapOwner",
    "gapTeam",
    "gapOwnerStatus",
    "gapOwnerPriority",
    "gapOwnerNotes",
    "ownerReadinessId",
    "ownerReadinessType",
    "ownerReadinessAction",
    "ownerGateEnabled",
    "ownerGateOk",
    "ownerGateScope",
    "gapEvidenceMatched",
    "gapEvidenceReady",
    "gapClosureReady",
    "gapEvidenceBlocked",
    "gapEvidencePlaceholder",
    "gapEvidencePlaceholderFields",
    "gapEvidenceReviewer",
    "gapEvidenceStatus",
    "gapEvidenceResult",
    "gapEvidenceRefs",
    "gapEvidenceNotes",
    "evidenceReadinessId",
    "evidenceReadinessType",
    "evidenceReadinessAction",
    "evidenceGateEnabled",
    "evidenceGateOk",
    "evidenceGateScope",
    "evidenceFile",
    "evidenceLine",
    "evidenceExcerpt",
    "message",
    "nextAction",
    "acceptanceCriteria",
    "handoffNote",
    "localBoundary"
  ];
  const rows = arktsPermissionGapRows(report)
    .map((row) => headers.map((header) => csvCell(row[header])).join(","));
  return `${headers.join(",")}\n${rows.join("\n")}\n`;
}

function arktsPermissionGapRows(report) {
  const readinessByGapId = new Map((report.arktsPermissionGapOwnerReadinessItems || [])
    .filter((item) => item.gapId)
    .map((item) => [item.gapId, item]));
  const evidenceReadinessByGapId = new Map((report.arktsPermissionGapEvidenceReadinessItems || [])
    .filter((item) => item.gapId)
    .map((item) => [item.gapId, item]));
  const gate = report.arktsPermissionGapOwnerGate || {};
  const evidenceGate = report.arktsPermissionGapEvidenceGate || {};
  return (report.arktsPermissionGaps || []).map((gap, index) => {
    const ownership = gap.ownership || {};
    const evidenceClosure = gap.evidenceClosure || {};
    const readiness = readinessByGapId.get(gap.gapId) || null;
    const evidenceReadiness = evidenceReadinessByGapId.get(gap.gapId) || null;
    return {
      recordType: "arkts_permission_gap",
      schemaVersion: "arkts-permission-gap.v1",
      generatedAt: report.generatedAt,
      tool: report.tool,
      version: report.version,
      projectPath: report.projectPath,
      offline: true,
      authRequired: false,
      writeback: false,
      rank: index + 1,
      gapId: gap.gapId || arktsPermissionGapId(gap),
      category: gap.category || "",
      capability: gap.capability || "",
      apiKind: gap.apiKind || "",
      module: gap.module || "",
      symbol: gap.symbol || "",
      expectedPermissions: Array.isArray(gap.expectedPermissions) ? gap.expectedPermissions : [],
      missingPermissions: Array.isArray(gap.missingPermissions) ? gap.missingPermissions : [],
      declaredPermissions: Array.isArray(gap.declaredPermissions) ? gap.declaredPermissions : [],
      topics: Array.isArray(gap.topics) ? gap.topics : [],
      gapOwnerMatched: Boolean(ownership.matched),
      gapAssignmentReady: Boolean(ownership.assignmentReady),
      gapOwnerPlaceholder: Boolean(ownership.placeholder),
      gapOwnerPlaceholderFields: Array.isArray(ownership.placeholderFields) ? ownership.placeholderFields : [],
      gapOwner: ownership.owner || "",
      gapTeam: ownership.team || "",
      gapOwnerStatus: ownership.status || "",
      gapOwnerPriority: ownership.priority || "",
      gapOwnerNotes: ownership.notes || "",
      ownerReadinessId: readiness?.handoffId || "",
      ownerReadinessType: readiness?.type || "",
      ownerReadinessAction: readiness?.action || "",
      ownerGateEnabled: Boolean(gate.enabled),
      ownerGateOk: Boolean(gate.ok),
      ownerGateScope: gate.scope || "arkts_permission_gap_owner_readiness",
      gapEvidenceMatched: Boolean(evidenceClosure.matched),
      gapEvidenceReady: Boolean(evidenceClosure.evidenceReady),
      gapClosureReady: Boolean(evidenceClosure.closureReady),
      gapEvidenceBlocked: Boolean(evidenceClosure.blocked),
      gapEvidencePlaceholder: Boolean(evidenceClosure.placeholder),
      gapEvidencePlaceholderFields: Array.isArray(evidenceClosure.placeholderFields) ? evidenceClosure.placeholderFields : [],
      gapEvidenceReviewer: evidenceClosure.reviewer || "",
      gapEvidenceStatus: evidenceClosure.status || "",
      gapEvidenceResult: evidenceClosure.result || "",
      gapEvidenceRefs: Array.isArray(evidenceClosure.evidenceRefs) ? evidenceClosure.evidenceRefs : [],
      gapEvidenceNotes: evidenceClosure.notes || "",
      evidenceReadinessId: evidenceReadiness?.handoffId || "",
      evidenceReadinessType: evidenceReadiness?.type || "",
      evidenceReadinessAction: evidenceReadiness?.action || "",
      evidenceGateEnabled: Boolean(evidenceGate.enabled),
      evidenceGateOk: Boolean(evidenceGate.ok),
      evidenceGateScope: evidenceGate.scope || "arkts_permission_gap_evidence_closure",
      evidenceFile: gap.file || "",
      evidenceLine: gap.line || 1,
      evidenceExcerpt: gap.excerpt || "",
      message: gap.message || "",
      nextAction: arktsPermissionGapAction(gap),
      acceptanceCriteria: arktsPermissionGapAcceptance(gap),
      handoffNote: "本地静态候选权限缺口交接行，供迁移负责人和上架/合规负责人复核。",
      localBoundary: "static local source/config evidence only; does not declare permissions, run DevEco/Hvigor, verify runtime permission prompts, sign packages, prove privacy compliance or submit apps"
    };
  });
}

function renderArktsPermissionGapOwnerReadinessJsonl(report) {
  const rows = arktsPermissionGapOwnerReadinessRows(report);
  return rows.length > 0 ? `${rows.map((row) => JSON.stringify(row)).join("\n")}\n` : "";
}

function renderArktsPermissionGapOwnerReadinessCsv(report) {
  const headers = [
    "recordType",
    "schemaVersion",
    "generatedAt",
    "tool",
    "version",
    "projectPath",
    "gapOwnersPath",
    "offline",
    "authRequired",
    "writeback",
    "ownerGateEnabled",
    "ownerGateOk",
    "ownerGateScope",
    "rank",
    "handoffId",
    "type",
    "gapId",
    "category",
    "capability",
    "apiKind",
    "module",
    "symbol",
    "missingPermissions",
    "sourceEvidenceRef",
    "suggestedPriority",
    "ownerMatched",
    "ownerAssignmentReady",
    "ownerPlaceholder",
    "ownerPlaceholderFields",
    "owner",
    "team",
    "gapOwnerStatus",
    "gapOwnerPriority",
    "notes",
    "reason",
    "action"
  ];
  const rows = arktsPermissionGapOwnerReadinessRows(report)
    .map((row) => headers.map((header) => csvCell(row[header])).join(","));
  return `${headers.join(",")}\n${rows.join("\n")}\n`;
}

function arktsPermissionGapOwnerReadinessRows(report) {
  const gate = report.arktsPermissionGapOwnerGate || {};
  return (report.arktsPermissionGapOwnerReadinessItems || []).map((item, index) => ({
    recordType: "arkts_permission_gap_owner_readiness_item",
    schemaVersion: "arkts-permission-gap-owner-readiness.v1",
    generatedAt: report.generatedAt,
    tool: report.tool,
    version: report.version,
    projectPath: report.projectPath,
    gapOwnersPath: report.arktsPermissionGapOwnersPath || null,
    offline: true,
    authRequired: false,
    writeback: false,
    ownerGateEnabled: Boolean(gate.enabled),
    ownerGateOk: Boolean(gate.ok),
    ownerGateScope: gate.scope || "arkts_permission_gap_owner_readiness",
    rank: index + 1,
    handoffId: item.handoffId || "",
    type: item.type || "",
    gapId: item.gapId || "",
    category: item.category || "",
    capability: item.capability || "",
    apiKind: item.apiKind || "",
    module: item.module || "",
    symbol: item.symbol || "",
    missingPermissions: Array.isArray(item.missingPermissions) ? item.missingPermissions : [],
    sourceEvidenceRef: item.evidenceRef || "",
    suggestedPriority: item.suggestedPriority || "",
    ownerMatched: Boolean(item.ownerMatched),
    ownerAssignmentReady: Boolean(item.ownerAssignmentReady),
    ownerPlaceholder: Boolean(item.ownerPlaceholder),
    ownerPlaceholderFields: Array.isArray(item.ownerPlaceholderFields) ? item.ownerPlaceholderFields : [],
    owner: item.owner || "",
    team: item.team || "",
    gapOwnerStatus: item.gapOwnerStatus || "",
    gapOwnerPriority: item.gapOwnerPriority || "",
    notes: item.notes || "",
    reason: item.reason || "",
    action: item.action || ""
  }));
}

function renderArktsPermissionGapEvidenceReadinessJsonl(report) {
  const rows = arktsPermissionGapEvidenceReadinessRows(report);
  return rows.length > 0 ? `${rows.map((row) => JSON.stringify(row)).join("\n")}\n` : "";
}

function renderArktsPermissionGapEvidenceReadinessCsv(report) {
  const headers = [
    "recordType",
    "schemaVersion",
    "generatedAt",
    "tool",
    "version",
    "projectPath",
    "gapEvidencePath",
    "offline",
    "authRequired",
    "writeback",
    "evidenceGateEnabled",
    "evidenceGateOk",
    "evidenceGateScope",
    "rank",
    "handoffId",
    "type",
    "gapId",
    "category",
    "capability",
    "apiKind",
    "module",
    "symbol",
    "missingPermissions",
    "sourceEvidenceRef",
    "suggestedPriority",
    "evidenceMatched",
    "evidenceReady",
    "closureReady",
    "evidenceBlocked",
    "evidencePlaceholder",
    "evidencePlaceholderFields",
    "reviewer",
    "gapEvidenceStatus",
    "gapEvidenceResult",
    "evidenceRefs",
    "notes",
    "reason",
    "action"
  ];
  const rows = arktsPermissionGapEvidenceReadinessRows(report)
    .map((row) => headers.map((header) => csvCell(row[header])).join(","));
  return `${headers.join(",")}\n${rows.join("\n")}\n`;
}

function arktsPermissionGapEvidenceReadinessRows(report) {
  const gate = report.arktsPermissionGapEvidenceGate || {};
  return (report.arktsPermissionGapEvidenceReadinessItems || []).map((item, index) => ({
    recordType: "arkts_permission_gap_evidence_readiness_item",
    schemaVersion: "arkts-permission-gap-evidence-readiness.v1",
    generatedAt: report.generatedAt,
    tool: report.tool,
    version: report.version,
    projectPath: report.projectPath,
    gapEvidencePath: report.arktsPermissionGapEvidencePath || null,
    offline: true,
    authRequired: false,
    writeback: false,
    evidenceGateEnabled: Boolean(gate.enabled),
    evidenceGateOk: Boolean(gate.ok),
    evidenceGateScope: gate.scope || "arkts_permission_gap_evidence_closure",
    rank: index + 1,
    handoffId: item.handoffId || "",
    type: item.type || "",
    gapId: item.gapId || "",
    category: item.category || "",
    capability: item.capability || "",
    apiKind: item.apiKind || "",
    module: item.module || "",
    symbol: item.symbol || "",
    missingPermissions: Array.isArray(item.missingPermissions) ? item.missingPermissions : [],
    sourceEvidenceRef: item.sourceEvidenceRef || "",
    suggestedPriority: item.suggestedPriority || "",
    evidenceMatched: Boolean(item.evidenceMatched),
    evidenceReady: Boolean(item.evidenceReady),
    closureReady: Boolean(item.closureReady),
    evidenceBlocked: Boolean(item.evidenceBlocked),
    evidencePlaceholder: Boolean(item.evidencePlaceholder),
    evidencePlaceholderFields: Array.isArray(item.evidencePlaceholderFields) ? item.evidencePlaceholderFields : [],
    reviewer: item.reviewer || "",
    gapEvidenceStatus: item.gapEvidenceStatus || "",
    gapEvidenceResult: item.gapEvidenceResult || "",
    evidenceRefs: Array.isArray(item.evidenceRefs) ? item.evidenceRefs : [],
    notes: item.notes || "",
    reason: item.reason || "",
    action: item.action || ""
  }));
}

function arktsPermissionGapId(gap = {}) {
  const permissions = Array.isArray(gap.missingPermissions) && gap.missingPermissions.length > 0
    ? gap.missingPermissions
    : (Array.isArray(gap.expectedPermissions) ? gap.expectedPermissions : []);
  return [
    "arkts-permission-gap",
    stableId(gap.category || "unknown"),
    stableId(permissions.join("-") || "permission"),
    stableId(gap.file || "source"),
    String(gap.line || 1)
  ].join(":");
}

function arktsPermissionGapPriority(gap = {}) {
  const permissions = new Set([
    ...(Array.isArray(gap.missingPermissions) ? gap.missingPermissions : []),
    ...(Array.isArray(gap.expectedPermissions) ? gap.expectedPermissions : [])
  ]);
  const p0Permissions = new Set([
    "ohos.permission.LOCATION",
    "ohos.permission.APPROXIMATELY_LOCATION",
    "ohos.permission.CAMERA",
    "ohos.permission.READ_IMAGEVIDEO",
    "ohos.permission.MICROPHONE"
  ]);
  for (const permission of permissions) {
    if (p0Permissions.has(permission)) return "P0";
  }
  if (permissions.has("ohos.permission.INTERNET")) return "P1";
  const category = String(gap.category || "").toLowerCase();
  if (["location", "media", "camera", "audio", "microphone"].includes(category)) return "P0";
  if (category === "network") return "P1";
  return "P2";
}

function arktsPermissionGapAction(gap = {}) {
  const permissions = Array.isArray(gap.missingPermissions) && gap.missingPermissions.length > 0
    ? gap.missingPermissions.join("、")
    : "候选权限";
  const api = gap.symbol || gap.module || gap.capability || "ArkTS API";
  return `复核 ${api} 是否确实需要 ${permissions}，若业务保留该能力，则在 module.json5 requestPermissions、权限说明、隐私材料和目标真机授权/拒绝用例中闭环。`;
}

function arktsPermissionGapAcceptance(gap = {}) {
  const permissions = Array.isArray(gap.missingPermissions) && gap.missingPermissions.length > 0
    ? gap.missingPermissions.join("、")
    : "候选权限";
  return [
    `module.json5 requestPermissions 已声明或明确记录不需要 ${permissions} 的人工复核结论`,
    "权限 reason/usedScene、隐私材料和用户授权/拒绝路径已同步复核",
    "目标真机授权、拒绝、关闭权限后的业务降级用例已记录"
  ];
}

function renderFlutterChannelContractsJsonl(report) {
  const rows = flutterChannelContractRows(report);
  return rows.length > 0 ? `${rows.map((row) => JSON.stringify(row)).join("\n")}\n` : "";
}

function renderFlutterChannelContractsCsv(report) {
  const headers = [
    "recordType",
    "schemaVersion",
    "generatedAt",
    "tool",
    "version",
    "projectPath",
    "offline",
    "authRequired",
    "writeback",
    "rank",
    "contractId",
    "channelType",
    "channelName",
    "viewType",
    "contractState",
    "implementationReady",
    "ohosImplementationCount",
    "ohosImplementationKinds",
    "registrationReady",
    "registrationState",
    "registrationSignalCount",
    "registrationSignals",
    "registrationMissingSignals",
    "targetDeviceEvidenceReady",
    "targetDeviceReviewState",
    "targetDeviceEvidenceCount",
    "targetDeviceEvidenceRefs",
    "apiSurfaceApplicable",
    "apiSurfaceReady",
    "apiSurfaceState",
    "dartApiSurfaceCount",
    "ohosApiSurfaceCount",
    "apiSurfaceMissingMethods",
    "dartApiSurfaceRefs",
    "ohosApiSurfaceRefs",
    "apiSurfaceReviewState",
    "apiSurfaceCapabilityHints",
    "apiSurfacePrivacyTopicHints",
    "apiSurfaceReviewActions",
    "apiSurfaceReviewRequired",
    "apiSurfaceReviewMatched",
    "apiSurfaceReviewReady",
    "apiSurfaceReviewClosureReady",
    "apiSurfaceReviewBlocked",
    "apiSurfaceReviewPlaceholder",
    "apiSurfaceReviewPlaceholderFields",
    "apiSurfaceReviewReviewer",
    "apiSurfaceReviewStatus",
    "apiSurfaceReviewResult",
    "apiSurfaceReviewEvidenceRefs",
    "apiSurfaceReviewPermissionConclusion",
    "apiSurfaceReviewPrivacyConclusion",
    "apiSurfaceReviewThirdPartySdkConclusion",
    "apiSurfaceReviewStoreMaterialConclusion",
    "apiSurfaceReviewNotes",
    "apiSurfaceReviewReadinessId",
    "apiSurfaceReviewReadinessType",
    "apiSurfaceReviewReadinessAction",
    "dartEvidenceRef",
    "ohosEvidenceRefs",
    "contractAction",
    "reviewChecklist",
    "testMatrix",
    "localBoundary"
  ];
  const rows = flutterChannelContractRows(report)
    .map((row) => headers.map((header) => csvCell(row[header])).join(","));
  return `${headers.join(",")}\n${rows.join("\n")}\n`;
}

function flutterChannelContractRows(report) {
  const reviewReadinessByContractId = new Map((report.flutterApiSurfaceReviewReadinessItems || [])
    .filter((item) => item.contractId)
    .map((item) => [item.contractId, item]));
  return (report.flutterMigration?.channelContracts || []).map((contract, index) => {
    const reviewClosure = contract.apiSurfaceReviewClosure || {};
    const reviewReadiness = reviewReadinessByContractId.get(contract.contractId) || null;
    return ({
    recordType: "flutter_channel_contract",
    schemaVersion: "flutter-channel-contract.v1",
    generatedAt: report.generatedAt,
    tool: report.tool,
    version: report.version,
    projectPath: report.projectPath,
    offline: true,
    authRequired: false,
    writeback: false,
    rank: index + 1,
    contractId: contract.contractId || "",
    channelType: contract.channelType || "",
    channelName: contract.channelName || "",
    viewType: contract.viewType || "",
    contractState: contract.contractState || "",
    implementationReady: Boolean(contract.implementationReady),
    ohosImplementationCount: contract.ohosImplementationCount || 0,
    ohosImplementationKinds: Array.isArray(contract.ohosImplementationKinds) ? contract.ohosImplementationKinds : [],
    registrationReady: Boolean(contract.registrationReady),
    registrationState: contract.registrationState || "",
    registrationSignalCount: contract.registrationSignalCount || 0,
    registrationSignals: Array.isArray(contract.registrationSignals) ? contract.registrationSignals : [],
    registrationSignalEvidence: Array.isArray(contract.registrationSignalEvidence) ? contract.registrationSignalEvidence : [],
    registrationMissingSignals: Array.isArray(contract.registrationMissingSignals) ? contract.registrationMissingSignals : [],
    targetDeviceEvidenceReady: Boolean(contract.targetDeviceEvidenceReady),
    targetDeviceReviewState: contract.targetDeviceReviewState || "",
    targetDeviceEvidenceCount: contract.targetDeviceEvidenceCount || 0,
    targetDeviceEvidence: Array.isArray(contract.targetDeviceEvidence) ? contract.targetDeviceEvidence : [],
    targetDeviceEvidenceRefs: (contract.targetDeviceEvidence || []).map(evidenceRef),
    apiSurfaceApplicable: Boolean(contract.apiSurfaceApplicable),
    apiSurfaceReady: Boolean(contract.apiSurfaceReady),
    apiSurfaceState: contract.apiSurfaceState || "",
    dartApiSurfaceCount: contract.dartApiSurfaceCount || 0,
    ohosApiSurfaceCount: contract.ohosApiSurfaceCount || 0,
    dartApiSurface: Array.isArray(contract.dartApiSurface) ? contract.dartApiSurface : [],
    ohosApiSurface: Array.isArray(contract.ohosApiSurface) ? contract.ohosApiSurface : [],
    apiSurfaceMissingMethods: Array.isArray(contract.apiSurfaceMissingMethods) ? contract.apiSurfaceMissingMethods : [],
    dartApiSurfaceRefs: (contract.dartApiSurface || []).map((entry) => evidenceRef(entry.evidence)),
    ohosApiSurfaceRefs: (contract.ohosApiSurface || []).map((entry) => evidenceRef(entry.evidence)),
    apiSurfaceReviewState: contract.apiSurfaceReviewState || "",
    apiSurfaceCapabilityHints: Array.isArray(contract.apiSurfaceCapabilityHints) ? contract.apiSurfaceCapabilityHints : [],
    apiSurfacePrivacyTopicHints: Array.isArray(contract.apiSurfacePrivacyTopicHints) ? contract.apiSurfacePrivacyTopicHints : [],
    apiSurfaceReviewActions: Array.isArray(contract.apiSurfaceReviewActions) ? contract.apiSurfaceReviewActions : [],
    apiSurfaceReviewRequired: flutterApiSurfaceReviewRequired(contract),
    apiSurfaceReviewMatched: Boolean(reviewClosure.matched),
    apiSurfaceReviewReady: Boolean(reviewClosure.reviewReady),
    apiSurfaceReviewClosureReady: Boolean(reviewClosure.closureReady),
    apiSurfaceReviewBlocked: Boolean(reviewClosure.blocked),
    apiSurfaceReviewPlaceholder: Boolean(reviewClosure.placeholder),
    apiSurfaceReviewPlaceholderFields: Array.isArray(reviewClosure.placeholderFields) ? reviewClosure.placeholderFields : [],
    apiSurfaceReviewReviewer: reviewClosure.reviewer || "",
    apiSurfaceReviewStatus: reviewClosure.status || "",
    apiSurfaceReviewResult: reviewClosure.result || "",
    apiSurfaceReviewEvidenceRefs: Array.isArray(reviewClosure.evidenceRefs) ? reviewClosure.evidenceRefs : [],
    apiSurfaceReviewPermissionConclusion: reviewClosure.permissionConclusion || "",
    apiSurfaceReviewPrivacyConclusion: reviewClosure.privacyConclusion || "",
    apiSurfaceReviewThirdPartySdkConclusion: reviewClosure.thirdPartySdkConclusion || "",
    apiSurfaceReviewStoreMaterialConclusion: reviewClosure.storeMaterialConclusion || "",
    apiSurfaceReviewNotes: reviewClosure.notes || "",
    apiSurfaceReviewReadinessId: reviewReadiness?.handoffId || "",
    apiSurfaceReviewReadinessType: reviewReadiness?.type || "",
    apiSurfaceReviewReadinessAction: reviewReadiness?.action || "",
    dartEvidence: contract.dartEvidence || {},
    dartEvidenceRef: evidenceRef(contract.dartEvidence),
    ohosImplementationEvidence: Array.isArray(contract.ohosImplementationEvidence) ? contract.ohosImplementationEvidence : [],
    ohosEvidenceRefs: (contract.ohosImplementationEvidence || []).map(evidenceRef),
    contractAction: contract.contractAction || "",
    reviewChecklist: Array.isArray(contract.reviewChecklist) ? contract.reviewChecklist : [],
    testMatrix: Array.isArray(contract.testMatrix) ? contract.testMatrix : [],
    localBoundary: contract.localBoundary || ""
    });
  });
}

function renderFlutterApiSurfaceReviewReadinessJsonl(report) {
  const rows = flutterApiSurfaceReviewReadinessRows(report);
  return rows.length > 0 ? `${rows.map((row) => JSON.stringify(row)).join("\n")}\n` : "";
}

function renderFlutterApiSurfaceReviewReadinessCsv(report) {
  const headers = [
    "recordType",
    "schemaVersion",
    "generatedAt",
    "tool",
    "version",
    "projectPath",
    "reviewPath",
    "offline",
    "authRequired",
    "writeback",
    "reviewGateEnabled",
    "reviewGateOk",
    "reviewGateScope",
    "rank",
    "handoffId",
    "type",
    "contractId",
    "channelType",
    "channelName",
    "viewType",
    "sourceEvidenceRef",
    "apiSurfaceReviewState",
    "capabilityHints",
    "privacyTopicHints",
    "reviewActions",
    "reviewMatched",
    "reviewReady",
    "closureReady",
    "reviewBlocked",
    "reviewPlaceholder",
    "reviewPlaceholderFields",
    "reviewer",
    "reviewStatus",
    "reviewResult",
    "evidenceRefs",
    "permissionConclusion",
    "privacyConclusion",
    "thirdPartySdkConclusion",
    "storeMaterialConclusion",
    "notes",
    "reason",
    "action"
  ];
  const rows = flutterApiSurfaceReviewReadinessRows(report)
    .map((row) => headers.map((header) => csvCell(row[header])).join(","));
  return `${headers.join(",")}\n${rows.join("\n")}\n`;
}

function flutterApiSurfaceReviewReadinessRows(report) {
  const gate = report.flutterApiSurfaceReviewGate || {};
  return (report.flutterApiSurfaceReviewReadinessItems || []).map((item, index) => ({
    recordType: "flutter_api_surface_review_readiness_item",
    schemaVersion: "flutter-api-surface-review-readiness.v1",
    generatedAt: report.generatedAt,
    tool: report.tool,
    version: report.version,
    projectPath: report.projectPath,
    reviewPath: report.flutterApiSurfaceReviewPath || null,
    offline: true,
    authRequired: false,
    writeback: false,
    reviewGateEnabled: Boolean(gate.enabled),
    reviewGateOk: Boolean(gate.ok),
    reviewGateScope: gate.scope || "flutter_api_surface_permission_privacy_review",
    rank: index + 1,
    handoffId: item.handoffId || "",
    type: item.type || "",
    contractId: item.contractId || "",
    channelType: item.channelType || "",
    channelName: item.channelName || "",
    viewType: item.viewType || "",
    sourceEvidenceRef: item.sourceEvidenceRef || "",
    apiSurfaceReviewState: item.apiSurfaceReviewState || "",
    capabilityHints: Array.isArray(item.capabilityHints) ? item.capabilityHints : [],
    privacyTopicHints: Array.isArray(item.privacyTopicHints) ? item.privacyTopicHints : [],
    reviewActions: Array.isArray(item.reviewActions) ? item.reviewActions : [],
    reviewMatched: Boolean(item.reviewMatched),
    reviewReady: Boolean(item.reviewReady),
    closureReady: Boolean(item.closureReady),
    reviewBlocked: Boolean(item.reviewBlocked),
    reviewPlaceholder: Boolean(item.reviewPlaceholder),
    reviewPlaceholderFields: Array.isArray(item.reviewPlaceholderFields) ? item.reviewPlaceholderFields : [],
    reviewer: item.reviewer || "",
    reviewStatus: item.reviewStatus || "",
    reviewResult: item.reviewResult || "",
    evidenceRefs: Array.isArray(item.evidenceRefs) ? item.evidenceRefs : [],
    permissionConclusion: item.permissionConclusion || "",
    privacyConclusion: item.privacyConclusion || "",
    thirdPartySdkConclusion: item.thirdPartySdkConclusion || "",
    storeMaterialConclusion: item.storeMaterialConclusion || "",
    notes: item.notes || "",
    reason: item.reason || "",
    action: item.action || ""
  }));
}

function renderFlutterMigrationTasksJsonl(report) {
  const rows = flutterMigrationTaskRows(report);
  return rows.length > 0 ? `${rows.map((row) => JSON.stringify(row)).join("\n")}\n` : "";
}

function renderFlutterMigrationTasksCsv(report) {
  const headers = [
    "recordType",
    "schemaVersion",
    "generatedAt",
    "tool",
    "version",
    "projectPath",
    "offline",
    "authRequired",
    "writeback",
    "rank",
    "taskId",
    "taskType",
    "title",
    "priority",
    "status",
    "ownerRole",
    "sourceKey",
    "dependencyName",
    "channelName",
    "viewType",
    "channelContractId",
    "channelContractState",
    "channelImplementationReady",
    "channelImplementationKinds",
    "channelRegistrationReady",
    "channelRegistrationState",
    "channelRegistrationSignals",
    "targetDeviceEvidenceReady",
    "targetDeviceReviewState",
    "targetDeviceEvidenceRefs",
    "apiSurfaceApplicable",
    "apiSurfaceReady",
    "apiSurfaceState",
    "apiSurfaceMissingMethods",
    "dartApiSurfaceRefs",
    "ohosApiSurfaceRefs",
    "apiSurfaceReviewState",
    "apiSurfaceCapabilityHints",
    "apiSurfacePrivacyTopicHints",
    "apiSurfaceReviewActions",
    "apiSurfaceReviewRequired",
    "apiSurfaceReviewMatched",
    "apiSurfaceReviewReady",
    "apiSurfaceReviewClosureReady",
    "apiSurfaceReviewBlocked",
    "apiSurfaceReviewPlaceholder",
    "apiSurfaceReviewPlaceholderFields",
    "apiSurfaceReviewReviewer",
    "apiSurfaceReviewStatus",
    "apiSurfaceReviewResult",
    "apiSurfaceReviewEvidenceRefs",
    "apiSurfaceReviewPermissionConclusion",
    "apiSurfaceReviewPrivacyConclusion",
    "apiSurfaceReviewThirdPartySdkConclusion",
    "apiSurfaceReviewStoreMaterialConclusion",
    "apiSurfaceReviewNotes",
    "apiSurfaceReviewReadinessId",
    "apiSurfaceReviewReadinessType",
    "apiSurfaceReviewReadinessAction",
    "ohosEvidenceCount",
    "ohosEvidenceRefs",
    "ownerMatched",
    "ownerAssignmentReady",
    "ownerPlaceholder",
    "ownerPlaceholderFields",
    "owner",
    "team",
    "taskOwnerStatus",
    "taskOwnerPriority",
    "taskOwnerNotes",
    "ownerReadinessId",
    "ownerReadinessType",
    "ownerReadinessAction",
    "ownerGateEnabled",
    "ownerGateOk",
    "ownerGateScope",
    "taskEvidenceMatched",
    "taskEvidenceReady",
    "taskClosureReady",
    "taskEvidenceBlocked",
    "taskEvidencePlaceholder",
    "taskEvidencePlaceholderFields",
    "taskEvidenceReviewer",
    "taskEvidenceStatus",
    "taskEvidenceResult",
    "taskEvidenceRefs",
    "taskEvidenceNotes",
    "evidenceReadinessId",
    "evidenceReadinessType",
    "evidenceReadinessAction",
    "evidenceGateEnabled",
    "evidenceGateOk",
    "evidenceGateScope",
    "evidenceFile",
    "evidenceLine",
    "evidenceExcerpt",
    "nextActions",
    "acceptanceCriteria",
    "testMatrix",
    "handoffNote"
  ];
  const rows = flutterMigrationTaskRows(report)
    .map((row) => headers.map((header) => csvCell(row[header])).join(","));
  return `${headers.join(",")}\n${rows.join("\n")}\n`;
}

function flutterMigrationTaskRows(report) {
  const readinessByTaskId = new Map((report.flutterTaskOwnerReadinessItems || [])
    .filter((item) => item.taskId)
    .map((item) => [item.taskId, item]));
  const evidenceReadinessByTaskId = new Map((report.flutterTaskEvidenceReadinessItems || [])
    .filter((item) => item.taskId)
    .map((item) => [item.taskId, item]));
  const apiSurfaceReviewReadinessByContractId = new Map((report.flutterApiSurfaceReviewReadinessItems || [])
    .filter((item) => item.contractId)
    .map((item) => [item.contractId, item]));
  return (report.flutterMigration?.migrationTasks || []).map((task, index) => {
    const evidence = task.evidence || {};
    const ohosEvidence = Array.isArray(task.ohosEvidence) ? task.ohosEvidence : [];
    const ownership = task.ownership || {};
    const evidenceClosure = task.evidenceClosure || {};
    const apiSurfaceReviewClosure = task.apiSurfaceReviewClosure || {};
    const readiness = readinessByTaskId.get(task.taskId) || null;
    const evidenceReadiness = evidenceReadinessByTaskId.get(task.taskId) || null;
    const apiSurfaceReviewReadiness = apiSurfaceReviewReadinessByContractId.get(task.channelContractId) || null;
    return {
      recordType: "flutter_migration_task",
      schemaVersion: "flutter-migration-task.v1",
      generatedAt: report.generatedAt,
      tool: report.tool,
      version: report.version,
      projectPath: report.projectPath,
      offline: true,
      authRequired: false,
      writeback: false,
      rank: index + 1,
      taskId: task.taskId || "",
      taskType: task.taskType || "",
      title: task.title || "",
      priority: task.priority || "",
      status: task.status || "",
      ownerRole: task.ownerRole || "",
      sourceKey: task.sourceKey || "",
      dependencyName: task.dependencyName || "",
      channelName: task.channelName || "",
      viewType: task.viewType || "",
      channelContractId: task.channelContractId || "",
      channelContractState: task.channelContractState || "",
      channelImplementationReady: Boolean(task.channelImplementationReady),
      channelImplementationKinds: Array.isArray(task.channelImplementationKinds) ? task.channelImplementationKinds : [],
      channelRegistrationReady: Boolean(task.channelRegistrationReady),
      channelRegistrationState: task.channelRegistrationState || "",
      channelRegistrationSignals: Array.isArray(task.channelRegistrationSignals) ? task.channelRegistrationSignals : [],
      targetDeviceEvidenceReady: Boolean(task.targetDeviceEvidenceReady),
      targetDeviceReviewState: task.targetDeviceReviewState || "",
      targetDeviceEvidenceRefs: Array.isArray(task.targetDeviceEvidenceRefs) ? task.targetDeviceEvidenceRefs : [],
      apiSurfaceApplicable: Boolean(task.apiSurfaceApplicable),
      apiSurfaceReady: Boolean(task.apiSurfaceReady),
      apiSurfaceState: task.apiSurfaceState || "",
      dartApiSurface: Array.isArray(task.dartApiSurface) ? task.dartApiSurface : [],
      ohosApiSurface: Array.isArray(task.ohosApiSurface) ? task.ohosApiSurface : [],
      apiSurfaceMissingMethods: Array.isArray(task.apiSurfaceMissingMethods) ? task.apiSurfaceMissingMethods : [],
      dartApiSurfaceRefs: Array.isArray(task.dartApiSurfaceRefs) ? task.dartApiSurfaceRefs : [],
      ohosApiSurfaceRefs: Array.isArray(task.ohosApiSurfaceRefs) ? task.ohosApiSurfaceRefs : [],
      apiSurfaceReviewState: task.apiSurfaceReviewState || "",
      apiSurfaceCapabilityHints: Array.isArray(task.apiSurfaceCapabilityHints) ? task.apiSurfaceCapabilityHints : [],
      apiSurfacePrivacyTopicHints: Array.isArray(task.apiSurfacePrivacyTopicHints) ? task.apiSurfacePrivacyTopicHints : [],
      apiSurfaceReviewActions: Array.isArray(task.apiSurfaceReviewActions) ? task.apiSurfaceReviewActions : [],
      apiSurfaceReviewRequired: Boolean(task.apiSurfaceReviewRequired),
      apiSurfaceReviewMatched: Boolean(apiSurfaceReviewClosure.matched),
      apiSurfaceReviewReady: Boolean(apiSurfaceReviewClosure.reviewReady),
      apiSurfaceReviewClosureReady: Boolean(apiSurfaceReviewClosure.closureReady),
      apiSurfaceReviewBlocked: Boolean(apiSurfaceReviewClosure.blocked),
      apiSurfaceReviewPlaceholder: Boolean(apiSurfaceReviewClosure.placeholder),
      apiSurfaceReviewPlaceholderFields: Array.isArray(apiSurfaceReviewClosure.placeholderFields) ? apiSurfaceReviewClosure.placeholderFields : [],
      apiSurfaceReviewReviewer: apiSurfaceReviewClosure.reviewer || "",
      apiSurfaceReviewStatus: apiSurfaceReviewClosure.status || "",
      apiSurfaceReviewResult: apiSurfaceReviewClosure.result || "",
      apiSurfaceReviewEvidenceRefs: Array.isArray(apiSurfaceReviewClosure.evidenceRefs) ? apiSurfaceReviewClosure.evidenceRefs : [],
      apiSurfaceReviewPermissionConclusion: apiSurfaceReviewClosure.permissionConclusion || "",
      apiSurfaceReviewPrivacyConclusion: apiSurfaceReviewClosure.privacyConclusion || "",
      apiSurfaceReviewThirdPartySdkConclusion: apiSurfaceReviewClosure.thirdPartySdkConclusion || "",
      apiSurfaceReviewStoreMaterialConclusion: apiSurfaceReviewClosure.storeMaterialConclusion || "",
      apiSurfaceReviewNotes: apiSurfaceReviewClosure.notes || "",
      apiSurfaceReviewReadinessId: apiSurfaceReviewReadiness?.handoffId || "",
      apiSurfaceReviewReadinessType: apiSurfaceReviewReadiness?.type || "",
      apiSurfaceReviewReadinessAction: apiSurfaceReviewReadiness?.action || "",
      ohosEvidence,
      ohosEvidenceCount: ohosEvidence.length,
      ohosEvidenceRefs: ohosEvidence.map(evidenceRef),
      ownerMatched: Boolean(ownership.matched),
      ownerAssignmentReady: Boolean(ownership.assignmentReady),
      ownerPlaceholder: Boolean(ownership.placeholder),
      ownerPlaceholderFields: Array.isArray(ownership.placeholderFields) ? ownership.placeholderFields : [],
      owner: ownership.owner || "",
      team: ownership.team || "",
      taskOwnerStatus: ownership.status || "",
      taskOwnerPriority: ownership.priority || "",
      taskOwnerNotes: ownership.notes || "",
      ownerReadinessId: readiness?.handoffId || "",
      ownerReadinessType: readiness?.type || "",
      ownerReadinessAction: readiness?.action || "",
      ownerGateEnabled: Boolean(report.flutterTaskOwnerGate?.enabled),
      ownerGateOk: Boolean(report.flutterTaskOwnerGate?.ok),
      ownerGateScope: report.flutterTaskOwnerGate?.scope || "flutter_task_owner_readiness",
      taskEvidenceMatched: Boolean(evidenceClosure.matched),
      taskEvidenceReady: Boolean(evidenceClosure.evidenceReady),
      taskClosureReady: Boolean(evidenceClosure.closureReady),
      taskEvidenceBlocked: Boolean(evidenceClosure.blocked),
      taskEvidencePlaceholder: Boolean(evidenceClosure.placeholder),
      taskEvidencePlaceholderFields: Array.isArray(evidenceClosure.placeholderFields) ? evidenceClosure.placeholderFields : [],
      taskEvidenceReviewer: evidenceClosure.reviewer || "",
      taskEvidenceStatus: evidenceClosure.status || "",
      taskEvidenceResult: evidenceClosure.result || "",
      taskEvidenceRefs: Array.isArray(evidenceClosure.evidenceRefs) ? evidenceClosure.evidenceRefs : [],
      taskEvidenceNotes: evidenceClosure.notes || "",
      evidenceReadinessId: evidenceReadiness?.handoffId || "",
      evidenceReadinessType: evidenceReadiness?.type || "",
      evidenceReadinessAction: evidenceReadiness?.action || "",
      evidenceGateEnabled: Boolean(report.flutterTaskEvidenceGate?.enabled),
      evidenceGateOk: Boolean(report.flutterTaskEvidenceGate?.ok),
      evidenceGateScope: report.flutterTaskEvidenceGate?.scope || "flutter_task_evidence_closure",
      evidenceFile: evidence.file || "",
      evidenceLine: evidence.line || 1,
      evidenceExcerpt: evidence.excerpt || "",
      nextActions: Array.isArray(task.nextActions) ? task.nextActions : [],
      acceptanceCriteria: Array.isArray(task.acceptanceCriteria) ? task.acceptanceCriteria : [],
      testMatrix: Array.isArray(task.testMatrix) ? task.testMatrix : [],
      handoffNote: task.handoffNote || ""
    };
  });
}

function renderFlutterTaskOwnerReadinessJsonl(report) {
  const rows = flutterTaskOwnerReadinessRows(report);
  return rows.length > 0 ? `${rows.map((row) => JSON.stringify(row)).join("\n")}\n` : "";
}

function renderFlutterTaskOwnerReadinessCsv(report) {
  const headers = [
    "recordType",
    "schemaVersion",
    "generatedAt",
    "tool",
    "version",
    "projectPath",
    "taskOwnersPath",
    "offline",
    "authRequired",
    "writeback",
    "ownerGateEnabled",
    "ownerGateOk",
    "ownerGateScope",
    "rank",
    "handoffId",
    "type",
    "taskId",
    "taskType",
    "title",
    "priority",
    "status",
    "ownerRole",
    "sourceKey",
    "dependencyName",
    "channelName",
    "viewType",
    "sourceEvidenceRef",
    "suggestedPriority",
    "ownerMatched",
    "ownerAssignmentReady",
    "ownerPlaceholder",
    "ownerPlaceholderFields",
    "owner",
    "team",
    "taskOwnerStatus",
    "taskOwnerPriority",
    "notes",
    "reason",
    "action"
  ];
  const rows = flutterTaskOwnerReadinessRows(report)
    .map((row) => headers.map((header) => csvCell(row[header])).join(","));
  return `${headers.join(",")}\n${rows.join("\n")}\n`;
}

function flutterTaskOwnerReadinessRows(report) {
  const gate = report.flutterTaskOwnerGate || {};
  return (report.flutterTaskOwnerReadinessItems || []).map((item, index) => ({
    recordType: "flutter_task_owner_readiness_item",
    schemaVersion: "flutter-task-owner-readiness.v1",
    generatedAt: report.generatedAt,
    tool: report.tool,
    version: report.version,
    projectPath: report.projectPath,
    taskOwnersPath: report.flutterTaskOwnersPath || null,
    offline: true,
    authRequired: false,
    writeback: false,
    ownerGateEnabled: Boolean(gate.enabled),
    ownerGateOk: Boolean(gate.ok),
    ownerGateScope: gate.scope || "flutter_task_owner_readiness",
    rank: index + 1,
    handoffId: item.handoffId || "",
    type: item.type || "",
    taskId: item.taskId || "",
    taskType: item.taskType || "",
    title: item.title || "",
    priority: item.priority || "",
    status: item.status || "",
    ownerRole: item.ownerRole || "",
    sourceKey: item.sourceKey || "",
    dependencyName: item.dependencyName || "",
    channelName: item.channelName || "",
    viewType: item.viewType || "",
    sourceEvidenceRef: item.evidenceRef || "",
    suggestedPriority: item.suggestedPriority || "",
    ownerMatched: Boolean(item.ownerMatched),
    ownerAssignmentReady: Boolean(item.ownerAssignmentReady),
    ownerPlaceholder: Boolean(item.ownerPlaceholder),
    ownerPlaceholderFields: Array.isArray(item.ownerPlaceholderFields) ? item.ownerPlaceholderFields : [],
    owner: item.owner || "",
    team: item.team || "",
    taskOwnerStatus: item.taskOwnerStatus || "",
    taskOwnerPriority: item.taskOwnerPriority || "",
    notes: item.notes || "",
    reason: item.reason || "",
    action: item.action || ""
  }));
}

function renderFlutterTaskEvidenceReadinessJsonl(report) {
  const rows = flutterTaskEvidenceReadinessRows(report);
  return rows.length > 0 ? `${rows.map((row) => JSON.stringify(row)).join("\n")}\n` : "";
}

function renderFlutterTaskEvidenceReadinessCsv(report) {
  const headers = [
    "recordType",
    "schemaVersion",
    "generatedAt",
    "tool",
    "version",
    "projectPath",
    "taskEvidencePath",
    "offline",
    "authRequired",
    "writeback",
    "evidenceGateEnabled",
    "evidenceGateOk",
    "evidenceGateScope",
    "rank",
    "handoffId",
    "type",
    "taskId",
    "taskType",
    "title",
    "priority",
    "status",
    "ownerRole",
    "sourceKey",
    "dependencyName",
    "channelName",
    "viewType",
    "sourceEvidenceRef",
    "suggestedPriority",
    "evidenceMatched",
    "evidenceReady",
    "closureReady",
    "evidenceBlocked",
    "evidencePlaceholder",
    "evidencePlaceholderFields",
    "reviewer",
    "taskEvidenceStatus",
    "taskEvidenceResult",
    "evidenceRefs",
    "notes",
    "reason",
    "action"
  ];
  const rows = flutterTaskEvidenceReadinessRows(report)
    .map((row) => headers.map((header) => csvCell(row[header])).join(","));
  return `${headers.join(",")}\n${rows.join("\n")}\n`;
}

function flutterTaskEvidenceReadinessRows(report) {
  const gate = report.flutterTaskEvidenceGate || {};
  return (report.flutterTaskEvidenceReadinessItems || []).map((item, index) => ({
    recordType: "flutter_task_evidence_readiness_item",
    schemaVersion: "flutter-task-evidence-readiness.v1",
    generatedAt: report.generatedAt,
    tool: report.tool,
    version: report.version,
    projectPath: report.projectPath,
    taskEvidencePath: report.flutterTaskEvidencePath || null,
    offline: true,
    authRequired: false,
    writeback: false,
    evidenceGateEnabled: Boolean(gate.enabled),
    evidenceGateOk: Boolean(gate.ok),
    evidenceGateScope: gate.scope || "flutter_task_evidence_closure",
    rank: index + 1,
    handoffId: item.handoffId || "",
    type: item.type || "",
    taskId: item.taskId || "",
    taskType: item.taskType || "",
    title: item.title || "",
    priority: item.priority || "",
    status: item.status || "",
    ownerRole: item.ownerRole || "",
    sourceKey: item.sourceKey || "",
    dependencyName: item.dependencyName || "",
    channelName: item.channelName || "",
    viewType: item.viewType || "",
    sourceEvidenceRef: item.sourceEvidenceRef || "",
    suggestedPriority: item.suggestedPriority || "",
    evidenceMatched: Boolean(item.evidenceMatched),
    evidenceReady: Boolean(item.evidenceReady),
    closureReady: Boolean(item.closureReady),
    evidenceBlocked: Boolean(item.evidenceBlocked),
    evidencePlaceholder: Boolean(item.evidencePlaceholder),
    evidencePlaceholderFields: Array.isArray(item.evidencePlaceholderFields) ? item.evidencePlaceholderFields : [],
    reviewer: item.reviewer || "",
    taskEvidenceStatus: item.taskEvidenceStatus || "",
    taskEvidenceResult: item.taskEvidenceResult || "",
    evidenceRefs: Array.isArray(item.evidenceRefs) ? item.evidenceRefs : [],
    notes: item.notes || "",
    reason: item.reason || "",
    action: item.action || ""
  }));
}

function renderFlutterTaskReadinessJsonl(report) {
  const rows = flutterTaskReadinessRows(report);
  return rows.length > 0 ? `${rows.map((row) => JSON.stringify(row)).join("\n")}\n` : "";
}

function renderFlutterTaskReadinessCsv(report) {
  const headers = [
    "recordType",
    "schemaVersion",
    "generatedAt",
    "tool",
    "version",
    "projectPath",
    "taskOwnersPath",
    "taskEvidencePath",
    "offline",
    "authRequired",
    "writeback",
    "rank",
    "taskId",
    "taskType",
    "title",
    "priority",
    "status",
    "ownerRole",
    "sourceKey",
    "dependencyName",
    "channelName",
    "viewType",
    "ohosEvidenceCount",
    "ohosEvidenceRefs",
    "sourceEvidenceRef",
    "taskOwner",
    "taskTeam",
    "taskOwnerStatus",
    "taskAssignmentReady",
    "taskOwnerPlaceholder",
    "ownerReadinessId",
    "ownerReadinessType",
    "ownerReadinessAction",
    "taskEvidenceReviewer",
    "taskEvidenceStatus",
    "taskEvidenceResult",
    "taskClosureReady",
    "taskEvidenceBlocked",
    "taskEvidencePlaceholder",
    "taskEvidenceRefs",
    "evidenceReadinessId",
    "evidenceReadinessType",
    "evidenceReadinessAction",
    "readinessState",
    "readyForMigrationReview",
    "blockingReasons",
    "nextOwnerAction",
    "nextEvidenceAction",
    "nextAction",
    "testMatrix"
  ];
  const rows = flutterTaskReadinessRows(report)
    .map((row) => headers.map((header) => csvCell(row[header])).join(","));
  return `${headers.join(",")}\n${rows.join("\n")}\n`;
}

function flutterTaskReadinessRows(report) {
  return flutterMigrationTaskRows(report).map((row, index) => {
    const taskAssignmentReady = row.ownerAssignmentReady === true;
    const taskClosureReady = row.taskClosureReady === true;
    const ownerBlocked = row.taskOwnerStatus === "blocked";
    const evidenceBlocked = row.taskEvidenceBlocked === true;
    const readyForMigrationReview = taskAssignmentReady && taskClosureReady && !ownerBlocked && !evidenceBlocked;
    const blockingReasons = flutterTaskReadinessBlockingReasons({
      taskAssignmentReady,
      taskClosureReady,
      ownerBlocked,
      evidenceBlocked,
      ownerReadinessType: row.ownerReadinessType,
      evidenceReadinessType: row.evidenceReadinessType
    });
    const nextOwnerAction = flutterTaskReadinessOwnerAction(row, taskAssignmentReady, ownerBlocked);
    const nextEvidenceAction = flutterTaskReadinessEvidenceAction(row, taskClosureReady, evidenceBlocked);
    return {
      recordType: "flutter_task_readiness",
      schemaVersion: "flutter-task-readiness.v1",
      generatedAt: report.generatedAt,
      tool: report.tool,
      version: report.version,
      projectPath: report.projectPath,
      taskOwnersPath: report.flutterTaskOwnersPath || null,
      taskEvidencePath: report.flutterTaskEvidencePath || null,
      offline: true,
      authRequired: false,
      writeback: false,
      rank: index + 1,
      taskId: row.taskId,
      taskType: row.taskType,
      title: row.title,
      priority: row.priority,
      status: row.status,
      ownerRole: row.ownerRole,
      sourceKey: row.sourceKey,
      dependencyName: row.dependencyName,
      channelName: row.channelName,
      viewType: row.viewType,
      ohosEvidenceCount: row.ohosEvidenceCount,
      ohosEvidenceRefs: row.ohosEvidenceRefs,
      sourceEvidenceRef: evidenceRef({ file: row.evidenceFile, line: row.evidenceLine }),
      taskOwner: row.owner,
      taskTeam: row.team,
      taskOwnerStatus: row.taskOwnerStatus,
      taskAssignmentReady,
      taskOwnerPlaceholder: row.ownerPlaceholder === true,
      ownerReadinessId: row.ownerReadinessId,
      ownerReadinessType: row.ownerReadinessType,
      ownerReadinessAction: row.ownerReadinessAction,
      taskEvidenceReviewer: row.taskEvidenceReviewer,
      taskEvidenceStatus: row.taskEvidenceStatus,
      taskEvidenceResult: row.taskEvidenceResult,
      taskClosureReady,
      taskEvidenceBlocked: evidenceBlocked,
      taskEvidencePlaceholder: row.taskEvidencePlaceholder === true,
      taskEvidenceRefs: row.taskEvidenceRefs,
      evidenceReadinessId: row.evidenceReadinessId,
      evidenceReadinessType: row.evidenceReadinessType,
      evidenceReadinessAction: row.evidenceReadinessAction,
      readinessState: flutterTaskReadinessState({
        taskAssignmentReady,
        taskClosureReady,
        ownerBlocked,
        evidenceBlocked,
        readyForMigrationReview
      }),
      readyForMigrationReview,
      blockingReasons,
      nextOwnerAction,
      nextEvidenceAction,
      nextAction: readyForMigrationReview
        ? "任务负责人和本地迁移证据均已就绪，可进入人工 Flutter 迁移复核；CLI 不运行 Flutter/Gradle/DevEco、不签名、不提交应用。"
        : [nextOwnerAction, nextEvidenceAction].filter(Boolean).join(" "),
      testMatrix: row.testMatrix
    };
  });
}

function renderReactNativeMigrationTasksJsonl(report) {
  const rows = reactNativeMigrationTaskRows(report);
  return rows.length > 0 ? `${rows.map((row) => JSON.stringify(row)).join("\n")}\n` : "";
}

function renderReactNativeMigrationTasksCsv(report) {
  const headers = [
    "recordType",
    "schemaVersion",
    "generatedAt",
    "tool",
    "version",
    "projectPath",
    "offline",
    "authRequired",
    "writeback",
    "rank",
    "taskId",
    "taskType",
    "title",
    "priority",
    "status",
    "ownerRole",
    "sourceKey",
    "mappingStatus",
    "reviewRequired",
    "moduleName",
    "methodName",
    "eventName",
    "componentName",
    "targetPlatforms",
    "evidenceFile",
    "evidenceLine",
    "evidenceExcerpt",
    "nativeEvidenceCount",
    "nativeEvidenceRefs",
    "ownerMatched",
    "ownerAssignmentReady",
    "ownerPlaceholder",
    "ownerPlaceholderFields",
    "owner",
    "team",
    "taskOwnerStatus",
    "taskOwnerPriority",
    "taskOwnerNotes",
    "ownerReadinessId",
    "ownerReadinessType",
    "ownerReadinessAction",
    "ownerGateEnabled",
    "ownerGateOk",
    "ownerGateScope",
    "taskEvidenceMatched",
    "taskEvidenceReady",
    "taskClosureReady",
    "taskEvidenceBlocked",
    "taskEvidencePlaceholder",
    "taskEvidencePlaceholderFields",
    "taskEvidenceReviewer",
    "taskEvidenceStatus",
    "taskEvidenceResult",
    "taskEvidenceRefs",
    "taskEvidenceNotes",
    "evidenceReadinessId",
    "evidenceReadinessType",
    "evidenceReadinessAction",
    "evidenceGateEnabled",
    "evidenceGateOk",
    "evidenceGateScope",
    "nextActions",
    "acceptanceCriteria",
    "testMatrix",
    "handoffNote"
  ];
  const rows = reactNativeMigrationTaskRows(report)
    .map((row) => headers.map((header) => csvCell(row[header])).join(","));
  return `${headers.join(",")}\n${rows.join("\n")}\n`;
}

function reactNativeMigrationTaskRows(report) {
  const readinessByTaskId = new Map((report.reactNativeTaskOwnerReadinessItems || [])
    .filter((item) => item.taskId)
    .map((item) => [item.taskId, item]));
  const evidenceReadinessByTaskId = new Map((report.reactNativeTaskEvidenceReadinessItems || [])
    .filter((item) => item.taskId)
    .map((item) => [item.taskId, item]));
  return (report.reactNativeModules?.migrationTasks || []).map((task, index) => {
    const evidence = task.evidence || {};
    const nativeEvidence = Array.isArray(task.nativeEvidence) ? task.nativeEvidence : [];
    const ownership = task.ownership || {};
    const evidenceClosure = task.evidenceClosure || {};
    const readiness = readinessByTaskId.get(task.taskId) || null;
    const evidenceReadiness = evidenceReadinessByTaskId.get(task.taskId) || null;
    return {
      recordType: "react_native_migration_task",
      schemaVersion: "react-native-migration-task.v1",
      generatedAt: report.generatedAt,
      tool: report.tool,
      version: report.version,
      projectPath: report.projectPath,
      offline: true,
      authRequired: false,
      writeback: false,
      rank: index + 1,
      taskId: task.taskId,
      taskType: task.taskType,
      title: task.title,
      priority: task.priority,
      status: task.status,
      ownerRole: task.ownerRole,
      sourceKey: task.sourceKey,
      mappingStatus: task.mappingStatus,
      reviewRequired: task.reviewRequired === true,
      moduleName: task.moduleName || "",
      methodName: task.methodName || "",
      eventName: task.eventName || "",
      componentName: task.componentName || "",
      targetPlatforms: Array.isArray(task.targetPlatforms) ? task.targetPlatforms : [],
      evidenceFile: evidence.file || "",
      evidenceLine: evidence.line || 1,
      evidenceExcerpt: evidence.excerpt || "",
      nativeEvidence,
      nativeEvidenceCount: nativeEvidence.length,
      nativeEvidenceRefs: nativeEvidence.map(evidenceRef),
      ownerMatched: Boolean(ownership.matched),
      ownerAssignmentReady: Boolean(ownership.assignmentReady),
      ownerPlaceholder: Boolean(ownership.placeholder),
      ownerPlaceholderFields: Array.isArray(ownership.placeholderFields) ? ownership.placeholderFields : [],
      owner: ownership.owner || "",
      team: ownership.team || "",
      taskOwnerStatus: ownership.status || "",
      taskOwnerPriority: ownership.priority || "",
      taskOwnerNotes: ownership.notes || "",
      ownerReadinessId: readiness?.handoffId || "",
      ownerReadinessType: readiness?.type || "",
      ownerReadinessAction: readiness?.action || "",
      ownerGateEnabled: Boolean(report.reactNativeTaskOwnerGate?.enabled),
      ownerGateOk: Boolean(report.reactNativeTaskOwnerGate?.ok),
      ownerGateScope: report.reactNativeTaskOwnerGate?.scope || "react_native_task_owner_readiness",
      taskEvidenceMatched: Boolean(evidenceClosure.matched),
      taskEvidenceReady: Boolean(evidenceClosure.evidenceReady),
      taskClosureReady: Boolean(evidenceClosure.closureReady),
      taskEvidenceBlocked: Boolean(evidenceClosure.blocked),
      taskEvidencePlaceholder: Boolean(evidenceClosure.placeholder),
      taskEvidencePlaceholderFields: Array.isArray(evidenceClosure.placeholderFields) ? evidenceClosure.placeholderFields : [],
      taskEvidenceReviewer: evidenceClosure.reviewer || "",
      taskEvidenceStatus: evidenceClosure.status || "",
      taskEvidenceResult: evidenceClosure.result || "",
      taskEvidenceRefs: Array.isArray(evidenceClosure.evidenceRefs) ? evidenceClosure.evidenceRefs : [],
      taskEvidenceNotes: evidenceClosure.notes || "",
      evidenceReadinessId: evidenceReadiness?.handoffId || "",
      evidenceReadinessType: evidenceReadiness?.type || "",
      evidenceReadinessAction: evidenceReadiness?.action || "",
      evidenceGateEnabled: Boolean(report.reactNativeTaskEvidenceGate?.enabled),
      evidenceGateOk: Boolean(report.reactNativeTaskEvidenceGate?.ok),
      evidenceGateScope: report.reactNativeTaskEvidenceGate?.scope || "react_native_task_evidence_closure",
      nextActions: Array.isArray(task.nextActions) ? task.nextActions : [],
      acceptanceCriteria: Array.isArray(task.acceptanceCriteria) ? task.acceptanceCriteria : [],
      testMatrix: Array.isArray(task.testMatrix) ? task.testMatrix : [],
      handoffNote: task.handoffNote || ""
    };
  });
}

function renderReactNativeTaskOwnerReadinessJsonl(report) {
  const rows = reactNativeTaskOwnerReadinessRows(report);
  return rows.length > 0 ? `${rows.map((row) => JSON.stringify(row)).join("\n")}\n` : "";
}

function renderReactNativeTaskOwnerReadinessCsv(report) {
  const headers = [
    "recordType",
    "schemaVersion",
    "generatedAt",
    "tool",
    "version",
    "projectPath",
    "taskOwnersPath",
    "offline",
    "authRequired",
    "writeback",
    "ownerGateEnabled",
    "ownerGateOk",
    "ownerGateScope",
    "rank",
    "handoffId",
    "type",
    "taskId",
    "taskType",
    "title",
    "priority",
    "status",
    "ownerRole",
    "sourceKey",
    "mappingStatus",
    "moduleName",
    "methodName",
    "eventName",
    "componentName",
    "sourceEvidenceRef",
    "suggestedPriority",
    "ownerMatched",
    "ownerAssignmentReady",
    "ownerPlaceholder",
    "ownerPlaceholderFields",
    "owner",
    "team",
    "taskOwnerStatus",
    "taskOwnerPriority",
    "notes",
    "reason",
    "action"
  ];
  const rows = reactNativeTaskOwnerReadinessRows(report)
    .map((row) => headers.map((header) => csvCell(row[header])).join(","));
  return `${headers.join(",")}\n${rows.join("\n")}\n`;
}

function reactNativeTaskOwnerReadinessRows(report) {
  const gate = report.reactNativeTaskOwnerGate || {};
  return (report.reactNativeTaskOwnerReadinessItems || []).map((item, index) => ({
    recordType: "react_native_task_owner_readiness_item",
    schemaVersion: "react-native-task-owner-readiness.v1",
    generatedAt: report.generatedAt,
    tool: report.tool,
    version: report.version,
    projectPath: report.projectPath,
    taskOwnersPath: report.reactNativeTaskOwnersPath || null,
    offline: true,
    authRequired: false,
    writeback: false,
    ownerGateEnabled: Boolean(gate.enabled),
    ownerGateOk: Boolean(gate.ok),
    ownerGateScope: gate.scope || "react_native_task_owner_readiness",
    rank: index + 1,
    handoffId: item.handoffId || "",
    type: item.type || "",
    taskId: item.taskId || "",
    taskType: item.taskType || "",
    title: item.title || "",
    priority: item.priority || "",
    status: item.status || "",
    ownerRole: item.ownerRole || "",
    sourceKey: item.sourceKey || "",
    mappingStatus: item.mappingStatus || "",
    moduleName: item.moduleName || "",
    methodName: item.methodName || "",
    eventName: item.eventName || "",
    componentName: item.componentName || "",
    sourceEvidenceRef: item.evidenceRef || "",
    suggestedPriority: item.suggestedPriority || "",
    ownerMatched: Boolean(item.ownerMatched),
    ownerAssignmentReady: Boolean(item.ownerAssignmentReady),
    ownerPlaceholder: Boolean(item.ownerPlaceholder),
    ownerPlaceholderFields: Array.isArray(item.ownerPlaceholderFields) ? item.ownerPlaceholderFields : [],
    owner: item.owner || "",
    team: item.team || "",
    taskOwnerStatus: item.taskOwnerStatus || "",
    taskOwnerPriority: item.taskOwnerPriority || "",
    notes: item.notes || "",
    reason: item.reason || "",
    action: item.action || ""
  }));
}

function renderReactNativeTaskEvidenceReadinessJsonl(report) {
  const rows = reactNativeTaskEvidenceReadinessRows(report);
  return rows.length > 0 ? `${rows.map((row) => JSON.stringify(row)).join("\n")}\n` : "";
}

function renderReactNativeTaskEvidenceReadinessCsv(report) {
  const headers = [
    "recordType",
    "schemaVersion",
    "generatedAt",
    "tool",
    "version",
    "projectPath",
    "taskEvidencePath",
    "offline",
    "authRequired",
    "writeback",
    "evidenceGateEnabled",
    "evidenceGateOk",
    "evidenceGateScope",
    "rank",
    "handoffId",
    "type",
    "taskId",
    "taskType",
    "title",
    "priority",
    "status",
    "ownerRole",
    "sourceKey",
    "mappingStatus",
    "moduleName",
    "methodName",
    "eventName",
    "componentName",
    "sourceEvidenceRef",
    "suggestedPriority",
    "evidenceMatched",
    "evidenceReady",
    "closureReady",
    "evidenceBlocked",
    "evidencePlaceholder",
    "evidencePlaceholderFields",
    "reviewer",
    "taskEvidenceStatus",
    "taskEvidenceResult",
    "evidenceRefs",
    "notes",
    "reason",
    "action"
  ];
  const rows = reactNativeTaskEvidenceReadinessRows(report)
    .map((row) => headers.map((header) => csvCell(row[header])).join(","));
  return `${headers.join(",")}\n${rows.join("\n")}\n`;
}

function reactNativeTaskEvidenceReadinessRows(report) {
  const gate = report.reactNativeTaskEvidenceGate || {};
  return (report.reactNativeTaskEvidenceReadinessItems || []).map((item, index) => ({
    recordType: "react_native_task_evidence_readiness_item",
    schemaVersion: "react-native-task-evidence-readiness.v1",
    generatedAt: report.generatedAt,
    tool: report.tool,
    version: report.version,
    projectPath: report.projectPath,
    taskEvidencePath: report.reactNativeTaskEvidencePath || null,
    offline: true,
    authRequired: false,
    writeback: false,
    evidenceGateEnabled: Boolean(gate.enabled),
    evidenceGateOk: Boolean(gate.ok),
    evidenceGateScope: gate.scope || "react_native_task_evidence_closure",
    rank: index + 1,
    handoffId: item.handoffId || "",
    type: item.type || "",
    taskId: item.taskId || "",
    taskType: item.taskType || "",
    title: item.title || "",
    priority: item.priority || "",
    status: item.status || "",
    ownerRole: item.ownerRole || "",
    sourceKey: item.sourceKey || "",
    mappingStatus: item.mappingStatus || "",
    moduleName: item.moduleName || "",
    methodName: item.methodName || "",
    eventName: item.eventName || "",
    componentName: item.componentName || "",
    sourceEvidenceRef: item.sourceEvidenceRef || "",
    suggestedPriority: item.suggestedPriority || "",
    evidenceMatched: Boolean(item.evidenceMatched),
    evidenceReady: Boolean(item.evidenceReady),
    closureReady: Boolean(item.closureReady),
    evidenceBlocked: Boolean(item.evidenceBlocked),
    evidencePlaceholder: Boolean(item.evidencePlaceholder),
    evidencePlaceholderFields: Array.isArray(item.evidencePlaceholderFields) ? item.evidencePlaceholderFields : [],
    reviewer: item.reviewer || "",
    taskEvidenceStatus: item.taskEvidenceStatus || "",
    taskEvidenceResult: item.taskEvidenceResult || "",
    evidenceRefs: Array.isArray(item.evidenceRefs) ? item.evidenceRefs : [],
    notes: item.notes || "",
    reason: item.reason || "",
    action: item.action || ""
  }));
}

function renderReactNativeTaskReadinessJsonl(report) {
  const rows = reactNativeTaskReadinessRows(report);
  return rows.length > 0 ? `${rows.map((row) => JSON.stringify(row)).join("\n")}\n` : "";
}

function renderReactNativeTaskReadinessCsv(report) {
  const headers = [
    "recordType",
    "schemaVersion",
    "generatedAt",
    "tool",
    "version",
    "projectPath",
    "taskOwnersPath",
    "taskEvidencePath",
    "offline",
    "authRequired",
    "writeback",
    "rank",
    "taskId",
    "taskType",
    "title",
    "priority",
    "status",
    "ownerRole",
    "sourceKey",
    "mappingStatus",
    "moduleName",
    "methodName",
    "eventName",
    "componentName",
    "sourceEvidenceRef",
    "taskOwner",
    "taskTeam",
    "taskOwnerStatus",
    "taskAssignmentReady",
    "taskOwnerPlaceholder",
    "ownerReadinessId",
    "ownerReadinessType",
    "ownerReadinessAction",
    "taskEvidenceReviewer",
    "taskEvidenceStatus",
    "taskEvidenceResult",
    "taskClosureReady",
    "taskEvidenceBlocked",
    "taskEvidencePlaceholder",
    "taskEvidenceRefs",
    "evidenceReadinessId",
    "evidenceReadinessType",
    "evidenceReadinessAction",
    "readinessState",
    "readyForMigrationReview",
    "blockingReasons",
    "nextOwnerAction",
    "nextEvidenceAction",
    "nextAction",
    "targetPlatforms",
    "testMatrix"
  ];
  const rows = reactNativeTaskReadinessRows(report)
    .map((row) => headers.map((header) => csvCell(row[header])).join(","));
  return `${headers.join(",")}\n${rows.join("\n")}\n`;
}

function reactNativeTaskReadinessRows(report) {
  return reactNativeMigrationTaskRows(report).map((row, index) => {
    const taskAssignmentReady = row.ownerAssignmentReady === true;
    const taskClosureReady = row.taskClosureReady === true;
    const ownerBlocked = row.taskOwnerStatus === "blocked";
    const evidenceBlocked = row.taskEvidenceBlocked === true;
    const readyForMigrationReview = taskAssignmentReady && taskClosureReady && !ownerBlocked && !evidenceBlocked;
    const blockingReasons = reactNativeTaskReadinessBlockingReasons({
      taskAssignmentReady,
      taskClosureReady,
      ownerBlocked,
      evidenceBlocked,
      ownerReadinessType: row.ownerReadinessType,
      evidenceReadinessType: row.evidenceReadinessType
    });
    const nextOwnerAction = reactNativeTaskReadinessOwnerAction(row, taskAssignmentReady, ownerBlocked);
    const nextEvidenceAction = reactNativeTaskReadinessEvidenceAction(row, taskClosureReady, evidenceBlocked);
    return {
      recordType: "react_native_task_readiness",
      schemaVersion: "react-native-task-readiness.v1",
      generatedAt: report.generatedAt,
      tool: report.tool,
      version: report.version,
      projectPath: report.projectPath,
      taskOwnersPath: report.reactNativeTaskOwnersPath || null,
      taskEvidencePath: report.reactNativeTaskEvidencePath || null,
      offline: true,
      authRequired: false,
      writeback: false,
      rank: index + 1,
      taskId: row.taskId,
      taskType: row.taskType,
      title: row.title,
      priority: row.priority,
      status: row.status,
      ownerRole: row.ownerRole,
      sourceKey: row.sourceKey,
      mappingStatus: row.mappingStatus,
      moduleName: row.moduleName,
      methodName: row.methodName,
      eventName: row.eventName,
      componentName: row.componentName,
      sourceEvidenceRef: evidenceRef({ file: row.evidenceFile, line: row.evidenceLine }),
      taskOwner: row.owner,
      taskTeam: row.team,
      taskOwnerStatus: row.taskOwnerStatus,
      taskAssignmentReady,
      taskOwnerPlaceholder: row.ownerPlaceholder === true,
      ownerReadinessId: row.ownerReadinessId,
      ownerReadinessType: row.ownerReadinessType,
      ownerReadinessAction: row.ownerReadinessAction,
      taskEvidenceReviewer: row.taskEvidenceReviewer,
      taskEvidenceStatus: row.taskEvidenceStatus,
      taskEvidenceResult: row.taskEvidenceResult,
      taskClosureReady,
      taskEvidenceBlocked: evidenceBlocked,
      taskEvidencePlaceholder: row.taskEvidencePlaceholder === true,
      taskEvidenceRefs: row.taskEvidenceRefs,
      evidenceReadinessId: row.evidenceReadinessId,
      evidenceReadinessType: row.evidenceReadinessType,
      evidenceReadinessAction: row.evidenceReadinessAction,
      readinessState: reactNativeTaskReadinessState({
        taskAssignmentReady,
        taskClosureReady,
        ownerBlocked,
        evidenceBlocked,
        readyForMigrationReview
      }),
      readyForMigrationReview,
      blockingReasons,
      nextOwnerAction,
      nextEvidenceAction,
      nextAction: readyForMigrationReview
        ? "任务负责人和本地迁移证据均已就绪，可进入人工 RN 迁移复核；CLI 不运行 Metro/Gradle/Xcode/DevEco、不签名、不提交应用。"
        : [nextOwnerAction, nextEvidenceAction].filter(Boolean).join(" "),
      targetPlatforms: row.targetPlatforms,
      testMatrix: row.testMatrix
    };
  });
}

function reactNativeTaskReadinessState({
  taskAssignmentReady,
  taskClosureReady,
  ownerBlocked,
  evidenceBlocked,
  readyForMigrationReview
}) {
  if (readyForMigrationReview) return "ready_for_migration_review";
  if (ownerBlocked || evidenceBlocked) return "blocked";
  if (!taskAssignmentReady && !taskClosureReady) return "owner_and_evidence_gaps";
  if (!taskAssignmentReady) return "owner_gap";
  if (!taskClosureReady) return "evidence_gap";
  return "not_ready";
}

function flutterTaskReadinessState({
  taskAssignmentReady,
  taskClosureReady,
  ownerBlocked,
  evidenceBlocked,
  readyForMigrationReview
}) {
  if (readyForMigrationReview) return "ready_for_migration_review";
  if (ownerBlocked || evidenceBlocked) return "blocked";
  if (!taskAssignmentReady && !taskClosureReady) return "owner_and_evidence_gaps";
  if (!taskAssignmentReady) return "owner_gap";
  if (!taskClosureReady) return "evidence_gap";
  return "not_ready";
}

function flutterTaskReadinessBlockingReasons({
  taskAssignmentReady,
  taskClosureReady,
  ownerBlocked,
  evidenceBlocked,
  ownerReadinessType,
  evidenceReadinessType
}) {
  const reasons = [];
  if (!taskAssignmentReady) reasons.push(ownerReadinessType || "task_owner_not_ready");
  if (ownerBlocked) reasons.push("task_owner_blocked");
  if (!taskClosureReady) reasons.push(evidenceReadinessType || "task_evidence_not_ready");
  if (evidenceBlocked && evidenceReadinessType !== "blocked_task_evidence") reasons.push("task_evidence_blocked");
  return Array.from(new Set(reasons));
}

function flutterTaskReadinessOwnerAction(row, taskAssignmentReady, ownerBlocked) {
  if (row.ownerReadinessAction) return row.ownerReadinessAction;
  if (ownerBlocked) return "解除 Flutter 迁移负责人阻断，或把该任务转交给能继续推进的真实 owner/team。";
  if (!taskAssignmentReady) return "补齐该 Flutter 迁移任务的真实 owner/team，避免迁移交接只停留在模板占位。";
  return "";
}

function flutterTaskReadinessEvidenceAction(row, taskClosureReady, evidenceBlocked) {
  if (row.evidenceReadinessAction) return row.evidenceReadinessAction;
  if (evidenceBlocked) return "保留阻断证据并修复问题；迁移复核门禁通过前需要推进到 status=done 且 result=passed。";
  if (!taskClosureReady) return "补齐 Flutter 迁移本地证据并把通过项标记为 status=done、result=passed。";
  return "";
}

function reactNativeTaskReadinessBlockingReasons({
  taskAssignmentReady,
  taskClosureReady,
  ownerBlocked,
  evidenceBlocked,
  ownerReadinessType,
  evidenceReadinessType
}) {
  const reasons = [];
  if (!taskAssignmentReady) reasons.push(ownerReadinessType || "task_owner_not_ready");
  if (ownerBlocked) reasons.push("task_owner_blocked");
  if (!taskClosureReady) reasons.push(evidenceReadinessType || "task_evidence_not_ready");
  if (evidenceBlocked && evidenceReadinessType !== "blocked_task_evidence") reasons.push("task_evidence_blocked");
  return Array.from(new Set(reasons));
}

function reactNativeTaskReadinessOwnerAction(row, taskAssignmentReady, ownerBlocked) {
  if (row.ownerReadinessAction) return row.ownerReadinessAction;
  if (ownerBlocked) return "负责人状态为 blocked，需解除阻塞或改派后再进入 RN 迁移复核。";
  if (taskAssignmentReady) return "负责人已可认领。";
  return "提供 --react-native-task-owners 文件，并为该 taskId 填入真实 owner/team。";
}

function reactNativeTaskReadinessEvidenceAction(row, taskClosureReady, evidenceBlocked) {
  if (row.evidenceReadinessAction) return row.evidenceReadinessAction;
  if (evidenceBlocked) return "迁移证据处于 blocked，需解除阻塞或记录明确豁免理由。";
  if (taskClosureReady) return "本地迁移证据已关闭。";
  return "提供 --react-native-task-evidence 文件，并补齐 done/passed/reviewer/evidenceRefs。";
}

function renderDevEcoBuildLogTasksJsonl(report) {
  const rows = devecoBuildLogTaskRows(report);
  return rows.length > 0 ? `${rows.map((row) => JSON.stringify(row)).join("\n")}\n` : "";
}

function renderDevEcoBuildLogTasksCsv(report) {
  const headers = [
    "recordType",
    "schemaVersion",
    "generatedAt",
    "tool",
    "version",
    "projectPath",
    "offline",
    "authRequired",
    "writeback",
    "rank",
    "triageOrder",
    "isFirstFailure",
    "blockedByTaskId",
    "triageLane",
    "triageReason",
    "dedupeKey",
    "sourceIssueCount",
    "duplicateIssueCount",
    "relatedEvidenceCount",
    "relatedEvidenceRefs",
    "dedupeReason",
    "taskId",
    "taskType",
    "category",
    "categoryLabel",
    "sourceIssueType",
    "title",
    "priority",
    "status",
    "ownerRole",
    "ownerLane",
    "primaryOwnerRole",
    "supportingOwnerRoles",
    "ownerHandoffReason",
    "ownerNextAction",
    "taskOwnerMatched",
    "taskAssignmentReady",
    "taskOwnerPlaceholder",
    "taskOwnerPlaceholderFields",
    "taskOwner",
    "taskTeam",
    "taskOwnerStatus",
    "taskOwnerPriority",
    "taskOwnerNotes",
    "ownerReadinessId",
    "ownerReadinessType",
    "ownerReadinessAction",
    "ownerGateEnabled",
    "ownerGateOk",
    "ownerGateScope",
    "taskEvidenceMatched",
    "taskEvidenceReady",
    "taskClosureReady",
    "taskEvidenceBlocked",
    "taskEvidencePlaceholder",
    "taskEvidencePlaceholderFields",
    "taskEvidenceReviewer",
    "taskEvidenceStatus",
    "taskEvidenceResult",
    "taskEvidenceRefs",
    "taskEvidenceNotes",
    "evidenceReadinessId",
    "evidenceReadinessType",
    "evidenceReadinessAction",
    "evidenceGateEnabled",
    "evidenceGateOk",
    "evidenceGateScope",
    "evidenceFile",
    "evidenceLine",
    "evidenceExcerpt",
    "nextActions",
    "acceptanceCriteria",
    "testMatrix",
    "handoffNote",
    "localBoundary"
  ];
  const rows = devecoBuildLogTaskRows(report)
    .map((row) => headers.map((header) => csvCell(row[header])).join(","));
  return `${headers.join(",")}\n${rows.join("\n")}\n`;
}

function devecoBuildLogTaskRows(report) {
  const readinessByTaskId = new Map((report.devecoBuildLogTaskOwnerReadinessItems || [])
    .filter((item) => item.taskId)
    .map((item) => [item.taskId, item]));
  const evidenceReadinessByTaskId = new Map((report.devecoBuildLogTaskEvidenceReadinessItems || [])
    .filter((item) => item.taskId)
    .map((item) => [item.taskId, item]));
  return (report.devecoBuildLogTasks || []).map((task, index) => {
    const evidence = task.evidence || {};
    const ownership = task.ownership || {};
    const evidenceClosure = task.evidenceClosure || {};
    const readiness = readinessByTaskId.get(task.taskId) || null;
    const evidenceReadiness = evidenceReadinessByTaskId.get(task.taskId) || null;
    return {
      recordType: "deveco_build_log_task",
      schemaVersion: DEVECO_BUILD_LOG_TASK_SCHEMA_VERSION,
      generatedAt: report.generatedAt,
      tool: report.tool,
      version: report.version,
      projectPath: report.projectPath,
      offline: true,
      authRequired: false,
      writeback: false,
      rank: index + 1,
      triageOrder: task.triageOrder ?? index + 1,
      isFirstFailure: task.isFirstFailure === true,
      blockedByTaskId: task.blockedByTaskId || "",
      triageLane: task.triageLane || "",
      triageReason: task.triageReason || "",
      dedupeKey: task.dedupeKey || "",
      sourceIssueCount: task.sourceIssueCount || 1,
      duplicateIssueCount: task.duplicateIssueCount || 0,
      relatedEvidenceCount: Array.isArray(task.relatedEvidence) ? task.relatedEvidence.length : 0,
      relatedEvidenceRefs: Array.isArray(task.relatedEvidence) ? task.relatedEvidence.map(evidenceRef) : [],
      dedupeReason: task.dedupeReason || "",
      taskId: task.taskId,
      taskType: task.taskType,
      category: task.category,
      categoryLabel: task.categoryLabel,
      sourceIssueType: task.sourceIssueType,
      title: task.title,
      priority: task.priority,
      status: task.status,
      ownerRole: task.ownerRole,
      ownerLane: task.ownerLane || "",
      primaryOwnerRole: task.primaryOwnerRole || "",
      supportingOwnerRoles: Array.isArray(task.supportingOwnerRoles) ? task.supportingOwnerRoles : [],
      ownerHandoffReason: task.ownerHandoffReason || "",
      ownerNextAction: task.ownerNextAction || "",
      taskOwnerMatched: Boolean(ownership.matched),
      taskAssignmentReady: Boolean(ownership.assignmentReady),
      taskOwnerPlaceholder: Boolean(ownership.placeholder),
      taskOwnerPlaceholderFields: Array.isArray(ownership.placeholderFields) ? ownership.placeholderFields : [],
      taskOwner: ownership.owner || "",
      taskTeam: ownership.team || "",
      taskOwnerStatus: ownership.status || "",
      taskOwnerPriority: ownership.priority || "",
      taskOwnerNotes: ownership.notes || "",
      ownerReadinessId: readiness?.handoffId || "",
      ownerReadinessType: readiness?.type || "",
      ownerReadinessAction: readiness?.action || "",
      ownerGateEnabled: Boolean(report.devecoBuildLogTaskOwnerGate?.enabled),
      ownerGateOk: Boolean(report.devecoBuildLogTaskOwnerGate?.ok),
      ownerGateScope: report.devecoBuildLogTaskOwnerGate?.scope || "deveco_build_log_task_owner_readiness",
      taskEvidenceMatched: Boolean(evidenceClosure.matched),
      taskEvidenceReady: Boolean(evidenceClosure.evidenceReady),
      taskClosureReady: Boolean(evidenceClosure.closureReady),
      taskEvidenceBlocked: Boolean(evidenceClosure.blocked),
      taskEvidencePlaceholder: Boolean(evidenceClosure.placeholder),
      taskEvidencePlaceholderFields: Array.isArray(evidenceClosure.placeholderFields) ? evidenceClosure.placeholderFields : [],
      taskEvidenceReviewer: evidenceClosure.reviewer || "",
      taskEvidenceStatus: evidenceClosure.status || "",
      taskEvidenceResult: evidenceClosure.result || "",
      taskEvidenceRefs: Array.isArray(evidenceClosure.evidenceRefs) ? evidenceClosure.evidenceRefs : [],
      taskEvidenceNotes: evidenceClosure.notes || "",
      evidenceReadinessId: evidenceReadiness?.handoffId || "",
      evidenceReadinessType: evidenceReadiness?.type || "",
      evidenceReadinessAction: evidenceReadiness?.action || "",
      evidenceGateEnabled: Boolean(report.devecoBuildLogTaskEvidenceGate?.enabled),
      evidenceGateOk: Boolean(report.devecoBuildLogTaskEvidenceGate?.ok),
      evidenceGateScope: report.devecoBuildLogTaskEvidenceGate?.scope || "deveco_build_log_task_evidence_closure",
      evidenceFile: evidence.file || "",
      evidenceLine: evidence.line || 1,
      evidenceExcerpt: evidence.excerpt || "",
      nextActions: Array.isArray(task.nextActions) ? task.nextActions : [],
      acceptanceCriteria: Array.isArray(task.acceptanceCriteria) ? task.acceptanceCriteria : [],
      testMatrix: Array.isArray(task.testMatrix) ? task.testMatrix : [],
      handoffNote: task.handoffNote || "",
      localBoundary: Array.isArray(task.localBoundary) ? task.localBoundary : []
    };
  });
}

function renderDevEcoBuildLogOwnerWorkloadJsonl(report) {
  const rows = devecoBuildLogOwnerWorkloadRows(report);
  return rows.length > 0 ? `${rows.map((row) => JSON.stringify(row)).join("\n")}\n` : "";
}

function renderDevEcoBuildLogOwnerWorkloadCsv(report) {
  const headers = [
    "recordType",
    "schemaVersion",
    "generatedAt",
    "tool",
    "version",
    "projectPath",
    "offline",
    "authRequired",
    "writeback",
    "rank",
    "workloadId",
    "ownerLane",
    "primaryOwnerRole",
    "supportingOwnerRoles",
    "taskCount",
    "p0TaskCount",
    "p1TaskCount",
    "firstFailureTaskCount",
    "blockedTaskCount",
    "groupedTaskCount",
    "duplicateIssueCount",
    "sourceIssueTypes",
    "sourceIssueTypeCount",
    "taskIds",
    "nextAction",
    "workloadReason",
    "handoffNote",
    "localBoundary"
  ];
  const rows = devecoBuildLogOwnerWorkloadRows(report)
    .map((row) => headers.map((header) => csvCell(row[header])).join(","));
  return `${headers.join(",")}\n${rows.join("\n")}\n`;
}

function devecoBuildLogOwnerWorkloadRows(report) {
  return (report.devecoBuildLogOwnerWorkload || []).map((item, index) => ({
    recordType: "deveco_build_log_owner_workload",
    schemaVersion: DEVECO_BUILD_LOG_OWNER_WORKLOAD_SCHEMA_VERSION,
    generatedAt: report.generatedAt,
    tool: report.tool,
    version: report.version,
    projectPath: report.projectPath,
    offline: true,
    authRequired: false,
    writeback: false,
    rank: index + 1,
    workloadId: item.workloadId,
    ownerLane: item.ownerLane,
    primaryOwnerRole: item.primaryOwnerRole,
    supportingOwnerRoles: Array.isArray(item.supportingOwnerRoles) ? item.supportingOwnerRoles : [],
    taskCount: item.taskCount || 0,
    p0TaskCount: item.p0TaskCount || 0,
    p1TaskCount: item.p1TaskCount || 0,
    firstFailureTaskCount: item.firstFailureTaskCount || 0,
    blockedTaskCount: item.blockedTaskCount || 0,
    groupedTaskCount: item.groupedTaskCount || 0,
    duplicateIssueCount: item.duplicateIssueCount || 0,
    sourceIssueTypes: Array.isArray(item.sourceIssueTypes) ? item.sourceIssueTypes : [],
    sourceIssueTypeCount: item.sourceIssueTypeCount || 0,
    taskIds: Array.isArray(item.taskIds) ? item.taskIds : [],
    nextAction: item.nextAction || "",
    workloadReason: item.workloadReason || "",
    handoffNote: item.handoffNote || "",
    localBoundary: Array.isArray(item.localBoundary) ? item.localBoundary : []
  }));
}

function renderDevEcoBuildLogTaskOwnerReadinessJsonl(report) {
  const rows = devecoBuildLogTaskOwnerReadinessRows(report);
  return rows.length > 0 ? `${rows.map((row) => JSON.stringify(row)).join("\n")}\n` : "";
}

function renderDevEcoBuildLogTaskOwnerReadinessCsv(report) {
  const headers = [
    "recordType",
    "schemaVersion",
    "generatedAt",
    "tool",
    "version",
    "projectPath",
    "taskOwnersPath",
    "offline",
    "authRequired",
    "writeback",
    "ownerGateEnabled",
    "ownerGateOk",
    "ownerGateScope",
    "rank",
    "handoffId",
    "type",
    "taskId",
    "category",
    "categoryLabel",
    "sourceIssueType",
    "taskType",
    "title",
    "priority",
    "status",
    "ownerRole",
    "ownerLane",
    "primaryOwnerRole",
    "triageOrder",
    "sourceEvidenceRef",
    "suggestedPriority",
    "ownerMatched",
    "ownerAssignmentReady",
    "ownerPlaceholder",
    "ownerPlaceholderFields",
    "owner",
    "team",
    "taskOwnerStatus",
    "taskOwnerPriority",
    "notes",
    "reason",
    "action"
  ];
  const rows = devecoBuildLogTaskOwnerReadinessRows(report)
    .map((row) => headers.map((header) => csvCell(row[header])).join(","));
  return `${headers.join(",")}\n${rows.join("\n")}\n`;
}

function devecoBuildLogTaskOwnerReadinessRows(report) {
  const gate = report.devecoBuildLogTaskOwnerGate || {};
  return (report.devecoBuildLogTaskOwnerReadinessItems || []).map((item, index) => ({
    recordType: "deveco_build_log_task_owner_readiness_item",
    schemaVersion: "deveco-build-log-task-owner-readiness.v1",
    generatedAt: report.generatedAt,
    tool: report.tool,
    version: report.version,
    projectPath: report.projectPath,
    taskOwnersPath: report.devecoBuildLogTaskOwnersPath || null,
    offline: true,
    authRequired: false,
    writeback: false,
    ownerGateEnabled: Boolean(gate.enabled),
    ownerGateOk: Boolean(gate.ok),
    ownerGateScope: gate.scope || "deveco_build_log_task_owner_readiness",
    rank: index + 1,
    handoffId: item.handoffId || "",
    type: item.type || "",
    taskId: item.taskId || "",
    category: item.category || "",
    categoryLabel: item.categoryLabel || "",
    sourceIssueType: item.sourceIssueType || "",
    taskType: item.taskType || "",
    title: item.title || "",
    priority: item.priority || "",
    status: item.status || "",
    ownerRole: item.ownerRole || "",
    ownerLane: item.ownerLane || "",
    primaryOwnerRole: item.primaryOwnerRole || "",
    triageOrder: item.triageOrder || "",
    sourceEvidenceRef: item.evidenceRef || "",
    suggestedPriority: item.suggestedPriority || "",
    ownerMatched: Boolean(item.ownerMatched),
    ownerAssignmentReady: Boolean(item.ownerAssignmentReady),
    ownerPlaceholder: Boolean(item.ownerPlaceholder),
    ownerPlaceholderFields: Array.isArray(item.ownerPlaceholderFields) ? item.ownerPlaceholderFields : [],
    owner: item.owner || "",
    team: item.team || "",
    taskOwnerStatus: item.taskOwnerStatus || "",
    taskOwnerPriority: item.taskOwnerPriority || "",
    notes: item.notes || "",
    reason: item.reason || "",
    action: item.action || ""
  }));
}

function renderDevEcoBuildLogTaskEvidenceReadinessJsonl(report) {
  const rows = devecoBuildLogTaskEvidenceReadinessRows(report);
  return rows.length > 0 ? `${rows.map((row) => JSON.stringify(row)).join("\n")}\n` : "";
}

function renderDevEcoBuildLogTaskEvidenceReadinessCsv(report) {
  const headers = [
    "recordType",
    "schemaVersion",
    "generatedAt",
    "tool",
    "version",
    "projectPath",
    "taskEvidencePath",
    "offline",
    "authRequired",
    "writeback",
    "evidenceGateEnabled",
    "evidenceGateOk",
    "evidenceGateScope",
    "rank",
    "handoffId",
    "type",
    "taskId",
    "category",
    "categoryLabel",
    "sourceIssueType",
    "taskType",
    "title",
    "priority",
    "status",
    "ownerRole",
    "ownerLane",
    "primaryOwnerRole",
    "triageOrder",
    "sourceEvidenceRef",
    "suggestedPriority",
    "evidenceMatched",
    "evidenceReady",
    "closureReady",
    "evidenceBlocked",
    "evidencePlaceholder",
    "evidencePlaceholderFields",
    "reviewer",
    "taskEvidenceStatus",
    "taskEvidenceResult",
    "evidenceRefs",
    "notes",
    "reason",
    "action"
  ];
  const rows = devecoBuildLogTaskEvidenceReadinessRows(report)
    .map((row) => headers.map((header) => csvCell(row[header])).join(","));
  return `${headers.join(",")}\n${rows.join("\n")}\n`;
}

function devecoBuildLogTaskEvidenceReadinessRows(report) {
  const gate = report.devecoBuildLogTaskEvidenceGate || {};
  return (report.devecoBuildLogTaskEvidenceReadinessItems || []).map((item, index) => ({
    recordType: "deveco_build_log_task_evidence_readiness_item",
    schemaVersion: "deveco-build-log-task-evidence-readiness.v1",
    generatedAt: report.generatedAt,
    tool: report.tool,
    version: report.version,
    projectPath: report.projectPath,
    taskEvidencePath: report.devecoBuildLogTaskEvidencePath || null,
    offline: true,
    authRequired: false,
    writeback: false,
    evidenceGateEnabled: Boolean(gate.enabled),
    evidenceGateOk: Boolean(gate.ok),
    evidenceGateScope: gate.scope || "deveco_build_log_task_evidence_closure",
    rank: index + 1,
    handoffId: item.handoffId || "",
    type: item.type || "",
    taskId: item.taskId || "",
    category: item.category || "",
    categoryLabel: item.categoryLabel || "",
    sourceIssueType: item.sourceIssueType || "",
    taskType: item.taskType || "",
    title: item.title || "",
    priority: item.priority || "",
    status: item.status || "",
    ownerRole: item.ownerRole || "",
    ownerLane: item.ownerLane || "",
    primaryOwnerRole: item.primaryOwnerRole || "",
    triageOrder: item.triageOrder || "",
    sourceEvidenceRef: item.sourceEvidenceRef || "",
    suggestedPriority: item.suggestedPriority || "",
    evidenceMatched: Boolean(item.evidenceMatched),
    evidenceReady: Boolean(item.evidenceReady),
    closureReady: Boolean(item.closureReady),
    evidenceBlocked: Boolean(item.evidenceBlocked),
    evidencePlaceholder: Boolean(item.evidencePlaceholder),
    evidencePlaceholderFields: Array.isArray(item.evidencePlaceholderFields) ? item.evidencePlaceholderFields : [],
    reviewer: item.reviewer || "",
    taskEvidenceStatus: item.taskEvidenceStatus || "",
    taskEvidenceResult: item.taskEvidenceResult || "",
    evidenceRefs: Array.isArray(item.evidenceRefs) ? item.evidenceRefs : [],
    notes: item.notes || "",
    reason: item.reason || "",
    action: item.action || ""
  }));
}

function renderDevEcoBuildLogTaskReadinessJsonl(report) {
  const rows = devecoBuildLogTaskReadinessRows(report);
  return rows.length > 0 ? `${rows.map((row) => JSON.stringify(row)).join("\n")}\n` : "";
}

function renderDevEcoBuildLogTaskReadinessCsv(report) {
  const headers = [
    "recordType",
    "schemaVersion",
    "generatedAt",
    "tool",
    "version",
    "projectPath",
    "taskOwnersPath",
    "taskEvidencePath",
    "offline",
    "authRequired",
    "writeback",
    "rank",
    "triageOrder",
    "isFirstFailure",
    "blockedByTaskId",
    "triageDependencyReady",
    "triageDependencyGap",
    "triageDependencyReadinessState",
    "triageLane",
    "taskId",
    "category",
    "categoryLabel",
    "sourceIssueType",
    "taskType",
    "title",
    "priority",
    "status",
    "ownerRole",
    "ownerLane",
    "primaryOwnerRole",
    "sourceEvidenceRef",
    "taskOwner",
    "taskTeam",
    "taskOwnerStatus",
    "taskAssignmentReady",
    "taskOwnerPlaceholder",
    "ownerReadinessId",
    "ownerReadinessType",
    "ownerReadinessAction",
    "taskEvidenceReviewer",
    "taskEvidenceStatus",
    "taskEvidenceResult",
    "taskClosureReady",
    "taskEvidenceBlocked",
    "taskEvidencePlaceholder",
    "taskEvidenceRefs",
    "evidenceReadinessId",
    "evidenceReadinessType",
    "evidenceReadinessAction",
    "readinessState",
    "readyForRepairReview",
    "blockingReasons",
    "nextOwnerAction",
    "nextEvidenceAction",
    "nextAction",
    "acceptanceCriteria",
    "testMatrix",
    "localBoundary"
  ];
  const rows = devecoBuildLogTaskReadinessRows(report)
    .map((row) => headers.map((header) => csvCell(row[header])).join(","));
  return `${headers.join(",")}\n${rows.join("\n")}\n`;
}

function devecoBuildLogTaskReadinessRows(report) {
  const taskRows = devecoBuildLogTaskRows(report);
  const snapshots = buildDevEcoBuildLogTaskReadinessSnapshots(taskRows.map((row) => ({
    taskId: row.taskId,
    blockedByTaskId: row.blockedByTaskId,
    ownership: {
      assignmentReady: row.taskAssignmentReady === true,
      status: row.taskOwnerStatus
    },
    evidenceClosure: {
      closureReady: row.taskClosureReady === true,
      blocked: row.taskEvidenceBlocked === true
    }
  })));
  const snapshotByTaskId = new Map(snapshots.map((item) => [item.taskId, item]));
  return taskRows.map((row, index) => {
    const taskAssignmentReady = row.taskAssignmentReady === true;
    const taskClosureReady = row.taskClosureReady === true;
    const ownerBlocked = row.taskOwnerStatus === "blocked";
    const evidenceBlocked = row.taskEvidenceBlocked === true;
    const snapshot = snapshotByTaskId.get(row.taskId) || {};
    const triageDependencyReady = snapshot.triageDependencyReady !== false;
    const triageDependencyGap = snapshot.triageDependencyGap === true;
    const readyForRepairReview = snapshot.readyForRepairReview === true;
    const blockingReasons = devEcoBuildLogTaskReadinessBlockingReasons({
      taskAssignmentReady,
      taskClosureReady,
      ownerBlocked,
      evidenceBlocked,
      triageDependencyGap,
      blockedByTaskId: row.blockedByTaskId,
      ownerReadinessType: row.ownerReadinessType,
      evidenceReadinessType: row.evidenceReadinessType
    });
    const nextOwnerAction = devEcoBuildLogTaskReadinessOwnerAction(row, taskAssignmentReady, ownerBlocked);
    const nextEvidenceAction = devEcoBuildLogTaskReadinessEvidenceAction(row, taskClosureReady, evidenceBlocked);
    return {
      recordType: "deveco_build_log_task_readiness",
      schemaVersion: "deveco-build-log-task-readiness.v1",
      generatedAt: report.generatedAt,
      tool: report.tool,
      version: report.version,
      projectPath: report.projectPath,
      taskOwnersPath: report.devecoBuildLogTaskOwnersPath || null,
      taskEvidencePath: report.devecoBuildLogTaskEvidencePath || null,
      offline: true,
      authRequired: false,
      writeback: false,
      rank: index + 1,
      triageOrder: row.triageOrder,
      isFirstFailure: row.isFirstFailure,
      blockedByTaskId: row.blockedByTaskId,
      triageDependencyReady,
      triageDependencyGap,
      triageDependencyReadinessState: snapshot.triageDependencyReadinessState || null,
      triageLane: row.triageLane,
      taskId: row.taskId,
      category: row.category,
      categoryLabel: row.categoryLabel,
      sourceIssueType: row.sourceIssueType,
      taskType: row.taskType,
      title: row.title,
      priority: row.priority,
      status: row.status,
      ownerRole: row.ownerRole,
      ownerLane: row.ownerLane,
      primaryOwnerRole: row.primaryOwnerRole,
      sourceEvidenceRef: evidenceRef({ file: row.evidenceFile, line: row.evidenceLine }),
      taskOwner: row.taskOwner,
      taskTeam: row.taskTeam,
      taskOwnerStatus: row.taskOwnerStatus,
      taskAssignmentReady,
      taskOwnerPlaceholder: row.taskOwnerPlaceholder === true,
      ownerReadinessId: row.ownerReadinessId,
      ownerReadinessType: row.ownerReadinessType,
      ownerReadinessAction: row.ownerReadinessAction,
      taskEvidenceReviewer: row.taskEvidenceReviewer,
      taskEvidenceStatus: row.taskEvidenceStatus,
      taskEvidenceResult: row.taskEvidenceResult,
      taskClosureReady,
      taskEvidenceBlocked: evidenceBlocked,
      taskEvidencePlaceholder: row.taskEvidencePlaceholder === true,
      taskEvidenceRefs: row.taskEvidenceRefs,
      evidenceReadinessId: row.evidenceReadinessId,
      evidenceReadinessType: row.evidenceReadinessType,
      evidenceReadinessAction: row.evidenceReadinessAction,
      readinessState: devEcoBuildLogTaskReadinessState({
        taskAssignmentReady,
        taskClosureReady,
        ownerBlocked,
        evidenceBlocked,
        triageDependencyGap,
        readyForRepairReview
      }),
      readyForRepairReview,
      blockingReasons,
      nextOwnerAction,
      nextEvidenceAction,
      nextAction: readyForRepairReview
        ? "任务负责人和本地修复证据均已就绪，可进入人工修复复核；CLI 不运行 DevEco/Hvigor、不签名、不提交应用。"
        : [
          triageDependencyGap ? `先完成前置构建日志任务 ${row.blockedByTaskId} 的修复复核，再复核当前可能级联任务。` : null,
          nextOwnerAction,
          nextEvidenceAction
        ].filter(Boolean).join(" "),
      acceptanceCriteria: row.acceptanceCriteria,
      testMatrix: row.testMatrix,
      localBoundary: row.localBoundary
    };
  });
}

function devEcoBuildLogTaskReadinessState({
  taskAssignmentReady,
  taskClosureReady,
  ownerBlocked,
  evidenceBlocked,
  triageDependencyGap,
  readyForRepairReview
}) {
  if (readyForRepairReview) return "ready_for_repair_review";
  if (ownerBlocked || evidenceBlocked) return "blocked";
  if (triageDependencyGap) return "triage_dependency_gap";
  if (!taskAssignmentReady && !taskClosureReady) return "owner_and_evidence_gaps";
  if (!taskAssignmentReady) return "owner_gap";
  if (!taskClosureReady) return "evidence_gap";
  return "not_ready";
}

function devEcoBuildLogTaskReadinessBlockingReasons({
  taskAssignmentReady,
  taskClosureReady,
  ownerBlocked,
  evidenceBlocked,
  triageDependencyGap,
  blockedByTaskId,
  ownerReadinessType,
  evidenceReadinessType
}) {
  const reasons = [];
  if (!taskAssignmentReady) reasons.push(ownerReadinessType || "task_owner_not_ready");
  if (ownerBlocked) reasons.push("task_owner_blocked");
  if (!taskClosureReady) reasons.push(evidenceReadinessType || "task_evidence_not_ready");
  if (evidenceBlocked && evidenceReadinessType !== "blocked_task_evidence") reasons.push("task_evidence_blocked");
  if (triageDependencyGap) reasons.push(blockedByTaskId ? `blocked_by_unready_task:${blockedByTaskId}` : "blocked_by_unready_task");
  return Array.from(new Set(reasons));
}

function devEcoBuildLogTaskReadinessOwnerAction(row, taskAssignmentReady, ownerBlocked) {
  if (row.ownerReadinessAction) return row.ownerReadinessAction;
  if (ownerBlocked) return "负责人状态为 blocked，需解除阻塞或改派后再进入构建修复复核。";
  if (taskAssignmentReady) return "负责人已可认领。";
  return "提供 --build-log-task-owners 文件，并为该 taskId 填入真实 owner/team。";
}

function devEcoBuildLogTaskReadinessEvidenceAction(row, taskClosureReady, evidenceBlocked) {
  if (row.evidenceReadinessAction) return row.evidenceReadinessAction;
  if (evidenceBlocked) return "修复证据处于 blocked，需解除阻塞或记录明确豁免理由。";
  if (taskClosureReady) return "本地修复证据已关闭。";
  return "提供 --build-log-task-evidence 文件，并补齐 done/passed/reviewer/evidenceRefs。";
}

function renderAndroidValidationTasksJsonl(report) {
  const rows = androidValidationTaskRows(report);
  return rows.length > 0 ? `${rows.map((row) => JSON.stringify(row)).join("\n")}\n` : "";
}

function renderAndroidValidationTasksCsv(report) {
  const headers = [
    "recordType",
    "schemaVersion",
    "generatedAt",
    "tool",
    "version",
    "projectPath",
    "offline",
    "authRequired",
    "writeback",
    "rank",
    "taskId",
    "category",
    "categoryLabel",
    "taskType",
    "title",
    "priority",
    "status",
    "ownerRole",
    "taskOwnerMatched",
    "taskAssignmentReady",
    "taskOwnerPlaceholder",
    "taskOwnerPlaceholderFields",
    "taskOwner",
    "taskTeam",
    "taskOwnerStatus",
    "taskOwnerPriority",
    "taskOwnerNotes",
    "ownerReadinessId",
    "ownerReadinessType",
    "ownerReadinessAction",
    "ownerGateEnabled",
    "ownerGateOk",
    "ownerGateScope",
    "taskEvidenceMatched",
    "taskEvidenceReady",
    "taskClosureReady",
    "taskEvidenceBlocked",
    "taskEvidencePlaceholder",
    "taskEvidencePlaceholderFields",
    "taskEvidenceReviewer",
    "taskEvidenceStatus",
    "taskEvidenceResult",
    "taskEvidenceRefs",
    "taskEvidenceNotes",
    "evidenceReadinessId",
    "evidenceReadinessType",
    "evidenceReadinessAction",
    "evidenceGateEnabled",
    "evidenceGateOk",
    "evidenceGateScope",
    "targetName",
    "evidenceFile",
    "evidenceLine",
    "evidenceExcerpt",
    "requiredSignals",
    "presentSignals",
    "requiredPattern",
    "sourceItemCount",
    "sourceItemRefs",
    "triggeringEvidenceCount",
    "triggeringEvidenceRefs",
    "nextActions",
    "acceptanceCriteria",
    "testMatrix",
    "handoffNote"
  ];
  const rows = androidValidationTaskRows(report)
    .map((row) => headers.map((header) => csvCell(row[header])).join(","));
  return `${headers.join(",")}\n${rows.join("\n")}\n`;
}

function androidValidationTaskRows(report) {
  const readinessByTaskId = new Map((report.androidValidationTaskOwnerReadinessItems || [])
    .filter((item) => item.taskId)
    .map((item) => [item.taskId, item]));
  const evidenceReadinessByTaskId = new Map((report.androidValidationTaskEvidenceReadinessItems || [])
    .filter((item) => item.taskId)
    .map((item) => [item.taskId, item]));
  return (report.androidValidationTasks || []).map((task, index) => {
    const evidence = task.evidence || {};
    const triggeringEvidenceRefs = Array.isArray(task.triggeringEvidenceRefs) ? task.triggeringEvidenceRefs : [];
    const sourceItemRefs = Array.isArray(task.sourceItemRefs) ? task.sourceItemRefs : [];
    const ownership = task.ownership || {};
    const evidenceClosure = task.evidenceClosure || {};
    const readiness = readinessByTaskId.get(task.taskId) || null;
    const evidenceReadiness = evidenceReadinessByTaskId.get(task.taskId) || null;
    return {
      recordType: "android_validation_task",
      schemaVersion: "android-validation-task.v1",
      generatedAt: report.generatedAt,
      tool: report.tool,
      version: report.version,
      projectPath: report.projectPath,
      offline: true,
      authRequired: false,
      writeback: false,
      rank: index + 1,
      taskId: task.taskId,
      category: task.category,
      categoryLabel: task.categoryLabel,
      taskType: task.taskType,
      title: task.title,
      priority: task.priority,
      status: task.status,
      ownerRole: task.ownerRole,
      taskOwnerMatched: Boolean(ownership.matched),
      taskAssignmentReady: Boolean(ownership.assignmentReady),
      taskOwnerPlaceholder: Boolean(ownership.placeholder),
      taskOwnerPlaceholderFields: Array.isArray(ownership.placeholderFields) ? ownership.placeholderFields : [],
      taskOwner: ownership.owner || "",
      taskTeam: ownership.team || "",
      taskOwnerStatus: ownership.status || "",
      taskOwnerPriority: ownership.priority || "",
      taskOwnerNotes: ownership.notes || "",
      ownerReadinessId: readiness?.handoffId || "",
      ownerReadinessType: readiness?.type || "",
      ownerReadinessAction: readiness?.action || "",
      ownerGateEnabled: Boolean(report.androidValidationTaskOwnerGate?.enabled),
      ownerGateOk: Boolean(report.androidValidationTaskOwnerGate?.ok),
      ownerGateScope: report.androidValidationTaskOwnerGate?.scope || "android_validation_task_owner_readiness",
      taskEvidenceMatched: Boolean(evidenceClosure.matched),
      taskEvidenceReady: Boolean(evidenceClosure.evidenceReady),
      taskClosureReady: Boolean(evidenceClosure.closureReady),
      taskEvidenceBlocked: Boolean(evidenceClosure.blocked),
      taskEvidencePlaceholder: Boolean(evidenceClosure.placeholder),
      taskEvidencePlaceholderFields: Array.isArray(evidenceClosure.placeholderFields) ? evidenceClosure.placeholderFields : [],
      taskEvidenceReviewer: evidenceClosure.reviewer || "",
      taskEvidenceStatus: evidenceClosure.status || "",
      taskEvidenceResult: evidenceClosure.result || "",
      taskEvidenceRefs: Array.isArray(evidenceClosure.evidenceRefs) ? evidenceClosure.evidenceRefs : [],
      taskEvidenceNotes: evidenceClosure.notes || "",
      evidenceReadinessId: evidenceReadiness?.handoffId || "",
      evidenceReadinessType: evidenceReadiness?.type || "",
      evidenceReadinessAction: evidenceReadiness?.action || "",
      evidenceGateEnabled: Boolean(report.androidValidationTaskEvidenceGate?.enabled),
      evidenceGateOk: Boolean(report.androidValidationTaskEvidenceGate?.ok),
      evidenceGateScope: report.androidValidationTaskEvidenceGate?.scope || "android_validation_task_evidence_closure",
      targetName: task.targetName || "",
      evidenceFile: evidence.file || "",
      evidenceLine: evidence.line || 1,
      evidenceExcerpt: evidence.excerpt || "",
      requiredSignals: Array.isArray(task.requiredSignals) ? task.requiredSignals : [],
      presentSignals: Array.isArray(task.presentSignals) ? task.presentSignals : [],
      requiredPattern: task.requiredPattern || "",
      sourceItemCount: sourceItemRefs.length,
      sourceItemRefs,
      triggeringEvidenceCount: triggeringEvidenceRefs.length,
      triggeringEvidenceRefs,
      nextActions: Array.isArray(task.nextActions) ? task.nextActions : [],
      acceptanceCriteria: Array.isArray(task.acceptanceCriteria) ? task.acceptanceCriteria : [],
      testMatrix: Array.isArray(task.testMatrix) ? task.testMatrix : [],
      handoffNote: task.handoffNote || ""
    };
  });
}

function renderAndroidValidationTaskReadinessJsonl(report) {
  const rows = androidValidationTaskReadinessRows(report);
  return rows.length > 0 ? `${rows.map((row) => JSON.stringify(row)).join("\n")}\n` : "";
}

function renderAndroidValidationTaskReadinessCsv(report) {
  const headers = [
    "recordType",
    "schemaVersion",
    "generatedAt",
    "tool",
    "version",
    "projectPath",
    "taskOwnersPath",
    "taskEvidencePath",
    "offline",
    "authRequired",
    "writeback",
    "rank",
    "taskId",
    "category",
    "categoryLabel",
    "taskType",
    "title",
    "priority",
    "status",
    "ownerRole",
    "targetName",
    "sourceEvidenceRef",
    "taskOwner",
    "taskTeam",
    "taskOwnerStatus",
    "taskAssignmentReady",
    "taskOwnerPlaceholder",
    "ownerReadinessId",
    "ownerReadinessType",
    "ownerReadinessAction",
    "taskEvidenceReviewer",
    "taskEvidenceStatus",
    "taskEvidenceResult",
    "taskClosureReady",
    "taskEvidenceBlocked",
    "taskEvidencePlaceholder",
    "taskEvidenceRefs",
    "evidenceReadinessId",
    "evidenceReadinessType",
    "evidenceReadinessAction",
    "readinessState",
    "readyForReleaseReview",
    "blockingReasons",
    "nextOwnerAction",
    "nextEvidenceAction",
    "nextAction",
    "requiredSignals",
    "presentSignals",
    "testMatrix"
  ];
  const rows = androidValidationTaskReadinessRows(report)
    .map((row) => headers.map((header) => csvCell(row[header])).join(","));
  return `${headers.join(",")}\n${rows.join("\n")}\n`;
}

function androidValidationTaskReadinessRows(report) {
  return androidValidationTaskRows(report).map((row, index) => {
    const taskAssignmentReady = row.taskAssignmentReady === true;
    const taskClosureReady = row.taskClosureReady === true;
    const ownerBlocked = row.taskOwnerStatus === "blocked";
    const evidenceBlocked = row.taskEvidenceBlocked === true;
    const readyForReleaseReview = taskAssignmentReady && taskClosureReady && !ownerBlocked && !evidenceBlocked;
    const blockingReasons = androidValidationTaskReadinessBlockingReasons({
      taskAssignmentReady,
      taskClosureReady,
      ownerBlocked,
      evidenceBlocked,
      ownerReadinessType: row.ownerReadinessType,
      evidenceReadinessType: row.evidenceReadinessType
    });
    const nextOwnerAction = androidValidationTaskReadinessOwnerAction(row, taskAssignmentReady, ownerBlocked);
    const nextEvidenceAction = androidValidationTaskReadinessEvidenceAction(row, taskClosureReady, evidenceBlocked);
    return {
      recordType: "android_validation_task_readiness",
      schemaVersion: "android-validation-task-readiness.v1",
      generatedAt: report.generatedAt,
      tool: report.tool,
      version: report.version,
      projectPath: report.projectPath,
      taskOwnersPath: report.androidValidationTaskOwnersPath || null,
      taskEvidencePath: report.androidValidationTaskEvidencePath || null,
      offline: true,
      authRequired: false,
      writeback: false,
      rank: index + 1,
      taskId: row.taskId,
      category: row.category,
      categoryLabel: row.categoryLabel,
      taskType: row.taskType,
      title: row.title,
      priority: row.priority,
      status: row.status,
      ownerRole: row.ownerRole,
      targetName: row.targetName,
      sourceEvidenceRef: evidenceRef({ file: row.evidenceFile, line: row.evidenceLine }),
      taskOwner: row.taskOwner,
      taskTeam: row.taskTeam,
      taskOwnerStatus: row.taskOwnerStatus,
      taskAssignmentReady,
      taskOwnerPlaceholder: row.taskOwnerPlaceholder === true,
      ownerReadinessId: row.ownerReadinessId,
      ownerReadinessType: row.ownerReadinessType,
      ownerReadinessAction: row.ownerReadinessAction,
      taskEvidenceReviewer: row.taskEvidenceReviewer,
      taskEvidenceStatus: row.taskEvidenceStatus,
      taskEvidenceResult: row.taskEvidenceResult,
      taskClosureReady,
      taskEvidenceBlocked: evidenceBlocked,
      taskEvidencePlaceholder: row.taskEvidencePlaceholder === true,
      taskEvidenceRefs: row.taskEvidenceRefs,
      evidenceReadinessId: row.evidenceReadinessId,
      evidenceReadinessType: row.evidenceReadinessType,
      evidenceReadinessAction: row.evidenceReadinessAction,
      readinessState: androidValidationTaskReadinessState({
        taskAssignmentReady,
        taskClosureReady,
        ownerBlocked,
        evidenceBlocked,
        readyForReleaseReview
      }),
      readyForReleaseReview,
      blockingReasons,
      nextOwnerAction,
      nextEvidenceAction,
      nextAction: readyForReleaseReview
        ? "任务负责人和本地验收证据均已就绪，可进入人工发布前复核；CLI 不自动提交应用。"
        : [nextOwnerAction, nextEvidenceAction].filter(Boolean).join(" "),
      requiredSignals: row.requiredSignals,
      presentSignals: row.presentSignals,
      testMatrix: row.testMatrix
    };
  });
}

function androidValidationTaskReadinessState({
  taskAssignmentReady,
  taskClosureReady,
  ownerBlocked,
  evidenceBlocked,
  readyForReleaseReview
}) {
  if (readyForReleaseReview) return "ready_for_release_review";
  if (ownerBlocked || evidenceBlocked) return "blocked";
  if (!taskAssignmentReady && !taskClosureReady) return "owner_and_evidence_gaps";
  if (!taskAssignmentReady) return "owner_gap";
  if (!taskClosureReady) return "evidence_gap";
  return "not_ready";
}

function androidValidationTaskReadinessBlockingReasons({
  taskAssignmentReady,
  taskClosureReady,
  ownerBlocked,
  evidenceBlocked,
  ownerReadinessType,
  evidenceReadinessType
}) {
  const reasons = [];
  if (!taskAssignmentReady) reasons.push(ownerReadinessType || "task_owner_not_ready");
  if (ownerBlocked) reasons.push("task_owner_blocked");
  if (!taskClosureReady) reasons.push(evidenceReadinessType || "task_evidence_not_ready");
  if (evidenceBlocked && evidenceReadinessType !== "blocked_task_evidence") reasons.push("task_evidence_blocked");
  return Array.from(new Set(reasons));
}

function androidValidationTaskReadinessOwnerAction(row, taskAssignmentReady, ownerBlocked) {
  if (row.ownerReadinessAction) return row.ownerReadinessAction;
  if (ownerBlocked) return "负责人状态为 blocked，需解除阻塞或改派后再进入发布前复核。";
  if (taskAssignmentReady) return "负责人已可认领。";
  return "提供 --task-owners 文件，并为该 taskId 填入真实 owner/team。";
}

function androidValidationTaskReadinessEvidenceAction(row, taskClosureReady, evidenceBlocked) {
  if (row.evidenceReadinessAction) return row.evidenceReadinessAction;
  if (evidenceBlocked) return "验收证据处于 blocked，需解除阻塞或记录明确豁免理由。";
  if (taskClosureReady) return "本地验收证据已关闭。";
  return "提供 --task-evidence 文件，并补齐 done/passed/reviewer/evidenceRefs。";
}

function renderAndroidValidationTaskOwnerReadinessJsonl(report) {
  const rows = androidValidationTaskOwnerReadinessRows(report);
  return rows.length > 0 ? `${rows.map((row) => JSON.stringify(row)).join("\n")}\n` : "";
}

function renderAndroidValidationTaskOwnerReadinessCsv(report) {
  const headers = [
    "recordType",
    "schemaVersion",
    "generatedAt",
    "tool",
    "version",
    "projectPath",
    "taskOwnersPath",
    "offline",
    "authRequired",
    "writeback",
    "ownerGateEnabled",
    "ownerGateOk",
    "ownerGateScope",
    "rank",
    "handoffId",
    "type",
    "taskId",
    "category",
    "categoryLabel",
    "taskType",
    "title",
    "priority",
    "status",
    "ownerRole",
    "targetName",
    "sourceEvidenceRef",
    "suggestedPriority",
    "ownerMatched",
    "ownerAssignmentReady",
    "ownerPlaceholder",
    "ownerPlaceholderFields",
    "owner",
    "team",
    "taskOwnerStatus",
    "taskOwnerPriority",
    "notes",
    "reason",
    "action"
  ];
  const rows = androidValidationTaskOwnerReadinessRows(report)
    .map((row) => headers.map((header) => csvCell(row[header])).join(","));
  return `${headers.join(",")}\n${rows.join("\n")}\n`;
}

function androidValidationTaskOwnerReadinessRows(report) {
  const gate = report.androidValidationTaskOwnerGate || {};
  return (report.androidValidationTaskOwnerReadinessItems || []).map((item, index) => ({
    recordType: "android_validation_task_owner_readiness_item",
    schemaVersion: "android-validation-task-owner-readiness.v1",
    generatedAt: report.generatedAt,
    tool: report.tool,
    version: report.version,
    projectPath: report.projectPath,
    taskOwnersPath: report.androidValidationTaskOwnersPath || null,
    offline: true,
    authRequired: false,
    writeback: false,
    ownerGateEnabled: Boolean(gate.enabled),
    ownerGateOk: Boolean(gate.ok),
    ownerGateScope: gate.scope || "android_validation_task_owner_readiness",
    rank: index + 1,
    handoffId: item.handoffId || "",
    type: item.type || "",
    taskId: item.taskId || "",
    category: item.category || "",
    categoryLabel: item.categoryLabel || "",
    taskType: item.taskType || "",
    title: item.title || "",
    priority: item.priority || "",
    status: item.status || "",
    ownerRole: item.ownerRole || "",
    targetName: item.targetName || "",
    sourceEvidenceRef: item.evidenceRef || "",
    suggestedPriority: item.suggestedPriority || "",
    ownerMatched: Boolean(item.ownerMatched),
    ownerAssignmentReady: Boolean(item.ownerAssignmentReady),
    ownerPlaceholder: Boolean(item.ownerPlaceholder),
    ownerPlaceholderFields: Array.isArray(item.ownerPlaceholderFields) ? item.ownerPlaceholderFields : [],
    owner: item.owner || "",
    team: item.team || "",
    taskOwnerStatus: item.taskOwnerStatus || "",
    taskOwnerPriority: item.taskOwnerPriority || "",
    notes: item.notes || "",
    reason: item.reason || "",
    action: item.action || ""
  }));
}

function renderAndroidValidationTaskEvidenceReadinessJsonl(report) {
  const rows = androidValidationTaskEvidenceReadinessRows(report);
  return rows.length > 0 ? `${rows.map((row) => JSON.stringify(row)).join("\n")}\n` : "";
}

function renderAndroidValidationTaskEvidenceReadinessCsv(report) {
  const headers = [
    "recordType",
    "schemaVersion",
    "generatedAt",
    "tool",
    "version",
    "projectPath",
    "taskEvidencePath",
    "offline",
    "authRequired",
    "writeback",
    "evidenceGateEnabled",
    "evidenceGateOk",
    "evidenceGateScope",
    "rank",
    "handoffId",
    "type",
    "taskId",
    "category",
    "categoryLabel",
    "taskType",
    "title",
    "priority",
    "status",
    "ownerRole",
    "targetName",
    "sourceEvidenceRef",
    "suggestedPriority",
    "evidenceMatched",
    "evidenceReady",
    "closureReady",
    "evidenceBlocked",
    "evidencePlaceholder",
    "evidencePlaceholderFields",
    "reviewer",
    "taskEvidenceStatus",
    "taskEvidenceResult",
    "evidenceRefs",
    "notes",
    "reason",
    "action"
  ];
  const rows = androidValidationTaskEvidenceReadinessRows(report)
    .map((row) => headers.map((header) => csvCell(row[header])).join(","));
  return `${headers.join(",")}\n${rows.join("\n")}\n`;
}

function androidValidationTaskEvidenceReadinessRows(report) {
  const gate = report.androidValidationTaskEvidenceGate || {};
  return (report.androidValidationTaskEvidenceReadinessItems || []).map((item, index) => ({
    recordType: "android_validation_task_evidence_readiness_item",
    schemaVersion: "android-validation-task-evidence-readiness.v1",
    generatedAt: report.generatedAt,
    tool: report.tool,
    version: report.version,
    projectPath: report.projectPath,
    taskEvidencePath: report.androidValidationTaskEvidencePath || null,
    offline: true,
    authRequired: false,
    writeback: false,
    evidenceGateEnabled: Boolean(gate.enabled),
    evidenceGateOk: Boolean(gate.ok),
    evidenceGateScope: gate.scope || "android_validation_task_evidence_closure",
    rank: index + 1,
    handoffId: item.handoffId || "",
    type: item.type || "",
    taskId: item.taskId || "",
    category: item.category || "",
    categoryLabel: item.categoryLabel || "",
    taskType: item.taskType || "",
    title: item.title || "",
    priority: item.priority || "",
    status: item.status || "",
    ownerRole: item.ownerRole || "",
    targetName: item.targetName || "",
    sourceEvidenceRef: item.sourceEvidenceRef || "",
    suggestedPriority: item.suggestedPriority || "",
    evidenceMatched: Boolean(item.evidenceMatched),
    evidenceReady: Boolean(item.evidenceReady),
    closureReady: Boolean(item.closureReady),
    evidenceBlocked: Boolean(item.evidenceBlocked),
    evidencePlaceholder: Boolean(item.evidencePlaceholder),
    evidencePlaceholderFields: Array.isArray(item.evidencePlaceholderFields) ? item.evidencePlaceholderFields : [],
    reviewer: item.reviewer || "",
    taskEvidenceStatus: item.taskEvidenceStatus || "",
    taskEvidenceResult: item.taskEvidenceResult || "",
    evidenceRefs: Array.isArray(item.evidenceRefs) ? item.evidenceRefs : [],
    notes: item.notes || "",
    reason: item.reason || "",
    action: item.action || ""
  }));
}

function evidenceRef(evidence = {}) {
  const file = evidence.file || "";
  const line = evidence.line || 1;
  if (!file) return "";
  return `${file}:${line}`;
}

function csvCell(value) {
  let text;
  if (Array.isArray(value)) {
    text = value.map((item) => {
      if (item && typeof item === "object") return JSON.stringify(item);
      return String(item);
    }).join(";");
  } else if (value === null || value === undefined) {
    text = "";
  } else if (typeof value === "boolean") {
    text = value ? "true" : "false";
  } else {
    text = String(value);
  }
  if (/[",\r\n]/.test(text)) {
    return `"${text.replace(/"/g, "\"\"")}"`;
  }
  return text;
}

function buildPermissionStatements(scan) {
  return (scan.permissionDetails || []).map((item) => {
    const topics = topicsForPermission(item.name);
    return {
      permission: item.name,
      platform: item.platform || "harmonyos",
      sensitivity: item.sensitivity || "normal",
      evidence: evidenceFor(item.file, item.line, item.name),
      purposeTemplate: purposeTemplateForPermission(item),
      privacyTopics: topics,
      existingReason: item.reason || "",
      existingUsedScene: {
        abilities: item.usedSceneAbilities || [],
        when: item.usedSceneWhen || "",
        whenValid: item.usedSceneWhenValid !== false,
        invalidWhen: item.usedSceneInvalidWhen || "",
        unknownAbilities: item.usedSceneUnknownAbilities || [],
        declaredAbilityNames: item.declaredAbilityNames || []
      },
      actions: permissionActions(item, topics)
    };
  });
}

function buildSdkInventory(scan) {
  return dedupeBy((scan.dependencyDetails || []), (item) => `${item.file}:${item.line}:${item.name}`).map((item) => ({
    dependency: item.name,
    kind: item.kind || "general",
    versionSpec: item.versionSpec || "",
    versionRisk: item.versionRisk || {},
    source: item.source || "heuristic",
    matrixId: item.matrixId || "",
    vendor: item.vendor || "",
    riskKind: item.riskKind || "",
    topics: item.topics || [],
    recommendation: item.recommendation || defaultSdkRecommendation(item),
    disclosureRequired: disclosureRequired(item),
    evidence: evidenceFor(item.file, item.line, item.name),
    actions: sdkActions(item)
  }));
}

function buildSdkDisclosureReview(scan) {
  const items = (scan.submissionMaterials?.sdkDisclosures || []).map((item) => ({
    dependency: item.dependency || "",
    vendor: item.vendor || "",
    kind: item.kind || "general",
    source: item.source || "heuristic",
    matrixId: item.matrixId || "",
    riskKind: item.riskKind || "",
    status: item.status || "unknown",
    expectedNames: item.expectedNames || [],
    matchedNames: item.matchedNames || [],
    topicBinding: item.topicBinding || "near_sdk_name",
    topicStatus: item.topicStatus || "not_checked",
    requiredTopics: item.requiredTopics || [],
    coveredTopics: item.coveredTopics || [],
    missingTopics: item.missingTopics || [],
    globalCoveredTopics: item.globalCoveredTopics || item.coveredTopics || [],
    unboundTopics: item.unboundTopics || [],
    evidence: evidenceFor(item.evidence?.file, item.evidence?.line, item.evidence?.excerpt || item.dependency),
    privacyEvidence: (item.privacyEvidence || []).map((match) => evidenceFor(match.file, match.line, match.excerpt || match.name)),
    topicEvidence: (item.topicEvidence || []).map((match) => ({
      ...evidenceFor(match.file, match.line, match.excerpt || match.topic),
      topic: match.topic || "",
      keyword: match.keyword || "",
      binding: match.binding || ""
    })),
    unboundTopicEvidence: (item.unboundTopicEvidence || []).map((match) => ({
      ...evidenceFor(match.file, match.line, match.excerpt || match.topic),
      topic: match.topic || "",
      keyword: match.keyword || "",
      binding: match.binding || "document_wide_only"
    })),
    tableEvidence: (item.tableEvidence || []).map((row) => ({
      ...evidenceFor(row.file, row.line, row.rowText || row.excerpt || item.dependency),
      format: row.format || "",
      headers: row.headers || [],
      cells: row.cells || [],
      columnMap: row.columnMap || {},
      presentColumns: row.presentColumns || [],
      missingColumns: row.missingColumns || [],
      matchedName: row.matchedName || ""
    })),
    action: item.action || "在隐私材料和第三方 SDK 清单中补齐具名披露"
  }));
  const tableIssues = (scan.submissionMaterials?.sdkDisclosureTableIssues || []).map((issue) => ({
    format: issue.format || "",
    headers: issue.headers || [],
    presentColumns: issue.presentColumns || [],
    missingColumns: issue.missingColumns || [],
    rowCount: issue.rowCount || 0,
    rowLines: issue.rowLines || [],
    evidence: evidenceFor(issue.file, issue.line, (issue.headers || []).join(" | ")),
    action: `补齐 SDK 披露表格关键列：${(issue.missingColumns || []).join("、")}`
  }));
  const tableCellIssues = (scan.submissionMaterials?.sdkDisclosureTableCellIssues || []).map((issue) => ({
    format: issue.format || "",
    tableId: issue.tableId || "",
    headers: issue.headers || [],
    cells: issue.cells || [],
    sdkName: issue.sdkName || "",
    presentColumns: issue.presentColumns || [],
    emptyColumns: issue.emptyColumns || [],
    emptyRequiredCells: issue.emptyRequiredCells || issue.emptyColumns || [],
    requiredColumns: issue.requiredColumns || [],
    evidence: evidenceFor(issue.file, issue.line, issue.rowText || issue.sdkName || "sdk disclosure row"),
    action: `补齐 SDK 披露表格行关键单元格：${(issue.emptyColumns || []).join("、")}`
  }));
  const tableVagueCellIssues = (scan.submissionMaterials?.sdkDisclosureTableVagueCellIssues || []).map((issue) => ({
    format: issue.format || "",
    tableId: issue.tableId || "",
    headers: issue.headers || [],
    cells: issue.cells || [],
    sdkName: issue.sdkName || "",
    vagueCells: issue.vagueCells || [],
    row: issue.row ? {
      format: issue.row.format || "",
      tableId: issue.row.tableId || "",
      headers: issue.row.headers || [],
      cells: issue.row.cells || [],
      evidence: evidenceFor(issue.row.file, issue.row.line, issue.row.rowText || issue.sdkName || "sdk disclosure row")
    } : null,
    tableRowCount: issue.tableRowCount || 0,
    evidence: evidenceFor(issue.file, issue.line, issue.rowText || issue.sdkName || "sdk disclosure row"),
    action: `把不可审查单元格改成具体可复核描述：${(issue.vagueCells || []).map((cell) => `${cell.column}=${cell.value}`).join("、")}`
  }));
  const tableCopyPasteIssues = (scan.submissionMaterials?.sdkDisclosureTableCopyPasteIssues || []).map((issue) => ({
    type: issue.type || "",
    signature: issue.signature || "",
    repeatedColumns: issue.repeatedColumns || [],
    valuesByColumn: issue.valuesByColumn || {},
    rows: (issue.rows || []).map((row) => ({
      sdkName: row.sdkName || "",
      normalizedSdkName: row.normalizedSdkName || "",
      matchedDependency: row.matchedDependency || {},
      row: row.row ? {
        format: row.row.format || "",
        tableId: row.row.tableId || "",
        headers: row.row.headers || [],
        cells: row.row.cells || [],
        evidence: evidenceFor(row.row.file, row.row.line, row.row.rowText || row.sdkName || "sdk disclosure row")
      } : null
    })),
    matchedDependencies: issue.matchedDependencies || [],
    tableRowCount: issue.tableRowCount || 0,
    tableFiles: issue.tableFiles || [],
    evidence: evidenceFor(issue.rows?.[0]?.row?.file, issue.rows?.[0]?.row?.line, issue.signature || "sdk disclosure copy paste"),
    action: `逐行复核重复披露口径：${(issue.rows || []).map((row) => row.sdkName).filter(Boolean).join("、")}`
  }));
  const tableDuplicateRowIssues = (scan.submissionMaterials?.sdkDisclosureTableDuplicateRowIssues || []).map((issue) => ({
    type: issue.type || "",
    signature: issue.signature || "",
    repeatedColumns: issue.repeatedColumns || [],
    valuesByColumn: issue.valuesByColumn || {},
    sdkName: issue.sdkName || "",
    normalizedSdkName: issue.normalizedSdkName || "",
    matchedDependency: issue.matchedDependency || {},
    rows: (issue.rows || []).map((row) => ({
      sdkName: row.sdkName || "",
      normalizedSdkName: row.normalizedSdkName || "",
      matchedDependency: row.matchedDependency || {},
      row: row.row ? {
        format: row.row.format || "",
        tableId: row.row.tableId || "",
        headers: row.row.headers || [],
        cells: row.row.cells || [],
        evidence: evidenceFor(row.row.file, row.row.line, row.row.rowText || row.sdkName || "sdk disclosure row")
      } : null
    })),
    rowCount: issue.rowCount || 0,
    tableRowCount: issue.tableRowCount || 0,
    tableFiles: issue.tableFiles || [],
    evidence: evidenceFor(issue.rows?.[0]?.row?.file, issue.rows?.[0]?.row?.line, issue.sdkName || issue.signature || "sdk disclosure duplicate row"),
    action: `合并或解释同一 SDK 的重复披露行：${issue.sdkName || issue.normalizedSdkName || "未命名 SDK"}`
  }));
  const tableVendorMismatchIssues = (scan.submissionMaterials?.sdkDisclosureTableVendorMismatchIssues || []).map((issue) => ({
    type: issue.type || "",
    sdkName: issue.sdkName || "",
    vendorValue: issue.vendorValue || "",
    expectedVendors: issue.expectedVendors || [],
    expectedNames: issue.expectedNames || [],
    mismatchReason: issue.mismatchReason || "",
    matchedDependency: issue.matchedDependency || {},
    otherDependencyMatches: issue.otherDependencyMatches || [],
    row: issue.row ? {
      format: issue.row.format || "",
      tableId: issue.row.tableId || "",
      headers: issue.row.headers || [],
      cells: issue.row.cells || [],
      evidence: evidenceFor(issue.row.file, issue.row.line, issue.row.rowText || issue.sdkName || "sdk disclosure row")
    } : null,
    tableRowCount: issue.tableRowCount || 0,
    tableFiles: issue.tableFiles || [],
    evidence: evidenceFor(issue.row?.file, issue.row?.line, issue.sdkName || issue.vendorValue || "sdk disclosure vendor mismatch"),
    action: `核对供应商列是否应为 ${issue.expectedVendors?.join("、") || "匹配依赖供应商"}：${issue.sdkName || issue.vendorValue}`
  }));
  const tableConflictIssues = (scan.submissionMaterials?.sdkDisclosureTableConflictIssues || []).map((issue) => ({
    sdkName: issue.sdkName || "",
    normalizedSdkName: issue.normalizedSdkName || "",
    conflictingColumns: issue.conflictingColumns || [],
    valuesByColumn: issue.valuesByColumn || {},
    rowCount: issue.rowCount || 0,
    rows: (issue.rows || []).map((row) => ({
      format: row.format || "",
      tableId: row.tableId || "",
      headers: row.headers || [],
      cells: row.cells || [],
      evidence: evidenceFor(row.file, row.line, row.rowText || issue.sdkName || "sdk disclosure row")
    })),
    action: `统一同一 SDK 的披露口径：${(issue.conflictingColumns || []).join("、")}`
  }));
  const tableDependencyIssues = (scan.submissionMaterials?.sdkDisclosureTableDependencyIssues || []).map((issue) => ({
    type: issue.type || "",
    dependency: issue.dependency || "",
    vendor: issue.vendor || "",
    matrixId: issue.matrixId || "",
    expectedNames: issue.expectedNames || [],
    sdkName: issue.sdkName || "",
    normalizedSdkName: issue.normalizedSdkName || "",
    row: issue.row ? {
      format: issue.row.format || "",
      tableId: issue.row.tableId || "",
      headers: issue.row.headers || [],
      cells: issue.row.cells || [],
      evidence: evidenceFor(issue.row.file, issue.row.line, issue.row.rowText || issue.sdkName || "sdk disclosure row")
    } : null,
    tableRowCount: issue.tableRowCount || 0,
    tableFiles: issue.tableFiles || [],
    knownDependencies: issue.knownDependencies || [],
    evidence: evidenceFor(issue.evidence?.file || issue.row?.file, issue.evidence?.line || issue.row?.line, issue.evidence?.excerpt || issue.row?.rowText || issue.dependency || issue.sdkName),
    action: issue.type === "missing_table_row"
      ? `在 SDK 披露表格中补齐工程依赖行：${issue.vendor || issue.dependency}`
      : `核对 SDK 表格行是否为陈旧材料或漏扫依赖：${issue.sdkName}`
  }));
  const tableAmbiguityIssues = (scan.submissionMaterials?.sdkDisclosureTableAmbiguityIssues || []).map((issue) => ({
    type: issue.type || "",
    sdkName: issue.sdkName || "",
    normalizedSdkName: issue.normalizedSdkName || "",
    matchedDependencies: issue.matchedDependencies || [],
    matchedNames: issue.matchedNames || [],
    row: issue.row ? {
      format: issue.row.format || "",
      tableId: issue.row.tableId || "",
      headers: issue.row.headers || [],
      cells: issue.row.cells || [],
      evidence: evidenceFor(issue.row.file, issue.row.line, issue.row.rowText || issue.sdkName || "sdk disclosure row")
    } : null,
    tableRowCount: issue.tableRowCount || 0,
    tableFiles: issue.tableFiles || [],
    evidence: evidenceFor(issue.row?.file, issue.row?.line, issue.row?.rowText || issue.sdkName || "sdk disclosure row"),
    action: `将混写在同一行的 SDK 拆成独立表格行：${(issue.matchedNames || []).join("、")}`
  }));
  const tableTopicIssues = (scan.submissionMaterials?.sdkDisclosureTableTopicIssues || []).map((issue) => ({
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
    row: issue.row ? {
      format: issue.row.format || "",
      tableId: issue.row.tableId || "",
      headers: issue.row.headers || [],
      cells: issue.row.cells || [],
      evidence: evidenceFor(issue.row.file, issue.row.line, issue.row.rowText || issue.sdkName || "sdk disclosure row")
    } : null,
    tableRowCount: issue.tableRowCount || 0,
    tableFiles: issue.tableFiles || [],
    evidence: evidenceFor(issue.row?.file || issue.evidence?.file, issue.row?.line || issue.evidence?.line, issue.row?.rowText || issue.dependency || issue.sdkName),
    action: issue.type === "unbacked_table_topic"
      ? `核对或移除 SDK 表格行中工程证据未支撑主题：${(issue.unbackedTopics || []).join("、")}`
      : `补齐 SDK 表格行缺少的依赖要求主题：${(issue.missingTopics || []).join("、")}`
  }));
  return {
    required: items,
    missing: items.filter((item) => item.status === "missing_named_disclosure"),
    topicMissing: items.filter((item) => item.topicStatus === "missing_topics"),
    tableIssues,
    tableCellIssues,
    tableVagueCellIssues,
    tableCopyPasteIssues,
    tableDuplicateRowIssues,
    tableVendorMismatchIssues,
    tableConflictIssues,
    tableDependencyIssues,
    tableAmbiguityIssues,
    tableTopicIssues
  };
}

function buildDependencyReproducibility(scan) {
  return {
    manifests: (scan.dependencyManifests || []).map((item) => ({
      manager: item.manager,
      type: item.type,
      dependencyCount: item.dependencyCount || 0,
      expectedLockfiles: item.expectedLockfiles || [],
      lockfiles: item.lockfiles || [],
      hasLockfile: Boolean(item.hasLockfile),
      evidence: evidenceFor(item.file, item.line, item.file)
    })),
    lockfiles: (scan.dependencyLockfiles || []).map((item) => ({
      manager: item.manager,
      name: item.name,
      entryCount: item.entryCount || 0,
      covers: item.covers || [],
      evidence: evidenceFor(item.file, item.line, item.name)
    })),
    issues: (scan.dependencyLockfileIssues || []).map((item) => ({
      type: item.type,
      manager: item.manager,
      manifestType: item.manifestType,
      dependencyCount: item.details?.dependencyCount || 0,
      expectedLockfiles: item.details?.expectedLockfiles || [],
      evidence: evidenceFor(item.file, item.line, item.excerpt),
      action: "提交对应锁文件，并在 CI 中使用锁文件安装或校验模式"
    })),
    coverageIssues: (scan.dependencyLockfileCoverageIssues || []).map((item) => ({
      type: item.type,
      manager: item.manager,
      manifestType: item.manifestType,
      dependency: item.dependency,
      versionSpec: item.details?.versionSpec || "",
      lockfiles: item.details?.lockfiles || [],
      evidence: evidenceFor(item.file, item.line, item.excerpt),
      action: "重新生成锁文件，确认清单直接依赖进入对应 lockfile"
    }))
  };
}

function buildProjectStructureReadiness(scan) {
  const deveco = scan.devecoStructure || {};
  const moduleConfigs = scan.moduleConfigs || [];
  const devecoIssues = (deveco.issues || []).map((item) => ({
    type: item.type,
    message: item.message,
    evidence: evidenceFor(item.file, item.line, item.excerpt),
    details: item.details || {},
    action: devecoIssueAction(item)
  }));
  const entryFileIssues = (scan.moduleEntryFileIssues || []).map((item) => ({
    type: item.type,
    field: item.field || item.details?.field || "",
    expectedPath: item.expectedPath || item.details?.expectedPath || "",
    message: item.message,
    evidence: evidenceFor(item.file, item.line, item.excerpt),
    details: item.details || {},
    action: entryFileIssueAction(item)
  }));
  const buildLogIssues = (scan.devecoBuildLogIssues || []).map((item) => ({
    type: item.type,
    category: item.category || item.details?.category || "",
    message: item.message,
    evidence: evidenceFor(item.file, item.line, item.excerpt),
    details: item.details || {},
    action: devecoBuildLogIssueAction(item)
  }));

  return {
    buildProfileModules: (deveco.buildProfileModules || []).map((item) => ({
      name: item.name || "",
      srcPath: item.srcPath || "",
      normalizedSrcPath: item.normalizedSrcPath || "",
      evidence: evidenceFor(item.file, item.line, item.name || item.srcPath)
    })),
    detectedModules: (deveco.detectedModules || []).map((item) => ({
      name: item.name || "",
      root: item.root || "",
      evidence: evidenceFor(item.file, item.line, item.name)
    })),
    moduleEntrypoints: moduleConfigs.map((item) => ({
      name: item.name || "",
      type: item.type || "",
      root: item.root || "",
      mainElement: item.mainElement || "",
      pages: item.pages || "",
      srcEntry: item.srcEntry || "",
      abilityCount: item.abilityCount || 0,
      abilities: (item.abilities || []).map((ability) => ({
        name: ability.name || "",
        srcEntry: ability.srcEntry || "",
        exported: ability.exported,
        skillsCount: ability.skillsCount || 0,
        evidence: evidenceFor(item.file, ability.line || item.line, ability.name || ability.srcEntry)
      })),
      evidence: evidenceFor(item.file, item.line, item.name || "module")
    })),
    profilePages: (scan.profilePages || []).map((item) => ({
      moduleRoot: item.moduleRoot || "",
      page: item.page || "",
      expectedPath: item.expectedPath || "",
      evidence: evidenceFor(item.file, item.line, item.page)
    })),
    devecoIssues,
    buildLogIssues,
    entryFileIssues,
    actions: projectStructureActions(scan, devecoIssues, entryFileIssues, buildLogIssues)
  };
}

function buildDevEcoBuildLogTasks(projectStructureReadiness) {
  const issues = projectStructureReadiness.buildLogIssues || [];
  const groups = groupDevEcoBuildLogIssues(issues);
  const primaryIssues = groups.map((group) => group.issue);
  const firstFailureIndex = firstDevEcoBuildLogFailureIndex(primaryIssues);
  const firstFailureTaskId = firstFailureIndex >= 0 ? devecoBuildLogTaskId(primaryIssues[firstFailureIndex], groups[firstFailureIndex].firstIssueIndex) : "";
  return groups.map((group, index) => {
    const issue = group.issue;
    const type = issue.type || issue.details?.type || "unknown";
    const category = issue.category || issue.details?.category || "unknown";
    const evidence = issue.evidence || {};
    const taskId = devecoBuildLogTaskId(issue, group.firstIssueIndex);
    const sourceIssueCount = group.issues.length;
    const ownerAssignment = devecoBuildLogOwnerAssignment(type, sourceIssueCount);
    const triage = devecoBuildLogTaskTriage({
      issue,
      index,
      firstFailureIndex,
      firstFailureTaskId,
      taskId
    });
    return {
      taskId,
      taskType: "deveco_build_log_repair",
      category,
      categoryLabel: devecoBuildLogCategoryLabel(category),
      sourceIssueType: type,
      title: `修复 DevEco/Hvigor 构建日志失败：${devecoBuildLogTypeLabel(type)}`,
      priority: devecoBuildLogTaskPriority(type),
      status: "needs_build_fix",
      ownerRole: devecoBuildLogOwnerRole(type),
      ownerLane: ownerAssignment.ownerLane,
      primaryOwnerRole: ownerAssignment.primaryOwnerRole,
      supportingOwnerRoles: ownerAssignment.supportingOwnerRoles,
      ownerHandoffReason: ownerAssignment.ownerHandoffReason,
      ownerNextAction: ownerAssignment.ownerNextAction,
      triageOrder: triage.triageOrder,
      isFirstFailure: triage.isFirstFailure,
      blockedByTaskId: triage.blockedByTaskId,
      triageLane: triage.triageLane,
      triageReason: triage.triageReason,
      dedupeKey: group.dedupeKey,
      sourceIssueCount,
      duplicateIssueCount: Math.max(0, sourceIssueCount - 1),
      relatedEvidence: group.issues.map((item) => item.evidence || {}),
      dedupeReason: group.issues.length > 1
        ? "相同日志文件、错误类型和规范化摘录重复出现；合并为一个修复任务并保留全部证据行。"
        : "该日志失败信号只出现一次；无需聚合。",
      evidence,
      nextActions: devecoBuildLogTaskNextActions(issue),
      acceptanceCriteria: devecoBuildLogTaskAcceptance(type),
      testMatrix: devecoBuildLogTaskTestMatrix(type),
      handoffNote: "该任务来自本地已有 DevEco/Hvigor 日志；只用于迁移/构建负责人认领、复修和复验，不代表本工具执行了构建或定位了完整根因。",
      localBoundary: [
        "reads existing local build logs only",
        "does not run DevEco Studio or Hvigor",
        "does not create build artifacts or sign packages",
        "does not create external tickets or write back to the repository",
        "does not submit apps"
      ]
    };
  });
}

function buildDevEcoBuildLogOwnerWorkload(tasks = []) {
  const groups = new Map();
  for (const task of tasks) {
    const ownerLane = task.ownerLane || "build_triage";
    const primaryOwnerRole = task.primaryOwnerRole || task.ownerRole || "迁移负责人";
    const key = `${ownerLane}\n${primaryOwnerRole}`;
    let group = groups.get(key);
    if (!group) {
      group = {
        workloadId: `deveco-build-log-owner-workload:${stableId(ownerLane)}`,
        ownerLane,
        primaryOwnerRole,
        supportingOwnerRoles: [],
        tasks: [],
        taskIds: [],
        sourceIssueTypes: [],
        nextActions: [],
        reasons: []
      };
      groups.set(key, group);
    }
    group.tasks.push(task);
    group.taskIds.push(task.taskId);
    if (task.sourceIssueType) group.sourceIssueTypes.push(task.sourceIssueType);
    if (Array.isArray(task.supportingOwnerRoles)) group.supportingOwnerRoles.push(...task.supportingOwnerRoles);
    if (task.ownerNextAction) group.nextActions.push(task.ownerNextAction);
    if (task.ownerHandoffReason) group.reasons.push(task.ownerHandoffReason);
  }

  return Array.from(groups.values()).map((group) => {
    const sourceIssueTypes = unique(group.sourceIssueTypes).sort();
    const duplicateIssueCount = group.tasks.reduce((count, task) => count + (task.duplicateIssueCount || 0), 0);
    const taskCount = group.tasks.length;
    const p0TaskCount = group.tasks.filter((task) => task.priority === "P0").length;
    const p1TaskCount = group.tasks.filter((task) => task.priority === "P1").length;
    const firstFailureTaskCount = group.tasks.filter((task) => task.isFirstFailure === true).length;
    const blockedTaskCount = group.tasks.filter((task) => task.blockedByTaskId).length;
    const groupedTaskCount = group.tasks.filter((task) => (task.sourceIssueCount || 0) > 1).length;
    return {
      workloadId: group.workloadId,
      ownerLane: group.ownerLane,
      primaryOwnerRole: group.primaryOwnerRole,
      supportingOwnerRoles: unique(group.supportingOwnerRoles).sort(),
      taskCount,
      p0TaskCount,
      p1TaskCount,
      firstFailureTaskCount,
      blockedTaskCount,
      groupedTaskCount,
      duplicateIssueCount,
      sourceIssueTypes,
      sourceIssueTypeCount: sourceIssueTypes.length,
      taskIds: unique(group.taskIds),
      nextAction: group.nextActions[0] || "按 owner lane 汇总任务逐项修复后重新构建并重新扫描日志",
      workloadReason: group.reasons[0] || "同一 DevEco/Hvigor owner lane 下的本地构建日志修复任务汇总，便于团队交接和排期。",
      handoffNote: "该 workload 来自本地构建日志任务聚合；只用于团队分工和复验排期，不创建外部工单、不分配真实账号、不运行 DevEco/Hvigor。",
      localBoundary: [
        "summarizes existing local build-log tasks only",
        "does not run DevEco Studio or Hvigor",
        "does not create external tickets or assign real accounts",
        "does not create build artifacts, sign packages or submit apps"
      ]
    };
  }).sort(compareDevEcoBuildLogOwnerWorkload);
}

function compareDevEcoBuildLogOwnerWorkload(a, b) {
  const p0Delta = (b.p0TaskCount || 0) - (a.p0TaskCount || 0);
  if (p0Delta !== 0) return p0Delta;
  const firstFailureDelta = (b.firstFailureTaskCount || 0) - (a.firstFailureTaskCount || 0);
  if (firstFailureDelta !== 0) return firstFailureDelta;
  const taskDelta = (b.taskCount || 0) - (a.taskCount || 0);
  if (taskDelta !== 0) return taskDelta;
  return String(a.ownerLane || "").localeCompare(String(b.ownerLane || ""));
}

function groupDevEcoBuildLogIssues(issues) {
  const groups = [];
  const groupsByKey = new Map();
  issues.forEach((issue, index) => {
    const dedupeKey = devecoBuildLogDedupeKey(issue);
    let group = groupsByKey.get(dedupeKey);
    if (!group) {
      group = {
        dedupeKey,
        issue,
        issues: [],
        firstIssueIndex: index
      };
      groupsByKey.set(dedupeKey, group);
      groups.push(group);
    }
    group.issues.push(issue);
  });
  return groups;
}

function devecoBuildLogDedupeKey(issue) {
  const type = issue.type || issue.details?.type || "unknown";
  const category = issue.category || issue.details?.category || "unknown";
  const evidence = issue.evidence || {};
  return [
    "deveco-build-log-group",
    stableId(category),
    stableId(type),
    stableId(evidence.file || "log"),
    stableId(normalizeDevEcoBuildLogExcerpt(evidence.excerpt || issue.message || type))
  ].join(":");
}

function normalizeDevEcoBuildLogExcerpt(excerpt) {
  return String(excerpt || "")
    .replace(/^\[[^\]]+\]\s*/, "")
    .replace(/\b\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}:\d{2}(?:[.,]\d+)?(?:Z|[+-]\d{2}:?\d{2})?\b/gi, "")
    .replace(/\b\d{2}:\d{2}:\d{2}(?:[.,]\d+)?\b/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

function devecoBuildLogTaskId(issue, index) {
  const type = issue.type || issue.details?.type || "unknown";
  const category = issue.category || issue.details?.category || "unknown";
  const evidence = issue.evidence || {};
  return [
    "deveco-build-log",
    stableId(category),
    stableId(type),
    stableId(evidence.file || "log"),
    evidence.line || index + 1
  ].join(":");
}

function firstDevEcoBuildLogFailureIndex(issues) {
  const actionableIndex = issues.findIndex((issue) => {
    const type = issue.type || issue.details?.type || "unknown";
    return type !== "build_failed";
  });
  if (actionableIndex >= 0) return actionableIndex;
  return issues.length > 0 ? 0 : -1;
}

function devecoBuildLogTaskTriage({ issue, index, firstFailureIndex, firstFailureTaskId, taskId }) {
  const type = issue.type || issue.details?.type || "unknown";
  const isFirstFailure = index === firstFailureIndex;
  const isBuildSummary = type === "build_failed" && !isFirstFailure;
  const blockedByTaskId = !isFirstFailure && firstFailureTaskId && taskId !== firstFailureTaskId ? firstFailureTaskId : "";
  if (isFirstFailure) {
    return {
      triageOrder: 1,
      isFirstFailure: true,
      blockedByTaskId: "",
      triageLane: "first_failure",
      triageReason: "日志中的首个可修复失败信号；先修复它再重新构建，避免把后续级联错误当成根因。"
    };
  }
  if (isBuildSummary) {
    return {
      triageOrder: 0,
      isFirstFailure: false,
      blockedByTaskId,
      triageLane: "build_summary",
      triageReason: "这是构建任务级失败摘要，不单独当作根因；跟随首个可修复失败点复验。"
    };
  }
  return {
    triageOrder: firstFailureIndex >= 0 ? index - firstFailureIndex + 1 : index + 1,
    isFirstFailure: false,
    blockedByTaskId,
    triageLane: blockedByTaskId ? "blocked_downstream" : "parallel_failure",
    triageReason: blockedByTaskId
      ? "该失败位于首个可修复失败信号之后，可能是级联或后续独立问题；先修复 blockedByTaskId 指向的任务，再用新日志确认是否仍存在。"
      : "未识别到更早的可修复失败信号；按日志顺序复修并重新扫描。"
  };
}

function devecoBuildLogCategoryLabel(category) {
  const labels = {
    task: "构建任务",
    module: "模块配置",
    resource: "资源引用",
    signing: "签名/证书",
    dependency: "依赖解析",
    toolchain: "SDK/工具链",
    compile: "编译语法",
    artifact: "产物打包"
  };
  return labels[category] || category || "未知分类";
}

function devecoBuildLogTypeLabel(type) {
  const labels = {
    build_failed: "构建任务失败",
    module_missing: "模块或 module.json5 缺失",
    resource_missing: "资源无法解析或缺失",
    signing_config: "签名、证书或 Profile 配置异常",
    dependency_resolution: "依赖或 ohpm 解析失败",
    sdk_toolchain: "SDK、工具链或 Hvigor 环境异常",
    compile_syntax: "ArkTS/TypeScript/JavaScript 编译或语法失败",
    artifact_packaging: "HAP/HAR/HSP 打包或产物生成失败"
  };
  return labels[type] || type || "未知失败";
}

function devecoBuildLogTaskPriority(type) {
  if (["build_failed", "signing_config", "sdk_toolchain", "artifact_packaging"].includes(type)) return "P0";
  return "P1";
}

function devecoBuildLogOwnerAssignment(type, sourceIssueCount = 1) {
  const duplicateSuffix = sourceIssueCount > 1 ? `；该失败信号重复出现 ${sourceIssueCount} 次，按一个错误簇派工并保留全部证据行` : "";
  const assignments = {
    build_failed: {
      ownerLane: "build_summary_review",
      primaryOwnerRole: "构建负责人",
      supportingOwnerRoles: ["迁移负责人"],
      ownerHandoffReason: `构建任务级失败摘要需要由构建负责人跟随首个可修失败点复验，不应直接当作完整根因${duplicateSuffix}`,
      ownerNextAction: "先查看 first_failure 或 blockedByTaskId 指向的任务，修复后重新构建并确认摘要行是否消失"
    },
    module_missing: {
      ownerLane: "module_configuration",
      primaryOwnerRole: "模块负责人",
      supportingOwnerRoles: ["构建负责人"],
      ownerHandoffReason: `模块目录、build-profile modules[*].srcPath 或 module.json5 缺失通常需要模块负责人先核对工程结构${duplicateSuffix}`,
      ownerNextAction: "核对模块路径、module.json5、build-profile 声明和实际目录后交构建负责人复验"
    },
    resource_missing: {
      ownerLane: "resource_reference",
      primaryOwnerRole: "模块/资源负责人",
      supportingOwnerRoles: ["构建负责人"],
      ownerHandoffReason: `资源引用、resources/base 或 AppScope 资源缺口通常由模块/资源负责人先修复${duplicateSuffix}`,
      ownerNextAction: "核对 $string/$media/$profile 引用、资源目录和 AppScope 配置后重新构建"
    },
    signing_config: {
      ownerLane: "release_signing",
      primaryOwnerRole: "发布负责人",
      supportingOwnerRoles: ["构建负责人", "CI负责人"],
      ownerHandoffReason: `签名、证书或 Profile 配置异常会阻断 release 构建，应由发布负责人主导${duplicateSuffix}`,
      ownerNextAction: "核对 signingConfigs、证书/Profile 路径、release 构建配置和 CI secret 注入边界"
    },
    dependency_resolution: {
      ownerLane: "dependency_ci",
      primaryOwnerRole: "CI负责人",
      supportingOwnerRoles: ["构建负责人"],
      ownerHandoffReason: `ohpm/依赖解析失败通常先由 CI 或构建环境负责人排查源、lockfile 和缓存状态${duplicateSuffix}`,
      ownerNextAction: "核对 oh-package.json5、oh-package-lock.json5、ohpm 源、缓存和干净环境安装结果"
    },
    sdk_toolchain: {
      ownerLane: "toolchain_ci",
      primaryOwnerRole: "CI/工具链负责人",
      supportingOwnerRoles: ["构建负责人"],
      ownerHandoffReason: `SDK、DevEco 或 Hvigor 工具链缺口属于环境基线问题，应先由 CI/工具链负责人处理${duplicateSuffix}`,
      ownerNextAction: "核对 DevEco/Hvigor/HarmonyOS SDK 版本、组件安装、团队机器和 CI 镜像基线"
    },
    compile_syntax: {
      ownerLane: "feature_compile",
      primaryOwnerRole: "功能开发负责人",
      supportingOwnerRoles: ["构建负责人"],
      ownerHandoffReason: `ArkTS/TypeScript/JavaScript 编译语法失败需要功能开发负责人先修源码，再交构建负责人复验${duplicateSuffix}`,
      ownerNextAction: "定位日志中的源码文件和行号，修复语法或类型错误后重新执行构建"
    },
    artifact_packaging: {
      ownerLane: "release_artifact",
      primaryOwnerRole: "发布负责人",
      supportingOwnerRoles: ["构建负责人", "CI负责人"],
      ownerHandoffReason: `HAP/HAR/HSP 产物生成或打包失败影响交付物，应由发布负责人牵头核对产物链${duplicateSuffix}`,
      ownerNextAction: "核对产物生成、签名后输出目录、CI artifact 保存路径和 release 包复验"
    }
  };
  return assignments[type] || {
    ownerLane: "build_triage",
    primaryOwnerRole: "迁移负责人",
    supportingOwnerRoles: ["构建负责人"],
    ownerHandoffReason: `未分类构建日志失败需要迁移负责人先分诊，再交构建负责人复验${duplicateSuffix}`,
    ownerNextAction: "保留完整日志，按日志首个失败点修复后重新执行 DevEco/Hvigor 构建"
  };
}

function devecoBuildLogOwnerRole(type) {
  if (type === "signing_config" || type === "artifact_packaging") return "发布负责人 + 构建负责人";
  if (type === "dependency_resolution" || type === "sdk_toolchain") return "构建负责人 + CI负责人";
  if (type === "compile_syntax") return "功能开发负责人 + 构建负责人";
  if (type === "module_missing" || type === "resource_missing") return "模块负责人 + 构建负责人";
  return "迁移负责人 + 构建负责人";
}

function devecoBuildLogTaskNextActions(issue) {
  return [
    issue.action || devecoBuildLogIssueAction(issue),
    "按日志首个失败点修复后重新执行 DevEco/Hvigor 构建",
    "保存新的构建日志并重新运行 harmonyos-radar scan/materials 复核"
  ];
}

function devecoBuildLogTaskAcceptance(type) {
  const base = [
    `新的构建日志不再出现 ${type || "同类"} 失败信号`,
    "materials.devecoBuildLogTasks 中该 taskId 消失，或被新的后续失败点替换",
    "修复证据可由人工复核，不依赖本工具执行构建"
  ];
  if (type === "artifact_packaging") base.splice(1, 0, "HAP/HAR/HSP 产物或 CI artifact 输出路径可被人工确认");
  if (type === "signing_config") base.splice(1, 0, "签名证书、Profile 和 release 构建配置可被人工确认");
  if (type === "sdk_toolchain") base.splice(1, 0, "本机或 CI 的 DevEco/Hvigor/HarmonyOS SDK 版本与组件可被人工确认");
  if (type === "dependency_resolution") base.splice(1, 0, "oh-package.json5、oh-package-lock.json5 和 ohpm 安装结果可被人工确认");
  return base;
}

function devecoBuildLogTaskTestMatrix(type) {
  const matrix = ["本地 DevEco/Hvigor 构建", "CI Hvigor 构建", "重新扫描构建日志"];
  if (type === "artifact_packaging" || type === "signing_config") matrix.push("release 构建产物复核");
  if (type === "compile_syntax") matrix.push("目标模块 ArkTS/TS 编译复核");
  if (type === "module_missing" || type === "resource_missing") matrix.push("目标模块入口和资源引用复核");
  if (type === "sdk_toolchain" || type === "dependency_resolution") matrix.push("干净环境依赖/工具链复核");
  return matrix;
}

function buildCommercialChecklist(scan) {
  const dependencies = scan.dependencyDetails || [];
  const arktsIapUsages = (scan.arktsApiUsages || []).filter((item) => item.category === "iap");
  const hasPayment = (scan.capabilities || []).includes("支付") || dependencies.some((item) => item.kind === "payment");
  const hasIap = (scan.capabilities || []).includes("IAP/订阅") || dependencies.some((item) => item.kind === "iap");
  const items = [];
  if (hasPayment) {
    items.push({
      id: "payment-readiness",
      title: "支付接入检查清单",
      owner: "商业化负责人",
      evidence: evidenceForCommercial(scan, dependencies, "payment"),
      checklist: [
        "确认支付场景属于实物服务、虚拟商品还是订阅",
        "准备商户主体、签名证书、回调地址和回调验签方案",
        "验证支付成功、失败、取消、重复回调和弱网重试",
        "准备退款流程、客服入口、订单截图和交易条款说明",
        "在隐私材料中披露第三方支付 SDK 和数据处理场景"
      ],
      acceptance: [
        "支付沙盒或测试环境链路可复现通过",
        "回调、退款、截图和条款材料可交给上架/审核负责人复核"
      ]
    });
  }
  if (hasIap) {
    items.push({
      id: "iap-readiness",
      title: "IAP/订阅接入检查清单",
      owner: "商业化负责人",
      evidence: evidenceForCommercial(scan, dependencies, "iap"),
      riskKind: arktsIapUsages.length > 0 && !dependencies.some((item) => item.kind === "iap") ? "arkts_iap_api" : "iap",
      sourceLanguage: arktsIapUsages.length > 0 && !dependencies.some((item) => item.kind === "iap") ? "arkts" : "",
      arktsApiUsages: arktsIapUsages.map(iapArktsUsageSummary),
      validationReview: buildIapValidationReview(scan),
      checklist: [
        "列出商品、会员权益、订阅周期和恢复购买规则",
        "跑通沙盒购买、取消、退款、续订和权益发放",
        "记录订单号、票据校验、服务端回调和异常码处理",
        "准备商品截图、权益说明、价格说明和用户协议条款",
        "确认虚拟商品/IAP 场景与平台规则一致"
      ],
      acceptance: [
        "IAP 沙盒链路可复现通过",
        "商品权益、票据校验和退款处理有可审查记录"
      ]
    });
  }
  return items;
}

function buildIapValidationReview(scan) {
  return {
    signals: (scan.iapValidationSignals || []).map((item) => ({
      signal: item.signal || "",
      api: item.api || "",
      sourceLanguage: item.sourceLanguage || "",
      arktsApiUsage: item.arktsApiUsage || null,
      topics: item.topics || [],
      action: item.action || "",
      evidence: evidenceFor(item.file, item.line, item.excerpt || item.api || item.signal)
    })),
    issues: (scan.iapValidationIssues || []).map((issue) => ({
      type: issue.type || "",
      sourceLanguage: issue.sourceLanguage || "",
      dependency: issue.dependency || "",
      matrixId: issue.matrixId || "",
      vendor: issue.vendor || "",
      arktsApiUsage: issue.arktsApiUsage || null,
      requiredSignals: issue.requiredSignals || [],
      requiredPattern: issue.requiredPattern || "",
      presentSignals: issue.presentSignals || [],
      signals: issue.signals || [],
      triggeringSignals: issue.triggeringSignals || [],
      evidence: evidenceFor(issue.evidence?.file, issue.evidence?.line, issue.evidence?.excerpt || issue.dependency || issue.arktsApiUsage?.symbol || issue.arktsApiUsage?.module),
      action: issue.action || ""
    }))
  };
}

function buildAccountAuthChecklist(scan) {
  const dependencies = (scan.dependencyDetails || []).filter((item) => item.kind === "account_auth");
  const callbackLinks = (scan.androidDeepLinks || []).filter(isAccountAuthDeepLink);
  const arktsAccountUsages = (scan.arktsApiUsages || []).filter((item) => item.category === "account_auth");
  const items = dependencies.map((item) => ({
    id: `account-auth-${stableId(item.matrixId || item.vendor || item.name)}`,
    title: `${item.vendor || "账号服务"} 账号登录/OAuth 迁移清单`,
    owner: "账号负责人 + 客户端负责人",
    provider: item.vendor || "",
    dependency: item.name,
    riskKind: item.riskKind || "account_auth",
    topics: item.topics || topicsForDependencyKind(item.kind),
    callbackLinks: callbackLinks.map(accountAuthCallbackSummary),
    arktsApiUsages: arktsAccountUsages.map(accountAuthArktsUsageSummary),
    evidence: evidenceFor(item.file, item.line, item.name),
    validationReview: buildAccountAuthValidationReview(scan, item.name),
    checklist: accountAuthChecklistItems(item, callbackLinks),
    acceptance: accountAuthAcceptance()
  }));
  if (items.length === 0 && callbackLinks.length > 0) {
    items.push({
      id: "account-auth-callback",
      title: "OAuth/登录回跳迁移清单",
      owner: "账号负责人 + 客户端负责人",
      provider: "",
      dependency: "",
      riskKind: "account_callback",
      topics: ["account", "personal_information"],
      callbackLinks: callbackLinks.map(accountAuthCallbackSummary),
      arktsApiUsages: arktsAccountUsages.map(accountAuthArktsUsageSummary),
      evidence: evidenceFor(callbackLinks[0].file, callbackLinks[0].line, callbackLinks[0].excerpt),
      validationReview: buildAccountAuthValidationReview(scan, ""),
      checklist: accountAuthChecklistItems({}, callbackLinks),
      acceptance: accountAuthAcceptance()
    });
  }
  if (items.length === 0 && arktsAccountUsages.length > 0) {
    const primary = arktsAccountUsages[0];
    items.push({
      id: "account-auth-arkts-api",
      title: "ArkTS 账号登录 API 迁移清单",
      owner: "账号负责人 + 客户端负责人",
      provider: "HarmonyOS ArkTS 账号 API",
      dependency: "",
      riskKind: "arkts_account_auth",
      topics: unique(arktsAccountUsages.flatMap((item) => item.topics || ["account", "personal_information"])),
      callbackLinks: callbackLinks.map(accountAuthCallbackSummary),
      arktsApiUsages: arktsAccountUsages.map(accountAuthArktsUsageSummary),
      evidence: evidenceFor(primary.file, primary.line, primary.excerpt || primary.symbol || primary.module),
      validationReview: buildAccountAuthValidationReview(scan, ""),
      checklist: accountAuthChecklistItems({ vendor: "HarmonyOS ArkTS 账号 API" }, callbackLinks),
      acceptance: accountAuthAcceptance()
    });
  }
  return dedupeBy(items, (item) => item.id);
}

function buildSdkRuntimeSignals(scan) {
  return (scan.sdkRuntimeSignals || []).map((item) => ({
    kind: item.kind || "",
    signal: item.signal || "",
    api: item.api || "",
    matrixId: item.matrixId || "",
    vendor: item.vendor || "",
    riskKind: item.riskKind || "",
    sourcePattern: item.sourcePattern || "",
    topics: item.topics || [],
    evidence: evidenceFor(item.file, item.line, item.excerpt || item.api || item.signal),
    action: item.action || sdkRuntimeSignalAction(item.kind, item.signal)
  }));
}

function buildSdkOperationalChecklist(sdkInventory, sdkRuntimeSignals = []) {
  return (sdkInventory || [])
    .filter((item) => ["analytics", "crash_reporting", "ads"].includes(item.kind))
    .map((item) => {
      const runtimeSignals = sdkRuntimeSignalsForItem(item, sdkRuntimeSignals);
      const runtimeValidationReview = buildSdkRuntimeValidationReview(item, runtimeSignals);
      return {
        id: `sdk-operational-${stableId(item.matrixId || item.dependency || item.vendor || item.kind)}`,
        title: sdkOperationalTitle(item),
        owner: sdkOperationalOwner(item.kind),
        dependency: item.dependency,
        kind: item.kind,
        matrixId: item.matrixId || "",
        vendor: item.vendor || "",
        riskKind: item.riskKind || "",
        topics: item.topics || topicsForDependencyKind(item.kind),
        evidence: item.evidence || evidenceFor(item.file, item.line, item.dependency),
        runtimeSignalCount: runtimeSignals.length,
        runtimeSignals,
        runtimeValidationReview,
        checklist: sdkOperationalChecklistItems(item.kind),
        acceptance: sdkOperationalAcceptance(item.kind),
        boundary: "本清单只基于本地依赖和材料证据生成，不执行 SDK、不采集或上传数据、不读取设备标识、不判断隐私合规通过。"
      };
    });
}

function sdkRuntimeSignalsForItem(item, sdkRuntimeSignals) {
  return (sdkRuntimeSignals || []).filter((signal) => {
    if (item.matrixId && signal.matrixId) return item.matrixId === signal.matrixId;
    return item.kind === signal.kind;
  });
}

function buildSdkRuntimeValidationReview(item, runtimeSignals = []) {
  const requiredSignals = sdkRuntimeValidationRequiredSignals(item.kind);
  const presentSignals = unique((runtimeSignals || []).map((signal) => signal.signal).filter(Boolean));
  const missingSignals = requiredSignals.filter((signal) => !presentSignals.includes(signal));
  const signals = (runtimeSignals || []).map((signal) => ({
    signal: signal.signal || "",
    api: signal.api || "",
    topics: signal.topics || [],
    action: signal.action || "",
    evidence: signal.evidence || evidenceFor(signal.file, signal.line, signal.excerpt || signal.api || signal.signal)
  }));
  const issues = missingSignals.length === 0 ? [] : [{
    type: "sdk_runtime_validation_gap",
    dependency: item.dependency || "",
    kind: item.kind || "",
    matrixId: item.matrixId || "",
    vendor: item.vendor || "",
    requiredSignals,
    presentSignals,
    missingSignals,
    requiredPattern: sdkRuntimeValidationRequiredPattern(item.kind),
    signals,
    evidence: item.evidence || evidenceFor(item.file, item.line, item.dependency || item.vendor || item.kind),
    action: sdkRuntimeValidationGapAction(item.kind, missingSignals)
  }];
  return {
    ready: issues.length === 0,
    requiredSignals,
    presentSignals,
    missingSignals,
    signals,
    issues
  };
}

function sdkRuntimeValidationRequiredSignals(kind) {
  if (kind === "analytics") return ["analytics_event", "analytics_collection_toggle"];
  if (kind === "crash_reporting") return ["crash_exception_recording", "crash_collection_toggle"];
  if (kind === "ads") return ["ads_initialization", "ads_load", "ads_request_configuration"];
  return [];
}

function sdkRuntimeValidationRequiredPattern(kind) {
  if (kind === "analytics") return "one event logging signal plus one analytics collection control signal";
  if (kind === "crash_reporting") return "one exception recording signal plus one crash reporting collection control signal";
  if (kind === "ads") return "one ad SDK initialization signal plus one ad loading signal plus one ad request configuration or consent-control signal";
  return "SDK runtime usage and local control evidence";
}

function sdkRuntimeValidationGapAction(kind, missingSignals) {
  const missing = (missingSignals || []).join("、");
  if (kind === "analytics") return `补齐统计 SDK 本地运行时闭环证据：${missing}，并复核事件、采集开关、用户控制和鸿蒙侧替代方案`;
  if (kind === "crash_reporting") return `补齐崩溃诊断 SDK 本地运行时闭环证据：${missing}，并复核异常记录、上传开关、脱敏和告警交接`;
  if (kind === "ads") return `补齐广告 SDK 本地运行时闭环证据：${missing}，并复核初始化、广告加载、请求配置、同意态和无广告降级`;
  return `补齐 SDK 本地运行时闭环证据：${missing}`;
}

function sdkOperationalTitle(item) {
  if (item.kind === "analytics") return `${item.vendor || "统计 SDK"} 统计/埋点迁移交接清单`;
  if (item.kind === "crash_reporting") return `${item.vendor || "崩溃诊断 SDK"} 崩溃诊断迁移交接清单`;
  if (item.kind === "ads") return `${item.vendor || "广告 SDK"} 广告变现迁移交接清单`;
  return `${item.vendor || "SDK"} 迁移交接清单`;
}

function sdkOperationalOwner(kind) {
  if (kind === "analytics") return "数据/增长负责人 + 客户端负责人";
  if (kind === "crash_reporting") return "质量/运维负责人 + 客户端负责人";
  if (kind === "ads") return "商业化负责人 + 客户端负责人";
  return "客户端负责人";
}

function sdkOperationalChecklistItems(kind) {
  if (kind === "analytics") {
    return [
      "列出核心事件、用户属性、转化归因、自动采集开关和调试事件验证路径",
      "确认数据最小化、匿名/实名用户标识、设备标识、退出或关闭统计后的行为",
      "对齐鸿蒙侧统计方案、事件命名、参数 schema、采样策略和异常兜底",
      "把统计 SDK 供应商、用途、数据主题和共享方式写入第三方 SDK 披露材料"
    ];
  }
  if (kind === "crash_reporting") {
    return [
      "列出崩溃、ANR、非致命异常、自定义 key、用户标识和日志脱敏策略",
      "确认上传开关、离线缓存、采集范围、发布后告警负责人和问题归档路径",
      "对齐鸿蒙侧崩溃诊断替代方案、符号表/映射文件、复现记录和回归验收",
      "把崩溃诊断 SDK 供应商、用途、数据主题和共享方式写入第三方 SDK 披露材料"
    ];
  }
  if (kind === "ads") {
    return [
      "列出开屏、插屏、激励视频、信息流、横幅等广告位和无广告降级路径",
      "确认广告标识、个性化广告同意、归因、频控、收益结算和未授权时的展示策略",
      "对齐鸿蒙侧广告变现替代方案、广告素材审核、测试广告位和目标真机验收",
      "把广告 SDK 供应商、用途、广告标识、数据主题和共享方式写入第三方 SDK 披露材料"
    ];
  }
  return ["确认 SDK 用途、数据主题、替代方案、测试路径和第三方披露材料。"];
}

function sdkOperationalAcceptance(kind) {
  if (kind === "analytics") {
    return [
      "关键事件、参数 schema、用户控制开关和无埋点降级路径有本地复核记录",
      "第三方 SDK 披露材料覆盖 analytics、device_identifier、personal_information 和 third_party_sdk 主题"
    ];
  }
  if (kind === "crash_reporting") {
    return [
      "崩溃/异常采集、脱敏、关闭上传、告警交接和鸿蒙侧替代诊断方案有本地复核记录",
      "第三方 SDK 披露材料覆盖 crash_reporting、diagnostics、device_identifier 和 personal_information 主题"
    ];
  }
  if (kind === "ads") {
    return [
      "广告位、同意态、广告标识、无广告降级、收益结算和测试广告位有本地复核记录",
      "第三方 SDK 披露材料覆盖 ads、advertising_id、personal_information 和 third_party_sdk 主题"
    ];
  }
  return ["SDK 用途、替代方案、测试路径和披露材料有本地复核记录。"];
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

function buildAccountAuthValidationReview(scan, dependencyName = "") {
  const issues = (scan.accountAuthValidationIssues || []).filter((issue) => {
    if (!dependencyName) return true;
    return issue.dependency === dependencyName;
  });
  return {
    signals: (scan.accountAuthValidationSignals || []).map((item) => ({
      signal: item.signal || "",
      api: item.api || "",
      sourceLanguage: item.sourceLanguage || "",
      topics: item.topics || [],
      action: item.action || "",
      evidence: evidenceFor(item.file, item.line, item.excerpt || item.api || item.signal)
    })),
    issues: issues.map((issue) => ({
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
      evidence: evidenceFor(issue.evidence?.file, issue.evidence?.line, issue.evidence?.excerpt || issue.dependency || issue.callback?.host || issue.arktsApiUsage?.symbol || issue.arktsApiUsage?.module),
      action: issue.action || ""
    }))
  };
}

function projectStructureActions(scan, devecoIssues, entryFileIssues, buildLogIssues = []) {
  const actions = [];
  if (devecoIssues.length > 0) {
    actions.push("核对 build-profile.json5 的 modules[*].srcPath、真实模块目录和 module.json5 的 module.name");
  }
  if (buildLogIssues.length > 0) {
    actions.push("按 DevEco/Hvigor 构建日志首个失败分类修复后重新构建，并保存新的构建日志");
  }
  if (entryFileIssues.length > 0) {
    actions.push("补齐缺失 EntryAbility/Page ArkTS 文件，或修正 module.json5 与 profile 中的路径");
  }
  if ((scan.moduleConfigs || []).some((item) => item.type === "entry")) {
    actions.push("用 DevEco/Hvigor 构建并在目标真机复验入口 Ability 和 profile 页面路径");
  }
  if (actions.length === 0 && (scan.stacks || []).includes("HarmonyOS")) {
    actions.push("保留 DevEco/Hvigor 构建日志和真机启动记录，作为迁移验收证据");
  }
  return actions;
}

function buildAndroidComponents(scan) {
  return (scan.androidManifest?.components || []).map((item) => ({
    type: item.type,
    name: item.name,
    exported: item.exported || "",
    intentFilters: item.intentFilters || 0,
    reviewRequired: androidComponentReviewRequired(item),
    migrationRisk: androidComponentMigrationRisk(item),
    evidence: evidenceFor(item.file, item.line, item.name),
    migrationAction: androidComponentAction(item)
  }));
}

function buildAndroidDeepLinks(scan) {
  return (scan.androidDeepLinks || []).map((item) => ({
    componentType: item.componentType || "",
    componentName: item.componentName || "",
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
    migrationRisk: item.migrationRisk || androidDeepLinkMigrationRisk(item),
    evidence: evidenceFor(item.file, item.line, item.excerpt || item.host || item.scheme || item.componentName),
    validationReview: buildDeepLinkValidationReview(scan, item),
    migrationAction: item.migrationAction || androidDeepLinkAction(item)
  }));
}

function buildDeepLinkValidationReview(scan, deepLink = {}) {
  const issues = (scan.deepLinkValidationIssues || []).filter((issue) => {
    const links = issue.triggeringLinks || [];
    if (links.length === 0) return true;
    return links.some((link) => sameDeepLinkTarget(link, deepLink));
  });
  return {
    signals: (scan.deepLinkValidationSignals || []).map((item) => ({
      signal: item.signal || "",
      api: item.api || "",
      topics: item.topics || [],
      action: item.action || "",
      evidence: evidenceFor(item.file, item.line, item.excerpt || item.api || item.signal)
    })),
    issues: issues.map((issue) => ({
      type: issue.type || "",
      requiredSignals: issue.requiredSignals || [],
      requiredPattern: issue.requiredPattern || "",
      presentSignals: issue.presentSignals || [],
      signals: issue.signals || [],
      triggeringLinks: issue.triggeringLinks || [],
      evidence: evidenceFor(issue.evidence?.file, issue.evidence?.line, issue.evidence?.excerpt || "deep link validation evidence"),
      action: issue.action || ""
    }))
  };
}

function sameDeepLinkTarget(a, b) {
  return String(a.componentName || "") === String(b.componentName || "") &&
    String(a.scheme || "") === String(b.scheme || "") &&
    String(a.host || "") === String(b.host || "") &&
    String(a.path || "") === String(b.path || "") &&
    String(a.pathPrefix || "") === String(b.pathPrefix || "") &&
    String(a.pathPattern || "") === String(b.pathPattern || "");
}

function buildAndroidWebViewSignals(scan) {
  return (scan.androidWebViewSignals || []).map((item) => ({
    kind: item.kind || "",
    signal: item.signal || "",
    api: item.api || "",
    sourceLanguage: item.sourceLanguage || "",
    sourcePattern: item.sourcePattern || "",
    topics: item.topics || [],
    arktsApiUsage: item.details?.arktsApiUsage || null,
    migrationRisk: item.migrationRisk || androidWebViewMigrationRisk(item),
    evidence: evidenceFor(item.file, item.line, item.excerpt || item.api || item.signal),
    validationReview: buildWebViewValidationReview(scan, item),
    migrationAction: item.migrationAction || androidWebViewAction(item)
  }));
}

function buildWebViewValidationReview(scan, webViewSignal = {}) {
  const sourceLanguage = webViewSignal.sourceLanguage || webViewSignal.details?.sourceLanguage || "";
  const issues = (scan.webViewValidationIssues || []).filter((issue) => {
    if (sourceLanguage === "arkts") return issue.sourceLanguage === "arkts" && sameArktsWebViewTarget(issue, webViewSignal);
    if (sourceLanguage) return (issue.sourceLanguage || "android") === sourceLanguage;
    return (issue.sourceLanguage || "android") !== "arkts";
  });
  return {
    signals: (scan.webViewValidationSignals || []).map((item) => ({
      signal: item.signal || "",
      api: item.api || "",
      sourceLanguage: item.sourceLanguage || "",
      topics: item.topics || [],
      action: item.action || "",
      evidence: evidenceFor(item.file, item.line, item.excerpt || item.api || item.signal)
    })),
    issues: issues.map((issue) => ({
      type: issue.type || "",
      sourceLanguage: issue.sourceLanguage || "",
      arktsApiUsage: issue.arktsApiUsage || null,
      requiredSignals: issue.requiredSignals || [],
      requiredPattern: issue.requiredPattern || "",
      presentSignals: issue.presentSignals || [],
      signals: issue.signals || [],
      triggeringSignals: issue.triggeringSignals || [],
      evidence: evidenceFor(issue.evidence?.file, issue.evidence?.line, issue.evidence?.excerpt || issue.arktsApiUsage?.symbol || issue.arktsApiUsage?.module || "webview validation evidence"),
      action: issue.action || ""
    }))
  };
}

function sameArktsWebViewTarget(issue, webViewSignal) {
  const issueUsage = issue.arktsApiUsage || {};
  const signalUsage = webViewSignal.details?.arktsApiUsage || webViewSignal.arktsApiUsage || {};
  if (!issueUsage.file || !signalUsage.file) return true;
  return issueUsage.file === signalUsage.file && Number(issueUsage.line || 1) === Number(signalUsage.line || 1);
}

function buildAndroidLocationSignals(scan) {
  return (scan.androidLocationSignals || []).map((item) => ({
    kind: item.kind || "",
    signal: item.signal || "",
    api: item.api || "",
    name: item.name || "",
    sourceLanguage: item.sourceLanguage || "",
    sourcePattern: item.sourcePattern || "",
    permission: item.details?.permission || "",
    componentType: item.details?.componentType || "",
    foregroundServiceType: item.details?.foregroundServiceType || "",
    arktsApiUsage: item.details?.arktsApiUsage || null,
    topics: item.topics || [],
    migrationRisk: item.migrationRisk || androidLocationMigrationRisk(item),
    evidence: evidenceFor(item.file, item.line, item.excerpt || item.api || item.name || item.signal),
    validationReview: buildLocationValidationReview(scan, item),
    migrationAction: item.migrationAction || androidLocationAction(item)
  }));
}

function buildLocationValidationReview(scan, locationSignal = {}) {
  const sourceLanguage = locationSignal.sourceLanguage || locationSignal.details?.sourceLanguage || "";
  const issues = (scan.locationValidationIssues || []).filter((issue) => {
    if (sourceLanguage === "arkts") return issue.sourceLanguage === "arkts" && sameArktsLocationTarget(issue, locationSignal);
    if (sourceLanguage) return (issue.sourceLanguage || "android") === sourceLanguage;
    if ((issue.sourceLanguage || "android") === "arkts") return false;
    const triggers = issue.triggeringSignals || [];
    if (triggers.length === 0) return true;
    return triggers.some((trigger) => sameLocationTarget(trigger, locationSignal));
  });
  return {
    signals: (scan.locationValidationSignals || [])
      .filter((item) => {
        if (sourceLanguage === "arkts") return item.sourceLanguage === "arkts";
        if (sourceLanguage) return (item.sourceLanguage || "android") === sourceLanguage;
        return (item.sourceLanguage || "android") !== "arkts";
      })
      .map((item) => ({
      signal: item.signal || "",
      api: item.api || "",
      sourceLanguage: item.sourceLanguage || "",
      topics: item.topics || [],
      action: item.action || "",
      evidence: evidenceFor(item.file, item.line, item.excerpt || item.api || item.signal)
    })),
    issues: issues.map((issue) => ({
      type: issue.type || "",
      sourceLanguage: issue.sourceLanguage || "",
      arktsApiUsage: issue.arktsApiUsage || null,
      requiredSignals: issue.requiredSignals || [],
      requiredPattern: issue.requiredPattern || "",
      presentSignals: issue.presentSignals || [],
      signals: issue.signals || [],
      triggeringSignals: issue.triggeringSignals || [],
      evidence: evidenceFor(issue.evidence?.file, issue.evidence?.line, issue.evidence?.excerpt || "location validation evidence"),
      action: issue.action || ""
    }))
  };
}

function sameArktsLocationTarget(issue, locationSignal) {
  const issueUsage = issue.arktsApiUsage || {};
  const signalUsage = locationSignal.details?.arktsApiUsage || locationSignal.arktsApiUsage || {};
  if (!issueUsage.file || !signalUsage.file) return true;
  return issueUsage.file === signalUsage.file && Number(issueUsage.line || 1) === Number(signalUsage.line || 1);
}

function sameLocationTarget(a, b) {
  return String(a.kind || "") === String(b.kind || "") &&
    String(a.signal || "") === String(b.signal || "") &&
    String(a.api || "") === String(b.api || "") &&
    String(a.name || "") === String(b.name || "") &&
    String(a.file || "") === String(b.evidence?.file || b.file || "") &&
    Number(a.line || 1) === Number(b.evidence?.line || b.line || 1);
}

function buildAndroidMapSignals(scan) {
  return (scan.androidMapSignals || []).map((item) => ({
    kind: item.kind || "",
    signal: item.signal || "",
    api: item.api || "",
    name: item.name || "",
    sourcePattern: item.sourcePattern || "",
    dependency: item.details?.dependency || "",
    vendor: item.details?.vendor || "",
    matrixId: item.details?.matrixId || "",
    riskKind: item.details?.riskKind || "",
    topics: item.topics || [],
    migrationRisk: item.migrationRisk || androidMapMigrationRisk(item),
    evidence: evidenceFor(item.file, item.line, item.excerpt || item.api || item.name || item.signal),
    validationReview: buildMapValidationReview(scan, item),
    migrationAction: item.migrationAction || androidMapAction(item)
  }));
}

function buildMapValidationReview(scan, mapSignal = {}) {
  const issues = (scan.mapValidationIssues || []).filter((issue) => {
    const triggers = issue.triggeringSignals || [];
    if (triggers.length === 0) return true;
    return triggers.some((trigger) => sameMapTarget(trigger, mapSignal));
  });
  return {
    signals: (scan.mapValidationSignals || []).map((item) => ({
      signal: item.signal || "",
      api: item.api || "",
      topics: item.topics || [],
      action: item.action || "",
      evidence: evidenceFor(item.file, item.line, item.excerpt || item.api || item.signal)
    })),
    issues: issues.map((issue) => ({
      type: issue.type || "",
      requiredSignals: issue.requiredSignals || [],
      requiredPattern: issue.requiredPattern || "",
      presentSignals: issue.presentSignals || [],
      signals: issue.signals || [],
      triggeringSignals: issue.triggeringSignals || [],
      evidence: evidenceFor(issue.evidence?.file, issue.evidence?.line, issue.evidence?.excerpt || "map validation evidence"),
      action: issue.action || ""
    }))
  };
}

function sameMapTarget(a, b) {
  return String(a.kind || "") === String(b.kind || "") &&
    String(a.signal || "") === String(b.signal || "") &&
    String(a.api || "") === String(b.api || "") &&
    String(a.name || "") === String(b.name || "") &&
    String(a.file || "") === String(b.evidence?.file || b.file || "") &&
    Number(a.line || 1) === Number(b.evidence?.line || b.line || 1);
}

function buildAndroidShareIntents(scan) {
  return (scan.androidShareIntents || []).map((item) => ({
    kind: item.kind || "",
    componentType: item.componentType || "",
    componentName: item.componentName || "",
    exported: item.exported || "",
    action: item.action || "",
    actions: item.actions || [],
    categories: item.categories || [],
    mimeType: item.mimeType || "",
    sourcePattern: item.sourcePattern || "",
    usesFileProvider: Boolean(item.usesFileProvider),
    grantsReadPermission: Boolean(item.grantsReadPermission),
    migrationRisk: item.migrationRisk || androidShareIntentRisk(item),
    evidence: evidenceFor(item.file, item.line, item.excerpt || item.mimeType || item.action || item.sourcePattern),
    validationReview: buildShareIntentValidationReview(scan, item),
    migrationAction: item.migrationAction || androidShareIntentAction(item)
  }));
}

function buildShareIntentValidationReview(scan, shareIntent = {}) {
  const issues = (scan.shareIntentValidationIssues || []).filter((issue) => {
    const triggers = issue.triggeringSignals || [];
    if (triggers.length === 0) return true;
    return triggers.some((trigger) => sameShareIntentTarget(trigger, shareIntent));
  });
  return {
    signals: (scan.shareIntentValidationSignals || []).map((item) => ({
      signal: item.signal || "",
      api: item.api || "",
      topics: item.topics || [],
      action: item.action || "",
      evidence: evidenceFor(item.file, item.line, item.excerpt || item.api || item.signal)
    })),
    issues: issues.map((issue) => ({
      type: issue.type || "",
      requiredSignals: issue.requiredSignals || [],
      requiredPattern: issue.requiredPattern || "",
      presentSignals: issue.presentSignals || [],
      signals: issue.signals || [],
      triggeringSignals: issue.triggeringSignals || [],
      evidence: evidenceFor(issue.evidence?.file, issue.evidence?.line, issue.evidence?.excerpt || "share intent validation evidence"),
      action: issue.action || ""
    }))
  };
}

function sameShareIntentTarget(a, b) {
  return String(a.kind || "") === String(b.kind || "") &&
    String(a.componentName || "") === String(b.componentName || "") &&
    String(a.action || "") === String(b.action || "") &&
    String(a.mimeType || "") === String(b.mimeType || "") &&
    String(a.sourcePattern || "") === String(b.sourcePattern || "") &&
    String(a.file || "") === String(b.evidence?.file || b.file || "") &&
    Number(a.line || 1) === Number(b.evidence?.line || b.line || 1);
}

function buildAndroidNotificationSignals(scan) {
  return (scan.androidNotificationSignals || []).map((item) => ({
    kind: item.kind,
    signal: item.signal,
    name: item.name,
    sourceLanguage: item.sourceLanguage || "",
    componentType: item.details?.componentType || "",
    permission: item.details?.permission || "",
    dependency: item.details?.dependency || "",
    vendor: item.details?.vendor || "",
    riskKind: item.details?.riskKind || "",
    topics: item.details?.topics || [],
    arktsApiUsage: item.details?.arktsApiUsage || null,
    migrationRisk: item.migrationRisk || androidNotificationMigrationRisk(item),
    evidence: evidenceFor(item.file, item.line, item.excerpt || item.name),
    validationReview: buildNotificationPushValidationReview(scan, item),
    migrationAction: item.migrationAction || androidNotificationAction(item)
  }));
}

function buildNotificationPushValidationReview(scan, notificationSignal = {}) {
  const dependency = notificationSignal.kind === "dependency"
    ? (notificationSignal.details?.dependency || notificationSignal.name || "")
    : "";
  const componentName = notificationSignal.kind === "component" ? (notificationSignal.name || "") : "";
  const permission = notificationSignal.kind === "permission" ? (notificationSignal.name || "") : "";
  const sourceLanguage = notificationSignal.sourceLanguage || notificationSignal.details?.sourceLanguage || "";
  const issues = (scan.notificationPushValidationIssues || []).filter((issue) => {
    if (sourceLanguage === "arkts") return issue.sourceLanguage === "arkts" && sameArktsNotificationTarget(issue, notificationSignal);
    if (sourceLanguage) return issue.sourceLanguage === sourceLanguage;
    if (dependency) return issue.dependency === dependency;
    if (componentName) return issue.component?.name === componentName;
    if (permission) return issue.permission === permission;
    return true;
  });
  return {
    signals: (scan.notificationPushValidationSignals || []).map((item) => ({
      signal: item.signal || "",
      api: item.api || "",
      sourceLanguage: item.sourceLanguage || "",
      topics: item.topics || [],
      action: item.action || "",
      evidence: evidenceFor(item.file, item.line, item.excerpt || item.api || item.signal)
    })),
    issues: issues.map((issue) => ({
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
      evidence: evidenceFor(issue.evidence?.file, issue.evidence?.line, issue.evidence?.excerpt || issue.dependency || issue.component?.name || issue.permission || issue.arktsApiUsage?.symbol || issue.arktsApiUsage?.module),
      action: issue.action || ""
    }))
  };
}

function sameArktsNotificationTarget(issue, notificationSignal) {
  const issueUsage = issue.arktsApiUsage || {};
  const signalUsage = notificationSignal.details?.arktsApiUsage || notificationSignal.arktsApiUsage || {};
  if (!issueUsage.file || !signalUsage.file) return true;
  return issueUsage.file === signalUsage.file && Number(issueUsage.line || 1) === Number(signalUsage.line || 1);
}

function buildAndroidProviderBoundaries(scan) {
  return (scan.androidProviderBoundaries || []).map((item) => ({
    name: item.name,
    authorities: item.authorities || "",
    exported: item.exported || "",
    readPermission: item.readPermission || "",
    writePermission: item.writePermission || "",
    grantUriPermissions: item.grantUriPermissions || "",
    grantUriPermissionCount: item.grantUriPermissionCount || 0,
    pathPermissionCount: item.pathPermissionCount || 0,
    migrationRisk: item.migrationRisk || androidProviderMigrationRisk(item),
    evidence: evidenceFor(item.file, item.line, item.excerpt || item.name),
    migrationAction: item.migrationAction || androidProviderAction(item)
  }));
}

function buildAndroidBackgroundTaskSignals(scan) {
  return (scan.androidBackgroundTaskSignals || []).map((item) => ({
    kind: item.kind,
    signal: item.signal,
    api: item.api || "",
    name: item.name,
    permission: item.permission || item.details?.permission || "",
    action: item.action || "",
    componentType: item.componentType || item.details?.componentType || "",
    componentName: item.componentName || item.details?.componentName || "",
    exported: item.exported || item.details?.exported || "",
    foregroundServiceType: item.foregroundServiceType || item.details?.foregroundServiceType || "",
    dependency: item.details?.dependency || "",
    vendor: item.details?.vendor || "",
    sourcePattern: item.sourcePattern || "",
    topics: item.topics || item.details?.topics || [],
    migrationRisk: item.migrationRisk || "background_task_scheduling",
    evidence: evidenceFor(item.file, item.line, item.excerpt || item.name || item.api),
    validationReview: buildBackgroundTaskValidationReview(scan, item),
    migrationAction: item.migrationAction || "建立后台任务调度迁移清单，覆盖 WorkManager、AlarmManager、JobScheduler、前台服务、开机重建、省电策略和真机长时验证。"
  }));
}

function buildBackgroundTaskValidationReview(scan, backgroundSignal = {}) {
  const issues = (scan.backgroundTaskValidationIssues || []).filter((issue) => {
    const triggers = issue.triggeringSignals || [];
    if (triggers.length === 0) return true;
    return triggers.some((trigger) => sameBackgroundTaskTarget(trigger, backgroundSignal));
  });
  return {
    signals: (scan.backgroundTaskValidationSignals || []).map((item) => ({
      signal: item.signal || "",
      api: item.api || "",
      topics: item.topics || [],
      action: item.action || "",
      evidence: evidenceFor(item.file, item.line, item.excerpt || item.api || item.signal)
    })),
    issues: issues.map((issue) => ({
      type: issue.type || "",
      requiredSignals: issue.requiredSignals || [],
      requiredPattern: issue.requiredPattern || "",
      presentSignals: issue.presentSignals || [],
      signals: issue.signals || [],
      triggeringSignals: issue.triggeringSignals || [],
      evidence: evidenceFor(issue.evidence?.file, issue.evidence?.line, issue.evidence?.excerpt || "background task validation evidence"),
      action: issue.action || ""
    }))
  };
}

function sameBackgroundTaskTarget(a, b) {
  return String(a.kind || "") === String(b.kind || "") &&
    String(a.signal || "") === String(b.signal || "") &&
    String(a.api || "") === String(b.api || "") &&
    String(a.name || "") === String(b.name || "") &&
    String(a.permission || "") === String(b.permission || b.details?.permission || "") &&
    String(a.componentName || "") === String(b.componentName || b.details?.componentName || "") &&
    String(a.file || "") === String(b.evidence?.file || b.file || "") &&
    Number(a.line || 1) === Number(b.evidence?.line || b.line || 1);
}

function buildAndroidStorageSignals(scan) {
  return (scan.androidStorageSignals || []).map((item) => ({
    kind: item.kind,
    signal: item.signal,
    name: item.name,
    sourceLanguage: item.sourceLanguage || "",
    arktsApiUsage: item.details?.arktsApiUsage || null,
    permission: item.details?.permission || "",
    provider: item.details?.provider || "",
    dependency: item.details?.dependency || "",
    vendor: item.details?.vendor || "",
    authorities: item.details?.authorities || "",
    topics: item.topics || item.details?.topics || [],
    migrationRisk: item.migrationRisk || androidStorageMigrationRisk(item),
    evidence: evidenceFor(item.file, item.line, item.excerpt || item.name),
    validationReview: buildStorageFileValidationReview(scan, item),
    migrationAction: item.migrationAction || androidStorageAction(item)
  }));
}

function buildStorageFileValidationReview(scan, storageSignal = {}) {
  const sourceLanguage = storageSignal.sourceLanguage || storageSignal.details?.sourceLanguage || "";
  const issues = (scan.storageFileValidationIssues || []).filter((issue) => {
    if (sourceLanguage === "arkts") return issue.sourceLanguage === "arkts" && sameArktsStorageFileTarget(issue, storageSignal);
    if (sourceLanguage) return (issue.sourceLanguage || "android") === sourceLanguage;
    if ((issue.sourceLanguage || "android") === "arkts") return false;
    const triggers = issue.triggeringSignals || [];
    if (triggers.length === 0) return true;
    return triggers.some((trigger) => sameStorageFileTarget(trigger, storageSignal));
  });
  return {
    signals: (scan.storageFileValidationSignals || []).filter((item) => {
      if (sourceLanguage === "arkts") return item.sourceLanguage === "arkts";
      if (sourceLanguage) return (item.sourceLanguage || "android") === sourceLanguage;
      return (item.sourceLanguage || "android") !== "arkts";
    }).map((item) => ({
      signal: item.signal || "",
      api: item.api || "",
      sourceLanguage: item.sourceLanguage || "",
      topics: item.topics || [],
      action: item.action || "",
      evidence: evidenceFor(item.file, item.line, item.excerpt || item.api || item.signal)
    })),
    issues: issues.map((issue) => ({
      type: issue.type || "",
      sourceLanguage: issue.sourceLanguage || "",
      arktsApiUsage: issue.arktsApiUsage || null,
      requiredSignals: issue.requiredSignals || [],
      requiredPattern: issue.requiredPattern || "",
      presentSignals: issue.presentSignals || [],
      signals: issue.signals || [],
      triggeringSignals: issue.triggeringSignals || [],
      evidence: evidenceFor(issue.evidence?.file, issue.evidence?.line, issue.evidence?.excerpt || issue.arktsApiUsage?.symbol || issue.arktsApiUsage?.module || "storage file validation evidence"),
      action: issue.action || ""
    }))
  };
}

function sameArktsStorageFileTarget(issue, storageSignal) {
  const issueUsage = issue.arktsApiUsage || {};
  const signalUsage = storageSignal.details?.arktsApiUsage || storageSignal.arktsApiUsage || {};
  if (!issueUsage.file || !signalUsage.file) return true;
  return issueUsage.file === signalUsage.file && Number(issueUsage.line || 1) === Number(signalUsage.line || 1);
}

function sameStorageFileTarget(a, b) {
  return String(a.sourceLanguage || "") === String(b.sourceLanguage || "") &&
    String(a.kind || "") === String(b.kind || "") &&
    String(a.signal || "") === String(b.signal || "") &&
    String(a.name || "") === String(b.name || "") &&
    String(a.file || "") === String(b.evidence?.file || b.file || "") &&
    Number(a.line || 1) === Number(b.evidence?.line || b.line || 1);
}

function buildAndroidMediaSignals(scan) {
  return (scan.androidMediaSignals || []).map((item) => ({
    kind: item.kind,
    signal: item.signal,
    api: item.api || "",
    name: item.name,
    sourceLanguage: item.sourceLanguage || "",
    arktsApiUsage: item.details?.arktsApiUsage || null,
    action: item.action || "",
    componentType: item.componentType || "",
    componentName: item.componentName || "",
    permission: item.details?.permission || "",
    dependency: item.details?.dependency || "",
    vendor: item.details?.vendor || "",
    mimeType: item.mimeType || "",
    sourcePattern: item.sourcePattern || "",
    topics: item.topics || item.details?.topics || [],
    migrationRisk: item.migrationRisk || "media_capture_picker",
    evidence: evidenceFor(item.file, item.line, item.excerpt || item.name || item.api),
    validationReview: buildMediaPickerValidationReview(scan, item),
    migrationAction: item.migrationAction || "建立相机/相册/媒体选择迁移清单，覆盖权限、Picker、拍摄、URI、元数据、取消和真机兼容。"
  }));
}

function buildMediaPickerValidationReview(scan, mediaSignal = {}) {
  const sourceLanguage = mediaSignal.sourceLanguage === "arkts" ? "arkts" : "android";
  const issues = (scan.mediaPickerValidationIssues || []).filter((issue) => {
    const triggers = issue.triggeringSignals || [];
    if (triggers.length === 0) return true;
    return triggers.some((trigger) => sameMediaPickerTarget(trigger, mediaSignal));
  });
  return {
    signals: (scan.mediaPickerValidationSignals || []).filter((item) => (item.sourceLanguage === "arkts" ? "arkts" : "android") === sourceLanguage).map((item) => ({
      signal: item.signal || "",
      api: item.api || "",
      sourceLanguage: item.sourceLanguage || "android",
      topics: item.topics || [],
      action: item.action || "",
      evidence: evidenceFor(item.file, item.line, item.excerpt || item.api || item.signal)
    })),
    issues: issues.map((issue) => ({
      type: issue.type || "",
      sourceLanguage: issue.sourceLanguage || "android",
      arktsApiUsage: issue.arktsApiUsage || null,
      requiredSignals: issue.requiredSignals || [],
      requiredPattern: issue.requiredPattern || "",
      presentSignals: issue.presentSignals || [],
      signals: issue.signals || [],
      triggeringSignals: issue.triggeringSignals || [],
      evidence: evidenceFor(issue.evidence?.file, issue.evidence?.line, issue.evidence?.excerpt || "media picker validation evidence"),
      action: issue.action || ""
    }))
  };
}

function sameMediaPickerTarget(a, b) {
  return String(a.sourceLanguage || "android") === String(b.sourceLanguage || "android") &&
    String(a.kind || "") === String(b.kind || "") &&
    String(a.signal || "") === String(b.signal || "") &&
    String(a.api || "") === String(b.api || "") &&
    String(a.name || "") === String(b.name || "") &&
    String(a.file || "") === String(b.evidence?.file || b.file || "") &&
    Number(a.line || 1) === Number(b.evidence?.line || b.line || 1);
}

function buildAudioMicrophoneSignals(scan) {
  return (scan.audioMicrophoneSignals || []).map((item) => ({
    kind: item.kind || "",
    signal: item.signal || "",
    api: item.api || "",
    name: item.name || "",
    sourceLanguage: item.sourceLanguage || "arkts",
    arktsApiUsage: item.details?.arktsApiUsage || null,
    sourcePattern: item.sourcePattern || "",
    topics: item.topics || item.details?.topics || [],
    migrationRisk: item.migrationRisk || "arkts_audio_microphone_api",
    evidence: evidenceFor(item.file, item.line, item.excerpt || item.name || item.api),
    validationReview: buildAudioMicrophoneValidationReview(scan, item),
    migrationAction: item.migrationAction || "建立 ArkTS 音频/麦克风复核清单，覆盖权限、录音开始/停止、资源释放、异常恢复、隐私提示和目标真机矩阵。"
  }));
}

function buildAudioMicrophoneValidationReview(scan, audioSignal = {}) {
  const sourceLanguage = audioSignal.sourceLanguage === "arkts" ? "arkts" : "unknown";
  const issues = (scan.audioMicrophoneValidationIssues || []).filter((issue) => {
    if (sourceLanguage !== "arkts") return false;
    const triggers = issue.triggeringSignals || [];
    if (triggers.length === 0) return true;
    return triggers.some((trigger) => sameAudioMicrophoneTarget(trigger, audioSignal));
  });
  return {
    signals: (scan.audioMicrophoneValidationSignals || [])
      .filter((item) => (item.sourceLanguage === "arkts" ? "arkts" : "unknown") === sourceLanguage)
      .map((item) => ({
        signal: item.signal || "",
        api: item.api || "",
        sourceLanguage: item.sourceLanguage || "arkts",
        topics: item.topics || [],
        action: item.action || "",
        evidence: evidenceFor(item.file, item.line, item.excerpt || item.api || item.signal)
      })),
    issues: issues.map((issue) => ({
      type: issue.type || "",
      sourceLanguage: issue.sourceLanguage || "arkts",
      arktsApiUsage: issue.arktsApiUsage || null,
      requiredSignals: issue.requiredSignals || [],
      requiredPattern: issue.requiredPattern || "",
      presentSignals: issue.presentSignals || [],
      signals: issue.signals || [],
      triggeringSignals: issue.triggeringSignals || [],
      evidence: evidenceFor(issue.evidence?.file, issue.evidence?.line, issue.evidence?.excerpt || "audio microphone validation evidence"),
      action: issue.action || ""
    }))
  };
}

function sameAudioMicrophoneTarget(a, b) {
  return String(a.sourceLanguage || "arkts") === String(b.sourceLanguage || "arkts") &&
    String(a.kind || "") === String(b.kind || "") &&
    String(a.signal || "") === String(b.signal || "") &&
    String(a.api || "") === String(b.api || "") &&
    String(a.name || "") === String(b.name || "") &&
    String(a.file || "") === String(b.evidence?.file || b.file || "") &&
    Number(a.line || 1) === Number(b.evidence?.line || b.line || 1);
}

function buildAndroidDeviceCapabilitySignals(scan) {
  return (scan.androidDeviceCapabilitySignals || []).map((item) => ({
    kind: item.kind,
    signal: item.signal,
    api: item.api || "",
    name: item.name,
    sourceLanguage: item.sourceLanguage || "android",
    permission: item.details?.permission || "",
    feature: item.details?.feature || "",
    required: item.details?.required || "",
    dependency: item.details?.dependency || "",
    vendor: item.details?.vendor || "",
    sourcePattern: item.sourcePattern || "",
    topics: item.topics || item.details?.topics || [],
    arktsApiUsage: item.details?.arktsApiUsage || null,
    migrationRisk: item.migrationRisk || "device_capability_runtime",
    evidence: evidenceFor(item.file, item.line, item.excerpt || item.name || item.api),
    validationReview: buildDeviceCapabilityValidationReview(scan, item),
    migrationAction: item.migrationAction || "建立蓝牙/BLE/NFC/扫码设备能力迁移清单，覆盖权限、硬件能力、SDK 替代、异常降级和目标真机/外设验证。"
  }));
}

function buildDeviceCapabilityValidationReview(scan, deviceSignal = {}) {
  const targetLanguage = deviceSignal.sourceLanguage || "android";
  const issues = (scan.deviceCapabilityValidationIssues || []).filter((issue) => {
    if ((issue.sourceLanguage || "android") !== targetLanguage) return false;
    const triggers = issue.triggeringSignals || [];
    if (triggers.length === 0) return true;
    return triggers.some((trigger) => sameDeviceCapabilityTarget(trigger, deviceSignal));
  });
  return {
    signals: (scan.deviceCapabilityValidationSignals || [])
      .filter((item) => (item.sourceLanguage || "android") === targetLanguage)
      .map((item) => ({
      signal: item.signal || "",
      api: item.api || "",
      sourceLanguage: item.sourceLanguage || "android",
      topics: item.topics || [],
      action: item.action || "",
      evidence: evidenceFor(item.file, item.line, item.excerpt || item.api || item.signal)
    })),
    issues: issues.map((issue) => ({
      type: issue.type || "",
      requiredSignals: issue.requiredSignals || [],
      requiredPattern: issue.requiredPattern || "",
      sourceLanguage: issue.sourceLanguage || "android",
      arktsApiUsage: issue.arktsApiUsage || null,
      presentSignals: issue.presentSignals || [],
      signals: issue.signals || [],
      triggeringSignals: issue.triggeringSignals || [],
      evidence: evidenceFor(issue.evidence?.file, issue.evidence?.line, issue.evidence?.excerpt || "device capability validation evidence"),
      action: issue.action || ""
    }))
  };
}

function sameNetworkRequestTarget(a, b) {
  return String(a.kind || "") === String(b.kind || "") &&
    String(a.signal || "") === String(b.signal || "") &&
    String(a.api || "") === String(b.api || "") &&
    String(a.name || "") === String(b.name || "") &&
    String(a.file || "") === String(b.evidence?.file || b.file || "") &&
    Number(a.line || 1) === Number(b.evidence?.line || b.line || 1);
}

function buildNetworkRequestSignals(scan) {
  return (scan.networkRequestSignals || []).map((item) => {
    const sourceLanguage = item.sourceLanguage || "arkts";
    const arktsApiUsage = item.details?.arktsApiUsage || null;
    const permissionTarget = arktsApiUsage || {
      category: "network",
      module: item.name || item.api || "",
      symbol: item.name || item.api || "",
      excerpt: item.excerpt || item.name || item.api || ""
    };
    return {
      kind: item.kind || "",
      signal: item.signal || "",
      api: item.api || "",
      name: item.name || "",
      sourceLanguage,
      arktsApiUsage,
      sourcePattern: item.sourcePattern || "",
      topics: item.topics || item.details?.topics || [],
      migrationRisk: item.migrationRisk || "arkts_network_request_api",
      evidence: evidenceFor(item.file, item.line, item.excerpt || item.name || item.api),
      permissionReview: sourceLanguage === "arkts" ? arktsPermissionReview(permissionTarget, scan) : null,
      validationReview: buildNetworkRequestValidationReview(scan, item),
      migrationAction: item.migrationAction || "建立 ArkTS 网络请求复核清单，覆盖响应处理、错误/超时恢复、资源销毁、HTTPS/域名治理、上传下载和弱网真机矩阵。"
    };
  });
}

function buildNetworkRequestValidationReview(scan, networkSignal = {}) {
  const sourceLanguage = networkSignal.sourceLanguage === "arkts" ? "arkts" : "unknown";
  const issues = (scan.networkRequestValidationIssues || []).filter((issue) => {
    if (sourceLanguage !== "arkts") return false;
    const triggers = issue.triggeringSignals || [];
    if (triggers.length === 0) return true;
    return triggers.some((trigger) => sameNetworkRequestTarget(trigger, networkSignal));
  });
  return {
    signals: (scan.networkRequestValidationSignals || [])
      .filter((item) => (item.sourceLanguage === "arkts" ? "arkts" : "unknown") === sourceLanguage)
      .map((item) => ({
        signal: item.signal || "",
        api: item.api || "",
        sourceLanguage: item.sourceLanguage || "arkts",
        topics: item.topics || [],
        action: item.action || "",
        evidence: evidenceFor(item.file, item.line, item.excerpt || item.api || item.signal)
      })),
    issues: issues.map((issue) => ({
      type: issue.type || "",
      sourceLanguage: issue.sourceLanguage || "arkts",
      arktsApiUsage: issue.arktsApiUsage || null,
      requiredSignals: issue.requiredSignals || [],
      requiredPattern: issue.requiredPattern || "",
      presentSignals: issue.presentSignals || [],
      signals: issue.signals || [],
      triggeringSignals: issue.triggeringSignals || [],
      evidence: issue.evidence || null,
      action: issue.action || ""
    }))
  };
}

function sameDeviceCapabilityTarget(a, b) {
  return String(a.sourceLanguage || "android") === String(b.sourceLanguage || "android") &&
    String(a.kind || "") === String(b.kind || "") &&
    String(a.signal || "") === String(b.signal || "") &&
    String(a.api || "") === String(b.api || "") &&
    String(a.name || "") === String(b.name || "") &&
    String(a.file || "") === String(b.evidence?.file || b.file || "") &&
    Number(a.line || 1) === Number(b.evidence?.line || b.line || 1);
}

function buildAndroidSecuritySignals(scan) {
  return (scan.androidSecuritySignals || []).map((item) => ({
    kind: item.kind,
    signal: item.signal,
    api: item.api || "",
    name: item.name,
    permission: item.details?.permission || "",
    dependency: item.details?.dependency || "",
    vendor: item.details?.vendor || "",
    sourcePattern: item.sourcePattern || "",
    topics: item.topics || item.details?.topics || [],
    migrationRisk: item.migrationRisk || "security_auth_storage",
    evidence: evidenceFor(item.file, item.line, item.excerpt || item.name || item.api),
    validationReview: buildSecurityAuthValidationReview(scan, item),
    migrationAction: item.migrationAction || "建立生物认证、Keystore 和加密存储迁移清单，覆盖权限、认证回调、密钥生成/失效、安全存储、算法兼容和真机验证。"
  }));
}

function buildSecurityAuthValidationReview(scan, securitySignal = {}) {
  const issues = (scan.securityAuthValidationIssues || []).filter((issue) => {
    const triggers = issue.triggeringSignals || [];
    if (triggers.length === 0) return true;
    return triggers.some((trigger) => sameSecurityAuthTarget(trigger, securitySignal));
  });
  return {
    signals: (scan.securityAuthValidationSignals || []).map((item) => ({
      signal: item.signal || "",
      api: item.api || "",
      topics: item.topics || [],
      action: item.action || "",
      evidence: evidenceFor(item.file, item.line, item.excerpt || item.api || item.signal)
    })),
    issues: issues.map((issue) => ({
      type: issue.type || "",
      requiredSignals: issue.requiredSignals || [],
      requiredPattern: issue.requiredPattern || "",
      presentSignals: issue.presentSignals || [],
      signals: issue.signals || [],
      triggeringSignals: issue.triggeringSignals || [],
      evidence: evidenceFor(issue.evidence?.file, issue.evidence?.line, issue.evidence?.excerpt || "security auth validation evidence"),
      action: issue.action || ""
    }))
  };
}

function sameSecurityAuthTarget(a, b) {
  return String(a.kind || "") === String(b.kind || "") &&
    String(a.signal || "") === String(b.signal || "") &&
    String(a.api || "") === String(b.api || "") &&
    String(a.name || "") === String(b.name || "") &&
    String(a.file || "") === String(b.evidence?.file || b.file || "") &&
    Number(a.line || 1) === Number(b.evidence?.line || b.line || 1);
}

function buildAndroidValidationTasks(inputs) {
  const tasks = [];
  const byId = new Map();
  for (const group of androidValidationTaskGroups(inputs)) {
    for (const item of group.items || []) {
      const validationReview = item[group.validationReviewKey || "validationReview"];
      for (const issue of validationReview?.issues || []) {
        const taskId = androidValidationTaskId(group, item, issue);
        let task = byId.get(taskId);
        if (!task) {
          task = androidValidationTaskFromIssue(group, item, issue, taskId);
          byId.set(taskId, task);
          tasks.push(task);
        }
        const sourceRef = evidenceRef(item.evidence || issue.evidence);
        if (sourceRef) task.sourceItemRefs.push(sourceRef);
        task.triggeringEvidenceRefs.push(...androidValidationTriggerRefs(issue));
      }
    }
  }
  return tasks.map((task, index) => ({
    ...task,
    rank: index + 1,
    sourceItemRefs: unique(task.sourceItemRefs),
    triggeringEvidenceRefs: unique(task.triggeringEvidenceRefs)
  }));
}

function androidValidationTaskGroups(inputs) {
  return [
    {
      key: "sdk_runtime",
      label: "SDK 运行时闭环",
      items: inputs.sdkOperationalChecklist,
      validationReviewKey: "runtimeValidationReview",
      ownerRole: "客户端负责人 + 数据/质量/商业化负责人 + QA",
      priority: "P1",
      testMatrix: ["SDK 初始化/采集开关", "核心 API 触发路径", "同意态、关闭上传或无广告降级"]
    },
    {
      key: "iap",
      label: "IAP/订阅",
      items: inputs.commercialChecklist,
      ownerRole: "商业化负责人 + 服务端负责人 + QA",
      priority: "P0",
      testMatrix: ["IAP 沙盒购买/取消/退款/恢复购买", "票据服务端校验", "弱网、重复回调和权益发放"]
    },
    {
      key: "account_auth",
      label: "账号登录/OAuth",
      items: inputs.accountAuthChecklist,
      ownerRole: "账号负责人 + 服务端负责人 + QA",
      priority: "P0",
      testMatrix: ["登录/取消/失败/退出/撤销授权", "token 刷新与服务端校验", "OAuth/SSO 回跳和多设备会话"]
    },
    {
      key: "deep_link",
      label: "Deep Link/App Links",
      items: inputs.androidDeepLinks,
      ownerRole: "客户端路由负责人 + QA",
      priority: "P0",
      testMatrix: ["外部唤起", "OAuth/支付回跳", "非法 scheme/host/path 和兜底页"]
    },
    {
      key: "webview",
      label: "WebView/JSBridge",
      items: inputs.androidWebViewSignals,
      ownerRole: "Web 容器负责人 + 安全负责人 + QA",
      priority: "P0",
      testMatrix: ["导航 allowlist", "JSBridge 入参校验", "文件上传/下载/cookie/session/错误恢复"]
    },
    {
      key: "map_sdk",
      label: "地图 SDK/MapView",
      items: inputs.androidMapSignals,
      ownerRole: "地图功能负责人 + QA",
      priority: "P1",
      testMatrix: ["地图加载/空白地图兜底", "Marker/Overlay 和 Camera/Viewport", "弱网、离线、无地图服务和目标真机矩阵"]
    },
    {
      key: "location",
      label: "定位",
      items: inputs.androidLocationSignals,
      ownerRole: "定位功能负责人 + QA",
      priority: "P1",
      testMatrix: ["前后台定位", "精确/粗略/拒绝授权降级", "地理围栏、弱网和耗电回归"]
    },
    {
      key: "share_intent",
      label: "分享/系统 Intent",
      items: inputs.androidShareIntents,
      ownerRole: "分享链路负责人 + QA",
      priority: "P1",
      testMatrix: ["无接收端/取消/失败", "入站 payload 解析", "URI 授权生命周期和 MIME/大小校验"]
    },
    {
      key: "notification_push",
      label: "通知/推送",
      items: inputs.androidNotificationSignals,
      ownerRole: "消息推送负责人 + QA",
      priority: "P0",
      testMatrix: ["token 获取/上传/刷新", "前后台到达和点击跳转", "拒绝通知、离线和重试"]
    },
    {
      key: "background_task",
      label: "后台任务调度",
      items: inputs.androidBackgroundTaskSignals,
      ownerRole: "后台任务负责人 + QA",
      priority: "P1",
      testMatrix: ["周期/一次性任务", "约束、省电、开机重排队", "失败重试、幂等和长时真机观察"]
    },
    {
      key: "storage_file",
      label: "存储/文件",
      items: inputs.androidStorageSignals,
      ownerRole: "文件能力负责人 + QA",
      priority: "P1",
      testMatrix: ["导入/导出/读写", "Content URI 和授权撤销", "MIME/大小/异常恢复"]
    },
    {
      key: "media_picker",
      label: "相机/相册/媒体选择",
      items: inputs.androidMediaSignals,
      ownerRole: "媒体能力负责人 + QA",
      priority: "P1",
      testMatrix: ["拍摄/选择/取消", "URI/EXIF/MIME/大小", "CameraX 生命周期和错误恢复"]
    },
    {
      key: "audio_microphone",
      label: "音频/麦克风",
      items: inputs.audioMicrophoneSignals,
      ownerRole: "音频能力负责人 + QA + 上架/合规负责人",
      priority: "P1",
      testMatrix: ["授权/拒绝授权", "开始/停止录音和资源释放", "中断/占用/格式/时长/隐私提示和目标真机矩阵"]
    },
    {
      key: "network_request",
      label: "网络请求",
      items: inputs.networkRequestSignals,
      ownerRole: "网络/API 负责人 + 服务端负责人 + QA",
      priority: "P1",
      testMatrix: ["成功/失败/超时/重试", "HTTPS/域名/header/token 治理", "Wi-Fi/蜂窝/弱网/飞行模式和上传下载"]
    },
    {
      key: "device_capability",
      label: "蓝牙/BLE/NFC/扫码设备能力",
      items: inputs.androidDeviceCapabilitySignals,
      ownerRole: "设备能力负责人 + QA",
      priority: "P1",
      testMatrix: ["权限和硬件能力", "BLE/NFC/扫码外设矩阵", "不可用设备降级和异常回调"]
    },
    {
      key: "security_auth",
      label: "生物认证/Keystore/加密存储",
      items: inputs.androidSecuritySignals,
      ownerRole: "安全能力负责人 + QA",
      priority: "P0",
      testMatrix: ["认证成功/失败/取消", "密钥生成、失效和恢复", "加密存储读写与异常恢复"]
    }
  ];
}

function androidValidationTaskFromIssue(group, item, issue, taskId) {
  const evidence = issue.evidence || item.evidence || {};
  const targetName = androidValidationIssueTarget(group, item, issue);
  return {
    taskId,
    category: group.key,
    categoryLabel: group.label,
    taskType: issue.type || `${group.key}_validation_gap`,
    title: `补齐 ${group.label} 闭环证据：${targetName}`,
    priority: group.priority,
    status: "needs_validation_evidence",
    ownerRole: group.ownerRole,
    targetName,
    sourceLanguage: issue.sourceLanguage || item.sourceLanguage || "",
    evidence,
    requiredSignals: issue.requiredSignals || [],
    presentSignals: issue.presentSignals || [],
    requiredPattern: issue.requiredPattern || "",
    sourceItemRefs: [],
    triggeringEvidenceRefs: [],
    nextActions: androidValidationNextActions(group, issue),
    acceptanceCriteria: androidValidationAcceptance(group, issue),
    testMatrix: group.testMatrix,
    handoffNote: "由本地 materials validationReview.issues[] 生成；只用于离线派工和复核，不创建外部工单、不写回仓库、不执行构建或上架。"
  };
}

function androidValidationTaskId(group, item, issue) {
  const type = stableId(issue.type || "validation-gap");
  const targetSeed = issue.dependency ||
    issue.vendor ||
    issue.permission ||
    issue.component?.name ||
    issue.arktsApiUsage?.symbol ||
    issue.arktsApiUsage?.module ||
    androidValidationCallbackLabel(issue.callback) ||
    group.key;
  const target = stableId(targetSeed || androidValidationIssueTarget(group, item, issue));
  const evidence = stableId(evidenceRef(issue.evidence || item.evidence || {}));
  return `android-validation:${group.key}:${type}:${target}:${evidence || "no-evidence"}`;
}

function androidValidationIssueTarget(group, item, issue) {
  return issue.dependency ||
    issue.vendor ||
    issue.permission ||
    issue.component?.name ||
    issue.arktsApiUsage?.symbol ||
    issue.arktsApiUsage?.module ||
    androidValidationCallbackLabel(issue.callback) ||
    ((issue.requiredPattern || (issue.requiredSignals || []).length > 0) ? group.label : "") ||
    item.dependency ||
    item.provider ||
    item.host ||
    item.api ||
    item.name ||
    item.signal ||
    item.componentName ||
    issue.type ||
    group.label;
}

function androidValidationCallbackLabel(callback = {}) {
  if (!callback || Object.keys(callback).length === 0) return "";
  return [
    callback.scheme,
    callback.host,
    callback.path || callback.pathPrefix || callback.pathPattern
  ].filter(Boolean).join("/");
}

function androidValidationNextActions(group, issue) {
  return unique([
    issue.action,
    `把 ${group.label} 的闭环证据落到仓库内可审查代码、测试记录或材料文件中`,
    "复跑 harmonyos-radar scan/materials，并把新的证据文件路径交给迁移负责人和 QA 复核"
  ].filter(Boolean));
}

function androidValidationAcceptance(group, issue) {
  const expected = issue.requiredPattern || (issue.requiredSignals || []).join("、") || `${group.label} 闭环验证证据`;
  return [
    `本地可见证据覆盖 ${expected}`,
    `${group.label} 的目标真机、沙盒、弱网、取消/失败或回调场景有可复核记录`,
    "复跑 materials 导出的 android validation task 行能指向更新后的证据和处理结论"
  ];
}

function androidValidationTriggerRefs(issue = {}) {
  const refs = [];
  for (const field of ["triggeringSignals", "triggeringLinks", "signals"]) {
    for (const item of issue[field] || []) {
      const ref = evidenceRef(item);
      if (ref) refs.push(ref);
    }
  }
  const callbackRef = evidenceRef(issue.callback || {});
  if (callbackRef) refs.push(callbackRef);
  return unique(refs);
}

function buildFlutterMigration(scan) {
  const dependencies = (scan.flutter?.dependencies || []).map((item) => ({
    dependencyName: item.name || "",
    versionSpec: item.versionSpec || "",
    section: item.section || "",
    evidence: evidenceFor(item.file, item.line, item.name)
  }));
  const channelUsages = (scan.flutter?.channelUsages || []).map((item) => ({
    type: item.type || "",
    channelName: item.channelName || "",
    viewType: item.viewType || "",
    dartIdentifier: item.dartIdentifier || "",
    evidence: evidenceFor(item.file, item.line, item.excerpt || item.channelName || item.viewType),
    migrationAction: flutterChannelAction(item)
  }));
  const channelApiUsages = (scan.flutter?.channelApiUsages || []).map((item) => ({
    channelType: item.channelType || "",
    channelName: item.channelName || "",
    apiKind: item.apiKind || "",
    methodName: item.methodName || "",
    messageName: item.messageName || "",
    eventName: item.eventName || "",
    dartIdentifier: item.dartIdentifier || "",
    evidence: evidenceFor(item.file, item.line, item.excerpt || item.methodName || item.messageName || item.apiKind)
  }));
  const ohosImplementations = (scan.flutter?.ohosImplementations || []).map((item) => ({
    kind: item.kind || "",
    channelName: item.channelName || "",
    viewType: item.viewType || "",
    evidence: evidenceFor(item.file, item.line, item.excerpt || item.kind)
  }));
  const ohosApiHandlers = (scan.flutter?.ohosApiHandlers || []).map((item) => ({
    channelType: item.channelType || "",
    channelName: item.channelName || "",
    apiKind: item.apiKind || "",
    methodName: item.methodName || "",
    handlerSignal: item.handlerSignal || "",
    evidence: evidenceFor(item.file, item.line, item.excerpt || item.methodName || item.handlerSignal)
  }));
  const pluginDeclarations = (scan.flutter?.pluginDeclarations || []).map((item) => ({
    platform: item.platform || "",
    evidence: evidenceFor(item.file, item.line, item.excerpt || item.platform)
  }));
  const pluginRegistrationSignals = (scan.flutter?.pluginRegistrationSignals || []).map((item) => ({
    signal: item.signal || "",
    evidence: evidenceFor(item.file, item.line, item.excerpt || item.signal)
  }));
  const targetDeviceEvidence = (scan.flutter?.targetDeviceEvidence || []).map((item) => ({
    signal: item.signal || "",
    channelName: item.channelName || "",
    viewType: item.viewType || "",
    evidence: evidenceFor(item.file, item.line, item.excerpt || item.signal)
  }));
  const channelContracts = channelUsages.map((item) => flutterChannelContract(item, ohosImplementations, pluginRegistrationSignals, targetDeviceEvidence, channelApiUsages, ohosApiHandlers));
  const contractByKey = new Map(channelContracts.map((item) => [flutterChannelContractKey(item.channelType, item.channelName, item.viewType, item.dartEvidence), item]));
  const migrationTasks = dedupeBy([
    ...dependencies.map((item) => flutterDependencyMigrationTask(item, pluginDeclarations)),
    ...channelUsages.map((item) => flutterChannelMigrationTask(item, ohosImplementations, contractByKey))
  ], (item) => item.taskId);
  return {
    dependencies,
    channelUsages,
    channelApiUsages,
    ohosImplementations,
    ohosApiHandlers,
    pluginDeclarations,
    pluginRegistrationSignals,
    targetDeviceEvidence,
    channelContracts,
    migrationTasks
  };
}

function flutterDependencyMigrationTask(item, pluginDeclarations) {
  const ohosEvidence = pluginDeclarations
    .filter((entry) => entry.platform === "ohos")
    .map((entry) => entry.evidence);
  const status = ohosEvidence.length > 0 ? "ready_for_validation" : "needs_ohos_mapping";
  return {
    taskId: `flutter-plugin:dependency:${stableId(item.dependencyName)}`,
    taskType: "dependency",
    title: `复核 Flutter 插件依赖 ${item.dependencyName}`,
    priority: flutterDependencyPriority(item.dependencyName),
    status,
    ownerRole: flutterDependencyOwnerRole(item.dependencyName),
    sourceKey: item.dependencyName,
    dependencyName: item.dependencyName,
    channelName: "",
    viewType: "",
    evidence: item.evidence,
    ohosEvidence,
    nextActions: flutterDependencyNextActions(status),
    acceptanceCriteria: flutterDependencyAcceptance(status),
    testMatrix: flutterDependencyTestMatrix(item.dependencyName),
    handoffNote: flutterMigrationHandoffNote(status)
  };
}

function flutterChannelMigrationTask(item, ohosImplementations, contractByKey = new Map()) {
  const ohosEvidence = flutterOhosEvidenceForChannel(item, ohosImplementations);
  const contract = contractByKey.get(flutterChannelContractKey(item.type, item.channelName, item.viewType, item.evidence)) || null;
  const status = ohosEvidence.length > 0 ? "ready_for_validation" : "needs_ohos_mapping";
  return {
    taskId: `flutter-channel:${item.type}:${stableId(item.channelName || item.viewType || evidenceRef(item.evidence))}`,
    taskType: item.type || "channel",
    title: flutterChannelTaskTitle(item),
    priority: item.type === "platform_view" || item.type === "event_channel" ? "P0" : "P1",
    status,
    ownerRole: item.type === "platform_view" ? "Flutter 原生视图负责人 + QA" : "Flutter 插件负责人 + QA",
    sourceKey: item.channelName || item.viewType || "",
    dependencyName: "",
    channelName: item.channelName || "",
    viewType: item.viewType || "",
    channelContractId: contract?.contractId || "",
    channelContractState: contract?.contractState || "",
    channelImplementationReady: Boolean(contract?.implementationReady),
    channelImplementationKinds: Array.isArray(contract?.ohosImplementationKinds) ? contract.ohosImplementationKinds : [],
    channelRegistrationReady: Boolean(contract?.registrationReady),
    channelRegistrationState: contract?.registrationState || "",
    channelRegistrationSignals: Array.isArray(contract?.registrationSignals) ? contract.registrationSignals : [],
    targetDeviceEvidenceReady: Boolean(contract?.targetDeviceEvidenceReady),
    targetDeviceReviewState: contract?.targetDeviceReviewState || "",
    targetDeviceEvidenceRefs: Array.isArray(contract?.targetDeviceEvidence) ? contract.targetDeviceEvidence.map(evidenceRef) : [],
    apiSurfaceApplicable: Boolean(contract?.apiSurfaceApplicable),
    apiSurfaceReady: Boolean(contract?.apiSurfaceReady),
    apiSurfaceState: contract?.apiSurfaceState || "",
    dartApiSurface: Array.isArray(contract?.dartApiSurface) ? contract.dartApiSurface : [],
    ohosApiSurface: Array.isArray(contract?.ohosApiSurface) ? contract.ohosApiSurface : [],
    apiSurfaceMissingMethods: Array.isArray(contract?.apiSurfaceMissingMethods) ? contract.apiSurfaceMissingMethods : [],
    dartApiSurfaceRefs: Array.isArray(contract?.dartApiSurface) ? contract.dartApiSurface.map((entry) => evidenceRef(entry.evidence)) : [],
    ohosApiSurfaceRefs: Array.isArray(contract?.ohosApiSurface) ? contract.ohosApiSurface.map((entry) => evidenceRef(entry.evidence)) : [],
    apiSurfaceReviewState: contract?.apiSurfaceReviewState || "",
    apiSurfaceCapabilityHints: Array.isArray(contract?.apiSurfaceCapabilityHints) ? contract.apiSurfaceCapabilityHints : [],
    apiSurfacePrivacyTopicHints: Array.isArray(contract?.apiSurfacePrivacyTopicHints) ? contract.apiSurfacePrivacyTopicHints : [],
    apiSurfaceReviewActions: Array.isArray(contract?.apiSurfaceReviewActions) ? contract.apiSurfaceReviewActions : [],
    evidence: item.evidence,
    ohosEvidence,
    nextActions: flutterChannelNextActions(item, status),
    acceptanceCriteria: flutterChannelAcceptance(status),
    testMatrix: flutterChannelTestMatrix(item),
    handoffNote: flutterMigrationHandoffNote(status)
  };
}

function flutterChannelContract(item, ohosImplementations, pluginRegistrationSignals = [], targetDeviceEvidence = [], channelApiUsages = [], ohosApiHandlers = []) {
  const matching = flutterOhosImplementationsForChannel(item, ohosImplementations);
  const implementationReady = matching.length > 0;
  const registrationReview = flutterRegistrationReview(item, matching, pluginRegistrationSignals, implementationReady);
  const matchingTargetDeviceEvidence = flutterTargetDeviceEvidenceForChannel(item, targetDeviceEvidence);
  const targetDeviceEvidenceReady = matchingTargetDeviceEvidence.length > 0;
  const apiSurfaceReview = flutterApiSurfaceReview(item, channelApiUsages, ohosApiHandlers, implementationReady);
  const apiSurfaceReviewHints = flutterApiSurfaceReviewHints(item, apiSurfaceReview.dartSurface);
  const contractState = implementationReady ? "implementation_evidence_found" : "missing_ohos_implementation";
  return {
    contractId: `flutter-channel-contract:${item.type || "channel"}:${stableId(item.channelName || item.viewType || evidenceRef(item.evidence))}`,
    channelType: item.type || "",
    channelName: item.channelName || "",
    viewType: item.viewType || "",
    dartEvidence: item.evidence,
    ohosImplementationEvidence: matching.map((entry) => entry.evidence),
    ohosImplementationCount: matching.length,
    ohosImplementationKinds: Array.from(new Set(matching.map((entry) => entry.kind).filter(Boolean))).sort(),
    implementationReady,
    contractState,
    registrationReady: registrationReview.ready,
    registrationState: registrationReview.state,
    registrationSignalCount: registrationReview.signals.length,
    registrationSignals: registrationReview.signals.map((entry) => entry.signal).sort(),
    registrationSignalEvidence: registrationReview.signals.map((entry) => entry.evidence),
    registrationMissingSignals: registrationReview.missingSignals,
    targetDeviceEvidenceReady,
    targetDeviceReviewState: targetDeviceEvidenceReady ? "target_device_evidence_found" : "missing_target_device_evidence",
    targetDeviceEvidenceCount: matchingTargetDeviceEvidence.length,
    targetDeviceEvidence: matchingTargetDeviceEvidence.map((entry) => entry.evidence),
    apiSurfaceApplicable: apiSurfaceReview.applicable,
    apiSurfaceReady: apiSurfaceReview.ready,
    apiSurfaceState: apiSurfaceReview.state,
    dartApiSurfaceCount: apiSurfaceReview.dartSurface.length,
    ohosApiSurfaceCount: apiSurfaceReview.ohosSurface.length,
    dartApiSurface: apiSurfaceReview.dartSurface,
    ohosApiSurface: apiSurfaceReview.ohosSurface,
    apiSurfaceMissingMethods: apiSurfaceReview.missingMethods,
    apiSurfaceReviewState: apiSurfaceReviewHints.state,
    apiSurfaceCapabilityHints: apiSurfaceReviewHints.capabilityHints,
    apiSurfacePrivacyTopicHints: apiSurfaceReviewHints.privacyTopicHints,
    apiSurfaceReviewActions: apiSurfaceReviewHints.reviewActions,
    contractAction: flutterChannelContractAction(item, implementationReady),
    reviewChecklist: flutterChannelReviewChecklist(item, implementationReady, registrationReview.ready, targetDeviceEvidenceReady, apiSurfaceReview, apiSurfaceReviewHints),
    testMatrix: flutterChannelTestMatrix(item),
    localBoundary: "static local source evidence only; does not run Flutter, DevEco, Hvigor, Gradle, device tests, code generation, signing or submission"
  };
}

function flutterApiSurfaceReview(item, channelApiUsages, ohosApiHandlers, implementationReady) {
  if (!["method_channel", "event_channel", "basic_message_channel"].includes(item.type)) {
    return {
      applicable: false,
      ready: false,
      state: "not_applicable",
      dartSurface: [],
      ohosSurface: [],
      missingMethods: []
    };
  }
  const dartSurface = flutterChannelApiUsagesForChannel(item, channelApiUsages);
  const ohosSurface = flutterOhosApiHandlersForChannel(item, ohosApiHandlers);
  if (dartSurface.length === 0) {
    return {
      applicable: true,
      ready: false,
      state: "missing_dart_api_surface",
      dartSurface,
      ohosSurface,
      missingMethods: []
    };
  }
  if (!implementationReady || ohosSurface.length === 0) {
    return {
      applicable: true,
      ready: false,
      state: "missing_ohos_api_surface",
      dartSurface,
      ohosSurface,
      missingMethods: flutterDartApiMethodNames(dartSurface)
    };
  }
  if (item.type === "method_channel") {
    const dartMethods = flutterDartApiMethodNames(dartSurface);
    const ohosMethods = new Set(ohosSurface
      .filter((entry) => entry.apiKind === "method_handler" && entry.methodName)
      .map((entry) => entry.methodName));
    const missingMethods = dartMethods.filter((methodName) => !ohosMethods.has(methodName));
    return {
      applicable: true,
      ready: missingMethods.length === 0,
      state: missingMethods.length === 0 ? "api_surface_matched" : "missing_ohos_api_methods",
      dartSurface,
      ohosSurface,
      missingMethods
    };
  }
  return {
    applicable: true,
    ready: true,
    state: "api_surface_matched",
    dartSurface,
    ohosSurface,
    missingMethods: []
  };
}

function flutterApiSurfaceReviewHints(item, dartSurface = []) {
  const text = [
    item.channelName,
    item.viewType,
    item.dartIdentifier,
    ...dartSurface.map((entry) => [
      entry.methodName,
      entry.messageName,
      entry.eventName,
      entry.dartIdentifier,
      entry.evidence?.excerpt
    ].filter(Boolean).join(" "))
  ].filter(Boolean).join(" ").toLowerCase();
  const capabilityHints = [];
  const privacyTopicHints = [];
  const reviewActions = [];
  const addHint = (capabilities, topics, action) => {
    capabilityHints.push(...capabilities);
    privacyTopicHints.push(...topics);
    reviewActions.push(action);
  };

  if (/\b(pay|payment|purchase|billing|order|sku|vip|iap|subscribe|subscription)\b/i.test(text)) {
    addHint(
      ["支付", "IAP/订阅"],
      ["payment", "iap"],
      "复核支付/IAP 的订单、取消、恢复购买、退款、服务端验票、权益发放和商业化隐私材料"
    );
  }
  if (/\b(push|notification|messaging|message|token|fcm)\b/i.test(text)) {
    addHint(
      ["推送"],
      ["push"],
      "复核通知授权、push token 获取/刷新、后端绑定/解绑、前后台到达、点击跳转、离线弱网和关闭通知降级"
    );
  }
  if (/\b(webview|web_view|browser|jsbridge|url)\b/i.test(text)) {
    addHint(
      ["WebView"],
      ["webview"],
      "复核 WebView/ArkWeb 导航白名单、JSBridge、文件上传下载、cookie/session、错误页和安全策略"
    );
  }
  if (/\b(location|geo|map|coordinate|gps)\b/i.test(text)) {
    addHint(
      ["地图定位"],
      ["location"],
      "复核定位权限、精确/粗略定位、拒绝授权、前后台、弱网和目标真机定位矩阵"
    );
  }
  if (/\b(camera|photo|image|picker|album|media)\b/i.test(text)) {
    addHint(
      ["相册/相机"],
      ["media"],
      "复核拍摄/选择/取消、URI 或 asset 处理、MIME/大小校验、权限拒绝、EXIF/隐私和目标真机矩阵"
    );
  }
  if (/\b(audio|microphone|mic|record|voice)\b/i.test(text)) {
    addHint(
      ["录音/麦克风"],
      ["audio", "media"],
      "复核麦克风授权、录音开始/停止、资源释放、中断恢复、格式/时长/大小治理和隐私提示"
    );
  }
  if (/\b(file|storage|document|download|upload|cache)\b/i.test(text)) {
    addHint(
      ["文件访问"],
      ["file"],
      "复核文件读写、Picker/导入导出、URI 授权、MIME/大小校验、空间不足和错误恢复"
    );
  }
  if (/\b(account|auth|login|oauth|credential|session)\b/i.test(text)) {
    addHint(
      ["账号登录"],
      ["account", "personal_information"],
      "复核 ID token/auth code/session、服务端校验、退出登录、撤销授权、回调安全和隐私材料"
    );
  }
  if (/\b(diagnostic|diagnostics|analytics|crash|log|trace|telemetry|cold[_-]?start|startup)\b/i.test(text)) {
    addHint(
      ["统计/埋点"],
      ["analytics", "diagnostics"],
      "复核采集字段、用户同意/开关状态、脱敏、失败重试、留存周期和隐私材料披露"
    );
  }
  if (/\b(ad|ads|advertising|admob|promotion)\b/i.test(text)) {
    addHint(
      ["广告变现"],
      ["ads", "advertising_id"],
      "复核广告个性化开关、请求配置、未成年人/地区策略、广告标识和隐私材料披露"
    );
  }

  const uniqueCapabilities = unique(capabilityHints);
  const uniqueTopics = unique(privacyTopicHints);
  return {
    state: uniqueCapabilities.length > 0 || uniqueTopics.length > 0 ? "review_hints_found" : "no_privacy_topic_hint",
    capabilityHints: uniqueCapabilities,
    privacyTopicHints: uniqueTopics,
    reviewActions: unique(reviewActions.length > 0 ? reviewActions : ["人工确认该 Flutter channel/viewType 是否涉及权限、个人信息、第三方 SDK、商业化或上架材料披露"])
  };
}

function flutterChannelApiUsagesForChannel(item, channelApiUsages) {
  return channelApiUsages.filter((entry) => {
    if (item.channelName && entry.channelName === item.channelName) return true;
    return false;
  });
}

function flutterOhosApiHandlersForChannel(item, ohosApiHandlers) {
  return ohosApiHandlers.filter((entry) => {
    if (item.channelName && entry.channelName === item.channelName) return true;
    return false;
  });
}

function flutterDartApiMethodNames(dartSurface) {
  return Array.from(new Set(dartSurface
    .filter((entry) => entry.apiKind === "method_invocation" && entry.methodName)
    .map((entry) => entry.methodName))).sort();
}

function flutterChannelContractKey(type, channelName, viewType, evidence) {
  return `${type || "channel"}:${channelName || viewType || evidenceRef(evidence)}`;
}

function flutterOhosImplementationsForChannel(item, ohosImplementations) {
  return ohosImplementations.filter((entry) => {
    if (item.channelName && entry.channelName === item.channelName) return true;
    if (item.viewType && entry.viewType === item.viewType) return true;
    return false;
  });
}

function flutterOhosEvidenceForChannel(item, ohosImplementations) {
  return flutterOhosImplementationsForChannel(item, ohosImplementations).map((entry) => entry.evidence);
}

function flutterRegistrationReview(item, matchingImplementations, pluginRegistrationSignals, implementationReady) {
  if (!implementationReady) {
    return {
      ready: false,
      state: "missing_ohos_implementation",
      signals: [],
      missingSignals: flutterRequiredRegistrationSignals(item)
    };
  }
  const implementationFiles = new Set(matchingImplementations
    .map((entry) => entry.evidence?.file)
    .filter(Boolean));
  const signals = pluginRegistrationSignals.filter((entry) => implementationFiles.has(entry.evidence?.file));
  const present = new Set(signals.map((entry) => entry.signal).filter(Boolean));
  const required = flutterRequiredRegistrationSignals(item);
  const missingSignals = required.filter((signal) => !present.has(signal));
  return {
    ready: missingSignals.length === 0,
    state: missingSignals.length === 0 ? "registration_signals_found" : "missing_registration_signals",
    signals,
    missingSignals
  };
}

function flutterRequiredRegistrationSignals(item) {
  if (item.type === "method_channel") return ["register_with_entrypoint", "method_call_handler"];
  if (item.type === "event_channel") return ["register_with_entrypoint", "event_stream_handler"];
  if (item.type === "basic_message_channel") return ["register_with_entrypoint", "basic_message_handler"];
  if (item.type === "platform_view") return ["register_with_entrypoint", "platform_view_factory"];
  return ["register_with_entrypoint"];
}

function flutterTargetDeviceEvidenceForChannel(item, targetDeviceEvidence) {
  return targetDeviceEvidence.filter((entry) => {
    if (item.channelName && entry.channelName === item.channelName) return true;
    if (item.viewType && entry.viewType === item.viewType) return true;
    return false;
  });
}

function flutterDependencyPriority(name) {
  if (/webview|in_app_purchase|billing|purchase|firebase_messaging|push|messaging/i.test(name)) return "P0";
  if (/geolocator|location|image_picker|camera|photo|picker/i.test(name)) return "P1";
  return "P2";
}

function flutterDependencyOwnerRole(name) {
  if (/webview/i.test(name)) return "Flutter WebView/容器负责人 + QA";
  if (/in_app_purchase|billing|purchase/i.test(name)) return "商业化负责人 + Flutter 插件负责人 + QA";
  if (/firebase_messaging|push|messaging/i.test(name)) return "消息推送负责人 + Flutter 插件负责人 + QA";
  if (/geolocator|location/i.test(name)) return "定位功能负责人 + Flutter 插件负责人 + QA";
  if (/image_picker|camera|photo|picker/i.test(name)) return "媒体能力负责人 + Flutter 插件负责人 + QA";
  return "Flutter 插件负责人 + QA";
}

function flutterDependencyNextActions(status) {
  if (status === "ready_for_validation") {
    return [
      "核对本地 OHOS 插件声明是否覆盖该依赖的真实 Dart API",
      "列出 Dart API、平台权限、隐私主题、错误码和降级路径",
      "补齐目标真机验证记录后复跑 harmonyos-radar scan/materials"
    ];
  }
  return [
    "确认该 pubspec 依赖在 OHOS/HarmonyOS 侧是否有可用插件、fork 或替代实现",
    "列出 Dart API、平台权限、隐私主题、错误码和降级路径",
    "补齐目标真机验证记录后复跑 harmonyos-radar scan/materials"
  ];
}

function flutterDependencyAcceptance(status) {
  if (status === "ready_for_validation") {
    return [
      "本地可见 OHOS 插件声明或实现证据能对应该依赖",
      "核心 Dart API、权限、错误码和降级路径有目标真机验证记录",
      "复跑 materials 导出的 Flutter task 行保持 ready_for_validation 或有明确阻断说明"
    ];
  }
  return [
    "每个 Flutter 插件依赖都有 OHOS 可用版本、替代实现、重写计划或明确下线结论",
    "WebView/IAP/推送/定位/媒体等高风险路径有目标真机测试矩阵",
    "复跑 materials 导出的 Flutter task 行能指向新的 OHOS 实现或替代证据"
  ];
}

function flutterDependencyTestMatrix(name) {
  const base = ["Flutter Dart API 调用", "HarmonyOS 目标真机", "失败/取消/权限拒绝降级"];
  if (/webview/i.test(name)) base.push("页面加载、白屏兜底、JSBridge、文件上传下载");
  if (/in_app_purchase|billing|purchase/i.test(name)) base.push("沙盒购买、取消、恢复购买、服务端验票");
  if (/firebase_messaging|push|messaging/i.test(name)) base.push("token、前后台到达、点击跳转、关闭通知");
  if (/geolocator|location/i.test(name)) base.push("精确/粗略/拒绝授权、前后台、弱网");
  if (/image_picker|camera|photo|picker/i.test(name)) base.push("拍摄/选择/取消、URI/MIME/大小、权限拒绝");
  return base;
}

function flutterChannelTaskTitle(item) {
  if (item.type === "method_channel") return `迁移 Flutter MethodChannel ${item.channelName}`;
  if (item.type === "event_channel") return `迁移 Flutter EventChannel ${item.channelName}`;
  if (item.type === "basic_message_channel") return `迁移 Flutter BasicMessageChannel ${item.channelName}`;
  if (item.type === "platform_view") return `迁移 Flutter PlatformView ${item.viewType || "unknown"}`;
  return `复核 Flutter 平台通道 ${item.channelName || item.viewType || item.type}`;
}

function flutterChannelAction(item) {
  if (item.type === "method_channel") return "确认方法名、参数、返回值、错误码和线程/异步行为，并在 OHOS 侧补等价 MethodChannel 处理。";
  if (item.type === "event_channel") return "确认事件 payload、订阅/取消订阅、重复订阅和页面销毁路径，并在 OHOS 侧补事件发送实现。";
  if (item.type === "basic_message_channel") return "确认消息 codec、双向消息格式、错误码和超时处理，并在 OHOS 侧补 BasicMessageChannel 实现。";
  if (item.type === "platform_view") return "确认原生视图类型、生命周期、尺寸、输入事件和销毁路径，并在 OHOS 侧补 PlatformView/组件替代。";
  return "建立 Flutter Dart 调用点和 OHOS 原生实现的可审计映射。";
}

function flutterChannelContractAction(item, implementationReady) {
  if (implementationReady) return "把 Dart 调用点、OHOS 实现证据、参数/事件/视图生命周期和目标真机验证记录逐项对齐。";
  return `${flutterChannelAction(item)} 补齐后复跑 materials --format flutter-channel-contracts-jsonl|flutter-channel-contracts-csv。`;
}

function flutterChannelReviewChecklist(item, implementationReady, registrationReady = false, targetDeviceEvidenceReady = false, apiSurfaceReview = null, apiSurfaceReviewHints = null) {
  const checklist = [
    "确认 Dart 调用点的 channel/viewType 字符串稳定且唯一",
    "记录参数、返回值、错误码、取消/失败路径和线程/异步行为",
    "把目标真机验证记录回填到本地 evidence 元数据"
  ];
  if (item.type === "event_channel") checklist.push("覆盖订阅、取消订阅、重复订阅和页面销毁后停止发送事件");
  if (item.type === "basic_message_channel") checklist.push("覆盖 codec、空消息、超时、双向消息格式和错误响应");
  if (item.type === "platform_view") checklist.push("覆盖原生视图创建、尺寸变化、输入事件、页面销毁和资源释放");
  if (implementationReady) {
    checklist.unshift("核对 OHOS 实现证据是否真正对应当前 Dart channel/viewType");
  } else {
    checklist.unshift("补齐 ohos/ 下 MethodChannel/EventChannel/BasicMessageChannel/PlatformView 实现或替代/下线结论");
  }
  if (implementationReady && !registrationReady) {
    checklist.push("补齐 registerWith、registrar messenger、handler 或 PlatformViewFactory 注册语义证据");
  }
  if (!targetDeviceEvidenceReady) {
    checklist.push("补齐写明 channel/viewType 的 HarmonyOS 目标真机矩阵、失败/取消或生命周期复核记录");
  }
  if (apiSurfaceReview?.applicable && !apiSurfaceReview.ready) {
    if (apiSurfaceReview.state === "missing_dart_api_surface") {
      checklist.push("补齐 Dart 侧 invokeMethod/receiveBroadcastStream/send 调用点或说明该通道无运行时 API");
    } else if (apiSurfaceReview.state === "missing_ohos_api_methods") {
      checklist.push(`补齐 OHOS 侧方法处理分支：${apiSurfaceReview.missingMethods.join(", ")}`);
    } else {
      checklist.push("补齐 OHOS 侧 channel API handler，使 Dart API 调用点能逐项对齐");
    }
  }
  if (apiSurfaceReviewHints?.state === "review_hints_found") {
    checklist.push(`按 API surface 复核隐私/权限主题：${apiSurfaceReviewHints.privacyTopicHints.join("、")}；能力提示：${apiSurfaceReviewHints.capabilityHints.join("、")}`);
  }
  return checklist;
}

function flutterChannelNextActions(item, status) {
  if (status === "ready_for_validation") {
    return [
      "把 Dart 调用点和本地 OHOS 实现证据逐项对齐",
      flutterChannelAction(item),
      "补齐目标真机成功、失败、取消和页面销毁路径验证"
    ];
  }
  return [
    flutterChannelAction(item),
    "补齐 ohos/ 插件实现、替代实现或明确下线结论",
    "复跑 harmonyos-radar scan/materials，确认该通道任务状态和证据更新"
  ];
}

function flutterChannelAcceptance(status) {
  if (status === "ready_for_validation") {
    return [
      "Dart 通道调用点和 OHOS 侧实现证据能一一对应",
      "参数、返回值、错误码、生命周期和异常路径被记录",
      "目标真机验证覆盖成功、失败、取消或页面销毁路径"
    ];
  }
  return [
    "本地源码能看到 OHOS 侧通道/PlatformView 实现，或有明确替代/下线结论",
    "通道契约、生命周期、错误码和降级路径被记录",
    "目标真机验证结果能回填到本地材料或测试记录"
  ];
}

function flutterChannelTestMatrix(item) {
  const base = ["Dart 调用点", "OHOS 插件实现", "HarmonyOS 目标真机"];
  if (item.type === "event_channel") base.push("事件订阅/取消订阅/重复订阅");
  if (item.type === "basic_message_channel") base.push("消息 codec、空消息、超时和错误响应");
  if (item.type === "platform_view") base.push("原生视图渲染、尺寸变化、输入事件和销毁");
  return base;
}

function flutterMigrationHandoffNote(status) {
  if (status === "ready_for_validation") return "已有本地 OHOS 侧实现证据，可进入目标真机验证和异常路径复核；工具不执行 Flutter/DevEco 构建。";
  return "缺少本地 OHOS 侧实现证据，先补插件实现、替代方案或下线结论；工具只做离线静态扫描和本地派工表。";
}

function buildReactNativeModules(scan) {
  const bridgeUsages = (scan.reactNative?.bridgeUsages || []).map((item) => ({
    type: item.type,
    name: item.name || "",
    usageKind: item.usageKind || "",
    moduleName: item.moduleName || "",
    methodName: item.methodName || "",
    eventName: item.eventName || "",
    componentName: item.componentName || "",
    jsIdentifier: item.jsIdentifier || "",
    emitterName: item.emitterName || "",
    evidence: evidenceFor(item.file, item.line, item.excerpt),
    migrationAction: reactNativeBridgeAction(item)
  }));
  const nativeModules = (scan.reactNative?.nativeModules || []).map((item) => ({
    type: item.type,
    platform: item.platform || "native",
    name: item.name || "",
    moduleName: item.moduleName || "",
    methodName: item.methodName || "",
    eventName: item.eventName || "",
    componentName: item.componentName || "",
    exportKind: item.exportKind || "",
    evidence: evidenceFor(item.file, item.line, item.excerpt),
    migrationAction: reactNativeNativeAction(item)
  }));
  const bridgeMappings = (scan.reactNative?.bridgeMappings || []).map((item) => ({
    mappingType: item.mappingType || "",
    key: item.key || "",
    status: item.status || "",
    reviewRequired: item.reviewRequired === true,
    moduleName: item.moduleName || "",
    methodName: item.methodName || "",
    eventName: item.eventName || "",
    componentName: item.componentName || "",
    jsUsage: reactNativeMappingUsage(item.jsUsage),
    nativeTargets: (item.nativeTargets || []).map(reactNativeMappingUsage),
    targetPlatforms: item.targetPlatforms || [],
    evidence: evidenceFor(item.jsUsage?.file, item.jsUsage?.line, item.jsUsage?.excerpt),
    migrationAction: item.action || reactNativeMappingAction(item)
  }));
  return {
    bridgeUsages,
    nativeModules,
    bridgeMappings,
    migrationTasks: bridgeMappings.map(reactNativeMigrationTask)
  };
}

function reactNativeMappingUsage(item = {}) {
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
    evidence: evidenceFor(item.file, item.line, item.excerpt)
  };
}

function reactNativeMigrationTask(item) {
  const status = item.reviewRequired ? "needs_native_evidence" : "ready_for_harmony_mapping";
  return {
    taskId: reactNativeMigrationTaskId(item),
    taskType: item.mappingType || "bridge",
    title: reactNativeMigrationTaskTitle(item),
    priority: item.reviewRequired ? "P0" : "P1",
    status,
    ownerRole: reactNativeMigrationOwnerRole(item),
    sourceKey: item.key || "",
    mappingStatus: item.status || "",
    reviewRequired: item.reviewRequired === true,
    moduleName: item.moduleName || "",
    methodName: item.methodName || "",
    eventName: item.eventName || "",
    componentName: item.componentName || "",
    targetPlatforms: item.targetPlatforms || [],
    evidence: item.evidence,
    nativeEvidence: (item.nativeTargets || []).map((target) => target.evidence),
    nextActions: reactNativeMigrationNextActions(item),
    acceptanceCriteria: reactNativeMigrationAcceptance(item),
    testMatrix: reactNativeMigrationTestMatrix(item),
    handoffNote: reactNativeMigrationHandoffNote(item, status)
  };
}

function reactNativeMigrationTaskId(item) {
  const key = String(item.key || item.mappingType || "unknown")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "unknown";
  return `rn-bridge:${item.mappingType || "bridge"}:${key}`;
}

function reactNativeMigrationTaskTitle(item) {
  if (item.mappingType === "method") return `迁移 RN 方法 ${item.key}`;
  if (item.mappingType === "event") return `补齐 RN 事件 ${item.eventName || item.key}`;
  if (item.mappingType === "component") return `补齐 RN 原生组件 ${item.componentName || item.key}`;
  return `复核 RN bridge ${item.key || item.mappingType}`;
}

function reactNativeMigrationOwnerRole(item) {
  if (item.mappingType === "component") return "RN 原生组件负责人";
  if (item.mappingType === "event") return "RN 原生模块负责人 + QA";
  return "RN 原生模块负责人";
}

function reactNativeMigrationNextActions(item) {
  if (item.status === "matched") {
    return [
      "确认 JS API 名称、参数、返回值、错误码和线程/异步行为",
      "设计 HarmonyOS 侧等价模块或替代路径",
      "补齐 Android、iOS 和 HarmonyOS 目标真机回归用例"
    ];
  }
  if (item.mappingType === "event") {
    return [
      "在 Android/iOS 原生层补齐事件发送或 supportedEvents 证据",
      "定义事件 payload 字段、错误码、订阅和取消订阅路径",
      "补齐 HarmonyOS 侧事件回调和异常路径真机用例"
    ];
  }
  if (item.mappingType === "component") {
    return [
      "在 Android/iOS 原生层补齐 ViewManager 或 RCTViewManager 导出证据",
      "列出组件 props、事件、布局约束和生命周期差异",
      "确认 HarmonyOS 侧组件重写或替代方案并补截图/交互验收"
    ];
  }
  return [
    "补齐原生导出证据或明确下线该 JS API",
    "确认 HarmonyOS 侧替代实现和降级路径",
    "补齐目标真机回归用例"
  ];
}

function reactNativeMigrationAcceptance(item) {
  if (item.status === "matched") {
    return [
      "JS 调用点与本地 Android/iOS 原生导出证据可一一对应",
      "HarmonyOS 侧实现方案记录参数、返回值、错误码和异常路径",
      "目标真机验证覆盖成功、失败、取消或异常路径"
    ];
  }
  if (item.mappingType === "event") {
    return [
      "本地源码能看到事件发送或 supportedEvents 证据",
      "事件 payload 契约、取消订阅和重复订阅处理被记录",
      "目标真机验证事件触发、异常和页面卸载路径"
    ];
  }
  if (item.mappingType === "component") {
    return [
      "本地源码能看到 ViewManager/RCTViewManager 或明确下线结论",
      "props、事件、布局和生命周期差异被记录",
      "目标真机验证组件渲染、更新、销毁和异常路径"
    ];
  }
  return [
    "本地源码能看到原生导出证据或明确下线结论",
    "HarmonyOS 替代路径和真机验收用例已记录"
  ];
}

function reactNativeMigrationTestMatrix(item) {
  const base = ["Android 源项目", "HarmonyOS 目标真机"];
  if ((item.targetPlatforms || []).includes("ios")) base.unshift("iOS 源项目");
  if (item.mappingType === "event") base.push("事件重复订阅/取消订阅");
  if (item.mappingType === "component") base.push("组件渲染/更新/销毁");
  return base;
}

function reactNativeMigrationHandoffNote(item, status) {
  if (status === "ready_for_harmony_mapping") return "已有本地原生导出证据，可进入 HarmonyOS 替代设计和真机回归排期。";
  return "缺少本地原生导出证据，先补代码证据或明确下线，再进入 HarmonyOS 替代设计。";
}

function devecoIssueAction(item) {
  if (item.type === "module_src_path_missing") return "创建对应模块目录，或修正 build-profile.json5 modules[*].srcPath";
  if (item.type === "module_src_path_missing_module_json") return "补齐 src/main/module.json5，或从 build-profile.json5 移除无效模块声明";
  if (item.type === "module_name_mismatch") return "统一 build-profile 模块名与 module.json5 的 module.name";
  if (item.type === "module_not_declared_in_build_profile") return "把真实模块加入 build-profile.json5 modules，或移除无效模块目录";
  return "核对 DevEco/Hvigor 模块拓扑并重新扫描";
}

function entryFileIssueAction(item) {
  if (item.type === "profile_page_missing") return "补齐页面 ArkTS 文件，或修正 resources/base/profile/*.json 的 src[] 路径";
  if (item.type === "module_src_entry_missing") return "补齐 module.srcEntry 指向的入口文件，或修正 module.json5 路径";
  if (item.type === "ability_src_entry_missing") return "补齐 Ability srcEntry 指向的文件，或修正 abilities[*].srcEntry";
  return "补齐缺失入口文件或修正声明路径";
}

function devecoBuildLogIssueAction(item) {
  const type = item.type || item.details?.type;
  if (type === "module_missing") return "核对 build-profile modules[*].srcPath、模块目录和 src/main/module.json5 是否一致";
  if (type === "resource_missing") return "核对 $string/$media/$profile 引用和 resources/base 目录，重新执行构建";
  if (type === "signing_config") return "核对 signingConfigs、证书/Profile 路径和 release 构建配置";
  if (type === "dependency_resolution") return "核对 oh-package.json5、oh-package-lock.json5、ohpm 源和依赖版本锁定";
  if (type === "sdk_toolchain") return "核对 DevEco/Hvigor/HarmonyOS SDK 版本、组件安装和团队 CI 工具链";
  if (type === "compile_syntax") return "定位 ArkTS/TypeScript/JavaScript 编译报错文件和行号，修复语法或类型错误后重新执行构建";
  if (type === "artifact_packaging") return "核对 HAP/HAR/HSP 产物生成、签名后输出目录和 CI artifact 保存路径，重新生成可交付构建包";
  return "保留完整日志，按日志首个失败点修复后重新执行 DevEco/Hvigor 构建";
}

function buildArktsApiInventory(scan) {
  return (scan.arktsApiUsages || []).map((item) => ({
    category: item.category,
    capability: item.capability,
    apiKind: item.apiKind,
    module: item.module || "",
    symbol: item.symbol || "",
    topics: item.topics || [],
    evidence: evidenceFor(item.file, item.line, item.excerpt),
    permissionReview: arktsPermissionReview(item, scan),
    migrationAction: arktsApiAction(item)
  }));
}

function buildArktsPermissionGaps(scan) {
  return (scan.arktsPermissionGaps || []).map((gap) => ({
    gapId: arktsPermissionGapId(gap),
    type: gap.type || "",
    category: gap.category || "",
    capability: gap.capability || "",
    apiKind: gap.apiKind || "",
    module: gap.module || "",
    symbol: gap.symbol || "",
    suggestedPriority: arktsPermissionGapPriority(gap),
    expectedPermissions: Array.isArray(gap.expectedPermissions) ? gap.expectedPermissions : [],
    missingPermissions: Array.isArray(gap.missingPermissions) ? gap.missingPermissions : [],
    declaredPermissions: Array.isArray(gap.declaredPermissions) ? gap.declaredPermissions : [],
    topics: Array.isArray(gap.topics) ? gap.topics : [],
    file: gap.file || "",
    line: gap.line || 1,
    excerpt: gap.excerpt || "",
    message: gap.message || "",
    evidence: evidenceFor(
      gap.file,
      gap.line,
      gap.excerpt || gap.symbol || gap.module || "arkts permission gap"
    )
  }));
}

function buildPrivacyTopics(scan) {
  const required = new Set();
  (scan.permissionDetails || []).forEach((item) => {
    if (item.sensitivity === "normal") return;
    topicsForPermission(item.name).forEach((topic) => required.add(topic));
  });
  (scan.dependencyDetails || []).forEach((item) => {
    (item.topics || topicsForDependencyKind(item.kind)).forEach((topic) => required.add(topic));
  });
  (scan.capabilities || []).forEach((item) => {
    topicsForCapability(item).forEach((topic) => required.add(topic));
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

function renderMaterialsMarkdown(report) {
  const lines = [];
  lines.push("# 鸿蒙迁移材料清单");
  lines.push("");
  lines.push(`- 项目路径：\`${report.projectPath}\``);
  lines.push(`- 生成时间：${report.generatedAt}`);
  lines.push(`- 权限说明：${report.summary.permissionCount} 项，敏感权限 ${report.summary.sensitivePermissionCount} 项`);
  lines.push(`- 第三方 SDK：${report.summary.sdkCount} 项`);
  lines.push(`- SDK 具名披露缺口：${report.summary.sdkDisclosureGapCount} / ${report.summary.sdkDisclosureRequiredCount} 项`);
  lines.push(`- 依赖清单：${report.summary.dependencyManifestCount} 项，锁文件缺口 ${report.summary.lockfileIssueCount} 项，内容缺口 ${report.summary.lockfileCoverageIssueCount} 项`);
  lines.push(`- HarmonyOS 模块：${report.summary.detectedModuleCount} 项，入口文件缺口 ${report.summary.moduleEntryFileIssueCount} 项，DevEco/Hvigor 拓扑问题 ${report.summary.devecoStructureIssueCount} 项，构建日志问题 ${report.summary.devecoBuildLogIssueCount} 项`);
  lines.push(`- 商业化检查项：${report.summary.commercialChecklistCount} 项`);
  lines.push(`- IAP 购买闭环证据：信号 ${report.summary.iapValidationSignalCount} 项，缺口 ${report.summary.iapValidationIssueCount} 项，ArkTS 缺口 ${report.summary.arktsIapValidationIssueCount || 0} 项`);
  lines.push(`- 账号登录/OAuth 检查项：${report.summary.accountAuthChecklistCount} 项`);
  lines.push(`- 账号登录/OAuth 闭环证据：信号 ${report.summary.accountAuthValidationSignalCount} 项，缺口 ${report.summary.accountAuthValidationIssueCount} 项`);
  lines.push(`- SDK 运营/诊断/广告交接清单：${report.summary.sdkOperationalChecklistCount} 项`);
  lines.push(`- SDK 本地运行时信号：${report.summary.sdkRuntimeSignalCount} 项`);
  lines.push(`- Android 组件：${report.summary.androidComponentCount} 项`);
  lines.push(`- Android 深链/App Links：${report.summary.androidDeepLinkCount} 项`);
  lines.push(`- WebView/ArkWeb 信号：${report.summary.androidWebViewSignalCount} 项`);
  lines.push(`- WebView/ArkWeb 闭环证据：信号 ${report.summary.webViewValidationSignalCount} 项，缺口 ${report.summary.webViewValidationIssueCount} 项`);
  lines.push(`- Android 地图 SDK/MapView 信号：${report.summary.androidMapSignalCount} 项`);
  lines.push(`- Android 地图 SDK/MapView 闭环证据：信号 ${report.summary.mapValidationSignalCount} 项，缺口 ${report.summary.mapValidationIssueCount} 项`);
  lines.push(`- Android/ArkTS 定位信号：${report.summary.androidLocationSignalCount} 项，ArkTS ${report.summary.arktsLocationSignalCount || 0} 项`);
  lines.push(`- 定位闭环证据：信号 ${report.summary.locationValidationSignalCount} 项，缺口 ${report.summary.locationValidationIssueCount} 项，ArkTS 缺口 ${report.summary.arktsLocationValidationIssueCount || 0} 项`);
  lines.push(`- Android 分享/系统 Intent：${report.summary.androidShareIntentCount} 项`);
  lines.push(`- Android 分享/系统 Intent 闭环证据：信号 ${report.summary.shareIntentValidationSignalCount} 项，缺口 ${report.summary.shareIntentValidationIssueCount} 项`);
  lines.push(`- 通知/推送信号：${report.summary.androidNotificationSignalCount} 项`);
  lines.push(`- 通知/推送闭环证据：信号 ${report.summary.notificationPushValidationSignalCount} 项，缺口 ${report.summary.notificationPushValidationIssueCount} 项`);
  lines.push(`- Android Provider 数据边界：${report.summary.androidProviderBoundaryCount} 项`);
  lines.push(`- Android 后台任务调度信号：${report.summary.androidBackgroundTaskSignalCount} 项`);
  lines.push(`- Android 后台任务调度闭环证据：信号 ${report.summary.backgroundTaskValidationSignalCount} 项，缺口 ${report.summary.backgroundTaskValidationIssueCount} 项`);
  lines.push(`- Android 存储/文件信号：${report.summary.androidStorageSignalCount} 项`);
  lines.push(`- 存储/文件读写闭环证据：信号 ${report.summary.storageFileValidationSignalCount} 项，缺口 ${report.summary.storageFileValidationIssueCount} 项`);
  lines.push(`- Android/ArkTS 相机/相册/媒体选择信号：${report.summary.androidMediaSignalCount} 项，ArkTS ${report.summary.arktsMediaSignalCount || 0} 项`);
  lines.push(`- 相机/相册/媒体选择闭环证据：信号 ${report.summary.mediaPickerValidationSignalCount} 项，缺口 ${report.summary.mediaPickerValidationIssueCount} 项，ArkTS 缺口 ${report.summary.arktsMediaPickerValidationIssueCount || 0} 项`);
  lines.push(`- ArkTS 音频/麦克风信号：${report.summary.audioMicrophoneSignalCount || 0} 项`);
  lines.push(`- 音频/麦克风闭环证据：信号 ${report.summary.audioMicrophoneValidationSignalCount || 0} 项，缺口 ${report.summary.audioMicrophoneValidationIssueCount || 0} 项，ArkTS 缺口 ${report.summary.arktsAudioMicrophoneValidationIssueCount || 0} 项`);
  lines.push(`- ArkTS 网络请求信号：${report.summary.networkRequestSignalCount || 0} 项`);
  lines.push(`- 网络请求闭环证据：信号 ${report.summary.networkRequestValidationSignalCount || 0} 项，缺口 ${report.summary.networkRequestValidationIssueCount || 0} 项，ArkTS 缺口 ${report.summary.arktsNetworkRequestValidationIssueCount || 0} 项`);
  lines.push(`- Android/ArkTS 蓝牙/BLE/NFC/扫码设备能力信号：${report.summary.androidDeviceCapabilitySignalCount} 项，ArkTS ${report.summary.arktsDeviceCapabilitySignalCount || 0} 项`);
  lines.push(`- 蓝牙/BLE/NFC/扫码设备能力闭环证据：信号 ${report.summary.deviceCapabilityValidationSignalCount} 项，缺口 ${report.summary.deviceCapabilityValidationIssueCount} 项，ArkTS 缺口 ${report.summary.arktsDeviceCapabilityValidationIssueCount || 0} 项`);
  lines.push(`- Android 生物认证/Keystore/加密存储信号：${report.summary.androidSecuritySignalCount} 项`);
  lines.push(`- Android 生物认证/Keystore/加密存储闭环证据：信号 ${report.summary.securityAuthValidationSignalCount} 项，缺口 ${report.summary.securityAuthValidationIssueCount} 项`);
  lines.push(`- React Native 桥接：${report.summary.reactNativeBridgeUsageCount} 项，原生模块 ${report.summary.reactNativeNativeModuleCount} 项`);
  lines.push(`- ArkTS API：${report.summary.arktsApiUsageCount} 项，权限映射缺口 ${report.summary.arktsPermissionGapCount} 项`);
  lines.push(`- 隐私主题缺口：${report.summary.missingPrivacyTopicCount} 项`);
  lines.push("");

  lines.push("## 权限说明模板");
  lines.push("");
  if (report.permissionStatements.length === 0) {
    lines.push("未识别到权限声明。");
  }
  report.permissionStatements.forEach((item, index) => {
    lines.push(`### ${index + 1}. ${item.permission}`);
    lines.push("");
    lines.push(`- 平台：${item.platform}`);
    lines.push(`- 敏感度：${item.sensitivity}`);
    lines.push(`- 用途说明草稿：${item.purposeTemplate}`);
    lines.push(`- 隐私主题：${item.privacyTopics.join("、") || "未识别"}`);
    lines.push(`- 证据：\`${item.evidence.file}:${item.evidence.line}\``);
    lines.push("- 待补动作：");
    item.actions.forEach((action) => lines.push(`  - ${action}`));
    lines.push("");
  });

  lines.push("## 第三方 SDK 清单");
  lines.push("");
  if (report.sdkInventory.length === 0) {
    lines.push("未识别到第三方依赖。");
  }
  report.sdkInventory.forEach((item, index) => {
    lines.push(`### ${index + 1}. ${item.dependency}`);
    lines.push("");
    lines.push(`- 类型：${item.kind}`);
    lines.push(`- 版本声明：${item.versionSpec || "未识别"}${item.versionRisk?.reproducible === false ? `（${item.versionRisk.kind}，需锁定）` : ""}`);
    lines.push(`- 供应商：${item.vendor || "未知"}`);
    lines.push(`- 来源：${item.source}${item.matrixId ? ` / ${item.matrixId}` : ""}`);
    lines.push(`- 风险类型：${item.riskKind || "general"}`);
    lines.push(`- 涉及主题：${item.topics.join("、") || "未识别"}`);
    lines.push(`- 是否需要披露：${item.disclosureRequired ? "是" : "否"}`);
    lines.push(`- 建议动作：${item.recommendation}`);
    lines.push(`- 证据：\`${item.evidence.file}:${item.evidence.line}\``);
    lines.push("");
  });

  lines.push("## SDK 运营/诊断/广告交接清单");
  lines.push("");
  if (!Array.isArray(report.sdkOperationalChecklist) || report.sdkOperationalChecklist.length === 0) {
    lines.push("未识别到需要单独交接的统计、崩溃诊断或广告 SDK。");
  }
  (report.sdkOperationalChecklist || []).forEach((item, index) => {
    lines.push(`### ${index + 1}. ${item.title}`);
    lines.push("");
    lines.push(`- 负责人：${item.owner}`);
    lines.push(`- 依赖：${item.dependency}`);
    lines.push(`- 类型：${item.kind}`);
    lines.push(`- 来源：${item.matrixId || "matrix"}`);
    lines.push(`- 供应商：${item.vendor || "未知"}`);
    lines.push(`- 风险类型：${item.riskKind || "general"}`);
    lines.push(`- 涉及主题：${item.topics.join("、") || "未识别"}`);
    lines.push(`- 证据：\`${item.evidence.file}:${item.evidence.line}\``);
    lines.push(`- 本地运行时信号：${item.runtimeSignalCount || 0} 项`);
    (item.runtimeSignals || []).slice(0, 12).forEach((signal) => {
      lines.push(`  - \`${signal.evidence.file}:${signal.evidence.line}\`：${signal.api || signal.signal} / ${signal.signal}`);
    });
    if ((item.runtimeSignals || []).length > 12) {
      lines.push(`  - 另有 ${(item.runtimeSignals || []).length - 12} 项运行时信号，见 JSON 输出。`);
    }
    lines.push("- 检查项：");
    item.checklist.forEach((check) => lines.push(`  - ${check}`));
    lines.push("- 验收口径：");
    item.acceptance.forEach((check) => lines.push(`  - ${check}`));
    lines.push(`- 边界：${item.boundary}`);
    lines.push("");
  });

  lines.push("## SDK 具名披露检查");
  lines.push("");
  if (report.sdkDisclosureReview.required.length === 0) {
    lines.push("未识别到需要具名披露的 SDK/依赖。");
  }
  report.sdkDisclosureReview.required.forEach((item, index) => {
    lines.push(`### ${index + 1}. ${item.dependency}`);
    lines.push("");
    lines.push(`- 供应商：${item.vendor || "未知"}`);
    lines.push(`- 状态：${item.status}`);
    lines.push(`- 候选名称：${item.expectedNames.join("、") || "未识别"}`);
    lines.push(`- 已命中名称：${item.matchedNames.join("、") || "无"}`);
    lines.push(`- 主题状态：${item.topicStatus}`);
    lines.push(`- 主题绑定：${item.topicBinding}`);
    lines.push(`- 应覆盖主题：${item.requiredTopics.join("、") || "无"}`);
    lines.push(`- 已覆盖主题：${item.coveredTopics.join("、") || "无"}`);
    lines.push(`- 缺失主题：${item.missingTopics.join("、") || "无"}`);
    lines.push(`- 未绑定主题：${item.unboundTopics.join("、") || "无"}`);
    lines.push(`- 动作：${item.action}`);
    lines.push(`- 依赖证据：\`${item.evidence.file}:${item.evidence.line}\``);
    if (item.privacyEvidence.length > 0) {
      lines.push(`- 材料证据：${item.privacyEvidence.map((evidence) => `\`${evidence.file}:${evidence.line}\``).join("、")}`);
    }
    if (item.tableEvidence.length > 0) {
      lines.push(`- 表格证据：${item.tableEvidence.map((evidence) => `${evidence.format}=\`${evidence.file}:${evidence.line}\``).join("、")}`);
    }
    if (item.topicEvidence.length > 0) {
      lines.push(`- 主题证据：${item.topicEvidence.map((evidence) => `${evidence.topic}=\`${evidence.file}:${evidence.line}\``).join("、")}`);
    }
    if (item.unboundTopicEvidence.length > 0) {
      lines.push(`- 未绑定主题证据：${item.unboundTopicEvidence.map((evidence) => `${evidence.topic}=\`${evidence.file}:${evidence.line}\``).join("、")}`);
    }
    lines.push("");
  });
  if (report.sdkDisclosureReview.tableIssues.length > 0) {
    lines.push("### SDK 表格列缺口");
    lines.push("");
    report.sdkDisclosureReview.tableIssues.forEach((issue) => {
      lines.push(`- \`${issue.evidence.file}:${issue.evidence.line}\` 缺少 ${issue.missingColumns.join("、")}，影响 ${issue.rowCount} 行，动作：${issue.action}`);
    });
    lines.push("");
  }
  if (report.sdkDisclosureReview.tableCellIssues.length > 0) {
    lines.push("### SDK 表格单元格缺口");
    lines.push("");
    report.sdkDisclosureReview.tableCellIssues.forEach((issue) => {
      lines.push(`- \`${issue.evidence.file}:${issue.evidence.line}\` ${issue.sdkName || "未命名 SDK 行"} 缺少 ${issue.emptyColumns.join("、")}，动作：${issue.action}`);
    });
    lines.push("");
  }
  if (report.sdkDisclosureReview.tableVagueCellIssues.length > 0) {
    lines.push("### SDK 表格不可审查单元格");
    lines.push("");
    report.sdkDisclosureReview.tableVagueCellIssues.forEach((issue) => {
      const cells = issue.vagueCells.map((cell) => `${cell.column}=${cell.value}(${cell.reason})`).join("、");
      lines.push(`- \`${issue.evidence.file}:${issue.evidence.line}\` ${issue.sdkName || "未命名 SDK 行"} 存在 ${cells}，动作：${issue.action}`);
    });
    lines.push("");
  }
  if (report.sdkDisclosureReview.tableCopyPasteIssues.length > 0) {
    lines.push("### SDK 表格疑似复制粘贴行");
    lines.push("");
    report.sdkDisclosureReview.tableCopyPasteIssues.forEach((issue) => {
      const sdkNames = issue.rows.map((row) => row.sdkName).filter(Boolean).join("、");
      const rowRefs = issue.rows.map((row) => row.row?.evidence ? `\`${row.row.evidence.file}:${row.row.evidence.line}\`` : "").filter(Boolean).join("、");
      lines.push(`- ${sdkNames || "多个 SDK 行"} 复用 ${issue.repeatedColumns.join("、")}，涉及 ${rowRefs}，动作：${issue.action}`);
    });
    lines.push("");
  }
  if (report.sdkDisclosureReview.tableDuplicateRowIssues.length > 0) {
    lines.push("### SDK 表格重复行");
    lines.push("");
    report.sdkDisclosureReview.tableDuplicateRowIssues.forEach((issue) => {
      const rowRefs = issue.rows.map((row) => row.row?.evidence ? `\`${row.row.evidence.file}:${row.row.evidence.line}\`` : "").filter(Boolean).join("、");
      const dependency = issue.matchedDependency?.vendor || issue.matchedDependency?.dependency || issue.sdkName || "未命名 SDK";
      lines.push(`- ${dependency} 出现 ${issue.rowCount || issue.rows.length} 条重复披露行，涉及 ${rowRefs}，动作：${issue.action}`);
    });
    lines.push("");
  }
  if (report.sdkDisclosureReview.tableVendorMismatchIssues.length > 0) {
    lines.push("### SDK 表格供应商列不一致");
    lines.push("");
    report.sdkDisclosureReview.tableVendorMismatchIssues.forEach((issue) => {
      const expected = issue.expectedVendors.join("、") || issue.expectedNames.join("、") || "匹配依赖供应商";
      lines.push(`- \`${issue.evidence.file}:${issue.evidence.line}\` ${issue.sdkName || "未命名 SDK 行"} 的供应商为 ${issue.vendorValue || "空"}，期望候选 ${expected}，动作：${issue.action}`);
    });
    lines.push("");
  }
  if (report.sdkDisclosureReview.tableConflictIssues.length > 0) {
    lines.push("### SDK 表格冲突");
    lines.push("");
    report.sdkDisclosureReview.tableConflictIssues.forEach((issue) => {
      const rowRefs = issue.rows.map((row) => `\`${row.evidence.file}:${row.evidence.line}\``).join("、");
      lines.push(`- ${issue.sdkName || issue.normalizedSdkName} 的 ${issue.conflictingColumns.join("、")} 不一致，涉及 ${issue.rowCount} 行：${rowRefs}，动作：${issue.action}`);
    });
    lines.push("");
  }
  if (report.sdkDisclosureReview.tableDependencyIssues.length > 0) {
    lines.push("### SDK 表格与工程依赖不一致");
    lines.push("");
    report.sdkDisclosureReview.tableDependencyIssues.forEach((issue) => {
      const label = issue.type === "missing_table_row"
        ? `${issue.vendor || issue.dependency} 缺少表格行`
        : `${issue.sdkName} 未匹配工程依赖`;
      lines.push(`- ${label}，证据 \`${issue.evidence.file}:${issue.evidence.line}\`，动作：${issue.action}`);
    });
    lines.push("");
  }
  if (report.sdkDisclosureReview.tableAmbiguityIssues.length > 0) {
    lines.push("### SDK 表格行级绑定歧义");
    lines.push("");
    report.sdkDisclosureReview.tableAmbiguityIssues.forEach((issue) => {
      const dependencies = issue.matchedDependencies.map((item) => item.vendor || item.dependency).filter(Boolean).join("、") || issue.matchedNames.join("、");
      lines.push(`- ${issue.sdkName || "未命名 SDK 行"} 同时命中 ${dependencies}，证据 \`${issue.evidence.file}:${issue.evidence.line}\`，动作：${issue.action}`);
    });
    lines.push("");
  }
  if (report.sdkDisclosureReview.tableTopicIssues.length > 0) {
    lines.push("### SDK 表格主题与工程证据不一致");
    lines.push("");
    report.sdkDisclosureReview.tableTopicIssues.forEach((issue) => {
      const label = issue.type === "unbacked_table_topic"
        ? `${issue.sdkName || issue.dependency} 多写主题 ${issue.unbackedTopics.join("、") || "未识别"}`
        : `${issue.sdkName || issue.dependency} 缺少主题 ${issue.missingTopics.join("、") || "未识别"}`;
      lines.push(`- ${label}，证据 \`${issue.evidence.file}:${issue.evidence.line}\`，动作：${issue.action}`);
    });
    lines.push("");
  }

  lines.push("## 依赖可复现性");
  lines.push("");
  if (report.dependencyReproducibility.manifests.length === 0) {
    lines.push("未识别到依赖清单。");
  }
  report.dependencyReproducibility.manifests.forEach((item, index) => {
    lines.push(`### ${index + 1}. ${item.evidence.file}`);
    lines.push("");
    lines.push(`- 管理器：${item.manager}`);
    lines.push(`- 依赖数量：${item.dependencyCount}`);
    lines.push(`- 锁文件状态：${item.hasLockfile ? "已覆盖" : "缺失"}`);
    lines.push(`- 匹配锁文件：${item.lockfiles.join("、") || "无"}`);
    lines.push(`- 期望锁文件：${item.expectedLockfiles.join("、") || "未识别"}`);
    lines.push("");
  });
  if (report.dependencyReproducibility.issues.length > 0) {
    lines.push("### 锁文件缺口");
    lines.push("");
    report.dependencyReproducibility.issues.forEach((item) => {
      lines.push(`- \`${item.evidence.file}:${item.evidence.line}\` 缺少 ${item.expectedLockfiles.join(" / ")}，动作：${item.action}`);
    });
    lines.push("");
  }
  if (report.dependencyReproducibility.coverageIssues.length > 0) {
    lines.push("### 锁文件内容缺口");
    lines.push("");
    report.dependencyReproducibility.coverageIssues.forEach((item) => {
      lines.push(`- \`${item.evidence.file}:${item.evidence.line}\` 的 \`${item.dependency}\` 未出现在 ${item.lockfiles.join("、") || "锁文件"}，动作：${item.action}`);
    });
    lines.push("");
  }

  lines.push("## HarmonyOS 工程结构就绪性");
  lines.push("");
  const readiness = report.projectStructureReadiness;
  if (readiness.buildProfileModules.length === 0 && readiness.detectedModules.length === 0 && readiness.moduleEntrypoints.length === 0) {
    lines.push("未识别到 HarmonyOS module/build-profile 结构事实。");
  }
  if (readiness.buildProfileModules.length > 0) {
    lines.push("### build-profile 模块");
    lines.push("");
    readiness.buildProfileModules.forEach((item) => {
      lines.push(`- ${item.name || "未命名"}：srcPath=${item.srcPath || "未声明"}，规范路径=${item.normalizedSrcPath || "未识别"}，证据 \`${item.evidence.file}:${item.evidence.line}\``);
    });
    lines.push("");
  }
  if (readiness.detectedModules.length > 0) {
    lines.push("### 扫描到的 module.json5 模块");
    lines.push("");
    readiness.detectedModules.forEach((item) => {
      lines.push(`- ${item.name || "未命名"}：root=${item.root || "未识别"}，证据 \`${item.evidence.file}:${item.evidence.line}\``);
    });
    lines.push("");
  }
  if (readiness.moduleEntrypoints.length > 0) {
    lines.push("### 入口 Ability 与页面声明");
    lines.push("");
    readiness.moduleEntrypoints.forEach((item, index) => {
      lines.push(`#### ${index + 1}. ${item.name || item.root || "未命名模块"}`);
      lines.push("");
      lines.push(`- 类型：${item.type || "未识别"}`);
      lines.push(`- root：${item.root || "未识别"}`);
      lines.push(`- mainElement：${item.mainElement || "未声明"}`);
      lines.push(`- module.srcEntry：${item.srcEntry || "未声明"}`);
      lines.push(`- pages：${item.pages || "未声明"}`);
      lines.push(`- 证据：\`${item.evidence.file}:${item.evidence.line}\``);
      if (item.abilities.length > 0) {
        lines.push("- Abilities：");
        item.abilities.forEach((ability) => {
          lines.push(`  - ${ability.name || "未命名"}：srcEntry=${ability.srcEntry || "未声明"}，exported=${ability.exported === undefined ? "未声明" : ability.exported}，skills=${ability.skillsCount}`);
        });
      }
      lines.push("");
    });
  }
  if (readiness.profilePages.length > 0) {
    lines.push("### Profile 页面路径");
    lines.push("");
    readiness.profilePages.forEach((item) => {
      lines.push(`- ${item.page || "未识别"} -> ${item.expectedPath || "未识别"}，证据 \`${item.evidence.file}:${item.evidence.line}\``);
    });
    lines.push("");
  }
  if (readiness.devecoIssues.length > 0) {
    lines.push("### DevEco/Hvigor 拓扑问题");
    lines.push("");
    readiness.devecoIssues.forEach((item) => {
      lines.push(`- \`${item.evidence.file}:${item.evidence.line}\` ${item.message}，动作：${item.action}`);
    });
    lines.push("");
  }
  if (readiness.buildLogIssues.length > 0) {
    lines.push("### DevEco/Hvigor 构建日志问题");
    lines.push("");
    readiness.buildLogIssues.forEach((item) => {
      const label = item.type && item.category ? `${item.type}/${item.category}` : (item.type || item.category || "build_log");
      lines.push(`- \`${item.evidence.file}:${item.evidence.line}\` ${label}：${item.evidence.excerpt || item.message}，动作：${item.action}`);
    });
    lines.push("");
  }
  if (readiness.entryFileIssues.length > 0) {
    lines.push("### 入口文件缺口");
    lines.push("");
    readiness.entryFileIssues.forEach((item) => {
      lines.push(`- \`${item.evidence.file}:${item.evidence.line}\` ${item.field || item.type} -> ${item.expectedPath || "未识别"}，动作：${item.action}`);
    });
    lines.push("");
  }
  if (readiness.actions.length > 0) {
    lines.push("### 待补动作");
    lines.push("");
    readiness.actions.forEach((action) => lines.push(`- ${action}`));
    lines.push("");
  }

  if (report.devecoBuildLogTaskReadinessGate?.enabled) {
    const gate = report.devecoBuildLogTaskReadinessGate;
    lines.push("## DevEco/Hvigor 构建日志修复复核状态");
    lines.push("");
    lines.push(`- Task readiness 门禁：${gate.ok ? "通过" : "失败"}（${gate.scope}，缺 owner 文件：${gate.missingTaskOwnersPath ? "是" : "否"}，缺 evidence 文件：${gate.missingTaskEvidencePath ? "是" : "否"}，可复核 ${gate.readyTaskCount}/${report.devecoBuildLogTasks.length}，问题任务 ${gate.failedTaskCount} 个）`);
    lines.push(`- Task readiness 缺口：owner+evidence 双缺口 ${gate.ownerAndEvidenceGapTaskCount}，owner 缺口 ${gate.ownerGapTaskCount}，evidence 缺口 ${gate.evidenceGapTaskCount}，前置任务未就绪 ${gate.triageDependencyGapTaskCount || 0}，blocked ${gate.blockedTaskCount}`);
    lines.push("- 该状态只表示本地负责人和修复证据元数据是否具备人工复核条件，不运行 DevEco/Hvigor、不生成签名包、不提交应用。");
    lines.push("");
  }

  lines.push("## DevEco/Hvigor 构建日志 Owner 交接缺口");
  lines.push("");
  const buildLogOwnerGate = report.devecoBuildLogTaskOwnerGate || {};
  lines.push(`- Gate：${buildLogOwnerGate.enabled ? (buildLogOwnerGate.ok ? "通过" : "失败") : "未启用"}`);
  lines.push(`- 缺口数：${Array.isArray(report.devecoBuildLogTaskOwnerReadinessItems) ? report.devecoBuildLogTaskOwnerReadinessItems.length : 0}`);
  if (!Array.isArray(report.devecoBuildLogTaskOwnerReadinessItems) || report.devecoBuildLogTaskOwnerReadinessItems.length === 0) {
    lines.push("- 未发现需要导出的 build-log owner 交接缺口。");
  }
  (report.devecoBuildLogTaskOwnerReadinessItems || []).forEach((item, index) => {
    lines.push(`- ${index + 1}. ${item.type} / ${item.taskId || "stale"}：${item.reason} 动作：${item.action}`);
  });
  lines.push("");

  lines.push("## DevEco/Hvigor 构建日志修复证据缺口");
  lines.push("");
  const buildLogEvidenceGate = report.devecoBuildLogTaskEvidenceGate || {};
  lines.push(`- Gate：${buildLogEvidenceGate.enabled ? (buildLogEvidenceGate.ok ? "通过" : "失败") : "未启用"}`);
  lines.push(`- 缺口数：${Array.isArray(report.devecoBuildLogTaskEvidenceReadinessItems) ? report.devecoBuildLogTaskEvidenceReadinessItems.length : 0}`);
  if (!Array.isArray(report.devecoBuildLogTaskEvidenceReadinessItems) || report.devecoBuildLogTaskEvidenceReadinessItems.length === 0) {
    lines.push("- 未发现需要导出的 build-log 修复证据缺口。");
  }
  (report.devecoBuildLogTaskEvidenceReadinessItems || []).forEach((item, index) => {
    lines.push(`- ${index + 1}. ${item.type} / ${item.taskId || "stale"}：${item.reason} 动作：${item.action}`);
  });
  lines.push("");

  lines.push("## DevEco/Hvigor 构建日志 Owner 负载");
  lines.push("");
  if (!Array.isArray(report.devecoBuildLogOwnerWorkload) || report.devecoBuildLogOwnerWorkload.length === 0) {
    lines.push("未识别到需要汇总的 DevEco/Hvigor 构建日志 owner workload。");
    lines.push("");
  }
  (report.devecoBuildLogOwnerWorkload || []).forEach((item, index) => {
    lines.push(`### Owner-${index + 1}. ${item.primaryOwnerRole} / ${item.ownerLane}`);
    lines.push("");
    lines.push(`- Workload ID：${item.workloadId}`);
    lines.push(`- 任务数：${item.taskCount}`);
    lines.push(`- P0/P1：${item.p0TaskCount}/${item.p1TaskCount}`);
    lines.push(`- 首个失败任务数：${item.firstFailureTaskCount}`);
    lines.push(`- 受前置失败阻塞任务数：${item.blockedTaskCount}`);
    lines.push(`- 聚合任务数：${item.groupedTaskCount}`);
    lines.push(`- 重复日志信号数：${item.duplicateIssueCount}`);
    if ((item.sourceIssueTypes || []).length > 0) lines.push(`- 来源类型：${item.sourceIssueTypes.join("、")}`);
    if ((item.supportingOwnerRoles || []).length > 0) lines.push(`- 协作角色：${item.supportingOwnerRoles.join("、")}`);
    lines.push(`- 任务 ID：${item.taskIds.join("；")}`);
    lines.push(`- 下一步：${item.nextAction}`);
    lines.push(`- 汇总理由：${item.workloadReason}`);
    lines.push(`- 交接说明：${item.handoffNote}`);
    lines.push(`- 本地边界：${item.localBoundary.join("；")}`);
    lines.push("");
  });

  lines.push("## DevEco/Hvigor 构建日志交接任务");
  lines.push("");
  if (!Array.isArray(report.devecoBuildLogTasks) || report.devecoBuildLogTasks.length === 0) {
    lines.push("未识别到需要交接的 DevEco/Hvigor 构建日志修复任务。");
  }
  (report.devecoBuildLogTasks || []).forEach((item, index) => {
    lines.push(`### Task-${index + 1}. ${item.title}`);
    lines.push("");
    lines.push(`- 任务 ID：${item.taskId}`);
    lines.push(`- 分类：${item.categoryLabel}`);
    lines.push(`- 来源类型：${item.sourceIssueType}`);
    lines.push(`- 修复顺序：${item.triageOrder}`);
    lines.push(`- 首个失败点：${item.isFirstFailure ? "是" : "否"}`);
    if (item.blockedByTaskId) lines.push(`- 前置任务：${item.blockedByTaskId}`);
    if (item.triageLane) lines.push(`- 分诊泳道：${item.triageLane}`);
    if (item.triageReason) lines.push(`- 分诊理由：${item.triageReason}`);
    lines.push(`- 来源日志信号数：${item.sourceIssueCount || 1}`);
    lines.push(`- 重复日志信号数：${item.duplicateIssueCount || 0}`);
    if (item.dedupeKey) lines.push(`- 聚合键：${item.dedupeKey}`);
    if (item.dedupeReason) lines.push(`- 聚合说明：${item.dedupeReason}`);
    if ((item.relatedEvidence || []).length > 1) {
      lines.push("- 相关证据行：");
      item.relatedEvidence.forEach((evidence) => {
        lines.push(`  - \`${evidence.file || ""}:${evidence.line || 1}\` ${evidence.excerpt || ""}`.trimEnd());
      });
    }
    lines.push(`- 优先级：${item.priority}`);
    lines.push(`- 状态：${item.status}`);
    lines.push(`- 负责人角色：${item.ownerRole}`);
    if (item.ownerLane) lines.push(`- 分派通道：${item.ownerLane}`);
    if (item.primaryOwnerRole) lines.push(`- 主责角色：${item.primaryOwnerRole}`);
    if ((item.supportingOwnerRoles || []).length > 0) lines.push(`- 协作角色：${item.supportingOwnerRoles.join("、")}`);
    if (item.ownerHandoffReason) lines.push(`- 分派理由：${item.ownerHandoffReason}`);
    if (item.ownerNextAction) lines.push(`- 负责人下一步：${item.ownerNextAction}`);
    if (item.ownership) {
      lines.push(`- 真实分派：${item.ownership.assignmentReady ? "已补齐" : "未就绪"}，owner=${item.ownership.owner || "缺失"}，team=${item.ownership.team || "缺失"}`);
    }
    if (item.evidenceClosure) {
      lines.push(`- 修复证据：${item.evidenceClosure.closureReady ? "已关闭" : "未关闭"}，reviewer=${item.evidenceClosure.reviewer || "缺失"}，status=${item.evidenceClosure.status || "缺失"}，result=${item.evidenceClosure.result || "缺失"}`);
      if ((item.evidenceClosure.evidenceRefs || []).length > 0) lines.push(`- 修复证据引用：${item.evidenceClosure.evidenceRefs.join("；")}`);
    }
    lines.push(`- 证据：\`${item.evidence.file}:${item.evidence.line}\` ${item.evidence.excerpt || ""}`.trimEnd());
    lines.push(`- 下一步：${item.nextActions.join("；")}`);
    lines.push(`- 验收：${item.acceptanceCriteria.join("；")}`);
    lines.push(`- 测试矩阵：${item.testMatrix.join("、")}`);
    lines.push(`- 交接说明：${item.handoffNote}`);
    lines.push(`- 本地边界：${item.localBoundary.join("；")}`);
    lines.push("");
  });

  lines.push("## 支付/IAP 接入检查清单");
  lines.push("");
  if (report.commercialChecklist.length === 0) {
    lines.push("未识别到支付、IAP 或订阅接入线索。");
  }
  report.commercialChecklist.forEach((item, index) => {
    lines.push(`### ${index + 1}. ${item.title}`);
    lines.push("");
    lines.push(`- 负责人建议：${item.owner}`);
    if (item.riskKind) lines.push(`- 风险类型：${item.riskKind}`);
    if (item.sourceLanguage) lines.push(`- 来源语言：${item.sourceLanguage}`);
    lines.push(`- 证据：\`${item.evidence.file}:${item.evidence.line}\` ${item.evidence.excerpt || ""}`.trimEnd());
    if ((item.arktsApiUsages || []).length > 0) {
      lines.push("- ArkTS IAP API 证据：");
      item.arktsApiUsages.forEach((usage) => {
        lines.push(`  - ${usage.apiKind} ${usage.module || usage.symbol || "iap"}（${usage.evidence.file}:${usage.evidence.line}）`);
      });
    }
    lines.push("- 检查项：");
    item.checklist.forEach((check) => lines.push(`  - ${check}`));
    lines.push(`- 验收口径：${item.acceptance.join("；")}`);
    if (item.validationReview) {
      lines.push("- IAP 购买闭环证据：");
      if (item.validationReview.signals.length === 0) {
        lines.push("  - 未识别到本地购买确认、消耗、purchaseToken、服务端校验、恢复购买或权益发放信号。");
      } else {
        item.validationReview.signals.forEach((signal) => {
          lines.push(`  - 信号：${signal.signal} / ${signal.api || "未识别"}（${signal.evidence.file}:${signal.evidence.line}），动作：${signal.action}`);
        });
      }
      if (item.validationReview.issues.length > 0) {
        lines.push("- IAP 购买闭环缺口：");
        item.validationReview.issues.forEach((issue) => {
          const target = issue.dependency || issue.arktsApiUsage?.symbol || issue.arktsApiUsage?.module || "IAPKit";
          const language = issue.sourceLanguage ? `${issue.sourceLanguage} ` : "";
          lines.push(`  - ${language}${target} 缺少本地可见闭环证据；期望信号：${issue.requiredSignals.join("、")}；已发现：${issue.presentSignals.join("、") || "无"}；动作：${issue.action}`);
        });
      }
    }
    lines.push("");
  });

  lines.push("## 账号登录/OAuth 迁移清单");
  lines.push("");
  if (report.accountAuthChecklist.length === 0) {
    lines.push("未识别到账号登录、OAuth 或身份 SDK 迁移线索。");
  }
  report.accountAuthChecklist.forEach((item, index) => {
    lines.push(`### ${index + 1}. ${item.title}`);
    lines.push("");
    lines.push(`- 负责人建议：${item.owner}`);
    if (item.provider) lines.push(`- 账号提供方：${item.provider}`);
    if (item.dependency) lines.push(`- 依赖：${item.dependency}`);
    lines.push(`- 风险类型：${item.riskKind}`);
    lines.push(`- 涉及主题：${item.topics.join("、") || "未识别"}`);
    lines.push(`- 证据：\`${item.evidence.file}:${item.evidence.line}\` ${item.evidence.excerpt || ""}`.trimEnd());
    if (item.callbackLinks.length > 0) {
      lines.push("- OAuth/登录回跳：");
      item.callbackLinks.forEach((callback) => {
        const target = [callback.scheme ? `${callback.scheme}:` : "", callback.host ? `//${callback.host}` : "", callback.path || callback.pathPrefix || callback.pathPattern || ""].join("");
        lines.push(`  - ${target || callback.componentName || "callback"}（${callback.evidence.file}:${callback.evidence.line}）`);
      });
    }
    if ((item.arktsApiUsages || []).length > 0) {
      lines.push("- ArkTS 账号 API 证据：");
      item.arktsApiUsages.forEach((usage) => {
        lines.push(`  - ${usage.apiKind} ${usage.module || usage.symbol || "account_auth"}（${usage.evidence.file}:${usage.evidence.line}）`);
      });
    }
    lines.push("- 检查项：");
    item.checklist.forEach((check) => lines.push(`  - ${check}`));
    lines.push(`- 验收口径：${item.acceptance.join("；")}`);
    if (item.validationReview) {
      lines.push("- 账号登录/OAuth 闭环证据：");
      if (item.validationReview.signals.length === 0) {
        lines.push("  - 未识别到本地 ID token/auth code/access token、token/session、服务端校验、退出登录或撤销授权信号。");
      } else {
        item.validationReview.signals.forEach((signal) => {
          lines.push(`  - 信号：${signal.signal} / ${signal.api || "未识别"}（${signal.evidence.file}:${signal.evidence.line}），动作：${signal.action}`);
        });
      }
      if (item.validationReview.issues.length > 0) {
        lines.push("- 账号登录/OAuth 闭环缺口：");
        item.validationReview.issues.forEach((issue) => {
          const target = issue.dependency || issue.callback?.host || "account callback";
          lines.push(`  - ${target} 缺少本地可见闭环证据；期望信号：${issue.requiredSignals.join("、")}；已发现：${issue.presentSignals.join("、") || "无"}；动作：${issue.action}`);
        });
      }
    }
    lines.push("");
  });

  lines.push("## Android 组件迁移清单");
  lines.push("");
  if (report.androidComponents.length === 0) {
    lines.push("未识别到 Android Manifest 组件。");
  }
  report.androidComponents.forEach((item, index) => {
    lines.push(`### ${index + 1}. ${item.type} ${item.name}`);
    lines.push("");
    lines.push(`- exported：${item.exported || "未声明"}`);
    lines.push(`- intent-filter 数：${item.intentFilters}`);
    lines.push(`- 需要专项复核：${item.reviewRequired ? "是" : "否"}`);
    lines.push(`- 迁移风险：${item.migrationRisk}`);
    lines.push(`- 迁移动作：${item.migrationAction}`);
    lines.push(`- 证据：\`${item.evidence.file}:${item.evidence.line}\``);
    lines.push("");
  });

  lines.push("## Android 深链/App Links 迁移清单");
  lines.push("");
  if (report.androidDeepLinks.length === 0) {
    lines.push("未识别到 Android 深链或 App Links 信号。");
  }
  report.androidDeepLinks.forEach((item, index) => {
    const target = [item.scheme ? `${item.scheme}:` : "", item.host ? `//${item.host}` : "", item.path || item.pathPrefix || item.pathPattern || ""].join("");
    lines.push(`### ${index + 1}. ${target || item.componentName || "deep link"}`);
    lines.push("");
    lines.push(`- 组件：${item.componentType} ${item.componentName}`);
    lines.push(`- autoVerify：${item.autoVerify ? "true" : "false"}`);
    lines.push(`- BROWSABLE：${item.browsable ? "true" : "false"}`);
    if (item.scheme) lines.push(`- scheme：${item.scheme}`);
    if (item.host) lines.push(`- host：${item.host}`);
    if (item.path) lines.push(`- path：${item.path}`);
    if (item.pathPrefix) lines.push(`- pathPrefix：${item.pathPrefix}`);
    if (item.pathPattern) lines.push(`- pathPattern：${item.pathPattern}`);
    lines.push(`- 迁移风险：${item.migrationRisk}`);
    lines.push(`- 迁移动作：${item.migrationAction}`);
    lines.push(`- 证据：\`${item.evidence.file}:${item.evidence.line}\` ${item.evidence.excerpt || ""}`.trimEnd());
    if (item.validationReview) {
      lines.push("- 深链/App Links 回调闭环证据：");
      if (item.validationReview.signals.length === 0) {
        lines.push("  - 未识别到本地 Intent URI 接收、URI 参数解析、路由分发、scheme/host allowlist、OAuth/支付回调、错误回退或域名验证记录。");
      } else {
        item.validationReview.signals.forEach((signal) => {
          lines.push(`  - 信号：${signal.signal} / ${signal.api || "未识别"}（${signal.evidence.file}:${signal.evidence.line}），动作：${signal.action}`);
        });
      }
      if (item.validationReview.issues.length > 0) {
        lines.push("- 深链/App Links 回调闭环缺口：");
        item.validationReview.issues.forEach((issue) => {
          lines.push(`  - 缺少本地可见回调闭环证据；期望信号：${issue.requiredSignals.join("、")}；已发现：${issue.presentSignals.join("、") || "无"}；动作：${issue.action}`);
        });
      }
    }
    lines.push("");
  });

  lines.push("## WebView/ArkWeb 迁移清单");
  lines.push("");
  if (report.androidWebViewSignals.length === 0) {
    lines.push("未识别到 WebView、ArkWeb、JSBridge、上传或下载专项信号。");
  }
  report.androidWebViewSignals.forEach((item, index) => {
    lines.push(`### ${index + 1}. ${item.api || item.signal || item.kind}`);
    lines.push("");
    lines.push(`- 信号：${item.signal}`);
    lines.push(`- API：${item.api || "未识别"}`);
    lines.push(`- 主题：${item.topics.join("、") || "未识别"}`);
    lines.push(`- 迁移风险：${item.migrationRisk}`);
    lines.push(`- 迁移动作：${item.migrationAction}`);
    lines.push(`- 证据：\`${item.evidence.file}:${item.evidence.line}\` ${item.evidence.excerpt || ""}`.trimEnd());
    if (item.validationReview) {
      lines.push("- WebView/ArkWeb 闭环证据：");
      if (item.validationReview.signals.length === 0) {
        lines.push("  - 未识别到本地导航 allowlist、JSBridge 输入校验、文件选择回调、下载保存、cookie/session 清理或 WebView/ArkWeb 安全硬化信号。");
      } else {
        item.validationReview.signals.forEach((signal) => {
          lines.push(`  - 信号：${signal.signal} / ${signal.api || "未识别"}（${signal.evidence.file}:${signal.evidence.line}），动作：${signal.action}`);
        });
      }
      if (item.validationReview.issues.length > 0) {
        lines.push("- WebView/ArkWeb 闭环缺口：");
        item.validationReview.issues.forEach((issue) => {
          lines.push(`  - 缺少本地可见迁移闭环证据；期望信号：${issue.requiredSignals.join("、")}；已发现：${issue.presentSignals.join("、") || "无"}；动作：${issue.action}`);
        });
      }
    }
    lines.push("");
  });

  lines.push("## Android 地图 SDK/MapView 迁移清单");
  lines.push("");
  if (report.androidMapSignals.length === 0) {
    lines.push("未识别到 Android 地图 SDK、MapView、Marker/Overlay 或 Camera 专项信号。");
  }
  report.androidMapSignals.forEach((item, index) => {
    lines.push(`### ${index + 1}. ${item.api || item.signal || item.kind}`);
    lines.push("");
    lines.push(`- 信号：${item.signal}`);
    lines.push(`- API/依赖：${item.api || item.dependency || "未识别"}`);
    if (item.vendor) lines.push(`- 供应商：${item.vendor}`);
    if (item.matrixId) lines.push(`- SDK 矩阵：${item.matrixId}`);
    lines.push(`- 主题：${item.topics.join("、") || "未识别"}`);
    lines.push(`- 迁移风险：${item.migrationRisk}`);
    lines.push(`- 迁移动作：${item.migrationAction}`);
    lines.push(`- 证据：\`${item.evidence.file}:${item.evidence.line}\` ${item.evidence.excerpt || ""}`.trimEnd());
    if (item.validationReview) {
      lines.push("- 地图闭环证据：");
      if (item.validationReview.signals.length === 0) {
        lines.push("  - 未识别到本地 MapView 生命周期、地图加载完成/失败兜底、Marker/Overlay 校验、Camera/Viewport 校验、离线/弱网兜底或真机地图矩阵信号。");
      } else {
        item.validationReview.signals.forEach((signal) => {
          lines.push(`  - 信号：${signal.signal} / ${signal.api || "未识别"}（${signal.evidence.file}:${signal.evidence.line}），动作：${signal.action}`);
        });
      }
      if (item.validationReview.issues.length > 0) {
        lines.push("- 地图闭环缺口：");
        item.validationReview.issues.forEach((issue) => {
          lines.push(`  - 缺少本地可见闭环证据；期望信号：${issue.requiredSignals.join("、")}；已发现：${issue.presentSignals.join("、") || "无"}；动作：${issue.action}`);
        });
      }
    }
    lines.push("");
  });

  lines.push("## Android/ArkTS 定位迁移清单");
  lines.push("");
  if (report.androidLocationSignals.length === 0) {
    lines.push("未识别到 Android/ArkTS 定位专项信号。");
  }
  report.androidLocationSignals.forEach((item, index) => {
    lines.push(`### ${index + 1}. ${item.api || item.signal || item.kind}`);
    lines.push("");
    lines.push(`- 信号：${item.signal}`);
    lines.push(`- API/权限：${item.api || item.permission || "未识别"}`);
    if (item.sourceLanguage) lines.push(`- 来源：${item.sourceLanguage}`);
    if (item.arktsApiUsage) lines.push(`- ArkTS API：${item.arktsApiUsage.module || item.arktsApiUsage.symbol || "未识别"}（${item.arktsApiUsage.file}:${item.arktsApiUsage.line}）`);
    if (item.componentType) lines.push(`- 组件类型：${item.componentType}`);
    if (item.foregroundServiceType) lines.push(`- foregroundServiceType：${item.foregroundServiceType}`);
    lines.push(`- 主题：${item.topics.join("、") || "未识别"}`);
    lines.push(`- 迁移风险：${item.migrationRisk}`);
    lines.push(`- 迁移动作：${item.migrationAction}`);
    lines.push(`- 证据：\`${item.evidence.file}:${item.evidence.line}\` ${item.evidence.excerpt || ""}`.trimEnd());
    if (item.validationReview) {
      lines.push("- 定位闭环证据：");
      if (item.validationReview.signals.length === 0) {
        lines.push("  - 未识别到本地权限拒绝、粗略/精确降级、provider/GMS 降级、定位结果/错误回调、停止订阅、地理围栏事件、频率耗电治理或真机定位矩阵信号。");
      } else {
        item.validationReview.signals.forEach((signal) => {
          lines.push(`  - 信号：${signal.signal} / ${signal.api || "未识别"}（${signal.evidence.file}:${signal.evidence.line}），动作：${signal.action}`);
        });
      }
      if (item.validationReview.issues.length > 0) {
        lines.push("- 定位闭环缺口：");
        item.validationReview.issues.forEach((issue) => {
          lines.push(`  - 缺少本地可见闭环证据；期望信号：${issue.requiredSignals.join("、")}；已发现：${issue.presentSignals.join("、") || "无"}；动作：${issue.action}`);
        });
      }
    }
    lines.push("");
  });

  lines.push("## Android 分享/系统 Intent 迁移清单");
  lines.push("");
  if (report.androidShareIntents.length === 0) {
    lines.push("未识别到 Android 分享 Intent、Sharesheet 或 FileProvider 分享信号。");
  }
  report.androidShareIntents.forEach((item, index) => {
    lines.push(`### ${index + 1}. ${item.action || item.sourcePattern || item.kind}`);
    lines.push("");
    lines.push(`- 信号类型：${item.kind}`);
    if (item.componentName) lines.push(`- 组件：${item.componentType} ${item.componentName}`);
    if (item.mimeType) lines.push(`- MIME：${item.mimeType}`);
    lines.push(`- 使用 FileProvider：${item.usesFileProvider ? "是" : "否"}`);
    lines.push(`- URI 读授权：${item.grantsReadPermission ? "是" : "否"}`);
    lines.push(`- 迁移风险：${item.migrationRisk}`);
    lines.push(`- 迁移动作：${item.migrationAction}`);
    lines.push(`- 证据：\`${item.evidence.file}:${item.evidence.line}\` ${item.evidence.excerpt || ""}`.trimEnd());
    if (item.validationReview) {
      lines.push("- 分享/系统 Intent 闭环证据：");
      if (item.validationReview.signals.length === 0) {
        lines.push("  - 未识别到本地无接收端降级、分享结果/取消处理、接收 payload 解析、URI 授权生命周期、MIME/大小校验、多附件处理或真机分享矩阵信号。");
      } else {
        item.validationReview.signals.forEach((signal) => {
          lines.push(`  - 信号：${signal.signal} / ${signal.api || "未识别"}（${signal.evidence.file}:${signal.evidence.line}），动作：${signal.action}`);
        });
      }
      if (item.validationReview.issues.length > 0) {
        lines.push("- 分享/系统 Intent 闭环缺口：");
        item.validationReview.issues.forEach((issue) => {
          lines.push(`  - 类型：${issue.type}`);
          lines.push(`    - 期望组合：${issue.requiredPattern || issue.requiredSignals.join("、")}`);
          lines.push(`    - 已发现：${issue.presentSignals.join("、") || "无"}`);
          lines.push(`    - 动作：${issue.action}`);
          lines.push(`    - 证据：\`${issue.evidence.file}:${issue.evidence.line}\` ${issue.evidence.excerpt || ""}`.trimEnd());
        });
      }
    }
    lines.push("");
  });

  lines.push("## 通知/推送迁移清单");
  lines.push("");
  if (report.androidNotificationSignals.length === 0) {
    lines.push("未识别到通知/推送专项信号。");
  }
  report.androidNotificationSignals.forEach((item, index) => {
    lines.push(`### ${index + 1}. ${item.kind} ${item.name}`);
    lines.push("");
    lines.push(`- 信号：${item.signal}`);
    if (item.componentType) lines.push(`- 组件类型：${item.componentType}`);
    if (item.permission) lines.push(`- 权限：${item.permission}`);
    if (item.dependency) lines.push(`- 依赖：${item.dependency}`);
    if (item.vendor) lines.push(`- 供应商：${item.vendor}`);
    lines.push(`- 迁移风险：${item.migrationRisk}`);
    lines.push(`- 涉及主题：${item.topics.join("、") || "未识别"}`);
    lines.push(`- 迁移动作：${item.migrationAction}`);
    lines.push(`- 证据：\`${item.evidence.file}:${item.evidence.line}\` ${item.evidence.excerpt || ""}`.trimEnd());
    if (item.validationReview) {
      lines.push("- 通知/推送闭环证据：");
      if (item.validationReview.signals.length === 0) {
        lines.push("  - 未识别到本地 push token、token 上传、消息接收、通知渠道、通知展示、点击跳转、权限降级、token 生命周期、幂等/重试或真机矩阵信号。");
      } else {
        item.validationReview.signals.forEach((signal) => {
          lines.push(`  - 信号：${signal.signal} / ${signal.api || "未识别"}（${signal.evidence.file}:${signal.evidence.line}），动作：${signal.action}`);
        });
      }
      if (item.validationReview.issues.length > 0) {
        lines.push("- 通知/推送闭环缺口：");
        item.validationReview.issues.forEach((issue) => {
          const target = issue.dependency || issue.component?.name || issue.permission || "notification/push";
          lines.push(`  - ${target} 缺少本地可见闭环证据；期望组合：${issue.requiredPattern || issue.requiredSignals.join("、")}；已发现：${issue.presentSignals.join("、") || "无"}；动作：${issue.action}`);
        });
      }
    }
    lines.push("");
  });

  lines.push("## Android Provider 数据边界清单");
  lines.push("");
  if (report.androidProviderBoundaries.length === 0) {
    lines.push("未识别到 Android Provider 数据边界。");
  }
  report.androidProviderBoundaries.forEach((item, index) => {
    lines.push(`### ${index + 1}. ${item.name}`);
    lines.push("");
    lines.push(`- authorities：${item.authorities || "未声明"}`);
    lines.push(`- exported：${item.exported || "未声明"}`);
    lines.push(`- readPermission：${item.readPermission || "未声明"}`);
    lines.push(`- writePermission：${item.writePermission || "未声明"}`);
    lines.push(`- grantUriPermissions：${item.grantUriPermissions || "未声明"}`);
    lines.push(`- grant-uri-permission 数：${item.grantUriPermissionCount}`);
    lines.push(`- path-permission 数：${item.pathPermissionCount}`);
    lines.push(`- 迁移风险：${item.migrationRisk}`);
    lines.push(`- 迁移动作：${item.migrationAction}`);
    lines.push(`- 证据：\`${item.evidence.file}:${item.evidence.line}\` ${item.evidence.excerpt || ""}`.trimEnd());
    lines.push("");
  });

  lines.push("## Android 后台任务调度迁移清单");
  lines.push("");
  if (report.androidBackgroundTaskSignals.length === 0) {
    lines.push("未识别到 Android 后台任务调度专项信号。");
  }
  report.androidBackgroundTaskSignals.forEach((item, index) => {
    lines.push(`### ${index + 1}. ${item.kind} ${item.api || item.name || item.signal}`);
    lines.push("");
    lines.push(`- 信号：${item.signal}`);
    if (item.permission) lines.push(`- 权限：${item.permission}`);
    if (item.action) lines.push(`- 触发 action：${item.action}`);
    if (item.componentName) lines.push(`- 组件：${item.componentType} ${item.componentName}`);
    if (item.exported) lines.push(`- exported：${item.exported}`);
    if (item.foregroundServiceType) lines.push(`- 前台服务类型：${item.foregroundServiceType}`);
    if (item.dependency) lines.push(`- 依赖：${item.dependency}`);
    if (item.vendor) lines.push(`- 供应商：${item.vendor}`);
    if (item.sourcePattern) lines.push(`- 源码模式：${item.sourcePattern}`);
    lines.push(`- 任务主题：${item.topics.join("、") || "未识别"}`);
    lines.push(`- 迁移风险：${item.migrationRisk}`);
    lines.push(`- 迁移动作：${item.migrationAction}`);
    lines.push(`- 证据：\`${item.evidence.file}:${item.evidence.line}\` ${item.evidence.excerpt || ""}`.trimEnd());
    if (item.validationReview) {
      lines.push("- 后台任务调度闭环证据：");
      if (item.validationReview.signals.length === 0) {
        lines.push("  - 未识别到本地 Worker 结果/重试、唯一任务幂等、约束降级、精确闹钟拒绝降级、PendingIntent 生命周期、开机重排队、前台服务通知、省电治理或真机矩阵信号。");
      } else {
        item.validationReview.signals.forEach((signal) => {
          lines.push(`  - 信号：${signal.signal} / ${signal.api || "未识别"}（${signal.evidence.file}:${signal.evidence.line}），动作：${signal.action}`);
        });
      }
      if (item.validationReview.issues.length > 0) {
        lines.push("- 后台任务调度闭环缺口：");
        item.validationReview.issues.forEach((issue) => {
          lines.push(`  - 类型：${issue.type}`);
          lines.push(`    - 期望组合：${issue.requiredPattern || issue.requiredSignals.join("、")}`);
          lines.push(`    - 已发现：${issue.presentSignals.join("、") || "无"}`);
          lines.push(`    - 动作：${issue.action}`);
          lines.push(`    - 证据：\`${issue.evidence.file}:${issue.evidence.line}\` ${issue.evidence.excerpt || ""}`.trimEnd());
        });
      }
    }
    lines.push("");
  });

  lines.push("## Android 存储/文件迁移清单");
  lines.push("");
  if (report.androidStorageSignals.length === 0) {
    lines.push("未识别到 Android/ArkTS 存储/文件专项信号。");
  }
  report.androidStorageSignals.forEach((item, index) => {
    lines.push(`### ${index + 1}. ${item.kind} ${item.name}`);
    lines.push("");
    lines.push(`- 信号：${item.signal}`);
    if (item.sourceLanguage) lines.push(`- 来源：${item.sourceLanguage}`);
    if (item.permission) lines.push(`- 权限：${item.permission}`);
    if (item.provider) lines.push(`- Provider：${item.provider}`);
    if (item.authorities) lines.push(`- authorities：${item.authorities}`);
    if (item.dependency) lines.push(`- 依赖：${item.dependency}`);
    if (item.vendor) lines.push(`- 供应商：${item.vendor}`);
    if (item.arktsApiUsage) lines.push(`- ArkTS API：${item.arktsApiUsage.module || item.arktsApiUsage.symbol || "未识别"}（${item.arktsApiUsage.file}:${item.arktsApiUsage.line}）`);
    lines.push(`- 数据主题：${item.topics.join("、") || "未识别"}`);
    lines.push(`- 迁移风险：${item.migrationRisk}`);
    lines.push(`- 迁移动作：${item.migrationAction}`);
    lines.push(`- 证据：\`${item.evidence.file}:${item.evidence.line}\` ${item.evidence.excerpt || ""}`.trimEnd());
    if (item.validationReview) {
      lines.push("- 存储/文件读写闭环证据：");
      if (item.validationReview.signals.length === 0) {
        lines.push("  - 未识别到本地 Content URI 读写、应用私有目录、MediaStore scoped 写入、URI 权限生命周期、MIME/大小校验或导入导出错误恢复信号。");
      } else {
        item.validationReview.signals.forEach((signal) => {
          lines.push(`  - 信号：${signal.signal} / ${signal.api || "未识别"}（${signal.evidence.file}:${signal.evidence.line}），动作：${signal.action}`);
        });
      }
      if (item.validationReview.issues.length > 0) {
        lines.push("- 存储/文件读写闭环缺口：");
        item.validationReview.issues.forEach((issue) => {
          lines.push(`  - 缺少本地可见读写闭环证据；期望信号：${issue.requiredSignals.join("、")}；已发现：${issue.presentSignals.join("、") || "无"}；动作：${issue.action}`);
        });
      }
    }
    lines.push("");
  });

  lines.push("## Android/ArkTS 相机/相册/媒体选择迁移清单");
  lines.push("");
  if (report.androidMediaSignals.length === 0) {
    lines.push("未识别到 Android/ArkTS 相机/相册/媒体选择专项信号。");
  }
  report.androidMediaSignals.forEach((item, index) => {
    lines.push(`### ${index + 1}. ${item.kind} ${item.api || item.name || item.signal}`);
    lines.push("");
    lines.push(`- 信号：${item.signal}`);
    if (item.permission) lines.push(`- 权限：${item.permission}`);
    if (item.action) lines.push(`- Intent action：${item.action}`);
    if (item.componentName) lines.push(`- 组件：${item.componentType} ${item.componentName}`);
    if (item.mimeType) lines.push(`- MIME：${item.mimeType}`);
    if (item.dependency) lines.push(`- 依赖：${item.dependency}`);
    if (item.vendor) lines.push(`- 供应商：${item.vendor}`);
    if (item.sourcePattern) lines.push(`- 源码模式：${item.sourcePattern}`);
    if (item.sourceLanguage) lines.push(`- 来源语言：${item.sourceLanguage}`);
    if (item.arktsApiUsage) lines.push(`- ArkTS API：${item.arktsApiUsage.module || item.arktsApiUsage.symbol || "未识别"}（${item.arktsApiUsage.file}:${item.arktsApiUsage.line}）`);
    lines.push(`- 媒体主题：${item.topics.join("、") || "未识别"}`);
    lines.push(`- 迁移风险：${item.migrationRisk}`);
    lines.push(`- 迁移动作：${item.migrationAction}`);
    lines.push(`- 证据：\`${item.evidence.file}:${item.evidence.line}\` ${item.evidence.excerpt || ""}`.trimEnd());
    if (item.validationReview) {
      lines.push("- 相机/相册/媒体选择闭环证据：");
      if (item.validationReview.signals.length === 0) {
        lines.push("  - 未识别到本地 ActivityResult 回调、拍摄输出 URI、CameraX 生命周期、媒体 URI 处理、EXIF 隐私、MIME/大小校验或取消/错误恢复信号。");
      } else {
        item.validationReview.signals.forEach((signal) => {
          lines.push(`  - 信号：${signal.signal} / ${signal.api || "未识别"}（${signal.evidence.file}:${signal.evidence.line}），动作：${signal.action}`);
        });
      }
      if (item.validationReview.issues.length > 0) {
        lines.push("- 相机/相册/媒体选择闭环缺口：");
        item.validationReview.issues.forEach((issue) => {
          lines.push(`  - 缺少本地可见闭环证据；期望信号：${issue.requiredSignals.join("、")}；已发现：${issue.presentSignals.join("、") || "无"}；动作：${issue.action}`);
        });
      }
    }
    lines.push("");
  });

  lines.push("## ArkTS 音频/麦克风迁移清单");
  lines.push("");
  if (report.audioMicrophoneSignals.length === 0) {
    lines.push("未识别到 ArkTS 音频/麦克风专项信号。");
  }
  report.audioMicrophoneSignals.forEach((item, index) => {
    lines.push(`### ${index + 1}. ${item.kind} ${item.api || item.name || item.signal}`);
    lines.push("");
    lines.push(`- 信号：${item.signal}`);
    if (item.sourceLanguage) lines.push(`- 来源语言：${item.sourceLanguage}`);
    if (item.arktsApiUsage) lines.push(`- ArkTS API：${item.arktsApiUsage.module || item.arktsApiUsage.symbol || "未识别"}（${item.arktsApiUsage.file}:${item.arktsApiUsage.line}）`);
    if (item.sourcePattern) lines.push(`- 源码模式：${item.sourcePattern}`);
    lines.push(`- 音频主题：${item.topics.join("、") || "未识别"}`);
    lines.push(`- 迁移风险：${item.migrationRisk}`);
    lines.push(`- 迁移动作：${item.migrationAction}`);
    lines.push(`- 证据：\`${item.evidence.file}:${item.evidence.line}\` ${item.evidence.excerpt || ""}`.trimEnd());
    if (item.validationReview) {
      lines.push("- 音频/麦克风闭环证据：");
      if (item.validationReview.signals.length === 0) {
        lines.push("  - 未识别到本地 MICROPHONE 授权/拒绝、录音开始/停止、资源释放、BusinessError/中断恢复、格式/时长/大小治理、录音提示/隐私材料或目标真机矩阵信号。");
      } else {
        item.validationReview.signals.forEach((signal) => {
          lines.push(`  - 信号：${signal.signal} / ${signal.api || "未识别"}（${signal.evidence.file}:${signal.evidence.line}），动作：${signal.action}`);
        });
      }
      if (item.validationReview.issues.length > 0) {
        lines.push("- 音频/麦克风闭环缺口：");
        item.validationReview.issues.forEach((issue) => {
          lines.push(`  - 缺少本地可见闭环证据；期望信号：${issue.requiredSignals.join("、")}；已发现：${issue.presentSignals.join("、") || "无"}；动作：${issue.action}`);
        });
      }
    }
    lines.push("");
  });

  lines.push("## ArkTS 网络请求迁移清单");
  lines.push("");
  if (report.networkRequestSignals.length === 0) {
    lines.push("未识别到 ArkTS 网络请求专项信号。");
  }
  report.networkRequestSignals.forEach((item, index) => {
    lines.push(`### ${index + 1}. ${item.kind} ${item.api || item.name || item.signal}`);
    lines.push("");
    lines.push(`- 信号：${item.signal}`);
    if (item.sourceLanguage) lines.push(`- 来源语言：${item.sourceLanguage}`);
    if (item.arktsApiUsage) lines.push(`- ArkTS API：${item.arktsApiUsage.module || item.arktsApiUsage.symbol || "未识别"}（${item.arktsApiUsage.file}:${item.arktsApiUsage.line}）`);
    if (item.sourcePattern) lines.push(`- 源码模式：${item.sourcePattern}`);
    lines.push(`- 网络主题：${item.topics.join("、") || "未识别"}`);
    lines.push(`- 迁移风险：${item.migrationRisk}`);
    lines.push(`- 迁移动作：${item.migrationAction}`);
    lines.push(`- 证据：\`${item.evidence.file}:${item.evidence.line}\` ${item.evidence.excerpt || ""}`.trimEnd());
    if (item.validationReview) {
      lines.push("- 网络请求闭环证据：");
      if (item.validationReview.signals.length === 0) {
        lines.push("  - 未识别到本地响应码/结果解析、BusinessError/断网/超时恢复、重试幂等、httpRequest.destroy/cancel、HTTPS/域名/header 治理、上传下载限制或目标真机弱网矩阵信号。");
      } else {
        item.validationReview.signals.forEach((signal) => {
          lines.push(`  - 信号：${signal.signal} / ${signal.api || "未识别"}（${signal.evidence.file}:${signal.evidence.line}），动作：${signal.action}`);
        });
      }
      if (item.validationReview.issues.length > 0) {
        lines.push("- 网络请求闭环缺口：");
        item.validationReview.issues.forEach((issue) => {
          lines.push(`  - 缺少本地可见闭环证据；期望信号：${issue.requiredSignals.join("、")}；已发现：${issue.presentSignals.join("、") || "无"}；动作：${issue.action}`);
        });
      }
    }
    lines.push("");
  });

  lines.push("## Android 蓝牙/BLE/NFC/扫码设备能力迁移清单");
  lines.push("");
  if (report.androidDeviceCapabilitySignals.length === 0) {
    lines.push("未识别到 Android 蓝牙/BLE/NFC/扫码设备能力专项信号。");
  }
  report.androidDeviceCapabilitySignals.forEach((item, index) => {
    lines.push(`### ${index + 1}. ${item.kind} ${item.api || item.name || item.signal}`);
    lines.push("");
    lines.push(`- 信号：${item.signal}`);
    lines.push(`- 来源语言：${item.sourceLanguage || "android"}`);
    if (item.permission) lines.push(`- 权限：${item.permission}`);
    if (item.feature) lines.push(`- 硬件能力：${item.feature}`);
    if (item.required) lines.push(`- required：${item.required}`);
    if (item.dependency) lines.push(`- 依赖：${item.dependency}`);
    if (item.vendor) lines.push(`- 供应商：${item.vendor}`);
    if (item.sourcePattern) lines.push(`- 源码模式：${item.sourcePattern}`);
    lines.push(`- 设备主题：${item.topics.join("、") || "未识别"}`);
    lines.push(`- 迁移风险：${item.migrationRisk}`);
    lines.push(`- 迁移动作：${item.migrationAction}`);
    if (item.arktsApiUsage) lines.push(`- ArkTS API：${item.arktsApiUsage.module || ""} ${item.arktsApiUsage.symbol || ""}`.trimEnd());
    lines.push(`- 证据：\`${item.evidence.file}:${item.evidence.line}\` ${item.evidence.excerpt || ""}`.trimEnd());
    lines.push("");
  });

  lines.push("## Android 生物认证/Keystore/加密存储迁移清单");
  lines.push("");
  if (report.androidSecuritySignals.length === 0) {
    lines.push("未识别到 Android 生物认证、Keystore 或加密存储专项信号。");
  }
  report.androidSecuritySignals.forEach((item, index) => {
    lines.push(`### ${index + 1}. ${item.kind} ${item.api || item.name || item.signal}`);
    lines.push("");
    lines.push(`- 信号：${item.signal}`);
    if (item.permission) lines.push(`- 权限：${item.permission}`);
    if (item.dependency) lines.push(`- 依赖：${item.dependency}`);
    if (item.vendor) lines.push(`- 供应商：${item.vendor}`);
    if (item.sourcePattern) lines.push(`- 源码模式：${item.sourcePattern}`);
    lines.push(`- 安全主题：${item.topics.join("、") || "未识别"}`);
    lines.push(`- 迁移风险：${item.migrationRisk}`);
    lines.push(`- 迁移动作：${item.migrationAction}`);
    lines.push(`- 证据：\`${item.evidence.file}:${item.evidence.line}\` ${item.evidence.excerpt || ""}`.trimEnd());
    if (item.validationReview) {
      lines.push("- 生物认证/Keystore/加密存储闭环证据：");
      if (item.validationReview.signals.length === 0) {
        lines.push("  - 未识别到本地认证回调、认证器能力降级、密钥生命周期、密钥失效恢复、安全存储生命周期、加密测试向量、安全存储异常恢复或真机安全矩阵信号。");
      } else {
        item.validationReview.signals.forEach((signal) => {
          lines.push(`  - 信号：${signal.signal} / ${signal.api || "未识别"}（${signal.evidence.file}:${signal.evidence.line}），动作：${signal.action}`);
        });
      }
      if (item.validationReview.issues.length > 0) {
        lines.push("- 生物认证/Keystore/加密存储闭环缺口：");
        item.validationReview.issues.forEach((issue) => {
          lines.push(`  - 缺少本地可见闭环证据；期望信号：${issue.requiredSignals.join("、")}；已发现：${issue.presentSignals.join("、") || "无"}；动作：${issue.action}`);
        });
      }
    }
    lines.push("");
  });

  lines.push("## Android 闭环验证任务");
  lines.push("");
  const taskOwnerCoverage = report.summary.androidValidationTaskOwnerCoverage || {};
  const taskEvidenceCoverage = report.summary.androidValidationTaskEvidenceCoverage || {};
  if (report.androidValidationTaskOwnersPath || report.androidValidationTaskOwnerGate?.enabled) {
    lines.push(`- Task owner 文件：${report.androidValidationTaskOwnersPath || "未提供"}`);
    lines.push(`- Task owner 覆盖：${taskOwnerCoverage.assignedTaskCount || 0}/${report.androidValidationTasks.length}，未分配 ${taskOwnerCoverage.unassignedTaskCount || 0}，占位 ${taskOwnerCoverage.placeholderTaskCount || 0}，过期映射 ${taskOwnerCoverage.staleTaskCount || 0}`);
    lines.push(`- Task owner 门禁：${report.androidValidationTaskOwnerGate.ok ? "通过" : "失败"}（${report.androidValidationTaskOwnerGate.scope}，缺 owner 文件：${report.androidValidationTaskOwnerGate.missingTaskOwnersPath ? "是" : "否"}，问题任务 ${report.androidValidationTaskOwnerGate.failedTaskCount} 个）`);
    lines.push("");
  }
  if (report.androidValidationTaskEvidencePath || report.androidValidationTaskEvidenceGate?.enabled) {
    lines.push(`- Task evidence 文件：${report.androidValidationTaskEvidencePath || "未提供"}`);
    lines.push(`- Task evidence 闭环：已关闭 ${taskEvidenceCoverage.closedTaskCount || 0}/${report.androidValidationTasks.length}，未关闭 ${taskEvidenceCoverage.openTaskCount || 0}，缺记录 ${taskEvidenceCoverage.missingTaskEvidenceCount || 0}，占位 ${taskEvidenceCoverage.placeholderTaskCount || 0}，阻断/失败 ${taskEvidenceCoverage.blockedTaskCount || 0}，过期映射 ${taskEvidenceCoverage.staleTaskCount || 0}`);
    lines.push(`- Task evidence 门禁：${report.androidValidationTaskEvidenceGate.ok ? "通过" : "失败"}（${report.androidValidationTaskEvidenceGate.scope}，缺 evidence 文件：${report.androidValidationTaskEvidenceGate.missingTaskEvidencePath ? "是" : "否"}，问题任务 ${report.androidValidationTaskEvidenceGate.failedTaskCount} 个）`);
    lines.push("");
  }
  if (report.androidValidationTaskReadinessGate?.enabled) {
    const gate = report.androidValidationTaskReadinessGate;
    lines.push(`- Task readiness 门禁：${gate.ok ? "通过" : "失败"}（${gate.scope}，缺 owner 文件：${gate.missingTaskOwnersPath ? "是" : "否"}，缺 evidence 文件：${gate.missingTaskEvidencePath ? "是" : "否"}，可复核 ${gate.readyTaskCount}/${report.androidValidationTasks.length}，问题任务 ${gate.failedTaskCount} 个）`);
    lines.push(`- Task readiness 缺口：owner+evidence 双缺口 ${gate.ownerAndEvidenceGapTaskCount}，owner 缺口 ${gate.ownerGapTaskCount}，evidence 缺口 ${gate.evidenceGapTaskCount}，blocked ${gate.blockedTaskCount}`);
    lines.push("");
  }
  if (report.androidValidationTasks.length === 0) {
    lines.push("未识别到 Android/IAP/OAuth/WebView/定位/分享/推送/后台任务/存储/媒体/设备能力/安全认证闭环证据缺口。");
  }
  report.androidValidationTasks.forEach((item, index) => {
    const ownership = item.ownership || {};
    const evidenceClosure = item.evidenceClosure || {};
    lines.push(`### Task-${index + 1}. ${item.title}`);
    lines.push("");
    lines.push(`- 任务 ID：${item.taskId}`);
    lines.push(`- 类别：${item.categoryLabel}`);
    lines.push(`- 优先级：${item.priority}`);
    lines.push(`- 状态：${item.status}`);
    lines.push(`- 负责人角色：${item.ownerRole}`);
    if (report.androidValidationTaskOwnersPath) {
      lines.push(`- 真实负责人：${ownership.owner || "未分配"}${ownership.team ? `（${ownership.team}）` : ""}`);
      lines.push(`- 负责人状态：${ownership.status || "未声明"} / ${ownership.priority || "未声明"}；可认领：${ownership.assignmentReady ? "是" : "否"}；占位：${ownership.placeholder ? ownership.placeholderFields.join("、") : "否"}`);
    }
    if (report.androidValidationTaskEvidencePath) {
      lines.push(`- 验收证据状态：${evidenceClosure.status || "未声明"} / ${evidenceClosure.result || "未声明"}；可关闭：${evidenceClosure.closureReady ? "是" : "否"}；阻断：${evidenceClosure.blocked ? "是" : "否"}；占位：${evidenceClosure.placeholder ? evidenceClosure.placeholderFields.join("、") : "否"}`);
      lines.push(`- 验收评审人：${evidenceClosure.reviewer || "未声明"}`);
      lines.push(`- 验收证据引用：${Array.isArray(evidenceClosure.evidenceRefs) && evidenceClosure.evidenceRefs.length > 0 ? evidenceClosure.evidenceRefs.map((ref) => `\`${ref}\``).join("、") : "未提供"}`);
    }
    lines.push(`- 目标对象：${item.targetName || "未识别"}`);
    lines.push(`- 期望信号：${item.requiredPattern || item.requiredSignals.join("、") || "未识别"}`);
    lines.push(`- 已发现信号：${item.presentSignals.join("、") || "无"}`);
    lines.push(`- 证据：\`${item.evidence.file}:${item.evidence.line}\` ${item.evidence.excerpt || ""}`.trimEnd());
    if (item.triggeringEvidenceRefs.length > 0) lines.push(`- 触发证据：${item.triggeringEvidenceRefs.map((ref) => `\`${ref}\``).join("、")}`);
    lines.push(`- 下一步：${item.nextActions.join("；")}`);
    lines.push(`- 验收：${item.acceptanceCriteria.join("；")}`);
    lines.push(`- 测试矩阵：${item.testMatrix.join("、")}`);
    lines.push(`- 交接说明：${item.handoffNote}`);
    lines.push("");
  });
  if (report.androidValidationTaskOwnerReadinessItems && report.androidValidationTaskOwnerReadinessItems.length > 0) {
    lines.push("### Task owner 交接缺口");
    lines.push("");
    report.androidValidationTaskOwnerReadinessItems.forEach((item, index) => {
      lines.push(`- ${index + 1}. \`${item.handoffId}\` ${item.type} / ${item.taskId}：${item.reason} 动作：${item.action}`);
    });
    lines.push("");
  }
  if (report.androidValidationTaskEvidenceReadinessItems && report.androidValidationTaskEvidenceReadinessItems.length > 0) {
    lines.push("### Task evidence 交接缺口");
    lines.push("");
    report.androidValidationTaskEvidenceReadinessItems.forEach((item, index) => {
      lines.push(`- ${index + 1}. \`${item.handoffId}\` ${item.type} / ${item.taskId}：${item.reason} 动作：${item.action}`);
    });
    lines.push("");
  }

  lines.push("## React Native 原生模块迁移清单");
  lines.push("");
  if (report.reactNativeModules.bridgeUsages.length === 0 && report.reactNativeModules.nativeModules.length === 0) {
    lines.push("未识别到 React Native 原生模块或 JS 桥接信号。");
  }
  if (report.reactNativeModules.bridgeMappings.length > 0) {
    lines.push("### JS 到原生映射");
    lines.push("");
    report.reactNativeModules.bridgeMappings.forEach((item, index) => {
      lines.push(`#### Map-${index + 1}. ${item.key || item.mappingType}`);
      lines.push("");
      lines.push(`- 类型：${item.mappingType}`);
      lines.push(`- 状态：${reactNativeMappingStatusLabel(item.status)}`);
      if (item.moduleName) lines.push(`- 模块：${item.moduleName}`);
      if (item.methodName) lines.push(`- 方法：${item.methodName}`);
      if (item.eventName) lines.push(`- 事件：${item.eventName}`);
      if (item.componentName) lines.push(`- 原生组件：${item.componentName}`);
      if (item.targetPlatforms.length > 0) lines.push(`- 已匹配平台：${item.targetPlatforms.join("、")}`);
      lines.push(`- 迁移动作：${item.migrationAction}`);
      lines.push(`- JS 证据：\`${item.evidence.file}:${item.evidence.line}\` ${item.evidence.excerpt || ""}`.trimEnd());
      item.nativeTargets.forEach((target) => {
        const platform = target.platform ? `${target.platform} ` : "";
        lines.push(`- Native 证据：${platform}\`${target.evidence.file}:${target.evidence.line}\` ${target.evidence.excerpt || ""}`.trimEnd());
      });
      lines.push("");
    });
  }
  if (report.reactNativeModules.migrationTasks.length > 0) {
    lines.push("### 可认领迁移任务");
    lines.push("");
    report.reactNativeModules.migrationTasks.forEach((item, index) => {
      lines.push(`#### Task-${index + 1}. ${item.title}`);
      lines.push("");
      lines.push(`- 任务 ID：${item.taskId}`);
      lines.push(`- 优先级：${item.priority}`);
      lines.push(`- 状态：${reactNativeTaskStatusLabel(item.status)}`);
      lines.push(`- 负责人角色：${item.ownerRole}`);
      lines.push(`- 来源：${item.sourceKey}`);
      if (item.targetPlatforms.length > 0) lines.push(`- 已匹配平台：${item.targetPlatforms.join("、")}`);
      lines.push(`- 交接说明：${item.handoffNote}`);
      lines.push(`- 证据：\`${item.evidence.file}:${item.evidence.line}\` ${item.evidence.excerpt || ""}`.trimEnd());
      lines.push(`- 下一步：${item.nextActions.join("；")}`);
      lines.push(`- 验收：${item.acceptanceCriteria.join("；")}`);
      lines.push(`- 测试矩阵：${item.testMatrix.join("、")}`);
      lines.push("");
    });
  }
  report.reactNativeModules.bridgeUsages.forEach((item, index) => {
    lines.push(`### JS-${index + 1}. ${item.type}`);
    lines.push("");
    lines.push(`- 名称：${item.name || "未识别"}`);
    if (item.moduleName) lines.push(`- 模块：${item.moduleName}`);
    if (item.methodName) lines.push(`- 方法：${item.methodName}`);
    if (item.eventName) lines.push(`- 事件：${item.eventName}`);
    if (item.componentName) lines.push(`- 原生组件：${item.componentName}`);
    if (item.jsIdentifier) lines.push(`- JS 标识：${item.jsIdentifier}`);
    lines.push(`- 迁移动作：${item.migrationAction}`);
    lines.push(`- 证据：\`${item.evidence.file}:${item.evidence.line}\` ${item.evidence.excerpt || ""}`.trimEnd());
    lines.push("");
  });
  report.reactNativeModules.nativeModules.forEach((item, index) => {
    lines.push(`### Native-${index + 1}. ${item.name || item.type}`);
    lines.push("");
    lines.push(`- 平台：${item.platform}`);
    lines.push(`- 类型：${item.type}`);
    if (item.moduleName) lines.push(`- 模块：${item.moduleName}`);
    if (item.methodName) lines.push(`- 导出方法：${item.methodName}`);
    if (item.exportKind) lines.push(`- 导出方式：${item.exportKind}`);
    lines.push(`- 迁移动作：${item.migrationAction}`);
    lines.push(`- 证据：\`${item.evidence.file}:${item.evidence.line}\` ${item.evidence.excerpt || ""}`.trimEnd());
    lines.push("");
  });

  lines.push("## ArkTS API 使用清单");
  lines.push("");
  if (report.arktsApiInventory.length === 0) {
    lines.push("未识别到 ArkTS 敏感系统能力 API/import。");
  }
  report.arktsApiInventory.forEach((item, index) => {
    lines.push(`### ${index + 1}. ${item.capability}`);
    lines.push("");
    lines.push(`- 类型：${item.apiKind}`);
    lines.push(`- 类别：${item.category}`);
    lines.push(`- 模块：${item.module || "未识别"}`);
    lines.push(`- 符号：${item.symbol || "未识别"}`);
    lines.push(`- 隐私主题：${item.topics.join("、") || "未识别"}`);
    lines.push(`- 权限映射：${item.permissionReview.status}`);
    if (item.permissionReview.expectedPermissions.length > 0) {
      lines.push(`- 候选权限：${item.permissionReview.expectedPermissions.join("、")}`);
      lines.push(`- 缺失权限：${item.permissionReview.missingPermissions.join("、") || "无"}`);
    }
    lines.push(`- 迁移动作：${item.migrationAction}`);
    lines.push(`- 证据：\`${item.evidence.file}:${item.evidence.line}\` ${item.evidence.excerpt || ""}`.trimEnd());
    lines.push("");
  });

  lines.push("## 隐私主题缺口");
  lines.push("");
  lines.push(`- 应覆盖：${report.privacyTopics.required.join("、") || "无"}`);
  lines.push(`- 已覆盖：${report.privacyTopics.covered.join("、") || "无"}`);
  lines.push(`- 缺失：${report.privacyTopics.missing.join("、") || "无"}`);
  lines.push("");
  return `${lines.join("\n")}\n`;
}

function permissionActions(item, topics) {
  const actions = [];
  if ((item.platform || "harmonyos") === "android") {
    actions.push("映射到鸿蒙权限、系统能力或替代实现");
    actions.push("补齐触发场景、用户授权说明和拒绝后的降级路径");
  } else if (item.sensitivity !== "normal") {
    if (!item.reason) actions.push("补齐 requestPermissions.reason");
    if (!item.usedSceneWhen) actions.push("补齐 usedScene.when");
    if (item.usedSceneInvalidWhen) actions.push(`修正 usedScene.when 非法取值：${item.usedSceneInvalidWhen}`);
    if (!Array.isArray(item.usedSceneAbilities) || item.usedSceneAbilities.length === 0) actions.push("补齐 usedScene.abilities");
    if (Array.isArray(item.usedSceneUnknownAbilities) && item.usedSceneUnknownAbilities.length > 0) {
      actions.push(`修正 usedScene.abilities 中不存在的 Ability：${item.usedSceneUnknownAbilities.join("、")}`);
    }
  }
  if (topics.length > 0) actions.push(`隐私材料覆盖主题：${topics.join("、")}`);
  if (actions.length === 0) actions.push("确认权限用途与实际功能一致");
  return actions;
}

function sdkActions(item) {
  const actions = [item.recommendation || defaultSdkRecommendation(item)];
  if (item.source !== "matrix") actions.push("人工确认是否存在 HarmonyOS 可用版本或替代 SDK");
  if (disclosureRequired(item)) actions.push("在隐私材料和第三方 SDK 清单中披露供应商、用途和数据主题");
  return actions;
}

function purposeTemplateForPermission(item) {
  const name = item.name || "";
  if (/LOCATION/i.test(name)) return "用于提供定位、地图、附近服务或基于位置的业务能力，请写明触发时机和是否后台使用。";
  if (/CAMERA/i.test(name)) return "用于拍摄、扫码、头像上传或图片采集，请写明用户主动触发场景。";
  if (/READ_IMAGEVIDEO|READ_MEDIA|READ_EXTERNAL_STORAGE|WRITE_EXTERNAL_STORAGE|MEDIA/i.test(name)) return "用于用户选择、上传、保存或导入图片/文件，请写明访问范围和用户控制方式。";
  if (/MICROPHONE|RECORD_AUDIO/i.test(name)) return "用于录音、语音输入或音视频通话，请写明启动和停止方式。";
  if (/POST_NOTIFICATIONS|NOTIFICATION/i.test(name)) return "用于发送业务通知或消息提醒，请写明通知类型和关闭方式。";
  if (/CONTACTS|CALENDAR|SMS|PHONE/i.test(name)) return "用于读取用户个人信息相关能力，请写明最小必要范围和替代路径。";
  return "说明该权限对应的功能入口、触发场景、数据范围、用户控制方式和拒绝后的降级方案。";
}

function defaultSdkRecommendation(item) {
  if (item.kind === "payment") return "确认支付场景、商户配置、回调安全、退款说明和第三方 SDK 披露。";
  if (item.kind === "iap") return "确认商品权益、沙盒购买、票据校验、恢复购买和退款流程。";
  if (item.kind === "push") return "确认推送替代方案、通知权限、点击跳转和离线消息表现。";
  if (item.kind === "account_auth") return "确认账号提供方、OAuth 回调、授权范围、token/session、退出/撤销授权、隐私披露和真机登录表现。";
  if (item.kind === "background_task") return "确认后台任务触发条件、周期/约束、重试、耗电、通知、开机重建和鸿蒙侧替代调度方案。";
  if (item.kind === "analytics") return "确认统计事件、用户属性、设备标识、自动采集开关、隐私披露和鸿蒙侧埋点替代方案。";
  if (item.kind === "crash_reporting") return "确认崩溃/ANR/异常日志、自定义 key、用户标识、日志脱敏、上传开关和鸿蒙侧诊断替代方案。";
  if (item.kind === "ads") return "确认广告位、广告标识、个性化广告同意、无广告降级、收益结算和鸿蒙侧广告替代方案。";
  if (item.kind === "location") return "确认地图/定位替代方案、权限用途、隐私披露和真机定位表现。";
  if (item.kind === "webview") return "验证白屏、跳转、登录态、文件上传、JSBridge 和支付回调。";
  if (item.kind === "file_media") return "验证文件/相册授权、选择、保存、上传下载和隐私材料披露。";
  return "确认该依赖是否需要鸿蒙替代、真机验证或第三方 SDK 披露。";
}

function androidComponentAction(item) {
  if (item.type === "activity") return "映射为鸿蒙页面/Ability 入口，确认启动参数、外部唤起和路由行为。";
  if (item.type === "service") return "评估是否需要后台任务、长任务或系统能力替代，并验证生命周期差异。";
  if (item.type === "receiver") return "梳理广播触发来源，改造为鸿蒙事件、通知、任务或业务回调。";
  if (item.type === "provider") return "评估数据共享边界、权限控制和鸿蒙侧替代存储/共享方案。";
  return "记录组件职责、入口条件和鸿蒙侧替代方案。";
}

function androidComponentReviewRequired(item) {
  return item.exported === "true" || Number(item.intentFilters) > 0 || ["service", "receiver", "provider"].includes(item.type);
}

function androidComponentMigrationRisk(item) {
  if (item.exported === "true") return "external_entry";
  if (Number(item.intentFilters) > 0) return "intent_entry";
  if (item.type === "service") return "background_component";
  if (item.type === "receiver") return "callback_component";
  if (item.type === "provider") return "data_sharing_boundary";
  return "internal_component";
}

function androidDeepLinkMigrationRisk(item) {
  const scheme = String(item?.scheme || "").toLowerCase();
  if ((scheme === "https" || scheme === "http") && item.autoVerify) return "verified_app_link";
  if (scheme === "https" || scheme === "http") return "web_deep_link";
  if (scheme) return "custom_scheme_link";
  if (item.browsable) return "browsable_view_intent";
  return "intent_data_link";
}

function androidDeepLinkAction(item) {
  const scheme = String(item?.scheme || "").toLowerCase();
  if ((scheme === "https" || scheme === "http") && item.autoVerify) {
    return "迁移 App Links 域名、路径和验证资产，补齐鸿蒙侧外部唤起、域名校验和回退测试。";
  }
  if (scheme === "https" || scheme === "http") {
    return "梳理 Web URL 到鸿蒙页面/Ability 路由的映射，验证营销链接、分享链接、登录回跳和浏览器回退路径。";
  }
  if (scheme) {
    return "梳理自定义 scheme 的调用方、参数、冲突和安全校验，迁移到鸿蒙侧链接/路由方案并补回跳测试。";
  }
  if (item.browsable) return "确认 BROWSABLE VIEW intent 的外部入口来源、参数和鸿蒙侧路由替代方案。";
  return "确认 intent data 入口职责、外部调用方和鸿蒙侧链接替代方案。";
}

function androidShareIntentRisk(item) {
  if (item.kind === "manifest_share_target") return "inbound_share_target";
  if (item.usesFileProvider || item.grantsReadPermission || /stream|file|image|video|pdf|octet/i.test(item.mimeType || "")) return "file_uri_share";
  if (item.action === "android.intent.action.SEND_MULTIPLE") return "multiple_item_share";
  if (item.sourcePattern === "sharesheet_chooser") return "sharesheet_flow";
  if (item.sourcePattern === "uri_read_grant") return "uri_permission_grant";
  return "outbound_share";
}

function androidShareIntentAction(item) {
  const risk = typeof item === "string" ? item : androidShareIntentRisk(item);
  if (risk === "file_uri_share") return "梳理 FileProvider/EXTRA_STREAM、URI 授权、文件 MIME 类型和接收端兼容，迁移到鸿蒙侧分享、沙箱文件和权限授予方案。";
  if (risk === "multiple_item_share") return "确认多附件分享的数据量、MIME 类型、取消/失败路径和鸿蒙侧多文件分享替代方案。";
  if (risk === "inbound_share_target") return "确认该组件是否作为系统分享接收入口，映射鸿蒙侧分享接收、Ability 参数和 MIME 类型处理。";
  if (risk === "sharesheet_flow") return "确认 Sharesheet/chooser 的目标应用、回退路径、取消行为和鸿蒙侧分享面板替代方案。";
  if (risk === "uri_permission_grant") return "确认 URI 临时授权、读权限释放、接收端失败和鸿蒙侧文件共享权限边界。";
  return "确认文本/链接分享内容、目标应用、失败回退和鸿蒙侧分享能力替代方案。";
}

function androidWebViewMigrationRisk(item) {
  const signal = item.signal || item.sourcePattern || "";
  if (signal === "js_bridge" || signal === "javascript_enabled" || signal === "evaluate_javascript") return "jsbridge_surface";
  if (signal === "file_chooser") return "file_upload";
  if (signal === "download_listener") return "file_download";
  if (signal === "url_loading" || signal === "webview_client") return "navigation_callback";
  if (signal === "webchrome_client") return "web_chrome_callback";
  if (signal === "dom_storage") return "web_storage_state";
  if (signal === "third_party_cookies") return "cookie_login_state";
  if (signal === "mixed_content") return "mixed_content_security";
  if (signal === "file_access") return "webview_file_access";
  return "embedded_webview";
}

function androidWebViewAction(item) {
  const risk = typeof item === "string" ? item : androidWebViewMigrationRisk(item);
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

function androidLocationMigrationRisk(item) {
  const signal = item.signal || item.sourcePattern || "";
  if (signal === "background_location_permission") return "background_location_permission";
  if (signal === "foreground_location_service" || signal === "foreground_service_location_permission") return "foreground_location_service";
  if (signal === "continuous_location_updates") return "continuous_location_tracking";
  if (signal === "geofencing") return "geofence_background_trigger";
  if (signal === "high_accuracy_location" || signal === "fine_location_permission") return "high_accuracy_location";
  if (signal === "coarse_location_permission") return "approximate_location";
  if (signal === "location_request_config") return "location_update_policy";
  if (signal === "location_callback") return "location_callback_lifecycle";
  if (signal === "last_known_location") return "cached_location_dependency";
  if (signal === "platform_location_manager") return "platform_location_manager";
  if (signal === "fused_location_client" || signal === "current_location_request") return "fused_location_usage";
  return "location_usage";
}

function androidLocationAction(item) {
  const risk = typeof item === "string" ? item : androidLocationMigrationRisk(item);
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

function androidMapMigrationRisk(item) {
  const signal = item.signal || item.sourcePattern || "";
  if (signal === "map_sdk_dependency") return "map_sdk_runtime";
  if (signal === "mapview_container") return "mapview_lifecycle";
  if (signal === "map_ready_callback" || signal === "google_map_controller") return "map_async_initialization";
  if (signal === "map_marker_overlay") return "marker_overlay_interaction";
  if (signal === "map_camera_viewport") return "camera_viewport_behavior";
  if (signal === "map_shape_overlay") return "map_overlay_rendering";
  if (signal === "map_ui_settings") return "map_ui_location_controls";
  return "map_runtime";
}

function androidMapAction(item) {
  const risk = typeof item === "string" ? item : androidMapMigrationRisk(item);
  if (risk === "map_sdk_runtime") return "确认地图 SDK 供应商、API key/服务开通、鸿蒙侧 Map Kit 或业务替代方案、第三方 SDK 披露和目标真机加载表现。";
  if (risk === "mapview_lifecycle") return "梳理 MapView/Fragment 容器生命周期、状态保存和页面切换，迁移到鸿蒙侧地图组件时补 create/resume/pause/destroy 真机验证。";
  if (risk === "map_async_initialization") return "确认 getMapAsync/onMapReady、地图加载完成、失败兜底和首屏可见状态，避免迁移后空白地图或回调时序返工。";
  if (risk === "marker_overlay_interaction") return "梳理 Marker、InfoWindow、点击事件和业务数据绑定，验证鸿蒙侧标记点渲染、点击、刷新和密集点场景。";
  if (risk === "camera_viewport_behavior") return "梳理 moveCamera/animateCamera、缩放、边界、自适应视野和横竖屏，补目标真机视口验收。";
  if (risk === "map_overlay_rendering") return "梳理 Polyline、Polygon、Circle、GroundOverlay 等覆盖物样式、层级和性能，确认鸿蒙侧渲染方案。";
  if (risk === "map_ui_location_controls") return "确认地图 UI 控件、我的位置、地图样式和手势配置在鸿蒙侧的替代路径与权限边界。";
  return "建立 Android 地图 SDK/MapView 迁移清单，覆盖 SDK 替代、生命周期、加载、Marker/Overlay、Camera、离线/弱网和目标真机表现。";
}

function androidNotificationMigrationRisk(item) {
  if (item.kind === "permission") return "notification_permission";
  if (item.kind === "dependency") return "push_sdk";
  if (item.details?.componentType === "service" || item.componentType === "service") return "push_service";
  if (item.details?.componentType === "receiver" || item.componentType === "receiver") return "push_callback";
  return "notification_push";
}

function androidNotificationAction(item) {
  if (item.kind === "permission") return "映射通知授权、用户开关、拒绝后的降级提示，并同步权限说明和上架材料。";
  if (item.kind === "dependency") return "评估推送 SDK 的鸿蒙可用版本或替代方案，验证离线消息、到达率、点击跳转和第三方 SDK 披露。";
  if (item.details?.componentType === "service" || item.componentType === "service") return "拆解推送消息接收、前后台生命周期、重试和幂等逻辑，映射到鸿蒙侧通知/推送或后台任务方案。";
  if (item.details?.componentType === "receiver" || item.componentType === "receiver") return "拆解通知点击、消息到达或厂商回调，改造为鸿蒙侧事件、通知点击跳转或业务回调。";
  return "建立通知/推送迁移清单，覆盖授权、到达、展示、点击跳转、关闭通知和异常重试。";
}

function androidProviderMigrationRisk(item) {
  if (item.exported === "true") return "external_data_provider";
  if (item.grantUriPermissions === "true" || Number(item.grantUriPermissionCount) > 0) return "uri_grant_boundary";
  if (item.readPermission || item.writePermission) return "permission_guarded_provider";
  if (Number(item.pathPermissionCount) > 0) return "path_scoped_provider";
  if (item.authorities) return "authority_data_boundary";
  return "content_provider";
}

function androidProviderAction(item) {
  if (item.exported === "true") return "确认跨应用数据访问方、读写权限和最小暴露面，映射到鸿蒙侧可控共享或业务 API。";
  if (item.grantUriPermissions === "true" || Number(item.grantUriPermissionCount) > 0) return "梳理 URI 临时授权、文件分享和撤销路径，映射到鸿蒙侧文件/数据共享方案并补真机用例。";
  if (item.readPermission || item.writePermission) return "核对读写权限边界、调用方和隐私材料，确认鸿蒙侧权限或业务鉴权替代方案。";
  if (Number(item.pathPermissionCount) > 0) return "拆解 path-permission 范围，确认每个路径的数据类型、读写范围和鸿蒙侧存储/共享替代方案。";
  return "梳理 Provider authorities、数据表/文件范围、调用方和鸿蒙侧存储/共享替代方案。";
}

function androidStorageMigrationRisk(item) {
  if (item.kind === "permission" && item.signal === "manage_external_storage_permission") return "broad_storage_permission";
  if (item.kind === "permission" && item.signal === "media_storage_permission") return "media_storage_permission";
  if (item.kind === "permission") return "external_storage_permission";
  if (item.kind === "provider") return "provider_uri_file_share";
  if (item.kind === "dependency") return "file_media_dependency";
  return "storage_file_access";
}

function androidStorageAction(item) {
  if (item.kind === "permission" && item.signal === "manage_external_storage_permission") return "拆解全量外部存储访问范围，尽量收敛为鸿蒙侧沙箱、用户选择器、相册或业务导入导出流程。";
  if (item.kind === "permission" && item.signal === "media_storage_permission") return "映射媒体读取/写入到鸿蒙相册、媒体库或用户选择流程，并补授权、拒绝、取消和隐私材料。";
  if (item.kind === "permission") return "确认外部存储读写用途、数据类型和用户触发路径，映射到鸿蒙侧文件沙箱、Picker、导入导出或共享方案。";
  if (item.kind === "provider") return "梳理 Provider URI 分享的数据范围、授权和撤销路径，映射到鸿蒙侧文件/数据共享方案并补真机用例。";
  if (item.kind === "dependency") return "评估文件/媒体依赖在鸿蒙侧的可用版本或替代方案，验证选择、导入、上传、下载、保存和异常路径。";
  return "建立存储/文件迁移清单，覆盖权限、数据范围、导入导出、共享、取消和异常恢复。";
}

function reactNativeBridgeAction(item) {
  if (item.type === "native_modules") return "确认 JS API 名称、参数和返回值，在鸿蒙侧提供等价原生模块或替代路径。";
  if (item.type === "native_module_method") return `确认 ${item.moduleName || item.name || "原生模块"} 的 ${item.methodName || "方法"} 参数、返回值、错误码和线程模型，在鸿蒙侧保持 JS API 兼容。`;
  if (item.type === "turbo_module") return "确认是否需要 TurboModule/codegen 替代，提前验证鸿蒙 RN 容器支持边界。";
  if (item.type === "turbo_module_method") return `确认 TurboModule ${item.moduleName || item.name || ""} 的 ${item.methodName || "方法"} 是否需要 codegen/类型声明同步，并补鸿蒙容器兼容性验证。`;
  if (item.type === "native_component") return "确认原生组件属性、事件、布局和生命周期，映射到鸿蒙组件或重写 UI。";
  if (item.type === "native_component_render") return `确认原生组件 ${item.componentName || item.name || ""} 的 props、事件、布局和生命周期，在鸿蒙侧映射或重写。`;
  if (item.type === "native_event_emitter") return "确认事件名、订阅/取消订阅、线程和异常路径，补真机回归用例。";
  if (item.type === "native_event_listener") return `确认事件 ${item.eventName || item.name || ""} 的触发时机、payload、订阅/取消订阅和异常路径，补真机回归用例。`;
  return "建立 JS 桥接调用和鸿蒙侧实现映射。";
}

function reactNativeNativeAction(item) {
  if (item.type === "native_method") return `确认原生导出方法 ${item.methodName || item.name || ""} 的参数、返回值、错误码和异步行为，并映射到鸿蒙侧实现。`;
  if (item.platform === "android") return "拆解 Android 原生模块职责，映射到 ArkTS/鸿蒙原生模块或替代 SDK。";
  if (item.platform === "ios") return "拆解 iOS export/event 模块职责，确认鸿蒙侧是否需要等价 JS API。";
  return "确认该原生模块在鸿蒙侧的替代实现、测试用例和降级路径。";
}

function reactNativeMappingAction(item) {
  if (item.status === "matched") return "把 JS 调用点、原生导出和鸿蒙侧替代实现写入同一迁移任务，并补真机回归用例。";
  if (item.mappingType === "method") return `补齐 ${item.key || "JS 方法"} 的原生导出证据，或确认该 API 下线。`;
  if (item.mappingType === "event") return `补齐事件 ${item.eventName || item.key || ""} 的原生发送证据、payload 契约和取消订阅路径。`;
  if (item.mappingType === "component") return `补齐原生组件 ${item.componentName || item.key || ""} 的 ViewManager/RCTViewManager 导出证据和 props/事件清单。`;
  return "补齐 JS bridge 与原生导出之间的可审计映射。";
}

function reactNativeMappingStatusLabel(status) {
  if (status === "matched") return "已匹配本地原生导出证据";
  if (status === "missing_native_method") return "缺少原生方法导出证据";
  if (status === "missing_native_event_export") return "缺少原生事件导出/发送证据";
  if (status === "missing_native_component_export") return "缺少原生组件导出证据";
  return status || "待复核";
}

function reactNativeTaskStatusLabel(status) {
  if (status === "ready_for_harmony_mapping") return "可进入 HarmonyOS 替代设计";
  if (status === "needs_native_evidence") return "需先补原生证据";
  return status || "待复核";
}

function arktsPermissionReview(item, scan) {
  const groups = arktsPermissionRequirementGroups(item);
  if (groups.length === 0) {
    return {
      status: "not_required",
      expectedPermissions: [],
      declaredPermissions: declaredHarmonyPermissions(scan),
      missingPermissions: []
    };
  }
  const declared = new Set(declaredHarmonyPermissions(scan));
  const missingGroups = groups.filter((group) => !group.permissions.some((permission) => declared.has(permission)));
  const expectedPermissions = unique(groups.flatMap((group) => group.permissions));
  const missingPermissions = unique(missingGroups.flatMap((group) => group.permissions.filter((permission) => !declared.has(permission))));
  return {
    status: missingPermissions.length > 0 ? "missing" : "declared",
    expectedPermissions,
    declaredPermissions: Array.from(declared).sort(),
    missingPermissions
  };
}

function declaredHarmonyPermissions(scan) {
  return (scan.permissionDetails || [])
    .filter((item) => (item.platform || "harmonyos") !== "android")
    .map((item) => item.name)
    .filter(Boolean)
    .sort();
}

function arktsPermissionRequirementGroups(item) {
  const signal = `${item.module || ""} ${item.symbol || ""} ${item.evidence?.excerpt || item.excerpt || ""}`.toLowerCase();
  if (item.category === "location") {
    return [{ permissions: ["ohos.permission.LOCATION", "ohos.permission.APPROXIMATELY_LOCATION"] }];
  }
  if (item.category === "audio") {
    return [{ permissions: ["ohos.permission.MICROPHONE"] }];
  }
  if (item.category === "network") {
    return [{ permissions: ["ohos.permission.INTERNET"] }];
  }
  if (item.category !== "media") return [];
  if (/camera|getcameramanager/.test(signal)) {
    return [{ permissions: ["ohos.permission.CAMERA"] }];
  }
  if (/photo|image|picker|getphotoaccesshelper/.test(signal)) {
    return [{ permissions: ["ohos.permission.READ_IMAGEVIDEO"] }];
  }
  return [];
}

function arktsApiAction(item) {
  if (item.category === "webview") return "建立 WebView 专项真机用例，覆盖白屏、登录态、跳转、文件上传、JSBridge 和支付回调。";
  if (item.category === "location") return "确认定位权限、触发时机、拒绝后的降级路径，并同步隐私材料。";
  if (item.category === "media") return "验证相机/相册授权、选择、拍摄、上传和用户取消路径。";
  if (item.category === "audio") return "验证麦克风授权、开始/停止录音、拒绝后的降级提示和隐私材料。";
  if (item.category === "file") return "验证沙箱文件读写、导入导出、分享、上传下载和异常路径。";
  if (item.category === "push") return "验证通知授权、前后台、离线、点击跳转和关闭通知后的表现。";
  if (item.category === "iap") return "跑通 IAP 沙盒购买、票据校验、恢复购买、退款和权益发放。";
  if (item.category === "payment") return "确认支付场景、商户配置、回调验签、退款和上架材料。";
  return "确认该 ArkTS API 的权限、隐私、真机验证和降级方案。";
}

function evidenceFor(file, line, excerpt = "") {
  return { file: file || "", line: line || 1, excerpt };
}

function evidenceForCommercial(scan, dependencies, kind) {
  const match = dependencies.find((item) => item.kind === kind) ||
    dependencies.find((item) => ["payment", "iap"].includes(item.kind));
  if (match) return evidenceFor(match.file, match.line, match.name || kind);
  const arktsMatch = (scan.arktsApiUsages || []).find((item) => (item.topics || []).includes(kind)) ||
    (scan.arktsApiUsages || []).find((item) => (item.topics || []).includes("payment") || (item.topics || []).includes("iap"));
  return evidenceFor(arktsMatch?.file, arktsMatch?.line, arktsMatch?.excerpt || kind);
}

function iapArktsUsageSummary(item) {
  return {
    category: item.category || "",
    capability: item.capability || "",
    apiKind: item.apiKind || "",
    module: item.module || "",
    symbol: item.symbol || "",
    topics: item.topics || [],
    evidence: evidenceFor(item.file, item.line, item.excerpt || item.symbol || item.module)
  };
}

function accountAuthChecklistItems(item, callbackLinks) {
  const provider = item.vendor || "账号提供方";
  const checklist = [
    `确认 ${provider} 登录是否迁移到华为账号、自有账号或其他可用账号方案`,
    "列出授权范围、用户资料字段、隐私披露、第三方 SDK 信息和账号注销/解绑说明",
    "梳理 token/session 刷新、服务端校验、退出登录、撤销授权和异常码处理",
    "验证取消登录、弱网、token 过期、未安装/不可用服务和多设备登录路径"
  ];
  if (callbackLinks.length > 0) {
    checklist.splice(1, 0, "核对 OAuth/登录回跳 scheme、host、path 与鸿蒙侧路由/Ability 参数映射");
  }
  return checklist;
}

function accountAuthArktsUsageSummary(item) {
  return {
    category: item.category || "",
    capability: item.capability || "",
    apiKind: item.apiKind || "",
    module: item.module || "",
    symbol: item.symbol || "",
    topics: item.topics || [],
    evidence: evidenceFor(item.file, item.line, item.excerpt || item.symbol || item.module)
  };
}

function accountAuthAcceptance() {
  return [
    "核心登录、回跳、会话刷新、退出和撤销授权路径在目标真机可复现通过",
    "账号资料、第三方 SDK 和隐私披露材料可交给上架/合规负责人复核"
  ];
}

function accountAuthCallbackSummary(item) {
  return {
    componentName: item.componentName || "",
    scheme: item.scheme || "",
    host: item.host || "",
    path: item.path || "",
    pathPrefix: item.pathPrefix || "",
    pathPattern: item.pathPattern || "",
    autoVerify: Boolean(item.autoVerify),
    evidence: evidenceFor(item.file, item.line, item.excerpt || item.host || item.scheme)
  };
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

function disclosureRequired(item) {
  return item.kind !== "general" || (item.topics || []).includes("third_party_sdk");
}

function topicsForPermission(permission) {
  const topics = [];
  if (/LOCATION/i.test(permission)) topics.push("location");
  if (/CAMERA|READ_IMAGEVIDEO|WRITE_IMAGEVIDEO|READ_MEDIA|MEDIA|READ_EXTERNAL_STORAGE|WRITE_EXTERNAL_STORAGE/i.test(permission)) topics.push("media");
  if (/MICROPHONE|RECORD_AUDIO/i.test(permission)) topics.push("audio", "media");
  if (/CONTACTS|CALENDAR|HEALTH|SENSORS|PHONE_STATE|CALL_PHONE|READ_SMS|SEND_SMS/i.test(permission)) topics.push("personal_information");
  if (/POST_NOTIFICATIONS|NOTIFICATION/i.test(permission)) topics.push("push");
  if (/SCHEDULE_EXACT_ALARM|USE_EXACT_ALARM|RECEIVE_BOOT_COMPLETED|WAKE_LOCK|FOREGROUND_SERVICE|REQUEST_IGNORE_BATTERY_OPTIMIZATIONS/i.test(permission)) topics.push("background");
  return Array.from(new Set(topics));
}

function topicsForDependencyKind(kind) {
  if (kind === "payment") return ["payment", "third_party_sdk"];
  if (kind === "iap") return ["iap", "payment"];
  if (kind === "account_auth") return ["account", "personal_information", "third_party_sdk"];
  if (kind === "location") return ["location", "third_party_sdk"];
  if (kind === "map") return ["map", "location", "device_testing", "third_party_sdk"];
  if (kind === "file_media") return ["file", "media"];
  if (kind === "push") return ["push", "third_party_sdk"];
  if (kind === "background_task") return ["background", "battery", "third_party_sdk"];
  if (kind === "analytics") return ["analytics", "device_identifier", "personal_information", "third_party_sdk"];
  if (kind === "crash_reporting") return ["crash_reporting", "diagnostics", "device_identifier", "third_party_sdk"];
  if (kind === "ads") return ["ads", "advertising_id", "personal_information", "third_party_sdk"];
  if (kind === "webview") return ["webview"];
  return [];
}

function topicsForCapability(capability) {
  if (capability === "地图定位") return ["location"];
  if (capability === "地图") return ["map"];
  if (capability === "文件访问") return ["file"];
  if (capability === "相册/相机") return ["media"];
  if (capability === "录音/麦克风") return ["audio", "media"];
  if (capability === "支付") return ["payment"];
  if (capability === "IAP/订阅") return ["iap"];
  if (capability === "账号登录") return ["account", "personal_information"];
  if (capability === "推送") return ["push"];
  if (capability === "统计/埋点") return ["analytics", "device_identifier"];
  if (capability === "崩溃诊断") return ["crash_reporting", "diagnostics"];
  if (capability === "广告变现") return ["ads", "advertising_id"];
  if (capability === "后台任务") return ["background"];
  if (capability === "WebView") return ["webview"];
  if (capability === "分享/系统 Intent") return ["file", "personal_information"];
  return [];
}

function unique(items) {
  return Array.from(new Set(items));
}

function stableId(value) {
  return String(value || "unknown")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "unknown";
}

function dedupeBy(items, keyFn) {
  const seen = new Set();
  return items.filter((item) => {
    const key = keyFn(item);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

module.exports = {
  buildAndroidValidationTaskEvidenceTemplate,
  buildAndroidValidationTaskOwnersTemplate,
  buildDevEcoBuildLogTaskEvidenceTemplate,
  buildDevEcoBuildLogTaskOwnersTemplate,
  buildArktsPermissionGapEvidenceTemplate,
  buildArktsPermissionGapOwnersTemplate,
  buildFlutterApiSurfaceReviewTemplate,
  buildFlutterTaskEvidenceTemplate,
  buildFlutterTaskOwnersTemplate,
  buildReactNativeTaskEvidenceTemplate,
  buildReactNativeTaskOwnersTemplate,
  buildMaterialsReport,
  loadAndroidValidationTaskEvidence,
  loadAndroidValidationTaskOwners,
  loadArktsPermissionGapEvidence,
  loadArktsPermissionGapOwners,
  loadDevEcoBuildLogTaskEvidence,
  loadDevEcoBuildLogTaskOwners,
  loadFlutterApiSurfaceReview,
  loadFlutterTaskEvidence,
  loadFlutterTaskOwners,
  loadReactNativeTaskEvidence,
  loadReactNativeTaskOwners,
  renderMaterials,
  writeMaterialsBundle
};
