// dsh-llm-acp — "ACP 控制台": a report-style right-sidebar tab for every ACP CLI provider.
//
// Data: GET /api/llm-acp.dashboard (lib/dashboard-host.js). Writes are explicit clicks only:
// switch a provider or model on/off (plugin prefs file, applies at once) and re-read a CLI's models.
// Charts are plain SVG / CSS; containers use the host theme tokens, chart hues are artwork.
window.__ModuleLoader__.load({
  id: 'dsh-llm-acp',
  factory(require) {
    const React = require('react')
    const h0 = React.createElement
    // Render-time translation: in English, string children of DOM elements / fragments and their
    // title / placeholder / aria-label / alt go through trText. Values (value, key, data) are never touched.
    const TR_SKIP = new Set(['style', 'script', 'textarea', 'pre', 'code'])
    const TR_PROPS = ['title', 'placeholder', 'aria-label', 'alt']
    const trKid = (k) => (typeof k === 'string' ? trText(k) : Array.isArray(k) ? k.map(trKid) : k)
    const h = (type, props, ...kids) => {
      let en = false
      try { en = isEn() } catch { /* language state not ready while the factory loads */ }
      if (!en || !(typeof type === 'string' || type === React.Fragment) || TR_SKIP.has(type)) return h0(type, props, ...kids)
      let pp = props
      if (pp && typeof type === 'string') for (const a of TR_PROPS) if (typeof pp[a] === 'string' && hasZh.test(pp[a])) { if (pp === props) pp = { ...props }; pp[a] = trText(pp[a]) }
      return h0(type, pp, ...kids.map(trKid))
    }
    const { Fragment, useCallback, useEffect, useRef, useState } = React
    // Kept equal to package.json "version" (test/version-sync.mjs). The console compares it with the
    // host half's version: a mismatch means DSH was not fully restarted after an update (or the page is cached).
    const CLIENT_VERSION = '0.3.4'
    const CallRender = ({ render }) => render() ?? null
    // Error boundary for an optional piece of the console: a crash hides that piece only, never the
    // whole console. A new resetKey (the next data refresh) gives it another try.
    class Guard extends React.Component {
      constructor(props) { super(props); this.state = { failed: false } }
      static getDerivedStateFromError() { return { failed: true } }
      componentDidCatch(error) { try { console.warn(`[dsh-llm-acp] ${this.props.name ?? 'section'} hidden after a render error:`, error) } catch { /* logging is best effort */ } }
      componentDidUpdate(prev) { if (this.state.failed && prev.resetKey !== this.props.resetKey) this.setState({ failed: false }) }
      render() { return this.state.failed ? null : h(CallRender, { render: this.props.render }) }
    }

    // ── UI language: follows DSH's active locale; the Chinese text is the dictionary key ──
    // tr('中文') gives the English text when DSH runs in English and EN has it, otherwise the Chinese text
    // itself, so an untranslated string never shows blank or as a key. zhEn(zh, en) for texts with values.
    const langStore = createStore('zh')
    const isEn = () => langStore.get() === 'en'
    const zhEn = (zhText, enText) => (isEn() ? enText : zhText)
    const EN = Object.freeze({"未安装": "Not installed", "官方": "Official", "社区 · 未审核": "Community · unreviewed", "已验证": "Verified", "复制安装命令": "Copy install command", "官网": "Homepage", "可安装的 Agent": "Agents you can install", "一键安装只在你确认后才执行": "One-click install runs only after you confirm", "安装命令（自己在终端运行）": "Install command (run it in a terminal yourself)", "手动安装：": "Manual install: ", "安装后：": "After install: ", "由这个 CLI 的官方团队发布": "Published by this CLI's own team", "社区项目，没有经过审核": "Community project, not reviewed", "在这个版本上测试过": "Tested on this version", "这个配方已在真机验证过": "This recipe has been verified on a real machine", "ACP 洞察": "ACP insights", "ACP 控制台": "ACP console", "全部会话的 ACP CLI 状态、模型与 Token 用量；点图表 / 会话行可交叉筛选，↗ 直接打开对应会话。": "ACP CLI status, models and token usage across all sessions; click a chart or session row to cross-filter, ↗ opens that session.", "今日": "Today", "7 天": "7 days", "30 天": "30 days", "全部": "All", "自定义起止日期": "Custom start and end dates", "紧凑": "Compact", "紧凑模式：更小的间距与字号": "Compact mode: tighter spacing and smaller text", "与上一个等长周期对比（KPI 环比 + 趋势图灰色虚线）": "Compare with the previous period of the same length (KPI deltas + grey dashed trend line)", "生成当前范围的 Markdown 用量报告": "Generate a Markdown usage report for the current range", "刷新": "Refresh", "刷新中…": "Refreshing…", "导出 CSV": "Export CSV", "导出全部": "Export all", "导出当前范围 + 当前筛选的明细": "Export per-turn rows for the current range and filter", "导出当前范围的明细": "Export per-turn rows for the current range", "重新运行各 CLI 的用量探测命令": "Re-run each CLI's usage probe", "探测中…": "Probing…", "读取中…": "Loading…", "正在读取…": "Loading…", "轮次": "Turns", "模型": "Model", "提供方": "Provider", "会话": "Session", "成功率": "Success rate", "平均耗时": "Avg latency", "失败": "Failed", "成功": "Success", "超时": "Timeout", "输入": "Input", "输出": "Output", "输入 Token": "Input tokens", "输出 Token": "Output tokens", "最近": "Recent", "耗时": "Latency", "结果": "Result", "权限": "Permission", "时间": "Time", "新增": "New", "有失败": "Has failures", "持平": "Flat", "按模型": "By model", "提供方占比": "Provider share", "每日 Token 趋势": "Daily token trend", "所选范围内还没有调用记录": "No calls in the selected range yet", "点击让全页只看这个模型": "Click to filter the whole page to this model", "每轮新进程": "New process per turn", "命令行 --model": "Command line --model", "把当前图表存为 SVG 文件": "Save this chart as SVG", "把当前图表存为 PNG 图片（2 倍清晰度）": "Save this chart as PNG (2x)", "宿主还是旧版本：重启一次 DSH 后可用": "The host is outdated: restart DSH once to use this", "限流": "Rate limit", "额度": "Quota", "认证": "Auth", "服务端": "Server", "传输": "Transport", "其他": "Other", "采用建议": "Apply suggestion", "编辑配置": "Edit config", "收起": "Collapse", "只看此会话": "Only this session", "取消": "Cancel", "删除": "Delete", "关闭 Esc": "Close Esc", "全部启用": "Enable all", "全部停用（保留默认）": "Disable all (keep default)", "停用 ≥1x 高倍率": "Disable ≥1x high-rate", "已是最新": "Up to date", "线上版本查询失败": "Version check failed", "更新内容": "What's new", "稍后提醒": "Remind later", "跳过此版本": "Skip this version", "说明": "Notes", "稍后": "Later", "跳过": "Skip", "知道了": "Got it", "去升级": "Update", "怎么升级": "How to update", "重新更新": "Update again", "不再提示": "Don't show again", "刷新页面": "Reload page", "24 小时内不再显示动效提醒": "Hide the animated reminder for 24 hours", "这个版本没有附带更新说明": "This version has no release notes", "镜像": "mirror", "开发安装": "dev install", "当前是 link: 本地开发安装，插件页不会出现更新按钮。在插件目录执行 git pull，再到插件页把开关关掉再打开（或 ⌘Q 重启 DSH）。": "This is a link: local dev install, so the plugin page has no update button. Run git pull in the plugin folder, then turn the plugin off and on again on the plugin page (or press ⌘Q to restart DSH).", "插件页如果显示「更新失败，已恢复到 …」，展开「查看安装输出」看具体报错：ERR_PNPM_NO_MATCHING_VERSION 是镜像还没同步，minimumReleaseAge 相关的是刚发布的版本被拦住了。": "If the plugin page says \"Update failed, restored to …\", expand \"View install output\" for the error: ERR_PNPM_NO_MATCHING_VERSION means the mirror has not synced yet; a minimumReleaseAge error means the just-published version was held back.", "插件页如果显示更新成功，是 DSH 没有完全重启：按 ⌘Q 退出再打开（只关窗口不算）。": "If the plugin page says the update succeeded, DSH was not fully restarted: press ⌘Q and reopen it (closing the window is not enough).", "查看已接入的 ACP CLI、运行状态、模型与 Token 用量报表，并控制哪些模型出现在模型列表里": "Connected ACP CLIs, live status, models and token usage reports; choose which models appear in the model picker", "打开 ACP 控制台": "Open ACP console", "从未": "Never", "全部放行": "Allow all", "只读放行": "Allow read-only", "拒绝授权": "Deny", "正常": "OK", "异常": "Error", "读取中": "Loading", "已停用": "Disabled", "展开卡片": "Expand card", "折叠卡片": "Collapse card", "中断": "Aborted", "堆积柱状": "Stacked", "堆积柱状图": "Stacked bar chart", "柱状": "Bars", "分组柱状图": "Grouped bar chart", "折线": "Line", "折线图": "Line chart", "输入/输出": "Input/Output", "按输入 / 输出 Token 拆分": "Split by input / output tokens", "按模型拆分，区分每个模型的贡献": "Split by model to show each model's share", "按 ACP CLI 提供方拆分": "Split by ACP CLI provider", "其余模型合计": "Other models combined", "点击图例显示系列": "Click a legend item to show the series", "合计": "Total", "估算轮次的 Token（字符 ÷ 4），图中虚线": "Estimated-turn tokens (chars ÷ 4), dashed in the chart", "估算": "Est.", "上一个等长周期同日序的 Token 合计，灰色虚线": "Token total on the same day of the previous period, grey dashed", "上期": "Prev.", "图表": "Chart", "维度": "Dimension", "显示": "Show", "隐藏": "Hide", "当天有失败的调用": "Calls failed on this day", "虚线为估算轮次的 Token 合计（CLI 未上报用量，按字符 ÷ 4）": "Dashed: token total of estimated turns (the CLI reported no usage; chars ÷ 4)", "估算(虚线)": "Est. (dashed)", "上一个等长周期的每日 Token 合计，按日序对齐": "Daily token total of the previous period, aligned by day", "上期(虚线)": "Prev. (dashed)", "全部显示": "Show all", "提示：点击某天的柱子 / 数据点可下钻当天 24h 分布与会话明细。": "Tip: click a day's bar / point to drill into its 24h distribution and sessions.", "暂无数据": "No data", "次失败": "failures", "轮": "turns", "一": "Mon", "三": "Wed", "五": "Fri", "日": "Sun", "少": "Less", "多": "More", "点击取消全页筛选": "Click to clear the page filter", "允许": "Allow", "可改文件、跑命令，每次单次批准（默认）": "Can edit files and run commands; each request approved once (default)", "只读工具": "Read-only tools", "只批准读取 / 搜索类工具": "Approve only read / search tools", "只读": "Read-only", "不改文件、不跑命令": "No file edits, no commands", "ACP 切换": "ACP switch", "字母或数字开头，可含 . _ -": "Starts with a letter or digit; may contain . _ -", "写可执行文件的绝对路径（/… 或 C:\\…）": "Enter the executable's absolute path (/… or C:\\…)", "变量名只能是字母、数字、下划线": "Variable names may only contain letters, digits and underscores", "最多 64 个字符，不能有控制字符": "At most 64 characters, no control characters", "ACP 握手中…不发提示词、不花 Token": "ACP handshake… no prompt sent, no tokens spent", "提示：": "Tip:", "支持图片": "Images supported", "不支持图片": "No images", "可接回会话": "Can resume sessions", "这个名字已经有 provider 在用了": "This name is already used by a provider", "CLI 默认": "CLI default", "添加 provider": "Add provider", "手动添加 ACP CLI": "Add an ACP CLI manually", "保存后写入 profile 配置，插件自动重载": "Saved to the profile config; the plugin reloads automatically", "已按推荐值填好基础配置，按需修改即可": "Basic settings filled with recommended values; adjust as needed", "关闭": "Close", "关闭（Esc）": "Close (Esc)", "基础": "Basics", "显示名": "Display name", "模型选择器里显示的名字": "Name shown in the model picker", "provider 名": "Provider ID", "已接入的 provider 不能改名": "A connected provider cannot be renamed", "可执行文件": "Executable", "绝对路径；扫描结果已自动填好": "Absolute path; filled in from the scan", "ACP 参数": "ACP args", "进入 ACP 模式的参数，空格分隔": "Arguments that enter ACP mode, space-separated", "选模型方式": "Model selection", "建好会话后用 ACP 配置项切换模型": "Switch the model through an ACP config option after the session starts", "启动时把模型拼进命令行": "Put the model on the command line at launch", "模型参数模板": "Model arg template", "{model} 会被替换成模型引用里的模型；<provider>/default 时不传": "{model} is replaced with the model from the model reference; not passed for <provider>/default", "这个 CLI 能不能改文件、跑命令": "Whether this CLI may edit files and run commands", "被拒时先问我": "Ask me before denying", "本会拒绝的工具请求先交 DSH 审批，同意一次才放行": "Send tool requests that would be denied to DSH for approval; allowed once if approved", "推理强度": "Reasoning effort", "新会话默认用的档位；宿主这一轮选了档位时以宿主为准": "Default level for new sessions; the host's choice for a turn takes precedence", "默认档位": "Default level", "CLI 报告的档位；选「CLI 默认」= 不切换": "Levels reported by the CLI; \"CLI default\" = don't switch", "还没从 CLI 读到档位（检测连接或用一次后会出现）；可手填档位 id，留空 = 不切换": "No levels read from the CLI yet (they appear after a connection check or first use); you can type a level id, empty = don't switch", "不指定（用 CLI 默认）": "Not set (use CLI default)", "环境变量": "Environment variables", "node 脚本类 CLI 需要 PATH 里有 node": "node-script CLIs need node on PATH", "删除变量": "Remove variable", "+ 添加变量": "+ Add variable", "超时与会话": "Timeouts & sessions", "启动超时": "Startup timeout", "秒": "sec", "单轮上限": "Turn limit", "分钟": "min", "无输出判卡死": "Stall after no output", "最多热会话": "Max warm sessions", "个": "sessions", "复用热会话": "Reuse warm sessions", "省掉每轮冷启动": "Skips the cold start on each turn", "接回原生会话": "Resume native sessions", "重启后用 session/load 接回": "Resume with session/load after a restart", "高级": "Advanced", "一般不用改": "Usually no need to change", "失败重试": "Retries on failure", "只在还没输出任何文本时重试，0–3": "Retry only before any text is produced, 0–3", "上下文窗口": "Context window", "报给宿主的 token 数": "Token count reported to the host", "静态模型列表": "Static model list", "留空 = 自动发现；逗号分隔": "Empty = auto-discover; comma-separated", "会话建好后切换到的 mode，如 plan": "Mode to switch to after the session starts, e.g. plan", "不切换": "Don't switch", "发现失败退避": "Discovery failure backoff", "模型发现失败后多久内不再起 CLI，连续失败翻倍；0 = 不退避": "How long not to start the CLI after model discovery fails; doubles on repeated failures; 0 = no backoff", "退避上限": "Backoff cap", "翻倍到此为止；未登录时直接等这么久": "Doubling stops here; waits this long when not logged in", "名字后显示积分倍率": "Show credit rate after the name", "如「Hy3 · 0x 免费」；codebuddy / kiro-cli 自动读取": "e.g. \"Hy3 · 0x free\"; read automatically for codebuddy / kiro-cli", "发送图片": "Send images", "CLI 支持时把图片作为 ACP 图片块发过去": "Send images as ACP image blocks when the CLI supports them", "配置预览": "Config preview", "保存后写进 cordis.patch.yml 的就是这段": "This is what gets written to cordis.patch.yml on save", "保存失败": "Save failed", "做一次 ACP 握手：不发提示词、不花 Token": "Do one ACP handshake: no prompt sent, no tokens spent", "检测中…": "Checking…", "检测连接": "Check connection", "✓ 已检测": "✓ Checked", "建议先检测再添加": "Check the connection before adding", "保存中…": "Saving…", "保存": "Save", "添加": "Add", "可添加": "Can be added", "添加时已自动补 env.PATH": "env.PATH was added automatically", "原生程序": "Native binary", "这个配方没在真机验证过，添加前先检测": "This recipe has not been verified on a real machine; check before adding", "未验证": "Unverified", "配置并添加": "Configure and add", "本机 ACP CLI": "Local ACP CLIs", "正在扫描：搜索 PATH 与常用安装目录，读取各 CLI 版本…": "Scanning: searching PATH and common install folders, reading each CLI's version…", "找出已安装的 CLI，按推荐配置一键接入，不用手写 YAML": "Find installed CLIs and connect them with recommended settings, no YAML needed", "收起；之后点顶部「配置 CLI」再打开": "Collapse; reopen with \"Configure CLI\" at the top", "+ 手动添加": "+ Add manually", "扫描中…": "Scanning…", "重新扫描": "Scan again", "扫描本机": "Scan this machine", "扫描失败": "Scan failed", "没找到已知的 ACP CLI。装好后点「重新扫描」，或用「手动添加」接入其它 CLI。": "No known ACP CLI found. Install one and click \"Scan again\", or use \"Add manually\" for another CLI.", "当前 profile 不支持在界面里保存配置，只能扫描查看。": "This profile cannot save config from the UI; you can only scan.", "停用": "Disable", "启用": "Enable", "可用模型": "Available models", "会话池": "Session pool", "复用暖会话": "Reuses warm sessions", "· 支持恢复": "· resumable", "进程": "Process", "· 暖会话": "· warm session", "模型发现": "Model discovery", "未执行": "Not run", "重启后先用磁盘上的上次结果，过期后在后台刷新": "After a restart, the last result on disk is used first and refreshed in the background once expired", "内存中的发现结果，过期后先用旧列表、后台刷新": "In-memory discovery result; once expired, the old list is used while refreshing in the background", "模型列表": "Model list", "磁盘缓存": "Disk cache", "缓存": "Cache", "图片": "Images", "支持": "Supported", "不支持": "Not supported", "未知": "Unknown", "最近一轮": "Last turn", "无": "None", "配置详情": "Config details", "命令": "Command", "选模型": "Model selection", "ACP 配置项（会话内切换）": "ACP config option (switched in session)", "支持恢复": "Resumable", "不恢复": "Not resumed", "收起模型": "Hide models", "重新读取模型": "Reload models", "从插件配置里删除这个渠道（停用只是暂时关掉，删除后卡片和模型列表里都不再出现）": "Remove this provider from the plugin config (disabling only turns it off for now; after removal it no longer appears in the cards or the model list)", "删除中…": "Removing…", "搜索模型名或 ID…": "Search model name or ID…", "名称": "Name", "写法": "Reference", "倍率": "Rate", "最近使用": "Last used", "已停用但 CLI 已不再提供：": "Disabled but no longer offered by the CLI:", "停用的模型不出现在模型选择器里；仍被引用时这一轮会报 ACP_MODEL_DISABLED。开关立即生效，不需要重启。": "Disabled models don't appear in the model picker; a turn that still references one fails with ACP_MODEL_DISABLED. Switches apply immediately, no restart needed.", "该会话最后一轮的活动时间": "Activity time of this session's last turn", "已运行时长，随刷新更新": "Running time, updated on refresh", "已超时": "Timed out", "让全页卡片只统计这个会话": "Make every card on the page count only this session", "开始": "Start", "会话 ID": "Session ID", "目录": "Folder", "已完成轮次": "Completed turns", "Token 合计": "Total tokens", "本会话使用的模型": "Models used in this session", "本会话已结束的轮次": "Finished turns in this session", "该会话在最近日志窗口内没有轮次记录": "This session has no turns in the recent log window", "该会话在所选范围内还没有已结束的轮次 · 当前这一轮结束后写入统计": "This session has no finished turns in the selected range yet · the current turn is counted when it ends", "会话统计取自最近 100 条用量日志中该会话的已结束轮次；更早的轮次不在窗口内。": "Session stats come from this session's finished turns in the latest 100 usage log entries; older turns are outside the window.", "本轮没有会话标识，无法关联历史轮次。": "This turn has no session ID, so it cannot be linked to earlier turns.", "正在后台探测…": "Probing in the background…", "该 CLI 不提供非交互用量查询": "This CLI offers no non-interactive usage query", "## 总览": "## Overview", "## 环比上期（等长周期）": "## Change vs previous period (same length)", "## Top 模型": "## Top models", "| 模型 | 轮次 | 成功率 | Token |": "| Model | Turns | Success rate | Token |", "| 会话 | 模型分布（按 Token 占比） | Token |": "| Session | Models (by token share) | Token |", "（无标识）": "(no ID)", "## 异常": "## Errors", "无详情": "No details", "## CLI 用量/额度探测（非账户余额）": "## CLI usage / quota probes (not account balance)", "按提供方": "By provider", "条形图": "Bar chart", "矩阵表": "Matrix", "会话模型分布条形图": "Session model distribution bar chart", "会话 × 模型分布": "Session × model distribution", "哪个会话用了哪些模型 · 点击筛选全页": "Which sessions used which models · click to filter the page", "指标": "Metric", "分布指标": "Distribution metric", "分组": "Group", "分布分组": "Distribution group", "分布视图": "Distribution view", "宿主未更新：会话分布仅统计最近 100 轮日志窗口内的记录，重启一次 DSH 后按完整范围统计。": "Host not updated: session distribution only counts the latest 100-turn log window; restart DSH once to count the full range.", "所选范围内还没有会话用量": "No session usage in the selected range yet", "延迟分布": "Latency distribution", "成功轮次": "Successful turns", "最慢": "Slowest", "最慢的轮次": "Slowest turns", "所选范围内还没有成功轮次": "No successful turns in the selected range yet", "缓存效率": "Cache efficiency", "读缓存占比": "Cache read share", "缓存读 / 输入总量": "Cache reads / total input", "按天缓存读": "Cache reads by day", "缓存写 Token": "Cache write tokens", "字符数": "Characters", "所选范围内还没有缓存读记录": "No cache reads in the selected range yet", "相对积分消耗": "Relative credit use", "倍率 × Token": "Rate × tokens", "相对单位": "relative units", "字符与吞吐": "Characters & throughput", "输出 Token / 秒": "Output tokens / sec", "Token/秒 · 输出": "Tokens/sec · output", "字符 / 输入 Token": "Chars / input token", "字符总量": "Total characters", "全量": "Full range", "天": "Day", "周": "Week", "月": "Month", "整轮": "Whole turn", "生成": "Generation", "还没有记录首字时间的轮次（新调用才有）": "No turns with a first-token time yet (only new calls record it)", "TPS 口径": "TPS basis", "TPS 时间窗": "TPS window", "最近一天": "Last day", "最近一周": "Last week", "最近一个月": "Last month", "模型 TPS 趋势": "Model TPS trend", "起 1 小时": "≥1 hour", "按 1 小时合并": "Merged per hour", "5 分钟一格": "5-minute buckets", "生成 TPS = 输出 Token ÷（耗时 − 首字时间），只统计记录了首字时间的轮次": "Generation TPS = output tokens ÷ (latency − first-token time); only turns with a first-token time", "整轮 TPS = 输出 Token ÷ 整轮耗时，含 CLI 跑工具的时间，比纯生成速度低": "Whole-turn TPS = output tokens ÷ turn latency, including the CLI's tool time, so lower than pure generation speed", "：新调用的轮次才会记录": ": only recorded for new calls", "· 空心点含估算 Token": "· hollow dots include estimated tokens", "耗时分布": "Latency spread", "成功轮次 · 按提供方着色": "Successful turns · colored by provider", "所选范围内还没有成功的轮次": "No successful turns in the selected range yet", "项目排行": "Top projects", "未记录工作目录": "No working folder recorded", "（未记录目录）": "(no folder)", "目录 = 会话的工作目录，悬停看完整路径。": "Folder = the session's working folder; hover for the full path.", "会话深度": "Session depth", "单轮输入": "Input per turn", "单轮输出 · 输入:输出": "Output per turn · in:out", "第 N 轮的平均输入 Token（上下文增长）": "Average input tokens at turn N (context growth)", "只统计带会话 ID 的轮次。": "Only turns with a session ID are counted.", "所选范围内还没有会话": "No sessions in the selected range yet", "估算占比": "Estimated share", "近 12 周": "Last 12 weeks", "热力图指标": "Heatmap metric", "活跃热力图": "Activity heatmap", "错误分布": "Error breakdown", "按天失败率": "Failure rate by day", "点击查看错误详情": "Click for error details", "次": "times", "信息": "Message", "（CLI 未提供错误信息）": "(the CLI gave no error message)", "涉及": "Affected", "最早": "First", "已获取": "Fetched", "探测失败": "Probe failed", "无数据": "No data", "探测中": "Probing", "CLI 用量/额度探测": "CLI usage / quota probes", "还没有接入任何 CLI": "No CLI connected yet", "错误类别": "Error class", "错误类别占比": "Error class share", "· 已超时": "· timed out", "首次打开需要询问每个 CLI 的模型列表，可能要几秒…": "The first open asks each CLI for its model list; this may take a few seconds…", "本会话还没有 ACP 调用记录": "No ACP calls in this session yet", "点击把下方范围切到「今日」": "Click to switch the range below to \"Today\"", "还没有调用记录": "No calls yet", "（已筛选）": "(filtered)", "今日摘要": "Today", "今日 Token · 已筛选": "Today's tokens · filtered", "今日 Token": "Today's tokens", "今日轮次": "Today's turns", "今日暂无调用": "No calls today", "今天还没有 CLI 被调用": "No CLI has been called today", "今日活跃 CLI": "Active CLIs today", "· 宿主未更新，仅最近 100 轮窗口内的记录": "· host not updated, only the latest 100-turn window", "正在读取当天数据…": "Loading the day's data…", "当天 24h 分布": "24h distribution of the day", "（仅最近 100 轮）": "(latest 100 turns only)", "（无会话标识）": "(no session ID)", "筛选此会话": "Filter to this session", "这一天在日志窗口内没有调用记录。": "No calls on this day in the log window.", "部分信息后台读取中…": "Some details loading in the background…", "时间范围": "Time range", "自定义": "Custom", "开始日期": "Start date", "至": "to", "结束日期": "End date", "环比": "Compare", "扫描本机 ACP CLI，添加或编辑 provider": "Scan local ACP CLIs, add or edit providers", "配置 CLI": "Configure CLI", "还没配置过本机 ACP CLI？": "No local ACP CLI configured yet?", "点这里查看，按推荐配置一键添加": "Click here to look and add one with recommended settings", "点这里扫描本机，添加或编辑 provider": "Click here to scan this machine and add or edit providers", "一键报告": "Report", "每 15 秒刷新一次": "Refreshes every 15 seconds", "● 自动刷新": "● Auto refresh", "○ 自动刷新": "○ Auto refresh", "入口": "Entry points", "在左侧一级侧边栏显示「ACP 洞察」页": "Show the \"ACP insights\" page in the left sidebar", "侧边栏洞察页": "Sidebar insights page", "在输入框注册 /acp 命令，弹出本会话用量": "Register the /acp command in the input box to show this session's usage", "/acp 命令": "/acp command", "输入框的模型选择列表里，每个渠道用不同颜色区分，渠道名放大加粗（对所有渠道生效，不只 ACP）": "Color each provider differently in the composer's model picker, with a larger bold provider name (all providers, not just ACP)", "模型列表按渠道着色": "Color the model list by provider", "本会话还没有走过 ACP。只有选用 ACP 渠道的模型（模型选择器里「外部 CLI」分组，写作 provider/model）时，这一轮才会记入 ACP 统计；用其他渠道的模型聊天不会出现在这里。": "This session has not used ACP yet. A turn is counted only when you pick an ACP provider's model (the \"External CLI\" group in the model picker, written provider/model); chats with other providers' models don't appear here.", "自定义区间 / 交叉筛选 / 环比需要更新后的宿主：请重启一次 DSH 生效。当前展示的是未应用这些选项的数据。": "Custom range / cross-filter / comparison need an updated host: restart DSH once. The data shown ignores these options.", "确认插件已加载最新版并重启过 DSH；接口 /api/llm-acp.dashboard 由宿主半侧注册。": "Make sure the latest plugin version is loaded and DSH was restarted; /api/llm-acp.dashboard is registered by the host half.", "交叉筛选": "Cross-filter", "全页卡片只统计它": "All cards count only this", "清除筛选": "Clear filter", "接入 CLI": "Connect CLI", "今日时段分布": "Today by hour", "按 Token · 点击筛选": "By token · click to filter", "暂无用量": "No usage yet", "模型排行": "Top models", "按 Token · Top 8 · 点击筛选": "By token · Top 8 · click to filter", "暂无调用": "No calls yet", "时段分布": "By hour", "CLI / ACP 提供方": "CLI / ACP providers", "点击行查看该会话的独立统计": "Click a row for that session's own stats", "开始时间": "Started", "已运行": "Running for", "统计": "Stats", "点击收起该会话统计": "Click to collapse this session's stats", "点击查看该会话的独立统计": "Click for this session's own stats", "收起 ‹": "Hide ‹", "查看 ›": "View ›", "用量明细": "Usage details", "点击行筛选全页": "Click a row to filter the page", "点击取消筛选": "Click to clear the filter", "最近调用": "Recent calls", "按结果筛选": "Filter by result", "按模型筛选": "Filter by model", "全部模型": "All models", "搜索会话 / 项目…": "Search sessions / projects…", "搜索会话": "Search sessions", "点击排序": "Click to sort", "点击查看该会话统计": "Click for this session's stats", "暂无调用记录": "No calls yet", "用量报告 · Markdown": "Usage report · Markdown", "报告内容": "Report content", "已复制 ✓": "Copied ✓", "复制全文": "Copy all", "下载 .md": "Download .md", "本会话 ACP 用量：提供方、模型、Token 与最近调用": "This session's ACP usage: providers, models, tokens and recent calls", "本会话 ACP 用量 · 范围默认全部历史": "This session's ACP usage · range defaults to all history", "在右侧栏打开 ACP 控制台": "Open the ACP console in the right sidebar", "提供方 / 模型开关仍是全局操作": "Provider / model switches are still global", "通常几分钟内同步完成，同步好后这里会自动出现升级提醒。": "Syncing usually finishes within a few minutes; the update reminder appears here once it is done.", "点击重试": "Click to retry", "点击重新检查线上版本": "Click to re-check the published version", "点击去升级": "Click to update", "已是最新版本": "Up to date", "估算轮次按字符 ÷ 4 计。": "Estimated turns count chars ÷ 4.", "· 点击显示 / 隐藏": "· click to show / hide", "模型性价比排行": "Model price ranking", "免费": "Free", "疑似免费": "Likely free", "低": "Low", "中": "Mid", "高": "High", "未知倍率": "Unknown rate", "固定列表": "Static list", "采集失败": "Collection failed", "无可用模型": "No models available", "等待首次采集": "Waiting for the first run", "正在对话，沿用缓存": "In a conversation; cached list used", "退避中，沿用缓存": "Backing off; cached list used", "新免费": "New free", "下架": "Removed", "倍率变化": "Rate changed", "名字里带 free，但 CLI 没给倍率": "The name says free, but the CLI reports no rate", "未使用": "Unused", "最近 7 天成功率低于 70% 或限流 2 次以上": "Success rate below 70% or 2+ rate limits in the last 7 days", "⚠ 成功率低": "⚠ Low success rate", "数据过期": "Stale", "这个渠道没有免费模型": "No free models in this provider", "这个渠道还没有读到模型": "No models read from this provider yet", "排行方式": "Ranking mode", "按渠道": "By provider", "全部混排": "All mixed", "只看免费": "Free only", "强制所有已启用的 CLI 重新读取模型列表（忽略退避）": "Force every enabled CLI to re-read its model list (ignoring backoff)", "采集中…": "Collecting…", "立即重新采集": "Collect now", "新免费模型：": "New free models:", "各渠道积分池不通用，混排只作参考": "Credits are not shared between providers; the mixed list is for reference only", "目前没有免费模型": "No free models right now", "还没有采集到模型": "No models collected yet", "首次采集在插件启动约 30 秒后进行": "The first run starts about 30 seconds after the plugin starts", "倍率是 CLI 报告的积分倍率，不是价格；不同渠道的积分不能直接比较。不报倍率的渠道（如 cursor）归入「未知倍率」。": "Rates are the credit multipliers the CLIs report, not prices; credits of different providers are not comparable. Providers that report no rate (such as cursor) are listed as \"Unknown rate\".", "仅手动采集": "Manual collection only", "0x 免费": "0x free", "模型选择器：渠道栏布局": "Model picker: provider rail layout", "用左侧渠道栏 + 模型列表替换输入框的模型选择器；去掉勾选立即恢复 DSH 自带的": "Replace the composer model picker with a provider rail + model list; untick to bring back DSH's own at once", "请选择模型": "Select a model", "默认": "Default", "选择模型": "Select model", "筛选模型，或输入 渠道/模型 ID…": "Filter models, or type provider/model ID…", "重试": "Retry", "渠道": "Providers", "全部渠道": "All providers", "收藏的模型": "Favourite models", "取消收藏": "Unfavourite", "收藏": "Favourite", "取消收藏（⌘D）": "Unfavourite (⌘D)", "收藏（⌘D）": "Favourite (⌘D)", "手动添加": "Added by hand", "在模型选择器里手动添加的模型 ID；CLI 自己的列表里没有": "A model ID added by hand in the model picker; the CLI's own list does not have it", "加进这个 ACP 渠道的模型列表，可在 ACP 控制台移除": "Adds it to this ACP provider's model list; remove it in the ACP console", "还没有收藏的模型：鼠标移到模型上点星标": "No favourites yet: hover a model and click its star", "没有匹配的模型": "No matching models", "暂无可用模型": "No models available", "正在读取 ACP 渠道…": "Loading ACP providers…", "模型 ID 只能包含字母、数字和 . _ : @ + / -，最长 128 个字符": "A model ID may contain only letters, digits and . _ : @ + / -, at most 128 characters", "移除": "Remove", "一键安装": "Install", "一键安装会执行的命令": "Command the one-click install runs", "没有找到 Node.js / npm，无法一键安装。请先安装 Node.js，或按下面的说明手动安装。": "Node.js / npm was not found, so one-click install is unavailable. Install Node.js first, or follow the manual instructions below.", "确认安装": "Confirm install", "将在本机执行这条命令（不经过 shell）：": "This command will run on this machine (no shell):", "安装会下载并运行这个包里的代码，确认来源后再继续。": "The install downloads and runs code from this package. Continue only if you trust the source.", "这是社区项目，没有经过审核。安装会下载并运行第三方代码，确认前请先看官网。": "This is a community project and has not been reviewed. The install downloads and runs third-party code; check its homepage before you confirm.", "正在安装…（最长 5 分钟）": "Installing… (up to 5 minutes)", "安装失败": "Install failed", "Agent 包": "Agent package", "添加 Agent 包": "Add an agent package", "社区发布的 npm 包，里面只有一份 JSON 配置，不会被执行；包名在 npm 上搜索关键字 dsh-llm-acp-agent。": "A community npm package that holds only a JSON entry and is never executed. Find them on npm with the keyword dsh-llm-acp-agent.", "npm 包名，例如 @scope/dsh-agent-xxx": "npm package name, e.g. @scope/dsh-agent-xxx", "正在安装…": "Installing…", "确认安装 Agent 包": "Confirm agent package install", "将在本机执行这条命令（不经过 shell，不运行包里的脚本）：": "This command will run on this machine (no shell, and no scripts from the package):", "这是第三方发布的包，没有经过审核。添加到 CLI 之前你仍要自己确认命令和参数。": "This package is published by a third party and has not been reviewed. Before you add its CLI, check the command and arguments yourself.", "已安装的 Agent 包": "Installed agent packages", "移除中…": "Removing…", "社区市场": "Community market", "浏览市场": "Browse market", "搜索 Agent 包": "Search agent packages", "搜索": "Search", "搜索中…": "Searching…", "已安装": "Installed", "没有连上 npm 市场，列表为空。稍后点「刷新」重试。": "Could not reach the npm registry, so the list is empty. Try Refresh later.", "市场里没有找到匹配的 Agent 包。": "No matching agent packages found in the market.", "安装": "Install"})
    const ENT = Object.freeze({"测试版本 v{0}": "Tested v{0}", "上次检查：{0}{1}": "Last checked: {0}{1}", "当前插件版本 v{0}{1}": "Plugin version v{0}{1}", "v{0} 已发布到 npm，但 {1} 还没同步完。DSH 可能从镜像安装，现在更新会失败。": "v{0} is on npm, but {1} has not finished syncing. DSH may install from the mirror, so updating now would fail.", "线上已有 v{0}；当前是 link: 开发安装，没有更新按钮": "v{0} is published; this is a link: dev install, which has no update button", "线上已有 v{0}，点击打开插件详情页，点右上角「更新到 {1}」": "v{0} is published; click to open the plugin detail page, then click \"Update to {1}\" at the top right", "不再提醒 v{0}，出下一个版本时再提醒": "Don't remind me about v{0}; remind again for the next version", "已是最新版本{0}": "Up to date{0}", "线上版本查询失败：{0}": "Version check failed: {0}", "请到 设置 → 插件 → 已安装 → ACP CLI 模型，点右上角「更新到 {0}」。更新后按 ⌘Q 完全退出 DSH 再打开，并在本页 ⌘⇧R 强制刷新。": "Go to Settings → Plugins → Installed → ACP CLI models and click \"Update to {0}\" at the top right. After updating, press ⌘Q to fully quit DSH and reopen it, then press ⌘⇧R on this page to hard-refresh.", "服务端已经是 v{0}，说明已经装好，只是页面还在用旧代码：按 ⌘Q 完全退出 DSH 再打开，再在本页 ⌘⇧R 强制刷新。": "The host is already v{0}, so the update is installed but the page still runs old code: press ⌘Q to fully quit DSH and reopen it, then press ⌘⇧R on this page.", "镜像（{0}）还没同步 v{1}。插件管理器从镜像安装时会失败并自动装回旧版本，等「镜像同步中」消失后再更新。": "The mirror ({0}) has not synced v{1} yet. Installing from the mirror fails and rolls back to the old version; update once \"syncing to mirror\" is gone.", "{0}分{1}秒": "{0}m {1}s", "{0}小时": "{0}h", "{0} 秒前": "{0}s ago", "{0} 分钟前": "{0} min ago", "{0} 小时前": "{0} h ago", "{0} 天前": "{0} d ago", "其他 {0}": "Other {0}", "{0} · 点击{1}": "{0} · click: {1}", "{0}:00–{1}:59：{2} 轮": "{0}:00–{1}:59: {2} turns", "高峰 {0}:00 · {1} 轮 · 共 {2} 轮": "Peak {0}:00 · {1} turns · {2} total", "{0}：{1} 轮 · {2} Token{3}": "{0}: {1} turns · {2} tokens{3}", "活跃 {0} 天 · {1} {2}": "Active {0} days · {1} {2}", "{0} · 点击筛选全页": "{0} · click to filter the page", "· {0} 轮": "· {0} turns", "{0}–{1} 的整数": "An integer from {0} to {1}", "握手失败{0}": "Handshake failed{0}", "握手成功 · {0}": "Handshake OK · {0}", "{0} 个模型": "{0} models", "建议：{0}": "Suggestion: {0}", "已保存 {0}，插件正在重载": "Saved {0}; the plugin is reloading", "已添加 {0}，插件正在重载": "Added {0}; the plugin is reloading", "从配置里删除 provider「{0}」？还有模型引用写 {1}/<model>，删除后这些引用会报错。": "Remove provider \"{0}\" from the config? Some model references still use {1}/<model>; they will fail after removal.", "已删除 {0}，插件正在重载": "Removed {0}; the plugin is reloading", "{0}（CLI 未提供）": "{0} (not provided by the CLI)", "编辑 {0}": "Edit {0}", "添加 {0}": "Add {0}", "已按推荐值填好基础配置 · {0}": "Basic settings filled with recommended values · {0}", "模型引用写法：{0}/<model>": "Model reference: {0}/<model>", "已接入 · {0}": "Connected · {0}", "通过 {0} 启动 {1}": "Launches {1} via {0}", "{0} 脚本": "{0} script", "找到 {0} 个 · {1} 个可添加 · 搜索了 {2} 个目录": "Found {0} · {1} can be added · searched {2} folders", "进行中 {0}": "In progress {0}", "暖 {0} / {1} · 进程 {2}": "Warm {0} / {1} · processes {2}", "{0} · 空闲 {1} 回收{2}": "{0} · reclaimed after {1} idle{2}", "{0} 个": "{0}", "· {0}于 {1}": "· {0} at {1}", "单轮 {0} · 无输出 {1} · 启动 {2}": "Turn {0} · no output {1} · startup {2}", "管理模型{0}": "Manage models{0}", "恢复 {0}": "Resume {0}", "会话 {0} · {1}": "Session {0} · {1}", "会话 {0}": "Session {0}", "最近活动 {0}": "Last activity {0}", "已运行 {0}": "Running for {0}", "单轮超时 {0} · 已运行 {1}": "Turn timeout {0} · running for {1}", "剩余 {0}": "{0} left", "其中失败 {0} · 中断 {1}{2}": "Failed {0} · aborted {1}{2}", "逐轮 Token 走势 · {0} 轮": "Tokens per turn · {0} turns", "· {0} 轮 · {1} Token": "· {0} turns · {1} tokens", "独立统计来自所选范围（{0}）内已结束的轮次，取自最近 100 条用量日志；当前进行中的这一轮尚未计入，结束后自动写入。{1}": "Session stats come from finished turns in the selected range ({0}), taken from the latest 100 usage log entries; the turn in progress is added when it ends.{1}", "套餐 {0}": "Plan {0}", "花费 {0}": "Spent {0}", "{0} 会话": "{0} sessions", "入 {0}": "In {0}", "出 {0}": "Out {0}", "缓存读 {0}": "Cache read {0}", "# ACP 用量报告 · {0}": "# ACP usage report · {0}", "> 筛选：{0}": "> Filter: {0}", "- 轮次：**{0}**（成功 {1} · 失败 {2} · 中断 {3} · 成功率 {4}）": "- Turns: **{0}** (success {1} · failed {2} · aborted {3} · success rate {4})", "- Token：输入 {0} / 输出 {1}，合计 {2}{3}": "- Tokens: input {0} / output {1}, total {2}{3}", "- 平均耗时 {0} · P50 {1} · P90 {2}": "- Avg latency {0} · P50 {1} · P90 {2}", "- 数据质量：{0} 轮未上报用量，Token 按字符 ÷ 4 估算（占 {1}）": "- Data quality: {0} turns reported no usage; tokens estimated as chars ÷ 4 ({1} of total)", "- 轮次 {0} → {1}（{2}）": "- Turns {0} → {1} ({2})", "- 成功率 {0} → {1}": "- Success rate {0} → {1}", "- 平均耗时 {0} → {1}": "- Avg latency {0} → {1}", "## 会话 × 模型（{0} 个会话 · {1} 个跨模型）": "## Session × model ({0} sessions · {1} across models)", "- 错误类别：{0}": "- Error classes: {0}", "- `{0}` × {1}（{2} / {3}，最近 {4}）：{5}": "- `{0}` × {1} ({2} / {3}, last {4}): {5}", "## 最慢请求（近 {0} 轮窗口）": "## Slowest requests (last {0} turns)", "> 生成于 {0} · dsh-llm-acp": "> Generated {0} · dsh-llm-acp", "{0} · 点击只看此会话": "{0} · click to show only this session", "{0} · {1}：{2} {3}（{4}）· 点击筛选": "{0} · {1}: {2} {3} ({4}) · click to filter", "{0} · {1}：{2} {3} · 点击筛选全页": "{0} · {1}: {2} {3} · click to filter the page", "{0} · 点击让全页只看这个{1}": "{0} · click to filter the page to this {1}", "{0} 个会话 · {1} 个用了多{2} · 合计 {3} {4}{5}": "{0} sessions · {1} used several {2} · total {3} {4}{5}", "P90 {0} · 最慢 {1}": "P90 {0} · slowest {1}", "近 {0} 轮 P99 {1}": "Last {0} turns P99 {1}", "按模型 P90 · 近 {0} 轮": "P90 by model · last {0} turns", "{0} 轮": "{0} turns", "缓存读 {0} · 实际输入 {1} Token": "Cache read {0} · actual input {1} tokens", "按模型命中率 · 近 {0} 轮": "Hit rate by model · last {0} turns", "缓存写 / 字符数为所选范围全量聚合{0}": "Cache writes / characters aggregate the full selected range{0}", "缓存写 / 字符数仅统计最近 {0} 条日志（后端未聚合该字段）{1}": "Cache writes / characters cover only the latest {0} log entries (the host does not aggregate this field){1}", "按 CLI 模型倍率 × Token 估算，仅供参考、非实际金额。{0}": "Estimated as CLI model rate × tokens; for reference only, not an actual amount.{0}", "按模型吞吐 · {0}": "Throughput by model · {0}", "{0} · {1} 轮": "{0} · {1} turns", "吞吐 = 输出 Token ÷ 轮次总耗时{0}": "Throughput = output tokens ÷ total turn latency{0}", "{0}没有成功且有输出的轮次": "{0}no successful turns with output", "模型 TPS 趋势 · {0}": "Model TPS trend · {0}", "{0} · {1}{2} · {3} t/s · {4} 轮{5}": "{0} · {1}{2} · {3} t/s · {4} turns{5}", "{0} · {1} 轮{2}": "{0} · {1} turns{2}", "{0} · 共 {1} 轮 ·": "{0} · {1} turns ·", "· 首字时间{0}": "· first-token time{0}", "最常见 {0}（{1}）· P50 {2} · P90 {3}": "Most common {0} ({1}) · P50 {2} · P90 {3}", "按 Token · {0} 个目录": "By token · {0} folders", "{1} 轮 · {2} 个会话 · {3} Token": "{1} turns · {2} sessions · {3} tokens", "{0} 会话 · {1} 轮": "{0} sessions · {1} turns", "{0} 个会话": "{0} sessions", "轮 / 会话 · 最长 {0} 轮": "turns / session · longest {0} turns", "第 {0} 轮：平均输入 {1} · 输出 {2} · {3} 轮": "Turn {0}: avg input {1} · output {2} · {3} turns", "/ {0} 轮未上报 Token，按字符数 ÷ 4 估算（表格标 *）": "/ {0} turns reported no tokens; estimated as chars ÷ 4 (marked * in the table)", "{0} {1} 轮": "{0} {1} turns", "{0} 次 · 点击查看详情": "{0} times · click for details", "峰值 {0}%": "Peak {0}%", "{0}（近 {1} 轮内）": "{0} (within the last {1} turns)", "{0}/{1} 个 CLI 可查询 · 非账户余额": "{0}/{1} CLIs queryable · not account balance", "{0} 次 · {1} 类": "{0} times · {1} classes", "{0} {1} 次": "{0} {1} times", "单轮超时 {0} · 已运行 {1}{2}": "Turn timeout {0} · running for {1}{2}", "从配置里删除「{0}」（{1}）？": "Remove \"{0}\" ({1}) from the config?", "删除后它不再出现在控制台和模型列表里；已有会话里引用 {2}/<model> 的地方会报错。以后可以在「本机 ACP CLI」里重新添加。": "It will no longer appear in the console or the model list; existing sessions that reference {2}/<model> will fail. You can add it again later under \"Local ACP CLIs\".", "{0}：{1} Token · {2} 轮": "{0}: {1} tokens · {2} turns", "所有卡片已锁定到这个会话 · 最近 ACP 调用 {0}{1}": "All cards are locked to this session · last ACP call {0}{1}", "最近调用 {0}": "Last call {0}", "今日暂无调用{0}{1}": "No calls today{0}{1}", "今日输入 {0} · 输出 {1}{2}": "Today in {0} · out {1}{2}", "入 {0} / 出 {1}": "In {0} / out {1}", "成功 {0} · 失败 {1} · 中断 {2}（中断不计入成功率）{3}": "Success {0} · failed {1} · aborted {2} (aborted turns don't count toward the success rate){3}", "中断 {0}": "Aborted {0}", "成功 {0}%{1}": "Success {0}%{1}", "{0}：{1} 轮": "{0}: {1} turns", "{0} 下钻{1}": "{0} drill-down{1}", "当天会话 · {0} 个{1}": "Sessions that day · {0}{1}", "本会话 · {0}": "This session · {0}", "{0} 个 CLI · {1} 个模型 · {2}": "{0} CLIs · {1} models · {2}", "进行中 {0} 轮": "{0} turns in progress", "发现 {0} 个可接入的 CLI，点这里配置": "Found {0} CLIs ready to connect; click to configure", "{0} 个可添加": "{0} can be added", "发现 {0} 个可接入的 CLI": "Found {0} CLIs ready to connect", "服务端已经是 v{0}，页面还在用旧代码 v{1}（浏览器缓存）。点「刷新页面」即可；还不行再按 ⌘Q 完全退出 DSH 重新打开。": "The host is already v{0} but the page still runs old code v{1} (browser cache). Click \"Reload page\"; if that doesn't help, press ⌘Q to fully quit DSH and reopen it.", "插件页面是 v{0}，服务端仍在运行 v{1}，两边不一致，新功能可能不显示。请按 ⌘Q 完全退出 DSH 再打开（只关窗口不算），然后点「刷新页面」。": "The plugin page is v{0} but the host still runs v{1}; new features may not show. Press ⌘Q to fully quit DSH and reopen it (closing the window is not enough), then click \"Reload page\".", "{0} 个正常{1}": "{0} OK{1}", "已停用 {0} 个": "{0} disabled", "轮次 · {0}": "Turns · {0}", "失败 {0} · 中断 {1} · 进程 {2}/{3}": "Failed {0} · aborted {1} · processes {2}/{3}", "平均 {0} / 轮": "Avg {0} / turn", "环比上期 · 等长 {0} 天": "Vs previous period · {0} days", "{0} 个启用 · 「管理模型」里可以开关单个模型": "{0} enabled · switch single models under \"Manage models\"", "进行中 · {0}": "In progress · {0}", "最近 {0} 条 · 点会话看统计": "Last {0} · click a session for stats", "{0} / {1} 条": "{0} / {1}", "显示更多 · 还有 {0} 条": "Show more · {0} more", "dsh-llm-acp v{0} · 进程 {1} · 用量 {2} · 开关 {3}": "dsh-llm-acp v{0} · process {1} · usage {2} · switches {3}", "线上最新 v{0}": "Latest published v{0}", "已跳过 v{0}，出下一个版本时再提醒": "Skipped v{0}; you'll be reminded for the next version", "已设为稍后提醒，{0} 后再提醒": "Snoozed; reminding again after {0}", "（服务端 v{0}）": " (host v{0})", "每 {0} 分钟自动采集 · 上次 {1}": "Auto-collected every {0} min · last {1}", "每 {0} 分钟自动采集 · 等待首次采集": "Auto-collected every {0} min · waiting for the first run", "仅手动采集 · 上次 {0}": "Manual collection only · last {0}", "{0} 轮 · 成功 {1} · 失败 {2}": "{0} turns · {1} ok · {2} failed", "限流 {0} 次": "{0} rate limits", "展开全部 {0} 个": "Show all {0}", "最近 7 天变化 {0} 条": "{0} changes in the last 7 days", "成功 {0}%": "Success {0}%", "「{0}」在 ACP 控制台已停用，先在控制台启用": "\"{0}\" is switched off in the ACP console; switch it on there first", "「{0}」的模型列表里没有 {1}；DSH 只允许使用渠道列表里的模型": "\"{0}\" does not list {1}; DSH only accepts models in the provider's list", "没有叫「{0}」的渠道": "No provider named \"{0}\"", "添加并使用 {0}/{1}": "Add and use {0}/{1}", "从 {0} 的模型列表里移除手动添加的 {1}？": "Remove {1}, added by hand, from {0}'s model list?", "装到 {0}，不需要管理员权限": "Installs into {0}, no admin rights needed", "安装完成，但在 PATH 和常用目录里没找到 {0}。请重新扫描，或手动添加。": "Install finished, but {0} was not found on PATH or in the usual directories. Rescan, or add it by hand.", "来自 Agent 包 {0}": "From agent package {0}", "移除 Agent 包 {0}？": "Remove agent package {0}?", "已安装 {0}。新的 Agent 在上面的列表里；装好它的 CLI 后点「重新扫描」。": "Installed {0}. The new agent is in the list above; once its CLI is installed, click \"Scan again\".", "有 {0} 个 Agent 包没有加载": "{0} agent package(s) were not loaded"})
    // Templates: {n} stands for a value; the value itself is translated too (it may be Chinese, e.g. 去升级).
    const hasZh = /[\u4e00-\u9fa5]/
    const reEsc = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    let trTpl = null
    const tplList = () => {
      if (trTpl) return trTpl
      trTpl = Object.keys(ENT).map((k) => {
        const nums = []
        // A placeholder directly followed by another one takes only non-Chinese, non-full-width text
        // (v{0}{1} with 0.2.6（服务端 v0.2.5）→ {0}=0.2.6), otherwise the first one would match empty.
        const parts = k.split(/(\{\d+\})/)
        const src = parts.map((part, i) => {
          const m = /^\{(\d+)\}$/.exec(part)
          if (!m) return reEsc(part)
          nums.push(+m[1])
          const adjacent = parts[i + 1] === '' && /^\{\d+\}$/.test(parts[i + 2] ?? '')
          return adjacent ? '([^\\u4e00-\\u9fa5\\u3000-\\u303f\\uff00-\\uffef]*)' : '([\\s\\S]*?)'
        }).join('')
        return { re: new RegExp(`^${src}$`), nums, out: ENT[k], weight: k.replace(/\{\d+\}/g, '').length }
      }).sort((a, b) => b.weight - a.weight)
      return trTpl
    }
    /** 1.2万 → 12k, 3.4亿 → 340M. */
    const enNum = (n) => {
      const a = Math.abs(n)
      const f = (x, u) => `${+x.toFixed(Math.abs(x) < 10 ? 1 : 0)}${u}`
      return a >= 1e9 ? f(n / 1e9, 'B') : a >= 1e6 ? f(n / 1e6, 'M') : a >= 1e3 ? f(n / 1e3, 'k') : String(n)
    }
    const trCache = new Map()
    /** English for a Chinese UI text when DSH runs in English: exact entry, 万/亿 number, template, or per line. Otherwise the text itself. */
    function trText(text, depth = 0) {
      if (typeof text !== 'string' || !isEn() || !hasZh.test(text)) return text
      if (depth === 0) { const hit = trCache.get(text); if (hit !== undefined) return hit }
      let out
      if (text.includes('\n')) out = text.split('\n').map((l) => trText(l, depth + 1)).join('\n')
      else {
        const lead = /^\s*/.exec(text)[0]
        const trail = text.length > lead.length ? /\s*$/.exec(text)[0] : ''
        const core = text.slice(lead.length, text.length - trail.length)
        let t = Object.prototype.hasOwnProperty.call(EN, core) ? EN[core] : null
        if (t === null) { const n = /^(-?\d+(?:\.\d+)?)(万|亿)$/.exec(core); if (n) t = enNum(Number(n[1]) * (n[2] === '万' ? 1e4 : 1e8)) }
        if (t === null && depth < 4) {
          for (const tp of tplList()) {
            const m = tp.re.exec(core)
            if (!m) continue
            const v = {}
            tp.nums.forEach((n, i) => { v[n] = trText(m[i + 1], depth + 1) })
            t = tp.out.replace(/\{(\d+)\}/g, (_, n) => v[n] ?? '')
            break
          }
        }
        out = t === null ? text : lead + t + trail
      }
      if (depth === 0) { if (trCache.size > 4000) trCache.clear(); trCache.set(text, out) }
      return out
    }
    const tr = trText
    const acpConfirm = (m) => { try { return window.confirm(trText(String(m ?? ''))) } catch { return false } }
    const acpAlert = (m) => { try { window.alert(trText(String(m ?? ''))) } catch { /* no dialog */ } }

    // ── version badge: this copy's version vs the newest on npm, with an animated update reminder ──
    const PKG_NAME = 'dsh-llm-acp'
    const LATEST_POLL_MS = 30 * 60_000
    // While npmmirror is still syncing a new release, look again often so the reminder appears soon after.
    const LAG_POLL_MS = 2 * 60_000
    /** > 0 when a is newer than b (x.y.z numeric; a prerelease sorts before its release). */
    const cmpVer = (a, b) => {
      const p = (v) => { const m = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?/.exec(String(v ?? '')); return m ? [+m[1], +m[2], +m[3], m[4] ?? ''] : null }
      const x = p(a), y = p(b)
      if (!x || !y) return 0
      for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i] ? 1 : -1
      if (x[3] === y[3]) return 0
      return !x[3] ? 1 : !y[3] ? -1 : x[3] > y[3] ? 1 : -1
    }
    /** Open this plugin's detail page (its「更新到 x」button lives there); false when the host offers no navigation. */
    const openUpdate = () => {
      const nav = svc('pluginNavigation')
      if (!nav || typeof nav.openBundle !== 'function') return false
      try { nav.openBundle(PKG_NAME); return true } catch { return false }
    }
    // Update-reminder state shared by every badge (insights page + sidebar), kept in localStorage:
    // seen = last version that ran in this browser (drives the one-time「已升级」notice),
    // skip = a version the user chose to skip, snooze = { v, until } for「稍后提醒」.
    // upgraded ({ from, to }) lives in memory only, so the notice shows once.
    const VER_KEY = 'dsh-llm-acp.version-state'
    const SNOOZE_MS = 24 * 3600_000
    // pending = { to, from, at }: the user clicked「去升级」towards `to`. Still running an older version
    // PENDING_GRACE_MS later means the update did not take (failed and rolled back, or DSH not restarted).
    const PENDING_GRACE_MS = 90_000
    const PENDING_MAX_MS = 7 * 86400_000
    // Coming back to the page after this long re-asks the registries instead of the host cache.
    const VIS_RECHECK_MS = 5 * 60_000
    const readVer = () => {
      try { const v = typeof localStorage !== 'undefined' && JSON.parse(localStorage.getItem(VER_KEY)); return v && typeof v === 'object' ? v : {} } catch { return {} }
    }
    const verStore = createStore({ ...readVer(), upgraded: null })
    const saveVer = (patch) => {
      const next = { ...verStore.get(), ...patch }
      verStore.set(next)
      try { const { upgraded: _u, ...keep } = next; localStorage.setItem(VER_KEY, JSON.stringify(keep)) } catch { /* storage unavailable */ }
    }
    let verInited = false
    /** Once per page load: record this version; flag an upgrade when an older version ran here before. */
    function initVer() {
      if (verInited) return
      verInited = true
      // A pending update is done once its version runs here; drop malformed or week-old ones too.
      const pend = verStore.get().pending
      if (pend && (typeof pend.to !== 'string' || cmpVer(CLIENT_VERSION, pend.to) >= 0 || !(Date.now() - Number(pend.at) < PENDING_MAX_MS))) saveVer({ pending: null })
      const st = verStore.get()
      if (st.seen === CLIENT_VERSION) return
      const from = typeof st.seen === 'string' ? st.seen : ''
      // 0.2.5 and older kept no version record: existing console prefs show the plugin ran here before.
      let before = from !== ''
      if (!before) { try { before = localStorage.getItem(LS_KEY) != null } catch { /* storage unavailable */ } }
      const up = before && (from === '' || cmpVer(CLIENT_VERSION, from) > 0)
      saveVer({ seen: CLIENT_VERSION })
      if (up) verStore.set({ ...verStore.get(), upgraded: { from, to: CLIENT_VERSION } })
    }
    /** The user asked not to be reminded about version v (skipped, or snoozed and still inside the window). */
    const quietFor = (st, v) => st.skip === v || (st.snooze?.v === v && Date.now() < Number(st.snooze.until))
    const NotesList = ({ notes }) => (Array.isArray(notes) && notes.length
      ? h('ul', { className: 'acp-notes' }, notes.map((n, i) => h('li', { key: i }, n)))
      : h('div', { className: 'acp-notes none' }, tr('这个版本没有附带更新说明')))
    function VersionBadge({ small = false }) {
      const [info, setInfo] = useState(null)
      const [checking, setChecking] = useState(false)
      const [panel, setPanel] = useState('') // '' | 'notes' | 'help'
      useStore(verStore)
      useStore(langStore)
      const st = verStore.get()
      const lastCheck = useRef(0)
      const check = useCallback(async (force) => {
        lastCheck.current = Date.now()
        setChecking(true)
        try { setInfo(await getJson(`${R.latest}${force ? '?force=1' : ''}`)) }
        catch (e) { setInfo({ latest: null, error: String(e?.message ?? e) }) }
        finally { setChecking(false) }
      }, [])
      const latest = info?.latest ?? null
      // npm already has a newer version that a mirror DSH may install from has not synced yet.
      const syncing = !!info?.newest && cmpVer(info.newest, latest ?? CLIENT_VERSION) > 0 && cmpVer(info.newest, CLIENT_VERSION) > 0
      useEffect(() => { initVer(); check(false) }, [check])
      // Poll only while the page is visible; coming back after a while re-checks at once.
      useEffect(() => {
        const hidden = () => typeof document !== 'undefined' && !!document.hidden
        const t = setInterval(() => { if (!hidden()) check(false) }, syncing ? LAG_POLL_MS : LATEST_POLL_MS)
        const onVis = () => { if (!hidden() && Date.now() - lastCheck.current > VIS_RECHECK_MS) check(true) }
        try { document.addEventListener('visibilitychange', onVis) } catch { /* no document */ }
        return () => { clearInterval(t); try { document.removeEventListener('visibilitychange', onVis) } catch { /* no document */ } }
      }, [check, syncing])
      // Compared with what this page runs: a stale host half (not restarted) is the other alert's job.
      const newer = !!latest && cmpVer(latest, CLIENT_VERSION) > 0
      const quiet = newer && quietFor(st, latest)
      const dev = info?.install === 'link'
      const checkedTitle = info?.checkedAt ? `\n上次检查：${fmtTime(info.checkedAt)}${info.registry ? ` · ${info.registry.replace(/^https?:\/\//, '').replace(/\/$/, '')}` : ''}` : ''
      const verTitle = `当前插件版本 v${CLIENT_VERSION}${info?.current && info.current !== CLIENT_VERSION ? `（服务端 v${info.current}）` : ''}${latest ? `\n线上最新 v${latest}` : ''}${checkedTitle}\n点击重新检查线上版本`
      const lagHosts = (info?.lagging ?? []).join('、') || '镜像'
      const syncTitle = syncing ? `v${info.newest} 已发布到 npm，但 ${lagHosts} 还没同步完。DSH 可能从镜像安装，现在更新会失败。\n通常几分钟内同步完成，同步好后这里会自动出现升级提醒。` : ''
      const toggle = (p) => setPanel(panel === p ? '' : p)
      const onUpgrade = () => {
        if (dev) { toggle('help'); return }
        // Remember the target: if this page still runs an older version later, explain why.
        if (openUpdate()) saveVer({ pending: { to: latest ?? st.pending?.to, from: CLIENT_VERSION, at: Date.now() } })
        else toggle('help')
      }
      const later = () => { saveVer({ snooze: { v: latest, until: Date.now() + SNOOZE_MS } }); setPanel('') }
      const skip = () => { saveVer({ skip: latest }); setPanel('') }
      const quietTitle = quiet ? `${st.skip === latest ? `已跳过 v${latest}，出下一个版本时再提醒` : `已设为稍后提醒，${fmtTime(st.snooze.until)} 后再提醒`}\n点击去升级` : ''
      const up = st.upgraded && st.upgraded.to === CLIENT_VERSION ? st.upgraded : null
      // An update the user started that has not taken effect: shown once the grace period is over.
      const pendAll = st.pending && typeof st.pending.to === 'string' && cmpVer(st.pending.to, CLIENT_VERSION) > 0 ? st.pending : null
      const pendLeft = pendAll ? PENDING_GRACE_MS - (Date.now() - Number(pendAll.at)) : 0
      const pend = pendAll && pendLeft <= 0 ? pendAll : null
      const [, tick] = useState(0)
      useEffect(() => {
        if (!(pendLeft > 0)) return undefined
        const t = setTimeout(() => tick((x) => x + 1), pendLeft + 50)
        return () => clearTimeout(t)
      }, [pendAll ? pendAll.at : 0])
      const hostHas = !!pend && !!info?.current && cmpVer(info.current, pend.to) >= 0
      const mirrorBehind = !!pend && !!latest && cmpVer(latest, pend.to) < 0
      return h('span', { className: `acp-ver-wrap${small ? ' small' : ''}` },
        h('button', { type: 'button', className: 'acp-ver', title: verTitle, disabled: checking, onClick: () => check(true) },
          `v${CLIENT_VERSION}`, checking ? h('i', { className: 'spin', 'aria-hidden': true }) : null),
        newer && !quiet
          ? h(Fragment, null,
            h('button', { type: 'button', className: `acp-upd${dev ? ' dev' : ''}`, onClick: onUpgrade, title: dev ? `线上已有 v${latest}；当前是 link: 开发安装，没有更新按钮` : `线上已有 v${latest}，点击打开插件详情页，点右上角「更新到 ${latest}」` },
              h('span', { className: 'ring', 'aria-hidden': true }),
              h('span', { className: 'dot', 'aria-hidden': true }),
              small ? zhEn(`新版本 v${latest}`, `New v${latest}`) : zhEn(`发现新版本 v${latest} · ${dev ? '开发安装' : '去升级'}`, `v${latest} available · ${dev ? 'dev install' : 'Update'}`),
              h('span', { className: 'arr', 'aria-hidden': true }, '→')),
            h('span', { className: 'acp-upd-acts' },
              h('button', { type: 'button', onClick: () => toggle('notes'), 'aria-expanded': panel === 'notes' }, small ? tr('说明') : tr('更新内容')),
              h('button', { type: 'button', onClick: later, title: tr('24 小时内不再显示动效提醒') }, small ? tr('稍后') : tr('稍后提醒')),
              h('button', { type: 'button', onClick: skip, title: `不再提醒 v${latest}，出下一个版本时再提醒` }, small ? tr('跳过') : tr('跳过此版本'))))
          : newer
            ? h('button', { type: 'button', className: 'acp-upd-quiet', title: quietTitle, onClick: () => { saveVer({ skip: null, snooze: null }); onUpgrade() } }, h('span', { className: 'dot', 'aria-hidden': true }), zhEn(`v${latest} 可更新`, `v${latest} available`))
            : syncing
              ? h('span', { className: 'acp-upd-sync', title: syncTitle, role: 'status' }, h('i', { className: 'spin', 'aria-hidden': true }), zhEn(`v${info.newest} 镜像同步中`, `v${info.newest} syncing to mirror`))
            : latest
              ? h('span', { className: 'acp-ver-ok', title: `已是最新版本${checkedTitle}` }, tr('已是最新'))
              : info?.error
                ? h('button', { type: 'button', className: 'acp-ver-err', title: `线上版本查询失败：${info.error}\n点击重试`, onClick: () => check(true) }, tr('线上版本查询失败'))
                : null,
        panel === 'notes' && newer ? h('div', { className: 'acp-upd-help', role: 'status' },
          h('div', { className: 'ttl' }, zhEn(`v${latest} 更新内容`, `What's new in v${latest}`)),
          h(NotesList, { notes: info?.notes }),
          h('button', { type: 'button', className: 'acp-link', onClick: onUpgrade }, dev ? tr('怎么升级') : tr('去升级')),
          h('button', { type: 'button', className: 'acp-link', onClick: () => setPanel('') }, tr('收起'))) : null,
        panel === 'help' && newer ? h('div', { className: 'acp-upd-help', role: 'status' },
          dev
            ? '当前是 link: 本地开发安装，插件页不会出现更新按钮。在插件目录执行 git pull，再到插件页把开关关掉再打开（或 ⌘Q 重启 DSH）。'
            : `请到 设置 → 插件 → 已安装 → ACP CLI 模型，点右上角「更新到 ${latest}」。更新后按 ⌘Q 完全退出 DSH 再打开，并在本页 ⌘⇧R 强制刷新。`,
          h('button', { type: 'button', className: 'acp-link', onClick: () => setPanel('') }, tr('知道了'))) : null,
        pend ? h('div', { className: 'acp-upd-fail', role: 'status' },
          h('div', { className: 'ttl' }, zhEn(`上次更新到 v${pend.to} 好像没有生效，当前仍是 v${CLIENT_VERSION}`, `The update to v${pend.to} did not take effect; still running v${CLIENT_VERSION}`)),
          h('ul', { className: 'acp-notes' },
            hostHas
              ? h('li', null, `服务端已经是 v${info.current}，说明已经装好，只是页面还在用旧代码：按 ⌘Q 完全退出 DSH 再打开，再在本页 ⌘⇧R 强制刷新。`)
              : h(Fragment, null,
                mirrorBehind ? h('li', null, `镜像（${lagHosts}）还没同步 v${pend.to}。插件管理器从镜像安装时会失败并自动装回旧版本，等「镜像同步中」消失后再更新。`) : null,
                h('li', null, '插件页如果显示「更新失败，已恢复到 …」，展开「查看安装输出」看具体报错：ERR_PNPM_NO_MATCHING_VERSION 是镜像还没同步，minimumReleaseAge 相关的是刚发布的版本被拦住了。'),
                h('li', null, '插件页如果显示更新成功，是 DSH 没有完全重启：按 ⌘Q 退出再打开（只关窗口不算）。'))),
          h('button', { type: 'button', className: 'acp-link', onClick: onUpgrade }, tr('重新更新')),
          h('button', { type: 'button', className: 'acp-link', onClick: () => saveVer({ pending: null }) }, tr('不再提示'))) : null,
        up ? h('div', { className: 'acp-upgraded', role: 'status' },
          h('div', { className: 'ttl' }, zhEn(`🎉 已升级到 v${up.to}${up.from ? `（原 v${up.from}）` : ''}`, `🎉 Updated to v${up.to}${up.from ? ` (from v${up.from})` : ''}`)),
          info && info.current === CLIENT_VERSION ? h(NotesList, { notes: info.currentNotes }) : null,
          h('button', { type: 'button', className: 'acp-link', onClick: () => verStore.set({ ...verStore.get(), upgraded: null }) }, tr('知道了'))) : null)
    }

    const NS = 'llmAcp'
    const TAB_ID = 'dsh-llm-acp'
    const KIND = 'llm-acp-console'
    const PAGE_KEY = 'llm-acp-insights'
    const SLASH = 'acp'
    const R = {
      dashboard: 'api/llm-acp.dashboard', models: 'api/llm-acp.models', provider: 'api/llm-acp.provider',
      refresh: 'api/llm-acp.refresh', csv: 'api/llm-acp.csv',
      discover: 'api/llm-acp.discover', catalog: 'api/llm-acp.catalog', install: 'api/llm-acp.install', agentPkgs: 'api/llm-acp.agent-packages', agentPkgsInstall: 'api/llm-acp.agent-packages.install', agentPkgsRemove: 'api/llm-acp.agent-packages.remove', agentSearch: 'api/llm-acp.agent-search', probe: 'api/llm-acp.probe', add: 'api/llm-acp.add', remove: 'api/llm-acp.remove', tps: 'api/llm-acp.tps', latest: 'api/llm-acp.latest',
      rank: 'api/llm-acp.rank', rankRefresh: 'api/llm-acp.rank-refresh', extra: 'api/llm-acp.extra-model', picker: 'api/llm-acp.picker',
    }
    const zh = { title: 'ACP 控制台', description: '查看已接入的 ACP CLI、运行状态、模型与 Token 用量报表，并控制哪些模型出现在模型列表里', open: '打开 ACP 控制台' }
    const en = { title: 'ACP console', description: 'Connected ACP CLIs, live status, models and token usage reports; choose which models appear in the model picker', open: 'Open ACP console' }
    const RANGES = [['today', '今日'], ['7', '7 天'], ['30', '30 天'], ['0', '全部']]
    const PALETTE = ['#6366f1', '#10b981', '#f59e0b', '#ec4899', '#0ea5e9', '#8b5cf6', '#84cc16', '#f43f5e']
  const C_IN = '#6366f1'
  const C_OUT = '#10b981'
  const C_TIME = '#f59e0b'
  // Error classes for the insights view and weekly report. Order is the display order;
  // `test` matches an uppercased raw error code. The last entry is the catch-all.
  const ERROR_CLASSES = [
    { key: 'rate', get label() { return tr('限流') }, color: '#f59e0b', test: (c) => /RATE|THROTTLE|TOO_MANY|429/.test(c) },
    { key: 'quota', get label() { return tr('额度') }, color: '#8b5cf6', test: (c) => /QUOTA|CREDIT|INSUFFICIENT|BILLING/.test(c) },
    { key: 'auth', get label() { return tr('认证') }, color: '#ec4899', test: (c) => /AUTH|UNAUTHOR|FORBIDDEN|LOGIN|401|403/.test(c) },
    { key: 'server', get label() { return tr('服务端') }, color: '#dc2626', test: (c) => /SERVER|5\d\d|INTERNAL|BAD_GATEWAY|UNAVAILABLE|UPSTREAM|OVERLOAD/.test(c) },
    { key: 'timeout', get label() { return tr('超时') }, color: '#0ea5e9', test: (c) => /TIMEOUT|TIMED_OUT|ETIMEDOUT|IDLE|STALE/.test(c) },
    { key: 'transport', get label() { return tr('传输') }, color: '#14b8a6', test: (c) => /TRANSPORT|ECONN|CONNECTION|NETWORK|SOCKET|DISCONNECT/.test(c) },
  ]
  /** Map a raw error code to a friendly class (case-insensitive). */
  function errorClass(code) {
    const c = String(code ?? '').toUpperCase()
    for (const cls of ERROR_CLASSES) if (cls.test(c)) return cls
    return { key: 'other', label: tr('其他'), color: '#94a3b8', test: null }
  }

    const CSS = `
.acp{container-type:inline-size;box-sizing:border-box;height:100%;overflow:auto;padding:14px 16px 40px;color:var(--dsw-alias-label-primary,#1f2328);font-size:12.5px;line-height:1.5;
--acp-card:var(--dsw-alias-bg-layer-1,#fff);--acp-sub:var(--dsw-alias-bg-layer-2,#f3f4f6);--acp-b1:var(--dsw-alias-border-l1,#eceef1);--acp-b2:var(--dsw-alias-border-l2,#e0e3e8);
--acp-fg:var(--dsw-alias-label-primary,#1f2328);--acp-muted:var(--dsw-alias-label-secondary,#6b7280);--acp-faint:var(--dsw-alias-label-tertiary,#9aa1ab);
--acp-ok:var(--dsw-alias-state-success-primary,#16a34a);--acp-warn:var(--dsw-alias-state-warn-primary,#d97706);--acp-err:var(--dsw-alias-state-error-primary,#dc2626);--acp-brand:var(--dsw-alias-state-business-primary,#4f46e5);
--acp-in:${C_IN};--acp-out:${C_OUT};--acp-time:${C_TIME};--acp-shadow:0 1px 2px rgba(15,23,42,.04),0 8px 22px -12px rgba(15,23,42,.14)}
.acp *{box-sizing:border-box}
.acp-hero{position:relative;border:1px solid var(--acp-b2);border-radius:14px;padding:14px 16px 12px;margin-bottom:12px;box-shadow:var(--acp-shadow);background:linear-gradient(118deg,color-mix(in srgb,var(--acp-in) 11%,transparent),transparent 48%,color-mix(in srgb,var(--acp-out) 10%,transparent)),var(--acp-card)}
.acp-hero:after{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;background:linear-gradient(90deg,var(--acp-in),var(--acp-out),transparent 92%) top/100% 2px no-repeat}
.acp-row{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.acp-logo{width:32px;height:32px;border-radius:10px;display:grid;place-items:center;color:#fff;flex:none;background:linear-gradient(135deg,var(--acp-in),var(--acp-out));box-shadow:0 4px 12px -4px color-mix(in srgb,var(--acp-in) 60%,transparent)}
.acp-h1{font-size:15px;font-weight:700;line-height:1.3}
.acp-hsub{font-size:11.5px;color:var(--acp-muted)}
.acp-sp{flex:1}
.acp-ctl{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-top:12px}
.acp-seg{display:inline-flex;gap:2px;padding:2px;border-radius:9px;background:var(--acp-sub);border:1px solid var(--acp-b1)}
.acp-seg button{font:inherit;font-size:12px;border:0;background:transparent;color:var(--acp-muted);padding:3px 11px;border-radius:7px;cursor:pointer}
.acp-seg button.on{background:var(--acp-card);color:var(--acp-fg);font-weight:600;box-shadow:0 1px 3px rgba(15,23,42,.14)}
.acp-btn{font:inherit;font-size:12px;padding:4px 10px;border-radius:8px;border:1px solid var(--acp-b2);background:var(--acp-card);color:inherit;cursor:pointer;white-space:nowrap;text-decoration:none;display:inline-flex;align-items:center;gap:5px}
.acp-btn:hover{background:var(--acp-sub)}.acp-btn:disabled{opacity:.5;cursor:default}
.acp-btn.on{border-color:color-mix(in srgb,var(--acp-brand) 55%,transparent);color:var(--acp-brand);background:color-mix(in srgb,var(--acp-brand) 7%,var(--acp-card))}
.acp-cfg{position:relative}.acp-cfg svg{flex:none}
@property --acp-a{syntax:'<angle>';inherits:false;initial-value:0deg}
.acp-cfg-wrap{position:relative;display:inline-flex}
.acp-cfg.guide{overflow:hidden;color:#fff;font-weight:600;border:1.5px solid transparent;background:linear-gradient(135deg,var(--acp-brand),color-mix(in srgb,var(--acp-brand) 60%,#a855f7)) padding-box,conic-gradient(from var(--acp-a),#22d3ee,#a855f7,#f472b6,var(--acp-brand),#22d3ee) border-box;animation:acp-cfg-spin 3s linear infinite,acp-breathe 2.2s ease-in-out infinite}
.acp-cfg.guide:hover{filter:brightness(1.08)}
.acp-cfg.guide::before{content:"";position:absolute;top:0;bottom:0;left:-60%;width:40%;pointer-events:none;background:linear-gradient(100deg,transparent,rgba(255,255,255,.55),transparent);transform:skewX(-18deg);animation:acp-shine 3.2s ease-in-out infinite}
.acp-cfg.guide svg{animation:acp-wiggle 2.8s ease-in-out infinite;transform-origin:50% 50%}
.acp-cfg.guide .n{background:#fff;color:var(--acp-brand)}
@keyframes acp-cfg-spin{to{--acp-a:360deg}}
@keyframes acp-breathe{0%,100%{box-shadow:0 0 0 0 color-mix(in srgb,var(--acp-brand) 45%,transparent),0 4px 12px -4px color-mix(in srgb,var(--acp-brand) 55%,transparent)}50%{box-shadow:0 0 0 7px color-mix(in srgb,var(--acp-brand) 0%,transparent),0 6px 18px -4px color-mix(in srgb,var(--acp-brand) 80%,transparent)}}
@keyframes acp-shine{0%{left:-60%}55%,100%{left:130%}}
.acp-coach{position:absolute;top:calc(100% + 11px);left:-6px;z-index:40;display:flex;align-items:stretch;gap:2px;width:max-content;max-width:min(300px,80vw);padding:3px;border-radius:12px;color:#fff;background:linear-gradient(135deg,var(--acp-brand),color-mix(in srgb,var(--acp-brand) 55%,#a855f7));box-shadow:0 14px 30px -12px color-mix(in srgb,var(--acp-brand) 75%,transparent),0 2px 6px rgba(0,0,0,.14);animation:acp-coach-in .5s cubic-bezier(.2,.9,.3,1.35) both,acp-bob 2.4s ease-in-out .5s infinite}
.acp-coach::before{content:"";position:absolute;top:-5px;left:24px;width:12px;height:12px;border-radius:2px;background:var(--acp-brand);transform:rotate(45deg);z-index:-1}
.acp-coach .body{display:flex;align-items:center;gap:9px;padding:6px 8px 6px 9px;border:0;background:none;color:inherit;font:inherit;text-align:left;cursor:pointer;border-radius:9px}
.acp-coach .body:hover{background:rgba(255,255,255,.14)}
.acp-coach .body b{display:block;font-size:12.5px;font-weight:700;white-space:nowrap}
.acp-coach .body small{display:block;font-size:11px;opacity:.88;white-space:nowrap;margin-top:1px}
.acp-coach .spark{font-size:16px;line-height:1;display:inline-block;animation:acp-twinkle 1.6s ease-in-out infinite}
.acp-coach .x{border:0;background:none;color:inherit;opacity:.75;font-size:17px;line-height:1;padding:0 8px;cursor:pointer;border-radius:8px}
.acp-coach .x:hover{opacity:1;background:rgba(255,255,255,.14)}
@keyframes acp-coach-in{from{opacity:0;transform:translateY(8px) scale(.94)}}
@keyframes acp-bob{0%,100%{transform:translateY(0)}50%{transform:translateY(-3px)}}
@keyframes acp-twinkle{0%,100%{transform:scale(1) rotate(0);opacity:1}50%{transform:scale(1.3) rotate(25deg);opacity:.7}}
.acp-cfg .n{min-width:16px;height:16px;padding:0 5px;border-radius:8px;background:var(--acp-brand);color:#fff;font-size:10.5px;font-weight:700;line-height:16px;text-align:center;box-sizing:border-box}
.acp-guide{position:absolute;top:-4px;right:-4px;width:9px;height:9px;pointer-events:none}
.acp-guide::before,.acp-guide::after{content:"";position:absolute;inset:0;border-radius:50%;background:var(--acp-brand)}
.acp-guide::before{animation:acp-ping 1.6s cubic-bezier(0,0,.2,1) infinite}
.acp-guide::after{box-shadow:0 0 0 2px var(--acp-card)}
@keyframes acp-ping{75%,100%{transform:scale(2.8);opacity:0}}
@keyframes acp-wiggle{0%,80%,100%{transform:rotate(0)}85%{transform:rotate(-14deg)}90%{transform:rotate(12deg)}95%{transform:rotate(-6deg)}}
@media (prefers-reduced-motion:reduce){.acp-guide::before,.acp-cfg.guide,.acp-cfg.guide::before,.acp-cfg.guide svg,.acp-coach,.acp-coach .spark{animation:none}.acp-cfg.guide::before{display:none}}
.acp-live{display:inline-flex;align-items:center;gap:6px;font-size:11.5px;padding:2px 9px;border-radius:999px;color:var(--acp-warn);background:color-mix(in srgb,var(--acp-warn) 10%,var(--acp-card));border:1px solid color-mix(in srgb,var(--acp-warn) 30%,transparent)}
.acp-live i{width:7px;height:7px;border-radius:50%;background:currentColor;animation:acp-pulse 1.4s ease-in-out infinite}
.acp-today{display:flex;align-items:stretch;flex-wrap:wrap}
.acp-today .it{display:flex;flex-direction:column;align-items:flex-start;gap:1px;padding:2px 14px;border:0;border-left:1px solid var(--acp-b2);border-radius:0;background:none;color:inherit;font:inherit;text-align:left}
.acp-today .it:first-child{border-left:0}
.acp-today button.it{cursor:pointer}
.acp-today button.it:hover b,.acp-today button.it:focus-visible b{color:var(--acp-in)}
.acp-today small{font-size:11px;color:var(--acp-muted);white-space:nowrap}
.acp-today b{font-size:17px;font-weight:700;line-height:1.2;font-variant-numeric:tabular-nums;white-space:nowrap}
.acp-today b em{font-style:normal;font-size:12px;font-weight:500;color:var(--acp-muted)}
.acp-today .est{font-style:normal;font-size:12px;color:var(--acp-muted);margin-left:1px}
.acp-today .d{font-size:11px;color:var(--acp-muted);white-space:nowrap}
.acp-today .d.bad{color:var(--acp-err,#e5484d)}
.acp-today .dots{display:flex;gap:3px;margin-top:3px;min-height:7px}
.acp-today .dots i{width:7px;height:7px;border-radius:50%}
.acp-today.none b{color:var(--acp-muted);font-weight:600}
.acp.compact .acp-today b{font-size:14px}
.acp.compact .acp-today .it{padding:1px 10px}
@container (max-width:560px){.acp-today .it.x{display:none}.acp-today .it{padding:2px 10px}}
.acp-alert{border:1px solid color-mix(in srgb,var(--acp-err) 45%,transparent);background:color-mix(in srgb,var(--acp-err) 6%,var(--acp-card));color:var(--acp-err);border-radius:10px;padding:8px 12px;margin-bottom:10px}
.acp-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin-bottom:10px}
.acp-kpi{position:relative;display:flex;flex-direction:column;gap:1px;padding:10px 12px 8px 14px;border-radius:12px;border:1px solid var(--acp-b2);background:var(--acp-card);box-shadow:var(--acp-shadow);overflow:hidden;min-width:0}
.acp-kpi:before{content:"";position:absolute;inset:0 auto 0 0;width:3px;background:var(--k,var(--acp-in))}
.acp-kpi .l{font-size:11px;color:var(--acp-muted);white-space:nowrap}
.acp-kpi .v{font-size:21px;font-weight:700;font-variant-numeric:tabular-nums;line-height:1.25;white-space:nowrap}
.acp-kpi .v small{font-size:12px;font-weight:600;color:var(--acp-muted);margin-left:2px}
.acp-kpi .s{font-size:10.5px;color:var(--acp-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.acp-kpi .viz{margin-top:6px;min-height:26px}
.acp-kpi .ring{position:absolute;right:10px;top:10px}
.acp-dots{display:flex;gap:8px;flex-wrap:wrap}.acp-dots span{display:inline-flex;align-items:center;gap:4px;font-size:10.5px;color:var(--acp-muted)}.acp-dots i{width:8px;height:8px;border-radius:50%}
.acp-grid{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:10px;margin-bottom:10px}
.s3{grid-column:span 3}.s4{grid-column:span 4}.s5{grid-column:span 5}.s7{grid-column:span 7}.s8{grid-column:span 8}.s12{grid-column:span 12}
@container (max-width:900px){.s3,.s4,.s5,.s7,.s8{grid-column:span 12}.m6{grid-column:span 6}}
@container (max-width:560px){.m6{grid-column:span 12}}
.acp-card{background:var(--acp-card);border:1px solid var(--acp-b2);border-radius:12px;padding:12px 14px;box-shadow:var(--acp-shadow);min-width:0}
.acp-ct{display:flex;align-items:center;gap:8px;margin-bottom:10px;padding-bottom:8px;border-bottom:1px solid var(--acp-b1);font-weight:650;min-width:0}
.acp-ct:before{content:"";width:3px;height:12px;border-radius:2px;background:var(--acp-in);flex:none}
.acp-ct .sub{font-weight:400;color:var(--acp-muted);font-size:11.5px;margin-left:auto;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.acp-legend{display:flex;gap:12px;font-size:11px;color:var(--acp-muted);margin-left:auto;font-weight:400}.acp-legend i{display:inline-block;width:8px;height:8px;border-radius:2px;margin-right:4px}
.acp-tt{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin:0 0 10px}
.acp-tt-l{font-size:11px;color:var(--acp-muted);white-space:nowrap}
.acp-legend.wrap{flex-wrap:wrap;gap:6px 12px;margin:10px 0 0;align-items:center}
.acp-tps svg{display:block;width:100%;height:auto;overflow:visible}
.acp-tps .ax{font-size:9.5px;fill:var(--acp-faint)}
.acp-tps .gl{stroke:var(--acp-b1);stroke-dasharray:3 3}
.acp-tps circle{cursor:default}
.acp-lg{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
.acp-lg button{display:inline-flex;align-items:center;gap:5px;font:inherit;font-size:11px;padding:2px 9px;border-radius:999px;border:1px solid var(--acp-b2);background:var(--acp-card);color:inherit;cursor:pointer;max-width:100%}
.acp-lg button i{width:8px;height:8px;border-radius:50%;flex:none}
.acp-lg button span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.acp-lg button b{font-variant-numeric:tabular-nums;font-weight:650}
.acp-lg button.off{opacity:.45}.acp-lg button.off span{text-decoration:line-through}
.acp-lg button:disabled{cursor:default;opacity:.4}
.acp-drow{display:grid;grid-template-columns:70px minmax(0,1fr) 62px;gap:8px;align-items:center;font-size:11.5px;margin:7px 0;color:var(--acp-muted)}
.acp-drow b{color:var(--acp-fg);text-align:right;font-variant-numeric:tabular-nums;font-weight:650}.acp-drow b small{color:var(--acp-faint);font-weight:400;margin-left:3px}
.acp-hbar{height:10px;border-radius:5px;background:var(--acp-sub);overflow:hidden}
.acp-hbar .fill{display:flex;height:100%;border-radius:5px;overflow:hidden;transform-origin:left;animation:acp-grow .5s ease-out}
.acp-hbar .fill i{display:block;height:100%;min-width:2px}
.acp-grow{display:flex;align-items:flex-end;gap:4px;height:60px;margin-top:6px}
.acp-grow .c{flex:1;display:flex;flex-direction:column;justify-content:flex-end;height:100%;min-width:0}
.acp-grow .c i{display:block;border-radius:3px 3px 0 0;background:color-mix(in srgb,var(--acp-in) 70%,transparent);min-height:2px;transform-origin:bottom;animation:acp-bar .5s ease-out}
.acp-grow-ax{display:flex;gap:4px;font-size:9.5px;color:var(--acp-faint);margin-top:3px}.acp-grow-ax span{flex:1;text-align:center}
.acp-chips-row{display:flex;flex-wrap:wrap;gap:4px;margin-top:8px}
.acp-lg{display:inline-flex;align-items:center;font:inherit;font-size:11px;color:var(--acp-fg);background:transparent;border:0;cursor:pointer;padding:2px 4px;border-radius:6px;line-height:1.3}
.acp-lg:hover{background:var(--acp-sub)}
.acp-lg.off{opacity:.42;text-decoration:line-through}
.acp-plot{width:100%;overflow:hidden}
.acp-bars{position:relative;display:flex;align-items:flex-end;gap:3px;height:150px;padding-top:4px;border-bottom:1px solid var(--acp-b2)}
.acp-bars.sm{height:64px}
.acp-bars .col{position:relative;z-index:1;flex:1;min-width:2px;height:100%;display:flex;flex-direction:column;justify-content:flex-end;border-radius:5px 5px 0 0}
.acp-bars .seg{display:block;width:72%;margin:0 auto;transform-origin:bottom;animation:acp-bar .55s cubic-bezier(.2,.8,.2,1) both}
.acp-bars .seg:first-of-type{border-radius:4px 4px 0 0}
.acp-bars .seg.h{background:linear-gradient(to top,color-mix(in srgb,var(--acp-in) 45%,#fff),color-mix(in srgb,var(--acp-in) 85%,#fff))}
.acp-bars .seg.pk{background:linear-gradient(to top,color-mix(in srgb,var(--acp-in) 70%,#fff),var(--acp-in))}
.acp-axis{display:flex;gap:3px;margin-top:4px;font-size:10px;color:var(--acp-faint)}.acp-axis span{flex:1;min-width:2px;text-align:center;white-space:nowrap}
.acp-readout{display:flex;flex-wrap:wrap;gap:4px 14px;margin-top:10px;padding:6px 10px;border-radius:8px;background:var(--acp-sub);font-size:11.5px;color:var(--acp-muted)}
.acp-readout b{color:var(--acp-fg);font-variant-numeric:tabular-nums;font-weight:650}
.acp-donut{display:flex;align-items:center;justify-content:center;gap:14px;flex-wrap:wrap}
.acp-arc{animation:acp-donut .9s ease both;transition:stroke-width .15s,opacity .15s}
.acp-leg{display:flex;flex-direction:column;gap:4px;flex:1 1 170px;min-width:150px}
.acp-leg .row{display:flex;align-items:center;gap:8px;font-size:12px;padding:3px 6px;border-radius:7px}
.acp-leg .row.hot{background:var(--acp-sub)}.acp-leg .row i{width:9px;height:9px;border-radius:3px;flex:none}
.acp-leg .nm{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.acp-leg .n{margin-left:auto;font-variant-numeric:tabular-nums;font-weight:650;white-space:nowrap}
.acp-leg .p{color:var(--acp-muted);width:38px;text-align:right;font-variant-numeric:tabular-nums}
.acp-rank{display:flex;flex-direction:column;gap:8px}
.acp-rank .r{display:grid;grid-template-columns:18px minmax(0,1fr) auto;gap:3px 8px;align-items:center;font-size:12px}
.acp-rank .no{font-size:10.5px;font-weight:700;color:var(--acp-faint);text-align:center;line-height:17px}
.acp-rank .no.top{color:#fff;border-radius:5px;background:linear-gradient(135deg,var(--acp-in),var(--acp-out))}
.acp-rank .nm{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.acp-rank .nm small{color:var(--acp-muted);margin-left:5px}
.acp-rank .val{font-variant-numeric:tabular-nums;color:var(--acp-muted);font-size:11.5px;white-space:nowrap}.acp-rank .val b{color:var(--acp-fg)}
.acp-rank .track{grid-column:2/-1;height:6px;border-radius:4px;background:var(--acp-sub);overflow:hidden}
.acp-rank .track i{display:block;height:100%;border-radius:4px;transform-origin:left;animation:acp-grow .7s cubic-bezier(.2,.8,.2,1) both}
/* error-class breakdown (insights) */
.acp-ecbar{display:flex;height:12px;border-radius:6px;overflow:hidden;background:var(--acp-sub);margin:4px 0 10px}
.acp-ecbar i{display:block;height:100%;min-width:2px;transition:width .5s;min-width:0}
.acp-ecrow{display:grid;grid-template-columns:9px minmax(0,1fr) auto auto;gap:3px 7px;align-items:center;padding:4px 0;border-bottom:1px solid var(--acp-b1)}
.acp-ecrow:last-child{border-bottom:none}
.acp-ecrow .dot{width:9px;height:9px;border-radius:3px;flex:none}
.acp-ecrow .nm{font-weight:600;font-size:12px}.acp-ecrow .nm small{color:var(--acp-muted);font-weight:400;margin-left:5px;font-size:10.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.acp-ecrow .n{font-variant-numeric:tabular-nums;font-weight:650;white-space:nowrap}
.acp-ecrow .p{font-variant-numeric:tabular-nums;color:var(--acp-muted);width:38px;text-align:right;white-space:nowrap}
/* dynamic usage/account probe (insights quota card) */
.acp-quota-refresh{cursor:pointer;border:1px solid var(--acp-b2);background:var(--acp-sub);color:var(--acp-fg);border-radius:6px;padding:3px 9px;font-size:11px;font-weight:600}
.acp-quota-refresh:hover{border-color:var(--acp-brand);color:var(--acp-brand)}
.acp-quota-refresh[disabled]{opacity:.5;cursor:default}
/* model price ranking */
.acp-pr-bar{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-bottom:8px}
.acp-pr-chk{display:inline-flex;align-items:center;gap:4px;font-size:11.5px;color:var(--acp-muted);cursor:pointer}
.acp-pr-sum{display:inline-flex;flex-wrap:wrap;gap:4px}.acp-pr-sum b{margin-left:3px}.acp-rate.tu{color:var(--acp-faint);background:var(--acp-sub)}
.acp-pr-ps{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px}
.acp-pr-p{display:inline-flex;align-items:center;gap:5px;font-size:11px;padding:2px 8px;border-radius:7px;border:1px solid var(--acp-b1);background:var(--acp-sub)}
.acp-pr-p i,.acp-pr-gh i,.acp-pr-row .pv i{width:7px;height:7px;border-radius:50%;display:inline-block;flex:none}
.acp-pr-p small,.acp-pr-gh small{color:var(--acp-faint);font-weight:400}
.acp-pr-p.fail{border-color:color-mix(in srgb,var(--acp-err) 45%,transparent);color:var(--acp-err)}
.acp-pr-p.warn{border-color:color-mix(in srgb,var(--acp-warn) 45%,transparent)}
.acp-pr-p.ok>span{color:#059669}
.acp-pr-list{display:grid;grid-template-columns:repeat(auto-fill,minmax(340px,1fr));gap:10px 14px}
.acp-pr-g{min-width:0}
.acp-pr-gh{display:flex;align-items:center;gap:6px;font-weight:650;font-size:12px;margin:2px 0 4px}
.acp-pr-row{display:grid;grid-template-columns:20px minmax(0,1fr) auto auto auto;align-items:center;gap:8px;padding:4px 2px;border-top:1px solid var(--acp-b1);font-size:12px}
.acp-pr-row.mixed{grid-template-columns:20px minmax(0,1fr) auto auto auto auto}
.acp-pr-row.off{opacity:.55}
.acp-pr-row .n{color:var(--acp-faint);font-variant-numeric:tabular-nums;text-align:right}
.acp-pr-row .nm{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.acp-pr-row .nm small{margin-left:6px;color:var(--acp-faint);font-size:10.5px}
.acp-pr-row .pv{display:inline-flex;align-items:center;gap:4px;color:var(--acp-muted);font-size:11px;white-space:nowrap}
.acp-pr-q{display:inline-flex;gap:5px;align-items:baseline;font-variant-numeric:tabular-nums;white-space:nowrap}.acp-pr-q small{color:var(--acp-faint)}.acp-pr-q.none{color:var(--acp-faint)}.acp-pr-q.bad{color:var(--acp-err)}.acp-pr-q .lim{color:var(--acp-warn)}
.acp-pr-fl{display:inline-flex;gap:4px}
.acp-pr-tag{font-size:10.5px;padding:0 6px;border-radius:5px;line-height:17px;background:var(--acp-sub);color:var(--acp-muted);white-space:nowrap}
.acp-pr-tag.bad,.acp-pr-tag.fail{color:var(--acp-err);background:color-mix(in srgb,var(--acp-err) 12%,transparent)}
.acp-pr-tag.ok{color:#059669;background:color-mix(in srgb,#10b981 15%,transparent)}
.acp-pr-tag.warn{color:#b45309;background:color-mix(in srgb,#f59e0b 17%,transparent)}
.acp-pr-tag.brand{color:var(--acp-in);background:color-mix(in srgb,var(--acp-in) 12%,transparent)}
.acp-pr-more{font:inherit;font-size:11px;border:0;background:transparent;color:var(--acp-in);cursor:pointer;padding:4px 2px}
.acp-pr-none{font-size:11.5px;color:var(--acp-faint);padding:6px 2px;border-top:1px solid var(--acp-b1)}
.acp-pr-new{display:flex;flex-wrap:wrap;gap:6px;align-items:center;font-size:12px;padding:6px 10px;margin-bottom:8px;border-radius:8px;color:#059669;background:color-mix(in srgb,#10b981 10%,var(--acp-card));border:1px solid color-mix(in srgb,#10b981 35%,transparent)}
.acp-pr-new span{padding:0 6px;border-radius:5px;background:color-mix(in srgb,#10b981 15%,transparent)}
.acp-pr-cs{margin-top:6px}
.acp-pr-c{display:flex;align-items:center;gap:8px;font-size:11.5px;padding:3px 0;border-top:1px solid var(--acp-b1)}.acp-pr-c small{color:var(--acp-faint)}.acp-pr-c .ago{margin-left:auto}
.acp-quota-row{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 10px;padding:8px 0;border-bottom:1px solid var(--acp-b1)}
.acp-quota-row:last-child{border-bottom:none}
.acp-quota-row .nm{font-weight:600;font-size:12px;display:flex;align-items:center;gap:6px;min-width:0}
.acp-quota-row .nm i.dot{width:8px;height:8px;border-radius:3px;flex:none}
.acp-quota-row .nm span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.acp-quota-row .det{grid-column:1/-1;font-size:11.5px;color:var(--acp-muted);padding-left:14px;line-height:1.55}
.acp-quota-row .det b{color:var(--acp-fg);font-variant-numeric:tabular-nums}
.acp-quota-row .det .src{color:var(--acp-faint);font-size:10.5px}
.acp-quota-row .ago{font-size:10.5px;color:var(--acp-faint);white-space:nowrap;font-variant-numeric:tabular-nums}
.acp-heat-wrap{display:flex;gap:6px;overflow-x:auto;padding-bottom:2px}
.acp-heat,.acp-heat-days{display:grid;grid-template-rows:repeat(7,12px);gap:3px}
.acp-heat{grid-auto-flow:column;grid-auto-columns:12px}
.acp-heat i{border-radius:3px;background:var(--acp-sub);transition:transform .1s}
.acp-heat i:hover{transform:scale(1.25);outline:1px solid var(--acp-b2)}.acp-heat i.pad{background:transparent;outline:0;transform:none}
.acp-heat-days{font-size:9.5px;color:var(--acp-faint);line-height:12px}
.acp-heat-leg{display:flex;align-items:center;gap:3px;font-size:10px;color:var(--acp-faint);margin-top:8px}.acp-heat-leg i{width:10px;height:10px;border-radius:3px}
.acp-section{display:flex;align-items:center;gap:8px;margin:18px 0 10px;font-size:13px;font-weight:700}.acp-section small{font-weight:400;color:var(--acp-muted);font-size:11.5px}
.acp-provs{display:grid;grid-template-columns:repeat(auto-fill,minmax(310px,1fr));gap:10px;margin-bottom:10px}
.acp-disc-wrap{position:relative;border:1px solid var(--acp-b2);border-radius:14px;padding:12px 14px;margin:18px 0 4px;box-shadow:var(--acp-shadow);background:linear-gradient(118deg,color-mix(in srgb,var(--acp-brand) 8%,transparent),transparent 46%),var(--acp-card)}
.acp-disc-hd{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.acp-disc-hd .ic{width:34px;height:34px;border-radius:11px;display:grid;place-items:center;color:#fff;flex:none;background:linear-gradient(135deg,var(--acp-brand),color-mix(in srgb,var(--acp-brand) 55%,#111));box-shadow:0 6px 14px -6px color-mix(in srgb,var(--acp-brand) 80%,transparent)}
.acp-disc-hd .t{font-size:13.5px;font-weight:700}.acp-disc-hd .s{font-size:11.5px;color:var(--acp-muted);margin-top:1px}
.acp-disc-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:9px;margin-top:12px}
.acp-disc-empty{margin-top:12px;padding:16px;border:1px dashed var(--acp-b2);border-radius:12px;text-align:center;color:var(--acp-muted);font-size:12px}
.acp-tile{position:relative;display:flex;flex-direction:column;gap:7px;min-width:0;padding:11px 12px;border-radius:12px;border:1px solid var(--acp-b2);background:var(--acp-card);transition:border-color .15s,box-shadow .15s,transform .15s}
.acp-tile:hover{border-color:color-mix(in srgb,var(--pc) 50%,var(--acp-b2));box-shadow:0 6px 18px -10px color-mix(in srgb,var(--pc) 60%,transparent);transform:translateY(-1px)}
.acp-tile.on{background:linear-gradient(118deg,color-mix(in srgb,var(--acp-ok) 6%,transparent),transparent 60%),var(--acp-card)}
.acp-tile .nm{font-weight:700;font-size:13px;display:flex;align-items:baseline;gap:6px;min-width:0}.acp-tile .nm>span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.acp-tile .nm>small{flex:none}.acp-tile .nm small{font-weight:500;color:var(--acp-muted);font-size:11px}
.acp-tile .path{font:10.5px/1.4 ui-monospace,SFMono-Regular,Menlo,monospace;color:var(--acp-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.acp-tile .note{font-size:11px;color:var(--acp-muted);line-height:1.45}
.acp-tile .ft{display:flex;justify-content:flex-end;gap:6px;margin-top:auto;padding-top:2px}
.acp-tile.in{animation:acp-tile-in .34s cubic-bezier(.2,.75,.3,1) backwards}
@keyframes acp-tile-in{from{opacity:0;transform:translateY(8px) scale(.985)}}
.acp-skel-tile{pointer-events:none;min-height:118px}
.acp-skel-tile .acp-skel{animation-delay:var(--d,0ms)}
.acp-disc-hd .s .acp-spin{display:inline-block;width:11px;height:11px;border-width:1.5px;vertical-align:-1px;margin-right:6px}
.acp-spin.on-pri{border-color:color-mix(in srgb,#fff 40%,transparent);border-top-color:#fff}
@media (prefers-reduced-motion:reduce){.acp-tile.in{animation:none}.acp-skel-tile .acp-skel{animation:none}}
.acp-av.sm{width:30px;height:30px;font-size:13px;border-radius:9px}
.acp-btn.pri{background:var(--acp-brand);border-color:var(--acp-brand);color:#fff;font-weight:600}.acp-btn.pri:hover:not(:disabled){filter:brightness(1.07)}
.acp-btn.danger{color:var(--acp-err);border-color:color-mix(in srgb,var(--acp-err) 40%,var(--acp-b2))}
.acp-btn.ghost{border-style:dashed;color:var(--acp-muted);align-self:flex-start}
.acp-btn:disabled{opacity:.5;cursor:default}
.acp-modal-box.acp-ed{width:min(760px,100%);max-height:90vh;padding:0;overflow:hidden}
.acp-ed-hd{display:flex;align-items:center;gap:12px;padding:14px 18px;border-bottom:1px solid var(--acp-b1);background:linear-gradient(118deg,color-mix(in srgb,var(--acp-brand) 7%,transparent),transparent 55%)}
.acp-ed-title{font-size:15px;font-weight:700}.acp-ed-sub{font-size:11.5px;color:var(--acp-muted);margin-top:2px}
.acp-x{width:28px;height:28px;border-radius:8px;border:0;background:transparent;color:var(--acp-muted);font-size:20px;line-height:1;cursor:pointer;flex:none}.acp-x:hover{background:var(--acp-sub);color:var(--acp-fg)}.acp-x.sm{width:26px;height:26px;font-size:16px}
.acp-ed-body{flex:1;min-height:0;overflow:auto;padding:14px 18px;display:flex;flex-direction:column;gap:12px}
.acp-ed-sec{border:1px solid var(--acp-b1);border-radius:12px;padding:12px 14px;background:color-mix(in srgb,var(--acp-sub) 45%,var(--acp-card));display:flex;flex-direction:column;gap:10px}
.acp-ed-sec>.t{display:flex;align-items:baseline;gap:8px;font-size:12.5px;font-weight:700;margin:0;padding:0;border:0;background:none;color:inherit;font-family:inherit;text-align:left}
.acp-ed-sec>.t small{font-weight:400;font-size:11px;color:var(--acp-muted)}
.acp-ed-sec.fold>.t{cursor:pointer}.acp-ed-sec.fold:not(.open){padding-top:10px;padding-bottom:10px}.acp-ed-sec .car{width:12px;color:var(--acp-muted)}
.acp-ed-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px 14px}.acp-ed-grid.g4{grid-template-columns:repeat(4,minmax(0,1fr))}
.acp-fld{display:flex;flex-direction:column;gap:5px;min-width:0}.acp-fld.full{grid-column:1/-1}
.acp-fld>label{font-size:11px;font-weight:600;color:var(--acp-muted)}
.acp-fld .hint{font-size:10.5px;color:var(--acp-faint);line-height:1.4}.acp-fld .errt{font-size:10.5px;color:var(--acp-err)}
.acp-ed input{font:inherit;font-size:12.5px;padding:7px 10px;border-radius:9px;border:1px solid var(--acp-b2);background:var(--acp-card);color:inherit;width:100%;min-width:0;box-sizing:border-box;outline:none;transition:border-color .15s,box-shadow .15s}
.acp-ed input.mono{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12px}
.acp-ed input:focus{border-color:var(--acp-brand);box-shadow:0 0 0 3px color-mix(in srgb,var(--acp-brand) 16%,transparent)}
.acp-ed input:disabled{background:var(--acp-sub);color:var(--acp-muted)}
.acp-fld.err input,.acp-env.err input:first-child{border-color:var(--acp-err)}
.acp-sfx{position:relative}.acp-sfx input{padding-right:44px}.acp-sfx span{position:absolute;right:10px;top:50%;transform:translateY(-50%);font-size:11px;color:var(--acp-faint);pointer-events:none}
.acp-seg.full{display:flex;width:100%;box-sizing:border-box}.acp-seg.full button{flex:1}
.acp-perm{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
.acp-perm button{display:flex;flex-direction:column;gap:3px;text-align:left;padding:9px 11px;border-radius:10px;border:1px solid var(--acp-b2);background:var(--acp-card);color:inherit;font:inherit;cursor:pointer;transition:border-color .15s,background .15s}
.acp-perm button b{font-size:12.5px}.acp-perm button small{font-size:10.5px;color:var(--acp-muted);line-height:1.4}
.acp-perm button.on{border-color:var(--acp-brand);background:color-mix(in srgb,var(--acp-brand) 8%,var(--acp-card));box-shadow:inset 0 0 0 1px var(--acp-brand)}.acp-perm button.on b{color:var(--acp-brand)}
.acp-env{display:grid;grid-template-columns:minmax(0,2fr) minmax(0,5fr) auto;gap:8px;align-items:center}
.acp-tgs{display:flex;gap:18px;flex-wrap:wrap}
.acp-tg{display:flex;align-items:center;gap:9px}.acp-tg>div{display:flex;flex-direction:column;cursor:pointer;user-select:none}.acp-tg b{font-size:12px}.acp-tg small{font-size:10.5px;color:var(--acp-muted)}
.acp-probe{border:1px solid var(--acp-b2);border-radius:11px;padding:10px 12px;font-size:11.5px;display:flex;flex-direction:column;gap:7px;background:var(--acp-card)}
.acp-probe.ok{border-color:color-mix(in srgb,var(--acp-ok) 35%,transparent);background:color-mix(in srgb,var(--acp-ok) 6%,var(--acp-card))}.acp-probe.ok>.acp-row>b{color:var(--acp-ok)}
.acp-probe.fail{border-color:color-mix(in srgb,var(--acp-err) 35%,transparent);background:color-mix(in srgb,var(--acp-err) 5%,var(--acp-card))}.acp-probe.fail>b{color:var(--acp-err)}
.acp-probe .msg{color:var(--acp-muted);overflow-wrap:anywhere}
.acp-probe:not(.ok):not(.fail){flex-direction:row;align-items:center;gap:8px;color:var(--acp-muted)}
.acp-mchips{display:flex;flex-wrap:wrap;gap:4px}.acp-mchips span{font:10.5px/18px ui-monospace,SFMono-Regular,Menlo,monospace;padding:0 7px;border-radius:6px;background:var(--acp-card);border:1px solid var(--acp-b1)}.acp-mchips .more{color:var(--acp-muted)}
.acp-spin{width:13px;height:13px;border-radius:50%;border:2px solid var(--acp-b2);border-top-color:var(--acp-brand);animation:acp-rot .8s linear infinite;flex:none}
@keyframes acp-rot{to{transform:rotate(360deg)}}
.acp-yaml{margin:0;font:11px/1.6 ui-monospace,SFMono-Regular,Menlo,monospace;background:var(--acp-card);border:1px solid var(--acp-b1);border-radius:9px;padding:10px 12px;white-space:pre;overflow:auto;max-height:240px}
.acp-ed-ft{display:flex;align-items:center;gap:8px;padding:12px 18px;border-top:1px solid var(--acp-b1);background:var(--acp-card)}.acp-ed-ft .hint{font-size:11px;color:var(--acp-muted)}
.acp-toast{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:100;padding:8px 14px;border-radius:999px;font-size:12px;color:#fff;background:color-mix(in srgb,var(--acp-ok) 85%,#000);box-shadow:var(--acp-shadow)}
@media (max-width:640px){.acp-ed-grid,.acp-ed-grid.g4{grid-template-columns:repeat(2,minmax(0,1fr))}.acp-perm{grid-template-columns:1fr}}
.acp-prov{position:relative;min-width:0;border:1px solid var(--acp-b2);border-top:3px solid var(--pc);border-radius:12px;padding:12px 14px;box-shadow:var(--acp-shadow);background:linear-gradient(118deg,color-mix(in srgb,var(--pc) 9%,transparent),transparent 52%),var(--acp-card)}
.acp-prov.open{grid-column:1/-1}.acp-prov.off{opacity:.62;filter:grayscale(.55)}
.acp-av{width:32px;height:32px;border-radius:10px;display:grid;place-items:center;font-weight:700;color:#fff;font-size:14px;flex:none;background:linear-gradient(135deg,var(--pc),color-mix(in srgb,var(--pc) 60%,#111));box-shadow:0 4px 10px -4px color-mix(in srgb,var(--pc) 70%,transparent)}
.acp-pname{font-weight:700;font-size:13.5px;line-height:1.25;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.acp-chips{display:flex;gap:4px;flex-wrap:wrap;margin-top:3px}
.acp-chip{display:inline-flex;align-items:center;gap:4px;font-size:10.5px;line-height:16px;padding:0 7px;border-radius:999px;border:1px solid var(--acp-b2);color:var(--acp-muted);white-space:nowrap;background:var(--acp-card)}
.acp-chip.mono,.acp-mono{font-family:var(--dsw-font-mono,ui-monospace,Menlo,monospace)}.acp-mono{font-size:11px}
.acp-chip.ok{color:var(--acp-ok);border-color:color-mix(in srgb,var(--acp-ok) 35%,transparent);background:color-mix(in srgb,var(--acp-ok) 9%,var(--acp-card))}
.acp-chip.warn{color:var(--acp-warn);border-color:color-mix(in srgb,var(--acp-warn) 35%,transparent);background:color-mix(in srgb,var(--acp-warn) 9%,var(--acp-card))}
.acp-chip.fail{color:var(--acp-err);border-color:color-mix(in srgb,var(--acp-err) 35%,transparent);background:color-mix(in srgb,var(--acp-err) 8%,var(--acp-card))}
.acp-chip.brand{color:var(--acp-brand);border-color:color-mix(in srgb,var(--acp-brand) 35%,transparent);background:color-mix(in srgb,var(--acp-brand) 8%,var(--acp-card))}
.acp-chip.ok:before,.acp-chip.warn:before,.acp-chip.fail:before,.acp-chip.brand:before{content:"";width:6px;height:6px;border-radius:50%;background:currentColor}
.acp-switch{position:relative;width:32px;height:18px;border-radius:9px;border:0;background:var(--acp-b2);cursor:pointer;flex:none;padding:0;transition:background .15s}
.acp-switch[aria-checked="true"]{background:var(--pc,var(--acp-brand))}
.acp-switch::after{content:"";position:absolute;top:2px;left:2px;width:14px;height:14px;border-radius:50%;background:#fff;box-shadow:0 1px 2px rgba(0,0,0,.25);transition:left .15s}
.acp-switch[aria-checked="true"]::after{left:16px}.acp-switch:disabled{opacity:.5;cursor:default}
.acp-mini{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin:12px 0 8px}
.acp-mini>div{background:color-mix(in srgb,var(--acp-sub) 85%,transparent);border-radius:9px;padding:6px 9px;min-width:0}
.acp-mini .l{font-size:10.5px;color:var(--acp-muted)}.acp-mini .v{font-size:15px;font-weight:700;font-variant-numeric:tabular-nums;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
@container (max-width:520px){.acp-mini{grid-template-columns:repeat(2,minmax(0,1fr))}}
.acp-meterline{display:flex;justify-content:space-between;font-size:11px;color:var(--acp-muted);margin:8px 0 3px}
.acp-meter{height:6px;border-radius:4px;background:var(--acp-sub);overflow:hidden}
.acp-meter i{display:block;height:100%;border-radius:4px;background:var(--pc);transform-origin:left;animation:acp-grow .7s ease both}
.acp-info{display:flex;flex-wrap:wrap;gap:4px 14px;font-size:11.5px;color:var(--acp-muted);margin-top:10px}.acp-info b{color:var(--acp-fg);font-weight:600}
.acp-det{margin-top:8px;font-size:11.5px}.acp-det summary{cursor:pointer;color:var(--acp-muted);user-select:none}
.acp-dl{display:grid;grid-template-columns:auto minmax(0,1fr);gap:4px 12px;margin:6px 0 0;padding:8px 10px;border-radius:9px;background:var(--acp-sub)}
.acp-dl dt{color:var(--acp-muted);white-space:nowrap}.acp-dl dd{margin:0;overflow-wrap:anywhere}
.acp-tools{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-top:10px}
.acp-input{font:inherit;font-size:12px;padding:4px 9px;border-radius:8px;border:1px solid var(--acp-b2);background:var(--acp-card);color:inherit;min-width:160px}
.acp-scroll{overflow-x:auto;max-width:100%}
.acp-table{width:100%;border-collapse:separate;border-spacing:0;font-size:12px;font-variant-numeric:tabular-nums}
.acp-table th{text-align:left;font-weight:600;font-size:11px;color:var(--acp-muted);padding:6px 8px;border-bottom:1px solid var(--acp-b2);white-space:nowrap}
.acp-table td{padding:6px 8px;border-bottom:1px solid var(--acp-b1);white-space:nowrap}
.acp-table tbody tr:last-child td{border-bottom:0}.acp-table tbody tr:hover td{background:var(--acp-sub)}
.acp-table .num{text-align:right}.acp-table tr.dis td{color:var(--acp-faint)}.acp-table tr.dis td.name{text-decoration:line-through}
.acp-pv{display:inline-flex;align-items:center;gap:6px}.acp-pv i{width:8px;height:8px;border-radius:3px;flex:none}.acp-pv small{color:var(--acp-muted);font-size:11px}
.acp-cb{display:inline-flex;align-items:center;gap:6px;justify-content:flex-end;min-width:90px}
.acp-cb span{display:inline-block;height:5px;border-radius:3px;background:linear-gradient(90deg,var(--acp-in),var(--acp-out));min-width:2px}
.acp-rate{display:inline-block;font-size:10.5px;padding:0 6px;border-radius:5px;font-variant-numeric:tabular-nums;font-weight:650;line-height:17px}
.acp-rate.t0{color:#059669;background:color-mix(in srgb,#10b981 15%,transparent)}.acp-rate.t1{color:#0e7490;background:color-mix(in srgb,#06b6d4 15%,transparent)}
.acp-rate.t2{color:#b45309;background:color-mix(in srgb,#f59e0b 17%,transparent)}.acp-rate.t3{color:#be123c;background:color-mix(in srgb,#f43f5e 15%,transparent)}
.acp-empty{display:flex;flex-direction:column;align-items:center;gap:6px;padding:26px 0;color:var(--acp-muted);font-size:12px}.acp-empty svg{opacity:.45}
.acp-note{font-size:11px;color:var(--acp-muted);margin-top:8px}
.acp-foot{font-size:11px;color:var(--acp-faint);margin-top:14px;text-align:center;overflow-wrap:anywhere}
.acp-skel{border-radius:12px;background:linear-gradient(90deg,var(--acp-sub),color-mix(in srgb,var(--acp-sub) 40%,var(--acp-card)),var(--acp-sub));background-size:200% 100%;animation:acp-shimmer 1.3s linear infinite}
/* in-progress row → expandable per-session statistics */
.acp-table tbody tr.click{cursor:pointer}
.acp-table tbody tr.click:hover td{background:var(--acp-sub)}
.acp-table tbody tr.sel td{background:color-mix(in srgb,var(--acp-in) 8%,var(--acp-card))}
.acp-table tbody tr.sel td:first-child{box-shadow:inset 3px 0 var(--acp-in)}
.acp-go{text-align:right;white-space:nowrap}
.acp-go button{font:inherit;font-size:11px;color:var(--acp-faint);background:transparent;border:0;cursor:pointer;padding:2px 4px;border-radius:6px;white-space:nowrap}
.acp-go button:hover,.acp-table tbody tr.sel .acp-go button{color:var(--acp-brand)}
.acp-sd{border-top:1px dashed var(--acp-b2);margin-top:12px;padding-top:12px}
.acp-sd-hd{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:2px}
.acp-sd-tag{display:inline-flex;align-items:center;gap:6px;font-size:12px;font-weight:700;padding:3px 10px;border-radius:999px;color:var(--acp-warn);background:color-mix(in srgb,var(--acp-warn) 10%,var(--acp-card));border:1px solid color-mix(in srgb,var(--acp-warn) 28%,transparent)}
.acp-sd-tag i{width:7px;height:7px;border-radius:50%;background:currentColor;animation:acp-pulse 1.4s ease-in-out infinite}
.acp-sd-hd .sp{flex:1}
.acp-sd-info{display:flex;flex-wrap:wrap;gap:4px 14px;font-size:11.5px;color:var(--acp-muted);margin:6px 0 10px}
.acp-sd-info b{color:var(--acp-fg);font-weight:600}
.acp-sd-k{display:grid;grid-template-columns:repeat(auto-fit,minmax(92px,1fr));gap:6px;margin-bottom:10px}
.acp-sd-k>div{background:color-mix(in srgb,var(--acp-sub) 85%,transparent);border-radius:9px;padding:6px 9px;min-width:0}
.acp-sd-k .l{font-size:10.5px;color:var(--acp-muted)}
.acp-sd-k .v{font-size:15px;font-weight:700;font-variant-numeric:tabular-nums;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.acp-sd-sub{font-size:11px;font-weight:650;color:var(--acp-muted);margin:12px 0 6px}
.acp-sd-mm{display:flex;flex-wrap:wrap;gap:6px}
.acp-sd-mm>span{font-size:11px;color:var(--acp-muted);background:var(--acp-sub);border-radius:7px;padding:2px 8px}
.acp-sd-mm b{color:var(--acp-fg);font-variant-numeric:tabular-nums}
.acp-sd-note{font-size:10.5px;color:var(--acp-faint);margin-top:10px;line-height:1.5}
.acp-seg.mini{padding:1px;gap:1px}
.acp-seg.mini button{padding:1px 8px;font-size:10.5px;border-radius:6px}
/* latency distribution */
.acp-lat-k{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin-bottom:10px}
.acp-lat-k>div{background:var(--acp-sub);border-radius:8px;padding:6px 8px;min-width:0}
.acp-lat-k .l{font-size:10.5px;color:var(--acp-muted)}
.acp-lat-k .v{font-size:14px;font-weight:700;font-variant-numeric:tabular-nums;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.acp-lat-track{position:relative;height:10px;border-radius:5px;background:var(--acp-sub);margin:2px 0 6px}
.acp-lat-track i{display:block;height:100%;border-radius:5px;background:linear-gradient(90deg,color-mix(in srgb,var(--acp-time) 45%,#fff),var(--acp-time))}
.acp-lat-track u{position:absolute;top:-3px;width:2px;height:16px;border-radius:2px;background:var(--acp-fg);opacity:.55}
.acp-lat-track u.p90{background:var(--acp-err);opacity:.9}
.acp-ll{font-size:10.5px;color:var(--acp-faint);display:flex;justify-content:space-between;margin-bottom:8px}
.acp-mini-list{display:flex;flex-direction:column;gap:6px}
.acp-mini-list .r{display:flex;align-items:center;gap:6px;font-size:11.5px;color:var(--acp-muted);min-width:0}
.acp-mini-list .r .nm{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.acp-mini-list .r b{color:var(--acp-fg);font-weight:650;margin-left:auto;font-variant-numeric:tabular-nums;white-space:nowrap}
.acp-mini-list .r .bar{width:44px;height:5px;border-radius:3px;background:var(--acp-sub);overflow:hidden;flex:none}
.acp-mini-list .r .bar i{display:block;height:100%;border-radius:3px;background:var(--acp-time)}
.acp-sub-h{font-size:10.5px;font-weight:650;color:var(--acp-muted);margin:10px 0 5px}
/* cache */
.acp-big{display:flex;align-items:baseline;gap:6px;margin:2px 0}
.acp-big .v{font-size:26px;font-weight:750;font-variant-numeric:tabular-nums;line-height:1.2}
.acp-big .u{font-size:12px;color:var(--acp-muted)}
.acp-kv2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;margin:10px 0 2px}
.acp-kv2>div{background:var(--acp-sub);border-radius:8px;padding:6px 9px;min-width:0}
.acp-kv2 .l{font-size:10.5px;color:var(--acp-muted)}
.acp-kv2 .v{font-size:14px;font-weight:700;font-variant-numeric:tabular-nums;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
/* credit */
.acp-cr{display:flex;flex-direction:column;gap:7px}
.acp-cr .row{display:grid;grid-template-columns:14px minmax(0,1fr) auto;gap:2px 7px;align-items:center;font-size:11.5px}
.acp-cr .no{font-size:10px;color:var(--acp-faint);text-align:center}
.acp-cr .nm{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.acp-cr .nm small{color:var(--acp-muted);margin-left:4px}
.acp-cr .val{font-variant-numeric:tabular-nums;font-weight:650;white-space:nowrap}
.acp-cr .track{grid-column:2/-1;height:5px;border-radius:3px;background:var(--acp-sub);overflow:hidden}
.acp-cr .track i{display:block;height:100%;border-radius:3px}
/* data quality */
.acp-quality{display:flex;align-items:center;gap:9px;flex-wrap:wrap;border:1px solid var(--acp-b2);border-radius:10px;padding:7px 11px;margin:-2px 0 8px;background:var(--acp-card);font-size:11px;color:var(--acp-muted)}
.acp-quality b{color:var(--acp-fg)}
.acp-quality .bar{flex:1 1 120px;min-width:70px;height:6px;border-radius:4px;background:var(--acp-sub);overflow:hidden}
.acp-quality .bar i{display:block;height:100%;background:linear-gradient(90deg,color-mix(in srgb,var(--acp-warn) 50%,#fff),var(--acp-warn))}
.acp-quality .chip{font-size:10.5px;background:var(--acp-sub);border-radius:6px;padding:1px 7px}
/* errors drill-down */
.acp-rank .r.click{cursor:pointer;border-radius:7px;padding:2px 4px;margin:-2px -4px}
.acp-rank .r.click:hover{background:var(--acp-sub)}
.acp-rank .r.sel{background:color-mix(in srgb,var(--acp-err) 7%,var(--acp-card))}
.acp-errd{margin:2px 0 6px;padding:7px 9px;border-radius:8px;background:var(--acp-sub);font-size:11px;color:var(--acp-muted);display:grid;grid-template-columns:auto minmax(0,1fr);gap:3px 10px}
.acp-errd dt{color:var(--acp-muted);white-space:nowrap}
.acp-errd dd{margin:0;overflow-wrap:anywhere;color:var(--acp-fg)}
/* session pool */
.acp-pool{margin:8px 0 2px}
.acp-pool-hd{display:flex;justify-content:space-between;font-size:10.5px;color:var(--acp-muted);margin-bottom:4px}
.acp-pool-segs{display:flex;gap:3px}
.acp-pool-segs i{flex:1;height:7px;border-radius:3px;background:var(--acp-sub)}
.acp-pool-segs i.warm{background:color-mix(in srgb,var(--acp-ok) 65%,#fff)}
.acp-pool-segs i.live{background:var(--acp-warn)}
/* in-flight timeout meter */
.acp-tm{display:flex;align-items:center;gap:6px;min-width:78px}
.acp-tm .bar{flex:1;height:5px;border-radius:3px;background:var(--acp-sub);overflow:hidden;min-width:34px}
.acp-tm .bar i{display:block;height:100%;border-radius:3px;background:var(--acp-in)}
.acp-tm.near .bar i{background:var(--acp-warn)}
.acp-tm.over .bar i{background:var(--acp-err)}
.acp-tm span{font-size:10.5px;color:var(--acp-muted);font-variant-numeric:tabular-nums;white-space:nowrap}
.acp-tm.near span,.acp-tm.over span{color:var(--acp-warn)}
@keyframes acp-bar{from{transform:scaleY(0)}}@keyframes acp-grow{from{transform:scaleX(0)}}@keyframes acp-donut{from{stroke-dasharray:0 100}}
@keyframes acp-pulse{0%,100%{opacity:1}50%{opacity:.3}}@keyframes acp-shimmer{from{background-position:200% 0}to{background-position:-200% 0}}
@media (prefers-reduced-motion:reduce){.acp *{animation:none!important;transition:none!important}}
/* interactions: filter bar, compare strip, drill-down, table toolbar, report modal, fold, compact */
.acp-fold{font:inherit;border:0;background:transparent;color:var(--acp-faint);cursor:pointer;padding:0 2px;font-size:11px;line-height:1;flex:none}
.acp-fold:hover{color:var(--acp-fg)}
.acp-filterbar{display:flex;align-items:center;gap:6px;flex-wrap:wrap;border:1px solid color-mix(in srgb,var(--acp-brand) 35%,transparent);background:color-mix(in srgb,var(--acp-brand) 6%,var(--acp-card));border-radius:10px;padding:6px 10px;margin-bottom:10px;font-size:11.5px}
.acp-filterbar .chip{display:inline-flex;align-items:center;gap:4px;background:var(--acp-card);border:1px solid var(--acp-b2);border-radius:999px;padding:1px 8px;font-weight:600}
.acp-filterbar.warn{border-color:color-mix(in srgb,var(--acp-warn) 45%,transparent);background:color-mix(in srgb,var(--acp-warn) 7%,var(--acp-card))}
.acp-cmp{display:flex;align-items:center;gap:12px;flex-wrap:wrap;border:1px solid var(--acp-b1);background:var(--acp-sub);border-radius:10px;padding:6px 10px;margin-bottom:10px;font-size:11.5px;color:var(--acp-muted)}
.acp-cmp b{font-variant-numeric:tabular-nums;color:var(--acp-fg)}
.acp-cmp b.up{color:var(--acp-ok)}.acp-cmp b.dn{color:var(--acp-err)}
.acp-date{font:inherit;font-size:11.5px;padding:3px 6px;border-radius:7px;border:1px solid var(--acp-b2);background:var(--acp-card);color:inherit}
.acp-link{font:inherit;border:0;background:transparent;color:var(--acp-brand);cursor:pointer;padding:0;text-decoration:underline dotted;text-align:left}
.acp-tbar{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:8px}
.acp-tbar select,.acp-tbar input{font:inherit;font-size:11.5px;padding:3px 8px;border-radius:7px;border:1px solid var(--acp-b2);background:var(--acp-card);color:inherit}
.acp-table th.sort{cursor:pointer;user-select:none}
.acp-table th.sort:hover{color:var(--acp-brand)}
.acp-rank.pick .r.sel{outline:1px solid color-mix(in srgb,var(--acp-brand) 55%,transparent);background:color-mix(in srgb,var(--acp-brand) 6%,transparent)}
.acp-donut .click{cursor:pointer}
.acp-drill{border-top:1px dashed var(--acp-b2);margin-top:10px;padding-top:2px}
/* session × model distribution */
.acp-smx .lbl{fill:var(--acp-fg);cursor:pointer}
.acp-smx .lbl:hover{fill:var(--acp-brand)}
.acp-smx .lbl.on{fill:var(--acp-brand);font-weight:700}
.acp-smx .val{fill:var(--acp-muted)}
.acp-smx .ax{fill:var(--acp-faint)}
.acp-matrix th.m{text-align:right;cursor:pointer;user-select:none}
.acp-matrix th.m:hover{color:var(--acp-brand)}
.acp-matrix td.heat{text-align:right}
.acp-matrix td.none{text-align:right;color:var(--acp-faint)}
.acp-matrix td.sum{text-align:right;font-weight:650}
.acp-matrix tr.sel td:first-child{box-shadow:inset 3px 0 var(--acp-brand)}
.acp-modal{position:fixed;inset:0;background:rgba(15,23,42,.45);display:flex;align-items:center;justify-content:center;z-index:99;padding:20px}
.acp-modal-box{background:var(--acp-card);border-radius:14px;border:1px solid var(--acp-b2);box-shadow:var(--acp-shadow);width:min(680px,100%);max-height:86vh;display:flex;flex-direction:column;padding:14px 16px}
.acp-modal-box textarea{flex:1;min-height:300px;font:11.5px/1.6 ui-monospace,SFMono-Regular,Menlo,monospace;border:1px solid var(--acp-b2);border-radius:8px;padding:10px;background:var(--acp-sub);color:inherit;resize:vertical}
.acp-sdseg{cursor:pointer;transition:opacity .15s}
.acp-sdseg:hover{opacity:.82}
.acp-sdlab{cursor:pointer}
.acp-sdlab:hover{fill:var(--acp-in)}
.acp-mx td.cell{cursor:pointer;border-radius:4px}
.acp-mx td.cell:hover{outline:1px solid var(--acp-b2)}
.acp-mx td.cell.sel{outline:1.5px solid var(--acp-in)}
.acp-mx th .dot{display:inline-block;width:7px;height:7px;border-radius:2px;margin-right:4px;vertical-align:middle}
.acp-mx td{white-space:nowrap}
.acp-page{padding:18px 22px 48px}
.acp-pagehead{display:flex;flex-direction:column;gap:2px;margin:0 0 14px}
.acp-pagehead h1{font-size:18px;font-weight:750;margin:0;line-height:1.3}
.acp-ph-row{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.acp-ver-wrap{position:relative;display:inline-flex;align-items:center;gap:8px;flex-wrap:wrap}
.acp-ver{display:inline-flex;align-items:center;gap:5px;font:inherit;font-size:11.5px;font-weight:600;font-variant-numeric:tabular-nums;padding:2px 9px;border-radius:999px;border:1px solid var(--acp-b2);background:var(--acp-card);color:var(--acp-muted);cursor:pointer}
.acp-ver:hover{color:var(--acp-in);border-color:color-mix(in srgb,var(--acp-in) 40%,transparent)}
.acp-ver .spin{width:9px;height:9px;border-radius:50%;border:1.5px solid currentColor;border-top-color:transparent;animation:acp-upd-spin .8s linear infinite}
.acp-ver-ok{font-size:11px;color:var(--acp-ok)}
.acp-ver-err{font:inherit;font-size:11px;color:var(--acp-muted);background:none;border:0;padding:0;cursor:pointer;text-decoration:underline dotted}
.acp-upd{position:relative;isolation:isolate;display:inline-flex;align-items:center;gap:7px;font:inherit;font-size:12px;font-weight:700;padding:4px 12px 4px 10px;border-radius:999px;border:0;color:#fff;cursor:pointer;overflow:visible;background:linear-gradient(110deg,var(--acp-in),var(--acp-out),var(--acp-in));background-size:220% 100%;box-shadow:0 2px 10px color-mix(in srgb,var(--acp-in) 40%,transparent);animation:acp-upd-flow 3.2s linear infinite,acp-upd-bob 2.4s ease-in-out infinite}
.acp-upd:hover{filter:brightness(1.08)}
.acp-upd .ring{position:absolute;inset:-3px;border-radius:inherit;border:2px solid color-mix(in srgb,var(--acp-in) 60%,transparent);z-index:-1;animation:acp-upd-ring 1.8s ease-out infinite}
.acp-upd .dot{width:7px;height:7px;border-radius:50%;background:#fff;animation:acp-upd-dot 1.4s ease-in-out infinite}
.acp-upd .arr{display:inline-block;animation:acp-upd-arr 1.2s ease-in-out infinite}
.acp-upd.dev{background:linear-gradient(110deg,var(--acp-warn),color-mix(in srgb,var(--acp-warn) 60%,var(--acp-out)),var(--acp-warn));background-size:220% 100%}
.acp-ver-wrap.small .acp-upd{font-size:11px;padding:2px 9px 2px 8px}
.acp-upd-help{flex-basis:100%;font-size:11.5px;line-height:1.5;padding:6px 10px;border-radius:8px;border:1px solid color-mix(in srgb,var(--acp-in) 35%,transparent);background:color-mix(in srgb,var(--acp-in) 7%,var(--acp-card))}
.acp-upd-help .acp-link{margin-left:6px}
.acp-upd-help .ttl,.acp-upgraded .ttl{font-weight:700;margin-bottom:3px}
.acp-upd-acts{display:inline-flex;align-items:center;gap:2px}
.acp-upd-acts button{font:inherit;font-size:11px;color:var(--acp-muted);background:none;border:0;padding:2px 6px;border-radius:6px;cursor:pointer}
.acp-upd-acts button:hover{color:var(--acp-in);background:color-mix(in srgb,var(--acp-in) 8%,transparent)}
.acp-upd-quiet{font:inherit;font-size:11px;font-weight:600;padding:2px 9px;border-radius:999px;cursor:pointer;color:var(--acp-in);background:color-mix(in srgb,var(--acp-in) 8%,var(--acp-card));border:1px solid color-mix(in srgb,var(--acp-in) 35%,transparent)}
.acp-upd-sync{display:inline-flex;align-items:center;gap:5px;font-size:11px;font-weight:600;padding:2px 9px;border-radius:999px;color:var(--acp-muted);border:1px dashed var(--acp-b2);background:var(--acp-card);cursor:help}
.acp-upd-sync .spin{width:9px;height:9px;border-radius:50%;border:1.5px solid currentColor;border-top-color:transparent;animation:acp-upd-spin 1.2s linear infinite}
.acp-upd-fail{flex-basis:100%;font-size:11.5px;line-height:1.5;padding:7px 10px;border-radius:8px;border:1px solid color-mix(in srgb,var(--acp-warn) 45%,transparent);background:color-mix(in srgb,var(--acp-warn) 7%,var(--acp-card))}
.acp-upd-fail .ttl{font-weight:700;margin-bottom:3px;color:var(--acp-warn)}
.acp-upd-fail .acp-link{margin-right:10px}
@media (prefers-reduced-motion:reduce){.acp-upd .ring{display:none}.acp-upd{box-shadow:none}}
.acp-upd-quiet{display:inline-flex;align-items:center;gap:5px;animation:acp-upd-bob 2.8s ease-in-out infinite}
.acp-upd-quiet .dot{width:6px;height:6px;border-radius:50%;background:currentColor;animation:acp-upd-qdot 1.6s ease-in-out infinite}
@keyframes acp-upd-qdot{0%,100%{box-shadow:0 0 0 0 color-mix(in srgb,var(--acp-in) 55%,transparent)}50%{box-shadow:0 0 0 4px transparent}}
.acp-notes{margin:2px 0 4px;padding-left:18px}
.acp-notes li{margin:1px 0}
.acp-notes.none{padding-left:0;color:var(--acp-muted)}
.acp-upgraded{flex-basis:100%;font-size:11.5px;line-height:1.5;padding:7px 10px;border-radius:8px;border:1px solid color-mix(in srgb,var(--acp-ok) 40%,transparent);background:color-mix(in srgb,var(--acp-ok) 8%,var(--acp-card));animation:acp-upd-in .35s ease-out}
@keyframes acp-upd-in{from{opacity:0;transform:translateY(-4px)}to{opacity:1;transform:none}}
@keyframes acp-upd-flow{to{background-position:-220% 0}}
@keyframes acp-upd-bob{0%,100%{transform:translateY(0)}50%{transform:translateY(-2px)}}
@keyframes acp-upd-ring{0%{opacity:.9;transform:scale(1)}100%{opacity:0;transform:scale(1.35,1.6)}}
@keyframes acp-upd-dot{0%,100%{box-shadow:0 0 0 0 rgba(255,255,255,.75)}50%{box-shadow:0 0 0 4px rgba(255,255,255,0)}}
@keyframes acp-upd-arr{0%,100%{transform:translateX(0)}50%{transform:translateX(3px)}}
@keyframes acp-upd-spin{to{transform:rotate(360deg)}}
.acp-pagehead .sub{font-size:12px;color:var(--acp-muted)}
.acp-entries{display:flex;align-items:center;gap:14px;flex-wrap:wrap;margin:0 0 10px;font-size:11.5px;color:var(--acp-muted)}
.acp-entries label{display:inline-flex;align-items:center;gap:5px;cursor:pointer;user-select:none}
.acp-entries input{accent-color:var(--acp-brand);margin:0}
.acp-modal-box.acp-sessionbox{width:min(1040px,100%);max-height:90vh;height:90vh}
.acp-sessionbox .acp{height:auto;flex:1;min-height:0;overflow:auto;padding:10px 12px 24px}
.acp.compact{padding:8px 10px 30px;font-size:12px}
.acp.compact .acp-card{padding:8px 10px;border-radius:9px}
.acp.compact .acp-kpi{padding:7px 9px 6px 11px}
.acp.compact .acp-kpi .v{font-size:17px}
.acp.compact .acp-grid,.acp.compact .acp-kpis{gap:6px;margin-bottom:6px}
.acp.compact .acp-hero{padding:10px 12px 8px;margin-bottom:8px}
.acp.compact .acp-big .v{font-size:20px}
`

    // ── formatting ──
    const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : 0)
    const n0 = (v) => num(v).toLocaleString('zh-CN')
    const compact = (v) => { v = num(v); if (v >= 1e8) return `${(v / 1e8).toFixed(2)}亿`; if (v >= 1e4) return `${(v / 1e4).toFixed(v >= 1e6 ? 0 : 1)}万`; return String(Math.round(v)) }
    const dur = (ms) => { ms = num(ms); if (ms <= 0) return '-'; if (ms < 1000) return `${Math.round(ms)}ms`; if (ms < 60_000) return `${(ms / 1000).toFixed(1)}s`; if (ms < 3_600_000) return `${Math.floor(ms / 60_000)}分${Math.round(ms / 1000) % 60}秒`; return `${(ms / 3_600_000).toFixed(1)}小时` }
    const pad = (x) => String(x).padStart(2, '0')
    const fmtTime = (t) => { if (!t) return '-'; const d = new Date(t); return `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}` }
    const ago = (t) => { if (!t) return '从未'; const s = Math.max(0, (Date.now() - t) / 1000); if (s < 60) return `${Math.round(s)} 秒前`; if (s < 3600) return `${Math.round(s / 60)} 分钟前`; if (s < 86400) return `${Math.round(s / 3600)} 小时前`; return `${Math.round(s / 86400)} 天前` }
    const pctN = (a, b) => (b > 0 ? Math.round((a / b) * 100) : 0)
    const pct = (a, b) => (b > 0 ? `${pctN(a, b)}%` : '-')
    const rateNum = (r) => (typeof r === 'string' ? Number.parseFloat(r) : Number.NaN)
    const rateMul = (r) => { const n = rateNum(r); return Number.isFinite(n) && n >= 0 ? n : 1 }
    const rateTier = (r) => { const n = rateNum(r); if (!Number.isFinite(n)) return ''; return n === 0 ? 't0' : n < 0.3 ? 't1' : n < 1 ? 't2' : 't3' }
    const tokOf = (x) => num(x?.inputTokens) + num(x?.outputTokens)
    const short = (name) => String(name ?? '').replace(/\s*[（(]外部 CLI · external CLI[)）]\s*$/, '')
    const sess = (s) => (s ? String(s).replace(/^session-/, '').slice(0, 8) : '-')
    /** Project folder name of a working directory — the recognizable part of a session. */
    const projectOf = (cwd) => { const c = String(cwd ?? '').replace(/\/+$/, ''); return c ? (c.slice(c.lastIndexOf('/') + 1) || c) : '' }
    /** Display-name fallback when no catalog lookup is wired (standalone renders). */
    const rawModelOf = (pid, id) => id ?? 'default'
    const PERM = { allow: '全部放行', read: '只读放行', reject: '拒绝授权' }
    const STATUS = { ok: ['ok', '正常'], warn: ['warn', '有失败'], fail: ['fail', '异常'], loading: ['brand', '读取中'], off: ['', '已停用'] }

    // ── console preferences (localStorage, survive refresh) ──
    const LS_KEY = 'dsh-llm-acp.console.v1'
    const loadPrefs = () => { try { return (typeof localStorage !== 'undefined' && JSON.parse(localStorage.getItem(LS_KEY))) || {} } catch { return {} } }
    function createStore(initial) {
      let value = initial
      const subs = new Set()
      return {
        get: () => value,
        set: (next) => { value = next; for (const f of [...subs]) { try { f() } catch {} } },
        subscribe: (f) => { subs.add(f); return () => { subs.delete(f) } },
      }
    }
    /** Re-render on store changes using only useState/useEffect. */
    function useStore(store) {
      const [, force] = useState(0)
      useEffect(() => store.subscribe(() => force((x) => x + 1)), [store])
      return store.get()
    }
    // Entry switches (insights page / slash command) live in the same localStorage prefs; the
    // store lets apply()'s gates follow toggles without a reload.
    const DEFAULT_ENTRIES = { page: true, slash: true, pickerColor: true, railPicker: true }
    const mergeEntries = (e) => ({ ...DEFAULT_ENTRIES, ...(e || {}) })
    const entryStore = createStore(mergeEntries(loadPrefs().entries))
    const savePrefs = (p) => {
      try {
        if (typeof localStorage === 'undefined') return
        const next = { ...loadPrefs(), ...p }
        localStorage.setItem(LS_KEY, JSON.stringify(next))
        entryStore.set(mergeEntries(next.entries))
      } catch { /* storage unavailable */ }
    }
    const dateStr = (t) => { const d = new Date(num(t)); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` }

    async function getJson(path) {
      const r = await fetch(path, { credentials: 'same-origin' })
      const j = await r.json().catch(() => ({}))
      if (!r.ok || j.ok === false) throw new Error(j.error || `HTTP ${r.status}`)
      return j
    }
    async function post(path, body) {
      const r = await fetch(path, { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
      const j = await r.json().catch(() => ({}))
      if (!r.ok || j.ok === false) throw new Error(j.error || `HTTP ${r.status}`)
      return j
    }

    // ── visual primitives ──
    function Spark({ values, color }) {
      const v = values.length ? values : [0]
      const max = Math.max(1, ...v.map(num))
      const n = v.length
      const pts = v.map((y, i) => [n === 1 ? 50 : (i / (n - 1)) * 100, 25 - (num(y) / max) * 22])
      const line = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(2)},${p[1].toFixed(2)}`).join(' ')
      const area = `${line} L${pts[n - 1][0].toFixed(2)},27 L${pts[0][0].toFixed(2)},27 Z`
      return h('svg', { viewBox: '0 0 100 27', preserveAspectRatio: 'none', width: '100%', height: 26, style: { display: 'block', overflow: 'visible' }, 'aria-hidden': true },
        h('path', { d: area, fill: color, fillOpacity: 0.13 }),
        h('path', { d: line, fill: 'none', stroke: color, strokeWidth: 1.7, vectorEffect: 'non-scaling-stroke', strokeLinejoin: 'round', strokeLinecap: 'round' }))
    }
    function Ring({ value, color, label, size = 46 }) {
      const p = Math.max(0, Math.min(100, num(value)))
      return h('svg', { viewBox: '0 0 42 42', width: size, height: size, className: 'ring', 'aria-hidden': true },
        h('circle', { cx: 21, cy: 21, r: 15.915, fill: 'none', strokeWidth: 5, style: { stroke: 'var(--acp-sub)' } }),
        p > 0 ? h('circle', { cx: 21, cy: 21, r: 15.915, fill: 'none', stroke: color, strokeWidth: 5, pathLength: 100, strokeDasharray: `${p} ${100 - p}`, strokeDashoffset: 25, strokeLinecap: 'round', className: 'acp-arc' }) : null,
        h('text', { x: 21, y: 24, textAnchor: 'middle', fontSize: 9, fontWeight: 700, style: { fill: 'var(--acp-fg)' } }, label))
    }
    function Kpi({ label, value, unit, sub, color, children, ring }) {
      return h('div', { className: 'acp-kpi', style: { '--k': color } },
        h('div', { className: 'l' }, label),
        h('div', { className: 'v' }, value, unit ? h('small', null, unit) : null),
        sub ? h('div', { className: 's', title: typeof sub === 'string' ? sub : undefined }, sub) : null,
        ring ?? null,
        children ? h('div', { className: 'viz' }, children) : null)
    }
    function Card({ title, sub, right, className, children, collapsed, onToggle }) {
      return h('div', { className: `acp-card${className ? ` ${className}` : ''}` },
        h('div', { className: 'acp-ct' },
          onToggle ? h('button', { type: 'button', className: 'acp-fold', 'aria-expanded': String(!collapsed), title: collapsed ? '展开卡片' : '折叠卡片', onClick: onToggle }, collapsed ? '▸' : '▾') : null,
          h('span', null, title), right ?? (sub ? h('span', { className: 'sub' }, sub) : null)),
        collapsed ? null : children)
    }
    function Empty({ text }) {
      return h('div', { className: 'acp-empty' },
        h('svg', { viewBox: '0 0 24 24', width: 28, height: 28, fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round' },
          h('path', { d: 'M3 20h18' }), h('path', { d: 'M6 16v-4' }), h('path', { d: 'M11 16V8' }), h('path', { d: 'M16 16v-6' })),
        text)
    }
    function Switch({ checked, disabled, label, onChange }) {
      return h('button', { type: 'button', role: 'switch', className: 'acp-switch', 'aria-checked': String(checked), 'aria-label': label, title: label, disabled, onClick: () => onChange(!checked) })
    }
    const Chip = ({ kind = '', mono, title, children }) => h('span', { className: `acp-chip${kind ? ` ${kind}` : ''}${mono ? ' mono' : ''}`, title }, children)
    const Rate = ({ rate }) => (rate ? h('span', { className: `acp-rate ${rateTier(rate)}` }, rate) : h('span', { style: { color: 'var(--acp-faint)' } }, '-'))
    const ResultChip = ({ r }) => (r.ok ? h(Chip, { kind: 'ok' }, tr('成功')) : r.aborted || r.code === 'DISPOSED' ? h(Chip, { title: r.message }, '中断') : h(Chip, { kind: 'fail', title: r.message }, r.code ?? '失败'))
    const Prov = ({ color, name, model, title }) => h('span', { className: 'acp-pv', title }, h('i', { style: { background: color } }), model ? h('span', { className: 'acp-mono' }, model) : null, h(model ? 'small' : 'span', null, name))

    // ── charts ──
    // Daily Token trend: 3 chart types × 3 split dimensions, with a toggleable legend.
    const TYPES = [['stacked', '堆积柱状', '堆积柱状图'], ['grouped', '柱状', '分组柱状图'], ['line', '折线', '折线图']]
    const DIMS = [['io', '输入/输出', '按输入 / 输出 Token 拆分'], ['model', '模型', '按模型拆分，区分每个模型的贡献'], ['provider', '提供方', '按 ACP CLI 提供方拆分']]
    const C_OTHER = '#94a3b8'

    /** Fallback per-day model slices from the per-turn log, for a host not yet restarted to the
     *  version that ships byDay[].models. Capped by that log's `recent` window (last 100 turns). */
    function recentModelDays(days, recent) {
      const byDate = {}
      const dayKey = (t) => { const d = new Date(num(t)); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
      for (const r of recent ?? []) {
        const date = dayKey(r.at)
        const k = `${r.provider}/${r.model ?? 'default'}`
        const m = byDate[date] ?? (byDate[date] = {})
        const e = m[k] ?? (m[k] = { inputTokens: 0, outputTokens: 0, turns: 0 })
        e.inputTokens += num(r.inputTokens)
        e.outputTokens += num(r.outputTokens)
        e.turns++
      }
      return days.map((d) => byDate[d.date] ?? {})
    }

    /** Per-day estimated-token totals from the per-turn log — fallback for hosts that don't
     *  ship byDay[].estimatedTokens yet. Separate from recentModelDays' slice shape. */
    function recentEstimatedDays(days, recent) {
      const byDate = {}
      const dayKey = (t) => { const d = new Date(num(t)); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
      for (const r of recent ?? []) {
        if (!r.estimated) continue
        const k = dayKey(r.at)
        byDate[k] = (byDate[k] ?? 0) + num(r.inputTokens) + num(r.outputTokens)
      }
      return days.map((d) => byDate[d.date] ?? 0)
    }

    /** Series (one { key, label, full, color, values[] aligned to days }) for a split dimension.
     *  `modelDays` overrides byDay[].models when given (pre-restart fallback).
     *  `modelOf(provider, id)` maps model ids to catalog display names when given. */
    function seriesFor(days, dim, colorOf, nameOf, modelDays, modelOf) {
      const sum = (a) => a.reduce((s, v) => s + num(v), 0)
      if (dim === 'io') return [
        { key: 'in', label: tr('输入'), full: tr('输入 Token'), color: C_IN, values: days.map((d) => num(d.inputTokens)) },
        { key: 'out', label: tr('输出'), full: tr('输出 Token'), color: C_OUT, values: days.map((d) => num(d.outputTokens)) },
      ]
      if (dim === 'provider') {
        const keys = new Set()
        for (const d of days) for (const k of Object.keys(d.providers ?? {})) keys.add(k)
        return [...keys].map((pid) => {
          const values = days.map((d) => num(d.providers?.[pid]))
          return { key: pid, label: nameOf(pid), full: pid, color: colorOf(pid), values, total: sum(values) }
        }).filter((s) => s.total > 0).sort((a, b) => b.total - a.total)
      }
      // model: union across days, ranked by total tokens; keep the top 6 + one "其他" bucket.
      const modelsOf = (d, i) => (modelDays ? modelDays[i] : d.models) ?? {}
      const totals = {}
      days.forEach((d, i) => {
        const m = modelsOf(d, i)
        for (const k of Object.keys(m)) {
          const e = m[k] ?? {}
          totals[k] = (totals[k] ?? 0) + num(e.inputTokens) + num(e.outputTokens)
        }
      })
      const keys = Object.keys(totals).filter((k) => totals[k] > 0).sort((a, b) => totals[b] - totals[a])
      const top = keys.slice(0, 6)
      const rest = keys.slice(6)
      const valOf = (d, i, k) => { const e = modelsOf(d, i)[k]; return e ? num(e.inputTokens) + num(e.outputTokens) : 0 }
      const mk = (k, label, color) => ({ key: k, label, full: k, color, values: days.map((d, i) => valOf(d, i, k)) })
      const labelOf = (k) => { const mid = k.slice(k.indexOf('/') + 1) || k; return modelOf ? modelOf(k.slice(0, k.indexOf('/')), mid) : mid }
      const out = top.map((k, i) => mk(k, labelOf(k), PALETTE[i % PALETTE.length]))
      // Same display name offered by two providers → append the provider so they stay distinguishable.
      const labelCount = {}
      for (const s of out) labelCount[s.label] = (labelCount[s.label] ?? 0) + 1
      for (const s of out) if (labelCount[s.label] > 1) s.label = `${s.label} · ${nameOf(s.key.slice(0, s.key.indexOf('/')))}`
      if (rest.length) out.push({
        key: '__other__', label: `其他 ${rest.length}`, full: '其余模型合计', color: C_OTHER,
        values: days.map((d, i) => rest.reduce((s, k) => s + valOf(d, i, k), 0)),
      })
      return out
    }

    /** SVG plot: stacked / grouped bars or lines, shared axis, gridlines, failure flags, hover.
     *  `estValues` draws a dashed warning line (estimated tokens); `prevValues` a grey dashed
     *  line for the previous equal-length period. `onDayClick(date)` drills into a day. */
    function TrendChart({ days, series, type, hidden, estValues, prevValues, onDayClick, plotRef }) {
      const [hot, setHot] = useState(-1)
      const ownRef = useRef(null)
      const boxRef = plotRef ?? ownRef
      const [W, setW] = useState(560)
      useEffect(() => {
        const el = boxRef.current
        if (!el) return undefined
        const measure = () => { const w = Math.round(el.getBoundingClientRect().width); if (w > 0) setW(w) }
        measure()
        if (typeof ResizeObserver !== 'undefined') {
          const ro = new ResizeObserver(measure)
          ro.observe(el)
          return () => ro.disconnect()
        }
        window.addEventListener('resize', measure)
        return () => window.removeEventListener('resize', measure)
      }, [])

      const vis = series.filter((s) => !hidden.includes(s.key))
      const n = days.length
      const PL = 40, PR = 6, PT = 12, PH = 150, AX = 20
      const H = PT + PH + AX
      const slot = n ? (W - PL - PR) / n : 0
      const cx = (i) => PL + slot * (i + 0.5)
      const yB = PT + PH
      const max = type === 'stacked'
        ? Math.max(1, ...days.map((_, i) => vis.reduce((s, se) => s + num(se.values[i]), 0)))
        : Math.max(1, ...vis.flatMap((se) => se.values.map(num)))
      const y = (v) => yB - (Math.max(0, num(v)) / max) * PH
      const est = (estValues ?? []).map(num)
      const estOn = est.some((v) => v > 0)
      const prev = (prevValues ?? []).map(num)
      const prevOn = prev.some((v) => v > 0)
      // Clamp to the axis: in grouped/line mode overlay totals can exceed the per-series max.
      const yE = (v) => yB - (Math.min(Math.max(0, num(v)), max) / max) * PH
      const step = Math.max(1, Math.ceil(n / 8))
      const idx = hot >= 0 && hot < n ? hot : n - 1
      const d = days[idx] ?? {}

      const grid = h('g', null,
        h('line', { x1: PL, y1: yB, x2: W - PR, y2: yB, style: { stroke: 'var(--acp-b2)' }, strokeWidth: 1 }),
        h('line', { x1: PL, y1: PT + PH / 2, x2: W - PR, y2: PT + PH / 2, style: { stroke: 'var(--acp-b1)' }, strokeWidth: 1, strokeDasharray: '3 4' }),
        h('line', { x1: PL, y1: PT, x2: W - PR, y2: PT, style: { stroke: 'var(--acp-b1)' }, strokeWidth: 1, strokeDasharray: '3 4' }),
        h('text', { x: PL - 6, y: PT + 3, textAnchor: 'end', fontSize: 9.5, style: { fill: 'var(--acp-faint)' } }, compact(max)),
        h('text', { x: PL - 6, y: PT + PH / 2 + 3, textAnchor: 'end', fontSize: 9.5, style: { fill: 'var(--acp-faint)' } }, compact(max / 2)),
        h('text', { x: PL - 6, y: yB + 3, textAnchor: 'end', fontSize: 9.5, style: { fill: 'var(--acp-faint)' } }, '0'))
      const band = hot >= 0 && hot < n
        ? h('rect', { x: PL + slot * hot, y: PT, width: slot, height: PH, style: { fill: 'var(--acp-in)', fillOpacity: 0.07 }, pointerEvents: 'none' })
        : null

      const marks = []
      if (type === 'stacked') {
        const bw = Math.max(1, Math.min(slot * 0.66, 40))
        for (let i = 0; i < n; i++) {
          let acc = 0
          for (const se of vis) {
            const v = num(se.values[i])
            if (v <= 0) continue
            const hh = (v / max) * PH
            marks.push(h('rect', { key: `s${i}-${se.key}`, x: cx(i) - bw / 2, y: yB - acc - hh, width: bw, height: Math.max(0.5, hh), rx: 1.5, style: { fill: se.color, fillOpacity: 0.92 }, pointerEvents: 'none' }))
            acc += hh
          }
        }
      } else if (type === 'grouped') {
        const m = Math.max(1, vis.length)
        const gw = Math.max(1, Math.min((slot * 0.82) / m, 24))
        for (let i = 0; i < n; i++) {
          const startX = PL + slot * i + (slot - gw * m) / 2
          vis.forEach((se, j) => {
            const v = num(se.values[i])
            if (v <= 0) return
            const hh = (v / max) * PH
            marks.push(h('rect', { key: `g${i}-${se.key}`, x: startX + j * gw, y: yB - hh, width: Math.max(1, gw - 1), height: Math.max(0.5, hh), rx: 1.5, style: { fill: se.color, fillOpacity: 0.92 }, pointerEvents: 'none' }))
          })
        }
      } else {
        for (const se of vis) {
          const pts = days.map((_, i) => `${cx(i).toFixed(1)},${y(se.values[i]).toFixed(1)}`).join(' ')
          marks.push(h('polyline', { key: `l${se.key}`, points: pts, fill: 'none', style: { stroke: se.color }, strokeWidth: 2, strokeLinejoin: 'round', strokeLinecap: 'round', vectorEffect: 'non-scaling-stroke', pointerEvents: 'none' }))
        }
        if (hot >= 0 && hot < n) for (const se of vis) {
          marks.push(h('circle', { key: `d${se.key}`, cx: cx(hot), cy: y(se.values[hot]), r: 3.4, style: { fill: se.color, stroke: 'var(--acp-card)' }, strokeWidth: 1.5, pointerEvents: 'none' }))
        }
      }
      if (estOn) {
        const pts = days.map((_, i) => `${cx(i).toFixed(1)},${yE(est[i]).toFixed(1)}`).join(' ')
        marks.push(h('polyline', { key: 'est', points: pts, fill: 'none', style: { stroke: 'var(--acp-warn)' }, strokeWidth: 1.6, strokeDasharray: '5 4', strokeLinejoin: 'round', strokeLinecap: 'round', vectorEffect: 'non-scaling-stroke', pointerEvents: 'none', opacity: 0.9 }))
        if (hot >= 0 && hot < n && num(est[hot]) > 0) marks.push(h('circle', { key: 'estd', cx: cx(hot), cy: yE(est[hot]), r: 3, style: { fill: 'var(--acp-warn)', stroke: 'var(--acp-card)' }, strokeWidth: 1.5, pointerEvents: 'none' }))
      }
      if (prevOn) {
        const pts = days.map((_, i) => `${cx(i).toFixed(1)},${yE(prev[i]).toFixed(1)}`).join(' ')
        marks.push(h('polyline', { key: 'prev', points: pts, fill: 'none', style: { stroke: C_OTHER }, strokeWidth: 1.4, strokeDasharray: '2 3', strokeLinejoin: 'round', strokeLinecap: 'round', vectorEffect: 'non-scaling-stroke', pointerEvents: 'none', opacity: 0.85 }))
        if (hot >= 0 && hot < n && num(prev[hot]) > 0) marks.push(h('circle', { key: 'prevd', cx: cx(hot), cy: yE(prev[hot]), r: 3, style: { fill: C_OTHER, stroke: 'var(--acp-card)' }, strokeWidth: 1.5, pointerEvents: 'none' }))
      }
      const flags = days.map((dd, i) => num(dd.failed) > 0
        ? h('circle', { key: `f${i}`, cx: cx(i), cy: 4, r: 2.6, style: { fill: 'var(--acp-err)' }, pointerEvents: 'none' })
        : null)
      const axis = days.map((x, i) => (i % step === 0 || i === n - 1)
        ? h('text', { key: `a${i}`, x: cx(i), y: yB + 14, textAnchor: 'middle', fontSize: 10, style: { fill: 'var(--acp-faint)' } }, x.date.slice(5))
        : null)
      const hit = days.map((_, i) => h('rect', { key: `hit${i}`, x: PL + slot * i, y: PT, width: slot, height: PH, fill: 'transparent', pointerEvents: 'all', style: { cursor: onDayClick ? 'pointer' : 'crosshair' }, onMouseEnter: () => setHot(i), onClick: onDayClick ? () => onDayClick(days[i].date) : undefined }))
      const emptyHint = vis.length === 0
        ? h('text', { x: (PL + W - PR) / 2, y: PT + PH / 2, textAnchor: 'middle', fontSize: 11, style: { fill: 'var(--acp-muted)' } }, '点击图例显示系列')
        : null

      return h(Fragment, null,
        h('div', { className: 'acp-plot', ref: boxRef, onMouseLeave: () => setHot(-1) },
          h('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: 'img', 'aria-label': tr('每日 Token 趋势'), style: { display: 'block' } },
            grid, band, ...marks, ...flags, emptyHint, ...axis, ...hit)),
        h('div', { className: 'acp-readout' },
          h('span', null, h('b', null, d.date ?? '-')),
          h('span', null, '合计 ', h('b', null, compact(num(d.inputTokens) + num(d.outputTokens)))),
          estOn && num(est[idx]) > 0 ? h('span', { title: '估算轮次的 Token（字符 ÷ 4），图中虚线' }, '估算 ', h('b', { style: { color: 'var(--acp-warn)' } }, compact(est[idx]))) : null,
          prevOn && num(prev[idx]) > 0 ? h('span', { title: '上一个等长周期同日序的 Token 合计，灰色虚线' }, '上期 ', h('b', { style: { color: C_OTHER } }, compact(prev[idx]))) : null,
          ...vis.filter((se) => num(se.values[idx]) > 0).map((se) => h('span', { key: se.key },
            h('i', { style: { display: 'inline-block', width: 7, height: 7, borderRadius: 2, background: se.color, marginRight: 4, verticalAlign: 'middle' } }),
            se.label, ' ', h('b', null, compact(se.values[idx])))),
          h('span', null, '轮次 ', h('b', null, n0(d.turns))),
          h('span', null, '成功率 ', h('b', null, pct(num(d.ok), num(d.turns)))),
          num(d.failed) ? h('span', null, '失败 ', h('b', { style: { color: 'var(--acp-err)' } }, n0(d.failed))) : null))
    }

    function DailyTrendCard({ days, recent, colorOf, nameOf, modelOf, type: typeProp, dim: dimProp, onType, onDim, prevValues, onDayClick, drillPanel, card }) {
      const [typeLocal, setTypeLocal] = useState('stacked')
      const [dimLocal, setDimLocal] = useState('io')
      const type = typeProp ?? typeLocal
      const dim = dimProp ?? dimLocal
      const setType = onType ?? setTypeLocal
      const setDim = onDim ?? setDimLocal
      const [hidden, setHidden] = useState([])
      const plotRef = useRef(null)
      const hasSlices = days.some((d) => d.models && Object.keys(d.models).length > 0)
      const modelDays = hasSlices ? null : recentModelDays(days, recent)
      const series = seriesFor(days, dim, colorOf, nameOf, modelDays, modelOf)
      const hasEstField = days.some((d) => 'estimatedTokens' in d)
      const estValues = hasEstField ? days.map((d) => num(d.estimatedTokens)) : recentEstimatedDays(days, recent)
      const estTotal = estValues.reduce((s, v) => s + num(v), 0)
      const prevOn = (prevValues ?? []).some((v) => num(v) > 0)
      const hasTurns = days.some((d) => num(d.turns) > 0)
      const showFail = days.some((d) => num(d.failed) > 0)
      const toggle = (key) => setHidden((cur) => cur.includes(key) ? cur.filter((k) => k !== key) : [...cur, key])
      const seg = (opts, cur, set) => h('div', { className: 'acp-seg' }, ...opts.map(([v, label, title]) => h('button', {
        key: v, type: 'button', title, className: cur === v ? 'on' : '', 'aria-pressed': String(cur === v),
        onClick: () => { set(v); setHidden([]) },
      }, label)))
      const doExport = (kind) => exportChart(plotRef.current?.querySelector('svg'), kind, `acp-trend-${dateStr(Date.now())}`)
      return h(Card, { className: 's8', title: tr('每日 Token 趋势'), ...card },
        h('div', { className: 'acp-tt' },
          h('span', { className: 'acp-tt-l' }, '图表'), seg(TYPES, type, setType),
          h('span', { className: 'acp-sp' }),
          h('span', { className: 'acp-tt-l' }, '维度'), seg(DIMS, dim, setDim),
          h('button', { type: 'button', className: 'acp-btn', title: tr('把当前图表存为 SVG 文件'), onClick: () => doExport('svg') }, 'SVG'),
          h('button', { type: 'button', className: 'acp-btn', title: tr('把当前图表存为 PNG 图片（2 倍清晰度）'), onClick: () => doExport('png') }, 'PNG')),
        hasTurns ? h(TrendChart, { days, series, type, hidden, estValues, prevValues, onDayClick, plotRef }) : h(Empty, { text: tr('所选范围内还没有调用记录') }),
        hasTurns ? h('div', { className: 'acp-legend wrap' },
          ...series.map((s) => h('button', { key: s.key, type: 'button', className: `acp-lg${hidden.includes(s.key) ? ' off' : ''}`, title: `${s.full} · 点击${hidden.includes(s.key) ? '显示' : '隐藏'}`, onClick: () => toggle(s.key) },
            h('i', { style: { background: s.color } }), s.label)),
          showFail ? h('span', { className: 'acp-lg', style: { cursor: 'default' }, title: '当天有失败的调用' }, h('i', { style: { background: 'var(--acp-err)', borderRadius: '50%' } }), tr('有失败')) : null,
          estTotal > 0 ? h('span', { className: 'acp-lg', style: { cursor: 'default' }, title: '虚线为估算轮次的 Token 合计（CLI 未上报用量，按字符 ÷ 4）' }, h('i', { style: { width: 12, height: 0, borderTop: '2px dashed var(--acp-warn)', background: 'transparent', borderRadius: 0 } }), '估算(虚线)') : null,
          prevOn ? h('span', { className: 'acp-lg', style: { cursor: 'default' }, title: '上一个等长周期的每日 Token 合计，按日序对齐' }, h('i', { style: { width: 12, height: 0, borderTop: '2px dashed ' + C_OTHER, background: 'transparent', borderRadius: 0 } }), '上期(虚线)') : null,
          hidden.length ? h('button', { type: 'button', className: 'acp-btn', style: { padding: '1px 8px', fontSize: 11 }, onClick: () => setHidden([]) }, '全部显示') : null) : null,
        hasTurns && onDayClick ? h('div', { className: 'acp-note' }, '提示：点击某天的柱子 / 数据点可下钻当天 24h 分布与会话明细。') : null,
        drillPanel ?? null)
    }
    function HourChart({ hours, tall }) {
      const hs = hours.length === 24 ? hours : Array.from({ length: 24 }, () => 0)
      const max = Math.max(1, ...hs)
      const total = hs.reduce((a, b) => a + b, 0)
      const peak = hs.indexOf(Math.max(...hs))
      return h(Fragment, null,
        h('div', { className: `acp-bars${tall ? '' : ' sm'}` }, ...hs.map((v, i) => h('div', { key: i, className: 'col', title: `${pad(i)}:00–${pad(i)}:59：${v} 轮` },
          v > 0 ? h('span', { className: `seg ${i === peak ? 'pk' : 'h'}`, style: { height: `${(v / max) * 100}%`, width: '80%', animationDelay: `${i * 12}ms` } }) : null))),
        h('div', { className: 'acp-axis' }, ...hs.map((_, i) => h('span', { key: i }, i % 6 === 0 ? String(i) : ''))),
        h('div', { className: 'acp-note' }, total ? `高峰 ${pad(peak)}:00 · ${hs[peak]} 轮 · 共 ${total} 轮` : '暂无数据'))
    }
    function Heatmap({ cells, metric = 'turns' }) {
      const val = (c) => metric === 'tokens' ? num(c.tokens) : metric === 'failed' ? num(c.failed) : num(c.turns)
      const max = Math.max(1, ...cells.map(val))
      const lead = cells.length ? (cells[0].dow + 6) % 7 : 0
      const lvl = (t) => (t === 0 ? 0 : Math.min(4, Math.ceil((t / max) * 4)))
      const MIX = [0, 25, 48, 72, 100]
      const HUE = metric === 'failed' ? 'var(--acp-err)' : metric === 'tokens' ? 'var(--acp-out)' : 'var(--acp-in)'
      const bg = (l) => (l ? `color-mix(in srgb, ${HUE} ${MIX[l]}%, var(--acp-sub))` : 'var(--acp-sub)')
      const active = cells.filter((c) => val(c) > 0).length
      const total = cells.reduce((s, c) => s + val(c), 0)
      const unit = metric === 'tokens' ? 'Token' : metric === 'failed' ? '次失败' : '轮'
      return h(Fragment, null,
        h('div', { className: 'acp-heat-wrap' },
          h('div', { className: 'acp-heat-days' }, ...['一', '', '三', '', '五', '', '日'].map((d, i) => h('span', { key: i }, d))),
          h('div', { className: 'acp-heat' },
            ...Array.from({ length: lead }, (_, i) => h('i', { key: `p${i}`, className: 'pad' })),
            ...cells.map((c) => h('i', { key: c.date, title: `${c.date}：${c.turns} 轮 · ${compact(c.tokens)} Token${c.failed ? ` · 失败 ${c.failed}` : ''}`, style: { background: bg(lvl(val(c))) } })))),
        h('div', { className: 'acp-heat-leg' }, '少', ...[0, 1, 2, 3, 4].map((l) => h('i', { key: l, style: { background: bg(l) } })), '多',
          h('span', { style: { marginLeft: 'auto' } }, `活跃 ${active} 天 · ${metric === 'tokens' ? compact(total) : n0(total)} ${unit}`)))
    }
    function Donut({ items, center, sub, onPick }) {
      const [hot, setHot] = useState(null)
      const total = items.reduce((s, x) => s + x.value, 0)
      let acc = 0
      const segs = total > 0 ? items.filter((x) => x.value > 0).map((x) => { const p = (x.value / total) * 100; const s = { ...x, p, off: acc }; acc += p; return s }) : []
      const gap = segs.length > 1 ? 0.9 : 0
      const focus = segs.find((s) => s.key === hot)
      return h('div', { className: 'acp-donut' },
        h('svg', { viewBox: '0 0 42 42', width: 136, height: 136, style: { flex: 'none' }, role: 'img', 'aria-label': tr('提供方占比') },
          h('circle', { cx: 21, cy: 21, r: 15.915, fill: 'none', strokeWidth: 6, style: { stroke: 'var(--acp-sub)' } }),
          ...segs.map((s, i) => {
            const len = Math.max(0.3, s.p - gap)
            return h('circle', {
              key: s.key, cx: 21, cy: 21, r: 15.915, fill: 'none', stroke: s.color, strokeWidth: hot === s.key ? 7.6 : 6,
              pathLength: 100, strokeDasharray: `${len} ${100 - len}`, strokeDashoffset: 25 - s.off,
              className: `acp-arc${onPick ? ' click' : ''}`, style: { animationDelay: `${i * 80}ms`, opacity: hot && hot !== s.key ? 0.45 : 1 },
              onMouseEnter: () => setHot(s.key), onMouseLeave: () => setHot(null),
              onClick: onPick ? () => onPick(s.key) : undefined,
            })
          }),
          h('text', { x: 21, y: 21.5, textAnchor: 'middle', fontSize: 6.2, fontWeight: 700, style: { fill: 'var(--acp-fg)' } }, focus ? `${Math.round(focus.p)}%` : center),
          h('text', { x: 21, y: 27, textAnchor: 'middle', fontSize: 3.5, style: { fill: 'var(--acp-muted)' } }, focus ? focus.label : sub)),
        h('div', { className: 'acp-leg' }, ...items.map((x) => h('div', { key: x.key, title: onPick ? `${x.title ?? x.label} · 点击筛选全页` : x.title, className: `row${hot === x.key ? ' hot' : ''}${onPick ? ' click' : ''}`, onMouseEnter: () => setHot(x.key), onMouseLeave: () => setHot(null), onClick: onPick ? () => onPick(x.key) : undefined },
          h('i', { style: { background: x.color } }), h('span', { className: 'nm' }, x.label),
          h('span', { className: 'n' }, x.text ?? compact(x.value)), h('span', { className: 'p' }, total ? `${Math.round((x.value / total) * 100)}%` : '-')))))
    }
    function Rank({ rows, colorOf, nameOf, modelOf = rawModelOf, onPick, active }) {
      const top = [...rows].sort((a, b) => tokOf(b) - tokOf(a) || b.turns - a.turns).slice(0, 8)
      const max = Math.max(1, ...top.map(tokOf))
      return h('div', { className: 'acp-rank pick' }, ...top.map((m, i) => h('div', {
        key: `${m.provider}/${m.model}`,
        className: `r${onPick ? ' click' : ''}${active === `${m.provider}/${m.model}` ? ' sel' : ''}`,
        title: onPick ? (active === `${m.provider}/${m.model}` ? '点击取消全页筛选' : tr('点击让全页只看这个模型')) : undefined,
        onClick: onPick ? () => onPick(m.provider, m.model) : undefined,
      },
        h('span', { className: `no${i < 3 ? ' top' : ''}` }, String(i + 1)),
        h('span', { className: 'nm', title: `${m.provider}/${m.model}` }, modelOf(m.provider, m.model), h('small', null, nameOf(m.provider))),
        h('span', { className: 'val' }, h('b', null, compact(tokOf(m))), ` · ${m.turns} 轮`),
        h('span', { className: 'track' }, h('i', { style: { width: `${Math.max(2, (tokOf(m) / max) * 100)}%`, background: `linear-gradient(90deg, color-mix(in srgb, ${colorOf(m.provider)} 55%, #fff), ${colorOf(m.provider)})`, animationDelay: `${i * 60}ms` } })))))
    }

    // ── scan installed ACP CLIs → provider editor (lib/discover.js) ──
    const PERM_OPTS = [
      ['allow', '允许', '可改文件、跑命令，每次单次批准（默认）'],
      ['read', '只读工具', '只批准读取 / 搜索类工具'],
      ['reject', '只读', '不改文件、不跑命令'],
    ]
    const VIA_OPTS = [['args', '命令行 --model'], ['configOption', 'ACP 切换']]
    const PROVIDER_ID_RE = /^[A-Za-z0-9][\w.-]{0,63}$/
    const FALLBACK_DEFAULTS = { modelArgs: ['--model', '{model}'], permission: 'allow', modelVia: 'args', startupTimeoutMs: 60000, promptTimeoutMs: 1800000, idleTimeoutMs: 600000, reuseSessions: true, maxSessions: 8, resumeSessions: true, images: true, promptRetries: 2, contextWindow: 200000, modelDiscoveryBackoffMs: 60000, modelDiscoveryMaxBackoffMs: 1800000, rateInName: true, askUser: false }
    const FORM_KEYS = new Set(['displayName', 'command', 'args', 'permission', 'modelVia', 'modelArgs', 'env', 'startupTimeoutMs', 'promptTimeoutMs', 'idleTimeoutMs', 'maxSessions', 'promptRetries', 'contextWindow', 'reuseSessions', 'resumeSessions', 'images', 'models', 'mode',
      'effort', 'askUser', 'modelDiscoveryBackoffMs', 'modelDiscoveryMaxBackoffMs', 'rateInName'])
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
    const hueOf = (s) => { let x = 7; for (const ch of String(s)) x = (x * 31 + ch.charCodeAt(0)) >>> 0; return PALETTE[x % PALETTE.length] }
    const splitArgs = (s) => (String(s ?? '').trim() ? String(s).trim().split(/\s+/) : [])
    const pick = (v, d) => (v === undefined || v === null ? d : v)
    /** The spec to edit for a configured provider: its raw config when the host sends it. */
    const editSpecOf = (p) => p?.raw ?? (p ? { displayName: short(p.displayName), command: p.command, args: p.args, permission: p.permission, ...(p.modelVia === 'configOption' ? { modelVia: 'configOption' } : {}) } : {})

    function toForm(id, spec, d) {
      const s = spec ?? {}
      return {
        id: id ?? '', displayName: s.displayName ?? '', command: s.command ?? '', args: (s.args ?? []).join(' '),
        permission: pick(s.permission, d.permission), modelVia: pick(s.modelVia, d.modelVia),
        modelArgs: (s.modelArgs ?? d.modelArgs).join(' '),
        env: Object.entries(s.env ?? {}).map(([k, v]) => [k, String(v)]),
        startupS: String(Math.round(pick(s.startupTimeoutMs, d.startupTimeoutMs) / 1000)),
        promptMin: String(Math.round(pick(s.promptTimeoutMs, d.promptTimeoutMs) / 60000)),
        idleMin: String(Math.round(pick(s.idleTimeoutMs, d.idleTimeoutMs) / 60000)),
        maxSessions: String(pick(s.maxSessions, d.maxSessions)),
        promptRetries: String(pick(s.promptRetries, d.promptRetries)),
        contextWindow: String(pick(s.contextWindow, d.contextWindow)),
        reuseSessions: pick(s.reuseSessions, d.reuseSessions), resumeSessions: pick(s.resumeSessions, d.resumeSessions), images: pick(s.images, d.images),
        models: (s.models ?? []).join(', '), mode: s.mode ?? '',
        effort: typeof s.effort === 'string' ? s.effort : '', askUser: pick(s.askUser, d.askUser) === true,
        backoffS: String(Math.round(pick(s.modelDiscoveryBackoffMs, d.modelDiscoveryBackoffMs) / 1000)),
        maxBackoffMin: String(Math.round(pick(s.modelDiscoveryMaxBackoffMs, d.modelDiscoveryMaxBackoffMs) / 60000)),
        rateInName: pick(s.rateInName, d.rateInName),
        // Keys this form has no field for (approvals, usageCommand, …) survive an edit unchanged.
        extra: Object.fromEntries(Object.entries(s).filter(([k]) => !FORM_KEYS.has(k))),
      }
    }
    function fromForm(f, d) {
      const errors = {}
      const int = (key, v, mul, min, max) => {
        const n = Number(String(v).trim())
        if (String(v).trim() === '' || !Number.isInteger(n) || n < min || n > max) { errors[key] = `${min}–${max} 的整数`; return undefined }
        return n * mul
      }
      if (!PROVIDER_ID_RE.test(f.id.trim())) errors.id = '字母或数字开头，可含 . _ -'
      if (!/^(?:\/|[A-Za-z]:[\\/]|\\\\)/.test(f.command.trim())) errors.command = '写可执行文件的绝对路径（/… 或 C:\\…）'
      const env = {}
      f.env.forEach(([k, v], i) => {
        const key = k.trim()
        if (!key && !v) return
        if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) errors[`env${i}`] = '变量名只能是字母、数字、下划线'
        else env[key] = v
      })
      const spec = {
        ...f.extra,
        displayName: f.displayName.trim() || undefined,
        command: f.command.trim(), args: splitArgs(f.args), permission: f.permission,
        ...(f.modelVia === 'configOption' ? { modelVia: 'configOption' } : { modelArgs: splitArgs(f.modelArgs) }),
        ...(Object.keys(env).length ? { env } : {}),
        // Basic fields are always written, so the saved config shows what the provider runs with.
        startupTimeoutMs: int('startupS', f.startupS, 1000, 1, 600),
        promptTimeoutMs: int('promptMin', f.promptMin, 60000, 1, 600),
        idleTimeoutMs: int('idleMin', f.idleMin, 60000, 1, 600),
        maxSessions: int('maxSessions', f.maxSessions, 1, 1, 64),
        reuseSessions: f.reuseSessions, resumeSessions: f.resumeSessions,
      }
      // Advanced fields: written only when they differ from the defaults.
      const retries = int('promptRetries', f.promptRetries, 1, 0, 3)
      if (retries !== undefined && retries !== d.promptRetries) spec.promptRetries = retries
      const cw = int('contextWindow', f.contextWindow, 1, 1000, 10_000_000)
      if (cw !== undefined && cw !== d.contextWindow) spec.contextWindow = cw
      if (f.images !== d.images) spec.images = f.images
      const models = f.models.split(/[,\s]+/).filter(Boolean)
      if (models.length) spec.models = models
      if (f.mode.trim()) spec.mode = f.mode.trim()
      // Reasoning effort / askUser / discovery backoff / rate suffix: written only when set or non-default.
      const effort = f.effort.trim()
      if (effort.length > 64 || /[\u0000-\u001f\u007f]/.test(effort)) errors.effort = '最多 64 个字符，不能有控制字符'
      else if (effort) spec.effort = effort
      if (f.askUser && f.permission !== 'allow') spec.askUser = true
      const backoff = int('backoffS', f.backoffS, 1000, 0, 3600)
      if (backoff !== undefined && backoff !== d.modelDiscoveryBackoffMs) spec.modelDiscoveryBackoffMs = backoff
      const maxBackoff = int('maxBackoffMin', f.maxBackoffMin, 60000, 1, 1440)
      if (maxBackoff !== undefined && maxBackoff !== d.modelDiscoveryMaxBackoffMs) spec.modelDiscoveryMaxBackoffMs = maxBackoff
      if (f.rateInName !== d.rateInName) spec.rateInName = f.rateInName
      for (const k of Object.keys(spec)) if (spec[k] === undefined) delete spec[k]
      return { spec, errors }
    }
    const yScalar = (v) => (typeof v === 'string'
      ? (/^[A-Za-z_./-][\w ./:@+-]*$/.test(v) && !/^(true|false|null|yes|no|on|off|~)$/i.test(v) && !/:\s|\s$|:$/.test(v) ? v : JSON.stringify(v))
      : String(v))
    function yamlOf(id, spec) {
      const out = ['- id: llm-acp', '  config:', '    providers:', `      ${id || '<provider>'}:`]
      for (const [k, v] of Object.entries(spec)) {
        if (Array.isArray(v)) out.push(`        ${k}: [${v.map(yScalar).join(', ')}]`)
        else if (v && typeof v === 'object') { out.push(`        ${k}:`); for (const [k2, v2] of Object.entries(v)) out.push(`          ${k2}: ${v2 && typeof v2 === 'object' ? JSON.stringify(v2) : yScalar(v2)}`) }
        else out.push(`        ${k}: ${yScalar(v)}`)
      }
      return out.join('\n')
    }

    function Field({ label, hint, error, full, children }) {
      return h('div', { className: `acp-fld${full ? ' full' : ''}${error ? ' err' : ''}` },
        h('label', null, label), children,
        error ? h('div', { className: 'errt' }, error) : hint ? h('div', { className: 'hint' }, hint) : null)
    }
    const Suffix = ({ unit, children }) => h('div', { className: 'acp-sfx' }, children, h('span', null, unit))
    function Toggle({ checked, label, sub, onChange }) {
      return h('div', { className: 'acp-tg' },
        h(Switch, { checked, label, onChange }),
        h('div', { onClick: () => onChange(!checked) }, h('b', null, label), sub ? h('small', null, sub) : null))
    }
    function ProbeBox({ pr, via, onAdopt }) {
      if (!pr) return null
      if (pr.loading) return h('div', { className: 'acp-probe' }, h('span', { className: 'acp-spin' }), 'ACP 握手中…不发提示词、不花 Token')
      if (!pr.ok) {
        return h('div', { className: 'acp-probe fail' },
          h('b', null, `握手失败${pr.code ? ` · ${pr.code}` : ''}`),
          h('div', { className: 'msg' }, pr.message ?? ''),
          pr.hint ? h('div', { className: 'msg' }, '提示：', pr.hint) : null)
      }
      const ids = (pr.models ?? []).map((m) => m.id)
      return h('div', { className: 'acp-probe ok' },
        h('div', { className: 'acp-row', style: { gap: 6 } },
          h('b', null, `握手成功 · ${dur(pr.ms)}`),
          h(Chip, { kind: 'ok' }, `${ids.length} 个模型`),
          h(Chip, null, pr.image ? '支持图片' : '不支持图片'),
          pr.loadSession ? h(Chip, null, '可接回会话') : null,
          h(Chip, { kind: 'brand' }, `建议：${pr.modelVia === 'configOption' ? 'ACP 切换' : '命令行 --model'}`),
          pr.modelVia && via !== pr.modelVia ? h('button', { type: 'button', className: 'acp-btn', onClick: onAdopt }, tr('采用建议')) : null),
        ids.length ? h('div', { className: 'acp-mchips' }, ...ids.slice(0, 24).map((id) => h('span', { key: id }, id)), ids.length > 24 ? h('span', { className: 'more' }, `+${ids.length - 24}`) : null) : null)
    }

    /** Add or edit one provider. Prefilled with the recommended basic config; every field editable. */
    function ProviderEditor({ init, defaults, takenIds, onClose, onSaved }) {
      const d = { ...FALLBACK_DEFAULTS, ...(defaults ?? {}) }
      const editing = init.mode === 'edit'
      const [f, setF] = useState(() => toForm(init.id, init.spec, d))
      const [viaTouched, setViaTouched] = useState(false)
      const [tried, setTried] = useState(false)
      const [pr, setPr] = useState(null)
      const [saving, setSaving] = useState(false)
      const [err, setErr] = useState('')
      const [adv, setAdv] = useState(false)
      const [yamlOpen, setYamlOpen] = useState(false)
      const set = (patch) => setF((c) => ({ ...c, ...patch }))
      const { spec, errors } = fromForm(f, d)
      if (!editing && f.id.trim() && takenIds.includes(f.id.trim())) errors.id = '这个名字已经有 provider 在用了'
      const bad = Object.keys(errors).length > 0
      // Show a field's error once the user typed there or tried to save.
      const errOf = (key, value) => (tried || String(value ?? '').trim() !== '' ? errors[key] : undefined)
      useEffect(() => {
        const k = (e) => { if (e.key === 'Escape') onClose() }
        window.addEventListener('keydown', k)
        return () => window.removeEventListener('keydown', k)
      }, [])
      const doProbe = async () => {
        setPr({ loading: true })
        try {
          const j = await post(R.probe, { spec, recipeModelVia: init.recipeModelVia })
          const r = { ...j.result, modelVia: j.modelVia }
          setPr(r)
          if (r.ok && !editing && !viaTouched && r.modelVia) set({ modelVia: r.modelVia })
        } catch (e) { setPr({ ok: false, message: String(e?.message ?? e) }) }
      }
      const save = async () => {
        setTried(true)
        if (bad) return
        setSaving(true); setErr('')
        try { await post(R.add, { id: f.id.trim(), spec, overwrite: editing }); onSaved(editing ? `已保存 ${f.id.trim()}，插件正在重载` : `已添加 ${f.id.trim()}，插件正在重载`) }
        catch (e) { setErr(String(e?.message ?? e)); setSaving(false) }
      }
      const remove = async () => {
        if (typeof window !== 'undefined' && typeof window.confirm === 'function' && !acpConfirm(`从配置里删除 provider「${f.id}」？还有模型引用写 ${f.id}/<model>，删除后这些引用会报错。`)) return
        setSaving(true); setErr('')
        try { await post(R.remove, { id: f.id }); onSaved(`已删除 ${f.id}，插件正在重载`) }
        catch (e) { setErr(String(e?.message ?? e)); setSaving(false) }
      }
      const inp = (key, props = {}) => h('input', { value: f[key], spellCheck: false, autoComplete: 'off', onChange: (e) => set({ [key]: e.target.value }), ...props })
      const sec = (title, sub, ...children) => h('section', { className: 'acp-ed-sec' }, h('div', { className: 't' }, title, sub ? h('small', null, sub) : null), ...children)
      const name = f.displayName.trim() || f.id.trim() || (f.command.split('/').pop() ?? '')
      const color = hueOf(f.id || f.command || 'x')
      const route = f.id.trim() || '<provider>'
      // Efforts the CLI reported (learned at discovery); none known ⇒ a free-text id.
      const efforts = Array.isArray(init.efforts) ? init.efforts.filter((e) => typeof e?.id === 'string' && e.id !== '') : []
      const effortOpts = [['', 'CLI 默认'], ...efforts.map((e) => [e.id, e.name || e.id]),
        ...(f.effort.trim() && !efforts.some((e) => e.id === f.effort.trim()) ? [[f.effort.trim(), `${f.effort.trim()}（CLI 未提供）`]] : [])]
      return h('div', { className: 'acp-modal', onClick: onClose },
        h('div', { className: 'acp-modal-box acp-ed', role: 'dialog', 'aria-modal': 'true', 'aria-label': editing ? `编辑 ${name}` : '添加 provider', onClick: (e) => e.stopPropagation() },
          h('div', { className: 'acp-ed-hd' },
            h('div', { className: 'acp-av', style: { '--pc': color } }, (name[0] ?? '+').toUpperCase()),
            h('div', { style: { flex: 1, minWidth: 0 } },
              h('div', { className: 'acp-ed-title' }, editing ? `编辑 ${init.title ?? name}` : init.title ? `添加 ${init.title}` : '手动添加 ACP CLI'),
              h('div', { className: 'acp-ed-sub' }, editing ? '保存后写入 profile 配置，插件自动重载' : init.note ? `已按推荐值填好基础配置 · ${init.note}` : '已按推荐值填好基础配置，按需修改即可')),
            h('button', { type: 'button', className: 'acp-x', onClick: onClose, 'aria-label': '关闭', title: '关闭（Esc）' }, '×')),

          h('div', { className: 'acp-ed-body' },
            sec('基础', null,
              h('div', { className: 'acp-ed-grid' },
                h(Field, { label: '显示名', hint: '模型选择器里显示的名字' }, inp('displayName', { placeholder: name || 'Kiro' })),
                h(Field, { label: 'provider 名', error: errOf('id', f.id), hint: editing ? '已接入的 provider 不能改名' : `模型引用写法：${route}/<model>` },
                  inp('id', { placeholder: 'kiro', disabled: editing })),
                h(Field, { label: '可执行文件', full: true, error: errOf('command', f.command), hint: '绝对路径；扫描结果已自动填好' },
                  inp('command', { placeholder: '/Users/you/.local/bin/kiro-cli', className: 'mono' })),
                h(Field, { label: 'ACP 参数', hint: '进入 ACP 模式的参数，空格分隔' }, inp('args', { placeholder: 'acp', className: 'mono' })),
                h(Field, { label: '选模型方式', hint: f.modelVia === 'configOption' ? '建好会话后用 ACP 配置项切换模型' : '启动时把模型拼进命令行' },
                  h('div', { className: 'acp-seg full' }, ...VIA_OPTS.map(([v, l]) => h('button', { key: v, type: 'button', className: f.modelVia === v ? 'on' : '', onClick: () => { setViaTouched(true); set({ modelVia: v }) } }, l)))),
                f.modelVia === 'args' ? h(Field, { label: '模型参数模板', full: true, hint: '{model} 会被替换成模型引用里的模型；<provider>/default 时不传' },
                  inp('modelArgs', { placeholder: '--model {model}', className: 'mono' })) : null)),

            sec('权限', '这个 CLI 能不能改文件、跑命令',
              h('div', { className: 'acp-perm' }, ...PERM_OPTS.map(([v, l, s]) => h('button', {
                key: v, type: 'button', className: f.permission === v ? 'on' : '', 'aria-pressed': String(f.permission === v), onClick: () => set({ permission: v }),
              }, h('b', null, l), h('small', null, s)))),
              f.permission !== 'allow' ? h('div', { className: 'acp-tgs' },
                h(Toggle, { checked: f.askUser, label: '被拒时先问我', sub: '本会拒绝的工具请求先交 DSH 审批，同意一次才放行', onChange: (v) => set({ askUser: v }) })) : null),

            sec('推理强度', '新会话默认用的档位；宿主这一轮选了档位时以宿主为准',
              h(Field, { label: '默认档位', full: true, error: errors.effort,
                hint: efforts.length ? 'CLI 报告的档位；选「CLI 默认」= 不切换' : '还没从 CLI 读到档位（检测连接或用一次后会出现）；可手填档位 id，留空 = 不切换' },
                efforts.length
                  ? h('div', { className: 'acp-seg full' }, ...effortOpts.map(([v, l]) => h('button', { key: v || '_', type: 'button', className: f.effort.trim() === v ? 'on' : '', onClick: () => set({ effort: v }) }, l)))
                  : inp('effort', { placeholder: '不指定（用 CLI 默认）', className: 'mono' }))),

            sec('环境变量', 'node 脚本类 CLI 需要 PATH 里有 node',
              ...f.env.map(([k, v], i) => h('div', { key: i, className: `acp-env${errors[`env${i}`] ? ' err' : ''}` },
                h('input', { value: k, placeholder: 'NAME', spellCheck: false, className: 'mono', onChange: (e) => set({ env: f.env.map((r, j) => (j === i ? [e.target.value, r[1]] : r)) }) }),
                h('input', { value: v, placeholder: 'value', spellCheck: false, className: 'mono', onChange: (e) => set({ env: f.env.map((r, j) => (j === i ? [r[0], e.target.value] : r)) }) }),
                h('button', { type: 'button', className: 'acp-x sm', 'aria-label': '删除变量', onClick: () => set({ env: f.env.filter((_, j) => j !== i) }) }, '×'))),
              f.env.some((_, i) => errors[`env${i}`]) ? h('div', { className: 'acp-fld err' }, h('div', { className: 'errt' }, '变量名只能是字母、数字、下划线')) : null,
              h('button', { type: 'button', className: 'acp-btn ghost', onClick: () => set({ env: [...f.env, ['', '']] }) }, '+ 添加变量')),

            sec('超时与会话', null,
              h('div', { className: 'acp-ed-grid g4' },
                h(Field, { label: '启动超时', error: errors.startupS }, h(Suffix, { unit: '秒' }, inp('startupS', { inputMode: 'numeric' }))),
                h(Field, { label: '单轮上限', error: errors.promptMin }, h(Suffix, { unit: '分钟' }, inp('promptMin', { inputMode: 'numeric' }))),
                h(Field, { label: '无输出判卡死', error: errors.idleMin }, h(Suffix, { unit: '分钟' }, inp('idleMin', { inputMode: 'numeric' }))),
                h(Field, { label: '最多热会话', error: errors.maxSessions }, h(Suffix, { unit: '个' }, inp('maxSessions', { inputMode: 'numeric' })))),
              h('div', { className: 'acp-tgs' },
                h(Toggle, { checked: f.reuseSessions, label: '复用热会话', sub: '省掉每轮冷启动', onChange: (v) => set({ reuseSessions: v }) }),
                h(Toggle, { checked: f.resumeSessions, label: '接回原生会话', sub: '重启后用 session/load 接回', onChange: (v) => set({ resumeSessions: v }) }))),

            h('section', { className: `acp-ed-sec fold${adv ? ' open' : ''}` },
              h('button', { type: 'button', className: 't', onClick: () => setAdv(!adv), 'aria-expanded': String(adv) }, h('span', { className: 'car' }, adv ? '▾' : '▸'), '高级', h('small', null, '一般不用改')),
              adv ? h('div', { className: 'acp-ed-grid' },
                h(Field, { label: '失败重试', error: errors.promptRetries, hint: '只在还没输出任何文本时重试，0–3' }, inp('promptRetries', { inputMode: 'numeric' })),
                h(Field, { label: '上下文窗口', error: errors.contextWindow, hint: '报给宿主的 token 数' }, inp('contextWindow', { inputMode: 'numeric' })),
                h(Field, { label: '静态模型列表', hint: '留空 = 自动发现；逗号分隔' }, inp('models', { placeholder: 'default', className: 'mono' })),
                h(Field, { label: 'ACP mode', hint: '会话建好后切换到的 mode，如 plan' }, inp('mode', { placeholder: '不切换', className: 'mono' })),
                h(Field, { label: '发现失败退避', error: errors.backoffS, hint: '模型发现失败后多久内不再起 CLI，连续失败翻倍；0 = 不退避' }, h(Suffix, { unit: '秒' }, inp('backoffS', { inputMode: 'numeric' }))),
                h(Field, { label: '退避上限', error: errors.maxBackoffMin, hint: '翻倍到此为止；未登录时直接等这么久' }, h(Suffix, { unit: '分钟' }, inp('maxBackoffMin', { inputMode: 'numeric' }))),
                h('div', { className: 'acp-fld full' }, h(Toggle, { checked: f.rateInName, label: '名字后显示积分倍率', sub: '如「Hy3 · 0x 免费」；codebuddy / kiro-cli 自动读取', onChange: (v) => set({ rateInName: v }) })),
                h('div', { className: 'acp-fld full' }, h(Toggle, { checked: f.images, label: '发送图片', sub: 'CLI 支持时把图片作为 ACP 图片块发过去', onChange: (v) => set({ images: v }) }))) : null),

            h(ProbeBox, { pr, via: f.modelVia, onAdopt: () => { setViaTouched(true); set({ modelVia: pr.modelVia }) } }),

            h('section', { className: `acp-ed-sec fold${yamlOpen ? ' open' : ''}` },
              h('button', { type: 'button', className: 't', onClick: () => setYamlOpen(!yamlOpen), 'aria-expanded': String(yamlOpen) }, h('span', { className: 'car' }, yamlOpen ? '▾' : '▸'), '配置预览', h('small', null, '保存后写进 cordis.patch.yml 的就是这段')),
              yamlOpen ? h('pre', { className: 'acp-yaml' }, yamlOf(f.id.trim(), spec)) : null),

            err ? h('div', { className: 'acp-probe fail' }, h('b', null, '保存失败'), h('div', { className: 'msg' }, err)) : null),

          h('div', { className: 'acp-ed-ft' },
            h('button', { type: 'button', className: 'acp-btn', disabled: !!errors.command || pr?.loading || saving, onClick: doProbe, title: '做一次 ACP 握手：不发提示词、不花 Token' }, pr?.loading ? '检测中…' : '检测连接'),
            h('span', { className: 'hint' }, pr?.ok ? '✓ 已检测' : editing ? '' : '建议先检测再添加'),
            h('span', { style: { flex: 1 } }),
            editing ? h('button', { type: 'button', className: 'acp-btn danger', disabled: saving, onClick: remove }, tr('删除')) : null,
            h('button', { type: 'button', className: 'acp-btn', disabled: saving, onClick: onClose }, tr('取消')),
            h('button', { type: 'button', className: 'acp-btn pri', disabled: saving || (tried && bad), onClick: save }, saving ? '保存中…' : editing ? '保存' : '添加'))))
    }

    // Scan state lives outside the card: switching to another page and back (or opening the
    // right-sidebar console next to the page) reuses the last scan instead of re-running it.
    // Only the very first mount scans by itself; after that it is the 「重新扫描」 button, plus a
    // quiet refresh when a provider is added or removed so the tiles' 已接入 state stays right.
    const discStore = createStore({ res: null, err: '', loading: false, visible: false, known: null, gen: 0 })
    let discFlight = null
    // The one-by-one reveal is time-based (when it started, for which scan generation), so it is
    // shared by every mounted card, survives StrictMode double effects, and is not replayed on
    // a later remount once it has finished.
    let discRevealAt = { gen: -1, t: 0 }
    const REVEAL_MS = 110
    const reducedMotion = () => { try { return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches } catch { return false } }
    function runDiscover({ known, visible }) {
      if (discFlight) return discFlight // one scan at a time, shared by every card
      discStore.set({ ...discStore.get(), loading: true, visible, err: '' })
      discFlight = (async () => {
        try {
          const [res, cat] = await Promise.all([getJson(R.discover), getJson(R.catalog).catch(() => null)])
          res.catalog = Array.isArray(cat?.agents) ? cat.agents : []
          res.pkgs = { packages: Array.isArray(cat?.packages) ? cat.packages : [], rejected: Array.isArray(cat?.rejected) ? cat.rejected : [] }
          const s = discStore.get()
          if (visible && !reducedMotion()) discRevealAt = { gen: s.gen + 1, t: Date.now() }
          discStore.set({ ...s, res, err: '', loading: false, visible: false, known, gen: s.gen + 1 })
        } catch (e) {
          discStore.set({ ...discStore.get(), err: String(e?.message ?? e), loading: false, visible: false })
        } finally { discFlight = null }
      })()
      return discFlight
    }
    /** Tile-shaped placeholder while scanning, and for tiles not revealed yet. */
    function SkelTile({ i }) {
      const bar = (w, ht, r = 5) => h('div', { className: 'acp-skel', style: { height: ht, width: w, borderRadius: r } })
      return h('div', { className: 'acp-tile acp-skel-tile', 'aria-hidden': true, style: { '--d': `${(i % 5) * 120}ms` } },
        h('div', { className: 'acp-row', style: { gap: 9, flexWrap: 'nowrap' } },
          h('div', { className: 'acp-skel', style: { width: 30, height: 30, borderRadius: 9, flex: 'none' } }),
          h('div', { style: { flex: 1, minWidth: 0, display: 'grid', gap: 6 } }, bar('52%', 11), bar('86%', 9))),
        h('div', { className: 'acp-row', style: { gap: 6 } }, bar(54, 18, 9), bar(86, 18, 9), bar(58, 18, 9)),
        bar('72%', 9),
        h('div', { className: 'ft' }, bar(88, 28, 8)))
    }

    /**
     * 「添加 Agent 包」: install a community agent package (data only) after showing the exact command, list the
     * installed ones with a remove button, and say why a found package was refused. Every value is rendered as text.
     */
    function AgentPackages({ pkgs, onChanged }) {
      const [name, setName] = useState('')
      const [plan, setPlan] = useState(null)
      const [busy, setBusy] = useState('')
      const [err, setErr] = useState('')
      const [done, setDone] = useState('')
      const packages = pkgs?.packages ?? []
      const rejected = pkgs?.rejected ?? []
      const ask = async (n) => {
        setErr(''); setDone(''); setBusy('plan')
        try { const r = await getJson(`${R.agentPkgs}?name=${encodeURIComponent(n)}`); setPlan({ name: n, ...r.plan }) } catch (e) { setErr(String(e?.message ?? e)) } finally { setBusy('') }
      }
      // Market: nothing is requested until the user opens it or presses search / refresh.
      const [market, setMarket] = useState(null)
      const [mq, setMq] = useState('')
      const search = async (force) => {
        setMarket((m) => ({ ...(m ?? {}), loading: true }))
        try {
          const r = await getJson(`${R.agentSearch}?q=${encodeURIComponent(mq.trim())}${force ? '&force=1' : ''}`)
          setMarket({ loading: false, results: Array.isArray(r.results) ? r.results : [], failed: !!r.error })
        } catch { setMarket({ loading: false, results: [], failed: true }) }
      }
      const install = async () => {
        const n = plan.name
        setPlan(null); setBusy('install')
        try { await post(R.agentPkgsInstall, { name: n, confirm: true }); setName(''); setDone(n); await onChanged() } catch (e) { setErr(String(e?.message ?? e)) } finally { setBusy('') }
      }
      const remove = async (p) => {
        if (!acpConfirm(`移除 Agent 包 ${p.name}？`)) return
        setErr(''); setDone(''); setBusy(`rm:${p.name}`)
        try { await post(R.agentPkgsRemove, { name: p.name, confirm: true }); await onChanged() } catch (e) { setErr(String(e?.message ?? e)) } finally { setBusy('') }
      }
      return h('div', { className: 'acp-tile', style: { marginTop: 10 } },
        h('div', { className: 'nm' }, '添加 Agent 包'),
        h('div', { className: 'note' }, '社区发布的 npm 包，里面只有一份 JSON 配置，不会被执行；包名在 npm 上搜索关键字 dsh-llm-acp-agent。'),
        h('div', { className: 'acp-row', style: { gap: 6, marginTop: 6 } },
          h('input', { className: 'acp-input', style: { flex: 1, minWidth: 160 }, placeholder: 'npm 包名，例如 @scope/dsh-agent-xxx', value: name, disabled: !!busy, onChange: (e) => { setName(e.target.value); setPlan(null) } }),
          h('button', { type: 'button', className: 'acp-btn pri', disabled: !!busy || name.trim() === '', onClick: () => ask(name.trim()) }, busy === 'install' ? '正在安装…' : '添加')),
        plan ? h('div', { className: 'acp-probe fail', role: 'alertdialog', style: { marginTop: 6 } },
          h('b', null, '确认安装 Agent 包'),
          h('div', { className: 'msg' }, '将在本机执行这条命令（不经过 shell，不运行包里的脚本）：'),
          h('code', { className: 'path', style: { display: 'block', userSelect: 'all', whiteSpace: 'pre-wrap', wordBreak: 'break-all' } }, plan.command),
          h('div', { className: 'msg' }, h(Chip, { kind: 'warn' }, '社区 · 未审核'), ' ', `装到 ${plan.prefix}，不需要管理员权限`),
          h('div', { className: 'msg' }, '这是第三方发布的包，没有经过审核。添加到 CLI 之前你仍要自己确认命令和参数。'),
          h('div', { className: 'acp-row', style: { gap: 6 } },
            h('button', { type: 'button', className: 'acp-btn pri', onClick: install }, '确认安装'),
            h('button', { type: 'button', className: 'acp-btn', onClick: () => setPlan(null) }, '取消'))) : null,
        h('div', { style: { marginTop: 8 } },
          h('div', { className: 'acp-row', style: { gap: 6 } },
            h('span', { className: 'note', style: { flex: 1 } }, h('b', null, '社区市场')),
            market ? null : h('button', { type: 'button', className: 'acp-btn', onClick: () => search(false) }, '浏览市场')),
          market ? h('div', { className: 'acp-row', style: { gap: 6, marginTop: 4 } },
            h('input', { className: 'acp-input', style: { flex: 1, minWidth: 160 }, placeholder: '搜索 Agent 包', value: mq, onChange: (e) => setMq(e.target.value), onKeyDown: (e) => { if (e.key === 'Enter' && !market.loading) search(false) } }),
            h('button', { type: 'button', className: 'acp-btn pri', disabled: !!market.loading, onClick: () => search(false) }, market.loading ? '搜索中…' : '搜索'),
            h('button', { type: 'button', className: 'acp-btn', disabled: !!market.loading, onClick: () => search(true) }, '刷新')) : null,
          market && market.results ? (market.results.length
            ? h('div', { style: { marginTop: 4 } }, ...market.results.map((r) => h('div', { key: r.name, className: 'acp-row', style: { gap: 6, marginTop: 4, alignItems: 'flex-start' } },
              h('div', { style: { flex: 1, minWidth: 0 } },
                h('div', { className: 'path', style: { wordBreak: 'break-all' } }, `${r.displayName} · ${r.name}@${r.version}`),
                h('div', { className: 'note', style: { wordBreak: 'break-word' } }, zhEn(r.entryDescription?.zh, r.entryDescription?.en) || r.description)),
              h(Chip, { kind: 'warn' }, '社区 · 未审核'),
              r.installed ? h(Chip, null, '已安装') : h('button', { type: 'button', className: 'acp-btn', disabled: !!busy, onClick: () => ask(r.name) }, '安装'))))
            : h('div', { className: 'note', style: { marginTop: 4 } }, market.failed ? '没有连上 npm 市场，列表为空。稍后点「刷新」重试。' : '市场里没有找到匹配的 Agent 包。')) : null),
        err ? h('div', { className: 'acp-probe fail', style: { marginTop: 6 } }, h('b', null, '安装失败'), h('div', { className: 'msg', style: { whiteSpace: 'pre-wrap', wordBreak: 'break-word', maxHeight: 180, overflow: 'auto' } }, err)) : null,
        done ? h('div', { className: 'note' }, `已安装 ${done}。新的 Agent 在上面的列表里；装好它的 CLI 后点「重新扫描」。`) : null,
        packages.length ? h('div', { style: { marginTop: 8 } },
          h('div', { className: 'note' }, h('b', null, '已安装的 Agent 包')),
          ...packages.map((p) => h('div', { key: p.name, className: 'acp-row', style: { gap: 6, marginTop: 4 } },
            h('span', { className: 'path', style: { flex: 1, minWidth: 0 } }, `${p.name}@${p.version}`),
            h(Chip, { mono: true }, p.id),
            p.removable ? h('button', { type: 'button', className: 'acp-btn', disabled: !!busy, onClick: () => remove(p) }, busy === `rm:${p.name}` ? '移除中…' : '移除') : null))) : null,
        rejected.length ? h('div', { className: 'acp-probe fail', style: { marginTop: 8 } },
          h('b', null, `有 ${rejected.length} 个 Agent 包没有加载`),
          ...rejected.map((r, i) => h('div', { key: `${r.pkg}-${i}`, className: 'msg', style: { whiteSpace: 'pre-wrap', wordBreak: 'break-word' } }, h('b', null, r.pkg), ' ', r.error))) : null)
    }
    function DiscoverCard({ providers, autoScan, canSave, onEditor, onClose }) {
      const st = useStore(discStore)
      const { res, err, loading } = st
      const known = providers.map((p) => p.id).join(',')
      useEffect(() => {
        const s = discStore.get()
        if (s.loading) return
        // First time ever: scan once. Later mounts reuse it; providers changed ⇒ quiet refresh.
        if (!s.res && !s.err) { if (autoScan) runDiscover({ known, visible: true }) }
        else if (s.res && s.known !== known) runDiscover({ known, visible: false })
      }, [known])
      const run = () => runDiscover({ known, visible: true })
      const cands = res?.candidates ?? []
      const fresh = cands.filter((c) => !c.configuredAs).length
      // One-by-one reveal of a visible scan's tiles; computed in render so no frame shows them all.
      // `revealing` lasts a little past the last tile so that tile still gets its fade-in class.
      const [, tick] = useState(0)
      const since = Date.now() - discRevealAt.t
      const revealing = discRevealAt.gen === st.gen && since < (cands.length + 4) * REVEAL_MS
      const shown = revealing ? Math.min(cands.length, Math.floor(since / REVEAL_MS) + 1) : Infinity
      useEffect(() => {
        if (!revealing) return undefined
        const t = setInterval(() => tick((x) => x + 1), REVEAL_MS / 2)
        return () => clearInterval(t)
      }, [st.gen, revealing])
      const skel = loading && (st.visible || !res)
      const skelN = Math.min(Math.max(cands.length, 3), 10)
      const anim = revealing
      const shownTiles = skel ? [] : cands.slice(0, shown)
      const rest = skel ? 0 : cands.length - shownTiles.length
      const catalog = res?.catalog ?? []
      const metaOf = (bin) => catalog.find((a) => a.bin === bin)
      const copy = (text) => { try { navigator.clipboard?.writeText?.(text) } catch { /* select and copy by hand */ } }
      const sourceChip = (a) => (a.source === 'official' ? h(Chip, { kind: 'ok', title: '由这个 CLI 的官方团队发布' }, '官方') : h(Chip, { kind: 'warn', title: '社区项目，没有经过审核' }, '社区 · 未审核'))
      const pkgChip = (a) => { const p = (res?.pkgs?.packages ?? []).find((x) => x.id === a.id); return p ? h(Chip, { mono: true, title: `来自 Agent 包 ${p.name}` }, 'Agent 包') : null }
      const homeLink = (a) => h('a', { href: a.homepage, target: '_blank', rel: 'noreferrer noopener', style: { color: 'var(--acp-brand, inherit)' } }, '官网')
      const toInstall = catalog.filter((a) => a.state === 'not-installed')
      const [copied, setCopied] = useState('')
      const [confirmId, setConfirmId] = useState('')
      const [busyId, setBusyId] = useState('')
      const [instErr, setInstErr] = useState({})
      const [freshLogin, setFreshLogin] = useState({})
      // Run the install on the server, rescan, then continue into the same editor 「配置并添加」 opens.
      const install = async (a) => {
        const fail = (msg) => setInstErr((m) => ({ ...m, [a.id]: msg }))
        setConfirmId(''); setBusyId(a.id); fail('')
        try {
          const r = await post(R.install, { id: a.id, confirm: true })
          await runDiscover({ known, visible: false })
          const c = (discStore.get().res?.candidates ?? []).find((x) => x.bin === a.bin)
          if (!r.found || !c) { fail(`安装完成，但在 PATH 和常用目录里没找到 ${a.bin}。请重新扫描，或手动添加。`); return }
          const login = a.login ? zhEn(a.login.zh, a.login.en) : ''
          setFreshLogin((m) => ({ ...m, [a.bin]: login }))
          if (canSave) onEditor({ mode: 'add', id: c.id, spec: c.spec, recipeModelVia: c.recipeModelVia, title: c.displayName, note: [c.note, login].filter(Boolean).join(' · ') })
        } catch (e) { fail(String(e?.message ?? e)) } finally { setBusyId('') }
      }
      const catTile = (a) => {
        const run = a.install.run
        const shown = run ? run.command : a.install.command
        const asking = confirmId === a.id
        const busy = busyId === a.id
        return h('div', { key: `cat-${a.id}`, className: 'acp-tile', style: { '--pc': hueOf(a.bin) } },
        h('div', { className: 'acp-row', style: { gap: 9, flexWrap: 'nowrap' } },
          h('div', { className: 'acp-av sm' }, (a.displayName[0] ?? '?').toUpperCase()),
          h('div', { style: { minWidth: 0, flex: 1 } },
            h('div', { className: 'nm' }, h('span', { title: a.displayName }, a.displayName), a.testedVersion ? h('small', { title: '在这个版本上测试过' }, `测试版本 v${a.testedVersion}`) : null),
            h('div', { className: 'path' }, a.bin))),
        h('div', { className: 'acp-chips' },
          h(Chip, null, '未安装'), sourceChip(a), pkgChip(a),
          a.verified ? h(Chip, { kind: 'ok', title: '这个配方已在真机验证过' }, '已验证') : h(Chip, { kind: 'warn', title: '这个配方没在真机验证过，添加前先检测' }, '未验证')),
        h('div', { className: 'note' }, zhEn(a.description.zh, a.description.en)),
        shown
          ? h('div', { className: 'note' }, h('div', null, run ? '一键安装会执行的命令' : '安装命令（自己在终端运行）'), h('code', { className: 'path', style: { display: 'block', userSelect: 'all' }, title: shown }, shown))
          : h('div', { className: 'note' }, h('b', null, '手动安装：'), a.install.manual ? zhEn(a.install.manual.zh, a.install.manual.en) : null),
        a.install.needsNpm ? h('div', { className: 'note', style: { color: 'var(--acp-warn)' } }, '没有找到 Node.js / npm，无法一键安装。请先安装 Node.js，或按下面的说明手动安装。', a.install.manual ? h('div', null, h('b', null, '手动安装：'), zhEn(a.install.manual.zh, a.install.manual.en)) : null) : null,
        a.login ? h('div', { className: 'note' }, h('b', null, '安装后：'), zhEn(a.login.zh, a.login.en)) : null,
        asking ? h('div', { className: 'acp-probe fail', role: 'alertdialog', style: { marginTop: 4 } },
          h('b', null, '确认安装'),
          h('div', { className: 'msg' }, '将在本机执行这条命令（不经过 shell）：'),
          h('code', { className: 'path', style: { display: 'block', userSelect: 'all', whiteSpace: 'pre-wrap', wordBreak: 'break-all' } }, run.command),
          h('div', { className: 'msg' }, h('span', null, sourceChip(a)), ' ', `装到 ${run.prefix}，不需要管理员权限`),
          h('div', { className: 'msg' }, a.source === 'official' ? '安装会下载并运行这个包里的代码，确认来源后再继续。' : '这是社区项目，没有经过审核。安装会下载并运行第三方代码，确认前请先看官网。'),
          h('div', { className: 'acp-row', style: { gap: 6 } },
            h('button', { type: 'button', className: 'acp-btn pri', onClick: () => install(a) }, '确认安装'),
            h('button', { type: 'button', className: 'acp-btn', onClick: () => setConfirmId('') }, '取消'))) : null,
        instErr[a.id] ? h('div', { className: 'acp-probe fail', style: { marginTop: 4 } }, h('b', null, '安装失败'), h('div', { className: 'msg', style: { whiteSpace: 'pre-wrap', wordBreak: 'break-word', maxHeight: 180, overflow: 'auto' } }, instErr[a.id])) : null,
        h('div', { className: 'ft', style: { alignItems: 'center' } },
          homeLink(a),
          shown ? h('button', { type: 'button', className: 'acp-btn', onClick: () => { copy(shown); setCopied(a.id); setTimeout(() => setCopied(''), 2000) } }, copied === a.id ? '已复制 ✓' : '复制安装命令') : null,
          run ? h('button', { type: 'button', className: 'acp-btn pri', disabled: !!busyId || asking, onClick: () => { setInstErr((m) => ({ ...m, [a.id]: '' })); setConfirmId(a.id) }, style: { display: 'inline-flex', alignItems: 'center', gap: 6 } },
            busy ? h(Fragment, null, h('span', { className: 'acp-spin on-pri', 'aria-hidden': true }), '正在安装…（最长 5 分钟）') : '一键安装') : null))
      }
      const tile = (c) => {
        const meta = metaOf(c.bin)
        const on = !!c.configuredAs
        const p = on ? providers.find((x) => x.id === c.configuredAs) : undefined
        return h('div', { key: c.bin, className: `acp-tile${on ? ' on' : ''}${anim ? ' in' : ''}`, style: { '--pc': hueOf(c.bin) } },
          h('div', { className: 'acp-row', style: { gap: 9, flexWrap: 'nowrap' } },
            h('div', { className: 'acp-av sm' }, (c.displayName[0] ?? '?').toUpperCase()),
            h('div', { style: { minWidth: 0, flex: 1 } },
              h('div', { className: 'nm' }, h('span', { title: c.displayName }, c.displayName), c.version ? h('small', null, `v${c.version}`) : null),
              h('div', { className: 'path', title: c.real !== c.path ? `${c.path} → ${c.real}` : c.path }, c.path)),
            null),
          h('div', { className: 'acp-chips' },
            on ? h(Chip, { kind: 'ok' }, `已接入 · ${c.configuredAs}`) : h(Chip, { kind: 'brand' }, '可添加'),
            h(Chip, { mono: true }, `${c.bin} ${(c.spec.command && c.spec.command !== c.path ? c.spec.args.slice(1) : c.spec.args).join(' ')}`.trim()),
            c.interpreter ? h(Chip, { title: c.spec.command && c.spec.command !== c.path ? `通过 ${c.spec.command} 启动 ${c.spec.args[0]}` : '添加时已自动补 env.PATH' }, `${c.interpreter} 脚本`) : h(Chip, null, '原生程序'),
            meta ? sourceChip(meta) : null,
            meta ? pkgChip(meta) : null,
            c.verified ? null : h(Chip, { kind: 'warn', title: '这个配方没在真机验证过，添加前先检测' }, '未验证')),
          meta ? h('div', { className: 'note' }, zhEn(meta.description.zh, meta.description.en), ' ', homeLink(meta)) : null,
          c.note ? h('div', { className: 'note' }, c.note) : null,
          freshLogin[c.bin] ? h('div', { className: 'note' }, h('b', null, '安装后：'), freshLogin[c.bin]) : null,
          c.warning ? h('div', { className: 'note', style: { color: 'var(--acp-warn)' } }, c.warning) : null,
          h('div', { className: 'ft' },
            on
              ? h('button', { type: 'button', className: 'acp-btn', disabled: !canSave, onClick: () => onEditor({ mode: 'edit', id: c.configuredAs, spec: editSpecOf(p), title: p ? short(p.displayName) : c.displayName, efforts: p?.runtime?.efforts }) }, tr('编辑配置'))
              : h('button', { type: 'button', className: 'acp-btn pri', disabled: !canSave, onClick: () => onEditor({ mode: 'add', id: c.id, spec: c.spec, recipeModelVia: c.recipeModelVia, title: c.displayName, note: c.note }) }, '配置并添加')))
      }
      return h('div', { className: 'acp-disc-wrap' },
        h('div', { className: 'acp-disc-hd' },
          h('div', { className: 'ic', 'aria-hidden': true },
            h('svg', { viewBox: '0 0 24 24', width: 17, height: 17, fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' },
              h('rect', { x: 3, y: 4, width: 18, height: 14, rx: 2.5 }), h('path', { d: 'M7 9l3 2.5L7 14' }), h('path', { d: 'M12.5 14H16' }))),
          h('div', { style: { flex: 1, minWidth: 0 } },
            h('div', { className: 't' }, '本机 ACP CLI'),
            h('div', { className: 's', 'aria-live': 'polite' }, skel
              ? h(Fragment, null, h('span', { className: 'acp-spin', 'aria-hidden': true }), '正在扫描：搜索 PATH 与常用安装目录，读取各 CLI 版本…')
              : res ? `找到 ${cands.length} 个 · ${fresh} 个可添加 · 搜索了 ${res.dirs.length} 个目录` : '找出已安装的 CLI，按推荐配置一键接入，不用手写 YAML')),
          onClose ? h('button', { type: 'button', className: 'acp-btn', onClick: onClose, title: '收起；之后点顶部「配置 CLI」再打开' }, tr('收起')) : null,
          h('button', { type: 'button', className: 'acp-btn', disabled: !canSave, onClick: () => onEditor({ mode: 'add', id: '', spec: { command: '', args: [] } }) }, '+ 手动添加'),
          h('button', { type: 'button', className: 'acp-btn pri', disabled: loading, onClick: run, style: { display: 'inline-flex', alignItems: 'center', gap: 6 } },
            loading ? h(Fragment, null, h('span', { className: 'acp-spin on-pri', 'aria-hidden': true }), '扫描中…') : res ? '重新扫描' : '扫描本机')),
        err ? h('div', { className: 'acp-probe fail', style: { marginTop: 10 } }, h('b', null, '扫描失败'), h('div', { className: 'msg' }, err)) : null,
        skel ? h('div', { className: 'acp-disc-grid', 'aria-busy': 'true', 'data-reveal': 'scanning' }, ...Array.from({ length: skelN }, (_, i) => h(SkelTile, { key: `s${i}`, i }))) : null,
        !skel && res && cands.length ? h('div', { className: 'acp-disc-grid', 'aria-busy': rest > 0 ? 'true' : 'false', 'data-reveal': rest > 0 ? 'running' : 'done' },
          ...shownTiles.map(tile), ...Array.from({ length: rest }, (_, i) => h(SkelTile, { key: `r${i}`, i: i + shownTiles.length }))) : null,
        !skel && res && toInstall.length ? h('div', { className: 'acp-section' }, '可安装的 Agent', h('small', null, `${toInstall.length}`), h('small', null, '一键安装只在你确认后才执行')) : null,
        !skel && res && toInstall.length ? h('div', { className: 'acp-disc-grid' }, ...toInstall.map(catTile)) : null,
        !skel && res ? h(AgentPackages, { pkgs: res.pkgs, onChanged: () => runDiscover({ known, visible: false }) }) : null,
        !skel && res && !cands.length && !toInstall.length ? h('div', { className: 'acp-disc-empty' }, '没找到已知的 ACP CLI。装好后点「重新扫描」，或用「手动添加」接入其它 CLI。') : null,
        !canSave ? h('div', { className: 'acp-note', style: { color: 'var(--acp-warn)' } }, '当前 profile 不支持在界面里保存配置，只能扫描查看。') : null)
    }

    // ── provider card ──
    function ProviderCard({ p, color, usage, days, open, setOpen, busy, act, onEdit, onRemove }) {
      const [filter, setFilter] = useState('')
      const models = p.models ?? []
      const mName = (id) => models.find((m) => m.id === id)?.name ?? id
      const used = (id) => usage.byModel.find((m) => m.provider === p.id && m.model === id)
      const shown = models.filter((m) => !filter || `${m.id} ${m.name}`.toLowerCase().includes(filter.toLowerCase()))
      const off = models.filter((m) => m.disabled).length
      const setModels = (ids, disabled) => act(`m:${p.id}`, () => post(R.models, { provider: p.id, models: ids, disabled }))
      const removeExtra = (id) => { if (acpConfirm(`从 ${p.id} 的模型列表里移除手动添加的 ${id}？`)) act(`e:${p.id}`, () => post(R.extra, { provider: p.id, model: id, remove: true }).then((r) => { mpAcpRefresh(true); return r })) }
      const pu = usage.byProvider.find((x) => x.provider === p.id)
      const rt = p.runtime ?? {}
      const last = rt.lastTurn
      const inflight = rt.inflight ?? []
      const [sk, sl] = STATUS[p.enabled ? p.status : 'off'] ?? ['', p.status]
      const name = short(p.displayName)
      const maxTok = Math.max(1, ...models.map((m) => tokOf(used(m.id))))
      const cmd = [p.command, ...(p.args ?? [])].join(' ')
      return h('div', { className: `acp-prov${open ? ' open' : ''}${p.enabled ? '' : ' off'}`, style: { '--pc': color } },
        h('div', { className: 'acp-row', style: { flexWrap: 'nowrap' } },
          h('div', { className: 'acp-av' }, (name[0] ?? '?').toUpperCase()),
          h('div', { style: { minWidth: 0, flex: 1 } },
            h('div', { className: 'acp-pname', title: p.displayName }, name),
            h('div', { className: 'acp-chips' },
              h(Chip, { kind: sk, title: p.statusText }, sl),
              h(Chip, { mono: true }, p.id),
              p.cli?.version ? h(Chip, null, `v${p.cli.version}`) : null,
              h(Chip, { title: `permission: ${p.permission}` }, PERM[p.permission] ?? p.permission),
              inflight.length ? h(Chip, { kind: 'warn' }, `进行中 ${inflight.length}`) : null)),
          h(Switch, { checked: p.enabled, disabled: busy !== '', label: `${p.enabled ? '停用' : '启用'} ${name}`, onChange: (v) => act(`p:${p.id}`, () => post(R.provider, { provider: p.id, enabled: v })) })),
        p.status === 'fail' || p.status === 'warn' ? h('div', { className: 'acp-note', style: { color: p.status === 'fail' ? 'var(--acp-err)' : 'var(--acp-warn)' } }, p.statusText) : null,
        h('div', { className: 'acp-mini' },
          h('div', null, h('div', { className: 'l' }, tr('轮次')), h('div', { className: 'v' }, n0(pu?.turns))),
          h('div', null, h('div', { className: 'l' }, 'Token'), h('div', { className: 'v' }, compact(tokOf(pu)))),
          h('div', null, h('div', { className: 'l' }, tr('成功率')), h('div', { className: 'v' }, pct(num(pu?.ok), num(pu?.turns)))),
          h('div', null, h('div', { className: 'l' }, tr('平均耗时')), h('div', { className: 'v' }, pu?.turns ? dur(pu.ms / pu.turns) : '-'))),
        days.length > 1 ? h(Spark, { values: days.map((d) => num(d.providers?.[p.id])), color }) : null,
        h('div', { className: 'acp-meterline' }, h('span', null, '可用模型'), h('span', null, p.models ? `${models.length - off} / ${models.length}${off ? ` · 停用 ${off}` : ''}` : tr('读取中…'))),
        h('div', { className: 'acp-meter' }, h('i', { style: { width: `${models.length ? ((models.length - off) / models.length) * 100 : 0}%` } })),
        h('div', { className: 'acp-pool' },
          h('div', { className: 'acp-pool-hd' }, h('span', null, '会话池'), h('span', null, `暖 ${num(rt.warmSessions)} / ${num(p.maxSessions)} · 进程 ${num(rt.liveChildren)}`)),
          h('div', { className: 'acp-pool-segs' }, ...Array.from({ length: Math.max(1, num(p.maxSessions)) }, (_, i) => h('i', { key: i, className: i < num(rt.warmSessions) ? 'warm' : i < num(rt.warmSessions) + num(rt.liveChildren) ? 'live' : '' }))),
          h('div', { className: 'acp-note', style: { marginTop: 4 } }, `${p.reuseSessions ? '复用暖会话' : '每轮新进程'} · 空闲 ${dur(p.idleTimeoutMs)} 回收${p.resumeSessions ? ' · 支持恢复' : ''}`)),
        h('div', { className: 'acp-info' },
          h('span', null, '进程 ', h('b', null, num(rt.liveChildren)), ' · 暖会话 ', h('b', null, `${num(rt.warmSessions)}/${p.maxSessions}`)),
          h('span', null, '模型发现 ', h('b', null, rt.discovery ? `${rt.discovery.ok ? tr('成功') : '失败'} ${dur(rt.discovery.ms)}` : '未执行'), rt.discovery ? ` · ${ago(rt.discovery.at)}` : ''),
          rt.catalogCache ? h('span', { title: rt.catalogCache.disk ? '重启后先用磁盘上的上次结果，过期后在后台刷新' : '内存中的发现结果，过期后先用旧列表、后台刷新' }, '模型列表 ', h('b', null, `${rt.catalogCache.count} 个`), ` · ${rt.catalogCache.disk ? '磁盘缓存' : '缓存'}于 ${ago(rt.catalogCache.at)}`) : null,
          h('span', null, '图片 ', h('b', null, rt.images === true ? '支持' : rt.images === false ? '不支持' : '未知')),
          h('span', { title: last?.message }, '最近一轮 ', last ? h(ResultChip, { r: last }) : h('b', null, '无'), last ? ` ${mName(last.model)} · ${dur(last.ms)} · ${ago(last.at)}` : '')),
        h('details', { className: 'acp-det' },
          h('summary', null, '配置详情'),
          h('dl', { className: 'acp-dl' },
            h('dt', null, '命令'), h('dd', { className: 'acp-mono' }, cmd),
            h('dt', null, tr('权限')), h('dd', null, `${p.permission}（${PERM[p.permission] ?? ''}）`),
            h('dt', null, '选模型'), h('dd', null, p.modelVia === 'configOption' ? 'ACP 配置项（会话内切换）' : tr('命令行 --model')),
            h('dt', null, tr('超时')), h('dd', null, `单轮 ${dur(p.promptTimeoutMs)} · 无输出 ${dur(p.idleTimeoutMs)} · 启动 ${dur(p.startupTimeoutMs)}`),
            h('dt', null, tr('会话')), h('dd', null, `${p.reuseSessions ? '复用暖会话' : '每轮新进程'} · ${p.resumeSessions ? '支持恢复' : '不恢复'}`))),
        h('div', { className: 'acp-tools' },
          h('button', { type: 'button', className: `acp-btn${open ? ' on' : ''}`, onClick: () => setOpen(!open) }, open ? '收起模型' : `管理模型${p.models ? ` · ${models.length}` : ''}`),
          h('button', { type: 'button', className: 'acp-btn', disabled: busy !== '', onClick: () => act(`r:${p.id}`, () => post(R.refresh, { provider: p.id })) }, busy === `r:${p.id}` ? tr('读取中…') : '重新读取模型'),
          onEdit ? h('button', { type: 'button', className: 'acp-btn', onClick: onEdit }, tr('编辑配置')) : null,
          onRemove ? h('button', { type: 'button', className: 'acp-btn danger', disabled: busy !== '', title: '从插件配置里删除这个渠道（停用只是暂时关掉，删除后卡片和模型列表里都不再出现）', onClick: onRemove }, busy === `x:${p.id}` ? '删除中…' : tr('删除')) : null),
        open ? h('div', { style: { marginTop: 10 } },
          h('div', { className: 'acp-tools', style: { marginTop: 0, marginBottom: 8 } },
            h('input', { className: 'acp-input', type: 'search', placeholder: '搜索模型名或 ID…', value: filter, onChange: (e) => setFilter(e.target.value) }),
            h('button', { type: 'button', className: 'acp-btn', disabled: busy !== '' || off === 0, onClick: () => setModels(models.map((m) => m.id), false) }, tr('全部启用')),
            h('button', { type: 'button', className: 'acp-btn', disabled: busy !== '' || !models.length, onClick: () => setModels(models.filter((m) => m.id !== 'default').map((m) => m.id), true) }, tr('全部停用（保留默认）')),
            h('button', { type: 'button', className: 'acp-btn', disabled: busy !== '' || !models.some((m) => rateNum(m.rate) >= 1), onClick: () => setModels(models.filter((m) => rateNum(m.rate) >= 1).map((m) => m.id), true) }, tr('停用 ≥1x 高倍率'))),
          h('div', { className: 'acp-scroll' }, h('table', { className: 'acp-table' },
            h('thead', null, h('tr', null, ...['启用', '名称', '写法', '倍率', '轮次', 'Token', '最近使用'].map((t, i) => h('th', { key: t, className: i === 4 || i === 5 ? 'num' : undefined }, t)))),
            h('tbody', null, ...shown.map((m) => {
              const u = used(m.id)
              return h('tr', { key: m.id, className: m.disabled ? 'dis' : undefined },
                h('td', null, h(Switch, { checked: !m.disabled, disabled: busy !== '', label: `${m.disabled ? '启用' : '停用'} ${m.name}`, onChange: (v) => setModels([m.id], !v) })),
                h('td', { className: 'name' }, m.name,
                  m.extra ? h('span', { className: 'acp-chip', style: { marginLeft: 6 }, title: '在模型选择器里手动添加的模型 ID；CLI 自己的列表里没有' }, '手动添加') : null,
                  m.extra ? h('button', { type: 'button', className: 'acp-btn', style: { marginLeft: 6, padding: '0 6px' }, disabled: busy !== '', onClick: () => removeExtra(m.id) }, '移除') : null),
                h('td', { className: 'acp-mono' }, `${p.id}/${m.id}`),
                h('td', null, h(Rate, { rate: m.rate })),
                h('td', { className: 'num' }, u ? n0(u.turns) : '-'),
                h('td', { className: 'num' }, u ? h('span', { className: 'acp-cb' }, h('span', { style: { width: `${Math.max(4, (tokOf(u) / maxTok) * 60)}px` } }), compact(tokOf(u))) : '-'),
                h('td', null, u ? ago(u.lastAt) : '-'))
            })))),
          (p.staleDisabled ?? []).length ? h('div', { className: 'acp-note' }, '已停用但 CLI 已不再提供：', ...p.staleDisabled.map((id) => h('button', { key: id, type: 'button', className: 'acp-btn', style: { marginLeft: 6 }, disabled: busy !== '', onClick: () => setModels([id], false) }, `恢复 ${id}`))) : null,
          h('div', { className: 'acp-note' }, '停用的模型不出现在模型选择器里；仍被引用时这一轮会报 ACP_MODEL_DISABLED。开关立即生效，不需要重启。')) : null)
    }

    // ── per-session statistics (in-progress row → inline detail) ──
    /** Stable key for one in-flight turn across 15s refreshes (startedAt persists until it ends). */
    const flightKey = (f) => `${f.provider}/${f.session ?? ''}/${f.startedAt}`
    /** Finished turns belonging to one host session, oldest→newest. No session id → no history. */
    const sessionRecords = (recent, session) => session
      ? (recent ?? []).filter((r) => r.session === session).slice().sort((a, b) => num(a.at) - num(b.at))
      : []
    function summarizeSession(rows) {
      const s = { turns: 0, ok: 0, failed: 0, aborted: 0, inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, ms: 0, estimated: 0, firstAt: 0, lastAt: 0 }
      for (const r of rows) {
        s.turns++
        if (r.ok) s.ok++
        else if (r.aborted === true || r.code === 'DISPOSED') s.aborted++
        else s.failed++
        s.inputTokens += num(r.inputTokens)
        s.outputTokens += num(r.outputTokens)
        s.cacheReadTokens += num(r.cacheReadTokens)
        s.ms += num(r.ms)
        if (r.estimated) s.estimated++
        if (!s.firstAt || num(r.at) < s.firstAt) s.firstAt = num(r.at)
        s.lastAt = Math.max(s.lastAt, num(r.at))
      }
      return s
    }
    function sessionModels(rows) {
      const m = {}
      for (const r of rows) {
        const k = `${r.provider}/${r.model ?? 'default'}`
        const e = m[k] ?? (m[k] = { provider: r.provider, model: r.model ?? 'default', turns: 0, inputTokens: 0, outputTokens: 0 })
        e.turns++
        e.inputTokens += num(r.inputTokens)
        e.outputTokens += num(r.outputTokens)
      }
      return Object.values(m).sort((a, b) => (b.inputTokens + b.outputTokens) - (a.inputTokens + a.outputTokens))
    }
    /** Statistics scoped to a single in-progress session: identity of the live turn plus the
     *  finished-turn totals, per-turn token trend, model split and turn list. All derived from the
     *  dashboard payload's recent log, so it hot-applies without a host restart. */
    function SessionStats({ f, recent, colorOf, nameOf, rangeLabel, provider, modelOf = rawModelOf, sessInfo, onFilterSession }) {
      const rows = sessionRecords(recent, f.session)
      const s = summarizeSession(rows)
      const models = sessionModels(rows)
      const tokens = s.inputTokens + s.outputTokens
      const success = pctN(s.ok, s.turns)
      const col = colorOf(f.provider)
      const tv = timeoutView(f, provider)
      const done = f.done === true
      const info = sessInfo?.(f.session, f.cwd) ?? null
      const kv = (l, v) => h('div', { key: l }, h('div', { className: 'l' }, l), h('div', { className: 'v' }, v))
      return h('div', { className: 'acp-sd' },
        h('div', { className: 'acp-sd-hd' },
          h('span', { className: 'acp-sd-tag', title: info?.cwd }, h('i'), info ? `会话 ${info.project} · ${sess(f.session)}` : `会话 ${sess(f.session)}`),
          h(Prov, { color: col, name: f.name ?? nameOf(f.provider), model: modelOf(f.provider, f.model), title: `${f.provider}/${f.model}` }),
          h('span', { className: 'sp' }),
          done ? h(Chip, { title: '该会话最后一轮的活动时间' }, `最近活动 ${ago(s.lastAt || f.startedAt)}`)
            : h(Chip, { title: '已运行时长，随刷新更新' }, `已运行 ${dur(Date.now() - f.startedAt)}`),
          !done && tv.limit > 0 ? h(Chip, { kind: tv.over ? 'fail' : tv.near ? 'warn' : '', title: `单轮超时 ${dur(tv.limit)} · 已运行 ${dur(tv.elapsed)}` }, tv.over ? '已超时' : `剩余 ${dur(tv.remaining)}`) : null,
          onFilterSession && f.session ? h('button', { type: 'button', className: 'acp-btn', title: '让全页卡片只统计这个会话', onClick: () => onFilterSession(f.session) }, tr('只看此会话')) : null),
        h('div', { className: 'acp-sd-info' },
          h('span', null, '开始 ', h('b', null, fmtTime(f.startedAt))),
          h('span', null, '提供方 ', h('b', null, f.name ?? nameOf(f.provider))),
          h('span', { title: f.session }, '会话 ID ', h('b', { className: 'acp-mono' }, f.session ? String(f.session).replace(/^session-/, '').slice(0, 12) : '-')),
          info ? h('span', { title: info.cwd }, '目录 ', h('b', null, info.project)) : null),
        rows.length ? h(Fragment, null,
          h('div', { className: 'acp-sd-k' },
            kv('已完成轮次', n0(s.turns)), kv('输入 Token', compact(s.inputTokens)), kv('输出 Token', compact(s.outputTokens)),
            kv('Token 合计', compact(tokens)), kv('成功率', `${success}%`), kv('平均耗时', s.turns ? dur(s.ms / s.turns) : '-')),
          (s.failed || s.aborted || s.estimated) ? h('div', { className: 'acp-note', style: { marginTop: -4 } },
            `其中失败 ${n0(s.failed)} · 中断 ${n0(s.aborted)}${s.estimated ? ` · ${n0(s.estimated)} 轮 Token 为估算*` : ''}`) : null,
          rows.length > 1 ? h(Fragment, null,
            h('div', { className: 'acp-sd-sub' }, `逐轮 Token 走势 · ${rows.length} 轮`),
            h(Spark, { values: rows.map((r) => num(r.inputTokens) + num(r.outputTokens)), color: col })) : null,
          models.length > 1 ? h(Fragment, null,
            h('div', { className: 'acp-sd-sub' }, '本会话使用的模型'),
            h('div', { className: 'acp-sd-mm' }, ...models.map((m) => h('span', { key: `${m.provider}/${m.model}` },
              h('b', { title: `${m.provider}/${m.model}` }, modelOf(m.provider, m.model)), ` · ${m.turns} 轮 · ${compact(m.inputTokens + m.outputTokens)} Token`)))) : null,
          h('div', { className: 'acp-sd-sub' }, '本会话已结束的轮次'),
          h('div', { className: 'acp-scroll' }, h('table', { className: 'acp-table' },
            h('thead', null, h('tr', null,
              ...['时间', '模型', '结果', '耗时', '输入', '输出'].map((x, i) => h('th', { key: x, className: i >= 3 ? 'num' : undefined }, x)))),
            h('tbody', null, ...rows.slice().reverse().map((r, i) => h('tr', { key: `${r.at}-${i}` },
              h('td', null, fmtTime(r.at)),
              h('td', { title: `${r.provider}/${r.model ?? 'default'}` }, modelOf(r.provider, r.model ?? 'default')),
              h('td', null, h(ResultChip, { r })),
              h('td', { className: 'num' }, dur(r.ms)),
              h('td', { className: 'num' }, `${compact(r.inputTokens)}${r.estimated ? '*' : ''}`),
              h('td', { className: 'num' }, `${compact(r.outputTokens)}${r.estimated ? '*' : ''}`)))))))
          : h(Empty, { text: done ? '该会话在最近日志窗口内没有轮次记录' : '该会话在所选范围内还没有已结束的轮次 · 当前这一轮结束后写入统计' }),
        h('div', { className: 'acp-sd-note' }, done
          ? '会话统计取自最近 100 条用量日志中该会话的已结束轮次；更早的轮次不在窗口内。'
          : `独立统计来自所选范围（${rangeLabel}）内已结束的轮次，取自最近 100 条用量日志；当前进行中的这一轮尚未计入，结束后自动写入。${f.session ? '' : ' 本轮没有会话标识，无法关联历史轮次。'}`))
    }

    // ── surface the payload's already-computed fields ───────────────────────
    /** Quantile of an ascending array. */
    const quantile = (sorted, p) => sorted.length ? sorted[Math.min(sorted.length - 1, Math.round(p * (sorted.length - 1)))] : 0
    const modelKey = (r) => `${r.provider}/${r.model ?? 'default'}`
    const modelName = (k) => k.slice(k.indexOf('/') + 1) || k
    const providerOfKey = (k) => k.slice(0, k.indexOf('/'))

    /** Backend latency percentiles + per-turn detail (slowest turns, per-model P90) from recent. */
    function latencyView(usage) {
      const lat = usage?.latency ?? {}
      const rows = (usage?.recent ?? []).filter((r) => r.ok === true && num(r.ms) > 0)
      const ms = rows.map((r) => num(r.ms)).sort((a, b) => a - b)
      const slow = rows.slice().sort((a, b) => num(b.ms) - num(a.ms)).slice(0, 3)
      const groups = {}
      for (const r of rows) (groups[modelKey(r)] ?? (groups[modelKey(r)] = [])).push(num(r.ms))
      const tail = Object.entries(groups).map(([k, a]) => {
        a.sort((x, y) => x - y)
        return { key: k, model: modelName(k), provider: providerOfKey(k), p90: quantile(a, 0.9), turns: a.length }
      }).sort((a, b) => b.p90 - a.p90).slice(0, 4)
      return { p50: num(lat.p50), p90: num(lat.p90), max: num(lat.max), p99: quantile(ms, 0.99), slow, tail, sample: ms.length }
    }

    /** Cache: read totals are aggregated by the host; write tokens / chars use full-range
     *  totals once the host ships them, otherwise fall back to the recent log window. */
    function cacheView(usage) {
      const t = usage?.total ?? {}
      const read = num(t.cacheReadTokens)
      const input = num(t.inputTokens)
      const days = (usage?.byDay ?? []).map((d) => num(d.cacheReadTokens))
      const recent = usage?.recent ?? []
      const full = 'cacheWriteTokens' in t
      const write = full ? num(t.cacheWriteTokens) : recent.reduce((s, r) => s + num(r.cacheWriteTokens), 0)
      const chars = full ? num(t.chars) : recent.reduce((s, r) => s + num(r.chars), 0)
      const withWrite = recent.filter((r) => num(r.cacheWriteTokens) > 0).length
      const groups = {}
      for (const r of recent) {
        const k = modelKey(r)
        const e = groups[k] ?? (groups[k] = { key: k, model: r.model ?? 'default', provider: r.provider, input: 0, read: 0, turns: 0 })
        e.input += num(r.inputTokens); e.read += num(r.cacheReadTokens); e.turns++
      }
      const byModel = Object.values(groups).map((e) => ({ ...e, ratio: pctN(e.read, e.read + e.input) })).sort((a, b) => b.read - a.read || b.ratio - a.ratio).slice(0, 4)
      return { read, input, ratio: pctN(read, read + input), days, write, chars, full, withWrite, byModel, sample: recent.length }
    }

    /** Normalise providers[].quota (from lib/usage-probe.js) into rows for the quota card.
     *  Each row: { id, name, color, status, detail, source, probedAt, excerpt }. Never throws. */
    function quotaView(providers, colorOf = () => C_OTHER, nameOf = (x) => x) {
      const rows = (providers ?? []).map((p) => {
        const q = p?.quota ?? {}
        const base = { id: p.id, name: nameOf(p.id), color: colorOf(p.id), probedAt: num(q.probedAt), source: q.source || '' }
        if (q.pending) return { ...base, status: 'loading', detail: '正在后台探测…' }
        if (q.supported === false) return { ...base, status: 'unsupported', detail: q.note || '该 CLI 不提供非交互用量查询' }
        if (q.error) return { ...base, status: 'error', detail: q.error }
        const bits = []
        if (q.tier) bits.push(`套餐 ${q.tier}`)
        if (q.cost) bits.push(`花费 ${q.cost}`)
        if (q.sessions) bits.push(`${q.sessions} 会话`)
        if (q.tokens) {
          const t = q.tokens
          const tv = [t.input ? `入 ${t.input}` : '', t.output ? `出 ${t.output}` : '', t.cacheRead ? `缓存读 ${t.cacheRead}` : ''].filter(Boolean).join(' / ')
          if (tv) bits.push(tv)
        }
        if (q.identity) bits.push(q.identity)
        const detail = bits.length ? bits.join(' · ') : (q.note || '')
        return { ...base, status: detail ? 'ok' : 'empty', detail, excerpt: q.excerpt || '' }
      })
      const ok = rows.filter((r) => r.status === 'ok').length
      return { rows, ok, total: rows.length }
    }

    /** Errors: enrich backend buckets with a first-seen time from recent + daily failure rate. */
    function errorView(usage) {
      const recent = usage?.recent ?? []
      const codes = (usage?.errors ?? []).map((e) => {
        const times = recent.filter((r) => r.code === e.code).map((r) => num(r.at)).filter((v) => v > 0)
        return { ...e, firstAt: times.length ? Math.min(...times) : 0 }
      })
      const byDay = (usage?.byDay ?? []).map((d) => ({ date: d.date, rate: pctN(num(d.failed), num(d.turns)) }))
      // Group raw codes into friendly classes (限流 / 额度 / 认证 …) for the insights view.
      const grouped = new Map()
      for (const e of codes) {
        const cls = errorClass(e.code)
        let g = grouped.get(cls.key)
        if (!g) { g = { key: cls.key, label: cls.label, color: cls.color, count: 0, codes: [] }; grouped.set(cls.key, g) }
        g.count += num(e.count)
        g.codes.push(e.code)
      }
      const classes = [...grouped.values()].sort((a, b) => b.count - a.count)
      return { codes, byDay, classes, total: codes.reduce((s, e) => s + num(e.count), 0), sample: recent.length }
    }

    /** Relative credit consumption = model rate multiplier × tokens. Not a currency amount. */
    function creditView(providers, byModel) {
      const rates = {}
      for (const p of providers ?? []) for (const m of p.models ?? []) rates[`${p.id}/${m.id}`] = m.rate
      const rows = (byModel ?? []).map((m) => {
        const key = `${m.provider}/${m.model}`
        const rate = rates[key]
        return { key, model: m.model, provider: m.provider, rate, mul: rateMul(rate), known: rate !== undefined, tokens: tokOf(m), credit: tokOf(m) * rateMul(rate) }
      }).sort((a, b) => b.credit - a.credit)
      return { rows, total: rows.reduce((s, r) => s + r.credit, 0), unknown: rows.filter((r) => !r.known).length }
    }

    /** Throughput: output tokens per second of turn time, chars↔Token ratio. Full-range
     *  backend totals when present, otherwise the recent log window. */
    function throughputView(usage) {
      const t = usage?.total ?? {}
      const recent = usage?.recent ?? []
      const full = 'chars' in t
      const chars = full ? num(t.chars) : recent.reduce((s, r) => s + num(r.chars), 0)
      const out = full ? num(t.outputTokens) : recent.reduce((s, r) => s + num(r.outputTokens), 0)
      const input = full ? num(t.inputTokens) : recent.reduce((s, r) => s + num(r.inputTokens), 0)
      const ms = full ? num(t.ms) : recent.reduce((s, r) => s + num(r.ms), 0)
      const groups = {}
      for (const r of full ? (usage?.byModel ?? []) : recent) {
        const k = modelKey(r)
        const e = groups[k] ?? (groups[k] = { key: k, model: r.model ?? 'default', provider: r.provider, out: 0, ms: 0, turns: 0 })
        e.out += num(r.outputTokens); e.ms += num(r.ms); e.turns += full ? num(r.turns) : 1
      }
      const byModel = Object.values(groups).map((e) => ({ ...e, tps: e.ms > 0 ? e.out / (e.ms / 1000) : 0 })).filter((e) => e.tps > 0).sort((a, b) => b.tps - a.tps).slice(0, 4)
      return { tps: ms > 0 ? out / (ms / 1000) : 0, ratio: input > 0 ? chars / input : 0, chars, out, ms, full, byModel, sample: recent.length }
    }

    /** Data quality: estimated-turn share + which models never report real usage. */
    function qualityView(usage) {
      const t = usage?.total ?? {}
      const groups = {}
      for (const r of usage?.recent ?? []) {
        if (!r.estimated) continue
        const k = modelKey(r)
        groups[k] = (groups[k] ?? 0) + 1
      }
      const byModel = Object.entries(groups).map(([k, n]) => ({ key: k, model: modelName(k), turns: n })).sort((a, b) => b.turns - a.turns).slice(0, 4)
      return { estimated: num(t.estimated), turns: num(t.turns), ratio: pctN(num(t.estimated), num(t.turns)), byModel }
    }

    /** Elapsed vs a provider's single-turn prompt timeout. */
    function timeoutView(f, p) {
      const limit = num(p?.promptTimeoutMs)
      const elapsed = Math.max(0, Date.now() - num(f?.startedAt))
      const ratio = limit > 0 ? elapsed / limit : 0
      return { limit, elapsed, ratio: Math.min(1, ratio), near: limit > 0 && ratio >= 0.8 && ratio < 1, over: limit > 0 && ratio >= 1, remaining: limit > 0 ? Math.max(0, limit - elapsed) : 0 }
    }

    /** One-click report: copyable Markdown summary of the current view (range, compare, top
     *  models, anomalies, slowest requests, data quality). */
    function weeklyReport({ usage, prev, rangeLabel, modelOf = rawModelOf, nameOf = (x) => x, filter, providers }) {
      const t = usage?.total ?? {}
      const tokens = num(t.inputTokens) + num(t.outputTokens)
      const L = [`# ACP 用量报告 · ${rangeLabel}`]
      const fkeys = Object.keys(filter ?? {})
      if (fkeys.length) L.push(`> 筛选：${[filter.provider, filter.model, filter.session].filter(Boolean).join(' / ')}`)
      L.push('', '## 总览',
        `- 轮次：**${n0(t.turns)}**（成功 ${n0(t.ok)} · 失败 ${n0(t.failed)} · 中断 ${n0(t.aborted)} · 成功率 ${pct(t.ok, t.turns)}）`,
        `- Token：输入 ${compact(t.inputTokens)} / 输出 ${compact(t.outputTokens)}，合计 ${compact(tokens)}${num(t.cacheReadTokens) ? `（缓存读 ${compact(t.cacheReadTokens)}）` : ''}`,
        `- 平均耗时 ${num(t.turns) ? dur(num(t.ms) / num(t.turns)) : '-'} · P50 ${dur(usage?.latency?.p50)} · P90 ${dur(usage?.latency?.p90)}`)
      if (num(t.estimated)) L.push(`- 数据质量：${n0(t.estimated)} 轮未上报用量，Token 按字符 ÷ 4 估算（占 ${pct(t.estimated, t.turns)}）`)
      const pv = prev?.total
      if (pv && num(pv.turns) > 0) {
        const d = (c, o) => { const x = num(c), y = num(o); if (!y) return x ? tr('新增') : '持平'; const p = Math.round(((x - y) / y) * 100); return p > 0 ? `+${p}%` : `${p}%` }
        L.push('', '## 环比上期（等长周期）',
          `- 轮次 ${n0(pv.turns)} → ${n0(t.turns)}（${d(t.turns, pv.turns)}）`,
          `- Token ${compact(tokOf(pv))} → ${compact(tokens)}（${d(tokens, tokOf(pv))}）`,
          `- 成功率 ${pct(pv.ok, pv.turns)} → ${pct(t.ok, t.turns)}`,
          `- 平均耗时 ${num(pv.turns) ? dur(num(pv.ms) / num(pv.turns)) : '-'} → ${num(t.turns) ? dur(num(t.ms) / num(t.turns)) : '-'}`)
      }
      const bm = (usage?.byModel ?? []).slice().sort((a, b) => tokOf(b) - tokOf(a)).slice(0, 5)
      if (bm.length) {
        L.push('', '## Top 模型', '| 模型 | 轮次 | 成功率 | Token |', '| --- | ---: | ---: | ---: |')
        for (const m of bm) L.push(`| ${nameOf(m.provider)} / ${modelOf(m.provider, m.model)} | ${n0(m.turns)} | ${pct(m.ok, m.turns)} | ${compact(tokOf(m))} |`)
      }
      const sd = sessionDistView(usage, { metric: 'tokens', group: 'model', nameOf, modelOf })
      if (sd.sessions.length) {
        L.push('', `## 会话 × 模型（${n0(sd.sessionCount)} 个会话 · ${n0(sd.multi)} 个跨模型）`, '| 会话 | 模型分布（按 Token 占比） | Token |', '| --- | --- | ---: |')
        for (const s of sd.sessions.slice(0, 5)) L.push(`| ${s.session ? String(s.session).replace(/^session-/, '').slice(0, 8) : '（无标识）'} | ${s.slices.map((sl) => `${modelOf(sl.provider, sl.model)} ${pct(sl.tokens, s.tokens)}`).join('、')} | ${compact(s.tokens)} |`)
      }
      const errs = usage?.errors ?? []
      if (errs.length) {
        L.push('', '## 异常')
        const ec = errorView(usage)
        if (ec.classes.length) L.push(`- 错误类别：${ec.classes.map((c) => `${c.label} ${n0(c.count)}（${pct(c.count, ec.total)}）`).join(' · ')}`)
        for (const e of errs.slice(0, 5)) L.push(`- \`${e.code}\` × ${n0(e.count)}（${nameOf(e.provider)} / ${modelOf(e.provider, e.model ?? 'default')}，最近 ${fmtTime(e.lastAt)}）：${String(e.message ?? '').slice(0, 120) || '无详情'}`)
      }
      const qv = quotaView(providers, () => '', nameOf)
      const qrows = qv.rows.filter((r) => r.status === 'ok' || r.status === 'error')
      if (qrows.length) {
        L.push('', '## CLI 用量/额度探测（非账户余额）')
        for (const r of qrows) L.push(`- ${r.name}：${r.detail}${r.source ? `（${r.source}）` : ''}`)
      }
      const slow = latencyView(usage).slow
      if (slow.length) {
        L.push('', `## 最慢请求（近 ${(usage?.recent ?? []).length} 轮窗口）`)
        for (const r of slow) L.push(`- ${fmtTime(r.at)} · ${nameOf(r.provider)} / ${modelOf(r.provider, r.model ?? 'default')} · ${dur(r.ms)}`)
      }
      L.push('', `> 生成于 ${fmtTime(Date.now())} · dsh-llm-acp`)
      return (isEn() ? L.map((x) => trText(String(x))) : L).join('\n')
    }

    // ── chart export: standalone SVG / PNG ──
    function downloadBlob(blob, name) {
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = name
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 5000)
    }
    /** Resolve CSS variables / inherited styles into inline styles so the exported file renders
     *  identically outside the console. */
    function chartMarkup(svg) {
      const clone = svg.cloneNode(true)
      clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
      const live = [svg, ...svg.querySelectorAll('*')]
      const copy = [clone, ...clone.querySelectorAll('*')]
      for (let i = 0; i < live.length; i++) {
        const cs = getComputedStyle(live[i])
        const el = copy[i]
        el.removeAttribute('class')
        for (const p of ['fill', 'stroke', 'opacity', 'fillOpacity', 'strokeOpacity', 'fontFamily', 'fontSize', 'fontWeight']) el.style[p] = cs[p]
      }
      return new XMLSerializer().serializeToString(clone)
    }
    function exportChart(svg, kind, name) {
      if (!svg || typeof XMLSerializer === 'undefined' || typeof document === 'undefined') return
      const markup = chartMarkup(svg)
      if (kind === 'svg') { downloadBlob(new Blob([markup], { type: 'image/svg+xml;charset=utf-8' }), `${name}.svg`); return }
      const img = new Image()
      img.onload = () => {
        const scale = 2
        const canvas = document.createElement('canvas')
        canvas.width = Math.max(1, svg.width.baseVal.value) * scale
        canvas.height = Math.max(1, svg.height.baseVal.value) * scale
        const ctx = canvas.getContext('2d')
        ctx.scale(scale, scale)
        ctx.drawImage(img, 0, 0)
        canvas.toBlob((b) => { if (b) downloadBlob(b, `${name}.png`) }, 'image/png')
      }
      img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`
    }

    /** Day drill-down: exact day payload when the host supports from/to, otherwise the turns
     *  of that day inside the recent log window. */
    function dayDrill(date, payload, recent) {
      const exact = payload?.from !== undefined
      const u = exact ? payload.usage : null
      const rows = exact ? (u?.recent ?? []) : (recent ?? []).filter((r) => dateStr(num(r.at)) === date)
      const hours = exact ? (u?.hours ?? Array.from({ length: 24 }, () => 0))
        : Array.from({ length: 24 }, (_, i) => rows.filter((r) => new Date(num(r.at)).getHours() === i).length)
      const total = exact ? (u?.total ?? {}) : rows.reduce((a, r) => ({
        turns: a.turns + 1, ok: a.ok + (r.ok ? 1 : 0),
        failed: a.failed + (!r.ok && !(r.aborted || r.code === 'DISPOSED') ? 1 : 0),
        inputTokens: a.inputTokens + num(r.inputTokens), outputTokens: a.outputTokens + num(r.outputTokens),
      }), { turns: 0, ok: 0, failed: 0, inputTokens: 0, outputTokens: 0 })
      const sess = {}
      for (const r of rows) {
        const k = r.session ?? ''
        const e = sess[k] ?? (sess[k] = { session: k, turns: 0, tokens: 0, provider: r.provider, cwd: r.cwd, lastAt: 0 })
        e.turns++; e.tokens += num(r.inputTokens) + num(r.outputTokens); e.lastAt = Math.max(e.lastAt, num(r.at))
        if (r.cwd) e.cwd = r.cwd
      }
      const sessions = Object.values(sess).sort((a, b) => b.tokens - a.tokens)
      return { exact, hours, total, rows, sessions }
    }

    /** Session × model distribution: per-session slices ranked by the chosen metric, plus a
     *  global key ranking (top 6 + 其他) shared by the legend, bars and matrix columns. Uses the
     *  host's bySession buckets (full range); falls back to the recent log window on old hosts. */
    function sessionDistView(usage, { metric = 'tokens', group = 'model', colorOf = () => C_OTHER, nameOf = (x) => x, modelOf = rawModelOf } = {}) {
      const full = Array.isArray(usage?.bySession)
      const val = (s) => (metric === 'turns' ? num(s.turns) : num(s.tokens))
      let sessions
      if (full) {
        sessions = usage.bySession.map((s) => ({
          session: s.session ?? '', cwd: s.cwd ?? '', turns: num(s.turns), tokens: tokOf(s), lastAt: num(s.lastAt),
          slices: Object.entries(s.models ?? {}).map(([k, v]) => ({ key: k, provider: providerOfKey(k), model: modelName(k), turns: num(v?.turns), tokens: num(v?.inputTokens) + num(v?.outputTokens) })),
        }))
      } else {
        const groups = new Map()
        for (const r of usage?.recent ?? []) {
          const k = r.session ?? ''
          if (!groups.has(k)) groups.set(k, [])
          groups.get(k).push(r)
        }
        sessions = [...groups.entries()].map(([k, rows]) => {
          const s = summarizeSession(rows)
          return {
            session: k, cwd: rows.find((r) => r.cwd)?.cwd ?? '', turns: s.turns, tokens: s.inputTokens + s.outputTokens, lastAt: s.lastAt,
            slices: sessionModels(rows).map((m) => ({ key: `${m.provider}/${m.model}`, provider: m.provider, model: m.model, turns: m.turns, tokens: m.inputTokens + m.outputTokens })),
          }
        })
      }
      if (group === 'provider') {
        for (const s of sessions) {
          const m = new Map()
          for (const sl of s.slices) {
            const e = m.get(sl.provider) ?? { key: sl.provider, provider: sl.provider, model: '', turns: 0, tokens: 0 }
            e.turns += sl.turns; e.tokens += sl.tokens
            m.set(sl.provider, e)
          }
          s.slices = [...m.values()]
        }
      }
      for (const s of sessions) {
        s.slices = s.slices.filter((sl) => val(sl) > 0).sort((a, b) => val(b) - val(a))
        s.value = s.slices.reduce((sum, sl) => sum + val(sl), 0)
      }
      sessions = sessions.filter((s) => s.value > 0).sort((a, b) => b.value - a.value || b.turns - a.turns)
      const totals = new Map()
      for (const s of sessions) for (const sl of s.slices) {
        const e = totals.get(sl.key) ?? { key: sl.key, provider: sl.provider, model: sl.model, value: 0, turns: 0 }
        e.value += val(sl); e.turns += sl.turns
        totals.set(sl.key, e)
      }
      const ranked = [...totals.values()].sort((a, b) => b.value - a.value)
      const rest = ranked.slice(6)
      const keys = ranked.slice(0, 6).map((e, i) => ({ ...e, label: group === 'provider' ? nameOf(e.provider) : modelOf(e.provider, e.model), color: group === 'provider' ? colorOf(e.provider) : PALETTE[i % PALETTE.length] }))
      // Same display name offered by two providers → append the provider so they stay distinguishable.
      const labelCount = {}
      for (const k of keys) labelCount[k.label] = (labelCount[k.label] ?? 0) + 1
      for (const k of keys) if (labelCount[k.label] > 1) k.label = `${k.label} · ${nameOf(k.provider)}`
      if (rest.length) keys.push({ key: '__other__', provider: '', model: '', label: `其他 ${rest.length}`, value: rest.reduce((s, e) => s + e.value, 0), turns: rest.reduce((s, e) => s + e.turns, 0), color: C_OTHER, rest: rest.map((e) => e.key) })
      for (const s of sessions) {
        s.byKey = {}
        for (const sl of s.slices) s.byKey[sl.key] = (s.byKey[sl.key] ?? 0) + val(sl)
        if (rest.length) s.byKey.__other__ = rest.reduce((sum, e) => sum + num(s.byKey[e.key]), 0)
      }
      return {
        full, metric, group, sessions, keys,
        multi: sessions.filter((s) => s.slices.length > 1).length,
        sessionCount: full ? Math.max(num(usage.sessionCount), sessions.length) : sessions.length,
        totalValue: sessions.reduce((s, x) => s + x.value, 0),
      }
    }

    const SD_METRICS = [['tokens', 'Token'], ['turns', '轮次']]
    const SD_GROUPS = [['model', '按模型'], ['provider', '按提供方']]
    const SD_VIEWS = [['bars', '条形图'], ['matrix', '矩阵表']]
    /** Which sessions used which models: stacked per-session bars or a session × model matrix.
     *  Clicking a segment / cell cross-filters the whole page by session + model (or provider). */
    function SessionDistCard({ usage, colorOf, nameOf, modelOf = rawModelOf, sessText = (id) => sess(id), sessTitle = () => undefined, metric: metricProp, group: groupProp, view: viewProp, onMetric, onGroup, onView, filter, onPickCell, onPickSession, onPickKey, card }) {
      const [metricLocal, setMetricLocal] = useState('tokens')
      const [groupLocal, setGroupLocal] = useState('model')
      const [viewLocal, setViewLocal] = useState('bars')
      const metric = metricProp ?? metricLocal
      const group = groupProp ?? groupLocal
      const view = viewProp ?? viewLocal
      const setMetric = onMetric ?? setMetricLocal
      const setGroup = onGroup ?? setGroupLocal
      const setView = onView ?? setViewLocal
      const plotRef = useRef(null)
      const [W, setW] = useState(560)
      useEffect(() => {
        const el = plotRef.current
        if (!el) return undefined
        const measure = () => { const w = Math.round(el.getBoundingClientRect().width); if (w > 0) setW(w) }
        measure()
        if (typeof ResizeObserver !== 'undefined') {
          const ro = new ResizeObserver(measure)
          ro.observe(el)
          return () => ro.disconnect()
        }
        window.addEventListener('resize', measure)
        return () => window.removeEventListener('resize', measure)
      }, [])
      const dv = sessionDistView(usage, { metric, group, colorOf, nameOf, modelOf })
      const shown = dv.sessions.slice(0, 10)
      const unit = metric === 'turns' ? '轮' : 'Token'
      const fmt = (v) => (metric === 'turns' ? n0(v) : compact(v))
      const seg = (opts, cur, set, label) => h('div', { className: 'acp-seg', role: 'tablist', 'aria-label': label }, ...opts.map(([v, text]) => h('button', { key: v, type: 'button', role: 'tab', 'aria-selected': String(cur === v), className: cur === v ? 'on' : '', onClick: () => set(v) }, text)))
      const cellPick = (s, k) => {
        if (k === '__other__') { onPickSession?.(s.session); return }
        onPickCell?.(s.session, k, group)
      }
      const activeCell = (s, k) => {
        if (!filter?.session || filter.session !== s.session) return false
        if (k === '__other__') return !filter.provider
        return group === 'provider' ? filter.provider === k && !filter.model : filter.provider === providerOfKey(k) && filter.model === modelName(k)
      }
      const doExport = (kind) => exportChart(plotRef.current?.querySelector('svg'), kind, `acp-sessions-${dateStr(Date.now())}`)
      const maxCell = Math.max(1, ...shown.flatMap((s) => dv.keys.map((k) => num(s.byKey[k.key]))))

      const PL = 150, PR = 66, rowH = 30
      const barW = Math.max(40, W - PL - PR)
      const H = shown.length * rowH + 6
      const bars = h('div', { className: 'acp-plot', ref: plotRef },
        h('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: 'img', 'aria-label': '会话模型分布条形图', style: { display: 'block', maxWidth: '100%', height: 'auto' } },
          ...shown.flatMap((s, i) => {
            const y = i * rowH + 5
            const label = sessText(s.session, s.cwd)
            const out = [
              h('text', { key: `l${i}`, x: 0, y: y + 12, fontSize: 11, fill: 'var(--acp-fg)', className: 'acp-sdlab', onClick: onPickSession && s.session ? () => onPickSession(s.session) : undefined },
                label.length > 20 ? `${label.slice(0, 19)}…` : label,
                h('title', null, `${sessTitle(s.session, s.cwd) ?? label} · 点击只看此会话`)),
              h('rect', { key: `t${i}`, x: PL, y, width: barW, height: 16, rx: 3, style: { fill: 'var(--acp-sub)' } }),
              h('text', { key: `v${i}`, x: W - 4, y: y + 12, textAnchor: 'end', fontSize: 10.5, style: { fill: 'var(--acp-muted)' } }, fmt(s.value)),
            ]
            let acc = 0
            for (const k of dv.keys) {
              const v = num(s.byKey[k.key])
              if (v <= 0) continue
              const w = (v / s.value) * barW
              out.push(h('rect', {
                key: `s${i}-${k.key}`, x: PL + acc, y, width: Math.max(0.6, w - 1), height: 16, rx: 2,
                className: 'acp-sdseg', style: { fill: k.color, stroke: activeCell(s, k.key) ? 'var(--acp-fg)' : 'none' }, strokeWidth: 1.4,
                onClick: () => cellPick(s, k.key),
              }, h('title', null, `${label} · ${k.label}：${fmt(v)} ${unit}（${pct(v, s.value)}）· 点击筛选`)))
              acc += w
            }
            return out
          })))

      const matrix = h('div', { className: 'acp-scroll' }, h('table', { className: 'acp-table acp-mx' },
        h('thead', null, h('tr', null,
          h('th', { key: 'sess' }, tr('会话')),
          ...dv.keys.map((k) => h('th', { key: k.key, className: 'num', title: k.key === '__other__' ? '其余模型合计' : group === 'provider' ? k.provider : `${k.provider}/${k.model}` }, h('i', { className: 'dot', style: { background: k.color } }), k.label)),
          h('th', { key: 'sum', className: 'num' }, '合计'))),
        h('tbody', null, ...shown.map((s) => h('tr', { key: s.session || 'none' },
          h('td', null, s.session
            ? h('button', { type: 'button', className: 'acp-link', title: sessTitle(s.session, s.cwd), onClick: () => onPickSession?.(s.session) }, sessText(s.session, s.cwd))
            : sessText(s.session, s.cwd)),
          ...dv.keys.map((k) => {
            const v = num(s.byKey[k.key])
            return h('td', {
              key: k.key, className: `num cell${activeCell(s, k.key) ? ' sel' : ''}`,
              style: v > 0 ? { background: `color-mix(in srgb, ${k.color} ${Math.round(8 + (v / maxCell) * 55)}%, transparent)` } : undefined,
              title: v > 0 ? `${sessText(s.session, s.cwd)} · ${k.label}：${fmt(v)} ${unit} · 点击筛选全页` : undefined,
              onClick: v > 0 ? () => cellPick(s, k.key) : undefined,
            }, v > 0 ? fmt(v) : '·')
          }),
          h('td', { key: 'sum', className: 'num' }, h('b', null, fmt(s.value))))))))

      return h(Card, { className: 's12', title: '会话 × 模型分布', sub: '哪个会话用了哪些模型 · 点击筛选全页', ...card },
        h('div', { className: 'acp-tt' },
          h('span', { className: 'acp-tt-l' }, '指标'), seg(SD_METRICS, metric, setMetric, '分布指标'),
          h('span', { className: 'acp-tt-l' }, '分组'), seg(SD_GROUPS, group, setGroup, '分布分组'),
          h('span', { className: 'acp-sp' }),
          seg(SD_VIEWS, view, setView, '分布视图'),
          view === 'bars' ? h(Fragment, null,
            h('button', { type: 'button', className: 'acp-btn', title: tr('把当前图表存为 SVG 文件'), onClick: () => doExport('svg') }, 'SVG'),
            h('button', { type: 'button', className: 'acp-btn', title: tr('把当前图表存为 PNG 图片（2 倍清晰度）'), onClick: () => doExport('png') }, 'PNG')) : null),
        dv.sessions.length ? h(Fragment, null,
          view === 'bars' ? bars : matrix,
          h('div', { className: 'acp-legend wrap' }, ...dv.keys.map((k) => (k.key === '__other__'
            ? h('span', { key: k.key, className: 'acp-lg', style: { cursor: 'default' }, title: '其余模型合计' }, h('i', { style: { background: k.color } }), `${k.label} · ${fmt(k.value)}`)
            : h('button', { key: k.key, type: 'button', className: 'acp-lg', title: `${k.label} · 点击让全页只看这个${group === 'provider' ? tr('提供方') : '模型'}`, onClick: () => onPickKey?.(k.key, group) }, h('i', { style: { background: k.color } }), `${k.label} · ${fmt(k.value)}`)))),
          h('div', { className: 'acp-note' }, `${n0(dv.sessionCount)} 个会话 · ${n0(dv.multi)} 个用了多${group === 'provider' ? tr('提供方') : '模型'} · 合计 ${fmt(dv.totalValue)} ${unit}${dv.sessionCount > shown.length ? ` · 显示前 ${shown.length} 个` : ''}`),
          !dv.full ? h('div', { className: 'acp-note', style: { color: 'var(--acp-warn)' } }, '宿主未更新：会话分布仅统计最近 100 轮日志窗口内的记录，重启一次 DSH 后按完整范围统计。') : null)
          : h(Empty, { text: '所选范围内还没有会话用量' }))
    }

    /** Latency distribution card (s4). */
    function LatencyCard({ usage, colorOf, nameOf, modelOf = rawModelOf, card }) {
      const v = latencyView(usage)
      const base = Math.max(1, v.max, v.p90, v.p50)
      const kv = (l, val) => h('div', { key: l }, h('div', { className: 'l' }, l), h('div', { className: 'v' }, dur(val)))
      return h(Card, { className: 's4', title: '延迟分布', sub: '成功轮次', ...card },
        v.sample || v.max ? h(Fragment, null,
          h('div', { className: 'acp-lat-k' }, kv('P50', v.p50), kv('P90', v.p90), kv('最慢', v.max)),
          h('div', { className: 'acp-lat-track' },
            h('i', { style: { width: `${(v.p50 / base) * 100}%` } }),
            v.p90 > 0 ? h('u', { className: 'p90', style: { left: `${Math.min(99, (v.p90 / base) * 100)}%` } }) : null),
          h('div', { className: 'acp-ll' }, h('span', null, '0'), h('span', null, `P90 ${dur(v.p90)} · 最慢 ${dur(v.max)}`)),
          v.p99 > 0 ? h('div', { className: 'acp-note', style: { marginTop: 0, marginBottom: 4 } }, `近 ${v.sample} 轮 P99 ${dur(v.p99)}`) : null,
          v.slow.length ? h(Fragment, null,
            h('div', { className: 'acp-sub-h' }, '最慢的轮次'),
            h('div', { className: 'acp-mini-list' }, ...v.slow.map((r, i) => h('div', { key: `${r.at}-${i}`, className: 'r', title: `${r.provider}/${r.model ?? 'default'} · ${fmtTime(r.at)}` },
              h(Prov, { color: colorOf(r.provider), name: nameOf(r.provider), model: modelOf(r.provider, r.model ?? 'default') }),
              h('b', null, dur(r.ms)))))) : null,
          v.tail.length ? h(Fragment, null,
            h('div', { className: 'acp-sub-h' }, `按模型 P90 · 近 ${v.sample} 轮`),
            h('div', { className: 'acp-mini-list' }, ...v.tail.map((m) => h('div', { key: m.key, className: 'r' },
              h('span', { className: 'nm', title: m.key }, modelOf(m.provider, m.model), h('small', { style: { color: 'var(--acp-muted)', marginLeft: 4 } }, `${m.turns} 轮`)),
              h('span', { className: 'bar' }, h('i', { style: { width: `${Math.max(4, (m.p90 / base) * 100)}%` } })),
              h('b', null, dur(m.p90)))))) : null)
          : h(Empty, { text: '所选范围内还没有成功轮次' }))
    }

    /** Cache efficiency card (s4). */
    function CacheCard({ usage, modelOf = rawModelOf, card }) {
      const v = cacheView(usage)
      return h(Card, { className: 's4', title: '缓存效率', sub: '读缓存占比', ...card },
        v.read + v.input > 0 ? h(Fragment, null,
          h('div', { className: 'acp-big' }, h('span', { className: 'v' }, `${v.ratio}%`), h('span', { className: 'u' }, '缓存读 / 输入总量')),
          h('div', { className: 'acp-meter' }, h('i', { style: { width: `${v.ratio}%`, background: 'var(--acp-out)' } })),
          h('div', { className: 'acp-note', style: { marginTop: 6 } }, `缓存读 ${compact(v.read)} · 实际输入 ${compact(v.input)} Token`),
          v.days.some((x) => x > 0) ? h(Fragment, null,
            h('div', { className: 'acp-sub-h' }, '按天缓存读'),
            h(Spark, { values: v.days, color: C_OUT })) : null,
          h('div', { className: 'acp-kv2' },
            h('div', null, h('div', { className: 'l' }, '缓存写 Token'), h('div', { className: 'v' }, compact(v.write))),
            h('div', null, h('div', { className: 'l' }, '字符数'), h('div', { className: 'v' }, compact(v.chars)))),
          v.byModel.length ? h(Fragment, null,
            h('div', { className: 'acp-sub-h' }, `按模型命中率 · 近 ${v.sample} 轮`),
            h('div', { className: 'acp-mini-list' }, ...v.byModel.slice(0, 3).map((m) => h('div', { key: m.key, className: 'r' },
              h('span', { className: 'nm', title: m.key }, modelOf(m.provider, m.model)),
              h('span', { className: 'bar' }, h('i', { style: { width: `${Math.max(2, m.ratio)}%` } })),
              h('b', null, `${m.ratio}%`))))) : null,
          h('div', { className: 'acp-note' }, v.full
            ? `缓存写 / 字符数为所选范围全量聚合${v.withWrite ? ` · 近 ${v.sample} 轮中 ${v.withWrite} 轮有缓存写` : ''}。`
            : `缓存写 / 字符数仅统计最近 ${v.sample} 条日志（后端未聚合该字段）${v.withWrite ? ` · ${v.withWrite} 轮有缓存写` : ''}。`))
          : h(Empty, { text: '所选范围内还没有缓存读记录' }))
    }

    /** Relative credit consumption card (s4). */
    function CreditCard({ providers, byModel, colorOf, nameOf, modelOf = rawModelOf, card }) {
      const v = creditView(providers, byModel)
      const top = v.rows.slice(0, 6)
      const max = Math.max(1, ...top.map((r) => r.credit))
      return h(Card, { className: 's4', title: '相对积分消耗', sub: '倍率 × Token', ...card },
        v.rows.length ? h(Fragment, null,
          h('div', { className: 'acp-big' }, h('span', { className: 'v' }, compact(v.total)), h('span', { className: 'u' }, '相对单位')),
          h('div', { className: 'acp-cr' }, ...top.map((r, i) => h('div', { key: r.key, className: 'row' },
            h('span', { className: 'no' }, String(i + 1)),
            h('span', { className: 'nm', title: r.key }, modelOf(r.provider, r.model), h('small', null, `${nameOf(r.provider)} · ${r.rate ?? '1x'}`)),
            h('span', { className: 'val' }, compact(r.credit)),
            h('span', { className: 'track' }, h('i', { style: { width: `${Math.max(2, (r.credit / max) * 100)}%`, background: colorOf(r.provider) } }))))),
          h('div', { className: 'acp-note' }, `按 CLI 模型倍率 × Token 估算，仅供参考、非实际金额。${v.unknown ? ` ${v.unknown} 个模型未标注倍率，按 1x 计入。` : ''}`))
          : h(Empty, { text: tr('所选范围内还没有调用记录') }))
    }

    /** Characters & throughput card (s4). */
    function ThroughputCard({ usage, modelOf = rawModelOf, card }) {
      const v = throughputView(usage)
      const tps = (x) => (x >= 100 ? n0(Math.round(x)) : x.toFixed(1))
      return h(Card, { className: 's4', title: '字符与吞吐', sub: '输出 Token / 秒', ...card },
        v.ms > 0 || v.chars > 0 ? h(Fragment, null,
          h('div', { className: 'acp-big' }, h('span', { className: 'v' }, tps(v.tps)), h('span', { className: 'u' }, 'Token/秒 · 输出')),
          h('div', { className: 'acp-kv2' },
            h('div', null, h('div', { className: 'l' }, '字符 / 输入 Token'), h('div', { className: 'v' }, v.ratio > 0 ? v.ratio.toFixed(2) : '-')),
            h('div', null, h('div', { className: 'l' }, '字符总量'), h('div', { className: 'v' }, compact(v.chars)))),
          v.byModel.length ? h(Fragment, null,
            h('div', { className: 'acp-sub-h' }, `按模型吞吐 · ${v.full ? '全量' : `近 ${v.sample} 轮`}`),
            h('div', { className: 'acp-mini-list' }, ...v.byModel.map((m) => h('div', { key: m.key, className: 'r', title: `${m.key} · ${m.turns} 轮` },
              h('span', { className: 'nm' }, modelOf(m.provider, m.model)),
              h('b', null, `${tps(m.tps)} t/s`))))) : null,
          h('div', { className: 'acp-note' }, `吞吐 = 输出 Token ÷ 轮次总耗时${v.full ? '' : `，仅统计最近 ${v.sample} 条日志（后端未聚合该字段）`}。估算轮次按字符 ÷ 4 计。`))
          : h(Empty, { text: tr('所选范围内还没有调用记录') }))
    }

    // ── per-model TPS trend (/api/llm-acp.tps), duration buckets, projects, session depth ──
    const TPS_WINS = [['day', '天'], ['week', '周'], ['month', '月']]
    const TPS_MODES = [['turn', '整轮'], ['gen', '生成']]
    const rateFmt = (x) => (num(x) >= 100 ? n0(Math.round(num(x))) : num(x).toFixed(1))
    /** Merge the host's 5-minute points into `step` buckets from their sums (exact, not averaged). */
    function mergeTps(points, step, gen) {
      const by = new Map()
      for (const p of points ?? []) {
        const t = Math.floor(num(p.t) / step) * step
        let b = by.get(t)
        if (!b) by.set(t, (b = { t, out: 0, ms: 0, genOut: 0, genMs: 0, turns: 0, estimated: 0 }))
        b.out += num(p.out); b.ms += num(p.ms); b.genOut += num(p.genOut); b.genMs += num(p.genMs); b.turns += num(p.turns); b.estimated += num(p.estimated)
      }
      return [...by.values()].sort((a, b) => a.t - b.t)
        .map((b) => ({ ...b, v: gen ? (b.genMs > 0 ? b.genOut / (b.genMs / 1000) : null) : (b.ms > 0 ? b.out / (b.ms / 1000) : null) }))
        .filter((b) => b.v !== null)
    }
    function TpsCard({ query, reloadKey, ttft, modelOf = rawModelOf, card }) {
      const [win, setWin] = useState('day')
      // Until the user picks a window, widen 天 → 周 → 月 when the narrower one has no data.
      const [autoWin, setAutoWin] = useState(true)
      const pickWin = (v) => { setAutoWin(false); setWin(v) }
      const [mode, setMode] = useState('turn')
      const [hidden, setHidden] = useState({})
      const [res, setRes] = useState(null)
      const [err, setErr] = useState('')
      useEffect(() => {
        let off = false
        getJson(`${R.tps}?window=${win}${query ? `&${query}` : ''}`).then((j) => {
          if (off) return
          if (autoWin && !(j.models ?? []).length && win !== 'month') { setWin(win === 'day' ? 'week' : 'month'); return }
          setRes(j); setErr('')
        }, (e) => { if (!off) setErr(String(e?.message ?? e)) })
        return () => { off = true }
      }, [win, query, reloadKey])
      // Month: 8640 five-minute buckets would be unreadable; merged into hours for drawing.
      const step = win === 'month' ? 3_600_000 : num(res?.step) || 300_000
      const genOk = (res?.models ?? []).some((m) => m.genTps !== undefined)
      const gen = mode === 'gen' && genOk
      const series = (res?.models ?? []).slice(0, 8).map((m, i) => ({ ...m, color: PALETTE[i % PALETTE.length], pts: mergeTps(m.points, step, gen) }))
      const vis = series.filter((s) => !hidden[s.key] && s.pts.length)
      const since = num(res?.since)
      const until = num(res?.until)
      const W = 640, H = 190, PL = 38, PR = 10, PT = 10, PB = 22
      const max = Math.max(1, ...vis.flatMap((s) => s.pts.map((p) => p.v))) * 1.1
      const X = (t) => PL + ((t + step / 2 - since) / Math.max(1, until - since)) * (W - PL - PR)
      const Y = (v) => PT + (1 - v / max) * (H - PT - PB)
      const tickFmt = (t) => { const d = new Date(t); return win === 'day' ? `${pad(d.getHours())}:${pad(d.getMinutes())}` : `${pad(d.getMonth() + 1)}-${pad(d.getDate())}` }
      const ticks = until > since ? [0, 0.25, 0.5, 0.75, 1].map((f) => since + f * (until - since)) : []
      const pathOf = (pts) => pts.map((p, i) => `${i === 0 || p.t - pts[i - 1].t > step * 1.5 ? 'M' : 'L'}${X(p.t).toFixed(1)},${Y(p.v).toFixed(1)}`).join('')
      const turns = vis.reduce((a, s) => a + s.pts.reduce((b, p) => b + p.turns, 0), 0)
      const any = series.some((s) => s.pts.length)
      const seg = (opts, cur, set, label, disabledOf) => h('div', { className: 'acp-seg mini', role: 'tablist', 'aria-label': label },
        ...opts.map(([v, text]) => {
          const dis = disabledOf ? disabledOf(v) : false
          return h('button', { key: v, type: 'button', role: 'tab', 'aria-selected': String(cur === v), className: cur === v ? 'on' : '', disabled: dis, title: dis ? '还没有记录首字时间的轮次（新调用才有）' : undefined, onClick: () => set(v) }, text)
        }))
      const right = h('div', { style: { display: 'flex', alignItems: 'center', gap: 6, marginLeft: 'auto', flexWrap: 'wrap' } },
        seg(TPS_MODES, gen ? 'gen' : 'turn', setMode, 'TPS 口径', (v) => v === 'gen' && !genOk),
        seg(TPS_WINS, win, pickWin, 'TPS 时间窗'))
      const winText = win === 'day' ? '最近一天' : win === 'week' ? '最近一周' : '最近一个月'
      return h(Card, { className: 's8', title: '模型 TPS 趋势', right, ...card },
        err ? h('div', { className: 'acp-note', style: { color: 'var(--acp-err)' } }, /404/.test(err) ? tr('宿主还是旧版本：重启一次 DSH 后可用') : err) : null,
        !res && !err ? h('div', { className: 'acp-skel', style: { height: 190 } }) : null,
        res && !any ? h(Empty, { text: `${winText}没有成功且有输出的轮次` }) : null,
        res && any ? h('div', { className: 'acp-tps' },
          h('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `模型 TPS 趋势 · ${winText}` },
            ...[0, 0.5, 1].map((f) => h('g', { key: `y${f}` },
              h('line', { className: 'gl', x1: PL, x2: W - PR, y1: Y(max * f), y2: Y(max * f) }),
              h('text', { className: 'ax', x: PL - 5, y: Y(max * f) + 3, textAnchor: 'end' }, rateFmt(max * f)))),
            ...ticks.map((t, i) => h('text', { key: `x${i}`, className: 'ax', x: PL + (i / 4) * (W - PL - PR), y: H - 6, textAnchor: i === 0 ? 'start' : i === 4 ? 'end' : 'middle' }, tickFmt(t))),
            ...vis.map((s) => h('g', { key: s.key },
              h('path', { d: pathOf(s.pts), fill: 'none', stroke: s.color, strokeWidth: 1.8, strokeLinejoin: 'round', strokeLinecap: 'round' }),
              ...s.pts.map((p) => h('circle', { key: p.t, cx: X(p.t), cy: Y(p.v), r: s.pts.length > 60 ? 1.8 : 2.8, fill: p.estimated ? 'var(--acp-card)' : s.color, stroke: s.color, strokeWidth: 1.2 },
                h('title', null, `${modelOf(s.provider, s.model)} · ${fmtTime(p.t).slice(0, 11)}${win === 'month' ? ' 起 1 小时' : ''} · ${rateFmt(p.v)} t/s · ${p.turns} 轮${p.estimated ? ` · 其中 ${p.estimated} 轮按字符估算` : ''}`)))))),
          h('div', { className: 'acp-lg' }, ...series.map((s) => {
            const avg = gen ? s.genTps : s.tps
            return h('button', { key: s.key, type: 'button', className: hidden[s.key] ? 'off' : '', disabled: !s.pts.length, 'aria-pressed': String(!hidden[s.key]), title: `${s.key} · ${s.turns} 轮${s.ttft ? ` · 首字 P50 ${dur(s.ttft.p50)}` : ''} · 点击显示 / 隐藏`, onClick: () => setHidden((x) => ({ ...x, [s.key]: !x[s.key] })) },
              h('i', { style: { background: s.color } }), h('span', null, modelOf(s.provider, s.model)), avg !== undefined ? h('b', null, `${rateFmt(avg)} t/s`) : null)
          }))) : null,
        res ? h('div', { className: 'acp-note' },
          `${win === 'month' ? '按 1 小时合并' : '5 分钟一格'} · 共 ${n0(turns)} 轮 · `,
          gen ? '生成 TPS = 输出 Token ÷（耗时 − 首字时间），只统计记录了首字时间的轮次' : '整轮 TPS = 输出 Token ÷ 整轮耗时，含 CLI 跑工具的时间，比纯生成速度低',
          ` · 首字时间${num(ttft?.count) ? ` P50 ${dur(ttft.p50)} · P90 ${dur(ttft.p90)}（${n0(ttft.count)} 轮）` : '：新调用的轮次才会记录'}`,
          ' · 空心点含估算 Token') : null)
    }

    function DurationCard({ usage, colorOf, nameOf, card }) {
      const bins = usage?.durations ?? []
      const total = bins.reduce((a, b) => a + num(b.count), 0)
      const max = Math.max(1, ...bins.map((b) => num(b.count)))
      const top = bins.reduce((a, b) => (num(b.count) > num(a?.count) ? b : a), undefined)
      const provs = [...new Set(bins.flatMap((b) => Object.keys(b.models ?? {}).map(providerOfKey)))]
      return h(Card, { className: 's4', title: '耗时分布', sub: '成功轮次 · 按提供方着色', ...card },
        total ? h(Fragment, null,
          ...bins.map((b) => h('div', { key: b.label, className: 'acp-drow' },
            h('span', null, b.label),
            h('div', { className: 'acp-hbar' }, num(b.count) ? h('div', { className: 'fill', style: { width: `${(num(b.count) / max) * 100}%` } },
              ...Object.entries(b.models ?? {}).map(([k, c]) => h('i', { key: k, title: `${k} · ${c} 轮`, style: { flex: c, background: colorOf(providerOfKey(k)) } }))) : null),
            h('b', null, n0(b.count), h('small', null, pct(b.count, total))))),
          provs.length ? h('div', { className: 'acp-legend wrap' }, ...provs.map((pid) => h('span', { key: pid }, h('i', { style: { background: colorOf(pid) } }), nameOf(pid)))) : null,
          h('div', { className: 'acp-note' }, `最常见 ${top?.label ?? '-'}（${pct(top?.count, total)}）· P50 ${dur(usage?.latency?.p50)} · P90 ${dur(usage?.latency?.p90)}`))
          : h(Empty, { text: usage?.durations ? '所选范围内还没有成功的轮次' : tr('宿主还是旧版本：重启一次 DSH 后可用') }))
    }

    const baseOf = (p) => { const s = String(p ?? '').replace(/\/+$/, ''); return s ? s.split('/').pop() || s : '' }
    function ProjectCard({ usage, card }) {
      const rows = usage?.byProject ?? []
      const max = Math.max(1, ...rows.map(tokOf))
      return h(Card, { className: 's4', title: '项目排行', sub: `按 Token · ${n0(usage?.projectCount ?? rows.length)} 个目录`, ...card },
        rows.length ? h(Fragment, null,
          h('div', { className: 'acp-mini-list' }, ...rows.slice(0, 8).map((p, i) => h('div', { key: p.cwd || `-${i}`, className: 'r', title: `${p.cwd || '未记录工作目录'}\n${n0(p.turns)} 轮 · ${n0(p.sessions)} 个会话 · ${n0(tokOf(p))} Token` },
            h('span', { style: { width: 14, flex: 'none', color: 'var(--acp-faint)', fontVariantNumeric: 'tabular-nums' } }, i + 1),
            h('span', { className: 'nm', style: { color: 'var(--acp-fg)' } }, baseOf(p.cwd) || '（未记录目录）'),
            h('small', { style: { flex: 'none', color: 'var(--acp-faint)' } }, `${n0(p.sessions)} 会话 · ${n0(p.turns)} 轮`),
            h('span', { className: 'bar' }, h('i', { style: { width: `${(tokOf(p) / max) * 100}%`, background: 'var(--acp-in)' } })),
            h('b', null, compact(tokOf(p)))))),
          h('div', { className: 'acp-note' }, '目录 = 会话的工作目录，悬停看完整路径。'))
          : h(Empty, { text: usage?.byProject ? tr('所选范围内还没有调用记录') : tr('宿主还是旧版本：重启一次 DSH 后可用') }))
    }

    function DepthCard({ usage, card }) {
      const d = usage?.depth
      const grow = (d?.byIndex ?? []).filter((b) => b.count > 0)
      const gmax = Math.max(1, ...grow.map((b) => b.avgIn))
      return h(Card, { className: 's4', title: '会话深度', sub: `${n0(d?.sessions)} 个会话`, ...card },
        d && d.sessions ? h(Fragment, null,
          h('div', { className: 'acp-big' }, h('span', { className: 'v' }, d.avgTurns.toFixed(1)), h('span', { className: 'u' }, `轮 / 会话 · 最长 ${n0(d.maxTurns)} 轮`)),
          h('div', { className: 'acp-kv2' },
            h('div', null, h('div', { className: 'l' }, '单轮输入'), h('div', { className: 'v' }, compact(d.avgIn))),
            h('div', null, h('div', { className: 'l' }, '单轮输出 · 输入:输出'), h('div', { className: 'v' }, compact(d.avgOut), h('small', { style: { color: 'var(--acp-muted)', fontWeight: 400, marginLeft: 6 } }, d.ratio > 0 ? `${d.ratio.toFixed(1)} : 1` : '-')))),
          h('div', { className: 'acp-chips-row' }, ...d.dist.map((b) => h(Chip, { key: b.label }, `${b.label} ${n0(b.count)}`))),
          grow.length > 1 ? h(Fragment, null,
            h('div', { className: 'acp-sub-h' }, '第 N 轮的平均输入 Token（上下文增长）'),
            h('div', { className: 'acp-grow' }, ...grow.map((b) => h('div', { key: b.i, className: 'c', title: `第 ${b.label} 轮：平均输入 ${n0(Math.round(b.avgIn))} · 输出 ${n0(Math.round(b.avgOut))} · ${b.count} 轮` },
              h('i', { style: { height: `${(b.avgIn / gmax) * 100}%` } })))),
            h('div', { className: 'acp-grow-ax' }, ...grow.map((b) => h('span', { key: b.i }, b.label)))) : null,
          h('div', { className: 'acp-note' }, '只统计带会话 ID 的轮次。'))
          : h(Empty, { text: usage?.depth ? '所选范围内还没有会话' : tr('宿主还是旧版本：重启一次 DSH 后可用') }))
    }

    /** Data-quality strip: replaces the old one-line estimated note. */
    function QualityStrip({ usage, modelOf = rawModelOf }) {
      const v = qualityView(usage)
      if (v.estimated <= 0) return null
      return h('div', { className: 'acp-quality' },
        h('span', null, h('b', null, n0(v.estimated)), ` / ${n0(v.turns)} 轮未上报 Token，按字符数 ÷ 4 估算（表格标 *）`),
        h('span', { className: 'bar' }, h('i', { style: { width: `${v.ratio}%` } })),
        h('span', null, '估算占比 ', h('b', null, `${v.ratio}%`)),
        ...v.byModel.map((m) => h('span', { key: m.key, className: 'chip', title: m.key }, `${modelOf(providerOfKey(m.key), m.model)} ${m.turns} 轮`)))
    }

    /** Heatmap card with a metric toggle (turns / tokens / failed). */
    const HEAT_METRICS = [['turns', '轮次'], ['tokens', 'Token'], ['failed', '失败']]
    function HeatmapCard({ cells, metric: metricProp, onMetric, card }) {
      const [metricLocal, setMetricLocal] = useState('turns')
      const metric = metricProp ?? metricLocal
      const setMetric = onMetric ?? setMetricLocal
      const right = h('div', { style: { display: 'flex', alignItems: 'center', gap: 6, marginLeft: 'auto' } },
        h('span', { className: 'acp-tt-l' }, '近 12 周'),
        h('div', { className: 'acp-seg mini', role: 'tablist', 'aria-label': '热力图指标' },
          ...HEAT_METRICS.map(([v, label]) => h('button', { key: v, type: 'button', role: 'tab', 'aria-selected': String(metric === v), className: metric === v ? 'on' : '', onClick: () => setMetric(v) }, label))))
      return h(Card, { className: 's4 m6', title: '活跃热力图', right, ...card }, h(Heatmap, { cells: cells ?? [], metric }))
    }

    /** Error distribution with a click-to-open detail (full message, model, first/last seen). */
    function ErrorCard({ usage, nameOf, modelOf = rawModelOf, card }) {
      const v = errorView(usage)
      const [openCode, setOpenCode] = useState('')
      if (!v.codes.length) return null
      const maxE = Math.max(1, ...v.codes.map((x) => num(x.count)))
      const peak = Math.max(0, ...v.byDay.map((d) => d.rate))
      return h(Card, { className: 's5', title: '错误分布', sub: `${n0(v.total)} 次 · 点击查看详情`, ...card },
        peak > 0 ? h(Fragment, null,
          h('div', { className: 'acp-sub-h', style: { marginTop: 0 } }, '按天失败率'),
          h(Spark, { values: v.byDay.map((d) => d.rate), color: 'var(--acp-err)' }),
          h('div', { className: 'acp-note' }, `峰值 ${peak}%`)) : null,
        h('div', { className: 'acp-rank' }, ...v.codes.slice(0, 6).map((e) => {
          const on = openCode === e.code
          const toggle = () => setOpenCode(on ? '' : e.code)
          return h(Fragment, { key: e.code },
            h('div', { className: `r click${on ? ' sel' : ''}`, role: 'button', tabIndex: 0, title: e.message ?? '点击查看错误详情',
              onClick: toggle, onKeyDown: (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); toggle() } } },
              h('span', { className: 'no' }, '!'),
              h('span', { className: 'nm acp-mono', style: { color: 'var(--acp-err)' } }, e.code, h('small', null, `${nameOf(e.provider)} · ${ago(e.lastAt)}`)),
              h('span', { className: 'val' }, h('b', null, n0(e.count)), ' 次'),
              h('span', { className: 'track' }, h('i', { style: { width: `${(num(e.count) / maxE) * 100}%`, background: 'linear-gradient(90deg,color-mix(in srgb,var(--acp-err) 45%,#fff),var(--acp-err))' } }))),
            on ? h('dl', { className: 'acp-errd' },
              h('dt', null, '信息'), h('dd', { className: 'acp-mono' }, e.message || '（CLI 未提供错误信息）'),
              h('dt', null, '涉及'), h('dd', { title: `${e.provider}/${e.model ?? 'default'}` }, `${nameOf(e.provider)} · ${modelOf(e.provider, e.model ?? 'default')}`),
              h('dt', null, tr('最近')), h('dd', null, `${fmtTime(e.lastAt)} · ${ago(e.lastAt)}`),
              e.firstAt ? h('dt', null, '最早') : null, e.firstAt ? h('dd', null, `${fmtTime(e.firstAt)}（近 ${v.sample} 轮内）`) : null) : null)
        })))
    }

    /** Dynamic usage/account probe card: one row per provider showing whatever its CLI reports
     *  non-interactively (tier / local cost / token counts / account type). Not a balance. */
    // ── 模型性价比排行: lib/rank.js collects on the host every 5 min; this card only reads the result ──
    const RANK_TIERS = { free: ['t0', '免费'], likely: ['t1', '疑似免费'], low: ['t1', '低'], mid: ['t2', '中'], high: ['t3', '高'], unknown: ['tu', '未知倍率'] }
    const RANK_TIER_ORDER = ['free', 'likely', 'low', 'mid', 'high', 'unknown']
    const RANK_STATUS = { ok: ['ok', '正常'], static: ['', '固定列表'], off: ['', '已停用'], fail: ['fail', '采集失败'], empty: ['warn', '无可用模型'], pending: ['', '等待首次采集'] }
    const RANK_SKIP = { busy: '正在对话，沿用缓存', backoff: '退避中，沿用缓存' }
    const RANK_KIND = { free: ['ok', '新免费'], added: ['brand', '新增'], removed: ['fail', '下架'], rate: ['warn', '倍率变化'] }
    const RANK_POLL_MS = 30_000
    const RANK_LIMIT = 8
    const PR_KEY = 'dsh-llm-acp.price-rank'
    /** Card rows: grouped by provider (default) or one mixed list; "only free" keeps free + likely free. */
    function priceRankView(v, { group = 'provider', onlyFree = false } = {}) {
      const rows = (v?.models ?? []).filter((m) => !onlyFree || m.tier === 'free' || m.tier === 'likely')
      const tiers = {}
      for (const m of rows) tiers[m.tier] = (tiers[m.tier] ?? 0) + 1
      if (group === 'all') return { groups: [{ id: '', rows }], tiers, total: rows.length }
      const by = new Map()
      for (const p of v?.providers ?? []) if (p.status !== 'off') by.set(p.id, [])
      for (const m of rows) { if (!by.has(m.provider)) by.set(m.provider, []); by.get(m.provider).push(m) }
      return { groups: [...by].map(([id, list]) => ({ id, rows: list })), tiers, total: rows.length }
    }
    function PriceRankCard({ nameOf = (id) => id, colorOf = () => 'var(--acp-faint)', card, __data }) {
      useStore(langStore)
      const saved = (() => { try { return JSON.parse(localStorage.getItem(PR_KEY)) ?? {} } catch { return {} } })()
      const [v, setV] = useState(__data ?? null)
      const [err, setErr] = useState('')
      const [busy, setBusy] = useState(false)
      const [group, setGroup] = useState(saved.group === 'all' ? 'all' : 'provider')
      const [onlyFree, setOnlyFree] = useState(saved.onlyFree === true)
      const [open, setOpen] = useState({})
      const [showChanges, setShowChanges] = useState(false)
      const load = useCallback(async () => {
        try { setV(await getJson(R.rank)); setErr('') } catch (e) { setErr(String(e?.message ?? e)) }
      }, [])
      useEffect(() => { if (!__data) load() }, [load])
      // The host collects on its own clock; reading is cheap (memory only). While a run is going, look often.
      useEffect(() => {
        if (__data) return undefined
        const t = setInterval(() => { if (!document.hidden) load() }, v?.running ? 2000 : RANK_POLL_MS)
        return () => clearInterval(t)
      }, [load, v?.running])
      useEffect(() => { try { localStorage.setItem(PR_KEY, JSON.stringify({ group, onlyFree })) } catch { /* storage unavailable */ } }, [group, onlyFree])
      const refresh = async () => {
        setBusy(true); setErr('')
        try { setV(await post(R.rankRefresh, {})) } catch (e) { setErr(String(e?.message ?? e)) } finally { setBusy(false) }
      }
      const view = priceRankView(v, { group, onlyFree })
      const every = num(v?.intervalMs)
      const mins = Math.round(every / 60_000)
      const sub = !v ? tr('读取中…')
        : every > 0 ? (v.lastRunAt ? `每 ${mins} 分钟自动采集 · 上次 ${ago(v.lastRunAt)}` : `每 ${mins} 分钟自动采集 · 等待首次采集`)
          : (v.lastRunAt ? `仅手动采集 · 上次 ${ago(v.lastRunAt)}` : '仅手动采集')
      const running = busy || v?.running === true
      const rateCell = (m) => (m.rate ? h(Rate, { rate: m.rate })
        : h('span', { className: `acp-rate ${RANK_TIERS[m.tier]?.[0] ?? 'tu'}`, title: m.tier === 'likely' ? '名字里带 free，但 CLI 没给倍率' : undefined }, RANK_TIERS[m.tier]?.[1] ?? '-'))
      const qCell = (q) => (!q ? h('span', { className: 'acp-pr-q none' }, '未使用')
        : h('span', { className: `acp-pr-q${q.warn ? ' bad' : ''}`, title: `${q.turns} 轮 · 成功 ${q.ok} · 失败 ${q.failed}` },
          q.successRate === null ? '-' : `成功 ${q.successRate}%`,
          q.avgMs ? h('small', null, dur(q.avgMs)) : null,
          q.limited ? h('small', { className: 'lim' }, `限流 ${q.limited} 次`) : null))
      const row = (m, i, mixed) => h('div', { key: `${m.provider}/${m.id}`, className: `acp-pr-row${mixed ? ' mixed' : ''}${m.disabled ? ' off' : ''}` },
        h('span', { className: 'n' }, String(i + 1)),
        h('span', { className: 'nm', title: `${m.provider}/${m.id}` }, h('b', null, m.name), m.name !== m.id ? h('small', { className: 'acp-mono' }, m.id) : null),
        mixed ? h('span', { className: 'pv' }, h('i', { style: { background: colorOf(m.provider) } }), nameOf(m.provider)) : null,
        h('span', null, rateCell(m)),
        h('span', null, qCell(m.quality)),
        h('span', { className: 'acp-pr-fl' },
          m.disabled ? h('span', { className: 'acp-pr-tag' }, '已停用') : null,
          m.quality?.warn ? h('span', { className: 'acp-pr-tag bad', title: '最近 7 天成功率低于 70% 或限流 2 次以上' }, '⚠ 成功率低') : null))
      const groups = view.groups.map((g) => {
        const all = open[g.id] === true
        const list = all ? g.rows : g.rows.slice(0, RANK_LIMIT)
        return h('div', { key: g.id || '_all', className: 'acp-pr-g' },
          g.id ? h('div', { className: 'acp-pr-gh' }, h('i', { style: { background: colorOf(g.id) } }), nameOf(g.id), h('small', null, `${g.rows.length} 个模型`)) : null,
          list.length ? list.map((m, i) => row(m, i, !g.id)) : h('div', { className: 'acp-pr-none' }, onlyFree ? '这个渠道没有免费模型' : '这个渠道还没有读到模型'),
          g.rows.length > RANK_LIMIT ? h('button', { type: 'button', className: 'acp-pr-more', onClick: () => setOpen((o) => ({ ...o, [g.id]: !all })) }, all ? tr('收起') : `展开全部 ${g.rows.length} 个`) : null)
      })
      const changes = v?.changes ?? []
      const chg = (c) => {
        const [k, label] = RANK_KIND[c.kind] ?? ['', c.kind]
        const what = c.kind === 'added' ? (c.to ?? '-') : c.kind === 'removed' ? (c.from ?? '-') : `${c.from ?? '-'} → ${c.to ?? '-'}`
        return h('div', { key: `${c.at}/${c.provider}/${c.model}/${c.kind}`, className: 'acp-pr-c' },
          h('span', { className: `acp-pr-tag ${k}` }, label), h('b', null, c.name || c.model), h('small', null, nameOf(c.provider)),
          h('span', { className: 'acp-mono' }, what), h('small', { className: 'ago' }, ago(c.at)))
      }
      const newFree = v?.newFree ?? []
      return h(Card, { className: 's12', title: '模型性价比排行', sub, ...card },
        h('div', { className: 'acp-pr-bar' },
          h('div', { className: 'acp-seg mini', role: 'tablist', 'aria-label': '排行方式' }, ...[['provider', '按渠道'], ['all', '全部混排']].map(([k, l]) => h('button', { key: k, type: 'button', role: 'tab', 'aria-selected': String(group === k), className: group === k ? 'on' : '', onClick: () => setGroup(k) }, l))),
          h('label', { className: 'acp-pr-chk' }, h('input', { type: 'checkbox', checked: onlyFree, onChange: () => setOnlyFree(!onlyFree) }), '只看免费'),
          h('span', { className: 'acp-pr-sum' }, ...RANK_TIER_ORDER.filter((t) => view.tiers[t]).map((t) => h('span', { key: t, className: `acp-rate ${RANK_TIERS[t][0]}` }, RANK_TIERS[t][1], h('b', null, String(view.tiers[t]))))),
          h('button', { type: 'button', className: 'acp-quota-refresh', style: { marginLeft: 'auto' }, disabled: running || !v, title: '强制所有已启用的 CLI 重新读取模型列表（忽略退避）', onClick: refresh }, running ? '采集中…' : '立即重新采集')),
        newFree.length ? h('div', { className: 'acp-pr-new', role: 'status' }, h('b', null, '新免费模型：'), ...newFree.slice(0, 6).map((c) => h('span', { key: `${c.provider}/${c.model}` }, `${nameOf(c.provider)} · ${c.name || c.model}`))) : null,
        v ? h('div', { className: 'acp-pr-ps' }, ...(v.providers ?? []).map((p) => {
          const [k, label] = RANK_STATUS[p.status] ?? ['', p.status]
          return h('span', { key: p.id, className: `acp-pr-p ${k}`, title: p.error || undefined },
            h('i', { style: { background: colorOf(p.id) } }), h('b', null, nameOf(p.id)), h('span', null, label),
            p.count ? h('small', null, `${p.count} 个模型`) : null,
            p.at && p.status !== 'static' ? h('small', null, ago(p.at)) : null,
            p.stale ? h('span', { className: 'acp-pr-tag bad' }, '数据过期') : null,
            RANK_SKIP[p.skipped] ? h('small', null, RANK_SKIP[p.skipped]) : null)
        })) : null,
        group === 'all' ? h('div', { className: 'acp-note', style: { marginBottom: 6 } }, '各渠道积分池不通用，混排只作参考') : null,
        err ? h('div', { className: 'acp-alert', role: 'alert' }, err) : null,
        !v ? h('div', { className: 'acp-skel', style: { height: 120 } })
          : view.total ? h('div', { className: 'acp-pr-list' }, ...groups)
            : h(Empty, { text: onlyFree ? '目前没有免费模型' : v.lastRunAt ? '还没有采集到模型' : '首次采集在插件启动约 30 秒后进行' }),
        changes.length ? h('div', { className: 'acp-pr-cs' },
          h('button', { type: 'button', className: 'acp-pr-more', onClick: () => setShowChanges(!showChanges) }, showChanges ? tr('收起') : `最近 7 天变化 ${changes.length} 条`),
          showChanges ? h('div', null, ...changes.slice(0, 50).map(chg)) : null) : null,
        h('div', { className: 'acp-note' }, '倍率是 CLI 报告的积分倍率，不是价格；不同渠道的积分不能直接比较。不报倍率的渠道（如 cursor）归入「未知倍率」。'))
    }

    function QuotaCard({ providers, colorOf, nameOf, card, busy, onRefresh }) {
      const v = quotaView(providers, colorOf, nameOf)
      const STATUS_CHIP = { ok: ['ok', '已获取'], error: ['fail', '探测失败'], unsupported: ['', '不支持'], empty: ['', '无数据'], loading: ['brand', '探测中'] }
      return h(Card, {
        className: 's12', title: 'CLI 用量/额度探测',
        sub: `${v.ok}/${v.total} 个 CLI 可查询 · 非账户余额`,
        right: h('button', { type: 'button', className: 'acp-quota-refresh', disabled: !!busy, onClick: onRefresh, title: tr('重新运行各 CLI 的用量探测命令') }, busy ? tr('探测中…') : tr('刷新')),
        ...card,
      },
        v.rows.length ? h('div', null, v.rows.map((r) => {
          const [kind, label] = STATUS_CHIP[r.status] ?? ['', r.status]
          return h('div', { key: r.id, className: 'acp-quota-row' },
            h('div', { className: 'nm' }, h('i', { className: 'dot', style: { background: r.color } }), h('span', null, r.name)),
            h('div', { className: 'ago' }, h(Chip, { kind }, label), r.probedAt ? ` · ${ago(r.probedAt)}` : ''),
            h('div', { className: 'det', title: r.excerpt || r.detail }, r.detail,
              r.source ? h('span', { className: 'src' }, `（${r.source}）`) : null))
        })) : h(Empty, { text: '还没有接入任何 CLI' }))
    }

    /** Error classes (限流 / 额度 / 认证 …) with a stacked share bar — visible in every entry,
     *  including the ACP 洞察 page. Clicking a class filters the console by its raw codes is not
     *  offered (codes are heterogeneous); the raw-code drill-down stays in ErrorCard. */
    function ErrorClassCard({ usage, card }) {
      const v = errorView(usage)
      if (!v.classes.length) return null
      const maxC = Math.max(1, ...v.classes.map((x) => x.count))
      return h(Card, { className: 's12', title: '错误类别', sub: `${n0(v.total)} 次 · ${v.classes.length} 类`, ...card },
        h('div', { className: 'acp-ecbar', role: 'img', 'aria-label': '错误类别占比' },
          ...v.classes.map((c) => h('i', { key: c.key, title: `${c.label} ${n0(c.count)} 次`, style: { width: `${(num(c.count) / Math.max(1, v.total)) * 100}%`, background: c.color } }))),
        h('div', null, ...v.classes.map((c) => h('div', { key: c.key, className: 'acp-ecrow' },
          h('i', { className: 'dot', style: { background: c.color } }),
          h('span', { className: 'nm' }, c.label, h('small', { className: 'acp-mono', title: c.codes.join(', ') }, c.codes.join(' / '))),
          h('span', { className: 'n' }, n0(c.count), ' 次'),
          h('span', { className: 'p' }, pct(c.count, v.total))))))
    }

    /** Elapsed-vs-timeout meter for an in-flight row. */
    function TimeoutCell({ f, p }) {
      const v = timeoutView(f, p)
      if (v.limit <= 0) return h('span', { style: { color: 'var(--acp-faint)' } }, '-')
      return h('div', { className: `acp-tm${v.over ? ' over' : v.near ? ' near' : ''}`, title: `单轮超时 ${dur(v.limit)} · 已运行 ${dur(v.elapsed)}${v.over ? ' · 已超时' : ` · 剩余 ${dur(v.remaining)}`}` },
        h('span', { className: 'bar' }, h('i', { style: { width: `${v.ratio * 100}%` } })),
        h('span', null, v.over ? tr('超时') : `${Math.round(v.ratio * 100)}%`))
    }

    function Skeleton() {
      return h(Fragment, null,
        h('div', { className: 'acp-kpis' }, ...[0, 1, 2, 3, 4, 5].map((i) => h('div', { key: i, className: 'acp-skel', style: { height: 92 } }))),
        h('div', { className: 'acp-grid' }, h('div', { className: 'acp-skel s8', style: { height: 230 } }), h('div', { className: 'acp-skel s4', style: { height: 230 } })),
        h('div', { className: 'acp-note', style: { textAlign: 'center' } }, '首次打开需要询问每个 CLI 的模型列表，可能要几秒…'))
    }

    // ── page ──
    // mode: 'sidebar' (right-sidebar tab), 'page' (first-level ACP 洞察 page, wide layout),
    // 'session' (/acp modal: lockSession pins every card to that one session).
    function Console(props) {
      const mode = props?.mode ?? 'sidebar'
      const lockSession = typeof props?.lockSession === 'string' ? props.lockSession : ''
      useStore(langStore)
      const [prefs0] = useState(loadPrefs)
      const [range, setRange] = useState(lockSession ? '0' : (prefs0.range ?? '7'))
      const [customOn, setCustomOn] = useState(prefs0.customOn ?? false)
      const [fromStr, setFromStr] = useState(prefs0.from ?? '')
      const [toStr, setToStr] = useState(prefs0.to ?? '')
      const [compare, setCompare] = useState(prefs0.compare ?? false)
      const [filter, setFilterRaw] = useState(lockSession ? { session: lockSession } : (prefs0.filter ?? {}))
      // A locked session view must never lose (or persist) its session filter.
      const setFilter = lockSession
        ? (next) => setFilterRaw((cur) => ({ ...(typeof next === 'function' ? next(cur) : next), session: lockSession }))
        : setFilterRaw
      const [chartType, setChartType] = useState(prefs0.chartType ?? 'stacked')
      const [chartDim, setChartDim] = useState(prefs0.chartDim ?? 'io')
      const [heatMetric, setHeatMetric] = useState(prefs0.heatMetric ?? 'turns')
      const [sdMetric, setSdMetric] = useState(prefs0.sdMetric ?? 'tokens')
      const [sdGroup, setSdGroup] = useState(prefs0.sdGroup ?? 'model')
      const [sdView, setSdView] = useState(prefs0.sdView ?? 'bars')
      const [compactMode, setCompactMode] = useState(prefs0.compact ?? false)
      const [collapsed, setCollapsed] = useState(prefs0.collapsed ?? {})
      const [tbl, setTbl] = useState(prefs0.tbl ?? { result: 'all', model: '', q: '', sort: 'at', dir: -1 })
      const [data, setData] = useState(props?.__data ?? null)
      const [err, setErr] = useState('')
      const [loading, setLoading] = useState(false)
      const [busy, setBusy] = useState('')
      const [open, setOpenMap] = useState({})
      const [editor, setEditor] = useState(null)
      // 「配置 CLI」 tag: the scan card stays folded until the user asks for it.
      const [discOpen, setDiscOpen] = useState(false)
      const [discSeen, setDiscSeen] = useState(typeof prefs0.discSeen === 'number' ? prefs0.discSeen : undefined)
      const discRef = useRef(null)
      const discScroll = useRef(false)
      const [toast, setToast] = useState('')
      const [auto, setAuto] = useState(true)
      const [recentN, setRecentN] = useState(15)
      const [selFlight, setSelFlight] = useState('')
      const [selSession, setSelSession] = useState('')
      const [drill, setDrill] = useState(null)
      const [report, setReport] = useState(null)
      const [copied, setCopied] = useState(false)
      const entries = useStore(entryStore)
      const seq = useRef(0)
      const quotaRefreshNext = useRef(false)
      const fromMs = fromStr ? Date.parse(`${fromStr}T00:00:00`) : NaN
      const toMs = toStr ? Date.parse(`${toStr}T00:00:00`) + 86_399_999 : NaN
      const customValid = customOn && Number.isFinite(fromMs) && Number.isFinite(toMs) && fromMs <= toMs
      const filterQuery = () => ['provider', 'model', 'session'].filter((k) => filter[k]).map((k) => `${k}=${encodeURIComponent(filter[k])}`).join('&')
      const query = (extra) => {
        const parts = customValid ? ['range=0', `from=${fromMs}`, `to=${toMs}`] : [`range=${encodeURIComponent(range)}`]
        if (compare && (customValid || range !== '0')) parts.push('compare=1')
        const fq = filterQuery()
        if (fq) parts.push(fq)
        if (extra) parts.push(extra)
        return parts.join('&')
      }
      const load = useCallback(async () => {
        const my = ++seq.current
        setLoading(true)
        let extra = ''
        if (quotaRefreshNext.current) { quotaRefreshNext.current = false; extra = 'quotaRefresh=1' }
        try {
          const j = await getJson(`${R.dashboard}?${query(extra)}`)
          if (my === seq.current) { setData(j); setErr('') }
        } catch (e) { if (my === seq.current) setErr(String(e?.message ?? e)) }
        finally { if (my === seq.current) setLoading(false) }
      }, [range, customValid, fromMs, toMs, compare, filter])
      useEffect(() => { load() }, [load])
      useEffect(() => {
        if (!auto) return undefined
        const t = setInterval(() => { if (!document.hidden) load() }, 15_000)
        return () => clearInterval(t)
      }, [auto, load])
      // The host answers fast and marks slow CLI probes (models / --version / quota) as pending;
      // poll again shortly until every card is filled in. The work is not restarted per poll.
      useEffect(() => {
        if (!data?.pending) return undefined
        const t = setTimeout(() => { load() }, 1500)
        return () => clearTimeout(t)
      }, [data, load])
      useEffect(() => {
        // A locked /acp session view must not overwrite the sidebar's saved range/filter.
        if (lockSession) return
        savePrefs({ range, customOn, from: fromStr, to: toStr, compare, filter, chartType, chartDim, heatMetric, sdMetric, sdGroup, sdView, compact: compactMode, collapsed, tbl })
      }, [lockSession, range, customOn, fromStr, toStr, compare, filter, chartType, chartDim, heatMetric, sdMetric, sdGroup, sdView, compactMode, collapsed, tbl])
      const act = async (key, fn) => {
        setBusy(key); setErr('')
        try { await fn(); await load() } catch (e) { setErr(String(e?.message ?? e)) } finally { setBusy('') }
      }
      const refreshQuota = async () => {
        quotaRefreshNext.current = true
        setBusy('quota'); setErr('')
        try { await load() } catch (e) { setErr(String(e?.message ?? e)) } finally { setBusy('') }
      }
      const fold = (key) => ({ collapsed: !!collapsed[key], onToggle: () => setCollapsed((c) => ({ ...c, [key]: !c[key] })) })
      const pickModel = (pid, mid) => setFilter((cur) => cur.provider === pid && cur.model === mid ? {} : { provider: pid, model: mid })
      const pickProvider = (pid) => setFilter((cur) => cur.provider === pid && !cur.model ? {} : { provider: pid })
      const pickSession = (sid) => setFilter((cur) => cur.session === sid && !cur.provider && !cur.model ? {} : { session: sid })
      const pickSessKey = (sid, key, group) => setFilter((cur) => {
        const next = group === 'provider' ? { session: sid, provider: key } : { session: sid, provider: providerOfKey(key), model: modelName(key) }
        return cur.session === sid && cur.provider === next.provider && (cur.model ?? '') === (next.model ?? '') ? {} : next
      })
      const pickKey = (key, group) => (group === 'provider' ? pickProvider(key) : pickModel(providerOfKey(key), modelName(key)))
      const openDrill = async (date) => {
        if (drill?.date === date) { setDrill(null); return }
        const start = Date.parse(`${date}T00:00:00`)
        setDrill({ date, loading: true })
        try {
          const fq = filterQuery()
          const j = await getJson(`${R.dashboard}?range=0&from=${start}&to=${start + 86_399_999}${fq ? `&${fq}` : ''}`)
          setDrill({ date, payload: j })
        } catch (e) { setDrill({ date, error: String(e?.message ?? e) }) }
      }

      const providers = data?.providers ?? []
      // Scan card: folded by default (always shown while no provider exists). A quiet background
      // scan, once per page load, feeds the tag's count; the guide animation invites a click the
      // first time and whenever more CLIs can be added than when the card was last opened.
      const disc = useStore(discStore)
      const discFresh = (disc.res?.candidates ?? []).filter((c) => !c.configuredAs).length
      const discShown = !lockSession && (discOpen || (!!data && providers.length === 0))
      // Tag highlight: always on while the card is folded and something can be added (or the card
      // was never opened). The hint bubble is the on-demand part: first time, or more CLIs than
      // when the card was last opened / the bubble was dismissed.
      const discGuide = !lockSession && !discShown && (discFresh > 0 || discSeen === undefined)
      const knownIds = providers.map((p) => p.id).join(',')
      useEffect(() => {
        if (lockSession || !data) return
        const s = discStore.get()
        if (!s.res && !s.err && !s.loading) runDiscover({ known: knownIds, visible: false })
      }, [!!data])
      const toggleDisc = () => {
        const next = !discOpen
        setDiscOpen(next)
        if (next) { setDiscSeen(discFresh); savePrefs({ discSeen: discFresh }); discScroll.current = true }
      }
      // The hint bubble stays up as long as the tag is highlighted (card folded, something to add);
      // it waits for the background scan, so its count is real.
      const discCoach = discGuide && !!disc.res && !disc.loading
      useEffect(() => {
        if (!discShown || !discScroll.current) return
        discScroll.current = false
        try { discRef.current?.scrollIntoView?.({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' }) } catch {}
      }, [discShown])
      // An older host sends no canSave; its routes would 404 anyway, so only an explicit false hides saving.
      const canSave = data?.canSave !== false
      const onSaved = (msg) => {
        setEditor(null); setToast(msg)
        setTimeout(() => setToast(''), 3500)
        act('saved', () => sleep(1800)) // the plugin restarts with the new config before the reload
      }
      // Card-level delete: same route as the editor's 删除 button (removes the provider from the
      // plugin config; the plugin then restarts), so a disabled provider can actually go away.
      const removeProv = (p) => {
        const nm = short(p.displayName) || p.id
        if (typeof window !== 'undefined' && typeof window.confirm === 'function' && !acpConfirm(`从配置里删除「${nm}」（${p.id}）？\n\n删除后它不再出现在控制台和模型列表里；已有会话里引用 ${p.id}/<model> 的地方会报错。以后可以在「本机 ACP CLI」里重新添加。`)) return
        act(`x:${p.id}`, async () => {
          await post(R.remove, { id: p.id })
          setToast(`已删除 ${nm}，插件正在重载`)
          setTimeout(() => setToast(''), 3500)
          await sleep(1800) // let the plugin restart before the reload
        })
      }
      const usage = data?.usage ?? { total: {}, byProvider: [], byModel: [], byDay: [], errors: [], recent: [], hours: [], latency: {} }
      const t = usage.total ?? {}
      const days = usage.byDay ?? []
      const multi = days.length > 1
      const colorOf = (id) => PALETTE[Math.max(0, providers.findIndex((p) => p.id === id)) % PALETTE.length]
      const nameOf = (id) => short(providers.find((p) => p.id === id)?.displayName ?? id)
      const provOf = (id) => providers.find((p) => p.id === id)
      // Accurate names: model ids → the CLI catalog's display names (qmodel_latest → Qwen4-Max-Preview);
      // session ids → the project directory they ran in (from the host's session directory / turn cwd).
      const modelNames = {}
      for (const p of providers) for (const m of p.models ?? []) if (m.name) modelNames[`${p.id}/${m.id}`] = m.name
      const modelOf = (pid, id) => (id ?? 'default') === 'default' ? 'default' : modelNames[`${pid}/${id}`] ?? id
      const sessDir = {}
      for (const s of data?.sessions ?? []) if (s?.session && s.cwd) sessDir[s.session] = s
      // bySession / recent slices carry cwd:'' when no turn recorded one — fall through to the
      // session directory (|| not ??) so those sessions still get their project name.
      const sessInfo = (id, cwd) => { const c = cwd || sessDir[id]?.cwd; return c ? { cwd: c, project: projectOf(c) } : null }
      const sessText = (id, cwd) => { const info = sessInfo(id, cwd); return info ? `${info.project} · ${sess(id)}` : sess(id) }
      const sessTitle = (id, cwd) => { const info = sessInfo(id, cwd); return [info?.cwd, id].filter(Boolean).join('\n') || undefined }
      const enabled = providers.filter((p) => p.enabled).length
      const healthy = providers.filter((p) => p.enabled && p.status === 'ok').length
      const live = providers.reduce((s, p) => s + num(p.runtime?.liveChildren), 0)
      const warm = providers.reduce((s, p) => s + num(p.runtime?.warmSessions), 0)
      const inflight = providers.flatMap((p) => (p.runtime?.inflight ?? []).map((f) => ({ ...f, name: short(p.displayName) }))).sort((a, b) => a.startedAt - b.startedAt)
      const selF = inflight.find((f) => flightKey(f) === selFlight)
      const modelsOn = providers.reduce((s, p) => s + (p.models ?? []).filter((m) => !m.disabled).length, 0)
      const modelsAll = providers.reduce((s, p) => s + (p.models ?? []).length, 0)
      const success = pctN(num(t.ok), num(t.turns))
      const sColor = success >= 90 ? '#10b981' : success >= 60 ? '#f59e0b' : '#f43f5e'
      const rangeLabel = customValid ? `${fromStr} ~ ${toStr}` : tr((RANGES.find(([v]) => v === range) ?? [])[1] ?? '')
      const share = providers.map((p) => { const u = usage.byProvider.find((x) => x.provider === p.id); return { key: p.id, label: short(p.displayName), color: colorOf(p.id), value: tokOf(u), text: compact(tokOf(u)), title: `${short(p.displayName)}：${compact(tokOf(u))} Token · ${num(u?.turns)} 轮` } })
      const star = (r) => (r.estimated ? '*' : '')
      // Host capability echoes: an old host ignores from/to, filter and compare.
      const filterOn = Object.keys(filter).length > 0
      // Header strip: today from local midnight whatever the range, following the cross-filter.
      const tdy = data?.today
      // /acp: say plainly when this session has no ACP turn, so chatting on a non-ACP model is not read as lost stats.
      const sessSub = () => {
        if (!data) return '正在读取…'
        const u = data.usage
        if (!u?.count) return '本会话还没有 ACP 调用记录'
        const last = u.recent?.[0]
        return `所有卡片已锁定到这个会话 · 最近 ACP 调用 ${ago(u.total?.lastAt)}${last ? ` · ${last.provider}/${last.model ?? 'default'}` : ''}`
      }
      const verStale = !!data && typeof data.version === 'string' && data.version !== '?' && data.version !== CLIENT_VERSION
      const todayStrip = () => {
        if (!tdy || lockSession) return null
        const goToday = () => { setCustomOn(false); setRange('today') }
        // A quiet day keeps the same three items (values "—") so the strip never looks missing.
        const none = !tdy.turns
        const done = tdy.ok + tdy.failed
        const rate = done > 0 ? pctN(tdy.ok, done) : null
        const used = tdy.providers ?? []
        const hint = '\n点击把下方范围切到「今日」'
        const lastEver = num(tdy.lastEverAt)
        const lastLine = lastEver ? `最近调用 ${ago(lastEver)}` : '还没有调用记录'
        const quietTitle = `今日暂无调用${filterOn ? '（已筛选）' : ''}${lastEver ? `\n最近一次调用：${fmtTime(lastEver)}` : ''}`
        return h('div', { className: `acp-today${none ? ' none' : ''}`, role: 'group', 'aria-label': '今日摘要' },
          h('button', {
            type: 'button', className: 'it', onClick: goToday,
            title: none ? quietTitle : `今日输入 ${n0(tdy.inputTokens)} · 输出 ${n0(tdy.outputTokens)}${tdy.cacheReadTokens ? ` · 缓存读 ${n0(tdy.cacheReadTokens)}` : ''}${tdy.estimated ? `\n其中 ${tdy.estimated} 轮未上报 Token，按字符数估算（*）` : ''}${hint}`,
          },
            h('small', null, filterOn ? '今日 Token · 已筛选' : '今日 Token'),
            h('b', null, none ? '—' : compact(tdy.inputTokens + tdy.outputTokens), !none && tdy.estimated ? h('i', { className: 'est' }, '*') : null),
            h('span', { className: 'd' }, none ? lastLine : `入 ${compact(tdy.inputTokens)} / 出 ${compact(tdy.outputTokens)}`)),
          h('button', {
            type: 'button', className: 'it', onClick: goToday,
            title: none ? quietTitle : `成功 ${tdy.ok} · 失败 ${tdy.failed} · 中断 ${tdy.aborted}（中断不计入成功率）${hint}`,
          },
            h('small', null, '今日轮次'),
            h('b', null, none ? '—' : n0(tdy.turns)),
            h('span', { className: `d${tdy.failed ? ' bad' : ''}` }, none ? '今日暂无调用' : rate === null ? `中断 ${tdy.aborted}` : `成功 ${rate}%${tdy.failed ? ` · 失败 ${tdy.failed}` : ''}`)),
          h('div', { className: 'it x', title: used.length ? used.map((p) => `${nameOf(p.id)}：${p.turns} 轮`).join('\n') : '今天还没有 CLI 被调用' },
            h('small', null, '今日活跃 CLI'),
            h('b', null, used.length, h('em', null, ` / ${providers.length}`)),
            h('span', { className: 'dots' }, ...used.slice(0, 8).map((p) => h('i', { key: p.id, style: { background: colorOf(p.id) } })))))
      }
      const compareOn = compare && (customValid || range !== '0')
      const hostFilterOk = !filterOn || !!data?.filter
      const hostCustomOk = !customValid || data?.from !== undefined
      const hostCompareOk = !compareOn || !!data?.prev
      const hostStale = !!data && (!hostFilterOk || !hostCustomOk || !hostCompareOk)
      const filterLabel = [filter.provider && nameOf(filter.provider), filter.model && modelOf(filter.provider, filter.model), filter.session && sessText(filter.session)].filter(Boolean).join(' / ')
      const prevValues = data?.prev?.byDay?.map((d) => num(d.inputTokens) + num(d.outputTokens))
      // Recent-call table: result / model / session filters + column sort.
      const resultOf = (r) => (r.ok ? 'ok' : (r.aborted || r.code === 'DISPOSED') ? 'aborted' : 'failed')
      let recentRows = usage.recent.filter((r) => tbl.result === 'all' || resultOf(r) === tbl.result)
      if (tbl.model) recentRows = recentRows.filter((r) => modelKey(r) === tbl.model)
      if (tbl.q) { const q = tbl.q.toLowerCase(); recentRows = recentRows.filter((r) => String(r.session ?? '').toLowerCase().includes(q) || sessText(r.session, r.cwd).toLowerCase().includes(q)) }
      recentRows = recentRows.slice().sort((a, b) => (num(a[tbl.sort]) - num(b[tbl.sort])) * tbl.dir)
      const recentModels = [...new Set(usage.recent.map(modelKey))]
      const selSessRec = selSession ? usage.recent.find((r) => r.session === selSession) : null
      // Day drill-down panel (rendered inside the trend card).
      let drillPanel = null
      if (drill) {
        const dv = drill.payload ? dayDrill(drill.date, drill.payload, usage.recent) : null
        drillPanel = h('div', { className: 'acp-drill' },
          h('div', { className: 'acp-sub-h', style: { display: 'flex', alignItems: 'center' } }, `${drill.date} 下钻${dv && !dv.exact ? ' · 宿主未更新，仅最近 100 轮窗口内的记录' : ''}`,
            h('button', { type: 'button', className: 'acp-btn', style: { marginLeft: 'auto', padding: '1px 8px', fontSize: 11 }, onClick: () => setDrill(null) }, '关闭')),
          drill.loading ? h('div', { className: 'acp-note' }, '正在读取当天数据…')
            : drill.error ? h('div', { className: 'acp-note', style: { color: 'var(--acp-err)' } }, drill.error)
              : dv ? h(Fragment, null,
                h('div', { className: 'acp-kv2' },
                  h('div', null, h('div', { className: 'l' }, tr('轮次')), h('div', { className: 'v' }, n0(dv.total.turns))),
                  h('div', null, h('div', { className: 'l' }, 'Token'), h('div', { className: 'v' }, compact(num(dv.total.inputTokens) + num(dv.total.outputTokens)))),
                  h('div', null, h('div', { className: 'l' }, tr('失败')), h('div', { className: 'v' }, n0(dv.total.failed))),
                  h('div', null, h('div', { className: 'l' }, tr('成功率')), h('div', { className: 'v' }, pct(dv.total.ok, dv.total.turns)))),
                h('div', { className: 'acp-sub-h' }, '当天 24h 分布'),
                h(HourChart, { hours: dv.hours }),
                dv.sessions.length ? h(Fragment, null,
                  h('div', { className: 'acp-sub-h' }, `当天会话 · ${dv.sessions.length} 个${dv.exact && dv.rows.length >= 100 ? '（仅最近 100 轮）' : ''}`),
                  h('div', { className: 'acp-scroll' }, h('table', { className: 'acp-table' },
                    h('thead', null, h('tr', null, ...['会话', '轮次', 'Token', '最近', ''].map((x, i) => h('th', { key: i, className: i === 1 || i === 2 ? 'num' : undefined }, x)))),
                    h('tbody', null, ...dv.sessions.slice(0, 10).map((s) => h('tr', { key: s.session || 'none' },
                      h('td', { title: sessTitle(s.session, s.cwd) }, s.session ? sessText(s.session, s.cwd) : '（无会话标识）'),
                      h('td', { className: 'num' }, n0(s.turns)),
                      h('td', { className: 'num' }, compact(s.tokens)),
                      h('td', null, ago(s.lastAt)),
                      h('td', null, s.session ? h('button', { type: 'button', className: 'acp-link', onClick: () => { setFilter({ session: s.session }); setDrill(null) } }, '筛选此会话') : null))))))) : null,
                !dv.rows.length ? h('div', { className: 'acp-note' }, '这一天在日志窗口内没有调用记录。') : null) : null)
      }

      return h('div', { className: `acp${compactMode ? ' compact' : ''}${mode === 'page' ? ' acp-page' : ''}` },
        h('style', null, CSS),
        mode === 'page' ? h('div', { className: 'acp-pagehead' },
          h('div', { className: 'acp-ph-row' }, h('h1', null, tr('ACP 洞察')), h(Guard, { name: 'version badge', render: () => h(VersionBadge, null) })),
          h('span', { className: 'sub' }, tr('全部会话的 ACP CLI 状态、模型与 Token 用量；点图表 / 会话行可交叉筛选，↗ 直接打开对应会话。'))) : null,
        h('div', { className: 'acp-hero' },
          h('div', { className: 'acp-row' },
            h('div', { className: 'acp-logo' }, h(Icon, { width: 18, height: 18, strokeWidth: 1.8 })),
            h('div', null,
              h('div', { className: 'acp-h1' }, mode === 'page' ? tr('ACP 控制台') : lockSession ? `本会话 · ${sessText(lockSession)}` : tr('ACP 控制台')),
              h('div', { className: 'acp-hsub' }, lockSession ? sessSub() : data ? `${providers.length} 个 CLI · ${modelsAll} 个模型 · ${loading ? tr('刷新中…') : data.pending ? '部分信息后台读取中…' : `更新于 ${fmtTime(data.generatedAt).slice(6)}`}` : tr('正在读取…'))),
            mode !== 'page' && !lockSession ? h(Guard, { name: 'version badge', render: () => h(VersionBadge, { small: true }) }) : null,
            h('span', { className: 'acp-sp' }),
            h(Guard, { name: 'today strip', render: todayStrip, resetKey: data?.generatedAt }),
            inflight.length ? h('span', { className: 'acp-live' }, h('i'), `进行中 ${inflight.length} 轮`) : null),
          h('div', { className: 'acp-ctl' },
            h('div', { className: 'acp-seg', role: 'tablist', 'aria-label': '时间范围' },
              ...RANGES.map(([v, l0], _i, _a, label = tr(l0)) => h('button', { key: v, type: 'button', role: 'tab', 'aria-selected': !customOn && range === v, className: !customOn && range === v ? 'on' : '', onClick: () => { setCustomOn(false); setRange(v) } }, label)),
              h('button', { key: 'custom', type: 'button', role: 'tab', 'aria-selected': customOn, className: customOn ? 'on' : '', title: tr('自定义起止日期'), onClick: () => setCustomOn(!customOn) }, '自定义')),
            customOn ? h(Fragment, null,
              h('input', { type: 'date', className: 'acp-date', value: fromStr, 'aria-label': '开始日期', onChange: (e) => setFromStr(e.target.value) }),
              h('span', { className: 'acp-tt-l' }, '至'),
              h('input', { type: 'date', className: 'acp-date', value: toStr, 'aria-label': '结束日期', onChange: (e) => setToStr(e.target.value) })) : null,
            h('button', { type: 'button', className: `acp-btn${compare ? ' on' : ''}`, disabled: !customValid && range === '0', title: tr('与上一个等长周期对比（KPI 环比 + 趋势图灰色虚线）'), onClick: () => setCompare(!compare) }, '环比'),
            h('span', { className: 'acp-sp' }),
            lockSession ? null : h('span', { className: 'acp-cfg-wrap' },
              h('button', {
                type: 'button', className: `acp-btn acp-cfg${discShown ? ' on' : ''}${discGuide ? ' guide' : ''}`, 'aria-expanded': String(discShown),
                title: discGuide && discFresh ? `发现 ${discFresh} 个可接入的 CLI，点这里配置` : '扫描本机 ACP CLI，添加或编辑 provider',
                onClick: toggleDisc,
              },
                h('svg', { viewBox: '0 0 24 24', width: 14, height: 14, fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', 'aria-hidden': true },
                  h('path', { d: 'M4 7h9M17 7h3M4 17h3M11 17h9' }), h('circle', { cx: 15, cy: 7, r: 2 }), h('circle', { cx: 9, cy: 17, r: 2 })),
                '配置 CLI',
                discFresh ? h('span', { className: 'n', title: `${discFresh} 个可添加` }, discFresh) : null),
              discGuide ? h('span', { className: 'acp-guide', 'aria-hidden': true }) : null,
              discCoach ? h('div', { className: 'acp-coach', role: 'status' },
                h('button', { type: 'button', className: 'body', onClick: toggleDisc },
                  h('span', { className: 'spark', 'aria-hidden': true }, '✦'),
                  h('span', null,
                    h('b', null, discFresh ? `发现 ${discFresh} 个可接入的 CLI` : '还没配置过本机 ACP CLI？'),
                    h('small', null, discFresh ? '点这里查看，按推荐配置一键添加' : '点这里扫描本机，添加或编辑 provider')))) : null),
            h('button', { type: 'button', className: `acp-btn${compactMode ? ' on' : ''}`, title: tr('紧凑模式：更小的间距与字号'), onClick: () => setCompactMode(!compactMode) }, tr('紧凑')),
            h('button', { type: 'button', className: 'acp-btn', title: tr('生成当前范围的 Markdown 用量报告'), onClick: () => { setCopied(false); setReport(weeklyReport({ usage, prev: data?.prev, rangeLabel, modelOf, nameOf, filter, providers })) } }, '一键报告'),
            h('button', { type: 'button', className: `acp-btn${auto ? ' on' : ''}`, onClick: () => setAuto(!auto), title: '每 15 秒刷新一次' }, auto ? '● 自动刷新' : '○ 自动刷新'),
            h('button', { type: 'button', className: 'acp-btn', disabled: loading, onClick: load }, loading ? tr('刷新中…') : tr('刷新')),
            h('a', { className: 'acp-btn', href: `${R.csv}?${query()}`, download: '', title: filterOn ? tr('导出当前范围 + 当前筛选的明细') : tr('导出当前范围的明细') }, tr('导出 CSV')),
            filterOn ? h('a', { className: 'acp-btn', href: `${R.csv}?${customValid ? `range=0&from=${fromMs}&to=${toMs}` : `range=${encodeURIComponent(range)}`}`, download: '' }, tr('导出全部')) : null)),
        !lockSession ? h('div', { className: 'acp-entries' },
          h('span', { className: 'acp-tt-l' }, '入口'),
          h('label', { title: '在左侧一级侧边栏显示「ACP 洞察」页' },
            h('input', { type: 'checkbox', checked: !!entries.page, onChange: () => savePrefs({ entries: { ...entries, page: !entries.page } }) }), '侧边栏洞察页'),
          h('label', { title: '在输入框注册 /acp 命令，弹出本会话用量' },
            h('input', { type: 'checkbox', checked: !!entries.slash, onChange: () => savePrefs({ entries: { ...entries, slash: !entries.slash } }) }), '/acp 命令'),
          h('label', { title: '输入框的模型选择列表里，每个渠道用不同颜色区分，渠道名放大加粗（对所有渠道生效，不只 ACP）' },
            h('input', { type: 'checkbox', checked: !!entries.pickerColor, onChange: () => savePrefs({ entries: { ...entries, pickerColor: !entries.pickerColor } }) }), '模型列表按渠道着色'),
          h('label', { title: '用左侧渠道栏 + 模型列表替换输入框的模型选择器；去掉勾选立即恢复 DSH 自带的' },
            h('input', { type: 'checkbox', checked: !!entries.railPicker, onChange: () => savePrefs({ entries: { ...entries, railPicker: !entries.railPicker } }) }), '模型选择器：渠道栏布局')) : null,
        verStale ? h('div', { className: 'acp-alert', role: 'status', style: { borderColor: 'color-mix(in srgb,var(--acp-warn) 45%,transparent)', background: 'color-mix(in srgb,var(--acp-warn) 6%,var(--acp-card))', color: 'var(--acp-warn)' } },
          cmpVer(data.version, CLIENT_VERSION) > 0
            ? `服务端已经是 v${data.version}，页面还在用旧代码 v${CLIENT_VERSION}（浏览器缓存）。点「刷新页面」即可；还不行再按 ⌘Q 完全退出 DSH 重新打开。`
            : `插件页面是 v${CLIENT_VERSION}，服务端仍在运行 v${data.version}，两边不一致，新功能可能不显示。请按 ⌘Q 完全退出 DSH 再打开（只关窗口不算），然后点「刷新页面」。`,
          h('button', { type: 'button', className: 'acp-btn', style: { marginLeft: 8, padding: '1px 10px', fontSize: 11 }, onClick: () => { try { window.location.reload() } catch { /* not in a browser */ } } }, tr('刷新页面'))) : null,
        lockSession && data && !data.usage?.count ? h('div', { className: 'acp-alert', role: 'status', style: { borderColor: 'color-mix(in srgb,var(--acp-in) 40%,transparent)', background: 'color-mix(in srgb,var(--acp-in) 6%,var(--acp-card))', color: 'inherit' } },
          '本会话还没有走过 ACP。只有选用 ACP 渠道的模型（模型选择器里「外部 CLI」分组，写作 provider/model）时，这一轮才会记入 ACP 统计；用其他渠道的模型聊天不会出现在这里。') : null,
        hostStale ? h('div', { className: 'acp-alert', style: { borderColor: 'color-mix(in srgb,var(--acp-warn) 45%,transparent)', background: 'color-mix(in srgb,var(--acp-warn) 6%,var(--acp-card))', color: 'var(--acp-warn)' } },
          '自定义区间 / 交叉筛选 / 环比需要更新后的宿主：请重启一次 DSH 生效。当前展示的是未应用这些选项的数据。') : null,
        err ? h('div', { className: 'acp-alert', role: 'alert' }, err, data ? null : h('div', { className: 'acp-note' }, '确认插件已加载最新版并重启过 DSH；接口 /api/llm-acp.dashboard 由宿主半侧注册。')) : null,
        !data && !err ? h(Skeleton) : null,
        data ? h(Fragment, null,
          filterOn ? h('div', { className: `acp-filterbar${hostFilterOk ? '' : ' warn'}` },
            h('span', null, '交叉筛选'),
            h('span', { className: 'chip', title: [filter.provider, filter.model, filter.session].filter(Boolean).join(' / ') }, filterLabel || '…'),
            h('span', { style: { color: 'var(--acp-muted)' } }, '全页卡片只统计它'),
            h('button', { type: 'button', className: 'acp-btn', style: { marginLeft: 'auto' }, onClick: () => setFilter({}) }, '清除筛选')) : null,
          h('div', { className: 'acp-kpis' },
            h(Kpi, { label: '接入 CLI', value: `${enabled}`, unit: `/ ${providers.length}`, sub: `${healthy} 个正常${enabled - healthy > 0 ? ` · ${enabled - healthy} 个需关注` : ''}`, color: '#8b5cf6' },
              h('div', { className: 'acp-dots' }, ...providers.map((p) => h('span', { key: p.id, title: p.statusText }, h('i', { style: { background: p.enabled ? colorOf(p.id) : 'var(--acp-b2)' } }), short(p.displayName))))),
            h(Kpi, { label: '可用模型', value: `${modelsOn}`, unit: `/ ${modelsAll}`, sub: modelsAll - modelsOn ? `已停用 ${modelsAll - modelsOn} 个` : tr('全部启用'), color: '#0ea5e9' },
              h('div', { className: 'acp-meter', style: { '--pc': '#0ea5e9', marginTop: 10 } }, h('i', { style: { width: `${modelsAll ? (modelsOn / modelsAll) * 100 : 0}%` } }))),
            h(Kpi, { label: `轮次 · ${rangeLabel}`, value: n0(t.turns), sub: `失败 ${n0(t.failed)} · 中断 ${n0(t.aborted)} · 进程 ${live}/${warm}`, color: num(t.turns) ? sColor : '#10b981',
              ring: num(t.turns) ? h(Ring, { value: success, label: `${success}%`, color: sColor }) : null },
              multi ? h(Spark, { values: days.map((d) => num(d.turns)), color: '#10b981' }) : null),
            h(Kpi, { label: tr('输入 Token'), value: compact(t.inputTokens), sub: num(t.cacheReadTokens) ? `缓存读 ${compact(t.cacheReadTokens)}` : `平均 ${compact(num(t.inputTokens) / Math.max(1, num(t.turns)))} / 轮`, color: C_IN },
              multi ? h(Spark, { values: days.map((d) => num(d.inputTokens)), color: C_IN }) : null),
            h(Kpi, { label: tr('输出 Token'), value: compact(t.outputTokens), sub: `平均 ${compact(num(t.outputTokens) / Math.max(1, num(t.turns)))} / 轮`, color: C_OUT },
              multi ? h(Spark, { values: days.map((d) => num(d.outputTokens)), color: C_OUT }) : null),
            h(Kpi, { label: tr('平均耗时'), value: num(t.turns) ? dur(num(t.ms) / num(t.turns)) : '-', sub: `P50 ${dur(usage.latency?.p50)} · P90 ${dur(usage.latency?.p90)}`, color: C_TIME },
              multi ? h(Spark, { values: days.map((d) => (d.turns ? num(d.ms) / d.turns : 0)), color: C_TIME }) : null)),
          data?.prev ? (() => {
            const pv = data.prev.total ?? {}
            const item = (label, cur, old, tone) => {
              const x = num(cur), y = num(old)
              if (!y) return h('span', { key: label }, label, ' ', h('b', null, x ? tr('新增') : tr('持平')))
              const d = Math.round(((x - y) / y) * 100)
              const cls = d === 0 || tone === 'neutral' ? '' : (d > 0) === (tone === 'goodUp') ? 'up' : 'dn'
              return h('span', { key: label }, label, ' ', h('b', { className: cls }, `${d > 0 ? '+' : ''}${d}%`))
            }
            return h('div', { className: 'acp-cmp' },
              h('span', null, `环比上期 · 等长 ${data.prev.byDay?.length ?? 0} 天`),
              item('轮次', t.turns, pv.turns, 'neutral'),
              item('Token', tokOf(t), tokOf(pv), 'neutral'),
              item('成功率', pctN(t.ok, t.turns), pctN(pv.ok, pv.turns), 'goodUp'),
              item('平均耗时', num(t.turns) ? num(t.ms) / num(t.turns) : 0, num(pv.turns) ? num(pv.ms) / num(pv.turns) : 0, 'goodDown'))
          })() : null,
          h(QualityStrip, { usage, modelOf }),

          h('div', { className: 'acp-grid' },
            multi ? h(DailyTrendCard, { days, recent: usage.recent, colorOf, nameOf, modelOf, type: chartType, dim: chartDim, onType: setChartType, onDim: setChartDim, prevValues, onDayClick: openDrill, drillPanel, card: fold('trend') })
              : h(Card, { className: 's8', title: '今日时段分布', ...fold('trend') }, h(HourChart, { hours: usage.hours ?? [], tall: true })),
            h(Card, { className: 's4', title: tr('提供方占比'), sub: '按 Token · 点击筛选', ...fold('share') },
              share.some((s) => s.value > 0) ? h(Donut, { items: share, center: compact(tokOf(t)), sub: 'Token 合计', onPick: pickProvider }) : h(Empty, { text: '暂无用量' }))),

          h('div', { className: 'acp-grid' },
            h(Card, { className: 's5', title: '模型排行', sub: '按 Token · Top 8 · 点击筛选', ...fold('rank') },
              usage.byModel.length ? h(Rank, { rows: usage.byModel, colorOf, nameOf, modelOf, onPick: pickModel, active: filter.model ? `${filter.provider}/${filter.model}` : '' }) : h(Empty, { text: '暂无调用' })),
            h(HeatmapCard, { cells: data.activity ?? [], metric: heatMetric, onMetric: setHeatMetric, card: fold('heat') }),
            h(Card, { className: 's3 m6', title: '时段分布', sub: rangeLabel, ...fold('hour') }, h(HourChart, { hours: usage.hours ?? [] }))),

          h('div', { className: 'acp-grid' },
            h(LatencyCard, { usage, colorOf, nameOf, modelOf, card: fold('latency') }),
            h(CacheCard, { usage, modelOf, card: fold('cache') }),
            h(CreditCard, { providers, byModel: usage.byModel, colorOf, nameOf, modelOf, card: fold('credit') }),
            h(ThroughputCard, { usage, modelOf, card: fold('throughput') }),
            h(TpsCard, { query: filterQuery(), reloadKey: data.generatedAt, ttft: usage.ttft, modelOf, card: fold('tps') })),

          !lockSession ? h('div', { className: 'acp-grid' },
            h(PriceRankCard, { colorOf, nameOf, card: fold('price') })) : null,

          h('div', { className: 'acp-grid' },
            h(DurationCard, { usage, colorOf, nameOf, card: fold('dur') }),
            h(ProjectCard, { usage, card: fold('proj') }),
            h(DepthCard, { usage, card: fold('depth') })),

          discShown ? h('div', { ref: discRef, style: { scrollMarginTop: 12 } },
            h(DiscoverCard, { providers, autoScan: true, canSave, onEditor: setEditor, onClose: providers.length ? () => setDiscOpen(false) : undefined })) : null,
          h('div', { className: 'acp-section' }, 'CLI / ACP 提供方', h('small', null, `${enabled} 个启用 · 「管理模型」里可以开关单个模型`)),
          h('div', { className: 'acp-provs' }, ...providers.map((p) => h(ProviderCard, {
            key: p.id, p, color: colorOf(p.id), usage, days, busy, act,
            onEdit: canSave && !lockSession ? () => setEditor({ mode: 'edit', id: p.id, spec: editSpecOf(p), title: short(p.displayName), efforts: p.runtime?.efforts }) : undefined,
            onRemove: canSave && !lockSession ? () => removeProv(p) : undefined,
            open: open[p.id] === true, setOpen: (v) => setOpenMap((o) => ({ ...o, [p.id]: v })),
          }))),

          inflight.length ? h(Card, { title: `进行中 · ${inflight.length}`, sub: '点击行查看该会话的独立统计' },
            h('div', { className: 'acp-scroll' }, h('table', { className: 'acp-table' },
              h('thead', null, h('tr', null,
                ...['开始时间', '提供方', '模型', '已运行', '超时', '会话'].map((x) => h('th', { key: x }, x)),
                h('th', { key: 'go', className: 'num' }, '统计'))),
              h('tbody', null, ...inflight.map((f) => {
                const k = flightKey(f)
                const on = selFlight === k
                const toggle = () => setSelFlight(on ? '' : k)
                return h('tr', {
                  key: k, className: `click${on ? ' sel' : ''}`, tabIndex: 0, role: 'button',
                  'aria-expanded': String(on), title: on ? '点击收起该会话统计' : '点击查看该会话的独立统计',
                  onClick: toggle, onKeyDown: (e) => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); toggle() } },
                },
                  h('td', null, fmtTime(f.startedAt)),
                  h('td', null, h(Prov, { color: colorOf(f.provider), name: f.name })),
                  h('td', { title: `${f.provider}/${f.model}` }, modelOf(f.provider, f.model)),
                  h('td', null, h(Chip, { kind: 'warn' }, dur(Date.now() - f.startedAt))),
                  h('td', null, h(TimeoutCell, { f, p: provOf(f.provider) })),
                  h('td', { title: sessTitle(f.session, f.cwd) }, sessText(f.session, f.cwd)),
                  h('td', { className: 'acp-go' }, h('button', { type: 'button', onClick: (e) => { e.stopPropagation(); toggle() } }, on ? '收起 ‹' : '查看 ›')))
              })))),
            selF ? h(SessionStats, { f: selF, recent: usage.recent, colorOf, nameOf, rangeLabel, provider: provOf(selF.provider), modelOf, sessInfo }) : null) : null,

          h('div', { className: 'acp-section' }, '用量明细', h('small', null, rangeLabel)),
          h('div', { className: 'acp-grid' },
            h(SessionDistCard, { usage, colorOf, nameOf, modelOf, sessText, sessTitle, metric: sdMetric, group: sdGroup, view: sdView, onMetric: setSdMetric, onGroup: setSdGroup, onView: setSdView, filter, onPickCell: pickSessKey, onPickSession: pickSession, onPickKey: pickKey, card: fold('sessdist') })),
          h('div', { className: 'acp-grid' },
            h(ErrorClassCard, { usage, card: fold('errclass') })),
          h('div', { className: 'acp-grid' },
            h(QuotaCard, { providers, colorOf, nameOf, card: fold('quota'), busy: busy === 'quota', onRefresh: refreshQuota })),
          h('div', { className: 'acp-grid' },
            h(Card, { className: usage.errors.length ? 's7' : 's12', title: tr('按模型'), sub: '点击行筛选全页', ...fold('bymodel') },
              usage.byModel.length ? h('div', { className: 'acp-scroll' }, h('table', { className: 'acp-table' },
                h('thead', null, h('tr', null, ...['模型', '轮次', '成功率', '输入', '输出', '平均耗时', '最近'].map((x, i) => h('th', { key: x, className: i >= 1 && i <= 5 ? 'num' : undefined }, x)))),
                h('tbody', null, ...usage.byModel.map((m) => {
                  const s = pctN(m.ok, m.turns)
                  const active = filter.provider === m.provider && filter.model === m.model
                  return h('tr', { key: `${m.provider}/${m.model}`, className: `click${active ? ' sel' : ''}`, title: active ? '点击取消筛选' : tr('点击让全页只看这个模型'), onClick: () => pickModel(m.provider, m.model) },
                    h('td', { title: `${m.provider}/${m.model}` }, h(Prov, { color: colorOf(m.provider), name: nameOf(m.provider), model: modelOf(m.provider, m.model) })),
                    h('td', { className: 'num' }, n0(m.turns)),
                    h('td', { className: 'num' }, h(Chip, { kind: s >= 90 ? 'ok' : s >= 60 ? 'warn' : 'fail' }, pct(m.ok, m.turns))),
                    h('td', { className: 'num' }, `${compact(m.inputTokens)}${star(m)}`),
                    h('td', { className: 'num' }, `${compact(m.outputTokens)}${star(m)}`),
                    h('td', { className: 'num' }, dur(m.ms / Math.max(1, m.turns))),
                    h('td', null, ago(m.lastAt)))
                })))) : h(Empty, { text: tr('所选范围内还没有调用记录') })),
            h(ErrorCard, { usage, nameOf, modelOf, card: fold('errors') })),

          h(Card, { title: '最近调用', sub: usage.recent.length ? `最近 ${usage.recent.length} 条 · 点会话看统计` : '', ...fold('recent') },
            usage.recent.length ? h(Fragment, null,
              h('div', { className: 'acp-tbar' },
                h('div', { className: 'acp-seg', role: 'tablist', 'aria-label': '按结果筛选' }, ...[['all', '全部'], ['ok', '成功'], ['failed', '失败'], ['aborted', '中断']].map(([v, label]) => h('button', { key: v, type: 'button', role: 'tab', 'aria-selected': tbl.result === v, className: tbl.result === v ? 'on' : '', onClick: () => setTbl((c) => ({ ...c, result: v })) }, label))),
                h('select', { value: tbl.model, 'aria-label': '按模型筛选', onChange: (e) => setTbl((c) => ({ ...c, model: e.target.value })) },
                  h('option', { value: '' }, '全部模型'),
                  ...recentModels.map((k) => h('option', { key: k, value: k }, `${nameOf(providerOfKey(k))} / ${modelOf(providerOfKey(k), modelName(k))}`))),
                h('input', { type: 'search', placeholder: '搜索会话 / 项目…', 'aria-label': '搜索会话', value: tbl.q, onChange: (e) => setTbl((c) => ({ ...c, q: e.target.value })) }),
                h('span', { className: 'acp-note', style: { margin: 0 } }, `${recentRows.length} / ${usage.recent.length} 条`)),
              h('div', { className: 'acp-scroll' }, h('table', { className: 'acp-table' },
                h('thead', null, h('tr', null, ...['时间', '提供方', '模型', '结果', '耗时', '输入', '输出', '会话'].map((x, i) => {
                  const sk = { 0: 'at', 4: 'ms', 5: 'inputTokens', 6: 'outputTokens' }[i]
                  return h('th', { key: x, className: `${i >= 4 && i <= 6 ? 'num' : ''}${sk ? ' sort' : ''}`.trim() || undefined, title: sk ? '点击排序' : undefined, onClick: sk ? () => setTbl((c) => ({ ...c, sort: sk, dir: c.sort === sk ? -c.dir : -1 })) : undefined },
                    x, sk && tbl.sort === sk ? (tbl.dir < 0 ? ' ▼' : ' ▲') : '')
                }))),
                h('tbody', null, ...recentRows.slice(0, recentN).map((r, i) => h('tr', { key: `${r.at}-${i}` },
                  h('td', null, fmtTime(r.at)),
                  h('td', null, h(Prov, { color: colorOf(r.provider), name: nameOf(r.provider) })),
                  h('td', { title: `${r.provider}/${r.model ?? 'default'}` }, modelOf(r.provider, r.model ?? 'default')),
                  h('td', null, h(ResultChip, { r })),
                  h('td', { className: 'num' }, dur(r.ms)),
                  h('td', { className: 'num' }, `${compact(r.inputTokens)}${star(r)}`),
                  h('td', { className: 'num' }, `${compact(r.outputTokens)}${star(r)}`),
                  h('td', { style: { color: 'var(--acp-muted)' }, title: sessTitle(r.session, r.cwd) },
                    r.session ? h('button', { type: 'button', className: 'acp-link', title: '点击查看该会话统计', onClick: () => setSelSession(selSession === r.session ? '' : r.session) }, sessText(r.session, r.cwd)) : sessText(r.session, r.cwd))))))),
              recentRows.length > recentN ? h('div', { style: { textAlign: 'center', marginTop: 8 } }, h('button', { type: 'button', className: 'acp-btn', onClick: () => setRecentN(recentN + 30) }, `显示更多 · 还有 ${recentRows.length - recentN} 条`)) : null,
              selSessRec ? h(SessionStats, { f: { session: selSession, provider: selSessRec.provider, model: selSessRec.model, cwd: selSessRec.cwd, startedAt: selSessRec.at, done: true }, recent: usage.recent, colorOf, nameOf, rangeLabel, provider: provOf(selSessRec.provider), modelOf, sessInfo, onFilterSession: (sid) => setFilter({ session: sid }) }) : null)
              : h(Empty, { text: '暂无调用记录' })),

          h('div', { className: 'acp-foot' }, `dsh-llm-acp v${data.version} · 进程 ${data.pid} · 用量 ${data.files?.usage ?? '-'} · 开关 ${data.files?.prefs ?? '-'}`),
          editor ? h(ProviderEditor, { init: editor, defaults: data?.defaults, takenIds: providers.map((p) => p.id), onClose: () => setEditor(null), onSaved }) : null,
          toast ? h('div', { className: 'acp-toast', role: 'status' }, toast) : null,
          report !== null ? h('div', { className: 'acp-modal', onClick: () => setReport(null) },
            h('div', { className: 'acp-modal-box', onClick: (e) => e.stopPropagation() },
              h('div', { className: 'acp-ct' }, h('span', null, '用量报告 · Markdown'), h('span', { className: 'sub' }, rangeLabel)),
              h('textarea', { readOnly: true, value: report, 'aria-label': '报告内容', spellCheck: false }),
              h('div', { className: 'acp-tools', style: { marginTop: 10 } },
                h('button', {
                  type: 'button', className: 'acp-btn primary', onClick: () => {
                    const done = () => { setCopied(true); setTimeout(() => setCopied(false), 2000) }
                    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) navigator.clipboard.writeText(report).then(done, () => { })
                    else if (typeof document !== 'undefined') { const ta = document.querySelector('.acp-modal-box textarea'); ta?.select?.(); try { document.execCommand('copy'); done() } catch { /* manual copy */ } }
                  },
                }, copied ? '已复制 ✓' : '复制全文'),
                h('button', { type: 'button', className: 'acp-btn', onClick: () => downloadBlob(new Blob([report], { type: 'text/markdown;charset=utf-8' }), `acp-report-${dateStr(Date.now())}.md`) }, '下载 .md'),
                h('button', { type: 'button', className: 'acp-btn', onClick: () => setReport(null) }, '关闭')))) : null) : null)
    }

    function Title() { useStore(langStore); return h('span', null, isEn() ? en.title : zh.title) }
    function Icon(props) {
      return h('svg', { viewBox: '0 0 24 24', width: 24, height: 24, fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round', ...props },
        h('rect', { x: 3, y: 4, width: 18, height: 14, rx: 2 }),
        h('path', { d: 'M7 9l3 2.5L7 14' }),
        h('path', { d: 'M12 14h5' }),
        h('path', { d: 'M8 21h8' }))
    }

    // ── entries: first-level「ACP 洞察」page + /acp command (dsh-llm-quick parity) ─────────
    let CTX = null // client plugin context, set in apply(); services are read lazily and optionally
    const svc = (name) => { try { return CTX?.get?.(name) } catch { return undefined } }
    const openConsoleTab = () => {
      const sr = svc('sidebarRight')
      if (!sr || typeof sr.openTab !== 'function') return false
      try { sr.openTab(KIND); return true } catch { return false }
    }

    // /acp: which session's modal is open ('' = none), and the typed token to consume on close.
    const modalStore = createStore('')
    const pendingSlash = new Map()
    const consumeSlash = (sid) => {
      const guard = pendingSlash.get(sid)
      pendingSlash.delete(sid)
      if (!guard) return
      try {
        const sc = svc('sessions')?.scope?.(sid)
        if (sc && typeof sc.bail === 'function') sc.bail(sc, 'slash/input-consume-token', { guard })
      } catch {}
    }
    const slashSource = () => ({
      trigger: '/', name: SLASH, order: 3,
      candidates: (_s, n) => {
        if (n?.position !== 'leading') return Promise.resolve([])
        const q = String(n?.query ?? '').trim().toLowerCase()
        if (q !== '' && !SLASH.startsWith(q)) return Promise.resolve([])
        return Promise.resolve([{ name: SLASH, label: 'acp', icon: Icon, section: 'ACP', description: '本会话 ACP 用量：提供方、模型、Token 与最近调用' }])
      },
      onPick: (e) => {
        const sid = e?.session?.sessionId
        if (!sid) return undefined
        pendingSlash.set(sid, { kind: 'span', span: e.span })
        modalStore.set(sid)
        return 'handled'
      },
      matchEnter: (s, text) => {
        if (text !== `/${SLASH}` || !s?.sessionId) return Promise.resolve(undefined)
        pendingSlash.set(s.sessionId, { kind: 'bare-token', token: `/${SLASH}` })
        modalStore.set(s.sessionId)
        return Promise.resolve('handled')
      },
    })
    /** Register `make()`'s disposers while pred(entries) holds; follow entry toggles live. */
    function gate(pred, make) {
      let live = null
      const off = () => { if (!live) return; for (const d of live.splice(0)) { try { d() } catch {} } live = null }
      const sync = () => {
        let on = false
        try { on = !!pred(entryStore.get()) } catch {}
        if (on && !live) {
          live = []
          try { for (const d of make() || []) if (typeof d === 'function') live.push(d) }
          catch (e) { console.warn('llm-acp: entry registration failed', e) }
        } else if (!on && live) off()
      }
      sync()
      const unsub = entryStore.subscribe(sync)
      return () => { unsub(); off() }
    }

    // ── model picker tint: colour every provider group in DSH's composer model list ──────────
    // DSH's ModelSelect renders each provider as <section data-menu-group> with a
    // [data-menu-group-heading] and wraps every model label in <span data-provider-id data-model-id>.
    // We only add attributes + a CSS variable to those nodes (no component replacement, and the
    // single-owner `conversation.input.model.label` slot stays free for other plugins).
    const PICK_PALETTE = ['#6366f1', '#10b981', '#f59e0b', '#ec4899', '#0ea5e9', '#8b5cf6', '#84cc16', '#f43f5e', '#14b8a6', '#f97316', '#a855f7', '#06b6d4']
    const PICK_KEY = 'dsh-llm-acp.pickerColors.v1'
    let pickMap = null
    /** Stable, collision-free colour per provider id: first-seen order, persisted in localStorage. */
    function pickColorOf(id) {
      if (!pickMap) { try { pickMap = (typeof localStorage !== 'undefined' && JSON.parse(localStorage.getItem(PICK_KEY))) || {} } catch { pickMap = {} } }
      if (!Object.prototype.hasOwnProperty.call(pickMap, id)) {
        const used = new Set(Object.values(pickMap))
        let i = 0
        while (used.has(i) && i < PICK_PALETTE.length) i++
        pickMap[id] = i < PICK_PALETTE.length ? i : Object.keys(pickMap).length % PICK_PALETTE.length
        try { localStorage.setItem(PICK_KEY, JSON.stringify(pickMap)) } catch { /* storage unavailable */ }
      }
      return PICK_PALETTE[num(pickMap[id]) % PICK_PALETTE.length]
    }
    const PICK_CSS = `
section[data-menu-group][data-acp-pc]>[data-menu-group-heading]{font-size:15px;line-height:22px;font-weight:700;letter-spacing:.01em;color:color-mix(in srgb,var(--acp-pc) 80%,var(--dsw-alias-label-primary,#1f2328))}
section[data-menu-group][data-acp-pc]>[data-menu-group-heading]::before{content:"";display:inline-block;width:4px;height:16px;border-radius:2px;margin-right:7px;vertical-align:-3px;background:var(--acp-pc)}
span[data-provider-id][data-model-id][data-acp-pc]::before{content:"";display:inline-block;width:7px;height:7px;border-radius:50%;margin-right:7px;vertical-align:1px;background:var(--acp-pc)}
section[data-menu-group][data-acp-pc] button[role="menuitemradio"][data-highlighted]:not(:disabled){background:color-mix(in srgb,var(--acp-pc) 12%,transparent)}
`
    function paintPicker(root) {
      const mark = (el, c) => { if (el.getAttribute('data-acp-pc') !== c) { el.setAttribute('data-acp-pc', c); el.style.setProperty('--acp-pc', c) } }
      // Sections first, in menu order, so first-seen colours follow the picker's provider order.
      for (const sec of root.querySelectorAll('section[data-menu-group]')) {
        if (sec.closest?.('[data-acp-mp]')) continue
        const lab = sec.querySelector('[data-provider-id][data-model-id]')
        if (lab) mark(sec, pickColorOf(lab.getAttribute('data-provider-id')))
      }
      // The rail picker draws its own dots and avatars; only DSH's own lists get the tint.
      for (const el of root.querySelectorAll('span[data-provider-id][data-model-id]')) if (!el.closest?.('[data-acp-mp]')) mark(el, pickColorOf(el.getAttribute('data-provider-id')))
    }
    /** Install the tint (style + observer); returns its disposer. */
    function installPickerTint() {
      if (typeof document === 'undefined' || !document.body || typeof MutationObserver === 'undefined') return () => {}
      const st = document.createElement('style')
      st.setAttribute('data-llm-acp', 'picker-tint')
      st.textContent = PICK_CSS
      document.head.appendChild(st)
      let raf = 0
      const run = () => { raf = 0; try { paintPicker(document.body) } catch { /* ignore */ } }
      const mo = new MutationObserver((recs) => {
        if (raf) return
        if (!recs.some((r) => r.type === 'attributes' || r.addedNodes.length > 0)) return
        raf = requestAnimationFrame(run)
      })
      mo.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-provider-id'] })
      run()
      return () => {
        mo.disconnect()
        if (raf) cancelAnimationFrame(raf)
        st.remove()
        for (const el of document.querySelectorAll('[data-acp-pc]')) { el.removeAttribute('data-acp-pc'); el.style.removeProperty('--acp-pc') }
      }
    }

    // ── rail model picker: provider rail + model list in the composer model seat ──────────────
    // Registers into DSH's single `conversation.input.model` seat: a dynamically registered entry
    // shadows the shipped ModelSelect, and unregistering it (entry switch off) or a crash in it
    // brings the shipped one back. Data and selection ride the SAME per-session directory
    // (ctx.modelDirectories) as the /model popup, so either entry shows what the other picked.
    let ReactDOM = null
    try { ReactDOM = require('react-dom') } catch { ReactDOM = null }
    const MP_RATE_RE = /(?:^|[^\w.])(\d+(?:\.\d+)?)\s*[x×](?![a-z0-9])/i
    const MP_RATE_RE2 = /(?:^|[^\w])[x×]\s*(\d+(?:\.\d+)?)(?![\w.])/i
    const MP_CTX_RE = /(?:^|[^\w.])(\d+(?:\.\d+)?)\s*([KM])(?![a-zA-Z0-9])/
    /** ACP model names carry their credit rate as " · 0.50x" (lib/adapter.js withRate). */
    const MP_NAME_RATE_RE = /\s+·\s+(\d+(?:\.\d+)?)x$/i
    /** Same rule as lib/prefs.js MODEL_ID_RE: the ids「添加并使用」accepts. */
    const MP_MODEL_ID_RE = /^[A-Za-z0-9][\w.:@+/-]{0,127}$/
    const hasRate = (s) => MP_RATE_RE.test(s) || MP_RATE_RE2.test(s)
    /** "glm-5 · 0.50x" → { name: 'glm-5', rate: 0.5 }; a name without the suffix is kept as is. */
    function mpSplitRate(name) {
      const s = String(name ?? '')
      const m = MP_NAME_RATE_RE.exec(s)
      return m ? { name: s.slice(0, m.index), rate: Number(m[1]) } : { name: s, rate: undefined }
    }
    const mpRateTag = (v) => (v === 0 ? { text: '免费', free: true } : { text: `${+v.toFixed(2)}×` })
    /** Row tags: the catalog badge, the rate (name suffix, else description), a context window from the description. */
    function mpTags(m, resolve) {
      let badge = ''
      try { const t = m?.badge?.text; badge = t === undefined ? '' : String(resolve ? resolve(t) : t) } catch { badge = '' }
      const split = mpSplitRate(m?.name)
      const desc = String(m?.description ?? '')
      const out = []
      if (badge) out.push({ text: badge, tone: m.badge?.tone })
      if (split.rate !== undefined && Number.isFinite(split.rate)) out.push(mpRateTag(split.rate))
      else if (!hasRate(split.name) && !hasRate(badge)) {
        const r = MP_RATE_RE.exec(desc) ?? MP_RATE_RE2.exec(desc)
        const v = r ? Number(r[1]) : NaN
        if (Number.isFinite(v)) out.push(mpRateTag(v))
      }
      if (!MP_CTX_RE.test(split.name) && !MP_CTX_RE.test(badge)) {
        const c = MP_CTX_RE.exec(desc)
        if (c) out.push({ text: `${c[1]}${c[2]}` })
      }
      return out
    }
    /** "kiro/glm-5" → { provider: 'kiro', model: 'glm-5' }; null unless both sides are non-empty. */
    function mpParseTyped(q) {
      const s = String(q ?? '').trim()
      const i = s.indexOf('/')
      if (i <= 0 || i === s.length - 1) return null
      return { provider: s.slice(0, i), model: s.slice(i + 1) }
    }
    /** DSH's own provider order: DeepSeek account, DeepSeek, then catalog order. */
    const mpOrder = (gs) => {
      const rank = (id) => (id === 'deepseek-account' ? 0 : id === 'deepseek' ? 1 : 2)
      return [...(gs ?? [])].map((g, i) => [g, i]).sort((a, b) => rank(a[0].id) - rank(b[0].id) || a[1] - b[1]).map(([g]) => g)
    }
    const mpKey = (p, m) => `${p}/${m}`
    // <lobe-icons> generated by scripts/lobe-icons.mjs from @lobehub/icons-static-svg@1.107.0
    // (MIT License, (c) LobeHub, https://lobehub.com/icons). The logos are trademarks of their owners.
    const LOBE_ICONS = Object.freeze({
      claude: { mono: false, svg: "<svg viewBox=\"0 0 24 24\" xmlns=\"http://www.w3.org/2000/svg\"><path d=\"M4.709 15.955l4.72-2.647.08-.23-.08-.128H9.2l-.79-.048-2.698-.073-2.339-.097-2.266-.122-.571-.121L0 11.784l.055-.352.48-.321.686.06 1.52.103 2.278.158 1.652.097 2.449.255h.389l.055-.157-.134-.098-.103-.097-2.358-1.596-2.552-1.688-1.336-.972-.724-.491-.364-.462-.158-1.008.656-.722.881.06.225.061.893.686 1.908 1.476 2.491 1.833.365.304.145-.103.019-.073-.164-.274-1.355-2.446-1.446-2.49-.644-1.032-.17-.619a2.97 2.97 0 01-.104-.729L6.283.134 6.696 0l.996.134.42.364.62 1.414 1.002 2.229 1.555 3.03.456.898.243.832.091.255h.158V9.01l.128-1.706.237-2.095.23-2.695.08-.76.376-.91.747-.492.584.28.48.685-.067.444-.286 1.851-.559 2.903-.364 1.942h.212l.243-.242.985-1.306 1.652-2.064.73-.82.85-.904.547-.431h1.033l.76 1.129-.34 1.166-1.064 1.347-.881 1.142-1.264 1.7-.79 1.36.073.11.188-.02 2.856-.606 1.543-.28 1.841-.315.833.388.091.395-.328.807-1.969.486-2.309.462-3.439.813-.042.03.049.061 1.549.146.662.036h1.622l3.02.225.79.522.474.638-.079.485-1.215.62-1.64-.389-3.829-.91-1.312-.329h-.182v.11l1.093 1.068 2.006 1.81 2.509 2.33.127.578-.322.455-.34-.049-2.205-1.657-.851-.747-1.926-1.62h-.128v.17l.444.649 2.345 3.521.122 1.08-.17.353-.608.213-.668-.122-1.374-1.925-1.415-2.167-1.143-1.943-.14.08-.674 7.254-.316.37-.729.28-.607-.461-.322-.747.322-1.476.389-1.924.315-1.53.286-1.9.17-.632-.012-.042-.14.018-1.434 1.967-2.18 2.945-1.726 1.845-.414.164-.717-.37.067-.662.401-.589 2.388-3.036 1.44-1.882.93-1.086-.006-.158h-.055L4.132 18.56l-1.13.146-.487-.456.061-.746.231-.243 1.908-1.312-.006.006z\" fill=\"#D97757\" fill-rule=\"nonzero\"></path></svg>" },
      anthropic: { mono: true, svg: "<svg fill=\"currentColor\" fill-rule=\"evenodd\" viewBox=\"0 0 24 24\" xmlns=\"http://www.w3.org/2000/svg\"><path d=\"M13.827 3.52h3.603L24 20h-3.603l-6.57-16.48zm-7.258 0h3.767L16.906 20h-3.674l-1.343-3.461H5.017l-1.344 3.46H0L6.57 3.522zm4.132 9.959L8.453 7.687 6.205 13.48H10.7z\"></path></svg>" },
      openai: { mono: true, svg: "<svg fill=\"currentColor\" fill-rule=\"evenodd\" viewBox=\"0 0 24 24\" xmlns=\"http://www.w3.org/2000/svg\"><path d=\"M9.205 8.658v-2.26c0-.19.072-.333.238-.428l4.543-2.616c.619-.357 1.356-.523 2.117-.523 2.854 0 4.662 2.212 4.662 4.566 0 .167 0 .357-.024.547l-4.71-2.759a.797.797 0 00-.856 0l-5.97 3.473zm10.609 8.8V12.06c0-.333-.143-.57-.429-.737l-5.97-3.473 1.95-1.118a.433.433 0 01.476 0l4.543 2.617c1.309.76 2.189 2.378 2.189 3.948 0 1.808-1.07 3.473-2.76 4.163zM7.802 12.703l-1.95-1.142c-.167-.095-.239-.238-.239-.428V5.899c0-2.545 1.95-4.472 4.591-4.472 1 0 1.927.333 2.712.928L8.23 5.067c-.285.166-.428.404-.428.737v6.898zM12 15.128l-2.795-1.57v-3.33L12 8.658l2.795 1.57v3.33L12 15.128zm1.796 7.23c-1 0-1.927-.332-2.712-.927l4.686-2.712c.285-.166.428-.404.428-.737v-6.898l1.974 1.142c.167.095.238.238.238.428v5.233c0 2.545-1.974 4.472-4.614 4.472zm-5.637-5.303l-4.544-2.617c-1.308-.761-2.188-2.378-2.188-3.948A4.482 4.482 0 014.21 6.327v5.423c0 .333.143.571.428.738l5.947 3.449-1.95 1.118a.432.432 0 01-.476 0zm-.262 3.9c-2.688 0-4.662-2.021-4.662-4.519 0-.19.024-.38.047-.57l4.686 2.71c.286.167.571.167.856 0l5.97-3.448v2.26c0 .19-.07.333-.237.428l-4.543 2.616c-.619.357-1.356.523-2.117.523zm5.899 2.83a5.947 5.947 0 005.827-4.756C22.287 18.339 24 15.84 24 13.296c0-1.665-.713-3.282-1.998-4.448.119-.5.19-.999.19-1.498 0-3.401-2.759-5.947-5.946-5.947-.642 0-1.26.095-1.88.31A5.962 5.962 0 0010.205 0a5.947 5.947 0 00-5.827 4.757C1.713 5.447 0 7.945 0 10.49c0 1.666.713 3.283 1.998 4.448-.119.5-.19 1-.19 1.499 0 3.401 2.759 5.946 5.946 5.946.642 0 1.26-.095 1.88-.309a5.96 5.96 0 004.162 1.713z\"></path></svg>" },
      gemini: { mono: false, svg: "<svg viewBox=\"0 0 24 24\" xmlns=\"http://www.w3.org/2000/svg\"><path d=\"M20.616 10.835a14.147 14.147 0 01-4.45-3.001 14.111 14.111 0 01-3.678-6.452.503.503 0 00-.975 0 14.134 14.134 0 01-3.679 6.452 14.155 14.155 0 01-4.45 3.001c-.65.28-1.318.505-2.002.678a.502.502 0 000 .975c.684.172 1.35.397 2.002.677a14.147 14.147 0 014.45 3.001 14.112 14.112 0 013.679 6.453.502.502 0 00.975 0c.172-.685.397-1.351.677-2.003a14.145 14.145 0 013.001-4.45 14.113 14.113 0 016.453-3.678.503.503 0 000-.975 13.245 13.245 0 01-2.003-.678z\" fill=\"#3186FF\"></path><path d=\"M20.616 10.835a14.147 14.147 0 01-4.45-3.001 14.111 14.111 0 01-3.678-6.452.503.503 0 00-.975 0 14.134 14.134 0 01-3.679 6.452 14.155 14.155 0 01-4.45 3.001c-.65.28-1.318.505-2.002.678a.502.502 0 000 .975c.684.172 1.35.397 2.002.677a14.147 14.147 0 014.45 3.001 14.112 14.112 0 013.679 6.453.502.502 0 00.975 0c.172-.685.397-1.351.677-2.003a14.145 14.145 0 013.001-4.45 14.113 14.113 0 016.453-3.678.503.503 0 000-.975 13.245 13.245 0 01-2.003-.678z\" fill=\"url(#lobe-icons-gemini-0-_R_0_)\"></path><path d=\"M20.616 10.835a14.147 14.147 0 01-4.45-3.001 14.111 14.111 0 01-3.678-6.452.503.503 0 00-.975 0 14.134 14.134 0 01-3.679 6.452 14.155 14.155 0 01-4.45 3.001c-.65.28-1.318.505-2.002.678a.502.502 0 000 .975c.684.172 1.35.397 2.002.677a14.147 14.147 0 014.45 3.001 14.112 14.112 0 013.679 6.453.502.502 0 00.975 0c.172-.685.397-1.351.677-2.003a14.145 14.145 0 013.001-4.45 14.113 14.113 0 016.453-3.678.503.503 0 000-.975 13.245 13.245 0 01-2.003-.678z\" fill=\"url(#lobe-icons-gemini-1-_R_0_)\"></path><path d=\"M20.616 10.835a14.147 14.147 0 01-4.45-3.001 14.111 14.111 0 01-3.678-6.452.503.503 0 00-.975 0 14.134 14.134 0 01-3.679 6.452 14.155 14.155 0 01-4.45 3.001c-.65.28-1.318.505-2.002.678a.502.502 0 000 .975c.684.172 1.35.397 2.002.677a14.147 14.147 0 014.45 3.001 14.112 14.112 0 013.679 6.453.502.502 0 00.975 0c.172-.685.397-1.351.677-2.003a14.145 14.145 0 013.001-4.45 14.113 14.113 0 016.453-3.678.503.503 0 000-.975 13.245 13.245 0 01-2.003-.678z\" fill=\"url(#lobe-icons-gemini-2-_R_0_)\"></path><defs><linearGradient gradientUnits=\"userSpaceOnUse\" id=\"lobe-icons-gemini-0-_R_0_\" x1=\"7\" x2=\"11\" y1=\"15.5\" y2=\"12\"><stop stop-color=\"#08B962\"></stop><stop offset=\"1\" stop-color=\"#08B962\" stop-opacity=\"0\"></stop></linearGradient><linearGradient gradientUnits=\"userSpaceOnUse\" id=\"lobe-icons-gemini-1-_R_0_\" x1=\"8\" x2=\"11.5\" y1=\"5.5\" y2=\"11\"><stop stop-color=\"#F94543\"></stop><stop offset=\"1\" stop-color=\"#F94543\" stop-opacity=\"0\"></stop></linearGradient><linearGradient gradientUnits=\"userSpaceOnUse\" id=\"lobe-icons-gemini-2-_R_0_\" x1=\"3.5\" x2=\"17.5\" y1=\"13.5\" y2=\"12\"><stop stop-color=\"#FABC12\"></stop><stop offset=\".46\" stop-color=\"#FABC12\" stop-opacity=\"0\"></stop></linearGradient></defs></svg>" },
      deepseek: { mono: false, svg: "<svg viewBox=\"0 0 24 24\" xmlns=\"http://www.w3.org/2000/svg\"><path d=\"M23.748 4.482c-.254-.124-.364.113-.512.234-.051.039-.094.09-.137.136-.372.397-.806.657-1.373.626-.829-.046-1.537.214-2.163.848-.133-.782-.575-1.248-1.247-1.548-.352-.156-.708-.311-.955-.65-.172-.241-.219-.51-.305-.774-.055-.16-.11-.323-.293-.35-.2-.031-.278.136-.356.276-.313.572-.434 1.202-.422 1.84.027 1.436.633 2.58 1.838 3.393.137.093.172.187.129.323-.082.28-.18.552-.266.833-.055.179-.137.217-.329.14a5.526 5.526 0 01-1.736-1.18c-.857-.828-1.631-1.742-2.597-2.458a11.365 11.365 0 00-.689-.471c-.985-.957.13-1.743.388-1.836.27-.098.093-.432-.779-.428-.872.004-1.67.295-2.687.684a3.055 3.055 0 01-.465.137 9.597 9.597 0 00-2.883-.102c-1.885.21-3.39 1.102-4.497 2.623C.082 8.606-.231 10.684.152 12.85c.403 2.284 1.569 4.175 3.36 5.653 1.858 1.533 3.997 2.284 6.438 2.14 1.482-.085 3.133-.284 4.994-1.86.47.234.962.327 1.78.397.63.059 1.236-.03 1.705-.128.735-.156.684-.837.419-.961-2.155-1.004-1.682-.595-2.113-.926 1.096-1.296 2.746-2.642 3.392-7.003.05-.347.007-.565 0-.845-.004-.17.035-.237.23-.256a4.173 4.173 0 001.545-.475c1.396-.763 1.96-2.015 2.093-3.517.02-.23-.004-.467-.247-.588zM11.581 18c-2.089-1.642-3.102-2.183-3.52-2.16-.392.024-.321.471-.235.763.09.288.207.486.371.739.114.167.192.416-.113.603-.673.416-1.842-.14-1.897-.167-1.361-.802-2.5-1.86-3.301-3.307-.774-1.393-1.224-2.887-1.298-4.482-.02-.386.093-.522.477-.592a4.696 4.696 0 011.529-.039c2.132.312 3.946 1.265 5.468 2.774.868.86 1.525 1.887 2.202 2.891.72 1.066 1.494 2.082 2.48 2.914.348.292.625.514.891.677-.802.09-2.14.11-3.054-.614zm1-6.44a.306.306 0 01.415-.287.302.302 0 01.2.288.306.306 0 01-.31.307.303.303 0 01-.304-.308zm3.11 1.596c-.2.081-.399.151-.59.16a1.245 1.245 0 01-.798-.254c-.274-.23-.47-.358-.552-.758a1.73 1.73 0 01.016-.588c.07-.327-.008-.537-.239-.727-.187-.156-.426-.199-.688-.199a.559.559 0 01-.254-.078c-.11-.054-.2-.19-.114-.358.028-.054.16-.186.192-.21.356-.202.767-.136 1.146.016.352.144.618.408 1.001.782.391.451.462.576.685.914.176.265.336.537.445.848.067.195-.019.354-.25.452z\" fill=\"#4D6BFE\"></path></svg>" },
      qwen: { mono: false, svg: "<svg viewBox=\"0 0 24 24\" xmlns=\"http://www.w3.org/2000/svg\"><path d=\"M19.713 2.825h-5.907c0-.251-.066-.503-.196-.728L12.819.728A1.46 1.46 0 0 0 11.559 0h-1.58c-.52 0-1 .275-1.26.728l-2.42 4.19a1.45 1.45 0 0 0 0 1.453l.791 1.37c.26.448.74.727 1.26.727h11.36c.52 0 1-.275 1.26-.728l.79-1.37a1.45 1.45 0 0 0 0-1.451l-.79-1.37a1.46 1.46 0 0 0-1.26-.728zM.195 9.905l2.951 5.115a1.46 1.46 0 0 0-.531.531l-.791 1.37a1.45 1.45 0 0 0 0 1.452l.79 1.37c.26.448.74.727 1.26.727h4.84c.52 0 1-.275 1.26-.728l.79-1.37a1.45 1.45 0 0 0 0-1.451L5.086 7.083a1.46 1.46 0 0 0-1.26-.728h-1.58c-.52 0-1 .276-1.26.728l-.79 1.37a1.45 1.45 0 0 0 0 1.452m15.888 13.367 2.951-5.115c.217.125.469.196.728.196h1.582c.52 0 1-.275 1.26-.728l.79-1.37a1.45 1.45 0 0 0 0-1.451l-2.42-4.191a1.46 1.46 0 0 0-1.259-.728h-1.582c-.52 0-1 .276-1.259.728l-5.678 9.838a1.45 1.45 0 0 0 0 1.452l.79 1.37c.26.448.74.727 1.26.727h1.582c.52 0 1-.275 1.26-.728z\" fill=\"#082dff\"></path></svg>" },
      zhipu: { mono: false, svg: "<svg viewBox=\"0 0 24 24\" xmlns=\"http://www.w3.org/2000/svg\"><path d=\"M11.991 23.503a.24.24 0 00-.244.248.24.24 0 00.244.249.24.24 0 00.245-.249.24.24 0 00-.22-.247l-.025-.001zM9.671 5.365a1.697 1.697 0 011.099 2.132l-.071.172-.016.04-.018.054c-.07.16-.104.32-.104.498-.035.71.47 1.279 1.186 1.314h.366c1.309.053 2.338 1.173 2.286 2.523-.052 1.332-1.152 2.38-2.478 2.327h-.174c-.715.018-1.274.64-1.239 1.368 0 .124.018.23.053.337.209.373.54.658.96.8.75.23 1.517-.125 1.9-.782l.018-.035c.402-.64 1.17-.96 1.92-.711.854.284 1.378 1.226 1.099 2.167a1.661 1.661 0 01-2.077 1.102 1.711 1.711 0 01-.907-.711l-.017-.035c-.2-.323-.463-.58-.851-.711l-.056-.018a1.646 1.646 0 00-1.954.746 1.66 1.66 0 01-1.065.764 1.677 1.677 0 01-1.989-1.279c-.209-.906.332-1.83 1.257-2.043a1.51 1.51 0 01.296-.035h.018c.68-.071 1.151-.622 1.116-1.333a1.307 1.307 0 00-.227-.693 2.515 2.515 0 01-.366-1.403 2.39 2.39 0 01.366-1.208c.14-.195.21-.444.227-.693.018-.71-.506-1.261-1.186-1.332l-.07-.018a1.43 1.43 0 01-.299-.07l-.05-.019a1.7 1.7 0 01-1.047-2.114 1.68 1.68 0 012.094-1.101zm-5.575 10.11c.26-.264.639-.367.994-.27.355.096.633.379.728.74.095.362-.007.748-.267 1.013-.402.41-1.053.41-1.455 0a1.062 1.062 0 010-1.482zm14.845-.294c.359-.09.738.024.992.297.254.274.344.665.237 1.025-.107.36-.396.634-.756.718-.551.128-1.1-.22-1.23-.781a1.05 1.05 0 01.757-1.26zm-.064-4.39c.314.32.49.753.49 1.206 0 .452-.176.886-.49 1.206-.315.32-.74.5-1.185.5-.444 0-.87-.18-1.184-.5a1.727 1.727 0 010-2.412 1.654 1.654 0 012.369 0zm-11.243.163c.364.484.447 1.128.218 1.691a1.665 1.665 0 01-2.188.923c-.855-.36-1.26-1.358-.907-2.228a1.68 1.68 0 011.33-1.038c.593-.08 1.183.169 1.547.652zm11.545-4.221c.368 0 .708.2.892.524.184.324.184.724 0 1.048a1.026 1.026 0 01-.892.524c-.568 0-1.03-.47-1.03-1.048 0-.579.462-1.048 1.03-1.048zm-14.358 0c.368 0 .707.2.891.524.184.324.184.724 0 1.048a1.026 1.026 0 01-.891.524c-.569 0-1.03-.47-1.03-1.048 0-.579.461-1.048 1.03-1.048zm10.031-1.475c.925 0 1.675.764 1.675 1.706s-.75 1.705-1.675 1.705-1.674-.763-1.674-1.705c0-.942.75-1.706 1.674-1.706zm-2.626-.684c.362-.082.653-.356.761-.718a1.062 1.062 0 00-.238-1.028 1.017 1.017 0 00-.996-.294c-.547.14-.881.7-.752 1.257.13.558.675.907 1.225.783zm0 16.876c.359-.087.644-.36.75-.72a1.062 1.062 0 00-.237-1.019 1.018 1.018 0 00-.985-.301 1.037 1.037 0 00-.762.717c-.108.361-.017.754.239 1.028.245.263.606.377.953.305l.043-.01zM17.19 3.5a.631.631 0 00.628-.64c0-.355-.279-.64-.628-.64a.631.631 0 00-.628.64c0 .355.28.64.628.64zm-10.38 0a.631.631 0 00.628-.64c0-.355-.28-.64-.628-.64a.631.631 0 00-.628.64c0 .355.279.64.628.64zm-5.182 7.852a.631.631 0 00-.628.64c0 .354.28.639.628.639a.63.63 0 00.627-.606l.001-.034a.62.62 0 00-.628-.64zm5.182 9.13a.631.631 0 00-.628.64c0 .355.279.64.628.64a.631.631 0 00.628-.64c0-.355-.28-.64-.628-.64zm10.38.018a.631.631 0 00-.628.64c0 .355.28.64.628.64a.631.631 0 00.628-.64c0-.355-.279-.64-.628-.64zm5.182-9.148a.631.631 0 00-.628.64c0 .354.279.639.628.639a.631.631 0 00.628-.64c0-.355-.28-.64-.628-.64zm-.384-4.992a.24.24 0 00.244-.249.24.24 0 00-.244-.249.24.24 0 00-.244.249c0 .142.122.249.244.249zM11.991.497a.24.24 0 00.245-.248A.24.24 0 0011.99 0a.24.24 0 00-.244.249c0 .133.108.236.223.247l.021.001zM2.011 6.36a.24.24 0 00.245-.249.24.24 0 00-.244-.249.24.24 0 00-.244.249.24.24 0 00.244.249zm0 11.263a.24.24 0 00-.243.248.24.24 0 00.244.249.24.24 0 00.244-.249.252.252 0 00-.244-.248zm19.995-.018a.24.24 0 00-.245.248.24.24 0 00.245.25.24.24 0 00.244-.25.252.252 0 00-.244-.248z\" fill=\"#3859FF\" fill-rule=\"nonzero\"></path></svg>" },
      kimi: { mono: false, svg: "<svg viewBox=\"0 0 24 24\" xmlns=\"http://www.w3.org/2000/svg\"><path d=\"M21.846 0a1.923 1.923 0 110 3.846H20.15a.226.226 0 01-.227-.226V1.923C19.923.861 20.784 0 21.846 0z\" fill=\"#1783FF\"></path><path d=\"M11.065 11.199l7.257-7.2c.137-.136.06-.41-.116-.41H14.3a.164.164 0 00-.117.051l-7.82 7.756c-.122.12-.302.013-.302-.179V3.82c0-.127-.083-.23-.185-.23H3.186c-.103 0-.186.103-.186.23V19.77c0 .128.083.23.186.23h2.69c.103 0 .186-.102.186-.23v-3.25c0-.069.025-.135.069-.178l2.424-2.406a.158.158 0 01.205-.023l6.484 4.772a7.677 7.677 0 003.453 1.283c.108.012.2-.095.2-.23v-3.06c0-.117-.07-.212-.164-.227a5.028 5.028 0 01-2.027-.807l-5.613-4.064c-.117-.078-.132-.279-.028-.381z\" fill=\"currentColor\"></path></svg>" },
      minimax: { mono: false, svg: "<svg viewBox=\"0 0 24 24\" xmlns=\"http://www.w3.org/2000/svg\"><defs><linearGradient id=\"lobe-icons-minimax-_R_0_\" x1=\"0%\" x2=\"100.182%\" y1=\"50.057%\" y2=\"50.057%\"><stop offset=\"0%\" stop-color=\"#E2167E\"></stop><stop offset=\"100%\" stop-color=\"#FE603C\"></stop></linearGradient></defs><path d=\"M16.278 2c1.156 0 2.093.927 2.093 2.07v12.501a.74.74 0 00.744.709.74.74 0 00.743-.709V9.099a2.06 2.06 0 012.071-2.049A2.06 2.06 0 0124 9.1v6.561a.649.649 0 01-.652.645.649.649 0 01-.653-.645V9.1a.762.762 0 00-.766-.758.762.762 0 00-.766.758v7.472a2.037 2.037 0 01-2.048 2.026 2.037 2.037 0 01-2.048-2.026v-12.5a.785.785 0 00-.788-.753.785.785 0 00-.789.752l-.001 15.904A2.037 2.037 0 0113.441 22a2.037 2.037 0 01-2.048-2.026V18.04c0-.356.292-.645.652-.645.36 0 .652.289.652.645v1.934c0 .263.142.506.372.638.23.131.514.131.744 0a.734.734 0 00.372-.638V4.07c0-1.143.937-2.07 2.093-2.07zm-5.674 0c1.156 0 2.093.927 2.093 2.07v11.523a.648.648 0 01-.652.645.648.648 0 01-.652-.645V4.07a.785.785 0 00-.789-.78.785.785 0 00-.789.78v14.013a2.06 2.06 0 01-2.07 2.048 2.06 2.06 0 01-2.071-2.048V9.1a.762.762 0 00-.766-.758.762.762 0 00-.766.758v3.8a2.06 2.06 0 01-2.071 2.049A2.06 2.06 0 010 12.9v-1.378c0-.357.292-.646.652-.646.36 0 .653.29.653.646V12.9c0 .418.343.757.766.757s.766-.339.766-.757V9.099a2.06 2.06 0 012.07-2.048 2.06 2.06 0 012.071 2.048v8.984c0 .419.343.758.767.758.423 0 .766-.339.766-.758V4.07c0-1.143.937-2.07 2.093-2.07z\" fill=\"url(#lobe-icons-minimax-_R_0_)\" fill-rule=\"nonzero\"></path></svg>" },
      grok: { mono: true, svg: "<svg fill=\"currentColor\" fill-rule=\"evenodd\" viewBox=\"0 0 24 24\" xmlns=\"http://www.w3.org/2000/svg\"><path d=\"M9.27 15.29l7.978-5.897c.391-.29.95-.177 1.137.272.98 2.369.542 5.215-1.41 7.169-1.951 1.954-4.667 2.382-7.149 1.406l-2.711 1.257c3.889 2.661 8.611 2.003 11.562-.953 2.341-2.344 3.066-5.539 2.388-8.42l.006.007c-.983-4.232.242-5.924 2.75-9.383.06-.082.12-.164.179-.248l-3.301 3.305v-.01L9.267 15.292M7.623 16.723c-2.792-2.67-2.31-6.801.071-9.184 1.761-1.763 4.647-2.483 7.166-1.425l2.705-1.25a7.808 7.808 0 00-1.829-1A8.975 8.975 0 005.984 5.83c-2.533 2.536-3.33 6.436-1.962 9.764 1.022 2.487-.653 4.246-2.34 6.022-.599.63-1.199 1.259-1.682 1.925l7.62-6.815\"></path></svg>" },
      hunyuan: { mono: false, svg: "<svg viewBox=\"0 0 24 24\" xmlns=\"http://www.w3.org/2000/svg\"><circle cx=\"12\" cy=\"12\" fill=\"#0055E9\" r=\"12\"></circle><path d=\"M12 0c.518 0 1.028.033 1.528.096A6.188 6.188 0 0112.12 12.28l-.12.001c-2.99 0-5.242 2.179-5.554 5.11-.223 2.086.353 4.412 2.242 6.146C3.672 22.1 0 17.479 0 12 0 5.373 5.373 0 12 0z\" fill=\"#A8DFF5\"></path><path d=\"M5.286 5a2.438 2.438 0 01.682 3.38c-3.962 5.966-3.215 10.743 2.648 15.136C3.636 22.056 0 17.452 0 12c0-1.787.39-3.482 1.09-5.006.253-.435.525-.872.817-1.311A2.438 2.438 0 015.286 5z\" fill=\"#0055E9\"></path><path d=\"M12.98.04c.272.021.543.053.81.093.583.106 1.117.254 1.538.44 6.638 2.927 8.07 10.052 1.748 15.642a4.125 4.125 0 01-5.822-.358c-1.51-1.706-1.3-4.184.357-5.822.858-.848 3.108-1.223 4.045-2.441 1.257-1.634 2.122-6.009-2.523-7.506L12.98.039z\" fill=\"#00BCFF\"></path><path d=\"M13.528.096A6.187 6.187 0 0112 12.281a5.75 5.75 0 00-1.71.255c.147-.905.595-1.784 1.321-2.501.858-.848 3.108-1.223 4.045-2.441 1.27-1.651 2.14-6.104-2.676-7.554.184.014.367.033.548.056z\" fill=\"#ECECEE\"></path></svg>" },
      doubao: { mono: false, svg: "<svg viewBox=\"0 0 24 24\" xmlns=\"http://www.w3.org/2000/svg\"><path d=\"M5.31 15.756c.172-3.75 1.883-5.999 2.549-6.739-3.26 2.058-5.425 5.658-6.358 8.308v1.12C1.501 21.513 4.226 24 7.59 24a6.59 6.59 0 002.2-.375c.353-.12.7-.248 1.039-.378.913-.899 1.65-1.91 2.243-2.992-4.877 2.431-7.974.072-7.763-4.5l.002.001z\" fill=\"#1E37FC\"></path><path d=\"M22.57 10.283c-1.212-.901-4.109-2.404-7.397-2.8.295 3.792.093 8.766-2.1 12.773a12.782 12.782 0 01-2.244 2.992c3.764-1.448 6.746-3.457 8.596-5.219 2.82-2.683 3.353-5.178 3.361-6.66a2.737 2.737 0 00-.216-1.084v-.002z\" fill=\"#37E1BE\"></path><path d=\"M14.303 1.867C12.955.7 11.248 0 9.39 0 7.532 0 5.883.677 4.545 1.807 2.791 3.29 1.627 5.557 1.5 8.125v9.201c.932-2.65 3.097-6.25 6.357-8.307.5-.318 1.025-.595 1.569-.829 1.883-.801 3.878-.932 5.746-.706-.222-2.83-.718-5.002-.87-5.617h.001z\" fill=\"#A569FF\"></path><path d=\"M17.305 4.961a199.47 199.47 0 01-1.08-1.094c-.202-.213-.398-.419-.586-.622l-1.333-1.378c.151.615.648 2.786.869 5.617 3.288.395 6.185 1.898 7.396 2.8-1.306-1.275-3.475-3.487-5.266-5.323z\" fill=\"#1E37FC\"></path></svg>" },
      kiro: { mono: false, svg: "<svg viewBox=\"0 0 24 24\" xmlns=\"http://www.w3.org/2000/svg\"><path d=\"M18.8 0H5.2A5.2 5.2 0 000 5.2v13.6A5.2 5.2 0 005.2 24h13.6a5.2 5.2 0 005.2-5.2V5.2A5.2 5.2 0 0018.8 0z\" fill=\"#9046FF\"></path><path d=\"M7.97 16.376c-1.644 3.642 1.86 4.556 4.443 2.424.76 2.39 3.608.607 4.631-1.247 2.251-4.084 1.342-8.249 1.108-9.108-1.6-5.859-9.6-5.869-10.976.03-.323 1.033-.328 2.206-.507 3.423-.09.617-.16 1.009-.393 1.655-.139.373-.323.7-.62 1.257-.458.865-.264 2.53 2.101 1.665l.224-.1h-.01l-.001.001z\" fill=\"#fff\"></path><path d=\"M12.722 10.985c-.656 0-.755-.785-.755-1.252 0-.423.074-.756.218-.97a.61.61 0 01.537-.283c.229 0 .428.095.567.289.159.218.243.55.243.964 0 .785-.303 1.252-.805 1.252h-.005zm2.703 0c-.656 0-.755-.785-.755-1.252 0-.423.074-.756.219-.97a.61.61 0 01.536-.283c.229 0 .428.095.567.289.159.218.243.55.243.964 0 .785-.303 1.252-.805 1.252h-.005z\" fill=\"#000\"></path></svg>" },
      codebuddy: { mono: false, svg: "<svg viewBox=\"0 0 24 24\" xmlns=\"http://www.w3.org/2000/svg\"><path d=\"M18.821 0H5.18A5.179 5.179 0 000 5.179V18.82A5.179 5.179 0 005.179 24H18.82A5.179 5.179 0 0024 18.821V5.18A5.179 5.179 0 0018.821 0z\" fill=\"url(#lobe-icons-code-buddy-_R_0_)\"></path><path d=\"M18.777 1.647c.28-.02.536.114.972.51 1.018.926 2.437 2.828 3.318 4.452l.34.631.482.24.11.06v3.638a5.206 5.206 0 00-5.32-1.23c-.491.166-1.021.471-2.08 1.082l-6.09 3.516c-1.057.61-1.586.916-1.975 1.259a5.208 5.208 0 00-1.493 5.572c.165.49.471 1.02 1.082 2.08l.315.543h-3.26c-.685 0-1.34-.135-1.939-.377-.169-.956-.009-1.789.469-2.335.158-.18.164-.189.13-.493a11.846 11.846 0 01-.057-1.711l.02-.444-.667-1.18C2.1 15.622 1.445 14.078 1.192 12.9c-.133-.647-.125-.934.04-1.146.1-.128.427-.261.822-.334.994-.175 3.162-.017 5.575.41l.25.043.551-.487c.915-.81 1.522-1.264 2.641-1.962 1.167-.73 2.484-1.331 3.967-1.807l.476-.152.261-.688c.937-2.471 1.896-4.293 2.58-4.9.235-.21.25-.22.422-.23z\" fill=\"#fff\"></path><path d=\"M12.139 18.2a1.203 1.203 0 011.642.44l1.296 2.243a1.204 1.204 0 01-2.083 1.203l-1.296-2.243a1.203 1.203 0 01.44-1.644zM18.629 14.452a1.203 1.203 0 011.642.44l1.295 2.244a1.203 1.203 0 11-2.083 1.203l-1.295-2.243a1.203 1.203 0 01.44-1.644z\" fill=\"#fff\"></path><defs><radialGradient cx=\"0\" cy=\"0\" gradientTransform=\"matrix(-9.00009 -16 16 -9.00009 21 24.5)\" gradientUnits=\"userSpaceOnUse\" id=\"lobe-icons-code-buddy-_R_0_\" r=\"1\"><stop stop-color=\"#2EA99D\"></stop><stop offset=\"1\" stop-color=\"#6C4DFF\"></stop></radialGradient></defs></svg>" },
      qoder: { mono: false, svg: "<svg fill=\"currentColor\" viewBox=\"0 0 24 24\" xmlns=\"http://www.w3.org/2000/svg\"><path d=\"M23.376 14.458v-4.056c0-2.304-1.003-4.154-2.748-5.075L11.612.574l-.046.086-.045.086c1.68.886 2.644 2.673 2.644 4.902v4.056a7.928 7.928 0 01-.014.454l-.005.061c-.005.081-.01.164-.018.245a4.897 4.897 0 01-.011.1l-.01.076c-.008.068-.015.135-.025.203l-.018.113-.01.058a9.99 9.99 0 01-.098.513l-.007.03a7.209 7.209 0 01-.074.294l-.024.086c-.027.099-.056.197-.087.296l-.027.085a9.592 9.592 0 01-.111.323l-.033.085-.018.046c-.032.082-.064.166-.098.248-.019.048-.04.096-.061.145l-.007.017a6 6 0 01-.084.187c-.024.056-.05.11-.077.165-.03.061-.058.122-.089.182a9.423 9.423 0 01-.176.332c-.03.056-.062.111-.094.167-.031.053-.062.108-.095.16-.033.055-.066.11-.101.164-.033.053-.065.104-.1.155-.034.055-.07.107-.111.169l-.099.144a15.193 15.193 0 01-.34.457c-.04.05-.08.102-.121.151l-.107.128-.007.008a6.987 6.987 0 01-.262.298l-.149.16-.116.12a9.562 9.562 0 01-.204.198l-.03.03-.072.069a9.05 9.05 0 01-.263.235l-.025.022-.029.026-.042.035a11.7 11.7 0 01-.22.18l-.07.055-.018.013a8.904 8.904 0 01-.194.146c-.029.02-.057.042-.086.063a7.7 7.7 0 01-.22.152l-.057.04a8.865 8.865 0 01-.293.185l-.062.037a10.424 10.424 0 01-.307.173l-.037.02-.196.103-.108.052-.012.006a6.196 6.196 0 01-.315.143c-.065.028-.13.054-.196.08l-.035.014-.086.034c-.07.026-.143.05-.215.075l-.039.014-.064.023a8.056 8.056 0 01-.323.097l-.63.173a7.285 7.285 0 01-.33.08l-.07.015c-.053.012-.104.023-.157.032l-.065.011-.085.015a2.332 2.332 0 01-.194.027l-.085.01a4.715 4.715 0 01-.16.018l-.034.003a4.861 4.861 0 01-.246.016h-.033a2.714 2.714 0 01-.155.005h-.106a3.384 3.384 0 01-.225-.007H4.86l-.15-.012-.066-.006a5.586 5.586 0 01-.187-.02l-.04-.005a5.14 5.14 0 01-.219-.035l-.054-.01a6.943 6.943 0 01-.347-.082l-.03-.008-.038-.01a5.034 5.034 0 01-.269-.086l-.063-.023a4.216 4.216 0 01-.188-.073l-.071-.031-.016-.007a4.959 4.959 0 01-.16-.074l-.026-.013a.164.164 0 00-.014-.007l-.671-.351.486.486h.016l8.995 4.742.093.048.03.014.02.01c.056.026.111.052.169.076l.016.008.073.032.195.076.022.008a.718.718 0 01.03.012l.014.004a4.693 4.693 0 00.323.1l.027.007c.073.02.147.038.22.055l.018.004.027.006.066.013.088.016c.075.014.15.026.226.038l.042.004c.064.009.128.016.193.022l.126.012.06.003.05.002.098.005c.046.002.094.002.14.003h.12c.05 0 .1-.002.161-.005h.033l.07-.004a6.17 6.17 0 00.184-.014l.033-.003a.753.753 0 00.058-.005l.108-.012.081-.01.08-.01.129-.021.082-.014.071-.012c.054-.01.107-.021.16-.033l.066-.013.059-.013c.096-.022.192-.046.287-.073l.63-.172a7.354 7.354 0 00.397-.122l.04-.015c.075-.025.149-.051.222-.078.032-.011.062-.024.093-.037l.03-.012c.067-.027.135-.054.2-.082l.128-.056.195-.09.021-.01.102-.05c.068-.034.135-.069.202-.105l.037-.02.073-.038c.08-.044.16-.092.24-.139l.026-.015a8.086 8.086 0 00.322-.2l.065-.045 1.98.902a1.748 1.748 0 002.472-1.59v-7.33l.004.004z\" fill=\"#2ADB5C\"></path><path d=\"M11.617.576a3.904 3.904 0 00-.093-.047c-.016-.009-.033-.016-.05-.024a5.854 5.854 0 00-.166-.077l-.09-.04a4.094 4.094 0 00-.194-.074c-.017-.006-.035-.015-.053-.02l-.013-.005a5.18 5.18 0 00-.277-.088l-.07-.019a4.034 4.034 0 00-.219-.053c-.015-.003-.03-.008-.044-.012L10.253.1l-.057-.011a5.177 5.177 0 00-.225-.036L9.928.047a5.972 5.972 0 00-.191-.022L9.669.02a1.33 1.33 0 00-.058-.005L9.515.009a4.058 4.058 0 00-.111-.005C9.354 0 9.304 0 9.254 0h-.109c-.052 0-.106.004-.16.004L8.884.01A5.32 5.32 0 008.7.022l-.083.006h-.008c-.05.005-.1.013-.15.019l-.12.014c-.056.008-.112.018-.169.028-.037.006-.074.011-.11.018a7.054 7.054 0 00-.572.133l-.63.172c-.111.031-.22.064-.33.1-.037.011-.072.025-.108.037a12.91 12.91 0 00-.345.126c-.067.027-.133.054-.2.083l-.128.055a11.916 11.916 0 00-.318.15 7.376 7.376 0 00-.311.163c-.082.045-.16.092-.24.14a9.424 9.424 0 00-.35.218l-.016.01-.06.04a9.242 9.242 0 00-.51.37 12.54 12.54 0 00-.315.254l-.043.034-.01.007-.045.041c-.09.078-.18.158-.268.24l-.106.101c-.07.067-.139.135-.207.204l-.056.054-.063.067-.153.164-.12.133-.148.17c-.024.03-.049.057-.073.086l-.043.053a5.96 5.96 0 00-.123.155l-.118.151c-.04.053-.08.106-.118.16l-.075.101-.038.056-.107.155-.11.164a9.91 9.91 0 00-.168.265c-.012.02-.023.043-.037.063a12.43 12.43 0 00-.192.335l-.09.168c-.019.034-.04.07-.057.105-.011.022-.02.043-.032.065l-.092.188-.08.167a19.15 19.15 0 00-.083.192c-.017.038-.035.076-.05.115-.008.016-.014.034-.021.051-.035.083-.067.167-.1.253l-.051.134c-.04.11-.077.22-.113.33l-.02.057c0 .002 0 .005-.002.007l-.008.026c-.032.1-.06.2-.09.301l-.023.089c-.027.1-.052.2-.075.301l-.007.03a7.63 7.63 0 00-.057.267l-.008.048c-.015.074-.026.148-.038.223L.082 8.4c-.011.078-.02.156-.029.234-.006.051-.013.103-.017.154a6.57 6.57 0 00-.02.26c-.003.044-.007.086-.009.13-.004.128-.007.257-.007.386v4.056c0 1.478.42 2.741 1.138 3.692A4.75 4.75 0 002.73 18.67l9.015 4.753c-1.656-.874-2.728-2.685-2.73-5.051v-4.056c0-.13.004-.26.01-.39.002-.043.006-.085.01-.128.005-.088.01-.174.019-.261l.017-.155c.01-.077.018-.155.029-.234l.026-.164c.013-.074.025-.15.039-.223.02-.105.04-.21.064-.313l.008-.031c.023-.1.048-.201.075-.301l.023-.088c.028-.1.058-.202.09-.302l.008-.025.021-.063c.036-.11.073-.22.113-.33l.052-.134c.031-.085.065-.169.1-.253.022-.056.047-.111.07-.166a13.856 13.856 0 01.164-.358c.03-.063.06-.126.092-.188l.088-.172a9.22 9.22 0 01.187-.338l.096-.164c.034-.057.069-.112.104-.168l.1-.159a10.49 10.49 0 01.567-.786l.123-.155.116-.139c.05-.057.098-.115.148-.171a14.092 14.092 0 01.272-.297 9.706 9.706 0 01.432-.425c.088-.083.177-.163.268-.241l.054-.048a10.08 10.08 0 01.553-.435l.092-.068c.075-.053.15-.105.226-.156.019-.013.038-.028.06-.04a9.18 9.18 0 01.362-.227c.08-.047.16-.094.241-.139l.11-.058a7.643 7.643 0 01.521-.256l.126-.056a7.509 7.509 0 01.546-.208l.107-.037c.11-.036.22-.069.33-.1l.63-.172c.095-.026.191-.05.287-.072l.097-.02c.062-.014.125-.029.187-.04l.114-.018c.055-.01.11-.02.166-.028.04-.006.08-.01.12-.014.053-.007.105-.014.157-.019l.083-.006c.061-.005.123-.01.184-.013.034-.003.067-.003.101-.004l.16-.006h.11a3.187 3.187 0 01.261.008l.153.01.067.007c.064.006.128.013.192.022l.043.005a5.232 5.232 0 01.281.047l.141.03c.073.016.146.035.218.053l.07.019c.094.026.187.055.278.087l.067.025a4.326 4.326 0 01.449.19l.143.072L11.617.576z\"></path></svg>" },
      openrouter: { mono: false, svg: "<svg viewBox=\"0 0 24 24\" xmlns=\"http://www.w3.org/2000/svg\"><path d=\"M18.654 3.87a5.087 5.087 0 110 10.174L23.7 19.09c.64.641.187 1.737-.72 1.737H8.48a8.479 8.479 0 010-16.958h10.175zM8.479 7.26a5.087 5.087 0 100 10.176 5.087 5.087 0 000-10.175z\" fill=\"#C8FF00\"></path></svg>" },
      mistral: { mono: false, svg: "<svg viewBox=\"0 0 24 24\" xmlns=\"http://www.w3.org/2000/svg\"><path d=\"M3.428 3.4h3.429v3.428H3.428V3.4zm13.714 0h3.43v3.428h-3.43V3.4z\" fill=\"gold\"></path><path d=\"M3.428 6.828h6.857v3.429H3.429V6.828zm10.286 0h6.857v3.429h-6.857V6.828z\" fill=\"#FFAF00\"></path><path d=\"M3.428 10.258h17.144v3.428H3.428v-3.428z\" fill=\"#FF8205\"></path><path d=\"M3.428 13.686h3.429v3.428H3.428v-3.428zm6.858 0h3.429v3.428h-3.429v-3.428zm6.856 0h3.43v3.428h-3.43v-3.428z\" fill=\"#FA500F\"></path><path d=\"M0 17.114h10.286v3.429H0v-3.429zm13.714 0H24v3.429H13.714v-3.429z\" fill=\"#E10500\"></path></svg>" },
      meta: { mono: false, svg: "<svg viewBox=\"0 0 24 24\" xmlns=\"http://www.w3.org/2000/svg\"><path d=\"M6.897 4h-.024l-.031 2.615h.022c1.715 0 3.046 1.357 5.94 6.246l.175.297.012.02 1.62-2.438-.012-.019a48.763 48.763 0 00-1.098-1.716 28.01 28.01 0 00-1.175-1.629C10.413 4.932 8.812 4 6.896 4z\" fill=\"url(#lobe-icons-meta-0-_R_0_)\"></path><path d=\"M6.873 4C4.95 4.01 3.247 5.258 2.02 7.17a4.352 4.352 0 00-.01.017l2.254 1.231.011-.017c.718-1.083 1.61-1.774 2.568-1.785h.021L6.896 4h-.023z\" fill=\"url(#lobe-icons-meta-1-_R_0_)\"></path><path d=\"M2.019 7.17l-.011.017C1.2 8.447.598 9.995.274 11.664l-.005.022 2.534.6.004-.022c.27-1.467.786-2.828 1.456-3.845l.011-.017L2.02 7.17z\" fill=\"url(#lobe-icons-meta-2-_R_0_)\"></path><path d=\"M2.807 12.264l-2.533-.6-.005.022c-.177.918-.267 1.851-.269 2.786v.023l2.598.233v-.023a12.591 12.591 0 01.21-2.44z\" fill=\"url(#lobe-icons-meta-3-_R_0_)\"></path><path d=\"M2.677 15.537a5.462 5.462 0 01-.079-.813v-.022L0 14.468v.024a8.89 8.89 0 00.146 1.652l2.535-.585a4.106 4.106 0 01-.004-.022z\" fill=\"url(#lobe-icons-meta-4-_R_0_)\"></path><path d=\"M3.27 16.89c-.284-.31-.484-.756-.589-1.328l-.004-.021-2.535.585.004.021c.192 1.01.568 1.85 1.106 2.487l.014.017 2.018-1.745a2.106 2.106 0 01-.015-.016z\" fill=\"url(#lobe-icons-meta-5-_R_0_)\"></path><path d=\"M10.78 9.654c-1.528 2.35-2.454 3.825-2.454 3.825-2.035 3.2-2.739 3.917-3.871 3.917a1.545 1.545 0 01-1.186-.508l-2.017 1.744.014.017C2.01 19.518 3.058 20 4.356 20c1.963 0 3.374-.928 5.884-5.33l1.766-3.13a41.283 41.283 0 00-1.227-1.886z\" fill=\"#0082FB\"></path><path d=\"M13.502 5.946l-.016.016c-.4.43-.786.908-1.16 1.416.378.483.768 1.024 1.175 1.63.48-.743.928-1.345 1.367-1.807l.016-.016-1.382-1.24z\" fill=\"url(#lobe-icons-meta-6-_R_0_)\"></path><path d=\"M20.918 5.713C19.853 4.633 18.583 4 17.225 4c-1.432 0-2.637.787-3.723 1.944l-.016.016 1.382 1.24.016-.017c.715-.747 1.408-1.12 2.176-1.12.826 0 1.6.39 2.27 1.075l.015.016 1.589-1.425-.016-.016z\" fill=\"#0082FB\"></path><path d=\"M23.998 14.125c-.06-3.467-1.27-6.566-3.064-8.396l-.016-.016-1.588 1.424.015.016c1.35 1.392 2.277 3.98 2.361 6.971v.023h2.292v-.022z\" fill=\"url(#lobe-icons-meta-7-_R_0_)\"></path><path d=\"M23.998 14.15v-.023h-2.292v.022c.004.14.006.282.006.424 0 .815-.121 1.474-.368 1.95l-.011.022 1.708 1.782.013-.02c.62-.96.946-2.293.946-3.91 0-.083 0-.165-.002-.247z\" fill=\"url(#lobe-icons-meta-8-_R_0_)\"></path><path d=\"M21.344 16.52l-.011.02c-.214.402-.519.67-.917.787l.778 2.462a3.493 3.493 0 00.438-.182 3.558 3.558 0 001.366-1.218l.044-.065.012-.02-1.71-1.784z\" fill=\"url(#lobe-icons-meta-9-_R_0_)\"></path><path d=\"M19.92 17.393c-.262 0-.492-.039-.718-.14l-.798 2.522c.449.153.927.222 1.46.222.492 0 .943-.073 1.352-.215l-.78-2.462c-.167.05-.341.075-.517.073z\" fill=\"url(#lobe-icons-meta-10-_R_0_)\"></path><path d=\"M18.323 16.534l-.014-.017-1.836 1.914.016.017c.637.682 1.246 1.105 1.937 1.337l.797-2.52c-.291-.125-.573-.353-.9-.731z\" fill=\"url(#lobe-icons-meta-11-_R_0_)\"></path><path d=\"M18.309 16.515c-.55-.642-1.232-1.712-2.303-3.44l-1.396-2.336-.011-.02-1.62 2.438.012.02.989 1.668c.959 1.61 1.74 2.774 2.493 3.585l.016.016 1.834-1.914a2.353 2.353 0 01-.014-.017z\" fill=\"url(#lobe-icons-meta-12-_R_0_)\"></path><defs><linearGradient id=\"lobe-icons-meta-0-_R_0_\" x1=\"75.897%\" x2=\"26.312%\" y1=\"89.199%\" y2=\"12.194%\"><stop offset=\".06%\" stop-color=\"#0867DF\"></stop><stop offset=\"45.39%\" stop-color=\"#0668E1\"></stop><stop offset=\"85.91%\" stop-color=\"#0064E0\"></stop></linearGradient><linearGradient id=\"lobe-icons-meta-1-_R_0_\" x1=\"21.67%\" x2=\"97.068%\" y1=\"75.874%\" y2=\"23.985%\"><stop offset=\"13.23%\" stop-color=\"#0064DF\"></stop><stop offset=\"99.88%\" stop-color=\"#0064E0\"></stop></linearGradient><linearGradient id=\"lobe-icons-meta-2-_R_0_\" x1=\"38.263%\" x2=\"60.895%\" y1=\"89.127%\" y2=\"16.131%\"><stop offset=\"1.47%\" stop-color=\"#0072EC\"></stop><stop offset=\"68.81%\" stop-color=\"#0064DF\"></stop></linearGradient><linearGradient id=\"lobe-icons-meta-3-_R_0_\" x1=\"47.032%\" x2=\"52.15%\" y1=\"90.19%\" y2=\"15.745%\"><stop offset=\"7.31%\" stop-color=\"#007CF6\"></stop><stop offset=\"99.43%\" stop-color=\"#0072EC\"></stop></linearGradient><linearGradient id=\"lobe-icons-meta-4-_R_0_\" x1=\"52.155%\" x2=\"47.591%\" y1=\"58.301%\" y2=\"37.004%\"><stop offset=\"7.31%\" stop-color=\"#007FF9\"></stop><stop offset=\"100%\" stop-color=\"#007CF6\"></stop></linearGradient><linearGradient id=\"lobe-icons-meta-5-_R_0_\" x1=\"37.689%\" x2=\"61.961%\" y1=\"12.502%\" y2=\"63.624%\"><stop offset=\"7.31%\" stop-color=\"#007FF9\"></stop><stop offset=\"100%\" stop-color=\"#0082FB\"></stop></linearGradient><linearGradient id=\"lobe-icons-meta-6-_R_0_\" x1=\"34.808%\" x2=\"62.313%\" y1=\"68.859%\" y2=\"23.174%\"><stop offset=\"27.99%\" stop-color=\"#007FF8\"></stop><stop offset=\"91.41%\" stop-color=\"#0082FB\"></stop></linearGradient><linearGradient id=\"lobe-icons-meta-7-_R_0_\" x1=\"43.762%\" x2=\"57.602%\" y1=\"6.235%\" y2=\"98.514%\"><stop offset=\"0%\" stop-color=\"#0082FB\"></stop><stop offset=\"99.95%\" stop-color=\"#0081FA\"></stop></linearGradient><linearGradient id=\"lobe-icons-meta-8-_R_0_\" x1=\"60.055%\" x2=\"39.88%\" y1=\"4.661%\" y2=\"69.077%\"><stop offset=\"6.19%\" stop-color=\"#0081FA\"></stop><stop offset=\"100%\" stop-color=\"#0080F9\"></stop></linearGradient><linearGradient id=\"lobe-icons-meta-9-_R_0_\" x1=\"30.282%\" x2=\"61.081%\" y1=\"59.32%\" y2=\"33.244%\"><stop offset=\"0%\" stop-color=\"#027AF3\"></stop><stop offset=\"100%\" stop-color=\"#0080F9\"></stop></linearGradient><linearGradient id=\"lobe-icons-meta-10-_R_0_\" x1=\"20.433%\" x2=\"82.112%\" y1=\"50.001%\" y2=\"50.001%\"><stop offset=\"0%\" stop-color=\"#0377EF\"></stop><stop offset=\"99.94%\" stop-color=\"#0279F1\"></stop></linearGradient><linearGradient id=\"lobe-icons-meta-11-_R_0_\" x1=\"40.303%\" x2=\"72.394%\" y1=\"35.298%\" y2=\"57.811%\"><stop offset=\".19%\" stop-color=\"#0471E9\"></stop><stop offset=\"100%\" stop-color=\"#0377EF\"></stop></linearGradient><linearGradient id=\"lobe-icons-meta-12-_R_0_\" x1=\"32.254%\" x2=\"68.003%\" y1=\"19.719%\" y2=\"84.908%\"><stop offset=\"27.65%\" stop-color=\"#0867DF\"></stop><stop offset=\"100%\" stop-color=\"#0471E9\"></stop></linearGradient></defs></svg>" },
      wenxin: { mono: false, svg: "<svg viewBox=\"0 0 24 24\" xmlns=\"http://www.w3.org/2000/svg\"><path d=\"M11.32 1.176a1.4 1.4 0 011.36 0l8.64 4.843c.421.234.68.67.68 1.141v9.68c0 .472-.259.908-.68 1.143l-8.64 4.84a1.4 1.4 0 01-1.36 0l-8.64-4.84A1.31 1.31 0 012 16.84V7.159c0-.471.259-.907.68-1.142l8.64-4.84zm7.42 13.839V8.227L12.002 12 12 19.551l6.059-3.394a1.31 1.31 0 00.68-1.142zM12.68 4.833a1.393 1.393 0 00-1.36 0L5.944 7.846c-.421.235-.68.67-.68 1.142v6.027c0 .47.259.905.68 1.142l2.795 1.566V11.09a1.546 1.546 0 00.221.79 1.527 1.527 0 01-.216-.834l.004-.094.02-.15.018-.084.017-.062.039-.117.062-.142.035-.065.081-.13.094-.122.084-.091.08-.075.125-.1.071-.048.134-.076 5.87-3.29-2.796-1.566z\" fill=\"url(#lobe-icons-wenxin-_R_0_)\"></path><path d=\"M12 11.088c0-.875-.73-1.584-1.631-1.584a1.66 1.66 0 00-.855.237c-.027.016-.055.033-.08.05a2.361 2.361 0 00-.123.093c-.022.02-.045.038-.066.059l-.048.045-.063.067c-.014.016-.028.031-.04.048a2.303 2.303 0 00-.094.125l-.042.069a1.7 1.7 0 00-.07.13l-.036.081a.764.764 0 00-.022.06c-.01.03-.02.058-.028.087l-.017.062a.883.883 0 00-.03.16c-.002.025-.007.05-.008.074a1.527 1.527 0 00.213.929c.302.508.85.792 1.414.792.277 0 .558-.068.814-.212l.815-.457v-.914L12 11.088z\" fill=\"#012F8D\"></path><defs><linearGradient id=\"lobe-icons-wenxin-_R_0_\" x1=\"9.155%\" x2=\"90.531%\" y1=\"75.177%\" y2=\"25.028%\"><stop offset=\"0%\" stop-color=\"#0A51C3\"></stop><stop offset=\"100%\" stop-color=\"#23A4FB\"></stop></linearGradient></defs></svg>" },
      spark: { mono: false, svg: "<svg viewBox=\"0 0 24 24\" xmlns=\"http://www.w3.org/2000/svg\"><path d=\"M2 13.08C2 9.182 4.772 6.367 9.32 2.122c-.65 7.883 6.41 8.272 5.023 12.214-.99 2.815-4.244 1.949-4.59 1.342 0 0 1.212.347 1.385-.866.174-1.213-2.252-1.862-3.81-4.937-2.6 2.988-.954 9.008 4.2 9.008 4.764 0 6.583-4.937 4.894-8.099 0 0 4.071.693 4.418 3.811.346 3.119-3.638 8.533-9.095 8.403C6.288 22.868 2 18.84 2 13.08z\" fill=\"#3DC8F9\"></path><path d=\"M17.852 6.107L11.615 0c-.52 5.933.866 8.374 4.894 9.485 2.729.753 3.307 1.04 4.504 2.772-.338-2.407-.78-3.812-3.161-6.15z\" fill=\"#EA0100\"></path><path clip-rule=\"evenodd\" d=\"M9.033 18.323c.709.354 1.542.56 2.495.56 4.764 0 6.583-4.937 4.894-8.099 0 0 4.071.693 4.418 3.811.156 1.403-.565 3.27-1.902 4.89-3.458 1.57-7.29.84-9.905-1.162z\" fill=\"#1652D8\" fill-rule=\"evenodd\"></path></svg>" },
      stepfun: { mono: false, svg: "<svg viewBox=\"0 0 24 24\" xmlns=\"http://www.w3.org/2000/svg\"><path d=\"M22.012 0h1.032v.927H24v.968h-.956V3.78h-1.032V1.896h-1.878v-.97h1.878V0zM2.6 12.371V1.87h.969v10.502h-.97zm10.423.66h10.95v.918h-6.208v9.579h-4.742V13.03zM5.629 3.333v12.356H0v4.51h10.386V8L20.859 8l-.003-4.668-15.227.001z\" fill=\"url(#lobe-icons-stepfun-_R_0_)\" fill-rule=\"evenodd\"></path><defs><linearGradient gradientUnits=\"userSpaceOnUse\" id=\"lobe-icons-stepfun-_R_0_\" x1=\"1.646\" x2=\"18.342\" y1=\"1.916\" y2=\"22.091\"><stop stop-color=\"#01A9FF\"></stop><stop offset=\"1\" stop-color=\"#0160FF\"></stop></linearGradient></defs></svg>" },
      yi: { mono: false, svg: "<svg fill=\"currentColor\" fill-rule=\"evenodd\" viewBox=\"0 0 24 24\" xmlns=\"http://www.w3.org/2000/svg\"><path d=\"M18.62 13.927c.611 0 1.107.505 1.107 1.128v5.817c0 .623-.496 1.128-1.108 1.128a1.118 1.118 0 01-1.108-1.128v-5.817c0-.623.496-1.128 1.108-1.128zM16.59 3.052a1.094 1.094 0 011.562-.129c.466.404.522 1.116.126 1.59l-5.938 7.111v9.147c0 .624-.496 1.129-1.108 1.129a1.118 1.118 0 01-1.108-1.129v-9.477l.003-.088.01-.087c.015-.232.102-.462.261-.654l6.192-7.413zM2.906 2.256a1.094 1.094 0 011.559.157l4.387 5.45a1.142 1.142 0 01-.155 1.587 1.094 1.094 0 01-1.559-.157l-4.387-5.45a1.144 1.144 0 01.06-1.498l.095-.09z\"></path><ellipse cx=\"20.146\" cy=\"10.692\" fill=\"#00FF25\" rx=\"1.354\" ry=\"1.379\"></ellipse></svg>" },
      baichuan: { mono: false, svg: "<svg viewBox=\"0 0 24 24\" xmlns=\"http://www.w3.org/2000/svg\"><defs><linearGradient id=\"lobe-icons-baichuan-_R_0_\" x1=\"17.764%\" x2=\"100%\" y1=\"8.678%\" y2=\"91.322%\"><stop offset=\"0%\" stop-color=\"#FEC13E\"></stop><stop offset=\"100%\" stop-color=\"#FF6933\"></stop></linearGradient></defs><path d=\"M7.333 2h-3.2l-2 4.333V17.8L0 22h5.2l2.028-4.2L7.333 2zm7.334 0h-5.2v20h5.2V2zM16.8 7.733H22V22h-5.2V7.733zM22 2h-5.2v4.133H22V2z\" fill=\"url(#lobe-icons-baichuan-_R_0_)\" fill-rule=\"nonzero\"></path></svg>" },
      cohere: { mono: false, svg: "<svg viewBox=\"0 0 24 24\" xmlns=\"http://www.w3.org/2000/svg\"><path clip-rule=\"evenodd\" d=\"M8.128 14.099c.592 0 1.77-.033 3.398-.703 1.897-.781 5.672-2.2 8.395-3.656 1.905-1.018 2.74-2.366 2.74-4.18A4.56 4.56 0 0018.1 1H7.549A6.55 6.55 0 001 7.55c0 3.617 2.745 6.549 7.128 6.549z\" fill=\"#39594D\" fill-rule=\"evenodd\"></path><path clip-rule=\"evenodd\" d=\"M9.912 18.61a4.387 4.387 0 012.705-4.052l3.323-1.38c3.361-1.394 7.06 1.076 7.06 4.715a5.104 5.104 0 01-5.105 5.104l-3.597-.001a4.386 4.386 0 01-4.386-4.387z\" fill=\"#D18EE2\" fill-rule=\"evenodd\"></path><path d=\"M4.776 14.962A3.775 3.775 0 001 18.738v.489a3.776 3.776 0 007.551 0v-.49a3.775 3.775 0 00-3.775-3.775z\" fill=\"#FF7759\"></path></svg>" },
      perplexity: { mono: false, svg: "<svg viewBox=\"0 0 24 24\" xmlns=\"http://www.w3.org/2000/svg\"><path d=\"M19.785 0v7.272H22.5V17.62h-2.935V24l-7.037-6.194v6.145h-1.091v-6.152L4.392 24v-6.465H1.5V7.188h2.884V0l7.053 6.494V.19h1.09v6.49L19.786 0zm-7.257 9.044v7.319l5.946 5.234V14.44l-5.946-5.397zm-1.099-.08l-5.946 5.398v7.235l5.946-5.234V8.965zm8.136 7.58h1.844V8.349H13.46l6.105 5.54v2.655zm-8.982-8.28H2.59v8.195h1.8v-2.576l6.192-5.62zM5.475 2.476v4.71h5.115l-5.115-4.71zm13.219 0l-5.115 4.71h5.115v-4.71z\" fill=\"#22B8CD\" fill-rule=\"nonzero\"></path></svg>" },
      ollama: { mono: true, svg: "<svg fill=\"currentColor\" fill-rule=\"evenodd\" viewBox=\"0 0 24 24\" xmlns=\"http://www.w3.org/2000/svg\"><path d=\"M7.905 1.09c.216.085.411.225.588.41.295.306.544.744.734 1.263.191.522.315 1.1.362 1.68a5.054 5.054 0 012.049-.636l.051-.004c.87-.07 1.73.087 2.48.474.101.053.2.11.297.17.05-.569.172-1.134.36-1.644.19-.52.439-.957.733-1.264a1.67 1.67 0 01.589-.41c.257-.1.53-.118.796-.042.401.114.745.368 1.016.737.248.337.434.769.561 1.287.23.934.27 2.163.115 3.645l.053.04.026.019c.757.576 1.284 1.397 1.563 2.35.435 1.487.216 3.155-.534 4.088l-.018.021.002.003c.417.762.67 1.567.724 2.4l.002.03c.064 1.065-.2 2.137-.814 3.19l-.007.01.01.024c.472 1.157.62 2.322.438 3.486l-.006.039a.651.651 0 01-.747.536.648.648 0 01-.54-.742c.167-1.033.01-2.069-.48-3.123a.643.643 0 01.04-.617l.004-.006c.604-.924.854-1.83.8-2.72-.046-.779-.325-1.544-.8-2.273a.644.644 0 01.18-.886l.009-.006c.243-.159.467-.565.58-1.12a4.229 4.229 0 00-.095-1.974c-.205-.7-.58-1.284-1.105-1.683-.595-.454-1.383-.673-2.38-.61a.653.653 0 01-.632-.371c-.314-.665-.772-1.141-1.343-1.436a3.288 3.288 0 00-1.772-.332c-1.245.099-2.343.801-2.67 1.686a.652.652 0 01-.61.425c-1.067.002-1.893.252-2.497.703-.522.39-.878.935-1.066 1.588a4.07 4.07 0 00-.068 1.886c.112.558.331 1.02.582 1.269l.008.007c.212.207.257.53.109.785-.36.622-.629 1.549-.673 2.44-.05 1.018.186 1.902.719 2.536l.016.019a.643.643 0 01.095.69c-.576 1.236-.753 2.252-.562 3.052a.652.652 0 01-1.269.298c-.243-1.018-.078-2.184.473-3.498l.014-.035-.008-.012a4.339 4.339 0 01-.598-1.309l-.005-.019a5.764 5.764 0 01-.177-1.785c.044-.91.278-1.842.622-2.59l.012-.026-.002-.002c-.293-.418-.51-.953-.63-1.545l-.005-.024a5.352 5.352 0 01.093-2.49c.262-.915.777-1.701 1.536-2.269.06-.045.123-.09.186-.132-.159-1.493-.119-2.73.112-3.67.127-.518.314-.95.562-1.287.27-.368.614-.622 1.015-.737.266-.076.54-.059.797.042zm4.116 9.09c.936 0 1.8.313 2.446.855.63.527 1.005 1.235 1.005 1.94 0 .888-.406 1.58-1.133 2.022-.62.375-1.451.557-2.403.557-1.009 0-1.871-.259-2.493-.734-.617-.47-.963-1.13-.963-1.845 0-.707.398-1.417 1.056-1.946.668-.537 1.55-.849 2.485-.849zm0 .896a3.07 3.07 0 00-1.916.65c-.461.37-.722.835-.722 1.25 0 .428.21.829.61 1.134.455.347 1.124.548 1.943.548.799 0 1.473-.147 1.932-.426.463-.28.7-.686.7-1.257 0-.423-.246-.89-.683-1.256-.484-.405-1.14-.643-1.864-.643zm.662 1.21l.004.004c.12.151.095.37-.056.49l-.292.23v.446a.375.375 0 01-.376.373.375.375 0 01-.376-.373v-.46l-.271-.218a.347.347 0 01-.052-.49.353.353 0 01.494-.051l.215.172.22-.174a.353.353 0 01.49.051zm-5.04-1.919c.478 0 .867.39.867.871a.87.87 0 01-.868.871.87.87 0 01-.867-.87.87.87 0 01.867-.872zm8.706 0c.48 0 .868.39.868.871a.87.87 0 01-.868.871.87.87 0 01-.867-.87.87.87 0 01.867-.872zM7.44 2.3l-.003.002a.659.659 0 00-.285.238l-.005.006c-.138.189-.258.467-.348.832-.17.692-.216 1.631-.124 2.782.43-.128.899-.208 1.404-.237l.01-.001.019-.034c.046-.082.095-.161.148-.239.123-.771.022-1.692-.253-2.444-.134-.364-.297-.65-.453-.813a.628.628 0 00-.107-.09L7.44 2.3zm9.174.04l-.002.001a.628.628 0 00-.107.09c-.156.163-.32.45-.453.814-.29.794-.387 1.776-.23 2.572l.058.097.008.014h.03a5.184 5.184 0 011.466.212c.086-1.124.038-2.043-.128-2.722-.09-.365-.21-.643-.349-.832l-.004-.006a.659.659 0 00-.285-.239h-.004z\"></path></svg>" },
      huggingface: { mono: false, svg: "<svg viewBox=\"0 0 24 24\" xmlns=\"http://www.w3.org/2000/svg\"><path d=\"M2.25 11.535c0-3.407 1.847-6.554 4.844-8.258a9.822 9.822 0 019.687 0c2.997 1.704 4.844 4.851 4.844 8.258 0 5.266-4.337 9.535-9.687 9.535S2.25 16.8 2.25 11.535z\" fill=\"#FF9D0B\"></path><path d=\"M11.938 20.086c4.797 0 8.687-3.829 8.687-8.551 0-4.722-3.89-8.55-8.687-8.55-4.798 0-8.688 3.828-8.688 8.55 0 4.722 3.89 8.55 8.688 8.55z\" fill=\"#FFD21E\"></path><path d=\"M11.875 15.113c2.457 0 3.25-2.156 3.25-3.263 0-.576-.393-.394-1.023-.089-.582.283-1.365.675-2.224.675-1.798 0-3.25-1.693-3.25-.586 0 1.107.79 3.263 3.25 3.263h-.003z\" fill=\"#FF323D\"></path><path d=\"M14.76 9.21c.32.108.445.753.767.585.447-.233.707-.708.659-1.204a1.235 1.235 0 00-.879-1.059 1.262 1.262 0 00-1.33.394c-.322.384-.377.92-.14 1.36.153.283.638-.177.925-.079l-.002.003zm-5.887 0c-.32.108-.448.753-.768.585a1.226 1.226 0 01-.658-1.204c.048-.495.395-.913.878-1.059a1.262 1.262 0 011.33.394c.322.384.377.92.14 1.36-.152.283-.64-.177-.925-.079l.003.003zm1.12 5.34a2.166 2.166 0 011.325-1.106c.07-.02.144.06.219.171l.192.306c.069.1.139.175.209.175.074 0 .15-.074.223-.172l.205-.302c.08-.11.157-.188.234-.165.537.168.986.536 1.25 1.026.932-.724 1.275-1.905 1.275-2.633 0-.508-.306-.426-.81-.19l-.616.296c-.52.24-1.148.48-1.824.48-.676 0-1.302-.24-1.823-.48l-.589-.283c-.52-.248-.838-.342-.838.177 0 .703.32 1.831 1.187 2.56l.18.14z\" fill=\"#3A3B45\"></path><path d=\"M17.812 10.366a.806.806 0 00.813-.8c0-.441-.364-.8-.813-.8a.806.806 0 00-.812.8c0 .442.364.8.812.8zm-11.624 0a.806.806 0 00.812-.8c0-.441-.364-.8-.812-.8a.806.806 0 00-.813.8c0 .442.364.8.813.8zM4.515 13.073c-.405 0-.765.162-1.017.46a1.455 1.455 0 00-.333.925 1.801 1.801 0 00-.485-.074c-.387 0-.737.146-.985.409a1.41 1.41 0 00-.2 1.722 1.302 1.302 0 00-.447.694c-.06.222-.12.69.2 1.166a1.267 1.267 0 00-.093 1.236c.238.533.81.958 1.89 1.405l.24.096c.768.3 1.473.492 1.478.494.89.243 1.808.375 2.732.394 1.465 0 2.513-.443 3.115-1.314.93-1.342.842-2.575-.274-3.763l-.151-.154c-.692-.684-1.155-1.69-1.25-1.912-.195-.655-.71-1.383-1.562-1.383-.46.007-.889.233-1.15.605-.25-.31-.495-.553-.715-.694a1.87 1.87 0 00-.993-.312zm14.97 0c.405 0 .767.162 1.017.46.216.262.333.588.333.925.158-.047.322-.071.487-.074.388 0 .738.146.985.409a1.41 1.41 0 01.2 1.722c.22.178.377.422.445.694.06.222.12.69-.2 1.166.244.37.279.836.093 1.236-.238.533-.81.958-1.889 1.405l-.239.096c-.77.3-1.475.492-1.48.494-.89.243-1.808.375-2.732.394-1.465 0-2.513-.443-3.115-1.314-.93-1.342-.842-2.575.274-3.763l.151-.154c.695-.684 1.157-1.69 1.252-1.912.195-.655.708-1.383 1.56-1.383.46.007.889.233 1.15.605.25-.31.495-.553.718-.694.244-.162.523-.265.814-.3l.176-.012z\" fill=\"#FF9D0B\"></path><path d=\"M9.785 20.132c.688-.994.638-1.74-.305-2.667-.945-.928-1.495-2.288-1.495-2.288s-.205-.788-.672-.714c-.468.074-.81 1.25.17 1.971.977.721-.195 1.21-.573.534-.375-.677-1.405-2.416-1.94-2.751-.532-.332-.907-.148-.782.541.125.687 2.357 2.35 2.14 2.707-.218.362-.983-.42-.983-.42S2.953 14.9 2.43 15.46c-.52.558.398 1.026 1.7 1.803 1.308.778 1.41.985 1.225 1.28-.187.295-3.07-2.1-3.34-1.083-.27 1.011 2.943 1.304 2.745 2.006-.2.7-2.265-1.324-2.685-.537-.425.79 2.913 1.718 2.94 1.725 1.075.276 3.813.859 4.77-.522zm4.432 0c-.687-.994-.64-1.74.305-2.667.943-.928 1.493-2.288 1.493-2.288s.205-.788.675-.714c.465.074.807 1.25-.17 1.971-.98.721.195 1.21.57.534.377-.677 1.407-2.416 1.94-2.751.532-.332.91-.148.782.541-.125.687-2.355 2.35-2.137 2.707.215.362.98-.42.98-.42S21.05 14.9 21.57 15.46c.52.558-.395 1.026-1.7 1.803-1.308.778-1.408.985-1.225 1.28.187.295 3.07-2.1 3.34-1.083.27 1.011-2.94 1.304-2.743 2.006.2.7 2.263-1.324 2.685-.537.423.79-2.912 1.718-2.94 1.725-1.077.276-3.815.859-4.77-.522z\" fill=\"#FFD21E\"></path></svg>" },
      cursor: { mono: true, svg: "<svg fill=\"currentColor\" fill-rule=\"evenodd\" viewBox=\"0 0 24 24\" xmlns=\"http://www.w3.org/2000/svg\"><path d=\"M22.106 5.68L12.5.135a.998.998 0 00-.998 0L1.893 5.68a.84.84 0 00-.419.726v11.186c0 .3.16.577.42.727l9.607 5.547a.999.999 0 00.998 0l9.608-5.547a.84.84 0 00.42-.727V6.407a.84.84 0 00-.42-.726zm-.603 1.176L12.228 22.92c-.063.108-.228.064-.228-.061V12.34a.59.59 0 00-.295-.51l-9.11-5.26c-.107-.062-.063-.228.062-.228h18.55c.264 0 .428.286.296.514z\"></path></svg>" },
      githubcopilot: { mono: true, svg: "<svg fill=\"currentColor\" fill-rule=\"evenodd\" viewBox=\"0 0 24 24\" xmlns=\"http://www.w3.org/2000/svg\"><path d=\"M19.245 5.364c1.322 1.36 1.877 3.216 2.11 5.817.622 0 1.2.135 1.592.654l.73.964c.21.278.323.61.323.955v2.62c0 .339-.173.669-.453.868C20.239 19.602 16.157 21.5 12 21.5c-4.6 0-9.205-2.583-11.547-4.258-.28-.2-.452-.53-.453-.868v-2.62c0-.345.113-.679.321-.956l.73-.963c.392-.517.974-.654 1.593-.654l.029-.297c.25-2.446.81-4.213 2.082-5.52 2.461-2.54 5.71-2.851 7.146-2.864h.198c1.436.013 4.685.323 7.146 2.864zm-7.244 4.328c-.284 0-.613.016-.962.05-.123.447-.305.85-.57 1.108-1.05 1.023-2.316 1.18-2.994 1.18-.638 0-1.306-.13-1.851-.464-.516.165-1.012.403-1.044.996a65.882 65.882 0 00-.063 2.884l-.002.48c-.002.563-.005 1.126-.013 1.69.002.326.204.63.51.765 2.482 1.102 4.83 1.657 6.99 1.657 2.156 0 4.504-.555 6.985-1.657a.854.854 0 00.51-.766c.03-1.682.006-3.372-.076-5.053-.031-.596-.528-.83-1.046-.996-.546.333-1.212.464-1.85.464-.677 0-1.942-.157-2.993-1.18-.266-.258-.447-.661-.57-1.108-.32-.032-.64-.049-.96-.05zm-2.525 4.013c.539 0 .976.426.976.95v1.753c0 .525-.437.95-.976.95a.964.964 0 01-.976-.95v-1.752c0-.525.437-.951.976-.951zm5 0c.539 0 .976.426.976.95v1.753c0 .525-.437.95-.976.95a.964.964 0 01-.976-.95v-1.752c0-.525.437-.951.976-.951zM7.635 5.087c-1.05.102-1.935.438-2.385.906-.975 1.037-.765 3.668-.21 4.224.405.394 1.17.657 1.995.657h.09c.649-.013 1.785-.176 2.73-1.11.435-.41.705-1.433.675-2.47-.03-.834-.27-1.52-.63-1.813-.39-.336-1.275-.482-2.265-.394zm6.465.394c-.36.292-.6.98-.63 1.813-.03 1.037.24 2.06.675 2.47.968.957 2.136 1.104 2.776 1.11h.044c.825 0 1.59-.263 1.995-.657.555-.556.765-3.187-.21-4.224-.45-.468-1.335-.804-2.385-.906-.99-.088-1.875.058-2.265.394zM12 7.615c-.24 0-.525.015-.84.044.03.16.045.336.06.526l-.001.159a2.94 2.94 0 01-.014.25c.225-.022.425-.027.612-.028h.366c.187 0 .387.006.612.028-.015-.146-.015-.277-.015-.409.015-.19.03-.365.06-.526a9.29 9.29 0 00-.84-.044z\"></path></svg>" },
      trae: { mono: false, svg: "<svg viewBox=\"0 0 24 24\" xmlns=\"http://www.w3.org/2000/svg\"><path d=\"M24 20.541H3.428v-3.426H0V3.4h24V20.54zM3.428 17.115h17.144V6.827H3.428v10.288zm8.573-5.196l-2.425 2.424-2.424-2.424 2.424-2.424 2.425 2.424zm6.857-.001l-2.424 2.423-2.425-2.423 2.425-2.425 2.424 2.425z\" fill=\"#32F08C\"></path></svg>" },
      windsurf: { mono: true, svg: "<svg fill=\"currentColor\" fill-rule=\"evenodd\" viewBox=\"0 0 24 24\" xmlns=\"http://www.w3.org/2000/svg\"><path clip-rule=\"evenodd\" d=\"M23.78 5.004h-.228a2.187 2.187 0 00-2.18 2.196v4.912c0 .98-.804 1.775-1.76 1.775a1.818 1.818 0 01-1.472-.773L13.168 5.95a2.197 2.197 0 00-1.81-.95c-1.134 0-2.154.972-2.154 2.173v4.94c0 .98-.797 1.775-1.76 1.775-.57 0-1.136-.289-1.472-.773L.408 5.098C.282 4.918 0 5.007 0 5.228v4.284c0 .216.066.426.188.604l5.475 7.889c.324.466.8.812 1.351.938 1.377.316 2.645-.754 2.645-2.117V11.89c0-.98.787-1.775 1.76-1.775h.002c.586 0 1.135.288 1.472.773l4.972 7.163a2.15 2.15 0 001.81.95c1.158 0 2.151-.973 2.151-2.173v-4.939c0-.98.787-1.775 1.76-1.775h.194c.122 0 .22-.1.22-.222V5.225a.221.221 0 00-.22-.222z\"></path></svg>" },
      cline: { mono: true, svg: "<svg fill=\"currentColor\" fill-rule=\"evenodd\" viewBox=\"0 0 24 24\" xmlns=\"http://www.w3.org/2000/svg\"><path d=\"M17.035 3.991c2.75 0 4.98 2.24 4.98 5.003v1.667l1.45 2.896a1.01 1.01 0 01-.002.909l-1.448 2.864v1.668c0 2.762-2.23 5.002-4.98 5.002H7.074c-2.751 0-4.98-2.24-4.98-5.002V17.33l-1.48-2.855a1.01 1.01 0 01-.003-.927l1.482-2.887V8.994c0-2.763 2.23-5.003 4.98-5.003h9.962zM8.265 9.6a2.274 2.274 0 00-2.274 2.274v4.042a2.274 2.274 0 004.547 0v-4.042A2.274 2.274 0 008.265 9.6zm7.326 0a2.274 2.274 0 00-2.274 2.274v4.042a2.274 2.274 0 104.548 0v-4.042A2.274 2.274 0 0015.59 9.6z\"></path><path d=\"M12.054 5.558a2.779 2.779 0 100-5.558 2.779 2.779 0 000 5.558z\"></path></svg>" },
      aws: { mono: false, svg: "<svg fill=\"currentColor\" fill-rule=\"evenodd\" viewBox=\"0 0 24 24\" xmlns=\"http://www.w3.org/2000/svg\"><path d=\"M6.763 11.212c0 .296.032.535.088.71.064.176.144.368.256.576.04.063.056.127.056.183 0 .08-.048.16-.152.24l-.503.335a.383.383 0 01-.208.072c-.08 0-.16-.04-.239-.112a2.47 2.47 0 01-.287-.375 6.18 6.18 0 01-.248-.471c-.622.734-1.405 1.101-2.347 1.101-.67 0-1.205-.191-1.596-.574-.39-.384-.59-.894-.59-1.533 0-.678.24-1.23.726-1.644.487-.415 1.133-.623 1.955-.623.272 0 .551.024.846.064.296.04.6.104.918.176v-.583c0-.607-.127-1.03-.375-1.277-.255-.248-.686-.367-1.3-.367-.28 0-.568.031-.863.103-.295.072-.583.16-.862.272a2.4 2.4 0 01-.28.104.488.488 0 01-.127.023c-.112 0-.168-.08-.168-.247v-.391c0-.128.016-.224.056-.28a.597.597 0 01.224-.167 4.577 4.577 0 011.005-.36 4.84 4.84 0 011.246-.151c.95 0 1.644.216 2.091.647.44.43.662 1.085.662 1.963v2.586h.016zm-3.24 1.214c.263 0 .534-.048.822-.144a1.78 1.78 0 00.758-.51 1.27 1.27 0 00.272-.512c.047-.191.08-.423.08-.694v-.335a6.66 6.66 0 00-.735-.136 6.02 6.02 0 00-.75-.048c-.535 0-.926.104-1.19.32-.263.215-.39.518-.39.917 0 .375.095.655.295.846.191.2.47.296.838.296zm6.41.862c-.144 0-.24-.024-.304-.08-.064-.048-.12-.16-.168-.311L7.586 6.726a1.398 1.398 0 01-.072-.32c0-.128.064-.2.191-.2h.783c.151 0 .255.025.31.08.065.048.113.16.16.312l1.342 5.284 1.245-5.284c.04-.16.088-.264.151-.312a.549.549 0 01.32-.08h.638c.152 0 .256.025.32.08.063.048.12.16.151.312l1.261 5.348 1.381-5.348c.048-.16.104-.264.16-.312a.52.52 0 01.311-.08h.743c.127 0 .2.065.2.2 0 .04-.009.08-.017.128a1.137 1.137 0 01-.056.2l-1.923 6.17c-.048.16-.104.263-.168.311a.51.51 0 01-.303.08h-.687c-.15 0-.255-.024-.32-.08-.063-.056-.119-.16-.15-.32L12.32 7.747l-1.23 5.14c-.04.16-.087.264-.15.32-.065.056-.177.08-.32.08l-.686.001zm10.256.215c-.415 0-.83-.048-1.229-.143-.399-.096-.71-.2-.918-.32-.128-.071-.215-.151-.247-.223a.563.563 0 01-.048-.224v-.407c0-.167.064-.247.183-.247.048 0 .096.008.144.024.048.016.12.048.2.08.271.12.566.215.878.279.32.064.63.096.95.096.502 0 .894-.088 1.165-.264a.86.86 0 00.415-.758.777.777 0 00-.215-.559c-.144-.151-.416-.287-.807-.415l-1.157-.36c-.583-.183-1.014-.454-1.277-.813a1.902 1.902 0 01-.4-1.158c0-.335.073-.63.216-.886.144-.255.335-.479.575-.654.24-.184.51-.32.83-.415.32-.096.655-.136 1.006-.136.175 0 .36.008.535.032.183.024.35.056.518.088.16.04.312.08.455.127.144.048.256.096.336.144a.69.69 0 01.24.2.43.43 0 01.071.263v.375c0 .168-.064.256-.184.256a.83.83 0 01-.303-.096 3.652 3.652 0 00-1.532-.311c-.455 0-.815.071-1.062.223-.248.152-.375.383-.375.71 0 .224.08.416.24.567.16.152.454.304.877.44l1.134.358c.574.184.99.44 1.237.767.247.327.367.702.367 1.117 0 .343-.072.655-.207.926a2.157 2.157 0 01-.583.703c-.248.2-.543.343-.886.447-.36.111-.734.167-1.142.167z\"></path><path d=\"M.378 15.475c3.384 1.963 7.56 3.153 11.877 3.153 2.914 0 6.114-.607 9.06-1.852.44-.2.814.287.383.607-2.626 1.94-6.442 2.969-9.722 2.969-4.598 0-8.74-1.7-11.87-4.526-.247-.223-.024-.527.272-.351zm23.531-.2c.287.36-.08 2.826-1.485 4.007-.215.184-.423.088-.327-.151l.175-.439c.343-.88.802-2.198.52-2.555-.336-.43-2.22-.207-3.074-.103-.255.032-.295-.192-.063-.36 1.5-1.053 3.967-.75 4.254-.399z\" fill=\"#F90\"></path></svg>" },
      bedrock: { mono: false, svg: "<svg viewBox=\"0 0 24 24\" xmlns=\"http://www.w3.org/2000/svg\"><defs><linearGradient id=\"lobe-icons-bedrock-_R_0_\" x1=\"80%\" x2=\"20%\" y1=\"20%\" y2=\"80%\"><stop offset=\"0%\" stop-color=\"#6350FB\"></stop><stop offset=\"50%\" stop-color=\"#3D8FFF\"></stop><stop offset=\"100%\" stop-color=\"#9AD8F8\"></stop></linearGradient></defs><path d=\"M13.05 15.513h3.08c.214 0 .389.177.389.394v1.82a1.704 1.704 0 011.296 1.661c0 .943-.755 1.708-1.685 1.708-.931 0-1.686-.765-1.686-1.708 0-.807.554-1.484 1.297-1.662v-1.425h-2.69v4.663a.395.395 0 01-.188.338l-2.69 1.641a.385.385 0 01-.405-.002l-4.926-3.086a.395.395 0 01-.185-.336V16.3L2.196 14.87A.395.395 0 012 14.555L2 14.528V9.406c0-.14.073-.27.192-.34l2.465-1.462V4.448c0-.129.062-.249.165-.322l.021-.014L9.77 1.058a.385.385 0 01.407 0l2.69 1.675a.395.395 0 01.185.336V7.6h3.856V5.683a1.704 1.704 0 01-1.296-1.662c0-.943.755-1.708 1.685-1.708.931 0 1.685.765 1.685 1.708 0 .807-.553 1.484-1.296 1.662v2.311a.391.391 0 01-.389.394h-4.245v1.806h6.624a1.69 1.69 0 011.64-1.313c.93 0 1.685.764 1.685 1.707 0 .943-.754 1.708-1.685 1.708a1.69 1.69 0 01-1.64-1.314H13.05v1.937h4.953l.915 1.18a1.66 1.66 0 01.84-.227c.931 0 1.685.764 1.685 1.707 0 .943-.754 1.708-1.685 1.708-.93 0-1.685-.765-1.685-1.708 0-.346.102-.668.276-.937l-.724-.935H13.05v1.806zM9.973 1.856L7.93 3.122V6.09h-.778V3.604L5.435 4.669v2.945l2.11 1.36L9.712 7.61V5.334h.778V7.83c0 .136-.07.263-.184.335L7.963 9.638v2.081l1.422 1.009-.446.646-1.406-.998-1.53 1.005-.423-.66 1.605-1.055v-1.99L5.038 8.29l-2.26 1.34v1.676l1.972-1.189.398.677-2.37 1.429V14.3l2.166 1.258 2.27-1.368.397.677-2.176 1.311V19.3l1.876 1.175 2.365-1.426.398.678-2.017 1.216 1.918 1.201 2.298-1.403v-5.78l-4.758 2.893-.4-.675 5.158-3.136V3.289L9.972 1.856zM16.13 18.47a.913.913 0 00-.908.92c0 .507.406.918.908.918a.913.913 0 00.907-.919.913.913 0 00-.907-.92zm3.63-3.81a.913.913 0 00-.908.92c0 .508.406.92.907.92a.913.913 0 00.908-.92.913.913 0 00-.908-.92zm1.555-4.99a.913.913 0 00-.908.92c0 .507.407.918.908.918a.913.913 0 00.907-.919.913.913 0 00-.907-.92zM17.296 3.1a.913.913 0 00-.907.92c0 .508.406.92.907.92a.913.913 0 00.908-.92.913.913 0 00-.908-.92z\" fill=\"url(#lobe-icons-bedrock-_R_0_)\" fill-rule=\"nonzero\"></path></svg>" },
      antigravity: { mono: false, svg: "<svg viewBox=\"0 0 24 24\" xmlns=\"http://www.w3.org/2000/svg\"><mask height=\"23\" id=\"lobe-icons-antigravity-0-_R_0_\" maskUnits=\"userSpaceOnUse\" width=\"24\" x=\"0\" y=\"1\"><path d=\"M21.751 22.607c1.34 1.005 3.35.335 1.508-1.508C17.73 15.74 18.904 1 12.037 1 5.17 1 6.342 15.74.815 21.1c-2.01 2.009.167 2.511 1.507 1.506 5.192-3.517 4.857-9.714 9.715-9.714 4.857 0 4.522 6.197 9.714 9.715z\" fill=\"#fff\"></path></mask><g mask=\"url(#lobe-icons-antigravity-0-_R_0_)\"><g filter=\"url(#lobe-icons-antigravity-1-_R_0_)\"><path d=\"M-1.018-3.992c-.408 3.591 2.686 6.89 6.91 7.37 4.225.48 7.98-2.043 8.387-5.633.408-3.59-2.686-6.89-6.91-7.37-4.225-.479-7.98 2.043-8.387 5.633z\" fill=\"#FFE432\"></path></g><g filter=\"url(#lobe-icons-antigravity-2-_R_0_)\"><path d=\"M15.269 7.747c1.058 4.557 5.691 7.374 10.348 6.293 4.657-1.082 7.575-5.653 6.516-10.21-1.058-4.556-5.691-7.374-10.348-6.292-4.657 1.082-7.575 5.653-6.516 10.21z\" fill=\"#FC413D\"></path></g><g filter=\"url(#lobe-icons-antigravity-3-_R_0_)\"><path d=\"M-12.443 10.804c1.338 4.703 7.36 7.11 13.453 5.378 6.092-1.733 9.947-6.95 8.61-11.652C8.282-.173 2.26-2.58-3.833-.848-9.925.884-13.78 6.1-12.443 10.804z\" fill=\"#00B95C\"></path></g><g filter=\"url(#lobe-icons-antigravity-4-_R_0_)\"><path d=\"M-12.443 10.804c1.338 4.703 7.36 7.11 13.453 5.378 6.092-1.733 9.947-6.95 8.61-11.652C8.282-.173 2.26-2.58-3.833-.848-9.925.884-13.78 6.1-12.443 10.804z\" fill=\"#00B95C\"></path></g><g filter=\"url(#lobe-icons-antigravity-5-_R_0_)\"><path d=\"M-7.608 14.703c3.352 3.424 9.126 3.208 12.896-.483 3.77-3.69 4.108-9.459.756-12.883C2.69-2.087-3.083-1.871-6.853 1.82c-3.77 3.69-4.108 9.458-.755 12.883z\" fill=\"#00B95C\"></path></g><g filter=\"url(#lobe-icons-antigravity-6-_R_0_)\"><path d=\"M9.932 27.617c1.04 4.482 5.384 7.303 9.7 6.3 4.316-1.002 6.971-5.448 5.93-9.93-1.04-4.483-5.384-7.304-9.7-6.301-4.316 1.002-6.971 5.448-5.93 9.93z\" fill=\"#3186FF\"></path></g><g filter=\"url(#lobe-icons-antigravity-7-_R_0_)\"><path d=\"M2.572-8.185C.392-3.329 2.778 2.472 7.9 4.771c5.122 2.3 11.042.227 13.222-4.63 2.18-4.855-.205-10.656-5.327-12.955-5.122-2.3-11.042-.227-13.222 4.63z\" fill=\"#FBBC04\"></path></g><g filter=\"url(#lobe-icons-antigravity-8-_R_0_)\"><path d=\"M-3.267 38.686c-5.277-2.072 3.742-19.117 5.984-24.83 2.243-5.712 8.34-8.664 13.616-6.592 5.278 2.071 11.533 13.482 9.29 19.195-2.242 5.713-23.613 14.298-28.89 12.227z\" fill=\"#3186FF\"></path></g><g filter=\"url(#lobe-icons-antigravity-9-_R_0_)\"><path d=\"M28.71 17.471c-1.413 1.649-5.1.808-8.236-1.878-3.135-2.687-4.531-6.201-3.118-7.85 1.412-1.649 5.1-.808 8.235 1.878s4.532 6.2 3.119 7.85z\" fill=\"#749BFF\"></path></g><g filter=\"url(#lobe-icons-antigravity-10-_R_0_)\"><path d=\"M18.163 9.077c5.81 3.93 12.502 4.19 14.946.577 2.443-3.612-.287-9.727-6.098-13.658-5.81-3.931-12.502-4.19-14.946-.577-2.443 3.612.287 9.727 6.098 13.658z\" fill=\"#FC413D\"></path></g><g filter=\"url(#lobe-icons-antigravity-11-_R_0_)\"><path d=\"M-.915 2.684c-1.44 3.473-.97 6.967 1.05 7.804 2.02.837 4.824-1.3 6.264-4.772 1.44-3.473.97-6.967-1.05-7.804-2.02-.837-4.824 1.3-6.264 4.772z\" fill=\"#FFEE48\"></path></g></g><defs><filter color-interpolation-filters=\"sRGB\" filterUnits=\"userSpaceOnUse\" height=\"17.587\" id=\"lobe-icons-antigravity-1-_R_0_\" width=\"19.838\" x=\"-3.288\" y=\"-11.917\"><feFlood flood-opacity=\"0\" result=\"BackgroundImageFix\"></feFlood><feBlend in=\"SourceGraphic\" in2=\"BackgroundImageFix\" result=\"shape\"></feBlend><feGaussianBlur result=\"effect1_foregroundBlur_977_115\" stdDeviation=\"1.117\"></feGaussianBlur></filter><filter color-interpolation-filters=\"sRGB\" filterUnits=\"userSpaceOnUse\" height=\"38.565\" id=\"lobe-icons-antigravity-2-_R_0_\" width=\"38.9\" x=\"4.251\" y=\"-13.493\"><feFlood flood-opacity=\"0\" result=\"BackgroundImageFix\"></feFlood><feBlend in=\"SourceGraphic\" in2=\"BackgroundImageFix\" result=\"shape\"></feBlend><feGaussianBlur result=\"effect1_foregroundBlur_977_115\" stdDeviation=\"5.4\"></feGaussianBlur></filter><filter color-interpolation-filters=\"sRGB\" filterUnits=\"userSpaceOnUse\" height=\"36.517\" id=\"lobe-icons-antigravity-3-_R_0_\" width=\"40.955\" x=\"-21.889\" y=\"-10.592\"><feFlood flood-opacity=\"0\" result=\"BackgroundImageFix\"></feFlood><feBlend in=\"SourceGraphic\" in2=\"BackgroundImageFix\" result=\"shape\"></feBlend><feGaussianBlur result=\"effect1_foregroundBlur_977_115\" stdDeviation=\"4.591\"></feGaussianBlur></filter><filter color-interpolation-filters=\"sRGB\" filterUnits=\"userSpaceOnUse\" height=\"36.517\" id=\"lobe-icons-antigravity-4-_R_0_\" width=\"40.955\" x=\"-21.889\" y=\"-10.592\"><feFlood flood-opacity=\"0\" result=\"BackgroundImageFix\"></feFlood><feBlend in=\"SourceGraphic\" in2=\"BackgroundImageFix\" result=\"shape\"></feBlend><feGaussianBlur result=\"effect1_foregroundBlur_977_115\" stdDeviation=\"4.591\"></feGaussianBlur></filter><filter color-interpolation-filters=\"sRGB\" filterUnits=\"userSpaceOnUse\" height=\"36.595\" id=\"lobe-icons-antigravity-5-_R_0_\" width=\"36.632\" x=\"-19.099\" y=\"-10.278\"><feFlood flood-opacity=\"0\" result=\"BackgroundImageFix\"></feFlood><feBlend in=\"SourceGraphic\" in2=\"BackgroundImageFix\" result=\"shape\"></feBlend><feGaussianBlur result=\"effect1_foregroundBlur_977_115\" stdDeviation=\"4.591\"></feGaussianBlur></filter><filter color-interpolation-filters=\"sRGB\" filterUnits=\"userSpaceOnUse\" height=\"34.087\" id=\"lobe-icons-antigravity-6-_R_0_\" width=\"33.533\" x=\".981\" y=\"8.758\"><feFlood flood-opacity=\"0\" result=\"BackgroundImageFix\"></feFlood><feBlend in=\"SourceGraphic\" in2=\"BackgroundImageFix\" result=\"shape\"></feBlend><feGaussianBlur result=\"effect1_foregroundBlur_977_115\" stdDeviation=\"4.363\"></feGaussianBlur></filter><filter color-interpolation-filters=\"sRGB\" filterUnits=\"userSpaceOnUse\" height=\"35.276\" id=\"lobe-icons-antigravity-7-_R_0_\" width=\"35.978\" x=\"-6.143\" y=\"-21.659\"><feFlood flood-opacity=\"0\" result=\"BackgroundImageFix\"></feFlood><feBlend in=\"SourceGraphic\" in2=\"BackgroundImageFix\" result=\"shape\"></feBlend><feGaussianBlur result=\"effect1_foregroundBlur_977_115\" stdDeviation=\"3.954\"></feGaussianBlur></filter><filter color-interpolation-filters=\"sRGB\" filterUnits=\"userSpaceOnUse\" height=\"46.523\" id=\"lobe-icons-antigravity-8-_R_0_\" width=\"45.114\" x=\"-11.96\" y=\"-.46\"><feFlood flood-opacity=\"0\" result=\"BackgroundImageFix\"></feFlood><feBlend in=\"SourceGraphic\" in2=\"BackgroundImageFix\" result=\"shape\"></feBlend><feGaussianBlur result=\"effect1_foregroundBlur_977_115\" stdDeviation=\"3.531\"></feGaussianBlur></filter><filter color-interpolation-filters=\"sRGB\" filterUnits=\"userSpaceOnUse\" height=\"24.054\" id=\"lobe-icons-antigravity-9-_R_0_\" width=\"25.094\" x=\"10.485\" y=\".58\"><feFlood flood-opacity=\"0\" result=\"BackgroundImageFix\"></feFlood><feBlend in=\"SourceGraphic\" in2=\"BackgroundImageFix\" result=\"shape\"></feBlend><feGaussianBlur result=\"effect1_foregroundBlur_977_115\" stdDeviation=\"3.159\"></feGaussianBlur></filter><filter color-interpolation-filters=\"sRGB\" filterUnits=\"userSpaceOnUse\" height=\"30.007\" id=\"lobe-icons-antigravity-10-_R_0_\" width=\"33.508\" x=\"5.833\" y=\"-12.467\"><feFlood flood-opacity=\"0\" result=\"BackgroundImageFix\"></feFlood><feBlend in=\"SourceGraphic\" in2=\"BackgroundImageFix\" result=\"shape\"></feBlend><feGaussianBlur result=\"effect1_foregroundBlur_977_115\" stdDeviation=\"2.669\"></feGaussianBlur></filter><filter color-interpolation-filters=\"sRGB\" filterUnits=\"userSpaceOnUse\" height=\"26.151\" id=\"lobe-icons-antigravity-11-_R_0_\" width=\"22.194\" x=\"-8.355\" y=\"-8.876\"><feFlood flood-opacity=\"0\" result=\"BackgroundImageFix\"></feFlood><feBlend in=\"SourceGraphic\" in2=\"BackgroundImageFix\" result=\"shape\"></feBlend><feGaussianBlur result=\"effect1_foregroundBlur_977_115\" stdDeviation=\"3.303\"></feGaussianBlur></filter></defs></svg>" },
    })
    // </lobe-icons>
    // Vendor logo for a model (by id, then name) and for a provider group (by id + name, then the
    // model rules). No match ⇒ null: the row keeps its provider dot, the rail its coloured initial.
    const MP_MODEL_VENDORS = [
      [/claude|anthropic|haiku|sonnet|opus/i, 'claude'],
      [/deepseek|^df?model$/i, 'deepseek'],
      [/gpt|openai|codex|chatgpt|(?:^|[\s/_-])o[1-9](?:-|$)/i, 'openai'],
      [/gemini|gemma/i, 'gemini'],
      [/qwen|qwq|^q[f]?model/i, 'qwen'],
      [/glm|zhipu|^gf?model/i, 'zhipu'],
      [/kimi|moonshot|^kmodel/i, 'kimi'],
      [/minimax|abab|^mmodel/i, 'minimax'],
      [/grok|xai/i, 'grok'],
      [/hunyuan/i, 'hunyuan'],
      [/doubao|skylark|seed-?\d/i, 'doubao'],
      [/mistral|codestral|devstral|magistral|ministral/i, 'mistral'],
      [/llama|meta-/i, 'meta'],
      [/ernie|wenxin/i, 'wenxin'],
      [/stepfun|\bstep-?\d/i, 'stepfun'],
      [/^yi-|\byi-(?:large|lightning|coder)/i, 'yi'],
      [/baichuan/i, 'baichuan'],
      [/cohere|command-r/i, 'cohere'],
      [/perplexity|sonar/i, 'perplexity'],
    ]
    const MP_PROVIDER_VENDORS = [
      [/antigravity|^agy$/i, 'antigravity'], [/kiro/i, 'kiro'], [/codebuddy/i, 'codebuddy'], [/qoder/i, 'qoder'], [/openrouter/i, 'openrouter'],
      [/deepseek/i, 'deepseek'], [/ollama/i, 'ollama'], [/hugging\s*face/i, 'huggingface'], [/cursor/i, 'cursor'],
      [/copilot/i, 'githubcopilot'], [/\btrae\b/i, 'trae'], [/windsurf/i, 'windsurf'], [/\bcline\b/i, 'cline'],
      [/bedrock/i, 'bedrock'], [/\baws\b|amazon/i, 'aws'], [/anthropic/i, 'anthropic'], [/spark|iflytek|讯飞/i, 'spark'],
    ]
    const mpFirst = (rules, ...texts) => {
      for (const t of texts) { const s = String(t ?? ''); if (!s) continue; for (const [re, name] of rules) if (re.test(s) && LOBE_ICONS[name]) return name }
      return null
    }
    /** Logo for a catalog model: its id, then its display name (rate suffix dropped). */
    const mpModelVendor = (m) => mpFirst(MP_MODEL_VENDORS, m?.id === 'default' ? '' : m?.id, mpSplitRate(m?.name).name)
    /** Logo for a provider group: tool / platform names first, then the model families. */
    const mpProviderVendor = (id, name) => mpFirst(MP_PROVIDER_VENDORS, id, name) ?? mpFirst(MP_MODEL_VENDORS, id, name)
    const lobeUriCache = new Map()
    const lobeUri = (name) => {
      let u = lobeUriCache.get(name)
      if (u === undefined) { const i = LOBE_ICONS[name]; u = i ? `url("data:image/svg+xml,${encodeURIComponent(i.svg)}")` : ''; lobeUriCache.set(name, u) }
      return u
    }
    /** A LobeHub logo as a CSS image (no innerHTML; colour icons keep their gradients, mono ones follow currentColor). */
    function VendorIcon({ name, size = 16 }) {
      const i = LOBE_ICONS[name]
      if (!i) return null
      const uri = lobeUri(name)
      const box = { width: size, height: size }
      const style = i.mono
        ? { ...box, backgroundColor: 'currentColor', WebkitMaskImage: uri, maskImage: uri, WebkitMaskSize: 'contain', maskSize: 'contain', WebkitMaskRepeat: 'no-repeat', maskRepeat: 'no-repeat', WebkitMaskPosition: 'center', maskPosition: 'center' }
        : { ...box, backgroundImage: uri, backgroundSize: 'contain', backgroundRepeat: 'no-repeat', backgroundPosition: 'center' }
      return h('span', { className: 'acp-mp-vi', 'aria-hidden': true, 'data-vendor': name, style })
    }

    // Favourites: "provider/model" keys in localStorage, shared by every session on this machine.
    const FAV_KEY = 'dsh-llm-acp.pickerFav.v1'
    const favStore = createStore((() => {
      try { const v = typeof localStorage === 'undefined' ? null : JSON.parse(localStorage.getItem(FAV_KEY)); return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : [] } catch { return [] }
    })())
    function toggleFav(key) {
      const cur = favStore.get()
      const next = cur.includes(key) ? cur.filter((k) => k !== key) : [...cur, key]
      favStore.set(next)
      try { localStorage.setItem(FAV_KEY, JSON.stringify(next)) } catch { /* storage unavailable */ }
    }

    // Which composer groups are this plugin's ACP channels (GET picker: prefs only, never spawns a CLI).
    const mpAcpStore = createStore({ at: 0, providers: [] })
    let mpAcpFlight = null
    function mpAcpRefresh(force = false) {
      if (mpAcpFlight || (!force && Date.now() - mpAcpStore.get().at < 60_000)) return
      mpAcpFlight = getJson(R.picker)
        .then((j) => mpAcpStore.set({ at: Date.now(), providers: Array.isArray(j.providers) ? j.providers : [] }))
        .catch(() => mpAcpStore.set({ ...mpAcpStore.get(), at: Date.now() }))
        .finally(() => { mpAcpFlight = null })
    }

    const MP_CSS = `
.acp-mp{position:relative;display:inline-flex;min-width:0}
.acp-mp-trig{display:inline-flex;align-items:center;gap:6px;max-width:280px;height:28px;padding:0 8px;border:0;border-radius:8px;background:transparent;color:var(--dsw-alias-label-secondary,#6b7280);font:inherit;font-size:12px;cursor:pointer}
.acp-mp-trig:hover:not(:disabled),.acp-mp-trig[aria-expanded="true"]{background:var(--dsw-alias-bg-layer-2,rgba(0,0,0,.05));color:var(--dsw-alias-label-primary,#1f2328)}
.acp-mp-trig:disabled{opacity:.5;cursor:default}
.acp-mp-tl{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.acp-mp-te{color:var(--dsw-alias-label-tertiary,#9aa1ab);white-space:nowrap}
.acp-mp-dot{width:7px;height:7px;border-radius:50%;flex:none;background:var(--acp-pc)}
.acp-mp-chev{flex:none;transition:transform .15s}.acp-mp-trig[aria-expanded="true"] .acp-mp-chev{transform:rotate(180deg)}
.acp-mp-spin{width:10px;height:10px;border-radius:50%;border:1.5px solid currentColor;border-right-color:transparent;animation:acp-mp-rot .8s linear infinite;flex:none}
@keyframes acp-mp-rot{to{transform:rotate(360deg)}}
.acp-mp-pop{position:fixed;z-index:2147483000;display:flex;flex-direction:column;overflow:hidden;border-radius:12px;border:1px solid var(--dsw-alias-border-l1,#eceef1);background:var(--dsw-alias-bg-layer-1,#fff);color:var(--dsw-alias-label-primary,#1f2328);box-shadow:0 10px 32px rgba(0,0,0,.12),0 1px 3px rgba(0,0,0,.06);font-size:13px}
.acp-mp-sr{display:flex;align-items:center;gap:8px;flex:none;height:44px;padding:0 14px;border-bottom:1px solid var(--dsw-alias-border-l1,#eceef1);color:var(--dsw-alias-label-tertiary,#9aa1ab)}
.acp-mp-sr input{flex:1;min-width:0;border:0;outline:0;background:transparent;color:var(--dsw-alias-label-primary,#1f2328);font:inherit;font-size:13.5px}
.acp-mp-sr input::placeholder{color:var(--dsw-alias-label-tertiary,#9aa1ab)}
.acp-mp-body{display:flex;flex:1;min-height:0}
.acp-mp-rail{flex:none;width:52px;display:flex;flex-direction:column;align-items:center;gap:4px;padding:8px 0;overflow-y:auto;border-right:1px solid var(--dsw-alias-border-l1,#eceef1)}
.acp-mp-rb{position:relative;width:36px;height:36px;flex:none;display:grid;place-items:center;border:0;border-radius:9px;background:transparent;color:var(--dsw-alias-label-secondary,#6b7280);cursor:pointer;padding:0;transition:background .12s}
.acp-mp-rb:hover{background:var(--dsw-alias-bg-layer-2,rgba(0,0,0,.05))}
.acp-mp-rb.on{background:var(--dsw-alias-bg-layer-2,rgba(0,0,0,.07));color:var(--dsw-alias-label-primary,#1f2328)}
.acp-mp-rb.on::before{content:"";position:absolute;left:-8px;top:10px;bottom:10px;width:3px;border-radius:0 3px 3px 0;background:var(--dsw-alias-state-business-primary,#4f46e5)}
.acp-mp-av{width:20px;height:20px;border-radius:6px;display:grid;place-items:center;flex:none;color:#fff;font-size:11px;font-weight:600;line-height:1;background:var(--acp-pc,#9aa1ab)}
.acp-mp-av.sm{width:16px;height:16px;border-radius:4px;font-size:9.5px}
.acp-mp-sep{width:20px;height:1px;flex:none;background:var(--dsw-alias-border-l1,#eceef1);margin:4px 0}
.acp-mp-list{flex:1;min-width:0;overflow-y:auto;padding:2px 6px 8px}
.acp-mp-gh{position:sticky;top:0;z-index:1;display:flex;align-items:center;gap:6px;padding:10px 10px 4px;font-size:12px;font-weight:500;color:var(--dsw-alias-label-tertiary,#9aa1ab);background:var(--dsw-alias-bg-layer-1,#fff)}
.acp-mp-gl{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.acp-mp-n{margin-left:auto;font-size:11px;font-variant-numeric:tabular-nums}
.acp-mp-acp{flex:none;font-size:10px;font-weight:500;line-height:15px;padding:0 4px;border-radius:4px;color:var(--dsw-alias-label-secondary,#6b7280);background:var(--dsw-alias-bg-layer-2,#f3f4f6)}
.acp-mp-rw{position:relative}
.acp-mp-row{display:flex;align-items:center;gap:10px;width:100%;height:34px;padding:0 36px 0 10px;border:0;border-radius:8px;background:transparent;color:inherit;font:inherit;text-align:left;cursor:pointer}
.acp-mp-row[data-hi]{background:var(--dsw-alias-bg-layer-2,rgba(0,0,0,.05))}
.acp-mp-row[aria-checked="true"] .acp-mp-nm{font-weight:600}
.acp-mp-row:disabled{cursor:default;opacity:.6}
.acp-mp-nm{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.acp-mp-meta{margin-left:auto;display:flex;align-items:center;gap:8px;flex:none}
.acp-mp-tag{flex:none;font-size:11.5px;line-height:18px;color:var(--dsw-alias-label-tertiary,#9aa1ab);font-variant-numeric:tabular-nums;white-space:nowrap}
.acp-mp-tag.free{color:#059669}
.acp-mp-tag.hand{padding:0 5px;border-radius:4px;font-size:10.5px;line-height:16px;color:var(--dsw-alias-label-secondary,#6b7280);background:var(--dsw-alias-bg-layer-2,#f3f4f6)}
.acp-mp-ck{flex:none;width:16px;display:inline-flex;justify-content:center;color:var(--dsw-alias-state-business-primary,#4f46e5)}
.acp-mp-star{position:absolute;right:8px;top:50%;transform:translateY(-50%);width:22px;height:22px;display:grid;place-items:center;border:0;border-radius:6px;background:transparent;color:var(--dsw-alias-label-tertiary,#9aa1ab);cursor:pointer;opacity:0;padding:0}
.acp-mp-rw:hover .acp-mp-star,.acp-mp-rw.fav .acp-mp-star,.acp-mp-row[data-hi]+.acp-mp-star{opacity:1}
.acp-mp-rw.fav .acp-mp-star{color:#f59e0b}
.acp-mp-star:hover{background:var(--dsw-alias-bg-layer-1,rgba(0,0,0,.06))}
.acp-mp-add{margin-top:6px;padding-right:10px;border:1px dashed var(--dsw-alias-border-l2,#d6d9de)}
.acp-mp-plus{width:16px;height:16px;border-radius:4px;display:grid;place-items:center;flex:none;color:var(--dsw-alias-label-secondary,#6b7280);background:var(--dsw-alias-bg-layer-2,#f3f4f6);font-weight:600;line-height:1}
.acp-mp-sub{margin-left:auto;min-width:0;font-size:11px;color:var(--dsw-alias-label-tertiary,#9aa1ab);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.acp-mp-hint{margin:8px 4px;padding:8px 10px;border-radius:8px;font-size:12px;color:var(--dsw-alias-label-secondary,#6b7280);background:var(--dsw-alias-bg-layer-2,#f3f4f6)}
.acp-mp-ft{flex:none;border-top:1px solid var(--dsw-alias-border-l1,#eceef1);padding:8px 12px;display:flex;flex-direction:column;gap:6px}
.acp-mp-eff{display:flex;align-items:center;gap:10px;min-width:0;font-size:12px;color:var(--dsw-alias-label-secondary,#6b7280)}
.acp-mp-eff>span{flex:none}
.acp-mp-seg{display:inline-flex;gap:2px;padding:2px;min-width:0;max-width:100%;overflow-x:auto;border-radius:8px;background:var(--dsw-alias-bg-layer-2,#f3f4f6)}
.acp-mp-seg button{flex:none;border:0;background:transparent;color:inherit;border-radius:6px;padding:3px 10px;font:inherit;font-size:12px;white-space:nowrap;cursor:pointer}
.acp-mp-seg button:hover:not(:disabled){color:var(--dsw-alias-label-primary,#1f2328)}
.acp-mp-seg button.on{background:var(--dsw-alias-bg-layer-1,#fff);color:var(--dsw-alias-label-primary,#1f2328);font-weight:500;box-shadow:0 1px 2px rgba(0,0,0,.1)}
.acp-mp-msg{padding:18px 12px;color:var(--dsw-alias-label-secondary,#6b7280);font-size:12px}
.acp-mp-err{display:flex;align-items:center;gap:8px;padding:6px 12px;font-size:12px;color:var(--dsw-alias-state-error-primary,#dc2626)}
.acp-mp-err button{border:0;background:transparent;color:var(--dsw-alias-state-business-primary,#4f46e5);font:inherit;cursor:pointer;padding:0}
.acp-mp-pop.narrow .acp-mp-body{flex-direction:column}
.acp-mp-pop.narrow .acp-mp-rail{flex-direction:row;width:auto;padding:6px 8px;overflow-x:auto;overflow-y:hidden;border-right:0;border-bottom:1px solid var(--dsw-alias-border-l1,#eceef1)}
.acp-mp-pop.narrow .acp-mp-rb{width:32px;height:32px}
.acp-mp-pop.narrow .acp-mp-rb.on::before{left:9px;right:9px;top:auto;bottom:-6px;width:auto;height:3px;border-radius:3px 3px 0 0}
.acp-mp-pop.narrow .acp-mp-sep{width:1px;height:20px;margin:0 4px}
.acp-mp-pop.narrow .acp-mp-sub{display:none}
.acp-mp-vi{display:inline-block;flex:none;vertical-align:middle}
`
    const mpGridIcon = () => h('svg', { viewBox: '0 0 24 24', width: 18, height: 18, fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinejoin: 'round' },
      h('rect', { x: 4, y: 4, width: 6.5, height: 6.5, rx: 1.5 }), h('rect', { x: 13.5, y: 4, width: 6.5, height: 6.5, rx: 1.5 }),
      h('rect', { x: 4, y: 13.5, width: 6.5, height: 6.5, rx: 1.5 }), h('rect', { x: 13.5, y: 13.5, width: 6.5, height: 6.5, rx: 1.5 }))
    const mpStar = (filled, size = 16) => h('svg', { viewBox: '0 0 24 24', width: size, height: size, fill: filled ? 'currentColor' : 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinejoin: 'round' },
      h('path', { d: 'M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z' }))
    const mpTerm = () => h('svg', { viewBox: '0 0 12 12', width: 9, height: 9, fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' }, h('path', { d: 'M3 3.5L5.5 6 3 8.5' }), h('path', { d: 'M6.5 8.5H9' }))
    const mpCheck = () => h('svg', { viewBox: '0 0 24 24', width: 16, height: 16, fill: 'none', stroke: 'currentColor', strokeWidth: 2.2, strokeLinecap: 'round', strokeLinejoin: 'round' }, h('path', { d: 'M5 12.5l4.5 4.5L19 7.5' }))

    /** Drop a 「(外部 CLI · external CLI)」-style suffix from a provider name; the ACP tag already says it. */
    const mpCleanLabel = (name) => {
      const raw = String(name ?? '')
      const s = raw.replace(/\s*[（(][^()（）]*(?:CLI|外部)[^()（）]*[)）]\s*$/i, '').trim()
      return s || raw
    }
    const mpInitial = (g) => (String(g?.label ?? g?.id ?? '')[0] ?? '?').toUpperCase()
    /** One leading mark for every row: the model's vendor logo, else the channel's, else the channel initial. */
    const mpMark = (g, m, size = 16) => {
      const v = (m ? mpModelVendor(m) : null) ?? g?.vendor
      return v ? h(VendorIcon, { name: v, size }) : h('span', { className: 'acp-mp-av sm', style: { '--acp-pc': g?.color } }, mpInitial(g))
    }

    function RailPicker({ locked, available, directory, load, select, resolveText, renderSlot }) {
      const st = React.useSyncExternalStore((f) => directory.subscribe(f), () => directory.getSnapshot())
      const favs = useStore(favStore)
      const acp = useStore(mpAcpStore)
      const [open, setOpen] = useState(false)
      const [rail, setRail] = useState('all')
      const [q, setQ] = useState('')
      const [hi, setHi] = useState(0)
      const [pos, setPos] = useState(null)
      const [err, setErr] = useState('')
      const [adding, setAdding] = useState(false)
      const trigRef = useRef(null)
      const panelRef = useRef(null)
      const searchRef = useRef(null)
      const listRef = useRef(null)
      const acpMap = React.useMemo(() => new Map((acp.providers ?? []).map((p) => [p.id, p])), [acp])
      const groups = React.useMemo(() => mpOrder(st.groups).map((g) => ({
        ...g, label: g.id === 'deepseek-account' ? zhEn('DeepSeek 账号', 'DeepSeek account') : mpCleanLabel(g.name ?? g.id), color: pickColorOf(g.id), acp: acpMap.has(g.id), vendor: mpProviderVendor(g.id, g.name),
      })), [st.groups, acpMap])
      const favSet = React.useMemo(() => new Set(favs), [favs])
      const cur = st.current
      const curGroup = cur ? groups.find((g) => g.id === cur.provider) : undefined
      const curModel = curGroup?.models.find((m) => m.id === cur.model)
      const busy = st.pending != null
      const query = q.trim().toLowerCase()
      const tp = mpParseTyped(q)
      // A typed provider/model searches every channel, whatever the rail shows.
      const view = tp ? 'all' : rail === 'all' || rail === 'fav' || groups.some((g) => g.id === rail) ? rail : 'all'
      const shown = groups.filter((g) => view === 'all' || view === 'fav' || g.id === view)
        .map((g) => ({ ...g, models: g.models.filter((m) => (view !== 'fav' || favSet.has(mpKey(g.id, m.id))) && (!query || `${m.name} ${m.id} ${g.id}/${m.id}`.toLowerCase().includes(query))) }))
        .filter((g) => g.models.length > 0)
      const flat = shown.flatMap((g) => g.models.map((m) => ({ g, m })))
      const hiIdx = flat.length ? Math.min(Math.max(0, hi), flat.length - 1) : -1
      let typed = null
      if (tp) {
        const g = groups.find((x) => x.id === tp.provider)
        const a = acpMap.get(tp.provider)
        if (!g?.models.some((m) => m.id === tp.model)) {
          if (a && a.enabled === false) typed = { kind: 'hint', text: `「${tp.provider}」在 ACP 控制台已停用，先在控制台启用` }
          else if (a) typed = MP_MODEL_ID_RE.test(tp.model) && tp.model !== 'default' ? { kind: 'add', ...tp } : { kind: 'hint', text: '模型 ID 只能包含字母、数字和 . _ : @ + / -，最长 128 个字符' }
          else if (g) typed = { kind: 'hint', text: `「${g.label}」的模型列表里没有 ${tp.model}；DSH 只允许使用渠道列表里的模型` }
          else if (acp.at === 0) typed = { kind: 'hint', text: '正在读取 ACP 渠道…' }
          else typed = { kind: 'hint', text: `没有叫「${tp.provider}」的渠道` }
        }
      }
      const reasoning = curModel?.reasoning
      const effEff = cur?.reasoningEffort ?? reasoning?.defaultEffort
      const effortLabel = !curModel ? undefined : reasoning === undefined ? st.retainedEffort
        : effEff === undefined ? '默认' : reasoning.efforts.find((x) => x.id === effEff)?.name ?? effEff
      const place = () => {
        const b = trigRef.current?.getBoundingClientRect?.()
        if (!b) return
        const vw = window.innerWidth
        const vh = window.innerHeight
        const width = Math.min(600, vw - 24)
        const left = Math.min(Math.max(12, b.right - width), vw - 12 - width)
        const above = b.top - 20
        const below = vh - b.bottom - 20
        const up = above >= 280 || above >= below
        const maxHeight = Math.max(200, Math.min(520, up ? above : below))
        setPos(up ? { left, width, maxHeight, bottom: vh - b.top + 8 } : { left, width, maxHeight, top: b.bottom + 8 })
      }
      useEffect(() => {
        if (!open) return undefined
        place()
        const onDown = (e) => { if (trigRef.current?.contains(e.target) || panelRef.current?.contains(e.target)) return; setOpen(false) }
        const onResize = () => place()
        document.addEventListener('mousedown', onDown, true)
        window.addEventListener('resize', onResize)
        const t = setTimeout(() => searchRef.current?.focus?.(), 0)
        return () => { document.removeEventListener('mousedown', onDown, true); window.removeEventListener('resize', onResize); clearTimeout(t) }
      }, [open])
      useEffect(() => {
        if (open) listRef.current?.querySelector?.('[data-hi]')?.scrollIntoView?.({ block: 'nearest' })
      }, [open, hiIdx, view, q])
      if (!available) return null

      const close = (focus = true) => { setOpen(false); if (focus) setTimeout(() => trigRef.current?.focus?.(), 0) }
      const show = () => {
        setQ(''); setErr(''); setRail('all')
        const all = groups.flatMap((g) => g.models.map((m) => [g.id, m.id]))
        setHi(Math.max(0, all.findIndex(([p, m]) => p === cur?.provider && m === cur?.model)))
        setOpen(true)
        mpAcpRefresh()
        try { load() } catch { /* surfaced on the store */ }
      }
      const failText = (res) => (res?.error?.code === 'session/writer-held'
        ? zhEn('会话正被另一个 DSH 占用，退出其它正在运行的 DSH 后重试', 'This session is held by another running DSH; quit it and retry')
        : `${res?.error?.code ?? 'error'}: ${res?.error?.message ?? ''}`)
      const choose = async (g, m) => {
        if (busy) return
        if (cur?.provider === g.id && cur?.model === m.id) { close(); return }
        setErr('')
        const res = await select({ provider: g.id, model: m.id })
        if (res === undefined) return
        if (res.ok) close(); else setErr(failText(res))
      }
      // 「添加并使用」: add the id to the ACP channel's list (prefs, applies at once), then select it;
      // the host's availability check reads listModels, which includes the added id from now on.
      const addAndUse = async (provider, model) => {
        if (adding || busy) return
        setAdding(true); setErr('')
        try {
          await post(R.extra, { provider, model })
          mpAcpRefresh(true)
          const res = await select({ provider, model })
          if (res === undefined) return
          if (res.ok) { setQ(''); close(); try { load() } catch { /* surfaced on the store */ } } else setErr(failText(res))
        } catch (e) { setErr(String(e?.message ?? e)) } finally { setAdding(false) }
      }
      const chooseEffort = async (id) => {
        if (!cur || busy || id === effEff) return
        setErr('')
        const res = await select({ provider: cur.provider, model: cur.model, ...(id === undefined ? {} : { reasoningEffort: id }) })
        if (res && !res.ok) setErr(failText(res))
      }
      const railIds = ['all', 'fav', ...groups.map((g) => g.id)]
      const onKey = (e) => {
        if (e.nativeEvent?.isComposing) return
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation?.(); if (q !== '') { setQ(''); setHi(0) } else close(); return }
        if ((e.metaKey || e.ctrlKey) && (e.key === 'd' || e.key === 'D')) {
          const x = flat[hiIdx]
          if (x) { e.preventDefault(); toggleFav(mpKey(x.g.id, x.m.id)) }
          return
        }
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          e.preventDefault()
          if (flat.length) setHi((hiIdx + (e.key === 'ArrowDown' ? 1 : -1) + flat.length) % flat.length)
          return
        }
        if ((e.key === 'Enter' || (e.key === 'Tab' && !e.shiftKey)) && e.target === searchRef.current) {
          const x = flat[hiIdx]
          if (x) { e.preventDefault(); choose(x.g, x.m) } else if (typed?.kind === 'add') { e.preventDefault(); addAndUse(typed.provider, typed.model) }
          return
        }
        if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && (e.target !== searchRef.current || q === '')) {
          e.preventDefault()
          const i = Math.max(0, railIds.indexOf(view))
          setRail(railIds[(i + (e.key === 'ArrowRight' ? 1 : -1) + railIds.length) % railIds.length])
          setHi(0)
        }
      }
      const label = (g, m, placement, selected) => h('span', { className: 'acp-mp-nm', 'data-provider-id': g.id, 'data-model-id': m.id },
        typeof renderSlot === 'function'
          ? renderSlot('conversation.input.model.label', { provider: { id: g.id, name: g.label }, model: m, placement, selected }, { fallback: mpSplitRate(m.name).name })
          : mpSplitRate(m.name).name)
      const waiting = !curModel && st.status === 'loading'
      const trigText = curModel ? null : waiting ? '读取中…' : '请选择模型'

      let idx = 0
      const headers = view === 'all' || view === 'fav'
      const rows = shown.map((g) => h(Fragment, { key: g.id },
        headers ? h('div', { className: 'acp-mp-gh' }, h('span', { className: 'acp-mp-gl' }, g.label), g.acp ? h('span', { className: 'acp-mp-acp' }, 'ACP') : null, h('span', { className: 'acp-mp-n' }, g.models.length)) : null,
        ...g.models.map((m) => {
          const i = idx++
          const key = mpKey(g.id, m.id)
          const sel = cur?.provider === g.id && cur?.model === m.id
          const pend = st.pending?.provider === g.id && st.pending?.model === m.id
          const fav = favSet.has(key)
          const hand = (acpMap.get(g.id)?.extraModels ?? []).includes(m.id)
          return h('div', { key, className: `acp-mp-rw${fav ? ' fav' : ''}`, style: { '--acp-pc': g.color } },
            h('button', {
              type: 'button', role: 'menuitemradio', 'aria-checked': sel, className: 'acp-mp-row', disabled: busy || adding,
              'data-hi': i === hiIdx ? '' : undefined, title: key,
              onMouseMove: i === hiIdx ? undefined : () => setHi(i), onClick: () => choose(g, m),
            },
            mpMark(g, m, 16),
            label(g, m, 'option', sel),
            hand ? h('span', { className: 'acp-mp-tag hand', title: '在模型选择器里手动添加的模型 ID；CLI 自己的列表里没有' }, '手动添加') : null,
            h('span', { className: 'acp-mp-meta' }, ...mpTags(m, resolveText).map((t, k) => h('span', { key: `t${k}`, className: `acp-mp-tag${t.free ? ' free' : ''}` }, t.text))),
            h('span', { className: 'acp-mp-ck' }, pend ? h('span', { className: 'acp-mp-spin' }) : sel ? mpCheck() : null)),
            h('button', {
              type: 'button', className: 'acp-mp-star', tabIndex: -1, 'aria-pressed': fav,
              'aria-label': fav ? '取消收藏' : '收藏', title: fav ? '取消收藏（⌘D）' : '收藏（⌘D）',
              onMouseDown: (e) => e.preventDefault?.(), onClick: () => toggleFav(key),
            }, mpStar(fav)))
        })))

      const typedUI = !typed ? null : typed.kind === 'add'
        ? h('button', {
          key: 'typed', type: 'button', className: 'acp-mp-row acp-mp-add', disabled: adding || busy,
          'data-hi': flat.length === 0 ? '' : undefined, style: { '--acp-pc': pickColorOf(typed.provider) },
          onClick: () => addAndUse(typed.provider, typed.model),
        },
        h('span', { className: 'acp-mp-plus' }, '+'),
        h('span', { className: 'acp-mp-nm' }, `添加并使用 ${typed.provider}/${typed.model}`),
        h('span', { className: 'acp-mp-sub' }, '加进这个 ACP 渠道的模型列表，可在 ACP 控制台移除'),
        adding ? h('span', { className: 'acp-mp-spin' }) : null)
        : !flat.length ? h('div', { key: 'typed', className: 'acp-mp-hint', role: 'status' }, typed.text) : null

      const effortChoices = reasoning === undefined ? [] : [
        ...(reasoning.defaultEffort === undefined ? [{ id: undefined, name: '默认' }] : []),
        ...reasoning.efforts.map((x) => ({ id: x.id, name: x.name })),
      ]
      const options = typeof renderSlot === 'function' ? renderSlot('conversation.input.model.options', {
        locked: !!locked || busy, dismiss: () => close(), reportFailure: (msg) => setErr(String(msg ?? '')),
      }) : null
      const emptyText = view === 'fav' && !query ? '还没有收藏的模型：鼠标移到模型上点星标'
        : st.status === 'loading' && !groups.length ? '读取中…' : groups.length ? '没有匹配的模型' : '暂无可用模型'
      const narrow = !!pos && pos.width < 440

      const panel = open && pos ? h('div', {
        ref: panelRef, className: `acp-mp-pop${narrow ? ' narrow' : ''}`, 'data-acp-mp': '', role: 'dialog', 'aria-label': '选择模型', onKeyDown: onKey,
        style: { left: pos.left, width: pos.width, maxHeight: pos.maxHeight, height: pos.maxHeight, ...(pos.top !== undefined ? { top: pos.top } : { bottom: pos.bottom }) },
      },
      h('style', null, MP_CSS),
      h('div', { className: 'acp-mp-sr' },
        h('svg', { viewBox: '0 0 24 24', width: 16, height: 16, fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' }, h('circle', { cx: 11, cy: 11, r: 6.5 }), h('path', { d: 'M16 16l4 4' })),
        h('input', { ref: searchRef, type: 'text', role: 'searchbox', placeholder: '筛选模型，或输入 渠道/模型 ID…', value: q, onChange: (e) => { setQ(e.target.value); setHi(0) } })),
      err ? h('div', { className: 'acp-mp-err', role: 'alert' }, h('span', null, err)) : null,
      st.error && !err ? h('div', { className: 'acp-mp-err' }, h('span', null, st.error), h('button', { type: 'button', onClick: () => load() }, '重试')) : null,
      ...(st.failures ?? []).map((f) => h('div', { key: `f${f.id}`, className: 'acp-mp-err' }, h('span', null, `${f.name}: ${f.message}`), h('button', { type: 'button', onClick: () => load() }, '重试'))),
      h('div', { className: 'acp-mp-body' },
        h('div', { className: 'acp-mp-rail', role: 'tablist', 'aria-label': '渠道' },
          h('button', { type: 'button', role: 'tab', 'aria-selected': view === 'all', className: `acp-mp-rb${view === 'all' ? ' on' : ''}`, title: '全部渠道', onClick: () => { setRail('all'); setHi(0) } }, mpGridIcon()),
          h('button', { type: 'button', role: 'tab', 'aria-selected': view === 'fav', className: `acp-mp-rb${view === 'fav' ? ' on' : ''}`, style: { '--acp-pc': '#f59e0b', color: favs.length ? '#f59e0b' : undefined }, title: '收藏的模型', onClick: () => { setRail('fav'); setHi(0) } }, mpStar(favs.length > 0, 18)),
          h('div', { className: 'acp-mp-sep' }),
          ...groups.map((g) => h('button', {
            key: g.id, type: 'button', role: 'tab', 'aria-selected': view === g.id, className: `acp-mp-rb${view === g.id ? ' on' : ''}`,
            style: { '--acp-pc': g.color }, title: `${g.acp ? 'ACP · ' : ''}${g.label} · ${g.models.length}`, onClick: () => { setRail(g.id); setHi(0) },
          }, g.vendor ? h(VendorIcon, { name: g.vendor, size: 20 }) : h('span', { className: 'acp-mp-av' }, mpInitial(g))))),
        h('div', { ref: listRef, className: 'acp-mp-list', role: 'menu' },
          ...rows,
          typedUI,
          !flat.length && !typedUI ? h('div', { className: 'acp-mp-msg', role: 'status' }, emptyText) : null)),
      effortChoices.length || options ? h('div', { className: 'acp-mp-ft' },
        effortChoices.length ? h('div', { className: 'acp-mp-eff' }, h('span', null, '推理强度'),
          h('div', { className: 'acp-mp-seg', role: 'radiogroup', 'aria-label': '推理强度' },
            ...effortChoices.map((x) => h('button', { key: x.id ?? '_', type: 'button', role: 'radio', 'aria-checked': effEff === x.id, className: effEff === x.id ? 'on' : '', disabled: busy, onClick: () => chooseEffort(x.id) }, x.name)))) : null,
        options) : null) : null

      const curRate = curModel ? mpSplitRate(curModel.name).rate : undefined
      return h('div', { className: 'acp-mp', 'data-acp-mp': '' },
        h('style', null, MP_CSS),
        h('button', {
          ref: trigRef, type: 'button', className: 'acp-mp-trig', disabled: !!locked, 'aria-haspopup': 'menu', 'aria-expanded': open, 'aria-busy': busy,
          title: curModel ? `${curGroup.label} / ${mpSplitRate(curModel.name).name}${curRate !== undefined ? ` · ${curRate}x` : ''}${effortLabel ? ` · ${effortLabel}` : ''}` : '选择模型',
          style: curGroup ? { '--acp-pc': curGroup.color } : undefined,
          onClick: () => (open ? close() : show()),
          onKeyDown: (e) => { if (e.key === 'Escape' && open) { e.preventDefault(); close() } },
        },
        curGroup && curModel ? mpMark(curGroup, curModel, 14) : null,
        h('span', { className: 'acp-mp-tl' }, curModel ? label(curGroup, curModel, 'trigger', true) : trigText),
        effortLabel ? h('span', { className: 'acp-mp-te' }, effortLabel) : null,
        busy ? h('span', { className: 'acp-mp-spin' })
          : h('svg', { className: 'acp-mp-chev', viewBox: '0 0 24 24', width: 14, height: 14, fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' }, h('path', { d: 'M7 10l5 5 5-5' }))),
        panel ? (ReactDOM?.createPortal && typeof document !== 'undefined' ? ReactDOM.createPortal(panel, document.body) : panel) : null)
    }

    /** Shadow the composer model seat with RailPicker; returns its disposer (the shipped picker returns). */
    function installRailPicker(ctx) {
      if (typeof ctx.inject !== 'function') return () => {}
      let fork
      try {
        fork = ctx.inject(['slots', 'modelDirectories', 'sessions'], (scope) => {
          const models = scope.modelDirectories ?? scope.get?.('modelDirectories')
          if (!models || typeof models.directoryFor !== 'function') { console.warn('llm-acp: modelDirectories unavailable; keeping the built-in model picker'); return }
          const subagentOf = (sid) => { try { return scope.sessions?.subagentAddress?.(sid) } catch { return undefined } }
          try {
            scope.slots.inject('conversation.input.model', () => scope.slots.register({
              name: 'conversation.input.model',
              locale: NS,
              children: {
                'conversation.input.model.label': { kind: 'single', scope: 'session', inline: true },
                'conversation.input.model.options': { kind: 'list', scope: 'session' },
              },
              inject: (sessionId) => {
                const d = models.directoryFor(sessionId)
                const ok = subagentOf(sessionId) === undefined
                return {
                  available: ok,
                  directory: d.store,
                  load: () => { if (ok) d.load().catch(() => { /* surfaced on the store */ }) },
                  resolveText: (t) => { try { return ctx.locale.resolveText(t) } catch { return typeof t === 'string' ? t : '' } },
                  select: (s) => (ok ? d.select(s) : Promise.resolve(undefined)),
                }
              },
            }, RailPicker))
          } catch (e) { console.warn('llm-acp: rail model picker registration failed; the built-in picker stays', e) }
        })
      } catch (e) { console.warn('llm-acp: rail model picker unavailable', e); return () => {} }
      return () => { try { fork?.dispose?.() } catch { /* already gone */ } }
    }

    function InsightsPage() { return h(Console, { mode: 'page' }) }
    function PanelListIcon(props) {
      const size = typeof props?.size === 'number' ? props.size : 18
      return h(Icon, { width: size, height: size })
    }
    function AcpOverlay(props) {
      const sid = typeof props?.sessionId === 'string' ? props.sessionId : ''
      const open = useStore(modalStore)
      if (!sid || open !== sid) return null
      return h(AcpModal, { sessionId: sid })
    }
    function AcpModal({ sessionId }) {
      const close = () => { modalStore.set(''); consumeSlash(sessionId) }
      useEffect(() => {
        const onKey = (e) => { if (e.key === 'Escape') close() }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
      }, [sessionId])
      return h('div', { className: 'acp-modal', onClick: close },
        h('div', { className: 'acp-modal-box acp-sessionbox', role: 'dialog', 'aria-label': '/acp', onClick: (e) => e?.stopPropagation?.() },
          h('style', null, CSS),
          h('div', { className: 'acp-ct' },
            h('span', null, `/acp · ${sess(sessionId)}`),
            h('span', { className: 'sub' }, '本会话 ACP 用量 · 范围默认全部历史'),
            h('button', { type: 'button', className: 'acp-btn', onClick: close }, tr('关闭 Esc'))),
          h(Console, { mode: 'session', lockSession: sessionId }),
          h('div', { className: 'acp-tools', style: { marginTop: 10 } },
            h('button', { type: 'button', className: 'acp-btn primary', onClick: () => { openConsoleTab(); close() } }, '在右侧栏打开 ACP 控制台'),
            h('span', { className: 'acp-sp' }),
            h('span', { style: { color: 'var(--acp-muted)', fontSize: 11 } }, '提供方 / 模型开关仍是全局操作'))))
    }

    return {
      name: 'dsh-llm-acp-client',
      inject: ['slots', 'locale', 'sidebarRightTabs'],
      // Exposed for the render test only; the host never reads them.
      Console, seriesFor, recentModelDays, recentEstimatedDays, TrendChart, DailyTrendCard,
      flightKey, sessionRecords, summarizeSession, sessionModels, SessionStats,
      quantile, latencyView, cacheView, errorView, creditView, qualityView, timeoutView, throughputView, errorClass,
      LatencyCard, CacheCard, CreditCard, ThroughputCard, QualityStrip, HeatmapCard, ErrorCard, ErrorClassCard, QuotaCard, quotaView, TimeoutCell, Heatmap, PriceRankCard, priceRankView,
      weeklyReport, dayDrill, sessionDistView, SessionDistCard,
      InsightsPage, AcpOverlay, AcpModal, slashSource,
      VersionBadge, initVer, verStore, saveVer, quietFor, VER_KEY, LS_KEY,
      langStore, tr, trText, zhEn, EN, ENT,
      RailPicker, mpSplitRate, mpTags, mpParseTyped, mpOrder, favStore, toggleFav, FAV_KEY,
      LOBE_ICONS, mpModelVendor, mpProviderVendor, VendorIcon, mpCleanLabel,
      apply(ctx) {
        CTX = ctx
        ctx.effect(() => () => { if (CTX === ctx) CTX = null }, 'llm-acp: context handle')
        ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'llm-acp: locale')
        // UI language follows DSH's active locale; registrations also notify, so only real switches re-render.
        ctx.effect(() => {
          const loc = ctx.locale
          const sync = () => {
            let a = ''
            try { a = String(loc?.getLocale?.()?.active ?? '') } catch { /* no locale runtime */ }
            const next = a === '' || /^zh/i.test(a) ? 'zh' : 'en'
            if (langStore.get() !== next) langStore.set(next)
          }
          sync()
          let off
          try { off = loc?.subscribe?.(sync) } catch { /* no subscribe */ }
          return () => { try { off?.() } catch { /* already gone */ } }
        }, 'llm-acp: ui language')
        const slotInject = (name, meta, Component) => {
          try { return ctx.slots.inject(name, () => ctx.slots.register({ name, locale: NS, ...meta }, Component)) }
          catch (e) { console.warn(`llm-acp: slot ${name} unavailable`, e); return undefined }
        }
        // ① first-level sidebar page「ACP 洞察」(same pair dsh-llm-quick uses: main + sidebar.panellist)
        ctx.effect(() => gate((e) => e.page, () => [
          slotInject('main', { key: PAGE_KEY }, InsightsPage),
          slotInject('sidebar.panellist', { id: PAGE_KEY, order: 26, label: () => 'ACP 洞察' }, PanelListIcon),
        ]), 'llm-acp: insights page')
        // ② /acp: the modal lives in the input overlay; the command is an inputTriggers source.
        ctx.effect(() => gate((e) => e.slash, () => {
          const out = [slotInject('conversation.input.overlay', { id: 'llm-acp-modal', order: 21 }, AcpOverlay)]
          if (typeof ctx.inject === 'function') {
            const fork = ctx.inject(['inputTriggers'], (scope) => {
              const it = scope.get?.('inputTriggers') ?? scope.inputTriggers
              if (it && typeof it.registerSource === 'function') scope.effect(() => it.registerSource(slashSource()), 'llm-acp: /acp command')
            })
            out.push(() => { try { fork?.dispose?.() } catch {} })
          }
          out.push(() => { const open = modalStore.get(); if (open) { modalStore.set(''); consumeSlash(open) } })
          return out
        }), 'llm-acp: /acp')
        // ③ colour provider groups in the composer's model picker (all providers)
        ctx.effect(() => gate((e) => e.pickerColor, () => [installPickerTint()]), 'llm-acp: picker tint')
        // ④ provider-rail model picker in the composer model seat (shadows DSH's own while on)
        ctx.effect(() => gate((e) => e.railPicker, () => [installRailPicker(ctx)]), 'llm-acp: rail model picker')
        try {
          ctx.effect(() => ctx.sidebarRightTabs.register({
            id: TAB_ID,
            kind: KIND,
            title: () => (isEn() ? en.title : zh.title),
            guide: [{ id: 'open', order: 61, title: () => (isEn() ? en.title : zh.title), description: () => (isEn() ? en.description : zh.description), icon: Icon }],
          }), 'llm-acp: tab type')
        } catch (e) { console.warn('llm-acp: tab type unavailable', e) }
        try {
          ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register({
            name: 'sidebar.right.pane.tab', key: TAB_ID, locale: NS,
          }, Console)), 'llm-acp: tab body')
          ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab.title', () => ctx.slots.register({
            name: 'sidebar.right.pane.tab.title', key: TAB_ID, locale: NS,
          }, Title)), 'llm-acp: tab title')
        } catch (e) { console.warn('llm-acp: tab body unavailable', e) }
      },
    }
  },
})
