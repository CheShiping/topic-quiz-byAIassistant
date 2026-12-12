import { chromium } from "playwright";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { homedir } from "node:os";
function cached(){const b=join(process.env.LOCALAPPDATA||join(homedir(),"AppData","Local"),"ms-playwright");if(!existsSync(b))return[];return readdirSync(b).filter(d=>/^chromium-\d+$/.test(d)).sort((a,c)=>Number(c.split("-")[1])-Number(a.split("-")[1])).map(d=>join(b,d,"chrome-win64","chrome.exe")).filter(p=>existsSync(p));}
let browser;for(const p of [null,...cached()]){try{browser=await chromium.launch(p?{executablePath:p}:{});break;}catch{}}
const page=await browser.newPage({viewport:{width:1280,height:900}});
const errs=[]; page.on("pageerror",e=>errs.push(e.message));
await page.goto("http://127.0.0.1:4173/",{waitUntil:"networkidle"});
await page.waitForSelector("text=\u6a21\u578b\u5df2\u5c31\u7eea",{timeout:60000});
await page.click("text=\u6a21\u578b\u5df2\u5c31\u7eea");
await page.waitForSelector("#p-baseUrl",{timeout:10000});
await page.click("button:has-text('\u6d4b\u8bd5\u8fde\u63a5')");
await page.waitForSelector("[data-sonner-toast]",{timeout:20000});
await page.waitForTimeout(500);
const t=(await page.locator("[data-sonner-toast]").first().textContent()).trim().replace(/\s+/g," ");
console.log("toast \u5185\u5bb9:", t);
console.log("\u662f\u5426\u542b\u5730\u5740:", /ai-gw|juanji|http/.test(t));
console.log("\u662f\u5426\u542b\u6a21\u578b\u540d:", /luna|gpt-/.test(t));
await page.locator("[data-sonner-toast]").first().screenshot({path:"build/shot-toast-ok.png"});
await browser.close();
console.log(errs.length?"ERR: "+errs.slice(0,3).join(" | "):"\u65e0\u63a7\u5236\u53f0\u9519\u8bef");
