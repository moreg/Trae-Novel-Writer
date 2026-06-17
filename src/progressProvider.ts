import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';
import { countWords } from './wordCount';

export class ProgressTreeItem extends vscode.TreeItem {
    constructor(
        label: string,
        description: string,
        iconId: string
    ) {
        super(label, vscode.TreeItemCollapsibleState.None);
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

        return [
            new ProgressTreeItem("今日字数", `${todayWords} / ${dailyTarget} 字`, "calendar"),
            new ProgressTreeItem("今日进度", `${todayProgressBar} ${todayPercentage}%`, "graph-line"),
            new ProgressTreeItem("全书总字数", `${totalWords} / ${totalTarget} 字`, "book"),
            new ProgressTreeItem("全书进度", `${totalProgressBar} ${totalPercentage}%`, "activity")
        ];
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
