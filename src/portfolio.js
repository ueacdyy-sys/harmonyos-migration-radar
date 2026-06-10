const fs = require("node:fs/promises");
const path = require("node:path");
const { severityRank } = require("./rules");

const OWNER_STATUSES = new Set(["active", "blocked", "watch", "done", "unknown"]);
const OWNER_PRIORITIES = new Set(["P0", "P1", "P2", "P3", "unknown"]);
const OWNER_FIELDS = ["owner", "team", "status", "priority", "repo", "notes"];
const OWNER_PLACEHOLDER_PATTERN = /^TODO(?:_|$)/i;
const PORTFOLIO_OWNERS_SCHEMA_VERSION = "portfolio-owners.v1";
const PORTFOLIO_BUNDLE_FILES = [
  { kind: "portfolio_json", fileName: "portfolio.json", format: "json" },
  { kind: "portfolio_markdown", fileName: "portfolio.md", format: "markdown" },
  { kind: "portfolio_jsonl", fileName: "portfolio.jsonl", format: "jsonl" },
  { kind: "portfolio_csv", fileName: "portfolio.csv", format: "csv" },
  { kind: "owner_workload_jsonl", fileName: "portfolio-owner-workload.jsonl", format: "owner-workload-jsonl" },
  { kind: "owner_workload_csv", fileName: "portfolio-owner-workload.csv", format: "owner-workload-csv" },
  { kind: "owner_readiness_jsonl", fileName: "portfolio-owner-readiness.jsonl", format: "owner-readiness-jsonl" },
  { kind: "owner_readiness_csv", fileName: "portfolio-owner-readiness.csv", format: "owner-readiness-csv" }
];
const PORTFOLIO_BUNDLE_MANIFEST = "portfolio-bundle-manifest.json";

async function buildPortfolioReport({
  tool = "harmonyos-radar",
  version,
  generatedAt,
  historiesDir,
  ownersPath = null,
  failOn = null,
  failOnOwnerGaps = false
}) {
  validateFailOn(failOn);
  const histories = await loadPortfolioHistories(historiesDir);
  const owners = ownersPath ? await loadPortfolioOwners(ownersPath, { expectedHistoriesDir: historiesDir }) : null;
  const projectItems = histories.map((item) => toProjectItem(item, owners)).sort(compareProjectsById);
  const projects = projectItems.map((item) => item.project);
  const worstProjects = projectItems.map((item) => compactProject(item.project)).sort(compareProjectRisk);
  const regressionProjects = worstProjects.filter((project) => project.latestNewFindings > 0);
  const recurringRuleIds = buildRecurringRuleIds(projectItems);
  const gate = buildGate(projectItems, failOn);
  const ownerWorkload = buildOwnerWorkload(projects, Boolean(ownersPath));
  const summary = summarizePortfolio(projects, owners);
  const ownerReadinessItems = buildOwnerReadinessItems({
    enabled: Boolean(ownersPath || failOnOwnerGaps),
    ownersPath,
    owners,
    projects
  });
  const ownerGate = buildOwnerGate({
    enabled: Boolean(failOnOwnerGaps),
    ownersPath,
    projects,
    ownerCoverage: summary.ownerCoverage
  });

  return {
    ok: gate.ok && ownerGate.ok,
    tool,
    version,
    generatedAt,
    historiesDir,
    ownersPath: ownersPath || null,
    summary,
    projects,
    worstProjects,
    regressionProjects,
    recurringRuleIds,
    ownerWorkload,
    ownerReadinessItems,
    gate,
    ownerGate
  };
}

async function buildPortfolioOwnersTemplate({
  generatedAt,
  historiesDir
}) {
  const histories = await loadPortfolioHistories(historiesDir);
  const projects = {};
  for (const item of histories) {
    const projectId = path.basename(item.fileName, path.extname(item.fileName));
    const summary = item.report.summary || {};
    projects[projectId] = {
      owner: "TODO_OWNER",
      team: "TODO_TEAM",
      status: number(summary.latestNewFindings) > 0 ? "active" : "watch",
      priority: suggestedOwnerPriority(summary.highestLatestNewSeverity || summary.latestMaxNewSeverity),
      repo: "",
      notes: `Generated from ${item.fileName}; latestNewFindings=${number(summary.latestNewFindings)}; highestLatestNewSeverity=${summary.highestLatestNewSeverity || summary.latestMaxNewSeverity || "none"}`
    };
  }
  return {
    schemaVersion: PORTFOLIO_OWNERS_SCHEMA_VERSION,
    generatedAt,
    historiesDir,
    projectCount: histories.length,
    projects
  };
}

async function loadPortfolioHistories(historiesDir) {
  if (!historiesDir) throw new Error("invalid report history: portfolio historiesDir is required");
  let stat;
  try {
    stat = await fs.stat(historiesDir);
  } catch (error) {
    throw new Error(`invalid report history: portfolio ${historiesDir}: ${error.message}`);
  }
  if (!stat.isDirectory()) {
    throw new Error(`invalid report history: portfolio expected directory: ${historiesDir}`);
  }

  const entries = await fs.readdir(historiesDir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.toLowerCase().endsWith(".json")) continue;
    files.push({
      fileName: entry.name,
      historyReportPath: path.join(historiesDir, entry.name)
    });
  }
  files.sort((a, b) => a.fileName.localeCompare(b.fileName));
  if (files.length < 2) {
    throw new Error(`invalid report history: portfolio expected at least two history JSON reports in ${historiesDir}`);
  }

  const histories = [];
  for (const file of files) {
    const report = await loadHistoryReport(file.historyReportPath);
    histories.push({ ...file, report });
  }
  return histories;
}

