# SPEC: 鸿蒙迁移雷达 CLI

## 1. 产品定位

鸿蒙迁移雷达是一个本地 CLI 扫描器，用于扫描真实项目目录，识别 HarmonyOS / OpenHarmony / Flutter / React Native / uni-app / WebView 混合项目的迁移与上架风险，并输出可审计报告。

第一形态不是网页，不要求用户手填项目画像。用户应在任意目录运行：

```powershell
harmonyos-radar scan C:\path\to\project
```

工具读取真实文件，自动推断技术栈、依赖、权限、配置、构建文件和上架风险。

本轮新增真实工具链验收入口：`toolchain <projectPath>` 不再只读取静态文件，而是在用户显式要求时运行本地 Hvigor 任务、探测 hdc 目标、检查签名配置和隐私/PAC 源材料。它输出稳定 `toolchain-validation.v1` JSON，可作为 SDD 本地门禁。边界必须写清：构建成功不等于已签名、不等于隐私合规通过、不等于商店审核通过，也不等于真机权限弹窗已验收。

本轮新增的产品判断：上架预检不只识别“存在什么”，也要识别“缺什么”。鸿蒙工程一旦出现 `oh-package.json5`、`module.json5`、`AppScope/app.json5` 等任一关键文件，就应进入鸿蒙配置完整性检查。

下一层产品判断：只检查文件存在仍然不够。`AppScope/app.json5`、`build-profile.json5` 和隐私材料是上架前最容易造成返工的硬证据，工具必须做字段级与一致性检查。

本轮继续推进：`module.json5` 不能只提取权限，还必须检查入口 Ability、`mainElement`、`abilities`、`pages` 等运行入口字段；隐私材料不能只看文件名，还要做敏感面关键词覆盖检查。

本轮新增隐私材料深度检查：隐私材料写了“第三方 SDK”仍不等于可交付。只要扫描到需要披露的 SDK/依赖，工具必须检查隐私材料里是否出现具体依赖名、矩阵 SDK 名称或供应商名称，缺失时输出独立 finding 和 materials 动作，避免开发者把泛化模板误当成上架材料。该能力只做本地文本匹配，不判断政策合规结论，不上传材料，不替开发者提交审核。

本轮继续压实 SDK 披露质量：隐私材料写出 SDK 名称仍不等于说明了用途和数据主题。例如只写 “Alipay SDK” 但没有支付、订单、退款或交易数据说明，仍然会让上架/合规负责人返工。工具必须把矩阵中的 SDK topics 映射为材料应覆盖的用途/数据主题，发现已具名但主题缺失时输出独立 finding 和 materials 动作。该能力只做本地关键词和矩阵主题匹配，不判断最终合规、不生成法务文本、不替开发者提交审核。

本轮继续把 SDK 披露从“全篇关键词命中”推进到“局部上下文绑定”。隐私材料全篇某处写了支付、订单或退款，并不证明 Alipay SDK 这一项已经说明用途；工具必须优先检查 SDK 名称附近、同段落或同表格行的主题说明，只有绑定到 SDK 披露项的主题才算 covered。全篇命中但未绑定的主题应作为 unbound evidence 输出，帮助负责人把散落描述补回对应 SDK 项。

本轮继续推进结构化材料识别：很多隐私材料用“第三方 SDK 清单”表格交付，而不是自然段。工具必须解析 Markdown/HTML 表格行，保留表头、单元格、行号和匹配到的 SDK 列/用途列/数据列；如果表格行中 SDK 名称与用途/数据主题同处一行，应作为 `sdk_disclosure_table_row` 绑定证据，而不是只靠模糊邻近文本。该能力只解析本地静态文本，不判断法务模板是否完备、不生成隐私政策、不上传材料。

本轮继续把结构化表格从“可识别”推进到“可审查”。第三方 SDK 清单表格如果只有 SDK 名称和用途，缺少数据类型或共享方式，仍然无法支撑上架/合规负责人逐项复核。工具必须检查 SDK 披露表格的关键列，输出缺失列、表头、行号和修复动作。该能力只做本地表头检查，不判断法务合规结论、不补写表格、不提交材料。

本轮继续把 SDK 表格从“表头完整”推进到“行内容可审查”。真实材料常见问题是表头已经包含 SDK 名称、用途、数据类型和共享方式，但某个 SDK 行的数据类型或共享方式为空。工具必须逐行检查关键单元格，输出空单元格列、该行单元格、SDK 名称和修复动作。该能力只做本地静态完整性检查，不推断空白内容、不生成隐私政策、不判断材料违法或通过审核。

本轮继续把 SDK 表格从“单行完整”推进到“跨材料一致”。真实项目常见问题是同一个 SDK 在隐私政策、第三方 SDK 清单或补充材料里重复出现，但用途、数据类型或共享方式写法互相冲突。工具必须按 SDK 名称聚合 Markdown/HTML 表格行，发现同一 SDK 的关键列存在多个非空且不同的值时输出冲突 finding、冲突列、行证据和修复动作。该能力只做本地静态一致性提示，不判断哪个值正确，不合并材料，不生成法务文本。

本轮继续把 SDK 表格从“材料内部一致”推进到“材料与工程互证”。真实材料可能从旧项目复制而来：工程依赖里已经出现 Alipay SDK，但第三方 SDK 清单没有对应行；或者清单里写了某个广告/统计 SDK，但工程依赖、矩阵别名和本地依赖清单都没有支撑。工具必须把已识别 SDK 表格行与本地扫描到的需披露依赖互相核对，输出缺失表格行、未匹配表格行、候选依赖和修复动作。该能力只说明“本地扫描证据不一致”，不声称 SDK 一定未集成、不删除材料、不上传材料、不替代人工复核。

本轮继续把 SDK 表格从“依赖名称互证”推进到“主题与工程能力互证”。真实材料可能把同一个支付 SDK 表格行写成会处理定位、相册、推送、生物认证等主题，但工程里没有对应权限、ArkTS API、Android 信号、依赖或能力证据；也可能 SDK 行没有覆盖该依赖矩阵要求的主题。工具必须把 SDK 表格行中的用途/数据主题与本地工程主题、依赖矩阵主题互相核对，输出未被工程证据支撑的表格主题、缺失的依赖主题和行证据。该能力只做本地静态一致性提示，不判断材料违法、不判断 SDK 真实运行行为、不请求设备权限、不上传材料。

本轮继续把 SDK 表格从“主题互证”推进到“行级绑定可审计”。真实材料常把多个 SDK 写在同一行，例如 “Alipay SDK / JPush SDK”，这会让用途、数据类型和共享方式无法稳定绑定到具体依赖。工具必须识别同一 SDK 表格行同时命中多个本地需披露依赖的情况，输出歧义 finding、匹配到的依赖、匹配别名和行证据。该能力只提示“需要拆分或说明行级绑定”，不自动拆表、不生成隐私政策、不判断最终合规、不上传材料。

本轮继续把 SDK 表格从“已填写”推进到“可审查”。真实材料中常见 `必要信息`、`相关数据`、`见隐私政策`、`按业务需要`、`N/A`、`-` 等占位或泛化写法，它们不是空白，却仍然无法让上架/合规负责人核对 SDK 的用途、数据类型和共享方式。工具必须识别关键单元格的不可审查占位内容，输出列名、原始值、原因和行证据。该能力只提示“单元格需要改成可复核描述”，不替开发者生成文案、不判断最终合规、不上传材料。

本轮继续把 SDK 表格从“单行可审查”推进到“多行可复核”。真实材料常由旧模板复制而来，不同 SDK 行虽然都填了用途、数据类型和共享方式，但多行完全复用同一套披露口径，导致上架/合规负责人无法判断每个 SDK 的实际处理边界。工具必须识别不同工程依赖对应的 SDK 表格行复用完全相同关键披露签名的情况，输出重复列、重复值、涉及 SDK、匹配依赖和行证据。该能力只提示“需要逐行复核或改写”，不判断材料违法、不替开发者生成隐私政策、不上传材料。

本轮继续把 SDK 表格从“口径复核”推进到“供应商互证”。真实材料常把 SDK 名称和供应商/厂商列分开填写；如果 Alipay SDK 的供应商列写成 Jiguang，或者某个 SDK 行的供应商值无法匹配本地依赖矩阵中的供应商/别名，就会让上架/合规负责人无法把材料行稳定绑定到实际 SDK 提供方。工具必须在表格存在供应商/厂商列时核对该列与本地匹配依赖的供应商/矩阵别名，输出供应商值、期望候选、匹配到的依赖和行证据。该能力不强制所有表格必须有供应商列，不联网验证公司主体，不判断最终合规，不上传材料。

本轮继续把 SDK 表格从“单行可复核”推进到“来源唯一”。真实材料中，同一个 SDK 可能在隐私政策、第三方 SDK 清单或补充材料中重复出现多行，且用途、数据类型和共享方式完全一致；这不是冲突，但会让负责人无法判断哪一行才是维护源、是否存在旧模板残留，或者后续更新是否会漏改。工具必须识别同一工程依赖对应 SDK 的重复表格行，输出重复签名、匹配依赖、涉及行和合并/解释动作。该能力只做本地静态一致性提示，不自动合并材料，不删除表格行，不生成隐私政策，不判断最终合规，不上传材料。

本轮新增权限元数据一致性判断：敏感权限不只是要有 `reason` 和 `usedScene`，还要确认 `usedScene.abilities` 指向真实存在的 `module.abilities[*].name`。如果配置里把权限使用场景写到不存在的 Ability 上，工具必须生成独立 finding 和材料动作，避免权限说明、授权触发路径、隐私材料和真机验收相互脱节。该能力只做本地静态一致性检查，不启动 DevEco，不执行 Ability，不触发权限弹窗，也不替开发者提交审核。

本轮继续加固权限元数据：`usedScene.when` 不能只判断“非空”。工具必须把 `requestPermissions.usedScene.when` 限定为平台支持的 `inuse` 或 `always`，发现拼写错误或非法取值时输出独立 finding 和材料动作。该能力只做本地静态枚举检查，不执行权限申请、不判断业务是否应该用 `always`、不替代审核结论。

本轮新增判断：配置里的 `$string:`、`$media:`、`$profile:` 等资源引用如果缺失，会直接影响构建、启动或上架材料一致性；第三方 SDK 风险也不能继续散落在代码正则里，必须形成可维护矩阵。

本轮新增迁移入口：Android 原生项目是鸿蒙迁移最常见的源头之一。工具必须能识别 `AndroidManifest.xml`、`build.gradle` / `build.gradle.kts` 和 `settings.gradle` / `settings.gradle.kts`，提取 Manifest 权限、组件入口和 Gradle 依赖，作为迁移能力盘点与 SDK 替代评估的证据。

本轮新增交付闭环：扫描报告告诉开发者“哪里有风险”，但真实迁移和上架还需要权限说明、第三方 SDK 清单、支付/IAP 检查项和组件迁移清单。工具必须从扫描事实自动生成材料清单，不能要求用户手填项目画像。

本轮新增商业化迁移切片：Android 原生项目里常见的 Google Play Billing / BillingClient 依赖不能被当成普通 Gradle 依赖。工具必须从 `com.android.billingclient:billing`、`billing-ktx` 等坐标自动识别 IAP/订阅商业化迁移面，进入外置 SDK 风险矩阵、`commercial.iap`、`dependency.payment_sdk`、隐私主题和 materials 的 IAP 检查清单。该能力只读取本地依赖声明，不接入支付 SDK、不执行沙盒购买、不替开发者完成商户或上架审核。

本轮继续把 IAP 从“识别依赖”推进到“购买闭环证据”。真实迁移中，BillingClient 依赖只是商业化风险入口；如果本地仓库看不到 `acknowledgePurchase`、`consumeAsync`、`purchaseToken`、服务端校验或等价购买闭环信号，商业化负责人仍需要补一轮商品权益、票据校验、发放幂等和退款恢复验证。工具必须从 Android Java/Kotlin 源码中提取 IAP 购买闭环信号，并在 BillingClient 依赖存在但本地信号缺失时生成独立 finding 和 materials 复核动作。该能力只说明“当前仓库缺少本地可见证据”，不执行购买，不读取 token，不探测后端，不判断线上业务一定缺失校验，不替开发者完成商户、沙盒或上架审核。

本轮新增 Android 深链/App Links 迁移切片：`intent-filter` 不能只统计数量。Android 源项目中带 `ACTION_VIEW`、`BROWSABLE`、`<data android:scheme/host/path*>` 或 `android:autoVerify` 的入口，往往承载外部唤起、OAuth/登录回跳、支付回跳、营销链接和域名验证。工具必须从 AndroidManifest 自动提取这些深链事实，生成 `android.deep_link_migration` finding 和 materials 深链清单。该能力只做本地静态识别，不访问域名、不验证 Digital Asset Links、不生成鸿蒙 App Linking 配置，也不保证外部渠道已经完成改造。

本轮继续把 Android 深链/App Links 从“识别入口”推进到“回调闭环证据”。真实迁移中，Manifest 里的 `ACTION_VIEW`、`BROWSABLE`、scheme/host/path 或 `autoVerify` 只能证明项目有外部入口；如果本地 Java/Kotlin 源码看不到 Intent URI 接收、URI 参数解析、路由分发、scheme/host allowlist、OAuth state/code 校验、支付回跳校验、错误回退或 App Links 域名验证记录，迁移负责人仍需要补一轮外部唤起、登录/支付回跳和渠道链接验收。工具必须从 Android Java/Kotlin 源码中提取深链回调闭环信号，并在深链/App Links 入口存在但本地信号不足时生成独立 finding 和 materials 复核动作。该能力只说明“当前仓库缺少本地可见深链回调闭环证据”，不打开深链，不访问域名，不验证 Digital Asset Links，不执行 OAuth/支付回调，不读取 token，不判断路由正确性，不替开发者完成 App Linking 或上架审核。

本轮新增 Android 账号登录/OAuth 迁移切片：Android 源项目中的 Google Sign-In、AndroidX Credential Manager、Huawei Account Kit、Firebase Auth、Facebook Login 等账号 SDK 不能被当成普通第三方依赖。工具必须从本地依赖声明、OAuth/登录回跳深链和 ArkTS 账号 API 证据中识别账号登录迁移面，生成 `identity.account_auth_migration` finding 和 materials 账号登录清单。该能力只做本地静态识别，不执行真实登录、不请求 OAuth token、不保存 client id/client secret、不替开发者完成华为账号或自有账号接入。

本轮继续把账号登录/OAuth 从“识别入口”推进到“登录闭环证据”。真实迁移中，账号 SDK 依赖和 OAuth callback 只能证明项目有登录入口；如果本地仓库看不到 ID token / auth code / access token 处理、token/session 持久化或刷新、服务端校验、退出登录或撤销授权等闭环信号，账号负责人仍需要补一轮账号提供方替代、服务端会话、弱网取消和多设备验收。工具必须从 Android Java/Kotlin 源码中提取账号登录闭环信号，并在账号依赖或登录回跳存在但本地信号缺失时生成独立 finding 和 materials 复核动作。该能力只说明“当前仓库缺少本地可见账号闭环证据”，不执行登录，不请求 OAuth token，不读取或导出 token，不探测后端，不判断线上业务一定缺失校验，不替开发者完成账号接入或上架审核。

本轮继续把 Android 通知/推送从“交付闭环证据”推进到“韧性闭环证据”。真实迁移中，`POST_NOTIFICATIONS`、push Service/Receiver 或 Firebase/JPush 等推送 SDK 依赖只能证明项目可能使用通知/推送；单独看到 token、消息接收或通知展示也不能证明上线后能扛住通知权限关闭、token 刷新/解绑、离线弱网、重复消息、点击参数污染、冷启动点击和目标真机差异。工具必须从 Android Java/Kotlin 源码中提取通知/推送交付信号、韧性治理信号和目标真机矩阵证据，并在通知/推送入口存在但本地组合证据不足时生成独立 finding 和 materials 复核动作。该能力只说明“当前仓库缺少本地可见通知/推送韧性闭环证据”，不发送推送，不注册厂商云，不读取或导出 push token，不探测设备权限或通知开关，不判断线上到达率，不替开发者完成推送接入或上架审核。

本轮继续把 Android WebView 从“识别使用面”推进到“迁移闭环证据”。真实迁移中，`WebView`、`addJavascriptInterface`、`onShowFileChooser`、下载监听、cookie/session 和 mixed content 只能证明项目有 WebView 风险入口；如果本地仓库看不到导航白名单、JSBridge 参数/命令校验、文件选择回调、下载保存处理、cookie/session 刷新清理或 WebView 安全硬化证据，WebView 负责人仍需要补一轮 ArkWeb 映射、桥接边界、上传下载、登录态和目标真机回归。工具必须从 Android Java/Kotlin 源码中提取 WebView 迁移闭环信号，并在 WebView 入口存在但本地信号缺失时生成独立 finding 和 materials 复核动作。该能力只说明“当前仓库缺少本地可见 WebView 迁移闭环证据”，不执行 WebView，不访问网络，不调用 JavaScript，不上传/下载文件，不读取 cookie/token，不给安全合规结论，不替开发者完成 ArkWeb 接入或上架审核。

本轮新增 Android 地图 SDK/MapView 迁移切片：Android 源项目中的 Google Maps SDK、Huawei Map Kit、AMap、MapView/MapFragment、GoogleMap、Marker/Overlay、Camera/Viewport、地图 UI 设置和地图 API key 不能继续混在“定位”里处理。工具必须从 Gradle 和 Java/Kotlin 源码中生成 `androidMapSignals[]`，触发 `android.map_sdk_migration` finding，并进入 materials 的地图 SDK/MapView 迁移清单。该能力只做本地静态识别，不运行地图 SDK、不请求定位、不探测 GMS/HMS、不访问地图服务、不生成鸿蒙地图代码。

本轮继续把 Android 地图 SDK/MapView 从“迁移清单”推进到“地图闭环证据”。真实迁移中，地图依赖、MapView、`getMapAsync`、Marker/Overlay 或 Camera/Viewport 只能证明项目有地图入口；如果本地仓库看不到生命周期转发、地图加载完成/失败兜底、Marker/Overlay 校验、Camera/Viewport 校验、弱网/离线兜底或目标真机地图矩阵，地图负责人仍需要补一轮空白地图、无地图服务设备、标记点、视野和交互验收。工具必须从 Android Java/Kotlin 源码中提取地图闭环信号，并在地图入口存在但本地信号不足时生成独立 finding 和 materials 复核动作。该能力只说明“当前仓库缺少本地可见地图闭环证据”，不加载地图、不请求定位、不调用 GMS/HMS、不访问网络、不生成 HarmonyOS Map Kit 代码、不替开发者完成上架审核。

本轮继续把 Android 定位从“运行时链路清单”推进到“定位闭环证据”。真实迁移中，精确/粗略/后台定位权限、Fused Location、前台定位服务、LocationManager、连续更新和地理围栏只能证明项目有定位入口；如果本地 Java/Kotlin 源码看不到权限拒绝处理、粗略/精确定位降级、无 GMS 或 provider 不可用降级、定位结果/错误回调、停止订阅、地理围栏事件/错误处理、频率耗电治理或目标真机定位矩阵，迁移负责人仍需要补一轮授权、精度、前后台、弱网、冷启动、无 GMS 和耗电验收。工具必须从 Android Java/Kotlin 源码中提取定位闭环信号，并在定位入口存在但本地信号不足时生成独立 finding 和 materials 复核动作。该能力只说明“当前仓库缺少本地可见定位闭环证据”，不请求设备定位，不运行地图 SDK，不触发权限弹窗，不探测 GMS/HMS，不注册地理围栏，不生成 HarmonyOS 定位代码，不替开发者完成上架审核。

本轮新增 Android 分享/系统 Intent 迁移切片：Android 源项目中的 `ACTION_SEND`、`ACTION_SEND_MULTIPLE`、Sharesheet、`Intent.setType` / MIME 类型、`EXTRA_STREAM`、`FileProvider.getUriForFile` 和 URI 临时授权不能只归入普通文件权限。工具必须从 Manifest 分享接收入口和本地源码分享调用中识别分享迁移面，生成 `android.share_intent_migration` finding 和 materials 分享清单。该能力只做本地静态识别，不执行分享、不探测接收端、不上传文件、不自动生成鸿蒙分享代码。

本轮继续把 Android 分享/系统 Intent 从“迁移清单”推进到“上线闭环证据”。真实迁移中，`ACTION_SEND`、Sharesheet、`EXTRA_STREAM`、FileProvider、URI 授权或分享接收入口只能证明项目有分享面；如果本地 Java/Kotlin 源码看不到无接收端降级、分享完成/取消/失败处理、接收 payload 解析、URI 授权生命周期、MIME/大小校验、多附件处理或目标真机分享矩阵，迁移负责人仍需要补一轮文本、链接、单附件、多附件、接收端失败、取消和权限边界验收。工具必须从 Android Java/Kotlin 源码中提取分享闭环信号，并在分享入口存在但本地信号不足时生成独立 finding 和 materials 复核动作。该能力只说明“当前仓库缺少本地可见分享闭环证据”，不执行分享，不探测接收端，不打开或上传文件，不读取分享内容，不判断接收端一定兼容，不生成 HarmonyOS 分享代码。

本轮新增 Android 相机/相册/媒体选择迁移切片：Android 源项目中的 Camera 权限、`READ_MEDIA_*` / 选择性媒体权限、Photo Picker、`ACTION_PICK` / `ACTION_GET_CONTENT` / `ACTION_OPEN_DOCUMENT`、系统相机 Intent、CameraX、MediaStore、EXIF 元数据和相机/相册依赖不能继续只靠通用“相册/相机”关键词或存储权限兜底。工具必须从 Manifest、Gradle 和 Java/Kotlin 源码中生成 `androidMediaSignals[]`，触发 `android.media_picker_migration` finding，并进入 materials 的相机/相册/媒体选择迁移清单。该能力只做本地静态识别，不打开相机、不读取照片/视频、不触发权限弹窗、不生成鸿蒙相机或 Picker 代码。

本轮继续把 Android 相机/相册/媒体选择从“迁移清单”推进到“拍摄/选择闭环证据”。真实迁移中，Camera 权限、Photo Picker、系统相机 Intent、CameraX、MediaStore 和 EXIF 只能证明项目有媒体入口；如果本地 Java/Kotlin 源码看不到 ActivityResult 回调处理、拍摄输出 URI、CameraX 生命周期/失败处理、媒体 URI 处理、EXIF/位置信息治理、MIME/大小校验或取消/错误回退，迁移负责人仍需要补一轮授权、拍摄、选择、取消、多选、大文件、元数据隐私和目标真机验收。工具必须从 Android Java/Kotlin 源码中提取媒体选择/拍摄闭环信号，并在媒体入口存在但本地信号不足时生成独立 finding 和 materials 复核动作。该能力只说明“当前仓库缺少本地可见媒体闭环证据”，不打开相机，不读取相册，不触发权限弹窗，不上传媒体，不抽取 EXIF 内容，不替开发者完成上架审核。

本轮新增 Android 后台任务调度迁移切片：Android 源项目中的 WorkManager、AlarmManager、JobScheduler、JobService、前台服务、开机广播、精确闹钟、唤醒锁和电池优化豁免不能继续只靠 Service/Receiver/Provider 组件扫描兜底。工具必须从 Manifest、Gradle 和 Java/Kotlin 源码中生成 `androidBackgroundTaskSignals[]`，触发 `android.background_task_migration` finding，并进入 materials 的后台任务调度迁移清单。该能力只做本地静态识别，不执行 WorkManager/AlarmManager/JobScheduler，不触发开机广播，不申请特殊权限，不探测电池优化状态，也不生成鸿蒙后台任务代码。

本轮继续把 Android 后台任务调度从“迁移清单”推进到“上线闭环证据”。真实迁移中，WorkManager、AlarmManager、JobScheduler、前台服务、开机重建、精确闹钟和省电策略只能证明项目有后台调度入口；如果本地 Java/Kotlin 源码看不到 Worker 结果/重试/退避、唯一任务幂等、约束不可满足降级、精确闹钟拒绝降级、PendingIntent 取消/更新、开机/升级重排队、前台服务通知生命周期、电池/Doze 治理或目标真机后台任务矩阵，迁移负责人仍需要补一轮长时、准点、重启、低电量、弱网和权限拒绝验收。工具必须从 Android Java/Kotlin 源码中提取后台任务闭环信号，并在后台任务入口存在但本地信号不足时生成独立 finding 和 materials 复核动作。该能力只说明“当前仓库缺少本地可见后台任务闭环证据”，不执行 WorkManager，不设置闹钟，不调度 Job，不触发开机广播，不探测电池优化状态，不发送通知，不生成 HarmonyOS 后台任务代码，不替开发者完成上架审核。

本轮新增 Android 蓝牙/BLE/NFC/扫码设备能力迁移切片：Android 源项目中的 `BLUETOOTH_SCAN` / `BLUETOOTH_CONNECT` / `NFC` 权限、`android.hardware.bluetooth_le` / `android.hardware.nfc` feature、BluetoothAdapter、BluetoothLeScanner、BluetoothGatt、BluetoothSocket、NfcAdapter、IsoDep/Ndef、ML Kit BarcodeScanning、ZXing 和 BLE/扫码依赖不能继续只靠通用“蓝牙/NFC”关键词兜底。工具必须从 Manifest、Gradle 和 Java/Kotlin 源码中生成 `androidDeviceCapabilitySignals[]`，触发 `android.device_capability_migration` finding，并进入 materials 的蓝牙/BLE/NFC/扫码设备能力迁移清单。该能力只做本地静态识别，不探测蓝牙/NFC 硬件、不打开相机、不触发权限弹窗、不连接外设、不读取 NFC Tag，也不生成鸿蒙设备 API 代码。

本轮继续把 Android 蓝牙/BLE/NFC/扫码设备能力从“迁移清单”推进到“设备/外设闭环证据”。真实迁移中，附近设备权限、BLE 扫描、GATT 连接、NFC Tag、ML Kit/ZXing 扫码或 BLE 依赖只能证明项目有设备能力入口；如果本地 Java/Kotlin 源码看不到权限拒绝处理、蓝牙关闭/无硬件降级、BLE 扫描回调和失败处理、GATT 服务发现/读写/通知/断连清理、NFC Tag 空值/不支持技术/TagLost 或 IOException 恢复、扫码成功/失败/取消处理、外设/真机矩阵记录，迁移负责人仍需要补一轮授权、硬件状态、外设联调、扫码异常和目标真机验收。工具必须从 Android Java/Kotlin 源码中提取设备能力闭环信号，并在设备能力入口存在但本地信号不足时生成独立 finding 和 materials 复核动作。该能力只说明“当前仓库缺少本地可见设备能力闭环证据”，不扫描或连接蓝牙设备，不打开相机，不触发权限弹窗，不读取 NFC Tag，不推断硬件可用性，不替开发者完成上架审核。

本轮新增 Android 生物认证/Keystore/加密存储迁移切片：Android 源项目中的 `USE_BIOMETRIC` / `USE_FINGERPRINT`、BiometricPrompt、BiometricManager、FingerprintManager、AndroidKeyStore、KeyGenParameterSpec、`setUserAuthenticationRequired`、EncryptedSharedPreferences、MasterKey、Tink 和 JCA `Cipher` / `Signature` / `Mac` / `MessageDigest` 调用不能继续只归入账号登录或普通 SDK 依赖。工具必须从 Manifest、Gradle 和 Java/Kotlin 源码中生成 `androidSecuritySignals[]`，触发 `android.security_auth_storage_migration` finding，并进入 materials 的生物认证/Keystore/加密存储迁移清单。该能力只做本地静态识别，不触发生物认证、不读取 token、不导出密钥、不解密数据、不声称硬件安全等级，也不生成鸿蒙安全代码。

