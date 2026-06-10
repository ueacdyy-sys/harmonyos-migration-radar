function buildProductRoadmap({
  productRoadmap,
  packageManifest,
  binName,
  version,
  generatedAt,
  commands,
  releaseGates,
  requiredRuntimePaths,
  ruleCoverage,
  sourceCoverage
}) {
  const commandNames = new Set((commands || []).map((command) => command.name));
  const packageFiles = packageManifest.files || [];
  const scripts = packageManifest.scripts || {};
  const productStatus = summarizeProductRoadmap(productRoadmap);
  const gates = buildReleaseGates({
    productStatus,
    packageManifest,
    binName,
    version,
    commandNames,
    releaseGates,
    requiredRuntimePaths,
    ruleCoverage,
    sourceCoverage,
    packageFiles,
    scripts
  });
  const capabilities = buildCapabilities({
    productRoadmap,
    commandNames,
    releaseGates,
    ruleCoverage,
    sourceCoverage,
    packageFiles,
    scripts
  });
  const gateSummary = countBy(gates, "status");
  const statusSummary = countBy(capabilities, "status");

  return {
    ok: gates.every((gate) => gate.status !== "fail"),
    packageName: packageManifest.name,
    version,
    generatedAt,
    offline: true,
    authRequired: false,
    productStatus,
    releaseReadiness: {
      status: readinessStatus(gates, capabilities),
      gateSummary,
      gates
    },
    capabilities,
    statusSummary,
    knownLimits: Array.isArray(productRoadmap?.knownLimits) ? productRoadmap.knownLimits : [],
    nextMilestones: Array.isArray(productRoadmap?.nextMilestones) ? productRoadmap.nextMilestones : []
  };
}

function renderRoadmap(report, format) {
  if (format === "json") return `${JSON.stringify(report, null, 2)}\n`;
  if (format === "markdown") return renderRoadmapMarkdown(report);
  throw new Error(`unsupported roadmap format: ${format}`);
}

