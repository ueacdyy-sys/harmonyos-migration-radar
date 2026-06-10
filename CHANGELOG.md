# Changelog

## 0.130.0 - 2026-06-10

Release focus: add a real local toolchain gate instead of relying on static scan claims.

- Added `harmonyos-radar toolchain <projectPath> --json` with stable `toolchain-validation.v1` output.
- Added optional Hvigor execution via `--task <hvigorTask>` plus hard gates `--require-build`, `--require-hvigor`, `--require-device`, `--require-signing` and `--require-privacy-profile`.
- Added explicit `--hvigor`, `--hdc`, `--node-home` and `--deveco-sdk-home` inputs so real DevEco/Hvigor command-line installations can be validated without guessing.
- Added hdc target listing and optional shell probing via `--probe-device-shell`; unavailable shell access is treated as a real device-validation blocker.
- Added signingConfigs and privacy/PAC source profile checks while preserving the boundary that a successful local build does not prove release signing, privacy compliance, store approval or runtime permission prompts.
- Added `BLOCKERS.zh-CN.md` to publicly document the current signing/Profile/HDC/device-validation blockers in Chinese, including the boundary that HDB/ADB or USB serial evidence must not be treated as a HarmonyOS 5/NEXT HDC true-device pass.

## 0.129.0 - 2026-06-10

Release focus: close ArkTS permission mapping gaps with local evidence metadata and a scriptable release gate.

- Added `materials --arkts-permission-gap-evidence-template`, `--arkts-permission-gap-evidence <evidence.json>` and `--fail-on-arkts-permission-gap-evidence-gaps`.
- Added `arkts-permission-gap-evidence.v1` metadata keyed by stable `gapId`; a gap is closed only when `status=done`, `result=passed`, reviewer is real, and at least one non-placeholder `evidenceRefs` entry exists.
- Added `arkts-permission-gap-evidence-readiness-jsonl|csv` exports and bundle manifest gate summaries for missing evidence files, missing gap records, placeholder evidence, blocked/failed evidence and stale mappings.
- Extended ArkTS permission gap JSONL/CSV rows with evidence closure fields so owner and closure evidence can be joined in one handoff row.
- Extended CLI tests and installed release-smoke coverage for template placeholders, ready evidence, invalid schema/projectPath, invalid URL/absolute/outside evidenceRefs, partial/stale evidence mappings, readiness exports, bundle files and generated artifact boundaries.
- Preserved the local-only boundary: evidence metadata does not declare permissions, verify evidence files exist, run DevEco/Hvigor, validate runtime permission prompts, sign packages, prove privacy compliance or submit apps.

## 0.128.0 - 2026-06-10

Release focus: make ArkTS permission mapping gaps assignable and gateable with local owner metadata.

- Added `materials --arkts-permission-gap-owners-template`, `--arkts-permission-gap-owners <owners.json>` and `--fail-on-arkts-permission-gap-owner-gaps`.
- Added `arkts-permission-gap-owners.v1` metadata keyed by stable `gapId`; `TODO_*`, blank owner/team and stale gap IDs do not count as real assignments.
- Added `arkts-permission-gap-owner-readiness-jsonl|csv` exports and bundle manifest gate summaries for missing owners files, unassigned gaps, placeholder owners and stale mappings.
- Extended ArkTS permission gap JSONL/CSV rows with owner fields so assigned permission gaps can be handed off to migration and submission reviewers without a separate join step.
- Extended CLI tests and installed release-smoke coverage for template placeholders, ready owner files, invalid schema/projectPath, partial/stale owner mappings, readiness exports, bundle files and generated artifact boundaries.
- Preserved the local-only boundary: owner metadata does not declare permissions, run DevEco/Hvigor, validate runtime permission prompts, sign packages, prove privacy compliance or submit apps.

## 0.127.1 - 2026-06-10

Release focus: make installed release smoke deterministic on Windows before further feature work.

- Changed installed release smoke to call the packaged `.bin` CLI directly instead of routing normal smoke commands through `npm exec`.
- Added a per-command smoke timeout via `HARMONYOS_RADAR_RELEASE_SMOKE_COMMAND_TIMEOUT_MS` so a stuck child command fails with a clear error instead of leaving long-running Node processes.
- Preserved the local-only boundary and did not add new migration, signing, device-test, DevEco/Hvigor execution, privacy-compliance or submission claims.

## 0.127.0 - 2026-06-10

Release focus: export ArkTS permission mapping gaps as stable JSONL/CSV handoff rows for migration and submission review.

- Added `materials --format arkts-permission-gaps-jsonl|arkts-permission-gaps-csv` for one-row-per-gap local exports from `scan.arktsPermissionGaps[]`.
- Added stable `arkts_permission_gap` rows with schema/version, gap IDs, expected/missing/declared permissions, evidence refs, next actions, acceptance criteria and offline/no-auth/no-writeback boundaries.
- Added the ArkTS permission gap JSONL/CSV files to `materials --bundle-out`, generated artifact boundaries, CLI tests and installed release-smoke coverage.
- Added installed release-smoke summary checks proving the packaged CLI writes the ArkTS permission gap JSONL/CSV exports and preserves microphone/camera permission gap rows.
- Preserved the local-only boundary: these exports do not declare permissions, run DevEco/Hvigor, validate runtime permission prompts, sign packages, prove privacy compliance or submit apps.

## 0.126.0 - 2026-06-10

Release focus: extend ArkTS permission mapping gaps to network/http usage that requires `ohos.permission.INTERNET`.

- Added ArkTS network/API permission mapping so `@ohos.net.http`, `http.createHttp(...)` and `httpRequest.request(...)` surface missing `ohos.permission.INTERNET` declarations in `scan.arktsPermissionGaps[]`.
- Extended `materials` ArkTS API inventory permission review rows so network request handoff items show declared or missing `ohos.permission.INTERNET` status.
- Added CLI regression coverage for a temporary ArkTS sample with `INTERNET` removed from `module.json5`.
- Added installed release-smoke coverage proving the packaged CLI reports the same network permission gap from installed `scan --json` and `materials --json`.
- Preserved the local-only boundary: this is a static candidate permission mapping and does not declare permissions, run DevEco/Hvigor, validate runtime prompts, sign packages, prove privacy compliance or submit apps.

## 0.125.0 - 2026-06-10

Release focus: close Flutter API surface permission/privacy review hints with local editable review metadata and a scriptable gate.

- Added `flutter-api-surface-review.v1` metadata templates from current Flutter channel contracts that require API surface review.
- Added `--flutter-api-surface-review <review.json>`, `--flutter-api-surface-review-template` and `--fail-on-flutter-api-surface-review-gaps` to `materials`.
- Added `flutter-api-surface-review-readiness-jsonl|csv` exports and bundle files for missing, placeholder, blocked and stale API surface review closure gaps.
- Extended Flutter channel contract and migration task rows with local API surface review closure fields, reviewer/conclusion metadata and readiness linkage.
- Extended tests and installed release smoke coverage for missing review files, wrong schema/projectPath, project-scoped evidence refs, blank conclusions, ready gates, partial/stale mappings, readiness exports and bundle gate summaries.
- Preserved the boundary that review metadata proves only local human review closure; it does not prove permission declaration, privacy compliance, runtime behavior, signing, store readiness or submission success.

## 0.124.0 - 2026-06-09

Release focus: turn Flutter channel API surfaces into permission and privacy review hints without overclaiming runtime readiness.

- Added Flutter channel API surface review hints for payment/IAP, push, diagnostics/analytics, WebView, location, media, audio, file, account and ads-related channel names or Dart API names.
- Extended Flutter channel contracts and migration task exports with `apiSurfaceReviewState`, `apiSurfaceCapabilityHints[]`, `apiSurfacePrivacyTopicHints[]` and `apiSurfaceReviewActions[]` as additive `*.v1` fields.
- Added summary and bundle manifest counts for Flutter API surface review hints, unique capability hints and unique privacy topic hints.
- Extended CLI tests and installed release smoke to prove the packaged CLI exports review hints in materials JSON, JSONL, CSV and smoke summaries.
- Preserved the boundary that these are static local review hints only; they do not prove declared permissions, runtime behavior, signing, target-device results or app-store submission readiness.

## 0.123.0 - 2026-06-09

Release focus: map Flutter Platform Channel API surfaces from Dart calls to local OHOS handlers.

- Added Flutter Dart channel API usage scanning for `invokeMethod`, `receiveBroadcastStream().listen(...)` and `BasicMessageChannel.send(...)`, preserving channel type/name, API kind, method/message names, Dart identifier and evidence refs.
- Added Flutter OHOS API handler scanning for `call.method` method guards, `result.success`, `result.notImplemented`, stream handlers and message handlers under local `ohos/` sources.
- Extended Flutter channel contracts and migration task exports with `apiSurfaceApplicable`, `apiSurfaceReady`, `apiSurfaceState`, `dartApiSurface[]`, `ohosApiSurface[]`, API surface refs and missing method lists while preserving existing `*.v1` row schemas as additive fields.
- Added summary, bundle manifest, CLI test and installed release-smoke coverage for Flutter channel API usage counts, OHOS API handler counts, API surface ready counts and API surface gap counts.
- Preserved the local-only boundary: this remains static source evidence and local metadata review; the CLI does not run Flutter, DevEco/Hvigor, Gradle, device tests, generate plugin code, write back, sign packages or submit apps.

## 0.122.0 - 2026-06-09

Release focus: deepen Flutter Platform Channel handoff with local OHOS registration semantics and target-device review evidence.

- Added Flutter OHOS plugin registration signal scanning for `registerWith`, registrar messenger binding, method handlers, event stream handlers, basic message handlers, PlatformView factories and generated registrant evidence.
- Added Flutter target-device evidence scanning for narrowly named local Flutter/channel/device matrix documents, with per-channel or per-view evidence attached to `flutterMigration.channelContracts[]`.
- Extended Flutter channel contracts and migration task exports with `registrationReady`, `registrationState`, registration signal fields, `targetDeviceEvidenceReady`, `targetDeviceReviewState` and target-device evidence refs while preserving existing `*.v1` row schemas as additive fields.
- Added summary and bundle manifest counts for Flutter registration signals, target-device evidence, registration ready/gap contracts and target-device ready/gap contracts.
- Extended CLI tests and installed release smoke to verify packaged scan/materials behavior for registration semantics, missing target-device evidence, and local target-device matrix evidence attachment.
- Preserved the local-only boundary: this remains static file evidence and local metadata review; the CLI does not run Flutter, DevEco/Hvigor, Gradle, device tests, generate plugin code, write back, sign packages or submit apps.

## 0.121.0 - 2026-06-09

Release focus: make Flutter plugin and Platform Channel migration tasks installable, exportable, owner-gated, evidence-gated, owner+evidence readiness-gated, and release-gated.

- Added installed release-smoke coverage for `examples/flutter-hybrid`, proving the packaged CLI scans `pubspec.yaml`, Dart `MethodChannel` / `EventChannel` / `BasicMessageChannel` / `AndroidView` usages and root-level `ohos/` ArkTS plugin implementation evidence.
- Added Flutter migration task JSONL/CSV handoff coverage with `recordType = "flutter_migration_task"`, `schemaVersion = "flutter-migration-task.v1"`, stable task IDs, OHOS evidence counts, priorities, status, next actions and offline/no-auth/no-writeback boundaries.
- Added `materials --flutter-task-owners-template`, `--flutter-task-owners <owners.json>` and `--fail-on-flutter-task-owner-gaps` for Flutter migration tasks.
- Added `flutterTaskOwnerReadinessItems[]`, `flutterTaskOwnerGate`, owner coverage summary counts and `flutter-task-owner-readiness-jsonl|flutter-task-owner-readiness-csv` exports.
- Added installed release-smoke coverage for Flutter owner template placeholders, ready owners, missing team, wrong schema/projectPath `invalid_config`, partial/stale owner mappings, readiness JSONL/CSV exports and bundle manifest `gates.flutterTaskOwner` disabled/ok state.
- Added `materials --flutter-task-evidence-template`, `--flutter-task-evidence <evidence.json>` and `--fail-on-flutter-task-evidence-gaps` for Flutter migration tasks.
- Added `flutterTaskEvidenceReadinessItems[]`, `flutterTaskEvidenceGate`, evidence coverage summary counts and `flutter-task-evidence-readiness-jsonl|flutter-task-evidence-readiness-csv` exports.
- Added installed release-smoke coverage for Flutter evidence template placeholders, ready evidence, blank reviewer, wrong schema/projectPath/evidenceRefs `invalid_config`, partial/blocked/stale evidence mappings, readiness JSONL/CSV exports and bundle manifest `gates.flutterTaskEvidence` disabled/ok state.
- Added `flutter-task-readiness-jsonl|flutter-task-readiness-csv` and `--fail-on-flutter-task-readiness-gaps`, combining Flutter owner and evidence metadata into one local migration-review readiness gate.
- Added `flutterTaskReadinessGate` with `scope = "flutter_task_migration_readiness"` and scriptable ready/blocked/owner/evidence/owner+evidence gap task ID arrays.
- Added installed release-smoke coverage for Flutter readiness missing owner/evidence files, ready metadata, missing team, partial/blocked metadata, JSONL/CSV exports, release-smoke summary counts and bundle manifest `gates.flutterTaskReadiness` disabled/ok state.
- Added `flutterMigration.channelContracts[]` plus `flutter-channel-contracts-jsonl|flutter-channel-contracts-csv` exports, turning Dart `MethodChannel` / `EventChannel` / `BasicMessageChannel` / PlatformView usage into a scriptable OHOS implementation evidence matrix.
- Added Flutter channel contract summary counts, migration-task contract back-links, installed smoke assertions, bundle file coverage and root generated-artifact hygiene for `flutter-channel-contracts.jsonl` / `flutter-channel-contracts.csv`.
- Extended `materials --bundle-out` tests and installed smoke so every bundle writes `flutter-migration-tasks.jsonl` and `flutter-migration-tasks.csv`; non-Flutter samples must record zero Flutter rows instead of omitting the files.
- Extended `materials --bundle-out` tests and installed smoke so every bundle also writes `flutter-task-owner-readiness.jsonl` and `flutter-task-owner-readiness.csv`, with empty readiness files and disabled/ok Flutter owner gate when no Flutter owners file or fail gate is requested.
- Extended `materials --bundle-out` tests and installed smoke so every bundle also writes `flutter-task-evidence-readiness.jsonl` and `flutter-task-evidence-readiness.csv`, with empty readiness files and disabled/ok Flutter evidence gate when no Flutter evidence file or fail gate is requested.
- Extended `materials --bundle-out` tests and installed smoke so every bundle also writes `flutter-task-readiness.jsonl` and `flutter-task-readiness.csv`, with empty readiness files and disabled/ok Flutter readiness gate when no Flutter owners/evidence files or fail gate are requested.
- Added root generated-artifact hygiene for Flutter task evidence/readiness files so scanner and release checks do not treat the tool's own handoff files as project risk.
- Added remediation guidance for `flutter.platform_channel_inventory`, covering plugin dependency mapping, Dart channel contracts, OHOS implementation evidence, PlatformView lifecycle and target-device review.
- Preserved the local-only boundary: this remains static local evidence scanning; the CLI does not run Flutter, DevEco/Hvigor, Gradle, Metro, device tests, write back to scanned projects, sign packages or submit apps.

