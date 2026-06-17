import * as vscode from 'vscode';
import { initializeNovelWorkspace } from './initializer';
import { NovelTreeProvider, SettingsTreeProvider, NovelTreeDragAndDropController } from './treeProviders';
import { countWords, updateWordCountHistory } from './wordCount';
import { compileNovel } from './compiler';
import { ProgressTreeProvider } from './progressProvider';
import * as fs from 'fs';
import * as path from 'path';

let statusBarItem: vscode.StatusBarItem;
const lastCounts = new Map<string, number>();

export function activate(context: vscode.ExtensionContext) {
    console.log('Trae Novel Writer plugin is now active!');

    const workspaceFolders = vscode.workspace.workspaceFolders;
    const workspaceRoot = workspaceFolders ? workspaceFolders[0].uri.fsPath : '';

    // Auto-register MCP Server in .trae/mcp.json
    if (workspaceRoot) {
        const traeMcpDir = path.join(workspaceRoot, '.trae');
        const traeMcpPath = path.join(traeMcpDir, 'mcp.json');
        try {
            if (!fs.existsSync(traeMcpDir)) {
                fs.mkdirSync(traeMcpDir, { recursive: true });
            }
            
            let mcpConfig: any = { mcpServers: {} };
            if (fs.existsSync(traeMcpPath)) {
                try {
                    mcpConfig = JSON.parse(fs.readFileSync(traeMcpPath, 'utf-8'));
                } catch (e) {
                    mcpConfig = { mcpServers: {} };
                }
            }

            if (!mcpConfig.mcpServers) {
                mcpConfig.mcpServers = {};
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

    const novelTreeProvider = new NovelTreeProvider(workspaceRoot);
    const settingsTreeProvider = new SettingsTreeProvider(workspaceRoot);

    const novelTreeView = vscode.window.createTreeView('novelOutline', {
        treeDataProvider: novelTreeProvider,
        dragAndDropController: new NovelTreeDragAndDropController(novelTreeProvider),
        canSelectMany: false
    });
    context.subscriptions.push(novelTreeView);
    vscode.window.registerTreeDataProvider('novelSettings', settingsTreeProvider);

    const progressTreeProvider = new ProgressTreeProvider(workspaceRoot);
    vscode.window.registerTreeDataProvider('novelProgress', progressTreeProvider);

    // Status bar item setup
    statusBarItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 100);
    context.subscriptions.push(statusBarItem);

    // Update status bar and active context for active text editor
    vscode.window.onDidChangeActiveTextEditor(editor => {
        updateStatusBar(editor);
        updateActiveContext(editor, workspaceRoot);
        progressTreeProvider.refresh();
    });

    vscode.workspace.onDidChangeTextDocument(event => {
        if (vscode.window.activeTextEditor && event.document === vscode.window.activeTextEditor.document) {
            updateStatusBar(vscode.window.activeTextEditor);
            updateActiveContext(vscode.window.activeTextEditor, workspaceRoot);
            progressTreeProvider.refresh();
        }
    });

    // Handle cursor/selection changes to update context details
    vscode.window.onDidChangeTextEditorSelection(event => {
        if (vscode.window.activeTextEditor && event.textEditor === vscode.window.activeTextEditor) {
            updateActiveContext(vscode.window.activeTextEditor, workspaceRoot);
            progressTreeProvider.refresh();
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
                vscode.window.setStatusBarMessage(`今日字数已更新 (新增了 ${diff} 字)！`, 3000);
            }
            progressTreeProvider.refresh();
        }
    });

    if (workspaceRoot) {
        const watcher = vscode.workspace.createFileSystemWatcher('**/*.md');
        watcher.onDidCreate(() => { 
            novelTreeProvider.refresh(); 
            settingsTreeProvider.refresh(); 
            progressTreeProvider.refresh();
        });
        watcher.onDidChange(() => { 
            novelTreeProvider.refresh(); 
            settingsTreeProvider.refresh(); 
            progressTreeProvider.refresh();
        });
        watcher.onDidDelete(() => { 
            novelTreeProvider.refresh(); 
            settingsTreeProvider.refresh(); 
            progressTreeProvider.refresh();
        });
        context.subscriptions.push(watcher);

        const configWatcher = vscode.workspace.createFileSystemWatcher('**/.novel/config.json');
        configWatcher.onDidChange(() => progressTreeProvider.refresh());
        context.subscriptions.push(configWatcher);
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

    context.subscriptions.push(disposable);
    context.subscriptions.push(compileDis);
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

function updateActiveContext(editor: vscode.TextEditor | undefined, workspaceRoot: string): void {
    if (workspaceRoot && editor && editor.document.fileName.endsWith('.md')) {
        const novelDir = path.join(workspaceRoot, '.novel');
        if (!fs.existsSync(novelDir)) {
            fs.mkdirSync(novelDir, { recursive: true });
        }
        const contextPath = path.join(novelDir, 'active_context.json');
        try {
            const contextData = {
                fsPath: editor.document.fileName,
                fileName: path.basename(editor.document.fileName),
                text: editor.document.getText(),
                selection: {
                    startLine: editor.selection.start.line + 1,
                    startChar: editor.selection.start.character,
                    endLine: editor.selection.end.line + 1,
                    endChar: editor.selection.end.character
                }
            };
            fs.writeFileSync(contextPath, JSON.stringify(contextData, null, 4), 'utf-8');
        } catch (e) {
            // ignore
        }
    }
}

export function deactivate() {}

