import { chromium } from "playwright";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { homedir } from "node:os";
function cached(){const b=join(process.env.LOCALAPPDATA||join(homedir(),"AppData","Local"),"ms-playwright");if(!existsSync(b))return[];return readdirSync(b).filter(d=>/^chromium-\d+$/.test(d)).sort((a,c)=>Number(c.split("-")[1])-Number(a.split("-")[1])).map(d=>join(b,d,"chrome-win64","chrome.exe")).filter(p=>existsSync(p));}
let browser;for(const p of [null,...cached()]){try{browser=await chromium.launch(p?{executablePath:p}:{});break;}catch{}}
const page=await browser.newPage({viewport:{width:1280,height:900}});
const errs=[]; page.on("pageerror",e=>errs.push("pageerror: "+e.message));
await page.goto("http://127.0.0.1:4173/",{waitUntil:"networkidle"});
await page.waitForSelector("text=模型已就绪",{timeout:60000});
console.log("导航里还有 AI 设置 吗:", await page.locator("a:has-text('AI 设置')").count());
await page.click("text=模型已就绪");
await page.waitForSelector("text=AI 设置",{timeout:10000});
await page.waitForTimeout(600);
await page.screenshot({path:"build/shot-sheet.png"});
console.log("抽屉里有 Base URL:", await page.locator("#p-baseUrl").count());
// 填一个值并保存
await page.fill("#p-model", "gpt-5.6-luna");
await page.click("button:has-text('保存')");
await page.waitForSelector("[data-sonner-toast]",{timeout:10000});
console.log("提示:", (await page.locator("[data-sonner-toast]").first().textContent()).trim());
await page.waitForTimeout(500);
console.log("保存后抽屉是否关闭:", await page.locator("#p-baseUrl").count() === 0 ? "已关闭" : "仍打开");
console.log(errs.length?`错误: ${errs.slice(0,3).join(" | ")}`:"无控制台错误");
await browser.close();