## 0.120.0 - 2026-06-09

Release focus: harden account-auth classification against build-profile signing false positives.

- Stopped `signingConfig` / `signingConfigs` build-profile tokens from being classified as `账号登录` or `identity.account_auth_*` evidence.
- Preserved true account-auth detection for Android Google Sign-In / Credential Manager dependencies and ArkTS `@kit.AccountKit` API usage.
- Added CLI regression coverage for `examples/harmonyos-bad-config` so build-profile signing/module findings remain while account-auth migration and validation findings stay absent.
- Added installed release-smoke coverage for the packaged bad-config sample, proving the tarball-installed CLI keeps the same false-positive guard.
- Preserved the local-only boundary: this remains static file classification; the CLI does not run DevEco/Hvigor, execute login, request OAuth tokens, read credentials, sign packages or submit apps.

## 0.119.0 - 2026-06-08

Release focus: close React Native migration tasks with local evidence and owner+evidence readiness gates.

- Added installed release-smoke coverage for `materials --react-native-task-evidence-template`, `--react-native-task-evidence <evidence.json>` and `--fail-on-react-native-task-evidence-gaps`, including placeholder, ready, blank reviewer, partial/blocked/stale and invalid schema/projectPath/evidenceRefs paths.
- Added installed release-smoke coverage for `react-native-task-evidence-readiness-jsonl|react-native-task-evidence-readiness-csv` and `react-native-task-readiness-jsonl|react-native-task-readiness-csv` so RN bridge migration tasks have scriptable evidence closure and owner+evidence readiness status boards.
- Extended `materials --bundle-out` installed smoke assertions to require RN evidence readiness files, RN task readiness files, `gates.reactNativeTaskEvidence` and `gates.reactNativeTaskReadiness` disabled/ok states in `materials-bundle.v1`.
- Extended release-smoke JSON summaries and CLI tests with RN evidence/readiness counts, gate exits, invalid_config classifications, row counts and bundle gate states.
- Preserved the local-only boundary: RN evidence metadata checks local reviewer/status/result/evidenceRefs coverage only; the CLI still does not run Metro, Gradle, Xcode, DevEco, verify referenced evidence files, create tickets, write back, sign packages or submit apps.

## 0.118.0 - 2026-06-08

Release focus: add React Native migration task owner templates, readiness exports and local owner gate.

- Added `materials --react-native-task-owners-template`, `--react-native-task-owners <owners.json>` and `--fail-on-react-native-task-owner-gaps` for RN bridge migration tasks.
- Added `reactNativeTaskOwnerReadinessItems[]`, `reactNativeTaskOwnerGate`, owner coverage summary counts and `react-native-task-owner-readiness-jsonl|react-native-task-owner-readiness-csv` exports.
- Added RN owner readiness files and `gates.reactNativeTaskOwner` to `materials-bundle.v1`, with disabled/ok state when no RN owners file or RN owner fail gate is requested.
- Added RN owner generated-artifact isolation for scanner/verify/root smoke checks so local templates and readiness exports do not pollute future project scans.
- Added stable `invalid_config` JSON error classification for RN owner schema/projectPath contract failures in the installed CLI.
- Extended tests and installed release smoke to verify RN owner template placeholders, ready owners, missing team, partial/stale mappings, readiness JSONL/CSV exports, bundle manifest gate state and generated artifact boundaries.
- Preserved the local-only boundary: RN owner metadata only checks local JSON owner/team coverage and still does not run Metro, Gradle, Xcode, DevEco, create external tickets, write back, sign packages or submit apps.

## 0.117.0 - 2026-06-08

Release focus: expose owner/evidence gate gap task IDs for Android validation and DevEco/Hvigor build-log tasks.

- Added `unassignedTaskIds`, `placeholderTaskIds` and `staleTaskIds` to `androidValidationTaskOwnerGate` and `devecoBuildLogTaskOwnerGate`, matching their owner readiness counts.
- Added `openTaskIds`, `missingTaskEvidenceIds`, `placeholderTaskIds`, `blockedTaskIds` and `staleTaskIds` to `androidValidationTaskEvidenceGate` and `devecoBuildLogTaskEvidenceGate`, matching their evidence readiness counts.
- Propagated the owner/evidence gate task ID arrays into `materials-bundle.v1` gate metadata so local bundles can be consumed by CI and handoff scripts without reparsing owner/evidence readiness JSONL.
- Extended tests and installed release smoke summaries to verify template, ready, missing-team, blank-metadata, partial and stale owner/evidence gate paths expose stable task ID array counts.
- Preserved the local-only boundary: these arrays summarize local owner/evidence metadata gaps only and still do not run DevEco/Hvigor, run Gradle or device tests, check evidence file contents, create external tickets, write back, sign packages or submit apps.

## 0.116.0 - 2026-06-08

Release focus: expose Android validation readiness state buckets as task ID arrays.

- Added `readyTaskIds`, `blockedTaskIds`, `ownerGapTaskIds`, `evidenceGapTaskIds` and `ownerAndEvidenceGapTaskIds` to `androidValidationTaskReadinessGate`, matching the existing readiness counts.
- Propagated the new Android validation readiness bucket IDs into `materials-bundle.v1` gate metadata so local release-review bundles can be consumed by CI and scripts without reparsing the JSONL status board.
- Extended tests and installed release smoke to verify missing metadata, ready, missing-team, blank-metadata and partial readiness gates expose the expected task ID buckets.
- Preserved the local-only boundary: bucket IDs summarize local readiness state only and still do not run tests, execute Gradle/DevEco, create external tickets, write back, sign packages or submit apps.

## 0.115.0 - 2026-06-08

Release focus: expose DevEco/Hvigor build-log readiness state buckets as task ID arrays.

- Added `readyTaskIds`, `blockedTaskIds`, `ownerGapTaskIds`, `evidenceGapTaskIds` and `ownerAndEvidenceGapTaskIds` to `devecoBuildLogTaskReadinessGate`, matching the existing readiness counts.
- Propagated the new readiness bucket IDs into `materials-bundle.v1` gate metadata so local handoff bundles can be consumed by CI and scripts without reparsing the JSONL status board.
- Extended tests and installed release smoke to verify ready, missing metadata, missing team, blocked-upstream and partial readiness gates expose the expected task ID buckets.
- Preserved the local-only boundary: bucket IDs summarize local readiness state only and still do not run DevEco/Hvigor, create external tickets, write back, sign packages or submit apps.

## 0.114.0 - 2026-06-08

Release focus: make DevEco/Hvigor build-log readiness dependency failures directly actionable from the gate output.

- Added `triageDependencyGapTaskIds` and `triageDependencyBlockerTaskIds` to `devecoBuildLogTaskReadinessGate`, so CI and handoff scripts can show both downstream blocked tasks and the upstream first-failure task that must be repaired first.
- Added `devecoBuildLogTaskReadinessTriageDependencyBlockerCount` to materials summaries and propagated blocker IDs into `materials-bundle.v1` gate metadata.
- Extended local tests and installed release smoke to verify blocked-upstream readiness gates expose 7 dependency-gap task IDs and the single module-missing first-failure blocker task ID.
- Preserved the local-only boundary: blocker IDs are derived from existing local build-log task ordering and metadata only; the CLI still does not run DevEco/Hvigor, create tickets, write back, sign packages or submit apps.

## 0.113.0 - 2026-06-08

Release focus: make DevEco/Hvigor build-log repair readiness respect first-failure triage dependencies.

- Added triage dependency evaluation to DevEco/Hvigor build-log task readiness so downstream tasks with ready owner/evidence metadata are still blocked when `blockedByTaskId` points to an unready upstream first-failure task.
- Added `triage_dependency_gap`, `triageDependencyReady`, `triageDependencyGap`, `triageDependencyReadinessState`, `blocked_by_unready_task:<taskId>` blocking reasons and `triageDependencyGapTaskCount` gate/summary counts.
- Extended tests and installed release smoke with a blocked-upstream build-log readiness path: one upstream task is blocked, seven downstream tasks become triage dependency gaps, and `--fail-on-build-log-task-readiness-gaps` exits 2.
- Preserved the local-only boundary: dependency readiness orders local repair review only; the CLI still does not run DevEco/Hvigor, infer complete root cause, sign packages, write back, create external tickets or submit apps.

## 0.112.0 - 2026-06-08

Release focus: add local repair-review readiness gates for DevEco/Hvigor build-log tasks.

- Added `materials --format deveco-build-log-task-readiness-jsonl|deveco-build-log-task-readiness-csv`, exporting one row per current DevEco/Hvigor build-log repair task with owner readiness, evidence readiness, blocking reasons and next actions.
- Added `--fail-on-build-log-task-readiness-gaps`, `devecoBuildLogTaskReadinessGate` and readiness summary counts so build-log repair tasks fail local gates until real owner/team metadata and closed reviewer/evidenceRefs are both present.
- Added build-log task readiness files and structured gates to `materials --bundle-out`, generated-artifact isolation, CLI help, tests and installed release smoke.
- Preserved the local-only boundary: readiness means owner/evidence metadata is ready for human repair review only; the CLI still does not run DevEco/Hvigor, create build artifacts, sign packages, write back, create external tickets or submit apps.

## 0.111.0 - 2026-06-08

Release focus: add local repair evidence gates for DevEco/Hvigor build-log repair tasks.

- Added `materials --build-log-task-evidence-template`, `--build-log-task-evidence <evidence.json>` and `--fail-on-build-log-task-evidence-gaps` so DevEco/Hvigor build-log repair tasks can be blocked until local reviewer, evidenceRefs, status and result metadata close the task.
- Added `devecoBuildLogTaskEvidenceReadinessItems[]`, `devecoBuildLogTaskEvidenceGate`, evidence closure summary counts, and `materials --format deveco-build-log-task-evidence-readiness-jsonl|deveco-build-log-task-evidence-readiness-csv` for missing, placeholder, blocked and stale build-log repair evidence gaps.
- Extended `deveco-build-log-task.v5` JSONL/CSV rows with task evidence/readiness fields while keeping the local-only boundary and refusing project-external evidenceRefs.
- Extended generated-artifact isolation, bundle manifest gates, CLI help, tests and installed release smoke so build-log repair evidence templates, ready evidence, placeholder gates, partial/stale gaps and readiness exports are verified from the packaged CLI.

## 0.110.0 - 2026-06-08

Release focus: add real owner metadata and gates for DevEco/Hvigor build-log repair tasks.

- Added `materials --build-log-task-owners-template`, `--build-log-task-owners <owners.json>` and `--fail-on-build-log-task-owner-gaps` so DevEco/Hvigor build-log repair tasks can be bound to real local owner/team metadata instead of only suggested owner roles.
- Added `devecoBuildLogTaskOwnerReadinessItems[]`, `devecoBuildLogTaskOwnerGate`, owner coverage summary counts, and `materials --format deveco-build-log-task-owner-readiness-jsonl|deveco-build-log-task-owner-readiness-csv` for unassigned, placeholder and stale build-log owner handoff gaps.
- Upgraded DevEco/Hvigor build-log task exports to `schemaVersion = "deveco-build-log-task.v5"` and added task owner/gate columns to the JSONL/CSV rows while keeping the local-only boundary.
- Extended materials bundle files, bundle manifest gates, generated-artifact isolation, Markdown output, CLI help, tests and installed release smoke so build-log owner templates, ready owners, placeholder gates and readiness exports are verified from the packaged CLI.

## 0.109.0 - 2026-06-08

Release focus: add DevEco/Hvigor build-log owner workload exports.

- Added `devecoBuildLogOwnerWorkload[]` to materials so DevEco/Hvigor build-log repair tasks are summarized by `ownerLane` and `primaryOwnerRole` with task counts, P0/P1 counts, first-failure counts, blocked counts, grouped task counts, duplicate issue counts, source issue types and task IDs.
- Added `materials --format deveco-build-log-owner-workload-jsonl|deveco-build-log-owner-workload-csv` plus bundle files `deveco-build-log-owner-workload.jsonl` and `deveco-build-log-owner-workload.csv` for local team handoff and spreadsheet/script consumption.
- Extended materials bundle manifest, generated-artifact isolation, Markdown materials output, CLI help, tests and installed release smoke so owner workload exports are validated for normal and duplicate DevEco/Hvigor build-log samples.
- Preserved the local-only boundary: owner workload rows summarize existing local tasks only and do not run DevEco/Hvigor, create external tickets, assign accounts, create build artifacts, sign packages or submit apps.

## 0.108.0 - 2026-06-07

Release focus: add owner handoff lanes to DevEco/Hvigor build-log repair tasks.