async function loadPortfolioOwners(ownersPath, options = {}) {
  let content;
  try {
    content = await fs.readFile(ownersPath, "utf-8");
  } catch (error) {
    throw new Error(`invalid portfolio owners: ${ownersPath}: ${error.message}`);
  }

  let payload;
  try {
    payload = JSON.parse(content);
  } catch (error) {
    throw new Error(`invalid portfolio owners: ${ownersPath}: JSON parse failed: ${error.message}`);
  }

  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new Error(`invalid portfolio owners: ${ownersPath}: expected owners object`);
  }
  validatePortfolioOwnersSchema({ payload, ownersPath });
  const historiesDir = validatePortfolioOwnersHistoriesDir({
    payload,
    ownersPath,
    expectedHistoriesDir: options.expectedHistoriesDir
  });
  if (!payload.projects || typeof payload.projects !== "object" || Array.isArray(payload.projects)) {
    throw new Error(`invalid portfolio owners: ${ownersPath}: projects must be an object`);
  }

  const projects = new Map();
  for (const [projectId, metadata] of Object.entries(payload.projects)) {
    const normalizedProjectId = normalizePortfolioOwnerProjectId({
      projectId,
      ownersPath,
      projects
    });
    if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) {
      throw new Error(`invalid portfolio owners: ${ownersPath}: project ${normalizedProjectId} must be an object`);
    }
    const normalized = {};
    for (const field of OWNER_FIELDS) {
      const hasField = Object.prototype.hasOwnProperty.call(metadata, field);
      if (!hasField) continue;
      const value = metadata[field];
      if (typeof value !== "string") {
        throw new Error(`invalid portfolio owners: ${ownersPath}: project ${normalizedProjectId}.${field} must be a string`);
      }
      const normalizedValue = value.trim();
      if (normalizedValue === "") continue;
      normalized[field] = normalizedValue;
    }
    if (normalized.status && !OWNER_STATUSES.has(normalized.status)) {
      throw new Error(`invalid portfolio owners: ${ownersPath}: project ${normalizedProjectId}.status must be one of ${Array.from(OWNER_STATUSES).join(", ")}`);
    }
    if (normalized.priority && !OWNER_PRIORITIES.has(normalized.priority)) {
      throw new Error(`invalid portfolio owners: ${ownersPath}: project ${normalizedProjectId}.priority must be one of ${Array.from(OWNER_PRIORITIES).join(", ")}`);
    }
    projects.set(normalizedProjectId, normalized);
  }

  return { ownersPath, historiesDir, projects };
}

function validatePortfolioOwnersSchema({ payload, ownersPath }) {
  if (payload.schemaVersion !== PORTFOLIO_OWNERS_SCHEMA_VERSION) {
    throw new Error(`invalid portfolio owners: ${ownersPath}: schemaVersion must be ${PORTFOLIO_OWNERS_SCHEMA_VERSION}`);
  }
}

function validatePortfolioOwnersHistoriesDir({ payload, ownersPath, expectedHistoriesDir }) {
  if (typeof payload.historiesDir !== "string") {
    throw new Error(`invalid portfolio owners: ${ownersPath}: historiesDir must be a string`);
  }
  const rawHistoriesDir = payload.historiesDir.trim();
  if (!rawHistoriesDir) {
    throw new Error(`invalid portfolio owners: ${ownersPath}: historiesDir must be a string`);
  }
  const historiesDir = normalizeLocalPathForComparison(rawHistoriesDir);
  if (expectedHistoriesDir) {
    const expected = normalizeLocalPathForComparison(expectedHistoriesDir);
    if (historiesDir !== expected) {
      throw new Error(`invalid portfolio owners: ${ownersPath}: historiesDir must match current histories directory`);
    }
  }
  return historiesDir;
}

function normalizePortfolioOwnerProjectId({ projectId, ownersPath, projects }) {
  const normalizedProjectId = projectId.trim();
  if (!normalizedProjectId) {
    throw new Error(`invalid portfolio owners: ${ownersPath}: projectId must not be blank`);
  }
  if (projects.has(normalizedProjectId)) {
    throw new Error(`invalid portfolio owners: ${ownersPath}: duplicate projectId after trimming: ${normalizedProjectId}`);
  }
  return normalizedProjectId;
}

function normalizeLocalPathForComparison(value) {
  const normalized = path.resolve(value);
  return process.platform === "win32" ? normalized.toLowerCase() : normalized;
}

async function loadHistoryReport(historyReportPath) {
  let content;
  try {
    content = await fs.readFile(historyReportPath, "utf-8");
  } catch (error) {
    throw new Error(`invalid report history: portfolio ${historyReportPath}: ${error.message}`);
  }

  let report;
  try {
    report = JSON.parse(content);
  } catch (error) {
    throw new Error(`invalid report history: portfolio ${historyReportPath}: JSON parse failed: ${error.message}`);
  }
  validateHistoryReport(report, historyReportPath);
  return report;
}

function validateHistoryReport(report, historyReportPath) {
  if (!report || typeof report !== "object" || Array.isArray(report)) {
    throw new Error(`invalid report history: portfolio ${historyReportPath}: expected history report object`);
  }
  if (!report.summary || typeof report.summary !== "object" || Array.isArray(report.summary)) {
    throw new Error(`invalid report history: portfolio ${historyReportPath}: summary is required`);
  }
  if (!Array.isArray(report.reports)) {
    throw new Error(`invalid report history: portfolio ${historyReportPath}: reports must be an array`);
  }
  if (!Array.isArray(report.transitions) || report.transitions.length === 0) {
    throw new Error(`invalid report history: portfolio ${historyReportPath}: transitions must be a non-empty array`);
  }
}

function toProjectItem({ fileName, historyReportPath, report }, owners) {
  const summary = report.summary || {};
  const latestTransition = report.transitions[report.transitions.length - 1] || {};
  const latestNewFindings = Array.isArray(latestTransition.newFindings) ? latestTransition.newFindings : [];
  const projectId = path.basename(fileName, path.extname(fileName));
  const project = {
    id: projectId,
    historyReportPath,
    reportsDir: report.reportsDir || null,
    projectPaths: Array.isArray(summary.projectPaths) ? summary.projectPaths : [],
    reportCount: number(summary.reportCount),
    transitionCount: number(summary.transitionCount),
    latestGeneratedAt: summary.latestGeneratedAt || null,
    latestTotalFindings: number(summary.latestTotalFindings),
    latestMaxSeverity: summary.latestMaxSeverity || "none",
    latestNewFindings: number(summary.latestNewFindings),
    latestResolvedFindings: number(summary.latestResolvedFindings),
    latestMaxNewSeverity: summary.latestMaxNewSeverity || "none",
    regressionTransitions: number(summary.regressionTransitions),
    topNewRuleIds: topRuleIds(latestNewFindings)
  };
  if (owners) project.ownership = ownershipFor(projectId, owners);
  return {
    project,
    latestNewFindings: latestNewFindings.map(normalizeFinding)
  };
}

function summarizePortfolio(projects, owners) {
  return {
    projectCount: projects.length,
    historyReportCount: projects.length,
    totalReports: sum(projects, (project) => project.reportCount),
    totalTransitions: sum(projects, (project) => project.transitionCount),
    totalLatestFindings: sum(projects, (project) => project.latestTotalFindings),
    totalLatestNewFindings: sum(projects, (project) => project.latestNewFindings),
    totalLatestResolvedFindings: sum(projects, (project) => project.latestResolvedFindings),
    highestLatestSeverity: maxSeverity(projects.map((project) => project.latestMaxSeverity)),
    highestLatestNewSeverity: maxSeverity(projects.map((project) => project.latestMaxNewSeverity)),
    regressionProjectCount: projects.filter((project) => project.latestNewFindings > 0).length,
    projectPaths: Array.from(new Set(projects.flatMap((project) => project.projectPaths).filter(Boolean))),
    ownerCoverage: summarizeOwnerCoverage(projects, owners)
  };
}