本轮继续把 Android 生物认证/Keystore/加密存储从“迁移清单”推进到“认证/密钥/安全存储闭环证据”。真实迁移中，`USE_BIOMETRIC`、BiometricPrompt、AndroidKeyStore、KeyGenParameterSpec、EncryptedSharedPreferences、Tink 或 JCA crypto 调用只能证明项目有安全认证入口；如果本地 Java/Kotlin 源码看不到认证成功/失败/取消回调、canAuthenticate 结果降级、密钥别名存在性/生成/读取生命周期、KeyPermanentlyInvalidatedException/UserNotAuthenticatedException/InvalidKeyException 恢复、安全存储读写/清理/迁移、加密测试向量或目标真机安全矩阵记录，迁移负责人仍需要补一轮认证异常、密钥失效、token 迁移、算法兼容和目标真机验收。工具必须从 Android Java/Kotlin 源码中提取安全认证闭环信号，并在安全入口存在但本地信号不足时生成独立 finding 和 materials 复核动作。该能力只说明“当前仓库缺少本地可见安全认证闭环证据”，不触发生物认证，不读取 token，不导出密钥，不解密数据，不声称硬件安全等级，不替开发者完成上架审核。

本轮新增 JSON5-like 配置解析稳健性切片：DevEco/HarmonyOS 工程中的 `app.json5`、`module.json5`、`build-profile.json5`、`oh-package.json5` 等文件经常包含注释、单引号、尾逗号和裸 key。工具必须在不执行 JavaScript、不引入远程解析、不要求用户手工改配置的前提下，稳定解析这些常见 JSON5-like 写法；同时不能把字符串里的 `//`、`/* ... */`、逗号、花括号或引号当成语法处理掉。

本轮新增 DevEco/Hvigor 工程拓扑检查：字段存在不代表 DevEco Studio 能正确识别模块。工具必须检查 `build-profile.json5` 中 `modules[*].srcPath` 是否指向真实模块目录、该目录是否存在 `src/main/module.json5`、模块名是否与 `module.json5` 一致，以及扫描到的模块是否被 build-profile 声明。

本轮新增 DevEco/Hvigor 构建日志摄取：静态配置检查只能提前发现一部分问题，真实迁移常常已经留下 `hvigor-build.log`、`deveco-build.log`、`build-error.log` 等本地日志。工具必须在不执行构建、不启动 DevEco Studio 的前提下，读取开发者已经导出的构建日志，提取模块缺失、资源缺失、签名配置、依赖解析、SDK/工具链、ArkTS/TypeScript/JavaScript 编译语法失败、HAP/HAR/HSP 产物打包失败和任务执行失败信号，并转成可审计 finding 与材料清单。

本轮继续把 DevEco/Hvigor 构建日志从“问题清单”推进到“本地修复交接任务”。`materials` 必须把 `devecoBuildLogIssues[]` 转成 `devecoBuildLogTasks[]`，并支持 JSONL/CSV 导出，让迁移负责人、构建负责人、模块负责人和发布负责人能直接认领日志修复、复建和复验工作。该能力仍只读取已有本地日志，不运行 DevEco Studio 或 Hvigor，不把单行错误推断成完整根因，不创建外部工单，不写回仓库，不生成或签名构建产物，不提交应用。

本轮继续把 DevEco/Hvigor 构建日志修复任务从“owner/evidence 两张缺口表”推进到“当前任务级复核状态板”，并让状态板尊重 first-failure 分诊依赖。`materials` 必须支持 `deveco-build-log-task-readiness-jsonl|deveco-build-log-task-readiness-csv`，一行一个当前 build-log 修复 task，同时合并 build-log task owner 与 task evidence 元数据，输出 owner 是否就绪、evidence 是否关闭、`readinessState`、`readyForRepairReview`、`blockingReasons`、`triageDependencyReady`、`triageDependencyGap`、`triageDependencyReadinessState`、owner/evidence 下一步动作和 offline/no-auth/no-writeback 边界。`--fail-on-build-log-task-readiness-gaps` 必须把缺 owner/evidence 文件、缺真实 owner/team、owner blocked、缺真实 reviewer/evidenceRefs、open/blocked/failed 或 partial 元数据，以及 `blockedByTaskId` 指向的前置任务未 ready，变成退出码 2，并在 gate 中按状态输出 `readyTaskIds`、`blockedTaskIds`、`ownerGapTaskIds`、`evidenceGapTaskIds`、`ownerAndEvidenceGapTaskIds`、`triageDependencyGapTaskIds` 与 `triageDependencyBlockerTaskIds`，让脚本无需再解析 JSONL 行即可定位可复核任务、缺口任务、被卡住的下游任务和应优先处理的上游任务。该状态板和门禁只证明本地人工修复复核条件，不运行 DevEco/Hvigor、不检查 evidenceRefs 文件真实存在、不生成签名包、不创建外部工单、不提交应用。

本轮新增依赖版本可复现检查：迁移风险不只来自“用了哪个 SDK”，还来自“这个依赖版本能不能被 CI 和团队成员稳定复现”。工具必须提取 `oh-package.json5`、`package.json`、`pubspec.yaml` 和 Gradle 坐标中的版本声明，并用矩阵策略标记 `latest`、通配符、范围版本、Git/本地路径等不可稳定复现的声明。

本轮新增锁文件覆盖检查：版本声明只是第一层证据，真实团队迁移还需要能复现完整依赖解析结果。工具必须识别 `oh-package-lock.json5`、`package-lock.json`、`pnpm-lock.yaml`、`yarn.lock`、`pubspec.lock`、`gradle.lockfile` 等锁文件，并检查依赖清单是否有对应锁文件覆盖。该能力只判断“是否具备可复现依赖树证据”，不判断依赖是否最新、安全或官方推荐。

本轮新增锁文件内容一致性检查：有锁文件仍可能是过期或没有提交正确内容。工具必须把依赖清单中的直接依赖与对应锁文件内容做基础比对，发现直接依赖没有出现在锁文件中时生成独立风险。第一版只判断依赖名/Gradle 坐标覆盖，不做完整依赖解析、漏洞判断或版本安全结论。

本轮深化 React Native 原生模块识别：真实 RN 迁移风险不只来自 `package.json` 里出现 `react-native`，更来自 `NativeModules`、`TurboModuleRegistry`、`requireNativeComponent`、`NativeEventEmitter`、JS 方法调用、事件订阅、原生组件渲染、Android `@ReactMethod` 和 iOS `RCT_EXPORT_METHOD` 等桥接与原生导出点。工具必须把这些信号提取成事实，生成 JS 到原生导出的映射矩阵，并把映射矩阵转成可认领的迁移任务。

本轮继续把 RN migration tasks 从材料正文推进到本地交接表导出。`materials` 必须支持把 `reactNativeModules.migrationTasks[]` 导出为 JSONL/CSV，保留稳定任务 ID、优先级、状态、ownerRole、本地证据、native evidence 数量、下一步动作、验收口径和测试矩阵，方便团队导入表格或本地脚本。该能力只导出本地证据和交接建议，不创建外部工单、不写回仓库、不分配真实负责人、不运行 Metro/Gradle/Xcode/DevEco。

本轮新增 Flutter Platform Channel 迁移雷达切片：真实 Flutter 迁移风险不只来自 `pubspec.yaml` 里出现插件依赖，还来自 Dart `MethodChannel`、`EventChannel`、`BasicMessageChannel`、PlatformView 注册与根目录或嵌套 `ohos/` 下 ArkTS/ETS 插件实现之间的映射关系。工具必须把这些信号提取成 `flutterMigration` 事实，生成 `flutter.platform_channel_inventory` finding，并把插件依赖和平台通道转成可导出的迁移任务。`materials` 必须支持 `flutter-migration-tasks-jsonl|flutter-migration-tasks-csv`，保留稳定 taskId、channel/viewType、OHOS evidence 数量、优先级、状态、下一步动作、验收口径、测试矩阵和 offline/no-auth/no-writeback 边界。该能力只读本地 Flutter/Dart/ArkTS/ETS 文件，不运行 Flutter、DevEco/Hvigor、Gradle、Metro、Xcode 或真机测试，不生成鸿蒙插件代码，不写回项目，不签名也不提交应用。

本轮继续把 Flutter migration task 从“可导出清单”推进到“本地可分派交接”。`materials` 必须支持 `--flutter-task-owners-template`、`--flutter-task-owners <owners.json>`、`--fail-on-flutter-task-owner-gaps` 和 `flutter-task-owner-readiness-jsonl|flutter-task-owner-readiness-csv`。Flutter owners 文件必须声明 `schemaVersion = "flutter-task-owners.v1"` 且 `projectPath` 绑定当前项目；模板中的 `TODO_OWNER` / `TODO_TEAM`、空白 owner/team、缺 team 和 stale taskId 映射不得计入真实分派。`flutterTaskOwnerGate` 必须用 `unassignedTaskIds[]`、`placeholderTaskIds[]`、`staleTaskIds[]` 和 `failedTaskIds[]` 暴露可脚本消费的缺口；readiness 行必须使用 `recordType = "flutter_task_owner_readiness_item"`、`schemaVersion = "flutter-task-owner-readiness.v1"` 和 `handoffId = "flutter-owner-readiness:<type>:<taskId>"`。该能力仍只读本地元数据，不创建外部任务、不鉴权、不写回项目、不运行 Flutter/DevEco/Hvigor/Gradle/Metro/Xcode、不签名、不提交应用。

本轮继续把 Flutter migration task 从“本地可分派交接”推进到“本地证据闭环”。`materials` 必须支持 `--flutter-task-evidence-template`、`--flutter-task-evidence <evidence.json>`、`--fail-on-flutter-task-evidence-gaps` 和 `flutter-task-evidence-readiness-jsonl|flutter-task-evidence-readiness-csv`。Flutter evidence 文件必须声明 `schemaVersion = "flutter-task-evidence.v1"` 且 `projectPath` 绑定当前项目；缺失或错误 schemaVersion、错项目 `projectPath`、URL/绝对路径/项目外 `evidenceRefs[]` 必须返回稳定 `invalid_config`。模板中的 `TODO_REVIEWER` / `TODO_EVIDENCE_REF`、空白 reviewer、缺 evidenceRef、open/blocked/failed task 和 stale taskId 映射不得计入 closed task。`flutterTaskEvidenceGate` 的 scope 必须是 `flutter_task_evidence_closure`，并用 `openTaskIds[]`、`missingTaskEvidenceIds[]`、`placeholderTaskIds[]`、`blockedTaskIds[]`、`staleTaskIds[]` 和 `failedTaskIds[]` 暴露可脚本消费的证据缺口；readiness 行必须使用 `recordType = "flutter_task_evidence_readiness_item"`、`schemaVersion = "flutter-task-evidence-readiness.v1"` 和 offline/no-auth/no-writeback 边界。该能力只读本地元数据，不验证 evidenceRefs 文件真实存在，不运行 Flutter/DevEco/Hvigor/Gradle/Metro/Xcode，不签名、不提交应用、不写回项目。

本轮继续把 Flutter migration task 从“owner/evidence 两条独立门禁”推进到“本地迁移复核就绪门禁”。`materials` 必须支持 `flutter-task-readiness-jsonl|flutter-task-readiness-csv` 和 `--fail-on-flutter-task-readiness-gaps`。状态行必须使用 `recordType = "flutter_task_readiness"`、`schemaVersion = "flutter-task-readiness.v1"`，合并当前 task 的 owner/evidence 元数据，输出 `readinessState`、`readyForMigrationReview`、`blockingReasons`、next owner/evidence action 和 offline/no-auth/no-writeback 边界。`flutterTaskReadinessGate` 的 scope 必须是 `flutter_task_migration_readiness`；缺 owner/evidence 文件，或任一当前 task 没有真实 owner/team、owner 未 blocked、真实 reviewer/evidenceRefs、`status = done`、`result = passed` 且 evidence 未 blocked 时返回退出码 2，并输出 `readyTaskIds[]`、`blockedTaskIds[]`、`ownerGapTaskIds[]`、`evidenceGapTaskIds[]`、`ownerAndEvidenceGapTaskIds[]` 和 `failedTaskIds[]`。该门禁只覆盖当前 Flutter migration task，不把 stale owner/evidence mapping 伪装成当前 task 失败；stale 映射仍由 owner/evidence readiness 缺口表保留。该能力不运行 Flutter/DevEco/Hvigor/Gradle，不验证 evidenceRefs 文件真实存在，不生成插件代码，不写回项目，不签名、不提交应用。

本轮继续把 Flutter Platform Channel 从“任务清单”推进到“Dart 合同与 OHOS 实现证据矩阵”。`materials` 必须生成 `flutterMigration.channelContracts[]`，并支持 `flutter-channel-contracts-jsonl|flutter-channel-contracts-csv`。每行必须使用 `recordType = "flutter_channel_contract"`、`schemaVersion = "flutter-channel-contract.v1"`，保留 `contractId`、`channelType`、`channelName`、`viewType`、`contractState`、`implementationReady`、`ohosImplementationCount`、`ohosImplementationKinds`、`dartEvidenceRef`、`ohosEvidenceRefs`、`contractAction`、`reviewChecklist`、`testMatrix` 和 offline/no-auth/no-writeback 边界。migration task 必须能回链 `channelContractId`、`channelContractState` 和 `channelImplementationReady`，方便脚本从任务跳到合同缺口。该能力只读本地 Dart/ArkTS/ETS 证据，不运行 Flutter、DevEco/Hvigor 或真机测试，不生成插件代码、不写回项目、不签名、不提交应用。

本轮继续把 SDK 本地源码运行时信号从“看到 API 使用”推进到“最低闭环可复核”。`materials` 必须为统计/埋点、崩溃诊断和广告变现 SDK 生成 `runtimeValidationReview`，基于本地 `runtimeSignals[]` 判断是否具备事件或异常触发、采集/上传开关、广告初始化/加载和请求配置等最低闭环证据。广告请求配置必须看到 `MobileAds.setRequestConfiguration(...)` 这类已应用配置调用，不能只因为构造了 `RequestConfiguration.Builder` 或设置了儿童/未成年/个性化广告 Builder 字段就算通过。交接清单还应暴露 analytics 同意态控制、Crashlytics 未发送报告用户控制和广告隐私配置等本地源码信号，帮助负责人复核同意态、撤回、脱敏、无数据/无广告降级和披露材料。缺失最低闭环信号时必须输出 issue，并进入 `sdk_runtime` Android validation task。该能力只读本地静态源码，不执行 SDK、不发送埋点/崩溃/广告请求、不读取设备或广告标识、不判断隐私合规通过、不创建外部工单、不自动提交应用。

本轮新增 Android validation tasks 交接表导出。`materials` 必须把 SDK runtime、Android/IAP/OAuth/WebView/地图/定位/分享/推送/后台任务/存储/媒体/设备能力/安全认证的 `validationReview.issues[]` 或 `runtimeValidationReview.issues[]` 去重成 `androidValidationTasks[]`，并支持 JSONL/CSV 导出。每行必须保留稳定 taskId、类别、优先级、状态、ownerRole、本地证据、required/present signals、触发证据、下一步动作、验收口径、测试矩阵和 offline/no-auth/no-writeback 边界；它只服务离线派工和复核，不创建外部工单、不写回仓库、不执行 Gradle/DevEco 或上架动作。

本轮继续把 Android validation tasks 从“可导出清单”推进到“可分派团队行动项”。`materials` 必须支持 `--task-owners-template` 从当前 taskId 生成本地负责人模板，支持 `--task-owners <owners.json>` 合并 owner/team/status/priority/notes，支持 `--fail-on-task-owner-gaps` 在缺负责人文件、未分配、`TODO_*` 占位或 stale taskId 映射时返回退出码 2，并支持 `android-validation-task-owner-readiness-jsonl|android-validation-task-owner-readiness-csv` 把负责人缺口导出成缺口级本地交接表。该能力只读取和输出本地 JSON 元数据，不创建外部工单、不自动分配真实用户、不写回仓库、不执行 Gradle/DevEco 或上架动作。

本轮继续把 Android validation tasks 从“缺口级派工表”推进到“任务级状态板”。`materials` 必须支持 `android-validation-task-readiness-jsonl|android-validation-task-readiness-csv`，一行一个当前 Android validation task，同时合并 task owner 和 task evidence 元数据，输出 owner 是否就绪、evidence 是否关闭、`readinessState`、`readyForReleaseReview`、`blockingReasons`、owner/evidence 下一步动作和 offline/no-auth/no-writeback 边界。该状态板只描述本地人工复核前的任务状态，不保留 stale owner/evidence 映射；stale 映射仍由 owner/evidence readiness 缺口表负责，且 CLI 不创建外部工单、不自动分配、不运行测试、不执行 Gradle/DevEco 或上架。

本轮继续把 Android validation task readiness 从“能看见状态”推进到“能成为发布前本地门禁”。`materials` 必须支持 `--fail-on-task-readiness-gaps`，当任一当前 Android validation task 缺真实 owner/team、owner blocked、缺真实 reviewer/evidenceRefs、evidence 未 done/passed、evidence blocked 或缺 owner/evidence 文件时返回退出码 2，并输出 `androidValidationTaskReadinessGate`。gate 必须按状态输出 `readyTaskIds`、`blockedTaskIds`、`ownerGapTaskIds`、`evidenceGapTaskIds` 与 `ownerAndEvidenceGapTaskIds`，让脚本无需再解析 JSONL 状态板即可定位可复核任务、缺口任务和 blocked 任务。该门禁只证明本地元数据已具备人工发布前复核条件，不运行真机测试、不伪造验收、不写回仓库、不处理证书、不自动提交应用。

本轮继续加固 Android validation task 本地交付包：负责人门禁必须把真实 `team` 也作为 assignment ready 的必要条件，避免只有个人 owner、没有团队归属的任务误过发布前复核；`materials-bundle-manifest.json` 必须新增结构化 `gates.androidValidationTaskOwner`、`gates.androidValidationTaskEvidence` 和 `gates.androidValidationTaskReadiness`，让本地脚本、CI 或负责人不打开完整 materials JSON 也能判断 bundle 中哪些门禁启用、是否通过、失败数量和失败 taskId。该 manifest 仍只是本地交付目录索引，不代表测试执行、签名、审核或上架状态。

本轮继续加固本地 Android validation 元数据解析：`--task-owners` 和 `--task-evidence` 读取 JSON 时必须 trim 字符串字段，空白 `owner`、`team`、`reviewer` 不得被当作真实负责人或验收人。带前后空格的真实值应被规范化后进入 JSON、JSONL/CSV、Markdown、bundle manifest 和 gate 摘要；纯空白值必须表现为缺失，并让 owner/evidence/readiness 门禁失败。该能力只清洗本地交接元数据，不校验引用文件真实存在、不执行测试、不写回 owners/evidence 文件。

本轮继续加固本地 Android validation 元数据 schema 合同：`--task-owners` 只能读取 `schemaVersion = "android-validation-task-owners.v1"`，`--task-evidence` 只能读取 `schemaVersion = "android-validation-task-evidence.v1"`。缺失或错误 schemaVersion 必须在合并 owner/evidence 元数据前返回稳定 `invalid_config` JSON 错误，避免错误版本、错误文件类型或非本工具模板文件参与发布前 readiness 门禁。该校验只确认本地元数据格式版本，不证明 owner、team、reviewer 或 evidenceRefs 的组织真实性。

本轮继续加固本地 Android validation evidence 引用边界：`--task-evidence` 中非占位 `evidenceRefs[]` 必须是当前项目内的相对本地引用，不能是 URL、绝对路径或通过 `../` 解析到项目外的路径。非法引用必须在合并 evidence 元数据和计算 evidence/readiness gate 前返回稳定 `invalid_config` JSON 错误。该校验只防止远程或错项目引用混入本地验收元数据，不检查引用文件是否真实存在、不读取文件内容、不执行测试、不上传证据。

本轮继续把 Android validation tasks 从“有人负责”推进到“有本地验收证据可关闭”。`materials` 必须支持 `--task-evidence-template` 从当前 taskId 生成本地证据模板，支持 `--task-evidence <evidence.json>` 合并 status/result/reviewer/evidenceRefs/notes，支持 `--fail-on-task-evidence-gaps` 在缺 evidence 文件、缺 task 记录、`TODO_*` 占位、open/blocked/failed 或 stale taskId 映射时返回退出码 2。该能力只读取和输出本地 QA/迁移证据元数据，不运行真机测试、不伪造验收、不写回仓库、不执行 Gradle/DevEco 或上架动作。

本轮继续把单项目 materials 从“单个输出文件”推进到“本地交付包”。`materials --bundle-out <dir>` 必须一次性写出 materials JSON、materials Markdown、Flutter migration task JSONL/CSV、RN task JSONL/CSV、DevEco/Hvigor build-log task JSONL/CSV、DevEco/Hvigor build-log owner workload JSONL/CSV、Android validation task JSONL/CSV、Android validation task readiness JSONL/CSV、Android validation task owner readiness JSONL/CSV、Android validation task evidence readiness JSONL/CSV 和 manifest，让迁移负责人、构建负责人、QA 或本地脚本拿到同一目录即可复核。manifest 只描述本地文件清单、关键计数、Flutter migration task 计数、DevEco/Hvigor build-log task 计数、DevEco/Hvigor build-log owner workload 计数、task readiness 计数和 owner/evidence readiness 缺口计数边界，不代表签名、发布、审核通过或外部同步状态。

本轮继续把 RN migration tasks 从“可导出清单”推进到“可分派本地行动项”。`materials` 必须支持 `--react-native-task-owners-template` 从当前 RN migration taskId 生成本地负责人模板，支持 `--react-native-task-owners <owners.json>` 合并 owner/team/status/priority/notes，支持 `--fail-on-react-native-task-owner-gaps` 在缺负责人文件、未分配、`TODO_*` 占位、缺真实 owner/team 或 stale taskId 映射时返回退出码 2，并支持 `react-native-task-owner-readiness-jsonl|react-native-task-owner-readiness-csv` 把 RN 负责人缺口导出成缺口级本地交接表。该能力只读取和输出本地 JSON 元数据，不创建外部工单、不自动分配真实用户、不写回仓库、不运行 Metro/Gradle/Xcode/DevEco 或上架动作。

本轮继续把 RN migration tasks 从“可分派本地行动项”推进到“有本地证据可关闭并进入迁移复核”。`materials` 必须支持 `--react-native-task-evidence-template` 从当前 RN migration taskId 生成本地证据模板，支持 `--react-native-task-evidence <evidence.json>` 合并 status/result/reviewer/evidenceRefs/notes，支持 `--fail-on-react-native-task-evidence-gaps` 在缺 evidence 文件、缺 task 记录、`TODO_*` 占位、空白 reviewer、open/blocked/failed 或 stale taskId 映射时返回退出码 2，并支持 `react-native-task-evidence-readiness-jsonl|react-native-task-evidence-readiness-csv` 把证据缺口导出成缺口级本地交接表。`materials` 还必须支持 `react-native-task-readiness-jsonl|react-native-task-readiness-csv` 和 `--fail-on-react-native-task-readiness-gaps`，把 owner 与 evidence 两条本地元数据合同合并成一行一个 RN task 的迁移复核状态板。该能力只验证本地元数据格式和路径边界，不运行 Metro/Gradle/Xcode/DevEco，不检查 evidenceRefs 文件真实存在，不创建外部工单，不写回仓库，不提交应用。

本轮新增 ArkTS API/import 识别：鸿蒙项目风险不只藏在 `module.json5` 和依赖里，也藏在 ArkTS/TS 源码直接调用的系统能力。工具必须识别 `@ohos.*`、`@kit.*` 相关 import 和典型 API 调用，例如 WebView、定位、相机/相册、录音/麦克风、文件、推送、支付/IAP，并把它们转成权限、隐私、真机测试和替代方案清单。

本轮继续把 ArkTS API 清单从“能看见账号登录”推进到“能交接账号材料”。当 HarmonyOS 项目中出现 `@kit.AccountKit`、账号授权、登录或认证类 ArkTS API/import 时，`scan` 必须识别 `账号登录` 能力；`materials` 必须同步生成账号登录/OAuth 迁移清单，并把 ArkTS import/call 证据写入 `accountAuthChecklist[].arktsApiUsages[]`，避免只有 Android 依赖或深链回跳才有账号交接项。该能力只读取本地 ArkTS 源码，不执行登录、不请求 OAuth token、不读取 session、不访问账号服务、不创建工单、不替开发者完成账号接入或上架审核。

本轮继续把 ArkTS 账号登录从“交接材料”推进到“闭环证据缺口”。真实迁移中，`@kit.AccountKit`、`HuaweiIDProvider`、`AuthenticationController` 或 `executeRequest` 只能证明项目有账号登录入口；如果本地仓库看不到 ID token/auth code/access token、token/session 持久化或刷新、服务端校验、退出登录或撤销授权等闭环信号，账号负责人仍需要补一轮账号提供方、服务端会话、弱网取消、退出解绑和多设备验收。工具必须把 ArkTS AccountKit 入口纳入 `accountAuthValidationSignals[]` / `accountAuthValidationIssues[]`，在 `identity.account_auth_validation_evidence` 与 `accountAuthChecklist[].validationReview` 中保留 `sourceLanguage = "arkts"`、`arktsApiUsage`、required/present signals 和本地文件行号。该能力只读取本地 ArkTS 源码，不执行登录、不请求 OAuth token、不读取 session、不访问账号服务、不探测服务端、不判断业务一定缺失账号闭环、不替开发者完成账号接入或上架审核。

本轮继续把 ArkTS 通知/推送从“API 清单”推进到“闭环证据缺口”。`@ohos.notificationManager` 或 `notificationManager.requestEnableNotification()` 只能证明项目有通知授权或通知入口，不能证明已经具备通知展示、点击路由、关闭通知降级、离线弱网、重复消息或目标真机矩阵。工具必须把 ArkTS notification API 纳入 `androidNotificationSignals[]` 的 `sourceLanguage = "arkts"` 行、`notificationPushValidationSignals[]` / `notificationPushValidationIssues[]`，并用 `arkts.notification_push_validation_evidence` 输出独立 finding；ArkTS-only 样例不得触发 `android.notification_push_migration` 或 `android.notification_push_validation_evidence`。该能力只读取本地 ArkTS 源码，不发送推送，不注册厂商云，不读取或导出 push token，不探测设备通知开关，不判断线上到达率，不替开发者完成推送接入或上架审核。

