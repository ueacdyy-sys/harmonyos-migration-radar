const { severityRank } = require("./rules");

function toJson(report) {
  return `${JSON.stringify(report, null, 2)}\n`;
}

function toSarif(report) {
  const rules = uniqueBy(report.findings, (finding) => finding.ruleId).map((finding) => ({
    id: finding.ruleId,
    name: finding.title,
    shortDescription: { text: finding.title },
    fullDescription: { text: finding.reason },
    help: { text: finding.recommendation },
    properties: {
      severity: finding.severity,
      originalSeverity: finding.originalSeverity,
      area: finding.area,
      impact: finding.impact,
      remediation: finding.remediation,
      sourceRefs: finding.sourceRefs,
      sources: finding.sources,
      sourceSummary: finding.sourceSummary,
      fingerprint: finding.fingerprint,
      baselineStatus: finding.baselineStatus,
      ...(finding.properties || {})
    }
  }));

  const results = report.findings.map((finding) => ({
    ruleId: finding.ruleId,
    level: sarifLevel(finding.severity),
    message: { text: `${finding.title}: ${finding.recommendation}` },
    locations: finding.evidence.slice(0, 5).map((item) => ({
      physicalLocation: {
        artifactLocation: { uri: normalizeUri(item.file) },
        region: {
          startLine: item.line || 1,
          snippet: { text: item.excerpt || item.message || "" }
        }
      }
    })),
    properties: {
      severity: finding.severity,
      originalSeverity: finding.originalSeverity,
      area: finding.area,
      impact: finding.impact,
      remediation: finding.remediation,
      sourceRefs: finding.sourceRefs,
      sources: finding.sources,
      sourceSummary: finding.sourceSummary,
      fingerprint: finding.fingerprint,
      baselineStatus: finding.baselineStatus,
      ...(finding.properties || {})
    }
  }));

  return `${JSON.stringify({
    version: "2.1.0",
    $schema: "https://json.schemastore.org/sarif-2.1.0.json",
    runs: [
      {
        tool: {
          driver: {
            name: report.tool,
            version: report.version,
            informationUri: "https://developer.huawei.com/consumer/cn/",
            rules
          }
        },
        results
      }
    ]
  }, null, 2)}\n`;
}

function uniqueBy(items, keyFn) {
  const seen = new Set();
  return items.filter((item) => {
    const key = keyFn(item);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function toMarkdown(report) {
  const lines = [];
  lines.push("# 鸿蒙迁移雷达扫描报告");
  lines.push("");
  lines.push(`- 项目路径：\`${report.projectPath}\``);
  lines.push(`- 生成时间：${report.generatedAt}`);
  lines.push(`- 发现数量：${report.summary.totalFindings}`);
  lines.push(`- 最高风险：${report.summary.maxSeverity}`);
  if (report.baseline) {
    lines.push(`- Baseline：新增=${report.baseline.newFindings}，已存在=${report.baseline.existingFindings}，已解决=${report.baseline.resolvedFindings}`);
  }
  if (report.config) {
    lines.push(`- 配置：禁用规则=${report.config.disabledRules.length}，严重级别覆盖=${Object.keys(report.config.severityOverrides).length}，默认 fail-on=${report.config.failOn || "未设置"}`);
  }
  lines.push("");

  lines.push("## 识别结果");
  lines.push("");
  lines.push(`- 技术栈：${report.scan.stacks.join("、") || "未识别"}`);
  lines.push(`- 能力：${report.scan.capabilities.join("、") || "未识别"}`);
  lines.push(`- 权限：${report.scan.permissions.join("、") || "未识别"}`);
  lines.push(`- 关键文件：${report.scan.detectedFiles.map((file) => `\`${file}\``).join("、") || "未识别"}`);
  lines.push("");

  lines.push("## 风险发现");
  lines.push("");
  if (report.findings.length === 0) {
    lines.push("未发现规则命中的风险。");
  }
  report.findings.forEach((finding, index) => {
    lines.push(`### ${index + 1}. [${finding.severity}] ${finding.title}`);
    lines.push("");
    lines.push(`- 规则：\`${finding.ruleId}\``);
    lines.push(`- 指纹：\`${finding.fingerprint}\``);
    if (finding.baselineStatus) lines.push(`- Baseline 状态：${finding.baselineStatus}`);
    if (finding.originalSeverity) lines.push(`- 原始优先级：${finding.originalSeverity}`);
    lines.push(`- 领域：${finding.area}`);
    lines.push(`- 原因：${finding.reason}`);
    lines.push(`- 建议：${finding.recommendation}`);
    if (finding.remediation) {
      lines.push(`- 负责人建议：${finding.remediation.owner}`);
      lines.push(`- 验收口径：${(finding.remediation.acceptance || []).join("；")}`);
    }
    if (Array.isArray(finding.sources) && finding.sources.length > 0) {
      lines.push(`- 来源：${formatSources(finding.sources)}`);
    }
    if (finding.sourceSummary) {
      lines.push(`- 来源等级：${formatSourceSummary(finding.sourceSummary)}`);
    }
    lines.push(`- 影响：迁移=${yesNo(finding.impact.migration)}，上架=${yesNo(finding.impact.submission)}，真机测试=${yesNo(finding.impact.deviceTesting)}`);
    lines.push("- 证据：");
    displayEvidence(finding.evidence).forEach((item) => {
      lines.push(`  - \`${item.file}:${item.line}\`：${item.excerpt || item.message}`);
    });
    lines.push("");
  });

  lines.push("## 7 天行动清单");
  lines.push("");
  buildActions(report.findings).forEach((action, index) => {
    lines.push(`${index + 1}. ${action}`);
  });
  lines.push("");
  return `${lines.join("\n")}\n`;
}