function summarizeOwnerCoverage(projects, owners) {
  if (!owners) {
    return {
      ownersPath: null,
      assignedProjectCount: 0,
      unassignedProjectCount: 0,
      unassignedProjectIds: [],
      placeholderProjectCount: 0,
      placeholderProjectIds: [],
      staleProjectCount: 0,
      staleProjectIds: [],
      byStatus: {},
      byPriority: {}
    };
  }
  const ownersPath = owners.ownersPath;
  const assigned = projects.filter((project) => project.ownership && project.ownership.assignmentReady);
  const unassigned = projects.filter((project) => !project.ownership || !project.ownership.assignmentReady);
  const placeholder = projects.filter((project) => project.ownership && project.ownership.placeholder);
  const projectIds = new Set(projects.map((project) => project.id));
  const staleProjectIds = Array.from(owners.projects.keys()).filter((projectId) => !projectIds.has(projectId)).sort();
  return {
    ownersPath,
    assignedProjectCount: assigned.length,
    unassignedProjectCount: unassigned.length,
    unassignedProjectIds: unassigned.map((project) => project.id).sort(),
    placeholderProjectCount: placeholder.length,
    placeholderProjectIds: placeholder.map((project) => project.id).sort(),
    staleProjectCount: staleProjectIds.length,
    staleProjectIds,
    byStatus: countOwnership(assigned, "status"),
    byPriority: countOwnership(assigned, "priority")
  };
}

function buildOwnerWorkload(projects, hasOwners) {
  if (!hasOwners) return [];
  const byOwner = new Map();

  for (const project of projects) {
    const ownership = project.ownership || {};
    const matched = Boolean(ownership.matched);
    const assignmentReady = Boolean(ownership.assignmentReady);
    const ownerKey = assignmentReady ? (ownership.owner || "unknown") : "unassigned";
    if (!byOwner.has(ownerKey)) {
      byOwner.set(ownerKey, {
        ownerKey,
        matched: assignmentReady,
        owner: assignmentReady ? (ownership.owner || "unknown") : null,
        teams: new Set(),
        byStatus: {},
        byPriority: {},
        projectCount: 0,
        regressionProjectCount: 0,
        latestTotalFindings: 0,
        latestNewFindings: 0,
        highestLatestSeverity: "none",
        highestLatestNewSeverity: "none",
        projectIds: []
      });
    }
    const workload = byOwner.get(ownerKey);
    workload.matched = workload.matched || assignmentReady;
    if (assignmentReady) {
      workload.owner = ownership.owner || workload.owner || "unknown";
      workload.teams.add(ownership.team || "unknown");
      incrementCount(workload.byStatus, ownership.status || "unknown");
      incrementCount(workload.byPriority, ownership.priority || "unknown");
    }
    workload.projectCount += 1;
    workload.regressionProjectCount += project.latestNewFindings > 0 ? 1 : 0;
    workload.latestTotalFindings += number(project.latestTotalFindings);
    workload.latestNewFindings += number(project.latestNewFindings);
    workload.highestLatestSeverity = higherSeverity(workload.highestLatestSeverity, project.latestMaxSeverity);
    workload.highestLatestNewSeverity = higherSeverity(workload.highestLatestNewSeverity, project.latestMaxNewSeverity);
    workload.projectIds.push(project.id);
  }

  return Array.from(byOwner.values())
    .map((workload) => ({
      ...workload,
      teams: Array.from(workload.teams).sort(),
      projectIds: workload.projectIds.sort()
    }))
    .sort(compareOwnerWorkload);
}

function buildOwnerGate({ enabled, ownersPath, projects, ownerCoverage }) {
  const scope = "owner_readiness";
  if (!enabled) {
    return {
      enabled: false,
      scope,
      ok: true,
      missingOwnersPath: false,
      failedProjectCount: 0,
      unassignedProjectCount: 0,
      placeholderProjectCount: 0,
      staleProjectCount: 0,
      failedProjectIds: []
    };
  }
  const missingOwnersPath = !ownersPath;
  const allProjectIds = projects.map((project) => project.id).sort();
  const unassignedProjectIds = missingOwnersPath ? allProjectIds : (ownerCoverage.unassignedProjectIds || []);
  const placeholderProjectIds = ownerCoverage.placeholderProjectIds || [];
  const staleProjectIds = ownerCoverage.staleProjectIds || [];
  const failedProjectIds = Array.from(new Set([
    ...unassignedProjectIds,
    ...placeholderProjectIds,
    ...staleProjectIds
  ])).sort();
  return {
    enabled: true,
    scope,
    ok: !missingOwnersPath && failedProjectIds.length === 0,
    missingOwnersPath,
    failedProjectCount: failedProjectIds.length,
    unassignedProjectCount: unassignedProjectIds.length,
    placeholderProjectCount: placeholderProjectIds.length,
    staleProjectCount: staleProjectIds.length,
    failedProjectIds
  };
}

function buildOwnerReadinessItems({ enabled, ownersPath, owners, projects }) {
  const items = [];
  if (!enabled) return items;

  if (!ownersPath) {
    for (const project of projects) {
      items.push(ownerReadinessProjectItem({
        type: "missing_owners_file",
        project,
        reason: "未提供 owners 文件，无法确认该项目是否已有真实负责人。",
        action: "先用 portfolio --owners-template 生成模板，再为该项目填入真实 owner/team。"
      }));
    }
    return items.sort(compareOwnerReadinessItems);
  }

  for (const project of projects) {
    const ownership = project.ownership || {};
    if (ownership.assignmentReady) continue;
    const placeholder = Boolean(ownership.placeholder);
    items.push(ownerReadinessProjectItem({
      type: placeholder ? "placeholder_owner" : "unassigned_project",
      project,
      reason: placeholder
        ? `owner/team 仍是模板占位：${ownership.placeholderFields.join("、")}`
        : "当前 histories 中存在项目，但 owners 文件没有真实负责人映射。",
      action: placeholder
        ? "把 TODO_* 占位替换为真实 owner/team，必要时补 status/priority/repo。"
        : "在 owners 文件 projects 中补充该 projectId 的真实 owner/team。"
    }));
  }

  const currentProjectIds = new Set(projects.map((project) => project.id));
  if (owners) {
    for (const [projectId, metadata] of owners.projects.entries()) {
      if (currentProjectIds.has(projectId)) continue;
      items.push({
        recordType: "owner_readiness_item",
        handoffId: ownerReadinessHandoffId("stale_owner_mapping", projectId),
        type: "stale_owner_mapping",
        projectId,
        historyReportPath: null,
        reportsDir: null,
        latestTotalFindings: 0,
        latestMaxSeverity: "none",
        latestNewFindings: 0,
        latestMaxNewSeverity: "none",
        suggestedPriority: metadata.priority || "unknown",
        ownerMatched: true,
        ownerAssignmentReady: false,
        ownerPlaceholder: ownerPlaceholderFields(metadata).length > 0,
        ownerPlaceholderFields: ownerPlaceholderFields(metadata),
        owner: metadata.owner || null,
        team: metadata.team || null,
        status: metadata.status || null,
        priority: metadata.priority || null,
        repo: metadata.repo || null,
        reason: "owners 文件包含当前 histories 目录中不存在的 projectId。",
        action: "删除该 stale 映射，或把 projectId 改成当前 history JSON 文件名对应的项目 ID。"
      });
    }
  }

  return items.sort(compareOwnerReadinessItems);
}

