#!/usr/bin/env node
/**
 * 用 .env 里的配置探测模型服务是否可用。
 * 用法：node scripts/check-llm.mjs [baseUrl] [model]
 * 不传参数则用 .env 的值；只发一个极短的请求，不消耗实质额度。
 */
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
function envOf(name) {
  try {
    const txt = readFileSync(join(root, '.env'), 'utf8');
    const m = txt.match(new RegExp(`^${name}=(.*)$`, 'm'));
    return m ? m[1].trim() : '';
  } catch {
    return '';
  }
}

const baseUrl = (process.argv[2] || envOf('LLM_BASE_URL')).replace(/\/+$/, '');
const model = process.argv[3] || envOf('LLM_MODEL');
const apiKey = envOf('LLM_API_KEY');

if (!baseUrl || !apiKey || !model) {
  console.error('缺配置：需要 base URL、model、api key（.env 或命令行参数）');
  process.exit(2);
}

console.log(`→ ${baseUrl}/chat/completions  model=${model}`);
try {
  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model,
      messages: [{ role: 'user', content: '回复两个字：可用' }],
      max_tokens: 16,
    }),
  });
  const text = await res.text();
  console.log(`HTTP ${res.status}`);
  console.log(text.slice(0, 400));
  process.exit(res.ok ? 0 : 1);
} catch (e) {
  console.error('请求失败：', e.message);
  process.exit(1);
}
