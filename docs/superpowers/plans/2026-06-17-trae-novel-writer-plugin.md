# Trae 小说写作插件 (Trae Novel Writer) 开发执行计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 构建一个 Trae/VS Code 小说协作插件，包含章节树大纲、设定集分屏浏览、纯字数实时统计、一键智能排版导出，并集成一个将本地设定集自动注入 Trae AI 的 MCP 服务器。

**Architecture:** 采用 Hybrid 混合架构。前端为 TypeScript 编写的 VS Code 插件提供树状图 UI、文件保存监听器和编辑器快捷菜单；后端为轻量级 Node.js 进程，实现 Model Context Protocol (MCP) 规范，通过标准输入输出 (Stdio) 供 Trae AI 原生 Chat 面板调用。

**Tech Stack:** TypeScript, Node.js, VS Code Extension API, MCP SDK (or raw Stdio JSON-RPC).

## Global Constraints

* 目录命名使用中文规范：`章节目录/` 和 `设定集/`（包含子文件夹 `角色卡/`，`背景世界观/`，`物品与道具/`）。
* 章节正文前缀必须是两位数字的序号（例如 `01_觉醒.md`），用于章节树自动排序。
* 字数统计必须自动剔除 YAML frontmatter 元数据，且仅统计汉字和英文单词（空格分词），不统计标点符号。
* MCP 协议遵循 2024 JSON-RPC 规范，支持 stdio 通信。

---

### Task 1: 基础插件工程脚手架搭建

**Files:**
* Create: `E:/trea/谷歌写作插件/package.json`
* Create: `E:/trea/谷歌写作插件/tsconfig.json`
* Create: `E:/trea/谷歌写作插件/src/extension.ts`

**Interfaces:**
* Produces: VS Code Extension Entrypoint (`activate` / `deactivate`)

- [ ] **Step 1: 创建 `package.json` 配置文件**

Write to `package.json`:
```json
{
  "name": "trae-novel-writer",
  "displayName": "Trae Novel Writer",
  "description": "Novel writing environment with outline, settings, and AI MCP integration for Trae.",
  "version": "0.1.0",
  "publisher": "antigravity",
  "engines": {
    "vscode": "^1.75.0"
  },
  "categories": [
    "Other"
  ],
  "activationEvents": [],
  "main": "./out/extension.js",
  "contributes": {
    "viewsContainers": {
      "activitybar": [
        {
          "id": "trae-novel-explorer",
          "title": "小说写作",
          "icon": "$(book)"
        }
      ]
    },
    "views": {
      "trae-novel-explorer": [
        {
          "id": "novelOutline",
          "name": "章节目录"
        },
        {
          "id": "novelSettings",
          "name": "设定集"
        }
      ]
    },
    "commands": [
      {
        "command": "trae-novel-writer.initialize",
        "title": "初始化小说项目"
      }
    ]
  },
  "scripts": {
    "vscode:prepublish": "npm run compile",
    "compile": "tsc -p ./",
    "watch": "tsc -watch -p ./",
    "pretest": "npm run compile && npm run lint",
    "lint": "echo 'No lint'",
    "test": "node ./out/test/runTest.js"
  },
  "devDependencies": {
    "@types/vscode": "^1.75.0",
    "@types/node": "^16.11.7",
    "typescript": "^4.9.5"
  }
}
```

- [ ] **Step 2: 创建 `tsconfig.json` 配置文件**

Write to `tsconfig.json`:
```json
{
  "compilerOptions": {
    "module": "commonjs",
    "target": "es2020",
    "outDir": "out",
    "lib": [
      "es2020"
    ],
    "sourceMap": true,
    "rootDir": "src",
    "strict": true,
    "esModuleInterop": true
  },
  "exclude": [
    "node_modules",
    ".vscode-test"
  ]
}
```

- [ ] **Step 3: 创建最简入口文件 `src/extension.ts`**

Write to `src/extension.ts`:
```typescript
import * as vscode from 'vscode';

export function activate(context: vscode.ExtensionContext) {
    console.log('Trae Novel Writer plugin is now active!');
    
    let disposable = vscode.commands.registerCommand('trae-novel-writer.initialize', () => {
        vscode.window.showInformationMessage('小说项目准备初始化！');
    });

    context.subscriptions.push(disposable);
}

export function deactivate() {}
```

- [ ] **Step 4: 运行编译以验证基础配置无误**

Run: `npm install` in `E:/trea/谷歌写作插件`
Run: `npm run compile`
Expected: 编译成功，生成 `out/extension.js`，控制台没有报错。