- Added machine-readable owner assignment fields to `devecoBuildLogTasks[]`: `ownerLane`, `primaryOwnerRole`, `supportingOwnerRoles`, `ownerHandoffReason` and `ownerNextAction`.
- Upgraded DevEco/Hvigor build-log task exports to `schemaVersion = "deveco-build-log-task.v4"` so JSONL/CSV consumers can group build-log tasks by owner lane without parsing free-form `ownerRole`.
- Added owner-assigned and owner-lane summary counts to materials JSON and bundle manifest, and extended installed release smoke to validate owner lanes for normal and duplicate build-log samples.
- Preserved the local-only boundary: owner assignment is only a handoff recommendation and does not create external tickets, assign accounts, write back to files, run DevEco/Hvigor or submit apps.

## 0.107.0 - 2026-06-07

Release focus: group repeated DevEco/Hvigor build-log failures into fewer repair tasks.

- Added DevEco/Hvigor build-log task grouping so repeated local log issues with the same file, issue type and normalized excerpt become one repair handoff task while preserving all evidence lines.
- Upgraded DevEco/Hvigor build-log task exports to `schemaVersion = "deveco-build-log-task.v3"` and added `dedupeKey`, `sourceIssueCount`, `duplicateIssueCount`, `relatedEvidenceCount`, `relatedEvidenceRefs` and `dedupeReason`.
- Added grouped-task and duplicate-issue summary counts to materials JSON and bundle manifest, plus a duplicate build-log sample and installed release smoke coverage proving six log issues can become four actionable tasks.
- Preserved the local-only boundary: grouping only reads existing local logs, does not run DevEco/Hvigor, does not drop source evidence, does not create tickets, and does not write back to the repository.

## 0.106.0 - 2026-06-07

Release focus: add first-failure triage ordering to DevEco/Hvigor build-log repair tasks.

- Added DevEco/Hvigor build-log triage fields to `devecoBuildLogTasks[]`: `triageOrder`, `isFirstFailure`, `blockedByTaskId`, `triageLane` and `triageReason`.
- Upgraded DevEco/Hvigor build-log task exports to `schemaVersion = "deveco-build-log-task.v2"` so JSONL/CSV consumers can distinguish triaged task rows from the earlier flat handoff table.
- Added first-failure and blocked-task summary counts to materials JSON and bundle manifest, and extended installed release smoke to validate the installed CLI identifies the first actionable failure instead of treating a `BUILD FAILED` summary line as the root cause.
- Preserved the local-only boundary: triage is based only on existing local logs, does not run DevEco/Hvigor, does not prove a full root cause, and does not create artifacts, sign packages, write back to the repo or submit apps.

## 0.105.0 - 2026-06-07

Release focus: turn DevEco/Hvigor build-log failures into local repair handoff task exports.

- Added `devecoBuildLogTasks[]` to materials so existing local DevEco/Hvigor build-log issues become structured repair tasks with task IDs, category labels, source issue type, priority, owner role, evidence, next actions, acceptance criteria, test matrix, handoff note and local-only boundary.
- Added `materials --format deveco-build-log-tasks-jsonl|deveco-build-log-tasks-csv` plus bundle files `deveco-build-log-tasks.jsonl` and `deveco-build-log-tasks.csv`, giving migration/build/release owners an importable task table without asking for a manual project profile.
- Extended generated-artifact isolation and installed release smoke coverage so the DevEco/Hvigor build-log sample validates task counts, P0/P1 priority split, compile-syntax and artifact-packaging task rows, JSONL/CSV schema fields and bundle record counts.
- Preserved the local-only boundary: this reads existing local build logs only and does not run DevEco Studio, run Hvigor, infer a full root cause, create build artifacts, sign packages, create external tickets, write back to the repository, submit apps or claim compliance/release approval.

## 0.104.0 - 2026-06-07

Release focus: turn ArkTS Bluetooth/BLE/NFC/barcode evidence into a device-capability closure-validation handoff gap.

- Added ArkTS device-capability handoff signals for `@ohos.bluetooth.*`, `@ohos.nfc.*`, `@kit.ScanKit`, `ble.startBLEScan(...)`, `ble.createGattClientDevice(...)`, `nfc.getNfcTagInfo(...)` and `scanBarcode(...)`, preserving `sourceLanguage = "arkts"` and ArkTS API usage evidence.
- Added `arkts.device_capability_validation_evidence` when local ArkTS source shows Bluetooth, BLE, NFC Tag or barcode entry points but lacks permission state handling, hardware/state fallback, BLE scan callback handling, GATT lifecycle evidence, NFC Tag error recovery, barcode result/error handling or target-device/external-device matrix evidence.
- Propagated ArkTS device-capability gaps into materials `androidDeviceCapabilitySignals[]` rows, representative-row `validationReview.issues[]`, generated `device_capability` validation tasks with `sourceLanguage = "arkts"`, explain/source-coverage contracts and installed release smoke summary counts.
- Kept Android and ArkTS ownership separate: ArkTS-only device-capability samples do not trigger `android.device_capability_migration` or `android.device_capability_validation_evidence`, while Android device rules continue to read Android permissions, features, Java/Kotlin source and dependencies only.
- Preserved the local-only boundary: this reads static ArkTS source evidence only and does not request permissions, scan or connect Bluetooth devices, read NFC tags, open camera, execute SDKs, create tickets, make compliance verdicts or submit apps.

## 0.103.0 - 2026-06-07

Release focus: turn ArkTS IAP/Purchase Kit evidence into a purchase-closure validation handoff gap.

- Added ArkTS IAP purchase handoff signals for `@kit.IAPKit`, `iap.createPurchase(...)` and related product/order context, preserving `sourceLanguage = "arkts"` and ArkTS API usage evidence.
- Added `arkts.iap_validation_evidence` when local ArkTS source shows IAP purchase entry points but lacks purchase result handling, confirm/consume/finish evidence, purchaseToken/orderId or receipt binding, server verification, entitlement grant, restore purchase, refund/subscription governance or IAP sandbox/device matrix evidence.
- Propagated ArkTS IAP gaps into materials `commercialChecklist[]` rows with `riskKind = "arkts_iap_api"`, IAP `validationReview.issues[]`, generated `iap` validation tasks with `sourceLanguage = "arkts"`, explain/source-coverage contracts and installed release smoke summary counts.
- Added official HarmonyOS IAP Kit source coverage so the new rule remains backed by normative and field-feedback evidence.
- Preserved the local-only boundary: this reads static ArkTS source evidence only and does not execute payments, run sandbox purchases, read tokens/orders/sessions, probe backends, create tickets, make compliance verdicts or submit apps.

## 0.102.0 - 2026-06-07

Release focus: turn ArkTS HTTP/network request evidence into a closure-validation handoff gap.

- Added ArkTS network request handoff signals for `@ohos.net.http`, `http.createHttp(...)` and `httpRequest.request(...)`, preserving `sourceLanguage = "arkts"` and `arktsApiUsage`.
- Added `arkts.network_request_validation_evidence` when local ArkTS source shows HTTP/network request entry points but lacks response/status parsing, BusinessError/offline/timeout recovery, retry/idempotency, request destroy/cancel cleanup, HTTPS/domain/header governance, upload/download limits or target-device weak-network matrix evidence.
- Propagated ArkTS network gaps into materials `networkRequestSignals[]` rows, representative-row `validationReview.issues[]`, generated `network_request` validation tasks, explain/source-coverage contracts and installed release smoke summary counts.
- Added official HTTP API and IT营 mobile-network request failure feedback sources so the new rule remains covered by both normative and field evidence.
- Preserved the local-only boundary: this reads static ArkTS source evidence only and does not send HTTP requests, scan URLs, read tokens/cookies, execute SDKs, create tickets or submit apps.

## 0.101.0 - 2026-06-07

Release focus: turn ArkTS audio and microphone API evidence into a closure-validation handoff gap.

- Added ArkTS audio/microphone handoff signals for `@ohos.multimedia.audio`, `audio.getAudioManager(...)`, `AudioCapturer` and `AVRecorder` entry points, preserving `sourceLanguage = "arkts"` and `arktsApiUsage`.
- Added `arkts.audio_microphone_validation_evidence` when local ArkTS source shows audio or microphone entry points but lacks MICROPHONE permission handling, recording start/stop, resource release, BusinessError/interruption recovery, format/duration/file-size governance, privacy notice or target-device microphone matrix evidence.
- Propagated ArkTS audio/microphone gaps into materials `audioMicrophoneSignals[]` rows, representative-row `validationReview.issues[]`, generated `audio_microphone` validation tasks, explain/source-coverage contracts and installed release smoke summary counts.
- Preserved the local-only boundary: this reads static ArkTS source evidence only and does not request microphone permission, record audio, open files, execute SDKs, create tickets or submit apps.

## 0.100.0 - 2026-06-07

Release focus: turn ArkTS camera and photoAccessHelper media picker evidence into a closure-validation handoff gap.

- Added ArkTS media picker handoff signals for `@ohos.multimedia.camera`, `@ohos.file.photoAccessHelper`, `camera.getCameraManager(...)` and `photoAccessHelper.getPhotoAccessHelper(...)`, preserving `sourceLanguage = "arkts"` and `arktsApiUsage`.
- Added `arkts.media_picker_validation_evidence` when local ArkTS source shows camera, PhotoViewPicker, ImagePicker or photoAccessHelper entry points but lacks Picker result handling, capture output, camera lifecycle, media URI handling, EXIF/privacy handling, MIME/size validation or cancel/error recovery evidence.
- Propagated ArkTS media picker gaps into materials `androidMediaSignals[]` rows, representative-row `validationReview.issues[]`, generated `media_picker` validation tasks, explain/source-coverage contracts and installed release smoke summary counts.
- Kept Android and ArkTS ownership separate: ArkTS-only media picker samples do not trigger `android.media_picker_migration` or `android.media_picker_validation_evidence`, while Android media rules continue to read Android source signals only.
- Preserved the local-only boundary: this reads static ArkTS source evidence only and does not open camera, read photos/videos, trigger permission prompts, execute SDKs, inspect EXIF content, create tickets or submit apps.

## 0.99.0 - 2026-06-07

Release focus: turn ArkTS location API evidence into a closure-validation handoff gap.

- Added ArkTS location handoff signals for `@ohos.geoLocationManager`, `geoLocationManager.getCurrentLocation(...)`, `getLastLocation(...)` and `locationChange`, preserving `sourceLanguage = "arkts"` and `arktsApiUsage`.
- Added `arkts.location_validation_evidence` when local ArkTS source shows location entry points but lacks permission denial handling, precise/approximate fallback, location-service unavailable fallback, result/error handling, subscription cleanup, battery/frequency governance or target-device location matrix evidence.
- Propagated ArkTS location gaps into materials `androidLocationSignals[]` rows, representative-row `validationReview.issues[]`, generated `location` validation tasks, explain/source-coverage contracts and installed release smoke summary counts.
- Kept Android and ArkTS ownership separate: ArkTS-only location samples do not trigger `android.location_migration` or `android.location_validation_evidence`, while Android location rules continue to read Android source signals only.
- Preserved the local-only boundary: this reads static ArkTS source evidence only and does not request device location, trigger permission prompts, call SDKs, subscribe to location updates, access network services, create tickets or submit apps.

## 0.98.0 - 2026-06-07

Release focus: turn ArkTS file/media API evidence into a storage read-write closure-validation handoff gap.

- Added ArkTS file/media handoff signals for `@ohos.file.fs`, `@ohos.file.photoAccessHelper`, `photoAccessHelper.getPhotoAccessHelper(...)` and `fs.openSync(...)`, preserving `sourceLanguage = "arkts"` and `arktsApiUsage`.
- Added `arkts.storage_file_validation_evidence` when local ArkTS source shows fs, photoAccessHelper, Picker or media/file access entry points but lacks sandbox read/write, Picker/media result handling, MIME/size validation, cancel/permission-denial/space/error recovery or target-device evidence.
- Propagated ArkTS file/media gaps into materials `androidStorageSignals[]` rows, representative-row `validationReview.issues[]`, generated `storage_file` validation tasks, explain/source-coverage contracts and installed release smoke summary counts.
- Kept Android and ArkTS ownership separate: ArkTS-only file/media samples do not trigger `android.storage_file_validation_evidence`, while Android storage/file rules continue to read Android source signals only.
- Preserved the local-only boundary: this reads static ArkTS source evidence only and does not execute SDKs, open files, access media, trigger permission prompts, upload/download files, create tickets or submit apps.

## 0.97.0 - 2026-06-07

Release focus: turn ArkTS WebView/ArkWeb evidence into a closure-validation handoff gap.

- Added ArkTS WebView/ArkWeb handoff signals for `@ohos.web.webview`, `WebviewController` and `Web(...)`, preserving `sourceLanguage = "arkts"` and `arktsApiUsage` instead of misclassifying them as Android WebView findings.
- Added `arkts.webview_validation_evidence` when local ArkTS source shows Web/ArkWeb entry points but lacks navigation allowlist, JSBridge validation, file chooser, download, cookie/session, security hardening or error-recovery evidence.
- Propagated ArkTS WebView gaps into materials `androidWebViewSignals[]` rows, representative-row `validationReview.issues[]`, generated WebView validation tasks, installed release smoke summary counts and source coverage/explain contracts.
- Kept Android and ArkTS ownership separate: ArkTS-only WebView samples do not trigger `android.webview_validation_evidence`, while Android WebView rules continue to read Android source signals only.
- Preserved the local-only boundary: this reads static ArkTS source evidence only and does not execute WebView/ArkWeb, access URLs, call JavaScript, upload/download files, read cookies/tokens, create tickets or submit apps.

## 0.96.0 - 2026-06-07

Release focus: turn ArkTS notification API evidence into a closure-validation handoff gap.

