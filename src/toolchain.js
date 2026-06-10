const fs = require("node:fs/promises");
const fsSync = require("node:fs");
const path = require("node:path");
const { spawn } = require("node:child_process");
const { parseJsonLike } = require("./jsonLike");

const TOOLCHAIN_SCHEMA_VERSION = "toolchain-validation.v1";
const DEFAULT_COMMAND_TIMEOUT_MS = 180000;
const HDC_DEVICE_PROBE_MARKER = "harmonyos-radar-device-probe";
const OHOS_COMPONENTS = ["toolchains", "ets", "js", "native", "previewer"];
const HMS_COMPONENTS = ["toolchains", "ets", "native"];

async function buildToolchainReport(projectPath, options = {}) {
  const resolvedProjectPath = path.resolve(process.cwd(), projectPath || ".");
  const checks = [];
  const commands = [];
  const recommendations = [];
  const env = options.env || process.env;

  const projectExists = await isDirectory(resolvedProjectPath);
  addCheck(checks, "project.path", projectExists ? "pass" : "fail", "Project path is a directory", {
    path: resolvedProjectPath
  });
  if (!projectExists) {
    return finalizeReport(resolvedProjectPath, options, checks, commands, recommendations, {
      buildProfile: null,
      sdk: null,
      hvigor: null,
      hdc: null,
      signing: null,
      privacy: null
    });
  }

  const buildProfile = await loadBuildProfile(resolvedProjectPath);
  addCheck(checks, "project.build_profile", buildProfile.ok ? "pass" : "warn", buildProfile.ok ? "build-profile.json5 was parsed" : "build-profile.json5 is missing or invalid", {
    path: buildProfile.path,
    error: buildProfile.error || null
  });

  const sdk = inspectSdkHome(options.devecoSdkHome || env.DEVECO_SDK_HOME || "");
  addSdkCheck(checks, sdk, options);

  const signing = inspectSigning(buildProfile.data, resolvedProjectPath);
  addCheck(checks, "signing.configured", signing.configured ? "pass" : (options.requireSigning ? "fail" : "warn"), signing.configured ? "HarmonyOS signingConfigs are configured" : "HarmonyOS signingConfigs are missing", signing);
  if (!signing.configured) recommendations.push("Configure signingConfigs and product signingConfig in build-profile.json5 before treating the package as release-ready.");

  const privacy = await inspectPrivacyProfile(resolvedProjectPath);
  addCheck(checks, "privacy.profile_source", privacy.found ? "pass" : (options.requirePrivacyProfile ? "fail" : "warn"), privacy.found ? "Privacy/PAC source profile candidate exists" : "No privacy/PAC source profile candidate was found", privacy);
  if (!privacy.found) recommendations.push("Add project-owned privacy/PAC source material and keep it under review; a successful build step is not a privacy compliance proof.");

  const hvigor = await resolveTool(options.hvigor, ["hvigorw", "hvigor"]);
  addCheck(checks, "hvigor.available", hvigor.found ? "pass" : (options.requireHvigor || options.task || options.requireBuild ? "fail" : "warn"), hvigor.found ? "Hvigor executable was found" : "Hvigor executable was not found", hvigor);
  if (!hvigor.found) recommendations.push("Install DevEco command-line tools or pass --hvigor with a project-compatible hvigorw path.");

  if ((options.task || options.requireBuild) && hvigor.found) {
    const task = options.task || "assembleApp";
    assertSafeHvigorTask(task);
    const args = [];
    if (options.nodeHome) args.push("--node-home", path.resolve(options.nodeHome));
    args.push(task, "--no-daemon", "--stacktrace");
    const result = await runExternal(hvigor.path, args, {
      cwd: resolvedProjectPath,
      env: buildCommandEnv(env, options, sdk),
      timeoutMs: Number(options.timeoutMs || DEFAULT_COMMAND_TIMEOUT_MS)
    });
    commands.push(summarizeCommand("hvigor.task", hvigor.path, args, result));
    addCheck(checks, "hvigor.task", result.status === 0 ? "pass" : "fail", result.status === 0 ? `Hvigor task ${task} completed` : `Hvigor task ${task} failed`, {
      task,
      status: result.status,
      signal: result.signal,
      timedOut: result.timedOut,
      stdoutTail: tail(result.stdout),
      stderrTail: tail(result.stderr)
    });
    const signingSkipped = /skip sign|No signingConfigs profile is configured/i.test(`${result.stdout}\n${result.stderr}`);
    if (signingSkipped) {
      addCheck(checks, "hvigor.signing_skipped", options.requireSigning ? "fail" : "warn", "Hvigor completed but skipped package signing", {
        task,
        stdoutTail: tail(result.stdout),
        stderrTail: tail(result.stderr)
      });
      recommendations.push("Fix build-profile.json5 signingConfigs and rerun Hvigor until the build log no longer says signing was skipped.");
    }
  }

  const hdcRequired = Boolean(
    options.requireDevice ||
    options.requireInstall ||
    options.requireLaunch ||
    options.install ||
    options.launchBundle ||
    options.launchAbility
  );
  if (options.requireInstall && !options.install) {
    addCheck(checks, "device.install", "fail", "Install gate requires --install <artifact>", {});
    recommendations.push("Pass --install with a signed .app/.hap artifact after signing is configured.");
  }
  if (options.requireLaunch && (!options.launchBundle || !options.launchAbility)) {
    addCheck(checks, "device.launch", "fail", "Launch gate requires --launch-bundle and --launch-ability", {
      launchBundle: options.launchBundle || null,
      launchAbility: options.launchAbility || null
    });
    recommendations.push("Pass --launch-bundle and --launch-ability after installing the signed app to exercise runtime permission flows.");
  }

  const hdc = await resolveTool(options.hdc, ["hdc"]);
  addCheck(checks, "hdc.available", hdc.found ? "pass" : (hdcRequired ? "fail" : "warn"), hdc.found ? "hdc executable was found" : "hdc executable was not found", hdc);
  if (!hdc.found && hdcRequired) {
    recommendations.push("Install DevEco command-line tools or pass --hdc with a real hdc executable before device install/launch validation.");
  }

  if (hdc.found) {
    const listResult = await runExternal(hdc.path, ["list", "targets", "-v"], {
      cwd: resolvedProjectPath,
      env,
      timeoutMs: Number(options.timeoutMs || 30000)
    });
    const targets = parseHdcTargets(listResult.stdout);
    commands.push(summarizeCommand("hdc.targets", hdc.path, ["list", "targets", "-v"], listResult));
    const hasTargets = listResult.status === 0 && targets.length > 0;
    addCheck(checks, "hdc.targets", hasTargets ? "pass" : (hdcRequired ? "fail" : "warn"), hasTargets ? "hdc reported at least one target" : "hdc did not report an install-capable target", {
      status: listResult.status,
      targets,
      stdoutTail: tail(listResult.stdout),
      stderrTail: tail(listResult.stderr)
    });

    if (hdcRequired || options.probeDeviceShell) {
      const shellResult = await runExternal(hdc.path, ["shell", "echo", HDC_DEVICE_PROBE_MARKER], {
        cwd: resolvedProjectPath,
        env,
        timeoutMs: Number(options.timeoutMs || 30000)
      });
      commands.push(summarizeCommand("hdc.shell", hdc.path, ["shell", "echo", HDC_DEVICE_PROBE_MARKER], shellResult));
      const shellOk = shellResult.status === 0 && String(shellResult.stdout || "").includes(HDC_DEVICE_PROBE_MARKER);
      addCheck(checks, "device.shell_probe", shellOk ? "pass" : "fail", shellOk ? "hdc shell probe succeeded" : "hdc target is not usable for shell/device validation", {
        status: shellResult.status,
        stdoutTail: tail(shellResult.stdout),
        stderrTail: tail(shellResult.stderr)
      });
      if (!shellOk) recommendations.push("Connect a HarmonyOS device or emulator with hdc shell access before validating permission prompts or installation flows.");
    }

    if (options.install) {
      const artifact = path.resolve(options.install);
      const artifactExists = fsSync.existsSync(artifact);
      addCheck(checks, "device.install_artifact", artifactExists ? "pass" : "fail", artifactExists ? "Install artifact exists" : "Install artifact is missing", {
        path: artifact
      });
      if (artifactExists) {
        const installResult = await runExternal(hdc.path, ["install", "-r", artifact], {
          cwd: resolvedProjectPath,
          env,
          timeoutMs: Number(options.timeoutMs || 120000)
        });
        commands.push(summarizeCommand("hdc.install", hdc.path, ["install", "-r", artifact], installResult));
        addCheck(checks, "device.install", installResult.status === 0 ? "pass" : "fail", installResult.status === 0 ? "hdc install completed" : "hdc install failed", {
          status: installResult.status,
          stdoutTail: tail(installResult.stdout),
          stderrTail: tail(installResult.stderr)
        });
      }
    }

    if (options.launchBundle && options.launchAbility) {
      const launchArgs = ["shell", "aa", "start", "-b", options.launchBundle, "-a", options.launchAbility];
      const launchResult = await runExternal(hdc.path, launchArgs, {
        cwd: resolvedProjectPath,
        env,
        timeoutMs: Number(options.timeoutMs || 60000)
      });
      commands.push(summarizeCommand("hdc.launch", hdc.path, launchArgs, launchResult));
      addCheck(checks, "device.launch", launchResult.status === 0 ? "pass" : "fail", launchResult.status === 0 ? "hdc launched the requested ability" : "hdc ability launch failed", {
        launchBundle: options.launchBundle,
        launchAbility: options.launchAbility,
        status: launchResult.status,
        stdoutTail: tail(launchResult.stdout),
        stderrTail: tail(launchResult.stderr)
      });
    }
  } else if (options.requireDevice) {
    recommendations.push("Device permission prompt validation requires a working hdc target; static files cannot prove runtime permission behavior.");
  }

  if (options.requirePermissionEvidence && !options.permissionEvidence) {
    addCheck(checks, "device.permission_evidence", "fail", "Permission prompt gate requires --permission-evidence <file>", {});
    recommendations.push("Attach a screenshot, hilog excerpt or test record showing the runtime permission prompt/result.");
  }
  if (options.permissionEvidence) {
    const evidencePath = path.resolve(options.permissionEvidence);
    addCheck(checks, "device.permission_evidence", fsSync.existsSync(evidencePath) ? "pass" : "fail", fsSync.existsSync(evidencePath) ? "Permission prompt evidence file exists" : "Permission prompt evidence file is missing", {
      path: evidencePath
    });
  }

  return finalizeReport(resolvedProjectPath, options, checks, commands, recommendations, {
    buildProfile,
    sdk,
    hvigor,
    hdc,
    signing,
    privacy
  });
}