function ownerReadinessProjectItem({ type, project, reason, action }) {
  const ownership = project.ownership || {};
  return {
    recordType: "owner_readiness_item",
    handoffId: ownerReadinessHandoffId(type, project.id),
    type,
    projectId: project.id,
    historyReportPath: project.historyReportPath,
    reportsDir: project.reportsDir || null,
    latestTotalFindings: project.latestTotalFindings,
    latestMaxSeverity: project.latestMaxSeverity,
    latestNewFindings: project.latestNewFindings,
    latestMaxNewSeverity: project.latestMaxNewSeverity,
    suggestedPriority: suggestedOwnerPriority(project.latestMaxNewSeverity || project.latestMaxSeverity),
    ownerMatched: Boolean(ownership.matched),
    ownerAssignmentReady: Boolean(ownership.assignmentReady),
    ownerPlaceholder: Boolean(ownership.placeholder),
    ownerPlaceholderFields: Array.isArray(ownership.placeholderFields) ? ownership.placeholderFields : [],
    owner: ownership.owner || null,
    team: ownership.team || null,
    status: ownership.status || null,
    priority: ownership.priority || null,
    repo: ownership.repo || null,
    reason,
    action
  };
}

function ownerReadinessHandoffId(type, projectId) {
  return `owner-readiness:${type}:${projectId}`;
}

function ownershipFor(projectId, owners) {
  const metadata = owners.projects.get(projectId);
  const placeholderFields = ownerPlaceholderFields(metadata);
  const assignmentReady = Boolean(metadata?.owner) &&
    Boolean(metadata?.team) &&
    !isOwnerPlaceholder(metadata.owner) &&
    !isOwnerPlaceholder(metadata.team);
  return {
    matched: Boolean(metadata),
    assignmentReady,
    placeholder: placeholderFields.length > 0,
    placeholderFields,
    owner: metadata?.owner || null,
    team: metadata?.team || null,
    status: metadata?.status || (metadata ? "unknown" : null),
    priority: metadata?.priority || (metadata ? "unknown" : null),
    repo: metadata?.repo || null,
    notes: metadata?.notes || null
  };
}

function ownerPlaceholderFields(metadata) {
  if (!metadata) return [];
  return ["owner", "team"].filter((field) => isOwnerPlaceholder(metadata[field]));
}

function isOwnerPlaceholder(value) {
  return typeof value === "string" && OWNER_PLACEHOLDER_PATTERN.test(value.trim());
}

function buildRecurringRuleIds(projectItems) {
  const byRule = new Map();
  for (const item of projectItems) {
    const seenInProject = new Set();
    for (const finding of item.latestNewFindings) {
      const ruleId = finding.ruleId || "unknown";
      if (!byRule.has(ruleId)) {
        byRule.set(ruleId, {
          ruleId,
          projectIds: [],
          findingCount: 0,
          maxSeverity: "none"
        });
      }
      const record = byRule.get(ruleId);
      record.findingCount += 1;
      record.maxSeverity = higherSeverity(record.maxSeverity, finding.severity || "low");
      if (!seenInProject.has(ruleId)) {
        record.projectIds.push(item.project.id);
        seenInProject.add(ruleId);
      }
    }
  }

  return Array.from(byRule.values())
    .filter((record) => record.projectIds.length > 1)
    .map((record) => ({
      ruleId: record.ruleId,
      projectCount: record.projectIds.length,
      findingCount: record.findingCount,
      maxSeverity: record.maxSeverity,
      projectIds: record.projectIds.sort()
    }))
    .sort(compareRecurringRuleIds);
}

function buildGate(projectItems, failOn) {
  const failedProjects = [];
  let failedFindingCount = 0;

  if (failOn) {
    for (const item of projectItems) {
      const failedFindings = item.latestNewFindings.filter((finding) => severityRank(finding.severity) >= severityRank(failOn));
      if (failedFindings.length === 0) continue;
      failedFindingCount += failedFindings.length;
      failedProjects.push({
        id: item.project.id,
        historyReportPath: item.project.historyReportPath,
        failedFindingCount: failedFindings.length,
        maxSeverity: maxSeverity(failedFindings.map((finding) => finding.severity)),
        failedFingerprints: failedFindings.map((finding) => finding.fingerprint)
      });
    }
  }

  failedProjects.sort(compareFailedProjects);
  return {
    failOn: failOn || null,
    scope: "project_latest_transitions",
    ok: failedProjects.length === 0,
    failedProjectCount: failedProjects.length,
    failedFindingCount,
    failedProjects
  };
}

function renderPortfolio(report, format) {
  if (format === "json") return `${JSON.stringify(report, null, 2)}\n`;
  if (format === "markdown") return renderPortfolioMarkdown(report);
  if (format === "jsonl") return renderPortfolioJsonl(report);
  if (format === "csv") return renderPortfolioCsv(report);
  if (format === "owner-workload-jsonl") return renderOwnerWorkloadJsonl(report);
  if (format === "owner-workload-csv") return renderOwnerWorkloadCsv(report);
  if (format === "owner-readiness-jsonl") return renderOwnerReadinessJsonl(report);
  if (format === "owner-readiness-csv") return renderOwnerReadinessCsv(report);
  throw new Error(`unsupported portfolio format: ${format}`);
}