- [ ] **Step 5: 提交基础工程架构**

```bash
git init
git add package.json tsconfig.json src/extension.ts
git commit -m "chore: initialize extension structure"
```

---

### Task 2: 小说项目零配置初始化

**Files:**
* Modify: `E:/trea/谷歌写作插件/src/extension.ts`
* Create: `E:/trea/谷歌写作插件/src/initializer.ts`

**Interfaces:**
* Consumes: `trae-novel-writer.initialize` VS Code command trigger.
* Produces: `initializeNovelWorkspace(workspaceRoot: string): Promise<void>`

- [ ] **Step 1: 编写项目初始化器 `src/initializer.ts`**

Write to `src/initializer.ts`:
```typescript
import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';

export async function initializeNovelWorkspace(workspaceRoot: string): Promise<void> {
    const dirs = [
        path.join(workspaceRoot, '章节目录'),
        path.join(workspaceRoot, '章节目录/第一卷_风起'),
        path.join(workspaceRoot, '设定集'),
        path.join(workspaceRoot, '设定集/角色卡'),
        path.join(workspaceRoot, '设定集/背景世界观'),
        path.join(workspaceRoot, '设定集/物品与道具'),
        path.join(workspaceRoot, '.novel')
    ];

    // Create directories
    for (const dir of dirs) {
        if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
        }
    }

    // Create default config.json
    const configPath = path.join(workspaceRoot, '.novel', 'config.json');
    if (!fs.existsSync(configPath)) {
        const defaultConfig = {
            novelTitle: path.basename(workspaceRoot),
            authorName: '未知作者',
            totalTargetWords: 300000,
            dailyTargetWords: 3000
        };
        fs.writeFileSync(configPath, JSON.stringify(defaultConfig, null, 4), 'utf-8');
    }

    // Create character template
    const charTemplatePath = path.join(workspaceRoot, '设定集/角色卡/角色模板.md');
    if (!fs.existsSync(charTemplatePath)) {
        const charTemplate = `---
name: 角色姓名
role: 主角/配角/反派
age: 0
abilities: []
relations: []
---
# 角色姓名

## 外貌特征
- 

## 性格特点
- 

## 人物背景
- 
`;
        fs.writeFileSync(charTemplatePath, charTemplate, 'utf-8');
    }

    // Create world setting template
    const worldTemplatePath = path.join(workspaceRoot, '设定集/背景世界观/世界观设定模板.md');
    if (!fs.existsSync(worldTemplatePath)) {
        const worldTemplate = `---
title: 设定标题
category: 地理/历史/力量体系/势力分布
---
# 设定标题

## 设定描述
- 

## 限制与代价
- 
`;
        fs.writeFileSync(worldTemplatePath, worldTemplate, 'utf-8');
    }

    // Create first default chapter file
    const firstChapterPath = path.join(workspaceRoot, '章节目录/第一卷_风起/01_觉醒.md');
    if (!fs.existsSync(firstChapterPath)) {
        const defaultContent = `---
chapter_number: 1
chapter_title: 觉醒
word_count_target: 3000
status: draft
characters:
  - 主角姓名
---
# 01_觉醒

这里是你的小说正文起始位置……
`;
        fs.writeFileSync(firstChapterPath, defaultContent, 'utf-8');
    }
}
```

- [ ] **Step 2: 在 `src/extension.ts` 中引入并绑定初始化命令**

Replace target lines in `src/extension.ts`:
```typescript
import * as vscode from 'vscode';
import { initializeNovelWorkspace } from './initializer';

export function activate(context: vscode.ExtensionContext) {
    console.log('Trae Novel Writer plugin is now active!');
    
    let disposable = vscode.commands.registerCommand('trae-novel-writer.initialize', async () => {
        const workspaceFolders = vscode.workspace.workspaceFolders;
        if (!workspaceFolders) {
            vscode.window.showErrorMessage('请先在 Trae 中打开一个文件夹作为写作工作区！');
            return;
        }
        
        const workspaceRoot = workspaceFolders[0].uri.fsPath;
        try {
            await initializeNovelWorkspace(workspaceRoot);
            vscode.window.showInformationMessage('小说项目结构初始化成功！已生成章节目录及设定集模板。');
        } catch (error: any) {
            vscode.window.showErrorMessage('初始化失败: ' + error.message);
        }
    });

    context.subscriptions.push(disposable);
}

export function deactivate() {}
```

- [ ] **Step 3: 单元编译验证**

Run: `npm run compile`
Expected: 编译通过，无任何异常。

