const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawn, spawnSync } = require("node:child_process");

const ROOT = path.resolve(__dirname, "..");
const BIN = path.join(ROOT, "bin", "harmonyos-radar.js");
const NPM_CLI = process.env.npm_execpath;
const PACKAGE = require(path.join(ROOT, "package.json"));
const SOURCE_REGISTRY = require(path.join(ROOT, "data", "source-registry.json"));
const PRODUCT_ROADMAP = require(path.join(ROOT, "data", "product-roadmap.json"));
const { sourceCoverageGate } = require(path.join(ROOT, "src", "rules.js"));
const EVIDENCE_STRENGTH_RANK = {
  heuristic: 1,
  field_report: 2,
  implementation: 3,
  normative: 4
};
const SOURCE_TYPES = new Set(["official", "repository", "community", "internal"]);
const SOURCE_SCOPES = new Set(["migration", "submission", "testing", "commercial", "ci"]);
const PRODUCT_REFS = new Set(["ci.github_workflow", "ci.gitee_workflow", "research.source_index"]);
const ANDROID_VALIDATION_TASK_COUNT = 14;
const SDK_RUNTIME_VALIDATION_GAP_COUNT = 3;
const ANDROID_VALIDATION_TASK_WITH_SDK_RUNTIME_GAPS_COUNT = ANDROID_VALIDATION_TASK_COUNT + SDK_RUNTIME_VALIDATION_GAP_COUNT;
const ANDROID_VALIDATION_P0_TASK_COUNT = 7;
const ANDROID_VALIDATION_P1_TASK_COUNT = 7;
const ANDROID_VALIDATION_ONE_TASK_CLOSED_COUNT = 1;
const ANDROID_VALIDATION_ONE_TASK_GAP_COUNT = ANDROID_VALIDATION_TASK_COUNT - 1;
const ANDROID_VALIDATION_TWO_TASK_GAP_COUNT = ANDROID_VALIDATION_TASK_COUNT - 2;
const FLUTTER_MIGRATION_TASK_COUNT = 9;
const FLUTTER_MIGRATION_GAP_TASK_COUNT = 8;
const FLUTTER_MIGRATION_READY_TASK_COUNT = 1;
const FLUTTER_API_SURFACE_REVIEW_REQUIRED_COUNT = 4;
const REACT_NATIVE_TASK_COUNT = 3;
const REACT_NATIVE_ONE_TASK_GAP_COUNT = REACT_NATIVE_TASK_COUNT - 1;

function run(args, options = {}) {
  return spawnSync(process.execPath, [BIN, ...args], {
    cwd: ROOT,
    encoding: "utf-8",
    maxBuffer: 16 * 1024 * 1024,
    ...options
  });
}

function runNpm(args) {
  if (NPM_CLI && fs.existsSync(NPM_CLI)) {
    return spawnSync(process.execPath, [NPM_CLI, ...args], {
      cwd: ROOT,
      encoding: "utf-8"
    });
  }
  if (process.platform === "win32") {
    return spawnSync(process.env.ComSpec || "cmd.exe", ["/d", "/s", "/c", "npm", ...args], {
      cwd: ROOT,
      encoding: "utf-8"
    });
  }
  return spawnSync("npm", args, {
    cwd: ROOT,
    encoding: "utf-8"
  });
}

function runWithClosedStdout(args) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [BIN, ...args], {
      cwd: ROOT,
      stdio: ["ignore", "pipe", "pipe"]
    });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => {
      stdout += chunk.toString("utf-8");
      child.stdout.destroy();
    });
    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString("utf-8");
    });
    child.on("error", reject);
    child.on("close", (status, signal) => {
      resolve({ status, signal, stdout, stderr });
    });
  });
}

function expectJsonError(result, code, messagePattern) {
  assert.notEqual(result.status, 0);
  assert.equal(result.stderr, "");
  const payload = JSON.parse(result.stdout);
  assert.equal(payload.ok, false);
  assert.equal(payload.error.code, code);
  assert.equal(typeof payload.error.message, "string");
  if (messagePattern) assert.match(payload.error.message, messagePattern);
  return payload;
}

function makeTempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), "harmonyos-radar-test-"));
}

function copyDirSync(source, target) {
  fs.mkdirSync(target, { recursive: true });
  for (const entry of fs.readdirSync(source, { withFileTypes: true })) {
    const from = path.join(source, entry.name);
    const to = path.join(target, entry.name);
    if (entry.isDirectory()) {
      copyDirSync(from, to);
      continue;
    }
    fs.copyFileSync(from, to);
  }
}

function writeJson5Project(projectPath, options = {}) {
  fs.mkdirSync(path.join(projectPath, "AppScope", "resources", "base", "profile"), { recursive: true });
  const signingConfigs = options.signing
    ? `[{ name: "default", material: { certpath: "debug.cer", storeFile: "debug.p12", profile: "debug.p7b", keyAlias: "debugKey" } }]`
    : "[]";
  fs.writeFileSync(path.join(projectPath, "build-profile.json5"), `{
    app: {
      signingConfigs: ${signingConfigs},
      products: [{ name: "default", signingConfig: "default", compatibleSdkVersion: "5.0.0(12)", runtimeOS: "HarmonyOS" }]
    },
    modules: [{ name: "entry", srcPath: "./entry" }]
  }`, "utf-8");
  if (options.signing) {
    fs.writeFileSync(path.join(projectPath, "debug.cer"), "mock cert\n", "utf-8");
    fs.writeFileSync(path.join(projectPath, "debug.p12"), "mock store\n", "utf-8");
    fs.writeFileSync(path.join(projectPath, "debug.p7b"), "mock profile\n", "utf-8");
  }
  if (options.privacyProfile) {
    fs.writeFileSync(path.join(projectPath, "AppScope", "resources", "base", "profile", "pac.json5"), "{ privacy: true }\n", "utf-8");
  }
}

function writeFakeSdkHome(root) {
  const defaultRoot = path.join(root, "default");
  for (const component of ["toolchains", "ets", "js", "native", "previewer"]) {
    const dir = path.join(defaultRoot, "openharmony", component);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, "oh-uni-package.json"), `{"apiVersion":"24","path":"${component}"}`, "utf-8");
  }
  for (const component of ["toolchains", "ets", "native"]) {
    const dir = path.join(defaultRoot, "hms", component);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, "uni-package.json"), `{"apiVersion":"24","path":"${component}"}`, "utf-8");
  }
  fs.writeFileSync(path.join(defaultRoot, "sdk-pkg.json"), '{"data":{"apiVersion":"24"}}', "utf-8");
}

function writeCmd(file, content) {
  fs.writeFileSync(file, `@echo off\r\n${content}\r\n`, "utf-8");
}

function expectedSourceSummary(sources) {
  const types = {};
  const strengths = new Set();
  for (const source of sources) {
    types[source.type] = (types[source.type] || 0) + 1;
    strengths.add(source.evidenceStrength);
  }
  const evidenceStrengths = Array.from(strengths).sort((a, b) => EVIDENCE_STRENGTH_RANK[b] - EVIDENCE_STRENGTH_RANK[a]);
  const hasOfficial = Boolean(types.official);
  const hasFieldFeedback = sources.some((source) => source.type === "community" || String(source.url || "").includes("/issues"));
  const hasCrossEvidence = sources.length > 1 && Boolean(types.repository || types.community || types.internal);
  return {
    types,
    evidenceStrengths,
    strongestEvidence: evidenceStrengths[0] || "heuristic",
    hasOfficial,
    hasFieldFeedback,
    decisionGrade: hasOfficial && hasCrossEvidence
      ? "strong"
      : (hasOfficial || types.repository || types.internal ? "moderate" : "exploratory")
  };
}

test("doctor returns stable JSON", () => {
  const result = run(["doctor", "--json"]);
  assert.equal(result.status, 0, result.stderr);
  const payload = JSON.parse(result.stdout);
  assert.equal(payload.ok, true);
  assert.equal(payload.name, "harmonyos-radar");
  assert.equal(payload.packageName, PACKAGE.name);
  assert.equal(payload.bin, "harmonyos-radar");
  assert.equal(payload.version, PACKAGE.version);
  assert.equal(payload.runtime.offline, true);
  assert.equal(payload.runtime.authRequired, false);
  assert.equal(payload.runtime.cwd, ROOT);
  assert.equal(payload.summary.failed, 0);
  assert.ok(payload.ruleCount >= 8);
  assert.equal(payload.sourceCount, SOURCE_REGISTRY.length);
  const checks = new Map(payload.checks.map((check) => [check.id, check]));
  for (const checkId of ["cli.entrypoint", "package.metadata", "package.files_boundary", "release.changelog_version", "release.gates_defined", "runtime.required_paths", "sdd.documents", "rules.available", "sources.available", "sources.coverage_gate"]) {
    assert.equal(checks.get(checkId).status, "pass", `doctor check should pass: ${checkId}`);
  }
  assert.equal(checks.get("package.files_boundary").details.missingRequiredPaths.length, 0);
  assert.deepEqual(checks.get("package.files_boundary").details.forbiddenEntries, []);
  assert.equal(checks.get("release.changelog_version").details.expectedVersion, PACKAGE.version);
  assert.equal(checks.get("release.changelog_version").details.topVersion, PACKAGE.version);
  assert.deepEqual(checks.get("release.gates_defined").details.missingScripts, []);
  assert.deepEqual(checks.get("release.gates_defined").details.missingCommands, []);
  assert.ok(checks.get("release.gates_defined").details.requiredCommands.includes("npm run --silent release:smoke -- --json"));
  assert.ok(checks.get("release.gates_defined").details.requiredCommands.includes("npm run release:check"));
  assert.equal(checks.get("runtime.required_paths").details.missingPaths.length, 0);
  assert.ok(checks.get("sdd.documents").details.checkedDocCount >= 6);
  assert.deepEqual(checks.get("sdd.documents").details.missingDocs, []);
  assert.deepEqual(checks.get("sdd.documents").details.emptyDocs, []);
  assert.equal(checks.get("sources.coverage_gate").details.researchTaskCount, 0);
  assert.deepEqual(checks.get("sources.coverage_gate").details.failedChecks, []);
});

test("toolchain diagnoses project gates without requiring external tools", () => {
  const tempDir = makeTempDir();
  try {
    writeJson5Project(tempDir);
    const result = run(["toolchain", tempDir, "--json"], {
      env: { ...process.env, PATH: "", DEVECO_SDK_HOME: "" }
    });
    assert.equal(result.status, 0, result.stderr);
    const payload = JSON.parse(result.stdout);
    assert.equal(payload.ok, true);
    assert.equal(payload.schemaVersion, "toolchain-validation.v1");
    assert.equal(payload.offline, true);
    assert.equal(payload.authRequired, false);
    const checks = new Map(payload.checks.map((check) => [check.id, check]));
    assert.equal(checks.get("project.path").status, "pass");
    assert.equal(checks.get("project.build_profile").status, "pass");
    assert.equal(checks.get("sdk.deveco_sdk_home").status, "warn");
    assert.equal(checks.get("hvigor.available").status, "warn");
    assert.equal(checks.get("hdc.available").status, "warn");
    assert.equal(checks.get("signing.configured").status, "warn");
    assert.equal(checks.get("privacy.profile_source").status, "warn");
    assert.equal(payload.summary.failed, 0);
    assert.ok(payload.limits.some((item) => item.includes("permission prompt")));
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("toolchain hard gates signing and privacy requirements", () => {
  const tempDir = makeTempDir();
  try {
    writeJson5Project(tempDir);
    const result = run(["toolchain", tempDir, "--json", "--require-signing", "--require-privacy-profile"], {
      env: { ...process.env, PATH: "", DEVECO_SDK_HOME: "" }
    });
    assert.equal(result.status, 2, result.stderr);
    const payload = JSON.parse(result.stdout);
    assert.equal(payload.ok, false);
    const checks = new Map(payload.checks.map((check) => [check.id, check]));
    assert.equal(checks.get("signing.configured").status, "fail");
    assert.equal(checks.get("privacy.profile_source").status, "fail");
    assert.ok(checks.get("signing.configured").details.unresolvedProductRefs.includes("default"));
    assert.ok(payload.recommendations.some((item) => item.includes("signingConfigs")));
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("toolchain runs mocked Hvigor and hdc gates", () => {
  const tempDir = makeTempDir();
  try {
    const project = path.join(tempDir, "project");
    const tools = path.join(tempDir, "tools");
    const sdkHome = path.join(tempDir, "sdk");
    fs.mkdirSync(project, { recursive: true });
    fs.mkdirSync(tools, { recursive: true });
    writeJson5Project(project, { signing: true, privacyProfile: true });
    writeFakeSdkHome(sdkHome);

    const hvigor = path.join(tools, "hvigorw.cmd");
    const hdc = path.join(tools, "hdc.cmd");
    writeCmd(hvigor, "echo mock hvigor %*\r\nexit /b 0");
    writeCmd(hdc, "if \"%1\"==\"list\" echo SERIAL1 USB Ready device\r\nif \"%1\"==\"shell\" echo harmonyos-radar-device-probe\r\nexit /b 0");

    const result = run([
      "toolchain",
      project,
      "--json",
      "--hvigor",
      hvigor,
      "--hdc",
      hdc,
      "--deveco-sdk-home",
      sdkHome,
      "--node-home",
      tools,
      "--task",
      "assembleApp",
      "--require-build",
      "--require-device",
      "--require-signing",
      "--require-privacy-profile"
    ], {
      env: { ...process.env, PATH: tools, DEVECO_SDK_HOME: sdkHome }
    });
    assert.equal(result.status, 0, result.stderr);
    const payload = JSON.parse(result.stdout);
    assert.equal(payload.ok, true);
    const checks = new Map(payload.checks.map((check) => [check.id, check]));
    for (const checkId of ["sdk.deveco_sdk_home", "hvigor.available", "hvigor.task", "hdc.available", "hdc.targets", "device.shell_probe", "signing.configured", "privacy.profile_source"]) {
      assert.equal(checks.get(checkId).status, "pass", `toolchain check should pass: ${checkId}`);
    }
    assert.equal(payload.commands.length, 3);
    assert.ok(payload.commands.some((command) => command.id === "hvigor.task" && command.stdoutTail.includes("mock hvigor")));
    assert.equal(payload.toolchain.sdk.compatibleLayout, true);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("toolchain fails install gate when required artifact is not provided", () => {
  const tempDir = makeTempDir();
  try {
    writeJson5Project(tempDir);
    const result = run(["toolchain", tempDir, "--json", "--require-install"], {
      env: { ...process.env, PATH: "", DEVECO_SDK_HOME: "" }
    });
    assert.equal(result.status, 2, result.stderr);
    const payload = JSON.parse(result.stdout);
    assert.equal(payload.ok, false);
    assert.equal(payload.requested.requireInstall, true);
    const checks = new Map(payload.checks.map((check) => [check.id, check]));
    assert.equal(checks.get("device.install").status, "fail");
    assert.equal(checks.get("hdc.available").status, "fail");
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("toolchain runs mocked install launch and permission evidence gates", () => {
  const tempDir = makeTempDir();
  try {
    const project = path.join(tempDir, "project");
    const tools = path.join(tempDir, "tools");
    const artifact = path.join(project, "build", "outputs", "default", "mock-signed.app");
    const evidence = path.join(project, "evidence", "permission-prompt.txt");
    fs.mkdirSync(path.dirname(artifact), { recursive: true });
    fs.mkdirSync(path.dirname(evidence), { recursive: true });
    fs.mkdirSync(tools, { recursive: true });
    writeJson5Project(project, { signing: true, privacyProfile: true });
    fs.writeFileSync(artifact, "signed app placeholder\n", "utf-8");
    fs.writeFileSync(evidence, "permission prompt evidence placeholder\n", "utf-8");

    const hdc = path.join(tools, "hdc.cmd");
    writeCmd(hdc, "if \"%1\"==\"list\" echo SERIAL1 USB Ready device\r\nif \"%1\"==\"shell\" echo harmonyos-radar-device-probe\r\nif \"%1\"==\"install\" echo install success\r\nexit /b 0");

    const result = run([
      "toolchain",
      project,
      "--json",
      "--hdc",
      hdc,
      "--install",
      artifact,
      "--launch-bundle",
      "com.example.app",
      "--launch-ability",
      "EntryAbility",
      "--permission-evidence",
      evidence,
      "--require-device",
      "--require-install",
      "--require-launch",
      "--require-permission-evidence"
    ], {
      env: { ...process.env, PATH: tools, DEVECO_SDK_HOME: "" }
    });
    assert.equal(result.status, 0, result.stderr);
    const payload = JSON.parse(result.stdout);
    assert.equal(payload.ok, true);
    const checks = new Map(payload.checks.map((check) => [check.id, check]));
    for (const checkId of ["hdc.available", "hdc.targets", "device.shell_probe", "device.install_artifact", "device.install", "device.launch", "device.permission_evidence"]) {
      assert.equal(checks.get(checkId).status, "pass", `toolchain check should pass: ${checkId}`);
    }
    assert.equal(payload.commands.length, 4);
    assert.ok(payload.commands.some((command) => command.id === "hdc.install"));
    assert.ok(payload.commands.some((command) => command.id === "hdc.launch"));
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("manifest returns package boundary, command surface and evidence gate", () => {
  const result = run(["manifest", "--json"]);
  assert.equal(result.status, 0, result.stderr);
  const payload = JSON.parse(result.stdout);
  assert.equal(payload.ok, true);
  assert.equal(payload.packageName, PACKAGE.name);
  assert.equal(payload.bin, "harmonyos-radar");
  assert.equal(payload.version, PACKAGE.version);
  assert.equal(payload.main, PACKAGE.main);
  assert.equal(payload.license, PACKAGE.license);
  assert.equal(payload.engines.node, PACKAGE.engines.node);
  const commandNames = payload.commands.map((command) => command.name);
  for (const command of ["doctor", "manifest", "roadmap", "profile", "compare", "history", "portfolio", "init", "verify", "toolchain", "scan", "materials", "rules", "sources", "sources verify", "sources coverage", "explain"]) {
    assert.ok(commandNames.includes(command), `manifest missing command: ${command}`);
  }
  assert.ok(payload.commands.every((command) => command.usage.startsWith("harmonyos-radar ")));
  assert.match(payload.commands.find((command) => command.name === "portfolio").usage, /--fail-on-owner-gaps/);
  for (const required of ["bin/", "src/", "data/", "examples/", "README.md", "SPEC.md", "REQUIREMENTS.md", "ACCEPTANCE_CRITERIA.md"]) {
    assert.ok(payload.packageBoundary.files.includes(required), `manifest missing package file boundary: ${required}`);
    assert.ok(payload.packageBoundary.requiredRuntimePaths.includes(required), `manifest missing runtime path: ${required}`);
  }
  assert.ok(payload.packageBoundary.requiredRuntimePaths.includes("data/product-roadmap.json"));
  for (const excluded of ["tests/", "research/", "tmp-*", "*.tgz", "harmonyos-radar-report.json", "harmonyos-source-coverage.json"]) {
    assert.ok(payload.packageBoundary.excludedPaths.includes(excluded), `manifest missing excluded path: ${excluded}`);
  }
  assert.ok(payload.packageBoundary.generatedArtifacts.includes("harmonyos-radar.sarif"));
  assert.ok(payload.packageBoundary.generatedArtifacts.includes("harmonyos-materials.json"));
  assert.ok(payload.packageBoundary.generatedArtifacts.includes("roadmap.md"));
  assert.ok(payload.packageBoundary.generatedArtifacts.includes("flutter-migration-tasks.jsonl"));
  assert.ok(payload.packageBoundary.generatedArtifacts.includes("flutter-migration-tasks.csv"));
  assert.ok(payload.packageBoundary.generatedArtifacts.includes("flutter-channel-contracts.jsonl"));
  assert.ok(payload.packageBoundary.generatedArtifacts.includes("flutter-channel-contracts.csv"));
  assert.ok(payload.packageBoundary.generatedArtifacts.includes("flutter-api-surface-review.json"));
  assert.ok(payload.packageBoundary.generatedArtifacts.includes("flutter-api-surface-review-template.json"));
  assert.ok(payload.packageBoundary.generatedArtifacts.includes("flutter-api-surface-review-readiness.jsonl"));
  assert.ok(payload.packageBoundary.generatedArtifacts.includes("flutter-api-surface-review-readiness.csv"));
  assert.ok(payload.packageBoundary.generatedArtifacts.includes("flutter-task-owners.json"));
  assert.ok(payload.packageBoundary.generatedArtifacts.includes("flutter-task-owners-template.json"));
  assert.ok(payload.packageBoundary.generatedArtifacts.includes("flutter-task-owner-readiness.jsonl"));
  assert.ok(payload.packageBoundary.generatedArtifacts.includes("flutter-task-owner-readiness.csv"));
  assert.ok(payload.packageBoundary.generatedArtifacts.includes("flutter-task-evidence.json"));
  assert.ok(payload.packageBoundary.generatedArtifacts.includes("flutter-task-evidence-template.json"));
  assert.ok(payload.packageBoundary.generatedArtifacts.includes("flutter-task-evidence-readiness.jsonl"));
  assert.ok(payload.packageBoundary.generatedArtifacts.includes("flutter-task-evidence-readiness.csv"));
  assert.ok(payload.packageBoundary.generatedArtifacts.includes("flutter-task-readiness.jsonl"));
  assert.ok(payload.packageBoundary.generatedArtifacts.includes("flutter-task-readiness.csv"));
  assert.ok(payload.packageBoundary.generatedArtifacts.includes("arkts-permission-gaps.jsonl"));
  assert.ok(payload.packageBoundary.generatedArtifacts.includes("arkts-permission-gaps.csv"));
  assert.ok(payload.packageBoundary.generatedArtifacts.includes("arkts-permission-gap-owners.json"));
  assert.ok(payload.packageBoundary.generatedArtifacts.includes("arkts-permission-gap-owners-template.json"));
  assert.ok(payload.packageBoundary.generatedArtifacts.includes("arkts-permission-gap-owner-readiness.jsonl"));
  assert.ok(payload.packageBoundary.generatedArtifacts.includes("arkts-permission-gap-owner-readiness.csv"));
  assert.ok(payload.packageBoundary.generatedArtifacts.includes("arkts-permission-gap-evidence.json"));
  assert.ok(payload.packageBoundary.generatedArtifacts.includes("arkts-permission-gap-evidence-template.json"));
  assert.ok(payload.packageBoundary.generatedArtifacts.includes("arkts-permission-gap-evidence-readiness.jsonl"));
  assert.ok(payload.packageBoundary.generatedArtifacts.includes("arkts-permission-gap-evidence-readiness.csv"));
  assert.ok(payload.packageBoundary.generatedArtifacts.includes("react-native-migration-tasks.jsonl"));
  assert.ok(payload.packageBoundary.generatedArtifacts.includes("react-native-migration-tasks.csv"));
  assert.ok(payload.packageBoundary.generatedArtifacts.includes("react-native-task-owners.json"));
  assert.ok(payload.packageBoundary.generatedArtifacts.includes("react-native-task-owners-template.json"));
  assert.ok(payload.packageBoundary.generatedArtifacts.includes("react-native-task-owner-readiness.jsonl"));
  assert.ok(payload.packageBoundary.generatedArtifacts.includes("react-native-task-owner-readiness.csv"));
  assert.ok(payload.packageBoundary.generatedArtifacts.includes("react-native-task-evidence.json"));
  assert.ok(payload.packageBoundary.generatedArtifacts.includes("react-native-task-evidence-template.json"));
  assert.ok(payload.packageBoundary.generatedArtifacts.includes("react-native-task-evidence-readiness.jsonl"));
  assert.ok(payload.packageBoundary.generatedArtifacts.includes("react-native-task-evidence-readiness.csv"));
  assert.ok(payload.packageBoundary.generatedArtifacts.includes("react-native-task-readiness.jsonl"));
  assert.ok(payload.packageBoundary.generatedArtifacts.includes("react-native-task-readiness.csv"));
  assert.ok(payload.packageBoundary.generatedArtifacts.includes("deveco-build-log-tasks.jsonl"));
  assert.ok(payload.packageBoundary.generatedArtifacts.includes("deveco-build-log-tasks.csv"));
  assert.ok(payload.packageBoundary.generatedArtifacts.includes("deveco-build-log-owner-workload.jsonl"));
  assert.ok(payload.packageBoundary.generatedArtifacts.includes("deveco-build-log-owner-workload.csv"));
  assert.ok(payload.packageBoundary.generatedArtifacts.includes("deveco-build-log-task-owners.json"));
  assert.ok(payload.packageBoundary.generatedArtifacts.includes("deveco-build-log-task-owners-template.json"));
  assert.ok(payload.packageBoundary.generatedArtifacts.includes("deveco-build-log-task-owner-readiness.jsonl"));
  assert.ok(payload.packageBoundary.generatedArtifacts.includes("deveco-build-log-task-owner-readiness.csv"));
    assert.ok(payload.packageBoundary.generatedArtifacts.includes("deveco-build-log-task-evidence.json"));
    assert.ok(payload.packageBoundary.generatedArtifacts.includes("deveco-build-log-task-evidence-template.json"));
    assert.ok(payload.packageBoundary.generatedArtifacts.includes("deveco-build-log-task-evidence-readiness.jsonl"));
    assert.ok(payload.packageBoundary.generatedArtifacts.includes("deveco-build-log-task-evidence-readiness.csv"));
    assert.ok(payload.packageBoundary.generatedArtifacts.includes("deveco-build-log-task-readiness.jsonl"));
    assert.ok(payload.packageBoundary.generatedArtifacts.includes("deveco-build-log-task-readiness.csv"));
    assert.ok(payload.packageBoundary.generatedArtifacts.includes("android-validation-tasks.jsonl"));
  assert.ok(payload.packageBoundary.generatedArtifacts.includes("android-validation-tasks.csv"));
  assert.ok(payload.packageBoundary.generatedArtifacts.includes("android-validation-task-readiness.jsonl"));
  assert.ok(payload.packageBoundary.generatedArtifacts.includes("android-validation-task-readiness.csv"));
  assert.ok(payload.packageBoundary.generatedArtifacts.includes("android-validation-task-owners.json"));
  assert.ok(payload.packageBoundary.generatedArtifacts.includes("android-validation-task-owners-template.json"));
  assert.ok(payload.packageBoundary.generatedArtifacts.includes("android-validation-task-owner-readiness.jsonl"));
  assert.ok(payload.packageBoundary.generatedArtifacts.includes("android-validation-task-owner-readiness.csv"));
  assert.ok(payload.packageBoundary.generatedArtifacts.includes("android-validation-task-evidence.json"));
  assert.ok(payload.packageBoundary.generatedArtifacts.includes("android-validation-task-evidence-template.json"));
  assert.ok(payload.packageBoundary.generatedArtifacts.includes("android-validation-task-evidence-readiness.jsonl"));
  assert.ok(payload.packageBoundary.generatedArtifacts.includes("android-validation-task-evidence-readiness.csv"));
  assert.ok(payload.packageBoundary.generatedArtifacts.includes("materials-bundle-manifest.json"));
  assert.ok(payload.packageBoundary.generatedArtifacts.includes("materials-handoff-bundle"));
  assert.ok(payload.packageBoundary.generatedArtifacts.includes("compare.md"));
  assert.ok(payload.packageBoundary.generatedArtifacts.includes("history.md"));
  assert.ok(payload.packageBoundary.generatedArtifacts.includes("portfolio.md"));
  assert.ok(payload.packageBoundary.generatedArtifacts.includes("portfolio.jsonl"));
  assert.ok(payload.packageBoundary.generatedArtifacts.includes("portfolio.csv"));
  assert.ok(payload.packageBoundary.generatedArtifacts.includes("portfolio-owner-workload.jsonl"));
  assert.ok(payload.packageBoundary.generatedArtifacts.includes("portfolio-owner-workload.csv"));
  assert.ok(payload.packageBoundary.generatedArtifacts.includes("portfolio-owner-readiness.jsonl"));
  assert.ok(payload.packageBoundary.generatedArtifacts.includes("portfolio-owner-readiness.csv"));
  assert.ok(payload.packageBoundary.generatedArtifacts.includes("portfolio-bundle-manifest.json"));
  assert.ok(payload.packageBoundary.generatedArtifacts.includes("portfolio-owners.json"));
  assert.ok(payload.packageBoundary.generatedArtifacts.includes("portfolio-owners-template.json"));
  assert.ok(payload.releaseGates.required.includes("npm run check"));
  assert.ok(payload.releaseGates.required.includes("npm run pack:check"));
  assert.ok(payload.releaseGates.required.includes("npm run release:check"));
  assert.equal(payload.releaseGates.scripts.releaseSmoke, PACKAGE.scripts["release:smoke"]);
  assert.equal(payload.releaseGates.scripts.releaseCheck, PACKAGE.scripts["release:check"]);
  assert.equal(payload.ruleCoverage.totalRules, payload.evidence.ruleCount);
  assert.equal(payload.ruleCoverage.totalRules, payload.evidence.sourceCoverageGate.totalRules);
  assert.ok(payload.ruleCoverage.bySeverity.critical > 0);
  assert.ok(payload.ruleCoverage.bySeverity.high > 0);
  assert.ok(payload.ruleCoverage.bySeverity.medium > 0);
  assert.ok(payload.ruleCoverage.byArea.migration.ruleCount > 0);
  assert.ok(payload.ruleCoverage.byArea.submission.ruleCount > 0);
  assert.ok(payload.ruleCoverage.byArea.commercial.ruleCount > 0);
  assert.ok(payload.ruleCoverage.byArea.testing.ruleCount > 0);
  assert.ok(payload.ruleCoverage.byArea.migration.ruleIds.includes("stack.flutter"));
  assert.ok(payload.ruleCoverage.byArea.submission.ruleIds.includes("permission.sensitive"));
  assert.ok(payload.ruleCoverage.byArea.commercial.ruleIds.includes("commercial.iap"));
  assert.ok(payload.ruleCoverage.byArea.testing.ruleIds.includes("file.access"));
  assert.ok(payload.ruleCoverage.byImpact.migration.ruleIds.includes("deveco.structure_consistency"));
  assert.ok(payload.ruleCoverage.byImpact.submission.ruleIds.includes("submission.privacy_material_missing"));
  assert.ok(payload.ruleCoverage.byImpact.deviceTesting.ruleIds.includes("push.detected"));
  assert.equal(payload.ruleCoverage.releaseReadiness.highOrCriticalRuleCount, payload.ruleCoverage.bySeverity.critical + payload.ruleCoverage.bySeverity.high);
  assert.equal(payload.ruleCoverage.releaseReadiness.officialBackedRuleCount, payload.evidence.sourceCoverageGate.totalRules);
  assert.equal(payload.ruleCoverage.releaseReadiness.fieldFeedbackBackedRuleCount, payload.evidence.sourceCoverageGate.totalRules);
  assert.equal(payload.ruleCoverage.releaseReadiness.strongDecisionGradeRuleCount, payload.evidence.sourceCoverageGate.totalRules);
  assert.equal(payload.ruleCoverage.releaseReadiness.sourceCoverageGateOk, true);
  assert.equal(payload.evidence.ruleCount, payload.evidence.sourceCoverageGate.totalRules);
  assert.equal(payload.evidence.sourceCount, SOURCE_REGISTRY.length);
  assert.equal(payload.evidence.fieldFeedbackSourceCount, SOURCE_REGISTRY.filter((source) => source.type === "community" || String(source.url || "").includes("/issues")).length);
  assert.equal(payload.evidence.sourceCoverageGate.ok, true);
  assert.deepEqual(payload.evidence.sourceCoverageGate.failedChecks, []);
  assert.equal(payload.evidence.sourceCoverageGate.researchTaskCount, 0);
});

test("roadmap returns product status, release gates and known limits", () => {
  const result = run(["roadmap", "--json"]);
  assert.equal(result.status, 0, result.stderr);
  const payload = JSON.parse(result.stdout);
  assert.equal(payload.ok, true);
  assert.equal(payload.packageName, PACKAGE.name);
  assert.equal(payload.version, PACKAGE.version);
  assert.equal(payload.offline, true);
  assert.equal(payload.authRequired, false);
  assert.equal(payload.productStatus.source, "data/product-roadmap.json");
  assert.equal(payload.productStatus.schemaVersion, PRODUCT_ROADMAP.schemaVersion);
  assert.equal(payload.productStatus.reviewedAt, PRODUCT_ROADMAP.reviewedAt);
  assert.equal(payload.productStatus.capabilityCount, PRODUCT_ROADMAP.capabilities.length);
  assert.equal(payload.productStatus.milestoneCount, PRODUCT_ROADMAP.nextMilestones.length);
  assert.deepEqual(payload.productStatus.validationErrors, []);
  for (const capabilityId of PRODUCT_ROADMAP.requiredCapabilityIds) {
    assert.ok(payload.productStatus.requiredCapabilityIds.includes(capabilityId), `roadmap productStatus missing required capability: ${capabilityId}`);
  }
  assert.equal(payload.releaseReadiness.status, "ready_with_limits");
  assert.ok(payload.releaseReadiness.gateSummary.pass >= 1);
  assert.ok(payload.statusSummary.shipped > 0);
  assert.ok(payload.statusSummary.partial > 0);
  assert.ok(payload.statusSummary.planned > 0);

  const gates = new Map(payload.releaseReadiness.gates.map((gate) => [gate.id, gate]));
  for (const gateId of ["product.status_metadata", "package.metadata", "runtime.paths_contract", "manifest.command_surface", "doctor.health_contract", "source.coverage_gate", "pack.check_defined", "release.smoke_defined"]) {
    assert.ok(gates.has(gateId), `roadmap missing gate: ${gateId}`);
    assert.ok(["pass", "warn", "planned"].includes(gates.get(gateId).status), `roadmap gate should not fail: ${gateId}`);
    assert.ok(gates.get(gateId).evidence.length > 0, `roadmap gate missing evidence: ${gateId}`);
  }
  assert.match(gates.get("release.smoke_defined").nextAction, /roadmap does not execute/i);

  const capabilities = new Map(payload.capabilities.map((item) => [item.id, item]));
  for (const capabilityId of PRODUCT_ROADMAP.requiredCapabilityIds) {
    assert.ok(capabilities.has(capabilityId), `roadmap missing required metadata capability: ${capabilityId}`);
  }
  for (const capabilityId of ["release_packaging", "project_profile", "real_project_scan", "report_compare", "local_history_index", "cross_project_history_aggregation", "materials_generation", "team_ci_adoption", "source_evidence_gate", "sarif_action_plan", "deveco_plugin", "web_api_saas"]) {
    assert.ok(capabilities.has(capabilityId), `roadmap missing capability: ${capabilityId}`);
    assert.ok(capabilities.get(capabilityId).evidence.length > 0, `roadmap capability missing evidence: ${capabilityId}`);
    assert.ok(capabilities.get(capabilityId).limits.length > 0, `roadmap capability missing limits: ${capabilityId}`);
    assert.ok(capabilities.get(capabilityId).nextActions.length > 0, `roadmap capability missing nextActions: ${capabilityId}`);
  }
  assert.equal(capabilities.get("project_profile").status, "shipped");
  assert.equal(capabilities.get("real_project_scan").status, "shipped");
  assert.equal(capabilities.get("report_compare").status, "shipped");
  assert.equal(capabilities.get("local_history_index").status, "shipped");
  assert.equal(capabilities.get("cross_project_history_aggregation").status, "shipped");
  assert.equal(capabilities.get("team_history").status, "partial");
  assert.equal(capabilities.get("deveco_plugin").status, "planned");
  assert.equal(capabilities.get("web_api_saas").status, "planned");
  assert.equal(capabilities.get("project_profile").declaredStatus, "shipped");
  assert.equal(capabilities.get("project_profile").requirements.ok, true);
  assert.ok(payload.knownLimits.some((item) => item.includes("does not run npm test")));
  assert.ok(payload.nextMilestones.some((item) => item.id === "product_status_metadata"));

  const tempDir = makeTempDir();
  try {
    const out = path.join(tempDir, "roadmap.md");
    const markdown = run(["roadmap", "--format", "markdown", "--out", out]);
    assert.equal(markdown.status, 0, markdown.stderr);
    assert.equal(markdown.stdout, "");
    const content = fs.readFileSync(out, "utf-8");
    assert.match(content, /产品状态自审计/);
    assert.match(content, /状态来源：data\/product-roadmap\.json/);
    assert.match(content, /发布门禁/);
    assert.match(content, /能力状态/);
    assert.match(content, /已知限制/);
    assert.match(content, /下一里程碑/);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("profile returns automatic project shape with evidence and risk snapshot", () => {
  const result = run(["profile", "examples/harmonyos-entry", "--json"]);
  assert.equal(result.status, 0, result.stderr);
  const payload = JSON.parse(result.stdout);
  assert.equal(payload.manualInputRequired, false);
  assert.equal(payload.offline, true);
  assert.equal(payload.summary.primaryStack, "HarmonyOS");
  assert.ok(payload.summary.stacks.includes("HarmonyOS"));
  assert.equal(payload.summary.confidence, "high");
  assert.ok(payload.summary.detectedFileCount >= 5);
  assert.ok(payload.summary.riskSurfaceCount >= 4);
  assert.ok(payload.summary.findingCount > 0);
  assert.equal(payload.summary.maxSeverity, payload.riskSnapshot.maxSeverity);
  assert.ok(payload.riskSnapshot.totalFindings > 0);
  assert.ok(payload.riskSnapshot.highOrCriticalCount > 0);
  assert.ok(payload.nextCommands.some((command) => command.includes("harmonyos-radar scan")));
  assert.ok(payload.limitations.some((item) => item.includes("local files")));

  const stack = payload.stacks.find((item) => item.name === "HarmonyOS");
  assert.equal(stack.confidence, "high");
  assert.ok(stack.signals.includes("module.json5"));
  assert.ok(stack.evidence.some((item) => item.file.includes("module.json5") || item.file.includes("oh-package.json5")));

  const surfaces = new Map(payload.surfaces.map((surface) => [surface.id, surface]));
  for (const surfaceId of ["harmonyos_structure", "android_migration_source", "permissions_privacy", "sdk_dependencies", "account_identity", "commercialization", "react_native_bridge", "arkts_api", "device_testing"]) {
    assert.ok(surfaces.has(surfaceId), `profile missing surface: ${surfaceId}`);
  }
  assert.notEqual(surfaces.get("harmonyos_structure").status, "absent");
  assert.notEqual(surfaces.get("permissions_privacy").status, "absent");
  assert.notEqual(surfaces.get("sdk_dependencies").status, "absent");
  assert.notEqual(surfaces.get("commercialization").status, "absent");
  assert.notEqual(surfaces.get("arkts_api").status, "absent");
  assert.notEqual(surfaces.get("device_testing").status, "absent");
  assert.ok(surfaces.get("permissions_privacy").evidence.length > 0);
  assert.ok(surfaces.get("sdk_dependencies").nextActions.length > 0);

  const android = run(["profile", "examples/android-native", "--json"]);
  assert.equal(android.status, 0, android.stderr);
  const androidPayload = JSON.parse(android.stdout);
  assert.ok(androidPayload.summary.stacks.includes("Android"));
  const androidSurface = androidPayload.surfaces.find((surface) => surface.id === "android_migration_source");
  assert.equal(androidSurface.status, "review");
  assert.ok(androidSurface.facts.componentCount >= 8);
  assert.ok(androidSurface.facts.webViewSignalCount >= 8);
  assert.ok(androidSurface.facts.locationSignalCount >= 8);
  assert.ok(androidSurface.facts.shareIntentCount >= 5);
  assert.equal(androidSurface.facts.shareIntentValidationIssueCount, 1);
  assert.ok(androidSurface.facts.notificationSignalCount >= 3);
  assert.equal(androidSurface.facts.providerBoundaryCount, 1);
  assert.ok(androidSurface.facts.backgroundTaskSignalCount >= 10);
  assert.ok(androidSurface.facts.storageSignalCount >= 3);
  assert.ok(androidSurface.facts.mediaSignalCount >= 8);
  assert.ok(androidSurface.facts.deviceCapabilitySignalCount >= 8);
  assert.ok(androidSurface.facts.securitySignalCount >= 8);
  assert.ok(androidSurface.evidence.some((item) => item.file.includes("AndroidManifest.xml")));
  const accountIdentitySurface = androidPayload.surfaces.find((surface) => surface.id === "account_identity");
  assert.equal(accountIdentitySurface.status, "review");
  assert.ok(accountIdentitySurface.facts.accountAuthDependencyCount >= 2);
  assert.ok(accountIdentitySurface.facts.oauthCallbackCount >= 1);
  assert.ok(accountIdentitySurface.facts.providers.includes("Google"));

  const tempDir = makeTempDir();
  try {
    const out = path.join(tempDir, "profile.md");
    const markdown = run(["profile", "examples/android-native", "--format", "markdown", "--out", out]);
    assert.equal(markdown.status, 0, markdown.stderr);
    assert.equal(markdown.stdout, "");
    const content = fs.readFileSync(out, "utf-8");
    assert.match(content, /鸿蒙迁移项目画像/);
    assert.match(content, /手填画像：不需要/);
    assert.match(content, /Android 原生迁移源/);
    assert.match(content, /下一步命令/);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }

  const missing = run(["profile", "--json"]);
  assert.equal(missing.status, 1);
  expectJsonError(missing, "missing_argument", /profile requires <projectPath>/);
});

test("top-level help and version commands are stable", () => {
  const help = run(["--help"]);
  assert.equal(help.status, 0, help.stderr);
  assert.match(help.stdout, /Usage:/);
  assert.match(help.stdout, /harmonyos-radar profile <projectPath>/);
  assert.match(help.stdout, /harmonyos-radar compare <baseReport\.json> <currentReport\.json>/);
  assert.match(help.stdout, /harmonyos-radar history <reportsDir>/);
  assert.match(help.stdout, /harmonyos-radar portfolio <historiesDir>/);
  assert.match(help.stdout, /\[--format json\|markdown\|jsonl\|csv\|owner-workload-jsonl\|owner-workload-csv\|owner-readiness-jsonl\|owner-readiness-csv\]/);
  assert.match(help.stdout, /\[--bundle-out <dir>\]/);
  assert.match(help.stdout, /\[--fail-on-owner-gaps\]/);
  assert.match(help.stdout, /\[--owners <owners\.json>\]/);
  assert.match(help.stdout, /\[--owners-template\]/);
  assert.match(help.stdout, /harmonyos-radar toolchain <projectPath>/);
  assert.match(help.stdout, /\[--install <artifact>\] \[--launch-bundle <bundleName>\] \[--launch-ability <abilityName>\] \[--permission-evidence <file>\]/);
  assert.match(help.stdout, /\[--require-build\] \[--require-hvigor\] \[--require-device\] \[--require-signing\] \[--require-privacy-profile\] \[--require-install\] \[--require-launch\] \[--require-permission-evidence\] \[--probe-device-shell\]/);
  assert.match(help.stdout, /harmonyos-radar scan <projectPath>/);
  assert.match(help.stdout, /harmonyos-radar manifest \[--json\]/);
  assert.match(help.stdout, /harmonyos-radar roadmap \[--json\] \[--format json\|markdown\] \[--out <file>\]/);
  assert.match(help.stdout, /harmonyos-radar sources \[--json\]/);
  assert.match(help.stdout, /harmonyos-radar sources verify \[--json\]/);
  assert.match(help.stdout, /harmonyos-radar sources coverage \[--json\] \[--format json\|markdown\] \[--out <file>\] \[--fail-on-gaps\]/);
  assert.match(help.stdout, /harmonyos-radar explain <ruleId> \[--json\] \[--format json\|markdown\] \[--out <file>\]/);
  assert.match(help.stdout, /harmonyos-radar portfolio <historiesDir> .* \[--bundle-out <dir>\] \[--force\]/);
  assert.match(help.stdout, /harmonyos-radar materials <projectPath> \[--json\]/);
  assert.match(help.stdout, /\[--format json\|markdown\|flutter-migration-tasks-jsonl\|flutter-migration-tasks-csv\|flutter-channel-contracts-jsonl\|flutter-channel-contracts-csv\|flutter-api-surface-review-readiness-jsonl\|flutter-api-surface-review-readiness-csv\|flutter-task-owner-readiness-jsonl\|flutter-task-owner-readiness-csv\|flutter-task-evidence-readiness-jsonl\|flutter-task-evidence-readiness-csv\|flutter-task-readiness-jsonl\|flutter-task-readiness-csv\|arkts-permission-gaps-jsonl\|arkts-permission-gaps-csv\|arkts-permission-gap-owner-readiness-jsonl\|arkts-permission-gap-owner-readiness-csv\|arkts-permission-gap-evidence-readiness-jsonl\|arkts-permission-gap-evidence-readiness-csv\|react-native-tasks-jsonl/);
  assert.match(help.stdout, /\[--flutter-api-surface-review <review\.json>\] \[--flutter-api-surface-review-template\] \[--fail-on-flutter-api-surface-review-gaps\]/);
  assert.match(help.stdout, /\[--flutter-task-owners <owners\.json>\] \[--flutter-task-owners-template\] \[--fail-on-flutter-task-owner-gaps\]/);
  assert.match(help.stdout, /\[--flutter-task-evidence <evidence\.json>\] \[--flutter-task-evidence-template\] \[--fail-on-flutter-task-evidence-gaps\]/);
  assert.match(help.stdout, /\[--fail-on-flutter-task-readiness-gaps\]/);
  assert.match(help.stdout, /\[--arkts-permission-gap-owners <owners\.json>\] \[--arkts-permission-gap-owners-template\] \[--fail-on-arkts-permission-gap-owner-gaps\]/);
  assert.match(help.stdout, /\[--arkts-permission-gap-evidence <evidence\.json>\] \[--arkts-permission-gap-evidence-template\] \[--fail-on-arkts-permission-gap-evidence-gaps\]/);
  assert.match(help.stdout, /\[--react-native-task-owners <owners\.json>\] \[--react-native-task-owners-template\] \[--fail-on-react-native-task-owner-gaps\]/);
  assert.match(help.stdout, /\[--task-evidence <evidence\.json>\] \[--task-evidence-template\] \[--fail-on-task-evidence-gaps\] \[--fail-on-task-readiness-gaps\]/);

  const shortHelp = run(["-h"]);
  assert.equal(shortHelp.status, 0, shortHelp.stderr);
  assert.match(shortHelp.stdout, /Examples:/);

  const version = run(["--version"]);
  assert.equal(version.status, 0, version.stderr);
  assert.equal(version.stdout.trim(), PACKAGE.version);

  const shortVersion = run(["-V"]);
  assert.equal(shortVersion.status, 0, shortVersion.stderr);
  assert.equal(shortVersion.stdout.trim(), PACKAGE.version);

  const json = run(["version", "--json"]);
  assert.equal(json.status, 0, json.stderr);
  const payload = JSON.parse(json.stdout);
  assert.equal(payload.name, PACKAGE.name);
  assert.equal(payload.bin, "harmonyos-radar");
  assert.equal(payload.version, PACKAGE.version);
});

test("json mode returns machine-readable errors without stderr noise", () => {
  const missingProject = run(["scan", "--json"]);
  expectJsonError(missingProject, "missing_argument", /scan requires <projectPath>/);

  const unknownFlag = run(["--json", "--bad"]);
  expectJsonError(unknownFlag, "unknown_flag", /unknown flag: --bad/);

  const missingFormatValue = run(["--json", "--format"]);
  expectJsonError(missingFormatValue, "missing_flag_value", /--format requires a value/);

  const invalidProject = run(["scan", "examples/does-not-exist", "--format", "json"]);
  expectJsonError(invalidProject, "invalid_project_path", /project path is not a directory/);

  const human = run(["scan"]);
  assert.equal(human.status, 1);
  assert.equal(human.stdout, "");
  assert.match(human.stderr, /harmonyos-radar: scan requires <projectPath>/);

  const tempDir = makeTempDir();
  try {
    const config = path.join(tempDir, "secret-config.json");
    fs.writeFileSync(config, JSON.stringify({
      rules: {
        "config.build_profile_signing": { severity: "token=super-secret-value" }
      }
    }));

    const invalidConfig = run(["scan", "examples/harmonyos-entry", "--json", "--config", config]);
    const payload = expectJsonError(invalidConfig, "invalid_config", /invalid severity for rule config\.build_profile_signing/);
    assert.match(payload.error.message, /token=\[REDACTED\]/);
    assert.doesNotMatch(payload.error.message, /super-secret-value/);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("scan json output tolerates closed stdout pipes without EPIPE stack traces", async () => {
  const result = await runWithClosedStdout(["scan", "examples/android-native", "--json"]);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.signal, null);
  assert.ok(result.stdout.length > 0);
  assert.doesNotMatch(result.stderr, /EPIPE|ERR_STREAM_DESTROYED|Unhandled 'error' event|broken pipe|Node\.js/i);
});

test("init writes config template and real baseline with overwrite protection", () => {
  const tempDir = makeTempDir();
  const config = path.join(tempDir, "harmonyos-radar.config.json");
  const baseline = path.join(tempDir, "harmonyos-radar-baseline.json");
  try {
    const result = run(["init", "examples/harmonyos-entry", "--json", "--config-out", config, "--baseline-out", baseline]);
    assert.equal(result.status, 0, result.stderr);
    const payload = JSON.parse(result.stdout);
    assert.equal(payload.ok, true);
    assert.equal(payload.overwritten, false);
    assert.equal(payload.configPath, config);
    assert.equal(payload.baselinePath, baseline);
    assert.ok(payload.baselineFindings > 0);

    const configPayload = JSON.parse(fs.readFileSync(config, "utf-8"));
    assert.equal(configPayload.failOn, "high");
    assert.equal(configPayload.rules["dependency.sdk_matrix_risk"].enabled, true);
    assert.equal(configPayload.rules["dependency.lockfile_coverage"].severity, "high");
    assert.equal(configPayload.rules["dependency.lockfile_consistency"].severity, "high");

    const baselinePayload = JSON.parse(fs.readFileSync(baseline, "utf-8"));
    assert.equal(baselinePayload.tool, "harmonyos-radar");
    assert.ok(baselinePayload.summary.totalFindings > 0);
    assert.ok(baselinePayload.scan.detectedFiles.includes("oh-package.json5"));
    assert.ok(baselinePayload.findings.every((finding) => finding.fingerprint));

    const blocked = run(["init", "examples/harmonyos-entry", "--json", "--config-out", config, "--baseline-out", baseline]);
    assert.equal(blocked.status, 1);
    expectJsonError(blocked, "write_conflict", /refusing to overwrite existing file/);

    const forced = run(["init", "examples/harmonyos-entry", "--json", "--config-out", config, "--baseline-out", baseline, "--force"]);
    assert.equal(forced.status, 0, forced.stderr);
    assert.equal(JSON.parse(forced.stdout).overwritten, true);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("init can generate GitHub and Gitee CI workflows safely", () => {
  const tempDir = makeTempDir();
  const project = path.join(tempDir, "project");
  try {
    copyDirSync(path.join(ROOT, "examples", "harmonyos-entry"), project);

    const result = run(["init", project, "--ci", "all", "--json"]);
    assert.equal(result.status, 0, result.stderr);
    const payload = JSON.parse(result.stdout);
    assert.equal(payload.ok, true);
    assert.equal(payload.ciFiles.length, 2);
    assert.deepEqual(new Set(payload.ciFiles.map((file) => file.provider)), new Set(["github", "gitee"]));

    const config = path.join(project, "harmonyos-radar.config.json");
    const baseline = path.join(project, "harmonyos-radar-baseline.json");
    const githubWorkflow = path.join(project, ".github", "workflows", "harmonyos-radar.yml");
    const giteeWorkflow = path.join(project, ".workflow", "harmonyos-radar.yml");
    assert.ok(fs.existsSync(config));
    assert.ok(fs.existsSync(baseline));
    assert.ok(fs.existsSync(githubWorkflow));
    assert.ok(fs.existsSync(giteeWorkflow));

    const packageVersionPattern = PACKAGE.version.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const github = fs.readFileSync(githubWorkflow, "utf-8");
    assert.match(github, /actions\/checkout@v6/);
    assert.match(github, /actions\/upload-artifact@v4/);
    assert.match(github, /github\/codeql-action\/upload-sarif@v3/);
    assert.match(github, new RegExp(`npx --yes harmonyos-migration-radar@${packageVersionPattern} sources coverage --json --fail-on-gaps --out harmonyos-source-coverage\\.json`));
    assert.match(github, /harmonyos-source-coverage\.json/);
    assert.match(github, new RegExp(`npx --yes harmonyos-migration-radar@${packageVersionPattern} scan \\.`));
    assert.match(github, /--config harmonyos-radar\.config\.json/);
    assert.match(github, /--baseline harmonyos-radar-baseline\.json/);
    assert.match(github, /--format json/);
    assert.match(github, /--out harmonyos-radar-report\.json/);
    assert.match(github, /--format action-plan/);
    assert.match(github, /--out harmonyos-action-plan\.md/);
    assert.match(github, /--format sarif/);
    assert.match(github, /--out harmonyos-radar\.sarif/);
    assert.match(github, /--fail-on high/);
    assert.ok(github.indexOf("sources coverage") < github.indexOf("scan ."));
    assert.ok(github.indexOf("--format json") < github.indexOf("--format action-plan"));
    assert.ok(github.indexOf("--format action-plan") < github.indexOf("--format sarif"));
    assert.ok(github.indexOf("--fail-on high") > github.indexOf("--format sarif"));

    const gitee = fs.readFileSync(giteeWorkflow, "utf-8");
    assert.match(gitee, /stages:/);
    assert.match(gitee, /matchType: PRECISE/);
    assert.match(gitee, /stage:/);
    assert.match(gitee, /shell@agent/);
    assert.match(gitee, new RegExp(`npx --yes harmonyos-migration-radar@${packageVersionPattern} sources coverage --json --fail-on-gaps --out harmonyos-source-coverage\\.json`));
    assert.match(gitee, /harmonyos-source-coverage\.json/);
    assert.match(gitee, new RegExp(`npx --yes harmonyos-migration-radar@${packageVersionPattern} scan \\.`));
    assert.match(gitee, /--config harmonyos-radar\.config\.json/);
    assert.match(gitee, /--baseline harmonyos-radar-baseline\.json/);
    assert.match(gitee, /--format json/);
    assert.match(gitee, /--out harmonyos-radar-report\.json/);
    assert.match(gitee, /--format action-plan/);
    assert.match(gitee, /--out harmonyos-action-plan\.md/);
    assert.match(gitee, /--format sarif/);
    assert.match(gitee, /--out harmonyos-radar\.sarif/);
    assert.match(gitee, /--fail-on high/);
    assert.ok(gitee.indexOf("sources coverage") < gitee.indexOf("scan ."));

    const ciConfig = JSON.parse(fs.readFileSync(config, "utf-8"));
    assert.equal(ciConfig.rules["dependency.lockfile_coverage"].severity, "high");
    assert.equal(ciConfig.rules["dependency.lockfile_consistency"].severity, "high");

    fs.writeFileSync(path.join(project, "harmonyos-radar-report.json"), "{}");
    fs.writeFileSync(path.join(project, "harmonyos-source-coverage.json"), "{}");
    fs.writeFileSync(path.join(project, "harmonyos-action-plan.md"), "# generated");
    fs.writeFileSync(path.join(project, "harmonyos-radar.sarif"), "{}");
    fs.writeFileSync(path.join(project, "harmonyos-materials.json"), "{}");
    fs.writeFileSync(path.join(project, "materials-bundle-manifest.json"), "{}");
    fs.writeFileSync(path.join(project, "flutter-migration-tasks.jsonl"), "{}\n");
    fs.writeFileSync(path.join(project, "flutter-migration-tasks.csv"), "id\n");
    fs.writeFileSync(path.join(project, "flutter-channel-contracts.jsonl"), "{}\n");
    fs.writeFileSync(path.join(project, "flutter-channel-contracts.csv"), "recordType\n");
    fs.writeFileSync(path.join(project, "flutter-api-surface-review.json"), "{}\n");
    fs.writeFileSync(path.join(project, "flutter-api-surface-review-template.json"), "{}\n");
    fs.writeFileSync(path.join(project, "flutter-api-surface-review-readiness.jsonl"), "{}\n");
    fs.writeFileSync(path.join(project, "flutter-api-surface-review-readiness.csv"), "recordType\n");
    fs.writeFileSync(path.join(project, "flutter-task-owners.json"), "{}\n");
    fs.writeFileSync(path.join(project, "flutter-task-owners-template.json"), "{}\n");
    fs.writeFileSync(path.join(project, "flutter-task-owner-readiness.jsonl"), "{}\n");
    fs.writeFileSync(path.join(project, "flutter-task-owner-readiness.csv"), "recordType\n");
    fs.writeFileSync(path.join(project, "flutter-task-evidence.json"), "{}\n");
    fs.writeFileSync(path.join(project, "flutter-task-evidence-template.json"), "{}\n");
    fs.writeFileSync(path.join(project, "flutter-task-evidence-readiness.jsonl"), "{}\n");
    fs.writeFileSync(path.join(project, "flutter-task-evidence-readiness.csv"), "recordType\n");
    fs.writeFileSync(path.join(project, "flutter-task-readiness.jsonl"), "{}\n");
    fs.writeFileSync(path.join(project, "flutter-task-readiness.csv"), "recordType\n");
    fs.writeFileSync(path.join(project, "arkts-permission-gaps.jsonl"), "{}\n");
    fs.writeFileSync(path.join(project, "arkts-permission-gaps.csv"), "recordType\n");
    fs.writeFileSync(path.join(project, "arkts-permission-gap-owners.json"), "{}\n");
    fs.writeFileSync(path.join(project, "arkts-permission-gap-owners-template.json"), "{}\n");
    fs.writeFileSync(path.join(project, "arkts-permission-gap-owner-readiness.jsonl"), "{}\n");
    fs.writeFileSync(path.join(project, "arkts-permission-gap-owner-readiness.csv"), "recordType\n");
    fs.writeFileSync(path.join(project, "arkts-permission-gap-evidence.json"), "{}\n");
    fs.writeFileSync(path.join(project, "arkts-permission-gap-evidence-template.json"), "{}\n");
    fs.writeFileSync(path.join(project, "arkts-permission-gap-evidence-readiness.jsonl"), "{}\n");
    fs.writeFileSync(path.join(project, "arkts-permission-gap-evidence-readiness.csv"), "recordType\n");
    fs.writeFileSync(path.join(project, "react-native-migration-tasks.jsonl"), "{}\n");
    fs.writeFileSync(path.join(project, "react-native-migration-tasks.csv"), "id\n");
    fs.writeFileSync(path.join(project, "react-native-task-owners.json"), "{}\n");
    fs.writeFileSync(path.join(project, "react-native-task-owners-template.json"), "{}\n");
    fs.writeFileSync(path.join(project, "react-native-task-owner-readiness.jsonl"), "{}\n");
    fs.writeFileSync(path.join(project, "react-native-task-owner-readiness.csv"), "recordType\n");
    fs.writeFileSync(path.join(project, "react-native-task-evidence.json"), "{}\n");
    fs.writeFileSync(path.join(project, "react-native-task-evidence-template.json"), "{}\n");
    fs.writeFileSync(path.join(project, "react-native-task-evidence-readiness.jsonl"), "{}\n");
    fs.writeFileSync(path.join(project, "react-native-task-evidence-readiness.csv"), "recordType\n");
    fs.writeFileSync(path.join(project, "react-native-task-readiness.jsonl"), "{}\n");
    fs.writeFileSync(path.join(project, "react-native-task-readiness.csv"), "recordType\n");
    fs.writeFileSync(path.join(project, "deveco-build-log-tasks.jsonl"), "{}\n");
    fs.writeFileSync(path.join(project, "deveco-build-log-tasks.csv"), "id\n");
    fs.writeFileSync(path.join(project, "deveco-build-log-owner-workload.jsonl"), "{}\n");
    fs.writeFileSync(path.join(project, "deveco-build-log-owner-workload.csv"), "id\n");
    fs.writeFileSync(path.join(project, "deveco-build-log-task-owners.json"), "{}\n");
    fs.writeFileSync(path.join(project, "deveco-build-log-task-owners-template.json"), "{}\n");
    fs.writeFileSync(path.join(project, "deveco-build-log-task-owner-readiness.jsonl"), "{}\n");
    fs.writeFileSync(path.join(project, "deveco-build-log-task-owner-readiness.csv"), "recordType\n");
    fs.writeFileSync(path.join(project, "deveco-build-log-task-evidence.json"), "{}\n");
    fs.writeFileSync(path.join(project, "deveco-build-log-task-evidence-template.json"), "{}\n");
    fs.writeFileSync(path.join(project, "deveco-build-log-task-evidence-readiness.jsonl"), "{}\n");
    fs.writeFileSync(path.join(project, "deveco-build-log-task-evidence-readiness.csv"), "recordType\n");
    fs.writeFileSync(path.join(project, "deveco-build-log-task-readiness.jsonl"), "{}\n");
    fs.writeFileSync(path.join(project, "deveco-build-log-task-readiness.csv"), "recordType\n");
    fs.writeFileSync(path.join(project, "android-validation-tasks.jsonl"), "{}\n");
    fs.writeFileSync(path.join(project, "android-validation-tasks.csv"), "id\n");
    fs.writeFileSync(path.join(project, "android-validation-task-readiness.jsonl"), "{}\n");
    fs.writeFileSync(path.join(project, "android-validation-task-readiness.csv"), "recordType\n");
    fs.writeFileSync(path.join(project, "android-validation-task-owners.json"), "{}\n");
    fs.writeFileSync(path.join(project, "android-validation-task-owners-template.json"), "{}\n");
    fs.writeFileSync(path.join(project, "android-validation-task-owner-readiness.jsonl"), "{}\n");
    fs.writeFileSync(path.join(project, "android-validation-task-owner-readiness.csv"), "recordType\n");
    fs.writeFileSync(path.join(project, "android-validation-task-evidence.json"), "{}\n");
    fs.writeFileSync(path.join(project, "android-validation-task-evidence-template.json"), "{}\n");
    fs.writeFileSync(path.join(project, "android-validation-task-evidence-readiness.jsonl"), "{}\n");
    fs.writeFileSync(path.join(project, "android-validation-task-evidence-readiness.csv"), "recordType\n");
    fs.mkdirSync(path.join(project, "materials-handoff-bundle"));
    fs.writeFileSync(path.join(project, "materials-handoff-bundle", "materials-bundle-manifest.json"), "{}");
    fs.writeFileSync(path.join(project, "compare.md"), "# generated");
    fs.writeFileSync(path.join(project, "history.md"), "# generated");
    fs.writeFileSync(path.join(project, "portfolio.md"), "# generated");
    fs.writeFileSync(path.join(project, "portfolio.jsonl"), "{}\n");
    fs.writeFileSync(path.join(project, "portfolio.csv"), "id\n");
    fs.writeFileSync(path.join(project, "portfolio-owner-workload.jsonl"), "{}\n");
    fs.writeFileSync(path.join(project, "portfolio-owner-workload.csv"), "id\n");
    fs.writeFileSync(path.join(project, "portfolio-owner-readiness.jsonl"), "{}\n");
    fs.writeFileSync(path.join(project, "portfolio-owner-readiness.csv"), "id\n");
    fs.writeFileSync(path.join(project, "portfolio-owners.json"), "{}\n");
    fs.writeFileSync(path.join(project, "portfolio-owners-template.json"), "{}\n");

    const rescan = run(["scan", project, "--json", "--baseline", baseline]);
    assert.equal(rescan.status, 0, rescan.stderr);
    const rescanReport = JSON.parse(rescan.stdout);
    assert.equal(rescanReport.baseline.newFindings, 0);
    assert.ok(!rescanReport.scan.detectedFiles.some((file) => file.includes("harmonyos-radar")));
    assert.ok(!rescanReport.scan.detectedFiles.some((file) => file.includes("flutter-channel-contracts")));
    assert.ok(!rescanReport.scan.detectedFiles.some((file) => file.includes("flutter-api-surface-review")));
    assert.ok(!rescanReport.scan.detectedFiles.some((file) => file.includes("flutter-task-owner")));
    assert.ok(!rescanReport.scan.detectedFiles.some((file) => file.includes("flutter-task-evidence")));
    assert.ok(!rescanReport.scan.detectedFiles.some((file) => file.includes("flutter-task-readiness")));
    assert.ok(!rescanReport.scan.detectedFiles.some((file) => file.includes("react-native-task-owner")));
    assert.ok(!rescanReport.scan.detectedFiles.some((file) => file.includes("react-native-task-evidence")));
    assert.ok(!rescanReport.scan.detectedFiles.some((file) => file.includes("react-native-task-readiness")));
    assert.ok(!rescanReport.findings.some((finding) => {
      return finding.evidence.some((item) => String(item.file || "").includes("harmonyos-radar"));
    }));

    fs.rmSync(config, { force: true });
    fs.rmSync(baseline, { force: true });
    const blocked = run(["init", project, "--ci", "github", "--json"]);
    assert.equal(blocked.status, 1);
    expectJsonError(blocked, "write_conflict", /refusing to overwrite existing file: .*harmonyos-radar\.yml/);

    const forced = run(["init", project, "--ci", "github", "--json", "--force"]);
    assert.equal(forced.status, 0, forced.stderr);
    assert.deepEqual(JSON.parse(forced.stdout).ciFiles.map((file) => file.provider), ["github"]);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("init --ci rejects config and baseline paths outside the project", () => {
  const tempDir = makeTempDir();
  const project = path.join(tempDir, "project");
  try {
    copyDirSync(path.join(ROOT, "examples", "harmonyos-entry"), project);
    const outsideConfig = path.join(tempDir, "outside-config.json");
    const blockedConfig = run(["init", project, "--ci", "github", "--json", "--config-out", outsideConfig]);
    assert.equal(blockedConfig.status, 1);
    expectJsonError(blockedConfig, "invalid_output_path", /CI workflow requires config file inside project/);

    const outsideBaseline = path.join(tempDir, "outside-baseline.json");
    const blockedBaseline = run(["init", project, "--ci", "github", "--json", "--baseline-out", outsideBaseline]);
    assert.equal(blockedBaseline.status, 1);
    expectJsonError(blockedBaseline, "invalid_output_path", /CI workflow requires baseline file inside project/);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("verify confirms initialized CI project and ignores generated outputs", () => {
  const tempDir = makeTempDir();
  const project = path.join(tempDir, "project");
  try {
    copyDirSync(path.join(ROOT, "examples", "harmonyos-entry"), project);
    const init = run(["init", project, "--ci", "all", "--json"]);
    assert.equal(init.status, 0, init.stderr);

    fs.writeFileSync(path.join(project, "harmonyos-radar-report.json"), "{}");
    fs.writeFileSync(path.join(project, "harmonyos-source-coverage.json"), "{}");
    fs.writeFileSync(path.join(project, "harmonyos-action-plan.md"), "# generated");
    fs.writeFileSync(path.join(project, "harmonyos-radar.sarif"), "{}");
    fs.writeFileSync(path.join(project, "harmonyos-materials.json"), "{}");
    fs.writeFileSync(path.join(project, "materials-bundle-manifest.json"), "{}");
    fs.writeFileSync(path.join(project, "flutter-migration-tasks.jsonl"), "{}\n");
    fs.writeFileSync(path.join(project, "flutter-migration-tasks.csv"), "id\n");
    fs.writeFileSync(path.join(project, "flutter-channel-contracts.jsonl"), "{}\n");
    fs.writeFileSync(path.join(project, "flutter-channel-contracts.csv"), "recordType\n");
    fs.writeFileSync(path.join(project, "flutter-api-surface-review.json"), "{}\n");
    fs.writeFileSync(path.join(project, "flutter-api-surface-review-template.json"), "{}\n");
    fs.writeFileSync(path.join(project, "flutter-api-surface-review-readiness.jsonl"), "{}\n");
    fs.writeFileSync(path.join(project, "flutter-api-surface-review-readiness.csv"), "recordType\n");
    fs.writeFileSync(path.join(project, "flutter-task-owners.json"), "{}\n");
    fs.writeFileSync(path.join(project, "flutter-task-owners-template.json"), "{}\n");
    fs.writeFileSync(path.join(project, "flutter-task-owner-readiness.jsonl"), "{}\n");
    fs.writeFileSync(path.join(project, "flutter-task-owner-readiness.csv"), "recordType\n");
    fs.writeFileSync(path.join(project, "flutter-task-evidence.json"), "{}\n");
    fs.writeFileSync(path.join(project, "flutter-task-evidence-template.json"), "{}\n");
    fs.writeFileSync(path.join(project, "flutter-task-evidence-readiness.jsonl"), "{}\n");
    fs.writeFileSync(path.join(project, "flutter-task-evidence-readiness.csv"), "recordType\n");
    fs.writeFileSync(path.join(project, "flutter-task-readiness.jsonl"), "{}\n");
    fs.writeFileSync(path.join(project, "flutter-task-readiness.csv"), "recordType\n");
    fs.writeFileSync(path.join(project, "arkts-permission-gaps.jsonl"), "{}\n");
    fs.writeFileSync(path.join(project, "arkts-permission-gaps.csv"), "recordType\n");
    fs.writeFileSync(path.join(project, "arkts-permission-gap-owners.json"), "{}\n");
    fs.writeFileSync(path.join(project, "arkts-permission-gap-owners-template.json"), "{}\n");
    fs.writeFileSync(path.join(project, "arkts-permission-gap-owner-readiness.jsonl"), "{}\n");
    fs.writeFileSync(path.join(project, "arkts-permission-gap-owner-readiness.csv"), "recordType\n");
    fs.writeFileSync(path.join(project, "arkts-permission-gap-evidence.json"), "{}\n");
    fs.writeFileSync(path.join(project, "arkts-permission-gap-evidence-template.json"), "{}\n");
    fs.writeFileSync(path.join(project, "arkts-permission-gap-evidence-readiness.jsonl"), "{}\n");
    fs.writeFileSync(path.join(project, "arkts-permission-gap-evidence-readiness.csv"), "recordType\n");
    fs.writeFileSync(path.join(project, "react-native-migration-tasks.jsonl"), "{}\n");
    fs.writeFileSync(path.join(project, "react-native-migration-tasks.csv"), "id\n");
    fs.writeFileSync(path.join(project, "react-native-task-owners.json"), "{}\n");
    fs.writeFileSync(path.join(project, "react-native-task-owners-template.json"), "{}\n");
    fs.writeFileSync(path.join(project, "react-native-task-owner-readiness.jsonl"), "{}\n");
    fs.writeFileSync(path.join(project, "react-native-task-owner-readiness.csv"), "recordType\n");
    fs.writeFileSync(path.join(project, "react-native-task-evidence.json"), "{}\n");
    fs.writeFileSync(path.join(project, "react-native-task-evidence-template.json"), "{}\n");
    fs.writeFileSync(path.join(project, "react-native-task-evidence-readiness.jsonl"), "{}\n");
    fs.writeFileSync(path.join(project, "react-native-task-evidence-readiness.csv"), "recordType\n");
    fs.writeFileSync(path.join(project, "react-native-task-readiness.jsonl"), "{}\n");
    fs.writeFileSync(path.join(project, "react-native-task-readiness.csv"), "recordType\n");
    fs.writeFileSync(path.join(project, "deveco-build-log-tasks.jsonl"), "{}\n");
    fs.writeFileSync(path.join(project, "deveco-build-log-tasks.csv"), "id\n");
    fs.writeFileSync(path.join(project, "deveco-build-log-owner-workload.jsonl"), "{}\n");
    fs.writeFileSync(path.join(project, "deveco-build-log-owner-workload.csv"), "id\n");
    fs.writeFileSync(path.join(project, "deveco-build-log-task-owners.json"), "{}\n");
    fs.writeFileSync(path.join(project, "deveco-build-log-task-owners-template.json"), "{}\n");
    fs.writeFileSync(path.join(project, "deveco-build-log-task-owner-readiness.jsonl"), "{}\n");
    fs.writeFileSync(path.join(project, "deveco-build-log-task-owner-readiness.csv"), "recordType\n");
    fs.writeFileSync(path.join(project, "deveco-build-log-task-evidence.json"), "{}\n");
    fs.writeFileSync(path.join(project, "deveco-build-log-task-evidence-template.json"), "{}\n");
    fs.writeFileSync(path.join(project, "deveco-build-log-task-evidence-readiness.jsonl"), "{}\n");
    fs.writeFileSync(path.join(project, "deveco-build-log-task-evidence-readiness.csv"), "recordType\n");
    fs.writeFileSync(path.join(project, "deveco-build-log-task-readiness.jsonl"), "{}\n");
    fs.writeFileSync(path.join(project, "deveco-build-log-task-readiness.csv"), "recordType\n");
    fs.writeFileSync(path.join(project, "android-validation-tasks.jsonl"), "{}\n");
    fs.writeFileSync(path.join(project, "android-validation-tasks.csv"), "id\n");
    fs.writeFileSync(path.join(project, "android-validation-task-readiness.jsonl"), "{}\n");
    fs.writeFileSync(path.join(project, "android-validation-task-readiness.csv"), "recordType\n");
    fs.writeFileSync(path.join(project, "android-validation-task-owners.json"), "{}\n");
    fs.writeFileSync(path.join(project, "android-validation-task-owners-template.json"), "{}\n");
    fs.writeFileSync(path.join(project, "android-validation-task-owner-readiness.jsonl"), "{}\n");
    fs.writeFileSync(path.join(project, "android-validation-task-owner-readiness.csv"), "recordType\n");
    fs.writeFileSync(path.join(project, "android-validation-task-evidence.json"), "{}\n");
    fs.writeFileSync(path.join(project, "android-validation-task-evidence-template.json"), "{}\n");
    fs.writeFileSync(path.join(project, "android-validation-task-evidence-readiness.jsonl"), "{}\n");
    fs.writeFileSync(path.join(project, "android-validation-task-evidence-readiness.csv"), "recordType\n");
    fs.mkdirSync(path.join(project, "materials-handoff-bundle"));
    fs.writeFileSync(path.join(project, "materials-handoff-bundle", "materials-bundle-manifest.json"), "{}");
    fs.writeFileSync(path.join(project, "compare.md"), "# generated");
    fs.writeFileSync(path.join(project, "history.md"), "# generated");
    fs.writeFileSync(path.join(project, "portfolio.md"), "# generated");
    fs.writeFileSync(path.join(project, "portfolio.jsonl"), "{}\n");
    fs.writeFileSync(path.join(project, "portfolio.csv"), "id\n");
    fs.writeFileSync(path.join(project, "portfolio-owner-workload.jsonl"), "{}\n");
    fs.writeFileSync(path.join(project, "portfolio-owner-workload.csv"), "id\n");
    fs.writeFileSync(path.join(project, "portfolio-owner-readiness.jsonl"), "{}\n");
    fs.writeFileSync(path.join(project, "portfolio-owner-readiness.csv"), "id\n");
    fs.writeFileSync(path.join(project, "portfolio-owners.json"), "{}\n");
    fs.writeFileSync(path.join(project, "portfolio-owners-template.json"), "{}\n");

    const result = run(["verify", project, "--json"]);
    assert.equal(result.status, 0, result.stderr);
    const payload = JSON.parse(result.stdout);
    assert.equal(payload.ok, true);
    assert.equal(payload.summary.failed, 0);
    const checks = new Map(payload.checks.map((check) => [check.id, check]));
    assert.equal(checks.get("cli.available").status, "pass");
    assert.equal(checks.get("sources.coverage_gate").status, "pass");
    assert.equal(checks.get("sources.coverage_gate").details.researchTaskCount, 0);
    assert.deepEqual(checks.get("sources.coverage_gate").details.failedChecks, []);
    assert.equal(checks.get("config.valid").status, "pass");
    assert.equal(checks.get("baseline.valid").status, "pass");
    assert.equal(checks.get("scan.baseline_clean").status, "pass");
    assert.equal(checks.get("scan.generated_files_ignored").status, "pass");
    assert.equal(checks.get("workflow.github").status, "pass");
    assert.equal(checks.get("workflow.gitee").status, "pass");
    assert.equal(checks.get("config.lockfile_gate").status, "pass");
    assert.equal(checks.get("scan.baseline_clean").details.newFindings, 0);

    const config = path.join(project, "harmonyos-radar.config.json");
    const baseline = path.join(project, "harmonyos-radar-baseline.json");
    const explicit = run(["verify", project, "--json", "--config", config, "--baseline", baseline, "--max-files", "5000"]);
    assert.equal(explicit.status, 0, explicit.stderr);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("verify fails when config or baseline is missing", () => {
  const tempDir = makeTempDir();
  const project = path.join(tempDir, "project");
  try {
    copyDirSync(path.join(ROOT, "examples", "harmonyos-entry"), project);
    const result = run(["verify", project, "--json"]);
    assert.equal(result.status, 2, result.stderr);
    const payload = JSON.parse(result.stdout);
    assert.equal(payload.ok, false);
    const checks = new Map(payload.checks.map((check) => [check.id, check]));
    assert.equal(checks.get("config.valid").status, "fail");
    assert.equal(checks.get("baseline.valid").status, "fail");
    assert.equal(checks.get("scan.baseline_clean").status, "fail");
    assert.ok(payload.recommendations.some((item) => item.includes("init <projectPath>")));
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("verify fails when CI workflow misses required radar commands", () => {
  const tempDir = makeTempDir();
  const project = path.join(tempDir, "project");
  try {
    copyDirSync(path.join(ROOT, "examples", "harmonyos-entry"), project);
    const init = run(["init", project, "--ci", "all", "--json"]);
    assert.equal(init.status, 0, init.stderr);
    fs.writeFileSync(path.join(project, ".github", "workflows", "harmonyos-radar.yml"), "name: broken\n");

    const result = run(["verify", project, "--json"]);
    assert.equal(result.status, 2, result.stderr);
    const payload = JSON.parse(result.stdout);
    const checks = new Map(payload.checks.map((check) => [check.id, check]));
    assert.equal(checks.get("workflow.github").status, "fail");
    assert.ok(checks.get("workflow.github").details.missing.includes("source coverage gate command"));
    assert.ok(checks.get("workflow.github").details.missing.includes("JSON report output"));
    assert.equal(checks.get("workflow.gitee").status, "pass");
    assert.ok(payload.recommendations.some((item) => item.includes("--ci github --force")));
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("verify fails when CI workflow misses source coverage gate", () => {
  const tempDir = makeTempDir();
  const project = path.join(tempDir, "project");
  try {
    copyDirSync(path.join(ROOT, "examples", "harmonyos-entry"), project);
    const init = run(["init", project, "--ci", "github", "--json"]);
    assert.equal(init.status, 0, init.stderr);
    const workflow = path.join(project, ".github", "workflows", "harmonyos-radar.yml");
    const broken = fs.readFileSync(workflow, "utf-8").replace(/^.*sources coverage.*\r?\n/m, "");
    fs.writeFileSync(workflow, broken);

    const result = run(["verify", project, "--json"]);
    assert.equal(result.status, 2, result.stderr);
    const payload = JSON.parse(result.stdout);
    const checks = new Map(payload.checks.map((check) => [check.id, check]));
    assert.equal(checks.get("sources.coverage_gate").status, "pass");
    assert.equal(checks.get("workflow.github").status, "fail");
    assert.ok(checks.get("workflow.github").details.missing.includes("source coverage gate command"));
    assert.ok(checks.get("workflow.github").details.missing.includes("source coverage fail-on-gaps gate"));
    assert.ok(checks.get("workflow.github").details.missing.includes("source coverage before project scan"));
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("verify fails when lockfile CI gate is removed from config", () => {
  const tempDir = makeTempDir();
  const project = path.join(tempDir, "project");
  try {
    copyDirSync(path.join(ROOT, "examples", "harmonyos-entry"), project);
    const init = run(["init", project, "--ci", "github", "--json"]);
    assert.equal(init.status, 0, init.stderr);

    const config = path.join(project, "harmonyos-radar.config.json");
    const payload = JSON.parse(fs.readFileSync(config, "utf-8"));
    delete payload.rules["dependency.lockfile_coverage"];
    payload.rules["dependency.lockfile_consistency"] = { enabled: false };
    fs.writeFileSync(config, JSON.stringify(payload, null, 2));

    const result = run(["verify", project, "--json"]);
    assert.equal(result.status, 2, result.stderr);
    const report = JSON.parse(result.stdout);
    const checks = new Map(report.checks.map((check) => [check.id, check]));
    assert.equal(checks.get("config.lockfile_gate").status, "fail");
    assert.ok(checks.get("config.lockfile_gate").details.missing.includes("dependency.lockfile_coverage"));
    assert.ok(checks.get("config.lockfile_gate").details.disabled.includes("dependency.lockfile_consistency"));
    assert.ok(report.recommendations.some((item) => item.includes("lockfile")));
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("scan HarmonyOS project detects official structure and auditable findings", () => {
  const result = run(["scan", "examples/harmonyos-entry", "--json"]);
  assert.equal(result.status, 0, result.stderr);
  const report = JSON.parse(result.stdout);
  assert.ok(report.scan.detectedFiles.includes("oh-package.json5"));
  assert.ok(report.scan.detectedFiles.includes("build-profile.json5"));
  assert.ok(report.scan.detectedFiles.includes("hvigorfile.ts"));
  assert.ok(report.scan.detectedFiles.includes(path.join("AppScope", "app.json5")));
  assert.ok(report.scan.detectedFiles.includes(path.join("entry", "src", "main", "module.json5")));
  assert.equal(report.scan.appConfig.bundleName, "com.example.harmonyosentry");
  assert.equal(report.scan.appConfig.versionCode, 1000000);
  assert.equal(report.scan.appConfigIssues.length, 0);
  assert.equal(report.scan.moduleConfigs.length, 1);
  assert.equal(report.scan.moduleConfigs[0].mainElement, "EntryAbility");
  assert.equal(report.scan.moduleConfigs[0].abilityCount, 1);
  assert.equal(report.scan.moduleConfigs[0].abilities[0].srcEntry, "./ets/entryability/EntryAbility.ets");
  assert.equal(report.scan.moduleConfigIssues.length, 0);
  assert.equal(report.scan.moduleEntryFileIssues.length, 0);
  assert.ok(report.scan.resourceFiles.some((file) => file.endsWith(path.join("resources", "base", "media", "app_icon.svg"))));
  assert.ok(report.scan.resourceReferences.some((item) => item.value === "$media:app_icon"));
  assert.ok(report.scan.resourceReferences.some((item) => item.value === "$string:app_name"));
  assert.ok(report.scan.resourceReferences.some((item) => item.value === "$profile:main_pages"));
  assert.equal(report.scan.resourceReferenceIssues.length, 0);
  assert.equal(report.scan.buildProfile.productCount, 1);
  assert.equal(report.scan.buildProfile.moduleCount, 1);
  assert.ok(report.scan.submissionMaterials.privacyFiles.includes(path.join("docs", "privacy-policy.md")));
  assert.ok(report.scan.submissionMaterials.privacyTopics.includes("location"));
  assert.ok(report.scan.submissionMaterials.privacyTopics.includes("media"));
  assert.ok(report.scan.submissionMaterials.privacyTopics.includes("payment"));
  assert.ok(report.scan.submissionMaterials.privacyTopics.includes("third_party_sdk"));
  assert.ok(report.scan.permissions.includes("ohos.permission.LOCATION"));
  assert.ok(report.scan.permissionDetails.some((item) => item.name === "ohos.permission.LOCATION" && item.usedSceneWhen === "inuse"));
  assert.ok(report.scan.permissionDetails.some((item) => item.name === "ohos.permission.READ_IMAGEVIDEO" && item.sensitivity === "sensitive"));
  assert.ok(report.scan.dependencyDetails.some((item) => item.name === "@cashier_alipay/cashiersdk" && item.kind === "payment" && item.source === "matrix" && item.vendor === "Alipay"));
  assert.ok(report.scan.dependencyDetails.some((item) => item.name === "@ohos/axios" && item.source === "heuristic"));
  assert.ok(report.findings.some((finding) => finding.ruleId === "permission.sensitive"));
  assert.ok(report.findings.some((finding) => finding.ruleId === "permission.sensitive_missing_metadata"));
  assert.ok(report.findings.some((finding) => finding.ruleId === "dependency.payment_sdk"));
  assert.ok(report.findings.some((finding) => finding.ruleId === "dependency.sdk_matrix_risk"));
  assert.ok(report.findings.some((finding) => finding.ruleId === "config.build_profile_signing"));
  assert.ok(!report.findings.some((finding) => finding.ruleId === "config.resource_reference_missing"));
  assert.ok(!report.findings.some((finding) => finding.ruleId === "submission.privacy_material_missing"));
  assert.ok(!report.findings.some((finding) => finding.ruleId === "submission.privacy_material_incomplete"));
  assert.ok(!report.findings.some((finding) => finding.ruleId === "submission.sdk_disclosure_incomplete"));
  assert.ok(!report.findings.some((finding) => finding.ruleId === "config.module_entry_consistency"));
  assert.ok(!report.findings.some((finding) => finding.ruleId === "config.module_ability_metadata"));
  assert.ok(!report.findings.some((finding) => finding.ruleId === "config.module_entry_files"));
  const permissionFinding = report.findings.find((finding) => finding.ruleId === "permission.sensitive");
  assert.ok(permissionFinding.evidence.some((item) => item.kind === "permission.used_scene"));
  assert.ok(!permissionFinding.evidence.some((item) => item.excerpt === "ohos.permission.INTERNET"));
  const missingMetadataFinding = report.findings.find((finding) => finding.ruleId === "permission.sensitive_missing_metadata");
  assert.equal(missingMetadataFinding.properties.permissionSensitivity, "sensitive");
  assert.equal(missingMetadataFinding.remediation.owner, "上架/合规负责人");
  assert.ok(missingMetadataFinding.remediation.checklist.some((item) => item.includes("requestPermissions.reason")));
  assert.ok(missingMetadataFinding.remediation.acceptance.some((item) => item.includes("permission.sensitive_missing_metadata")));
  assert.ok(missingMetadataFinding.evidence.some((item) => item.kind === "permission.missing_metadata"));
  assert.ok(missingMetadataFinding.evidence.some((item) => item.kind === "permission.detected"));
  const paymentFinding = report.findings.find((finding) => finding.ruleId === "dependency.payment_sdk");
  assert.equal(paymentFinding.properties.dependencyKind, "payment_or_iap");
  assert.ok(paymentFinding.evidence.some((item) => item.kind === "dependency.payment_sdk"));
  assert.ok(paymentFinding.evidence.some((item) => item.kind === "dependency.detected"));
  const sdkMatrixFinding = report.findings.find((finding) => finding.ruleId === "dependency.sdk_matrix_risk");
  assert.equal(sdkMatrixFinding.properties.source, "sdk-risk-matrix");
  assert.ok(sdkMatrixFinding.evidence.some((item) => item.details.vendor === "Alipay" && item.details.riskKind === "commercial_payment"));
  const webviewFinding = report.findings.find((finding) => finding.ruleId === "webview.detected");
  assert.ok(webviewFinding.evidence.every((item) => item.kind === "capability.webview" || item.details?.capability === "WebView"));
  const mapFinding = report.findings.find((finding) => finding.ruleId === "map.location");
  assert.ok(mapFinding.evidence.every((item) => item.kind === "capability.location" || item.details?.capability === "地图定位"));
  report.findings.forEach((finding) => {
    assert.ok(finding.ruleId);
    assert.ok(finding.severity);
    assert.ok(finding.fingerprint);
    assert.ok(finding.sourceRefs.length > 0);
    assert.equal(finding.sources.length, finding.sourceRefs.length);
    assert.deepEqual(finding.sourceSummary, expectedSourceSummary(finding.sources));
    assert.ok(["strong", "moderate", "exploratory"].includes(finding.sourceSummary.decisionGrade));
    assert.ok(finding.sources.every((source) => {
      return source.id && source.type && source.title && source.url && source.use &&
        source.evidenceStrength && source.reviewedAt && Array.isArray(source.scope) && source.scope.length > 0;
    }));
    assert.ok(finding.recommendation);
    assert.ok(finding.impact);
    assert.ok(finding.remediation.owner);
    assert.ok(finding.remediation.checklist.length > 0);
    assert.ok(finding.remediation.acceptance.length > 0);
    assert.ok(finding.evidence.length > 0);
    assert.ok(finding.evidence[0].file);
    assert.ok(finding.evidence[0].line >= 1);
  });
});

test("scan HarmonyOS project detects usedScene ability mismatches without manual input", () => {
  const tempDir = makeTempDir();
  const project = path.join(tempDir, "usedscene-mismatch");
  try {
    copyDirSync(path.join(ROOT, "examples", "harmonyos-entry"), project);
    const modulePath = path.join(project, "entry", "src", "main", "module.json5");
    const original = fs.readFileSync(modulePath, "utf-8");
    fs.writeFileSync(modulePath, original.replace('"abilities": ["EntryAbility"]', '"abilities": ["MissingLocationAbility"]'));

    const result = run(["scan", project, "--json"]);
    assert.equal(result.status, 0, result.stderr);
    const report = JSON.parse(result.stdout);
    const locationPermission = report.scan.permissionDetails.find((item) => item.name === "ohos.permission.LOCATION");
    assert.ok(locationPermission);
    assert.deepEqual(locationPermission.usedSceneAbilities, ["MissingLocationAbility"]);
    assert.deepEqual(locationPermission.declaredAbilityNames, ["EntryAbility"]);
    assert.deepEqual(locationPermission.usedSceneUnknownAbilities, ["MissingLocationAbility"]);

    const finding = report.findings.find((item) => item.ruleId === "permission.used_scene_ability_mismatch");
    assert.ok(finding);
    assert.equal(finding.properties.configArea, "permission_used_scene");
    assert.ok(finding.sourceRefs.includes("official.module_config"));
    assert.ok(finding.sourceRefs.includes("community.itying_permission_install_failure"));
    assert.ok(finding.evidence.some((item) => {
      return item.kind === "permission.used_scene_ability_mismatch" &&
        item.details.permission === "ohos.permission.LOCATION" &&
        item.details.unknownAbilities.includes("MissingLocationAbility");
    }));

    const materials = run(["materials", project, "--json"]);
    assert.equal(materials.status, 0, materials.stderr);
    const payload = JSON.parse(materials.stdout);
    const statement = payload.permissionStatements.find((item) => item.permission === "ohos.permission.LOCATION");
    assert.ok(statement);
    assert.deepEqual(statement.existingUsedScene.unknownAbilities, ["MissingLocationAbility"]);
    assert.ok(statement.actions.some((item) => item.includes("MissingLocationAbility")));
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("scan HarmonyOS project detects invalid usedScene when values", () => {
  const tempDir = makeTempDir();
  const project = path.join(tempDir, "usedscene-when-invalid");
  try {
    copyDirSync(path.join(ROOT, "examples", "harmonyos-entry"), project);
    const modulePath = path.join(project, "entry", "src", "main", "module.json5");
    const original = fs.readFileSync(modulePath, "utf-8");
    fs.writeFileSync(modulePath, original.replace('"when": "inuse"', '"when": "foreground"'));

    const result = run(["scan", project, "--json"]);
    assert.equal(result.status, 0, result.stderr);
    const report = JSON.parse(result.stdout);
    const locationPermission = report.scan.permissionDetails.find((item) => item.name === "ohos.permission.LOCATION");
    assert.ok(locationPermission);
    assert.equal(locationPermission.usedSceneWhen, "foreground");
    assert.equal(locationPermission.usedSceneWhenValid, false);
    assert.equal(locationPermission.usedSceneInvalidWhen, "foreground");

    const finding = report.findings.find((item) => item.ruleId === "permission.used_scene_when_invalid");
    assert.ok(finding);
    assert.equal(finding.properties.configArea, "permission_used_scene");
    assert.ok(finding.sourceRefs.includes("official.module_config"));
    assert.ok(finding.sourceRefs.includes("repository.openharmony_docs_permission_issue"));
    assert.ok(finding.evidence.some((item) => {
      return item.kind === "permission.used_scene_when_invalid" &&
        item.details.permission === "ohos.permission.LOCATION" &&
        item.details.usedSceneWhen === "foreground" &&
        item.details.allowedValues.includes("inuse") &&
        item.details.allowedValues.includes("always");
    }));

    const materials = run(["materials", project, "--json"]);
    assert.equal(materials.status, 0, materials.stderr);
    const payload = JSON.parse(materials.stdout);
    const statement = payload.permissionStatements.find((item) => item.permission === "ohos.permission.LOCATION");
    assert.ok(statement);
    assert.equal(statement.existingUsedScene.whenValid, false);
    assert.equal(statement.existingUsedScene.invalidWhen, "foreground");
    assert.ok(statement.actions.some((item) => item.includes("foreground")));
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("scan HarmonyOS project reports missing Ability and page entry files", () => {
  const result = run(["scan", "examples/harmonyos-entry-file-missing", "--json"]);
  assert.equal(result.status, 0, result.stderr);
  const report = JSON.parse(result.stdout);
  assert.ok(report.scan.stacks.includes("HarmonyOS"));
  assert.equal(report.scan.moduleConfigIssues.length, 0);
  assert.equal(report.scan.resourceReferenceIssues.length, 0);

  const issueTypes = new Set(report.scan.moduleEntryFileIssues.map((item) => item.type));
  assert.ok(issueTypes.has("module_src_entry_missing"));
  assert.ok(issueTypes.has("ability_src_entry_missing"));
  assert.ok(issueTypes.has("profile_page_missing"));
  assert.ok(report.scan.moduleEntryFileIssues.some((item) => item.expectedPath.endsWith("entry/src/main/ets/entryability/EntryAbility.ets")));
  assert.ok(report.scan.moduleEntryFileIssues.some((item) => item.expectedPath.endsWith("entry/src/main/ets/pages/MissingHome.ets")));

  const finding = report.findings.find((item) => item.ruleId === "config.module_entry_files");
  assert.ok(finding);
  assert.equal(finding.remediation.owner, "迁移负责人 + 测试负责人");
  assert.ok(finding.sourceRefs.includes("official.module_config"));
  assert.ok(finding.evidence.some((item) => item.kind === "module_entry.file_missing" && item.details.type === "profile_page_missing"));
});

test("materials command includes HarmonyOS project structure readiness", () => {
  const tempDir = makeTempDir();
  const out = path.join(tempDir, "structure-materials.md");
  try {
    const result = run(["materials", "examples/harmonyos-entry-file-missing", "--json"]);
    assert.equal(result.status, 0, result.stderr);
    const payload = JSON.parse(result.stdout);
    assert.equal(payload.summary.detectedModuleCount, 1);
    assert.equal(payload.summary.moduleEntrypointCount, 1);
    assert.equal(payload.summary.profilePageCount, 1);
    assert.equal(payload.summary.moduleEntryFileIssueCount, 3);
    assert.equal(payload.summary.devecoStructureIssueCount, 0);
    assert.ok(payload.projectStructureReadiness.moduleEntrypoints.some((item) => {
      return item.name === "entry" &&
        item.mainElement === "EntryAbility" &&
        item.abilities.some((ability) => ability.name === "EntryAbility");
    }));
    assert.ok(payload.projectStructureReadiness.profilePages.some((item) => item.page === "pages/MissingHome"));
    assert.ok(payload.projectStructureReadiness.entryFileIssues.some((item) => {
      return item.type === "profile_page_missing" &&
        item.expectedPath.endsWith("entry/src/main/ets/pages/MissingHome.ets") &&
        item.action.includes("profile");
    }));
    assert.ok(payload.projectStructureReadiness.actions.some((item) => item.includes("补齐缺失 EntryAbility/Page")));

    const deveco = run(["materials", "examples/harmonyos-deveco-bad", "--json"]);
    assert.equal(deveco.status, 0, deveco.stderr);
    const devecoPayload = JSON.parse(deveco.stdout);
    assert.equal(devecoPayload.summary.devecoStructureIssueCount, 4);
    assert.ok(devecoPayload.projectStructureReadiness.devecoIssues.some((item) => {
      return item.type === "module_src_path_missing" &&
        item.action.includes("srcPath");
    }));

    const markdown = run(["materials", "examples/harmonyos-entry-file-missing", "--format", "markdown", "--out", out]);
    assert.equal(markdown.status, 0, markdown.stderr);
    const content = fs.readFileSync(out, "utf-8");
    assert.match(content, /HarmonyOS 工程结构就绪性/);
    assert.match(content, /EntryAbility/);
    assert.match(content, /pages\/MissingHome/);
    assert.match(content, /入口文件缺口/);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("scan incomplete HarmonyOS project reports missing config and sensitive permission metadata", () => {
  const result = run(["scan", "examples/harmonyos-incomplete", "--json"]);
  assert.equal(result.status, 0, result.stderr);
  const report = JSON.parse(result.stdout);
  const missingIds = new Set(report.scan.missingHarmonyFiles.map((item) => item.id));
  assert.ok(missingIds.has("appscope"));
  assert.ok(missingIds.has("buildProfile"));
  assert.ok(missingIds.has("hvigor"));
  assert.ok(!missingIds.has("module"));
  assert.ok(!missingIds.has("ohPackage"));
  assert.ok(report.findings.some((finding) => finding.ruleId === "config.missing_appscope"));
  assert.ok(report.findings.some((finding) => finding.ruleId === "config.missing_build_profile"));
  assert.ok(report.findings.some((finding) => finding.ruleId === "config.missing_hvigor"));
  const permission = report.scan.permissionDetails.find((item) => item.name === "ohos.permission.READ_IMAGEVIDEO");
  assert.equal(permission.sensitivity, "sensitive");
  assert.equal(permission.reason, "");
  assert.equal(permission.usedSceneAbilities.length, 0);
  const metadataFinding = report.findings.find((finding) => finding.ruleId === "permission.sensitive_missing_metadata");
  assert.ok(metadataFinding.evidence.some((item) => item.kind === "permission.missing_metadata"));
  assert.ok(metadataFinding.evidence.some((item) => item.kind === "permission.detected"));
  for (const ruleId of ["config.missing_appscope", "config.missing_build_profile", "config.missing_hvigor"]) {
    const finding = report.findings.find((item) => item.ruleId === ruleId);
    assert.ok(finding.evidence.some((item) => item.file && item.line >= 1));
  }
});

test("scan bad HarmonyOS config reports AppScope, build-profile and privacy material risks", () => {
  const result = run(["scan", "examples/harmonyos-bad-config", "--json"]);
  assert.equal(result.status, 0, result.stderr);
  const report = JSON.parse(result.stdout);
  assert.equal(report.scan.appConfig.bundleName, "badbundle");
  assert.equal(report.scan.appConfig.versionCode, 0);
  assert.deepEqual(report.scan.submissionMaterials.privacyFiles, []);
  const appIssueTypes = new Set(report.scan.appConfigIssues.map((item) => item.type));
  assert.ok(appIssueTypes.has("missing_required_field"));
  assert.ok(appIssueTypes.has("invalid_bundle_name"));
  assert.ok(appIssueTypes.has("invalid_version_code"));
  const appIssueFields = new Set(report.scan.appConfigIssues.map((item) => item.field));
  assert.ok(appIssueFields.has("icon"));
  assert.ok(appIssueFields.has("label"));
  const buildIssueTypes = new Set(report.scan.buildProfileIssues.map((item) => item.type));
  assert.ok(buildIssueTypes.has("empty_signing_configs"));
  assert.ok(buildIssueTypes.has("unresolved_signing_config"));
  assert.ok(buildIssueTypes.has("module_missing_src_path"));
  assert.ok(!report.scan.capabilities.includes("账号登录"));
  assert.ok(!report.scan.evidence.some((item) => item.kind === "capability.account_auth"));
  assert.ok(!report.findings.some((finding) => finding.ruleId === "identity.account_auth_migration"));
  assert.ok(!report.findings.some((finding) => finding.ruleId === "identity.account_auth_validation_evidence"));
  const moduleIssueTypes = new Set(report.scan.moduleConfigIssues.map((item) => item.type));
  assert.ok(moduleIssueTypes.has("missing_abilities"));
  assert.ok(moduleIssueTypes.has("missing_pages"));
  assert.ok(report.scan.resourceReferences.some((item) => item.value === "$string:module_desc"));
  assert.ok(report.scan.resourceReferenceIssues.some((item) => item.resourceType === "string" && item.resourceName === "module_desc"));
  assert.ok(report.findings.some((finding) => finding.ruleId === "config.appscope_required_fields"));
  assert.ok(report.findings.some((finding) => finding.ruleId === "config.module_entry_consistency"));
  assert.ok(report.findings.some((finding) => finding.ruleId === "config.module_ability_metadata"));
  assert.ok(report.findings.some((finding) => finding.ruleId === "config.resource_reference_missing"));
  assert.ok(report.findings.some((finding) => finding.ruleId === "config.build_profile_signing"));
  assert.ok(report.findings.some((finding) => finding.ruleId === "config.build_profile_modules"));
  const privacyFinding = report.findings.find((finding) => finding.ruleId === "submission.privacy_material_missing");
  assert.equal(privacyFinding.properties.material, "privacy_policy");
  assert.ok(privacyFinding.evidence.some((item) => item.kind === "submission.privacy_trigger" && item.excerpt === "ohos.permission.READ_IMAGEVIDEO"));
  for (const ruleId of ["config.appscope_required_fields", "config.resource_reference_missing", "config.build_profile_signing", "config.build_profile_modules", "submission.privacy_material_missing"]) {
    const finding = report.findings.find((item) => item.ruleId === ruleId);
    assert.ok(finding.evidence.some((item) => item.file && item.line >= 1));
  }
});

test("scan DevEco/Hvigor project reports module topology inconsistencies", () => {
  const result = run(["scan", "examples/harmonyos-deveco-bad", "--json"]);
  assert.equal(result.status, 0, result.stderr);
  const report = JSON.parse(result.stdout);
  assert.ok(report.scan.stacks.includes("HarmonyOS"));
  assert.ok(report.scan.devecoStructure);
  assert.ok(report.scan.devecoStructure.buildProfileModules.some((item) => item.name === "entry" && item.normalizedSrcPath === "entry"));
  assert.ok(report.scan.devecoStructure.detectedModules.some((item) => item.name === "entryMismatch" && item.root === "entry"));
  assert.ok(report.scan.devecoStructure.detectedModules.some((item) => item.name === "extra" && item.root === "extra"));
  const issueTypes = new Set(report.scan.devecoStructure.issues.map((item) => item.type));
  assert.ok(issueTypes.has("module_src_path_missing"));
  assert.ok(issueTypes.has("module_src_path_missing_module_json"));
  assert.ok(issueTypes.has("module_name_mismatch"));
  assert.ok(issueTypes.has("module_not_declared_in_build_profile"));
  const finding = report.findings.find((item) => item.ruleId === "deveco.structure_consistency");
  assert.ok(finding);
  assert.equal(finding.properties.configArea, "deveco_structure");
  assert.equal(finding.remediation.owner, "迁移负责人 + 构建负责人");
  assert.ok(finding.sourceRefs.includes("repository.harmonyos_samples"));
  const evidenceTypes = new Set(finding.evidence.map((item) => item.type));
  assert.ok(evidenceTypes.has("module_src_path_missing"));
  assert.ok(evidenceTypes.has("module_src_path_missing_module_json"));
  assert.ok(evidenceTypes.has("module_name_mismatch"));
  assert.ok(evidenceTypes.has("module_not_declared_in_build_profile"));
});

test("scan and materials ingest DevEco/Hvigor build logs from local files", () => {
  const result = run(["scan", "examples/harmonyos-build-log", "--json"]);
  assert.equal(result.status, 0, result.stderr);
  const report = JSON.parse(result.stdout);
  assert.ok(report.scan.stacks.includes("HarmonyOS"));
  assert.ok(report.scan.detectedFiles.some((file) => file.endsWith(path.join("logs", "hvigor-build.log"))));
  assert.ok(Array.isArray(report.scan.devecoBuildLogIssues));
  const issueTypes = new Set(report.scan.devecoBuildLogIssues.map((item) => item.type));
  for (const type of ["build_failed", "module_missing", "resource_missing", "signing_config", "dependency_resolution", "sdk_toolchain", "compile_syntax", "artifact_packaging"]) {
    assert.ok(issueTypes.has(type), `expected build log issue type ${type}`);
  }
  const finding = report.findings.find((item) => item.ruleId === "deveco.hvigor_build_log_errors");
  assert.ok(finding);
  assert.equal(finding.properties.configArea, "deveco_build_log");
  assert.equal(finding.remediation.owner, "迁移负责人 + 构建负责人");
  assert.ok(finding.sourceRefs.includes("repository.flutter_flutter_hvigor_build_issue"));
  assert.ok(finding.evidence.some((item) => item.kind === "deveco_build_log.issue" && item.details.reviewAction.includes("重新执行")));

  const tempDir = makeTempDir();
  const out = path.join(tempDir, "build-log-materials.md");
  try {
    const materials = run(["materials", "examples/harmonyos-build-log", "--json"]);
    assert.equal(materials.status, 0, materials.stderr);
    const payload = JSON.parse(materials.stdout);
    assert.equal(payload.summary.devecoBuildLogIssueCount, 8);
    assert.equal(payload.summary.devecoBuildLogTaskCount, 8);
    assert.ok(payload.summary.devecoBuildLogP0TaskCount >= 4);
    assert.ok(payload.summary.devecoBuildLogP1TaskCount >= 4);
    assert.equal(payload.summary.devecoBuildLogFirstFailureTaskCount, 1);
    assert.equal(payload.summary.devecoBuildLogBlockedTaskCount, 7);
    assert.equal(payload.summary.devecoBuildLogGroupedTaskCount, 0);
    assert.equal(payload.summary.devecoBuildLogDuplicateIssueCount, 0);
    assert.equal(payload.summary.devecoBuildLogRealOwnerAssignedTaskCount, 0);
    assert.equal(payload.summary.devecoBuildLogUnassignedTaskCount, 0);
    assert.equal(payload.summary.devecoBuildLogPlaceholderTaskOwnerCount, 0);
    assert.equal(payload.summary.devecoBuildLogTaskOwnerReadinessItemCount, 0);
    assert.equal(payload.devecoBuildLogTaskOwnerGate.ok, true);
    assert.equal(payload.devecoBuildLogTaskOwnerGate.enabled, false);
    assert.ok(payload.projectStructureReadiness.buildLogIssues.some((item) => {
      return item.type === "resource_missing" &&
        item.evidence.file.endsWith(path.join("logs", "hvigor-build.log")) &&
        item.action.includes("resources/base");
    }));
    assert.ok(payload.projectStructureReadiness.buildLogIssues.some((item) => {
      return item.type === "compile_syntax" &&
        item.category === "compile" &&
        item.action.includes("编译报错文件和行号");
    }));
    assert.ok(payload.projectStructureReadiness.buildLogIssues.some((item) => {
      return item.type === "artifact_packaging" &&
        item.category === "artifact" &&
        item.action.includes("HAP/HAR/HSP");
    }));
    assert.ok(payload.devecoBuildLogTasks.some((item) => {
      return item.taskId.includes("deveco-build-log:artifact:artifact-packaging") &&
        item.priority === "P0" &&
        item.ownerRole.includes("发布负责人") &&
        item.acceptanceCriteria.some((entry) => entry.includes("HAP/HAR/HSP")) &&
        item.localBoundary.includes("does not run DevEco Studio or Hvigor");
    }));
    const firstFailureTask = payload.devecoBuildLogTasks.find((item) => item.isFirstFailure === true);
    assert.ok(firstFailureTask);
    assert.equal(firstFailureTask.sourceIssueType, "module_missing");
    assert.equal(firstFailureTask.triageOrder, 1);
    assert.equal(firstFailureTask.triageLane, "first_failure");
    assert.equal(firstFailureTask.blockedByTaskId, "");
    assert.equal(firstFailureTask.sourceIssueCount, 1);
    assert.equal(firstFailureTask.duplicateIssueCount, 0);
    assert.equal(firstFailureTask.relatedEvidence.length, 1);
    assert.equal(firstFailureTask.ownerLane, "module_configuration");
    assert.equal(firstFailureTask.primaryOwnerRole, "模块负责人");
    assert.ok(firstFailureTask.supportingOwnerRoles.includes("构建负责人"));
    assert.equal(payload.summary.devecoBuildLogOwnerWorkloadCount, 8);
    assert.equal(payload.summary.devecoBuildLogPrimaryOwnerRoleCount, 7);
    assert.ok(payload.devecoBuildLogOwnerWorkload.some((item) => {
      return item.ownerLane === "module_configuration" &&
        item.primaryOwnerRole === "模块负责人" &&
        item.firstFailureTaskCount === 1 &&
        item.taskIds.includes(firstFailureTask.taskId) &&
        item.localBoundary.includes("does not run DevEco Studio or Hvigor");
    }));
    assert.ok(payload.devecoBuildLogOwnerWorkload.some((item) => {
      return item.ownerLane === "release_artifact" &&
        item.primaryOwnerRole === "发布负责人" &&
        item.p0TaskCount === 1 &&
        item.blockedTaskCount === 1 &&
        item.sourceIssueTypes.includes("artifact_packaging");
    }));
    const buildSummaryTask = payload.devecoBuildLogTasks.find((item) => item.sourceIssueType === "build_failed");
    assert.ok(buildSummaryTask);
    assert.equal(buildSummaryTask.triageOrder, 0);
    assert.equal(buildSummaryTask.isFirstFailure, false);
    assert.equal(buildSummaryTask.blockedByTaskId, firstFailureTask.taskId);
    assert.equal(buildSummaryTask.triageLane, "build_summary");
    const artifactTask = payload.devecoBuildLogTasks.find((item) => item.sourceIssueType === "artifact_packaging");
    assert.ok(artifactTask);
    assert.equal(artifactTask.blockedByTaskId, firstFailureTask.taskId);
    assert.equal(artifactTask.triageLane, "blocked_downstream");
    assert.ok(artifactTask.triageReason.includes("级联"));
    assert.equal(artifactTask.ownerLane, "release_artifact");
    assert.equal(artifactTask.primaryOwnerRole, "发布负责人");
    assert.ok(artifactTask.supportingOwnerRoles.includes("CI负责人"));
    assert.ok(payload.devecoBuildLogTasks.some((item) => {
      return item.sourceIssueType === "compile_syntax" &&
        item.priority === "P1" &&
        item.testMatrix.includes("目标模块 ArkTS/TS 编译复核") &&
        item.ownerLane === "feature_compile" &&
        item.primaryOwnerRole === "功能开发负责人";
    }));
    assert.ok(payload.projectStructureReadiness.actions.some((item) => item.includes("构建日志首个失败分类")));

    const jsonlOut = path.join(tempDir, "deveco-build-log-tasks.jsonl");
    const jsonl = run(["materials", "examples/harmonyos-build-log", "--format", "deveco-build-log-tasks-jsonl", "--out", jsonlOut]);
    assert.equal(jsonl.status, 0, jsonl.stderr);
    assert.equal(jsonl.stdout, "");
    const jsonlRows = fs.readFileSync(jsonlOut, "utf-8").trim().split(/\r?\n/).map((line) => JSON.parse(line));
    assert.equal(jsonlRows.length, 8);
    assert.ok(jsonlRows.every((row) => row.recordType === "deveco_build_log_task" && row.schemaVersion === "deveco-build-log-task.v5"));
    assert.ok(jsonlRows.every((row) => row.offline === true && row.authRequired === false && row.writeback === false));
    assert.ok(jsonlRows.every((row) => row.sourceIssueCount === 1 && row.duplicateIssueCount === 0 && row.relatedEvidenceCount === 1));
    assert.ok(jsonlRows.every((row) => row.dedupeKey.startsWith("deveco-build-log-group:")));
    assert.ok(jsonlRows.every((row) => row.ownerLane && row.primaryOwnerRole && row.ownerHandoffReason && row.ownerNextAction));
    assert.ok(jsonlRows.every((row) => row.taskOwnerMatched === false && row.taskAssignmentReady === false && row.ownerGateEnabled === false));
    assert.ok(jsonlRows.some((row) => row.sourceIssueType === "dependency_resolution" && row.ownerLane === "dependency_ci" && row.primaryOwnerRole === "CI负责人"));
    assert.ok(jsonlRows.some((row) => row.sourceIssueType === "module_missing" && row.isFirstFailure === true && row.triageLane === "first_failure"));
    assert.ok(jsonlRows.some((row) => row.sourceIssueType === "build_failed" && row.triageOrder === 0 && row.blockedByTaskId === firstFailureTask.taskId));
    assert.ok(jsonlRows.some((row) => row.sourceIssueType === "compile_syntax" && row.blockedByTaskId === firstFailureTask.taskId && row.triageReason.includes("级联")));
    assert.ok(jsonlRows.some((row) => row.sourceIssueType === "artifact_packaging" && row.priority === "P0" && row.localBoundary.includes("does not create build artifacts or sign packages")));
    assert.ok(jsonlRows.some((row) => row.sourceIssueType === "dependency_resolution" && row.ownerRole.includes("CI负责人")));

    const csvOut = path.join(tempDir, "deveco-build-log-tasks.csv");
    const csv = run(["materials", "examples/harmonyos-build-log", "--format", "deveco-build-log-tasks-csv", "--out", csvOut]);
    assert.equal(csv.status, 0, csv.stderr);
    assert.equal(csv.stdout, "");
    const csvContent = fs.readFileSync(csvOut, "utf-8");
    assert.ok(csvContent.startsWith("recordType,schemaVersion,generatedAt,tool,version,projectPath,offline,authRequired,writeback,rank,triageOrder,isFirstFailure,blockedByTaskId,triageLane,triageReason,dedupeKey,sourceIssueCount,duplicateIssueCount,relatedEvidenceCount,relatedEvidenceRefs,dedupeReason,taskId,taskType,category,categoryLabel,sourceIssueType,title,priority,status,ownerRole,ownerLane,primaryOwnerRole,supportingOwnerRoles,ownerHandoffReason,ownerNextAction,"));
    assert.match(csvContent, /deveco_build_log_task/);
    assert.match(csvContent, /deveco-build-log-task\.v5/);
    assert.match(csvContent, /taskOwnerMatched,taskAssignmentReady,taskOwnerPlaceholder/);
    assert.match(csvContent, /release_artifact/);
    assert.match(csvContent, /feature_compile/);
    assert.match(csvContent, /first_failure/);
    assert.match(csvContent, /build_summary/);
    assert.match(csvContent, /deveco-build-log:compile:compile-syntax/);
    assert.match(csvContent, /deveco-build-log:artifact:artifact-packaging/);

    const ownerWorkloadJsonlOut = path.join(tempDir, "deveco-build-log-owner-workload.jsonl");
    const ownerWorkloadJsonl = run(["materials", "examples/harmonyos-build-log", "--format", "deveco-build-log-owner-workload-jsonl", "--out", ownerWorkloadJsonlOut]);
    assert.equal(ownerWorkloadJsonl.status, 0, ownerWorkloadJsonl.stderr);
    assert.equal(ownerWorkloadJsonl.stdout, "");
    const ownerWorkloadRows = fs.readFileSync(ownerWorkloadJsonlOut, "utf-8").trim().split(/\r?\n/).map((line) => JSON.parse(line));
    assert.equal(ownerWorkloadRows.length, 8);
    assert.ok(ownerWorkloadRows.every((row) => row.recordType === "deveco_build_log_owner_workload" && row.schemaVersion === "deveco-build-log-owner-workload.v1"));
    assert.ok(ownerWorkloadRows.every((row) => row.offline === true && row.authRequired === false && row.writeback === false));
    assert.ok(ownerWorkloadRows.some((row) => row.ownerLane === "module_configuration" && row.firstFailureTaskCount === 1 && row.taskIds.includes(firstFailureTask.taskId)));
    assert.ok(ownerWorkloadRows.some((row) => row.ownerLane === "release_artifact" && row.p0TaskCount === 1 && row.blockedTaskCount === 1 && row.sourceIssueTypes.includes("artifact_packaging")));
    assert.ok(ownerWorkloadRows.every((row) => row.localBoundary.includes("does not create external tickets or assign real accounts")));

    const ownerWorkloadCsvOut = path.join(tempDir, "deveco-build-log-owner-workload.csv");
    const ownerWorkloadCsv = run(["materials", "examples/harmonyos-build-log", "--format", "deveco-build-log-owner-workload-csv", "--out", ownerWorkloadCsvOut]);
    assert.equal(ownerWorkloadCsv.status, 0, ownerWorkloadCsv.stderr);
    const ownerWorkloadCsvContent = fs.readFileSync(ownerWorkloadCsvOut, "utf-8");
    assert.ok(ownerWorkloadCsvContent.startsWith("recordType,schemaVersion,generatedAt,tool,version,projectPath,offline,authRequired,writeback,rank,workloadId,ownerLane,primaryOwnerRole,supportingOwnerRoles,taskCount,p0TaskCount,p1TaskCount,firstFailureTaskCount,blockedTaskCount,groupedTaskCount,duplicateIssueCount,sourceIssueTypes,sourceIssueTypeCount,taskIds,nextAction,workloadReason,handoffNote,localBoundary"));
    assert.match(ownerWorkloadCsvContent, /deveco_build_log_owner_workload/);
    assert.match(ownerWorkloadCsvContent, /deveco-build-log-owner-workload\.v1/);
    assert.match(ownerWorkloadCsvContent, /release_artifact/);
    assert.match(ownerWorkloadCsvContent, /module_configuration/);

    const taskOwnersTemplateOut = path.join(tempDir, "deveco-build-log-task-owners-template.json");
    const taskOwnersTemplateResult = run(["materials", "examples/harmonyos-build-log", "--build-log-task-owners-template", "--out", taskOwnersTemplateOut]);
    assert.equal(taskOwnersTemplateResult.status, 0, taskOwnersTemplateResult.stderr);
    assert.equal(taskOwnersTemplateResult.stdout, "");
    const taskOwnersTemplate = JSON.parse(fs.readFileSync(taskOwnersTemplateOut, "utf-8"));
    assert.equal(taskOwnersTemplate.schemaVersion, "deveco-build-log-task-owners.v1");
    assert.equal(taskOwnersTemplate.projectPath, path.join(ROOT, "examples", "harmonyos-build-log"));
    assert.equal(taskOwnersTemplate.taskCount, 8);
    assert.equal(Object.keys(taskOwnersTemplate.tasks).length, 8);
    assert.ok(Object.values(taskOwnersTemplate.tasks).every((item) => item.owner === "TODO_OWNER" && item.team === "TODO_TEAM"));

    const templateOwnersJson = run(["materials", "examples/harmonyos-build-log", "--json", "--build-log-task-owners", taskOwnersTemplateOut]);
    assert.equal(templateOwnersJson.status, 0, templateOwnersJson.stderr);
    const templateOwnersPayload = JSON.parse(templateOwnersJson.stdout);
    assert.equal(templateOwnersPayload.summary.devecoBuildLogRealOwnerAssignedTaskCount, 0);
    assert.equal(templateOwnersPayload.summary.devecoBuildLogUnassignedTaskCount, 8);
    assert.equal(templateOwnersPayload.summary.devecoBuildLogPlaceholderTaskOwnerCount, 8);
    assert.equal(templateOwnersPayload.summary.devecoBuildLogTaskOwnerReadinessItemCount, 8);
    assert.ok(templateOwnersPayload.devecoBuildLogTasks.every((item) => item.ownership && item.ownership.placeholder === true));
    assert.ok(templateOwnersPayload.devecoBuildLogTaskOwnerReadinessItems.every((item) => item.handoffId.startsWith("deveco-build-log-owner-readiness:placeholder_owner:")));

    const templateOwnerGate = run(["materials", "examples/harmonyos-build-log", "--json", "--build-log-task-owners", taskOwnersTemplateOut, "--fail-on-build-log-task-owner-gaps"]);
    assert.equal(templateOwnerGate.status, 2);
    const templateOwnerGatePayload = JSON.parse(templateOwnerGate.stdout);
    assert.equal(templateOwnerGatePayload.devecoBuildLogTaskOwnerGate.ok, false);
    assert.equal(templateOwnerGatePayload.devecoBuildLogTaskOwnerGate.failedTaskCount, 8);
    assert.equal(templateOwnerGatePayload.devecoBuildLogTaskOwnerGate.unassignedTaskIds.length, 8);
    assert.equal(templateOwnerGatePayload.devecoBuildLogTaskOwnerGate.placeholderTaskCount, 8);
    assert.equal(templateOwnerGatePayload.devecoBuildLogTaskOwnerGate.placeholderTaskIds.length, 8);
    assert.deepEqual(templateOwnerGatePayload.devecoBuildLogTaskOwnerGate.staleTaskIds, []);

    const readyBuildLogOwners = JSON.parse(JSON.stringify(taskOwnersTemplate));
    Object.entries(readyBuildLogOwners.tasks).forEach(([taskId, metadata], index) => {
      metadata.owner = `build-owner-${index + 1}`;
      metadata.team = "HarmonyOS Build";
      metadata.status = index === 0 ? "blocked" : "active";
      metadata.priority = taskId.includes(":artifact:") ? "P0" : metadata.priority;
      metadata.notes = `ready owner for ${taskId}`;
    });
    const readyBuildLogOwnersOut = path.join(tempDir, "deveco-build-log-task-owners.json");
    fs.writeFileSync(readyBuildLogOwnersOut, JSON.stringify(readyBuildLogOwners, null, 2), "utf-8");
    const readyBuildLogOwnersJson = run(["materials", "examples/harmonyos-build-log", "--json", "--build-log-task-owners", readyBuildLogOwnersOut, "--fail-on-build-log-task-owner-gaps"]);
    assert.equal(readyBuildLogOwnersJson.status, 0, readyBuildLogOwnersJson.stderr);
    const readyBuildLogOwnersPayload = JSON.parse(readyBuildLogOwnersJson.stdout);
    assert.equal(readyBuildLogOwnersPayload.summary.devecoBuildLogRealOwnerAssignedTaskCount, 8);
    assert.equal(readyBuildLogOwnersPayload.summary.devecoBuildLogUnassignedTaskCount, 0);
    assert.equal(readyBuildLogOwnersPayload.summary.devecoBuildLogPlaceholderTaskOwnerCount, 0);
    assert.equal(readyBuildLogOwnersPayload.devecoBuildLogTaskOwnerGate.ok, true);
    assert.deepEqual(readyBuildLogOwnersPayload.devecoBuildLogTaskOwnerGate.unassignedTaskIds, []);
    assert.deepEqual(readyBuildLogOwnersPayload.devecoBuildLogTaskOwnerGate.placeholderTaskIds, []);
    assert.deepEqual(readyBuildLogOwnersPayload.devecoBuildLogTaskOwnerGate.staleTaskIds, []);
    assert.deepEqual(readyBuildLogOwnersPayload.devecoBuildLogTaskOwnerGate.failedTaskIds, []);
    assert.ok(readyBuildLogOwnersPayload.devecoBuildLogTasks.some((item) => item.ownership && item.ownership.owner === "build-owner-1" && item.ownership.status === "blocked"));

    const wrongSchemaBuildLogOwnersOut = path.join(tempDir, "wrong-schema-deveco-build-log-task-owners.json");
    const wrongSchemaBuildLogOwners = JSON.parse(JSON.stringify(readyBuildLogOwners));
    wrongSchemaBuildLogOwners.schemaVersion = "android-validation-task-owners.v1";
    fs.writeFileSync(wrongSchemaBuildLogOwnersOut, JSON.stringify(wrongSchemaBuildLogOwners, null, 2), "utf-8");
    const wrongSchemaBuildLogOwnersJson = run(["materials", "examples/harmonyos-build-log", "--json", "--build-log-task-owners", wrongSchemaBuildLogOwnersOut]);
    assert.equal(wrongSchemaBuildLogOwnersJson.status, 1);
    expectJsonError(wrongSchemaBuildLogOwnersJson, "invalid_config", /schemaVersion must be deveco-build-log-task-owners\.v1/);

    const wrongProjectPathBuildLogOwnersOut = path.join(tempDir, "wrong-project-path-deveco-build-log-task-owners.json");
    const wrongProjectPathBuildLogOwners = JSON.parse(JSON.stringify(readyBuildLogOwners));
    wrongProjectPathBuildLogOwners.projectPath = path.join(ROOT, "examples", "android-native");
    fs.writeFileSync(wrongProjectPathBuildLogOwnersOut, JSON.stringify(wrongProjectPathBuildLogOwners, null, 2), "utf-8");
    const wrongProjectPathBuildLogOwnersJson = run(["materials", "examples/harmonyos-build-log", "--json", "--build-log-task-owners", wrongProjectPathBuildLogOwnersOut]);
    assert.equal(wrongProjectPathBuildLogOwnersJson.status, 1);
    expectJsonError(wrongProjectPathBuildLogOwnersJson, "invalid_config", /projectPath must match current project/);

    const trimmedProjectPathBuildLogOwnersOut = path.join(tempDir, "trimmed-project-path-deveco-build-log-task-owners.json");
    const trimmedProjectPathBuildLogOwners = JSON.parse(JSON.stringify(readyBuildLogOwners));
    trimmedProjectPathBuildLogOwners.projectPath = `  ${trimmedProjectPathBuildLogOwners.projectPath}\t`;
    fs.writeFileSync(trimmedProjectPathBuildLogOwnersOut, JSON.stringify(trimmedProjectPathBuildLogOwners, null, 2), "utf-8");
    const trimmedProjectPathBuildLogOwnersJson = run(["materials", "examples/harmonyos-build-log", "--json", "--build-log-task-owners", trimmedProjectPathBuildLogOwnersOut, "--fail-on-build-log-task-owner-gaps"]);
    assert.equal(trimmedProjectPathBuildLogOwnersJson.status, 0, trimmedProjectPathBuildLogOwnersJson.stderr);
    const trimmedProjectPathBuildLogOwnersPayload = JSON.parse(trimmedProjectPathBuildLogOwnersJson.stdout);
    assert.equal(trimmedProjectPathBuildLogOwnersPayload.summary.devecoBuildLogRealOwnerAssignedTaskCount, 8);
    assert.equal(trimmedProjectPathBuildLogOwnersPayload.devecoBuildLogTaskOwnerGate.ok, true);

    const trimmedBuildLogTaskId = payload.devecoBuildLogTasks[0].taskId;
    const trimmedTaskIdBuildLogOwners = {
      schemaVersion: "deveco-build-log-task-owners.v1",
      projectPath: taskOwnersTemplate.projectPath,
      tasks: {
        [`  ${trimmedBuildLogTaskId}\t`]: {
          owner: "trimmed-build-owner",
          team: "Build Team",
          status: "active",
          priority: "P0",
          notes: "task id key carries spreadsheet whitespace"
        }
      }
    };
    const trimmedTaskIdBuildLogOwnersOut = path.join(tempDir, "trimmed-task-id-deveco-build-log-task-owners.json");
    fs.writeFileSync(trimmedTaskIdBuildLogOwnersOut, JSON.stringify(trimmedTaskIdBuildLogOwners, null, 2), "utf-8");
    const trimmedTaskIdBuildLogOwnersJson = run(["materials", "examples/harmonyos-build-log", "--json", "--build-log-task-owners", trimmedTaskIdBuildLogOwnersOut]);
    assert.equal(trimmedTaskIdBuildLogOwnersJson.status, 0, trimmedTaskIdBuildLogOwnersJson.stderr);
    const trimmedTaskIdBuildLogOwnersPayload = JSON.parse(trimmedTaskIdBuildLogOwnersJson.stdout);
    assert.equal(trimmedTaskIdBuildLogOwnersPayload.summary.devecoBuildLogRealOwnerAssignedTaskCount, 1);
    assert.equal(trimmedTaskIdBuildLogOwnersPayload.summary.devecoBuildLogStaleTaskOwnerMappingCount, 0);
    const trimmedBuildLogTask = trimmedTaskIdBuildLogOwnersPayload.devecoBuildLogTasks.find((item) => item.taskId === trimmedBuildLogTaskId);
    assert.equal(trimmedBuildLogTask.ownership.owner, "trimmed-build-owner");
    assert.equal(trimmedBuildLogTask.ownership.assignmentReady, true);

    const blankTaskIdBuildLogOwnersOut = path.join(tempDir, "blank-task-id-deveco-build-log-task-owners.json");
    fs.writeFileSync(blankTaskIdBuildLogOwnersOut, JSON.stringify({
      schemaVersion: "deveco-build-log-task-owners.v1",
      projectPath: taskOwnersTemplate.projectPath,
      tasks: {
        " \t ": {
          owner: "blank-key-owner",
          team: "Build Team"
        }
      }
    }, null, 2), "utf-8");
    const blankTaskIdBuildLogOwnersJson = run(["materials", "examples/harmonyos-build-log", "--json", "--build-log-task-owners", blankTaskIdBuildLogOwnersOut]);
    assert.equal(blankTaskIdBuildLogOwnersJson.status, 1);
    expectJsonError(blankTaskIdBuildLogOwnersJson, "invalid_config", /task id must not be blank/);

    const duplicateTaskIdBuildLogOwnersOut = path.join(tempDir, "duplicate-task-id-deveco-build-log-task-owners.json");
    fs.writeFileSync(duplicateTaskIdBuildLogOwnersOut, JSON.stringify({
      schemaVersion: "deveco-build-log-task-owners.v1",
      projectPath: taskOwnersTemplate.projectPath,
      tasks: {
        [trimmedBuildLogTaskId]: {
          owner: "owner-a",
          team: "Build Team"
        },
        [` ${trimmedBuildLogTaskId} `]: {
          owner: "owner-b",
          team: "Build Team"
        }
      }
    }, null, 2), "utf-8");
    const duplicateTaskIdBuildLogOwnersJson = run(["materials", "examples/harmonyos-build-log", "--json", "--build-log-task-owners", duplicateTaskIdBuildLogOwnersOut]);
    assert.equal(duplicateTaskIdBuildLogOwnersJson.status, 1);
    expectJsonError(duplicateTaskIdBuildLogOwnersJson, "invalid_config", /duplicate task id after trimming/);

    const missingTeamBuildLogOwners = JSON.parse(JSON.stringify(readyBuildLogOwners));
    delete missingTeamBuildLogOwners.tasks[trimmedBuildLogTaskId].team;
    const missingTeamBuildLogOwnersOut = path.join(tempDir, "missing-team-deveco-build-log-task-owners.json");
    fs.writeFileSync(missingTeamBuildLogOwnersOut, JSON.stringify(missingTeamBuildLogOwners, null, 2), "utf-8");
    const missingTeamBuildLogOwnersJson = run(["materials", "examples/harmonyos-build-log", "--json", "--build-log-task-owners", missingTeamBuildLogOwnersOut, "--fail-on-build-log-task-owner-gaps"]);
    assert.equal(missingTeamBuildLogOwnersJson.status, 2);
    const missingTeamBuildLogOwnersPayload = JSON.parse(missingTeamBuildLogOwnersJson.stdout);
    assert.equal(missingTeamBuildLogOwnersPayload.summary.devecoBuildLogRealOwnerAssignedTaskCount, 7);
    assert.equal(missingTeamBuildLogOwnersPayload.summary.devecoBuildLogUnassignedTaskCount, 1);
    assert.equal(missingTeamBuildLogOwnersPayload.devecoBuildLogTaskOwnerGate.failedTaskCount, 1);
    assert.deepEqual(missingTeamBuildLogOwnersPayload.devecoBuildLogTaskOwnerGate.unassignedTaskIds, [trimmedBuildLogTaskId]);
    assert.deepEqual(missingTeamBuildLogOwnersPayload.devecoBuildLogTaskOwnerGate.placeholderTaskIds, []);
    assert.deepEqual(missingTeamBuildLogOwnersPayload.devecoBuildLogTaskOwnerGate.staleTaskIds, []);
    assert.ok(missingTeamBuildLogOwnersPayload.devecoBuildLogTaskOwnerReadinessItems.some((item) => item.taskId === trimmedBuildLogTaskId && item.reason.includes("真实 team")));

    const blankBuildLogOwnerMetadata = JSON.parse(JSON.stringify(readyBuildLogOwners));
    blankBuildLogOwnerMetadata.tasks[trimmedBuildLogTaskId].owner = "   ";
    blankBuildLogOwnerMetadata.tasks[trimmedBuildLogTaskId].team = "\t  ";
    blankBuildLogOwnerMetadata.tasks[trimmedBuildLogTaskId].priority = " P1 ";
    const blankBuildLogOwnerMetadataOut = path.join(tempDir, "blank-owner-deveco-build-log-task-owners.json");
    fs.writeFileSync(blankBuildLogOwnerMetadataOut, JSON.stringify(blankBuildLogOwnerMetadata, null, 2), "utf-8");
    const blankBuildLogOwnerMetadataJson = run(["materials", "examples/harmonyos-build-log", "--json", "--build-log-task-owners", blankBuildLogOwnerMetadataOut, "--fail-on-build-log-task-owner-gaps"]);
    assert.equal(blankBuildLogOwnerMetadataJson.status, 2);
    const blankBuildLogOwnerMetadataPayload = JSON.parse(blankBuildLogOwnerMetadataJson.stdout);
    const blankOwnerTask = blankBuildLogOwnerMetadataPayload.devecoBuildLogTasks.find((item) => item.taskId === trimmedBuildLogTaskId);
    assert.equal(blankOwnerTask.ownership.assignmentReady, false);
    assert.deepEqual(blankOwnerTask.ownership.missingFields, ["owner", "team"]);
    assert.deepEqual(blankBuildLogOwnerMetadataPayload.devecoBuildLogTaskOwnerGate.unassignedTaskIds, [trimmedBuildLogTaskId]);
    assert.deepEqual(blankBuildLogOwnerMetadataPayload.devecoBuildLogTaskOwnerGate.placeholderTaskIds, []);
    assert.deepEqual(blankBuildLogOwnerMetadataPayload.devecoBuildLogTaskOwnerGate.staleTaskIds, []);

    const partialBuildLogOwners = {
      schemaVersion: "deveco-build-log-task-owners.v1",
      projectPath: taskOwnersTemplate.projectPath,
      tasks: {
        [trimmedBuildLogTaskId]: {
          owner: "module-owner",
          team: "Build Team",
          status: "active",
          priority: "P0",
          notes: "first build-log task assigned"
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
    const partialBuildLogOwnersOut = path.join(tempDir, "partial-deveco-build-log-task-owners.json");
    fs.writeFileSync(partialBuildLogOwnersOut, JSON.stringify(partialBuildLogOwners, null, 2), "utf-8");
    const partialBuildLogOwnersJson = run(["materials", "examples/harmonyos-build-log", "--json", "--build-log-task-owners", partialBuildLogOwnersOut]);
    assert.equal(partialBuildLogOwnersJson.status, 0, partialBuildLogOwnersJson.stderr);
    const partialBuildLogOwnersPayload = JSON.parse(partialBuildLogOwnersJson.stdout);
    assert.equal(partialBuildLogOwnersPayload.summary.devecoBuildLogRealOwnerAssignedTaskCount, 1);
    assert.equal(partialBuildLogOwnersPayload.summary.devecoBuildLogUnassignedTaskCount, 7);
    assert.equal(partialBuildLogOwnersPayload.summary.devecoBuildLogStaleTaskOwnerMappingCount, 1);
    assert.ok(partialBuildLogOwnersPayload.devecoBuildLogTaskOwnerReadinessItems.some((item) => item.type === "stale_task_owner_mapping" && item.taskId === "deveco-build-log:stale:task"));
    const partialBuildLogOwnerGate = run(["materials", "examples/harmonyos-build-log", "--json", "--build-log-task-owners", partialBuildLogOwnersOut, "--fail-on-build-log-task-owner-gaps"]);
    assert.equal(partialBuildLogOwnerGate.status, 2);
    const partialBuildLogOwnerGatePayload = JSON.parse(partialBuildLogOwnerGate.stdout);
    assert.equal(partialBuildLogOwnerGatePayload.devecoBuildLogTaskOwnerGate.unassignedTaskIds.length, 7);
    assert.deepEqual(partialBuildLogOwnerGatePayload.devecoBuildLogTaskOwnerGate.placeholderTaskIds, []);
    assert.deepEqual(partialBuildLogOwnerGatePayload.devecoBuildLogTaskOwnerGate.staleTaskIds, ["deveco-build-log:stale:task"]);

    const ownerRowsOut = path.join(tempDir, "deveco-build-log-tasks-with-owners.jsonl");
    const ownerRowsResult = run(["materials", "examples/harmonyos-build-log", "--format", "deveco-build-log-tasks-jsonl", "--build-log-task-owners", partialBuildLogOwnersOut, "--out", ownerRowsOut]);
    assert.equal(ownerRowsResult.status, 0, ownerRowsResult.stderr);
    const ownerRows = fs.readFileSync(ownerRowsOut, "utf-8").trim().split(/\r?\n/).map((line) => JSON.parse(line));
    assert.ok(ownerRows.some((row) => row.taskOwner === "module-owner" && row.taskAssignmentReady === true && row.ownerGateEnabled === false));
    assert.ok(ownerRows.some((row) => row.ownerReadinessType === "unassigned_task"));

    const ownerReadinessJsonlOut = path.join(tempDir, "deveco-build-log-task-owner-readiness.jsonl");
    const ownerReadinessJsonl = run(["materials", "examples/harmonyos-build-log", "--format", "deveco-build-log-task-owner-readiness-jsonl", "--build-log-task-owners", partialBuildLogOwnersOut, "--out", ownerReadinessJsonlOut]);
    assert.equal(ownerReadinessJsonl.status, 0, ownerReadinessJsonl.stderr);
    assert.equal(ownerReadinessJsonl.stdout, "");
    const ownerReadinessRows = fs.readFileSync(ownerReadinessJsonlOut, "utf-8").trim().split(/\r?\n/).map((line) => JSON.parse(line));
    assert.equal(ownerReadinessRows.length, 8);
    assert.ok(ownerReadinessRows.every((row) => row.recordType === "deveco_build_log_task_owner_readiness_item" && row.schemaVersion === "deveco-build-log-task-owner-readiness.v1"));
    assert.ok(ownerReadinessRows.every((row) => row.offline === true && row.authRequired === false && row.writeback === false));
    assert.ok(ownerReadinessRows.some((row) => row.type === "unassigned_task" && row.ownerAssignmentReady === false));
    assert.ok(ownerReadinessRows.some((row) => row.type === "stale_task_owner_mapping" && row.taskId === "deveco-build-log:stale:task" && row.owner === "old-owner"));

    const ownerReadinessCsvOut = path.join(tempDir, "deveco-build-log-task-owner-readiness.csv");
    const ownerReadinessCsv = run(["materials", "examples/harmonyos-build-log", "--format", "deveco-build-log-task-owner-readiness-csv", "--build-log-task-owners", partialBuildLogOwnersOut, "--out", ownerReadinessCsvOut]);
    assert.equal(ownerReadinessCsv.status, 0, ownerReadinessCsv.stderr);
    assert.equal(ownerReadinessCsv.stdout, "");
    const ownerReadinessCsvContent = fs.readFileSync(ownerReadinessCsvOut, "utf-8");
    assert.ok(ownerReadinessCsvContent.startsWith("recordType,schemaVersion,generatedAt,tool,version,projectPath,taskOwnersPath,offline,authRequired,writeback,"));
    assert.match(ownerReadinessCsvContent, /deveco_build_log_task_owner_readiness_item/);
    assert.match(ownerReadinessCsvContent, /stale_task_owner_mapping/);
    assert.match(ownerReadinessCsvContent, /unassigned_task/);

    const taskEvidenceTemplateOut = path.join(tempDir, "deveco-build-log-task-evidence-template.json");
    const taskEvidenceTemplateResult = run(["materials", "examples/harmonyos-build-log", "--build-log-task-evidence-template", "--out", taskEvidenceTemplateOut]);
    assert.equal(taskEvidenceTemplateResult.status, 0, taskEvidenceTemplateResult.stderr);
    assert.equal(taskEvidenceTemplateResult.stdout, "");
    const taskEvidenceTemplate = JSON.parse(fs.readFileSync(taskEvidenceTemplateOut, "utf-8"));
    assert.equal(taskEvidenceTemplate.schemaVersion, "deveco-build-log-task-evidence.v1");
    assert.equal(taskEvidenceTemplate.projectPath, path.join(ROOT, "examples", "harmonyos-build-log"));
    assert.equal(taskEvidenceTemplate.taskCount, 8);
    assert.ok(Object.values(taskEvidenceTemplate.tasks).every((item) => item.reviewer === "TODO_REVIEWER" && item.evidenceRefs.includes("TODO_EVIDENCE_REF")));

    const templateEvidenceJson = run(["materials", "examples/harmonyos-build-log", "--json", "--build-log-task-evidence", taskEvidenceTemplateOut]);
    assert.equal(templateEvidenceJson.status, 0, templateEvidenceJson.stderr);
    const templateEvidencePayload = JSON.parse(templateEvidenceJson.stdout);
    assert.equal(templateEvidencePayload.summary.devecoBuildLogEvidenceClosedTaskCount, 0);
    assert.equal(templateEvidencePayload.summary.devecoBuildLogEvidenceOpenTaskCount, 8);
    assert.equal(templateEvidencePayload.summary.devecoBuildLogEvidencePlaceholderTaskCount, 8);
    assert.equal(templateEvidencePayload.summary.devecoBuildLogTaskEvidenceReadinessItemCount, 8);
    assert.ok(templateEvidencePayload.devecoBuildLogTasks.every((item) => item.evidenceClosure && item.evidenceClosure.placeholder === true));
    assert.ok(templateEvidencePayload.devecoBuildLogTaskEvidenceReadinessItems.every((item) => item.handoffId.startsWith("deveco-build-log-evidence-readiness:placeholder_evidence:")));

    const templateEvidenceGate = run(["materials", "examples/harmonyos-build-log", "--json", "--build-log-task-evidence", taskEvidenceTemplateOut, "--fail-on-build-log-task-evidence-gaps"]);
    assert.equal(templateEvidenceGate.status, 2);
    const templateEvidenceGatePayload = JSON.parse(templateEvidenceGate.stdout);
    assert.equal(templateEvidenceGatePayload.devecoBuildLogTaskEvidenceGate.ok, false);
    assert.equal(templateEvidenceGatePayload.devecoBuildLogTaskEvidenceGate.failedTaskCount, 8);
    assert.equal(templateEvidenceGatePayload.devecoBuildLogTaskEvidenceGate.openTaskIds.length, 8);
    assert.deepEqual(templateEvidenceGatePayload.devecoBuildLogTaskEvidenceGate.missingTaskEvidenceIds, []);
    assert.equal(templateEvidenceGatePayload.devecoBuildLogTaskEvidenceGate.placeholderTaskCount, 8);
    assert.equal(templateEvidenceGatePayload.devecoBuildLogTaskEvidenceGate.placeholderTaskIds.length, 8);
    assert.deepEqual(templateEvidenceGatePayload.devecoBuildLogTaskEvidenceGate.blockedTaskIds, []);
    assert.deepEqual(templateEvidenceGatePayload.devecoBuildLogTaskEvidenceGate.staleTaskIds, []);

    const readyBuildLogEvidence = JSON.parse(JSON.stringify(taskEvidenceTemplate));
    Object.entries(readyBuildLogEvidence.tasks).forEach(([taskId, metadata], index) => {
      metadata.status = "done";
      metadata.result = "passed";
      metadata.reviewer = `build-reviewer-${index + 1}`;
      metadata.evidenceRefs = [`docs/deveco-build-log-${index + 1}.md#${taskId.replace(/[^a-z0-9]+/gi, "-")}`];
      metadata.notes = `ready evidence for ${taskId}`;
    });
    const readyBuildLogEvidenceOut = path.join(tempDir, "deveco-build-log-task-evidence.json");
    fs.writeFileSync(readyBuildLogEvidenceOut, JSON.stringify(readyBuildLogEvidence, null, 2), "utf-8");
    const readyBuildLogEvidenceJson = run(["materials", "examples/harmonyos-build-log", "--json", "--build-log-task-evidence", readyBuildLogEvidenceOut, "--fail-on-build-log-task-evidence-gaps"]);
    assert.equal(readyBuildLogEvidenceJson.status, 0, readyBuildLogEvidenceJson.stderr);
    const readyBuildLogEvidencePayload = JSON.parse(readyBuildLogEvidenceJson.stdout);
    assert.equal(readyBuildLogEvidencePayload.summary.devecoBuildLogEvidenceClosedTaskCount, 8);
    assert.equal(readyBuildLogEvidencePayload.summary.devecoBuildLogEvidenceOpenTaskCount, 0);
    assert.equal(readyBuildLogEvidencePayload.summary.devecoBuildLogEvidencePlaceholderTaskCount, 0);
    assert.equal(readyBuildLogEvidencePayload.devecoBuildLogTaskEvidenceGate.ok, true);
    assert.deepEqual(readyBuildLogEvidencePayload.devecoBuildLogTaskEvidenceGate.openTaskIds, []);
    assert.deepEqual(readyBuildLogEvidencePayload.devecoBuildLogTaskEvidenceGate.missingTaskEvidenceIds, []);
    assert.deepEqual(readyBuildLogEvidencePayload.devecoBuildLogTaskEvidenceGate.placeholderTaskIds, []);
    assert.deepEqual(readyBuildLogEvidencePayload.devecoBuildLogTaskEvidenceGate.blockedTaskIds, []);
    assert.deepEqual(readyBuildLogEvidencePayload.devecoBuildLogTaskEvidenceGate.staleTaskIds, []);
    assert.deepEqual(readyBuildLogEvidencePayload.devecoBuildLogTaskEvidenceGate.failedTaskIds, []);

    const wrongSchemaBuildLogEvidenceOut = path.join(tempDir, "wrong-schema-deveco-build-log-task-evidence.json");
    const wrongSchemaBuildLogEvidence = JSON.parse(JSON.stringify(readyBuildLogEvidence));
    wrongSchemaBuildLogEvidence.schemaVersion = "android-validation-task-evidence.v1";
    fs.writeFileSync(wrongSchemaBuildLogEvidenceOut, JSON.stringify(wrongSchemaBuildLogEvidence, null, 2), "utf-8");
    const wrongSchemaBuildLogEvidenceJson = run(["materials", "examples/harmonyos-build-log", "--json", "--build-log-task-evidence", wrongSchemaBuildLogEvidenceOut]);
    assert.equal(wrongSchemaBuildLogEvidenceJson.status, 1);
    expectJsonError(wrongSchemaBuildLogEvidenceJson, "invalid_config", /schemaVersion must be deveco-build-log-task-evidence\.v1/);

    const wrongProjectPathBuildLogEvidenceOut = path.join(tempDir, "wrong-project-path-deveco-build-log-task-evidence.json");
    const wrongProjectPathBuildLogEvidence = JSON.parse(JSON.stringify(readyBuildLogEvidence));
    wrongProjectPathBuildLogEvidence.projectPath = path.join(ROOT, "examples", "android-native");
    fs.writeFileSync(wrongProjectPathBuildLogEvidenceOut, JSON.stringify(wrongProjectPathBuildLogEvidence, null, 2), "utf-8");
    const wrongProjectPathBuildLogEvidenceJson = run(["materials", "examples/harmonyos-build-log", "--json", "--build-log-task-evidence", wrongProjectPathBuildLogEvidenceOut]);
    assert.equal(wrongProjectPathBuildLogEvidenceJson.status, 1);
    expectJsonError(wrongProjectPathBuildLogEvidenceJson, "invalid_config", /projectPath must match current project/);

    const outsideRefBuildLogEvidenceOut = path.join(tempDir, "outside-ref-deveco-build-log-task-evidence.json");
    const outsideRefBuildLogEvidence = JSON.parse(JSON.stringify(readyBuildLogEvidence));
    outsideRefBuildLogEvidence.tasks[trimmedBuildLogTaskId].evidenceRefs = ["../outside/build-log.md"];
    fs.writeFileSync(outsideRefBuildLogEvidenceOut, JSON.stringify(outsideRefBuildLogEvidence, null, 2), "utf-8");
    const outsideRefBuildLogEvidenceJson = run(["materials", "examples/harmonyos-build-log", "--json", "--build-log-task-evidence", outsideRefBuildLogEvidenceOut]);
    assert.equal(outsideRefBuildLogEvidenceJson.status, 1);
    expectJsonError(outsideRefBuildLogEvidenceJson, "invalid_config", /must stay within current project/);

    const partialBuildLogEvidence = {
      schemaVersion: "deveco-build-log-task-evidence.v1",
      projectPath: taskEvidenceTemplate.projectPath,
      tasks: {
        [trimmedBuildLogTaskId]: {
          status: "done",
          result: "passed",
          reviewer: "qa-lead",
          evidenceRefs: ["docs/build-log-first-failure.md"],
          notes: "first build-log task closed"
        },
        [payload.devecoBuildLogTasks.find((item) => item.taskId !== trimmedBuildLogTaskId).taskId]: {
          status: "blocked",
          result: "blocked",
          reviewer: "build-qa",
          evidenceRefs: ["docs/build-log-blocked.md"],
          notes: "blocked evidence"
        },
        "deveco-build-log:stale:evidence": {
          status: "done",
          result: "passed",
          reviewer: "old-reviewer",
          evidenceRefs: ["docs/stale.md"],
          notes: "stale evidence"
        }
      }
    };
    const partialBuildLogEvidenceOut = path.join(tempDir, "partial-deveco-build-log-task-evidence.json");
    fs.writeFileSync(partialBuildLogEvidenceOut, JSON.stringify(partialBuildLogEvidence, null, 2), "utf-8");
    const partialBuildLogEvidenceJson = run(["materials", "examples/harmonyos-build-log", "--json", "--build-log-task-evidence", partialBuildLogEvidenceOut]);
    assert.equal(partialBuildLogEvidenceJson.status, 0, partialBuildLogEvidenceJson.stderr);
    const partialBuildLogEvidencePayload = JSON.parse(partialBuildLogEvidenceJson.stdout);
    assert.equal(partialBuildLogEvidencePayload.summary.devecoBuildLogEvidenceClosedTaskCount, 1);
    assert.equal(partialBuildLogEvidencePayload.summary.devecoBuildLogEvidenceOpenTaskCount, 7);
    assert.equal(partialBuildLogEvidencePayload.summary.devecoBuildLogMissingTaskEvidenceCount, 6);
    assert.equal(partialBuildLogEvidencePayload.summary.devecoBuildLogEvidenceBlockedTaskCount, 1);
    assert.equal(partialBuildLogEvidencePayload.summary.devecoBuildLogStaleTaskEvidenceMappingCount, 1);
    assert.ok(partialBuildLogEvidencePayload.devecoBuildLogTaskEvidenceReadinessItems.some((item) => item.type === "blocked_task_evidence"));
    assert.ok(partialBuildLogEvidencePayload.devecoBuildLogTaskEvidenceReadinessItems.some((item) => item.type === "stale_task_evidence_mapping" && item.taskId === "deveco-build-log:stale:evidence"));
    const partialBuildLogEvidenceGate = run(["materials", "examples/harmonyos-build-log", "--json", "--build-log-task-evidence", partialBuildLogEvidenceOut, "--fail-on-build-log-task-evidence-gaps"]);
    assert.equal(partialBuildLogEvidenceGate.status, 2);
    const partialBuildLogEvidenceGatePayload = JSON.parse(partialBuildLogEvidenceGate.stdout);
    assert.equal(partialBuildLogEvidenceGatePayload.devecoBuildLogTaskEvidenceGate.openTaskIds.length, 7);
    assert.equal(partialBuildLogEvidenceGatePayload.devecoBuildLogTaskEvidenceGate.missingTaskEvidenceIds.length, 6);
    assert.deepEqual(partialBuildLogEvidenceGatePayload.devecoBuildLogTaskEvidenceGate.placeholderTaskIds, []);
    assert.equal(partialBuildLogEvidenceGatePayload.devecoBuildLogTaskEvidenceGate.blockedTaskIds.length, 1);
    assert.deepEqual(partialBuildLogEvidenceGatePayload.devecoBuildLogTaskEvidenceGate.staleTaskIds, ["deveco-build-log:stale:evidence"]);

    const evidenceRowsOut = path.join(tempDir, "deveco-build-log-tasks-with-evidence.jsonl");
    const evidenceRowsResult = run(["materials", "examples/harmonyos-build-log", "--format", "deveco-build-log-tasks-jsonl", "--build-log-task-evidence", partialBuildLogEvidenceOut, "--out", evidenceRowsOut]);
    assert.equal(evidenceRowsResult.status, 0, evidenceRowsResult.stderr);
    const evidenceRows = fs.readFileSync(evidenceRowsOut, "utf-8").trim().split(/\r?\n/).map((line) => JSON.parse(line));
    assert.ok(evidenceRows.some((row) => row.taskEvidenceReviewer === "qa-lead" && row.taskClosureReady === true && row.evidenceGateEnabled === false));
    assert.ok(evidenceRows.some((row) => row.taskEvidenceBlocked === true && row.evidenceReadinessType === "blocked_task_evidence"));
    assert.ok(evidenceRows.some((row) => row.evidenceReadinessType === "missing_task_evidence"));

    const evidenceReadinessJsonlOut = path.join(tempDir, "deveco-build-log-task-evidence-readiness.jsonl");
    const evidenceReadinessJsonl = run(["materials", "examples/harmonyos-build-log", "--format", "deveco-build-log-task-evidence-readiness-jsonl", "--build-log-task-evidence", partialBuildLogEvidenceOut, "--out", evidenceReadinessJsonlOut]);
    assert.equal(evidenceReadinessJsonl.status, 0, evidenceReadinessJsonl.stderr);
    const evidenceReadinessRows = fs.readFileSync(evidenceReadinessJsonlOut, "utf-8").trim().split(/\r?\n/).map((line) => JSON.parse(line));
    assert.equal(evidenceReadinessRows.length, 8);
    assert.ok(evidenceReadinessRows.every((row) => row.recordType === "deveco_build_log_task_evidence_readiness_item" && row.schemaVersion === "deveco-build-log-task-evidence-readiness.v1"));
    assert.ok(evidenceReadinessRows.some((row) => row.type === "blocked_task_evidence" && row.evidenceBlocked === true));
    assert.ok(evidenceReadinessRows.some((row) => row.type === "stale_task_evidence_mapping" && row.taskId === "deveco-build-log:stale:evidence"));

    const evidenceReadinessCsvOut = path.join(tempDir, "deveco-build-log-task-evidence-readiness.csv");
    const evidenceReadinessCsv = run(["materials", "examples/harmonyos-build-log", "--format", "deveco-build-log-task-evidence-readiness-csv", "--build-log-task-evidence", partialBuildLogEvidenceOut, "--out", evidenceReadinessCsvOut]);
    assert.equal(evidenceReadinessCsv.status, 0, evidenceReadinessCsv.stderr);
    const evidenceReadinessCsvContent = fs.readFileSync(evidenceReadinessCsvOut, "utf-8");
    assert.ok(evidenceReadinessCsvContent.startsWith("recordType,schemaVersion,generatedAt,tool,version,projectPath,taskEvidencePath,offline,authRequired,writeback,"));
    assert.match(evidenceReadinessCsvContent, /deveco_build_log_task_evidence_readiness_item/);
    assert.match(evidenceReadinessCsvContent, /blocked_task_evidence/);
    assert.match(evidenceReadinessCsvContent, /stale_task_evidence_mapping/);

    const buildLogTaskReadinessJsonlOut = path.join(tempDir, "deveco-build-log-task-readiness.jsonl");
    const buildLogTaskReadinessJsonl = run(["materials", "examples/harmonyos-build-log", "--format", "deveco-build-log-task-readiness-jsonl", "--out", buildLogTaskReadinessJsonlOut]);
    assert.equal(buildLogTaskReadinessJsonl.status, 0, buildLogTaskReadinessJsonl.stderr);
    assert.equal(buildLogTaskReadinessJsonl.stdout, "");
    const buildLogTaskReadinessRows = fs.readFileSync(buildLogTaskReadinessJsonlOut, "utf-8").trim().split(/\r?\n/).map((line) => JSON.parse(line));
    assert.equal(buildLogTaskReadinessRows.length, 8);
    assert.ok(buildLogTaskReadinessRows.every((row) => row.recordType === "deveco_build_log_task_readiness" && row.schemaVersion === "deveco-build-log-task-readiness.v1"));
    assert.ok(buildLogTaskReadinessRows.every((row) => row.offline === true && row.authRequired === false && row.writeback === false));
    assert.ok(buildLogTaskReadinessRows.every((row) => row.readyForRepairReview === false && row.readinessState === "owner_and_evidence_gaps"));
    assert.ok(buildLogTaskReadinessRows.some((row) => row.blockingReasons.includes("task_owner_not_ready") && row.blockingReasons.includes("task_evidence_not_ready")));

    const missingBuildLogReadinessGate = run(["materials", "examples/harmonyos-build-log", "--json", "--fail-on-build-log-task-readiness-gaps"]);
    assert.equal(missingBuildLogReadinessGate.status, 2);
    const missingBuildLogReadinessGatePayload = JSON.parse(missingBuildLogReadinessGate.stdout);
    assert.equal(missingBuildLogReadinessGatePayload.devecoBuildLogTaskReadinessGate.ok, false);
    assert.equal(missingBuildLogReadinessGatePayload.devecoBuildLogTaskReadinessGate.missingTaskOwnersPath, true);
    assert.equal(missingBuildLogReadinessGatePayload.devecoBuildLogTaskReadinessGate.missingTaskEvidencePath, true);
    assert.equal(missingBuildLogReadinessGatePayload.devecoBuildLogTaskReadinessGate.failedTaskCount, 8);
    assert.equal(missingBuildLogReadinessGatePayload.devecoBuildLogTaskReadinessGate.ownerAndEvidenceGapTaskCount, 8);
    assert.deepEqual(missingBuildLogReadinessGatePayload.devecoBuildLogTaskReadinessGate.readyTaskIds, []);
    assert.equal(missingBuildLogReadinessGatePayload.devecoBuildLogTaskReadinessGate.ownerAndEvidenceGapTaskIds.length, 8);

    const repairReadyBuildLogOwners = JSON.parse(JSON.stringify(readyBuildLogOwners));
    Object.values(repairReadyBuildLogOwners.tasks).forEach((metadata) => {
      metadata.status = "active";
    });
    const repairReadyBuildLogOwnersOut = path.join(tempDir, "deveco-build-log-task-owners-repair-ready.json");
    fs.writeFileSync(repairReadyBuildLogOwnersOut, JSON.stringify(repairReadyBuildLogOwners, null, 2), "utf-8");
    const repairReadyBuildLogReadinessOut = path.join(tempDir, "deveco-build-log-task-readiness-ready.jsonl");
    const repairReadyBuildLogReadiness = run(["materials", "examples/harmonyos-build-log", "--format", "deveco-build-log-task-readiness-jsonl", "--build-log-task-owners", repairReadyBuildLogOwnersOut, "--build-log-task-evidence", readyBuildLogEvidenceOut, "--out", repairReadyBuildLogReadinessOut]);
    assert.equal(repairReadyBuildLogReadiness.status, 0, repairReadyBuildLogReadiness.stderr);
    const repairReadyBuildLogReadinessRows = fs.readFileSync(repairReadyBuildLogReadinessOut, "utf-8").trim().split(/\r?\n/).map((line) => JSON.parse(line));
    assert.equal(repairReadyBuildLogReadinessRows.length, 8);
    assert.ok(repairReadyBuildLogReadinessRows.every((row) => row.readyForRepairReview === true && row.readinessState === "ready_for_repair_review"));
    assert.ok(repairReadyBuildLogReadinessRows.every((row) => row.nextAction.includes("人工修复复核")));

    const repairReadyBuildLogGate = run(["materials", "examples/harmonyos-build-log", "--json", "--build-log-task-owners", repairReadyBuildLogOwnersOut, "--build-log-task-evidence", readyBuildLogEvidenceOut, "--fail-on-build-log-task-readiness-gaps"]);
    assert.equal(repairReadyBuildLogGate.status, 0, repairReadyBuildLogGate.stderr);
    const repairReadyBuildLogGatePayload = JSON.parse(repairReadyBuildLogGate.stdout);
    assert.equal(repairReadyBuildLogGatePayload.devecoBuildLogTaskReadinessGate.ok, true);
    assert.equal(repairReadyBuildLogGatePayload.devecoBuildLogTaskReadinessGate.readyTaskCount, 8);
    assert.equal(repairReadyBuildLogGatePayload.devecoBuildLogTaskReadinessGate.failedTaskCount, 0);
    assert.equal(repairReadyBuildLogGatePayload.devecoBuildLogTaskReadinessGate.readyTaskIds.length, 8);
    assert.deepEqual(repairReadyBuildLogGatePayload.devecoBuildLogTaskReadinessGate.failedTaskIds, []);
    assert.equal(repairReadyBuildLogGatePayload.summary.devecoBuildLogTaskReadinessGateOk, true);

    const firstFailureBuildLogTaskId = payload.devecoBuildLogTasks.find((item) => item.isFirstFailure === true).taskId;
    const blockedUpstreamBuildLogOwners = JSON.parse(JSON.stringify(repairReadyBuildLogOwners));
    blockedUpstreamBuildLogOwners.tasks[firstFailureBuildLogTaskId].status = "blocked";
    const blockedUpstreamBuildLogOwnersOut = path.join(tempDir, "blocked-upstream-deveco-build-log-task-owners.json");
    fs.writeFileSync(blockedUpstreamBuildLogOwnersOut, JSON.stringify(blockedUpstreamBuildLogOwners, null, 2), "utf-8");
    const blockedUpstreamBuildLogReadinessOut = path.join(tempDir, "deveco-build-log-task-readiness-blocked-upstream.jsonl");
    const blockedUpstreamBuildLogReadiness = run(["materials", "examples/harmonyos-build-log", "--format", "deveco-build-log-task-readiness-jsonl", "--build-log-task-owners", blockedUpstreamBuildLogOwnersOut, "--build-log-task-evidence", readyBuildLogEvidenceOut, "--out", blockedUpstreamBuildLogReadinessOut]);
    assert.equal(blockedUpstreamBuildLogReadiness.status, 0, blockedUpstreamBuildLogReadiness.stderr);
    const blockedUpstreamBuildLogReadinessRows = fs.readFileSync(blockedUpstreamBuildLogReadinessOut, "utf-8").trim().split(/\r?\n/).map((line) => JSON.parse(line));
    assert.ok(blockedUpstreamBuildLogReadinessRows.some((row) => row.taskId === firstFailureBuildLogTaskId && row.readinessState === "blocked" && row.readyForRepairReview === false));
    const dependencyGapRows = blockedUpstreamBuildLogReadinessRows.filter((row) => row.readinessState === "triage_dependency_gap");
    assert.equal(dependencyGapRows.length, 7);
    assert.ok(dependencyGapRows.every((row) => row.blockedByTaskId === firstFailureBuildLogTaskId && row.triageDependencyReady === false && row.triageDependencyGap === true));
    assert.ok(dependencyGapRows.every((row) => row.blockingReasons.includes(`blocked_by_unready_task:${firstFailureBuildLogTaskId}`)));
    const blockedUpstreamBuildLogGate = run(["materials", "examples/harmonyos-build-log", "--json", "--build-log-task-owners", blockedUpstreamBuildLogOwnersOut, "--build-log-task-evidence", readyBuildLogEvidenceOut, "--fail-on-build-log-task-readiness-gaps"]);
    assert.equal(blockedUpstreamBuildLogGate.status, 2);
    const blockedUpstreamBuildLogGatePayload = JSON.parse(blockedUpstreamBuildLogGate.stdout);
    assert.equal(blockedUpstreamBuildLogGatePayload.devecoBuildLogTaskReadinessGate.readyTaskCount, 0);
    assert.deepEqual(blockedUpstreamBuildLogGatePayload.devecoBuildLogTaskReadinessGate.readyTaskIds, []);
    assert.equal(blockedUpstreamBuildLogGatePayload.devecoBuildLogTaskReadinessGate.failedTaskCount, 8);
    assert.equal(blockedUpstreamBuildLogGatePayload.devecoBuildLogTaskReadinessGate.blockedTaskCount, 1);
    assert.deepEqual(blockedUpstreamBuildLogGatePayload.devecoBuildLogTaskReadinessGate.blockedTaskIds, [firstFailureBuildLogTaskId]);
    assert.equal(blockedUpstreamBuildLogGatePayload.devecoBuildLogTaskReadinessGate.triageDependencyGapTaskCount, 7);
    assert.deepEqual(blockedUpstreamBuildLogGatePayload.devecoBuildLogTaskReadinessGate.triageDependencyGapTaskIds, dependencyGapRows.map((row) => row.taskId).sort());
    assert.deepEqual(blockedUpstreamBuildLogGatePayload.devecoBuildLogTaskReadinessGate.triageDependencyBlockerTaskIds, [firstFailureBuildLogTaskId]);
    assert.equal(blockedUpstreamBuildLogGatePayload.summary.devecoBuildLogTaskReadinessTriageDependencyGapCount, 7);
    assert.equal(blockedUpstreamBuildLogGatePayload.summary.devecoBuildLogTaskReadinessTriageDependencyBlockerCount, 1);

    const missingTeamRepairReadyBuildLogOwners = JSON.parse(JSON.stringify(repairReadyBuildLogOwners));
    delete missingTeamRepairReadyBuildLogOwners.tasks[trimmedBuildLogTaskId].team;
    const missingTeamRepairReadyBuildLogOwnersOut = path.join(tempDir, "missing-team-deveco-build-log-task-owners-repair-ready.json");
    fs.writeFileSync(missingTeamRepairReadyBuildLogOwnersOut, JSON.stringify(missingTeamRepairReadyBuildLogOwners, null, 2), "utf-8");
    const missingTeamBuildLogReadinessGate = run(["materials", "examples/harmonyos-build-log", "--json", "--build-log-task-owners", missingTeamRepairReadyBuildLogOwnersOut, "--build-log-task-evidence", readyBuildLogEvidenceOut, "--fail-on-build-log-task-readiness-gaps"]);
    assert.equal(missingTeamBuildLogReadinessGate.status, 2);
    const missingTeamBuildLogReadinessGatePayload = JSON.parse(missingTeamBuildLogReadinessGate.stdout);
    assert.equal(missingTeamBuildLogReadinessGatePayload.devecoBuildLogTaskReadinessGate.ok, false);
    assert.equal(missingTeamBuildLogReadinessGatePayload.devecoBuildLogTaskReadinessGate.readyTaskCount, 7);
    assert.equal(missingTeamBuildLogReadinessGatePayload.devecoBuildLogTaskReadinessGate.failedTaskCount, 1);
    assert.equal(missingTeamBuildLogReadinessGatePayload.devecoBuildLogTaskReadinessGate.ownerGapTaskCount, 1);
    assert.deepEqual(missingTeamBuildLogReadinessGatePayload.devecoBuildLogTaskReadinessGate.ownerGapTaskIds, [trimmedBuildLogTaskId]);
    assert.deepEqual(missingTeamBuildLogReadinessGatePayload.devecoBuildLogTaskReadinessGate.failedTaskIds, [trimmedBuildLogTaskId]);

    const partialBuildLogReadinessOut = path.join(tempDir, "deveco-build-log-task-readiness-partial.jsonl");
    const partialBuildLogReadiness = run(["materials", "examples/harmonyos-build-log", "--format", "deveco-build-log-task-readiness-jsonl", "--build-log-task-owners", partialBuildLogOwnersOut, "--build-log-task-evidence", partialBuildLogEvidenceOut, "--out", partialBuildLogReadinessOut]);
    assert.equal(partialBuildLogReadiness.status, 0, partialBuildLogReadiness.stderr);
    const partialBuildLogReadinessRows = fs.readFileSync(partialBuildLogReadinessOut, "utf-8").trim().split(/\r?\n/).map((line) => JSON.parse(line));
    assert.ok(partialBuildLogReadinessRows.some((row) => row.taskOwner === "module-owner" && row.taskClosureReady === true && row.readyForRepairReview === false && row.readinessState === "triage_dependency_gap"));
    assert.ok(partialBuildLogReadinessRows.some((row) => row.readinessState === "blocked" && row.blockingReasons.includes("blocked_task_evidence")));
    assert.ok(partialBuildLogReadinessRows.some((row) => row.readinessState === "owner_and_evidence_gaps" && row.ownerReadinessType === "unassigned_task" && row.evidenceReadinessType === "missing_task_evidence"));

    const partialBuildLogReadinessGate = run(["materials", "examples/harmonyos-build-log", "--json", "--build-log-task-owners", partialBuildLogOwnersOut, "--build-log-task-evidence", partialBuildLogEvidenceOut, "--fail-on-build-log-task-readiness-gaps"]);
    assert.equal(partialBuildLogReadinessGate.status, 2);
    const partialBuildLogReadinessGatePayload = JSON.parse(partialBuildLogReadinessGate.stdout);
    assert.equal(partialBuildLogReadinessGatePayload.devecoBuildLogTaskReadinessGate.ok, false);
    assert.equal(partialBuildLogReadinessGatePayload.devecoBuildLogTaskReadinessGate.readyTaskCount, 0);
    assert.equal(partialBuildLogReadinessGatePayload.devecoBuildLogTaskReadinessGate.failedTaskCount, 8);
    assert.equal(partialBuildLogReadinessGatePayload.devecoBuildLogTaskReadinessGate.blockedTaskCount, 1);
    assert.equal(partialBuildLogReadinessGatePayload.devecoBuildLogTaskReadinessGate.blockedTaskIds.length, 1);
    assert.equal(partialBuildLogReadinessGatePayload.devecoBuildLogTaskReadinessGate.triageDependencyGapTaskCount, 1);
    assert.equal(partialBuildLogReadinessGatePayload.devecoBuildLogTaskReadinessGate.triageDependencyGapTaskIds.length, 1);
    assert.equal(partialBuildLogReadinessGatePayload.devecoBuildLogTaskReadinessGate.ownerAndEvidenceGapTaskCount, 6);
    assert.equal(partialBuildLogReadinessGatePayload.devecoBuildLogTaskReadinessGate.ownerAndEvidenceGapTaskIds.length, 6);
    assert.equal(partialBuildLogReadinessGatePayload.summary.devecoBuildLogTaskReadinessGateFailedCount, 8);

    const buildLogTaskReadinessCsvOut = path.join(tempDir, "deveco-build-log-task-readiness.csv");
    const buildLogTaskReadinessCsv = run(["materials", "examples/harmonyos-build-log", "--format", "deveco-build-log-task-readiness-csv", "--build-log-task-owners", partialBuildLogOwnersOut, "--build-log-task-evidence", partialBuildLogEvidenceOut, "--out", buildLogTaskReadinessCsvOut]);
    assert.equal(buildLogTaskReadinessCsv.status, 0, buildLogTaskReadinessCsv.stderr);
    const buildLogTaskReadinessCsvContent = fs.readFileSync(buildLogTaskReadinessCsvOut, "utf-8");
    assert.ok(buildLogTaskReadinessCsvContent.startsWith("recordType,schemaVersion,generatedAt,tool,version,projectPath,taskOwnersPath,taskEvidencePath,offline,authRequired,writeback,"));
    assert.match(buildLogTaskReadinessCsvContent, /deveco_build_log_task_readiness/);
    assert.match(buildLogTaskReadinessCsvContent, /triage_dependency_gap/);
    assert.match(buildLogTaskReadinessCsvContent, /blocked_by_unready_task/);
    assert.match(buildLogTaskReadinessCsvContent, /owner_and_evidence_gaps/);

    const markdown = run(["materials", "examples/harmonyos-build-log", "--format", "markdown", "--out", out]);
    assert.equal(markdown.status, 0, markdown.stderr);
    const content = fs.readFileSync(out, "utf-8");
    assert.match(content, /DevEco\/Hvigor 构建日志问题/);
    assert.match(content, /DevEco\/Hvigor 构建日志 Owner 交接缺口/);
    assert.match(content, /DevEco\/Hvigor 构建日志修复证据缺口/);
    assert.match(content, /DevEco\/Hvigor 构建日志 Owner 负载/);
    assert.match(content, /DevEco\/Hvigor 构建日志交接任务/);
    assert.match(content, /Owner-1/);
    assert.match(content, /任务数：1/);
    assert.match(content, /首个失败点：是/);
    assert.match(content, /分诊泳道：first_failure/);
    assert.match(content, /来源日志信号数：1/);
    assert.match(content, /重复日志信号数：0/);
    assert.match(content, /分派通道：module_configuration/);
    assert.match(content, /主责角色：模块负责人/);
    assert.match(content, /前置任务：deveco-build-log:module:module-missing/);
    assert.match(content, /deveco-build-log:artifact:artifact-packaging/);
    assert.match(content, /resource_missing/);
    assert.match(content, /compile_syntax/);
    assert.match(content, /artifact_packaging/);
    assert.match(content, /hvigor-build\.log/);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("materials groups repeated DevEco/Hvigor build-log issues into one repair task", () => {
  const scan = run(["scan", "examples/harmonyos-build-log-duplicates", "--json"]);
  assert.equal(scan.status, 0, scan.stderr);
  const scanPayload = JSON.parse(scan.stdout);
  assert.equal(scanPayload.scan.devecoBuildLogIssues.length, 6);

  const tempDir = makeTempDir();
  try {
    const materials = run(["materials", "examples/harmonyos-build-log-duplicates", "--json"]);
    assert.equal(materials.status, 0, materials.stderr);
    const payload = JSON.parse(materials.stdout);
    assert.equal(payload.summary.devecoBuildLogIssueCount, 6);
    assert.equal(payload.summary.devecoBuildLogTaskCount, 4);
    assert.equal(payload.summary.devecoBuildLogGroupedTaskCount, 2);
    assert.equal(payload.summary.devecoBuildLogDuplicateIssueCount, 2);
    assert.equal(payload.summary.devecoBuildLogFirstFailureTaskCount, 1);
    assert.equal(payload.summary.devecoBuildLogBlockedTaskCount, 3);
    assert.equal(payload.summary.devecoBuildLogOwnerWorkloadCount, 4);
    assert.ok(payload.devecoBuildLogOwnerWorkload.some((item) => {
      return item.ownerLane === "module_configuration" &&
        item.groupedTaskCount === 1 &&
        item.duplicateIssueCount === 1 &&
        item.firstFailureTaskCount === 1;
    }));
    assert.ok(payload.devecoBuildLogOwnerWorkload.some((item) => {
      return item.ownerLane === "feature_compile" &&
        item.groupedTaskCount === 1 &&
        item.duplicateIssueCount === 1 &&
        item.blockedTaskCount === 1;
    }));

    const moduleTask = payload.devecoBuildLogTasks.find((item) => item.sourceIssueType === "module_missing");
    assert.ok(moduleTask);
    assert.equal(moduleTask.isFirstFailure, true);
    assert.equal(moduleTask.sourceIssueCount, 2);
    assert.equal(moduleTask.duplicateIssueCount, 1);
    assert.equal(moduleTask.relatedEvidence.length, 2);
    assert.equal(moduleTask.ownerLane, "module_configuration");
    assert.equal(moduleTask.primaryOwnerRole, "模块负责人");
    assert.ok(moduleTask.ownerHandoffReason.includes("重复出现 2 次"));
    assert.ok(moduleTask.relatedEvidence.some((evidence) => evidence.line === 2));
    assert.ok(moduleTask.relatedEvidence.some((evidence) => evidence.line === 3));

    const compileTask = payload.devecoBuildLogTasks.find((item) => item.sourceIssueType === "compile_syntax");
    assert.ok(compileTask);
    assert.equal(compileTask.sourceIssueCount, 2);
    assert.equal(compileTask.duplicateIssueCount, 1);
    assert.equal(compileTask.blockedByTaskId, moduleTask.taskId);
    assert.equal(compileTask.triageLane, "blocked_downstream");
    assert.equal(compileTask.ownerLane, "feature_compile");
    assert.equal(compileTask.primaryOwnerRole, "功能开发负责人");

    const jsonlOut = path.join(tempDir, "deveco-build-log-tasks.jsonl");
    const jsonl = run(["materials", "examples/harmonyos-build-log-duplicates", "--format", "deveco-build-log-tasks-jsonl", "--out", jsonlOut]);
    assert.equal(jsonl.status, 0, jsonl.stderr);
    const rows = fs.readFileSync(jsonlOut, "utf-8").trim().split(/\r?\n/).map((line) => JSON.parse(line));
    assert.equal(rows.length, 4);
    assert.ok(rows.every((row) => row.schemaVersion === "deveco-build-log-task.v5"));
    assert.ok(rows.every((row) => row.ownerLane && row.primaryOwnerRole && row.ownerNextAction));
    assert.ok(rows.some((row) => row.sourceIssueType === "module_missing" && row.sourceIssueCount === 2 && row.relatedEvidenceRefs.length === 2));
    assert.ok(rows.some((row) => row.sourceIssueType === "compile_syntax" && row.duplicateIssueCount === 1 && row.blockedByTaskId === moduleTask.taskId));

    const csvOut = path.join(tempDir, "deveco-build-log-tasks.csv");
    const csv = run(["materials", "examples/harmonyos-build-log-duplicates", "--format", "deveco-build-log-tasks-csv", "--out", csvOut]);
    assert.equal(csv.status, 0, csv.stderr);
    const csvContent = fs.readFileSync(csvOut, "utf-8");
    assert.match(csvContent, /deveco-build-log-task\.v5/);
    assert.match(csvContent, /relatedEvidenceRefs/);
    assert.match(csvContent, /module_configuration/);
    assert.match(csvContent, /deveco-build-log-group:module:module-missing/);

    const ownerWorkloadJsonlOut = path.join(tempDir, "deveco-build-log-owner-workload.jsonl");
    const ownerWorkloadJsonl = run(["materials", "examples/harmonyos-build-log-duplicates", "--format", "deveco-build-log-owner-workload-jsonl", "--out", ownerWorkloadJsonlOut]);
    assert.equal(ownerWorkloadJsonl.status, 0, ownerWorkloadJsonl.stderr);
    const workloadRows = fs.readFileSync(ownerWorkloadJsonlOut, "utf-8").trim().split(/\r?\n/).map((line) => JSON.parse(line));
    assert.equal(workloadRows.length, 4);
    assert.ok(workloadRows.every((row) => row.schemaVersion === "deveco-build-log-owner-workload.v1"));
    assert.ok(workloadRows.some((row) => row.ownerLane === "module_configuration" && row.groupedTaskCount === 1 && row.duplicateIssueCount === 1 && row.firstFailureTaskCount === 1));
    assert.ok(workloadRows.some((row) => row.ownerLane === "feature_compile" && row.groupedTaskCount === 1 && row.duplicateIssueCount === 1));

    const ownerWorkloadCsvOut = path.join(tempDir, "deveco-build-log-owner-workload.csv");
    const ownerWorkloadCsv = run(["materials", "examples/harmonyos-build-log-duplicates", "--format", "deveco-build-log-owner-workload-csv", "--out", ownerWorkloadCsvOut]);
    assert.equal(ownerWorkloadCsv.status, 0, ownerWorkloadCsv.stderr);
    const workloadCsv = fs.readFileSync(ownerWorkloadCsvOut, "utf-8");
    assert.match(workloadCsv, /deveco-build-log-owner-workload\.v1/);
    assert.match(workloadCsv, /feature_compile/);

    const mdOut = path.join(tempDir, "build-log-duplicates.md");
    const markdown = run(["materials", "examples/harmonyos-build-log-duplicates", "--format", "markdown", "--out", mdOut]);
    assert.equal(markdown.status, 0, markdown.stderr);
    const md = fs.readFileSync(mdOut, "utf-8");
    assert.match(md, /来源日志信号数：2/);
    assert.match(md, /重复日志信号数：1/);
    assert.match(md, /DevEco\/Hvigor 构建日志 Owner 负载/);
    assert.match(md, /相关证据行/);
    assert.match(md, /分派通道：module_configuration/);
    assert.match(md, /主责角色：模块负责人/);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("scan dependency version reproducibility risks without claiming latest versions", () => {
  const result = run(["scan", "examples/harmonyos-version-risk", "--json"]);
  assert.equal(result.status, 0, result.stderr);
  const report = JSON.parse(result.stdout);
  const byName = new Map(report.scan.dependencyDetails.map((item) => [item.name, item]));
  assert.equal(byName.get("@cashier_alipay/cashiersdk").versionSpec, "^15.8.32");
  assert.equal(byName.get("@cashier_alipay/cashiersdk").versionRisk.kind, "range");
  assert.equal(byName.get("jpush-harmony").versionSpec, "latest");
  assert.equal(byName.get("jpush-harmony").versionRisk.kind, "wildcard");
  assert.equal(byName.get("@ohos/axios").versionSpec, "file:../local-axios");
  assert.equal(byName.get("@ohos/axios").versionRisk.kind, "local_path");
  assert.equal(byName.get("@ohos/hypium").versionSpec, "1.0.6");
  assert.equal(byName.get("@ohos/hypium").versionRisk.kind, "pinned");
  assert.equal(byName.get("@ohos/hypium").versionRisk.reproducible, true);

  const finding = report.findings.find((item) => item.ruleId === "dependency.version_reproducibility");
  assert.ok(finding);
  assert.equal(finding.properties.versionPolicy, "reproducibility");
  assert.equal(finding.remediation.owner, "迁移负责人 + 构建负责人");
  const excerpts = finding.evidence.map((item) => item.excerpt);
  assert.ok(excerpts.includes("@cashier_alipay/cashiersdk@^15.8.32"));
  assert.ok(excerpts.includes("jpush-harmony@latest"));
  assert.ok(excerpts.includes("@ohos/axios@file:../local-axios"));
  assert.ok(!excerpts.some((item) => item.includes("@ohos/hypium")));
  assert.ok(finding.evidence.every((item) => ["range", "wildcard", "local_path"].includes(item.details.versionRisk.kind)));
});

test("scan dependency lockfile coverage distinguishes missing and covered managers", () => {
  const missing = run(["scan", "examples/dependency-lockfile-missing", "--json"]);
  assert.equal(missing.status, 0, missing.stderr);
  const missingReport = JSON.parse(missing.stdout);
  const missingManagers = new Map(missingReport.scan.dependencyManifests.map((item) => [item.manager, item]));
  for (const manager of ["ohpm", "node", "dart_pub", "gradle"]) {
    const manifest = missingManagers.get(manager);
    assert.ok(manifest, `missing manifest manager: ${manager}`);
    assert.ok(manifest.dependencyCount > 0);
    assert.equal(manifest.hasLockfile, false);
    assert.ok(manifest.expectedLockfiles.length > 0);
  }
  assert.equal(missingReport.scan.dependencyLockfileIssues.length, 4);
  const finding = missingReport.findings.find((item) => item.ruleId === "dependency.lockfile_coverage");
  assert.ok(finding);
  assert.equal(finding.properties.versionPolicy, "lockfile_coverage");
  assert.equal(finding.remediation.owner, "迁移负责人 + 构建负责人");
  assert.ok(finding.sourceRefs.includes("official.npm_package_lock"));
  assert.ok(finding.sourceRefs.includes("official.gradle_dependency_locking"));
  const evidenceFiles = new Set(finding.evidence.map((item) => item.file.replace(/\\/g, "/")));
  assert.ok(evidenceFiles.has("oh-package.json5"));
  assert.ok(evidenceFiles.has("package.json"));
  assert.ok(evidenceFiles.has("pubspec.yaml"));
  assert.ok(evidenceFiles.has("build.gradle"));
  assert.ok(finding.evidence.every((item) => item.details.expectedLockfiles.length > 0));

  const materials = run(["materials", "examples/dependency-lockfile-missing", "--json"]);
  assert.equal(materials.status, 0, materials.stderr);
  const materialsPayload = JSON.parse(materials.stdout);
  assert.equal(materialsPayload.summary.lockfileIssueCount, 4);
  assert.equal(materialsPayload.dependencyReproducibility.issues.length, 4);

  const covered = run(["scan", "examples/dependency-lockfile-covered", "--json"]);
  assert.equal(covered.status, 0, covered.stderr);
  const coveredReport = JSON.parse(covered.stdout);
  assert.ok(coveredReport.scan.dependencyManifests.length >= 4);
  assert.ok(coveredReport.scan.dependencyManifests.every((item) => item.hasLockfile));
  assert.ok(coveredReport.scan.dependencyLockfiles.length >= 4);
  assert.ok(!coveredReport.findings.some((item) => item.ruleId === "dependency.lockfile_coverage"));
  assert.ok(!coveredReport.findings.some((item) => item.ruleId === "dependency.lockfile_consistency"));
});

test("scan dependency lockfile consistency detects stale lockfile contents", () => {
  const stale = run(["scan", "examples/dependency-lockfile-stale", "--json"]);
  assert.equal(stale.status, 0, stale.stderr);
  const report = JSON.parse(stale.stdout);
  assert.ok(report.scan.dependencyManifests.every((item) => item.hasLockfile));
  assert.equal(report.scan.dependencyLockfileIssues.length, 0);
  assert.equal(report.scan.dependencyLockfileCoverageIssues.length, 4);
  const finding = report.findings.find((item) => item.ruleId === "dependency.lockfile_consistency");
  assert.ok(finding);
  assert.equal(finding.properties.versionPolicy, "lockfile_content_consistency");
  assert.equal(finding.remediation.owner, "迁移负责人 + 构建负责人");
  const missing = new Set(finding.evidence.map((item) => item.details.dependency));
  assert.ok(missing.has("@ohos/axios"));
  assert.ok(missing.has("lodash"));
  assert.ok(missing.has("webview_flutter"));
  assert.ok(missing.has("com.squareup.okhttp3:okhttp:4.12.0"));
  assert.ok(finding.evidence.every((item) => item.details.lockfiles.length > 0));

  const materials = run(["materials", "examples/dependency-lockfile-stale", "--json"]);
  assert.equal(materials.status, 0, materials.stderr);
  const payload = JSON.parse(materials.stdout);
  assert.equal(payload.summary.lockfileCoverageIssueCount, 4);
  assert.equal(payload.dependencyReproducibility.coverageIssues.length, 4);

  const covered = run(["scan", "examples/dependency-lockfile-covered", "--json"]);
  assert.equal(covered.status, 0, covered.stderr);
  const coveredReport = JSON.parse(covered.stdout);
  assert.equal(coveredReport.scan.dependencyLockfileCoverageIssues.length, 0);
  assert.ok(!coveredReport.findings.some((item) => item.ruleId === "dependency.lockfile_consistency"));
});

test("scan weak privacy material reports missing topic coverage without asking for user input", () => {
  const result = run(["scan", "examples/harmonyos-weak-privacy", "--json"]);
  assert.equal(result.status, 0, result.stderr);
  const report = JSON.parse(result.stdout);
  assert.ok(report.scan.submissionMaterials.privacyFiles.includes(path.join("docs", "privacy-policy.md")));
  assert.deepEqual(report.scan.submissionMaterials.privacyTopics, []);
  assert.equal(report.scan.moduleConfigIssues.length, 0);
  assert.ok(!report.findings.some((finding) => finding.ruleId === "submission.privacy_material_missing"));
  const finding = report.findings.find((item) => item.ruleId === "submission.privacy_material_incomplete");
  assert.equal(finding.properties.check, "topic_coverage");
  assert.ok(finding.evidence.some((item) => item.kind === "submission.privacy_trigger" && item.excerpt === "ohos.permission.READ_IMAGEVIDEO"));
  assert.ok(finding.evidence.some((item) => item.kind === "submission.privacy_file" && item.file.endsWith("privacy-policy.md")));
});

test("scan privacy material requires named SDK disclosure without user input", () => {
  const tempDir = makeTempDir();
  try {
    const project = path.join(tempDir, "harmonyos-entry");
    copyDirSync(path.join(ROOT, "examples", "harmonyos-entry"), project);
    fs.writeFileSync(
      path.join(project, "docs", "privacy-policy.md"),
      [
        "# Privacy Policy",
        "",
        "The app explains location usage, media image selection, file upload, payment processing, and third-party SDK providers.",
        ""
      ].join("\n")
    );

    const result = run(["scan", project, "--json"]);
    assert.equal(result.status, 0, result.stderr);
    const report = JSON.parse(result.stdout);
    assert.ok(report.scan.submissionMaterials.privacyTopics.includes("third_party_sdk"));
    assert.ok(!report.findings.some((finding) => finding.ruleId === "submission.privacy_material_missing"));
    assert.ok(!report.findings.some((finding) => finding.ruleId === "submission.privacy_material_incomplete"));
    const disclosure = report.scan.submissionMaterials.sdkDisclosures.find((item) => item.dependency === "@cashier_alipay/cashiersdk");
    assert.equal(disclosure.status, "missing_named_disclosure");
    assert.ok(disclosure.expectedNames.includes("Alipay"));
    assert.equal(report.scan.submissionMaterials.missingSdkDisclosures.length, 1);

    const finding = report.findings.find((item) => item.ruleId === "submission.sdk_disclosure_incomplete");
    assert.equal(finding.properties.check, "sdk_named_disclosure");
    assert.ok(finding.sourceRefs.includes("internal.sdk_risk_matrix"));
    assert.ok(finding.evidence.some((item) => item.kind === "submission.sdk_disclosure_missing" && item.details.dependency === "@cashier_alipay/cashiersdk"));
    assert.ok(finding.evidence.some((item) => item.kind === "submission.privacy_file" && item.file.endsWith("privacy-policy.md")));

    const materials = run(["materials", project, "--json"]);
    assert.equal(materials.status, 0, materials.stderr);
    const payload = JSON.parse(materials.stdout);
    assert.equal(payload.summary.sdkDisclosureGapCount, 1);
    assert.equal(payload.sdkDisclosureReview.missing.length, 1);
    assert.equal(payload.sdkDisclosureReview.missing[0].dependency, "@cashier_alipay/cashiersdk");
    assert.ok(payload.sdkDisclosureReview.missing[0].action.includes("具名披露"));
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("scan privacy material requires SDK disclosure topic coverage without user input", () => {
  const tempDir = makeTempDir();
  try {
    const project = path.join(tempDir, "harmonyos-entry");
    copyDirSync(path.join(ROOT, "examples", "harmonyos-entry"), project);
    fs.writeFileSync(
      path.join(project, "docs", "privacy-policy.md"),
      [
        "# Privacy Policy",
        "",
        "The app uses Alipay SDK as a third-party SDK provider.",
        "The app explains location usage, media image selection, and file upload.",
        ""
      ].join("\n")
    );

    const result = run(["scan", project, "--json"]);
    assert.equal(result.status, 0, result.stderr);
    const report = JSON.parse(result.stdout);
    const disclosure = report.scan.submissionMaterials.sdkDisclosures.find((item) => item.dependency === "@cashier_alipay/cashiersdk");
    assert.equal(disclosure.status, "covered");
    assert.equal(disclosure.topicStatus, "missing_topics");
    assert.ok(disclosure.requiredTopics.includes("payment"));
    assert.ok(disclosure.missingTopics.includes("payment"));
    assert.ok(!report.findings.some((finding) => finding.ruleId === "submission.sdk_disclosure_incomplete"));

    const finding = report.findings.find((item) => item.ruleId === "submission.sdk_disclosure_topic_incomplete");
    assert.equal(finding.properties.check, "sdk_disclosure_topics");
    assert.ok(finding.sourceRefs.includes("internal.sdk_risk_matrix"));
    assert.ok(finding.evidence.some((item) => item.kind === "submission.sdk_disclosure_topic_missing" && item.details.missingTopics.includes("payment")));
    assert.ok(finding.evidence.some((item) => item.kind === "submission.sdk_disclosure_match" && item.file.endsWith("privacy-policy.md")));

    const materials = run(["materials", project, "--json"]);
    assert.equal(materials.status, 0, materials.stderr);
    const payload = JSON.parse(materials.stdout);
    assert.equal(payload.summary.sdkDisclosureGapCount, 0);
    assert.equal(payload.summary.sdkDisclosureTopicGapCount, 1);
    assert.equal(payload.sdkDisclosureReview.topicMissing.length, 1);
    assert.equal(payload.sdkDisclosureReview.topicMissing[0].dependency, "@cashier_alipay/cashiersdk");
    assert.ok(payload.sdkDisclosureReview.topicMissing[0].missingTopics.includes("payment"));
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("scan privacy material does not count unbound SDK topic keywords as covered", () => {
  const tempDir = makeTempDir();
  try {
    const project = path.join(tempDir, "harmonyos-entry");
    copyDirSync(path.join(ROOT, "examples", "harmonyos-entry"), project);
    fs.writeFileSync(
      path.join(project, "docs", "privacy-policy.md"),
      [
        "# Privacy Policy",
        "",
        "The app uses Alipay SDK as a third-party SDK provider.",
        "",
        "The app explains payment processing, order and refund handling for the checkout feature.",
        "The app explains location usage, media image selection, and file upload.",
        ""
      ].join("\n")
    );

    const result = run(["scan", project, "--json"]);
    assert.equal(result.status, 0, result.stderr);
    const report = JSON.parse(result.stdout);
    assert.ok(!report.findings.some((finding) => finding.ruleId === "submission.sdk_disclosure_incomplete"));
    assert.ok(!report.findings.some((finding) => finding.ruleId === "submission.privacy_material_incomplete"));
    const disclosure = report.scan.submissionMaterials.sdkDisclosures.find((item) => item.dependency === "@cashier_alipay/cashiersdk");
    assert.equal(disclosure.status, "covered");
    assert.equal(disclosure.topicBinding, "near_sdk_name");
    assert.equal(disclosure.topicStatus, "missing_topics");
    assert.ok(disclosure.globalCoveredTopics.includes("payment"));
    assert.ok(!disclosure.coveredTopics.includes("payment"));
    assert.ok(disclosure.missingTopics.includes("payment"));
    assert.ok(disclosure.unboundTopics.includes("payment"));
    assert.ok(disclosure.unboundTopicEvidence.some((item) => item.topic === "payment" && item.file.endsWith("privacy-policy.md")));

    const finding = report.findings.find((item) => item.ruleId === "submission.sdk_disclosure_topic_incomplete");
    assert.equal(finding.properties.check, "sdk_disclosure_topics");
    assert.ok(finding.evidence.some((item) => item.kind === "submission.sdk_disclosure_topic_unbound" && item.details.topic === "payment"));
    assert.ok(finding.evidence.some((item) => item.kind === "submission.sdk_disclosure_topic_missing" && item.details.unboundTopics.includes("payment")));

    const materials = run(["materials", project, "--json"]);
    assert.equal(materials.status, 0, materials.stderr);
    const payload = JSON.parse(materials.stdout);
    assert.equal(payload.summary.sdkDisclosureTopicGapCount, 1);
    assert.equal(payload.summary.sdkDisclosureUnboundTopicCount, 1);
    assert.ok(payload.sdkDisclosureReview.topicMissing[0].unboundTopics.includes("payment"));
    assert.ok(payload.sdkDisclosureReview.topicMissing[0].unboundTopicEvidence.some((item) => item.topic === "payment"));
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("scan privacy material extracts structured SDK disclosure table evidence", () => {
  const tempDir = makeTempDir();
  try {
    const project = path.join(tempDir, "harmonyos-entry");
    copyDirSync(path.join(ROOT, "examples", "harmonyos-entry"), project);
    fs.writeFileSync(
      path.join(project, "docs", "privacy-policy.md"),
      [
        "# Privacy Policy",
        "",
        "| SDK Name | Purpose | Data Type | Sharing |",
        "| --- | --- | --- | --- |",
        "| Alipay SDK | payment processing for checkout order and refund handling | transaction and order identifiers | shared with payment provider |",
        "",
        "The app explains location usage, media image selection, and file upload.",
        ""
      ].join("\n")
    );
    fs.writeFileSync(
      path.join(project, "docs", "privacy-sdk-table.html"),
      [
        "<table>",
        "  <tr><th>SDK 名称</th><th>用途</th><th>数据类型</th><th>共享方式</th></tr>",
        "  <tr>",
        "    <td>Alipay SDK</td>",
        "    <td>支付、订单和退款处理</td>",
        "    <td>交易号和订单标识</td>",
        "    <td>提供给支付服务方</td>",
        "  </tr>",
        "</table>"
      ].join("\n")
    );

    const result = run(["scan", project, "--json"]);
    assert.equal(result.status, 0, result.stderr);
    const report = JSON.parse(result.stdout);
    const rowFormats = report.scan.submissionMaterials.sdkDisclosureRows.map((item) => item.format);
    assert.ok(rowFormats.includes("markdown_table"));
    assert.ok(rowFormats.includes("html_table"));
    assert.equal(report.scan.submissionMaterials.sdkDisclosureTableIssues.length, 0);

    const disclosure = report.scan.submissionMaterials.sdkDisclosures.find((item) => item.dependency === "@cashier_alipay/cashiersdk");
    assert.equal(disclosure.status, "covered");
    assert.equal(disclosure.topicStatus, "covered");
    assert.equal(disclosure.topicBinding, "sdk_disclosure_table_row");
    assert.ok(disclosure.coveredTopics.includes("payment"));
    assert.ok(disclosure.tableEvidence.some((item) => item.format === "markdown_table"));
    assert.ok(disclosure.tableEvidence.some((item) => item.format === "html_table"));
    assert.ok(disclosure.topicEvidence.some((item) => item.topic === "payment" && item.binding === "sdk_disclosure_table_row"));
    assert.ok(!report.findings.some((finding) => finding.ruleId === "submission.sdk_disclosure_topic_incomplete"));

    const materials = run(["materials", project, "--json"]);
    assert.equal(materials.status, 0, materials.stderr);
    const payload = JSON.parse(materials.stdout);
    const item = payload.sdkDisclosureReview.required.find((entry) => entry.dependency === "@cashier_alipay/cashiersdk");
    assert.equal(payload.summary.sdkDisclosureTableRowCount, 2);
    assert.equal(payload.summary.sdkDisclosureTableIssueCount, 0);
    assert.equal(payload.summary.sdkDisclosureTopicGapCount, 0);
    assert.ok(item.tableEvidence.some((entry) => entry.format === "markdown_table"));
    assert.ok(item.tableEvidence.some((entry) => entry.format === "html_table"));
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("scan privacy material reports SDK disclosure table missing key columns", () => {
  const tempDir = makeTempDir();
  try {
    const project = path.join(tempDir, "harmonyos-entry");
    copyDirSync(path.join(ROOT, "examples", "harmonyos-entry"), project);
    fs.writeFileSync(
      path.join(project, "docs", "privacy-policy.md"),
      [
        "# Privacy Policy",
        "",
        "| SDK Name | Purpose |",
        "| --- | --- |",
        "| Alipay SDK | payment processing for checkout order and refund handling |",
        "",
        "The app explains location usage, media image selection, and file upload.",
        ""
      ].join("\n")
    );

    const result = run(["scan", project, "--json"]);
    assert.equal(result.status, 0, result.stderr);
    const report = JSON.parse(result.stdout);
    const row = report.scan.submissionMaterials.sdkDisclosureRows[0];
    assert.ok(row.presentColumns.includes("sdk"));
    assert.ok(row.presentColumns.includes("purpose"));
    assert.ok(row.missingColumns.includes("data"));
    assert.ok(row.missingColumns.includes("sharing"));
    assert.equal(report.scan.submissionMaterials.sdkDisclosureTableIssues.length, 1);
    assert.ok(!report.findings.some((finding) => finding.ruleId === "submission.sdk_disclosure_topic_incomplete"));

    const finding = report.findings.find((item) => item.ruleId === "submission.sdk_disclosure_table_incomplete");
    assert.equal(finding.properties.check, "sdk_disclosure_table_columns");
    assert.ok(finding.evidence.some((item) => item.kind === "submission.sdk_disclosure_table_column_missing" && item.details.missingColumns.includes("data")));
    assert.ok(finding.evidence.some((item) => item.kind === "submission.sdk_disclosure_table_column_missing" && item.details.missingColumns.includes("sharing")));

    const materials = run(["materials", project, "--json"]);
    assert.equal(materials.status, 0, materials.stderr);
    const payload = JSON.parse(materials.stdout);
    assert.equal(payload.summary.sdkDisclosureTableRowCount, 1);
    assert.equal(payload.summary.sdkDisclosureTableIssueCount, 1);
    assert.equal(payload.sdkDisclosureReview.tableIssues.length, 1);
    assert.ok(payload.sdkDisclosureReview.tableIssues[0].missingColumns.includes("data"));
    assert.ok(payload.sdkDisclosureReview.tableIssues[0].missingColumns.includes("sharing"));
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("scan privacy material reports SDK disclosure table empty key cells", () => {
  const tempDir = makeTempDir();
  try {
    const project = path.join(tempDir, "harmonyos-entry");
    copyDirSync(path.join(ROOT, "examples", "harmonyos-entry"), project);
    fs.writeFileSync(
      path.join(project, "docs", "privacy-policy.md"),
      [
        "# Privacy Policy",
        "",
        "| SDK Name | Purpose | Data Type | Sharing |",
        "| --- | --- | --- | --- |",
        "| Alipay SDK | payment processing for checkout order and refund handling | | |",
        "",
        "The app explains location usage, media image selection, and file upload.",
        ""
      ].join("\n")
    );

    const result = run(["scan", project, "--json"]);
    assert.equal(result.status, 0, result.stderr);
    const report = JSON.parse(result.stdout);
    const row = report.scan.submissionMaterials.sdkDisclosureRows[0];
    assert.ok(row.presentColumns.includes("data"));
    assert.ok(row.presentColumns.includes("sharing"));
    assert.equal(row.missingColumns.length, 0);
    assert.ok(row.emptyRequiredCells.includes("data"));
    assert.ok(row.emptyRequiredCells.includes("sharing"));
    assert.equal(report.scan.submissionMaterials.sdkDisclosureTableIssues.length, 0);
    assert.equal(report.scan.submissionMaterials.sdkDisclosureTableCellIssues.length, 1);
    assert.ok(!report.findings.some((finding) => finding.ruleId === "submission.sdk_disclosure_table_incomplete"));
    assert.ok(!report.findings.some((finding) => finding.ruleId === "submission.sdk_disclosure_topic_incomplete"));

    const finding = report.findings.find((item) => item.ruleId === "submission.sdk_disclosure_table_cell_incomplete");
    assert.equal(finding.properties.check, "sdk_disclosure_table_cells");
    assert.ok(finding.sourceRefs.includes("internal.sdk_risk_matrix"));
    assert.ok(finding.evidence.some((item) => item.kind === "submission.sdk_disclosure_table_cell_empty" && item.details.emptyColumns.includes("data")));
    assert.ok(finding.evidence.some((item) => item.kind === "submission.sdk_disclosure_table_cell_empty" && item.details.emptyRequiredCells.includes("sharing")));

    const materials = run(["materials", project, "--json"]);
    assert.equal(materials.status, 0, materials.stderr);
    const payload = JSON.parse(materials.stdout);
    assert.equal(payload.summary.sdkDisclosureTableRowCount, 1);
    assert.equal(payload.summary.sdkDisclosureTableIssueCount, 0);
    assert.equal(payload.summary.sdkDisclosureTableCellIssueCount, 1);
    assert.equal(payload.sdkDisclosureReview.tableIssues.length, 0);
    assert.equal(payload.sdkDisclosureReview.tableCellIssues.length, 1);
    assert.equal(payload.sdkDisclosureReview.tableCellIssues[0].sdkName, "Alipay SDK");
    assert.ok(payload.sdkDisclosureReview.tableCellIssues[0].emptyColumns.includes("data"));
    assert.ok(payload.sdkDisclosureReview.tableCellIssues[0].emptyColumns.includes("sharing"));
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("scan privacy material reports SDK disclosure table vague key cells", () => {
  const tempDir = makeTempDir();
  try {
    const project = path.join(tempDir, "harmonyos-entry");
    copyDirSync(path.join(ROOT, "examples", "harmonyos-entry"), project);
    fs.writeFileSync(
      path.join(project, "docs", "privacy-policy.md"),
      [
        "# Privacy Policy",
        "",
        "| SDK Name | Purpose | Data Type | Sharing |",
        "| --- | --- | --- | --- |",
        "| Alipay SDK | payment processing for checkout order and refund handling | necessary information | see privacy policy |",
        "",
        "The app explains location usage, media image selection, file upload, payment processing, and third-party SDK providers.",
        ""
      ].join("\n")
    );

    const result = run(["scan", project, "--json"]);
    assert.equal(result.status, 0, result.stderr);
    const report = JSON.parse(result.stdout);
    assert.equal(report.scan.submissionMaterials.sdkDisclosureTableIssues.length, 0);
    assert.equal(report.scan.submissionMaterials.sdkDisclosureTableCellIssues.length, 0);
    assert.equal(report.scan.submissionMaterials.sdkDisclosureTableVagueCellIssues.length, 1);
    const issue = report.scan.submissionMaterials.sdkDisclosureTableVagueCellIssues[0];
    assert.equal(issue.sdkName, "Alipay SDK");
    assert.ok(issue.vagueCells.some((cell) => cell.column === "data" && cell.value === "necessary information" && cell.reason === "generic_data_type"));
    assert.ok(issue.vagueCells.some((cell) => cell.column === "sharing" && cell.value === "see privacy policy" && cell.reason === "reference_only"));

    const finding = report.findings.find((item) => item.ruleId === "submission.sdk_disclosure_table_vague_cell");
    assert.equal(finding.properties.check, "sdk_disclosure_table_vague_cells");
    assert.ok(finding.sourceRefs.includes("internal.sdk_risk_matrix"));
    assert.ok(finding.evidence.some((item) => item.kind === "submission.sdk_disclosure_table_vague_cell" && item.details.vagueCells.some((cell) => cell.reason === "generic_data_type")));
    assert.ok(finding.evidence.some((item) => item.details.vagueCells.some((cell) => cell.reason === "reference_only")));

    const materials = run(["materials", project, "--json"]);
    assert.equal(materials.status, 0, materials.stderr);
    const payload = JSON.parse(materials.stdout);
    assert.equal(payload.summary.sdkDisclosureTableVagueCellIssueCount, 1);
    assert.equal(payload.sdkDisclosureReview.tableVagueCellIssues.length, 1);
    assert.equal(payload.sdkDisclosureReview.tableVagueCellIssues[0].sdkName, "Alipay SDK");
    assert.ok(payload.sdkDisclosureReview.tableVagueCellIssues[0].action.includes("具体可复核描述"));
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("scan privacy material reports copy-pasted SDK disclosure table rows", () => {
  const tempDir = makeTempDir();
  try {
    const project = path.join(tempDir, "harmonyos-entry");
    copyDirSync(path.join(ROOT, "examples", "harmonyos-entry"), project);
    const packageFile = path.join(project, "oh-package.json5");
    fs.writeFileSync(
      packageFile,
      fs.readFileSync(packageFile, "utf-8").replace(
        '"@cashier_alipay/cashiersdk": "15.8.32",',
        '"@cashier_alipay/cashiersdk": "15.8.32",\n    "jpush-harmony": "5.2.0",'
      )
    );
    fs.writeFileSync(
      path.join(project, "docs", "privacy-policy.md"),
      [
        "# Privacy Policy",
        "",
        "The app explains location usage, media image selection, file upload, payment processing, push notifications, and third-party SDK providers.",
        "",
        "| SDK Name | Purpose | Data Type | Sharing |",
        "| --- | --- | --- | --- |",
        "| Alipay SDK | payment checkout and push notification delivery | transaction identifier and push token | shared with payment and push service providers |",
        "| JPush SDK | payment checkout and push notification delivery | transaction identifier and push token | shared with payment and push service providers |",
        ""
      ].join("\n")
    );

    const result = run(["scan", project, "--json"]);
    assert.equal(result.status, 0, result.stderr);
    const report = JSON.parse(result.stdout);
    assert.equal(report.scan.submissionMaterials.sdkDisclosureTableIssues.length, 0);
    assert.equal(report.scan.submissionMaterials.sdkDisclosureTableCellIssues.length, 0);
    assert.equal(report.scan.submissionMaterials.sdkDisclosureTableVagueCellIssues.length, 0);
    assert.equal(report.scan.submissionMaterials.sdkDisclosureTableAmbiguityIssues.length, 0);
    assert.equal(report.scan.submissionMaterials.sdkDisclosureTableCopyPasteIssues.length, 1);
    const issue = report.scan.submissionMaterials.sdkDisclosureTableCopyPasteIssues[0];
    assert.equal(issue.type, "duplicate_disclosure_signature");
    assert.deepEqual(issue.repeatedColumns, ["purpose", "data", "sharing"]);
    assert.equal(issue.valuesByColumn.purpose, "payment checkout and push notification delivery");
    assert.equal(issue.rows.length, 2);
    assert.ok(issue.rows.some((row) => row.sdkName === "Alipay SDK" && row.matchedDependency.matrixId === "alipay-cashier"));
    assert.ok(issue.rows.some((row) => row.sdkName === "JPush SDK" && row.matchedDependency.matrixId === "jpush"));

    const finding = report.findings.find((item) => item.ruleId === "submission.sdk_disclosure_table_copy_paste");
    assert.equal(finding.properties.check, "sdk_disclosure_table_copy_paste");
    assert.ok(finding.sourceRefs.includes("internal.sdk_risk_matrix"));
    assert.ok(finding.evidence.some((item) => item.kind === "submission.sdk_disclosure_table_copy_paste" && item.details.repeatedColumns.includes("sharing")));
    assert.ok(finding.evidence.some((item) => item.details.matchedDependencies.some((dependency) => dependency.matrixId === "jpush")));

    const materials = run(["materials", project, "--json"]);
    assert.equal(materials.status, 0, materials.stderr);
    const payload = JSON.parse(materials.stdout);
    assert.equal(payload.summary.sdkDisclosureTableCopyPasteIssueCount, 1);
    assert.equal(payload.sdkDisclosureReview.tableCopyPasteIssues.length, 1);
    assert.ok(payload.sdkDisclosureReview.tableCopyPasteIssues[0].action.includes("逐行复核"));
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("scan privacy material reports SDK disclosure table vendor mismatches", () => {
  const tempDir = makeTempDir();
  try {
    const project = path.join(tempDir, "harmonyos-entry");
    copyDirSync(path.join(ROOT, "examples", "harmonyos-entry"), project);
    const packageFile = path.join(project, "oh-package.json5");
    fs.writeFileSync(
      packageFile,
      fs.readFileSync(packageFile, "utf-8").replace(
        '"@cashier_alipay/cashiersdk": "15.8.32",',
        '"@cashier_alipay/cashiersdk": "15.8.32",\n    "jpush-harmony": "5.2.0",'
      )
    );
    fs.writeFileSync(
      path.join(project, "docs", "privacy-policy.md"),
      [
        "# Privacy Policy",
        "",
        "The app explains location usage, media image selection, file upload, payment processing, push notifications, and third-party SDK providers.",
        "",
        "| SDK Name | Provider | Purpose | Data Type | Sharing |",
        "| --- | --- | --- | --- | --- |",
        "| Alipay SDK | Jiguang | payment checkout and refund handling | transaction identifier and order identifier | shared with payment provider |",
        "| JPush SDK | Jiguang | push notification delivery | push token and device identifier | shared with push provider |",
        ""
      ].join("\n")
    );

    const result = run(["scan", project, "--json"]);
    assert.equal(result.status, 0, result.stderr);
    const report = JSON.parse(result.stdout);
    assert.equal(report.scan.submissionMaterials.sdkDisclosureTableIssues.length, 0);
    assert.equal(report.scan.submissionMaterials.sdkDisclosureTableCellIssues.length, 0);
    assert.equal(report.scan.submissionMaterials.sdkDisclosureTableAmbiguityIssues.length, 0);
    assert.equal(report.scan.submissionMaterials.sdkDisclosureTableVendorMismatchIssues.length, 1);
    const issue = report.scan.submissionMaterials.sdkDisclosureTableVendorMismatchIssues[0];
    assert.equal(issue.type, "vendor_mismatch");
    assert.equal(issue.sdkName, "Alipay SDK");
    assert.equal(issue.vendorValue, "Jiguang");
    assert.ok(issue.expectedVendors.includes("Alipay"));
    assert.equal(issue.mismatchReason, "matches_other_dependency_vendor");
    assert.equal(issue.matchedDependency.matrixId, "alipay-cashier");
    assert.ok(issue.otherDependencyMatches.some((dependency) => dependency.matrixId === "jpush" && dependency.matchedName === "Jiguang"));

    const finding = report.findings.find((item) => item.ruleId === "submission.sdk_disclosure_table_vendor_mismatch");
    assert.equal(finding.properties.check, "sdk_disclosure_table_vendor_alignment");
    assert.ok(finding.sourceRefs.includes("internal.sdk_risk_matrix"));
    assert.ok(finding.evidence.some((item) => item.kind === "submission.sdk_disclosure_table_vendor_mismatch" && item.details.vendorValue === "Jiguang"));
    assert.ok(finding.evidence.some((item) => item.details.otherDependencyMatches.some((dependency) => dependency.matrixId === "jpush")));

    const materials = run(["materials", project, "--json"]);
    assert.equal(materials.status, 0, materials.stderr);
    const payload = JSON.parse(materials.stdout);
    assert.equal(payload.summary.sdkDisclosureTableVendorMismatchIssueCount, 1);
    assert.equal(payload.sdkDisclosureReview.tableVendorMismatchIssues.length, 1);
    assert.ok(payload.sdkDisclosureReview.tableVendorMismatchIssues[0].action.includes("供应商"));
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("scan privacy material reports duplicate SDK disclosure table rows", () => {
  const tempDir = makeTempDir();
  try {
    const project = path.join(tempDir, "harmonyos-entry");
    copyDirSync(path.join(ROOT, "examples", "harmonyos-entry"), project);
    const duplicateRows = [
      "| SDK Name | Purpose | Data Type | Sharing |",
      "| --- | --- | --- | --- |",
      "| Alipay SDK | payment processing for checkout order and refund handling | transaction and order identifiers | shared with payment provider |",
      ""
    ].join("\n");
    fs.writeFileSync(
      path.join(project, "docs", "privacy-policy.md"),
      [
        "# Privacy Policy",
        "",
        "The app explains location usage, media image selection, file upload, payment processing, refund handling, order data, and third-party SDK providers.",
        "",
        duplicateRows
      ].join("\n")
    );
    fs.writeFileSync(
      path.join(project, "docs", "privacy-sdk-list.md"),
      [
        "# SDK List",
        "",
        duplicateRows
      ].join("\n")
    );

    const result = run(["scan", project, "--json"]);
    assert.equal(result.status, 0, result.stderr);
    const report = JSON.parse(result.stdout);
    assert.equal(report.scan.submissionMaterials.sdkDisclosureRows.length, 2);
    assert.equal(report.scan.submissionMaterials.sdkDisclosureTableIssues.length, 0);
    assert.equal(report.scan.submissionMaterials.sdkDisclosureTableCellIssues.length, 0);
    assert.equal(report.scan.submissionMaterials.sdkDisclosureTableVagueCellIssues.length, 0);
    assert.equal(report.scan.submissionMaterials.sdkDisclosureTableAmbiguityIssues.length, 0);
    assert.equal(report.scan.submissionMaterials.sdkDisclosureTableConflictIssues.length, 0);
    assert.equal(report.scan.submissionMaterials.sdkDisclosureTableCopyPasteIssues.length, 0);
    assert.equal(report.scan.submissionMaterials.sdkDisclosureTableDuplicateRowIssues.length, 1);
    const issue = report.scan.submissionMaterials.sdkDisclosureTableDuplicateRowIssues[0];
    assert.equal(issue.type, "duplicate_sdk_row");
    assert.equal(issue.sdkName, "Alipay SDK");
    assert.equal(issue.rowCount, 2);
    assert.deepEqual(issue.repeatedColumns, ["purpose", "data", "sharing"]);
    assert.equal(issue.valuesByColumn.purpose, "payment processing for checkout order and refund handling");
    assert.equal(issue.matchedDependency.matrixId, "alipay-cashier");
    assert.ok(issue.rows.some((row) => row.row.file.endsWith("privacy-policy.md")));
    assert.ok(issue.rows.some((row) => row.row.file.endsWith("privacy-sdk-list.md")));

    const finding = report.findings.find((item) => item.ruleId === "submission.sdk_disclosure_table_duplicate_row");
    assert.equal(finding.properties.check, "sdk_disclosure_table_duplicate_rows");
    assert.equal(finding.severity, "medium");
    assert.ok(finding.sourceRefs.includes("internal.sdk_risk_matrix"));
    assert.ok(finding.evidence.some((item) => item.kind === "submission.sdk_disclosure_table_duplicate_row" && item.details.rowCount === 2));
    assert.ok(finding.evidence.some((item) => item.details.matchedDependency.matrixId === "alipay-cashier"));

    const materials = run(["materials", project, "--json"]);
    assert.equal(materials.status, 0, materials.stderr);
    const payload = JSON.parse(materials.stdout);
    assert.equal(payload.summary.sdkDisclosureTableDuplicateRowIssueCount, 1);
    assert.equal(payload.sdkDisclosureReview.tableDuplicateRowIssues.length, 1);
    assert.ok(payload.sdkDisclosureReview.tableDuplicateRowIssues[0].action.includes("重复披露行"));
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("scan privacy material reports conflicting SDK disclosure table rows", () => {
  const tempDir = makeTempDir();
  try {
    const project = path.join(tempDir, "harmonyos-entry");
    copyDirSync(path.join(ROOT, "examples", "harmonyos-entry"), project);
    fs.writeFileSync(
      path.join(project, "docs", "privacy-policy.md"),
      [
        "# Privacy Policy",
        "",
        "| SDK Name | Purpose | Data Type | Sharing |",
        "| --- | --- | --- | --- |",
        "| Alipay SDK | payment processing for checkout order and refund handling | transaction and order identifiers | shared with payment provider |",
        "",
        "The app explains location usage, media image selection, and file upload.",
        ""
      ].join("\n")
    );
    fs.writeFileSync(
      path.join(project, "docs", "privacy-sdk-list.md"),
      [
        "# SDK List",
        "",
        "| SDK Name | Purpose | Data Type | Sharing |",
        "| --- | --- | --- | --- |",
        "| Alipay SDK | payment processing for checkout order and refund handling | device identifier and user profile | shared with analytics partner |",
        ""
      ].join("\n")
    );

    const result = run(["scan", project, "--json"]);
    assert.equal(result.status, 0, result.stderr);
    const report = JSON.parse(result.stdout);
    assert.equal(report.scan.submissionMaterials.sdkDisclosureRows.length, 2);
    assert.equal(report.scan.submissionMaterials.sdkDisclosureTableIssues.length, 0);
    assert.equal(report.scan.submissionMaterials.sdkDisclosureTableCellIssues.length, 0);
    assert.equal(report.scan.submissionMaterials.sdkDisclosureTableConflictIssues.length, 1);
    const issue = report.scan.submissionMaterials.sdkDisclosureTableConflictIssues[0];
    assert.equal(issue.sdkName, "Alipay SDK");
    assert.equal(issue.rowCount, 2);
    assert.ok(issue.conflictingColumns.includes("data"));
    assert.ok(issue.conflictingColumns.includes("sharing"));
    assert.equal(issue.valuesByColumn.data.length, 2);
    assert.ok(issue.rows.some((row) => row.file.endsWith("privacy-policy.md")));
    assert.ok(issue.rows.some((row) => row.file.endsWith("privacy-sdk-list.md")));
    assert.ok(!report.findings.some((finding) => finding.ruleId === "submission.sdk_disclosure_table_incomplete"));
    assert.ok(!report.findings.some((finding) => finding.ruleId === "submission.sdk_disclosure_table_cell_incomplete"));
    assert.ok(!report.findings.some((finding) => finding.ruleId === "submission.sdk_disclosure_topic_incomplete"));

    const finding = report.findings.find((item) => item.ruleId === "submission.sdk_disclosure_table_conflict");
    assert.equal(finding.properties.check, "sdk_disclosure_table_conflicts");
    assert.ok(finding.evidence.some((item) => item.kind === "submission.sdk_disclosure_table_conflict" && item.details.conflictingColumns.includes("data")));
    assert.ok(finding.evidence.some((item) => item.details.valuesByColumn.sharing.length === 2));

    const materials = run(["materials", project, "--json"]);
    assert.equal(materials.status, 0, materials.stderr);
    const payload = JSON.parse(materials.stdout);
    assert.equal(payload.summary.sdkDisclosureTableRowCount, 2);
    assert.equal(payload.summary.sdkDisclosureTableIssueCount, 0);
    assert.equal(payload.summary.sdkDisclosureTableCellIssueCount, 0);
    assert.equal(payload.summary.sdkDisclosureTableConflictIssueCount, 1);
    assert.equal(payload.sdkDisclosureReview.tableConflictIssues.length, 1);
    assert.ok(payload.sdkDisclosureReview.tableConflictIssues[0].conflictingColumns.includes("sharing"));
    assert.equal(payload.sdkDisclosureReview.tableConflictIssues[0].rows.length, 2);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("scan privacy material cross-checks SDK disclosure tables against project dependencies", () => {
  const tempDir = makeTempDir();
  try {
    const project = path.join(tempDir, "harmonyos-entry");
    copyDirSync(path.join(ROOT, "examples", "harmonyos-entry"), project);
    fs.writeFileSync(
      path.join(project, "docs", "privacy-policy.md"),
      [
        "# Privacy Policy",
        "",
        "The app uses Alipay SDK for payment processing, order and refund handling.",
        "The app explains location usage, media image selection, file upload, and third-party SDK providers.",
        "",
        "| SDK Name | Purpose | Data Type | Sharing |",
        "| --- | --- | --- | --- |",
        "| Legacy Ads SDK | ad attribution | advertising identifier | shared with ads provider |",
        ""
      ].join("\n")
    );

    const result = run(["scan", project, "--json"]);
    assert.equal(result.status, 0, result.stderr);
    const report = JSON.parse(result.stdout);
    assert.equal(report.scan.submissionMaterials.sdkDisclosureRows.length, 1);
    assert.equal(report.scan.submissionMaterials.sdkDisclosureTableIssues.length, 0);
    assert.equal(report.scan.submissionMaterials.sdkDisclosureTableCellIssues.length, 0);
    assert.equal(report.scan.submissionMaterials.sdkDisclosureTableConflictIssues.length, 0);
    assert.equal(report.scan.submissionMaterials.sdkDisclosureTableDependencyIssues.length, 2);
    assert.ok(report.scan.submissionMaterials.sdkDisclosureTableDependencyIssues.some((issue) => issue.type === "missing_table_row" && issue.dependency === "@cashier_alipay/cashiersdk"));
    assert.ok(report.scan.submissionMaterials.sdkDisclosureTableDependencyIssues.some((issue) => issue.type === "unmatched_table_row" && issue.sdkName === "Legacy Ads SDK"));
    assert.ok(!report.findings.some((finding) => finding.ruleId === "submission.sdk_disclosure_incomplete"));
    assert.ok(!report.findings.some((finding) => finding.ruleId === "submission.sdk_disclosure_topic_incomplete"));

    const finding = report.findings.find((item) => item.ruleId === "submission.sdk_disclosure_table_dependency_mismatch");
    assert.equal(finding.properties.check, "sdk_disclosure_table_dependency_alignment");
    assert.ok(finding.evidence.some((item) => item.details.type === "missing_table_row" && item.details.expectedNames.includes("Alipay")));
    assert.ok(finding.evidence.some((item) => item.details.type === "unmatched_table_row" && item.details.sdkName === "Legacy Ads SDK"));
    assert.ok(finding.evidence.some((item) => item.details.knownDependencies.some((dependency) => dependency.dependency === "@cashier_alipay/cashiersdk")));

    const materials = run(["materials", project, "--json"]);
    assert.equal(materials.status, 0, materials.stderr);
    const payload = JSON.parse(materials.stdout);
    assert.equal(payload.summary.sdkDisclosureTableRowCount, 1);
    assert.equal(payload.summary.sdkDisclosureTableDependencyIssueCount, 2);
    assert.equal(payload.sdkDisclosureReview.tableDependencyIssues.length, 2);
    assert.ok(payload.sdkDisclosureReview.tableDependencyIssues.some((issue) => issue.type === "missing_table_row" && issue.expectedNames.includes("Alipay")));
    assert.ok(payload.sdkDisclosureReview.tableDependencyIssues.some((issue) => issue.type === "unmatched_table_row" && issue.sdkName === "Legacy Ads SDK"));
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("scan privacy material cross-checks SDK disclosure table topics against engineering evidence", () => {
  const tempDir = makeTempDir();
  try {
    const project = path.join(tempDir, "harmonyos-entry");
    copyDirSync(path.join(ROOT, "examples", "harmonyos-entry"), project);
    fs.writeFileSync(
      path.join(project, "docs", "privacy-policy.md"),
      [
        "# Privacy Policy",
        "",
        "The app explains location usage, media image selection, file upload, and third-party SDK providers.",
        "",
        "| SDK Name | Purpose | Data Type | Sharing |",
        "| --- | --- | --- | --- |",
        "| Alipay SDK | user profile sync | biometric credential | shared with external provider |",
        ""
      ].join("\n")
    );

    const result = run(["scan", project, "--json"]);
    assert.equal(result.status, 0, result.stderr);
    const report = JSON.parse(result.stdout);
    const issues = report.scan.submissionMaterials.sdkDisclosureTableTopicIssues;
    assert.ok(Array.isArray(issues));
    assert.ok(issues.length >= 2);
    const unbacked = issues.find((issue) => issue.type === "unbacked_table_topic");
    const missing = issues.find((issue) => issue.type === "missing_dependency_topic");
    assert.equal(unbacked.dependency, "@cashier_alipay/cashiersdk");
    assert.ok(unbacked.rowTopics.includes("biometric"));
    assert.ok(unbacked.unbackedTopics.includes("biometric"));
    assert.ok(!unbacked.projectTopics.includes("biometric"));
    assert.equal(missing.dependency, "@cashier_alipay/cashiersdk");
    assert.ok(missing.requiredTopics.includes("payment"));
    assert.ok(missing.missingTopics.includes("payment"));
    assert.ok(!missing.rowTopics.includes("payment"));

    const finding = report.findings.find((item) => item.ruleId === "submission.sdk_disclosure_table_topic_mismatch");
    assert.equal(finding.properties.check, "sdk_disclosure_table_topics");
    assert.ok(finding.sourceRefs.includes("internal.sdk_risk_matrix"));
    assert.ok(finding.evidence.some((item) => item.details.type === "unbacked_table_topic" && item.details.unbackedTopics.includes("biometric")));
    assert.ok(finding.evidence.some((item) => item.details.type === "missing_dependency_topic" && item.details.missingTopics.includes("payment")));

    const materials = run(["materials", project, "--json"]);
    assert.equal(materials.status, 0, materials.stderr);
    const payload = JSON.parse(materials.stdout);
    assert.equal(payload.summary.sdkDisclosureTableTopicIssueCount, issues.length);
    assert.equal(payload.sdkDisclosureReview.tableTopicIssues.length, issues.length);
    assert.ok(payload.sdkDisclosureReview.tableTopicIssues.some((issue) => issue.type === "unbacked_table_topic" && issue.unbackedTopics.includes("biometric")));
    assert.ok(payload.sdkDisclosureReview.tableTopicIssues.some((issue) => issue.type === "missing_dependency_topic" && issue.missingTopics.includes("payment")));
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("scan privacy material flags SDK disclosure table rows bound to multiple dependencies", () => {
  const tempDir = makeTempDir();
  try {
    const project = path.join(tempDir, "harmonyos-entry");
    copyDirSync(path.join(ROOT, "examples", "harmonyos-entry"), project);
    const packageFile = path.join(project, "oh-package.json5");
    fs.writeFileSync(
      packageFile,
      fs.readFileSync(packageFile, "utf-8").replace(
        '"@cashier_alipay/cashiersdk": "15.8.32",',
        '"@cashier_alipay/cashiersdk": "15.8.32",\n    "jpush-harmony": "5.2.0",'
      )
    );
    fs.writeFileSync(
      path.join(project, "docs", "privacy-policy.md"),
      [
        "# Privacy Policy",
        "",
        "The app explains location usage, media image selection, file upload, payment processing, push notifications, and third-party SDK providers.",
        "",
        "| SDK Name | Purpose | Data Type | Sharing |",
        "| --- | --- | --- | --- |",
        "| Alipay SDK / JPush SDK | payment checkout and push notification delivery | transaction identifier and push token | shared with payment and push service providers |",
        ""
      ].join("\n")
    );

    const result = run(["scan", project, "--json"]);
    assert.equal(result.status, 0, result.stderr);
    const report = JSON.parse(result.stdout);
    const issues = report.scan.submissionMaterials.sdkDisclosureTableAmbiguityIssues;
    assert.equal(issues.length, 1);
    const issue = issues[0];
    assert.equal(issue.type, "multi_dependency_row");
    assert.equal(issue.sdkName, "Alipay SDK / JPush SDK");
    assert.ok(issue.matchedNames.some((name) => name.toLowerCase() === "alipay"));
    assert.ok(issue.matchedNames.includes("JPush SDK"));
    assert.ok(issue.matchedDependencies.some((item) => item.dependency === "@cashier_alipay/cashiersdk" && item.matrixId === "alipay-cashier"));
    assert.ok(issue.matchedDependencies.some((item) => item.dependency === "jpush-harmony" && item.matrixId === "jpush"));

    const finding = report.findings.find((item) => item.ruleId === "submission.sdk_disclosure_table_ambiguous");
    assert.equal(finding.properties.check, "sdk_disclosure_table_ambiguity");
    assert.ok(finding.sourceRefs.includes("internal.sdk_risk_matrix"));
    assert.ok(finding.evidence.some((item) => {
      return item.details.type === "multi_dependency_row" &&
        item.details.matchedNames.some((name) => name.toLowerCase() === "alipay");
    }));
    assert.ok(finding.evidence.some((item) => item.details.matchedDependencies.some((dependency) => dependency.matrixId === "jpush")));

    const materials = run(["materials", project, "--json"]);
    assert.equal(materials.status, 0, materials.stderr);
    const payload = JSON.parse(materials.stdout);
    assert.equal(payload.summary.sdkDisclosureTableAmbiguityIssueCount, 1);
    assert.equal(payload.sdkDisclosureReview.tableAmbiguityIssues.length, 1);
    assert.ok(payload.sdkDisclosureReview.tableAmbiguityIssues[0].action.includes("拆成独立表格行"));
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("scan Flutter project detects plugins, platform channels and OHOS migration tasks", () => {
  const result = run(["scan", "examples/flutter-hybrid", "--json"]);
  assert.equal(result.status, 0, result.stderr);
  const report = JSON.parse(result.stdout);
  assert.ok(report.scan.stacks.includes("Flutter"));
  assert.ok(report.scan.capabilities.includes("WebView"));
  assert.ok(report.scan.capabilities.includes("IAP/订阅"));
  assert.ok(report.scan.capabilities.includes("推送"));
  assert.equal(report.scan.flutter.dependencies.length, 5);
  assert.ok(!report.scan.flutter.dependencies.some((item) => item.name === "flutter" || item.name === "sdk"));
  assert.ok(report.scan.flutter.channelUsages.some((item) => item.type === "method_channel" && item.channelName === "samples.payment/channel"));
  assert.ok(report.scan.flutter.channelUsages.some((item) => item.type === "event_channel" && item.channelName === "samples.push/events"));
  assert.ok(report.scan.flutter.channelUsages.some((item) => item.type === "basic_message_channel" && item.channelName === "samples.diagnostics/basic"));
  assert.ok(report.scan.flutter.channelUsages.some((item) => item.type === "platform_view" && item.viewType === "samples/native/webview"));
  assert.equal(report.scan.flutter.channelApiUsages.length, 3);
  assert.ok(report.scan.flutter.channelApiUsages.some((item) => item.channelType === "method_channel" && item.channelName === "samples.payment/channel" && item.apiKind === "method_invocation" && item.methodName === "startPayment" && item.dartIdentifier === "paymentChannel"));
  assert.ok(report.scan.flutter.channelApiUsages.some((item) => item.channelType === "event_channel" && item.channelName === "samples.push/events" && item.apiKind === "event_subscription" && item.dartIdentifier === "pushEvents"));
  assert.ok(report.scan.flutter.channelApiUsages.some((item) => item.channelType === "basic_message_channel" && item.channelName === "samples.diagnostics/basic" && item.apiKind === "basic_message_send" && item.messageName === "cold_start"));
  assert.ok(report.scan.flutter.ohosImplementations.some((item) => item.kind === "flutter_ohos_dependency" && item.file.endsWith("PaymentPlugin.ets")));
  assert.ok(report.scan.flutter.ohosImplementations.some((item) => item.kind === "method_channel_implementation" && item.channelName === "samples.payment/channel" && item.file.endsWith("PaymentPlugin.ets")));
  assert.ok(report.scan.flutter.ohosImplementations.some((item) => item.kind === "ohos_plugin_bridge" && item.file.endsWith("PaymentPlugin.ets")));
  assert.equal(report.scan.flutter.ohosApiHandlers.length, 3);
  assert.ok(report.scan.flutter.ohosApiHandlers.some((item) => item.channelType === "method_channel" && item.channelName === "samples.payment/channel" && item.apiKind === "method_handler" && item.methodName === "startPayment" && item.handlerSignal === "method_guard"));
  assert.ok(report.scan.flutter.ohosApiHandlers.some((item) => item.handlerSignal === "result_success" && item.methodName === "startPayment"));
  assert.ok(report.scan.flutter.ohosApiHandlers.some((item) => item.handlerSignal === "result_not_implemented"));
  assert.ok(report.scan.flutter.pluginRegistrationSignals.some((item) => item.signal === "register_with_entrypoint" && item.file.endsWith("PaymentPlugin.ets")));
  assert.ok(report.scan.flutter.pluginRegistrationSignals.some((item) => item.signal === "registrar_messenger_binding" && item.file.endsWith("PaymentPlugin.ets")));
  assert.ok(report.scan.flutter.pluginRegistrationSignals.some((item) => item.signal === "method_call_handler" && item.file.endsWith("PaymentPlugin.ets")));
  assert.deepEqual(report.scan.flutter.targetDeviceEvidence, []);
  assert.ok(report.scan.dependencyDetails.some((item) => item.name === "webview_flutter" && item.source === "matrix"));
  assert.ok(report.scan.dependencyDetails.some((item) => item.name === "image_picker" && item.source === "matrix"));
  assert.ok(report.scan.dependencyDetails.some((item) => item.name === "in_app_purchase" && item.source === "heuristic"));
  assert.ok(report.findings.some((finding) => finding.ruleId === "webview.detected"));
  assert.ok(report.findings.some((finding) => finding.ruleId === "commercial.iap"));
  assert.ok(report.findings.some((finding) => finding.ruleId === "dependency.sdk_matrix_risk"));
  const finding = report.findings.find((item) => item.ruleId === "flutter.platform_channel_inventory");
  assert.ok(finding);
  assert.ok(finding.sourceRefs.includes("repository.flutter_packages"));
  assert.ok(finding.evidence.some((item) => item.kind === "flutter.channel_usage" && item.details.type === "method_channel" && item.details.channelName === "samples.payment/channel"));
  assert.ok(finding.evidence.some((item) => item.kind === "flutter.ohos_implementation" && item.details.kind === "flutter_ohos_dependency"));

  const materials = run(["materials", "examples/flutter-hybrid", "--json"]);
  assert.equal(materials.status, 0, materials.stderr);
  const payload = JSON.parse(materials.stdout);
  assert.equal(payload.summary.flutterDependencyCount, 5);
  assert.equal(payload.summary.flutterChannelUsageCount, 4);
  assert.equal(payload.summary.flutterChannelApiUsageCount, 3);
  assert.equal(payload.summary.flutterPlatformViewCount, 1);
  assert.ok(payload.summary.flutterOhosImplementationCount >= 3);
  assert.equal(payload.summary.flutterOhosApiHandlerCount, 3);
  assert.equal(payload.summary.flutterPluginRegistrationSignalCount, 3);
  assert.equal(payload.summary.flutterTargetDeviceEvidenceCount, 0);
  assert.equal(payload.summary.flutterChannelContractCount, 4);
  assert.equal(payload.summary.flutterChannelContractReadyCount, 1);
  assert.equal(payload.summary.flutterChannelContractGapCount, 3);
  assert.equal(payload.summary.flutterChannelRegistrationReadyCount, 1);
  assert.equal(payload.summary.flutterChannelRegistrationGapCount, 3);
  assert.equal(payload.summary.flutterTargetDeviceEvidenceReadyCount, 0);
  assert.equal(payload.summary.flutterTargetDeviceEvidenceGapCount, 4);
  assert.equal(payload.summary.flutterApiSurfaceReadyCount, 1);
  assert.equal(payload.summary.flutterApiSurfaceGapCount, 2);
  assert.equal(payload.summary.flutterApiSurfaceReviewHintCount, 4);
  assert.equal(payload.summary.flutterApiSurfaceCapabilityHintCount, 5);
  assert.equal(payload.summary.flutterApiSurfacePrivacyTopicHintCount, 6);
  assert.equal(payload.summary.flutterApiSurfaceReviewRequiredCount, FLUTTER_API_SURFACE_REVIEW_REQUIRED_COUNT);
  assert.equal(payload.summary.flutterApiSurfaceReviewClosedCount, 0);
  assert.equal(payload.summary.flutterApiSurfaceReviewOpenCount, 0);
  assert.equal(payload.summary.flutterApiSurfaceReviewMissingCount, 0);
  assert.equal(payload.summary.flutterApiSurfaceReviewReadinessItemCount, 0);
  assert.equal(payload.summary.flutterApiSurfaceReviewGateOk, true);
  assert.equal(payload.summary.flutterMigrationTaskCount, FLUTTER_MIGRATION_TASK_COUNT);
  assert.equal(payload.summary.flutterMigrationGapTaskCount, FLUTTER_MIGRATION_GAP_TASK_COUNT);
  assert.equal(payload.summary.flutterMigrationReadyTaskCount, FLUTTER_MIGRATION_READY_TASK_COUNT);
  assert.equal(payload.flutterMigration.channelContracts.length, 4);
  assert.ok(payload.flutterMigration.channelContracts.some((item) => item.contractId === "flutter-channel-contract:method_channel:samples-payment-channel" && item.implementationReady === true && item.ohosImplementationCount === 1 && item.contractState === "implementation_evidence_found" && item.registrationReady === true && item.registrationSignals.includes("method_call_handler") && item.targetDeviceEvidenceReady === false && item.targetDeviceReviewState === "missing_target_device_evidence" && item.apiSurfaceReady === true && item.apiSurfaceState === "api_surface_matched" && item.apiSurfaceReviewState === "review_hints_found" && item.apiSurfaceCapabilityHints.includes("支付") && item.apiSurfaceCapabilityHints.includes("IAP/订阅") && item.apiSurfacePrivacyTopicHints.includes("payment") && item.apiSurfacePrivacyTopicHints.includes("iap") && item.reviewChecklist.some((entry) => entry.includes("payment")) && item.dartApiSurfaceCount === 1 && item.ohosApiSurfaceCount === 3 && item.dartApiSurface.some((api) => api.methodName === "startPayment") && item.ohosApiSurface.some((api) => api.handlerSignal === "result_success")));
  assert.ok(payload.flutterMigration.channelContracts.some((item) => item.channelType === "event_channel" && item.channelName === "samples.push/events" && item.implementationReady === false && item.contractState === "missing_ohos_implementation" && item.registrationReady === false && item.registrationState === "missing_ohos_implementation" && item.apiSurfaceReady === false && item.apiSurfaceState === "missing_ohos_api_surface" && item.apiSurfaceCapabilityHints.includes("推送") && item.apiSurfacePrivacyTopicHints.includes("push")));
  assert.ok(payload.flutterMigration.channelContracts.some((item) => item.channelType === "basic_message_channel" && item.channelName === "samples.diagnostics/basic" && item.apiSurfaceCapabilityHints.includes("统计/埋点") && item.apiSurfacePrivacyTopicHints.includes("analytics") && item.apiSurfacePrivacyTopicHints.includes("diagnostics")));
  assert.ok(payload.flutterMigration.channelContracts.some((item) => item.channelType === "platform_view" && item.viewType === "samples/native/webview" && item.apiSurfaceApplicable === false && item.apiSurfaceState === "not_applicable" && item.apiSurfaceCapabilityHints.includes("WebView") && item.apiSurfacePrivacyTopicHints.includes("webview") && item.reviewChecklist.some((entry) => entry.includes("原生视图"))));
  assert.ok(payload.flutterMigration.migrationTasks.some((item) => item.taskId === "flutter-channel:method_channel:samples-payment-channel" && item.status === "ready_for_validation" && item.ohosEvidence.length === 1 && item.channelContractId === "flutter-channel-contract:method_channel:samples-payment-channel" && item.channelImplementationReady === true && item.channelRegistrationReady === true && item.targetDeviceEvidenceReady === false && item.apiSurfaceReady === true && item.apiSurfaceState === "api_surface_matched" && item.apiSurfaceReviewState === "review_hints_found" && item.apiSurfacePrivacyTopicHints.includes("payment") && item.dartApiSurfaceRefs[0].includes("main.dart:24")));
  assert.ok(payload.flutterMigration.migrationTasks.some((item) => item.taskType === "event_channel" && item.status === "needs_ohos_mapping" && item.priority === "P0"));
  assert.ok(payload.flutterMigration.migrationTasks.some((item) => item.taskType === "platform_view" && item.sourceKey === "samples/native/webview" && item.status === "needs_ohos_mapping"));

  const tempDir = makeTempDir();
  try {
    const jsonlOut = path.join(tempDir, "flutter-migration-tasks.jsonl");
    const jsonl = run(["materials", "examples/flutter-hybrid", "--format", "flutter-migration-tasks-jsonl", "--out", jsonlOut]);
    assert.equal(jsonl.status, 0, jsonl.stderr);
    assert.equal(jsonl.stdout, "");
    const jsonlRows = fs.readFileSync(jsonlOut, "utf-8").trim().split(/\r?\n/).map((line) => JSON.parse(line));
    assert.equal(jsonlRows.length, FLUTTER_MIGRATION_TASK_COUNT);
    assert.ok(jsonlRows.every((row) => row.recordType === "flutter_migration_task" && row.schemaVersion === "flutter-migration-task.v1"));
    assert.ok(jsonlRows.every((row) => row.offline === true && row.authRequired === false && row.writeback === false));
    assert.ok(jsonlRows.some((row) => row.taskId === "flutter-channel:method_channel:samples-payment-channel" && row.status === "ready_for_validation" && row.ohosEvidenceCount === 1 && row.ohosEvidenceRefs[0].includes("PaymentPlugin.ets:5") && row.channelContractState === "implementation_evidence_found" && row.channelImplementationReady === true && row.channelRegistrationReady === true && row.channelRegistrationSignals.includes("method_call_handler") && row.targetDeviceEvidenceReady === false && row.apiSurfaceReady === true && row.apiSurfaceState === "api_surface_matched" && row.apiSurfaceReviewState === "review_hints_found" && row.apiSurfaceCapabilityHints.includes("支付") && row.apiSurfacePrivacyTopicHints.includes("payment") && row.dartApiSurfaceRefs[0].includes("main.dart:24") && row.ohosApiSurfaceRefs.some((ref) => ref.includes("PaymentPlugin.ets:7"))));
    assert.ok(jsonlRows.some((row) => row.taskType === "platform_view" && row.status === "needs_ohos_mapping" && row.viewType === "samples/native/webview"));

    const csvOut = path.join(tempDir, "flutter-migration-tasks.csv");
    const csv = run(["materials", "examples/flutter-hybrid", "--format", "flutter-migration-tasks-csv", "--out", csvOut]);
    assert.equal(csv.status, 0, csv.stderr);
    assert.equal(csv.stdout, "");
    const csvContent = fs.readFileSync(csvOut, "utf-8");
    assert.ok(csvContent.startsWith("recordType,schemaVersion,generatedAt,tool,version,projectPath,offline,authRequired,writeback,rank,taskId,"));
    assert.match(csvContent, /flutter_migration_task/);
    assert.match(csvContent, /flutter-channel:method_channel:samples-payment-channel/);
    assert.match(csvContent, /ready_for_validation/);
    assert.match(csvContent, /needs_ohos_mapping/);
    assert.match(csvContent, /review_hints_found/);
    assert.match(csvContent, /payment/);

    const channelContractsJsonlOut = path.join(tempDir, "flutter-channel-contracts.jsonl");
    const channelContractsJsonl = run(["materials", "examples/flutter-hybrid", "--format", "flutter-channel-contracts-jsonl", "--out", channelContractsJsonlOut]);
    assert.equal(channelContractsJsonl.status, 0, channelContractsJsonl.stderr);
    assert.equal(channelContractsJsonl.stdout, "");
    const channelContractRows = fs.readFileSync(channelContractsJsonlOut, "utf-8").trim().split(/\r?\n/).map((line) => JSON.parse(line));
    assert.equal(channelContractRows.length, 4);
    assert.ok(channelContractRows.every((row) => row.recordType === "flutter_channel_contract" && row.schemaVersion === "flutter-channel-contract.v1"));
    assert.ok(channelContractRows.every((row) => row.offline === true && row.authRequired === false && row.writeback === false));
    assert.ok(channelContractRows.some((row) => row.contractId === "flutter-channel-contract:method_channel:samples-payment-channel" && row.implementationReady === true && row.ohosImplementationCount === 1 && row.ohosEvidenceRefs[0].includes("PaymentPlugin.ets:5") && row.registrationReady === true && row.registrationSignals.includes("register_with_entrypoint") && row.registrationSignals.includes("method_call_handler") && row.targetDeviceEvidenceReady === false && row.apiSurfaceReady === true && row.apiSurfaceState === "api_surface_matched" && row.apiSurfaceReviewState === "review_hints_found" && row.apiSurfaceCapabilityHints.includes("支付") && row.apiSurfacePrivacyTopicHints.includes("iap") && row.dartApiSurfaceCount === 1 && row.ohosApiSurfaceCount === 3));
    assert.ok(channelContractRows.some((row) => row.channelType === "event_channel" && row.contractState === "missing_ohos_implementation" && row.contractAction.includes("flutter-channel-contracts-jsonl") && row.apiSurfaceCapabilityHints.includes("推送") && row.apiSurfacePrivacyTopicHints.includes("push")));
    assert.ok(channelContractRows.some((row) => row.channelType === "platform_view" && row.apiSurfaceCapabilityHints.includes("WebView") && row.apiSurfacePrivacyTopicHints.includes("webview") && row.reviewChecklist.some((entry) => entry.includes("原生视图"))));

    const channelContractsCsvOut = path.join(tempDir, "flutter-channel-contracts.csv");
    const channelContractsCsv = run(["materials", "examples/flutter-hybrid", "--format", "flutter-channel-contracts-csv", "--out", channelContractsCsvOut]);
    assert.equal(channelContractsCsv.status, 0, channelContractsCsv.stderr);
    assert.equal(channelContractsCsv.stdout, "");
    const channelContractsCsvContent = fs.readFileSync(channelContractsCsvOut, "utf-8");
    assert.ok(channelContractsCsvContent.startsWith("recordType,schemaVersion,generatedAt,tool,version,projectPath,offline,authRequired,writeback,rank,contractId,"));
    assert.match(channelContractsCsvContent, /flutter_channel_contract/);
    assert.match(channelContractsCsvContent, /implementation_evidence_found/);
    assert.match(channelContractsCsvContent, /missing_ohos_implementation/);
    assert.match(channelContractsCsvContent, /registration_signals_found/);
    assert.match(channelContractsCsvContent, /missing_target_device_evidence/);
    assert.match(channelContractsCsvContent, /api_surface_matched/);
    assert.match(channelContractsCsvContent, /missing_ohos_api_surface/);
    assert.match(channelContractsCsvContent, /review_hints_found/);
    assert.match(channelContractsCsvContent, /analytics/);

    const apiSurfaceReviewTemplateOut = path.join(tempDir, "flutter-api-surface-review-template.json");
    const apiSurfaceReviewTemplateResult = run(["materials", "examples/flutter-hybrid", "--flutter-api-surface-review-template", "--out", apiSurfaceReviewTemplateOut]);
    assert.equal(apiSurfaceReviewTemplateResult.status, 0, apiSurfaceReviewTemplateResult.stderr);
    assert.equal(apiSurfaceReviewTemplateResult.stdout, "");
    const apiSurfaceReviewTemplate = JSON.parse(fs.readFileSync(apiSurfaceReviewTemplateOut, "utf-8"));
    assert.equal(apiSurfaceReviewTemplate.schemaVersion, "flutter-api-surface-review.v1");
    assert.equal(apiSurfaceReviewTemplate.projectPath, path.join(ROOT, "examples", "flutter-hybrid"));
    assert.equal(apiSurfaceReviewTemplate.reviewCount, FLUTTER_API_SURFACE_REVIEW_REQUIRED_COUNT);
    assert.equal(Object.keys(apiSurfaceReviewTemplate.reviews).length, FLUTTER_API_SURFACE_REVIEW_REQUIRED_COUNT);
    assert.ok(Object.values(apiSurfaceReviewTemplate.reviews).every((item) => item.reviewer === "TODO_REVIEWER" && item.permissionConclusion === "TODO_PERMISSION_CONCLUSION" && item.privacyConclusion === "TODO_PRIVACY_CONCLUSION"));
    assert.ok(apiSurfaceReviewTemplate.limits.some((item) => item.includes("does not prove permission declaration")));

    const missingApiSurfaceReviewGate = run(["materials", "examples/flutter-hybrid", "--json", "--fail-on-flutter-api-surface-review-gaps"]);
    assert.equal(missingApiSurfaceReviewGate.status, 2);
    const missingApiSurfaceReviewGatePayload = JSON.parse(missingApiSurfaceReviewGate.stdout);
    assert.equal(missingApiSurfaceReviewGatePayload.flutterApiSurfaceReviewGate.ok, false);
    assert.equal(missingApiSurfaceReviewGatePayload.flutterApiSurfaceReviewGate.missingReviewPath, true);
    assert.equal(missingApiSurfaceReviewGatePayload.flutterApiSurfaceReviewGate.failedReviewCount, FLUTTER_API_SURFACE_REVIEW_REQUIRED_COUNT);
    assert.equal(missingApiSurfaceReviewGatePayload.flutterApiSurfaceReviewGate.openReviewIds.length, FLUTTER_API_SURFACE_REVIEW_REQUIRED_COUNT);

    const readyApiSurfaceReview = JSON.parse(JSON.stringify(apiSurfaceReviewTemplate));
    Object.entries(readyApiSurfaceReview.reviews).forEach(([contractId, metadata], index) => {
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
    const readyApiSurfaceReviewOut = path.join(tempDir, "flutter-api-surface-review.json");
    fs.writeFileSync(readyApiSurfaceReviewOut, JSON.stringify(readyApiSurfaceReview, null, 2), "utf-8");
    const readyApiSurfaceReviewJson = run(["materials", "examples/flutter-hybrid", "--json", "--flutter-api-surface-review", readyApiSurfaceReviewOut, "--fail-on-flutter-api-surface-review-gaps"]);
    assert.equal(readyApiSurfaceReviewJson.status, 0, readyApiSurfaceReviewJson.stderr);
    const readyApiSurfaceReviewPayload = JSON.parse(readyApiSurfaceReviewJson.stdout);
    assert.equal(readyApiSurfaceReviewPayload.summary.flutterApiSurfaceReviewClosedCount, FLUTTER_API_SURFACE_REVIEW_REQUIRED_COUNT);
    assert.equal(readyApiSurfaceReviewPayload.summary.flutterApiSurfaceReviewOpenCount, 0);
    assert.equal(readyApiSurfaceReviewPayload.summary.flutterApiSurfaceReviewPlaceholderCount, 0);
    assert.equal(readyApiSurfaceReviewPayload.flutterApiSurfaceReviewGate.ok, true);
    assert.deepEqual(readyApiSurfaceReviewPayload.flutterApiSurfaceReviewGate.failedReviewIds, []);
    assert.ok(readyApiSurfaceReviewPayload.flutterMigration.channelContracts.some((item) => item.contractId === "flutter-channel-contract:method_channel:samples-payment-channel" && item.apiSurfaceReviewClosure && item.apiSurfaceReviewClosure.closureReady === true && item.apiSurfaceReviewClosure.permissionConclusion.includes("permission conclusion")));
    assert.ok(readyApiSurfaceReviewPayload.flutterMigration.migrationTasks.some((item) => item.taskId === "flutter-channel:method_channel:samples-payment-channel" && item.apiSurfaceReviewRequired === true && item.apiSurfaceReviewClosure.closureReady === true));

    const wrongSchemaApiSurfaceReviewOut = path.join(tempDir, "wrong-schema-flutter-api-surface-review.json");
    const wrongSchemaApiSurfaceReview = JSON.parse(JSON.stringify(readyApiSurfaceReview));
    wrongSchemaApiSurfaceReview.schemaVersion = "flutter-task-evidence.v1";
    fs.writeFileSync(wrongSchemaApiSurfaceReviewOut, JSON.stringify(wrongSchemaApiSurfaceReview, null, 2), "utf-8");
    const wrongSchemaApiSurfaceReviewJson = run(["materials", "examples/flutter-hybrid", "--json", "--flutter-api-surface-review", wrongSchemaApiSurfaceReviewOut]);
    assert.equal(wrongSchemaApiSurfaceReviewJson.status, 1);
    expectJsonError(wrongSchemaApiSurfaceReviewJson, "invalid_config", /schemaVersion must be flutter-api-surface-review\.v1/);

    const wrongProjectPathApiSurfaceReviewOut = path.join(tempDir, "wrong-project-path-flutter-api-surface-review.json");
    const wrongProjectPathApiSurfaceReview = JSON.parse(JSON.stringify(readyApiSurfaceReview));
    wrongProjectPathApiSurfaceReview.projectPath = path.join(ROOT, "examples", "android-native");
    fs.writeFileSync(wrongProjectPathApiSurfaceReviewOut, JSON.stringify(wrongProjectPathApiSurfaceReview, null, 2), "utf-8");
    const wrongProjectPathApiSurfaceReviewJson = run(["materials", "examples/flutter-hybrid", "--json", "--flutter-api-surface-review", wrongProjectPathApiSurfaceReviewOut]);
    assert.equal(wrongProjectPathApiSurfaceReviewJson.status, 1);
    expectJsonError(wrongProjectPathApiSurfaceReviewJson, "invalid_config", /projectPath must match current project/);

    const apiSurfaceReviewIds = Object.keys(apiSurfaceReviewTemplate.reviews);
    const firstApiSurfaceReviewId = apiSurfaceReviewIds[0];
    const secondApiSurfaceReviewId = apiSurfaceReviewIds[1];
    const outsideApiSurfaceReviewRefOut = path.join(tempDir, "outside-ref-flutter-api-surface-review.json");
    const outsideApiSurfaceReviewRef = JSON.parse(JSON.stringify(readyApiSurfaceReview));
    outsideApiSurfaceReviewRef.reviews[firstApiSurfaceReviewId].evidenceRefs = ["../other-project/review.md"];
    fs.writeFileSync(outsideApiSurfaceReviewRefOut, JSON.stringify(outsideApiSurfaceReviewRef, null, 2), "utf-8");
    const outsideApiSurfaceReviewRefJson = run(["materials", "examples/flutter-hybrid", "--json", "--flutter-api-surface-review", outsideApiSurfaceReviewRefOut]);
    assert.equal(outsideApiSurfaceReviewRefJson.status, 1);
    expectJsonError(outsideApiSurfaceReviewRefJson, "invalid_config", /evidenceRefs\[0\] must stay within current project/);

    const blankConclusionApiSurfaceReviewOut = path.join(tempDir, "blank-conclusion-flutter-api-surface-review.json");
    const blankConclusionApiSurfaceReview = JSON.parse(JSON.stringify(readyApiSurfaceReview));
    blankConclusionApiSurfaceReview.reviews[firstApiSurfaceReviewId].privacyConclusion = " ";
    fs.writeFileSync(blankConclusionApiSurfaceReviewOut, JSON.stringify(blankConclusionApiSurfaceReview, null, 2), "utf-8");
    const blankConclusionApiSurfaceReviewJson = run(["materials", "examples/flutter-hybrid", "--json", "--flutter-api-surface-review", blankConclusionApiSurfaceReviewOut, "--fail-on-flutter-api-surface-review-gaps"]);
    assert.equal(blankConclusionApiSurfaceReviewJson.status, 2);
    const blankConclusionApiSurfaceReviewPayload = JSON.parse(blankConclusionApiSurfaceReviewJson.stdout);
    assert.equal(blankConclusionApiSurfaceReviewPayload.summary.flutterApiSurfaceReviewClosedCount, FLUTTER_API_SURFACE_REVIEW_REQUIRED_COUNT - 1);
    assert.equal(blankConclusionApiSurfaceReviewPayload.summary.flutterApiSurfaceReviewOpenCount, 1);
    assert.equal(blankConclusionApiSurfaceReviewPayload.flutterApiSurfaceReviewGate.failedReviewCount, 1);
    assert.deepEqual(blankConclusionApiSurfaceReviewPayload.flutterApiSurfaceReviewGate.openReviewIds, [firstApiSurfaceReviewId]);

    const partialApiSurfaceReview = {
      schemaVersion: "flutter-api-surface-review.v1",
      projectPath: apiSurfaceReviewTemplate.projectPath,
      reviews: {
        [firstApiSurfaceReviewId]: {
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
        [secondApiSurfaceReviewId]: {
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
    const partialApiSurfaceReviewOut = path.join(tempDir, "partial-flutter-api-surface-review.json");
    fs.writeFileSync(partialApiSurfaceReviewOut, JSON.stringify(partialApiSurfaceReview, null, 2), "utf-8");
    const partialApiSurfaceReviewJson = run(["materials", "examples/flutter-hybrid", "--json", "--flutter-api-surface-review", partialApiSurfaceReviewOut]);
    assert.equal(partialApiSurfaceReviewJson.status, 0, partialApiSurfaceReviewJson.stderr);
    const partialApiSurfaceReviewPayload = JSON.parse(partialApiSurfaceReviewJson.stdout);
    assert.equal(partialApiSurfaceReviewPayload.summary.flutterApiSurfaceReviewClosedCount, 1);
    assert.equal(partialApiSurfaceReviewPayload.summary.flutterApiSurfaceReviewOpenCount, FLUTTER_API_SURFACE_REVIEW_REQUIRED_COUNT - 1);
    assert.equal(partialApiSurfaceReviewPayload.summary.flutterApiSurfaceReviewMissingCount, FLUTTER_API_SURFACE_REVIEW_REQUIRED_COUNT - 2);
    assert.equal(partialApiSurfaceReviewPayload.summary.flutterApiSurfaceReviewBlockedCount, 1);
    assert.equal(partialApiSurfaceReviewPayload.summary.flutterApiSurfaceReviewStaleCount, 1);
    assert.ok(partialApiSurfaceReviewPayload.flutterApiSurfaceReviewReadinessItems.some((item) => item.type === "blocked_api_surface_review" && item.contractId === secondApiSurfaceReviewId));
    assert.ok(partialApiSurfaceReviewPayload.flutterApiSurfaceReviewReadinessItems.some((item) => item.type === "stale_api_surface_review_mapping" && item.contractId === "flutter-channel-contract:stale:review"));
    const partialApiSurfaceReviewGate = run(["materials", "examples/flutter-hybrid", "--json", "--flutter-api-surface-review", partialApiSurfaceReviewOut, "--fail-on-flutter-api-surface-review-gaps"]);
    assert.equal(partialApiSurfaceReviewGate.status, 2);
    const partialApiSurfaceReviewGatePayload = JSON.parse(partialApiSurfaceReviewGate.stdout);
    assert.equal(partialApiSurfaceReviewGatePayload.flutterApiSurfaceReviewGate.openReviewIds.length, FLUTTER_API_SURFACE_REVIEW_REQUIRED_COUNT - 1);
    assert.equal(partialApiSurfaceReviewGatePayload.flutterApiSurfaceReviewGate.missingReviewIds.length, FLUTTER_API_SURFACE_REVIEW_REQUIRED_COUNT - 2);
    assert.deepEqual(partialApiSurfaceReviewGatePayload.flutterApiSurfaceReviewGate.blockedReviewIds, [secondApiSurfaceReviewId]);
    assert.deepEqual(partialApiSurfaceReviewGatePayload.flutterApiSurfaceReviewGate.staleReviewIds, ["flutter-channel-contract:stale:review"]);

    const apiSurfaceReviewRowsOut = path.join(tempDir, "flutter-api-surface-review-readiness.jsonl");
    const apiSurfaceReviewRowsResult = run(["materials", "examples/flutter-hybrid", "--format", "flutter-api-surface-review-readiness-jsonl", "--flutter-api-surface-review", partialApiSurfaceReviewOut, "--out", apiSurfaceReviewRowsOut]);
    assert.equal(apiSurfaceReviewRowsResult.status, 0, apiSurfaceReviewRowsResult.stderr);
    const apiSurfaceReviewRows = fs.readFileSync(apiSurfaceReviewRowsOut, "utf-8").trim().split(/\r?\n/).map((line) => JSON.parse(line));
    assert.equal(apiSurfaceReviewRows.length, FLUTTER_API_SURFACE_REVIEW_REQUIRED_COUNT);
    assert.ok(apiSurfaceReviewRows.every((row) => row.recordType === "flutter_api_surface_review_readiness_item" && row.schemaVersion === "flutter-api-surface-review-readiness.v1" && row.offline === true && row.authRequired === false && row.writeback === false));
    assert.ok(apiSurfaceReviewRows.some((row) => row.type === "blocked_api_surface_review" && row.contractId === secondApiSurfaceReviewId && row.reviewBlocked === true));
    assert.ok(apiSurfaceReviewRows.some((row) => row.type === "stale_api_surface_review_mapping" && row.contractId === "flutter-channel-contract:stale:review" && row.reviewer === "old-flutter-privacy"));
    const apiSurfaceReviewCsvOut = path.join(tempDir, "flutter-api-surface-review-readiness.csv");
    const apiSurfaceReviewCsv = run(["materials", "examples/flutter-hybrid", "--format", "flutter-api-surface-review-readiness-csv", "--flutter-api-surface-review", partialApiSurfaceReviewOut, "--out", apiSurfaceReviewCsvOut]);
    assert.equal(apiSurfaceReviewCsv.status, 0, apiSurfaceReviewCsv.stderr);
    const apiSurfaceReviewCsvContent = fs.readFileSync(apiSurfaceReviewCsvOut, "utf-8");
    assert.ok(apiSurfaceReviewCsvContent.startsWith("recordType,schemaVersion,generatedAt,tool,version,projectPath,reviewPath,offline,authRequired,writeback,"));
    assert.match(apiSurfaceReviewCsvContent, /flutter_api_surface_review_readiness_item/);
    assert.match(apiSurfaceReviewCsvContent, /blocked_api_surface_review/);
    assert.match(apiSurfaceReviewCsvContent, /stale_api_surface_review_mapping/);

    const channelContractsWithReviewOut = path.join(tempDir, "flutter-channel-contracts-with-review.jsonl");
    const channelContractsWithReview = run(["materials", "examples/flutter-hybrid", "--format", "flutter-channel-contracts-jsonl", "--flutter-api-surface-review", partialApiSurfaceReviewOut, "--out", channelContractsWithReviewOut]);
    assert.equal(channelContractsWithReview.status, 0, channelContractsWithReview.stderr);
    const channelContractReviewRows = fs.readFileSync(channelContractsWithReviewOut, "utf-8").trim().split(/\r?\n/).map((line) => JSON.parse(line));
    assert.ok(channelContractReviewRows.some((row) => row.contractId === firstApiSurfaceReviewId && row.apiSurfaceReviewClosureReady === true && row.apiSurfaceReviewPermissionConclusion === "permission mapping accepted"));
    assert.ok(channelContractReviewRows.some((row) => row.contractId === secondApiSurfaceReviewId && row.apiSurfaceReviewBlocked === true && row.apiSurfaceReviewReadinessType === "blocked_api_surface_review"));

    const evidenceProject = path.join(tempDir, "flutter-target-evidence");
    copyDirSync(path.join(ROOT, "examples", "flutter-hybrid"), evidenceProject);
    const evidenceDocsDir = path.join(evidenceProject, "docs");
    fs.mkdirSync(evidenceDocsDir, { recursive: true });
    fs.writeFileSync(
      path.join(evidenceDocsDir, "flutter-channel-target-device-matrix.md"),
      [
        "# Flutter Channel Target Device Matrix",
        "",
        "- Flutter MethodChannel \"samples.payment/channel\" HarmonyOS target device Mate 60: success and failure/cancel paths recorded.",
        "- Flutter PlatformView viewType: \"samples/native/webview\" HarmonyOS 目标真机 lifecycle destroy path recorded."
      ].join("\n")
    );
    const evidenceScan = run(["scan", evidenceProject, "--json"]);
    assert.equal(evidenceScan.status, 0, evidenceScan.stderr);
    const evidenceScanPayload = JSON.parse(evidenceScan.stdout);
    assert.equal(evidenceScanPayload.scan.flutter.targetDeviceEvidence.length, 2);
    assert.ok(evidenceScanPayload.scan.flutter.targetDeviceEvidence.some((item) => item.channelName === "samples.payment/channel" && item.signal === "failure_path_device_evidence"));
    assert.ok(evidenceScanPayload.scan.flutter.targetDeviceEvidence.some((item) => item.viewType === "samples/native/webview" && item.signal === "lifecycle_device_evidence"));
    const evidenceMaterials = run(["materials", evidenceProject, "--json"]);
    assert.equal(evidenceMaterials.status, 0, evidenceMaterials.stderr);
    const evidencePayload = JSON.parse(evidenceMaterials.stdout);
    assert.equal(evidencePayload.summary.flutterTargetDeviceEvidenceCount, 2);
    assert.equal(evidencePayload.summary.flutterTargetDeviceEvidenceReadyCount, 2);
    assert.ok(evidencePayload.flutterMigration.channelContracts.some((row) => row.channelName === "samples.payment/channel" && row.targetDeviceEvidenceReady === true && row.targetDeviceEvidenceCount === 1));
    assert.ok(evidencePayload.flutterMigration.channelContracts.some((row) => row.viewType === "samples/native/webview" && row.targetDeviceEvidenceReady === true && row.targetDeviceEvidenceCount === 1));

    const taskOwnersTemplateOut = path.join(tempDir, "flutter-task-owners-template.json");
    const taskOwnersTemplateResult = run(["materials", "examples/flutter-hybrid", "--flutter-task-owners-template", "--out", taskOwnersTemplateOut]);
    assert.equal(taskOwnersTemplateResult.status, 0, taskOwnersTemplateResult.stderr);
    assert.equal(taskOwnersTemplateResult.stdout, "");
    const taskOwnersTemplate = JSON.parse(fs.readFileSync(taskOwnersTemplateOut, "utf-8"));
    assert.equal(taskOwnersTemplate.schemaVersion, "flutter-task-owners.v1");
    assert.equal(taskOwnersTemplate.projectPath, path.join(ROOT, "examples", "flutter-hybrid"));
    assert.equal(taskOwnersTemplate.taskCount, FLUTTER_MIGRATION_TASK_COUNT);
    assert.equal(Object.keys(taskOwnersTemplate.tasks).length, FLUTTER_MIGRATION_TASK_COUNT);
    assert.ok(Object.values(taskOwnersTemplate.tasks).every((item) => item.owner === "TODO_OWNER" && item.team === "TODO_TEAM"));
    assert.ok(taskOwnersTemplate.limits.some((item) => item.includes("does not create external tickets")));

    const templateOwnersJson = run(["materials", "examples/flutter-hybrid", "--json", "--flutter-task-owners", taskOwnersTemplateOut]);
    assert.equal(templateOwnersJson.status, 0, templateOwnersJson.stderr);
    const templateOwnersPayload = JSON.parse(templateOwnersJson.stdout);
    assert.equal(templateOwnersPayload.summary.flutterAssignedTaskCount, 0);
    assert.equal(templateOwnersPayload.summary.flutterUnassignedTaskCount, FLUTTER_MIGRATION_TASK_COUNT);
    assert.equal(templateOwnersPayload.summary.flutterPlaceholderTaskOwnerCount, FLUTTER_MIGRATION_TASK_COUNT);
    assert.equal(templateOwnersPayload.summary.flutterTaskOwnerReadinessItemCount, FLUTTER_MIGRATION_TASK_COUNT);
    assert.ok(templateOwnersPayload.flutterMigration.migrationTasks.every((item) => item.ownership && item.ownership.placeholder === true));
    assert.ok(templateOwnersPayload.flutterTaskOwnerReadinessItems.every((item) => item.handoffId.startsWith("flutter-owner-readiness:placeholder_owner:")));

    const templateOwnerGate = run(["materials", "examples/flutter-hybrid", "--json", "--flutter-task-owners", taskOwnersTemplateOut, "--fail-on-flutter-task-owner-gaps"]);
    assert.equal(templateOwnerGate.status, 2);
    const templateOwnerGatePayload = JSON.parse(templateOwnerGate.stdout);
    assert.equal(templateOwnerGatePayload.flutterTaskOwnerGate.ok, false);
    assert.equal(templateOwnerGatePayload.flutterTaskOwnerGate.failedTaskCount, FLUTTER_MIGRATION_TASK_COUNT);
    assert.equal(templateOwnerGatePayload.flutterTaskOwnerGate.unassignedTaskIds.length, FLUTTER_MIGRATION_TASK_COUNT);
    assert.equal(templateOwnerGatePayload.flutterTaskOwnerGate.placeholderTaskIds.length, FLUTTER_MIGRATION_TASK_COUNT);
    assert.deepEqual(templateOwnerGatePayload.flutterTaskOwnerGate.staleTaskIds, []);

    const readyOwners = JSON.parse(JSON.stringify(taskOwnersTemplate));
    Object.entries(readyOwners.tasks).forEach(([taskId, metadata], index) => {
      metadata.owner = `flutter-owner-${index + 1}`;
      metadata.team = "Flutter Migration";
      metadata.status = "active";
      metadata.priority = taskId.includes(":event_channel:") || taskId.includes(":platform_view:") ? "P0" : metadata.priority;
      metadata.notes = `ready Flutter owner for ${taskId}`;
    });
    const readyOwnersOut = path.join(tempDir, "flutter-task-owners.json");
    fs.writeFileSync(readyOwnersOut, JSON.stringify(readyOwners, null, 2), "utf-8");
    const readyOwnersJson = run(["materials", "examples/flutter-hybrid", "--json", "--flutter-task-owners", readyOwnersOut, "--fail-on-flutter-task-owner-gaps"]);
    assert.equal(readyOwnersJson.status, 0, readyOwnersJson.stderr);
    const readyOwnersPayload = JSON.parse(readyOwnersJson.stdout);
    assert.equal(readyOwnersPayload.summary.flutterAssignedTaskCount, FLUTTER_MIGRATION_TASK_COUNT);
    assert.equal(readyOwnersPayload.summary.flutterUnassignedTaskCount, 0);
    assert.equal(readyOwnersPayload.summary.flutterPlaceholderTaskOwnerCount, 0);
    assert.equal(readyOwnersPayload.flutterTaskOwnerGate.ok, true);
    assert.deepEqual(readyOwnersPayload.flutterTaskOwnerGate.unassignedTaskIds, []);
    assert.deepEqual(readyOwnersPayload.flutterTaskOwnerGate.placeholderTaskIds, []);
    assert.deepEqual(readyOwnersPayload.flutterTaskOwnerGate.staleTaskIds, []);
    assert.deepEqual(readyOwnersPayload.flutterTaskOwnerGate.failedTaskIds, []);
    assert.ok(readyOwnersPayload.flutterMigration.migrationTasks.some((item) => item.ownership && item.ownership.owner === "flutter-owner-1" && item.ownership.assignmentReady === true));

    const wrongSchemaOwnersOut = path.join(tempDir, "wrong-schema-flutter-task-owners.json");
    const wrongSchemaOwners = JSON.parse(JSON.stringify(readyOwners));
    wrongSchemaOwners.schemaVersion = "react-native-task-owners.v1";
    fs.writeFileSync(wrongSchemaOwnersOut, JSON.stringify(wrongSchemaOwners, null, 2), "utf-8");
    const wrongSchemaOwnersJson = run(["materials", "examples/flutter-hybrid", "--json", "--flutter-task-owners", wrongSchemaOwnersOut]);
    assert.equal(wrongSchemaOwnersJson.status, 1);
    expectJsonError(wrongSchemaOwnersJson, "invalid_config", /schemaVersion must be flutter-task-owners\.v1/);

    const wrongProjectPathOwnersOut = path.join(tempDir, "wrong-project-path-flutter-task-owners.json");
    const wrongProjectPathOwners = JSON.parse(JSON.stringify(readyOwners));
    wrongProjectPathOwners.projectPath = path.join(ROOT, "examples", "android-native");
    fs.writeFileSync(wrongProjectPathOwnersOut, JSON.stringify(wrongProjectPathOwners, null, 2), "utf-8");
    const wrongProjectPathOwnersJson = run(["materials", "examples/flutter-hybrid", "--json", "--flutter-task-owners", wrongProjectPathOwnersOut]);
    assert.equal(wrongProjectPathOwnersJson.status, 1);
    expectJsonError(wrongProjectPathOwnersJson, "invalid_config", /projectPath must match current project/);

    const missingTeamTaskId = Object.keys(readyOwners.tasks)[0];
    const missingTeamOwners = JSON.parse(JSON.stringify(readyOwners));
    delete missingTeamOwners.tasks[missingTeamTaskId].team;
    const missingTeamOwnersOut = path.join(tempDir, "missing-team-flutter-task-owners.json");
    fs.writeFileSync(missingTeamOwnersOut, JSON.stringify(missingTeamOwners, null, 2), "utf-8");
    const missingTeamOwnersJson = run(["materials", "examples/flutter-hybrid", "--json", "--flutter-task-owners", missingTeamOwnersOut, "--fail-on-flutter-task-owner-gaps"]);
    assert.equal(missingTeamOwnersJson.status, 2);
    const missingTeamOwnersPayload = JSON.parse(missingTeamOwnersJson.stdout);
    assert.equal(missingTeamOwnersPayload.summary.flutterAssignedTaskCount, FLUTTER_MIGRATION_TASK_COUNT - 1);
    assert.equal(missingTeamOwnersPayload.summary.flutterUnassignedTaskCount, 1);
    assert.equal(missingTeamOwnersPayload.flutterTaskOwnerGate.failedTaskCount, 1);
    assert.deepEqual(missingTeamOwnersPayload.flutterTaskOwnerGate.unassignedTaskIds, [missingTeamTaskId]);
    assert.ok(missingTeamOwnersPayload.flutterTaskOwnerReadinessItems.some((item) => item.taskId === missingTeamTaskId && item.reason.includes("真实 team")));

    const partialOwners = {
      schemaVersion: "flutter-task-owners.v1",
      projectPath: taskOwnersTemplate.projectPath,
      tasks: {
        [missingTeamTaskId]: {
          owner: "flutter-partial-owner",
          team: "Flutter Migration",
          status: "active",
          priority: "P0",
          notes: "first Flutter task assigned"
        },
        "flutter-channel:stale:task": {
          owner: "old-flutter-owner",
          team: "Old Flutter Team",
          status: "watch",
          priority: "P3",
          notes: "stale mapping"
        }
      }
    };
    const partialOwnersOut = path.join(tempDir, "partial-flutter-task-owners.json");
    fs.writeFileSync(partialOwnersOut, JSON.stringify(partialOwners, null, 2), "utf-8");
    const partialOwnersJson = run(["materials", "examples/flutter-hybrid", "--json", "--flutter-task-owners", partialOwnersOut]);
    assert.equal(partialOwnersJson.status, 0, partialOwnersJson.stderr);
    const partialOwnersPayload = JSON.parse(partialOwnersJson.stdout);
    assert.equal(partialOwnersPayload.summary.flutterAssignedTaskCount, 1);
    assert.equal(partialOwnersPayload.summary.flutterUnassignedTaskCount, FLUTTER_MIGRATION_TASK_COUNT - 1);
    assert.equal(partialOwnersPayload.summary.flutterStaleTaskOwnerMappingCount, 1);
    assert.ok(partialOwnersPayload.flutterTaskOwnerReadinessItems.some((item) => item.type === "stale_task_owner_mapping" && item.taskId === "flutter-channel:stale:task"));

    const partialOwnerGate = run(["materials", "examples/flutter-hybrid", "--json", "--flutter-task-owners", partialOwnersOut, "--fail-on-flutter-task-owner-gaps"]);
    assert.equal(partialOwnerGate.status, 2);
    const partialOwnerGatePayload = JSON.parse(partialOwnerGate.stdout);
    assert.equal(partialOwnerGatePayload.flutterTaskOwnerGate.unassignedTaskIds.length, FLUTTER_MIGRATION_TASK_COUNT - 1);
    assert.deepEqual(partialOwnerGatePayload.flutterTaskOwnerGate.placeholderTaskIds, []);
    assert.deepEqual(partialOwnerGatePayload.flutterTaskOwnerGate.staleTaskIds, ["flutter-channel:stale:task"]);

    const ownerReadinessJsonlOut = path.join(tempDir, "flutter-task-owner-readiness.jsonl");
    const ownerReadinessJsonl = run(["materials", "examples/flutter-hybrid", "--format", "flutter-task-owner-readiness-jsonl", "--flutter-task-owners", partialOwnersOut, "--out", ownerReadinessJsonlOut]);
    assert.equal(ownerReadinessJsonl.status, 0, ownerReadinessJsonl.stderr);
    assert.equal(ownerReadinessJsonl.stdout, "");
    const ownerReadinessRows = fs.readFileSync(ownerReadinessJsonlOut, "utf-8").trim().split(/\r?\n/).map((line) => JSON.parse(line));
    assert.equal(ownerReadinessRows.length, FLUTTER_MIGRATION_TASK_COUNT);
    assert.ok(ownerReadinessRows.every((row) => row.recordType === "flutter_task_owner_readiness_item" && row.schemaVersion === "flutter-task-owner-readiness.v1"));
    assert.ok(ownerReadinessRows.every((row) => row.offline === true && row.authRequired === false && row.writeback === false));
    assert.ok(ownerReadinessRows.some((row) => row.type === "unassigned_task" && row.ownerAssignmentReady === false));
    assert.ok(ownerReadinessRows.some((row) => row.type === "stale_task_owner_mapping" && row.taskId === "flutter-channel:stale:task" && row.owner === "old-flutter-owner"));

    const ownerReadinessCsvOut = path.join(tempDir, "flutter-task-owner-readiness.csv");
    const ownerReadinessCsv = run(["materials", "examples/flutter-hybrid", "--format", "flutter-task-owner-readiness-csv", "--flutter-task-owners", partialOwnersOut, "--out", ownerReadinessCsvOut]);
    assert.equal(ownerReadinessCsv.status, 0, ownerReadinessCsv.stderr);
    assert.equal(ownerReadinessCsv.stdout, "");
    const ownerReadinessCsvContent = fs.readFileSync(ownerReadinessCsvOut, "utf-8");
    assert.ok(ownerReadinessCsvContent.startsWith("recordType,schemaVersion,generatedAt,tool,version,projectPath,taskOwnersPath,offline,authRequired,writeback,"));
    assert.match(ownerReadinessCsvContent, /flutter_task_owner_readiness_item/);
    assert.match(ownerReadinessCsvContent, /stale_task_owner_mapping/);
    assert.match(ownerReadinessCsvContent, /unassigned_task/);

    const taskEvidenceTemplateOut = path.join(tempDir, "flutter-task-evidence-template.json");
    const taskEvidenceTemplateResult = run(["materials", "examples/flutter-hybrid", "--flutter-task-evidence-template", "--out", taskEvidenceTemplateOut]);
    assert.equal(taskEvidenceTemplateResult.status, 0, taskEvidenceTemplateResult.stderr);
    assert.equal(taskEvidenceTemplateResult.stdout, "");
    const taskEvidenceTemplate = JSON.parse(fs.readFileSync(taskEvidenceTemplateOut, "utf-8"));
    assert.equal(taskEvidenceTemplate.schemaVersion, "flutter-task-evidence.v1");
    assert.equal(taskEvidenceTemplate.projectPath, path.join(ROOT, "examples", "flutter-hybrid"));
    assert.equal(taskEvidenceTemplate.taskCount, FLUTTER_MIGRATION_TASK_COUNT);
    assert.equal(Object.keys(taskEvidenceTemplate.tasks).length, FLUTTER_MIGRATION_TASK_COUNT);
    assert.ok(Object.values(taskEvidenceTemplate.tasks).every((item) => {
      return item.status === "open" &&
        item.result === "not_run" &&
        item.reviewer === "TODO_REVIEWER" &&
        Array.isArray(item.evidenceRefs) &&
        item.evidenceRefs.includes("TODO_EVIDENCE_REF");
    }));
    assert.ok(taskEvidenceTemplate.limits.some((item) => item.includes("does not verify evidence files exist")));

    const templateEvidenceJson = run(["materials", "examples/flutter-hybrid", "--json", "--flutter-task-evidence", taskEvidenceTemplateOut]);
    assert.equal(templateEvidenceJson.status, 0, templateEvidenceJson.stderr);
    const templateEvidencePayload = JSON.parse(templateEvidenceJson.stdout);
    assert.equal(templateEvidencePayload.summary.flutterEvidenceClosedTaskCount, 0);
    assert.equal(templateEvidencePayload.summary.flutterEvidenceOpenTaskCount, FLUTTER_MIGRATION_TASK_COUNT);
    assert.equal(templateEvidencePayload.summary.flutterMissingTaskEvidenceCount, 0);
    assert.equal(templateEvidencePayload.summary.flutterEvidencePlaceholderTaskCount, FLUTTER_MIGRATION_TASK_COUNT);
    assert.equal(templateEvidencePayload.summary.flutterTaskEvidenceReadinessItemCount, FLUTTER_MIGRATION_TASK_COUNT);
    assert.ok(templateEvidencePayload.flutterMigration.migrationTasks.every((item) => item.evidenceClosure && item.evidenceClosure.placeholder === true));
    assert.ok(templateEvidencePayload.flutterTaskEvidenceReadinessItems.every((item) => item.handoffId.startsWith("flutter-evidence-readiness:placeholder_evidence:")));

    const templateEvidenceGate = run(["materials", "examples/flutter-hybrid", "--json", "--flutter-task-evidence", taskEvidenceTemplateOut, "--fail-on-flutter-task-evidence-gaps"]);
    assert.equal(templateEvidenceGate.status, 2);
    const templateEvidenceGatePayload = JSON.parse(templateEvidenceGate.stdout);
    assert.equal(templateEvidenceGatePayload.flutterTaskEvidenceGate.ok, false);
    assert.equal(templateEvidenceGatePayload.flutterTaskEvidenceGate.failedTaskCount, FLUTTER_MIGRATION_TASK_COUNT);
    assert.equal(templateEvidenceGatePayload.flutterTaskEvidenceGate.openTaskIds.length, FLUTTER_MIGRATION_TASK_COUNT);
    assert.deepEqual(templateEvidenceGatePayload.flutterTaskEvidenceGate.missingTaskEvidenceIds, []);
    assert.equal(templateEvidenceGatePayload.flutterTaskEvidenceGate.placeholderTaskCount, FLUTTER_MIGRATION_TASK_COUNT);
    assert.equal(templateEvidenceGatePayload.flutterTaskEvidenceGate.placeholderTaskIds.length, FLUTTER_MIGRATION_TASK_COUNT);
    assert.deepEqual(templateEvidenceGatePayload.flutterTaskEvidenceGate.blockedTaskIds, []);
    assert.deepEqual(templateEvidenceGatePayload.flutterTaskEvidenceGate.staleTaskIds, []);

    const readyEvidence = JSON.parse(JSON.stringify(taskEvidenceTemplate));
    Object.entries(readyEvidence.tasks).forEach(([taskId, metadata], index) => {
      metadata.status = "done";
      metadata.result = "passed";
      metadata.reviewer = `flutter-qa-${index + 1}`;
      metadata.evidenceRefs = [`ohos/entry/src/main/ets/plugins/PaymentPlugin.ets#L${index + 1}`];
      metadata.notes = `ready Flutter migration evidence for ${taskId}`;
    });
    const readyEvidenceOut = path.join(tempDir, "flutter-task-evidence.json");
    fs.writeFileSync(readyEvidenceOut, JSON.stringify(readyEvidence, null, 2), "utf-8");
    const readyEvidenceJson = run(["materials", "examples/flutter-hybrid", "--json", "--flutter-task-evidence", readyEvidenceOut, "--fail-on-flutter-task-evidence-gaps"]);
    assert.equal(readyEvidenceJson.status, 0, readyEvidenceJson.stderr);
    const readyEvidencePayload = JSON.parse(readyEvidenceJson.stdout);
    assert.equal(readyEvidencePayload.summary.flutterEvidenceClosedTaskCount, FLUTTER_MIGRATION_TASK_COUNT);
    assert.equal(readyEvidencePayload.summary.flutterEvidenceOpenTaskCount, 0);
    assert.equal(readyEvidencePayload.summary.flutterEvidencePlaceholderTaskCount, 0);
    assert.equal(readyEvidencePayload.flutterTaskEvidenceGate.ok, true);
    assert.deepEqual(readyEvidencePayload.flutterTaskEvidenceGate.openTaskIds, []);
    assert.deepEqual(readyEvidencePayload.flutterTaskEvidenceGate.missingTaskEvidenceIds, []);
    assert.deepEqual(readyEvidencePayload.flutterTaskEvidenceGate.placeholderTaskIds, []);
    assert.deepEqual(readyEvidencePayload.flutterTaskEvidenceGate.blockedTaskIds, []);
    assert.deepEqual(readyEvidencePayload.flutterTaskEvidenceGate.staleTaskIds, []);
    assert.deepEqual(readyEvidencePayload.flutterTaskEvidenceGate.failedTaskIds, []);
    assert.ok(readyEvidencePayload.flutterMigration.migrationTasks.some((item) => item.evidenceClosure && item.evidenceClosure.reviewer === "flutter-qa-1" && item.evidenceClosure.closureReady === true));

    const wrongSchemaEvidenceOut = path.join(tempDir, "wrong-schema-flutter-task-evidence.json");
    const wrongSchemaEvidence = JSON.parse(JSON.stringify(readyEvidence));
    wrongSchemaEvidence.schemaVersion = "flutter-task-owners.v1";
    fs.writeFileSync(wrongSchemaEvidenceOut, JSON.stringify(wrongSchemaEvidence, null, 2), "utf-8");
    const wrongSchemaEvidenceJson = run(["materials", "examples/flutter-hybrid", "--json", "--flutter-task-evidence", wrongSchemaEvidenceOut]);
    assert.equal(wrongSchemaEvidenceJson.status, 1);
    expectJsonError(wrongSchemaEvidenceJson, "invalid_config", /schemaVersion must be flutter-task-evidence\.v1/);

    const wrongProjectPathEvidenceOut = path.join(tempDir, "wrong-project-path-flutter-task-evidence.json");
    const wrongProjectPathEvidence = JSON.parse(JSON.stringify(readyEvidence));
    wrongProjectPathEvidence.projectPath = path.join(ROOT, "examples", "android-native");
    fs.writeFileSync(wrongProjectPathEvidenceOut, JSON.stringify(wrongProjectPathEvidence, null, 2), "utf-8");
    const wrongProjectPathEvidenceJson = run(["materials", "examples/flutter-hybrid", "--json", "--flutter-task-evidence", wrongProjectPathEvidenceOut]);
    assert.equal(wrongProjectPathEvidenceJson.status, 1);
    expectJsonError(wrongProjectPathEvidenceJson, "invalid_config", /projectPath must match current project/);

    const flutterTaskIds = Object.keys(taskEvidenceTemplate.tasks);
    const firstFlutterTaskId = flutterTaskIds[0];
    const secondFlutterTaskId = flutterTaskIds[1];
    const outsideEvidenceRefOut = path.join(tempDir, "outside-ref-flutter-task-evidence.json");
    const outsideEvidenceRef = JSON.parse(JSON.stringify(readyEvidence));
    outsideEvidenceRef.tasks[firstFlutterTaskId].evidenceRefs = ["../other-project/evidence.md"];
    fs.writeFileSync(outsideEvidenceRefOut, JSON.stringify(outsideEvidenceRef, null, 2), "utf-8");
    const outsideEvidenceRefJson = run(["materials", "examples/flutter-hybrid", "--json", "--flutter-task-evidence", outsideEvidenceRefOut]);
    assert.equal(outsideEvidenceRefJson.status, 1);
    expectJsonError(outsideEvidenceRefJson, "invalid_config", /evidenceRefs\[0\] must stay within current project/);

    const absoluteEvidenceRefOut = path.join(tempDir, "absolute-ref-flutter-task-evidence.json");
    const absoluteEvidenceRef = JSON.parse(JSON.stringify(readyEvidence));
    absoluteEvidenceRef.tasks[firstFlutterTaskId].evidenceRefs = [path.join(ROOT, "examples", "flutter-hybrid", "ohos", "entry", "src", "main", "ets", "plugins", "PaymentPlugin.ets")];
    fs.writeFileSync(absoluteEvidenceRefOut, JSON.stringify(absoluteEvidenceRef, null, 2), "utf-8");
    const absoluteEvidenceRefJson = run(["materials", "examples/flutter-hybrid", "--json", "--flutter-task-evidence", absoluteEvidenceRefOut]);
    assert.equal(absoluteEvidenceRefJson.status, 1);
    expectJsonError(absoluteEvidenceRefJson, "invalid_config", /evidenceRefs\[0\] must be a relative project path/);

    const urlEvidenceRefOut = path.join(tempDir, "url-ref-flutter-task-evidence.json");
    const urlEvidenceRef = JSON.parse(JSON.stringify(readyEvidence));
    urlEvidenceRef.tasks[firstFlutterTaskId].evidenceRefs = ["https://example.com/flutter-migration-evidence.md"];
    fs.writeFileSync(urlEvidenceRefOut, JSON.stringify(urlEvidenceRef, null, 2), "utf-8");
    const urlEvidenceRefJson = run(["materials", "examples/flutter-hybrid", "--json", "--flutter-task-evidence", urlEvidenceRefOut]);
    assert.equal(urlEvidenceRefJson.status, 1);
    expectJsonError(urlEvidenceRefJson, "invalid_config", /evidenceRefs\[0\] must be a relative project path/);

    const blankReviewerEvidenceOut = path.join(tempDir, "blank-reviewer-flutter-task-evidence.json");
    const blankReviewerEvidence = JSON.parse(JSON.stringify(readyEvidence));
    blankReviewerEvidence.tasks[firstFlutterTaskId].reviewer = " ";
    fs.writeFileSync(blankReviewerEvidenceOut, JSON.stringify(blankReviewerEvidence, null, 2), "utf-8");
    const blankReviewerEvidenceJson = run(["materials", "examples/flutter-hybrid", "--json", "--flutter-task-evidence", blankReviewerEvidenceOut, "--fail-on-flutter-task-evidence-gaps"]);
    assert.equal(blankReviewerEvidenceJson.status, 2);
    const blankReviewerEvidencePayload = JSON.parse(blankReviewerEvidenceJson.stdout);
    assert.equal(blankReviewerEvidencePayload.summary.flutterEvidenceClosedTaskCount, FLUTTER_MIGRATION_TASK_COUNT - 1);
    assert.equal(blankReviewerEvidencePayload.summary.flutterEvidenceOpenTaskCount, 1);
    assert.equal(blankReviewerEvidencePayload.flutterTaskEvidenceGate.failedTaskCount, 1);
    assert.deepEqual(blankReviewerEvidencePayload.flutterTaskEvidenceGate.openTaskIds, [firstFlutterTaskId]);

    const partialEvidence = {
      schemaVersion: "flutter-task-evidence.v1",
      projectPath: taskEvidenceTemplate.projectPath,
      tasks: {
        [firstFlutterTaskId]: {
          status: "done",
          result: "passed",
          reviewer: "flutter-qa-lead",
          evidenceRefs: ["ohos/entry/src/main/ets/plugins/PaymentPlugin.ets#L5"],
          notes: "first Flutter migration task closed"
        },
        [secondFlutterTaskId]: {
          status: "blocked",
          result: "blocked",
          reviewer: "flutter-qa-lead",
          evidenceRefs: ["ohos/entry/src/main/ets/plugins/PaymentPlugin.ets#L6"],
          notes: "blocked by missing OHOS plugin mapping"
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
    const partialEvidenceOut = path.join(tempDir, "partial-flutter-task-evidence.json");
    fs.writeFileSync(partialEvidenceOut, JSON.stringify(partialEvidence, null, 2), "utf-8");
    const partialEvidenceJson = run(["materials", "examples/flutter-hybrid", "--json", "--flutter-task-evidence", partialEvidenceOut]);
    assert.equal(partialEvidenceJson.status, 0, partialEvidenceJson.stderr);
    const partialEvidencePayload = JSON.parse(partialEvidenceJson.stdout);
    assert.equal(partialEvidencePayload.summary.flutterEvidenceClosedTaskCount, 1);
    assert.equal(partialEvidencePayload.summary.flutterEvidenceOpenTaskCount, FLUTTER_MIGRATION_TASK_COUNT - 1);
    assert.equal(partialEvidencePayload.summary.flutterMissingTaskEvidenceCount, FLUTTER_MIGRATION_TASK_COUNT - 2);
    assert.equal(partialEvidencePayload.summary.flutterEvidenceBlockedTaskCount, 1);
    assert.equal(partialEvidencePayload.summary.flutterStaleTaskEvidenceMappingCount, 1);
    assert.ok(partialEvidencePayload.flutterTaskEvidenceReadinessItems.some((item) => item.type === "blocked_task_evidence" && item.taskId === secondFlutterTaskId));
    assert.ok(partialEvidencePayload.flutterTaskEvidenceReadinessItems.some((item) => item.type === "stale_task_evidence_mapping" && item.taskId === "flutter-channel:stale:evidence"));
    const partialEvidenceGate = run(["materials", "examples/flutter-hybrid", "--json", "--flutter-task-evidence", partialEvidenceOut, "--fail-on-flutter-task-evidence-gaps"]);
    assert.equal(partialEvidenceGate.status, 2);
    const partialEvidenceGatePayload = JSON.parse(partialEvidenceGate.stdout);
    assert.equal(partialEvidenceGatePayload.flutterTaskEvidenceGate.openTaskIds.length, FLUTTER_MIGRATION_TASK_COUNT - 1);
    assert.equal(partialEvidenceGatePayload.flutterTaskEvidenceGate.missingTaskEvidenceIds.length, FLUTTER_MIGRATION_TASK_COUNT - 2);
    assert.deepEqual(partialEvidenceGatePayload.flutterTaskEvidenceGate.placeholderTaskIds, []);
    assert.deepEqual(partialEvidenceGatePayload.flutterTaskEvidenceGate.blockedTaskIds, [secondFlutterTaskId]);
    assert.deepEqual(partialEvidenceGatePayload.flutterTaskEvidenceGate.staleTaskIds, ["flutter-channel:stale:evidence"]);

    const evidenceRowsOut = path.join(tempDir, "flutter-tasks-with-evidence.jsonl");
    const evidenceRowsResult = run(["materials", "examples/flutter-hybrid", "--format", "flutter-migration-tasks-jsonl", "--flutter-task-evidence", partialEvidenceOut, "--out", evidenceRowsOut]);
    assert.equal(evidenceRowsResult.status, 0, evidenceRowsResult.stderr);
    const evidenceRows = fs.readFileSync(evidenceRowsOut, "utf-8").trim().split(/\r?\n/).map((line) => JSON.parse(line));
    assert.ok(evidenceRows.some((row) => row.taskEvidenceReviewer === "flutter-qa-lead" && row.taskClosureReady === true && row.evidenceGateEnabled === false));
    assert.ok(evidenceRows.some((row) => row.taskEvidenceBlocked === true && row.evidenceReadinessType === "blocked_task_evidence"));
    assert.ok(evidenceRows.some((row) => row.evidenceReadinessType === "missing_task_evidence"));

    const evidenceReadinessJsonlOut = path.join(tempDir, "flutter-task-evidence-readiness.jsonl");
    const evidenceReadinessJsonl = run(["materials", "examples/flutter-hybrid", "--format", "flutter-task-evidence-readiness-jsonl", "--flutter-task-evidence", partialEvidenceOut, "--out", evidenceReadinessJsonlOut]);
    assert.equal(evidenceReadinessJsonl.status, 0, evidenceReadinessJsonl.stderr);
    assert.equal(evidenceReadinessJsonl.stdout, "");
    const evidenceReadinessRows = fs.readFileSync(evidenceReadinessJsonlOut, "utf-8").trim().split(/\r?\n/).map((line) => JSON.parse(line));
    assert.equal(evidenceReadinessRows.length, FLUTTER_MIGRATION_TASK_COUNT);
    assert.ok(evidenceReadinessRows.every((row) => row.recordType === "flutter_task_evidence_readiness_item" && row.schemaVersion === "flutter-task-evidence-readiness.v1"));
    assert.ok(evidenceReadinessRows.every((row) => row.offline === true && row.authRequired === false && row.writeback === false));
    assert.ok(evidenceReadinessRows.some((row) => row.type === "blocked_task_evidence" && row.taskId === secondFlutterTaskId && row.evidenceBlocked === true));
    assert.ok(evidenceReadinessRows.some((row) => row.type === "stale_task_evidence_mapping" && row.taskId === "flutter-channel:stale:evidence" && row.reviewer === "old-flutter-qa"));

    const evidenceReadinessCsvOut = path.join(tempDir, "flutter-task-evidence-readiness.csv");
    const evidenceReadinessCsv = run(["materials", "examples/flutter-hybrid", "--format", "flutter-task-evidence-readiness-csv", "--flutter-task-evidence", partialEvidenceOut, "--out", evidenceReadinessCsvOut]);
    assert.equal(evidenceReadinessCsv.status, 0, evidenceReadinessCsv.stderr);
    assert.equal(evidenceReadinessCsv.stdout, "");
    const evidenceReadinessCsvContent = fs.readFileSync(evidenceReadinessCsvOut, "utf-8");
    assert.ok(evidenceReadinessCsvContent.startsWith("recordType,schemaVersion,generatedAt,tool,version,projectPath,taskEvidencePath,offline,authRequired,writeback,"));
    assert.match(evidenceReadinessCsvContent, /flutter_task_evidence_readiness_item/);
    assert.match(evidenceReadinessCsvContent, /blocked_task_evidence/);
    assert.match(evidenceReadinessCsvContent, /stale_task_evidence_mapping/);

    const missingReadinessGate = run(["materials", "examples/flutter-hybrid", "--json", "--fail-on-flutter-task-readiness-gaps"]);
    assert.equal(missingReadinessGate.status, 2);
    const missingReadinessGatePayload = JSON.parse(missingReadinessGate.stdout);
    assert.equal(missingReadinessGatePayload.flutterTaskReadinessGate.ok, false);
    assert.equal(missingReadinessGatePayload.flutterTaskReadinessGate.missingTaskOwnersPath, true);
    assert.equal(missingReadinessGatePayload.flutterTaskReadinessGate.missingTaskEvidencePath, true);
    assert.equal(missingReadinessGatePayload.flutterTaskReadinessGate.failedTaskCount, FLUTTER_MIGRATION_TASK_COUNT);
    assert.equal(missingReadinessGatePayload.flutterTaskReadinessGate.ownerAndEvidenceGapTaskCount, FLUTTER_MIGRATION_TASK_COUNT);

    const readyReadinessOut = path.join(tempDir, "flutter-task-readiness-ready.jsonl");
    const readyReadiness = run(["materials", "examples/flutter-hybrid", "--format", "flutter-task-readiness-jsonl", "--flutter-task-owners", readyOwnersOut, "--flutter-task-evidence", readyEvidenceOut, "--out", readyReadinessOut]);
    assert.equal(readyReadiness.status, 0, readyReadiness.stderr);
    const readyReadinessRows = fs.readFileSync(readyReadinessOut, "utf-8").trim().split(/\r?\n/).map((line) => JSON.parse(line));
    assert.equal(readyReadinessRows.length, FLUTTER_MIGRATION_TASK_COUNT);
    assert.ok(readyReadinessRows.every((row) => row.recordType === "flutter_task_readiness" && row.schemaVersion === "flutter-task-readiness.v1"));
    assert.ok(readyReadinessRows.every((row) => row.readyForMigrationReview === true && row.readinessState === "ready_for_migration_review" && row.nextAction.includes("人工 Flutter 迁移复核")));

    const readyReadinessGate = run(["materials", "examples/flutter-hybrid", "--json", "--flutter-task-owners", readyOwnersOut, "--flutter-task-evidence", readyEvidenceOut, "--fail-on-flutter-task-readiness-gaps"]);
    assert.equal(readyReadinessGate.status, 0, readyReadinessGate.stderr);
    const readyReadinessGatePayload = JSON.parse(readyReadinessGate.stdout);
    assert.equal(readyReadinessGatePayload.flutterTaskReadinessGate.ok, true);
    assert.equal(readyReadinessGatePayload.flutterTaskReadinessGate.readyTaskCount, FLUTTER_MIGRATION_TASK_COUNT);
    assert.equal(readyReadinessGatePayload.flutterTaskReadinessGate.readyTaskIds.length, FLUTTER_MIGRATION_TASK_COUNT);
    assert.equal(readyReadinessGatePayload.flutterTaskReadinessGate.failedTaskCount, 0);
    assert.deepEqual(readyReadinessGatePayload.flutterTaskReadinessGate.failedTaskIds, []);
    assert.equal(readyReadinessGatePayload.summary.flutterTaskReadinessGateOk, true);

    const missingTeamReadinessGate = run(["materials", "examples/flutter-hybrid", "--json", "--flutter-task-owners", missingTeamOwnersOut, "--flutter-task-evidence", readyEvidenceOut, "--fail-on-flutter-task-readiness-gaps"]);
    assert.equal(missingTeamReadinessGate.status, 2);
    const missingTeamReadinessGatePayload = JSON.parse(missingTeamReadinessGate.stdout);
    assert.equal(missingTeamReadinessGatePayload.flutterTaskReadinessGate.ok, false);
    assert.equal(missingTeamReadinessGatePayload.flutterTaskReadinessGate.readyTaskCount, FLUTTER_MIGRATION_TASK_COUNT - 1);
    assert.equal(missingTeamReadinessGatePayload.flutterTaskReadinessGate.failedTaskCount, 1);
    assert.equal(missingTeamReadinessGatePayload.flutterTaskReadinessGate.ownerGapTaskCount, 1);
    assert.deepEqual(missingTeamReadinessGatePayload.flutterTaskReadinessGate.ownerGapTaskIds, [missingTeamTaskId]);
    assert.deepEqual(missingTeamReadinessGatePayload.flutterTaskReadinessGate.failedTaskIds, [missingTeamTaskId]);

    const partialReadinessOut = path.join(tempDir, "flutter-task-readiness-partial.jsonl");
    const partialReadiness = run(["materials", "examples/flutter-hybrid", "--format", "flutter-task-readiness-jsonl", "--flutter-task-owners", partialOwnersOut, "--flutter-task-evidence", partialEvidenceOut, "--out", partialReadinessOut]);
    assert.equal(partialReadiness.status, 0, partialReadiness.stderr);
    const partialReadinessRows = fs.readFileSync(partialReadinessOut, "utf-8").trim().split(/\r?\n/).map((line) => JSON.parse(line));
    assert.ok(partialReadinessRows.some((row) => row.taskOwner === "flutter-partial-owner" && row.taskAssignmentReady === true && row.taskClosureReady === true && row.readyForMigrationReview === true));
    assert.ok(partialReadinessRows.some((row) => row.readinessState === "blocked" && Array.isArray(row.blockingReasons) && row.blockingReasons.includes("blocked_task_evidence")));
    assert.ok(partialReadinessRows.some((row) => row.readinessState === "owner_and_evidence_gaps" && row.ownerReadinessType === "unassigned_task" && row.evidenceReadinessType === "missing_task_evidence"));

    const partialReadinessCsvOut = path.join(tempDir, "flutter-task-readiness-partial.csv");
    const partialReadinessCsv = run(["materials", "examples/flutter-hybrid", "--format", "flutter-task-readiness-csv", "--flutter-task-owners", partialOwnersOut, "--flutter-task-evidence", partialEvidenceOut, "--out", partialReadinessCsvOut]);
    assert.equal(partialReadinessCsv.status, 0, partialReadinessCsv.stderr);
    const partialReadinessCsvContent = fs.readFileSync(partialReadinessCsvOut, "utf-8");
    assert.ok(partialReadinessCsvContent.startsWith("recordType,schemaVersion,generatedAt,tool,version,projectPath,taskOwnersPath,taskEvidencePath,offline,authRequired,writeback,"));
    assert.match(partialReadinessCsvContent, /ready_for_migration_review/);
    assert.match(partialReadinessCsvContent, /owner_and_evidence_gaps/);

    const partialReadinessGate = run(["materials", "examples/flutter-hybrid", "--json", "--flutter-task-owners", partialOwnersOut, "--flutter-task-evidence", partialEvidenceOut, "--fail-on-flutter-task-readiness-gaps"]);
    assert.equal(partialReadinessGate.status, 2);
    const partialReadinessGatePayload = JSON.parse(partialReadinessGate.stdout);
    assert.equal(partialReadinessGatePayload.flutterTaskReadinessGate.ok, false);
    assert.equal(partialReadinessGatePayload.flutterTaskReadinessGate.readyTaskCount, 1);
    assert.equal(partialReadinessGatePayload.flutterTaskReadinessGate.readyTaskIds.length, 1);
    assert.equal(partialReadinessGatePayload.flutterTaskReadinessGate.failedTaskCount, FLUTTER_MIGRATION_TASK_COUNT - 1);
    assert.equal(partialReadinessGatePayload.flutterTaskReadinessGate.blockedTaskCount, 1);
    assert.equal(partialReadinessGatePayload.flutterTaskReadinessGate.blockedTaskIds.length, 1);
    assert.equal(partialReadinessGatePayload.flutterTaskReadinessGate.ownerAndEvidenceGapTaskCount, FLUTTER_MIGRATION_TASK_COUNT - 2);
    assert.equal(partialReadinessGatePayload.flutterTaskReadinessGate.ownerAndEvidenceGapTaskIds.length, FLUTTER_MIGRATION_TASK_COUNT - 2);
    assert.equal(partialReadinessGatePayload.summary.flutterTaskReadinessGateFailedCount, FLUTTER_MIGRATION_TASK_COUNT - 1);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("scan React Native project detects bridge usage and native module inventory", () => {
  const result = run(["scan", "examples/react-native-bridge", "--json"]);
  assert.equal(result.status, 0, result.stderr);
  const report = JSON.parse(result.stdout);
  assert.ok(report.scan.stacks.includes("React Native"));
  assert.ok(report.scan.detectedFiles.includes("package.json"));
  assert.ok(report.scan.reactNative.bridgeUsages.some((item) => item.type === "native_modules" && item.file.endsWith("App.tsx")));
  assert.ok(report.scan.reactNative.bridgeUsages.some((item) => item.type === "turbo_module" && item.excerpt.includes("PaymentTurboModule")));
  assert.ok(report.scan.reactNative.bridgeUsages.some((item) => item.type === "native_component" && item.excerpt.includes("RNPaymentView")));
  assert.ok(report.scan.reactNative.bridgeUsages.some((item) => item.type === "native_event_emitter"));
  assert.ok(report.scan.reactNative.bridgeUsages.some((item) => item.type === "native_module_method" && item.moduleName === "PaymentModule" && item.methodName === "startPayment"));
  assert.ok(report.scan.reactNative.bridgeUsages.some((item) => item.type === "native_event_listener" && item.moduleName === "PaymentModule" && item.eventName === "paymentResult"));
  assert.ok(report.scan.reactNative.bridgeUsages.some((item) => item.type === "native_component_render" && item.componentName === "RNPaymentView"));
  assert.ok(report.scan.reactNative.nativeModules.some((item) => item.platform === "android" && item.type === "native_module" && item.file.endsWith("PaymentModule.java")));
  assert.ok(report.scan.reactNative.nativeModules.some((item) => item.platform === "android" && item.type === "native_method" && item.moduleName === "PaymentModule" && item.methodName === "startPayment" && item.exportKind === "ReactMethod"));
  assert.ok(report.scan.reactNative.nativeModules.some((item) => item.platform === "android" && item.type === "react_package" && item.file.endsWith("PaymentPackage.java")));
  assert.ok(report.scan.reactNative.nativeModules.some((item) => item.platform === "ios" && item.type === "bridge_module_export" && item.file.endsWith("RNPaymentModule.m")));
  assert.ok(report.scan.reactNative.nativeModules.some((item) => item.platform === "ios" && item.type === "native_method" && item.moduleName === "PaymentModule" && item.methodName === "startPayment" && item.exportKind === "RCT_EXPORT_METHOD"));
  assert.ok(report.scan.reactNative.bridgeMappings.some((item) => item.mappingType === "method" && item.key === "PaymentModule.startPayment" && item.status === "matched" && item.targetPlatforms.includes("android") && item.targetPlatforms.includes("ios")));
  assert.ok(report.scan.reactNative.bridgeMappings.some((item) => item.mappingType === "event" && item.key === "PaymentModule.paymentResult" && item.status === "missing_native_event_export" && item.reviewRequired === true));
  assert.ok(report.scan.reactNative.bridgeMappings.some((item) => item.mappingType === "component" && item.key === "RNPaymentView" && item.status === "missing_native_component_export" && item.reviewRequired === true));
  assert.ok(report.findings.some((finding) => finding.ruleId === "stack.react_native"));
  const finding = report.findings.find((item) => item.ruleId === "react_native.native_bridge_inventory");
  assert.ok(finding);
  assert.equal(finding.remediation.owner, "迁移负责人 + RN 原生模块负责人");
  assert.ok(finding.sourceRefs.includes("repository.react_native"));
  assert.ok(finding.evidence.some((item) => item.kind === "react_native.bridge_mapping" && item.details.mappingType === "method" && item.details.status === "matched" && item.details.nativeTargetCount === 2));
  assert.ok(finding.evidence.some((item) => item.kind === "react_native.bridge_mapping" && item.details.mappingType === "event" && item.details.status === "missing_native_event_export"));
  assert.ok(finding.evidence.some((item) => item.kind === "react_native.bridge_mapping" && item.details.mappingType === "component" && item.details.status === "missing_native_component_export"));
  assert.ok(finding.evidence.some((item) => item.kind === "react_native.bridge_usage" && item.details.type === "native_module_method" && item.details.methodName === "startPayment"));
  assert.ok(finding.evidence.some((item) => item.kind === "react_native.bridge_usage" && item.details.type === "native_event_listener" && item.details.eventName === "paymentResult"));
  assert.ok(finding.evidence.some((item) => item.kind === "react_native.native_module" && item.details.type === "native_method" && item.details.platform === "android" && item.details.methodName === "startPayment"));

  const materials = run(["materials", "examples/react-native-bridge", "--json"]);
  assert.equal(materials.status, 0, materials.stderr);
  const payload = JSON.parse(materials.stdout);
  assert.ok(payload.summary.reactNativeBridgeUsageCount >= 4);
  assert.ok(payload.summary.reactNativeBridgeMethodCount >= 1);
  assert.ok(payload.summary.reactNativeBridgeEventCount >= 1);
  assert.ok(payload.summary.reactNativeBridgeComponentCount >= 1);
  assert.ok(payload.summary.reactNativeNativeModuleCount >= 3);
  assert.ok(payload.summary.reactNativeNativeMethodCount >= 2);
  assert.equal(payload.summary.reactNativeBridgeMappingCount, 3);
  assert.equal(payload.summary.reactNativeBridgeMappingGapCount, 2);
  assert.equal(payload.summary.reactNativeMigrationTaskCount, REACT_NATIVE_TASK_COUNT);
  assert.equal(payload.summary.reactNativeMigrationGapTaskCount, 2);
  assert.equal(payload.summary.reactNativeMigrationReadyTaskCount, 1);
  assert.ok(payload.reactNativeModules.bridgeUsages.some((item) => item.type === "native_component"));
  assert.ok(payload.reactNativeModules.bridgeUsages.some((item) => item.type === "native_module_method" && item.methodName === "startPayment" && item.migrationAction.includes("JS API")));
  assert.ok(payload.reactNativeModules.bridgeUsages.some((item) => item.type === "native_event_listener" && item.eventName === "paymentResult"));
  assert.ok(payload.reactNativeModules.nativeModules.some((item) => item.platform === "ios"));
  assert.ok(payload.reactNativeModules.nativeModules.some((item) => item.platform === "android" && item.type === "native_method" && item.methodName === "startPayment"));
  assert.ok(payload.reactNativeModules.bridgeMappings.some((item) => item.mappingType === "method" && item.key === "PaymentModule.startPayment" && item.nativeTargets.length === 2));
  assert.ok(payload.reactNativeModules.bridgeMappings.some((item) => item.mappingType === "event" && item.status === "missing_native_event_export" && item.migrationAction.includes("payload")));
  assert.ok(payload.reactNativeModules.bridgeMappings.some((item) => item.mappingType === "component" && item.status === "missing_native_component_export" && item.migrationAction.includes("ViewManager")));
  assert.ok(payload.reactNativeModules.migrationTasks.some((item) => item.taskId === "rn-bridge:method:paymentmodule-startpayment" && item.status === "ready_for_harmony_mapping" && item.priority === "P1" && item.nativeEvidence.length === 2));
  assert.ok(payload.reactNativeModules.migrationTasks.some((item) => item.taskType === "event" && item.status === "needs_native_evidence" && item.priority === "P0" && item.acceptanceCriteria.some((entry) => entry.includes("事件 payload"))));
  assert.ok(payload.reactNativeModules.migrationTasks.some((item) => item.taskType === "component" && item.ownerRole === "RN 原生组件负责人" && item.testMatrix.includes("组件渲染/更新/销毁")));

  const tempDir = makeTempDir();
  try {
    const jsonlOut = path.join(tempDir, "react-native-migration-tasks.jsonl");
    const jsonl = run(["materials", "examples/react-native-bridge", "--format", "react-native-tasks-jsonl", "--out", jsonlOut]);
    assert.equal(jsonl.status, 0, jsonl.stderr);
    assert.equal(jsonl.stdout, "");
    const jsonlRows = fs.readFileSync(jsonlOut, "utf-8").trim().split(/\r?\n/).map((line) => JSON.parse(line));
    assert.equal(jsonlRows.length, REACT_NATIVE_TASK_COUNT);
    assert.ok(jsonlRows.every((row) => row.recordType === "react_native_migration_task" && row.schemaVersion === "react-native-migration-task.v1"));
    assert.ok(jsonlRows.every((row) => row.offline === true && row.authRequired === false && row.writeback === false));
    assert.ok(jsonlRows.some((row) => row.taskId === "rn-bridge:method:paymentmodule-startpayment" && row.status === "ready_for_harmony_mapping" && row.nativeEvidenceCount === 2 && row.nativeEvidenceRefs.length === 2));
    assert.ok(jsonlRows.some((row) => row.taskType === "event" && row.priority === "P0" && row.evidenceFile.endsWith("App.tsx")));
    assert.ok(jsonlRows.some((row) => row.taskType === "component" && row.testMatrix.includes("组件渲染/更新/销毁")));

    const csvOut = path.join(tempDir, "react-native-migration-tasks.csv");
    const csv = run(["materials", "examples/react-native-bridge", "--format", "react-native-tasks-csv", "--out", csvOut]);
    assert.equal(csv.status, 0, csv.stderr);
    assert.equal(csv.stdout, "");
    const csvContent = fs.readFileSync(csvOut, "utf-8");
    assert.ok(csvContent.startsWith("recordType,schemaVersion,generatedAt,tool,version,projectPath,offline,authRequired,writeback,rank,taskId,"));
    assert.match(csvContent, /react_native_migration_task/);
    assert.match(csvContent, /rn-bridge:method:paymentmodule-startpayment/);
    assert.match(csvContent, /ready_for_harmony_mapping/);
    assert.match(csvContent, /needs_native_evidence/);
    assert.match(csvContent, /组件渲染\/更新\/销毁/);

    const taskOwnersTemplateOut = path.join(tempDir, "react-native-task-owners-template.json");
    const taskOwnersTemplateResult = run(["materials", "examples/react-native-bridge", "--react-native-task-owners-template", "--out", taskOwnersTemplateOut]);
    assert.equal(taskOwnersTemplateResult.status, 0, taskOwnersTemplateResult.stderr);
    assert.equal(taskOwnersTemplateResult.stdout, "");
    const taskOwnersTemplate = JSON.parse(fs.readFileSync(taskOwnersTemplateOut, "utf-8"));
    assert.equal(taskOwnersTemplate.schemaVersion, "react-native-task-owners.v1");
    assert.equal(taskOwnersTemplate.projectPath, path.join(ROOT, "examples", "react-native-bridge"));
    assert.equal(taskOwnersTemplate.taskCount, REACT_NATIVE_TASK_COUNT);
    assert.equal(Object.keys(taskOwnersTemplate.tasks).length, REACT_NATIVE_TASK_COUNT);
    assert.ok(Object.values(taskOwnersTemplate.tasks).every((item) => item.owner === "TODO_OWNER" && item.team === "TODO_TEAM"));
    assert.ok(taskOwnersTemplate.limits.some((item) => item.includes("does not create external tickets")));

    const templateOwnersJson = run(["materials", "examples/react-native-bridge", "--json", "--react-native-task-owners", taskOwnersTemplateOut]);
    assert.equal(templateOwnersJson.status, 0, templateOwnersJson.stderr);
    const templateOwnersPayload = JSON.parse(templateOwnersJson.stdout);
    assert.equal(templateOwnersPayload.summary.reactNativeAssignedTaskCount, 0);
    assert.equal(templateOwnersPayload.summary.reactNativeUnassignedTaskCount, REACT_NATIVE_TASK_COUNT);
    assert.equal(templateOwnersPayload.summary.reactNativePlaceholderTaskOwnerCount, REACT_NATIVE_TASK_COUNT);
    assert.equal(templateOwnersPayload.summary.reactNativeTaskOwnerReadinessItemCount, REACT_NATIVE_TASK_COUNT);
    assert.ok(templateOwnersPayload.reactNativeModules.migrationTasks.every((item) => item.ownership && item.ownership.placeholder === true));
    assert.ok(templateOwnersPayload.reactNativeTaskOwnerReadinessItems.every((item) => item.handoffId.startsWith("react-native-owner-readiness:placeholder_owner:")));

    const templateOwnerGate = run(["materials", "examples/react-native-bridge", "--json", "--react-native-task-owners", taskOwnersTemplateOut, "--fail-on-react-native-task-owner-gaps"]);
    assert.equal(templateOwnerGate.status, 2);
    const templateOwnerGatePayload = JSON.parse(templateOwnerGate.stdout);
    assert.equal(templateOwnerGatePayload.reactNativeTaskOwnerGate.ok, false);
    assert.equal(templateOwnerGatePayload.reactNativeTaskOwnerGate.failedTaskCount, REACT_NATIVE_TASK_COUNT);
    assert.equal(templateOwnerGatePayload.reactNativeTaskOwnerGate.unassignedTaskIds.length, REACT_NATIVE_TASK_COUNT);
    assert.equal(templateOwnerGatePayload.reactNativeTaskOwnerGate.placeholderTaskCount, REACT_NATIVE_TASK_COUNT);
    assert.equal(templateOwnerGatePayload.reactNativeTaskOwnerGate.placeholderTaskIds.length, REACT_NATIVE_TASK_COUNT);
    assert.deepEqual(templateOwnerGatePayload.reactNativeTaskOwnerGate.staleTaskIds, []);

    const readyOwners = JSON.parse(JSON.stringify(taskOwnersTemplate));
    Object.entries(readyOwners.tasks).forEach(([taskId, metadata], index) => {
      metadata.owner = `rn-owner-${index + 1}`;
      metadata.team = "RN Migration";
      metadata.status = "active";
      metadata.priority = taskId.includes(":event:") ? "P0" : metadata.priority;
      metadata.notes = `ready RN owner for ${taskId}`;
    });
    const readyOwnersOut = path.join(tempDir, "react-native-task-owners.json");
    fs.writeFileSync(readyOwnersOut, JSON.stringify(readyOwners, null, 2), "utf-8");
    const readyOwnersJson = run(["materials", "examples/react-native-bridge", "--json", "--react-native-task-owners", readyOwnersOut, "--fail-on-react-native-task-owner-gaps"]);
    assert.equal(readyOwnersJson.status, 0, readyOwnersJson.stderr);
    const readyOwnersPayload = JSON.parse(readyOwnersJson.stdout);
    assert.equal(readyOwnersPayload.summary.reactNativeAssignedTaskCount, REACT_NATIVE_TASK_COUNT);
    assert.equal(readyOwnersPayload.summary.reactNativeUnassignedTaskCount, 0);
    assert.equal(readyOwnersPayload.summary.reactNativePlaceholderTaskOwnerCount, 0);
    assert.equal(readyOwnersPayload.reactNativeTaskOwnerGate.ok, true);
    assert.deepEqual(readyOwnersPayload.reactNativeTaskOwnerGate.unassignedTaskIds, []);
    assert.deepEqual(readyOwnersPayload.reactNativeTaskOwnerGate.placeholderTaskIds, []);
    assert.deepEqual(readyOwnersPayload.reactNativeTaskOwnerGate.staleTaskIds, []);
    assert.deepEqual(readyOwnersPayload.reactNativeTaskOwnerGate.failedTaskIds, []);
    assert.ok(readyOwnersPayload.reactNativeModules.migrationTasks.some((item) => item.ownership && item.ownership.owner === "rn-owner-1" && item.ownership.assignmentReady === true));

    const wrongSchemaOwnersOut = path.join(tempDir, "wrong-schema-react-native-task-owners.json");
    const wrongSchemaOwners = JSON.parse(JSON.stringify(readyOwners));
    wrongSchemaOwners.schemaVersion = "android-validation-task-owners.v1";
    fs.writeFileSync(wrongSchemaOwnersOut, JSON.stringify(wrongSchemaOwners, null, 2), "utf-8");
    const wrongSchemaOwnersJson = run(["materials", "examples/react-native-bridge", "--json", "--react-native-task-owners", wrongSchemaOwnersOut]);
    assert.equal(wrongSchemaOwnersJson.status, 1);
    expectJsonError(wrongSchemaOwnersJson, "invalid_config", /schemaVersion must be react-native-task-owners\.v1/);

    const wrongProjectPathOwnersOut = path.join(tempDir, "wrong-project-path-react-native-task-owners.json");
    const wrongProjectPathOwners = JSON.parse(JSON.stringify(readyOwners));
    wrongProjectPathOwners.projectPath = path.join(ROOT, "examples", "android-native");
    fs.writeFileSync(wrongProjectPathOwnersOut, JSON.stringify(wrongProjectPathOwners, null, 2), "utf-8");
    const wrongProjectPathOwnersJson = run(["materials", "examples/react-native-bridge", "--json", "--react-native-task-owners", wrongProjectPathOwnersOut]);
    assert.equal(wrongProjectPathOwnersJson.status, 1);
    expectJsonError(wrongProjectPathOwnersJson, "invalid_config", /projectPath must match current project/);

    const missingTeamTaskId = Object.keys(readyOwners.tasks)[0];
    const missingTeamOwners = JSON.parse(JSON.stringify(readyOwners));
    delete missingTeamOwners.tasks[missingTeamTaskId].team;
    const missingTeamOwnersOut = path.join(tempDir, "missing-team-react-native-task-owners.json");
    fs.writeFileSync(missingTeamOwnersOut, JSON.stringify(missingTeamOwners, null, 2), "utf-8");
    const missingTeamOwnersJson = run(["materials", "examples/react-native-bridge", "--json", "--react-native-task-owners", missingTeamOwnersOut, "--fail-on-react-native-task-owner-gaps"]);
    assert.equal(missingTeamOwnersJson.status, 2);
    const missingTeamOwnersPayload = JSON.parse(missingTeamOwnersJson.stdout);
    assert.equal(missingTeamOwnersPayload.summary.reactNativeAssignedTaskCount, REACT_NATIVE_ONE_TASK_GAP_COUNT);
    assert.equal(missingTeamOwnersPayload.summary.reactNativeUnassignedTaskCount, 1);
    assert.equal(missingTeamOwnersPayload.reactNativeTaskOwnerGate.failedTaskCount, 1);
    assert.deepEqual(missingTeamOwnersPayload.reactNativeTaskOwnerGate.unassignedTaskIds, [missingTeamTaskId]);
    assert.ok(missingTeamOwnersPayload.reactNativeTaskOwnerReadinessItems.some((item) => item.taskId === missingTeamTaskId && item.reason.includes("真实 team")));

    const partialOwners = {
      schemaVersion: "react-native-task-owners.v1",
      projectPath: taskOwnersTemplate.projectPath,
      tasks: {
        [missingTeamTaskId]: {
          owner: "rn-partial-owner",
          team: "RN Migration",
          status: "active",
          priority: "P0",
          notes: "first RN task assigned"
        },
        "rn-bridge:stale:task": {
          owner: "old-rn-owner",
          team: "Old RN Team",
          status: "watch",
          priority: "P3",
          notes: "stale mapping"
        }
      }
    };
    const partialOwnersOut = path.join(tempDir, "partial-react-native-task-owners.json");
    fs.writeFileSync(partialOwnersOut, JSON.stringify(partialOwners, null, 2), "utf-8");
    const partialOwnersJson = run(["materials", "examples/react-native-bridge", "--json", "--react-native-task-owners", partialOwnersOut]);
    assert.equal(partialOwnersJson.status, 0, partialOwnersJson.stderr);
    const partialOwnersPayload = JSON.parse(partialOwnersJson.stdout);
    assert.equal(partialOwnersPayload.summary.reactNativeAssignedTaskCount, 1);
    assert.equal(partialOwnersPayload.summary.reactNativeUnassignedTaskCount, REACT_NATIVE_ONE_TASK_GAP_COUNT);
    assert.equal(partialOwnersPayload.summary.reactNativeStaleTaskOwnerMappingCount, 1);
    assert.ok(partialOwnersPayload.reactNativeTaskOwnerReadinessItems.some((item) => item.type === "stale_task_owner_mapping" && item.taskId === "rn-bridge:stale:task"));
    const partialOwnerGate = run(["materials", "examples/react-native-bridge", "--json", "--react-native-task-owners", partialOwnersOut, "--fail-on-react-native-task-owner-gaps"]);
    assert.equal(partialOwnerGate.status, 2);
    const partialOwnerGatePayload = JSON.parse(partialOwnerGate.stdout);
    assert.equal(partialOwnerGatePayload.reactNativeTaskOwnerGate.unassignedTaskIds.length, REACT_NATIVE_ONE_TASK_GAP_COUNT);
    assert.deepEqual(partialOwnerGatePayload.reactNativeTaskOwnerGate.placeholderTaskIds, []);
    assert.deepEqual(partialOwnerGatePayload.reactNativeTaskOwnerGate.staleTaskIds, ["rn-bridge:stale:task"]);

    const ownerReadinessJsonlOut = path.join(tempDir, "react-native-task-owner-readiness.jsonl");
    const ownerReadinessJsonl = run(["materials", "examples/react-native-bridge", "--format", "react-native-task-owner-readiness-jsonl", "--react-native-task-owners", partialOwnersOut, "--out", ownerReadinessJsonlOut]);
    assert.equal(ownerReadinessJsonl.status, 0, ownerReadinessJsonl.stderr);
    assert.equal(ownerReadinessJsonl.stdout, "");
    const ownerReadinessRows = fs.readFileSync(ownerReadinessJsonlOut, "utf-8").trim().split(/\r?\n/).map((line) => JSON.parse(line));
    assert.equal(ownerReadinessRows.length, REACT_NATIVE_TASK_COUNT);
    assert.ok(ownerReadinessRows.every((row) => row.recordType === "react_native_task_owner_readiness_item" && row.schemaVersion === "react-native-task-owner-readiness.v1"));
    assert.ok(ownerReadinessRows.every((row) => row.offline === true && row.authRequired === false && row.writeback === false));
    assert.ok(ownerReadinessRows.some((row) => row.type === "unassigned_task" && row.ownerAssignmentReady === false));
    assert.ok(ownerReadinessRows.some((row) => row.type === "stale_task_owner_mapping" && row.taskId === "rn-bridge:stale:task" && row.owner === "old-rn-owner"));

    const ownerReadinessCsvOut = path.join(tempDir, "react-native-task-owner-readiness.csv");
    const ownerReadinessCsv = run(["materials", "examples/react-native-bridge", "--format", "react-native-task-owner-readiness-csv", "--react-native-task-owners", partialOwnersOut, "--out", ownerReadinessCsvOut]);
    assert.equal(ownerReadinessCsv.status, 0, ownerReadinessCsv.stderr);
    assert.equal(ownerReadinessCsv.stdout, "");
    const ownerReadinessCsvContent = fs.readFileSync(ownerReadinessCsvOut, "utf-8");
    assert.ok(ownerReadinessCsvContent.startsWith("recordType,schemaVersion,generatedAt,tool,version,projectPath,taskOwnersPath,offline,authRequired,writeback,"));
    assert.match(ownerReadinessCsvContent, /react_native_task_owner_readiness_item/);
    assert.match(ownerReadinessCsvContent, /stale_task_owner_mapping/);
    assert.match(ownerReadinessCsvContent, /unassigned_task/);

    const taskEvidenceTemplateOut = path.join(tempDir, "react-native-task-evidence-template.json");
    const taskEvidenceTemplateResult = run(["materials", "examples/react-native-bridge", "--react-native-task-evidence-template", "--out", taskEvidenceTemplateOut]);
    assert.equal(taskEvidenceTemplateResult.status, 0, taskEvidenceTemplateResult.stderr);
    assert.equal(taskEvidenceTemplateResult.stdout, "");
    const taskEvidenceTemplate = JSON.parse(fs.readFileSync(taskEvidenceTemplateOut, "utf-8"));
    assert.equal(taskEvidenceTemplate.schemaVersion, "react-native-task-evidence.v1");
    assert.equal(taskEvidenceTemplate.projectPath, path.join(ROOT, "examples", "react-native-bridge"));
    assert.equal(taskEvidenceTemplate.taskCount, REACT_NATIVE_TASK_COUNT);
    assert.equal(Object.keys(taskEvidenceTemplate.tasks).length, REACT_NATIVE_TASK_COUNT);
    assert.ok(Object.values(taskEvidenceTemplate.tasks).every((item) => {
      return item.status === "open" &&
        item.result === "not_run" &&
        item.reviewer === "TODO_REVIEWER" &&
        Array.isArray(item.evidenceRefs) &&
        item.evidenceRefs.includes("TODO_EVIDENCE_REF");
    }));
    assert.ok(taskEvidenceTemplate.limits.some((item) => item.includes("does not verify evidence files exist")));

    const templateEvidenceJson = run(["materials", "examples/react-native-bridge", "--json", "--react-native-task-evidence", taskEvidenceTemplateOut]);
    assert.equal(templateEvidenceJson.status, 0, templateEvidenceJson.stderr);
    const templateEvidencePayload = JSON.parse(templateEvidenceJson.stdout);
    assert.equal(templateEvidencePayload.summary.reactNativeEvidenceClosedTaskCount, 0);
    assert.equal(templateEvidencePayload.summary.reactNativeEvidenceOpenTaskCount, REACT_NATIVE_TASK_COUNT);
    assert.equal(templateEvidencePayload.summary.reactNativeMissingTaskEvidenceCount, 0);
    assert.equal(templateEvidencePayload.summary.reactNativeEvidencePlaceholderTaskCount, REACT_NATIVE_TASK_COUNT);
    assert.equal(templateEvidencePayload.summary.reactNativeTaskEvidenceReadinessItemCount, REACT_NATIVE_TASK_COUNT);
    assert.ok(templateEvidencePayload.reactNativeModules.migrationTasks.every((item) => item.evidenceClosure && item.evidenceClosure.placeholder === true));
    assert.ok(templateEvidencePayload.reactNativeTaskEvidenceReadinessItems.every((item) => item.handoffId.startsWith("react-native-evidence-readiness:placeholder_evidence:")));

    const templateEvidenceGate = run(["materials", "examples/react-native-bridge", "--json", "--react-native-task-evidence", taskEvidenceTemplateOut, "--fail-on-react-native-task-evidence-gaps"]);
    assert.equal(templateEvidenceGate.status, 2);
    const templateEvidenceGatePayload = JSON.parse(templateEvidenceGate.stdout);
    assert.equal(templateEvidenceGatePayload.reactNativeTaskEvidenceGate.ok, false);
    assert.equal(templateEvidenceGatePayload.reactNativeTaskEvidenceGate.failedTaskCount, REACT_NATIVE_TASK_COUNT);
    assert.equal(templateEvidenceGatePayload.reactNativeTaskEvidenceGate.openTaskIds.length, REACT_NATIVE_TASK_COUNT);
    assert.deepEqual(templateEvidenceGatePayload.reactNativeTaskEvidenceGate.missingTaskEvidenceIds, []);
    assert.equal(templateEvidenceGatePayload.reactNativeTaskEvidenceGate.placeholderTaskCount, REACT_NATIVE_TASK_COUNT);
    assert.equal(templateEvidenceGatePayload.reactNativeTaskEvidenceGate.placeholderTaskIds.length, REACT_NATIVE_TASK_COUNT);
    assert.deepEqual(templateEvidenceGatePayload.reactNativeTaskEvidenceGate.blockedTaskIds, []);
    assert.deepEqual(templateEvidenceGatePayload.reactNativeTaskEvidenceGate.staleTaskIds, []);

    const readyEvidence = JSON.parse(JSON.stringify(taskEvidenceTemplate));
    Object.entries(readyEvidence.tasks).forEach(([taskId, metadata], index) => {
      metadata.status = "done";
      metadata.result = "passed";
      metadata.reviewer = `rn-reviewer-${index + 1}`;
      metadata.evidenceRefs = [`docs/rn-migration-evidence.md:${index + 1}`];
      metadata.notes = `ready RN migration evidence for ${taskId}`;
    });
    const readyEvidenceOut = path.join(tempDir, "react-native-task-evidence.json");
    fs.writeFileSync(readyEvidenceOut, JSON.stringify(readyEvidence, null, 2), "utf-8");
    const readyEvidenceJson = run(["materials", "examples/react-native-bridge", "--json", "--react-native-task-evidence", readyEvidenceOut, "--fail-on-react-native-task-evidence-gaps"]);
    assert.equal(readyEvidenceJson.status, 0, readyEvidenceJson.stderr);
    const readyEvidencePayload = JSON.parse(readyEvidenceJson.stdout);
    assert.equal(readyEvidencePayload.summary.reactNativeEvidenceClosedTaskCount, REACT_NATIVE_TASK_COUNT);
    assert.equal(readyEvidencePayload.summary.reactNativeEvidenceOpenTaskCount, 0);
    assert.equal(readyEvidencePayload.summary.reactNativeEvidencePlaceholderTaskCount, 0);
    assert.equal(readyEvidencePayload.reactNativeTaskEvidenceGate.ok, true);
    assert.deepEqual(readyEvidencePayload.reactNativeTaskEvidenceGate.openTaskIds, []);
    assert.deepEqual(readyEvidencePayload.reactNativeTaskEvidenceGate.missingTaskEvidenceIds, []);
    assert.deepEqual(readyEvidencePayload.reactNativeTaskEvidenceGate.placeholderTaskIds, []);
    assert.deepEqual(readyEvidencePayload.reactNativeTaskEvidenceGate.blockedTaskIds, []);
    assert.deepEqual(readyEvidencePayload.reactNativeTaskEvidenceGate.staleTaskIds, []);
    assert.deepEqual(readyEvidencePayload.reactNativeTaskEvidenceGate.failedTaskIds, []);
    assert.ok(readyEvidencePayload.reactNativeModules.migrationTasks.some((item) => item.evidenceClosure && item.evidenceClosure.reviewer === "rn-reviewer-1" && item.evidenceClosure.closureReady === true));

    const wrongSchemaEvidenceOut = path.join(tempDir, "wrong-schema-react-native-task-evidence.json");
    const wrongSchemaEvidence = JSON.parse(JSON.stringify(readyEvidence));
    wrongSchemaEvidence.schemaVersion = "react-native-task-owners.v1";
    fs.writeFileSync(wrongSchemaEvidenceOut, JSON.stringify(wrongSchemaEvidence, null, 2), "utf-8");
    const wrongSchemaEvidenceJson = run(["materials", "examples/react-native-bridge", "--json", "--react-native-task-evidence", wrongSchemaEvidenceOut]);
    assert.equal(wrongSchemaEvidenceJson.status, 1);
    expectJsonError(wrongSchemaEvidenceJson, "invalid_config", /schemaVersion must be react-native-task-evidence\.v1/);

    const wrongProjectPathEvidenceOut = path.join(tempDir, "wrong-project-path-react-native-task-evidence.json");
    const wrongProjectPathEvidence = JSON.parse(JSON.stringify(readyEvidence));
    wrongProjectPathEvidence.projectPath = path.join(ROOT, "examples", "android-native");
    fs.writeFileSync(wrongProjectPathEvidenceOut, JSON.stringify(wrongProjectPathEvidence, null, 2), "utf-8");
    const wrongProjectPathEvidenceJson = run(["materials", "examples/react-native-bridge", "--json", "--react-native-task-evidence", wrongProjectPathEvidenceOut]);
    assert.equal(wrongProjectPathEvidenceJson.status, 1);
    expectJsonError(wrongProjectPathEvidenceJson, "invalid_config", /projectPath must match current project/);

    const reactNativeTaskIds = Object.keys(taskEvidenceTemplate.tasks);
    const firstReactNativeTaskId = reactNativeTaskIds[0];
    const secondReactNativeTaskId = reactNativeTaskIds[1];
    const outsideEvidenceRefOut = path.join(tempDir, "outside-ref-react-native-task-evidence.json");
    const outsideEvidenceRef = JSON.parse(JSON.stringify(readyEvidence));
    outsideEvidenceRef.tasks[firstReactNativeTaskId].evidenceRefs = ["../other-project/evidence.md"];
    fs.writeFileSync(outsideEvidenceRefOut, JSON.stringify(outsideEvidenceRef, null, 2), "utf-8");
    const outsideEvidenceRefJson = run(["materials", "examples/react-native-bridge", "--json", "--react-native-task-evidence", outsideEvidenceRefOut]);
    assert.equal(outsideEvidenceRefJson.status, 1);
    expectJsonError(outsideEvidenceRefJson, "invalid_config", /evidenceRefs\[0\] must stay within current project/);

    const absoluteEvidenceRefOut = path.join(tempDir, "absolute-ref-react-native-task-evidence.json");
    const absoluteEvidenceRef = JSON.parse(JSON.stringify(readyEvidence));
    absoluteEvidenceRef.tasks[firstReactNativeTaskId].evidenceRefs = [path.join(ROOT, "examples", "react-native-bridge", "docs", "rn-migration-evidence.md")];
    fs.writeFileSync(absoluteEvidenceRefOut, JSON.stringify(absoluteEvidenceRef, null, 2), "utf-8");
    const absoluteEvidenceRefJson = run(["materials", "examples/react-native-bridge", "--json", "--react-native-task-evidence", absoluteEvidenceRefOut]);
    assert.equal(absoluteEvidenceRefJson.status, 1);
    expectJsonError(absoluteEvidenceRefJson, "invalid_config", /evidenceRefs\[0\] must be a relative project path/);

    const urlEvidenceRefOut = path.join(tempDir, "url-ref-react-native-task-evidence.json");
    const urlEvidenceRef = JSON.parse(JSON.stringify(readyEvidence));
    urlEvidenceRef.tasks[firstReactNativeTaskId].evidenceRefs = ["https://example.com/rn-migration-evidence.md"];
    fs.writeFileSync(urlEvidenceRefOut, JSON.stringify(urlEvidenceRef, null, 2), "utf-8");
    const urlEvidenceRefJson = run(["materials", "examples/react-native-bridge", "--json", "--react-native-task-evidence", urlEvidenceRefOut]);
    assert.equal(urlEvidenceRefJson.status, 1);
    expectJsonError(urlEvidenceRefJson, "invalid_config", /evidenceRefs\[0\] must be a relative project path/);

    const blankReviewerEvidenceOut = path.join(tempDir, "blank-reviewer-react-native-task-evidence.json");
    const blankReviewerEvidence = JSON.parse(JSON.stringify(readyEvidence));
    blankReviewerEvidence.tasks[firstReactNativeTaskId].reviewer = " ";
    fs.writeFileSync(blankReviewerEvidenceOut, JSON.stringify(blankReviewerEvidence, null, 2), "utf-8");
    const blankReviewerEvidenceJson = run(["materials", "examples/react-native-bridge", "--json", "--react-native-task-evidence", blankReviewerEvidenceOut, "--fail-on-react-native-task-evidence-gaps"]);
    assert.equal(blankReviewerEvidenceJson.status, 2);
    const blankReviewerEvidencePayload = JSON.parse(blankReviewerEvidenceJson.stdout);
    assert.equal(blankReviewerEvidencePayload.summary.reactNativeEvidenceClosedTaskCount, REACT_NATIVE_ONE_TASK_GAP_COUNT);
    assert.equal(blankReviewerEvidencePayload.summary.reactNativeEvidenceOpenTaskCount, 1);
    assert.equal(blankReviewerEvidencePayload.reactNativeTaskEvidenceGate.failedTaskCount, 1);
    assert.deepEqual(blankReviewerEvidencePayload.reactNativeTaskEvidenceGate.openTaskIds, [firstReactNativeTaskId]);

    const partialEvidence = {
      schemaVersion: "react-native-task-evidence.v1",
      projectPath: taskEvidenceTemplate.projectPath,
      tasks: {
        [firstReactNativeTaskId]: {
          status: "done",
          result: "passed",
          reviewer: "rn-qa-lead",
          evidenceRefs: ["docs/rn-migration-evidence.md:10"],
          notes: "first RN migration task closed"
        },
        [secondReactNativeTaskId]: {
          status: "blocked",
          result: "blocked",
          reviewer: "rn-qa-lead",
          evidenceRefs: ["docs/rn-migration-evidence.md:11"],
          notes: "blocked by missing native callback"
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
    const partialEvidenceOut = path.join(tempDir, "partial-react-native-task-evidence.json");
    fs.writeFileSync(partialEvidenceOut, JSON.stringify(partialEvidence, null, 2), "utf-8");
    const partialEvidenceJson = run(["materials", "examples/react-native-bridge", "--json", "--react-native-task-evidence", partialEvidenceOut]);
    assert.equal(partialEvidenceJson.status, 0, partialEvidenceJson.stderr);
    const partialEvidencePayload = JSON.parse(partialEvidenceJson.stdout);
    assert.equal(partialEvidencePayload.summary.reactNativeEvidenceClosedTaskCount, 1);
    assert.equal(partialEvidencePayload.summary.reactNativeEvidenceOpenTaskCount, REACT_NATIVE_ONE_TASK_GAP_COUNT);
    assert.equal(partialEvidencePayload.summary.reactNativeMissingTaskEvidenceCount, 1);
    assert.equal(partialEvidencePayload.summary.reactNativeEvidenceBlockedTaskCount, 1);
    assert.equal(partialEvidencePayload.summary.reactNativeStaleTaskEvidenceMappingCount, 1);
    assert.ok(partialEvidencePayload.reactNativeTaskEvidenceReadinessItems.some((item) => item.type === "blocked_task_evidence" && item.taskId === secondReactNativeTaskId));
    assert.ok(partialEvidencePayload.reactNativeTaskEvidenceReadinessItems.some((item) => item.type === "stale_task_evidence_mapping" && item.taskId === "rn-bridge:stale:evidence"));
    const partialEvidenceGate = run(["materials", "examples/react-native-bridge", "--json", "--react-native-task-evidence", partialEvidenceOut, "--fail-on-react-native-task-evidence-gaps"]);
    assert.equal(partialEvidenceGate.status, 2);
    const partialEvidenceGatePayload = JSON.parse(partialEvidenceGate.stdout);
    assert.equal(partialEvidenceGatePayload.reactNativeTaskEvidenceGate.openTaskIds.length, REACT_NATIVE_ONE_TASK_GAP_COUNT);
    assert.equal(partialEvidenceGatePayload.reactNativeTaskEvidenceGate.missingTaskEvidenceIds.length, 1);
    assert.deepEqual(partialEvidenceGatePayload.reactNativeTaskEvidenceGate.placeholderTaskIds, []);
    assert.deepEqual(partialEvidenceGatePayload.reactNativeTaskEvidenceGate.blockedTaskIds, [secondReactNativeTaskId]);
    assert.deepEqual(partialEvidenceGatePayload.reactNativeTaskEvidenceGate.staleTaskIds, ["rn-bridge:stale:evidence"]);

    const evidenceRowsOut = path.join(tempDir, "react-native-tasks-with-evidence.jsonl");
    const evidenceRowsResult = run(["materials", "examples/react-native-bridge", "--format", "react-native-tasks-jsonl", "--react-native-task-evidence", partialEvidenceOut, "--out", evidenceRowsOut]);
    assert.equal(evidenceRowsResult.status, 0, evidenceRowsResult.stderr);
    const evidenceRows = fs.readFileSync(evidenceRowsOut, "utf-8").trim().split(/\r?\n/).map((line) => JSON.parse(line));
    assert.ok(evidenceRows.some((row) => row.taskEvidenceReviewer === "rn-qa-lead" && row.taskClosureReady === true && row.evidenceGateEnabled === false));
    assert.ok(evidenceRows.some((row) => row.taskEvidenceBlocked === true && row.evidenceReadinessType === "blocked_task_evidence"));
    assert.ok(evidenceRows.some((row) => row.evidenceReadinessType === "missing_task_evidence"));

    const evidenceReadinessJsonlOut = path.join(tempDir, "react-native-task-evidence-readiness.jsonl");
    const evidenceReadinessJsonl = run(["materials", "examples/react-native-bridge", "--format", "react-native-task-evidence-readiness-jsonl", "--react-native-task-evidence", partialEvidenceOut, "--out", evidenceReadinessJsonlOut]);
    assert.equal(evidenceReadinessJsonl.status, 0, evidenceReadinessJsonl.stderr);
    assert.equal(evidenceReadinessJsonl.stdout, "");
    const evidenceReadinessRows = fs.readFileSync(evidenceReadinessJsonlOut, "utf-8").trim().split(/\r?\n/).map((line) => JSON.parse(line));
    assert.equal(evidenceReadinessRows.length, REACT_NATIVE_TASK_COUNT);
    assert.ok(evidenceReadinessRows.every((row) => row.recordType === "react_native_task_evidence_readiness_item" && row.schemaVersion === "react-native-task-evidence-readiness.v1"));
    assert.ok(evidenceReadinessRows.every((row) => row.offline === true && row.authRequired === false && row.writeback === false));
    assert.ok(evidenceReadinessRows.some((row) => row.type === "blocked_task_evidence" && row.taskId === secondReactNativeTaskId && row.evidenceBlocked === true));
    assert.ok(evidenceReadinessRows.some((row) => row.type === "stale_task_evidence_mapping" && row.taskId === "rn-bridge:stale:evidence" && row.reviewer === "old-rn-qa"));

    const evidenceReadinessCsvOut = path.join(tempDir, "react-native-task-evidence-readiness.csv");
    const evidenceReadinessCsv = run(["materials", "examples/react-native-bridge", "--format", "react-native-task-evidence-readiness-csv", "--react-native-task-evidence", partialEvidenceOut, "--out", evidenceReadinessCsvOut]);
    assert.equal(evidenceReadinessCsv.status, 0, evidenceReadinessCsv.stderr);
    assert.equal(evidenceReadinessCsv.stdout, "");
    const evidenceReadinessCsvContent = fs.readFileSync(evidenceReadinessCsvOut, "utf-8");
    assert.ok(evidenceReadinessCsvContent.startsWith("recordType,schemaVersion,generatedAt,tool,version,projectPath,taskEvidencePath,offline,authRequired,writeback,"));
    assert.match(evidenceReadinessCsvContent, /react_native_task_evidence_readiness_item/);
    assert.match(evidenceReadinessCsvContent, /stale_task_evidence_mapping/);
    assert.match(evidenceReadinessCsvContent, /blocked_task_evidence/);

    const missingReadinessGate = run(["materials", "examples/react-native-bridge", "--json", "--fail-on-react-native-task-readiness-gaps"]);
    assert.equal(missingReadinessGate.status, 2);
    const missingReadinessGatePayload = JSON.parse(missingReadinessGate.stdout);
    assert.equal(missingReadinessGatePayload.reactNativeTaskReadinessGate.ok, false);
    assert.equal(missingReadinessGatePayload.reactNativeTaskReadinessGate.missingTaskOwnersPath, true);
    assert.equal(missingReadinessGatePayload.reactNativeTaskReadinessGate.missingTaskEvidencePath, true);
    assert.equal(missingReadinessGatePayload.reactNativeTaskReadinessGate.failedTaskCount, REACT_NATIVE_TASK_COUNT);
    assert.equal(missingReadinessGatePayload.reactNativeTaskReadinessGate.ownerAndEvidenceGapTaskCount, REACT_NATIVE_TASK_COUNT);

    const readyReadinessOut = path.join(tempDir, "react-native-task-readiness-ready.jsonl");
    const readyReadiness = run(["materials", "examples/react-native-bridge", "--format", "react-native-task-readiness-jsonl", "--react-native-task-owners", readyOwnersOut, "--react-native-task-evidence", readyEvidenceOut, "--out", readyReadinessOut]);
    assert.equal(readyReadiness.status, 0, readyReadiness.stderr);
    const readyReadinessRows = fs.readFileSync(readyReadinessOut, "utf-8").trim().split(/\r?\n/).map((line) => JSON.parse(line));
    assert.equal(readyReadinessRows.length, REACT_NATIVE_TASK_COUNT);
    assert.ok(readyReadinessRows.every((row) => row.readyForMigrationReview === true && row.readinessState === "ready_for_migration_review"));
    assert.ok(readyReadinessRows.every((row) => row.nextAction.includes("人工 RN 迁移复核")));

    const readyReadinessGate = run(["materials", "examples/react-native-bridge", "--json", "--react-native-task-owners", readyOwnersOut, "--react-native-task-evidence", readyEvidenceOut, "--fail-on-react-native-task-readiness-gaps"]);
    assert.equal(readyReadinessGate.status, 0, readyReadinessGate.stderr);
    const readyReadinessGatePayload = JSON.parse(readyReadinessGate.stdout);
    assert.equal(readyReadinessGatePayload.reactNativeTaskReadinessGate.ok, true);
    assert.equal(readyReadinessGatePayload.reactNativeTaskReadinessGate.readyTaskCount, REACT_NATIVE_TASK_COUNT);
    assert.equal(readyReadinessGatePayload.reactNativeTaskReadinessGate.readyTaskIds.length, REACT_NATIVE_TASK_COUNT);
    assert.equal(readyReadinessGatePayload.reactNativeTaskReadinessGate.failedTaskCount, 0);
    assert.deepEqual(readyReadinessGatePayload.reactNativeTaskReadinessGate.failedTaskIds, []);
    assert.equal(readyReadinessGatePayload.summary.reactNativeTaskReadinessGateOk, true);

    const missingTeamReadinessGate = run(["materials", "examples/react-native-bridge", "--json", "--react-native-task-owners", missingTeamOwnersOut, "--react-native-task-evidence", readyEvidenceOut, "--fail-on-react-native-task-readiness-gaps"]);
    assert.equal(missingTeamReadinessGate.status, 2);
    const missingTeamReadinessGatePayload = JSON.parse(missingTeamReadinessGate.stdout);
    assert.equal(missingTeamReadinessGatePayload.reactNativeTaskReadinessGate.ok, false);
    assert.equal(missingTeamReadinessGatePayload.reactNativeTaskReadinessGate.readyTaskCount, REACT_NATIVE_ONE_TASK_GAP_COUNT);
    assert.equal(missingTeamReadinessGatePayload.reactNativeTaskReadinessGate.failedTaskCount, 1);
    assert.equal(missingTeamReadinessGatePayload.reactNativeTaskReadinessGate.ownerGapTaskCount, 1);
    assert.deepEqual(missingTeamReadinessGatePayload.reactNativeTaskReadinessGate.ownerGapTaskIds, [missingTeamTaskId]);
    assert.deepEqual(missingTeamReadinessGatePayload.reactNativeTaskReadinessGate.failedTaskIds, [missingTeamTaskId]);

    const partialReadinessOut = path.join(tempDir, "react-native-task-readiness-partial.jsonl");
    const partialReadiness = run(["materials", "examples/react-native-bridge", "--format", "react-native-task-readiness-jsonl", "--react-native-task-owners", partialOwnersOut, "--react-native-task-evidence", partialEvidenceOut, "--out", partialReadinessOut]);
    assert.equal(partialReadiness.status, 0, partialReadiness.stderr);
    const partialReadinessRows = fs.readFileSync(partialReadinessOut, "utf-8").trim().split(/\r?\n/).map((line) => JSON.parse(line));
    assert.ok(partialReadinessRows.some((row) => row.taskOwner === "rn-partial-owner" && row.taskAssignmentReady === true && row.taskClosureReady === true && row.readyForMigrationReview === true && row.readinessState === "ready_for_migration_review"));
    assert.ok(partialReadinessRows.some((row) => row.readinessState === "blocked" && row.blockingReasons.includes("blocked_task_evidence")));
    assert.ok(partialReadinessRows.some((row) => row.readinessState === "owner_and_evidence_gaps" && row.ownerReadinessType === "unassigned_task" && row.evidenceReadinessType === "missing_task_evidence"));

    const partialReadinessCsvOut = path.join(tempDir, "react-native-task-readiness-partial.csv");
    const partialReadinessCsv = run(["materials", "examples/react-native-bridge", "--format", "react-native-task-readiness-csv", "--react-native-task-owners", partialOwnersOut, "--react-native-task-evidence", partialEvidenceOut, "--out", partialReadinessCsvOut]);
    assert.equal(partialReadinessCsv.status, 0, partialReadinessCsv.stderr);
    assert.equal(partialReadinessCsv.stdout, "");
    const partialReadinessCsvContent = fs.readFileSync(partialReadinessCsvOut, "utf-8");
    assert.ok(partialReadinessCsvContent.startsWith("recordType,schemaVersion,generatedAt,tool,version,projectPath,taskOwnersPath,taskEvidencePath,offline,authRequired,writeback,"));
    assert.match(partialReadinessCsvContent, /react_native_task_readiness/);
    assert.match(partialReadinessCsvContent, /ready_for_migration_review/);
    assert.match(partialReadinessCsvContent, /owner_and_evidence_gaps/);

    const partialReadinessGate = run(["materials", "examples/react-native-bridge", "--json", "--react-native-task-owners", partialOwnersOut, "--react-native-task-evidence", partialEvidenceOut, "--fail-on-react-native-task-readiness-gaps"]);
    assert.equal(partialReadinessGate.status, 2);
    const partialReadinessGatePayload = JSON.parse(partialReadinessGate.stdout);
    assert.equal(partialReadinessGatePayload.reactNativeTaskReadinessGate.ok, false);
    assert.equal(partialReadinessGatePayload.reactNativeTaskReadinessGate.readyTaskCount, 1);
    assert.equal(partialReadinessGatePayload.reactNativeTaskReadinessGate.readyTaskIds.length, 1);
    assert.equal(partialReadinessGatePayload.reactNativeTaskReadinessGate.failedTaskCount, REACT_NATIVE_ONE_TASK_GAP_COUNT);
    assert.equal(partialReadinessGatePayload.reactNativeTaskReadinessGate.blockedTaskCount, 1);
    assert.equal(partialReadinessGatePayload.reactNativeTaskReadinessGate.blockedTaskIds.length, 1);
    assert.equal(partialReadinessGatePayload.reactNativeTaskReadinessGate.ownerAndEvidenceGapTaskCount, 1);
    assert.equal(partialReadinessGatePayload.reactNativeTaskReadinessGate.ownerAndEvidenceGapTaskIds.length, 1);
    assert.equal(partialReadinessGatePayload.summary.reactNativeTaskReadinessGateFailedCount, REACT_NATIVE_ONE_TASK_GAP_COUNT);

    const bundleOut = path.join(tempDir, "materials-handoff-bundle");
    const bundle = run(["materials", "examples/react-native-bridge", "--bundle-out", bundleOut]);
    assert.equal(bundle.status, 0, bundle.stderr);
    assert.equal(bundle.stdout, "");
    const expectedBundleFiles = [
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
    for (const fileName of expectedBundleFiles) {
      assert.ok(fs.existsSync(path.join(bundleOut, fileName)), `materials bundle missing ${fileName}`);
    }
    const manifest = JSON.parse(fs.readFileSync(path.join(bundleOut, "materials-bundle-manifest.json"), "utf-8"));
    assert.equal(manifest.recordType, "materials_handoff_bundle");
    assert.equal(manifest.schemaVersion, "materials-bundle.v1");
    assert.equal(manifest.offline, true);
    assert.equal(manifest.authRequired, false);
    assert.equal(manifest.writeback, false);
    assert.equal(manifest.summary.flutterMigrationTaskCount, 0);
    assert.equal(manifest.summary.flutterMigrationGapTaskCount, 0);
    assert.equal(manifest.summary.flutterMigrationReadyTaskCount, 0);
    assert.equal(manifest.summary.flutterChannelContractCount, 0);
    assert.equal(manifest.summary.flutterChannelContractReadyCount, 0);
    assert.equal(manifest.summary.flutterChannelContractGapCount, 0);
    assert.equal(manifest.summary.flutterAssignedTaskCount, 0);
    assert.equal(manifest.summary.flutterUnassignedTaskCount, 0);
    assert.equal(manifest.summary.flutterPlaceholderTaskOwnerCount, 0);
    assert.equal(manifest.summary.flutterStaleTaskOwnerMappingCount, 0);
    assert.equal(manifest.summary.flutterTaskOwnerReadinessItemCount, 0);
    assert.equal(manifest.summary.flutterTaskOwnerGateOk, true);
    assert.equal(manifest.summary.flutterEvidenceClosedTaskCount, 0);
    assert.equal(manifest.summary.flutterEvidenceOpenTaskCount, 0);
    assert.equal(manifest.summary.flutterMissingTaskEvidenceCount, 0);
    assert.equal(manifest.summary.flutterEvidencePlaceholderTaskCount, 0);
    assert.equal(manifest.summary.flutterEvidenceBlockedTaskCount, 0);
    assert.equal(manifest.summary.flutterStaleTaskEvidenceMappingCount, 0);
    assert.equal(manifest.summary.flutterTaskEvidenceReadinessItemCount, 0);
    assert.equal(manifest.summary.flutterTaskEvidenceGateOk, true);
    assert.equal(manifest.summary.flutterTaskReadinessReadyCount, 0);
    assert.equal(manifest.summary.flutterTaskReadinessBlockedCount, 0);
    assert.equal(manifest.summary.flutterTaskReadinessGateOk, true);
    assert.equal(manifest.summary.reactNativeMigrationTaskCount, 3);
    assert.equal(manifest.summary.reactNativeAssignedTaskCount, 0);
    assert.equal(manifest.summary.reactNativeUnassignedTaskCount, 0);
    assert.equal(manifest.summary.reactNativeTaskOwnerReadinessItemCount, 0);
    assert.equal(manifest.summary.reactNativeTaskOwnerGateOk, true);
    assert.equal(manifest.summary.reactNativeTaskEvidenceReadinessItemCount, 0);
    assert.equal(manifest.summary.reactNativeTaskEvidenceGateOk, true);
    assert.equal(manifest.summary.reactNativeTaskReadinessReadyCount, 0);
    assert.equal(manifest.summary.reactNativeTaskReadinessBlockedCount, 0);
    assert.equal(manifest.summary.reactNativeTaskReadinessGateOk, true);
    assert.equal(manifest.summary.devecoBuildLogTaskCount, 0);
    assert.equal(manifest.summary.devecoBuildLogOwnerWorkloadCount, 0);
    assert.equal(manifest.summary.devecoBuildLogTaskEvidenceReadinessItemCount, 0);
    assert.equal(manifest.summary.devecoBuildLogTaskReadinessReadyCount, 0);
    assert.equal(manifest.summary.reactNativeMigrationGapTaskCount, 2);
    assert.equal(manifest.summary.reactNativeMigrationReadyTaskCount, 1);
    assert.equal(manifest.summary.sdkOperationalChecklistCount, 0);
    assert.equal(manifest.summary.sdkRuntimeSignalCount, 0);
    assert.equal(manifest.summary.sdkRuntimeValidationIssueCount, 0);
    assert.equal(manifest.summary.sdkRuntimeValidationReadyCount, 0);
    assert.equal(manifest.summary.androidValidationTaskCount, 0);
    assert.equal(manifest.summary.arktsPermissionGapCount, 0);
    assert.equal(manifest.summary.arktsPermissionGapOwnerReadinessItemCount, 0);
    assert.equal(manifest.summary.arktsPermissionGapOwnerGateOk, true);
    assert.equal(manifest.summary.arktsPermissionGapEvidenceReadinessItemCount, 0);
    assert.equal(manifest.summary.arktsPermissionGapEvidenceGateOk, true);
    assert.equal(manifest.files.length, expectedBundleFiles.length);
    assert.ok(manifest.files.some((file) => file.fileName === "flutter-migration-tasks.jsonl" && file.recordCount === 0));
    assert.ok(manifest.files.some((file) => file.fileName === "flutter-migration-tasks.csv" && file.recordCount === 0));
    assert.ok(manifest.files.some((file) => file.fileName === "flutter-channel-contracts.jsonl" && file.recordCount === 0));
    assert.ok(manifest.files.some((file) => file.fileName === "flutter-channel-contracts.csv" && file.recordCount === 0));
    assert.ok(manifest.files.some((file) => file.fileName === "flutter-api-surface-review-readiness.jsonl" && file.recordCount === 0));
    assert.ok(manifest.files.some((file) => file.fileName === "flutter-api-surface-review-readiness.csv" && file.recordCount === 0));
    assert.ok(manifest.files.some((file) => file.fileName === "flutter-task-owner-readiness.jsonl" && file.recordCount === 0));
    assert.ok(manifest.files.some((file) => file.fileName === "flutter-task-owner-readiness.csv" && file.recordCount === 0));
    assert.ok(manifest.files.some((file) => file.fileName === "flutter-task-evidence-readiness.jsonl" && file.recordCount === 0));
    assert.ok(manifest.files.some((file) => file.fileName === "flutter-task-evidence-readiness.csv" && file.recordCount === 0));
    assert.ok(manifest.files.some((file) => file.fileName === "flutter-task-readiness.jsonl" && file.recordCount === 0));
    assert.ok(manifest.files.some((file) => file.fileName === "flutter-task-readiness.csv" && file.recordCount === 0));
    assert.ok(manifest.files.some((file) => file.fileName === "arkts-permission-gaps.jsonl" && file.recordCount === 0));
    assert.ok(manifest.files.some((file) => file.fileName === "arkts-permission-gaps.csv" && file.recordCount === 0));
    assert.ok(manifest.files.some((file) => file.fileName === "arkts-permission-gap-owner-readiness.jsonl" && file.recordCount === 0));
    assert.ok(manifest.files.some((file) => file.fileName === "arkts-permission-gap-owner-readiness.csv" && file.recordCount === 0));
    assert.ok(manifest.files.some((file) => file.fileName === "arkts-permission-gap-evidence-readiness.jsonl" && file.recordCount === 0));
    assert.ok(manifest.files.some((file) => file.fileName === "arkts-permission-gap-evidence-readiness.csv" && file.recordCount === 0));
    assert.ok(manifest.files.some((file) => file.fileName === "react-native-migration-tasks.jsonl" && file.recordCount === 3));
    assert.ok(manifest.files.some((file) => file.fileName === "react-native-task-owner-readiness.jsonl" && file.recordCount === 0));
    assert.ok(manifest.files.some((file) => file.fileName === "react-native-task-evidence-readiness.jsonl" && file.recordCount === 0));
    assert.ok(manifest.files.some((file) => file.fileName === "react-native-task-readiness.jsonl" && file.recordCount === REACT_NATIVE_TASK_COUNT));
    assert.equal(manifest.gates.flutterTaskOwner.enabled, false);
    assert.equal(manifest.gates.flutterTaskOwner.scope, "flutter_task_owner_readiness");
    assert.deepEqual(manifest.gates.flutterTaskOwner.unassignedTaskIds, []);
    assert.deepEqual(manifest.gates.flutterTaskOwner.placeholderTaskIds, []);
    assert.deepEqual(manifest.gates.flutterTaskOwner.staleTaskIds, []);
    assert.deepEqual(manifest.gates.flutterTaskOwner.failedTaskIds, []);
    assert.equal(manifest.gates.flutterTaskEvidence.enabled, false);
    assert.equal(manifest.gates.flutterTaskEvidence.scope, "flutter_task_evidence_closure");
    assert.deepEqual(manifest.gates.flutterTaskEvidence.openTaskIds, []);
    assert.deepEqual(manifest.gates.flutterTaskEvidence.missingTaskEvidenceIds, []);
    assert.deepEqual(manifest.gates.flutterTaskEvidence.placeholderTaskIds, []);
    assert.deepEqual(manifest.gates.flutterTaskEvidence.blockedTaskIds, []);
    assert.deepEqual(manifest.gates.flutterTaskEvidence.staleTaskIds, []);
    assert.deepEqual(manifest.gates.flutterTaskEvidence.failedTaskIds, []);
    assert.equal(manifest.gates.flutterTaskReadiness.enabled, false);
    assert.equal(manifest.gates.flutterTaskReadiness.scope, "flutter_task_migration_readiness");
    assert.deepEqual(manifest.gates.flutterTaskReadiness.readyTaskIds, []);
    assert.deepEqual(manifest.gates.flutterTaskReadiness.blockedTaskIds, []);
    assert.deepEqual(manifest.gates.flutterTaskReadiness.ownerGapTaskIds, []);
    assert.deepEqual(manifest.gates.flutterTaskReadiness.evidenceGapTaskIds, []);
    assert.deepEqual(manifest.gates.flutterTaskReadiness.ownerAndEvidenceGapTaskIds, []);
    assert.deepEqual(manifest.gates.flutterTaskReadiness.failedTaskIds, []);
    assert.equal(manifest.gates.reactNativeTaskOwner.enabled, false);
    assert.equal(manifest.gates.reactNativeTaskOwner.scope, "react_native_task_owner_readiness");
    assert.deepEqual(manifest.gates.reactNativeTaskOwner.unassignedTaskIds, []);
    assert.deepEqual(manifest.gates.reactNativeTaskOwner.placeholderTaskIds, []);
    assert.deepEqual(manifest.gates.reactNativeTaskOwner.staleTaskIds, []);
    assert.equal(manifest.gates.reactNativeTaskEvidence.enabled, false);
    assert.equal(manifest.gates.reactNativeTaskEvidence.scope, "react_native_task_evidence_closure");
    assert.deepEqual(manifest.gates.reactNativeTaskEvidence.openTaskIds, []);
    assert.deepEqual(manifest.gates.reactNativeTaskEvidence.missingTaskEvidenceIds, []);
    assert.deepEqual(manifest.gates.reactNativeTaskEvidence.placeholderTaskIds, []);
    assert.deepEqual(manifest.gates.reactNativeTaskEvidence.blockedTaskIds, []);
    assert.deepEqual(manifest.gates.reactNativeTaskEvidence.staleTaskIds, []);
    assert.equal(manifest.gates.reactNativeTaskReadiness.enabled, false);
    assert.equal(manifest.gates.reactNativeTaskReadiness.scope, "react_native_task_migration_readiness");
    assert.deepEqual(manifest.gates.reactNativeTaskReadiness.readyTaskIds, []);
    assert.deepEqual(manifest.gates.reactNativeTaskReadiness.blockedTaskIds, []);
    assert.deepEqual(manifest.gates.reactNativeTaskReadiness.ownerGapTaskIds, []);
    assert.deepEqual(manifest.gates.reactNativeTaskReadiness.evidenceGapTaskIds, []);
    assert.deepEqual(manifest.gates.reactNativeTaskReadiness.ownerAndEvidenceGapTaskIds, []);
    assert.equal(manifest.gates.arktsPermissionGapOwner.enabled, false);
    assert.equal(manifest.gates.arktsPermissionGapOwner.scope, "arkts_permission_gap_owner_readiness");
    assert.deepEqual(manifest.gates.arktsPermissionGapOwner.unassignedGapIds, []);
    assert.deepEqual(manifest.gates.arktsPermissionGapOwner.placeholderGapIds, []);
    assert.deepEqual(manifest.gates.arktsPermissionGapOwner.staleGapIds, []);
    assert.deepEqual(manifest.gates.arktsPermissionGapOwner.failedGapIds, []);
    assert.equal(manifest.gates.arktsPermissionGapEvidence.enabled, false);
    assert.equal(manifest.gates.arktsPermissionGapEvidence.scope, "arkts_permission_gap_evidence_closure");
    assert.deepEqual(manifest.gates.arktsPermissionGapEvidence.openGapIds, []);
    assert.deepEqual(manifest.gates.arktsPermissionGapEvidence.missingGapEvidenceIds, []);
    assert.deepEqual(manifest.gates.arktsPermissionGapEvidence.placeholderGapIds, []);
    assert.deepEqual(manifest.gates.arktsPermissionGapEvidence.blockedGapIds, []);
    assert.deepEqual(manifest.gates.arktsPermissionGapEvidence.staleGapIds, []);
    assert.deepEqual(manifest.gates.arktsPermissionGapEvidence.failedGapIds, []);
    assert.ok(manifest.files.some((file) => file.fileName === "deveco-build-log-tasks.jsonl" && file.recordCount === 0));
    assert.ok(manifest.files.some((file) => file.fileName === "deveco-build-log-owner-workload.jsonl" && file.recordCount === 0));
    assert.ok(manifest.files.some((file) => file.fileName === "deveco-build-log-task-owner-readiness.jsonl" && file.recordCount === 0));
    assert.ok(manifest.files.some((file) => file.fileName === "deveco-build-log-task-evidence-readiness.jsonl" && file.recordCount === 0));
    assert.ok(manifest.files.some((file) => file.fileName === "deveco-build-log-task-readiness.jsonl" && file.recordCount === 0));
    assert.deepEqual(manifest.gates.devecoBuildLogTaskOwner.unassignedTaskIds, []);
    assert.deepEqual(manifest.gates.devecoBuildLogTaskOwner.placeholderTaskIds, []);
    assert.deepEqual(manifest.gates.devecoBuildLogTaskOwner.staleTaskIds, []);
    assert.deepEqual(manifest.gates.devecoBuildLogTaskEvidence.openTaskIds, []);
    assert.deepEqual(manifest.gates.devecoBuildLogTaskEvidence.missingTaskEvidenceIds, []);
    assert.deepEqual(manifest.gates.devecoBuildLogTaskEvidence.placeholderTaskIds, []);
    assert.deepEqual(manifest.gates.devecoBuildLogTaskEvidence.blockedTaskIds, []);
    assert.deepEqual(manifest.gates.devecoBuildLogTaskEvidence.staleTaskIds, []);
    assert.equal(manifest.gates.devecoBuildLogTaskReadiness.enabled, false);
    assert.equal(manifest.gates.devecoBuildLogTaskReadiness.scope, "deveco_build_log_task_repair_readiness");
    assert.deepEqual(manifest.gates.devecoBuildLogTaskReadiness.readyTaskIds, []);
    assert.deepEqual(manifest.gates.devecoBuildLogTaskReadiness.blockedTaskIds, []);
    assert.deepEqual(manifest.gates.devecoBuildLogTaskReadiness.ownerGapTaskIds, []);
    assert.deepEqual(manifest.gates.devecoBuildLogTaskReadiness.evidenceGapTaskIds, []);
    assert.deepEqual(manifest.gates.devecoBuildLogTaskReadiness.triageDependencyGapTaskIds, []);
    assert.deepEqual(manifest.gates.devecoBuildLogTaskReadiness.triageDependencyBlockerTaskIds, []);
    assert.deepEqual(manifest.gates.devecoBuildLogTaskReadiness.ownerAndEvidenceGapTaskIds, []);
    assert.ok(manifest.files.some((file) => file.fileName === "android-validation-tasks.jsonl" && file.recordCount === 0));
    assert.ok(manifest.files.some((file) => file.fileName === "android-validation-task-readiness.jsonl" && file.recordCount === 0));
    assert.deepEqual(manifest.gates.androidValidationTaskReadiness.readyTaskIds, []);
    assert.deepEqual(manifest.gates.androidValidationTaskReadiness.blockedTaskIds, []);
    assert.deepEqual(manifest.gates.androidValidationTaskReadiness.ownerGapTaskIds, []);
    assert.deepEqual(manifest.gates.androidValidationTaskReadiness.evidenceGapTaskIds, []);
    assert.deepEqual(manifest.gates.androidValidationTaskReadiness.ownerAndEvidenceGapTaskIds, []);
    assert.deepEqual(manifest.gates.androidValidationTaskOwner.unassignedTaskIds, []);
    assert.deepEqual(manifest.gates.androidValidationTaskOwner.placeholderTaskIds, []);
    assert.deepEqual(manifest.gates.androidValidationTaskOwner.staleTaskIds, []);
    assert.deepEqual(manifest.gates.androidValidationTaskEvidence.openTaskIds, []);
    assert.deepEqual(manifest.gates.androidValidationTaskEvidence.missingTaskEvidenceIds, []);
    assert.deepEqual(manifest.gates.androidValidationTaskEvidence.placeholderTaskIds, []);
    assert.deepEqual(manifest.gates.androidValidationTaskEvidence.blockedTaskIds, []);
    assert.deepEqual(manifest.gates.androidValidationTaskEvidence.staleTaskIds, []);
    assert.ok(manifest.files.some((file) => file.fileName === "android-validation-task-owner-readiness.jsonl" && file.recordCount === 0));
    assert.ok(manifest.files.some((file) => file.fileName === "android-validation-task-evidence-readiness.jsonl" && file.recordCount === 0));
    assert.ok(manifest.files.every((file) => fs.existsSync(file.path)));
    assert.ok(manifest.limits.some((limit) => limit.includes("does not upload")));

    const bundleRepeat = run(["materials", "examples/react-native-bridge", "--bundle-out", bundleOut, "--json"]);
    assert.equal(bundleRepeat.status, 1);
    expectJsonError(bundleRepeat, "cli_error", /refusing to overwrite existing bundle files without --force/);

    const bundleForce = run(["materials", "examples/react-native-bridge", "--bundle-out", bundleOut, "--force"]);
    assert.equal(bundleForce.status, 0, bundleForce.stderr);
    assert.equal(bundleForce.stdout, "");

    const dirtyBundleOut = path.join(tempDir, "materials-dirty-bundle");
    fs.mkdirSync(dirtyBundleOut, { recursive: true });
    fs.writeFileSync(path.join(dirtyBundleOut, "keep.txt"), "do not mix with generated bundle", "utf-8");
    const dirtyBundle = run(["materials", "examples/react-native-bridge", "--bundle-out", dirtyBundleOut, "--force", "--json"]);
    assert.equal(dirtyBundle.status, 1);
    expectJsonError(dirtyBundle, "cli_error", /unrelated files: keep\.txt/);

    const bundleConflict = run(["materials", "examples/react-native-bridge", "--bundle-out", bundleOut, "--out", csvOut, "--json"]);
    assert.equal(bundleConflict.status, 1);
    expectJsonError(bundleConflict, "cli_error", /materials --bundle-out cannot be used with --out/);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("scan ArkTS project detects sensitive API inventory without user-filled project profile", () => {
  const result = run(["scan", "examples/harmonyos-arkts-api", "--json"]);
  assert.equal(result.status, 0, result.stderr);
  const report = JSON.parse(result.stdout);
  assert.ok(report.scan.stacks.includes("HarmonyOS"));
  assert.ok(report.scan.detectedFiles.includes("oh-package.json5"));

  const usages = report.scan.arktsApiUsages || [];
  const capabilities = new Set(usages.map((item) => item.capability));
  ["WebView", "地图定位", "相册/相机", "录音/麦克风", "网络请求", "蓝牙/BLE/NFC/扫码", "文件访问", "推送", "IAP/订阅", "账号登录"].forEach((capability) => {
    assert.ok(capabilities.has(capability), `missing ArkTS capability: ${capability}`);
    assert.ok(report.scan.capabilities.includes(capability), `missing scan capability: ${capability}`);
  });
  assert.ok(usages.some((item) => item.apiKind === "import" && item.module === "@ohos.web.webview"));
  assert.ok(usages.some((item) => item.apiKind === "import" && item.module === "@ohos.multimedia.audio"));
  assert.ok(usages.some((item) => item.apiKind === "import" && item.module === "@kit.AccountKit"));
  assert.ok(usages.some((item) => item.apiKind === "import" && item.module === "@ohos.bluetooth.ble"));
  assert.ok(usages.some((item) => item.apiKind === "import" && item.module === "@ohos.nfc.tag"));
  assert.ok(usages.some((item) => item.apiKind === "import" && item.module === "@kit.ScanKit"));
  assert.ok(usages.some((item) => item.apiKind === "call" && item.excerpt.includes("getCurrentLocation")));
  assert.ok(usages.some((item) => item.apiKind === "call" && item.excerpt.includes("getAudioManager")));
  assert.ok(usages.some((item) => item.apiKind === "call" && item.symbol === "ble.startBLEScan"));
  assert.ok(usages.some((item) => item.apiKind === "call" && item.symbol === "nfc.getNfcTagInfo"));
  assert.ok(usages.some((item) => item.apiKind === "call" && item.symbol === "scanBarcode"));
  assert.ok(usages.some((item) => item.apiKind === "call" && item.excerpt.includes("createPurchase")));
  assert.ok(report.scan.iapValidationSignals.some((item) => {
    return item.sourceLanguage === "arkts" &&
      item.signal === "iap_purchase_request" &&
      item.excerpt.includes("createPurchase");
  }));
  const arktsIapIssue = report.scan.iapValidationIssues.find((issue) => {
    return issue.sourceLanguage === "arkts" &&
      issue.arktsApiUsage &&
      issue.arktsApiUsage.symbol === "iap.createPurchase";
  });
  assert.ok(arktsIapIssue);
  assert.ok(arktsIapIssue.presentSignals.includes("iap_sdk_runtime"));
  assert.ok(arktsIapIssue.presentSignals.includes("iap_purchase_request"));
  assert.ok(arktsIapIssue.requiredSignals.includes("purchase_result_handling"));
  assert.ok(arktsIapIssue.requiredSignals.includes("purchase_finalization"));
  assert.ok(arktsIapIssue.requiredSignals.includes("server_verification"));
  assert.ok(arktsIapIssue.requiredSignals.includes("iap_matrix_test_evidence"));
  assert.ok(usages.some((item) => item.category === "account_auth" && item.excerpt.includes("HuaweiIDProvider")));
  assert.ok(report.scan.androidWebViewSignals.some((item) => {
    return item.kind === "arkts_api" &&
      item.sourceLanguage === "arkts" &&
      item.details &&
      item.details.arktsApiUsage &&
      item.details.arktsApiUsage.symbol === "Web";
  }));
  assert.ok(report.scan.webViewValidationIssues.some((issue) => {
    return issue.sourceLanguage === "arkts" &&
      issue.arktsApiUsage &&
      issue.arktsApiUsage.symbol === "Web" &&
      issue.requiredSignals.includes("navigation_allowlist") &&
      issue.requiredSignals.includes("jsbridge_input_validation") &&
      issue.requiredSignals.includes("webview_security_hardening");
  }));
  assert.ok(report.scan.androidLocationSignals.some((item) => {
    return item.kind === "arkts_api" &&
      item.sourceLanguage === "arkts" &&
      item.details &&
      item.details.arktsApiUsage &&
      item.details.arktsApiUsage.symbol === "geoLocationManager.getCurrentLocation" &&
      item.migrationRisk === "arkts_location_api";
  }));
  assert.ok(report.scan.locationValidationIssues.some((issue) => {
    return issue.sourceLanguage === "arkts" &&
      issue.arktsApiUsage &&
      issue.arktsApiUsage.symbol === "geoLocationManager.getCurrentLocation" &&
      issue.requiredSignals.includes("permission_state_handling") &&
      issue.requiredSignals.includes("precision_fallback_handling") &&
      issue.requiredSignals.includes("provider_gms_fallback") &&
      issue.requiredSignals.includes("location_result_error_handling") &&
      issue.requiredSignals.includes("update_lifecycle_cleanup") &&
      issue.requiredSignals.includes("battery_frequency_governance") &&
      issue.requiredSignals.includes("location_matrix_test_evidence") &&
      issue.evidence &&
      issue.evidence.excerpt.includes("getCurrentLocation");
  }));
  assert.ok(usages.some((item) => item.category === "push" && item.module === "@ohos.notificationManager"));
  assert.ok(report.scan.androidNotificationSignals.some((item) => {
    return item.kind === "arkts_api" &&
      item.sourceLanguage === "arkts" &&
      item.name.includes("notificationManager") &&
      item.migrationRisk === "arkts_notification_api";
  }));
  assert.ok(report.scan.androidNotificationSignals.some((item) => {
    return item.kind === "arkts_api" &&
      item.sourceLanguage === "arkts" &&
      item.details &&
      item.details.arktsApiUsage &&
      item.details.arktsApiUsage.symbol.includes("notificationManager.");
  }));
  assert.ok(report.scan.notificationPushValidationSignals.some((item) => {
    return item.sourceLanguage === "arkts" &&
      item.signal === "notification_permission_state_handling" &&
      item.excerpt.includes("requestEnableNotification");
  }));
  assert.ok(report.scan.notificationPushValidationIssues.some((issue) => {
    return issue.sourceLanguage === "arkts" &&
      issue.arktsApiUsage &&
      issue.arktsApiUsage.symbol.includes("notificationManager.") &&
      issue.presentSignals.includes("notification_permission_state_handling") &&
      issue.requiredSignals.includes("notification_display") &&
      issue.requiredSignals.includes("notification_click") &&
      issue.requiredSignals.includes("notification_push_matrix_evidence");
  }));
  assert.ok(report.scan.accountAuthValidationSignals.some((item) => {
    return item.sourceLanguage === "arkts" &&
      item.signal === "account_sdk_runtime" &&
      item.excerpt.includes("HuaweiIDProvider");
  }));
  assert.equal(report.scan.accountAuthValidationIssues.length, 1);
  assert.ok(report.scan.accountAuthValidationIssues.some((issue) => {
    return issue.sourceLanguage === "arkts" &&
      issue.arktsApiUsage &&
      issue.arktsApiUsage.module === "@kit.AccountKit" &&
      issue.presentSignals.includes("account_sdk_runtime") &&
      issue.requiredSignals.includes("backend_verification") &&
      issue.requiredSignals.includes("sign_out") &&
      issue.requiredSignals.includes("revoke_access");
  }));
  assert.ok(usages.some((item) => item.category === "file" && item.module === "@ohos.file.fs"));
  assert.ok(usages.some((item) => item.category === "file" && item.apiKind === "call" && item.symbol === "fs.openSync"));
  assert.ok(usages.some((item) => item.category === "media" && item.module === "@ohos.file.photoAccessHelper"));
  assert.ok(usages.some((item) => item.category === "media" && item.apiKind === "call" && item.symbol === "photoAccessHelper.getPhotoAccessHelper"));
  assert.ok(report.scan.androidStorageSignals.some((item) => {
    return item.kind === "arkts_api" &&
      item.sourceLanguage === "arkts" &&
      item.details &&
      item.details.arktsApiUsage &&
      item.details.arktsApiUsage.module === "@ohos.file.fs";
  }));
  assert.ok(report.scan.androidStorageSignals.some((item) => {
    return item.kind === "arkts_api" &&
      item.sourceLanguage === "arkts" &&
      item.details &&
      item.details.arktsApiUsage &&
      item.details.arktsApiUsage.symbol === "fs.openSync";
  }));
  assert.ok(report.scan.storageFileValidationIssues.some((issue) => {
    return issue.sourceLanguage === "arkts" &&
      issue.arktsApiUsage &&
      issue.arktsApiUsage.symbol === "fs.openSync" &&
      issue.presentSignals.includes("content_uri_stream_handling") &&
      issue.presentSignals.includes("app_private_storage_destination") &&
      issue.requiredSignals.includes("mime_size_validation") &&
      issue.requiredSignals.includes("import_export_error_recovery") &&
      issue.evidence &&
      issue.evidence.excerpt.includes("fs.openSync");
  }));
  assert.ok(report.scan.androidMediaSignals.some((item) => {
    return item.kind === "arkts_api" &&
      item.sourceLanguage === "arkts" &&
      item.migrationRisk === "arkts_media_picker_api" &&
      item.details &&
      item.details.arktsApiUsage &&
      item.details.arktsApiUsage.symbol === "camera.getCameraManager";
  }));
  const arktsMediaIssue = report.scan.mediaPickerValidationIssues.find((issue) => {
    return issue.sourceLanguage === "arkts" &&
      issue.arktsApiUsage &&
      issue.arktsApiUsage.symbol === "camera.getCameraManager";
  });
  assert.ok(arktsMediaIssue);
  assert.ok(arktsMediaIssue.presentSignals.includes("camerax_lifecycle_handling"));
  assert.ok(arktsMediaIssue.presentSignals.includes("media_uri_processing"));
  assert.ok(arktsMediaIssue.requiredSignals.includes("mime_size_validation"));
  assert.ok(arktsMediaIssue.requiredSignals.includes("cancel_error_recovery"));
  assert.ok(arktsMediaIssue.evidence && arktsMediaIssue.evidence.excerpt.includes("getCameraManager"));
  assert.ok(report.scan.audioMicrophoneSignals.some((item) => {
    return item.kind === "arkts_api" &&
      item.sourceLanguage === "arkts" &&
      item.migrationRisk === "arkts_audio_microphone_api" &&
      item.details &&
      item.details.arktsApiUsage &&
      item.details.arktsApiUsage.symbol === "audio.getAudioManager";
  }));
  const arktsAudioIssue = report.scan.audioMicrophoneValidationIssues.find((issue) => {
    return issue.sourceLanguage === "arkts" &&
      issue.arktsApiUsage &&
      issue.arktsApiUsage.symbol === "audio.getAudioManager";
  });
  assert.ok(arktsAudioIssue);
  assert.ok(arktsAudioIssue.requiredSignals.includes("permission_state_handling"));
  assert.ok(arktsAudioIssue.requiredSignals.includes("audio_capture_start_stop"));
  assert.ok(arktsAudioIssue.requiredSignals.includes("audio_lifecycle_release"));
  assert.ok(arktsAudioIssue.requiredSignals.includes("audio_error_recovery"));
  assert.ok(arktsAudioIssue.requiredSignals.includes("audio_file_format_duration_governance"));
  assert.ok(arktsAudioIssue.requiredSignals.includes("audio_privacy_indicator_governance"));
  assert.ok(arktsAudioIssue.requiredSignals.includes("audio_device_matrix_evidence"));
  assert.ok(arktsAudioIssue.evidence && arktsAudioIssue.evidence.excerpt.includes("getAudioManager"));
  assert.ok(report.scan.networkRequestSignals.some((item) => {
    return item.kind === "arkts_api" &&
      item.sourceLanguage === "arkts" &&
      item.migrationRisk === "arkts_network_request_api" &&
      item.details &&
      item.details.arktsApiUsage &&
      item.details.arktsApiUsage.symbol === "httpRequest.request";
  }));
  const arktsNetworkIssue = report.scan.networkRequestValidationIssues.find((issue) => {
    return issue.sourceLanguage === "arkts" &&
      issue.arktsApiUsage &&
      issue.arktsApiUsage.symbol === "httpRequest.request";
  });
  assert.ok(arktsNetworkIssue);
  assert.ok(arktsNetworkIssue.requiredSignals.includes("network_response_handling"));
  assert.ok(arktsNetworkIssue.requiredSignals.includes("network_error_recovery"));
  assert.ok(arktsNetworkIssue.requiredSignals.includes("network_timeout_retry"));
  assert.ok(arktsNetworkIssue.requiredSignals.includes("network_resource_cleanup"));
  assert.ok(arktsNetworkIssue.requiredSignals.includes("network_security_governance"));
  assert.ok(arktsNetworkIssue.requiredSignals.includes("network_device_matrix_evidence"));
  assert.ok(arktsNetworkIssue.evidence && arktsNetworkIssue.evidence.excerpt.includes("httpRequest.request"));
  assert.ok(report.scan.androidDeviceCapabilitySignals.some((item) => {
    return item.kind === "arkts_api" &&
      item.sourceLanguage === "arkts" &&
      item.signal === "arkts_ble_api" &&
      item.details &&
      item.details.arktsApiUsage &&
      item.details.arktsApiUsage.symbol === "ble.startBLEScan" &&
      item.migrationRisk === "arkts_ble_runtime";
  }));
  assert.ok(report.scan.androidDeviceCapabilitySignals.some((item) => {
    return item.kind === "arkts_api" &&
      item.sourceLanguage === "arkts" &&
      item.signal === "arkts_nfc_api" &&
      item.details &&
      item.details.arktsApiUsage &&
      item.details.arktsApiUsage.symbol === "nfc.getNfcTagInfo" &&
      item.migrationRisk === "arkts_nfc_runtime";
  }));
  assert.ok(report.scan.androidDeviceCapabilitySignals.some((item) => {
    return item.kind === "arkts_api" &&
      item.sourceLanguage === "arkts" &&
      item.signal === "arkts_barcode_scan_api" &&
      item.details &&
      item.details.arktsApiUsage &&
      item.details.arktsApiUsage.symbol === "scanBarcode" &&
      item.migrationRisk === "arkts_barcode_scan_runtime";
  }));
  const arktsDeviceIssue = report.scan.deviceCapabilityValidationIssues.find((issue) => issue.sourceLanguage === "arkts");
  assert.ok(arktsDeviceIssue);
  assert.ok(arktsDeviceIssue.arktsApiUsage);
  assert.ok(arktsDeviceIssue.requiredSignals.includes("permission_state_handling"));
  assert.ok(arktsDeviceIssue.requiredSignals.includes("hardware_state_fallback"));
  assert.ok(arktsDeviceIssue.requiredSignals.includes("device_matrix_test_evidence"));
  assert.ok(arktsDeviceIssue.triggeringSignals.some((item) => item.sourceLanguage === "arkts" && item.signal === "arkts_ble_api"));
  assert.ok(arktsDeviceIssue.triggeringSignals.some((item) => item.sourceLanguage === "arkts" && item.signal === "arkts_nfc_api"));
  assert.ok(arktsDeviceIssue.triggeringSignals.some((item) => item.sourceLanguage === "arkts" && item.signal === "arkts_barcode_scan_api"));

  const finding = report.findings.find((item) => item.ruleId === "arkts.sensitive_api_usage");
  assert.ok(finding);
  assert.equal(finding.remediation.owner, "迁移负责人 + 上架/合规负责人");
  assert.ok(finding.sourceRefs.includes("official.harmonyos_sdk"));
  assert.ok(finding.evidence.some((item) => item.kind === "arkts.api_usage" && item.details.capability === "WebView"));
  assert.ok(finding.evidence.some((item) => item.kind === "arkts.api_usage" && item.details.topics.includes("iap")));

  const accountAuthFinding = report.findings.find((item) => item.ruleId === "identity.account_auth_migration");
  assert.ok(accountAuthFinding);
  assert.ok(accountAuthFinding.evidence.some((item) => {
    return item.kind === "identity.account_auth_arkts_api" &&
      item.details.module === "@kit.AccountKit";
  }));
  const accountAuthValidationFinding = report.findings.find((item) => item.ruleId === "identity.account_auth_validation_evidence");
  assert.ok(accountAuthValidationFinding);
  assert.ok(accountAuthValidationFinding.evidence.some((item) => {
    return item.kind === "identity.account_auth_validation_missing" &&
      item.details.sourceLanguage === "arkts" &&
      item.details.arktsApiUsage &&
      item.details.arktsApiUsage.module === "@kit.AccountKit";
  }));
  assert.ok(!report.findings.some((item) => item.ruleId === "android.notification_push_migration"));
  assert.ok(!report.findings.some((item) => item.ruleId === "android.notification_push_validation_evidence"));
  assert.ok(!report.findings.some((item) => item.ruleId === "android.webview_validation_evidence"));
  assert.ok(!report.findings.some((item) => item.ruleId === "android.storage_file_validation_evidence"));
  assert.ok(!report.findings.some((item) => item.ruleId === "android.location_migration"));
  assert.ok(!report.findings.some((item) => item.ruleId === "android.location_validation_evidence"));
  assert.ok(!report.findings.some((item) => item.ruleId === "android.device_capability_migration"));
  assert.ok(!report.findings.some((item) => item.ruleId === "android.device_capability_validation_evidence"));
  assert.ok(!report.findings.some((item) => item.ruleId === "android.media_picker_migration"));
  assert.ok(!report.findings.some((item) => item.ruleId === "android.media_picker_validation_evidence"));
  const arktsWebViewFinding = report.findings.find((item) => item.ruleId === "arkts.webview_validation_evidence");
  assert.ok(arktsWebViewFinding);
  assert.equal(arktsWebViewFinding.properties.check, "webview_migration_closure_evidence");
  assert.ok(arktsWebViewFinding.evidence.some((item) => {
    return item.kind === "arkts.webview_validation_missing" &&
      item.details.sourceLanguage === "arkts" &&
      item.details.arktsApiUsage &&
      item.details.arktsApiUsage.symbol === "Web" &&
      item.details.requiredSignals.includes("navigation_allowlist");
  }));
  const arktsNotificationFinding = report.findings.find((item) => item.ruleId === "arkts.notification_push_validation_evidence");
  assert.ok(arktsNotificationFinding);
  assert.equal(arktsNotificationFinding.properties.check, "notification_push_closure_evidence");
  assert.ok(arktsNotificationFinding.evidence.some((item) => {
    return item.kind === "arkts.notification_push_validation_missing" &&
      item.details.sourceLanguage === "arkts" &&
      item.details.arktsApiUsage &&
      item.details.arktsApiUsage.symbol.includes("notificationManager.") &&
      item.details.requiredSignals.includes("notification_push_matrix_evidence");
  }));
  const arktsStorageFinding = report.findings.find((item) => item.ruleId === "arkts.storage_file_validation_evidence");
  assert.ok(arktsStorageFinding);
  assert.equal(arktsStorageFinding.properties.check, "storage_file_read_write_closure_evidence");
  assert.ok(arktsStorageFinding.evidence.some((item) => {
    return item.kind === "arkts.storage_file_validation_missing" &&
      item.details.sourceLanguage === "arkts" &&
      item.details.arktsApiUsage &&
      item.details.arktsApiUsage.symbol === "fs.openSync" &&
      item.details.requiredSignals.includes("mime_size_validation") &&
      item.details.presentSignals.includes("app_private_storage_destination");
  }));
  const arktsLocationFinding = report.findings.find((item) => item.ruleId === "arkts.location_validation_evidence");
  assert.ok(arktsLocationFinding);
  assert.equal(arktsLocationFinding.properties.check, "location_closure_evidence");
  assert.ok(arktsLocationFinding.evidence.some((item) => {
    return item.kind === "arkts.location_validation_missing" &&
      item.details.sourceLanguage === "arkts" &&
      item.details.arktsApiUsage &&
      item.details.arktsApiUsage.symbol === "geoLocationManager.getCurrentLocation" &&
      item.details.requiredSignals.includes("location_matrix_test_evidence");
  }));
  const arktsMediaFinding = report.findings.find((item) => item.ruleId === "arkts.media_picker_validation_evidence");
  assert.ok(arktsMediaFinding);
  assert.equal(arktsMediaFinding.properties.check, "media_picker_closure_evidence");
  assert.ok(arktsMediaFinding.evidence.some((item) => {
    return item.kind === "arkts.media_picker_validation_missing" &&
      item.details.sourceLanguage === "arkts" &&
      item.details.arktsApiUsage &&
      item.details.arktsApiUsage.symbol === "camera.getCameraManager" &&
      item.details.requiredSignals.includes("mime_size_validation");
  }));
  const arktsAudioFinding = report.findings.find((item) => item.ruleId === "arkts.audio_microphone_validation_evidence");
  assert.ok(arktsAudioFinding);
  assert.equal(arktsAudioFinding.properties.check, "audio_microphone_closure_evidence");
  assert.ok(arktsAudioFinding.evidence.some((item) => {
    return item.kind === "arkts.audio_microphone_validation_missing" &&
      item.details.sourceLanguage === "arkts" &&
      item.details.arktsApiUsage &&
      item.details.arktsApiUsage.symbol === "audio.getAudioManager" &&
      item.details.requiredSignals.includes("audio_device_matrix_evidence");
  }));
  const arktsNetworkFinding = report.findings.find((item) => item.ruleId === "arkts.network_request_validation_evidence");
  assert.ok(arktsNetworkFinding);
  assert.equal(arktsNetworkFinding.properties.check, "network_request_closure_evidence");
  assert.ok(arktsNetworkFinding.evidence.some((item) => {
    return item.kind === "arkts.network_request_validation_missing" &&
      item.details.sourceLanguage === "arkts" &&
      item.details.arktsApiUsage &&
      item.details.arktsApiUsage.symbol === "httpRequest.request" &&
      item.details.requiredSignals.includes("network_device_matrix_evidence");
  }));
  const arktsIapFinding = report.findings.find((item) => item.ruleId === "arkts.iap_validation_evidence");
  assert.ok(arktsIapFinding);
  assert.equal(arktsIapFinding.properties.check, "arkts_iap_purchase_closure_evidence");
  assert.ok(arktsIapFinding.evidence.some((item) => {
    return item.kind === "arkts.iap_validation_missing" &&
      item.details.sourceLanguage === "arkts" &&
      item.details.arktsApiUsage &&
      item.details.arktsApiUsage.symbol === "iap.createPurchase" &&
      item.details.requiredSignals.includes("iap_matrix_test_evidence");
  }));
  assert.ok(!report.findings.some((item) => item.ruleId === "commercial.iap_validation_evidence"));
  const arktsDeviceFinding = report.findings.find((item) => item.ruleId === "arkts.device_capability_validation_evidence");
  assert.ok(arktsDeviceFinding);
  assert.equal(arktsDeviceFinding.properties.check, "device_capability_closure_evidence");
  assert.ok(arktsDeviceFinding.evidence.some((item) => {
    return item.kind === "arkts.device_capability_validation_missing" &&
      item.details.sourceLanguage === "arkts" &&
      item.details.arktsApiUsage &&
      item.details.requiredSignals.includes("device_matrix_test_evidence");
  }));
});

test("materials command includes ArkTS API inventory", () => {
  const materials = run(["materials", "examples/harmonyos-arkts-api", "--json"]);
  assert.equal(materials.status, 0, materials.stderr);
  const payload = JSON.parse(materials.stdout);
  assert.ok(payload.summary.arktsApiUsageCount >= 6);
  assert.ok(payload.arktsApiInventory.some((item) => item.module === "@kit.IAPKit" && item.topics.includes("iap")));
  assert.equal(payload.summary.arktsIapValidationSignalCount, 6);
  assert.equal(payload.summary.arktsIapValidationIssueCount, 1);
  assert.ok(payload.commercialChecklist.some((item) => {
    return item.id === "iap-readiness" &&
      item.riskKind === "arkts_iap_api" &&
      item.sourceLanguage === "arkts" &&
      item.arktsApiUsages.some((usage) => usage.module === "@kit.IAPKit") &&
      item.validationReview.issues.some((issue) => issue.sourceLanguage === "arkts" &&
        issue.arktsApiUsage &&
        issue.arktsApiUsage.symbol === "iap.createPurchase" &&
        issue.requiredSignals.includes("server_verification") &&
        issue.requiredSignals.includes("iap_matrix_test_evidence"));
  }));
  assert.ok(payload.androidValidationTasks.some((item) => {
    return item.category === "iap" &&
      item.sourceLanguage === "arkts" &&
      item.targetName === "iap.createPurchase" &&
      item.requiredSignals.includes("purchase_result_handling") &&
      item.requiredSignals.includes("server_verification") &&
      item.requiredSignals.includes("iap_matrix_test_evidence") &&
      item.evidence &&
      item.evidence.excerpt.includes("createPurchase");
  }));
  assert.ok(payload.arktsApiInventory.some((item) => item.module === "@kit.AccountKit" && item.topics.includes("account")));
  assert.ok(payload.arktsApiInventory.some((item) => item.module === "@ohos.notificationManager" && item.topics.includes("push")));
  assert.ok(payload.arktsApiInventory.some((item) => item.capability === "录音/麦克风" && item.permissionReview.expectedPermissions.includes("ohos.permission.MICROPHONE")));
  assert.ok(payload.arktsApiInventory.some((item) => item.module === "@ohos.net.http" &&
    item.permissionReview.status === "declared" &&
    item.permissionReview.expectedPermissions.includes("ohos.permission.INTERNET")));
  assert.ok(payload.arktsApiInventory.some((item) => item.capability === "文件访问" && item.apiKind === "call"));
  const arktsLocationRows = payload.androidLocationSignals.filter((item) => item.sourceLanguage === "arkts");
  assert.equal(payload.summary.arktsLocationSignalCount, 2);
  assert.equal(payload.summary.arktsLocationValidationSignalCount, 0);
  assert.equal(payload.summary.arktsLocationValidationIssueCount, 1);
  assert.ok(arktsLocationRows.some((item) => item.kind === "arkts_api" &&
    item.arktsApiUsage &&
    item.arktsApiUsage.symbol === "geoLocationManager.getCurrentLocation"));
  const arktsLocationReviewRow = arktsLocationRows.find((item) => {
    return item.validationReview &&
      item.validationReview.issues.some((issue) => issue.sourceLanguage === "arkts" &&
        issue.arktsApiUsage &&
        issue.arktsApiUsage.symbol === "geoLocationManager.getCurrentLocation" &&
        issue.requiredSignals.includes("location_matrix_test_evidence"));
  });
  assert.ok(arktsLocationReviewRow);
  assert.ok(arktsLocationReviewRow.evidence.excerpt.includes("getCurrentLocation"));
  assert.ok(payload.androidValidationTasks.some((item) => {
    return item.category === "location" &&
      item.sourceLanguage === "arkts" &&
      item.targetName === "geoLocationManager.getCurrentLocation" &&
      item.requiredSignals.includes("permission_state_handling") &&
      item.requiredSignals.includes("location_matrix_test_evidence") &&
      item.evidence &&
      item.evidence.excerpt.includes("getCurrentLocation");
  }));
  const arktsWebViewRows = payload.androidWebViewSignals.filter((item) => item.sourceLanguage === "arkts");
  assert.ok(arktsWebViewRows.length >= 1);
  assert.ok(arktsWebViewRows.some((item) => item.kind === "arkts_api" && item.arktsApiUsage && item.arktsApiUsage.symbol === "Web"));
  const arktsWebViewReviewRow = arktsWebViewRows.find((item) => {
    return item.validationReview &&
      item.validationReview.issues.some((issue) => issue.sourceLanguage === "arkts" &&
        issue.arktsApiUsage &&
        issue.arktsApiUsage.symbol === "Web" &&
        issue.requiredSignals.includes("navigation_allowlist"));
  });
  assert.ok(arktsWebViewReviewRow);
  assert.ok(arktsWebViewReviewRow.evidence.excerpt.includes("Web({"));
  assert.ok(payload.androidValidationTasks.some((item) => {
    return item.category === "webview" &&
      item.targetName === "Web" &&
      item.requiredSignals.includes("navigation_allowlist") &&
      item.evidence &&
      item.evidence.excerpt.includes("Web({");
  }));
  const arktsNotificationRows = payload.androidNotificationSignals.filter((item) => item.sourceLanguage === "arkts");
  assert.ok(arktsNotificationRows.length >= 1);
  assert.ok(arktsNotificationRows.some((item) => item.kind === "arkts_api" && item.arktsApiUsage && item.arktsApiUsage.symbol.includes("notificationManager.")));
  const arktsNotificationReviewRow = arktsNotificationRows.find((item) => {
    return item.validationReview &&
      item.validationReview.issues.some((issue) => issue.sourceLanguage === "arkts" &&
        issue.arktsApiUsage &&
        issue.arktsApiUsage.symbol.includes("notificationManager.") &&
        issue.requiredSignals.includes("notification_push_matrix_evidence"));
  });
  assert.ok(arktsNotificationReviewRow);
  assert.ok(arktsNotificationReviewRow.evidence.excerpt.includes("requestEnableNotification"));
  assert.ok(payload.androidValidationTasks.some((item) => {
    return item.category === "notification_push" &&
      item.requiredSignals.includes("notification_push_matrix_evidence") &&
      item.evidence &&
      item.evidence.excerpt.includes("requestEnableNotification");
  }));
  const arktsStorageRows = payload.androidStorageSignals.filter((item) => item.sourceLanguage === "arkts");
  assert.equal(payload.summary.arktsStorageFileSignalCount, 4);
  assert.equal(payload.summary.arktsStorageFileValidationSignalCount, 2);
  assert.equal(payload.summary.arktsStorageFileValidationIssueCount, 1);
  assert.ok(arktsStorageRows.some((item) => item.kind === "arkts_api" &&
    item.arktsApiUsage &&
    item.arktsApiUsage.module === "@ohos.file.fs"));
  assert.ok(arktsStorageRows.some((item) => item.kind === "arkts_api" &&
    item.arktsApiUsage &&
    item.arktsApiUsage.symbol === "photoAccessHelper.getPhotoAccessHelper"));
  const arktsStorageReviewRow = arktsStorageRows.find((item) => {
    return item.validationReview &&
      item.validationReview.issues.some((issue) => issue.sourceLanguage === "arkts" &&
        issue.arktsApiUsage &&
        issue.arktsApiUsage.symbol === "fs.openSync" &&
        issue.requiredSignals.includes("mime_size_validation"));
  });
  assert.ok(arktsStorageReviewRow);
  assert.ok(arktsStorageReviewRow.evidence.excerpt.includes("fs.openSync"));
  assert.ok(payload.androidValidationTasks.some((item) => {
    return item.category === "storage_file" &&
      item.sourceLanguage === "arkts" &&
      item.targetName === "fs.openSync" &&
      item.requiredSignals.includes("mime_size_validation") &&
      item.requiredSignals.includes("import_export_error_recovery") &&
      item.evidence &&
      item.evidence.excerpt.includes("fs.openSync");
  }));
  const arktsMediaRows = payload.androidMediaSignals.filter((item) => item.sourceLanguage === "arkts");
  assert.equal(payload.summary.arktsMediaSignalCount, 4);
  assert.equal(payload.summary.arktsMediaPickerValidationSignalCount, 2);
  assert.equal(payload.summary.arktsMediaPickerValidationIssueCount, 1);
  assert.ok(arktsMediaRows.some((item) => item.kind === "arkts_api" &&
    item.arktsApiUsage &&
    item.arktsApiUsage.symbol === "camera.getCameraManager"));
  const arktsMediaReviewRow = arktsMediaRows.find((item) => {
    return item.arktsApiUsage &&
      item.arktsApiUsage.symbol === "camera.getCameraManager" &&
      item.validationReview &&
      item.validationReview.issues.some((issue) => issue.sourceLanguage === "arkts" &&
        issue.arktsApiUsage &&
        issue.arktsApiUsage.symbol === "camera.getCameraManager" &&
        issue.requiredSignals.includes("mime_size_validation"));
  });
  assert.ok(arktsMediaReviewRow);
  assert.ok(arktsMediaReviewRow.evidence.excerpt.includes("getCameraManager"));
  assert.ok(payload.androidValidationTasks.some((item) => {
    return item.category === "media_picker" &&
      item.sourceLanguage === "arkts" &&
      item.targetName === "camera.getCameraManager" &&
      item.requiredSignals.includes("mime_size_validation") &&
      item.requiredSignals.includes("cancel_error_recovery") &&
      item.evidence &&
      item.evidence.excerpt.includes("getCameraManager");
  }));
  const arktsAudioRows = payload.audioMicrophoneSignals.filter((item) => item.sourceLanguage === "arkts");
  assert.equal(payload.summary.arktsAudioMicrophoneSignalCount, 2);
  assert.equal(payload.summary.arktsAudioMicrophoneValidationSignalCount, 0);
  assert.equal(payload.summary.arktsAudioMicrophoneValidationIssueCount, 1);
  assert.ok(arktsAudioRows.some((item) => item.kind === "arkts_api" &&
    item.arktsApiUsage &&
    item.arktsApiUsage.symbol === "audio.getAudioManager"));
  const arktsAudioReviewRow = arktsAudioRows.find((item) => {
    return item.arktsApiUsage &&
      item.arktsApiUsage.symbol === "audio.getAudioManager" &&
      item.validationReview &&
      item.validationReview.issues.some((issue) => issue.sourceLanguage === "arkts" &&
        issue.arktsApiUsage &&
        issue.arktsApiUsage.symbol === "audio.getAudioManager" &&
        issue.requiredSignals.includes("audio_device_matrix_evidence"));
  });
  assert.ok(arktsAudioReviewRow);
  assert.ok(arktsAudioReviewRow.evidence.excerpt.includes("getAudioManager"));
  assert.ok(payload.androidValidationTasks.some((item) => {
    return item.category === "audio_microphone" &&
      item.sourceLanguage === "arkts" &&
      item.targetName === "audio.getAudioManager" &&
      item.requiredSignals.includes("permission_state_handling") &&
      item.requiredSignals.includes("audio_capture_start_stop") &&
      item.requiredSignals.includes("audio_device_matrix_evidence") &&
      item.evidence &&
      item.evidence.excerpt.includes("getAudioManager");
  }));
  const arktsNetworkRows = payload.networkRequestSignals.filter((item) => item.sourceLanguage === "arkts");
  assert.equal(payload.summary.arktsNetworkRequestSignalCount, 3);
  assert.equal(payload.summary.arktsNetworkRequestValidationSignalCount, 1);
  assert.equal(payload.summary.arktsNetworkRequestValidationIssueCount, 1);
  assert.ok(arktsNetworkRows.some((item) => item.kind === "arkts_api" &&
    item.arktsApiUsage &&
    item.arktsApiUsage.symbol === "httpRequest.request"));
  const arktsNetworkReviewRow = arktsNetworkRows.find((item) => {
    return item.arktsApiUsage &&
      item.arktsApiUsage.symbol === "httpRequest.request" &&
      item.validationReview &&
      item.validationReview.issues.some((issue) => issue.sourceLanguage === "arkts" &&
        issue.arktsApiUsage &&
        issue.arktsApiUsage.symbol === "httpRequest.request" &&
        issue.presentSignals.includes("network_security_governance") &&
        issue.requiredSignals.includes("network_device_matrix_evidence"));
  });
  assert.ok(arktsNetworkReviewRow);
  assert.ok(arktsNetworkReviewRow.evidence.excerpt.includes("httpRequest.request"));
  assert.ok(payload.androidValidationTasks.some((item) => {
    return item.category === "network_request" &&
      item.sourceLanguage === "arkts" &&
      item.targetName === "httpRequest.request" &&
      item.requiredSignals.includes("network_response_handling") &&
      item.requiredSignals.includes("network_error_recovery") &&
      item.requiredSignals.includes("network_device_matrix_evidence") &&
      item.evidence &&
      item.evidence.excerpt.includes("httpRequest.request");
  }));
  const arktsDeviceRows = payload.androidDeviceCapabilitySignals.filter((item) => item.sourceLanguage === "arkts");
  assert.equal(payload.summary.arktsDeviceCapabilitySignalCount, 9);
  assert.equal(payload.summary.arktsDeviceCapabilityValidationSignalCount, 6);
  assert.equal(payload.summary.arktsDeviceCapabilityValidationIssueCount, 1);
  assert.ok(arktsDeviceRows.some((item) => item.kind === "arkts_api" &&
    item.arktsApiUsage &&
    item.arktsApiUsage.symbol === "ble.startBLEScan" &&
    item.migrationRisk === "arkts_ble_runtime"));
  assert.ok(arktsDeviceRows.some((item) => item.kind === "arkts_api" &&
    item.arktsApiUsage &&
    item.arktsApiUsage.symbol === "nfc.getNfcTagInfo" &&
    item.migrationRisk === "arkts_nfc_runtime"));
  assert.ok(arktsDeviceRows.some((item) => item.kind === "arkts_api" &&
    item.arktsApiUsage &&
    item.arktsApiUsage.symbol === "scanBarcode" &&
    item.migrationRisk === "arkts_barcode_scan_runtime"));
  const arktsDeviceReviewRow = arktsDeviceRows.find((item) => {
    return item.validationReview &&
      item.validationReview.issues.some((issue) => issue.sourceLanguage === "arkts" &&
        issue.arktsApiUsage &&
        issue.requiredSignals.includes("device_matrix_test_evidence"));
  });
  assert.ok(arktsDeviceReviewRow);
  assert.ok(payload.androidValidationTasks.some((item) => {
    return item.category === "device_capability" &&
      item.sourceLanguage === "arkts" &&
      item.requiredSignals.includes("permission_state_handling") &&
      item.requiredSignals.includes("hardware_state_fallback") &&
      item.requiredSignals.includes("device_matrix_test_evidence") &&
      item.evidence &&
      item.evidence.excerpt.includes("@ohos.bluetooth.ble");
  }));
  assert.ok(payload.accountAuthChecklist.some((item) => {
    return item.riskKind === "arkts_account_auth" &&
      item.provider === "HarmonyOS ArkTS 账号 API" &&
      item.arktsApiUsages.some((usage) => usage.module === "@kit.AccountKit") &&
      item.arktsApiUsages.some((usage) => usage.symbol.includes("authentication.")) &&
      item.validationReview.issues.some((issue) => {
        return issue.sourceLanguage === "arkts" &&
          issue.arktsApiUsage &&
          issue.arktsApiUsage.module === "@kit.AccountKit" &&
          issue.presentSignals.includes("account_sdk_runtime");
      });
  }));
  assert.equal(payload.summary.arktsWebViewSignalCount, 3);
  assert.equal(payload.summary.arktsWebViewValidationIssueCount, 1);
  assert.equal(payload.summary.accountAuthValidationIssueCount, 1);
  assert.equal(payload.summary.notificationPushValidationIssueCount, 1);
  assert.ok(payload.privacyTopics.required.includes("audio"));
  assert.ok(payload.privacyTopics.required.includes("iap"));
  assert.ok(payload.privacyTopics.required.includes("location"));
  assert.ok(payload.privacyTopics.required.includes("account"));
});

test("scan ArkTS project reports permission mapping gaps from source evidence", () => {
  const result = run(["scan", "examples/harmonyos-arkts-permission-gap", "--json"]);
  assert.equal(result.status, 0, result.stderr);
  const report = JSON.parse(result.stdout);
  assert.ok(report.scan.stacks.includes("HarmonyOS"));
  assert.ok(report.scan.permissions.includes("ohos.permission.INTERNET"));
  assert.ok(!report.scan.permissions.includes("ohos.permission.LOCATION"));
  assert.ok(!report.scan.permissions.includes("ohos.permission.CAMERA"));
  assert.ok(!report.scan.permissions.includes("ohos.permission.READ_IMAGEVIDEO"));
  assert.ok(!report.scan.permissions.includes("ohos.permission.MICROPHONE"));

  const gaps = report.scan.arktsPermissionGaps || [];
  const missing = new Set(gaps.flatMap((item) => item.missingPermissions || []));
  assert.ok(missing.has("ohos.permission.LOCATION"));
  assert.ok(missing.has("ohos.permission.CAMERA"));
  assert.ok(missing.has("ohos.permission.READ_IMAGEVIDEO"));
  assert.ok(missing.has("ohos.permission.MICROPHONE"));
  assert.ok(gaps.some((item) => item.category === "location" && item.file.endsWith("Index.ets")));
  assert.ok(gaps.some((item) => item.category === "media" && item.excerpt.includes("getCameraManager")));
  assert.ok(gaps.some((item) => item.category === "audio" && item.excerpt.includes("getAudioManager")));
  assert.ok(!report.findings.some((finding) => finding.ruleId === "permission.sensitive_missing_metadata"));

  const finding = report.findings.find((item) => item.ruleId === "arkts.permission_mapping_gap");
  assert.ok(finding);
  assert.equal(finding.remediation.owner, "迁移负责人 + 上架/合规负责人");
  assert.ok(finding.sourceRefs.includes("official.module_config"));
  assert.ok(finding.evidence.some((item) => item.kind === "arkts.permission_gap" && item.details.missingPermissions.includes("ohos.permission.LOCATION")));
});

test("scan ArkTS network requests report missing INTERNET permission mapping", () => {
  const tempDir = makeTempDir();
  try {
    const project = path.join(tempDir, "harmonyos-arkts-network-permission-gap");
    copyDirSync(path.join(ROOT, "examples", "harmonyos-arkts-api"), project);
    const moduleFile = path.join(project, "entry", "src", "main", "module.json5");
    fs.writeFileSync(
      moduleFile,
      fs.readFileSync(moduleFile, "utf-8")
        .replace(/\s*\{\r?\n\s*"name": "ohos\.permission\.INTERNET"\r?\n\s*\},\r?\n/, "\n")
    );

    const result = run(["scan", project, "--json"]);
    assert.equal(result.status, 0, result.stderr);
    const report = JSON.parse(result.stdout);
    assert.ok(!report.scan.permissions.includes("ohos.permission.INTERNET"));
    const gaps = report.scan.arktsPermissionGaps || [];
    assert.ok(gaps.some((item) => item.category === "network" &&
      item.module === "@ohos.net.http" &&
      item.missingPermissions.includes("ohos.permission.INTERNET") &&
      item.excerpt.includes("@ohos.net.http")));
    assert.ok(gaps.some((item) => item.category === "network" &&
      item.symbol === "http.createHttp" &&
      item.missingPermissions.includes("ohos.permission.INTERNET") &&
      item.excerpt.includes("http.createHttp")));
    const finding = report.findings.find((item) => item.ruleId === "arkts.permission_mapping_gap");
    assert.ok(finding);
    assert.ok(finding.evidence.some((item) => item.kind === "arkts.permission_gap" &&
      item.details.category === "network" &&
      item.details.missingPermissions.includes("ohos.permission.INTERNET")));

    const materials = run(["materials", project, "--json"]);
    assert.equal(materials.status, 0, materials.stderr);
    const payload = JSON.parse(materials.stdout);
    assert.ok(payload.arktsApiInventory.some((item) => item.category === "network" &&
      item.permissionReview.status === "missing" &&
      item.permissionReview.missingPermissions.includes("ohos.permission.INTERNET")));
    assert.ok(payload.networkRequestSignals.some((item) => item.sourceLanguage === "arkts" &&
      item.arktsApiUsage &&
      item.arktsApiUsage.symbol === "httpRequest.request" &&
      item.permissionReview.status === "missing" &&
      item.permissionReview.missingPermissions.includes("ohos.permission.INTERNET")));
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("materials command includes ArkTS permission mapping review", () => {
  const materials = run(["materials", "examples/harmonyos-arkts-permission-gap", "--json"]);
  assert.equal(materials.status, 0, materials.stderr);
  const payload = JSON.parse(materials.stdout);
  assert.ok(payload.summary.arktsPermissionGapCount >= 3);
  assert.ok(payload.arktsApiInventory.some((item) => {
    return item.permissionReview.status === "missing" &&
      item.permissionReview.missingPermissions.includes("ohos.permission.CAMERA");
  }));
  assert.ok(payload.arktsApiInventory.some((item) => {
    return item.permissionReview.status === "missing" &&
      item.permissionReview.missingPermissions.includes("ohos.permission.READ_IMAGEVIDEO");
  }));
  assert.ok(payload.arktsApiInventory.some((item) => {
    return item.permissionReview.status === "missing" &&
      item.permissionReview.missingPermissions.includes("ohos.permission.MICROPHONE");
  }));
});

test("materials command exports ArkTS permission mapping gaps as JSONL and CSV", () => {
  const tempDir = makeTempDir();
  try {
    const jsonlOut = path.join(tempDir, "arkts-permission-gaps.jsonl");
    const csvOut = path.join(tempDir, "arkts-permission-gaps.csv");
    const jsonl = run(["materials", "examples/harmonyos-arkts-permission-gap", "--format", "arkts-permission-gaps-jsonl", "--out", jsonlOut]);
    assert.equal(jsonl.status, 0, jsonl.stderr);
    assert.equal(jsonl.stdout, "");
    const rows = fs.readFileSync(jsonlOut, "utf-8").trim().split(/\r?\n/).map((line) => JSON.parse(line));
    assert.ok(rows.length >= 3);
    assert.ok(rows.every((row) => row.recordType === "arkts_permission_gap"));
    assert.ok(rows.every((row) => row.schemaVersion === "arkts-permission-gap.v1"));
    assert.ok(rows.every((row) => row.offline === true && row.authRequired === false && row.writeback === false));
    assert.ok(rows.every((row) => String(row.gapId || "").startsWith("arkts-permission-gap:")));
    assert.ok(rows.every((row) => String(row.localBoundary || "").includes("does not declare permissions")));
    assert.ok(rows.some((row) => row.missingPermissions.includes("ohos.permission.CAMERA")));
    assert.ok(rows.some((row) => row.missingPermissions.includes("ohos.permission.MICROPHONE")));

    const csv = run(["materials", "examples/harmonyos-arkts-permission-gap", "--format", "arkts-permission-gaps-csv", "--out", csvOut]);
    assert.equal(csv.status, 0, csv.stderr);
    assert.equal(csv.stdout, "");
    const csvContent = fs.readFileSync(csvOut, "utf-8");
    assert.ok(csvContent.startsWith("recordType,schemaVersion,generatedAt,tool,version,projectPath,offline,authRequired,writeback,rank,gapId"));
    assert.ok(csvContent.includes("arkts_permission_gap"));
    assert.ok(csvContent.includes("ohos.permission.CAMERA"));
    assert.ok(csvContent.includes("does not declare permissions"));
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("materials command gates ArkTS permission gaps with owner metadata", () => {
  const tempDir = makeTempDir();
  const sample = "examples/harmonyos-arkts-permission-gap";
  try {
    const templateOut = path.join(tempDir, "arkts-permission-gap-owners-template.json");
    const templateResult = run(["materials", sample, "--arkts-permission-gap-owners-template", "--out", templateOut]);
    assert.equal(templateResult.status, 0, templateResult.stderr);
    assert.equal(templateResult.stdout, "");
    const template = JSON.parse(fs.readFileSync(templateOut, "utf-8"));
    assert.equal(template.schemaVersion, "arkts-permission-gap-owners.v1");
    assert.ok(template.projectPath.endsWith(path.join("examples", "harmonyos-arkts-permission-gap")));
    const gapIds = Object.keys(template.gaps || {});
    assert.ok(gapIds.length >= 3);
    assert.equal(template.gapCount, gapIds.length);
    assert.ok(Object.values(template.gaps).every((item) => item.owner === "TODO_OWNER" && item.team === "TODO_TEAM"));
    assert.ok(Object.values(template.gaps).every((item) => item.priority === "P0"));
    assert.ok(template.limits.some((limit) => limit.includes("does not declare permissions")));

    const templateReport = run(["materials", sample, "--json", "--arkts-permission-gap-owners", templateOut]);
    assert.equal(templateReport.status, 0, templateReport.stderr);
    const templatePayload = JSON.parse(templateReport.stdout);
    assert.equal(templatePayload.summary.arktsPermissionGapAssignedCount, 0);
    assert.equal(templatePayload.summary.arktsPermissionGapUnassignedCount, gapIds.length);
    assert.equal(templatePayload.summary.arktsPermissionGapPlaceholderOwnerCount, gapIds.length);
    assert.equal(templatePayload.summary.arktsPermissionGapOwnerReadinessItemCount, gapIds.length);
    assert.equal(templatePayload.arktsPermissionGapOwnerGate.enabled, false);
    assert.equal(templatePayload.arktsPermissionGapOwnerGate.ok, true);

    const templateGate = run(["materials", sample, "--json", "--arkts-permission-gap-owners", templateOut, "--fail-on-arkts-permission-gap-owner-gaps"]);
    assert.equal(templateGate.status, 2, templateGate.stderr);
    const templateGatePayload = JSON.parse(templateGate.stdout);
    assert.equal(templateGatePayload.arktsPermissionGapOwnerGate.ok, false);
    assert.equal(templateGatePayload.arktsPermissionGapOwnerGate.failedGapCount, gapIds.length);
    assert.equal(templateGatePayload.arktsPermissionGapOwnerGate.unassignedGapCount, gapIds.length);
    assert.equal(templateGatePayload.arktsPermissionGapOwnerGate.placeholderGapCount, gapIds.length);
    assert.equal(templateGatePayload.arktsPermissionGapOwnerGate.staleGapCount, 0);
    assert.equal(templateGatePayload.arktsPermissionGapOwnerGate.failedGapIds.length, gapIds.length);

    const readyOwnersOut = path.join(tempDir, "arkts-permission-gap-owners.json");
    const readyOwners = JSON.parse(JSON.stringify(template));
    Object.entries(readyOwners.gaps).forEach(([gapId, metadata], index) => {
      metadata.owner = `arkts-owner-${index + 1}`;
      metadata.team = "ArkTS Permission Review";
      metadata.status = "active";
      metadata.priority = metadata.priority || "P0";
      metadata.notes = `ready ArkTS permission gap owner for ${gapId}`;
    });
    fs.writeFileSync(readyOwnersOut, JSON.stringify(readyOwners, null, 2), "utf-8");
    const readyGate = run(["materials", sample, "--json", "--arkts-permission-gap-owners", readyOwnersOut, "--fail-on-arkts-permission-gap-owner-gaps"]);
    assert.equal(readyGate.status, 0, readyGate.stderr);
    const readyPayload = JSON.parse(readyGate.stdout);
    assert.equal(readyPayload.summary.arktsPermissionGapAssignedCount, gapIds.length);
    assert.equal(readyPayload.summary.arktsPermissionGapUnassignedCount, 0);
    assert.equal(readyPayload.summary.arktsPermissionGapPlaceholderOwnerCount, 0);
    assert.equal(readyPayload.arktsPermissionGapOwnerGate.ok, true);
    assert.equal(readyPayload.arktsPermissionGapOwnerGate.failedGapCount, 0);
    assert.ok(readyPayload.arktsPermissionGaps.every((gap) => gap.ownership && gap.ownership.assignmentReady === true));

    const ownerRowsOut = path.join(tempDir, "arkts-permission-gaps-with-owners.jsonl");
    const ownerRowsResult = run(["materials", sample, "--format", "arkts-permission-gaps-jsonl", "--arkts-permission-gap-owners", readyOwnersOut, "--out", ownerRowsOut]);
    assert.equal(ownerRowsResult.status, 0, ownerRowsResult.stderr);
    const ownerRows = fs.readFileSync(ownerRowsOut, "utf-8").trim().split(/\r?\n/).map((line) => JSON.parse(line));
    assert.equal(ownerRows.length, gapIds.length);
    assert.ok(ownerRows.every((row) => row.gapOwnerMatched === true && row.gapAssignmentReady === true));
    assert.ok(ownerRows.every((row) => row.gapOwner && row.gapTeam === "ArkTS Permission Review"));

    const wrongSchemaOut = path.join(tempDir, "wrong-schema-arkts-permission-gap-owners.json");
    const wrongSchema = JSON.parse(JSON.stringify(readyOwners));
    wrongSchema.schemaVersion = "arkts-permission-gap-owners.v0";
    fs.writeFileSync(wrongSchemaOut, JSON.stringify(wrongSchema, null, 2), "utf-8");
    const wrongSchemaJson = run(["materials", sample, "--json", "--arkts-permission-gap-owners", wrongSchemaOut]);
    assert.equal(wrongSchemaJson.status, 1);
    expectJsonError(wrongSchemaJson, "invalid_config", /schemaVersion must be arkts-permission-gap-owners\.v1/);

    const wrongProjectPathOut = path.join(tempDir, "wrong-project-path-arkts-permission-gap-owners.json");
    const wrongProjectPath = JSON.parse(JSON.stringify(readyOwners));
    wrongProjectPath.projectPath = path.join(ROOT, "examples", "android-native");
    fs.writeFileSync(wrongProjectPathOut, JSON.stringify(wrongProjectPath, null, 2), "utf-8");
    const wrongProjectPathJson = run(["materials", sample, "--json", "--arkts-permission-gap-owners", wrongProjectPathOut]);
    assert.equal(wrongProjectPathJson.status, 1);
    expectJsonError(wrongProjectPathJson, "invalid_config", /projectPath must match current project/);

    const partialOwnersOut = path.join(tempDir, "partial-arkts-permission-gap-owners.json");
    const partialOwners = {
      schemaVersion: "arkts-permission-gap-owners.v1",
      projectPath: template.projectPath,
      gaps: {
        [gapIds[0]]: readyOwners.gaps[gapIds[0]],
        "arkts-permission-gap:stale:ohos-permission-camera:old-file-ets:99": {
          owner: "stale-owner",
          team: "ArkTS Permission Review",
          status: "active",
          priority: "P2",
          notes: "stale owner mapping"
        }
      }
    };
    fs.writeFileSync(partialOwnersOut, JSON.stringify(partialOwners, null, 2), "utf-8");
    const partialGate = run(["materials", sample, "--json", "--arkts-permission-gap-owners", partialOwnersOut, "--fail-on-arkts-permission-gap-owner-gaps"]);
    assert.equal(partialGate.status, 2, partialGate.stderr);
    const partialPayload = JSON.parse(partialGate.stdout);
    assert.equal(partialPayload.summary.arktsPermissionGapAssignedCount, 1);
    assert.equal(partialPayload.summary.arktsPermissionGapUnassignedCount, gapIds.length - 1);
    assert.equal(partialPayload.summary.arktsPermissionGapStaleOwnerMappingCount, 1);
    assert.equal(partialPayload.arktsPermissionGapOwnerGate.staleGapIds.length, 1);
    assert.equal(partialPayload.arktsPermissionGapOwnerGate.failedGapCount, gapIds.length);

    const readinessJsonlOut = path.join(tempDir, "arkts-permission-gap-owner-readiness.jsonl");
    const readinessCsvOut = path.join(tempDir, "arkts-permission-gap-owner-readiness.csv");
    const readinessJsonl = run(["materials", sample, "--format", "arkts-permission-gap-owner-readiness-jsonl", "--arkts-permission-gap-owners", partialOwnersOut, "--out", readinessJsonlOut]);
    assert.equal(readinessJsonl.status, 0, readinessJsonl.stderr);
    const readinessRows = fs.readFileSync(readinessJsonlOut, "utf-8").trim().split(/\r?\n/).map((line) => JSON.parse(line));
    assert.equal(readinessRows.length, gapIds.length);
    assert.ok(readinessRows.some((row) => row.type === "stale_gap_owner_mapping"));
    assert.ok(readinessRows.some((row) => row.type === "unassigned_gap"));

    const readinessCsv = run(["materials", sample, "--format", "arkts-permission-gap-owner-readiness-csv", "--arkts-permission-gap-owners", partialOwnersOut, "--out", readinessCsvOut]);
    assert.equal(readinessCsv.status, 0, readinessCsv.stderr);
    const readinessCsvContent = fs.readFileSync(readinessCsvOut, "utf-8");
    assert.ok(readinessCsvContent.startsWith("recordType,schemaVersion,generatedAt,tool,version,projectPath,gapOwnersPath"));
    assert.ok(readinessCsvContent.includes("stale_gap_owner_mapping"));
    assert.ok(readinessCsvContent.includes("unassigned_gap"));
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("materials command gates ArkTS permission gaps with closure evidence metadata", () => {
  const tempDir = makeTempDir();
  const sample = "examples/harmonyos-arkts-permission-gap";
  try {
    const templateOut = path.join(tempDir, "arkts-permission-gap-evidence-template.json");
    const templateResult = run(["materials", sample, "--arkts-permission-gap-evidence-template", "--out", templateOut]);
    assert.equal(templateResult.status, 0, templateResult.stderr);
    assert.equal(templateResult.stdout, "");
    const template = JSON.parse(fs.readFileSync(templateOut, "utf-8"));
    assert.equal(template.schemaVersion, "arkts-permission-gap-evidence.v1");
    assert.ok(template.projectPath.endsWith(path.join("examples", "harmonyos-arkts-permission-gap")));
    const gapIds = Object.keys(template.gaps || {});
    assert.ok(gapIds.length >= 3);
    assert.equal(template.gapCount, gapIds.length);
    assert.ok(Object.values(template.gaps).every((item) => item.status === "open" && item.result === "not_run"));
    assert.ok(Object.values(template.gaps).every((item) => item.reviewer === "TODO_REVIEWER" && item.evidenceRefs.includes("TODO_EVIDENCE_REF")));
    assert.ok(template.closeRule.requiredFields.includes("reviewer"));
    assert.ok(template.limits.some((limit) => limit.includes("does not declare permissions")));

    const templateReport = run(["materials", sample, "--json", "--arkts-permission-gap-evidence", templateOut]);
    assert.equal(templateReport.status, 0, templateReport.stderr);
    const templatePayload = JSON.parse(templateReport.stdout);
    assert.equal(templatePayload.summary.arktsPermissionGapEvidenceClosedCount, 0);
    assert.equal(templatePayload.summary.arktsPermissionGapEvidenceOpenCount, gapIds.length);
    assert.equal(templatePayload.summary.arktsPermissionGapMissingEvidenceCount, 0);
    assert.equal(templatePayload.summary.arktsPermissionGapEvidencePlaceholderCount, gapIds.length);
    assert.equal(templatePayload.summary.arktsPermissionGapEvidenceReadinessItemCount, gapIds.length);
    assert.equal(templatePayload.arktsPermissionGapEvidenceGate.enabled, false);
    assert.equal(templatePayload.arktsPermissionGapEvidenceGate.ok, true);

    const templateGate = run(["materials", sample, "--json", "--arkts-permission-gap-evidence", templateOut, "--fail-on-arkts-permission-gap-evidence-gaps"]);
    assert.equal(templateGate.status, 2, templateGate.stderr);
    const templateGatePayload = JSON.parse(templateGate.stdout);
    assert.equal(templateGatePayload.arktsPermissionGapEvidenceGate.ok, false);
    assert.equal(templateGatePayload.arktsPermissionGapEvidenceGate.failedGapCount, gapIds.length);
    assert.equal(templateGatePayload.arktsPermissionGapEvidenceGate.openGapCount, gapIds.length);
    assert.equal(templateGatePayload.arktsPermissionGapEvidenceGate.placeholderGapCount, gapIds.length);
    assert.equal(templateGatePayload.arktsPermissionGapEvidenceGate.staleGapCount, 0);
    assert.equal(templateGatePayload.arktsPermissionGapEvidenceGate.failedGapIds.length, gapIds.length);

    const readyEvidenceOut = path.join(tempDir, "arkts-permission-gap-evidence.json");
    const readyEvidence = JSON.parse(JSON.stringify(template));
    Object.entries(readyEvidence.gaps).forEach(([gapId, metadata], index) => {
      metadata.status = "done";
      metadata.result = "passed";
      metadata.reviewer = `arkts-reviewer-${index + 1}`;
      metadata.evidenceRefs = ["docs/privacy-policy.md#arkts-permission-gap-review"];
      metadata.notes = `ready ArkTS permission gap closure evidence for ${gapId}`;
    });
    fs.writeFileSync(readyEvidenceOut, JSON.stringify(readyEvidence, null, 2), "utf-8");
    const readyGate = run(["materials", sample, "--json", "--arkts-permission-gap-evidence", readyEvidenceOut, "--fail-on-arkts-permission-gap-evidence-gaps"]);
    assert.equal(readyGate.status, 0, readyGate.stderr);
    const readyPayload = JSON.parse(readyGate.stdout);
    assert.equal(readyPayload.summary.arktsPermissionGapEvidenceClosedCount, gapIds.length);
    assert.equal(readyPayload.summary.arktsPermissionGapEvidenceOpenCount, 0);
    assert.equal(readyPayload.summary.arktsPermissionGapEvidencePlaceholderCount, 0);
    assert.equal(readyPayload.arktsPermissionGapEvidenceGate.ok, true);
    assert.equal(readyPayload.arktsPermissionGapEvidenceGate.failedGapCount, 0);
    assert.ok(readyPayload.arktsPermissionGaps.every((gap) => gap.evidenceClosure && gap.evidenceClosure.closureReady === true));

    const evidenceRowsOut = path.join(tempDir, "arkts-permission-gaps-with-evidence.jsonl");
    const evidenceRowsResult = run(["materials", sample, "--format", "arkts-permission-gaps-jsonl", "--arkts-permission-gap-evidence", readyEvidenceOut, "--out", evidenceRowsOut]);
    assert.equal(evidenceRowsResult.status, 0, evidenceRowsResult.stderr);
    const evidenceRows = fs.readFileSync(evidenceRowsOut, "utf-8").trim().split(/\r?\n/).map((line) => JSON.parse(line));
    assert.equal(evidenceRows.length, gapIds.length);
    assert.ok(evidenceRows.every((row) => row.gapEvidenceMatched === true && row.gapClosureReady === true));
    assert.ok(evidenceRows.every((row) => row.gapEvidenceReviewer && row.gapEvidenceRefs.includes("docs/privacy-policy.md#arkts-permission-gap-review")));

    const wrongSchemaOut = path.join(tempDir, "wrong-schema-arkts-permission-gap-evidence.json");
    const wrongSchema = JSON.parse(JSON.stringify(readyEvidence));
    wrongSchema.schemaVersion = "arkts-permission-gap-evidence.v0";
    fs.writeFileSync(wrongSchemaOut, JSON.stringify(wrongSchema, null, 2), "utf-8");
    const wrongSchemaJson = run(["materials", sample, "--json", "--arkts-permission-gap-evidence", wrongSchemaOut]);
    assert.equal(wrongSchemaJson.status, 1);
    expectJsonError(wrongSchemaJson, "invalid_config", /schemaVersion must be arkts-permission-gap-evidence\.v1/);

    const wrongProjectPathOut = path.join(tempDir, "wrong-project-path-arkts-permission-gap-evidence.json");
    const wrongProjectPath = JSON.parse(JSON.stringify(readyEvidence));
    wrongProjectPath.projectPath = path.join(ROOT, "examples", "android-native");
    fs.writeFileSync(wrongProjectPathOut, JSON.stringify(wrongProjectPath, null, 2), "utf-8");
    const wrongProjectPathJson = run(["materials", sample, "--json", "--arkts-permission-gap-evidence", wrongProjectPathOut]);
    assert.equal(wrongProjectPathJson.status, 1);
    expectJsonError(wrongProjectPathJson, "invalid_config", /projectPath must match current project/);

    for (const [fileName, evidenceRef, pattern] of [
      ["url-ref.json", "https://example.com/evidence", /must be a relative project path/],
      ["absolute-ref.json", path.join(ROOT, "README.md"), /must be a relative project path/],
      ["outside-ref.json", "../README.md", /must stay within current project/]
    ]) {
      const invalidRef = JSON.parse(JSON.stringify(readyEvidence));
      invalidRef.gaps[gapIds[0]].evidenceRefs = [evidenceRef];
      const invalidRefOut = path.join(tempDir, fileName);
      fs.writeFileSync(invalidRefOut, JSON.stringify(invalidRef, null, 2), "utf-8");
      const invalidRefJson = run(["materials", sample, "--json", "--arkts-permission-gap-evidence", invalidRefOut]);
      assert.equal(invalidRefJson.status, 1);
      expectJsonError(invalidRefJson, "invalid_config", pattern);
    }

    const partialEvidenceOut = path.join(tempDir, "partial-arkts-permission-gap-evidence.json");
    const partialEvidence = {
      schemaVersion: "arkts-permission-gap-evidence.v1",
      projectPath: template.projectPath,
      gaps: {
        [gapIds[0]]: readyEvidence.gaps[gapIds[0]],
        "arkts-permission-gap:stale:ohos-permission-camera:old-file-ets:99": {
          status: "done",
          result: "passed",
          reviewer: "stale-reviewer",
          evidenceRefs: ["docs/privacy-policy.md#stale"],
          notes: "stale evidence mapping"
        }
      }
    };
    fs.writeFileSync(partialEvidenceOut, JSON.stringify(partialEvidence, null, 2), "utf-8");
    const partialGate = run(["materials", sample, "--json", "--arkts-permission-gap-evidence", partialEvidenceOut, "--fail-on-arkts-permission-gap-evidence-gaps"]);
    assert.equal(partialGate.status, 2, partialGate.stderr);
    const partialPayload = JSON.parse(partialGate.stdout);
    assert.equal(partialPayload.summary.arktsPermissionGapEvidenceClosedCount, 1);
    assert.equal(partialPayload.summary.arktsPermissionGapEvidenceOpenCount, gapIds.length - 1);
    assert.equal(partialPayload.summary.arktsPermissionGapStaleEvidenceMappingCount, 1);
    assert.equal(partialPayload.arktsPermissionGapEvidenceGate.staleGapIds.length, 1);
    assert.equal(partialPayload.arktsPermissionGapEvidenceGate.failedGapCount, gapIds.length);

    const readinessJsonlOut = path.join(tempDir, "arkts-permission-gap-evidence-readiness.jsonl");
    const readinessCsvOut = path.join(tempDir, "arkts-permission-gap-evidence-readiness.csv");
    const readinessJsonl = run(["materials", sample, "--format", "arkts-permission-gap-evidence-readiness-jsonl", "--arkts-permission-gap-evidence", partialEvidenceOut, "--out", readinessJsonlOut]);
    assert.equal(readinessJsonl.status, 0, readinessJsonl.stderr);
    const readinessRows = fs.readFileSync(readinessJsonlOut, "utf-8").trim().split(/\r?\n/).map((line) => JSON.parse(line));
    assert.equal(readinessRows.length, gapIds.length);
    assert.ok(readinessRows.every((row) => row.recordType === "arkts_permission_gap_evidence_readiness_item" && row.schemaVersion === "arkts-permission-gap-evidence-readiness.v1"));
    assert.ok(readinessRows.some((row) => row.type === "stale_gap_evidence_mapping"));
    assert.ok(readinessRows.some((row) => row.type === "missing_gap_evidence"));

    const readinessCsv = run(["materials", sample, "--format", "arkts-permission-gap-evidence-readiness-csv", "--arkts-permission-gap-evidence", partialEvidenceOut, "--out", readinessCsvOut]);
    assert.equal(readinessCsv.status, 0, readinessCsv.stderr);
    const readinessCsvContent = fs.readFileSync(readinessCsvOut, "utf-8");
    assert.ok(readinessCsvContent.startsWith("recordType,schemaVersion,generatedAt,tool,version,projectPath,gapEvidencePath"));
    assert.ok(readinessCsvContent.includes("stale_gap_evidence_mapping"));
    assert.ok(readinessCsvContent.includes("missing_gap_evidence"));
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("scan uni-app project detects uni-app, map and file access", () => {
  const result = run(["scan", "examples/uniapp-risky", "--json"]);
  assert.equal(result.status, 0, result.stderr);
  const report = JSON.parse(result.stdout);
  assert.ok(report.scan.stacks.includes("uni-app"));
  assert.ok(report.scan.capabilities.includes("地图定位"));
  assert.ok(report.scan.capabilities.includes("文件访问"));
  assert.ok(report.findings.some((finding) => finding.ruleId === "stack.uniapp"));
});

test("scan Android native project detects manifest, Gradle dependencies and isolated Android permission risks", () => {
  const result = run(["scan", "examples/android-native", "--json"]);
  assert.equal(result.status, 0, result.stderr);
  const report = JSON.parse(result.stdout);
  assert.ok(report.scan.stacks.includes("Android"));
  assert.ok(report.scan.detectedFiles.includes("build.gradle"));
  assert.ok(report.scan.detectedFiles.includes(path.join("app", "build.gradle")));
  assert.ok(report.scan.detectedFiles.includes(path.join("app", "src", "main", "AndroidManifest.xml")));
  assert.equal(report.scan.androidManifest.packageName, "com.example.androidnative");
  assert.ok(report.scan.androidManifest.permissions.includes("android.permission.ACCESS_FINE_LOCATION"));
  assert.ok(report.scan.androidManifest.permissions.includes("android.permission.ACCESS_BACKGROUND_LOCATION"));
  assert.ok(report.scan.androidManifest.permissions.includes("android.permission.FOREGROUND_SERVICE_LOCATION"));
  assert.ok(report.scan.androidManifest.permissions.includes("android.permission.CAMERA"));
  assert.ok(report.scan.androidManifest.permissions.includes("android.permission.READ_MEDIA_IMAGES"));
  assert.ok(report.scan.androidManifest.permissions.includes("android.permission.READ_MEDIA_VISUAL_USER_SELECTED"));
  assert.ok(report.scan.androidManifest.permissions.includes("android.permission.POST_NOTIFICATIONS"));
  assert.ok(report.scan.androidManifest.permissions.includes("android.permission.BLUETOOTH_SCAN"));
  assert.ok(report.scan.androidManifest.permissions.includes("android.permission.BLUETOOTH_CONNECT"));
  assert.ok(report.scan.androidManifest.permissions.includes("android.permission.NFC"));
  assert.ok(report.scan.androidManifest.permissions.includes("android.permission.USE_BIOMETRIC"));
  assert.ok(report.scan.androidManifest.permissions.includes("android.permission.USE_FINGERPRINT"));
  assert.ok(report.scan.androidManifest.usesFeatures.some((item) => item.name === "android.hardware.bluetooth_le" && item.required === "true"));
  assert.ok(report.scan.androidManifest.usesFeatures.some((item) => item.name === "android.hardware.nfc" && item.required === "false"));
  assert.ok(report.scan.androidManifest.components.some((item) => item.type === "activity" && item.name === ".MainActivity" && item.exported === "true" && item.intentFilters === 3));
  assert.ok(report.scan.androidManifest.components.some((item) => item.type === "activity" && item.name === ".DeviceCapabilityActivity" && item.exported === "false"));
  assert.ok(report.scan.androidManifest.components.some((item) => item.type === "activity" && item.name === ".SecurityAuthActivity" && item.exported === "false"));
  assert.ok(report.scan.androidManifest.components.some((item) => item.type === "activity" && item.name === ".MainActivity" && item.deepLinkCount === 2));
  assert.ok(report.scan.androidManifest.components.some((item) => item.type === "activity" && item.name === ".MainActivity" && item.shareIntentCount === 1));
  assert.ok(report.scan.androidDeepLinks.some((item) => {
    return item.componentName === ".MainActivity" &&
      item.scheme === "https" &&
      item.host === "app.example.com" &&
      item.pathPrefix === "/pay/callback" &&
      item.autoVerify === true &&
      item.browsable === true &&
      item.migrationRisk === "verified_app_link";
  }));
  assert.ok(report.scan.androidDeepLinks.some((item) => {
    return item.componentName === ".MainActivity" &&
      item.scheme === "androidnative" &&
      item.host === "oauth" &&
      item.path === "/callback" &&
      item.migrationRisk === "custom_scheme_link";
  }));
  assert.equal(report.scan.deepLinkValidationSignals.length, 0);
  assert.equal(report.scan.deepLinkValidationIssues.length, 1);
  assert.equal(report.scan.deepLinkValidationIssues[0].type, "missing_deep_link_closure_evidence");
  assert.ok(report.scan.deepLinkValidationIssues[0].requiredSignals.includes("intent_uri_handler"));
  assert.ok(report.scan.deepLinkValidationIssues[0].requiredSignals.includes("uri_parameter_parsing"));
  assert.ok(report.scan.deepLinkValidationIssues[0].triggeringLinks.some((item) => item.scheme === "androidnative" && item.host === "oauth"));
  assert.ok(report.scan.androidWebViewSignals.some((item) => item.signal === "webview_instance" && item.api === "android.webkit.WebView"));
  assert.ok(report.scan.androidWebViewSignals.some((item) => item.signal === "javascript_enabled" && item.api === "setJavaScriptEnabled" && item.migrationRisk === "jsbridge_surface"));
  assert.ok(report.scan.androidWebViewSignals.some((item) => item.signal === "js_bridge" && item.api === "addJavascriptInterface" && item.topics.includes("jsbridge")));
  assert.ok(report.scan.androidWebViewSignals.some((item) => item.signal === "evaluate_javascript" && item.api === "evaluateJavascript"));
  assert.ok(report.scan.androidWebViewSignals.some((item) => item.signal === "url_loading" && item.api === "loadUrl" && item.migrationRisk === "navigation_callback"));
  assert.ok(report.scan.androidWebViewSignals.some((item) => item.signal === "file_chooser" && item.api === "onShowFileChooser" && item.migrationRisk === "file_upload"));
  assert.ok(report.scan.androidWebViewSignals.some((item) => item.signal === "download_listener" && item.api === "setDownloadListener" && item.migrationRisk === "file_download"));
  assert.ok(report.scan.androidWebViewSignals.some((item) => item.signal === "dom_storage" && item.api === "setDomStorageEnabled"));
  assert.ok(report.scan.androidWebViewSignals.some((item) => item.signal === "mixed_content" && item.api === "setMixedContentMode"));
  assert.ok(report.scan.androidWebViewSignals.some((item) => item.signal === "third_party_cookies" && item.api === "setAcceptThirdPartyCookies"));
  assert.ok(report.scan.androidWebViewSignals.some((item) => item.signal === "file_access" && item.api === "setAllowFileAccess"));
  assert.ok(Array.isArray(report.scan.sdkRuntimeSignals));
  assert.ok(report.scan.sdkRuntimeSignals.some((item) => item.kind === "analytics" && item.matrixId === "firebase-analytics" && item.signal === "analytics_event" && item.api === "logEvent"));
  assert.ok(report.scan.sdkRuntimeSignals.some((item) => item.kind === "analytics" && item.matrixId === "firebase-analytics" && item.signal === "analytics_collection_toggle"));
  assert.ok(report.scan.sdkRuntimeSignals.some((item) => item.kind === "analytics" && item.matrixId === "firebase-analytics" && item.signal === "analytics_consent_control" && item.api === "FirebaseAnalytics.setConsent" && item.topics.includes("privacy_consent")));
  assert.ok(report.scan.sdkRuntimeSignals.some((item) => item.kind === "crash_reporting" && item.matrixId === "firebase-crashlytics" && item.signal === "crash_exception_recording" && item.api === "recordException"));
  assert.ok(report.scan.sdkRuntimeSignals.some((item) => item.kind === "crash_reporting" && item.matrixId === "firebase-crashlytics" && item.signal === "crash_collection_toggle"));
  assert.ok(report.scan.sdkRuntimeSignals.some((item) => item.kind === "crash_reporting" && item.matrixId === "firebase-crashlytics" && item.signal === "crash_unsent_report_control" && item.api === "Crashlytics unsent reports"));
  assert.ok(report.scan.sdkRuntimeSignals.some((item) => item.kind === "ads" && item.matrixId === "google-mobile-ads" && item.signal === "ads_initialization" && item.api === "MobileAds.initialize"));
  assert.ok(report.scan.sdkRuntimeSignals.some((item) => item.kind === "ads" && item.matrixId === "google-mobile-ads" && item.signal === "ads_load" && item.api === "loadAd"));
  assert.ok(report.scan.sdkRuntimeSignals.some((item) => item.kind === "ads" && item.matrixId === "google-mobile-ads" && item.signal === "ads_request_configuration" && item.api === "MobileAds.setRequestConfiguration"));
  assert.ok(report.scan.sdkRuntimeSignals.some((item) => item.kind === "ads" && item.matrixId === "google-mobile-ads" && item.signal === "ads_privacy_control" && item.api === "RequestConfiguration privacy controls" && item.topics.includes("privacy_consent")));
  assert.equal(report.scan.webViewValidationSignals.length, 0);
  assert.equal(report.scan.webViewValidationIssues.length, 1);
  assert.ok(report.scan.webViewValidationIssues[0].requiredSignals.includes("navigation_allowlist"));
  assert.ok(report.scan.webViewValidationIssues[0].requiredSignals.includes("file_chooser_callback"));
  assert.ok(report.scan.androidLocationSignals.some((item) => item.signal === "background_location_permission" && item.api === "android.permission.ACCESS_BACKGROUND_LOCATION" && item.migrationRisk === "background_location_permission"));
  assert.ok(report.scan.androidLocationSignals.some((item) => item.signal === "foreground_location_service" && item.api === "android:foregroundServiceType=location" && item.migrationRisk === "foreground_location_service"));
  assert.ok(report.scan.androidLocationSignals.some((item) => item.signal === "fused_location_client" && item.api === "FusedLocationProviderClient"));
  assert.ok(report.scan.androidLocationSignals.some((item) => item.signal === "continuous_location_updates" && item.api === "requestLocationUpdates" && item.migrationRisk === "continuous_location_tracking"));
  assert.ok(report.scan.androidLocationSignals.some((item) => item.signal === "current_location_request" && item.api === "getCurrentLocation"));
  assert.ok(report.scan.androidLocationSignals.some((item) => item.signal === "last_known_location" && item.api === "getLastLocation"));
  assert.ok(report.scan.androidLocationSignals.some((item) => item.signal === "high_accuracy_location" && item.api === "PRIORITY_HIGH_ACCURACY"));
  assert.ok(report.scan.androidLocationSignals.some((item) => item.signal === "platform_location_manager" && item.api === "LocationManager"));
  assert.ok(report.scan.androidLocationSignals.some((item) => item.signal === "geofencing" && item.api === "GeofencingClient" && item.migrationRisk === "geofence_background_trigger"));
  assert.equal(report.scan.locationValidationSignals.length, 0);
  assert.equal(report.scan.locationValidationIssues.length, 1);
  assert.equal(report.scan.locationValidationIssues[0].type, "missing_location_closure_evidence");
  assert.ok(report.scan.locationValidationIssues[0].requiredSignals.includes("permission_state_handling"));
  assert.ok(report.scan.locationValidationIssues[0].requiredSignals.includes("precision_fallback_handling"));
  assert.ok(report.scan.locationValidationIssues[0].requiredSignals.includes("provider_gms_fallback"));
  assert.ok(report.scan.locationValidationIssues[0].requiredSignals.includes("location_result_error_handling"));
  assert.ok(report.scan.locationValidationIssues[0].requiredSignals.includes("update_lifecycle_cleanup"));
  assert.ok(report.scan.locationValidationIssues[0].requiredSignals.includes("geofence_transition_handling"));
  assert.ok(report.scan.locationValidationIssues[0].requiredSignals.includes("battery_frequency_governance"));
  assert.ok(report.scan.locationValidationIssues[0].requiredSignals.includes("location_matrix_test_evidence"));
  assert.ok(report.scan.locationValidationIssues[0].triggeringSignals.some((item) => item.signal === "background_location_permission"));
  assert.ok(report.scan.locationValidationIssues[0].triggeringSignals.some((item) => item.signal === "continuous_location_updates"));
  assert.ok(report.scan.locationValidationIssues[0].triggeringSignals.some((item) => item.signal === "geofencing"));
  assert.ok(report.scan.androidMapSignals.some((item) => item.kind === "dependency" && item.signal === "map_sdk_dependency" && item.api === "Google Maps SDK for Android" && item.migrationRisk === "map_sdk_runtime"));
  assert.ok(report.scan.androidMapSignals.some((item) => item.signal === "mapview_container" && item.api === "MapView" && item.migrationRisk === "mapview_lifecycle"));
  assert.ok(report.scan.androidMapSignals.some((item) => item.signal === "map_ready_callback" && item.api === "getMapAsync"));
  assert.ok(report.scan.androidMapSignals.some((item) => item.signal === "google_map_controller" && item.api === "GoogleMap"));
  assert.ok(report.scan.androidMapSignals.some((item) => item.signal === "map_marker_overlay" && item.api === "MarkerOptions"));
  assert.ok(report.scan.androidMapSignals.some((item) => item.signal === "map_camera_viewport" && item.api === "CameraUpdateFactory"));
  assert.ok(report.scan.androidMapSignals.some((item) => item.signal === "map_shape_overlay" && item.api === "PolylineOptions"));
  assert.ok(report.scan.androidMapSignals.some((item) => item.signal === "map_ui_settings" && item.api === "UiSettings"));
  assert.ok(report.scan.mapValidationSignals.some((item) => item.signal === "map_ready_loaded_callback"));
  assert.ok(report.scan.mapValidationSignals.some((item) => item.signal === "marker_overlay_verification"));
  assert.ok(report.scan.mapValidationSignals.some((item) => item.signal === "camera_viewport_verification"));
  assert.equal(report.scan.mapValidationIssues.length, 1);
  assert.equal(report.scan.mapValidationIssues[0].type, "missing_map_sdk_closure_evidence");
  assert.ok(report.scan.mapValidationIssues[0].requiredSignals.includes("map_lifecycle_forwarding"));
  assert.ok(report.scan.mapValidationIssues[0].requiredSignals.includes("map_load_error_fallback"));
  assert.ok(report.scan.mapValidationIssues[0].requiredSignals.includes("offline_or_network_fallback"));
  assert.ok(report.scan.mapValidationIssues[0].requiredSignals.includes("map_matrix_test_evidence"));
  assert.ok(report.scan.mapValidationIssues[0].triggeringSignals.some((item) => item.signal === "map_sdk_dependency"));
  assert.ok(report.scan.androidManifest.components.some((item) => item.type === "service" && item.name === ".PushBridgeService"));
  assert.ok(report.scan.androidManifest.components.some((item) => item.type === "service" && item.name === ".LocationTrackingService" && item.foregroundServiceType === "location"));
  assert.ok(report.scan.androidManifest.components.some((item) => item.type === "service" && item.name === ".DailySyncJobService" && item.permission === "android.permission.BIND_JOB_SERVICE"));
  assert.ok(report.scan.androidManifest.components.some((item) => {
    return item.type === "provider" &&
      item.name === ".SharedFileProvider" &&
      item.authorities === "com.example.androidnative.files" &&
      item.grantUriPermissions === "true" &&
      item.pathPermissionCount === 1;
  }));
  assert.ok(report.scan.androidNotificationSignals.some((item) => item.kind === "permission" && item.name === "android.permission.POST_NOTIFICATIONS" && item.migrationRisk === "notification_permission"));
  assert.ok(report.scan.androidNotificationSignals.some((item) => item.kind === "component" && item.name === ".PushBridgeService" && item.migrationRisk === "push_service"));
  assert.ok(report.scan.androidNotificationSignals.some((item) => item.kind === "dependency" && item.name === "com.google.firebase:firebase-messaging:24.0.0" && item.migrationRisk === "push_sdk"));
  assert.equal(report.scan.notificationPushValidationSignals.length, 0);
  assert.equal(report.scan.notificationPushValidationIssues.length, 1);
  assert.equal(report.scan.notificationPushValidationIssues[0].dependency, "com.google.firebase:firebase-messaging:24.0.0");
  assert.ok(report.scan.notificationPushValidationIssues[0].requiredSignals.includes("message_received"));
  assert.ok(report.scan.notificationPushValidationIssues[0].requiredSignals.includes("notification_permission_state_handling"));
  assert.ok(report.scan.notificationPushValidationIssues[0].requiredSignals.includes("token_lifecycle_binding"));
  assert.ok(report.scan.notificationPushValidationIssues[0].requiredSignals.includes("message_dedup_idempotency"));
  assert.ok(report.scan.notificationPushValidationIssues[0].requiredSignals.includes("offline_retry_compensation"));
  assert.ok(report.scan.notificationPushValidationIssues[0].requiredSignals.includes("click_payload_validation"));
  assert.ok(report.scan.notificationPushValidationIssues[0].requiredSignals.includes("notification_push_matrix_evidence"));
  assert.ok(report.scan.notificationPushValidationIssues[0].requiredPattern.includes("resilience"));
  assert.ok(report.scan.notificationPushValidationIssues[0].triggeringSignals.some((item) => item.kind === "dependency" && item.name === "com.google.firebase:firebase-messaging:24.0.0"));
  assert.ok(report.scan.notificationPushValidationIssues[0].triggeringSignals.some((item) => item.kind === "permission" && item.name === "android.permission.POST_NOTIFICATIONS"));
  assert.ok(report.scan.androidStorageSignals.some((item) => item.kind === "permission" && item.name === "android.permission.READ_EXTERNAL_STORAGE" && item.migrationRisk === "external_storage_permission"));
  assert.ok(report.scan.androidStorageSignals.some((item) => item.kind === "provider" && item.name === ".SharedFileProvider" && item.migrationRisk === "provider_uri_file_share"));
  assert.ok(report.scan.androidStorageSignals.some((item) => item.kind === "dependency" && item.name === "androidx.documentfile:documentfile:1.0.1" && item.migrationRisk === "file_media_dependency"));
  assert.ok(report.scan.storageFileValidationSignals.some((item) => item.signal === "provider_uri_grant_handling"));
  assert.equal(report.scan.storageFileValidationIssues.length, 1);
  assert.equal(report.scan.storageFileValidationIssues[0].type, "missing_storage_file_closure_evidence");
  assert.ok(report.scan.storageFileValidationIssues[0].requiredSignals.includes("content_uri_stream_handling"));
  assert.ok(report.scan.storageFileValidationIssues[0].triggeringSignals.some((item) => item.kind === "provider" && item.name === ".SharedFileProvider"));
  assert.ok(report.scan.androidMediaSignals.some((item) => item.kind === "permission" && item.name === "android.permission.CAMERA" && item.migrationRisk === "camera_permission"));
  assert.ok(report.scan.androidMediaSignals.some((item) => item.kind === "permission" && item.name === "android.permission.READ_MEDIA_VISUAL_USER_SELECTED" && item.migrationRisk === "selected_media_access"));
  assert.ok(report.scan.androidMediaSignals.some((item) => item.kind === "source_media_call" && item.signal === "camera_image_capture_intent" && item.api === "MediaStore.ACTION_IMAGE_CAPTURE" && item.migrationRisk === "camera_capture_intent"));
  assert.ok(report.scan.androidMediaSignals.some((item) => item.kind === "source_media_call" && item.signal === "android_photo_picker" && item.api === "ActivityResultContracts.PickVisualMedia" && item.migrationRisk === "android_photo_picker"));
  assert.ok(report.scan.androidMediaSignals.some((item) => item.kind === "source_media_call" && item.signal === "camerax_runtime" && item.api === "CameraX" && item.migrationRisk === "camerax_runtime"));
  assert.ok(report.scan.androidMediaSignals.some((item) => item.kind === "source_media_call" && item.signal === "media_metadata_exif" && item.api === "ExifInterface" && item.migrationRisk === "media_metadata_privacy"));
  assert.ok(report.scan.androidMediaSignals.some((item) => item.kind === "dependency" && item.name === "androidx.camera:camera-core:1.4.1" && item.migrationRisk === "camerax_runtime"));
  assert.ok(report.scan.mediaPickerValidationSignals.some((item) => item.signal === "activity_result_callback_handling"));
  assert.ok(report.scan.mediaPickerValidationSignals.some((item) => item.signal === "capture_output_uri"));
  assert.ok(report.scan.mediaPickerValidationSignals.some((item) => item.signal === "camerax_lifecycle_handling"));
  assert.equal(report.scan.mediaPickerValidationIssues.length, 1);
  assert.equal(report.scan.mediaPickerValidationIssues[0].type, "missing_media_picker_closure_evidence");
  assert.ok(report.scan.mediaPickerValidationIssues[0].requiredSignals.includes("media_uri_processing"));
  assert.ok(report.scan.mediaPickerValidationIssues[0].requiredSignals.includes("mime_size_validation"));
  assert.ok(report.scan.mediaPickerValidationIssues[0].triggeringSignals.some((item) => item.signal === "android_photo_picker"));
  assert.ok(report.scan.androidDeviceCapabilitySignals.some((item) => item.kind === "permission" && item.name === "android.permission.BLUETOOTH_SCAN" && item.migrationRisk === "bluetooth_runtime_permission"));
  assert.ok(report.scan.androidDeviceCapabilitySignals.some((item) => item.kind === "manifest_feature" && item.name === "android.hardware.bluetooth_le" && item.migrationRisk === "device_feature_requirement"));
  assert.ok(report.scan.androidDeviceCapabilitySignals.some((item) => item.kind === "source_device_call" && item.signal === "ble_scanner" && item.api === "BluetoothLeScanner" && item.migrationRisk === "ble_scan_runtime"));
  assert.ok(report.scan.androidDeviceCapabilitySignals.some((item) => item.kind === "source_device_call" && item.signal === "ble_gatt_client" && item.api === "BluetoothGatt" && item.migrationRisk === "ble_gatt_connection"));
  assert.ok(report.scan.androidDeviceCapabilitySignals.some((item) => item.kind === "source_device_call" && item.signal === "nfc_adapter_access" && item.api === "NfcAdapter" && item.migrationRisk === "nfc_tag_dispatch"));
  assert.ok(report.scan.androidDeviceCapabilitySignals.some((item) => item.kind === "source_device_call" && item.signal === "barcode_scanner_runtime" && item.api === "BarcodeScanner" && item.migrationRisk === "barcode_camera_runtime"));
  assert.ok(report.scan.androidDeviceCapabilitySignals.some((item) => item.kind === "dependency" && item.name === "com.google.mlkit:barcode-scanning:17.3.0" && item.migrationRisk === "mlkit_barcode_dependency"));
  assert.ok(report.scan.deviceCapabilityValidationSignals.some((item) => item.signal === "gatt_connection_lifecycle"));
  assert.ok(report.scan.deviceCapabilityValidationSignals.some((item) => item.signal === "nfc_tag_error_recovery"));
  assert.equal(report.scan.deviceCapabilityValidationIssues.length, 1);
  assert.equal(report.scan.deviceCapabilityValidationIssues[0].type, "missing_device_capability_closure_evidence");
  assert.ok(report.scan.deviceCapabilityValidationIssues[0].requiredSignals.includes("permission_state_handling"));
  assert.ok(report.scan.deviceCapabilityValidationIssues[0].requiredSignals.includes("hardware_state_fallback"));
  assert.ok(report.scan.deviceCapabilityValidationIssues[0].requiredSignals.includes("ble_scan_callback_handling"));
  assert.ok(report.scan.deviceCapabilityValidationIssues[0].requiredSignals.includes("gatt_connection_lifecycle"));
  assert.ok(report.scan.deviceCapabilityValidationIssues[0].requiredSignals.includes("nfc_tag_error_recovery"));
  assert.ok(report.scan.deviceCapabilityValidationIssues[0].requiredSignals.includes("barcode_result_error_handling"));
  assert.ok(report.scan.deviceCapabilityValidationIssues[0].requiredSignals.includes("device_matrix_test_evidence"));
  assert.ok(report.scan.deviceCapabilityValidationIssues[0].triggeringSignals.some((item) => item.signal === "ble_scanner"));
  assert.ok(report.scan.deviceCapabilityValidationIssues[0].triggeringSignals.some((item) => item.signal === "ble_gatt_client"));
  assert.ok(report.scan.deviceCapabilityValidationIssues[0].triggeringSignals.some((item) => item.signal === "nfc_adapter_access"));
  assert.ok(report.scan.deviceCapabilityValidationIssues[0].triggeringSignals.some((item) => item.signal === "barcode_scanner_runtime"));
  assert.ok(report.scan.androidSecuritySignals.some((item) => item.kind === "permission" && item.name === "android.permission.USE_BIOMETRIC" && item.migrationRisk === "biometric_permission"));
  assert.ok(report.scan.androidSecuritySignals.some((item) => item.kind === "source_security_call" && item.signal === "biometric_prompt_auth" && item.api === "BiometricPrompt" && item.migrationRisk === "biometric_prompt_auth"));
  assert.ok(report.scan.androidSecuritySignals.some((item) => item.kind === "source_security_call" && item.signal === "android_keystore_access" && item.api === "AndroidKeyStore" && item.migrationRisk === "android_keystore_access"));
  assert.ok(report.scan.androidSecuritySignals.some((item) => item.kind === "source_security_call" && item.signal === "user_auth_bound_key" && item.api === "setUserAuthenticationRequired" && item.migrationRisk === "user_auth_bound_key"));
  assert.ok(report.scan.androidSecuritySignals.some((item) => item.kind === "source_security_call" && item.signal === "encrypted_shared_preferences" && item.api === "EncryptedSharedPreferences" && item.migrationRisk === "encrypted_local_storage"));
  assert.ok(report.scan.androidSecuritySignals.some((item) => item.kind === "source_security_call" && item.signal === "tink_crypto_runtime" && item.api === "Tink" && item.migrationRisk === "tink_keyset_crypto"));
  assert.ok(report.scan.androidSecuritySignals.some((item) => item.kind === "dependency" && item.name === "androidx.biometric:biometric:1.2.0-alpha05" && item.migrationRisk === "biometric_prompt_auth"));
  assert.ok(report.scan.securityAuthValidationSignals.some((item) => item.signal === "keystore_key_lifecycle"));
  assert.ok(report.scan.securityAuthValidationSignals.some((item) => item.signal === "encrypted_storage_lifecycle"));
  assert.ok(report.scan.securityAuthValidationSignals.some((item) => item.signal === "crypto_test_vector_evidence"));
  assert.equal(report.scan.securityAuthValidationIssues.length, 1);
  assert.equal(report.scan.securityAuthValidationIssues[0].type, "missing_security_auth_closure_evidence");
  assert.ok(report.scan.securityAuthValidationIssues[0].requiredSignals.includes("authentication_callback_handling"));
  assert.ok(report.scan.securityAuthValidationIssues[0].requiredSignals.includes("authenticator_capability_fallback"));
  assert.ok(report.scan.securityAuthValidationIssues[0].requiredSignals.includes("key_invalidation_recovery"));
  assert.ok(report.scan.securityAuthValidationIssues[0].requiredSignals.includes("secure_storage_error_recovery"));
  assert.ok(report.scan.securityAuthValidationIssues[0].requiredSignals.includes("security_matrix_test_evidence"));
  assert.ok(report.scan.securityAuthValidationIssues[0].triggeringSignals.some((item) => item.signal === "biometric_prompt_auth"));
  assert.ok(report.scan.securityAuthValidationIssues[0].triggeringSignals.some((item) => item.signal === "android_keystore_access"));
  assert.ok(report.scan.securityAuthValidationIssues[0].triggeringSignals.some((item) => item.signal === "encrypted_shared_preferences"));
  assert.ok(report.scan.securityAuthValidationIssues[0].triggeringSignals.some((item) => item.signal === "tink_crypto_runtime"));
  assert.ok(report.scan.androidShareIntents.some((item) => {
    return item.kind === "manifest_share_target" &&
      item.componentName === ".MainActivity" &&
      item.action === "android.intent.action.SEND" &&
      item.mimeType === "image/*" &&
      item.migrationRisk === "inbound_share_target";
  }));
  assert.ok(report.scan.androidShareIntents.some((item) => item.kind === "source_share_call" && item.sourcePattern === "file_stream_share" && item.usesFileProvider === true && item.migrationRisk === "file_uri_share"));
  assert.ok(report.scan.androidShareIntents.some((item) => item.kind === "source_share_call" && item.sourcePattern === "mime_type" && item.mimeType === "image/png" && item.migrationRisk === "file_uri_share"));
  assert.ok(report.scan.androidShareIntents.some((item) => item.kind === "source_share_call" && item.sourcePattern === "uri_read_grant" && item.grantsReadPermission === true && item.migrationRisk === "uri_permission_grant"));
  assert.ok(report.scan.androidShareIntents.some((item) => item.kind === "source_share_call" && item.sourcePattern === "sharesheet_chooser" && item.migrationRisk === "sharesheet_flow"));
  assert.ok(report.scan.shareIntentValidationSignals.some((item) => item.signal === "inbound_share_payload_handling"));
  assert.ok(report.scan.shareIntentValidationSignals.some((item) => item.signal === "uri_grant_lifecycle"));
  assert.ok(report.scan.shareIntentValidationSignals.some((item) => item.signal === "mime_size_validation"));
  assert.equal(report.scan.shareIntentValidationIssues.length, 1);
  assert.equal(report.scan.shareIntentValidationIssues[0].type, "missing_share_intent_closure_evidence");
  assert.ok(report.scan.shareIntentValidationIssues[0].requiredSignals.includes("share_no_target_fallback"));
  assert.ok(report.scan.shareIntentValidationIssues[0].requiredSignals.includes("share_result_cancel_handling"));
  assert.ok(report.scan.shareIntentValidationIssues[0].requiredSignals.includes("inbound_share_payload_handling"));
  assert.ok(report.scan.shareIntentValidationIssues[0].requiredSignals.includes("uri_grant_lifecycle"));
  assert.ok(report.scan.shareIntentValidationIssues[0].requiredSignals.includes("mime_size_validation"));
  assert.ok(report.scan.shareIntentValidationIssues[0].requiredSignals.includes("multi_attachment_handling"));
  assert.ok(report.scan.shareIntentValidationIssues[0].requiredSignals.includes("share_target_matrix_evidence"));
  assert.ok(report.scan.shareIntentValidationIssues[0].triggeringSignals.some((item) => item.sourcePattern === "file_stream_share"));
  assert.ok(report.scan.shareIntentValidationIssues[0].triggeringSignals.some((item) => item.sourcePattern === "sharesheet_chooser"));
  assert.ok(report.scan.androidProviderBoundaries.some((item) => {
    return item.name === ".SharedFileProvider" &&
      item.authorities === "com.example.androidnative.files" &&
      item.readPermission === "com.example.androidnative.permission.READ_SHARED_DATA" &&
      item.writePermission === "com.example.androidnative.permission.WRITE_SHARED_DATA" &&
      item.grantUriPermissions === "true" &&
      item.grantUriPermissionCount === 1 &&
      item.pathPermissionCount === 1 &&
      item.migrationRisk === "uri_grant_boundary";
  }));
  assert.ok(report.scan.androidBackgroundTaskSignals.some((item) => item.kind === "permission" && item.name === "android.permission.SCHEDULE_EXACT_ALARM" && item.migrationRisk === "exact_alarm_special_access"));
  assert.ok(report.scan.androidBackgroundTaskSignals.some((item) => item.kind === "permission" && item.name === "android.permission.RECEIVE_BOOT_COMPLETED" && item.migrationRisk === "boot_reschedule"));
  assert.ok(report.scan.androidBackgroundTaskSignals.some((item) => item.kind === "manifest_background_task" && item.signal === "boot_reschedule_receiver" && item.componentName === ".BootRescheduleReceiver"));
  assert.ok(report.scan.androidBackgroundTaskSignals.some((item) => item.kind === "manifest_background_task" && item.signal === "jobscheduler_service" && item.componentName === ".DailySyncJobService" && item.migrationRisk === "jobscheduler_platform_job"));
  assert.ok(report.scan.androidBackgroundTaskSignals.some((item) => item.kind === "source_background_task_call" && item.signal === "workmanager_periodic" && item.api === "PeriodicWorkRequest" && item.migrationRisk === "workmanager_persistent_work"));
  assert.ok(report.scan.androidBackgroundTaskSignals.some((item) => item.kind === "source_background_task_call" && item.signal === "alarmmanager_exact" && item.api === "AlarmManager" && item.migrationRisk === "alarm_exact_while_idle"));
  assert.ok(report.scan.androidBackgroundTaskSignals.some((item) => item.kind === "source_background_task_call" && item.signal === "jobscheduler_schedule" && item.api === "JobScheduler" && item.migrationRisk === "jobscheduler_platform_job"));
  assert.ok(report.scan.androidBackgroundTaskSignals.some((item) => item.kind === "dependency" && item.name === "androidx.work:work-runtime:2.10.0" && item.migrationRisk === "workmanager_persistent_work"));
  assert.ok(report.scan.backgroundTaskValidationSignals.some((item) => item.signal === "work_result_retry_handling"));
  assert.ok(report.scan.backgroundTaskValidationSignals.some((item) => item.signal === "unique_work_idempotency"));
  assert.ok(report.scan.backgroundTaskValidationSignals.some((item) => item.signal === "exact_alarm_permission_fallback"));
  assert.ok(report.scan.backgroundTaskValidationSignals.some((item) => item.signal === "alarm_pending_intent_cancellation"));
  assert.ok(report.scan.backgroundTaskValidationSignals.some((item) => item.signal === "battery_doze_policy_evidence"));
  assert.equal(report.scan.backgroundTaskValidationIssues.length, 1);
  assert.equal(report.scan.backgroundTaskValidationIssues[0].type, "missing_background_task_closure_evidence");
  assert.ok(report.scan.backgroundTaskValidationIssues[0].requiredSignals.includes("work_result_retry_handling"));
  assert.ok(report.scan.backgroundTaskValidationIssues[0].requiredSignals.includes("unique_work_idempotency"));
  assert.ok(report.scan.backgroundTaskValidationIssues[0].requiredSignals.includes("constraint_state_fallback"));
  assert.ok(report.scan.backgroundTaskValidationIssues[0].requiredSignals.includes("exact_alarm_permission_fallback"));
  assert.ok(report.scan.backgroundTaskValidationIssues[0].requiredSignals.includes("alarm_pending_intent_cancellation"));
  assert.ok(report.scan.backgroundTaskValidationIssues[0].requiredSignals.includes("boot_reschedule_closure"));
  assert.ok(report.scan.backgroundTaskValidationIssues[0].requiredSignals.includes("foreground_service_notification_lifecycle"));
  assert.ok(report.scan.backgroundTaskValidationIssues[0].requiredSignals.includes("battery_doze_policy_evidence"));
  assert.ok(report.scan.backgroundTaskValidationIssues[0].requiredSignals.includes("background_task_matrix_evidence"));
  assert.ok(report.scan.backgroundTaskValidationIssues[0].triggeringSignals.some((item) => item.signal === "workmanager_periodic"));
  assert.ok(report.scan.backgroundTaskValidationIssues[0].triggeringSignals.some((item) => item.signal === "alarmmanager_exact"));
  assert.ok(report.scan.backgroundTaskValidationIssues[0].triggeringSignals.some((item) => item.signal === "jobscheduler_schedule"));
  assert.ok(report.scan.gradleDependencies.some((item) => item.name === "com.alipay.sdk:alipaysdk-android:15.8.17" && item.configuration === "implementation"));
  assert.ok(report.scan.gradleDependencies.some((item) => item.name === "com.android.billingclient:billing:7.1.1" && item.configuration === "implementation"));
  assert.ok(report.scan.gradleDependencies.some((item) => item.name === "com.google.android.gms:play-services-auth:21.2.0" && item.configuration === "implementation"));
  assert.ok(report.scan.gradleDependencies.some((item) => item.name === "com.google.firebase:firebase-analytics:22.1.2" && item.configuration === "implementation"));
  assert.ok(report.scan.gradleDependencies.some((item) => item.name === "com.google.firebase:firebase-crashlytics:19.2.1" && item.configuration === "implementation"));
  assert.ok(report.scan.gradleDependencies.some((item) => item.name === "com.google.android.gms:play-services-ads:23.5.0" && item.configuration === "implementation"));
  assert.ok(report.scan.gradleDependencies.some((item) => item.name === "androidx.credentials:credentials:1.5.0" && item.configuration === "implementation"));
  assert.ok(report.scan.gradleDependencies.some((item) => item.name === "androidx.documentfile:documentfile:1.0.1" && item.configuration === "implementation"));
  assert.ok(report.scan.gradleDependencies.some((item) => item.name === "com.google.android.gms:play-services-maps:18.2.0" && item.configuration === "implementation"));
  assert.ok(report.scan.gradleDependencies.some((item) => item.name === "androidx.camera:camera-core:1.4.1" && item.configuration === "implementation"));
  assert.ok(report.scan.gradleDependencies.some((item) => item.name === "androidx.work:work-runtime:2.10.0" && item.configuration === "implementation"));
  assert.ok(report.scan.gradleDependencies.some((item) => item.name === "com.google.mlkit:barcode-scanning:17.3.0" && item.configuration === "implementation"));
  assert.ok(report.scan.gradleDependencies.some((item) => item.name === "androidx.biometric:biometric:1.2.0-alpha05" && item.configuration === "implementation"));
  assert.ok(report.scan.gradleDependencies.some((item) => item.name === "androidx.security:security-crypto:1.1.0-alpha06" && item.configuration === "implementation"));
  assert.ok(report.scan.gradleDependencies.some((item) => item.name === "com.google.crypto.tink:tink-android:1.13.0" && item.configuration === "implementation"));
  assert.ok(report.scan.dependencyDetails.some((item) => item.name === "com.alipay.sdk:alipaysdk-android:15.8.17" && item.source === "matrix" && item.kind === "payment"));
  assert.ok(report.scan.dependencyDetails.some((item) => {
    return item.name === "com.android.billingclient:billing:7.1.1" &&
      item.source === "matrix" &&
      item.kind === "iap" &&
      item.matrixId === "google-play-billing" &&
      item.vendor === "Google Play" &&
      item.riskKind === "commercial_iap" &&
      item.topics.includes("iap");
  }));
  assert.ok(report.scan.dependencyDetails.some((item) => {
    return item.name === "com.google.android.gms:play-services-auth:21.2.0" &&
      item.source === "matrix" &&
      item.kind === "account_auth" &&
      item.matrixId === "google-sign-in" &&
      item.vendor === "Google" &&
      item.riskKind === "account_oauth_identity" &&
      item.topics.includes("account");
  }));
  assert.ok(report.scan.dependencyDetails.some((item) => {
    return item.name === "com.google.firebase:firebase-analytics:22.1.2" &&
      item.source === "matrix" &&
      item.kind === "analytics" &&
      item.matrixId === "firebase-analytics" &&
      item.vendor === "Google Firebase" &&
      item.riskKind === "analytics_event_tracking" &&
      item.topics.includes("analytics") &&
      item.topics.includes("device_identifier");
  }));
  assert.ok(report.scan.dependencyDetails.some((item) => {
    return item.name === "com.google.firebase:firebase-crashlytics:19.2.1" &&
      item.source === "matrix" &&
      item.kind === "crash_reporting" &&
      item.matrixId === "firebase-crashlytics" &&
      item.vendor === "Google Firebase" &&
      item.riskKind === "crash_diagnostics" &&
      item.topics.includes("crash_reporting");
  }));
  assert.ok(report.scan.dependencyDetails.some((item) => {
    return item.name === "com.google.android.gms:play-services-ads:23.5.0" &&
      item.source === "matrix" &&
      item.kind === "ads" &&
      item.matrixId === "google-mobile-ads" &&
      item.vendor === "Google AdMob" &&
      item.riskKind === "ads_monetization_attribution" &&
      item.topics.includes("ads") &&
      item.topics.includes("advertising_id");
  }));
  assert.ok(report.scan.dependencyDetails.some((item) => {
    return item.name === "com.google.mlkit:barcode-scanning:17.3.0" &&
      item.source === "matrix" &&
      item.kind === "device_capability" &&
      item.matrixId === "mlkit-barcode" &&
      item.vendor === "Google ML Kit" &&
      item.riskKind === "barcode_camera_runtime" &&
      item.topics.includes("barcode");
  }));
  assert.ok(report.scan.dependencyDetails.some((item) => {
    return item.name === "androidx.biometric:biometric:1.2.0-alpha05" &&
      item.source === "matrix" &&
      item.kind === "security_auth" &&
      item.matrixId === "androidx-biometric" &&
      item.vendor === "AndroidX" &&
      item.riskKind === "biometric_prompt_auth" &&
      item.topics.includes("biometric");
  }));
  assert.ok(report.scan.dependencyDetails.some((item) => {
    return item.name === "androidx.security:security-crypto:1.1.0-alpha06" &&
      item.source === "matrix" &&
      item.kind === "security_auth" &&
      item.matrixId === "androidx-security-crypto" &&
      item.riskKind === "encrypted_local_storage";
  }));
  assert.ok(report.scan.dependencyDetails.some((item) => {
    return item.name === "androidx.credentials:credentials:1.5.0" &&
      item.source === "matrix" &&
      item.kind === "account_auth" &&
      item.matrixId === "android-credential-manager" &&
      item.riskKind === "account_credential_manager";
  }));
  assert.ok(report.scan.dependencyDetails.some((item) => item.name === "com.amap.api:location:6.4.7" && item.source === "matrix" && item.kind === "location"));
  assert.ok(report.scan.dependencyDetails.some((item) => {
    return item.name === "com.google.android.gms:play-services-location:21.3.0" &&
      item.source === "matrix" &&
      item.kind === "location" &&
      item.matrixId === "google-play-services-location" &&
      item.vendor === "Google Play services" &&
      item.riskKind === "fused_location_runtime" &&
      item.topics.includes("device_testing");
  }));
  assert.ok(report.scan.dependencyDetails.some((item) => {
    return item.name === "com.google.android.gms:play-services-maps:18.2.0" &&
      item.source === "matrix" &&
      item.kind === "map" &&
      item.matrixId === "google-maps-android" &&
      item.vendor === "Google Maps Platform" &&
      item.riskKind === "map_sdk_runtime" &&
      item.topics.includes("map");
  }));
  assert.ok(report.scan.dependencyDetails.some((item) => item.name === "com.google.firebase:firebase-messaging:24.0.0" && item.source === "matrix" && item.kind === "push"));
  assert.ok(report.scan.dependencyDetails.some((item) => item.name === "androidx.camera:camera-core:1.4.1" && item.source === "matrix" && item.kind === "file_media" && item.matrixId === "androidx-camerax"));
  assert.ok(report.scan.dependencyDetails.some((item) => item.name === "androidx.work:work-runtime:2.10.0" && item.source === "matrix" && item.kind === "background_task" && item.matrixId === "androidx-workmanager"));
  assert.ok(report.scan.capabilities.includes("IAP/订阅"));
  assert.ok(report.scan.capabilities.includes("账号登录"));
  assert.ok(report.scan.capabilities.includes("相册/相机"));
  assert.ok(report.scan.capabilities.includes("分享/系统 Intent"));
  assert.ok(report.scan.capabilities.includes("WebView"));
  assert.ok(report.scan.capabilities.includes("后台任务"));
  assert.ok(report.scan.capabilities.includes("统计/埋点"));
  assert.ok(report.scan.capabilities.includes("崩溃诊断"));
  assert.ok(report.scan.capabilities.includes("广告变现"));
  assert.ok(report.scan.permissionDetails.some((item) => item.name === "android.permission.ACCESS_FINE_LOCATION" && item.platform === "android" && item.sensitivity === "sensitive"));
  assert.ok(report.findings.some((finding) => finding.ruleId === "stack.android"));
  const androidPermissionFinding = report.findings.find((finding) => finding.ruleId === "android.manifest_sensitive_permissions");
  assert.ok(androidPermissionFinding);
  assert.equal(androidPermissionFinding.properties.permissionPlatform, "android");
  assert.ok(androidPermissionFinding.evidence.some((item) => item.kind === "android.permission.sensitive" && item.details.platform === "android"));
  const androidComponentFinding = report.findings.find((finding) => finding.ruleId === "android.component_entrypoint_migration");
  assert.ok(androidComponentFinding);
  assert.equal(androidComponentFinding.properties.inventory, "component_entrypoint");
  assert.ok(androidComponentFinding.evidence.some((item) => {
    return item.kind === "android.component.entrypoint" &&
      item.details.componentType === "activity" &&
      item.details.name === ".MainActivity" &&
      item.details.exported === "true" &&
      item.details.intentFilters === 3 &&
      item.details.migrationAction.includes("Ability");
  }));
  const androidBackgroundFinding = report.findings.find((finding) => finding.ruleId === "android.background_component_migration");
  assert.ok(androidBackgroundFinding);
  assert.equal(androidBackgroundFinding.properties.inventory, "background_callback_component");
  assert.ok(androidBackgroundFinding.evidence.some((item) => {
    return item.kind === "android.component.background" &&
      item.details.componentType === "service" &&
      item.details.name === ".PushBridgeService" &&
      item.details.migrationRisk === "background_component" &&
      item.details.migrationAction.includes("后台任务");
  }));
  assert.ok(androidBackgroundFinding.evidence.some((item) => {
    return item.kind === "android.component.background" &&
      item.details.componentType === "receiver" &&
      item.details.name === ".PaymentResultReceiver" &&
      item.details.migrationRisk === "callback_component" &&
      item.details.migrationAction.includes("业务回调");
  }));
  const androidBackgroundTaskFinding = report.findings.find((finding) => finding.ruleId === "android.background_task_migration");
  assert.ok(androidBackgroundTaskFinding);
  assert.equal(androidBackgroundTaskFinding.properties.inventory, "background_task_scheduling");
  assert.ok(androidBackgroundTaskFinding.sourceRefs.includes("official.android_workmanager"));
  assert.ok(androidBackgroundTaskFinding.sourceRefs.includes("official.android_alarmmanager"));
  assert.ok(androidBackgroundTaskFinding.sourceRefs.includes("official.harmonyos_background_tasks"));
  assert.ok(androidBackgroundTaskFinding.sourceRefs.includes("community.reddit_android_background_scheduling"));
  assert.ok(androidBackgroundTaskFinding.evidence.some((item) => item.details.signal === "schedule_exact_alarm_permission" && item.details.migrationRisk === "exact_alarm_special_access"));
  assert.ok(androidBackgroundTaskFinding.evidence.some((item) => item.details.signal === "workmanager_periodic" && item.details.api === "PeriodicWorkRequest" && item.details.migrationRisk === "workmanager_persistent_work"));
  assert.ok(androidBackgroundTaskFinding.evidence.some((item) => item.details.signal === "alarmmanager_exact" && item.details.api === "AlarmManager" && item.details.migrationRisk === "alarm_exact_while_idle"));
  const androidBackgroundTaskValidationFinding = report.findings.find((finding) => finding.ruleId === "android.background_task_validation_evidence");
  assert.ok(androidBackgroundTaskValidationFinding);
  assert.equal(androidBackgroundTaskValidationFinding.properties.check, "background_task_closure_evidence");
  assert.ok(androidBackgroundTaskValidationFinding.sourceRefs.includes("official.android_workmanager"));
  assert.ok(androidBackgroundTaskValidationFinding.sourceRefs.includes("official.android_alarmmanager"));
  assert.ok(androidBackgroundTaskValidationFinding.sourceRefs.includes("official.android_jobscheduler"));
  assert.ok(androidBackgroundTaskValidationFinding.sourceRefs.includes("official.harmonyos_background_tasks"));
  assert.ok(androidBackgroundTaskValidationFinding.sourceRefs.includes("community.reddit_android_background_scheduling"));
  assert.ok(androidBackgroundTaskValidationFinding.evidence.some((item) => {
    return item.kind === "android.background_task_validation_missing" &&
      item.details.requiredSignals.includes("background_task_matrix_evidence") &&
      item.details.triggeringSignals.some((signal) => signal.signal === "workmanager_periodic") &&
      item.details.triggeringSignals.some((signal) => signal.signal === "alarmmanager_exact");
  }));
  assert.ok(report.findings.some((finding) => finding.ruleId === "dependency.sdk_matrix_risk"));
  assert.ok(report.findings.some((finding) => finding.ruleId === "dependency.payment_sdk"));
  assert.ok(report.findings.some((finding) => finding.ruleId === "commercial.iap"));
  assert.equal(report.scan.iapValidationIssues.length, 1);
  const iapValidationIssue = report.scan.iapValidationIssues[0];
  assert.equal(iapValidationIssue.type, "missing_purchase_closure_evidence");
  assert.equal(iapValidationIssue.dependency, "com.android.billingclient:billing:7.1.1");
  assert.equal(iapValidationIssue.matrixId, "google-play-billing");
  assert.ok(iapValidationIssue.requiredSignals.includes("acknowledge_purchase"));
  assert.ok(iapValidationIssue.requiredSignals.includes("purchase_token"));
  assert.ok(iapValidationIssue.requiredSignals.includes("server_verification"));
  const iapValidationFinding = report.findings.find((finding) => finding.ruleId === "commercial.iap_validation_evidence");
  assert.ok(iapValidationFinding);
  assert.equal(iapValidationFinding.properties.check, "iap_purchase_closure_evidence");
  assert.ok(iapValidationFinding.evidence.some((item) => {
    return item.kind === "commercial.iap_validation_missing" &&
      item.details.dependency === "com.android.billingclient:billing:7.1.1" &&
      item.details.requiredSignals.includes("purchase_token");
  }));
  assert.ok(report.findings.some((finding) => finding.ruleId === "android.deep_link_migration"));
  assert.ok(report.findings.some((finding) => finding.ruleId === "android.share_intent_migration"));
  assert.ok(report.findings.some((finding) => finding.ruleId === "android.background_task_migration"));
  assert.ok(report.findings.some((finding) => finding.ruleId === "android.background_task_validation_evidence"));
  assert.ok(report.findings.some((finding) => finding.ruleId === "android.media_picker_migration"));
  assert.ok(report.findings.some((finding) => finding.ruleId === "android.media_picker_validation_evidence"));
  assert.ok(report.findings.some((finding) => finding.ruleId === "android.device_capability_migration"));
  assert.ok(report.findings.some((finding) => finding.ruleId === "android.device_capability_validation_evidence"));
  assert.ok(report.findings.some((finding) => finding.ruleId === "android.security_auth_storage_migration"));
  assert.ok(report.findings.some((finding) => finding.ruleId === "android.security_auth_validation_evidence"));
  assert.ok(report.findings.some((finding) => finding.ruleId === "identity.account_auth_migration"));
  assert.equal(report.scan.accountAuthValidationIssues.length, 2);
  assert.ok(report.scan.accountAuthValidationIssues.some((issue) => {
    return issue.type === "missing_account_auth_closure_evidence" &&
      issue.dependency === "com.google.android.gms:play-services-auth:21.2.0" &&
      issue.requiredSignals.includes("id_token_or_auth_code") &&
      issue.requiredSignals.includes("backend_verification");
  }));
  assert.ok(report.scan.accountAuthValidationIssues.some((issue) => {
    return issue.dependency === "androidx.credentials:credentials:1.5.0" &&
      issue.requiredSignals.includes("sign_out") &&
      issue.requiredSignals.includes("revoke_access");
  }));
  const accountAuthValidationFinding = report.findings.find((finding) => finding.ruleId === "identity.account_auth_validation_evidence");
  assert.ok(accountAuthValidationFinding);
  assert.equal(accountAuthValidationFinding.properties.check, "account_auth_closure_evidence");
  assert.ok(accountAuthValidationFinding.evidence.some((item) => {
    return item.kind === "identity.account_auth_validation_missing" &&
      item.details.dependency === "com.google.android.gms:play-services-auth:21.2.0" &&
      item.details.requiredSignals.includes("backend_verification");
  }));
  const androidPaymentFinding = report.findings.find((finding) => finding.ruleId === "dependency.payment_sdk");
  assert.ok(androidPaymentFinding.evidence.some((item) => {
    return item.kind === "dependency.payment_sdk" &&
      item.details.dependency === "com.android.billingclient:billing:7.1.1" &&
      item.details.dependencyKind === "iap";
  }));
  const androidSdkMatrixFinding = report.findings.find((finding) => finding.ruleId === "dependency.sdk_matrix_risk");
  assert.ok(androidSdkMatrixFinding.evidence.some((item) => {
    return item.details.matrixId === "google-play-billing" &&
      item.details.vendor === "Google Play" &&
      item.details.dependencyKind === "iap" &&
      item.details.riskKind === "commercial_iap";
  }));
  const androidDeepLinkFinding = report.findings.find((finding) => finding.ruleId === "android.deep_link_migration");
  assert.ok(androidDeepLinkFinding);
  assert.equal(androidDeepLinkFinding.properties.inventory, "deep_link_app_link");
  assert.ok(androidDeepLinkFinding.evidence.some((item) => {
    return item.details.componentName === ".MainActivity" &&
      item.details.scheme === "https" &&
      item.details.host === "app.example.com" &&
      item.details.pathPrefix === "/pay/callback" &&
      item.details.autoVerify === true &&
      item.details.browsable === true &&
      item.details.migrationRisk === "verified_app_link";
  }));
  assert.ok(androidDeepLinkFinding.evidence.some((item) => {
    return item.details.scheme === "androidnative" &&
      item.details.host === "oauth" &&
      item.details.path === "/callback" &&
      item.details.migrationRisk === "custom_scheme_link";
  }));
  const androidDeepLinkValidationFinding = report.findings.find((finding) => finding.ruleId === "android.deep_link_validation_evidence");
  assert.ok(androidDeepLinkValidationFinding);
  assert.equal(androidDeepLinkValidationFinding.properties.check, "deep_link_callback_closure_evidence");
  assert.ok(androidDeepLinkValidationFinding.evidence.some((item) => {
    return item.kind === "android.deep_link_validation_missing" &&
      item.details.requiredSignals.includes("intent_uri_handler") &&
      item.details.triggeringLinks.some((link) => link.scheme === "https" && link.host === "app.example.com");
  }));
  const androidWebViewFinding = report.findings.find((finding) => finding.ruleId === "android.webview_migration");
  assert.ok(androidWebViewFinding);
  assert.equal(androidWebViewFinding.properties.inventory, "webview_jsbridge_file_transfer");
  assert.ok(androidWebViewFinding.sourceRefs.includes("official.android_webview"));
  assert.ok(androidWebViewFinding.sourceRefs.includes("official.android_webchromeclient"));
  assert.ok(androidWebViewFinding.sourceRefs.includes("official.harmonyos_arkweb"));
  assert.ok(androidWebViewFinding.sourceRefs.includes("community.reddit_android_webview_file_upload"));
  assert.ok(androidWebViewFinding.evidence.some((item) => item.details.signal === "js_bridge" && item.details.api === "addJavascriptInterface" && item.details.migrationRisk === "jsbridge_surface"));
  assert.ok(androidWebViewFinding.evidence.some((item) => item.details.signal === "file_chooser" && item.details.api === "onShowFileChooser" && item.details.migrationRisk === "file_upload"));
  assert.ok(androidWebViewFinding.evidence.some((item) => item.details.signal === "download_listener" && item.details.api === "setDownloadListener" && item.details.migrationRisk === "file_download"));
  const androidWebViewValidationFinding = report.findings.find((finding) => finding.ruleId === "android.webview_validation_evidence");
  assert.ok(androidWebViewValidationFinding);
  assert.equal(androidWebViewValidationFinding.properties.check, "webview_migration_closure_evidence");
  assert.ok(androidWebViewValidationFinding.evidence.some((item) => {
    return item.kind === "android.webview_validation_missing" &&
      item.details.requiredSignals.includes("jsbridge_input_validation") &&
      item.details.triggeringSignals.some((signal) => signal.signal === "js_bridge");
  }));
  const androidLocationFinding = report.findings.find((finding) => finding.ruleId === "android.location_migration");
  assert.ok(androidLocationFinding);
  assert.equal(androidLocationFinding.properties.inventory, "location_runtime_permission_sdk");
  assert.ok(androidLocationFinding.sourceRefs.includes("official.android_location_updates"));
  assert.ok(androidLocationFinding.sourceRefs.includes("official.android_location_permissions"));
  assert.ok(androidLocationFinding.sourceRefs.includes("official.huawei_location_kit"));
  assert.ok(androidLocationFinding.sourceRefs.includes("community.reddit_android_background_location"));
  assert.ok(androidLocationFinding.evidence.some((item) => item.details.signal === "background_location_permission" && item.details.migrationRisk === "background_location_permission"));
  assert.ok(androidLocationFinding.evidence.some((item) => item.details.signal === "continuous_location_updates" && item.details.api === "requestLocationUpdates" && item.details.migrationRisk === "continuous_location_tracking"));
  assert.ok(androidLocationFinding.evidence.some((item) => item.details.signal === "geofencing" && item.details.api === "GeofencingClient" && item.details.migrationRisk === "geofence_background_trigger"));
  const androidLocationValidationFinding = report.findings.find((finding) => finding.ruleId === "android.location_validation_evidence");
  assert.ok(androidLocationValidationFinding);
  assert.equal(androidLocationValidationFinding.properties.check, "location_closure_evidence");
  assert.ok(androidLocationValidationFinding.sourceRefs.includes("official.android_location_updates"));
  assert.ok(androidLocationValidationFinding.sourceRefs.includes("official.android_location_permissions"));
  assert.ok(androidLocationValidationFinding.sourceRefs.includes("official.huawei_location_kit"));
  assert.ok(androidLocationValidationFinding.sourceRefs.includes("community.reddit_android_background_location"));
  assert.ok(androidLocationValidationFinding.evidence.some((item) => {
    return item.kind === "android.location_validation_missing" &&
      item.details.requiredSignals.includes("permission_state_handling") &&
      item.details.requiredSignals.includes("location_matrix_test_evidence") &&
      item.details.triggeringSignals.some((signal) => signal.signal === "continuous_location_updates");
  }));
  const androidMapFinding = report.findings.find((finding) => finding.ruleId === "android.map_sdk_migration");
  assert.ok(androidMapFinding);
  assert.equal(androidMapFinding.properties.inventory, "map_sdk_mapview_runtime");
  assert.ok(androidMapFinding.sourceRefs.includes("official.android_maps_sdk"));
  assert.ok(androidMapFinding.sourceRefs.includes("official.huawei_map_kit"));
  assert.ok(androidMapFinding.sourceRefs.includes("official.developer_testing"));
  assert.ok(androidMapFinding.sourceRefs.includes("official.submit_app"));
  assert.ok(androidMapFinding.sourceRefs.includes("internal.sdk_risk_matrix"));
  assert.ok(androidMapFinding.sourceRefs.includes("community.reddit_android_maps_sdk"));
  assert.ok(androidMapFinding.evidence.some((item) => item.details.signal === "map_sdk_dependency" && item.details.dependency === "com.google.android.gms:play-services-maps:18.2.0"));
  assert.ok(androidMapFinding.evidence.some((item) => item.details.signal === "map_marker_overlay" && item.details.api === "MarkerOptions"));
  const androidMapValidationFinding = report.findings.find((finding) => finding.ruleId === "android.map_validation_evidence");
  assert.ok(androidMapValidationFinding);
  assert.equal(androidMapValidationFinding.properties.check, "map_sdk_closure_evidence");
  assert.ok(androidMapValidationFinding.sourceRefs.includes("official.android_maps_sdk"));
  assert.ok(androidMapValidationFinding.sourceRefs.includes("official.huawei_map_kit"));
  assert.ok(androidMapValidationFinding.sourceRefs.includes("official.developer_testing"));
  assert.ok(androidMapValidationFinding.sourceRefs.includes("official.submit_app"));
  assert.ok(androidMapValidationFinding.sourceRefs.includes("internal.sdk_risk_matrix"));
  assert.ok(androidMapValidationFinding.sourceRefs.includes("community.reddit_android_maps_sdk"));
  assert.ok(androidMapValidationFinding.evidence.some((item) => {
    return item.kind === "android.map_validation_missing" &&
      item.details.requiredSignals.includes("map_matrix_test_evidence") &&
      item.details.triggeringSignals.some((signal) => signal.signal === "map_sdk_dependency") &&
      item.details.triggeringSignals.some((signal) => signal.signal === "map_marker_overlay");
  }));
  const androidMediaFinding = report.findings.find((finding) => finding.ruleId === "android.media_picker_migration");
  assert.ok(androidMediaFinding);
  assert.equal(androidMediaFinding.properties.inventory, "camera_gallery_media_picker");
  assert.ok(androidMediaFinding.sourceRefs.includes("official.android_photo_picker"));
  assert.ok(androidMediaFinding.sourceRefs.includes("official.android_camera_intents"));
  assert.ok(androidMediaFinding.sourceRefs.includes("official.android_camerax"));
  assert.ok(androidMediaFinding.sourceRefs.includes("official.harmonyos_camera_picker"));
  assert.ok(androidMediaFinding.sourceRefs.includes("community.reddit_android_photo_picker"));
  assert.ok(androidMediaFinding.evidence.some((item) => item.details.signal === "camera_permission" && item.details.migrationRisk === "camera_permission"));
  assert.ok(androidMediaFinding.evidence.some((item) => item.details.signal === "android_photo_picker" && item.details.api === "ActivityResultContracts.PickVisualMedia" && item.details.migrationRisk === "android_photo_picker"));
  assert.ok(androidMediaFinding.evidence.some((item) => item.details.signal === "camerax_runtime" && item.details.api === "CameraX" && item.details.migrationRisk === "camerax_runtime"));
  const androidMediaValidationFinding = report.findings.find((finding) => finding.ruleId === "android.media_picker_validation_evidence");
  assert.ok(androidMediaValidationFinding);
  assert.equal(androidMediaValidationFinding.properties.check, "media_picker_closure_evidence");
  assert.ok(androidMediaValidationFinding.sourceRefs.includes("official.android_photo_picker"));
  assert.ok(androidMediaValidationFinding.sourceRefs.includes("community.reddit_android_photo_picker"));
  assert.ok(androidMediaValidationFinding.evidence.some((item) => {
    return item.kind === "android.media_picker_validation_missing" &&
      item.details.requiredSignals.includes("cancel_error_recovery") &&
      item.details.triggeringSignals.some((signal) => signal.signal === "camerax_runtime");
  }));
  const androidDeviceCapabilityFinding = report.findings.find((finding) => finding.ruleId === "android.device_capability_migration");
  assert.ok(androidDeviceCapabilityFinding);
  assert.equal(androidDeviceCapabilityFinding.properties.inventory, "bluetooth_ble_nfc_barcode");
  assert.ok(androidDeviceCapabilityFinding.sourceRefs.includes("official.android_bluetooth_permissions"));
  assert.ok(androidDeviceCapabilityFinding.sourceRefs.includes("official.android_ble_overview"));
  assert.ok(androidDeviceCapabilityFinding.sourceRefs.includes("official.android_nfc"));
  assert.ok(androidDeviceCapabilityFinding.sourceRefs.includes("official.mlkit_barcode_scanning"));
  assert.ok(androidDeviceCapabilityFinding.sourceRefs.includes("official.harmonyos_bluetooth"));
  assert.ok(androidDeviceCapabilityFinding.sourceRefs.includes("community.reddit_android_ble_nfc_barcode"));
  assert.ok(androidDeviceCapabilityFinding.evidence.some((item) => item.details.signal === "bluetooth_scan_permission" && item.details.migrationRisk === "bluetooth_runtime_permission"));
  assert.ok(androidDeviceCapabilityFinding.evidence.some((item) => item.details.signal === "ble_scanner" && item.details.api === "BluetoothLeScanner" && item.details.migrationRisk === "ble_scan_runtime"));
  assert.ok(androidDeviceCapabilityFinding.evidence.some((item) => item.details.signal === "nfc_adapter_access" && item.details.api === "NfcAdapter" && item.details.migrationRisk === "nfc_tag_dispatch"));
  assert.ok(androidDeviceCapabilityFinding.evidence.some((item) => item.details.signal === "barcode_scanner_runtime" && item.details.api === "BarcodeScanner" && item.details.migrationRisk === "barcode_camera_runtime"));
  const androidDeviceCapabilityValidationFinding = report.findings.find((finding) => finding.ruleId === "android.device_capability_validation_evidence");
  assert.ok(androidDeviceCapabilityValidationFinding);
  assert.equal(androidDeviceCapabilityValidationFinding.properties.check, "device_capability_closure_evidence");
  assert.ok(androidDeviceCapabilityValidationFinding.sourceRefs.includes("official.android_bluetooth_permissions"));
  assert.ok(androidDeviceCapabilityValidationFinding.sourceRefs.includes("official.android_ble_overview"));
  assert.ok(androidDeviceCapabilityValidationFinding.sourceRefs.includes("official.android_nfc"));
  assert.ok(androidDeviceCapabilityValidationFinding.sourceRefs.includes("official.mlkit_barcode_scanning"));
  assert.ok(androidDeviceCapabilityValidationFinding.sourceRefs.includes("official.harmonyos_bluetooth"));
  assert.ok(androidDeviceCapabilityValidationFinding.sourceRefs.includes("community.reddit_android_ble_nfc_barcode"));
  assert.ok(androidDeviceCapabilityValidationFinding.evidence.some((item) => {
    return item.kind === "android.device_capability_validation_missing" &&
      item.details.requiredSignals.includes("device_matrix_test_evidence") &&
      item.details.triggeringSignals.some((signal) => signal.signal === "ble_scanner") &&
      item.details.triggeringSignals.some((signal) => signal.signal === "barcode_scanner_runtime");
  }));
  const androidSecurityFinding = report.findings.find((finding) => finding.ruleId === "android.security_auth_storage_migration");
  assert.ok(androidSecurityFinding);
  assert.equal(androidSecurityFinding.properties.inventory, "security_auth_keystore_crypto");
  assert.ok(androidSecurityFinding.sourceRefs.includes("official.android_biometric_auth"));
  assert.ok(androidSecurityFinding.sourceRefs.includes("official.android_keystore"));
  assert.ok(androidSecurityFinding.sourceRefs.includes("official.androidx_security_crypto"));
  assert.ok(androidSecurityFinding.sourceRefs.includes("official.harmonyos_user_authentication"));
  assert.ok(androidSecurityFinding.sourceRefs.includes("official.harmonyos_huks"));
  assert.ok(androidSecurityFinding.sourceRefs.includes("community.reddit_android_keystore_biometric"));
  assert.ok(androidSecurityFinding.evidence.some((item) => item.details.signal === "biometric_permission" && item.details.migrationRisk === "biometric_permission"));
  assert.ok(androidSecurityFinding.evidence.some((item) => item.details.signal === "biometric_prompt_auth" && item.details.api === "BiometricPrompt" && item.details.migrationRisk === "biometric_prompt_auth"));
  assert.ok(androidSecurityFinding.evidence.some((item) => item.details.signal === "android_keystore_access" && item.details.api === "AndroidKeyStore" && item.details.migrationRisk === "android_keystore_access"));
  assert.ok(androidSecurityFinding.evidence.some((item) => item.details.signal === "encrypted_shared_preferences" && item.details.api === "EncryptedSharedPreferences" && item.details.migrationRisk === "encrypted_local_storage"));
  const androidSecurityValidationFinding = report.findings.find((finding) => finding.ruleId === "android.security_auth_validation_evidence");
  assert.ok(androidSecurityValidationFinding);
  assert.equal(androidSecurityValidationFinding.properties.check, "security_auth_closure_evidence");
  assert.ok(androidSecurityValidationFinding.sourceRefs.includes("official.android_biometric_auth"));
  assert.ok(androidSecurityValidationFinding.sourceRefs.includes("official.android_keystore"));
  assert.ok(androidSecurityValidationFinding.sourceRefs.includes("official.androidx_security_crypto"));
  assert.ok(androidSecurityValidationFinding.sourceRefs.includes("official.harmonyos_user_authentication"));
  assert.ok(androidSecurityValidationFinding.sourceRefs.includes("official.harmonyos_huks"));
  assert.ok(androidSecurityValidationFinding.sourceRefs.includes("community.reddit_android_keystore_biometric"));
  assert.ok(androidSecurityValidationFinding.evidence.some((item) => {
    return item.kind === "android.security_auth_validation_missing" &&
      item.details.requiredSignals.includes("key_invalidation_recovery") &&
      item.details.triggeringSignals.some((signal) => signal.signal === "biometric_prompt_auth") &&
      item.details.triggeringSignals.some((signal) => signal.signal === "encrypted_shared_preferences");
  }));
  const androidShareFinding = report.findings.find((finding) => finding.ruleId === "android.share_intent_migration");
  assert.ok(androidShareFinding);
  assert.equal(androidShareFinding.properties.inventory, "share_intent_fileprovider");
  assert.ok(androidShareFinding.sourceRefs.includes("official.android_sharing"));
  assert.ok(androidShareFinding.sourceRefs.includes("official.android_common_intents"));
  assert.ok(androidShareFinding.sourceRefs.includes("official.huawei_share_kit"));
  assert.ok(androidShareFinding.sourceRefs.includes("community.reddit_android_share_fileprovider"));
  assert.ok(androidShareFinding.evidence.some((item) => {
    return item.details.kind === "manifest_share_target" &&
      item.details.componentName === ".MainActivity" &&
      item.details.action === "android.intent.action.SEND" &&
      item.details.mimeType === "image/*" &&
      item.details.migrationRisk === "inbound_share_target";
  }));
  assert.ok(androidShareFinding.evidence.some((item) => item.details.sourcePattern === "file_stream_share" && item.details.usesFileProvider === true && item.details.migrationRisk === "file_uri_share"));
  assert.ok(androidShareFinding.evidence.some((item) => item.details.sourcePattern === "mime_type" && item.details.mimeType === "image/png" && item.details.migrationRisk === "file_uri_share"));
  assert.ok(androidShareFinding.evidence.some((item) => item.details.sourcePattern === "uri_read_grant" && item.details.grantsReadPermission === true && item.details.migrationRisk === "uri_permission_grant"));
  assert.ok(androidShareFinding.evidence.some((item) => item.details.sourcePattern === "sharesheet_chooser" && item.details.migrationRisk === "sharesheet_flow"));
  const androidShareValidationFinding = report.findings.find((finding) => finding.ruleId === "android.share_intent_validation_evidence");
  assert.ok(androidShareValidationFinding);
  assert.equal(androidShareValidationFinding.properties.check, "share_intent_closure_evidence");
  assert.ok(androidShareValidationFinding.sourceRefs.includes("official.android_sharing"));
  assert.ok(androidShareValidationFinding.sourceRefs.includes("official.android_common_intents"));
  assert.ok(androidShareValidationFinding.sourceRefs.includes("official.huawei_share_kit"));
  assert.ok(androidShareValidationFinding.sourceRefs.includes("community.reddit_android_share_fileprovider"));
  assert.ok(androidShareValidationFinding.evidence.some((item) => {
    return item.kind === "android.share_intent_validation_missing" &&
      item.details.requiredSignals.includes("share_target_matrix_evidence") &&
      item.details.triggeringSignals.some((signal) => signal.sourcePattern === "file_stream_share") &&
      item.details.triggeringSignals.some((signal) => signal.sourcePattern === "sharesheet_chooser");
  }));
  const accountAuthFinding = report.findings.find((finding) => finding.ruleId === "identity.account_auth_migration");
  assert.ok(accountAuthFinding);
  assert.equal(accountAuthFinding.properties.inventory, "account_auth_oauth");
  assert.ok(accountAuthFinding.sourceRefs.includes("official.android_credential_manager"));
  assert.ok(accountAuthFinding.sourceRefs.includes("official.huawei_account_kit"));
  assert.ok(accountAuthFinding.sourceRefs.includes("community.reddit_android_auth_credential_manager"));
  assert.ok(accountAuthFinding.evidence.some((item) => {
    return item.kind === "identity.account_auth_sdk" &&
      item.details.dependency === "com.google.android.gms:play-services-auth:21.2.0" &&
      item.details.provider === "Google" &&
      item.details.riskKind === "account_oauth_identity";
  }));
  assert.ok(accountAuthFinding.evidence.some((item) => {
    return item.kind === "identity.account_auth_callback" &&
      item.details.scheme === "androidnative" &&
      item.details.host === "oauth" &&
      item.details.path === "/callback";
  }));
  assert.ok(report.findings.some((finding) => finding.ruleId === "map.location"));
  assert.ok(report.findings.some((finding) => finding.ruleId === "push.detected"));
  assert.ok(report.findings.some((finding) => finding.ruleId === "file.access"));
  const androidNotificationFinding = report.findings.find((finding) => finding.ruleId === "android.notification_push_migration");
  assert.ok(androidNotificationFinding);
  assert.equal(androidNotificationFinding.properties.inventory, "notification_push");
  assert.ok(androidNotificationFinding.evidence.some((item) => item.details.kind === "permission" && item.details.migrationRisk === "notification_permission"));
  assert.ok(androidNotificationFinding.evidence.some((item) => item.details.kind === "component" && item.details.componentType === "service" && item.details.migrationRisk === "push_service"));
  assert.ok(androidNotificationFinding.evidence.some((item) => item.details.kind === "dependency" && item.details.dependencyKind === "push" && item.details.migrationRisk === "push_sdk"));
  const notificationValidationFinding = report.findings.find((finding) => finding.ruleId === "android.notification_push_validation_evidence");
  assert.ok(notificationValidationFinding);
  assert.equal(notificationValidationFinding.properties.check, "notification_push_closure_evidence");
  assert.ok(notificationValidationFinding.evidence.some((item) => {
    return item.kind === "android.notification_push_validation_missing" &&
      item.details.dependency === "com.google.firebase:firebase-messaging:24.0.0" &&
      item.details.requiredSignals.includes("notification_display") &&
      item.details.requiredSignals.includes("notification_push_matrix_evidence") &&
      item.details.requiredPattern.includes("target-device") &&
      item.details.triggeringSignals.some((signal) => signal.kind === "dependency" && signal.name === "com.google.firebase:firebase-messaging:24.0.0");
  }));
  const androidProviderFinding = report.findings.find((finding) => finding.ruleId === "android.provider_data_boundary_migration");
  assert.ok(androidProviderFinding);
  assert.equal(androidProviderFinding.properties.inventory, "provider_data_boundary");
  assert.ok(androidProviderFinding.evidence.some((item) => {
    return item.details.name === ".SharedFileProvider" &&
      item.details.authorities === "com.example.androidnative.files" &&
      item.details.grantUriPermissions === "true" &&
      item.details.pathPermissionCount === 1 &&
      item.details.migrationRisk === "uri_grant_boundary";
  }));
  const androidStorageFinding = report.findings.find((finding) => finding.ruleId === "android.storage_file_migration");
  assert.ok(androidStorageFinding);
  assert.equal(androidStorageFinding.properties.inventory, "storage_file");
  assert.ok(androidStorageFinding.evidence.some((item) => item.details.kind === "permission" && item.details.migrationRisk === "external_storage_permission"));
  assert.ok(androidStorageFinding.evidence.some((item) => item.details.kind === "provider" && item.details.migrationRisk === "provider_uri_file_share"));
  assert.ok(androidStorageFinding.evidence.some((item) => item.details.kind === "dependency" && item.details.dependencyKind === "file_media" && item.details.migrationRisk === "file_media_dependency"));
  const androidStorageValidationFinding = report.findings.find((finding) => finding.ruleId === "android.storage_file_validation_evidence");
  assert.ok(androidStorageValidationFinding);
  assert.equal(androidStorageValidationFinding.properties.check, "storage_file_read_write_closure_evidence");
  assert.ok(androidStorageValidationFinding.evidence.some((item) => {
    return item.kind === "android.storage_file_validation_missing" &&
      item.details.requiredSignals.includes("content_uri_stream_handling") &&
      item.details.triggeringSignals.some((signal) => signal.kind === "provider" && signal.name === ".SharedFileProvider");
  }));
  assert.ok(!report.findings.some((finding) => finding.ruleId === "permission.sensitive_missing_metadata"));
});

test("scan Android BillingClient project with local purchase closure evidence does not flag IAP validation gap", () => {
  const tempDir = makeTempDir();
  const project = path.join(tempDir, "android-native");
  try {
    copyDirSync(path.join(ROOT, "examples", "android-native"), project);
    const sourceDir = path.join(project, "app", "src", "main", "java", "com", "example", "androidnative");
    fs.writeFileSync(
      path.join(sourceDir, "BillingClosureEvidence.java"),
      [
        "package com.example.androidnative;",
        "",
        "import com.android.billingclient.api.AcknowledgePurchaseParams;",
        "import com.android.billingclient.api.BillingClient;",
        "import com.android.billingclient.api.Purchase;",
        "",
        "final class BillingClosureEvidence {",
        "  void closePurchase(BillingClient billingClient, Purchase purchase, String userId) {",
        "    String purchaseToken = purchase.getPurchaseToken();",
        "    AcknowledgePurchaseParams params = AcknowledgePurchaseParams.newBuilder().setPurchaseToken(purchaseToken).build();",
        "    billingClient.acknowledgePurchase(params, result -> {});",
        "    verifyPurchaseOnServer(purchaseToken);",
        "    grantEntitlement(userId);",
        "  }",
        "",
        "  void verifyPurchaseOnServer(String purchaseToken) {}",
        "  void grantEntitlement(String userId) {}",
        "}"
      ].join("\n"),
      "utf-8"
    );

    const result = run(["scan", project, "--json"]);
    assert.equal(result.status, 0, result.stderr);
    const report = JSON.parse(result.stdout);
    assert.ok(report.scan.iapValidationSignals.some((item) => item.signal === "acknowledge_purchase"));
    assert.ok(report.scan.iapValidationSignals.some((item) => item.signal === "purchase_token"));
    assert.ok(report.scan.iapValidationSignals.some((item) => item.signal === "server_verification"));
    assert.ok(report.scan.iapValidationSignals.some((item) => item.signal === "entitlement_grant"));
    assert.equal(report.scan.iapValidationIssues.length, 0);
    assert.ok(!report.findings.some((finding) => finding.ruleId === "commercial.iap_validation_evidence"));
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("scan Android deep link project with local callback closure evidence does not flag deep link validation gap", () => {
  const tempDir = makeTempDir();
  const project = path.join(tempDir, "android-native");
  try {
    copyDirSync(path.join(ROOT, "examples", "android-native"), project);
    const sourceDir = path.join(project, "app", "src", "main", "java", "com", "example", "androidnative");
    fs.writeFileSync(
      path.join(sourceDir, "DeepLinkClosureEvidence.java"),
      [
        "package com.example.androidnative;",
        "",
        "import android.content.Intent;",
        "import android.net.Uri;",
        "import androidx.activity.ComponentActivity;",
        "",
        "final class DeepLinkClosureEvidence extends ComponentActivity {",
        "  @Override protected void onNewIntent(Intent intent) {",
        "    super.onNewIntent(intent);",
        "    handleDeepLinkIntent(intent);",
        "  }",
        "",
        "  void handleDeepLinkIntent(Intent intent) {",
        "    if (intent == null || intent.getData() == null) {",
        "      showInvalidDeepLink();",
        "      return;",
        "    }",
        "    Uri uri = intent.getData();",
        "    if (!isAllowedDeepLinkHost(uri.getScheme(), uri.getHost())) {",
        "      showInvalidDeepLink();",
        "      return;",
        "    }",
        "    String code = uri.getQueryParameter(\"code\");",
        "    String state = uri.getQueryParameter(\"state\");",
        "    verifyOAuthState(state);",
        "    String orderId = uri.getQueryParameter(\"orderId\");",
        "    verifyPaymentCallback(orderId);",
        "    routeDeepLink(uri.getPath(), code, orderId);",
        "  }",
        "",
        "  boolean isAllowedDeepLinkHost(String scheme, String host) {",
        "    return \"androidnative\".equals(scheme) || \"app.example.com\".equals(host);",
        "  }",
        "",
        "  void verifyOAuthState(String state) {}",
        "  void verifyPaymentCallback(String orderId) {}",
        "  void routeDeepLink(String path, String code, String orderId) {}",
        "  void showInvalidDeepLink() {}",
        "}"
      ].join("\n"),
      "utf-8"
    );

    const result = run(["scan", project, "--json"]);
    assert.equal(result.status, 0, result.stderr);
    const report = JSON.parse(result.stdout);
    assert.ok(report.scan.deepLinkValidationSignals.some((item) => item.signal === "intent_uri_handler"));
    assert.ok(report.scan.deepLinkValidationSignals.some((item) => item.signal === "uri_parameter_parsing"));
    assert.ok(report.scan.deepLinkValidationSignals.some((item) => item.signal === "host_scheme_allowlist"));
    assert.ok(report.scan.deepLinkValidationSignals.some((item) => item.signal === "oauth_callback_handling"));
    assert.ok(report.scan.deepLinkValidationSignals.some((item) => item.signal === "payment_callback_handling"));
    assert.ok(report.scan.deepLinkValidationSignals.some((item) => item.signal === "route_dispatch"));
    assert.ok(report.scan.deepLinkValidationSignals.some((item) => item.signal === "fallback_error_handling"));
    assert.equal(report.scan.deepLinkValidationIssues.length, 0);
    assert.ok(!report.findings.some((finding) => finding.ruleId === "android.deep_link_validation_evidence"));
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("scan Android location project with local closure evidence does not flag location validation gap", () => {
  const tempDir = makeTempDir();
  const project = path.join(tempDir, "android-native");
  try {
    copyDirSync(path.join(ROOT, "examples", "android-native"), project);
    const sourceDir = path.join(project, "app", "src", "main", "java", "com", "example", "androidnative");
    fs.writeFileSync(
      path.join(sourceDir, "LocationClosureEvidence.java"),
      [
        "package com.example.androidnative;",
        "",
        "import android.Manifest;",
        "import android.content.Context;",
        "import android.content.Intent;",
        "import android.content.pm.PackageManager;",
        "import android.location.LocationManager;",
        "import androidx.core.app.ActivityCompat;",
        "import com.google.android.gms.common.GoogleApiAvailability;",
        "import com.google.android.gms.location.GeofencingEvent;",
        "import com.google.android.gms.location.LocationAvailability;",
        "import com.google.android.gms.location.LocationCallback;",
        "import com.google.android.gms.location.LocationRequest;",
        "import com.google.android.gms.location.LocationResult;",
        "import com.google.android.gms.location.Priority;",
        "",
        "final class LocationClosureEvidence {",
        "  void closeLocationFlow(Context context, LocationManager locationManager, Intent geofenceIntent) {",
        "    if (ActivityCompat.checkSelfPermission(context, Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED) {",
        "      handleLocationPermissionDenied();",
        "      ActivityCompat.requestPermissions(null, new String[] { Manifest.permission.ACCESS_COARSE_LOCATION }, 100);",
        "      return;",
        "    }",
        "    if (!isPreciseLocationEnabled()) {",
        "      handleApproximateLocation();",
        "    }",
        "    if (GoogleApiAvailability.getInstance().isGooglePlayServicesAvailable(context) != 0 || !locationManager.isProviderEnabled(LocationManager.GPS_PROVIDER)) {",
        "      useHuaweiLocationFallback();",
        "    }",
        "    LocationRequest request = new LocationRequest.Builder(Priority.PRIORITY_BALANCED_POWER_ACCURACY, 30000L)",
        "      .setMaxUpdateDelayMillis(120000L)",
        "      .setMinUpdateDistanceMeters(50.0f)",
        "      .setWaitForAccurateLocation(false)",
        "      .build();",
        "    LocationCallback callback = new LocationCallback() {",
        "      @Override public void onLocationResult(LocationResult result) {",
        "        if (result == null || result.getLastLocation() == null) {",
        "          handleLocationUnavailable();",
        "        }",
        "      }",
        "      @Override public void onLocationAvailability(LocationAvailability availability) {",
        "        if (!availability.isLocationAvailable()) handleLocationFailure();",
        "      }",
        "    };",
        "    requestLocationUpdates(request, callback).addOnFailureListener(this::handleLocationError);",
        "    removeLocationUpdates(callback);",
        "    GeofencingEvent event = GeofencingEvent.fromIntent(geofenceIntent);",
        "    if (event.hasError()) {",
        "      handleGeofenceError(event.getErrorCode());",
        "    } else if (event.getGeofenceTransition() == GeofencingEvent.GEOFENCE_TRANSITION_ENTER) {",
        "      event.getTriggeringGeofences();",
        "    }",
        "    recordLocationTestResult(targetLocationDeviceMatrix());",
        "  }",
        "",
        "  TaskHandle requestLocationUpdates(LocationRequest request, LocationCallback callback) { return new TaskHandle(); }",
        "  void removeLocationUpdates(LocationCallback callback) {}",
        "  boolean isPreciseLocationEnabled() { return false; }",
        "  void handleApproximateLocation() {}",
        "  void handleLocationPermissionDenied() {}",
        "  void useHuaweiLocationFallback() {}",
        "  void handleLocationUnavailable() {}",
        "  void handleLocationFailure() {}",
        "  void handleLocationError(Exception error) {}",
        "  void handleGeofenceError(int code) {}",
        "  String targetLocationDeviceMatrix() { return \"location-matrix\"; }",
        "  void recordLocationTestResult(String matrix) {}",
        "  static final class TaskHandle {",
        "    TaskHandle addOnFailureListener(Object listener) { return this; }",
        "  }",
        "}"
      ].join("\n"),
      "utf-8"
    );

    const result = run(["scan", project, "--json"]);
    assert.equal(result.status, 0, result.stderr);
    const report = JSON.parse(result.stdout);
    assert.ok(report.scan.locationValidationSignals.some((item) => item.signal === "permission_state_handling"));
    assert.ok(report.scan.locationValidationSignals.some((item) => item.signal === "precision_fallback_handling"));
    assert.ok(report.scan.locationValidationSignals.some((item) => item.signal === "provider_gms_fallback"));
    assert.ok(report.scan.locationValidationSignals.some((item) => item.signal === "location_result_error_handling"));
    assert.ok(report.scan.locationValidationSignals.some((item) => item.signal === "update_lifecycle_cleanup"));
    assert.ok(report.scan.locationValidationSignals.some((item) => item.signal === "geofence_transition_handling"));
    assert.ok(report.scan.locationValidationSignals.some((item) => item.signal === "battery_frequency_governance"));
    assert.ok(report.scan.locationValidationSignals.some((item) => item.signal === "location_matrix_test_evidence"));
    assert.equal(report.scan.locationValidationIssues.length, 0);
    assert.ok(!report.findings.some((finding) => finding.ruleId === "android.location_validation_evidence"));
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("scan Android background task project with local closure evidence does not flag background task validation gap", () => {
  const tempDir = makeTempDir();
  const project = path.join(tempDir, "android-native");
  try {
    copyDirSync(path.join(ROOT, "examples", "android-native"), project);
    const sourceDir = path.join(project, "app", "src", "main", "java", "com", "example", "androidnative");
    fs.writeFileSync(
      path.join(sourceDir, "BackgroundTaskClosureEvidence.java"),
      [
        "package com.example.androidnative;",
        "",
        "import android.app.AlarmManager;",
        "import android.app.NotificationChannel;",
        "import android.app.PendingIntent;",
        "import android.app.Service;",
        "import android.content.Context;",
        "import android.content.Intent;",
        "import android.provider.Settings;",
        "import androidx.work.BackoffPolicy;",
        "import androidx.work.ExistingWorkPolicy;",
        "import androidx.work.NetworkType;",
        "import androidx.work.OneTimeWorkRequest;",
        "import androidx.work.Result;",
        "import androidx.work.WorkManager;",
        "import java.util.concurrent.TimeUnit;",
        "",
        "final class BackgroundTaskClosureEvidence extends Service {",
        "  Result doWork() {",
        "    if (runAttemptCount > 3) return Result.failure();",
        "    return Result.retry();",
        "  }",
        "",
        "  void closeBackgroundTaskFlow(Context context, AlarmManager alarmManager, PendingIntent alarmIntent) {",
        "    OneTimeWorkRequest request = new OneTimeWorkRequest.Builder(SyncWorker.class)",
        "      .setBackoffCriteria(BackoffPolicy.EXPONENTIAL, 30, TimeUnit.SECONDS)",
        "      .build();",
        "    WorkManager.getInstance(context).enqueueUniqueWork(\"sync-now\", ExistingWorkPolicy.KEEP, request);",
        "    NetworkType.CONNECTED.toString();",
        "    handleWorkConstraint();",
        "    if (alarmManager != null && !alarmManager.canScheduleExactAlarms()) {",
        "      handleExactAlarmDenied();",
        "      context.startActivity(new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM));",
        "      useInexactAlarmFallback();",
        "    }",
        "    alarmManager.cancel(alarmIntent);",
        "    PendingIntent.FLAG_CANCEL_CURRENT.toString();",
        "    rescheduleBackgroundWork(Intent.ACTION_BOOT_COMPLETED);",
        "    NotificationChannel channel = new NotificationChannel(\"sync\", \"Sync\", 1);",
        "    startForeground(42, buildNotification(channel));",
        "    stopForeground(true);",
        "    stopSelf();",
        "    handleBatteryOptimizationDenied();",
        "    dozeTestPlan();",
        "    recordBackgroundTaskResult(targetBackgroundTaskMatrix());",
        "  }",
        "",
        "  int runAttemptCount = 0;",
        "  Object buildNotification(NotificationChannel channel) { return null; }",
        "  void handleWorkConstraint() {}",
        "  void handleExactAlarmDenied() {}",
        "  void useInexactAlarmFallback() {}",
        "  void rescheduleBackgroundWork(String action) {}",
        "  void handleBatteryOptimizationDenied() {}",
        "  void dozeTestPlan() {}",
        "  String targetBackgroundTaskMatrix() { return \"background-task-matrix\"; }",
        "  void recordBackgroundTaskResult(String matrix) {}",
        "}"
      ].join("\n"),
      "utf-8"
    );

    const result = run(["scan", project, "--json"]);
    assert.equal(result.status, 0, result.stderr);
    const report = JSON.parse(result.stdout);
    assert.ok(report.scan.backgroundTaskValidationSignals.some((item) => item.signal === "work_result_retry_handling"));
    assert.ok(report.scan.backgroundTaskValidationSignals.some((item) => item.signal === "unique_work_idempotency"));
    assert.ok(report.scan.backgroundTaskValidationSignals.some((item) => item.signal === "constraint_state_fallback"));
    assert.ok(report.scan.backgroundTaskValidationSignals.some((item) => item.signal === "exact_alarm_permission_fallback"));
    assert.ok(report.scan.backgroundTaskValidationSignals.some((item) => item.signal === "alarm_pending_intent_cancellation"));
    assert.ok(report.scan.backgroundTaskValidationSignals.some((item) => item.signal === "boot_reschedule_closure"));
    assert.ok(report.scan.backgroundTaskValidationSignals.some((item) => item.signal === "foreground_service_notification_lifecycle"));
    assert.ok(report.scan.backgroundTaskValidationSignals.some((item) => item.signal === "battery_doze_policy_evidence"));
    assert.ok(report.scan.backgroundTaskValidationSignals.some((item) => item.signal === "background_task_matrix_evidence"));
    assert.equal(report.scan.backgroundTaskValidationIssues.length, 0);
    assert.ok(!report.findings.some((finding) => finding.ruleId === "android.background_task_validation_evidence"));
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("scan Android share Intent project with local closure evidence does not flag share validation gap", () => {
  const tempDir = makeTempDir();
  const project = path.join(tempDir, "android-native");
  try {
    copyDirSync(path.join(ROOT, "examples", "android-native"), project);
    const sourceDir = path.join(project, "app", "src", "main", "java", "com", "example", "androidnative");
    fs.writeFileSync(
      path.join(sourceDir, "ShareIntentClosureEvidence.java"),
      [
        "package com.example.androidnative;",
        "",
        "import android.app.Activity;",
        "import android.content.ActivityNotFoundException;",
        "import android.content.ClipData;",
        "import android.content.Context;",
        "import android.content.Intent;",
        "import android.content.pm.PackageManager;",
        "import android.database.Cursor;",
        "import android.net.Uri;",
        "import android.provider.OpenableColumns;",
        "import android.webkit.MimeTypeMap;",
        "import androidx.activity.result.contract.ActivityResultContracts;",
        "import androidx.core.content.FileProvider;",
        "import java.util.ArrayList;",
        "",
        "final class ShareIntentClosureEvidence {",
        "  void closeShareFlow(Activity activity, Context context, Uri sourceUri, ArrayList<Uri> attachments) {",
        "    Intent share = new Intent(Intent.ACTION_SEND_MULTIPLE);",
        "    share.setType(\"image/png\");",
        "    share.putParcelableArrayListExtra(Intent.EXTRA_STREAM, attachments);",
        "    Uri exportUri = FileProvider.getUriForFile(context, \"com.example.androidnative.files\", new java.io.File(\"export.png\"));",
        "    share.setClipData(ClipData.newUri(context.getContentResolver(), \"export\", exportUri));",
        "    share.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);",
        "    if (share.resolveActivity(context.getPackageManager()) == null) {",
        "      handleNoShareTarget();",
        "      return;",
        "    }",
        "    try {",
        "      activity.startActivity(Intent.createChooser(share, \"Share\"));",
        "    } catch (ActivityNotFoundException error) {",
        "      showNoShareTarget(error);",
        "    }",
        "    registerForActivityResult(new ActivityResultContracts.StartActivityForResult(), result -> {",
        "      if (result.getResultCode() == Activity.RESULT_CANCELED) handleShareCancel();",
        "      recordShareResult(result.getResultCode());",
        "    });",
        "    validateShareMime(MimeTypeMap.getSingleton().getMimeTypeFromExtension(\"png\"));",
        "    Cursor cursor = context.getContentResolver().query(sourceUri, null, null, null, null);",
        "    int sizeColumn = cursor.getColumnIndex(OpenableColumns.SIZE);",
        "    handleInboundSharePayload(activity.getIntent().getAction(), activity.getIntent().getParcelableArrayListExtra(Intent.EXTRA_STREAM), activity.getIntent().getClipData());",
        "    context.revokeUriPermission(exportUri, Intent.FLAG_GRANT_READ_URI_PERMISSION);",
        "    recordShareMatrixResult(targetShareDeviceMatrix());",
        "  }",
        "",
        "  void handleNoShareTarget() {}",
        "  void showNoShareTarget(Exception error) {}",
        "  void handleShareCancel() {}",
        "  void recordShareResult(int resultCode) {}",
        "  void validateShareMime(String mimeType) {}",
        "  void handleInboundSharePayload(String action, ArrayList<Uri> streams, ClipData clipData) {}",
        "  void recordShareMatrixResult(String matrix) {}",
        "  String targetShareDeviceMatrix() { return \"share-matrix\"; }",
        "  <I, O> void registerForActivityResult(Object contract, Object callback) {}",
        "}"
      ].join("\n"),
      "utf-8"
    );

    const result = run(["scan", project, "--json"]);
    assert.equal(result.status, 0, result.stderr);
    const report = JSON.parse(result.stdout);
    assert.ok(report.scan.shareIntentValidationSignals.some((item) => item.signal === "share_no_target_fallback"));
    assert.ok(report.scan.shareIntentValidationSignals.some((item) => item.signal === "share_result_cancel_handling"));
    assert.ok(report.scan.shareIntentValidationSignals.some((item) => item.signal === "inbound_share_payload_handling"));
    assert.ok(report.scan.shareIntentValidationSignals.some((item) => item.signal === "uri_grant_lifecycle"));
    assert.ok(report.scan.shareIntentValidationSignals.some((item) => item.signal === "mime_size_validation"));
    assert.ok(report.scan.shareIntentValidationSignals.some((item) => item.signal === "multi_attachment_handling"));
    assert.ok(report.scan.shareIntentValidationSignals.some((item) => item.signal === "share_target_matrix_evidence"));
    assert.equal(report.scan.shareIntentValidationIssues.length, 0);
    assert.ok(!report.findings.some((finding) => finding.ruleId === "android.share_intent_validation_evidence"));
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("scan Android storage/file project with local read-write closure evidence does not flag storage validation gap", () => {
  const tempDir = makeTempDir();
  const project = path.join(tempDir, "android-native");
  try {
    copyDirSync(path.join(ROOT, "examples", "android-native"), project);
    const sourceDir = path.join(project, "app", "src", "main", "java", "com", "example", "androidnative");
    fs.writeFileSync(
      path.join(sourceDir, "StorageFileClosureEvidence.java"),
      [
        "package com.example.androidnative;",
        "",
        "import android.content.Context;",
        "import android.content.Intent;",
        "import android.database.Cursor;",
        "import android.net.Uri;",
        "import android.provider.OpenableColumns;",
        "import androidx.documentfile.provider.DocumentFile;",
        "import java.io.File;",
        "import java.io.IOException;",
        "import java.io.InputStream;",
        "import java.io.OutputStream;",
        "",
        "final class StorageFileClosureEvidence {",
        "  void importAndExport(Context context, Uri uri) throws IOException {",
        "    context.getContentResolver().takePersistableUriPermission(uri, Intent.FLAG_GRANT_READ_URI_PERMISSION);",
        "    DocumentFile document = DocumentFile.fromSingleUri(context, uri);",
        "    String mimeType = context.getContentResolver().getType(uri);",
        "    Cursor cursor = context.getContentResolver().query(uri, null, null, null, null);",
        "    int sizeColumn = cursor.getColumnIndex(OpenableColumns.SIZE);",
        "    validateFileSize(sizeColumn, mimeType);",
        "    File exportDir = context.getExternalFilesDir(\"exports\");",
        "    try (InputStream input = context.getContentResolver().openInputStream(uri);",
        "         OutputStream output = context.getContentResolver().openOutputStream(uri)) {",
        "      copyFile(input, output, exportDir, document);",
        "    } catch (IOException error) {",
        "      handleFileImportError(error);",
        "    } finally {",
        "      context.getContentResolver().releasePersistableUriPermission(uri, Intent.FLAG_GRANT_READ_URI_PERMISSION);",
        "      context.revokeUriPermission(uri, Intent.FLAG_GRANT_READ_URI_PERMISSION);",
        "    }",
        "  }",
        "",
        "  void validateFileSize(int sizeColumn, String mimeType) {}",
        "  void copyFile(InputStream input, OutputStream output, File exportDir, DocumentFile document) {}",
        "  void handleFileImportError(IOException error) {}",
        "}"
      ].join("\n"),
      "utf-8"
    );

    const result = run(["scan", project, "--json"]);
    assert.equal(result.status, 0, result.stderr);
    const report = JSON.parse(result.stdout);
    assert.ok(report.scan.storageFileValidationSignals.some((item) => item.signal === "content_uri_stream_handling"));
    assert.ok(report.scan.storageFileValidationSignals.some((item) => item.signal === "app_private_storage_destination"));
    assert.ok(report.scan.storageFileValidationSignals.some((item) => item.signal === "uri_permission_lifecycle"));
    assert.ok(report.scan.storageFileValidationSignals.some((item) => item.signal === "mime_size_validation"));
    assert.ok(report.scan.storageFileValidationSignals.some((item) => item.signal === "import_export_error_recovery"));
    assert.equal(report.scan.storageFileValidationIssues.length, 0);
    assert.ok(!report.findings.some((finding) => finding.ruleId === "android.storage_file_validation_evidence"));
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("scan Android media picker project with local closure evidence does not flag media validation gap", () => {
  const tempDir = makeTempDir();
  const project = path.join(tempDir, "android-native");
  try {
    copyDirSync(path.join(ROOT, "examples", "android-native"), project);
    const sourceDir = path.join(project, "app", "src", "main", "java", "com", "example", "androidnative");
    fs.writeFileSync(
      path.join(sourceDir, "MediaPickerClosureEvidence.java"),
      [
        "package com.example.androidnative;",
        "",
        "import android.content.Context;",
        "import android.database.Cursor;",
        "import android.net.Uri;",
        "import android.provider.OpenableColumns;",
        "import androidx.activity.result.ActivityResultCallback;",
        "import androidx.camera.core.ImageCaptureException;",
        "import androidx.camera.lifecycle.ProcessCameraProvider;",
        "import androidx.core.content.FileProvider;",
        "import androidx.exifinterface.media.ExifInterface;",
        "import java.io.File;",
        "",
        "final class MediaPickerClosureEvidence {",
        "  void closeMediaFlow(Context context, Uri selectedUri, File outputFile, ProcessCameraProvider cameraProvider) throws Exception {",
        "    ActivityResultCallback<Uri> callback = uri -> handleSelectedMediaUri(context, uri);",
        "    Uri captureUri = prepareCaptureOutputUri(context, outputFile);",
        "    bindCameraUseCases(cameraProvider);",
        "    validateMediaSizeAndMime(context, selectedUri);",
        "    stripExifLocation(outputFile);",
        "    handleMediaCancelOrError(selectedUri);",
        "  }",
        "",
        "  void handleSelectedMediaUri(Context context, Uri uri) {",
        "    if (uri == null) {",
        "      handleMediaCancelOrError(uri);",
        "      return;",
        "    }",
        "    context.getContentResolver().openInputStream(uri);",
        "  }",
        "",
        "  Uri prepareCaptureOutputUri(Context context, File outputFile) {",
        "    return FileProvider.getUriForFile(context, \"com.example.androidnative.files\", outputFile);",
        "  }",
        "",
        "  void bindCameraUseCases(ProcessCameraProvider cameraProvider) {",
        "    cameraProvider.unbindAll();",
        "    cameraProvider.bindToLifecycle(null, null);",
        "  }",
        "",
        "  void validateMediaSizeAndMime(Context context, Uri uri) {",
        "    String mimeType = context.getContentResolver().getType(uri);",
        "    Cursor cursor = context.getContentResolver().query(uri, new String[] { OpenableColumns.SIZE }, null, null, null);",
        "    validateMediaSize(mimeType, cursor);",
        "  }",
        "",
        "  void stripExifLocation(File outputFile) throws Exception {",
        "    ExifInterface exif = new ExifInterface(outputFile.getAbsolutePath());",
        "    exif.setLatLong(0.0d, 0.0d);",
        "    exif.saveAttributes();",
        "  }",
        "",
        "  void validateMediaSize(String mimeType, Cursor cursor) {}",
        "  void handleMediaCancelOrError(Uri uri) {}",
        "  void onImageSavedError(ImageCaptureException error) {}",
        "}"
      ].join("\n"),
      "utf-8"
    );

    const result = run(["scan", project, "--json"]);
    assert.equal(result.status, 0, result.stderr);
    const report = JSON.parse(result.stdout);
    assert.ok(report.scan.mediaPickerValidationSignals.some((item) => item.signal === "activity_result_callback_handling"));
    assert.ok(report.scan.mediaPickerValidationSignals.some((item) => item.signal === "capture_output_uri"));
    assert.ok(report.scan.mediaPickerValidationSignals.some((item) => item.signal === "camerax_lifecycle_handling"));
    assert.ok(report.scan.mediaPickerValidationSignals.some((item) => item.signal === "media_uri_processing"));
    assert.ok(report.scan.mediaPickerValidationSignals.some((item) => item.signal === "exif_privacy_handling"));
    assert.ok(report.scan.mediaPickerValidationSignals.some((item) => item.signal === "mime_size_validation"));
    assert.ok(report.scan.mediaPickerValidationSignals.some((item) => item.signal === "cancel_error_recovery"));
    assert.equal(report.scan.mediaPickerValidationIssues.length, 0);
    assert.ok(!report.findings.some((finding) => finding.ruleId === "android.media_picker_validation_evidence"));
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("scan Android device capability project with local closure evidence does not flag device validation gap", () => {
  const tempDir = makeTempDir();
  const project = path.join(tempDir, "android-native");
  try {
    copyDirSync(path.join(ROOT, "examples", "android-native"), project);
    const sourceDir = path.join(project, "app", "src", "main", "java", "com", "example", "androidnative");
    fs.writeFileSync(
      path.join(sourceDir, "DeviceCapabilityClosureEvidence.java"),
      [
        "package com.example.androidnative;",
        "",
        "import android.Manifest;",
        "import android.bluetooth.BluetoothAdapter;",
        "import android.bluetooth.BluetoothGatt;",
        "import android.bluetooth.BluetoothGattCallback;",
        "import android.bluetooth.BluetoothProfile;",
        "import android.bluetooth.le.BluetoothLeScanner;",
        "import android.bluetooth.le.ScanCallback;",
        "import android.bluetooth.le.ScanResult;",
        "import android.content.Context;",
        "import android.content.pm.PackageManager;",
        "import android.nfc.NfcAdapter;",
        "import android.nfc.Tag;",
        "import android.nfc.TagLostException;",
        "import android.nfc.tech.IsoDep;",
        "import androidx.core.app.ActivityCompat;",
        "import com.google.mlkit.vision.barcode.BarcodeScanner;",
        "import com.google.mlkit.vision.barcode.common.Barcode;",
        "import java.io.IOException;",
        "import java.util.List;",
        "",
        "final class DeviceCapabilityClosureEvidence {",
        "  void closeDeviceFlows(Context context, BluetoothAdapter adapter, BluetoothLeScanner scanner, BluetoothGatt gatt, NfcAdapter nfcAdapter, Tag tag, BarcodeScanner barcodeScanner) {",
        "    if (ActivityCompat.checkSelfPermission(context, Manifest.permission.BLUETOOTH_SCAN) != PackageManager.PERMISSION_GRANTED) {",
        "      requestDevicePermission();",
        "      return;",
        "    }",
        "    if (adapter == null || !adapter.isEnabled() || !context.getPackageManager().hasSystemFeature(PackageManager.FEATURE_BLUETOOTH_LE)) {",
        "      handleNoDeviceCapability();",
        "      return;",
        "    }",
        "    scanner.startScan(new ClosingScanCallback(scanner));",
        "    handleGattLifecycle(gatt);",
        "    handleNfcTag(tag);",
        "    handleBarcodeScanner(barcodeScanner);",
        "    recordDeviceCapabilityResult(\"ble-nfc-barcode-matrix\");",
        "  }",
        "",
        "  static final class ClosingScanCallback extends ScanCallback {",
        "    private final BluetoothLeScanner scanner;",
        "    ClosingScanCallback(BluetoothLeScanner scanner) { this.scanner = scanner; }",
        "    @Override public void onScanResult(int callbackType, ScanResult result) { scanner.stopScan(this); }",
        "    @Override public void onScanFailed(int errorCode) { handleScanFailure(errorCode); }",
        "  }",
        "",
        "  void handleGattLifecycle(BluetoothGatt gatt) {",
        "    BluetoothGattCallback callback = new BluetoothGattCallback() {",
        "      @Override public void onConnectionStateChange(BluetoothGatt gatt, int status, int newState) {",
        "        if (newState == BluetoothProfile.STATE_CONNECTED) {",
        "          gatt.discoverServices();",
        "        } else {",
        "          gatt.close();",
        "        }",
        "      }",
        "    };",
        "    gatt.disconnect();",
        "    gatt.close();",
        "  }",
        "",
        "  void handleNfcTag(Tag tag) {",
        "    if (tag == null) {",
        "      handleNoDeviceCapability();",
        "      return;",
        "    }",
        "    IsoDep isoDep = IsoDep.get(tag);",
        "    if (isoDep == null) {",
        "      handleNoDeviceCapability();",
        "      return;",
        "    }",
        "    try {",
        "      isoDep.connect();",
        "      isoDep.transceive(new byte[] { 0x00 });",
        "    } catch (TagLostException error) {",
        "      handleNfcError(error);",
        "    } catch (IOException error) {",
        "      handleNfcError(error);",
        "    } finally {",
        "      try { isoDep.close(); } catch (IOException ignored) {}",
        "    }",
        "  }",
        "",
        "  void handleBarcodeScanner(BarcodeScanner barcodeScanner) {",
        "    barcodeScanner.process(null)",
        "      .addOnSuccessListener(this::handleBarcodeResults)",
        "      .addOnFailureListener(this::handleBarcodeFailure);",
        "  }",
        "",
        "  void handleBarcodeResults(List<Barcode> barcodes) {}",
        "  void handleBarcodeFailure(Exception error) {}",
        "  static void handleScanFailure(int errorCode) {}",
        "  void requestDevicePermission() {}",
        "  void handleNoDeviceCapability() {}",
        "  void handleNfcError(Exception error) {}",
        "  void recordDeviceCapabilityResult(String matrixName) {}",
        "}"
      ].join("\n"),
      "utf-8"
    );

    const result = run(["scan", project, "--json"]);
    assert.equal(result.status, 0, result.stderr);
    const report = JSON.parse(result.stdout);
    assert.ok(report.scan.deviceCapabilityValidationSignals.some((item) => item.signal === "permission_state_handling"));
    assert.ok(report.scan.deviceCapabilityValidationSignals.some((item) => item.signal === "hardware_state_fallback"));
    assert.ok(report.scan.deviceCapabilityValidationSignals.some((item) => item.signal === "ble_scan_callback_handling"));
    assert.ok(report.scan.deviceCapabilityValidationSignals.some((item) => item.signal === "gatt_connection_lifecycle"));
    assert.ok(report.scan.deviceCapabilityValidationSignals.some((item) => item.signal === "nfc_tag_error_recovery"));
    assert.ok(report.scan.deviceCapabilityValidationSignals.some((item) => item.signal === "barcode_result_error_handling"));
    assert.ok(report.scan.deviceCapabilityValidationSignals.some((item) => item.signal === "device_matrix_test_evidence"));
    assert.equal(report.scan.deviceCapabilityValidationIssues.length, 0);
    assert.ok(!report.findings.some((finding) => finding.ruleId === "android.device_capability_validation_evidence"));
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("scan Android security/auth project with local closure evidence does not flag security validation gap", () => {
  const tempDir = makeTempDir();
  const project = path.join(tempDir, "android-native");
  try {
    copyDirSync(path.join(ROOT, "examples", "android-native"), project);
    const sourceDir = path.join(project, "app", "src", "main", "java", "com", "example", "androidnative");
    fs.writeFileSync(
      path.join(sourceDir, "SecurityAuthClosureEvidence.java"),
      [
        "package com.example.androidnative;",
        "",
        "import android.content.Context;",
        "import android.security.keystore.KeyPermanentlyInvalidatedException;",
        "import android.security.keystore.UserNotAuthenticatedException;",
        "import androidx.biometric.BiometricManager;",
        "import androidx.biometric.BiometricPrompt;",
        "import androidx.security.crypto.EncryptedSharedPreferences;",
        "import androidx.security.crypto.MasterKey;",
        "import java.security.GeneralSecurityException;",
        "import java.security.InvalidKeyException;",
        "import java.security.KeyStore;",
        "import javax.crypto.Cipher;",
        "import javax.crypto.KeyGenerator;",
        "",
        "final class SecurityAuthClosureEvidence {",
        "  void closeSecurityFlows(Context context, BiometricManager manager, KeyStore keyStore, Cipher cipher) throws Exception {",
        "    int status = manager.canAuthenticate(BiometricManager.Authenticators.BIOMETRIC_STRONG | BiometricManager.Authenticators.DEVICE_CREDENTIAL);",
        "    if (status != BiometricManager.BIOMETRIC_SUCCESS) {",
        "      handleNoAuthenticator(status);",
        "      return;",
        "    }",
        "    BiometricPrompt.AuthenticationCallback callback = new BiometricPrompt.AuthenticationCallback() {",
        "      @Override public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult result) { recordSecurityAuthResult(\"biometric-success\"); }",
        "      @Override public void onAuthenticationError(int errorCode, CharSequence errString) { handleBiometricError(errorCode); }",
        "      @Override public void onAuthenticationFailed() { handleBiometricFailure(); }",
        "    };",
        "    ensureKeyLifecycle(keyStore);",
        "    handleEncryptedStorage(context);",
        "    verifyCryptoTestVector(cipher);",
        "    recordSecurityAuthResult(\"securityAuthMatrix\");",
        "  }",
        "",
        "  void ensureKeyLifecycle(KeyStore keyStore) throws Exception {",
        "    if (!keyStore.containsAlias(\"token_aead_key\")) {",
        "      regenerateAuthBoundKey();",
        "    }",
        "    keyStore.getKey(\"token_aead_key\", null);",
        "    keyStore.deleteEntry(\"old_token_aead_key\");",
        "    KeyGenerator generator = KeyGenerator.getInstance(\"AES\", \"AndroidKeyStore\");",
        "    generator.generateKey();",
        "  }",
        "",
        "  void verifyCryptoTestVector(Cipher cipher) {",
        "    try {",
        "      cipher.doFinal(new byte[] { 0x01, 0x02 });",
        "      testVectorCipher();",
        "    } catch (KeyPermanentlyInvalidatedException error) {",
        "      handleKeyInvalidated(error);",
        "    } catch (UserNotAuthenticatedException error) {",
        "      handleKeyAuthRequired(error);",
        "    } catch (InvalidKeyException error) {",
        "      regenerateAuthBoundKey();",
        "    } catch (GeneralSecurityException error) {",
        "      handleSecurityError(error);",
        "    }",
        "  }",
        "",
        "  void handleEncryptedStorage(Context context) throws GeneralSecurityException {",
        "    try {",
        "      MasterKey masterKey = new MasterKey.Builder(context).build();",
        "      android.content.SharedPreferences prefs = EncryptedSharedPreferences.create(context, \"secure_tokens\", masterKey, EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV, EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM);",
        "      prefs.getString(\"session_token\", \"\");",
        "      prefs.edit().putString(\"session_token\", \"token\").remove(\"session_token\").clear().apply();",
        "      migrateSecureToken();",
        "    } catch (GeneralSecurityException error) {",
        "      handleSecureStorageError(error);",
        "    }",
        "  }",
        "",
        "  void handleNoAuthenticator(int status) {}",
        "  void handleBiometricError(int errorCode) {}",
        "  void handleBiometricFailure() {}",
        "  void handleKeyInvalidated(Exception error) {}",
        "  void handleKeyAuthRequired(Exception error) {}",
        "  void handleSecurityError(Exception error) {}",
        "  void handleSecureStorageError(Exception error) {}",
        "  void regenerateAuthBoundKey() {}",
        "  void migrateSecureToken() {}",
        "  void testVectorCipher() {}",
        "  void recordSecurityAuthResult(String matrixName) {}",
        "}"
      ].join("\n"),
      "utf-8"
    );

    const result = run(["scan", project, "--json"]);
    assert.equal(result.status, 0, result.stderr);
    const report = JSON.parse(result.stdout);
    assert.ok(report.scan.securityAuthValidationSignals.some((item) => item.signal === "authentication_callback_handling"));
    assert.ok(report.scan.securityAuthValidationSignals.some((item) => item.signal === "authenticator_capability_fallback"));
    assert.ok(report.scan.securityAuthValidationSignals.some((item) => item.signal === "keystore_key_lifecycle"));
    assert.ok(report.scan.securityAuthValidationSignals.some((item) => item.signal === "key_invalidation_recovery"));
    assert.ok(report.scan.securityAuthValidationSignals.some((item) => item.signal === "encrypted_storage_lifecycle"));
    assert.ok(report.scan.securityAuthValidationSignals.some((item) => item.signal === "crypto_test_vector_evidence"));
    assert.ok(report.scan.securityAuthValidationSignals.some((item) => item.signal === "secure_storage_error_recovery"));
    assert.ok(report.scan.securityAuthValidationSignals.some((item) => item.signal === "security_matrix_test_evidence"));
    assert.equal(report.scan.securityAuthValidationIssues.length, 0);
    assert.ok(!report.findings.some((finding) => finding.ruleId === "android.security_auth_validation_evidence"));
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("scan Android WebView project with local migration closure evidence does not flag WebView validation gap", () => {
  const tempDir = makeTempDir();
  const project = path.join(tempDir, "android-native");
  try {
    copyDirSync(path.join(ROOT, "examples", "android-native"), project);
    const sourceDir = path.join(project, "app", "src", "main", "java", "com", "example", "androidnative");
    fs.writeFileSync(
      path.join(sourceDir, "WebViewClosureEvidence.java"),
      [
        "package com.example.androidnative;",
        "",
        "import android.app.DownloadManager;",
        "import android.net.Uri;",
        "import android.webkit.CookieManager;",
        "import android.webkit.ValueCallback;",
        "import android.webkit.WebResourceRequest;",
        "import android.webkit.WebSettings;",
        "import android.webkit.WebView;",
        "import android.webkit.WebViewClient;",
        "",
        "final class WebViewClosureEvidence {",
        "  void configure(WebView webView, ValueCallback<Uri[]> filePathCallback, Uri selectedUri) {",
        "    webView.getSettings().setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);",
        "    webView.getSettings().setAllowFileAccess(false);",
        "    webView.setWebViewClient(new WebViewClient() {",
        "      @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {",
        "        return !allowedWebViewHost(request.getUrl().getHost());",
        "      }",
        "    });",
        "    validateBridgePayload(\"checkout\", \"{}\");",
        "    filePathCallback.onReceiveValue(new Uri[] { selectedUri });",
        "    DownloadManager.Request request = new DownloadManager.Request(Uri.parse(\"https://pay.example.com/export.pdf\"));",
        "    request.setDestinationInExternalFilesDir(null, \"downloads\", \"export.pdf\");",
        "    CookieManager.getInstance().flush();",
        "    CookieManager.getInstance().removeSessionCookies(null);",
        "  }",
        "",
        "  boolean allowedWebViewHost(String host) { return \"pay.example.com\".equals(host); }",
        "  void validateBridgePayload(String command, String payload) {}",
        "}"
      ].join("\n"),
      "utf-8"
    );

    const result = run(["scan", project, "--json"]);
    assert.equal(result.status, 0, result.stderr);
    const report = JSON.parse(result.stdout);
    assert.ok(report.scan.webViewValidationSignals.some((item) => item.signal === "navigation_allowlist"));
    assert.ok(report.scan.webViewValidationSignals.some((item) => item.signal === "jsbridge_input_validation"));
    assert.ok(report.scan.webViewValidationSignals.some((item) => item.signal === "file_chooser_callback"));
    assert.ok(report.scan.webViewValidationSignals.some((item) => item.signal === "download_handling"));
    assert.ok(report.scan.webViewValidationSignals.some((item) => item.signal === "cookie_session_handling"));
    assert.ok(report.scan.webViewValidationSignals.some((item) => item.signal === "webview_security_hardening"));
    assert.equal(report.scan.webViewValidationIssues.length, 0);
    assert.ok(!report.findings.some((finding) => finding.ruleId === "android.webview_validation_evidence"));
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("scan ArkTS WebView project with local closure evidence does not flag ArkTS WebView validation gap", () => {
  const tempDir = makeTempDir();
  const project = path.join(tempDir, "harmonyos-arkts-api");
  try {
    copyDirSync(path.join(ROOT, "examples", "harmonyos-arkts-api"), project);
    const sourceFile = path.join(project, "entry", "src", "main", "ets", "pages", "Index.ets");
    fs.appendFileSync(
      sourceFile,
      [
        "",
        "function allowedArkWebHost(host: string): boolean { return host === 'example.com'; }",
        "function validateBridgePayload(command: string, payload: string): boolean { return command.length > 0 && payload.length >= 0; }",
        "function onShowFileSelector(params: FileSelectorParam): void { console.info('file selector ready'); }",
        "function saveArkWebDownload(url: string): void { console.info(url); }",
        "function clearArkWebSession(): void { console.info('clear session'); }",
        "function recoverArkWebOnError(code: number): void { console.info(String(code)); }"
      ].join("\n"),
      "utf-8"
    );

    const result = run(["scan", project, "--json"]);
    assert.equal(result.status, 0, result.stderr);
    const report = JSON.parse(result.stdout);
    assert.ok(report.scan.webViewValidationSignals.some((item) => item.sourceLanguage === "arkts" && item.signal === "navigation_allowlist"));
    assert.ok(report.scan.webViewValidationSignals.some((item) => item.sourceLanguage === "arkts" && item.signal === "jsbridge_input_validation"));
    assert.ok(report.scan.webViewValidationSignals.some((item) => item.sourceLanguage === "arkts" && item.signal === "file_chooser_callback"));
    assert.ok(report.scan.webViewValidationSignals.some((item) => item.sourceLanguage === "arkts" && item.signal === "download_handling"));
    assert.ok(report.scan.webViewValidationSignals.some((item) => item.sourceLanguage === "arkts" && item.signal === "cookie_session_handling"));
    assert.ok(report.scan.webViewValidationSignals.some((item) => item.sourceLanguage === "arkts" && item.signal === "webview_error_recovery"));
    assert.ok(!report.scan.webViewValidationIssues.some((issue) => issue.sourceLanguage === "arkts"));
    assert.ok(!report.findings.some((finding) => finding.ruleId === "arkts.webview_validation_evidence"));
    assert.ok(!report.findings.some((finding) => finding.ruleId === "android.webview_validation_evidence"));
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("scan ArkTS file/media project with local read-write closure evidence does not flag ArkTS storage validation gap", () => {
  const tempDir = makeTempDir();
  const project = path.join(tempDir, "harmonyos-arkts-api");
  try {
    copyDirSync(path.join(ROOT, "examples", "harmonyos-arkts-api"), project);
    const sourceFile = path.join(project, "entry", "src", "main", "ets", "pages", "Index.ets");
    fs.appendFileSync(
      sourceFile,
      [
        "",
        "function validateArktsFileSizeMimeType(fileSize: number, fileType: string): boolean { return fileSize < 10485760 && fileType === 'text/plain'; }",
        "function handleArktsFileImportError(error: Error): void { console.info(error.message); }",
        "function releaseFileAccessGrant(): void { console.info('release file access'); }",
        "function saveArktsFile(fileName: string): void { console.info(fileName); }",
        "const stat = fs.statSync('sandbox.txt');",
        "validateArktsFileSizeMimeType(stat.size, fileType);",
        "handleArktsFileImportError(new Error('permission denied'));"
      ].join("\n"),
      "utf-8"
    );

    const result = run(["scan", project, "--json"]);
    assert.equal(result.status, 0, result.stderr);
    const report = JSON.parse(result.stdout);
    assert.ok(report.scan.storageFileValidationSignals.some((item) => item.sourceLanguage === "arkts" && item.signal === "content_uri_stream_handling"));
    assert.ok(report.scan.storageFileValidationSignals.some((item) => item.sourceLanguage === "arkts" && item.signal === "app_private_storage_destination"));
    assert.ok(report.scan.storageFileValidationSignals.some((item) => item.sourceLanguage === "arkts" && item.signal === "mime_size_validation"));
    assert.ok(report.scan.storageFileValidationSignals.some((item) => item.sourceLanguage === "arkts" && item.signal === "import_export_error_recovery"));
    assert.ok(report.scan.storageFileValidationSignals.some((item) => item.sourceLanguage === "arkts" && item.signal === "uri_permission_lifecycle"));
    assert.ok(report.scan.storageFileValidationSignals.some((item) => item.sourceLanguage === "arkts" && item.signal === "download_save_closure"));
    assert.ok(!report.scan.storageFileValidationIssues.some((issue) => issue.sourceLanguage === "arkts"));
    assert.ok(!report.findings.some((finding) => finding.ruleId === "arkts.storage_file_validation_evidence"));
    assert.ok(!report.findings.some((finding) => finding.ruleId === "android.storage_file_validation_evidence"));
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("scan ArkTS media picker project with local closure evidence does not flag ArkTS media validation gap", () => {
  const tempDir = makeTempDir();
  const project = path.join(tempDir, "harmonyos-arkts-api");
  try {
    copyDirSync(path.join(ROOT, "examples", "harmonyos-arkts-api"), project);
    const sourceFile = path.join(project, "entry", "src", "main", "ets", "pages", "Index.ets");
    fs.appendFileSync(
      sourceFile,
      [
        "",
        "function handleArktsMediaPickerResult(uri: string): void { console.info(uri); }",
        "function prepareArktsCameraOutputUri(): string { return getContext(this).filesDir + '/capture.jpg'; }",
        "function releaseArktsCameraSession(): void { console.info('release camera'); }",
        "function handleArktsSelectedMediaUri(mediaUri: string): void { console.info(mediaUri); }",
        "function removeGpsMetadata(): void { console.info('strip exif'); }",
        "function validateMediaSizeMimeType(fileSize: number, fileType: string): boolean { return fileSize < 10485760 && fileType === 'image/jpeg'; }",
        "function handleArktsMediaPickerError(error: BusinessError): void { console.info(error.message); }",
        "const picker = new photoAccessHelper.PhotoViewPicker();",
        "picker.select({ MIMEType: 'image/*' }).then((result) => handleArktsMediaPickerResult(result.photoUris[0])).catch((error: BusinessError) => handleArktsMediaPickerError(error));",
        "const cameraInput = camera.getCameraManager(getContext(this));",
        "releaseArktsCameraSession();",
        "validateMediaSizeMimeType(1024, 'image/jpeg');"
      ].join("\n"),
      "utf-8"
    );

    const result = run(["scan", project, "--json"]);
    assert.equal(result.status, 0, result.stderr);
    const report = JSON.parse(result.stdout);
    assert.ok(report.scan.mediaPickerValidationSignals.some((item) => item.sourceLanguage === "arkts" && item.signal === "activity_result_callback_handling"));
    assert.ok(report.scan.mediaPickerValidationSignals.some((item) => item.sourceLanguage === "arkts" && item.signal === "capture_output_uri"));
    assert.ok(report.scan.mediaPickerValidationSignals.some((item) => item.sourceLanguage === "arkts" && item.signal === "camerax_lifecycle_handling"));
    assert.ok(report.scan.mediaPickerValidationSignals.some((item) => item.sourceLanguage === "arkts" && item.signal === "media_uri_processing"));
    assert.ok(report.scan.mediaPickerValidationSignals.some((item) => item.sourceLanguage === "arkts" && item.signal === "exif_privacy_handling"));
    assert.ok(report.scan.mediaPickerValidationSignals.some((item) => item.sourceLanguage === "arkts" && item.signal === "mime_size_validation"));
    assert.ok(report.scan.mediaPickerValidationSignals.some((item) => item.sourceLanguage === "arkts" && item.signal === "cancel_error_recovery"));
    assert.ok(!report.scan.mediaPickerValidationIssues.some((issue) => issue.sourceLanguage === "arkts"));
    assert.ok(!report.findings.some((finding) => finding.ruleId === "arkts.media_picker_validation_evidence"));
    assert.ok(!report.findings.some((finding) => finding.ruleId === "android.media_picker_validation_evidence"));
    assert.ok(!report.findings.some((finding) => finding.ruleId === "android.media_picker_migration"));
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("scan ArkTS audio microphone project with local closure evidence does not flag ArkTS audio validation gap", () => {
  const tempDir = makeTempDir();
  const project = path.join(tempDir, "harmonyos-arkts-api");
  try {
    copyDirSync(path.join(ROOT, "examples", "harmonyos-arkts-api"), project);
    const sourceFile = path.join(project, "entry", "src", "main", "ets", "pages", "Index.ets");
    fs.appendFileSync(
      sourceFile,
      [
        "",
        "function handleArktsMicrophonePermissionDenied(permission: string): void { console.info(permission); }",
        "const atManager = abilityAccessCtrl.createAtManager();",
        "atManager.requestPermissionsFromUser(getContext(this), ['ohos.permission.MICROPHONE']).then((result) => handleArktsMicrophonePermissionDenied('MICROPHONE'));",
        "const audioCapturer = audio.createAudioCapturer({ sampleRate: 48000, bitRate: 128000, channelCount: 1, maxDuration: 60000, maxFileSize: 5242880 }); audioCapturer.start(); audioCapturer.stop();",
        "audioCapturer.release();",
        "function handleArktsAudioError(error: BusinessError): void { console.info(error.message); }",
        "const audioPrivacyNotice = 'recording purpose notice';",
        "const recordingIndicator = true;",
        "const targetAudioDeviceMatrix = ['speaker', 'headset', 'interruption', 'permission-denied'];",
        "function recordAudioTestResult(device: string, scenario: string): void { console.info(device + scenario); }",
        "recordAudioTestResult('Mate60', targetAudioDeviceMatrix[0]);"
      ].join("\n"),
      "utf-8"
    );

    const result = run(["scan", project, "--json"]);
    assert.equal(result.status, 0, result.stderr);
    const report = JSON.parse(result.stdout);
    assert.ok(report.scan.audioMicrophoneValidationSignals.some((item) => item.sourceLanguage === "arkts" && item.signal === "permission_state_handling"));
    assert.ok(report.scan.audioMicrophoneValidationSignals.some((item) => item.sourceLanguage === "arkts" && item.signal === "audio_capture_start_stop"));
    assert.ok(report.scan.audioMicrophoneValidationSignals.some((item) => item.sourceLanguage === "arkts" && item.signal === "audio_lifecycle_release"));
    assert.ok(report.scan.audioMicrophoneValidationSignals.some((item) => item.sourceLanguage === "arkts" && item.signal === "audio_error_recovery"));
    assert.ok(report.scan.audioMicrophoneValidationSignals.some((item) => item.sourceLanguage === "arkts" && item.signal === "audio_file_format_duration_governance"));
    assert.ok(report.scan.audioMicrophoneValidationSignals.some((item) => item.sourceLanguage === "arkts" && item.signal === "audio_privacy_indicator_governance"));
    assert.ok(report.scan.audioMicrophoneValidationSignals.some((item) => item.sourceLanguage === "arkts" && item.signal === "audio_device_matrix_evidence"));
    assert.ok(!report.scan.audioMicrophoneValidationIssues.some((issue) => issue.sourceLanguage === "arkts"));
    assert.ok(!report.findings.some((finding) => finding.ruleId === "arkts.audio_microphone_validation_evidence"));
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("scan ArkTS network request project with local closure evidence does not flag ArkTS network validation gap", () => {
  const tempDir = makeTempDir();
  const project = path.join(tempDir, "harmonyos-arkts-api");
  try {
    copyDirSync(path.join(ROOT, "examples", "harmonyos-arkts-api"), project);
    const sourceFile = path.join(project, "entry", "src", "main", "ets", "pages", "Index.ets");
    fs.appendFileSync(
      sourceFile,
      [
        "",
        "const networkDomainAllowlist = ['https://api.example.com'];",
        "async function requestArktsProfileWithClosure(httpRequest: object): Promise<void> {",
        "  try {",
        "    const response = { responseCode: 200, result: '{\"ok\":true}', headers: {} };",
        "    const parsed = JSON.parse(response.result);",
        "    console.info(String(response.responseCode) + JSON.stringify(parsed));",
        "  } catch (error: BusinessError) {",
        "    handleArktsNetworkError(error);",
        "  } finally {",
        "    httpRequest.destroy();",
        "  }",
        "}",
        "const requestPolicy = { connectTimeout: 5000, readTimeout: 5000, retryCount: 2, exponentialBackoff: true };",
        "const targetNetworkMatrix = ['wifi', 'cellular', 'weakNetwork', 'airplaneMode', 'dnsFailure'];",
        "function handleArktsNetworkError(error: BusinessError): void { console.info(error.message); }",
        "function recordNetworkAcceptanceMatrix(item: string): void { console.info(item + requestPolicy.retryCount + networkDomainAllowlist[0]); }",
        "recordNetworkAcceptanceMatrix(targetNetworkMatrix[0]);"
      ].join("\n"),
      "utf-8"
    );

    const result = run(["scan", project, "--json"]);
    assert.equal(result.status, 0, result.stderr);
    const report = JSON.parse(result.stdout);
    assert.ok(report.scan.networkRequestValidationSignals.some((item) => item.sourceLanguage === "arkts" && item.signal === "network_response_handling"));
    assert.ok(report.scan.networkRequestValidationSignals.some((item) => item.sourceLanguage === "arkts" && item.signal === "network_error_recovery"));
    assert.ok(report.scan.networkRequestValidationSignals.some((item) => item.sourceLanguage === "arkts" && item.signal === "network_timeout_retry"));
    assert.ok(report.scan.networkRequestValidationSignals.some((item) => item.sourceLanguage === "arkts" && item.signal === "network_resource_cleanup"));
    assert.ok(report.scan.networkRequestValidationSignals.some((item) => item.sourceLanguage === "arkts" && item.signal === "network_security_governance"));
    assert.ok(report.scan.networkRequestValidationSignals.some((item) => item.sourceLanguage === "arkts" && item.signal === "network_device_matrix_evidence"));
    assert.ok(!report.scan.networkRequestValidationIssues.some((issue) => issue.sourceLanguage === "arkts"));
    assert.ok(!report.findings.some((finding) => finding.ruleId === "arkts.network_request_validation_evidence"));
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("scan ArkTS device capability project with local closure evidence does not flag ArkTS device validation gap", () => {
  const tempDir = makeTempDir();
  const project = path.join(tempDir, "harmonyos-arkts-api");
  try {
    copyDirSync(path.join(ROOT, "examples", "harmonyos-arkts-api"), project);
    const sourceFile = path.join(project, "entry", "src", "main", "ets", "pages", "Index.ets");
    fs.appendFileSync(
      sourceFile,
      [
        "",
        "function handleArktsDevicePermissionDenied(permission: string): void { console.info(permission); }",
        "const deviceAtManager = abilityAccessCtrl.createAtManager();",
        "deviceAtManager.requestPermissionsFromUser(getContext(this), ['ohos.permission.BLUETOOTH']).then((result) => handleArktsDevicePermissionDenied('BLUETOOTH'));",
        "function handleNoDeviceCapability(reason: string): void { console.info(reason); }",
        "if (!isBluetoothEnabled()) { handleNoDeviceCapability('bluetooth off'); }",
        "ble.on('BLEDeviceFind', (devices: Array<object>) => handleBleScanResult(devices));",
        "function handleBleScanResult(devices: Array<object>): void { console.info(String(devices.length)); }",
        "const closingGattClient = ble.createGattClientDevice('00:11:22:33:44:55');",
        "closingGattClient.getServices();",
        "closingGattClient.readCharacteristicValue(null);",
        "function handleNfcError(error: BusinessError): void { console.info(error.message); }",
        "const nfcBusinessError = 'tag lost recovery';",
        "function handleBarcodeResult(result: ScanResult): void { console.info(JSON.stringify(result)); }",
        "function handleBarcodeFailure(error: BusinessError): void { console.info(error.message); }",
        "const targetDeviceMatrix = ['Mate60', 'BLE peripheral', 'NFC card', 'barcode low light', 'permission denied'];",
        "function recordDeviceCapabilityResult(item: string): void { console.info(item); }",
        "recordDeviceCapabilityResult(targetDeviceMatrix[0]);"
      ].join("\n"),
      "utf-8"
    );

    const result = run(["scan", project, "--json"]);
    assert.equal(result.status, 0, result.stderr);
    const report = JSON.parse(result.stdout);
    assert.ok(report.scan.deviceCapabilityValidationSignals.some((item) => item.sourceLanguage === "arkts" && item.signal === "permission_state_handling"));
    assert.ok(report.scan.deviceCapabilityValidationSignals.some((item) => item.sourceLanguage === "arkts" && item.signal === "hardware_state_fallback"));
    assert.ok(report.scan.deviceCapabilityValidationSignals.some((item) => item.sourceLanguage === "arkts" && item.signal === "ble_scan_callback_handling"));
    assert.ok(report.scan.deviceCapabilityValidationSignals.some((item) => item.sourceLanguage === "arkts" && item.signal === "gatt_connection_lifecycle"));
    assert.ok(report.scan.deviceCapabilityValidationSignals.some((item) => item.sourceLanguage === "arkts" && item.signal === "nfc_tag_error_recovery"));
    assert.ok(report.scan.deviceCapabilityValidationSignals.some((item) => item.sourceLanguage === "arkts" && item.signal === "barcode_result_error_handling"));
    assert.ok(report.scan.deviceCapabilityValidationSignals.some((item) => item.sourceLanguage === "arkts" && item.signal === "device_matrix_test_evidence"));
    assert.ok(!report.scan.deviceCapabilityValidationIssues.some((issue) => issue.sourceLanguage === "arkts"));
    assert.ok(!report.findings.some((finding) => finding.ruleId === "arkts.device_capability_validation_evidence"));
    assert.ok(!report.findings.some((finding) => finding.ruleId === "android.device_capability_validation_evidence"));
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("scan ArkTS IAP project does not treat subscription product context as lifecycle governance", () => {
  const tempDir = makeTempDir();
  const project = path.join(tempDir, "harmonyos-arkts-api");
  try {
    copyDirSync(path.join(ROOT, "examples", "harmonyos-arkts-api"), project);
    const sourceFile = path.join(project, "entry", "src", "main", "ets", "pages", "Index.ets");
    fs.appendFileSync(
      sourceFile,
      [
        "",
        "type ArktsSubscriptionPurchase = { productType: string; orderId: string; purchaseToken: string; purchaseState: string; resultCode: number };",
        "async function reviewArktsSubscriptionPurchase(result: ArktsSubscriptionPurchase): Promise<void> {",
        "  handleArktsPurchaseResult(result);",
        "  verifyArktsIapReceiptOnServer(result.purchaseToken, result.orderId);",
        "  console.info(result.productType + ' subscription');",
        "}",
        "function handleArktsPurchaseResult(result: ArktsSubscriptionPurchase): void { console.info(result.purchaseState + result.resultCode); }",
        "function verifyArktsIapReceiptOnServer(purchaseToken: string, orderId: string): void { console.info(purchaseToken + orderId); }"
      ].join("\n"),
      "utf-8"
    );

    const result = run(["scan", project, "--json"]);
    assert.equal(result.status, 0, result.stderr);
    const report = JSON.parse(result.stdout);
    assert.ok(report.scan.iapValidationSignals.some((item) => item.sourceLanguage === "arkts" && item.signal === "purchase_result_handling"));
    assert.ok(report.scan.iapValidationSignals.some((item) => item.sourceLanguage === "arkts" && item.signal === "server_verification"));
    assert.ok(!report.scan.iapValidationSignals.some((item) => item.sourceLanguage === "arkts" &&
      item.signal === "refund_subscription_governance" &&
      item.excerpt.includes("subscription")));
    assert.ok(report.scan.iapValidationIssues.some((issue) => issue.sourceLanguage === "arkts" &&
      issue.arktsApiUsage &&
      issue.arktsApiUsage.symbol === "iap.createPurchase"));
    assert.ok(report.findings.some((finding) => finding.ruleId === "arkts.iap_validation_evidence"));
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("scan ArkTS IAP project with local purchase closure evidence does not flag ArkTS IAP validation gap", () => {
  const tempDir = makeTempDir();
  const project = path.join(tempDir, "harmonyos-arkts-api");
  try {
    copyDirSync(path.join(ROOT, "examples", "harmonyos-arkts-api"), project);
    const sourceFile = path.join(project, "entry", "src", "main", "ets", "pages", "Index.ets");
    fs.appendFileSync(
      sourceFile,
      [
        "",
        "type ArktsPurchaseResult = { resultCode: number; orderId: string; purchaseToken: string; purchaseState: string };",
        "async function closeArktsIapPurchase(result: ArktsPurchaseResult): Promise<void> {",
        "  handleArktsPurchaseResult(result);",
        "  await iap.confirmPurchase({ purchaseToken: result.purchaseToken, orderId: result.orderId });",
        "  verifyArktsIapReceiptOnServer(result.purchaseToken, result.orderId);",
        "  grantEntitlement(result.orderId);",
        "  restorePurchases();",
        "  refundRestoreMatrix.push('refund-restore-pass');",
        "}",
        "const refundRestoreMatrix = ['sandbox-purchase', 'cancel', 'refund', 'restore', 'weak-network'];",
        "function handleArktsPurchaseResult(result: ArktsPurchaseResult): void { console.info(result.purchaseState + result.resultCode); }",
        "function verifyArktsIapReceiptOnServer(purchaseToken: string, orderId: string): void { console.info(purchaseToken + orderId); }",
        "function grantEntitlement(orderId: string): void { console.info(orderId); }",
        "function restorePurchases(): void { console.info('restore'); }",
        "void closeArktsIapPurchase({ resultCode: 0, orderId: 'order-1', purchaseToken: 'token-1', purchaseState: 'purchased' });"
      ].join("\n"),
      "utf-8"
    );

    const result = run(["scan", project, "--json"]);
    assert.equal(result.status, 0, result.stderr);
    const report = JSON.parse(result.stdout);
    assert.ok(report.scan.iapValidationSignals.some((item) => item.sourceLanguage === "arkts" && item.signal === "purchase_result_handling"));
    assert.ok(report.scan.iapValidationSignals.some((item) => item.sourceLanguage === "arkts" && item.signal === "purchase_finalization"));
    assert.ok(report.scan.iapValidationSignals.some((item) => item.sourceLanguage === "arkts" && item.signal === "purchase_token_or_order_id"));
    assert.ok(report.scan.iapValidationSignals.some((item) => item.sourceLanguage === "arkts" && item.signal === "server_verification"));
    assert.ok(report.scan.iapValidationSignals.some((item) => item.sourceLanguage === "arkts" && item.signal === "restore_purchase"));
    assert.ok(report.scan.iapValidationSignals.some((item) => item.sourceLanguage === "arkts" && item.signal === "entitlement_grant"));
    assert.ok(report.scan.iapValidationSignals.some((item) => item.sourceLanguage === "arkts" && item.signal === "iap_matrix_test_evidence"));
    assert.ok(!report.scan.iapValidationIssues.some((issue) => issue.sourceLanguage === "arkts"));
    assert.ok(!report.findings.some((finding) => finding.ruleId === "arkts.iap_validation_evidence"));
    assert.ok(!report.findings.some((finding) => finding.ruleId === "commercial.iap_validation_evidence"));
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("scan ArkTS location project with local closure evidence does not flag ArkTS location validation gap", () => {
  const tempDir = makeTempDir();
  const project = path.join(tempDir, "harmonyos-arkts-api");
  try {
    copyDirSync(path.join(ROOT, "examples", "harmonyos-arkts-api"), project);
    const sourceFile = path.join(project, "entry", "src", "main", "ets", "pages", "Index.ets");
    fs.appendFileSync(
      sourceFile,
      [
        "",
        "function handleArktsLocationPermissionDenied(permission: string): void { console.info(permission); }",
        "function handleArktsApproximateLocation(location: object): void { console.info(JSON.stringify(location)); }",
        "function handleArktsLocationServiceDisabled(): void { console.info('location service disabled'); }",
        "function handleArktsLocationError(error: BusinessError): void { console.info(error.message); }",
        "function cleanupArktsLocationSubscription(): void { geoLocationManager.off('locationChange'); }",
        "const locationRequestPolicy = { timeInterval: 5000, distanceInterval: 20, accuracy: 'hundredMeters' };",
        "const arktsLocationMatrix = ['precise', 'approximate', 'service-disabled', 'weak-network'];",
        "function recordLocationTestResult(device: string, scenario: string): void { console.info(device + scenario); }",
        "recordLocationTestResult('Mate60', arktsLocationMatrix[0]);"
      ].join("\n"),
      "utf-8"
    );

    const result = run(["scan", project, "--json"]);
    assert.equal(result.status, 0, result.stderr);
    const report = JSON.parse(result.stdout);
    assert.ok(report.scan.locationValidationSignals.some((item) => item.sourceLanguage === "arkts" && item.signal === "permission_state_handling"));
    assert.ok(report.scan.locationValidationSignals.some((item) => item.sourceLanguage === "arkts" && item.signal === "precision_fallback_handling"));
    assert.ok(report.scan.locationValidationSignals.some((item) => item.sourceLanguage === "arkts" && item.signal === "provider_gms_fallback"));
    assert.ok(report.scan.locationValidationSignals.some((item) => item.sourceLanguage === "arkts" && item.signal === "location_result_error_handling"));
    assert.ok(report.scan.locationValidationSignals.some((item) => item.sourceLanguage === "arkts" && item.signal === "update_lifecycle_cleanup"));
    assert.ok(report.scan.locationValidationSignals.some((item) => item.sourceLanguage === "arkts" && item.signal === "battery_frequency_governance"));
    assert.ok(report.scan.locationValidationSignals.some((item) => item.sourceLanguage === "arkts" && item.signal === "location_matrix_test_evidence"));
    assert.ok(!report.scan.locationValidationIssues.some((issue) => issue.sourceLanguage === "arkts"));
    assert.ok(!report.findings.some((finding) => finding.ruleId === "arkts.location_validation_evidence"));
    assert.ok(!report.findings.some((finding) => finding.ruleId === "android.location_validation_evidence"));
    assert.ok(!report.findings.some((finding) => finding.ruleId === "android.location_migration"));
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("scan Android account/OAuth project with local closure evidence does not flag account validation gap", () => {
  const tempDir = makeTempDir();
  const project = path.join(tempDir, "android-native");
  try {
    copyDirSync(path.join(ROOT, "examples", "android-native"), project);
    const sourceDir = path.join(project, "app", "src", "main", "java", "com", "example", "androidnative");
    fs.writeFileSync(
      path.join(sourceDir, "AccountAuthClosureEvidence.java"),
      [
        "package com.example.androidnative;",
        "",
        "import com.google.android.gms.auth.api.signin.GoogleSignInAccount;",
        "import com.google.android.gms.auth.api.signin.GoogleSignInClient;",
        "",
        "final class AccountAuthClosureEvidence {",
        "  private final SessionStore sessionStore = new SessionStore();",
        "",
        "  void closeLogin(GoogleSignInClient googleSignInClient, GoogleSignInAccount account, String userId) {",
        "    String idToken = account.getIdToken();",
        "    verifyGoogleIdToken(idToken);",
        "    sessionStore.saveAccountSession(userId, idToken);",
        "    googleSignInClient.signOut();",
        "    googleSignInClient.revokeAccess();",
        "  }",
        "",
        "  void verifyGoogleIdToken(String idToken) {}",
        "  static final class SessionStore {",
        "    void saveAccountSession(String userId, String idToken) {}",
        "  }",
        "}"
      ].join("\n"),
      "utf-8"
    );

    const result = run(["scan", project, "--json"]);
    assert.equal(result.status, 0, result.stderr);
    const report = JSON.parse(result.stdout);
    assert.ok(report.scan.accountAuthValidationSignals.some((item) => item.signal === "id_token_or_auth_code"));
    assert.ok(report.scan.accountAuthValidationSignals.some((item) => item.signal === "backend_verification"));
    assert.ok(report.scan.accountAuthValidationSignals.some((item) => item.signal === "session_persistence"));
    assert.ok(report.scan.accountAuthValidationSignals.some((item) => item.signal === "sign_out"));
    assert.ok(report.scan.accountAuthValidationSignals.some((item) => item.signal === "revoke_access"));
    assert.equal(report.scan.accountAuthValidationIssues.length, 0);
    assert.ok(!report.findings.some((finding) => finding.ruleId === "identity.account_auth_validation_evidence"));
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("scan Android notification/push project with local delivery closure evidence does not flag push validation gap", () => {
  const tempDir = makeTempDir();
  const project = path.join(tempDir, "android-native");
  try {
    copyDirSync(path.join(ROOT, "examples", "android-native"), project);
    const sourceDir = path.join(project, "app", "src", "main", "java", "com", "example", "androidnative");
    fs.writeFileSync(
      path.join(sourceDir, "PushClosureEvidence.java"),
      [
        "package com.example.androidnative;",
        "",
        "import android.Manifest;",
        "import android.app.NotificationChannel;",
        "import android.app.NotificationManager;",
        "import android.app.PendingIntent;",
        "import androidx.core.app.NotificationCompat;",
        "import androidx.core.app.NotificationManagerCompat;",
        "import com.google.firebase.messaging.FirebaseMessagingService;",
        "import com.google.firebase.messaging.RemoteMessage;",
        "",
        "final class PushClosureEvidence extends FirebaseMessagingService {",
        "  @Override public void onNewToken(String token) {",
        "    uploadPushTokenToServer(token);",
        "  }",
        "",
        "  @Override public void onMessageReceived(RemoteMessage message) {",
        "    if (!NotificationManagerCompat.from(this).areNotificationsEnabled()) handleNotificationsDisabled();",
        "    if (Manifest.permission.POST_NOTIFICATIONS == null) requestNotificationPermission();",
        "    String messageId = message.getMessageId();",
        "    if (alreadyProcessed(messageId)) return;",
        "    retryPushAck(messageId);",
        "    createNotificationChannel();",
        "    PendingIntent clickIntent = PendingIntent.getActivity(this, 0, null, PendingIntent.FLAG_IMMUTABLE);",
        "    NotificationCompat.Builder builder = new NotificationCompat.Builder(this, \"push\").setContentIntent(clickIntent);",
        "    showNotification(builder);",
        "    recordPushDeliveryResult(\"Mate60\", messageId);",
        "  }",
        "",
        "  void uploadPushTokenToServer(String token) {}",
        "  void handleNotificationsDisabled() {}",
        "  void requestNotificationPermission() {}",
        "  boolean alreadyProcessed(String messageId) { return false; }",
        "  void retryPushAck(String messageId) {}",
        "  void recordPushDeliveryResult(String device, String messageId) {}",
        "  void createNotificationChannel() {",
        "    NotificationChannel channel = new NotificationChannel(\"push\", \"Push\", NotificationManager.IMPORTANCE_DEFAULT);",
        "  }",
        "  void showNotification(NotificationCompat.Builder builder) {",
        "    NotificationManager manager = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);",
        "    manager.notify(1001, builder.build());",
        "  }",
        "}"
      ].join("\n"),
      "utf-8"
    );

    const result = run(["scan", project, "--json"]);
    assert.equal(result.status, 0, result.stderr);
    const report = JSON.parse(result.stdout);
    assert.ok(report.scan.notificationPushValidationSignals.some((item) => item.signal === "push_token"));
    assert.ok(report.scan.notificationPushValidationSignals.some((item) => item.signal === "token_upload"));
    assert.ok(report.scan.notificationPushValidationSignals.some((item) => item.signal === "message_received"));
    assert.ok(report.scan.notificationPushValidationSignals.some((item) => item.signal === "notification_channel"));
    assert.ok(report.scan.notificationPushValidationSignals.some((item) => item.signal === "notification_display"));
    assert.ok(report.scan.notificationPushValidationSignals.some((item) => item.signal === "notification_click"));
    assert.ok(report.scan.notificationPushValidationSignals.some((item) => item.signal === "notification_permission_state_handling"));
    assert.ok(report.scan.notificationPushValidationSignals.some((item) => item.signal === "token_lifecycle_binding"));
    assert.ok(report.scan.notificationPushValidationSignals.some((item) => item.signal === "message_dedup_idempotency"));
    assert.ok(report.scan.notificationPushValidationSignals.some((item) => item.signal === "offline_retry_compensation"));
    assert.ok(report.scan.notificationPushValidationSignals.some((item) => item.signal === "click_payload_validation"));
    assert.ok(report.scan.notificationPushValidationSignals.some((item) => item.signal === "notification_push_matrix_evidence"));
    assert.equal(report.scan.notificationPushValidationIssues.length, 0);
    assert.ok(!report.findings.some((finding) => finding.ruleId === "android.notification_push_validation_evidence"));
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("materials command generates permission, SDK, commercial and Android component materials", () => {
  const tempDir = makeTempDir();
  const out = path.join(tempDir, "materials.md");
  try {
    const json = run(["materials", "examples/android-native", "--json"]);
    assert.equal(json.status, 0, json.stderr);
    const payload = JSON.parse(json.stdout);
    assert.equal(payload.tool, "harmonyos-radar");
    assert.ok(payload.summary.permissionCount >= 4);
    assert.ok(payload.summary.sdkCount >= 14);
    assert.ok(payload.summary.commercialChecklistCount >= 2);
    assert.ok(payload.summary.accountAuthChecklistCount >= 2);
    assert.ok(payload.summary.androidComponentCount >= 3);
    assert.ok(payload.summary.androidDeepLinkCount >= 2);
    assert.ok(payload.summary.androidWebViewSignalCount >= 8);
    assert.equal(payload.summary.webViewValidationSignalCount, 0);
    assert.equal(payload.summary.webViewValidationIssueCount, 1);
    assert.ok(payload.summary.androidLocationSignalCount >= 8);
    assert.ok(payload.summary.androidShareIntentCount >= 5);
    assert.ok(payload.summary.shareIntentValidationSignalCount >= 3);
    assert.equal(payload.summary.shareIntentValidationIssueCount, 1);
    assert.ok(payload.summary.androidNotificationSignalCount >= 3);
    assert.equal(payload.summary.notificationPushValidationSignalCount, 0);
    assert.equal(payload.summary.notificationPushValidationIssueCount, 1);
    assert.equal(payload.summary.androidProviderBoundaryCount, 1);
    assert.ok(payload.summary.androidBackgroundTaskSignalCount >= 10);
    assert.ok(payload.summary.backgroundTaskValidationSignalCount >= 5);
    assert.equal(payload.summary.backgroundTaskValidationIssueCount, 1);
    assert.ok(payload.summary.androidStorageSignalCount >= 3);
    assert.ok(payload.summary.androidMediaSignalCount >= 8);
    assert.ok(payload.summary.androidDeviceCapabilitySignalCount >= 8);
    assert.ok(payload.summary.androidSecuritySignalCount >= 8);
    assert.equal(payload.summary.iapValidationSignalCount, 0);
    assert.equal(payload.summary.iapValidationIssueCount, 1);
    assert.equal(payload.summary.accountAuthValidationSignalCount, 0);
    assert.equal(payload.summary.accountAuthValidationIssueCount, 2);
    assert.ok(payload.summary.sdkRuntimeSignalCount >= 25);
    assert.equal(payload.summary.sdkRuntimeValidationIssueCount, 0);
    assert.equal(payload.summary.sdkRuntimeValidationReadyCount, 3);
    assert.equal(payload.summary.sdkOperationalChecklistCount, 3);
    assert.ok(Array.isArray(payload.sdkRuntimeSignals));
    assert.ok(payload.sdkRuntimeSignals.some((item) => item.kind === "analytics" && item.signal === "analytics_event" && item.api === "logEvent"));
    assert.ok(payload.sdkRuntimeSignals.some((item) => item.kind === "analytics" && item.signal === "analytics_consent_control" && item.api === "FirebaseAnalytics.setConsent" && item.action.includes("同意态")));
    assert.ok(payload.sdkRuntimeSignals.some((item) => item.kind === "crash_reporting" && item.signal === "crash_exception_recording" && item.api === "recordException"));
    assert.ok(payload.sdkRuntimeSignals.some((item) => item.kind === "crash_reporting" && item.signal === "crash_unsent_report_control" && item.api === "Crashlytics unsent reports" && item.action.includes("未发送崩溃报告")));
    assert.ok(payload.sdkRuntimeSignals.some((item) => item.kind === "ads" && item.signal === "ads_initialization" && item.api === "MobileAds.initialize"));
    assert.ok(payload.sdkRuntimeSignals.some((item) => item.kind === "ads" && item.signal === "ads_load" && item.api === "loadAd"));
    assert.ok(payload.sdkRuntimeSignals.some((item) => item.kind === "ads" && item.signal === "ads_privacy_control" && item.api === "RequestConfiguration privacy controls" && item.action.includes("未成年")));
    assert.ok(payload.summary.androidMapSignalCount >= 8);
    assert.equal(payload.summary.mapValidationSignalCount, 5);
    assert.equal(payload.summary.mapValidationIssueCount, 1);
    assert.equal(payload.summary.androidValidationTaskCount, ANDROID_VALIDATION_TASK_COUNT);
    assert.equal(payload.summary.androidValidationP0TaskCount, ANDROID_VALIDATION_P0_TASK_COUNT);
    assert.equal(payload.summary.androidValidationP1TaskCount, ANDROID_VALIDATION_P1_TASK_COUNT);
    assert.equal(payload.summary.androidValidationOpenTaskCount, ANDROID_VALIDATION_TASK_COUNT);
    assert.ok(payload.permissionStatements.some((item) => {
      return item.permission === "android.permission.ACCESS_FINE_LOCATION" &&
        item.platform === "android" &&
        item.sensitivity === "sensitive" &&
        item.privacyTopics.includes("location") &&
        item.actions.some((action) => action.includes("映射到鸿蒙权限"));
    }));
    assert.ok(payload.sdkInventory.some((item) => {
      return item.dependency === "com.alipay.sdk:alipaysdk-android:15.8.17" &&
        item.source === "matrix" &&
        item.vendor === "Alipay" &&
        item.disclosureRequired === true;
    }));
    assert.ok(payload.sdkInventory.some((item) => {
      return item.dependency === "com.android.billingclient:billing:7.1.1" &&
        item.kind === "iap" &&
        item.source === "matrix" &&
        item.vendor === "Google Play" &&
        item.riskKind === "commercial_iap" &&
        item.topics.includes("iap") &&
        item.disclosureRequired === true;
    }));
    assert.ok(payload.sdkInventory.some((item) => {
      return item.dependency === "com.google.android.gms:play-services-auth:21.2.0" &&
        item.kind === "account_auth" &&
        item.source === "matrix" &&
        item.vendor === "Google" &&
        item.riskKind === "account_oauth_identity" &&
        item.topics.includes("account") &&
        item.disclosureRequired === true;
    }));
    assert.ok(payload.sdkInventory.some((item) => {
      return item.dependency === "com.google.firebase:firebase-analytics:22.1.2" &&
        item.kind === "analytics" &&
        item.source === "matrix" &&
        item.matrixId === "firebase-analytics" &&
        item.vendor === "Google Firebase" &&
        item.riskKind === "analytics_event_tracking" &&
        item.topics.includes("analytics") &&
        item.topics.includes("device_identifier") &&
        item.disclosureRequired === true;
    }));
    assert.ok(payload.sdkInventory.some((item) => {
      return item.dependency === "com.google.firebase:firebase-crashlytics:19.2.1" &&
        item.kind === "crash_reporting" &&
        item.source === "matrix" &&
        item.matrixId === "firebase-crashlytics" &&
        item.vendor === "Google Firebase" &&
        item.riskKind === "crash_diagnostics" &&
        item.topics.includes("crash_reporting") &&
        item.disclosureRequired === true;
    }));
    assert.ok(payload.sdkInventory.some((item) => {
      return item.dependency === "com.google.android.gms:play-services-ads:23.5.0" &&
        item.kind === "ads" &&
        item.source === "matrix" &&
        item.matrixId === "google-mobile-ads" &&
        item.vendor === "Google AdMob" &&
        item.riskKind === "ads_monetization_attribution" &&
        item.topics.includes("ads") &&
        item.topics.includes("advertising_id") &&
        item.disclosureRequired === true;
    }));
    assert.ok(payload.sdkInventory.some((item) => {
      return item.dependency === "com.google.android.gms:play-services-maps:18.2.0" &&
        item.kind === "map" &&
        item.source === "matrix" &&
        item.vendor === "Google Maps Platform" &&
        item.riskKind === "map_sdk_runtime" &&
        item.topics.includes("map") &&
        item.disclosureRequired === true;
    }));
    assert.ok(payload.sdkInventory.some((item) => {
      return item.dependency === "com.google.mlkit:barcode-scanning:17.3.0" &&
        item.kind === "device_capability" &&
        item.source === "matrix" &&
        item.vendor === "Google ML Kit" &&
        item.riskKind === "barcode_camera_runtime" &&
        item.topics.includes("barcode") &&
        item.disclosureRequired === true;
    }));
    assert.ok(payload.sdkInventory.some((item) => {
      return item.dependency === "androidx.biometric:biometric:1.2.0-alpha05" &&
        item.kind === "security_auth" &&
        item.source === "matrix" &&
        item.vendor === "AndroidX" &&
        item.riskKind === "biometric_prompt_auth" &&
        item.topics.includes("biometric") &&
        item.disclosureRequired === true;
    }));
    assert.ok(payload.sdkInventory.some((item) => {
      return item.dependency === "androidx.security:security-crypto:1.1.0-alpha06" &&
        item.kind === "security_auth" &&
        item.riskKind === "encrypted_local_storage" &&
        item.topics.includes("secure_storage");
    }));
    assert.ok(payload.sdkInventory.some((item) => {
      return item.dependency === "androidx.credentials:credentials:1.5.0" &&
        item.kind === "account_auth" &&
        item.riskKind === "account_credential_manager";
    }));
    assert.ok(payload.sdkInventory.some((item) => {
      return item.dependency === "androidx.work:work-runtime:2.10.0" &&
        item.kind === "background_task" &&
        item.source === "matrix" &&
        item.riskKind === "background_task_scheduling" &&
        item.topics.includes("background");
    }));
    assert.ok(payload.sdkOperationalChecklist.some((item) => {
      return item.dependency === "com.google.firebase:firebase-analytics:22.1.2" &&
        item.kind === "analytics" &&
        item.matrixId === "firebase-analytics" &&
        item.owner.includes("数据/增长负责人") &&
        item.runtimeSignalCount >= 4 &&
        item.runtimeValidationReview.ready === true &&
        item.runtimeValidationReview.issues.length === 0 &&
        item.runtimeValidationReview.requiredSignals.includes("analytics_collection_toggle") &&
        item.runtimeSignals.some((signal) => signal.signal === "analytics_event" && signal.api === "logEvent") &&
        item.runtimeSignals.some((signal) => signal.signal === "analytics_collection_toggle") &&
        item.runtimeSignals.some((signal) => signal.signal === "analytics_consent_control" && signal.action.includes("同意态")) &&
        item.checklist.some((check) => check.includes("核心事件")) &&
        item.acceptance.some((check) => check.includes("analytics")) &&
        item.boundary.includes("不执行 SDK");
    }));
    assert.ok(payload.sdkOperationalChecklist.some((item) => {
      return item.dependency === "com.google.firebase:firebase-crashlytics:19.2.1" &&
        item.kind === "crash_reporting" &&
        item.matrixId === "firebase-crashlytics" &&
        item.owner.includes("质量/运维负责人") &&
        item.runtimeSignalCount >= 4 &&
        item.runtimeValidationReview.ready === true &&
        item.runtimeValidationReview.issues.length === 0 &&
        item.runtimeValidationReview.requiredSignals.includes("crash_collection_toggle") &&
        item.runtimeSignals.some((signal) => signal.signal === "crash_exception_recording" && signal.api === "recordException") &&
        item.runtimeSignals.some((signal) => signal.signal === "crash_collection_toggle") &&
        item.runtimeSignals.some((signal) => signal.signal === "crash_unsent_report_control" && signal.action.includes("告警交接")) &&
        item.checklist.some((check) => check.includes("ANR")) &&
        item.acceptance.some((check) => check.includes("crash_reporting"));
    }));
    assert.ok(payload.sdkOperationalChecklist.some((item) => {
      return item.dependency === "com.google.android.gms:play-services-ads:23.5.0" &&
        item.kind === "ads" &&
        item.matrixId === "google-mobile-ads" &&
        item.owner.includes("商业化负责人") &&
        item.runtimeSignalCount >= 4 &&
        item.runtimeValidationReview.ready === true &&
        item.runtimeValidationReview.issues.length === 0 &&
        item.runtimeValidationReview.requiredSignals.includes("ads_request_configuration") &&
        item.runtimeSignals.some((signal) => signal.signal === "ads_initialization" && signal.api === "MobileAds.initialize") &&
        item.runtimeSignals.some((signal) => signal.signal === "ads_load" && signal.api === "loadAd") &&
        item.runtimeSignals.some((signal) => signal.signal === "ads_request_configuration" && signal.api === "MobileAds.setRequestConfiguration" && signal.action.includes("已应用")) &&
        item.runtimeSignals.some((signal) => signal.signal === "ads_privacy_control" && signal.action.includes("儿童")) &&
        item.checklist.some((check) => check.includes("广告标识")) &&
        item.acceptance.some((check) => check.includes("advertising_id"));
    }));
    assert.ok(payload.commercialChecklist.some((item) => {
      return item.id === "payment-readiness" &&
        item.checklist.some((check) => check.includes("回调")) &&
        item.acceptance.some((check) => check.includes("支付沙盒"));
    }));
    const iapChecklist = payload.commercialChecklist.find((item) => item.id === "iap-readiness");
    assert.ok(iapChecklist);
    assert.equal(iapChecklist.evidence.excerpt, "com.android.billingclient:billing:7.1.1");
    assert.ok(iapChecklist.checklist.some((check) => check.includes("商品")));
    assert.ok(iapChecklist.acceptance.some((check) => check.includes("IAP 沙盒")));
    assert.ok(iapChecklist.validationReview);
    assert.equal(iapChecklist.validationReview.issues.length, 1);
    assert.ok(iapChecklist.validationReview.issues[0].requiredSignals.includes("server_verification"));
    assert.ok(payload.accountAuthChecklist.some((item) => {
      return item.provider === "Google" &&
        item.dependency === "com.google.android.gms:play-services-auth:21.2.0" &&
        item.riskKind === "account_oauth_identity" &&
        item.callbackLinks.some((callback) => callback.scheme === "androidnative" && callback.host === "oauth") &&
        item.validationReview.issues.some((issue) => issue.requiredSignals.includes("backend_verification")) &&
        item.checklist.some((check) => check.includes("token/session")) &&
        item.acceptance.some((check) => check.includes("真机"));
    }));
    assert.ok(payload.accountAuthChecklist.some((item) => {
      return item.dependency === "androidx.credentials:credentials:1.5.0" &&
        item.riskKind === "account_credential_manager";
    }));
    assert.ok(payload.androidComponents.some((item) => {
      return item.type === "activity" &&
        item.name === ".MainActivity" &&
        item.exported === "true" &&
        item.reviewRequired === true &&
        item.migrationRisk === "external_entry" &&
        item.migrationAction.includes("Ability");
    }));
    assert.equal(payload.summary.deepLinkValidationIssueCount, 1);
    assert.ok(payload.androidDeepLinks.some((item) => {
      return item.componentName === ".MainActivity" &&
        item.scheme === "https" &&
        item.host === "app.example.com" &&
        item.pathPrefix === "/pay/callback" &&
        item.autoVerify === true &&
        item.browsable === true &&
        item.migrationRisk === "verified_app_link" &&
        item.validationReview.issues.some((issue) => issue.requiredSignals.includes("intent_uri_handler")) &&
        item.migrationAction.includes("域名");
    }));
    assert.ok(payload.androidDeepLinks.some((item) => {
      return item.componentName === ".MainActivity" &&
        item.scheme === "androidnative" &&
        item.host === "oauth" &&
        item.path === "/callback" &&
        item.migrationRisk === "custom_scheme_link";
    }));
    assert.ok(payload.androidWebViewSignals.some((item) => {
      return item.signal === "js_bridge" &&
        item.api === "addJavascriptInterface" &&
        item.migrationRisk === "jsbridge_surface" &&
        item.migrationAction.includes("JSBridge");
    }));
    assert.ok(payload.androidWebViewSignals.some((item) => {
      return item.signal === "file_chooser" &&
        item.api === "onShowFileChooser" &&
        item.topics.includes("file_upload") &&
        item.migrationRisk === "file_upload";
    }));
    assert.ok(payload.androidWebViewSignals.some((item) => {
      return item.signal === "download_listener" &&
        item.api === "setDownloadListener" &&
        item.migrationRisk === "file_download";
    }));
    const jsBridgeWebViewSignal = payload.androidWebViewSignals.find((item) => item.signal === "js_bridge");
    assert.ok(jsBridgeWebViewSignal.validationReview);
    assert.equal(jsBridgeWebViewSignal.validationReview.issues.length, 1);
    assert.ok(jsBridgeWebViewSignal.validationReview.issues[0].requiredSignals.includes("navigation_allowlist"));
    assert.ok(payload.androidLocationSignals.some((item) => {
      return item.signal === "background_location_permission" &&
        item.permission === "android.permission.ACCESS_BACKGROUND_LOCATION" &&
        item.migrationRisk === "background_location_permission";
    }));
    assert.ok(payload.androidLocationSignals.some((item) => {
      return item.signal === "continuous_location_updates" &&
        item.api === "requestLocationUpdates" &&
        item.migrationRisk === "continuous_location_tracking" &&
        item.migrationAction.includes("连续定位");
    }));
    assert.ok(payload.androidLocationSignals.some((item) => {
      return item.signal === "geofencing" &&
        item.api === "GeofencingClient" &&
        item.migrationRisk === "geofence_background_trigger";
    }));
    assert.equal(payload.summary.locationValidationIssueCount, 1);
    assert.ok(payload.androidLocationSignals.some((item) => {
      return item.signal === "continuous_location_updates" &&
        item.validationReview &&
        item.validationReview.issues.some((issue) => issue.requiredSignals.includes("update_lifecycle_cleanup"));
    }));
    assert.ok(payload.androidLocationSignals.some((item) => {
      return item.signal === "geofencing" &&
        item.validationReview &&
        item.validationReview.issues.some((issue) => issue.requiredSignals.includes("geofence_transition_handling"));
    }));
    assert.ok(payload.androidShareIntents.some((item) => {
      return item.kind === "manifest_share_target" &&
        item.componentName === ".MainActivity" &&
        item.action === "android.intent.action.SEND" &&
        item.mimeType === "image/*" &&
        item.migrationRisk === "inbound_share_target";
    }));
    assert.ok(payload.androidShareIntents.some((item) => {
      return item.kind === "source_share_call" &&
        item.sourcePattern === "file_stream_share" &&
        item.usesFileProvider === true &&
        item.migrationRisk === "file_uri_share";
    }));
    assert.ok(payload.androidShareIntents.some((item) => {
      return item.kind === "source_share_call" &&
        item.sourcePattern === "mime_type" &&
        item.mimeType === "image/png" &&
        item.migrationRisk === "file_uri_share";
    }));
    assert.ok(payload.androidShareIntents.some((item) => {
      return item.kind === "source_share_call" &&
        item.sourcePattern === "uri_read_grant" &&
        item.grantsReadPermission === true &&
        item.migrationRisk === "uri_permission_grant";
    }));
    assert.ok(payload.androidShareIntents.some((item) => {
      return item.kind === "source_share_call" &&
        item.sourcePattern === "sharesheet_chooser" &&
        item.migrationRisk === "sharesheet_flow";
    }));
    assert.ok(payload.androidShareIntents.some((item) => {
      return item.sourcePattern === "file_stream_share" &&
        item.validationReview &&
        item.validationReview.signals.some((signal) => signal.signal === "uri_grant_lifecycle") &&
        item.validationReview.issues.some((issue) => issue.requiredSignals.includes("share_target_matrix_evidence"));
    }));
    assert.ok(payload.androidComponents.some((item) => {
      return item.type === "service" &&
        item.name === ".PushBridgeService" &&
        item.reviewRequired === true &&
        item.migrationRisk === "background_component";
    }));
    assert.ok(payload.androidComponents.some((item) => {
      return item.type === "receiver" &&
        item.name === ".PaymentResultReceiver" &&
        item.reviewRequired === true &&
        item.migrationRisk === "callback_component";
    }));
    assert.ok(payload.androidNotificationSignals.some((item) => {
      return item.kind === "permission" &&
        item.name === "android.permission.POST_NOTIFICATIONS" &&
        item.migrationRisk === "notification_permission";
    }));
    assert.ok(payload.androidNotificationSignals.some((item) => {
      return item.kind === "component" &&
        item.name === ".PushBridgeService" &&
        item.componentType === "service" &&
        item.migrationRisk === "push_service";
    }));
    assert.ok(payload.androidNotificationSignals.some((item) => {
      return item.kind === "dependency" &&
        item.dependency === "com.google.firebase:firebase-messaging:24.0.0" &&
        item.migrationRisk === "push_sdk";
    }));
    const pushDependencySignal = payload.androidNotificationSignals.find((item) => {
      return item.kind === "dependency" &&
        item.dependency === "com.google.firebase:firebase-messaging:24.0.0";
    });
    assert.ok(pushDependencySignal.validationReview);
    assert.equal(pushDependencySignal.validationReview.issues.length, 1);
    assert.ok(pushDependencySignal.validationReview.issues[0].requiredSignals.includes("notification_click"));
    assert.ok(pushDependencySignal.validationReview.issues[0].requiredSignals.includes("notification_push_matrix_evidence"));
    assert.ok(pushDependencySignal.validationReview.issues[0].requiredPattern.includes("resilience"));
    assert.ok(pushDependencySignal.validationReview.issues[0].triggeringSignals.some((item) => item.kind === "dependency" && item.name === "com.google.firebase:firebase-messaging:24.0.0"));
    assert.ok(payload.androidProviderBoundaries.some((item) => {
      return item.name === ".SharedFileProvider" &&
        item.authorities === "com.example.androidnative.files" &&
        item.readPermission === "com.example.androidnative.permission.READ_SHARED_DATA" &&
        item.writePermission === "com.example.androidnative.permission.WRITE_SHARED_DATA" &&
        item.grantUriPermissions === "true" &&
        item.grantUriPermissionCount === 1 &&
        item.pathPermissionCount === 1 &&
        item.migrationRisk === "uri_grant_boundary" &&
        item.migrationAction.includes("URI");
    }));
    assert.ok(payload.androidBackgroundTaskSignals.some((item) => {
      return item.kind === "permission" &&
        item.permission === "android.permission.SCHEDULE_EXACT_ALARM" &&
        item.migrationRisk === "exact_alarm_special_access";
    }));
    assert.ok(payload.androidBackgroundTaskSignals.some((item) => {
      return item.signal === "boot_reschedule_receiver" &&
        item.componentName === ".BootRescheduleReceiver" &&
        item.migrationRisk === "boot_reschedule";
    }));
    assert.ok(payload.androidBackgroundTaskSignals.some((item) => {
      return item.signal === "workmanager_periodic" &&
        item.api === "PeriodicWorkRequest" &&
        item.migrationRisk === "workmanager_persistent_work";
    }));
    assert.ok(payload.androidBackgroundTaskSignals.some((item) => {
      return item.signal === "alarmmanager_exact" &&
        item.api === "AlarmManager" &&
        item.migrationRisk === "alarm_exact_while_idle";
    }));
    assert.ok(payload.androidBackgroundTaskSignals.some((item) => {
      return item.signal === "jobscheduler_schedule" &&
        item.api === "JobScheduler" &&
        item.migrationRisk === "jobscheduler_platform_job";
    }));
    assert.ok(payload.androidBackgroundTaskSignals.some((item) => {
      return item.kind === "dependency" &&
        item.dependency === "androidx.work:work-runtime:2.10.0" &&
        item.migrationRisk === "workmanager_persistent_work";
    }));
    assert.ok(payload.androidBackgroundTaskSignals.some((item) => {
      return item.signal === "workmanager_periodic" &&
        item.validationReview &&
        item.validationReview.issues.some((issue) => issue.requiredSignals.includes("background_task_matrix_evidence"));
    }));
    assert.ok(payload.androidBackgroundTaskSignals.some((item) => {
      return item.signal === "alarmmanager_exact" &&
        item.validationReview &&
        item.validationReview.signals.some((signal) => signal.signal === "alarm_pending_intent_cancellation");
    }));
    assert.equal(payload.summary.storageFileValidationIssueCount, 1);
    assert.ok(payload.androidStorageSignals.some((item) => {
      return item.kind === "permission" &&
        item.permission === "android.permission.READ_EXTERNAL_STORAGE" &&
        item.migrationRisk === "external_storage_permission" &&
        item.topics.includes("file") &&
        item.validationReview.issues.some((issue) => issue.requiredSignals.includes("content_uri_stream_handling"));
    }));
    assert.ok(payload.androidStorageSignals.some((item) => {
      return item.kind === "provider" &&
        item.provider === ".SharedFileProvider" &&
        item.authorities === "com.example.androidnative.files" &&
        item.migrationRisk === "provider_uri_file_share" &&
        item.validationReview.issues.some((issue) => issue.requiredSignals.includes("mime_size_validation"));
    }));
    assert.ok(payload.androidStorageSignals.some((item) => {
      return item.kind === "dependency" &&
        item.dependency === "androidx.documentfile:documentfile:1.0.1" &&
        item.migrationRisk === "file_media_dependency";
    }));
    assert.ok(payload.androidMediaSignals.some((item) => {
      return item.kind === "permission" &&
        item.permission === "android.permission.CAMERA" &&
        item.migrationRisk === "camera_permission";
    }));
    assert.ok(payload.androidMediaSignals.some((item) => {
      return item.signal === "android_photo_picker" &&
        item.api === "ActivityResultContracts.PickVisualMedia" &&
        item.migrationRisk === "android_photo_picker" &&
        item.migrationAction.includes("Photo Picker");
    }));
    assert.ok(payload.androidMediaSignals.some((item) => {
      return item.signal === "camerax_runtime" &&
        item.api === "CameraX" &&
        item.migrationRisk === "camerax_runtime";
    }));
    assert.ok(payload.androidMediaSignals.some((item) => {
      return item.kind === "dependency" &&
        item.dependency === "androidx.camera:camera-core:1.4.1" &&
        item.migrationRisk === "camerax_runtime";
    }));
    assert.equal(payload.summary.mediaPickerValidationIssueCount, 1);
    assert.ok(payload.androidMediaSignals.some((item) => {
      return item.signal === "android_photo_picker" &&
        item.validationReview &&
        item.validationReview.issues.some((issue) => issue.requiredSignals.includes("media_uri_processing"));
    }));
    assert.ok(payload.androidMediaSignals.some((item) => {
      return item.signal === "camerax_runtime" &&
        item.validationReview &&
        item.validationReview.issues.some((issue) => issue.requiredSignals.includes("cancel_error_recovery"));
    }));
    assert.ok(payload.androidDeviceCapabilitySignals.some((item) => {
      return item.kind === "permission" &&
        item.permission === "android.permission.BLUETOOTH_SCAN" &&
        item.migrationRisk === "bluetooth_runtime_permission" &&
        item.topics.includes("bluetooth");
    }));
    assert.ok(payload.androidDeviceCapabilitySignals.some((item) => {
      return item.kind === "manifest_feature" &&
        item.feature === "android.hardware.bluetooth_le" &&
        item.required === "true" &&
        item.migrationRisk === "device_feature_requirement";
    }));
    assert.ok(payload.androidDeviceCapabilitySignals.some((item) => {
      return item.signal === "ble_scanner" &&
        item.api === "BluetoothLeScanner" &&
        item.migrationRisk === "ble_scan_runtime";
    }));
    assert.ok(payload.androidDeviceCapabilitySignals.some((item) => {
      return item.kind === "dependency" &&
        item.dependency === "com.google.mlkit:barcode-scanning:17.3.0" &&
        item.migrationRisk === "mlkit_barcode_dependency";
    }));
    assert.equal(payload.summary.deviceCapabilityValidationIssueCount, 1);
    assert.ok(payload.androidDeviceCapabilitySignals.some((item) => {
      return item.signal === "ble_scanner" &&
        item.validationReview &&
        item.validationReview.issues.some((issue) => issue.requiredSignals.includes("device_matrix_test_evidence"));
    }));
    assert.ok(payload.androidDeviceCapabilitySignals.some((item) => {
      return item.signal === "barcode_scanner_runtime" &&
        item.validationReview &&
        item.validationReview.issues.some((issue) => issue.requiredSignals.includes("barcode_result_error_handling"));
    }));
    assert.ok(payload.androidSecuritySignals.some((item) => {
      return item.kind === "permission" &&
        item.permission === "android.permission.USE_BIOMETRIC" &&
        item.migrationRisk === "biometric_permission" &&
        item.topics.includes("biometric");
    }));
    assert.ok(payload.androidSecuritySignals.some((item) => {
      return item.signal === "biometric_prompt_auth" &&
        item.api === "BiometricPrompt" &&
        item.migrationRisk === "biometric_prompt_auth";
    }));
    assert.ok(payload.androidSecuritySignals.some((item) => {
      return item.signal === "android_keystore_access" &&
        item.api === "AndroidKeyStore" &&
        item.migrationRisk === "android_keystore_access";
    }));
    assert.ok(payload.androidSecuritySignals.some((item) => {
      return item.signal === "encrypted_shared_preferences" &&
        item.api === "EncryptedSharedPreferences" &&
        item.migrationRisk === "encrypted_local_storage";
    }));
    assert.ok(payload.androidSecuritySignals.some((item) => {
      return item.kind === "dependency" &&
        item.dependency === "androidx.security:security-crypto:1.1.0-alpha06" &&
        item.migrationRisk === "encrypted_local_storage";
    }));
    assert.equal(payload.summary.securityAuthValidationIssueCount, 1);
    assert.ok(payload.androidSecuritySignals.some((item) => {
      return item.signal === "biometric_prompt_auth" &&
        item.validationReview &&
        item.validationReview.issues.some((issue) => issue.requiredSignals.includes("authentication_callback_handling"));
    }));
    assert.ok(payload.androidSecuritySignals.some((item) => {
      return item.signal === "encrypted_shared_preferences" &&
        item.validationReview &&
        item.validationReview.issues.some((issue) => issue.requiredSignals.includes("key_invalidation_recovery"));
    }));
    assert.ok(payload.androidMapSignals.some((item) => {
      return item.kind === "dependency" &&
        item.signal === "map_sdk_dependency" &&
        item.dependency === "com.google.android.gms:play-services-maps:18.2.0" &&
        item.riskKind === "map_sdk_runtime" &&
        item.validationReview.issues.some((issue) => issue.requiredSignals.includes("map_matrix_test_evidence"));
    }));
    assert.ok(payload.androidMapSignals.some((item) => item.signal === "mapview_container" && item.api === "MapView" && item.migrationRisk === "mapview_lifecycle"));
    assert.ok(payload.androidMapSignals.some((item) => item.signal === "map_marker_overlay" && item.api === "MarkerOptions"));
    assert.ok(payload.androidMapSignals.some((item) => item.signal === "map_camera_viewport" && item.api === "CameraUpdateFactory"));
    assert.ok(payload.androidValidationTasks.some((item) => {
      return item.taskId === "android-validation:iap:missing-purchase-closure-evidence:com-android-billingclient-billing-7-1-1:app-build-gradle-20" &&
        item.priority === "P0" &&
        item.status === "needs_validation_evidence" &&
        item.requiredSignals.includes("server_verification") &&
        item.ownerRole.includes("商业化负责人") &&
        item.handoffNote.includes("不创建外部工单");
    }));
    assert.ok(payload.androidValidationTasks.some((item) => {
      return item.category === "deep_link" &&
        item.triggeringEvidenceRefs.includes("app\\src\\main\\AndroidManifest.xml:57") &&
        item.testMatrix.includes("OAuth/支付回跳");
    }));
    assert.ok(payload.androidValidationTasks.some((item) => {
      return item.category === "webview" &&
        item.title.includes("WebView/JSBridge") &&
        item.requiredSignals.includes("jsbridge_input_validation") &&
        item.triggeringEvidenceRefs.some((ref) => ref.startsWith("app\\src\\main\\java\\com\\example\\androidnative\\MainActivity.java:"));
    }));
    assert.ok(payload.androidValidationTasks.some((item) => {
      return item.category === "share_intent" &&
        item.presentSignals.includes("mime_size_validation") &&
        item.priority === "P1";
    }));
    assert.ok(payload.androidValidationTasks.some((item) => {
      return item.category === "map_sdk" &&
        item.priority === "P1" &&
        item.requiredSignals.includes("map_matrix_test_evidence") &&
        item.triggeringEvidenceRefs.includes("app\\build.gradle:28") &&
        item.testMatrix.includes("Marker/Overlay 和 Camera/Viewport");
    }));
    assert.ok(payload.privacyTopics.required.includes("location"));
    assert.ok(payload.privacyTopics.required.includes("map"));
    assert.ok(payload.privacyTopics.required.includes("account"));
    assert.ok(payload.privacyTopics.missing.includes("payment"));

    const androidTasksJsonlOut = path.join(tempDir, "android-validation-tasks.jsonl");
    const androidTasksJsonl = run(["materials", "examples/android-native", "--format", "android-validation-tasks-jsonl", "--out", androidTasksJsonlOut]);
    assert.equal(androidTasksJsonl.status, 0, androidTasksJsonl.stderr);
    assert.equal(androidTasksJsonl.stdout, "");
    const androidTaskRows = fs.readFileSync(androidTasksJsonlOut, "utf-8").trim().split(/\r?\n/).map((line) => JSON.parse(line));
    assert.equal(androidTaskRows.length, ANDROID_VALIDATION_TASK_COUNT);
    assert.ok(androidTaskRows.every((row) => row.recordType === "android_validation_task" && row.schemaVersion === "android-validation-task.v1"));
    assert.ok(androidTaskRows.every((row) => row.offline === true && row.authRequired === false && row.writeback === false));
    assert.ok(androidTaskRows.some((row) => row.category === "notification_push" && row.requiredSignals.includes("notification_push_matrix_evidence")));
    assert.ok(androidTaskRows.some((row) => row.category === "map_sdk" && row.requiredSignals.includes("map_matrix_test_evidence")));
    assert.ok(androidTaskRows.some((row) => row.category === "security_auth" && row.testMatrix.includes("密钥生成、失效和恢复")));

    const androidTaskReadinessJsonlOut = path.join(tempDir, "android-validation-task-readiness.jsonl");
    const androidTaskReadinessJsonl = run(["materials", "examples/android-native", "--format", "android-validation-task-readiness-jsonl", "--out", androidTaskReadinessJsonlOut]);
    assert.equal(androidTaskReadinessJsonl.status, 0, androidTaskReadinessJsonl.stderr);
    assert.equal(androidTaskReadinessJsonl.stdout, "");
    const androidTaskReadinessRows = fs.readFileSync(androidTaskReadinessJsonlOut, "utf-8").trim().split(/\r?\n/).map((line) => JSON.parse(line));
    assert.equal(androidTaskReadinessRows.length, ANDROID_VALIDATION_TASK_COUNT);
    assert.ok(androidTaskReadinessRows.every((row) => row.recordType === "android_validation_task_readiness" && row.schemaVersion === "android-validation-task-readiness.v1"));
    assert.ok(androidTaskReadinessRows.every((row) => row.offline === true && row.authRequired === false && row.writeback === false));
    assert.ok(androidTaskReadinessRows.every((row) => row.readyForReleaseReview === false && row.readinessState === "owner_and_evidence_gaps"));
    assert.ok(androidTaskReadinessRows.some((row) => row.blockingReasons.includes("task_owner_not_ready") && row.blockingReasons.includes("task_evidence_not_ready")));

    const missingReadinessGate = run(["materials", "examples/android-native", "--json", "--fail-on-task-readiness-gaps"]);
    assert.equal(missingReadinessGate.status, 2);
    const missingReadinessGatePayload = JSON.parse(missingReadinessGate.stdout);
    assert.equal(missingReadinessGatePayload.androidValidationTaskReadinessGate.ok, false);
    assert.equal(missingReadinessGatePayload.androidValidationTaskReadinessGate.missingTaskOwnersPath, true);
    assert.equal(missingReadinessGatePayload.androidValidationTaskReadinessGate.missingTaskEvidencePath, true);
    assert.equal(missingReadinessGatePayload.androidValidationTaskReadinessGate.failedTaskCount, ANDROID_VALIDATION_TASK_COUNT);
    assert.equal(missingReadinessGatePayload.androidValidationTaskReadinessGate.ownerAndEvidenceGapTaskCount, ANDROID_VALIDATION_TASK_COUNT);
    assert.deepEqual(missingReadinessGatePayload.androidValidationTaskReadinessGate.readyTaskIds, []);
    assert.equal(missingReadinessGatePayload.androidValidationTaskReadinessGate.ownerAndEvidenceGapTaskIds.length, ANDROID_VALIDATION_TASK_COUNT);

    const androidTaskReadinessCsvOut = path.join(tempDir, "android-validation-task-readiness.csv");
    const androidTaskReadinessCsv = run(["materials", "examples/android-native", "--format", "android-validation-task-readiness-csv", "--out", androidTaskReadinessCsvOut]);
    assert.equal(androidTaskReadinessCsv.status, 0, androidTaskReadinessCsv.stderr);
    assert.equal(androidTaskReadinessCsv.stdout, "");
    const androidTaskReadinessCsvContent = fs.readFileSync(androidTaskReadinessCsvOut, "utf-8");
    assert.ok(androidTaskReadinessCsvContent.startsWith("recordType,schemaVersion,generatedAt,tool,version,projectPath,taskOwnersPath,taskEvidencePath,offline,authRequired,writeback,"));
    assert.match(androidTaskReadinessCsvContent, /android_validation_task_readiness/);
    assert.match(androidTaskReadinessCsvContent, /owner_and_evidence_gaps/);

    const androidTasksCsvOut = path.join(tempDir, "android-validation-tasks.csv");
    const androidTasksCsv = run(["materials", "examples/android-native", "--format", "android-validation-tasks-csv", "--out", androidTasksCsvOut]);
    assert.equal(androidTasksCsv.status, 0, androidTasksCsv.stderr);
    assert.equal(androidTasksCsv.stdout, "");
    const androidTasksCsvContent = fs.readFileSync(androidTasksCsvOut, "utf-8");
    assert.ok(androidTasksCsvContent.startsWith("recordType,schemaVersion,generatedAt,tool,version,projectPath,offline,authRequired,writeback,rank,taskId,"));
    assert.match(androidTasksCsvContent, /android_validation_task/);
    assert.match(androidTasksCsvContent, /missing_purchase_closure_evidence/);
    assert.match(androidTasksCsvContent, /notification_push_matrix_evidence/);
    assert.match(androidTasksCsvContent, /taskClosureReady/);

    const taskOwnersTemplateOut = path.join(tempDir, "android-validation-task-owners-template.json");
    const taskOwnersTemplateResult = run(["materials", "examples/android-native", "--task-owners-template", "--out", taskOwnersTemplateOut]);
    assert.equal(taskOwnersTemplateResult.status, 0, taskOwnersTemplateResult.stderr);
    assert.equal(taskOwnersTemplateResult.stdout, "");
    const taskOwnersTemplate = JSON.parse(fs.readFileSync(taskOwnersTemplateOut, "utf-8"));
    assert.equal(taskOwnersTemplate.schemaVersion, "android-validation-task-owners.v1");
    assert.equal(taskOwnersTemplate.projectPath, path.join(ROOT, "examples", "android-native"));
    assert.equal(taskOwnersTemplate.taskCount, ANDROID_VALIDATION_TASK_COUNT);
    assert.equal(Object.keys(taskOwnersTemplate.tasks).length, ANDROID_VALIDATION_TASK_COUNT);
    assert.ok(Object.values(taskOwnersTemplate.tasks).every((item) => item.owner === "TODO_OWNER" && item.team === "TODO_TEAM"));

    const templateOwnersJson = run(["materials", "examples/android-native", "--json", "--task-owners", taskOwnersTemplateOut]);
    assert.equal(templateOwnersJson.status, 0, templateOwnersJson.stderr);
    const templateOwnersPayload = JSON.parse(templateOwnersJson.stdout);
    assert.equal(templateOwnersPayload.summary.androidValidationAssignedTaskCount, 0);
    assert.equal(templateOwnersPayload.summary.androidValidationUnassignedTaskCount, ANDROID_VALIDATION_TASK_COUNT);
    assert.equal(templateOwnersPayload.summary.androidValidationPlaceholderTaskCount, ANDROID_VALIDATION_TASK_COUNT);
    assert.equal(templateOwnersPayload.summary.androidValidationTaskOwnerReadinessItemCount, ANDROID_VALIDATION_TASK_COUNT);
    assert.ok(templateOwnersPayload.androidValidationTasks.every((item) => item.ownership && item.ownership.placeholder === true));
    assert.ok(templateOwnersPayload.androidValidationTaskOwnerReadinessItems.every((item) => item.handoffId.startsWith("android-validation-owner-readiness:placeholder_owner:")));

    const templateOwnerGate = run(["materials", "examples/android-native", "--json", "--task-owners", taskOwnersTemplateOut, "--fail-on-task-owner-gaps"]);
    assert.equal(templateOwnerGate.status, 2);
    const templateOwnerGatePayload = JSON.parse(templateOwnerGate.stdout);
    assert.equal(templateOwnerGatePayload.androidValidationTaskOwnerGate.ok, false);
    assert.equal(templateOwnerGatePayload.androidValidationTaskOwnerGate.failedTaskCount, ANDROID_VALIDATION_TASK_COUNT);
    assert.equal(templateOwnerGatePayload.androidValidationTaskOwnerGate.unassignedTaskIds.length, ANDROID_VALIDATION_TASK_COUNT);
    assert.equal(templateOwnerGatePayload.androidValidationTaskOwnerGate.placeholderTaskCount, ANDROID_VALIDATION_TASK_COUNT);
    assert.equal(templateOwnerGatePayload.androidValidationTaskOwnerGate.placeholderTaskIds.length, ANDROID_VALIDATION_TASK_COUNT);
    assert.deepEqual(templateOwnerGatePayload.androidValidationTaskOwnerGate.staleTaskIds, []);

    const readyOwners = JSON.parse(JSON.stringify(taskOwnersTemplate));
    Object.entries(readyOwners.tasks).forEach(([taskId, metadata], index) => {
      metadata.owner = `owner-${index + 1}`;
      metadata.team = "HarmonyOS Migration";
      metadata.status = index === 0 ? "blocked" : "active";
      metadata.priority = taskId.includes(":iap:") ? "P0" : metadata.priority;
      metadata.notes = `ready owner for ${taskId}`;
    });
    const readyOwnersOut = path.join(tempDir, "android-validation-task-owners.json");
    fs.writeFileSync(readyOwnersOut, JSON.stringify(readyOwners, null, 2), "utf-8");
    const readyOwnersJson = run(["materials", "examples/android-native", "--json", "--task-owners", readyOwnersOut, "--fail-on-task-owner-gaps"]);
    assert.equal(readyOwnersJson.status, 0, readyOwnersJson.stderr);
    const readyOwnersPayload = JSON.parse(readyOwnersJson.stdout);
    assert.equal(readyOwnersPayload.summary.androidValidationAssignedTaskCount, ANDROID_VALIDATION_TASK_COUNT);
    assert.equal(readyOwnersPayload.summary.androidValidationUnassignedTaskCount, 0);
    assert.equal(readyOwnersPayload.summary.androidValidationPlaceholderTaskCount, 0);
    assert.equal(readyOwnersPayload.androidValidationTaskOwnerGate.ok, true);
    assert.deepEqual(readyOwnersPayload.androidValidationTaskOwnerGate.unassignedTaskIds, []);
    assert.deepEqual(readyOwnersPayload.androidValidationTaskOwnerGate.placeholderTaskIds, []);
    assert.deepEqual(readyOwnersPayload.androidValidationTaskOwnerGate.staleTaskIds, []);
    assert.deepEqual(readyOwnersPayload.androidValidationTaskOwnerGate.failedTaskIds, []);
    assert.ok(readyOwnersPayload.androidValidationTasks.some((item) => item.ownership && item.ownership.owner === "owner-1" && item.ownership.status === "blocked"));

    const missingSchemaOwnersOut = path.join(tempDir, "missing-schema-android-validation-task-owners.json");
    const missingSchemaOwners = JSON.parse(JSON.stringify(readyOwners));
    delete missingSchemaOwners.schemaVersion;
    fs.writeFileSync(missingSchemaOwnersOut, JSON.stringify(missingSchemaOwners, null, 2), "utf-8");
    const missingSchemaOwnersJson = run(["materials", "examples/android-native", "--json", "--task-owners", missingSchemaOwnersOut]);
    assert.equal(missingSchemaOwnersJson.status, 1);
    expectJsonError(missingSchemaOwnersJson, "invalid_config", /schemaVersion must be android-validation-task-owners\.v1/);

    const wrongSchemaOwnersOut = path.join(tempDir, "wrong-schema-android-validation-task-owners.json");
    const wrongSchemaOwners = JSON.parse(JSON.stringify(readyOwners));
    wrongSchemaOwners.schemaVersion = "android-validation-task-evidence.v1";
    fs.writeFileSync(wrongSchemaOwnersOut, JSON.stringify(wrongSchemaOwners, null, 2), "utf-8");
    const wrongSchemaOwnersJson = run(["materials", "examples/android-native", "--json", "--task-owners", wrongSchemaOwnersOut]);
    assert.equal(wrongSchemaOwnersJson.status, 1);
    expectJsonError(wrongSchemaOwnersJson, "invalid_config", /schemaVersion must be android-validation-task-owners\.v1/);

    const missingProjectPathOwnersOut = path.join(tempDir, "missing-project-path-android-validation-task-owners.json");
    const missingProjectPathOwners = JSON.parse(JSON.stringify(readyOwners));
    delete missingProjectPathOwners.projectPath;
    fs.writeFileSync(missingProjectPathOwnersOut, JSON.stringify(missingProjectPathOwners, null, 2), "utf-8");
    const missingProjectPathOwnersJson = run(["materials", "examples/android-native", "--json", "--task-owners", missingProjectPathOwnersOut]);
    assert.equal(missingProjectPathOwnersJson.status, 1);
    expectJsonError(missingProjectPathOwnersJson, "invalid_config", /projectPath must be a string/);

    const wrongProjectPathOwnersOut = path.join(tempDir, "wrong-project-path-android-validation-task-owners.json");
    const wrongProjectPathOwners = JSON.parse(JSON.stringify(readyOwners));
    wrongProjectPathOwners.projectPath = path.join(ROOT, "examples", "harmonyos-entry");
    fs.writeFileSync(wrongProjectPathOwnersOut, JSON.stringify(wrongProjectPathOwners, null, 2), "utf-8");
    const wrongProjectPathOwnersJson = run(["materials", "examples/android-native", "--json", "--task-owners", wrongProjectPathOwnersOut]);
    assert.equal(wrongProjectPathOwnersJson.status, 1);
    expectJsonError(wrongProjectPathOwnersJson, "invalid_config", /projectPath must match current project/);

    const trimmedProjectPathOwnersOut = path.join(tempDir, "trimmed-project-path-android-validation-task-owners.json");
    const trimmedProjectPathOwners = JSON.parse(JSON.stringify(readyOwners));
    trimmedProjectPathOwners.projectPath = `  ${trimmedProjectPathOwners.projectPath}\t`;
    fs.writeFileSync(trimmedProjectPathOwnersOut, JSON.stringify(trimmedProjectPathOwners, null, 2), "utf-8");
    const trimmedProjectPathOwnersJson = run(["materials", "examples/android-native", "--json", "--task-owners", trimmedProjectPathOwnersOut, "--fail-on-task-owner-gaps"]);
    assert.equal(trimmedProjectPathOwnersJson.status, 0, trimmedProjectPathOwnersJson.stderr);
    const trimmedProjectPathOwnersPayload = JSON.parse(trimmedProjectPathOwnersJson.stdout);
    assert.equal(trimmedProjectPathOwnersPayload.summary.androidValidationAssignedTaskCount, ANDROID_VALIDATION_TASK_COUNT);
    assert.equal(trimmedProjectPathOwnersPayload.androidValidationTaskOwnerGate.ok, true);

    const trimmedTaskId = payload.androidValidationTasks[0].taskId;
    const trimmedTaskIdOwners = {
      schemaVersion: "android-validation-task-owners.v1",
      projectPath: taskOwnersTemplate.projectPath,
      tasks: {
        [`  ${trimmedTaskId}\t`]: {
          owner: "trimmed-key-owner",
          team: "Client Platform",
          status: "active",
          priority: "P0",
          notes: "task id key carries spreadsheet whitespace"
        }
      }
    };
    const trimmedTaskIdOwnersOut = path.join(tempDir, "trimmed-task-id-android-validation-task-owners.json");
    fs.writeFileSync(trimmedTaskIdOwnersOut, JSON.stringify(trimmedTaskIdOwners, null, 2), "utf-8");
    const trimmedTaskIdOwnersJson = run(["materials", "examples/android-native", "--json", "--task-owners", trimmedTaskIdOwnersOut]);
    assert.equal(trimmedTaskIdOwnersJson.status, 0, trimmedTaskIdOwnersJson.stderr);
    const trimmedTaskIdOwnersPayload = JSON.parse(trimmedTaskIdOwnersJson.stdout);
    assert.equal(trimmedTaskIdOwnersPayload.summary.androidValidationAssignedTaskCount, 1);
    assert.equal(trimmedTaskIdOwnersPayload.summary.androidValidationStaleTaskOwnerMappingCount, 0);
    const trimmedTaskIdOwnerTask = trimmedTaskIdOwnersPayload.androidValidationTasks.find((item) => item.taskId === trimmedTaskId);
    assert.equal(trimmedTaskIdOwnerTask.ownership.owner, "trimmed-key-owner");
    assert.equal(trimmedTaskIdOwnerTask.ownership.assignmentReady, true);

    const blankTaskIdOwnersOut = path.join(tempDir, "blank-task-id-android-validation-task-owners.json");
    fs.writeFileSync(blankTaskIdOwnersOut, JSON.stringify({
      schemaVersion: "android-validation-task-owners.v1",
      projectPath: taskOwnersTemplate.projectPath,
      tasks: {
        " \t ": {
          owner: "blank-key-owner",
          team: "Client Platform"
        }
      }
    }, null, 2), "utf-8");
    const blankTaskIdOwnersJson = run(["materials", "examples/android-native", "--json", "--task-owners", blankTaskIdOwnersOut]);
    assert.equal(blankTaskIdOwnersJson.status, 1);
    expectJsonError(blankTaskIdOwnersJson, "invalid_config", /task id must not be blank/);

    const duplicateTaskIdOwnersOut = path.join(tempDir, "duplicate-task-id-android-validation-task-owners.json");
    fs.writeFileSync(duplicateTaskIdOwnersOut, JSON.stringify({
      schemaVersion: "android-validation-task-owners.v1",
      projectPath: taskOwnersTemplate.projectPath,
      tasks: {
        [trimmedTaskId]: {
          owner: "owner-a",
          team: "Client Platform"
        },
        [` ${trimmedTaskId} `]: {
          owner: "owner-b",
          team: "Client Platform"
        }
      }
    }, null, 2), "utf-8");
    const duplicateTaskIdOwnersJson = run(["materials", "examples/android-native", "--json", "--task-owners", duplicateTaskIdOwnersOut]);
    assert.equal(duplicateTaskIdOwnersJson.status, 1);
    expectJsonError(duplicateTaskIdOwnersJson, "invalid_config", /duplicate task id after trimming/);

    const missingTeamTaskId = payload.androidValidationTasks[0].taskId;
    const missingTeamOwners = JSON.parse(JSON.stringify(readyOwners));
    delete missingTeamOwners.tasks[missingTeamTaskId].team;
    missingTeamOwners.tasks[missingTeamTaskId].status = "active";
    const missingTeamOwnersOut = path.join(tempDir, "missing-team-android-validation-task-owners.json");
    fs.writeFileSync(missingTeamOwnersOut, JSON.stringify(missingTeamOwners, null, 2), "utf-8");
    const missingTeamOwnersJson = run(["materials", "examples/android-native", "--json", "--task-owners", missingTeamOwnersOut, "--fail-on-task-owner-gaps"]);
    assert.equal(missingTeamOwnersJson.status, 2);
    const missingTeamOwnersPayload = JSON.parse(missingTeamOwnersJson.stdout);
    assert.equal(missingTeamOwnersPayload.summary.androidValidationAssignedTaskCount, ANDROID_VALIDATION_ONE_TASK_GAP_COUNT);
    assert.equal(missingTeamOwnersPayload.summary.androidValidationUnassignedTaskCount, 1);
    assert.equal(missingTeamOwnersPayload.androidValidationTaskOwnerGate.failedTaskCount, 1);
    assert.deepEqual(missingTeamOwnersPayload.androidValidationTaskOwnerGate.unassignedTaskIds, [missingTeamTaskId]);
    assert.deepEqual(missingTeamOwnersPayload.androidValidationTaskOwnerGate.placeholderTaskIds, []);
    assert.deepEqual(missingTeamOwnersPayload.androidValidationTaskOwnerGate.staleTaskIds, []);
    const missingTeamTask = missingTeamOwnersPayload.androidValidationTasks.find((item) => item.taskId === missingTeamTaskId);
    assert.equal(missingTeamTask.ownership.assignmentReady, false);
    assert.deepEqual(missingTeamTask.ownership.missingFields, ["team"]);
    assert.ok(missingTeamOwnersPayload.androidValidationTaskOwnerReadinessItems.some((item) => item.taskId === missingTeamTaskId && item.reason.includes("真实 team")));

    const blankOwnerTaskId = payload.androidValidationTasks[1].taskId;
    const blankOwnerMetadata = JSON.parse(JSON.stringify(readyOwners));
    Object.values(blankOwnerMetadata.tasks).forEach((metadata) => {
      metadata.status = " active ";
    });
    blankOwnerMetadata.tasks[blankOwnerTaskId].owner = "   ";
    blankOwnerMetadata.tasks[blankOwnerTaskId].team = "\t  ";
    blankOwnerMetadata.tasks[blankOwnerTaskId].priority = " P1 ";
    const blankOwnerMetadataOut = path.join(tempDir, "blank-owner-android-validation-task-owners.json");
    fs.writeFileSync(blankOwnerMetadataOut, JSON.stringify(blankOwnerMetadata, null, 2), "utf-8");
    const blankOwnerMetadataJson = run(["materials", "examples/android-native", "--json", "--task-owners", blankOwnerMetadataOut, "--fail-on-task-owner-gaps"]);
    assert.equal(blankOwnerMetadataJson.status, 2);
    const blankOwnerMetadataPayload = JSON.parse(blankOwnerMetadataJson.stdout);
    assert.equal(blankOwnerMetadataPayload.summary.androidValidationAssignedTaskCount, ANDROID_VALIDATION_ONE_TASK_GAP_COUNT);
    assert.equal(blankOwnerMetadataPayload.summary.androidValidationUnassignedTaskCount, 1);
    assert.equal(blankOwnerMetadataPayload.androidValidationTaskOwnerGate.failedTaskCount, 1);
    assert.deepEqual(blankOwnerMetadataPayload.androidValidationTaskOwnerGate.unassignedTaskIds, [blankOwnerTaskId]);
    assert.deepEqual(blankOwnerMetadataPayload.androidValidationTaskOwnerGate.placeholderTaskIds, []);
    assert.deepEqual(blankOwnerMetadataPayload.androidValidationTaskOwnerGate.staleTaskIds, []);
    const blankOwnerTask = blankOwnerMetadataPayload.androidValidationTasks.find((item) => item.taskId === blankOwnerTaskId);
    assert.equal(blankOwnerTask.ownership.assignmentReady, false);
    assert.deepEqual(blankOwnerTask.ownership.missingFields, ["owner", "team"]);

    const trimmedOwnerMetadata = JSON.parse(JSON.stringify(readyOwners));
    trimmedOwnerMetadata.tasks[blankOwnerTaskId].owner = "  trimmed-owner  ";
    trimmedOwnerMetadata.tasks[blankOwnerTaskId].team = "  Trimmed Team  ";
    const trimmedOwnerMetadataOut = path.join(tempDir, "trimmed-owner-android-validation-task-owners.json");
    fs.writeFileSync(trimmedOwnerMetadataOut, JSON.stringify(trimmedOwnerMetadata, null, 2), "utf-8");
    const trimmedOwnerMetadataJson = run(["materials", "examples/android-native", "--json", "--task-owners", trimmedOwnerMetadataOut, "--fail-on-task-owner-gaps"]);
    assert.equal(trimmedOwnerMetadataJson.status, 0, trimmedOwnerMetadataJson.stderr);
    const trimmedOwnerMetadataPayload = JSON.parse(trimmedOwnerMetadataJson.stdout);
    const trimmedOwnerTask = trimmedOwnerMetadataPayload.androidValidationTasks.find((item) => item.taskId === blankOwnerTaskId);
    assert.equal(trimmedOwnerTask.ownership.owner, "trimmed-owner");
    assert.equal(trimmedOwnerTask.ownership.team, "Trimmed Team");
    assert.equal(trimmedOwnerTask.ownership.assignmentReady, true);

    const partialOwners = {
      schemaVersion: "android-validation-task-owners.v1",
      projectPath: taskOwnersTemplate.projectPath,
      tasks: {
        [payload.androidValidationTasks[0].taskId]: {
          owner: "migration-owner",
          team: "Client Platform",
          status: "active",
          priority: "P0",
          notes: "first task assigned"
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
    const partialOwnersOut = path.join(tempDir, "partial-android-validation-task-owners.json");
    fs.writeFileSync(partialOwnersOut, JSON.stringify(partialOwners, null, 2), "utf-8");
    const partialOwnersJson = run(["materials", "examples/android-native", "--json", "--task-owners", partialOwnersOut]);
    assert.equal(partialOwnersJson.status, 0, partialOwnersJson.stderr);
    const partialOwnersPayload = JSON.parse(partialOwnersJson.stdout);
    assert.equal(partialOwnersPayload.summary.androidValidationAssignedTaskCount, 1);
    assert.equal(partialOwnersPayload.summary.androidValidationUnassignedTaskCount, ANDROID_VALIDATION_ONE_TASK_GAP_COUNT);
    assert.equal(partialOwnersPayload.summary.androidValidationStaleTaskOwnerMappingCount, 1);
    assert.ok(partialOwnersPayload.androidValidationTaskOwnerReadinessItems.some((item) => item.type === "stale_task_owner_mapping" && item.taskId === "android-validation:stale:task"));
    const partialOwnerGate = run(["materials", "examples/android-native", "--json", "--task-owners", partialOwnersOut, "--fail-on-task-owner-gaps"]);
    assert.equal(partialOwnerGate.status, 2);
    const partialOwnerGatePayload = JSON.parse(partialOwnerGate.stdout);
    assert.equal(partialOwnerGatePayload.androidValidationTaskOwnerGate.unassignedTaskIds.length, ANDROID_VALIDATION_ONE_TASK_GAP_COUNT);
    assert.deepEqual(partialOwnerGatePayload.androidValidationTaskOwnerGate.placeholderTaskIds, []);
    assert.deepEqual(partialOwnerGatePayload.androidValidationTaskOwnerGate.staleTaskIds, ["android-validation:stale:task"]);

    const ownerRowsOut = path.join(tempDir, "android-validation-tasks-with-owners.jsonl");
    const ownerRowsResult = run(["materials", "examples/android-native", "--format", "android-validation-tasks-jsonl", "--task-owners", partialOwnersOut, "--out", ownerRowsOut]);
    assert.equal(ownerRowsResult.status, 0, ownerRowsResult.stderr);
    const ownerRows = fs.readFileSync(ownerRowsOut, "utf-8").trim().split(/\r?\n/).map((line) => JSON.parse(line));
    assert.ok(ownerRows.some((row) => row.taskOwner === "migration-owner" && row.taskAssignmentReady === true && row.ownerGateEnabled === false));
    assert.ok(ownerRows.some((row) => row.ownerReadinessType === "unassigned_task"));

    const ownerReadinessJsonlOut = path.join(tempDir, "android-validation-task-owner-readiness.jsonl");
    const ownerReadinessJsonl = run(["materials", "examples/android-native", "--format", "android-validation-task-owner-readiness-jsonl", "--task-owners", partialOwnersOut, "--out", ownerReadinessJsonlOut]);
    assert.equal(ownerReadinessJsonl.status, 0, ownerReadinessJsonl.stderr);
    assert.equal(ownerReadinessJsonl.stdout, "");
    const ownerReadinessRows = fs.readFileSync(ownerReadinessJsonlOut, "utf-8").trim().split(/\r?\n/).map((line) => JSON.parse(line));
    assert.equal(ownerReadinessRows.length, ANDROID_VALIDATION_TASK_COUNT);
    assert.ok(ownerReadinessRows.every((row) => row.recordType === "android_validation_task_owner_readiness_item" && row.schemaVersion === "android-validation-task-owner-readiness.v1"));
    assert.ok(ownerReadinessRows.every((row) => row.offline === true && row.authRequired === false && row.writeback === false));
    assert.ok(ownerReadinessRows.some((row) => row.type === "unassigned_task" && row.ownerAssignmentReady === false));
    assert.ok(ownerReadinessRows.some((row) => row.type === "stale_task_owner_mapping" && row.taskId === "android-validation:stale:task" && row.owner === "old-owner"));

    const ownerReadinessCsvOut = path.join(tempDir, "android-validation-task-owner-readiness.csv");
    const ownerReadinessCsv = run(["materials", "examples/android-native", "--format", "android-validation-task-owner-readiness-csv", "--task-owners", partialOwnersOut, "--out", ownerReadinessCsvOut]);
    assert.equal(ownerReadinessCsv.status, 0, ownerReadinessCsv.stderr);
    assert.equal(ownerReadinessCsv.stdout, "");
    const ownerReadinessCsvContent = fs.readFileSync(ownerReadinessCsvOut, "utf-8");
    assert.ok(ownerReadinessCsvContent.startsWith("recordType,schemaVersion,generatedAt,tool,version,projectPath,taskOwnersPath,offline,authRequired,writeback,"));
    assert.match(ownerReadinessCsvContent, /android_validation_task_owner_readiness_item/);
    assert.match(ownerReadinessCsvContent, /stale_task_owner_mapping/);
    assert.match(ownerReadinessCsvContent, /unassigned_task/);

    const taskEvidenceTemplateOut = path.join(tempDir, "android-validation-task-evidence-template.json");
    const taskEvidenceTemplateResult = run(["materials", "examples/android-native", "--task-evidence-template", "--out", taskEvidenceTemplateOut]);
    assert.equal(taskEvidenceTemplateResult.status, 0, taskEvidenceTemplateResult.stderr);
    assert.equal(taskEvidenceTemplateResult.stdout, "");
    const taskEvidenceTemplate = JSON.parse(fs.readFileSync(taskEvidenceTemplateOut, "utf-8"));
    assert.equal(taskEvidenceTemplate.schemaVersion, "android-validation-task-evidence.v1");
    assert.equal(taskEvidenceTemplate.projectPath, path.join(ROOT, "examples", "android-native"));
    assert.equal(taskEvidenceTemplate.taskCount, ANDROID_VALIDATION_TASK_COUNT);
    assert.equal(Object.keys(taskEvidenceTemplate.tasks).length, ANDROID_VALIDATION_TASK_COUNT);
    assert.ok(Object.values(taskEvidenceTemplate.tasks).every((item) => {
      return item.status === "open" &&
        item.result === "not_run" &&
        item.reviewer === "TODO_REVIEWER" &&
        Array.isArray(item.evidenceRefs) &&
        item.evidenceRefs.includes("TODO_EVIDENCE_REF");
    }));

    const templateEvidenceJson = run(["materials", "examples/android-native", "--json", "--task-evidence", taskEvidenceTemplateOut]);
    assert.equal(templateEvidenceJson.status, 0, templateEvidenceJson.stderr);
    const templateEvidencePayload = JSON.parse(templateEvidenceJson.stdout);
    assert.equal(templateEvidencePayload.summary.androidValidationEvidenceClosedTaskCount, 0);
    assert.equal(templateEvidencePayload.summary.androidValidationEvidenceOpenTaskCount, ANDROID_VALIDATION_TASK_COUNT);
    assert.equal(templateEvidencePayload.summary.androidValidationMissingTaskEvidenceCount, 0);
    assert.equal(templateEvidencePayload.summary.androidValidationEvidencePlaceholderTaskCount, ANDROID_VALIDATION_TASK_COUNT);
    assert.equal(templateEvidencePayload.summary.androidValidationTaskEvidenceReadinessItemCount, ANDROID_VALIDATION_TASK_COUNT);
    assert.ok(templateEvidencePayload.androidValidationTasks.every((item) => item.evidenceClosure && item.evidenceClosure.placeholder === true));
    assert.ok(templateEvidencePayload.androidValidationTaskEvidenceReadinessItems.every((item) => item.handoffId.startsWith("android-validation-evidence-readiness:placeholder_evidence:")));

    const templateEvidenceGate = run(["materials", "examples/android-native", "--json", "--task-evidence", taskEvidenceTemplateOut, "--fail-on-task-evidence-gaps"]);
    assert.equal(templateEvidenceGate.status, 2);
    const templateEvidenceGatePayload = JSON.parse(templateEvidenceGate.stdout);
    assert.equal(templateEvidenceGatePayload.androidValidationTaskEvidenceGate.ok, false);
    assert.equal(templateEvidenceGatePayload.androidValidationTaskEvidenceGate.failedTaskCount, ANDROID_VALIDATION_TASK_COUNT);
    assert.equal(templateEvidenceGatePayload.androidValidationTaskEvidenceGate.openTaskIds.length, ANDROID_VALIDATION_TASK_COUNT);
    assert.deepEqual(templateEvidenceGatePayload.androidValidationTaskEvidenceGate.missingTaskEvidenceIds, []);
    assert.equal(templateEvidenceGatePayload.androidValidationTaskEvidenceGate.placeholderTaskCount, ANDROID_VALIDATION_TASK_COUNT);
    assert.equal(templateEvidenceGatePayload.androidValidationTaskEvidenceGate.placeholderTaskIds.length, ANDROID_VALIDATION_TASK_COUNT);
    assert.deepEqual(templateEvidenceGatePayload.androidValidationTaskEvidenceGate.blockedTaskIds, []);
    assert.deepEqual(templateEvidenceGatePayload.androidValidationTaskEvidenceGate.staleTaskIds, []);

    const readyEvidence = JSON.parse(JSON.stringify(taskEvidenceTemplate));
    Object.entries(readyEvidence.tasks).forEach(([taskId, metadata], index) => {
      metadata.status = "done";
      metadata.result = "passed";
      metadata.reviewer = `qa-reviewer-${index + 1}`;
      metadata.evidenceRefs = [`docs/android-validation-matrix.md:${index + 1}`];
      metadata.notes = `validated evidence for ${taskId}`;
    });
    const readyEvidenceOut = path.join(tempDir, "android-validation-task-evidence.json");
    fs.writeFileSync(readyEvidenceOut, JSON.stringify(readyEvidence, null, 2), "utf-8");
    const readyEvidenceJson = run(["materials", "examples/android-native", "--json", "--task-evidence", readyEvidenceOut, "--fail-on-task-evidence-gaps"]);
    assert.equal(readyEvidenceJson.status, 0, readyEvidenceJson.stderr);
    const readyEvidencePayload = JSON.parse(readyEvidenceJson.stdout);
    assert.equal(readyEvidencePayload.summary.androidValidationEvidenceClosedTaskCount, ANDROID_VALIDATION_TASK_COUNT);
    assert.equal(readyEvidencePayload.summary.androidValidationEvidenceOpenTaskCount, 0);
    assert.equal(readyEvidencePayload.summary.androidValidationEvidencePlaceholderTaskCount, 0);
    assert.equal(readyEvidencePayload.androidValidationTaskEvidenceGate.ok, true);
    assert.deepEqual(readyEvidencePayload.androidValidationTaskEvidenceGate.openTaskIds, []);
    assert.deepEqual(readyEvidencePayload.androidValidationTaskEvidenceGate.missingTaskEvidenceIds, []);
    assert.deepEqual(readyEvidencePayload.androidValidationTaskEvidenceGate.placeholderTaskIds, []);
    assert.deepEqual(readyEvidencePayload.androidValidationTaskEvidenceGate.blockedTaskIds, []);
    assert.deepEqual(readyEvidencePayload.androidValidationTaskEvidenceGate.staleTaskIds, []);
    assert.deepEqual(readyEvidencePayload.androidValidationTaskEvidenceGate.failedTaskIds, []);
    assert.ok(readyEvidencePayload.androidValidationTasks.some((item) => item.evidenceClosure && item.evidenceClosure.reviewer === "qa-reviewer-1" && item.evidenceClosure.closureReady === true));

    const missingSchemaEvidenceOut = path.join(tempDir, "missing-schema-android-validation-task-evidence.json");
    const missingSchemaEvidence = JSON.parse(JSON.stringify(readyEvidence));
    delete missingSchemaEvidence.schemaVersion;
    fs.writeFileSync(missingSchemaEvidenceOut, JSON.stringify(missingSchemaEvidence, null, 2), "utf-8");
    const missingSchemaEvidenceJson = run(["materials", "examples/android-native", "--json", "--task-evidence", missingSchemaEvidenceOut]);
    assert.equal(missingSchemaEvidenceJson.status, 1);
    expectJsonError(missingSchemaEvidenceJson, "invalid_config", /schemaVersion must be android-validation-task-evidence\.v1/);

    const wrongSchemaEvidenceOut = path.join(tempDir, "wrong-schema-android-validation-task-evidence.json");
    const wrongSchemaEvidence = JSON.parse(JSON.stringify(readyEvidence));
    wrongSchemaEvidence.schemaVersion = "android-validation-task-owners.v1";
    fs.writeFileSync(wrongSchemaEvidenceOut, JSON.stringify(wrongSchemaEvidence, null, 2), "utf-8");
    const wrongSchemaEvidenceJson = run(["materials", "examples/android-native", "--json", "--task-evidence", wrongSchemaEvidenceOut]);
    assert.equal(wrongSchemaEvidenceJson.status, 1);
    expectJsonError(wrongSchemaEvidenceJson, "invalid_config", /schemaVersion must be android-validation-task-evidence\.v1/);

    const missingProjectPathEvidenceOut = path.join(tempDir, "missing-project-path-android-validation-task-evidence.json");
    const missingProjectPathEvidence = JSON.parse(JSON.stringify(readyEvidence));
    delete missingProjectPathEvidence.projectPath;
    fs.writeFileSync(missingProjectPathEvidenceOut, JSON.stringify(missingProjectPathEvidence, null, 2), "utf-8");
    const missingProjectPathEvidenceJson = run(["materials", "examples/android-native", "--json", "--task-evidence", missingProjectPathEvidenceOut]);
    assert.equal(missingProjectPathEvidenceJson.status, 1);
    expectJsonError(missingProjectPathEvidenceJson, "invalid_config", /projectPath must be a string/);

    const wrongProjectPathEvidenceOut = path.join(tempDir, "wrong-project-path-android-validation-task-evidence.json");
    const wrongProjectPathEvidence = JSON.parse(JSON.stringify(readyEvidence));
    wrongProjectPathEvidence.projectPath = path.join(ROOT, "examples", "harmonyos-entry");
    fs.writeFileSync(wrongProjectPathEvidenceOut, JSON.stringify(wrongProjectPathEvidence, null, 2), "utf-8");
    const wrongProjectPathEvidenceJson = run(["materials", "examples/android-native", "--json", "--task-evidence", wrongProjectPathEvidenceOut]);
    assert.equal(wrongProjectPathEvidenceJson.status, 1);
    expectJsonError(wrongProjectPathEvidenceJson, "invalid_config", /projectPath must match current project/);

    const outsideEvidenceRefOut = path.join(tempDir, "outside-ref-android-validation-task-evidence.json");
    const outsideEvidenceRef = JSON.parse(JSON.stringify(readyEvidence));
    outsideEvidenceRef.tasks[trimmedTaskId].evidenceRefs = ["../other-project/evidence.md"];
    fs.writeFileSync(outsideEvidenceRefOut, JSON.stringify(outsideEvidenceRef, null, 2), "utf-8");
    const outsideEvidenceRefJson = run(["materials", "examples/android-native", "--json", "--task-evidence", outsideEvidenceRefOut]);
    assert.equal(outsideEvidenceRefJson.status, 1);
    expectJsonError(outsideEvidenceRefJson, "invalid_config", /evidenceRefs\[0\] must stay within current project/);

    const absoluteEvidenceRefOut = path.join(tempDir, "absolute-ref-android-validation-task-evidence.json");
    const absoluteEvidenceRef = JSON.parse(JSON.stringify(readyEvidence));
    absoluteEvidenceRef.tasks[trimmedTaskId].evidenceRefs = [path.join(ROOT, "examples", "android-native", "docs", "android-validation-matrix.md")];
    fs.writeFileSync(absoluteEvidenceRefOut, JSON.stringify(absoluteEvidenceRef, null, 2), "utf-8");
    const absoluteEvidenceRefJson = run(["materials", "examples/android-native", "--json", "--task-evidence", absoluteEvidenceRefOut]);
    assert.equal(absoluteEvidenceRefJson.status, 1);
    expectJsonError(absoluteEvidenceRefJson, "invalid_config", /evidenceRefs\[0\] must be a relative project path/);

    const urlEvidenceRefOut = path.join(tempDir, "url-ref-android-validation-task-evidence.json");
    const urlEvidenceRef = JSON.parse(JSON.stringify(readyEvidence));
    urlEvidenceRef.tasks[trimmedTaskId].evidenceRefs = ["https://example.com/android-validation-matrix.md"];
    fs.writeFileSync(urlEvidenceRefOut, JSON.stringify(urlEvidenceRef, null, 2), "utf-8");
    const urlEvidenceRefJson = run(["materials", "examples/android-native", "--json", "--task-evidence", urlEvidenceRefOut]);
    assert.equal(urlEvidenceRefJson.status, 1);
    expectJsonError(urlEvidenceRefJson, "invalid_config", /evidenceRefs\[0\] must be a relative project path/);

    const trimmedProjectPathEvidenceOut = path.join(tempDir, "trimmed-project-path-android-validation-task-evidence.json");
    const trimmedProjectPathEvidence = JSON.parse(JSON.stringify(readyEvidence));
    trimmedProjectPathEvidence.projectPath = `\t${trimmedProjectPathEvidence.projectPath}  `;
    fs.writeFileSync(trimmedProjectPathEvidenceOut, JSON.stringify(trimmedProjectPathEvidence, null, 2), "utf-8");
    const trimmedProjectPathEvidenceJson = run(["materials", "examples/android-native", "--json", "--task-evidence", trimmedProjectPathEvidenceOut, "--fail-on-task-evidence-gaps"]);
    assert.equal(trimmedProjectPathEvidenceJson.status, 0, trimmedProjectPathEvidenceJson.stderr);
    const trimmedProjectPathEvidencePayload = JSON.parse(trimmedProjectPathEvidenceJson.stdout);
    assert.equal(trimmedProjectPathEvidencePayload.summary.androidValidationEvidenceClosedTaskCount, ANDROID_VALIDATION_TASK_COUNT);
    assert.equal(trimmedProjectPathEvidencePayload.androidValidationTaskEvidenceGate.ok, true);

    const trimmedTaskIdEvidence = {
      schemaVersion: "android-validation-task-evidence.v1",
      projectPath: taskEvidenceTemplate.projectPath,
      tasks: {
        [`\t${trimmedTaskId}  `]: {
          status: "done",
          result: "passed",
          reviewer: "trimmed-key-reviewer",
          evidenceRefs: ["docs/android-validation-matrix.md:trimmed-key"],
          notes: "task id key carries spreadsheet whitespace"
        }
      }
    };
    const trimmedTaskIdEvidenceOut = path.join(tempDir, "trimmed-task-id-android-validation-task-evidence.json");
    fs.writeFileSync(trimmedTaskIdEvidenceOut, JSON.stringify(trimmedTaskIdEvidence, null, 2), "utf-8");
    const trimmedTaskIdEvidenceJson = run(["materials", "examples/android-native", "--json", "--task-evidence", trimmedTaskIdEvidenceOut]);
    assert.equal(trimmedTaskIdEvidenceJson.status, 0, trimmedTaskIdEvidenceJson.stderr);
    const trimmedTaskIdEvidencePayload = JSON.parse(trimmedTaskIdEvidenceJson.stdout);
    assert.equal(trimmedTaskIdEvidencePayload.summary.androidValidationEvidenceClosedTaskCount, 1);
    assert.equal(trimmedTaskIdEvidencePayload.summary.androidValidationStaleTaskEvidenceMappingCount, 0);
    const trimmedTaskIdEvidenceTask = trimmedTaskIdEvidencePayload.androidValidationTasks.find((item) => item.taskId === trimmedTaskId);
    assert.equal(trimmedTaskIdEvidenceTask.evidenceClosure.reviewer, "trimmed-key-reviewer");
    assert.equal(trimmedTaskIdEvidenceTask.evidenceClosure.closureReady, true);

    const blankTaskIdEvidenceOut = path.join(tempDir, "blank-task-id-android-validation-task-evidence.json");
    fs.writeFileSync(blankTaskIdEvidenceOut, JSON.stringify({
      schemaVersion: "android-validation-task-evidence.v1",
      projectPath: taskEvidenceTemplate.projectPath,
      tasks: {
        " \t ": {
          status: "done",
          result: "passed",
          reviewer: "blank-key-reviewer",
          evidenceRefs: ["docs/android-validation-matrix.md:blank-key"]
        }
      }
    }, null, 2), "utf-8");
    const blankTaskIdEvidenceJson = run(["materials", "examples/android-native", "--json", "--task-evidence", blankTaskIdEvidenceOut]);
    assert.equal(blankTaskIdEvidenceJson.status, 1);
    expectJsonError(blankTaskIdEvidenceJson, "invalid_config", /task id must not be blank/);

    const duplicateTaskIdEvidenceOut = path.join(tempDir, "duplicate-task-id-android-validation-task-evidence.json");
    fs.writeFileSync(duplicateTaskIdEvidenceOut, JSON.stringify({
      schemaVersion: "android-validation-task-evidence.v1",
      projectPath: taskEvidenceTemplate.projectPath,
      tasks: {
        [trimmedTaskId]: {
          status: "done",
          result: "passed",
          reviewer: "qa-a",
          evidenceRefs: ["docs/android-validation-matrix.md:a"]
        },
        [` ${trimmedTaskId} `]: {
          status: "done",
          result: "passed",
          reviewer: "qa-b",
          evidenceRefs: ["docs/android-validation-matrix.md:b"]
        }
      }
    }, null, 2), "utf-8");
    const duplicateTaskIdEvidenceJson = run(["materials", "examples/android-native", "--json", "--task-evidence", duplicateTaskIdEvidenceOut]);
    assert.equal(duplicateTaskIdEvidenceJson.status, 1);
    expectJsonError(duplicateTaskIdEvidenceJson, "invalid_config", /duplicate task id after trimming/);

    const blankReviewerTaskId = payload.androidValidationTasks[2].taskId;
    const blankReviewerEvidence = JSON.parse(JSON.stringify(readyEvidence));
    blankReviewerEvidence.tasks[blankReviewerTaskId].reviewer = "   ";
    blankReviewerEvidence.tasks[blankReviewerTaskId].status = " done ";
    blankReviewerEvidence.tasks[blankReviewerTaskId].result = " passed ";
    const blankReviewerEvidenceOut = path.join(tempDir, "blank-reviewer-android-validation-task-evidence.json");
    fs.writeFileSync(blankReviewerEvidenceOut, JSON.stringify(blankReviewerEvidence, null, 2), "utf-8");
    const blankReviewerEvidenceJson = run(["materials", "examples/android-native", "--json", "--task-evidence", blankReviewerEvidenceOut, "--fail-on-task-evidence-gaps"]);
    assert.equal(blankReviewerEvidenceJson.status, 2);
    const blankReviewerEvidencePayload = JSON.parse(blankReviewerEvidenceJson.stdout);
    assert.equal(blankReviewerEvidencePayload.summary.androidValidationEvidenceClosedTaskCount, ANDROID_VALIDATION_ONE_TASK_GAP_COUNT);
    assert.equal(blankReviewerEvidencePayload.summary.androidValidationEvidenceOpenTaskCount, 1);
    assert.equal(blankReviewerEvidencePayload.androidValidationTaskEvidenceGate.failedTaskCount, 1);
    assert.deepEqual(blankReviewerEvidencePayload.androidValidationTaskEvidenceGate.openTaskIds, [blankReviewerTaskId]);
    assert.deepEqual(blankReviewerEvidencePayload.androidValidationTaskEvidenceGate.missingTaskEvidenceIds, []);
    assert.deepEqual(blankReviewerEvidencePayload.androidValidationTaskEvidenceGate.placeholderTaskIds, []);
    assert.deepEqual(blankReviewerEvidencePayload.androidValidationTaskEvidenceGate.blockedTaskIds, []);
    assert.deepEqual(blankReviewerEvidencePayload.androidValidationTaskEvidenceGate.staleTaskIds, []);
    const blankReviewerTask = blankReviewerEvidencePayload.androidValidationTasks.find((item) => item.taskId === blankReviewerTaskId);
    assert.equal(blankReviewerTask.evidenceClosure.evidenceReady, false);
    assert.equal(blankReviewerTask.evidenceClosure.closureReady, false);
    assert.ok(blankReviewerEvidencePayload.androidValidationTaskEvidenceReadinessItems.some((item) => item.taskId === blankReviewerTaskId && item.reason.includes("真实 reviewer")));

    const trimmedReviewerEvidence = JSON.parse(JSON.stringify(readyEvidence));
    trimmedReviewerEvidence.tasks[blankReviewerTaskId].reviewer = "  qa-trimmed  ";
    trimmedReviewerEvidence.tasks[blankReviewerTaskId].evidenceRefs = ["  docs/trimmed-validation.md:5  "];
    const trimmedReviewerEvidenceOut = path.join(tempDir, "trimmed-reviewer-android-validation-task-evidence.json");
    fs.writeFileSync(trimmedReviewerEvidenceOut, JSON.stringify(trimmedReviewerEvidence, null, 2), "utf-8");
    const trimmedReviewerEvidenceJson = run(["materials", "examples/android-native", "--json", "--task-evidence", trimmedReviewerEvidenceOut, "--fail-on-task-evidence-gaps"]);
    assert.equal(trimmedReviewerEvidenceJson.status, 0, trimmedReviewerEvidenceJson.stderr);
    const trimmedReviewerEvidencePayload = JSON.parse(trimmedReviewerEvidenceJson.stdout);
    const trimmedReviewerTask = trimmedReviewerEvidencePayload.androidValidationTasks.find((item) => item.taskId === blankReviewerTaskId);
    assert.equal(trimmedReviewerTask.evidenceClosure.reviewer, "qa-trimmed");
    assert.deepEqual(trimmedReviewerTask.evidenceClosure.evidenceRefs, ["docs/trimmed-validation.md:5"]);
    assert.equal(trimmedReviewerTask.evidenceClosure.closureReady, true);

    const releaseReadyOwners = JSON.parse(JSON.stringify(readyOwners));
    Object.values(releaseReadyOwners.tasks).forEach((metadata) => {
      metadata.status = "active";
    });
    const releaseReadyOwnersOut = path.join(tempDir, "android-validation-task-owners-release-ready.json");
    fs.writeFileSync(releaseReadyOwnersOut, JSON.stringify(releaseReadyOwners, null, 2), "utf-8");
    const readyReadinessOut = path.join(tempDir, "android-validation-task-readiness-ready.jsonl");
    const readyReadiness = run(["materials", "examples/android-native", "--format", "android-validation-task-readiness-jsonl", "--task-owners", releaseReadyOwnersOut, "--task-evidence", readyEvidenceOut, "--out", readyReadinessOut]);
    assert.equal(readyReadiness.status, 0, readyReadiness.stderr);
    const readyReadinessRows = fs.readFileSync(readyReadinessOut, "utf-8").trim().split(/\r?\n/).map((line) => JSON.parse(line));
    assert.equal(readyReadinessRows.length, ANDROID_VALIDATION_TASK_COUNT);
    assert.ok(readyReadinessRows.every((row) => row.readyForReleaseReview === true && row.readinessState === "ready_for_release_review"));
    assert.ok(readyReadinessRows.every((row) => row.nextAction.includes("人工发布前复核")));

    const readyReadinessGate = run(["materials", "examples/android-native", "--json", "--task-owners", releaseReadyOwnersOut, "--task-evidence", readyEvidenceOut, "--fail-on-task-readiness-gaps"]);
    assert.equal(readyReadinessGate.status, 0, readyReadinessGate.stderr);
    const readyReadinessGatePayload = JSON.parse(readyReadinessGate.stdout);
    assert.equal(readyReadinessGatePayload.androidValidationTaskReadinessGate.ok, true);
    assert.equal(readyReadinessGatePayload.androidValidationTaskReadinessGate.readyTaskCount, ANDROID_VALIDATION_TASK_COUNT);
    assert.equal(readyReadinessGatePayload.androidValidationTaskReadinessGate.readyTaskIds.length, ANDROID_VALIDATION_TASK_COUNT);
    assert.equal(readyReadinessGatePayload.androidValidationTaskReadinessGate.failedTaskCount, 0);
    assert.deepEqual(readyReadinessGatePayload.androidValidationTaskReadinessGate.failedTaskIds, []);
    assert.equal(readyReadinessGatePayload.summary.androidValidationTaskReadinessGateOk, true);

    const missingTeamReadinessGate = run(["materials", "examples/android-native", "--json", "--task-owners", missingTeamOwnersOut, "--task-evidence", readyEvidenceOut, "--fail-on-task-readiness-gaps"]);
    assert.equal(missingTeamReadinessGate.status, 2);
    const missingTeamReadinessGatePayload = JSON.parse(missingTeamReadinessGate.stdout);
    assert.equal(missingTeamReadinessGatePayload.androidValidationTaskReadinessGate.ok, false);
    assert.equal(missingTeamReadinessGatePayload.androidValidationTaskReadinessGate.readyTaskCount, ANDROID_VALIDATION_ONE_TASK_GAP_COUNT);
    assert.equal(missingTeamReadinessGatePayload.androidValidationTaskReadinessGate.failedTaskCount, 1);
    assert.equal(missingTeamReadinessGatePayload.androidValidationTaskReadinessGate.ownerGapTaskCount, 1);
    assert.deepEqual(missingTeamReadinessGatePayload.androidValidationTaskReadinessGate.ownerGapTaskIds, [missingTeamTaskId]);
    assert.deepEqual(missingTeamReadinessGatePayload.androidValidationTaskReadinessGate.failedTaskIds, [missingTeamTaskId]);

    const blankMetadataReadinessGate = run(["materials", "examples/android-native", "--json", "--task-owners", blankOwnerMetadataOut, "--task-evidence", blankReviewerEvidenceOut, "--fail-on-task-readiness-gaps"]);
    assert.equal(blankMetadataReadinessGate.status, 2);
    const blankMetadataReadinessGatePayload = JSON.parse(blankMetadataReadinessGate.stdout);
    assert.equal(blankMetadataReadinessGatePayload.androidValidationTaskReadinessGate.ok, false);
    assert.equal(blankMetadataReadinessGatePayload.androidValidationTaskReadinessGate.readyTaskCount, ANDROID_VALIDATION_TWO_TASK_GAP_COUNT);
    assert.equal(blankMetadataReadinessGatePayload.androidValidationTaskReadinessGate.failedTaskCount, 2);
    assert.equal(blankMetadataReadinessGatePayload.androidValidationTaskReadinessGate.ownerGapTaskCount, 1);
    assert.equal(blankMetadataReadinessGatePayload.androidValidationTaskReadinessGate.evidenceGapTaskCount, 1);
    assert.equal(blankMetadataReadinessGatePayload.androidValidationTaskReadinessGate.ownerGapTaskIds.length, 1);
    assert.equal(blankMetadataReadinessGatePayload.androidValidationTaskReadinessGate.evidenceGapTaskIds.length, 1);

    const readyAndroidBundleOut = path.join(tempDir, "android-materials-ready-handoff-bundle");
    const readyAndroidBundle = run([
      "materials",
      "examples/android-native",
      "--task-owners",
      releaseReadyOwnersOut,
      "--task-evidence",
      readyEvidenceOut,
      "--fail-on-task-owner-gaps",
      "--fail-on-task-evidence-gaps",
      "--fail-on-task-readiness-gaps",
      "--bundle-out",
      readyAndroidBundleOut
    ]);
    assert.equal(readyAndroidBundle.status, 0, readyAndroidBundle.stderr);
    const readyAndroidBundleManifest = JSON.parse(fs.readFileSync(path.join(readyAndroidBundleOut, "materials-bundle-manifest.json"), "utf-8"));
    assert.equal(readyAndroidBundleManifest.gates.androidValidationTaskOwner.enabled, true);
    assert.equal(readyAndroidBundleManifest.gates.androidValidationTaskOwner.ok, true);
    assert.deepEqual(readyAndroidBundleManifest.gates.androidValidationTaskOwner.unassignedTaskIds, []);
    assert.deepEqual(readyAndroidBundleManifest.gates.androidValidationTaskOwner.placeholderTaskIds, []);
    assert.deepEqual(readyAndroidBundleManifest.gates.androidValidationTaskOwner.staleTaskIds, []);
    assert.equal(readyAndroidBundleManifest.gates.androidValidationTaskEvidence.enabled, true);
    assert.equal(readyAndroidBundleManifest.gates.androidValidationTaskEvidence.ok, true);
    assert.deepEqual(readyAndroidBundleManifest.gates.androidValidationTaskEvidence.openTaskIds, []);
    assert.deepEqual(readyAndroidBundleManifest.gates.androidValidationTaskEvidence.missingTaskEvidenceIds, []);
    assert.deepEqual(readyAndroidBundleManifest.gates.androidValidationTaskEvidence.placeholderTaskIds, []);
    assert.deepEqual(readyAndroidBundleManifest.gates.androidValidationTaskEvidence.blockedTaskIds, []);
    assert.deepEqual(readyAndroidBundleManifest.gates.androidValidationTaskEvidence.staleTaskIds, []);
    assert.equal(readyAndroidBundleManifest.gates.androidValidationTaskReadiness.enabled, true);
    assert.equal(readyAndroidBundleManifest.gates.androidValidationTaskReadiness.ok, true);
    assert.equal(readyAndroidBundleManifest.gates.androidValidationTaskReadiness.readyTaskCount, ANDROID_VALIDATION_TASK_COUNT);
    assert.equal(readyAndroidBundleManifest.gates.androidValidationTaskReadiness.readyTaskIds.length, ANDROID_VALIDATION_TASK_COUNT);
    assert.equal(readyAndroidBundleManifest.gates.androidValidationTaskReadiness.failedTaskCount, 0);

    const partialEvidence = {
      schemaVersion: "android-validation-task-evidence.v1",
      projectPath: taskEvidenceTemplate.projectPath,
      tasks: {
        [payload.androidValidationTasks[0].taskId]: {
          status: "done",
          result: "passed",
          reviewer: "qa-lead",
          evidenceRefs: ["docs/android-validation-matrix.md:10"],
          notes: "first task closed"
        },
        [payload.androidValidationTasks[1].taskId]: {
          status: "blocked",
          result: "blocked",
          reviewer: "qa-lead",
          evidenceRefs: ["docs/android-validation-matrix.md:11"],
          notes: "blocked by missing login callback"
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
    const partialEvidenceOut = path.join(tempDir, "partial-android-validation-task-evidence.json");
    fs.writeFileSync(partialEvidenceOut, JSON.stringify(partialEvidence, null, 2), "utf-8");
    const partialEvidenceJson = run(["materials", "examples/android-native", "--json", "--task-evidence", partialEvidenceOut]);
    assert.equal(partialEvidenceJson.status, 0, partialEvidenceJson.stderr);
    const partialEvidencePayload = JSON.parse(partialEvidenceJson.stdout);
    assert.equal(partialEvidencePayload.summary.androidValidationEvidenceClosedTaskCount, 1);
    assert.equal(partialEvidencePayload.summary.androidValidationEvidenceOpenTaskCount, ANDROID_VALIDATION_ONE_TASK_GAP_COUNT);
    assert.equal(partialEvidencePayload.summary.androidValidationMissingTaskEvidenceCount, ANDROID_VALIDATION_TWO_TASK_GAP_COUNT);
    assert.equal(partialEvidencePayload.summary.androidValidationEvidenceBlockedTaskCount, 1);
    assert.equal(partialEvidencePayload.summary.androidValidationStaleTaskEvidenceMappingCount, 1);
    assert.ok(partialEvidencePayload.androidValidationTaskEvidenceReadinessItems.some((item) => item.type === "blocked_task_evidence" && item.taskId === payload.androidValidationTasks[1].taskId));
    assert.ok(partialEvidencePayload.androidValidationTaskEvidenceReadinessItems.some((item) => item.type === "stale_task_evidence_mapping" && item.taskId === "android-validation:stale:evidence"));
    const partialEvidenceGate = run(["materials", "examples/android-native", "--json", "--task-evidence", partialEvidenceOut, "--fail-on-task-evidence-gaps"]);
    assert.equal(partialEvidenceGate.status, 2);
    const partialEvidenceGatePayload = JSON.parse(partialEvidenceGate.stdout);
    assert.equal(partialEvidenceGatePayload.androidValidationTaskEvidenceGate.openTaskIds.length, ANDROID_VALIDATION_ONE_TASK_GAP_COUNT);
    assert.equal(partialEvidenceGatePayload.androidValidationTaskEvidenceGate.missingTaskEvidenceIds.length, ANDROID_VALIDATION_TWO_TASK_GAP_COUNT);
    assert.deepEqual(partialEvidenceGatePayload.androidValidationTaskEvidenceGate.placeholderTaskIds, []);
    assert.equal(partialEvidenceGatePayload.androidValidationTaskEvidenceGate.blockedTaskIds.length, 1);
    assert.deepEqual(partialEvidenceGatePayload.androidValidationTaskEvidenceGate.staleTaskIds, ["android-validation:stale:evidence"]);

    const evidenceRowsOut = path.join(tempDir, "android-validation-tasks-with-evidence.jsonl");
    const evidenceRowsResult = run(["materials", "examples/android-native", "--format", "android-validation-tasks-jsonl", "--task-evidence", partialEvidenceOut, "--out", evidenceRowsOut]);
    assert.equal(evidenceRowsResult.status, 0, evidenceRowsResult.stderr);
    const evidenceRows = fs.readFileSync(evidenceRowsOut, "utf-8").trim().split(/\r?\n/).map((line) => JSON.parse(line));
    assert.ok(evidenceRows.some((row) => row.taskEvidenceReviewer === "qa-lead" && row.taskClosureReady === true && row.evidenceGateEnabled === false));
    assert.ok(evidenceRows.some((row) => row.taskEvidenceBlocked === true && row.evidenceReadinessType === "blocked_task_evidence"));
    assert.ok(evidenceRows.some((row) => row.evidenceReadinessType === "missing_task_evidence"));

    const partialReadinessOut = path.join(tempDir, "android-validation-task-readiness-partial.jsonl");
    const partialReadiness = run(["materials", "examples/android-native", "--format", "android-validation-task-readiness-jsonl", "--task-owners", partialOwnersOut, "--task-evidence", partialEvidenceOut, "--out", partialReadinessOut]);
    assert.equal(partialReadiness.status, 0, partialReadiness.stderr);
    const partialReadinessRows = fs.readFileSync(partialReadinessOut, "utf-8").trim().split(/\r?\n/).map((line) => JSON.parse(line));
    assert.ok(partialReadinessRows.some((row) => row.taskOwner === "migration-owner" && row.taskAssignmentReady === true && row.taskClosureReady === true && row.readyForReleaseReview === true && row.readinessState === "ready_for_release_review"));
    assert.ok(partialReadinessRows.some((row) => row.readinessState === "blocked" && row.blockingReasons.includes("blocked_task_evidence")));
    assert.ok(partialReadinessRows.some((row) => row.readinessState === "owner_and_evidence_gaps" && row.ownerReadinessType === "unassigned_task" && row.evidenceReadinessType === "missing_task_evidence"));

    const partialReadinessGate = run(["materials", "examples/android-native", "--json", "--task-owners", partialOwnersOut, "--task-evidence", partialEvidenceOut, "--fail-on-task-readiness-gaps"]);
    assert.equal(partialReadinessGate.status, 2);
    const partialReadinessGatePayload = JSON.parse(partialReadinessGate.stdout);
    assert.equal(partialReadinessGatePayload.androidValidationTaskReadinessGate.ok, false);
    assert.equal(partialReadinessGatePayload.androidValidationTaskReadinessGate.readyTaskCount, 1);
    assert.equal(partialReadinessGatePayload.androidValidationTaskReadinessGate.readyTaskIds.length, 1);
    assert.equal(partialReadinessGatePayload.androidValidationTaskReadinessGate.failedTaskCount, ANDROID_VALIDATION_ONE_TASK_GAP_COUNT);
    assert.equal(partialReadinessGatePayload.androidValidationTaskReadinessGate.blockedTaskCount, 1);
    assert.equal(partialReadinessGatePayload.androidValidationTaskReadinessGate.blockedTaskIds.length, 1);
    assert.equal(partialReadinessGatePayload.androidValidationTaskReadinessGate.ownerAndEvidenceGapTaskCount, ANDROID_VALIDATION_TWO_TASK_GAP_COUNT);
    assert.equal(partialReadinessGatePayload.androidValidationTaskReadinessGate.ownerAndEvidenceGapTaskIds.length, ANDROID_VALIDATION_TWO_TASK_GAP_COUNT);
    assert.equal(partialReadinessGatePayload.summary.androidValidationTaskReadinessGateFailedCount, ANDROID_VALIDATION_ONE_TASK_GAP_COUNT);

    const evidenceReadinessJsonlOut = path.join(tempDir, "android-validation-task-evidence-readiness.jsonl");
    const evidenceReadinessJsonl = run(["materials", "examples/android-native", "--format", "android-validation-task-evidence-readiness-jsonl", "--task-evidence", partialEvidenceOut, "--out", evidenceReadinessJsonlOut]);
    assert.equal(evidenceReadinessJsonl.status, 0, evidenceReadinessJsonl.stderr);
    assert.equal(evidenceReadinessJsonl.stdout, "");
    const evidenceReadinessRows = fs.readFileSync(evidenceReadinessJsonlOut, "utf-8").trim().split(/\r?\n/).map((line) => JSON.parse(line));
    assert.equal(evidenceReadinessRows.length, ANDROID_VALIDATION_TASK_COUNT);
    assert.ok(evidenceReadinessRows.every((row) => row.recordType === "android_validation_task_evidence_readiness_item" && row.schemaVersion === "android-validation-task-evidence-readiness.v1"));
    assert.ok(evidenceReadinessRows.every((row) => row.offline === true && row.authRequired === false && row.writeback === false));
    assert.ok(evidenceReadinessRows.some((row) => row.type === "blocked_task_evidence" && row.taskId === payload.androidValidationTasks[1].taskId && row.evidenceBlocked === true));
    assert.ok(evidenceReadinessRows.some((row) => row.type === "stale_task_evidence_mapping" && row.taskId === "android-validation:stale:evidence" && row.reviewer === "old-qa"));

    const evidenceReadinessCsvOut = path.join(tempDir, "android-validation-task-evidence-readiness.csv");
    const evidenceReadinessCsv = run(["materials", "examples/android-native", "--format", "android-validation-task-evidence-readiness-csv", "--task-evidence", partialEvidenceOut, "--out", evidenceReadinessCsvOut]);
    assert.equal(evidenceReadinessCsv.status, 0, evidenceReadinessCsv.stderr);
    assert.equal(evidenceReadinessCsv.stdout, "");
    const evidenceReadinessCsvContent = fs.readFileSync(evidenceReadinessCsvOut, "utf-8");
    assert.ok(evidenceReadinessCsvContent.startsWith("recordType,schemaVersion,generatedAt,tool,version,projectPath,taskEvidencePath,offline,authRequired,writeback,"));
    assert.match(evidenceReadinessCsvContent, /android_validation_task_evidence_readiness_item/);
    assert.match(evidenceReadinessCsvContent, /stale_task_evidence_mapping/);
    assert.match(evidenceReadinessCsvContent, /blocked_task_evidence/);

    const invalidEvidenceOut = path.join(tempDir, "invalid-android-validation-task-evidence.json");
    fs.writeFileSync(invalidEvidenceOut, JSON.stringify({ tasks: { invalid: { reviewer: "x", status: "late", evidenceRefs: "docs/nope.md:1" } } }), "utf-8");
    const invalidEvidence = run(["materials", "examples/android-native", "--json", "--task-evidence", invalidEvidenceOut]);
    assert.equal(invalidEvidence.status, 1);
    expectJsonError(invalidEvidence, "invalid_config", /invalid android validation task evidence/);

    const invalidOwnersOut = path.join(tempDir, "invalid-android-validation-task-owners.json");
    fs.writeFileSync(invalidOwnersOut, JSON.stringify({ tasks: { invalid: { owner: "x", status: "late" } } }), "utf-8");
    const invalidOwners = run(["materials", "examples/android-native", "--json", "--task-owners", invalidOwnersOut]);
    assert.equal(invalidOwners.status, 1);
    expectJsonError(invalidOwners, "invalid_config", /invalid android validation task owners/);

    const androidBundleOut = path.join(tempDir, "android-materials-handoff-bundle");
    const androidBundle = run(["materials", "examples/android-native", "--bundle-out", androidBundleOut]);
    assert.equal(androidBundle.status, 0, androidBundle.stderr);
    assert.equal(androidBundle.stdout, "");
    const androidBundleManifest = JSON.parse(fs.readFileSync(path.join(androidBundleOut, "materials-bundle-manifest.json"), "utf-8"));
    assert.equal(androidBundleManifest.summary.androidValidationTaskCount, ANDROID_VALIDATION_TASK_COUNT);
    assert.equal(androidBundleManifest.summary.androidValidationP0TaskCount, ANDROID_VALIDATION_P0_TASK_COUNT);
    assert.equal(androidBundleManifest.summary.flutterMigrationTaskCount, 0);
    assert.equal(androidBundleManifest.summary.reactNativeMigrationTaskCount, 0);
    assert.equal(androidBundleManifest.summary.devecoBuildLogOwnerWorkloadCount, 0);
    assert.equal(androidBundleManifest.summary.devecoBuildLogTaskEvidenceReadinessItemCount, 0);
    assert.equal(androidBundleManifest.summary.devecoBuildLogTaskReadinessReadyCount, 0);
    assert.equal(androidBundleManifest.summary.sdkOperationalChecklistCount, 3);
    assert.ok(androidBundleManifest.summary.sdkRuntimeSignalCount >= 25);
    assert.equal(androidBundleManifest.summary.sdkRuntimeValidationIssueCount, 0);
    assert.equal(androidBundleManifest.summary.sdkRuntimeValidationReadyCount, 3);
    assert.equal(androidBundleManifest.gates.androidValidationTaskOwner.enabled, false);
    assert.equal(androidBundleManifest.gates.devecoBuildLogTaskEvidence.enabled, false);
    assert.equal(androidBundleManifest.gates.devecoBuildLogTaskReadiness.enabled, false);
    assert.equal(androidBundleManifest.gates.androidValidationTaskEvidence.enabled, false);
    assert.equal(androidBundleManifest.gates.androidValidationTaskReadiness.enabled, false);
    assert.equal(androidBundleManifest.gates.androidValidationTaskReadiness.scope, "android_validation_task_release_readiness");
    assert.deepEqual(androidBundleManifest.gates.androidValidationTaskOwner.unassignedTaskIds, []);
    assert.deepEqual(androidBundleManifest.gates.androidValidationTaskOwner.placeholderTaskIds, []);
    assert.deepEqual(androidBundleManifest.gates.androidValidationTaskOwner.staleTaskIds, []);
    assert.deepEqual(androidBundleManifest.gates.androidValidationTaskEvidence.openTaskIds, []);
    assert.deepEqual(androidBundleManifest.gates.androidValidationTaskEvidence.missingTaskEvidenceIds, []);
    assert.deepEqual(androidBundleManifest.gates.androidValidationTaskEvidence.placeholderTaskIds, []);
    assert.deepEqual(androidBundleManifest.gates.androidValidationTaskEvidence.blockedTaskIds, []);
    assert.deepEqual(androidBundleManifest.gates.androidValidationTaskEvidence.staleTaskIds, []);
    assert.ok(androidBundleManifest.files.some((file) => file.fileName === "android-validation-tasks.jsonl" && file.recordCount === ANDROID_VALIDATION_TASK_COUNT));
    assert.ok(androidBundleManifest.files.some((file) => file.fileName === "android-validation-task-readiness.jsonl" && file.recordCount === ANDROID_VALIDATION_TASK_COUNT));
    assert.ok(androidBundleManifest.files.some((file) => file.fileName === "android-validation-task-owner-readiness.jsonl" && file.recordCount === 0));
    assert.ok(androidBundleManifest.files.some((file) => file.fileName === "android-validation-task-evidence-readiness.jsonl" && file.recordCount === 0));
    assert.ok(androidBundleManifest.files.some((file) => file.fileName === "flutter-migration-tasks.jsonl" && file.recordCount === 0));
    assert.ok(androidBundleManifest.files.some((file) => file.fileName === "flutter-migration-tasks.csv" && file.recordCount === 0));
    assert.ok(androidBundleManifest.files.some((file) => file.fileName === "react-native-migration-tasks.jsonl" && file.recordCount === 0));
    assert.ok(androidBundleManifest.files.some((file) => file.fileName === "deveco-build-log-tasks.jsonl" && file.recordCount === 0));
    assert.ok(androidBundleManifest.files.some((file) => file.fileName === "deveco-build-log-owner-workload.jsonl" && file.recordCount === 0));
    assert.ok(androidBundleManifest.files.some((file) => file.fileName === "deveco-build-log-task-owner-readiness.jsonl" && file.recordCount === 0));
    assert.ok(androidBundleManifest.files.some((file) => file.fileName === "deveco-build-log-task-evidence-readiness.jsonl" && file.recordCount === 0));
    assert.ok(androidBundleManifest.files.some((file) => file.fileName === "deveco-build-log-task-readiness.jsonl" && file.recordCount === 0));

    const markdown = run(["materials", "examples/android-native", "--format", "markdown", "--out", out]);
    assert.equal(markdown.status, 0, markdown.stderr);
    const content = fs.readFileSync(out, "utf-8");
    assert.match(content, /鸿蒙迁移材料清单/);
    assert.match(content, /权限说明模板/);
    assert.match(content, /第三方 SDK 清单/);
    assert.match(content, /支付\/IAP 接入检查清单/);
    assert.match(content, /IAP 购买闭环证据/);
    assert.match(content, /IAP 购买闭环缺口/);
    assert.match(content, /账号登录\/OAuth 迁移清单/);
    assert.match(content, /账号登录\/OAuth 闭环证据/);
    assert.match(content, /账号登录\/OAuth 闭环缺口/);
    assert.match(content, /Android 组件迁移清单/);
    assert.match(content, /Android 深链\/App Links 迁移清单/);
    assert.match(content, /WebView\/ArkWeb 迁移清单/);
    assert.match(content, /Android\/ArkTS 定位迁移清单/);
    assert.match(content, /定位闭环证据/);
    assert.match(content, /定位闭环缺口/);
    assert.match(content, /Android 分享\/系统 Intent 迁移清单/);
    assert.match(content, /分享\/系统 Intent 闭环证据/);
    assert.match(content, /分享\/系统 Intent 闭环缺口/);
    assert.match(content, /通知\/推送迁移清单/);
    assert.match(content, /Android Provider 数据边界清单/);
    assert.match(content, /Android 后台任务调度迁移清单/);
    assert.match(content, /后台任务调度闭环证据/);
    assert.match(content, /后台任务调度闭环缺口/);
    assert.match(content, /Android 存储\/文件迁移清单/);
    assert.match(content, /Android\/ArkTS 相机\/相册\/媒体选择迁移清单/);
    assert.match(content, /存储\/文件读写闭环证据/);
    assert.match(content, /相机\/相册\/媒体选择闭环证据/);
    assert.match(content, /相机\/相册\/媒体选择闭环缺口/);
    assert.match(content, /Android 蓝牙\/BLE\/NFC\/扫码设备能力迁移清单/);
    assert.match(content, /Android 生物认证\/Keystore\/加密存储迁移清单/);
    assert.match(content, /Android 闭环验证任务/);
    assert.match(content, /android-validation:iap:missing-purchase-closure-evidence/);
    assert.match(content, /需要专项复核：是/);
    assert.match(content, /迁移风险：external_entry/);
    assert.match(content, /迁移风险：background_component/);
    assert.match(content, /迁移风险：callback_component/);
    assert.match(content, /app\.example\.com/);
    assert.match(content, /androidnative:\/\/oauth\/callback/);
    assert.match(content, /迁移风险：verified_app_link/);
    assert.match(content, /迁移风险：custom_scheme_link/);
    assert.match(content, /addJavascriptInterface/);
    assert.match(content, /onShowFileChooser/);
    assert.match(content, /setDownloadListener/);
    assert.match(content, /迁移风险：jsbridge_surface/);
    assert.match(content, /迁移风险：file_upload/);
    assert.match(content, /迁移风险：file_download/);
    assert.match(content, /ACCESS_BACKGROUND_LOCATION/);
    assert.match(content, /requestLocationUpdates/);
    assert.match(content, /GeofencingClient/);
    assert.match(content, /迁移风险：background_location_permission/);
    assert.match(content, /迁移风险：continuous_location_tracking/);
    assert.match(content, /迁移风险：geofence_background_trigger/);
    assert.match(content, /Intent\.ACTION_SEND|android\.intent\.action\.SEND/);
    assert.match(content, /FileProvider/);
    assert.match(content, /EXTRA_STREAM/);
    assert.match(content, /image\/png/);
    assert.match(content, /迁移风险：inbound_share_target/);
    assert.match(content, /迁移风险：file_uri_share/);
    assert.match(content, /迁移风险：uri_permission_grant/);
    assert.match(content, /迁移风险：sharesheet_flow/);
    assert.match(content, /play-services-auth/);
    assert.match(content, /androidx\.credentials:credentials/);
    assert.match(content, /token\/session/);
    assert.match(content, /android\.permission\.ACCESS_FINE_LOCATION/);
    assert.match(content, /android\.permission\.POST_NOTIFICATIONS/);
    assert.match(content, /android\.permission\.READ_EXTERNAL_STORAGE/);
    assert.match(content, /android\.permission\.CAMERA/);
    assert.match(content, /android\.permission\.SCHEDULE_EXACT_ALARM/);
    assert.match(content, /PeriodicWorkRequest/);
    assert.match(content, /AlarmManager/);
    assert.match(content, /JobScheduler/);
    assert.match(content, /迁移风险：workmanager_persistent_work/);
    assert.match(content, /迁移风险：alarm_exact_while_idle/);
    assert.match(content, /迁移风险：jobscheduler_platform_job/);
    assert.match(content, /ActivityResultContracts\.PickVisualMedia/);
    assert.match(content, /CameraX/);
    assert.match(content, /ExifInterface/);
    assert.match(content, /androidx\.camera:camera-core/);
    assert.match(content, /迁移风险：android_photo_picker/);
    assert.match(content, /迁移风险：camerax_runtime/);
    assert.match(content, /android\.permission\.BLUETOOTH_SCAN/);
    assert.match(content, /android\.hardware\.bluetooth_le/);
    assert.match(content, /BluetoothLeScanner/);
    assert.match(content, /NfcAdapter/);
    assert.match(content, /BarcodeScanner/);
    assert.match(content, /com\.google\.mlkit:barcode-scanning/);
    assert.match(content, /迁移风险：bluetooth_runtime_permission/);
    assert.match(content, /迁移风险：ble_scan_runtime/);
    assert.match(content, /迁移风险：barcode_camera_runtime/);
    assert.match(content, /android\.permission\.USE_BIOMETRIC/);
    assert.match(content, /BiometricPrompt/);
    assert.match(content, /AndroidKeyStore/);
    assert.match(content, /EncryptedSharedPreferences/);
    assert.match(content, /androidx\.security:security-crypto/);
    assert.match(content, /迁移风险：biometric_prompt_auth/);
    assert.match(content, /迁移风险：android_keystore_access/);
    assert.match(content, /迁移风险：encrypted_local_storage/);
    assert.match(content, /com\.google\.firebase:firebase-messaging/);
    assert.match(content, /androidx\.documentfile:documentfile/);
    assert.match(content, /com\.example\.androidnative\.files/);
    assert.match(content, /迁移风险：uri_grant_boundary/);
    assert.match(content, /com\.alipay\.sdk:alipaysdk-android/);
    assert.match(content, /\.MainActivity/);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("materials flags SDK runtime validation gaps from local source evidence", () => {
  const tempDir = makeTempDir();
  try {
    const project = path.join(tempDir, "android-sdk-runtime-gap");
    copyDirSync(path.join(ROOT, "examples", "android-native"), project);
    const mainActivity = path.join(project, "app", "src", "main", "java", "com", "example", "androidnative", "MainActivity.java");
    const source = fs.readFileSync(mainActivity, "utf-8")
      .replace(/^\s*analytics\.setAnalyticsCollectionEnabled\(true\);\r?\n/m, "")
      .replace(/^\s*crashlytics\.setCrashlyticsCollectionEnabled\(true\);\r?\n/m, "")
      .replace(/^\s*MobileAds\.setRequestConfiguration\(requestConfiguration\);\r?\n/m, "");
    fs.writeFileSync(mainActivity, source, "utf-8");

    const json = run(["materials", project, "--json"]);
    assert.equal(json.status, 0, json.stderr);
    const payload = JSON.parse(json.stdout);
    assert.equal(payload.summary.sdkOperationalChecklistCount, 3);
    assert.equal(payload.summary.sdkRuntimeValidationIssueCount, 3);
    assert.equal(payload.summary.sdkRuntimeValidationReadyCount, 0);
    assert.equal(payload.summary.androidValidationTaskCount, ANDROID_VALIDATION_TASK_COUNT + 3);

    const analytics = payload.sdkOperationalChecklist.find((item) => item.kind === "analytics");
    assert.ok(analytics);
    assert.equal(analytics.runtimeValidationReview.ready, false);
    assert.deepEqual(analytics.runtimeValidationReview.missingSignals, ["analytics_collection_toggle"]);
    assert.ok(analytics.runtimeValidationReview.issues[0].action.includes("统计 SDK"));

    const crash = payload.sdkOperationalChecklist.find((item) => item.kind === "crash_reporting");
    assert.ok(crash);
    assert.equal(crash.runtimeValidationReview.ready, false);
    assert.deepEqual(crash.runtimeValidationReview.missingSignals, ["crash_collection_toggle"]);
    assert.ok(crash.runtimeValidationReview.issues[0].action.includes("崩溃诊断 SDK"));

    const ads = payload.sdkOperationalChecklist.find((item) => item.kind === "ads");
    assert.ok(ads);
    assert.equal(ads.runtimeValidationReview.ready, false);
    assert.deepEqual(ads.runtimeValidationReview.missingSignals, ["ads_request_configuration"]);
    assert.ok(ads.runtimeSignals.some((signal) => signal.signal === "ads_privacy_control"));
    assert.ok(!ads.runtimeSignals.some((signal) => signal.signal === "ads_request_configuration"));
    assert.ok(ads.runtimeValidationReview.issues[0].action.includes("广告 SDK"));

    const sdkRuntimeTasks = payload.androidValidationTasks.filter((item) => item.category === "sdk_runtime");
    assert.equal(sdkRuntimeTasks.length, 3);
    assert.ok(sdkRuntimeTasks.every((item) => item.priority === "P1" && item.ownerRole.includes("客户端负责人")));
    assert.ok(sdkRuntimeTasks.some((item) => item.targetName === "com.google.firebase:firebase-analytics:22.1.2" && item.requiredSignals.includes("analytics_collection_toggle")));
    assert.ok(sdkRuntimeTasks.some((item) => item.targetName === "com.google.firebase:firebase-crashlytics:19.2.1" && item.requiredSignals.includes("crash_collection_toggle")));
    assert.ok(sdkRuntimeTasks.some((item) => item.targetName === "com.google.android.gms:play-services-ads:23.5.0" && item.requiredSignals.includes("ads_request_configuration")));
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("rules command returns machine-readable rule list", () => {
  const result = run(["rules", "--json"]);
  assert.equal(result.status, 0, result.stderr);
  const payload = JSON.parse(result.stdout);
  assert.equal(new Set(SOURCE_REGISTRY.map((source) => source.id)).size, SOURCE_REGISTRY.length);
  SOURCE_REGISTRY.forEach((source) => {
    assert.ok(source.id);
    assert.ok(SOURCE_TYPES.has(source.type));
    assert.ok(source.title);
    assert.ok(source.url);
    assert.ok(source.use);
    assert.ok(["normative", "implementation", "field_report", "heuristic"].includes(source.evidenceStrength));
    assert.match(source.reviewedAt, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(Array.isArray(source.scope) && source.scope.length > 0);
    source.scope.forEach((scope) => assert.ok(SOURCE_SCOPES.has(scope), `invalid source scope: ${source.id} -> ${scope}`));
    if (source.productRefs) {
      assert.ok(Array.isArray(source.productRefs));
      source.productRefs.forEach((ref) => assert.ok(PRODUCT_REFS.has(ref), `invalid product ref: ${source.id} -> ${ref}`));
    }
  });
  assert.ok(payload.rules.some((rule) => rule.id === "webview.detected"));
  assert.ok(payload.rules.some((rule) => rule.id === "commercial.iap"));
  assert.ok(payload.rules.some((rule) => rule.id === "identity.account_auth_migration"));
  assert.ok(payload.rules.some((rule) => rule.id === "config.module_entry_consistency"));
  assert.ok(payload.rules.some((rule) => rule.id === "submission.privacy_material_incomplete"));
  assert.ok(payload.rules.some((rule) => rule.id === "config.resource_reference_missing"));
  assert.ok(payload.rules.some((rule) => rule.id === "dependency.sdk_matrix_risk"));
  assert.ok(payload.rules.some((rule) => rule.id === "dependency.version_reproducibility"));
  assert.ok(payload.rules.some((rule) => rule.id === "dependency.lockfile_coverage"));
  assert.ok(payload.rules.some((rule) => rule.id === "dependency.lockfile_consistency"));
  assert.ok(payload.rules.some((rule) => rule.id === "android.component_entrypoint_migration"));
  assert.ok(payload.rules.some((rule) => rule.id === "android.background_component_migration"));
  assert.ok(payload.rules.some((rule) => rule.id === "android.deep_link_validation_evidence"));
  assert.ok(payload.rules.some((rule) => rule.id === "android.webview_migration"));
  assert.ok(payload.rules.some((rule) => rule.id === "android.webview_validation_evidence"));
  assert.ok(payload.rules.some((rule) => rule.id === "arkts.webview_validation_evidence"));
  assert.ok(payload.rules.some((rule) => rule.id === "android.location_migration"));
  assert.ok(payload.rules.some((rule) => rule.id === "android.location_validation_evidence"));
  assert.ok(payload.rules.some((rule) => rule.id === "arkts.location_validation_evidence"));
  assert.ok(payload.rules.some((rule) => rule.id === "android.background_task_migration"));
  assert.ok(payload.rules.some((rule) => rule.id === "android.background_task_validation_evidence"));
  assert.ok(payload.rules.some((rule) => rule.id === "android.share_intent_migration"));
  assert.ok(payload.rules.some((rule) => rule.id === "android.share_intent_validation_evidence"));
  assert.ok(payload.rules.some((rule) => rule.id === "android.notification_push_migration"));
  assert.ok(payload.rules.some((rule) => rule.id === "android.notification_push_validation_evidence"));
  assert.ok(payload.rules.some((rule) => rule.id === "arkts.notification_push_validation_evidence"));
  assert.ok(payload.rules.some((rule) => rule.id === "android.provider_data_boundary_migration"));
  assert.ok(payload.rules.some((rule) => rule.id === "android.storage_file_migration"));
  assert.ok(payload.rules.some((rule) => rule.id === "android.storage_file_validation_evidence"));
  assert.ok(payload.rules.some((rule) => rule.id === "arkts.storage_file_validation_evidence"));
  assert.ok(payload.rules.some((rule) => rule.id === "arkts.media_picker_validation_evidence"));
  assert.ok(payload.rules.some((rule) => rule.id === "arkts.audio_microphone_validation_evidence"));
  assert.ok(payload.rules.some((rule) => rule.id === "arkts.network_request_validation_evidence"));
  assert.ok(payload.rules.some((rule) => rule.id === "arkts.iap_validation_evidence"));
  assert.ok(payload.rules.some((rule) => rule.id === "arkts.device_capability_validation_evidence"));
  assert.ok(payload.rules.some((rule) => rule.id === "deveco.structure_consistency"));
  assert.ok(payload.rules.some((rule) => rule.id === "stack.android"));
  assert.ok(payload.rules.some((rule) => rule.id === "android.manifest_sensitive_permissions"));
  assert.ok(payload.rules.some((rule) => rule.id === "react_native.native_bridge_inventory"));
  assert.ok(payload.rules.some((rule) => rule.id === "arkts.sensitive_api_usage"));
  assert.ok(payload.rules.some((rule) => rule.id === "arkts.permission_mapping_gap"));
  assert.ok(payload.rules.some((rule) => rule.id === "config.module_entry_files"));
  const sourceIds = new Set(SOURCE_REGISTRY.map((source) => source.id));
  payload.rules.forEach((rule) => {
    assert.ok(rule.sourceRefs.length > 0, `${rule.id} must include sourceRefs`);
    assert.equal(rule.sources.length, rule.sourceRefs.length);
    assert.deepEqual(rule.sourceSummary, expectedSourceSummary(rule.sources));
    rule.sourceRefs.forEach((sourceId) => assert.ok(sourceIds.has(sourceId), `missing source registry id: ${sourceId}`));
    rule.sources.forEach((source) => {
      assert.ok(source.id);
      assert.ok(source.type);
      assert.ok(source.title);
      assert.ok(source.url);
      assert.ok(source.use);
      assert.ok(source.evidenceStrength);
      assert.ok(source.reviewedAt);
      assert.ok(Array.isArray(source.scope) && source.scope.length > 0);
      assert.ok(Array.isArray(source.productRefs));
    });
  });
});

test("sources command lists registry usage and verify audits it offline", () => {
  const list = run(["sources", "--json"]);
  assert.equal(list.status, 0, list.stderr);
  const payload = JSON.parse(list.stdout);
  assert.equal(payload.sources.length, SOURCE_REGISTRY.length);
  assert.equal(payload.summary.totalSources, SOURCE_REGISTRY.length);
  assert.equal(payload.summary.byType.official, SOURCE_REGISTRY.filter((source) => source.type === "official").length);
  const sdkMatrix = payload.sources.find((source) => source.id === "internal.sdk_risk_matrix");
  assert.ok(sdkMatrix);
  assert.ok(sdkMatrix.ruleCount > 0);
  assert.ok(sdkMatrix.ruleIds.includes("dependency.sdk_matrix_risk"));
  assert.deepEqual(sdkMatrix.productRefs, []);
  const harmonyosIapKit = payload.sources.find((source) => source.id === "official.harmonyos_iap_kit");
  assert.ok(harmonyosIapKit);
  assert.ok(harmonyosIapKit.ruleIds.includes("arkts.iap_validation_evidence"));
  const flutterFlutter = payload.sources.find((source) => source.id === "repository.flutter_flutter");
  assert.ok(flutterFlutter);
  assert.ok(flutterFlutter.ruleIds.includes("stack.flutter"));
  assert.ok(flutterFlutter.ruleIds.includes("webview.detected"));
  const githubActions = payload.sources.find((source) => source.id === "official.github_actions");
  assert.ok(githubActions.productRefs.includes("ci.github_workflow"));
  assert.equal(githubActions.ruleCount, 0);
  assert.ok(Array.isArray(payload.summary.unreferencedSources));
  assert.deepEqual(payload.summary.unreferencedSources, []);

  const verify = run(["sources", "verify", "--json"]);
  assert.equal(verify.status, 0, verify.stderr);
  const audit = JSON.parse(verify.stdout);
  const rulesForCount = JSON.parse(run(["rules", "--json"]).stdout);
  assert.equal(audit.ok, true);
  assert.equal(audit.summary.failed, 0);
  assert.equal(audit.summary.totalSources, SOURCE_REGISTRY.length);
  assert.equal(audit.summary.totalRules, rulesForCount.rules.length);
  const checks = new Map(audit.checks.map((check) => [check.id, check]));
  assert.equal(checks.get("sources.unique_ids").status, "pass");
  assert.equal(checks.get("sources.schema").status, "pass");
  assert.equal(checks.get("rules.source_refs_present").status, "pass");
  assert.equal(checks.get("rules.source_refs_resolve").status, "pass");
  assert.equal(checks.get("sources.used_by_rules_or_products").status, "pass");
  assert.equal(audit.summary.warnings, 0);

  const coverage = run(["sources", "coverage", "--json"]);
  assert.equal(coverage.status, 0, coverage.stderr);
  const coveragePayload = JSON.parse(coverage.stdout);
  assert.equal(coveragePayload.summary.totalSources, SOURCE_REGISTRY.length);
  assert.equal(coveragePayload.summary.totalRules, rulesForCount.rules.length);
  assert.equal(coveragePayload.summary.fieldFeedbackSourceCount, SOURCE_REGISTRY.filter((source) => source.type === "community" || String(source.url || "").includes("/issues")).length);
  assert.ok(coveragePayload.fieldFeedbackSources.some((source) => source.id === "repository.flutter_flutter"));
  assert.ok(coveragePayload.fieldFeedbackSources.some((source) => source.id === "repository.openharmony_docs_permission_issue"));
  assert.ok(coveragePayload.fieldFeedbackSources.some((source) => source.id === "repository.openharmony_docs_app_icon_issue"));
  assert.ok(coveragePayload.fieldFeedbackSources.some((source) => source.id === "repository.flutter_flutter_hvigor_build_issue"));
  assert.ok(coveragePayload.fieldFeedbackSources.some((source) => source.id === "community.v2ex_cross_platform_harmony"));
  assert.ok(coveragePayload.fieldFeedbackSources.some((source) => source.id === "community.itying_android_push_permission"));
  assert.ok(coveragePayload.fieldFeedbackSources.some((source) => source.id === "community.itying_network_request_mobile"));
  assert.ok(coveragePayload.fieldFeedbackSources.some((source) => source.id === "community.itying_location_release_permission"));
  assert.ok(coveragePayload.fieldFeedbackSources.some((source) => source.id === "repository.openharmony_docs_fileio_permission_issue"));
  assert.ok(coveragePayload.fieldFeedbackSources.some((source) => source.id === "community.reddit_android_auth_credential_manager"));
  assert.ok(coveragePayload.fieldFeedbackSources.some((source) => source.id === "community.reddit_android_share_fileprovider"));
  assert.ok(coveragePayload.fieldFeedbackSources.some((source) => source.id === "community.reddit_android_webview_file_upload"));
  assert.ok(coveragePayload.fieldFeedbackSources.some((source) => source.id === "community.reddit_android_webview_jsbridge"));
  assert.ok(coveragePayload.fieldFeedbackSources.some((source) => source.id === "community.reddit_android_background_location"));
  assert.ok(coveragePayload.fieldFeedbackSources.some((source) => source.id === "community.reddit_android_background_scheduling"));
  assert.ok(coveragePayload.fieldFeedbackSources.some((source) => source.id === "community.csdn_oh_package_dependency_management"));
  assert.ok(coveragePayload.fieldFeedbackSources.some((source) => source.id === "community.itying_oh_package_lock_changes"));
  assert.ok(!coveragePayload.fieldFeedbackSources.some((source) => source.id === "repository.harmonyos_samples"));
  assert.equal(coveragePayload.summary.rulesWithoutOfficial, 0);
  assert.equal(coveragePayload.summary.rulesWithoutFieldFeedback, 0);
  assert.equal(coveragePayload.gaps.missingOfficial.length, 0);
  assert.equal(coveragePayload.gaps.missingFieldFeedback.length, 0);
  assert.equal(coveragePayload.gaps.exploratory.length, 0);
  assert.equal(coveragePayload.researchTasks.length, 0);
  assert.equal(coveragePayload.gate.ok, true);
  assert.deepEqual(coveragePayload.gate.failedChecks, []);
  assert.ok(coveragePayload.gate.checks.every((check) => check.status === "pass"));
  const coverageGate = run(["sources", "coverage", "--json", "--fail-on-gaps"]);
  assert.equal(coverageGate.status, 0, coverageGate.stderr);
  const gatePayload = JSON.parse(coverageGate.stdout);
  assert.equal(gatePayload.gate.ok, true);
  assert.ok(!coveragePayload.gaps.missingFieldFeedback.some((rule) => rule.id === "arkts.permission_mapping_gap"));
  assert.ok(!coveragePayload.gaps.missingFieldFeedback.some((rule) => rule.id === "stack.android"));
  assert.ok(!coveragePayload.gaps.missingFieldFeedback.some((rule) => rule.id === "android.manifest_sensitive_permissions"));
  assert.ok(!coveragePayload.gaps.missingFieldFeedback.some((rule) => rule.id === "android.component_entrypoint_migration"));
  assert.ok(!coveragePayload.gaps.missingFieldFeedback.some((rule) => rule.id === "android.background_component_migration"));
  assert.ok(!coveragePayload.gaps.missingFieldFeedback.some((rule) => rule.id === "android.deep_link_validation_evidence"));
  assert.ok(!coveragePayload.gaps.missingFieldFeedback.some((rule) => rule.id === "identity.account_auth_migration"));
  assert.ok(!coveragePayload.gaps.missingFieldFeedback.some((rule) => rule.id === "android.share_intent_migration"));
  assert.ok(!coveragePayload.gaps.missingFieldFeedback.some((rule) => rule.id === "android.webview_migration"));
  assert.ok(!coveragePayload.gaps.missingFieldFeedback.some((rule) => rule.id === "android.webview_validation_evidence"));
  assert.ok(!coveragePayload.gaps.missingFieldFeedback.some((rule) => rule.id === "arkts.webview_validation_evidence"));
  assert.ok(!coveragePayload.gaps.missingFieldFeedback.some((rule) => rule.id === "android.location_migration"));
  assert.ok(!coveragePayload.gaps.missingFieldFeedback.some((rule) => rule.id === "android.location_validation_evidence"));
  assert.ok(!coveragePayload.gaps.missingFieldFeedback.some((rule) => rule.id === "arkts.location_validation_evidence"));
  assert.ok(!coveragePayload.gaps.missingFieldFeedback.some((rule) => rule.id === "android.background_task_migration"));
  assert.ok(!coveragePayload.gaps.missingFieldFeedback.some((rule) => rule.id === "android.background_task_validation_evidence"));
  assert.ok(!coveragePayload.gaps.missingFieldFeedback.some((rule) => rule.id === "android.notification_push_migration"));
  assert.ok(!coveragePayload.gaps.missingFieldFeedback.some((rule) => rule.id === "android.notification_push_validation_evidence"));
  assert.ok(!coveragePayload.gaps.missingFieldFeedback.some((rule) => rule.id === "arkts.notification_push_validation_evidence"));
  assert.ok(!coveragePayload.gaps.missingFieldFeedback.some((rule) => rule.id === "android.provider_data_boundary_migration"));
  assert.ok(!coveragePayload.gaps.missingFieldFeedback.some((rule) => rule.id === "android.storage_file_migration"));
  assert.ok(!coveragePayload.gaps.missingFieldFeedback.some((rule) => rule.id === "android.storage_file_validation_evidence"));
  assert.ok(!coveragePayload.gaps.missingFieldFeedback.some((rule) => rule.id === "arkts.storage_file_validation_evidence"));
  assert.ok(!coveragePayload.gaps.missingFieldFeedback.some((rule) => rule.id === "arkts.audio_microphone_validation_evidence"));
  assert.ok(!coveragePayload.gaps.missingFieldFeedback.some((rule) => rule.id === "arkts.network_request_validation_evidence"));
  assert.ok(!coveragePayload.gaps.missingFieldFeedback.some((rule) => rule.id === "map.location"));
  assert.ok(!coveragePayload.gaps.missingFieldFeedback.some((rule) => rule.id === "file.access"));
  assert.ok(!coveragePayload.researchTasks.some((task) => task.priority === "P0"));
  assert.ok(!coveragePayload.researchTasks.some((task) => task.priority === "P1"));
  assert.ok(!coveragePayload.gaps.missingOfficial.some((rule) => rule.id === "dependency.sdk_matrix_risk"));
  assert.ok(Array.isArray(coveragePayload.researchTasks));
  const sdkResearchTask = coveragePayload.researchTasks.find((task) => task.ruleId === "dependency.sdk_matrix_risk");
  assert.equal(sdkResearchTask, undefined);
  const sdkRule = coveragePayload.rules.find((rule) => rule.id === "dependency.sdk_matrix_risk");
  assert.equal(sdkRule.hasOfficial, true);
  assert.equal(sdkRule.hasFieldFeedback, true);
  assert.equal(sdkRule.decisionGrade, "strong");
  assert.ok(sdkRule.sourceRefs.includes("official.harmonyos_sdk"));
  assert.ok(sdkRule.sourceRefs.includes("official.submit_app"));
  assert.ok(sdkRule.sourceRefs.includes("official.developer_testing"));
  assert.ok(sdkRule.sourceRefs.includes("official.huawei_iap"));
  assert.ok(sdkRule.sourceRefs.includes("official.android_play_billing"));
  assert.ok(sdkRule.sourceRefs.includes("official.firebase_analytics_android"));
  assert.ok(sdkRule.sourceRefs.includes("official.firebase_crashlytics_android"));
  assert.ok(sdkRule.sourceRefs.includes("official.google_mobile_ads_android"));
  assert.ok(sdkRule.sourceRefs.includes("official.android_ad_id"));
  assert.ok(sdkRule.sourceRefs.includes("official.android_workmanager"));
  assert.ok(sdkRule.sourceRefs.includes("official.mlkit_barcode_scanning"));
  assert.ok(sdkRule.sourceRefs.includes("official.huawei_scan_kit"));
  assert.ok(sdkRule.sourceRefs.includes("official.android_biometric_auth"));
  assert.ok(sdkRule.sourceRefs.includes("official.android_keystore"));
  assert.ok(sdkRule.sourceRefs.includes("official.androidx_security_crypto"));
  assert.ok(sdkRule.sourceRefs.includes("official.harmonyos_user_authentication"));
  assert.ok(sdkRule.sourceRefs.includes("official.harmonyos_huks"));
  assert.ok(sdkRule.sourceRefs.includes("internal.sdk_risk_matrix"));
  assert.ok(sdkRule.sourceRefs.includes("community.dcloud_uniapp"));
  assert.ok(sdkRule.sourceRefs.includes("community.reddit_android_background_scheduling"));
  assert.ok(sdkRule.sourceRefs.includes("community.reddit_android_ble_nfc_barcode"));
  assert.ok(sdkRule.sourceRefs.includes("community.reddit_android_keystore_biometric"));
  assert.ok(sdkRule.sourceRefs.includes("community.reddit_android_analytics_ads_crash"));
  const structureRule = coveragePayload.rules.find((rule) => rule.id === "project.harmony_structure");
  assert.equal(structureRule.hasFieldFeedback, true);
  assert.ok(structureRule.sourceRefs.includes("repository.openharmony_docs_app_icon_issue"));
  const versionRule = coveragePayload.rules.find((rule) => rule.id === "dependency.version_reproducibility");
  assert.equal(versionRule.hasFieldFeedback, true);
  assert.ok(versionRule.sourceRefs.includes("community.csdn_oh_package_dependency_management"));
  assert.ok(versionRule.sourceRefs.includes("community.itying_oh_package_lock_changes"));
  const lockfileRule = coveragePayload.rules.find((rule) => rule.id === "dependency.lockfile_coverage");
  assert.equal(lockfileRule.hasFieldFeedback, true);
  assert.ok(lockfileRule.sourceRefs.includes("community.itying_oh_package_lock_changes"));
  const lockfileConsistencyRule = coveragePayload.rules.find((rule) => rule.id === "dependency.lockfile_consistency");
  assert.equal(lockfileConsistencyRule.hasFieldFeedback, true);
  assert.ok(lockfileConsistencyRule.sourceRefs.includes("community.itying_oh_package_lock_changes"));
  const androidRule = coveragePayload.rules.find((rule) => rule.id === "android.manifest_sensitive_permissions");
  assert.equal(androidRule.hasOfficial, true);
  assert.equal(androidRule.hasFieldFeedback, true);
  assert.equal(androidRule.decisionGrade, "strong");
  assert.ok(androidRule.sourceRefs.includes("community.itying_android_push_permission"));
  const androidComponentRule = coveragePayload.rules.find((rule) => rule.id === "android.component_entrypoint_migration");
  assert.equal(androidComponentRule.hasOfficial, true);
  assert.equal(androidComponentRule.hasFieldFeedback, true);
  assert.equal(androidComponentRule.decisionGrade, "strong");
  assert.ok(androidComponentRule.sourceRefs.includes("official.android_manifest"));
  assert.ok(androidComponentRule.sourceRefs.includes("community.csdn_android_harmony_migration"));
  const androidBackgroundRule = coveragePayload.rules.find((rule) => rule.id === "android.background_component_migration");
  assert.equal(androidBackgroundRule.hasOfficial, true);
  assert.equal(androidBackgroundRule.hasFieldFeedback, true);
  assert.equal(androidBackgroundRule.decisionGrade, "strong");
  assert.ok(androidBackgroundRule.sourceRefs.includes("official.android_manifest"));
  assert.ok(androidBackgroundRule.sourceRefs.includes("community.itying_android_push_permission"));
  const androidDeepLinkValidationRule = coveragePayload.rules.find((rule) => rule.id === "android.deep_link_validation_evidence");
  assert.equal(androidDeepLinkValidationRule.hasOfficial, true);
  assert.equal(androidDeepLinkValidationRule.hasFieldFeedback, true);
  assert.equal(androidDeepLinkValidationRule.decisionGrade, "strong");
  assert.ok(androidDeepLinkValidationRule.sourceRefs.includes("official.android_app_links"));
  assert.ok(androidDeepLinkValidationRule.sourceRefs.includes("official.developer_testing"));
  assert.ok(androidDeepLinkValidationRule.sourceRefs.includes("community.reddit_android_app_links_production"));
  const androidNotificationRule = coveragePayload.rules.find((rule) => rule.id === "android.notification_push_migration");
  assert.equal(androidNotificationRule.hasOfficial, true);
  assert.equal(androidNotificationRule.hasFieldFeedback, true);
  assert.equal(androidNotificationRule.decisionGrade, "strong");
  assert.ok(androidNotificationRule.sourceRefs.includes("official.android_permissions"));
  assert.ok(androidNotificationRule.sourceRefs.includes("official.firebase_fcm_android_receive"));
  assert.ok(androidNotificationRule.sourceRefs.includes("internal.sdk_risk_matrix"));
  assert.ok(androidNotificationRule.sourceRefs.includes("community.itying_android_push_permission"));
  assert.ok(androidNotificationRule.sourceRefs.includes("community.reddit_android_fcm_notification_delivery"));
  const androidNotificationValidationRule = coveragePayload.rules.find((rule) => rule.id === "android.notification_push_validation_evidence");
  assert.equal(androidNotificationValidationRule.hasOfficial, true);
  assert.equal(androidNotificationValidationRule.hasFieldFeedback, true);
  assert.equal(androidNotificationValidationRule.decisionGrade, "strong");
  assert.ok(androidNotificationValidationRule.sourceRefs.includes("official.developer_testing"));
  assert.ok(androidNotificationValidationRule.sourceRefs.includes("official.firebase_fcm_android_receive"));
  assert.ok(androidNotificationValidationRule.sourceRefs.includes("internal.sdk_risk_matrix"));
  assert.ok(androidNotificationValidationRule.sourceRefs.includes("community.itying_android_push_permission"));
  assert.ok(androidNotificationValidationRule.sourceRefs.includes("community.reddit_android_fcm_notification_delivery"));
  const arktsNotificationValidationRule = coveragePayload.rules.find((rule) => rule.id === "arkts.notification_push_validation_evidence");
  assert.equal(arktsNotificationValidationRule.hasOfficial, true);
  assert.equal(arktsNotificationValidationRule.hasFieldFeedback, true);
  assert.equal(arktsNotificationValidationRule.decisionGrade, "strong");
  assert.ok(arktsNotificationValidationRule.sourceRefs.includes("official.harmonyos_sdk"));
  assert.ok(arktsNotificationValidationRule.sourceRefs.includes("official.developer_testing"));
  assert.ok(arktsNotificationValidationRule.sourceRefs.includes("official.submit_app"));
  assert.ok(arktsNotificationValidationRule.sourceRefs.includes("community.itying_android_push_permission"));
  const androidStorageValidationRule = coveragePayload.rules.find((rule) => rule.id === "android.storage_file_validation_evidence");
  assert.equal(androidStorageValidationRule.hasOfficial, true);
  assert.equal(androidStorageValidationRule.hasFieldFeedback, true);
  assert.equal(androidStorageValidationRule.decisionGrade, "strong");
  assert.ok(androidStorageValidationRule.sourceRefs.includes("official.android_permissions"));
  assert.ok(androidStorageValidationRule.sourceRefs.includes("repository.openharmony_docs_fileio_permission_issue"));
  assert.ok(androidStorageValidationRule.sourceRefs.includes("community.itying_flutter_image_picker_permission"));
  const arktsStorageValidationRule = coveragePayload.rules.find((rule) => rule.id === "arkts.storage_file_validation_evidence");
  assert.equal(arktsStorageValidationRule.hasOfficial, true);
  assert.equal(arktsStorageValidationRule.hasFieldFeedback, true);
  assert.equal(arktsStorageValidationRule.decisionGrade, "strong");
  assert.ok(arktsStorageValidationRule.sourceRefs.includes("official.harmonyos_sdk"));
  assert.ok(arktsStorageValidationRule.sourceRefs.includes("official.developer_testing"));
  assert.ok(arktsStorageValidationRule.sourceRefs.includes("official.submit_app"));
  assert.ok(arktsStorageValidationRule.sourceRefs.includes("repository.openharmony_docs_fileio_permission_issue"));
  assert.ok(arktsStorageValidationRule.sourceRefs.includes("community.itying_flutter_image_picker_permission"));
  const accountAuthRule = coveragePayload.rules.find((rule) => rule.id === "identity.account_auth_migration");
  assert.equal(accountAuthRule.hasOfficial, true);
  assert.equal(accountAuthRule.hasFieldFeedback, true);
  assert.equal(accountAuthRule.decisionGrade, "strong");
  assert.ok(accountAuthRule.sourceRefs.includes("official.android_credential_manager"));
  assert.ok(accountAuthRule.sourceRefs.includes("official.huawei_account_kit"));
  assert.ok(accountAuthRule.sourceRefs.includes("internal.sdk_risk_matrix"));
  assert.ok(accountAuthRule.sourceRefs.includes("community.reddit_android_auth_credential_manager"));
  const androidWebViewRule = coveragePayload.rules.find((rule) => rule.id === "android.webview_migration");
  assert.equal(androidWebViewRule.hasOfficial, true);
  assert.equal(androidWebViewRule.hasFieldFeedback, true);
  assert.equal(androidWebViewRule.decisionGrade, "strong");
  assert.ok(androidWebViewRule.sourceRefs.includes("official.android_webview"));
  assert.ok(androidWebViewRule.sourceRefs.includes("official.android_webchromeclient"));
  assert.ok(androidWebViewRule.sourceRefs.includes("official.harmonyos_arkweb"));
  assert.ok(androidWebViewRule.sourceRefs.includes("community.reddit_android_webview_file_upload"));
  const androidWebViewValidationRule = coveragePayload.rules.find((rule) => rule.id === "android.webview_validation_evidence");
  assert.equal(androidWebViewValidationRule.hasOfficial, true);
  assert.equal(androidWebViewValidationRule.hasFieldFeedback, true);
  assert.equal(androidWebViewValidationRule.decisionGrade, "strong");
  assert.ok(androidWebViewValidationRule.sourceRefs.includes("official.android_webview"));
  assert.ok(androidWebViewValidationRule.sourceRefs.includes("official.harmonyos_arkweb"));
  assert.ok(androidWebViewValidationRule.sourceRefs.includes("community.reddit_android_webview_jsbridge"));
  const arktsWebViewValidationRule = coveragePayload.rules.find((rule) => rule.id === "arkts.webview_validation_evidence");
  assert.equal(arktsWebViewValidationRule.hasOfficial, true);
  assert.equal(arktsWebViewValidationRule.hasFieldFeedback, true);
  assert.equal(arktsWebViewValidationRule.decisionGrade, "strong");
  assert.ok(arktsWebViewValidationRule.sourceRefs.includes("official.harmonyos_arkweb"));
  assert.ok(arktsWebViewValidationRule.sourceRefs.includes("official.developer_testing"));
  assert.ok(arktsWebViewValidationRule.sourceRefs.includes("official.submit_app"));
  assert.ok(arktsWebViewValidationRule.sourceRefs.includes("community.reddit_android_webview_jsbridge"));
  const arktsIapValidationRule = coveragePayload.rules.find((rule) => rule.id === "arkts.iap_validation_evidence");
  assert.equal(arktsIapValidationRule.hasOfficial, true);
  assert.equal(arktsIapValidationRule.hasFieldFeedback, true);
  assert.equal(arktsIapValidationRule.decisionGrade, "strong");
  assert.ok(arktsIapValidationRule.sourceRefs.includes("official.harmonyos_iap_kit"));
  assert.ok(arktsIapValidationRule.sourceRefs.includes("official.developer_testing"));
  assert.ok(arktsIapValidationRule.sourceRefs.includes("official.submit_app"));
  assert.ok(arktsIapValidationRule.sourceRefs.includes("community.v2ex_iap_account"));
  const androidLocationRule = coveragePayload.rules.find((rule) => rule.id === "android.location_migration");
  assert.equal(androidLocationRule.hasOfficial, true);
  assert.equal(androidLocationRule.hasFieldFeedback, true);
  assert.equal(androidLocationRule.decisionGrade, "strong");
  assert.ok(androidLocationRule.sourceRefs.includes("official.android_location_updates"));
  assert.ok(androidLocationRule.sourceRefs.includes("official.android_location_permissions"));
  assert.ok(androidLocationRule.sourceRefs.includes("official.huawei_location_kit"));
  assert.ok(androidLocationRule.sourceRefs.includes("community.reddit_android_background_location"));
  const androidLocationValidationRule = coveragePayload.rules.find((rule) => rule.id === "android.location_validation_evidence");
  assert.equal(androidLocationValidationRule.hasOfficial, true);
  assert.equal(androidLocationValidationRule.hasFieldFeedback, true);
  assert.equal(androidLocationValidationRule.decisionGrade, "strong");
  assert.ok(androidLocationValidationRule.sourceRefs.includes("official.android_location_updates"));
  assert.ok(androidLocationValidationRule.sourceRefs.includes("official.android_location_permissions"));
  assert.ok(androidLocationValidationRule.sourceRefs.includes("official.huawei_location_kit"));
  assert.ok(androidLocationValidationRule.sourceRefs.includes("official.developer_testing"));
  assert.ok(androidLocationValidationRule.sourceRefs.includes("community.reddit_android_background_location"));
  const arktsLocationValidationRule = coveragePayload.rules.find((rule) => rule.id === "arkts.location_validation_evidence");
  assert.equal(arktsLocationValidationRule.hasOfficial, true);
  assert.equal(arktsLocationValidationRule.hasFieldFeedback, true);
  assert.equal(arktsLocationValidationRule.decisionGrade, "strong");
  assert.ok(arktsLocationValidationRule.sourceRefs.includes("official.harmonyos_sdk"));
  assert.ok(arktsLocationValidationRule.sourceRefs.includes("official.huawei_location_kit"));
  assert.ok(arktsLocationValidationRule.sourceRefs.includes("official.developer_testing"));
  assert.ok(arktsLocationValidationRule.sourceRefs.includes("official.submit_app"));
  assert.ok(arktsLocationValidationRule.sourceRefs.includes("community.itying_location_release_permission"));
  assert.ok(arktsLocationValidationRule.sourceRefs.includes("community.reddit_android_background_location"));
  const androidBackgroundTaskRule = coveragePayload.rules.find((rule) => rule.id === "android.background_task_migration");
  assert.equal(androidBackgroundTaskRule.hasOfficial, true);
  assert.equal(androidBackgroundTaskRule.hasFieldFeedback, true);
  assert.equal(androidBackgroundTaskRule.decisionGrade, "strong");
  assert.ok(androidBackgroundTaskRule.sourceRefs.includes("official.android_background_tasks"));
  assert.ok(androidBackgroundTaskRule.sourceRefs.includes("official.android_workmanager"));
  assert.ok(androidBackgroundTaskRule.sourceRefs.includes("official.android_alarmmanager"));
  assert.ok(androidBackgroundTaskRule.sourceRefs.includes("official.android_jobscheduler"));
  assert.ok(androidBackgroundTaskRule.sourceRefs.includes("official.harmonyos_background_tasks"));
  assert.ok(androidBackgroundTaskRule.sourceRefs.includes("community.reddit_android_background_scheduling"));
  const androidBackgroundTaskValidationRule = coveragePayload.rules.find((rule) => rule.id === "android.background_task_validation_evidence");
  assert.equal(androidBackgroundTaskValidationRule.hasOfficial, true);
  assert.equal(androidBackgroundTaskValidationRule.hasFieldFeedback, true);
  assert.equal(androidBackgroundTaskValidationRule.decisionGrade, "strong");
  assert.ok(androidBackgroundTaskValidationRule.sourceRefs.includes("official.android_background_tasks"));
  assert.ok(androidBackgroundTaskValidationRule.sourceRefs.includes("official.android_workmanager"));
  assert.ok(androidBackgroundTaskValidationRule.sourceRefs.includes("official.android_alarmmanager"));
  assert.ok(androidBackgroundTaskValidationRule.sourceRefs.includes("official.android_jobscheduler"));
  assert.ok(androidBackgroundTaskValidationRule.sourceRefs.includes("official.harmonyos_background_tasks"));
  assert.ok(androidBackgroundTaskValidationRule.sourceRefs.includes("official.developer_testing"));
  assert.ok(androidBackgroundTaskValidationRule.sourceRefs.includes("community.reddit_android_background_scheduling"));
  const androidMediaRule = coveragePayload.rules.find((rule) => rule.id === "android.media_picker_migration");
  assert.equal(androidMediaRule.hasOfficial, true);
  assert.equal(androidMediaRule.hasFieldFeedback, true);
  assert.equal(androidMediaRule.decisionGrade, "strong");
  assert.ok(androidMediaRule.sourceRefs.includes("official.android_photo_picker"));
  assert.ok(androidMediaRule.sourceRefs.includes("official.android_camera_intents"));
  assert.ok(androidMediaRule.sourceRefs.includes("official.android_camerax"));
  assert.ok(androidMediaRule.sourceRefs.includes("official.harmonyos_camera_picker"));
  assert.ok(androidMediaRule.sourceRefs.includes("community.reddit_android_photo_picker"));
  const androidMediaValidationRule = coveragePayload.rules.find((rule) => rule.id === "android.media_picker_validation_evidence");
  assert.equal(androidMediaValidationRule.hasOfficial, true);
  assert.equal(androidMediaValidationRule.hasFieldFeedback, true);
  assert.equal(androidMediaValidationRule.decisionGrade, "strong");
  assert.ok(androidMediaValidationRule.sourceRefs.includes("official.android_photo_picker"));
  assert.ok(androidMediaValidationRule.sourceRefs.includes("official.android_camera_intents"));
  assert.ok(androidMediaValidationRule.sourceRefs.includes("official.android_camerax"));
  assert.ok(androidMediaValidationRule.sourceRefs.includes("official.harmonyos_camera_picker"));
  assert.ok(androidMediaValidationRule.sourceRefs.includes("community.reddit_android_photo_picker"));
  const arktsMediaValidationRule = coveragePayload.rules.find((rule) => rule.id === "arkts.media_picker_validation_evidence");
  assert.equal(arktsMediaValidationRule.hasOfficial, true);
  assert.equal(arktsMediaValidationRule.hasFieldFeedback, true);
  assert.equal(arktsMediaValidationRule.decisionGrade, "strong");
  assert.ok(arktsMediaValidationRule.sourceRefs.includes("official.harmonyos_camera_picker"));
  assert.ok(arktsMediaValidationRule.sourceRefs.includes("official.developer_testing"));
  assert.ok(arktsMediaValidationRule.sourceRefs.includes("official.submit_app"));
  assert.ok(arktsMediaValidationRule.sourceRefs.includes("community.itying_flutter_image_picker_permission"));
  assert.ok(arktsMediaValidationRule.sourceRefs.includes("community.reddit_android_photo_picker"));
  const arktsAudioMicrophoneValidationRule = coveragePayload.rules.find((rule) => rule.id === "arkts.audio_microphone_validation_evidence");
  assert.equal(arktsAudioMicrophoneValidationRule.hasOfficial, true);
  assert.equal(arktsAudioMicrophoneValidationRule.hasFieldFeedback, true);
  assert.equal(arktsAudioMicrophoneValidationRule.decisionGrade, "strong");
  assert.ok(arktsAudioMicrophoneValidationRule.sourceRefs.includes("official.harmonyos_sdk"));
  assert.ok(arktsAudioMicrophoneValidationRule.sourceRefs.includes("official.developer_testing"));
  assert.ok(arktsAudioMicrophoneValidationRule.sourceRefs.includes("official.submit_app"));
  assert.ok(arktsAudioMicrophoneValidationRule.sourceRefs.includes("community.itying_permission_install_failure"));
  assert.ok(arktsAudioMicrophoneValidationRule.sourceRefs.includes("repository.openharmony_docs_permission_issue"));
  const arktsNetworkRequestValidationRule = coveragePayload.rules.find((rule) => rule.id === "arkts.network_request_validation_evidence");
  assert.equal(arktsNetworkRequestValidationRule.hasOfficial, true);
  assert.equal(arktsNetworkRequestValidationRule.hasFieldFeedback, true);
  assert.equal(arktsNetworkRequestValidationRule.decisionGrade, "strong");
  assert.ok(arktsNetworkRequestValidationRule.sourceRefs.includes("official.harmonyos_http_request"));
  assert.ok(arktsNetworkRequestValidationRule.sourceRefs.includes("official.developer_testing"));
  assert.ok(arktsNetworkRequestValidationRule.sourceRefs.includes("official.submit_app"));
  assert.ok(arktsNetworkRequestValidationRule.sourceRefs.includes("community.itying_network_request_mobile"));
  assert.ok(arktsNetworkRequestValidationRule.sourceRefs.includes("repository.openharmony_docs_permission_issue"));
  const androidDeviceCapabilityRule = coveragePayload.rules.find((rule) => rule.id === "android.device_capability_migration");
  assert.equal(androidDeviceCapabilityRule.hasOfficial, true);
  assert.equal(androidDeviceCapabilityRule.hasFieldFeedback, true);
  assert.equal(androidDeviceCapabilityRule.decisionGrade, "strong");
  assert.ok(androidDeviceCapabilityRule.sourceRefs.includes("official.android_bluetooth_permissions"));
  assert.ok(androidDeviceCapabilityRule.sourceRefs.includes("official.android_ble_overview"));
  assert.ok(androidDeviceCapabilityRule.sourceRefs.includes("official.android_nfc"));
  assert.ok(androidDeviceCapabilityRule.sourceRefs.includes("official.mlkit_barcode_scanning"));
  assert.ok(androidDeviceCapabilityRule.sourceRefs.includes("official.harmonyos_bluetooth"));
  assert.ok(androidDeviceCapabilityRule.sourceRefs.includes("community.reddit_android_ble_nfc_barcode"));
  const androidDeviceCapabilityValidationRule = coveragePayload.rules.find((rule) => rule.id === "android.device_capability_validation_evidence");
  assert.equal(androidDeviceCapabilityValidationRule.hasOfficial, true);
  assert.equal(androidDeviceCapabilityValidationRule.hasFieldFeedback, true);
  assert.equal(androidDeviceCapabilityValidationRule.decisionGrade, "strong");
  assert.ok(androidDeviceCapabilityValidationRule.sourceRefs.includes("official.android_bluetooth_permissions"));
  assert.ok(androidDeviceCapabilityValidationRule.sourceRefs.includes("official.android_ble_overview"));
  assert.ok(androidDeviceCapabilityValidationRule.sourceRefs.includes("official.android_nfc"));
  assert.ok(androidDeviceCapabilityValidationRule.sourceRefs.includes("official.mlkit_barcode_scanning"));
  assert.ok(androidDeviceCapabilityValidationRule.sourceRefs.includes("official.harmonyos_bluetooth"));
  assert.ok(androidDeviceCapabilityValidationRule.sourceRefs.includes("community.reddit_android_ble_nfc_barcode"));
  const arktsDeviceCapabilityValidationRule = coveragePayload.rules.find((rule) => rule.id === "arkts.device_capability_validation_evidence");
  assert.equal(arktsDeviceCapabilityValidationRule.hasOfficial, true);
  assert.equal(arktsDeviceCapabilityValidationRule.hasFieldFeedback, true);
  assert.equal(arktsDeviceCapabilityValidationRule.decisionGrade, "strong");
  assert.ok(arktsDeviceCapabilityValidationRule.sourceRefs.includes("official.harmonyos_sdk"));
  assert.ok(arktsDeviceCapabilityValidationRule.sourceRefs.includes("official.harmonyos_bluetooth"));
  assert.ok(arktsDeviceCapabilityValidationRule.sourceRefs.includes("official.huawei_scan_kit"));
  assert.ok(arktsDeviceCapabilityValidationRule.sourceRefs.includes("official.developer_testing"));
  assert.ok(arktsDeviceCapabilityValidationRule.sourceRefs.includes("official.submit_app"));
  assert.ok(arktsDeviceCapabilityValidationRule.sourceRefs.includes("repository.openharmony_bluetooth_ble_connection_issue"));
  assert.ok(arktsDeviceCapabilityValidationRule.sourceRefs.includes("community.reddit_android_ble_nfc_barcode"));
  const androidSecurityRule = coveragePayload.rules.find((rule) => rule.id === "android.security_auth_storage_migration");
  assert.equal(androidSecurityRule.hasOfficial, true);
  assert.equal(androidSecurityRule.hasFieldFeedback, true);
  assert.equal(androidSecurityRule.decisionGrade, "strong");
  assert.ok(androidSecurityRule.sourceRefs.includes("official.android_biometric_auth"));
  assert.ok(androidSecurityRule.sourceRefs.includes("official.android_keystore"));
  assert.ok(androidSecurityRule.sourceRefs.includes("official.androidx_security_crypto"));
  assert.ok(androidSecurityRule.sourceRefs.includes("official.harmonyos_user_authentication"));
  assert.ok(androidSecurityRule.sourceRefs.includes("official.harmonyos_huks"));
  assert.ok(androidSecurityRule.sourceRefs.includes("community.reddit_android_keystore_biometric"));
  const androidSecurityValidationRule = coveragePayload.rules.find((rule) => rule.id === "android.security_auth_validation_evidence");
  assert.equal(androidSecurityValidationRule.hasOfficial, true);
  assert.equal(androidSecurityValidationRule.hasFieldFeedback, true);
  assert.equal(androidSecurityValidationRule.decisionGrade, "strong");
  assert.ok(androidSecurityValidationRule.sourceRefs.includes("official.android_biometric_auth"));
  assert.ok(androidSecurityValidationRule.sourceRefs.includes("official.android_keystore"));
  assert.ok(androidSecurityValidationRule.sourceRefs.includes("official.androidx_security_crypto"));
  assert.ok(androidSecurityValidationRule.sourceRefs.includes("official.harmonyos_user_authentication"));
  assert.ok(androidSecurityValidationRule.sourceRefs.includes("official.harmonyos_huks"));
  assert.ok(androidSecurityValidationRule.sourceRefs.includes("community.reddit_android_keystore_biometric"));
  const androidShareRule = coveragePayload.rules.find((rule) => rule.id === "android.share_intent_migration");
  assert.equal(androidShareRule.hasOfficial, true);
  assert.equal(androidShareRule.hasFieldFeedback, true);
  assert.equal(androidShareRule.decisionGrade, "strong");
  assert.ok(androidShareRule.sourceRefs.includes("official.android_sharing"));
  assert.ok(androidShareRule.sourceRefs.includes("official.android_common_intents"));
  assert.ok(androidShareRule.sourceRefs.includes("official.huawei_share_kit"));
  assert.ok(androidShareRule.sourceRefs.includes("community.reddit_android_share_fileprovider"));
  const androidShareValidationRule = coveragePayload.rules.find((rule) => rule.id === "android.share_intent_validation_evidence");
  assert.equal(androidShareValidationRule.hasOfficial, true);
  assert.equal(androidShareValidationRule.hasFieldFeedback, true);
  assert.equal(androidShareValidationRule.decisionGrade, "strong");
  assert.ok(androidShareValidationRule.sourceRefs.includes("official.android_sharing"));
  assert.ok(androidShareValidationRule.sourceRefs.includes("official.android_common_intents"));
  assert.ok(androidShareValidationRule.sourceRefs.includes("official.huawei_share_kit"));
  assert.ok(androidShareValidationRule.sourceRefs.includes("repository.openharmony_docs_fileio_permission_issue"));
  assert.ok(androidShareValidationRule.sourceRefs.includes("community.reddit_android_share_fileprovider"));
  const androidProviderRule = coveragePayload.rules.find((rule) => rule.id === "android.provider_data_boundary_migration");
  assert.equal(androidProviderRule.hasOfficial, true);
  assert.equal(androidProviderRule.hasFieldFeedback, true);
  assert.equal(androidProviderRule.decisionGrade, "strong");
  assert.ok(androidProviderRule.sourceRefs.includes("official.android_manifest"));
  assert.ok(androidProviderRule.sourceRefs.includes("community.csdn_android_harmony_migration"));
  assert.ok(androidProviderRule.sourceRefs.includes("repository.openharmony_docs_fileio_permission_issue"));
  const androidStorageRule = coveragePayload.rules.find((rule) => rule.id === "android.storage_file_migration");
  assert.equal(androidStorageRule.hasOfficial, true);
  assert.equal(androidStorageRule.hasFieldFeedback, true);
  assert.equal(androidStorageRule.decisionGrade, "strong");
  assert.ok(androidStorageRule.sourceRefs.includes("official.android_permissions"));
  assert.ok(androidStorageRule.sourceRefs.includes("internal.sdk_risk_matrix"));
  assert.ok(androidStorageRule.sourceRefs.includes("repository.openharmony_docs_fileio_permission_issue"));
  const locationRule = coveragePayload.rules.find((rule) => rule.id === "map.location");
  assert.equal(locationRule.hasFieldFeedback, true);
  assert.ok(locationRule.sourceRefs.includes("community.itying_location_release_permission"));
  const fileRule = coveragePayload.rules.find((rule) => rule.id === "file.access");
  assert.equal(fileRule.hasFieldFeedback, true);
  assert.ok(fileRule.sourceRefs.includes("repository.openharmony_docs_fileio_permission_issue"));
  const arktsRule = coveragePayload.rules.find((rule) => rule.id === "arkts.permission_mapping_gap");
  assert.equal(arktsRule.hasOfficial, true);
  assert.equal(arktsRule.hasFieldFeedback, true);
  assert.equal(arktsRule.decisionGrade, "strong");
  assert.ok(arktsRule.sourceRefs.includes("repository.openharmony_docs_permission_issue"));
  const flutterRule = coveragePayload.rules.find((rule) => rule.id === "stack.flutter");
  assert.equal(flutterRule.hasOfficial, true);
  assert.equal(flutterRule.hasFieldFeedback, true);
  assert.equal(flutterRule.decisionGrade, "strong");
  assert.ok(flutterRule.sourceRefs.includes("repository.flutter_flutter"));

  const tempDir = makeTempDir();
  try {
    const out = path.join(tempDir, "source-coverage.md");
    const markdown = run(["sources", "coverage", "--format", "markdown", "--out", out]);
    assert.equal(markdown.status, 0, markdown.stderr);
    assert.equal(markdown.stdout, "");
    const content = fs.readFileSync(out, "utf-8");
    assert.match(content, /来源证据覆盖报告/);
    assert.match(content, /真实反馈来源/);
    assert.match(content, /规则证据缺口/);
    assert.match(content, /证据门禁/);
    assert.match(content, /下一步调研任务/);
    assert.match(content, /规则覆盖明细/);
    assert.match(content, /repository\.flutter_flutter/);
    assert.match(content, /repository\.openharmony_docs_permission_issue/);
    assert.match(content, /community\.itying_android_push_permission/);
    assert.match(content, /community\.itying_network_request_mobile/);
    assert.match(content, /community\.itying_location_release_permission/);
    assert.match(content, /repository\.openharmony_docs_fileio_permission_issue/);
    assert.match(content, /community\.reddit_android_webview_file_upload/);
    assert.match(content, /community\.reddit_android_webview_jsbridge/);
    assert.match(content, /community\.reddit_android_background_location/);
    assert.match(content, /community\.csdn_oh_package_dependency_management/);
    assert.match(content, /community\.itying_oh_package_lock_changes/);
    assert.doesNotMatch(content, /P0 research\./);
    assert.doesNotMatch(content, /research\.dependency_sdk_matrix_risk/);
    assert.doesNotMatch(content, /P1 research\./);
    assert.doesNotMatch(content, /P2 research\./);
    assert.match(content, /暂无调研任务。/);
    assert.match(content, /缺少真实反馈佐证/);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }

  const unknown = run(["sources", "network", "--json"]);
  assert.equal(unknown.status, 1);
  expectJsonError(unknown, "unknown_command", /unknown sources subcommand: network/);
});

test("source coverage gate fails when evidence gaps remain", () => {
  const gate = sourceCoverageGate({
    gaps: {
      missingOfficial: [{ id: "example.missing_official" }],
      missingFieldFeedback: [{ id: "example.missing_feedback" }],
      exploratory: [{ id: "example.exploratory" }]
    },
    researchTasks: [{ taskId: "research.example" }]
  });
  assert.equal(gate.ok, false);
  assert.deepEqual(gate.failedChecks, [
    "coverage.missing_official",
    "coverage.missing_field_feedback",
    "coverage.exploratory",
    "coverage.research_tasks"
  ]);
});

test("explain command returns detailed rule metadata and rejects unknown rules", () => {
  const result = run(["explain", "dependency.sdk_matrix_risk", "--json"]);
  assert.equal(result.status, 0, result.stderr);
  const payload = JSON.parse(result.stdout);
  assert.equal(payload.rule.id, "dependency.sdk_matrix_risk");
  assert.equal(payload.rule.properties.source, "sdk-risk-matrix");
  assert.ok(payload.rule.sourceRefs.includes("internal.sdk_risk_matrix"));
  assert.ok(payload.rule.sourceRefs.includes("official.harmonyos_sdk"));
  assert.ok(payload.rule.sourceRefs.includes("official.submit_app"));
  assert.ok(payload.rule.sourceRefs.includes("official.developer_testing"));
  assert.ok(payload.rule.sources.some((source) => source.id === "internal.sdk_risk_matrix" && source.type === "internal"));
  assert.ok(payload.rule.sources.some((source) => source.id === "official.harmonyos_sdk" && source.type === "official"));
  assert.deepEqual(payload.rule.sourceSummary, expectedSourceSummary(payload.rule.sources));
  assert.equal(payload.rule.sourceSummary.hasOfficial, true);
  assert.equal(payload.rule.sourceSummary.hasFieldFeedback, true);
  assert.equal(payload.rule.sourceSummary.decisionGrade, "strong");
  assert.ok(payload.rule.reason);
  assert.ok(payload.rule.recommendation);
  assert.equal(payload.rule.remediation.owner, "迁移负责人 + 对应业务负责人");
  assert.ok(payload.rule.remediation.checklist.some((item) => item.includes("SDK 风险矩阵")));
  assert.equal(payload.rule.impact.migration, true);

  const permission = run(["explain", "arkts.permission_mapping_gap", "--json"]);
  assert.equal(permission.status, 0, permission.stderr);
  const permissionPayload = JSON.parse(permission.stdout);
  assert.equal(permissionPayload.rule.remediation.owner, "迁移负责人 + 上架/合规负责人");
  assert.equal(permissionPayload.rule.hasCustomEvidence, true);
  assert.ok(permissionPayload.rule.sourceRefs.includes("official.module_config"));
  assert.ok(permissionPayload.rule.sourceRefs.includes("official.submit_app"));
  assert.ok(permissionPayload.rule.sourceRefs.includes("repository.openharmony_docs_permission_issue"));
  assert.ok(permissionPayload.rule.sourceRefs.includes("community.itying_permission_install_failure"));
  assert.equal(permissionPayload.rule.sourceSummary.hasFieldFeedback, true);
  assert.equal(permissionPayload.rule.sourceSummary.decisionGrade, "strong");

  const arktsNotification = run(["explain", "arkts.notification_push_validation_evidence", "--json"]);
  assert.equal(arktsNotification.status, 0, arktsNotification.stderr);
  const arktsNotificationPayload = JSON.parse(arktsNotification.stdout);
  assert.equal(arktsNotificationPayload.rule.remediation.owner, "鸿蒙客户端负责人 + 测试负责人 + 上架/合规负责人");
  assert.equal(arktsNotificationPayload.rule.properties.sourceLanguage, "arkts");
  assert.equal(arktsNotificationPayload.rule.hasCustomEvidence, true);
  assert.ok(arktsNotificationPayload.rule.sourceRefs.includes("official.harmonyos_sdk"));
  assert.ok(arktsNotificationPayload.rule.sourceRefs.includes("official.developer_testing"));
  assert.ok(arktsNotificationPayload.rule.sourceRefs.includes("official.submit_app"));
  assert.ok(arktsNotificationPayload.rule.sourceRefs.includes("community.itying_android_push_permission"));
  assert.equal(arktsNotificationPayload.rule.sourceSummary.hasFieldFeedback, true);
  assert.equal(arktsNotificationPayload.rule.sourceSummary.decisionGrade, "strong");

  const arktsWebView = run(["explain", "arkts.webview_validation_evidence", "--json"]);
  assert.equal(arktsWebView.status, 0, arktsWebView.stderr);
  const arktsWebViewPayload = JSON.parse(arktsWebView.stdout);
  assert.equal(arktsWebViewPayload.rule.remediation.owner, "鸿蒙 Web 容器负责人 + 安全负责人 + 测试负责人");
  assert.equal(arktsWebViewPayload.rule.properties.sourceLanguage, "arkts");
  assert.equal(arktsWebViewPayload.rule.hasCustomEvidence, true);
  assert.ok(arktsWebViewPayload.rule.sourceRefs.includes("official.harmonyos_arkweb"));
  assert.ok(arktsWebViewPayload.rule.sourceRefs.includes("official.developer_testing"));
  assert.ok(arktsWebViewPayload.rule.sourceRefs.includes("official.submit_app"));
  assert.ok(arktsWebViewPayload.rule.sourceRefs.includes("community.reddit_android_webview_jsbridge"));
  assert.equal(arktsWebViewPayload.rule.sourceSummary.hasFieldFeedback, true);
  assert.equal(arktsWebViewPayload.rule.sourceSummary.decisionGrade, "strong");

  const arktsStorageFile = run(["explain", "arkts.storage_file_validation_evidence", "--json"]);
  assert.equal(arktsStorageFile.status, 0, arktsStorageFile.stderr);
  const arktsStorageFilePayload = JSON.parse(arktsStorageFile.stdout);
  assert.equal(arktsStorageFilePayload.rule.remediation.owner, "鸿蒙文件/媒体能力负责人 + 数据/隐私负责人 + 测试负责人");
  assert.equal(arktsStorageFilePayload.rule.properties.sourceLanguage, "arkts");
  assert.equal(arktsStorageFilePayload.rule.properties.check, "storage_file_read_write_closure_evidence");
  assert.equal(arktsStorageFilePayload.rule.hasCustomEvidence, true);
  assert.ok(arktsStorageFilePayload.rule.sourceRefs.includes("official.harmonyos_sdk"));
  assert.ok(arktsStorageFilePayload.rule.sourceRefs.includes("official.developer_testing"));
  assert.ok(arktsStorageFilePayload.rule.sourceRefs.includes("official.submit_app"));
  assert.ok(arktsStorageFilePayload.rule.sourceRefs.includes("repository.openharmony_docs_fileio_permission_issue"));
  assert.ok(arktsStorageFilePayload.rule.sourceRefs.includes("community.itying_flutter_image_picker_permission"));
  assert.equal(arktsStorageFilePayload.rule.sourceSummary.hasFieldFeedback, true);
  assert.equal(arktsStorageFilePayload.rule.sourceSummary.decisionGrade, "strong");

  const arktsMediaPicker = run(["explain", "arkts.media_picker_validation_evidence", "--json"]);
  assert.equal(arktsMediaPicker.status, 0, arktsMediaPicker.stderr);
  const arktsMediaPickerPayload = JSON.parse(arktsMediaPicker.stdout);
  assert.equal(arktsMediaPickerPayload.rule.remediation.owner, "鸿蒙相机/媒体负责人 + 客户端负责人 + 测试负责人 + 上架/合规负责人");
  assert.equal(arktsMediaPickerPayload.rule.properties.sourceLanguage, "arkts");
  assert.equal(arktsMediaPickerPayload.rule.properties.check, "media_picker_closure_evidence");
  assert.equal(arktsMediaPickerPayload.rule.hasCustomEvidence, true);
  assert.ok(arktsMediaPickerPayload.rule.sourceRefs.includes("official.harmonyos_camera_picker"));
  assert.ok(arktsMediaPickerPayload.rule.sourceRefs.includes("official.developer_testing"));
  assert.ok(arktsMediaPickerPayload.rule.sourceRefs.includes("official.submit_app"));
  assert.ok(arktsMediaPickerPayload.rule.sourceRefs.includes("community.itying_flutter_image_picker_permission"));
  assert.ok(arktsMediaPickerPayload.rule.sourceRefs.includes("community.reddit_android_photo_picker"));
  assert.equal(arktsMediaPickerPayload.rule.sourceSummary.hasFieldFeedback, true);
  assert.equal(arktsMediaPickerPayload.rule.sourceSummary.decisionGrade, "strong");

  const arktsAudioMicrophone = run(["explain", "arkts.audio_microphone_validation_evidence", "--json"]);
  assert.equal(arktsAudioMicrophone.status, 0, arktsAudioMicrophone.stderr);
  const arktsAudioMicrophonePayload = JSON.parse(arktsAudioMicrophone.stdout);
  assert.equal(arktsAudioMicrophonePayload.rule.remediation.owner, "鸿蒙音频能力负责人 + 客户端负责人 + 测试负责人 + 上架/合规负责人");
  assert.equal(arktsAudioMicrophonePayload.rule.properties.sourceLanguage, "arkts");
  assert.equal(arktsAudioMicrophonePayload.rule.properties.check, "audio_microphone_closure_evidence");
  assert.equal(arktsAudioMicrophonePayload.rule.hasCustomEvidence, true);
  assert.ok(arktsAudioMicrophonePayload.rule.sourceRefs.includes("official.harmonyos_sdk"));
  assert.ok(arktsAudioMicrophonePayload.rule.sourceRefs.includes("official.developer_testing"));
  assert.ok(arktsAudioMicrophonePayload.rule.sourceRefs.includes("official.submit_app"));
  assert.ok(arktsAudioMicrophonePayload.rule.sourceRefs.includes("community.itying_permission_install_failure"));
  assert.ok(arktsAudioMicrophonePayload.rule.sourceRefs.includes("repository.openharmony_docs_permission_issue"));
  assert.equal(arktsAudioMicrophonePayload.rule.sourceSummary.hasFieldFeedback, true);
  assert.equal(arktsAudioMicrophonePayload.rule.sourceSummary.decisionGrade, "strong");

  const arktsNetworkRequest = run(["explain", "arkts.network_request_validation_evidence", "--json"]);
  assert.equal(arktsNetworkRequest.status, 0, arktsNetworkRequest.stderr);
  const arktsNetworkRequestPayload = JSON.parse(arktsNetworkRequest.stdout);
  assert.equal(arktsNetworkRequestPayload.rule.remediation.owner, "鸿蒙网络/API 负责人 + 服务端负责人 + 测试负责人 + 上架/合规负责人");
  assert.equal(arktsNetworkRequestPayload.rule.properties.sourceLanguage, "arkts");
  assert.equal(arktsNetworkRequestPayload.rule.properties.check, "network_request_closure_evidence");
  assert.equal(arktsNetworkRequestPayload.rule.hasCustomEvidence, true);
  assert.ok(arktsNetworkRequestPayload.rule.sourceRefs.includes("official.harmonyos_http_request"));
  assert.ok(arktsNetworkRequestPayload.rule.sourceRefs.includes("official.developer_testing"));
  assert.ok(arktsNetworkRequestPayload.rule.sourceRefs.includes("official.submit_app"));
  assert.ok(arktsNetworkRequestPayload.rule.sourceRefs.includes("community.itying_network_request_mobile"));
  assert.ok(arktsNetworkRequestPayload.rule.sourceRefs.includes("repository.openharmony_docs_permission_issue"));
  assert.equal(arktsNetworkRequestPayload.rule.sourceSummary.hasFieldFeedback, true);
  assert.equal(arktsNetworkRequestPayload.rule.sourceSummary.decisionGrade, "strong");

  const arktsIap = run(["explain", "arkts.iap_validation_evidence", "--json"]);
  assert.equal(arktsIap.status, 0, arktsIap.stderr);
  const arktsIapPayload = JSON.parse(arktsIap.stdout);
  assert.equal(arktsIapPayload.rule.remediation.owner, "商业化负责人 + 服务端负责人 + QA");
  assert.equal(arktsIapPayload.rule.properties.sourceLanguage, "arkts");
  assert.equal(arktsIapPayload.rule.properties.check, "arkts_iap_purchase_closure_evidence");
  assert.equal(arktsIapPayload.rule.hasCustomEvidence, true);
  assert.ok(arktsIapPayload.rule.sourceRefs.includes("official.harmonyos_iap_kit"));
  assert.ok(arktsIapPayload.rule.sourceRefs.includes("official.developer_testing"));
  assert.ok(arktsIapPayload.rule.sourceRefs.includes("official.submit_app"));
  assert.ok(arktsIapPayload.rule.sourceRefs.includes("community.v2ex_iap_account"));
  assert.equal(arktsIapPayload.rule.sourceSummary.hasFieldFeedback, true);
  assert.equal(arktsIapPayload.rule.sourceSummary.decisionGrade, "strong");

  const arktsDeviceCapability = run(["explain", "arkts.device_capability_validation_evidence", "--json"]);
  assert.equal(arktsDeviceCapability.status, 0, arktsDeviceCapability.stderr);
  const arktsDeviceCapabilityPayload = JSON.parse(arktsDeviceCapability.stdout);
  assert.equal(arktsDeviceCapabilityPayload.rule.remediation.owner, "鸿蒙设备能力负责人 + 外设/测试负责人 + 上架/合规负责人");
  assert.equal(arktsDeviceCapabilityPayload.rule.properties.sourceLanguage, "arkts");
  assert.equal(arktsDeviceCapabilityPayload.rule.properties.check, "device_capability_closure_evidence");
  assert.equal(arktsDeviceCapabilityPayload.rule.hasCustomEvidence, true);
  assert.ok(arktsDeviceCapabilityPayload.rule.sourceRefs.includes("official.harmonyos_sdk"));
  assert.ok(arktsDeviceCapabilityPayload.rule.sourceRefs.includes("official.harmonyos_bluetooth"));
  assert.ok(arktsDeviceCapabilityPayload.rule.sourceRefs.includes("official.huawei_scan_kit"));
  assert.ok(arktsDeviceCapabilityPayload.rule.sourceRefs.includes("official.developer_testing"));
  assert.ok(arktsDeviceCapabilityPayload.rule.sourceRefs.includes("official.submit_app"));
  assert.ok(arktsDeviceCapabilityPayload.rule.sourceRefs.includes("repository.openharmony_bluetooth_ble_connection_issue"));
  assert.ok(arktsDeviceCapabilityPayload.rule.sourceRefs.includes("community.reddit_android_ble_nfc_barcode"));
  assert.equal(arktsDeviceCapabilityPayload.rule.sourceSummary.hasFieldFeedback, true);
  assert.equal(arktsDeviceCapabilityPayload.rule.sourceSummary.decisionGrade, "strong");

  const arktsLocation = run(["explain", "arkts.location_validation_evidence", "--json"]);
  assert.equal(arktsLocation.status, 0, arktsLocation.stderr);
  const arktsLocationPayload = JSON.parse(arktsLocation.stdout);
  assert.equal(arktsLocationPayload.rule.remediation.owner, "鸿蒙定位能力负责人 + 客户端负责人 + 测试负责人 + 上架/合规负责人");
  assert.equal(arktsLocationPayload.rule.properties.sourceLanguage, "arkts");
  assert.equal(arktsLocationPayload.rule.properties.check, "location_closure_evidence");
  assert.equal(arktsLocationPayload.rule.hasCustomEvidence, true);
  assert.ok(arktsLocationPayload.rule.sourceRefs.includes("official.harmonyos_sdk"));
  assert.ok(arktsLocationPayload.rule.sourceRefs.includes("official.huawei_location_kit"));
  assert.ok(arktsLocationPayload.rule.sourceRefs.includes("official.developer_testing"));
  assert.ok(arktsLocationPayload.rule.sourceRefs.includes("official.submit_app"));
  assert.ok(arktsLocationPayload.rule.sourceRefs.includes("community.itying_location_release_permission"));
  assert.ok(arktsLocationPayload.rule.sourceRefs.includes("community.reddit_android_background_location"));
  assert.equal(arktsLocationPayload.rule.sourceSummary.hasFieldFeedback, true);
  assert.equal(arktsLocationPayload.rule.sourceSummary.decisionGrade, "strong");

  const entryFiles = run(["explain", "config.module_entry_files", "--json"]);
  assert.equal(entryFiles.status, 0, entryFiles.stderr);
  const entryPayload = JSON.parse(entryFiles.stdout);
  assert.equal(entryPayload.rule.remediation.owner, "迁移负责人 + 测试负责人");
  assert.equal(entryPayload.rule.properties.configArea, "entry_files");
  assert.equal(entryPayload.rule.hasCustomEvidence, true);
  assert.ok(entryPayload.rule.remediation.checklist.some((item) => item.includes("EntryAbility/Page")));

  const tempDir = makeTempDir();
  try {
    const out = path.join(tempDir, "rule.md");
    const markdown = run(["explain", "config.module_entry_files", "--format", "markdown", "--out", out]);
    assert.equal(markdown.status, 0, markdown.stderr);
    assert.equal(markdown.stdout, "");
    const content = fs.readFileSync(out, "utf-8");
    assert.match(content, /# config\.module_entry_files/);
    assert.match(content, /## 修复口径/);
    assert.match(content, /## 来源/);
    assert.match(content, /## 规则边界/);
    assert.match(content, /迁移负责人 \+ 测试负责人/);
    assert.match(content, /检查项/);
    assert.match(content, /验收口径/);
    assert.match(content, /official\.module_config/);
    assert.match(content, /customEvidence：是/);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }

  const missing = run(["explain", "does.not.exist", "--json"]);
  assert.equal(missing.status, 1);
  expectJsonError(missing, "unknown_rule", /unknown rule: does\.not\.exist/);
});

test("baseline marks existing findings and fail-on only blocks new findings", () => {
  const tempDir = makeTempDir();
  const baseline = path.join(tempDir, "baseline.json");
  try {
    const writeBaseline = run(["scan", "examples/harmonyos-entry", "--json", "--out", baseline]);
    assert.equal(writeBaseline.status, 0, writeBaseline.stderr);

    const result = run(["scan", "examples/harmonyos-entry", "--json", "--baseline", baseline]);
    assert.equal(result.status, 0, result.stderr);
    const report = JSON.parse(result.stdout);
    assert.equal(report.baseline.newFindings, 0);
    assert.equal(report.baseline.existingFindings, report.findings.length);
    assert.equal(report.baseline.resolvedFindings, 0);
    assert.ok(report.findings.every((finding) => finding.baselineStatus === "existing"));
    assert.ok(report.findings.every((finding) => finding.fingerprint));

    const failOn = run(["scan", "examples/harmonyos-entry", "--json", "--baseline", baseline, "--fail-on", "high"]);
    assert.equal(failOn.status, 0, failOn.stderr);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("compare diffs existing scan reports without rescanning", () => {
  const tempDir = makeTempDir();
  const base = path.join(tempDir, "base-report.json");
  const current = path.join(tempDir, "current-report.json");
  const markdownOut = path.join(tempDir, "compare.md");
  const invalid = path.join(tempDir, "invalid-report.json");
  try {
    const writeBase = run(["scan", "examples/harmonyos-entry", "--json", "--out", base]);
    assert.equal(writeBase.status, 0, writeBase.stderr);
    const writeCurrent = run(["scan", "examples/harmonyos-entry-file-missing", "--json", "--out", current]);
    assert.equal(writeCurrent.status, 0, writeCurrent.stderr);

    const result = run(["compare", base, current, "--json"]);
    assert.equal(result.status, 0, result.stderr);
    const report = JSON.parse(result.stdout);
    assert.equal(report.ok, true);
    assert.equal(report.tool, "harmonyos-radar");
    assert.equal(report.version, PACKAGE.version);
    assert.equal(report.baseReportPath, base);
    assert.equal(report.currentReportPath, current);
    assert.ok(report.summary.baseFindings > 0);
    assert.ok(report.summary.currentFindings > 0);
    assert.ok(report.summary.newFindings > 0);
    assert.ok(report.summary.existingFindings > 0);
    assert.equal(report.summary.projectChanged, true);
    assert.ok(report.summary.maxNewSeverity === "high" || report.summary.maxNewSeverity === "critical");
    assert.equal(report.newFindings.length, report.summary.newFindings);
    assert.equal(report.existingFindings.length, report.summary.existingFindings);
    assert.equal(report.resolvedFindings.length, report.summary.resolvedFindings);
    const firstNew = report.newFindings[0];
    assert.equal(typeof firstNew.fingerprint, "string");
    assert.equal(typeof firstNew.ruleId, "string");
    assert.equal(typeof firstNew.severity, "string");
    assert.equal(typeof firstNew.title, "string");
    assert.ok(Array.isArray(firstNew.evidence));
    assert.ok(firstNew.remediation);
    assert.ok(Array.isArray(firstNew.sourceRefs));
    assert.equal(report.gate.failOn, null);
    assert.equal(report.gate.ok, true);

    const markdown = run(["compare", base, current, "--format", "markdown", "--out", markdownOut]);
    assert.equal(markdown.status, 0, markdown.stderr);
    assert.equal(markdown.stdout, "");
    const markdownContent = fs.readFileSync(markdownOut, "utf-8");
    assert.match(markdownContent, /鸿蒙迁移雷达报告对比/);
    assert.match(markdownContent, /新增风险/);
    assert.match(markdownContent, /已解决风险/);

    const failOn = run(["compare", base, current, "--json", "--fail-on", "high"]);
    assert.equal(failOn.status, 2, failOn.stderr);
    const failReport = JSON.parse(failOn.stdout);
    assert.equal(failReport.ok, false);
    assert.equal(failReport.gate.failOn, "high");
    assert.equal(failReport.gate.ok, false);
    assert.ok(failReport.gate.failedFindingCount > 0);

    const identical = run(["compare", base, base, "--json", "--fail-on", "high"]);
    assert.equal(identical.status, 0, identical.stderr);
    const identicalReport = JSON.parse(identical.stdout);
    assert.equal(identicalReport.ok, true);
    assert.equal(identicalReport.summary.newFindings, 0);
    assert.equal(identicalReport.summary.resolvedFindings, 0);
    assert.equal(identicalReport.gate.failedFindingCount, 0);

    fs.writeFileSync(invalid, "{not-json", "utf-8");
    const invalidReport = run(["compare", invalid, current, "--json"]);
    assert.equal(invalidReport.status, 1);
    expectJsonError(invalidReport, "invalid_report", /invalid scan report/);

    const missing = run(["compare", "--json"]);
    assert.equal(missing.status, 1);
    expectJsonError(missing, "missing_argument", /compare requires <baseReport\.json> <currentReport\.json>/);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("history indexes local scan report sequences", () => {
  const tempDir = makeTempDir();
  const reportsDir = path.join(tempDir, "reports");
  const singleDir = path.join(tempDir, "single");
  const base = path.join(reportsDir, "001-base.json");
  const current = path.join(reportsDir, "002-current.json");
  const markdownOut = path.join(tempDir, "history.md");
  const invalid = path.join(reportsDir, "003-invalid.json");
  try {
    fs.mkdirSync(reportsDir, { recursive: true });
    fs.mkdirSync(singleDir, { recursive: true });
    const writeBase = run(["scan", "examples/harmonyos-entry", "--json", "--out", base]);
    assert.equal(writeBase.status, 0, writeBase.stderr);
    const writeCurrent = run(["scan", "examples/harmonyos-entry-file-missing", "--json", "--out", current]);
    assert.equal(writeCurrent.status, 0, writeCurrent.stderr);

    const result = run(["history", reportsDir, "--json"]);
    assert.equal(result.status, 0, result.stderr);
    const report = JSON.parse(result.stdout);
    assert.equal(report.ok, true);
    assert.equal(report.tool, "harmonyos-radar");
    assert.equal(report.version, PACKAGE.version);
    assert.equal(report.reportsDir, reportsDir);
    assert.equal(report.summary.reportCount, 2);
    assert.equal(report.summary.transitionCount, 1);
    assert.ok(report.summary.latestNewFindings > 0);
    assert.ok(report.summary.latestResolvedFindings >= 0);
    assert.equal(report.summary.regressionTransitions, 1);
    assert.equal(report.reports.length, 2);
    assert.equal(report.transitions.length, 1);
    assert.equal(report.transitions[0].fromReportPath, base);
    assert.equal(report.transitions[0].toReportPath, current);
    assert.equal(report.transitions[0].summary.newFindings, report.summary.latestNewFindings);
    assert.ok(Array.isArray(report.transitions[0].newFindings));
    assert.ok(Array.isArray(report.transitions[0].resolvedFindings));
    assert.equal(report.gate.scope, "latest_transition");
    assert.equal(report.gate.ok, true);

    const markdown = run(["history", reportsDir, "--format", "markdown", "--out", markdownOut]);
    assert.equal(markdown.status, 0, markdown.stderr);
    assert.equal(markdown.stdout, "");
    const markdownContent = fs.readFileSync(markdownOut, "utf-8");
    assert.match(markdownContent, /鸿蒙迁移雷达本地历史索引/);
    assert.match(markdownContent, /报告序列/);
    assert.match(markdownContent, /连续变化/);

    const failOn = run(["history", reportsDir, "--json", "--fail-on", "high"]);
    assert.equal(failOn.status, 2, failOn.stderr);
    const failReport = JSON.parse(failOn.stdout);
    assert.equal(failReport.ok, false);
    assert.equal(failReport.gate.failOn, "high");
    assert.equal(failReport.gate.scope, "latest_transition");
    assert.ok(failReport.gate.failedFindingCount > 0);

    fs.copyFileSync(base, path.join(singleDir, "001-base.json"));
    const single = run(["history", singleDir, "--json"]);
    assert.equal(single.status, 1);
    expectJsonError(single, "invalid_report", /expected at least two scan JSON reports/);

    fs.writeFileSync(invalid, "{not-json", "utf-8");
    const invalidReport = run(["history", reportsDir, "--json"]);
    assert.equal(invalidReport.status, 1);
    expectJsonError(invalidReport, "invalid_report", /invalid scan report/);

    const missing = run(["history", "--json"]);
    assert.equal(missing.status, 1);
    expectJsonError(missing, "missing_argument", /history requires <reportsDir>/);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("portfolio aggregates local project history reports", () => {
  const tempDir = makeTempDir();
  const reportsDir = path.join(tempDir, "reports");
  const portfolioDir = path.join(tempDir, "portfolio");
  const emptyDir = path.join(tempDir, "empty");
  const base = path.join(reportsDir, "001-base.json");
  const current = path.join(reportsDir, "002-current.json");
  const projectAHistory = path.join(portfolioDir, "project-a-history.json");
  const projectBHistory = path.join(portfolioDir, "project-b-history.json");
  const ownersPath = path.join(tempDir, "portfolio-owners.json");
  const readyOwnersPath = path.join(tempDir, "portfolio-ready-owners.json");
  const trimmedOwnersPath = path.join(tempDir, "portfolio-trimmed-owners.json");
  const trimmedProjectIdOwnersPath = path.join(tempDir, "portfolio-trimmed-project-id-owners.json");
  const missingTeamOwnersPath = path.join(tempDir, "portfolio-missing-team-owners.json");
  const blankOwnersPath = path.join(tempDir, "portfolio-blank-owners.json");
  const ownersTemplateOut = path.join(tempDir, "portfolio-owners-template.json");
  const markdownOut = path.join(tempDir, "portfolio.md");
  const jsonlOut = path.join(tempDir, "portfolio.jsonl");
  const csvOut = path.join(tempDir, "portfolio.csv");
  const workloadJsonlOut = path.join(tempDir, "portfolio-owner-workload.jsonl");
  const workloadCsvOut = path.join(tempDir, "portfolio-owner-workload.csv");
  const readinessJsonlOut = path.join(tempDir, "portfolio-owner-readiness.jsonl");
  const readinessCsvOut = path.join(tempDir, "portfolio-owner-readiness.csv");
  const bundleOut = path.join(tempDir, "portfolio-handoff-bundle");
  const invalid = path.join(portfolioDir, "invalid-history.json");
  const invalidOwners = path.join(tempDir, "invalid-owners.json");
  try {
    fs.mkdirSync(reportsDir, { recursive: true });
    fs.mkdirSync(portfolioDir, { recursive: true });
    fs.mkdirSync(emptyDir, { recursive: true });
    const writeBase = run(["scan", "examples/harmonyos-entry", "--json", "--out", base]);
    assert.equal(writeBase.status, 0, writeBase.stderr);
    const writeCurrent = run(["scan", "examples/harmonyos-entry-file-missing", "--json", "--out", current]);
    assert.equal(writeCurrent.status, 0, writeCurrent.stderr);

    const writeProjectA = run(["history", reportsDir, "--json", "--out", projectAHistory]);
    assert.equal(writeProjectA.status, 0, writeProjectA.stderr);
    assert.equal(writeProjectA.stdout, "");
    const writeProjectB = run(["history", reportsDir, "--json", "--out", projectBHistory]);
    assert.equal(writeProjectB.status, 0, writeProjectB.stderr);
    assert.equal(writeProjectB.stdout, "");

    const result = run(["portfolio", portfolioDir, "--json"]);
    assert.equal(result.status, 0, result.stderr);
    const report = JSON.parse(result.stdout);
    assert.equal(report.ok, true);
    assert.equal(report.tool, "harmonyos-radar");
    assert.equal(report.version, PACKAGE.version);
    assert.equal(report.historiesDir, portfolioDir);
    assert.equal(report.summary.projectCount, 2);
    assert.equal(report.summary.historyReportCount, 2);
    assert.ok(report.summary.totalReports >= 4);
    assert.ok(report.summary.totalTransitions >= 2);
    assert.ok(report.summary.totalLatestFindings > 0);
    assert.ok(report.summary.totalLatestNewFindings > 0);
    assert.ok(["high", "critical"].includes(report.summary.highestLatestNewSeverity));
    assert.equal(report.summary.regressionProjectCount, 2);
    assert.equal(report.projects.length, 2);
    assert.equal(report.worstProjects.length, 2);
    assert.equal(report.regressionProjects.length, 2);
    assert.ok(report.recurringRuleIds.length > 0);
    assert.ok(report.recurringRuleIds.every((item) => item.projectCount === 2));
    assert.equal(report.ownersPath, null);
    assert.deepEqual(report.ownerWorkload, []);
    assert.deepEqual(report.ownerReadinessItems, []);
    assert.equal(report.summary.ownerCoverage.assignedProjectCount, 0);
    assert.equal(report.summary.ownerCoverage.unassignedProjectCount, 0);
    assert.equal(report.summary.ownerCoverage.placeholderProjectCount, 0);
    assert.deepEqual(report.summary.ownerCoverage.placeholderProjectIds, []);
    assert.equal(report.summary.ownerCoverage.staleProjectCount, 0);
    assert.deepEqual(report.summary.ownerCoverage.staleProjectIds, []);
    assert.equal(report.gate.failOn, null);
    assert.equal(report.gate.scope, "project_latest_transitions");
    assert.equal(report.gate.ok, true);

    const templateStdout = run(["portfolio", portfolioDir, "--owners-template", "--json"]);
    assert.equal(templateStdout.status, 0, templateStdout.stderr);
    const templatePayload = JSON.parse(templateStdout.stdout);
    assert.equal(templatePayload.schemaVersion, "portfolio-owners.v1");
    assert.equal(templatePayload.historiesDir, portfolioDir);
    assert.equal(templatePayload.projectCount, 2);
    assert.deepEqual(Object.keys(templatePayload.projects).sort(), ["project-a-history", "project-b-history"]);
    assert.equal(templatePayload.projects["project-a-history"].owner, "TODO_OWNER");
    assert.equal(templatePayload.projects["project-a-history"].team, "TODO_TEAM");
    assert.ok(["active", "watch"].includes(templatePayload.projects["project-a-history"].status));
    assert.ok(["P0", "P1", "P2", "P3"].includes(templatePayload.projects["project-a-history"].priority));
    assert.match(templatePayload.projects["project-a-history"].notes, /Generated from project-a-history\.json/);

    const templateFile = run(["portfolio", portfolioDir, "--owners-template", "--out", ownersTemplateOut]);
    assert.equal(templateFile.status, 0, templateFile.stderr);
    assert.equal(templateFile.stdout, "");
    const templateFromFile = JSON.parse(fs.readFileSync(ownersTemplateOut, "utf-8"));
    assert.equal(templateFromFile.projectCount, 2);
    const templatedOwners = run(["portfolio", portfolioDir, "--owners", ownersTemplateOut, "--json"]);
    assert.equal(templatedOwners.status, 0, templatedOwners.stderr);
    const templatedReport = JSON.parse(templatedOwners.stdout);
    assert.equal(templatedReport.summary.ownerCoverage.assignedProjectCount, 0);
    assert.equal(templatedReport.summary.ownerCoverage.unassignedProjectCount, 2);
    assert.equal(templatedReport.summary.ownerCoverage.placeholderProjectCount, 2);
    assert.deepEqual(templatedReport.summary.ownerCoverage.placeholderProjectIds, ["project-a-history", "project-b-history"]);
    assert.equal(templatedReport.summary.ownerCoverage.staleProjectCount, 0);
    assert.equal(templatedReport.ownerWorkload.length, 1);
    assert.equal(templatedReport.ownerWorkload[0].ownerKey, "unassigned");
    assert.equal(templatedReport.ownerWorkload[0].owner, null);
    assert.equal(templatedReport.ownerWorkload[0].projectCount, 2);
    assert.equal(templatedReport.ownerReadinessItems.length, 2);
    assert.ok(templatedReport.ownerReadinessItems.every((item) => item.recordType === "owner_readiness_item"));
    assert.ok(templatedReport.ownerReadinessItems.every((item) => item.type === "placeholder_owner"));
    assert.ok(templatedReport.ownerReadinessItems.every((item) => item.handoffId.startsWith("owner-readiness:placeholder_owner:")));
    assert.ok(templatedReport.ownerReadinessItems.every((item) => item.ownerPlaceholder === true));
    assert.ok(templatedReport.ownerReadinessItems.every((item) => item.action.includes("TODO_*")));
    assert.ok(templatedReport.projects.every((project) => project.ownership.matched === true));
    assert.ok(templatedReport.projects.every((project) => project.ownership.assignmentReady === false));
    assert.ok(templatedReport.projects.every((project) => project.ownership.placeholder === true));
    assert.equal(templatedReport.ownerGate.enabled, false);

    const templatedOwnerGate = run(["portfolio", portfolioDir, "--owners", ownersTemplateOut, "--json", "--fail-on-owner-gaps"]);
    assert.equal(templatedOwnerGate.status, 2, templatedOwnerGate.stderr);
    const templatedGateReport = JSON.parse(templatedOwnerGate.stdout);
    assert.equal(templatedGateReport.ok, false);
    assert.equal(templatedGateReport.ownerGate.enabled, true);
    assert.equal(templatedGateReport.ownerGate.scope, "owner_readiness");
    assert.equal(templatedGateReport.ownerGate.ok, false);
    assert.equal(templatedGateReport.ownerGate.placeholderProjectCount, 2);
    assert.deepEqual(templatedGateReport.ownerGate.failedProjectIds, ["project-a-history", "project-b-history"]);

    fs.writeFileSync(ownersPath, JSON.stringify({
      schemaVersion: "portfolio-owners.v1",
      historiesDir: portfolioDir,
      projects: {
        "project-a-history": {
          owner: "alice",
          team: "client",
          status: "active",
          priority: "P0",
          repo: "https://example.com/project-a.git",
          notes: "fix \"entry\", first"
        },
        "archived-history": {
          owner: "retired-owner",
          team: "archive",
          status: "done",
          priority: "P3",
          repo: "https://example.com/archived.git",
          notes: "project removed from current histories"
        }
      }
    }, null, 2));
    const owned = run(["portfolio", portfolioDir, "--owners", ownersPath, "--json"]);
    assert.equal(owned.status, 0, owned.stderr);
    const ownedReport = JSON.parse(owned.stdout);
    assert.equal(ownedReport.ownersPath, ownersPath);
    assert.equal(ownedReport.summary.ownerCoverage.assignedProjectCount, 1);
    assert.equal(ownedReport.summary.ownerCoverage.unassignedProjectCount, 1);
    assert.deepEqual(ownedReport.summary.ownerCoverage.unassignedProjectIds, ["project-b-history"]);
    assert.equal(ownedReport.summary.ownerCoverage.placeholderProjectCount, 0);
    assert.deepEqual(ownedReport.summary.ownerCoverage.placeholderProjectIds, []);
    assert.equal(ownedReport.summary.ownerCoverage.staleProjectCount, 1);
    assert.deepEqual(ownedReport.summary.ownerCoverage.staleProjectIds, ["archived-history"]);
    assert.equal(ownedReport.summary.ownerCoverage.byStatus.active, 1);
    assert.equal(ownedReport.summary.ownerCoverage.byPriority.P0, 1);
    assert.equal(ownedReport.ownerGate.enabled, false);
    assert.equal(ownedReport.ownerReadinessItems.length, 2);
    const unassignedReadiness = ownedReport.ownerReadinessItems.find((item) => item.projectId === "project-b-history");
    assert.equal(unassignedReadiness.handoffId, "owner-readiness:unassigned_project:project-b-history");
    assert.equal(unassignedReadiness.type, "unassigned_project");
    assert.equal(unassignedReadiness.ownerMatched, false);
    assert.ok(["P0", "P1", "P2", "P3"].includes(unassignedReadiness.suggestedPriority));
    assert.match(unassignedReadiness.action, /owners 文件/);
    const staleReadiness = ownedReport.ownerReadinessItems.find((item) => item.projectId === "archived-history");
    assert.equal(staleReadiness.handoffId, "owner-readiness:stale_owner_mapping:archived-history");
    assert.equal(staleReadiness.type, "stale_owner_mapping");
    assert.equal(staleReadiness.owner, "retired-owner");
    assert.equal(staleReadiness.historyReportPath, null);
    assert.equal(ownedReport.ownerWorkload.length, 2);
    const aliceWorkload = ownedReport.ownerWorkload.find((item) => item.owner === "alice");
    assert.equal(aliceWorkload.ownerKey, "alice");
    assert.equal(aliceWorkload.matched, true);
    assert.deepEqual(aliceWorkload.teams, ["client"]);
    assert.equal(aliceWorkload.byStatus.active, 1);
    assert.equal(aliceWorkload.byPriority.P0, 1);
    assert.equal(aliceWorkload.projectCount, 1);
    assert.equal(aliceWorkload.regressionProjectCount, 1);
    assert.ok(aliceWorkload.latestNewFindings > 0);
    assert.ok(["high", "critical"].includes(aliceWorkload.highestLatestNewSeverity));
    assert.deepEqual(aliceWorkload.projectIds, ["project-a-history"]);
    const unassignedWorkload = ownedReport.ownerWorkload.find((item) => item.ownerKey === "unassigned");
    assert.equal(unassignedWorkload.matched, false);
    assert.equal(unassignedWorkload.owner, null);
    assert.equal(unassignedWorkload.projectCount, 1);
    assert.deepEqual(unassignedWorkload.projectIds, ["project-b-history"]);
    const projectA = ownedReport.projects.find((project) => project.id === "project-a-history");
    assert.equal(projectA.ownership.matched, true);
    assert.equal(projectA.ownership.assignmentReady, true);
    assert.equal(projectA.ownership.placeholder, false);
    assert.equal(projectA.ownership.owner, "alice");
    assert.equal(projectA.ownership.priority, "P0");
    const projectB = ownedReport.projects.find((project) => project.id === "project-b-history");
    assert.equal(projectB.ownership.matched, false);
    assert.equal(projectB.ownership.assignmentReady, false);
    assert.equal(projectB.ownership.owner, null);
    assert.ok(ownedReport.worstProjects.every((project) => project.ownership));
    assert.ok(ownedReport.regressionProjects.every((project) => project.ownership));

    fs.writeFileSync(trimmedOwnersPath, JSON.stringify({
      schemaVersion: "portfolio-owners.v1",
      historiesDir: `  ${portfolioDir}  `,
      projects: {
        "project-a-history": {
          owner: "  alice  ",
          team: "  client  ",
          status: "  active  ",
          priority: "  P0  ",
          repo: "  https://example.com/project-a.git  ",
          notes: "  trimmed handoff  "
        }
      }
    }, null, 2));
    const trimmedOwners = run(["portfolio", portfolioDir, "--owners", trimmedOwnersPath, "--json"]);
    assert.equal(trimmedOwners.status, 0, trimmedOwners.stderr);
    const trimmedOwnersReport = JSON.parse(trimmedOwners.stdout);
    assert.equal(trimmedOwnersReport.summary.ownerCoverage.assignedProjectCount, 1);
    assert.equal(trimmedOwnersReport.summary.ownerCoverage.unassignedProjectCount, 1);
    const trimmedProjectA = trimmedOwnersReport.projects.find((project) => project.id === "project-a-history");
    assert.equal(trimmedProjectA.ownership.owner, "alice");
    assert.equal(trimmedProjectA.ownership.team, "client");
    assert.equal(trimmedProjectA.ownership.status, "active");
    assert.equal(trimmedProjectA.ownership.priority, "P0");
    assert.equal(trimmedProjectA.ownership.repo, "https://example.com/project-a.git");
    assert.equal(trimmedProjectA.ownership.notes, "trimmed handoff");

    fs.writeFileSync(trimmedProjectIdOwnersPath, JSON.stringify({
      schemaVersion: "portfolio-owners.v1",
      historiesDir: portfolioDir,
      projects: {
        " project-a-history ": {
          owner: "alice",
          team: "client",
          status: "active",
          priority: "P0"
        }
      }
    }, null, 2));
    const trimmedProjectIdOwners = run(["portfolio", portfolioDir, "--owners", trimmedProjectIdOwnersPath, "--json"]);
    assert.equal(trimmedProjectIdOwners.status, 0, trimmedProjectIdOwners.stderr);
    const trimmedProjectIdOwnersReport = JSON.parse(trimmedProjectIdOwners.stdout);
    assert.equal(trimmedProjectIdOwnersReport.summary.ownerCoverage.assignedProjectCount, 1);
    assert.equal(trimmedProjectIdOwnersReport.summary.ownerCoverage.unassignedProjectCount, 1);
    assert.equal(trimmedProjectIdOwnersReport.summary.ownerCoverage.staleProjectCount, 0);
    assert.deepEqual(trimmedProjectIdOwnersReport.summary.ownerCoverage.staleProjectIds, []);
    const trimmedProjectIdProjectA = trimmedProjectIdOwnersReport.projects.find((project) => project.id === "project-a-history");
    assert.equal(trimmedProjectIdProjectA.ownership.matched, true);
    assert.equal(trimmedProjectIdProjectA.ownership.assignmentReady, true);
    assert.equal(trimmedProjectIdProjectA.ownership.owner, "alice");

    fs.writeFileSync(missingTeamOwnersPath, JSON.stringify({
      schemaVersion: "portfolio-owners.v1",
      historiesDir: portfolioDir,
      projects: {
        "project-a-history": {
          owner: "alice",
          status: "active",
          priority: "P0"
        }
      }
    }, null, 2));
    const missingTeamOwners = run(["portfolio", portfolioDir, "--owners", missingTeamOwnersPath, "--json", "--fail-on-owner-gaps"]);
    assert.equal(missingTeamOwners.status, 2, missingTeamOwners.stderr);
    const missingTeamOwnersReport = JSON.parse(missingTeamOwners.stdout);
    assert.equal(missingTeamOwnersReport.summary.ownerCoverage.assignedProjectCount, 0);
    assert.equal(missingTeamOwnersReport.summary.ownerCoverage.unassignedProjectCount, 2);
    assert.equal(missingTeamOwnersReport.ownerGate.failedProjectCount, 2);
    const missingTeamProjectA = missingTeamOwnersReport.projects.find((project) => project.id === "project-a-history");
    assert.equal(missingTeamProjectA.ownership.matched, true);
    assert.equal(missingTeamProjectA.ownership.assignmentReady, false);
    assert.equal(missingTeamProjectA.ownership.owner, "alice");
    assert.equal(missingTeamProjectA.ownership.team, null);
    assert.ok(missingTeamOwnersReport.ownerReadinessItems.some((item) => item.projectId === "project-a-history" && item.type === "unassigned_project" && item.ownerMatched === true));

    fs.writeFileSync(blankOwnersPath, JSON.stringify({
      schemaVersion: "portfolio-owners.v1",
      historiesDir: portfolioDir,
      projects: {
        "project-a-history": {
          owner: "  alice  ",
          team: "   ",
          status: "  active  ",
          priority: "  P0  "
        }
      }
    }, null, 2));
    const blankOwners = run(["portfolio", portfolioDir, "--owners", blankOwnersPath, "--json", "--fail-on-owner-gaps"]);
    assert.equal(blankOwners.status, 2, blankOwners.stderr);
    const blankOwnersReport = JSON.parse(blankOwners.stdout);
    assert.equal(blankOwnersReport.summary.ownerCoverage.assignedProjectCount, 0);
    const blankProjectA = blankOwnersReport.projects.find((project) => project.id === "project-a-history");
    assert.equal(blankProjectA.ownership.owner, "alice");
    assert.equal(blankProjectA.ownership.team, null);
    assert.equal(blankProjectA.ownership.status, "active");
    assert.equal(blankProjectA.ownership.priority, "P0");

    const ownerGap = run(["portfolio", portfolioDir, "--owners", ownersPath, "--json", "--fail-on-owner-gaps"]);
    assert.equal(ownerGap.status, 2, ownerGap.stderr);
    const ownerGapReport = JSON.parse(ownerGap.stdout);
    assert.equal(ownerGapReport.ok, false);
    assert.equal(ownerGapReport.gate.ok, true);
    assert.equal(ownerGapReport.ownerGate.enabled, true);
    assert.equal(ownerGapReport.ownerGate.ok, false);
    assert.equal(ownerGapReport.ownerGate.missingOwnersPath, false);
    assert.equal(ownerGapReport.ownerGate.unassignedProjectCount, 1);
    assert.equal(ownerGapReport.ownerGate.placeholderProjectCount, 0);
    assert.equal(ownerGapReport.ownerGate.staleProjectCount, 1);
    assert.deepEqual(ownerGapReport.ownerGate.failedProjectIds, ["archived-history", "project-b-history"]);

    const missingOwnersGate = run(["portfolio", portfolioDir, "--json", "--fail-on-owner-gaps"]);
    assert.equal(missingOwnersGate.status, 2, missingOwnersGate.stderr);
    const missingOwnersGateReport = JSON.parse(missingOwnersGate.stdout);
    assert.equal(missingOwnersGateReport.ownerGate.missingOwnersPath, true);
    assert.equal(missingOwnersGateReport.ownerGate.unassignedProjectCount, 2);
    assert.deepEqual(missingOwnersGateReport.ownerGate.failedProjectIds, ["project-a-history", "project-b-history"]);
    assert.equal(missingOwnersGateReport.ownerReadinessItems.length, 2);
    assert.ok(missingOwnersGateReport.ownerReadinessItems.every((item) => item.type === "missing_owners_file"));
    assert.ok(missingOwnersGateReport.ownerReadinessItems.every((item) => item.handoffId.startsWith("owner-readiness:missing_owners_file:")));
    assert.ok(missingOwnersGateReport.ownerReadinessItems.every((item) => item.ownerMatched === false));

    fs.writeFileSync(readyOwnersPath, JSON.stringify({
      schemaVersion: "portfolio-owners.v1",
      historiesDir: portfolioDir,
      projects: {
        "project-a-history": {
          owner: "alice",
          team: "client",
          status: "active",
          priority: "P0"
        },
        "project-b-history": {
          owner: "bob",
          team: "platform",
          status: "watch",
          priority: "P1"
        }
      }
    }, null, 2));
    const readyOwnerGate = run(["portfolio", portfolioDir, "--owners", readyOwnersPath, "--json", "--fail-on-owner-gaps"]);
    assert.equal(readyOwnerGate.status, 0, readyOwnerGate.stderr);
    const readyOwnerGateReport = JSON.parse(readyOwnerGate.stdout);
    assert.equal(readyOwnerGateReport.ok, true);
    assert.equal(readyOwnerGateReport.ownerGate.enabled, true);
    assert.equal(readyOwnerGateReport.ownerGate.ok, true);
    assert.equal(readyOwnerGateReport.ownerGate.failedProjectCount, 0);
    assert.deepEqual(readyOwnerGateReport.ownerReadinessItems, []);

    const markdown = run(["portfolio", portfolioDir, "--owners", ownersPath, "--format", "markdown", "--out", markdownOut]);
    assert.equal(markdown.status, 0, markdown.stderr);
    assert.equal(markdown.stdout, "");
    const markdownContent = fs.readFileSync(markdownOut, "utf-8");
    assert.match(markdownContent, /鸿蒙迁移雷达多项目历史聚合/);
    assert.match(markdownContent, /Owner 负载/);
    assert.match(markdownContent, /Owner 交接缺口/);
    assert.match(markdownContent, /交接 ID/);
    assert.match(markdownContent, /unassigned_project/);
    assert.match(markdownContent, /stale_owner_mapping/);
    assert.match(markdownContent, /alice：项目 1 个/);
    assert.match(markdownContent, /未分配：项目 1 个/);
    assert.match(markdownContent, /过期映射项目：archived-history/);
    assert.match(markdownContent, /项目排序/);
    assert.match(markdownContent, /最新回归项目/);
    assert.match(markdownContent, /重复新增规则/);

    const jsonl = run(["portfolio", portfolioDir, "--owners", ownersPath, "--format", "jsonl", "--out", jsonlOut]);
    assert.equal(jsonl.status, 0, jsonl.stderr);
    assert.equal(jsonl.stdout, "");
    const jsonlRows = fs.readFileSync(jsonlOut, "utf-8").trim().split(/\r?\n/).map((line) => JSON.parse(line));
    assert.equal(jsonlRows.length, 2);
    assert.equal(jsonlRows[0].recordType, "portfolio_project");
    assert.equal(jsonlRows[0].rank, 1);
    assert.equal(jsonlRows[0].gateOk, true);
    assert.equal(jsonlRows[0].historiesDir, portfolioDir);
    assert.equal(jsonlRows[0].ownersPath, ownersPath);
    assert.ok(Array.isArray(jsonlRows[0].projectPaths));
    assert.ok(Array.isArray(jsonlRows[0].topNewRuleIds));
    const jsonlOwnedProject = jsonlRows.find((row) => row.id === "project-a-history");
    assert.equal(jsonlOwnedProject.ownerMatched, true);
    assert.equal(jsonlOwnedProject.ownerAssignmentReady, true);
    assert.equal(jsonlOwnedProject.ownerPlaceholder, false);
    assert.equal(jsonlOwnedProject.ownerReadinessId, null);
    assert.equal(jsonlOwnedProject.ownerReadinessType, null);
    assert.equal(jsonlOwnedProject.owner, "alice");
    assert.equal(jsonlOwnedProject.priority, "P0");
    const jsonlUnassignedProject = jsonlRows.find((row) => row.id === "project-b-history");
    assert.equal(jsonlUnassignedProject.ownerMatched, false);
    assert.equal(jsonlUnassignedProject.ownerAssignmentReady, false);
    assert.equal(jsonlUnassignedProject.ownerReadinessId, "owner-readiness:unassigned_project:project-b-history");
    assert.equal(jsonlUnassignedProject.ownerReadinessType, "unassigned_project");
    assert.match(jsonlUnassignedProject.ownerReadinessAction, /owners 文件/);
    assert.equal(jsonlUnassignedProject.owner, null);

    const csv = run(["portfolio", portfolioDir, "--owners", ownersPath, "--format", "csv", "--out", csvOut]);
    assert.equal(csv.status, 0, csv.stderr);
    assert.equal(csv.stdout, "");
    const csvContent = fs.readFileSync(csvOut, "utf-8");
    assert.match(csvContent, /^recordType,generatedAt,historiesDir,ownersPath,gateOk,gateFailOn,gateScope,rank,id,/);
    assert.match(csvContent, /portfolio_project/);
    assert.match(csvContent, /project-a-history/);
    assert.match(csvContent, /ownerReadinessId,ownerReadinessType,ownerReadinessAction/);
    assert.match(csvContent, /owner-readiness:unassigned_project:project-b-history/);
    assert.match(csvContent, /unassigned_project/);
    assert.match(csvContent, /alice/);
    assert.match(csvContent, /"fix ""entry"", first"/);

    const workloadJsonl = run(["portfolio", portfolioDir, "--owners", ownersPath, "--format", "owner-workload-jsonl", "--out", workloadJsonlOut]);
    assert.equal(workloadJsonl.status, 0, workloadJsonl.stderr);
    assert.equal(workloadJsonl.stdout, "");
    const workloadJsonlRows = fs.readFileSync(workloadJsonlOut, "utf-8").trim().split(/\r?\n/).map((line) => JSON.parse(line));
    assert.equal(workloadJsonlRows.length, 2);
    assert.ok(workloadJsonlRows.every((row) => row.recordType === "owner_workload"));
    assert.equal(workloadJsonlRows[0].rank, 1);
    assert.equal(workloadJsonlRows[0].historiesDir, portfolioDir);
    assert.equal(workloadJsonlRows[0].ownersPath, ownersPath);
    assert.equal(workloadJsonlRows[0].ownerGateEnabled, false);
    const workloadAlice = workloadJsonlRows.find((row) => row.owner === "alice");
    assert.equal(workloadAlice.ownerKey, "alice");
    assert.equal(workloadAlice.projectCount, 1);
    assert.equal(workloadAlice.regressionProjectCount, 1);
    assert.deepEqual(workloadAlice.teams, ["client"]);
    assert.deepEqual(workloadAlice.byStatus, { active: 1 });
    assert.deepEqual(workloadAlice.byPriority, { P0: 1 });
    assert.deepEqual(workloadAlice.projectIds, ["project-a-history"]);
    const workloadUnassigned = workloadJsonlRows.find((row) => row.ownerKey === "unassigned");
    assert.equal(workloadUnassigned.owner, null);
    assert.equal(workloadUnassigned.matched, false);
    assert.equal(workloadUnassigned.projectCount, 1);
    assert.deepEqual(workloadUnassigned.projectIds, ["project-b-history"]);

    const workloadCsv = run(["portfolio", portfolioDir, "--owners", ownersPath, "--format", "owner-workload-csv", "--out", workloadCsvOut]);
    assert.equal(workloadCsv.status, 0, workloadCsv.stderr);
    assert.equal(workloadCsv.stdout, "");
    const workloadCsvContent = fs.readFileSync(workloadCsvOut, "utf-8");
    assert.match(workloadCsvContent, /^recordType,generatedAt,historiesDir,ownersPath,ownerGateEnabled,ownerGateOk,ownerGateScope,rank,ownerKey,/);
    assert.match(workloadCsvContent, /owner_workload/);
    assert.match(workloadCsvContent, /alice/);
    assert.match(workloadCsvContent, /unassigned/);
    assert.match(workloadCsvContent, /project-a-history/);
    assert.match(workloadCsvContent, /active:1/);
    assert.match(workloadCsvContent, /P0:1/);

    const readinessJsonl = run(["portfolio", portfolioDir, "--owners", ownersPath, "--format", "owner-readiness-jsonl", "--out", readinessJsonlOut]);
    assert.equal(readinessJsonl.status, 0, readinessJsonl.stderr);
    assert.equal(readinessJsonl.stdout, "");
    const readinessJsonlRows = fs.readFileSync(readinessJsonlOut, "utf-8").trim().split(/\r?\n/).map((line) => JSON.parse(line));
    assert.equal(readinessJsonlRows.length, 2);
    assert.ok(readinessJsonlRows.every((row) => row.recordType === "owner_readiness_item"));
    assert.equal(readinessJsonlRows[0].rank, 1);
    assert.ok(readinessJsonlRows.every((row) => typeof row.handoffId === "string" && row.handoffId.startsWith("owner-readiness:")));
    assert.equal(readinessJsonlRows[0].historiesDir, portfolioDir);
    assert.equal(readinessJsonlRows[0].ownersPath, ownersPath);
    assert.equal(readinessJsonlRows[0].ownerGateEnabled, false);
    const readinessUnassigned = readinessJsonlRows.find((row) => row.type === "unassigned_project");
    assert.equal(readinessUnassigned.handoffId, "owner-readiness:unassigned_project:project-b-history");
    assert.equal(readinessUnassigned.projectId, "project-b-history");
    assert.match(readinessUnassigned.action, /owners 文件/);
    const readinessStale = readinessJsonlRows.find((row) => row.type === "stale_owner_mapping");
    assert.equal(readinessStale.handoffId, "owner-readiness:stale_owner_mapping:archived-history");
    assert.equal(readinessStale.projectId, "archived-history");
    assert.equal(readinessStale.historyReportPath, null);
    assert.equal(readinessStale.owner, "retired-owner");

    const readinessCsv = run(["portfolio", portfolioDir, "--owners", ownersPath, "--format", "owner-readiness-csv", "--out", readinessCsvOut]);
    assert.equal(readinessCsv.status, 0, readinessCsv.stderr);
    assert.equal(readinessCsv.stdout, "");
    const readinessCsvContent = fs.readFileSync(readinessCsvOut, "utf-8");
    assert.match(readinessCsvContent, /^recordType,generatedAt,historiesDir,ownersPath,ownerGateEnabled,ownerGateOk,ownerGateScope,rank,handoffId,type,projectId,/);
    assert.match(readinessCsvContent, /owner_readiness_item/);
    assert.match(readinessCsvContent, /owner-readiness:stale_owner_mapping:archived-history/);
    assert.match(readinessCsvContent, /unassigned_project/);
    assert.match(readinessCsvContent, /stale_owner_mapping/);
    assert.match(readinessCsvContent, /retired-owner/);

    const bundle = run(["portfolio", portfolioDir, "--owners", ownersPath, "--bundle-out", bundleOut]);
    assert.equal(bundle.status, 0, bundle.stderr);
    assert.equal(bundle.stdout, "");
    const bundleFiles = [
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
    for (const fileName of bundleFiles) {
      assert.ok(fs.existsSync(path.join(bundleOut, fileName)), `bundle missing ${fileName}`);
    }
    const bundleReport = JSON.parse(fs.readFileSync(path.join(bundleOut, "portfolio.json"), "utf-8"));
    assert.equal(bundleReport.summary.projectCount, 2);
    assert.equal(bundleReport.ownerReadinessItems.length, 2);
    assert.match(fs.readFileSync(path.join(bundleOut, "portfolio.md"), "utf-8"), /Owner 交接缺口/);
    const bundleJsonlRows = fs.readFileSync(path.join(bundleOut, "portfolio.jsonl"), "utf-8").trim().split(/\r?\n/).map((line) => JSON.parse(line));
    assert.equal(bundleJsonlRows.length, 2);
    const bundleWorkloadRows = fs.readFileSync(path.join(bundleOut, "portfolio-owner-workload.jsonl"), "utf-8").trim().split(/\r?\n/).map((line) => JSON.parse(line));
    assert.equal(bundleWorkloadRows.length, 2);
    assert.ok(bundleWorkloadRows.some((row) => row.owner === "alice"));
    assert.ok(bundleWorkloadRows.some((row) => row.ownerKey === "unassigned"));
    const bundleReadinessRows = fs.readFileSync(path.join(bundleOut, "portfolio-owner-readiness.jsonl"), "utf-8").trim().split(/\r?\n/).map((line) => JSON.parse(line));
    assert.equal(bundleReadinessRows.length, 2);
    assert.ok(bundleReadinessRows.some((row) => row.handoffId === "owner-readiness:unassigned_project:project-b-history"));
    assert.ok(bundleReadinessRows.some((row) => row.handoffId === "owner-readiness:stale_owner_mapping:archived-history"));
    const bundleManifest = JSON.parse(fs.readFileSync(path.join(bundleOut, "portfolio-bundle-manifest.json"), "utf-8"));
    assert.equal(bundleManifest.recordType, "portfolio_handoff_bundle");
    assert.equal(bundleManifest.schemaVersion, "portfolio-bundle.v1");
    assert.equal(bundleManifest.bundleDir, bundleOut);
    assert.equal(bundleManifest.historiesDir, portfolioDir);
    assert.equal(bundleManifest.ownersPath, ownersPath);
    assert.equal(bundleManifest.offline, true);
    assert.equal(bundleManifest.authRequired, false);
    assert.equal(bundleManifest.writeback, false);
    assert.equal(bundleManifest.summary.projectCount, 2);
    assert.equal(bundleManifest.summary.ownerReadinessItemCount, 2);
    assert.equal(bundleManifest.summary.ownerWorkloadCount, 2);
    assert.equal(bundleManifest.summary.staleProjectCount, 1);
    assert.equal(bundleManifest.gates.risk.ok, true);
    assert.equal(bundleManifest.gates.ownerReadiness.enabled, false);
    assert.deepEqual(bundleManifest.files.map((file) => file.fileName).sort(), bundleFiles.slice().sort());
    assert.ok(bundleManifest.files.every((file) => fs.existsSync(file.path)));
    assert.ok(bundleManifest.limits.some((item) => item.includes("does not upload")));

    const bundleRepeat = run(["portfolio", portfolioDir, "--owners", ownersPath, "--bundle-out", bundleOut, "--json"]);
    assert.equal(bundleRepeat.status, 1);
    expectJsonError(bundleRepeat, "cli_error", /refusing to overwrite existing bundle files without --force/);

    const bundleForce = run(["portfolio", portfolioDir, "--owners", ownersPath, "--bundle-out", bundleOut, "--force"]);
    assert.equal(bundleForce.status, 0, bundleForce.stderr);
    assert.equal(bundleForce.stdout, "");

    const dirtyBundleOut = path.join(tempDir, "portfolio-dirty-bundle");
    fs.mkdirSync(dirtyBundleOut, { recursive: true });
    fs.writeFileSync(path.join(dirtyBundleOut, "keep.txt"), "do not mix with generated bundle", "utf-8");
    const dirtyBundle = run(["portfolio", portfolioDir, "--owners", ownersPath, "--bundle-out", dirtyBundleOut, "--force", "--json"]);
    assert.equal(dirtyBundle.status, 1);
    expectJsonError(dirtyBundle, "cli_error", /unrelated files: keep\.txt/);

    const bundleConflict = run(["portfolio", portfolioDir, "--owners", ownersPath, "--bundle-out", bundleOut, "--out", markdownOut, "--json"]);
    assert.equal(bundleConflict.status, 1);
    expectJsonError(bundleConflict, "cli_error", /--bundle-out cannot be used with --out/);

    const failOn = run(["portfolio", portfolioDir, "--json", "--fail-on", "high"]);
    assert.equal(failOn.status, 2, failOn.stderr);
    const failReport = JSON.parse(failOn.stdout);
    assert.equal(failReport.ok, false);
    assert.equal(failReport.gate.failOn, "high");
    assert.equal(failReport.gate.scope, "project_latest_transitions");
    assert.equal(failReport.gate.failedProjectCount, 2);
    assert.ok(failReport.gate.failedFindingCount > 0);

    const empty = run(["portfolio", emptyDir, "--json"]);
    assert.equal(empty.status, 1);
    expectJsonError(empty, "invalid_report", /expected at least two history JSON reports/);

    fs.writeFileSync(invalid, "{not-json", "utf-8");
    const invalidReport = run(["portfolio", portfolioDir, "--json"]);
    assert.equal(invalidReport.status, 1);
    expectJsonError(invalidReport, "invalid_report", /invalid report history/);
    fs.rmSync(invalid, { force: true });

    fs.writeFileSync(invalidOwners, JSON.stringify({
      historiesDir: portfolioDir,
      projects: {}
    }, null, 2));
    const missingSchemaOwners = run(["portfolio", portfolioDir, "--owners", invalidOwners, "--json"]);
    assert.equal(missingSchemaOwners.status, 1);
    expectJsonError(missingSchemaOwners, "invalid_config", /schemaVersion must be portfolio-owners\.v1/);

    fs.writeFileSync(invalidOwners, JSON.stringify({
      schemaVersion: "android-validation-task-owners.v1",
      historiesDir: portfolioDir,
      projects: {}
    }, null, 2));
    const wrongSchemaOwners = run(["portfolio", portfolioDir, "--owners", invalidOwners, "--json"]);
    assert.equal(wrongSchemaOwners.status, 1);
    expectJsonError(wrongSchemaOwners, "invalid_config", /schemaVersion must be portfolio-owners\.v1/);

    fs.writeFileSync(invalidOwners, JSON.stringify({
      schemaVersion: "portfolio-owners.v1",
      projects: {}
    }, null, 2));
    const missingHistoriesDirOwners = run(["portfolio", portfolioDir, "--owners", invalidOwners, "--json"]);
    assert.equal(missingHistoriesDirOwners.status, 1);
    expectJsonError(missingHistoriesDirOwners, "invalid_config", /historiesDir must be a string/);

    fs.writeFileSync(invalidOwners, JSON.stringify({
      schemaVersion: "portfolio-owners.v1",
      historiesDir: path.join(tempDir, "other-portfolio"),
      projects: {}
    }, null, 2));
    const wrongHistoriesDirOwners = run(["portfolio", portfolioDir, "--owners", invalidOwners, "--json"]);
    assert.equal(wrongHistoriesDirOwners.status, 1);
    expectJsonError(wrongHistoriesDirOwners, "invalid_config", /historiesDir must match current histories directory/);

    fs.writeFileSync(invalidOwners, JSON.stringify({
      schemaVersion: "portfolio-owners.v1",
      historiesDir: portfolioDir,
      projects: {
        "   ": {
          owner: "alice",
          team: "client"
        }
      }
    }, null, 2));
    const blankProjectIdOwners = run(["portfolio", portfolioDir, "--owners", invalidOwners, "--json"]);
    assert.equal(blankProjectIdOwners.status, 1);
    expectJsonError(blankProjectIdOwners, "invalid_config", /projectId must not be blank/);

    fs.writeFileSync(invalidOwners, JSON.stringify({
      schemaVersion: "portfolio-owners.v1",
      historiesDir: portfolioDir,
      projects: {
        "project-a-history": {
          owner: "alice",
          team: "client"
        },
        " project-a-history ": {
          owner: "bob",
          team: "platform"
        }
      }
    }, null, 2));
    const duplicateProjectIdOwners = run(["portfolio", portfolioDir, "--owners", invalidOwners, "--json"]);
    assert.equal(duplicateProjectIdOwners.status, 1);
    expectJsonError(duplicateProjectIdOwners, "invalid_config", /duplicate projectId after trimming: project-a-history/);

    fs.writeFileSync(invalidOwners, JSON.stringify({
      schemaVersion: "portfolio-owners.v1",
      historiesDir: portfolioDir,
      projects: {
        "project-a-history": {
          status: "late"
        }
      }
    }, null, 2));
    const badOwners = run(["portfolio", portfolioDir, "--owners", invalidOwners, "--json"]);
    assert.equal(badOwners.status, 1);
    expectJsonError(badOwners, "invalid_config", /invalid portfolio owners/);

    fs.writeFileSync(invalidOwners, JSON.stringify({
      schemaVersion: "portfolio-owners.v1",
      historiesDir: portfolioDir,
      projects: {
        "project-a-history": {
          owner: null
        }
      }
    }, null, 2));
    const nullOwner = run(["portfolio", portfolioDir, "--owners", invalidOwners, "--json"]);
    assert.equal(nullOwner.status, 1);
    expectJsonError(nullOwner, "invalid_config", /project project-a-history\.owner must be a string/);

    const missing = run(["portfolio", "--json"]);
    assert.equal(missing.status, 1);
    expectJsonError(missing, "missing_argument", /portfolio requires <historiesDir>/);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("config disables rules, overrides severity and provides default fail-on", () => {
  const configured = run(["scan", "examples/harmonyos-entry", "--json", "--config", "examples/team-ci-config.json"]);
  assert.equal(configured.status, 2);
  const report = JSON.parse(configured.stdout);
  assert.equal(report.config.failOn, "critical");
  assert.ok(report.config.disabledRules.includes("dependency.sdk_matrix_risk"));
  assert.equal(report.config.severityOverrides["config.build_profile_signing"].from, "high");
  assert.equal(report.config.severityOverrides["config.build_profile_signing"].to, "medium");
  assert.ok(!report.findings.some((finding) => finding.ruleId === "dependency.sdk_matrix_risk"));
  const signing = report.findings.find((finding) => finding.ruleId === "config.build_profile_signing");
  assert.equal(signing.severity, "medium");
  assert.equal(signing.originalSeverity, "high");
  assert.equal(signing.properties.originalSeverity, "high");

  const noCritical = run(["scan", "examples/harmonyos-weak-privacy", "--json", "--config", "examples/team-ci-config.json"]);
  assert.equal(noCritical.status, 0, noCritical.stderr);
  const noCriticalReport = JSON.parse(noCritical.stdout);
  assert.equal(noCriticalReport.config.failOn, "critical");
  assert.ok(noCriticalReport.findings.some((finding) => finding.severity === "high"));
});

test("config rejects unknown rules and invalid severities", () => {
  const tempDir = makeTempDir();
  const unknownRuleConfig = path.join(tempDir, "invalid-config.json");
  const invalidSeverityConfig = path.join(tempDir, "invalid-severity-config.json");
  try {
    fs.writeFileSync(unknownRuleConfig, JSON.stringify({
      rules: {
        "does.not.exist": { enabled: false }
      }
    }));
    fs.writeFileSync(invalidSeverityConfig, JSON.stringify({
      rules: {
        "config.build_profile_signing": { severity: "urgent" }
      }
    }));

    const unknown = run(["scan", "examples/harmonyos-entry", "--json", "--config", unknownRuleConfig]);
    assert.equal(unknown.status, 1);
    expectJsonError(unknown, "invalid_config", /unknown config rule: does\.not\.exist/);

    const invalid = run(["scan", "examples/harmonyos-entry", "--json", "--config", invalidSeverityConfig]);
    assert.equal(invalid.status, 1);
    expectJsonError(invalid, "invalid_config", /invalid severity for rule config\.build_profile_signing: urgent/);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("markdown output writes a report file", () => {
  const tempDir = makeTempDir();
  const out = path.join(tempDir, "report.md");
  try {
    const result = run(["scan", "examples/flutter-hybrid", "--format", "markdown", "--out", out]);
    assert.equal(result.status, 0, result.stderr);
    const markdown = fs.readFileSync(out, "utf-8");
    assert.match(markdown, /鸿蒙迁移雷达扫描报告/);
    assert.match(markdown, /证据/);
    assert.match(markdown, /来源/);
    assert.match(markdown, /来源等级/);
    assert.match(markdown, /webview_flutter/);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("action-plan output turns findings into prioritized repair tasks", () => {
  const tempDir = makeTempDir();
  const baseline = path.join(tempDir, "partial-baseline.json");
  const out = path.join(tempDir, "action-plan.md");
  try {
    const scan = run(["scan", "examples/harmonyos-entry", "--json"]);
    assert.equal(scan.status, 0, scan.stderr);
    const report = JSON.parse(scan.stdout);
    const existingFinding = report.findings.find((finding) => finding.ruleId === "project.harmony_structure");
    assert.ok(existingFinding);
    fs.writeFileSync(baseline, JSON.stringify({
      tool: report.tool,
      version: report.version,
      generatedAt: report.generatedAt,
      projectPath: report.projectPath,
      summary: report.summary,
      scan: report.scan,
      findings: [existingFinding]
    }, null, 2));

    const result = run(["scan", "examples/harmonyos-entry", "--format", "action-plan", "--baseline", baseline, "--out", out]);
    assert.equal(result.status, 0, result.stderr);
    const plan = fs.readFileSync(out, "utf-8");
    assert.match(plan, /鸿蒙迁移雷达行动计划/);
    assert.match(plan, /## P0 立即处理/);
    assert.match(plan, /## P1 本周处理/);
    assert.match(plan, /## P2 后续验证/);
    assert.match(plan, /负责人建议/);
    assert.match(plan, /验收口径/);
    assert.match(plan, /检查项/);
    assert.match(plan, /来源/);
    assert.match(plan, /来源等级/);
    assert.match(plan, /internal\.sdk_risk_matrix|official\.module_config/);
    assert.match(plan, /建立 WebView 专项测试页/);
    assert.match(plan, /证据/);
    assert.match(plan, /`webview\.detected`/);
    assert.match(plan, /`project\.harmony_structure`/);
    assert.match(plan, /Baseline 状态：new/);
    assert.match(plan, /Baseline 状态：existing/);
    assert.ok(plan.indexOf("Baseline 状态：new") < plan.indexOf("Baseline 状态：existing"));
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("sarif output writes CI-consumable locations", () => {
  const tempDir = makeTempDir();
  const out = path.join(tempDir, "report.sarif");
  try {
    const result = run(["scan", "examples/harmonyos-entry", "--format", "sarif", "--out", out]);
    assert.equal(result.status, 0, result.stderr);
    const sarif = JSON.parse(fs.readFileSync(out, "utf-8"));
    assert.equal(sarif.version, "2.1.0");
    const rules = sarif.runs[0].tool.driver.rules;
    const results = sarif.runs[0].results;
    const ruleIds = rules.map((rule) => rule.id);
    assert.equal(new Set(ruleIds).size, ruleIds.length);
    assert.ok(rules.some((rule) => rule.id === "permission.sensitive"));
    const metadataRule = rules.find((rule) => rule.id === "permission.sensitive_missing_metadata");
    assert.equal(metadataRule.properties.permissionSensitivity, "sensitive");
    const paymentRule = rules.find((rule) => rule.id === "dependency.payment_sdk");
    assert.equal(paymentRule.properties.dependencyKind, "payment_or_iap");
    const sdkMatrixRule = rules.find((rule) => rule.id === "dependency.sdk_matrix_risk");
    assert.equal(sdkMatrixRule.properties.source, "sdk-risk-matrix");
    assert.ok(sdkMatrixRule.properties.sourceRefs.includes("internal.sdk_risk_matrix"));
    assert.ok(sdkMatrixRule.properties.sourceRefs.includes("official.harmonyos_sdk"));
    assert.ok(sdkMatrixRule.properties.sourceRefs.includes("official.submit_app"));
    assert.ok(sdkMatrixRule.properties.sourceRefs.includes("official.developer_testing"));
    assert.ok(sdkMatrixRule.properties.sourceRefs.includes("official.huawei_iap"));
    assert.ok(sdkMatrixRule.properties.sourceRefs.includes("official.android_play_billing"));
    assert.ok(sdkMatrixRule.properties.sourceRefs.includes("official.mlkit_barcode_scanning"));
    assert.ok(sdkMatrixRule.properties.sourceRefs.includes("official.huawei_scan_kit"));
    assert.ok(sdkMatrixRule.properties.sourceRefs.includes("official.android_biometric_auth"));
    assert.ok(sdkMatrixRule.properties.sourceRefs.includes("official.android_keystore"));
    assert.ok(sdkMatrixRule.properties.sourceRefs.includes("official.androidx_security_crypto"));
    assert.ok(sdkMatrixRule.properties.sources.some((source) => source.id === "internal.sdk_risk_matrix"));
    assert.ok(sdkMatrixRule.properties.sources.some((source) => source.id === "official.harmonyos_sdk"));
    assert.deepEqual(sdkMatrixRule.properties.sourceSummary, expectedSourceSummary(sdkMatrixRule.properties.sources));
    assert.equal(sdkMatrixRule.properties.sourceSummary.decisionGrade, "strong");
    assert.ok(results.some((item) => {
      return item.ruleId === "permission.sensitive" &&
        item.locations[0].physicalLocation.artifactLocation.uri.includes("module.json5") &&
        item.locations[0].physicalLocation.region.startLine >= 1;
    }));
    const metadataResult = results.find((item) => item.ruleId === "permission.sensitive_missing_metadata");
    assert.equal(metadataResult.properties.permissionSensitivity, "sensitive");
    assert.equal(metadataResult.properties.remediation.owner, "上架/合规负责人");
    assert.ok(metadataResult.properties.sourceRefs.includes("official.module_config"));
    assert.ok(metadataResult.properties.sources.some((source) => source.id === "official.module_config"));
    assert.deepEqual(metadataResult.properties.sourceSummary, expectedSourceSummary(metadataResult.properties.sources));
    assert.equal(metadataResult.properties.sourceSummary.decisionGrade, "strong");
    assert.ok(metadataResult.properties.fingerprint);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("package dry-run includes runtime files and excludes test artifacts", () => {
  const result = runNpm(["pack", "--dry-run", "--json"]);
  assert.equal(result.status, 0, result.stderr);
  const payload = JSON.parse(result.stdout);
  assert.equal(payload.length, 1);
  const files = payload[0].files.map((file) => file.path.replace(/\\/g, "/"));
  for (const required of [
    "bin/harmonyos-radar.js",
    "src/cli.js",
    "src/scanner.js",
    "src/rules.js",
    "src/reporters.js",
    "src/materials.js",
    "src/profile.js",
    "src/compare.js",
    "src/history.js",
    "src/portfolio.js",
    "src/roadmap.js",
    "src/jsonLike.js",
    "data/source-registry.json",
    "data/product-roadmap.json",
    "data/sdk-risk-matrix.json",
    "README.md",
    "DEPLOYMENT.md",
    "CHANGELOG.md",
    "RELEASE_CHECKLIST.md",
    "SPEC.md",
    "REQUIREMENTS.md",
    "ACCEPTANCE_CRITERIA.md",
    "ARCHITECTURE.md",
    "RULE_MODEL.md",
    "TEST_PLAN.md"
  ]) {
    assert.ok(files.includes(required), `missing package file: ${required}`);
  }
  assert.ok(!files.some((file) => file === "tests/cli.test.js" || file.startsWith("tests/")), "package must not include tests");
  assert.ok(!files.some((file) => file.startsWith("research/")), "package must not include research artifacts");
  assert.ok(!files.some((file) => file.startsWith("scripts/")), "package must not include local release scripts");
  assert.ok(!files.some((file) => /^0\d_/.test(file)), "package must not include local planning drafts");
  assert.ok(!files.some((file) => file === "tmp-report.md" || file === "tmp-report.sarif" || file.startsWith("tmp-")), "package must not include tmp artifacts");
});

test("release smoke installs tarball in a temporary consumer and runs installed CLI", () => {
  assert.equal(PACKAGE.scripts["release:smoke"], "node scripts/release-smoke.js");
  assert.ok(PACKAGE.scripts["release:check"].includes("npm run --silent release:smoke -- --json"));
  const result = runNpm(["run", "--silent", "release:smoke", "--", "--json"]);
  assert.equal(result.status, 0, result.stderr || result.stdout);
  const payload = JSON.parse(result.stdout);
  assert.equal(payload.ok, true);
  assert.equal(payload.packageName, PACKAGE.name);
  assert.equal(payload.version, PACKAGE.version);
  assert.equal(payload.tempDir, null);
  assert.equal(payload.checks.doctor.packageName, PACKAGE.name);
  assert.equal(payload.checks.doctor.bin, Object.keys(PACKAGE.bin)[0]);
  assert.equal(payload.checks.doctor.version, PACKAGE.version);
  assert.ok(payload.checks.doctor.ruleCount > 0);
  assert.ok(payload.checks.doctor.sourceCount > 0);
  assert.equal(payload.checks.doctor.summaryFailed, 0);
  assert.ok(payload.checks.doctor.checkCount >= 10);
  assert.equal(payload.checks.doctor.packageFilesBoundaryOk, true);
  assert.equal(payload.checks.doctor.changelogVersionOk, true);
  assert.equal(payload.checks.doctor.releaseGatesDefinedOk, true);
  assert.ok(payload.checks.doctor.sddDocumentCount >= 6);
  assert.equal(payload.checks.doctor.offline, true);
  assert.equal(payload.checks.doctor.authRequired, false);
  assert.ok(payload.checks.manifest.commandCount > 0);
  assert.ok(payload.checks.manifest.packageFileCount > 0);
  assert.ok(payload.checks.manifest.ruleCoverageTotalRules > 0);
  assert.equal(payload.checks.manifest.ruleCoverageAreaCount, 4);
  assert.equal(payload.checks.manifest.ruleCoverageImpactCount, 3);
  assert.ok(payload.checks.manifest.highOrCriticalRuleCount > 0);
  assert.equal(payload.checks.manifest.sourceCoverageGateOk, true);
  assert.equal(payload.checks.roadmap.status, "ready_with_limits");
  assert.equal(payload.checks.roadmap.productStatusSource, "data/product-roadmap.json");
  assert.ok(payload.checks.roadmap.shippedCapabilities > 0);
  assert.ok(payload.checks.roadmap.partialCapabilities > 0);
  assert.ok(payload.checks.roadmap.plannedCapabilities > 0);
  assert.equal(payload.checks.roadmap.sourceCoverageGateOk, true);
  assert.ok(payload.checks.roadmap.gateCount > 0);
  assert.equal(payload.checks.profile.primaryStack, "HarmonyOS");
  assert.ok(payload.checks.profile.stackCount > 0);
  assert.ok(payload.checks.profile.riskSurfaceCount > 0);
  assert.ok(payload.checks.profile.findingCount > 0);
  assert.equal(payload.checks.profile.manualInputRequired, false);
  assert.equal(payload.checks.profile.offline, true);
  assert.equal(payload.checks.sourcesVerify.ok, true);
  assert.equal(payload.checks.sourcesVerify.failed, 0);
  assert.equal(payload.checks.sourcesVerify.warnings, 0);
  assert.ok(payload.checks.scan.findingCount > 0);
  assert.ok(payload.checks.scan.detectedFileCount > 0);
  assert.ok(payload.checks.compare.baseFindings > 0);
  assert.ok(payload.checks.compare.currentFindings > 0);
  assert.ok(payload.checks.compare.newFindings > 0);
  assert.equal(payload.checks.compare.failOnHighExit, 2);
  assert.equal(payload.checks.compare.markdownWritten, true);
  assert.equal(payload.checks.history.reportCount, 2);
  assert.equal(payload.checks.history.transitionCount, 1);
  assert.ok(payload.checks.history.latestNewFindings > 0);
  assert.equal(payload.checks.history.failOnHighExit, 2);
  assert.equal(payload.checks.history.markdownWritten, true);
  assert.equal(payload.checks.portfolio.projectCount, 2);
  assert.ok(payload.checks.portfolio.totalLatestNewFindings > 0);
  assert.equal(payload.checks.portfolio.regressionProjectCount, 2);
  assert.ok(payload.checks.portfolio.recurringRuleCount > 0);
  assert.equal(payload.checks.portfolio.assignedProjectCount, 1);
  assert.equal(payload.checks.portfolio.unassignedProjectCount, 1);
  assert.equal(payload.checks.portfolio.placeholderProjectCount, 0);
  assert.equal(payload.checks.portfolio.staleProjectCount, 1);
  assert.equal(payload.checks.portfolio.ownersWrongSchemaCode, "invalid_config");
  assert.equal(payload.checks.portfolio.ownersWrongHistoriesDirCode, "invalid_config");
  assert.equal(payload.checks.portfolio.ownersTrimmedHistoriesDirAssignedProjectCount, 1);
  assert.equal(payload.checks.portfolio.ownersTrimmedFieldsOwner, "migration-owner-a");
  assert.equal(payload.checks.portfolio.ownersTrimmedFieldsTeam, "client");
  assert.equal(payload.checks.portfolio.ownersMissingTeamGateExit, 2);
  assert.equal(payload.checks.portfolio.ownersMissingTeamAssignedProjectCount, 0);
  assert.equal(payload.checks.portfolio.ownersMissingTeamFailedProjectCount, 2);
  assert.equal(payload.checks.portfolio.ownersBlankTeamGateExit, 2);
  assert.equal(payload.checks.portfolio.ownersBlankTeamAssignedProjectCount, 0);
  assert.equal(payload.checks.portfolio.ownersBlankTeamFailedProjectCount, 2);
  assert.equal(payload.checks.portfolio.ownersTemplateAssignedProjectCount, 0);
  assert.equal(payload.checks.portfolio.ownersTemplatePlaceholderProjectCount, 2);
  assert.equal(payload.checks.portfolio.ownersTemplateOwnerGateExit, 2);
  assert.equal(payload.checks.portfolio.ownerGapExit, 2);
  assert.equal(payload.checks.portfolio.ownerGateFailedProjectCount, 2);
  assert.equal(payload.checks.portfolio.ownerReadinessItemCount, 2);
  assert.equal(payload.checks.portfolio.ownersTemplateReadinessItemCount, 2);
  assert.equal(payload.checks.portfolio.ownerReadinessHandoffIdCount, 2);
  assert.equal(payload.checks.portfolio.ownerWorkloadJsonlWritten, true);
  assert.equal(payload.checks.portfolio.ownerWorkloadCsvWritten, true);
  assert.equal(payload.checks.portfolio.ownerWorkloadItemCount, 2);
  assert.equal(payload.checks.portfolio.ownerReadinessJsonlWritten, true);
  assert.equal(payload.checks.portfolio.ownerReadinessCsvWritten, true);
  assert.equal(payload.checks.portfolio.bundleWritten, true);
  assert.equal(payload.checks.portfolio.bundleFileCount, 9);
  assert.equal(payload.checks.portfolio.bundleOwnerReadinessItemCount, 2);
  assert.equal(payload.checks.portfolio.ownersTemplateProjectCount, 2);
  assert.equal(payload.checks.portfolio.ownersTemplateWritten, true);
  assert.equal(payload.checks.portfolio.ownerWorkloadCount, 2);
  assert.equal(payload.checks.portfolio.unassignedWorkloadProjectCount, 1);
  assert.equal(payload.checks.portfolio.failOnHighExit, 2);
  assert.equal(payload.checks.portfolio.markdownWritten, true);
  assert.equal(payload.checks.portfolio.jsonlWritten, true);
  assert.equal(payload.checks.portfolio.csvWritten, true);
  assert.ok(payload.checks.materials.androidComponentCount > 0);
  assert.ok(payload.checks.materials.androidWebViewSignalCount > 0);
  assert.ok(payload.checks.materials.webViewValidationIssueCount > 0);
  assert.ok(payload.checks.materials.androidLocationSignalCount > 0);
  assert.ok(payload.checks.materials.locationValidationIssueCount > 0);
  assert.ok(payload.checks.materials.androidShareIntentCount > 0);
  assert.ok(payload.checks.materials.shareIntentValidationIssueCount > 0);
  assert.ok(payload.checks.materials.androidNotificationSignalCount > 0);
  assert.ok(payload.checks.materials.notificationPushValidationIssueCount > 0);
  assert.ok(payload.checks.materials.androidProviderBoundaryCount > 0);
  assert.ok(payload.checks.materials.androidStorageSignalCount > 0);
  assert.ok(payload.checks.materials.androidMapSignalCount > 0);
  assert.ok(payload.checks.materials.mapValidationIssueCount > 0);
  assert.equal(payload.checks.materials.firebaseAnalyticsMatrix, true);
  assert.equal(payload.checks.materials.firebaseCrashlyticsMatrix, true);
  assert.equal(payload.checks.materials.googleMobileAdsMatrix, true);
  assert.ok(payload.checks.materials.sdkRuntimeSignalCount >= 25);
  assert.equal(payload.checks.materials.sdkOperationalChecklistCount, 3);
  assert.equal(payload.checks.materials.sdkRuntimeValidationIssueCount, 0);
  assert.equal(payload.checks.materials.sdkRuntimeValidationReadyCount, 3);
  assert.equal(payload.checks.materials.firebaseAnalyticsTopLevelRuntimeSignals, true);
  assert.equal(payload.checks.materials.firebaseAnalyticsConsentRuntimeSignal, true);
  assert.equal(payload.checks.materials.firebaseCrashlyticsTopLevelRuntimeSignals, true);
  assert.equal(payload.checks.materials.firebaseCrashlyticsUnsentReportRuntimeSignal, true);
  assert.equal(payload.checks.materials.googleMobileAdsTopLevelRuntimeSignals, true);
  assert.equal(payload.checks.materials.googleMobileAdsAppliedRequestConfiguration, true);
  assert.equal(payload.checks.materials.googleMobileAdsPrivacyRuntimeSignal, true);
  assert.equal(payload.checks.materials.firebaseAnalyticsOperationalChecklist, true);
  assert.equal(payload.checks.materials.firebaseAnalyticsRuntimeSignals, true);
  assert.equal(payload.checks.materials.firebaseAnalyticsRuntimeValidationReady, true);
  assert.equal(payload.checks.materials.firebaseCrashlyticsOperationalChecklist, true);
  assert.equal(payload.checks.materials.firebaseCrashlyticsRuntimeSignals, true);
  assert.equal(payload.checks.materials.firebaseCrashlyticsRuntimeValidationReady, true);
  assert.equal(payload.checks.materials.googleMobileAdsOperationalChecklist, true);
  assert.equal(payload.checks.materials.googleMobileAdsRuntimeSignals, true);
  assert.equal(payload.checks.materials.googleMobileAdsRuntimeValidationReady, true);
  assert.equal(payload.checks.materials.sdkRuntimeGapIssueCount, SDK_RUNTIME_VALIDATION_GAP_COUNT);
  assert.equal(payload.checks.materials.sdkRuntimeGapReadyCount, 0);
  assert.equal(payload.checks.materials.sdkRuntimeGapTaskCount, SDK_RUNTIME_VALIDATION_GAP_COUNT);
  assert.equal(payload.checks.materials.sdkRuntimeGapAndroidValidationTaskCount, ANDROID_VALIDATION_TASK_WITH_SDK_RUNTIME_GAPS_COUNT);
  assert.equal(payload.checks.materials.sdkRuntimeGapAnalyticsMissingCollectionToggle, true);
  assert.equal(payload.checks.materials.sdkRuntimeGapCrashMissingCollectionToggle, true);
  assert.equal(payload.checks.materials.sdkRuntimeGapAdsMissingRequestConfiguration, true);
  assert.ok(payload.checks.materials.accountAuthChecklistCount > 0);
  assert.ok(payload.checks.materials.arktsWebViewSignalCount > 0);
  assert.equal(payload.checks.materials.arktsWebViewValidationSignalCount, 0);
  assert.ok(payload.checks.materials.arktsWebViewValidationIssueCount > 0);
  assert.ok(payload.checks.materials.arktsWebViewMaterialRowCount > 0);
  assert.ok(payload.checks.materials.arktsWebViewValidationTaskCount > 0);
  assert.ok(payload.checks.materials.arktsLocationSignalCount > 0);
  assert.equal(payload.checks.materials.arktsLocationValidationSignalCount, 0);
  assert.ok(payload.checks.materials.arktsLocationValidationIssueCount > 0);
  assert.ok(payload.checks.materials.arktsLocationMaterialRowCount > 0);
  assert.ok(payload.checks.materials.arktsLocationValidationTaskCount > 0);
  assert.ok(payload.checks.materials.arktsAccountAuthUsageCount > 0);
  assert.ok(payload.checks.materials.arktsAccountAuthChecklistCount > 0);
  assert.ok(payload.checks.materials.arktsAccountAuthValidationSignalCount > 0);
  assert.ok(payload.checks.materials.arktsAccountAuthValidationIssueCount > 0);
  assert.ok(payload.checks.materials.arktsAccountAuthChecklistValidationIssueCount > 0);
  assert.ok(payload.checks.materials.arktsNotificationSignalCount > 0);
  assert.ok(payload.checks.materials.arktsNotificationValidationSignalCount > 0);
  assert.ok(payload.checks.materials.arktsNotificationValidationIssueCount > 0);
  assert.ok(payload.checks.materials.arktsNotificationMaterialRowCount > 0);
  assert.ok(payload.checks.materials.arktsNotificationValidationTaskCount > 0);
  assert.ok(payload.checks.materials.arktsStorageFileSignalCount > 0);
  assert.ok(payload.checks.materials.arktsStorageFileValidationSignalCount > 0);
  assert.ok(payload.checks.materials.arktsStorageFileValidationIssueCount > 0);
  assert.ok(payload.checks.materials.arktsStorageFileMaterialRowCount > 0);
  assert.ok(payload.checks.materials.arktsStorageFileValidationTaskCount > 0);
  assert.ok(payload.checks.materials.arktsNetworkRequestSignalCount > 0);
  assert.equal(payload.checks.materials.arktsNetworkRequestValidationSignalCount, 1);
  assert.ok(payload.checks.materials.arktsNetworkRequestValidationIssueCount > 0);
  assert.ok(payload.checks.materials.arktsNetworkRequestMaterialRowCount > 0);
  assert.ok(payload.checks.materials.arktsNetworkRequestValidationTaskCount > 0);
  assert.ok(payload.checks.materials.arktsMicrophoneGapCount > 0);
  assert.equal(payload.checks.materials.arktsPermissionGapJsonlWritten, true);
  assert.equal(payload.checks.materials.arktsPermissionGapCsvWritten, true);
  assert.ok(payload.checks.materials.arktsPermissionGapExportRowCount > 0);
  assert.ok(payload.checks.materials.arktsPermissionGapExportMicrophoneRows > 0);
  assert.equal(payload.checks.materials.arktsPermissionGapOwnersTemplateWritten, true);
  assert.ok(payload.checks.materials.arktsPermissionGapOwnersTemplateGapCount > 0);
  assert.equal(payload.checks.materials.arktsPermissionGapOwnersTemplateAssignedGapCount, 0);
  assert.equal(payload.checks.materials.arktsPermissionGapOwnersTemplatePlaceholderGapCount, payload.checks.materials.arktsPermissionGapOwnersTemplateGapCount);
  assert.equal(payload.checks.materials.arktsPermissionGapOwnersTemplateGateExit, 2);
  assert.equal(payload.checks.materials.arktsPermissionGapOwnerGateFailedGapCount, payload.checks.materials.arktsPermissionGapOwnersTemplateGapCount);
  assert.equal(payload.checks.materials.arktsPermissionGapOwnersReadyAssignedGapCount, payload.checks.materials.arktsPermissionGapOwnersTemplateGapCount);
  assert.equal(payload.checks.materials.arktsPermissionGapOwnersReadyGateOk, true);
  assert.equal(payload.checks.materials.arktsPermissionGapOwnersWrongSchemaCode, "invalid_config");
  assert.equal(payload.checks.materials.arktsPermissionGapOwnersWrongProjectPathCode, "invalid_config");
  assert.equal(payload.checks.materials.arktsPermissionGapOwnersPartialAssignedGapCount, 1);
  assert.equal(payload.checks.materials.arktsPermissionGapOwnersPartialUnassignedGapCount, payload.checks.materials.arktsPermissionGapOwnersTemplateGapCount - 1);
  assert.equal(payload.checks.materials.arktsPermissionGapOwnersPartialStaleGapCount, 1);
  assert.equal(payload.checks.materials.arktsPermissionGapOwnerPartialStaleGapIdCount, 1);
  assert.equal(payload.checks.materials.arktsPermissionGapOwnerReadinessJsonlWritten, true);
  assert.equal(payload.checks.materials.arktsPermissionGapOwnerReadinessCsvWritten, true);
  assert.equal(payload.checks.materials.arktsPermissionGapOwnerReadinessJsonlRowCount, payload.checks.materials.arktsPermissionGapOwnersTemplateGapCount);
  assert.equal(payload.checks.materials.arktsPermissionGapOwnerReadinessJsonlStaleRowCount, 1);
  assert.equal(payload.checks.materials.arktsPermissionGapRowsWithOwnersAssignedCount, payload.checks.materials.arktsPermissionGapOwnersTemplateGapCount);
  assert.equal(payload.checks.materials.arktsPermissionGapEvidenceTemplateWritten, true);
  assert.equal(payload.checks.materials.arktsPermissionGapEvidenceTemplateGapCount, payload.checks.materials.arktsPermissionGapOwnersTemplateGapCount);
  assert.equal(payload.checks.materials.arktsPermissionGapEvidenceTemplateClosedGapCount, 0);
  assert.equal(payload.checks.materials.arktsPermissionGapEvidenceTemplatePlaceholderGapCount, payload.checks.materials.arktsPermissionGapEvidenceTemplateGapCount);
  assert.equal(payload.checks.materials.arktsPermissionGapEvidenceTemplateGateExit, 2);
  assert.equal(payload.checks.materials.arktsPermissionGapEvidenceGateFailedGapCount, payload.checks.materials.arktsPermissionGapEvidenceTemplateGapCount);
  assert.equal(payload.checks.materials.arktsPermissionGapEvidenceReadyClosedGapCount, payload.checks.materials.arktsPermissionGapEvidenceTemplateGapCount);
  assert.equal(payload.checks.materials.arktsPermissionGapEvidenceReadyGateOk, true);
  assert.equal(payload.checks.materials.arktsPermissionGapEvidenceWrongSchemaCode, "invalid_config");
  assert.equal(payload.checks.materials.arktsPermissionGapEvidenceWrongProjectPathCode, "invalid_config");
  assert.equal(payload.checks.materials.arktsPermissionGapEvidenceInvalidRefCaseCount, 3);
  assert.equal(payload.checks.materials.arktsPermissionGapEvidencePartialClosedGapCount, 1);
  assert.equal(payload.checks.materials.arktsPermissionGapEvidencePartialOpenGapCount, payload.checks.materials.arktsPermissionGapEvidenceTemplateGapCount - 1);
  assert.equal(payload.checks.materials.arktsPermissionGapEvidencePartialStaleGapCount, 1);
  assert.equal(payload.checks.materials.arktsPermissionGapEvidencePartialStaleGapIdCount, 1);
  assert.equal(payload.checks.materials.arktsPermissionGapEvidenceReadinessJsonlWritten, true);
  assert.equal(payload.checks.materials.arktsPermissionGapEvidenceReadinessCsvWritten, true);
  assert.equal(payload.checks.materials.arktsPermissionGapEvidenceReadinessJsonlRowCount, payload.checks.materials.arktsPermissionGapEvidenceTemplateGapCount);
  assert.equal(payload.checks.materials.arktsPermissionGapEvidenceReadinessJsonlStaleRowCount, 1);
  assert.equal(payload.checks.materials.arktsPermissionGapRowsWithEvidenceClosedCount, payload.checks.materials.arktsPermissionGapEvidenceTemplateGapCount);
  assert.ok(payload.checks.materials.arktsNetworkPermissionGapCount > 0);
  assert.ok(payload.checks.materials.arktsNetworkPermissionMaterialMissingCount > 0);
  assert.equal(payload.checks.materials.flutterMigrationTaskCount, FLUTTER_MIGRATION_TASK_COUNT);
  assert.equal(payload.checks.materials.flutterMigrationGapTaskCount, FLUTTER_MIGRATION_GAP_TASK_COUNT);
  assert.equal(payload.checks.materials.flutterMigrationReadyTaskCount, FLUTTER_MIGRATION_READY_TASK_COUNT);
  assert.equal(payload.checks.materials.flutterChannelContractCount, 4);
  assert.equal(payload.checks.materials.flutterChannelContractReadyCount, 1);
  assert.equal(payload.checks.materials.flutterChannelContractGapCount, 3);
  assert.equal(payload.checks.materials.flutterChannelApiUsageCount, 3);
  assert.equal(payload.checks.materials.flutterOhosApiHandlerCount, 3);
  assert.equal(payload.checks.materials.flutterPluginRegistrationSignalCount, 3);
  assert.equal(payload.checks.materials.flutterTargetDeviceEvidenceCount, 0);
  assert.equal(payload.checks.materials.flutterChannelRegistrationReadyCount, 1);
  assert.equal(payload.checks.materials.flutterChannelRegistrationGapCount, 3);
  assert.equal(payload.checks.materials.flutterTargetDeviceEvidenceReadyCount, 0);
  assert.equal(payload.checks.materials.flutterTargetDeviceEvidenceGapCount, 4);
  assert.equal(payload.checks.materials.flutterApiSurfaceReadyCount, 1);
  assert.equal(payload.checks.materials.flutterApiSurfaceGapCount, 2);
  assert.equal(payload.checks.materials.flutterApiSurfaceReviewHintCount, 4);
  assert.equal(payload.checks.materials.flutterApiSurfaceCapabilityHintCount, 5);
  assert.equal(payload.checks.materials.flutterApiSurfacePrivacyTopicHintCount, 6);
  assert.equal(payload.checks.materials.flutterEvidenceSampleTargetDeviceEvidenceCount, 2);
  assert.equal(payload.checks.materials.flutterEvidenceSampleTargetDeviceEvidenceReadyCount, 2);
  assert.equal(payload.checks.materials.flutterTaskJsonlWritten, true);
  assert.equal(payload.checks.materials.flutterTaskCsvWritten, true);
  assert.equal(payload.checks.materials.flutterTaskExportRowCount, FLUTTER_MIGRATION_TASK_COUNT);
  assert.equal(payload.checks.materials.flutterChannelContractsJsonlWritten, true);
  assert.equal(payload.checks.materials.flutterChannelContractsCsvWritten, true);
  assert.equal(payload.checks.materials.flutterChannelContractsRowCount, 4);
  assert.equal(payload.checks.materials.flutterChannelContractsReadyRowCount, 1);
  assert.equal(payload.checks.materials.flutterTaskOwnersTemplateWritten, true);
  assert.equal(payload.checks.materials.flutterTaskOwnersTemplateTaskCount, FLUTTER_MIGRATION_TASK_COUNT);
  assert.equal(payload.checks.materials.flutterTaskOwnersTemplateAssignedTaskCount, 0);
  assert.equal(payload.checks.materials.flutterTaskOwnersTemplatePlaceholderTaskCount, FLUTTER_MIGRATION_TASK_COUNT);
  assert.equal(payload.checks.materials.flutterTaskOwnersTemplateGateExit, 2);
  assert.equal(payload.checks.materials.flutterTaskOwnerGateFailedTaskCount, FLUTTER_MIGRATION_TASK_COUNT);
  assert.equal(payload.checks.materials.flutterTaskOwnerTemplateUnassignedTaskIdCount, FLUTTER_MIGRATION_TASK_COUNT);
  assert.equal(payload.checks.materials.flutterTaskOwnerTemplatePlaceholderTaskIdCount, FLUTTER_MIGRATION_TASK_COUNT);
  assert.equal(payload.checks.materials.flutterTaskOwnersReadyAssignedTaskCount, FLUTTER_MIGRATION_TASK_COUNT);
  assert.equal(payload.checks.materials.flutterTaskOwnersReadyGateOk, true);
  assert.equal(payload.checks.materials.flutterTaskOwnerReadyFailedTaskIdCount, 0);
  assert.equal(payload.checks.materials.flutterTaskOwnersWrongSchemaCode, "invalid_config");
  assert.equal(payload.checks.materials.flutterTaskOwnersWrongProjectPathCode, "invalid_config");
  assert.equal(payload.checks.materials.flutterTaskOwnersMissingTeamGateExit, 2);
  assert.equal(payload.checks.materials.flutterTaskOwnersMissingTeamAssignedTaskCount, FLUTTER_MIGRATION_TASK_COUNT - 1);
  assert.equal(payload.checks.materials.flutterTaskOwnersMissingTeamFailedTaskCount, 1);
  assert.equal(payload.checks.materials.flutterTaskOwnerMissingTeamUnassignedTaskIdCount, 1);
  assert.equal(payload.checks.materials.flutterTaskOwnersPartialAssignedTaskCount, 1);
  assert.equal(payload.checks.materials.flutterTaskOwnersPartialUnassignedTaskCount, FLUTTER_MIGRATION_TASK_COUNT - 1);
  assert.equal(payload.checks.materials.flutterTaskOwnersPartialStaleTaskCount, 1);
  assert.equal(payload.checks.materials.flutterTaskOwnerPartialUnassignedTaskIdCount, FLUTTER_MIGRATION_TASK_COUNT - 1);
  assert.equal(payload.checks.materials.flutterTaskOwnerPartialStaleTaskIdCount, 1);
  assert.equal(payload.checks.materials.flutterTaskOwnerReadinessJsonlWritten, true);
  assert.equal(payload.checks.materials.flutterTaskOwnerReadinessCsvWritten, true);
  assert.equal(payload.checks.materials.flutterTaskOwnerReadinessJsonlRowCount, FLUTTER_MIGRATION_TASK_COUNT);
  assert.equal(payload.checks.materials.flutterTaskOwnerReadinessJsonlStaleRowCount, 1);
  assert.equal(payload.checks.materials.flutterTaskEvidenceTemplateWritten, true);
  assert.equal(payload.checks.materials.flutterTaskEvidenceTemplateTaskCount, FLUTTER_MIGRATION_TASK_COUNT);
  assert.equal(payload.checks.materials.flutterTaskEvidenceTemplateClosedTaskCount, 0);
  assert.equal(payload.checks.materials.flutterTaskEvidenceTemplatePlaceholderTaskCount, FLUTTER_MIGRATION_TASK_COUNT);
  assert.equal(payload.checks.materials.flutterTaskEvidenceTemplateGateExit, 2);
  assert.equal(payload.checks.materials.flutterTaskEvidenceGateFailedTaskCount, FLUTTER_MIGRATION_TASK_COUNT);
  assert.equal(payload.checks.materials.flutterTaskEvidenceTemplateOpenTaskIdCount, FLUTTER_MIGRATION_TASK_COUNT);
  assert.equal(payload.checks.materials.flutterTaskEvidenceTemplatePlaceholderTaskIdCount, FLUTTER_MIGRATION_TASK_COUNT);
  assert.equal(payload.checks.materials.flutterTaskEvidenceReadyClosedTaskCount, FLUTTER_MIGRATION_TASK_COUNT);
  assert.equal(payload.checks.materials.flutterTaskEvidenceReadyGateOk, true);
  assert.equal(payload.checks.materials.flutterTaskEvidenceReadyFailedTaskIdCount, 0);
  assert.equal(payload.checks.materials.flutterTaskEvidenceWrongSchemaCode, "invalid_config");
  assert.equal(payload.checks.materials.flutterTaskEvidenceWrongProjectPathCode, "invalid_config");
  assert.equal(payload.checks.materials.flutterTaskEvidenceOutsideRefCode, "invalid_config");
  assert.equal(payload.checks.materials.flutterTaskEvidenceAbsoluteRefCode, "invalid_config");
  assert.equal(payload.checks.materials.flutterTaskEvidenceUrlRefCode, "invalid_config");
  assert.equal(payload.checks.materials.flutterTaskEvidenceBlankGateExit, 2);
  assert.equal(payload.checks.materials.flutterTaskEvidenceBlankClosedTaskCount, FLUTTER_MIGRATION_TASK_COUNT - 1);
  assert.equal(payload.checks.materials.flutterTaskEvidenceBlankFailedTaskCount, 1);
  assert.equal(payload.checks.materials.flutterTaskEvidenceBlankOpenTaskIdCount, 1);
  assert.equal(payload.checks.materials.flutterTaskEvidencePartialClosedTaskCount, 1);
  assert.equal(payload.checks.materials.flutterTaskEvidencePartialOpenTaskCount, FLUTTER_MIGRATION_TASK_COUNT - 1);
  assert.equal(payload.checks.materials.flutterTaskEvidencePartialMissingTaskCount, FLUTTER_MIGRATION_TASK_COUNT - 2);
  assert.equal(payload.checks.materials.flutterTaskEvidencePartialBlockedTaskCount, 1);
  assert.equal(payload.checks.materials.flutterTaskEvidencePartialStaleTaskCount, 1);
  assert.equal(payload.checks.materials.flutterTaskEvidencePartialOpenTaskIdCount, FLUTTER_MIGRATION_TASK_COUNT - 1);
  assert.equal(payload.checks.materials.flutterTaskEvidencePartialMissingTaskEvidenceIdCount, FLUTTER_MIGRATION_TASK_COUNT - 2);
  assert.equal(payload.checks.materials.flutterTaskEvidencePartialBlockedTaskIdCount, 1);
  assert.equal(payload.checks.materials.flutterTaskEvidencePartialStaleTaskIdCount, 1);
  assert.equal(payload.checks.materials.flutterTaskEvidenceReadinessItemCount, FLUTTER_MIGRATION_TASK_COUNT);
  assert.equal(payload.checks.materials.flutterTaskEvidenceJsonlWritten, true);
  assert.equal(payload.checks.materials.flutterTaskEvidenceJsonlClosedRowCount, 1);
  assert.equal(payload.checks.materials.flutterTaskEvidenceReadinessJsonlWritten, true);
  assert.equal(payload.checks.materials.flutterTaskEvidenceReadinessCsvWritten, true);
  assert.equal(payload.checks.materials.flutterTaskEvidenceReadinessJsonlRowCount, FLUTTER_MIGRATION_TASK_COUNT);
  assert.equal(payload.checks.materials.flutterTaskEvidenceReadinessJsonlStaleRowCount, 1);
  assert.equal(payload.checks.materials.flutterTaskReadinessMissingGateExit, 2);
  assert.equal(payload.checks.materials.flutterTaskReadinessMissingGateFailedTaskCount, FLUTTER_MIGRATION_TASK_COUNT);
  assert.equal(payload.checks.materials.flutterTaskReadinessReadyGateOk, true);
  assert.equal(payload.checks.materials.flutterTaskReadinessReadyGateReadyTaskIdCount, FLUTTER_MIGRATION_TASK_COUNT);
  assert.equal(payload.checks.materials.flutterTaskReadinessMissingTeamGateExit, 2);
  assert.equal(payload.checks.materials.flutterTaskReadinessMissingTeamFailedTaskCount, 1);
  assert.equal(payload.checks.materials.flutterTaskReadinessPartialGateExit, 2);
  assert.equal(payload.checks.materials.flutterTaskReadinessPartialGateFailedTaskCount, FLUTTER_MIGRATION_TASK_COUNT - 1);
  assert.equal(payload.checks.materials.flutterTaskReadinessPartialGateBlockedTaskIdCount, 1);
  assert.equal(payload.checks.materials.flutterTaskReadinessPartialGateOwnerAndEvidenceGapTaskIdCount, FLUTTER_MIGRATION_TASK_COUNT - 2);
  assert.equal(payload.checks.materials.flutterTaskReadinessJsonlWritten, true);
  assert.equal(payload.checks.materials.flutterTaskReadinessCsvWritten, true);
  assert.equal(payload.checks.materials.flutterTaskReadinessJsonlRowCount, FLUTTER_MIGRATION_TASK_COUNT);
  assert.equal(payload.checks.materials.flutterTaskReadinessReadyRowCount, 1);
  assert.equal(payload.checks.materials.flutterTaskReadinessBlockedRowCount, 1);
  assert.equal(payload.checks.materials.flutterApiSurfaceReviewTemplateWritten, true);
  assert.equal(payload.checks.materials.flutterApiSurfaceReviewTemplateReviewCount, FLUTTER_API_SURFACE_REVIEW_REQUIRED_COUNT);
  assert.equal(payload.checks.materials.flutterApiSurfaceReviewMissingGateExit, 2);
  assert.equal(payload.checks.materials.flutterApiSurfaceReviewMissingGateFailedReviewCount, FLUTTER_API_SURFACE_REVIEW_REQUIRED_COUNT);
  assert.equal(payload.checks.materials.flutterApiSurfaceReviewReadyClosedReviewCount, FLUTTER_API_SURFACE_REVIEW_REQUIRED_COUNT);
  assert.equal(payload.checks.materials.flutterApiSurfaceReviewReadyGateOk, true);
  assert.equal(payload.checks.materials.flutterApiSurfaceReviewReadyFailedReviewIdCount, 0);
  assert.equal(payload.checks.materials.flutterApiSurfaceReviewPartialClosedReviewCount, 1);
  assert.equal(payload.checks.materials.flutterApiSurfaceReviewPartialOpenReviewCount, FLUTTER_API_SURFACE_REVIEW_REQUIRED_COUNT - 1);
  assert.equal(payload.checks.materials.flutterApiSurfaceReviewPartialMissingReviewCount, FLUTTER_API_SURFACE_REVIEW_REQUIRED_COUNT - 2);
  assert.equal(payload.checks.materials.flutterApiSurfaceReviewPartialBlockedReviewCount, 1);
  assert.equal(payload.checks.materials.flutterApiSurfaceReviewPartialStaleReviewCount, 1);
  assert.equal(payload.checks.materials.flutterApiSurfaceReviewPartialGateExit, 2);
  assert.equal(payload.checks.materials.flutterApiSurfaceReviewPartialGateFailedReviewCount, FLUTTER_API_SURFACE_REVIEW_REQUIRED_COUNT);
  assert.equal(payload.checks.materials.flutterApiSurfaceReviewPartialGateBlockedReviewIdCount, 1);
  assert.equal(payload.checks.materials.flutterApiSurfaceReviewPartialGateStaleReviewIdCount, 1);
  assert.equal(payload.checks.materials.flutterApiSurfaceReviewReadinessJsonlWritten, true);
  assert.equal(payload.checks.materials.flutterApiSurfaceReviewReadinessCsvWritten, true);
  assert.equal(payload.checks.materials.flutterApiSurfaceReviewReadinessJsonlRowCount, FLUTTER_API_SURFACE_REVIEW_REQUIRED_COUNT);
  assert.equal(payload.checks.materials.flutterApiSurfaceReviewReadinessJsonlStaleRowCount, 1);
  assert.ok(payload.checks.materials.reactNativeBridgeMethodCount > 0);
  assert.ok(payload.checks.materials.reactNativeBridgeEventCount > 0);
  assert.ok(payload.checks.materials.reactNativeBridgeComponentCount > 0);
  assert.ok(payload.checks.materials.reactNativeNativeMethodCount > 0);
  assert.ok(payload.checks.materials.reactNativeBridgeMappingCount > 0);
  assert.ok(payload.checks.materials.reactNativeBridgeMappingGapCount > 0);
  assert.equal(payload.checks.materials.reactNativeMigrationTaskCount, REACT_NATIVE_TASK_COUNT);
  assert.equal(payload.checks.materials.reactNativeMigrationGapTaskCount, REACT_NATIVE_ONE_TASK_GAP_COUNT);
  assert.equal(payload.checks.materials.reactNativeMigrationReadyTaskCount, 1);
  assert.equal(payload.checks.materials.reactNativeTaskJsonlWritten, true);
  assert.equal(payload.checks.materials.reactNativeTaskCsvWritten, true);
  assert.equal(payload.checks.materials.reactNativeTaskExportRowCount, REACT_NATIVE_TASK_COUNT);
  assert.equal(payload.checks.materials.reactNativeTaskOwnersTemplateWritten, true);
  assert.equal(payload.checks.materials.reactNativeTaskOwnersTemplateTaskCount, REACT_NATIVE_TASK_COUNT);
  assert.equal(payload.checks.materials.reactNativeTaskOwnersTemplateAssignedTaskCount, 0);
  assert.equal(payload.checks.materials.reactNativeTaskOwnersTemplatePlaceholderTaskCount, REACT_NATIVE_TASK_COUNT);
  assert.equal(payload.checks.materials.reactNativeTaskOwnersTemplateGateExit, 2);
  assert.equal(payload.checks.materials.reactNativeTaskOwnerGateFailedTaskCount, REACT_NATIVE_TASK_COUNT);
  assert.equal(payload.checks.materials.reactNativeTaskOwnerTemplateUnassignedTaskIdCount, REACT_NATIVE_TASK_COUNT);
  assert.equal(payload.checks.materials.reactNativeTaskOwnerTemplatePlaceholderTaskIdCount, REACT_NATIVE_TASK_COUNT);
  assert.equal(payload.checks.materials.reactNativeTaskOwnersReadyAssignedTaskCount, REACT_NATIVE_TASK_COUNT);
  assert.equal(payload.checks.materials.reactNativeTaskOwnersReadyGateOk, true);
  assert.equal(payload.checks.materials.reactNativeTaskOwnerReadyFailedTaskIdCount, 0);
  assert.equal(payload.checks.materials.reactNativeTaskOwnersWrongSchemaCode, "invalid_config");
  assert.equal(payload.checks.materials.reactNativeTaskOwnersWrongProjectPathCode, "invalid_config");
  assert.equal(payload.checks.materials.reactNativeTaskOwnersPartialAssignedTaskCount, 1);
  assert.equal(payload.checks.materials.reactNativeTaskOwnersPartialUnassignedTaskCount, REACT_NATIVE_ONE_TASK_GAP_COUNT);
  assert.equal(payload.checks.materials.reactNativeTaskOwnersPartialStaleTaskCount, 1);
  assert.equal(payload.checks.materials.reactNativeTaskOwnerReadinessJsonlWritten, true);
  assert.equal(payload.checks.materials.reactNativeTaskOwnerReadinessCsvWritten, true);
  assert.equal(payload.checks.materials.reactNativeTaskOwnerReadinessJsonlRowCount, REACT_NATIVE_TASK_COUNT);
  assert.equal(payload.checks.materials.reactNativeTaskOwnerReadinessJsonlStaleRowCount, 1);
  assert.equal(payload.checks.materials.reactNativeTaskOwnersMissingTeamGateExit, 2);
  assert.equal(payload.checks.materials.reactNativeTaskOwnersMissingTeamAssignedTaskCount, REACT_NATIVE_ONE_TASK_GAP_COUNT);
  assert.equal(payload.checks.materials.reactNativeTaskOwnersMissingTeamFailedTaskCount, 1);
  assert.equal(payload.checks.materials.reactNativeTaskOwnerMissingTeamUnassignedTaskIdCount, 1);
  assert.equal(payload.checks.materials.reactNativeTaskEvidenceTemplateWritten, true);
  assert.equal(payload.checks.materials.reactNativeTaskEvidenceTemplateTaskCount, REACT_NATIVE_TASK_COUNT);
  assert.equal(payload.checks.materials.reactNativeTaskEvidenceTemplateClosedTaskCount, 0);
  assert.equal(payload.checks.materials.reactNativeTaskEvidenceTemplatePlaceholderTaskCount, REACT_NATIVE_TASK_COUNT);
  assert.equal(payload.checks.materials.reactNativeTaskEvidenceTemplateGateExit, 2);
  assert.equal(payload.checks.materials.reactNativeTaskEvidenceGateFailedTaskCount, REACT_NATIVE_TASK_COUNT);
  assert.equal(payload.checks.materials.reactNativeTaskEvidenceTemplateOpenTaskIdCount, REACT_NATIVE_TASK_COUNT);
  assert.equal(payload.checks.materials.reactNativeTaskEvidenceTemplatePlaceholderTaskIdCount, REACT_NATIVE_TASK_COUNT);
  assert.equal(payload.checks.materials.reactNativeTaskEvidenceReadyClosedTaskCount, REACT_NATIVE_TASK_COUNT);
  assert.equal(payload.checks.materials.reactNativeTaskEvidenceReadyGateOk, true);
  assert.equal(payload.checks.materials.reactNativeTaskEvidenceReadyFailedTaskIdCount, 0);
  assert.equal(payload.checks.materials.reactNativeTaskEvidenceWrongSchemaCode, "invalid_config");
  assert.equal(payload.checks.materials.reactNativeTaskEvidenceWrongProjectPathCode, "invalid_config");
  assert.equal(payload.checks.materials.reactNativeTaskEvidenceOutsideRefCode, "invalid_config");
  assert.equal(payload.checks.materials.reactNativeTaskEvidenceAbsoluteRefCode, "invalid_config");
  assert.equal(payload.checks.materials.reactNativeTaskEvidenceUrlRefCode, "invalid_config");
  assert.equal(payload.checks.materials.reactNativeTaskEvidenceBlankGateExit, 2);
  assert.equal(payload.checks.materials.reactNativeTaskEvidenceBlankClosedTaskCount, REACT_NATIVE_ONE_TASK_GAP_COUNT);
  assert.equal(payload.checks.materials.reactNativeTaskEvidenceBlankFailedTaskCount, 1);
  assert.equal(payload.checks.materials.reactNativeTaskEvidenceBlankOpenTaskIdCount, 1);
  assert.equal(payload.checks.materials.reactNativeTaskEvidencePartialClosedTaskCount, 1);
  assert.equal(payload.checks.materials.reactNativeTaskEvidencePartialOpenTaskCount, REACT_NATIVE_ONE_TASK_GAP_COUNT);
  assert.equal(payload.checks.materials.reactNativeTaskEvidencePartialMissingTaskCount, 1);
  assert.equal(payload.checks.materials.reactNativeTaskEvidencePartialBlockedTaskCount, 1);
  assert.equal(payload.checks.materials.reactNativeTaskEvidencePartialStaleTaskCount, 1);
  assert.equal(payload.checks.materials.reactNativeTaskEvidencePartialOpenTaskIdCount, REACT_NATIVE_ONE_TASK_GAP_COUNT);
  assert.equal(payload.checks.materials.reactNativeTaskEvidencePartialMissingTaskEvidenceIdCount, 1);
  assert.equal(payload.checks.materials.reactNativeTaskEvidencePartialBlockedTaskIdCount, 1);
  assert.equal(payload.checks.materials.reactNativeTaskEvidencePartialStaleTaskIdCount, 1);
  assert.equal(payload.checks.materials.reactNativeTaskEvidenceReadinessItemCount, REACT_NATIVE_TASK_COUNT);
  assert.equal(payload.checks.materials.reactNativeTaskEvidenceJsonlWritten, true);
  assert.equal(payload.checks.materials.reactNativeTaskEvidenceJsonlClosedRowCount, 1);
  assert.equal(payload.checks.materials.reactNativeTaskEvidenceReadinessJsonlWritten, true);
  assert.equal(payload.checks.materials.reactNativeTaskEvidenceReadinessCsvWritten, true);
  assert.equal(payload.checks.materials.reactNativeTaskEvidenceReadinessJsonlRowCount, REACT_NATIVE_TASK_COUNT);
  assert.equal(payload.checks.materials.reactNativeTaskEvidenceReadinessJsonlStaleRowCount, 1);
  assert.equal(payload.checks.materials.reactNativeTaskReadinessMissingGateExit, 2);
  assert.equal(payload.checks.materials.reactNativeTaskReadinessMissingGateFailedTaskCount, REACT_NATIVE_TASK_COUNT);
  assert.equal(payload.checks.materials.reactNativeTaskReadinessReadyGateOk, true);
  assert.equal(payload.checks.materials.reactNativeTaskReadinessReadyGateReadyTaskIdCount, REACT_NATIVE_TASK_COUNT);
  assert.equal(payload.checks.materials.reactNativeTaskReadinessMissingTeamGateExit, 2);
  assert.equal(payload.checks.materials.reactNativeTaskReadinessMissingTeamFailedTaskCount, 1);
  assert.equal(payload.checks.materials.reactNativeTaskReadinessPartialGateExit, 2);
  assert.equal(payload.checks.materials.reactNativeTaskReadinessPartialGateFailedTaskCount, REACT_NATIVE_ONE_TASK_GAP_COUNT);
  assert.equal(payload.checks.materials.reactNativeTaskReadinessPartialGateBlockedTaskIdCount, 1);
  assert.equal(payload.checks.materials.reactNativeTaskReadinessPartialGateOwnerAndEvidenceGapTaskIdCount, 1);
  assert.equal(payload.checks.materials.reactNativeTaskReadinessJsonlWritten, true);
  assert.equal(payload.checks.materials.reactNativeTaskReadinessCsvWritten, true);
  assert.equal(payload.checks.materials.reactNativeTaskReadinessJsonlRowCount, REACT_NATIVE_TASK_COUNT);
  assert.equal(payload.checks.materials.reactNativeTaskReadinessReadyRowCount, 1);
  assert.equal(payload.checks.materials.reactNativeTaskReadinessBlockedRowCount, 1);
  assert.equal(payload.checks.materials.bundleWritten, true);
  assert.ok(payload.checks.materials.bundleFileCount > 0);
  assert.equal(payload.checks.materials.bundleFlutterChannelContractCount, 0);
  assert.equal(payload.checks.materials.bundleFlutterChannelContractReadyCount, 0);
  assert.equal(payload.checks.materials.bundleFlutterChannelContractGapCount, 0);
  assert.equal(payload.checks.materials.bundleFlutterApiSurfaceReviewReadinessItemCount, 0);
  assert.equal(payload.checks.materials.bundleFlutterApiSurfaceReviewGateOk, true);
  assert.equal(payload.checks.materials.bundleFlutterApiSurfaceReviewGateEnabled, false);
  assert.equal(payload.checks.materials.bundleFlutterTaskOwnerReadinessItemCount, 0);
  assert.equal(payload.checks.materials.bundleFlutterTaskOwnerGateOk, true);
  assert.equal(payload.checks.materials.bundleFlutterTaskOwnerGateEnabled, false);
  assert.equal(payload.checks.materials.bundleFlutterTaskEvidenceReadinessItemCount, 0);
  assert.equal(payload.checks.materials.bundleFlutterTaskEvidenceGateOk, true);
  assert.equal(payload.checks.materials.bundleFlutterTaskEvidenceGateEnabled, false);
  assert.equal(payload.checks.materials.bundleFlutterTaskReadinessReadyCount, 0);
  assert.equal(payload.checks.materials.bundleFlutterTaskReadinessBlockedCount, 0);
  assert.equal(payload.checks.materials.bundleFlutterTaskReadinessGateOk, true);
  assert.equal(payload.checks.materials.bundleFlutterTaskReadinessGateEnabled, false);
  assert.equal(payload.checks.materials.bundleReactNativeTaskCount, REACT_NATIVE_TASK_COUNT);
  assert.equal(payload.checks.materials.bundleReactNativeTaskOwnerReadinessItemCount, 0);
  assert.equal(payload.checks.materials.bundleReactNativeTaskOwnerGateOk, true);
  assert.equal(payload.checks.materials.bundleReactNativeTaskOwnerGateEnabled, false);
  assert.equal(payload.checks.materials.bundleReactNativeTaskEvidenceReadinessItemCount, 0);
  assert.equal(payload.checks.materials.bundleReactNativeTaskEvidenceGateOk, true);
  assert.equal(payload.checks.materials.bundleReactNativeTaskEvidenceGateEnabled, false);
  assert.equal(payload.checks.materials.bundleReactNativeTaskReadinessReadyCount, 0);
  assert.equal(payload.checks.materials.bundleReactNativeTaskReadinessBlockedCount, 0);
  assert.equal(payload.checks.materials.bundleReactNativeTaskReadinessGateOk, true);
  assert.equal(payload.checks.materials.bundleReactNativeTaskReadinessGateEnabled, false);
  assert.equal(payload.checks.materials.androidTaskOwnersTemplateWritten, true);
  assert.equal(payload.checks.materials.androidTaskOwnersTemplateTaskCount, ANDROID_VALIDATION_TASK_COUNT);
  assert.equal(payload.checks.materials.androidTaskOwnersTemplateAssignedTaskCount, 0);
  assert.equal(payload.checks.materials.androidTaskOwnersTemplatePlaceholderTaskCount, ANDROID_VALIDATION_TASK_COUNT);
  assert.equal(payload.checks.materials.androidTaskOwnersTemplateGateExit, 2);
  assert.equal(payload.checks.materials.androidTaskOwnerGateFailedTaskCount, ANDROID_VALIDATION_TASK_COUNT);
  assert.equal(payload.checks.materials.androidTaskOwnerTemplateUnassignedTaskIdCount, ANDROID_VALIDATION_TASK_COUNT);
  assert.equal(payload.checks.materials.androidTaskOwnerTemplatePlaceholderTaskIdCount, ANDROID_VALIDATION_TASK_COUNT);
  assert.equal(payload.checks.materials.androidTaskOwnersReadyAssignedTaskCount, ANDROID_VALIDATION_TASK_COUNT);
  assert.equal(payload.checks.materials.androidTaskOwnersReadyGateOk, true);
  assert.equal(payload.checks.materials.androidTaskOwnerReadyFailedTaskIdCount, 0);
  assert.equal(payload.checks.materials.androidTaskOwnersWrongSchemaCode, "invalid_config");
  assert.equal(payload.checks.materials.androidTaskOwnersWrongProjectPathCode, "invalid_config");
  assert.equal(payload.checks.materials.androidTaskOwnersTrimmedProjectPathAssignedTaskCount, ANDROID_VALIDATION_TASK_COUNT);
  assert.equal(payload.checks.materials.androidTaskOwnersTrimmedTaskIdAssignedTaskCount, 1);
  assert.equal(payload.checks.materials.androidTaskOwnersTrimmedTaskIdStaleTaskCount, 0);
  assert.equal(payload.checks.materials.androidTaskOwnersDuplicateTaskIdCode, "invalid_config");
  assert.equal(payload.checks.materials.androidTaskOwnersMissingTeamGateExit, 2);
  assert.equal(payload.checks.materials.androidTaskOwnersMissingTeamAssignedTaskCount, ANDROID_VALIDATION_ONE_TASK_GAP_COUNT);
  assert.equal(payload.checks.materials.androidTaskOwnersMissingTeamFailedTaskCount, 1);
  assert.equal(payload.checks.materials.androidTaskOwnerMissingTeamUnassignedTaskIdCount, 1);
  assert.equal(payload.checks.materials.androidTaskOwnersBlankGateExit, 2);
  assert.equal(payload.checks.materials.androidTaskOwnersBlankAssignedTaskCount, ANDROID_VALIDATION_ONE_TASK_GAP_COUNT);
  assert.equal(payload.checks.materials.androidTaskOwnersBlankFailedTaskCount, 1);
  assert.equal(payload.checks.materials.androidTaskOwnerBlankUnassignedTaskIdCount, 1);
  assert.equal(payload.checks.materials.androidTaskOwnersPartialAssignedTaskCount, 1);
  assert.equal(payload.checks.materials.androidTaskOwnersPartialUnassignedTaskCount, ANDROID_VALIDATION_ONE_TASK_GAP_COUNT);
  assert.equal(payload.checks.materials.androidTaskOwnersPartialStaleTaskCount, 1);
  assert.equal(payload.checks.materials.androidTaskOwnerPartialUnassignedTaskIdCount, ANDROID_VALIDATION_ONE_TASK_GAP_COUNT);
  assert.equal(payload.checks.materials.androidTaskOwnerPartialStaleTaskIdCount, 1);
  assert.ok(payload.checks.materials.androidTaskOwnerReadinessItemCount >= ANDROID_VALIDATION_TASK_COUNT);
  assert.equal(payload.checks.materials.androidTaskOwnerJsonlWritten, true);
  assert.equal(payload.checks.materials.androidTaskOwnerJsonlAssignedRowCount, 1);
  assert.equal(payload.checks.materials.androidTaskOwnerReadinessJsonlWritten, true);
  assert.equal(payload.checks.materials.androidTaskOwnerReadinessCsvWritten, true);
  assert.equal(payload.checks.materials.androidTaskOwnerReadinessJsonlRowCount, ANDROID_VALIDATION_TASK_COUNT);
  assert.equal(payload.checks.materials.androidTaskOwnerReadinessJsonlStaleRowCount, 1);
  assert.equal(payload.checks.materials.androidTaskEvidenceTemplateWritten, true);
  assert.equal(payload.checks.materials.androidTaskEvidenceTemplateTaskCount, ANDROID_VALIDATION_TASK_COUNT);
  assert.equal(payload.checks.materials.androidTaskEvidenceTemplateClosedTaskCount, 0);
  assert.equal(payload.checks.materials.androidTaskEvidenceTemplatePlaceholderTaskCount, ANDROID_VALIDATION_TASK_COUNT);
  assert.equal(payload.checks.materials.androidTaskEvidenceTemplateGateExit, 2);
  assert.equal(payload.checks.materials.androidTaskEvidenceGateFailedTaskCount, ANDROID_VALIDATION_TASK_COUNT);
  assert.equal(payload.checks.materials.androidTaskEvidenceTemplateOpenTaskIdCount, ANDROID_VALIDATION_TASK_COUNT);
  assert.equal(payload.checks.materials.androidTaskEvidenceTemplatePlaceholderTaskIdCount, ANDROID_VALIDATION_TASK_COUNT);
  assert.equal(payload.checks.materials.androidTaskEvidenceReadyClosedTaskCount, ANDROID_VALIDATION_TASK_COUNT);
  assert.equal(payload.checks.materials.androidTaskEvidenceReadyGateOk, true);
  assert.equal(payload.checks.materials.androidTaskEvidenceReadyFailedTaskIdCount, 0);
  assert.equal(payload.checks.materials.androidTaskEvidenceWrongSchemaCode, "invalid_config");
  assert.equal(payload.checks.materials.androidTaskEvidenceWrongProjectPathCode, "invalid_config");
  assert.equal(payload.checks.materials.androidTaskEvidenceOutsideRefCode, "invalid_config");
  assert.equal(payload.checks.materials.androidTaskEvidenceAbsoluteRefCode, "invalid_config");
  assert.equal(payload.checks.materials.androidTaskEvidenceTrimmedProjectPathClosedTaskCount, ANDROID_VALIDATION_TASK_COUNT);
  assert.equal(payload.checks.materials.androidTaskEvidenceTrimmedTaskIdClosedTaskCount, 1);
  assert.equal(payload.checks.materials.androidTaskEvidenceTrimmedTaskIdStaleTaskCount, 0);
  assert.equal(payload.checks.materials.androidTaskEvidenceDuplicateTaskIdCode, "invalid_config");
  assert.equal(payload.checks.materials.androidTaskEvidenceBlankGateExit, 2);
  assert.equal(payload.checks.materials.androidTaskEvidenceBlankClosedTaskCount, ANDROID_VALIDATION_ONE_TASK_GAP_COUNT);
  assert.equal(payload.checks.materials.androidTaskEvidenceBlankFailedTaskCount, 1);
  assert.equal(payload.checks.materials.androidTaskEvidenceBlankOpenTaskIdCount, 1);
  assert.equal(payload.checks.materials.androidTaskEvidencePartialClosedTaskCount, 1);
  assert.equal(payload.checks.materials.androidTaskEvidencePartialOpenTaskCount, ANDROID_VALIDATION_ONE_TASK_GAP_COUNT);
  assert.equal(payload.checks.materials.androidTaskEvidencePartialMissingTaskCount, ANDROID_VALIDATION_TWO_TASK_GAP_COUNT);
  assert.equal(payload.checks.materials.androidTaskEvidencePartialBlockedTaskCount, 1);
  assert.equal(payload.checks.materials.androidTaskEvidencePartialStaleTaskCount, 1);
  assert.equal(payload.checks.materials.androidTaskEvidencePartialOpenTaskIdCount, ANDROID_VALIDATION_ONE_TASK_GAP_COUNT);
  assert.equal(payload.checks.materials.androidTaskEvidencePartialMissingTaskEvidenceIdCount, ANDROID_VALIDATION_TWO_TASK_GAP_COUNT);
  assert.equal(payload.checks.materials.androidTaskEvidencePartialBlockedTaskIdCount, 1);
  assert.equal(payload.checks.materials.androidTaskEvidencePartialStaleTaskIdCount, 1);
  assert.ok(payload.checks.materials.androidTaskEvidenceReadinessItemCount >= ANDROID_VALIDATION_TASK_COUNT);
  assert.equal(payload.checks.materials.androidTaskEvidenceJsonlWritten, true);
  assert.equal(payload.checks.materials.androidTaskEvidenceJsonlClosedRowCount, 1);
  assert.equal(payload.checks.materials.androidTaskEvidenceReadinessJsonlWritten, true);
  assert.equal(payload.checks.materials.androidTaskEvidenceReadinessCsvWritten, true);
  assert.equal(payload.checks.materials.androidTaskEvidenceReadinessJsonlRowCount, ANDROID_VALIDATION_TASK_COUNT);
  assert.equal(payload.checks.materials.androidTaskEvidenceReadinessJsonlStaleRowCount, 1);
  assert.equal(payload.checks.materials.androidTaskReadinessMissingGateExit, 2);
  assert.equal(payload.checks.materials.androidTaskReadinessMissingGateFailedTaskCount, ANDROID_VALIDATION_TASK_COUNT);
  assert.equal(payload.checks.materials.androidTaskReadinessReadyGateOk, true);
  assert.equal(payload.checks.materials.androidTaskReadinessMissingTeamGateExit, 2);
  assert.equal(payload.checks.materials.androidTaskReadinessMissingTeamFailedTaskCount, 1);
  assert.equal(payload.checks.materials.androidTaskReadinessBlankGateExit, 2);
  assert.equal(payload.checks.materials.androidTaskReadinessBlankFailedTaskCount, 2);
  assert.equal(payload.checks.materials.androidTaskReadinessPartialGateExit, 2);
  assert.equal(payload.checks.materials.androidTaskReadinessPartialGateFailedTaskCount, ANDROID_VALIDATION_ONE_TASK_GAP_COUNT);
  assert.equal(payload.checks.materials.androidTaskReadinessJsonlWritten, true);
  assert.equal(payload.checks.materials.androidTaskReadinessCsvWritten, true);
  assert.equal(payload.checks.materials.androidTaskReadinessJsonlRowCount, ANDROID_VALIDATION_TASK_COUNT);
  assert.equal(payload.checks.materials.androidTaskReadinessReadyRowCount, 1);
  assert.equal(payload.checks.materials.androidTaskReadinessBlockedRowCount, 1);
  assert.equal(payload.checks.materials.androidBundleReadinessGateEnabled, false);
  assert.equal(payload.checks.materials.androidReadyBundleReadinessGateOk, true);
  assert.equal(payload.checks.materials.androidReadyBundleOwnerGateOk, true);
  assert.equal(payload.checks.materials.androidReadyBundleEvidenceGateOk, true);
  assert.ok(payload.checks.materials.devecoBuildLogIssueCount > 0);
  assert.equal(payload.checks.materials.devecoBuildLogOwnerWorkloadCount, 8);
  assert.equal(payload.checks.materials.duplicateBuildLogOwnerWorkloadCount, 4);
  assert.equal(payload.checks.materials.devecoBuildLogOwnerWorkloadJsonlWritten, true);
  assert.equal(payload.checks.materials.devecoBuildLogOwnerWorkloadCsvWritten, true);
  assert.equal(payload.checks.materials.devecoBuildLogOwnerWorkloadExportRowCount, 8);
  assert.equal(payload.checks.materials.devecoBuildLogTaskOwnersTemplateWritten, true);
  assert.equal(payload.checks.materials.devecoBuildLogTaskOwnersTemplateTaskCount, 8);
  assert.equal(payload.checks.materials.devecoBuildLogTaskOwnersTemplateAssignedTaskCount, 0);
  assert.equal(payload.checks.materials.devecoBuildLogTaskOwnersTemplatePlaceholderTaskCount, 8);
  assert.equal(payload.checks.materials.devecoBuildLogTaskOwnersTemplateGateExit, 2);
  assert.equal(payload.checks.materials.devecoBuildLogTaskOwnerGateFailedTaskCount, 8);
  assert.equal(payload.checks.materials.devecoBuildLogTaskOwnerTemplateUnassignedTaskIdCount, 8);
  assert.equal(payload.checks.materials.devecoBuildLogTaskOwnerTemplatePlaceholderTaskIdCount, 8);
  assert.equal(payload.checks.materials.devecoBuildLogTaskOwnersReadyAssignedTaskCount, 8);
  assert.equal(payload.checks.materials.devecoBuildLogTaskOwnersReadyGateOk, true);
  assert.equal(payload.checks.materials.devecoBuildLogTaskOwnerReadyFailedTaskIdCount, 0);
  assert.equal(payload.checks.materials.devecoBuildLogTaskOwnersPartialAssignedTaskCount, 1);
  assert.equal(payload.checks.materials.devecoBuildLogTaskOwnersPartialUnassignedTaskCount, 7);
  assert.equal(payload.checks.materials.devecoBuildLogTaskOwnersPartialStaleTaskCount, 1);
  assert.equal(payload.checks.materials.devecoBuildLogTaskOwnerPartialUnassignedTaskIdCount, 7);
  assert.equal(payload.checks.materials.devecoBuildLogTaskOwnerPartialStaleTaskIdCount, 1);
  assert.equal(payload.checks.materials.devecoBuildLogTaskOwnerReadinessJsonlWritten, true);
  assert.equal(payload.checks.materials.devecoBuildLogTaskOwnerReadinessCsvWritten, true);
  assert.equal(payload.checks.materials.devecoBuildLogTaskOwnerReadinessJsonlRowCount, 8);
  assert.equal(payload.checks.materials.devecoBuildLogTaskOwnerReadinessJsonlStaleRowCount, 1);
  assert.equal(payload.checks.materials.devecoBuildLogTaskEvidenceTemplateWritten, true);
  assert.equal(payload.checks.materials.devecoBuildLogTaskEvidenceTemplateTaskCount, 8);
  assert.equal(payload.checks.materials.devecoBuildLogTaskEvidenceTemplateClosedTaskCount, 0);
  assert.equal(payload.checks.materials.devecoBuildLogTaskEvidenceTemplatePlaceholderTaskCount, 8);
  assert.equal(payload.checks.materials.devecoBuildLogTaskEvidenceTemplateGateExit, 2);
  assert.equal(payload.checks.materials.devecoBuildLogTaskEvidenceGateFailedTaskCount, 8);
  assert.equal(payload.checks.materials.devecoBuildLogTaskEvidenceTemplateOpenTaskIdCount, 8);
  assert.equal(payload.checks.materials.devecoBuildLogTaskEvidenceTemplatePlaceholderTaskIdCount, 8);
  assert.equal(payload.checks.materials.devecoBuildLogTaskEvidenceReadyClosedTaskCount, 8);
  assert.equal(payload.checks.materials.devecoBuildLogTaskEvidenceReadyGateOk, true);
  assert.equal(payload.checks.materials.devecoBuildLogTaskEvidenceReadyFailedTaskIdCount, 0);
  assert.equal(payload.checks.materials.devecoBuildLogTaskEvidencePartialClosedTaskCount, 1);
  assert.equal(payload.checks.materials.devecoBuildLogTaskEvidencePartialOpenTaskCount, 7);
  assert.equal(payload.checks.materials.devecoBuildLogTaskEvidencePartialMissingTaskCount, 6);
  assert.equal(payload.checks.materials.devecoBuildLogTaskEvidencePartialBlockedTaskCount, 1);
  assert.equal(payload.checks.materials.devecoBuildLogTaskEvidencePartialStaleTaskCount, 1);
  assert.equal(payload.checks.materials.devecoBuildLogTaskEvidencePartialOpenTaskIdCount, 7);
  assert.equal(payload.checks.materials.devecoBuildLogTaskEvidencePartialMissingTaskEvidenceIdCount, 6);
  assert.equal(payload.checks.materials.devecoBuildLogTaskEvidencePartialBlockedTaskIdCount, 1);
  assert.equal(payload.checks.materials.devecoBuildLogTaskEvidencePartialStaleTaskIdCount, 1);
  assert.equal(payload.checks.materials.devecoBuildLogTaskEvidenceReadinessJsonlWritten, true);
  assert.equal(payload.checks.materials.devecoBuildLogTaskEvidenceReadinessCsvWritten, true);
  assert.equal(payload.checks.materials.devecoBuildLogTaskEvidenceReadinessJsonlRowCount, 8);
  assert.equal(payload.checks.materials.devecoBuildLogTaskEvidenceReadinessJsonlStaleRowCount, 1);
  assert.equal(payload.checks.materials.devecoBuildLogTaskReadinessMissingGateExit, 2);
  assert.equal(payload.checks.materials.devecoBuildLogTaskReadinessMissingGateFailedTaskCount, 8);
  assert.equal(payload.checks.materials.devecoBuildLogTaskReadinessReadyGateOk, true);
  assert.equal(payload.checks.materials.devecoBuildLogTaskReadinessReadyGateReadyTaskIdCount, 8);
  assert.equal(payload.checks.materials.devecoBuildLogTaskReadinessBlockedUpstreamGateExit, 2);
  assert.equal(payload.checks.materials.devecoBuildLogTaskReadinessBlockedUpstreamGapTaskCount, 7);
  assert.equal(payload.checks.materials.devecoBuildLogTaskReadinessBlockedUpstreamBlockedTaskIdCount, 1);
  assert.equal(payload.checks.materials.devecoBuildLogTaskReadinessBlockedUpstreamGapTaskIdCount, 7);
  assert.match(payload.checks.materials.devecoBuildLogTaskReadinessBlockedUpstreamBlockerTaskId, /^deveco-build-log:module:module-missing:/);
  assert.equal(payload.checks.materials.devecoBuildLogReadyBundleReadinessGateOk, true);
  assert.equal(payload.checks.materials.devecoBuildLogTaskReadinessPartialGateExit, 2);
  assert.equal(payload.checks.materials.devecoBuildLogTaskReadinessPartialGateFailedTaskCount, 7);
  assert.equal(payload.checks.materials.devecoBuildLogTaskReadinessJsonlWritten, true);
  assert.equal(payload.checks.materials.devecoBuildLogTaskReadinessCsvWritten, true);
  assert.equal(payload.checks.materials.devecoBuildLogTaskReadinessJsonlRowCount, 8);
  assert.equal(payload.checks.materials.devecoBuildLogTaskReadinessReadyRowCount, 1);
  assert.equal(payload.checks.materials.devecoBuildLogTaskReadinessBlockedRowCount, 1);
  assert.ok(payload.checks.coverage.totalRules > 0);
  assert.equal(payload.checks.coverage.researchTaskCount, 0);
  assert.equal(payload.checks.coverage.gateOk, true);
  assert.equal(payload.checks.jsonErrors.missingArgumentCode, "missing_argument");
  assert.equal(payload.checks.jsonErrors.unknownFlagCode, "unknown_flag");
  assert.equal(payload.checks.jsonErrors.unknownRuleCode, "unknown_rule");
  assert.equal(payload.checks.jsonErrors.invalidConfigCode, "invalid_config");
  assert.equal(payload.checks.jsonErrors.stderrEmpty, true);
  assert.equal(payload.checks.jsonErrors.redactionOk, true);
  assert.equal(payload.checks.pipeClosedStdout.status, 0);
  assert.equal(payload.checks.pipeClosedStdout.signal, null);
  assert.equal(payload.checks.pipeClosedStdout.stdoutSampled, true);
  assert.equal(payload.checks.pipeClosedStdout.stderrEmpty, true);
  assert.deepEqual(payload.checks.rootArtifacts, []);
});

test("fail-on high returns non-zero for high risk project", () => {
  const result = run(["scan", "examples/flutter-hybrid", "--json", "--fail-on", "high"]);
  assert.equal(result.status, 2);
  const report = JSON.parse(result.stdout);
  assert.ok(report.findings.some((finding) => finding.severity === "high" || finding.severity === "critical"));
});
