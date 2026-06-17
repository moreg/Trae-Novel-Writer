import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';

export async function initializeNovelWorkspace(workspaceRoot: string): Promise<void> {
    const dirs = [
        path.join(workspaceRoot, '章节目录'),
        path.join(workspaceRoot, '章节目录/第一卷_风起'),
        path.join(workspaceRoot, '设定集'),
        path.join(workspaceRoot, '设定集/角色卡'),
        path.join(workspaceRoot, '设定集/背景世界观'),
        path.join(workspaceRoot, '设定集/物品与道具'),
        path.join(workspaceRoot, '.novel')
    ];

    // Create directories
    for (const dir of dirs) {
        if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
        }
    }

    // Create default config.json
    const configPath = path.join(workspaceRoot, '.novel', 'config.json');
    if (!fs.existsSync(configPath)) {
        const defaultConfig = {
            novelTitle: path.basename(workspaceRoot),
            authorName: '未知作者',
            totalTargetWords: 300000,
            dailyTargetWords: 3000
        };
        fs.writeFileSync(configPath, JSON.stringify(defaultConfig, null, 4), 'utf-8');
    }

    // Create character template
    const charTemplatePath = path.join(workspaceRoot, '设定集/角色卡/角色模板.md');
    if (!fs.existsSync(charTemplatePath)) {
        const charTemplate = `---
name: 角色姓名
role: 主角/配角/反派
age: 0
abilities: []
relations: []
---
# 角色姓名

## 外貌特征
- 

## 性格特点
- 

## 人物背景
- 
`;
        fs.writeFileSync(charTemplatePath, charTemplate, 'utf-8');
    }

    // Create world setting template
    const worldTemplatePath = path.join(workspaceRoot, '设定集/背景世界观/世界观设定模板.md');
    if (!fs.existsSync(worldTemplatePath)) {
        const worldTemplate = `---
title: 设定标题
category: 地理/历史/力量体系/势力分布
---
# 设定标题

## 设定描述
- 

## 限制与代价
- 
`;
        fs.writeFileSync(worldTemplatePath, worldTemplate, 'utf-8');
    }

    // Create first default chapter file
    const firstChapterPath = path.join(workspaceRoot, '章节目录/第一卷_风起/01_觉醒.md');
    if (!fs.existsSync(firstChapterPath)) {
        const defaultContent = `---
chapter_number: 1
chapter_title: 觉醒
word_count_target: 3000
status: draft
characters:
  - 主角姓名
---
# 01_觉醒

这里是你的小说正文起始位置……
`;
        fs.writeFileSync(firstChapterPath, defaultContent, 'utf-8');
    }
}