function buildReleaseGates({
  productStatus,
  packageManifest,
  binName,
  version,
  commandNames,
  releaseGates,
  requiredRuntimePaths,
  ruleCoverage,
  sourceCoverage,
  packageFiles,
  scripts
}) {
  const requiredCommands = [
    "doctor",
    "manifest",
    "roadmap",
    "profile",
    "compare",
    "history",
    "portfolio",
    "init",
    "verify",
    "scan",
    "materials",
    "rules",
    "sources",
    "sources verify",
    "sources coverage",
    "explain",
    "version"
  ];
  const missingCommands = requiredCommands.filter((name) => !commandNames.has(name));
  const missingRuntimeContracts = ["bin/", "src/", "data/", "data/product-roadmap.json", "examples/", "README.md", "SPEC.md", "REQUIREMENTS.md", "TEST_PLAN.md"]
    .filter((item) => !(requiredRuntimePaths || []).includes(item));
  const requiredGateCommands = [
    "npm run check",
    "npm test",
    "node bin/harmonyos-radar.js sources verify --json",
    "node bin/harmonyos-radar.js sources coverage --json --fail-on-gaps",
    "npm run pack:check",
    "npm run --silent release:smoke -- --json",
    "npm run release:check"
  ];
  const missingGateCommands = requiredGateCommands.filter((command) => !(releaseGates || []).includes(command));
  const sddFiles = ["SPEC.md", "REQUIREMENTS.md", "ACCEPTANCE_CRITERIA.md", "ARCHITECTURE.md", "RULE_MODEL.md", "TEST_PLAN.md"];
  const missingSddPackageFiles = sddFiles.filter((file) => !packageFiles.includes(file));

  return [
    gate({
      id: "product.status_metadata",
      status: productStatus.validationErrors.length === 0 ? "pass" : "fail",
      evidence: productStatus.validationErrors.length === 0
        ? [
          `source=${productStatus.source}`,
          `schemaVersion=${productStatus.schemaVersion}`,
          `capabilities=${productStatus.capabilityCount}`,
          `milestones=${productStatus.milestoneCount}`
        ]
        : productStatus.validationErrors,
      nextAction: "Keep data/product-roadmap.json complete, packaged, and synchronized with SDD acceptance criteria."
    }),
    gate({
      id: "package.metadata",
      status: packageManifest.name && binName && version ? "pass" : "fail",
      evidence: [
        `package=${packageManifest.name || "missing"}`,
        `bin=${binName || "missing"}`,
        `version=${version || "missing"}`
      ],
      nextAction: "Keep package.json name, bin, version, engines, files, and changelog aligned before release."
    }),
    gate({
      id: "runtime.paths_contract",
      status: missingRuntimeContracts.length === 0 ? "pass" : "fail",
      evidence: missingRuntimeContracts.length === 0
        ? [`requiredRuntimePaths=${(requiredRuntimePaths || []).length}`]
        : [`missing=${missingRuntimeContracts.join(", ")}`],
      nextAction: "Use doctor --json for actual installed-path existence; roadmap only audits the declared package contract."
    }),
    gate({
      id: "manifest.command_surface",
      status: missingCommands.length === 0 ? "pass" : "fail",
      evidence: missingCommands.length === 0
        ? [`commands=${requiredCommands.join(", ")}`]
        : [`missing=${missingCommands.join(", ")}`],
      nextAction: "Add missing commands to commandSurface(), help, tests, and release smoke."
    }),
    gate({
      id: "doctor.health_contract",
      status: commandNames.has("doctor") && missingRuntimeContracts.length === 0 ? "pass" : "fail",
      evidence: [
        "doctor command is declared",
        "runtime required paths are declared",
        "doctor performs actual installed-path checks separately"
      ],
      nextAction: "Run harmonyos-radar doctor --json or release smoke to verify live installed health."
    }),
    gate({
      id: "source.coverage_gate",
      status: sourceCoverage?.gate?.ok ? "pass" : "fail",
      evidence: [
        `totalRules=${sourceCoverage?.summary?.totalRules || 0}`,
        `totalSources=${sourceCoverage?.summary?.totalSources || 0}`,
        `researchTasks=${(sourceCoverage?.researchTasks || []).length}`,
        `failedChecks=${(sourceCoverage?.gate?.failedChecks || []).join(", ") || "none"}`
      ],
      nextAction: "Run sources coverage --json --fail-on-gaps before release and fix any evidence gaps."
    }),
    gate({
      id: "rule.coverage_surface",
      status: ruleCoverage?.releaseReadiness?.sourceCoverageGateOk ? "pass" : "fail",
      evidence: [
        `rules=${ruleCoverage?.totalRules || 0}`,
        `highOrCritical=${ruleCoverage?.releaseReadiness?.highOrCriticalRuleCount || 0}`,
        `strongDecisionGrade=${ruleCoverage?.releaseReadiness?.strongDecisionGradeRuleCount || 0}`
      ],
      nextAction: "Keep migration, submission, commercial, and testing rule surfaces covered by source-backed rules."
    }),
    gate({
      id: "pack.check_defined",
      status: scripts["pack:check"] ? "pass" : "fail",
      evidence: [scripts["pack:check"] ? `script=${scripts["pack:check"]}` : "script missing"],
      nextAction: "Run npm run pack:check before handoff; roadmap only confirms the gate is defined."
    }),
    gate({
      id: "release.smoke_defined",
      status: scripts["release:smoke"] ? "pass" : "fail",
      evidence: [scripts["release:smoke"] ? `script=${scripts["release:smoke"]}` : "script missing"],
      nextAction: "Run npm run --silent release:smoke -- --json before handoff; roadmap does not execute it."
    }),
    gate({
      id: "release.check_defined",
      status: scripts["release:check"] ? "pass" : "fail",
      evidence: [scripts["release:check"] ? `script=${scripts["release:check"]}` : "script missing"],
      nextAction: "Run npm run release:check before handoff when a single aggregate release gate is preferred; roadmap does not execute it."
    }),
    gate({
      id: "release.gates_declared",
      status: missingGateCommands.length === 0 ? "pass" : "fail",
      evidence: missingGateCommands.length === 0
        ? [`required=${requiredGateCommands.join(" | ")}`]
        : [`missing=${missingGateCommands.join(" | ")}`],
      nextAction: "Keep releaseGateCommands() synchronized with the release checklist."
    }),
    gate({
      id: "sdd.package_boundary",
      status: missingSddPackageFiles.length === 0 ? "pass" : "fail",
      evidence: missingSddPackageFiles.length === 0
        ? [`sddFiles=${sddFiles.join(", ")}`]
        : [`missing=${missingSddPackageFiles.join(", ")}`],
      nextAction: "Ship SDD documents inside the npm tarball so consumers can audit the product contract."
    })
  ];
}