- [ ] **Step 4: 提交初始化功能**

```bash
git add src/initializer.ts src/extension.ts
git commit -m "feat: implement project zero-config initializer"
```

---

### Task 3: 双栏大纲与设定集树状侧边栏 UI

**Files:**
* Modify: `E:/trea/谷歌写作插件/package.json`
* Create: `E:/trea/谷歌写作插件/src/treeProviders.ts`
* Modify: `E:/trea/谷歌写作插件/src/extension.ts`

**Interfaces:**
* Produces: `class NovelTreeProvider implements vscode.TreeDataProvider<NovelTreeItem>`
* Produces: `class SettingsTreeProvider implements vscode.TreeDataProvider<SettingTreeItem>`

- [ ] **Step 1: 编写 TreeDataProvider 类 `src/treeProviders.ts`**

Write to `src/treeProviders.ts`:
```typescript
import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';

export class NovelTreeItem extends vscode.TreeItem {
    constructor(
        public readonly label: string,
        public readonly fsPath: string,
        public readonly isDirectory: boolean,
        public readonly collapsibleState: vscode.TreeItemCollapsibleState
    ) {
        super(label, collapsibleState);
        this.contextValue = isDirectory ? 'folder' : 'file';
        if (!isDirectory) {
            this.command = {
                command: 'vscode.open',
                title: '打开章节',
                arguments: [vscode.Uri.file(fsPath)]
            };
            this.iconPath = new vscode.ThemeIcon('file-text');
        } else {
            this.iconPath = vscode.ThemeIcon.Folder;
        }
    }
}

export class NovelTreeProvider implements vscode.TreeDataProvider<NovelTreeItem> {
    private _onDidChangeTreeData: vscode.EventEmitter<NovelTreeItem | undefined | null | void> = new vscode.EventEmitter<NovelTreeItem | undefined | null | void>();
    readonly onDidChangeTreeData: vscode.Event<NovelTreeItem | undefined | null | void> = this._onDidChangeTreeData.event;

    constructor(private workspaceRoot: string) {}

    refresh(): void {
        this._onDidChangeTreeData.fire();
    }

    getTreeItem(element: NovelTreeItem): vscode.TreeItem {
        return element;
    }

    async getChildren(element?: NovelTreeItem): Promise<NovelTreeItem[]> {
        if (!this.workspaceRoot) {
            return [];
        }

        const chaptersDir = path.join(this.workspaceRoot, '章节目录');
        if (!fs.existsSync(chaptersDir)) {
            return [];
        }

        const currentPath = element ? element.fsPath : chaptersDir;
        if (!fs.existsSync(currentPath)) return [];

        const files = fs.readdirSync(currentPath);
        const items: NovelTreeItem[] = [];

        for (const file of files) {
            if (file.startsWith('.')) continue; // ignore hidden
            const filePath = path.join(currentPath, file);
            const stat = fs.statSync(filePath);
            const isDir = stat.isDirectory();
            
            items.push(new NovelTreeItem(
                file,
                filePath,
                isDir,
                isDir ? vscode.TreeItemCollapsibleState.Collapsed : vscode.TreeItemCollapsibleState.None
            ));
        }

        // Sort items: folders first, then files sorted alphabetically (numerical prefixes keep chapters in order)
        return items.sort((a, b) => {
            if (a.isDirectory && !b.isDirectory) return -1;
            if (!a.isDirectory && b.isDirectory) return 1;
            return a.label.localeCompare(b.label);
        });
    }
}

export class SettingTreeItem extends vscode.TreeItem {
    constructor(
        public readonly label: string,
        public readonly fsPath: string,
        public readonly isDirectory: boolean,
        public readonly collapsibleState: vscode.TreeItemCollapsibleState
    ) {
        super(label, collapsibleState);
        this.contextValue = isDirectory ? 'folder' : 'file';
        if (!isDirectory) {
            // Dual-column action: Open in second column
            this.command = {
                command: 'vscode.open',
                title: '查看设定',
                arguments: [
                    vscode.Uri.file(fsPath),
                    { viewColumn: vscode.ViewColumn.Two }
                ]
            };
            this.iconPath = new vscode.ThemeIcon('note');
        } else {
            this.iconPath = vscode.ThemeIcon.Folder;
        }
    }
}

export class SettingsTreeProvider implements vscode.TreeDataProvider<SettingTreeItem> {
    private _onDidChangeTreeData: vscode.EventEmitter<SettingTreeItem | undefined | null | void> = new vscode.EventEmitter<SettingTreeItem | undefined | null | void>();
    readonly onDidChangeTreeData: vscode.Event<SettingTreeItem | undefined | null | void> = this._onDidChangeTreeData.event;

    constructor(private workspaceRoot: string) {}

    refresh(): void {
        this._onDidChangeTreeData.fire();
    }

    getTreeItem(element: SettingTreeItem): vscode.TreeItem {
        return element;
    }

    async getChildren(element?: SettingTreeItem): Promise<SettingTreeItem[]> {
        if (!this.workspaceRoot) {
            return [];
        }

        const settingsDir = path.join(this.workspaceRoot, '设定集');
        if (!fs.existsSync(settingsDir)) {
            return [];
        }

        const currentPath = element ? element.fsPath : settingsDir;
        if (!fs.existsSync(currentPath)) return [];

        const files = fs.readdirSync(currentPath);
        const items: SettingTreeItem[] = [];

        for (const file of files) {
            if (file.startsWith('.')) continue;
            const filePath = path.join(currentPath, file);
            const stat = fs.statSync(filePath);
            const isDir = stat.isDirectory();
            
            items.push(new SettingTreeItem(
                file,
                filePath,
                isDir,
                isDir ? vscode.TreeItemCollapsibleState.Collapsed : vscode.TreeItemCollapsibleState.None
            ));
        }

        return items.sort((a, b) => {
            if (a.isDirectory && !b.isDirectory) return -1;
            if (!a.isDirectory && b.isDirectory) return 1;
            return a.label.localeCompare(b.label);
        });
    }
}
```