async function writePortfolioBundle(report, bundleDir, options = {}) {
  if (!bundleDir) throw new Error("portfolio --bundle-out requires a directory");
  const resolvedBundleDir = path.resolve(bundleDir);
  const bundleFileNames = [
    ...PORTFOLIO_BUNDLE_FILES.map((spec) => spec.fileName),
    PORTFOLIO_BUNDLE_MANIFEST
  ];
  await prepareBundleDirectory({
    bundleDir: resolvedBundleDir,
    allowedFileNames: bundleFileNames,
    force: Boolean(options.force),
    label: "portfolio bundle"
  });

  const files = [];
  for (const spec of PORTFOLIO_BUNDLE_FILES) {
    const content = renderPortfolio(report, spec.format);
    const filePath = path.join(resolvedBundleDir, spec.fileName);
    await fs.writeFile(filePath, content, "utf-8");
    files.push({
      kind: spec.kind,
      fileName: spec.fileName,
      path: filePath,
      format: spec.format,
      recordCount: portfolioBundleRecordCount(report, spec.kind)
    });
  }

  const manifest = buildPortfolioBundleManifest({
    report,
    bundleDir: resolvedBundleDir,
    files: [
      ...files,
      {
        kind: "portfolio_bundle_manifest",
        fileName: PORTFOLIO_BUNDLE_MANIFEST,
        path: path.join(resolvedBundleDir, PORTFOLIO_BUNDLE_MANIFEST),
        format: "json",
        recordCount: 1
      }
    ]
  });
  await fs.writeFile(path.join(resolvedBundleDir, PORTFOLIO_BUNDLE_MANIFEST), `${JSON.stringify(manifest, null, 2)}\n`, "utf-8");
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

function buildPortfolioBundleManifest({ report, bundleDir, files }) {
  const ownerCoverage = report.summary?.ownerCoverage || {};
  return {
    recordType: "portfolio_handoff_bundle",
    schemaVersion: "portfolio-bundle.v1",
    generatedAt: report.generatedAt,
    tool: report.tool,
    version: report.version,
    offline: true,
    authRequired: false,
    writeback: false,
    bundleDir,
    historiesDir: report.historiesDir,
    ownersPath: report.ownersPath || null,
    summary: {
      projectCount: report.summary?.projectCount || 0,
      regressionProjectCount: report.summary?.regressionProjectCount || 0,
      totalLatestFindings: report.summary?.totalLatestFindings || 0,
      totalLatestNewFindings: report.summary?.totalLatestNewFindings || 0,
      totalLatestResolvedFindings: report.summary?.totalLatestResolvedFindings || 0,
      ownerWorkloadCount: Array.isArray(report.ownerWorkload) ? report.ownerWorkload.length : 0,
      ownerReadinessItemCount: Array.isArray(report.ownerReadinessItems) ? report.ownerReadinessItems.length : 0,
      assignedProjectCount: ownerCoverage.assignedProjectCount || 0,
      unassignedProjectCount: ownerCoverage.unassignedProjectCount || 0,
      placeholderProjectCount: ownerCoverage.placeholderProjectCount || 0,
      staleProjectCount: ownerCoverage.staleProjectCount || 0
    },
    gates: {
      risk: {
        ok: Boolean(report.gate?.ok),
        failOn: report.gate?.failOn || null,
        scope: report.gate?.scope || "project_latest_transitions",
        failedProjectCount: report.gate?.failedProjectCount || 0,
        failedFindingCount: report.gate?.failedFindingCount || 0
      },
      ownerReadiness: {
        enabled: Boolean(report.ownerGate?.enabled),
        ok: Boolean(report.ownerGate?.ok),
        scope: report.ownerGate?.scope || "owner_readiness",
        missingOwnersPath: Boolean(report.ownerGate?.missingOwnersPath),
        failedProjectCount: report.ownerGate?.failedProjectCount || 0,
        unassignedProjectCount: report.ownerGate?.unassignedProjectCount || 0,
        placeholderProjectCount: report.ownerGate?.placeholderProjectCount || 0,
        staleProjectCount: report.ownerGate?.staleProjectCount || 0
      }
    },
    files,
    limits: [
      "bundle only writes local portfolio handoff files",
      "bundle does not upload reports, write back owners files, create accounts, assign tasks, run DevEco, or submit apps"
    ]
  };
}

function portfolioBundleRecordCount(report, kind) {
  if (kind === "portfolio_json" || kind === "portfolio_markdown") return 1;
  if (kind === "portfolio_jsonl" || kind === "portfolio_csv") return Array.isArray(report.projects) ? report.projects.length : 0;
  if (kind === "owner_workload_jsonl" || kind === "owner_workload_csv") return Array.isArray(report.ownerWorkload) ? report.ownerWorkload.length : 0;
  if (kind === "owner_readiness_jsonl" || kind === "owner_readiness_csv") return Array.isArray(report.ownerReadinessItems) ? report.ownerReadinessItems.length : 0;
  return 0;
}

function renderPortfolioJsonl(report) {
  return `${portfolioExportRows(report).map((row) => JSON.stringify(row)).join("\n")}\n`;
}

function renderPortfolioCsv(report) {
  const headers = [
    "recordType",
    "generatedAt",
    "historiesDir",
    "ownersPath",
    "gateOk",
    "gateFailOn",
    "gateScope",
    "rank",
    "id",
    "historyReportPath",
    "reportsDir",
    "projectPaths",
    "reportCount",
    "transitionCount",
    "latestGeneratedAt",
    "latestTotalFindings",
    "latestMaxSeverity",
    "latestNewFindings",
    "latestResolvedFindings",
    "latestMaxNewSeverity",
    "regressionTransitions",
    "topNewRuleIds",
    "ownerMatched",
    "ownerAssignmentReady",
    "ownerPlaceholder",
    "ownerPlaceholderFields",
    "ownerReadinessId",
    "ownerReadinessType",
    "ownerReadinessAction",
    "owner",
    "team",
    "status",
    "priority",
    "repo",
    "notes"
  ];
  const rows = portfolioExportRows(report).map((row) => headers.map((header) => csvCell(row[header])).join(","));
  return `${headers.join(",")}\n${rows.join("\n")}\n`;
}

function renderOwnerWorkloadJsonl(report) {
  const rows = ownerWorkloadExportRows(report, { structuredCounts: true });
  return rows.length > 0 ? `${rows.map((row) => JSON.stringify(row)).join("\n")}\n` : "";
}

function renderOwnerWorkloadCsv(report) {
  const headers = [
    "recordType",
    "generatedAt",
    "historiesDir",
    "ownersPath",
    "ownerGateEnabled",
    "ownerGateOk",
    "ownerGateScope",
    "rank",
    "ownerKey",
    "owner",
    "matched",
    "projectCount",
    "regressionProjectCount",
    "latestTotalFindings",
    "latestNewFindings",
    "highestLatestSeverity",
    "highestLatestNewSeverity",
    "teams",
    "byStatus",
    "byPriority",
    "projectIds"
  ];
  const rows = ownerWorkloadExportRows(report).map((row) => headers.map((header) => csvCell(row[header])).join(","));
  return `${headers.join(",")}\n${rows.join("\n")}\n`;
}

function renderOwnerReadinessJsonl(report) {
  const rows = ownerReadinessExportRows(report);
  return rows.length > 0 ? `${rows.map((row) => JSON.stringify(row)).join("\n")}\n` : "";
}

function renderOwnerReadinessCsv(report) {
  const headers = [
    "recordType",
    "generatedAt",
    "historiesDir",
    "ownersPath",
    "ownerGateEnabled",
    "ownerGateOk",
    "ownerGateScope",
    "rank",
    "handoffId",
    "type",
    "projectId",
    "historyReportPath",
    "reportsDir",
    "latestTotalFindings",
    "latestMaxSeverity",
    "latestNewFindings",
    "latestMaxNewSeverity",
    "suggestedPriority",
    "ownerMatched",
    "ownerAssignmentReady",
    "ownerPlaceholder",
    "ownerPlaceholderFields",
    "owner",
    "team",
    "status",
    "priority",
    "repo",
    "reason",
    "action"
  ];
  const rows = ownerReadinessExportRows(report).map((row) => headers.map((header) => csvCell(row[header])).join(","));
  return `${headers.join(",")}\n${rows.join("\n")}\n`;
}

function portfolioExportRows(report) {
  const readinessByProjectId = new Map((report.ownerReadinessItems || [])
    .filter((item) => item.projectId && item.type !== "stale_owner_mapping")
    .map((item) => [item.projectId, item]));
  return report.projects
    .slice()
    .sort(compareProjectRisk)
    .map((project, index) => {
      const ownership = project.ownership || {};
      const readiness = readinessByProjectId.get(project.id);
      return {
        recordType: "portfolio_project",
        generatedAt: report.generatedAt,
        historiesDir: report.historiesDir,
        ownersPath: report.ownersPath || null,
        gateOk: report.gate.ok,
        gateFailOn: report.gate.failOn,
        gateScope: report.gate.scope,
        rank: index + 1,
        id: project.id,
        historyReportPath: project.historyReportPath,
        reportsDir: project.reportsDir,
        projectPaths: Array.isArray(project.projectPaths) ? project.projectPaths : [],
        reportCount: project.reportCount,
        transitionCount: project.transitionCount,
        latestGeneratedAt: project.latestGeneratedAt,
        latestTotalFindings: project.latestTotalFindings,
        latestMaxSeverity: project.latestMaxSeverity,
        latestNewFindings: project.latestNewFindings,
        latestResolvedFindings: project.latestResolvedFindings,
        latestMaxNewSeverity: project.latestMaxNewSeverity,
        regressionTransitions: project.regressionTransitions,
        topNewRuleIds: Array.isArray(project.topNewRuleIds) ? project.topNewRuleIds.map((item) => item.ruleId) : [],
        ownerMatched: ownership.matched ?? null,
        ownerAssignmentReady: ownership.assignmentReady ?? null,
        ownerPlaceholder: ownership.placeholder ?? null,
        ownerPlaceholderFields: Array.isArray(ownership.placeholderFields) ? ownership.placeholderFields : [],
        ownerReadinessId: readiness?.handoffId || null,
        ownerReadinessType: readiness?.type || null,
        ownerReadinessAction: readiness?.action || null,
        owner: ownership.owner || null,
        team: ownership.team || null,
        status: ownership.status || null,
        priority: ownership.priority || null,
        repo: ownership.repo || null,
        notes: ownership.notes || null
      };
    });
}

function ownerReadinessExportRows(report) {
  return (report.ownerReadinessItems || []).map((item, index) => ({
    recordType: "owner_readiness_item",
    generatedAt: report.generatedAt,
    historiesDir: report.historiesDir,
    ownersPath: report.ownersPath || null,
    ownerGateEnabled: Boolean(report.ownerGate?.enabled),
    ownerGateOk: Boolean(report.ownerGate?.ok),
    ownerGateScope: report.ownerGate?.scope || "owner_readiness",
    rank: index + 1,
    handoffId: item.handoffId,
    type: item.type,
    projectId: item.projectId,
    historyReportPath: item.historyReportPath || null,
    reportsDir: item.reportsDir || null,
    latestTotalFindings: item.latestTotalFindings,
    latestMaxSeverity: item.latestMaxSeverity,
    latestNewFindings: item.latestNewFindings,
    latestMaxNewSeverity: item.latestMaxNewSeverity,
    suggestedPriority: item.suggestedPriority,
    ownerMatched: item.ownerMatched,
    ownerAssignmentReady: item.ownerAssignmentReady,
    ownerPlaceholder: item.ownerPlaceholder,
    ownerPlaceholderFields: Array.isArray(item.ownerPlaceholderFields) ? item.ownerPlaceholderFields : [],
    owner: item.owner || null,
    team: item.team || null,
    status: item.status || null,
    priority: item.priority || null,
    repo: item.repo || null,
    reason: item.reason,
    action: item.action
  }));
}

function ownerWorkloadExportRows(report, options = {}) {
  const structuredCounts = Boolean(options.structuredCounts);
  return (report.ownerWorkload || [])
    .slice()
    .sort(compareOwnerWorkload)
    .map((item, index) => ({
      recordType: "owner_workload",
      generatedAt: report.generatedAt,
      historiesDir: report.historiesDir,
      ownersPath: report.ownersPath || null,
      ownerGateEnabled: Boolean(report.ownerGate?.enabled),
      ownerGateOk: Boolean(report.ownerGate?.ok),
      ownerGateScope: report.ownerGate?.scope || "owner_readiness",
      rank: index + 1,
      ownerKey: item.ownerKey,
      owner: item.owner || null,
      matched: Boolean(item.matched),
      projectCount: item.projectCount,
      regressionProjectCount: item.regressionProjectCount,
      latestTotalFindings: item.latestTotalFindings,
      latestNewFindings: item.latestNewFindings,
      highestLatestSeverity: item.highestLatestSeverity,
      highestLatestNewSeverity: item.highestLatestNewSeverity,
      teams: Array.isArray(item.teams) ? item.teams : [],
      byStatus: structuredCounts ? sortedCounts(item.byStatus) : countsCell(item.byStatus),
      byPriority: structuredCounts ? sortedCounts(item.byPriority) : countsCell(item.byPriority),
      projectIds: Array.isArray(item.projectIds) ? item.projectIds : []
    }));
}

function csvCell(value) {
  let text;
  if (Array.isArray(value)) {
    text = value.join(";");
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

function countsCell(counts = {}) {
  return Object.entries(countObject(counts))
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => `${key}:${value}`)
    .join(";");
}

function sortedCounts(counts = {}) {
  return Object.fromEntries(Object.entries(countObject(counts)).sort(([a], [b]) => a.localeCompare(b)));
}

function countObject(counts) {
  return counts && typeof counts === "object" && !Array.isArray(counts) ? counts : {};
}

function renderPortfolioMarkdown(report) {
  const lines = [];
  lines.push("# 鸿蒙迁移雷达多项目历史聚合");
  lines.push("");
  lines.push(`- 生成时间：${report.generatedAt}`);
  lines.push(`- 历史目录：\`${report.historiesDir}\``);
  lines.push(`- 项目数：${report.summary.projectCount}`);
  lines.push(`- 历史报告数：${report.summary.historyReportCount}`);
  lines.push(`- 最新风险总数：${report.summary.totalLatestFindings}`);
  lines.push(`- 最新新增风险：${report.summary.totalLatestNewFindings}`);
  lines.push(`- 最新已解决风险：${report.summary.totalLatestResolvedFindings}`);
  lines.push(`- 最高当前风险：${report.summary.highestLatestSeverity}`);
  lines.push(`- 最高最新新增风险：${report.summary.highestLatestNewSeverity}`);
  lines.push(`- 最新回归项目：${report.summary.regressionProjectCount}`);
  lines.push(`- Owner 文件：${report.ownersPath ? `\`${report.ownersPath}\`` : "未提供"}`);
  lines.push(`- Owner 覆盖：${report.summary.ownerCoverage.assignedProjectCount}/${report.summary.projectCount}，未分配 ${report.summary.ownerCoverage.unassignedProjectCount}，占位 ${report.summary.ownerCoverage.placeholderProjectCount || 0}，过期映射 ${report.summary.ownerCoverage.staleProjectCount || 0}`);
  lines.push(`- 门禁：${report.gate.ok ? "通过" : "失败"}${report.gate.failOn ? `（${report.gate.scope} fail-on ${report.gate.failOn}，项目 ${report.gate.failedProjectCount} 个，风险 ${report.gate.failedFindingCount} 项）` : ""}`);
  if (report.ownerGate?.enabled) {
    lines.push(`- Owner 门禁：${report.ownerGate.ok ? "通过" : "失败"}（${report.ownerGate.scope}，缺 owner 文件：${report.ownerGate.missingOwnersPath ? "是" : "否"}，问题项目 ${report.ownerGate.failedProjectCount} 个）`);
  }
  lines.push("");

  lines.push("## Owner 覆盖");
  lines.push("");
  lines.push(`- 已分配：${report.summary.ownerCoverage.assignedProjectCount}`);
  lines.push(`- 未分配：${report.summary.ownerCoverage.unassignedProjectCount}`);
  lines.push(`- 占位待确认：${report.summary.ownerCoverage.placeholderProjectCount || 0}`);
  lines.push(`- 过期映射：${report.summary.ownerCoverage.staleProjectCount || 0}`);
  lines.push(`- 状态分布：${formatCounts(report.summary.ownerCoverage.byStatus)}`);
  lines.push(`- 优先级分布：${formatCounts(report.summary.ownerCoverage.byPriority)}`);
  if (report.summary.ownerCoverage.unassignedProjectIds.length > 0) {
    lines.push(`- 未分配项目：${report.summary.ownerCoverage.unassignedProjectIds.join("、")}`);
  }
  if ((report.summary.ownerCoverage.placeholderProjectIds || []).length > 0) {
    lines.push(`- 占位项目：${report.summary.ownerCoverage.placeholderProjectIds.join("、")}`);
  }
  if ((report.summary.ownerCoverage.staleProjectIds || []).length > 0) {
    lines.push(`- 过期映射项目：${report.summary.ownerCoverage.staleProjectIds.join("、")}`);
  }
  lines.push("");

  lines.push("## Owner 交接缺口");
  lines.push("");
  if (!report.ownerReadinessItems || report.ownerReadinessItems.length === 0) {
    lines.push("无 owner 交接缺口。");
  } else {
    report.ownerReadinessItems.forEach((item, index) => {
      lines.push(`${index + 1}. ${item.projectId}：${item.type}，建议优先级 ${item.suggestedPriority}`);
      lines.push(`   - 交接 ID：\`${item.handoffId}\``);
      if (item.historyReportPath) lines.push(`   - 历史报告：\`${item.historyReportPath}\``);
      lines.push(`   - 风险：最新新增 ${item.latestNewFindings}，最高新增 ${item.latestMaxNewSeverity}`);
      if (item.owner || item.team || item.status || item.priority) {
        lines.push(`   - 当前映射：owner=${item.owner || "无"}，team=${item.team || "无"}，status=${item.status || "无"}，priority=${item.priority || "无"}`);
      }
      lines.push(`   - 原因：${item.reason}`);
      lines.push(`   - 动作：${item.action}`);
    });
  }
  lines.push("");

  lines.push("## Owner 负载");
  lines.push("");
  if (!report.ownerWorkload || report.ownerWorkload.length === 0) {
    lines.push("未提供 owner 文件，无法汇总负责人负载。");
  } else {
    report.ownerWorkload.forEach((item, index) => {
      lines.push(`${index + 1}. ${item.owner || "未分配"}：项目 ${item.projectCount} 个，最新新增 ${item.latestNewFindings}，最高新增 ${item.highestLatestNewSeverity}`);
      lines.push(`   - 回归项目：${item.regressionProjectCount}`);
      lines.push(`   - 团队：${item.teams.length ? item.teams.join("、") : "无"}`);
      lines.push(`   - 状态分布：${formatCounts(item.byStatus)}`);
      lines.push(`   - 优先级分布：${formatCounts(item.byPriority)}`);
      lines.push(`   - 项目：${item.projectIds.join("、")}`);
    });
  }
  lines.push("");

  lines.push("## 项目排序");
  lines.push("");
  if (!report.worstProjects.length) {
    lines.push("无。");
  } else {
    report.worstProjects.forEach((project, index) => {
      lines.push(`${index + 1}. ${project.id}`);
      lines.push(`   - 当前最高风险：${project.latestMaxSeverity}`);
      lines.push(`   - 当前风险总数：${project.latestTotalFindings}`);
      lines.push(`   - 最新新增风险：${project.latestNewFindings}`);
      lines.push(`   - 最新新增最高风险：${project.latestMaxNewSeverity}`);
      renderOwnershipLine(lines, project.ownership);
      lines.push(`   - 历史报告：\`${project.historyReportPath}\``);
    });
  }
  lines.push("");

  lines.push("## 最新回归项目");
  lines.push("");
  if (!report.regressionProjects.length) {
    lines.push("无。");
  } else {
    report.regressionProjects.forEach((project, index) => {
      lines.push(`${index + 1}. ${project.id}：新增 ${project.latestNewFindings}，最高 ${project.latestMaxNewSeverity}${formatOwnershipSuffix(project.ownership)}`);
    });
  }
  lines.push("");

  lines.push("## 重复新增规则");
  lines.push("");
  if (!report.recurringRuleIds.length) {
    lines.push("无跨项目重复新增规则。");
  } else {
    report.recurringRuleIds.forEach((item, index) => {
      lines.push(`${index + 1}. \`${item.ruleId}\`：项目 ${item.projectCount} 个，风险 ${item.findingCount} 项，最高 ${item.maxSeverity}`);
      lines.push(`   - 项目：${item.projectIds.join("、")}`);
    });
  }
  lines.push("");

  lines.push("## 使用边界");
  lines.push("");
  lines.push("- portfolio 只读取 history --json 输出文件，不重新扫描项目。");
  lines.push("- portfolio --owners 只读取本地 owner JSON，不写回文件。");
  lines.push("- portfolio 不保存数据库、不上传云端、不提供账号、角色或共享团队空间。");
  lines.push("");
  return `${lines.join("\n")}\n`;
}

