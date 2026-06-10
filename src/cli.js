const fs = require("node:fs/promises");
const path = require("node:path");
const { scanProject } = require("./scanner");
const { auditSources, evaluateRules, getRule, listRules, listSources, sourceCoverage } = require("./rules");
const { toActionPlan, toJson, toMarkdown, toSarif } = require("./reporters");
const {
  buildAndroidValidationTaskEvidenceTemplate,
  buildAndroidValidationTaskOwnersTemplate,
  buildArktsPermissionGapEvidenceTemplate,
  buildArktsPermissionGapOwnersTemplate,
  buildDevEcoBuildLogTaskEvidenceTemplate,
  buildDevEcoBuildLogTaskOwnersTemplate,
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
} = require("./materials");
const { buildProjectProfile, renderProfile } = require("./profile");
const { buildProductRoadmap, renderRoadmap } = require("./roadmap");
const { buildReportComparison, loadScanReport, renderCompare } = require("./compare");
const { buildHistoryReport, renderHistory } = require("./history");
const { buildPortfolioOwnersTemplate, buildPortfolioReport, renderPortfolio, writePortfolioBundle } = require("./portfolio");
const { buildToolchainReport } = require("./toolchain");
const { parseJsonLike } = require("./jsonLike");
const packageManifest = require("../package.json");
const productRoadmap = require("../data/product-roadmap.json");

const PACKAGE_ROOT = path.resolve(__dirname, "..");
const VERSION = packageManifest.version;
const PACKAGE_NAME = packageManifest.name;
const BIN_NAME = Object.keys(packageManifest.bin || {})[0] || "harmonyos-radar";
const LOCKFILE_GATE_RULES = [
  "dependency.lockfile_coverage",
  "dependency.lockfile_consistency"
];
const SOURCE_COVERAGE_REPORT = "harmonyos-source-coverage.json";
const GENERATED_ARTIFACTS = [
  "harmonyos-radar.config.json",
  "harmonyos-radar-baseline.json",
  SOURCE_COVERAGE_REPORT,
  "harmonyos-radar-report.json",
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
];
const MATERIALS_FORMAT_USAGE = [
  "json",
  "markdown",
  "flutter-migration-tasks-jsonl",
  "flutter-migration-tasks-csv",
  "flutter-channel-contracts-jsonl",
  "flutter-channel-contracts-csv",
  "flutter-api-surface-review-readiness-jsonl",
  "flutter-api-surface-review-readiness-csv",
  "flutter-task-owner-readiness-jsonl",
  "flutter-task-owner-readiness-csv",
  "flutter-task-evidence-readiness-jsonl",
  "flutter-task-evidence-readiness-csv",
  "flutter-task-readiness-jsonl",
  "flutter-task-readiness-csv",
  "arkts-permission-gaps-jsonl",
  "arkts-permission-gaps-csv",
  "arkts-permission-gap-owner-readiness-jsonl",
  "arkts-permission-gap-owner-readiness-csv",
  "arkts-permission-gap-evidence-readiness-jsonl",
  "arkts-permission-gap-evidence-readiness-csv",
  "react-native-tasks-jsonl",
  "react-native-tasks-csv",
  "react-native-task-owner-readiness-jsonl",
  "react-native-task-owner-readiness-csv",
  "react-native-task-evidence-readiness-jsonl",
  "react-native-task-evidence-readiness-csv",
  "react-native-task-readiness-jsonl",
  "react-native-task-readiness-csv",
  "deveco-build-log-tasks-jsonl",
  "deveco-build-log-tasks-csv",
  "deveco-build-log-owner-workload-jsonl",
  "deveco-build-log-owner-workload-csv",
  "deveco-build-log-task-owner-readiness-jsonl",
  "deveco-build-log-task-owner-readiness-csv",
  "deveco-build-log-task-evidence-readiness-jsonl",
  "deveco-build-log-task-evidence-readiness-csv",
  "deveco-build-log-task-readiness-jsonl",
  "deveco-build-log-task-readiness-csv",
  "android-validation-tasks-jsonl",
  "android-validation-tasks-csv",
  "android-validation-task-readiness-jsonl",
  "android-validation-task-readiness-csv",
  "android-validation-task-owner-readiness-jsonl",
  "android-validation-task-owner-readiness-csv",
  "android-validation-task-evidence-readiness-jsonl",
  "android-validation-task-evidence-readiness-csv"
].join("|");
const MATERIALS_USAGE = `harmonyos-radar materials <projectPath> [--json] [--format ${MATERIALS_FORMAT_USAGE}] [--out <file>] [--bundle-out <dir>] [--force] [--flutter-api-surface-review <review.json>] [--flutter-api-surface-review-template] [--fail-on-flutter-api-surface-review-gaps] [--flutter-task-owners <owners.json>] [--flutter-task-owners-template] [--fail-on-flutter-task-owner-gaps] [--flutter-task-evidence <evidence.json>] [--flutter-task-evidence-template] [--fail-on-flutter-task-evidence-gaps] [--fail-on-flutter-task-readiness-gaps] [--arkts-permission-gap-owners <owners.json>] [--arkts-permission-gap-owners-template] [--fail-on-arkts-permission-gap-owner-gaps] [--arkts-permission-gap-evidence <evidence.json>] [--arkts-permission-gap-evidence-template] [--fail-on-arkts-permission-gap-evidence-gaps] [--react-native-task-owners <owners.json>] [--react-native-task-owners-template] [--fail-on-react-native-task-owner-gaps] [--react-native-task-evidence <evidence.json>] [--react-native-task-evidence-template] [--fail-on-react-native-task-evidence-gaps] [--fail-on-react-native-task-readiness-gaps] [--build-log-task-owners <owners.json>] [--build-log-task-owners-template] [--fail-on-build-log-task-owner-gaps] [--build-log-task-evidence <evidence.json>] [--build-log-task-evidence-template] [--fail-on-build-log-task-evidence-gaps] [--fail-on-build-log-task-readiness-gaps] [--task-owners <owners.json>] [--task-owners-template] [--fail-on-task-owner-gaps] [--task-evidence <evidence.json>] [--task-evidence-template] [--fail-on-task-evidence-gaps] [--fail-on-task-readiness-gaps] [--max-files <n>]`;
const REQUIRED_RUNTIME_PATHS = [
  "bin/",
  "src/",
  "data/",
  "data/product-roadmap.json",
  "examples/",
  "docs/report-template.md",
  "README.md",
  "CHANGELOG.md",
  "RELEASE_CHECKLIST.md",
  "DEPLOYMENT.md",
  "SPEC.md",
  "REQUIREMENTS.md",
  "ACCEPTANCE_CRITERIA.md",
  "ARCHITECTURE.md",
  "RULE_MODEL.md",
  "TEST_PLAN.md"
];
const SDD_DOCUMENT_PATHS = [
  "SPEC.md",
  "REQUIREMENTS.md",
  "ACCEPTANCE_CRITERIA.md",
  "ARCHITECTURE.md",
  "RULE_MODEL.md",
  "TEST_PLAN.md"
];
const EXCLUDED_PACKAGE_PATHS = [
  "tests/",
  "research/",
  "tmp-*",
  "*.tgz",
  "00_*.md",
  "01_*.md",
  "02_*.md",
  "03_*.md",
  "04_*.md",
  ...GENERATED_ARTIFACTS
];
const RULE_AREAS = ["migration", "submission", "commercial", "testing"];
const IMPACT_AREAS = ["migration", "submission", "deviceTesting"];
const SEVERITIES = ["critical", "high", "medium", "low"];
let outputErrorHandlersInstalled = false;

async function runCli(argv) {
  installOutputErrorHandlers();
  const parsed = parseArgs(argv);
  if (parsed.version) {
    printVersion();
    return;
  }
  if (parsed.help || !parsed.command) {
    printHelp();
    return;
  }

  if (parsed.command === "version") {
    return runVersion(parsed);
  }
  if (parsed.command === "doctor") {
    return runDoctor(parsed);
  }
  if (parsed.command === "manifest") {
    return runManifest(parsed);
  }
  if (parsed.command === "roadmap") {
    return runRoadmap(parsed);
  }
  if (parsed.command === "profile") {
    return runProfile(parsed);
  }
  if (parsed.command === "compare") {
    return runCompare(parsed);
  }
  if (parsed.command === "history") {
    return runHistory(parsed);
  }
  if (parsed.command === "portfolio") {
    return runPortfolio(parsed);
  }
  if (parsed.command === "init") {
    return runInit(parsed);
  }
  if (parsed.command === "verify") {
    return runVerify(parsed);
  }
  if (parsed.command === "toolchain") {
    return runToolchain(parsed);
  }
  if (parsed.command === "rules") {
    return runRules(parsed);
  }
  if (parsed.command === "sources") {
    return runSources(parsed);
  }
  if (parsed.command === "explain") {
    return runExplain(parsed);
  }
  if (parsed.command === "materials") {
    return runMaterials(parsed);
  }
  if (parsed.command === "scan") {
    return runScan(parsed);
  }

  throw new Error(`unknown command: ${parsed.command}`);
}

async function runVersion(options) {
  const payload = {
    name: PACKAGE_NAME,
    bin: BIN_NAME,
    version: VERSION
  };
  if (options.flags.json) {
    output(payload, options);
    return;
  }
  printVersion();
}

async function runDoctor(options) {
  const rules = listRules();
  const sources = listSources();
  const coverage = sourceCoverage();
  const checks = await buildDoctorChecks(rules, sources, coverage);
  const summary = summarizeChecks(checks);
  const payload = {
    ok: summary.failed === 0,
    name: BIN_NAME,
    packageName: PACKAGE_NAME,
    bin: BIN_NAME,
    version: VERSION,
    node: process.version,
    cwd: process.cwd(),
    runtime: {
      node: process.version,
      cwd: process.cwd(),
      packageRoot: PACKAGE_ROOT,
      offline: true,
      authRequired: false
    },
    ruleCount: rules.length,
    sourceCount: sources.length,
    summary,
    checks
  };
  output(payload, options);
  if (!payload.ok) process.exitCode = 2;
}

async function runManifest(options) {
  const coverage = sourceCoverage();
  const sources = listSources();
  const rules = listRules();
  const payload = {
    ok: true,
    packageName: PACKAGE_NAME,
    bin: BIN_NAME,
    version: VERSION,
    main: packageManifest.main || null,
    license: packageManifest.license || null,
    engines: packageManifest.engines || {},
    commands: commandSurface(),
    packageBoundary: {
      files: packageManifest.files || [],
      requiredRuntimePaths: REQUIRED_RUNTIME_PATHS,
      excludedPaths: EXCLUDED_PACKAGE_PATHS,
      generatedArtifacts: GENERATED_ARTIFACTS
    },
    releaseGates: {
      scripts: {
        check: packageManifest.scripts?.check || null,
        test: packageManifest.scripts?.test || null,
        packCheck: packageManifest.scripts?.["pack:check"] || null,
        releaseSmoke: packageManifest.scripts?.["release:smoke"] || null,
        releaseCheck: packageManifest.scripts?.["release:check"] || null
      },
      required: releaseGateCommands()
    },
    ruleCoverage: buildRuleCoverage(rules, coverage),
    evidence: {
      ruleCount: rules.length,
      sourceCount: sources.length,
      fieldFeedbackSourceCount: coverage.summary.fieldFeedbackSourceCount,
      sourceCoverageGate: {
        ok: coverage.gate.ok,
        failedChecks: coverage.gate.failedChecks,
        researchTaskCount: coverage.researchTasks.length,
        totalRules: coverage.summary.totalRules,
        totalSources: coverage.summary.totalSources,
        rulesWithoutOfficial: coverage.summary.rulesWithoutOfficial,
        rulesWithoutFieldFeedback: coverage.summary.rulesWithoutFieldFeedback
      }
    }
  };
  output(payload, options);
}

async function runRoadmap(options) {
  const coverage = sourceCoverage();
  const rules = listRules();
  const payload = buildProductRoadmap({
    productRoadmap,
    packageManifest,
    binName: BIN_NAME,
    version: VERSION,
    generatedAt: new Date().toISOString(),
    commands: commandSurface(),
    releaseGates: releaseGateCommands(),
    requiredRuntimePaths: REQUIRED_RUNTIME_PATHS,
    ruleCoverage: buildRuleCoverage(rules, coverage),
    sourceCoverage: coverage
  });
  const format = options.flags.format || (options.flags.json ? "json" : "json");
  const content = renderRoadmap(payload, format);
  if (options.flags.out) {
    await fs.writeFile(path.resolve(process.cwd(), options.flags.out), content, "utf-8");
  } else {
    writeStdout(content);
    if (!content.endsWith("\n")) writeStdout("\n");
  }
}

