// Mock vscode module before loading progressProvider
const Module = require('module');
const mockVscode = {
    TreeItem: class TreeItem {
        public description: string = '';
        public iconPath: any;
        constructor(public readonly label: string, public readonly collapsibleState: any) {}
    },
    TreeItemCollapsibleState: {
        None: 0,
        Collapsed: 1,
        Expanded: 2
    },
    ThemeIcon: class ThemeIcon {
        constructor(public readonly id: string) {}
    },
    EventEmitter: class EventEmitter {
        public event = {
            event: () => {}
        };
        public fire() {}
    }
};
const originalRequire = Module.prototype.require;
Module.prototype.require = function (this: any, id: string) {
    if (id === 'vscode') {
        return mockVscode;
    }
    return originalRequire.apply(this, arguments as any);
};

import { countWords } from '../wordCount';
import { compileNovel } from '../compiler';
import * as assert from 'assert';
import * as fs from 'fs';
import * as path from 'path';
import { spawn } from 'child_process';

console.log("Running Word Count Engine Tests...");

// Test 1
try {
    const content = `---\ntitle: test\ncharacters:\n  - 陆晨\n---\n# 章节标题\n这是一个测试段落。`;
    const words = countWords(content);
    assert.strictEqual(words, 12);
    console.log("✓ Test 1: Should exclude YAML frontmatter - PASSED");
} catch (e) {
    console.error("✗ Test 1: Should exclude YAML frontmatter - FAILED", e);
    process.exit(1);
}

// Test 2
try {
    const content = `陆晨 awoke on the stone table.`;
    const words = countWords(content);
    assert.strictEqual(words, 7);
    console.log("✓ Test 2: Should count English words and Chinese chars together - PASSED");
} catch (e) {
    console.error("✗ Test 2: Should count English words and Chinese chars together - FAILED", e);
    process.exit(1);
}

console.log("\nRunning Compiler Tests...");