async function loadBuildProfile(projectPath) {
  const filePath = path.join(projectPath, "build-profile.json5");
  try {
    const content = await fs.readFile(filePath, "utf-8");
    return {
      ok: true,
      path: filePath,
      data: parseJsonLike(content)
    };
  } catch (error) {
    return {
      ok: false,
      path: filePath,
      data: null,
      error: error.message
    };
  }
}

function inspectSigning(buildProfile, projectPath) {
  const app = buildProfile && buildProfile.app ? buildProfile.app : {};
  const configs = Array.isArray(app.signingConfigs) ? app.signingConfigs : [];
  const products = Array.isArray(app.products) ? app.products : [];
  const configuredNames = configs.map((item) => item && item.name).filter(Boolean);
  const productRefs = products.map((item) => item && item.signingConfig).filter(Boolean);
  const unresolvedProductRefs = productRefs.filter((name) => !configuredNames.includes(name));
  const requiredMaterialFields = ["certpath", "storeFile", "profile", "keyAlias"];
  const configReviews = configs.map((config) => {
    const material = config && config.material ? config.material : {};
    const missingFields = requiredMaterialFields.filter((field) => !material[field]);
    const fileFields = ["certpath", "storeFile", "profile"];
    const missingFiles = fileFields
      .filter((field) => material[field])
      .map((field) => ({ field, path: resolveProjectMaterial(projectPath, material[field]) }))
      .filter((item) => !fsSync.existsSync(item.path));
    return {
      name: config && config.name ? config.name : "",
      missingFields,
      missingFiles
    };
  });
  const missingMaterialFields = configReviews.flatMap((review) => review.missingFields.map((field) => ({ config: review.name, field })));
  const missingMaterialFiles = configReviews.flatMap((review) => review.missingFiles.map((item) => ({ config: review.name, field: item.field, path: item.path })));
  return {
    configured: configs.length > 0 && unresolvedProductRefs.length === 0 && missingMaterialFields.length === 0 && missingMaterialFiles.length === 0,
    signingConfigCount: configs.length,
    signingConfigNames: configuredNames,
    productSigningConfigRefs: productRefs,
    unresolvedProductRefs,
    missingMaterialFields,
    missingMaterialFiles,
    configReviews
  };
}

