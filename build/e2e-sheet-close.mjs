import { chromium } from "playwright";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { homedir } from "node:os";
function cached(){const b=join(process.env.LOCALAPPDATA||join(homedir(),"AppData","Local"),"ms-playwright");if(!existsSync(b))return[];return readdirSync(b).filter(d=>/^chromium-\d+$/.test(d)).sort((a,c)=>Number(c.split("-")[1])-Number(a.split("-")[1])).map(d=>join(b,d,"chrome-win64","chrome.exe")).filter(p=>existsSync(p));}
let browser;for(const p of [null,...cached()]){try{browser=await chromium.launch(p?{executablePath:p}:{});break;}catch{}}
const page=await browser.newPage({viewport:{width:1280,height:900}});
await page.goto("http://127.0.0.1:4173/",{waitUntil:"networkidle"});
await page.waitForSelector("text=\u6a21\u578b\u5df2\u5c31\u7eea",{timeout:60000});
await page.click("text=\u6a21\u578b\u5df2\u5c31\u7eea");
await page.waitForSelector("[data-slot=sheet-content]",{timeout:10000});
await page.waitForTimeout(600);
await page.keyboard.press("Escape");
await page.waitForTimeout(120);
const closing = await page.evaluate(()=>{
  const el=document.querySelector("[data-slot=sheet-content]");
  if(!el) return null;
  const cs=getComputedStyle(el);
  return {anim: cs.animationName, dur: cs.animationDuration, transform: cs.transform};
});
console.log("\u5173\u95ed\u4e2d:", JSON.stringify(closing));
await page.waitForTimeout(600);
const gone = await page.evaluate(()=>document.querySelector("[data-slot=sheet-content]")===null);
console.log("\u5173\u95ed\u540e\u5df2\u79fb\u9664:", gone);
await browser.close();
