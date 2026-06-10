const fs = require("node:fs/promises");
const path = require("node:path");
const { buildReportComparison, loadScanReport } = require("./compare");
const { severityRank } = require("./rules");

async function buildHistoryReport({
  tool = "harmonyos-radar",
  version,
  generatedAt,
  reportsDir,
  failOn = null
}) {
  validateFailOn(failOn);
  const reports = await loadHistoryReports(reportsDir);
  const transitions = [];

  for (let index = 1; index < reports.length; index += 1) {
    const from = reports[index - 1];
    const to = reports[index];
    const comparison = buildReportComparison({
      tool,
      version,
      generatedAt,
      baseReportPath: from.reportPath,
      currentReportPath: to.reportPath,
      baseReport: from.report,
      currentReport: to.report
    });
    transitions.push({
      index,
      fromReportPath: from.reportPath,
      toReportPath: to.reportPath,
      fromGeneratedAt: from.generatedAt,
      toGeneratedAt: to.generatedAt,
      summary: comparison.summary,
      newFindings: comparison.newFindings,
      resolvedFindings: comparison.resolvedFindings
    });
  }

  const latestTransition = transitions[transitions.length - 1];
  const gate = latestGate(latestTransition, failOn);
  return {
    ok: gate.ok,
    tool,
    version,
    generatedAt,
    reportsDir,
    summary: summarizeHistory(reports, transitions),
    reports: reports.map(({ report, ...item }) => item),
    transitions,
    gate
  };
}

async function loadHistoryReports(reportsDir) {
  const entries = await readReportEntries(reportsDir);
  const reports = [];
  for (const entry of entries) {
    const report = await loadScanReport(entry.reportPath, "history");
    reports.push({
      reportPath: entry.reportPath,
      fileName: entry.fileName,
      generatedAt: report.generatedAt || null,
      projectPath: report.projectPath || null,
      totalFindings: Array.isArray(report.findings) ? report.findings.length : 0,
      maxSeverity: report.summary?.maxSeverity || maxSeverity(report.findings || []),
      counts: report.summary?.counts || severityCounts(report.findings || []),
      sortTime: timestamp(report.generatedAt) || entry.mtimeMs,
      report
    });
  }
  reports.sort((a, b) => {
    const timeDiff = a.sortTime - b.sortTime;
    if (timeDiff !== 0) return timeDiff;
    return a.fileName.localeCompare(b.fileName);
  });
  if (reports.length < 2) {
    throw new Error(`invalid report history: expected at least two scan JSON reports in ${reportsDir}`);
  }
  return reports;
}

async function readReportEntries(reportsDir) {
  if (!reportsDir) throw new Error("invalid report history: reportsDir is required");
  let stat;
  try {
    stat = await fs.stat(reportsDir);
  } catch (error) {
    throw new Error(`invalid report history: ${reportsDir}: ${error.message}`);
  }
  if (!stat.isDirectory()) {
    throw new Error(`invalid report history: expected directory: ${reportsDir}`);
  }
  const entries = await fs.readdir(reportsDir, { withFileTypes: true });
  const jsonFiles = [];
  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.toLowerCase().endsWith(".json")) continue;
    const reportPath = path.join(reportsDir, entry.name);
    const fileStat = await fs.stat(reportPath);
    jsonFiles.push({
      fileName: entry.name,
      reportPath,
      mtimeMs: fileStat.mtimeMs
    });
  }
  return jsonFiles.sort((a, b) => a.fileName.localeCompare(b.fileName));
}

function summarizeHistory(reports, transitions) {
  const latest = reports[reports.length - 1];
  const latestTransition = transitions[transitions.length - 1];
  const allNewFindings = transitions.flatMap((transition) => transition.newFindings);
  return {
    reportCount: reports.length,
    transitionCount: transitions.length,
    firstGeneratedAt: reports[0]?.generatedAt || null,
    latestGeneratedAt: latest?.generatedAt || null,
    latestTotalFindings: latest?.totalFindings || 0,
    latestMaxSeverity: latest?.maxSeverity || "none",
    totalNewFindings: sum(transitions, (transition) => transition.summary.newFindings),
    totalResolvedFindings: sum(transitions, (transition) => transition.summary.resolvedFindings),
    latestNewFindings: latestTransition?.summary.newFindings || 0,
    latestResolvedFindings: latestTransition?.summary.resolvedFindings || 0,
    latestMaxNewSeverity: latestTransition?.summary.maxNewSeverity || "none",
    highestNewSeverity: maxSeverity(allNewFindings),
    regressionTransitions: transitions.filter((transition) => transition.summary.newFindings > 0).length,
    projectPaths: Array.from(new Set(reports.map((report) => report.projectPath).filter(Boolean)))
  };
}

