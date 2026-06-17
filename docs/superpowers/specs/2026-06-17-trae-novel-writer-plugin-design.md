# Trae 小说写作插件 (Trae Novel Writer) 设计说明书

本设计说明书旨在为 Trae 编程工具（基于 VS Code）设计一款打通“目录大纲 - 角色/背景设定 - AI 协同写作 - 数据统计与导出”全套写作工作流的混合架构插件。

---

## 1. 系统定位与核心价值

本插件不仅是一个文本编辑器辅助工具，更是通过 **MCP (Model Context Protocol)** 协议，将小说的设定集和正文上下文深度嵌入到 Trae 的 AI 引擎中，使 AI 成为真正“懂你小说人设和世界观”的智能协同创作者。

* **核心定位**：VS Code/Trae 插件 (UI 与工作流) + MCP 服务 (AI 设定库注入) 的混合架构。
* **数据格式**：完全基于**本地纯文本 Markdown 结构**，完美兼容 Git 版本控制。
* **主要目标用户**：网文创作者、小说作家、剧本策划，以及习惯使用 IDE 工具进行知识库整理的创作者。

---

## 2. 目录与文件系统设计 (Workspace Directory)

插件采用**用户直观型**目录设计，将章节与设定集直接以文件夹形式暴露在工作区中，方便用户用任何 Markdown 工具查阅或利用 Git 管理。

```
小说项目根目录/
├── 章节目录/              # 存放小说的卷册与章节正文
│   ├── 第一卷_风起/
│   │   ├── 01_觉醒.md     # 章节正文，首行支持 YAML frontmatter
│   │   └── 02_危机.md
│   └── 第二卷_破晓/
│       └── 03_晨曦.md
├── 设定集/               # 存放小说设定，直接作为 AI 检索的上下文源
│   ├── 角色卡/
│   │   ├── 陆晨.md        # 包含角色属性元数据（姓名、年龄、异能、性格）
│   │   └── 林薇.md
│   ├── 背景世界观/
│   │   └── 异能系统.md    # 描述力量体系、规则边界
│   └── 物品与道具/
│       └── 溯源石.md
└── .novel/              # 插件的本地配置与历史缓存（不对用户显示）
    ├── config.json      # 项目元数据（小说名、作者、总字数目标、每日目标）
    └── history.json     # 历史写作统计（按日期记录增量字数）
```

### 章节 frontmatter 元数据规范 (`01_觉醒.md` 示例)
```markdown
---
chapter_number: 1
chapter_title: 觉醒
word_count_target: 3000
status: draft
last_modified: 2026-06-17T22:00:00+08:00
characters:
  - 陆晨
  - 林薇
---
陆晨从冰冷的石台上醒来。四周一片漆黑……
```

---

## 3. UI 界面与交互设计 (UI & Layout)

基于 **双栏聚焦架构 (Option B)**，针对写作时的专注度与参考习惯设计：

### 1) 侧边栏活动面板 (Activity Bar Panel)
* **章节大纲树 (Chapter Tree View)**：
  * 展示分卷、章节、字数信息。
  * 支持**拖拽排序**和移动节点，自动更新物理磁盘上的文件名（如 `01_` 前缀）。
  * 快捷按钮：一键新建卷/新建章、章节导出。
* **设定集树 (Settings Tree View)**：
  * 分类列出“角色卡”、“背景世界观”和“物品道具”。
  * **联动编辑器**：双击设定文件，自动在**右侧编辑器分栏**中打开，实现左侧写文、右侧看设定。
* **写作数据面板 (Progress Panel)**：
  * 统计今日已写、全书总字数，提供直观的每日更新百分比进度条。

### 2) 编辑器右键与快捷交互 (Editor Context Actions)
* **Alt + Enter (原地快捷菜单)**：
  * 光标所在处直接输入写作诉求。
  * 提供 `续写情节`、`修辞润色`、`改变语气`、`角色对话润色` 快捷选项。
  * 以 Git Diff 的绿红对比色预览 AI 生成的文本，按下 `Tab` 键直接应用。

---

## 4. AI 与 MCP 服务架构 (AI & MCP Server)

插件在启动时自动拉起一个后台 Node.js 进程，作为 MCP 服务器运行，并向 Trae 的配置文件注册。

### 1) MCP 接口定义 (Tools)
* `read_character_card(characterName)`: 读取指定角色的 Markdown，解析 YAML 属性。
* `search_setting_bible(query)`: 在 `设定集/` 下检索匹配的主题与背景设定。
* `get_novel_outline()`: 返回全书大纲与当前主线进度。
* `get_current_context()`: 获取当前正在编辑的章节正文、光标位置及前后文。
* `validate_consistency(draftText)`: 让 AI 基于角色卡和背景设定，检测当前草稿是否存在逻辑和设定冲突。

### 2) AI 协同场景逻辑

```mermaid
graph TD
    User([作者]) -->|输入正文或 Chat 提问| Editor[编辑器/Trae 原生 Chat Panel]
    Editor -->|触发写作命令| Copilot[Trae Native AI Copilot]
    Copilot -->|自动查找上下文| MCP[插件 MCP Server]
    MCP -->|扫描/检索文件| FileSystem[(本地章节与设定集 Markdown)]
    FileSystem -->|返回设定元数据| MCP
    MCP -->|输入丰富的上下文| Copilot
    Copilot -->|生成符合设定的情节| Editor
```

---

## 5. 核心逻辑与开发工作流 (Workflows)

### 1) 字数实时计算逻辑
* **触发机制**：监听 `vscode.workspace.onDidChangeTextDocument` 事件，配合 debounce（300ms）以防频繁计算导致卡顿。
* **计算公式**：
  $$\text{纯字数} = \text{中文字符数} + \text{英文单词数（按空格分词）}$$
  过滤 Markdown 标记（`#`, `*`, `_`, `[ ]`）以及文件头部的 YAML frontmatter。
* **数据持久化**：每次保存文件时，计算与上一次保存的字数差值，累加进 `.novel/history.json` 当日的时间戳记录中。

### 2) 一键导出与打包排版 (Novel Compile)
1. 递归读取 `章节目录/` 下的所有卷册与章节文件。
2. 剥离 Markdown 前置 YAML 元数据。
3. 将 Markdown 一级标题（如 `# 01 觉醒`）转换为出版或网文标准的中文标题（如 `第一章 觉醒`）。
4. 过滤不必要的空行，段首强制添加两个全角空格缩进。
5. 打包生成单文件（Markdown/TXT/PDF/Docx）。

---

## 6. 验证与测试方案 (Verification Plan)

### 自动化测试
* 运行核心字数统计单元测试，验证 Markdown 过滤逻辑：
  `npm run test:wordcount`
* 运行 MCP Tool 响应测试，模拟 Trae 调用 Tool 过程：
  `npm run test:mcp`

### 手动验证
* 在测试工作区执行项目初始化，验证 `章节目录`、`设定集` 的目录与模板是否成功生成。
* 测试拖拽章节节点，验证侧边栏树形节点排序与磁盘文件名是否同步更新。
* 编写测试角色卡与设定集，在 Trae Chat 栏提问，验证 AI 是否能正确检索设定（即 MCP Tool 链条通畅）。