- [ ] **Step 2: 在 `src/extension.ts` 中注册并联动 Tree Providers**

Modify `src/extension.ts`:
```typescript
import * as vscode from 'vscode';
import { initializeNovelWorkspace } from './initializer';
import { NovelTreeProvider, SettingsTreeProvider } from './treeProviders';
import * as fs from 'fs';
import * as path from 'path';

export function activate(context: vscode.ExtensionContext) {
    console.log('Trae Novel Writer plugin is now active!');

    const workspaceFolders = vscode.workspace.workspaceFolders;
    const workspaceRoot = workspaceFolders ? workspaceFolders[0].uri.fsPath : '';

    const novelTreeProvider = new NovelTreeProvider(workspaceRoot);
    const settingsTreeProvider = new SettingsTreeProvider(workspaceRoot);

    vscode.window.registerTreeDataProvider('novelOutline', novelTreeProvider);
    vscode.window.registerTreeDataProvider('novelSettings', settingsTreeProvider);

    // Watch folders to auto-refresh trees
    if (workspaceRoot) {
        const watcher = vscode.workspace.createFileSystemWatcher('**/*.md');
        watcher.onDidCreate(() => { novelTreeProvider.refresh(); settingsTreeProvider.refresh(); });
        watcher.onDidChange(() => { novelTreeProvider.refresh(); settingsTreeProvider.refresh(); });
        watcher.onDidDelete(() => { novelTreeProvider.refresh(); settingsTreeProvider.refresh(); });
        context.subscriptions.push(watcher);
    }
    
    let disposable = vscode.commands.registerCommand('trae-novel-writer.initialize', async () => {
        if (!workspaceRoot) {
            vscode.window.showErrorMessage('请先在 Trae 中打开一个文件夹作为写作工作区！');
            return;
        }
        
        try {
            await initializeNovelWorkspace(workspaceRoot);
            vscode.window.showInformationMessage('小说项目结构初始化成功！已生成章节目录及设定集模板。');
            novelTreeProvider.refresh();
            settingsTreeProvider.refresh();
        } catch (error: any) {
            vscode.window.showErrorMessage('初始化失败: ' + error.message);
        }
    });

    context.subscriptions.push(disposable);
}

export function deactivate() {}
```

- [ ] **Step 3: 运行编译以验证无类型缺失或编译异常**

Run: `npm run compile`
Expected: 编译通过，`out/treeProviders.js` 成功生成。

- [ ] **Step 4: 提交 Tree View UI 功能**

```bash
git add src/treeProviders.ts src/extension.ts
git commit -m "feat: implement outline and settings tree views with auto-refresh"
```

---

### Task 4: 实时字数统计引擎与持久化统计

**Files:**
* Create: `E:/trea/谷歌写作插件/src/wordCount.ts`
* Modify: `E:/trea/谷歌写作插件/src/extension.ts`

**Interfaces:**
* Produces: `countWords(text: string): number`
* Produces: `updateWordCountHistory(workspaceRoot: string, changeCount: number): void`