function commandSurface() {
  return [
    { name: "doctor", usage: "harmonyos-radar doctor [--json]", kind: "diagnostic", readsProject: false, writesFiles: false },
    { name: "manifest", usage: "harmonyos-radar manifest [--json]", kind: "release_manifest", readsProject: false, writesFiles: false },
    { name: "roadmap", usage: "harmonyos-radar roadmap [--json] [--format json|markdown] [--out <file>]", kind: "product_status", readsProject: false, writesFiles: "optional" },
    { name: "profile", usage: "harmonyos-radar profile <projectPath> [--json] [--format json|markdown] [--out <file>] [--max-files <n>]", kind: "project_profile", readsProject: true, writesFiles: "optional" },
    { name: "compare", usage: "harmonyos-radar compare <baseReport.json> <currentReport.json> [--json] [--format json|markdown] [--out <file>] [--fail-on high|critical]", kind: "report_diff", readsProject: false, writesFiles: "optional" },
    { name: "history", usage: "harmonyos-radar history <reportsDir> [--json] [--format json|markdown] [--out <file>] [--fail-on high|critical]", kind: "report_history", readsProject: false, writesFiles: "optional" },
    { name: "portfolio", usage: "harmonyos-radar portfolio <historiesDir> [--json] [--format json|markdown|jsonl|csv|owner-workload-jsonl|owner-workload-csv|owner-readiness-jsonl|owner-readiness-csv] [--out <file>] [--bundle-out <dir>] [--force] [--fail-on high|critical] [--fail-on-owner-gaps] [--owners <owners.json>] [--owners-template]", kind: "portfolio_history", readsProject: false, writesFiles: "optional" },
    { name: "init", usage: "harmonyos-radar init [projectPath] [--json] [--config-out <file>] [--baseline-out <file>] [--ci github|gitee|all] [--force]", kind: "setup", readsProject: true, writesFiles: true },
    { name: "verify", usage: "harmonyos-radar verify <projectPath> [--json] [--config <config.json>] [--baseline <report.json>] [--max-files <n>]", kind: "adoption_check", readsProject: true, writesFiles: false },
    { name: "toolchain", usage: "harmonyos-radar toolchain <projectPath> [--json] [--hvigor <path>] [--hdc <path>] [--node-home <dir>] [--deveco-sdk-home <dir>] [--task <hvigorTask>] [--install <artifact>] [--launch-bundle <bundleName>] [--launch-ability <abilityName>] [--permission-evidence <file>] [--require-build] [--require-hvigor] [--require-device] [--require-signing] [--require-privacy-profile] [--require-install] [--require-launch] [--require-permission-evidence] [--probe-device-shell]", kind: "toolchain_validation", readsProject: true, writesFiles: false },
    { name: "scan", usage: "harmonyos-radar scan <projectPath> [--json] [--format json|markdown|sarif|action-plan] [--out <file>] [--config <config.json>] [--baseline <report.json>] [--fail-on high|critical] [--max-files <n>]", kind: "read", readsProject: true, writesFiles: "optional" },
    { name: "materials", usage: MATERIALS_USAGE, kind: "read", readsProject: true, writesFiles: "optional" },
    { name: "rules", usage: "harmonyos-radar rules [--json]", kind: "metadata", readsProject: false, writesFiles: false },
    { name: "sources", usage: "harmonyos-radar sources [--json]", kind: "metadata", readsProject: false, writesFiles: false },
    { name: "sources verify", usage: "harmonyos-radar sources verify [--json]", kind: "metadata_audit", readsProject: false, writesFiles: false },
    { name: "sources coverage", usage: "harmonyos-radar sources coverage [--json] [--format json|markdown] [--out <file>] [--fail-on-gaps]", kind: "evidence_gate", readsProject: false, writesFiles: "optional" },
    { name: "explain", usage: "harmonyos-radar explain <ruleId> [--json] [--format json|markdown] [--out <file>]", kind: "metadata", readsProject: false, writesFiles: "optional" },
    { name: "version", usage: "harmonyos-radar version [--json]", kind: "metadata", readsProject: false, writesFiles: false }
  ];
}

function releaseGateCommands() {
  return [
    "npm run check",
    "npm test",
    "node bin/harmonyos-radar.js sources verify --json",
    "node bin/harmonyos-radar.js sources coverage --json --fail-on-gaps",
    "npm run pack:check",
    "npm run --silent release:smoke -- --json",
    "npm run release:check"
  ];
}

async function buildDoctorChecks(rules, sources, coverage) {
  const checks = [];
  const binPath = path.resolve(PACKAGE_ROOT, packageManifest.bin?.[BIN_NAME] || `bin/${BIN_NAME}.js`);
  const binExists = await fileExists(binPath);
  addCheck(checks, "cli.entrypoint", binExists ? "pass" : "fail", "CLI binary entrypoint is present", {
    bin: BIN_NAME,
    path: binPath
  });

  const metadataOk = PACKAGE_NAME === packageManifest.name && Boolean(VERSION) && Boolean(packageManifest.bin?.[BIN_NAME]);
  addCheck(checks, "package.metadata", metadataOk ? "pass" : "fail", "Package metadata exposes name, version and bin entry", {
    packageName: PACKAGE_NAME,
    version: VERSION,
    bin: BIN_NAME
  });

  const packageBoundary = inspectPackageFilesBoundary(packageManifest.files || []);
  addCheck(checks, "package.files_boundary", packageBoundary.ok ? "pass" : "fail", "Package files boundary covers runtime paths and excludes local artifacts", packageBoundary.details);

  const changelogPath = path.resolve(PACKAGE_ROOT, "CHANGELOG.md");
  const changelogVersion = await readChangelogTopVersion(changelogPath);
  const changelogOk = changelogVersion.version === VERSION;
  addCheck(checks, "release.changelog_version", changelogOk ? "pass" : "fail", "CHANGELOG top release matches package version", {
    path: changelogPath,
    expectedVersion: VERSION,
    topVersion: changelogVersion.version,
    topHeading: changelogVersion.heading
  });

  const releaseGates = inspectReleaseGateDefinitions();
  addCheck(checks, "release.gates_defined", releaseGates.ok ? "pass" : "fail", "Release gate scripts and required commands are declared", releaseGates.details);

  const requiredPathChecks = await Promise.all(REQUIRED_RUNTIME_PATHS.map(async (item) => ({
    path: item,
    present: await fileExists(path.resolve(PACKAGE_ROOT, item))
  })));
  const missingPaths = requiredPathChecks.filter((item) => !item.present).map((item) => item.path);
  addCheck(checks, "runtime.required_paths", missingPaths.length === 0 ? "pass" : "fail", "Required package runtime paths are present", {
    packageRoot: PACKAGE_ROOT,
    checkedPathCount: requiredPathChecks.length,
    missingPaths
  });

  const sddChecks = await Promise.all(SDD_DOCUMENT_PATHS.map(async (item) => {
    const fullPath = path.resolve(PACKAGE_ROOT, item);
    try {
      const stat = await fs.stat(fullPath);
      return { path: item, present: true, size: stat.size };
    } catch (_) {
      return { path: item, present: false, size: 0 };
    }
  }));
  const missingDocs = sddChecks.filter((item) => !item.present).map((item) => item.path);
  const emptyDocs = sddChecks.filter((item) => item.present && item.size <= 0).map((item) => item.path);
  addCheck(checks, "sdd.documents", missingDocs.length === 0 && emptyDocs.length === 0 ? "pass" : "fail", "Packaged SDD documents are present and non-empty", {
    checkedDocCount: sddChecks.length,
    missingDocs,
    emptyDocs
  });

  addCheck(checks, "rules.available", rules.length > 0 ? "pass" : "fail", "Rule library is available", {
    ruleCount: rules.length
  });
  addCheck(checks, "sources.available", sources.length > 0 ? "pass" : "fail", "Source registry is available", {
    sourceCount: sources.length
  });
  addCheck(checks, "sources.coverage_gate", coverage.gate.ok ? "pass" : "fail", "Source coverage gate passes", {
    totalRules: coverage.summary.totalRules,
    totalSources: coverage.summary.totalSources,
    researchTaskCount: coverage.researchTasks.length,
    rulesWithoutOfficial: coverage.summary.rulesWithoutOfficial,
    rulesWithoutFieldFeedback: coverage.summary.rulesWithoutFieldFeedback,
    failedChecks: coverage.gate.failedChecks
  });
  return checks;
}

function buildRuleCoverage(rules, coverage) {
  const highOrCriticalRuleCount = rules.filter(isHighOrCriticalRule).length;
  return {
    totalRules: rules.length,
    bySeverity: orderedCountBy(rules, "severity", SEVERITIES),
    byArea: groupRules(RULE_AREAS, (rule, area) => rule.area === area, rules),
    byImpact: groupRules(IMPACT_AREAS, (rule, impact) => Boolean(rule.impact && rule.impact[impact]), rules),
    releaseReadiness: {
      highOrCriticalRuleCount,
      criticalRuleCount: rules.filter((rule) => rule.severity === "critical").length,
      highRuleCount: rules.filter((rule) => rule.severity === "high").length,
      officialBackedRuleCount: coverage.summary.rulesWithOfficial,
      fieldFeedbackBackedRuleCount: coverage.summary.rulesWithFieldFeedback,
      strongDecisionGradeRuleCount: coverage.summary.byDecisionGrade.strong || 0,
      sourceCoverageGateOk: coverage.gate.ok
    }
  };
}

function orderedCountBy(items, field, keys) {
  const counts = Object.fromEntries(keys.map((key) => [key, 0]));
  for (const item of items) {
    const value = item[field] || "unknown";
    counts[value] = (counts[value] || 0) + 1;
  }
  return counts;
}

function groupRules(keys, predicate, rules) {
  return Object.fromEntries(keys.map((key) => {
    const matches = rules.filter((rule) => predicate(rule, key)).sort(compareRulesForCoverage);
    return [key, {
      ruleCount: matches.length,
      highOrCriticalRuleCount: matches.filter(isHighOrCriticalRule).length,
      ruleIds: matches.map((rule) => rule.id)
    }];
  }));
}

function compareRulesForCoverage(a, b) {
  const severityDelta = severityRank(b.severity) - severityRank(a.severity);
  if (severityDelta !== 0) return severityDelta;
  return a.id.localeCompare(b.id);
}

function isHighOrCriticalRule(rule) {
  return severityRank(rule.severity) >= severityRank("high");
}

async function runRules(options) {
  output({ rules: listRules() }, options);
}

async function runProfile(options) {
  const target = options.positionals[0];
  if (!target) throw new Error("profile requires <projectPath>");
  const projectPath = path.resolve(process.cwd(), target);
  const scan = await scanProject(projectPath, {
    maxFiles: Number(options.flags.maxFiles || 5000)
  });
  const findings = evaluateRules(scan);
  const report = buildProjectProfile({
    tool: "harmonyos-radar",
    version: VERSION,
    generatedAt: new Date().toISOString(),
    projectPath,
    scan,
    findings
  });
  const format = options.flags.format || (options.flags.json ? "json" : "json");
  const content = renderProfile(report, format);
  if (options.flags.out) {
    await fs.writeFile(path.resolve(process.cwd(), options.flags.out), content, "utf-8");
  } else {
    writeStdout(content);
    if (!content.endsWith("\n")) writeStdout("\n");
  }
}

async function runCompare(options) {
  const base = options.positionals[0];
  const current = options.positionals[1];
  if (!base || !current) throw new Error("compare requires <baseReport.json> <currentReport.json>");
  const baseReportPath = path.resolve(process.cwd(), base);
  const currentReportPath = path.resolve(process.cwd(), current);
  const baseReport = await loadScanReport(baseReportPath, "base");
  const currentReport = await loadScanReport(currentReportPath, "current");
  const report = buildReportComparison({
    tool: "harmonyos-radar",
    version: VERSION,
    generatedAt: new Date().toISOString(),
    baseReportPath,
    currentReportPath,
    baseReport,
    currentReport,
    failOn: options.flags.failOn || null
  });
  const format = options.flags.format || (options.flags.json ? "json" : "json");
  const content = renderCompare(report, format);
  if (options.flags.out) {
    await fs.writeFile(path.resolve(process.cwd(), options.flags.out), content, "utf-8");
  } else {
    writeStdout(content);
    if (!content.endsWith("\n")) writeStdout("\n");
  }
  if (!report.gate.ok) process.exitCode = 2;
}

async function runHistory(options) {
  const target = options.positionals[0];
  if (!target) throw new Error("history requires <reportsDir>");
  const reportsDir = path.resolve(process.cwd(), target);
  const report = await buildHistoryReport({
    tool: "harmonyos-radar",
    version: VERSION,
    generatedAt: new Date().toISOString(),
    reportsDir,
    failOn: options.flags.failOn || null
  });
  const format = options.flags.format || (options.flags.json ? "json" : "json");
  const content = renderHistory(report, format);
  if (options.flags.out) {
    await fs.writeFile(path.resolve(process.cwd(), options.flags.out), content, "utf-8");
  } else {
    writeStdout(content);
    if (!content.endsWith("\n")) writeStdout("\n");
  }
  if (!report.gate.ok) process.exitCode = 2;
}

async function runPortfolio(options) {
  const target = options.positionals[0];
  if (!target) throw new Error("portfolio requires <historiesDir>");
  const historiesDir = path.resolve(process.cwd(), target);
  if (options.flags.bundleOut && options.flags.out) {
    throw new Error("portfolio --bundle-out cannot be used with --out");
  }
  if (options.flags.bundleOut && options.flags.ownersTemplate) {
    throw new Error("portfolio --bundle-out cannot be used with --owners-template");
  }
  if (options.flags.ownersTemplate) {
    const template = await buildPortfolioOwnersTemplate({
      generatedAt: new Date().toISOString(),
      historiesDir
    });
    const content = `${JSON.stringify(template, null, 2)}\n`;
    if (options.flags.out) {
      await fs.writeFile(path.resolve(process.cwd(), options.flags.out), content, "utf-8");
    } else {
      writeStdout(content);
    }
    return;
  }
  const report = await buildPortfolioReport({
    tool: "harmonyos-radar",
    version: VERSION,
    generatedAt: new Date().toISOString(),
    historiesDir,
    ownersPath: options.flags.owners ? path.resolve(process.cwd(), options.flags.owners) : null,
    failOn: options.flags.failOn || null,
    failOnOwnerGaps: Boolean(options.flags.failOnOwnerGaps)
  });
  if (options.flags.bundleOut) {
    await writePortfolioBundle(report, path.resolve(process.cwd(), options.flags.bundleOut), {
      force: Boolean(options.flags.force)
    });
    if (!report.gate.ok || !report.ownerGate.ok) process.exitCode = 2;
    return;
  }
  const format = options.flags.format || (options.flags.json ? "json" : "json");
  const content = renderPortfolio(report, format);
  if (options.flags.out) {
    await fs.writeFile(path.resolve(process.cwd(), options.flags.out), content, "utf-8");
  } else {
    writeStdout(content);
    if (!content.endsWith("\n")) writeStdout("\n");
  }
  if (!report.gate.ok || !report.ownerGate.ok) process.exitCode = 2;
}

