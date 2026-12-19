# DSH PTCWork

**兼容范围** 从 DSH `0.3.0-rc.2` 起，支持同一 0.3.x 系列的后续 RC、正式版和补丁版。当前验证版本为 `0.3.0-rc.4`。未来版本可能改变接口，请参考 [每日兼容性检查](https://github.com/Lin928rain/DSH-PTCWork/actions/workflows/dsh-compatibility.yml)。0.4.0 及其预发布版需要重新验证。

PTCWork 是 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) 的持久化 PTC 脚本库。Agent 可以把可复用的 TypeScript `run_code` 程序保存为命名脚本，在新会话或重启 Harness 后按名称运行。脚本默认按项目查找，用户也能从命令行管理同一个库。

## 插件市场与更新

在「插件 → 实验性插件」开启「自定义插件索引」，从「发现 → 添加索引源」添加以下地址，三个插件共用一次配置。

```text
https://raw.githubusercontent.com/Lin928rain/DSH-PluginMarket/main/index.json
```

推荐从「发现」安装固定提交的版本。进入「设置 → PTCWork」点击「检查更新」，有兼容新版时核对版本与提交，点击确认后由 DSH 官方插件管理器安装。更新可能中断当前会话，按提示重启。也可直接在「发现」刷新和更新。

本地 tgz、目录及未固定完整提交的 Git 安装需要迁移一次。请先备份 Profile 和数据，确认市场可用后再卸载旧包，从市场重装并核对设置。详见[迁移说明](https://github.com/Lin928rain/DSH-PluginMarket#从旧安装迁移)。Headless 没有图形设置页，仍可通过 CLI 管理和更新。

## 快速开始

需要 DeepSeek Harness `0.3.x` 和 Node.js 24.22.3（24.x）或 26.13.1 以上。从 [v2.1.0 Release](https://github.com/Lin928rain/DSH-PTCWork/releases/tag/v2.1.0) 下载 `dsh-ptcwork-2.1.0.tgz`。使用 PTC 模式时同时下载 `ptc.patch.yml`，使用 Native 模式时下载 `native.patch.yml`，将补丁和安装包放在同一个目录。已有 PTCWork 的用户可在原 profile 上用新版包重新运行安装命令，原有脚本可继续使用。请用新版补丁替换旧补丁，避免重复注册根工具。旧版 DSH 请保留 v0.2.2。

```sh
dsh plugin --profile headless add ./dsh-ptcwork-2.1.0.tgz
dsh headless --patch ./ptc.patch.yml "用 ptc_scripts 列出当前项目的 PTC 脚本"
```

在实际项目目录启动 DSH，即可让 Agent 使用该项目的脚本。此时把命令中的 `--patch` 路径换成下载文件的绝对路径。要让 Headless 每次启动都启用 PTCWork，可将该补丁合入 profile 的 `cordis.patch.yml`。

### Web / Desktop

将插件装到应用使用的 profile。使用 PTC 预设时，把目标 Agent preset 的 `config.plugins` 中的官方 PTC 执行器条目替换为以下配置，再用该 preset 创建会话。已有的执行器 `config` 可以沿用。

```yaml
- id: tool-registry-ptc
  name: dsh-ptcwork/executor
```

### Native 模式的 `ptc_run`

将 PTCWork 安装到对应 profile，再将以下条目加入 Native 预设的 `config.plugins`，保留该预设的 Native 执行器。Headless 可以在 Native profile 上使用 `--patch ./native.patch.yml`。DSH 的默认配置已加载 Node PTC runtime。

```yaml
- id: ptcwork-native
  name: dsh-ptcwork/native
```

Native 会话可以直接调用 `ptc_scripts` 管理脚本，也可以直接调用 `ptc_run`。传 `code` 运行临时代码，或传 `script` 运行命名脚本，两者都要提供 `description`。

```json
{ "code": "console.log(await tools.ptc_scripts({ action: 'list' }));", "description": "列出当前项目的脚本" }
```

```json
{ "script": "hello", "description": "运行示例脚本" }
```

`ptc_run` 支持命名脚本的 `project` 和 `expectedRevision` 参数。程序内通过 `tools.<工具名>(参数)` 调用当前会话可用的工具，调用仍经过 DSH 的工具策略。

## Agent 用法

在 PTC 模式中，通过 `run_code` 程序调用 `tools.ptc_scripts`。例如，把可复用程序保存到当前项目。

```typescript
console.log(await tools.ptc_scripts({
  action: "create",
  name: "hello",
  description: "返回示例结果",
  code: "console.log({ ok: true });"
}));
```

之后直接调用 `run_code`。

```json
{ "script": "hello", "description": "运行示例脚本" }
```

脚本的归属取自创建会话时记录的项目目录。每个项目可以拥有同名脚本。默认按调用 Agent 的项目查找，即使会话之后切换了工作目录。跨项目时，先用 `ptc_scripts({ action: "projects" })` 获取项目 ID，再在 `run_code` 中显式传入 `project`。

```json
{
  "script": "hello",
  "description": "运行另一个项目保存的示例脚本",
  "project": "<项目 ID>"
}
```

跨项目参数只决定脚本来源，实际执行沿用调用 Agent 的当前工作目录、可用工具、沙箱和审批策略。临时程序仍使用原生的 `run_code({ code, description })`。

## 与闹钟联动

[DSH-MultipleConnect](https://github.com/Lin928rain/DSH-MultipleConnect/releases/tag/v1.0.0) 的主动唤醒可以定时调用已保存的脚本，也可以在脚本成功后把结果交给 Agent。目标会话的预设需要启用 PTCWork 执行器。宿主可用 `ptcWorkLibrary` 服务枚举项目和脚本元数据，并在调度时通过 `run_code` 的可选 `expectedRevision` 执行刚读到的版本。

| `ptc_scripts` 操作 | 参数 |
| --- | --- |
| `projects` | 列出含脚本的项目及其 ID |
| `list` | 可选 `project`，返回脚本元数据 |
| `get` | `name`，可选 `project`，返回源码和 `revision` |
| `create` | `name`、`description`、`code`，保存到当前项目 |
| `update` | `name`、`revision`、`description`、`code`，可选 `project` |
| `delete` | `name`、`revision`，可选 `project` |

## 工具作者读取调用来源

DSH 宿主工具可从 `dsh-ptcwork/origin` 导入 `getSavedPtcOrigin`，传入工具收到的 `exec`。例如在工具的 `defineTool` 定义中读取来源。

```typescript
import { getSavedPtcOrigin } from "dsh-ptcwork/origin";

// 在 defineTool 的 execute(args, exec) 中
const origin = getSavedPtcOrigin(exec);
if (origin) {
  console.info("已保存的 PTC 脚本调用了此工具", origin);
}
```

返回值包含只读的 `name`、`project`（脚本来源项目 ID）和 `revision`（此次实际加载的脚本版本）。普通调用和临时 `run_code` 返回 `undefined`。工具可自行选择怎样使用这些元数据，现有工具参数和调用方式照常使用。此接口用于 DSH 宿主工具。外部 MCP 服务需要桥接层提供相应元数据。

## 用户管理

安装用户命令行后即可运行 `dsh-ptcwork`。如果已克隆仓库，也可以在源码目录运行 `node src/cli.js`。

```sh
npm install --global --omit=peer ./dsh-ptcwork-2.1.0.tgz
dsh-ptcwork projects
dsh-ptcwork list --project .
dsh-ptcwork get hello --project .
```

命令默认使用当前目录作为项目，可用 `--project 路径` 指定项目。查询、修改或删除时也可以用 `--project-id ID` 选择已有项目。`create` 和 `update` 的 `--file` 参数接收 TypeScript 文件路径，传入 `-` 时读取标准输入。用 `list` 或 `get` 返回的 `revision` 来更新和删除脚本。

```sh
dsh-ptcwork create report --description "生成项目报告" --file ./report.ts
dsh-ptcwork update report --revision "<当前 revision>" --description "更新项目报告" --file ./report.ts
dsh-ptcwork delete report --revision "<当前 revision>"
```

脚本统一存储在 `$DSH_HOME/ptcwork/scripts.sqlite`，默认位置为 `~/.dsh/ptcwork/scripts.sqlite`。使用同一 `DSH_HOME` 的 profiles 和命令行共享该库。更新和删除按 `revision` 检查当前版本，避免覆盖另一会话刚保存的修改。

## 从源码构建

```sh
npm install
npm test
npm pack
```
