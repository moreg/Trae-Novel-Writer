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
                // ignore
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
                // ignore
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

        // 5. Active Chapter Details & Characters
        let activeChapterItem: ProgressTreeItem | undefined;
        const contextPath = path.join(this.workspaceRoot, '.novel', 'active_context.json');
        if (fs.existsSync(contextPath)) {
            try {
                const contextJson = JSON.parse(fs.readFileSync(contextPath, 'utf-8'));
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
                            } catch (e) {}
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

            } catch (e) {
                // ignore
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
                    // ignore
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