async function runSources(options) {
  const subcommand = options.positionals[0] || "list";
  if (subcommand === "list") {
    const sources = listSources();
    output({
      sources,
      summary: {
        totalSources: sources.length,
        byType: countBy(sources, "type"),
        byEvidenceStrength: countBy(sources, "evidenceStrength"),
        unreferencedSources: sources.filter((source) => source.ruleCount === 0 && source.productRefs.length === 0).map((source) => source.id)
      }
    }, options);
    return;
  }
  if (subcommand === "verify") {
    const payload = auditSources();
    output(payload, options);
    if (!payload.ok) process.exitCode = 2;
    return;
  }
  if (subcommand === "coverage") {
    const payload = sourceCoverage();
    const format = options.flags.format || (options.flags.json ? "json" : "json");
    const content = renderSourceCoverage(payload, format);
    if (options.flags.out) {
      await fs.writeFile(path.resolve(process.cwd(), options.flags.out), content, "utf-8");
    } else {
      writeStdout(content);
      if (!content.endsWith("\n")) writeStdout("\n");
    }
    if (options.flags.failOnGaps && !payload.gate.ok) process.exitCode = 2;
    return;
  }
  throw new Error(`unknown sources subcommand: ${subcommand}`);
}

function renderSourceCoverage(payload, format) {
  if (format === "json") return `${JSON.stringify(payload, null, 2)}\n`;
  if (format === "markdown") return renderSourceCoverageMarkdown(payload);
  throw new Error(`unsupported sources coverage format: ${format}`);
}

function renderSourceCoverageMarkdown(payload) {
  const lines = [];
  const summary = payload.summary;
  lines.push("# 来源证据覆盖报告");
  lines.push("");
  lines.push(`- 来源总数：${summary.totalSources}`);
  lines.push(`- 规则总数：${summary.totalRules}`);
  lines.push(`- 真实反馈来源：${summary.fieldFeedbackSourceCount}`);
  lines.push(`- 有官方依据的规则：${summary.rulesWithOfficial}`);
  lines.push(`- 有真实反馈佐证的规则：${summary.rulesWithFieldFeedback}`);
  lines.push(`- 缺少官方依据的规则：${summary.rulesWithoutOfficial}`);
  lines.push(`- 缺少真实反馈佐证的规则：${summary.rulesWithoutFieldFeedback}`);
  lines.push(`- 决策等级：${formatCountMap(summary.byDecisionGrade)}`);
  lines.push(`- 证据门禁：${payload.gate.ok ? "通过" : `失败（${payload.gate.failedChecks.join("、")}）`}`);
  lines.push("");

  lines.push("## 真实反馈来源");
  lines.push("");
  if (payload.fieldFeedbackSources.length === 0) {
    lines.push("暂无社区或仓库反馈来源。");
  } else {
    payload.fieldFeedbackSources.forEach((source, index) => {
      const rules = source.ruleIds.length > 0 ? source.ruleIds.join("、") : "未绑定规则";
      lines.push(`${index + 1}. ${source.id}：${source.title}（${source.type} / ${source.evidenceStrength}）`);
      lines.push(`   - 用途：${source.use}`);
      lines.push(`   - 规则：${rules}`);
      lines.push(`   - 链接：${source.url}`);
    });
  }
  lines.push("");

  lines.push("## 规则证据缺口");
  lines.push("");
  renderCoverageGap(lines, "缺少官方依据", payload.gaps.missingOfficial);
  renderCoverageGap(lines, "缺少真实反馈佐证", payload.gaps.missingFieldFeedback);
  renderCoverageGap(lines, "exploratory 级规则", payload.gaps.exploratory);

  lines.push("## 证据门禁");
  lines.push("");
  payload.gate.checks.forEach((check) => {
    lines.push(`- ${check.id}：${check.status}；数量=${check.count}`);
  });
  lines.push("");

  lines.push("## 下一步调研任务");
  lines.push("");
  if (!payload.researchTasks || payload.researchTasks.length === 0) {
    lines.push("暂无调研任务。");
    lines.push("");
  } else {
    payload.researchTasks.forEach((task) => {
      lines.push(`- ${task.priority} ${task.taskId}：${task.ruleId} [${task.severity}] ${task.title}`);
      lines.push(`  - 缺口：${task.gapTypes.join("、")}`);
      lines.push(`  - 建议渠道：${task.suggestedChannels.join("、")}`);
      lines.push(`  - 查询关键词：${task.queries.join("；")}`);
    });
    lines.push("");
  }

  lines.push("## 规则覆盖明细");
  lines.push("");
  payload.rules.forEach((rule) => {
    lines.push(`- ${rule.id}：${rule.decisionGrade}；官方=${yesNo(rule.hasOfficial)}；真实反馈=${yesNo(rule.hasFieldFeedback)}；来源=${rule.sourceRefs.join("、")}`);
  });
  lines.push("");
  return `${lines.join("\n")}\n`;
}

function renderCoverageGap(lines, title, rules) {
  lines.push(`### ${title}`);
  lines.push("");
  if (rules.length === 0) {
    lines.push("无。");
    lines.push("");
    return;
  }
  rules.forEach((rule) => {
    lines.push(`- ${rule.id} [${rule.severity}] ${rule.title}：${rule.decisionGrade}；来源类型=${rule.sourceTypes.join("、") || "无"}`);
  });
  lines.push("");
}

function formatCountMap(counts = {}) {
  const entries = Object.entries(counts);
  if (entries.length === 0) return "无";
  return entries.map(([key, value]) => `${key}=${value}`).join("、");
}

function yesNo(value) {
  return value ? "是" : "否";
}

async function runInit(options) {
  const target = options.positionals[0] || ".";
  const projectPath = path.resolve(process.cwd(), target);
  const configPath = path.resolve(process.cwd(), options.flags.configOut || path.join(projectPath, "harmonyos-radar.config.json"));
  const baselinePath = path.resolve(process.cwd(), options.flags.baselineOut || path.join(projectPath, "harmonyos-radar-baseline.json"));
  const ciTargets = resolveCiTargets(projectPath, options.flags.ci, configPath, baselinePath);
  const force = Boolean(options.flags.force);

  for (const file of [configPath, baselinePath, ...ciTargets.map((target) => target.path)]) {
    await ensureWritable(file, force);
  }

  const configTemplate = defaultConfigTemplate();
  await fs.writeFile(configPath, `${JSON.stringify(configTemplate, null, 2)}\n`, "utf-8");

  const scan = await scanProject(projectPath, {
    maxFiles: Number(options.flags.maxFiles || 5000)
  });
  const findings = evaluateRules(scan);
  const baselineReport = {
    tool: "harmonyos-radar",
    version: VERSION,
    generatedAt: new Date().toISOString(),
    projectPath,
    summary: summarize(findings),
    scan,
    findings
  };
  await fs.writeFile(baselinePath, toJson(baselineReport), "utf-8");

  const ciFiles = [];
  for (const target of ciTargets) {
    await fs.writeFile(target.path, target.content, "utf-8");
    ciFiles.push({ provider: target.provider, path: target.path });
  }

  output({
    ok: true,
    projectPath,
    configPath,
    baselinePath,
    ciFiles,
    baselineFindings: findings.length,
    maxSeverity: baselineReport.summary.maxSeverity,
    overwritten: force
  }, options);
}

async function runVerify(options) {
  const target = options.positionals[0];
  if (!target) throw new Error("verify requires <projectPath>");

  const projectPath = path.resolve(process.cwd(), target);
  const configPath = path.resolve(process.cwd(), options.flags.config || path.join(projectPath, "harmonyos-radar.config.json"));
  const baselinePath = path.resolve(process.cwd(), options.flags.baseline || path.join(projectPath, "harmonyos-radar-baseline.json"));
  const checks = [];
  const recommendations = [];

  const ruleCount = listRules().length;
  addCheck(checks, "cli.available", ruleCount > 0 ? "pass" : "fail", "CLI and rule library are available", {
    version: VERSION,
    ruleCount
  });
  verifySourceCoverageGate(checks, recommendations);

  let config = null;
  try {
    config = await loadConfig(configPath);
    addCheck(checks, "config.valid", "pass", "Config exists and passed validation", { path: configPath });
    verifyLockfileGateConfig(config, checks, recommendations);
  } catch (error) {
    addCheck(checks, "config.valid", "fail", "Config is missing or invalid", {
      path: configPath,
      error: error.message
    });
    recommendations.push("Run harmonyos-radar init <projectPath> --force, or pass --config with a valid project config file.");
  }

  let baselineReport = null;
  try {
    baselineReport = await loadBaselineReport(baselinePath);
    addCheck(checks, "baseline.valid", "pass", "Baseline exists and contains scan evidence", {
      path: baselinePath,
      findings: baselineReport.findings.length
    });
  } catch (error) {
    addCheck(checks, "baseline.valid", "fail", "Baseline is missing or invalid", {
      path: baselinePath,
      error: error.message
    });
    recommendations.push("Run harmonyos-radar init <projectPath> --force to regenerate a real baseline from the current project.");
  }

  if (config && baselineReport) {
    try {
      const scan = await scanProject(projectPath, {
        maxFiles: Number(options.flags.maxFiles || 5000)
      });
      const configured = applyConfig(evaluateRules(scan), config);
      const baseline = await applyBaseline(configured.findings, baselinePath);
      if (baseline.newFindings === 0) {
        addCheck(checks, "scan.baseline_clean", "pass", "Current scan has no new findings against baseline", baseline);
      } else {
        addCheck(checks, "scan.baseline_clean", "fail", "Current scan has new findings against baseline", baseline);
        recommendations.push("Review new findings, fix them, or intentionally refresh the baseline after team approval.");
      }

      const generatedReferences = findGeneratedReferences(scan, configured.findings);
      if (generatedReferences.length === 0) {
        addCheck(checks, "scan.generated_files_ignored", "pass", "Generated radar files do not pollute scan evidence");
      } else {
        addCheck(checks, "scan.generated_files_ignored", "fail", "Generated radar files appeared in scan evidence", {
          files: generatedReferences
        });
        recommendations.push("Keep scanner generated-file ignore rules in sync before committing radar outputs.");
      }
    } catch (error) {
      addCheck(checks, "scan.baseline_clean", "fail", "Scan with config and baseline failed", { error: error.message });
      recommendations.push("Fix the scan failure before relying on CI gating.");
    }
  } else {
    addCheck(checks, "scan.baseline_clean", "fail", "Scan was skipped because config or baseline is invalid");
  }

  await verifyWorkflow(projectPath, configPath, baselinePath, "github", checks, recommendations);
  await verifyWorkflow(projectPath, configPath, baselinePath, "gitee", checks, recommendations);

  const summary = summarizeChecks(checks);
  const payload = {
    ok: summary.failed === 0,
    projectPath,
    configPath,
    baselinePath,
    summary,
    checks,
    recommendations: Array.from(new Set(recommendations))
  };
  output(payload, options);
  if (!payload.ok) process.exitCode = 2;
}

async function runToolchain(options) {
  const target = options.positionals[0];
  if (!target) throw new Error("toolchain requires <projectPath>");

  const projectPath = path.resolve(process.cwd(), target);
  const report = await buildToolchainReport(projectPath, {
    hvigor: options.flags.hvigor || null,
    hdc: options.flags.hdc || null,
    nodeHome: options.flags.nodeHome || null,
    devecoSdkHome: options.flags.devecoSdkHome || null,
    task: options.flags.task || null,
    install: options.flags.install || null,
    launchBundle: options.flags.launchBundle || null,
    launchAbility: options.flags.launchAbility || null,
    permissionEvidence: options.flags.permissionEvidence || null,
    requireBuild: Boolean(options.flags.requireBuild),
    requireHvigor: Boolean(options.flags.requireHvigor),
    requireDevice: Boolean(options.flags.requireDevice),
    requireSigning: Boolean(options.flags.requireSigning),
    requirePrivacyProfile: Boolean(options.flags.requirePrivacyProfile),
    requireInstall: Boolean(options.flags.requireInstall),
    requireLaunch: Boolean(options.flags.requireLaunch),
    requirePermissionEvidence: Boolean(options.flags.requirePermissionEvidence),
    probeDeviceShell: Boolean(options.flags.probeDeviceShell),
    timeoutMs: options.flags.timeoutMs || null
  });
  output(report, options);
  if (!report.ok) process.exitCode = 2;
}

async function ensureWritable(file, force) {
  const exists = await fs.stat(file).then(() => true).catch(() => false);
  if (exists && !force) throw new Error(`refusing to overwrite existing file: ${file}`);
  await fs.mkdir(path.dirname(file), { recursive: true });
}

function defaultConfigTemplate() {
  return {
    failOn: "high",
    rules: {
      "dependency.sdk_matrix_risk": {
        enabled: true
      },
      "config.build_profile_signing": {
        severity: "high"
      },
      "dependency.lockfile_coverage": {
        severity: "high"
      },
      "dependency.lockfile_consistency": {
        severity: "high"
      }
    }
  };
}

