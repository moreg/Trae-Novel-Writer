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

import { initializeNovelWorkspace } from '../initializer';
import { countWords } from '../wordCount';
import { compileNovel } from '../compiler';
import * as fs from 'fs';
import * as path from 'path';
import * as assert from 'assert';

async function runVerification() {
    console.log("=== End-to-End Novel Extension Verification ===");
    
    const testDir = path.join(__dirname, 'test_novel_workspace');
    if (fs.existsSync(testDir)) {
        fs.rmSync(testDir, { recursive: true, force: true });
    }
    fs.mkdirSync(testDir);
    
    // 1. Test Initializer
    console.log("\n1. Initializing novel workspace...");
    await initializeNovelWorkspace(testDir);
    
    // Check if folders exist
    assert.ok(fs.existsSync(path.join(testDir, '章节目录')));
    assert.ok(fs.existsSync(path.join(testDir, '设定集')));
    assert.ok(fs.existsSync(path.join(testDir, '.novel')));
    assert.ok(fs.existsSync(path.join(testDir, '章节目录/第一卷_风起/01_觉醒.md')));
    assert.ok(fs.existsSync(path.join(testDir, '设定集/角色卡/角色模板.md')));
    console.log("✓ Initializer created folders and templates successfully.");
    
    // 2. Test Word Count on Template
    console.log("\n2. Verifying word count on default templates...");
    const initialText = fs.readFileSync(path.join(testDir, '章节目录/第一卷_风起/01_觉醒.md'), 'utf-8');
    const wordCount = countWords(initialText);
    console.log(`✓ Default chapter 01_觉醒.md word count: ${wordCount}`);
    
    // 3. Test Progress Calculator on Template
    console.log("\n3. Verifying progress tracking calculation...");
    const { ProgressTreeProvider } = require('../progressProvider');
    const progressProvider = new ProgressTreeProvider(testDir);
    const progressItems = await progressProvider.getChildren();
    console.log("✓ Progress items:");
    progressItems.forEach((item: any) => {
        console.log(`  - ${item.label}: ${item.description}`);
    });
    
    // 4. Test Novel Compilation
    console.log("\n4. Verifying novel compilation and formatting...");
    const compiledPath = await compileNovel(testDir);
    console.log(`✓ Compiled file saved to: ${compiledPath}`);
    const compiledText = fs.readFileSync(compiledPath, 'utf-8');
    console.log("--- Compiled Novel Output snippet ---");
    console.log(compiledText);
    console.log("--------------------------------------");
    
    // 5. Cleanup
    fs.rmSync(testDir, { recursive: true, force: true });
    console.log("\n=== End-to-End Verification Successful! ===");
}

runVerification().catch(e => {
    console.error("Verification failed:", e);
    process.exit(1);
});
