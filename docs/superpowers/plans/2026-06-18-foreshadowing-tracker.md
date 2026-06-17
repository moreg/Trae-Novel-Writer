# Foreshadowing Tracker Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement a Foreshadowing Tracker in the sidebar to display unresolved plot hooks with planned chapters, and resolved hooks.

**Architecture:** Initialize a default `设定集/伏笔记录.md` file with YAML frontmatter list of hooks, write a custom YAML list parser in `ProgressTreeProvider`, and render them as expandable tree nodes under a `📌 伏笔追踪` root node. Update the file watcher to refresh the progress tree on change.

**Tech Stack:** TypeScript, VS Code API, Node FS

## Global Constraints
- Target workspace path: `e:/trea/谷歌写作插件`
- Clean TypeScript/VS Code API code
- Follow TDD by writing test assertions in `src/test/runTest.ts` and verify with `npm run test`.

---

### Task 1: Project Initializer Update

**Files:**
- Modify: `src/initializer.ts:43-102`

**Interfaces:**
- Produces: Default template `设定集/伏笔记录.md`

- [ ] **Step 1: Modify `src/initializer.ts` to create the default foreshadowing record file**

Add the file check and template creation logic:
```typescript
    // Create default foreshadowing record file
    const foreshadowingPath = path.join(workspaceRoot, '设定集', '伏笔记录.md');
    if (!await exists(foreshadowingPath)) {
        const defaultForeshadowing = `---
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
`;
        await fs.promises.writeFile(foreshadowingPath, defaultForeshadowing, 'utf-8');
    }
```

- [ ] **Step 2: Commit Task 1**
```bash
git add src/initializer.ts
git commit -m "feat: initialize default 设定集/伏笔记录.md file template"
```

---

### Task 2: Foreshadowing Parsing & Tree Sidebar Implementation

**Files:**
- Modify: `src/progressProvider.ts`

**Interfaces:**
- Consumes: `设定集/伏笔记录.md`
- Produces: `📌 伏笔追踪` tree nodes in `ProgressTreeProvider`

- [ ] **Step 1: Implement the Foreshadowing item interface and the parser inside `src/progressProvider.ts`**

At the bottom of `src/progressProvider.ts`, define:
```typescript
export interface ForeshadowingItem {
    name: string;
    status: string;
    planned_chapter: string;
    description: string;
}

export function parseForeshadowing(text: string): ForeshadowingItem[] {
    if (!text.startsWith('---')) return [];
    const nextDash = text.indexOf('---', 3);
    if (nextDash === -1) return [];
    const yamlText = text.substring(3, nextDash);
    const lines = yamlText.split(/\r?\n/);
    
    const items: ForeshadowingItem[] = [];
    let currentItem: Partial<ForeshadowingItem> | null = null;
    
    for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#')) continue;
        
        if (trimmed.startsWith('-')) {
            if (currentItem && currentItem.name) {
                items.push(currentItem as ForeshadowingItem);
            }
            currentItem = {};
            const content = trimmed.substring(1).trim();
            const colonIndex = content.indexOf(':');
            if (colonIndex !== -1) {
                const key = content.substring(0, colonIndex).trim();
                const value = content.substring(colonIndex + 1).trim();
                const cleanedValue = value.replace(/^['"]|['"]$/g, '');
                if (key === 'name') currentItem.name = cleanedValue;
                if (key === 'status') currentItem.status = cleanedValue;
                if (key === 'planned_chapter') currentItem.planned_chapter = cleanedValue;
                if (key === 'description') currentItem.description = cleanedValue;
            }
        } else if (currentItem) {
            const colonIndex = trimmed.indexOf(':');
            if (colonIndex !== -1) {
                const key = trimmed.substring(0, colonIndex).trim();
                const value = trimmed.substring(colonIndex + 1).trim();
                const cleanedValue = value.replace(/^['"]|['"]$/g, '');
                if (key === 'name') currentItem.name = cleanedValue;
                if (key === 'status') currentItem.status = cleanedValue;
                if (key === 'planned_chapter') currentItem.planned_chapter = cleanedValue;
                if (key === 'description') currentItem.description = cleanedValue;
            }
        }
    }
    
    if (currentItem && currentItem.name) {
        items.push(currentItem as ForeshadowingItem);
    }
    
    return items;
}
```

- [ ] **Step 2: Update `ProgressTreeProvider.getChildren` in `src/progressProvider.ts` to include the `📌 伏笔追踪` node**

Insert before `return topItems;`:
```typescript
        // 6. Foreshadowing tracker
        const foreshadowingPath = path.join(this.workspaceRoot, '设定集/伏笔记录.md');
        if (fs.existsSync(foreshadowingPath)) {
            try {
                const fsContent = fs.readFileSync(foreshadowingPath, 'utf-8');
                const items = parseForeshadowing(fsContent);
                
                const unresolvedItems: ProgressTreeItem[] = [];
                const resolvedItems: ProgressTreeItem[] = [];
                
                for (const item of items) {
                    const isResolved = item.status === '已回收' || item.status === 'resolved';
                    const nodeLabel = `${isResolved ? '✅' : '🔍'} ${item.name}`;
                    const nodeDesc = `(计划于 ${item.planned_chapter || '未定章节'} 回收)`;
                    const node = new ProgressTreeItem(
                        nodeLabel,
                        nodeDesc,
                        isResolved ? "check" : "bookmark",
                        vscode.TreeItemCollapsibleState.None
                    );
                    node.tooltip = `描述: ${item.description || '无'}\n状态: ${item.status || '未回收'}`;
                    
                    if (isResolved) {
                        resolvedItems.push(node);
                    } else {
                        unresolvedItems.push(node);
                    }
                }
                
                const unresolvedGroup = new ProgressTreeItem(
                    "未回收伏笔",
                    `共 ${unresolvedItems.length} 项`,
                    "question",
                    vscode.TreeItemCollapsibleState.Expanded,
                    unresolvedItems
                );
                
                const resolvedGroup = new ProgressTreeItem(
                    "已回收伏笔",
                    `共 ${resolvedItems.length} 项`,
                    "pass",
                    vscode.TreeItemCollapsibleState.Collapsed,
                    resolvedItems
                );
                
                const foreshadowingRoot = new ProgressTreeItem(
                    "📌 伏笔追踪",
                    `未回收: ${unresolvedItems.length} | 已回收: ${resolvedItems.length}`,
                    "pin",
                    vscode.TreeItemCollapsibleState.Expanded,
                    [unresolvedGroup, resolvedGroup]
                );
                
                topItems.push(foreshadowingRoot);
            } catch (e) {
                // ignore
            }
        }
```