function resolveCiTargets(projectPath, ciFlag, configPath, baselinePath) {
  if (!ciFlag) return [];
  const providers = parseCiProviders(ciFlag);
  const configRel = relativeProjectFile(projectPath, configPath, "config");
  const baselineRel = relativeProjectFile(projectPath, baselinePath, "baseline");
  return providers.map((provider) => {
    if (provider === "github") {
      return {
        provider,
        path: path.join(projectPath, ".github", "workflows", "harmonyos-radar.yml"),
        content: renderGithubWorkflow(configRel, baselineRel)
      };
    }
    return {
      provider,
      path: path.join(projectPath, ".workflow", "harmonyos-radar.yml"),
      content: renderGiteeWorkflow(configRel, baselineRel)
    };
  });
}

function parseCiProviders(ciFlag) {
  if (ciFlag === "all") return ["github", "gitee"];
  if (ciFlag === "github" || ciFlag === "gitee") return [ciFlag];
  throw new Error(`unsupported ci provider: ${ciFlag}`);
}

function relativeProjectFile(projectPath, filePath, label) {
  const relative = path.relative(projectPath, filePath);
  if (!relative || relative.startsWith("..") || path.isAbsolute(relative)) {
    throw new Error(`CI workflow requires ${label} file inside project: ${filePath}`);
  }
  return relative.replace(/\\/g, "/");
}

function renderGithubWorkflow(configRel, baselineRel) {
  const commands = workflowCommands(configRel, baselineRel);
  return `name: HarmonyOS Radar

on:
  pull_request:
  push:
    branches:
      - main
      - master

permissions:
  contents: read
  security-events: write

jobs:
  scan:
    name: Scan migration and submission risks
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v6
      - uses: actions/setup-node@v4
        with:
          node-version: '20'
      - name: Run HarmonyOS Radar
        run: |
          ${commands.join("\n          ")}
      - name: Upload reports
        if: always()
        uses: actions/upload-artifact@v4
        with:
          name: harmonyos-radar-reports
          path: |
            harmonyos-source-coverage.json
            harmonyos-radar-report.json
            harmonyos-action-plan.md
            harmonyos-radar.sarif
      - name: Upload SARIF
        if: always()
        uses: github/codeql-action/upload-sarif@v3
        with:
          sarif_file: harmonyos-radar.sarif
`;
}

function renderGiteeWorkflow(configRel, baselineRel) {
  const commands = workflowCommands(configRel, baselineRel);
  return `name: harmonyos-radar
displayName: HarmonyOS Radar

triggers:
  push:
    - matchType: PRECISE
      branch: master
    - matchType: PRECISE
      branch: main

stages:
  - stage:
      name: harmonyos-radar-stage
      displayName: HarmonyOS Radar
      failFast: false
      steps:
        - step: shell@agent
          name: harmonyos_radar_scan
          displayName: Run HarmonyOS Radar
          script:
            |
              ${commands.join("\n              ")}
`;
}

function workflowCommands(configRel, baselineRel) {
  return [
    sourceCoverageWorkflowCommand(),
    workflowCommand(configRel, baselineRel, "json", "harmonyos-radar-report.json", false),
    workflowCommand(configRel, baselineRel, "action-plan", "harmonyos-action-plan.md", false),
    workflowCommand(configRel, baselineRel, "sarif", "harmonyos-radar.sarif", true)
  ];
}

function sourceCoverageWorkflowCommand() {
  return [
    `npx --yes harmonyos-migration-radar@${VERSION}`,
    "sources coverage",
    "--json",
    "--fail-on-gaps",
    `--out ${SOURCE_COVERAGE_REPORT}`
  ].join(" ");
}

function workflowCommand(configRel, baselineRel, format, outFile, failOn) {
  const parts = [
    `npx --yes harmonyos-migration-radar@${VERSION}`,
    "scan .",
    `--config ${shellArg(configRel)}`,
    `--baseline ${shellArg(baselineRel)}`,
    `--format ${format}`,
    `--out ${shellArg(outFile)}`
  ];
  if (failOn) parts.push("--fail-on high");
  return parts.join(" ");
}

function shellArg(value) {
  const text = String(value);
  if (/^[A-Za-z0-9_./:@-]+$/.test(text)) return text;
  return `'${text.replace(/'/g, "'\"'\"'")}'`;
}

async function runExplain(options) {
  const ruleId = options.positionals[0];
  if (!ruleId) throw new Error("explain requires <ruleId>");
  const rule = getRule(ruleId);
  if (!rule) throw new Error(`unknown rule: ${ruleId}`);
  const format = options.flags.format || (options.flags.json ? "json" : "markdown");
  const content = renderExplain({ rule }, format);
  if (options.flags.out) {
    await fs.writeFile(path.resolve(process.cwd(), options.flags.out), content, "utf-8");
  } else {
    writeStdout(content);
    if (!content.endsWith("\n")) writeStdout("\n");
  }
}

function renderExplain(payload, format) {
  if (format === "json") return `${JSON.stringify(payload, null, 2)}\n`;
  if (format === "markdown") return renderExplainMarkdown(payload.rule);
  throw new Error(`unsupported explain format: ${format}`);
}

function renderExplainMarkdown(rule) {
  const lines = [];
  lines.push(`# ${rule.id}`);
  lines.push("");
  lines.push(`- 标题：${rule.title}`);
  lines.push(`- 严重级别：${rule.severity}`);
  lines.push(`- 领域：${rule.area}`);
  lines.push(`- 影响面：${formatImpact(rule.impact)}`);
  lines.push(`- 来源等级：${rule.sourceSummary.decisionGrade} / ${rule.sourceSummary.strongestEvidence}`);
  lines.push("");
  lines.push("## 原因");
  lines.push("");
  lines.push(rule.reason || "未提供。");
  lines.push("");
  lines.push("## 建议");
  lines.push("");
  lines.push(rule.recommendation || "未提供。");
  lines.push("");
  lines.push("## 修复口径");
  lines.push("");
  lines.push(`- 负责人：${rule.remediation.owner}`);
  lines.push("- 检查项：");
  rule.remediation.checklist.forEach((item) => lines.push(`  - ${item}`));
  lines.push("- 验收口径：");
  rule.remediation.acceptance.forEach((item) => lines.push(`  - ${item}`));
  lines.push("");
  lines.push("## 来源");
  lines.push("");
  lines.push(`- sourceRefs：${rule.sourceRefs.join("、")}`);
  lines.push(`- 来源类型：${Object.entries(rule.sourceSummary.types).map(([type, count]) => `${type}=${count}`).join("、")}`);
  lines.push(`- 证据强度：${rule.sourceSummary.evidenceStrengths.join("、")}`);
  rule.sources.forEach((source, index) => {
    lines.push(`${index + 1}. ${source.id}：${source.title}（${source.type} / ${source.evidenceStrength}，复核 ${source.reviewedAt}）`);
    lines.push(`   - 用途：${source.use}`);
    lines.push(`   - 链接：${source.url}`);
  });
  lines.push("");
  lines.push("## 规则边界");
  lines.push("");
  lines.push(`- evidenceKinds：${rule.evidenceKinds.length > 0 ? rule.evidenceKinds.join("、") : "无"}`);
  lines.push(`- customEvidence：${rule.hasCustomEvidence ? "是" : "否"}`);
  lines.push(`- properties：${Object.keys(rule.properties || {}).length > 0 ? JSON.stringify(rule.properties) : "无"}`);
  lines.push("");
  return `${lines.join("\n")}\n`;
}

function formatImpact(impact = {}) {
  const labels = [];
  if (impact.migration) labels.push("迁移");
  if (impact.submission) labels.push("上架");
  if (impact.deviceTesting) labels.push("真机测试");
  return labels.join("、") || "未声明";
}

