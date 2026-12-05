# Agent 包作者指南

agent 包是一个普通的 npm 包，只带一份 JSON 数据，告诉 dsh-llm-acp「有这样一个 ACP CLI，怎么发现它、怎么启动它」。用户安装后，它会并入「配置 CLI」面板的目录。

## 包里要有什么

`package.json`：

```json
{
  "name": "dsh-agent-aider",
  "version": "1.0.0",
  "description": "Aider as an ACP agent for dsh-llm-acp",
  "keywords": ["dsh-llm-acp-agent"],
  "dsh-llm-acp": { "agent": "./agent.json" },
  "files": ["agent.json"]
}
```

- `dsh-llm-acp.agent`：指向包内一个 `.json` 文件的相对路径。
- `keywords` 带上 `dsh-llm-acp-agent`，方便在 npm 上搜到。
- 包里不要放需要执行的代码，也不要写 `postinstall`：安装时一律带 `--ignore-scripts`，生命周期脚本不会运行。
- 不要声明 `bin`（含 `directories.bin`）：只靠 `--ignore-scripts` 挡不住 npm 把 `bin` 链接到 `<DSH_HOME>/agents/bin`，而插件会在那里查找并运行 `<bin> --version`。声明了 `bin` 的包会被拒绝（出现在 rejected 列表），安装时也会被自动移除。

`agent.json`（字段与内置的 `lib/catalog.json` 条目相同，扁平结构）：

```json
{
  "id": "aider",
  "bin": "aider",
  "displayName": "Aider",
  "args": ["--acp"],
  "modelVia": "args",
  "description": { "zh": "Aider 结对编程命令行", "en": "Aider pair-programming CLI" },
  "homepage": "https://aider.chat",
  "install": { "npm": "aider-chat-fake", "manual": { "zh": "pip install aider-chat", "en": "pip install aider-chat" } },
  "login": { "zh": "先设置 API key", "en": "Set an API key first" },
  "note": "可选的一句话说明"
}
```

| 字段 | 必填 | 说明 |
|---|---|---|
| `id` | 是 | 字母、数字、`.` `_` `-`，最长 64 位，不能和内置或其他包重复 |
| `bin` | 是 | 命令名（不含路径、空格），在 PATH 里找到它才算已安装；不能和内置或其他包重复 |
| `displayName` | 是 | 最长 64 个字符 |
| `args` | 是 | 启动 ACP 模式的参数数组，最多 30 项 |
| `description` | 是 | `{ "zh", "en" }` 两种语言都要有 |
| `homepage` | 是 | `https://` 开头的链接 |
| `install` | 是 | `npm`（空格分隔的 npm 包名，只显示成可复制命令）和/或 `manual`（`{ zh, en }` 说明），至少一个 |
| `modelVia` | 否 | `args`（命令行 `--model`）或 `configOption`（ACP 会话内切换） |
| `login` | 否 | `{ zh, en }`，安装后的登录提示 |
| `note` | 否 | 字符串，最长 500 字符 |
| `env` | 否 | 字符串键值，最多 20 项；不允许 `PATH`、`HOME`、`NODE_OPTIONS`、`LD_*`、`DYLD_*` 等能改变程序加载方式的变量 |
| `models` / `approvals` | 否 | 与内置条目一致；`approvals` 只能是 `none` 或 `modes` |

JSON 文件不能超过 64 KB，必须在包目录内（符号链接指到包外会被拒绝）。

## 发布

```sh
npm pack --dry-run      # 确认只有 package.json 和 agent.json
npm publish --access public
```

用户在「配置 CLI」卡片的「添加 Agent 包」里输入包名即可安装；也可以手动执行 `npm install -g --prefix <DSH_HOME>/agents --ignore-scripts <包名>`（`DSH_HOME` 默认 `~/.dsh`）。装完不需要重启，重新扫描就能看到。

## 怎样被用户搜到
「配置 CLI」里的「社区市场」按需搜索 npm（以及 npmmirror），不会在启动或打开面板时自动联网；用户点「浏览市场」或「搜索」才会请求。
- `package.json` 的 `keywords` 必须包含 `dsh-llm-acp-agent`。
- 搜索结果里没有自定义字段，插件会逐个读取包的最新 manifest（最多 20 个候选）。包文件在 registry 上取不到，所以市场只显示 manifest 里的预览：在 `dsh-llm-acp` 字段里再加一个 `preview`，内容与 `agent.json` 相同：
  ```json
  "dsh-llm-acp": { "agent": "./agent.json", "preview": { "id": "aider", "bin": "aider", "...": "同 agent.json" } }
  ```
  没有 `preview`、预览校验不通过、声明了 `bin`、解包超过 1 MB 的包不会出现在市场里（不报错）。
- 预览一律显示为「社区 · 未审核」。安装后仍以本地的 `agent.json` 重新校验，预览与文件不一致时以文件为准。
- npmmirror 比 npm 晚同步几分钟，新发布的包可能暂时只在 npm 上搜得到。
## 安全规则（作者需要知道）

- 你的包只是数据，不会被 `import` 或执行。
- 无论文件里写什么，`source` 都会被改成 `community`，`reviewed` 和 `verified` 都会被改成 `false`：界面显示「社区 · 未审核」，没有一键安装，只显示你写的安装命令让用户复制。
- 内置条目优先：`id` 或 `bin` 与内置 agent 相同的包会被拒绝（面板里列出原因）。
- 扫描时对 `bin` 只运行 `<bin> --version`，不会带上你写的 `env`；`env` 只在用户确认添加 provider 时才写入配置。
- 校验失败的包不会让面板出错，只在「有 N 个 Agent 包没有加载」里列出原因。
- 内置的 14 个 agent 仍在 `lib/catalog.json`，agent 包用来补充新的 CLI。
