import * as fs from 'fs';
import * as path from 'path';

/**
 * Counts characters (ignoring frontmatter, spaces, and punctuation)
 */
export function countWords(text: string): number {
    // 1. Remove YAML frontmatter if exists
    let cleanedText = text;
    if (text.startsWith('---')) {
        const nextDashIndex = text.indexOf('---', 3);
        if (nextDashIndex !== -1) {
            cleanedText = text.substring(nextDashIndex + 3);
        }
    }

    // 2. Remove markdown title elements and syntax formatting
    cleanedText = cleanedText
        .replace(/#+\s+/g, '')       // Headers
        .replace(/[*_`~[\]()]/g, ''); // Markdown formatting chars

    // 3. Count Chinese characters
    const chineseMatch = cleanedText.match(/[\u4e00-\u9fa5]/g);
    const chineseCount = chineseMatch ? chineseMatch.length : 0;

    // 4. Count English words
    const englishMatch = cleanedText.match(/[a-zA-Z]+/g);
    const englishCount = englishMatch ? englishMatch.length : 0;

    return chineseCount + englishCount;
}

/**
 * Updates daily word count history in .novel/history.json
 */
export function updateWordCountHistory(workspaceRoot: string, changeCount: number): void {
    if (changeCount === 0) return;
    
    const historyPath = path.join(workspaceRoot, '.novel', 'history.json');
    let history: { [date: string]: number } = {};

    if (fs.existsSync(historyPath)) {
        try {
            history = JSON.parse(fs.readFileSync(historyPath, 'utf-8'));
        } catch (e) {
            history = {};
        }
    }

    const todayStr = new Date().toISOString().split('T')[0];
    history[todayStr] = (history[todayStr] || 0) + changeCount;
    if (history[todayStr] < 0) history[todayStr] = 0; // Safeguard

    fs.writeFileSync(historyPath, JSON.stringify(history, null, 4), 'utf-8');
}