async function runMaterials(options) {
  const target = options.positionals[0];
  if (!target) throw new Error("materials requires <projectPath>");
  const projectPath = path.resolve(process.cwd(), target);
  if (options.flags.bundleOut && options.flags.out) {
    throw new Error("materials --bundle-out cannot be used with --out");
  }
  if (options.flags.bundleOut && options.flags.taskOwnersTemplate) {
    throw new Error("materials --bundle-out cannot be used with --task-owners-template");
  }
  if (options.flags.bundleOut && options.flags.flutterTaskOwnersTemplate) {
    throw new Error("materials --bundle-out cannot be used with --flutter-task-owners-template");
  }
  if (options.flags.bundleOut && options.flags.flutterTaskEvidenceTemplate) {
    throw new Error("materials --bundle-out cannot be used with --flutter-task-evidence-template");
  }
  if (options.flags.bundleOut && options.flags.flutterApiSurfaceReviewTemplate) {
    throw new Error("materials --bundle-out cannot be used with --flutter-api-surface-review-template");
  }
  if (options.flags.bundleOut && options.flags.reactNativeTaskOwnersTemplate) {
    throw new Error("materials --bundle-out cannot be used with --react-native-task-owners-template");
  }
  if (options.flags.bundleOut && options.flags.reactNativeTaskEvidenceTemplate) {
    throw new Error("materials --bundle-out cannot be used with --react-native-task-evidence-template");
  }
  if (options.flags.bundleOut && options.flags.taskEvidenceTemplate) {
    throw new Error("materials --bundle-out cannot be used with --task-evidence-template");
  }
  if (options.flags.bundleOut && options.flags.buildLogTaskOwnersTemplate) {
    throw new Error("materials --bundle-out cannot be used with --build-log-task-owners-template");
  }
  if (options.flags.bundleOut && options.flags.buildLogTaskEvidenceTemplate) {
    throw new Error("materials --bundle-out cannot be used with --build-log-task-evidence-template");
  }
  if (options.flags.buildLogTaskOwnersTemplate && options.flags.buildLogTaskOwners) {
    throw new Error("materials --build-log-task-owners-template cannot be used with --build-log-task-owners");
  }
  if (options.flags.buildLogTaskEvidenceTemplate && options.flags.buildLogTaskEvidence) {
    throw new Error("materials --build-log-task-evidence-template cannot be used with --build-log-task-evidence");
  }
  if (options.flags.flutterTaskOwnersTemplate && options.flags.flutterTaskOwners) {
    throw new Error("materials --flutter-task-owners-template cannot be used with --flutter-task-owners");
  }
  if (options.flags.flutterTaskEvidenceTemplate && options.flags.flutterTaskEvidence) {
    throw new Error("materials --flutter-task-evidence-template cannot be used with --flutter-task-evidence");
  }
  if (options.flags.flutterApiSurfaceReviewTemplate && options.flags.flutterApiSurfaceReview) {
    throw new Error("materials --flutter-api-surface-review-template cannot be used with --flutter-api-surface-review");
  }
  if (options.flags.bundleOut && options.flags.arktsPermissionGapOwnersTemplate) {
    throw new Error("materials --bundle-out cannot be used with --arkts-permission-gap-owners-template");
  }
  if (options.flags.bundleOut && options.flags.arktsPermissionGapEvidenceTemplate) {
    throw new Error("materials --bundle-out cannot be used with --arkts-permission-gap-evidence-template");
  }
  if (options.flags.arktsPermissionGapOwnersTemplate && options.flags.arktsPermissionGapOwners) {
    throw new Error("materials --arkts-permission-gap-owners-template cannot be used with --arkts-permission-gap-owners");
  }
  if (options.flags.arktsPermissionGapEvidenceTemplate && options.flags.arktsPermissionGapEvidence) {
    throw new Error("materials --arkts-permission-gap-evidence-template cannot be used with --arkts-permission-gap-evidence");
  }
  if (options.flags.reactNativeTaskOwnersTemplate && options.flags.reactNativeTaskOwners) {
    throw new Error("materials --react-native-task-owners-template cannot be used with --react-native-task-owners");
  }
  if (options.flags.reactNativeTaskEvidenceTemplate && options.flags.reactNativeTaskEvidence) {
    throw new Error("materials --react-native-task-evidence-template cannot be used with --react-native-task-evidence");
  }
  if (options.flags.taskOwnersTemplate && options.flags.taskOwners) {
    throw new Error("materials --task-owners-template cannot be used with --task-owners");
  }
  if (options.flags.taskEvidenceTemplate && options.flags.taskEvidence) {
    throw new Error("materials --task-evidence-template cannot be used with --task-evidence");
  }
  if (options.flags.taskOwnersTemplate && options.flags.taskEvidenceTemplate) {
    throw new Error("materials --task-owners-template cannot be used with --task-evidence-template");
  }
  const templateFlags = [
    options.flags.buildLogTaskOwnersTemplate,
    options.flags.buildLogTaskEvidenceTemplate,
    options.flags.flutterTaskOwnersTemplate,
    options.flags.flutterTaskEvidenceTemplate,
    options.flags.flutterApiSurfaceReviewTemplate,
    options.flags.arktsPermissionGapOwnersTemplate,
    options.flags.arktsPermissionGapEvidenceTemplate,
    options.flags.reactNativeTaskOwnersTemplate,
    options.flags.reactNativeTaskEvidenceTemplate,
    options.flags.taskOwnersTemplate,
    options.flags.taskEvidenceTemplate
  ].filter(Boolean).length;
  if (templateFlags > 1) {
    throw new Error("materials can generate only one template per command");
  }
  const scan = await scanProject(projectPath, {
    maxFiles: Number(options.flags.maxFiles || 5000)
  });
  const buildLogTaskOwnersPath = options.flags.buildLogTaskOwners
    ? path.resolve(process.cwd(), options.flags.buildLogTaskOwners)
    : null;
  const buildLogTaskEvidencePath = options.flags.buildLogTaskEvidence
    ? path.resolve(process.cwd(), options.flags.buildLogTaskEvidence)
    : null;
  const flutterTaskOwnersPath = options.flags.flutterTaskOwners
    ? path.resolve(process.cwd(), options.flags.flutterTaskOwners)
    : null;
  const flutterTaskEvidencePath = options.flags.flutterTaskEvidence
    ? path.resolve(process.cwd(), options.flags.flutterTaskEvidence)
    : null;
  const flutterApiSurfaceReviewPath = options.flags.flutterApiSurfaceReview
    ? path.resolve(process.cwd(), options.flags.flutterApiSurfaceReview)
    : null;
  const arktsPermissionGapOwnersPath = options.flags.arktsPermissionGapOwners
    ? path.resolve(process.cwd(), options.flags.arktsPermissionGapOwners)
    : null;
  const arktsPermissionGapEvidencePath = options.flags.arktsPermissionGapEvidence
    ? path.resolve(process.cwd(), options.flags.arktsPermissionGapEvidence)
    : null;
  const reactNativeTaskOwnersPath = options.flags.reactNativeTaskOwners
    ? path.resolve(process.cwd(), options.flags.reactNativeTaskOwners)
    : null;
  const reactNativeTaskEvidencePath = options.flags.reactNativeTaskEvidence
    ? path.resolve(process.cwd(), options.flags.reactNativeTaskEvidence)
    : null;
  const taskOwnersPath = options.flags.taskOwners
    ? path.resolve(process.cwd(), options.flags.taskOwners)
    : null;
  const taskEvidencePath = options.flags.taskEvidence
    ? path.resolve(process.cwd(), options.flags.taskEvidence)
    : null;
  const devecoBuildLogTaskOwners = buildLogTaskOwnersPath
    ? await loadDevEcoBuildLogTaskOwners(buildLogTaskOwnersPath, { expectedProjectPath: projectPath })
    : null;
  const devecoBuildLogTaskEvidence = buildLogTaskEvidencePath
    ? await loadDevEcoBuildLogTaskEvidence(buildLogTaskEvidencePath, { expectedProjectPath: projectPath })
    : null;
  const flutterTaskOwners = flutterTaskOwnersPath
    ? await loadFlutterTaskOwners(flutterTaskOwnersPath, { expectedProjectPath: projectPath })
    : null;
  const flutterTaskEvidence = flutterTaskEvidencePath
    ? await loadFlutterTaskEvidence(flutterTaskEvidencePath, { expectedProjectPath: projectPath })
    : null;
  const flutterApiSurfaceReview = flutterApiSurfaceReviewPath
    ? await loadFlutterApiSurfaceReview(flutterApiSurfaceReviewPath, { expectedProjectPath: projectPath })
    : null;
  const arktsPermissionGapOwners = arktsPermissionGapOwnersPath
    ? await loadArktsPermissionGapOwners(arktsPermissionGapOwnersPath, { expectedProjectPath: projectPath })
    : null;
  const arktsPermissionGapEvidence = arktsPermissionGapEvidencePath
    ? await loadArktsPermissionGapEvidence(arktsPermissionGapEvidencePath, { expectedProjectPath: projectPath })
    : null;
  const reactNativeTaskOwners = reactNativeTaskOwnersPath
    ? await loadReactNativeTaskOwners(reactNativeTaskOwnersPath, { expectedProjectPath: projectPath })
    : null;
  const reactNativeTaskEvidence = reactNativeTaskEvidencePath
    ? await loadReactNativeTaskEvidence(reactNativeTaskEvidencePath, { expectedProjectPath: projectPath })
    : null;
  const androidValidationTaskOwners = taskOwnersPath
    ? await loadAndroidValidationTaskOwners(taskOwnersPath, { expectedProjectPath: projectPath })
    : null;
  const androidValidationTaskEvidence = taskEvidencePath
    ? await loadAndroidValidationTaskEvidence(taskEvidencePath, { expectedProjectPath: projectPath })
    : null;
  const report = buildMaterialsReport({
    tool: "harmonyos-radar",
    version: VERSION,
    generatedAt: new Date().toISOString(),
    projectPath,
    scan,
    devecoBuildLogTaskOwners,
    devecoBuildLogTaskOwnersPath: buildLogTaskOwnersPath,
    devecoBuildLogTaskEvidence,
    devecoBuildLogTaskEvidencePath: buildLogTaskEvidencePath,
    flutterTaskOwners,
    flutterTaskOwnersPath,
    flutterTaskEvidence,
    flutterTaskEvidencePath,
    flutterApiSurfaceReview,
    flutterApiSurfaceReviewPath,
    arktsPermissionGapOwners,
    arktsPermissionGapOwnersPath,
    arktsPermissionGapEvidence,
    arktsPermissionGapEvidencePath,
    reactNativeTaskOwners,
    reactNativeTaskOwnersPath,
    reactNativeTaskEvidence,
    reactNativeTaskEvidencePath,
    androidValidationTaskOwners,
    androidValidationTaskOwnersPath: taskOwnersPath,
    androidValidationTaskEvidence,
    androidValidationTaskEvidencePath: taskEvidencePath,
    failOnBuildLogTaskOwnerGaps: Boolean(options.flags.failOnBuildLogTaskOwnerGaps),
    failOnBuildLogTaskEvidenceGaps: Boolean(options.flags.failOnBuildLogTaskEvidenceGaps),
    failOnBuildLogTaskReadinessGaps: Boolean(options.flags.failOnBuildLogTaskReadinessGaps),
    failOnFlutterTaskOwnerGaps: Boolean(options.flags.failOnFlutterTaskOwnerGaps),
    failOnFlutterTaskEvidenceGaps: Boolean(options.flags.failOnFlutterTaskEvidenceGaps),
    failOnFlutterTaskReadinessGaps: Boolean(options.flags.failOnFlutterTaskReadinessGaps),
    failOnFlutterApiSurfaceReviewGaps: Boolean(options.flags.failOnFlutterApiSurfaceReviewGaps),
    failOnArktsPermissionGapOwnerGaps: Boolean(options.flags.failOnArktsPermissionGapOwnerGaps),
    failOnArktsPermissionGapEvidenceGaps: Boolean(options.flags.failOnArktsPermissionGapEvidenceGaps),
    failOnReactNativeTaskOwnerGaps: Boolean(options.flags.failOnReactNativeTaskOwnerGaps),
    failOnReactNativeTaskEvidenceGaps: Boolean(options.flags.failOnReactNativeTaskEvidenceGaps),
    failOnReactNativeTaskReadinessGaps: Boolean(options.flags.failOnReactNativeTaskReadinessGaps),
    failOnTaskOwnerGaps: Boolean(options.flags.failOnTaskOwnerGaps),
    failOnTaskEvidenceGaps: Boolean(options.flags.failOnTaskEvidenceGaps),
    failOnTaskReadinessGaps: Boolean(options.flags.failOnTaskReadinessGaps)
  });
  if (options.flags.buildLogTaskOwnersTemplate) {
    const template = buildDevEcoBuildLogTaskOwnersTemplate(report);
    const content = `${JSON.stringify(template, null, 2)}\n`;
    if (options.flags.out) {
      await fs.writeFile(path.resolve(process.cwd(), options.flags.out), content, "utf-8");
    } else {
      writeStdout(content);
    }
    return;
  }
  if (options.flags.buildLogTaskEvidenceTemplate) {
    const template = buildDevEcoBuildLogTaskEvidenceTemplate(report);
    const content = `${JSON.stringify(template, null, 2)}\n`;
    if (options.flags.out) {
      await fs.writeFile(path.resolve(process.cwd(), options.flags.out), content, "utf-8");
    } else {
      writeStdout(content);
    }
    return;
  }
  if (options.flags.flutterTaskOwnersTemplate) {
    const template = buildFlutterTaskOwnersTemplate(report);
    const content = `${JSON.stringify(template, null, 2)}\n`;
    if (options.flags.out) {
      await fs.writeFile(path.resolve(process.cwd(), options.flags.out), content, "utf-8");
    } else {
      writeStdout(content);
    }
    return;
  }
  if (options.flags.flutterTaskEvidenceTemplate) {
    const template = buildFlutterTaskEvidenceTemplate(report);
    const content = `${JSON.stringify(template, null, 2)}\n`;
    if (options.flags.out) {
      await fs.writeFile(path.resolve(process.cwd(), options.flags.out), content, "utf-8");
    } else {
      writeStdout(content);
    }
    return;
  }
  if (options.flags.flutterApiSurfaceReviewTemplate) {
    const template = buildFlutterApiSurfaceReviewTemplate(report);
    const content = `${JSON.stringify(template, null, 2)}\n`;
    if (options.flags.out) {
      await fs.writeFile(path.resolve(process.cwd(), options.flags.out), content, "utf-8");
    } else {
      writeStdout(content);
    }
    return;
  }
  if (options.flags.arktsPermissionGapOwnersTemplate) {
    const template = buildArktsPermissionGapOwnersTemplate(report);
    const content = `${JSON.stringify(template, null, 2)}\n`;
    if (options.flags.out) {
      await fs.writeFile(path.resolve(process.cwd(), options.flags.out), content, "utf-8");
    } else {
      writeStdout(content);
    }
    return;
  }
  if (options.flags.arktsPermissionGapEvidenceTemplate) {
    const template = buildArktsPermissionGapEvidenceTemplate(report);
    const content = `${JSON.stringify(template, null, 2)}\n`;
    if (options.flags.out) {
      await fs.writeFile(path.resolve(process.cwd(), options.flags.out), content, "utf-8");
    } else {
      writeStdout(content);
    }
    return;
  }
  if (options.flags.reactNativeTaskOwnersTemplate) {
    const template = buildReactNativeTaskOwnersTemplate(report);
    const content = `${JSON.stringify(template, null, 2)}\n`;
    if (options.flags.out) {
      await fs.writeFile(path.resolve(process.cwd(), options.flags.out), content, "utf-8");
    } else {
      writeStdout(content);
    }
    return;
  }
  if (options.flags.reactNativeTaskEvidenceTemplate) {
    const template = buildReactNativeTaskEvidenceTemplate(report);
    const content = `${JSON.stringify(template, null, 2)}\n`;
    if (options.flags.out) {
      await fs.writeFile(path.resolve(process.cwd(), options.flags.out), content, "utf-8");
    } else {
      writeStdout(content);
    }
    return;
  }
  if (options.flags.taskOwnersTemplate) {
    const template = buildAndroidValidationTaskOwnersTemplate(report);
    const content = `${JSON.stringify(template, null, 2)}\n`;
    if (options.flags.out) {
      await fs.writeFile(path.resolve(process.cwd(), options.flags.out), content, "utf-8");
    } else {
      writeStdout(content);
    }
    return;
  }
  if (options.flags.taskEvidenceTemplate) {
    const template = buildAndroidValidationTaskEvidenceTemplate(report);
    const content = `${JSON.stringify(template, null, 2)}\n`;
    if (options.flags.out) {
      await fs.writeFile(path.resolve(process.cwd(), options.flags.out), content, "utf-8");
    } else {
      writeStdout(content);
    }
    return;
  }
  if (options.flags.bundleOut) {
    await writeMaterialsBundle(report, path.resolve(process.cwd(), options.flags.bundleOut), {
      force: Boolean(options.flags.force)
    });
    if (!androidValidationMaterialsGatesOk(report)) process.exitCode = 2;
    return;
  }
  const format = options.flags.format || (options.flags.json ? "json" : "markdown");
  const content = renderMaterials(report, format);
  if (options.flags.out) {
    await fs.writeFile(path.resolve(process.cwd(), options.flags.out), content, "utf-8");
  } else {
    writeStdout(content);
    if (!content.endsWith("\n")) writeStdout("\n");
  }
  if (!androidValidationMaterialsGatesOk(report)) process.exitCode = 2;
}

function androidValidationMaterialsGatesOk(report) {
  return report.devecoBuildLogTaskOwnerGate.ok &&
    report.devecoBuildLogTaskEvidenceGate.ok &&
    report.devecoBuildLogTaskReadinessGate.ok &&
    report.flutterApiSurfaceReviewGate.ok &&
    report.flutterTaskOwnerGate.ok &&
    report.flutterTaskEvidenceGate.ok &&
    report.flutterTaskReadinessGate.ok &&
    report.arktsPermissionGapOwnerGate.ok &&
    report.arktsPermissionGapEvidenceGate.ok &&
    report.reactNativeTaskOwnerGate.ok &&
    report.reactNativeTaskEvidenceGate.ok &&
    report.reactNativeTaskReadinessGate.ok &&
    report.androidValidationTaskOwnerGate.ok &&
    report.androidValidationTaskEvidenceGate.ok &&
    report.androidValidationTaskReadinessGate.ok;
}

async function runScan(options) {
  const target = options.positionals[0];
  if (!target) throw new Error("scan requires <projectPath>");
  const projectPath = path.resolve(process.cwd(), target);
  const config = options.flags.config
    ? await loadConfig(path.resolve(process.cwd(), options.flags.config))
    : null;
  const scan = await scanProject(projectPath, {
    maxFiles: Number(options.flags.maxFiles || 5000)
  });
  const rawFindings = evaluateRules(scan);
  const configured = applyConfig(rawFindings, config);
  const findings = configured.findings;
  const baseline = options.flags.baseline
    ? await applyBaseline(findings, path.resolve(process.cwd(), options.flags.baseline))
    : null;
  const failOn = options.flags.failOn || config?.data.failOn || null;
  const report = {
    tool: "harmonyos-radar",
    version: VERSION,
    generatedAt: new Date().toISOString(),
    projectPath,
    summary: summarize(findings),
    scan,
    findings
  };
  if (config) report.config = configured.summary;
  if (baseline) report.baseline = baseline;

  const format = options.flags.format || (options.flags.json ? "json" : "markdown");
  const content = renderReport(report, format);
  if (options.flags.out) {
    await fs.writeFile(path.resolve(process.cwd(), options.flags.out), content, "utf-8");
  } else {
    writeStdout(content);
    if (!content.endsWith("\n")) writeStdout("\n");
  }

  if (failOn) {
    const threshold = severityRank(failOn);
    const failCandidates = baseline
      ? findings.filter((finding) => finding.baselineStatus !== "existing")
      : findings;
    const hasFailure = failCandidates.some((finding) => severityRank(finding.severity) >= threshold);
    if (hasFailure) process.exitCode = 2;
  }
}

