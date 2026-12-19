# 极简待办

一个基于 `Next.js 15 + React 19 + Tauri 2 + SQLite` 的本地优先桌面待办与轻量效率工作台，采用克制的极简石墨灰视觉设计，所有核心数据默认保存在本地 SQLite 中，不依赖远程数据库。

核心模块与特性：

- **待办管理**：按日期分组、行内子任务、往期未完成顺延、AI 文本提取待办、置顶与多标签管理
- **小组件工作台**：今日已赚、倒计时（含一键添加下一个法定节假日）、每日喝水打卡、时间进度，支持固定至右侧栏并拖拽排序
- **快捷指令**：自定义 `/命令` 模板，一键展开为多条流程化待办
- **全局番茄钟与提醒**：跨页面常驻计时、桌面原生通知与 Webhook 机器人推送
- **备忘录 & 剪切板历史**：支持 Markdown 预览/导出、置顶分类，桌面端自动监听系统剪切板
- **数据统计**：按维度查看待办趋势与完成情况
- **桌面原生体验**：系统托盘常驻、左右侧栏拖拽调宽、6 套桌面图标样式一键切换、深浅色主题
- **内置 MCP 服务端**：支持 Claude、Cursor 等 AI Agent 通过 Streamable HTTP 直接读写本地数据

---

## 功能概览

### 1. 待办管理

- 按日期分组管理任务，支持置顶待办与折叠分组
- 支持展开查看与编辑**行内子任务**，支持子任务拖拽及上下调整顺序
- 支持**往期未完成待办顺延**：支持一键全部顺延到今天，或展开勾选部分顺延
- 支持拖拽排序、跨日期分组移动、标签颜色、右键菜单快速编辑
- 支持按关键词、标签、日期、完成状态筛选，支持查看每日已完成记录
- 支持 **AI 提取待办**：粘贴会议纪要、聊天记录或零散文本，自动解析为可勾选的待办清单

### 2. 小组件与倒计时

- 内置 4 款可交互小组件，可在「小组件」页面配置并固定到首页右侧日历下方：
  - **今日已赚**：支持月薪 / 日薪 / 时薪配置、法定节假日自动识别、午休暂停、下班进度条与隐私打码开关
  - **倒计时**：支持指定日期、每周多选、每月某日周期，支持多种时间粒度显示，并支持**一键快捷添加下一个中国法定节假日**（兼容国务院放假安排与未来年份农历/节气自动推算）
  - **每日喝水打卡**：自定义目标杯数，跨天自动重置
  - **时间进度**：实时展示本年 / 本月 / 本周 / 今日时间进度
- 首页右侧栏中的小组件支持**直接拖拽调整顺序**

### 3. 快捷指令

- 支持定义类似 `/bb 3 月 20 日` 的命令模板
- 在输入框输入 `/` 自动弹出补全列表，回车展开为多条预设待办
- 适合版本发布、周会准备等固定流程性工作

### 4. 全局提醒

- 全局常驻提醒中心，切换任意页面仍可触发
- 支持应用内弹窗、桌面端系统原生通知（Tauri）以及机器人 Webhook 推送
- 支持自定义提醒时间、重复方式与提醒内容

### 5. 番茄钟

- 全局跨页面常驻运行，切换视图不中断计时
- 支持工作 / 短休息 / 长休息阶段切换，支持开始、暂停、继续、重置
- 支持自定义各阶段时长与长休息周期，自动记录专注会话历史

### 6. 备忘录

- 支持 Markdown 编辑与实时预览
- 支持置顶、分类管理、关键词搜索、自动保存
- 支持导出为本地 `.md` 文件

### 7. 剪切板历史

- 自动记录系统剪切板文本历史，支持搜索、一键回填复制、删除与清空
- 说明：自动监听系统剪切板仅在 Tauri 桌面端生效，普通浏览器环境不会主动读取系统剪切板

### 8. 数据统计

- 支持按天 / 周 / 月及完成状态查看任务趋势与分布统计

### 9. 界面定制与桌面体验

- 支持浅色 / 深色主题切换，左侧导航栏与右侧日历/小组件栏均支持**拖拽调整宽度**（双击分隔线恢复默认）
- 右侧日历集成农历、节气与法定节假日信息
- **桌面图标样式切换**：设置页内置 6 套圆角矩形桌面图标（石墨极简、瓷白纯净、苹果蓝、极光翡翠、琥珀暖阳、午夜紫），切换后实时同步应用侧边栏、浏览器图标及 Tauri 窗口 / 托盘 / macOS Dock 图标
- Tauri 桌面端支持系统托盘常驻，关闭窗口默认隐藏至托盘后台运行

---

## MCP 接入（AI Agent）

应用内置 MCP（Model Context Protocol）服务端，外部 AI Agent 可直接查询和操作本地数据：