本轮继续把 ArkTS WebView/ArkWeb 从“API 清单”推进到“闭环证据缺口”。`@ohos.web.webview`、`WebviewController` 或 `Web(...)` 只能证明项目有内嵌网页入口，不能证明已经具备导航 allowlist、JSBridge 校验、文件选择/下载、cookie/session、安全策略、错误恢复或目标真机回归。工具必须把 ArkTS Web/ArkWeb API 纳入 `androidWebViewSignals[]` 的 `sourceLanguage = "arkts"` 行、`webViewValidationSignals[]` / `webViewValidationIssues[]`，并用 `arkts.webview_validation_evidence` 输出独立 finding；ArkTS-only 样例不得触发 `android.webview_validation_evidence`。该能力只读取本地 ArkTS 源码，不执行 WebView/ArkWeb，不访问 URL，不调用 JavaScript，不上传或下载文件，不读取 cookie/token，不判断安全合规结论，不替开发者完成 ArkWeb 接入或上架审核。

本轮继续把 ArkTS 相机/相册/媒体选择从“API 清单”推进到“拍摄/选择闭环证据缺口”。`@ohos.multimedia.camera`、`@ohos.file.photoAccessHelper`、`camera.getCameraManager(...)` 或 `photoAccessHelper.getPhotoAccessHelper(...)` 只能证明项目有相机、相册或媒体选择入口，不能证明已经具备 Picker 结果处理、拍摄输出、相机会话生命周期、媒体 URI/asset 处理、EXIF/隐私治理、MIME/大小校验、取消/BusinessError/权限拒绝恢复或目标真机回归。工具必须把 ArkTS camera/photoAccessHelper API 纳入 `androidMediaSignals[]` 的 `sourceLanguage = "arkts"` 行、`mediaPickerValidationSignals[]` / `mediaPickerValidationIssues[]`，并用 `arkts.media_picker_validation_evidence` 输出独立 finding；ArkTS-only 样例不得触发 `android.media_picker_migration` 或 `android.media_picker_validation_evidence`。该能力只读取本地 ArkTS 源码，不打开相机，不读取照片/视频，不触发权限弹窗，不执行 SDK，不抽取 EXIF 内容，不上传媒体，不替开发者完成拍摄/Picker 接入或上架审核。

本轮继续把 ArkTS 音频/麦克风从“API 清单”推进到“录音闭环证据缺口”。`@ohos.multimedia.audio`、`audio.getAudioManager(...)`、`AudioCapturer` 或 `AVRecorder` 只能证明项目有音频/麦克风入口，不能证明已经具备 MICROPHONE 授权/拒绝处理、录音开始/停止、资源释放、BusinessError/中断恢复、格式/时长/大小治理、录音提示/隐私材料或目标真机麦克风矩阵。工具必须把 ArkTS audio API 纳入 `audioMicrophoneSignals[]` 的 `sourceLanguage = "arkts"` 行、`audioMicrophoneValidationSignals[]` / `audioMicrophoneValidationIssues[]`，并用 `arkts.audio_microphone_validation_evidence` 输出独立 finding；materials 必须生成 `audio_microphone` validation task。该能力只读取本地 ArkTS 源码，不请求麦克风权限，不录音，不打开文件，不触发权限弹窗，不执行 SDK，不替开发者完成录音接入或上架审核。

本轮继续把 ArkTS 网络请求从“API 清单”推进到“HTTP/弱网闭环证据缺口”。`@ohos.net.http`、`http.createHttp(...)` 或 `httpRequest.request(...)` 只能证明项目有网络请求入口，不能证明已经具备 responseCode/status/body 解析、BusinessError/断网/DNS/证书/超时恢复、重试退避和幂等、httpRequest.destroy/cancel 资源释放、HTTPS/域名/header/token 治理、上传下载限制或 Wi-Fi/蜂窝/弱网/飞行模式真机矩阵。工具必须把 ArkTS network API 纳入 `networkRequestSignals[]` 的 `sourceLanguage = "arkts"` 行、`networkRequestValidationSignals[]` / `networkRequestValidationIssues[]`，并用 `arkts.network_request_validation_evidence` 输出独立 finding；materials 必须生成 `network_request` validation task。该能力只读取本地 ArkTS 源码，不发送 HTTP 请求，不扫描 URL，不读取 token/cookie/session，不执行 SDK，不创建外部工单，不替开发者完成网络接入或上架审核。

本轮继续把 ArkTS IAP/Purchase Kit 从“API 清单”推进到“购买闭环证据缺口”。`@kit.IAPKit`、`iap.createPurchase(...)` 或同类购买调用只能证明项目有 IAP 入口，不能证明已经具备商品/订单上下文、购买结果处理、确认/消耗/finish、purchaseToken/orderId 或 receipt 绑定、服务端票据校验、权益发放、恢复购买、退款/订阅治理或 IAP 沙盒/目标真机矩阵。工具必须把 ArkTS IAP API 纳入 `iapValidationSignals[]` / `iapValidationIssues[]`，保留 `sourceLanguage = "arkts"` 和 `arktsApiUsage`，并用 `arkts.iap_validation_evidence` 输出独立 finding；materials 必须生成 `iap` validation task。该能力只读取本地 ArkTS 源码，不执行支付，不跑沙盒购买，不读取 token/order/session，不探测后端，不创建外部工单，不判断合规或可上架，不替开发者完成 IAP 接入或提交审核。

本轮继续把 ArkTS 蓝牙/BLE/NFC/扫码从“API 清单”推进到“设备/外设闭环证据缺口”。`@ohos.bluetooth.*`、`@ohos.nfc.*`、`@kit.ScanKit`、`ble.startBLEScan(...)`、`ble.createGattClientDevice(...)`、`nfc.getNfcTagInfo(...)` 或 `scanBarcode(...)` 只能证明项目有设备能力入口，不能证明已经具备权限状态处理、蓝牙/NFC 不可用降级、BLE scan callback、GATT 连接读写/通知/断连清理、NFC Tag 错误恢复、扫码成功/失败/取消或目标真机/外设矩阵。工具必须把 ArkTS 设备能力 API 纳入 `androidDeviceCapabilitySignals[]` 中 `sourceLanguage = "arkts"` 的行，生成 `deviceCapabilityValidationIssues[]` 中 `sourceLanguage = "arkts"` 的缺口，并用 `arkts.device_capability_validation_evidence` 输出独立 finding；materials 必须生成 `device_capability` validation task。该能力只读取本地 ArkTS 源码，不请求权限，不扫描或连接蓝牙设备，不读取 NFC Tag，不打开相机，不执行 Scan Kit，不创建外部工单，不判断硬件可用性、不替开发者完成真机验收或上架审核。

本轮新增证据抬升：对 high/critical 规则，只有官方字段定义还不够。ArkTS 权限映射、AppScope/icon/label、build-profile/Hvigor/DevEco 等高返工面必须补充真实 issue 或开发者社区反馈来源，让 `sources coverage` 能区分“规范上应该检查”和“开发者确实踩过坑”的规则。

本轮继续证据抬升：Android 原生迁移源、AndroidManifest 权限、地图/后台定位、文件/相册访问和推送能力也必须接入真实反馈来源。规则输出要能说明这些风险来自开发者真实迁移、上线和真机验证摩擦，而不是只来自平台文档字段。

本轮补齐 SDK 风险矩阵官方证据边界：`dependency.sdk_matrix_risk` 不能伪称官方存在同名矩阵。官方来源用于证明 HarmonyOS SDK 能力入口、上架提交和开发者测试这些平台约束；外置矩阵负责把第三方 SDK 依赖映射到迁移、上架、商业化和真机验证风险；社区与仓库 issue 继续证明真实迁移摩擦。

本轮继续收敛 P2 证据缺口：低/中风险规则也不能长期停留在“只有规范，没有真实反馈”。鸿蒙工程结构、依赖版本可复现、锁文件覆盖和锁文件内容一致性必须补入可复核的开发者问题、社区经验或仓库 issue，让当前规则集的 `sources coverage` 不再生成调研任务。

本轮新增上线硬化：来源证据门禁不能只停留在单独命令和发布脚本里。`init --ci` 生成的团队工作流必须先执行 `sources coverage --json --fail-on-gaps` 并留存 `harmonyos-source-coverage.json`；`verify` 必须本地检查当前规则库证据门禁和 CI 文件中的来源证据门禁，防止规则证据退化但团队接入仍显示通过。

本轮新增发布可审计清单：安装后的 CLI 必须能用 `manifest --json` 输出机器可读产品清单，说明包名、版本、二进制名、命令面、包文件边界、发布门禁、规则/来源统计和来源证据门禁状态。交接方不应只靠 README 或源码目录判断这个包是不是可上线形态。

本轮新增自动项目画像：开发者接入工具的第一问不是“请填写项目画像”，而是“这个目录到底是什么项目”。CLI 必须提供 `profile <projectPath>`，复用 scanner 对真实文件的读取结果，自动输出技术栈、迁移源、鸿蒙工程结构、权限/隐私、SDK/依赖、商业化、React Native 桥接、ArkTS API 和真机测试面。该画像必须带证据文件和置信度，作为 `scan`、`materials` 和团队决策的入口。

本轮新增产品状态自审计：工具不能只靠 `backlog.md` 或 README 说明“已经做到哪一步”。安装后的 CLI 必须提供 `roadmap`，用机器可读 JSON 输出当前产品能力、发布自检门禁、证据来源覆盖、已知边界和下一阶段路线。`roadmap` 只读取随包发布的元数据、命令面、规则库和来源覆盖结果，不扫描用户项目，也不伪造最近一次测试已经执行。

本轮新增本地历史索引：`compare` 能对比两份报告，但团队复盘通常面对的是一个目录里的多次 scan 产物。CLI 必须提供 `history <reportsDir>`，读取已有 scan JSON 报告序列，按时间生成连续版本差异、最新回归门禁和 Markdown 交接摘要。该能力仍然是本地文件能力，不做账号、数据库、云端看板或跨项目 SaaS。

本轮新增多项目历史聚合：`history` 只能回答单个项目是否变好或变坏，但团队负责人还需要横向判断多个迁移项目中谁最危险、谁最新回归、哪些规则在多个项目反复出现。CLI 必须提供 `portfolio <historiesDir>`，只读取多个既有 `history --json` 输出文件，生成跨项目风险排行、最新回归门禁和重复新增规则摘要。该能力仍然是本地文件聚合，不扫描项目、不上传报告、不做账号、角色、共享空间或 Web/SaaS 看板。

本轮继续增强多项目聚合的团队可执行性：只有“哪个项目危险”还不够，负责人还需要知道“谁负责、当前阶段、优先级、仓库位置，以及失败后该把哪条缺口派给谁处理”。`portfolio` 必须支持可选 `--owners <owners.json>`，读取本地负责人映射并合并到项目摘要、排序报告、owner 覆盖统计、owner workload 负载摘要和 `ownerReadinessItems[]` 交接缺口清单中；还必须支持 `--owners-template`，直接从 histories 目录生成可编辑 owners 模板，避免负责人手写 history 文件 ID。owners 文件中的 project ID 若不再匹配当前 histories，必须作为 stale 映射暴露，不能静默吞掉；`TODO_*` 模板占位必须作为 placeholder 暴露，不能算作真实 owner 分配。`--fail-on-owner-gaps` 必须把缺 owners 文件、未分配、placeholder 和 stale 映射变成显式 owner readiness 门禁失败，同时用 `ownerReadinessItems[]` 给出 projectId、风险摘要、建议优先级、失败原因和下一步动作。`--format owner-workload-jsonl|owner-workload-csv` 必须把 owner workload 负载摘要导出成一行一个 owner/未分配负载桶，服务本地排期和表格汇总。`--bundle-out <dir>` 必须把组合项目评审需要的 Markdown、JSON、项目表、owner workload 排期表、owner readiness 任务表和 bundle manifest 一次性写入本地交付目录，减少负责人多命令拼接交接材料的摩擦。该 owners 文件和 bundle 目录只是本地交付元数据，不创建账号，不做鉴权，不上传，不写回文件，也不改变 history/scan 报告合同。

## 2. 第一性原理

鸿蒙生态扩张的瓶颈不是“缺一个网页工具”，而是开发者迁移时面对的不可控成本。

```text
迁移动机 = 预期收益 - 迁移成本 - 审核返工成本 - 维护成本 - 不确定性风险
```

本工具只解决一个核心问题：把不确定性风险变成可审计证据、优先级和下一步行动。

## 3. 用户

第一用户：

- 正在把 Android / Flutter / React Native / uni-app 应用迁到鸿蒙的开发者。
- 接鸿蒙迁移外包单的小团队。
- 需要上架前预检的独立开发者。

非第一用户：

- 只学习语法的新手。
- 只想看生态资讯的人。
- 试图绕过审核、绕过系统权限或做灰区兼容的人。

## 4. 命令契约

### 4.0 顶层帮助与版本

安装后的 CLI 必须能直接自描述：

- `harmonyos-radar --help` / `harmonyos-radar -h` 输出 Usage、命令列表和示例。
- `harmonyos-radar --version` / `harmonyos-radar -V` 输出与 `package.json` 一致的版本号。
- `harmonyos-radar version --json` 输出机器可读版本摘要。
- 顶层版本号不得在源码中手写漂移，必须来自包元数据。

### 4.0A 机器可读错误契约

当命令进入 JSON 模式时，失败路径也必须是稳定机器协议，不能退回人类 stderr 文本。JSON 模式包括显式 `--json`，以及显式 `--format json`。

失败输出必须满足：

- stdout 输出一个可 `JSON.parse` 的对象，形态为 `{ "ok": false, "error": { "code": "...", "message": "..." } }`。
- stderr 不输出人类日志，避免 CI、Codex 或其他自动化消费者读取到混杂流。
- 退出码非 0；参数、路径、配置、规则 ID 等错误默认返回 1，扫描门禁类失败仍按对应命令约定返回 2。
- `error.code` 使用稳定枚举，至少覆盖 `unknown_flag`、`unknown_command`、`missing_argument`、`missing_flag_value`、`unknown_rule`、`invalid_config`、`invalid_report`、`invalid_project_path`、`invalid_output_path`、`write_conflict`、`unsupported_format`、`cli_error`。
- `error.message` 可以给开发者定位问题，但必须脱敏明显 token、Bearer、api key、authorization、password、secret 等值。

非 JSON 模式可以继续向 stderr 输出人类可读错误。

### 4.0B 输出管道健壮性

CLI 必须适合 CI、shell 管道和脚本消费者。若下游消费者提前关闭 stdout 或 stderr，例如 `harmonyos-radar scan <project> --json | Select-Object -First 1`，CLI 不应泄漏 Node.js `EPIPE`、`ECONNRESET` 或 `ERR_STREAM_DESTROYED` 栈，也不应把 broken pipe 当成扫描业务失败。

输出管道契约：

- stdout/stderr 写入时必须安装错误处理器。
- `EPIPE`、`ECONNRESET` 和 `ERR_STREAM_DESTROYED` 视为消费者提前关闭管道，安全退出 0。
- 非管道类输出错误不得被吞掉，仍应暴露为真实异常。
- 该契约不改变 `scan`、`materials`、`sources`、`compare`、`history`、`portfolio` 等命令的业务输出，只保护输出消费者提前关闭时的退出行为。

### 4.1 `harmonyos-radar doctor`

检查 CLI 是否可用，输出版本、Node 版本、当前工作目录、包名、二进制名、规则数量和来源数量。`doctor --json` 必须可用于安装后烟测，帮助判断运行的是正确 npm 包和正确 CLI 入口。

`doctor --json` 还必须执行离线健康检查，不扫描用户项目、不联网、不要求账号或 token。输出必须包含：

- `ok`：所有阻断检查通过时为 true。
- `summary`：`passed`、`failed`、`warnings`。
- `checks[]`：每项包含 `id`、`status = pass | fail | warn`、`message` 和可选 `details`。
- `runtime`：`node`、`cwd`、`packageRoot`、`offline = true`、`authRequired = false`。

默认检查至少包括 CLI 入口可用、`package.json` 元数据一致、`package.json.files` 发布边界覆盖运行路径且未声明本地副产物、`CHANGELOG.md` 顶部版本与 `package.json.version` 一致、发布门禁脚本与必跑命令已声明、`release:check` 聚合门禁已声明、运行必需路径存在、SDD 文档存在且非空、规则库非空、来源注册表非空、来源覆盖门禁通过。若出现 fail，命令返回非 0；warn 不阻断。

### 4.1A `harmonyos-radar manifest`

输出安装包的机器可读产品清单。`manifest` 不扫描用户项目、不联网、不执行 `npm pack`，只读取随包发布的元数据、规则库和来源注册表。

`manifest --json` 必须包含：

- `packageName`、`bin`、`version`、`main`、`license`、`engines`。
- `commands[]`：当前稳定命令面，至少包含 `doctor`、`manifest`、`roadmap`、`profile`、`compare`、`history`、`portfolio`、`init`、`verify`、`scan`、`materials`、`rules`、`sources`、`explain`。
- `packageBoundary`：来自 `package.json.files` 的发布文件边界、必须包含的运行目录、必须排除的测试/调研/临时产物边界。
- `releaseGates`：发布前必须跑的脚本和命令，例如 `npm run check`、`npm test`、来源审计、来源覆盖门禁、pack dry-run、release smoke 和 `npm run release:check` 聚合门禁。
- `ruleCoverage`：当前随包发布规则库的机器可读覆盖摘要，至少包含 `totalRules`、`bySeverity`、`byArea`、`byImpact` 和 `releaseReadiness`。`byArea` 必须覆盖 `migration`、`submission`、`commercial`、`testing` 四类规则域；`byImpact` 必须覆盖 `migration`、`submission`、`deviceTesting` 三类影响面。每个域必须包含 `ruleCount`、`highOrCriticalRuleCount` 和 `ruleIds[]`，让交接方不用读源码也能判断工具当前适合处理哪些风险面。
- `evidence`：规则数、来源数、真实反馈来源数、来源覆盖 `gate.ok`、`failedChecks[]` 和 `researchTaskCount`。

`manifest --json` 必须可在 tarball 安装后的临时 consumer 项目中运行，用于发布烟测和交接审计。它不是安全签名，也不替代 `npm pack --dry-run --json`，但必须把包边界和证据门禁用稳定 JSON 暴露出来。

### 4.1B `harmonyos-radar profile <projectPath>`

自动生成项目画像。`profile` 必须扫描真实项目目录，不联网、不执行构建、不要求账号、不要求用户填写项目类型或能力清单。

支持参数：

- `--json`：输出稳定 JSON。
- `--format json|markdown`：指定输出格式，默认 json。
- `--out <file>`：写入画像文件。
- `--max-files <n>`：限制扫描文件数量，默认 5000。

`profile --json` 必须包含：

- `manualInputRequired = false`、`offline = true`，明确画像来自本地文件推断。
- `summary`：至少包含 `primaryStack`、`stacks[]`、`confidence`、`detectedFileCount`、`dependencyCount`、`permissionCount`、`sensitivePermissionCount`、`riskSurfaceCount`、`findingCount`、`maxSeverity`。
- `stacks[]`：每个技术栈包含 `name`、`confidence = high | medium | low`、`signals[]` 和 `evidence[]`。
- `surfaces[]`：按迁移/上架决策面输出 `id`、`title`、`status = present | absent | review`、`confidence`、`facts`、`evidence[]` 和 `nextActions[]`。首批必须覆盖 HarmonyOS 工程结构、Android 迁移源、权限与隐私、SDK/依赖、账号登录/OAuth、商业化、React Native 桥接、ArkTS API、真机测试。
- `riskSnapshot`：复用规则评估结果输出 `totalFindings`、`maxSeverity` 和 severity counts，让画像不是只有事实清单，也能快速判断是否应进入修复。
- `nextCommands[]`：给出下一步可执行命令，例如 `scan`、`materials`、`init --ci`。

`profile` 不替代 `scan` 的完整 finding，也不替代 `materials` 的上架材料清单。它是开发者接入和团队评审的第一屏，目标是用证据证明“工具已经理解项目是什么”，避免人工手填画像和泛化问卷。

### 4.1C `harmonyos-radar roadmap`

输出产品状态与路线自审计。`roadmap` 不扫描用户项目、不联网、不执行测试、不执行 `npm pack`，只读取随包发布的元数据、`data/product-roadmap.json`、命令面、规则库和来源覆盖结果。它用于交接、发布前人工复核和产品决策，不替代 `doctor`、`manifest`、`release:smoke`、`release:check` 或真实项目扫描。

`data/product-roadmap.json` 是产品状态元数据源，必须随 npm 包发布。它至少包含：

- `schemaVersion`、`reviewedAt`。
- `requiredCapabilityIds[]`：roadmap 必须覆盖的能力 ID。
- `capabilities[]`：每项包含 `id`、`title`、`status`、`requires`、`evidence[]`、`limits[]`、`nextActions[]`。
- `knownLimits[]`。
- `nextMilestones[]`。

`requires` 可声明能力所需的 `commands[]`、`scripts[]`、`packageFiles[]`、`sourceCoverageGate` 或 `ruleCoverageMin`。roadmap 可以根据当前安装包静态证据把声明为 shipped 的能力降为 partial，但不能把元数据中 planned 的能力自动升为 shipped。

支持参数：

- `--json`：输出稳定 JSON。
- `--format json|markdown`：指定输出格式，默认 json。
- `--out <file>`：写入路线状态文件。

`roadmap --json` 必须包含：

- `ok`、`packageName`、`version`、`generatedAt`、`offline = true`、`authRequired = false`。
- `productStatus`：包含 `source = "data/product-roadmap.json"`、`schemaVersion`、`reviewedAt`、`capabilityCount`、`milestoneCount` 和 `requiredCapabilityIds[]`。
- `releaseReadiness`：包含 `status`、`gateSummary` 和 `gates[]`。`gates[]` 每项包含 `id`、`status = pass | fail | warn | planned`、`evidence[]` 和 `nextAction`。roadmap 只能声明“门禁已定义/当前静态证据通过”，不能声称本次命令已经执行了 `npm test`、`npm pack`、release smoke 或 `release:check`。
- `capabilities[]`：当前产品能力清单，每项包含 `id`、`title`、`status = shipped | partial | planned`、`evidence[]`、`limits[]` 和 `nextActions[]`。首批必须覆盖发布包装、自动项目画像、真实项目扫描、报告对比、本地历史索引、多项目历史聚合、材料清单、团队 CI 接入、来源证据门禁、SARIF/action-plan、DevEco 插件和 Web/API/SaaS。
- `statusSummary`：按 shipped/partial/planned 统计能力数量。
- `knownLimits[]`：明确仍未覆盖的边界，例如不运行真实 DevEco/Gradle 构建、不做云端历史看板、不做审核规避。
- `nextMilestones[]`：给出下一阶段可执行产品推进项，不能只写泛化愿景。

发布烟测必须从安装后的 CLI 执行 `roadmap --json`，并校验当前能力、发布门禁、planned 能力和来源覆盖状态。`manifest --json` 的 `commands[]` 也必须暴露 `roadmap`。

### 4.1D `harmonyos-radar compare <baseReport.json> <currentReport.json>`

对比两份扫描 JSON 报告，输出本次新增、仍存在和已解决风险。`compare` 不扫描用户项目、不联网、不执行构建，只读取 `scan --json` 产出的报告文件。它用于本地历史复盘、版本间风险回归、CI 交接和迁移负责人排期，不替代 `scan --baseline` 的阻断逻辑。

支持参数：

- `--json`：输出稳定 JSON。
- `--format json|markdown`：指定输出格式，默认 json。
- `--out <file>`：写入对比报告。
- `--fail-on high|critical`：当新增风险达到阈值时返回非 0。

`compare --json` 必须包含：

- `ok`、`tool`、`version`、`generatedAt`。
- `baseReportPath`、`currentReportPath`。
- `summary`：包含 `baseFindings`、`currentFindings`、`newFindings`、`existingFindings`、`resolvedFindings`、`maxNewSeverity`、`newBySeverity`、`resolvedBySeverity` 和 `projectChanged`。
- `newFindings[]`、`existingFindings[]`、`resolvedFindings[]`：每项至少包含 `fingerprint`、`ruleId`、`severity`、`title`、`evidence[]`、`remediation` 和 `sourceRefs[]`。
- `gate`：包含 `failOn`、`ok` 和 `failedFindingCount`。

compare 必须使用 finding 的稳定 `fingerprint` 对比；旧报告缺 fingerprint 时，可以按 `ruleId + 主证据文件 + 行号 + 摘要` 归一化兜底。无效 JSON、缺少 findings 数组或路径缺失必须返回稳定 JSON 错误。发布烟测必须从安装后的 CLI 执行 `compare --json`，并校验新增/已解决/仍存在统计、Markdown 落盘和 `--fail-on high` 失败门禁。

### 4.1E `harmonyos-radar history <reportsDir>`

读取一个目录中的多份扫描 JSON 报告，按 `generatedAt` 和文件名排序，生成本地历史索引与连续报告差异。`history` 不扫描用户项目、不联网、不执行构建、不写数据库，只读取 `scan --json` 产出的报告文件。它用于本地版本复盘、周报交接、发布前趋势判断和团队负责人排期。

支持参数：

- `--json`：输出稳定 JSON。
- `--format json|markdown`：指定输出格式，默认 json。
- `--out <file>`：写入历史索引报告。
- `--fail-on high|critical`：只检查最新一次 transition 的新增风险；当最新新增风险达到阈值时返回非 0。

`history --json` 必须包含：

- `ok`、`tool`、`version`、`generatedAt`。
- `reportsDir`。
- `summary`：包含 `reportCount`、`transitionCount`、`firstGeneratedAt`、`latestGeneratedAt`、`latestTotalFindings`、`latestMaxSeverity`、`totalNewFindings`、`totalResolvedFindings`、`latestNewFindings`、`latestResolvedFindings`、`latestMaxNewSeverity`、`regressionTransitions`、`projectPaths[]`。
- `reports[]`：每项包含 `reportPath`、`generatedAt`、`projectPath`、`totalFindings`、`maxSeverity` 和 `counts`。
- `transitions[]`：每项包含 `fromReportPath`、`toReportPath`、`fromGeneratedAt`、`toGeneratedAt`、`summary`、`newFindings[]` 和 `resolvedFindings[]`。
- `gate`：包含 `failOn`、`scope = "latest_transition"`、`ok` 和 `failedFindingCount`。

history 必须复用 compare 的 finding 指纹对比口径。目录不存在、少于两份有效报告、无效 JSON 或缺少 `findings[]` 必须返回稳定 JSON 错误。发布烟测必须从安装后的 CLI 执行 `history --json`，并校验 transition、Markdown 落盘和 `--fail-on high` 最新回归门禁。

### 4.1F `harmonyos-radar portfolio <historiesDir>`

聚合多个项目的本地历史报告。`portfolio` 只读取一个目录中的既有 `history --json` 输出文件，每个文件代表一个项目历史；它不读取用户项目目录、不读取 scan 报告目录、不联网、不执行构建、不写数据库。它用于迁移团队负责人做跨项目排期：先修哪个项目、哪个项目最新回归、哪些规则在多个项目反复出现。

支持参数：

