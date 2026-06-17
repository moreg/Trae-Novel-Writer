import { countWords } from '../wordCount';
import * as assert from 'assert';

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

console.log("All tests passed successfully!");