function buildCapabilities({ productRoadmap, commandNames, ruleCoverage, sourceCoverage, packageFiles, scripts }) {
  const capabilities = Array.isArray(productRoadmap?.capabilities) ? productRoadmap.capabilities : [];
  return capabilities.map((item) => {
    const requirements = evaluateCapabilityRequirements(item.requires || {}, {
      commandNames,
      ruleCoverage,
      sourceCoverage,
      packageFiles,
      scripts
    });
    let status = item.status;
    if (status === "shipped" && !requirements.ok) status = "partial";
    return capability({
      id: item.id,
      title: item.title,
      status,
      declaredStatus: item.status,
      requirements,
      evidence: [...arrayOfText(item.evidence), ...requirements.evidence],
      limits: arrayOfText(item.limits),
      nextActions: requirements.ok
        ? arrayOfText(item.nextActions)
        : [`Restore missing static requirements: ${requirements.missing.join(", ")}`, ...arrayOfText(item.nextActions)]
    });
  });
}

function summarizeProductRoadmap(productRoadmap) {
  const validationErrors = validateProductRoadmap(productRoadmap);
  const capabilities = Array.isArray(productRoadmap?.capabilities) ? productRoadmap.capabilities : [];
  const requiredCapabilityIds = Array.isArray(productRoadmap?.requiredCapabilityIds) ? productRoadmap.requiredCapabilityIds : [];
  const nextMilestones = Array.isArray(productRoadmap?.nextMilestones) ? productRoadmap.nextMilestones : [];
  return {
    source: "data/product-roadmap.json",
    schemaVersion: productRoadmap?.schemaVersion || null,
    reviewedAt: productRoadmap?.reviewedAt || null,
    capabilityCount: capabilities.length,
    milestoneCount: nextMilestones.length,
    requiredCapabilityIds,
    validationErrors
  };
}

function validateProductRoadmap(productRoadmap) {
  const errors = [];
  if (!productRoadmap || typeof productRoadmap !== "object") {
    return ["product roadmap metadata is missing"];
  }
  if (!productRoadmap.schemaVersion) errors.push("schemaVersion is required");
  if (!productRoadmap.reviewedAt) errors.push("reviewedAt is required");
  if (!Array.isArray(productRoadmap.requiredCapabilityIds) || productRoadmap.requiredCapabilityIds.length === 0) {
    errors.push("requiredCapabilityIds must be a non-empty array");
  }
  if (!Array.isArray(productRoadmap.capabilities) || productRoadmap.capabilities.length === 0) {
    errors.push("capabilities must be a non-empty array");
  }
  if (!Array.isArray(productRoadmap.knownLimits) || productRoadmap.knownLimits.length === 0) {
    errors.push("knownLimits must be a non-empty array");
  }
  if (!Array.isArray(productRoadmap.nextMilestones) || productRoadmap.nextMilestones.length === 0) {
    errors.push("nextMilestones must be a non-empty array");
  }

  const statuses = new Set(["shipped", "partial", "planned"]);
  const capabilityIds = new Set();
  for (const item of productRoadmap.capabilities || []) {
    if (!item.id) errors.push("capability id is required");
    if (item.id && capabilityIds.has(item.id)) errors.push(`duplicate capability id: ${item.id}`);
    if (item.id) capabilityIds.add(item.id);
    if (!item.title) errors.push(`capability ${item.id || "unknown"} title is required`);
    if (!statuses.has(item.status)) errors.push(`capability ${item.id || "unknown"} has invalid status: ${item.status}`);
    for (const field of ["evidence", "limits", "nextActions"]) {
      if (!Array.isArray(item[field]) || item[field].length === 0) {
        errors.push(`capability ${item.id || "unknown"} ${field} must be a non-empty array`);
      }
    }
  }

  for (const id of productRoadmap.requiredCapabilityIds || []) {
    if (!capabilityIds.has(id)) errors.push(`required capability is missing: ${id}`);
  }

  for (const milestone of productRoadmap.nextMilestones || []) {
    if (!milestone.id || !milestone.priority || !milestone.title || !milestone.acceptance) {
      errors.push(`milestone ${milestone.id || "unknown"} is incomplete`);
    }
  }
  return errors;
}