- Extended notification/push closure evidence scanning to ArkTS/HarmonyOS source files, so `@ohos.notificationManager` and `notificationManager.requestEnableNotification()` now produce `sourceLanguage = "arkts"` notification validation signals and issues.
- Added `arkts.notification_push_validation_evidence` for ArkTS Notification Kit / `notificationManager` usage where the local repository lacks notification display, click routing, disabled-notification fallback, resilience and target-device matrix evidence.
- Kept Android and ArkTS rule ownership separate: ArkTS notification rows no longer trigger `android.notification_push_migration` or `android.notification_push_validation_evidence`.
- Propagated ArkTS notification evidence into materials `androidNotificationSignals[]` rows, representative-row `validationReview.issues[]`, generated notification/push validation tasks, installed release smoke summary counts and source coverage/explain contracts.
- Preserved the local-only boundary: this reads static ArkTS source evidence only and does not send push notifications, register vendor cloud services, read/export push tokens, probe device notification settings, create tickets or submit apps.

## 0.95.0 - 2026-06-07

Release focus: turn ArkTS account-login API evidence into a closure-validation handoff gap.

- Extended account-login closure evidence scanning to ArkTS/HarmonyOS source files, so `@kit.AccountKit` login flows now produce `sourceLanguage = "arkts"` `accountAuthValidationSignals[]` for AccountKit runtime handoff evidence.
- Added ArkTS-triggered `accountAuthValidationIssues[]` when AccountKit usage is visible but the local repository lacks ID token/auth code/access token, token/session, backend verification, sign-out or revoke-access evidence.
- Propagated the ArkTS account-auth validation gap into `identity.account_auth_validation_evidence`, `accountAuthChecklist[].validationReview`, and generated Android validation tasks for local owner/evidence handoff.
- Expanded CLI tests and installed release smoke to prove the packaged CLI exposes ArkTS account-auth runtime signals, closure gaps, finding evidence and materials validationReview after tarball installation.
- Preserved the local-only boundary: this reads static ArkTS source evidence only and does not execute login, request OAuth tokens, read sessions, contact account providers, validate backend state, create tickets or submit apps.

## 0.94.0 - 2026-06-07

Release focus: turn ArkTS account-login API evidence into a materials handoff checklist.

- Added an ArkTS account-login materials fallback so HarmonyOS projects that use `@kit.AccountKit` / account-auth ArkTS APIs now produce an `accountAuthChecklist[]` item even when there is no Android account SDK dependency or OAuth deep-link callback.
- Added `accountAuthChecklist[].arktsApiUsages[]` and Markdown rendering so the account handoff can be traced back to local ArkTS import/call evidence.
- Expanded the ArkTS sample, CLI tests and installed release smoke to prove scan detects `账号登录` and materials exposes the ArkTS account-auth handoff checklist after package installation.
- Preserved the local-only boundary: this reads static ArkTS source evidence only and does not execute login, request OAuth tokens, read sessions, contact account providers, create tickets or submit apps.

## 0.93.0 - 2026-06-07

Release focus: require applied AdMob request configuration evidence instead of mere builder/config mentions.

- Tightened `ads_request_configuration` static runtime detection so the signal is emitted only for `MobileAds.setRequestConfiguration(...)`, preventing a constructed but unapplied `RequestConfiguration.Builder` from satisfying the SDK runtime closure review.
- Preserved `ads_privacy_control` signals for child-directed / under-age / personalization configuration calls, so privacy-control evidence remains visible even when the applied request-configuration call is missing.
- Updated the SDK runtime gap tests and installed release smoke sample to remove only `MobileAds.setRequestConfiguration(...)`, proving `ads_request_configuration` can fail while `ads_privacy_control` remains present.
- Preserved the local-only boundary: this still reads static local source only and does not execute Mobile Ads, send ad requests, inspect devices or advertising identifiers, decide privacy/legal compliance, create tickets or submit apps.

## 0.92.0 - 2026-06-07

Release focus: add SDK privacy-control runtime handoff signals for analytics, crash reporting and ads.

- Added static SDK runtime signal detection for Firebase Analytics consent control via `setConsent`, Firebase Crashlytics unsent-report user control via `checkForUnsentReports` / `sendUnsentReports` / `deleteUnsentReports`, and Google Mobile Ads request privacy controls via child-directed / under-age / personalization configuration calls.
- Added Android sample evidence for analytics consent, Crashlytics unsent report handling and AdMob privacy targeting controls so default materials output exposes these handoff signals without creating new validation gaps.
- Added CLI tests and installed release smoke assertions proving the new signals appear in `scan.sdkRuntimeSignals[]`, top-level `materials.sdkRuntimeSignals[]`, `sdkOperationalChecklist[].runtimeSignals[]` and release smoke summaries.
- Preserved the local-only boundary: these are static source signals for migration handoff only and do not execute SDKs, send analytics/crash/ad data, read device or advertising identifiers, decide privacy/legal compliance, create tickets or submit apps.

## 0.91.0 - 2026-06-02

Release focus: turn SDK runtime source signals into local runtime-closure validation review.

- Added `sdkOperationalChecklist[].runtimeValidationReview` for analytics, crash reporting and ads SDK handoff rows, including required signals, present signals, missing signals, review issues and local evidence.
- Added `summary.sdkRuntimeValidationIssueCount` and `summary.sdkRuntimeValidationReadyCount` to `materials --json` and `materials-bundle-manifest.json`.
- Added `sdk_runtime` Android validation tasks when Firebase Analytics, Firebase Crashlytics or Google Mobile Ads / AdMob runtime closure evidence is incomplete.
- Added CLI tests and installed release smoke coverage for both the ready Android sample and an installed copied sample with analytics/crash/ads runtime closure signals removed.
- Preserved the local-only boundary: the review still reads static local source evidence only and does not execute SDKs, send analytics/crash/ad data, read device or advertising identifiers, decide privacy/legal compliance, create tickets or submit apps.

## 0.90.0 - 2026-06-02

Release focus: attach local source runtime signals to analytics, crash reporting and ads SDK handoff.

- Added `scan.sdkRuntimeSignals[]` for static local source-code usage evidence covering Firebase Analytics, Firebase Crashlytics and Google Mobile Ads / AdMob APIs such as `logEvent`, `recordException`, `MobileAds.initialize` and `loadAd`.
- Added `materials.sdkRuntimeSignals[]`, `summary.sdkRuntimeSignalCount` and per-item `sdkOperationalChecklist[].runtimeSignals[]` / `runtimeSignalCount` so SDK handoff rows connect dependency evidence to source usage evidence.
- Added CLI and installed release smoke coverage for analytics, crash reporting and ads runtime signals in scan, materials and SDK operational handoff output.
- Preserved the local-only boundary: runtime signals are static source matches only and still do not execute SDKs, send analytics/crash/ad data, read advertising or device identifiers, decide privacy/legal compliance, create tickets or submit apps.

## 0.89.0 - 2026-06-02

Release focus: turn analytics, crash reporting and ads SDK inventory into local operational handoff checklists.

- Added `sdkOperationalChecklist[]` to `materials --json` for analytics, crash reporting and ads SDKs, including owner role, dependency evidence, checklist, acceptance criteria, privacy topics and local-only boundary.
- Added Markdown rendering and summary counts for SDK operational handoff items so non-JSON consumers can review Firebase Analytics, Firebase Crashlytics and Google Mobile Ads / AdMob follow-up work.
- Added CLI and installed release smoke coverage for the three operational checklists.
- Preserved the local-only boundary: the checklist reads local dependency/material evidence only and still does not execute SDKs, send analytics/crash/ad data, read device identifiers, create tasks, decide legal compliance or submit apps.

## 0.88.0 - 2026-06-02

Release focus: expand the Android SDK risk matrix to analytics, crash diagnostics and ads monetization dependencies.

- Added Firebase Analytics, Firebase Crashlytics and Google Mobile Ads / AdMob matrix entries with vendor, kind, riskKind, privacy topics and local migration recommendations.
- Updated the Android native sample and scanner contracts so Gradle dependencies surface `统计/埋点`, `崩溃诊断` and `广告变现` capabilities instead of falling back to generic dependency heuristics.
- Added materials and installed release smoke coverage for the new SDK inventory rows, matrix IDs, disclosure-required flags and analytics/crash/advertising privacy topics.
- Preserved the local-only boundary: these checks read local Gradle/source/material files only and still do not execute SDKs, send analytics/crash/ad data, read advertising IDs, call remote APIs, decide legal compliance, create tickets or submit apps.

## 0.87.0 - 2026-06-02

Release focus: add Android map SDK and MapView migration evidence to the local handoff workflow.

- Added Google Maps / Huawei Map Kit / AMap map SDK matrix coverage and Android MapView/GoogleMap/Marker/Camera signal extraction.
- Added `android.map_sdk_migration` and `android.map_validation_evidence` findings with materials summaries and Android validation task handoff rows.
- Added installed release smoke coverage for map SDK inventory, MapView signals, map validation issues and exported Android validation tasks.
- Preserved the local-only boundary: map checks read local Gradle/source/material files only and still do not run map SDKs, request location, call GMS/HMS, execute Gradle/DevEco, upload evidence, create tickets or submit apps.

## 0.86.0 - 2026-06-02

Release focus: keep local handoff bundle directories clean and auditable.

- Made `portfolio --bundle-out <dir>` and `materials --bundle-out <dir>` refuse to write into existing bundle directories unless `--force` is provided.
- Allowed `--force` to overwrite only the known bundle file set, while still rejecting directories that contain unrelated files or subdirectories.
- Added CLI and installed release smoke coverage for first-write, repeat-write refusal, safe `--force` rewrite and dirty-directory refusal.
- Preserved the local-only boundary: bundle directory checks protect local handoff artifacts and still do not delete unrelated files, upload reports, create tickets, run builds, verify evidence files or submit apps.

## 0.85.0 - 2026-06-02

Release focus: make portfolio owners project IDs deterministic before local handoff gates.

- Trimmed `portfolio --owners` `projects` keys before matching them to current portfolio project IDs.
- Rejected blank `projects` keys with stable `invalid_config` JSON errors before owner merge or gate calculation.
- Rejected duplicate project IDs after trimming, preventing ambiguous local owner metadata from silently overriding or becoming stale mappings.
- Added CLI and installed release smoke coverage for trimmed project IDs, blank project IDs and duplicate project IDs.
- Preserved the local-only boundary: project ID normalization only prevents local owners metadata misbinding and still does not verify identities, create accounts, assign users, write back owners files, upload reports or submit apps.

## 0.84.0 - 2026-06-02

Release focus: prevent portfolio owner metadata with missing teams or blank strings from passing local handoff gates.

- Trimmed `portfolio --owners` owner/team/status/priority/repo/notes string fields before owner coverage, workload and readiness calculations.
- Required both real non-placeholder `owner` and real non-placeholder `team` before a portfolio project is counted as `assignmentReady`.
- Treated missing or blank team values as unassigned owner readiness gaps, causing `--fail-on-owner-gaps` to return exit code 2 instead of passing a partial handoff.
- Added CLI and installed release smoke coverage for trimmed owner metadata, missing team and blank team owner gate failures.
- Preserved the local-only boundary: owner/team readiness only protects local handoff metadata and still does not verify identities, create accounts, assign real users, write back owners files, upload reports or submit apps.

## 0.83.0 - 2026-06-02

Release focus: bind portfolio owners metadata to the current histories directory before local handoff gates.

- Required `portfolio --owners` files to declare `schemaVersion = "portfolio-owners.v1"` before owner metadata can be merged.
- Required `portfolio --owners` files to declare a `historiesDir` that matches the current `portfolio <historiesDir>`.
- Rejected wrong schema and wrong-directory owners files with stable `invalid_config` JSON errors before owner merge or gate calculation, while accepting matching histories directories with surrounding whitespace.
- Added CLI and installed release smoke coverage for portfolio owners schema/directory binding.
- Preserved the local-only boundary: histories directory binding prevents cross-directory owner metadata reuse, but it still does not verify owner identities, create accounts, assign users, write back owners files, upload reports or submit apps.

## 0.82.0 - 2026-06-02

Release focus: keep Android validation evidence references scoped to the current project.

- Required non-placeholder `materials --task-evidence` `evidenceRefs[]` values to be relative local project references.
- Rejected URL, absolute-path and project-escaping evidence references with stable `invalid_config` JSON errors before evidence merge or gate calculation.
- Added CLI and installed release smoke coverage for outside-project and absolute evidence reference rejection.
- Preserved the local-only boundary: evidence reference scope validation prevents cross-project or remote references from passing local handoff metadata, but it still does not verify files exist, run tests, run Gradle/DevEco, upload evidence, create tickets or submit apps.

## 0.81.0 - 2026-06-02

Release focus: bind Android validation owner/evidence metadata to the current project before local gates.

- Required `materials --task-owners` and `materials --task-evidence` files to declare a `projectPath` that matches the current scanned project.
- Rejected missing, blank, non-string or wrong-project `projectPath` values with stable `invalid_config` JSON errors before metadata merge or gate calculation.
- Trimmed and normalized local project paths before comparison, so copied template paths with surrounding whitespace still match the current project.
- Added CLI and installed release smoke coverage for wrong-project metadata rejection and trimmed project path acceptance.
- Preserved the local-only boundary: project binding only prevents cross-project handoff metadata reuse and still does not verify evidence files, run tests, run Gradle/DevEco, create tickets, assign real users or submit apps.

## 0.80.0 - 2026-06-02

Release focus: normalize Android validation metadata task IDs before local owner/evidence gates.

- Trimmed `tasks` object keys in `materials --task-owners` and `materials --task-evidence` before matching current Android validation task IDs.
- Rejected blank task IDs and duplicate task IDs after trimming with stable `invalid_config` JSON errors.
- Added CLI and installed release smoke coverage for trimmed task ID matching and duplicate task ID rejection.
- Preserved the local-only boundary: task ID normalization only protects local handoff metadata and still does not create tickets, verify evidence files, run tests, run Gradle/DevEco or submit apps.

## 0.79.0 - 2026-06-02

Release focus: enforce Android validation metadata schema contracts before local readiness gates.