function renderOwnershipLine(lines, ownership) {
  if (!ownership) return;
  if (!ownership.assignmentReady) {
    lines.push(`   - 负责人：未分配${ownership.placeholder ? `（占位字段：${ownership.placeholderFields.join("、")}）` : ""}`);
    return;
  }
  lines.push(`   - 负责人：${ownership.owner || "unknown"} / ${ownership.team || "unknown"} / ${ownership.status || "unknown"} / ${ownership.priority || "unknown"}`);
  if (ownership.repo) lines.push(`   - 仓库：${ownership.repo}`);
  if (ownership.notes) lines.push(`   - 备注：${ownership.notes}`);
}

function formatOwnershipSuffix(ownership) {
  if (!ownership) return "";
  if (!ownership.assignmentReady) return ownership.placeholder ? "，负责人：未分配（占位待确认）" : "，负责人：未分配";
  return `，负责人：${ownership.owner || "unknown"}，优先级：${ownership.priority || "unknown"}`;
}

function topRuleIds(findings) {
  const byRule = new Map();
  for (const finding of findings) {
    const normalized = normalizeFinding(finding);
    const ruleId = normalized.ruleId;
    if (!byRule.has(ruleId)) {
      byRule.set(ruleId, {
        ruleId,
        findingCount: 0,
        maxSeverity: "none"
      });
    }
    const record = byRule.get(ruleId);
    record.findingCount += 1;
    record.maxSeverity = higherSeverity(record.maxSeverity, normalized.severity);
  }
  return Array.from(byRule.values()).sort(compareRuleCounts);
}

