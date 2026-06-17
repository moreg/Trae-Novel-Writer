import * as fs from 'fs';
import * as path from 'path';
import * as readline from 'readline';

const workspaceRoot = process.argv[2] || process.cwd();

// Setup Stdio Reader
const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
    terminal: false
});

rl.on('line', (line) => {
    try {
        const request = JSON.parse(line);
        handleMessage(request);
    } catch (err: any) {
        sendError(null, -32700, "Parse error: " + err.message);
    }
});

function sendResponse(id: any, result: any) {
    console.log(JSON.stringify({
        jsonrpc: "2.0",
        id: id,
        result: result
    }));
}

function sendError(id: any, code: number, message: string) {
    console.log(JSON.stringify({
        jsonrpc: "2.0",
        id: id,
        error: { code, message }
    }));
}

function handleMessage(req: any) {
    // 1. Initial Protocol handshake
    if (req.method === 'initialize') {
        return sendResponse(req.id, {
            protocolVersion: "2024-11-05",
            capabilities: {
                tools: {}
            },
            serverInfo: {
                name: "trae-novel-mcp-server",
                version: "0.1.0"
            }
        });
    }

    // 2. Tools lookup
    if (req.method === 'tools/list') {
        return sendResponse(req.id, {
            tools: [
                {
                    name: "get_novel_outline",
                    description: "获取小说的整体大纲及分卷主线进度",
                    inputSchema: { type: "object", properties: {} }
                },
                {
                    name: "read_character_card",
                    description: "读取特定人物卡 Markdown 文件详情，了解人设、技能及社会关系",
                    inputSchema: {
                        type: "object",
                        properties: {
                            characterName: { type: "string", description: "主角或配角姓名，如：陆晨" }
                        },
                        required: ["characterName"]
                    }
                },
                {
                    name: "get_current_context",
                    description: "获取编辑器中当前正在编辑的章节正文、光标位置及前后文",
                    inputSchema: { type: "object", properties: {} }
                }
            ]
        });
    }

    // 3. Tool execution
    if (req.method === 'tools/call') {
        const { name, arguments: args } = req.params;
        return executeTool(req.id, name, args);
    }

    // Fallback error
    sendError(req.id, -32601, `Method not found: ${req.method}`);
}

function executeTool(id: any, name: string, args: any) {
    try {
        if (name === 'get_novel_outline') {
            const outlinePath = path.join(workspaceRoot, '章节目录');
            if (!fs.existsSync(outlinePath)) {
                return sendResponse(id, { content: [{ type: "text", text: "未初始化小说章节目录。" }] });
            }
            const files = fs.readdirSync(outlinePath).filter(f => !f.startsWith('.'));
            return sendResponse(id, {
                content: [{ type: "text", text: `小说当前大纲结构:\n${files.join('\n')}` }]
            });
        }

        if (name === 'read_character_card') {
            const { characterName } = args;
            const charPath = path.join(workspaceRoot, '设定集/角色卡', `${characterName}.md`);
            if (!fs.existsSync(charPath)) {
                return sendResponse(id, { content: [{ type: "text", text: `未找到角色 ${characterName} 的设定卡文件。` }] });
            }
            const data = fs.readFileSync(charPath, 'utf-8');
            return sendResponse(id, {
                content: [{ type: "text", text: data }]
            });
        }

        if (name === 'get_current_context') {
            const contextPath = path.join(workspaceRoot, '.novel', 'active_context.json');
            if (!fs.existsSync(contextPath)) {
                return sendResponse(id, { content: [{ type: "text", text: "当前编辑器中没有打开的章节，或该章节尚未编辑记录。" }] });
            }
            const data = fs.readFileSync(contextPath, 'utf-8');
            const contextJson = JSON.parse(data);
            return sendResponse(id, {
                content: [{
                    type: "text",
                    text: `当前正在编辑的章节: ${contextJson.fileName}\n路径: ${contextJson.fsPath}\n正文内容:\n${contextJson.text}\n\n当前光标/选中位置:\n起始行: ${contextJson.selection.startLine}, 起始字符: ${contextJson.selection.startChar}\n结束行: ${contextJson.selection.endLine}, 结束字符: ${contextJson.selection.endChar}`
                }]
            });
        }

        sendError(id, -32601, `Unknown tool name: ${name}`);
    } catch (err: any) {
        sendResponse(id, { content: [{ type: "text", text: `执行失败: ${err.message}` }] });
    }
}