async function loadConfig(configPath) {
  const content = await fs.readFile(configPath, "utf-8");
  const data = parseJsonLike(content);
  validateConfig(data, configPath);
  return { path: configPath, data };
}

async function loadBaselineReport(baselinePath) {
  const content = await fs.readFile(baselinePath, "utf-8");
  let report;
  try {
    report = JSON.parse(content);
  } catch (error) {
    throw new Error(`invalid baseline JSON: ${error.message}`);
  }
  if (!report || typeof report !== "object" || Array.isArray(report)) {
    throw new Error("invalid baseline: expected report object");
  }
  if (!Array.isArray(report.findings)) {
    throw new Error("invalid baseline: findings must be an array");
  }
  if (!report.summary || typeof report.summary !== "object" || Array.isArray(report.summary)) {
    throw new Error("invalid baseline: summary is required");
  }
  if (!report.scan || typeof report.scan !== "object" || Array.isArray(report.scan)) {
    throw new Error("invalid baseline: scan evidence is required");
  }
  return report;
}

function validateConfig(config, configPath) {
  if (!config || typeof config !== "object" || Array.isArray(config)) {
    throw new Error(`invalid config: ${configPath}`);
  }
  if (config.failOn && !severityRank(config.failOn)) {
    throw new Error(`invalid config failOn: ${config.failOn}`);
  }
  const rules = config.rules || {};
  if (typeof rules !== "object" || Array.isArray(rules)) {
    throw new Error("invalid config rules: expected object");
  }
  for (const [ruleId, ruleConfig] of Object.entries(rules)) {
    if (!getRule(ruleId)) throw new Error(`unknown config rule: ${ruleId}`);
    if (!ruleConfig || typeof ruleConfig !== "object" || Array.isArray(ruleConfig)) {
      throw new Error(`invalid config for rule: ${ruleId}`);
    }
    if (ruleConfig.severity && !severityRank(ruleConfig.severity)) {
      throw new Error(`invalid severity for rule ${ruleId}: ${ruleConfig.severity}`);
    }
    if (ruleConfig.enabled !== undefined && typeof ruleConfig.enabled !== "boolean") {
      throw new Error(`invalid enabled for rule ${ruleId}: expected boolean`);
    }
  }
}

function applyConfig(findings, config) {
  if (!config) return { findings, summary: null };
  const ruleConfig = config.data.rules || {};
  const disabledRules = [];
  const severityOverrides = {};
  const output = [];

  for (const finding of findings) {
    const override = ruleConfig[finding.ruleId];
    if (override?.enabled === false) {
      if (!disabledRules.includes(finding.ruleId)) disabledRules.push(finding.ruleId);
      continue;
    }
    if (override?.severity && override.severity !== finding.severity) {
      severityOverrides[finding.ruleId] = {
        from: finding.severity,
        to: override.severity
      };
      output.push({
        ...finding,
        originalSeverity: finding.severity,
        severity: override.severity,
        properties: {
          ...(finding.properties || {}),
          originalSeverity: finding.severity,
          severityOverride: true
        }
      });
      continue;
    }
    output.push(finding);
  }

  return {
    findings: output,
    summary: {
      path: config.path,
      failOn: config.data.failOn || null,
      disabledRules,
      severityOverrides
    }
  };
}

function verifyLockfileGateConfig(config, checks, recommendations) {
  const result = lockfileGateStatus(config?.data || {});
  if (result.ok) {
    addCheck(checks, "config.lockfile_gate", "pass", "Dependency lockfile rules are configured as CI high gates", {
      rules: result.rules
    });
    return;
  }
  addCheck(checks, "config.lockfile_gate", "fail", "Dependency lockfile rules are not configured as CI high gates", {
    missing: result.missing,
    disabled: result.disabled,
    weakSeverity: result.weakSeverity
  });
  recommendations.push("Restore lockfile CI gates in harmonyos-radar.config.json: dependency.lockfile_coverage and dependency.lockfile_consistency should be enabled with severity high.");
}

function verifySourceCoverageGate(checks, recommendations) {
  const coverage = sourceCoverage();
  const details = {
    totalSources: coverage.summary.totalSources,
    totalRules: coverage.summary.totalRules,
    fieldFeedbackSourceCount: coverage.summary.fieldFeedbackSourceCount,
    rulesWithoutOfficial: coverage.summary.rulesWithoutOfficial,
    rulesWithoutFieldFeedback: coverage.summary.rulesWithoutFieldFeedback,
    researchTaskCount: coverage.researchTasks.length,
    failedChecks: coverage.gate.failedChecks
  };
  if (coverage.gate.ok) {
    addCheck(checks, "sources.coverage_gate", "pass", "Rule source coverage gate passed", details);
    return;
  }
  addCheck(checks, "sources.coverage_gate", "fail", "Rule source coverage gate has evidence gaps", details);
  recommendations.push("Run harmonyos-radar sources coverage --json --fail-on-gaps and close rule evidence gaps before relying on team CI.");
}

function lockfileGateStatus(config) {
  const rules = config.rules || {};
  const missing = [];
  const disabled = [];
  const weakSeverity = [];
  for (const ruleId of LOCKFILE_GATE_RULES) {
    const ruleConfig = rules[ruleId];
    if (!ruleConfig) {
      missing.push(ruleId);
      continue;
    }
    if (ruleConfig.enabled === false) disabled.push(ruleId);
    const severity = ruleConfig.severity || getRule(ruleId)?.severity || "";
    if (severityRank(severity) < severityRank("high")) {
      weakSeverity.push({ ruleId, severity });
    }
  }
  return {
    ok: missing.length === 0 && disabled.length === 0 && weakSeverity.length === 0,
    rules: LOCKFILE_GATE_RULES,
    missing,
    disabled,
    weakSeverity
  };
}

async function applyBaseline(findings, baselinePath) {
  const content = await fs.readFile(baselinePath, "utf-8");
  const baselineReport = JSON.parse(content);
  const baselineFindings = Array.isArray(baselineReport.findings) ? baselineReport.findings : [];
  const baselineFingerprints = new Set(baselineFindings.map((finding) => finding.fingerprint || fingerprintFromFinding(finding)));
  const currentFingerprints = new Set(findings.map((finding) => finding.fingerprint || fingerprintFromFinding(finding)));

  let newFindings = 0;
  let existingFindings = 0;
  findings.forEach((finding) => {
    if (baselineFingerprints.has(finding.fingerprint)) {
      finding.baselineStatus = "existing";
      existingFindings += 1;
      return;
    }
    finding.baselineStatus = "new";
    newFindings += 1;
  });

  const resolvedFindings = Array.from(baselineFingerprints).filter((fingerprint) => !currentFingerprints.has(fingerprint)).length;
  return {
    path: baselinePath,
    baselineFindings: baselineFingerprints.size,
    currentFindings: findings.length,
    newFindings,
    existingFindings,
    resolvedFindings
  };
}

function fingerprintFromFinding(finding) {
  const evidence = Array.isArray(finding.evidence) ? finding.evidence : [];
  const primary = evidence[0] || {};
  return [
    finding.ruleId || "",
    normalizeFingerprintPart(primary.file || ""),
    String(primary.line || 1),
    normalizeFingerprintPart(primary.excerpt || primary.message || "")
  ].join("|");
}

function normalizeFingerprintPart(value) {
  return String(value || "").replace(/\\/g, "/").trim().replace(/\s+/g, " ");
}

function summarize(findings) {
  const counts = { critical: 0, high: 0, medium: 0, low: 0 };
  findings.forEach((finding) => {
    counts[finding.severity] += 1;
  });
  const max = findings.reduce((current, finding) => {
    return severityRank(finding.severity) > severityRank(current) ? finding.severity : current;
  }, "low");
  return {
    totalFindings: findings.length,
    maxSeverity: findings.length ? max : "none",
    counts
  };
}

function renderReport(report, format) {
  if (format === "json") return toJson(report);
  if (format === "markdown") return toMarkdown(report);
  if (format === "action-plan") return toActionPlan(report);
  if (format === "sarif") return toSarif(report);
  throw new Error(`unsupported format: ${format}`);
}

function addCheck(checks, id, status, message, details = undefined) {
  const check = { id, status, message };
  if (details !== undefined) check.details = details;
  checks.push(check);
}

function summarizeChecks(checks) {
  const summary = {
    total: checks.length,
    passed: 0,
    failed: 0,
    warnings: 0
  };
  for (const check of checks) {
    if (check.status === "pass") summary.passed += 1;
    if (check.status === "fail") summary.failed += 1;
    if (check.status === "warn") summary.warnings += 1;
  }
  return summary;
}

function countBy(items, field) {
  return items.reduce((counts, item) => {
    counts[item[field]] = (counts[item[field]] || 0) + 1;
    return counts;
  }, {});
}

async function verifyWorkflow(projectPath, configPath, baselinePath, provider, checks, recommendations) {
  const workflowPath = provider === "github"
    ? path.join(projectPath, ".github", "workflows", "harmonyos-radar.yml")
    : path.join(projectPath, ".workflow", "harmonyos-radar.yml");
  const exists = await fileExists(workflowPath);
  if (!exists) {
    addCheck(checks, `workflow.${provider}`, "warn", `${provider} workflow is not present`, { path: workflowPath });
    recommendations.push(`Run harmonyos-radar init <projectPath> --ci ${provider} --force if this project should enforce radar in ${provider}.`);
    return;
  }

  let configRel;
  let baselineRel;
  try {
    configRel = relativeProjectFile(projectPath, configPath, "config");
    baselineRel = relativeProjectFile(projectPath, baselinePath, "baseline");
  } catch (error) {
    addCheck(checks, `workflow.${provider}`, "fail", `${provider} workflow cannot reference config or baseline outside the project`, {
      path: workflowPath,
      error: error.message
    });
    recommendations.push("Keep verify config and baseline files inside the project when CI workflow files are present.");
    return;
  }

  const content = await fs.readFile(workflowPath, "utf-8");
  const missing = [];
  const coverageIndex = content.indexOf("sources coverage");
  const scanIndex = content.indexOf("scan .");
  requireWorkflowText(content.includes("npx --yes harmonyos-migration-radar@"), "CLI package command", missing);
  requireWorkflowText(coverageIndex >= 0, "source coverage gate command", missing);
  requireWorkflowText(content.includes("--fail-on-gaps"), "source coverage fail-on-gaps gate", missing);
  requireWorkflowText(content.includes("--out") && content.includes(SOURCE_COVERAGE_REPORT), "source coverage output", missing);
  requireWorkflowText(coverageIndex >= 0 && scanIndex >= 0 && coverageIndex < scanIndex, "source coverage before project scan", missing);
  requireWorkflowText(content.includes("scan ."), "project scan command", missing);
  requireWorkflowText(content.includes("--config") && content.includes(configRel), "config reference", missing);
  requireWorkflowText(content.includes("--baseline") && content.includes(baselineRel), "baseline reference", missing);
  requireWorkflowText(content.includes("--format json") && content.includes("harmonyos-radar-report.json"), "JSON report output", missing);
  requireWorkflowText(content.includes("--format action-plan") && content.includes("harmonyos-action-plan.md"), "action-plan output", missing);
  requireWorkflowText(content.includes("--format sarif") && content.includes("harmonyos-radar.sarif"), "SARIF output", missing);
  requireWorkflowText(content.includes("--fail-on high"), "SARIF fail-on gate", missing);
  if (provider === "github") {
    requireWorkflowText(content.includes("actions/upload-artifact"), "GitHub artifact upload", missing);
    requireWorkflowText(hasArtifactPath(content, SOURCE_COVERAGE_REPORT), "source coverage artifact upload", missing);
    requireWorkflowText(content.includes("github/codeql-action/upload-sarif"), "GitHub SARIF upload", missing);
  } else {
    requireWorkflowText(content.includes("shell@agent"), "Gitee shell step", missing);
  }

  if (missing.length > 0) {
    addCheck(checks, `workflow.${provider}`, "fail", `${provider} workflow is missing required radar commands`, {
      path: workflowPath,
      missing
    });
    recommendations.push(`Regenerate the ${provider} workflow with harmonyos-radar init <projectPath> --ci ${provider} --force.`);
    return;
  }
  addCheck(checks, `workflow.${provider}`, "pass", `${provider} workflow references radar config, baseline and outputs`, {
    path: workflowPath
  });
}

function requireWorkflowText(condition, label, missing) {
  if (!condition) missing.push(label);
}

function hasArtifactPath(content, fileName) {
  const uploadIndex = content.indexOf("actions/upload-artifact");
  if (uploadIndex < 0) return false;
  const artifactBlock = content.slice(uploadIndex, uploadIndex + 600);
  return artifactBlock.includes(fileName);
}

async function fileExists(file) {
  return fs.stat(file).then(() => true).catch(() => false);
}

function inspectPackageFilesBoundary(files) {
  const requiredPaths = Array.from(new Set([...REQUIRED_RUNTIME_PATHS, "package.json"]));
  const missingRequiredPaths = requiredPaths.filter((item) => !packageFilesCoverPath(files, item));
  const forbiddenEntries = files.filter((item) => isForbiddenPackageFileEntry(item));
  return {
    ok: missingRequiredPaths.length === 0 && forbiddenEntries.length === 0,
    details: {
      declaredFileCount: files.length,
      requiredPathCount: requiredPaths.length,
      missingRequiredPaths,
      forbiddenEntries
    }
  };
}

