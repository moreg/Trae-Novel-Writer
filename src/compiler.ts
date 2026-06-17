import * as fs from 'fs';
import * as path from 'path';

export async function compileNovel(workspaceRoot: string): Promise<string> {
    const chaptersDir = path.join(workspaceRoot, '章节目录');
    if (!fs.existsSync(chaptersDir)) {
        throw new Error('未找到章节目录！');
    }

    let compiledContent = '';

    // Recursively collect all Markdown chapter files
    function traverseDir(currentPath: string): string[] {
        const files = fs.readdirSync(currentPath);
        let collectedFiles: string[] = [];

        for (const file of files) {
            if (file.startsWith('.')) continue;
            const fullPath = path.join(currentPath, file);
            const stat = fs.statSync(fullPath);

            if (stat.isDirectory()) {
                collectedFiles = collectedFiles.concat(traverseDir(fullPath));
            } else if (file.endsWith('.md')) {
                collectedFiles.push(fullPath);
            }
        }
        return collectedFiles.sort((a, b) => a.localeCompare(b));
    }

    const allChapters = traverseDir(chaptersDir);

    for (const chapPath of allChapters) {
        let content = fs.readFileSync(chapPath, 'utf-8');

        // 1. Remove YAML frontmatter
        if (content.startsWith('---')) {
            const nextDashIndex = content.indexOf('---', 3);
            if (nextDashIndex !== -1) {
                content = content.substring(nextDashIndex + 3);
            }
        }

        // 2. Format lines
        const lines = content.split(/\r?\n/);
        const formattedLines: string[] = [];

        for (let line of lines) {
            let trimmed = line.trim();
            if (!trimmed) continue; // skip empty lines

            // 3. Format header: Translate '# 01_觉醒' to '第一卷 第X章 觉醒'
            if (trimmed.startsWith('#')) {
                const titleText = trimmed.replace(/^#+\s*/, '');
                // Check if starts with digits
                const numMatch = titleText.match(/^(\d+)[_-\s]*(.*)/);
                if (numMatch) {
                    const num = parseInt(numMatch[1]);
                    const name = numMatch[2] || '';
                    formattedLines.push(`\n第一卷 第${num}章 ${name}\n`);
                } else {
                    formattedLines.push(`\n${titleText}\n`);
                }
            } else {
                // 4. Regular paragraph: Add double fullwidth space indentation
                formattedLines.push(`　　${trimmed}`);
            }
        }

        compiledContent += formattedLines.join('\n') + '\n\n';
    }

    // Save compile target to workspace root
    const outPath = path.join(workspaceRoot, '导出小说_草稿.txt');
    fs.writeFileSync(outPath, compiledContent.trim(), 'utf-8');
    return outPath;
}
