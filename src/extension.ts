import * as vscode from 'vscode';
import { initializeNovelWorkspace } from './initializer';
import { NovelTreeProvider, SettingsTreeProvider } from './treeProviders';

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
