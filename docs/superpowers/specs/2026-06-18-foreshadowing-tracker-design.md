# 2026-06-18 伏笔追踪设计说明书 (Foreshadowing Tracker Design)

本设计说明书旨在为 Trae Novel Writer 插件设计并实现“伏笔追踪”功能，使用户能够在其小说项目中集中记录、追踪伏笔的引入、计划回收章节以及实际回收状态，并能在“写作数据”侧边栏面板中实时直观展示。

---

## 1. 核心数据模型

伏笔记录存储于本地 Markdown 文件 `设定集/伏笔记录.md` 中。元数据保存在该文件的 YAML frontmatter 部分。

### 伏笔数据格式规范
```yaml
---
foreshadowing:
  - name: 溯源石的来历
    status: 未回收
    planned_chapter: 03_晨曦.md
    description: 解释主角身上挂着的溯源石到底从何而来
  - name: 神秘黑衣人的身份
    status: 已回收
    planned_chapter: 10_决战.md
    description: 第一章救了主角的黑衣人真实身份是大师兄
---
# 伏笔记录

这里记录小说中的伏笔和回收计划。可以通过侧边栏的“📌 伏笔追踪”进行查看。
```

每一个伏笔项包含以下属性：
* `name`: 伏笔名称。
* `status`: 回收状态（支持 `未回收`/`unresolved` 与 `已回收`/`resolved`，默认 `未回收`）。
* `planned_chapter`: 计划于哪一章回收（通常为章节文件名或章节标题，如 `03_晨曦.md`）。
* `description`: 伏笔的具体描述/备注。

---

## 2. 系统设计与修改方案

### 1) 模板初始化
* **修改文件**：`src/initializer.ts`
* **功能**：在初始化小说项目时，检测若 `设定集/伏笔记录.md` 不存在，则自动创建该文件，并写入包含两个初始伏笔的默认模版（一正一反，如上面的示例）。

### 2) 伏笔数据解析
* **修改文件**：`src/progressProvider.ts`
* **方法**：实现 `parseForeshadowing(text: string): ForeshadowingItem[]` 函数，专门用于解析 `设定集/伏笔记录.md` 中的列表结构。
* 该解析器具有高容错性，按行检测 `- name: ` 并构建伏笔实体。

### 3) 侧边栏界面呈现
* **修改文件**：`src/progressProvider.ts` 中的 `ProgressTreeProvider`
* 在侧边栏“写作数据”面板的子树中，若 `设定集/伏笔记录.md` 存在：
  * 新增父级节点 `📌 伏笔追踪` (collapsible, 默认 Expanded)。
  * 挂载下级节点：
    * `未回收伏笔` (展开，显示数量，如 `共 1 项`):
      * 每一项的 Label: `🔍 溯源石的来历`
      * 每一项的 Description: `(计划于 03_晨曦.md 回收)`
      * Tooltip: `描述: 解释主角身上挂着的...`
      * 图标：使用内置的 ThemeIcon `"bookmark"` 或 `"pin"`
    * `已回收伏笔` (折叠，显示数量，如 `共 1 项`):
      * 每一项的 Label: `✅ 神秘黑衣人的身份`
      * 每一项的 Description: `(计划于 10_决战.md 回收)`
      * Tooltip: `描述: 第一章救了主角的...`
      * 图标：使用内置的 ThemeIcon `"check"`

### 4) 文件实时监控
* **修改文件**：`src/extension.ts`
* 将 `progressTreeProvider.refresh()` 加入到 `vscode.workspace.createFileSystemWatcher('**/*.md')` 的 `onDidChange` 监听器中。这样，一旦用户在编辑器里编辑并保存 `伏笔记录.md`，侧边栏树节点将立即重绘并刷新伏笔的回收状态。

---

## 3. 验证与测试方案

### 自动化测试
* **修改文件**：`src/test/runTest.ts`
* **用例**：
  * 在测试的临时工作区中，创建 `设定集/伏笔记录.md` 文件，写入含有已回收和未回收两个伏笔的数据。
  * 实例化 `ProgressTreeProvider` 并调用其 `getChildren` 方法。
  * 断言返回的子树中包含 `📌 伏笔追踪` 节点，并且下辖的 `未回收伏笔` 与 `已回收伏笔` 各有 1 个对应的子节点，且 Label/Description 与设定相符。

### 手动验证
* 启动插件，点击“初始化小说项目”命令。
* 观察 `设定集/伏笔记录.md` 是否生成。
* 打开 `写作数据` 侧边栏，查看是否能正确展示伏笔列表。
* 修改其中的 `status` 从 `未回收` 变为 `已回收`，保存文件，确认侧边栏即时更新。
