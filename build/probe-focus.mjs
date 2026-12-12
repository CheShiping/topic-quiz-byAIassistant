import { chromium } from "playwright";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { homedir } from "node:os";
function cached(){const b=join(process.env.LOCALAPPDATA||join(homedir(),"AppData","Local"),"ms-playwright");if(!existsSync(b))return[];return readdirSync(b).filter(d=>/^chromium-\d+$/.test(d)).sort((a,c)=>Number(c.split("-")[1])-Number(a.split("-")[1])).map(d=>join(b,d,"chrome-win64","chrome.exe")).filter(p=>existsSync(p));}
let browser;for(const p of [null,...cached()]){try{browser=await chromium.launch(p?{executablePath:p}:{});break;}catch{}}
const page=await browser.newPage({viewport:{width:1280,height:900}});
const snap = () => page.evaluate(()=>{
  const el=document.activeElement;
  const cs=getComputedStyle(el);
  return {tag:el.tagName, cls:el.className.slice(0,90), outline:cs.outline, border:cs.borderColor, shadow:cs.boxShadow.slice(0,60), transition:cs.transitionProperty+" / "+cs.transitionDuration};
});
await page.goto("http://127.0.0.1:4173/",{waitUntil:"networkidle"});
await page.waitForSelector("textarea",{timeout:120000});
await page.click("textarea");
await page.waitForTimeout(300);
console.log("TEXTAREA 聚焦:", JSON.stringify(await snap(),null,1));
await page.goto("http://127.0.0.1:4173/settings",{waitUntil:"networkidle"});
await page.waitForSelector("#baseUrl",{timeout:20000});
await page.click("#baseUrl");
await page.waitForTimeout(300);
console.log("INPUT 聚焦:", JSON.stringify(await snap(),null,1));
await browser.close();