- [ ] **Step 3: Commit Task 2**
```bash
git add src/progressProvider.ts
git commit -m "feat: add parseForeshadowing and render 📌 伏笔追踪 nodes in ProgressTreeProvider"
```

---

### Task 3: Extension Syncing Watcher Update

**Files:**
- Modify: `src/extension.ts:124-127`

**Interfaces:**
- Consumes: `ProgressTreeProvider`
- Produces: Auto-refreshed sidebar on editing the file

- [ ] **Step 1: Update the watcher in `src/extension.ts`**

Change:
```typescript
        watcher.onDidChange(() => { 
            novelTreeProvider.refresh(); 
            settingsTreeProvider.refresh(); 
        });
```
To:
```typescript
        watcher.onDidChange(() => { 
            novelTreeProvider.refresh(); 
            settingsTreeProvider.refresh(); 
            progressTreeProvider.refresh();
        });
```

- [ ] **Step 2: Commit Task 3**
```bash
git add src/extension.ts
git commit -m "feat: refresh progress provider on file edits watcher"
```

---

### Task 4: Test Suite Integration & Verification

**Files:**
- Modify: `src/test/runTest.ts`

**Interfaces:**
- Consumes: `ProgressTreeProvider`
- Produces: Test verification

- [ ] **Step 1: Add a test block inside `src/test/runTest.ts` right after sibling/next chapter tests**

In `src/test/runTest.ts`, before the comment `// Now start MCP Server Tests`, add assertions:
```typescript
                // Setup mock foreshadowing file
                fs.mkdirSync(path.join(tmpWorkspace, '设定集'), { recursive: true });
                fs.writeFileSync(path.join(tmpWorkspace, '设定集/伏笔记录.md'), `---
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
`, 'utf-8');

                // Re-get children to verify Foreshadowing tracker
                progressProvider.getChildren().then((newItems: any[]) => {
                    try {
                        assert.strictEqual(newItems.length, 7); // 4 progress items + 1 active chapter + 1 next chapter + 1 foreshadowing
                        
                        const fsRoot = newItems[6];
                        assert.strictEqual(fsRoot.label, "📌 伏笔追踪");
                        assert.strictEqual(fsRoot.description, "未回收: 1 | 已回收: 1");
                        assert.ok(fsRoot.children);
                        assert.strictEqual(fsRoot.children.length, 2);
                        
                        const unresolvedGroup = fsRoot.children[0];
                        assert.strictEqual(unresolvedGroup.label, "未回收伏笔");
                        assert.strictEqual(unresolvedGroup.description, "共 1 项");
                        assert.ok(unresolvedGroup.children);
                        assert.strictEqual(unresolvedGroup.children.length, 1);
                        
                        const unresolvedNode = unresolvedGroup.children[0];
                        assert.strictEqual(unresolvedNode.label, "🔍 溯源石的来历");
                        assert.strictEqual(unresolvedNode.description, "(计划于 03_晨曦.md 回收)");
                        
                        const resolvedGroup = fsRoot.children[1];
                        assert.strictEqual(resolvedGroup.label, "已回收伏笔");
                        assert.strictEqual(resolvedGroup.description, "共 1 项");
                        assert.ok(resolvedGroup.children);
                        assert.strictEqual(resolvedGroup.children.length, 1);
                        
                        const resolvedNode = resolvedGroup.children[0];
                        assert.strictEqual(resolvedNode.label, "✅ 神秘黑衣人的身份");
                        assert.strictEqual(resolvedNode.description, "(计划于 10_决战.md 回收)");

                        console.log("✓ Test 3.6: Foreshadowing Tracker in ProgressTreeProvider - PASSED");
                        
                        // Now start MCP Server Tests
                        runMcpServerTests();
                    } catch (err) {
                        console.error("✗ Test 3.6: Foreshadowing Tracker in ProgressTreeProvider - FAILED", err);
                        cleanupAndExit(1);
                    }
                }).catch((err: any) => {
                    console.error("✗ Test 3.6: Foreshadowing Tracker promise rejected", err);
                    cleanupAndExit(1);
                });
```
Wait! Make sure to adjust where `runMcpServerTests();` is called so that it is called after Test 3.6, not after Test 3.5. We should replace the call to `runMcpServerTests();` at the end of Test 3.5 with this new block.

- [ ] **Step 2: Run tests to verify everything passes**
Run: `npm run test`
Expected: All tests pass.

- [ ] **Step 3: Commit Task 4**
```bash
git add src/test/runTest.ts
git commit -m "test: add integration test verification for foreshadowing tracker"
```