- Required `materials --task-owners` files to declare `schemaVersion = "android-validation-task-owners.v1"` before owner metadata can be merged.
- Required `materials --task-evidence` files to declare `schemaVersion = "android-validation-task-evidence.v1"` before evidence metadata can be merged.
- Added CLI and installed release smoke coverage for missing or wrong owner/evidence schema versions returning stable `invalid_config` JSON errors.
- Preserved the local-only boundary: schema validation only protects local handoff metadata and still does not verify evidence files, run tests, write back files, create tickets or submit apps.

## 0.78.0 - 2026-06-01

Release focus: harden local Android validation metadata so blank strings cannot pass owner/evidence gates.

- Trimmed Android validation task owner and evidence metadata fields when loading local JSON files, so whitespace around real values is normalized before gates and exports.
- Treated blank `owner` / `team` / `reviewer` strings as missing metadata, preventing whitespace-only values from passing `--fail-on-task-owner-gaps`, `--fail-on-task-evidence-gaps` or `--fail-on-task-readiness-gaps`.
- Added CLI and installed release smoke coverage for blank owner/team/reviewer metadata, including owner, evidence and combined readiness gates.
- Preserved the local-only boundary: metadata normalization only affects local handoff facts and still does not verify evidence files, run tests, write back files, create tickets or submit apps.

## 0.77.0 - 2026-06-01

Release focus: make materials handoff bundles expose structured gate status and close a task owner readiness false positive.

- Tightened Android validation task owner readiness so a task is assigned only when both `owner` and `team` are real non-placeholder values; missing `team` now fails `--fail-on-task-owner-gaps` and `--fail-on-task-readiness-gaps`.
- Added `gates.androidValidationTaskOwner`, `gates.androidValidationTaskEvidence` and `gates.androidValidationTaskReadiness` to `materials-bundle.v1`, including enabled/ok state, scopes, failure counts and failed task IDs for local scripts and release reviewers.
- Added CLI and installed release smoke coverage for missing team metadata and structured ready bundle gate manifests.
- Preserved the local-only boundary: the bundle still writes local files only and does not upload reports, create tickets, assign owners, run Gradle/DevEco, handle certificates or submit apps.

## 0.76.0 - 2026-06-01

Release focus: gate Android validation task readiness before manual release review.

- Added `materials --fail-on-task-readiness-gaps`, returning exit code 2 when any current Android validation task lacks both ready owner metadata and closed local evidence metadata.
- Added `androidValidationTaskReadinessGate` and summary gate fields so JSON/Markdown/materials bundle consumers can see missing owner/evidence files, failed task counts, ready task counts and blocked/gap breakdowns.
- Added installed release smoke coverage for missing, partial and fully ready task readiness gates.
- Preserved the local-only boundary: the gate does not run tests, run Gradle/DevEco, handle certificates, write back metadata, create tickets or submit apps.

## 0.75.0 - 2026-06-01

Release focus: export Android validation task readiness status boards for handoff review.

- Added `materials --format android-validation-task-readiness-jsonl|android-validation-task-readiness-csv`, exporting one row per current Android validation task with owner readiness, evidence readiness, blocking reasons and next actions.
- Added stable `android_validation_task_readiness` rows with schema version, task ID, owner/evidence metadata, `readinessState`, `readyForReleaseReview`, source evidence and explicit offline/no-auth/no-writeback boundaries.
- Added the task readiness JSONL/CSV files to `materials --bundle-out <dir>`, generated artifact boundaries, scanner isolation, CLI help, tests, installed release smoke and SDD documents.
- Preserved the local-only boundary: the readiness board does not create tickets, assign people, run tests, run Gradle/DevEco, write back metadata or submit apps.

## 0.74.0 - 2026-06-01

Release focus: export Android validation task owner readiness gaps as handoff tables.

- Added `materials --format android-validation-task-owner-readiness-jsonl|android-validation-task-owner-readiness-csv`, exporting `androidValidationTaskOwnerReadinessItems[]` as one row per assignable owner gap.
- Added stable `android_validation_task_owner_readiness_item` rows with schema version, handoff ID, task ID, owner/team/status/priority metadata, reason/action and explicit offline/no-auth/no-writeback boundaries.
- Added the owner readiness JSONL/CSV files to `materials --bundle-out <dir>`, generated artifact boundaries, scanner isolation, CLI help, tests, installed release smoke and SDD documents.
- Preserved the local-only boundary: the export does not create users, assign real owners, create tickets, write back owners files, run Gradle/DevEco or submit apps.

## 0.73.0 - 2026-06-01

Release focus: export Android validation evidence readiness gaps as handoff tables.

- Added `materials --format android-validation-task-evidence-readiness-jsonl|android-validation-task-evidence-readiness-csv`, exporting `androidValidationTaskEvidenceReadinessItems[]` as one row per QA/validation evidence gap.
- Added stable `android_validation_task_evidence_readiness_item` rows with schema version, handoff ID, task ID, evidence status/result/reviewer/refs, reason/action and explicit offline/no-auth/no-writeback boundaries.
- Added the evidence readiness JSONL/CSV files to `materials --bundle-out <dir>`, generated artifact boundaries, scanner isolation, CLI help, tests, installed release smoke and SDD documents.
- Preserved the local-only boundary: the export does not run tests, create tickets, write back evidence files, run Gradle/DevEco or submit apps.

## 0.72.0 - 2026-06-01

Release focus: close Android validation tasks with local evidence metadata.

- Added `materials --task-evidence-template`, generating a local editable `android-validation-task-evidence-template.json` from current Android validation task IDs.
- Added `materials --task-evidence <evidence.json>` to merge status/result/reviewer/evidenceRefs/notes into `androidValidationTasks[]`, Markdown and Android validation task JSONL/CSV exports.
- Added `androidValidationTaskEvidenceReadinessItems[]` and `--fail-on-task-evidence-gaps`, returning exit code 2 when task evidence is missing, still TODO placeholders, blocked/failed, open or stale.
- Added installed release smoke summary fields, generated artifact boundaries, scanner isolation, CLI help, tests and SDD updates for Android validation task evidence closure.
- Preserved the local-only boundary: no automatic migration, no certificate handling, no DevEco/Gradle execution, no repository writeback, no external ticket creation and no app submission automation.

## 0.71.0 - 2026-06-01

Release focus: make Android validation tasks assignable and gateable for real migration teams.

- Added `materials --task-owners-template`, generating a local editable `android-validation-task-owners-template.json` from current Android validation task IDs.
- Added `materials --task-owners <owners.json>` to merge owner/team/status/priority/notes into `androidValidationTasks[]`, JSONL/CSV task exports, Markdown, bundle JSON and owner coverage summaries.
- Added `androidValidationTaskOwnerReadinessItems[]` and `--fail-on-task-owner-gaps`, returning exit code 2 when task owners are missing, still TODO placeholders, unassigned or stale.
- Added generated artifact boundaries, scanner isolation, CLI help, tests, installed release smoke and SDD updates for Android validation task owners.
- Preserved the local-only boundary: no account system, no external task creation, no automatic assignment, no repository writeback, no Gradle/DevEco execution and no app submission automation.

## 0.70.0 - 2026-06-01

Release focus: turn Android validation closure gaps into local handoff task tables.

- Added `materials --format android-validation-tasks-jsonl|android-validation-tasks-csv`, exporting `androidValidationTasks[]` as one row per Android/IAP/OAuth/WebView/location/share/push/background/storage/media/device/security validation gap.
- Added stable `android_validation_task` rows with schema version, category, priority, owner role, local evidence, required/present signals, triggering evidence refs, next actions, acceptance criteria, test matrix and explicit offline/no-auth/no-writeback boundaries.
- Added Android validation task counts to `materials --json` and `materials-bundle.v1`, and included Android validation JSONL/CSV files in `materials --bundle-out <dir>`.
- Updated generated artifact boundaries, scanner ignore rules, CLI help, tests, installed release smoke and SDD documents for the new Android validation exports.
- Preserved the local-only boundary: the CLI only derives local handoff tasks from repository evidence and does not create external tickets, assign real owners, run Gradle/DevEco or submit apps.

## 0.69.0 - 2026-06-01

Release focus: package single-project migration materials into a local handoff bundle.

- Added `materials <projectPath> --bundle-out <dir>`, writing `harmonyos-materials.json`, `harmonyos-materials.md`, RN task JSONL/CSV exports and `materials-bundle-manifest.json` together.
- Added a `materials-bundle.v1` manifest with file inventory, key material counts, React Native task counts and explicit offline/no-auth/no-writeback boundaries.
- Updated generated artifact boundaries, scanner ignore rules, CLI help, tests, installed release smoke and SDD documents for the new materials bundle.
- Preserved the local-only boundary: the bundle only writes local handoff files and does not upload reports, create tickets, assign owners, run Metro/Gradle/Xcode/DevEco or submit apps.

## 0.68.0 - 2026-06-01

Release focus: make React Native migration tasks exportable as local handoff tables for scripts and spreadsheets.

- Added `materials --format react-native-tasks-jsonl|react-native-tasks-csv`, exporting `reactNativeModules.migrationTasks[]` as one row per RN bridge migration task.
- Added stable task export rows with schema version, local evidence, native evidence counts, owner role, priority/status, next actions, acceptance criteria, test matrix and explicit offline/no-auth/no-writeback boundaries.
- Updated CLI help, generated artifact boundaries, scanner isolation, tests, installed release smoke and SDD documents for the new materials export formats.
- Preserved the local-only boundary: the CLI does not create external tickets, does not assign real owners, does not write back to repositories, does not run Metro/Gradle/Xcode/DevEco and does not generate HarmonyOS RN modules.

## 0.67.0 - 2026-06-01

Release focus: turn React Native JS-to-native mappings into handoff-ready migration tasks for owners, QA and HarmonyOS implementation planning.

- Added `reactNativeModules.migrationTasks[]` to `materials --json`, deriving stable task IDs, priority, owner role, status, evidence, next actions, acceptance criteria and test matrix from `scan.reactNative.bridgeMappings[]`.
- Added materials summary counts for React Native migration tasks, gap tasks and ready-for-HarmonyOS mapping tasks.
- Updated `profile` React Native facts with migration task counts so project shape output shows how much RN bridge work is ready versus blocked on native evidence.
- Expanded tests and installed release smoke to verify method, event and component tasks from the packaged React Native sample.
- Preserved the local-only boundary: the CLI only derives local handoff tasks from source evidence, does not create external tickets, does not write back to repositories, does not run Metro/Gradle/Xcode/DevEco and does not generate HarmonyOS RN modules.

## 0.66.0 - 2026-06-01

Release focus: turn React Native bridge inventories into JS-to-native migration mappings that show what is matched and what still lacks local native evidence.

- Added `scan.reactNative.bridgeMappings[]`, mapping JS bridge methods, event listeners and native component render sites to local Android/iOS native export evidence when present.
- Added mapping statuses for matched native methods, missing native method exports, missing native event exports and missing native component exports, with review actions for each gap.
- Updated `materials`, `profile` and `react_native.native_bridge_inventory` evidence so migration owners can see method mappings, event/component gaps and target platforms in one place.
- Added installed release-smoke coverage for packaged React Native bridge mappings and materials mapping-gap summaries.
- Preserved the local-only boundary: the CLI reads local source/config files only, does not run Metro, Gradle, Xcode, DevEco, RN codegen, generate HarmonyOS RN modules or submit apps.

## 0.65.0 - 2026-06-01

Release focus: deepen React Native bridge inventory from coarse signals into method, event, component and native export evidence that migration owners can act on.

- Added React Native JS bridge detail extraction for `NativeModules` method calls, `NativeEventEmitter.addListener` event names and native component render sites.
- Added Android `@ReactMethod` and iOS `RCT_EXPORT_METHOD` export detection as `native_method` facts with `moduleName`, `methodName` and `exportKind`.
- Updated `react_native.native_bridge_inventory`, `materials`, `profile`, tests and installed release smoke so representative evidence preserves JS method, event, component and native export details.
- Preserved the local-only boundary: the CLI reads local source/config files only, does not run Metro, Gradle, Xcode, DevEco, RN codegen, generate HarmonyOS RN modules or submit apps.

## 0.64.0 - 2026-06-01

Release focus: deepen ArkTS source scanning where local code already shows microphone or audio capture usage.

- Added ArkTS microphone/audio capture API classification for local source scans.
- Extended `arkts.permission_mapping_gap` to flag missing `ohos.permission.MICROPHONE` when local ArkTS audio capture usage is present.
- Updated runnable examples, tests, SDD docs and roadmap metadata for the microphone permission-mapping slice.
- Preserved the local-only boundary: the CLI reads local source/config files only, does not request microphone permission, record audio, compile ArkTS, run DevEco or submit apps.

## 0.63.0 - 2026-06-01

Release focus: catch local DevEco/Hvigor build logs that fail after compilation, when the handoff artifact itself is not produced.

- Added `artifact_packaging` classification for existing DevEco/Hvigor build logs, covering HAP/HAR/HSP packaging or build-output generation failures.
- Updated materials output, regression tests and installed release smoke so packaging failures produce local review actions for generated artifacts and CI handoff paths.
- Preserved the local-only boundary: the CLI still reads existing logs only, does not run DevEco/Hvigor, does not sign packages, does not create build artifacts and does not submit apps.

## 0.62.0 - 2026-06-01

Release focus: deepen local DevEco/Hvigor build-log intake without turning the CLI into a build runner.

- Added `compile_syntax` classification for existing DevEco/Hvigor build logs, covering ArkTS/TypeScript/JavaScript compile or syntax failures with file/line evidence from local logs.
- Updated materials output and regression tests so build-log issues include compile actions alongside task, module, resource, signing, dependency and SDK/toolchain failures.
- Preserved the local-only boundary: the CLI still does not launch DevEco Studio, execute Hvigor, compile ArkTS, upload logs, infer a unique root cause or submit apps.

## 0.61.0 - 2026-06-01

Release focus: make owner workload handoff rows independently exportable.