- **传输协议**：Streamable HTTP，端点 `/api/mcp`
- **工具覆盖**：8 个领域共 **26 个工具**

| 领域 | 工具 |
|---|---|
| 待办（7） | `list_tasks`、`get_task`、`create_task`、`create_tasks`、`update_task`、`set_task_completed`、`delete_task` |
| 备忘录（5） | `list_memos`、`get_memo`、`create_memo`、`update_memo`、`delete_memo` |
| 倒计时（4） | `list_countdowns`、`create_countdown`、`update_countdown`、`delete_countdown` |
| 番茄钟（3） | `get_pomodoro_settings`、`update_pomodoro_settings`、`list_pomodoro_sessions` |
| 剪切板（3） | `search_clipboard`、`delete_clipboard_item`、`clear_clipboard` |
| 快捷指令（2） | `list_commands`、`run_command` |
| 统计（1） | `get_task_stats` |
| 应用设置（1） | `get_app_settings`（仅返回配置状态，永不暴露密钥） |

### 安全机制

- **`Origin` / `Host` 校验**：仅放行 `localhost` / `127.0.0.1` 来源，防止恶意网页通过 DNS 重绑定访问本机服务
- **审计日志**：所有工具调用（成功 / 失败）自动写入 `mcp_audit_logs` 表，记录工具名、参数摘要与耗时
- **敏感数据保护**：应用设置中的 `API Key` 永不通过 MCP 返回；`clear_clipboard` 等批量删除操作需显式确认参数

### 连接配置

支持 Streamable HTTP 的客户端（Claude Code、Cursor 等）：

```json
{
  "mcpServers": {
    "jijian-todo": {
      "url": "http://127.0.0.1:38749/api/mcp"
    }
  }
}
```

仅支持 stdio 的客户端（如部分版本的 Claude Desktop）可通过 `mcp-remote` 桥接：

```json
{
  "mcpServers": {
    "jijian-todo": {
      "command": "npx",
      "args": ["-y", "mcp-remote", "http://127.0.0.1:38749/api/mcp"]
    }
  }
}
```

> Web 开发模式下端口为 `3000`。设置页的「MCP 接入」面板会根据当前运行环境自动生成对应配置，可直接一键复制。

---

## 技术栈

- **前端框架**：Next.js 15、React 19、TypeScript、Tailwind CSS 4
- **图标与图表**：Lucide React、Recharts、React Markdown (`remark-gfm`)
- **日历与节假日**：`lunar-typescript`
- **本地存储**：SQLite (`sqlite` + `sqlite3`)
- **桌面端**：Tauri 2（系统托盘、原生通知、剪切板监听、动态图标切换）
- **MCP 服务端**：`mcp-handler` + `@modelcontextprotocol/server`

---

## 目录结构

```text
.
├── app/                      # Next.js App Router 页面与 API 路由
│   ├── widgets/              # 小组件画廊与倒计时管理页
│   ├── pomodoro/             # 番茄钟页
│   ├── memos/                # 备忘录页
│   ├── clipboard/            # 剪切板历史页
│   ├── stats/                # 数据统计页
│   ├── settings/             # 系统设置页（图标、AI、机器人、快捷指令、MCP）
│   └── api/                  # REST API 与 /api/mcp 端点
├── components/               # 页面外壳、侧边栏、待办、小组件、弹窗等组件
├── hooks/                    # 自定义 Hooks（侧栏调宽、小组件配置、应用图标等）
├── lib/                      # 数据库、领域逻辑、节假日/小组件计算引擎
│   ├── services/             # 领域服务层（REST API 与 MCP 工具共用）
│   └── mcp/                  # MCP 服务端组装、工具注册与审计日志
├── public/icons/             # 多套 SVG 应用图标资源
├── scripts/                  # 桌面端 standalone 构建辅助脚本
├── src-tauri/                # Tauri 2 Rust 桌面端代码与多样式图标资源
├── .github/workflows/        # GitHub Actions 桌面构建工作流
├── 启动.bat                  # Windows 便携包启动脚本
└── database.sqlite           # 本地开发数据库（自动生成，已在 .gitignore 中排除）
```

---

## 本地开发

### 环境要求

- `Node.js 20.17+` 与 `npm`
- 桌面端开发与打包额外需要：
  - `Rust stable` 工具链
  - 对应平台的 Tauri 构建依赖

### 启动 Web 开发模式

```bash
npm install
npm run dev
```

默认访问 `http://localhost:3000`。

### 启动 Tauri 桌面开发模式

```bash
npm run tauri:dev
```

开发模式下 Next.js 监听 `3000` 端口，Tauri 窗口直接加载本地开发服务。

---

## 桌面打包与分发

### 本地构建

1. 构建 Next.js standalone 服务端资源：

```bash
npm run build:desktop-web
```