function normalizeFinding(finding = {}) {
  return {
    fingerprint: finding.fingerprint || "",
    ruleId: finding.ruleId || "unknown",
    severity: finding.severity || "low"
  };
}

function compactProject(project) {
  const result = {
    id: project.id,
    historyReportPath: project.historyReportPath,
    projectPaths: project.projectPaths,
    latestTotalFindings: project.latestTotalFindings,
    latestMaxSeverity: project.latestMaxSeverity,
    latestNewFindings: project.latestNewFindings,
    latestMaxNewSeverity: project.latestMaxNewSeverity
  };
  if (project.ownership) result.ownership = project.ownership;
  return result;
}

function compareProjectsById(a, b) {
  return a.project.id.localeCompare(b.project.id);
}

function compareProjectRisk(a, b) {
  const latestSeverityDiff = severityRank(b.latestMaxSeverity) - severityRank(a.latestMaxSeverity);
  if (latestSeverityDiff !== 0) return latestSeverityDiff;
  const findingDiff = b.latestTotalFindings - a.latestTotalFindings;
  if (findingDiff !== 0) return findingDiff;
  const newSeverityDiff = severityRank(b.latestMaxNewSeverity) - severityRank(a.latestMaxNewSeverity);
  if (newSeverityDiff !== 0) return newSeverityDiff;
  const newDiff = b.latestNewFindings - a.latestNewFindings;
  if (newDiff !== 0) return newDiff;
  return a.id.localeCompare(b.id);
}