// Test 3
const tmpWorkspace = path.join(__dirname, 'tmp_test_workspace');
try {
    // Setup temp workspace
    if (fs.existsSync(tmpWorkspace)) {
        fs.rmSync(tmpWorkspace, { recursive: true, force: true });
    }
    fs.mkdirSync(path.join(tmpWorkspace, '章节目录/第一卷_风起'), { recursive: true });
    fs.mkdirSync(path.join(tmpWorkspace, '设定集/角色卡'), { recursive: true });

    // Create mock files
    fs.writeFileSync(path.join(tmpWorkspace, '章节目录/第一卷_风起/01_觉醒.md'), `---
chapter_number: 1
---
# 01_觉醒
醒来。
四周漆黑。
`, 'utf-8');

    fs.writeFileSync(path.join(tmpWorkspace, '章节目录/第一卷_风起/02_危机.md'), `---
chapter_number: 2
outline: 遭遇变异怪物
---
# 02_危机
有怪物。
`, 'utf-8');

    fs.writeFileSync(path.join(tmpWorkspace, '设定集/角色卡/陆晨.md'), `---
name: 陆晨
role: 主角
abilities:
  - 纳米机器
---
# 陆晨
主角人设。
`, 'utf-8');

    // Compile
    const resultPath = compileNovel(tmpWorkspace);
    
    resultPath.then((outPath) => {
        assert.ok(fs.existsSync(outPath), "Output file should exist");
        
        const outputContent = fs.readFileSync(outPath, 'utf-8');
        const expected = `第一卷 第1章 觉醒\n\n　　醒来。\n　　四周漆黑。\n\n\n第一卷 第2章 危机\n\n　　有怪物。`;
        assert.strictEqual(outputContent.trim(), expected.trim());
        console.log("✓ Test 3: Should compile novel chapters recursively and format - PASSED");
        
        // Setup config and history for Progress View testing
        fs.mkdirSync(path.join(tmpWorkspace, '.novel'), { recursive: true });
        fs.writeFileSync(path.join(tmpWorkspace, '.novel/config.json'), JSON.stringify({
            dailyTargetWords: 10,
            totalTargetWords: 100
        }), 'utf-8');

        // Setup mock active_context.json for MCP testing
        fs.writeFileSync(path.join(tmpWorkspace, '.novel/active_context.json'), JSON.stringify({
            fsPath: path.join(tmpWorkspace, '章节目录/第一卷_风起/01_觉醒.md'),
            fileName: '01_觉醒.md',
            text: '---\ncharacters:\n  - 陆晨\n---\n# 01_觉醒\n醒来。\n四周漆黑。',
            selection: {
                startLine: 1,
                startChar: 0,
                endLine: 2,
                endChar: 4
            }
        }), 'utf-8');

        const todayStr = new Date().toISOString().split('T')[0];
        const history: any = {};
        history[todayStr] = 6;
        fs.writeFileSync(path.join(tmpWorkspace, '.novel/history.json'), JSON.stringify(history), 'utf-8');

        const { ProgressTreeProvider } = require('../progressProvider');
        const progressProvider = new ProgressTreeProvider(tmpWorkspace);
        progressProvider.getChildren().then((items: any[]) => {
            try {
                assert.strictEqual(items.length, 6);
                
                assert.strictEqual(items[0].label, "今日字数");
                assert.strictEqual(items[0].description, "6 / 10 字");
                
                assert.strictEqual(items[1].label, "今日进度");
                assert.strictEqual(items[1].description, "[██████░░░░] 60%");
                
                assert.strictEqual(items[2].label, "全书总字数");
                assert.strictEqual(items[2].description, "13 / 100 字");
                
                assert.strictEqual(items[3].label, "全书进度");
                assert.strictEqual(items[3].description, "[█░░░░░░░░░] 13%");

                assert.strictEqual(items[4].label, "当前章节: 01_觉醒.md");
                assert.strictEqual(items[4].description, "8 字");

                assert.ok(items[4].children);
                assert.strictEqual(items[4].children.length, 1);
                
                const groupNode = items[4].children[0];
                assert.strictEqual(groupNode.label, "本章登场人物");
                assert.strictEqual(groupNode.description, "共 1 人");

                assert.ok(groupNode.children);
                assert.strictEqual(groupNode.children.length, 1);

                const charNode = groupNode.children[0];
                assert.strictEqual(charNode.label, "👤 陆晨");
                assert.strictEqual(charNode.description, "主角 | 技能: 纳米机器");

                // Next chapter assertion
                assert.strictEqual(items[5].label, "⏭️ 下一章: 02_危机.md");
                assert.strictEqual(items[5].description, "下一章预告");
                assert.ok(items[5].children);
                assert.strictEqual(items[5].children.length, 1);
                
                const nextOutlineNode = items[5].children[0];
                assert.strictEqual(nextOutlineNode.label, "细纲");
                assert.strictEqual(nextOutlineNode.description, "遭遇变异怪物");
                
                console.log("✓ Test 3.5: ProgressTreeProvider calculation - PASSED");
                
                // Setup mock foreshadowing file
                fs.mkdirSync(path.join(tmpWorkspace, '设定集'), { recursive: true });
                fs.writeFileSync(path.join(tmpWorkspace, '设定集/伏笔记录.md'), `---
foreshadowing:
  - name: 溯源石的来历
    status: 未回收
    planned_chapter: 03_晨曦.md
    description: 解释主角身上挂着的溯源石到底从何而来
  - name: 神秘黑衣人的身份
    status: 已回收
    planned_chapter: 10_决战.md
    description: 第一章救了主角的黑衣人真实身份是大师兄
---
# 伏笔记录
`, 'utf-8');

                // Re-get children to verify Foreshadowing tracker
                progressProvider.getChildren().then((newItems: any[]) => {
                    try {
                        assert.strictEqual(newItems.length, 7); // 4 progress items + 1 active chapter + 1 next chapter + 1 foreshadowing
                        
                        const fsRoot = newItems[6];
                        assert.strictEqual(fsRoot.label, "📌 伏笔追踪");
                        assert.strictEqual(fsRoot.description, "未回收: 1 | 已回收: 1");
                        assert.ok(fsRoot.children);
                        assert.strictEqual(fsRoot.children.length, 2);
                        
                        const unresolvedGroup = fsRoot.children[0];
                        assert.strictEqual(unresolvedGroup.label, "未回收伏笔");
                        assert.strictEqual(unresolvedGroup.description, "共 1 项");
                        assert.ok(unresolvedGroup.children);
                        assert.strictEqual(unresolvedGroup.children.length, 1);
                        
                        const unresolvedNode = unresolvedGroup.children[0];
                        assert.strictEqual(unresolvedNode.label, "🔍 溯源石的来历");
                        assert.strictEqual(unresolvedNode.description, "(计划于 03_晨曦.md 回收)");
                        
                        const resolvedGroup = fsRoot.children[1];
                        assert.strictEqual(resolvedGroup.label, "已回收伏笔");
                        assert.strictEqual(resolvedGroup.description, "共 1 项");
                        assert.ok(resolvedGroup.children);
                        assert.strictEqual(resolvedGroup.children.length, 1);
                        
                        const resolvedNode = resolvedGroup.children[0];
                        assert.strictEqual(resolvedNode.label, "✅ 神秘黑衣人的身份");
                        assert.strictEqual(resolvedNode.description, "(计划于 10_决战.md 回收)");

                        console.log("✓ Test 3.6: Foreshadowing Tracker in ProgressTreeProvider - PASSED");
                        
                        // Test 3.7: parseForeshadowing Resilience and Scope-Blindness
                        const { parseForeshadowing } = require('../progressProvider');
                        
                        // 1. Leading whitespace/BOM test
                        const bomText = `\uFEFF \r\n\n---
foreshadowing:
  - name: "BOM Test"
    status: "未回收"
    planned_chapter: "01.md"
    description: "desc"
---`;
                        const bomItems = parseForeshadowing(bomText);
                        assert.strictEqual(bomItems.length, 1);
                        assert.strictEqual(bomItems[0].name, "BOM Test");

                        // 2. Scope blindness test (ignore keys outside foreshadowing)
                        const scopeText = `---
author: "writer"
settings:
  - name: "ignored setting"
foreshadowing:
  - name: "Target Hook"
    status: "未回收"
    planned_chapter: "02.md"
    description: "desc"
characters:
  - name: "ignored char"
---`;
                        const scopeItems = parseForeshadowing(scopeText);
                        assert.strictEqual(scopeItems.length, 1);
                        assert.strictEqual(scopeItems[0].name, "Target Hook");
                        
                        console.log("✓ Test 3.7: parseForeshadowing Resilience and Scope-Blindness - PASSED");
                        
                        // Now start MCP Server Tests
                        runMcpServerTests();
                    } catch (err) {
                        console.error("✗ Test 3.6: Foreshadowing Tracker in ProgressTreeProvider - FAILED", err);
                        cleanupAndExit(1);
                    }
                }).catch((err: any) => {
                    console.error("✗ Test 3.6: Foreshadowing Tracker promise rejected", err);
                    cleanupAndExit(1);
                });
            } catch (err) {
                console.error("✗ Test 3.5: ProgressTreeProvider calculation - FAILED", err);
                cleanupAndExit(1);
            }
        }).catch((err: any) => {
            console.error("✗ Test 3.5: ProgressTreeProvider promise rejected", err);
            cleanupAndExit(1);
        });

    }).catch(err => {
        console.error("✗ Test 3: Promise rejected during compile", err);
        cleanupAndExit(1);
    });

} catch (e) {
    console.error("✗ Test 3: Should compile novel chapters recursively and format - FAILED", e);
    cleanupAndExit(1);
}