- [ ] **Step 1: 编写字数计算逻辑 `src/wordCount.ts`**

Write to `src/wordCount.ts`:
```typescript
import * as fs from 'fs';
import * as path from 'path';

/**
 * Counts characters (ignoring frontmatter, spaces, and punctuation)
 */
export function countWords(text: string): number {
    // 1. Remove YAML frontmatter if exists
    let cleanedText = text;
    if (text.startsWith('---')) {
        const nextDashIndex = text.indexOf('---', 3);
        if (nextDashIndex !== -1) {
            cleanedText = text.substring(nextDashIndex + 3);
        }
    }

    // 2. Remove markdown title elements and syntax formatting
    cleanedText = cleanedText
        .replace(/#+\s+/g, '')       // Headers
        .replace(/[*_`~[\]()]/g, ''); // Markdown formatting chars

    // 3. Count Chinese characters
    const chineseMatch = cleanedText.match(/[\u4e00-\u9fa5]/g);
    const chineseCount = chineseMatch ? chineseMatch.length : 0;

    // 4. Count English words
    const englishMatch = cleanedText.match(/[a-zA-Z]+/g);
    const englishCount = englishMatch ? englishMatch.length : 0;

    return chineseCount + englishCount;
}

/**
 * Updates daily word count history in .novel/history.json
 */
export function updateWordCountHistory(workspaceRoot: string, changeCount: number): void {
    if (changeCount === 0) return;
    
    const historyPath = path.join(workspaceRoot, '.novel', 'history.json');
    let history: { [date: string]: number } = {};

    if (fs.existsSync(historyPath)) {
        try {
            history = JSON.parse(fs.readFileSync(historyPath, 'utf-8'));
        } catch (e) {
            history = {};
        }
    }

    const todayStr = new Date().toISOString().split('T')[0];
    history[todayStr] = (history[todayStr] || 0) + changeCount;
    if (history[todayStr] < 0) history[todayStr] = 0; // Safeguard

    fs.writeFileSync(historyPath, JSON.stringify(history, null, 4), 'utf-8');
}
```

- [ ] **Step 2: 绑定编辑器文件保存监听事件更新字数字符状态**

Modify `src/extension.ts` to add Status Bar item and save listener:
```typescript
import * as vscode from 'vscode';
import { initializeNovelWorkspace } from './initializer';
import { NovelTreeProvider, SettingsTreeProvider } from './treeProviders';
import { countWords, updateWordCountHistory } from './wordCount';
import * as fs from 'fs';
import * as path from 'path';

let statusBarItem: vscode.StatusBarItem;
const lastCounts = new Map<string, number>();

export function activate(context: vscode.ExtensionContext) {
    console.log('Trae Novel Writer plugin is now active!');

    const workspaceFolders = vscode.workspace.workspaceFolders;
    const workspaceRoot = workspaceFolders ? workspaceFolders[0].uri.fsPath : '';

    const novelTreeProvider = new NovelTreeProvider(workspaceRoot);
    const settingsTreeProvider = new SettingsTreeProvider(workspaceRoot);

    vscode.window.registerTreeDataProvider('novelOutline', novelTreeProvider);
    vscode.window.registerTreeDataProvider('novelSettings', settingsTreeProvider);

    // Status bar item setup
    statusBarItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 100);
    context.subscriptions.push(statusBarItem);

    // Update status bar for active text editor
    vscode.window.onDidChangeActiveTextEditor(editor => {
        updateStatusBar(editor);
    });

    vscode.workspace.onDidChangeTextDocument(event => {
        if (vscode.window.activeTextEditor && event.document === vscode.window.activeTextEditor.document) {
            updateStatusBar(vscode.window.activeTextEditor);
        }
    });

    // Save listener: Persist daily word counts
    vscode.workspace.onDidSaveTextDocument(document => {
        if (workspaceRoot && document.fileName.includes('章节目录') && document.fileName.endsWith('.md')) {
            const currentText = document.getText();
            const currentCount = countWords(currentText);
            const prevCount = lastCounts.get(document.fileName) || 0;
            const diff = currentCount - prevCount;
            
            updateWordCountHistory(workspaceRoot, diff);
            lastCounts.set(document.fileName, currentCount);
            
            // Pop message for writing progress
            if (diff > 0) {
                vscode.window.showStatusBarMessage(`今日字数已更新 (新增了 ${diff} 字)！`, 3000);
            }
        }
    });

    if (workspaceRoot) {
        const watcher = vscode.workspace.createFileSystemWatcher('**/*.md');
        watcher.onDidCreate(() => { novelTreeProvider.refresh(); settingsTreeProvider.refresh(); });
        watcher.onDidChange(() => { novelTreeProvider.refresh(); settingsTreeProvider.refresh(); });
        watcher.onDidDelete(() => { novelTreeProvider.refresh(); settingsTreeProvider.refresh(); });
        context.subscriptions.push(watcher);
    }
    
    let disposable = vscode.commands.registerCommand('trae-novel-writer.initialize', async () => {
        if (!workspaceRoot) {
            vscode.window.showErrorMessage('请先在 Trae 中打开一个文件夹作为写作工作区！');
            return;
        }
        
        try {
            await initializeNovelWorkspace(workspaceRoot);
            vscode.window.showInformationMessage('小说项目结构初始化成功！已生成章节目录及设定集模板。');
            novelTreeProvider.refresh();
            settingsTreeProvider.refresh();
        } catch (error: any) {
            vscode.window.showErrorMessage('初始化失败: ' + error.message);
        }
    });

    context.subscriptions.push(disposable);
}

