// 本地假模型服务：验证出题与评分链路（不需要真实 key）
import { createServer } from 'node:http';
const server = createServer(async (req, res) => {
  let body = '';
  for await (const c of req) body += c;
  const reqJson = JSON.parse(body || '{}');
  const userMsg = reqJson.messages?.find((m) => m.role === 'user')?.content ?? '';
  const isGrade = userMsg.includes('【评分要点');
  const payload = isGrade
    ? { score: 75, verdict: '基本答到', points: [
        { point: '要点一', status: 'hit', comment: '写到了' },
        { point: '要点二', status: 'partial', comment: '只写一半' },
      ], missed: ['要点二'], suggest: '补全第二步' }
    : { title: '简述计算机的特点', keyPoints: ['运算速度快', '计算精度高', '有记忆与逻辑判断'], answer: '四点：快、准、能记、能跑。', kind: '简答', rationale: '考计算机基本特征' };
  res.writeHead(200, { 'content-type': 'application/json' });
  res.end(JSON.stringify({ choices: [{ message: { content: JSON.stringify(payload) } }] }));
});
server.listen(3999, () => console.log('mock llm on 3999'));
