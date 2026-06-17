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