- Added `portfolio --format owner-workload-jsonl|owner-workload-csv`, exporting `ownerWorkload[]` as one row per owner/unassigned workload bucket for local scripts and spreadsheets; JSONL keeps structured status/priority counts while CSV flattens them as stable `key:value` cells.
- Added `portfolio-owner-workload.jsonl` and `portfolio-owner-workload.csv` to `portfolio --bundle-out <dir>` so the local handoff directory now carries project rows, owner workload rows, owner readiness task rows and the manifest together.
- Updated generated artifact boundaries, scanner ignore rules, CLI help, release smoke, tests and SDD while preserving the local-only boundary: no hosted dashboard, no account system, no owners writeback, no external task creation, no DevEco execution and no app submission automation.

## 0.60.0 - 2026-06-01

Release focus: package portfolio handoff outputs into a single local bundle.

- Added `portfolio --bundle-out <dir>`, writing `portfolio.json`, `portfolio.md`, project JSONL/CSV, owner-readiness JSONL/CSV, and `portfolio-bundle-manifest.json` in one local handoff directory.
- Added a `portfolio-bundle.v1` manifest with bundle file inventory, risk gate summary, owner readiness gate summary, handoff counts, and explicit offline/no-auth/no-writeback boundaries.
- Updated generated artifact boundaries, scanner ignore rules, CLI help, release smoke, tests and SDD while preserving the local-only boundary: no upload, no owners writeback, no account system, no hosted dashboard, no external task creation, no DevEco execution and no app submission automation.

## 0.59.0 - 2026-06-01

Release focus: make owner readiness exports deduplicable across repeated local handoffs.

- Added stable `handoffId` values to every `ownerReadinessItems[]` entry, using `owner-readiness:<type>:<projectId>` so local spreadsheets and task import scripts can deduplicate repeated exports.
- Propagated `handoffId` into owner-readiness JSONL/CSV, portfolio Markdown, and project-level JSONL/CSV `ownerReadinessId` fields.
- Updated release smoke, tests and SDD while preserving the local-only boundary: no task-system writeback, no account system, no hosted dashboard, no upload and no automatic owner assignment.

## 0.58.0 - 2026-06-01

Release focus: export owner readiness handoff gaps as first-class task rows.

- Added `portfolio --format owner-readiness-jsonl|owner-readiness-csv`, exporting `ownerReadinessItems[]` directly for spreadsheets, scripts and local task handoff.
- Kept project-level `jsonl|csv` exports separate while ensuring stale owner mappings, which have no current project row, are still exportable through owner readiness formats.
- Updated generated artifact boundaries, scanner ignore rules, CLI help, release smoke, tests and SDD while preserving the local-only boundary: no account system, no writeback, no hosted dashboard, no upload and no automatic owner assignment.

## 0.57.0 - 2026-06-01

Release focus: turn owner readiness failures into an actionable local handoff list.

- Added `ownerReadinessItems[]` to `portfolio` reports, covering missing owners files, unassigned current projects, TODO placeholder owners and stale owner mappings with risk context, suggested priority, reason and next action.
- Extended portfolio Markdown plus JSONL/CSV project exports with owner readiness state so failed handoffs can be triaged in local docs, spreadsheets or scripts.
- Updated CLI tests, installed release smoke and SDD while preserving the local-only boundary: no account system, no writeback, no hosted dashboard, no upload and no automatic owner assignment.

## 0.56.0 - 2026-06-01

Release focus: turn owner assignment gaps into an explicit handoff gate.

- Added `portfolio --fail-on-owner-gaps`, producing `ownerGate` and exit code 2 when the owners file is missing or current histories contain unassigned projects, TODO placeholders or stale owner mappings.
- Kept the existing risk `gate` separate from owner readiness, so teams can distinguish latest-risk failures from assignment/handoff failures.
- Updated CLI help, manifest usage, tests, installed release smoke and SDD while preserving the local-only boundary: no account system, no writeback, no hosted dashboard, no upload and no automatic owner assignment.

## 0.55.0 - 2026-06-01

Release focus: prevent generated owners templates from inflating real ownership coverage.

- Treated `TODO_*` owner/team values from `portfolio --owners-template` as placeholders, exposing `ownership.assignmentReady`, `ownership.placeholder`, `placeholderFields[]`, `summary.ownerCoverage.placeholderProjectCount` and `placeholderProjectIds[]`.
- Changed owner coverage and owner workload semantics so placeholder or ownerless project metadata stays in the unassigned bucket until a real owner is supplied.
- Updated CLI tests, installed release smoke and SDD while preserving the local-only boundary: no account system, no writeback, no hosted dashboard, no upload and no automatic owner assignment.

## 0.54.0 - 2026-06-01

Release focus: make local owner mappings auditable when portfolio project IDs drift.

- Added stale owner mapping detection to `portfolio --owners`, exposing `summary.ownerCoverage.staleProjectCount` and `staleProjectIds[]` when an owners file contains project IDs that no longer exist in the current histories directory.
- Rendered stale owner mappings in portfolio Markdown and validated the behavior in CLI tests plus installed release smoke.
- Updated SDD, README, roadmap metadata, checklist and backlog while preserving the local-only boundary: no account system, no writeback, no hosted dashboard, no upload and no automatic owner assignment.

## 0.53.0 - 2026-06-01

Release focus: close the owners template artifact boundary used by real portfolio workflows.

- Added `portfolio-owners-template.json` to generated-artifact boundaries so the README/release-smoke owners template filename cannot pollute scans, package boundary checks or release root cleanliness checks.
- Extended scanner isolation tests and verify tests to cover both `portfolio-owners.json` and `portfolio-owners-template.json`.
- Updated SDD, README, roadmap metadata, checklist and backlog while preserving the local-only boundary: no accounts, no hosted dashboard, no upload, no automatic owner assignment and no DevEco execution.

## 0.52.0 - 2026-06-01

Release focus: reduce manual owner mapping friction for local portfolio triage.

- Added `portfolio <historiesDir> --owners-template` to generate a valid editable `portfolio-owners.json` template directly from existing `history --json` outputs, including project IDs, suggested status/priority and risk notes.
- Added `portfolio-owners.json` to generated-artifact boundaries so generated owner templates do not pollute scans, package boundaries or release root checks.
- Updated CLI help, manifest usage, tests, release smoke and SDD while preserving the local-only boundary: no accounts, no hosted dashboard, no upload, no writeback and no automatic role assignment.

## 0.51.0 - 2026-06-01

Release focus: make local portfolio ownership data actionable for team triage.

- Added `ownerWorkload[]` to `portfolio --owners --json`, grouping assigned and unassigned projects by owner with project counts, latest-new risk totals, regression project counts, highest severities, status/priority distributions and project IDs.
- Added owner workload rendering to portfolio Markdown plus CLI tests and installed release-smoke assertions for the new team triage summary.
- Updated SDD, README, roadmap metadata and backlog while preserving the local-only boundary: no hosted dashboard, no accounts, no roles, no shared workspace, no project upload and no writeback to owners files.

## 0.50.0 - 2026-06-01

Release focus: add a single aggregate release gate for handoff and publishing readiness.

- Added `npm run release:check` to run syntax checks, tests, source registry verification, source coverage gate, pack dry-run and installed release smoke in one command.
- Exposed the aggregate gate through `manifest --json`, `doctor --json`, `roadmap --json` and release-smoke assertions so release gate drift is visible after package installation.
- Updated SDD, README, roadmap metadata, checklist and backlog while preserving the local-only boundary: no npm publishing claim, no DevEco execution, no project upload, no automatic HarmonyOS conversion and no app submission automation.

## 0.49.0 - 2026-06-01

Release focus: make package boundary and release-gate drift visible in installed health checks.

- Added installed `doctor --json` checks for `package.files_boundary` and `release.gates_defined`, so missing package file declarations, forbidden local artifact entries, missing release scripts and missing required gate commands fail the health contract.
- Added release-smoke summary assertions for package files boundary and release gate definitions from the installed CLI.
- Updated SDD, README, roadmap metadata, checklist and backlog while preserving the local-only boundary: no publishing claim, no hosted dashboard, no DevEco execution, no project upload and no app submission automation.

## 0.48.0 - 2026-06-01

Release focus: make release metadata drift visible in installed health checks.

- Added installed `doctor --json` checks for `release.changelog_version` and `sdd.documents`, so package version drift, missing CHANGELOG entries, missing SDD files and empty SDD files fail the local health contract.
- Added release-smoke summary assertions for CHANGELOG version alignment and packaged SDD document coverage.
- Updated SDD, README, roadmap metadata, checklist and backlog while preserving the local-only boundary: no publishing claim, no DevEco execution, no cloud service, no project upload and no app submission automation.

## 0.47.0 - 2026-06-01

Release focus: harden CLI output pipes and prevent EPIPE stack traces in CI/script consumers.

- Added stdout/stderr broken-pipe handling so `EPIPE`, `ECONNRESET` and `ERR_STREAM_DESTROYED` from closed output consumers exit cleanly without leaking Node.js stacks.
- Added CLI regression coverage and installed-package release smoke for closed stdout pipes using real `scan --json` output.
- Updated SDD, README, roadmap metadata and backlog while preserving the local-only boundary: no project upload, no cloud service, no DevEco execution, no HarmonyOS conversion and no app submission claim.

## 0.46.0 - 2026-06-01

Release focus: make Android notification/push resilience-closure evidence auditable.

- Tightened `android.notification_push_validation_evidence` from a single delivery signal check to a combination gate requiring one delivery signal, one resilience/governance signal and target-device notification/push matrix evidence.
- Added notification/push resilience signals for notification permission state handling, token lifecycle binding, message dedup/idempotency, offline retry/compensation, click payload validation and target-device notification/push matrix records.
- Added Firebase Cloud Messaging official evidence and Android developer community feedback sources for notification/push rules, then updated SDD, roadmap metadata, release smoke and CLI tests while preserving the local-only boundary: no push sending, no cloud registration, no token export, no device probing and no HarmonyOS push code generation.

## 0.45.0 - 2026-06-01

Release focus: make Android share/Intent closure evidence auditable.

- Added `android.share_intent_validation_evidence` for Android ACTION_SEND/ACTION_SEND_MULTIPLE, Sharesheet, EXTRA_STREAM, FileProvider, URI-grant or inbound share-target signals where local source lacks visible no-target fallback, share result/cancel handling, inbound payload parsing, URI grant lifecycle, MIME/size validation, multi-attachment handling or target-device share matrix evidence.
- Added `shareIntentValidationSignals[]`, `shareIntentValidationIssues[]` and materials `androidShareIntents[].validationReview`.
- Updated SDD, roadmap metadata, release smoke and CLI tests while preserving the local-only boundary: no share execution, no receiver probing, no file opening, no upload, no target-app probing and no HarmonyOS share code generation.

## 0.44.0 - 2026-06-01

Release focus: make Android background-task scheduling closure evidence auditable.

- Added `android.background_task_validation_evidence` for Android WorkManager, AlarmManager, JobScheduler, foreground-service, boot-reschedule, exact-alarm or battery/doze scheduling signals where local source lacks visible retry/result handling, idempotent unique work, constraint fallback, exact-alarm denial fallback, alarm cancellation, boot reschedule closure, foreground-service notification lifecycle, battery/doze policy evidence or target-device background-task matrix evidence.
- Added `backgroundTaskValidationSignals[]`, `backgroundTaskValidationIssues[]` and materials `androidBackgroundTaskSignals[].validationReview`.
- Updated SDD, roadmap metadata and CLI tests while preserving the local-only boundary: no WorkManager execution, no alarm scheduling, no JobScheduler invocation, no boot broadcast triggering, no battery optimization probing, no notification posting and no HarmonyOS background-task code generation.

## 0.43.0 - 2026-06-01

Release focus: make Android location migration closure evidence auditable.

- Added `android.location_validation_evidence` for Android precise/coarse/background location, foreground location services, Fused Location, LocationManager or geofencing signals where local source lacks visible permission denial handling, precision fallback, provider/GMS fallback, location result/error handling, update lifecycle cleanup, geofence transition/error handling, battery/frequency governance or target-device location matrix evidence.
- Added `locationValidationSignals[]`, `locationValidationIssues[]` and materials `androidLocationSignals[].validationReview`.
- Updated SDD, roadmap metadata and CLI tests while preserving the local-only boundary: no device location request, no map SDK execution, no permission prompt, no GMS/HMS probing, no geofence registration and no HarmonyOS location code generation.

## 0.42.0 - 2026-05-31

Release focus: make Android biometric authentication, Keystore and encrypted storage closure evidence auditable.

- Added `android.security_auth_validation_evidence` for Android biometric, Keystore, encrypted storage, Tink or crypto primitive signals where local source lacks visible authentication callback handling, authenticator fallback, key lifecycle, key invalidation recovery, encrypted storage lifecycle, crypto test-vector evidence, secure storage error recovery or target-device security matrix evidence.
- Added `securityAuthValidationSignals[]`, `securityAuthValidationIssues[]` and materials `androidSecuritySignals[].validationReview`.
- Updated SDD, roadmap metadata and CLI tests while preserving the local-only boundary: no biometric prompt execution, no token reading, no key export, no decryption, no hardware-attestation claim and no app submission.

## 0.41.0 - 2026-05-31

Release focus: make Android Bluetooth/BLE/NFC/barcode device-capability closure evidence auditable.

- Added `android.device_capability_validation_evidence` for Android Bluetooth/BLE/NFC/barcode permissions, hardware features, source calls or SDK dependencies where local source lacks visible permission denial handling, no-hardware fallback, BLE scan callback failure handling, GATT lifecycle handling, NFC Tag error recovery, barcode result/error handling or external device matrix evidence.
- Added `deviceCapabilityValidationSignals[]`, `deviceCapabilityValidationIssues[]` and materials `androidDeviceCapabilitySignals[].validationReview`.
- Updated SDD, roadmap metadata and CLI tests while preserving the local-only boundary: no hardware probing, no camera opening, no permission prompt, no peripheral connection, no NFC Tag read and no app submission.

## 0.40.0 - 2026-05-31

Release focus: make Android camera/gallery/media picker closure evidence auditable.

