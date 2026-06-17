import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';
import { countWords } from './wordCount';

export class ProgressTreeItem extends vscode.TreeItem {
    constructor(
        label: string,
        description: string,
        iconId: string,
        collapsibleState: vscode.TreeItemCollapsibleState = vscode.TreeItemCollapsibleState.None,
        public readonly children?: ProgressTreeItem[]
    ) {
        super(label, collapsibleState);
        this.description = description;
        this.iconPath = new vscode.ThemeIcon(iconId);
    }
}

export class ProgressTreeProvider implements vscode.TreeDataProvider<ProgressTreeItem> {
    private _onDidChangeTreeData: vscode.EventEmitter<ProgressTreeItem | undefined | null | void> = new vscode.EventEmitter<ProgressTreeItem | undefined | null | void>();
    readonly onDidChangeTreeData: vscode.Event<ProgressTreeItem | undefined | null | void> = this._onDidChangeTreeData.event;

    constructor(private workspaceRoot: string) {}

    refresh(): void {
        this._onDidChangeTreeData.fire();
    }

    getTreeItem(element: ProgressTreeItem): vscode.TreeItem {
        return element;
    }

    async getChildren(element?: ProgressTreeItem): Promise<ProgressTreeItem[]> {
        if (!this.workspaceRoot) {
            return [];
        }

        if (element) {
            return element.children || [];
        }

        // 1. Read targets from .novel/config.json
        let dailyTarget = 3000;
        let totalTarget = 300000;
        const configPath = path.join(this.workspaceRoot, '.novel', 'config.json');
        if (fs.existsSync(configPath)) {
            try {
                const config = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
                if (config.dailyTargetWords) dailyTarget = config.dailyTargetWords;
                if (config.totalTargetWords) totalTarget = config.totalTargetWords;
            } catch (e) {
                console.error(`Failed to parse config at ${configPath}:`, e);
            }
        }

        // 2. Get today's progress from .novel/history.json
        let todayWords = 0;
        const todayStr = new Date().toISOString().split('T')[0];
        const historyPath = path.join(this.workspaceRoot, '.novel', 'history.json');
        if (fs.existsSync(historyPath)) {
            try {
                const history = JSON.parse(fs.readFileSync(historyPath, 'utf-8'));
                if (history[todayStr]) todayWords = history[todayStr];
            } catch (e) {
                console.error(`Failed to parse history at ${historyPath}:`, e);
            }
        }

        // 3. Calculate total words by scanning all chapters
        let totalWords = 0;
        const chaptersDir = path.join(this.workspaceRoot, '章节目录');
        if (fs.existsSync(chaptersDir)) {
            totalWords = this.sumWordsInDir(chaptersDir);
        }

        // 4. Generate progress bars
        const todayPercentage = Math.min(100, Math.round((todayWords / dailyTarget) * 100));
        const totalPercentage = Math.min(100, Math.round((totalWords / totalTarget) * 100));

        const todayProgressBar = this.makeProgressBar(todayPercentage);
        const totalProgressBar = this.makeProgressBar(totalPercentage);

        // 5. Active Chapter Details, Characters & Next Chapter outline
        let activeChapterItem: ProgressTreeItem | undefined;
        let nextChapterItem: ProgressTreeItem | undefined;
        const contextPath = path.join(this.workspaceRoot, '.novel', 'active_context.json');
        if (fs.existsSync(contextPath)) {
            try {
                const contextJson = JSON.parse(fs.readFileSync(contextPath, 'utf-8'));
                const activeFsPath = contextJson.fsPath;
                const activeText = contextJson.text || '';
                const activeCount = countWords(activeText);
                
                const frontmatter = parseFrontmatter(activeText);
                const charactersList: string[] = frontmatter && frontmatter.characters ? frontmatter.characters : [];

                const charItems: ProgressTreeItem[] = [];
                if (charactersList.length > 0) {
                    for (const charName of charactersList) {
                        const charCardPath = path.join(this.workspaceRoot, '设定集/角色卡', `${charName}.md`);
                        let role = '角色';
                        let abilities = '无';
                        if (fs.existsSync(charCardPath)) {
                            try {
                                const charContent = fs.readFileSync(charCardPath, 'utf-8');
                                const charFM = parseFrontmatter(charContent);
                                if (charFM) {
                                    if (charFM.role) role = charFM.role;
                                    if (charFM.abilities) {
                                        abilities = Array.isArray(charFM.abilities) ? charFM.abilities.join(', ') : charFM.abilities;
                                    }
                                }
                            } catch (e) {
                                console.error(`Failed to parse character card at ${charCardPath}:`, e);
                            }
                        }
                        charItems.push(new ProgressTreeItem(
                            `👤 ${charName}`,
                            `${role} | 技能: ${abilities}`,
                            "person",
                            vscode.TreeItemCollapsibleState.None
                        ));
                    }
                } else {
                    charItems.push(new ProgressTreeItem(
                        "无登场人物",
                        "在章节 frontmatter 中配置 characters 字段",
                        "info",
                        vscode.TreeItemCollapsibleState.None
                    ));
                }

                const charactersGroupNode = new ProgressTreeItem(
                    "本章登场人物",
                    `共 ${charactersList.length} 人`,
                    "organization",
                    vscode.TreeItemCollapsibleState.Expanded,
                    charItems
                );

                activeChapterItem = new ProgressTreeItem(
                    `当前章节: ${contextJson.fileName}`,
                    `${activeCount} 字`,
                    "edit",
                    vscode.TreeItemCollapsibleState.Expanded,
                    [charactersGroupNode]
                );

                // --- NEXT CHAPTER PREVIEW LOGIC ---
                if (activeFsPath) {
                    const parentDir = path.dirname(activeFsPath);
                    if (fs.existsSync(parentDir)) {
                        const siblingFiles = fs.readdirSync(parentDir)
                            .filter(f => f.endsWith('.md') && !f.startsWith('.'))
                            .sort((a, b) => a.localeCompare(b));
                        
                        const activeBaseName = path.basename(activeFsPath);
                        const activeIndex = siblingFiles.indexOf(activeBaseName);
                        
                        if (activeIndex !== -1 && activeIndex + 1 < siblingFiles.length) {
                            const nextFileName = siblingFiles[activeIndex + 1];
                            const nextFilePath = path.join(parentDir, nextFileName);
                            
                            let nextTitle = nextFileName;
                            let nextOutline = '未设置大纲';
                            
                            if (fs.existsSync(nextFilePath)) {
                                try {
                                    const nextContent = fs.readFileSync(nextFilePath, 'utf-8');
                                    const nextFM = parseFrontmatter(nextContent);
                                    if (nextFM) {
                                        if (nextFM.chapter_title) {
                                            nextTitle = nextFM.chapter_title;
                                        } else if (nextFM.title) {
                                            nextTitle = nextFM.title;
                                        }
                                        
                                        const outlineText = nextFM.outline || nextFM.summary || nextFM.chapter_outline || nextFM.description;
                                        if (outlineText) {
                                            nextOutline = Array.isArray(outlineText) ? outlineText.join(', ') : outlineText;
                                        }
                                    }
                                } catch (e) {
                                    console.error(`Failed to parse next chapter frontmatter at ${nextFilePath}:`, e);
                                }
                            }
                            
                            const outlineNode = new ProgressTreeItem(
                                "细纲",
                                nextOutline,
                                "list-ordered",
                                vscode.TreeItemCollapsibleState.None
                            );
                            
                            nextChapterItem = new ProgressTreeItem(
                                `⏭️ 下一章: ${nextFileName}`,
                                nextTitle === nextFileName ? '下一章预告' : nextTitle,
                                "arrow-right",
                                vscode.TreeItemCollapsibleState.Expanded,
                                [outlineNode]
                            );
                        }
                    }
                }

            } catch (e) {
                console.error(`Failed to parse active context at ${contextPath}:`, e);
            }
        }

        const topItems = [
            new ProgressTreeItem("今日字数", `${todayWords} / ${dailyTarget} 字`, "calendar", vscode.TreeItemCollapsibleState.None),
            new ProgressTreeItem("今日进度", `${todayProgressBar} ${todayPercentage}%`, "graph-line", vscode.TreeItemCollapsibleState.None),
            new ProgressTreeItem("全书总字数", `${totalWords} / ${totalTarget} 字`, "book", vscode.TreeItemCollapsibleState.None),
            new ProgressTreeItem("全书进度", `${totalProgressBar} ${totalPercentage}%`, "activity", vscode.TreeItemCollapsibleState.None)
        ];

        if (activeChapterItem) {
            topItems.push(activeChapterItem);
        }
        if (nextChapterItem) {
            topItems.push(nextChapterItem);
        }

        // 6. Foreshadowing tracker
        const foreshadowingPath = path.join(this.workspaceRoot, '设定集', '伏笔记录.md');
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
                    "verified",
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
                console.error(`Failed to parse foreshadowing file at ${foreshadowingPath}:`, e);
            }
        }

        return topItems;
    }

    private sumWordsInDir(dir: string): number {
        let count = 0;
        const files = fs.readdirSync(dir);
        for (const file of files) {
            if (file.startsWith('.')) continue;
            const fullPath = path.join(dir, file);
            const stat = fs.statSync(fullPath);
            if (stat.isDirectory()) {
                count += this.sumWordsInDir(fullPath);
            } else if (file.endsWith('.md')) {
                try {
                    const content = fs.readFileSync(fullPath, 'utf-8');
                    count += countWords(content);
                } catch (e) {
                    console.error(`Failed to read file ${fullPath} for word count:`, e);
                }
            }
        }
        return count;
    }

    private makeProgressBar(percentage: number): string {
        const barLength = 10;
        const filledLength = Math.round((percentage / 100) * barLength);
        const unfilledLength = barLength - filledLength;
        return '[' + '█'.repeat(filledLength) + '░'.repeat(unfilledLength) + ']';
    }
}

