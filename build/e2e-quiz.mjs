import { chromium } from "playwright";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { homedir } from "node:os";
function cached(){const b=join(process.env.LOCALAPPDATA||join(homedir(),"AppData","Local"),"ms-playwright");if(!existsSync(b))return[];return readdirSync(b).filter(d=>/^chromium-\d+$/.test(d)).sort((a,c)=>Number(c.split("-")[1])-Number(a.split("-")[1])).map(d=>join(b,d,"chrome-win64","chrome.exe")).filter(p=>existsSync(p));}
let browser;for(const p of [null,...cached()]){try{browser=await chromium.launch(p?{executablePath:p}:{});break;}catch{}}
const page=await browser.newPage({viewport:{width:1280,height:900}});
const errs=[]; page.on("pageerror",e=>errs.push("pageerror: "+e.message));
page.on("console",m=>{if(m.type()==="error")errs.push("console: "+m.text());});
await page.goto("http://127.0.0.1:4173/quiz",{waitUntil:"networkidle"});
await page.waitForSelector("text=开始组卷",{timeout:15000});
const t0=Date.now();
await page.click("text=开始组卷");
await page.waitForSelector("text=第 1 题",{timeout:120000});
console.log("组卷耗时", ((Date.now()-t0)/1000).toFixed(1), "秒");
await page.screenshot({path:"build/shot-quiz-real.png",fullPage:true});
// 答第一题并评分
await page.locator("textarea").first().fill("我用二分查找：先取中点 M=Int((L+R)/2)，比较 a[M] 与目标值 50，相等即找到，否则按大小调整 L 或 R，直到 L>R 说明不存在。");
await page.click("text=提交评分");
await page.waitForSelector("text=下次这样答更稳",{timeout:120000});
await page.waitForTimeout(500);
await page.screenshot({path:"build/shot-quiz-grade-real.png",fullPage:true});
console.log(errs.length?`错误: ${errs.slice(0,4).join(" | ")}`:"无控制台错误");
await browser.close();
