import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { homedir } from "node:os";
function cached(){const b=join(process.env.LOCALAPPDATA||join(homedir(),"AppData","Local"),"ms-playwright");if(!existsSync(b))return[];return readdirSync(b).filter(d=>/^chromium-\d+$/.test(d)).sort((a,c)=>Number(c.split("-")[1])-Number(a.split("-")[1])).map(d=>join(b,d,"chrome-win64","chrome.exe")).filter(p=>existsSync(p));}
let browser;for(const p of [null,...cached()]){try{browser=await chromium.launch(p?{executablePath:p}:{});break;}catch{}}

const Q = {
  id: "voice-q", topicId: "t1", topicTitle: "简答题专项", kind: "简答",
  groupId: "g1", groupTitle: "计算机基础知识",
  title: "简述计算机的发展阶段及其划分依据",
  keyPoints: ["按电子元器件划分四个阶段", "说明每个阶段的时间"],
  answer: "略", source: "ai", createdAt: Date.now(),
};
const SHARED = { ok: true, data: { enabled: false, daily: {}, generated: [] } };

async function newPage({ speech }) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errs = [];
  page.on("pageerror", (e) => errs.push("pageerror: " + e.message));
  page.on("console", (m) => { if (m.type() === "error") errs.push("console: " + m.text()); });
  await page.route("**/api/**", async (route) => {
    const url = route.request().url();
    let body = { ok: true, data: {} };
    if (url.includes("/api/daily")) body = { ok: true, data: Q };
    else if (url.includes("/api/shared/state")) body = SHARED;
    else if (url.includes("/api/health")) body = { ok: true, data: { configured: true, hasServerKey: true, overridden: false } };
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(body) });
  });
  if (speech) {
    // 注入一个假的 SpeechRecognition：start 后回调最终 + 临时结果
    await page.addInitScript(() => {
      class FakeRecognition {
        constructor() { this.lang = ""; this.continuous = false; this.interimResults = false; this.maxAlternatives = 1; }
        start() {
          setTimeout(() => {
            const r1 = { isFinal: true, 0: { transcript: "计算机发展分为四个阶段" } };
            this.onresult?.({ resultIndex: 0, results: [r1] });
            setTimeout(() => {
              const r2 = { isFinal: false, 0: { transcript: "按元器件划分" } };
              this.onresult?.({ resultIndex: 0, results: [r1, r2] });
            }, 50);
          }, 30);
        }
        stop() { this.onend?.(); }
        abort() { this.onend?.(); }
      }
      window.SpeechRecognition = FakeRecognition;
      window.webkitSpeechRecognition = FakeRecognition;
    });
  } else {
    await page.addInitScript(() => {
      delete window.SpeechRecognition;
      delete window.webkitSpeechRecognition;
    });
  }
  await page.goto("http://127.0.0.1:5174/", { waitUntil: "networkidle" });
  await page.waitForSelector("textarea");
  return { page, errs };
}

// 场景 A：支持语音输入
{
  const { page, errs } = await newPage({ speech: true });
  const mic = page.getByRole("button", { name: "语音输入" });
  console.log("[支持] 麦克风按钮数:", await mic.count());
  await mic.first().click();
  await page.waitForTimeout(200);
  const val = await page.locator("textarea").first().inputValue();
  console.log("[支持] 识别后输入值:", JSON.stringify(val));
  const stopBtn = page.getByRole("button", { name: "停止语音输入" });
  console.log("[支持] 录音中停止按钮可见:", await stopBtn.first().isVisible());
  await stopBtn.first().click();
  console.log("[支持] 错误数:", errs.length ? errs.slice(0, 3).join(" | ") : "无");
  await page.close();
}

// 场景 B：不支持语音输入
{
  const { page } = await newPage({ speech: false });
  const mic = page.getByRole("button", { name: "语音输入" });
  const disabled = await mic.first().isDisabled();
  console.log("[不支持] 麦克风按钮 disabled:", disabled);
  await page.close();
}

await browser.close();
console.log("voice e2e done");