function toActionPlan(report) {
  const lines = [];
  lines.push("# 鸿蒙迁移雷达行动计划");
  lines.push("");
  lines.push(`- 项目路径：\`${report.projectPath}\``);
  lines.push(`- 生成时间：${report.generatedAt}`);
  lines.push(`- 风险总数：${report.summary.totalFindings}`);
  lines.push(`- 最高风险：${report.summary.maxSeverity}`);
  if (report.baseline) {
    lines.push(`- Baseline：新增=${report.baseline.newFindings}，已存在=${report.baseline.existingFindings}，已解决=${report.baseline.resolvedFindings}`);
  }
  if (report.config) {
    lines.push(`- 配置：禁用规则=${report.config.disabledRules.length}，严重级别覆盖=${Object.keys(report.config.severityOverrides).length}，默认 fail-on=${report.config.failOn || "未设置"}`);
  }
  lines.push("");
  lines.push("## 执行原则");
  lines.push("");
  lines.push("- P0 先处理会阻断迁移、上架或 CI 合入的风险。");
  lines.push("- P1 处理高概率返工项，优先补齐证据、配置和专项验证。");
  lines.push("- P2 做后续验证和低风险收敛，避免在主线修复中扩散范围。");
  lines.push("");

  const groups = groupActionFindings(report.findings || []);
  renderActionGroup(lines, "P0 立即处理", groups.p0, report.baseline);
  renderActionGroup(lines, "P1 本周处理", groups.p1, report.baseline);
  renderActionGroup(lines, "P2 后续验证", groups.p2, report.baseline);
  lines.push("## 复检命令");
  lines.push("");
  lines.push("```powershell");
  lines.push("harmonyos-radar scan . --format json --out harmonyos-radar-report.json");
  lines.push("harmonyos-radar scan . --format action-plan --out harmonyos-action-plan.md");
  lines.push("```");
  lines.push("");
  return `${lines.join("\n")}\n`;
}

function renderActionGroup(lines, title, findings, baseline) {
  lines.push(`## ${title}`);
  lines.push("");
  if (findings.length === 0) {
    lines.push("暂无任务。");
    lines.push("");
    return;
  }
  findings.forEach((finding, index) => {
    const actionId = `${title.slice(0, 2)}-${String(index + 1).padStart(2, "0")}`;
    lines.push(`### ${actionId} [${finding.severity}] ${finding.title}`);
    lines.push("");
    lines.push(`- 规则 ID：\`${finding.ruleId}\``);
    lines.push(`- Baseline 状态：${finding.baselineStatus || (baseline ? "new" : "未启用")}`);
    if (finding.originalSeverity) lines.push(`- 原始严重级别：${finding.originalSeverity}`);
    lines.push(`- 负责人建议：${ownerForFinding(finding)}`);
    lines.push(`- 影响面：迁移=${yesNo(finding.impact.migration)}，上架=${yesNo(finding.impact.submission)}，真机测试=${yesNo(finding.impact.deviceTesting)}`);
    if (Array.isArray(finding.sources) && finding.sources.length > 0) {
      lines.push(`- 来源：${formatSources(finding.sources)}`);
    }
    if (finding.sourceSummary) {
      lines.push(`- 来源等级：${formatSourceSummary(finding.sourceSummary)}`);
    }
    lines.push(`- 为什么要做：${finding.reason}`);
    lines.push(`- 修复动作：${finding.recommendation}`);
    const checklist = finding.remediation?.checklist || [];
    if (checklist.length > 0) {
      lines.push("- 检查项：");
      checklist.forEach((item) => lines.push(`  - ${item}`));
    }
    lines.push(`- 验收口径：${acceptanceForFinding(finding)}`);
    lines.push("- 证据：");
    displayEvidence(finding.evidence, 3).forEach((item) => {
      lines.push(`  - \`${item.file}:${item.line || 1}\`：${item.excerpt || item.message || item.kind}`);
    });
    lines.push("");
  });
}