function resolveProjectMaterial(projectPath, value) {
  const normalized = String(value || "");
  return path.isAbsolute(normalized) ? normalized : path.resolve(projectPath, normalized);
}

async function inspectPrivacyProfile(projectPath) {
  const candidates = [
    "AppScope/resources/base/profile/pac.json5",
    "AppScope/resources/base/profile/privacy.json",
    "AppScope/resources/base/profile/privacy_statement.json",
    "AppScope/pac.json5"
  ].map((item) => path.join(projectPath, item));

  const found = [];
  for (const candidate of candidates) {
    if (fsSync.existsSync(candidate)) found.push(candidate);
  }

  const recursive = await findFiles(projectPath, (file) => /(^|[\\/])pac\.json5$/i.test(file)).catch(() => []);
  for (const file of recursive) {
    if (!found.includes(file)) found.push(file);
  }

  return {
    found: found.length > 0,
    candidatesChecked: candidates,
    files: found
  };
}

function inspectSdkHome(input) {
  const sdkHome = input ? path.resolve(String(input)) : "";
  if (!sdkHome) {
    return {
      configured: false,
      compatibleLayout: false,
      sdkHome: null,
      layout: "missing",
      missing: ["DEVECO_SDK_HOME"]
    };
  }
  if (!fsSync.existsSync(sdkHome)) {
    return {
      configured: true,
      compatibleLayout: false,
      sdkHome,
      layout: "not_found",
      missing: [sdkHome]
    };
  }

  const layouts = [
    { kind: "sdk_parent_default", root: path.join(sdkHome, "default"), hvigorCompatible: true },
    { kind: "sdk_leaf_default", root: sdkHome, hvigorCompatible: false }
  ].filter((candidate) => fsSync.existsSync(candidate.root));

  const inspected = layouts.map((layout) => inspectSdkLayout(layout.root, layout.kind, layout.hvigorCompatible));
  const best = inspected.find((item) => item.componentDefinitionsOk && item.hvigorCompatible) ||
    inspected.find((item) => item.componentDefinitionsOk) ||
    inspected[0] ||
    { kind: "unknown", root: sdkHome, hvigorCompatible: false, componentDefinitionsOk: false, missing: [] };

  return {
    configured: true,
    compatibleLayout: Boolean(best.componentDefinitionsOk && best.hvigorCompatible),
    sdkHome,
    layout: best.kind,
    selectedRoot: best.root,
    componentDefinitionsOk: Boolean(best.componentDefinitionsOk),
    hvigorCompatible: Boolean(best.hvigorCompatible),
    missing: best.missing || [],
    inspectedLayouts: inspected
  };
}

