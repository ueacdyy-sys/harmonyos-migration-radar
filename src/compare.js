const fs = require("node:fs/promises");
const { severityRank } = require("./rules");

const SEVERITIES = ["critical", "high", "medium", "low"];

async function loadScanReport(reportPath, label = "report") {
  if (!reportPath) throw new Error(`invalid scan report: ${label} path is required`);
  let content;
  try {
    content = await fs.readFile(reportPath, "utf-8");
  } catch (error) {
    throw new Error(`invalid scan report: ${reportPath}: ${error.message}`);
  }

  let report;
  try {
    report = JSON.parse(content);
  } catch (error) {
    throw new Error(`invalid scan report: ${reportPath}: JSON parse failed: ${error.message}`);
  }

  if (!report || typeof report !== "object" || Array.isArray(report)) {
    throw new Error(`invalid scan report: ${reportPath}: expected report object`);
  }
  if (!Array.isArray(report.findings)) {
    throw new Error(`invalid scan report: ${reportPath}: findings must be an array`);
  }
  return report;
}

function buildReportComparison({
  tool = "harmonyos-radar",
  version,
  generatedAt,
  baseReportPath,
  currentReportPath,
  baseReport,
  currentReport,
  failOn = null
}) {
  validateFailOn(failOn);
  const baseFindings = indexFindings(baseReport.findings || []);
  const currentFindings = indexFindings(currentReport.findings || []);
  const newFindings = [];
  const existingFindings = [];
  const resolvedFindings = [];

  for (const [fingerprint, finding] of currentFindings.entries()) {
    if (baseFindings.has(fingerprint)) {
      existingFindings.push(finding);
    } else {
      newFindings.push(finding);
    }
  }

  for (const [fingerprint, finding] of baseFindings.entries()) {
    if (!currentFindings.has(fingerprint)) {
      resolvedFindings.push(finding);
    }
  }

  newFindings.sort(compareFindings);
  existingFindings.sort(compareFindings);
  resolvedFindings.sort(compareFindings);

  const gate = buildGate(newFindings, failOn);
  return {
    ok: gate.ok,
    tool,
    version,
    generatedAt,
    baseReportPath,
    currentReportPath,
    summary: {
      baseFindings: baseFindings.size,
      currentFindings: currentFindings.size,
      newFindings: newFindings.length,
      existingFindings: existingFindings.length,
      resolvedFindings: resolvedFindings.length,
      maxNewSeverity: maxSeverity(newFindings),
      newBySeverity: severityCounts(newFindings),
      resolvedBySeverity: severityCounts(resolvedFindings),
      projectChanged: projectChanged(baseReport, currentReport, newFindings, resolvedFindings)
    },
    newFindings,
    existingFindings,
    resolvedFindings,
    gate
  };
}

function renderCompare(report, format) {
  if (format === "json") return `${JSON.stringify(report, null, 2)}\n`;
  if (format === "markdown") return renderCompareMarkdown(report);
  throw new Error(`unsupported compare format: ${format}`);
}

function indexFindings(findings) {
  const result = new Map();
  for (const finding of findings) {
    const normalized = normalizeFinding(finding);
    if (!result.has(normalized.fingerprint)) {
      result.set(normalized.fingerprint, normalized);
    }
  }
  return result;
}

function normalizeFinding(finding = {}) {
  const evidence = Array.isArray(finding.evidence) ? finding.evidence : [];
  const fingerprint = finding.fingerprint || fingerprintFromFinding(finding);
  return {
    fingerprint,
    ruleId: finding.ruleId || "unknown",
    severity: finding.severity || "low",
    title: finding.title || finding.ruleId || "Untitled finding",
    reason: finding.reason || "",
    recommendation: finding.recommendation || "",
    area: finding.area || "unknown",
    impact: finding.impact || {},
    evidence,
    remediation: finding.remediation || null,
    sourceRefs: Array.isArray(finding.sourceRefs) ? finding.sourceRefs : [],
    sources: Array.isArray(finding.sources) ? finding.sources : [],
    sourceSummary: finding.sourceSummary || null,
    properties: finding.properties || {}
  };
}

