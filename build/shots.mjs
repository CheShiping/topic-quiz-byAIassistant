import { chromium } from "playwright";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { homedir } from "node:os";
const BASE = "http://127.0.0.1:4173";
function cached(){const b=join(process.env.LOCALAPPDATA||join(homedir(),"AppData","Local"),"ms-playwright");if(!existsSync(b))return[];return readdirSync(b).filter(d=>/^chromium-\d+$/.test(d)).sort((a,c)=>Number(c.split("-")[1])-Number(a.split("-")[1])).map(d=>join(b,d,"chrome-win64","chrome.exe")).filter(p=>existsSync(p));}
let browser;for(const p of [null,...cached()]){try{browser=await chromium.launch(p?{executablePath:p}:{});break;}catch{}}
const page=await browser.newPage({viewport:{width:1280,height:900}});
const errs=[]; page.on("pageerror",e=>errs.push(e.message)); page.on("console",m=>{if(m.type()==="error")errs.push(m.text());});

await page.goto(BASE,{waitUntil:"networkidle"});
await page.waitForSelector("text=今日一题",{timeout:20000});
await page.waitForSelector("text=简述计算机的特点",{timeout:20000});
await page.screenshot({path:"build/shot-daily.png",fullPage:true});

await page.fill("textarea","计算机的特点：运算速度快、计算精度高、有记忆和逻辑判断功能、能自动运行。");
await page.click("text=提交评分");
await page.waitForSelector("text=分",{timeout:20000});
await page.waitForTimeout(400);
await page.screenshot({path:"build/shot-grade.png",fullPage:true});

await page.click("text=快速测验");
await page.waitForSelector("text=开始组卷",{timeout:10000});
await page.screenshot({path:"build/shot-quiz-setup.png",fullPage:true});

await page.click("text=开始组卷");
await page.waitForSelector("text=第 1 题",{timeout:20000});
await page.screenshot({path:"build/shot-quiz.png",fullPage:true});

await page.click("text=专题库");
await page.waitForSelector("text=简答题专项",{timeout:10000});
await page.click("text=简答题专项");
await page.waitForTimeout(600);
await page.screenshot({path:"build/shot-library.png",fullPage:true});

await page.click("text=AI 设置");
await page.waitForSelector("text=Base URL",{timeout:10000});
await page.screenshot({path:"build/shot-settings.png",fullPage:true});

// 移动端
const m=await browser.newPage({viewport:{width:390,height:844}});
await m.goto(BASE,{waitUntil:"networkidle"});
await m.waitForSelector("h1:has-text('今日一题')",{timeout:20000});
await m.waitForTimeout(600);
await m.screenshot({path:"build/shot-mobile.png",fullPage:true});

await browser.close();
console.log(errs.length?`错误: ${errs.slice(0,5).join(" | ")}`:"无控制台错误");