function evaluateCapabilityRequirements(requires, context) {
  const missing = [];
  const evidence = [];
  const commands = arrayOfText(requires.commands);
  if (commands.length > 0) {
    const missingCommands = commands.filter((name) => !context.commandNames.has(name));
    evidence.push(`requires.commands=${commands.join(", ")}`);
    if (missingCommands.length > 0) missing.push(`commands:${missingCommands.join(",")}`);
  }

  const scriptNames = arrayOfText(requires.scripts);
  if (scriptNames.length > 0) {
    const missingScripts = scriptNames.filter((name) => !context.scripts[name]);
    evidence.push(`requires.scripts=${scriptNames.join(", ")}`);
    if (missingScripts.length > 0) missing.push(`scripts:${missingScripts.join(",")}`);
  }

  const packageFiles = arrayOfText(requires.packageFiles);
  if (packageFiles.length > 0) {
    const missingPackageFiles = packageFiles.filter((name) => !context.packageFiles.includes(name));
    evidence.push(`requires.packageFiles=${packageFiles.join(", ")}`);
    if (missingPackageFiles.length > 0) missing.push(`packageFiles:${missingPackageFiles.join(",")}`);
  }

  if (requires.sourceCoverageGate) {
    const ok = Boolean(context.sourceCoverage?.gate?.ok);
    evidence.push(`requires.sourceCoverageGate=${ok}`);
    if (!ok) missing.push("sourceCoverageGate");
  }

  if (Number.isFinite(requires.ruleCoverageMin)) {
    const totalRules = context.ruleCoverage?.totalRules || 0;
    evidence.push(`requires.ruleCoverageMin=${requires.ruleCoverageMin}; actualRules=${totalRules}`);
    if (totalRules < requires.ruleCoverageMin) missing.push(`ruleCoverageMin:${requires.ruleCoverageMin}`);
  }

  return {
    ok: missing.length === 0,
    missing,
    evidence
  };
}

function gate({ id, status, evidence, nextAction }) {
  return { id, status, evidence, nextAction };
}

function capability({ id, title, status, declaredStatus, requirements, evidence, limits, nextActions }) {
  return { id, title, status, declaredStatus, requirements, evidence, limits, nextActions };
}

function readinessStatus(gates, capabilities) {
  if (gates.some((gate) => gate.status === "fail")) return "blocked";
  if (capabilities.some((item) => item.status === "partial" || item.status === "planned")) return "ready_with_limits";
  return "ready";
}

function countBy(items, field) {
  const result = {};
  for (const item of items || []) {
    const value = item[field] || "unknown";
    result[value] = (result[value] || 0) + 1;
  }
  return result;
}

function renderRoadmapMarkdown(report) {
  const lines = [];
  lines.push("# 鸿蒙迁移雷达产品状态自审计");
  lines.push("");
  lines.push(`- 包名：${report.packageName}`);
  lines.push(`- 版本：${report.version}`);
  lines.push(`- 生成时间：${report.generatedAt}`);
  lines.push(`- 离线运行：${report.offline ? "是" : "否"}`);
  lines.push(`- 需要鉴权：${report.authRequired ? "是" : "否"}`);
  lines.push(`- 发布状态：${report.releaseReadiness.status}`);
  lines.push(`- 能力统计：${formatCounts(report.statusSummary)}`);
  lines.push(`- 状态来源：${report.productStatus.source}`);
  lines.push(`- 状态 schema：${report.productStatus.schemaVersion}`);
  lines.push(`- 状态复核日期：${report.productStatus.reviewedAt}`);
  lines.push("");

  lines.push("## 发布门禁");
  lines.push("");
  lines.push(`- 门禁统计：${formatCounts(report.releaseReadiness.gateSummary)}`);
  report.releaseReadiness.gates.forEach((gateItem) => {
    lines.push(`- ${gateItem.id}：${gateItem.status}`);
    gateItem.evidence.forEach((item) => lines.push(`  - 证据：${item}`));
    lines.push(`  - 下一步：${gateItem.nextAction}`);
  });
  lines.push("");

  lines.push("## 能力状态");
  lines.push("");
  report.capabilities.forEach((item) => {
    lines.push(`### ${item.title}`);
    lines.push("");
    lines.push(`- ID：${item.id}`);
    lines.push(`- 状态：${item.status}`);
    lines.push("- 证据：");
    item.evidence.forEach((evidence) => lines.push(`  - ${evidence}`));
    lines.push("- 边界：");
    item.limits.forEach((limit) => lines.push(`  - ${limit}`));
    lines.push("- 下一步：");
    item.nextActions.forEach((action) => lines.push(`  - ${action}`));
    lines.push("");
  });

  lines.push("## 已知限制");
  lines.push("");
  report.knownLimits.forEach((limit) => lines.push(`- ${limit}`));
  lines.push("");

  lines.push("## 下一里程碑");
  lines.push("");
  report.nextMilestones.forEach((milestone) => {
    lines.push(`- ${milestone.priority} ${milestone.id}：${milestone.title}`);
    lines.push(`  - 验收：${milestone.acceptance}`);
  });
  lines.push("");
  return `${lines.join("\n")}\n`;
}

function formatCounts(counts = {}) {
  const entries = Object.entries(counts);
  if (entries.length === 0) return "无";
  return entries.map(([key, value]) => `${key}=${value}`).join("、");
}

function arrayOfText(value) {
  return Array.isArray(value) ? value.filter((item) => typeof item === "string" && item.trim()) : [];
}

module.exports = {
  buildProductRoadmap,
  renderRoadmap
};
