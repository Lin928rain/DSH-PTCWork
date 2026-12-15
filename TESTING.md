# 2.0.0 验证记录

2026-12-15，Windows，Node.js 24.22.3，DeepSeek Harness 0.3.0-rc.2。

- npm ci 后运行 node --test，4 项通过。覆盖跨项目隔离、CLI 持久化、并发调用来源、两种注册方式、脚本版本冲突和嵌套调用限制。
- 使用 v0.2.2 的存储实现写入 SQLite，在新进程中用 2.0.0 CLI 成功读取原脚本及 revision。
- 在独立 DSH_HOME 安装打包后的插件。Headless 分别应用 ptc.patch.yml 和 native.patch.yml，通过本地模拟模型请求执行保存的脚本。真实 DSH Node 运行时在两种模式中均成功调用 tools.ptc_scripts 并返回脚本数量。
- Web 与 MultipleConnect 2.0.0 一同安装并启动。未验证 Electron 桌面交互、远程执行主机或真实模型服务。

日常回归运行 npm ci 与 npm test。兼容性工作流每日检查最新上游发行版，验证打包、安装和配置合成。通过后仍需人工评估后续 DSH 版本。
