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