- Added `android.media_picker_validation_evidence` for Android camera permissions, media permissions, Photo Picker, camera intents, CameraX, MediaStore, EXIF or media dependencies where local source lacks visible ActivityResult callback, capture output URI, CameraX lifecycle/error handling, media URI processing, EXIF privacy handling, MIME/size validation or cancel/error recovery evidence.
- Added `mediaPickerValidationSignals[]`, `mediaPickerValidationIssues[]` and materials `androidMediaSignals[].validationReview`.
- Updated SDD, roadmap metadata and CLI tests while preserving the local-only boundary: no camera opening, no gallery reading, no permission prompt, no media upload, no EXIF extraction and no app submission.

## 0.39.0 - 2026-05-31

Release focus: make Android storage/file access closure evidence auditable.

- Added `android.storage_file_validation_evidence` for Android storage permissions, Provider URI sharing or file/media dependencies where local source lacks visible Content URI stream handling, scoped destination, URI permission lifecycle, MIME/size validation, import/export error recovery or MediaStore write lifecycle evidence.
- Added `storageFileValidationSignals[]`, `storageFileValidationIssues[]` and materials `androidStorageSignals[].validationReview`.
- Updated SDD, roadmap metadata and CLI tests while preserving the local-only boundary: no file opening, no media reading, no permission prompt, no upload/download execution, no privacy/legal verdict and no app submission.

## 0.38.0 - 2026-05-31

Release focus: make Android Deep Link/App Links callback closure evidence auditable.

- Added `android.deep_link_validation_evidence` for Android Deep Link/App Links entries where local source lacks visible Intent URI handling plus route, parameter, allowlist, OAuth/payment callback, fallback or domain-verification evidence.
- Added `deepLinkValidationSignals[]`, `deepLinkValidationIssues[]` and materials `androidDeepLinks[].validationReview`.
- Updated SDD, roadmap metadata and CLI tests while preserving the local-only boundary: no deep-link execution, no domain access, no Digital Asset Links verification, no OAuth/payment callback execution, no token reading, no route-correctness verdict and no app submission.

## 0.37.0 - 2026-05-31

Release focus: make Android WebView/JSBridge migration closure evidence auditable.

- Added `android.webview_validation_evidence` for Android WebView/JSBridge, navigation, file upload, download, cookie/session or mixed-content signals where local source lacks visible navigation allowlist, bridge validation, file chooser callback, download handling, cookie/session handling or WebView hardening evidence.
- Added `webViewValidationSignals[]`, `webViewValidationIssues[]` and materials `androidWebViewSignals[].validationReview`.
- Updated SDD, roadmap metadata and CLI tests while preserving the local-only boundary: no WebView execution, no network navigation, no JavaScript invocation, no file upload/download, no cookie/token reading, no security verdict and no app submission.

## 0.36.0 - 2026-05-31

Release focus: make Android notification/push delivery-closure evidence auditable.

- Added `android.notification_push_validation_evidence` for Android notification permissions, push components or push SDK dependencies where local source lacks visible push token, token upload, message receipt, notification channel, display or click-routing evidence.
- Added `notificationPushValidationSignals[]`, `notificationPushValidationIssues[]` and materials `androidNotificationSignals[].validationReview`.
- Updated SDD, roadmap metadata and CLI tests while preserving the local-only boundary: no push sending, no vendor-cloud registration, no token/key export, no device permission probing, no delivery-rate claim and no app submission.

## 0.35.0 - 2026-05-31

Release focus: make Android account/OAuth migration closure evidence auditable.

- Added `identity.account_auth_validation_evidence` for Android account/OAuth dependencies or callback links where local source lacks visible token/session, backend verification, sign-out or revoke evidence.
- Added `accountAuthValidationSignals[]`, `accountAuthValidationIssues[]` and materials `accountAuthChecklist[].validationReview`.
- Updated SDD, roadmap metadata and CLI tests while preserving the local-only boundary: no login execution, no OAuth token request, no token/key export, no backend probing, no account integration claim and no app submission.

## 0.34.0 - 2026-05-31

Release focus: make Android BillingClient/IAP purchase-closure evidence auditable.

- Added `commercial.iap_validation_evidence` for Android Google Play Billing dependencies where local source lacks purchase finalization or validation signals such as acknowledge, consume, purchase token or server verification.
- Added `iapValidationSignals[]`, `iapValidationIssues[]` and materials `commercialChecklist[].validationReview`.
- Updated SDD, roadmap metadata and CLI tests while preserving the local-only boundary: no payment execution, no sandbox purchase, no token reading, no backend probing, no legal verdict and no app submission.

## 0.33.0 - 2026-05-31

Release focus: catch duplicated SDK disclosure table rows for the same local SDK evidence.

- Added `submission.sdk_disclosure_table_duplicate_row` for the same SDK appearing in multiple structured disclosure rows with the same purpose, data type and sharing values.
- Added `sdkDisclosureTableDuplicateRowIssues[]` and materials `sdkDisclosureReview.tableDuplicateRowIssues[]` / `sdkDisclosureTableDuplicateRowIssueCount`.
- Updated SDD, roadmap metadata and CLI tests while preserving the local-only boundary: no row merging, no privacy policy generation, no legal compliance verdict, no material upload and no app submission.

## 0.32.0 - 2026-05-31

Release focus: cross-check SDK disclosure table provider columns against local dependency evidence.

- Added `submission.sdk_disclosure_table_vendor_mismatch` for SDK disclosure table rows whose existing Provider/Vendor column does not match the locally matched disclosure-required dependency or SDK matrix aliases.
- Added `sdkDisclosureTableVendorMismatchIssues[]` and materials `sdkDisclosureReview.tableVendorMismatchIssues[]` / `sdkDisclosureTableVendorMismatchIssueCount`.
- Updated SDD, roadmap metadata and CLI tests while preserving the local-only boundary: no required vendor column, no online company verification, no privacy policy generation, no material upload and no app submission.

## 0.31.0 - 2026-05-31

Release focus: catch copy-pasted SDK disclosure table rows that look filled but are not independently reviewable.

- Added `submission.sdk_disclosure_table_copy_paste` for different SDK rows matched to different local disclosure-required dependencies but sharing the same purpose, data type and sharing values.
- Added `sdkDisclosureTableCopyPasteIssues[]` and materials `sdkDisclosureReview.tableCopyPasteIssues[]` / `sdkDisclosureTableCopyPasteIssueCount`.
- Updated SDD, roadmap metadata and CLI tests while preserving the local-only boundary: no privacy policy generation, no legal compliance verdict, no material upload and no app submission.

## 0.30.0 - 2026-05-31

Release focus: make non-empty SDK disclosure table cells reviewable instead of accepting vague placeholders.

- Added `submission.sdk_disclosure_table_vague_cell` for SDK disclosure table cells that are non-empty but still not auditable, such as `necessary information`, `related data`, `see privacy policy`, `N/A`, `-`, `必要信息` or `见隐私政策`.
- Added `sdkDisclosureTableVagueCellIssues[]` and materials `sdkDisclosureReview.tableVagueCellIssues[]` / `sdkDisclosureTableVagueCellIssueCount`.
- Updated SDD, roadmap metadata and CLI tests while preserving the local-only boundary: no privacy policy generation, no legal compliance verdict, no material upload and no app submission.

## 0.29.0 - 2026-05-31

Release focus: make SDK disclosure table row-to-dependency binding auditable.

- Added `submission.sdk_disclosure_table_ambiguous` for SDK table rows that match multiple local disclosure-required dependencies, such as a single row mixing Alipay and JPush.
- Added `sdkDisclosureTableAmbiguityIssues[]` and materials `sdkDisclosureReview.tableAmbiguityIssues[]` / `sdkDisclosureTableAmbiguityIssueCount`.
- Updated SDD, roadmap metadata and CLI tests while preserving the local-only boundary: no automatic table splitting, no privacy policy generation, no material upload and no legal compliance verdict.

## 0.28.0 - 2026-05-31

Release focus: cross-check structured SDK disclosure table topics against local engineering evidence and dependency matrix requirements.

- Added `submission.sdk_disclosure_table_topic_mismatch` for SDK table rows whose purpose/data topics are not backed by local engineering evidence, or whose matched dependency requires topics missing from the row.
- Added `sdkDisclosureTableTopicIssues[]` and materials `sdkDisclosureReview.tableTopicIssues[]` / `sdkDisclosureTableTopicIssueCount`.
- Updated SDD and CLI tests while preserving the local-only boundary: no automatic compliance verdict, no privacy policy generation, no material upload, no key/certificate access and no app submission.

## 0.27.0 - 2026-05-31

Release focus: cross-check structured SDK disclosure tables against scanned project dependencies.

- Added `submission.sdk_disclosure_table_dependency_mismatch` for SDK tables that omit a scanned disclosure-required dependency or contain SDK rows not matched by local dependency evidence.
- Added `sdkDisclosureTableDependencyIssues[]` and materials `sdkDisclosureReview.tableDependencyIssues[]` / `sdkDisclosureTableDependencyIssueCount`.
- Updated SDD and CLI tests while preserving the local-only boundary: no claim that an SDK is absent, no material deletion, no upload, no legal verdict and no app submission.

## 0.26.0 - 2026-05-31

Release focus: catch inconsistent SDK disclosure table rows across local privacy materials.

- Added `submission.sdk_disclosure_table_conflict` for the same SDK appearing in multiple SDK table rows with conflicting non-empty purpose, data type, or sharing values.
- Added `sdkDisclosureTableConflictIssues[]` and materials `sdkDisclosureReview.tableConflictIssues[]` / `sdkDisclosureTableConflictIssueCount`.
- Updated SDD and CLI tests while preserving the local-only boundary: no legal verdict, no material merge, no privacy policy generation, no upload and no app submission.

## 0.25.0 - 2026-05-31

Release focus: make complete SDK disclosure table headers auditable by checking row-level required cells.

- Added `submission.sdk_disclosure_table_cell_incomplete` for SDK disclosure table rows whose key cells are blank even though the columns exist.
- Added `sdkDisclosureTableCellIssues[]`, row-level `emptyRequiredCells[]`, and materials `sdkDisclosureReview.tableCellIssues[]` / `sdkDisclosureTableCellIssueCount`.
- Updated SDD and CLI tests while preserving the local-only boundary: no privacy policy generation, no material upload, no legal compliance verdict and no app submission.

## 0.24.0 - 2026-05-31

Release focus: make structured SDK disclosure tables reviewable by checking whether key columns are present.

- Added `submission.sdk_disclosure_table_incomplete` for SDK disclosure tables that omit purpose, data type, or sharing columns.
- Added `sdkDisclosureTableIssues[]`, row-level `presentColumns[]`/`missingColumns[]`, and materials `sdkDisclosureReview.tableIssues[]`.
- Updated SDD and tests while preserving the local-only boundary: no privacy policy generation, no material upload, no legal compliance verdict and no app submission.

## 0.23.0 - 2026-05-31

Release focus: turn SDK disclosure tables in privacy materials into structured evidence instead of treating them as plain text lines.

- Added `submissionMaterials.sdkDisclosureRows[]` for Markdown/HTML SDK disclosure tables, including headers, cells, column mapping, row text and line evidence.
- Added `tableEvidence[]` and `binding = sdk_disclosure_table_row` so SDK topic coverage can be traced to the exact SDK list row.
- Updated SDD and tests while preserving the local-only boundary: no privacy policy generation, no material upload, no legal compliance verdict and no app submission.

## 0.22.0 - 2026-05-31

Release focus: make SDK disclosure topic coverage bound to the SDK disclosure item instead of accepting unrelated document-wide keywords.

- Tightened `submission.sdk_disclosure_topic_incomplete` so required SDK topics count as covered only when they appear near the matched SDK name, in the same local paragraph/table context.
- Added `topicBinding`, `unboundTopics[]` and `unboundTopicEvidence[]` to scan/materials output so teams can see when payment/order/refund text exists elsewhere but is not tied to the SDK item.
- Updated SDD and tests while preserving the local-only boundary: no legal compliance verdict, no privacy policy generation, no material upload and no app submission.

## 0.21.0 - 2026-05-31

Release focus: harden SDK privacy material review from "the SDK is named" into "the named SDK also has its required purpose and data topics covered."

- Added `submission.sdk_disclosure_topic_incomplete` to detect privacy materials that name a required SDK but omit matrix-derived purpose/data topics such as payment, order, refund or transaction context.
- Added scanner and materials fields for `requiredTopics[]`, `coveredTopics[]`, `missingTopics[]`, `topicStatus` and `topicMissing[]` so teams can repair SDK disclosure quality without hand-filled questionnaires.
- Updated SDD and tests while preserving the local-only boundary: no legal compliance verdict, no privacy policy generation, no material upload and no app submission.

## 0.20.0 - 2026-05-31

Release focus: make privacy material review stricter by checking whether third-party SDK disclosures name the actual dependency or vendor instead of accepting generic "third-party SDK" text.

- Added `submission.sdk_disclosure_incomplete` to detect existing privacy materials that do not name required SDK dependencies or vendors.
- Added scanner facts and materials `sdkDisclosureReview` so teams can see required SDK disclosures, matched privacy material evidence and missing disclosure actions.
- Updated SDD and tests while preserving the local-only boundary: no material upload, no legal compliance verdict, no app submission and no user-filled SDK questionnaire.

## 0.19.0 - 2026-05-31

Release focus: harden HarmonyOS permission usage-scene metadata by validating `usedScene.when` values instead of treating any non-empty string as acceptable.

- Added `permission.used_scene_when_invalid` to detect `requestPermissions.usedScene.when` values outside `inuse` / `always`.
- Added scanner facts and materials actions for invalid `usedScene.when` values so permission materials expose the exact local config value to repair.
- Updated SDD and tests while preserving the local-only boundary: no DevEco launch, no Ability execution, no permission prompt automation and no app submission.

## 0.18.0 - 2026-05-31

Release focus: harden HarmonyOS permission metadata from "field exists" checks into auditable `usedScene.abilities` consistency checks.

