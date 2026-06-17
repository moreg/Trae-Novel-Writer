import * as vscode from 'vscode';

export function activate(context: vscode.ExtensionContext) {
    console.log('Trae Novel Writer plugin is now active!');
    
    let disposable = vscode.commands.registerCommand('trae-novel-writer.initialize', () => {
        vscode.window.showInformationMessage('小说项目准备初始化！');
    });

    context.subscriptions.push(disposable);
}

export function deactivate() {}
