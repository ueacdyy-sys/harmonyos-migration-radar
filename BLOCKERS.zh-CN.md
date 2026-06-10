# 公开阻塞说明

本项目不是静态报告，也不是网页 demo。它的目标是把 HarmonyOS 迁移、签名、真机调试和上架前复核变成本地 CLI 的可验证门禁。

截至 2026-06-10，`harmonyos-radar toolchain` 已经可以运行本地 Hvigor 任务、读取 `build-profile.json5`、探测 `hdc` 目标、检查签名配置和隐私/PAC 材料入口。但下面这些阻塞点不能被工具伪造，也不能用静态扫描冒充通过。

## 当前硬阻塞

1. **AGC 签名材料必须真实存在**

   本地 `.p12` 和 `.csr` 只能用于发起证书申请。真正能进入签名链路的是 AGC 签发的证书和 Profile，例如 `.cer` 与 `.p7b`。没有这些材料时，Hvigor 可能仍能构建，但会跳过签名或产出不能用于真实安装/调试/发布验收的包。

2. **真机门禁必须由官方 `hdc` 识别**

   调试设备必须先在 `hdc list targets` 中出现真实 connect key，然后才能执行：

   ```powershell
   hdc shell bm get --udid
   ```

   或：

   ```powershell
   hdc -t <connect-key> shell bm get --udid
   ```

   如果 Windows 只能看到 HDB/ADB/MTP 设备，而 `hdc list targets` 仍为空，CLI 必须判定真机门禁未通过。USB 序列号、HDB 序列号或设备型号不能冒充 AGC 要求的 UDID。

3. **HarmonyOS 4.x 调试链路和 HarmonyOS 5/NEXT HDC 链路不能混用**

   HarmonyOS 4.x 设备可以调试，但它可能暴露的是 HDB/ADB 通道；HarmonyOS 5/NEXT 项目的 AGC Profile、签名和 `hdc` 真机验收需要匹配的 HDC 目标设备。工具不会把 HDB/ADB 设备当成 HarmonyOS 5/NEXT 的 HDC 目标来放行。

4. **权限弹窗、安装、启动和隐私合规不能靠构建结果证明**

   `assembleApp` 成功只证明构建任务完成，不证明：

   - 包已经按 AGC Profile 签名；
   - 设备已经安装成功；
   - Ability 已经启动成功；
   - 权限弹窗已经在真机上出现并被验收；
   - 隐私/PAC/第三方 SDK 披露已经合规；
   - AppGallery 审核会通过。

## 已进入 CLI 的门禁

`toolchain <projectPath>` 当前用于把这些阻塞显式暴露出来，而不是掩盖它们：

- `--require-build`：Hvigor 任务失败时硬失败。
- `--require-hvigor`：缺 Hvigor 时硬失败。
- `--require-device`：`hdc list targets` 没有可用目标时硬失败。
- `--require-signing`：`build-profile.json5` 没有 signing config 时硬失败。
- `--require-privacy-profile`：缺隐私/PAC 材料入口时硬失败。
- `--probe-device-shell`：设备 shell 不可用时留下机器可读阻塞证据。
- `--install`、`--launch-bundle`、`--launch-ability`、`--permission-evidence` 与对应 `--require-*`：用于后续真实安装、启动和权限证据门禁。

## 当前上线判断

这个 CLI 可以作为本地迁移/上架前门禁继续发布；但它不能声称已经完成某个真实项目的真机上线验收，除非同时具备：

- AGC 签发的证书和 Profile；
- `build-profile.json5` 中可用的签名配置；
- `hdc list targets` 中可用的真实设备；
- `hdc shell bm get --udid` 的真实 UDID；
- 安装、启动、权限弹窗和隐私材料的可复核证据。

如果上述条件缺失，正确行为是阻塞并报告原因，而不是生成“已上线”的假结论。
