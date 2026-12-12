import { chromium } from "playwright";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { homedir } from "node:os";
function cached(){const b=join(process.env.LOCALAPPDATA||join(homedir(),"AppData","Local"),"ms-playwright");if(!existsSync(b))return[];return readdirSync(b).filter(d=>/^chromium-\d+$/.test(d)).sort((a,c)=>Number(c.split("-")[1])-Number(a.split("-")[1])).map(d=>join(b,d,"chrome-win64","chrome.exe")).filter(p=>existsSync(p));}
let browser;for(const p of [null,...cached()]){try{browser=await chromium.launch(p?{executablePath:p}:{});break;}catch{}}
const ctx=await browser.newContext({viewport:{width:1280,height:900}});
const page=await ctx.newPage();
const errs=[]; page.on("pageerror",e=>errs.push("pageerror: "+e.message));
page.on("console",m=>{if(m.type()==="error")errs.push("console: "+m.text());});

// 1) 快速测验出一题（真实模型）
await page.goto("http://127.0.0.1:4173/quiz",{waitUntil:"networkidle"});
await page.waitForSelector("text=选专题册",{timeout:20000});
await page.click("text=简答题专项");
await page.waitForSelector("text=勾要练的考点",{timeout:20000});
await page.click("text=计算机软硬件基础");
await page.waitForTimeout(300);
await page.click("text=在选中的");
await page.waitForSelector("text=第 1 题",{timeout:120000});
console.log("出题完成");

// 2) 刷新后去出题记录，看是否还在
await page.goto("http://127.0.0.1:4173/history",{waitUntil:"networkidle"});
await page.waitForSelector("text=出题记录",{timeout:20000});
const before = await page.locator("ol > li").count();
console.log("刷新后记录条数:", before);
await page.screenshot({path:"build/shot-history.png",fullPage:true});

// 3) 专题测验答一题，也应进记录
await page.goto("http://127.0.0.1:4173/exam",{waitUntil:"networkidle"});
await page.click("text=简答题专项");
await page.waitForTimeout(900);
await page.locator('li > button[aria-pressed]').first().click();
await page.locator("textarea").first().fill("测试作答");
await page.click("text=提交评分");
await page.waitForSelector("text=下次这样答更稳",{timeout:120000});
await page.goto("http://127.0.0.1:4173/history",{waitUntil:"networkidle"});
await page.waitForTimeout(600);
const after = await page.locator("ol > li").count();
console.log("答完原书题后记录条数:", after);
console.log("来源标记:", await page.locator("text=原书题").count(), "个原书题 /", await page.locator("text=AI 出").count(), "个 AI 题");
await page.screenshot({path:"build/shot-history2.png",fullPage:true});
console.log(errs.length?`错误: ${errs.slice(0,4).join(" | ")}`:"无控制台错误");
await browser.close();
