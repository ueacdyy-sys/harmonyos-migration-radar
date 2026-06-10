# 调研来源索引

## 官方资料

- 华为 2025 年年度报告：https://www.huawei.com/cn/annual-report/2025
- HarmonyOS SDK：https://developer.huawei.com/consumer/cn/sdk/
- HarmonyOS 开发者测试服务：https://developer.huawei.com/consumer/cn/testing/get-started/
- 提交 HarmonyOS 应用：https://developer.huawei.com/consumer/cn/app/submit/
- module.json5 配置文件：https://developer.huawei.com/consumer/cn/doc/harmonyos-guides-V5/module-configuration-file-V5
- HarmonyOS Samples module.json5 示例：https://gitee.com/harmonyos_samples
- HarmonyOS 应用工程结构与配置文件：以官方开发者文档为准，后续规则新增前必须补来源链接。
- GitHub Actions 工作流语法：https://docs.github.com/actions/reference/workflows-and-actions/workflow-syntax
- Gitee Go YAML 配置文件：https://gitee.com/help/articles/4293
- Gitee Go YAML 格式说明：https://gitee.com/help/articles/4292

## 开发者反馈

- V2EX：鸿蒙开发与审核抱怨讨论：https://www.v2ex.com/t/1174403
- V2EX：独立开发周记 148，鸿蒙上架失败：https://global.v2ex.com/t/1178870
- V2EX：独立开发周记 166，IAP 与账号接入摩擦：https://www.v2ex.com/t/1207284
- DCloud：uni-app 打通鸿蒙踩坑日记：https://ask.dcloud.net.cn/article/42270
- Gitee：OpenHarmony-SIG flutter_packages Issue：https://gitee.com/openharmony-sig/flutter_packages/issues
- Gitee：OpenHarmony-SIG flutter_flutter Issue：https://gitee.com/openharmony-sig/flutter_flutter/issues
- Gitee：ohos_react_native Issue：https://gitee.com/openharmony-sig/ohos_react_native/issues

## 用户需求反馈

- V2EX：纯血鸿蒙用户希望有什么软件：https://v2ex.com/t/1172523
- V2EX：卓易通兼容讨论：https://www.v2ex.com/t/1190884

## 本地决策报告

- 桌面报告：`C:\Users\Administrator\Desktop\harmonyos_decision_grade_gap_report.html`

## 后续采集规则

只收集能转成规则的问题：

- 有明确技术栈。
- 有报错或审核反馈。
- 有权限、SDK、插件、真机、上架材料等可归类原因。
- 能判断是否会影响上线。

## 结构化落地

规则输出使用 `data/source-registry.json` 作为来源注册表。新增规则前先登记来源 ID，再在规则中引用 `sourceRefs`，确保 `rules`、`explain`、扫描报告和 SARIF 都能追溯依据。