function inspectSdkLayout(root, kind, hvigorCompatible) {
  const missing = [];
  for (const component of OHOS_COMPONENTS) {
    const file = path.join(root, "openharmony", component, "oh-uni-package.json");
    if (!fsSync.existsSync(file)) missing.push(file);
  }
  for (const component of HMS_COMPONENTS) {
    const file = path.join(root, "hms", component, "uni-package.json");
    if (!fsSync.existsSync(file)) missing.push(file);
  }
  return {
    kind,
    root,
    hvigorCompatible,
    componentDefinitionsOk: missing.length === 0,
    missing
  };
}

function addSdkCheck(checks, sdk, options) {
  let status = "pass";
  let message = "DEVECO_SDK_HOME points to an Hvigor-compatible SDK parent";
  if (!sdk.configured) {
    status = options.requireHvigor || options.requireBuild || options.task ? "fail" : "warn";
    message = "DEVECO_SDK_HOME is not configured";
  } else if (!sdk.componentDefinitionsOk) {
    status = "fail";
    message = "SDK component definition files are missing";
  } else if (!sdk.compatibleLayout) {
    status = options.requireHvigor || options.requireBuild || options.task ? "fail" : "warn";
    message = "SDK components exist, but DEVECO_SDK_HOME should point to the SDK parent directory, not the default leaf";
  }
  addCheck(checks, "sdk.deveco_sdk_home", status, message, sdk);
}

