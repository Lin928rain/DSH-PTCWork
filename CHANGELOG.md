# 更新日志

## 2.0.0 · 2026-12-15

- 适配 DSH 0.3.0-rc.2 的 PtcToolRegistry，PTC 和 Native 继续使用 run_code 和 ptc_run。
- 保留 ptc_scripts、CLI、脚本数据库、项目隔离、版本校验和子工具调用来源。
- 为 MultipleConnect 的独立定时任务提供当前 Agent 的 PTC 工具可见性检查。
- 旧版 DSH 使用 v0.2.2。升级时请替换 PTC 补丁或预设中的旧执行器配置，数据库无需转换。