function displayEvidence(evidence, limit = Infinity) {
  const seen = new Set();
  const items = [];
  for (const item of evidence || []) {
    const text = item.excerpt || item.message || item.kind || "";
    const key = `${item.file}:${item.line || 1}:${text}`;
    if (seen.has(key)) continue;
    seen.add(key);
    items.push(item);
    if (items.length >= limit) break;
  }
  return items;
}

function groupActionFindings(findings) {
  const sorted = findings.slice().sort(compareActionFindings);
  return {
    p0: sorted.filter((finding) => actionPriority(finding) === "p0"),
    p1: sorted.filter((finding) => actionPriority(finding) === "p1"),
    p2: sorted.filter((finding) => actionPriority(finding) === "p2")
  };
}

function compareActionFindings(a, b) {
  const baselineDiff = baselineRank(a.baselineStatus) - baselineRank(b.baselineStatus);
  if (baselineDiff !== 0) return baselineDiff;
  const severityDiff = severityRank(b.severity) - severityRank(a.severity);
  if (severityDiff !== 0) return severityDiff;
  const areaDiff = areaRank(a.area) - areaRank(b.area);
  if (areaDiff !== 0) return areaDiff;
  return String(a.ruleId).localeCompare(String(b.ruleId));
}

function actionPriority(finding) {
  if (finding.severity === "critical") return "p0";
  if (finding.severity === "high" && finding.baselineStatus === "new") return "p0";
  if (finding.severity === "high" || finding.severity === "medium") return "p1";
  return "p2";
}

function baselineRank(status) {
  if (status === "new") return 0;
  if (status === "existing") return 2;
  return 1;
}

function areaRank(area) {
  return { submission: 0, migration: 1, commercial: 2, testing: 3 }[area] ?? 4;
}

function ownerForFinding(finding) {
  if (finding.remediation?.owner) return finding.remediation.owner;
  if (finding.area === "submission") return "上架/合规负责人";
  if (finding.area === "commercial") return "商业化负责人";
  if (finding.area === "testing") return "测试负责人";
  if (finding.impact?.submission) return "迁移负责人 + 上架/合规负责人";
  return "迁移负责人";
}

function acceptanceForFinding(finding) {
  if (Array.isArray(finding.remediation?.acceptance) && finding.remediation.acceptance.length > 0) {
    return finding.remediation.acceptance.join("；");
  }
  const base = `重新运行 \`harmonyos-radar scan . --format json\`，确认 \`${finding.ruleId}\` 不再出现或证据已更新`;
  if (finding.baselineStatus === "new") {
    return `${base}，并确认 baseline 中不再标记为新增风险。`;
  }
  if (finding.baselineStatus === "existing") {
    return `${base}，并在下一次 baseline 刷新时移除历史债。`;
  }
  return `${base}。`;
}

function buildActions(findings) {
  const actions = [];
  findings
    .slice()
    .sort((a, b) => severityRank(b.severity) - severityRank(a.severity))
    .slice(0, 5)
    .forEach((finding) => actions.push(finding.recommendation));
  return Array.from(new Set(actions)).slice(0, 7);
}

function yesNo(value) {
  return value ? "是" : "否";
}

function formatSources(sources) {
  return sources
    .slice(0, 3)
    .map((source) => `${source.type}:${source.id}（${source.title}）`)
    .join("；");
}

function formatSourceSummary(summary) {
  return `${summary.decisionGrade} / 最强证据=${summary.strongestEvidence} / 官方=${yesNo(summary.hasOfficial)} / 现场反馈=${yesNo(summary.hasFieldFeedback)}`;
}

function sarifLevel(severity) {
  if (severity === "critical" || severity === "high") return "error";
  if (severity === "medium") return "warning";
  return "note";
}

function normalizeUri(file) {
  return String(file || "").replace(/\\/g, "/");
}

module.exports = {
  toJson,
  toActionPlan,
  toMarkdown,
  toSarif
};