function cleanupAndExit(code: number) {
    if (fs.existsSync(tmpWorkspace)) {
        fs.rmSync(tmpWorkspace, { recursive: true, force: true });
    }
    process.exit(code);
}

function runMcpServerTests() {
    console.log("\nRunning MCP Server Tests...");
    const mcpServerPath = path.join(__dirname, '../mcpServer.js');
    
    // Spawn the MCP server process
    const child = spawn('node', [mcpServerPath, tmpWorkspace]);
    
    let buffer = '';
    const responses: any[] = [];
    
    child.stdout.on('data', (data) => {
        buffer += data.toString();
        let newlineIndex = buffer.indexOf('\n');
        while (newlineIndex !== -1) {
            const line = buffer.substring(0, newlineIndex).trim();
            buffer = buffer.substring(newlineIndex + 1);
            if (line) {
                try {
                    responses.push(JSON.parse(line));
                    handleMcpResponse();
                } catch (e) {
                    console.error("✗ Failed to parse JSON-RPC response from server:", line);
                    child.kill();
                    cleanupAndExit(1);
                }
            }
            newlineIndex = buffer.indexOf('\n');
        }
    });

    child.on('error', (err) => {
        console.error("✗ Failed to start MCP Server process", err);
        cleanupAndExit(1);
    });

    let currentStep = 0;
    
    // Step 1: Send handshake 'initialize'
    sendRequest({
        jsonrpc: "2.0",
        id: 1,
        method: "initialize",
        params: {}
    });

    function sendRequest(req: any) {
        child.stdin.write(JSON.stringify(req) + '\n');
    }

    function handleMcpResponse() {
        const resp = responses[responses.length - 1];
        
        if (currentStep === 0) {
            // Validate initialize response
            try {
                assert.strictEqual(resp.jsonrpc, "2.0");
                assert.strictEqual(resp.id, 1);
                assert.ok(resp.result);
                assert.strictEqual(resp.result.protocolVersion, "2024-11-05");
                assert.strictEqual(resp.result.serverInfo.name, "trae-novel-mcp-server");
                console.log("✓ Test 4: MCP Initialize handshake - PASSED");
            } catch (e) {
                console.error("✗ Test 4: MCP Initialize handshake - FAILED", e);
                child.kill();
                cleanupAndExit(1);
            }
            
            currentStep = 1;
            // Send tools/list request
            sendRequest({
                jsonrpc: "2.0",
                id: 2,
                method: "tools/list"
            });
        } else if (currentStep === 1) {
            // Validate tools/list response
            try {
                assert.strictEqual(resp.id, 2);
                assert.ok(resp.result);
                assert.ok(Array.isArray(resp.result.tools));
                assert.strictEqual(resp.result.tools.length, 3);
                assert.strictEqual(resp.result.tools[0].name, "get_novel_outline");
                assert.strictEqual(resp.result.tools[1].name, "read_character_card");
                assert.strictEqual(resp.result.tools[2].name, "get_current_context");
                console.log("✓ Test 5: MCP Tools list retrieval - PASSED");
            } catch (e) {
                console.error("✗ Test 5: MCP Tools list retrieval - FAILED", e);
                child.kill();
                cleanupAndExit(1);
            }
            
            currentStep = 2;
            // Send tools/call for get_novel_outline
            sendRequest({
                jsonrpc: "2.0",
                id: 3,
                method: "tools/call",
                params: {
                    name: "get_novel_outline",
                    arguments: {}
                }
            });
        } else if (currentStep === 2) {
            // Validate tools/call get_novel_outline response
            try {
                assert.strictEqual(resp.id, 3);
                assert.ok(resp.result);
                assert.ok(resp.result.content);
                assert.strictEqual(resp.result.content[0].type, "text");
                assert.ok(resp.result.content[0].text.includes("第一卷_风起"));
                console.log("✓ Test 6: MCP Tool Call (get_novel_outline) - PASSED");
            } catch (e) {
                console.error("✗ Test 6: MCP Tool Call (get_novel_outline) - FAILED", e);
                child.kill();
                cleanupAndExit(1);
            }
            
            currentStep = 3;
            // Send tools/call for read_character_card
            sendRequest({
                jsonrpc: "2.0",
                id: 4,
                method: "tools/call",
                params: {
                    name: "read_character_card",
                    arguments: {
                        characterName: "陆晨"
                    }
                }
            });
        } else if (currentStep === 3) {
            // Validate tools/call read_character_card response
            try {
                assert.strictEqual(resp.id, 4);
                assert.ok(resp.result);
                assert.ok(resp.result.content);
                assert.strictEqual(resp.result.content[0].type, "text");
                assert.ok(resp.result.content[0].text.includes("name: 陆晨"));
                assert.ok(resp.result.content[0].text.includes("主角人设"));
                console.log("✓ Test 7: MCP Tool Call (read_character_card) - PASSED");
            } catch (e) {
                console.error("✗ Test 7: MCP Tool Call (read_character_card) - FAILED", e);
                child.kill();
                cleanupAndExit(1);
            }
            
            currentStep = 4;
            // Send tools/call for get_current_context
            sendRequest({
                jsonrpc: "2.0",
                id: 5,
                method: "tools/call",
                params: {
                    name: "get_current_context",
                    arguments: {}
                }
            });
        } else if (currentStep === 4) {
            // Validate tools/call get_current_context response
            try {
                assert.strictEqual(resp.id, 5);
                assert.ok(resp.result);
                assert.ok(resp.result.content);
                assert.strictEqual(resp.result.content[0].type, "text");
                assert.ok(resp.result.content[0].text.includes("01_觉醒.md"));
                assert.ok(resp.result.content[0].text.includes("四周漆黑"));
                console.log("✓ Test 8: MCP Tool Call (get_current_context) - PASSED");
            } catch (e) {
                console.error("✗ Test 8: MCP Tool Call (get_current_context) - FAILED", e);
                child.kill();
                cleanupAndExit(1);
            }
            
            // Terminate tests successfully
            child.kill();
            console.log("\nAll tests passed successfully!");
            cleanupAndExit(0);
        }
    }
}