- `--json`：输出稳定 JSON。
- `--format json|markdown|jsonl|csv|owner-workload-jsonl|owner-workload-csv|owner-readiness-jsonl|owner-readiness-csv`：指定输出格式，默认 json。`jsonl` 和 `csv` 是项目级扁平导出；`owner-workload-jsonl` 和 `owner-workload-csv` 是 owner/unassigned 负载桶级导出；`owner-readiness-jsonl` 和 `owner-readiness-csv` 是交接缺口级导出。
- `--out <file>`：写入多项目聚合报告。
- `--bundle-out <dir>`：写入本地组合项目交付包，固定包含 `portfolio.json`、`portfolio.md`、项目级 JSONL/CSV、owner-workload JSONL/CSV、owner-readiness JSONL/CSV 和 `portfolio-bundle-manifest.json`；不能与 `--out` 或 `--owners-template` 同时使用。
- `--fail-on high|critical`：只检查各项目最新一次 transition 的新增风险；当任一项目最新新增风险达到阈值时返回非 0。
- `--fail-on-owner-gaps`：只检查 owner readiness；当缺 owners 文件、存在未分配项目、存在 placeholder owner/team 或 stale owner key 时返回非 0。
- `--owners <owners.json>`：可选本地负责人映射文件，把 owner/team/status/priority/repo/notes 合并到项目输出中。
- `--owners-template`：生成 owners JSON 模板，输出 `schemaVersion`、`generatedAt`、`historiesDir`、`projectCount` 和按 history 文件 ID 填好的 `projects`。模板中的 owner/team 是 `TODO_*` 占位，status/priority 为本地风险建议，必须由负责人确认后再用于 `--owners`。

`owners.json` 必须是 JSON 对象，形态为：

```json
{
  "schemaVersion": "portfolio-owners.v1",
  "historiesDir": "C:/path/to/portfolio-histories",
  "projects": {
    "project-a-history": {
      "owner": "alice",
      "team": "client",
      "status": "active",
      "priority": "P0",
      "repo": "https://example.com/app.git",
      "notes": "entry files first"
    }
  }
}
```

owners 文件必须先声明 `schemaVersion = "portfolio-owners.v1"`，且 `historiesDir` 必须匹配当前 `portfolio <historiesDir>`；缺失或错误 schemaVersion，以及缺失、空白、非字符串或错目录 `historiesDir` 都属于本地元数据合同错误，必须在合并 owner 元数据和计算 owner/readiness gate 前返回稳定 `invalid_config`。带前后空白但指向当前 histories 目录的 `historiesDir` 必须被 trim/规范化后接受。`projects` 必须是对象，key 会先 trim 后再匹配 `portfolio.projects[].id`；空白 projectId key 或 trim 后重复 projectId key 必须返回稳定 `invalid_config`，不得被静默计入 stale owner mapping 或覆盖。每个项目元数据字段均为可选字符串；字段若出现但为 `null`、数字、布尔值、数组或对象，必须视为非法类型；读取时必须 trim owner/team/status/priority/repo/notes 字段，纯空白字符串视为缺失；`status` 若存在必须是 `active | blocked | watch | done | unknown`，`priority` 若存在必须是 `P0 | P1 | P2 | P3 | unknown`。只有 trim 后真实非占位 `owner` 和真实非占位 `team` 同时存在时，`ownership.assignmentReady` 才能为 true 并计入 `assignedProjectCount`；缺 owner、缺 team、空白 owner/team、无 owner 匹配的项目不得报错，但必须在 `ownerCoverage.unassignedProjectIds[]` 暴露。owners 文件里不再匹配当前 histories 的 key 不得报错，但必须在 `ownerCoverage.staleProjectIds[]` 暴露；`TODO_OWNER`、`TODO_TEAM` 或其他 `TODO*` owner/team 值必须在 `ownerCoverage.placeholderProjectIds[]` 暴露，且不能计入 `assignedProjectCount`。

`portfolio --json` 必须包含：

- `ok`、`tool`、`version`、`generatedAt`。
- `historiesDir` 和可选 `ownersPath`。
- `summary`：包含 `projectCount`、`historyReportCount`、`totalReports`、`totalTransitions`、`totalLatestFindings`、`totalLatestNewFindings`、`totalLatestResolvedFindings`、`highestLatestSeverity`、`highestLatestNewSeverity`、`regressionProjectCount`、`projectPaths[]` 和 `ownerCoverage`。
- `summary.ownerCoverage`：包含 `ownersPath`、`assignedProjectCount`、`unassignedProjectCount`、`unassignedProjectIds[]`、`placeholderProjectCount`、`placeholderProjectIds[]`、`staleProjectCount`、`staleProjectIds[]`、`byStatus`、`byPriority`。
- `projects[]`：每项包含 `id`、`historyReportPath`、`reportsDir`、`projectPaths[]`、`reportCount`、`transitionCount`、`latestGeneratedAt`、`latestTotalFindings`、`latestMaxSeverity`、`latestNewFindings`、`latestResolvedFindings`、`latestMaxNewSeverity`、`regressionTransitions` 和 `topNewRuleIds[]`。
- 当提供 `--owners` 时，`projects[]`、`worstProjects[]` 和 `regressionProjects[]` 每项还必须包含 `ownership`，形态为 `{ matched, assignmentReady, placeholder, placeholderFields, owner, team, status, priority, repo, notes }`。
- 当提供 `--owners` 时，必须包含 `ownerWorkload[]`，按真实负责人和未分配项目聚合 `ownerKey`、`matched`、`owner`、`teams[]`、`byStatus`、`byPriority`、`projectCount`、`regressionProjectCount`、`latestTotalFindings`、`latestNewFindings`、`highestLatestSeverity`、`highestLatestNewSeverity` 和 `projectIds[]`；未提供 owners 时该数组为空；只要 `assignmentReady = false`，包括缺 team 或空白 owner/team，项目必须进入 `unassigned` workload，不能进入 `TODO_OWNER`、空 owner 或缺 team 的 owner 分组。
- `portfolio --format owner-workload-jsonl` 必须一行一个 `owner_workload`，包含 `generatedAt`、`historiesDir`、`ownersPath`、ownerGate 摘要、`rank`、`ownerKey`、`owner`、`matched`、项目数、回归项目数、风险摘要、`teams[]`、结构化 `byStatus`/`byPriority` 分布对象和 `projectIds[]`。
- `portfolio --format owner-workload-csv` 必须输出同等标量字段；数组字段使用 `;` 拼接，状态/优先级分布使用稳定 `key:value` 串，字段必须按 RFC 4180 风格转义双引号、逗号和换行。
- `ownerReadinessItems[]`：当提供 owners 文件或启用 `--fail-on-owner-gaps` 时输出可派工交接缺口；未进入 owner 工作流时为空。每项包含 `recordType = owner_readiness_item`、稳定 `handoffId = owner-readiness:<type>:<projectId>`、`type`、`projectId`、`historyReportPath`、风险摘要、`suggestedPriority`、owner 映射状态、`reason` 和 `action`。`type` 至少覆盖 `missing_owners_file`、`unassigned_project`、`placeholder_owner`、`stale_owner_mapping`；stale 映射必须保留 owners 文件中的 owner/team/status/priority/repo 元数据，但 `historyReportPath = null`。`handoffId` 只用于本地导出去重，不代表外部任务系统 ID、账号 ID 或权限事实。
- `worstProjects[]`：按最新最高风险、最新风险总数和最新新增风险排序的项目摘要。
- `regressionProjects[]`：最新 transition 中存在新增风险的项目摘要。
- `recurringRuleIds[]`：跨项目最新新增风险中重复出现的 ruleId 摘要，包含 `ruleId`、`projectCount`、`findingCount`、`maxSeverity` 和 `projectIds[]`。
- `gate`：包含 `failOn`、`scope = "project_latest_transitions"`、`ok`、`failedProjectCount`、`failedFindingCount` 和 `failedProjects[]`。
- `ownerGate`：包含 `enabled`、`scope = "owner_readiness"`、`ok`、`missingOwnersPath`、`failedProjectCount`、`unassignedProjectCount`、`placeholderProjectCount`、`staleProjectCount` 和 `failedProjectIds[]`。未传 `--fail-on-owner-gaps` 时 `enabled = false` 且 `ok = true`；传入后只要缺 owner 文件、未分配、缺真实 owner/team、空白 owner/team、placeholder 或 stale 映射存在，`ok = false` 且命令退出码为 2。

`portfolio --owners-template --out portfolio-owners.json` 必须写出可被 `portfolio --owners portfolio-owners.json` 读取的 JSON 文件，但不代表 owner 已经真实认领；占位 owner 必须清晰可见，且模板未经人工替换时 `assignedProjectCount` 必须为 0。`portfolio-owners.json` 与常用示例名 `portfolio-owners-template.json` 都属于工具自生成产物，不能反向制造扫描风险或发布根目录污染。`portfolio --format markdown` 必须包含 owner 覆盖、placeholder owner 映射、stale owner 映射、owner readiness 门禁、owner 交接缺口清单和 owner workload 负载摘要。`portfolio --format jsonl` 必须每行输出一个项目记录，包含 `recordType = "portfolio_project"`、`generatedAt`、`historiesDir`、`ownersPath`、`gateOk`、项目风险排序字段、`topNewRuleIds[]`、`projectPaths[]`、`ownerAssignmentReady`、`ownerPlaceholder`、`ownerPlaceholderFields[]`、`ownerReadinessId`、`ownerReadinessType`、`ownerReadinessAction` 和扁平 owner 字段。`portfolio --format csv` 必须输出表头和一行一个项目的 CSV，包含同等的项目级标量字段；数组字段使用 `;` 拼接，字段必须按 RFC 4180 风格转义双引号、逗号和换行。`portfolio --format owner-workload-jsonl` 必须一行一个 `owner_workload`，按 owner/unassigned 负载桶输出项目数、风险摘要、团队、结构化 `byStatus`/`byPriority` 分布对象和项目 ID；`portfolio --format owner-workload-csv` 必须输出一行一个 owner/unassigned 负载桶的 CSV，并把状态/优先级分布扁平化为稳定 `key:value` 串。`portfolio --format owner-readiness-jsonl` 必须一行一个 `owner_readiness_item`，包含稳定 `handoffId`，并保留 stale owner mapping；`portfolio --format owner-readiness-csv` 必须输出一行一个交接缺口的 CSV，字段覆盖 `handoffId`、`type`、`projectId`、风险摘要、建议优先级、owner 映射状态、`reason` 和 `action`。`portfolio --bundle-out <dir>` 必须把上述 JSON、Markdown、项目级导出、owner-workload 导出和 owner-readiness 导出写入同一目录，并额外写出 `portfolio-bundle-manifest.json`；默认只能写入不存在或空目录，目标目录已有 bundle 文件时必须传 `--force` 才能覆盖，目录里存在无关文件或子目录时即使传 `--force` 也必须失败且不得删除无关内容；manifest 必须使用 `portfolio-bundle.v1`，列出文件清单、风险门禁、owner workload 数量、owner readiness 门禁、交接缺口数量和本地 offline/no-auth/no-writeback 边界。

portfolio 必须校验输入文件确实是 history JSON 输出；目录不存在、少于两份 history JSON、无效 JSON、缺少 `summary`、`reports[]` 或 `transitions[]` 时，JSON 模式必须返回稳定错误。owners 文件不存在、非 JSON、缺失或错误 `schemaVersion`、缺失/空白/非字符串或错目录 `historiesDir`、缺少 `projects` 对象、空白 projectId、trim 后重复 projectId、字段类型非法、status/priority 非法时，JSON 模式必须返回稳定错误；带前后空白但匹配当前 histories 目录的 `historiesDir` 和 projectId 必须被接受。发布烟测必须从安装后的 CLI 执行 `portfolio --json`、`portfolio --owners-template --out`、`portfolio --owners <owners.json> --json`、`portfolio --owners <owners.json> --json --fail-on-owner-gaps`、`portfolio --owners <generated-template.json> --json --fail-on-owner-gaps`、`portfolio --format jsonl --out`、`portfolio --format csv --out`、`portfolio --format owner-workload-jsonl --out`、`portfolio --format owner-workload-csv --out`、`portfolio --format owner-readiness-jsonl --out`、`portfolio --format owner-readiness-csv --out` 和 `portfolio --bundle-out <dir>`，并校验跨项目统计、owners 模板、schemaVersion/historiesDir invalid_config、trimmed historiesDir 接受、trimmed projectId 接受、blank/duplicate projectId invalid_config、trimmed owner/team/status/priority 接受、missing/blank team owner gate 失败、placeholder 不计入已分配、owner 覆盖、owner workload、owner readiness 门禁、ownerReadinessItems 交接缺口、Markdown/JSONL/CSV/owner-workload/owner-readiness 导出、bundle manifest 落盘、重复写入默认失败、`--force` 覆盖已知 bundle 文件成功、脏目录即使 `--force` 也失败，以及 `--fail-on high` 多项目最新回归门禁。

### 4.2 `harmonyos-radar init <projectPath>`

初始化团队接入文件，默认在项目目录写入：

- `harmonyos-radar.config.json`
- `harmonyos-radar-baseline.json`

支持参数：

- `--config-out <file>`：指定配置文件输出路径。
- `--baseline-out <file>`：指定 baseline 输出路径。
- `--ci github|gitee|all`：同时生成 CI 工作流文件。
- `--force`：允许覆盖已存在文件；默认禁止覆盖。
- `--json`：输出机器可读初始化摘要。

`init` 必须扫描真实项目目录生成 baseline，不允许写空 baseline 冒充完成。

当使用 `--ci github` 时，默认写入 `.github/workflows/harmonyos-radar.yml`。当使用 `--ci gitee` 时，默认写入 `.workflow/harmonyos-radar.yml`。`--ci all` 必须同时写入两类工作流。CI 工作流必须调用同一个 CLI 包先执行 `sources coverage --json --fail-on-gaps --out harmonyos-source-coverage.json`，再执行真实扫描；使用生成的 `harmonyos-radar.config.json` 与 `harmonyos-radar-baseline.json`，输出 `harmonyos-source-coverage.json`、`harmonyos-radar-report.json`、`harmonyos-action-plan.md` 和 `harmonyos-radar.sarif`。来源证据门禁是第一道阻断，最后一次 SARIF 扫描的 `--fail-on high` 继续拦截新增高风险。CI 工作流引用的 config 与 baseline 必须位于项目目录内，避免生成指向本机临时路径或绝对路径的无效流水线。

默认配置必须把 `dependency.lockfile_coverage` 与 `dependency.lockfile_consistency` 提升为 `high`，让 CI 的 `--fail-on high` 真正拦截新增依赖可复现性问题。该门禁只对新增 finding 生效，历史问题仍可通过 baseline 管控。

GitHub Actions 工作流必须上传 `harmonyos-source-coverage.json`、`harmonyos-radar-report.json`、`harmonyos-action-plan.md` 和 `harmonyos-radar.sarif` 作为 artifact，并继续上传 SARIF 到代码扫描平台。即使来源证据或扫描步骤返回非 0，产物上传步骤也必须使用 `if: always()` 尽量保留证据。

### 4.3 `harmonyos-radar verify <projectPath>`

验证团队接入是否完整。`verify` 不替代 `scan`，它用于初始化后或提交 CI 文件前做本地自检，避免只生成文件但实际流水线不可用。

默认检查：

- CLI 可用，规则库非空。
- 当前规则库 `sources coverage` 证据门禁通过，且没有官方依据、真实反馈、exploratory 或调研任务缺口。
- `harmonyos-radar.config.json` 存在且能通过配置校验。
- config 必须保留依赖锁文件覆盖和内容一致性 high 门禁，避免生成了 CI 但新增锁文件问题不会阻断合入。
- `harmonyos-radar-baseline.json` 存在、可解析，且包含真实 `findings`、`summary`、`scan`。
- 使用项目内 config 与 baseline 执行真实扫描，且 `baseline.newFindings = 0`。
- 若存在 `.github/workflows/harmonyos-radar.yml`，必须引用项目内 config/baseline，生成来源覆盖 JSON、扫描 JSON、action-plan、SARIF 四类产物，并包含 `sources coverage --json --fail-on-gaps`、SARIF `--fail-on high` 门禁和 artifact/SARIF 上传步骤。
- 若存在 `.workflow/harmonyos-radar.yml`，必须引用项目内 config/baseline，生成来源覆盖 JSON、扫描 JSON、action-plan、SARIF 四类产物，并包含 `sources coverage --json --fail-on-gaps` 和 SARIF `--fail-on high` 门禁。
- 工具自生成的 config、baseline、来源覆盖报告、扫描报告、action-plan、SARIF 和 CI 文件不能造成新增 finding。

支持参数：

- `--json`：输出机器可读验证结果。
- `--config <config.json>`：指定配置文件，默认 `<projectPath>/harmonyos-radar.config.json`。
- `--baseline <report.json>`：指定 baseline 文件，默认 `<projectPath>/harmonyos-radar-baseline.json`。
- `--max-files <n>`：限制验证时的扫描文件数量，默认 5000。

输出必须包含 `ok`、`summary`、`checks[]` 和 `recommendations[]`。每个 check 包含 `id`、`status = pass | fail | warn`、`message` 和可选 `details`。只要存在 fail，命令返回非 0；warn 不阻断。

### 4.4 `harmonyos-radar scan <projectPath>`

扫描项目目录并输出报告。

支持参数：

- `--json`：输出稳定 JSON。
- `--format json|markdown|sarif|action-plan`：指定输出格式。SARIF 用于 CI 和代码扫描平台；action-plan 用于团队修复排期。
- `--out <file>`：写入报告文件。
- `--fail-on high|critical`：当发现高风险或极高风险时返回非 0 退出码。
- `--baseline <report.json>`：读取历史 JSON 报告，标记新增/已存在/已解决风险；与 `--fail-on` 同用时只对新增风险失败。
- `--config <config.json>`：读取团队配置，支持规则开关、严重级别覆盖和默认 fail-on。
- `--max-files <n>`：限制扫描文件数量，默认 5000。

### 4.5 `harmonyos-radar rules`

列出当前规则库，便于审计工具为什么会报某个风险。

每条规则必须输出 `sourceRefs[]`、解析后的 `sources[]` 和 `sourceSummary`。`sourceRefs` 是稳定来源 ID；`sources` 来自 `data/source-registry.json`，至少包含来源类型、标题、URL、用途说明、证据强度、适用范围和注册表复核日期。规则来源必须同时允许官方资料和开发者社区反馈，不得只写“经验判断”。

### 4.6 `harmonyos-radar sources`

列出来源注册表，并展示每个来源被哪些规则引用。默认输出 JSON，支持：

- `harmonyos-radar sources --json`：输出 `sources[]`、`summary`，每个来源包含 `ruleIds[]`、`ruleCount` 和 `productRefs[]`。
- `harmonyos-radar sources verify --json`：离线审计来源注册表，不访问外网。检查来源 ID 唯一、字段完整、枚举值合法、每条规则至少引用一个来源、规则引用的来源存在，以及来源是否至少被规则或产品能力引用。
- `harmonyos-radar sources coverage [--json] [--format json|markdown] [--out <file>] [--fail-on-gaps]`：输出规则证据覆盖报告，按官方规范、仓库 issue、社区反馈和内置矩阵统计每条规则的来源质量，并列出缺少官方依据或缺少真实反馈佐证的规则。

`sources verify` 输出必须包含 `ok`、`summary`、`checks[]`、`recommendations[]`。失败 check 返回非 0；仅有文档型待使用来源时属于 warn，不阻断。

`sources coverage` 必须输出 `summary`、`fieldFeedbackSources[]`、`gaps`、`researchTasks[]`、`rules[]` 和 `gate`。`fieldFeedbackSources[]` 只包含社区来源或仓库 issue 来源；普通样例仓库只算实现佐证，不算真实反馈。`researchTasks[]` 必须把缺口转成可执行调研任务，包含优先级、规则 ID、缺口类型、建议渠道和查询关键词。`gate.ok` 表示当前规则集能否作为发布前证据门禁通过；只要缺官方依据、缺真实反馈、存在 exploratory 规则或仍有调研任务，`gate.ok = false`。Markdown 输出必须包含真实反馈来源、规则证据缺口、下一步调研任务、证据门禁状态和规则覆盖明细，不能只输出来源注册表原始列表。

当传入 `--fail-on-gaps` 时，`sources coverage` 必须在 `gate.ok = false` 时返回非 0；JSON/Markdown 内容仍应正常输出或写入 `--out` 文件，方便 CI 留存证据。当前发布规则集必须通过该门禁。

### 4.7 `harmonyos-radar explain <ruleId>`

解释单条规则，输出规则标题、严重级别、领域、原因、建议、影响面和机器可读属性。用于开发者在 CI 中看到规则 ID 后快速定位修复方向。

`explain` 必须输出与扫描 finding 同口径的 `sourceRefs`、`sources` 和 `remediation`，让开发者知道规则来自官方文档、开发者反馈还是工具内置矩阵。

支持参数：

- `--json`：输出稳定 JSON，形态为 `{ "rule": ... }`。
- `--format json|markdown`：指定输出格式，默认 markdown；`--json` 等价于 `--format json`。
- `--out <file>`：写入规则解释材料。

Markdown 输出必须包含规则 ID、标题、严重级别、领域、影响面、原因、建议、负责人、检查项、验收口径、来源 ID、来源标题、来源类型、证据等级和规则边界字段，不能只把 JSON 原样打印给开发者。

### 4.8 `harmonyos-radar materials <projectPath>`

从真实项目目录生成迁移/上架材料清单。`materials` 不替代 `scan`，它把扫描事实转成团队可以继续补齐的材料模板。

支持参数：

- `--json`：输出稳定 JSON。
- `--format json|markdown|flutter-migration-tasks-jsonl|flutter-migration-tasks-csv|flutter-channel-contracts-jsonl|flutter-channel-contracts-csv|flutter-task-owner-readiness-jsonl|flutter-task-owner-readiness-csv|flutter-task-evidence-readiness-jsonl|flutter-task-evidence-readiness-csv|flutter-task-readiness-jsonl|flutter-task-readiness-csv|react-native-tasks-jsonl|react-native-tasks-csv|react-native-task-owner-readiness-jsonl|react-native-task-owner-readiness-csv|react-native-task-evidence-readiness-jsonl|react-native-task-evidence-readiness-csv|react-native-task-readiness-jsonl|react-native-task-readiness-csv|deveco-build-log-tasks-jsonl|deveco-build-log-tasks-csv|deveco-build-log-owner-workload-jsonl|deveco-build-log-owner-workload-csv|deveco-build-log-task-owner-readiness-jsonl|deveco-build-log-task-owner-readiness-csv|deveco-build-log-task-evidence-readiness-jsonl|deveco-build-log-task-evidence-readiness-csv|deveco-build-log-task-readiness-jsonl|deveco-build-log-task-readiness-csv|android-validation-tasks-jsonl|android-validation-tasks-csv|android-validation-task-readiness-jsonl|android-validation-task-readiness-csv|android-validation-task-owner-readiness-jsonl|android-validation-task-owner-readiness-csv|android-validation-task-evidence-readiness-jsonl|android-validation-task-evidence-readiness-csv`：指定输出格式，默认 markdown；`--json` 等价于 `--format json`。
- `--flutter-task-owners-template`：从当前 `flutterMigration.migrationTasks[]` 生成 `flutter-task-owners.v1` 本地 owner 模板。
- `--flutter-task-owners <owners.json>`：读取本地 Flutter migration task owner 元数据并合并到任务行。
- `--fail-on-flutter-task-owner-gaps`：缺 owners 文件、未分配、placeholder、缺真实 owner/team 或 stale taskId 映射时返回退出码 2，并在 `flutterTaskOwnerGate` 中输出 `unassignedTaskIds[]`、`placeholderTaskIds[]`、`staleTaskIds[]` 和 `failedTaskIds[]`。
- `--flutter-task-evidence-template`：从当前 `flutterMigration.migrationTasks[]` 生成 `flutter-task-evidence.v1` 本地 evidence 模板。
- `--flutter-task-evidence <evidence.json>`：读取本地 Flutter migration task evidence 元数据并合并到任务行。
- `--fail-on-flutter-task-evidence-gaps`：缺 evidence 文件、缺 task 记录、placeholder reviewer/evidenceRefs、空白 reviewer、open/blocked/failed task 或 stale taskId 映射时返回退出码 2，并在 `flutterTaskEvidenceGate` 中输出 `openTaskIds[]`、`missingTaskEvidenceIds[]`、`placeholderTaskIds[]`、`blockedTaskIds[]`、`staleTaskIds[]` 和 `failedTaskIds[]`。
- `--fail-on-flutter-task-readiness-gaps`：只检查当前 Flutter migration task 的本地迁移复核就绪状态；当缺 owner/evidence 文件，或任一当前 task 没有 ready owner 与 closed evidence 时返回退出码 2，并输出 `flutterTaskReadinessGate`。
- `--react-native-task-owners-template`：从当前 `reactNativeModules.migrationTasks[]` 生成 `react-native-task-owners.v1` 本地 owner 模板。
- `--react-native-task-owners <owners.json>`：读取本地 React Native migration task owner 元数据并合并到任务行。
- `--fail-on-react-native-task-owner-gaps`：缺 owners 文件、未分配、placeholder、缺真实 owner/team 或 stale taskId 映射时返回退出码 2，并在 `reactNativeTaskOwnerGate` 中输出 `unassignedTaskIds[]`、`placeholderTaskIds[]`、`staleTaskIds[]` 和 `failedTaskIds[]`。
- `--react-native-task-evidence-template`：从当前 `reactNativeModules.migrationTasks[]` 生成 `react-native-task-evidence.v1` 本地 evidence 模板。
- `--react-native-task-evidence <evidence.json>`：读取本地 React Native migration task evidence 元数据并合并到任务行。
- `--fail-on-react-native-task-evidence-gaps`：缺 evidence 文件、缺 task 记录、placeholder reviewer/evidenceRefs、空白 reviewer、open/blocked/failed task 或 stale taskId 映射时返回退出码 2，并在 `reactNativeTaskEvidenceGate` 中输出 `openTaskIds[]`、`missingTaskEvidenceIds[]`、`placeholderTaskIds[]`、`blockedTaskIds[]`、`staleTaskIds[]` 和 `failedTaskIds[]`。
- `--fail-on-react-native-task-readiness-gaps`：只检查当前 React Native migration task 的本地迁移复核就绪状态；当缺 owner/evidence 文件，或任一当前 task 没有 ready owner 与 closed evidence 时返回退出码 2，并输出 `reactNativeTaskReadinessGate`。
- `--build-log-task-owners-template`：从当前 `devecoBuildLogTasks[]` 生成 `deveco-build-log-task-owners.v1` 本地 owner 模板。
- `--build-log-task-owners <owners.json>`：读取本地 DevEco/Hvigor build-log task owner 元数据并合并到任务行。
- `--fail-on-build-log-task-owner-gaps`：缺 owners 文件、未分配、placeholder、缺真实 owner/team 或 stale taskId 映射时返回退出码 2，并在 `devecoBuildLogTaskOwnerGate` 中输出 `unassignedTaskIds[]`、`placeholderTaskIds[]`、`staleTaskIds[]` 和 `failedTaskIds[]`。
- `--build-log-task-evidence-template`：从当前 `devecoBuildLogTasks[]` 生成 `deveco-build-log-task-evidence.v1` 本地修复证据模板。
- `--build-log-task-evidence <evidence.json>`：读取本地 DevEco/Hvigor build-log task evidence 元数据并合并到任务行。
- `--fail-on-build-log-task-evidence-gaps`：缺 evidence 文件、缺 task 记录、placeholder reviewer/evidenceRefs、open/blocked/failed task 或 stale taskId 映射时返回退出码 2，并在 `devecoBuildLogTaskEvidenceGate` 中输出 `openTaskIds[]`、`missingTaskEvidenceIds[]`、`placeholderTaskIds[]`、`blockedTaskIds[]`、`staleTaskIds[]` 和 `failedTaskIds[]`。
- `--fail-on-build-log-task-readiness-gaps`：只检查当前 DevEco/Hvigor build-log repair task 的本地修复复核就绪状态；当缺 owner/evidence 文件，或任一当前 task 没有 ready owner 与 closed evidence 时返回退出码 2，并输出 `devecoBuildLogTaskReadinessGate`。
- `--out <file>`：写入材料清单。
- `--bundle-out <dir>`：写入本地材料交付包，固定包含 `harmonyos-materials.json`、`harmonyos-materials.md`、Flutter migration task JSONL/CSV、Flutter channel contract JSONL/CSV、Flutter task owner readiness JSONL/CSV、Flutter task evidence readiness JSONL/CSV、Flutter task readiness JSONL/CSV、RN task JSONL/CSV、RN task owner readiness JSONL/CSV、RN task evidence readiness JSONL/CSV、RN task readiness JSONL/CSV、DevEco/Hvigor build-log task JSONL/CSV、DevEco/Hvigor build-log owner workload JSONL/CSV、DevEco/Hvigor build-log task owner readiness JSONL/CSV、DevEco/Hvigor build-log task evidence readiness JSONL/CSV、DevEco/Hvigor build-log task readiness JSONL/CSV、Android validation task JSONL/CSV、Android validation task readiness JSONL/CSV、Android validation task owner readiness JSONL/CSV、Android validation task evidence readiness JSONL/CSV 和 `materials-bundle-manifest.json`；默认只能写入不存在或空目录，目标目录已有 bundle 文件时必须传 `--force` 才能覆盖，目录里存在无关文件或子目录时即使传 `--force` 也必须失败且不得删除无关内容；不能与 `--out`、`--flutter-task-owners-template`、`--flutter-task-evidence-template`、`--react-native-task-owners-template`、`--react-native-task-evidence-template`、`--build-log-task-owners-template`、`--build-log-task-evidence-template`、`--task-owners-template` 或 `--task-evidence-template` 同时使用。
- `--task-owners <owners.json>`：读取本地 Android validation task owner 映射，把 owner/team/status/priority/notes 合并到 `androidValidationTasks[]`、Markdown 和 Android task JSONL/CSV。
- `--task-owners-template`：从当前 `androidValidationTasks[]` 生成可编辑 owners 模板，输出 `schemaVersion`、`generatedAt`、`projectPath`、`taskCount` 和按 taskId 填好的 `tasks`；不能与 `--task-owners` 同时使用。
- `--fail-on-task-owner-gaps`：只检查 Android validation task owner readiness；当缺 task owners 文件、存在未分配 task、存在 placeholder owner/team 或 stale taskId 映射时返回非 0，并在 `androidValidationTaskOwnerGate` 中输出 `unassignedTaskIds[]`、`placeholderTaskIds[]`、`staleTaskIds[]` 和 `failedTaskIds[]`。
- `--task-evidence <evidence.json>`：读取本地 Android validation task evidence 映射，把 status/result/reviewer/evidenceRefs/notes 合并到 `androidValidationTasks[]`、Markdown 和 Android task JSONL/CSV。
- `--task-evidence-template`：从当前 `androidValidationTasks[]` 生成可编辑 evidence 模板，输出 `schemaVersion`、`generatedAt`、`projectPath`、`taskCount` 和按 taskId 填好的 `tasks`；不能与 `--task-evidence` 或 `--task-owners-template` 同时使用。
- `--fail-on-task-evidence-gaps`：只检查 Android validation task evidence readiness；当缺 task evidence 文件、缺 task 记录、存在 placeholder reviewer/evidenceRefs、open/blocked/failed task 或 stale taskId 映射时返回非 0，并在 `androidValidationTaskEvidenceGate` 中输出 `openTaskIds[]`、`missingTaskEvidenceIds[]`、`placeholderTaskIds[]`、`blockedTaskIds[]`、`staleTaskIds[]` 和 `failedTaskIds[]`。
- `--fail-on-task-readiness-gaps`：只检查当前 Android validation task release readiness；当缺 owner/evidence 文件，或任一当前 task 没有 ready owner 与 closed evidence 时返回退出码 2，并输出 `androidValidationTaskReadinessGate`。
- `--max-files <n>`：限制扫描文件数量，默认 5000。

