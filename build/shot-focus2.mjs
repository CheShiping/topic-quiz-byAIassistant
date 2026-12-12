import { chromium } from "playwright";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { homedir } from "node:os";
function cached(){const b=join(process.env.LOCALAPPDATA||join(homedir(),"AppData","Local"),"ms-playwright");if(!existsSync(b))return[];return readdirSync(b).filter(d=>/^chromium-\d+$/.test(d)).sort((a,c)=>Number(c.split("-")[1])-Number(a.split("-")[1])).map(d=>join(b,d,"chrome-win64","chrome.exe")).filter(p=>existsSync(p));}
let browser;for(const p of [null,...cached()]){try{browser=await chromium.launch(p?{executablePath:p}:{});break;}catch{}}
const page=await browser.newPage({viewport:{width:1280,height:900}});
await page.goto("http://127.0.0.1:4173/exam",{waitUntil:"networkidle"});
await page.waitForSelector("text=③ 勾要答的原书题",{timeout:30000});
await page.click("text=简答题专项");
await page.waitForTimeout(800);
await page.locator('li > button[aria-pressed]').first().click();
await page.waitForSelector("textarea",{timeout:30000});
await page.click("textarea");
await page.waitForTimeout(400);
await page.locator("textarea").first().screenshot({path:"build/shot-focus-textarea.png"});
await page.goto("http://127.0.0.1:4173/settings",{waitUntil:"networkidle"});
await page.waitForSelector("#baseUrl",{timeout:20000});
await page.click("#baseUrl");
await page.waitForTimeout(400);
await page.locator("#baseUrl").screenshot({path:"build/shot-focus-input.png"});
await page.screenshot({path:"build/shot-settings-page.png",fullPage:true});
await browser.close();
console.log("ok");
