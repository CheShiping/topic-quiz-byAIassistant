import { chromium } from "playwright";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { homedir } from "node:os";
function cached(){const b=join(process.env.LOCALAPPDATA||join(homedir(),"AppData","Local"),"ms-playwright");if(!existsSync(b))return[];return readdirSync(b).filter(d=>/^chromium-\d+$/.test(d)).sort((a,c)=>Number(c.split("-")[1])-Number(a.split("-")[1])).map(d=>join(b,d,"chrome-win64","chrome.exe")).filter(p=>existsSync(p));}
let browser;for(const p of [null,...cached()]){try{browser=await chromium.launch(p?{executablePath:p}:{});break;}catch{}}
const page=await browser.newPage({viewport:{width:1280,height:900}});
await page.goto("http://127.0.0.1:4173/",{waitUntil:"networkidle"});
await page.waitForSelector("text=\u6a21\u578b\u5df2\u5c31\u7eea",{timeout:60000});
const badge = (await page.locator("header").first().textContent()).replace(/\s+/g," ");
console.log("\u9876\u680f\u6587\u6848:", badge.trim());
console.log("\u9876\u680f\u662f\u5426\u542b\u5730\u5740\u6216\u6a21\u578b\u540d:", /ai-gw|juanji|luna|gpt-/.test(badge));
await page.click("text=\u6a21\u578b\u5df2\u5c31\u7eea");
await page.waitForSelector("#p-baseUrl",{timeout:10000});
await page.waitForTimeout(700);
const sheet = (await page.locator("[data-slot=sheet-content]").textContent()).replace(/\s+/g," ");
console.log("\u62bd\u5c49\u6587\u6848:", sheet.trim());
console.log("\u62bd\u5c49\u662f\u5426\u542b\u5730\u5740\u6216\u6a21\u578b\u540d:", /ai-gw|juanji|luna|gpt-/.test(sheet));
await page.screenshot({path:"build/shot-sheet-clean.png",fullPage:false});
await browser.close();