输出必须包含：

- 权限说明模板：权限名、平台、敏感度、证据位置、建议用途说明、隐私材料主题、待补动作。
- 第三方 SDK 清单：依赖名、供应商、风险类型、来源、涉及主题、建议动作、证据位置。
- SDK 具名披露检查：每个需要披露的依赖、供应商/矩阵名称匹配状态、用途/数据主题局部绑定状态、结构化表格行证据、表格关键列缺口、已命中材料位置、缺失项、未绑定主题证据和补充动作。
- SDK 本地源码运行时信号：`sdkRuntimeSignals[]` 从本地源码静态抽取统计/埋点、崩溃诊断和广告 SDK API 使用证据，包含 kind、signal、api、matrixId、vendor、riskKind、证据位置和建议动作；第一批覆盖 `analytics_consent_control`、`crash_unsent_report_control` 和 `ads_privacy_control` 这类用户控制/同意态证据；它不执行 SDK、不证明运行成功、不采集或上传数据、不读取设备标识、不判断隐私合规通过。
- SDK 运营/诊断/广告交接清单：`sdkOperationalChecklist[]` 从统计/埋点、崩溃诊断和广告变现 SDK 库存生成，包含负责人角色、依赖证据、本地源码运行时信号计数与明细、`runtimeValidationReview`、检查项、验收口径、隐私主题和本地边界；它只服务交接复核，不执行 SDK、不采集或上传数据、不读取设备标识、不创建外部任务、不判断隐私合规通过。
- SDK 运行时闭环审查：`sdkOperationalChecklist[].runtimeValidationReview` 必须输出 `ready`、`requiredSignals[]`、`presentSignals[]`、`missingSignals[]`、`signals[]` 和 `issues[]`。Analytics 至少要求 `analytics_event` 与 `analytics_collection_toggle`；Crash reporting 至少要求 `crash_exception_recording` 与 `crash_collection_toggle`；Ads 至少要求 `ads_initialization`、`ads_load` 与来自 `MobileAds.setRequestConfiguration(...)` 的 `ads_request_configuration`。`summary.sdkRuntimeValidationIssueCount` 统计 issue 数，`summary.sdkRuntimeValidationReadyCount` 统计 ready SDK 交接项数。
- HarmonyOS 工程结构就绪性清单：build-profile 模块、真实 module.json5 模块、入口 Ability、profile 页面路径、DevEco/Hvigor 拓扑问题、入口文件缺口和待补动作。
- DevEco/Hvigor 构建日志清单：日志文件、错误分类、摘录、证据位置和复验动作。
- DevEco/Hvigor 构建日志修复任务：`devecoBuildLogTasks[]` 从 `projectStructureReadiness.buildLogIssues[]` 生成，包含 `taskId`、`taskType = "deveco_build_log_repair"`、category、categoryLabel、sourceIssueType、title、priority、status、ownerRole、`ownerLane`、`primaryOwnerRole`、`supportingOwnerRoles[]`、`ownerHandoffReason`、`ownerNextAction`、`triageOrder`、`isFirstFailure`、`blockedByTaskId`、`triageLane`、`triageReason`、`dedupeKey`、`sourceIssueCount`、`duplicateIssueCount`、`relatedEvidence[]`、`dedupeReason`、日志证据、nextActions、acceptanceCriteria、testMatrix、handoffNote 和 localBoundary；任务只用于本地交接和复验，不代表工具已执行构建或确认完整根因。构建失败摘要行不应被当成完整根因；存在后续可修错误时，应把首个可修错误标成 first failure，并把后续任务关联到该前置任务以提示可能级联。相同日志文件、错误类型和规范化摘录重复出现时，应聚合成一个任务并保留全部证据行。owner 字段只是本地交接建议，不创建外部工单或真实账号分配。
- DevEco/Hvigor 构建日志 owner workload：`devecoBuildLogOwnerWorkload[]` 从 `devecoBuildLogTasks[]` 按 `ownerLane + primaryOwnerRole` 聚合，包含 `workloadId`、ownerLane、primaryOwnerRole、supportingOwnerRoles、taskCount、p0TaskCount、p1TaskCount、firstFailureTaskCount、blockedTaskCount、groupedTaskCount、duplicateIssueCount、sourceIssueTypes、sourceIssueTypeCount、taskIds、nextAction、workloadReason、handoffNote 和 localBoundary；该视图只用于团队分工和排期，不改变 finding，不创建外部工单，不分配真实账号。
- 支付/IAP 接入检查清单：商户/商品/沙盒/回调/退款/截图/条款等可执行项。
- 账号登录/OAuth 迁移清单：账号 SDK、身份提供方、授权范围、OAuth/登录回跳、token/session、退出/撤销授权、隐私披露和真机登录验收项。
- Android 组件迁移清单：Activity、Service、Receiver、Provider、`exported`、intent-filter 数和迁移动作。
- Android 深链/App Links 迁移清单：scheme、host、path、autoVerify、BROWSABLE、组件、风险分类、迁移动作和证据。
- Android 分享/系统 Intent 迁移清单：ACTION_SEND/ACTION_SEND_MULTIPLE、Sharesheet、EXTRA_STREAM、FileProvider、URI 授权、MIME 类型、分享方向、风险分类、闭环证据复核、迁移动作和证据。
- 通知/推送迁移清单：Android Manifest 通知/推送权限、push/notification Service/Receiver、Gradle 推送 SDK 依赖，以及 ArkTS `@ohos.notificationManager` / Notification Kit API 证据，包含信号类型、来源语言、证据位置、风险分类和鸿蒙侧替代/真机验证动作。
- WebView/ArkWeb 迁移清单：Android WebView/JSBridge/上传下载/cookie/mixed content 信号，以及 ArkTS `@ohos.web.webview` / `WebviewController` / `Web(...)` 证据，包含信号类型、来源语言、证据位置、风险分类、闭环证据复核和鸿蒙侧真机验证动作。
- Android Provider 数据边界清单：Provider 名称、authorities、`exported`、读写权限、URI 授权、path-permission 数量、风险分类和鸿蒙侧存储/共享替代动作。
- Android 后台任务调度迁移清单：WorkManager、AlarmManager、JobScheduler、JobService、前台服务、开机重建、精确闹钟、唤醒锁、电池优化豁免和 WorkManager 依赖，包含信号类型、API/权限/组件/依赖、任务主题、证据位置、风险分类、后台任务闭环证据复核和鸿蒙侧后台任务/提醒/服务端补偿替代动作。
- Android 存储/文件迁移清单：外部存储/媒体权限、Provider URI 分享边界和文件类依赖，包含信号类型、数据主题、证据位置、风险分类和鸿蒙侧文件/相册/沙箱替代动作。
- Android 相机/相册/媒体选择迁移清单：Camera/READ_MEDIA 权限、Photo Picker、ActivityResult、系统相机 Intent、CameraX、MediaStore、EXIF 和媒体依赖，包含信号类型、API/权限/依赖、媒体主题、证据位置、风险分类和鸿蒙侧相机/相册/Picker/沙箱替代动作。
- Android 闭环验证任务：`androidValidationTasks[]` 从各类 `validationReview.issues[]` 和 SDK `runtimeValidationReview.issues[]` 去重生成，覆盖 SDK 运行时闭环、IAP、账号/OAuth、Deep Link、WebView、地图 SDK/MapView、定位、分享/Intent、通知/推送、后台任务、存储/文件、媒体选择、设备能力和安全认证缺口，包含 taskId、category、priority、status、ownerRole、证据、required/present signals、触发证据、nextActions、acceptanceCriteria、testMatrix 和 handoffNote；当提供 `--task-owners` 时，每项还必须包含 `ownership = { matched, assignmentReady, placeholder, placeholderFields, owner, team, status, priority, notes }`；当提供 `--task-evidence` 时，每项还必须包含 `evidenceClosure = { matched, evidenceReady, closureReady, blocked, placeholder, placeholderFields, reviewer, status, result, evidenceRefs, notes }`。
- Flutter 插件 / Platform Channel 迁移任务导出：`flutterMigration` 必须包含 `dependencies[]`、`channelUsages[]`、`channelApiUsages[]`、`ohosImplementations[]`、`ohosApiHandlers[]`、`pluginDeclarations[]`、`channelContracts[]` 和 `migrationTasks[]`。`flutter-migration-tasks-jsonl` 输出一行一个 `flutter_migration_task`，保留 `schemaVersion = "flutter-migration-task.v1"`、依赖或通道任务字段、channelName/viewType、OHOS evidence 数量和 refs、channelContractId/channelContractState/channelImplementationReady、`apiSurfaceReady`、`apiSurfaceState`、Dart/OHOS API surface refs、`apiSurfaceReviewState`、`apiSurfaceCapabilityHints[]`、`apiSurfacePrivacyTopicHints[]`、`apiSurfaceReviewActions[]`、优先级、状态、下一步、验收口径、测试矩阵、task owner 字段、owner readiness 字段、owner gate 摘要、task evidence 字段、evidence readiness 字段、evidence gate 摘要和 offline/no-auth/no-writeback 边界；`flutter-migration-tasks-csv` 输出同一任务集合的表格字段，数组字段用 `;` 扁平化。该导出不新增 finding、不创建外部工单、不写回仓库、不运行 Flutter/DevEco/Hvigor/Gradle/Metro/Xcode。
- Flutter channel contract 导出：`flutter-channel-contracts-jsonl` 输出一行一个 `flutter_channel_contract`，保留 `schemaVersion = "flutter-channel-contract.v1"`、contractId、channelType、channelName、viewType、contractState、implementationReady、OHOS implementation count/kinds/evidence refs、registration/target-device 状态、`apiSurfaceApplicable`、`apiSurfaceReady`、`apiSurfaceState`、`dartApiSurface[]`、`ohosApiSurface[]`、`apiSurfaceMissingMethods[]`、`apiSurfaceReviewState`、`apiSurfaceCapabilityHints[]`、`apiSurfacePrivacyTopicHints[]`、`apiSurfaceReviewActions[]`、Dart evidence ref、contractAction、reviewChecklist、testMatrix 和 offline/no-auth/no-writeback 边界；`flutter-channel-contracts-csv` 输出同一合同集合的表格字段，数组字段用 `;` 扁平化。该导出回答“Dart channel 或 PlatformView 是否有本地 OHOS 实现证据，Dart API 调用面是否能在本地 OHOS handler 中找到对应证据，以及 API 名称是否提示需要权限/隐私材料人工复核”，不证明实现可编译、可运行、可签名或可上架。
- Flutter API surface review 覆盖：`--flutter-api-surface-review-template` 必须从当前需要权限/隐私复核的 `channelContracts[]` 生成 `flutter-api-surface-review.v1` 本地元数据模板；`--flutter-api-surface-review <review.json>` 必须读取 schemaVersion/projectPath 匹配当前项目的本地 review 文件，并把 status/result/reviewer/evidenceRefs/permissionConclusion/privacyConclusion/thirdPartySdkConclusion/storeMaterialConclusion/notes 合并到 channel contract 与 migration task 行。wrong schema、wrong projectPath、URL evidenceRef、绝对路径 evidenceRef 或项目外 evidenceRef 必须返回 `invalid_config`。只有 `status = done`、`result = passed`、真实 reviewer、至少一个真实 evidenceRef、非占位 permissionConclusion 和 privacyConclusion 同时满足时，`apiSurfaceReviewClosureReady` 才能为 true。
- Flutter API surface review readiness 导出与门禁：`flutter-api-surface-review-readiness-jsonl` 输出一行一个 `flutter_api_surface_review_readiness_item`，保留 `schemaVersion = "flutter-api-surface-review-readiness.v1"`、`handoffId`、contract/review 字段、reason/action、gate 摘要和 offline/no-auth/no-writeback 边界；`flutter-api-surface-review-readiness-csv` 输出同一缺口集合的表格字段，且必须包含 stale review mapping 这类没有当前 contract 行的问题。`--fail-on-flutter-api-surface-review-gaps` 必须输出 `scope = "flutter_api_surface_permission_privacy_review"`、missing review 文件状态、closed/open/failed/blocked/stale 计数、`openReviewIds[]`、`missingReviewIds[]`、`placeholderReviewIds[]`、`blockedReviewIds[]`、`staleReviewIds[]` 和 `failedReviewIds[]`。该门禁只证明本地人工复核元数据已关闭，不证明权限声明、隐私合规、运行时验证、签名、商店就绪或提交成功。
- Flutter task evidence 覆盖：当提供 Flutter task evidence 文件或启用 `--fail-on-flutter-task-evidence-gaps` 时，`summary` 必须输出 closed/open/missing/placeholder/blocked/stale/readiness/gate 计数和 `flutterTaskEvidenceCoverage`；报告必须包含 `flutterTaskEvidenceReadinessItems[]` 和 `flutterTaskEvidenceGate`。Flutter task evidence 文件必须声明 `schemaVersion = "flutter-task-evidence.v1"` 且 `projectPath` 匹配当前扫描项目，否则返回 `invalid_config`，不进入 evidence 合并和 gate 计算。非占位 `evidenceRefs[]` 必须是当前项目内的相对本地引用，URL、绝对路径或项目外引用必须返回 `invalid_config`；该校验不验证引用文件真实存在。只有真实非占位 reviewer、至少一个真实 evidenceRef、`status = done` 且 `result = passed` 同时满足时，`evidenceClosure.closureReady` 才能为 true；空白 reviewer 不得被计入 closed task。`flutterTaskEvidenceGate` 必须同步输出 `scope = "flutter_task_evidence_closure"`、`openTaskIds[]`、`missingTaskEvidenceIds[]`、`placeholderTaskIds[]`、`blockedTaskIds[]`、`staleTaskIds[]` 和 `failedTaskIds[]`。
- Flutter task evidence readiness 导出：`flutter-task-evidence-readiness-jsonl` 输出一行一个 `flutter_task_evidence_readiness_item`，保留 `schemaVersion = "flutter-task-evidence-readiness.v1"`、`handoffId`、task/evidence 字段、reason/action、gate 摘要和 offline/no-auth/no-writeback 边界；`flutter-task-evidence-readiness-csv` 输出同一缺口集合的表格字段，且必须包含 stale evidence mapping 这类没有当前 task 行的问题。
- Flutter task readiness 导出与门禁：`flutter-task-readiness-jsonl` 输出一行一个 `flutter_task_readiness`，保留 `schemaVersion = "flutter-task-readiness.v1"`、task 字段、owner/evidence 元数据、`readinessState`、`readyForMigrationReview`、`blockingReasons`、next owner/evidence action 和 offline/no-auth/no-writeback 边界；`flutter-task-readiness-csv` 输出同一状态板的表格字段，数组字段用 `;` 扁平化。`--fail-on-flutter-task-readiness-gaps` 必须输出 `scope = "flutter_task_migration_readiness"`、missing owner/evidence 文件状态、ready/failed/blocked/gap 计数、`readyTaskIds[]`、`blockedTaskIds[]`、`ownerGapTaskIds[]`、`evidenceGapTaskIds[]`、`ownerAndEvidenceGapTaskIds[]` 和 `failedTaskIds[]`。该门禁只覆盖当前 task，不包含 stale owner/evidence mapping。
- React Native 迁移任务导出：`react-native-tasks-jsonl` 输出一行一个 `react_native_migration_task`，保留 `schemaVersion = "react-native-migration-task.v1"`、任务字段、数组字段、native evidence 和 offline/no-auth/no-writeback 边界；`react-native-tasks-csv` 输出同一任务集合的表格字段，数组字段用 `;` 扁平化。
- React Native task owner 覆盖：当提供 RN task owners 文件或启用 `--fail-on-react-native-task-owner-gaps` 时，`summary` 必须输出 assigned/unassigned/placeholder/stale/readiness/gate 计数和 `reactNativeTaskOwnerCoverage`；报告必须包含 `reactNativeTaskOwnerReadinessItems[]` 和 `reactNativeTaskOwnerGate`。RN task owners 文件必须声明 `schemaVersion = "react-native-task-owners.v1"` 且 `projectPath` 匹配当前扫描项目，否则返回 `invalid_config`，不进入 owner 合并和 gate 计算。只有真实非占位 `owner` 和真实非占位 `team` 同时存在时，`ownership.assignmentReady` 才能为 true；缺 team、空白 owner/team 或 `TODO_*` 占位不得被计入 assigned task。`reactNativeTaskOwnerGate` 必须同步输出 `unassignedTaskIds[]`、`placeholderTaskIds[]`、`staleTaskIds[]` 和 `failedTaskIds[]`，让脚本可直接定位具体 RN owner/team 缺口 task。
- React Native task owner readiness 导出：`react-native-task-owner-readiness-jsonl` 输出一行一个 `react_native_task_owner_readiness_item`，保留 `schemaVersion = "react-native-task-owner-readiness.v1"`、`handoffId`、task/owner 字段、reason/action、gate 摘要和 offline/no-auth/no-writeback 边界；`react-native-task-owner-readiness-csv` 输出同一缺口集合的表格字段，且必须包含 stale owner mapping 这类没有当前 task 行的问题。
- React Native task evidence 覆盖：当提供 RN task evidence 文件或启用 `--fail-on-react-native-task-evidence-gaps` 时，`summary` 必须输出 closed/open/missing/placeholder/blocked/stale/readiness/gate 计数和 `reactNativeTaskEvidenceCoverage`；报告必须包含 `reactNativeTaskEvidenceReadinessItems[]` 和 `reactNativeTaskEvidenceGate`。RN task evidence 文件必须声明 `schemaVersion = "react-native-task-evidence.v1"` 且 `projectPath` 匹配当前扫描项目，否则返回 `invalid_config`，不进入 evidence 合并和 gate 计算。非占位 `evidenceRefs[]` 必须是当前项目内的相对本地引用，URL、绝对路径或项目外引用必须返回 `invalid_config`；该校验不验证引用文件真实存在。只有真实非占位 reviewer、至少一个真实 evidenceRef、`status = done` 且 `result = passed` 同时满足时，`evidenceClosure.closureReady` 才能为 true；空白 reviewer 不得被计入 closed task。`reactNativeTaskEvidenceGate` 必须同步输出 `openTaskIds[]`、`missingTaskEvidenceIds[]`、`placeholderTaskIds[]`、`blockedTaskIds[]`、`staleTaskIds[]` 和 `failedTaskIds[]`。
- React Native task evidence readiness 导出：`react-native-task-evidence-readiness-jsonl` 输出一行一个 `react_native_task_evidence_readiness_item`，保留 `schemaVersion = "react-native-task-evidence-readiness.v1"`、`handoffId`、task/evidence 字段、reason/action、gate 摘要和 offline/no-auth/no-writeback 边界；`react-native-task-evidence-readiness-csv` 输出同一缺口集合的表格字段，且必须包含 stale evidence mapping 这类没有当前 task 行的问题。
- React Native task readiness 导出：`react-native-task-readiness-jsonl` 输出一行一个 `react_native_task_readiness`，保留 `schemaVersion = "react-native-task-readiness.v1"`、task 字段、owner/evidence 元数据、`readinessState`、`readyForMigrationReview`、`blockingReasons`、next owner/evidence action 和 offline/no-auth/no-writeback 边界；`react-native-task-readiness-csv` 输出同一状态板的表格字段，数组字段用 `;` 扁平化。它只覆盖当前 task，不包含 stale owner/evidence mapping。
- React Native task readiness 门禁：当启用 `--fail-on-react-native-task-readiness-gaps` 时，报告必须包含 `reactNativeTaskReadinessGate`，输出 `scope = "react_native_task_migration_readiness"`、`ok`、missing owner/evidence 文件状态、ready/failed/blocked/gap 计数、`readyTaskIds[]`、`blockedTaskIds[]`、`ownerGapTaskIds[]`、`evidenceGapTaskIds[]`、`ownerAndEvidenceGapTaskIds[]` 和 `failedTaskIds[]`；该门禁只覆盖当前 task，不把 stale owner/evidence mapping 伪装成当前 task 失败。
- DevEco/Hvigor 构建日志任务导出：`deveco-build-log-tasks-jsonl` 输出一行一个 `deveco_build_log_task`，保留 `schemaVersion = "deveco-build-log-task.v5"`、项目路径、任务字段、`triageOrder`、`isFirstFailure`、`blockedByTaskId`、`triageLane`、`triageReason`、`dedupeKey`、`sourceIssueCount`、`duplicateIssueCount`、`relatedEvidenceCount`、`relatedEvidenceRefs`、`dedupeReason`、`ownerLane`、`primaryOwnerRole`、`supportingOwnerRoles`、`ownerHandoffReason`、`ownerNextAction`、task owner/gate 字段、task evidence/gate/readiness 字段、日志证据、下一步、验收口径、测试矩阵和 offline/no-auth/no-writeback 边界；`deveco-build-log-tasks-csv` 输出同一任务集合的表格字段，数组字段用 `;` 扁平化。
- DevEco/Hvigor 构建日志 owner workload 导出：`deveco-build-log-owner-workload-jsonl` 输出一行一个 `deveco_build_log_owner_workload`，保留 `schemaVersion = "deveco-build-log-owner-workload.v1"`、项目路径、owner lane、主责角色、协作角色、任务数、P0/P1、首个失败、阻塞、聚合、重复日志信号、sourceIssueTypes、taskIds、下一步、汇总理由和 offline/no-auth/no-writeback 边界；`deveco-build-log-owner-workload-csv` 输出同一 workload 集合的表格字段，数组字段用 `;` 扁平化。
- DevEco/Hvigor 构建日志 task owner readiness 导出：`deveco-build-log-task-owner-readiness-jsonl` 输出一行一个 `deveco_build_log_task_owner_readiness_item`，保留 `schemaVersion = "deveco-build-log-task-owner-readiness.v1"`、`handoffId`、task/owner 字段、reason/action、gate 摘要和 offline/no-auth/no-writeback 边界；`deveco-build-log-task-owner-readiness-csv` 输出同一缺口集合的表格字段，数组字段用 `;` 扁平化，且必须包含 stale owner mapping 这类没有当前 task 行的问题。`devecoBuildLogTaskOwnerGate` 必须同步输出 `unassignedTaskIds[]`、`placeholderTaskIds[]`、`staleTaskIds[]` 和 `failedTaskIds[]`，让脚本可直接定位具体 build-log owner/team 缺口 task。
- DevEco/Hvigor 构建日志 task evidence 覆盖：当提供 build-log task evidence 文件或启用 `--fail-on-build-log-task-evidence-gaps` 时，`summary` 必须输出 closed/open/missing/placeholder/blocked/stale/readiness/gate 计数和 `devecoBuildLogTaskEvidenceCoverage`；报告必须包含 `devecoBuildLogTaskEvidenceReadinessItems[]` 和 `devecoBuildLogTaskEvidenceGate`。`devecoBuildLogTaskEvidenceGate` 必须同步输出 `openTaskIds[]`、`missingTaskEvidenceIds[]`、`placeholderTaskIds[]`、`blockedTaskIds[]`、`staleTaskIds[]` 和 `failedTaskIds[]`，让脚本可直接定位具体证据缺口 task。build-log task evidence 文件必须声明 `schemaVersion = "deveco-build-log-task-evidence.v1"` 且 `projectPath` 匹配当前扫描项目，否则返回 `invalid_config`，不进入 evidence 合并和 gate 计算；缺失、空白、非字符串或错项目 `projectPath` 也必须返回 `invalid_config`，带前后空白但指向当前项目的 `projectPath` 必须被 trim/规范化后接受。读取时必须 trim `tasks` key 中的 taskId；空白 taskId 或 trim 后重复 taskId 必须返回 `invalid_config`，不进入 evidence 合并和 gate 计算。非占位 `evidenceRefs[]` 必须是当前项目内的相对本地引用，URL、绝对路径或项目外引用必须返回 `invalid_config`；该校验不验证引用文件真实存在。只有 trim 后真实非占位 reviewer、至少一个真实 evidenceRef、`status = done` 且 `result = passed` 同时满足时，`evidenceClosure.closureReady` 才能为 true；空白 reviewer 不得被计入 closed task。readiness item 必须包含稳定 `handoffId = deveco-build-log-evidence-readiness:<type>:<taskId>`，`type` 至少覆盖 `missing_task_evidence_file`、`missing_task_evidence`、`placeholder_evidence`、`blocked_task_evidence`、`stale_task_evidence_mapping`。
- DevEco/Hvigor 构建日志 task evidence readiness 导出：`deveco-build-log-task-evidence-readiness-jsonl` 输出一行一个 `deveco_build_log_task_evidence_readiness_item`，保留 `schemaVersion = "deveco-build-log-task-evidence-readiness.v1"`、`handoffId`、task/evidence 字段、reason/action、gate 摘要和 offline/no-auth/no-writeback 边界；`deveco-build-log-task-evidence-readiness-csv` 输出同一缺口集合的表格字段，数组字段用 `;` 扁平化，且必须包含 stale evidence mapping 这类没有当前 task 行的问题。
- DevEco/Hvigor 构建日志 task readiness 导出：`deveco-build-log-task-readiness-jsonl` 输出一行一个 `deveco_build_log_task_readiness`，保留 `schemaVersion = "deveco-build-log-task-readiness.v1"`、当前 task 字段、owner/evidence 元数据、`readinessState`、`readyForRepairReview`、`blockingReasons`、`triageDependencyReady`、`triageDependencyGap`、`triageDependencyReadinessState`、next owner/evidence action 和 offline/no-auth/no-writeback 边界；`deveco-build-log-task-readiness-csv` 输出同一状态板的表格字段，数组字段用 `;` 扁平化。它只覆盖当前 task，不包含 stale owner/evidence mapping；当 owner/evidence 已就绪但 `blockedByTaskId` 指向的前置 task 未 ready、缺失或循环依赖时，`readinessState` 必须为 `triage_dependency_gap`，`blockingReasons` 必须包含 `blocked_by_unready_task:<taskId>` 或同类前置阻塞原因。
- DevEco/Hvigor 构建日志 task readiness 门禁：当启用 `--fail-on-build-log-task-readiness-gaps` 时，报告必须包含 `devecoBuildLogTaskReadinessGate`，输出 `scope = "deveco_build_log_task_repair_readiness"`、`ok`、missing owner/evidence 文件状态、ready/failed/blocked/gap 计数、`readyTaskIds[]`、`blockedTaskIds[]`、`ownerGapTaskIds[]`、`evidenceGapTaskIds[]`、`ownerAndEvidenceGapTaskIds[]`、`triageDependencyGapTaskCount`、`triageDependencyGapTaskIds[]`、`triageDependencyBlockerTaskIds[]` 和 `failedTaskIds[]`；该门禁只覆盖当前 task，不把 stale owner/evidence mapping 伪装成当前 task 失败，不把被 unready first-failure 阻塞的下游任务标为 ready，不运行 DevEco/Hvigor、不检查 evidenceRefs 文件真实存在、不生成或签名构建产物。
- Android validation task owner 覆盖：当提供 task owners 文件或启用 `--fail-on-task-owner-gaps` 时，`summary` 必须输出 assigned/unassigned/placeholder/stale/readiness/gate 计数和 `androidValidationTaskOwnerCoverage`；报告必须包含 `androidValidationTaskOwnerReadinessItems[]` 和 `androidValidationTaskOwnerGate`。`androidValidationTaskOwnerGate` 必须同步输出 `unassignedTaskIds[]`、`placeholderTaskIds[]`、`staleTaskIds[]` 和 `failedTaskIds[]`，让脚本可直接定位具体 owner/team 缺口 task。task owners 文件必须声明 `schemaVersion = "android-validation-task-owners.v1"` 且 `projectPath` 匹配当前扫描项目，否则返回 `invalid_config`，不进入 owner 合并和 gate 计算；缺失、空白、非字符串或错项目 `projectPath` 也必须返回 `invalid_config`，带前后空白但指向当前项目的 `projectPath` 必须被 trim/规范化后接受。读取时必须 trim `tasks` key 中的 taskId；空白 taskId 或 trim 后重复 taskId 必须返回 `invalid_config`，不进入 owner 合并和 gate 计算。只有 trim 后真实非占位 `owner` 和真实非占位 `team` 同时存在时，`ownership.assignmentReady` 才能为 true；缺 team 或空白 owner/team 不得被计入 assigned task。readiness item 必须包含稳定 `handoffId = android-validation-owner-readiness:<type>:<taskId>`，`type` 至少覆盖 `missing_task_owners_file`、`unassigned_task`、`placeholder_owner`、`stale_task_owner_mapping`。
- Android validation task owner readiness 导出：`android-validation-task-owner-readiness-jsonl` 输出一行一个 `android_validation_task_owner_readiness_item`，保留 `schemaVersion = "android-validation-task-owner-readiness.v1"`、`handoffId`、task/owner 字段、reason/action、gate 摘要和 offline/no-auth/no-writeback 边界；`android-validation-task-owner-readiness-csv` 输出同一缺口集合的表格字段，数组字段用 `;` 扁平化，且必须包含 stale owner mapping 这类没有当前 task 行的问题。
- Android validation task readiness 导出：`android-validation-task-readiness-jsonl` 输出一行一个 `android_validation_task_readiness`，保留 `schemaVersion = "android-validation-task-readiness.v1"`、task 字段、owner/evidence 元数据、`readinessState`、`readyForReleaseReview`、`blockingReasons`、next owner/evidence action 和 offline/no-auth/no-writeback 边界；`android-validation-task-readiness-csv` 输出同一状态板的表格字段，数组字段用 `;` 扁平化。它只覆盖当前 task，不包含 stale owner/evidence mapping。
- Android validation task readiness 门禁：当启用 `--fail-on-task-readiness-gaps` 时，报告必须包含 `androidValidationTaskReadinessGate`，输出 `scope = "android_validation_task_release_readiness"`、`ok`、missing owner/evidence 文件状态、ready/failed/blocked/gap 计数、`readyTaskIds[]`、`blockedTaskIds[]`、`ownerGapTaskIds[]`、`evidenceGapTaskIds[]`、`ownerAndEvidenceGapTaskIds[]` 和 `failedTaskIds[]`；该门禁只覆盖当前 task，不把 stale owner/evidence mapping 伪装成当前 task 失败。
- Android validation task evidence 覆盖：当提供 task evidence 文件或启用 `--fail-on-task-evidence-gaps` 时，`summary` 必须输出 closed/open/missing/placeholder/blocked/stale/readiness/gate 计数和 `androidValidationTaskEvidenceCoverage`；报告必须包含 `androidValidationTaskEvidenceReadinessItems[]` 和 `androidValidationTaskEvidenceGate`。`androidValidationTaskEvidenceGate` 必须同步输出 `openTaskIds[]`、`missingTaskEvidenceIds[]`、`placeholderTaskIds[]`、`blockedTaskIds[]`、`staleTaskIds[]` 和 `failedTaskIds[]`，让脚本可直接定位具体 QA/验收证据缺口 task。task evidence 文件必须声明 `schemaVersion = "android-validation-task-evidence.v1"` 且 `projectPath` 匹配当前扫描项目，否则返回 `invalid_config`，不进入 evidence 合并和 gate 计算；缺失、空白、非字符串或错项目 `projectPath` 也必须返回 `invalid_config`，带前后空白但指向当前项目的 `projectPath` 必须被 trim/规范化后接受。读取时必须 trim `tasks` key 中的 taskId；空白 taskId 或 trim 后重复 taskId 必须返回 `invalid_config`，不进入 evidence 合并和 gate 计算。非占位 `evidenceRefs[]` 必须是当前项目内的相对本地引用，URL、绝对路径或项目外引用必须返回 `invalid_config`；该校验不验证引用文件真实存在。只有 trim 后真实非占位 reviewer、至少一个真实 evidenceRef、`status = done` 且 `result = passed` 同时满足时，`evidenceClosure.closureReady` 才能为 true；空白 reviewer 不得被计入 closed task。readiness item 必须包含稳定 `handoffId = android-validation-evidence-readiness:<type>:<taskId>`，`type` 至少覆盖 `missing_task_evidence_file`、`missing_task_evidence`、`placeholder_evidence`、`blocked_task_evidence`、`stale_task_evidence_mapping`。
- Android validation task 导出：`android-validation-tasks-jsonl` 输出一行一个 `android_validation_task`，保留 `schemaVersion = "android-validation-task.v1"`、任务字段、数组字段、触发证据、task owner 字段、owner readiness 字段、task evidence 字段、evidence readiness 字段和 offline/no-auth/no-writeback 边界；`android-validation-tasks-csv` 输出同一任务集合的表格字段，数组字段用 `;` 扁平化。
- Android validation task evidence readiness 导出：`android-validation-task-evidence-readiness-jsonl` 输出一行一个 `android_validation_task_evidence_readiness_item`，保留 `schemaVersion = "android-validation-task-evidence-readiness.v1"`、`handoffId`、task/evidence 字段、reason/action、gate 摘要和 offline/no-auth/no-writeback 边界；`android-validation-task-evidence-readiness-csv` 输出同一缺口集合的表格字段，数组字段用 `;` 扁平化，且必须包含 stale evidence mapping 这类没有当前 task 行的问题。
- Materials 交付包 manifest：`materials-bundle-manifest.json` 输出 `recordType = "materials_handoff_bundle"`、`schemaVersion = "materials-bundle.v1"`、项目路径、文件清单、关键材料计数、SDK 运营交接清单计数、SDK 本地运行时信号计数、SDK 运行时闭环 issue/ready 计数、RN 迁移任务计数、RN task owner/evidence readiness 缺口计数、RN task readiness 摘要、DevEco/Hvigor 构建日志任务计数、DevEco/Hvigor 构建日志 P0/P1 任务计数、DevEco/Hvigor 构建日志 owner workload 计数、DevEco/Hvigor build-log task readiness 计数、Android validation task 计数、Android validation task owner/evidence readiness 缺口计数、结构化 `gates` 和 offline/no-auth/no-writeback 边界。`gates.reactNativeTaskOwner`、`gates.reactNativeTaskEvidence`、`gates.reactNativeTaskReadiness`、`gates.devecoBuildLogTaskOwner`、`gates.devecoBuildLogTaskEvidence`、`gates.devecoBuildLogTaskReadiness`、`gates.androidValidationTaskOwner`、`gates.androidValidationTaskEvidence` 和 `gates.androidValidationTaskReadiness` 必须暴露 `enabled`、`ok`、`scope`、失败计数和 `failedTaskIds[]`，并保留各自 missing path、open/blocked/placeholder/stale 或 readiness gap 计数。owner gates 还必须保留 `unassignedTaskIds[]`、`placeholderTaskIds[]` 和 `staleTaskIds[]`；evidence gates 还必须保留 `openTaskIds[]`、`missingTaskEvidenceIds[]`、`placeholderTaskIds[]`、`blockedTaskIds[]` 和 `staleTaskIds[]`；readiness gates 还必须保留 `readyTaskIds[]`、`blockedTaskIds[]`、`ownerGapTaskIds[]`、`evidenceGapTaskIds[]` 和 `ownerAndEvidenceGapTaskIds[]`。
- Materials 交付包目录必须保持同一轮生成边界：首次写入不存在或空目录必须成功；重复写入同一目录且未传 `--force` 必须返回稳定 JSON 错误；传 `--force` 只能覆盖已知 bundle 文件；目标目录包含无关文件或子目录时必须失败且不得删除无关内容。
- 隐私主题缺口：已覆盖主题、需要覆盖主题、缺失主题。
- SDK 具名披露缺口：需要披露但未在隐私材料中具名出现的 dependency、vendor、matrixId、证据和动作。
- SDK 披露主题缺口：已经具名但缺少局部绑定的用途/数据主题说明的 dependency、vendor、requiredTopics、coveredTopics、missingTopics、unboundTopics、tableEvidence、证据和动作。
- SDK 披露表格列缺口：已识别 SDK 表格但缺少 purpose/data/sharing 关键列的 file、line、headers、missingColumns、rowCount 和动作。

