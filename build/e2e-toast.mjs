import { chromium } from "playwright";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { homedir } from "node:os";
function cached(){const b=join(process.env.LOCALAPPDATA||join(homedir(),"AppData","Local"),"ms-playwright");if(!existsSync(b))return[];return readdirSync(b).filter(d=>/^chromium-\d+$/.test(d)).sort((a,c)=>Number(c.split("-")[1])-Number(a.split("-")[1])).map(d=>join(b,d,"chrome-win64","chrome.exe")).filter(p=>existsSync(p));}
let browser;for(const p of [null,...cached()]){try{browser=await chromium.launch(p?{executablePath:p}:{});break;}catch{}}
const page=await browser.newPage({viewport:{width:1280,height:900}});
// 让 /api/quiz 返回 502
await page.route("**/api/quiz", route => route.fulfill({status:502, contentType:"application/json", body: JSON.stringify({ok:false,error:"请求失败（502）",hint:"模型服务暂时不可用，稍后重试"})}));
await page.goto("http://127.0.0.1:4173/quiz",{waitUntil:"networkidle"});
await page.waitForSelector("text=选专题册",{timeout:20000});
await page.click("text=简答题专项");
await page.waitForTimeout(600);
await page.locator('button[aria-pressed]:has-text("计算机软硬件基础")').first().click();
await page.waitForTimeout(300);
await page.locator("button:has-text('出题')").first().click();
await page.waitForSelector("[data-sonner-toast]",{timeout:15000});
const toast = await page.locator("[data-sonner-toast]").first().textContent();
console.log("弹出的提示:", toast.trim().replace(/\s+/g," "));
await page.locator("[data-sonner-toast]").first().screenshot({path:"build/shot-toast.png"});
console.log("toast 位置:", await page.locator("[data-sonner-toast]").first().boundingBox());
await browser.close();