async function resolveTool(explicitPath, names) {
  if (explicitPath) {
    const resolved = path.resolve(String(explicitPath));
    return {
      found: fsSync.existsSync(resolved),
      path: resolved,
      source: "flag"
    };
  }

  const pathEntries = String(process.env.PATH || "").split(path.delimiter).filter(Boolean);
  const extensions = process.platform === "win32"
    ? ["", ".exe", ".cmd", ".bat"]
    : [""];
  for (const dir of pathEntries) {
    for (const name of names) {
      for (const ext of extensions) {
        const candidate = path.join(dir, name.endsWith(ext) ? name : `${name}${ext}`);
        if (fsSync.existsSync(candidate)) {
          return {
            found: true,
            path: candidate,
            source: "path"
          };
        }
      }
    }
  }

  return {
    found: false,
    path: null,
    source: "missing",
    searchedNames: names
  };
}

function buildCommandEnv(env, options, sdk) {
  const next = { ...env };
  if (options.devecoSdkHome) next.DEVECO_SDK_HOME = path.resolve(options.devecoSdkHome);
  if (!next.DEVECO_SDK_HOME && sdk && sdk.sdkHome) next.DEVECO_SDK_HOME = sdk.sdkHome;
  if (options.nodeHome) next.NODE_HOME = path.resolve(options.nodeHome);
  return next;
}

function runExternal(executable, args, options = {}) {
  return new Promise((resolve) => {
    const startedAt = Date.now();
    const childSpec = buildSpawnSpec(executable, args);
    const child = spawn(childSpec.command, childSpec.args, {
      cwd: options.cwd,
      env: options.env,
      windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"]
    });
    let stdout = "";
    let stderr = "";
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      child.kill("SIGTERM");
    }, options.timeoutMs || DEFAULT_COMMAND_TIMEOUT_MS);

    child.stdout.on("data", (chunk) => {
      stdout += chunk.toString("utf-8");
    });
    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString("utf-8");
    });
    child.on("error", (error) => {
      clearTimeout(timer);
      resolve({
        status: 1,
        signal: null,
        timedOut,
        durationMs: Date.now() - startedAt,
        stdout,
        stderr: `${stderr}${error.message}`
      });
    });
    child.on("close", (status, signal) => {
      clearTimeout(timer);
      resolve({
        status,
        signal,
        timedOut,
        durationMs: Date.now() - startedAt,
        stdout,
        stderr
      });
    });
  });
}

function buildSpawnSpec(executable, args) {
  if (process.platform === "win32" && /\.(cmd|bat)$/i.test(executable)) {
    return {
      command: process.env.ComSpec || "cmd.exe",
      args: ["/d", "/c", "call", executable, ...args]
    };
  }
  return { command: executable, args };
}