function packageFilesCoverPath(files, requiredPath) {
  const target = normalizePackagePath(requiredPath);
  if (target === "package.json") return true;
  return files.some((entry) => {
    const normalized = normalizePackagePath(entry);
    if (normalized === target) return true;
    if (normalized.endsWith("/")) return target.startsWith(normalized);
    return false;
  });
}

function normalizePackagePath(value) {
  return String(value || "").replace(/\\/g, "/").replace(/^\.\//, "");
}

function isForbiddenPackageFileEntry(entry) {
  const normalized = normalizePackagePath(entry);
  if (!normalized) return false;
  if (normalized === "tests/" || normalized.startsWith("tests/")) return true;
  if (normalized === "research/" || normalized.startsWith("research/")) return true;
  if (normalized.startsWith("tmp-") || normalized.endsWith(".tgz")) return true;
  return GENERATED_ARTIFACTS.includes(normalized);
}

function inspectReleaseGateDefinitions() {
  const scripts = packageManifest.scripts || {};
  const requiredScripts = ["check", "test", "pack:check", "release:smoke", "release:check"];
  const missingScripts = requiredScripts.filter((name) => !scripts[name]);
  const requiredCommands = releaseGateCommands();
  const expectedCommands = [
    "npm run check",
    "npm test",
    "node bin/harmonyos-radar.js sources verify --json",
    "node bin/harmonyos-radar.js sources coverage --json --fail-on-gaps",
    "npm run pack:check",
    "npm run --silent release:smoke -- --json",
    "npm run release:check"
  ];
  const missingCommands = expectedCommands.filter((command) => !requiredCommands.includes(command));
  return {
    ok: missingScripts.length === 0 && missingCommands.length === 0,
    details: {
      requiredScripts,
      missingScripts,
      requiredCommands,
      missingCommands
    }
  };
}

async function readChangelogTopVersion(changelogPath) {
  let content = "";
  try {
    content = await fs.readFile(changelogPath, "utf-8");
  } catch (_) {
    return { version: null, heading: null };
  }
  const match = content.match(/^##\s+([^\r\n]+)/m);
  if (!match) return { version: null, heading: null };
  const heading = match[0].trim();
  const versionMatch = match[1].match(/^([0-9]+\.[0-9]+\.[0-9]+)\b/);
  return {
    version: versionMatch ? versionMatch[1] : null,
    heading
  };
}

function findGeneratedReferences(scan, findings) {
  const references = new Set();
  for (const file of scan.detectedFiles || []) {
    if (isGeneratedReference(file)) references.add(file);
  }
  for (const finding of findings) {
    for (const item of finding.evidence || []) {
      if (isGeneratedReference(item.file)) references.add(item.file);
    }
  }
  return Array.from(references);
}

function isGeneratedReference(file) {
  if (!file) return false;
  const normalized = String(file).replace(/\\/g, "/");
  const basename = normalized.split("/").pop();
  const generatedNames = new Set(GENERATED_ARTIFACTS);
  return generatedNames.has(basename) ||
    normalized.endsWith(".github/workflows/harmonyos-radar.yml") ||
    normalized.endsWith(".workflow/harmonyos-radar.yml");
}

function output(payload, options) {
  if (options.flags.json || options.command === "doctor" || options.command === "rules") {
    writeStdout(`${JSON.stringify(payload, null, 2)}\n`);
    return;
  }
  writeStdout(`${JSON.stringify(payload, null, 2)}\n`);
}

function installOutputErrorHandlers() {
  if (outputErrorHandlersInstalled) return;
  outputErrorHandlersInstalled = true;
  process.stdout.on("error", handleOutputError);
  process.stderr.on("error", handleOutputError);
}

function writeStdout(content) {
  writeOutput(process.stdout, content);
}

function writeStderr(content) {
  writeOutput(process.stderr, content);
}

function writeOutput(stream, content) {
  try {
    stream.write(content);
  } catch (error) {
    handleOutputError(error);
  }
}

function handleOutputError(error) {
  if (isBrokenOutputPipe(error)) {
    process.exit(0);
  }
  throw error;
}

function isBrokenOutputPipe(error) {
  const code = error && error.code;
  return code === "EPIPE" || code === "ECONNRESET" || code === "ERR_STREAM_DESTROYED";
}

function parseArgs(argv) {
  const result = {
    command: null,
    positionals: [],
    flags: {},
    help: false,
    version: false
  };

  const args = [...argv];
  while (args.length > 0) {
    const arg = args.shift();
    if (arg === "--help" || arg === "-h") {
      result.help = true;
      continue;
    }
    if (arg === "--version" || arg === "-V") {
      result.version = true;
      continue;
    }
    if (!result.command && !arg.startsWith("-")) {
      result.command = arg;
      continue;
    }
    if (arg === "--json") {
      result.flags.json = true;
      result.flags.format = "json";
      continue;
    }
    if (arg === "--format") {
      result.flags.format = requireValue(args, "--format");
      continue;
    }
    if (arg === "--out") {
      result.flags.out = requireValue(args, "--out");
      continue;
    }
    if (arg === "--bundle-out") {
      result.flags.bundleOut = requireValue(args, "--bundle-out");
      continue;
    }
    if (arg === "--fail-on") {
      result.flags.failOn = requireValue(args, "--fail-on");
      continue;
    }
    if (arg === "--owners") {
      result.flags.owners = requireValue(args, "--owners");
      continue;
    }
    if (arg === "--owners-template") {
      result.flags.ownersTemplate = true;
      continue;
    }
    if (arg === "--fail-on-owner-gaps") {
      result.flags.failOnOwnerGaps = true;
      continue;
    }
    if (arg === "--build-log-task-owners") {
      result.flags.buildLogTaskOwners = requireValue(args, "--build-log-task-owners");
      continue;
    }
    if (arg === "--build-log-task-owners-template") {
      result.flags.buildLogTaskOwnersTemplate = true;
      continue;
    }
    if (arg === "--fail-on-build-log-task-owner-gaps") {
      result.flags.failOnBuildLogTaskOwnerGaps = true;
      continue;
    }
    if (arg === "--build-log-task-evidence") {
      result.flags.buildLogTaskEvidence = requireValue(args, "--build-log-task-evidence");
      continue;
    }
    if (arg === "--build-log-task-evidence-template") {
      result.flags.buildLogTaskEvidenceTemplate = true;
      continue;
    }
    if (arg === "--fail-on-build-log-task-evidence-gaps") {
      result.flags.failOnBuildLogTaskEvidenceGaps = true;
      continue;
    }
    if (arg === "--fail-on-build-log-task-readiness-gaps") {
      result.flags.failOnBuildLogTaskReadinessGaps = true;
      continue;
    }
    if (arg === "--flutter-task-owners") {
      result.flags.flutterTaskOwners = requireValue(args, "--flutter-task-owners");
      continue;
    }
    if (arg === "--flutter-task-owners-template") {
      result.flags.flutterTaskOwnersTemplate = true;
      continue;
    }
    if (arg === "--fail-on-flutter-task-owner-gaps") {
      result.flags.failOnFlutterTaskOwnerGaps = true;
      continue;
    }
    if (arg === "--flutter-task-evidence") {
      result.flags.flutterTaskEvidence = requireValue(args, "--flutter-task-evidence");
      continue;
    }
    if (arg === "--flutter-task-evidence-template") {
      result.flags.flutterTaskEvidenceTemplate = true;
      continue;
    }
    if (arg === "--fail-on-flutter-task-evidence-gaps") {
      result.flags.failOnFlutterTaskEvidenceGaps = true;
      continue;
    }
    if (arg === "--fail-on-flutter-task-readiness-gaps") {
      result.flags.failOnFlutterTaskReadinessGaps = true;
      continue;
    }
    if (arg === "--flutter-api-surface-review") {
      result.flags.flutterApiSurfaceReview = requireValue(args, "--flutter-api-surface-review");
      continue;
    }
    if (arg === "--flutter-api-surface-review-template") {
      result.flags.flutterApiSurfaceReviewTemplate = true;
      continue;
    }
    if (arg === "--fail-on-flutter-api-surface-review-gaps") {
      result.flags.failOnFlutterApiSurfaceReviewGaps = true;
      continue;
    }
    if (arg === "--arkts-permission-gap-owners") {
      result.flags.arktsPermissionGapOwners = requireValue(args, "--arkts-permission-gap-owners");
      continue;
    }
    if (arg === "--arkts-permission-gap-owners-template") {
      result.flags.arktsPermissionGapOwnersTemplate = true;
      continue;
    }
    if (arg === "--fail-on-arkts-permission-gap-owner-gaps") {
      result.flags.failOnArktsPermissionGapOwnerGaps = true;
      continue;
    }
    if (arg === "--arkts-permission-gap-evidence") {
      result.flags.arktsPermissionGapEvidence = requireValue(args, "--arkts-permission-gap-evidence");
      continue;
    }
    if (arg === "--arkts-permission-gap-evidence-template") {
      result.flags.arktsPermissionGapEvidenceTemplate = true;
      continue;
    }
    if (arg === "--fail-on-arkts-permission-gap-evidence-gaps") {
      result.flags.failOnArktsPermissionGapEvidenceGaps = true;
      continue;
    }
    if (arg === "--react-native-task-owners") {
      result.flags.reactNativeTaskOwners = requireValue(args, "--react-native-task-owners");
      continue;
    }
    if (arg === "--react-native-task-owners-template") {
      result.flags.reactNativeTaskOwnersTemplate = true;
      continue;
    }
    if (arg === "--fail-on-react-native-task-owner-gaps") {
      result.flags.failOnReactNativeTaskOwnerGaps = true;
      continue;
    }
    if (arg === "--react-native-task-evidence") {
      result.flags.reactNativeTaskEvidence = requireValue(args, "--react-native-task-evidence");
      continue;
    }
    if (arg === "--react-native-task-evidence-template") {
      result.flags.reactNativeTaskEvidenceTemplate = true;
      continue;
    }
    if (arg === "--fail-on-react-native-task-evidence-gaps") {
      result.flags.failOnReactNativeTaskEvidenceGaps = true;
      continue;
    }
    if (arg === "--fail-on-react-native-task-readiness-gaps") {
      result.flags.failOnReactNativeTaskReadinessGaps = true;
      continue;
    }
    if (arg === "--task-owners") {
      result.flags.taskOwners = requireValue(args, "--task-owners");
      continue;
    }
    if (arg === "--task-owners-template") {
      result.flags.taskOwnersTemplate = true;
      continue;
    }
    if (arg === "--fail-on-task-owner-gaps") {
      result.flags.failOnTaskOwnerGaps = true;
      continue;
    }
    if (arg === "--task-evidence") {
      result.flags.taskEvidence = requireValue(args, "--task-evidence");
      continue;
    }
    if (arg === "--task-evidence-template") {
      result.flags.taskEvidenceTemplate = true;
      continue;
    }
    if (arg === "--fail-on-task-evidence-gaps") {
      result.flags.failOnTaskEvidenceGaps = true;
      continue;
    }
    if (arg === "--fail-on-task-readiness-gaps") {
      result.flags.failOnTaskReadinessGaps = true;
      continue;
    }
    if (arg === "--fail-on-gaps") {
      result.flags.failOnGaps = true;
      continue;
    }
    if (arg === "--baseline") {
      result.flags.baseline = requireValue(args, "--baseline");
      continue;
    }
    if (arg === "--config") {
      result.flags.config = requireValue(args, "--config");
      continue;
    }
    if (arg === "--config-out") {
      result.flags.configOut = requireValue(args, "--config-out");
      continue;
    }
    if (arg === "--baseline-out") {
      result.flags.baselineOut = requireValue(args, "--baseline-out");
      continue;
    }
    if (arg === "--ci") {
      result.flags.ci = requireValue(args, "--ci");
      continue;
    }
    if (arg === "--force") {
      result.flags.force = true;
      continue;
    }
    if (arg === "--hvigor") {
      result.flags.hvigor = requireValue(args, "--hvigor");
      continue;
    }
    if (arg === "--hdc") {
      result.flags.hdc = requireValue(args, "--hdc");
      continue;
    }
    if (arg === "--node-home") {
      result.flags.nodeHome = requireValue(args, "--node-home");
      continue;
    }
    if (arg === "--deveco-sdk-home") {
      result.flags.devecoSdkHome = requireValue(args, "--deveco-sdk-home");
      continue;
    }
    if (arg === "--task") {
      result.flags.task = requireValue(args, "--task");
      continue;
    }
    if (arg === "--install") {
      result.flags.install = requireValue(args, "--install");
      continue;
    }
    if (arg === "--launch-bundle") {
      result.flags.launchBundle = requireValue(args, "--launch-bundle");
      continue;
    }
    if (arg === "--launch-ability") {
      result.flags.launchAbility = requireValue(args, "--launch-ability");
      continue;
    }
    if (arg === "--permission-evidence") {
      result.flags.permissionEvidence = requireValue(args, "--permission-evidence");
      continue;
    }
    if (arg === "--timeout-ms") {
      result.flags.timeoutMs = requireValue(args, "--timeout-ms");
      continue;
    }
    if (arg === "--require-build") {
      result.flags.requireBuild = true;
      continue;
    }
    if (arg === "--require-hvigor") {
      result.flags.requireHvigor = true;
      continue;
    }
    if (arg === "--require-device") {
      result.flags.requireDevice = true;
      continue;
    }
    if (arg === "--require-signing") {
      result.flags.requireSigning = true;
      continue;
    }
    if (arg === "--require-privacy-profile") {
      result.flags.requirePrivacyProfile = true;
      continue;
    }
    if (arg === "--require-install") {
      result.flags.requireInstall = true;
      continue;
    }
    if (arg === "--require-launch") {
      result.flags.requireLaunch = true;
      continue;
    }
    if (arg === "--require-permission-evidence") {
      result.flags.requirePermissionEvidence = true;
      continue;
    }
    if (arg === "--probe-device-shell") {
      result.flags.probeDeviceShell = true;
      continue;
    }
    if (arg === "--max-files") {
      result.flags.maxFiles = requireValue(args, "--max-files");
      continue;
    }
    if (arg.startsWith("--")) throw new Error(`unknown flag: ${arg}`);
    result.positionals.push(arg);
  }
  return result;
}

function requireValue(args, flag) {
  const value = args.shift();
  if (!value || value.startsWith("--")) throw new Error(`${flag} requires a value`);
  return value;
}

function severityRank(severity) {
  return { none: 0, low: 1, medium: 2, high: 3, critical: 4 }[severity] ?? 0;
}

function printHelp() {
  writeStdout(`harmonyos-radar ${VERSION}

Usage:
  harmonyos-radar --help
  harmonyos-radar --version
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
  harmonyos-radar toolchain <projectPath> [--json] [--hvigor <path>] [--hdc <path>] [--node-home <dir>] [--deveco-sdk-home <dir>] [--task <hvigorTask>] [--install <artifact>] [--launch-bundle <bundleName>] [--launch-ability <abilityName>] [--permission-evidence <file>] [--require-build] [--require-hvigor] [--require-device] [--require-signing] [--require-privacy-profile] [--require-install] [--require-launch] [--require-permission-evidence] [--probe-device-shell]
  harmonyos-radar rules [--json]
  harmonyos-radar sources [--json]
  harmonyos-radar sources verify [--json]
  harmonyos-radar sources coverage [--json] [--format json|markdown] [--out <file>] [--fail-on-gaps]
  harmonyos-radar explain <ruleId> [--json] [--format json|markdown] [--out <file>]
  ${MATERIALS_USAGE}
  harmonyos-radar scan <projectPath> [--json] [--format json|markdown|sarif|action-plan] [--out <file>] [--config <config.json>] [--baseline <report.json>] [--fail-on high|critical] [--max-files <n>]

Examples:
  harmonyos-radar --version
  harmonyos-radar manifest --json
  harmonyos-radar roadmap --json
  harmonyos-radar profile . --json
  harmonyos-radar compare baseline.json current.json --json
  harmonyos-radar history reports --json
  harmonyos-radar portfolio histories --json
  harmonyos-radar portfolio histories --owners owners.json --json
  harmonyos-radar portfolio histories --owners owners.json --json --fail-on-owner-gaps
  harmonyos-radar portfolio histories --owners owners.json --format owner-workload-jsonl --out portfolio-owner-workload.jsonl
  harmonyos-radar portfolio histories --owners owners.json --format owner-workload-csv --out portfolio-owner-workload.csv
  harmonyos-radar portfolio histories --owners owners.json --format owner-readiness-csv --out portfolio-owner-readiness.csv
  harmonyos-radar portfolio histories --owners owners.json --bundle-out portfolio-handoff-bundle
  harmonyos-radar portfolio histories --owners-template --out portfolio-owners.json
  harmonyos-radar scan .
  harmonyos-radar init . --ci github --json
  harmonyos-radar verify . --json
  harmonyos-radar toolchain . --json
  harmonyos-radar toolchain . --json --task assembleApp --require-build --require-device --require-signing --require-privacy-profile
  harmonyos-radar toolchain . --json --install build/outputs/default/app-default-signed.app --launch-bundle com.example.app --launch-ability EntryAbility --permission-evidence evidence/permission-prompt.png --require-install --require-launch --require-permission-evidence
  harmonyos-radar sources verify --json
  harmonyos-radar sources coverage --json --fail-on-gaps
  harmonyos-radar sources coverage --json --fail-on-gaps --out harmonyos-source-coverage.json
  harmonyos-radar sources coverage --format markdown --out source-coverage.md
  harmonyos-radar materials . --format markdown --out harmonyos-materials.md
  harmonyos-radar materials . --format flutter-migration-tasks-jsonl --out flutter-migration-tasks.jsonl
  harmonyos-radar materials . --format flutter-migration-tasks-csv --out flutter-migration-tasks.csv
  harmonyos-radar materials . --format flutter-channel-contracts-jsonl --out flutter-channel-contracts.jsonl
  harmonyos-radar materials . --format flutter-channel-contracts-csv --out flutter-channel-contracts.csv
  harmonyos-radar materials . --flutter-api-surface-review-template --out flutter-api-surface-review-template.json
  harmonyos-radar materials . --flutter-api-surface-review flutter-api-surface-review.json --json --fail-on-flutter-api-surface-review-gaps
  harmonyos-radar materials . --format flutter-api-surface-review-readiness-jsonl --flutter-api-surface-review flutter-api-surface-review.json --out flutter-api-surface-review-readiness.jsonl
  harmonyos-radar materials . --format flutter-api-surface-review-readiness-csv --flutter-api-surface-review flutter-api-surface-review.json --out flutter-api-surface-review-readiness.csv
  harmonyos-radar materials . --flutter-task-owners-template --out flutter-task-owners-template.json
  harmonyos-radar materials . --flutter-task-owners flutter-task-owners.json --json --fail-on-flutter-task-owner-gaps
  harmonyos-radar materials . --format flutter-task-owner-readiness-jsonl --flutter-task-owners flutter-task-owners.json --out flutter-task-owner-readiness.jsonl
  harmonyos-radar materials . --format flutter-task-owner-readiness-csv --flutter-task-owners flutter-task-owners.json --out flutter-task-owner-readiness.csv
  harmonyos-radar materials . --flutter-task-evidence-template --out flutter-task-evidence-template.json
  harmonyos-radar materials . --flutter-task-evidence flutter-task-evidence.json --json --fail-on-flutter-task-evidence-gaps
  harmonyos-radar materials . --format flutter-task-evidence-readiness-jsonl --flutter-task-evidence flutter-task-evidence.json --out flutter-task-evidence-readiness.jsonl
  harmonyos-radar materials . --format flutter-task-evidence-readiness-csv --flutter-task-evidence flutter-task-evidence.json --out flutter-task-evidence-readiness.csv
  harmonyos-radar materials . --format flutter-task-readiness-jsonl --flutter-task-owners flutter-task-owners.json --flutter-task-evidence flutter-task-evidence.json --out flutter-task-readiness.jsonl
  harmonyos-radar materials . --flutter-task-owners flutter-task-owners.json --flutter-task-evidence flutter-task-evidence.json --json --fail-on-flutter-task-readiness-gaps
  harmonyos-radar materials . --arkts-permission-gap-owners-template --out arkts-permission-gap-owners-template.json
  harmonyos-radar materials . --arkts-permission-gap-owners arkts-permission-gap-owners.json --json --fail-on-arkts-permission-gap-owner-gaps
  harmonyos-radar materials . --format arkts-permission-gap-owner-readiness-jsonl --arkts-permission-gap-owners arkts-permission-gap-owners.json --out arkts-permission-gap-owner-readiness.jsonl
  harmonyos-radar materials . --format arkts-permission-gap-owner-readiness-csv --arkts-permission-gap-owners arkts-permission-gap-owners.json --out arkts-permission-gap-owner-readiness.csv
  harmonyos-radar materials . --arkts-permission-gap-evidence-template --out arkts-permission-gap-evidence-template.json
  harmonyos-radar materials . --arkts-permission-gap-evidence arkts-permission-gap-evidence.json --json --fail-on-arkts-permission-gap-evidence-gaps
  harmonyos-radar materials . --format arkts-permission-gap-evidence-readiness-jsonl --arkts-permission-gap-evidence arkts-permission-gap-evidence.json --out arkts-permission-gap-evidence-readiness.jsonl
  harmonyos-radar materials . --format arkts-permission-gap-evidence-readiness-csv --arkts-permission-gap-evidence arkts-permission-gap-evidence.json --out arkts-permission-gap-evidence-readiness.csv
  harmonyos-radar materials . --format react-native-tasks-jsonl --out react-native-migration-tasks.jsonl
  harmonyos-radar materials . --format react-native-tasks-csv --out react-native-migration-tasks.csv
  harmonyos-radar materials . --react-native-task-owners-template --out react-native-task-owners-template.json
  harmonyos-radar materials . --react-native-task-owners react-native-task-owners.json --json --fail-on-react-native-task-owner-gaps
  harmonyos-radar materials . --format react-native-task-owner-readiness-jsonl --react-native-task-owners react-native-task-owners.json --out react-native-task-owner-readiness.jsonl
  harmonyos-radar materials . --format react-native-task-owner-readiness-csv --react-native-task-owners react-native-task-owners.json --out react-native-task-owner-readiness.csv
  harmonyos-radar materials . --format deveco-build-log-tasks-jsonl --out deveco-build-log-tasks.jsonl
  harmonyos-radar materials . --format deveco-build-log-tasks-csv --out deveco-build-log-tasks.csv
  harmonyos-radar materials . --format deveco-build-log-owner-workload-jsonl --out deveco-build-log-owner-workload.jsonl
  harmonyos-radar materials . --format deveco-build-log-owner-workload-csv --out deveco-build-log-owner-workload.csv
  harmonyos-radar materials . --build-log-task-owners-template --out deveco-build-log-task-owners-template.json
  harmonyos-radar materials . --build-log-task-owners deveco-build-log-task-owners.json --json --fail-on-build-log-task-owner-gaps
  harmonyos-radar materials . --format deveco-build-log-task-owner-readiness-jsonl --build-log-task-owners deveco-build-log-task-owners.json --out deveco-build-log-task-owner-readiness.jsonl
  harmonyos-radar materials . --format deveco-build-log-task-owner-readiness-csv --build-log-task-owners deveco-build-log-task-owners.json --out deveco-build-log-task-owner-readiness.csv
  harmonyos-radar materials . --build-log-task-evidence-template --out deveco-build-log-task-evidence-template.json
  harmonyos-radar materials . --build-log-task-evidence deveco-build-log-task-evidence.json --json --fail-on-build-log-task-evidence-gaps
  harmonyos-radar materials . --format deveco-build-log-task-evidence-readiness-jsonl --build-log-task-evidence deveco-build-log-task-evidence.json --out deveco-build-log-task-evidence-readiness.jsonl
  harmonyos-radar materials . --format deveco-build-log-task-evidence-readiness-csv --build-log-task-evidence deveco-build-log-task-evidence.json --out deveco-build-log-task-evidence-readiness.csv
  harmonyos-radar materials . --format deveco-build-log-task-readiness-jsonl --build-log-task-owners deveco-build-log-task-owners.json --build-log-task-evidence deveco-build-log-task-evidence.json --out deveco-build-log-task-readiness.jsonl
  harmonyos-radar materials . --format deveco-build-log-task-readiness-csv --build-log-task-owners deveco-build-log-task-owners.json --build-log-task-evidence deveco-build-log-task-evidence.json --out deveco-build-log-task-readiness.csv
  harmonyos-radar materials . --build-log-task-owners deveco-build-log-task-owners.json --build-log-task-evidence deveco-build-log-task-evidence.json --json --fail-on-build-log-task-readiness-gaps
  harmonyos-radar materials . --format android-validation-tasks-jsonl --out android-validation-tasks.jsonl
  harmonyos-radar materials . --format android-validation-tasks-csv --out android-validation-tasks.csv
  harmonyos-radar materials . --format android-validation-task-readiness-jsonl --task-owners android-validation-task-owners.json --task-evidence android-validation-task-evidence.json --out android-validation-task-readiness.jsonl
  harmonyos-radar materials . --format android-validation-task-readiness-csv --task-owners android-validation-task-owners.json --task-evidence android-validation-task-evidence.json --out android-validation-task-readiness.csv
  harmonyos-radar materials . --format android-validation-task-owner-readiness-jsonl --task-owners android-validation-task-owners.json --out android-validation-task-owner-readiness.jsonl
  harmonyos-radar materials . --format android-validation-task-owner-readiness-csv --task-owners android-validation-task-owners.json --out android-validation-task-owner-readiness.csv
  harmonyos-radar materials . --format android-validation-task-evidence-readiness-jsonl --task-evidence android-validation-task-evidence.json --out android-validation-task-evidence-readiness.jsonl
  harmonyos-radar materials . --format android-validation-task-evidence-readiness-csv --task-evidence android-validation-task-evidence.json --out android-validation-task-evidence-readiness.csv
  harmonyos-radar materials . --task-owners-template --out android-validation-task-owners-template.json
  harmonyos-radar materials . --task-owners android-validation-task-owners.json --json --fail-on-task-owner-gaps
  harmonyos-radar materials . --task-evidence-template --out android-validation-task-evidence-template.json
  harmonyos-radar materials . --task-evidence android-validation-task-evidence.json --json --fail-on-task-evidence-gaps
  harmonyos-radar materials . --task-owners android-validation-task-owners.json --task-evidence android-validation-task-evidence.json --json --fail-on-task-readiness-gaps
  harmonyos-radar materials . --bundle-out materials-handoff-bundle
  harmonyos-radar scan C:\\path\\to\\project --json
  harmonyos-radar explain dependency.sdk_matrix_risk --json
  harmonyos-radar explain config.module_entry_files --format markdown --out rule.md
  harmonyos-radar scan . --format markdown --out harmonyos-risk-report.md
  harmonyos-radar scan . --format action-plan --out harmonyos-action-plan.md
`);
}

function printVersion() {
  writeStdout(`${VERSION}\n`);
}

module.exports = {
  runCli,
  parseArgs,
  installOutputErrorHandlers,
  writeStdout,
  writeStderr
};