2. 构建 Tauri 桌面可执行文件（`tauri build --no-bundle`）：

```bash
npm run tauri:build
```

- 桌面打包版运行时由 Tauri 拉起内置的 Next.js standalone `server.js`，默认监听本地 `127.0.0.1:38749`
- 构建产物位于 `src-tauri/target/release/`

### Windows 便携版说明

Windows 分发包为便携 zip，包含：

- `极简待办.exe`
- `server/`（Next.js standalone 目录）
- `启动.bat`

使用前需确认目标机器已安装 `Node.js 20.17+`，解压后双击 `启动.bat` 即可运行。

### macOS 分发说明

macOS 分发包为 `.dmg` 镜像（包含自包含的 `极简待办.app`，已将 Next.js standalone 服务端内嵌于 `Contents/Resources/server/`）：

- **Apple Silicon（M1/M2/M3/M4）**：`极简待办-macos-arm64.dmg`
- **Intel Mac**：`极简待办-macos-x64.dmg`

使用前需确认本机已安装 `Node.js 20.17+`，拖入「应用程序」即可运行（未签名包首次打开如遇系统拦截，可执行 `xattr -cr /Applications/极简待办.app`）。

### GitHub Actions 手动发布

仓库提供两套手动触发工作流：

- Windows：`.github/workflows/build-windows.yml`（**构建 Windows 桌面客户端**）
- macOS：`.github/workflows/build-macos.yml`（**构建 macOS 桌面客户端**，支持选择 `all` / `arm64` / `x64`）

发布步骤：

1. 本地打 Tag 并推送：
   ```bash
   git tag v1.0.0
   git push origin v1.0.0
   ```
2. 在 GitHub Actions 中选择对应平台的工作流 → 点击 **Run workflow** → 填入对应 Tag（如 `v1.0.0`）
3. 完成后将自动上传 Artifact 并附带 `.zip` / `.dmg` 到对应 Tag 的 Release

---

## 数据存储

- **开发环境**：默认使用项目根目录下的 `database.sqlite`，首次启动自动建表并执行增量迁移
- **桌面打包版**：由 Tauri 自动注入 `DATABASE_PATH`，存放在当前系统的应用数据目录（如 Windows 的 `AppData\Roaming\极简待办\`）

> `database.sqlite` 包含个人数据与 API 密钥，属于本地运行时文件，**请勿提交到版本库**（已在 `.gitignore` 中忽略）。

主要数据表：

- `tasks`（待办与子任务）
- `commands`（快捷指令）
- `settings`（AI 配置、桌面图标等应用设置）
- `bots`（Webhook 机器人配置）
- `countdowns`（倒计时）
- `widget_state`（小组件开关、排序与配置状态）
- `pomodoro_settings` / `pomodoro_sessions`（番茄钟配置与历史）
- `clipboard_history`（剪切板历史）
- `memos`（备忘录）
- `mcp_audit_logs`（MCP 工具调用审计日志）

---

## AI 配置说明

「AI 提取待办」能力依赖设置页中的模型配置，兼容标准 OpenAI `chat/completions` 接口：

- `API Base`
- `API Key`
- `Model`

---

## 常用命令

```bash
npm install               # 安装依赖
npm run dev               # 启动 Web 开发服务（端口 3000）
npm run build             # 构建 Next.js 生产版本
npm run build:desktop-web # 构建桌面端所需的 standalone 服务端资源
npm run tauri:dev         # 启动 Tauri 桌面开发环境
npm run tauri:build       # 构建 Tauri 可执行文件（--no-bundle）
npm run lint              # 代码检查
```

---

## 常见问题

### 1. AI 提取待办失败

优先检查设置页中：

- `API Key` 是否已填写且有效
- `API Base` 是否可访问且兼容 OpenAI `chat/completions`
- `Model` 名称是否正确

### 2. Windows 便携版无法启动

优先检查：

- 是否已安装 `Node.js 20.17+`
- zip 是否完整解压，且 `server/` 目录与 `极简待办.exe` 位于同一级
- 是否通过 `启动.bat` 启动

### 3. 剪切板历史没有自动记录

请确认当前运行在 Tauri 桌面端（而非普通浏览器页面），已授予系统剪切板读取权限，且复制的是文本内容。

### 4. AI Agent 连不上 MCP

优先检查：

- 应用是否正在运行（MCP 服务随应用进程运行）
- 端口是否匹配：桌面版为 `38749`，Web 开发模式为 `3000`
- 配置地址是否为 `http://127.0.0.1:<端口>/api/mcp`
- 仅支持 stdio 的客户端是否已使用 `mcp-remote` 桥接
- 请求未携带非 localhost 的非法 `Origin` 头

### 5. 本地开发中修改数据库结构后接口异常

请重启 `npm run dev` 并刷新页面，避免热更新保留旧的数据库连接状态。
