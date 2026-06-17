import * as fs from 'fs';
import * as path from 'path';

async function exists(filePath: string): Promise<boolean> {
    try {
        await fs.promises.access(filePath);
        return true;
    } catch {
        return false;
    }
}

export async function initializeNovelWorkspace(workspaceRoot: string): Promise<void> {
    const dirs = [
        path.join(workspaceRoot, '章节目录'),
        path.join(workspaceRoot, '章节目录', '第一卷_风起'),
        path.join(workspaceRoot, '设定集'),
        path.join(workspaceRoot, '设定集', '角色卡'),
        path.join(workspaceRoot, '设定集', '背景世界观'),
        path.join(workspaceRoot, '设定集', '物品与道具'),
        path.join(workspaceRoot, '.novel')
    ];

    // Create directories
    for (const dir of dirs) {
        if (!await exists(dir)) {
            await fs.promises.mkdir(dir, { recursive: true });
        }
    }

    // Create default config.json
    const configPath = path.join(workspaceRoot, '.novel', 'config.json');
    if (!await exists(configPath)) {
        const defaultConfig = {
            novelTitle: path.basename(workspaceRoot),
            authorName: '未知作者',
            totalTargetWords: 300000,
            dailyTargetWords: 3000
        };
        await fs.promises.writeFile(configPath, JSON.stringify(defaultConfig, null, 4), 'utf-8');
    }

    // Create character template
    const charTemplatePath = path.join(workspaceRoot, '设定集', '角色卡', '角色模板.md');
    if (!await exists(charTemplatePath)) {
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
        await fs.promises.writeFile(charTemplatePath, charTemplate, 'utf-8');
    }

    // Create world setting template
    const worldTemplatePath = path.join(workspaceRoot, '设定集', '背景世界观', '世界观设定模板.md');
    if (!await exists(worldTemplatePath)) {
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
        await fs.promises.writeFile(worldTemplatePath, worldTemplate, 'utf-8');
    }

    // Create default foreshadowing record file
    const foreshadowingPath = path.join(workspaceRoot, '设定集', '伏笔记录.md');
    if (!await exists(foreshadowingPath)) {
        const defaultForeshadowing = `---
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

这里记录小说中的伏笔和回收计划。可以通过侧边栏的“📌 伏笔追踪”进行查看。
`;
        await fs.promises.writeFile(foreshadowingPath, defaultForeshadowing, 'utf-8');
    }

    // Create first default chapter file
    const firstChapterPath = path.join(workspaceRoot, '章节目录', '第一卷_风起', '01_觉醒.md');
    if (!await exists(firstChapterPath)) {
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
        await fs.promises.writeFile(firstChapterPath, defaultContent, 'utf-8');
    }
}
