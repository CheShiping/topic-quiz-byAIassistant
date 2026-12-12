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
await page.waitForSelector("text=选专题册",{timeout:15000});
await page.click("text=计算题专项");
await page.waitForSelector("text=勾要练的考点",{timeout:10000});
// 打开难度下拉
await page.click('button[aria-label="难度"]');
await page.waitForSelector('[role="option"]',{timeout:10000});
await page.screenshot({path:"build/shot-select-open.png"});
console.log("下拉选项数:", await page.locator('[role="option"]').count());
await page.click('[role="option"]:has-text("较难")');
await page.waitForTimeout(400);
const txt = await page.textContent('button[aria-label="难度"]');
console.log("选中后显示:", txt.trim());
// 确认没有原生 select 残留
console.log("原生 select 数量:", await page.locator("select").count());
await page.screenshot({path:"build/shot-select-closed.png",fullPage:true});
console.log(errs.length?`错误: ${errs.slice(0,4).join(" | ")}`:"无控制台错误");
await browser.close();
