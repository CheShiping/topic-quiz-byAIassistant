import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { homedir } from "node:os";
function cached(){const b=join(process.env.LOCALAPPDATA||join(homedir(),"AppData","Local"),"ms-playwright");if(!existsSync(b))return[];return readdirSync(b).filter(d=>/^chromium-\d+$/.test(d)).sort((a,c)=>Number(c.split("-")[1])-Number(a.split("-")[1])).map(d=>join(b,d,"chrome-win64","chrome.exe")).filter(p=>existsSync(p));}
let browser;for(const p of [null,...cached()]){try{browser=await chromium.launch(p?{executablePath:p}:{});break;}catch{}}

const Q = {
  id: "probe-q", topicId: "t1", topicTitle: "简答题专项", kind: "简答",
  groupId: "g1", groupTitle: "计算机基础知识",
  title: "简述计算机的发展阶段及其划分依据",
  keyPoints: ["按电子元器件划分四个阶段", "说明每个阶段的时间", "说明主要特征"],
  answer: "电子管、晶体管、集成电路、大规模集成电路四个阶段。",
  source: "ai", rationale: "覆盖四册", createdAt: Date.now(),
};
const GRADE = {
  score: 85, verdict: "答得不错，漏了一个阶段的特征",
  points: [
    { point: "按电子元器件划分四个阶段", status: "hit", comment: "完整" },
    { point: "说明每个阶段的时间", status: "partial", comment: "只说了两个" },
    { point: "说明主要特征", status: "miss" },
  ],
  missed: ["说明主要特征"], suggest: "按四个阶段逐一写清时间与特征。",
};
const INDEX = { ok: true, data: { topics: [
  { id: "t1", title: "简答题专项", questionCount: 54, groupCount: 9, status: "ready" },
  { id: "t2", title: "计算题专项", questionCount: 50, groupCount: 8, status: "ready" },
  { id: "t3", title: "设计题专项", questionCount: 25, groupCount: 5, status: "ready" },
  { id: "t4", title: "综合题专项", questionCount: 26, groupCount: 6, status: "ready" },
]}};
const DETAIL = { ok: true, data: {
  title: "简答题专项",
  groups: [
    { id: "g1", title: "计算机基础知识", weight: "10%", range: "1.1", order: 1, method: ["记发展阶段的划分依据"] },
    { id: "g2", title: "计算机网络基础", weight: "12%", range: "1.2", order: 2, method: ["TCP/IP 层次"] },
  ],
  questions: [
    { id: "q1", no: 1, g: "g1", page: 3, title: "简述计算机的发展阶段的依据及内容", lines: ["四个阶段", "按元器件划分"], answer: "略" },
    { id: "q2", no: 2, g: "g1", page: 4, title: "简述计算机的特点", lines: ["运算快", "存储大"], answer: "略" },
  ],
}};
const SHARED = { ok: true, data: { enabled: false, daily: {}, generated: [] } };

const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
await page.route("**/api/**", async (route) => {
  const url = route.request().url();
  const method = route.request().method();
  let body = { ok: true, data: {} };
  if (url.includes("/api/daily")) body = { ok: true, data: Q };
  else if (url.includes("/api/quiz")) body = { ok: true, data: { questions: [{ ...Q, id: "qz1" }, { ...Q, id: "qz2" }] } };
  else if (url.includes("/api/grade")) body = { ok: true, data: GRADE };
  else if (url.includes("/api/topics/index")) body = INDEX;
  else if (url.includes("/api/topics/")) body = DETAIL;
  else if (url.includes("/api/shared/state")) body = SHARED;
  else if (url.includes("/api/shared/generated") && method === "DELETE") body = { ok: true, data: {} };
  else if (url.includes("/api/health")) body = { ok: true, data: { configured: true, hasServerKey: true, overridden: false } };
  await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(body) });
});

async function audit(name) {
  await page.waitForTimeout(400);
  const info = await page.evaluate(() => {
    const de = document.documentElement;
    const overflow = de.scrollWidth > de.clientWidth;
    const culprits = [];
    document.querySelectorAll("*").forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.right > de.clientWidth + 1 && r.width > 0 && getComputedStyle(el).position !== "fixed") {
        culprits.push(`${el.tagName}.${(el.className||"").toString().slice(0,50)} right=${Math.round(r.right)}`);
      }
    });
    return { scrollWidth: de.scrollWidth, clientWidth: de.clientWidth, overflow, culprits: culprits.slice(0, 8) };
  });
  console.log(`\n[${name}] scroll=${info.scrollWidth}/${info.clientWidth} overflow=${info.overflow}`);
  if (info.culprits.length) console.log("  culprits:", info.culprits.join(" | "));
}

const routes = [
  ["daily", "/"],
  ["exam", "/exam"],
  ["quiz", "/quiz"],
  ["library", "/library"],
  ["history", "/history"],
];
for (const [name, path] of routes) {
  await page.goto("http://127.0.0.1:5174" + path, { waitUntil: "networkidle" });
  await audit(name);
  await page.screenshot({ path: `build/mob-${name}.png`, fullPage: true });
}

// 测验页：选册 → 勾题 → 作答后评分，检查输入态与评分态
await page.goto("http://127.0.0.1:5174/exam", { waitUntil: "networkidle" });
await page.waitForSelector("text=① 选册");
await page.click("text=简答题专项");
await page.waitForSelector("text=③ 勾要答的原书题");
await page.locator('li > button[aria-pressed]').nth(0).click();
await audit("exam-filled");
await page.screenshot({ path: "build/mob-exam-filled.png", fullPage: true });
await page.locator("textarea").first().fill("按电子元器件划分为电子管、晶体管、集成电路、大规模集成电路四个阶段。");
await page.click("text=提交评分");
await page.waitForSelector("text=下次这样答更稳");
await audit("exam-graded");
await page.screenshot({ path: "build/mob-exam-graded.png", fullPage: true });

await browser.close();
console.log("\nprobe done");