function summarizeCommand(id, executable, args, result) {
  return {
    id,
    executable,
    args,
    status: result.status,
    signal: result.signal,
    timedOut: result.timedOut,
    durationMs: result.durationMs,
    stdoutTail: tail(result.stdout),
    stderrTail: tail(result.stderr)
  };
}

function parseHdcTargets(stdout) {
  return String(stdout || "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && line !== "[Empty]")
    .map((line) => {
      const parts = line.split(/\s+/);
      return {
        id: parts[0] || "",
        raw: line,
        ready: /\bReady\b/i.test(line),
        transport: parts[1] || null
      };
    });
}

function assertSafeHvigorTask(task) {
  if (!/^[A-Za-z0-9_:@.-]+$/.test(String(task || ""))) {
    throw new Error(`invalid hvigor task: ${task}`);
  }
}

async function findFiles(root, predicate) {
  const output = [];
  async function walk(dir, depth) {
    if (depth > 6) return;
    const entries = await fs.readdir(dir, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.name === "node_modules" || entry.name === ".git" || entry.name === "build") continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        await walk(full, depth + 1);
      } else if (predicate(full)) {
        output.push(full);
      }
    }
  }
  await walk(root, 0);
  return output;
}

async function isDirectory(target) {
  try {
    const stat = await fs.stat(target);
    return stat.isDirectory();
  } catch {
    return false;
  }
}

function addCheck(checks, id, status, message, details = {}) {
  checks.push({ id, status, message, details });
}

function finalizeReport(projectPath, options, checks, commands, recommendations, context) {
  const summary = summarizeChecks(checks);
  return {
    ok: summary.failed === 0,
    schemaVersion: TOOLCHAIN_SCHEMA_VERSION,
    projectPath,
    generatedAt: new Date().toISOString(),
    offline: true,
    authRequired: false,
    requested: {
      task: options.task || (options.requireBuild ? "assembleApp" : null),
      requireBuild: Boolean(options.requireBuild),
      requireHvigor: Boolean(options.requireHvigor),
      requireDevice: Boolean(options.requireDevice),
      requireSigning: Boolean(options.requireSigning),
      requirePrivacyProfile: Boolean(options.requirePrivacyProfile),
      requireInstall: Boolean(options.requireInstall),
      requireLaunch: Boolean(options.requireLaunch),
      requirePermissionEvidence: Boolean(options.requirePermissionEvidence),
      probeDeviceShell: Boolean(options.probeDeviceShell),
      install: options.install || null,
      launchBundle: options.launchBundle || null,
      launchAbility: options.launchAbility || null,
      permissionEvidence: options.permissionEvidence || null
    },
    summary,
    checks,
    commands,
    recommendations: Array.from(new Set(recommendations)),
    toolchain: {
      buildProfile: context.buildProfile ? {
        ok: context.buildProfile.ok,
        path: context.buildProfile.path,
        error: context.buildProfile.error || null
      } : null,
      sdk: context.sdk,
      hvigor: context.hvigor,
      hdc: context.hdc,
      signing: context.signing,
      privacy: context.privacy
    },
    limits: [
      "This command runs only the requested local toolchain probes and never submits an app.",
      "A successful Hvigor build does not prove privacy compliance, release signing, store approval, or runtime permission prompts.",
      "Runtime permission prompt validation requires an hdc target that can execute shell/install flows."
    ]
  };
}

function summarizeChecks(checks) {
  const summary = { passed: 0, warned: 0, failed: 0, total: checks.length };
  for (const check of checks) {
    if (check.status === "pass") summary.passed += 1;
    if (check.status === "warn") summary.warned += 1;
    if (check.status === "fail") summary.failed += 1;
  }
  return summary;
}

function tail(value, maxLength = 4000) {
  const text = String(value || "").replace(/\u001b\[[0-9;]*m/g, "");
  if (text.length <= maxLength) return text;
  return text.slice(text.length - maxLength);
}

module.exports = {
  buildToolchainReport,
  inspectSdkHome,
  parseHdcTargets
};
