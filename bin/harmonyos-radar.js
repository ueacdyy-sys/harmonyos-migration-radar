#!/usr/bin/env node

const { installOutputErrorHandlers, runCli, writeStderr, writeStdout } = require("../src/cli");

const argv = process.argv.slice(2);
installOutputErrorHandlers();

runCli(argv).catch((error) => {
  if (wantsJsonError(argv)) {
    writeStdout(`${JSON.stringify(errorPayload(error), null, 2)}\n`);
    process.exit(1);
  }
  writeStderr(`harmonyos-radar: ${sanitizeErrorMessage(error.message)}\n`);
  process.exit(1);
});

function wantsJsonError(argv) {
  return argv.some((arg, index) => (
    arg === "--json" ||
    arg === "--format=json" ||
    (arg === "--format" && argv[index + 1] === "json")
  ));
}

function errorPayload(error) {
  const message = sanitizeErrorMessage(error && error.message ? error.message : String(error || "unknown error"));
  return {
    ok: false,
    error: {
      code: errorCodeFromMessage(message),
      message
    }
  };
}

function errorCodeFromMessage(message) {
  if (/^unknown flag:/.test(message)) return "unknown_flag";
  if (/^unknown command:/.test(message)) return "unknown_command";
  if (/^unknown sources subcommand:/.test(message)) return "unknown_command";
  if (/requires <[^>]+>/.test(message)) return "missing_argument";
  if (/requires a value/.test(message)) return "missing_flag_value";
  if (/^unknown rule:/.test(message)) return "unknown_rule";
  if (/^(invalid config|unknown config rule|invalid severity|invalid enabled)/.test(message)) return "invalid_config";
  if (/^invalid portfolio owners:/.test(message)) return "invalid_config";
  if (/^invalid DevEco\/Hvigor build-log task owners:/.test(message)) return "invalid_config";
  if (/^invalid DevEco\/Hvigor build-log task evidence:/.test(message)) return "invalid_config";
  if (/^invalid Flutter task owners:/.test(message)) return "invalid_config";
  if (/^invalid Flutter task evidence:/.test(message)) return "invalid_config";
  if (/^invalid Flutter API surface review:/.test(message)) return "invalid_config";
  if (/^invalid ArkTS permission gap owners:/.test(message)) return "invalid_config";
  if (/^invalid ArkTS permission gap evidence:/.test(message)) return "invalid_config";
  if (/^invalid React Native task owners:/.test(message)) return "invalid_config";
  if (/^invalid React Native task evidence:/.test(message)) return "invalid_config";
  if (/^invalid android validation task owners:/.test(message)) return "invalid_config";
  if (/^invalid android validation task evidence:/.test(message)) return "invalid_config";
  if (/^invalid scan report:/.test(message)) return "invalid_report";
  if (/^invalid report history:/.test(message)) return "invalid_report";
  if (/^project path is not a directory:/.test(message)) return "invalid_project_path";
  if (/^CI workflow requires .* file inside project:/.test(message)) return "invalid_output_path";
  if (/^refusing to overwrite existing file:/.test(message)) return "write_conflict";
  if (/^unsupported .*format:/.test(message)) return "unsupported_format";
  return "cli_error";
}

function sanitizeErrorMessage(message) {
  return String(message || "unknown error")
    .replace(/\b(Bearer\s+)[A-Za-z0-9._~+/-]+=*/gi, "$1[REDACTED]")
    .replace(/\b((?:api[_-]?key|token|authorization|password|secret)\s*[:=]\s*)[^\s,;&]+/gi, "$1[REDACTED]");
}
