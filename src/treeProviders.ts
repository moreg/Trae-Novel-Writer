import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';
import { countWords } from './wordCount';

export class NovelTreeItem extends vscode.TreeItem {
    constructor(
        public readonly label: string,
        public readonly fsPath: string,
        public readonly isDirectory: boolean,
        public readonly collapsibleState: vscode.TreeItemCollapsibleState,
        public readonly wordCount?: number
    ) {
        super(label + (wordCount !== undefined ? ` (${wordCount}字)` : ''), collapsibleState);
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

    constructor(public readonly workspaceRoot: string) {}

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
            
            let wordCount: number | undefined;
            if (!isDir && file.endsWith('.md')) {
                try {
                    const content = fs.readFileSync(filePath, 'utf-8');
                    wordCount = countWords(content);
                } catch (e) {
                    // ignore
                }
            }

            items.push(new NovelTreeItem(
                file,
                filePath,
                isDir,
                isDir ? vscode.TreeItemCollapsibleState.Collapsed : vscode.TreeItemCollapsibleState.None,
                wordCount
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

export class NovelTreeDragAndDropController implements vscode.TreeDragAndDropController<NovelTreeItem> {
    dropMimeTypes = ['application/vnd.code.tree.novelOutline'];
    dragMimeTypes = ['text/uri-list'];

    constructor(private provider: NovelTreeProvider) {}

    public async handleDrag(source: readonly NovelTreeItem[], dataTransfer: vscode.DataTransfer, token: vscode.CancellationToken): Promise<void> {
        dataTransfer.set('application/vnd.code.tree.novelOutline', new vscode.DataTransferItem(source));
    }

    public async handleDrop(target: NovelTreeItem | undefined, dataTransfer: vscode.DataTransfer, token: vscode.CancellationToken): Promise<void> {
        const transferItem = dataTransfer.get('application/vnd.code.tree.novelOutline');
        if (!transferItem) {
            return;
        }

        const sourceItems = transferItem.value as NovelTreeItem[];
        if (!sourceItems || sourceItems.length === 0) {
            return;
        }

        const sourceItem = sourceItems[0];
        const sourcePath = sourceItem.fsPath;
        
        let targetDir = '';
        if (!target) {
            targetDir = path.join(this.provider.workspaceRoot, '章节目录');
        } else if (target.isDirectory) {
            targetDir = target.fsPath;
        } else {
            targetDir = path.dirname(target.fsPath);
        }

        const destPath = path.join(targetDir, path.basename(sourcePath));
        if (sourcePath !== destPath) {
            fs.renameSync(sourcePath, destPath);
        }

        // Re-number all files in the target directory
        const files = fs.readdirSync(targetDir)
            .filter(f => f.endsWith('.md') && !f.startsWith('.'))
            .map(f => path.join(targetDir, f));

        files.sort((a, b) => a.localeCompare(b));

        const targetIndex = target ? files.indexOf(target.fsPath) : -1;
        const sourceIndex = files.indexOf(destPath);

        if (sourceIndex !== -1) {
            files.splice(sourceIndex, 1);
        }

        if (target && !target.isDirectory && targetIndex !== -1) {
            let insertIndex = targetIndex;
            if (sourceIndex !== -1 && sourceIndex < targetIndex) {
                insertIndex = targetIndex - 1;
            }
            files.splice(insertIndex, 0, destPath);
        } else {
            files.push(destPath);
        }

        for (let i = 0; i < files.length; i++) {
            const filePath = files[i];
            const dir = path.dirname(filePath);
            const base = path.basename(filePath);
            
            const cleanName = base.replace(/^\d+[_-\s]*/, '');
            const prefix = (i + 1).toString().padStart(2, '0') + '_';
            const newPath = path.join(dir, prefix + cleanName);
            
            if (filePath !== newPath) {
                fs.renameSync(filePath, newPath);
            }
        }

        this.provider.refresh();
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