function compareFailedProjects(a, b) {
  const severityDiff = severityRank(b.maxSeverity) - severityRank(a.maxSeverity);
  if (severityDiff !== 0) return severityDiff;
  const findingDiff = b.failedFindingCount - a.failedFindingCount;
  if (findingDiff !== 0) return findingDiff;
  return a.id.localeCompare(b.id);
}

function compareRuleCounts(a, b) {
  const severityDiff = severityRank(b.maxSeverity) - severityRank(a.maxSeverity);
  if (severityDiff !== 0) return severityDiff;
  const countDiff = b.findingCount - a.findingCount;
  if (countDiff !== 0) return countDiff;
  return a.ruleId.localeCompare(b.ruleId);
}

function compareRecurringRuleIds(a, b) {
  const projectDiff = b.projectCount - a.projectCount;
  if (projectDiff !== 0) return projectDiff;
  return compareRuleCounts(a, b);
}

function compareOwnerWorkload(a, b) {
  const severityDiff = severityRank(b.highestLatestNewSeverity) - severityRank(a.highestLatestNewSeverity);
  if (severityDiff !== 0) return severityDiff;
  const newDiff = b.latestNewFindings - a.latestNewFindings;
  if (newDiff !== 0) return newDiff;
  const totalDiff = b.latestTotalFindings - a.latestTotalFindings;
  if (totalDiff !== 0) return totalDiff;
  const projectDiff = b.projectCount - a.projectCount;
  if (projectDiff !== 0) return projectDiff;
  return a.ownerKey.localeCompare(b.ownerKey);
}

function compareOwnerReadinessItems(a, b) {
  const aStale = a.type === "stale_owner_mapping";
  const bStale = b.type === "stale_owner_mapping";
  if (aStale !== bStale) return aStale ? 1 : -1;
  const severityDiff = severityRank(b.latestMaxNewSeverity) - severityRank(a.latestMaxNewSeverity);
  if (severityDiff !== 0) return severityDiff;
  const newDiff = b.latestNewFindings - a.latestNewFindings;
  if (newDiff !== 0) return newDiff;
  const totalDiff = b.latestTotalFindings - a.latestTotalFindings;
  if (totalDiff !== 0) return totalDiff;
  return a.projectId.localeCompare(b.projectId);
}

function maxSeverity(severities) {
  let current = "none";
  for (const severity of severities || []) {
    current = higherSeverity(current, severity || "none");
  }
  return current;
}

function higherSeverity(a, b) {
  return severityRank(b) > severityRank(a) ? b : a;
}

function sum(items, fn) {
  return items.reduce((total, item) => total + (Number(fn(item)) || 0), 0);
}

function countOwnership(projects, field) {
  return projects.reduce((counts, project) => {
    const value = project.ownership?.[field] || "unknown";
    counts[value] = (counts[value] || 0) + 1;
    return counts;
  }, {});
}

function formatCounts(counts = {}) {
  const entries = Object.entries(counts);
  if (entries.length === 0) return "无";
  return entries.map(([key, value]) => `${key}=${value}`).join("、");
}

function incrementCount(counts, key) {
  counts[key] = (counts[key] || 0) + 1;
}

function number(value) {
  return Number.isFinite(Number(value)) ? Number(value) : 0;
}

function validateFailOn(failOn) {
  if (!failOn) return;
  if (!["high", "critical"].includes(failOn)) {
    throw new Error(`invalid portfolio fail-on: ${failOn}`);
  }
}

function suggestedOwnerPriority(severity) {
  if (severity === "critical" || severity === "high") return "P0";
  if (severity === "medium") return "P1";
  if (severity === "low") return "P2";
  return "P3";
}

module.exports = {
  buildPortfolioOwnersTemplate,
  buildPortfolioReport,
  renderPortfolio,
  writePortfolioBundle
};