function parseFrontmatter(text: string): any {
    if (!text.startsWith('---')) return null;
    const nextDash = text.indexOf('---', 3);
    if (nextDash === -1) return null;
    const yamlText = text.substring(3, nextDash);
    const result: any = {};
    const lines = yamlText.split(/\r?\n/);
    let currentKey = '';
    for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#')) continue;
        
        if (trimmed.startsWith('-') && currentKey) {
            const val = trimmed.substring(1).trim();
            if (!result[currentKey]) result[currentKey] = [];
            if (Array.isArray(result[currentKey])) {
                result[currentKey].push(val);
            }
            continue;
        }
        
        const colonIndex = trimmed.indexOf(':');
        if (colonIndex !== -1) {
            const key = trimmed.substring(0, colonIndex).trim();
            const value = trimmed.substring(colonIndex + 1).trim();
            currentKey = key;
            if (value.startsWith('[') && value.endsWith(']')) {
                result[key] = value.substring(1, value.length - 1).split(',').map(s => s.trim().replace(/^['"]|['"]$/g, ''));
            } else if (value) {
                result[key] = value.replace(/^['"]|['"]$/g, '');
            } else {
                result[key] = null;
            }
        }
    }
    return result;
}

export interface ForeshadowingItem {
    name: string;
    status: string;
    planned_chapter: string;
    description: string;
}

export function parseForeshadowing(text: string): ForeshadowingItem[] {
    const trimmedText = text.trimStart();
    if (!trimmedText.startsWith('---')) return [];
    const nextDash = trimmedText.indexOf('---', 3);
    if (nextDash === -1) return [];
    const yamlText = trimmedText.substring(3, nextDash);
    const lines = yamlText.split(/\r?\n/);
    
    const items: ForeshadowingItem[] = [];
    let currentItem: Partial<ForeshadowingItem> | null = null;
    let inForeshadowing = false;
    
    for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#')) continue;
        
        // Check if it is a top-level key (does not start with space/tab and has colon)
        const hasColon = trimmed.indexOf(':') !== -1;
        const isIndent = line.startsWith(' ') || line.startsWith('\t');
        if (hasColon && !isIndent && !trimmed.startsWith('-')) {
            const key = trimmed.substring(0, trimmed.indexOf(':')).trim();
            inForeshadowing = (key === 'foreshadowing');
            continue;
        }
        
        if (!inForeshadowing) continue;
        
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
