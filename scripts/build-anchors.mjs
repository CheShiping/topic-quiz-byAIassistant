#!/usr/bin/env node
/**
 * 从四册题库生成「出题锚点」摘要：每个小节留要点 + 3 道原题样例。
 * 服务端出题时把锚点喂给模型，避免模型编出超纲题。
 * 输出：shared/topic-anchors.json
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const topicsDir = join(root, 'client/public/data/topics');
const index = JSON.parse(readFileSync(join(topicsDir, 'index.json'), 'utf8'));

const topics = index.topics.map((meta) => {
  const data = JSON.parse(readFileSync(join(topicsDir, `${meta.id}.json`), 'utf8'));
  const groups = data.groups.map((g) => {
    const qs = data.questions.filter((q) => q.g === g.id).slice(0, 3);
    return {
      id: g.id,
      title: g.title,
      method: (g.method ?? []).slice(0, 6),
      samples: qs.map((q) => ({
        title: q.title,
        answer: q.answer,
        lines: (q.lines ?? []).slice(0, 3),
      })),
    };
  });
  return { id: meta.id, title: meta.title, groups };
});

const out = { generatedAt: new Date().toISOString().slice(0, 10), topics };
writeFileSync(join(root, 'shared/topic-anchors.json'), JSON.stringify(out, null, 1));
console.log(`锚点已生成：${topics.length} 册，${topics.reduce((a, t) => a + t.groups.length, 0)} 个小节，${(JSON.stringify(out).length / 1024).toFixed(1)} KB`);
