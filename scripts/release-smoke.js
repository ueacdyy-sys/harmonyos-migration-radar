#!/usr/bin/env node
"use strict";

const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const ROOT = path.resolve(__dirname, "..");
const PACKAGE = require(path.join(ROOT, "package.json"));
const BIN_NAME = Object.keys(PACKAGE.bin || {})[0] || "harmonyos-radar";
const NPM_CLI = process.env.npm_execpath;
const IS_WIN = process.platform === "win32";
const SPAWN_MAX_BUFFER = 16 * 1024 * 1024;
const SPAWN_TIMEOUT_MS = readPositiveIntegerEnv("HARMONYOS_RADAR_RELEASE_SMOKE_COMMAND_TIMEOUT_MS", 180000);
const ANDROID_VALIDATION_TASK_COUNT = 14;
const SDK_RUNTIME_VALIDATION_GAP_COUNT = 3;
const ANDROID_VALIDATION_TASK_WITH_SDK_RUNTIME_GAPS_COUNT = ANDROID_VALIDATION_TASK_COUNT + SDK_RUNTIME_VALIDATION_GAP_COUNT;
const ANDROID_VALIDATION_P0_TASK_COUNT = 7;
const ANDROID_VALIDATION_P1_TASK_COUNT = 7;
const ANDROID_VALIDATION_ONE_TASK_GAP_COUNT = ANDROID_VALIDATION_TASK_COUNT - 1;
const ANDROID_VALIDATION_TWO_TASK_GAP_COUNT = ANDROID_VALIDATION_TASK_COUNT - 2;
const FLUTTER_MIGRATION_TASK_COUNT = 9;
const FLUTTER_MIGRATION_GAP_TASK_COUNT = 8;
const FLUTTER_MIGRATION_READY_TASK_COUNT = 1;
const FLUTTER_API_SURFACE_REVIEW_REQUIRED_COUNT = 4;
const REACT_NATIVE_TASK_COUNT = 3;
const REACT_NATIVE_ONE_TASK_GAP_COUNT = REACT_NATIVE_TASK_COUNT - 1;
const ROOT_ARTIFACT_NAMES = new Set([
  "harmonyos-radar-report.json",
  "harmonyos-source-coverage.json",
  "harmonyos-action-plan.md",
  "harmonyos-radar.sarif",
  "harmonyos-materials.json",
  "harmonyos-materials.md",
  "flutter-migration-tasks.jsonl",
  "flutter-migration-tasks.csv",
  "flutter-channel-contracts.jsonl",
  "flutter-channel-contracts.csv",
  "flutter-api-surface-review.json",
  "flutter-api-surface-review-template.json",
  "flutter-api-surface-review-readiness.jsonl",
  "flutter-api-surface-review-readiness.csv",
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
  "arkts-permission-gaps.jsonl",
  "arkts-permission-gaps.csv",
  "arkts-permission-gap-owners.json",
  "arkts-permission-gap-owners-template.json",
  "arkts-permission-gap-owner-readiness.jsonl",
  "arkts-permission-gap-owner-readiness.csv",
  "arkts-permission-gap-evidence.json",
  "arkts-permission-gap-evidence-template.json",
  "arkts-permission-gap-evidence-readiness.jsonl",
  "arkts-permission-gap-evidence-readiness.csv",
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
  "materials-handoff-bundle",
  "rule.md",
  "source-coverage.md",
  "report.md",
  "materials.md",
  "action-plan.md",
  "roadmap.md",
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

const args = new Set(process.argv.slice(2));
const jsonOutput = args.has("--json");
const keepTemp = args.has("--keep-temp");

let tempRoot = null;

try {
  const rootArtifactsBefore = findRootArtifacts();
  if (rootArtifactsBefore.length > 0) {
    throw new Error(`repository root has release artifacts before smoke: ${rootArtifactsBefore.join(", ")}`);
  }

  tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), "harmonyos-radar-release-smoke-"));
  const consumer = path.join(tempRoot, "consumer");
  fs.mkdirSync(consumer, { recursive: true });

  const pack = parseJson(
    runNpm(["pack", "--pack-destination", tempRoot, "--json"], ROOT).stdout,
    "npm pack --json"
  );
  const packed = Array.isArray(pack) ? pack[0] : null;
  if (!packed || !packed.filename) {
    throw new Error("npm pack did not return a tarball filename");
  }

  const tarball = path.isAbsolute(packed.filename)
    ? packed.filename
    : path.join(tempRoot, packed.filename);
  if (!fs.existsSync(tarball)) {
    throw new Error(`packed tarball was not found: ${tarball}`);
  }

  runNpm(["init", "-y"], consumer);
  runNpm(["install", tarball, "--no-audit", "--no-fund"], consumer);

  const installedPackageRoot = path.join(consumer, "node_modules", PACKAGE.name);
  if (!fs.existsSync(installedPackageRoot)) {
    throw new Error(`installed package root was not found: ${installedPackageRoot}`);
  }

  const installedBin = path.join(
    consumer,
    "node_modules",
    ".bin",
    IS_WIN ? `${BIN_NAME}.cmd` : BIN_NAME
  );
  if (!fs.existsSync(installedBin)) {
    throw new Error(`installed CLI binary was not found: ${installedBin}`);
  }

  const harmonySample = path.join(installedPackageRoot, "examples", "harmonyos-entry");
  const harmonyCurrentSample = path.join(installedPackageRoot, "examples", "harmonyos-entry-file-missing");
  const arktsApiSample = path.join(installedPackageRoot, "examples", "harmonyos-arkts-api");
  const arktsPermissionGapSample = path.join(installedPackageRoot, "examples", "harmonyos-arkts-permission-gap");
  const flutterSample = path.join(installedPackageRoot, "examples", "flutter-hybrid");
  const reactNativeSample = path.join(installedPackageRoot, "examples", "react-native-bridge");
  const androidSample = path.join(installedPackageRoot, "examples", "android-native");
  const badConfigSample = path.join(installedPackageRoot, "examples", "harmonyos-bad-config");
  const buildLogSample = path.join(installedPackageRoot, "examples", "harmonyos-build-log");
  const buildLogDuplicateSample = path.join(installedPackageRoot, "examples", "harmonyos-build-log-duplicates");

  const doctor = parseJson(runInstalled(installedBin, ["doctor", "--json"], consumer).stdout, "doctor --json");
  if (doctor.ok !== true || !doctor.summary || doctor.summary.failed !== 0) {
    throw new Error("installed doctor did not report a healthy runtime");
  }
  assertEqual(doctor.packageName, PACKAGE.name, "doctor packageName");
  assertEqual(doctor.bin, BIN_NAME, "doctor bin");
  assertEqual(doctor.version, PACKAGE.version, "doctor version");
  assertPositiveNumber(doctor.ruleCount, "doctor ruleCount");
  assertPositiveNumber(doctor.sourceCount, "doctor sourceCount");
  assertEqual(doctor.runtime && doctor.runtime.offline, true, "doctor runtime.offline");
  assertEqual(doctor.runtime && doctor.runtime.authRequired, false, "doctor runtime.authRequired");
  const doctorCheckIds = Array.isArray(doctor.checks) ? doctor.checks.map((check) => check.id) : [];
  for (const checkId of ["cli.entrypoint", "package.metadata", "package.files_boundary", "release.changelog_version", "release.gates_defined", "runtime.required_paths", "sdd.documents", "rules.available", "sources.available", "sources.coverage_gate"]) {
    assertIncludes(doctorCheckIds, checkId, "doctor checks");
  }
  const doctorChecks = new Map(doctor.checks.map((check) => [check.id, check]));
  assertEqual(doctorChecks.get("package.files_boundary").status, "pass", "doctor package.files_boundary");
  assertEqual(doctorChecks.get("release.changelog_version").status, "pass", "doctor release.changelog_version");
  assertEqual(doctorChecks.get("release.gates_defined").status, "pass", "doctor release.gates_defined");
  assertEqual(doctorChecks.get("sdd.documents").status, "pass", "doctor sdd.documents");

  const manifest = parseJson(runInstalled(installedBin, ["manifest", "--json"], consumer).stdout, "manifest --json");
  assertEqual(manifest.packageName, PACKAGE.name, "manifest packageName");
  assertEqual(manifest.bin, BIN_NAME, "manifest bin");
  assertEqual(manifest.version, PACKAGE.version, "manifest version");
  assertIncludes((manifest.commands || []).map((command) => command.name), "scan", "manifest commands");
  assertIncludes((manifest.commands || []).map((command) => command.name), "manifest", "manifest commands");
  assertIncludes((manifest.commands || []).map((command) => command.name), "roadmap", "manifest commands");
  assertIncludes((manifest.commands || []).map((command) => command.name), "profile", "manifest commands");
  assertIncludes((manifest.commands || []).map((command) => command.name), "compare", "manifest commands");
  assertIncludes((manifest.commands || []).map((command) => command.name), "history", "manifest commands");
  assertIncludes((manifest.commands || []).map((command) => command.name), "portfolio", "manifest commands");
  assertIncludes(manifest.packageBoundary && manifest.packageBoundary.files, "bin/", "manifest package files");
  assertIncludes(manifest.packageBoundary && manifest.packageBoundary.files, "src/", "manifest package files");
  assertIncludes(manifest.packageBoundary && manifest.packageBoundary.excludedPaths, "tests/", "manifest excluded paths");
  assertIncludes(manifest.releaseGates && manifest.releaseGates.required, "npm run pack:check", "manifest release gates");
  assertIncludes(manifest.releaseGates && manifest.releaseGates.required, "npm run release:check", "manifest release gates");
  assertEqual(manifest.releaseGates && manifest.releaseGates.scripts && manifest.releaseGates.scripts.releaseCheck, PACKAGE.scripts["release:check"], "manifest releaseCheck script");
  assertEqual(manifest.ruleCoverage && manifest.ruleCoverage.totalRules, manifest.evidence && manifest.evidence.ruleCount, "manifest ruleCoverage totalRules");
  assertPositiveNumber(manifest.ruleCoverage && manifest.ruleCoverage.releaseReadiness && manifest.ruleCoverage.releaseReadiness.highOrCriticalRuleCount, "manifest highOrCriticalRuleCount");
  assertIncludes(manifest.ruleCoverage && manifest.ruleCoverage.byArea && manifest.ruleCoverage.byArea.migration && manifest.ruleCoverage.byArea.migration.ruleIds, "stack.flutter", "manifest migration rule coverage");
  assertIncludes(manifest.ruleCoverage && manifest.ruleCoverage.byArea && manifest.ruleCoverage.byArea.submission && manifest.ruleCoverage.byArea.submission.ruleIds, "permission.sensitive", "manifest submission rule coverage");
  assertIncludes(manifest.ruleCoverage && manifest.ruleCoverage.byArea && manifest.ruleCoverage.byArea.commercial && manifest.ruleCoverage.byArea.commercial.ruleIds, "commercial.iap", "manifest commercial rule coverage");
  assertIncludes(manifest.ruleCoverage && manifest.ruleCoverage.byArea && manifest.ruleCoverage.byArea.testing && manifest.ruleCoverage.byArea.testing.ruleIds, "file.access", "manifest testing rule coverage");
  assertIncludes(manifest.ruleCoverage && manifest.ruleCoverage.byImpact && manifest.ruleCoverage.byImpact.deviceTesting && manifest.ruleCoverage.byImpact.deviceTesting.ruleIds, "push.detected", "manifest device testing impact coverage");
  if (!manifest.evidence || !manifest.evidence.sourceCoverageGate || manifest.evidence.sourceCoverageGate.ok !== true) {
    throw new Error("installed manifest did not report a passing source coverage gate");
  }

  const roadmap = parseJson(runInstalled(installedBin, ["roadmap", "--json"], consumer).stdout, "roadmap --json");
  assertEqual(roadmap.ok, true, "roadmap ok");
  assertEqual(roadmap.packageName, PACKAGE.name, "roadmap packageName");
  assertEqual(roadmap.version, PACKAGE.version, "roadmap version");
  assertEqual(roadmap.offline, true, "roadmap offline");
  assertEqual(roadmap.authRequired, false, "roadmap authRequired");
  assertEqual(roadmap.productStatus && roadmap.productStatus.source, "data/product-roadmap.json", "roadmap productStatus source");
  assertPositiveNumber(roadmap.productStatus && roadmap.productStatus.capabilityCount, "roadmap productStatus capabilityCount");
  assertPositiveNumber(roadmap.productStatus && roadmap.productStatus.milestoneCount, "roadmap productStatus milestoneCount");
  if (Array.isArray(roadmap.productStatus && roadmap.productStatus.validationErrors) && roadmap.productStatus.validationErrors.length > 0) {
    throw new Error(`installed roadmap metadata validation failed: ${roadmap.productStatus.validationErrors.join(", ")}`);
  }
  if (!roadmap.releaseReadiness || !Array.isArray(roadmap.releaseReadiness.gates)) {
    throw new Error("installed roadmap did not return releaseReadiness gates");
  }
  assertIncludes(roadmap.releaseReadiness.gates.map((gate) => gate.id), "product.status_metadata", "roadmap gates");
  assertIncludes(roadmap.releaseReadiness.gates.map((gate) => gate.id), "source.coverage_gate", "roadmap gates");
  assertIncludes(roadmap.releaseReadiness.gates.map((gate) => gate.id), "release.smoke_defined", "roadmap gates");
  const roadmapCapabilities = new Map((roadmap.capabilities || []).map((capability) => [capability.id, capability]));
  for (const capabilityId of ["release_packaging", "project_profile", "real_project_scan", "report_compare", "local_history_index", "cross_project_history_aggregation", "materials_generation", "source_evidence_gate", "deveco_plugin", "web_api_saas"]) {
    if (!roadmapCapabilities.has(capabilityId)) {
      throw new Error(`installed roadmap missing capability: ${capabilityId}`);
    }
  }
  if ((roadmap.statusSummary && roadmap.statusSummary.shipped) <= 0 || (roadmap.statusSummary && roadmap.statusSummary.planned) <= 0) {
    throw new Error("installed roadmap did not report shipped and planned capabilities");
  }
  assertEqual(roadmapCapabilities.get("deveco_plugin").status, "planned", "roadmap deveco_plugin status");
  assertEqual(roadmapCapabilities.get("web_api_saas").status, "planned", "roadmap web_api_saas status");
  if (!Array.isArray(roadmap.knownLimits) || !roadmap.knownLimits.some((item) => item.includes("does not run npm test"))) {
    throw new Error("installed roadmap did not state non-execution limits");
  }

  const profile = parseJson(
    runInstalled(installedBin, ["profile", harmonySample, "--json"], consumer).stdout,
    "profile sample --json"
  );
  if (profile.manualInputRequired !== false || profile.offline !== true) {
    throw new Error("installed profile did not report local automatic profiling");
  }
  assertIncludes(profile.summary && profile.summary.stacks, "HarmonyOS", "profile stacks");
  assertPositiveNumber(profile.summary && profile.summary.riskSurfaceCount, "profile riskSurfaceCount");
  assertPositiveNumber(profile.riskSnapshot && profile.riskSnapshot.totalFindings, "profile riskSnapshot totalFindings");
  for (const surfaceId of ["harmonyos_structure", "permissions_privacy", "sdk_dependencies", "device_testing"]) {
    assertIncludes((profile.surfaces || []).map((surface) => surface.id), surfaceId, "profile surfaces");
  }

  const sourceVerify = parseJson(
    runInstalled(installedBin, ["sources", "verify", "--json"], consumer).stdout,
    "sources verify --json"
  );
  if (sourceVerify.ok !== true) {
    throw new Error("installed sources verify did not pass");
  }

  const scan = parseJson(
    runInstalled(installedBin, ["scan", harmonySample, "--json"], consumer).stdout,
    "scan sample --json"
  );
  if (!Array.isArray(scan.findings) || scan.findings.length === 0) {
    throw new Error("installed scan did not return findings for the HarmonyOS sample");
  }
  if (!scan.scan || !Array.isArray(scan.scan.detectedFiles) || !scan.scan.detectedFiles.includes("oh-package.json5")) {
    throw new Error("installed scan did not read the bundled HarmonyOS sample files");
  }

  const badConfigScan = parseJson(
    runInstalled(installedBin, ["scan", badConfigSample, "--json"], consumer).stdout,
    "scan bad HarmonyOS config sample --json"
  );
  if (!badConfigScan.scan || !Array.isArray(badConfigScan.scan.buildProfileIssues)) {
    throw new Error("installed scan did not return build-profile facts for the bad HarmonyOS config sample");
  }
  const badConfigBuildIssueTypes = new Set(badConfigScan.scan.buildProfileIssues.map((item) => item.type));
  if (!badConfigBuildIssueTypes.has("empty_signing_configs") ||
      !badConfigBuildIssueTypes.has("unresolved_signing_config") ||
      !badConfigBuildIssueTypes.has("module_missing_src_path")) {
    throw new Error("installed scan did not preserve bad-config build-profile signing/module issues");
  }
  if (!badConfigScan.findings.some((finding) => finding.ruleId === "config.build_profile_signing") ||
      !badConfigScan.findings.some((finding) => finding.ruleId === "config.build_profile_modules")) {
    throw new Error("installed scan did not preserve bad-config build-profile findings");
  }
  if ((badConfigScan.scan.capabilities || []).includes("账号登录") ||
      (badConfigScan.scan.evidence || []).some((item) => item.kind === "capability.account_auth") ||
      badConfigScan.findings.some((finding) => finding.ruleId === "identity.account_auth_migration" ||
        finding.ruleId === "identity.account_auth_validation_evidence")) {
    throw new Error("installed scan misclassified build-profile signingConfig(s) as account-auth capability");
  }

  const arktsScan = parseJson(
    runInstalled(installedBin, ["scan", arktsApiSample, "--json"], consumer).stdout,
    "scan ArkTS sample --json"
  );
  if (!arktsScan.scan || !Array.isArray(arktsScan.scan.arktsApiUsages)) {
    throw new Error("installed scan did not return ArkTS API usage facts");
  }
  if (!arktsScan.scan.arktsApiUsages.some((item) => item.capability === "录音/麦克风" && item.module === "@ohos.multimedia.audio")) {
    throw new Error("installed scan did not expose ArkTS microphone/audio usage");
  }
  if (!Array.isArray(arktsScan.scan.audioMicrophoneSignals) ||
      !arktsScan.scan.audioMicrophoneSignals.some((item) => item.kind === "arkts_api" &&
        item.sourceLanguage === "arkts" &&
        item.details &&
        item.details.arktsApiUsage &&
        String(item.details.arktsApiUsage.symbol || "") === "audio.getAudioManager")) {
    throw new Error("installed scan did not expose ArkTS audio/microphone handoff signals");
  }
  if (!Array.isArray(arktsScan.scan.audioMicrophoneValidationIssues) ||
      !arktsScan.scan.audioMicrophoneValidationIssues.some((issue) => issue.sourceLanguage === "arkts" &&
        issue.arktsApiUsage &&
        String(issue.arktsApiUsage.symbol || "") === "audio.getAudioManager" &&
        (issue.requiredSignals || []).includes("permission_state_handling") &&
        (issue.requiredSignals || []).includes("audio_device_matrix_evidence"))) {
    throw new Error("installed scan did not expose ArkTS audio/microphone closure validation gap");
  }
  if (!arktsScan.findings.some((finding) => finding.ruleId === "arkts.audio_microphone_validation_evidence" &&
      finding.evidence.some((item) => item.details &&
        item.details.sourceLanguage === "arkts" &&
        item.details.arktsApiUsage &&
        String(item.details.arktsApiUsage.symbol || "") === "audio.getAudioManager" &&
        (item.details.requiredSignals || []).includes("audio_device_matrix_evidence")))) {
    throw new Error("installed scan did not preserve ArkTS audio/microphone closure gap evidence");
  }
  if (!Array.isArray(arktsScan.scan.networkRequestSignals) ||
      !arktsScan.scan.networkRequestSignals.some((item) => item.kind === "arkts_api" &&
        item.sourceLanguage === "arkts" &&
        item.details &&
        item.details.arktsApiUsage &&
        String(item.details.arktsApiUsage.symbol || "") === "httpRequest.request")) {
    throw new Error("installed scan did not expose ArkTS network request handoff signals");
  }
  if (!Array.isArray(arktsScan.scan.networkRequestValidationIssues) ||
      !arktsScan.scan.networkRequestValidationIssues.some((issue) => issue.sourceLanguage === "arkts" &&
        issue.arktsApiUsage &&
        String(issue.arktsApiUsage.symbol || "") === "httpRequest.request" &&
        (issue.requiredSignals || []).includes("network_response_handling") &&
        (issue.requiredSignals || []).includes("network_device_matrix_evidence"))) {
    throw new Error("installed scan did not expose ArkTS network request closure validation gap");
  }
  if (!arktsScan.findings.some((finding) => finding.ruleId === "arkts.network_request_validation_evidence" &&
      finding.evidence.some((item) => item.details &&
        item.details.sourceLanguage === "arkts" &&
        item.details.arktsApiUsage &&
        String(item.details.arktsApiUsage.symbol || "") === "httpRequest.request" &&
        (item.details.requiredSignals || []).includes("network_device_matrix_evidence")))) {
    throw new Error("installed scan did not preserve ArkTS network request closure gap evidence");
  }
  if (!Array.isArray(arktsScan.scan.androidDeviceCapabilitySignals) ||
      !arktsScan.scan.androidDeviceCapabilitySignals.some((item) => item.kind === "arkts_api" &&
        item.sourceLanguage === "arkts" &&
        item.signal === "arkts_ble_api" &&
        item.details &&
        item.details.arktsApiUsage &&
        String(item.details.arktsApiUsage.symbol || "") === "ble.startBLEScan") ||
      !arktsScan.scan.androidDeviceCapabilitySignals.some((item) => item.kind === "arkts_api" &&
        item.sourceLanguage === "arkts" &&
        item.signal === "arkts_nfc_api" &&
        item.details &&
        item.details.arktsApiUsage &&
        String(item.details.arktsApiUsage.symbol || "") === "nfc.getNfcTagInfo") ||
      !arktsScan.scan.androidDeviceCapabilitySignals.some((item) => item.kind === "arkts_api" &&
        item.sourceLanguage === "arkts" &&
        item.signal === "arkts_barcode_scan_api" &&
        item.details &&
        item.details.arktsApiUsage &&
        String(item.details.arktsApiUsage.symbol || "") === "scanBarcode")) {
    throw new Error("installed scan did not expose ArkTS device capability handoff signals");
  }
  if (!Array.isArray(arktsScan.scan.deviceCapabilityValidationIssues) ||
      !arktsScan.scan.deviceCapabilityValidationIssues.some((issue) => issue.sourceLanguage === "arkts" &&
        issue.arktsApiUsage &&
        (issue.requiredSignals || []).includes("permission_state_handling") &&
        (issue.requiredSignals || []).includes("device_matrix_test_evidence"))) {
    throw new Error("installed scan did not expose ArkTS device capability closure validation gap");
  }
  if (arktsScan.findings.some((finding) => finding.ruleId === "android.device_capability_migration" || finding.ruleId === "android.device_capability_validation_evidence")) {
    throw new Error("installed scan misclassified ArkTS device capability signals as Android device capability findings");
  }
  if (!arktsScan.findings.some((finding) => finding.ruleId === "arkts.device_capability_validation_evidence" &&
      finding.evidence.some((item) => item.details &&
        item.details.sourceLanguage === "arkts" &&
        item.details.arktsApiUsage &&
        (item.details.requiredSignals || []).includes("device_matrix_test_evidence")))) {
    throw new Error("installed scan did not preserve ArkTS device capability closure gap evidence");
  }
  if (!Array.isArray(arktsScan.scan.iapValidationSignals) ||
      !arktsScan.scan.iapValidationSignals.some((item) => item.sourceLanguage === "arkts" &&
        item.signal === "iap_purchase_request" &&
        String(item.excerpt || "").includes("createPurchase"))) {
    throw new Error("installed scan did not expose ArkTS IAP purchase handoff signals");
  }
  if (!Array.isArray(arktsScan.scan.iapValidationIssues) ||
      !arktsScan.scan.iapValidationIssues.some((issue) => issue.sourceLanguage === "arkts" &&
        issue.arktsApiUsage &&
        String(issue.arktsApiUsage.symbol || "") === "iap.createPurchase" &&
        (issue.requiredSignals || []).includes("server_verification") &&
        (issue.requiredSignals || []).includes("iap_matrix_test_evidence"))) {
    throw new Error("installed scan did not expose ArkTS IAP purchase closure validation gap");
  }
  if (arktsScan.findings.some((finding) => finding.ruleId === "commercial.iap_validation_evidence")) {
    throw new Error("installed scan misclassified ArkTS IAP signals as Android BillingClient IAP validation findings");
  }
  if (!arktsScan.findings.some((finding) => finding.ruleId === "arkts.iap_validation_evidence" &&
      finding.evidence.some((item) => item.details &&
        item.details.sourceLanguage === "arkts" &&
        item.details.arktsApiUsage &&
        String(item.details.arktsApiUsage.symbol || "") === "iap.createPurchase" &&
        (item.details.requiredSignals || []).includes("iap_matrix_test_evidence")))) {
    throw new Error("installed scan did not preserve ArkTS IAP closure gap evidence");
  }
  if (!arktsScan.scan.arktsApiUsages.some((item) => item.capability === "账号登录" && item.module === "@kit.AccountKit")) {
    throw new Error("installed scan did not expose ArkTS account auth usage");
  }
  if (!arktsScan.scan.arktsApiUsages.some((item) => item.category === "webview" && item.module === "@ohos.web.webview")) {
    throw new Error("installed scan did not expose ArkTS WebView/ArkWeb usage");
  }
  if (!arktsScan.scan.arktsApiUsages.some((item) => item.category === "file" && item.module === "@ohos.file.fs") ||
      !arktsScan.scan.arktsApiUsages.some((item) => item.category === "media" && item.module === "@ohos.file.photoAccessHelper")) {
    throw new Error("installed scan did not expose ArkTS file/media usage");
  }
  if (!Array.isArray(arktsScan.scan.androidWebViewSignals) ||
      !arktsScan.scan.androidWebViewSignals.some((item) => item.kind === "arkts_api" &&
        item.sourceLanguage === "arkts" &&
        item.details &&
        item.details.arktsApiUsage &&
        String(item.details.arktsApiUsage.symbol || "") === "Web")) {
    throw new Error("installed scan did not expose ArkTS WebView handoff signals");
  }
  if (!Array.isArray(arktsScan.scan.webViewValidationIssues) ||
      !arktsScan.scan.webViewValidationIssues.some((issue) => issue.sourceLanguage === "arkts" &&
        issue.arktsApiUsage &&
        String(issue.arktsApiUsage.symbol || "") === "Web" &&
        (issue.requiredSignals || []).includes("navigation_allowlist") &&
        (issue.requiredSignals || []).includes("jsbridge_input_validation"))) {
    throw new Error("installed scan did not expose ArkTS WebView closure validation gap");
  }
  if (arktsScan.findings.some((finding) => finding.ruleId === "android.webview_validation_evidence")) {
    throw new Error("installed scan misclassified ArkTS WebView signals as Android WebView findings");
  }
  if (!arktsScan.findings.some((finding) => finding.ruleId === "arkts.webview_validation_evidence" &&
      finding.evidence.some((item) => item.details &&
        item.details.sourceLanguage === "arkts" &&
        item.details.arktsApiUsage &&
        String(item.details.arktsApiUsage.symbol || "") === "Web" &&
        (item.details.requiredSignals || []).includes("navigation_allowlist")))) {
    throw new Error("installed scan did not preserve ArkTS WebView closure gap evidence");
  }
  if (!Array.isArray(arktsScan.scan.androidLocationSignals) ||
      !arktsScan.scan.androidLocationSignals.some((item) => item.kind === "arkts_api" &&
        item.sourceLanguage === "arkts" &&
        item.details &&
        item.details.arktsApiUsage &&
        String(item.details.arktsApiUsage.symbol || "") === "geoLocationManager.getCurrentLocation")) {
    throw new Error("installed scan did not expose ArkTS location handoff signals");
  }
  if (!Array.isArray(arktsScan.scan.locationValidationIssues) ||
      !arktsScan.scan.locationValidationIssues.some((issue) => issue.sourceLanguage === "arkts" &&
        issue.arktsApiUsage &&
        String(issue.arktsApiUsage.symbol || "") === "geoLocationManager.getCurrentLocation" &&
        (issue.requiredSignals || []).includes("permission_state_handling") &&
        (issue.requiredSignals || []).includes("location_matrix_test_evidence"))) {
    throw new Error("installed scan did not expose ArkTS location closure validation gap");
  }
  if (arktsScan.findings.some((finding) => finding.ruleId === "android.location_migration" || finding.ruleId === "android.location_validation_evidence")) {
    throw new Error("installed scan misclassified ArkTS location signals as Android location findings");
  }
  if (!arktsScan.findings.some((finding) => finding.ruleId === "arkts.location_validation_evidence" &&
      finding.evidence.some((item) => item.details &&
        item.details.sourceLanguage === "arkts" &&
        item.details.arktsApiUsage &&
        String(item.details.arktsApiUsage.symbol || "") === "geoLocationManager.getCurrentLocation" &&
        (item.details.requiredSignals || []).includes("location_matrix_test_evidence")))) {
    throw new Error("installed scan did not preserve ArkTS location closure gap evidence");
  }
  if (!Array.isArray(arktsScan.scan.androidStorageSignals) ||
      !arktsScan.scan.androidStorageSignals.some((item) => item.kind === "arkts_api" &&
        item.sourceLanguage === "arkts" &&
        item.details &&
        item.details.arktsApiUsage &&
        String(item.details.arktsApiUsage.module || "") === "@ohos.file.fs")) {
    throw new Error("installed scan did not expose ArkTS storage/file handoff signals");
  }
  if (!Array.isArray(arktsScan.scan.storageFileValidationIssues) ||
      !arktsScan.scan.storageFileValidationIssues.some((issue) => issue.sourceLanguage === "arkts" &&
        issue.arktsApiUsage &&
        String(issue.arktsApiUsage.symbol || "") === "fs.openSync" &&
        (issue.requiredSignals || []).includes("app_private_storage_destination") &&
        (issue.requiredSignals || []).includes("mime_size_validation"))) {
    throw new Error("installed scan did not expose ArkTS storage/file closure validation gap");
  }
  if (arktsScan.findings.some((finding) => finding.ruleId === "android.storage_file_validation_evidence")) {
    throw new Error("installed scan misclassified ArkTS storage/file signals as Android storage findings");
  }
  if (!arktsScan.findings.some((finding) => finding.ruleId === "arkts.storage_file_validation_evidence" &&
      finding.evidence.some((item) => item.details &&
        item.details.sourceLanguage === "arkts" &&
        item.details.arktsApiUsage &&
        String(item.details.arktsApiUsage.symbol || "") === "fs.openSync" &&
        (item.details.requiredSignals || []).includes("mime_size_validation")))) {
    throw new Error("installed scan did not preserve ArkTS storage/file closure gap evidence");
  }
  if (!Array.isArray(arktsScan.scan.androidMediaSignals) ||
      !arktsScan.scan.androidMediaSignals.some((item) => item.kind === "arkts_api" &&
        item.sourceLanguage === "arkts" &&
        item.details &&
        item.details.arktsApiUsage &&
        String(item.details.arktsApiUsage.symbol || "") === "camera.getCameraManager")) {
    throw new Error("installed scan did not expose ArkTS media picker handoff signals");
  }
  if (!Array.isArray(arktsScan.scan.mediaPickerValidationIssues) ||
      !arktsScan.scan.mediaPickerValidationIssues.some((issue) => issue.sourceLanguage === "arkts" &&
        issue.arktsApiUsage &&
        String(issue.arktsApiUsage.symbol || "") === "camera.getCameraManager" &&
        (issue.requiredSignals || []).includes("mime_size_validation") &&
        (issue.requiredSignals || []).includes("cancel_error_recovery"))) {
    throw new Error("installed scan did not expose ArkTS media picker closure validation gap");
  }
  if (arktsScan.findings.some((finding) => finding.ruleId === "android.media_picker_migration" || finding.ruleId === "android.media_picker_validation_evidence")) {
    throw new Error("installed scan misclassified ArkTS media picker signals as Android media picker findings");
  }
  if (!arktsScan.findings.some((finding) => finding.ruleId === "arkts.media_picker_validation_evidence" &&
      finding.evidence.some((item) => item.details &&
        item.details.sourceLanguage === "arkts" &&
        item.details.arktsApiUsage &&
        String(item.details.arktsApiUsage.symbol || "") === "camera.getCameraManager" &&
        (item.details.requiredSignals || []).includes("mime_size_validation")))) {
    throw new Error("installed scan did not preserve ArkTS media picker closure gap evidence");
  }
  if (!arktsScan.scan.arktsApiUsages.some((item) => item.category === "push" && item.module === "@ohos.notificationManager")) {
    throw new Error("installed scan did not expose ArkTS notificationManager usage");
  }
  if (!Array.isArray(arktsScan.scan.androidNotificationSignals) ||
      !arktsScan.scan.androidNotificationSignals.some((item) => item.kind === "arkts_api" &&
        item.sourceLanguage === "arkts" &&
        item.details &&
        item.details.arktsApiUsage &&
        String(item.details.arktsApiUsage.symbol || "").includes("notificationManager."))) {
    throw new Error("installed scan did not expose ArkTS notification handoff signals");
  }
  if (!Array.isArray(arktsScan.scan.notificationPushValidationSignals) ||
      !arktsScan.scan.notificationPushValidationSignals.some((item) => item.sourceLanguage === "arkts" &&
        item.signal === "notification_permission_state_handling" &&
        String(item.excerpt || "").includes("requestEnableNotification"))) {
    throw new Error("installed scan did not expose ArkTS notification permission validation signal");
  }
  if (!Array.isArray(arktsScan.scan.notificationPushValidationIssues) ||
      !arktsScan.scan.notificationPushValidationIssues.some((issue) => issue.sourceLanguage === "arkts" &&
        issue.arktsApiUsage &&
        String(issue.arktsApiUsage.symbol || "").includes("notificationManager.") &&
        (issue.presentSignals || []).includes("notification_permission_state_handling") &&
        (issue.requiredSignals || []).includes("notification_push_matrix_evidence"))) {
    throw new Error("installed scan did not expose ArkTS notification closure validation gap");
  }
  if (arktsScan.findings.some((finding) => finding.ruleId === "android.notification_push_migration" || finding.ruleId === "android.notification_push_validation_evidence")) {
    throw new Error("installed scan misclassified ArkTS notification signals as Android notification findings");
  }
  if (!arktsScan.findings.some((finding) => finding.ruleId === "arkts.notification_push_validation_evidence" &&
      finding.evidence.some((item) => item.details &&
        item.details.sourceLanguage === "arkts" &&
        item.details.arktsApiUsage &&
        String(item.details.arktsApiUsage.symbol || "").includes("notificationManager.") &&
        (item.details.requiredSignals || []).includes("notification_push_matrix_evidence")))) {
    throw new Error("installed scan did not preserve ArkTS notification closure gap evidence");
  }
  if (!Array.isArray(arktsScan.scan.accountAuthValidationSignals) ||
      !arktsScan.scan.accountAuthValidationSignals.some((item) => item.sourceLanguage === "arkts" &&
        item.signal === "account_sdk_runtime" &&
        /HuaweiIDProvider|AuthenticationController|executeRequest/.test(item.excerpt || ""))) {
    throw new Error("installed scan did not expose ArkTS account auth runtime handoff signals");
  }
  if (!Array.isArray(arktsScan.scan.accountAuthValidationIssues) ||
      !arktsScan.scan.accountAuthValidationIssues.some((issue) => issue.sourceLanguage === "arkts" &&
        issue.arktsApiUsage &&
        issue.arktsApiUsage.module === "@kit.AccountKit" &&
        (issue.presentSignals || []).includes("account_sdk_runtime") &&
        (issue.requiredSignals || []).includes("backend_verification") &&
        (issue.requiredSignals || []).includes("sign_out") &&
        (issue.requiredSignals || []).includes("revoke_access"))) {
    throw new Error("installed scan did not expose ArkTS account auth closure validation gap");
  }
  if (!arktsScan.findings.some((finding) => finding.ruleId === "identity.account_auth_validation_evidence" &&
      finding.evidence.some((item) => item.details &&
        item.details.sourceLanguage === "arkts" &&
        item.details.arktsApiUsage &&
        item.details.arktsApiUsage.module === "@kit.AccountKit"))) {
    throw new Error("installed scan did not preserve ArkTS account auth closure gap evidence");
  }
  if (!arktsScan.findings.some((finding) => finding.ruleId === "arkts.sensitive_api_usage" &&
      finding.evidence.some((item) => item.details && item.details.category === "audio"))) {
    throw new Error("installed scan did not preserve ArkTS audio evidence on sensitive API finding");
  }

  const arktsGapScan = parseJson(
    runInstalled(installedBin, ["scan", arktsPermissionGapSample, "--json"], consumer).stdout,
    "scan ArkTS permission-gap sample --json"
  );
  if (!arktsGapScan.scan || !Array.isArray(arktsGapScan.scan.arktsPermissionGaps) ||
      !arktsGapScan.scan.arktsPermissionGaps.some((item) => item.category === "audio" && (item.missingPermissions || []).includes("ohos.permission.MICROPHONE"))) {
    throw new Error("installed scan did not expose ArkTS MICROPHONE permission mapping gaps");
  }
  const arktsPermissionGapsJsonlPath = path.join(consumer, "arkts-permission-gaps.jsonl");
  const arktsPermissionGapsCsvPath = path.join(consumer, "arkts-permission-gaps.csv");
  runInstalled(installedBin, ["materials", arktsPermissionGapSample, "--format", "arkts-permission-gaps-jsonl", "--out", arktsPermissionGapsJsonlPath], consumer);
  const arktsPermissionGapJsonlContent = fs.existsSync(arktsPermissionGapsJsonlPath)
    ? fs.readFileSync(arktsPermissionGapsJsonlPath, "utf-8").trim()
    : "";
  const arktsPermissionGapRows = arktsPermissionGapJsonlContent
    ? arktsPermissionGapJsonlContent.split(/\r?\n/).map((line) => parseJson(line, "ArkTS permission gap JSONL row"))
    : [];
  if (arktsPermissionGapRows.length === 0 ||
      !arktsPermissionGapRows.every((row) => row.recordType === "arkts_permission_gap" && row.schemaVersion === "arkts-permission-gap.v1" && row.offline === true && row.authRequired === false && row.writeback === false) ||
      !arktsPermissionGapRows.every((row) => String(row.gapId || "").startsWith("arkts-permission-gap:")) ||
      !arktsPermissionGapRows.every((row) => String(row.localBoundary || "").includes("does not declare permissions")) ||
      !arktsPermissionGapRows.some((row) => (row.missingPermissions || []).includes("ohos.permission.MICROPHONE"))) {
    throw new Error("installed materials ArkTS permission gap JSONL export did not contain stable local handoff rows");
  }
  runInstalled(installedBin, ["materials", arktsPermissionGapSample, "--format", "arkts-permission-gaps-csv", "--out", arktsPermissionGapsCsvPath], consumer);
  const arktsPermissionGapsCsvContent = fs.existsSync(arktsPermissionGapsCsvPath)
    ? fs.readFileSync(arktsPermissionGapsCsvPath, "utf-8")
    : "";
  if (!arktsPermissionGapsCsvContent.startsWith("recordType,schemaVersion,generatedAt,tool,version,projectPath,offline,authRequired,writeback,rank,gapId") ||
      !arktsPermissionGapsCsvContent.includes("ohos.permission.CAMERA") ||
      !arktsPermissionGapsCsvContent.includes("does not declare permissions")) {
    throw new Error("installed materials ArkTS permission gap CSV export did not contain stable handoff columns");
  }
  const arktsPermissionGapOwnersTemplatePath = path.join(consumer, "arkts-permission-gap-owners-template.json");
  const arktsPermissionGapOwnersPath = path.join(consumer, "arkts-permission-gap-owners.json");
  const arktsPermissionGapOwnerReadinessJsonlPath = path.join(consumer, "arkts-permission-gap-owner-readiness.jsonl");
  const arktsPermissionGapOwnerReadinessCsvPath = path.join(consumer, "arkts-permission-gap-owner-readiness.csv");
  const arktsPermissionGapEvidenceTemplatePath = path.join(consumer, "arkts-permission-gap-evidence-template.json");
  const arktsPermissionGapEvidencePath = path.join(consumer, "arkts-permission-gap-evidence.json");
  const arktsPermissionGapEvidenceReadinessJsonlPath = path.join(consumer, "arkts-permission-gap-evidence-readiness.jsonl");
  const arktsPermissionGapEvidenceReadinessCsvPath = path.join(consumer, "arkts-permission-gap-evidence-readiness.csv");
  runInstalled(installedBin, ["materials", arktsPermissionGapSample, "--arkts-permission-gap-owners-template", "--out", arktsPermissionGapOwnersTemplatePath], consumer);
  const arktsPermissionGapOwnersTemplate = parseJson(
    fs.readFileSync(arktsPermissionGapOwnersTemplatePath, "utf-8"),
    "ArkTS permission gap owners template"
  );
  const arktsPermissionGapIds = Object.keys(arktsPermissionGapOwnersTemplate.gaps || {});
  if (arktsPermissionGapOwnersTemplate.schemaVersion !== "arkts-permission-gap-owners.v1" ||
      arktsPermissionGapOwnersTemplate.projectPath !== arktsPermissionGapSample ||
      arktsPermissionGapIds.length !== arktsPermissionGapRows.length ||
      !Object.values(arktsPermissionGapOwnersTemplate.gaps || {}).every((item) => item.owner === "TODO_OWNER" && item.team === "TODO_TEAM" && item.priority === "P0")) {
    throw new Error("installed ArkTS permission gap owners template did not contain TODO placeholders for every permission gap");
  }
  const arktsPermissionGapOwnersTemplateReport = parseJson(
    runInstalled(installedBin, ["materials", arktsPermissionGapSample, "--json", "--arkts-permission-gap-owners", arktsPermissionGapOwnersTemplatePath], consumer).stdout,
    "materials ArkTS permission gap owners template --json"
  );
  if (arktsPermissionGapOwnersTemplateReport.summary.arktsPermissionGapAssignedCount !== 0 ||
      arktsPermissionGapOwnersTemplateReport.summary.arktsPermissionGapUnassignedCount !== arktsPermissionGapIds.length ||
      arktsPermissionGapOwnersTemplateReport.summary.arktsPermissionGapPlaceholderOwnerCount !== arktsPermissionGapIds.length ||
      arktsPermissionGapOwnersTemplateReport.summary.arktsPermissionGapOwnerReadinessItemCount !== arktsPermissionGapIds.length ||
      arktsPermissionGapOwnersTemplateReport.arktsPermissionGapOwnerGate.enabled !== false) {
    throw new Error("installed materials did not treat generated ArkTS permission gap owner template placeholders as unassigned");
  }
  const arktsPermissionGapOwnersTemplateGate = runInstalledRaw(
    installedBin,
    ["materials", arktsPermissionGapSample, "--json", "--arkts-permission-gap-owners", arktsPermissionGapOwnersTemplatePath, "--fail-on-arkts-permission-gap-owner-gaps"],
    consumer
  );
  if (arktsPermissionGapOwnersTemplateGate.status !== 2) {
    throw new Error(`installed ArkTS permission gap owner gate expected exit 2 for template owners, got ${arktsPermissionGapOwnersTemplateGate.status}`);
  }
  const arktsPermissionGapOwnersTemplateGatePayload = parseJson(
    arktsPermissionGapOwnersTemplateGate.stdout,
    "materials ArkTS permission gap owner template gate"
  );
  if (!arktsPermissionGapOwnersTemplateGatePayload.arktsPermissionGapOwnerGate ||
      arktsPermissionGapOwnersTemplateGatePayload.arktsPermissionGapOwnerGate.ok !== false ||
      arktsPermissionGapOwnersTemplateGatePayload.arktsPermissionGapOwnerGate.failedGapCount !== arktsPermissionGapIds.length ||
      arktsPermissionGapOwnersTemplateGatePayload.arktsPermissionGapOwnerGate.placeholderGapCount !== arktsPermissionGapIds.length) {
    throw new Error("installed ArkTS permission gap owner gate did not fail on placeholder owners");
  }
  assertArrayLength(arktsPermissionGapOwnersTemplateGatePayload.arktsPermissionGapOwnerGate.unassignedGapIds, arktsPermissionGapIds.length, "ArkTS owner template gate unassignedGapIds");
  assertArrayLength(arktsPermissionGapOwnersTemplateGatePayload.arktsPermissionGapOwnerGate.placeholderGapIds, arktsPermissionGapIds.length, "ArkTS owner template gate placeholderGapIds");
  assertArrayEmpty(arktsPermissionGapOwnersTemplateGatePayload.arktsPermissionGapOwnerGate.staleGapIds, "ArkTS owner template gate staleGapIds");

  const arktsPermissionGapOwnersReady = JSON.parse(JSON.stringify(arktsPermissionGapOwnersTemplate));
  Object.entries(arktsPermissionGapOwnersReady.gaps).forEach(([gapId, metadata], index) => {
    metadata.owner = `arkts-permission-owner-${index + 1}`;
    metadata.team = "ArkTS Permission Review";
    metadata.status = "active";
    metadata.priority = metadata.priority || "P0";
    metadata.notes = `release smoke ArkTS permission gap owner for ${gapId}`;
  });
  fs.writeFileSync(arktsPermissionGapOwnersPath, JSON.stringify(arktsPermissionGapOwnersReady, null, 2), "utf-8");
  const arktsPermissionGapOwnersReadyReport = parseJson(
    runInstalled(installedBin, ["materials", arktsPermissionGapSample, "--json", "--arkts-permission-gap-owners", arktsPermissionGapOwnersPath, "--fail-on-arkts-permission-gap-owner-gaps"], consumer).stdout,
    "materials ArkTS permission gap owners ready --json"
  );
  if (arktsPermissionGapOwnersReadyReport.summary.arktsPermissionGapAssignedCount !== arktsPermissionGapIds.length ||
      arktsPermissionGapOwnersReadyReport.summary.arktsPermissionGapUnassignedCount !== 0 ||
      arktsPermissionGapOwnersReadyReport.summary.arktsPermissionGapPlaceholderOwnerCount !== 0 ||
      arktsPermissionGapOwnersReadyReport.arktsPermissionGapOwnerGate.ok !== true ||
      !arktsPermissionGapOwnersReadyReport.arktsPermissionGaps.every((gap) => gap.ownership && gap.ownership.assignmentReady === true)) {
    throw new Error("installed materials did not pass ArkTS permission gap owner gate for fully assigned metadata");
  }
  assertArrayEmpty(arktsPermissionGapOwnersReadyReport.arktsPermissionGapOwnerGate.unassignedGapIds, "ArkTS owner ready gate unassignedGapIds");
  assertArrayEmpty(arktsPermissionGapOwnersReadyReport.arktsPermissionGapOwnerGate.placeholderGapIds, "ArkTS owner ready gate placeholderGapIds");
  assertArrayEmpty(arktsPermissionGapOwnersReadyReport.arktsPermissionGapOwnerGate.staleGapIds, "ArkTS owner ready gate staleGapIds");
  assertArrayEmpty(arktsPermissionGapOwnersReadyReport.arktsPermissionGapOwnerGate.failedGapIds, "ArkTS owner ready gate failedGapIds");

  const arktsPermissionGapOwnersWrongSchema = JSON.parse(JSON.stringify(arktsPermissionGapOwnersReady));
  arktsPermissionGapOwnersWrongSchema.schemaVersion = "arkts-permission-gap-owners.v0";
  const arktsPermissionGapOwnersWrongSchemaPath = path.join(consumer, "wrong-schema-arkts-permission-gap-owners.json");
  fs.writeFileSync(arktsPermissionGapOwnersWrongSchemaPath, JSON.stringify(arktsPermissionGapOwnersWrongSchema, null, 2), "utf-8");
  const arktsPermissionGapOwnersWrongSchemaError = expectInstalledJsonError(
    installedBin,
    ["materials", arktsPermissionGapSample, "--json", "--arkts-permission-gap-owners", arktsPermissionGapOwnersWrongSchemaPath],
    consumer,
    "invalid_config",
    /schemaVersion must be arkts-permission-gap-owners\.v1/
  );

  const arktsPermissionGapOwnersWrongProjectPath = JSON.parse(JSON.stringify(arktsPermissionGapOwnersReady));
  arktsPermissionGapOwnersWrongProjectPath.projectPath = androidSample;
  const arktsPermissionGapOwnersWrongProjectPathPath = path.join(consumer, "wrong-project-path-arkts-permission-gap-owners.json");
  fs.writeFileSync(arktsPermissionGapOwnersWrongProjectPathPath, JSON.stringify(arktsPermissionGapOwnersWrongProjectPath, null, 2), "utf-8");
  const arktsPermissionGapOwnersWrongProjectPathError = expectInstalledJsonError(
    installedBin,
    ["materials", arktsPermissionGapSample, "--json", "--arkts-permission-gap-owners", arktsPermissionGapOwnersWrongProjectPathPath],
    consumer,
    "invalid_config",
    /projectPath must match current project/
  );

  const partialArktsPermissionGapOwners = {
    schemaVersion: "arkts-permission-gap-owners.v1",
    projectPath: arktsPermissionGapOwnersTemplate.projectPath,
    gaps: {
      [arktsPermissionGapIds[0]]: arktsPermissionGapOwnersReady.gaps[arktsPermissionGapIds[0]],
      "arkts-permission-gap:stale:ohos-permission-camera:old-file-ets:99": {
        owner: "stale-arkts-owner",
        team: "ArkTS Permission Review",
        status: "active",
        priority: "P2",
        notes: "stale ArkTS owner mapping"
      }
    }
  };
  const partialArktsPermissionGapOwnersPath = path.join(consumer, "partial-arkts-permission-gap-owners.json");
  fs.writeFileSync(partialArktsPermissionGapOwnersPath, JSON.stringify(partialArktsPermissionGapOwners, null, 2), "utf-8");
  const partialArktsPermissionGapOwnersGate = runInstalledRaw(
    installedBin,
    ["materials", arktsPermissionGapSample, "--json", "--arkts-permission-gap-owners", partialArktsPermissionGapOwnersPath, "--fail-on-arkts-permission-gap-owner-gaps"],
    consumer
  );
  if (partialArktsPermissionGapOwnersGate.status !== 2) {
    throw new Error(`installed ArkTS permission gap owner gate expected exit 2 for partial owners, got ${partialArktsPermissionGapOwnersGate.status}`);
  }
  const partialArktsPermissionGapOwnersGatePayload = parseJson(
    partialArktsPermissionGapOwnersGate.stdout,
    "materials ArkTS permission gap owner partial gate"
  );
  if (!partialArktsPermissionGapOwnersGatePayload.arktsPermissionGapOwnerGate ||
      partialArktsPermissionGapOwnersGatePayload.summary.arktsPermissionGapAssignedCount !== 1 ||
      partialArktsPermissionGapOwnersGatePayload.summary.arktsPermissionGapUnassignedCount !== arktsPermissionGapIds.length - 1 ||
      partialArktsPermissionGapOwnersGatePayload.summary.arktsPermissionGapStaleOwnerMappingCount !== 1 ||
      partialArktsPermissionGapOwnersGatePayload.arktsPermissionGapOwnerGate.failedGapCount !== arktsPermissionGapIds.length) {
    throw new Error("installed ArkTS permission gap owner gate did not report partial/stale owner failures");
  }
  assertArrayLength(partialArktsPermissionGapOwnersGatePayload.arktsPermissionGapOwnerGate.unassignedGapIds, arktsPermissionGapIds.length - 1, "ArkTS owner partial gate unassignedGapIds");
  assertArrayEmpty(partialArktsPermissionGapOwnersGatePayload.arktsPermissionGapOwnerGate.placeholderGapIds, "ArkTS owner partial gate placeholderGapIds");
  assertArrayLength(partialArktsPermissionGapOwnersGatePayload.arktsPermissionGapOwnerGate.staleGapIds, 1, "ArkTS owner partial gate staleGapIds");

  const arktsPermissionGapRowsWithOwnersPath = path.join(consumer, "arkts-permission-gaps-with-owners.jsonl");
  runInstalled(installedBin, ["materials", arktsPermissionGapSample, "--format", "arkts-permission-gaps-jsonl", "--arkts-permission-gap-owners", arktsPermissionGapOwnersPath, "--out", arktsPermissionGapRowsWithOwnersPath], consumer);
  const arktsPermissionGapRowsWithOwners = fs.readFileSync(arktsPermissionGapRowsWithOwnersPath, "utf-8").trim().split(/\r?\n/).map((line) => parseJson(line, "ArkTS permission gap owner JSONL row"));
  if (arktsPermissionGapRowsWithOwners.length !== arktsPermissionGapIds.length ||
      !arktsPermissionGapRowsWithOwners.every((row) => row.gapOwnerMatched === true && row.gapAssignmentReady === true && row.gapTeam === "ArkTS Permission Review")) {
    throw new Error("installed ArkTS permission gap export did not include owner assignment fields");
  }
  runInstalled(installedBin, ["materials", arktsPermissionGapSample, "--format", "arkts-permission-gap-owner-readiness-jsonl", "--arkts-permission-gap-owners", partialArktsPermissionGapOwnersPath, "--out", arktsPermissionGapOwnerReadinessJsonlPath], consumer);
  const arktsPermissionGapOwnerReadinessRows = fs.readFileSync(arktsPermissionGapOwnerReadinessJsonlPath, "utf-8").trim().split(/\r?\n/).map((line) => parseJson(line, "ArkTS permission gap owner readiness JSONL row"));
  if (arktsPermissionGapOwnerReadinessRows.length !== arktsPermissionGapIds.length ||
      !arktsPermissionGapOwnerReadinessRows.every((row) => row.recordType === "arkts_permission_gap_owner_readiness_item" && row.schemaVersion === "arkts-permission-gap-owner-readiness.v1" && row.offline === true && row.authRequired === false && row.writeback === false) ||
      !arktsPermissionGapOwnerReadinessRows.some((row) => row.type === "unassigned_gap") ||
      !arktsPermissionGapOwnerReadinessRows.some((row) => row.type === "stale_gap_owner_mapping")) {
    throw new Error("installed ArkTS permission gap owner readiness JSONL did not preserve unassigned/stale gaps");
  }
  runInstalled(installedBin, ["materials", arktsPermissionGapSample, "--format", "arkts-permission-gap-owner-readiness-csv", "--arkts-permission-gap-owners", partialArktsPermissionGapOwnersPath, "--out", arktsPermissionGapOwnerReadinessCsvPath], consumer);
  const arktsPermissionGapOwnerReadinessCsvContent = fs.readFileSync(arktsPermissionGapOwnerReadinessCsvPath, "utf-8");
  if (!arktsPermissionGapOwnerReadinessCsvContent.startsWith("recordType,schemaVersion,generatedAt,tool,version,projectPath,gapOwnersPath,offline,authRequired,writeback,") ||
      !arktsPermissionGapOwnerReadinessCsvContent.includes("unassigned_gap") ||
      !arktsPermissionGapOwnerReadinessCsvContent.includes("stale_gap_owner_mapping")) {
    throw new Error("installed ArkTS permission gap owner readiness CSV did not contain stable handoff columns");
  }

  runInstalled(installedBin, ["materials", arktsPermissionGapSample, "--arkts-permission-gap-evidence-template", "--out", arktsPermissionGapEvidenceTemplatePath], consumer);
  const arktsPermissionGapEvidenceTemplate = parseJson(
    fs.readFileSync(arktsPermissionGapEvidenceTemplatePath, "utf-8"),
    "ArkTS permission gap evidence template"
  );
  if (arktsPermissionGapEvidenceTemplate.schemaVersion !== "arkts-permission-gap-evidence.v1" ||
      arktsPermissionGapEvidenceTemplate.projectPath !== arktsPermissionGapSample ||
      Object.keys(arktsPermissionGapEvidenceTemplate.gaps || {}).length !== arktsPermissionGapIds.length ||
      !Object.values(arktsPermissionGapEvidenceTemplate.gaps || {}).every((item) => item.status === "open" && item.result === "not_run" && item.reviewer === "TODO_REVIEWER" && Array.isArray(item.evidenceRefs) && item.evidenceRefs.includes("TODO_EVIDENCE_REF"))) {
    throw new Error("installed ArkTS permission gap evidence template did not contain TODO closure placeholders for every permission gap");
  }
  const arktsPermissionGapEvidenceTemplateReport = parseJson(
    runInstalled(installedBin, ["materials", arktsPermissionGapSample, "--json", "--arkts-permission-gap-evidence", arktsPermissionGapEvidenceTemplatePath], consumer).stdout,
    "materials ArkTS permission gap evidence template --json"
  );
  if (arktsPermissionGapEvidenceTemplateReport.summary.arktsPermissionGapEvidenceClosedCount !== 0 ||
      arktsPermissionGapEvidenceTemplateReport.summary.arktsPermissionGapEvidenceOpenCount !== arktsPermissionGapIds.length ||
      arktsPermissionGapEvidenceTemplateReport.summary.arktsPermissionGapEvidencePlaceholderCount !== arktsPermissionGapIds.length ||
      arktsPermissionGapEvidenceTemplateReport.summary.arktsPermissionGapEvidenceReadinessItemCount !== arktsPermissionGapIds.length ||
      arktsPermissionGapEvidenceTemplateReport.arktsPermissionGapEvidenceGate.enabled !== false) {
    throw new Error("installed materials did not treat generated ArkTS permission gap evidence template placeholders as open");
  }
  const arktsPermissionGapEvidenceTemplateGate = runInstalledRaw(
    installedBin,
    ["materials", arktsPermissionGapSample, "--json", "--arkts-permission-gap-evidence", arktsPermissionGapEvidenceTemplatePath, "--fail-on-arkts-permission-gap-evidence-gaps"],
    consumer
  );
  if (arktsPermissionGapEvidenceTemplateGate.status !== 2) {
    throw new Error(`installed ArkTS permission gap evidence gate expected exit 2 for template evidence, got ${arktsPermissionGapEvidenceTemplateGate.status}`);
  }
  const arktsPermissionGapEvidenceTemplateGatePayload = parseJson(
    arktsPermissionGapEvidenceTemplateGate.stdout,
    "materials ArkTS permission gap evidence template gate"
  );
  if (!arktsPermissionGapEvidenceTemplateGatePayload.arktsPermissionGapEvidenceGate ||
      arktsPermissionGapEvidenceTemplateGatePayload.arktsPermissionGapEvidenceGate.ok !== false ||
      arktsPermissionGapEvidenceTemplateGatePayload.arktsPermissionGapEvidenceGate.failedGapCount !== arktsPermissionGapIds.length ||
      arktsPermissionGapEvidenceTemplateGatePayload.arktsPermissionGapEvidenceGate.placeholderGapCount !== arktsPermissionGapIds.length) {
    throw new Error("installed ArkTS permission gap evidence gate did not fail on placeholder evidence");
  }
  assertArrayLength(arktsPermissionGapEvidenceTemplateGatePayload.arktsPermissionGapEvidenceGate.openGapIds, arktsPermissionGapIds.length, "ArkTS evidence template gate openGapIds");
  assertArrayLength(arktsPermissionGapEvidenceTemplateGatePayload.arktsPermissionGapEvidenceGate.placeholderGapIds, arktsPermissionGapIds.length, "ArkTS evidence template gate placeholderGapIds");
  assertArrayEmpty(arktsPermissionGapEvidenceTemplateGatePayload.arktsPermissionGapEvidenceGate.staleGapIds, "ArkTS evidence template gate staleGapIds");

  const arktsPermissionGapEvidenceReady = JSON.parse(JSON.stringify(arktsPermissionGapEvidenceTemplate));
  Object.entries(arktsPermissionGapEvidenceReady.gaps).forEach(([gapId, metadata], index) => {
    metadata.status = "done";
    metadata.result = "passed";
    metadata.reviewer = `arkts-permission-reviewer-${index + 1}`;
    metadata.evidenceRefs = ["docs/privacy-policy.md#arkts-permission-gap-review"];
    metadata.notes = `release smoke ArkTS permission gap closure evidence for ${gapId}`;
  });
  fs.writeFileSync(arktsPermissionGapEvidencePath, JSON.stringify(arktsPermissionGapEvidenceReady, null, 2), "utf-8");
  const arktsPermissionGapEvidenceReadyReport = parseJson(
    runInstalled(installedBin, ["materials", arktsPermissionGapSample, "--json", "--arkts-permission-gap-evidence", arktsPermissionGapEvidencePath, "--fail-on-arkts-permission-gap-evidence-gaps"], consumer).stdout,
    "materials ArkTS permission gap evidence ready --json"
  );
  if (arktsPermissionGapEvidenceReadyReport.summary.arktsPermissionGapEvidenceClosedCount !== arktsPermissionGapIds.length ||
      arktsPermissionGapEvidenceReadyReport.summary.arktsPermissionGapEvidenceOpenCount !== 0 ||
      arktsPermissionGapEvidenceReadyReport.summary.arktsPermissionGapEvidencePlaceholderCount !== 0 ||
      arktsPermissionGapEvidenceReadyReport.arktsPermissionGapEvidenceGate.ok !== true ||
      !arktsPermissionGapEvidenceReadyReport.arktsPermissionGaps.every((gap) => gap.evidenceClosure && gap.evidenceClosure.closureReady === true)) {
    throw new Error("installed materials did not pass ArkTS permission gap evidence gate for fully closed metadata");
  }
  assertArrayEmpty(arktsPermissionGapEvidenceReadyReport.arktsPermissionGapEvidenceGate.openGapIds, "ArkTS evidence ready gate openGapIds");
  assertArrayEmpty(arktsPermissionGapEvidenceReadyReport.arktsPermissionGapEvidenceGate.placeholderGapIds, "ArkTS evidence ready gate placeholderGapIds");
  assertArrayEmpty(arktsPermissionGapEvidenceReadyReport.arktsPermissionGapEvidenceGate.staleGapIds, "ArkTS evidence ready gate staleGapIds");
  assertArrayEmpty(arktsPermissionGapEvidenceReadyReport.arktsPermissionGapEvidenceGate.failedGapIds, "ArkTS evidence ready gate failedGapIds");

  const arktsPermissionGapEvidenceWrongSchema = JSON.parse(JSON.stringify(arktsPermissionGapEvidenceReady));
  arktsPermissionGapEvidenceWrongSchema.schemaVersion = "arkts-permission-gap-evidence.v0";
  const arktsPermissionGapEvidenceWrongSchemaPath = path.join(consumer, "wrong-schema-arkts-permission-gap-evidence.json");
  fs.writeFileSync(arktsPermissionGapEvidenceWrongSchemaPath, JSON.stringify(arktsPermissionGapEvidenceWrongSchema, null, 2), "utf-8");
  const arktsPermissionGapEvidenceWrongSchemaError = expectInstalledJsonError(
    installedBin,
    ["materials", arktsPermissionGapSample, "--json", "--arkts-permission-gap-evidence", arktsPermissionGapEvidenceWrongSchemaPath],
    consumer,
    "invalid_config",
    /schemaVersion must be arkts-permission-gap-evidence\.v1/
  );

  const arktsPermissionGapEvidenceWrongProjectPath = JSON.parse(JSON.stringify(arktsPermissionGapEvidenceReady));
  arktsPermissionGapEvidenceWrongProjectPath.projectPath = androidSample;
  const arktsPermissionGapEvidenceWrongProjectPathPath = path.join(consumer, "wrong-project-path-arkts-permission-gap-evidence.json");
  fs.writeFileSync(arktsPermissionGapEvidenceWrongProjectPathPath, JSON.stringify(arktsPermissionGapEvidenceWrongProjectPath, null, 2), "utf-8");
  const arktsPermissionGapEvidenceWrongProjectPathError = expectInstalledJsonError(
    installedBin,
    ["materials", arktsPermissionGapSample, "--json", "--arkts-permission-gap-evidence", arktsPermissionGapEvidenceWrongProjectPathPath],
    consumer,
    "invalid_config",
    /projectPath must match current project/
  );

  const invalidArktsPermissionGapEvidenceRefs = [
    ["url", "https://example.com/evidence", /must be a relative project path/],
    ["absolute", path.join(ROOT, "README.md"), /must be a relative project path/],
    ["outside", "../README.md", /must stay within current project/]
  ];
  for (const [label, evidenceRef, pattern] of invalidArktsPermissionGapEvidenceRefs) {
    const invalidEvidence = JSON.parse(JSON.stringify(arktsPermissionGapEvidenceReady));
    invalidEvidence.gaps[arktsPermissionGapIds[0]].evidenceRefs = [evidenceRef];
    const invalidEvidencePath = path.join(consumer, `invalid-${label}-arkts-permission-gap-evidence.json`);
    fs.writeFileSync(invalidEvidencePath, JSON.stringify(invalidEvidence, null, 2), "utf-8");
    expectInstalledJsonError(
      installedBin,
      ["materials", arktsPermissionGapSample, "--json", "--arkts-permission-gap-evidence", invalidEvidencePath],
      consumer,
      "invalid_config",
      pattern
    );
  }

  const partialArktsPermissionGapEvidence = {
    schemaVersion: "arkts-permission-gap-evidence.v1",
    projectPath: arktsPermissionGapEvidenceTemplate.projectPath,
    gaps: {
      [arktsPermissionGapIds[0]]: arktsPermissionGapEvidenceReady.gaps[arktsPermissionGapIds[0]],
      "arkts-permission-gap:stale:ohos-permission-camera:old-file-ets:99": {
        status: "done",
        result: "passed",
        reviewer: "stale-arkts-reviewer",
        evidenceRefs: ["docs/privacy-policy.md#stale"],
        notes: "stale ArkTS evidence mapping"
      }
    }
  };
  const partialArktsPermissionGapEvidencePath = path.join(consumer, "partial-arkts-permission-gap-evidence.json");
  fs.writeFileSync(partialArktsPermissionGapEvidencePath, JSON.stringify(partialArktsPermissionGapEvidence, null, 2), "utf-8");
  const partialArktsPermissionGapEvidenceGate = runInstalledRaw(
    installedBin,
    ["materials", arktsPermissionGapSample, "--json", "--arkts-permission-gap-evidence", partialArktsPermissionGapEvidencePath, "--fail-on-arkts-permission-gap-evidence-gaps"],
    consumer
  );
  if (partialArktsPermissionGapEvidenceGate.status !== 2) {
    throw new Error(`installed ArkTS permission gap evidence gate expected exit 2 for partial evidence, got ${partialArktsPermissionGapEvidenceGate.status}`);
  }
  const partialArktsPermissionGapEvidenceGatePayload = parseJson(
    partialArktsPermissionGapEvidenceGate.stdout,
    "materials ArkTS permission gap evidence partial gate"
  );
  if (!partialArktsPermissionGapEvidenceGatePayload.arktsPermissionGapEvidenceGate ||
      partialArktsPermissionGapEvidenceGatePayload.summary.arktsPermissionGapEvidenceClosedCount !== 1 ||
      partialArktsPermissionGapEvidenceGatePayload.summary.arktsPermissionGapEvidenceOpenCount !== arktsPermissionGapIds.length - 1 ||
      partialArktsPermissionGapEvidenceGatePayload.summary.arktsPermissionGapStaleEvidenceMappingCount !== 1 ||
      partialArktsPermissionGapEvidenceGatePayload.arktsPermissionGapEvidenceGate.failedGapCount !== arktsPermissionGapIds.length) {
    throw new Error("installed ArkTS permission gap evidence gate did not report partial/stale evidence failures");
  }
  assertArrayLength(partialArktsPermissionGapEvidenceGatePayload.arktsPermissionGapEvidenceGate.openGapIds, arktsPermissionGapIds.length - 1, "ArkTS evidence partial gate openGapIds");
  assertArrayEmpty(partialArktsPermissionGapEvidenceGatePayload.arktsPermissionGapEvidenceGate.placeholderGapIds, "ArkTS evidence partial gate placeholderGapIds");
  assertArrayLength(partialArktsPermissionGapEvidenceGatePayload.arktsPermissionGapEvidenceGate.staleGapIds, 1, "ArkTS evidence partial gate staleGapIds");

  const arktsPermissionGapRowsWithEvidencePath = path.join(consumer, "arkts-permission-gaps-with-evidence.jsonl");
  runInstalled(installedBin, ["materials", arktsPermissionGapSample, "--format", "arkts-permission-gaps-jsonl", "--arkts-permission-gap-evidence", arktsPermissionGapEvidencePath, "--out", arktsPermissionGapRowsWithEvidencePath], consumer);
  const arktsPermissionGapRowsWithEvidence = fs.readFileSync(arktsPermissionGapRowsWithEvidencePath, "utf-8").trim().split(/\r?\n/).map((line) => parseJson(line, "ArkTS permission gap evidence JSONL row"));
  if (arktsPermissionGapRowsWithEvidence.length !== arktsPermissionGapIds.length ||
      !arktsPermissionGapRowsWithEvidence.every((row) => row.gapEvidenceMatched === true && row.gapClosureReady === true && row.gapEvidenceResult === "passed")) {
    throw new Error("installed ArkTS permission gap export did not include evidence closure fields");
  }
  runInstalled(installedBin, ["materials", arktsPermissionGapSample, "--format", "arkts-permission-gap-evidence-readiness-jsonl", "--arkts-permission-gap-evidence", partialArktsPermissionGapEvidencePath, "--out", arktsPermissionGapEvidenceReadinessJsonlPath], consumer);
  const arktsPermissionGapEvidenceReadinessRows = fs.readFileSync(arktsPermissionGapEvidenceReadinessJsonlPath, "utf-8").trim().split(/\r?\n/).map((line) => parseJson(line, "ArkTS permission gap evidence readiness JSONL row"));
  if (arktsPermissionGapEvidenceReadinessRows.length !== arktsPermissionGapIds.length ||
      !arktsPermissionGapEvidenceReadinessRows.every((row) => row.recordType === "arkts_permission_gap_evidence_readiness_item" && row.schemaVersion === "arkts-permission-gap-evidence-readiness.v1" && row.offline === true && row.authRequired === false && row.writeback === false) ||
      !arktsPermissionGapEvidenceReadinessRows.some((row) => row.type === "missing_gap_evidence") ||
      !arktsPermissionGapEvidenceReadinessRows.some((row) => row.type === "stale_gap_evidence_mapping")) {
    throw new Error("installed ArkTS permission gap evidence readiness JSONL did not preserve missing/stale gaps");
  }
  runInstalled(installedBin, ["materials", arktsPermissionGapSample, "--format", "arkts-permission-gap-evidence-readiness-csv", "--arkts-permission-gap-evidence", partialArktsPermissionGapEvidencePath, "--out", arktsPermissionGapEvidenceReadinessCsvPath], consumer);
  const arktsPermissionGapEvidenceReadinessCsvContent = fs.readFileSync(arktsPermissionGapEvidenceReadinessCsvPath, "utf-8");
  if (!arktsPermissionGapEvidenceReadinessCsvContent.startsWith("recordType,schemaVersion,generatedAt,tool,version,projectPath,gapEvidencePath,offline,authRequired,writeback,") ||
      !arktsPermissionGapEvidenceReadinessCsvContent.includes("missing_gap_evidence") ||
      !arktsPermissionGapEvidenceReadinessCsvContent.includes("stale_gap_evidence_mapping")) {
    throw new Error("installed ArkTS permission gap evidence readiness CSV did not contain stable handoff columns");
  }

  const arktsNetworkPermissionGapSample = path.join(tempRoot, "arkts-network-permission-gap");
  fs.cpSync(arktsApiSample, arktsNetworkPermissionGapSample, { recursive: true });
  const arktsNetworkPermissionModulePath = path.join(arktsNetworkPermissionGapSample, "entry", "src", "main", "module.json5");
  const arktsNetworkPermissionModuleText = fs.readFileSync(arktsNetworkPermissionModulePath, "utf8");
  const arktsNetworkPermissionModuleWithoutInternet = arktsNetworkPermissionModuleText.replace(
    /\s*\{\r?\n\s*"name": "ohos\.permission\.INTERNET"\r?\n\s*\},\r?\n/,
    "\n"
  );
  if (arktsNetworkPermissionModuleWithoutInternet === arktsNetworkPermissionModuleText) {
    throw new Error("release smoke fixture did not remove ArkTS INTERNET permission");
  }
  fs.writeFileSync(arktsNetworkPermissionModulePath, arktsNetworkPermissionModuleWithoutInternet);
  const arktsNetworkGapScan = parseJson(
    runInstalled(installedBin, ["scan", arktsNetworkPermissionGapSample, "--json"], consumer).stdout,
    "scan ArkTS network permission-gap sample --json"
  );
  if (!arktsNetworkGapScan.scan || !Array.isArray(arktsNetworkGapScan.scan.arktsPermissionGaps) ||
      !arktsNetworkGapScan.scan.arktsPermissionGaps.some((item) => item.category === "network" && (item.missingPermissions || []).includes("ohos.permission.INTERNET"))) {
    throw new Error("installed scan did not expose ArkTS network INTERNET permission mapping gaps");
  }

  const reactNativeScan = parseJson(
    runInstalled(installedBin, ["scan", reactNativeSample, "--json"], consumer).stdout,
    "scan React Native bridge sample --json"
  );
  if (!reactNativeScan.scan || !reactNativeScan.scan.reactNative ||
      !reactNativeScan.scan.reactNative.bridgeUsages.some((item) => item.type === "native_module_method" && item.moduleName === "PaymentModule" && item.methodName === "startPayment") ||
      !reactNativeScan.scan.reactNative.bridgeUsages.some((item) => item.type === "native_event_listener" && item.eventName === "paymentResult") ||
      !reactNativeScan.scan.reactNative.bridgeUsages.some((item) => item.type === "native_component_render" && item.componentName === "RNPaymentView")) {
    throw new Error("installed scan did not expose React Native JS bridge method/event/component details");
  }
  if (!reactNativeScan.scan.reactNative.nativeModules.some((item) => item.type === "native_method" && item.platform === "android" && item.methodName === "startPayment" && item.exportKind === "ReactMethod") ||
      !reactNativeScan.scan.reactNative.nativeModules.some((item) => item.type === "native_method" && item.platform === "ios" && item.methodName === "startPayment" && item.exportKind === "RCT_EXPORT_METHOD")) {
    throw new Error("installed scan did not expose React Native native exported methods");
  }
  if (!Array.isArray(reactNativeScan.scan.reactNative.bridgeMappings) ||
      !reactNativeScan.scan.reactNative.bridgeMappings.some((item) => item.mappingType === "method" && item.key === "PaymentModule.startPayment" && item.status === "matched" && item.targetPlatforms.includes("android") && item.targetPlatforms.includes("ios")) ||
      !reactNativeScan.scan.reactNative.bridgeMappings.some((item) => item.mappingType === "event" && item.key === "PaymentModule.paymentResult" && item.status === "missing_native_event_export") ||
      !reactNativeScan.scan.reactNative.bridgeMappings.some((item) => item.mappingType === "component" && item.key === "RNPaymentView" && item.status === "missing_native_component_export")) {
    throw new Error("installed scan did not expose React Native JS-to-native bridge mappings and gaps");
  }
  if (!reactNativeScan.findings.some((finding) => finding.ruleId === "react_native.native_bridge_inventory" &&
      finding.evidence.some((item) => item.details && item.kind === "react_native.bridge_mapping" && item.details.mappingType === "method" && item.details.status === "matched") &&
      finding.evidence.some((item) => item.details && item.kind === "react_native.bridge_mapping" && item.details.mappingType === "event" && item.details.status === "missing_native_event_export") &&
      finding.evidence.some((item) => item.details && item.details.type === "native_module_method" && item.details.methodName === "startPayment") &&
      finding.evidence.some((item) => item.details && item.details.type === "native_event_listener" && item.details.eventName === "paymentResult"))) {
    throw new Error("installed scan did not preserve React Native detailed bridge evidence on inventory finding");
  }

  const arktsMaterials = parseJson(
    runInstalled(installedBin, ["materials", arktsApiSample, "--json"], consumer).stdout,
    "materials ArkTS sample --json"
  );
  if (!arktsMaterials.arktsApiInventory.some((item) => item.capability === "录音/麦克风" &&
      item.permissionReview && item.permissionReview.expectedPermissions.includes("ohos.permission.MICROPHONE") &&
      item.permissionReview.status === "declared")) {
    throw new Error("installed materials did not expose ArkTS microphone permission review");
  }
  if (!arktsMaterials.accountAuthChecklist.some((item) => item.riskKind === "arkts_account_auth" &&
      Array.isArray(item.arktsApiUsages) &&
      item.arktsApiUsages.some((usage) => usage.module === "@kit.AccountKit") &&
      item.validationReview &&
      Array.isArray(item.validationReview.issues) &&
      item.validationReview.issues.some((issue) => issue.sourceLanguage === "arkts" &&
        issue.arktsApiUsage &&
        issue.arktsApiUsage.module === "@kit.AccountKit" &&
        (issue.presentSignals || []).includes("account_sdk_runtime")))) {
    throw new Error("installed materials did not expose ArkTS account auth handoff checklist");
  }
  const arktsWebViewRows = (arktsMaterials.androidWebViewSignals || []).filter((item) => item.sourceLanguage === "arkts");
  if (!arktsWebViewRows.some((item) => item.kind === "arkts_api" &&
      item.arktsApiUsage &&
      String(item.arktsApiUsage.symbol || "") === "Web")) {
    throw new Error("installed materials did not expose ArkTS WebView handoff row");
  }
  if (!arktsWebViewRows.some((item) => item.validationReview &&
      item.validationReview.issues.some((issue) => issue.sourceLanguage === "arkts" &&
        issue.arktsApiUsage &&
        String(issue.arktsApiUsage.symbol || "") === "Web" &&
        (issue.requiredSignals || []).includes("navigation_allowlist")) &&
      item.evidence &&
      String(item.evidence.excerpt || "").includes("Web({"))) {
    throw new Error("installed materials did not attach ArkTS WebView validation review to the representative call");
  }
  if (!arktsMaterials.androidValidationTasks.some((item) => item.category === "webview" &&
      item.targetName === "Web" &&
      (item.requiredSignals || []).includes("navigation_allowlist") &&
      item.evidence &&
      String(item.evidence.excerpt || "").includes("Web({"))) {
    throw new Error("installed materials did not generate ArkTS WebView validation task");
  }
  const arktsLocationRows = (arktsMaterials.androidLocationSignals || []).filter((item) => item.sourceLanguage === "arkts");
  if (!arktsLocationRows.some((item) => item.kind === "arkts_api" &&
      item.arktsApiUsage &&
      String(item.arktsApiUsage.symbol || "") === "geoLocationManager.getCurrentLocation")) {
    throw new Error("installed materials did not expose ArkTS location handoff row");
  }
  if (!arktsLocationRows.some((item) => item.validationReview &&
      item.validationReview.issues.some((issue) => issue.sourceLanguage === "arkts" &&
        issue.arktsApiUsage &&
        String(issue.arktsApiUsage.symbol || "") === "geoLocationManager.getCurrentLocation" &&
        (issue.requiredSignals || []).includes("location_matrix_test_evidence")) &&
      item.evidence &&
      String(item.evidence.excerpt || "").includes("getCurrentLocation"))) {
    throw new Error("installed materials did not attach ArkTS location validation review to the representative call");
  }
  if (!arktsMaterials.androidValidationTasks.some((item) => item.category === "location" &&
      item.targetName === "geoLocationManager.getCurrentLocation" &&
      item.sourceLanguage === "arkts" &&
      (item.requiredSignals || []).includes("location_matrix_test_evidence") &&
      item.evidence &&
      String(item.evidence.excerpt || "").includes("getCurrentLocation"))) {
    throw new Error("installed materials did not generate ArkTS location validation task");
  }
  const arktsStorageRows = (arktsMaterials.androidStorageSignals || []).filter((item) => item.sourceLanguage === "arkts");
  if (!arktsStorageRows.some((item) => item.kind === "arkts_api" &&
      item.arktsApiUsage &&
      String(item.arktsApiUsage.module || "") === "@ohos.file.fs")) {
    throw new Error("installed materials did not expose ArkTS storage/file handoff row");
  }
  if (!arktsStorageRows.some((item) => item.validationReview &&
      item.validationReview.issues.some((issue) => issue.sourceLanguage === "arkts" &&
        issue.arktsApiUsage &&
        String(issue.arktsApiUsage.symbol || "") === "fs.openSync" &&
        (issue.requiredSignals || []).includes("mime_size_validation")) &&
      item.evidence &&
      String(item.evidence.excerpt || "").includes("fs.openSync"))) {
    throw new Error("installed materials did not attach ArkTS storage/file validation review to the representative call");
  }
  if (!arktsMaterials.androidValidationTasks.some((item) => item.category === "storage_file" &&
      item.targetName === "fs.openSync" &&
      item.sourceLanguage === "arkts" &&
      (item.requiredSignals || []).includes("mime_size_validation") &&
      item.evidence &&
      String(item.evidence.excerpt || "").includes("fs.openSync"))) {
    throw new Error("installed materials did not generate ArkTS storage/file validation task");
  }
  const arktsMediaRows = (arktsMaterials.androidMediaSignals || []).filter((item) => item.sourceLanguage === "arkts");
  if (!arktsMediaRows.some((item) => item.kind === "arkts_api" &&
      item.arktsApiUsage &&
      String(item.arktsApiUsage.symbol || "") === "camera.getCameraManager")) {
    throw new Error("installed materials did not expose ArkTS media picker handoff row");
  }
  if (!arktsMediaRows.some((item) => item.validationReview &&
      item.validationReview.issues.some((issue) => issue.sourceLanguage === "arkts" &&
        issue.arktsApiUsage &&
        String(issue.arktsApiUsage.symbol || "") === "camera.getCameraManager" &&
        (issue.requiredSignals || []).includes("mime_size_validation")) &&
      item.evidence &&
      String(item.evidence.excerpt || "").includes("getCameraManager"))) {
    throw new Error("installed materials did not attach ArkTS media picker validation review to the representative call");
  }
  if (!arktsMaterials.androidValidationTasks.some((item) => item.category === "media_picker" &&
      item.targetName === "camera.getCameraManager" &&
      item.sourceLanguage === "arkts" &&
      (item.requiredSignals || []).includes("mime_size_validation") &&
      item.evidence &&
      String(item.evidence.excerpt || "").includes("getCameraManager"))) {
    throw new Error("installed materials did not generate ArkTS media picker validation task");
  }
  const arktsAudioRows = (arktsMaterials.audioMicrophoneSignals || []).filter((item) => item.sourceLanguage === "arkts");
  if (!arktsAudioRows.some((item) => item.kind === "arkts_api" &&
      item.arktsApiUsage &&
      String(item.arktsApiUsage.symbol || "") === "audio.getAudioManager")) {
    throw new Error("installed materials did not expose ArkTS audio/microphone handoff row");
  }
  if (!arktsAudioRows.some((item) => item.validationReview &&
      item.validationReview.issues.some((issue) => issue.sourceLanguage === "arkts" &&
        issue.arktsApiUsage &&
        String(issue.arktsApiUsage.symbol || "") === "audio.getAudioManager" &&
        (issue.requiredSignals || []).includes("audio_device_matrix_evidence")) &&
      item.evidence &&
      String(item.evidence.excerpt || "").includes("getAudioManager"))) {
    throw new Error("installed materials did not attach ArkTS audio/microphone validation review to the representative call");
  }
  if (!arktsMaterials.androidValidationTasks.some((item) => item.category === "audio_microphone" &&
      item.targetName === "audio.getAudioManager" &&
      item.sourceLanguage === "arkts" &&
      (item.requiredSignals || []).includes("permission_state_handling") &&
      (item.requiredSignals || []).includes("audio_device_matrix_evidence") &&
      item.evidence &&
      String(item.evidence.excerpt || "").includes("getAudioManager"))) {
    throw new Error("installed materials did not generate ArkTS audio/microphone validation task");
  }
  const arktsNetworkRows = (arktsMaterials.networkRequestSignals || []).filter((item) => item.sourceLanguage === "arkts");
  if (!arktsNetworkRows.some((item) => item.kind === "arkts_api" &&
      item.arktsApiUsage &&
      String(item.arktsApiUsage.symbol || "") === "httpRequest.request")) {
    throw new Error("installed materials did not expose ArkTS network request handoff row");
  }
  if (!arktsNetworkRows.some((item) => item.validationReview &&
      item.validationReview.issues.some((issue) => issue.sourceLanguage === "arkts" &&
        issue.arktsApiUsage &&
        String(issue.arktsApiUsage.symbol || "") === "httpRequest.request" &&
        (issue.requiredSignals || []).includes("network_device_matrix_evidence")) &&
      item.evidence &&
      String(item.evidence.excerpt || "").includes("httpRequest.request"))) {
    throw new Error("installed materials did not attach ArkTS network request validation review to the representative call");
  }
  if (!arktsMaterials.androidValidationTasks.some((item) => item.category === "network_request" &&
      item.targetName === "httpRequest.request" &&
      item.sourceLanguage === "arkts" &&
      (item.requiredSignals || []).includes("network_response_handling") &&
      (item.requiredSignals || []).includes("network_device_matrix_evidence") &&
      item.evidence &&
      String(item.evidence.excerpt || "").includes("httpRequest.request"))) {
    throw new Error("installed materials did not generate ArkTS network request validation task");
  }
  const arktsNetworkGapMaterials = parseJson(
    runInstalled(installedBin, ["materials", arktsNetworkPermissionGapSample, "--json"], consumer).stdout,
    "materials ArkTS network permission-gap sample --json"
  );
  if (!Array.isArray(arktsNetworkGapMaterials.networkRequestSignals) ||
      !arktsNetworkGapMaterials.networkRequestSignals.some((item) => item.sourceLanguage === "arkts" &&
        item.permissionReview &&
        item.permissionReview.status === "missing" &&
        (item.permissionReview.missingPermissions || []).includes("ohos.permission.INTERNET"))) {
    throw new Error("installed materials did not expose ArkTS network INTERNET permission review gaps");
  }
  const arktsDeviceRows = (arktsMaterials.androidDeviceCapabilitySignals || []).filter((item) => item.sourceLanguage === "arkts");
  if (!arktsDeviceRows.some((item) => item.kind === "arkts_api" &&
      item.arktsApiUsage &&
      String(item.arktsApiUsage.symbol || "") === "ble.startBLEScan") ||
      !arktsDeviceRows.some((item) => item.kind === "arkts_api" &&
        item.arktsApiUsage &&
        String(item.arktsApiUsage.symbol || "") === "nfc.getNfcTagInfo") ||
      !arktsDeviceRows.some((item) => item.kind === "arkts_api" &&
        item.arktsApiUsage &&
        String(item.arktsApiUsage.symbol || "") === "scanBarcode")) {
    throw new Error("installed materials did not expose ArkTS device capability handoff rows");
  }
  if (!arktsDeviceRows.some((item) => item.validationReview &&
      item.validationReview.issues.some((issue) => issue.sourceLanguage === "arkts" &&
        issue.arktsApiUsage &&
        (issue.requiredSignals || []).includes("device_matrix_test_evidence")) &&
      item.evidence &&
      String(item.evidence.excerpt || "").includes("@ohos.bluetooth.ble"))) {
    throw new Error("installed materials did not attach ArkTS device capability validation review to the representative call");
  }
  if (!arktsMaterials.androidValidationTasks.some((item) => item.category === "device_capability" &&
      item.sourceLanguage === "arkts" &&
      (item.requiredSignals || []).includes("permission_state_handling") &&
      (item.requiredSignals || []).includes("hardware_state_fallback") &&
      (item.requiredSignals || []).includes("device_matrix_test_evidence") &&
      item.evidence &&
      String(item.evidence.excerpt || "").includes("@ohos.bluetooth.ble"))) {
    throw new Error("installed materials did not generate ArkTS device capability validation task");
  }
  const arktsIapChecklist = (arktsMaterials.commercialChecklist || []).find((item) => item.id === "iap-readiness");
  if (!arktsIapChecklist ||
      arktsIapChecklist.riskKind !== "arkts_iap_api" ||
      arktsIapChecklist.sourceLanguage !== "arkts" ||
      !Array.isArray(arktsIapChecklist.arktsApiUsages) ||
      !arktsIapChecklist.arktsApiUsages.some((usage) => usage.module === "@kit.IAPKit") ||
      !arktsIapChecklist.validationReview ||
      !arktsIapChecklist.validationReview.issues.some((issue) => issue.sourceLanguage === "arkts" &&
        issue.arktsApiUsage &&
        String(issue.arktsApiUsage.symbol || "") === "iap.createPurchase" &&
        (issue.requiredSignals || []).includes("iap_matrix_test_evidence"))) {
    throw new Error("installed materials did not expose ArkTS IAP handoff checklist");
  }
  if (!arktsMaterials.androidValidationTasks.some((item) => item.category === "iap" &&
      item.targetName === "iap.createPurchase" &&
      item.sourceLanguage === "arkts" &&
      (item.requiredSignals || []).includes("purchase_result_handling") &&
      (item.requiredSignals || []).includes("server_verification") &&
      (item.requiredSignals || []).includes("iap_matrix_test_evidence") &&
      item.evidence &&
      String(item.evidence.excerpt || "").includes("createPurchase"))) {
    throw new Error("installed materials did not generate ArkTS IAP validation task");
  }
  const arktsNotificationRows = (arktsMaterials.androidNotificationSignals || []).filter((item) => item.sourceLanguage === "arkts");
  if (!arktsNotificationRows.some((item) => item.kind === "arkts_api" &&
      item.arktsApiUsage &&
      String(item.arktsApiUsage.symbol || "").includes("notificationManager."))) {
    throw new Error("installed materials did not expose ArkTS notification handoff row");
  }
  if (!arktsNotificationRows.some((item) => item.validationReview &&
      item.validationReview.issues.some((issue) => issue.sourceLanguage === "arkts" &&
        issue.arktsApiUsage &&
        String(issue.arktsApiUsage.symbol || "").includes("notificationManager.") &&
        (issue.requiredSignals || []).includes("notification_push_matrix_evidence")) &&
      item.evidence &&
      String(item.evidence.excerpt || "").includes("requestEnableNotification"))) {
    throw new Error("installed materials did not attach ArkTS notification validation review to the representative call");
  }
  if (!arktsMaterials.androidValidationTasks.some((item) => item.category === "notification_push" &&
      (item.requiredSignals || []).includes("notification_push_matrix_evidence") &&
      item.evidence &&
      String(item.evidence.excerpt || "").includes("requestEnableNotification"))) {
    throw new Error("installed materials did not generate ArkTS notification validation task");
  }

  const flutterScan = parseJson(
    runInstalled(installedBin, ["scan", flutterSample, "--json"], consumer).stdout,
    "scan Flutter hybrid sample --json"
  );
  if (!flutterScan.scan ||
      !Array.isArray(flutterScan.scan.stacks) ||
      !flutterScan.scan.stacks.includes("Flutter") ||
      !Array.isArray(flutterScan.scan.flutter?.dependencies) ||
      flutterScan.scan.flutter.dependencies.length !== 5 ||
      flutterScan.scan.flutter.dependencies.some((item) => item.name === "flutter" || item.name === "sdk")) {
    throw new Error("installed scan did not classify the Flutter hybrid sample from local project files");
  }
  if (!flutterScan.scan.capabilities.includes("WebView") ||
      !flutterScan.scan.capabilities.includes("IAP/订阅") ||
      !flutterScan.scan.capabilities.includes("推送")) {
    throw new Error("installed scan did not expose Flutter plugin-derived capabilities");
  }
  if (!flutterScan.scan.flutter.channelUsages.some((item) => item.type === "method_channel" && item.channelName === "samples.payment/channel") ||
      !flutterScan.scan.flutter.channelUsages.some((item) => item.type === "event_channel" && item.channelName === "samples.push/events") ||
      !flutterScan.scan.flutter.channelUsages.some((item) => item.type === "basic_message_channel" && item.channelName === "samples.diagnostics/basic") ||
      !flutterScan.scan.flutter.channelUsages.some((item) => item.type === "platform_view" && item.viewType === "samples/native/webview")) {
    throw new Error("installed scan did not inventory Flutter platform channel usages");
  }
  if (flutterScan.scan.flutter.channelApiUsages.length !== 3 ||
      !flutterScan.scan.flutter.channelApiUsages.some((item) => item.channelType === "method_channel" && item.channelName === "samples.payment/channel" && item.apiKind === "method_invocation" && item.methodName === "startPayment") ||
      !flutterScan.scan.flutter.channelApiUsages.some((item) => item.channelType === "event_channel" && item.channelName === "samples.push/events" && item.apiKind === "event_subscription") ||
      !flutterScan.scan.flutter.channelApiUsages.some((item) => item.channelType === "basic_message_channel" && item.channelName === "samples.diagnostics/basic" && item.apiKind === "basic_message_send" && item.messageName === "cold_start")) {
    throw new Error("installed scan did not expose Flutter Dart channel API surface");
  }
  if (!flutterScan.scan.flutter.ohosImplementations.some((item) => item.kind === "flutter_ohos_dependency" && item.file.endsWith("PaymentPlugin.ets")) ||
      !flutterScan.scan.flutter.ohosImplementations.some((item) => item.kind === "method_channel_implementation" && item.channelName === "samples.payment/channel" && item.file.endsWith("PaymentPlugin.ets")) ||
      !flutterScan.scan.flutter.ohosImplementations.some((item) => item.kind === "ohos_plugin_bridge" && item.file.endsWith("PaymentPlugin.ets"))) {
    throw new Error("installed scan did not read root-level ohos Flutter plugin implementation evidence");
  }
  if (flutterScan.scan.flutter.ohosApiHandlers.length !== 3 ||
      !flutterScan.scan.flutter.ohosApiHandlers.some((item) => item.channelType === "method_channel" && item.channelName === "samples.payment/channel" && item.apiKind === "method_handler" && item.methodName === "startPayment" && item.handlerSignal === "method_guard") ||
      !flutterScan.scan.flutter.ohosApiHandlers.some((item) => item.handlerSignal === "result_success" && item.methodName === "startPayment") ||
      !flutterScan.scan.flutter.ohosApiHandlers.some((item) => item.handlerSignal === "result_not_implemented")) {
    throw new Error("installed scan did not expose Flutter OHOS channel API handler surface");
  }
  if (!flutterScan.scan.flutter.pluginRegistrationSignals.some((item) => item.signal === "register_with_entrypoint" && item.file.endsWith("PaymentPlugin.ets")) ||
      !flutterScan.scan.flutter.pluginRegistrationSignals.some((item) => item.signal === "registrar_messenger_binding" && item.file.endsWith("PaymentPlugin.ets")) ||
      !flutterScan.scan.flutter.pluginRegistrationSignals.some((item) => item.signal === "method_call_handler" && item.file.endsWith("PaymentPlugin.ets")) ||
      flutterScan.scan.flutter.targetDeviceEvidence.length !== 0) {
    throw new Error("installed scan did not expose Flutter OHOS registration signals and target-device evidence gaps");
  }
  if (!flutterScan.findings.some((finding) => finding.ruleId === "flutter.platform_channel_inventory" &&
      finding.evidence.some((item) => item.kind === "flutter.channel_usage" && item.details.type === "method_channel" && item.details.channelName === "samples.payment/channel") &&
      finding.evidence.some((item) => item.kind === "flutter.ohos_implementation" && item.details.kind === "flutter_ohos_dependency"))) {
    throw new Error("installed scan did not preserve Flutter platform channel inventory finding evidence");
  }

  const flutterMaterials = parseJson(
    runInstalled(installedBin, ["materials", flutterSample, "--json"], consumer).stdout,
    "materials Flutter hybrid sample --json"
  );
  if (!flutterMaterials.summary ||
      flutterMaterials.summary.flutterDependencyCount !== 5 ||
      flutterMaterials.summary.flutterChannelUsageCount !== 4 ||
      flutterMaterials.summary.flutterChannelApiUsageCount !== 3 ||
      flutterMaterials.summary.flutterPlatformViewCount !== 1 ||
      flutterMaterials.summary.flutterOhosImplementationCount !== 5 ||
      flutterMaterials.summary.flutterOhosApiHandlerCount !== 3 ||
      flutterMaterials.summary.flutterPluginRegistrationSignalCount !== 3 ||
      flutterMaterials.summary.flutterTargetDeviceEvidenceCount !== 0 ||
      flutterMaterials.summary.flutterChannelContractCount !== 4 ||
      flutterMaterials.summary.flutterChannelContractReadyCount !== 1 ||
      flutterMaterials.summary.flutterChannelContractGapCount !== 3 ||
      flutterMaterials.summary.flutterChannelRegistrationReadyCount !== 1 ||
      flutterMaterials.summary.flutterChannelRegistrationGapCount !== 3 ||
      flutterMaterials.summary.flutterTargetDeviceEvidenceReadyCount !== 0 ||
      flutterMaterials.summary.flutterTargetDeviceEvidenceGapCount !== 4 ||
      flutterMaterials.summary.flutterApiSurfaceReadyCount !== 1 ||
      flutterMaterials.summary.flutterApiSurfaceGapCount !== 2 ||
      flutterMaterials.summary.flutterApiSurfaceReviewHintCount !== 4 ||
      flutterMaterials.summary.flutterApiSurfaceCapabilityHintCount !== 5 ||
      flutterMaterials.summary.flutterApiSurfacePrivacyTopicHintCount !== 6 ||
      flutterMaterials.summary.flutterApiSurfaceReviewRequiredCount !== FLUTTER_API_SURFACE_REVIEW_REQUIRED_COUNT ||
      flutterMaterials.summary.flutterApiSurfaceReviewClosedCount !== 0 ||
      flutterMaterials.summary.flutterApiSurfaceReviewOpenCount !== 0 ||
      flutterMaterials.summary.flutterApiSurfaceReviewMissingCount !== 0 ||
      flutterMaterials.summary.flutterApiSurfaceReviewReadinessItemCount !== 0 ||
      flutterMaterials.summary.flutterApiSurfaceReviewGateOk !== true ||
      flutterMaterials.summary.flutterMigrationTaskCount !== FLUTTER_MIGRATION_TASK_COUNT ||
      flutterMaterials.summary.flutterMigrationGapTaskCount !== FLUTTER_MIGRATION_GAP_TASK_COUNT ||
      flutterMaterials.summary.flutterMigrationReadyTaskCount !== FLUTTER_MIGRATION_READY_TASK_COUNT) {
    throw new Error("installed materials did not summarize Flutter plugin/channel migration tasks");
  }
  if (!flutterMaterials.flutterMigration.channelContracts.some((item) => item.contractId === "flutter-channel-contract:method_channel:samples-payment-channel" && item.implementationReady === true && item.ohosImplementationCount === 1 && item.registrationReady === true && item.registrationSignals.includes("method_call_handler") && item.targetDeviceEvidenceReady === false && item.apiSurfaceReady === true && item.apiSurfaceState === "api_surface_matched" && item.apiSurfaceReviewState === "review_hints_found" && item.apiSurfaceCapabilityHints.includes("支付") && item.apiSurfacePrivacyTopicHints.includes("payment") && item.dartApiSurfaceCount === 1 && item.ohosApiSurfaceCount === 3) ||
      !flutterMaterials.flutterMigration.channelContracts.some((item) => item.channelType === "event_channel" && item.contractState === "missing_ohos_implementation" && item.registrationState === "missing_ohos_implementation" && item.apiSurfaceState === "missing_ohos_api_surface" && item.apiSurfaceCapabilityHints.includes("推送") && item.apiSurfacePrivacyTopicHints.includes("push")) ||
      !flutterMaterials.flutterMigration.channelContracts.some((item) => item.channelType === "basic_message_channel" && item.apiSurfaceCapabilityHints.includes("统计/埋点") && item.apiSurfacePrivacyTopicHints.includes("analytics")) ||
      !flutterMaterials.flutterMigration.migrationTasks.some((item) => item.taskId === "flutter-channel:method_channel:samples-payment-channel" && item.status === "ready_for_validation" && item.ohosEvidence.length === 1 && item.channelContractId === "flutter-channel-contract:method_channel:samples-payment-channel" && item.channelRegistrationReady === true && item.targetDeviceEvidenceReady === false && item.apiSurfaceReady === true && item.apiSurfaceReviewState === "review_hints_found" && item.apiSurfacePrivacyTopicHints.includes("payment") && item.dartApiSurfaceRefs[0].includes("main.dart:24")) ||
      !flutterMaterials.flutterMigration.migrationTasks.some((item) => item.taskType === "event_channel" && item.status === "needs_ohos_mapping" && item.priority === "P0") ||
      !flutterMaterials.flutterMigration.migrationTasks.some((item) => item.taskType === "basic_message_channel" && item.channelName === "samples.diagnostics/basic" && item.status === "needs_ohos_mapping") ||
      !flutterMaterials.flutterMigration.migrationTasks.some((item) => item.taskType === "platform_view" && item.sourceKey === "samples/native/webview" && item.status === "needs_ohos_mapping")) {
    throw new Error("installed materials did not expose Flutter channel/platform-view migration actions");
  }
  const flutterMigrationTasksJsonlPath = path.join(consumer, "flutter-migration-tasks.jsonl");
  const flutterMigrationTasksCsvPath = path.join(consumer, "flutter-migration-tasks.csv");
  const flutterChannelContractsJsonlPath = path.join(consumer, "flutter-channel-contracts.jsonl");
  const flutterChannelContractsCsvPath = path.join(consumer, "flutter-channel-contracts.csv");
  const flutterApiSurfaceReviewTemplatePath = path.join(consumer, "flutter-api-surface-review-template.json");
  const flutterApiSurfaceReviewPath = path.join(consumer, "flutter-api-surface-review.json");
  const flutterApiSurfaceReviewReadinessJsonlPath = path.join(consumer, "flutter-api-surface-review-readiness.jsonl");
  const flutterApiSurfaceReviewReadinessCsvPath = path.join(consumer, "flutter-api-surface-review-readiness.csv");
  runInstalled(installedBin, ["materials", flutterSample, "--format", "flutter-migration-tasks-jsonl", "--out", flutterMigrationTasksJsonlPath], consumer);
  const flutterMigrationTaskRows = fs.readFileSync(flutterMigrationTasksJsonlPath, "utf-8").trim().split(/\r?\n/).map((line) => parseJson(line, "Flutter migration task JSONL row"));
  if (flutterMigrationTaskRows.length !== FLUTTER_MIGRATION_TASK_COUNT ||
      !flutterMigrationTaskRows.every((row) => row.recordType === "flutter_migration_task" && row.schemaVersion === "flutter-migration-task.v1" && row.offline === true && row.authRequired === false && row.writeback === false) ||
      !flutterMigrationTaskRows.some((row) => row.taskId === "flutter-channel:method_channel:samples-payment-channel" && row.status === "ready_for_validation" && row.ohosEvidenceCount === 1 && row.channelRegistrationReady === true && row.targetDeviceEvidenceReady === false && row.apiSurfaceReady === true && row.apiSurfaceState === "api_surface_matched" && row.apiSurfaceReviewState === "review_hints_found" && row.apiSurfaceCapabilityHints.includes("支付") && row.apiSurfacePrivacyTopicHints.includes("payment") && row.dartApiSurfaceRefs[0].includes("main.dart:24")) ||
      !flutterMigrationTaskRows.some((row) => row.taskType === "platform_view" && row.viewType === "samples/native/webview" && row.status === "needs_ohos_mapping")) {
    throw new Error("installed materials Flutter task JSONL export did not contain stable local handoff rows");
  }
  runInstalled(installedBin, ["materials", flutterSample, "--format", "flutter-migration-tasks-csv", "--out", flutterMigrationTasksCsvPath], consumer);
  const flutterMigrationTasksCsvContent = fs.readFileSync(flutterMigrationTasksCsvPath, "utf-8");
  if (!flutterMigrationTasksCsvContent.startsWith("recordType,schemaVersion,generatedAt,tool,version,projectPath,offline,authRequired,writeback,rank,taskId,") ||
      !flutterMigrationTasksCsvContent.includes("flutter-channel:method_channel:samples-payment-channel") ||
      !flutterMigrationTasksCsvContent.includes("ready_for_validation") ||
      !flutterMigrationTasksCsvContent.includes("samples/native/webview") ||
      !flutterMigrationTasksCsvContent.includes("review_hints_found") ||
      !flutterMigrationTasksCsvContent.includes("payment")) {
    throw new Error("installed materials Flutter task CSV export did not contain stable handoff columns");
  }
  runInstalled(installedBin, ["materials", flutterSample, "--format", "flutter-channel-contracts-jsonl", "--out", flutterChannelContractsJsonlPath], consumer);
  const flutterChannelContractRows = fs.readFileSync(flutterChannelContractsJsonlPath, "utf-8").trim().split(/\r?\n/).map((line) => parseJson(line, "Flutter channel contract JSONL row"));
  if (flutterChannelContractRows.length !== 4 ||
      !flutterChannelContractRows.every((row) => row.recordType === "flutter_channel_contract" && row.schemaVersion === "flutter-channel-contract.v1" && row.offline === true && row.authRequired === false && row.writeback === false) ||
      !flutterChannelContractRows.some((row) => row.contractId === "flutter-channel-contract:method_channel:samples-payment-channel" && row.implementationReady === true && row.ohosImplementationCount === 1 && row.registrationReady === true && row.registrationSignals.includes("register_with_entrypoint") && row.registrationSignals.includes("method_call_handler") && row.targetDeviceEvidenceReady === false && row.apiSurfaceReady === true && row.apiSurfaceState === "api_surface_matched" && row.apiSurfaceReviewState === "review_hints_found" && row.apiSurfaceCapabilityHints.includes("支付") && row.apiSurfacePrivacyTopicHints.includes("iap") && row.dartApiSurfaceCount === 1 && row.ohosApiSurfaceCount === 3) ||
      !flutterChannelContractRows.some((row) => row.channelType === "event_channel" && row.contractState === "missing_ohos_implementation" && row.apiSurfaceCapabilityHints.includes("推送") && row.apiSurfacePrivacyTopicHints.includes("push"))) {
    throw new Error("installed materials Flutter channel contract JSONL export did not contain stable local contract rows");
  }
  runInstalled(installedBin, ["materials", flutterSample, "--format", "flutter-channel-contracts-csv", "--out", flutterChannelContractsCsvPath], consumer);
  const flutterChannelContractsCsvContent = fs.readFileSync(flutterChannelContractsCsvPath, "utf-8");
  if (!flutterChannelContractsCsvContent.startsWith("recordType,schemaVersion,generatedAt,tool,version,projectPath,offline,authRequired,writeback,rank,contractId,") ||
      !flutterChannelContractsCsvContent.includes("implementation_evidence_found") ||
      !flutterChannelContractsCsvContent.includes("missing_ohos_implementation") ||
      !flutterChannelContractsCsvContent.includes("registration_signals_found") ||
      !flutterChannelContractsCsvContent.includes("missing_target_device_evidence") ||
      !flutterChannelContractsCsvContent.includes("api_surface_matched") ||
      !flutterChannelContractsCsvContent.includes("missing_ohos_api_surface") ||
      !flutterChannelContractsCsvContent.includes("review_hints_found") ||
      !flutterChannelContractsCsvContent.includes("analytics")) {
    throw new Error("installed materials Flutter channel contract CSV export did not contain stable contract columns");
  }
  runInstalled(installedBin, ["materials", flutterSample, "--flutter-api-surface-review-template", "--out", flutterApiSurfaceReviewTemplatePath], consumer);
  const flutterApiSurfaceReviewTemplate = parseJson(
    fs.readFileSync(flutterApiSurfaceReviewTemplatePath, "utf-8"),
    "Flutter API surface review template"
  );
  if (flutterApiSurfaceReviewTemplate.schemaVersion !== "flutter-api-surface-review.v1" ||
      flutterApiSurfaceReviewTemplate.projectPath !== flutterSample ||
      flutterApiSurfaceReviewTemplate.reviewCount !== FLUTTER_API_SURFACE_REVIEW_REQUIRED_COUNT ||
      Object.keys(flutterApiSurfaceReviewTemplate.reviews || {}).length !== FLUTTER_API_SURFACE_REVIEW_REQUIRED_COUNT ||
      !Object.values(flutterApiSurfaceReviewTemplate.reviews || {}).every((item) => item.reviewer === "TODO_REVIEWER" && item.permissionConclusion === "TODO_PERMISSION_CONCLUSION" && item.privacyConclusion === "TODO_PRIVACY_CONCLUSION")) {
    throw new Error("installed Flutter API surface review template did not contain TODO placeholders for every hinted contract");
  }
  const flutterApiSurfaceMissingGate = runInstalledRaw(
    installedBin,
    ["materials", flutterSample, "--json", "--fail-on-flutter-api-surface-review-gaps"],
    consumer
  );
  if (flutterApiSurfaceMissingGate.status !== 2) {
    throw new Error(`installed Flutter API surface review gate expected exit 2 without review file, got ${flutterApiSurfaceMissingGate.status}`);
  }
  const flutterApiSurfaceMissingGatePayload = parseJson(
    flutterApiSurfaceMissingGate.stdout,
    "materials Flutter API surface review missing gate"
  );
  if (!flutterApiSurfaceMissingGatePayload.flutterApiSurfaceReviewGate ||
      flutterApiSurfaceMissingGatePayload.flutterApiSurfaceReviewGate.missingReviewPath !== true ||
      flutterApiSurfaceMissingGatePayload.flutterApiSurfaceReviewGate.failedReviewCount !== FLUTTER_API_SURFACE_REVIEW_REQUIRED_COUNT ||
      flutterApiSurfaceMissingGatePayload.flutterApiSurfaceReviewGate.openReviewIds.length !== FLUTTER_API_SURFACE_REVIEW_REQUIRED_COUNT) {
    throw new Error("installed Flutter API surface review gate did not report missing review file");
  }
  const readyFlutterApiSurfaceReview = JSON.parse(JSON.stringify(flutterApiSurfaceReviewTemplate));
  Object.entries(readyFlutterApiSurfaceReview.reviews).forEach(([contractId, metadata], index) => {
    metadata.status = "done";
    metadata.result = "passed";
    metadata.reviewer = `flutter-privacy-reviewer-${index + 1}`;
    metadata.evidenceRefs = [`docs/flutter-api-surface-review-${index + 1}.md#L1`];
    metadata.permissionConclusion = `permission conclusion for ${contractId}`;
    metadata.privacyConclusion = `privacy conclusion for ${contractId}`;
    metadata.thirdPartySdkConclusion = `third-party SDK conclusion for ${contractId}`;
    metadata.storeMaterialConclusion = `store material conclusion for ${contractId}`;
    metadata.notes = `ready Flutter API surface review for ${contractId}`;
  });
  fs.writeFileSync(flutterApiSurfaceReviewPath, JSON.stringify(readyFlutterApiSurfaceReview, null, 2), "utf-8");
  const flutterApiSurfaceReadyGate = parseJson(
    runInstalled(installedBin, ["materials", flutterSample, "--json", "--flutter-api-surface-review", flutterApiSurfaceReviewPath, "--fail-on-flutter-api-surface-review-gaps"], consumer).stdout,
    "materials Flutter API surface review ready gate"
  );
  if (!flutterApiSurfaceReadyGate.flutterApiSurfaceReviewGate ||
      flutterApiSurfaceReadyGate.flutterApiSurfaceReviewGate.ok !== true ||
      flutterApiSurfaceReadyGate.summary.flutterApiSurfaceReviewClosedCount !== FLUTTER_API_SURFACE_REVIEW_REQUIRED_COUNT ||
      flutterApiSurfaceReadyGate.flutterApiSurfaceReviewGate.failedReviewCount !== 0 ||
      !flutterApiSurfaceReadyGate.flutterMigration.channelContracts.some((item) => item.contractId === "flutter-channel-contract:method_channel:samples-payment-channel" && item.apiSurfaceReviewClosure && item.apiSurfaceReviewClosure.closureReady === true)) {
    throw new Error("installed Flutter API surface review gate did not pass fully ready metadata");
  }
  const flutterApiSurfaceReviewIds = Object.keys(flutterApiSurfaceReviewTemplate.reviews);
  const firstFlutterApiSurfaceReviewId = flutterApiSurfaceReviewIds[0];
  const secondFlutterApiSurfaceReviewId = flutterApiSurfaceReviewIds[1];
  const partialFlutterApiSurfaceReview = {
    schemaVersion: "flutter-api-surface-review.v1",
    projectPath: flutterApiSurfaceReviewTemplate.projectPath,
    reviews: {
      [firstFlutterApiSurfaceReviewId]: {
        status: "done",
        result: "passed",
        reviewer: "flutter-privacy-lead",
        evidenceRefs: ["docs/flutter-api-surface-review.md#L1"],
        permissionConclusion: "permission mapping accepted",
        privacyConclusion: "privacy material accepted",
        thirdPartySdkConclusion: "third-party SDK disclosure accepted",
        storeMaterialConclusion: "store material accepted",
        notes: "first API surface review closed"
      },
      [secondFlutterApiSurfaceReviewId]: {
        status: "blocked",
        result: "blocked",
        reviewer: "flutter-privacy-lead",
        evidenceRefs: ["docs/flutter-api-surface-review.md#L2"],
        permissionConclusion: "permission mapping blocked",
        privacyConclusion: "privacy material blocked",
        notes: "blocked by missing privacy copy"
      },
      "flutter-channel-contract:stale:review": {
        status: "done",
        result: "passed",
        reviewer: "old-flutter-privacy",
        evidenceRefs: ["docs/flutter-api-surface-review.md#L3"],
        permissionConclusion: "stale permission conclusion",
        privacyConclusion: "stale privacy conclusion",
        notes: "stale API surface review"
      }
    }
  };
  const flutterApiSurfaceReviewPartialPath = path.join(consumer, "flutter-api-surface-review-partial.json");
  fs.writeFileSync(flutterApiSurfaceReviewPartialPath, JSON.stringify(partialFlutterApiSurfaceReview, null, 2), "utf-8");
  const flutterApiSurfacePartialReport = parseJson(
    runInstalled(installedBin, ["materials", flutterSample, "--json", "--flutter-api-surface-review", flutterApiSurfaceReviewPartialPath], consumer).stdout,
    "materials Flutter API surface review partial --json"
  );
  if (flutterApiSurfacePartialReport.summary.flutterApiSurfaceReviewClosedCount !== 1 ||
      flutterApiSurfacePartialReport.summary.flutterApiSurfaceReviewOpenCount !== FLUTTER_API_SURFACE_REVIEW_REQUIRED_COUNT - 1 ||
      flutterApiSurfacePartialReport.summary.flutterApiSurfaceReviewMissingCount !== FLUTTER_API_SURFACE_REVIEW_REQUIRED_COUNT - 2 ||
      flutterApiSurfacePartialReport.summary.flutterApiSurfaceReviewBlockedCount !== 1 ||
      flutterApiSurfacePartialReport.summary.flutterApiSurfaceReviewStaleCount !== 1 ||
      !flutterApiSurfacePartialReport.flutterApiSurfaceReviewReadinessItems.some((item) => item.type === "blocked_api_surface_review" && item.contractId === secondFlutterApiSurfaceReviewId) ||
      !flutterApiSurfacePartialReport.flutterApiSurfaceReviewReadinessItems.some((item) => item.type === "stale_api_surface_review_mapping" && item.contractId === "flutter-channel-contract:stale:review")) {
    throw new Error("installed materials did not expose partial/stale Flutter API surface review gaps");
  }
  const flutterApiSurfacePartialGate = runInstalledRaw(
    installedBin,
    ["materials", flutterSample, "--json", "--flutter-api-surface-review", flutterApiSurfaceReviewPartialPath, "--fail-on-flutter-api-surface-review-gaps"],
    consumer
  );
  if (flutterApiSurfacePartialGate.status !== 2) {
    throw new Error(`installed Flutter API surface review gate expected exit 2 for partial review, got ${flutterApiSurfacePartialGate.status}`);
  }
  const flutterApiSurfacePartialGatePayload = parseJson(
    flutterApiSurfacePartialGate.stdout,
    "materials Flutter API surface review partial gate"
  );
  assertArrayLength(flutterApiSurfacePartialGatePayload.flutterApiSurfaceReviewGate.openReviewIds, FLUTTER_API_SURFACE_REVIEW_REQUIRED_COUNT - 1, "Flutter API surface partial gate openReviewIds");
  assertArrayLength(flutterApiSurfacePartialGatePayload.flutterApiSurfaceReviewGate.missingReviewIds, FLUTTER_API_SURFACE_REVIEW_REQUIRED_COUNT - 2, "Flutter API surface partial gate missingReviewIds");
  assertArrayLength(flutterApiSurfacePartialGatePayload.flutterApiSurfaceReviewGate.blockedReviewIds, 1, "Flutter API surface partial gate blockedReviewIds");
  assertArrayLength(flutterApiSurfacePartialGatePayload.flutterApiSurfaceReviewGate.staleReviewIds, 1, "Flutter API surface partial gate staleReviewIds");

  runInstalled(installedBin, ["materials", flutterSample, "--format", "flutter-api-surface-review-readiness-jsonl", "--flutter-api-surface-review", flutterApiSurfaceReviewPartialPath, "--out", flutterApiSurfaceReviewReadinessJsonlPath], consumer);
  const flutterApiSurfaceReviewRows = fs.readFileSync(flutterApiSurfaceReviewReadinessJsonlPath, "utf-8").trim().split(/\r?\n/).map((line) => parseJson(line, "Flutter API surface review readiness JSONL row"));
  if (flutterApiSurfaceReviewRows.length !== FLUTTER_API_SURFACE_REVIEW_REQUIRED_COUNT ||
      !flutterApiSurfaceReviewRows.every((row) => row.recordType === "flutter_api_surface_review_readiness_item" && row.schemaVersion === "flutter-api-surface-review-readiness.v1" && row.offline === true && row.authRequired === false && row.writeback === false) ||
      !flutterApiSurfaceReviewRows.some((row) => row.type === "blocked_api_surface_review" && row.contractId === secondFlutterApiSurfaceReviewId && row.reviewBlocked === true) ||
      !flutterApiSurfaceReviewRows.some((row) => row.type === "stale_api_surface_review_mapping" && row.contractId === "flutter-channel-contract:stale:review")) {
    throw new Error("installed Flutter API surface review readiness JSONL did not preserve blocked/stale gaps");
  }
  runInstalled(installedBin, ["materials", flutterSample, "--format", "flutter-api-surface-review-readiness-csv", "--flutter-api-surface-review", flutterApiSurfaceReviewPartialPath, "--out", flutterApiSurfaceReviewReadinessCsvPath], consumer);
  const flutterApiSurfaceReviewCsvContent = fs.readFileSync(flutterApiSurfaceReviewReadinessCsvPath, "utf-8");
  if (!flutterApiSurfaceReviewCsvContent.startsWith("recordType,schemaVersion,generatedAt,tool,version,projectPath,reviewPath,offline,authRequired,writeback,") ||
      !flutterApiSurfaceReviewCsvContent.includes("blocked_api_surface_review") ||
      !flutterApiSurfaceReviewCsvContent.includes("stale_api_surface_review_mapping")) {
    throw new Error("installed Flutter API surface review readiness CSV did not contain stable handoff columns");
  }

  const flutterEvidenceSample = path.join(consumer, "flutter-target-evidence");
  fs.cpSync(flutterSample, flutterEvidenceSample, { recursive: true });
  const flutterEvidenceDocs = path.join(flutterEvidenceSample, "docs");
  fs.mkdirSync(flutterEvidenceDocs, { recursive: true });
  fs.writeFileSync(
    path.join(flutterEvidenceDocs, "flutter-channel-target-device-matrix.md"),
    [
      "# Flutter Channel Target Device Matrix",
      "",
      "- Flutter MethodChannel \"samples.payment/channel\" HarmonyOS target device Mate 60: success and failure/cancel paths recorded.",
      "- Flutter PlatformView viewType: \"samples/native/webview\" HarmonyOS 目标真机 lifecycle destroy path recorded."
    ].join("\n")
  );
  const flutterEvidenceScan = parseJson(
    runInstalled(installedBin, ["scan", flutterEvidenceSample, "--json"], consumer).stdout,
    "scan Flutter target-device evidence sample --json"
  );
  if (flutterEvidenceScan.scan.flutter.targetDeviceEvidence.length !== 2 ||
      !flutterEvidenceScan.scan.flutter.targetDeviceEvidence.some((item) => item.channelName === "samples.payment/channel" && item.signal === "failure_path_device_evidence") ||
      !flutterEvidenceScan.scan.flutter.targetDeviceEvidence.some((item) => item.viewType === "samples/native/webview" && item.signal === "lifecycle_device_evidence")) {
    throw new Error("installed scan did not read Flutter target-device evidence from local project documents");
  }
  const flutterEvidenceMaterials = parseJson(
    runInstalled(installedBin, ["materials", flutterEvidenceSample, "--json"], consumer).stdout,
    "materials Flutter target-device evidence sample --json"
  );
  if (flutterEvidenceMaterials.summary.flutterTargetDeviceEvidenceCount !== 2 ||
      flutterEvidenceMaterials.summary.flutterTargetDeviceEvidenceReadyCount !== 2 ||
      !flutterEvidenceMaterials.flutterMigration.channelContracts.some((row) => row.channelName === "samples.payment/channel" && row.targetDeviceEvidenceReady === true && row.targetDeviceEvidenceCount === 1) ||
      !flutterEvidenceMaterials.flutterMigration.channelContracts.some((row) => row.viewType === "samples/native/webview" && row.targetDeviceEvidenceReady === true && row.targetDeviceEvidenceCount === 1)) {
    throw new Error("installed materials did not attach Flutter target-device evidence to channel contracts");
  }
  const flutterTaskOwnersTemplatePath = path.join(consumer, "flutter-task-owners-template.json");
  const flutterTaskOwnersPath = path.join(consumer, "flutter-task-owners.json");
  const flutterTaskOwnerReadinessJsonlPath = path.join(consumer, "flutter-task-owner-readiness.jsonl");
  const flutterTaskOwnerReadinessCsvPath = path.join(consumer, "flutter-task-owner-readiness.csv");
  const flutterTaskEvidenceTemplatePath = path.join(consumer, "flutter-task-evidence-template.json");
  const flutterTaskEvidencePath = path.join(consumer, "flutter-task-evidence.json");
  const flutterTaskEvidenceReadinessJsonlPath = path.join(consumer, "flutter-task-evidence-readiness.jsonl");
  const flutterTaskEvidenceReadinessCsvPath = path.join(consumer, "flutter-task-evidence-readiness.csv");
  const flutterTaskReadinessJsonlPath = path.join(consumer, "flutter-task-readiness.jsonl");
  const flutterTaskReadinessCsvPath = path.join(consumer, "flutter-task-readiness.csv");
  runInstalled(installedBin, ["materials", flutterSample, "--flutter-task-owners-template", "--out", flutterTaskOwnersTemplatePath], consumer);
  const flutterTaskOwnersTemplate = parseJson(
    fs.readFileSync(flutterTaskOwnersTemplatePath, "utf-8"),
    "Flutter task owners template"
  );
  if (flutterTaskOwnersTemplate.schemaVersion !== "flutter-task-owners.v1" ||
      flutterTaskOwnersTemplate.projectPath !== flutterSample ||
      flutterTaskOwnersTemplate.taskCount !== FLUTTER_MIGRATION_TASK_COUNT ||
      Object.keys(flutterTaskOwnersTemplate.tasks || {}).length !== FLUTTER_MIGRATION_TASK_COUNT ||
      !Object.values(flutterTaskOwnersTemplate.tasks || {}).every((item) => item.owner === "TODO_OWNER" && item.team === "TODO_TEAM")) {
    throw new Error("installed Flutter task owners template did not contain TODO placeholders for every Flutter migration task");
  }
  const flutterTaskOwnersTemplateReport = parseJson(
    runInstalled(installedBin, ["materials", flutterSample, "--json", "--flutter-task-owners", flutterTaskOwnersTemplatePath], consumer).stdout,
    "materials Flutter task owners template --json"
  );
  if (flutterTaskOwnersTemplateReport.summary.flutterAssignedTaskCount !== 0 ||
      flutterTaskOwnersTemplateReport.summary.flutterUnassignedTaskCount !== FLUTTER_MIGRATION_TASK_COUNT ||
      flutterTaskOwnersTemplateReport.summary.flutterPlaceholderTaskOwnerCount !== FLUTTER_MIGRATION_TASK_COUNT ||
      flutterTaskOwnersTemplateReport.summary.flutterTaskOwnerReadinessItemCount !== FLUTTER_MIGRATION_TASK_COUNT ||
      flutterTaskOwnersTemplateReport.flutterTaskOwnerReadinessItems.length !== FLUTTER_MIGRATION_TASK_COUNT) {
    throw new Error("installed materials did not treat generated Flutter task owners template placeholders as unassigned");
  }
  const flutterTaskOwnersTemplateGate = runInstalledRaw(
    installedBin,
    ["materials", flutterSample, "--json", "--flutter-task-owners", flutterTaskOwnersTemplatePath, "--fail-on-flutter-task-owner-gaps"],
    consumer
  );
  if (flutterTaskOwnersTemplateGate.error) throw flutterTaskOwnersTemplateGate.error;
  if (flutterTaskOwnersTemplateGate.status !== 2) {
    throw new Error(`installed Flutter task owner gate expected exit 2 for template owners, got ${flutterTaskOwnersTemplateGate.status}`);
  }
  if (String(flutterTaskOwnersTemplateGate.stderr || "") !== "") {
    throw new Error(`installed Flutter task owner gate wrote stderr: ${String(flutterTaskOwnersTemplateGate.stderr).trim()}`);
  }
  const flutterTaskOwnersTemplateGatePayload = parseJson(
    flutterTaskOwnersTemplateGate.stdout,
    "Flutter task owner template gate payload"
  );
  if (!flutterTaskOwnersTemplateGatePayload.flutterTaskOwnerGate ||
      flutterTaskOwnersTemplateGatePayload.flutterTaskOwnerGate.ok !== false ||
      flutterTaskOwnersTemplateGatePayload.flutterTaskOwnerGate.failedTaskCount !== FLUTTER_MIGRATION_TASK_COUNT ||
      flutterTaskOwnersTemplateGatePayload.flutterTaskOwnerGate.placeholderTaskCount !== FLUTTER_MIGRATION_TASK_COUNT) {
    throw new Error("installed Flutter task owner gate did not fail on placeholder owners");
  }
  assertArrayLength(flutterTaskOwnersTemplateGatePayload.flutterTaskOwnerGate.unassignedTaskIds, FLUTTER_MIGRATION_TASK_COUNT, "Flutter owner template gate unassignedTaskIds");
  assertArrayLength(flutterTaskOwnersTemplateGatePayload.flutterTaskOwnerGate.placeholderTaskIds, FLUTTER_MIGRATION_TASK_COUNT, "Flutter owner template gate placeholderTaskIds");
  assertArrayEmpty(flutterTaskOwnersTemplateGatePayload.flutterTaskOwnerGate.staleTaskIds, "Flutter owner template gate staleTaskIds");

  const flutterTaskOwnersReady = JSON.parse(JSON.stringify(flutterTaskOwnersTemplate));
  Object.entries(flutterTaskOwnersReady.tasks).forEach(([taskId, metadata], index) => {
    metadata.owner = `flutter-owner-${index + 1}`;
    metadata.team = "Flutter Migration";
    metadata.status = "active";
    metadata.priority = taskId.includes(":event_channel:") || taskId.includes(":platform_view:") ? "P0" : metadata.priority;
    metadata.notes = `release smoke Flutter owner for ${taskId}`;
  });
  fs.writeFileSync(flutterTaskOwnersPath, JSON.stringify(flutterTaskOwnersReady, null, 2), "utf-8");
  const flutterTaskOwnersReadyReport = parseJson(
    runInstalled(installedBin, ["materials", flutterSample, "--json", "--flutter-task-owners", flutterTaskOwnersPath, "--fail-on-flutter-task-owner-gaps"], consumer).stdout,
    "materials Flutter task owners ready --json"
  );
  if (flutterTaskOwnersReadyReport.summary.flutterAssignedTaskCount !== FLUTTER_MIGRATION_TASK_COUNT ||
      flutterTaskOwnersReadyReport.summary.flutterUnassignedTaskCount !== 0 ||
      flutterTaskOwnersReadyReport.summary.flutterPlaceholderTaskOwnerCount !== 0 ||
      flutterTaskOwnersReadyReport.flutterTaskOwnerGate.ok !== true) {
    throw new Error("installed materials did not pass Flutter task owner gate for real owners");
  }
  assertArrayEmpty(flutterTaskOwnersReadyReport.flutterTaskOwnerGate.unassignedTaskIds, "Flutter owner ready gate unassignedTaskIds");
  assertArrayEmpty(flutterTaskOwnersReadyReport.flutterTaskOwnerGate.placeholderTaskIds, "Flutter owner ready gate placeholderTaskIds");
  assertArrayEmpty(flutterTaskOwnersReadyReport.flutterTaskOwnerGate.staleTaskIds, "Flutter owner ready gate staleTaskIds");
  assertArrayEmpty(flutterTaskOwnersReadyReport.flutterTaskOwnerGate.failedTaskIds, "Flutter owner ready gate failedTaskIds");

  const flutterTaskOwnersWrongSchema = JSON.parse(JSON.stringify(flutterTaskOwnersReady));
  flutterTaskOwnersWrongSchema.schemaVersion = "react-native-task-owners.v1";
  const flutterTaskOwnersWrongSchemaPath = path.join(consumer, "wrong-schema-flutter-task-owners.json");
  fs.writeFileSync(flutterTaskOwnersWrongSchemaPath, JSON.stringify(flutterTaskOwnersWrongSchema, null, 2), "utf-8");
  const flutterTaskOwnersWrongSchemaError = expectInstalledJsonError(
    installedBin,
    ["materials", flutterSample, "--json", "--flutter-task-owners", flutterTaskOwnersWrongSchemaPath],
    consumer,
    "invalid_config",
    /schemaVersion must be flutter-task-owners\.v1/
  );

  const flutterTaskOwnersWrongProjectPath = JSON.parse(JSON.stringify(flutterTaskOwnersReady));
  flutterTaskOwnersWrongProjectPath.projectPath = reactNativeSample;
  const flutterTaskOwnersWrongProjectPathPath = path.join(consumer, "wrong-project-path-flutter-task-owners.json");
  fs.writeFileSync(flutterTaskOwnersWrongProjectPathPath, JSON.stringify(flutterTaskOwnersWrongProjectPath, null, 2), "utf-8");
  const flutterTaskOwnersWrongProjectPathError = expectInstalledJsonError(
    installedBin,
    ["materials", flutterSample, "--json", "--flutter-task-owners", flutterTaskOwnersWrongProjectPathPath],
    consumer,
    "invalid_config",
    /projectPath must match current project/
  );

  const firstFlutterTaskId = Object.keys(flutterTaskOwnersTemplate.tasks)[0];
  const flutterTaskOwnersMissingTeam = JSON.parse(JSON.stringify(flutterTaskOwnersReady));
  delete flutterTaskOwnersMissingTeam.tasks[firstFlutterTaskId].team;
  const flutterTaskOwnersMissingTeamPath = path.join(consumer, "missing-team-flutter-task-owners.json");
  fs.writeFileSync(flutterTaskOwnersMissingTeamPath, JSON.stringify(flutterTaskOwnersMissingTeam, null, 2), "utf-8");
  const flutterTaskOwnersMissingTeamGate = runInstalledRaw(
    installedBin,
    ["materials", flutterSample, "--json", "--flutter-task-owners", flutterTaskOwnersMissingTeamPath, "--fail-on-flutter-task-owner-gaps"],
    consumer
  );
  if (flutterTaskOwnersMissingTeamGate.status !== 2) {
    throw new Error(`installed Flutter task owner gate expected exit 2 for missing team, got ${flutterTaskOwnersMissingTeamGate.status}`);
  }
  const flutterTaskOwnersMissingTeamPayload = parseJson(
    flutterTaskOwnersMissingTeamGate.stdout,
    "materials Flutter task owner missing team gate"
  );
  if (flutterTaskOwnersMissingTeamPayload.summary.flutterAssignedTaskCount !== FLUTTER_MIGRATION_TASK_COUNT - 1 ||
      flutterTaskOwnersMissingTeamPayload.flutterTaskOwnerGate.failedTaskCount !== 1 ||
      flutterTaskOwnersMissingTeamPayload.flutterTaskOwnerGate.unassignedTaskIds[0] !== firstFlutterTaskId) {
    throw new Error("installed Flutter task owner gate did not fail missing team metadata");
  }

  const flutterTaskOwnersPartial = {
    schemaVersion: "flutter-task-owners.v1",
    projectPath: flutterTaskOwnersTemplate.projectPath,
    tasks: {
      [firstFlutterTaskId]: {
        owner: "flutter-partial-owner",
        team: "Flutter Migration",
        status: "active",
        priority: "P0",
        notes: "release smoke first Flutter task owner"
      },
      "flutter-channel:stale:task": {
        owner: "old-flutter-owner",
        team: "Old Flutter Team",
        status: "watch",
        priority: "P3",
        notes: "release smoke stale Flutter mapping"
      }
    }
  };
  const flutterTaskOwnersPartialPath = path.join(consumer, "partial-flutter-task-owners.json");
  fs.writeFileSync(flutterTaskOwnersPartialPath, JSON.stringify(flutterTaskOwnersPartial, null, 2), "utf-8");
  const flutterTaskOwnersPartialReport = parseJson(
    runInstalled(installedBin, ["materials", flutterSample, "--json", "--flutter-task-owners", flutterTaskOwnersPartialPath], consumer).stdout,
    "materials Flutter partial task owners --json"
  );
  if (flutterTaskOwnersPartialReport.summary.flutterAssignedTaskCount !== 1 ||
      flutterTaskOwnersPartialReport.summary.flutterUnassignedTaskCount !== FLUTTER_MIGRATION_TASK_COUNT - 1 ||
      flutterTaskOwnersPartialReport.summary.flutterStaleTaskOwnerMappingCount !== 1 ||
      !flutterTaskOwnersPartialReport.flutterTaskOwnerReadinessItems.some((item) => item.type === "stale_task_owner_mapping" && item.taskId === "flutter-channel:stale:task")) {
    throw new Error("installed materials did not expose partial/stale Flutter task owner gaps");
  }
  const flutterTaskOwnersPartialGate = runInstalledRaw(
    installedBin,
    ["materials", flutterSample, "--json", "--flutter-task-owners", flutterTaskOwnersPartialPath, "--fail-on-flutter-task-owner-gaps"],
    consumer
  );
  if (flutterTaskOwnersPartialGate.status !== 2) {
    throw new Error(`installed Flutter task owner gate expected exit 2 for partial owners, got ${flutterTaskOwnersPartialGate.status}`);
  }
  const flutterTaskOwnersPartialGatePayload = parseJson(
    flutterTaskOwnersPartialGate.stdout,
    "materials Flutter task owner partial gate"
  );
  assertArrayLength(flutterTaskOwnersPartialGatePayload.flutterTaskOwnerGate.unassignedTaskIds, FLUTTER_MIGRATION_TASK_COUNT - 1, "Flutter owner partial gate unassignedTaskIds");
  assertArrayEmpty(flutterTaskOwnersPartialGatePayload.flutterTaskOwnerGate.placeholderTaskIds, "Flutter owner partial gate placeholderTaskIds");
  assertArrayLength(flutterTaskOwnersPartialGatePayload.flutterTaskOwnerGate.staleTaskIds, 1, "Flutter owner partial gate staleTaskIds");
  assertEqual(flutterTaskOwnersPartialGatePayload.flutterTaskOwnerGate.staleTaskIds[0], "flutter-channel:stale:task", "Flutter owner partial gate stale task id");

  runInstalled(installedBin, ["materials", flutterSample, "--format", "flutter-task-owner-readiness-jsonl", "--flutter-task-owners", flutterTaskOwnersPartialPath, "--out", flutterTaskOwnerReadinessJsonlPath], consumer);
  const flutterTaskOwnerReadinessRows = fs.readFileSync(flutterTaskOwnerReadinessJsonlPath, "utf-8").trim().split(/\r?\n/).map((line) => parseJson(line, "Flutter task owner readiness JSONL row"));
  if (flutterTaskOwnerReadinessRows.length !== FLUTTER_MIGRATION_TASK_COUNT ||
      !flutterTaskOwnerReadinessRows.every((row) => row.recordType === "flutter_task_owner_readiness_item" && row.schemaVersion === "flutter-task-owner-readiness.v1" && row.offline === true && row.authRequired === false && row.writeback === false) ||
      !flutterTaskOwnerReadinessRows.some((row) => row.type === "unassigned_task" && row.ownerAssignmentReady === false) ||
      !flutterTaskOwnerReadinessRows.some((row) => row.type === "stale_task_owner_mapping" && row.taskId === "flutter-channel:stale:task" && row.owner === "old-flutter-owner")) {
    throw new Error("installed Flutter task owner readiness JSONL did not preserve partial/stale owner gaps");
  }
  runInstalled(installedBin, ["materials", flutterSample, "--format", "flutter-task-owner-readiness-csv", "--flutter-task-owners", flutterTaskOwnersPartialPath, "--out", flutterTaskOwnerReadinessCsvPath], consumer);
  const flutterTaskOwnerReadinessCsvContent = fs.readFileSync(flutterTaskOwnerReadinessCsvPath, "utf-8");
  if (!flutterTaskOwnerReadinessCsvContent.startsWith("recordType,schemaVersion,generatedAt,tool,version,projectPath,taskOwnersPath,offline,authRequired,writeback,") ||
      !flutterTaskOwnerReadinessCsvContent.includes("flutter_task_owner_readiness_item") ||
      !flutterTaskOwnerReadinessCsvContent.includes("stale_task_owner_mapping") ||
      !flutterTaskOwnerReadinessCsvContent.includes("unassigned_task")) {
    throw new Error("installed Flutter task owner readiness CSV did not contain stable handoff columns");
  }

  runInstalled(installedBin, ["materials", flutterSample, "--flutter-task-evidence-template", "--out", flutterTaskEvidenceTemplatePath], consumer);
  const flutterTaskEvidenceTemplate = parseJson(
    fs.readFileSync(flutterTaskEvidenceTemplatePath, "utf-8"),
    "Flutter task evidence template"
  );
  if (flutterTaskEvidenceTemplate.schemaVersion !== "flutter-task-evidence.v1" ||
      flutterTaskEvidenceTemplate.projectPath !== flutterSample ||
      flutterTaskEvidenceTemplate.taskCount !== FLUTTER_MIGRATION_TASK_COUNT ||
      Object.keys(flutterTaskEvidenceTemplate.tasks || {}).length !== FLUTTER_MIGRATION_TASK_COUNT ||
      !Object.values(flutterTaskEvidenceTemplate.tasks || {}).every((item) => item.status === "open" && item.result === "not_run" && item.reviewer === "TODO_REVIEWER" && Array.isArray(item.evidenceRefs) && item.evidenceRefs.includes("TODO_EVIDENCE_REF"))) {
    throw new Error("installed Flutter task evidence template did not contain TODO evidence placeholders for every Flutter task");
  }
  const flutterTaskEvidenceTemplateReport = parseJson(
    runInstalled(installedBin, ["materials", flutterSample, "--json", "--flutter-task-evidence", flutterTaskEvidenceTemplatePath], consumer).stdout,
    "materials Flutter task evidence template --json"
  );
  if (flutterTaskEvidenceTemplateReport.summary.flutterEvidenceClosedTaskCount !== 0 ||
      flutterTaskEvidenceTemplateReport.summary.flutterEvidenceOpenTaskCount !== FLUTTER_MIGRATION_TASK_COUNT ||
      flutterTaskEvidenceTemplateReport.summary.flutterMissingTaskEvidenceCount !== 0 ||
      flutterTaskEvidenceTemplateReport.summary.flutterEvidencePlaceholderTaskCount !== FLUTTER_MIGRATION_TASK_COUNT ||
      flutterTaskEvidenceTemplateReport.flutterTaskEvidenceReadinessItems.length !== FLUTTER_MIGRATION_TASK_COUNT) {
    throw new Error("installed materials did not treat generated Flutter task evidence template placeholders as open evidence gaps");
  }
  const flutterTaskEvidenceTemplateGate = runInstalledRaw(
    installedBin,
    ["materials", flutterSample, "--json", "--flutter-task-evidence", flutterTaskEvidenceTemplatePath, "--fail-on-flutter-task-evidence-gaps"],
    consumer
  );
  if (flutterTaskEvidenceTemplateGate.status !== 2) {
    throw new Error(`installed Flutter task evidence gate expected exit 2 for template evidence, got ${flutterTaskEvidenceTemplateGate.status}`);
  }
  const flutterTaskEvidenceTemplateGatePayload = parseJson(
    flutterTaskEvidenceTemplateGate.stdout,
    "Flutter task evidence template gate payload"
  );
  if (!flutterTaskEvidenceTemplateGatePayload.flutterTaskEvidenceGate ||
      flutterTaskEvidenceTemplateGatePayload.flutterTaskEvidenceGate.ok !== false ||
      flutterTaskEvidenceTemplateGatePayload.flutterTaskEvidenceGate.failedTaskCount !== FLUTTER_MIGRATION_TASK_COUNT ||
      flutterTaskEvidenceTemplateGatePayload.flutterTaskEvidenceGate.placeholderTaskCount !== FLUTTER_MIGRATION_TASK_COUNT) {
    throw new Error("installed Flutter task evidence gate did not report placeholder evidence failures");
  }
  assertArrayLength(flutterTaskEvidenceTemplateGatePayload.flutterTaskEvidenceGate.openTaskIds, FLUTTER_MIGRATION_TASK_COUNT, "Flutter evidence template gate openTaskIds");
  assertArrayEmpty(flutterTaskEvidenceTemplateGatePayload.flutterTaskEvidenceGate.missingTaskEvidenceIds, "Flutter evidence template gate missingTaskEvidenceIds");
  assertArrayLength(flutterTaskEvidenceTemplateGatePayload.flutterTaskEvidenceGate.placeholderTaskIds, FLUTTER_MIGRATION_TASK_COUNT, "Flutter evidence template gate placeholderTaskIds");
  assertArrayEmpty(flutterTaskEvidenceTemplateGatePayload.flutterTaskEvidenceGate.blockedTaskIds, "Flutter evidence template gate blockedTaskIds");
  assertArrayEmpty(flutterTaskEvidenceTemplateGatePayload.flutterTaskEvidenceGate.staleTaskIds, "Flutter evidence template gate staleTaskIds");

  const flutterTaskEvidenceReady = JSON.parse(JSON.stringify(flutterTaskEvidenceTemplate));
  Object.entries(flutterTaskEvidenceReady.tasks).forEach(([taskId, metadata], index) => {
    metadata.status = "done";
    metadata.result = "passed";
    metadata.reviewer = `flutter-qa-${index + 1}`;
    metadata.evidenceRefs = [`ohos/entry/src/main/ets/plugins/PaymentPlugin.ets#L${index + 1}`];
    metadata.notes = `release smoke Flutter evidence for ${taskId}`;
  });
  fs.writeFileSync(flutterTaskEvidencePath, JSON.stringify(flutterTaskEvidenceReady, null, 2), "utf-8");
  const flutterTaskEvidenceReadyReport = parseJson(
    runInstalled(installedBin, ["materials", flutterSample, "--json", "--flutter-task-evidence", flutterTaskEvidencePath, "--fail-on-flutter-task-evidence-gaps"], consumer).stdout,
    "materials Flutter ready task evidence --json"
  );
  if (flutterTaskEvidenceReadyReport.summary.flutterEvidenceClosedTaskCount !== FLUTTER_MIGRATION_TASK_COUNT ||
      flutterTaskEvidenceReadyReport.summary.flutterEvidenceOpenTaskCount !== 0 ||
      flutterTaskEvidenceReadyReport.summary.flutterEvidencePlaceholderTaskCount !== 0 ||
      flutterTaskEvidenceReadyReport.flutterTaskEvidenceGate.ok !== true) {
    throw new Error("installed materials did not pass Flutter task evidence gate for fully closed tasks");
  }
  assertArrayEmpty(flutterTaskEvidenceReadyReport.flutterTaskEvidenceGate.openTaskIds, "Flutter evidence ready gate openTaskIds");
  assertArrayEmpty(flutterTaskEvidenceReadyReport.flutterTaskEvidenceGate.missingTaskEvidenceIds, "Flutter evidence ready gate missingTaskEvidenceIds");
  assertArrayEmpty(flutterTaskEvidenceReadyReport.flutterTaskEvidenceGate.placeholderTaskIds, "Flutter evidence ready gate placeholderTaskIds");
  assertArrayEmpty(flutterTaskEvidenceReadyReport.flutterTaskEvidenceGate.blockedTaskIds, "Flutter evidence ready gate blockedTaskIds");
  assertArrayEmpty(flutterTaskEvidenceReadyReport.flutterTaskEvidenceGate.staleTaskIds, "Flutter evidence ready gate staleTaskIds");
  assertArrayEmpty(flutterTaskEvidenceReadyReport.flutterTaskEvidenceGate.failedTaskIds, "Flutter evidence ready gate failedTaskIds");

  const flutterTaskEvidenceWrongSchema = JSON.parse(JSON.stringify(flutterTaskEvidenceReady));
  flutterTaskEvidenceWrongSchema.schemaVersion = "flutter-task-owners.v1";
  const flutterTaskEvidenceWrongSchemaPath = path.join(consumer, "wrong-schema-flutter-task-evidence.json");
  fs.writeFileSync(flutterTaskEvidenceWrongSchemaPath, JSON.stringify(flutterTaskEvidenceWrongSchema, null, 2), "utf-8");
  const flutterTaskEvidenceWrongSchemaError = expectInstalledJsonError(
    installedBin,
    ["materials", flutterSample, "--json", "--flutter-task-evidence", flutterTaskEvidenceWrongSchemaPath],
    consumer,
    "invalid_config",
    /schemaVersion must be flutter-task-evidence\.v1/
  );

  const flutterTaskEvidenceWrongProjectPath = JSON.parse(JSON.stringify(flutterTaskEvidenceReady));
  flutterTaskEvidenceWrongProjectPath.projectPath = androidSample;
  const flutterTaskEvidenceWrongProjectPathPath = path.join(consumer, "wrong-project-path-flutter-task-evidence.json");
  fs.writeFileSync(flutterTaskEvidenceWrongProjectPathPath, JSON.stringify(flutterTaskEvidenceWrongProjectPath, null, 2), "utf-8");
  const flutterTaskEvidenceWrongProjectPathError = expectInstalledJsonError(
    installedBin,
    ["materials", flutterSample, "--json", "--flutter-task-evidence", flutterTaskEvidenceWrongProjectPathPath],
    consumer,
    "invalid_config",
    /projectPath must match current project/
  );

  const flutterEvidenceTaskIds = Object.keys(flutterTaskEvidenceTemplate.tasks);
  const firstFlutterEvidenceTaskId = flutterEvidenceTaskIds[0];
  const secondFlutterEvidenceTaskId = flutterEvidenceTaskIds[1];
  const flutterTaskEvidenceOutsideRef = JSON.parse(JSON.stringify(flutterTaskEvidenceReady));
  flutterTaskEvidenceOutsideRef.tasks[firstFlutterEvidenceTaskId].evidenceRefs = ["../other-project/evidence.md"];
  const flutterTaskEvidenceOutsideRefPath = path.join(consumer, "outside-ref-flutter-task-evidence.json");
  fs.writeFileSync(flutterTaskEvidenceOutsideRefPath, JSON.stringify(flutterTaskEvidenceOutsideRef, null, 2), "utf-8");
  const flutterTaskEvidenceOutsideRefError = expectInstalledJsonError(
    installedBin,
    ["materials", flutterSample, "--json", "--flutter-task-evidence", flutterTaskEvidenceOutsideRefPath],
    consumer,
    "invalid_config",
    /evidenceRefs\[0\] must stay within current project/
  );

  const flutterTaskEvidenceAbsoluteRef = JSON.parse(JSON.stringify(flutterTaskEvidenceReady));
  flutterTaskEvidenceAbsoluteRef.tasks[firstFlutterEvidenceTaskId].evidenceRefs = [path.join(flutterSample, "ohos", "entry", "src", "main", "ets", "plugins", "PaymentPlugin.ets")];
  const flutterTaskEvidenceAbsoluteRefPath = path.join(consumer, "absolute-ref-flutter-task-evidence.json");
  fs.writeFileSync(flutterTaskEvidenceAbsoluteRefPath, JSON.stringify(flutterTaskEvidenceAbsoluteRef, null, 2), "utf-8");
  const flutterTaskEvidenceAbsoluteRefError = expectInstalledJsonError(
    installedBin,
    ["materials", flutterSample, "--json", "--flutter-task-evidence", flutterTaskEvidenceAbsoluteRefPath],
    consumer,
    "invalid_config",
    /evidenceRefs\[0\] must be a relative project path/
  );

  const flutterTaskEvidenceUrlRef = JSON.parse(JSON.stringify(flutterTaskEvidenceReady));
  flutterTaskEvidenceUrlRef.tasks[firstFlutterEvidenceTaskId].evidenceRefs = ["https://example.com/flutter-migration-evidence.md"];
  const flutterTaskEvidenceUrlRefPath = path.join(consumer, "url-ref-flutter-task-evidence.json");
  fs.writeFileSync(flutterTaskEvidenceUrlRefPath, JSON.stringify(flutterTaskEvidenceUrlRef, null, 2), "utf-8");
  const flutterTaskEvidenceUrlRefError = expectInstalledJsonError(
    installedBin,
    ["materials", flutterSample, "--json", "--flutter-task-evidence", flutterTaskEvidenceUrlRefPath],
    consumer,
    "invalid_config",
    /evidenceRefs\[0\] must be a relative project path/
  );

  const flutterTaskEvidenceBlank = JSON.parse(JSON.stringify(flutterTaskEvidenceReady));
  flutterTaskEvidenceBlank.tasks[firstFlutterEvidenceTaskId].reviewer = " ";
  const flutterTaskEvidenceBlankPath = path.join(consumer, "blank-flutter-task-evidence.json");
  fs.writeFileSync(flutterTaskEvidenceBlankPath, JSON.stringify(flutterTaskEvidenceBlank, null, 2), "utf-8");
  const flutterTaskEvidenceBlankGate = runInstalledRaw(
    installedBin,
    ["materials", flutterSample, "--json", "--flutter-task-evidence", flutterTaskEvidenceBlankPath, "--fail-on-flutter-task-evidence-gaps"],
    consumer
  );
  if (flutterTaskEvidenceBlankGate.status !== 2) {
    throw new Error(`installed Flutter task evidence gate expected exit 2 for blank reviewer, got ${flutterTaskEvidenceBlankGate.status}`);
  }
  const flutterTaskEvidenceBlankPayload = parseJson(
    flutterTaskEvidenceBlankGate.stdout,
    "materials Flutter task evidence blank reviewer gate"
  );
  if (flutterTaskEvidenceBlankPayload.summary.flutterEvidenceClosedTaskCount !== FLUTTER_MIGRATION_TASK_COUNT - 1 ||
      flutterTaskEvidenceBlankPayload.summary.flutterEvidenceOpenTaskCount !== 1 ||
      flutterTaskEvidenceBlankPayload.flutterTaskEvidenceGate.failedTaskCount !== 1) {
    throw new Error("installed Flutter task evidence gate did not treat blank reviewer as missing");
  }
  assertArrayLength(flutterTaskEvidenceBlankPayload.flutterTaskEvidenceGate.openTaskIds, 1, "Flutter evidence blank gate openTaskIds");
  assertEqual(flutterTaskEvidenceBlankPayload.flutterTaskEvidenceGate.openTaskIds[0], firstFlutterEvidenceTaskId, "Flutter evidence blank gate task id");

  const flutterTaskEvidencePartial = {
    schemaVersion: "flutter-task-evidence.v1",
    projectPath: flutterTaskEvidenceTemplate.projectPath,
    tasks: {
      [firstFlutterEvidenceTaskId]: {
        status: "done",
        result: "passed",
        reviewer: "flutter-qa-lead",
        evidenceRefs: ["ohos/entry/src/main/ets/plugins/PaymentPlugin.ets#L5"],
        notes: "release smoke first Flutter task closed"
      },
      [secondFlutterEvidenceTaskId]: {
        status: "blocked",
        result: "blocked",
        reviewer: "flutter-qa-lead",
        evidenceRefs: ["ohos/entry/src/main/ets/plugins/PaymentPlugin.ets#L6"],
        notes: "release smoke blocked Flutter migration task"
      },
      "flutter-channel:stale:evidence": {
        status: "done",
        result: "passed",
        reviewer: "old-flutter-qa",
        evidenceRefs: ["ohos/entry/src/main/ets/plugins/PaymentPlugin.ets#L7"],
        notes: "stale evidence mapping"
      }
    }
  };
  const flutterTaskEvidencePartialPath = path.join(consumer, "partial-flutter-task-evidence.json");
  fs.writeFileSync(flutterTaskEvidencePartialPath, JSON.stringify(flutterTaskEvidencePartial, null, 2), "utf-8");
  const flutterTaskEvidencePartialReport = parseJson(
    runInstalled(installedBin, ["materials", flutterSample, "--json", "--flutter-task-evidence", flutterTaskEvidencePartialPath], consumer).stdout,
    "materials Flutter partial task evidence --json"
  );
  if (flutterTaskEvidencePartialReport.summary.flutterEvidenceClosedTaskCount !== 1 ||
      flutterTaskEvidencePartialReport.summary.flutterEvidenceOpenTaskCount !== FLUTTER_MIGRATION_TASK_COUNT - 1 ||
      flutterTaskEvidencePartialReport.summary.flutterMissingTaskEvidenceCount !== FLUTTER_MIGRATION_TASK_COUNT - 2 ||
      flutterTaskEvidencePartialReport.summary.flutterEvidenceBlockedTaskCount !== 1 ||
      flutterTaskEvidencePartialReport.summary.flutterStaleTaskEvidenceMappingCount !== 1 ||
      !flutterTaskEvidencePartialReport.flutterTaskEvidenceReadinessItems.some((item) => item.type === "blocked_task_evidence" && item.taskId === secondFlutterEvidenceTaskId) ||
      !flutterTaskEvidencePartialReport.flutterTaskEvidenceReadinessItems.some((item) => item.type === "stale_task_evidence_mapping" && item.taskId === "flutter-channel:stale:evidence")) {
    throw new Error("installed materials did not expose partial/stale Flutter task evidence gaps");
  }
  const flutterTaskEvidencePartialGate = runInstalledRaw(
    installedBin,
    ["materials", flutterSample, "--json", "--flutter-task-evidence", flutterTaskEvidencePartialPath, "--fail-on-flutter-task-evidence-gaps"],
    consumer
  );
  if (flutterTaskEvidencePartialGate.status !== 2) {
    throw new Error(`installed Flutter task evidence gate expected exit 2 for partial evidence, got ${flutterTaskEvidencePartialGate.status}`);
  }
  const flutterTaskEvidencePartialGatePayload = parseJson(
    flutterTaskEvidencePartialGate.stdout,
    "materials Flutter task evidence partial gate"
  );
  assertArrayLength(flutterTaskEvidencePartialGatePayload.flutterTaskEvidenceGate.openTaskIds, FLUTTER_MIGRATION_TASK_COUNT - 1, "Flutter evidence partial gate openTaskIds");
  assertArrayLength(flutterTaskEvidencePartialGatePayload.flutterTaskEvidenceGate.missingTaskEvidenceIds, FLUTTER_MIGRATION_TASK_COUNT - 2, "Flutter evidence partial gate missingTaskEvidenceIds");
  assertArrayEmpty(flutterTaskEvidencePartialGatePayload.flutterTaskEvidenceGate.placeholderTaskIds, "Flutter evidence partial gate placeholderTaskIds");
  assertArrayLength(flutterTaskEvidencePartialGatePayload.flutterTaskEvidenceGate.blockedTaskIds, 1, "Flutter evidence partial gate blockedTaskIds");
  assertArrayLength(flutterTaskEvidencePartialGatePayload.flutterTaskEvidenceGate.staleTaskIds, 1, "Flutter evidence partial gate staleTaskIds");
  assertEqual(flutterTaskEvidencePartialGatePayload.flutterTaskEvidenceGate.staleTaskIds[0], "flutter-channel:stale:evidence", "Flutter evidence partial gate stale task id");

  const flutterTaskEvidenceRowsPath = path.join(consumer, "flutter-tasks-with-evidence.jsonl");
  runInstalled(installedBin, ["materials", flutterSample, "--format", "flutter-migration-tasks-jsonl", "--flutter-task-evidence", flutterTaskEvidencePartialPath, "--out", flutterTaskEvidenceRowsPath], consumer);
  const flutterTaskEvidenceRows = fs.readFileSync(flutterTaskEvidenceRowsPath, "utf-8").trim().split(/\r?\n/).map((line) => parseJson(line, "Flutter task evidence JSONL row"));
  if (!flutterTaskEvidenceRows.some((row) => row.taskEvidenceReviewer === "flutter-qa-lead" && row.taskClosureReady === true && row.evidenceGateEnabled === false) ||
      !flutterTaskEvidenceRows.some((row) => row.taskEvidenceBlocked === true && row.evidenceReadinessType === "blocked_task_evidence") ||
      !flutterTaskEvidenceRows.some((row) => row.evidenceReadinessType === "missing_task_evidence")) {
    throw new Error("installed Flutter task export did not include task evidence/readiness fields");
  }

  runInstalled(installedBin, ["materials", flutterSample, "--format", "flutter-task-evidence-readiness-jsonl", "--flutter-task-evidence", flutterTaskEvidencePartialPath, "--out", flutterTaskEvidenceReadinessJsonlPath], consumer);
  const flutterTaskEvidenceReadinessRows = fs.readFileSync(flutterTaskEvidenceReadinessJsonlPath, "utf-8").trim().split(/\r?\n/).map((line) => parseJson(line, "Flutter task evidence readiness JSONL row"));
  if (flutterTaskEvidenceReadinessRows.length !== FLUTTER_MIGRATION_TASK_COUNT ||
      !flutterTaskEvidenceReadinessRows.every((row) => row.recordType === "flutter_task_evidence_readiness_item" && row.schemaVersion === "flutter-task-evidence-readiness.v1" && row.offline === true && row.authRequired === false && row.writeback === false) ||
      !flutterTaskEvidenceReadinessRows.some((row) => row.type === "blocked_task_evidence" && row.taskId === secondFlutterEvidenceTaskId && row.evidenceBlocked === true) ||
      !flutterTaskEvidenceReadinessRows.some((row) => row.type === "stale_task_evidence_mapping" && row.taskId === "flutter-channel:stale:evidence")) {
    throw new Error("installed Flutter task evidence readiness JSONL did not preserve blocked/stale gaps");
  }
  runInstalled(installedBin, ["materials", flutterSample, "--format", "flutter-task-evidence-readiness-csv", "--flutter-task-evidence", flutterTaskEvidencePartialPath, "--out", flutterTaskEvidenceReadinessCsvPath], consumer);
  const flutterTaskEvidenceReadinessCsvContent = fs.readFileSync(flutterTaskEvidenceReadinessCsvPath, "utf-8");
  if (!flutterTaskEvidenceReadinessCsvContent.startsWith("recordType,schemaVersion,generatedAt,tool,version,projectPath,taskEvidencePath,offline,authRequired,writeback,") ||
      !flutterTaskEvidenceReadinessCsvContent.includes("blocked_task_evidence") ||
      !flutterTaskEvidenceReadinessCsvContent.includes("stale_task_evidence_mapping")) {
    throw new Error("installed Flutter task evidence readiness CSV did not contain stable handoff columns");
  }

  const flutterTaskReadinessMissingGate = runInstalledRaw(
    installedBin,
    ["materials", flutterSample, "--json", "--fail-on-flutter-task-readiness-gaps"],
    consumer
  );
  if (flutterTaskReadinessMissingGate.status !== 2) {
    throw new Error(`installed Flutter task readiness gate expected exit 2 without owner/evidence files, got ${flutterTaskReadinessMissingGate.status}`);
  }
  const flutterTaskReadinessMissingGatePayload = parseJson(
    flutterTaskReadinessMissingGate.stdout,
    "materials Flutter task readiness missing gate"
  );
  if (!flutterTaskReadinessMissingGatePayload.flutterTaskReadinessGate ||
      flutterTaskReadinessMissingGatePayload.flutterTaskReadinessGate.missingTaskOwnersPath !== true ||
      flutterTaskReadinessMissingGatePayload.flutterTaskReadinessGate.missingTaskEvidencePath !== true ||
      flutterTaskReadinessMissingGatePayload.flutterTaskReadinessGate.failedTaskCount !== FLUTTER_MIGRATION_TASK_COUNT ||
      flutterTaskReadinessMissingGatePayload.flutterTaskReadinessGate.ownerAndEvidenceGapTaskCount !== FLUTTER_MIGRATION_TASK_COUNT) {
    throw new Error("installed Flutter task readiness gate did not report missing owner/evidence files");
  }

  const flutterTaskReadinessReadyRowsPath = path.join(consumer, "flutter-task-readiness-ready.jsonl");
  runInstalled(installedBin, ["materials", flutterSample, "--format", "flutter-task-readiness-jsonl", "--flutter-task-owners", flutterTaskOwnersPath, "--flutter-task-evidence", flutterTaskEvidencePath, "--out", flutterTaskReadinessReadyRowsPath], consumer);
  const flutterTaskReadinessReadyRows = fs.readFileSync(flutterTaskReadinessReadyRowsPath, "utf-8").trim().split(/\r?\n/).map((line) => parseJson(line, "Flutter ready task readiness JSONL row"));
  if (flutterTaskReadinessReadyRows.length !== FLUTTER_MIGRATION_TASK_COUNT ||
      !flutterTaskReadinessReadyRows.every((row) => row.readyForMigrationReview === true && row.readinessState === "ready_for_migration_review" && row.nextAction.includes("人工 Flutter 迁移复核"))) {
    throw new Error("installed Flutter task readiness JSONL did not report fully ready owner/evidence rows");
  }
  const flutterTaskReadinessReadyGate = parseJson(
    runInstalled(installedBin, ["materials", flutterSample, "--json", "--flutter-task-owners", flutterTaskOwnersPath, "--flutter-task-evidence", flutterTaskEvidencePath, "--fail-on-flutter-task-readiness-gaps"], consumer).stdout,
    "materials Flutter task readiness ready gate"
  );
  if (!flutterTaskReadinessReadyGate.flutterTaskReadinessGate ||
      flutterTaskReadinessReadyGate.flutterTaskReadinessGate.ok !== true ||
      flutterTaskReadinessReadyGate.flutterTaskReadinessGate.readyTaskCount !== FLUTTER_MIGRATION_TASK_COUNT ||
      flutterTaskReadinessReadyGate.flutterTaskReadinessGate.failedTaskCount !== 0 ||
      flutterTaskReadinessReadyGate.flutterTaskReadinessGate.readyTaskIds.length !== FLUTTER_MIGRATION_TASK_COUNT ||
      flutterTaskReadinessReadyGate.flutterTaskReadinessGate.failedTaskIds.length !== 0) {
    throw new Error("installed Flutter task readiness gate did not pass fully ready owner/evidence metadata");
  }

  const flutterTaskReadinessMissingTeamGate = runInstalledRaw(
    installedBin,
    ["materials", flutterSample, "--json", "--flutter-task-owners", flutterTaskOwnersMissingTeamPath, "--flutter-task-evidence", flutterTaskEvidencePath, "--fail-on-flutter-task-readiness-gaps"],
    consumer
  );
  if (flutterTaskReadinessMissingTeamGate.status !== 2) {
    throw new Error(`installed Flutter task readiness gate expected exit 2 for missing team, got ${flutterTaskReadinessMissingTeamGate.status}`);
  }
  const flutterTaskReadinessMissingTeamPayload = parseJson(
    flutterTaskReadinessMissingTeamGate.stdout,
    "materials Flutter task readiness missing team gate"
  );
  if (!flutterTaskReadinessMissingTeamPayload.flutterTaskReadinessGate ||
      flutterTaskReadinessMissingTeamPayload.flutterTaskReadinessGate.readyTaskCount !== FLUTTER_MIGRATION_TASK_COUNT - 1 ||
      flutterTaskReadinessMissingTeamPayload.flutterTaskReadinessGate.failedTaskCount !== 1 ||
      flutterTaskReadinessMissingTeamPayload.flutterTaskReadinessGate.ownerGapTaskCount !== 1 ||
      flutterTaskReadinessMissingTeamPayload.flutterTaskReadinessGate.ownerGapTaskIds[0] !== firstFlutterTaskId) {
    throw new Error("installed Flutter task readiness gate did not fail missing team metadata");
  }

  runInstalled(installedBin, ["materials", flutterSample, "--format", "flutter-task-readiness-jsonl", "--flutter-task-owners", flutterTaskOwnersPartialPath, "--flutter-task-evidence", flutterTaskEvidencePartialPath, "--out", flutterTaskReadinessJsonlPath], consumer);
  const flutterTaskReadinessRows = fs.readFileSync(flutterTaskReadinessJsonlPath, "utf-8").trim().split(/\r?\n/).map((line) => parseJson(line, "Flutter task readiness JSONL row"));
  if (flutterTaskReadinessRows.length !== FLUTTER_MIGRATION_TASK_COUNT ||
      !flutterTaskReadinessRows.every((row) => row.recordType === "flutter_task_readiness" && row.schemaVersion === "flutter-task-readiness.v1" && row.offline === true && row.authRequired === false && row.writeback === false) ||
      !flutterTaskReadinessRows.some((row) => row.taskOwner === "flutter-partial-owner" && row.taskAssignmentReady === true && row.taskClosureReady === true && row.readyForMigrationReview === true) ||
      !flutterTaskReadinessRows.some((row) => row.readinessState === "blocked" && Array.isArray(row.blockingReasons) && row.blockingReasons.includes("blocked_task_evidence")) ||
      !flutterTaskReadinessRows.some((row) => row.readinessState === "owner_and_evidence_gaps" && row.ownerReadinessType === "unassigned_task" && row.evidenceReadinessType === "missing_task_evidence")) {
    throw new Error("installed Flutter task readiness JSONL did not combine owner/evidence readiness state");
  }
  runInstalled(installedBin, ["materials", flutterSample, "--format", "flutter-task-readiness-csv", "--flutter-task-owners", flutterTaskOwnersPartialPath, "--flutter-task-evidence", flutterTaskEvidencePartialPath, "--out", flutterTaskReadinessCsvPath], consumer);
  const flutterTaskReadinessCsvContent = fs.readFileSync(flutterTaskReadinessCsvPath, "utf-8");
  if (!flutterTaskReadinessCsvContent.startsWith("recordType,schemaVersion,generatedAt,tool,version,projectPath,taskOwnersPath,taskEvidencePath,offline,authRequired,writeback,") ||
      !flutterTaskReadinessCsvContent.includes("ready_for_migration_review") ||
      !flutterTaskReadinessCsvContent.includes("owner_and_evidence_gaps")) {
    throw new Error("installed Flutter task readiness CSV did not contain stable status board columns");
  }
  const flutterTaskReadinessPartialGate = runInstalledRaw(
    installedBin,
    ["materials", flutterSample, "--json", "--flutter-task-owners", flutterTaskOwnersPartialPath, "--flutter-task-evidence", flutterTaskEvidencePartialPath, "--fail-on-flutter-task-readiness-gaps"],
    consumer
  );
  if (flutterTaskReadinessPartialGate.status !== 2) {
    throw new Error(`installed Flutter task readiness gate expected exit 2 for partial owner/evidence metadata, got ${flutterTaskReadinessPartialGate.status}`);
  }
  const flutterTaskReadinessPartialGatePayload = parseJson(
    flutterTaskReadinessPartialGate.stdout,
    "materials Flutter task readiness partial gate"
  );
  if (!flutterTaskReadinessPartialGatePayload.flutterTaskReadinessGate ||
      flutterTaskReadinessPartialGatePayload.flutterTaskReadinessGate.ok !== false ||
      flutterTaskReadinessPartialGatePayload.flutterTaskReadinessGate.readyTaskCount !== 1 ||
      flutterTaskReadinessPartialGatePayload.flutterTaskReadinessGate.failedTaskCount !== FLUTTER_MIGRATION_TASK_COUNT - 1 ||
      flutterTaskReadinessPartialGatePayload.flutterTaskReadinessGate.blockedTaskCount !== 1 ||
      flutterTaskReadinessPartialGatePayload.flutterTaskReadinessGate.ownerAndEvidenceGapTaskCount !== FLUTTER_MIGRATION_TASK_COUNT - 2) {
    throw new Error("installed Flutter task readiness gate did not report partial readiness failures");
  }
  assertArrayLength(flutterTaskReadinessPartialGatePayload.flutterTaskReadinessGate.readyTaskIds, 1, "Flutter readiness partial gate readyTaskIds");
  assertArrayLength(flutterTaskReadinessPartialGatePayload.flutterTaskReadinessGate.blockedTaskIds, 1, "Flutter readiness partial gate blockedTaskIds");
  assertArrayLength(flutterTaskReadinessPartialGatePayload.flutterTaskReadinessGate.ownerAndEvidenceGapTaskIds, FLUTTER_MIGRATION_TASK_COUNT - 2, "Flutter readiness partial gate ownerAndEvidenceGapTaskIds");

  const reactNativeMaterials = parseJson(
    runInstalled(installedBin, ["materials", reactNativeSample, "--json"], consumer).stdout,
    "materials React Native bridge sample --json"
  );
  if (!reactNativeMaterials.summary ||
      reactNativeMaterials.summary.reactNativeBridgeMethodCount < 1 ||
      reactNativeMaterials.summary.reactNativeBridgeEventCount < 1 ||
      reactNativeMaterials.summary.reactNativeBridgeComponentCount < 1 ||
      reactNativeMaterials.summary.reactNativeNativeMethodCount < 2 ||
      reactNativeMaterials.summary.reactNativeBridgeMappingCount !== 3 ||
      reactNativeMaterials.summary.reactNativeBridgeMappingGapCount !== 2 ||
      reactNativeMaterials.summary.reactNativeMigrationTaskCount !== 3 ||
      reactNativeMaterials.summary.reactNativeMigrationGapTaskCount !== 2 ||
      reactNativeMaterials.summary.reactNativeMigrationReadyTaskCount !== 1) {
    throw new Error("installed materials did not summarize React Native bridge/native method details");
  }
  if (!reactNativeMaterials.reactNativeModules.bridgeUsages.some((item) => item.type === "native_module_method" && item.moduleName === "PaymentModule" && item.methodName === "startPayment") ||
      !reactNativeMaterials.reactNativeModules.bridgeUsages.some((item) => item.type === "native_event_listener" && item.eventName === "paymentResult") ||
      !reactNativeMaterials.reactNativeModules.nativeModules.some((item) => item.type === "native_method" && item.platform === "android" && item.methodName === "startPayment") ||
      !reactNativeMaterials.reactNativeModules.bridgeMappings.some((item) => item.mappingType === "method" && item.key === "PaymentModule.startPayment" && item.nativeTargets.length === 2) ||
      !reactNativeMaterials.reactNativeModules.bridgeMappings.some((item) => item.mappingType === "event" && item.status === "missing_native_event_export") ||
      !reactNativeMaterials.reactNativeModules.bridgeMappings.some((item) => item.mappingType === "component" && item.status === "missing_native_component_export") ||
      !reactNativeMaterials.reactNativeModules.migrationTasks.some((item) => item.taskId === "rn-bridge:method:paymentmodule-startpayment" && item.status === "ready_for_harmony_mapping" && item.nativeEvidence.length === 2) ||
      !reactNativeMaterials.reactNativeModules.migrationTasks.some((item) => item.taskType === "event" && item.status === "needs_native_evidence" && item.priority === "P0") ||
      !reactNativeMaterials.reactNativeModules.migrationTasks.some((item) => item.taskType === "component" && item.ownerRole === "RN 原生组件负责人")) {
    throw new Error("installed materials did not expose React Native bridge/native method migration actions");
  }
  const reactNativeTasksJsonlPath = path.join(consumer, "react-native-migration-tasks.jsonl");
  const reactNativeTasksCsvPath = path.join(consumer, "react-native-migration-tasks.csv");
  const reactNativeTaskOwnersTemplatePath = path.join(consumer, "react-native-task-owners-template.json");
  const reactNativeTaskOwnersPath = path.join(consumer, "react-native-task-owners.json");
  const reactNativeTaskOwnerReadinessJsonlPath = path.join(consumer, "react-native-task-owner-readiness.jsonl");
  const reactNativeTaskOwnerReadinessCsvPath = path.join(consumer, "react-native-task-owner-readiness.csv");
  const reactNativeTaskEvidenceTemplatePath = path.join(consumer, "react-native-task-evidence-template.json");
  const reactNativeTaskEvidencePath = path.join(consumer, "react-native-task-evidence.json");
  const reactNativeTaskEvidenceReadinessJsonlPath = path.join(consumer, "react-native-task-evidence-readiness.jsonl");
  const reactNativeTaskEvidenceReadinessCsvPath = path.join(consumer, "react-native-task-evidence-readiness.csv");
  const reactNativeTaskReadinessJsonlPath = path.join(consumer, "react-native-task-readiness.jsonl");
  const reactNativeTaskReadinessCsvPath = path.join(consumer, "react-native-task-readiness.csv");
  const materialsBundleDir = path.join(consumer, "materials-handoff-bundle");
  runInstalled(installedBin, ["materials", reactNativeSample, "--format", "react-native-tasks-jsonl", "--out", reactNativeTasksJsonlPath], consumer);
  const reactNativeTasksJsonlContent = fs.existsSync(reactNativeTasksJsonlPath) ? fs.readFileSync(reactNativeTasksJsonlPath, "utf-8").trim() : "";
  const reactNativeTaskRows = reactNativeTasksJsonlContent ? reactNativeTasksJsonlContent.split(/\r?\n/).map((line) => parseJson(line, "React Native migration task JSONL row")) : [];
  if (reactNativeTaskRows.length !== REACT_NATIVE_TASK_COUNT ||
      !reactNativeTaskRows.every((row) => row.recordType === "react_native_migration_task" && row.schemaVersion === "react-native-migration-task.v1" && row.offline === true && row.authRequired === false && row.writeback === false) ||
      !reactNativeTaskRows.some((row) => row.taskId === "rn-bridge:method:paymentmodule-startpayment" && row.status === "ready_for_harmony_mapping" && row.nativeEvidenceCount === 2) ||
      !reactNativeTaskRows.some((row) => row.taskType === "event" && row.status === "needs_native_evidence" && row.priority === "P0") ||
      !reactNativeTaskRows.some((row) => row.taskType === "component" && row.testMatrix.includes("组件渲染/更新/销毁"))) {
    throw new Error("installed materials React Native task JSONL export did not contain handoff-ready rows");
  }
  runInstalled(installedBin, ["materials", reactNativeSample, "--format", "react-native-tasks-csv", "--out", reactNativeTasksCsvPath], consumer);
  const reactNativeTasksCsvContent = fs.existsSync(reactNativeTasksCsvPath) ? fs.readFileSync(reactNativeTasksCsvPath, "utf-8") : "";
  if (!reactNativeTasksCsvContent.startsWith("recordType,schemaVersion,generatedAt,tool,version,projectPath,offline,authRequired,writeback,rank,taskId,") ||
      !reactNativeTasksCsvContent.includes("rn-bridge:method:paymentmodule-startpayment") ||
      !reactNativeTasksCsvContent.includes("ready_for_harmony_mapping") ||
      !reactNativeTasksCsvContent.includes("needs_native_evidence")) {
    throw new Error("installed materials React Native task CSV export did not contain stable handoff columns");
  }

  runInstalled(installedBin, ["materials", reactNativeSample, "--react-native-task-owners-template", "--out", reactNativeTaskOwnersTemplatePath], consumer);
  const reactNativeTaskOwnersTemplate = parseJson(
    fs.readFileSync(reactNativeTaskOwnersTemplatePath, "utf-8"),
    "React Native task owners template"
  );
  if (reactNativeTaskOwnersTemplate.schemaVersion !== "react-native-task-owners.v1" ||
      reactNativeTaskOwnersTemplate.projectPath !== reactNativeSample ||
      reactNativeTaskOwnersTemplate.taskCount !== REACT_NATIVE_TASK_COUNT ||
      Object.keys(reactNativeTaskOwnersTemplate.tasks || {}).length !== REACT_NATIVE_TASK_COUNT ||
      !Object.values(reactNativeTaskOwnersTemplate.tasks || {}).every((item) => item.owner === "TODO_OWNER" && item.team === "TODO_TEAM")) {
    throw new Error("installed React Native task owners template did not contain TODO placeholders for every RN migration task");
  }
  const reactNativeTaskOwnersTemplateReport = parseJson(
    runInstalled(installedBin, ["materials", reactNativeSample, "--json", "--react-native-task-owners", reactNativeTaskOwnersTemplatePath], consumer).stdout,
    "materials React Native task owners template --json"
  );
  if (reactNativeTaskOwnersTemplateReport.summary.reactNativeAssignedTaskCount !== 0 ||
      reactNativeTaskOwnersTemplateReport.summary.reactNativeUnassignedTaskCount !== REACT_NATIVE_TASK_COUNT ||
      reactNativeTaskOwnersTemplateReport.summary.reactNativePlaceholderTaskOwnerCount !== REACT_NATIVE_TASK_COUNT ||
      reactNativeTaskOwnersTemplateReport.reactNativeTaskOwnerReadinessItems.length !== REACT_NATIVE_TASK_COUNT) {
    throw new Error("installed materials did not treat generated React Native task owners template placeholders as unassigned");
  }
  const reactNativeTaskOwnersTemplateGate = runInstalledRaw(
    installedBin,
    ["materials", reactNativeSample, "--json", "--react-native-task-owners", reactNativeTaskOwnersTemplatePath, "--fail-on-react-native-task-owner-gaps"],
    consumer
  );
  if (reactNativeTaskOwnersTemplateGate.error) throw reactNativeTaskOwnersTemplateGate.error;
  if (reactNativeTaskOwnersTemplateGate.status !== 2) {
    throw new Error(`installed React Native task owner gate expected exit 2 for template owners, got ${reactNativeTaskOwnersTemplateGate.status}`);
  }
  if (String(reactNativeTaskOwnersTemplateGate.stderr || "") !== "") {
    throw new Error(`installed React Native task owner gate wrote stderr: ${String(reactNativeTaskOwnersTemplateGate.stderr).trim()}`);
  }
  const reactNativeTaskOwnersTemplateGatePayload = parseJson(
    reactNativeTaskOwnersTemplateGate.stdout,
    "React Native task owner template gate payload"
  );
  if (!reactNativeTaskOwnersTemplateGatePayload.reactNativeTaskOwnerGate ||
      reactNativeTaskOwnersTemplateGatePayload.reactNativeTaskOwnerGate.ok !== false ||
      reactNativeTaskOwnersTemplateGatePayload.reactNativeTaskOwnerGate.failedTaskCount !== REACT_NATIVE_TASK_COUNT ||
      reactNativeTaskOwnersTemplateGatePayload.reactNativeTaskOwnerGate.placeholderTaskCount !== REACT_NATIVE_TASK_COUNT) {
    throw new Error("installed React Native task owner gate did not fail on placeholder owners");
  }
  assertArrayLength(reactNativeTaskOwnersTemplateGatePayload.reactNativeTaskOwnerGate.unassignedTaskIds, REACT_NATIVE_TASK_COUNT, "React Native owner template gate unassignedTaskIds");
  assertArrayLength(reactNativeTaskOwnersTemplateGatePayload.reactNativeTaskOwnerGate.placeholderTaskIds, REACT_NATIVE_TASK_COUNT, "React Native owner template gate placeholderTaskIds");
  assertArrayEmpty(reactNativeTaskOwnersTemplateGatePayload.reactNativeTaskOwnerGate.staleTaskIds, "React Native owner template gate staleTaskIds");

  const reactNativeTaskOwnersReady = JSON.parse(JSON.stringify(reactNativeTaskOwnersTemplate));
  Object.entries(reactNativeTaskOwnersReady.tasks).forEach(([taskId, metadata], index) => {
    metadata.owner = `rn-owner-${index + 1}`;
    metadata.team = "RN Migration";
    metadata.status = "active";
    metadata.priority = taskId.includes(":event:") ? "P0" : metadata.priority;
    metadata.notes = `release smoke RN owner for ${taskId}`;
  });
  fs.writeFileSync(reactNativeTaskOwnersPath, JSON.stringify(reactNativeTaskOwnersReady, null, 2), "utf-8");
  const reactNativeTaskOwnersReadyReport = parseJson(
    runInstalled(installedBin, ["materials", reactNativeSample, "--json", "--react-native-task-owners", reactNativeTaskOwnersPath, "--fail-on-react-native-task-owner-gaps"], consumer).stdout,
    "materials React Native task owners ready --json"
  );
  if (reactNativeTaskOwnersReadyReport.summary.reactNativeAssignedTaskCount !== REACT_NATIVE_TASK_COUNT ||
      reactNativeTaskOwnersReadyReport.summary.reactNativeUnassignedTaskCount !== 0 ||
      reactNativeTaskOwnersReadyReport.summary.reactNativePlaceholderTaskOwnerCount !== 0 ||
      reactNativeTaskOwnersReadyReport.reactNativeTaskOwnerGate.ok !== true) {
    throw new Error("installed materials did not pass React Native task owner gate for real owners");
  }
  assertArrayEmpty(reactNativeTaskOwnersReadyReport.reactNativeTaskOwnerGate.unassignedTaskIds, "React Native owner ready gate unassignedTaskIds");
  assertArrayEmpty(reactNativeTaskOwnersReadyReport.reactNativeTaskOwnerGate.placeholderTaskIds, "React Native owner ready gate placeholderTaskIds");
  assertArrayEmpty(reactNativeTaskOwnersReadyReport.reactNativeTaskOwnerGate.staleTaskIds, "React Native owner ready gate staleTaskIds");
  assertArrayEmpty(reactNativeTaskOwnersReadyReport.reactNativeTaskOwnerGate.failedTaskIds, "React Native owner ready gate failedTaskIds");

  const reactNativeTaskOwnersWrongSchema = JSON.parse(JSON.stringify(reactNativeTaskOwnersReady));
  reactNativeTaskOwnersWrongSchema.schemaVersion = "android-validation-task-owners.v1";
  const reactNativeTaskOwnersWrongSchemaPath = path.join(consumer, "wrong-schema-react-native-task-owners.json");
  fs.writeFileSync(reactNativeTaskOwnersWrongSchemaPath, JSON.stringify(reactNativeTaskOwnersWrongSchema, null, 2), "utf-8");
  const reactNativeTaskOwnersWrongSchemaError = expectInstalledJsonError(
    installedBin,
    ["materials", reactNativeSample, "--json", "--react-native-task-owners", reactNativeTaskOwnersWrongSchemaPath],
    consumer,
    "invalid_config",
    /schemaVersion must be react-native-task-owners\.v1/
  );

  const reactNativeTaskOwnersWrongProjectPath = JSON.parse(JSON.stringify(reactNativeTaskOwnersReady));
  reactNativeTaskOwnersWrongProjectPath.projectPath = androidSample;
  const reactNativeTaskOwnersWrongProjectPathPath = path.join(consumer, "wrong-project-path-react-native-task-owners.json");
  fs.writeFileSync(reactNativeTaskOwnersWrongProjectPathPath, JSON.stringify(reactNativeTaskOwnersWrongProjectPath, null, 2), "utf-8");
  const reactNativeTaskOwnersWrongProjectPathError = expectInstalledJsonError(
    installedBin,
    ["materials", reactNativeSample, "--json", "--react-native-task-owners", reactNativeTaskOwnersWrongProjectPathPath],
    consumer,
    "invalid_config",
    /projectPath must match current project/
  );

  const reactNativeTaskOwnersPartial = {
    schemaVersion: "react-native-task-owners.v1",
    projectPath: reactNativeTaskOwnersTemplate.projectPath,
    tasks: {
      [Object.keys(reactNativeTaskOwnersTemplate.tasks)[0]]: {
        owner: "rn-partial-owner",
        team: "RN Migration",
        status: "active",
        priority: "P0",
        notes: "release smoke first RN task owner"
      },
      "rn-bridge:stale:task": {
        owner: "old-rn-owner",
        team: "Old RN Team",
        status: "watch",
        priority: "P3",
        notes: "release smoke stale RN mapping"
      }
    }
  };
  const reactNativeTaskOwnersPartialPath = path.join(consumer, "partial-react-native-task-owners.json");
  fs.writeFileSync(reactNativeTaskOwnersPartialPath, JSON.stringify(reactNativeTaskOwnersPartial, null, 2), "utf-8");
  const reactNativeTaskOwnersPartialReport = parseJson(
    runInstalled(installedBin, ["materials", reactNativeSample, "--json", "--react-native-task-owners", reactNativeTaskOwnersPartialPath], consumer).stdout,
    "materials React Native task owners partial --json"
  );
  if (reactNativeTaskOwnersPartialReport.summary.reactNativeAssignedTaskCount !== 1 ||
      reactNativeTaskOwnersPartialReport.summary.reactNativeUnassignedTaskCount !== REACT_NATIVE_ONE_TASK_GAP_COUNT ||
      reactNativeTaskOwnersPartialReport.summary.reactNativeStaleTaskOwnerMappingCount !== 1) {
    throw new Error("installed materials did not report React Native partial/stale owner coverage");
  }
  runInstalled(installedBin, ["materials", reactNativeSample, "--format", "react-native-task-owner-readiness-jsonl", "--react-native-task-owners", reactNativeTaskOwnersPartialPath, "--out", reactNativeTaskOwnerReadinessJsonlPath], consumer);
  runInstalled(installedBin, ["materials", reactNativeSample, "--format", "react-native-task-owner-readiness-csv", "--react-native-task-owners", reactNativeTaskOwnersPartialPath, "--out", reactNativeTaskOwnerReadinessCsvPath], consumer);
  const reactNativeTaskOwnerReadinessRows = fs.existsSync(reactNativeTaskOwnerReadinessJsonlPath)
    ? fs.readFileSync(reactNativeTaskOwnerReadinessJsonlPath, "utf-8").trim().split(/\r?\n/).filter(Boolean).map((line) => parseJson(line, "React Native task owner readiness row"))
    : [];
  if (reactNativeTaskOwnerReadinessRows.length !== REACT_NATIVE_TASK_COUNT ||
      !reactNativeTaskOwnerReadinessRows.every((row) => row.recordType === "react_native_task_owner_readiness_item" && row.schemaVersion === "react-native-task-owner-readiness.v1") ||
      !reactNativeTaskOwnerReadinessRows.some((row) => row.type === "stale_task_owner_mapping" && row.taskId === "rn-bridge:stale:task") ||
      !reactNativeTaskOwnerReadinessRows.some((row) => row.type === "unassigned_task")) {
    throw new Error("installed materials React Native task owner readiness export did not contain owner gap and stale mapping rows");
  }
  const reactNativeTaskOwnerReadinessCsvContent = fs.existsSync(reactNativeTaskOwnerReadinessCsvPath) ? fs.readFileSync(reactNativeTaskOwnerReadinessCsvPath, "utf-8") : "";
  if (!reactNativeTaskOwnerReadinessCsvContent.includes("react_native_task_owner_readiness_item") ||
      !reactNativeTaskOwnerReadinessCsvContent.includes("stale_task_owner_mapping") ||
      !reactNativeTaskOwnerReadinessCsvContent.includes("unassigned_task")) {
    throw new Error("installed materials React Native task owner readiness CSV export did not contain stable owner gap rows");
  }

  const reactNativeTaskIds = Object.keys(reactNativeTaskOwnersReady.tasks);
  const firstReactNativeTaskId = reactNativeTaskIds[0];
  const secondReactNativeTaskId = reactNativeTaskIds[1];
  const reactNativeTaskOwnersMissingTeam = JSON.parse(JSON.stringify(reactNativeTaskOwnersReady));
  delete reactNativeTaskOwnersMissingTeam.tasks[firstReactNativeTaskId].team;
  const reactNativeTaskOwnersMissingTeamPath = path.join(consumer, "missing-team-react-native-task-owners.json");
  fs.writeFileSync(reactNativeTaskOwnersMissingTeamPath, JSON.stringify(reactNativeTaskOwnersMissingTeam, null, 2), "utf-8");
  const reactNativeTaskOwnersMissingTeamGate = runInstalledRaw(
    installedBin,
    ["materials", reactNativeSample, "--json", "--react-native-task-owners", reactNativeTaskOwnersMissingTeamPath, "--fail-on-react-native-task-owner-gaps"],
    consumer
  );
  if (reactNativeTaskOwnersMissingTeamGate.status !== 2) {
    throw new Error(`installed React Native task owner gate expected exit 2 for missing team, got ${reactNativeTaskOwnersMissingTeamGate.status}`);
  }
  const reactNativeTaskOwnersMissingTeamPayload = parseJson(
    reactNativeTaskOwnersMissingTeamGate.stdout,
    "materials React Native task owner missing team gate"
  );
  if (!reactNativeTaskOwnersMissingTeamPayload.reactNativeTaskOwnerGate ||
      reactNativeTaskOwnersMissingTeamPayload.summary.reactNativeAssignedTaskCount !== REACT_NATIVE_ONE_TASK_GAP_COUNT ||
      reactNativeTaskOwnersMissingTeamPayload.summary.reactNativeUnassignedTaskCount !== 1 ||
      reactNativeTaskOwnersMissingTeamPayload.reactNativeTaskOwnerGate.failedTaskCount !== 1 ||
      !reactNativeTaskOwnersMissingTeamPayload.reactNativeTaskOwnerReadinessItems.some((item) => item.taskId === firstReactNativeTaskId && item.reason.includes("真实 team"))) {
    throw new Error("installed React Native task owner gate did not fail missing team metadata");
  }
  assertArrayLength(reactNativeTaskOwnersMissingTeamPayload.reactNativeTaskOwnerGate.unassignedTaskIds, 1, "React Native owner missing-team gate unassignedTaskIds");
  assertEqual(reactNativeTaskOwnersMissingTeamPayload.reactNativeTaskOwnerGate.unassignedTaskIds[0], firstReactNativeTaskId, "React Native owner missing-team gate task id");

  runInstalled(installedBin, ["materials", reactNativeSample, "--react-native-task-evidence-template", "--out", reactNativeTaskEvidenceTemplatePath], consumer);
  const reactNativeTaskEvidenceTemplate = parseJson(
    fs.readFileSync(reactNativeTaskEvidenceTemplatePath, "utf-8"),
    "React Native task evidence template"
  );
  if (reactNativeTaskEvidenceTemplate.schemaVersion !== "react-native-task-evidence.v1" ||
      reactNativeTaskEvidenceTemplate.projectPath !== reactNativeSample ||
      reactNativeTaskEvidenceTemplate.taskCount !== REACT_NATIVE_TASK_COUNT ||
      Object.keys(reactNativeTaskEvidenceTemplate.tasks || {}).length !== REACT_NATIVE_TASK_COUNT ||
      !Object.values(reactNativeTaskEvidenceTemplate.tasks || {}).every((item) => item.status === "open" && item.result === "not_run" && item.reviewer === "TODO_REVIEWER" && Array.isArray(item.evidenceRefs) && item.evidenceRefs.includes("TODO_EVIDENCE_REF"))) {
    throw new Error("installed React Native task evidence template did not contain TODO evidence placeholders for every RN task");
  }
  const reactNativeTaskEvidenceTemplateReport = parseJson(
    runInstalled(installedBin, ["materials", reactNativeSample, "--json", "--react-native-task-evidence", reactNativeTaskEvidenceTemplatePath], consumer).stdout,
    "materials React Native task evidence template --json"
  );
  if (reactNativeTaskEvidenceTemplateReport.summary.reactNativeEvidenceClosedTaskCount !== 0 ||
      reactNativeTaskEvidenceTemplateReport.summary.reactNativeEvidenceOpenTaskCount !== REACT_NATIVE_TASK_COUNT ||
      reactNativeTaskEvidenceTemplateReport.summary.reactNativeMissingTaskEvidenceCount !== 0 ||
      reactNativeTaskEvidenceTemplateReport.summary.reactNativeEvidencePlaceholderTaskCount !== REACT_NATIVE_TASK_COUNT ||
      reactNativeTaskEvidenceTemplateReport.reactNativeTaskEvidenceReadinessItems.length !== REACT_NATIVE_TASK_COUNT) {
    throw new Error("installed materials did not treat generated React Native task evidence template placeholders as open evidence gaps");
  }
  const reactNativeTaskEvidenceTemplateGate = runInstalledRaw(
    installedBin,
    ["materials", reactNativeSample, "--json", "--react-native-task-evidence", reactNativeTaskEvidenceTemplatePath, "--fail-on-react-native-task-evidence-gaps"],
    consumer
  );
  if (reactNativeTaskEvidenceTemplateGate.status !== 2) {
    throw new Error(`installed React Native task evidence gate expected exit 2 for template evidence, got ${reactNativeTaskEvidenceTemplateGate.status}`);
  }
  const reactNativeTaskEvidenceTemplateGatePayload = parseJson(
    reactNativeTaskEvidenceTemplateGate.stdout,
    "materials React Native task evidence template gate"
  );
  if (!reactNativeTaskEvidenceTemplateGatePayload.reactNativeTaskEvidenceGate ||
      reactNativeTaskEvidenceTemplateGatePayload.reactNativeTaskEvidenceGate.ok !== false ||
      reactNativeTaskEvidenceTemplateGatePayload.reactNativeTaskEvidenceGate.failedTaskCount !== REACT_NATIVE_TASK_COUNT ||
      reactNativeTaskEvidenceTemplateGatePayload.reactNativeTaskEvidenceGate.placeholderTaskCount !== REACT_NATIVE_TASK_COUNT) {
    throw new Error("installed React Native task evidence gate did not report placeholder evidence failures");
  }
  assertArrayLength(reactNativeTaskEvidenceTemplateGatePayload.reactNativeTaskEvidenceGate.openTaskIds, REACT_NATIVE_TASK_COUNT, "React Native evidence template gate openTaskIds");
  assertArrayEmpty(reactNativeTaskEvidenceTemplateGatePayload.reactNativeTaskEvidenceGate.missingTaskEvidenceIds, "React Native evidence template gate missingTaskEvidenceIds");
  assertArrayLength(reactNativeTaskEvidenceTemplateGatePayload.reactNativeTaskEvidenceGate.placeholderTaskIds, REACT_NATIVE_TASK_COUNT, "React Native evidence template gate placeholderTaskIds");
  assertArrayEmpty(reactNativeTaskEvidenceTemplateGatePayload.reactNativeTaskEvidenceGate.blockedTaskIds, "React Native evidence template gate blockedTaskIds");
  assertArrayEmpty(reactNativeTaskEvidenceTemplateGatePayload.reactNativeTaskEvidenceGate.staleTaskIds, "React Native evidence template gate staleTaskIds");

  const reactNativeTaskEvidenceReady = JSON.parse(JSON.stringify(reactNativeTaskEvidenceTemplate));
  Object.entries(reactNativeTaskEvidenceReady.tasks).forEach(([taskId, metadata], index) => {
    metadata.status = "done";
    metadata.result = "passed";
    metadata.reviewer = `rn-reviewer-${index + 1}`;
    metadata.evidenceRefs = [`docs/rn-migration-evidence.md:${index + 1}`];
    metadata.notes = `release smoke RN evidence for ${taskId}`;
  });
  fs.writeFileSync(reactNativeTaskEvidencePath, JSON.stringify(reactNativeTaskEvidenceReady, null, 2), "utf-8");
  const reactNativeTaskEvidenceReadyReport = parseJson(
    runInstalled(installedBin, ["materials", reactNativeSample, "--json", "--react-native-task-evidence", reactNativeTaskEvidencePath, "--fail-on-react-native-task-evidence-gaps"], consumer).stdout,
    "materials React Native ready task evidence --json"
  );
  if (reactNativeTaskEvidenceReadyReport.summary.reactNativeEvidenceClosedTaskCount !== REACT_NATIVE_TASK_COUNT ||
      reactNativeTaskEvidenceReadyReport.summary.reactNativeEvidenceOpenTaskCount !== 0 ||
      reactNativeTaskEvidenceReadyReport.summary.reactNativeEvidencePlaceholderTaskCount !== 0 ||
      reactNativeTaskEvidenceReadyReport.reactNativeTaskEvidenceGate.ok !== true) {
    throw new Error("installed materials did not pass task evidence gate for fully closed React Native tasks");
  }
  assertArrayEmpty(reactNativeTaskEvidenceReadyReport.reactNativeTaskEvidenceGate.openTaskIds, "React Native evidence ready gate openTaskIds");
  assertArrayEmpty(reactNativeTaskEvidenceReadyReport.reactNativeTaskEvidenceGate.missingTaskEvidenceIds, "React Native evidence ready gate missingTaskEvidenceIds");
  assertArrayEmpty(reactNativeTaskEvidenceReadyReport.reactNativeTaskEvidenceGate.placeholderTaskIds, "React Native evidence ready gate placeholderTaskIds");
  assertArrayEmpty(reactNativeTaskEvidenceReadyReport.reactNativeTaskEvidenceGate.blockedTaskIds, "React Native evidence ready gate blockedTaskIds");
  assertArrayEmpty(reactNativeTaskEvidenceReadyReport.reactNativeTaskEvidenceGate.staleTaskIds, "React Native evidence ready gate staleTaskIds");
  assertArrayEmpty(reactNativeTaskEvidenceReadyReport.reactNativeTaskEvidenceGate.failedTaskIds, "React Native evidence ready gate failedTaskIds");

  const reactNativeTaskEvidenceWrongSchema = JSON.parse(JSON.stringify(reactNativeTaskEvidenceReady));
  reactNativeTaskEvidenceWrongSchema.schemaVersion = "react-native-task-owners.v1";
  const reactNativeTaskEvidenceWrongSchemaPath = path.join(consumer, "wrong-schema-react-native-task-evidence.json");
  fs.writeFileSync(reactNativeTaskEvidenceWrongSchemaPath, JSON.stringify(reactNativeTaskEvidenceWrongSchema, null, 2), "utf-8");
  const reactNativeTaskEvidenceWrongSchemaError = expectInstalledJsonError(
    installedBin,
    ["materials", reactNativeSample, "--json", "--react-native-task-evidence", reactNativeTaskEvidenceWrongSchemaPath],
    consumer,
    "invalid_config",
    /schemaVersion must be react-native-task-evidence\.v1/
  );

  const reactNativeTaskEvidenceWrongProjectPath = JSON.parse(JSON.stringify(reactNativeTaskEvidenceReady));
  reactNativeTaskEvidenceWrongProjectPath.projectPath = androidSample;
  const reactNativeTaskEvidenceWrongProjectPathPath = path.join(consumer, "wrong-project-path-react-native-task-evidence.json");
  fs.writeFileSync(reactNativeTaskEvidenceWrongProjectPathPath, JSON.stringify(reactNativeTaskEvidenceWrongProjectPath, null, 2), "utf-8");
  const reactNativeTaskEvidenceWrongProjectPathError = expectInstalledJsonError(
    installedBin,
    ["materials", reactNativeSample, "--json", "--react-native-task-evidence", reactNativeTaskEvidenceWrongProjectPathPath],
    consumer,
    "invalid_config",
    /projectPath must match current project/
  );

  const reactNativeTaskEvidenceOutsideRef = JSON.parse(JSON.stringify(reactNativeTaskEvidenceReady));
  reactNativeTaskEvidenceOutsideRef.tasks[firstReactNativeTaskId].evidenceRefs = ["../other-project/evidence.md"];
  const reactNativeTaskEvidenceOutsideRefPath = path.join(consumer, "outside-ref-react-native-task-evidence.json");
  fs.writeFileSync(reactNativeTaskEvidenceOutsideRefPath, JSON.stringify(reactNativeTaskEvidenceOutsideRef, null, 2), "utf-8");
  const reactNativeTaskEvidenceOutsideRefError = expectInstalledJsonError(
    installedBin,
    ["materials", reactNativeSample, "--json", "--react-native-task-evidence", reactNativeTaskEvidenceOutsideRefPath],
    consumer,
    "invalid_config",
    /evidenceRefs\[0\] must stay within current project/
  );

  const reactNativeTaskEvidenceAbsoluteRef = JSON.parse(JSON.stringify(reactNativeTaskEvidenceReady));
  reactNativeTaskEvidenceAbsoluteRef.tasks[firstReactNativeTaskId].evidenceRefs = [path.join(reactNativeSample, "docs", "rn-migration-evidence.md")];
  const reactNativeTaskEvidenceAbsoluteRefPath = path.join(consumer, "absolute-ref-react-native-task-evidence.json");
  fs.writeFileSync(reactNativeTaskEvidenceAbsoluteRefPath, JSON.stringify(reactNativeTaskEvidenceAbsoluteRef, null, 2), "utf-8");
  const reactNativeTaskEvidenceAbsoluteRefError = expectInstalledJsonError(
    installedBin,
    ["materials", reactNativeSample, "--json", "--react-native-task-evidence", reactNativeTaskEvidenceAbsoluteRefPath],
    consumer,
    "invalid_config",
    /evidenceRefs\[0\] must be a relative project path/
  );

  const reactNativeTaskEvidenceUrlRef = JSON.parse(JSON.stringify(reactNativeTaskEvidenceReady));
  reactNativeTaskEvidenceUrlRef.tasks[firstReactNativeTaskId].evidenceRefs = ["https://example.com/rn-migration-evidence.md"];
  const reactNativeTaskEvidenceUrlRefPath = path.join(consumer, "url-ref-react-native-task-evidence.json");
  fs.writeFileSync(reactNativeTaskEvidenceUrlRefPath, JSON.stringify(reactNativeTaskEvidenceUrlRef, null, 2), "utf-8");
  const reactNativeTaskEvidenceUrlRefError = expectInstalledJsonError(
    installedBin,
    ["materials", reactNativeSample, "--json", "--react-native-task-evidence", reactNativeTaskEvidenceUrlRefPath],
    consumer,
    "invalid_config",
    /evidenceRefs\[0\] must be a relative project path/
  );

  const reactNativeTaskEvidenceBlank = JSON.parse(JSON.stringify(reactNativeTaskEvidenceReady));
  reactNativeTaskEvidenceBlank.tasks[firstReactNativeTaskId].reviewer = " ";
  const reactNativeTaskEvidenceBlankPath = path.join(consumer, "blank-react-native-task-evidence.json");
  fs.writeFileSync(reactNativeTaskEvidenceBlankPath, JSON.stringify(reactNativeTaskEvidenceBlank, null, 2), "utf-8");
  const reactNativeTaskEvidenceBlankGate = runInstalledRaw(
    installedBin,
    ["materials", reactNativeSample, "--json", "--react-native-task-evidence", reactNativeTaskEvidenceBlankPath, "--fail-on-react-native-task-evidence-gaps"],
    consumer
  );
  if (reactNativeTaskEvidenceBlankGate.status !== 2) {
    throw new Error(`installed React Native task evidence gate expected exit 2 for blank reviewer, got ${reactNativeTaskEvidenceBlankGate.status}`);
  }
  const reactNativeTaskEvidenceBlankPayload = parseJson(
    reactNativeTaskEvidenceBlankGate.stdout,
    "materials React Native task evidence blank reviewer gate"
  );
  if (reactNativeTaskEvidenceBlankPayload.summary.reactNativeEvidenceClosedTaskCount !== REACT_NATIVE_ONE_TASK_GAP_COUNT ||
      reactNativeTaskEvidenceBlankPayload.summary.reactNativeEvidenceOpenTaskCount !== 1 ||
      reactNativeTaskEvidenceBlankPayload.reactNativeTaskEvidenceGate.failedTaskCount !== 1) {
    throw new Error("installed React Native task evidence gate did not treat blank reviewer as missing");
  }
  assertArrayLength(reactNativeTaskEvidenceBlankPayload.reactNativeTaskEvidenceGate.openTaskIds, 1, "React Native evidence blank gate openTaskIds");
  assertEqual(reactNativeTaskEvidenceBlankPayload.reactNativeTaskEvidenceGate.openTaskIds[0], firstReactNativeTaskId, "React Native evidence blank gate open task id");

  const reactNativeTaskEvidencePartial = {
    schemaVersion: "react-native-task-evidence.v1",
    projectPath: reactNativeTaskEvidenceTemplate.projectPath,
    tasks: {
      [firstReactNativeTaskId]: {
        status: "done",
        result: "passed",
        reviewer: "rn-qa-lead",
        evidenceRefs: ["docs/rn-migration-evidence.md:10"],
        notes: "release smoke first RN task closed"
      },
      [secondReactNativeTaskId]: {
        status: "blocked",
        result: "blocked",
        reviewer: "rn-qa-lead",
        evidenceRefs: ["docs/rn-migration-evidence.md:11"],
        notes: "release smoke blocked RN migration task"
      },
      "rn-bridge:stale:evidence": {
        status: "done",
        result: "passed",
        reviewer: "old-rn-qa",
        evidenceRefs: ["docs/old-rn-migration.md:3"],
        notes: "stale evidence mapping"
      }
    }
  };
  const reactNativeTaskEvidencePartialPath = path.join(consumer, "partial-react-native-task-evidence.json");
  fs.writeFileSync(reactNativeTaskEvidencePartialPath, JSON.stringify(reactNativeTaskEvidencePartial, null, 2), "utf-8");
  const reactNativeTaskEvidencePartialReport = parseJson(
    runInstalled(installedBin, ["materials", reactNativeSample, "--json", "--react-native-task-evidence", reactNativeTaskEvidencePartialPath], consumer).stdout,
    "materials React Native partial task evidence --json"
  );
  if (reactNativeTaskEvidencePartialReport.summary.reactNativeEvidenceClosedTaskCount !== 1 ||
      reactNativeTaskEvidencePartialReport.summary.reactNativeEvidenceOpenTaskCount !== REACT_NATIVE_ONE_TASK_GAP_COUNT ||
      reactNativeTaskEvidencePartialReport.summary.reactNativeMissingTaskEvidenceCount !== 1 ||
      reactNativeTaskEvidencePartialReport.summary.reactNativeEvidenceBlockedTaskCount !== 1 ||
      reactNativeTaskEvidencePartialReport.summary.reactNativeStaleTaskEvidenceMappingCount !== 1) {
    throw new Error("installed materials did not expose partial/stale React Native task evidence gaps");
  }
  const reactNativeTaskEvidencePartialGate = runInstalledRaw(
    installedBin,
    ["materials", reactNativeSample, "--json", "--react-native-task-evidence", reactNativeTaskEvidencePartialPath, "--fail-on-react-native-task-evidence-gaps"],
    consumer
  );
  if (reactNativeTaskEvidencePartialGate.status !== 2) {
    throw new Error(`installed React Native task evidence gate expected exit 2 for partial evidence, got ${reactNativeTaskEvidencePartialGate.status}`);
  }
  const reactNativeTaskEvidencePartialGatePayload = parseJson(
    reactNativeTaskEvidencePartialGate.stdout,
    "materials React Native task evidence partial gate"
  );
  assertArrayLength(reactNativeTaskEvidencePartialGatePayload.reactNativeTaskEvidenceGate.openTaskIds, REACT_NATIVE_ONE_TASK_GAP_COUNT, "React Native evidence partial gate openTaskIds");
  assertArrayLength(reactNativeTaskEvidencePartialGatePayload.reactNativeTaskEvidenceGate.missingTaskEvidenceIds, 1, "React Native evidence partial gate missingTaskEvidenceIds");
  assertArrayEmpty(reactNativeTaskEvidencePartialGatePayload.reactNativeTaskEvidenceGate.placeholderTaskIds, "React Native evidence partial gate placeholderTaskIds");
  assertArrayLength(reactNativeTaskEvidencePartialGatePayload.reactNativeTaskEvidenceGate.blockedTaskIds, 1, "React Native evidence partial gate blockedTaskIds");
  assertArrayLength(reactNativeTaskEvidencePartialGatePayload.reactNativeTaskEvidenceGate.staleTaskIds, 1, "React Native evidence partial gate staleTaskIds");
  assertEqual(reactNativeTaskEvidencePartialGatePayload.reactNativeTaskEvidenceGate.staleTaskIds[0], "rn-bridge:stale:evidence", "React Native evidence partial gate stale task id");

  const reactNativeTaskEvidenceRowsPath = path.join(consumer, "react-native-tasks-with-evidence.jsonl");
  runInstalled(installedBin, ["materials", reactNativeSample, "--format", "react-native-tasks-jsonl", "--react-native-task-evidence", reactNativeTaskEvidencePartialPath, "--out", reactNativeTaskEvidenceRowsPath], consumer);
  const reactNativeTaskEvidenceRows = fs.readFileSync(reactNativeTaskEvidenceRowsPath, "utf-8").trim().split(/\r?\n/).map((line) => parseJson(line, "React Native task evidence JSONL row"));
  if (!reactNativeTaskEvidenceRows.some((row) => row.taskEvidenceReviewer === "rn-qa-lead" && row.taskClosureReady === true && row.evidenceGateEnabled === false) ||
      !reactNativeTaskEvidenceRows.some((row) => row.taskEvidenceBlocked === true && row.evidenceReadinessType === "blocked_task_evidence") ||
      !reactNativeTaskEvidenceRows.some((row) => row.evidenceReadinessType === "missing_task_evidence")) {
    throw new Error("installed React Native task export did not include task evidence/readiness fields");
  }

  runInstalled(installedBin, ["materials", reactNativeSample, "--format", "react-native-task-evidence-readiness-jsonl", "--react-native-task-evidence", reactNativeTaskEvidencePartialPath, "--out", reactNativeTaskEvidenceReadinessJsonlPath], consumer);
  const reactNativeTaskEvidenceReadinessRows = fs.readFileSync(reactNativeTaskEvidenceReadinessJsonlPath, "utf-8").trim().split(/\r?\n/).map((line) => parseJson(line, "React Native task evidence readiness JSONL row"));
  if (reactNativeTaskEvidenceReadinessRows.length !== REACT_NATIVE_TASK_COUNT ||
      !reactNativeTaskEvidenceReadinessRows.every((row) => row.recordType === "react_native_task_evidence_readiness_item" && row.schemaVersion === "react-native-task-evidence-readiness.v1" && row.offline === true && row.authRequired === false && row.writeback === false) ||
      !reactNativeTaskEvidenceReadinessRows.some((row) => row.type === "blocked_task_evidence" && row.taskId === secondReactNativeTaskId && row.evidenceBlocked === true) ||
      !reactNativeTaskEvidenceReadinessRows.some((row) => row.type === "stale_task_evidence_mapping" && row.taskId === "rn-bridge:stale:evidence")) {
    throw new Error("installed React Native task evidence readiness JSONL did not preserve blocked/stale gaps");
  }
  runInstalled(installedBin, ["materials", reactNativeSample, "--format", "react-native-task-evidence-readiness-csv", "--react-native-task-evidence", reactNativeTaskEvidencePartialPath, "--out", reactNativeTaskEvidenceReadinessCsvPath], consumer);
  const reactNativeTaskEvidenceReadinessCsvContent = fs.readFileSync(reactNativeTaskEvidenceReadinessCsvPath, "utf-8");
  if (!reactNativeTaskEvidenceReadinessCsvContent.startsWith("recordType,schemaVersion,generatedAt,tool,version,projectPath,taskEvidencePath,offline,authRequired,writeback,") ||
      !reactNativeTaskEvidenceReadinessCsvContent.includes("blocked_task_evidence") ||
      !reactNativeTaskEvidenceReadinessCsvContent.includes("stale_task_evidence_mapping")) {
    throw new Error("installed React Native task evidence readiness CSV did not contain stable handoff columns");
  }

  const reactNativeTaskReadinessMissingGate = runInstalledRaw(
    installedBin,
    ["materials", reactNativeSample, "--json", "--fail-on-react-native-task-readiness-gaps"],
    consumer
  );
  if (reactNativeTaskReadinessMissingGate.status !== 2) {
    throw new Error(`installed React Native task readiness gate expected exit 2 without owner/evidence files, got ${reactNativeTaskReadinessMissingGate.status}`);
  }
  const reactNativeTaskReadinessMissingGatePayload = parseJson(
    reactNativeTaskReadinessMissingGate.stdout,
    "materials React Native task readiness missing gate"
  );
  if (!reactNativeTaskReadinessMissingGatePayload.reactNativeTaskReadinessGate ||
      reactNativeTaskReadinessMissingGatePayload.reactNativeTaskReadinessGate.missingTaskOwnersPath !== true ||
      reactNativeTaskReadinessMissingGatePayload.reactNativeTaskReadinessGate.missingTaskEvidencePath !== true ||
      reactNativeTaskReadinessMissingGatePayload.reactNativeTaskReadinessGate.failedTaskCount !== REACT_NATIVE_TASK_COUNT ||
      reactNativeTaskReadinessMissingGatePayload.reactNativeTaskReadinessGate.ownerAndEvidenceGapTaskCount !== REACT_NATIVE_TASK_COUNT) {
    throw new Error("installed React Native task readiness gate did not report missing owner/evidence files");
  }

  const reactNativeTaskReadinessReadyRowsPath = path.join(consumer, "react-native-task-readiness-ready.jsonl");
  runInstalled(installedBin, ["materials", reactNativeSample, "--format", "react-native-task-readiness-jsonl", "--react-native-task-owners", reactNativeTaskOwnersPath, "--react-native-task-evidence", reactNativeTaskEvidencePath, "--out", reactNativeTaskReadinessReadyRowsPath], consumer);
  const reactNativeTaskReadinessReadyRows = fs.readFileSync(reactNativeTaskReadinessReadyRowsPath, "utf-8").trim().split(/\r?\n/).map((line) => parseJson(line, "React Native ready task readiness JSONL row"));
  if (reactNativeTaskReadinessReadyRows.length !== REACT_NATIVE_TASK_COUNT ||
      !reactNativeTaskReadinessReadyRows.every((row) => row.readyForMigrationReview === true && row.readinessState === "ready_for_migration_review" && row.nextAction.includes("人工 RN 迁移复核"))) {
    throw new Error("installed React Native task readiness JSONL did not report fully ready owner/evidence rows");
  }
  const reactNativeTaskReadinessReadyGate = parseJson(
    runInstalled(installedBin, ["materials", reactNativeSample, "--json", "--react-native-task-owners", reactNativeTaskOwnersPath, "--react-native-task-evidence", reactNativeTaskEvidencePath, "--fail-on-react-native-task-readiness-gaps"], consumer).stdout,
    "materials React Native task readiness ready gate"
  );
  if (!reactNativeTaskReadinessReadyGate.reactNativeTaskReadinessGate ||
      reactNativeTaskReadinessReadyGate.reactNativeTaskReadinessGate.ok !== true ||
      reactNativeTaskReadinessReadyGate.reactNativeTaskReadinessGate.readyTaskCount !== REACT_NATIVE_TASK_COUNT ||
      reactNativeTaskReadinessReadyGate.reactNativeTaskReadinessGate.failedTaskCount !== 0 ||
      reactNativeTaskReadinessReadyGate.reactNativeTaskReadinessGate.readyTaskIds.length !== REACT_NATIVE_TASK_COUNT ||
      reactNativeTaskReadinessReadyGate.reactNativeTaskReadinessGate.failedTaskIds.length !== 0) {
    throw new Error("installed React Native task readiness gate did not pass fully ready owner/evidence metadata");
  }

  const reactNativeTaskReadinessMissingTeamGate = runInstalledRaw(
    installedBin,
    ["materials", reactNativeSample, "--json", "--react-native-task-owners", reactNativeTaskOwnersMissingTeamPath, "--react-native-task-evidence", reactNativeTaskEvidencePath, "--fail-on-react-native-task-readiness-gaps"],
    consumer
  );
  if (reactNativeTaskReadinessMissingTeamGate.status !== 2) {
    throw new Error(`installed React Native task readiness gate expected exit 2 for missing team, got ${reactNativeTaskReadinessMissingTeamGate.status}`);
  }
  const reactNativeTaskReadinessMissingTeamPayload = parseJson(
    reactNativeTaskReadinessMissingTeamGate.stdout,
    "materials React Native task readiness missing team gate"
  );
  if (!reactNativeTaskReadinessMissingTeamPayload.reactNativeTaskReadinessGate ||
      reactNativeTaskReadinessMissingTeamPayload.reactNativeTaskReadinessGate.readyTaskCount !== REACT_NATIVE_ONE_TASK_GAP_COUNT ||
      reactNativeTaskReadinessMissingTeamPayload.reactNativeTaskReadinessGate.failedTaskCount !== 1 ||
      reactNativeTaskReadinessMissingTeamPayload.reactNativeTaskReadinessGate.ownerGapTaskCount !== 1 ||
      reactNativeTaskReadinessMissingTeamPayload.reactNativeTaskReadinessGate.ownerGapTaskIds[0] !== firstReactNativeTaskId) {
    throw new Error("installed React Native task readiness gate did not fail missing team metadata");
  }

  runInstalled(installedBin, ["materials", reactNativeSample, "--format", "react-native-task-readiness-jsonl", "--react-native-task-owners", reactNativeTaskOwnersPartialPath, "--react-native-task-evidence", reactNativeTaskEvidencePartialPath, "--out", reactNativeTaskReadinessJsonlPath], consumer);
  const reactNativeTaskReadinessRows = fs.readFileSync(reactNativeTaskReadinessJsonlPath, "utf-8").trim().split(/\r?\n/).map((line) => parseJson(line, "React Native task readiness JSONL row"));
  if (reactNativeTaskReadinessRows.length !== REACT_NATIVE_TASK_COUNT ||
      !reactNativeTaskReadinessRows.every((row) => row.recordType === "react_native_task_readiness" && row.schemaVersion === "react-native-task-readiness.v1" && row.offline === true && row.authRequired === false && row.writeback === false) ||
      !reactNativeTaskReadinessRows.some((row) => row.taskOwner === "rn-partial-owner" && row.taskAssignmentReady === true && row.taskClosureReady === true && row.readyForMigrationReview === true) ||
      !reactNativeTaskReadinessRows.some((row) => row.readinessState === "blocked" && Array.isArray(row.blockingReasons) && row.blockingReasons.includes("blocked_task_evidence")) ||
      !reactNativeTaskReadinessRows.some((row) => row.readinessState === "owner_and_evidence_gaps" && row.ownerReadinessType === "unassigned_task" && row.evidenceReadinessType === "missing_task_evidence")) {
    throw new Error("installed React Native task readiness JSONL did not combine owner/evidence readiness state");
  }
  runInstalled(installedBin, ["materials", reactNativeSample, "--format", "react-native-task-readiness-csv", "--react-native-task-owners", reactNativeTaskOwnersPartialPath, "--react-native-task-evidence", reactNativeTaskEvidencePartialPath, "--out", reactNativeTaskReadinessCsvPath], consumer);
  const reactNativeTaskReadinessCsvContent = fs.readFileSync(reactNativeTaskReadinessCsvPath, "utf-8");
  if (!reactNativeTaskReadinessCsvContent.startsWith("recordType,schemaVersion,generatedAt,tool,version,projectPath,taskOwnersPath,taskEvidencePath,offline,authRequired,writeback,") ||
      !reactNativeTaskReadinessCsvContent.includes("ready_for_migration_review") ||
      !reactNativeTaskReadinessCsvContent.includes("owner_and_evidence_gaps")) {
    throw new Error("installed React Native task readiness CSV did not contain stable status board columns");
  }
  const reactNativeTaskReadinessPartialGate = runInstalledRaw(
    installedBin,
    ["materials", reactNativeSample, "--json", "--react-native-task-owners", reactNativeTaskOwnersPartialPath, "--react-native-task-evidence", reactNativeTaskEvidencePartialPath, "--fail-on-react-native-task-readiness-gaps"],
    consumer
  );
  if (reactNativeTaskReadinessPartialGate.status !== 2) {
    throw new Error(`installed React Native task readiness gate expected exit 2 for partial owner/evidence metadata, got ${reactNativeTaskReadinessPartialGate.status}`);
  }
  const reactNativeTaskReadinessPartialGatePayload = parseJson(
    reactNativeTaskReadinessPartialGate.stdout,
    "materials React Native task readiness partial gate"
  );
  if (!reactNativeTaskReadinessPartialGatePayload.reactNativeTaskReadinessGate ||
      reactNativeTaskReadinessPartialGatePayload.reactNativeTaskReadinessGate.ok !== false ||
      reactNativeTaskReadinessPartialGatePayload.reactNativeTaskReadinessGate.readyTaskCount !== 1 ||
      reactNativeTaskReadinessPartialGatePayload.reactNativeTaskReadinessGate.failedTaskCount !== REACT_NATIVE_ONE_TASK_GAP_COUNT ||
      reactNativeTaskReadinessPartialGatePayload.reactNativeTaskReadinessGate.blockedTaskCount !== 1 ||
      reactNativeTaskReadinessPartialGatePayload.reactNativeTaskReadinessGate.ownerAndEvidenceGapTaskCount !== 1) {
    throw new Error("installed React Native task readiness gate did not report partial readiness failures");
  }
  assertArrayLength(reactNativeTaskReadinessPartialGatePayload.reactNativeTaskReadinessGate.readyTaskIds, 1, "React Native readiness partial gate readyTaskIds");
  assertArrayLength(reactNativeTaskReadinessPartialGatePayload.reactNativeTaskReadinessGate.blockedTaskIds, 1, "React Native readiness partial gate blockedTaskIds");
  assertArrayLength(reactNativeTaskReadinessPartialGatePayload.reactNativeTaskReadinessGate.ownerAndEvidenceGapTaskIds, 1, "React Native readiness partial gate ownerAndEvidenceGapTaskIds");

  runInstalled(installedBin, ["materials", reactNativeSample, "--bundle-out", materialsBundleDir], consumer);
  const expectedMaterialsBundleFiles = [
    "harmonyos-materials.json",
    "harmonyos-materials.md",
    "flutter-migration-tasks.jsonl",
    "flutter-migration-tasks.csv",
    "flutter-channel-contracts.jsonl",
    "flutter-channel-contracts.csv",
    "flutter-api-surface-review-readiness.jsonl",
    "flutter-api-surface-review-readiness.csv",
    "flutter-task-owner-readiness.jsonl",
    "flutter-task-owner-readiness.csv",
    "flutter-task-evidence-readiness.jsonl",
    "flutter-task-evidence-readiness.csv",
    "flutter-task-readiness.jsonl",
    "flutter-task-readiness.csv",
    "arkts-permission-gaps.jsonl",
    "arkts-permission-gaps.csv",
    "arkts-permission-gap-owner-readiness.jsonl",
    "arkts-permission-gap-owner-readiness.csv",
    "arkts-permission-gap-evidence-readiness.jsonl",
    "arkts-permission-gap-evidence-readiness.csv",
    "react-native-migration-tasks.jsonl",
    "react-native-migration-tasks.csv",
    "react-native-task-owner-readiness.jsonl",
    "react-native-task-owner-readiness.csv",
    "react-native-task-evidence-readiness.jsonl",
    "react-native-task-evidence-readiness.csv",
    "react-native-task-readiness.jsonl",
    "react-native-task-readiness.csv",
    "deveco-build-log-tasks.jsonl",
    "deveco-build-log-tasks.csv",
    "deveco-build-log-owner-workload.jsonl",
    "deveco-build-log-owner-workload.csv",
    "deveco-build-log-task-owner-readiness.jsonl",
    "deveco-build-log-task-owner-readiness.csv",
    "deveco-build-log-task-evidence-readiness.jsonl",
    "deveco-build-log-task-evidence-readiness.csv",
    "deveco-build-log-task-readiness.jsonl",
    "deveco-build-log-task-readiness.csv",
    "android-validation-tasks.jsonl",
    "android-validation-tasks.csv",
    "android-validation-task-readiness.jsonl",
    "android-validation-task-readiness.csv",
    "android-validation-task-owner-readiness.jsonl",
    "android-validation-task-owner-readiness.csv",
    "android-validation-task-evidence-readiness.jsonl",
    "android-validation-task-evidence-readiness.csv",
    "materials-bundle-manifest.json"
  ];
  for (const fileName of expectedMaterialsBundleFiles) {
    if (!fs.existsSync(path.join(materialsBundleDir, fileName))) {
      throw new Error(`installed materials bundle did not write ${fileName}`);
    }
  }
  const materialsBundleManifest = parseJson(
    fs.readFileSync(path.join(materialsBundleDir, "materials-bundle-manifest.json"), "utf-8"),
    "materials bundle manifest"
  );
  if (materialsBundleManifest.recordType !== "materials_handoff_bundle" || materialsBundleManifest.schemaVersion !== "materials-bundle.v1") {
    throw new Error("installed materials bundle manifest did not report expected schema");
  }
  if (materialsBundleManifest.offline !== true || materialsBundleManifest.authRequired !== false || materialsBundleManifest.writeback !== false) {
    throw new Error("installed materials bundle manifest overclaimed runtime boundaries");
  }
  if (materialsBundleManifest.summary.reactNativeMigrationTaskCount !== 3 ||
      materialsBundleManifest.summary.reactNativeMigrationGapTaskCount !== 2 ||
      materialsBundleManifest.summary.reactNativeMigrationReadyTaskCount !== 1) {
    throw new Error("installed materials bundle manifest did not summarize React Native task counts");
  }
  if (materialsBundleManifest.summary.flutterMigrationTaskCount !== 0 ||
      materialsBundleManifest.summary.flutterMigrationGapTaskCount !== 0 ||
      materialsBundleManifest.summary.flutterMigrationReadyTaskCount !== 0 ||
      materialsBundleManifest.summary.flutterChannelContractCount !== 0 ||
      materialsBundleManifest.summary.flutterChannelContractReadyCount !== 0 ||
      materialsBundleManifest.summary.flutterChannelContractGapCount !== 0) {
    throw new Error("installed React Native materials bundle unexpectedly reported Flutter migration tasks");
  }
  if (materialsBundleManifest.summary.flutterAssignedTaskCount !== 0 ||
      materialsBundleManifest.summary.flutterUnassignedTaskCount !== 0 ||
      materialsBundleManifest.summary.flutterPlaceholderTaskOwnerCount !== 0 ||
      materialsBundleManifest.summary.flutterStaleTaskOwnerMappingCount !== 0 ||
      materialsBundleManifest.summary.flutterTaskOwnerReadinessItemCount !== 0 ||
      materialsBundleManifest.summary.flutterTaskOwnerGateOk !== true) {
    throw new Error("installed materials bundle manifest did not summarize disabled Flutter task owner gate state");
  }
  if (materialsBundleManifest.summary.flutterEvidenceClosedTaskCount !== 0 ||
      materialsBundleManifest.summary.flutterEvidenceOpenTaskCount !== 0 ||
      materialsBundleManifest.summary.flutterMissingTaskEvidenceCount !== 0 ||
      materialsBundleManifest.summary.flutterEvidencePlaceholderTaskCount !== 0 ||
      materialsBundleManifest.summary.flutterEvidenceBlockedTaskCount !== 0 ||
      materialsBundleManifest.summary.flutterStaleTaskEvidenceMappingCount !== 0 ||
      materialsBundleManifest.summary.flutterTaskEvidenceReadinessItemCount !== 0 ||
      materialsBundleManifest.summary.flutterTaskEvidenceGateOk !== true ||
      materialsBundleManifest.summary.flutterTaskReadinessReadyCount !== 0 ||
      materialsBundleManifest.summary.flutterTaskReadinessBlockedCount !== 0 ||
      materialsBundleManifest.summary.flutterTaskReadinessGateOk !== true) {
    throw new Error("installed materials bundle manifest did not summarize disabled Flutter task evidence gate state");
  }
  if (materialsBundleManifest.summary.reactNativeTaskOwnerReadinessItemCount !== 0 ||
      materialsBundleManifest.summary.reactNativeTaskOwnerGateOk !== true) {
    throw new Error("installed materials bundle manifest did not summarize disabled React Native task owner gate state");
  }
  if (materialsBundleManifest.summary.reactNativeTaskEvidenceReadinessItemCount !== 0 ||
      materialsBundleManifest.summary.reactNativeTaskEvidenceGateOk !== true ||
      materialsBundleManifest.summary.reactNativeTaskReadinessReadyCount !== 0 ||
      materialsBundleManifest.summary.reactNativeTaskReadinessBlockedCount !== 0 ||
      materialsBundleManifest.summary.reactNativeTaskReadinessGateOk !== true) {
    throw new Error("installed materials bundle manifest did not summarize disabled React Native task evidence/readiness gate state");
  }
  if (materialsBundleManifest.summary.androidValidationTaskCount !== 0) {
    throw new Error("installed React Native materials bundle unexpectedly reported Android validation tasks");
  }
  if (materialsBundleManifest.summary.arktsPermissionGapCount !== 0 ||
      materialsBundleManifest.summary.arktsPermissionGapAssignedCount !== 0 ||
      materialsBundleManifest.summary.arktsPermissionGapUnassignedCount !== 0 ||
      materialsBundleManifest.summary.arktsPermissionGapPlaceholderOwnerCount !== 0 ||
      materialsBundleManifest.summary.arktsPermissionGapStaleOwnerMappingCount !== 0 ||
      materialsBundleManifest.summary.arktsPermissionGapOwnerReadinessItemCount !== 0 ||
      materialsBundleManifest.summary.arktsPermissionGapOwnerGateOk !== true ||
      materialsBundleManifest.summary.arktsPermissionGapEvidenceClosedCount !== 0 ||
      materialsBundleManifest.summary.arktsPermissionGapEvidenceOpenCount !== 0 ||
      materialsBundleManifest.summary.arktsPermissionGapMissingEvidenceCount !== 0 ||
      materialsBundleManifest.summary.arktsPermissionGapEvidencePlaceholderCount !== 0 ||
      materialsBundleManifest.summary.arktsPermissionGapStaleEvidenceMappingCount !== 0 ||
      materialsBundleManifest.summary.arktsPermissionGapEvidenceReadinessItemCount !== 0 ||
      materialsBundleManifest.summary.arktsPermissionGapEvidenceGateOk !== true) {
    throw new Error("installed React Native materials bundle unexpectedly reported ArkTS permission gaps");
  }
  if (materialsBundleManifest.summary.devecoBuildLogTaskCount !== 0) {
    throw new Error("installed React Native materials bundle unexpectedly reported DevEco build-log tasks");
  }
  if (!Array.isArray(materialsBundleManifest.files) || materialsBundleManifest.files.length !== expectedMaterialsBundleFiles.length ||
      !expectedMaterialsBundleFiles.every((fileName) => materialsBundleManifest.files.some((file) => file.fileName === fileName && fs.existsSync(file.path)))) {
    throw new Error("installed materials bundle manifest file list did not match written files");
  }
  if (!materialsBundleManifest.files.some((file) => file.fileName === "react-native-task-owner-readiness.jsonl" && file.recordCount === 0)) {
    throw new Error("installed materials bundle manifest did not record empty React Native owner readiness export");
  }
  if (!materialsBundleManifest.files.some((file) => file.fileName === "react-native-task-evidence-readiness.jsonl" && file.recordCount === 0)) {
    throw new Error("installed materials bundle manifest did not record empty React Native evidence readiness export");
  }
  if (!materialsBundleManifest.files.some((file) => file.fileName === "react-native-task-readiness.jsonl" && file.recordCount === REACT_NATIVE_TASK_COUNT)) {
    throw new Error("installed materials bundle manifest did not record React Native task readiness export rows");
  }
  if (!materialsBundleManifest.files.some((file) => file.fileName === "flutter-migration-tasks.jsonl" && file.recordCount === 0)) {
    throw new Error("installed materials bundle manifest did not record empty Flutter JSONL export");
  }
  if (!materialsBundleManifest.files.some((file) => file.fileName === "flutter-migration-tasks.csv" && file.recordCount === 0)) {
    throw new Error("installed materials bundle manifest did not record empty Flutter CSV export");
  }
  if (!materialsBundleManifest.files.some((file) => file.fileName === "flutter-channel-contracts.jsonl" && file.recordCount === 0)) {
    throw new Error("installed materials bundle manifest did not record empty Flutter channel contract JSONL export");
  }
  if (!materialsBundleManifest.files.some((file) => file.fileName === "flutter-channel-contracts.csv" && file.recordCount === 0)) {
    throw new Error("installed materials bundle manifest did not record empty Flutter channel contract CSV export");
  }
  if (!materialsBundleManifest.files.some((file) => file.fileName === "flutter-api-surface-review-readiness.jsonl" && file.recordCount === 0)) {
    throw new Error("installed materials bundle manifest did not record empty Flutter API surface review readiness export");
  }
  if (!materialsBundleManifest.files.some((file) => file.fileName === "flutter-api-surface-review-readiness.csv" && file.recordCount === 0)) {
    throw new Error("installed materials bundle manifest did not record empty Flutter API surface review readiness CSV export");
  }
  if (!materialsBundleManifest.files.some((file) => file.fileName === "flutter-task-owner-readiness.jsonl" && file.recordCount === 0)) {
    throw new Error("installed materials bundle manifest did not record empty Flutter owner readiness export");
  }
  if (!materialsBundleManifest.files.some((file) => file.fileName === "flutter-task-owner-readiness.csv" && file.recordCount === 0)) {
    throw new Error("installed materials bundle manifest did not record empty Flutter owner readiness CSV export");
  }
  if (!materialsBundleManifest.files.some((file) => file.fileName === "flutter-task-evidence-readiness.jsonl" && file.recordCount === 0)) {
    throw new Error("installed materials bundle manifest did not record empty Flutter evidence readiness export");
  }
  if (!materialsBundleManifest.files.some((file) => file.fileName === "flutter-task-evidence-readiness.csv" && file.recordCount === 0)) {
    throw new Error("installed materials bundle manifest did not record empty Flutter evidence readiness CSV export");
  }
  if (!materialsBundleManifest.files.some((file) => file.fileName === "flutter-task-readiness.jsonl" && file.recordCount === 0)) {
    throw new Error("installed materials bundle manifest did not record empty Flutter task readiness export");
  }
  if (!materialsBundleManifest.files.some((file) => file.fileName === "flutter-task-readiness.csv" && file.recordCount === 0)) {
    throw new Error("installed materials bundle manifest did not record empty Flutter task readiness CSV export");
  }
  if (!materialsBundleManifest.files.some((file) => file.fileName === "arkts-permission-gaps.jsonl" && file.recordCount === 0)) {
    throw new Error("installed materials bundle manifest did not record empty ArkTS permission gap JSONL export");
  }
  if (!materialsBundleManifest.files.some((file) => file.fileName === "arkts-permission-gaps.csv" && file.recordCount === 0)) {
    throw new Error("installed materials bundle manifest did not record empty ArkTS permission gap CSV export");
  }
  if (!materialsBundleManifest.files.some((file) => file.fileName === "arkts-permission-gap-owner-readiness.jsonl" && file.recordCount === 0)) {
    throw new Error("installed materials bundle manifest did not record empty ArkTS permission gap owner readiness JSONL export");
  }
  if (!materialsBundleManifest.files.some((file) => file.fileName === "arkts-permission-gap-owner-readiness.csv" && file.recordCount === 0)) {
    throw new Error("installed materials bundle manifest did not record empty ArkTS permission gap owner readiness CSV export");
  }
  if (!materialsBundleManifest.files.some((file) => file.fileName === "arkts-permission-gap-evidence-readiness.jsonl" && file.recordCount === 0)) {
    throw new Error("installed materials bundle manifest did not record empty ArkTS permission gap evidence readiness JSONL export");
  }
  if (!materialsBundleManifest.files.some((file) => file.fileName === "arkts-permission-gap-evidence-readiness.csv" && file.recordCount === 0)) {
    throw new Error("installed materials bundle manifest did not record empty ArkTS permission gap evidence readiness CSV export");
  }
  if (!materialsBundleManifest.gates || !materialsBundleManifest.gates.flutterTaskOwner ||
      materialsBundleManifest.gates.flutterTaskOwner.enabled !== false ||
      materialsBundleManifest.gates.flutterTaskOwner.ok !== true ||
      materialsBundleManifest.gates.flutterTaskOwner.scope !== "flutter_task_owner_readiness" ||
      materialsBundleManifest.gates.flutterTaskOwner.failedTaskCount !== 0) {
    throw new Error("installed materials bundle manifest did not preserve disabled Flutter task owner gate");
  }
  assertArrayEmpty(materialsBundleManifest.gates.flutterTaskOwner.unassignedTaskIds, "Flutter bundle owner unassignedTaskIds");
  assertArrayEmpty(materialsBundleManifest.gates.flutterTaskOwner.placeholderTaskIds, "Flutter bundle owner placeholderTaskIds");
  assertArrayEmpty(materialsBundleManifest.gates.flutterTaskOwner.staleTaskIds, "Flutter bundle owner staleTaskIds");
  assertArrayEmpty(materialsBundleManifest.gates.flutterTaskOwner.failedTaskIds, "Flutter bundle owner failedTaskIds");
  if (!materialsBundleManifest.gates.flutterTaskEvidence ||
      materialsBundleManifest.gates.flutterTaskEvidence.enabled !== false ||
      materialsBundleManifest.gates.flutterTaskEvidence.ok !== true ||
      materialsBundleManifest.gates.flutterTaskEvidence.scope !== "flutter_task_evidence_closure" ||
      materialsBundleManifest.gates.flutterTaskEvidence.failedTaskCount !== 0) {
    throw new Error("installed materials bundle manifest did not preserve disabled Flutter task evidence gate");
  }
  assertArrayEmpty(materialsBundleManifest.gates.flutterTaskEvidence.openTaskIds, "Flutter bundle evidence openTaskIds");
  assertArrayEmpty(materialsBundleManifest.gates.flutterTaskEvidence.missingTaskEvidenceIds, "Flutter bundle evidence missingTaskEvidenceIds");
  assertArrayEmpty(materialsBundleManifest.gates.flutterTaskEvidence.placeholderTaskIds, "Flutter bundle evidence placeholderTaskIds");
  assertArrayEmpty(materialsBundleManifest.gates.flutterTaskEvidence.blockedTaskIds, "Flutter bundle evidence blockedTaskIds");
  assertArrayEmpty(materialsBundleManifest.gates.flutterTaskEvidence.staleTaskIds, "Flutter bundle evidence staleTaskIds");
  assertArrayEmpty(materialsBundleManifest.gates.flutterTaskEvidence.failedTaskIds, "Flutter bundle evidence failedTaskIds");
  if (!materialsBundleManifest.gates.flutterTaskReadiness ||
      materialsBundleManifest.gates.flutterTaskReadiness.enabled !== false ||
      materialsBundleManifest.gates.flutterTaskReadiness.ok !== true ||
      materialsBundleManifest.gates.flutterTaskReadiness.scope !== "flutter_task_migration_readiness" ||
      materialsBundleManifest.gates.flutterTaskReadiness.failedTaskCount !== 0) {
    throw new Error("installed materials bundle manifest did not preserve disabled Flutter task readiness gate");
  }
  assertArrayEmpty(materialsBundleManifest.gates.flutterTaskReadiness.readyTaskIds, "Flutter bundle readiness readyTaskIds");
  assertArrayEmpty(materialsBundleManifest.gates.flutterTaskReadiness.blockedTaskIds, "Flutter bundle readiness blockedTaskIds");
  assertArrayEmpty(materialsBundleManifest.gates.flutterTaskReadiness.ownerGapTaskIds, "Flutter bundle readiness ownerGapTaskIds");
  assertArrayEmpty(materialsBundleManifest.gates.flutterTaskReadiness.evidenceGapTaskIds, "Flutter bundle readiness evidenceGapTaskIds");
  assertArrayEmpty(materialsBundleManifest.gates.flutterTaskReadiness.ownerAndEvidenceGapTaskIds, "Flutter bundle readiness ownerAndEvidenceGapTaskIds");
  assertArrayEmpty(materialsBundleManifest.gates.flutterTaskReadiness.failedTaskIds, "Flutter bundle readiness failedTaskIds");
  if (!materialsBundleManifest.gates.flutterApiSurfaceReview ||
      materialsBundleManifest.gates.flutterApiSurfaceReview.enabled !== false ||
      materialsBundleManifest.gates.flutterApiSurfaceReview.ok !== true ||
      materialsBundleManifest.gates.flutterApiSurfaceReview.scope !== "flutter_api_surface_permission_privacy_review" ||
      materialsBundleManifest.gates.flutterApiSurfaceReview.failedReviewCount !== 0) {
    throw new Error("installed materials bundle manifest did not preserve disabled Flutter API surface review gate");
  }
  assertArrayEmpty(materialsBundleManifest.gates.flutterApiSurfaceReview.openReviewIds, "Flutter bundle API surface review openReviewIds");
  assertArrayEmpty(materialsBundleManifest.gates.flutterApiSurfaceReview.missingReviewIds, "Flutter bundle API surface review missingReviewIds");
  assertArrayEmpty(materialsBundleManifest.gates.flutterApiSurfaceReview.placeholderReviewIds, "Flutter bundle API surface review placeholderReviewIds");
  assertArrayEmpty(materialsBundleManifest.gates.flutterApiSurfaceReview.blockedReviewIds, "Flutter bundle API surface review blockedReviewIds");
  assertArrayEmpty(materialsBundleManifest.gates.flutterApiSurfaceReview.staleReviewIds, "Flutter bundle API surface review staleReviewIds");
  assertArrayEmpty(materialsBundleManifest.gates.flutterApiSurfaceReview.failedReviewIds, "Flutter bundle API surface review failedReviewIds");
  if (!materialsBundleManifest.gates || !materialsBundleManifest.gates.reactNativeTaskOwner ||
      materialsBundleManifest.gates.reactNativeTaskOwner.enabled !== false ||
      materialsBundleManifest.gates.reactNativeTaskOwner.ok !== true ||
      materialsBundleManifest.gates.reactNativeTaskOwner.scope !== "react_native_task_owner_readiness" ||
      materialsBundleManifest.gates.reactNativeTaskOwner.failedTaskCount !== 0) {
    throw new Error("installed materials bundle manifest did not preserve disabled React Native task owner gate");
  }
  assertArrayEmpty(materialsBundleManifest.gates.reactNativeTaskOwner.unassignedTaskIds, "React Native bundle owner unassignedTaskIds");
  assertArrayEmpty(materialsBundleManifest.gates.reactNativeTaskOwner.placeholderTaskIds, "React Native bundle owner placeholderTaskIds");
  assertArrayEmpty(materialsBundleManifest.gates.reactNativeTaskOwner.staleTaskIds, "React Native bundle owner staleTaskIds");
  assertArrayEmpty(materialsBundleManifest.gates.reactNativeTaskOwner.failedTaskIds, "React Native bundle owner failedTaskIds");
  if (!materialsBundleManifest.gates.reactNativeTaskEvidence ||
      materialsBundleManifest.gates.reactNativeTaskEvidence.enabled !== false ||
      materialsBundleManifest.gates.reactNativeTaskEvidence.ok !== true ||
      materialsBundleManifest.gates.reactNativeTaskEvidence.scope !== "react_native_task_evidence_closure" ||
      materialsBundleManifest.gates.reactNativeTaskEvidence.failedTaskCount !== 0) {
    throw new Error("installed materials bundle manifest did not preserve disabled React Native task evidence gate");
  }
  assertArrayEmpty(materialsBundleManifest.gates.reactNativeTaskEvidence.openTaskIds, "React Native bundle evidence openTaskIds");
  assertArrayEmpty(materialsBundleManifest.gates.reactNativeTaskEvidence.missingTaskEvidenceIds, "React Native bundle evidence missingTaskEvidenceIds");
  assertArrayEmpty(materialsBundleManifest.gates.reactNativeTaskEvidence.placeholderTaskIds, "React Native bundle evidence placeholderTaskIds");
  assertArrayEmpty(materialsBundleManifest.gates.reactNativeTaskEvidence.blockedTaskIds, "React Native bundle evidence blockedTaskIds");
  assertArrayEmpty(materialsBundleManifest.gates.reactNativeTaskEvidence.staleTaskIds, "React Native bundle evidence staleTaskIds");
  assertArrayEmpty(materialsBundleManifest.gates.reactNativeTaskEvidence.failedTaskIds, "React Native bundle evidence failedTaskIds");
  if (!materialsBundleManifest.gates.reactNativeTaskReadiness ||
      materialsBundleManifest.gates.reactNativeTaskReadiness.enabled !== false ||
      materialsBundleManifest.gates.reactNativeTaskReadiness.ok !== true ||
      materialsBundleManifest.gates.reactNativeTaskReadiness.scope !== "react_native_task_migration_readiness" ||
      materialsBundleManifest.gates.reactNativeTaskReadiness.failedTaskCount !== 0) {
    throw new Error("installed materials bundle manifest did not preserve disabled React Native task readiness gate");
  }
  assertArrayEmpty(materialsBundleManifest.gates.reactNativeTaskReadiness.readyTaskIds, "React Native bundle readiness readyTaskIds");
  assertArrayEmpty(materialsBundleManifest.gates.reactNativeTaskReadiness.blockedTaskIds, "React Native bundle readiness blockedTaskIds");
  assertArrayEmpty(materialsBundleManifest.gates.reactNativeTaskReadiness.ownerGapTaskIds, "React Native bundle readiness ownerGapTaskIds");
  assertArrayEmpty(materialsBundleManifest.gates.reactNativeTaskReadiness.evidenceGapTaskIds, "React Native bundle readiness evidenceGapTaskIds");
  assertArrayEmpty(materialsBundleManifest.gates.reactNativeTaskReadiness.ownerAndEvidenceGapTaskIds, "React Native bundle readiness ownerAndEvidenceGapTaskIds");
  assertArrayEmpty(materialsBundleManifest.gates.reactNativeTaskReadiness.failedTaskIds, "React Native bundle readiness failedTaskIds");
  if (!materialsBundleManifest.gates.arktsPermissionGapOwner ||
      materialsBundleManifest.gates.arktsPermissionGapOwner.enabled !== false ||
      materialsBundleManifest.gates.arktsPermissionGapOwner.ok !== true ||
      materialsBundleManifest.gates.arktsPermissionGapOwner.scope !== "arkts_permission_gap_owner_readiness" ||
      materialsBundleManifest.gates.arktsPermissionGapOwner.failedGapCount !== 0) {
    throw new Error("installed materials bundle manifest did not preserve disabled ArkTS permission gap owner gate");
  }
  assertArrayEmpty(materialsBundleManifest.gates.arktsPermissionGapOwner.unassignedGapIds, "ArkTS bundle owner unassignedGapIds");
  assertArrayEmpty(materialsBundleManifest.gates.arktsPermissionGapOwner.placeholderGapIds, "ArkTS bundle owner placeholderGapIds");
  assertArrayEmpty(materialsBundleManifest.gates.arktsPermissionGapOwner.staleGapIds, "ArkTS bundle owner staleGapIds");
  assertArrayEmpty(materialsBundleManifest.gates.arktsPermissionGapOwner.failedGapIds, "ArkTS bundle owner failedGapIds");
  if (!materialsBundleManifest.gates.arktsPermissionGapEvidence ||
      materialsBundleManifest.gates.arktsPermissionGapEvidence.enabled !== false ||
      materialsBundleManifest.gates.arktsPermissionGapEvidence.ok !== true ||
      materialsBundleManifest.gates.arktsPermissionGapEvidence.scope !== "arkts_permission_gap_evidence_closure" ||
      materialsBundleManifest.gates.arktsPermissionGapEvidence.failedGapCount !== 0) {
    throw new Error("installed materials bundle manifest did not preserve disabled ArkTS permission gap evidence gate");
  }
  assertArrayEmpty(materialsBundleManifest.gates.arktsPermissionGapEvidence.openGapIds, "ArkTS bundle evidence openGapIds");
  assertArrayEmpty(materialsBundleManifest.gates.arktsPermissionGapEvidence.missingGapEvidenceIds, "ArkTS bundle evidence missingGapEvidenceIds");
  assertArrayEmpty(materialsBundleManifest.gates.arktsPermissionGapEvidence.placeholderGapIds, "ArkTS bundle evidence placeholderGapIds");
  assertArrayEmpty(materialsBundleManifest.gates.arktsPermissionGapEvidence.blockedGapIds, "ArkTS bundle evidence blockedGapIds");
  assertArrayEmpty(materialsBundleManifest.gates.arktsPermissionGapEvidence.staleGapIds, "ArkTS bundle evidence staleGapIds");
  assertArrayEmpty(materialsBundleManifest.gates.arktsPermissionGapEvidence.failedGapIds, "ArkTS bundle evidence failedGapIds");
  const materialsBundleRepeatError = expectInstalledJsonError(
    installedBin,
    ["materials", reactNativeSample, "--bundle-out", materialsBundleDir, "--json"],
    consumer,
    "cli_error",
    /refusing to overwrite existing bundle files without --force/
  );
  runInstalled(installedBin, ["materials", reactNativeSample, "--bundle-out", materialsBundleDir, "--force"], consumer);
  const materialsDirtyBundleDir = path.join(consumer, "materials-dirty-handoff-bundle");
  fs.mkdirSync(materialsDirtyBundleDir, { recursive: true });
  fs.writeFileSync(path.join(materialsDirtyBundleDir, "keep.txt"), "do not mix with generated bundle", "utf-8");
  const materialsBundleDirtyDirError = expectInstalledJsonError(
    installedBin,
    ["materials", reactNativeSample, "--bundle-out", materialsDirtyBundleDir, "--force", "--json"],
    consumer,
    "cli_error",
    /unrelated files: keep\.txt/
  );

  const baseReport = path.join(consumer, "base-report.json");
  const currentReport = path.join(consumer, "current-report.json");
  const compareMarkdownPath = path.join(consumer, "compare.md");
  const historyDir = path.join(consumer, "history-reports");
  const historyMarkdownPath = path.join(consumer, "history.md");
  const portfolioDir = path.join(consumer, "portfolio-histories");
  const portfolioOwnersPath = path.join(consumer, "portfolio-owners.json");
  const portfolioOwnersWrongSchemaPath = path.join(consumer, "portfolio-owners-wrong-schema.json");
  const portfolioOwnersWrongHistoriesDirPath = path.join(consumer, "portfolio-owners-wrong-histories-dir.json");
  const portfolioOwnersTrimmedHistoriesDirPath = path.join(consumer, "portfolio-owners-trimmed-histories-dir.json");
  const portfolioOwnersTrimmedProjectIdPath = path.join(consumer, "portfolio-owners-trimmed-project-id.json");
  const portfolioOwnersBlankProjectIdPath = path.join(consumer, "portfolio-owners-blank-project-id.json");
  const portfolioOwnersDuplicateProjectIdPath = path.join(consumer, "portfolio-owners-duplicate-project-id.json");
  const portfolioOwnersMissingTeamPath = path.join(consumer, "portfolio-owners-missing-team.json");
  const portfolioOwnersBlankTeamPath = path.join(consumer, "portfolio-owners-blank-team.json");
  const portfolioOwnersTemplatePath = path.join(consumer, "portfolio-owners-template.json");
  const portfolioMarkdownPath = path.join(consumer, "portfolio.md");
  const portfolioJsonlPath = path.join(consumer, "portfolio.jsonl");
  const portfolioCsvPath = path.join(consumer, "portfolio.csv");
  const portfolioOwnerWorkloadJsonlPath = path.join(consumer, "portfolio-owner-workload.jsonl");
  const portfolioOwnerWorkloadCsvPath = path.join(consumer, "portfolio-owner-workload.csv");
  const portfolioOwnerReadinessJsonlPath = path.join(consumer, "portfolio-owner-readiness.jsonl");
  const portfolioOwnerReadinessCsvPath = path.join(consumer, "portfolio-owner-readiness.csv");
  const portfolioBundleDir = path.join(consumer, "portfolio-handoff-bundle");
  fs.mkdirSync(historyDir, { recursive: true });
  fs.mkdirSync(portfolioDir, { recursive: true });
  runInstalled(installedBin, ["scan", harmonySample, "--json", "--out", baseReport], consumer);
  runInstalled(installedBin, ["scan", harmonyCurrentSample, "--json", "--out", currentReport], consumer);
  fs.copyFileSync(baseReport, path.join(historyDir, "001-base.json"));
  fs.copyFileSync(currentReport, path.join(historyDir, "002-current.json"));
  const compare = parseJson(
    runInstalled(installedBin, ["compare", baseReport, currentReport, "--json"], consumer).stdout,
    "compare --json"
  );
  if (!compare.summary || compare.summary.newFindings <= 0 || compare.summary.projectChanged !== true) {
    throw new Error("installed compare did not report new findings between sample reports");
  }
  if (!Array.isArray(compare.newFindings) || compare.newFindings.length !== compare.summary.newFindings) {
    throw new Error("installed compare newFindings did not match summary");
  }
  runInstalled(installedBin, ["compare", baseReport, currentReport, "--format", "markdown", "--out", compareMarkdownPath], consumer);
  if (!fs.existsSync(compareMarkdownPath) || !fs.readFileSync(compareMarkdownPath, "utf-8").includes("新增风险")) {
    throw new Error("installed compare markdown output was not written");
  }
  const compareFail = runInstalledRaw(installedBin, ["compare", baseReport, currentReport, "--json", "--fail-on", "high"], consumer);
  if (compareFail.status !== 2) {
    throw new Error(`installed compare --fail-on high expected exit 2, got ${compareFail.status}`);
  }
  const compareFailPayload = parseJson(compareFail.stdout, "compare --fail-on high JSON");
  if (compareFailPayload.ok !== false || !compareFailPayload.gate || compareFailPayload.gate.ok !== false) {
    throw new Error("installed compare --fail-on high did not return failing gate JSON");
  }
  const history = parseJson(
    runInstalled(installedBin, ["history", historyDir, "--json"], consumer).stdout,
    "history --json"
  );
  if (!history.summary || history.summary.reportCount !== 2 || history.summary.transitionCount !== 1 || history.summary.latestNewFindings <= 0) {
    throw new Error("installed history did not report the expected local report sequence");
  }
  if (!Array.isArray(history.transitions) || history.transitions.length !== 1 || history.transitions[0].summary.newFindings <= 0) {
    throw new Error("installed history did not return transition details");
  }
  runInstalled(installedBin, ["history", historyDir, "--format", "markdown", "--out", historyMarkdownPath], consumer);
  if (!fs.existsSync(historyMarkdownPath) || !fs.readFileSync(historyMarkdownPath, "utf-8").includes("本地历史索引")) {
    throw new Error("installed history markdown output was not written");
  }
  const historyFail = runInstalledRaw(installedBin, ["history", historyDir, "--json", "--fail-on", "high"], consumer);
  if (historyFail.status !== 2) {
    throw new Error(`installed history --fail-on high expected exit 2, got ${historyFail.status}`);
  }
  const historyFailPayload = parseJson(historyFail.stdout, "history --fail-on high JSON");
  if (historyFailPayload.ok !== false || !historyFailPayload.gate || historyFailPayload.gate.ok !== false) {
    throw new Error("installed history --fail-on high did not return failing latest gate JSON");
  }
  const projectAHistory = path.join(portfolioDir, "project-a-history.json");
  const projectBHistory = path.join(portfolioDir, "project-b-history.json");
  runInstalled(installedBin, ["history", historyDir, "--json", "--out", projectAHistory], consumer);
  runInstalled(installedBin, ["history", historyDir, "--json", "--out", projectBHistory], consumer);
  fs.writeFileSync(portfolioOwnersPath, JSON.stringify({
    schemaVersion: "portfolio-owners.v1",
    historiesDir: portfolioDir,
    projects: {
      "project-a-history": {
        owner: "migration-owner-a",
        team: "client",
        status: "active",
        priority: "P0",
        repo: "https://example.com/project-a.git",
        notes: "entry file regression first"
      },
      "archived-history": {
        owner: "retired-owner",
        team: "archive",
        status: "done",
        priority: "P3",
        repo: "https://example.com/archived.git",
        notes: "stale owner mapping should be visible"
      }
    }
  }, null, 2));
  const portfolio = parseJson(
    runInstalled(installedBin, ["portfolio", portfolioDir, "--json"], consumer).stdout,
    "portfolio --json"
  );
  if (!portfolio.summary || portfolio.summary.projectCount !== 2 || portfolio.summary.totalLatestNewFindings <= 0 || portfolio.regressionProjects.length !== 2) {
    throw new Error("installed portfolio did not aggregate multiple history reports");
  }
  if (!Array.isArray(portfolio.recurringRuleIds) || portfolio.recurringRuleIds.length === 0) {
    throw new Error("installed portfolio did not report recurring latest-new rules");
  }
  runInstalled(installedBin, ["portfolio", portfolioDir, "--owners-template", "--out", portfolioOwnersTemplatePath], consumer);
  const ownersTemplate = parseJson(fs.readFileSync(portfolioOwnersTemplatePath, "utf-8"), "portfolio owners template");
  if (ownersTemplate.schemaVersion !== "portfolio-owners.v1" || ownersTemplate.projectCount !== 2 || !ownersTemplate.projects || !ownersTemplate.projects["project-a-history"] || ownersTemplate.projects["project-a-history"].owner !== "TODO_OWNER") {
    throw new Error("installed portfolio --owners-template did not generate expected owners template");
  }
  const portfolioWithTemplateOwners = parseJson(
    runInstalled(installedBin, ["portfolio", portfolioDir, "--owners", portfolioOwnersTemplatePath, "--json"], consumer).stdout,
    "portfolio --owners generated template --json"
  );
  if (portfolioWithTemplateOwners.summary.ownerCoverage.assignedProjectCount !== 0 || portfolioWithTemplateOwners.summary.ownerCoverage.placeholderProjectCount !== 2) {
    throw new Error("installed portfolio counted TODO owners template placeholders as assigned projects");
  }
  if (!Array.isArray(portfolioWithTemplateOwners.ownerWorkload) || portfolioWithTemplateOwners.ownerWorkload.length !== 1 || portfolioWithTemplateOwners.ownerWorkload[0].ownerKey !== "unassigned") {
    throw new Error("installed portfolio did not keep TODO owners template projects in unassigned workload");
  }
  if (!Array.isArray(portfolioWithTemplateOwners.ownerReadinessItems) || portfolioWithTemplateOwners.ownerReadinessItems.length !== 2 || !portfolioWithTemplateOwners.ownerReadinessItems.every((item) => item.type === "placeholder_owner")) {
    throw new Error("installed portfolio did not produce owner readiness items for TODO placeholders");
  }
  const portfolioTemplateOwnerGate = runInstalledRaw(installedBin, ["portfolio", portfolioDir, "--owners", portfolioOwnersTemplatePath, "--json", "--fail-on-owner-gaps"], consumer);
  if (portfolioTemplateOwnerGate.status !== 2) {
    throw new Error(`installed portfolio generated-template --fail-on-owner-gaps expected exit 2, got ${portfolioTemplateOwnerGate.status}`);
  }
  const portfolioTemplateOwnerGatePayload = parseJson(portfolioTemplateOwnerGate.stdout, "portfolio generated-template owner gate JSON");
  if (!portfolioTemplateOwnerGatePayload.ownerGate || portfolioTemplateOwnerGatePayload.ownerGate.ok !== false || portfolioTemplateOwnerGatePayload.ownerGate.placeholderProjectCount !== 2) {
    throw new Error("installed portfolio generated-template owner gate did not fail on TODO placeholders");
  }
  const portfolioOwnersWrongSchema = parseJson(fs.readFileSync(portfolioOwnersPath, "utf-8"), "portfolio owners wrong schema fixture");
  portfolioOwnersWrongSchema.schemaVersion = "android-validation-task-owners.v1";
  fs.writeFileSync(portfolioOwnersWrongSchemaPath, JSON.stringify(portfolioOwnersWrongSchema, null, 2));
  const portfolioOwnersWrongSchemaError = expectInstalledJsonError(
    installedBin,
    ["portfolio", portfolioDir, "--owners", portfolioOwnersWrongSchemaPath, "--json"],
    consumer,
    "invalid_config",
    /schemaVersion must be portfolio-owners\.v1/
  );
  const portfolioOwnersWrongHistoriesDir = parseJson(fs.readFileSync(portfolioOwnersPath, "utf-8"), "portfolio owners wrong historiesDir fixture");
  portfolioOwnersWrongHistoriesDir.historiesDir = path.join(consumer, "other-portfolio-histories");
  fs.writeFileSync(portfolioOwnersWrongHistoriesDirPath, JSON.stringify(portfolioOwnersWrongHistoriesDir, null, 2));
  const portfolioOwnersWrongHistoriesDirError = expectInstalledJsonError(
    installedBin,
    ["portfolio", portfolioDir, "--owners", portfolioOwnersWrongHistoriesDirPath, "--json"],
    consumer,
    "invalid_config",
    /historiesDir must match current histories directory/
  );
  const portfolioOwnersTrimmedHistoriesDir = parseJson(fs.readFileSync(portfolioOwnersPath, "utf-8"), "portfolio owners trimmed historiesDir fixture");
  portfolioOwnersTrimmedHistoriesDir.historiesDir = `  ${portfolioDir}  `;
  portfolioOwnersTrimmedHistoriesDir.projects["project-a-history"].owner = "  migration-owner-a  ";
  portfolioOwnersTrimmedHistoriesDir.projects["project-a-history"].team = "  client  ";
  portfolioOwnersTrimmedHistoriesDir.projects["project-a-history"].status = "  active  ";
  portfolioOwnersTrimmedHistoriesDir.projects["project-a-history"].priority = "  P0  ";
  fs.writeFileSync(portfolioOwnersTrimmedHistoriesDirPath, JSON.stringify(portfolioOwnersTrimmedHistoriesDir, null, 2));
  const portfolioWithTrimmedHistoriesDirOwners = parseJson(
    runInstalled(installedBin, ["portfolio", portfolioDir, "--owners", portfolioOwnersTrimmedHistoriesDirPath, "--json"], consumer).stdout,
    "portfolio --owners trimmed historiesDir --json"
  );
  if (!portfolioWithTrimmedHistoriesDirOwners.summary || portfolioWithTrimmedHistoriesDirOwners.summary.ownerCoverage.assignedProjectCount !== 1) {
    throw new Error("installed portfolio --owners did not accept a trimmed matching historiesDir");
  }
  const trimmedOwnedProject = portfolioWithTrimmedHistoriesDirOwners.projects.find((project) => project.id === "project-a-history");
  if (!trimmedOwnedProject || !trimmedOwnedProject.ownership || trimmedOwnedProject.ownership.owner !== "migration-owner-a" || trimmedOwnedProject.ownership.team !== "client" || trimmedOwnedProject.ownership.priority !== "P0") {
    throw new Error("installed portfolio --owners did not trim owner metadata fields");
  }
  const portfolioOwnersTrimmedProjectId = {
    schemaVersion: "portfolio-owners.v1",
    historiesDir: portfolioDir,
    projects: {
      " project-a-history ": {
        owner: "migration-owner-a",
        team: "client",
        status: "active",
        priority: "P0"
      }
    }
  };
  fs.writeFileSync(portfolioOwnersTrimmedProjectIdPath, JSON.stringify(portfolioOwnersTrimmedProjectId, null, 2));
  const portfolioWithTrimmedProjectIdOwners = parseJson(
    runInstalled(installedBin, ["portfolio", portfolioDir, "--owners", portfolioOwnersTrimmedProjectIdPath, "--json"], consumer).stdout,
    "portfolio --owners trimmed projectId --json"
  );
  if (portfolioWithTrimmedProjectIdOwners.summary.ownerCoverage.assignedProjectCount !== 1 ||
      portfolioWithTrimmedProjectIdOwners.summary.ownerCoverage.staleProjectCount !== 0) {
    throw new Error("installed portfolio --owners did not trim project IDs before matching current histories");
  }
  const portfolioTrimmedProjectIdProject = portfolioWithTrimmedProjectIdOwners.projects.find((project) => project.id === "project-a-history");
  if (!portfolioTrimmedProjectIdProject || portfolioTrimmedProjectIdProject.ownership.assignmentReady !== true) {
    throw new Error("installed portfolio --owners did not merge ownership from trimmed project ID");
  }
  const portfolioOwnersBlankProjectId = {
    schemaVersion: "portfolio-owners.v1",
    historiesDir: portfolioDir,
    projects: {
      "   ": {
        owner: "migration-owner-a",
        team: "client"
      }
    }
  };
  fs.writeFileSync(portfolioOwnersBlankProjectIdPath, JSON.stringify(portfolioOwnersBlankProjectId, null, 2));
  const portfolioOwnersBlankProjectIdError = expectInstalledJsonError(
    installedBin,
    ["portfolio", portfolioDir, "--owners", portfolioOwnersBlankProjectIdPath, "--json"],
    consumer,
    "invalid_config",
    /projectId must not be blank/
  );
  const portfolioOwnersDuplicateProjectId = {
    schemaVersion: "portfolio-owners.v1",
    historiesDir: portfolioDir,
    projects: {
      "project-a-history": {
        owner: "migration-owner-a",
        team: "client"
      },
      " project-a-history ": {
        owner: "migration-owner-b",
        team: "platform"
      }
    }
  };
  fs.writeFileSync(portfolioOwnersDuplicateProjectIdPath, JSON.stringify(portfolioOwnersDuplicateProjectId, null, 2));
  const portfolioOwnersDuplicateProjectIdError = expectInstalledJsonError(
    installedBin,
    ["portfolio", portfolioDir, "--owners", portfolioOwnersDuplicateProjectIdPath, "--json"],
    consumer,
    "invalid_config",
    /duplicate projectId after trimming/
  );
  const portfolioOwnersMissingTeam = parseJson(fs.readFileSync(portfolioOwnersPath, "utf-8"), "portfolio owners missing team fixture");
  delete portfolioOwnersMissingTeam.projects["project-a-history"].team;
  delete portfolioOwnersMissingTeam.projects["archived-history"];
  fs.writeFileSync(portfolioOwnersMissingTeamPath, JSON.stringify(portfolioOwnersMissingTeam, null, 2));
  const portfolioOwnersMissingTeamGate = runInstalledRaw(installedBin, ["portfolio", portfolioDir, "--owners", portfolioOwnersMissingTeamPath, "--json", "--fail-on-owner-gaps"], consumer);
  if (portfolioOwnersMissingTeamGate.status !== 2) {
    throw new Error(`installed portfolio missing-team --fail-on-owner-gaps expected exit 2, got ${portfolioOwnersMissingTeamGate.status}`);
  }
  const portfolioOwnersMissingTeamPayload = parseJson(portfolioOwnersMissingTeamGate.stdout, "portfolio missing-team owner gate JSON");
  if (portfolioOwnersMissingTeamPayload.summary.ownerCoverage.assignedProjectCount !== 0 || portfolioOwnersMissingTeamPayload.ownerGate.failedProjectCount !== 2) {
    throw new Error("installed portfolio missing-team owner metadata did not fail owner readiness");
  }
  const portfolioOwnersBlankTeam = parseJson(fs.readFileSync(portfolioOwnersPath, "utf-8"), "portfolio owners blank team fixture");
  portfolioOwnersBlankTeam.projects["project-a-history"].owner = "  migration-owner-a  ";
  portfolioOwnersBlankTeam.projects["project-a-history"].team = "   ";
  delete portfolioOwnersBlankTeam.projects["archived-history"];
  fs.writeFileSync(portfolioOwnersBlankTeamPath, JSON.stringify(portfolioOwnersBlankTeam, null, 2));
  const portfolioOwnersBlankTeamGate = runInstalledRaw(installedBin, ["portfolio", portfolioDir, "--owners", portfolioOwnersBlankTeamPath, "--json", "--fail-on-owner-gaps"], consumer);
  if (portfolioOwnersBlankTeamGate.status !== 2) {
    throw new Error(`installed portfolio blank-team --fail-on-owner-gaps expected exit 2, got ${portfolioOwnersBlankTeamGate.status}`);
  }
  const portfolioOwnersBlankTeamPayload = parseJson(portfolioOwnersBlankTeamGate.stdout, "portfolio blank-team owner gate JSON");
  const portfolioBlankTeamProject = portfolioOwnersBlankTeamPayload.projects.find((project) => project.id === "project-a-history");
  if (portfolioOwnersBlankTeamPayload.summary.ownerCoverage.assignedProjectCount !== 0 || !portfolioBlankTeamProject || portfolioBlankTeamProject.ownership.team !== null) {
    throw new Error("installed portfolio blank-team owner metadata did not normalize blank team as missing");
  }
  const portfolioWithOwners = parseJson(
    runInstalled(installedBin, ["portfolio", portfolioDir, "--owners", portfolioOwnersPath, "--json"], consumer).stdout,
    "portfolio --owners --json"
  );
  if (!portfolioWithOwners.summary || portfolioWithOwners.summary.ownerCoverage.assignedProjectCount !== 1 || portfolioWithOwners.summary.ownerCoverage.unassignedProjectCount !== 1) {
    throw new Error("installed portfolio --owners did not report expected owner coverage");
  }
  if (portfolioWithOwners.summary.ownerCoverage.staleProjectCount !== 1 || !portfolioWithOwners.summary.ownerCoverage.staleProjectIds.includes("archived-history")) {
    throw new Error("installed portfolio --owners did not report stale owner mappings");
  }
  if (!Array.isArray(portfolioWithOwners.ownerWorkload) || portfolioWithOwners.ownerWorkload.length !== 2) {
    throw new Error("installed portfolio --owners did not report owner workload summary");
  }
  if (!Array.isArray(portfolioWithOwners.ownerReadinessItems) || portfolioWithOwners.ownerReadinessItems.length !== 2) {
    throw new Error("installed portfolio --owners did not report owner readiness handoff items");
  }
  if (!portfolioWithOwners.ownerReadinessItems.every((item) => typeof item.handoffId === "string" && item.handoffId.startsWith(`owner-readiness:${item.type}:`))) {
    throw new Error("installed portfolio --owners did not report stable owner readiness handoff IDs");
  }
  if (!portfolioWithOwners.ownerReadinessItems.some((item) => item.type === "unassigned_project" && item.projectId === "project-b-history")) {
    throw new Error("installed portfolio --owners did not report unassigned owner readiness item");
  }
  if (!portfolioWithOwners.ownerReadinessItems.some((item) => item.type === "stale_owner_mapping" && item.projectId === "archived-history")) {
    throw new Error("installed portfolio --owners did not report stale owner readiness item");
  }
  const assignedWorkload = portfolioWithOwners.ownerWorkload.find((item) => item.owner === "migration-owner-a");
  const unassignedWorkload = portfolioWithOwners.ownerWorkload.find((item) => item.ownerKey === "unassigned");
  if (!assignedWorkload || assignedWorkload.projectCount !== 1 || assignedWorkload.latestNewFindings <= 0 || !unassignedWorkload || unassignedWorkload.projectCount !== 1) {
    throw new Error("installed portfolio --owners workload summary did not match project ownership");
  }
  const ownedProject = portfolioWithOwners.projects.find((project) => project.id === "project-a-history");
  if (!ownedProject || !ownedProject.ownership || ownedProject.ownership.owner !== "migration-owner-a" || ownedProject.ownership.priority !== "P0") {
    throw new Error("installed portfolio --owners did not merge project ownership metadata");
  }
  const portfolioOwnerGap = runInstalledRaw(installedBin, ["portfolio", portfolioDir, "--owners", portfolioOwnersPath, "--json", "--fail-on-owner-gaps"], consumer);
  if (portfolioOwnerGap.status !== 2) {
    throw new Error(`installed portfolio --fail-on-owner-gaps expected exit 2, got ${portfolioOwnerGap.status}`);
  }
  const portfolioOwnerGapPayload = parseJson(portfolioOwnerGap.stdout, "portfolio --fail-on-owner-gaps JSON");
  if (!portfolioOwnerGapPayload.ownerGate || portfolioOwnerGapPayload.ownerGate.ok !== false || portfolioOwnerGapPayload.ownerGate.unassignedProjectCount !== 1 || portfolioOwnerGapPayload.ownerGate.staleProjectCount !== 1) {
    throw new Error("installed portfolio --fail-on-owner-gaps did not report owner readiness failures");
  }
  runInstalled(installedBin, ["portfolio", portfolioDir, "--format", "markdown", "--out", portfolioMarkdownPath], consumer);
  if (!fs.existsSync(portfolioMarkdownPath) || !fs.readFileSync(portfolioMarkdownPath, "utf-8").includes("多项目历史聚合")) {
    throw new Error("installed portfolio markdown output was not written");
  }
  runInstalled(installedBin, ["portfolio", portfolioDir, "--owners", portfolioOwnersPath, "--format", "jsonl", "--out", portfolioJsonlPath], consumer);
  const portfolioJsonlContent = fs.existsSync(portfolioJsonlPath) ? fs.readFileSync(portfolioJsonlPath, "utf-8").trim() : "";
  const portfolioJsonlRows = portfolioJsonlContent ? portfolioJsonlContent.split(/\r?\n/).map((line) => parseJson(line, "portfolio jsonl row")) : [];
  if (portfolioJsonlRows.length !== 2 || !portfolioJsonlRows.every((row) => row.recordType === "portfolio_project")) {
    throw new Error("installed portfolio jsonl output did not contain project rows");
  }
  if (!portfolioJsonlRows.some((row) => row.owner === "migration-owner-a" && row.priority === "P0")) {
    throw new Error("installed portfolio jsonl output did not include owner metadata");
  }
  if (!portfolioJsonlRows.some((row) => row.id === "project-b-history" && row.ownerReadinessType === "unassigned_project")) {
    throw new Error("installed portfolio jsonl output did not include owner readiness state");
  }
  runInstalled(installedBin, ["portfolio", portfolioDir, "--owners", portfolioOwnersPath, "--format", "csv", "--out", portfolioCsvPath], consumer);
  const portfolioCsvContent = fs.existsSync(portfolioCsvPath) ? fs.readFileSync(portfolioCsvPath, "utf-8") : "";
  if (!portfolioCsvContent.startsWith("recordType,generatedAt,historiesDir,ownersPath,gateOk,gateFailOn,gateScope,rank,id,") || !portfolioCsvContent.includes("migration-owner-a") || !portfolioCsvContent.includes("ownerReadinessId,ownerReadinessType,ownerReadinessAction")) {
    throw new Error("installed portfolio csv output did not contain project export rows");
  }
  runInstalled(installedBin, ["portfolio", portfolioDir, "--owners", portfolioOwnersPath, "--format", "owner-workload-jsonl", "--out", portfolioOwnerWorkloadJsonlPath], consumer);
  const workloadJsonlContent = fs.existsSync(portfolioOwnerWorkloadJsonlPath) ? fs.readFileSync(portfolioOwnerWorkloadJsonlPath, "utf-8").trim() : "";
  const workloadJsonlRows = workloadJsonlContent ? workloadJsonlContent.split(/\r?\n/).map((line) => parseJson(line, "portfolio owner workload jsonl row")) : [];
  if (workloadJsonlRows.length !== 2 || !workloadJsonlRows.every((row) => row.recordType === "owner_workload")) {
    throw new Error("installed portfolio owner workload jsonl output did not contain workload rows");
  }
  if (!workloadJsonlRows.some((row) => row.owner === "migration-owner-a" && row.projectCount === 1) || !workloadJsonlRows.some((row) => row.ownerKey === "unassigned" && row.projectCount === 1)) {
    throw new Error("installed portfolio owner workload jsonl output did not match project ownership");
  }
  const workloadJsonlOwner = workloadJsonlRows.find((row) => row.owner === "migration-owner-a");
  if (!workloadJsonlOwner || !workloadJsonlOwner.byStatus || workloadJsonlOwner.byStatus.active !== 1 || !workloadJsonlOwner.byPriority || workloadJsonlOwner.byPriority.P0 !== 1) {
    throw new Error("installed portfolio owner workload jsonl output did not preserve structured count fields");
  }
  runInstalled(installedBin, ["portfolio", portfolioDir, "--owners", portfolioOwnersPath, "--format", "owner-workload-csv", "--out", portfolioOwnerWorkloadCsvPath], consumer);
  const workloadCsvContent = fs.existsSync(portfolioOwnerWorkloadCsvPath) ? fs.readFileSync(portfolioOwnerWorkloadCsvPath, "utf-8") : "";
  if (!workloadCsvContent.startsWith("recordType,generatedAt,historiesDir,ownersPath,ownerGateEnabled,ownerGateOk,ownerGateScope,rank,ownerKey,") || !workloadCsvContent.includes("migration-owner-a") || !workloadCsvContent.includes("unassigned")) {
    throw new Error("installed portfolio owner workload csv output did not contain workload rows");
  }
  if (!workloadCsvContent.includes("active:1") || !workloadCsvContent.includes("P0:1")) {
    throw new Error("installed portfolio owner workload csv output did not flatten count fields");
  }
  runInstalled(installedBin, ["portfolio", portfolioDir, "--owners", portfolioOwnersPath, "--format", "owner-readiness-jsonl", "--out", portfolioOwnerReadinessJsonlPath], consumer);
  const readinessJsonlContent = fs.existsSync(portfolioOwnerReadinessJsonlPath) ? fs.readFileSync(portfolioOwnerReadinessJsonlPath, "utf-8").trim() : "";
  const readinessJsonlRows = readinessJsonlContent ? readinessJsonlContent.split(/\r?\n/).map((line) => parseJson(line, "portfolio owner readiness jsonl row")) : [];
  if (readinessJsonlRows.length !== 2 || !readinessJsonlRows.every((row) => row.recordType === "owner_readiness_item")) {
    throw new Error("installed portfolio owner readiness jsonl output did not contain handoff rows");
  }
  if (!readinessJsonlRows.some((row) => row.type === "stale_owner_mapping" && row.projectId === "archived-history")) {
    throw new Error("installed portfolio owner readiness jsonl output did not include stale mappings");
  }
  if (!readinessJsonlRows.every((row) => typeof row.handoffId === "string" && row.handoffId.startsWith(`owner-readiness:${row.type}:`))) {
    throw new Error("installed portfolio owner readiness jsonl output did not include stable handoff IDs");
  }
  runInstalled(installedBin, ["portfolio", portfolioDir, "--owners", portfolioOwnersPath, "--format", "owner-readiness-csv", "--out", portfolioOwnerReadinessCsvPath], consumer);
  const readinessCsvContent = fs.existsSync(portfolioOwnerReadinessCsvPath) ? fs.readFileSync(portfolioOwnerReadinessCsvPath, "utf-8") : "";
  if (!readinessCsvContent.startsWith("recordType,generatedAt,historiesDir,ownersPath,ownerGateEnabled,ownerGateOk,ownerGateScope,rank,handoffId,type,projectId,") || !readinessCsvContent.includes("owner-readiness:stale_owner_mapping:archived-history") || !readinessCsvContent.includes("unassigned_project")) {
    throw new Error("installed portfolio owner readiness csv output did not contain handoff rows");
  }
  runInstalled(installedBin, ["portfolio", portfolioDir, "--owners", portfolioOwnersPath, "--bundle-out", portfolioBundleDir], consumer);
  const expectedPortfolioBundleFiles = [
    "portfolio.json",
    "portfolio.md",
    "portfolio.jsonl",
    "portfolio.csv",
    "portfolio-owner-workload.jsonl",
    "portfolio-owner-workload.csv",
    "portfolio-owner-readiness.jsonl",
    "portfolio-owner-readiness.csv",
    "portfolio-bundle-manifest.json"
  ];
  for (const fileName of expectedPortfolioBundleFiles) {
    if (!fs.existsSync(path.join(portfolioBundleDir, fileName))) {
      throw new Error(`installed portfolio bundle did not write ${fileName}`);
    }
  }
  const portfolioBundleManifest = parseJson(
    fs.readFileSync(path.join(portfolioBundleDir, "portfolio-bundle-manifest.json"), "utf-8"),
    "portfolio bundle manifest"
  );
  if (portfolioBundleManifest.recordType !== "portfolio_handoff_bundle" || portfolioBundleManifest.schemaVersion !== "portfolio-bundle.v1") {
    throw new Error("installed portfolio bundle manifest did not report expected schema");
  }
  if (portfolioBundleManifest.summary.projectCount !== 2 || portfolioBundleManifest.summary.ownerWorkloadCount !== 2 || portfolioBundleManifest.summary.ownerReadinessItemCount !== 2 || portfolioBundleManifest.summary.staleProjectCount !== 1) {
    throw new Error("installed portfolio bundle manifest did not summarize portfolio handoff counts");
  }
  if (!Array.isArray(portfolioBundleManifest.files) || portfolioBundleManifest.files.length !== expectedPortfolioBundleFiles.length) {
    throw new Error("installed portfolio bundle manifest did not list every handoff file");
  }
  if (!expectedPortfolioBundleFiles.every((fileName) => portfolioBundleManifest.files.some((file) => file.fileName === fileName && fs.existsSync(file.path)))) {
    throw new Error("installed portfolio bundle manifest file list did not match written files");
  }
  if (portfolioBundleManifest.offline !== true || portfolioBundleManifest.authRequired !== false || portfolioBundleManifest.writeback !== false) {
    throw new Error("installed portfolio bundle manifest overclaimed runtime boundaries");
  }
  const portfolioBundleRepeatError = expectInstalledJsonError(
    installedBin,
    ["portfolio", portfolioDir, "--owners", portfolioOwnersPath, "--bundle-out", portfolioBundleDir, "--json"],
    consumer,
    "cli_error",
    /refusing to overwrite existing bundle files without --force/
  );
  runInstalled(installedBin, ["portfolio", portfolioDir, "--owners", portfolioOwnersPath, "--bundle-out", portfolioBundleDir, "--force"], consumer);
  const portfolioDirtyBundleDir = path.join(consumer, "portfolio-dirty-handoff-bundle");
  fs.mkdirSync(portfolioDirtyBundleDir, { recursive: true });
  fs.writeFileSync(path.join(portfolioDirtyBundleDir, "keep.txt"), "do not mix with generated bundle", "utf-8");
  const portfolioBundleDirtyDirError = expectInstalledJsonError(
    installedBin,
    ["portfolio", portfolioDir, "--owners", portfolioOwnersPath, "--bundle-out", portfolioDirtyBundleDir, "--force", "--json"],
    consumer,
    "cli_error",
    /unrelated files: keep\.txt/
  );
  const portfolioFail = runInstalledRaw(installedBin, ["portfolio", portfolioDir, "--json", "--fail-on", "high"], consumer);
  if (portfolioFail.status !== 2) {
    throw new Error(`installed portfolio --fail-on high expected exit 2, got ${portfolioFail.status}`);
  }
  const portfolioFailPayload = parseJson(portfolioFail.stdout, "portfolio --fail-on high JSON");
  if (portfolioFailPayload.ok !== false || !portfolioFailPayload.gate || portfolioFailPayload.gate.ok !== false || portfolioFailPayload.gate.failedProjectCount !== 2) {
    throw new Error("installed portfolio --fail-on high did not return failing project gate JSON");
  }

  const materials = parseJson(
    runInstalled(installedBin, ["materials", androidSample, "--json"], consumer).stdout,
    "materials sample --json"
  );
  if (!materials.summary || !Array.isArray(materials.accountAuthChecklist) || !Array.isArray(materials.androidComponents) || !Array.isArray(materials.androidDeepLinks) || !Array.isArray(materials.androidWebViewSignals) || !Array.isArray(materials.androidLocationSignals) || !Array.isArray(materials.androidShareIntents) || !Array.isArray(materials.androidNotificationSignals) || !Array.isArray(materials.androidProviderBoundaries) || !Array.isArray(materials.androidBackgroundTaskSignals) || !Array.isArray(materials.androidStorageSignals) || !Array.isArray(materials.androidMediaSignals) || !Array.isArray(materials.androidDeviceCapabilitySignals) || !Array.isArray(materials.androidSecuritySignals)) {
    throw new Error("installed materials did not return the expected Android sample inventory");
  }
  if (!materials.androidDeepLinks.some((item) => item.scheme === "https" && item.host === "app.example.com" && item.autoVerify === true)) {
    throw new Error("installed materials did not return Android deep link/App Links migration signals");
  }
  if (!materials.androidDeepLinks.some((item) => item.validationReview && item.validationReview.issues && item.validationReview.issues.length > 0)) {
    throw new Error("installed materials did not return Android deep link callback validation review");
  }
  if (!materials.androidWebViewSignals.some((item) => item.signal === "js_bridge" && item.api === "addJavascriptInterface")) {
    throw new Error("installed materials did not return Android WebView JSBridge migration signals");
  }
  if (!materials.androidWebViewSignals.some((item) => item.signal === "file_chooser" && item.api === "onShowFileChooser")) {
    throw new Error("installed materials did not return Android WebView file upload migration signals");
  }
  if (!materials.androidWebViewSignals.some((item) => item.signal === "download_listener" && item.api === "setDownloadListener")) {
    throw new Error("installed materials did not return Android WebView download migration signals");
  }
  if (!materials.androidWebViewSignals.some((item) => item.validationReview && item.validationReview.issues && item.validationReview.issues.length > 0)) {
    throw new Error("installed materials did not return Android WebView closure validation review");
  }
  if (!materials.androidLocationSignals.some((item) => item.signal === "background_location_permission" && item.migrationRisk === "background_location_permission")) {
    throw new Error("installed materials did not return Android background location permission signals");
  }
  if (!materials.androidLocationSignals.some((item) => item.signal === "continuous_location_updates" && item.api === "requestLocationUpdates")) {
    throw new Error("installed materials did not return Android continuous location update signals");
  }
  if (!materials.androidLocationSignals.some((item) => item.signal === "geofencing" && item.api === "GeofencingClient")) {
    throw new Error("installed materials did not return Android geofencing migration signals");
  }
  if (!materials.androidLocationSignals.some((item) => item.validationReview && item.validationReview.issues && item.validationReview.issues.length > 0)) {
    throw new Error("installed materials did not return Android location closure validation review");
  }
  if (!materials.androidShareIntents.some((item) => item.kind === "manifest_share_target" && item.action === "android.intent.action.SEND" && item.mimeType === "image/*")) {
    throw new Error("installed materials did not return Android inbound share Intent migration signals");
  }
  if (!materials.androidShareIntents.some((item) => item.sourcePattern === "file_stream_share" && item.usesFileProvider === true)) {
    throw new Error("installed materials did not return Android FileProvider share migration signals");
  }
  if (!materials.androidShareIntents.some((item) => item.sourcePattern === "mime_type" && item.mimeType === "image/png")) {
    throw new Error("installed materials did not return Android share MIME type migration signals");
  }
  if (!materials.androidShareIntents.some((item) => item.sourcePattern === "uri_read_grant" && item.grantsReadPermission === true)) {
    throw new Error("installed materials did not return Android URI read-grant share migration signals");
  }
  if (!materials.androidShareIntents.some((item) => item.validationReview && item.validationReview.issues && item.validationReview.issues.some((issue) => (issue.requiredSignals || []).includes("share_target_matrix_evidence")))) {
    throw new Error("installed materials did not return Android share/Intent closure validation review");
  }
  if (materials.androidNotificationSignals.length === 0) {
    throw new Error("installed materials did not return Android notification/push migration signals");
  }
  if (!materials.androidNotificationSignals.some((item) => item.validationReview && item.validationReview.issues && item.validationReview.issues.some((issue) => (issue.requiredSignals || []).includes("notification_push_matrix_evidence")))) {
    throw new Error("installed materials did not return Android notification/push resilience validation review");
  }
  if (materials.androidProviderBoundaries.length === 0) {
    throw new Error("installed materials did not return Android Provider data-boundary migration signals");
  }
  if (!materials.androidBackgroundTaskSignals.some((item) => item.signal === "workmanager_periodic" && item.api === "PeriodicWorkRequest")) {
    throw new Error("installed materials did not return Android WorkManager periodic task migration signals");
  }
  if (!materials.androidBackgroundTaskSignals.some((item) => item.signal === "alarmmanager_exact" && item.api === "AlarmManager")) {
    throw new Error("installed materials did not return Android AlarmManager exact alarm migration signals");
  }
  if (!materials.androidBackgroundTaskSignals.some((item) => item.signal === "jobscheduler_schedule" && item.api === "JobScheduler")) {
    throw new Error("installed materials did not return Android JobScheduler migration signals");
  }
  if (!materials.androidBackgroundTaskSignals.some((item) => item.validationReview && item.validationReview.issues && item.validationReview.issues.some((issue) => (issue.requiredSignals || []).includes("background_task_matrix_evidence")))) {
    throw new Error("installed materials did not return Android background task closure validation review");
  }
  if (materials.androidStorageSignals.length === 0) {
    throw new Error("installed materials did not return Android storage/file migration signals");
  }
  if (!materials.androidStorageSignals.some((item) => item.validationReview && item.validationReview.issues && item.validationReview.issues.length > 0)) {
    throw new Error("installed materials did not return Android storage/file closure validation review");
  }
  if (!materials.androidMediaSignals.some((item) => item.signal === "android_photo_picker" && item.api === "ActivityResultContracts.PickVisualMedia")) {
    throw new Error("installed materials did not return Android Photo Picker migration signals");
  }
  if (!materials.androidMediaSignals.some((item) => item.signal === "camerax_runtime" && item.api === "CameraX")) {
    throw new Error("installed materials did not return Android CameraX runtime migration signals");
  }
  if (!materials.androidMediaSignals.some((item) => item.validationReview && item.validationReview.issues && item.validationReview.issues.length > 0)) {
    throw new Error("installed materials did not return Android media picker closure validation review");
  }
  if (!materials.androidDeviceCapabilitySignals.some((item) => item.signal === "ble_scanner" && item.api === "BluetoothLeScanner")) {
    throw new Error("installed materials did not return Android BLE scanner migration signals");
  }
  if (!materials.androidDeviceCapabilitySignals.some((item) => item.signal === "nfc_adapter_access" && item.api === "NfcAdapter")) {
    throw new Error("installed materials did not return Android NFC adapter migration signals");
  }
  if (!materials.androidDeviceCapabilitySignals.some((item) => item.signal === "barcode_scanner_runtime" && item.api === "BarcodeScanner")) {
    throw new Error("installed materials did not return Android barcode scanner migration signals");
  }
  if (!materials.androidDeviceCapabilitySignals.some((item) => item.validationReview && item.validationReview.issues && item.validationReview.issues.length > 0)) {
    throw new Error("installed materials did not return Android device capability closure validation review");
  }
  if (!materials.androidSecuritySignals.some((item) => item.signal === "biometric_prompt_auth" && item.api === "BiometricPrompt")) {
    throw new Error("installed materials did not return Android biometric prompt migration signals");
  }
  if (!materials.androidSecuritySignals.some((item) => item.signal === "android_keystore_access" && item.api === "AndroidKeyStore")) {
    throw new Error("installed materials did not return Android Keystore migration signals");
  }
  if (!materials.androidSecuritySignals.some((item) => item.signal === "encrypted_shared_preferences" && item.api === "EncryptedSharedPreferences")) {
    throw new Error("installed materials did not return Android encrypted local storage migration signals");
  }
  if (!materials.androidSecuritySignals.some((item) => item.validationReview && item.validationReview.issues && item.validationReview.issues.length > 0)) {
    throw new Error("installed materials did not return Android security/auth closure validation review");
  }
  if (!Array.isArray(materials.sdkInventory) || !materials.sdkInventory.some((item) => item.dependency === "com.android.billingclient:billing:7.1.1" && item.kind === "iap" && item.source === "matrix")) {
    throw new Error("installed materials did not classify Android BillingClient as IAP SDK matrix risk");
  }
  if (!materials.sdkInventory.some((item) => item.dependency === "com.google.android.gms:play-services-auth:21.2.0" && item.kind === "account_auth" && item.source === "matrix")) {
    throw new Error("installed materials did not classify Google Sign-In as account auth SDK matrix risk");
  }
  if (!materials.sdkInventory.some((item) => item.dependency === "com.google.mlkit:barcode-scanning:17.3.0" && item.kind === "device_capability" && item.source === "matrix")) {
    throw new Error("installed materials did not classify ML Kit BarcodeScanning as device-capability SDK matrix risk");
  }
  if (!materials.sdkInventory.some((item) => item.dependency === "androidx.biometric:biometric:1.2.0-alpha05" && item.kind === "security_auth" && item.source === "matrix")) {
    throw new Error("installed materials did not classify AndroidX Biometric as security/auth SDK matrix risk");
  }
  if (!materials.sdkInventory.some((item) => item.dependency === "com.google.android.gms:play-services-maps:18.2.0" && item.kind === "map" && item.source === "matrix")) {
    throw new Error("installed materials did not classify Google Maps SDK as map SDK matrix risk");
  }
  if (!materials.sdkInventory.some((item) => item.dependency === "com.google.android.gms:play-services-location:21.3.0" && item.kind === "location" && item.source === "matrix" && item.matrixId === "google-play-services-location")) {
    throw new Error("installed materials did not classify Google Play services Location as location SDK matrix risk");
  }
  if (!materials.sdkInventory.some((item) => item.dependency === "com.google.firebase:firebase-analytics:22.1.2" && item.kind === "analytics" && item.source === "matrix" && item.matrixId === "firebase-analytics" && item.topics.includes("analytics") && item.topics.includes("device_identifier"))) {
    throw new Error("installed materials did not classify Firebase Analytics as analytics SDK matrix risk");
  }
  if (!materials.sdkInventory.some((item) => item.dependency === "com.google.firebase:firebase-crashlytics:19.2.1" && item.kind === "crash_reporting" && item.source === "matrix" && item.matrixId === "firebase-crashlytics" && item.topics.includes("crash_reporting"))) {
    throw new Error("installed materials did not classify Firebase Crashlytics as crash-reporting SDK matrix risk");
  }
  if (!materials.sdkInventory.some((item) => item.dependency === "com.google.android.gms:play-services-ads:23.5.0" && item.kind === "ads" && item.source === "matrix" && item.matrixId === "google-mobile-ads" && item.topics.includes("ads") && item.topics.includes("advertising_id"))) {
    throw new Error("installed materials did not classify Google Mobile Ads as ads SDK matrix risk");
  }
  if (!Array.isArray(materials.sdkRuntimeSignals) ||
      !materials.sdkRuntimeSignals.some((item) => item.kind === "analytics" && item.signal === "analytics_event" && item.api === "logEvent") ||
      !materials.sdkRuntimeSignals.some((item) => item.kind === "analytics" && item.signal === "analytics_consent_control" && item.api === "FirebaseAnalytics.setConsent") ||
      !materials.sdkRuntimeSignals.some((item) => item.kind === "crash_reporting" && item.signal === "crash_exception_recording" && item.api === "recordException") ||
      !materials.sdkRuntimeSignals.some((item) => item.kind === "crash_reporting" && item.signal === "crash_unsent_report_control" && item.api === "Crashlytics unsent reports") ||
      !materials.sdkRuntimeSignals.some((item) => item.kind === "ads" && item.signal === "ads_initialization" && item.api === "MobileAds.initialize") ||
      !materials.sdkRuntimeSignals.some((item) => item.kind === "ads" && item.signal === "ads_privacy_control" && item.api === "RequestConfiguration privacy controls") ||
      !materials.sdkRuntimeSignals.some((item) => item.kind === "ads" && item.signal === "ads_load" && item.api === "loadAd")) {
    throw new Error("installed materials did not expose SDK local source runtime signals for analytics, crash reporting and ads");
  }
  if (!Array.isArray(materials.sdkOperationalChecklist) ||
      materials.summary.sdkRuntimeValidationIssueCount !== 0 ||
      materials.summary.sdkRuntimeValidationReadyCount !== 3 ||
      !materials.sdkOperationalChecklist.some((item) => item.dependency === "com.google.firebase:firebase-analytics:22.1.2" && item.kind === "analytics" && item.checklist.some((check) => check.includes("核心事件")) && item.boundary.includes("不执行 SDK") && item.runtimeSignals.some((signal) => signal.signal === "analytics_event" && signal.api === "logEvent") && item.runtimeSignals.some((signal) => signal.signal === "analytics_consent_control") && item.runtimeValidationReview && item.runtimeValidationReview.ready === true && item.runtimeValidationReview.requiredSignals.includes("analytics_collection_toggle")) ||
      !materials.sdkOperationalChecklist.some((item) => item.dependency === "com.google.firebase:firebase-crashlytics:19.2.1" && item.kind === "crash_reporting" && item.checklist.some((check) => check.includes("ANR")) && item.runtimeSignals.some((signal) => signal.signal === "crash_exception_recording" && signal.api === "recordException") && item.runtimeSignals.some((signal) => signal.signal === "crash_unsent_report_control") && item.runtimeValidationReview && item.runtimeValidationReview.ready === true && item.runtimeValidationReview.requiredSignals.includes("crash_collection_toggle")) ||
      !materials.sdkOperationalChecklist.some((item) => item.dependency === "com.google.android.gms:play-services-ads:23.5.0" && item.kind === "ads" && item.checklist.some((check) => check.includes("广告标识")) && item.runtimeSignals.some((signal) => signal.signal === "ads_initialization" && signal.api === "MobileAds.initialize") && item.runtimeSignals.some((signal) => signal.signal === "ads_load" && signal.api === "loadAd") && item.runtimeSignals.some((signal) => signal.signal === "ads_request_configuration" && signal.api === "MobileAds.setRequestConfiguration") && item.runtimeSignals.some((signal) => signal.signal === "ads_privacy_control") && item.runtimeValidationReview && item.runtimeValidationReview.ready === true && item.runtimeValidationReview.requiredSignals.includes("ads_request_configuration"))) {
    throw new Error("installed materials did not expose SDK operational handoff checklists for analytics, crash reporting and ads");
  }
  const sdkRuntimeGapSample = path.join(consumer, "android-sdk-runtime-gap-sample");
  fs.cpSync(androidSample, sdkRuntimeGapSample, { recursive: true });
  const sdkRuntimeGapMainActivity = path.join(
    sdkRuntimeGapSample,
    "app",
    "src",
    "main",
    "java",
    "com",
    "example",
    "androidnative",
    "MainActivity.java"
  );
  const sdkRuntimeGapSource = fs.readFileSync(sdkRuntimeGapMainActivity, "utf-8")
    .replace(/^\s*analytics\.setAnalyticsCollectionEnabled\(true\);\r?\n/m, "")
    .replace(/^\s*crashlytics\.setCrashlyticsCollectionEnabled\(true\);\r?\n/m, "")
    .replace(/^\s*MobileAds\.setRequestConfiguration\(requestConfiguration\);\r?\n/m, "");
  fs.writeFileSync(sdkRuntimeGapMainActivity, sdkRuntimeGapSource, "utf-8");
  const sdkRuntimeGapMaterials = parseJson(
    runInstalled(installedBin, ["materials", sdkRuntimeGapSample, "--json"], consumer).stdout,
    "materials SDK runtime gap sample --json"
  );
  const sdkRuntimeGapTasks = (sdkRuntimeGapMaterials.androidValidationTasks || []).filter((item) => item.category === "sdk_runtime");
  const sdkRuntimeGapChecklists = sdkRuntimeGapMaterials.sdkOperationalChecklist || [];
  const sdkRuntimeGapAnalytics = sdkRuntimeGapChecklists.find((item) => item.kind === "analytics");
  const sdkRuntimeGapCrash = sdkRuntimeGapChecklists.find((item) => item.kind === "crash_reporting");
  const sdkRuntimeGapAds = sdkRuntimeGapChecklists.find((item) => item.kind === "ads");
  if (!sdkRuntimeGapMaterials.summary ||
      sdkRuntimeGapMaterials.summary.sdkRuntimeValidationIssueCount !== SDK_RUNTIME_VALIDATION_GAP_COUNT ||
      sdkRuntimeGapMaterials.summary.sdkRuntimeValidationReadyCount !== 0 ||
      sdkRuntimeGapMaterials.summary.androidValidationTaskCount !== ANDROID_VALIDATION_TASK_WITH_SDK_RUNTIME_GAPS_COUNT ||
      sdkRuntimeGapTasks.length !== SDK_RUNTIME_VALIDATION_GAP_COUNT ||
      !sdkRuntimeGapAnalytics || sdkRuntimeGapAnalytics.runtimeValidationReview.ready !== false ||
      !sdkRuntimeGapAnalytics.runtimeValidationReview.missingSignals.includes("analytics_collection_toggle") ||
      !sdkRuntimeGapCrash || sdkRuntimeGapCrash.runtimeValidationReview.ready !== false ||
      !sdkRuntimeGapCrash.runtimeValidationReview.missingSignals.includes("crash_collection_toggle") ||
      !sdkRuntimeGapAds || sdkRuntimeGapAds.runtimeValidationReview.ready !== false ||
      !sdkRuntimeGapAds.runtimeValidationReview.missingSignals.includes("ads_request_configuration") ||
      !sdkRuntimeGapAds.runtimeSignals.some((signal) => signal.signal === "ads_privacy_control") ||
      sdkRuntimeGapAds.runtimeSignals.some((signal) => signal.signal === "ads_request_configuration")) {
    throw new Error("installed materials did not convert SDK runtime validation gaps into handoff review issues and sdk_runtime Android validation tasks");
  }
  if (!Array.isArray(materials.commercialChecklist) || !materials.commercialChecklist.some((item) => item.id === "iap-readiness" && item.evidence && item.evidence.excerpt === "com.android.billingclient:billing:7.1.1")) {
    throw new Error("installed materials did not return Android BillingClient IAP readiness checklist");
  }
  if (!materials.accountAuthChecklist.some((item) => item.dependency === "com.google.android.gms:play-services-auth:21.2.0" && item.callbackLinks && item.callbackLinks.some((callback) => callback.host === "oauth"))) {
    throw new Error("installed materials did not return account auth/OAuth migration checklist");
  }
  if (!Array.isArray(materials.androidMapSignals) ||
      materials.summary.androidMapSignalCount <= 0 ||
      materials.summary.mapValidationIssueCount <= 0 ||
      !materials.androidMapSignals.some((item) => item.signal === "map_sdk_dependency" && item.dependency === "com.google.android.gms:play-services-maps:18.2.0" && item.validationReview && item.validationReview.issues && item.validationReview.issues.some((issue) => issue.requiredSignals.includes("map_matrix_test_evidence"))) ||
      !materials.androidMapSignals.some((item) => item.signal === "mapview_container" && item.api === "MapView") ||
      !materials.androidMapSignals.some((item) => item.signal === "map_marker_overlay" && item.api === "MarkerOptions")) {
    throw new Error("installed materials did not expose Android map SDK/MapView migration and validation signals");
  }
  if (!Array.isArray(materials.androidValidationTasks) ||
      materials.summary.androidValidationTaskCount !== ANDROID_VALIDATION_TASK_COUNT ||
      materials.summary.androidValidationP0TaskCount !== ANDROID_VALIDATION_P0_TASK_COUNT ||
      materials.summary.androidValidationP1TaskCount !== ANDROID_VALIDATION_P1_TASK_COUNT ||
      materials.summary.androidValidationOpenTaskCount !== ANDROID_VALIDATION_TASK_COUNT) {
    throw new Error("installed materials did not summarize Android validation handoff tasks");
  }
  if (!materials.androidValidationTasks.some((item) => item.category === "iap" && item.priority === "P0" && item.requiredSignals.includes("server_verification")) ||
      !materials.androidValidationTasks.some((item) => item.category === "deep_link" && item.triggeringEvidenceRefs.includes("app\\src\\main\\AndroidManifest.xml:57")) ||
      !materials.androidValidationTasks.some((item) => item.category === "notification_push" && item.requiredSignals.includes("notification_push_matrix_evidence")) ||
      !materials.androidValidationTasks.some((item) => item.category === "map_sdk" && item.priority === "P1" && item.requiredSignals.includes("map_matrix_test_evidence"))) {
    throw new Error("installed materials did not expose expected Android validation tasks");
  }
  const androidValidationTasksJsonlPath = path.join(consumer, "android-validation-tasks.jsonl");
  const androidValidationTasksCsvPath = path.join(consumer, "android-validation-tasks.csv");
  runInstalled(installedBin, ["materials", androidSample, "--format", "android-validation-tasks-jsonl", "--out", androidValidationTasksJsonlPath], consumer);
  const androidValidationTaskRows = fs.readFileSync(androidValidationTasksJsonlPath, "utf-8").trim().split(/\r?\n/).map((line) => parseJson(line, "Android validation task JSONL row"));
  if (androidValidationTaskRows.length !== ANDROID_VALIDATION_TASK_COUNT ||
      !androidValidationTaskRows.every((row) => row.recordType === "android_validation_task" && row.schemaVersion === "android-validation-task.v1" && row.offline === true && row.authRequired === false && row.writeback === false) ||
      !androidValidationTaskRows.some((row) => row.category === "webview" && row.title.includes("WebView/JSBridge")) ||
      !androidValidationTaskRows.some((row) => row.category === "map_sdk" && row.requiredSignals.includes("map_matrix_test_evidence")) ||
      !androidValidationTaskRows.some((row) => row.category === "security_auth" && row.testMatrix.includes("密钥生成、失效和恢复"))) {
    throw new Error("installed Android validation task JSONL export did not contain expected task rows");
  }
  runInstalled(installedBin, ["materials", androidSample, "--format", "android-validation-tasks-csv", "--out", androidValidationTasksCsvPath], consumer);
  const androidValidationTasksCsvContent = fs.readFileSync(androidValidationTasksCsvPath, "utf-8");
  if (!androidValidationTasksCsvContent.startsWith("recordType,schemaVersion,generatedAt,tool,version,projectPath,offline,authRequired,writeback,rank,taskId,") ||
      !androidValidationTasksCsvContent.includes("android_validation_task") ||
      !androidValidationTasksCsvContent.includes("notification_push_matrix_evidence") ||
      !androidValidationTasksCsvContent.includes("taskClosureReady")) {
    throw new Error("installed Android validation task CSV export did not contain expected task rows");
  }

  const androidTaskOwnersTemplatePath = path.join(consumer, "android-validation-task-owners-template.json");
  runInstalled(installedBin, ["materials", androidSample, "--task-owners-template", "--out", androidTaskOwnersTemplatePath], consumer);
  const androidTaskOwnersTemplate = parseJson(
    fs.readFileSync(androidTaskOwnersTemplatePath, "utf-8"),
    "Android validation task owners template"
  );
  if (androidTaskOwnersTemplate.schemaVersion !== "android-validation-task-owners.v1" ||
      androidTaskOwnersTemplate.projectPath !== androidSample ||
      androidTaskOwnersTemplate.taskCount !== ANDROID_VALIDATION_TASK_COUNT ||
      Object.keys(androidTaskOwnersTemplate.tasks || {}).length !== ANDROID_VALIDATION_TASK_COUNT ||
      !Object.values(androidTaskOwnersTemplate.tasks || {}).every((item) => item.owner === "TODO_OWNER" && item.team === "TODO_TEAM")) {
    throw new Error("installed Android validation task owners template did not contain TODO placeholders for every task");
  }

  const androidTaskOwnersTemplateReport = parseJson(
    runInstalled(installedBin, ["materials", androidSample, "--json", "--task-owners", androidTaskOwnersTemplatePath], consumer).stdout,
    "materials Android task owners template --json"
  );
  if (androidTaskOwnersTemplateReport.summary.androidValidationAssignedTaskCount !== 0 ||
      androidTaskOwnersTemplateReport.summary.androidValidationUnassignedTaskCount !== ANDROID_VALIDATION_TASK_COUNT ||
      androidTaskOwnersTemplateReport.summary.androidValidationPlaceholderTaskCount !== ANDROID_VALIDATION_TASK_COUNT ||
      androidTaskOwnersTemplateReport.androidValidationTaskOwnerReadinessItems.length !== ANDROID_VALIDATION_TASK_COUNT) {
    throw new Error("installed materials did not treat generated Android task owners template placeholders as unassigned");
  }
  const androidTaskOwnersTemplateGate = runInstalledRaw(
    installedBin,
    ["materials", androidSample, "--json", "--task-owners", androidTaskOwnersTemplatePath, "--fail-on-task-owner-gaps"],
    consumer
  );
  if (androidTaskOwnersTemplateGate.status !== 2) {
    throw new Error(`installed Android validation task owner gate expected exit 2 for template owners, got ${androidTaskOwnersTemplateGate.status}`);
  }
  const androidTaskOwnersTemplateGatePayload = parseJson(
    androidTaskOwnersTemplateGate.stdout,
    "materials Android task owner template gate"
  );
  if (!androidTaskOwnersTemplateGatePayload.androidValidationTaskOwnerGate ||
      androidTaskOwnersTemplateGatePayload.androidValidationTaskOwnerGate.ok !== false ||
      androidTaskOwnersTemplateGatePayload.androidValidationTaskOwnerGate.placeholderTaskCount !== ANDROID_VALIDATION_TASK_COUNT) {
    throw new Error("installed Android validation task owner gate did not report placeholder task failures");
  }
  assertArrayLength(androidTaskOwnersTemplateGatePayload.androidValidationTaskOwnerGate.unassignedTaskIds, ANDROID_VALIDATION_TASK_COUNT, "Android owner template gate unassignedTaskIds");
  assertArrayLength(androidTaskOwnersTemplateGatePayload.androidValidationTaskOwnerGate.placeholderTaskIds, ANDROID_VALIDATION_TASK_COUNT, "Android owner template gate placeholderTaskIds");
  assertArrayEmpty(androidTaskOwnersTemplateGatePayload.androidValidationTaskOwnerGate.staleTaskIds, "Android owner template gate staleTaskIds");

  const androidTaskOwnersReady = JSON.parse(JSON.stringify(androidTaskOwnersTemplate));
  Object.entries(androidTaskOwnersReady.tasks).forEach(([taskId, metadata], index) => {
    metadata.owner = `owner-${index + 1}`;
    metadata.team = "HarmonyOS Migration";
    metadata.status = "active";
    metadata.priority = taskId.includes(":iap:") ? "P0" : metadata.priority;
    metadata.notes = `release smoke owner for ${taskId}`;
  });
  const androidTaskOwnersReadyPath = path.join(consumer, "android-validation-task-owners.json");
  fs.writeFileSync(androidTaskOwnersReadyPath, JSON.stringify(androidTaskOwnersReady, null, 2), "utf-8");
  const androidTaskOwnersReadyReport = parseJson(
    runInstalled(installedBin, ["materials", androidSample, "--json", "--task-owners", androidTaskOwnersReadyPath, "--fail-on-task-owner-gaps"], consumer).stdout,
    "materials Android ready task owners --json"
  );
  if (androidTaskOwnersReadyReport.summary.androidValidationAssignedTaskCount !== ANDROID_VALIDATION_TASK_COUNT ||
      androidTaskOwnersReadyReport.summary.androidValidationUnassignedTaskCount !== 0 ||
      androidTaskOwnersReadyReport.summary.androidValidationPlaceholderTaskCount !== 0 ||
      androidTaskOwnersReadyReport.androidValidationTaskOwnerGate.ok !== true) {
    throw new Error("installed materials did not pass task owner gate for fully assigned Android validation tasks");
  }
  assertArrayEmpty(androidTaskOwnersReadyReport.androidValidationTaskOwnerGate.unassignedTaskIds, "Android owner ready gate unassignedTaskIds");
  assertArrayEmpty(androidTaskOwnersReadyReport.androidValidationTaskOwnerGate.placeholderTaskIds, "Android owner ready gate placeholderTaskIds");
  assertArrayEmpty(androidTaskOwnersReadyReport.androidValidationTaskOwnerGate.staleTaskIds, "Android owner ready gate staleTaskIds");
  assertArrayEmpty(androidTaskOwnersReadyReport.androidValidationTaskOwnerGate.failedTaskIds, "Android owner ready gate failedTaskIds");
  const androidTaskOwnersWrongSchema = JSON.parse(JSON.stringify(androidTaskOwnersReady));
  androidTaskOwnersWrongSchema.schemaVersion = "android-validation-task-evidence.v1";
  const androidTaskOwnersWrongSchemaPath = path.join(consumer, "wrong-schema-android-validation-task-owners.json");
  fs.writeFileSync(androidTaskOwnersWrongSchemaPath, JSON.stringify(androidTaskOwnersWrongSchema, null, 2), "utf-8");
  const androidTaskOwnersWrongSchemaError = expectInstalledJsonError(
    installedBin,
    ["materials", androidSample, "--json", "--task-owners", androidTaskOwnersWrongSchemaPath],
    consumer,
    "invalid_config",
    /schemaVersion must be android-validation-task-owners\.v1/
  );

  const androidTaskOwnersWrongProjectPath = JSON.parse(JSON.stringify(androidTaskOwnersReady));
  androidTaskOwnersWrongProjectPath.projectPath = harmonySample;
  const androidTaskOwnersWrongProjectPathPath = path.join(consumer, "wrong-project-path-android-validation-task-owners.json");
  fs.writeFileSync(androidTaskOwnersWrongProjectPathPath, JSON.stringify(androidTaskOwnersWrongProjectPath, null, 2), "utf-8");
  const androidTaskOwnersWrongProjectPathError = expectInstalledJsonError(
    installedBin,
    ["materials", androidSample, "--json", "--task-owners", androidTaskOwnersWrongProjectPathPath],
    consumer,
    "invalid_config",
    /projectPath must match current project/
  );

  const androidTaskOwnersTrimmedProjectPath = JSON.parse(JSON.stringify(androidTaskOwnersReady));
  androidTaskOwnersTrimmedProjectPath.projectPath = `  ${androidTaskOwnersTrimmedProjectPath.projectPath}\t`;
  const androidTaskOwnersTrimmedProjectPathPath = path.join(consumer, "trimmed-project-path-android-validation-task-owners.json");
  fs.writeFileSync(androidTaskOwnersTrimmedProjectPathPath, JSON.stringify(androidTaskOwnersTrimmedProjectPath, null, 2), "utf-8");
  const androidTaskOwnersTrimmedProjectPathReport = parseJson(
    runInstalled(installedBin, ["materials", androidSample, "--json", "--task-owners", androidTaskOwnersTrimmedProjectPathPath, "--fail-on-task-owner-gaps"], consumer).stdout,
    "materials Android task owners trimmed projectPath --json"
  );
  if (androidTaskOwnersTrimmedProjectPathReport.summary.androidValidationAssignedTaskCount !== ANDROID_VALIDATION_TASK_COUNT ||
      androidTaskOwnersTrimmedProjectPathReport.androidValidationTaskOwnerGate.ok !== true) {
    throw new Error("installed materials did not trim Android task owner projectPath before checking the current project");
  }

  const androidTaskOwnersTrimmedTaskId = {
    schemaVersion: "android-validation-task-owners.v1",
    projectPath: androidTaskOwnersTemplate.projectPath,
    tasks: {
      [`  ${materials.androidValidationTasks[0].taskId}\t`]: {
        owner: "trimmed-key-owner",
        team: "Client Platform",
        status: "active",
        priority: "P0",
        notes: "release smoke task id key trim"
      }
    }
  };
  const androidTaskOwnersTrimmedTaskIdPath = path.join(consumer, "trimmed-task-id-android-validation-task-owners.json");
  fs.writeFileSync(androidTaskOwnersTrimmedTaskIdPath, JSON.stringify(androidTaskOwnersTrimmedTaskId, null, 2), "utf-8");
  const androidTaskOwnersTrimmedTaskIdReport = parseJson(
    runInstalled(installedBin, ["materials", androidSample, "--json", "--task-owners", androidTaskOwnersTrimmedTaskIdPath], consumer).stdout,
    "materials Android task owners trimmed task id --json"
  );
  if (androidTaskOwnersTrimmedTaskIdReport.summary.androidValidationAssignedTaskCount !== 1 ||
      androidTaskOwnersTrimmedTaskIdReport.summary.androidValidationStaleTaskOwnerMappingCount !== 0) {
    throw new Error("installed materials did not trim Android task owner task IDs before matching current tasks");
  }

  const androidTaskOwnersDuplicateTaskId = {
    schemaVersion: "android-validation-task-owners.v1",
    projectPath: androidTaskOwnersTemplate.projectPath,
    tasks: {
      [materials.androidValidationTasks[0].taskId]: {
        owner: "owner-a",
        team: "Client Platform"
      },
      [` ${materials.androidValidationTasks[0].taskId} `]: {
        owner: "owner-b",
        team: "Client Platform"
      }
    }
  };
  const androidTaskOwnersDuplicateTaskIdPath = path.join(consumer, "duplicate-task-id-android-validation-task-owners.json");
  fs.writeFileSync(androidTaskOwnersDuplicateTaskIdPath, JSON.stringify(androidTaskOwnersDuplicateTaskId, null, 2), "utf-8");
  const androidTaskOwnersDuplicateTaskIdError = expectInstalledJsonError(
    installedBin,
    ["materials", androidSample, "--json", "--task-owners", androidTaskOwnersDuplicateTaskIdPath],
    consumer,
    "invalid_config",
    /duplicate task id after trimming/
  );

  const androidTaskOwnersMissingTeam = JSON.parse(JSON.stringify(androidTaskOwnersReady));
  const androidTaskOwnersMissingTeamTaskId = materials.androidValidationTasks[0].taskId;
  delete androidTaskOwnersMissingTeam.tasks[androidTaskOwnersMissingTeamTaskId].team;
  const androidTaskOwnersMissingTeamPath = path.join(consumer, "missing-team-android-validation-task-owners.json");
  fs.writeFileSync(androidTaskOwnersMissingTeamPath, JSON.stringify(androidTaskOwnersMissingTeam, null, 2), "utf-8");
  const androidTaskOwnersMissingTeamGate = runInstalledRaw(
    installedBin,
    ["materials", androidSample, "--json", "--task-owners", androidTaskOwnersMissingTeamPath, "--fail-on-task-owner-gaps"],
    consumer
  );
  if (androidTaskOwnersMissingTeamGate.status !== 2) {
    throw new Error(`installed Android validation task owner gate expected exit 2 for missing team, got ${androidTaskOwnersMissingTeamGate.status}`);
  }
  const androidTaskOwnersMissingTeamPayload = parseJson(
    androidTaskOwnersMissingTeamGate.stdout,
    "materials Android task owner missing team gate"
  );
  if (androidTaskOwnersMissingTeamPayload.summary.androidValidationAssignedTaskCount !== ANDROID_VALIDATION_ONE_TASK_GAP_COUNT ||
      androidTaskOwnersMissingTeamPayload.summary.androidValidationUnassignedTaskCount !== 1 ||
      androidTaskOwnersMissingTeamPayload.androidValidationTaskOwnerGate.failedTaskCount !== 1 ||
      !androidTaskOwnersMissingTeamPayload.androidValidationTaskOwnerReadinessItems.some((item) => item.taskId === androidTaskOwnersMissingTeamTaskId && item.reason.includes("真实 team"))) {
    throw new Error("installed Android validation task owner gate did not require real team metadata");
  }
  assertArrayLength(androidTaskOwnersMissingTeamPayload.androidValidationTaskOwnerGate.unassignedTaskIds, 1, "Android owner missing-team gate unassignedTaskIds");
  assertEqual(androidTaskOwnersMissingTeamPayload.androidValidationTaskOwnerGate.unassignedTaskIds[0], androidTaskOwnersMissingTeamTaskId, "Android owner missing-team gate unassigned task id");
  assertArrayEmpty(androidTaskOwnersMissingTeamPayload.androidValidationTaskOwnerGate.placeholderTaskIds, "Android owner missing-team gate placeholderTaskIds");
  assertArrayEmpty(androidTaskOwnersMissingTeamPayload.androidValidationTaskOwnerGate.staleTaskIds, "Android owner missing-team gate staleTaskIds");
  const androidTaskOwnersBlank = JSON.parse(JSON.stringify(androidTaskOwnersReady));
  const androidTaskOwnersBlankTaskId = materials.androidValidationTasks[1].taskId;
  androidTaskOwnersBlank.tasks[androidTaskOwnersBlankTaskId].owner = "   ";
  androidTaskOwnersBlank.tasks[androidTaskOwnersBlankTaskId].team = "\t ";
  androidTaskOwnersBlank.tasks[androidTaskOwnersBlankTaskId].status = " active ";
  androidTaskOwnersBlank.tasks[androidTaskOwnersBlankTaskId].priority = " P1 ";
  const androidTaskOwnersBlankPath = path.join(consumer, "blank-android-validation-task-owners.json");
  fs.writeFileSync(androidTaskOwnersBlankPath, JSON.stringify(androidTaskOwnersBlank, null, 2), "utf-8");
  const androidTaskOwnersBlankGate = runInstalledRaw(
    installedBin,
    ["materials", androidSample, "--json", "--task-owners", androidTaskOwnersBlankPath, "--fail-on-task-owner-gaps"],
    consumer
  );
  if (androidTaskOwnersBlankGate.status !== 2) {
    throw new Error(`installed Android validation task owner gate expected exit 2 for blank owner/team, got ${androidTaskOwnersBlankGate.status}`);
  }
  const androidTaskOwnersBlankPayload = parseJson(
    androidTaskOwnersBlankGate.stdout,
    "materials Android task owner blank metadata gate"
  );
  if (androidTaskOwnersBlankPayload.summary.androidValidationAssignedTaskCount !== ANDROID_VALIDATION_ONE_TASK_GAP_COUNT ||
      androidTaskOwnersBlankPayload.summary.androidValidationUnassignedTaskCount !== 1 ||
      androidTaskOwnersBlankPayload.androidValidationTaskOwnerGate.failedTaskCount !== 1) {
    throw new Error("installed Android validation task owner gate did not treat blank owner/team as missing");
  }
  assertArrayLength(androidTaskOwnersBlankPayload.androidValidationTaskOwnerGate.unassignedTaskIds, 1, "Android owner blank gate unassignedTaskIds");
  assertEqual(androidTaskOwnersBlankPayload.androidValidationTaskOwnerGate.unassignedTaskIds[0], androidTaskOwnersBlankTaskId, "Android owner blank gate unassigned task id");
  assertArrayEmpty(androidTaskOwnersBlankPayload.androidValidationTaskOwnerGate.placeholderTaskIds, "Android owner blank gate placeholderTaskIds");
  assertArrayEmpty(androidTaskOwnersBlankPayload.androidValidationTaskOwnerGate.staleTaskIds, "Android owner blank gate staleTaskIds");

  const androidTaskOwnersPartial = {
    schemaVersion: "android-validation-task-owners.v1",
    projectPath: androidTaskOwnersTemplate.projectPath,
    tasks: {
      [materials.androidValidationTasks[0].taskId]: {
        owner: "migration-owner",
        team: "Client Platform",
        status: "active",
        priority: "P0",
        notes: "release smoke partial owner"
      },
      "android-validation:stale:task": {
        owner: "old-owner",
        team: "Old Team",
        status: "watch",
        priority: "P3",
        notes: "stale mapping"
      }
    }
  };
  const androidTaskOwnersPartialPath = path.join(consumer, "partial-android-validation-task-owners.json");
  fs.writeFileSync(androidTaskOwnersPartialPath, JSON.stringify(androidTaskOwnersPartial, null, 2), "utf-8");
  const androidTaskOwnersPartialReport = parseJson(
    runInstalled(installedBin, ["materials", androidSample, "--json", "--task-owners", androidTaskOwnersPartialPath], consumer).stdout,
    "materials Android partial task owners --json"
  );
  if (androidTaskOwnersPartialReport.summary.androidValidationAssignedTaskCount !== 1 ||
      androidTaskOwnersPartialReport.summary.androidValidationUnassignedTaskCount !== ANDROID_VALIDATION_ONE_TASK_GAP_COUNT ||
      androidTaskOwnersPartialReport.summary.androidValidationStaleTaskOwnerMappingCount !== 1 ||
      !androidTaskOwnersPartialReport.androidValidationTaskOwnerReadinessItems.some((item) => item.type === "stale_task_owner_mapping")) {
    throw new Error("installed materials did not expose partial/stale Android validation task owner gaps");
  }
  const androidTaskOwnersPartialGate = runInstalledRaw(
    installedBin,
    ["materials", androidSample, "--json", "--task-owners", androidTaskOwnersPartialPath, "--fail-on-task-owner-gaps"],
    consumer
  );
  if (androidTaskOwnersPartialGate.status !== 2) {
    throw new Error(`installed Android validation task owner gate expected exit 2 for partial owners, got ${androidTaskOwnersPartialGate.status}`);
  }
  const androidTaskOwnersPartialGatePayload = parseJson(
    androidTaskOwnersPartialGate.stdout,
    "materials Android task owner partial gate"
  );
  assertArrayLength(androidTaskOwnersPartialGatePayload.androidValidationTaskOwnerGate.unassignedTaskIds, ANDROID_VALIDATION_ONE_TASK_GAP_COUNT, "Android owner partial gate unassignedTaskIds");
  assertArrayEmpty(androidTaskOwnersPartialGatePayload.androidValidationTaskOwnerGate.placeholderTaskIds, "Android owner partial gate placeholderTaskIds");
  assertArrayLength(androidTaskOwnersPartialGatePayload.androidValidationTaskOwnerGate.staleTaskIds, 1, "Android owner partial gate staleTaskIds");
  assertEqual(androidTaskOwnersPartialGatePayload.androidValidationTaskOwnerGate.staleTaskIds[0], "android-validation:stale:task", "Android owner partial gate stale task id");
  const androidTaskOwnerRowsPath = path.join(consumer, "android-validation-tasks-with-owners.jsonl");
  runInstalled(installedBin, ["materials", androidSample, "--format", "android-validation-tasks-jsonl", "--task-owners", androidTaskOwnersPartialPath, "--out", androidTaskOwnerRowsPath], consumer);
  const androidTaskOwnerRows = fs.readFileSync(androidTaskOwnerRowsPath, "utf-8").trim().split(/\r?\n/).map((line) => parseJson(line, "Android validation task owner JSONL row"));
  if (!androidTaskOwnerRows.some((row) => row.taskOwner === "migration-owner" && row.taskAssignmentReady === true) ||
      !androidTaskOwnerRows.some((row) => row.ownerReadinessType === "unassigned_task")) {
    throw new Error("installed Android validation task export did not include task owner/readiness fields");
  }
  const androidTaskOwnerReadinessJsonlPath = path.join(consumer, "android-validation-task-owner-readiness.jsonl");
  runInstalled(installedBin, ["materials", androidSample, "--format", "android-validation-task-owner-readiness-jsonl", "--task-owners", androidTaskOwnersPartialPath, "--out", androidTaskOwnerReadinessJsonlPath], consumer);
  const androidTaskOwnerReadinessRows = fs.readFileSync(androidTaskOwnerReadinessJsonlPath, "utf-8").trim().split(/\r?\n/).map((line) => parseJson(line, "Android validation task owner readiness JSONL row"));
  if (androidTaskOwnerReadinessRows.length !== ANDROID_VALIDATION_TASK_COUNT ||
      !androidTaskOwnerReadinessRows.some((row) => row.type === "unassigned_task" && row.ownerAssignmentReady === false) ||
      !androidTaskOwnerReadinessRows.some((row) => row.type === "stale_task_owner_mapping" && row.taskId === "android-validation:stale:task" && row.owner === "old-owner")) {
    throw new Error("installed Android validation task owner readiness JSONL did not preserve unassigned/stale gaps");
  }
  const androidTaskOwnerReadinessCsvPath = path.join(consumer, "android-validation-task-owner-readiness.csv");
  runInstalled(installedBin, ["materials", androidSample, "--format", "android-validation-task-owner-readiness-csv", "--task-owners", androidTaskOwnersPartialPath, "--out", androidTaskOwnerReadinessCsvPath], consumer);
  const androidTaskOwnerReadinessCsvContent = fs.readFileSync(androidTaskOwnerReadinessCsvPath, "utf-8");
  if (!androidTaskOwnerReadinessCsvContent.startsWith("recordType,schemaVersion,generatedAt,tool,version,projectPath,taskOwnersPath,offline,authRequired,writeback,") ||
      !androidTaskOwnerReadinessCsvContent.includes("unassigned_task") ||
      !androidTaskOwnerReadinessCsvContent.includes("stale_task_owner_mapping")) {
    throw new Error("installed Android validation task owner readiness CSV did not contain stable handoff columns");
  }

  const androidTaskEvidenceTemplatePath = path.join(consumer, "android-validation-task-evidence-template.json");
  runInstalled(installedBin, ["materials", androidSample, "--task-evidence-template", "--out", androidTaskEvidenceTemplatePath], consumer);
  const androidTaskEvidenceTemplate = parseJson(
    fs.readFileSync(androidTaskEvidenceTemplatePath, "utf-8"),
    "Android validation task evidence template"
  );
  if (androidTaskEvidenceTemplate.schemaVersion !== "android-validation-task-evidence.v1" ||
      androidTaskEvidenceTemplate.projectPath !== androidSample ||
      androidTaskEvidenceTemplate.taskCount !== ANDROID_VALIDATION_TASK_COUNT ||
      Object.keys(androidTaskEvidenceTemplate.tasks || {}).length !== ANDROID_VALIDATION_TASK_COUNT ||
      !Object.values(androidTaskEvidenceTemplate.tasks || {}).every((item) => item.reviewer === "TODO_REVIEWER" && Array.isArray(item.evidenceRefs) && item.evidenceRefs.includes("TODO_EVIDENCE_REF"))) {
    throw new Error("installed Android validation task evidence template did not contain TODO evidence placeholders for every task");
  }

  const androidTaskEvidenceTemplateReport = parseJson(
    runInstalled(installedBin, ["materials", androidSample, "--json", "--task-evidence", androidTaskEvidenceTemplatePath], consumer).stdout,
    "materials Android task evidence template --json"
  );
  if (androidTaskEvidenceTemplateReport.summary.androidValidationEvidenceClosedTaskCount !== 0 ||
      androidTaskEvidenceTemplateReport.summary.androidValidationEvidenceOpenTaskCount !== ANDROID_VALIDATION_TASK_COUNT ||
      androidTaskEvidenceTemplateReport.summary.androidValidationMissingTaskEvidenceCount !== 0 ||
      androidTaskEvidenceTemplateReport.summary.androidValidationEvidencePlaceholderTaskCount !== ANDROID_VALIDATION_TASK_COUNT ||
      androidTaskEvidenceTemplateReport.androidValidationTaskEvidenceReadinessItems.length !== ANDROID_VALIDATION_TASK_COUNT) {
    throw new Error("installed materials did not treat generated Android task evidence template placeholders as open evidence gaps");
  }
  const androidTaskEvidenceTemplateGate = runInstalledRaw(
    installedBin,
    ["materials", androidSample, "--json", "--task-evidence", androidTaskEvidenceTemplatePath, "--fail-on-task-evidence-gaps"],
    consumer
  );
  if (androidTaskEvidenceTemplateGate.status !== 2) {
    throw new Error(`installed Android validation task evidence gate expected exit 2 for template evidence, got ${androidTaskEvidenceTemplateGate.status}`);
  }
  const androidTaskEvidenceTemplateGatePayload = parseJson(
    androidTaskEvidenceTemplateGate.stdout,
    "materials Android task evidence template gate"
  );
  if (!androidTaskEvidenceTemplateGatePayload.androidValidationTaskEvidenceGate ||
      androidTaskEvidenceTemplateGatePayload.androidValidationTaskEvidenceGate.ok !== false ||
      androidTaskEvidenceTemplateGatePayload.androidValidationTaskEvidenceGate.placeholderTaskCount !== ANDROID_VALIDATION_TASK_COUNT) {
    throw new Error("installed Android validation task evidence gate did not report placeholder evidence failures");
  }
  assertArrayLength(androidTaskEvidenceTemplateGatePayload.androidValidationTaskEvidenceGate.openTaskIds, ANDROID_VALIDATION_TASK_COUNT, "Android evidence template gate openTaskIds");
  assertArrayEmpty(androidTaskEvidenceTemplateGatePayload.androidValidationTaskEvidenceGate.missingTaskEvidenceIds, "Android evidence template gate missingTaskEvidenceIds");
  assertArrayLength(androidTaskEvidenceTemplateGatePayload.androidValidationTaskEvidenceGate.placeholderTaskIds, ANDROID_VALIDATION_TASK_COUNT, "Android evidence template gate placeholderTaskIds");
  assertArrayEmpty(androidTaskEvidenceTemplateGatePayload.androidValidationTaskEvidenceGate.blockedTaskIds, "Android evidence template gate blockedTaskIds");
  assertArrayEmpty(androidTaskEvidenceTemplateGatePayload.androidValidationTaskEvidenceGate.staleTaskIds, "Android evidence template gate staleTaskIds");

  const androidTaskEvidenceReady = JSON.parse(JSON.stringify(androidTaskEvidenceTemplate));
  Object.entries(androidTaskEvidenceReady.tasks).forEach(([taskId, metadata], index) => {
    metadata.status = "done";
    metadata.result = "passed";
    metadata.reviewer = `qa-reviewer-${index + 1}`;
    metadata.evidenceRefs = [`docs/android-validation-matrix.md:${index + 1}`];
    metadata.notes = `release smoke evidence for ${taskId}`;
  });
  const androidTaskEvidenceReadyPath = path.join(consumer, "android-validation-task-evidence.json");
  fs.writeFileSync(androidTaskEvidenceReadyPath, JSON.stringify(androidTaskEvidenceReady, null, 2), "utf-8");
  const androidTaskEvidenceReadyReport = parseJson(
    runInstalled(installedBin, ["materials", androidSample, "--json", "--task-evidence", androidTaskEvidenceReadyPath, "--fail-on-task-evidence-gaps"], consumer).stdout,
    "materials Android ready task evidence --json"
  );
  if (androidTaskEvidenceReadyReport.summary.androidValidationEvidenceClosedTaskCount !== ANDROID_VALIDATION_TASK_COUNT ||
      androidTaskEvidenceReadyReport.summary.androidValidationEvidenceOpenTaskCount !== 0 ||
      androidTaskEvidenceReadyReport.summary.androidValidationEvidencePlaceholderTaskCount !== 0 ||
      androidTaskEvidenceReadyReport.androidValidationTaskEvidenceGate.ok !== true) {
    throw new Error("installed materials did not pass task evidence gate for fully closed Android validation tasks");
  }
  assertArrayEmpty(androidTaskEvidenceReadyReport.androidValidationTaskEvidenceGate.openTaskIds, "Android evidence ready gate openTaskIds");
  assertArrayEmpty(androidTaskEvidenceReadyReport.androidValidationTaskEvidenceGate.missingTaskEvidenceIds, "Android evidence ready gate missingTaskEvidenceIds");
  assertArrayEmpty(androidTaskEvidenceReadyReport.androidValidationTaskEvidenceGate.placeholderTaskIds, "Android evidence ready gate placeholderTaskIds");
  assertArrayEmpty(androidTaskEvidenceReadyReport.androidValidationTaskEvidenceGate.blockedTaskIds, "Android evidence ready gate blockedTaskIds");
  assertArrayEmpty(androidTaskEvidenceReadyReport.androidValidationTaskEvidenceGate.staleTaskIds, "Android evidence ready gate staleTaskIds");
  assertArrayEmpty(androidTaskEvidenceReadyReport.androidValidationTaskEvidenceGate.failedTaskIds, "Android evidence ready gate failedTaskIds");
  const androidTaskEvidenceWrongSchema = JSON.parse(JSON.stringify(androidTaskEvidenceReady));
  androidTaskEvidenceWrongSchema.schemaVersion = "android-validation-task-owners.v1";
  const androidTaskEvidenceWrongSchemaPath = path.join(consumer, "wrong-schema-android-validation-task-evidence.json");
  fs.writeFileSync(androidTaskEvidenceWrongSchemaPath, JSON.stringify(androidTaskEvidenceWrongSchema, null, 2), "utf-8");
  const androidTaskEvidenceWrongSchemaError = expectInstalledJsonError(
    installedBin,
    ["materials", androidSample, "--json", "--task-evidence", androidTaskEvidenceWrongSchemaPath],
    consumer,
    "invalid_config",
    /schemaVersion must be android-validation-task-evidence\.v1/
  );

  const androidTaskEvidenceWrongProjectPath = JSON.parse(JSON.stringify(androidTaskEvidenceReady));
  androidTaskEvidenceWrongProjectPath.projectPath = harmonySample;
  const androidTaskEvidenceWrongProjectPathPath = path.join(consumer, "wrong-project-path-android-validation-task-evidence.json");
  fs.writeFileSync(androidTaskEvidenceWrongProjectPathPath, JSON.stringify(androidTaskEvidenceWrongProjectPath, null, 2), "utf-8");
  const androidTaskEvidenceWrongProjectPathError = expectInstalledJsonError(
    installedBin,
    ["materials", androidSample, "--json", "--task-evidence", androidTaskEvidenceWrongProjectPathPath],
    consumer,
    "invalid_config",
    /projectPath must match current project/
  );

  const androidTaskEvidenceOutsideRef = JSON.parse(JSON.stringify(androidTaskEvidenceReady));
  androidTaskEvidenceOutsideRef.tasks[materials.androidValidationTasks[0].taskId].evidenceRefs = ["../other-project/evidence.md"];
  const androidTaskEvidenceOutsideRefPath = path.join(consumer, "outside-ref-android-validation-task-evidence.json");
  fs.writeFileSync(androidTaskEvidenceOutsideRefPath, JSON.stringify(androidTaskEvidenceOutsideRef, null, 2), "utf-8");
  const androidTaskEvidenceOutsideRefError = expectInstalledJsonError(
    installedBin,
    ["materials", androidSample, "--json", "--task-evidence", androidTaskEvidenceOutsideRefPath],
    consumer,
    "invalid_config",
    /evidenceRefs\[0\] must stay within current project/
  );

  const androidTaskEvidenceAbsoluteRef = JSON.parse(JSON.stringify(androidTaskEvidenceReady));
  androidTaskEvidenceAbsoluteRef.tasks[materials.androidValidationTasks[0].taskId].evidenceRefs = [path.join(androidSample, "docs", "android-validation-matrix.md")];
  const androidTaskEvidenceAbsoluteRefPath = path.join(consumer, "absolute-ref-android-validation-task-evidence.json");
  fs.writeFileSync(androidTaskEvidenceAbsoluteRefPath, JSON.stringify(androidTaskEvidenceAbsoluteRef, null, 2), "utf-8");
  const androidTaskEvidenceAbsoluteRefError = expectInstalledJsonError(
    installedBin,
    ["materials", androidSample, "--json", "--task-evidence", androidTaskEvidenceAbsoluteRefPath],
    consumer,
    "invalid_config",
    /evidenceRefs\[0\] must be a relative project path/
  );

  const androidTaskEvidenceTrimmedProjectPath = JSON.parse(JSON.stringify(androidTaskEvidenceReady));
  androidTaskEvidenceTrimmedProjectPath.projectPath = `\t${androidTaskEvidenceTrimmedProjectPath.projectPath}  `;
  const androidTaskEvidenceTrimmedProjectPathPath = path.join(consumer, "trimmed-project-path-android-validation-task-evidence.json");
  fs.writeFileSync(androidTaskEvidenceTrimmedProjectPathPath, JSON.stringify(androidTaskEvidenceTrimmedProjectPath, null, 2), "utf-8");
  const androidTaskEvidenceTrimmedProjectPathReport = parseJson(
    runInstalled(installedBin, ["materials", androidSample, "--json", "--task-evidence", androidTaskEvidenceTrimmedProjectPathPath, "--fail-on-task-evidence-gaps"], consumer).stdout,
    "materials Android task evidence trimmed projectPath --json"
  );
  if (androidTaskEvidenceTrimmedProjectPathReport.summary.androidValidationEvidenceClosedTaskCount !== ANDROID_VALIDATION_TASK_COUNT ||
      androidTaskEvidenceTrimmedProjectPathReport.androidValidationTaskEvidenceGate.ok !== true) {
    throw new Error("installed materials did not trim Android task evidence projectPath before checking the current project");
  }

  const androidTaskEvidenceTrimmedTaskId = {
    schemaVersion: "android-validation-task-evidence.v1",
    projectPath: androidTaskEvidenceTemplate.projectPath,
    tasks: {
      [`\t${materials.androidValidationTasks[0].taskId}  `]: {
        status: "done",
        result: "passed",
        reviewer: "trimmed-key-reviewer",
        evidenceRefs: ["docs/android-validation-matrix.md:trimmed-key"],
        notes: "release smoke task id key trim"
      }
    }
  };
  const androidTaskEvidenceTrimmedTaskIdPath = path.join(consumer, "trimmed-task-id-android-validation-task-evidence.json");
  fs.writeFileSync(androidTaskEvidenceTrimmedTaskIdPath, JSON.stringify(androidTaskEvidenceTrimmedTaskId, null, 2), "utf-8");
  const androidTaskEvidenceTrimmedTaskIdReport = parseJson(
    runInstalled(installedBin, ["materials", androidSample, "--json", "--task-evidence", androidTaskEvidenceTrimmedTaskIdPath], consumer).stdout,
    "materials Android task evidence trimmed task id --json"
  );
  if (androidTaskEvidenceTrimmedTaskIdReport.summary.androidValidationEvidenceClosedTaskCount !== 1 ||
      androidTaskEvidenceTrimmedTaskIdReport.summary.androidValidationStaleTaskEvidenceMappingCount !== 0) {
    throw new Error("installed materials did not trim Android task evidence task IDs before matching current tasks");
  }

  const androidTaskEvidenceDuplicateTaskId = {
    schemaVersion: "android-validation-task-evidence.v1",
    projectPath: androidTaskEvidenceTemplate.projectPath,
    tasks: {
      [materials.androidValidationTasks[0].taskId]: {
        status: "done",
        result: "passed",
        reviewer: "qa-a",
        evidenceRefs: ["docs/android-validation-matrix.md:a"]
      },
      [` ${materials.androidValidationTasks[0].taskId} `]: {
        status: "done",
        result: "passed",
        reviewer: "qa-b",
        evidenceRefs: ["docs/android-validation-matrix.md:b"]
      }
    }
  };
  const androidTaskEvidenceDuplicateTaskIdPath = path.join(consumer, "duplicate-task-id-android-validation-task-evidence.json");
  fs.writeFileSync(androidTaskEvidenceDuplicateTaskIdPath, JSON.stringify(androidTaskEvidenceDuplicateTaskId, null, 2), "utf-8");
  const androidTaskEvidenceDuplicateTaskIdError = expectInstalledJsonError(
    installedBin,
    ["materials", androidSample, "--json", "--task-evidence", androidTaskEvidenceDuplicateTaskIdPath],
    consumer,
    "invalid_config",
    /duplicate task id after trimming/
  );

  const androidTaskEvidenceBlank = JSON.parse(JSON.stringify(androidTaskEvidenceReady));
  const androidTaskEvidenceBlankTaskId = materials.androidValidationTasks[2].taskId;
  androidTaskEvidenceBlank.tasks[androidTaskEvidenceBlankTaskId].reviewer = "   ";
  androidTaskEvidenceBlank.tasks[androidTaskEvidenceBlankTaskId].status = " done ";
  androidTaskEvidenceBlank.tasks[androidTaskEvidenceBlankTaskId].result = " passed ";
  const androidTaskEvidenceBlankPath = path.join(consumer, "blank-android-validation-task-evidence.json");
  fs.writeFileSync(androidTaskEvidenceBlankPath, JSON.stringify(androidTaskEvidenceBlank, null, 2), "utf-8");
  const androidTaskEvidenceBlankGate = runInstalledRaw(
    installedBin,
    ["materials", androidSample, "--json", "--task-evidence", androidTaskEvidenceBlankPath, "--fail-on-task-evidence-gaps"],
    consumer
  );
  if (androidTaskEvidenceBlankGate.status !== 2) {
    throw new Error(`installed Android validation task evidence gate expected exit 2 for blank reviewer, got ${androidTaskEvidenceBlankGate.status}`);
  }
  const androidTaskEvidenceBlankPayload = parseJson(
    androidTaskEvidenceBlankGate.stdout,
    "materials Android task evidence blank reviewer gate"
  );
  if (androidTaskEvidenceBlankPayload.summary.androidValidationEvidenceClosedTaskCount !== ANDROID_VALIDATION_ONE_TASK_GAP_COUNT ||
      androidTaskEvidenceBlankPayload.summary.androidValidationEvidenceOpenTaskCount !== 1 ||
      androidTaskEvidenceBlankPayload.androidValidationTaskEvidenceGate.failedTaskCount !== 1 ||
      !androidTaskEvidenceBlankPayload.androidValidationTaskEvidenceReadinessItems.some((item) => item.taskId === androidTaskEvidenceBlankTaskId && item.reason.includes("真实 reviewer"))) {
    throw new Error("installed Android validation task evidence gate did not treat blank reviewer as missing");
  }
  assertArrayLength(androidTaskEvidenceBlankPayload.androidValidationTaskEvidenceGate.openTaskIds, 1, "Android evidence blank gate openTaskIds");
  assertEqual(androidTaskEvidenceBlankPayload.androidValidationTaskEvidenceGate.openTaskIds[0], androidTaskEvidenceBlankTaskId, "Android evidence blank gate open task id");
  assertArrayEmpty(androidTaskEvidenceBlankPayload.androidValidationTaskEvidenceGate.missingTaskEvidenceIds, "Android evidence blank gate missingTaskEvidenceIds");
  assertArrayEmpty(androidTaskEvidenceBlankPayload.androidValidationTaskEvidenceGate.placeholderTaskIds, "Android evidence blank gate placeholderTaskIds");
  assertArrayEmpty(androidTaskEvidenceBlankPayload.androidValidationTaskEvidenceGate.blockedTaskIds, "Android evidence blank gate blockedTaskIds");
  assertArrayEmpty(androidTaskEvidenceBlankPayload.androidValidationTaskEvidenceGate.staleTaskIds, "Android evidence blank gate staleTaskIds");

  const androidTaskEvidencePartial = {
    schemaVersion: "android-validation-task-evidence.v1",
    projectPath: androidTaskEvidenceTemplate.projectPath,
    tasks: {
      [materials.androidValidationTasks[0].taskId]: {
        status: "done",
        result: "passed",
        reviewer: "qa-lead",
        evidenceRefs: ["docs/android-validation-matrix.md:10"],
        notes: "release smoke first task closed"
      },
      [materials.androidValidationTasks[1].taskId]: {
        status: "blocked",
        result: "blocked",
        reviewer: "qa-lead",
        evidenceRefs: ["docs/android-validation-matrix.md:11"],
        notes: "release smoke blocked validation task"
      },
      "android-validation:stale:evidence": {
        status: "done",
        result: "passed",
        reviewer: "old-qa",
        evidenceRefs: ["docs/old-validation.md:3"],
        notes: "stale evidence mapping"
      }
    }
  };
  const androidTaskEvidencePartialPath = path.join(consumer, "partial-android-validation-task-evidence.json");
  fs.writeFileSync(androidTaskEvidencePartialPath, JSON.stringify(androidTaskEvidencePartial, null, 2), "utf-8");
  const androidTaskEvidencePartialReport = parseJson(
    runInstalled(installedBin, ["materials", androidSample, "--json", "--task-evidence", androidTaskEvidencePartialPath], consumer).stdout,
    "materials Android partial task evidence --json"
  );
  if (androidTaskEvidencePartialReport.summary.androidValidationEvidenceClosedTaskCount !== 1 ||
      androidTaskEvidencePartialReport.summary.androidValidationEvidenceOpenTaskCount !== ANDROID_VALIDATION_ONE_TASK_GAP_COUNT ||
      androidTaskEvidencePartialReport.summary.androidValidationMissingTaskEvidenceCount !== ANDROID_VALIDATION_TWO_TASK_GAP_COUNT ||
      androidTaskEvidencePartialReport.summary.androidValidationEvidenceBlockedTaskCount !== 1 ||
      androidTaskEvidencePartialReport.summary.androidValidationStaleTaskEvidenceMappingCount !== 1 ||
      !androidTaskEvidencePartialReport.androidValidationTaskEvidenceReadinessItems.some((item) => item.type === "blocked_task_evidence") ||
      !androidTaskEvidencePartialReport.androidValidationTaskEvidenceReadinessItems.some((item) => item.type === "stale_task_evidence_mapping")) {
    throw new Error("installed materials did not expose partial/stale Android validation task evidence gaps");
  }
  const androidTaskEvidencePartialGate = runInstalledRaw(
    installedBin,
    ["materials", androidSample, "--json", "--task-evidence", androidTaskEvidencePartialPath, "--fail-on-task-evidence-gaps"],
    consumer
  );
  if (androidTaskEvidencePartialGate.status !== 2) {
    throw new Error(`installed Android validation task evidence gate expected exit 2 for partial evidence, got ${androidTaskEvidencePartialGate.status}`);
  }
  const androidTaskEvidencePartialGatePayload = parseJson(
    androidTaskEvidencePartialGate.stdout,
    "materials Android task evidence partial gate"
  );
  assertArrayLength(androidTaskEvidencePartialGatePayload.androidValidationTaskEvidenceGate.openTaskIds, ANDROID_VALIDATION_ONE_TASK_GAP_COUNT, "Android evidence partial gate openTaskIds");
  assertArrayLength(androidTaskEvidencePartialGatePayload.androidValidationTaskEvidenceGate.missingTaskEvidenceIds, ANDROID_VALIDATION_TWO_TASK_GAP_COUNT, "Android evidence partial gate missingTaskEvidenceIds");
  assertArrayEmpty(androidTaskEvidencePartialGatePayload.androidValidationTaskEvidenceGate.placeholderTaskIds, "Android evidence partial gate placeholderTaskIds");
  assertArrayLength(androidTaskEvidencePartialGatePayload.androidValidationTaskEvidenceGate.blockedTaskIds, 1, "Android evidence partial gate blockedTaskIds");
  assertArrayLength(androidTaskEvidencePartialGatePayload.androidValidationTaskEvidenceGate.staleTaskIds, 1, "Android evidence partial gate staleTaskIds");
  assertEqual(androidTaskEvidencePartialGatePayload.androidValidationTaskEvidenceGate.staleTaskIds[0], "android-validation:stale:evidence", "Android evidence partial gate stale task id");
  const androidTaskEvidenceRowsPath = path.join(consumer, "android-validation-tasks-with-evidence.jsonl");
  runInstalled(installedBin, ["materials", androidSample, "--format", "android-validation-tasks-jsonl", "--task-evidence", androidTaskEvidencePartialPath, "--out", androidTaskEvidenceRowsPath], consumer);
  const androidTaskEvidenceRows = fs.readFileSync(androidTaskEvidenceRowsPath, "utf-8").trim().split(/\r?\n/).map((line) => parseJson(line, "Android validation task evidence JSONL row"));
  if (!androidTaskEvidenceRows.some((row) => row.taskEvidenceReviewer === "qa-lead" && row.taskClosureReady === true) ||
      !androidTaskEvidenceRows.some((row) => row.taskEvidenceBlocked === true && row.evidenceReadinessType === "blocked_task_evidence") ||
      !androidTaskEvidenceRows.some((row) => row.evidenceReadinessType === "missing_task_evidence")) {
    throw new Error("installed Android validation task export did not include task evidence/readiness fields");
  }
  const androidTaskEvidenceReadinessJsonlPath = path.join(consumer, "android-validation-task-evidence-readiness.jsonl");
  runInstalled(installedBin, ["materials", androidSample, "--format", "android-validation-task-evidence-readiness-jsonl", "--task-evidence", androidTaskEvidencePartialPath, "--out", androidTaskEvidenceReadinessJsonlPath], consumer);
  const androidTaskEvidenceReadinessRows = fs.readFileSync(androidTaskEvidenceReadinessJsonlPath, "utf-8").trim().split(/\r?\n/).map((line) => parseJson(line, "Android validation task evidence readiness JSONL row"));
  if (androidTaskEvidenceReadinessRows.length !== ANDROID_VALIDATION_TASK_COUNT ||
      !androidTaskEvidenceReadinessRows.some((row) => row.type === "blocked_task_evidence" && row.evidenceBlocked === true) ||
      !androidTaskEvidenceReadinessRows.some((row) => row.type === "stale_task_evidence_mapping" && row.taskId === "android-validation:stale:evidence")) {
    throw new Error("installed Android validation task evidence readiness JSONL did not preserve blocked/stale gaps");
  }
  const androidTaskEvidenceReadinessCsvPath = path.join(consumer, "android-validation-task-evidence-readiness.csv");
  runInstalled(installedBin, ["materials", androidSample, "--format", "android-validation-task-evidence-readiness-csv", "--task-evidence", androidTaskEvidencePartialPath, "--out", androidTaskEvidenceReadinessCsvPath], consumer);
  const androidTaskEvidenceReadinessCsvContent = fs.readFileSync(androidTaskEvidenceReadinessCsvPath, "utf-8");
  if (!androidTaskEvidenceReadinessCsvContent.startsWith("recordType,schemaVersion,generatedAt,tool,version,projectPath,taskEvidencePath,offline,authRequired,writeback,") ||
      !androidTaskEvidenceReadinessCsvContent.includes("blocked_task_evidence") ||
      !androidTaskEvidenceReadinessCsvContent.includes("stale_task_evidence_mapping")) {
    throw new Error("installed Android validation task evidence readiness CSV did not contain stable handoff columns");
  }

  const androidTaskReadinessMissingGate = runInstalledRaw(
    installedBin,
    ["materials", androidSample, "--json", "--fail-on-task-readiness-gaps"],
    consumer
  );
  if (androidTaskReadinessMissingGate.status !== 2) {
    throw new Error(`installed Android validation task readiness gate expected exit 2 without owner/evidence files, got ${androidTaskReadinessMissingGate.status}`);
  }
  const androidTaskReadinessMissingGatePayload = parseJson(
    androidTaskReadinessMissingGate.stdout,
    "materials Android task readiness missing gate"
  );
  if (!androidTaskReadinessMissingGatePayload.androidValidationTaskReadinessGate ||
      androidTaskReadinessMissingGatePayload.androidValidationTaskReadinessGate.ok !== false ||
      androidTaskReadinessMissingGatePayload.androidValidationTaskReadinessGate.missingTaskOwnersPath !== true ||
      androidTaskReadinessMissingGatePayload.androidValidationTaskReadinessGate.missingTaskEvidencePath !== true ||
      androidTaskReadinessMissingGatePayload.androidValidationTaskReadinessGate.failedTaskCount !== ANDROID_VALIDATION_TASK_COUNT ||
      !Array.isArray(androidTaskReadinessMissingGatePayload.androidValidationTaskReadinessGate.readyTaskIds) ||
      androidTaskReadinessMissingGatePayload.androidValidationTaskReadinessGate.readyTaskIds.length !== 0 ||
      !Array.isArray(androidTaskReadinessMissingGatePayload.androidValidationTaskReadinessGate.ownerAndEvidenceGapTaskIds) ||
      androidTaskReadinessMissingGatePayload.androidValidationTaskReadinessGate.ownerAndEvidenceGapTaskIds.length !== ANDROID_VALIDATION_TASK_COUNT) {
    throw new Error("installed Android validation task readiness gate did not report missing owner/evidence files");
  }

  const androidTaskReadinessReadyGate = parseJson(
    runInstalled(installedBin, ["materials", androidSample, "--json", "--task-owners", androidTaskOwnersReadyPath, "--task-evidence", androidTaskEvidenceReadyPath, "--fail-on-task-readiness-gaps"], consumer).stdout,
    "materials Android task readiness ready gate"
  );
  if (!androidTaskReadinessReadyGate.androidValidationTaskReadinessGate ||
      androidTaskReadinessReadyGate.androidValidationTaskReadinessGate.ok !== true ||
      androidTaskReadinessReadyGate.androidValidationTaskReadinessGate.readyTaskCount !== ANDROID_VALIDATION_TASK_COUNT ||
      androidTaskReadinessReadyGate.androidValidationTaskReadinessGate.failedTaskCount !== 0 ||
      !Array.isArray(androidTaskReadinessReadyGate.androidValidationTaskReadinessGate.readyTaskIds) ||
      androidTaskReadinessReadyGate.androidValidationTaskReadinessGate.readyTaskIds.length !== ANDROID_VALIDATION_TASK_COUNT ||
      !Array.isArray(androidTaskReadinessReadyGate.androidValidationTaskReadinessGate.failedTaskIds) ||
      androidTaskReadinessReadyGate.androidValidationTaskReadinessGate.failedTaskIds.length !== 0) {
    throw new Error("installed Android validation task readiness gate did not pass fully ready owner/evidence metadata");
  }
  const androidTaskReadinessMissingTeamGate = runInstalledRaw(
    installedBin,
    ["materials", androidSample, "--json", "--task-owners", androidTaskOwnersMissingTeamPath, "--task-evidence", androidTaskEvidenceReadyPath, "--fail-on-task-readiness-gaps"],
    consumer
  );
  if (androidTaskReadinessMissingTeamGate.status !== 2) {
    throw new Error(`installed Android validation task readiness gate expected exit 2 for missing team, got ${androidTaskReadinessMissingTeamGate.status}`);
  }
  const androidTaskReadinessMissingTeamPayload = parseJson(
    androidTaskReadinessMissingTeamGate.stdout,
    "materials Android task readiness missing team gate"
  );
  if (!androidTaskReadinessMissingTeamPayload.androidValidationTaskReadinessGate ||
      androidTaskReadinessMissingTeamPayload.androidValidationTaskReadinessGate.readyTaskCount !== ANDROID_VALIDATION_ONE_TASK_GAP_COUNT ||
      androidTaskReadinessMissingTeamPayload.androidValidationTaskReadinessGate.failedTaskCount !== 1 ||
      androidTaskReadinessMissingTeamPayload.androidValidationTaskReadinessGate.ownerGapTaskCount !== 1 ||
      !Array.isArray(androidTaskReadinessMissingTeamPayload.androidValidationTaskReadinessGate.ownerGapTaskIds) ||
      androidTaskReadinessMissingTeamPayload.androidValidationTaskReadinessGate.ownerGapTaskIds.length !== 1 ||
      androidTaskReadinessMissingTeamPayload.androidValidationTaskReadinessGate.ownerGapTaskIds[0] !== androidTaskOwnersMissingTeamTaskId) {
    throw new Error("installed Android validation task readiness gate did not fail missing team metadata");
  }
  const androidTaskReadinessBlankGate = runInstalledRaw(
    installedBin,
    ["materials", androidSample, "--json", "--task-owners", androidTaskOwnersBlankPath, "--task-evidence", androidTaskEvidenceBlankPath, "--fail-on-task-readiness-gaps"],
    consumer
  );
  if (androidTaskReadinessBlankGate.status !== 2) {
    throw new Error(`installed Android validation task readiness gate expected exit 2 for blank owner/evidence metadata, got ${androidTaskReadinessBlankGate.status}`);
  }
  const androidTaskReadinessBlankPayload = parseJson(
    androidTaskReadinessBlankGate.stdout,
    "materials Android task readiness blank metadata gate"
  );
  if (!androidTaskReadinessBlankPayload.androidValidationTaskReadinessGate ||
      androidTaskReadinessBlankPayload.androidValidationTaskReadinessGate.readyTaskCount !== ANDROID_VALIDATION_TWO_TASK_GAP_COUNT ||
      androidTaskReadinessBlankPayload.androidValidationTaskReadinessGate.failedTaskCount !== 2 ||
      androidTaskReadinessBlankPayload.androidValidationTaskReadinessGate.ownerGapTaskCount !== 1 ||
      androidTaskReadinessBlankPayload.androidValidationTaskReadinessGate.evidenceGapTaskCount !== 1 ||
      !Array.isArray(androidTaskReadinessBlankPayload.androidValidationTaskReadinessGate.ownerGapTaskIds) ||
      androidTaskReadinessBlankPayload.androidValidationTaskReadinessGate.ownerGapTaskIds.length !== 1 ||
      !Array.isArray(androidTaskReadinessBlankPayload.androidValidationTaskReadinessGate.evidenceGapTaskIds) ||
      androidTaskReadinessBlankPayload.androidValidationTaskReadinessGate.evidenceGapTaskIds.length !== 1) {
    throw new Error("installed Android validation task readiness gate did not fail blank owner/evidence metadata");
  }

  const androidTaskReadinessPartialGate = runInstalledRaw(
    installedBin,
    ["materials", androidSample, "--json", "--task-owners", androidTaskOwnersPartialPath, "--task-evidence", androidTaskEvidencePartialPath, "--fail-on-task-readiness-gaps"],
    consumer
  );
  if (androidTaskReadinessPartialGate.status !== 2) {
    throw new Error(`installed Android validation task readiness gate expected exit 2 for partial owner/evidence metadata, got ${androidTaskReadinessPartialGate.status}`);
  }
  const androidTaskReadinessPartialGatePayload = parseJson(
    androidTaskReadinessPartialGate.stdout,
    "materials Android task readiness partial gate"
  );
  if (!androidTaskReadinessPartialGatePayload.androidValidationTaskReadinessGate ||
      androidTaskReadinessPartialGatePayload.androidValidationTaskReadinessGate.ok !== false ||
      androidTaskReadinessPartialGatePayload.androidValidationTaskReadinessGate.readyTaskCount !== 1 ||
      androidTaskReadinessPartialGatePayload.androidValidationTaskReadinessGate.failedTaskCount !== ANDROID_VALIDATION_ONE_TASK_GAP_COUNT ||
      androidTaskReadinessPartialGatePayload.androidValidationTaskReadinessGate.blockedTaskCount !== 1 ||
      !Array.isArray(androidTaskReadinessPartialGatePayload.androidValidationTaskReadinessGate.readyTaskIds) ||
      androidTaskReadinessPartialGatePayload.androidValidationTaskReadinessGate.readyTaskIds.length !== 1 ||
      !Array.isArray(androidTaskReadinessPartialGatePayload.androidValidationTaskReadinessGate.blockedTaskIds) ||
      androidTaskReadinessPartialGatePayload.androidValidationTaskReadinessGate.blockedTaskIds.length !== 1 ||
      !Array.isArray(androidTaskReadinessPartialGatePayload.androidValidationTaskReadinessGate.ownerAndEvidenceGapTaskIds) ||
      androidTaskReadinessPartialGatePayload.androidValidationTaskReadinessGate.ownerAndEvidenceGapTaskIds.length !== ANDROID_VALIDATION_TWO_TASK_GAP_COUNT) {
    throw new Error("installed Android validation task readiness gate did not report partial readiness failures");
  }

  const androidTaskReadinessJsonlPath = path.join(consumer, "android-validation-task-readiness.jsonl");
  runInstalled(installedBin, ["materials", androidSample, "--format", "android-validation-task-readiness-jsonl", "--task-owners", androidTaskOwnersPartialPath, "--task-evidence", androidTaskEvidencePartialPath, "--out", androidTaskReadinessJsonlPath], consumer);
  const androidTaskReadinessRows = fs.readFileSync(androidTaskReadinessJsonlPath, "utf-8").trim().split(/\r?\n/).map((line) => parseJson(line, "Android validation task readiness JSONL row"));
  if (androidTaskReadinessRows.length !== ANDROID_VALIDATION_TASK_COUNT ||
      !androidTaskReadinessRows.every((row) => row.recordType === "android_validation_task_readiness" && row.schemaVersion === "android-validation-task-readiness.v1" && row.offline === true && row.authRequired === false && row.writeback === false) ||
      !androidTaskReadinessRows.some((row) => row.readyForReleaseReview === true && row.readinessState === "ready_for_release_review") ||
      !androidTaskReadinessRows.some((row) => row.readinessState === "blocked" && Array.isArray(row.blockingReasons) && row.blockingReasons.includes("blocked_task_evidence")) ||
      !androidTaskReadinessRows.some((row) => row.readinessState === "owner_and_evidence_gaps" && row.ownerReadinessType === "unassigned_task" && row.evidenceReadinessType === "missing_task_evidence")) {
    throw new Error("installed Android validation task readiness JSONL did not combine owner/evidence readiness state");
  }
  const androidTaskReadinessCsvPath = path.join(consumer, "android-validation-task-readiness.csv");
  runInstalled(installedBin, ["materials", androidSample, "--format", "android-validation-task-readiness-csv", "--task-owners", androidTaskOwnersPartialPath, "--task-evidence", androidTaskEvidencePartialPath, "--out", androidTaskReadinessCsvPath], consumer);
  const androidTaskReadinessCsvContent = fs.readFileSync(androidTaskReadinessCsvPath, "utf-8");
  if (!androidTaskReadinessCsvContent.startsWith("recordType,schemaVersion,generatedAt,tool,version,projectPath,taskOwnersPath,taskEvidencePath,offline,authRequired,writeback,") ||
      !androidTaskReadinessCsvContent.includes("ready_for_release_review") ||
      !androidTaskReadinessCsvContent.includes("owner_and_evidence_gaps")) {
    throw new Error("installed Android validation task readiness CSV did not contain stable status board columns");
  }

  const androidMaterialsBundleDir = path.join(consumer, "android-materials-handoff-bundle");
  runInstalled(installedBin, ["materials", androidSample, "--bundle-out", androidMaterialsBundleDir], consumer);
  const androidMaterialsBundleManifest = parseJson(
    fs.readFileSync(path.join(androidMaterialsBundleDir, "materials-bundle-manifest.json"), "utf-8"),
    "Android materials bundle manifest"
  );
  if (androidMaterialsBundleManifest.summary.androidValidationTaskCount !== ANDROID_VALIDATION_TASK_COUNT ||
      androidMaterialsBundleManifest.summary.androidValidationP0TaskCount !== ANDROID_VALIDATION_P0_TASK_COUNT ||
      androidMaterialsBundleManifest.summary.reactNativeMigrationTaskCount !== 0 ||
      !androidMaterialsBundleManifest.gates ||
      androidMaterialsBundleManifest.gates.androidValidationTaskReadiness.scope !== "android_validation_task_release_readiness" ||
      androidMaterialsBundleManifest.gates.androidValidationTaskReadiness.enabled !== false ||
      !androidMaterialsBundleManifest.files.some((file) => file.fileName === "android-validation-tasks.jsonl" && file.recordCount === ANDROID_VALIDATION_TASK_COUNT) ||
      !androidMaterialsBundleManifest.files.some((file) => file.fileName === "android-validation-task-readiness.jsonl" && file.recordCount === ANDROID_VALIDATION_TASK_COUNT) ||
      !androidMaterialsBundleManifest.files.some((file) => file.fileName === "android-validation-task-owner-readiness.jsonl" && file.recordCount === 0) ||
      !androidMaterialsBundleManifest.files.some((file) => file.fileName === "android-validation-task-evidence-readiness.jsonl" && file.recordCount === 0) ||
      !androidMaterialsBundleManifest.files.some((file) => file.fileName === "deveco-build-log-task-readiness.jsonl" && file.recordCount === 0)) {
    throw new Error("installed Android materials bundle manifest did not summarize Android validation task files");
  }
  const androidMaterialsReadyBundleDir = path.join(consumer, "android-materials-ready-handoff-bundle");
  runInstalled(installedBin, [
    "materials",
    androidSample,
    "--task-owners",
    androidTaskOwnersReadyPath,
    "--task-evidence",
    androidTaskEvidenceReadyPath,
    "--fail-on-task-owner-gaps",
    "--fail-on-task-evidence-gaps",
    "--fail-on-task-readiness-gaps",
    "--bundle-out",
    androidMaterialsReadyBundleDir
  ], consumer);
  const androidMaterialsReadyBundleManifest = parseJson(
    fs.readFileSync(path.join(androidMaterialsReadyBundleDir, "materials-bundle-manifest.json"), "utf-8"),
    "Android ready materials bundle manifest"
  );
  if (!androidMaterialsReadyBundleManifest.gates ||
      androidMaterialsReadyBundleManifest.gates.androidValidationTaskOwner.enabled !== true ||
      androidMaterialsReadyBundleManifest.gates.androidValidationTaskOwner.ok !== true ||
      androidMaterialsReadyBundleManifest.gates.androidValidationTaskEvidence.enabled !== true ||
      androidMaterialsReadyBundleManifest.gates.androidValidationTaskEvidence.ok !== true ||
      androidMaterialsReadyBundleManifest.gates.androidValidationTaskReadiness.enabled !== true ||
      androidMaterialsReadyBundleManifest.gates.androidValidationTaskReadiness.ok !== true ||
      androidMaterialsReadyBundleManifest.gates.androidValidationTaskReadiness.readyTaskCount !== ANDROID_VALIDATION_TASK_COUNT ||
      androidMaterialsReadyBundleManifest.gates.androidValidationTaskReadiness.failedTaskCount !== 0 ||
      !Array.isArray(androidMaterialsReadyBundleManifest.gates.androidValidationTaskReadiness.readyTaskIds) ||
      androidMaterialsReadyBundleManifest.gates.androidValidationTaskReadiness.readyTaskIds.length !== ANDROID_VALIDATION_TASK_COUNT) {
    throw new Error("installed Android ready materials bundle manifest did not expose structured gate status");
  }
  const buildLogScan = parseJson(
    runInstalled(installedBin, ["scan", buildLogSample, "--json"], consumer).stdout,
    "scan build-log sample --json"
  );
  if (!buildLogScan.scan || !Array.isArray(buildLogScan.scan.devecoBuildLogIssues) || buildLogScan.scan.devecoBuildLogIssues.length === 0) {
    throw new Error("installed scan did not ingest DevEco/Hvigor build-log issues");
  }
  if (!buildLogScan.findings.some((finding) => finding.ruleId === "deveco.hvigor_build_log_errors")) {
    throw new Error("installed scan did not emit deveco.hvigor_build_log_errors");
  }
  const buildLogMaterials = parseJson(
    runInstalled(installedBin, ["materials", buildLogSample, "--json"], consumer).stdout,
    "materials build-log sample --json"
  );
  if (!buildLogMaterials.summary || buildLogMaterials.summary.devecoBuildLogIssueCount <= 0 || !buildLogMaterials.projectStructureReadiness.buildLogIssues.length) {
    throw new Error("installed materials did not expose DevEco/Hvigor build-log issues");
  }
  if (!buildLogScan.scan.devecoBuildLogIssues.some((item) => item.type === "compile_syntax") ||
      !buildLogMaterials.projectStructureReadiness.buildLogIssues.some((item) => item.type === "compile_syntax" && String(item.action || "").includes("编译报错文件和行号"))) {
    throw new Error("installed scan/materials did not expose DevEco/Hvigor compile_syntax build-log issues");
  }
  if (!buildLogScan.scan.devecoBuildLogIssues.some((item) => item.type === "artifact_packaging") ||
      !buildLogMaterials.projectStructureReadiness.buildLogIssues.some((item) => item.type === "artifact_packaging" && String(item.action || "").includes("HAP/HAR/HSP"))) {
    throw new Error("installed scan/materials did not expose DevEco/Hvigor artifact_packaging build-log issues");
  }
  if (!Array.isArray(buildLogMaterials.devecoBuildLogTasks) ||
      buildLogMaterials.summary.devecoBuildLogTaskCount !== 8 ||
      buildLogMaterials.summary.devecoBuildLogFirstFailureTaskCount !== 1 ||
      buildLogMaterials.summary.devecoBuildLogBlockedTaskCount !== 7 ||
      buildLogMaterials.summary.devecoBuildLogGroupedTaskCount !== 0 ||
      buildLogMaterials.summary.devecoBuildLogDuplicateIssueCount !== 0 ||
      buildLogMaterials.summary.devecoBuildLogOwnerAssignedTaskCount !== 8 ||
      buildLogMaterials.summary.devecoBuildLogOwnerLaneCount < 6 ||
      buildLogMaterials.summary.devecoBuildLogOwnerWorkloadCount !== 8 ||
      !Array.isArray(buildLogMaterials.devecoBuildLogOwnerWorkload) ||
      !buildLogMaterials.devecoBuildLogOwnerWorkload.some((item) => item.ownerLane === "release_artifact" && item.primaryOwnerRole === "发布负责人" && item.p0TaskCount === 1 && item.blockedTaskCount === 1) ||
      !buildLogMaterials.devecoBuildLogOwnerWorkload.some((item) => item.ownerLane === "module_configuration" && item.primaryOwnerRole === "模块负责人" && item.firstFailureTaskCount === 1) ||
      !buildLogMaterials.devecoBuildLogTasks.some((item) => item.sourceIssueType === "module_missing" && item.isFirstFailure === true && item.triageLane === "first_failure" && item.triageOrder === 1) ||
      !buildLogMaterials.devecoBuildLogTasks.some((item) => item.sourceIssueType === "build_failed" && item.triageLane === "build_summary" && item.triageOrder === 0 && item.blockedByTaskId) ||
      !buildLogMaterials.devecoBuildLogTasks.every((item) => item.sourceIssueCount === 1 && item.duplicateIssueCount === 0 && Array.isArray(item.relatedEvidence) && item.relatedEvidence.length === 1) ||
      !buildLogMaterials.devecoBuildLogTasks.every((item) => item.ownerLane && item.primaryOwnerRole && item.ownerHandoffReason && item.ownerNextAction) ||
      !buildLogMaterials.devecoBuildLogTasks.some((item) => item.sourceIssueType === "artifact_packaging" && item.blockedByTaskId && item.triageReason.includes("级联") && item.ownerLane === "release_artifact" && item.primaryOwnerRole === "发布负责人") ||
      !buildLogMaterials.devecoBuildLogTasks.some((item) => item.sourceIssueType === "artifact_packaging" && item.priority === "P0" && item.ownerRole.includes("发布负责人")) ||
      !buildLogMaterials.devecoBuildLogTasks.some((item) => item.sourceIssueType === "compile_syntax" && item.priority === "P1" && item.testMatrix.includes("目标模块 ArkTS/TS 编译复核") && item.ownerLane === "feature_compile" && item.primaryOwnerRole === "功能开发负责人")) {
    throw new Error("installed materials did not convert DevEco/Hvigor build-log issues into handoff tasks");
  }
  const firstBuildLogTask = buildLogMaterials.devecoBuildLogTasks.find((item) => item.isFirstFailure === true);
  const devecoBuildLogTasksJsonlPath = path.join(consumer, "deveco-build-log-tasks.jsonl");
  const devecoBuildLogTasksCsvPath = path.join(consumer, "deveco-build-log-tasks.csv");
  runInstalled(installedBin, ["materials", buildLogSample, "--format", "deveco-build-log-tasks-jsonl", "--out", devecoBuildLogTasksJsonlPath], consumer);
  const devecoBuildLogTaskRows = fs.readFileSync(devecoBuildLogTasksJsonlPath, "utf-8").trim().split(/\r?\n/).map((line) => parseJson(line, "DevEco build-log task JSONL row"));
  if (devecoBuildLogTaskRows.length !== 8 ||
      !devecoBuildLogTaskRows.every((row) => row.recordType === "deveco_build_log_task" && row.schemaVersion === "deveco-build-log-task.v5" && row.offline === true && row.authRequired === false && row.writeback === false) ||
      !devecoBuildLogTaskRows.every((row) => row.sourceIssueCount === 1 && row.duplicateIssueCount === 0 && row.relatedEvidenceCount === 1) ||
      !devecoBuildLogTaskRows.every((row) => row.ownerLane && row.primaryOwnerRole && row.ownerHandoffReason && row.ownerNextAction) ||
      !devecoBuildLogTaskRows.every((row) => row.taskOwnerMatched === false && row.taskAssignmentReady === false && row.ownerGateEnabled === false) ||
      !devecoBuildLogTaskRows.some((row) => row.sourceIssueType === "module_missing" && row.isFirstFailure === true && row.triageLane === "first_failure") ||
      !devecoBuildLogTaskRows.some((row) => row.sourceIssueType === "build_failed" && row.triageOrder === 0 && row.blockedByTaskId === firstBuildLogTask.taskId) ||
      !devecoBuildLogTaskRows.some((row) => row.sourceIssueType === "compile_syntax" && row.blockedByTaskId === firstBuildLogTask.taskId) ||
      !devecoBuildLogTaskRows.some((row) => row.sourceIssueType === "artifact_packaging" && row.localBoundary.includes("does not create build artifacts or sign packages")) ||
      !devecoBuildLogTaskRows.some((row) => row.sourceIssueType === "dependency_resolution" && row.ownerRole.includes("CI负责人"))) {
    throw new Error("installed DevEco build-log task JSONL export did not contain expected rows");
  }
  runInstalled(installedBin, ["materials", buildLogSample, "--format", "deveco-build-log-tasks-csv", "--out", devecoBuildLogTasksCsvPath], consumer);
  const devecoBuildLogTasksCsvContent = fs.readFileSync(devecoBuildLogTasksCsvPath, "utf-8");
  if (!devecoBuildLogTasksCsvContent.startsWith("recordType,schemaVersion,generatedAt,tool,version,projectPath,offline,authRequired,writeback,rank,triageOrder,isFirstFailure,blockedByTaskId,triageLane,triageReason,dedupeKey,sourceIssueCount,duplicateIssueCount,relatedEvidenceCount,relatedEvidenceRefs,dedupeReason,taskId,taskType,category,categoryLabel,sourceIssueType,title,priority,status,ownerRole,ownerLane,primaryOwnerRole,supportingOwnerRoles,ownerHandoffReason,ownerNextAction,") ||
      !devecoBuildLogTasksCsvContent.includes("deveco_build_log_task") ||
      !devecoBuildLogTasksCsvContent.includes("deveco-build-log-task.v5") ||
      !devecoBuildLogTasksCsvContent.includes("taskOwnerMatched,taskAssignmentReady,taskOwnerPlaceholder") ||
      !devecoBuildLogTasksCsvContent.includes("sourceIssueCount") ||
      !devecoBuildLogTasksCsvContent.includes("relatedEvidenceRefs") ||
      !devecoBuildLogTasksCsvContent.includes("primaryOwnerRole") ||
      !devecoBuildLogTasksCsvContent.includes("release_artifact") ||
      !devecoBuildLogTasksCsvContent.includes("first_failure") ||
      !devecoBuildLogTasksCsvContent.includes("build_summary") ||
      !devecoBuildLogTasksCsvContent.includes("deveco-build-log:compile:compile-syntax") ||
      !devecoBuildLogTasksCsvContent.includes("deveco-build-log:artifact:artifact-packaging")) {
    throw new Error("installed DevEco build-log task CSV export did not contain expected task rows");
  }
  const devecoBuildLogOwnerWorkloadJsonlPath = path.join(consumer, "deveco-build-log-owner-workload.jsonl");
  const devecoBuildLogOwnerWorkloadCsvPath = path.join(consumer, "deveco-build-log-owner-workload.csv");
  runInstalled(installedBin, ["materials", buildLogSample, "--format", "deveco-build-log-owner-workload-jsonl", "--out", devecoBuildLogOwnerWorkloadJsonlPath], consumer);
  const devecoBuildLogOwnerWorkloadRows = fs.readFileSync(devecoBuildLogOwnerWorkloadJsonlPath, "utf-8").trim().split(/\r?\n/).map((line) => parseJson(line, "DevEco owner workload JSONL row"));
  if (devecoBuildLogOwnerWorkloadRows.length !== 8 ||
      !devecoBuildLogOwnerWorkloadRows.every((row) => row.recordType === "deveco_build_log_owner_workload" && row.schemaVersion === "deveco-build-log-owner-workload.v1" && row.offline === true && row.authRequired === false && row.writeback === false) ||
      !devecoBuildLogOwnerWorkloadRows.some((row) => row.ownerLane === "release_artifact" && row.primaryOwnerRole === "发布负责人" && row.p0TaskCount === 1 && row.blockedTaskCount === 1 && row.taskIds.some((taskId) => taskId.includes("artifact-packaging"))) ||
      !devecoBuildLogOwnerWorkloadRows.some((row) => row.ownerLane === "module_configuration" && row.firstFailureTaskCount === 1 && row.sourceIssueTypes.includes("module_missing")) ||
      !devecoBuildLogOwnerWorkloadRows.every((row) => row.localBoundary.includes("does not run DevEco Studio or Hvigor"))) {
    throw new Error("installed DevEco owner workload JSONL export did not contain expected rows");
  }
  runInstalled(installedBin, ["materials", buildLogSample, "--format", "deveco-build-log-owner-workload-csv", "--out", devecoBuildLogOwnerWorkloadCsvPath], consumer);
  const devecoBuildLogOwnerWorkloadCsvContent = fs.readFileSync(devecoBuildLogOwnerWorkloadCsvPath, "utf-8");
  if (!devecoBuildLogOwnerWorkloadCsvContent.startsWith("recordType,schemaVersion,generatedAt,tool,version,projectPath,offline,authRequired,writeback,rank,workloadId,ownerLane,primaryOwnerRole,supportingOwnerRoles,taskCount,p0TaskCount,p1TaskCount,firstFailureTaskCount,blockedTaskCount,groupedTaskCount,duplicateIssueCount,sourceIssueTypes,sourceIssueTypeCount,taskIds,nextAction,workloadReason,handoffNote,localBoundary") ||
      !devecoBuildLogOwnerWorkloadCsvContent.includes("deveco_build_log_owner_workload") ||
      !devecoBuildLogOwnerWorkloadCsvContent.includes("deveco-build-log-owner-workload.v1") ||
      !devecoBuildLogOwnerWorkloadCsvContent.includes("release_artifact") ||
      !devecoBuildLogOwnerWorkloadCsvContent.includes("module_configuration")) {
    throw new Error("installed DevEco owner workload CSV export did not contain expected rows");
  }

  const devecoBuildLogTaskOwnersTemplatePath = path.join(consumer, "deveco-build-log-task-owners-template.json");
  runInstalled(installedBin, ["materials", buildLogSample, "--build-log-task-owners-template", "--out", devecoBuildLogTaskOwnersTemplatePath], consumer);
  const devecoBuildLogTaskOwnersTemplate = parseJson(
    fs.readFileSync(devecoBuildLogTaskOwnersTemplatePath, "utf-8"),
    "DevEco build-log task owners template"
  );
  if (devecoBuildLogTaskOwnersTemplate.schemaVersion !== "deveco-build-log-task-owners.v1" ||
      devecoBuildLogTaskOwnersTemplate.projectPath !== buildLogSample ||
      devecoBuildLogTaskOwnersTemplate.taskCount !== 8 ||
      Object.keys(devecoBuildLogTaskOwnersTemplate.tasks || {}).length !== 8 ||
      !Object.values(devecoBuildLogTaskOwnersTemplate.tasks || {}).every((item) => item.owner === "TODO_OWNER" && item.team === "TODO_TEAM")) {
    throw new Error("installed DevEco build-log task owners template did not contain TODO placeholders for every task");
  }

  const devecoBuildLogTaskOwnersTemplateReport = parseJson(
    runInstalled(installedBin, ["materials", buildLogSample, "--json", "--build-log-task-owners", devecoBuildLogTaskOwnersTemplatePath], consumer).stdout,
    "materials DevEco build-log task owners template --json"
  );
  if (devecoBuildLogTaskOwnersTemplateReport.summary.devecoBuildLogRealOwnerAssignedTaskCount !== 0 ||
      devecoBuildLogTaskOwnersTemplateReport.summary.devecoBuildLogUnassignedTaskCount !== 8 ||
      devecoBuildLogTaskOwnersTemplateReport.summary.devecoBuildLogPlaceholderTaskOwnerCount !== 8 ||
      devecoBuildLogTaskOwnersTemplateReport.devecoBuildLogTaskOwnerReadinessItems.length !== 8) {
    throw new Error("installed materials did not treat generated DevEco build-log task owner placeholders as unassigned");
  }
  const devecoBuildLogTaskOwnersTemplateGate = runInstalledRaw(
    installedBin,
    ["materials", buildLogSample, "--json", "--build-log-task-owners", devecoBuildLogTaskOwnersTemplatePath, "--fail-on-build-log-task-owner-gaps"],
    consumer
  );
  if (devecoBuildLogTaskOwnersTemplateGate.status !== 2) {
    throw new Error(`installed DevEco build-log task owner gate expected exit 2 for template owners, got ${devecoBuildLogTaskOwnersTemplateGate.status}`);
  }
  const devecoBuildLogTaskOwnersTemplateGatePayload = parseJson(
    devecoBuildLogTaskOwnersTemplateGate.stdout,
    "materials DevEco build-log task owner template gate"
  );
  if (!devecoBuildLogTaskOwnersTemplateGatePayload.devecoBuildLogTaskOwnerGate ||
      devecoBuildLogTaskOwnersTemplateGatePayload.devecoBuildLogTaskOwnerGate.ok !== false ||
      devecoBuildLogTaskOwnersTemplateGatePayload.devecoBuildLogTaskOwnerGate.placeholderTaskCount !== 8) {
    throw new Error("installed DevEco build-log task owner gate did not report placeholder task failures");
  }
  assertArrayLength(devecoBuildLogTaskOwnersTemplateGatePayload.devecoBuildLogTaskOwnerGate.unassignedTaskIds, 8, "DevEco build-log owner template gate unassignedTaskIds");
  assertArrayLength(devecoBuildLogTaskOwnersTemplateGatePayload.devecoBuildLogTaskOwnerGate.placeholderTaskIds, 8, "DevEco build-log owner template gate placeholderTaskIds");
  assertArrayEmpty(devecoBuildLogTaskOwnersTemplateGatePayload.devecoBuildLogTaskOwnerGate.staleTaskIds, "DevEco build-log owner template gate staleTaskIds");

  const devecoBuildLogTaskOwnersReady = JSON.parse(JSON.stringify(devecoBuildLogTaskOwnersTemplate));
  Object.entries(devecoBuildLogTaskOwnersReady.tasks).forEach(([taskId, metadata], index) => {
    metadata.owner = `build-owner-${index + 1}`;
    metadata.team = "HarmonyOS Build";
    metadata.status = "active";
    metadata.priority = taskId.includes(":artifact:") ? "P0" : metadata.priority;
    metadata.notes = `release smoke owner for ${taskId}`;
  });
  const devecoBuildLogTaskOwnersReadyPath = path.join(consumer, "deveco-build-log-task-owners.json");
  fs.writeFileSync(devecoBuildLogTaskOwnersReadyPath, JSON.stringify(devecoBuildLogTaskOwnersReady, null, 2), "utf-8");
  const devecoBuildLogTaskOwnersReadyReport = parseJson(
    runInstalled(installedBin, ["materials", buildLogSample, "--json", "--build-log-task-owners", devecoBuildLogTaskOwnersReadyPath, "--fail-on-build-log-task-owner-gaps"], consumer).stdout,
    "materials DevEco ready build-log task owners --json"
  );
  if (devecoBuildLogTaskOwnersReadyReport.summary.devecoBuildLogRealOwnerAssignedTaskCount !== 8 ||
      devecoBuildLogTaskOwnersReadyReport.summary.devecoBuildLogUnassignedTaskCount !== 0 ||
      devecoBuildLogTaskOwnersReadyReport.summary.devecoBuildLogPlaceholderTaskOwnerCount !== 0 ||
      devecoBuildLogTaskOwnersReadyReport.devecoBuildLogTaskOwnerGate.ok !== true) {
    throw new Error("installed materials did not pass task owner gate for fully assigned DevEco build-log tasks");
  }
  assertArrayEmpty(devecoBuildLogTaskOwnersReadyReport.devecoBuildLogTaskOwnerGate.unassignedTaskIds, "DevEco build-log owner ready gate unassignedTaskIds");
  assertArrayEmpty(devecoBuildLogTaskOwnersReadyReport.devecoBuildLogTaskOwnerGate.placeholderTaskIds, "DevEco build-log owner ready gate placeholderTaskIds");
  assertArrayEmpty(devecoBuildLogTaskOwnersReadyReport.devecoBuildLogTaskOwnerGate.staleTaskIds, "DevEco build-log owner ready gate staleTaskIds");
  assertArrayEmpty(devecoBuildLogTaskOwnersReadyReport.devecoBuildLogTaskOwnerGate.failedTaskIds, "DevEco build-log owner ready gate failedTaskIds");

  const devecoBuildLogTaskOwnersWrongSchema = JSON.parse(JSON.stringify(devecoBuildLogTaskOwnersReady));
  devecoBuildLogTaskOwnersWrongSchema.schemaVersion = "android-validation-task-owners.v1";
  const devecoBuildLogTaskOwnersWrongSchemaPath = path.join(consumer, "wrong-schema-deveco-build-log-task-owners.json");
  fs.writeFileSync(devecoBuildLogTaskOwnersWrongSchemaPath, JSON.stringify(devecoBuildLogTaskOwnersWrongSchema, null, 2), "utf-8");
  expectInstalledJsonError(
    installedBin,
    ["materials", buildLogSample, "--json", "--build-log-task-owners", devecoBuildLogTaskOwnersWrongSchemaPath],
    consumer,
    "invalid_config",
    /schemaVersion must be deveco-build-log-task-owners\.v1/
  );

  const devecoBuildLogTaskOwnersWrongProjectPath = JSON.parse(JSON.stringify(devecoBuildLogTaskOwnersReady));
  devecoBuildLogTaskOwnersWrongProjectPath.projectPath = androidSample;
  const devecoBuildLogTaskOwnersWrongProjectPathPath = path.join(consumer, "wrong-project-path-deveco-build-log-task-owners.json");
  fs.writeFileSync(devecoBuildLogTaskOwnersWrongProjectPathPath, JSON.stringify(devecoBuildLogTaskOwnersWrongProjectPath, null, 2), "utf-8");
  expectInstalledJsonError(
    installedBin,
    ["materials", buildLogSample, "--json", "--build-log-task-owners", devecoBuildLogTaskOwnersWrongProjectPathPath],
    consumer,
    "invalid_config",
    /projectPath must match current project/
  );

  const devecoBuildLogTaskOwnerReadinessJsonlPath = path.join(consumer, "deveco-build-log-task-owner-readiness.jsonl");
  const devecoBuildLogTaskOwnerReadinessCsvPath = path.join(consumer, "deveco-build-log-task-owner-readiness.csv");
  const firstBuildLogTaskId = firstBuildLogTask.taskId;
  const partialDevEcoBuildLogTaskOwners = {
    schemaVersion: "deveco-build-log-task-owners.v1",
    projectPath: buildLogSample,
    tasks: {
      [firstBuildLogTaskId]: {
        owner: "module-owner",
        team: "HarmonyOS Build",
        status: "active",
        priority: "P0",
        notes: "release smoke first build-log task assigned"
      },
      "deveco-build-log:stale:task": {
        owner: "old-owner",
        team: "Old Build",
        status: "watch",
        priority: "P3",
        notes: "stale mapping"
      }
    }
  };
  const partialDevEcoBuildLogTaskOwnersPath = path.join(consumer, "partial-deveco-build-log-task-owners.json");
  fs.writeFileSync(partialDevEcoBuildLogTaskOwnersPath, JSON.stringify(partialDevEcoBuildLogTaskOwners, null, 2), "utf-8");
  const partialDevEcoBuildLogTaskOwnersReport = parseJson(
    runInstalled(installedBin, ["materials", buildLogSample, "--json", "--build-log-task-owners", partialDevEcoBuildLogTaskOwnersPath], consumer).stdout,
    "materials partial DevEco build-log task owners --json"
  );
  if (partialDevEcoBuildLogTaskOwnersReport.summary.devecoBuildLogRealOwnerAssignedTaskCount !== 1 ||
      partialDevEcoBuildLogTaskOwnersReport.summary.devecoBuildLogUnassignedTaskCount !== 7 ||
      partialDevEcoBuildLogTaskOwnersReport.summary.devecoBuildLogStaleTaskOwnerMappingCount !== 1) {
    throw new Error("installed materials did not report partial DevEco build-log task owner coverage");
  }
  const partialDevEcoBuildLogTaskOwnersGate = runInstalledRaw(
    installedBin,
    ["materials", buildLogSample, "--json", "--build-log-task-owners", partialDevEcoBuildLogTaskOwnersPath, "--fail-on-build-log-task-owner-gaps"],
    consumer
  );
  if (partialDevEcoBuildLogTaskOwnersGate.status !== 2) {
    throw new Error(`installed DevEco build-log task owner gate expected exit 2 for partial owners, got ${partialDevEcoBuildLogTaskOwnersGate.status}`);
  }
  const partialDevEcoBuildLogTaskOwnersGatePayload = parseJson(
    partialDevEcoBuildLogTaskOwnersGate.stdout,
    "materials DevEco build-log task owner partial gate"
  );
  assertArrayLength(partialDevEcoBuildLogTaskOwnersGatePayload.devecoBuildLogTaskOwnerGate.unassignedTaskIds, 7, "DevEco build-log owner partial gate unassignedTaskIds");
  assertArrayEmpty(partialDevEcoBuildLogTaskOwnersGatePayload.devecoBuildLogTaskOwnerGate.placeholderTaskIds, "DevEco build-log owner partial gate placeholderTaskIds");
  assertArrayLength(partialDevEcoBuildLogTaskOwnersGatePayload.devecoBuildLogTaskOwnerGate.staleTaskIds, 1, "DevEco build-log owner partial gate staleTaskIds");
  assertEqual(partialDevEcoBuildLogTaskOwnersGatePayload.devecoBuildLogTaskOwnerGate.staleTaskIds[0], "deveco-build-log:stale:task", "DevEco build-log owner partial gate stale task id");
  runInstalled(installedBin, ["materials", buildLogSample, "--format", "deveco-build-log-task-owner-readiness-jsonl", "--build-log-task-owners", partialDevEcoBuildLogTaskOwnersPath, "--out", devecoBuildLogTaskOwnerReadinessJsonlPath], consumer);
  const devecoBuildLogTaskOwnerReadinessRows = fs.readFileSync(devecoBuildLogTaskOwnerReadinessJsonlPath, "utf-8").trim().split(/\r?\n/).map((line) => parseJson(line, "DevEco build-log task owner readiness JSONL row"));
  if (devecoBuildLogTaskOwnerReadinessRows.length !== 8 ||
      !devecoBuildLogTaskOwnerReadinessRows.every((row) => row.recordType === "deveco_build_log_task_owner_readiness_item" && row.schemaVersion === "deveco-build-log-task-owner-readiness.v1" && row.offline === true && row.authRequired === false && row.writeback === false) ||
      !devecoBuildLogTaskOwnerReadinessRows.some((row) => row.type === "unassigned_task" && row.ownerAssignmentReady === false) ||
      !devecoBuildLogTaskOwnerReadinessRows.some((row) => row.type === "stale_task_owner_mapping" && row.taskId === "deveco-build-log:stale:task" && row.owner === "old-owner")) {
    throw new Error("installed DevEco build-log task owner readiness JSONL export did not contain expected gap rows");
  }
  runInstalled(installedBin, ["materials", buildLogSample, "--format", "deveco-build-log-task-owner-readiness-csv", "--build-log-task-owners", partialDevEcoBuildLogTaskOwnersPath, "--out", devecoBuildLogTaskOwnerReadinessCsvPath], consumer);
  const devecoBuildLogTaskOwnerReadinessCsvContent = fs.readFileSync(devecoBuildLogTaskOwnerReadinessCsvPath, "utf-8");
  if (!devecoBuildLogTaskOwnerReadinessCsvContent.startsWith("recordType,schemaVersion,generatedAt,tool,version,projectPath,taskOwnersPath,offline,authRequired,writeback,") ||
      !devecoBuildLogTaskOwnerReadinessCsvContent.includes("deveco_build_log_task_owner_readiness_item") ||
      !devecoBuildLogTaskOwnerReadinessCsvContent.includes("stale_task_owner_mapping") ||
      !devecoBuildLogTaskOwnerReadinessCsvContent.includes("unassigned_task")) {
    throw new Error("installed DevEco build-log task owner readiness CSV export did not contain expected gap rows");
  }

  const devecoBuildLogTaskEvidenceTemplatePath = path.join(consumer, "deveco-build-log-task-evidence-template.json");
  runInstalled(installedBin, ["materials", buildLogSample, "--build-log-task-evidence-template", "--out", devecoBuildLogTaskEvidenceTemplatePath], consumer);
  const devecoBuildLogTaskEvidenceTemplate = parseJson(
    fs.readFileSync(devecoBuildLogTaskEvidenceTemplatePath, "utf-8"),
    "DevEco build-log task evidence template"
  );
  if (devecoBuildLogTaskEvidenceTemplate.schemaVersion !== "deveco-build-log-task-evidence.v1" ||
      devecoBuildLogTaskEvidenceTemplate.projectPath !== buildLogSample ||
      devecoBuildLogTaskEvidenceTemplate.taskCount !== 8 ||
      Object.keys(devecoBuildLogTaskEvidenceTemplate.tasks || {}).length !== 8 ||
      !Object.values(devecoBuildLogTaskEvidenceTemplate.tasks || {}).every((item) => item.reviewer === "TODO_REVIEWER" && Array.isArray(item.evidenceRefs) && item.evidenceRefs.includes("TODO_EVIDENCE_REF"))) {
    throw new Error("installed DevEco build-log task evidence template did not contain TODO evidence placeholders for every task");
  }

  const devecoBuildLogTaskEvidenceTemplateReport = parseJson(
    runInstalled(installedBin, ["materials", buildLogSample, "--json", "--build-log-task-evidence", devecoBuildLogTaskEvidenceTemplatePath], consumer).stdout,
    "materials DevEco build-log task evidence template --json"
  );
  if (devecoBuildLogTaskEvidenceTemplateReport.summary.devecoBuildLogEvidenceClosedTaskCount !== 0 ||
      devecoBuildLogTaskEvidenceTemplateReport.summary.devecoBuildLogEvidenceOpenTaskCount !== 8 ||
      devecoBuildLogTaskEvidenceTemplateReport.summary.devecoBuildLogEvidencePlaceholderTaskCount !== 8 ||
      devecoBuildLogTaskEvidenceTemplateReport.devecoBuildLogTaskEvidenceReadinessItems.length !== 8) {
    throw new Error("installed materials did not treat generated DevEco build-log task evidence placeholders as open evidence gaps");
  }
  const devecoBuildLogTaskEvidenceTemplateGate = runInstalledRaw(
    installedBin,
    ["materials", buildLogSample, "--json", "--build-log-task-evidence", devecoBuildLogTaskEvidenceTemplatePath, "--fail-on-build-log-task-evidence-gaps"],
    consumer
  );
  if (devecoBuildLogTaskEvidenceTemplateGate.status !== 2) {
    throw new Error(`installed DevEco build-log task evidence gate expected exit 2 for template evidence, got ${devecoBuildLogTaskEvidenceTemplateGate.status}`);
  }
  const devecoBuildLogTaskEvidenceTemplateGatePayload = parseJson(
    devecoBuildLogTaskEvidenceTemplateGate.stdout,
    "materials DevEco build-log task evidence template gate"
  );
  if (!devecoBuildLogTaskEvidenceTemplateGatePayload.devecoBuildLogTaskEvidenceGate ||
      devecoBuildLogTaskEvidenceTemplateGatePayload.devecoBuildLogTaskEvidenceGate.ok !== false ||
      devecoBuildLogTaskEvidenceTemplateGatePayload.devecoBuildLogTaskEvidenceGate.placeholderTaskCount !== 8) {
    throw new Error("installed DevEco build-log task evidence gate did not report placeholder evidence failures");
  }
  assertArrayLength(devecoBuildLogTaskEvidenceTemplateGatePayload.devecoBuildLogTaskEvidenceGate.openTaskIds, 8, "DevEco build-log evidence template gate openTaskIds");
  assertArrayEmpty(devecoBuildLogTaskEvidenceTemplateGatePayload.devecoBuildLogTaskEvidenceGate.missingTaskEvidenceIds, "DevEco build-log evidence template gate missingTaskEvidenceIds");
  assertArrayLength(devecoBuildLogTaskEvidenceTemplateGatePayload.devecoBuildLogTaskEvidenceGate.placeholderTaskIds, 8, "DevEco build-log evidence template gate placeholderTaskIds");
  assertArrayEmpty(devecoBuildLogTaskEvidenceTemplateGatePayload.devecoBuildLogTaskEvidenceGate.blockedTaskIds, "DevEco build-log evidence template gate blockedTaskIds");
  assertArrayEmpty(devecoBuildLogTaskEvidenceTemplateGatePayload.devecoBuildLogTaskEvidenceGate.staleTaskIds, "DevEco build-log evidence template gate staleTaskIds");

  const devecoBuildLogTaskEvidenceReady = JSON.parse(JSON.stringify(devecoBuildLogTaskEvidenceTemplate));
  Object.entries(devecoBuildLogTaskEvidenceReady.tasks).forEach(([taskId, metadata], index) => {
    metadata.status = "done";
    metadata.result = "passed";
    metadata.reviewer = `build-reviewer-${index + 1}`;
    metadata.evidenceRefs = [`docs/deveco-build-log-evidence-${index + 1}.md#${taskId.replace(/[^a-z0-9]+/gi, "-")}`];
    metadata.notes = `release smoke evidence for ${taskId}`;
  });
  const devecoBuildLogTaskEvidenceReadyPath = path.join(consumer, "deveco-build-log-task-evidence.json");
  fs.writeFileSync(devecoBuildLogTaskEvidenceReadyPath, JSON.stringify(devecoBuildLogTaskEvidenceReady, null, 2), "utf-8");
  const devecoBuildLogTaskEvidenceReadyReport = parseJson(
    runInstalled(installedBin, ["materials", buildLogSample, "--json", "--build-log-task-evidence", devecoBuildLogTaskEvidenceReadyPath, "--fail-on-build-log-task-evidence-gaps"], consumer).stdout,
    "materials DevEco ready build-log task evidence --json"
  );
  if (devecoBuildLogTaskEvidenceReadyReport.summary.devecoBuildLogEvidenceClosedTaskCount !== 8 ||
      devecoBuildLogTaskEvidenceReadyReport.summary.devecoBuildLogEvidenceOpenTaskCount !== 0 ||
      devecoBuildLogTaskEvidenceReadyReport.summary.devecoBuildLogEvidencePlaceholderTaskCount !== 0 ||
      devecoBuildLogTaskEvidenceReadyReport.devecoBuildLogTaskEvidenceGate.ok !== true) {
    throw new Error("installed materials did not pass task evidence gate for fully closed DevEco build-log tasks");
  }
  assertArrayEmpty(devecoBuildLogTaskEvidenceReadyReport.devecoBuildLogTaskEvidenceGate.openTaskIds, "DevEco build-log evidence ready gate openTaskIds");
  assertArrayEmpty(devecoBuildLogTaskEvidenceReadyReport.devecoBuildLogTaskEvidenceGate.missingTaskEvidenceIds, "DevEco build-log evidence ready gate missingTaskEvidenceIds");
  assertArrayEmpty(devecoBuildLogTaskEvidenceReadyReport.devecoBuildLogTaskEvidenceGate.placeholderTaskIds, "DevEco build-log evidence ready gate placeholderTaskIds");
  assertArrayEmpty(devecoBuildLogTaskEvidenceReadyReport.devecoBuildLogTaskEvidenceGate.blockedTaskIds, "DevEco build-log evidence ready gate blockedTaskIds");
  assertArrayEmpty(devecoBuildLogTaskEvidenceReadyReport.devecoBuildLogTaskEvidenceGate.staleTaskIds, "DevEco build-log evidence ready gate staleTaskIds");
  assertArrayEmpty(devecoBuildLogTaskEvidenceReadyReport.devecoBuildLogTaskEvidenceGate.failedTaskIds, "DevEco build-log evidence ready gate failedTaskIds");

  const devecoBuildLogTaskEvidenceWrongSchema = JSON.parse(JSON.stringify(devecoBuildLogTaskEvidenceReady));
  devecoBuildLogTaskEvidenceWrongSchema.schemaVersion = "android-validation-task-evidence.v1";
  const devecoBuildLogTaskEvidenceWrongSchemaPath = path.join(consumer, "wrong-schema-deveco-build-log-task-evidence.json");
  fs.writeFileSync(devecoBuildLogTaskEvidenceWrongSchemaPath, JSON.stringify(devecoBuildLogTaskEvidenceWrongSchema, null, 2), "utf-8");
  expectInstalledJsonError(
    installedBin,
    ["materials", buildLogSample, "--json", "--build-log-task-evidence", devecoBuildLogTaskEvidenceWrongSchemaPath],
    consumer,
    "invalid_config",
    /schemaVersion must be deveco-build-log-task-evidence\.v1/
  );

  const devecoBuildLogTaskEvidenceWrongProjectPath = JSON.parse(JSON.stringify(devecoBuildLogTaskEvidenceReady));
  devecoBuildLogTaskEvidenceWrongProjectPath.projectPath = androidSample;
  const devecoBuildLogTaskEvidenceWrongProjectPathPath = path.join(consumer, "wrong-project-path-deveco-build-log-task-evidence.json");
  fs.writeFileSync(devecoBuildLogTaskEvidenceWrongProjectPathPath, JSON.stringify(devecoBuildLogTaskEvidenceWrongProjectPath, null, 2), "utf-8");
  expectInstalledJsonError(
    installedBin,
    ["materials", buildLogSample, "--json", "--build-log-task-evidence", devecoBuildLogTaskEvidenceWrongProjectPathPath],
    consumer,
    "invalid_config",
    /projectPath must match current project/
  );

  const devecoBuildLogTaskEvidenceOutsideRef = JSON.parse(JSON.stringify(devecoBuildLogTaskEvidenceReady));
  devecoBuildLogTaskEvidenceOutsideRef.tasks[firstBuildLogTaskId].evidenceRefs = ["../other-project/build-log.md"];
  const devecoBuildLogTaskEvidenceOutsideRefPath = path.join(consumer, "outside-ref-deveco-build-log-task-evidence.json");
  fs.writeFileSync(devecoBuildLogTaskEvidenceOutsideRefPath, JSON.stringify(devecoBuildLogTaskEvidenceOutsideRef, null, 2), "utf-8");
  expectInstalledJsonError(
    installedBin,
    ["materials", buildLogSample, "--json", "--build-log-task-evidence", devecoBuildLogTaskEvidenceOutsideRefPath],
    consumer,
    "invalid_config",
    /must stay within current project/
  );

  const partialDevEcoBuildLogTaskEvidence = {
    schemaVersion: "deveco-build-log-task-evidence.v1",
    projectPath: buildLogSample,
    tasks: {
      [firstBuildLogTaskId]: {
        status: "done",
        result: "passed",
        reviewer: "qa-lead",
        evidenceRefs: ["docs/deveco-build-log-first-failure.md"],
        notes: "first build-log task closed"
      },
      [buildLogMaterials.devecoBuildLogTasks.find((item) => item.taskId !== firstBuildLogTaskId).taskId]: {
        status: "blocked",
        result: "blocked",
        reviewer: "build-qa",
        evidenceRefs: ["docs/deveco-build-log-blocked.md"],
        notes: "blocked by missing SDK component"
      },
      "deveco-build-log:stale:evidence": {
        status: "done",
        result: "passed",
        reviewer: "old-reviewer",
        evidenceRefs: ["docs/stale-build-log.md"],
        notes: "stale evidence mapping"
      }
    }
  };
  const partialDevEcoBuildLogTaskEvidencePath = path.join(consumer, "partial-deveco-build-log-task-evidence.json");
  fs.writeFileSync(partialDevEcoBuildLogTaskEvidencePath, JSON.stringify(partialDevEcoBuildLogTaskEvidence, null, 2), "utf-8");
  const partialDevEcoBuildLogTaskEvidenceReport = parseJson(
    runInstalled(installedBin, ["materials", buildLogSample, "--json", "--build-log-task-evidence", partialDevEcoBuildLogTaskEvidencePath], consumer).stdout,
    "materials partial DevEco build-log task evidence --json"
  );
  if (partialDevEcoBuildLogTaskEvidenceReport.summary.devecoBuildLogEvidenceClosedTaskCount !== 1 ||
      partialDevEcoBuildLogTaskEvidenceReport.summary.devecoBuildLogEvidenceOpenTaskCount !== 7 ||
      partialDevEcoBuildLogTaskEvidenceReport.summary.devecoBuildLogMissingTaskEvidenceCount !== 6 ||
      partialDevEcoBuildLogTaskEvidenceReport.summary.devecoBuildLogEvidenceBlockedTaskCount !== 1 ||
      partialDevEcoBuildLogTaskEvidenceReport.summary.devecoBuildLogStaleTaskEvidenceMappingCount !== 1) {
    throw new Error("installed materials did not expose partial/stale DevEco build-log task evidence gaps");
  }
  const partialDevEcoBuildLogTaskEvidenceGate = runInstalledRaw(
    installedBin,
    ["materials", buildLogSample, "--json", "--build-log-task-evidence", partialDevEcoBuildLogTaskEvidencePath, "--fail-on-build-log-task-evidence-gaps"],
    consumer
  );
  if (partialDevEcoBuildLogTaskEvidenceGate.status !== 2) {
    throw new Error(`installed DevEco build-log task evidence gate expected exit 2 for partial evidence, got ${partialDevEcoBuildLogTaskEvidenceGate.status}`);
  }
  const partialDevEcoBuildLogTaskEvidenceGatePayload = parseJson(
    partialDevEcoBuildLogTaskEvidenceGate.stdout,
    "materials DevEco build-log task evidence partial gate"
  );
  assertArrayLength(partialDevEcoBuildLogTaskEvidenceGatePayload.devecoBuildLogTaskEvidenceGate.openTaskIds, 7, "DevEco build-log evidence partial gate openTaskIds");
  assertArrayLength(partialDevEcoBuildLogTaskEvidenceGatePayload.devecoBuildLogTaskEvidenceGate.missingTaskEvidenceIds, 6, "DevEco build-log evidence partial gate missingTaskEvidenceIds");
  assertArrayEmpty(partialDevEcoBuildLogTaskEvidenceGatePayload.devecoBuildLogTaskEvidenceGate.placeholderTaskIds, "DevEco build-log evidence partial gate placeholderTaskIds");
  assertArrayLength(partialDevEcoBuildLogTaskEvidenceGatePayload.devecoBuildLogTaskEvidenceGate.blockedTaskIds, 1, "DevEco build-log evidence partial gate blockedTaskIds");
  assertArrayLength(partialDevEcoBuildLogTaskEvidenceGatePayload.devecoBuildLogTaskEvidenceGate.staleTaskIds, 1, "DevEco build-log evidence partial gate staleTaskIds");
  assertEqual(partialDevEcoBuildLogTaskEvidenceGatePayload.devecoBuildLogTaskEvidenceGate.staleTaskIds[0], "deveco-build-log:stale:evidence", "DevEco build-log evidence partial gate stale task id");
  const devecoBuildLogTaskEvidenceRowsPath = path.join(consumer, "deveco-build-log-tasks-with-evidence.jsonl");
  runInstalled(installedBin, ["materials", buildLogSample, "--format", "deveco-build-log-tasks-jsonl", "--build-log-task-evidence", partialDevEcoBuildLogTaskEvidencePath, "--out", devecoBuildLogTaskEvidenceRowsPath], consumer);
  const devecoBuildLogTaskEvidenceRows = fs.readFileSync(devecoBuildLogTaskEvidenceRowsPath, "utf-8").trim().split(/\r?\n/).map((line) => parseJson(line, "DevEco build-log task evidence JSONL row"));
  if (!devecoBuildLogTaskEvidenceRows.some((row) => row.taskEvidenceReviewer === "qa-lead" && row.taskClosureReady === true) ||
      !devecoBuildLogTaskEvidenceRows.some((row) => row.taskEvidenceBlocked === true && row.evidenceReadinessType === "blocked_task_evidence") ||
      !devecoBuildLogTaskEvidenceRows.some((row) => row.evidenceReadinessType === "missing_task_evidence")) {
    throw new Error("installed DevEco build-log task export did not include task evidence/readiness fields");
  }

  const devecoBuildLogTaskEvidenceReadinessJsonlPath = path.join(consumer, "deveco-build-log-task-evidence-readiness.jsonl");
  const devecoBuildLogTaskEvidenceReadinessCsvPath = path.join(consumer, "deveco-build-log-task-evidence-readiness.csv");
  runInstalled(installedBin, ["materials", buildLogSample, "--format", "deveco-build-log-task-evidence-readiness-jsonl", "--build-log-task-evidence", partialDevEcoBuildLogTaskEvidencePath, "--out", devecoBuildLogTaskEvidenceReadinessJsonlPath], consumer);
  const devecoBuildLogTaskEvidenceReadinessRows = fs.readFileSync(devecoBuildLogTaskEvidenceReadinessJsonlPath, "utf-8").trim().split(/\r?\n/).map((line) => parseJson(line, "DevEco build-log task evidence readiness JSONL row"));
  if (devecoBuildLogTaskEvidenceReadinessRows.length !== 8 ||
      !devecoBuildLogTaskEvidenceReadinessRows.every((row) => row.recordType === "deveco_build_log_task_evidence_readiness_item" && row.schemaVersion === "deveco-build-log-task-evidence-readiness.v1" && row.offline === true && row.authRequired === false && row.writeback === false) ||
      !devecoBuildLogTaskEvidenceReadinessRows.some((row) => row.type === "blocked_task_evidence" && row.evidenceBlocked === true) ||
      !devecoBuildLogTaskEvidenceReadinessRows.some((row) => row.type === "stale_task_evidence_mapping" && row.taskId === "deveco-build-log:stale:evidence") ||
      !devecoBuildLogTaskEvidenceReadinessRows.some((row) => row.type === "missing_task_evidence")) {
    throw new Error("installed DevEco build-log task evidence readiness JSONL export did not contain expected gap rows");
  }
  runInstalled(installedBin, ["materials", buildLogSample, "--format", "deveco-build-log-task-evidence-readiness-csv", "--build-log-task-evidence", partialDevEcoBuildLogTaskEvidencePath, "--out", devecoBuildLogTaskEvidenceReadinessCsvPath], consumer);
  const devecoBuildLogTaskEvidenceReadinessCsvContent = fs.readFileSync(devecoBuildLogTaskEvidenceReadinessCsvPath, "utf-8");
  if (!devecoBuildLogTaskEvidenceReadinessCsvContent.startsWith("recordType,schemaVersion,generatedAt,tool,version,projectPath,taskEvidencePath,offline,authRequired,writeback,") ||
      !devecoBuildLogTaskEvidenceReadinessCsvContent.includes("deveco_build_log_task_evidence_readiness_item") ||
      !devecoBuildLogTaskEvidenceReadinessCsvContent.includes("blocked_task_evidence") ||
      !devecoBuildLogTaskEvidenceReadinessCsvContent.includes("stale_task_evidence_mapping")) {
    throw new Error("installed DevEco build-log task evidence readiness CSV export did not contain expected gap rows");
  }

  const devecoBuildLogTaskReadinessMissingGate = runInstalledRaw(
    installedBin,
    ["materials", buildLogSample, "--json", "--fail-on-build-log-task-readiness-gaps"],
    consumer
  );
  if (devecoBuildLogTaskReadinessMissingGate.status !== 2) {
    throw new Error(`installed DevEco build-log task readiness gate expected exit 2 for missing metadata, got ${devecoBuildLogTaskReadinessMissingGate.status}`);
  }
  const devecoBuildLogTaskReadinessMissingGatePayload = parseJson(
    devecoBuildLogTaskReadinessMissingGate.stdout,
    "materials DevEco build-log task readiness missing gate"
  );
  if (!devecoBuildLogTaskReadinessMissingGatePayload.devecoBuildLogTaskReadinessGate ||
      devecoBuildLogTaskReadinessMissingGatePayload.devecoBuildLogTaskReadinessGate.ok !== false ||
      devecoBuildLogTaskReadinessMissingGatePayload.devecoBuildLogTaskReadinessGate.missingTaskOwnersPath !== true ||
      devecoBuildLogTaskReadinessMissingGatePayload.devecoBuildLogTaskReadinessGate.missingTaskEvidencePath !== true ||
      devecoBuildLogTaskReadinessMissingGatePayload.devecoBuildLogTaskReadinessGate.failedTaskCount !== 8 ||
      devecoBuildLogTaskReadinessMissingGatePayload.devecoBuildLogTaskReadinessGate.ownerAndEvidenceGapTaskCount !== 8) {
    throw new Error("installed DevEco build-log task readiness missing gate did not report owner/evidence gaps");
  }

  const devecoBuildLogTaskReadinessReadyGate = parseJson(
    runInstalled(installedBin, [
      "materials",
      buildLogSample,
      "--json",
      "--build-log-task-owners",
      devecoBuildLogTaskOwnersReadyPath,
      "--build-log-task-evidence",
      devecoBuildLogTaskEvidenceReadyPath,
      "--fail-on-build-log-task-readiness-gaps"
    ], consumer).stdout,
    "materials DevEco build-log task readiness ready gate"
  );
  if (!devecoBuildLogTaskReadinessReadyGate.devecoBuildLogTaskReadinessGate ||
      devecoBuildLogTaskReadinessReadyGate.devecoBuildLogTaskReadinessGate.ok !== true ||
      devecoBuildLogTaskReadinessReadyGate.devecoBuildLogTaskReadinessGate.readyTaskCount !== 8 ||
      devecoBuildLogTaskReadinessReadyGate.devecoBuildLogTaskReadinessGate.failedTaskCount !== 0 ||
      !Array.isArray(devecoBuildLogTaskReadinessReadyGate.devecoBuildLogTaskReadinessGate.readyTaskIds) ||
      devecoBuildLogTaskReadinessReadyGate.devecoBuildLogTaskReadinessGate.readyTaskIds.length !== 8) {
    throw new Error("installed DevEco build-log task readiness gate did not pass for ready owners/evidence");
  }

  const blockedUpstreamDevEcoBuildLogTaskOwners = JSON.parse(JSON.stringify(devecoBuildLogTaskOwnersReady));
  blockedUpstreamDevEcoBuildLogTaskOwners.tasks[firstBuildLogTaskId].status = "blocked";
  const blockedUpstreamDevEcoBuildLogTaskOwnersPath = path.join(consumer, "blocked-upstream-deveco-build-log-task-owners.json");
  fs.writeFileSync(blockedUpstreamDevEcoBuildLogTaskOwnersPath, JSON.stringify(blockedUpstreamDevEcoBuildLogTaskOwners, null, 2), "utf-8");
  const devecoBuildLogTaskReadinessBlockedUpstreamGate = runInstalledRaw(
    installedBin,
    [
      "materials",
      buildLogSample,
      "--json",
      "--build-log-task-owners",
      blockedUpstreamDevEcoBuildLogTaskOwnersPath,
      "--build-log-task-evidence",
      devecoBuildLogTaskEvidenceReadyPath,
      "--fail-on-build-log-task-readiness-gaps"
    ],
    consumer
  );
  if (devecoBuildLogTaskReadinessBlockedUpstreamGate.status !== 2) {
    throw new Error(`installed DevEco build-log task readiness blocked-upstream gate expected exit 2, got ${devecoBuildLogTaskReadinessBlockedUpstreamGate.status}`);
  }
  const devecoBuildLogTaskReadinessBlockedUpstreamGatePayload = parseJson(
    devecoBuildLogTaskReadinessBlockedUpstreamGate.stdout,
    "materials DevEco build-log task readiness blocked upstream gate"
  );
  const blockedUpstreamReadinessGate = devecoBuildLogTaskReadinessBlockedUpstreamGatePayload.devecoBuildLogTaskReadinessGate;
  if (!blockedUpstreamReadinessGate ||
      blockedUpstreamReadinessGate.readyTaskCount !== 0 ||
      blockedUpstreamReadinessGate.failedTaskCount !== 8 ||
      blockedUpstreamReadinessGate.blockedTaskCount !== 1 ||
      !Array.isArray(blockedUpstreamReadinessGate.blockedTaskIds) ||
      blockedUpstreamReadinessGate.blockedTaskIds.length !== 1 ||
      blockedUpstreamReadinessGate.blockedTaskIds[0] !== firstBuildLogTaskId ||
      blockedUpstreamReadinessGate.triageDependencyGapTaskCount !== 7 ||
      !Array.isArray(blockedUpstreamReadinessGate.triageDependencyGapTaskIds) ||
      blockedUpstreamReadinessGate.triageDependencyGapTaskIds.length !== 7 ||
      !Array.isArray(blockedUpstreamReadinessGate.triageDependencyBlockerTaskIds) ||
      blockedUpstreamReadinessGate.triageDependencyBlockerTaskIds.length !== 1 ||
      blockedUpstreamReadinessGate.triageDependencyBlockerTaskIds[0] !== firstBuildLogTaskId) {
    throw new Error("installed DevEco build-log task readiness gate did not fail downstream tasks blocked by an unready first failure");
  }

  const devecoBuildLogReadyBundleDir = path.join(consumer, "deveco-build-log-ready-handoff-bundle");
  runInstalled(installedBin, [
    "materials",
    buildLogSample,
    "--build-log-task-owners",
    devecoBuildLogTaskOwnersReadyPath,
    "--build-log-task-evidence",
    devecoBuildLogTaskEvidenceReadyPath,
    "--fail-on-build-log-task-owner-gaps",
    "--fail-on-build-log-task-evidence-gaps",
    "--fail-on-build-log-task-readiness-gaps",
    "--bundle-out",
    devecoBuildLogReadyBundleDir
  ], consumer);
  const devecoBuildLogReadyBundleManifest = parseJson(
    fs.readFileSync(path.join(devecoBuildLogReadyBundleDir, "materials-bundle-manifest.json"), "utf-8"),
    "DevEco build-log ready materials bundle manifest"
  );
  if (!devecoBuildLogReadyBundleManifest.gates ||
      devecoBuildLogReadyBundleManifest.gates.devecoBuildLogTaskOwner.enabled !== true ||
      devecoBuildLogReadyBundleManifest.gates.devecoBuildLogTaskOwner.ok !== true ||
      devecoBuildLogReadyBundleManifest.gates.devecoBuildLogTaskEvidence.enabled !== true ||
      devecoBuildLogReadyBundleManifest.gates.devecoBuildLogTaskEvidence.ok !== true ||
      devecoBuildLogReadyBundleManifest.gates.devecoBuildLogTaskReadiness.enabled !== true ||
      devecoBuildLogReadyBundleManifest.gates.devecoBuildLogTaskReadiness.ok !== true ||
      devecoBuildLogReadyBundleManifest.gates.devecoBuildLogTaskReadiness.readyTaskCount !== 8 ||
      devecoBuildLogReadyBundleManifest.gates.devecoBuildLogTaskReadiness.failedTaskCount !== 0 ||
      !devecoBuildLogReadyBundleManifest.files.some((file) => file.fileName === "deveco-build-log-task-readiness.jsonl" && file.recordCount === 8)) {
    throw new Error("installed DevEco build-log ready bundle manifest did not expose structured gate status");
  }
  assertArrayEmpty(devecoBuildLogReadyBundleManifest.gates.devecoBuildLogTaskOwner.unassignedTaskIds, "DevEco build-log ready bundle owner unassignedTaskIds");
  assertArrayEmpty(devecoBuildLogReadyBundleManifest.gates.devecoBuildLogTaskOwner.placeholderTaskIds, "DevEco build-log ready bundle owner placeholderTaskIds");
  assertArrayEmpty(devecoBuildLogReadyBundleManifest.gates.devecoBuildLogTaskOwner.staleTaskIds, "DevEco build-log ready bundle owner staleTaskIds");
  assertArrayEmpty(devecoBuildLogReadyBundleManifest.gates.devecoBuildLogTaskEvidence.openTaskIds, "DevEco build-log ready bundle evidence openTaskIds");
  assertArrayEmpty(devecoBuildLogReadyBundleManifest.gates.devecoBuildLogTaskEvidence.missingTaskEvidenceIds, "DevEco build-log ready bundle evidence missingTaskEvidenceIds");
  assertArrayEmpty(devecoBuildLogReadyBundleManifest.gates.devecoBuildLogTaskEvidence.placeholderTaskIds, "DevEco build-log ready bundle evidence placeholderTaskIds");
  assertArrayEmpty(devecoBuildLogReadyBundleManifest.gates.devecoBuildLogTaskEvidence.blockedTaskIds, "DevEco build-log ready bundle evidence blockedTaskIds");
  assertArrayEmpty(devecoBuildLogReadyBundleManifest.gates.devecoBuildLogTaskEvidence.staleTaskIds, "DevEco build-log ready bundle evidence staleTaskIds");

  const devecoBuildLogTaskReadinessPartialGate = runInstalledRaw(
    installedBin,
    [
      "materials",
      buildLogSample,
      "--json",
      "--build-log-task-owners",
      partialDevEcoBuildLogTaskOwnersPath,
      "--build-log-task-evidence",
      partialDevEcoBuildLogTaskEvidencePath,
      "--fail-on-build-log-task-readiness-gaps"
    ],
    consumer
  );
  if (devecoBuildLogTaskReadinessPartialGate.status !== 2) {
    throw new Error(`installed DevEco build-log task readiness partial gate expected exit 2, got ${devecoBuildLogTaskReadinessPartialGate.status}`);
  }
  const devecoBuildLogTaskReadinessPartialGatePayload = parseJson(
    devecoBuildLogTaskReadinessPartialGate.stdout,
    "materials DevEco build-log task readiness partial gate"
  );
  if (!devecoBuildLogTaskReadinessPartialGatePayload.devecoBuildLogTaskReadinessGate ||
      devecoBuildLogTaskReadinessPartialGatePayload.devecoBuildLogTaskReadinessGate.ok !== false ||
      devecoBuildLogTaskReadinessPartialGatePayload.devecoBuildLogTaskReadinessGate.readyTaskCount !== 1 ||
      devecoBuildLogTaskReadinessPartialGatePayload.devecoBuildLogTaskReadinessGate.failedTaskCount !== 7 ||
      devecoBuildLogTaskReadinessPartialGatePayload.devecoBuildLogTaskReadinessGate.blockedTaskCount !== 1 ||
      devecoBuildLogTaskReadinessPartialGatePayload.devecoBuildLogTaskReadinessGate.ownerAndEvidenceGapTaskCount !== 6) {
    throw new Error("installed DevEco build-log task readiness partial gate did not report expected failures");
  }

  const devecoBuildLogTaskReadinessJsonlPath = path.join(consumer, "deveco-build-log-task-readiness.jsonl");
  const devecoBuildLogTaskReadinessCsvPath = path.join(consumer, "deveco-build-log-task-readiness.csv");
  runInstalled(installedBin, [
    "materials",
    buildLogSample,
    "--format",
    "deveco-build-log-task-readiness-jsonl",
    "--build-log-task-owners",
    partialDevEcoBuildLogTaskOwnersPath,
    "--build-log-task-evidence",
    partialDevEcoBuildLogTaskEvidencePath,
    "--out",
    devecoBuildLogTaskReadinessJsonlPath
  ], consumer);
  const devecoBuildLogTaskReadinessRows = fs.readFileSync(devecoBuildLogTaskReadinessJsonlPath, "utf-8").trim().split(/\r?\n/).map((line) => parseJson(line, "DevEco build-log task readiness JSONL row"));
  if (devecoBuildLogTaskReadinessRows.length !== 8 ||
      !devecoBuildLogTaskReadinessRows.every((row) => row.recordType === "deveco_build_log_task_readiness" && row.schemaVersion === "deveco-build-log-task-readiness.v1" && row.offline === true && row.authRequired === false && row.writeback === false) ||
      !devecoBuildLogTaskReadinessRows.some((row) => row.readyForRepairReview === true && row.readinessState === "ready_for_repair_review") ||
      !devecoBuildLogTaskReadinessRows.some((row) => row.readinessState === "blocked" && Array.isArray(row.blockingReasons) && row.blockingReasons.includes("blocked_task_evidence")) ||
      !devecoBuildLogTaskReadinessRows.some((row) => row.readinessState === "owner_and_evidence_gaps" && row.ownerReadinessType === "unassigned_task" && row.evidenceReadinessType === "missing_task_evidence")) {
    throw new Error("installed DevEco build-log task readiness JSONL did not combine owner/evidence readiness state");
  }
  runInstalled(installedBin, [
    "materials",
    buildLogSample,
    "--format",
    "deveco-build-log-task-readiness-csv",
    "--build-log-task-owners",
    partialDevEcoBuildLogTaskOwnersPath,
    "--build-log-task-evidence",
    partialDevEcoBuildLogTaskEvidencePath,
    "--out",
    devecoBuildLogTaskReadinessCsvPath
  ], consumer);
  const devecoBuildLogTaskReadinessCsvContent = fs.readFileSync(devecoBuildLogTaskReadinessCsvPath, "utf-8");
  if (!devecoBuildLogTaskReadinessCsvContent.startsWith("recordType,schemaVersion,generatedAt,tool,version,projectPath,taskOwnersPath,taskEvidencePath,offline,authRequired,writeback,") ||
      !devecoBuildLogTaskReadinessCsvContent.includes("deveco_build_log_task_readiness") ||
      !devecoBuildLogTaskReadinessCsvContent.includes("ready_for_repair_review") ||
      !devecoBuildLogTaskReadinessCsvContent.includes("owner_and_evidence_gaps")) {
    throw new Error("installed DevEco build-log task readiness CSV did not contain stable status board columns");
  }

  const duplicateBuildLogMaterials = parseJson(
    runInstalled(installedBin, ["materials", buildLogDuplicateSample, "--json"], consumer).stdout,
    "materials duplicate build-log sample --json"
  );
  if (!duplicateBuildLogMaterials.summary ||
      duplicateBuildLogMaterials.summary.devecoBuildLogIssueCount !== 6 ||
      duplicateBuildLogMaterials.summary.devecoBuildLogTaskCount !== 4 ||
      duplicateBuildLogMaterials.summary.devecoBuildLogGroupedTaskCount !== 2 ||
      duplicateBuildLogMaterials.summary.devecoBuildLogDuplicateIssueCount !== 2 ||
      duplicateBuildLogMaterials.summary.devecoBuildLogOwnerAssignedTaskCount !== 4 ||
      duplicateBuildLogMaterials.summary.devecoBuildLogOwnerLaneCount !== 4 ||
      duplicateBuildLogMaterials.summary.devecoBuildLogOwnerWorkloadCount !== 4 ||
      duplicateBuildLogMaterials.summary.devecoBuildLogFirstFailureTaskCount !== 1 ||
      duplicateBuildLogMaterials.summary.devecoBuildLogBlockedTaskCount !== 3) {
    throw new Error("installed materials did not group repeated DevEco/Hvigor build-log issues");
  }
  const duplicateFirstBuildLogTask = duplicateBuildLogMaterials.devecoBuildLogTasks.find((item) => item.isFirstFailure === true);
  if (!duplicateFirstBuildLogTask ||
      duplicateFirstBuildLogTask.sourceIssueType !== "module_missing" ||
      duplicateFirstBuildLogTask.sourceIssueCount !== 2 ||
      duplicateFirstBuildLogTask.duplicateIssueCount !== 1 ||
      duplicateFirstBuildLogTask.ownerLane !== "module_configuration" ||
      duplicateFirstBuildLogTask.primaryOwnerRole !== "模块负责人" ||
      !duplicateFirstBuildLogTask.ownerHandoffReason.includes("重复出现 2 次") ||
      !Array.isArray(duplicateFirstBuildLogTask.relatedEvidence) ||
      duplicateFirstBuildLogTask.relatedEvidence.length !== 2 ||
      !duplicateBuildLogMaterials.devecoBuildLogOwnerWorkload.some((item) => item.ownerLane === "module_configuration" && item.groupedTaskCount === 1 && item.duplicateIssueCount === 1) ||
      !duplicateBuildLogMaterials.devecoBuildLogOwnerWorkload.some((item) => item.ownerLane === "feature_compile" && item.groupedTaskCount === 1 && item.duplicateIssueCount === 1) ||
      !duplicateBuildLogMaterials.devecoBuildLogTasks.some((item) => item.sourceIssueType === "compile_syntax" && item.sourceIssueCount === 2 && item.blockedByTaskId === duplicateFirstBuildLogTask.taskId && item.primaryOwnerRole === "功能开发负责人")) {
    throw new Error("installed materials did not preserve grouped DevEco/Hvigor build-log evidence");
  }
  const duplicateBuildLogTasksJsonlPath = path.join(consumer, "deveco-build-log-duplicate-tasks.jsonl");
  runInstalled(installedBin, ["materials", buildLogDuplicateSample, "--format", "deveco-build-log-tasks-jsonl", "--out", duplicateBuildLogTasksJsonlPath], consumer);
  const duplicateBuildLogTaskRows = fs.readFileSync(duplicateBuildLogTasksJsonlPath, "utf-8").trim().split(/\r?\n/).map((line) => parseJson(line, "DevEco duplicate build-log task JSONL row"));
  if (duplicateBuildLogTaskRows.length !== 4 ||
      !duplicateBuildLogTaskRows.every((row) => row.schemaVersion === "deveco-build-log-task.v5") ||
      !duplicateBuildLogTaskRows.every((row) => row.ownerLane && row.primaryOwnerRole && row.ownerNextAction) ||
      !duplicateBuildLogTaskRows.some((row) => row.sourceIssueType === "module_missing" && row.sourceIssueCount === 2 && row.relatedEvidenceRefs.length === 2) ||
      !duplicateBuildLogTaskRows.some((row) => row.sourceIssueType === "compile_syntax" && row.duplicateIssueCount === 1 && row.blockedByTaskId === duplicateFirstBuildLogTask.taskId)) {
    throw new Error("installed DevEco duplicate build-log JSONL export did not contain grouped task rows");
  }
  const duplicateBuildLogOwnerWorkloadJsonlPath = path.join(consumer, "deveco-build-log-duplicate-owner-workload.jsonl");
  runInstalled(installedBin, ["materials", buildLogDuplicateSample, "--format", "deveco-build-log-owner-workload-jsonl", "--out", duplicateBuildLogOwnerWorkloadJsonlPath], consumer);
  const duplicateBuildLogOwnerWorkloadRows = fs.readFileSync(duplicateBuildLogOwnerWorkloadJsonlPath, "utf-8").trim().split(/\r?\n/).map((line) => parseJson(line, "DevEco duplicate owner workload JSONL row"));
  if (duplicateBuildLogOwnerWorkloadRows.length !== 4 ||
      !duplicateBuildLogOwnerWorkloadRows.every((row) => row.schemaVersion === "deveco-build-log-owner-workload.v1") ||
      !duplicateBuildLogOwnerWorkloadRows.some((row) => row.ownerLane === "module_configuration" && row.groupedTaskCount === 1 && row.duplicateIssueCount === 1 && row.firstFailureTaskCount === 1) ||
      !duplicateBuildLogOwnerWorkloadRows.some((row) => row.ownerLane === "feature_compile" && row.groupedTaskCount === 1 && row.duplicateIssueCount === 1)) {
    throw new Error("installed DevEco duplicate owner workload export did not preserve grouped workload counts");
  }

  const coverage = parseJson(
    runInstalled(installedBin, ["sources", "coverage", "--json", "--fail-on-gaps"], consumer).stdout,
    "sources coverage --json --fail-on-gaps"
  );
  assertPositiveNumber(coverage.summary && coverage.summary.totalRules, "coverage totalRules");
  if (!Array.isArray(coverage.researchTasks)) {
    throw new Error("installed sources coverage did not return researchTasks");
  }
  if (!coverage.gate || coverage.gate.ok !== true) {
    throw new Error("installed sources coverage gate did not pass");
  }

  const badConfig = path.join(consumer, "invalid-config.json");
  fs.writeFileSync(badConfig, JSON.stringify({
    rules: {
      "config.build_profile_signing": {
        severity: "token=installed-secret-value"
      }
    }
  }, null, 2));
  const jsonErrors = {
    missingArgument: expectInstalledJsonError(installedBin, ["scan", "--json"], consumer, "missing_argument", /scan requires <projectPath>/),
    unknownFlag: expectInstalledJsonError(installedBin, ["--json", "--bad"], consumer, "unknown_flag", /unknown flag: --bad/),
    unknownRule: expectInstalledJsonError(installedBin, ["explain", "does.not.exist", "--json"], consumer, "unknown_rule", /unknown rule: does\.not\.exist/),
    invalidConfig: expectInstalledJsonError(installedBin, ["scan", harmonySample, "--json", "--config", badConfig], consumer, "invalid_config", /invalid severity for rule config\.build_profile_signing/)
  };
  const invalidConfigMessage = jsonErrors.invalidConfig.error.message;
  if (invalidConfigMessage.includes("installed-secret-value") || !invalidConfigMessage.includes("token=[REDACTED]")) {
    throw new Error("installed JSON error redaction did not mask invalid config token value");
  }
  const closedStdout = expectInstalledClosedStdout(
    installedBin,
    ["scan", androidSample, "--json"],
    consumer
  );

  const rootArtifactsAfter = findRootArtifacts();
  if (rootArtifactsAfter.length > 0) {
    throw new Error(`repository root has release artifacts after smoke: ${rootArtifactsAfter.join(", ")}`);
  }

  const result = {
    ok: true,
    packageName: PACKAGE.name,
    version: PACKAGE.version,
    tarball: path.basename(tarball),
    tempDir: keepTemp ? tempRoot : null,
    installedBin,
    checks: {
      doctor: {
        packageName: doctor.packageName,
        bin: doctor.bin,
        version: doctor.version,
        ruleCount: doctor.ruleCount,
        sourceCount: doctor.sourceCount,
        summaryFailed: doctor.summary.failed,
        checkCount: Array.isArray(doctor.checks) ? doctor.checks.length : 0,
        packageFilesBoundaryOk: doctorChecks.get("package.files_boundary").status === "pass",
        changelogVersionOk: doctorChecks.get("release.changelog_version").status === "pass",
        releaseGatesDefinedOk: doctorChecks.get("release.gates_defined").status === "pass",
        sddDocumentCount: doctorChecks.get("sdd.documents").details.checkedDocCount,
        offline: doctor.runtime.offline,
        authRequired: doctor.runtime.authRequired
      },
      manifest: {
        commandCount: Array.isArray(manifest.commands) ? manifest.commands.length : 0,
        packageFileCount: manifest.packageBoundary && Array.isArray(manifest.packageBoundary.files)
          ? manifest.packageBoundary.files.length
          : 0,
        ruleCoverageTotalRules: manifest.ruleCoverage.totalRules,
        ruleCoverageAreaCount: manifest.ruleCoverage && manifest.ruleCoverage.byArea
          ? Object.keys(manifest.ruleCoverage.byArea).length
          : 0,
        ruleCoverageImpactCount: manifest.ruleCoverage && manifest.ruleCoverage.byImpact
          ? Object.keys(manifest.ruleCoverage.byImpact).length
          : 0,
        highOrCriticalRuleCount: manifest.ruleCoverage.releaseReadiness.highOrCriticalRuleCount,
        sourceCoverageGateOk: manifest.evidence.sourceCoverageGate.ok
      },
      roadmap: {
        status: roadmap.releaseReadiness.status,
        productStatusSource: roadmap.productStatus.source,
        gateCount: roadmap.releaseReadiness.gates.length,
        shippedCapabilities: roadmap.statusSummary.shipped || 0,
        partialCapabilities: roadmap.statusSummary.partial || 0,
        plannedCapabilities: roadmap.statusSummary.planned || 0,
        sourceCoverageGateOk: roadmap.releaseReadiness.gates.some((gate) => gate.id === "source.coverage_gate" && gate.status === "pass")
      },
      profile: {
        sample: "examples/harmonyos-entry",
        primaryStack: profile.summary.primaryStack,
        stackCount: Array.isArray(profile.stacks) ? profile.stacks.length : 0,
        riskSurfaceCount: profile.summary.riskSurfaceCount,
        findingCount: profile.riskSnapshot.totalFindings,
        manualInputRequired: profile.manualInputRequired,
        offline: profile.offline
      },
      sourcesVerify: {
        ok: sourceVerify.ok,
        failed: sourceVerify.summary && sourceVerify.summary.failed,
        warnings: sourceVerify.summary && sourceVerify.summary.warnings
      },
      scan: {
        sample: "examples/harmonyos-entry",
        findingCount: scan.findings.length,
        detectedFileCount: scan.scan.detectedFiles.length,
        badConfigSample: "examples/harmonyos-bad-config",
        badConfigFindingCount: badConfigScan.findings.length,
        badConfigBuildProfileFindingCount: badConfigScan.findings.filter((finding) =>
          finding.ruleId === "config.build_profile_signing" ||
          finding.ruleId === "config.build_profile_modules").length,
        badConfigAccountAuthFalsePositiveOk: true
      },
      compare: {
        baseFindings: compare.summary.baseFindings,
        currentFindings: compare.summary.currentFindings,
        newFindings: compare.summary.newFindings,
        existingFindings: compare.summary.existingFindings,
        resolvedFindings: compare.summary.resolvedFindings,
        failOnHighExit: compareFail.status,
        markdownWritten: true
      },
      history: {
        reportCount: history.summary.reportCount,
        transitionCount: history.summary.transitionCount,
        latestNewFindings: history.summary.latestNewFindings,
        latestResolvedFindings: history.summary.latestResolvedFindings,
        failOnHighExit: historyFail.status,
        markdownWritten: true
      },
      portfolio: {
        projectCount: portfolio.summary.projectCount,
        totalLatestNewFindings: portfolio.summary.totalLatestNewFindings,
        regressionProjectCount: portfolio.summary.regressionProjectCount,
        recurringRuleCount: portfolio.recurringRuleIds.length,
        assignedProjectCount: portfolioWithOwners.summary.ownerCoverage.assignedProjectCount,
        unassignedProjectCount: portfolioWithOwners.summary.ownerCoverage.unassignedProjectCount,
        placeholderProjectCount: portfolioWithOwners.summary.ownerCoverage.placeholderProjectCount,
        staleProjectCount: portfolioWithOwners.summary.ownerCoverage.staleProjectCount,
        ownersTemplateProjectCount: ownersTemplate.projectCount,
        ownersWrongSchemaCode: portfolioOwnersWrongSchemaError.error.code,
        ownersWrongHistoriesDirCode: portfolioOwnersWrongHistoriesDirError.error.code,
        ownersTrimmedHistoriesDirAssignedProjectCount: portfolioWithTrimmedHistoriesDirOwners.summary.ownerCoverage.assignedProjectCount,
        ownersTrimmedFieldsOwner: trimmedOwnedProject.ownership.owner,
        ownersTrimmedFieldsTeam: trimmedOwnedProject.ownership.team,
        ownersTrimmedProjectIdAssignedProjectCount: portfolioWithTrimmedProjectIdOwners.summary.ownerCoverage.assignedProjectCount,
        ownersTrimmedProjectIdStaleProjectCount: portfolioWithTrimmedProjectIdOwners.summary.ownerCoverage.staleProjectCount,
        ownersBlankProjectIdCode: portfolioOwnersBlankProjectIdError.error.code,
        ownersDuplicateProjectIdCode: portfolioOwnersDuplicateProjectIdError.error.code,
        ownersMissingTeamGateExit: portfolioOwnersMissingTeamGate.status,
        ownersMissingTeamAssignedProjectCount: portfolioOwnersMissingTeamPayload.summary.ownerCoverage.assignedProjectCount,
        ownersMissingTeamFailedProjectCount: portfolioOwnersMissingTeamPayload.ownerGate.failedProjectCount,
        ownersBlankTeamGateExit: portfolioOwnersBlankTeamGate.status,
        ownersBlankTeamAssignedProjectCount: portfolioOwnersBlankTeamPayload.summary.ownerCoverage.assignedProjectCount,
        ownersBlankTeamFailedProjectCount: portfolioOwnersBlankTeamPayload.ownerGate.failedProjectCount,
        ownersTemplateAssignedProjectCount: portfolioWithTemplateOwners.summary.ownerCoverage.assignedProjectCount,
        ownersTemplatePlaceholderProjectCount: portfolioWithTemplateOwners.summary.ownerCoverage.placeholderProjectCount,
        ownersTemplateOwnerGateExit: portfolioTemplateOwnerGate.status,
        ownerGapExit: portfolioOwnerGap.status,
        ownerGateFailedProjectCount: portfolioOwnerGapPayload.ownerGate.failedProjectCount,
        ownerReadinessItemCount: portfolioWithOwners.ownerReadinessItems.length,
        ownersTemplateReadinessItemCount: portfolioWithTemplateOwners.ownerReadinessItems.length,
        ownerReadinessHandoffIdCount: new Set(portfolioWithOwners.ownerReadinessItems.map((item) => item.handoffId)).size,
        ownerWorkloadJsonlWritten: true,
        ownerWorkloadCsvWritten: true,
        ownerWorkloadItemCount: workloadJsonlRows.length,
        ownerReadinessJsonlWritten: true,
        ownerReadinessCsvWritten: true,
        bundleWritten: fs.existsSync(path.join(portfolioBundleDir, "portfolio-bundle-manifest.json")),
        bundleFileCount: portfolioBundleManifest.files.length,
        bundleOwnerReadinessItemCount: portfolioBundleManifest.summary.ownerReadinessItemCount,
        bundleRepeatCode: portfolioBundleRepeatError.error.code,
        bundleForceRewriteOk: true,
        bundleDirtyDirCode: portfolioBundleDirtyDirError.error.code,
        ownersTemplateWritten: fs.existsSync(portfolioOwnersTemplatePath),
        ownerWorkloadCount: portfolioWithOwners.ownerWorkload.length,
        unassignedWorkloadProjectCount: unassignedWorkload.projectCount,
        failOnHighExit: portfolioFail.status,
        markdownWritten: true,
        jsonlWritten: true,
        csvWritten: true
      },
      materials: {
        sample: "examples/android-native",
        arktsAudioUsageCount: arktsScan.scan.arktsApiUsages.filter((item) => item.category === "audio").length,
        arktsAudioMicrophoneSignalCount: arktsScan.scan.audioMicrophoneSignals.filter((item) => item.sourceLanguage === "arkts").length,
        arktsAudioMicrophoneValidationSignalCount: arktsScan.scan.audioMicrophoneValidationSignals.filter((item) => item.sourceLanguage === "arkts").length,
        arktsAudioMicrophoneValidationIssueCount: arktsScan.scan.audioMicrophoneValidationIssues.filter((item) => item.sourceLanguage === "arkts").length,
        arktsNetworkRequestUsageCount: arktsScan.scan.arktsApiUsages.filter((item) => item.category === "network").length,
        arktsNetworkRequestSignalCount: arktsScan.scan.networkRequestSignals.filter((item) => item.sourceLanguage === "arkts").length,
        arktsNetworkRequestValidationSignalCount: arktsScan.scan.networkRequestValidationSignals.filter((item) => item.sourceLanguage === "arkts").length,
        arktsNetworkRequestValidationIssueCount: arktsScan.scan.networkRequestValidationIssues.filter((item) => item.sourceLanguage === "arkts").length,
        arktsDeviceCapabilitySignalCount: arktsScan.scan.androidDeviceCapabilitySignals.filter((item) => item.sourceLanguage === "arkts").length,
        arktsDeviceCapabilityValidationSignalCount: arktsScan.scan.deviceCapabilityValidationSignals.filter((item) => item.sourceLanguage === "arkts").length,
        arktsDeviceCapabilityValidationIssueCount: arktsScan.scan.deviceCapabilityValidationIssues.filter((item) => item.sourceLanguage === "arkts").length,
        arktsIapUsageCount: arktsScan.scan.arktsApiUsages.filter((item) => item.category === "iap").length,
        arktsIapValidationSignalCount: arktsScan.scan.iapValidationSignals.filter((item) => item.sourceLanguage === "arkts").length,
        arktsIapValidationIssueCount: arktsScan.scan.iapValidationIssues.filter((item) => item.sourceLanguage === "arkts").length,
        arktsWebViewSignalCount: arktsScan.scan.androidWebViewSignals.filter((item) => item.sourceLanguage === "arkts").length,
        arktsWebViewValidationSignalCount: arktsScan.scan.webViewValidationSignals.filter((item) => item.sourceLanguage === "arkts").length,
        arktsWebViewValidationIssueCount: arktsScan.scan.webViewValidationIssues.filter((item) => item.sourceLanguage === "arkts").length,
        arktsLocationSignalCount: arktsScan.scan.androidLocationSignals.filter((item) => item.sourceLanguage === "arkts").length,
        arktsLocationValidationSignalCount: arktsScan.scan.locationValidationSignals.filter((item) => item.sourceLanguage === "arkts").length,
        arktsLocationValidationIssueCount: arktsScan.scan.locationValidationIssues.filter((item) => item.sourceLanguage === "arkts").length,
        arktsLocationMaterialRowCount: arktsMaterials.androidLocationSignals.filter((item) => item.sourceLanguage === "arkts").length,
        arktsLocationValidationTaskCount: arktsMaterials.androidValidationTasks.filter((item) => item.category === "location").length,
        arktsStorageFileSignalCount: arktsScan.scan.androidStorageSignals.filter((item) => item.sourceLanguage === "arkts").length,
        arktsStorageFileValidationSignalCount: arktsScan.scan.storageFileValidationSignals.filter((item) => item.sourceLanguage === "arkts").length,
        arktsStorageFileValidationIssueCount: arktsScan.scan.storageFileValidationIssues.filter((item) => item.sourceLanguage === "arkts").length,
        arktsMediaSignalCount: arktsScan.scan.androidMediaSignals.filter((item) => item.sourceLanguage === "arkts").length,
        arktsMediaPickerValidationSignalCount: arktsScan.scan.mediaPickerValidationSignals.filter((item) => item.sourceLanguage === "arkts").length,
        arktsMediaPickerValidationIssueCount: arktsScan.scan.mediaPickerValidationIssues.filter((item) => item.sourceLanguage === "arkts").length,
        arktsAccountAuthUsageCount: arktsScan.scan.arktsApiUsages.filter((item) => item.category === "account_auth").length,
        arktsAccountAuthValidationSignalCount: arktsScan.scan.accountAuthValidationSignals.filter((item) => item.sourceLanguage === "arkts").length,
        arktsAccountAuthValidationIssueCount: arktsScan.scan.accountAuthValidationIssues.filter((item) => item.sourceLanguage === "arkts").length,
        arktsNotificationSignalCount: arktsScan.scan.androidNotificationSignals.filter((item) => item.sourceLanguage === "arkts").length,
        arktsNotificationValidationSignalCount: arktsScan.scan.notificationPushValidationSignals.filter((item) => item.sourceLanguage === "arkts").length,
        arktsNotificationValidationIssueCount: arktsScan.scan.notificationPushValidationIssues.filter((item) => item.sourceLanguage === "arkts").length,
        arktsAccountAuthChecklistCount: arktsMaterials.accountAuthChecklist.filter((item) => item.riskKind === "arkts_account_auth").length,
        arktsAccountAuthChecklistValidationIssueCount: arktsMaterials.accountAuthChecklist
          .filter((item) => item.riskKind === "arkts_account_auth")
          .flatMap((item) => item.validationReview?.issues || [])
          .filter((item) => item.sourceLanguage === "arkts").length,
        arktsNotificationMaterialRowCount: arktsMaterials.androidNotificationSignals.filter((item) => item.sourceLanguage === "arkts").length,
        arktsWebViewMaterialRowCount: arktsMaterials.androidWebViewSignals.filter((item) => item.sourceLanguage === "arkts").length,
        arktsWebViewValidationTaskCount: arktsMaterials.androidValidationTasks.filter((item) => item.category === "webview").length,
        arktsStorageFileMaterialRowCount: arktsMaterials.androidStorageSignals.filter((item) => item.sourceLanguage === "arkts").length,
        arktsStorageFileValidationTaskCount: arktsMaterials.androidValidationTasks.filter((item) => item.category === "storage_file").length,
        arktsMediaMaterialRowCount: arktsMaterials.androidMediaSignals.filter((item) => item.sourceLanguage === "arkts").length,
        arktsMediaValidationTaskCount: arktsMaterials.androidValidationTasks.filter((item) => item.category === "media_picker").length,
        arktsAudioMicrophoneMaterialRowCount: arktsMaterials.audioMicrophoneSignals.filter((item) => item.sourceLanguage === "arkts").length,
        arktsAudioMicrophoneValidationTaskCount: arktsMaterials.androidValidationTasks.filter((item) => item.category === "audio_microphone").length,
        arktsNetworkRequestMaterialRowCount: arktsMaterials.networkRequestSignals.filter((item) => item.sourceLanguage === "arkts").length,
        arktsNetworkRequestValidationTaskCount: arktsMaterials.androidValidationTasks.filter((item) => item.category === "network_request").length,
        arktsDeviceCapabilityMaterialRowCount: arktsMaterials.androidDeviceCapabilitySignals.filter((item) => item.sourceLanguage === "arkts").length,
        arktsDeviceCapabilityValidationTaskCount: arktsMaterials.androidValidationTasks.filter((item) => item.category === "device_capability" && item.sourceLanguage === "arkts").length,
        arktsIapValidationTaskCount: arktsMaterials.androidValidationTasks.filter((item) => item.category === "iap" && item.sourceLanguage === "arkts").length,
        arktsNotificationValidationTaskCount: arktsMaterials.androidValidationTasks.filter((item) => item.category === "notification_push").length,
        arktsMicrophoneGapCount: arktsGapScan.scan.arktsPermissionGaps.filter((item) => (item.missingPermissions || []).includes("ohos.permission.MICROPHONE")).length,
        arktsPermissionGapJsonlWritten: fs.existsSync(arktsPermissionGapsJsonlPath),
        arktsPermissionGapCsvWritten: fs.existsSync(arktsPermissionGapsCsvPath),
        arktsPermissionGapExportRowCount: arktsPermissionGapRows.length,
        arktsPermissionGapExportMicrophoneRows: arktsPermissionGapRows.filter((item) => (item.missingPermissions || []).includes("ohos.permission.MICROPHONE")).length,
        arktsPermissionGapOwnersTemplateWritten: fs.existsSync(arktsPermissionGapOwnersTemplatePath),
        arktsPermissionGapOwnersTemplateGapCount: arktsPermissionGapIds.length,
        arktsPermissionGapOwnersTemplateAssignedGapCount: arktsPermissionGapOwnersTemplateReport.summary.arktsPermissionGapAssignedCount,
        arktsPermissionGapOwnersTemplatePlaceholderGapCount: arktsPermissionGapOwnersTemplateReport.summary.arktsPermissionGapPlaceholderOwnerCount,
        arktsPermissionGapOwnersTemplateGateExit: arktsPermissionGapOwnersTemplateGate.status,
        arktsPermissionGapOwnerGateFailedGapCount: arktsPermissionGapOwnersTemplateGatePayload.arktsPermissionGapOwnerGate.failedGapCount,
        arktsPermissionGapOwnersReadyAssignedGapCount: arktsPermissionGapOwnersReadyReport.summary.arktsPermissionGapAssignedCount,
        arktsPermissionGapOwnersReadyGateOk: arktsPermissionGapOwnersReadyReport.arktsPermissionGapOwnerGate.ok,
        arktsPermissionGapOwnersWrongSchemaCode: arktsPermissionGapOwnersWrongSchemaError.error.code,
        arktsPermissionGapOwnersWrongProjectPathCode: arktsPermissionGapOwnersWrongProjectPathError.error.code,
        arktsPermissionGapOwnersPartialAssignedGapCount: partialArktsPermissionGapOwnersGatePayload.summary.arktsPermissionGapAssignedCount,
        arktsPermissionGapOwnersPartialUnassignedGapCount: partialArktsPermissionGapOwnersGatePayload.summary.arktsPermissionGapUnassignedCount,
        arktsPermissionGapOwnersPartialStaleGapCount: partialArktsPermissionGapOwnersGatePayload.summary.arktsPermissionGapStaleOwnerMappingCount,
        arktsPermissionGapOwnerPartialStaleGapIdCount: partialArktsPermissionGapOwnersGatePayload.arktsPermissionGapOwnerGate.staleGapIds.length,
        arktsPermissionGapOwnerReadinessJsonlWritten: fs.existsSync(arktsPermissionGapOwnerReadinessJsonlPath),
        arktsPermissionGapOwnerReadinessCsvWritten: fs.existsSync(arktsPermissionGapOwnerReadinessCsvPath),
        arktsPermissionGapOwnerReadinessJsonlRowCount: arktsPermissionGapOwnerReadinessRows.length,
        arktsPermissionGapOwnerReadinessJsonlStaleRowCount: arktsPermissionGapOwnerReadinessRows.filter((item) => item.type === "stale_gap_owner_mapping").length,
        arktsPermissionGapRowsWithOwnersAssignedCount: arktsPermissionGapRowsWithOwners.filter((item) => item.gapAssignmentReady === true).length,
        arktsPermissionGapEvidenceTemplateWritten: fs.existsSync(arktsPermissionGapEvidenceTemplatePath),
        arktsPermissionGapEvidenceTemplateGapCount: Object.keys(arktsPermissionGapEvidenceTemplate.gaps || {}).length,
        arktsPermissionGapEvidenceTemplateClosedGapCount: arktsPermissionGapEvidenceTemplateReport.summary.arktsPermissionGapEvidenceClosedCount,
        arktsPermissionGapEvidenceTemplatePlaceholderGapCount: arktsPermissionGapEvidenceTemplateReport.summary.arktsPermissionGapEvidencePlaceholderCount,
        arktsPermissionGapEvidenceTemplateGateExit: arktsPermissionGapEvidenceTemplateGate.status,
        arktsPermissionGapEvidenceGateFailedGapCount: arktsPermissionGapEvidenceTemplateGatePayload.arktsPermissionGapEvidenceGate.failedGapCount,
        arktsPermissionGapEvidenceReadyClosedGapCount: arktsPermissionGapEvidenceReadyReport.summary.arktsPermissionGapEvidenceClosedCount,
        arktsPermissionGapEvidenceReadyGateOk: arktsPermissionGapEvidenceReadyReport.arktsPermissionGapEvidenceGate.ok,
        arktsPermissionGapEvidenceWrongSchemaCode: arktsPermissionGapEvidenceWrongSchemaError.error.code,
        arktsPermissionGapEvidenceWrongProjectPathCode: arktsPermissionGapEvidenceWrongProjectPathError.error.code,
        arktsPermissionGapEvidenceInvalidRefCaseCount: invalidArktsPermissionGapEvidenceRefs.length,
        arktsPermissionGapEvidencePartialClosedGapCount: partialArktsPermissionGapEvidenceGatePayload.summary.arktsPermissionGapEvidenceClosedCount,
        arktsPermissionGapEvidencePartialOpenGapCount: partialArktsPermissionGapEvidenceGatePayload.summary.arktsPermissionGapEvidenceOpenCount,
        arktsPermissionGapEvidencePartialStaleGapCount: partialArktsPermissionGapEvidenceGatePayload.summary.arktsPermissionGapStaleEvidenceMappingCount,
        arktsPermissionGapEvidencePartialStaleGapIdCount: partialArktsPermissionGapEvidenceGatePayload.arktsPermissionGapEvidenceGate.staleGapIds.length,
        arktsPermissionGapEvidenceReadinessJsonlWritten: fs.existsSync(arktsPermissionGapEvidenceReadinessJsonlPath),
        arktsPermissionGapEvidenceReadinessCsvWritten: fs.existsSync(arktsPermissionGapEvidenceReadinessCsvPath),
        arktsPermissionGapEvidenceReadinessJsonlRowCount: arktsPermissionGapEvidenceReadinessRows.length,
        arktsPermissionGapEvidenceReadinessJsonlStaleRowCount: arktsPermissionGapEvidenceReadinessRows.filter((item) => item.type === "stale_gap_evidence_mapping").length,
        arktsPermissionGapRowsWithEvidenceClosedCount: arktsPermissionGapRowsWithEvidence.filter((item) => item.gapClosureReady === true).length,
        arktsNetworkPermissionGapCount: arktsNetworkGapScan.scan.arktsPermissionGaps.filter((item) => (item.missingPermissions || []).includes("ohos.permission.INTERNET")).length,
        arktsNetworkPermissionMaterialMissingCount: arktsNetworkGapMaterials.networkRequestSignals.filter((item) => item.sourceLanguage === "arkts" &&
          item.permissionReview &&
          item.permissionReview.status === "missing" &&
          (item.permissionReview.missingPermissions || []).includes("ohos.permission.INTERNET")).length,
        flutterDependencyCount: flutterMaterials.summary.flutterDependencyCount,
        flutterChannelUsageCount: flutterMaterials.summary.flutterChannelUsageCount,
        flutterChannelApiUsageCount: flutterMaterials.summary.flutterChannelApiUsageCount,
        flutterPlatformViewCount: flutterMaterials.summary.flutterPlatformViewCount,
        flutterOhosImplementationCount: flutterMaterials.summary.flutterOhosImplementationCount,
        flutterOhosApiHandlerCount: flutterMaterials.summary.flutterOhosApiHandlerCount,
        flutterPluginRegistrationSignalCount: flutterMaterials.summary.flutterPluginRegistrationSignalCount,
        flutterTargetDeviceEvidenceCount: flutterMaterials.summary.flutterTargetDeviceEvidenceCount,
        flutterChannelContractCount: flutterMaterials.summary.flutterChannelContractCount,
        flutterChannelContractReadyCount: flutterMaterials.summary.flutterChannelContractReadyCount,
        flutterChannelContractGapCount: flutterMaterials.summary.flutterChannelContractGapCount,
        flutterChannelRegistrationReadyCount: flutterMaterials.summary.flutterChannelRegistrationReadyCount,
        flutterChannelRegistrationGapCount: flutterMaterials.summary.flutterChannelRegistrationGapCount,
        flutterTargetDeviceEvidenceReadyCount: flutterMaterials.summary.flutterTargetDeviceEvidenceReadyCount,
        flutterTargetDeviceEvidenceGapCount: flutterMaterials.summary.flutterTargetDeviceEvidenceGapCount,
        flutterApiSurfaceReadyCount: flutterMaterials.summary.flutterApiSurfaceReadyCount,
        flutterApiSurfaceGapCount: flutterMaterials.summary.flutterApiSurfaceGapCount,
        flutterApiSurfaceReviewHintCount: flutterMaterials.summary.flutterApiSurfaceReviewHintCount,
        flutterApiSurfaceCapabilityHintCount: flutterMaterials.summary.flutterApiSurfaceCapabilityHintCount,
        flutterApiSurfacePrivacyTopicHintCount: flutterMaterials.summary.flutterApiSurfacePrivacyTopicHintCount,
        flutterEvidenceSampleTargetDeviceEvidenceCount: flutterEvidenceMaterials.summary.flutterTargetDeviceEvidenceCount,
        flutterEvidenceSampleTargetDeviceEvidenceReadyCount: flutterEvidenceMaterials.summary.flutterTargetDeviceEvidenceReadyCount,
        flutterMigrationTaskCount: flutterMaterials.summary.flutterMigrationTaskCount,
        flutterMigrationGapTaskCount: flutterMaterials.summary.flutterMigrationGapTaskCount,
        flutterMigrationReadyTaskCount: flutterMaterials.summary.flutterMigrationReadyTaskCount,
        flutterTaskJsonlWritten: fs.existsSync(flutterMigrationTasksJsonlPath),
        flutterTaskCsvWritten: fs.existsSync(flutterMigrationTasksCsvPath),
        flutterTaskExportRowCount: flutterMigrationTaskRows.length,
        flutterChannelContractsJsonlWritten: fs.existsSync(flutterChannelContractsJsonlPath),
        flutterChannelContractsCsvWritten: fs.existsSync(flutterChannelContractsCsvPath),
        flutterChannelContractsRowCount: flutterChannelContractRows.length,
        flutterChannelContractsReadyRowCount: flutterChannelContractRows.filter((row) => row.implementationReady === true).length,
        flutterTaskOwnersTemplateWritten: fs.existsSync(flutterTaskOwnersTemplatePath),
        flutterTaskOwnersTemplateTaskCount: flutterTaskOwnersTemplate.taskCount,
        flutterTaskOwnersTemplateAssignedTaskCount: flutterTaskOwnersTemplateReport.summary.flutterAssignedTaskCount,
        flutterTaskOwnersTemplatePlaceholderTaskCount: flutterTaskOwnersTemplateReport.summary.flutterPlaceholderTaskOwnerCount,
        flutterTaskOwnersTemplateGateExit: flutterTaskOwnersTemplateGate.status,
        flutterTaskOwnerGateFailedTaskCount: flutterTaskOwnersTemplateGatePayload.flutterTaskOwnerGate.failedTaskCount,
        flutterTaskOwnerTemplateUnassignedTaskIdCount: flutterTaskOwnersTemplateGatePayload.flutterTaskOwnerGate.unassignedTaskIds.length,
        flutterTaskOwnerTemplatePlaceholderTaskIdCount: flutterTaskOwnersTemplateGatePayload.flutterTaskOwnerGate.placeholderTaskIds.length,
        flutterTaskOwnersReadyAssignedTaskCount: flutterTaskOwnersReadyReport.summary.flutterAssignedTaskCount,
        flutterTaskOwnersReadyGateOk: flutterTaskOwnersReadyReport.flutterTaskOwnerGate.ok,
        flutterTaskOwnerReadyFailedTaskIdCount: flutterTaskOwnersReadyReport.flutterTaskOwnerGate.failedTaskIds.length,
        flutterTaskOwnersWrongSchemaCode: flutterTaskOwnersWrongSchemaError.error.code,
        flutterTaskOwnersWrongProjectPathCode: flutterTaskOwnersWrongProjectPathError.error.code,
        flutterTaskOwnersMissingTeamGateExit: flutterTaskOwnersMissingTeamGate.status,
        flutterTaskOwnersMissingTeamAssignedTaskCount: flutterTaskOwnersMissingTeamPayload.summary.flutterAssignedTaskCount,
        flutterTaskOwnersMissingTeamFailedTaskCount: flutterTaskOwnersMissingTeamPayload.flutterTaskOwnerGate.failedTaskCount,
        flutterTaskOwnerMissingTeamUnassignedTaskIdCount: flutterTaskOwnersMissingTeamPayload.flutterTaskOwnerGate.unassignedTaskIds.length,
        flutterTaskOwnersPartialAssignedTaskCount: flutterTaskOwnersPartialReport.summary.flutterAssignedTaskCount,
        flutterTaskOwnersPartialUnassignedTaskCount: flutterTaskOwnersPartialReport.summary.flutterUnassignedTaskCount,
        flutterTaskOwnersPartialStaleTaskCount: flutterTaskOwnersPartialReport.summary.flutterStaleTaskOwnerMappingCount,
        flutterTaskOwnerPartialUnassignedTaskIdCount: flutterTaskOwnersPartialGatePayload.flutterTaskOwnerGate.unassignedTaskIds.length,
        flutterTaskOwnerPartialStaleTaskIdCount: flutterTaskOwnersPartialGatePayload.flutterTaskOwnerGate.staleTaskIds.length,
        flutterTaskOwnerReadinessJsonlWritten: fs.existsSync(flutterTaskOwnerReadinessJsonlPath),
        flutterTaskOwnerReadinessCsvWritten: fs.existsSync(flutterTaskOwnerReadinessCsvPath),
        flutterTaskOwnerReadinessJsonlRowCount: flutterTaskOwnerReadinessRows.length,
        flutterTaskOwnerReadinessJsonlStaleRowCount: flutterTaskOwnerReadinessRows.filter((row) => row.type === "stale_task_owner_mapping").length,
        flutterTaskEvidenceTemplateWritten: fs.existsSync(flutterTaskEvidenceTemplatePath),
        flutterTaskEvidenceTemplateTaskCount: flutterTaskEvidenceTemplate.taskCount,
        flutterTaskEvidenceTemplateClosedTaskCount: flutterTaskEvidenceTemplateReport.summary.flutterEvidenceClosedTaskCount,
        flutterTaskEvidenceTemplatePlaceholderTaskCount: flutterTaskEvidenceTemplateReport.summary.flutterEvidencePlaceholderTaskCount,
        flutterTaskEvidenceTemplateGateExit: flutterTaskEvidenceTemplateGate.status,
        flutterTaskEvidenceGateFailedTaskCount: flutterTaskEvidenceTemplateGatePayload.flutterTaskEvidenceGate.failedTaskCount,
        flutterTaskEvidenceTemplateOpenTaskIdCount: flutterTaskEvidenceTemplateGatePayload.flutterTaskEvidenceGate.openTaskIds.length,
        flutterTaskEvidenceTemplatePlaceholderTaskIdCount: flutterTaskEvidenceTemplateGatePayload.flutterTaskEvidenceGate.placeholderTaskIds.length,
        flutterTaskEvidenceReadyClosedTaskCount: flutterTaskEvidenceReadyReport.summary.flutterEvidenceClosedTaskCount,
        flutterTaskEvidenceReadyGateOk: flutterTaskEvidenceReadyReport.flutterTaskEvidenceGate.ok,
        flutterTaskEvidenceReadyFailedTaskIdCount: flutterTaskEvidenceReadyReport.flutterTaskEvidenceGate.failedTaskIds.length,
        flutterTaskEvidenceWrongSchemaCode: flutterTaskEvidenceWrongSchemaError.error.code,
        flutterTaskEvidenceWrongProjectPathCode: flutterTaskEvidenceWrongProjectPathError.error.code,
        flutterTaskEvidenceOutsideRefCode: flutterTaskEvidenceOutsideRefError.error.code,
        flutterTaskEvidenceAbsoluteRefCode: flutterTaskEvidenceAbsoluteRefError.error.code,
        flutterTaskEvidenceUrlRefCode: flutterTaskEvidenceUrlRefError.error.code,
        flutterTaskEvidenceBlankGateExit: flutterTaskEvidenceBlankGate.status,
        flutterTaskEvidenceBlankClosedTaskCount: flutterTaskEvidenceBlankPayload.summary.flutterEvidenceClosedTaskCount,
        flutterTaskEvidenceBlankFailedTaskCount: flutterTaskEvidenceBlankPayload.flutterTaskEvidenceGate.failedTaskCount,
        flutterTaskEvidenceBlankOpenTaskIdCount: flutterTaskEvidenceBlankPayload.flutterTaskEvidenceGate.openTaskIds.length,
        flutterTaskEvidencePartialClosedTaskCount: flutterTaskEvidencePartialReport.summary.flutterEvidenceClosedTaskCount,
        flutterTaskEvidencePartialOpenTaskCount: flutterTaskEvidencePartialReport.summary.flutterEvidenceOpenTaskCount,
        flutterTaskEvidencePartialMissingTaskCount: flutterTaskEvidencePartialReport.summary.flutterMissingTaskEvidenceCount,
        flutterTaskEvidencePartialBlockedTaskCount: flutterTaskEvidencePartialReport.summary.flutterEvidenceBlockedTaskCount,
        flutterTaskEvidencePartialStaleTaskCount: flutterTaskEvidencePartialReport.summary.flutterStaleTaskEvidenceMappingCount,
        flutterTaskEvidencePartialOpenTaskIdCount: flutterTaskEvidencePartialGatePayload.flutterTaskEvidenceGate.openTaskIds.length,
        flutterTaskEvidencePartialMissingTaskEvidenceIdCount: flutterTaskEvidencePartialGatePayload.flutterTaskEvidenceGate.missingTaskEvidenceIds.length,
        flutterTaskEvidencePartialBlockedTaskIdCount: flutterTaskEvidencePartialGatePayload.flutterTaskEvidenceGate.blockedTaskIds.length,
        flutterTaskEvidencePartialStaleTaskIdCount: flutterTaskEvidencePartialGatePayload.flutterTaskEvidenceGate.staleTaskIds.length,
        flutterTaskEvidenceReadinessItemCount: flutterTaskEvidencePartialReport.flutterTaskEvidenceReadinessItems.length,
        flutterTaskEvidenceJsonlWritten: fs.existsSync(flutterTaskEvidenceRowsPath),
        flutterTaskEvidenceJsonlClosedRowCount: flutterTaskEvidenceRows.filter((row) => row.taskClosureReady === true).length,
        flutterTaskEvidenceReadinessJsonlWritten: fs.existsSync(flutterTaskEvidenceReadinessJsonlPath),
        flutterTaskEvidenceReadinessCsvWritten: fs.existsSync(flutterTaskEvidenceReadinessCsvPath),
        flutterTaskEvidenceReadinessJsonlRowCount: flutterTaskEvidenceReadinessRows.length,
        flutterTaskEvidenceReadinessJsonlStaleRowCount: flutterTaskEvidenceReadinessRows.filter((row) => row.type === "stale_task_evidence_mapping").length,
        flutterTaskReadinessMissingGateExit: flutterTaskReadinessMissingGate.status,
        flutterTaskReadinessMissingGateFailedTaskCount: flutterTaskReadinessMissingGatePayload.flutterTaskReadinessGate.failedTaskCount,
        flutterTaskReadinessReadyGateOk: flutterTaskReadinessReadyGate.flutterTaskReadinessGate.ok,
        flutterTaskReadinessReadyGateReadyTaskIdCount: flutterTaskReadinessReadyGate.flutterTaskReadinessGate.readyTaskIds.length,
        flutterTaskReadinessMissingTeamGateExit: flutterTaskReadinessMissingTeamGate.status,
        flutterTaskReadinessMissingTeamFailedTaskCount: flutterTaskReadinessMissingTeamPayload.flutterTaskReadinessGate.failedTaskCount,
        flutterTaskReadinessPartialGateExit: flutterTaskReadinessPartialGate.status,
        flutterTaskReadinessPartialGateFailedTaskCount: flutterTaskReadinessPartialGatePayload.flutterTaskReadinessGate.failedTaskCount,
        flutterTaskReadinessPartialGateBlockedTaskIdCount: flutterTaskReadinessPartialGatePayload.flutterTaskReadinessGate.blockedTaskIds.length,
        flutterTaskReadinessPartialGateOwnerAndEvidenceGapTaskIdCount: flutterTaskReadinessPartialGatePayload.flutterTaskReadinessGate.ownerAndEvidenceGapTaskIds.length,
        flutterTaskReadinessJsonlWritten: fs.existsSync(flutterTaskReadinessJsonlPath),
        flutterTaskReadinessCsvWritten: fs.existsSync(flutterTaskReadinessCsvPath),
        flutterTaskReadinessJsonlRowCount: flutterTaskReadinessRows.length,
        flutterTaskReadinessReadyRowCount: flutterTaskReadinessRows.filter((row) => row.readyForMigrationReview === true).length,
        flutterTaskReadinessBlockedRowCount: flutterTaskReadinessRows.filter((row) => row.readinessState === "blocked").length,
        flutterApiSurfaceReviewTemplateWritten: fs.existsSync(flutterApiSurfaceReviewTemplatePath),
        flutterApiSurfaceReviewTemplateReviewCount: flutterApiSurfaceReviewTemplate.reviewCount,
        flutterApiSurfaceReviewMissingGateExit: flutterApiSurfaceMissingGate.status,
        flutterApiSurfaceReviewMissingGateFailedReviewCount: flutterApiSurfaceMissingGatePayload.flutterApiSurfaceReviewGate.failedReviewCount,
        flutterApiSurfaceReviewReadyClosedReviewCount: flutterApiSurfaceReadyGate.summary.flutterApiSurfaceReviewClosedCount,
        flutterApiSurfaceReviewReadyGateOk: flutterApiSurfaceReadyGate.flutterApiSurfaceReviewGate.ok,
        flutterApiSurfaceReviewReadyFailedReviewIdCount: flutterApiSurfaceReadyGate.flutterApiSurfaceReviewGate.failedReviewIds.length,
        flutterApiSurfaceReviewPartialClosedReviewCount: flutterApiSurfacePartialReport.summary.flutterApiSurfaceReviewClosedCount,
        flutterApiSurfaceReviewPartialOpenReviewCount: flutterApiSurfacePartialReport.summary.flutterApiSurfaceReviewOpenCount,
        flutterApiSurfaceReviewPartialMissingReviewCount: flutterApiSurfacePartialReport.summary.flutterApiSurfaceReviewMissingCount,
        flutterApiSurfaceReviewPartialBlockedReviewCount: flutterApiSurfacePartialReport.summary.flutterApiSurfaceReviewBlockedCount,
        flutterApiSurfaceReviewPartialStaleReviewCount: flutterApiSurfacePartialReport.summary.flutterApiSurfaceReviewStaleCount,
        flutterApiSurfaceReviewPartialGateExit: flutterApiSurfacePartialGate.status,
        flutterApiSurfaceReviewPartialGateFailedReviewCount: flutterApiSurfacePartialGatePayload.flutterApiSurfaceReviewGate.failedReviewCount,
        flutterApiSurfaceReviewPartialGateBlockedReviewIdCount: flutterApiSurfacePartialGatePayload.flutterApiSurfaceReviewGate.blockedReviewIds.length,
        flutterApiSurfaceReviewPartialGateStaleReviewIdCount: flutterApiSurfacePartialGatePayload.flutterApiSurfaceReviewGate.staleReviewIds.length,
        flutterApiSurfaceReviewReadinessJsonlWritten: fs.existsSync(flutterApiSurfaceReviewReadinessJsonlPath),
        flutterApiSurfaceReviewReadinessCsvWritten: fs.existsSync(flutterApiSurfaceReviewReadinessCsvPath),
        flutterApiSurfaceReviewReadinessJsonlRowCount: flutterApiSurfaceReviewRows.length,
        flutterApiSurfaceReviewReadinessJsonlStaleRowCount: flutterApiSurfaceReviewRows.filter((row) => row.type === "stale_api_surface_review_mapping").length,
        reactNativeBridgeMethodCount: reactNativeMaterials.summary.reactNativeBridgeMethodCount,
        reactNativeBridgeEventCount: reactNativeMaterials.summary.reactNativeBridgeEventCount,
        reactNativeBridgeComponentCount: reactNativeMaterials.summary.reactNativeBridgeComponentCount,
        reactNativeNativeMethodCount: reactNativeMaterials.summary.reactNativeNativeMethodCount,
        reactNativeBridgeMappingCount: reactNativeMaterials.summary.reactNativeBridgeMappingCount,
        reactNativeBridgeMappingGapCount: reactNativeMaterials.summary.reactNativeBridgeMappingGapCount,
        reactNativeMigrationTaskCount: reactNativeMaterials.summary.reactNativeMigrationTaskCount,
        reactNativeMigrationGapTaskCount: reactNativeMaterials.summary.reactNativeMigrationGapTaskCount,
        reactNativeMigrationReadyTaskCount: reactNativeMaterials.summary.reactNativeMigrationReadyTaskCount,
        reactNativeTaskJsonlWritten: fs.existsSync(reactNativeTasksJsonlPath),
        reactNativeTaskCsvWritten: fs.existsSync(reactNativeTasksCsvPath),
        reactNativeTaskExportRowCount: reactNativeTaskRows.length,
        reactNativeTaskOwnersTemplateWritten: fs.existsSync(reactNativeTaskOwnersTemplatePath),
        reactNativeTaskOwnersTemplateTaskCount: reactNativeTaskOwnersTemplate.taskCount,
        reactNativeTaskOwnersTemplateAssignedTaskCount: reactNativeTaskOwnersTemplateReport.summary.reactNativeAssignedTaskCount,
        reactNativeTaskOwnersTemplatePlaceholderTaskCount: reactNativeTaskOwnersTemplateReport.summary.reactNativePlaceholderTaskOwnerCount,
        reactNativeTaskOwnersTemplateGateExit: reactNativeTaskOwnersTemplateGate.status,
        reactNativeTaskOwnerGateFailedTaskCount: reactNativeTaskOwnersTemplateGatePayload.reactNativeTaskOwnerGate.failedTaskCount,
        reactNativeTaskOwnerTemplateUnassignedTaskIdCount: reactNativeTaskOwnersTemplateGatePayload.reactNativeTaskOwnerGate.unassignedTaskIds.length,
        reactNativeTaskOwnerTemplatePlaceholderTaskIdCount: reactNativeTaskOwnersTemplateGatePayload.reactNativeTaskOwnerGate.placeholderTaskIds.length,
        reactNativeTaskOwnersReadyAssignedTaskCount: reactNativeTaskOwnersReadyReport.summary.reactNativeAssignedTaskCount,
        reactNativeTaskOwnersReadyGateOk: reactNativeTaskOwnersReadyReport.reactNativeTaskOwnerGate.ok,
        reactNativeTaskOwnerReadyFailedTaskIdCount: reactNativeTaskOwnersReadyReport.reactNativeTaskOwnerGate.failedTaskIds.length,
        reactNativeTaskOwnersWrongSchemaCode: reactNativeTaskOwnersWrongSchemaError.error.code,
        reactNativeTaskOwnersWrongProjectPathCode: reactNativeTaskOwnersWrongProjectPathError.error.code,
        reactNativeTaskOwnersPartialAssignedTaskCount: reactNativeTaskOwnersPartialReport.summary.reactNativeAssignedTaskCount,
        reactNativeTaskOwnersPartialUnassignedTaskCount: reactNativeTaskOwnersPartialReport.summary.reactNativeUnassignedTaskCount,
        reactNativeTaskOwnersPartialStaleTaskCount: reactNativeTaskOwnersPartialReport.summary.reactNativeStaleTaskOwnerMappingCount,
        reactNativeTaskOwnerReadinessJsonlWritten: fs.existsSync(reactNativeTaskOwnerReadinessJsonlPath),
        reactNativeTaskOwnerReadinessCsvWritten: fs.existsSync(reactNativeTaskOwnerReadinessCsvPath),
        reactNativeTaskOwnerReadinessJsonlRowCount: reactNativeTaskOwnerReadinessRows.length,
        reactNativeTaskOwnerReadinessJsonlStaleRowCount: reactNativeTaskOwnerReadinessRows.filter((row) => row.type === "stale_task_owner_mapping").length,
        reactNativeTaskOwnersMissingTeamGateExit: reactNativeTaskOwnersMissingTeamGate.status,
        reactNativeTaskOwnersMissingTeamAssignedTaskCount: reactNativeTaskOwnersMissingTeamPayload.summary.reactNativeAssignedTaskCount,
        reactNativeTaskOwnersMissingTeamFailedTaskCount: reactNativeTaskOwnersMissingTeamPayload.reactNativeTaskOwnerGate.failedTaskCount,
        reactNativeTaskOwnerMissingTeamUnassignedTaskIdCount: reactNativeTaskOwnersMissingTeamPayload.reactNativeTaskOwnerGate.unassignedTaskIds.length,
        reactNativeTaskEvidenceTemplateWritten: fs.existsSync(reactNativeTaskEvidenceTemplatePath),
        reactNativeTaskEvidenceTemplateTaskCount: reactNativeTaskEvidenceTemplate.taskCount,
        reactNativeTaskEvidenceTemplateClosedTaskCount: reactNativeTaskEvidenceTemplateReport.summary.reactNativeEvidenceClosedTaskCount,
        reactNativeTaskEvidenceTemplatePlaceholderTaskCount: reactNativeTaskEvidenceTemplateReport.summary.reactNativeEvidencePlaceholderTaskCount,
        reactNativeTaskEvidenceTemplateGateExit: reactNativeTaskEvidenceTemplateGate.status,
        reactNativeTaskEvidenceGateFailedTaskCount: reactNativeTaskEvidenceTemplateGatePayload.reactNativeTaskEvidenceGate.failedTaskCount,
        reactNativeTaskEvidenceTemplateOpenTaskIdCount: reactNativeTaskEvidenceTemplateGatePayload.reactNativeTaskEvidenceGate.openTaskIds.length,
        reactNativeTaskEvidenceTemplatePlaceholderTaskIdCount: reactNativeTaskEvidenceTemplateGatePayload.reactNativeTaskEvidenceGate.placeholderTaskIds.length,
        reactNativeTaskEvidenceReadyClosedTaskCount: reactNativeTaskEvidenceReadyReport.summary.reactNativeEvidenceClosedTaskCount,
        reactNativeTaskEvidenceReadyGateOk: reactNativeTaskEvidenceReadyReport.reactNativeTaskEvidenceGate.ok,
        reactNativeTaskEvidenceReadyFailedTaskIdCount: reactNativeTaskEvidenceReadyReport.reactNativeTaskEvidenceGate.failedTaskIds.length,
        reactNativeTaskEvidenceWrongSchemaCode: reactNativeTaskEvidenceWrongSchemaError.error.code,
        reactNativeTaskEvidenceWrongProjectPathCode: reactNativeTaskEvidenceWrongProjectPathError.error.code,
        reactNativeTaskEvidenceOutsideRefCode: reactNativeTaskEvidenceOutsideRefError.error.code,
        reactNativeTaskEvidenceAbsoluteRefCode: reactNativeTaskEvidenceAbsoluteRefError.error.code,
        reactNativeTaskEvidenceUrlRefCode: reactNativeTaskEvidenceUrlRefError.error.code,
        reactNativeTaskEvidenceBlankGateExit: reactNativeTaskEvidenceBlankGate.status,
        reactNativeTaskEvidenceBlankClosedTaskCount: reactNativeTaskEvidenceBlankPayload.summary.reactNativeEvidenceClosedTaskCount,
        reactNativeTaskEvidenceBlankFailedTaskCount: reactNativeTaskEvidenceBlankPayload.reactNativeTaskEvidenceGate.failedTaskCount,
        reactNativeTaskEvidenceBlankOpenTaskIdCount: reactNativeTaskEvidenceBlankPayload.reactNativeTaskEvidenceGate.openTaskIds.length,
        reactNativeTaskEvidencePartialClosedTaskCount: reactNativeTaskEvidencePartialReport.summary.reactNativeEvidenceClosedTaskCount,
        reactNativeTaskEvidencePartialOpenTaskCount: reactNativeTaskEvidencePartialReport.summary.reactNativeEvidenceOpenTaskCount,
        reactNativeTaskEvidencePartialMissingTaskCount: reactNativeTaskEvidencePartialReport.summary.reactNativeMissingTaskEvidenceCount,
        reactNativeTaskEvidencePartialBlockedTaskCount: reactNativeTaskEvidencePartialReport.summary.reactNativeEvidenceBlockedTaskCount,
        reactNativeTaskEvidencePartialStaleTaskCount: reactNativeTaskEvidencePartialReport.summary.reactNativeStaleTaskEvidenceMappingCount,
        reactNativeTaskEvidencePartialOpenTaskIdCount: reactNativeTaskEvidencePartialGatePayload.reactNativeTaskEvidenceGate.openTaskIds.length,
        reactNativeTaskEvidencePartialMissingTaskEvidenceIdCount: reactNativeTaskEvidencePartialGatePayload.reactNativeTaskEvidenceGate.missingTaskEvidenceIds.length,
        reactNativeTaskEvidencePartialBlockedTaskIdCount: reactNativeTaskEvidencePartialGatePayload.reactNativeTaskEvidenceGate.blockedTaskIds.length,
        reactNativeTaskEvidencePartialStaleTaskIdCount: reactNativeTaskEvidencePartialGatePayload.reactNativeTaskEvidenceGate.staleTaskIds.length,
        reactNativeTaskEvidenceReadinessItemCount: reactNativeTaskEvidencePartialReport.reactNativeTaskEvidenceReadinessItems.length,
        reactNativeTaskEvidenceJsonlWritten: fs.existsSync(reactNativeTaskEvidenceRowsPath),
        reactNativeTaskEvidenceJsonlClosedRowCount: reactNativeTaskEvidenceRows.filter((row) => row.taskClosureReady === true).length,
        reactNativeTaskEvidenceReadinessJsonlWritten: fs.existsSync(reactNativeTaskEvidenceReadinessJsonlPath),
        reactNativeTaskEvidenceReadinessCsvWritten: fs.existsSync(reactNativeTaskEvidenceReadinessCsvPath),
        reactNativeTaskEvidenceReadinessJsonlRowCount: reactNativeTaskEvidenceReadinessRows.length,
        reactNativeTaskEvidenceReadinessJsonlStaleRowCount: reactNativeTaskEvidenceReadinessRows.filter((row) => row.type === "stale_task_evidence_mapping").length,
        reactNativeTaskReadinessMissingGateExit: reactNativeTaskReadinessMissingGate.status,
        reactNativeTaskReadinessMissingGateFailedTaskCount: reactNativeTaskReadinessMissingGatePayload.reactNativeTaskReadinessGate.failedTaskCount,
        reactNativeTaskReadinessReadyGateOk: reactNativeTaskReadinessReadyGate.reactNativeTaskReadinessGate.ok,
        reactNativeTaskReadinessReadyGateReadyTaskIdCount: reactNativeTaskReadinessReadyGate.reactNativeTaskReadinessGate.readyTaskIds.length,
        reactNativeTaskReadinessMissingTeamGateExit: reactNativeTaskReadinessMissingTeamGate.status,
        reactNativeTaskReadinessMissingTeamFailedTaskCount: reactNativeTaskReadinessMissingTeamPayload.reactNativeTaskReadinessGate.failedTaskCount,
        reactNativeTaskReadinessPartialGateExit: reactNativeTaskReadinessPartialGate.status,
        reactNativeTaskReadinessPartialGateFailedTaskCount: reactNativeTaskReadinessPartialGatePayload.reactNativeTaskReadinessGate.failedTaskCount,
        reactNativeTaskReadinessPartialGateBlockedTaskIdCount: reactNativeTaskReadinessPartialGatePayload.reactNativeTaskReadinessGate.blockedTaskIds.length,
        reactNativeTaskReadinessPartialGateOwnerAndEvidenceGapTaskIdCount: reactNativeTaskReadinessPartialGatePayload.reactNativeTaskReadinessGate.ownerAndEvidenceGapTaskIds.length,
        reactNativeTaskReadinessJsonlWritten: fs.existsSync(reactNativeTaskReadinessJsonlPath),
        reactNativeTaskReadinessCsvWritten: fs.existsSync(reactNativeTaskReadinessCsvPath),
        reactNativeTaskReadinessJsonlRowCount: reactNativeTaskReadinessRows.length,
        reactNativeTaskReadinessReadyRowCount: reactNativeTaskReadinessRows.filter((row) => row.readyForMigrationReview === true).length,
        reactNativeTaskReadinessBlockedRowCount: reactNativeTaskReadinessRows.filter((row) => row.readinessState === "blocked").length,
        bundleWritten: fs.existsSync(path.join(materialsBundleDir, "materials-bundle-manifest.json")),
        bundleFileCount: materialsBundleManifest.files.length,
        bundleFlutterMigrationTaskCount: materialsBundleManifest.summary.flutterMigrationTaskCount,
        bundleFlutterMigrationGapTaskCount: materialsBundleManifest.summary.flutterMigrationGapTaskCount,
        bundleFlutterMigrationReadyTaskCount: materialsBundleManifest.summary.flutterMigrationReadyTaskCount,
        bundleFlutterChannelContractCount: materialsBundleManifest.summary.flutterChannelContractCount,
        bundleFlutterChannelContractReadyCount: materialsBundleManifest.summary.flutterChannelContractReadyCount,
        bundleFlutterChannelContractGapCount: materialsBundleManifest.summary.flutterChannelContractGapCount,
        bundleFlutterApiSurfaceReviewReadinessItemCount: materialsBundleManifest.summary.flutterApiSurfaceReviewReadinessItemCount,
        bundleFlutterApiSurfaceReviewGateOk: materialsBundleManifest.gates.flutterApiSurfaceReview.ok,
        bundleFlutterApiSurfaceReviewGateEnabled: materialsBundleManifest.gates.flutterApiSurfaceReview.enabled,
        bundleFlutterTaskOwnerReadinessItemCount: materialsBundleManifest.summary.flutterTaskOwnerReadinessItemCount,
        bundleFlutterTaskOwnerGateOk: materialsBundleManifest.gates.flutterTaskOwner.ok,
        bundleFlutterTaskOwnerGateEnabled: materialsBundleManifest.gates.flutterTaskOwner.enabled,
        bundleFlutterTaskEvidenceReadinessItemCount: materialsBundleManifest.summary.flutterTaskEvidenceReadinessItemCount,
        bundleFlutterTaskEvidenceGateOk: materialsBundleManifest.gates.flutterTaskEvidence.ok,
        bundleFlutterTaskEvidenceGateEnabled: materialsBundleManifest.gates.flutterTaskEvidence.enabled,
        bundleFlutterTaskReadinessReadyCount: materialsBundleManifest.summary.flutterTaskReadinessReadyCount,
        bundleFlutterTaskReadinessBlockedCount: materialsBundleManifest.summary.flutterTaskReadinessBlockedCount,
        bundleFlutterTaskReadinessGateOk: materialsBundleManifest.gates.flutterTaskReadiness.ok,
        bundleFlutterTaskReadinessGateEnabled: materialsBundleManifest.gates.flutterTaskReadiness.enabled,
        bundleReactNativeTaskCount: materialsBundleManifest.summary.reactNativeMigrationTaskCount,
        bundleReactNativeTaskOwnerReadinessItemCount: materialsBundleManifest.summary.reactNativeTaskOwnerReadinessItemCount,
        bundleReactNativeTaskOwnerGateOk: materialsBundleManifest.gates.reactNativeTaskOwner.ok,
        bundleReactNativeTaskOwnerGateEnabled: materialsBundleManifest.gates.reactNativeTaskOwner.enabled,
        bundleReactNativeTaskEvidenceReadinessItemCount: materialsBundleManifest.summary.reactNativeTaskEvidenceReadinessItemCount,
        bundleReactNativeTaskEvidenceGateOk: materialsBundleManifest.gates.reactNativeTaskEvidence.ok,
        bundleReactNativeTaskEvidenceGateEnabled: materialsBundleManifest.gates.reactNativeTaskEvidence.enabled,
        bundleReactNativeTaskReadinessReadyCount: materialsBundleManifest.summary.reactNativeTaskReadinessReadyCount,
        bundleReactNativeTaskReadinessBlockedCount: materialsBundleManifest.summary.reactNativeTaskReadinessBlockedCount,
        bundleReactNativeTaskReadinessGateOk: materialsBundleManifest.gates.reactNativeTaskReadiness.ok,
        bundleReactNativeTaskReadinessGateEnabled: materialsBundleManifest.gates.reactNativeTaskReadiness.enabled,
        bundleRepeatCode: materialsBundleRepeatError.error.code,
        bundleForceRewriteOk: true,
        bundleDirtyDirCode: materialsBundleDirtyDirError.error.code,
        androidValidationTaskCount: materials.summary.androidValidationTaskCount,
        androidValidationP0TaskCount: materials.summary.androidValidationP0TaskCount,
        androidMapSignalCount: materials.summary.androidMapSignalCount,
        mapValidationIssueCount: materials.summary.mapValidationIssueCount,
        googlePlayServicesLocationMatrix: materials.sdkInventory.some((item) => item.dependency === "com.google.android.gms:play-services-location:21.3.0" && item.matrixId === "google-play-services-location"),
        firebaseAnalyticsMatrix: materials.sdkInventory.some((item) => item.dependency === "com.google.firebase:firebase-analytics:22.1.2" && item.matrixId === "firebase-analytics"),
        firebaseCrashlyticsMatrix: materials.sdkInventory.some((item) => item.dependency === "com.google.firebase:firebase-crashlytics:19.2.1" && item.matrixId === "firebase-crashlytics"),
        googleMobileAdsMatrix: materials.sdkInventory.some((item) => item.dependency === "com.google.android.gms:play-services-ads:23.5.0" && item.matrixId === "google-mobile-ads"),
        sdkRuntimeSignalCount: materials.summary.sdkRuntimeSignalCount,
        sdkOperationalChecklistCount: materials.summary.sdkOperationalChecklistCount,
        sdkRuntimeValidationIssueCount: materials.summary.sdkRuntimeValidationIssueCount,
        sdkRuntimeValidationReadyCount: materials.summary.sdkRuntimeValidationReadyCount,
        firebaseAnalyticsTopLevelRuntimeSignals: materials.sdkRuntimeSignals.some((item) => item.signal === "analytics_event" && item.api === "logEvent"),
        firebaseAnalyticsConsentRuntimeSignal: materials.sdkRuntimeSignals.some((item) => item.signal === "analytics_consent_control" && item.api === "FirebaseAnalytics.setConsent"),
        firebaseCrashlyticsTopLevelRuntimeSignals: materials.sdkRuntimeSignals.some((item) => item.signal === "crash_exception_recording" && item.api === "recordException"),
        firebaseCrashlyticsUnsentReportRuntimeSignal: materials.sdkRuntimeSignals.some((item) => item.signal === "crash_unsent_report_control" && item.api === "Crashlytics unsent reports"),
        googleMobileAdsTopLevelRuntimeSignals: materials.sdkRuntimeSignals.some((item) => item.signal === "ads_load" && item.api === "loadAd"),
        googleMobileAdsAppliedRequestConfiguration: materials.sdkRuntimeSignals.some((item) => item.signal === "ads_request_configuration" && item.api === "MobileAds.setRequestConfiguration"),
        googleMobileAdsPrivacyRuntimeSignal: materials.sdkRuntimeSignals.some((item) => item.signal === "ads_privacy_control" && item.api === "RequestConfiguration privacy controls"),
        firebaseAnalyticsOperationalChecklist: materials.sdkOperationalChecklist.some((item) => item.dependency === "com.google.firebase:firebase-analytics:22.1.2" && item.kind === "analytics"),
        firebaseAnalyticsRuntimeSignals: materials.sdkOperationalChecklist.some((item) => item.dependency === "com.google.firebase:firebase-analytics:22.1.2" && item.runtimeSignals.some((signal) => signal.signal === "analytics_event")),
        firebaseAnalyticsRuntimeValidationReady: materials.sdkOperationalChecklist.some((item) => item.kind === "analytics" && item.runtimeValidationReview && item.runtimeValidationReview.ready === true),
        firebaseCrashlyticsOperationalChecklist: materials.sdkOperationalChecklist.some((item) => item.dependency === "com.google.firebase:firebase-crashlytics:19.2.1" && item.kind === "crash_reporting"),
        firebaseCrashlyticsRuntimeSignals: materials.sdkOperationalChecklist.some((item) => item.dependency === "com.google.firebase:firebase-crashlytics:19.2.1" && item.runtimeSignals.some((signal) => signal.signal === "crash_exception_recording")),
        firebaseCrashlyticsRuntimeValidationReady: materials.sdkOperationalChecklist.some((item) => item.kind === "crash_reporting" && item.runtimeValidationReview && item.runtimeValidationReview.ready === true),
        googleMobileAdsOperationalChecklist: materials.sdkOperationalChecklist.some((item) => item.dependency === "com.google.android.gms:play-services-ads:23.5.0" && item.kind === "ads"),
        googleMobileAdsRuntimeSignals: materials.sdkOperationalChecklist.some((item) => item.dependency === "com.google.android.gms:play-services-ads:23.5.0" && item.runtimeSignals.some((signal) => signal.signal === "ads_load")),
        googleMobileAdsRuntimeValidationReady: materials.sdkOperationalChecklist.some((item) => item.kind === "ads" && item.runtimeValidationReview && item.runtimeValidationReview.ready === true),
        sdkRuntimeGapIssueCount: sdkRuntimeGapMaterials.summary.sdkRuntimeValidationIssueCount,
        sdkRuntimeGapReadyCount: sdkRuntimeGapMaterials.summary.sdkRuntimeValidationReadyCount,
        sdkRuntimeGapTaskCount: sdkRuntimeGapTasks.length,
        sdkRuntimeGapAndroidValidationTaskCount: sdkRuntimeGapMaterials.summary.androidValidationTaskCount,
        sdkRuntimeGapAnalyticsMissingCollectionToggle: sdkRuntimeGapAnalytics.runtimeValidationReview.missingSignals.includes("analytics_collection_toggle"),
        sdkRuntimeGapCrashMissingCollectionToggle: sdkRuntimeGapCrash.runtimeValidationReview.missingSignals.includes("crash_collection_toggle"),
        sdkRuntimeGapAdsMissingRequestConfiguration: sdkRuntimeGapAds.runtimeValidationReview.missingSignals.includes("ads_request_configuration"),
        androidValidationTaskJsonlWritten: fs.existsSync(androidValidationTasksJsonlPath),
        androidValidationTaskCsvWritten: fs.existsSync(androidValidationTasksCsvPath),
        androidValidationTaskExportRowCount: androidValidationTaskRows.length,
        androidTaskOwnersTemplateWritten: fs.existsSync(androidTaskOwnersTemplatePath),
        androidTaskOwnersTemplateTaskCount: androidTaskOwnersTemplate.taskCount,
        androidTaskOwnersTemplateAssignedTaskCount: androidTaskOwnersTemplateReport.summary.androidValidationAssignedTaskCount,
        androidTaskOwnersTemplatePlaceholderTaskCount: androidTaskOwnersTemplateReport.summary.androidValidationPlaceholderTaskCount,
        androidTaskOwnersTemplateGateExit: androidTaskOwnersTemplateGate.status,
        androidTaskOwnerGateFailedTaskCount: androidTaskOwnersTemplateGatePayload.androidValidationTaskOwnerGate.failedTaskCount,
        androidTaskOwnerTemplateUnassignedTaskIdCount: androidTaskOwnersTemplateGatePayload.androidValidationTaskOwnerGate.unassignedTaskIds.length,
        androidTaskOwnerTemplatePlaceholderTaskIdCount: androidTaskOwnersTemplateGatePayload.androidValidationTaskOwnerGate.placeholderTaskIds.length,
        androidTaskOwnersReadyAssignedTaskCount: androidTaskOwnersReadyReport.summary.androidValidationAssignedTaskCount,
        androidTaskOwnersReadyGateOk: androidTaskOwnersReadyReport.androidValidationTaskOwnerGate.ok,
        androidTaskOwnerReadyFailedTaskIdCount: androidTaskOwnersReadyReport.androidValidationTaskOwnerGate.failedTaskIds.length,
        androidTaskOwnersWrongSchemaCode: androidTaskOwnersWrongSchemaError.error.code,
        androidTaskOwnersWrongProjectPathCode: androidTaskOwnersWrongProjectPathError.error.code,
        androidTaskOwnersTrimmedProjectPathAssignedTaskCount: androidTaskOwnersTrimmedProjectPathReport.summary.androidValidationAssignedTaskCount,
        androidTaskOwnersTrimmedTaskIdAssignedTaskCount: androidTaskOwnersTrimmedTaskIdReport.summary.androidValidationAssignedTaskCount,
        androidTaskOwnersTrimmedTaskIdStaleTaskCount: androidTaskOwnersTrimmedTaskIdReport.summary.androidValidationStaleTaskOwnerMappingCount,
        androidTaskOwnersDuplicateTaskIdCode: androidTaskOwnersDuplicateTaskIdError.error.code,
        androidTaskOwnersMissingTeamGateExit: androidTaskOwnersMissingTeamGate.status,
        androidTaskOwnersMissingTeamAssignedTaskCount: androidTaskOwnersMissingTeamPayload.summary.androidValidationAssignedTaskCount,
        androidTaskOwnersMissingTeamFailedTaskCount: androidTaskOwnersMissingTeamPayload.androidValidationTaskOwnerGate.failedTaskCount,
        androidTaskOwnerMissingTeamUnassignedTaskIdCount: androidTaskOwnersMissingTeamPayload.androidValidationTaskOwnerGate.unassignedTaskIds.length,
        androidTaskOwnersBlankGateExit: androidTaskOwnersBlankGate.status,
        androidTaskOwnersBlankAssignedTaskCount: androidTaskOwnersBlankPayload.summary.androidValidationAssignedTaskCount,
        androidTaskOwnersBlankFailedTaskCount: androidTaskOwnersBlankPayload.androidValidationTaskOwnerGate.failedTaskCount,
        androidTaskOwnerBlankUnassignedTaskIdCount: androidTaskOwnersBlankPayload.androidValidationTaskOwnerGate.unassignedTaskIds.length,
        androidTaskOwnersPartialAssignedTaskCount: androidTaskOwnersPartialReport.summary.androidValidationAssignedTaskCount,
        androidTaskOwnersPartialUnassignedTaskCount: androidTaskOwnersPartialReport.summary.androidValidationUnassignedTaskCount,
        androidTaskOwnersPartialStaleTaskCount: androidTaskOwnersPartialReport.summary.androidValidationStaleTaskOwnerMappingCount,
        androidTaskOwnerPartialUnassignedTaskIdCount: androidTaskOwnersPartialGatePayload.androidValidationTaskOwnerGate.unassignedTaskIds.length,
        androidTaskOwnerPartialStaleTaskIdCount: androidTaskOwnersPartialGatePayload.androidValidationTaskOwnerGate.staleTaskIds.length,
        androidTaskOwnerReadinessItemCount: androidTaskOwnersPartialReport.androidValidationTaskOwnerReadinessItems.length,
        androidTaskOwnerJsonlWritten: fs.existsSync(androidTaskOwnerRowsPath),
        androidTaskOwnerJsonlAssignedRowCount: androidTaskOwnerRows.filter((row) => row.taskAssignmentReady === true).length,
        androidTaskOwnerReadinessJsonlWritten: fs.existsSync(androidTaskOwnerReadinessJsonlPath),
        androidTaskOwnerReadinessCsvWritten: fs.existsSync(androidTaskOwnerReadinessCsvPath),
        androidTaskOwnerReadinessJsonlRowCount: androidTaskOwnerReadinessRows.length,
        androidTaskOwnerReadinessJsonlStaleRowCount: androidTaskOwnerReadinessRows.filter((row) => row.type === "stale_task_owner_mapping").length,
        androidTaskEvidenceTemplateWritten: fs.existsSync(androidTaskEvidenceTemplatePath),
        androidTaskEvidenceTemplateTaskCount: androidTaskEvidenceTemplate.taskCount,
        androidTaskEvidenceTemplateClosedTaskCount: androidTaskEvidenceTemplateReport.summary.androidValidationEvidenceClosedTaskCount,
        androidTaskEvidenceTemplatePlaceholderTaskCount: androidTaskEvidenceTemplateReport.summary.androidValidationEvidencePlaceholderTaskCount,
        androidTaskEvidenceTemplateGateExit: androidTaskEvidenceTemplateGate.status,
        androidTaskEvidenceGateFailedTaskCount: androidTaskEvidenceTemplateGatePayload.androidValidationTaskEvidenceGate.failedTaskCount,
        androidTaskEvidenceTemplateOpenTaskIdCount: androidTaskEvidenceTemplateGatePayload.androidValidationTaskEvidenceGate.openTaskIds.length,
        androidTaskEvidenceTemplatePlaceholderTaskIdCount: androidTaskEvidenceTemplateGatePayload.androidValidationTaskEvidenceGate.placeholderTaskIds.length,
        androidTaskEvidenceReadyClosedTaskCount: androidTaskEvidenceReadyReport.summary.androidValidationEvidenceClosedTaskCount,
        androidTaskEvidenceReadyGateOk: androidTaskEvidenceReadyReport.androidValidationTaskEvidenceGate.ok,
        androidTaskEvidenceReadyFailedTaskIdCount: androidTaskEvidenceReadyReport.androidValidationTaskEvidenceGate.failedTaskIds.length,
        androidTaskEvidenceWrongSchemaCode: androidTaskEvidenceWrongSchemaError.error.code,
        androidTaskEvidenceWrongProjectPathCode: androidTaskEvidenceWrongProjectPathError.error.code,
        androidTaskEvidenceOutsideRefCode: androidTaskEvidenceOutsideRefError.error.code,
        androidTaskEvidenceAbsoluteRefCode: androidTaskEvidenceAbsoluteRefError.error.code,
        androidTaskEvidenceTrimmedProjectPathClosedTaskCount: androidTaskEvidenceTrimmedProjectPathReport.summary.androidValidationEvidenceClosedTaskCount,
        androidTaskEvidenceTrimmedTaskIdClosedTaskCount: androidTaskEvidenceTrimmedTaskIdReport.summary.androidValidationEvidenceClosedTaskCount,
        androidTaskEvidenceTrimmedTaskIdStaleTaskCount: androidTaskEvidenceTrimmedTaskIdReport.summary.androidValidationStaleTaskEvidenceMappingCount,
        androidTaskEvidenceDuplicateTaskIdCode: androidTaskEvidenceDuplicateTaskIdError.error.code,
        androidTaskEvidenceBlankGateExit: androidTaskEvidenceBlankGate.status,
        androidTaskEvidenceBlankClosedTaskCount: androidTaskEvidenceBlankPayload.summary.androidValidationEvidenceClosedTaskCount,
        androidTaskEvidenceBlankFailedTaskCount: androidTaskEvidenceBlankPayload.androidValidationTaskEvidenceGate.failedTaskCount,
        androidTaskEvidenceBlankOpenTaskIdCount: androidTaskEvidenceBlankPayload.androidValidationTaskEvidenceGate.openTaskIds.length,
        androidTaskEvidencePartialClosedTaskCount: androidTaskEvidencePartialReport.summary.androidValidationEvidenceClosedTaskCount,
        androidTaskEvidencePartialOpenTaskCount: androidTaskEvidencePartialReport.summary.androidValidationEvidenceOpenTaskCount,
        androidTaskEvidencePartialMissingTaskCount: androidTaskEvidencePartialReport.summary.androidValidationMissingTaskEvidenceCount,
        androidTaskEvidencePartialBlockedTaskCount: androidTaskEvidencePartialReport.summary.androidValidationEvidenceBlockedTaskCount,
        androidTaskEvidencePartialStaleTaskCount: androidTaskEvidencePartialReport.summary.androidValidationStaleTaskEvidenceMappingCount,
        androidTaskEvidencePartialOpenTaskIdCount: androidTaskEvidencePartialGatePayload.androidValidationTaskEvidenceGate.openTaskIds.length,
        androidTaskEvidencePartialMissingTaskEvidenceIdCount: androidTaskEvidencePartialGatePayload.androidValidationTaskEvidenceGate.missingTaskEvidenceIds.length,
        androidTaskEvidencePartialBlockedTaskIdCount: androidTaskEvidencePartialGatePayload.androidValidationTaskEvidenceGate.blockedTaskIds.length,
        androidTaskEvidencePartialStaleTaskIdCount: androidTaskEvidencePartialGatePayload.androidValidationTaskEvidenceGate.staleTaskIds.length,
        androidTaskEvidenceReadinessItemCount: androidTaskEvidencePartialReport.androidValidationTaskEvidenceReadinessItems.length,
        androidTaskEvidenceJsonlWritten: fs.existsSync(androidTaskEvidenceRowsPath),
        androidTaskEvidenceJsonlClosedRowCount: androidTaskEvidenceRows.filter((row) => row.taskClosureReady === true).length,
        androidTaskEvidenceReadinessJsonlWritten: fs.existsSync(androidTaskEvidenceReadinessJsonlPath),
        androidTaskEvidenceReadinessCsvWritten: fs.existsSync(androidTaskEvidenceReadinessCsvPath),
        androidTaskEvidenceReadinessJsonlRowCount: androidTaskEvidenceReadinessRows.length,
        androidTaskEvidenceReadinessJsonlStaleRowCount: androidTaskEvidenceReadinessRows.filter((row) => row.type === "stale_task_evidence_mapping").length,
        androidTaskReadinessMissingGateExit: androidTaskReadinessMissingGate.status,
        androidTaskReadinessMissingGateFailedTaskCount: androidTaskReadinessMissingGatePayload.androidValidationTaskReadinessGate.failedTaskCount,
        androidTaskReadinessReadyGateOk: androidTaskReadinessReadyGate.androidValidationTaskReadinessGate.ok,
        androidTaskReadinessReadyGateReadyTaskIdCount: androidTaskReadinessReadyGate.androidValidationTaskReadinessGate.readyTaskIds.length,
        androidTaskReadinessMissingTeamGateExit: androidTaskReadinessMissingTeamGate.status,
        androidTaskReadinessMissingTeamFailedTaskCount: androidTaskReadinessMissingTeamPayload.androidValidationTaskReadinessGate.failedTaskCount,
        androidTaskReadinessBlankGateExit: androidTaskReadinessBlankGate.status,
        androidTaskReadinessBlankFailedTaskCount: androidTaskReadinessBlankPayload.androidValidationTaskReadinessGate.failedTaskCount,
        androidTaskReadinessPartialGateExit: androidTaskReadinessPartialGate.status,
        androidTaskReadinessPartialGateFailedTaskCount: androidTaskReadinessPartialGatePayload.androidValidationTaskReadinessGate.failedTaskCount,
        androidTaskReadinessPartialGateBlockedTaskIdCount: androidTaskReadinessPartialGatePayload.androidValidationTaskReadinessGate.blockedTaskIds.length,
        androidTaskReadinessPartialGateOwnerAndEvidenceGapTaskIdCount: androidTaskReadinessPartialGatePayload.androidValidationTaskReadinessGate.ownerAndEvidenceGapTaskIds.length,
        androidTaskReadinessJsonlWritten: fs.existsSync(androidTaskReadinessJsonlPath),
        androidTaskReadinessCsvWritten: fs.existsSync(androidTaskReadinessCsvPath),
        androidTaskReadinessJsonlRowCount: androidTaskReadinessRows.length,
        androidTaskReadinessReadyRowCount: androidTaskReadinessRows.filter((row) => row.readyForReleaseReview === true).length,
        androidTaskReadinessBlockedRowCount: androidTaskReadinessRows.filter((row) => row.readinessState === "blocked").length,
        androidBundleWritten: fs.existsSync(path.join(androidMaterialsBundleDir, "materials-bundle-manifest.json")),
        androidBundleFileCount: androidMaterialsBundleManifest.files.length,
        androidBundleValidationTaskCount: androidMaterialsBundleManifest.summary.androidValidationTaskCount,
        androidBundleReadinessGateEnabled: androidMaterialsBundleManifest.gates.androidValidationTaskReadiness.enabled,
        androidReadyBundleReadinessGateOk: androidMaterialsReadyBundleManifest.gates.androidValidationTaskReadiness.ok,
        androidReadyBundleOwnerGateOk: androidMaterialsReadyBundleManifest.gates.androidValidationTaskOwner.ok,
        androidReadyBundleEvidenceGateOk: androidMaterialsReadyBundleManifest.gates.androidValidationTaskEvidence.ok,
        androidComponentCount: materials.androidComponents.length,
        androidDeepLinkCount: materials.androidDeepLinks.length,
        deepLinkValidationIssueCount: materials.summary ? materials.summary.deepLinkValidationIssueCount : 0,
        androidWebViewSignalCount: materials.androidWebViewSignals.length,
        webViewValidationIssueCount: materials.summary ? materials.summary.webViewValidationIssueCount : 0,
        androidLocationSignalCount: materials.androidLocationSignals.length,
        locationValidationIssueCount: materials.summary ? materials.summary.locationValidationIssueCount : 0,
        androidShareIntentCount: materials.androidShareIntents.length,
        shareIntentValidationIssueCount: materials.summary ? materials.summary.shareIntentValidationIssueCount : 0,
        androidNotificationSignalCount: materials.androidNotificationSignals.length,
        notificationPushValidationIssueCount: materials.summary ? materials.summary.notificationPushValidationIssueCount : 0,
        androidProviderBoundaryCount: materials.androidProviderBoundaries.length,
        androidBackgroundTaskSignalCount: materials.androidBackgroundTaskSignals.length,
        backgroundTaskValidationIssueCount: materials.summary ? materials.summary.backgroundTaskValidationIssueCount : 0,
        androidStorageSignalCount: materials.androidStorageSignals.length,
        storageFileValidationIssueCount: materials.summary ? materials.summary.storageFileValidationIssueCount : 0,
        androidMediaSignalCount: materials.androidMediaSignals.length,
        mediaPickerValidationIssueCount: materials.summary ? materials.summary.mediaPickerValidationIssueCount : 0,
        androidDeviceCapabilitySignalCount: materials.androidDeviceCapabilitySignals.length,
        deviceCapabilityValidationIssueCount: materials.summary ? materials.summary.deviceCapabilityValidationIssueCount : 0,
        androidSecuritySignalCount: materials.androidSecuritySignals.length,
        securityAuthValidationIssueCount: materials.summary ? materials.summary.securityAuthValidationIssueCount : 0,
        sdkInventoryCount: Array.isArray(materials.sdkInventory) ? materials.sdkInventory.length : 0,
        iapChecklistCount: Array.isArray(materials.commercialChecklist) ? materials.commercialChecklist.filter((item) => item.id === "iap-readiness").length : 0,
        accountAuthChecklistCount: Array.isArray(materials.accountAuthChecklist) ? materials.accountAuthChecklist.length : 0,
        devecoBuildLogIssueCount: buildLogMaterials.summary.devecoBuildLogIssueCount,
        devecoBuildLogTaskCount: buildLogMaterials.summary.devecoBuildLogTaskCount,
        devecoBuildLogP0TaskCount: buildLogMaterials.summary.devecoBuildLogP0TaskCount,
        devecoBuildLogP1TaskCount: buildLogMaterials.summary.devecoBuildLogP1TaskCount,
        devecoBuildLogFirstFailureTaskCount: buildLogMaterials.summary.devecoBuildLogFirstFailureTaskCount,
        devecoBuildLogBlockedTaskCount: buildLogMaterials.summary.devecoBuildLogBlockedTaskCount,
        devecoBuildLogGroupedTaskCount: buildLogMaterials.summary.devecoBuildLogGroupedTaskCount,
        devecoBuildLogDuplicateIssueCount: buildLogMaterials.summary.devecoBuildLogDuplicateIssueCount,
        devecoBuildLogOwnerAssignedTaskCount: buildLogMaterials.summary.devecoBuildLogOwnerAssignedTaskCount,
        devecoBuildLogOwnerLaneCount: buildLogMaterials.summary.devecoBuildLogOwnerLaneCount,
        devecoBuildLogOwnerWorkloadCount: buildLogMaterials.summary.devecoBuildLogOwnerWorkloadCount,
        devecoBuildLogTaskOwnersTemplateWritten: fs.existsSync(devecoBuildLogTaskOwnersTemplatePath),
        devecoBuildLogTaskOwnersTemplateTaskCount: devecoBuildLogTaskOwnersTemplate.taskCount,
        devecoBuildLogTaskOwnersTemplateAssignedTaskCount: devecoBuildLogTaskOwnersTemplateReport.summary.devecoBuildLogRealOwnerAssignedTaskCount,
        devecoBuildLogTaskOwnersTemplatePlaceholderTaskCount: devecoBuildLogTaskOwnersTemplateReport.summary.devecoBuildLogPlaceholderTaskOwnerCount,
        devecoBuildLogTaskOwnersTemplateGateExit: devecoBuildLogTaskOwnersTemplateGate.status,
        devecoBuildLogTaskOwnerGateFailedTaskCount: devecoBuildLogTaskOwnersTemplateGatePayload.devecoBuildLogTaskOwnerGate.failedTaskCount,
        devecoBuildLogTaskOwnerTemplateUnassignedTaskIdCount: devecoBuildLogTaskOwnersTemplateGatePayload.devecoBuildLogTaskOwnerGate.unassignedTaskIds.length,
        devecoBuildLogTaskOwnerTemplatePlaceholderTaskIdCount: devecoBuildLogTaskOwnersTemplateGatePayload.devecoBuildLogTaskOwnerGate.placeholderTaskIds.length,
        devecoBuildLogTaskOwnersReadyAssignedTaskCount: devecoBuildLogTaskOwnersReadyReport.summary.devecoBuildLogRealOwnerAssignedTaskCount,
        devecoBuildLogTaskOwnersReadyGateOk: devecoBuildLogTaskOwnersReadyReport.devecoBuildLogTaskOwnerGate.ok,
        devecoBuildLogTaskOwnerReadyFailedTaskIdCount: devecoBuildLogTaskOwnersReadyReport.devecoBuildLogTaskOwnerGate.failedTaskIds.length,
        devecoBuildLogTaskOwnersPartialAssignedTaskCount: partialDevEcoBuildLogTaskOwnersReport.summary.devecoBuildLogRealOwnerAssignedTaskCount,
        devecoBuildLogTaskOwnersPartialUnassignedTaskCount: partialDevEcoBuildLogTaskOwnersReport.summary.devecoBuildLogUnassignedTaskCount,
        devecoBuildLogTaskOwnersPartialStaleTaskCount: partialDevEcoBuildLogTaskOwnersReport.summary.devecoBuildLogStaleTaskOwnerMappingCount,
        devecoBuildLogTaskOwnerPartialUnassignedTaskIdCount: partialDevEcoBuildLogTaskOwnersGatePayload.devecoBuildLogTaskOwnerGate.unassignedTaskIds.length,
        devecoBuildLogTaskOwnerPartialStaleTaskIdCount: partialDevEcoBuildLogTaskOwnersGatePayload.devecoBuildLogTaskOwnerGate.staleTaskIds.length,
        devecoBuildLogTaskOwnerReadinessJsonlWritten: fs.existsSync(devecoBuildLogTaskOwnerReadinessJsonlPath),
        devecoBuildLogTaskOwnerReadinessCsvWritten: fs.existsSync(devecoBuildLogTaskOwnerReadinessCsvPath),
        devecoBuildLogTaskOwnerReadinessJsonlRowCount: devecoBuildLogTaskOwnerReadinessRows.length,
        devecoBuildLogTaskOwnerReadinessJsonlStaleRowCount: devecoBuildLogTaskOwnerReadinessRows.filter((row) => row.type === "stale_task_owner_mapping").length,
        devecoBuildLogTaskEvidenceTemplateWritten: fs.existsSync(devecoBuildLogTaskEvidenceTemplatePath),
        devecoBuildLogTaskEvidenceTemplateTaskCount: devecoBuildLogTaskEvidenceTemplate.taskCount,
        devecoBuildLogTaskEvidenceTemplateClosedTaskCount: devecoBuildLogTaskEvidenceTemplateReport.summary.devecoBuildLogEvidenceClosedTaskCount,
        devecoBuildLogTaskEvidenceTemplatePlaceholderTaskCount: devecoBuildLogTaskEvidenceTemplateReport.summary.devecoBuildLogEvidencePlaceholderTaskCount,
        devecoBuildLogTaskEvidenceTemplateGateExit: devecoBuildLogTaskEvidenceTemplateGate.status,
        devecoBuildLogTaskEvidenceGateFailedTaskCount: devecoBuildLogTaskEvidenceTemplateGatePayload.devecoBuildLogTaskEvidenceGate.failedTaskCount,
        devecoBuildLogTaskEvidenceTemplateOpenTaskIdCount: devecoBuildLogTaskEvidenceTemplateGatePayload.devecoBuildLogTaskEvidenceGate.openTaskIds.length,
        devecoBuildLogTaskEvidenceTemplatePlaceholderTaskIdCount: devecoBuildLogTaskEvidenceTemplateGatePayload.devecoBuildLogTaskEvidenceGate.placeholderTaskIds.length,
        devecoBuildLogTaskEvidenceReadyClosedTaskCount: devecoBuildLogTaskEvidenceReadyReport.summary.devecoBuildLogEvidenceClosedTaskCount,
        devecoBuildLogTaskEvidenceReadyGateOk: devecoBuildLogTaskEvidenceReadyReport.devecoBuildLogTaskEvidenceGate.ok,
        devecoBuildLogTaskEvidenceReadyFailedTaskIdCount: devecoBuildLogTaskEvidenceReadyReport.devecoBuildLogTaskEvidenceGate.failedTaskIds.length,
        devecoBuildLogTaskEvidencePartialClosedTaskCount: partialDevEcoBuildLogTaskEvidenceReport.summary.devecoBuildLogEvidenceClosedTaskCount,
        devecoBuildLogTaskEvidencePartialOpenTaskCount: partialDevEcoBuildLogTaskEvidenceReport.summary.devecoBuildLogEvidenceOpenTaskCount,
        devecoBuildLogTaskEvidencePartialMissingTaskCount: partialDevEcoBuildLogTaskEvidenceReport.summary.devecoBuildLogMissingTaskEvidenceCount,
        devecoBuildLogTaskEvidencePartialBlockedTaskCount: partialDevEcoBuildLogTaskEvidenceReport.summary.devecoBuildLogEvidenceBlockedTaskCount,
        devecoBuildLogTaskEvidencePartialStaleTaskCount: partialDevEcoBuildLogTaskEvidenceReport.summary.devecoBuildLogStaleTaskEvidenceMappingCount,
        devecoBuildLogTaskEvidencePartialOpenTaskIdCount: partialDevEcoBuildLogTaskEvidenceGatePayload.devecoBuildLogTaskEvidenceGate.openTaskIds.length,
        devecoBuildLogTaskEvidencePartialMissingTaskEvidenceIdCount: partialDevEcoBuildLogTaskEvidenceGatePayload.devecoBuildLogTaskEvidenceGate.missingTaskEvidenceIds.length,
        devecoBuildLogTaskEvidencePartialBlockedTaskIdCount: partialDevEcoBuildLogTaskEvidenceGatePayload.devecoBuildLogTaskEvidenceGate.blockedTaskIds.length,
        devecoBuildLogTaskEvidencePartialStaleTaskIdCount: partialDevEcoBuildLogTaskEvidenceGatePayload.devecoBuildLogTaskEvidenceGate.staleTaskIds.length,
        devecoBuildLogTaskEvidenceReadinessJsonlWritten: fs.existsSync(devecoBuildLogTaskEvidenceReadinessJsonlPath),
        devecoBuildLogTaskEvidenceReadinessCsvWritten: fs.existsSync(devecoBuildLogTaskEvidenceReadinessCsvPath),
        devecoBuildLogTaskEvidenceReadinessJsonlRowCount: devecoBuildLogTaskEvidenceReadinessRows.length,
        devecoBuildLogTaskEvidenceReadinessJsonlStaleRowCount: devecoBuildLogTaskEvidenceReadinessRows.filter((row) => row.type === "stale_task_evidence_mapping").length,
        devecoBuildLogTaskReadinessMissingGateExit: devecoBuildLogTaskReadinessMissingGate.status,
        devecoBuildLogTaskReadinessMissingGateFailedTaskCount: devecoBuildLogTaskReadinessMissingGatePayload.devecoBuildLogTaskReadinessGate.failedTaskCount,
        devecoBuildLogTaskReadinessReadyGateOk: devecoBuildLogTaskReadinessReadyGate.devecoBuildLogTaskReadinessGate.ok,
        devecoBuildLogTaskReadinessReadyGateReadyTaskIdCount: devecoBuildLogTaskReadinessReadyGate.devecoBuildLogTaskReadinessGate.readyTaskIds.length,
        devecoBuildLogTaskReadinessBlockedUpstreamGateExit: devecoBuildLogTaskReadinessBlockedUpstreamGate.status,
        devecoBuildLogTaskReadinessBlockedUpstreamBlockedTaskIdCount: blockedUpstreamReadinessGate.blockedTaskIds.length,
        devecoBuildLogTaskReadinessBlockedUpstreamGapTaskCount: blockedUpstreamReadinessGate.triageDependencyGapTaskCount,
        devecoBuildLogTaskReadinessBlockedUpstreamGapTaskIdCount: blockedUpstreamReadinessGate.triageDependencyGapTaskIds.length,
        devecoBuildLogTaskReadinessBlockedUpstreamBlockerTaskId: blockedUpstreamReadinessGate.triageDependencyBlockerTaskIds[0],
        devecoBuildLogReadyBundleReadinessGateOk: devecoBuildLogReadyBundleManifest.gates.devecoBuildLogTaskReadiness.ok,
        devecoBuildLogTaskReadinessPartialGateExit: devecoBuildLogTaskReadinessPartialGate.status,
        devecoBuildLogTaskReadinessPartialGateFailedTaskCount: devecoBuildLogTaskReadinessPartialGatePayload.devecoBuildLogTaskReadinessGate.failedTaskCount,
        devecoBuildLogTaskReadinessJsonlWritten: fs.existsSync(devecoBuildLogTaskReadinessJsonlPath),
        devecoBuildLogTaskReadinessCsvWritten: fs.existsSync(devecoBuildLogTaskReadinessCsvPath),
        devecoBuildLogTaskReadinessJsonlRowCount: devecoBuildLogTaskReadinessRows.length,
        devecoBuildLogTaskReadinessReadyRowCount: devecoBuildLogTaskReadinessRows.filter((row) => row.readyForRepairReview === true).length,
        devecoBuildLogTaskReadinessBlockedRowCount: devecoBuildLogTaskReadinessRows.filter((row) => row.readinessState === "blocked").length,
        duplicateBuildLogTaskCount: duplicateBuildLogMaterials.summary.devecoBuildLogTaskCount,
        duplicateBuildLogGroupedTaskCount: duplicateBuildLogMaterials.summary.devecoBuildLogGroupedTaskCount,
        duplicateBuildLogDuplicateIssueCount: duplicateBuildLogMaterials.summary.devecoBuildLogDuplicateIssueCount,
        duplicateBuildLogOwnerAssignedTaskCount: duplicateBuildLogMaterials.summary.devecoBuildLogOwnerAssignedTaskCount,
        duplicateBuildLogOwnerLaneCount: duplicateBuildLogMaterials.summary.devecoBuildLogOwnerLaneCount,
        duplicateBuildLogOwnerWorkloadCount: duplicateBuildLogMaterials.summary.devecoBuildLogOwnerWorkloadCount,
        duplicateBuildLogTaskExportRowCount: duplicateBuildLogTaskRows.length,
        devecoBuildLogTaskJsonlWritten: fs.existsSync(devecoBuildLogTasksJsonlPath),
        devecoBuildLogTaskCsvWritten: fs.existsSync(devecoBuildLogTasksCsvPath),
        devecoBuildLogOwnerWorkloadJsonlWritten: fs.existsSync(devecoBuildLogOwnerWorkloadJsonlPath),
        devecoBuildLogOwnerWorkloadCsvWritten: fs.existsSync(devecoBuildLogOwnerWorkloadCsvPath),
        devecoBuildLogTaskExportRowCount: devecoBuildLogTaskRows.length,
        devecoBuildLogOwnerWorkloadExportRowCount: devecoBuildLogOwnerWorkloadRows.length
      },
      coverage: {
        totalRules: coverage.summary.totalRules,
        totalSources: coverage.summary.totalSources,
        fieldFeedbackSourceCount: coverage.summary.fieldFeedbackSourceCount,
        researchTaskCount: coverage.researchTasks.length,
        gateOk: coverage.gate.ok
      },
      jsonErrors: {
        missingArgumentCode: jsonErrors.missingArgument.error.code,
        unknownFlagCode: jsonErrors.unknownFlag.error.code,
        unknownRuleCode: jsonErrors.unknownRule.error.code,
        invalidConfigCode: jsonErrors.invalidConfig.error.code,
        stderrEmpty: true,
        redactionOk: true
      },
      pipeClosedStdout: {
        status: closedStdout.status,
        signal: closedStdout.signal,
        stdoutSampled: closedStdout.stdoutSampled,
        stderrEmpty: closedStdout.stderrEmpty
      },
      rootArtifacts: rootArtifactsAfter
    }
  };

  if (jsonOutput) {
    process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
  } else {
    process.stdout.write(`Release smoke passed for ${PACKAGE.name}@${PACKAGE.version}\n`);
    process.stdout.write(`Installed binary: ${installedBin}\n`);
    process.stdout.write(`Rules: ${doctor.ruleCount}, sources: ${doctor.sourceCount}, findings: ${scan.findings.length}\n`);
  }
} catch (error) {
  if (jsonOutput) {
    process.stdout.write(`${JSON.stringify({ ok: false, error: error.message, tempDir: keepTemp ? tempRoot : null }, null, 2)}\n`);
  } else {
    process.stderr.write(`Release smoke failed: ${error.message}\n`);
  }
  process.exitCode = 1;
} finally {
  if (tempRoot && !keepTemp) {
    removeTempDir(tempRoot);
  }
}

function runNpm(npmArgs, cwd) {
  if (NPM_CLI && fs.existsSync(NPM_CLI)) {
    return run(process.execPath, [NPM_CLI, ...npmArgs], cwd);
  }
  return run(IS_WIN ? "npm.cmd" : "npm", npmArgs, cwd, { shell: IS_WIN });
}

function runInstalled(installedBin, binArgs, cwd) {
  if (!fs.existsSync(installedBin)) {
    throw new Error(`installed CLI binary was not found: ${installedBin}`);
  }
  const result = runInstalledRaw(installedBin, binArgs, cwd);
  assertSuccessfulSpawn(BIN_NAME, binArgs, result);
  return result;
}

function expectInstalledJsonError(installedBin, binArgs, cwd, expectedCode, messagePattern) {
  const result = runInstalledRaw(installedBin, binArgs, cwd);
  if (result.error) {
    throw result.error;
  }
  if (result.status === 0) {
    throw new Error(`${BIN_NAME} ${binArgs.join(" ")} expected to fail`);
  }
  if (String(result.stderr || "") !== "") {
    throw new Error(`${BIN_NAME} ${binArgs.join(" ")} wrote stderr in JSON mode: ${String(result.stderr).trim()}`);
  }
  const payload = parseJson(result.stdout, `${BIN_NAME} ${binArgs.join(" ")} JSON error`);
  if (!payload || payload.ok !== false || !payload.error) {
    throw new Error(`${BIN_NAME} ${binArgs.join(" ")} did not return a JSON error envelope`);
  }
  assertEqual(payload.error.code, expectedCode, `${BIN_NAME} ${binArgs.join(" ")} error.code`);
  if (messagePattern && !messagePattern.test(String(payload.error.message || ""))) {
    throw new Error(`${BIN_NAME} ${binArgs.join(" ")} error.message did not match ${messagePattern}: ${payload.error.message}`);
  }
  return payload;
}

function expectInstalledClosedStdout(installedBin, binArgs, cwd) {
  const script = `
const { spawn } = require("node:child_process");
const installedBin = process.argv[1];
const cwd = process.argv[2];
const binArgs = JSON.parse(process.argv[3]);
const isWin = process.platform === "win32";
function quoteCmd(value) {
  const text = String(value);
  if (/^[A-Za-z0-9_./:\\\\-]+$/.test(text)) return text;
  return '"' + text.replace(/"/g, '""') + '"';
}
const command = isWin ? (process.env.ComSpec || "cmd.exe") : installedBin;
const commandArgs = isWin
  ? ["/d", "/s", "/c", [quoteCmd(installedBin), ...binArgs.map(quoteCmd)].join(" ")]
  : binArgs;
const child = spawn(command, commandArgs, {
  cwd,
  stdio: ["ignore", "pipe", "pipe"],
  env: { ...process.env, npm_config_audit: "false", npm_config_fund: "false" }
});
let stdout = "";
let stderr = "";
const timeout = setTimeout(() => {
  child.kill();
  console.error("closed stdout probe timed out");
}, 15000);
child.stdout.on("data", (chunk) => {
  stdout += chunk.toString("utf8");
  child.stdout.destroy();
});
child.stderr.on("data", (chunk) => {
  stderr += chunk.toString("utf8");
});
child.on("error", (error) => {
  clearTimeout(timeout);
  console.error(error && error.stack ? error.stack : String(error));
  process.exit(1);
});
child.on("close", (status, signal) => {
  clearTimeout(timeout);
  if (status !== 0 || signal) {
    console.error("closed stdout probe failed with status=" + status + " signal=" + signal + "\\n" + stderr);
    process.exit(1);
  }
  if (!stdout.length) {
    console.error("closed stdout probe did not read any stdout before closing the pipe");
    process.exit(1);
  }
  if (/EPIPE|ERR_STREAM_DESTROYED|Unhandled 'error' event|broken pipe|Node\\.js/i.test(stderr)) {
    console.error("closed stdout probe leaked pipe error output: " + stderr);
    process.exit(1);
  }
  process.stdout.write(JSON.stringify({
    status,
    signal,
    stdoutSampled: stdout.length > 0,
    stderrEmpty: stderr.length === 0
  }) + "\\n");
});
`;
  const result = run(process.execPath, ["-e", script, installedBin, cwd, JSON.stringify(binArgs)], cwd);
  return parseJson(result.stdout, `${BIN_NAME} closed stdout probe`);
}

function runInstalledRaw(installedBin, binArgs, cwd) {
  if (!fs.existsSync(installedBin)) {
    throw new Error(`installed CLI binary was not found: ${installedBin}`);
  }
  const command = IS_WIN ? (process.env.ComSpec || "cmd.exe") : installedBin;
  const commandArgs = IS_WIN
    ? ["/d", "/s", "/c", [quoteCmd(installedBin), ...binArgs.map(quoteCmd)].join(" ")]
    : binArgs;
  return spawnSync(command, commandArgs, {
    cwd,
    encoding: "utf8",
    maxBuffer: SPAWN_MAX_BUFFER,
    timeout: SPAWN_TIMEOUT_MS,
    windowsHide: true,
    env: {
      ...process.env,
      npm_config_audit: "false",
      npm_config_fund: "false"
    }
  });
}

function quoteCmd(value) {
  const text = String(value);
  if (/^[A-Za-z0-9_./:\\-]+$/.test(text)) return text;
  return `"${text.replace(/"/g, '""')}"`;
}

function run(command, commandArgs, cwd, options = {}) {
  const result = spawnSync(command, commandArgs, {
    cwd,
    encoding: "utf8",
    shell: options.shell || false,
    maxBuffer: SPAWN_MAX_BUFFER,
    timeout: SPAWN_TIMEOUT_MS,
    windowsHide: true,
    env: {
      ...process.env,
      npm_config_audit: "false",
      npm_config_fund: "false"
    }
  });

  assertSuccessfulSpawn(command, commandArgs, result);
  return result;
}

function assertSuccessfulSpawn(command, commandArgs, result) {
  if (result.error) {
    const detail = result.error.code === "ETIMEDOUT"
      ? `timed out after ${SPAWN_TIMEOUT_MS} ms`
      : result.error.message;
    throw new Error(`${command} ${commandArgs.join(" ")} failed: ${detail}${spawnOutputSuffix(result)}`);
  }
  if (result.signal) {
    throw new Error(`${command} ${commandArgs.join(" ")} terminated with signal ${result.signal}${spawnOutputSuffix(result)}`);
  }
  if (result.status !== 0) {
    throw new Error(`${command} ${commandArgs.join(" ")} failed with exit ${result.status}${spawnOutputSuffix(result)}`);
  }
}

function spawnOutputSuffix(result) {
  const stderr = String(result.stderr || "").trim();
  const stdout = String(result.stdout || "").trim();
  if (stderr) return `: ${stderr}`;
  if (stdout) return `: ${stdout}`;
  return "";
}

function readPositiveIntegerEnv(name, fallback) {
  const raw = process.env[name];
  if (!raw) return fallback;
  const value = Number.parseInt(raw, 10);
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

function parseJson(text, label) {
  try {
    return JSON.parse(text);
  } catch (error) {
    throw new Error(`${label} did not return valid JSON: ${error.message}`);
  }
}

function assertEqual(actual, expected, label) {
  if (actual !== expected) {
    throw new Error(`${label} expected ${expected}, got ${actual}`);
  }
}

function assertPositiveNumber(value, label) {
  if (typeof value !== "number" || value <= 0) {
    throw new Error(`${label} expected a positive number, got ${value}`);
  }
}

function assertIncludes(values, expected, label) {
  if (!Array.isArray(values) || !values.includes(expected)) {
    throw new Error(`${label} expected to include ${expected}`);
  }
}

function assertArrayLength(value, expectedLength, label) {
  if (!Array.isArray(value) || value.length !== expectedLength) {
    throw new Error(`${label} expected an array with ${expectedLength} item(s), got ${Array.isArray(value) ? value.length : typeof value}`);
  }
}

function assertArrayEmpty(value, label) {
  assertArrayLength(value, 0, label);
}

function findRootArtifacts() {
  return fs.readdirSync(ROOT, { withFileTypes: true })
    .filter((entry) => {
      if (entry.name.endsWith(".tgz")) return true;
      if (entry.name.startsWith("tmp-")) return true;
      return ROOT_ARTIFACT_NAMES.has(entry.name);
    })
    .map((entry) => entry.name)
    .sort();
}

function removeTempDir(target) {
  const resolvedTarget = path.resolve(target);
  const resolvedTemp = path.resolve(os.tmpdir());
  if (!resolvedTarget.toLowerCase().startsWith(resolvedTemp.toLowerCase())) {
    throw new Error(`refusing to remove non-temp path: ${resolvedTarget}`);
  }
  fs.rmSync(resolvedTarget, { recursive: true, force: true });
}