function fingerprintFromFinding(finding = {}) {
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

function buildGate(newFindings, failOn) {
  const failed = failOn
    ? newFindings.filter((finding) => severityRank(finding.severity) >= severityRank(failOn))
    : [];
  return {
    failOn: failOn || null,
    ok: failed.length === 0,
    failedFindingCount: failed.length,
    failedFingerprints: failed.map((finding) => finding.fingerprint)
  };
}

function validateFailOn(failOn) {
  if (!failOn) return;
  if (!["high", "critical"].includes(failOn)) {
    throw new Error(`invalid compare fail-on: ${failOn}`);
  }
}

function severityCounts(findings) {
  const counts = Object.fromEntries(SEVERITIES.map((severity) => [severity, 0]));
  for (const finding of findings) {
    if (!counts[finding.severity]) counts[finding.severity] = 0;
    counts[finding.severity] += 1;
  }
  return counts;
}

function maxSeverity(findings) {
  if (!findings.length) return "none";
  return findings.reduce((current, finding) => {
    return severityRank(finding.severity) > severityRank(current) ? finding.severity : current;
  }, "low");
}

function projectChanged(baseReport, currentReport, newFindings, resolvedFindings) {
  const basePath = normalizePath(baseReport.projectPath || "");
  const currentPath = normalizePath(currentReport.projectPath || "");
  return basePath !== currentPath || newFindings.length > 0 || resolvedFindings.length > 0;
}

function normalizePath(value) {
  return String(value || "").replace(/\\/g, "/");
}

function compareFindings(a, b) {
  const severityDiff = severityRank(b.severity) - severityRank(a.severity);
  if (severityDiff !== 0) return severityDiff;
  const ruleDiff = String(a.ruleId).localeCompare(String(b.ruleId));
  if (ruleDiff !== 0) return ruleDiff;
  return String(a.fingerprint).localeCompare(String(b.fingerprint));
}

function renderCompareMarkdown(report) {
  const lines = [];
  lines.push("# 鸿蒙迁移雷达报告对比");
  lines.push("");
  lines.push(`- 生成时间：${report.generatedAt}`);
  lines.push(`- 基准报告：\`${report.baseReportPath}\``);
  lines.push(`- 当前报告：\`${report.currentReportPath}\``);
  lines.push(`- 基准风险：${report.summary.baseFindings}`);
  lines.push(`- 当前风险：${report.summary.currentFindings}`);
  lines.push(`- 新增风险：${report.summary.newFindings}`);
  lines.push(`- 仍存在风险：${report.summary.existingFindings}`);
  lines.push(`- 已解决风险：${report.summary.resolvedFindings}`);
  lines.push(`- 新增最高风险：${report.summary.maxNewSeverity}`);
  lines.push(`- 项目变化：${report.summary.projectChanged ? "是" : "否"}`);
  lines.push(`- 门禁：${report.gate.ok ? "通过" : "失败"}${report.gate.failOn ? `（fail-on ${report.gate.failOn}，失败 ${report.gate.failedFindingCount} 项）` : ""}`);
  lines.push("");

  renderFindingSection(lines, "新增风险", report.newFindings, true);
  renderFindingSection(lines, "仍存在风险", report.existingFindings, false);
  renderFindingSection(lines, "已解决风险", report.resolvedFindings, false);
  return `${lines.join("\n")}\n`;
}

function renderFindingSection(lines, title, findings, includeAction) {
  lines.push(`## ${title}`);
  lines.push("");
  if (!findings.length) {
    lines.push("无。");
    lines.push("");
    return;
  }
  findings.forEach((finding, index) => {
    lines.push(`### ${index + 1}. [${finding.severity}] ${finding.title}`);
    lines.push("");
    lines.push(`- 规则：\`${finding.ruleId}\``);
    lines.push(`- 指纹：\`${finding.fingerprint}\``);
    if (finding.reason) lines.push(`- 原因：${finding.reason}`);
    if (finding.recommendation) lines.push(`- 建议：${finding.recommendation}`);
    if (finding.remediation) {
      lines.push(`- 负责人建议：${finding.remediation.owner || "未声明"}`);
      const acceptance = Array.isArray(finding.remediation.acceptance) ? finding.remediation.acceptance.join("；") : "";
      if (acceptance) lines.push(`- 验收口径：${acceptance}`);
    }
    if (finding.sourceRefs.length > 0) {
      lines.push(`- 来源：${finding.sourceRefs.join("、")}`);
    }
    const evidence = displayEvidence(finding.evidence, 3);
    if (evidence.length > 0) {
      lines.push("- 证据：");
      evidence.forEach((item) => {
        lines.push(`  - \`${item.file || "unknown"}:${item.line || 1}\`：${item.excerpt || item.message || item.kind || ""}`);
      });
    }
    if (includeAction) {
      lines.push("- 复检：修复后重新运行 scan 生成 current report，再用 compare 确认该指纹不再属于新增风险。");
    }
    lines.push("");
  });
}

function displayEvidence(evidence, limit) {
  const seen = new Set();
  const output = [];
  for (const item of evidence || []) {
    const key = `${item.file || ""}:${item.line || 1}:${item.excerpt || item.message || item.kind || ""}`;
    if (seen.has(key)) continue;
    seen.add(key);
    output.push(item);
    if (output.length >= limit) break;
  }
  return output;
}

module.exports = {
  buildReportComparison,
  loadScanReport,
  renderCompare
};