HarmonyOS 工程结构材料只消费扫描事实，不执行 ArkTS 编译、不启动 DevEco Studio，也不推断运行时路由逻辑；它的目标是把真实工程入口和模块拓扑风险整理成迁移/测试负责人可以逐项复核的清单。

### 4.9 `scan --baseline <report.json>`

读取历史 JSON 报告作为基线。当前扫描仍输出所有 findings，但每条 finding 必须带稳定 `fingerprint` 和 `baselineStatus = new | existing`。报告必须包含 `baseline` 汇总，列出基线数量、当前数量、新增数量、已存在数量和已解决数量。

当 `--baseline` 与 `--fail-on` 同时使用时，退出码只针对新增 findings 判断，避免旧债阻断团队接入 CI。

### 4.10 `scan --config <config.json>`

读取团队配置文件。第一版配置只允许影响规则策略，不允许改变扫描事实：

```json
{
  "failOn": "critical",
  "rules": {
    "dependency.sdk_matrix_risk": { "enabled": false },
    "config.build_profile_signing": { "severity": "medium" }
  }
}
```

规则禁用会从 findings 中移除该规则；严重级别覆盖必须保留 `originalSeverity` 供审计。未知规则 ID 或非法 severity 必须报错，不能静默忽略。

## 5. 输入

扫描器读取项目目录中的真实文件，包括但不限于：

- `oh-package.json5`
- `build-profile.json5`
- `module.json5`
- `AppScope/app.json5`
- `hvigorfile.ts`
- `package.json`
- `pubspec.yaml`
- `oh-package-lock.json5`
- `oh-package-lock.json`
- `package-lock.json`
- `npm-shrinkwrap.json`
- `pnpm-lock.yaml`
- `yarn.lock`
- `pubspec.lock`
- `gradle.lockfile`
- `manifest.json`
- `AndroidManifest.xml`
- `build.gradle` / `build.gradle.kts`
- `settings.gradle` / `settings.gradle.kts`
- 隐私政策/个人信息保护相关材料文件，例如 `privacy-policy.md`、`privacy.md`、`隐私政策.md`
- DevEco/Hvigor 构建日志，例如 `hvigor-build.log`、`deveco-build.log`、`build-error.log`、`compile.log`
- 资源文件，例如 `resources/base/element/string.json`、`resources/base/profile/*.json`、`resources/base/media/*`
- 本地规则数据，例如 `data/sdk-risk-matrix.json`
- ArkTS/TS/JS/Dart 源码中的关键词和导入
- ArkTS/TS 源码中的 `@ohos.*`、`@kit.*` import 和敏感能力 API 调用
- Dart 源码中的 Flutter `MethodChannel`、`EventChannel`、`BasicMessageChannel` 和 PlatformView 用法
- React Native 源码中的 `NativeModules`、TurboModule、原生组件和事件桥接信号
- Android/iOS 原生源码中的 React Native module/package/export 信号

扫描器必须忽略工具自生成文件，至少包括 `harmonyos-radar.config.json`、`harmonyos-radar-baseline.json`、`harmonyos-source-coverage.json`、`harmonyos-radar-report.json`、`harmonyos-action-plan.md`、`harmonyos-radar.sarif`、`harmonyos-materials.json`、`harmonyos-materials.md`、`flutter-migration-tasks.jsonl`、`flutter-migration-tasks.csv`、`flutter-channel-contracts.jsonl`、`flutter-channel-contracts.csv`、`flutter-task-owners.json`、`flutter-task-owners-template.json`、`flutter-task-owner-readiness.jsonl`、`flutter-task-owner-readiness.csv`、`flutter-task-evidence.json`、`flutter-task-evidence-template.json`、`flutter-task-evidence-readiness.jsonl`、`flutter-task-evidence-readiness.csv`、`react-native-migration-tasks.jsonl`、`react-native-migration-tasks.csv`、`react-native-task-owners.json`、`react-native-task-owners-template.json`、`react-native-task-owner-readiness.jsonl`、`react-native-task-owner-readiness.csv`、`react-native-task-evidence.json`、`react-native-task-evidence-template.json`、`react-native-task-evidence-readiness.jsonl`、`react-native-task-evidence-readiness.csv`、`react-native-task-readiness.jsonl`、`react-native-task-readiness.csv`、`deveco-build-log-tasks.jsonl`、`deveco-build-log-tasks.csv`、`deveco-build-log-owner-workload.jsonl`、`deveco-build-log-owner-workload.csv`、`deveco-build-log-task-owners.json`、`deveco-build-log-task-owners-template.json`、`deveco-build-log-task-owner-readiness.jsonl`、`deveco-build-log-task-owner-readiness.csv`、`deveco-build-log-task-evidence.json`、`deveco-build-log-task-evidence-template.json`、`deveco-build-log-task-evidence-readiness.jsonl`、`deveco-build-log-task-evidence-readiness.csv`、`deveco-build-log-task-readiness.jsonl`、`deveco-build-log-task-readiness.csv`、`android-validation-tasks.jsonl`、`android-validation-tasks.csv`、`android-validation-task-readiness.jsonl`、`android-validation-task-readiness.csv`、`android-validation-task-owners.json`、`android-validation-task-owners-template.json`、`android-validation-task-owner-readiness.jsonl`、`android-validation-task-owner-readiness.csv`、`android-validation-task-evidence.json`、`android-validation-task-evidence-template.json`、`android-validation-task-evidence-readiness.jsonl`、`android-validation-task-evidence-readiness.csv`、`materials-bundle-manifest.json`、`materials-handoff-bundle`、`compare.md`、`history.md`、`portfolio.md`、`portfolio.jsonl`、`portfolio.csv`、`portfolio-owner-workload.jsonl`、`portfolio-owner-workload.csv`、`portfolio-owner-readiness.jsonl`、`portfolio-owner-readiness.csv`、`portfolio-bundle-manifest.json`、`portfolio-owners.json`、`portfolio-owners-template.json`、`.github/workflows/harmonyos-radar.yml`、`.workflow/harmonyos-radar.yml`。初始化命令、portfolio 模板、owner-workload 导出文件、owner-readiness 导出文件、Flutter migration task 导出文件、Flutter channel contract 导出文件、Flutter task owner/evidence/readiness 文件、RN migration task 导出文件、RN task owners/evidence 文件和 readiness 导出文件、RN task owner+evidence readiness 状态板、DevEco/Hvigor build-log task 导出文件、DevEco/Hvigor build-log owner workload 导出文件、DevEco/Hvigor build-log task owner/evidence 文件和 readiness 导出文件、DevEco/Hvigor build-log task readiness 导出文件、Android validation task 导出文件、Android validation task readiness 导出文件、Android validation task owners/evidence 文件、materials bundle manifest 和 bundle 目录不能反过来制造新的项目风险。

扫描器同样必须忽略 ArkTS permission gap 自生成文件，包括 `arkts-permission-gaps.jsonl`、`arkts-permission-gaps.csv`、`arkts-permission-gap-owners.json`、`arkts-permission-gap-owners-template.json`、`arkts-permission-gap-owner-readiness.jsonl`、`arkts-permission-gap-owner-readiness.csv`、`arkts-permission-gap-evidence.json`、`arkts-permission-gap-evidence-template.json`、`arkts-permission-gap-evidence-readiness.jsonl` 和 `arkts-permission-gap-evidence-readiness.csv`。

JSON5 类配置文件必须支持注释、尾随逗号、未加引号的普通对象键。解析失败时不能中断扫描，应退回文本证据扫描。

## 6. 输出

每条风险必须包含：

- `id`：规则 ID。
- `title`：风险标题。
- `severity`：`low | medium | high | critical`。
- `area`：`migration | submission | commercial | testing`。
- `evidence`：证据类型、文件、行号、摘录。
- `reason`：风险原因。
- `recommendation`：修复建议。
- `impact`：是否影响上架、迁移、真机测试。
- `properties`：可选机器可读扩展属性，例如权限敏感度、依赖风险类型；JSON 和 SARIF 输出必须透传。
- `remediation`：结构化修复建议，包含 `owner`、`checklist`、`acceptance`，用于 action-plan 和团队排期。
- `sourceRefs`：规则来源 ID 列表，必须能在 `data/source-registry.json` 中解析。
- `sources`：解析后的来源摘要，包含 `id`、`type`、`title`、`url`、`use`、`evidenceStrength`、`reviewedAt`、`scope`，用于审计规则依据。
- `sourceSummary`：规则来源质量摘要，包含来源类型计数、证据强度列表、是否包含官方来源、是否包含开发者反馈、最强证据强度和决策等级。

对于 `module.json5` 的 `requestPermissions`，输出应尽量包含权限名、`reason`、`usedScene.abilities`、`usedScene.when`、`usedScene.when` 是否有效、已声明 Ability 名称和无法解析的 usedScene Ability 引用证据。

对于 `module.json5` 的入口配置，扫描事实必须包含 `module.name`、`module.type`、`mainElement`、`pages`、`abilities[*].name`、`abilities[*].srcEntry`、`abilities[*].exported` 和 `abilities[*].skills` 的基础信息。入口模块缺少 `mainElement`、缺少 `abilities`、`mainElement` 无法匹配 Ability 名称、Ability 缺少 `srcEntry`，应生成独立 finding。

对于配置资源引用，扫描事实必须提取 `$string:name`、`$media:name`、`$profile:name` 这类引用，并在项目资源目录中验证是否存在。缺失资源应生成独立 finding，证据同时指向引用所在配置文件与缺失的资源名。

对于 Android 原生项目，扫描事实必须包含 Manifest 包名、`uses-permission` 权限、Activity/Service/Receiver/Provider 组件、`exported`、intent-filter 数量，以及 Gradle 依赖坐标。Android Manifest 权限不能误套鸿蒙 `requestPermissions.usedScene` 规则；必须输出独立 Android 迁移规则，提示开发者把权限、组件入口和三方 SDK 转成鸿蒙侧能力清单。存在 `exported=true` 或 `intent-filter` 的 Android 组件必须触发独立组件入口迁移风险，证据包含组件类型、名称、exported 状态和 intent-filter 数量，避免启动入口、服务、广播回调或数据共享边界被埋在普通清单里。Service、Receiver、Provider 即使未 exported，也必须触发独立后台/回调组件迁移风险，因为它们常承载后台任务、推送、支付回调、广播事件或数据共享边界，迁移时需要明确鸿蒙侧任务、事件、Extension、通知或存储替代方案。

Android 深链/App Links 事实必须包含 `androidDeepLinks[]`。每项至少输出组件类型、组件名、`autoVerify`、`BROWSABLE`、actions、categories、scheme、host、path/pathPrefix/pathPattern、风险分类、证据文件和迁移动作。出现 http/https host、自定义 scheme 或 BROWSABLE VIEW intent 时，必须触发 `android.deep_link_migration`，并进入 materials 的 Android 深链清单。

Android 深链/App Links 入口存在时，扫描事实必须包含 `deepLinkValidationSignals[]` 和 `deepLinkValidationIssues[]`。当本地 Android Java/Kotlin 源码没有同时出现 Intent URI 接收信号，以及 URI 参数解析、路由分发、scheme/host allowlist、OAuth callback、支付 callback、错误回退或 App Links 域名验证记录中的至少一类后续闭环信号时，应生成 `android.deep_link_validation_evidence` finding。证据必须包含触发深链、期望信号、已发现信号、证据文件和复核动作。该规则只做本地证据缺口提示，不打开深链、不访问域名、不验证 Digital Asset Links、不执行 OAuth/支付回调、不读取 token、不声称业务路由一定缺失。

Android 账号登录/OAuth 事实第一版来自两类本地信号：依赖命中 `account_auth` SDK 风险矩阵，或深链/App Links 中出现 login/auth/oauth/sso/callback 等登录回跳语义。命中后必须触发 `identity.account_auth_migration`，证据包含依赖名、供应商、riskKind、topics、深链 callback 信息和迁移动作。该规则只提示账号提供方、OAuth 回调、token/session、退出/撤销授权、隐私披露和真机登录测试清单，不声称能完成登录接入。

账号登录/OAuth 关键词必须区分登录语义和构建签名语义。`sign-in`、`sign in`、`signin` 可以作为账号登录候选信号，但 `signingConfig`、`signingConfigs`、签名证书、keystore、profile 等 build-profile/Hvigor 签名配置字段只能进入 build-profile 或构建日志签名规则，不得生成 `账号登录` 能力、`capability.account_auth` 证据、`identity.account_auth_migration` 或 `identity.account_auth_validation_evidence`。

Android 分享/系统 Intent 事实必须包含 `androidShareIntents[]`。第一版覆盖 Manifest 中 `ACTION_SEND`/`ACTION_SEND_MULTIPLE` 分享接收入口、源码中的 `Intent.ACTION_SEND`、`Intent.ACTION_SEND_MULTIPLE`、`Intent.createChooser`、`Intent.setType` / MIME 类型、`EXTRA_STREAM`、`FileProvider.getUriForFile`、`FLAG_GRANT_READ_URI_PERMISSION` 和 `grantUriPermission`。命中后必须触发 `android.share_intent_migration`，并进入 materials 的 Android 分享/系统 Intent 清单。

Android 分享/系统 Intent 入口存在时，扫描事实必须包含 `shareIntentValidationSignals[]` 和 `shareIntentValidationIssues[]`。当 `androidShareIntents[]` 非空但本地源码缺少“发送/接收闭环 + 数据/URI 治理 + 目标真机分享矩阵”组合时，必须触发 `android.share_intent_validation_evidence`。该规则用于把无接收端降级、分享完成/取消/失败回调、接收 payload 解析、URI 授权生命周期、MIME/大小校验、多附件处理和真机分享矩阵从口头计划推进为可审查证据。

Android 通知/推送不能只被埋在普通 `push.detected` 真机测试规则里。扫描事实必须额外输出 `androidNotificationSignals[]`，覆盖 `POST_NOTIFICATIONS` / Android 推送权限、名称或 intent action 指向 push/notification/messaging 的 Service/Receiver，以及 Gradle 中命中推送风险矩阵的 SDK 依赖。命中后必须触发独立规则 `android.notification_push_migration`，用于把 Android 通知授权、离线消息、点击跳转、第三方推送 SDK、前后台回调和鸿蒙侧通知/推送替代方案整理成可执行迁移清单。