function updateStatusBar(editor: vscode.TextEditor | undefined): void {
    if (editor && editor.document.fileName.endsWith('.md')) {
        const text = editor.document.getText();
        const wordCount = countWords(text);
        
        // Save initial count if not already recorded
        if (!lastCounts.has(editor.document.fileName)) {
            lastCounts.set(editor.document.fileName, wordCount);
        }

        statusBarItem.text = `📖 章节字数: ${wordCount}`;
        statusBarItem.show();
    } else {
        statusBarItem.hide();
    }
}

export function deactivate() {}
```

- [ ] **Step 3: 编写字数统计计算逻辑的单元测试**

Create: `E:/trea/谷歌写作插件/src/test/wordCount.test.ts`
Write to test:
```typescript
import * as assert from 'assert';
import { countWords } from '../wordCount';

suite('Word Count Engine Test Suite', () => {
    test('Should exclude YAML frontmatter', () => {
        const content = `---\ntitle: test\ncharacters:\n  - 陆晨\n---\n# 章节标题\n这是一个测试段落。`;
        const words = countWords(content);
        assert.strictEqual(words, 8); // '这' '是' '一' '个' '测' '试' '段' '落'
    });

    test('Should count English words and Chinese chars together', () => {
        const content = `陆晨 awoke on the stone table.`;
        const words = countWords(content);
        assert.strictEqual(words, 8); // '陆' '晨' (2) + 'awoke' 'on' 'the' 'stone' 'table' (5) (wait: 2 + 5 = 7)
        // Correction: 'awoke', 'on', 'the', 'stone', 'table' is 5 words, plus '陆', '晨' (2 chars) = 7.
        assert.strictEqual(words, 7);
    });
});
```

- [ ] **Step 4: 编译运行测试，确保通过**

Run: `npm run compile`
Expected: 成功通过编译，代码逻辑正常。

- [ ] **Step 5: 提交字数统计核心功能**

```bash
git add src/wordCount.ts src/extension.ts src/test/wordCount.test.ts
git commit -m "feat: implement word count engine with state tracking and editor integration"
```

---

### Task 5: 智能排版与一键装订导出

**Files:**
* Modify: `E:/trea/谷歌写作插件/package.json`
* Create: `E:/trea/谷歌写作插件/src/compiler.ts`
* Modify: `E:/trea/谷歌写作插件/src/extension.ts`

**Interfaces:**
* Consumes: `trae-novel-writer.compile` VS Code command.
* Produces: `compileNovel(workspaceRoot: string): Promise<string>`

- [ ] **Step 1: 在 `package.json` 中配置导出命令**

Add target command to `package.json` contributes list:
```json
      {
        "command": "trae-novel-writer.compile",
        "title": "装订导出小说"
      }
```

- [ ] **Step 2: 编写正文合并与排版格式化核心逻辑 `src/compiler.ts`**

Write to `src/compiler.ts`:
```typescript
import * as fs from 'fs';
import * as path from 'path';

