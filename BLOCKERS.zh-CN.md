# HarmonyOS 上线前阻塞与验收边界

更新时间：2026-06-10

本文用于公开说明 HarmonyOS / HarmonyOS NEXT 项目在签名、真机调试、安装启动、权限弹窗和隐私材料验收中的硬阻塞。这里的“通过”只按可复核证据判断，不按口头确认、静态扫描结果或单次构建成功判断。

## 一句话结论

CLI 仓库可以公开作为迁移和上架前的本地门禁；但任何具体应用要宣称“已完成真机上线验收”，必须同时拿到 AGC 签名/Profile、官方 HDC 真机 UDID、安装启动结果、权限弹窗证据和隐私/PAC/SDK 披露材料。缺任一项，都只能判定为“阻塞未关闭”。

## 硬阻塞

### 1. AGC 签名链路不完整

`.p12` 和 `.csr` 只能证明本地生成过密钥和证书申请材料，不能单独证明应用可以被真实签名、安装或提交审核。

可接受证据：

- AGC 签发的证书文件，例如 `.cer`。
- AGC 生成的 Profile 文件，例如 `.p7b`。
- `build-profile.json5` 中的 `signingConfigs` 能引用到真实存在的证书、密钥库和 Profile。
- bundle name、APP ID、证书、Profile 和目标设备范围一致。

缺失 `.cer` 或 `.p7b` 时，`assembleApp` 成功也不能等同于签名验收通过。

### 2. HDC 真机目标不存在

HarmonyOS NEXT 真机验收必须以官方 `hdc` 识别到的目标为准。

最低验收命令：

```powershell
hdc list targets
```

列表中必须出现可用设备目标。之后再读取 UDID：

```powershell
hdc shell bm get --udid
```

或：

```powershell
hdc -t <connect-key> shell bm get --udid
```

不可接受证据：

- Windows 设备管理器里出现 MTP 设备。
- `adb devices` 或 HDB 通道可见。
- 手机型号。
- USB 序列号。
- `hdc list targets -v` 只出现 `COM1 UART` 之类非目标设备信息。

AGC Profile 需要的是 HDC 读取到的真实 UDID，不能用 USB/HDB/ADB 序列号替代。

### 3. HarmonyOS 4.x 调试链路与 HarmonyOS 5/NEXT 验收链路混用

HarmonyOS 4.x 设备可能能通过 HDB/ADB 进行调试；HarmonyOS 5/NEXT 项目的 Profile、签名和真机验收则需要匹配 HDC 目标设备。

可接受判断：

- 设备在 `hdc list targets` 中可见。
- `hdc shell bm get --udid` 能返回真实 UDID。
- 该 UDID 已加入 AGC Profile。
- 使用该 Profile 完成签名后，包能安装、启动并完成运行时验证。

只证明 HDB/ADB 可连接，不能证明 HarmonyOS NEXT HDC 真机门禁通过。

### 4. 构建成功不等于运行与合规通过

`assembleApp` 成功只能说明构建任务完成，不自动证明以下事项：

- 包已经按 AGC Profile 正确签名。
- 包已经安装到目标设备。
- 指定 bundle / ability 已经启动。
- 权限弹窗已经在目标设备出现并被验收。
- 隐私声明、PAC、第三方 SDK 披露材料已经完整。
- AppGallery 审核会通过。

这些事项必须分别提供证据，不能由构建日志代替。

## 验收证据清单

| 验收项 | 最低证据 | 不接受的替代物 |
| --- | --- | --- |
| AGC 证书 | `.cer` 文件存在，且被签名配置引用 | 只有 `.csr` |
| AGC Profile | `.p7b` 文件存在，且与 bundle / 设备匹配 | 只有 `.p12` |
| HDC 目标 | `hdc list targets` 显示可用设备 | MTP、HDB、ADB、USB 序列号 |
| 设备 UDID | `hdc shell bm get --udid` 输出 | 手机型号或 Windows 设备 ID |
| 安装 | `hdc install` 成功输出或等价安装日志 | 只有构建成功 |
| 启动 | `aa start` 或等价启动日志 | 只有安装成功 |
| 权限弹窗 | 截图、录屏或可复核日志 | 静态权限声明 |
| 隐私/PAC/SDK 披露 | 项目内可追溯材料与依赖清单一致 | 泛化隐私政策文本 |

## CLI 门禁映射

可用下面的命令把上述阻塞转成机器可读结果：

```powershell
harmonyos-radar toolchain C:\path\to\harmonyos-project --json --task assembleApp --require-build --require-device --require-signing --require-privacy-profile
```

进一步验证安装、启动和权限证据：

```powershell
harmonyos-radar toolchain C:\path\to\harmonyos-project --json --install build\outputs\default\app-default-signed.app --launch-bundle com.example.app --launch-ability EntryAbility --permission-evidence evidence\permission-prompt.png --require-install --require-launch --require-permission-evidence
```

门禁含义：

- `--require-build`：Hvigor 构建失败即阻塞。
- `--require-device`：没有 HDC 目标即阻塞。
- `--require-signing`：签名配置或材料缺失即阻塞。
- `--require-privacy-profile`：隐私/PAC 材料入口缺失即阻塞。
- `--require-install`：缺安装包或安装失败即阻塞。
- `--require-launch`：缺启动参数或启动失败即阻塞。
- `--require-permission-evidence`：缺权限弹窗证据即阻塞。

## 公开上线判断

当前可公开的结论是：仓库提供的是迁移和上架前门禁能力，适合暴露缺口、固定证据口径和阻止误判。

当前不可公开宣称的结论是：某个真实 HarmonyOS NEXT 应用已经完成签名、真机安装、运行时权限、隐私合规和商店审核验收。

只有当证书、Profile、HDC UDID、签名包、安装启动日志、权限弹窗证据和隐私/PAC/SDK 披露材料全部可复核时，才可以把具体应用从“门禁检查”推进到“真实上线验收”。