Android 通知/推送入口存在时，扫描事实必须包含 `notificationPushValidationSignals[]` 和 `notificationPushValidationIssues[]`。当本地 Android Java/Kotlin 源码没有满足“一个交付信号 + 一个韧性治理信号 + 目标真机通知/推送矩阵证据”的组合时，应生成 `android.notification_push_validation_evidence` finding。交付信号覆盖 push token 获取/上传、消息接收、通知渠道、通知展示和点击跳转；韧性治理信号覆盖通知权限状态处理、token 生命周期绑定、重复消息幂等、离线/弱网重试补偿和点击 payload 校验。证据必须包含推送 SDK、push 组件或通知权限位置、期望组合、已发现信号、触发信号和复核动作。该规则只做本地证据缺口提示，不发送推送，不注册厂商云，不读取或导出 push token，不探测设备权限或通知开关，不声称业务一定缺失推送闭环。

ArkTS 通知/推送入口存在时，同一组 `notificationPushValidationSignals[]` / `notificationPushValidationIssues[]` 必须保留 `sourceLanguage = "arkts"` 和 `arktsApiUsage`，并由 `arkts.notification_push_validation_evidence` 承接闭环缺口。Android 专属 `android.notification_push_migration` 只能读取 Android source signals，不能因为 ArkTS notification API 行存在而误报 Android 通知迁移 finding。

ArkTS WebView/ArkWeb 入口存在时，同一组 `webViewValidationSignals[]` / `webViewValidationIssues[]` 必须保留 `sourceLanguage = "arkts"` 和 `arktsApiUsage`，并由 `arkts.webview_validation_evidence` 承接闭环缺口。Android 专属 `android.webview_migration` 和 `android.webview_validation_evidence` 只能读取 Android source signals，不能因为 ArkTS Web/ArkWeb API 行存在而误报 Android WebView finding。

本轮继续把 ArkTS 文件/媒体访问从 API 清单推进到读写闭环证据缺口。ArkTS `@ohos.file.fs`、`@ohos.file.photoAccessHelper`、`photoAccessHelper.getPhotoAccessHelper(...)`、`fs.openSync(...)`、Picker 或文件/媒体访问入口必须进入 `androidStorageSignals[]`，并保留 `sourceLanguage = "arkts"` 与 `arktsApiUsage`。同一组 `storageFileValidationSignals[]` / `storageFileValidationIssues[]` 必须区分 Android 与 ArkTS 来源；当 ArkTS 文件/媒体入口缺少沙箱读写、Picker/媒体结果处理、MIME/大小校验、取消/权限拒绝/空间不足/错误恢复或目标真机证据时，应生成 `arkts.storage_file_validation_evidence`，并进入 materials 存储/文件 `validationReview` 和 `storage_file` validation task。Android 专属 `android.storage_file_migration` 和 `android.storage_file_validation_evidence` 只能读取 Android source signals，不能因为 ArkTS fs/photoAccessHelper API 行存在而误报 Android 存储/文件 finding。

ArkTS 相机/相册/媒体选择入口存在时，同一组 `mediaPickerValidationSignals[]` / `mediaPickerValidationIssues[]` 必须保留 `sourceLanguage = "arkts"` 和 `arktsApiUsage`，并由 `arkts.media_picker_validation_evidence` 承接闭环缺口。ArkTS `@ohos.multimedia.camera`、`@ohos.file.photoAccessHelper`、`camera.getCameraManager(...)`、`photoAccessHelper.getPhotoAccessHelper(...)`、PhotoViewPicker、ImagePicker 或媒体选择入口必须进入 `androidMediaSignals[]`，并进入 materials 媒体 `validationReview` 和 `media_picker` validation task。Android 专属 `android.media_picker_migration` 和 `android.media_picker_validation_evidence` 只能读取 Android source signals，不能因为 ArkTS camera/photoAccessHelper API 行存在而误报 Android media finding。该规则只做本地静态证据缺口提示，不打开相机、不读取照片或视频、不触发权限弹窗、不执行 HarmonyOS SDK、不抽取 EXIF 内容、不声明可上架。

ArkTS 音频/麦克风入口存在时，`audioMicrophoneSignals[]`、`audioMicrophoneValidationSignals[]` 和 `audioMicrophoneValidationIssues[]` 必须保留 `sourceLanguage = "arkts"` 和 `arktsApiUsage`，并由 `arkts.audio_microphone_validation_evidence` 承接闭环缺口。ArkTS `@ohos.multimedia.audio`、`audio.getAudioManager(...)`、`AudioCapturer`、`AVRecorder` 或录音入口必须进入 materials 音频 `validationReview` 和 `audio_microphone` validation task。该规则只做本地静态证据缺口提示，不请求麦克风权限、不录音、不打开文件、不触发权限弹窗、不执行 HarmonyOS SDK、不声明可上架。

ArkTS 网络请求入口存在时，`networkRequestSignals[]`、`networkRequestValidationSignals[]` 和 `networkRequestValidationIssues[]` 必须保留 `sourceLanguage = "arkts"` 和 `arktsApiUsage`，并由 `arkts.network_request_validation_evidence` 承接闭环缺口。ArkTS `@ohos.net.http`、`http.createHttp(...)` 或 `httpRequest.request(...)` 必须进入 materials 网络请求 `validationReview` 和 `network_request` validation task。该规则只做本地静态证据缺口提示，不发送 HTTP 请求、不扫描 URL、不读取 token/cookie/session、不执行 HarmonyOS SDK、不声明可上架。

ArkTS IAP 入口存在时，`iapValidationSignals[]` 和 `iapValidationIssues[]` 必须保留 `sourceLanguage = "arkts"` 和 `arktsApiUsage`，并由 `arkts.iap_validation_evidence` 承接闭环缺口。ArkTS `@kit.IAPKit`、`iap.createPurchase(...)`、`consumePurchase`、`confirmPurchase`、`restorePurchases` 或同类购买入口必须进入 materials 支付/IAP `validationReview` 和 `iap` validation task。该规则只做本地静态证据缺口提示，不执行支付、不跑沙盒购买、不读取 token/order/session、不探测服务端、不声明可上架。

Android WebView 入口存在时，扫描事实必须包含 `webViewValidationSignals[]` 和 `webViewValidationIssues[]`。当本地 Android Java/Kotlin 源码没有出现导航 allowlist、JSBridge payload/command 校验、文件选择回调、下载处理、cookie/session 清理同步或 WebView 安全硬化等迁移闭环信号时，应生成 `android.webview_validation_evidence` finding。证据必须包含 WebView/JSBridge/文件上传/下载/cookie/mixed-content 信号位置、期望信号、已发现信号和复核动作。该规则只做本地证据缺口提示，不执行 WebView，不访问网络，不调用 JavaScript，不上传/下载文件，不读取 cookie/token，不声称业务一定缺失 WebView 闭环。

Android Provider 不能只被算作普通后台组件。扫描事实必须额外输出 `androidProviderBoundaries[]`，覆盖 Provider 名称、`authorities`、`exported`、`readPermission`、`writePermission`、`grantUriPermissions`、`path-permission` 数量和风险分类。命中后必须触发独立规则 `android.provider_data_boundary_migration`，用于把 ContentProvider 数据共享边界、读写授权、URI 临时授权、跨应用访问和鸿蒙侧存储/共享替代方案整理成可执行迁移清单。

Android 存储/文件访问不能只依赖通用 `file.access` 能力规则。扫描事实必须额外输出 `androidStorageSignals[]`，覆盖 `READ_EXTERNAL_STORAGE`、`WRITE_EXTERNAL_STORAGE`、`READ_MEDIA_*`、`MANAGE_EXTERNAL_STORAGE` 等存储/媒体权限，Provider URI 分享边界，以及 Gradle 中命中文件、相册、上传下载或 document/file 类风险的依赖。ArkTS 文件/媒体 API 行也进入同一材料清单，但必须带 `sourceLanguage = "arkts"` 和 `arktsApiUsage`。Android 来源命中后必须触发独立规则 `android.storage_file_migration`，用于把外部存储、媒体访问、文件导入导出、Provider URI 分享和鸿蒙侧沙箱/相册/文件共享替代方案整理成可执行迁移清单。

本轮继续把 Android 存储/文件访问从“迁移清单”推进到“读写闭环证据”。真实迁移中，`READ_MEDIA_*`、`READ_EXTERNAL_STORAGE`、FileProvider、DocumentFile 或文件/媒体依赖只能证明项目有文件入口；如果本地 Java/Kotlin 源码看不到 Content URI 输入/输出流、应用私有目录或 MediaStore scoped 写入、URI 授权持久化/撤销、MIME/大小校验、导入导出错误恢复等证据，迁移负责人仍需要补一轮沙箱、Picker、导入导出、分享撤销、上传下载和隐私材料验收。工具必须从 Android Java/Kotlin 源码中提取存储/文件闭环信号，并在存储/文件入口存在但本地信号不足时生成独立 finding 和 materials 复核动作。该能力只说明“当前仓库缺少本地可见存储/文件闭环证据”，不打开文件，不读取媒体内容，不触发权限弹窗，不上传或下载文件，不判断隐私合规结论，不替开发者完成上架审核。

Android 相机/相册/媒体选择不能只依赖通用 `capability.media` 或存储/文件清单。扫描事实必须额外输出 `androidMediaSignals[]`，覆盖 `android.permission.CAMERA`、`READ_MEDIA_IMAGES`、`READ_MEDIA_VIDEO`、`READ_MEDIA_VISUAL_USER_SELECTED`、`ACCESS_MEDIA_LOCATION`、Photo Picker / `ActivityResultContracts.PickVisualMedia`、`TakePicture`、`ACTION_IMAGE_CAPTURE`、`ACTION_VIDEO_CAPTURE`、`ACTION_PICK`、`ACTION_GET_CONTENT`、`ACTION_OPEN_DOCUMENT`、CameraX `ProcessCameraProvider` / `ImageCapture` / `PreviewView`、MediaStore 和 EXIF 元数据。命中后必须触发 `android.media_picker_migration`，用于把拍照、录像、相册选择、媒体 URI、元数据隐私、权限授权/拒绝、取消和目标真机验证整理成可执行迁移清单。

Android 相机/相册/媒体选择入口存在时，扫描事实必须包含 `mediaPickerValidationSignals[]` 和 `mediaPickerValidationIssues[]`。当本地 Android Java/Kotlin 源码没有同时出现至少一类核心处理信号（ActivityResult 回调处理、拍摄输出 URI、CameraX 生命周期或媒体 URI 处理）和至少一类治理/恢复信号（EXIF 隐私处理、MIME/大小校验或取消/错误恢复）时，应生成 `android.media_picker_validation_evidence` finding。证据必须包含触发媒体信号、期望信号、已发现信号和复核动作。该规则只做本地证据缺口提示，不打开相机、不读取照片/视频、不触发权限弹窗、不上传媒体、不抽取 EXIF 内容、不声称业务一定缺失媒体闭环。

Android 后台任务调度不能只依赖通用 `capability.background` 或组件清单。扫描事实必须额外输出 `androidBackgroundTaskSignals[]`，覆盖 `SCHEDULE_EXACT_ALARM`、`USE_EXACT_ALARM`、`RECEIVE_BOOT_COMPLETED`、`WAKE_LOCK`、`FOREGROUND_SERVICE`、`REQUEST_IGNORE_BATTERY_OPTIMIZATIONS`、WorkManager `WorkManager` / `OneTimeWorkRequest` / `PeriodicWorkRequest` / `Constraints` / `Worker`、AlarmManager `setExact` / `setExactAndAllowWhileIdle` / `setRepeating`、JobScheduler `JobScheduler` / `JobInfo.Builder` / `JobService`、开机重建 receiver、前台服务和 AndroidX WorkManager 依赖。命中后必须触发 `android.background_task_migration`，用于把周期任务、精确触发、开机恢复、约束、重试/幂等、耗电、通知、特殊权限和长时真机验证整理成可执行迁移清单。

后台任务调度也必须输出 `backgroundTaskValidationSignals[]` 与 `backgroundTaskValidationIssues[]`。当 `androidBackgroundTaskSignals[]` 非空但本地源码缺少“调度/结果闭环 + 系统状态/生命周期闭环 + 目标真机后台任务矩阵”组合时，必须触发 `android.background_task_validation_evidence`。该规则用于把 Worker 结果/重试/退避、唯一任务幂等、约束不可满足降级、精确闹钟拒绝降级、PendingIntent 取消/更新、开机/升级重排队、前台服务通知生命周期、电池/Doze 治理和目标真机矩阵从口头计划推进为可审查证据。

敏感权限应有分级字段：`permissionSensitivity = normal | sensitive | restricted`。当敏感权限缺少 `reason` 或 `usedScene` 时，应生成独立 finding。

当敏感权限声明了 `usedScene.abilities`，但其中任一名称无法匹配同一 `module.json5` 的 `module.abilities[*].name` 时，应生成 `permission.used_scene_ability_mismatch` finding。该规则只检查本地配置一致性，不推断运行时路由、不执行权限弹窗、不验证用户授权结果。

当敏感权限声明了 `usedScene.when`，但取值不是 `inuse` 或 `always` 时，应生成 `permission.used_scene_when_invalid` finding。该规则只检查静态枚举值，不判断具体业务场景是否应选择后台授权，不替代真机权限验证或应用市场审核。

对于 `AppScope/app.json5`，扫描事实必须包含 `bundleName`、`versionCode`、`versionName`、`icon`、`label` 的存在性与基础格式检查；字段缺失或明显非法时应生成独立 finding。

对于 `build-profile.json5`，扫描事实必须包含 `products`、`modules`、`signingConfigs`、产品引用的 `signingConfig` 与模块 `srcPath`。产品引用不存在的签名配置、空签名配置、缺少产品或模块时应生成独立 finding。

build-profile 签名配置字段是构建/上架签名证据，不是账号登录/OAuth 证据。坏配置样例中的空 `signingConfigs`、产品引用缺失 `signingConfig` 或签名 profile 缺口必须继续生成 `config.build_profile_signing`，但不得进入账号能力清单或账号 validation review。

对于 DevEco/Hvigor 工程结构，扫描事实必须包含 `devecoStructure.buildProfileModules[]`、`devecoStructure.detectedModules[]` 和 `devecoStructure.issues[]`。当 `srcPath` 不存在、`srcPath/src/main/module.json5` 缺失、build-profile 模块名与 `module.json5` 的 `module.name` 不一致，或真实模块没有被 build-profile 声明时，应生成独立 finding。

对于 DevEco/Hvigor 构建日志，扫描事实必须包含 `devecoBuildLogIssues[]`。当本地日志出现 `BUILD FAILED`、`Hvigor` 错误、模块文件缺失、资源无法解析、签名/证书缺失、依赖解析失败、SDK/工具链缺失、ArkTS/TypeScript/JavaScript 编译或语法失败、HAP/HAR/HSP 产物打包或输出失败等信号时，应生成 `deveco.hvigor_build_log_errors` finding。该规则只消费已有日志，不执行构建，不判断根因已经唯一确定；输出必须包含日志文件、行号、错误分类、摘录和复验动作。materials 必须进一步从这些 issue 生成 `devecoBuildLogTasks[]` 和 `devecoBuildLogOwnerWorkload[]`，让日志修复可以导出为本地任务表和 owner lane 负载表，但不得把任务表或 workload 表当成构建已执行、根因已确认或外部账号已分派的证据。

当项目存在敏感权限、定位、文件/相册、支付/IAP 等上架敏感面，且仓库内没有可识别的隐私政策/个人信息保护材料文件时，应生成隐私材料缺失 finding。证据必须指向触发该判断的权限、依赖或能力文件，而不是凭空报错。

当项目存在隐私材料文件但内容没有覆盖扫描到的敏感面时，应生成隐私材料覆盖不足 finding。第一批覆盖主题为：定位、相册/图片/相机、文件访问、支付/IAP、账号/个人信息、推送、第三方 SDK。

当项目扫描到需要披露的第三方 SDK/依赖，且仓库内已经存在隐私材料，但材料中没有出现具体依赖名、SDK 矩阵名称或供应商名称时，应生成 `submission.sdk_disclosure_incomplete` finding。证据必须同时包含依赖声明位置和已有隐私材料文件，输出缺失的 dependency、vendor、matrixId、expectedNames 和复验动作。该规则不要求隐私材料必须采用某种法务模板，也不把“是否合规”包装成自动结论。

当项目已经在隐私材料中具名披露某个 SDK/供应商，但材料没有在 SDK 名称附近、同段落或同表格行覆盖该 SDK 矩阵 topics 对应的用途或数据主题时，应生成 `submission.sdk_disclosure_topic_incomplete` finding。证据必须包含依赖声明位置、已命中的隐私材料位置、requiredTopics、coveredTopics、missingTopics，以及全篇已出现但未绑定到该 SDK 项的 unboundTopics/unboundTopicEvidence。该规则只提示“材料主题需要补齐或绑定到具体 SDK 项”，不声称某段隐私政策违法或通过/不通过审核。

当隐私材料包含 Markdown 或 HTML 的第三方 SDK 清单表格时，扫描事实必须输出 `submissionMaterials.sdkDisclosureRows[]`，每行包含 `format`、`headers[]`、`cells[]`、`columnMap`、`line` 和 `rowText`。当某个 SDK/供应商在表格行中命中，且 required topic 在同一行的用途/数据单元格中出现时，该 topic 应以 `binding = sdk_disclosure_table_row` 计入 `coveredTopics`，并在 materials 中输出 `tableEvidence[]`。表格解析只做静态结构提取，不推断未写出的用途、不补写隐私政策。

当已识别的 SDK 披露表格缺少用途、数据类型或共享方式关键列时，应生成 `submission.sdk_disclosure_table_incomplete` finding。证据必须包含表格所在文件、表头行、已识别 headers、presentColumns、missingColumns 和受影响行数。该规则只提示“表格结构需要补齐”，不声称材料违法或审核必退。

当已识别的 SDK 披露表格具备关键列，但某个 SDK 行的关键单元格为空时，应生成 `submission.sdk_disclosure_table_cell_incomplete` finding。证据必须包含表格所在文件、行号、表头、单元格、sdkName、emptyColumns/emptyRequiredCells 和 tableId。该规则只提示“表格行内容需要补齐”，不推断空白单元格应填写什么，不声称材料违法或审核必退。

当已识别的 SDK 披露表格中同一 SDK 名称出现多行，且用途、数据类型或共享方式列存在多个非空且不同的值时，应生成 `submission.sdk_disclosure_table_conflict` finding。证据必须包含 sdkName、normalizedSdkName、conflictingColumns、valuesByColumn、行号、表格 ID 和涉及单元格。该规则只提示“材料之间需要统一口径”，不判断哪个材料正确，不声称材料违法或审核必退。

当项目已经有结构化 SDK 披露表格时，表格应能与本地扫描到的需披露依赖互相核对：需披露依赖没有任何表格行命中时，或表格中的 SDK 名称无法匹配任一需披露依赖别名时，应生成 `submission.sdk_disclosure_table_dependency_mismatch` finding。证据必须包含 issue type、dependency/vendor/matrixId 或 sdkName、表格行、expectedNames、tableFiles 和 knownDependencies。该规则只提示“材料与工程证据需要复核”，不声称材料违法、不判断 SDK 一定不存在、不替开发者提交审核。

当结构化 SDK 披露表格行匹配到工程依赖后，表格行的用途/数据主题应和本地工程主题、依赖矩阵主题互相核对：行内出现定位、相册/相机、推送、账号、支付、IAP、生物认证、蓝牙/NFC/扫码、后台任务等主题，但工程扫描没有对应主题证据时，或行内没有覆盖依赖矩阵要求主题时，应生成 `submission.sdk_disclosure_table_topic_mismatch` finding。证据必须包含 issue type、dependency/vendor/matrixId、rowTopics、projectTopics、requiredTopics、unbackedTopics 或 missingTopics 以及表格行。该规则只提示“表格主题与工程证据需要复核”，不判断最终合规、不推断运行时行为。

当同一结构化 SDK 披露表格行同时命中多个本地需披露依赖别名时，应生成 `submission.sdk_disclosure_table_ambiguous` finding。证据必须包含 issue type、sdkName、row、matchedDependencies[]、matchedNames[] 和 tableRowCount。该规则只提示“该表格行无法把用途/数据主题稳定绑定到单个 SDK”，不自动拆分材料、不判断哪个 SDK 实际处理哪些数据、不上传材料。

当结构化 SDK 披露表格的用途、数据类型或共享方式单元格非空但内容是占位、泛化或跳转式描述时，应生成 `submission.sdk_disclosure_table_vague_cell` finding。证据必须包含 sdkName、row、vagueCells[]、column、value、reason 和 tableRowCount。该规则只提示“该单元格不可审查”，不推断应填写内容、不生成隐私政策、不判断材料违法或审核必退。

当结构化 SDK 披露表格中两个及以上不同工程依赖对应的 SDK 行完全复用同一组用途、数据类型和共享方式时，应生成 `submission.sdk_disclosure_table_copy_paste` finding。证据必须包含 issue type、signature、repeatedColumns[]、valuesByColumn、rows[]、matchedDependencies[]、tableFiles 和 tableRowCount。该规则只提示“不同 SDK 的披露口径疑似模板复制，需要逐行复核”，不判断哪一行正确、不自动改写材料、不生成隐私政策、不上传材料。

当结构化 SDK 披露表格中同一工程依赖对应的同一 SDK 出现两行及以上，且用途、数据类型和共享方式完全一致、非空且非占位时，应生成 `submission.sdk_disclosure_table_duplicate_row` finding。证据必须包含 issue type、signature、repeatedColumns[]、valuesByColumn、sdkName、normalizedSdkName、matchedDependency、rows[]、tableFiles 和 tableRowCount。该规则只提示“同一 SDK 披露行重复，需要合并或解释唯一维护来源”，不判断哪一行正确，不自动合并或删除材料，不生成隐私政策，不上传材料。

当结构化 SDK 披露表格包含供应商/厂商列，且某个已匹配工程依赖的 SDK 行供应商值无法匹配该依赖的矩阵供应商或别名时，应生成 `submission.sdk_disclosure_table_vendor_mismatch` finding。证据必须包含 issue type、sdkName、vendorValue、expectedVendors[]、expectedNames[]、matchedDependency、otherDependencyMatches[]、row、tableFiles 和 tableRowCount。该规则只提示“供应商列与工程依赖证据需要复核”，不强制表格必须有供应商列、不联网验证公司主体、不判断材料违法或审核必退。

依赖风险应支持第一批矩阵：支付/IAP、账号登录/OAuth、推送、地图 SDK/MapView、定位、WebView、文件/相册、统计/埋点、崩溃诊断和广告变现。依赖风险不能只提示“发现依赖”，必须指向迁移、上架、商业化、隐私披露或真机测试影响。Android Google Play Billing / BillingClient 依赖必须按 IAP/订阅而不是普通依赖处理，输出商品、订阅、票据校验、权益发放、沙盒、退款和平台规则替代检查动作。账号登录/OAuth 依赖必须按 `account_auth` 而不是普通依赖处理，输出账号提供方、授权范围、OAuth 回调、token/session、退出/撤销授权、隐私披露和真机登录验收动作。Google Maps SDK 必须按 `map` 矩阵项处理，Google Play services Location 必须按 `location` 矩阵项处理，不能退回泛化 heuristic。Firebase Analytics、Firebase Crashlytics 和 Google Mobile Ads / AdMob 必须分别按 `analytics`、`crash_reporting` 和 `ads` 矩阵项处理，输出事件/用户属性、崩溃诊断、自定义 key、广告位、广告标识、个性化广告、第三方 SDK 披露和替代方案复核动作；该规则不执行 SDK、不发送埋点/崩溃/广告请求、不读取 advertising ID、不声称隐私合规通过。

Android BillingClient 依赖存在时，扫描事实必须包含 `iapValidationSignals[]` 和 `iapValidationIssues[]`。当本地 Java/Kotlin 源码没有出现购买确认、消耗、purchase token、服务端验证、恢复购买或权益发放等闭环信号时，应生成 `commercial.iap_validation_evidence` finding。证据必须包含 BillingClient 依赖位置、期望信号、已发现信号和复核动作。该规则只做本地证据缺口提示，不执行支付，不读取或导出 token，不联网验证服务端，不声称业务一定未校验。

Android 账号/OAuth 依赖、登录回跳或 ArkTS `@kit.AccountKit` 账号 API 存在时，扫描事实必须包含 `accountAuthValidationSignals[]` 和 `accountAuthValidationIssues[]`。当本地 Java/Kotlin 或 ArkTS 源码没有出现 ID token / auth code / access token、token/session 持久化或刷新、服务端校验、退出登录或撤销授权等闭环信号时，应生成 `identity.account_auth_validation_evidence` finding。证据必须包含账号依赖、登录回跳或 ArkTS API 位置、期望信号、已发现信号、`sourceLanguage` 和复核动作。该规则只做本地证据缺口提示，不执行登录，不请求 OAuth token，不读取或导出 token，不联网验证服务端，不声称业务一定未接入账号闭环。

Android 或 ArkTS 通知/推送入口存在时，扫描事实必须包含 `notificationPushValidationSignals[]` 和 `notificationPushValidationIssues[]`。当本地 Java/Kotlin 源码没有满足“一个交付信号 + 一个韧性治理信号 + 目标真机通知/推送矩阵证据”的组合时，应生成 `android.notification_push_validation_evidence` finding；当 ArkTS notificationManager / Notification Kit 入口缺少同类闭环证据时，应生成 `arkts.notification_push_validation_evidence` finding，并保留 `sourceLanguage = "arkts"` 与 `arktsApiUsage`。证据必须包含通知权限、push 组件、推送 SDK 或 ArkTS notification API 位置、期望组合、已发现信号、触发信号和复核动作。该规则只做本地证据缺口提示，不发送推送，不注册厂商云，不读取或导出 push token，不探测设备权限或通知开关，不声称业务一定未接入推送闭环。

Android 或 ArkTS WebView/ArkWeb 入口存在时，扫描事实必须包含 `webViewValidationSignals[]` 和 `webViewValidationIssues[]`。当本地 Java/Kotlin 源码没有出现导航 allowlist、JSBridge 参数/命令校验、文件选择回调、下载处理、cookie/session 清理同步或 WebView 安全硬化等闭环信号时，应生成 `android.webview_validation_evidence` finding；当 ArkTS Web/ArkWeb 入口缺少同类闭环证据时，应生成 `arkts.webview_validation_evidence` finding，并保留 `sourceLanguage = "arkts"` 与 `arktsApiUsage`。证据必须包含 WebView/ArkWeb 信号位置、期望信号、已发现信号和复核动作。该规则只做本地证据缺口提示，不执行 WebView/ArkWeb，不访问网络，不调用 JavaScript，不上传/下载文件，不读取 cookie/token，不声称业务一定未接入 WebView 闭环。

Android 地图 SDK/MapView 事实必须包含 `androidMapSignals[]`。当 Gradle 依赖或 Android Java/Kotlin 源码出现 Google Maps SDK、Huawei Map Kit、AMap、MapView、MapFragment、`getMapAsync`、GoogleMap、Marker/Overlay、Camera/Viewport、地图 UI 或地图 API key 信号时，应生成 `android.map_sdk_migration` finding。该规则只做本地静态清单，不运行地图 SDK、不请求定位、不探测地图服务、不生成 HarmonyOS 地图代码。