function latestGate(latestTransition, failOn) {
  const failed = failOn && latestTransition
    ? latestTransition.newFindings.filter((finding) => severityRank(finding.severity) >= severityRank(failOn))
    : [];
  return {
    failOn: failOn || null,
    scope: "latest_transition",
    ok: failed.length === 0,
    failedFindingCount: failed.length,
    failedFingerprints: failed.map((finding) => finding.fingerprint)
  };
}

function renderHistory(report, format) {
  if (format === "json") return `${JSON.stringify(report, null, 2)}\n`;
  if (format === "markdown") return renderHistoryMarkdown(report);
  throw new Error(`unsupported history format: ${format}`);
}

function renderHistoryMarkdown(report) {
  const lines = [];
  lines.push("# 鸿蒙迁移雷达本地历史索引");
  lines.push("");
  lines.push(`- 生成时间：${report.generatedAt}`);
  lines.push(`- 报告目录：\`${report.reportsDir}\``);
  lines.push(`- 报告数量：${report.summary.reportCount}`);
  lines.push(`- 连续变化：${report.summary.transitionCount}`);
  lines.push(`- 最新风险总数：${report.summary.latestTotalFindings}`);
  lines.push(`- 最新最高风险：${report.summary.latestMaxSeverity}`);
  lines.push(`- 最新新增风险：${report.summary.latestNewFindings}`);
  lines.push(`- 最新已解决风险：${report.summary.latestResolvedFindings}`);
  lines.push(`- 最新新增最高风险：${report.summary.latestMaxNewSeverity}`);
  lines.push(`- 门禁：${report.gate.ok ? "通过" : "失败"}${report.gate.failOn ? `（${report.gate.scope} fail-on ${report.gate.failOn}，失败 ${report.gate.failedFindingCount} 项）` : ""}`);
  lines.push("");

  lines.push("## 报告序列");
  lines.push("");
  report.reports.forEach((item, index) => {
    lines.push(`${index + 1}. \`${item.reportPath}\``);
    lines.push(`   - 生成时间：${item.generatedAt || "unknown"}`);
    lines.push(`   - 项目路径：${item.projectPath || "unknown"}`);
    lines.push(`   - 风险：${item.totalFindings}，最高：${item.maxSeverity}`);
  });
  lines.push("");

  lines.push("## 连续变化");
  lines.push("");
  report.transitions.forEach((transition) => {
    lines.push(`### ${transition.index}. ${fileName(transition.fromReportPath)} -> ${fileName(transition.toReportPath)}`);
    lines.push("");
    lines.push(`- 新增：${transition.summary.newFindings}`);
    lines.push(`- 仍存在：${transition.summary.existingFindings}`);
    lines.push(`- 已解决：${transition.summary.resolvedFindings}`);
    lines.push(`- 新增最高风险：${transition.summary.maxNewSeverity}`);
    renderFindingPreview(lines, "新增风险", transition.newFindings);
    renderFindingPreview(lines, "已解决风险", transition.resolvedFindings);
  });

  lines.push("## 使用边界");
  lines.push("");
  lines.push("- history 只读取已有 scan JSON 报告，不重新扫描项目。");
  lines.push("- history 不保存数据库、不上传云端、不替代团队看板。");
  lines.push("");
  return `${lines.join("\n")}\n`;
}

function renderFindingPreview(lines, title, findings) {
  lines.push(`- ${title}：`);
  if (!findings.length) {
    lines.push("  - 无");
    return;
  }
  findings.slice(0, 5).forEach((finding) => {
    lines.push(`  - [${finding.severity}] ${finding.ruleId}：${finding.title}`);
  });
  if (findings.length > 5) {
    lines.push(`  - 其余 ${findings.length - 5} 项见 JSON。`);
  }
}

function fileName(file) {
  return path.basename(String(file || ""));
}

function sum(items, fn) {
  return items.reduce((total, item) => total + (Number(fn(item)) || 0), 0);
}

function severityCounts(findings) {
  const counts = { critical: 0, high: 0, medium: 0, low: 0 };
  for (const finding of findings || []) {
    if (!counts[finding.severity]) counts[finding.severity] = 0;
    counts[finding.severity] += 1;
  }
  return counts;
}

function maxSeverity(findings) {
  if (!findings || findings.length === 0) return "none";
  return findings.reduce((current, finding) => {
    return severityRank(finding.severity) > severityRank(current) ? finding.severity : current;
  }, "low");
}

function timestamp(value) {
  if (!value) return 0;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function validateFailOn(failOn) {
  if (!failOn) return;
  if (!["high", "critical"].includes(failOn)) {
    throw new Error(`invalid history fail-on: ${failOn}`);
  }
}

module.exports = {
  buildHistoryReport,
  renderHistory
};