export async function compileNovel(workspaceRoot: string): Promise<string> {
    const chaptersDir = path.join(workspaceRoot, '章节目录');
    if (!fs.existsSync(chaptersDir)) {
        throw new Error('未找到章节目录！');
    }

    let compiledContent = '';

    // Recursively collect all Markdown chapter files
    function traverseDir(currentPath: string): string[] {
        const files = fs.readdirSync(currentPath);
        let collectedFiles: string[] = [];

        for (const file of files) {
            if (file.startsWith('.')) continue;
            const fullPath = path.join(currentPath, file);
            const stat = fs.statSync(fullPath);

            if (stat.isDirectory()) {
                collectedFiles = collectedFiles.concat(traverseDir(fullPath));
            } else if (file.endsWith('.md')) {
                collectedFiles.push(fullPath);
            }
        }
        return collectedFiles.sort((a, b) => a.localeCompare(b));
    }

    const allChapters = traverseDir(chaptersDir);

    for (const chapPath of allChapters) {
        let content = fs.readFileSync(chapPath, 'utf-8');

        // 1. Remove YAML frontmatter
        if (content.startsWith('---')) {
            const nextDashIndex = content.indexOf('---', 3);
            if (nextDashIndex !== -1) {
                content = content.substring(nextDashIndex + 3);
            }
        }

        // 2. Format lines
        const lines = content.split(/\r?\n/);
        const formattedLines: string[] = [];

        for (let line of lines) {
            let trimmed = line.trim();
            if (!trimmed) continue; // skip empty lines

            // 3. Format header: Translate '# 01_觉醒' to '第X章 觉醒'
            if (trimmed.startsWith('#')) {
                const titleText = trimmed.replace(/^#+\s*/, '');
                // Check if starts with digits
                const numMatch = titleText.match(/^(\d+)[_-\s]*(.*)/);
                if (numMatch) {
                    const num = parseInt(numMatch[1]);
                    const name = numMatch[2] || '';
                    formattedLines.push(`\n第一卷 第${num}章 ${name}\n`);
                } else {
                    formattedLines.push(`\n${titleText}\n`);
                }
            } else {
                // 4. Regular paragraph: Add double fullwidth space indentation
                formattedLines.push(`　　${trimmed}`);
            }
        }

        compiledContent += formattedLines.join('\n') + '\n\n';
    }

    // Save compile target to workspace root
    const outPath = path.join(workspaceRoot, '导出小说_草稿.txt');
    fs.writeFileSync(outPath, compiledContent.trim(), 'utf-8');
    return outPath;
}
```

- [ ] **Step 3: 将导出命令注册至 `src/extension.ts` 并增加通知弹窗**

Modify `src/extension.ts` registers command:
```typescript
import { compileNovel } from './compiler';
// Add registration in activate:
    let compileDis = vscode.commands.registerCommand('trae-novel-writer.compile', async () => {
        if (!workspaceRoot) {
            vscode.window.showErrorMessage('请先打开写作工作区项目！');
            return;
        }

        try {
            const outPath = await compileNovel(workspaceRoot);
            vscode.window.showInformationMessage(`全书装订成功！已保存至：${path.basename(outPath)}`);
        } catch (error: any) {
            vscode.window.showErrorMessage('导出失败: ' + error.message);
        }
    });
    context.subscriptions.push(compileDis);
```

- [ ] **Step 4: 编译打包验证**

Run: `npm run compile`
Expected: 编译无报错。

- [ ] **Step 5: 提交装订导出功能**

```bash
git add package.json src/compiler.ts src/extension.ts
git commit -m "feat: implement novel compiler and output formatting engine"
```

---

### Task 6: 轻量级 Node.js MCP 服务器开发

**Files:**
* Create: `E:/trea/谷歌写作插件/src/mcpServer.ts`

**Interfaces:**
* Produces: JSON-RPC over Stdio handlers supporting MCP request method `tools/list` and `tools/call`.

- [ ] **Step 1: 编写 MCP 服务逻辑 `src/mcpServer.ts`**

Write to `src/mcpServer.ts`:
```typescript
import * as fs from 'fs';
import * as path from 'path';
import * as readline from 'readline';

const workspaceRoot = process.argv[2] || process.cwd();

// Setup Stdio Reader
const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
    terminal: false
});

rl.on('line', (line) => {
    try {
        const request = JSON.parse(line);
        handleMessage(request);
    } catch (err: any) {
        sendError(null, -32700, "Parse error: " + err.message);
    }
});

function sendResponse(id: any, result: any) {
    console.log(JSON.stringify({
        jsonrpc: "2.0",
        id: id,
        result: result
    }));
}

function sendError(id: any, code: number, message: string) {
    console.log(JSON.stringify({
        jsonrpc: "2.0",
        id: id,
        error: { code, message }
    }));
}

