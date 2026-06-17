import { countWords } from '../wordCount';
import { compileNovel } from '../compiler';
import * as assert from 'assert';
import * as fs from 'fs';
import * as path from 'path';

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
    // 1. Setup temp workspace
    if (fs.existsSync(tmpWorkspace)) {
        fs.rmSync(tmpWorkspace, { recursive: true, force: true });
    }
    fs.mkdirSync(path.join(tmpWorkspace, '章节目录/第一卷_风起'), { recursive: true });

    // 2. Create mock files
    fs.writeFileSync(path.join(tmpWorkspace, '章节目录/第一卷_风起/01_觉醒.md'), `---
chapter_number: 1
---
# 01_觉醒
醒来。
四周漆黑。
`, 'utf-8');

    fs.writeFileSync(path.join(tmpWorkspace, '章节目录/第一卷_风起/02_危机.md'), `---
chapter_number: 2
---
# 02_危机
有怪物。
`, 'utf-8');

    // 3. Compile
    const resultPath = compileNovel(tmpWorkspace);
    
    // Resolve promise since compileNovel is async
    resultPath.then((outPath) => {
        assert.ok(fs.existsSync(outPath), "Output file should exist");
        
        const outputContent = fs.readFileSync(outPath, 'utf-8');
        const expected = `第一卷 第1章 觉醒\n\n　　醒来。\n　　四周漆黑。\n\n\n第一卷 第2章 危机\n\n　　有怪物。`;
        assert.strictEqual(outputContent.trim(), expected.trim());
        
        // 4. Cleanup
        fs.rmSync(tmpWorkspace, { recursive: true, force: true });
        console.log("✓ Test 3: Should compile novel chapters recursively and format - PASSED");
        console.log("\nAll tests passed successfully!");
    }).catch(err => {
        console.error("✗ Test 3: Promise rejected during compile", err);
        process.exit(1);
    });

} catch (e) {
    console.error("✗ Test 3: Should compile novel chapters recursively and format - FAILED", e);
    if (fs.existsSync(tmpWorkspace)) {
        fs.rmSync(tmpWorkspace, { recursive: true, force: true });
    }
    process.exit(1);
}