Android 地图 SDK/MapView 入口存在时，扫描事实必须包含 `mapValidationSignals[]` 和 `mapValidationIssues[]`。当本地 Java/Kotlin 源码没有满足“生命周期/加载/错误兜底信号 + Marker/Overlay 或 Camera/Viewport 校验信号 + 弱网/离线/目标真机地图矩阵证据”的组合时，应生成 `android.map_validation_evidence` finding。证据必须包含触发地图信号、期望组合、已发现信号、缺失信号、证据文件和复核动作。该规则只做本地证据缺口提示，不加载地图、不访问网络、不请求定位、不调用 GMS/HMS、不声称业务一定缺失地图闭环。

Android 或 ArkTS 存储/文件入口存在时，扫描事实必须包含 `storageFileValidationSignals[]` 和 `storageFileValidationIssues[]`。当本地 Android Java/Kotlin 源码没有出现 Content URI 输入/输出流、应用私有目录或 MediaStore scoped 写入中的至少一种核心读写闭环信号，或缺少 URI 权限生命周期、Provider 授权处理、MIME/大小校验、导入导出错误恢复中的至少一种配套治理信号时，应生成 `android.storage_file_validation_evidence` finding；当 ArkTS fs、photoAccessHelper、Picker 或文件/媒体 API 缺少沙箱读写、Picker/媒体结果处理、MIME/大小校验、取消/权限拒绝/空间不足/错误恢复或目标真机证据时，应生成 `arkts.storage_file_validation_evidence` finding，并保留 `sourceLanguage = "arkts"` 与 `arktsApiUsage`。证据必须包含触发存储/文件信号、期望信号、已发现信号和复核动作。该规则只做本地证据缺口提示，不读取文件、不打开相册、不触发权限弹窗、不执行上传/下载、不访问 URL、不读取 cookie/token、不声称业务一定缺失文件闭环。

第三方 SDK 风险必须优先来自外置 `data/sdk-risk-matrix.json`。扫描器可保留兜底正则，但报告中要能区分 `source = matrix | heuristic`，矩阵命中的 SDK 要输出供应商、风险类型、涉及主题和建议。

`dependency.sdk_matrix_risk` 的官方来源必须解释平台约束边界，而不是伪造“官方风险矩阵”。其 `sourceRefs` 应同时包含外置矩阵、HarmonyOS SDK/提交/测试等官方规范入口，以及真实开发者反馈来源。`sourceSummary.hasOfficial` 表示该规则有官方边界依据；矩阵条目的具体 vendor/riskKind/topics 仍以 `data/sdk-risk-matrix.json` 为准。

依赖版本事实必须包含 `versionSpec`、`versionRisk.kind` 和 `versionRisk.reproducible`。第一批版本风险不判断“最新版”，只判断可复现性：精确版本为可复现；`latest`、`*`、`x`、`^`、`~`、范围表达式、Git/HTTP/本地路径为需要人工锁定的风险。

依赖锁文件事实必须包含 `dependencyManifests[]`、`dependencyLockfiles[]`、`dependencyLockfileIssues[]` 和 `dependencyLockfileCoverageIssues[]`。当 `oh-package.json5`、`package.json`、`pubspec.yaml` 或 Gradle 构建文件声明了依赖，但同级或可接受范围内没有对应锁文件时，应生成 `dependency.lockfile_coverage` finding。该规则必须把缺失锁文件的清单文件作为证据，而不是要求用户手填依赖管理器信息。

当依赖清单已有对应锁文件，但清单中的直接依赖没有出现在锁文件内容中时，应生成 `dependency.lockfile_consistency` finding。该规则的证据必须同时包含依赖清单文件、缺失依赖名、已匹配锁文件和期望覆盖动作。

依赖可复现性规则的真实反馈来源必须覆盖两类声音：`oh-package.json5` 依赖版本、`latest`、本地路径和版本冲突的开发者经验，以及 `oh-package-lock.json5` 在团队 Git/CI 里频繁变化、是否提交、如何保持一致的真实讨论。规则仍只做可复现性判断，不扩展成依赖安全、漏洞或最新版判断。

React Native 事实必须包含 `reactNative.bridgeUsages[]`、`reactNative.nativeModules[]` 和 `reactNative.bridgeMappings[]`。`bridgeUsages[]` 在可识别时应包含 `moduleName`、`methodName`、`eventName`、`componentName`、`jsIdentifier` 和 `usageKind`；`nativeModules[]` 在可识别时应包含 `moduleName`、`methodName`、`eventName`、`componentName` 和 `exportKind`；`bridgeMappings[]` 应把 JS 方法、事件、组件映射到本地可见的 native 导出证据，并用 `status` 标出已匹配或缺少原生方法、事件、组件导出证据。materials 必须从这些映射生成 `reactNativeModules.migrationTasks[]`，用于本地排期和验收，并支持 `react-native-tasks-jsonl|react-native-tasks-csv` 本地导出；导出行必须声明 schema、证据、native evidence 数量和 offline/no-auth/no-writeback 边界，不创建外部任务、不执行迁移代码。当项目识别到 RN 桥接或原生模块信号时，应生成 `react_native.native_bridge_inventory` finding，提醒团队建立鸿蒙替代、JS API 保持、事件回调、原生组件和真机验证清单。

Flutter 事实必须包含 `flutter.dependencies[]`、`flutter.channelUsages[]`、`flutter.channelApiUsages[]`、`flutter.ohosImplementations[]`、`flutter.ohosApiHandlers[]`、`flutter.pluginDeclarations[]`、`flutter.pluginRegistrationSignals[]` 和 `flutter.targetDeviceEvidence[]`。`channelUsages[]` 必须覆盖 Dart `MethodChannel`、`EventChannel`、`BasicMessageChannel` 与 PlatformView 信号；`channelApiUsages[]` 必须覆盖 Dart `invokeMethod`、`receiveBroadcastStream().listen(...)` 和 `BasicMessageChannel.send(...)` 的调用面，并保留 channelType、channelName、apiKind、method/message/event 名称、Dart identifier 和证据；`ohosImplementations[]` 必须识别根目录和嵌套 `ohos/` 下 ArkTS/ETS 的插件、通道或平台视图实现证据；`ohosApiHandlers[]` 必须从 `ohos/` 下识别 `call.method` 方法分支、`result.success`、`result.notImplemented`、stream handler 和 message handler；`pluginRegistrationSignals[]` 必须从 `ohos/` 下识别 `registerWith`、registrar messenger、MethodChannel/EventChannel/BasicMessageChannel handler、PlatformView factory 或 generated registrant 等注册语义；`targetDeviceEvidence[]` 只从命名包含 Flutter/channel/target-device/device-matrix 等窄范围本地材料中识别，并必须能在可识别时保留 channelName 或 viewType。materials 必须从这些事实生成 `flutterMigration.migrationTasks[]` 和 `flutterMigration.channelContracts[]`，用于本地排期和验收，并支持 `flutter-migration-tasks-jsonl|flutter-migration-tasks-csv|flutter-channel-contracts-jsonl|flutter-channel-contracts-csv` 本地导出；migration task 导出行必须声明 schema、证据、OHOS evidence 数量、channel contract 回链字段、Flutter task owner/evidence 字段、owner/evidence readiness 字段、`channelRegistrationReady`、`targetDeviceEvidenceReady`、`apiSurfaceReady`、`apiSurfaceState`、`dartApiSurfaceRefs[]`、`ohosApiSurfaceRefs[]`、`apiSurfaceReviewState`、`apiSurfaceCapabilityHints[]`、`apiSurfacePrivacyTopicHints[]`、`apiSurfaceReviewActions[]` 和 offline/no-auth/no-writeback 边界；channel contract 导出行必须声明 `recordType = "flutter_channel_contract"`、`schemaVersion = "flutter-channel-contract.v1"`、Dart evidence、OHOS evidence refs、implementationReady、contractState、registrationReady、registrationState、registrationSignals、targetDeviceEvidenceReady、targetDeviceReviewState、`apiSurfaceApplicable`、`apiSurfaceReady`、`apiSurfaceState`、`dartApiSurface[]`、`ohosApiSurface[]`、`apiSurfaceMissingMethods[]`、`apiSurfaceReviewState`、`apiSurfaceCapabilityHints[]`、`apiSurfacePrivacyTopicHints[]`、`apiSurfaceReviewActions[]`、reviewChecklist 和 testMatrix，不创建外部任务、不执行迁移代码、不运行 Flutter 或 DevEco。API surface review hints 只来自本地 channel/viewType/API 名称关键词，用于提示权限、隐私材料、第三方 SDK 或商业化人工复核，不提升 finding 严重级别、不证明权限已声明、不证明隐私材料合规。`--flutter-task-owners-template` / `--flutter-task-owners <owners.json>` / `--fail-on-flutter-task-owner-gaps` 必须让这些 task 进入本地 owner 分派门禁，`flutterTaskOwnerReadinessItems[]` 和 `flutter-task-owner-readiness-jsonl|flutter-task-owner-readiness-csv` 必须保留 missing owners 文件、未分配、placeholder owner 和 stale owner mapping 缺口。`--flutter-task-evidence-template` / `--flutter-task-evidence <evidence.json>` / `--fail-on-flutter-task-evidence-gaps` 必须让这些 task 进入本地 evidence 闭环门禁，`flutterTaskEvidenceReadinessItems[]`、`flutterTaskEvidenceGate` 和 `flutter-task-evidence-readiness-jsonl|flutter-task-evidence-readiness-csv` 必须保留 missing evidence 文件、缺 task evidence、placeholder evidence、blocked task 和 stale evidence mapping 缺口。当项目识别到 Flutter 插件依赖、平台通道、Dart API 调用、OHOS 实现、OHOS handler、注册语义或目标设备复核证据时，应生成 `flutter.platform_channel_inventory` finding，提醒团队建立 Dart API、OHOS 原生实现、注册入口、PlatformView、事件回调和目标真机验证清单。

WebView/ArkWeb 事实必须包含 `androidWebViewSignals[]`。当 Android Java/Kotlin/XML 源码出现 `android.webkit.WebView`、`setJavaScriptEnabled(true)`、`addJavascriptInterface`、`evaluateJavascript`、`loadUrl`、`WebViewClient`、`WebChromeClient`、`onShowFileChooser`、`setDownloadListener`、DOM storage、mixed content、third-party cookies 或 file access 设置时，应生成 Android WebView 迁移事实；当 ArkTS 源码出现 `@ohos.web.webview`、`@kit.ArkWeb`、`WebviewController` 或 `Web(...)` 时，应生成 `sourceLanguage = "arkts"` 的 WebView/ArkWeb 事实。Android 专属 `android.webview_migration` 只读取 Android 来源行。该规则只做本地静态清单，不加载 URL、不执行 JavaScript、不读取 cookie/login state、不生成 ArkWeb 代码。

Android 地图 SDK/MapView 事实必须包含 `androidMapSignals[]`。当 Android Gradle 或 Java/Kotlin 源码出现 `com.google.android.gms:play-services-maps`、`com.google.android.libraries.maps`、`com.huawei.hms:maps`、AMap 地图依赖、`MapView`、`GoogleMap`、`getMapAsync`、`MarkerOptions`、`PolylineOptions`、`CameraUpdateFactory`、`LatLngBounds` 或 `UiSettings` 时，应生成 `android.map_sdk_migration` finding。该规则只做本地静态清单，不运行地图 SDK、不请求设备定位、不触发权限弹窗、不生成 HarmonyOS 地图代码。

Android 定位事实必须包含 `androidLocationSignals[]`。当 Android Manifest 或 Java/Kotlin 源码出现精确/粗略/后台定位权限、前台定位服务、`FusedLocationProviderClient`、`LocationServices.getFusedLocationProviderClient`、`getCurrentLocation`、`getLastLocation`、`requestLocationUpdates`、`LocationCallback`、`LocationRequest`、高精度定位、`LocationManager` 或 `GeofencingClient/addGeofences` 时，应生成 `android.location_migration` finding。Android 专属定位迁移规则只消费 Android 来源信号，不能把 `sourceLanguage = "arkts"` 的定位 handoff 行误归入 Android 迁移或 Android validation finding。该规则只做本地静态清单，不请求设备定位、不运行地图 SDK、不触发权限弹窗、不生成 HarmonyOS 定位代码。

ArkTS 定位事实也复用 `androidLocationSignals[]` 进入统一定位 materials 模型，但每条 ArkTS 行必须保留 `sourceLanguage = "arkts"`、`kind = "arkts_api"` 和 `arktsApiUsage`。当 ArkTS/TS/JS 源码出现 `@ohos.geoLocationManager`、`geoLocationManager.getCurrentLocation(...)`、`getLastLocation(...)` 或 `locationChange`，且本地仓库没有权限状态处理、精确/模糊定位降级、定位服务不可用兜底、结果/错误处理、订阅清理、频率耗电治理或目标真机定位矩阵组合证据时，应生成 `arkts.location_validation_evidence` finding，并输出 `sourceLanguage = "arkts"` 的 `locationValidationIssues[]`。materials 必须把该缺口写入 `androidLocationSignals[].validationReview.issues[]` 和 `androidValidationTasks[]` 的 `category = "location"` 任务。该规则只做本地静态证据缺口提示，不执行 HarmonyOS SDK、不请求设备位置、不触发权限弹窗、不探测定位服务状态、不生成 HarmonyOS 定位代码、不声明可上架。

ArkTS API 事实必须包含 `arktsApiUsages[]`。当源码出现 WebView/ArkWeb、定位、相机/相册、录音/麦克风、文件、推送、蓝牙/BLE/NFC/扫码、支付/IAP、账号登录等敏感能力 import 或调用时，应生成 `arkts.sensitive_api_usage` finding；其中账号登录 API 证据还必须进入 `accountAuthChecklist[].arktsApiUsages[]`，IAP API 证据必须进入 `commercialChecklist[].arktsApiUsages[]`，WebView/ArkWeb、通知/推送、定位、文件/媒体、相机/相册/媒体选择、音频/麦克风、网络请求、蓝牙/BLE/NFC/扫码和 IAP API 证据还必须进入对应材料清单，并在缺少本地闭环信号时进入对应 `validationReview.issues[]`。ArkTS 文件/媒体 API 证据必须能保留 `@ohos.file.fs`、`@ohos.file.photoAccessHelper`、`photoAccessHelper.getPhotoAccessHelper(...)`、`fs.openSync(...)` 等模块/符号和证据位置，用于生成 `sourceLanguage = "arkts"` 的存储/文件 validation review 与 handoff task；ArkTS 相机/媒体 API 证据必须能保留 `@ohos.multimedia.camera`、`camera.getCameraManager(...)`、PhotoViewPicker/ImagePicker 和 `photoAccessHelper.getPhotoAccessHelper(...)` 等模块/符号和证据位置，用于生成 `sourceLanguage = "arkts"` 的 media picker validation review 与 handoff task；ArkTS 音频/麦克风 API 证据必须能保留 `@ohos.multimedia.audio`、`audio.getAudioManager(...)`、`AudioCapturer` 和 `AVRecorder` 等模块/符号和证据位置，用于生成 `sourceLanguage = "arkts"` 的 audio/microphone validation review 与 handoff task；ArkTS 定位 API 证据必须能保留 `@ohos.geoLocationManager`、`geoLocationManager.getCurrentLocation(...)`、`getLastLocation(...)` 和 `locationChange` 等模块/符号和证据位置，用于生成 `sourceLanguage = "arkts"` 的定位 validation review 与 handoff task；ArkTS 设备能力 API 证据必须能保留 `@ohos.bluetooth.*`、`@ohos.nfc.*`、`@kit.ScanKit`、`ble.startBLEScan(...)`、`ble.createGattClientDevice(...)`、`nfc.getNfcTagInfo(...)` 和 `scanBarcode(...)` 等模块/符号和证据位置，用于生成 `sourceLanguage = "arkts"` 的设备能力 validation review 与 handoff task；ArkTS IAP API 证据必须能保留 `@kit.IAPKit`、`iap.createPurchase(...)`、`consumePurchase`、`confirmPurchase` 或恢复购买等模块/符号和证据位置，用于生成 `sourceLanguage = "arkts"` 的 IAP validation review 与 handoff task。该规则只做能力清单和风险提示，不判断 API 是否废弃、漏洞或官方推荐版本。

ArkTS 权限映射事实必须包含 `arktsPermissionGaps[]`。当源码出现定位、相机、相册、录音/麦克风、网络/http 等通常需要权限声明的 ArkTS API/import，但 `module.json5` 的 HarmonyOS `requestPermissions` 没有出现候选权限声明时，应生成 `arkts.permission_mapping_gap` finding；网络/http 候选权限为 `ohos.permission.INTERNET`。`materials --format arkts-permission-gaps-jsonl|arkts-permission-gaps-csv` 必须把这些缺口导出成一行一个、带稳定 `gapId`、schema/version、证据、本地边界、owner 字段和 evidence closure 字段的交接记录。`--arkts-permission-gap-owners-template` / `--arkts-permission-gap-owners <owners.json>` / `--fail-on-arkts-permission-gap-owner-gaps` 必须让这些 gap 进入本地 owner 分派门禁，`arktsPermissionGapOwnerReadinessItems[]` 和 `arkts-permission-gap-owner-readiness-jsonl|arkts-permission-gap-owner-readiness-csv` 必须保留 missing owners 文件、未分配、placeholder owner 和 stale gap owner mapping 缺口。`--arkts-permission-gap-evidence-template` / `--arkts-permission-gap-evidence <evidence.json>` / `--fail-on-arkts-permission-gap-evidence-gaps` 必须让这些 gap 进入本地关闭证据门禁：只有 `status=done`、`result=passed`、真实 reviewer 和至少一个非占位项目内相对 `evidenceRefs[]` 同时满足才算关闭；missing evidence 文件、缺 gap 记录、placeholder evidence、blocked/failed、未 done/passed 和 stale gap evidence mapping 必须进入 `arktsPermissionGapEvidenceReadinessItems[]`，并可通过 `arkts-permission-gap-evidence-readiness-jsonl|arkts-permission-gap-evidence-readiness-csv` 导出。该规则只做本地静态候选映射、本地派工门禁和本地证据闭环门禁，不声称覆盖所有系统能力、所有 API 重载或编译器权限推断，也不声明权限、运行 DevEco/Hvigor、验证运行时弹窗、验证 evidenceRefs 文件存在、签名、证明隐私合规或提交应用。

入口文件事实必须包含 `moduleEntryFileIssues[]`。当 `module.json5` 的 `module.srcEntry`、`abilities[*].srcEntry` 或 `$profile:main_pages` 中声明的页面路径无法在模块 `src/main/ets` 下找到对应 `.ets` 文件时，应生成 `config.module_entry_files` finding。该规则只检查本地文件存在性，不编译 ArkTS，也不推断运行时路由逻辑。

SARIF 输出必须满足 SARIF 2.1.0 最小结构：`version`、`runs[*].tool.driver.rules`、`runs[*].results`、`locations[*].physicalLocation.artifactLocation.uri` 和 `region.startLine`。
SARIF `tool.driver.rules` 必须按 `ruleId` 去重。
当规则同时提供 `customEvidence` 和 `evidenceKinds` 时，报告必须合并两类证据并按 `kind + file + line + excerpt` 去重，不能互相覆盖。
每条 finding 必须有稳定 `fingerprint`，至少由 `ruleId` 和主证据归一化位置构成，供 baseline 对比使用。
使用配置文件时，报告必须包含 `config` 摘要，列出配置路径、禁用规则、严重级别覆盖和最终 fail-on。

初始化命令输出必须包含实际写入文件清单。开启 `--ci` 时，输出必须包含 `ciFiles[*].provider` 和 `ciFiles[*].path`，便于团队审查将要提交的流水线文件。

验证命令输出必须面向 CI 和人工审查都稳定可用。`verify --json` 不能混入日志；失败项必须给出可执行建议，例如重新运行 `init --force`、补交 CI 文件或重新生成 baseline。

Action-plan 输出必须是面向修复排期的 Markdown，不替代 JSON/SARIF。它必须包含扫描摘要、P0/P1/P2 分组、每条任务的规则 ID、严重级别、负责人建议、验收口径、修复建议、证据文件和影响面。若存在 baseline，新增风险必须优先于历史风险展示。

规则解释命令和 JSON finding 必须输出同一份 `remediation`，避免 action-plan 与机器报告出现修复口径不一致。

规则解释命令、JSON finding、Markdown、action-plan 和 SARIF properties 必须透传来源信息。SARIF 中至少保留 `sourceRefs`、`sources` 与 `sourceSummary`，方便 CI 平台和后续平台化消费。

`data/source-registry.json` 是来源注册表。新增规则或新增来源时，必须先在注册表中补齐来源，再在规则上引用来源 ID。未知来源 ID 必须在测试中失败，不能静默丢失。

真实反馈来源必须优先使用可复核的 issue、论坛帖或开发者社区页面。仓库首页、样例仓库和官方文档可以作为实现或规范佐证，但不能冒充真实反馈；只有社区来源或仓库 issue 来源才能让 `hasFieldFeedback = true`。

来源质量字段：

- `evidenceStrength = normative | implementation | field_report | heuristic`。
- `reviewedAt` 是本工具注册表复核日期，不等于来源网页最后更新时间。
- `scope[]` 描述来源适用范围，例如 `submission`、`migration`、`testing`、`commercial`、`ci`。
- `productRefs[]` 可选，描述来源支撑的非规则产品能力，例如 `ci.github_workflow`、`ci.gitee_workflow`、`research.source_index`。
- `sourceSummary.decisionGrade = strong | moderate | exploratory`。同时包含官方规范来源和其他佐证来源时为 strong；只有单类官方/实现/内置来源时为 moderate；只有社区反馈或启发式来源时为 exploratory。

## 7. 上线边界

第一版是本地 CLI，可通过 npm 包、压缩包或仓库脚本运行。它不依赖远程服务，不上传用户代码。

后续 SaaS / Web API 只能包在 CLI 之后，不能反过来替代真实扫描能力。

发布包必须是可审计的最小运行集合：包含 `bin/`、`src/`、`data/`、样例工程、必要 SDD/README 文档、`CHANGELOG.md` 和发布检查清单；不得包含测试临时报告、baseline、测试目录产物或本地调研草稿。`npm pack --dry-run --json` 必须作为上线前门禁，证明 tarball 内容可控。

每次准备发布前必须更新 `CHANGELOG.md`，并用发布检查清单记录最低门禁：语法检查、CLI 测试、来源注册表审计、pack dry-run、tarball 安装烟测和根目录副产物清理。

发布烟测必须自动化为 `npm run release:smoke`：脚本在系统临时目录执行 `npm pack --pack-destination`，创建干净 consumer 项目，安装刚生成的 tarball，并从安装后的 `harmonyos-radar` 二进制运行 `doctor --json`、`manifest --json`、`roadmap --json`、真实样例 `profile --json`、`sources verify --json`、真实样例 `scan --json`、真实样例 `materials --json`、Flutter 混合样例 scan/materials、Flutter migration task JSONL/CSV 导出、Flutter channel contract JSONL/CSV 导出、Flutter task owner 模板、placeholder gate、完整 owner gate、wrong schema/projectPath `invalid_config`、missing team、partial/stale owner 合并、Flutter task owner readiness JSONL/CSV 导出、Flutter task evidence 模板、placeholder evidence gate、完整 evidence gate、wrong schema/projectPath/evidenceRefs 项目外引用/URL/绝对路径 `invalid_config`、空白 reviewer gate、partial/blocked/stale evidence 合并、Flutter task evidence readiness JSONL/CSV 导出、Flutter owner+evidence readiness JSONL/CSV 导出和 bundle manifest 中 `gates.flutterTaskOwner` / `gates.flutterTaskEvidence` / `gates.flutterTaskReadiness` disabled/ok 摘要、DevEco/Hvigor 构建日志样例的 `devecoBuildLogTasks[]`、`devecoBuildLogOwnerWorkload[]`、任务 JSONL/CSV 导出与 owner workload JSONL/CSV 导出、DevEco/Hvigor build-log task evidence 模板、placeholder evidence gate、完整 evidence gate、wrong schema/projectPath/evidenceRefs 项目外引用 `invalid_config`、partial/stale evidence 合并、build-log task evidence readiness JSONL/CSV 导出、build-log task readiness JSONL/CSV 导出、build-log task readiness gate 的 missing/ready/partial/blocked 路径和 ready bundle manifest、ArkTS AccountKit、ArkTS WebView/ArkWeb、ArkTS file/media storage closure validation、ArkTS camera/photoAccessHelper media picker closure validation、ArkTS audio/microphone closure validation、ArkTS IAP/Purchase Kit closure validation、ArkTS network request closure validation、ArkTS 蓝牙/BLE/NFC/扫码 device-capability closure validation、ArkTS notification closure validation 与 ArkTS geoLocationManager location closure validation、SDK 运行时闭环 ready 计数、复制安装后 Android 样例并删除 analytics/crash/ads 闭环信号后的 `sdk_runtime` 缺口任务、RN task JSONL/CSV 导出、RN task owner 模板/门禁/readiness JSONL/CSV 导出、RN task evidence 模板、placeholder evidence gate、完整 evidence gate、wrong schema/projectPath/evidenceRefs 项目外引用/URL/绝对路径 `invalid_config`、空白 reviewer gate、partial/blocked/stale evidence 合并、RN task evidence readiness JSONL/CSV 导出、RN task owner+evidence readiness JSONL/CSV 状态板、RN readiness gate 的 missing/ready/missing-team/partial/blocked 路径、RN gate task ID 数组和 ready/disabled bundle manifest、Android validation task JSONL/CSV 导出、Android validation task readiness JSONL/CSV 状态板、Android validation task readiness gate 的缺失/partial/完整路径、状态桶 task ID 和 ready bundle manifest、Android validation task owners 模板、placeholder owner gate、完整 owner gate、owner projectPath wrong-project `invalid_config` 与 trim 正例、partial/stale owner 合并、Android validation task owner readiness JSONL/CSV 导出、Android validation task evidence 模板、placeholder evidence gate、完整 evidence gate、evidence projectPath wrong-project `invalid_config` 与 trim 正例、evidenceRefs 绝对路径/项目外引用 `invalid_config`、partial/stale evidence 合并、Android validation task evidence readiness JSONL/CSV 导出、`materials --bundle-out` 首次写入/重复写入拒绝/`--force` 安全覆盖/脏目录拒绝和 `sources coverage --json --fail-on-gaps`。脚本还必须确认安装后的 `portfolio --bundle-out` 同样覆盖首次写入、重复写入拒绝、`--force` 安全覆盖和脏目录拒绝。脚本还必须确认安装后的 `doctor --json` 暴露 `package.files_boundary`、`release.changelog_version`、`release.gates_defined` 与 `sdd.documents` 通过，防止包边界、发布门禁、包版本、CHANGELOG 和 SDD 合同漂移；从安装后的 CLI 触发至少缺少位置参数、未知 flag、未知规则和无效配置四类 JSON 失败路径，确认 stdout 可解析、stderr 为空、错误码稳定且敏感值脱敏；同时验证安装后的 `scan <sample> --json` 在 stdout 消费者提前关闭时退出 0、已采样到 stdout 且 stderr 不泄漏 EPIPE/broken pipe/Node.js 栈。`npm run release:check` 必须聚合语法检查、CLI 测试、来源注册表审计、来源覆盖门禁、pack dry-run 和 release smoke，作为交接前一键自动化总门禁；它不替代人工发布复核，也不代表已执行 npm 发布。脚本必须默认清理临时目录，且不得在仓库根目录留下 `.tgz`、`tmp-*`、报告、SARIF、action-plan 或材料文件。