- Added `permission.used_scene_ability_mismatch` to detect `requestPermissions.usedScene.abilities` entries that do not match any `module.abilities[*].name`.
- Added scanner facts for declared Ability names and unresolved usedScene Ability references, and surfaced the mismatch in permission materials actions.
- Updated SDD, tests and source coverage while preserving the local-only boundary: no DevEco launch, no permission prompt automation, no app submission and no runtime Ability execution.

## 0.17.0 - 2026-05-31

Release focus: turn Android biometric authentication, Keystore and encrypted local storage usage into a source-backed migration inventory instead of hiding it inside account-auth or generic SDK noise.

- Added `android.security_auth_storage_migration` to detect Android `USE_BIOMETRIC` / `USE_FINGERPRINT`, BiometricPrompt, BiometricManager, legacy FingerprintManager, AndroidKeyStore, KeyGenParameterSpec, user-auth-bound keys, EncryptedSharedPreferences, JCA crypto primitives, Tink and security/auth dependencies.
- Added materials `androidSecuritySignals[]` and profile security facts so teams can review biometric prompt flows, device-credential fallback, key aliases, key invalidation, encrypted token storage, crypto algorithm compatibility, SDK replacement and real-device validation paths from real project files.
- Updated SDD, source registry, SDK matrix, tests and release smoke while preserving the local-only boundary: no biometric prompt execution, no token reading, no key export, no decryption, no hardware attestation claim and no automatic HarmonyOS security code generation.

## 0.16.0 - 2026-05-31

Release focus: turn Android Bluetooth, BLE, NFC and barcode scanning usage into a source-backed device-capability migration inventory instead of leaving it as a broad `蓝牙/NFC` keyword.

- Added `android.device_capability_migration` to detect Android Bluetooth/NFC permissions, BLE/NFC hardware features, BluetoothAdapter, BluetoothLeScanner, BluetoothGatt, BluetoothSocket, NfcAdapter, NFC tag technologies, ML Kit BarcodeScanning, ZXing and BLE/barcode dependencies.
- Added materials `androidDeviceCapabilitySignals[]` and profile device-capability facts so teams can review nearby-device permissions, hardware requirements, BLE scan/GATT, NFC Tag dispatch, barcode camera runtime, SDK replacement and external device validation paths from real project files.
- Updated SDD, source registry, SDK matrix, tests and release smoke while preserving the local-only boundary: no Bluetooth/NFC hardware probing, no camera launch, no permission prompt automation, no external-device connection attempt and no automatic HarmonyOS device API code generation.

## 0.15.0 - 2026-05-31

- Added Android background task scheduling migration scanning with `scan.androidBackgroundTaskSignals[]`, covering WorkManager, periodic/unique work, constraints, expedited work, AlarmManager exact alarms, JobScheduler/JobService, boot reschedule receivers, foreground services, wake locks and battery optimization exemptions.
- Added `android.background_task_migration`, backed by Android background work, WorkManager, AlarmManager, JobScheduler, HarmonyOS Background Tasks Kit, release/testing constraints, SDK matrix evidence and field-feedback sources.
- Added materials `androidBackgroundTaskSignals[]`, profile background-task facts, AndroidX WorkManager SDK matrix classification, release smoke checks and Android native sample coverage while preserving the local-only boundary: no background task execution, no alarm scheduling, no boot receiver triggering, no battery optimization probing and no automatic HarmonyOS conversion.

## 0.14.0 - 2026-05-31

Release focus: turn Android native camera, gallery and media picker usage into a source-backed migration inventory instead of leaving it as a broad `media` keyword or file-permission hint.

- Added `android.media_picker_migration` to detect Android Camera permission, READ_MEDIA/selected-media permissions, Photo Picker/ActivityResult contracts, ACTION_PICK/GET_CONTENT/OPEN_DOCUMENT, system camera intents, CameraX, MediaStore, EXIF metadata and media dependencies.
- Added materials `androidMediaSignals[]` and profile media facts so teams can review camera/gallery permissions, picker flows, URI/file output, metadata privacy, SDK replacement and real-device validation paths from real project files.
- Updated SDD, source registry, SDK matrix, tests and release smoke while preserving the local-only boundary: no camera launch, no photo/media access, no permission prompt automation and no HarmonyOS camera or picker code generation.

## 0.13.0 - 2026-05-31

Release focus: turn Android native location usage into a source-backed migration inventory instead of relying only on permissions, Gradle dependencies, or broad `location` keywords.

- Added `android.location_migration` to detect Android location permissions, foreground location services, fused location client usage, continuous updates, current/last-known location calls, high-accuracy request config, callbacks, platform `LocationManager`, and geofencing.
- Added materials `androidLocationSignals[]` and profile location facts so teams can review background/foreground location, permission/privacy, SDK replacement, battery and real-device validation paths from real project files.
- Updated SDD, source registry, tests and release smoke while preserving the local-only boundary: no device location request, no map SDK execution, no permission prompt automation and no HarmonyOS location code generation.

## 0.12.0 - 2026-05-31

Release focus: turn Android native WebView, JSBridge, file upload and download usage into a source-backed migration inventory instead of hiding it behind a generic WebView keyword.

- Added `android.webview_migration` to detect Android `android.webkit.WebView`, JavaScript enablement, `addJavascriptInterface`, `evaluateJavascript`, navigation callbacks, file chooser, download listener, DOM storage, mixed content, third-party cookies, and file access settings.
- Added materials `androidWebViewSignals[]` and profile WebView facts so teams can review JSBridge, upload/download, navigation, storage/cookie and ArkWeb replacement test paths from real project files.
- Updated SDD, source registry, tests and release smoke while preserving the local-only boundary: no URL loading, no JS execution, no cookie inspection and no automatic ArkWeb code generation.

## 0.11.0 - 2026-05-31

Release focus: harden the local JSON5-like configuration parser so DevEco/HarmonyOS project facts are not lost because real config files contain comments, single-quoted strings, bare keys, or trailing commas.

- Reworked `src/jsonLike.js` to strip comments, trailing commas, and bare keys only outside string literals.
- Preserved string contents such as `//`, `/* ... */`, commas, braces, and escaped quotes inside config values.
- Added parser unit coverage while keeping the boundary honest: this is a local config normalizer for common DevEco JSON5-like files, not a full JavaScript evaluator.

## 0.10.0 - 2026-05-31

Release focus: turn Android share intents, Sharesheet, FileProvider and URI grant signals into an auditable migration inventory.

- Added `android.share_intent_migration` to detect `ACTION_SEND`, `ACTION_SEND_MULTIPLE`, `Intent.createChooser`, `EXTRA_STREAM`, `FileProvider.getUriForFile` and URI read-grant signals.
- Added materials `androidShareIntents[]` and profile share facts so teams can review inbound share targets, outbound sharing, file attachments, MIME types and HarmonyOS/Share Kit replacement paths.
- Updated SDD, source registry, tests and release smoke while preserving the local-only boundary: no share execution, no receiver probing, no file upload and no automatic HarmonyOS conversion.

## 0.9.0 - 2026-05-31

Release focus: turn Android account login, OAuth and identity SDK dependencies into a concrete migration inventory instead of leaving them inside generic third-party SDK noise.

- Added account/auth SDK coverage for Google Sign-In, AndroidX Credential Manager, Huawei Account Kit, Firebase Auth and Facebook Login in the SDK risk matrix.
- Added `identity.account_auth_migration` and materials `accountAuthChecklist[]` to support account provider replacement, OAuth callback review, token/session handling, privacy disclosure and device login testing.
- Updated SDD, roadmap, README, tests, and release smoke for the account-auth migration slice while preserving the local-only, no-login-execution, no-secret-collection boundary.

## 0.8.0 - 2026-05-31

Release focus: turn Android intent-filter links into an auditable migration inventory instead of hiding them inside a generic component count.

- Added Android deep link/App Links extraction for ACTION_VIEW/BROWSABLE intent filters, `scheme`, `host`, `path`, `pathPrefix`, `pathPattern`, and `autoVerify`.
- Added `android.deep_link_migration` and materials `androidDeepLinks[]` to support external launch, OAuth/login callbacks, payment callbacks, campaign links, and domain-verification review.
- Updated SDD, roadmap, README, tests, and release smoke for the deep-link migration slice while preserving the local-only, no-domain-verification boundary.

## 0.7.0 - 2026-05-31

Release focus: deepen Android commercial migration scanning by recognizing Google Play Billing / BillingClient as a real IAP migration risk rather than a generic Gradle dependency.

- Added Google Play Billing / BillingClient coverage to the SDK risk matrix.
- Classified Android BillingClient Gradle dependencies as `iap`, triggering `commercial.iap`, `dependency.payment_sdk`, `dependency.sdk_matrix_risk`, privacy topics, and materials `iap-readiness`.
- Updated SDD, roadmap, README, tests, and release smoke for the Android IAP migration slice while preserving the local-only, no-payment-execution boundary.

## 0.6.0 - 2026-05-31

Release focus: deepen DevEco/Hvigor evidence intake by reading real local build logs without turning the product into a build runner or static report.

- Added DevEco/Hvigor build-log ingestion for existing `hvigor-build.log`, `deveco-build.log`, `build-error.log`, and `compile.log` files.
- Added `deveco.hvigor_build_log_errors` to turn build failed, module/resource missing, signing/certificate, dependency resolution, and SDK/toolchain log signals into source-backed findings.
- Added build-log issues to `materials --json` and Markdown project-structure readiness, preserving the no-build, no-DevEco-launch boundary.
- Updated SDD, roadmap, README, tests, and release smoke for the new local-file scanning slice.

## 0.5.0 - 2026-05-30

Release focus: make the first distributable CLI usable for real HarmonyOS migration and submission readiness work, not as a static page or user-filled demo.

- Added stable top-level `--help`, `-h`, `--version`, `-V`, and `version --json`.
- Added `doctor --json` release metadata for installed-package smoke tests.
- Added `init` and `verify` workflows for local config, baseline, GitHub Actions, and Gitee Go CI adoption.
- Added source registry auditing through `sources` and `sources verify`.
- Added `sources coverage` to expose field-feedback coverage, rule evidence gaps, and prioritized research tasks.
- Added Android Manifest and Gradle migration inventory.
- Added React Native bridge/native module inventory.
- Added ArkTS API/import sensitive capability inventory and permission mapping review.
- Added HarmonyOS module entry file checks for `module.srcEntry`, `abilities[*].srcEntry`, and profile pages.
- Added `explain --format markdown --out <file>` for source-backed rule review material.
- Added `materials` output for permissions, SDKs, dependency reproducibility, HarmonyOS project structure readiness, commercial checks, Android components, React Native modules, ArkTS APIs, and privacy topics.
- Added package dry-run tests to keep the npm tarball limited to runtime files, rules, examples, SDD docs, and release documents.
- Added `npm run release:smoke` to pack, install, and execute the published CLI shape inside a temporary consumer project before handoff.
- Added additional field-feedback sources for ArkTS permission, AppScope/icon/label, and DevEco/Hvigor build-profile risk rules.
- Added Android migration, AndroidManifest permission, location, file/media access, and push field-feedback sources to close the remaining high-priority evidence gaps.
- Added official platform boundary references to `dependency.sdk_matrix_risk`, so the SDK matrix rule now combines HarmonyOS SDK/submission/testing constraints, the internal matrix, and field feedback instead of remaining a P0 official-evidence gap.
- Added P2 field-feedback closure for HarmonyOS project structure, dependency version reproducibility, lockfile coverage, and lockfile content consistency, leaving the current rule set with no source research tasks.
- Added `sources coverage --fail-on-gaps` as a release/CI evidence gate, and wired release smoke to run that gate from the installed CLI.
- Added source coverage gating to `init --ci` and `verify`, so generated team workflows retain `harmonyos-source-coverage.json` and local adoption checks fail when rule evidence coverage regresses.
- Added `manifest --json` as an installed-package handoff manifest for command surface, package boundary, release gates, and evidence gate status.
- Added the JSON error-output contract so `--json` and `--format json` failures remain machine-readable instead of falling back to human stderr.
- Added installed-package release-smoke checks for JSON error-output contract coverage, including invalid config redaction.
- Added `manifest --json` rule coverage summary for severity, rule area, impact surface, and release-readiness handoff.
- Added `doctor --json` install health checks for runtime paths, package metadata, rule/source availability, offline/no-auth status, and source coverage gate.
- Added `profile <projectPath>` to automatically infer project shape from local files, including stacks, decision surfaces, evidence, risk snapshot, and next commands without user-filled project profiles.
- Added `roadmap` product status self-audit to expose shipped/partial/planned capabilities, release readiness gates, known limits, and next milestones from the installed CLI.
- Added `data/product-roadmap.json` as the packaged product-status metadata source consumed by `roadmap`.
- Added `compare <baseReport.json> <currentReport.json>` for offline scan-report diffs, Markdown handoff output, and new-risk fail-on gates.
- Added `history <reportsDir>` for local scan-report history indexing, consecutive transitions, Markdown trend handoff, and latest-regression fail-on gates.
- Added `portfolio <historiesDir>` for local multi-project history aggregation, project risk ranking, recurring latest-new rule summaries, Markdown handoff output, and project-latest-regression fail-on gates.
- Added `portfolio --owners <owners.json>` to merge local owner/team/status/priority/repo metadata into multi-project history reports without adding accounts, storage, or hosted collaboration.
- Added `portfolio --format jsonl|csv` project-level exports for spreadsheet, BI, and script handoff while preserving the local history-only contract.
- Added Android Manifest component entrypoint migration checks for exported or intent-filter Activity/Service/Receiver/Provider declarations.
- Added Android Service/Receiver/Provider background and callback migration checks even when components are not exported.
- Added Android notification/push migration signals for Manifest notification permissions, push/notification components, and push SDK dependencies.
- Added Android Provider data-boundary migration signals for authorities, read/write permissions, URI grants, and path-permission declarations.
- Added Android storage/file migration signals for external storage permissions, Provider URI sharing, and file-oriented dependencies.