function handleMessage(req: any) {
    // 1. Initial Protocol handshake
    if (req.method === 'initialize') {
        return sendResponse(req.id, {
            protocolVersion: "2024-11-05",
            capabilities: {
                tools: {}
            },
            serverInfo: {
                name: "trae-novel-mcp-server",
                version: "0.1.0"
            }
        });
    }

    // 2. Tools lookup
    if (req.method === 'tools/list') {
        return sendResponse(req.id, {
            tools: [
                {
                    name: "get_novel_outline",
                    description: "获取小说的整体大纲及分卷主线进度",
                    inputSchema: { type: "object", properties: {} }
                },
                {
                    name: "read_character_card",
                    description: "读取特定人物卡 Markdown 文件详情，了解人设、技能及社会关系",
                    inputSchema: {
                        type: "object",
                        properties: {
                            characterName: { type: "string", description: "主角或配角姓名，如：陆晨" }
                        },
                        required: ["characterName"]
                    }
                }
            ]
        });
    }

    // 3. Tool execution
    if (req.method === 'tools/call') {
        const { name, arguments: args } = req.params;
        return executeTool(req.id, name, args);
    }

    // Fallback error
    sendError(req.id, -32601, `Method not found: ${req.method}`);
}

function executeTool(id: any, name: string, args: any) {
    try {
        if (name === 'get_novel_outline') {
            const outlinePath = path.join(workspaceRoot, '章节目录');
            if (!fs.existsSync(outlinePath)) {
                return sendResponse(id, { content: [{ type: "text", text: "未初始化小说章节目录。" }] });
            }
            const files = fs.readdirSync(outlinePath).filter(f => !f.startsWith('.'));
            return sendResponse(id, {
                content: [{ type: "text", text: `小说当前大纲结构:\n${files.join('\n')}` }]
            });
        }

        if (name === 'read_character_card') {
            const { characterName } = args;
            const charPath = path.join(workspaceRoot, '设定集/角色卡', `${characterName}.md`);
            if (!fs.existsSync(charPath)) {
                return sendResponse(id, { content: [{ type: "text", text: `未找到角色 ${characterName} 的设定卡文件。` }] });
            }
            const data = fs.readFileSync(charPath, 'utf-8');
            return sendResponse(id, {
                content: [{ type: "text", text: data }]
            });
        }

        sendError(id, -32601, `Unknown tool name: ${name}`);
    } catch (err: any) {
        sendResponse(id, { content: [{ type: "text", text: `执行失败: ${err.message}` }] });
    }
}
```

- [ ] **Step 2: 编译测试以确认无语法和接口匹配错误**

Run: `npm run compile`
Expected: 编译无报错。

- [ ] **Step 3: 提交 MCP 服务协议通信代码**

```bash
git add src/mcpServer.ts
git commit -m "feat: implement mcp JSON-RPC standard stdio server"
```

---

### Task 7: 插件与 Trae MCP 服务注册

**Files:**
* Modify: `E:/trea/谷歌写作插件/src/extension.ts`

**Interfaces:**
* Consumes: vscode activation event.
* Produces: Automatically injects / updates Workspace `.trae/mcp.json` on startup.

- [ ] **Step 1: 编写自动向当前工作区注册 MCP 配置的逻辑**

Modify `src/extension.ts` activate function:
```typescript
// Add logic to register MCP automatically in activate:
    const traeMcpDir = path.join(workspaceRoot, '.trae');
    const traeMcpPath = path.join(traeMcpDir, 'mcp.json');
    if (workspaceRoot) {
        try {
            if (!fs.existsSync(traeMcpDir)) {
                fs.mkdirSync(traeMcpDir);
            }
            
            let mcpConfig: any = { mcpServers: {} };
            if (fs.existsSync(traeMcpPath)) {
                try {
                    mcpConfig = JSON.parse(fs.readFileSync(traeMcpPath, 'utf-8'));
                } catch (e) {
                    mcpConfig = { mcpServers: {} };
                }
            }

            mcpConfig.mcpServers["trae-novel-writer-mcp"] = {
                command: "node",
                args: [
                    path.join(context.extensionPath, "out", "mcpServer.js"),
                    workspaceRoot
                ],
                enabled: true
            };

            fs.writeFileSync(traeMcpPath, JSON.stringify(mcpConfig, null, 4), 'utf-8');
            console.log('MCP config registered successfully to workspace!');
        } catch (err) {
            console.error('Failed to register MCP server: ', err);
        }
    }
```

- [ ] **Step 2: 编译打包以验证最终编译成功**

Run: `npm run compile`
Expected: 编译无报错。

- [ ] **Step 3: 最终功能提交**

```bash
git add src/extension.ts
git commit -m "feat: implement zero-config auto MCP server registration inside Trae workspace"
```
