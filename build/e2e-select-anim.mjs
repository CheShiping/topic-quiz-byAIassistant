import { chromium } from "playwright";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { homedir } from "node:os";
function cached(){const b=join(process.env.LOCALAPPDATA||join(homedir(),"AppData","Local"),"ms-playwright");if(!existsSync(b))return[];return readdirSync(b).filter(d=>/^chromium-\d+$/.test(d)).sort((a,c)=>Number(c.split("-")[1])-Number(a.split("-")[1])).map(d=>join(b,d,"chrome-win64","chrome.exe")).filter(p=>existsSync(p));}
let browser;for(const p of [null,...cached()]){try{browser=await chromium.launch(p?{executablePath:p}:{});break;}catch{}}
const page=await browser.newPage({viewport:{width:1280,height:900}});
await page.goto("http://127.0.0.1:4173/quiz",{waitUntil:"networkidle"});
await page.waitForSelector("text=\u9009\u4e13\u9898\u518c",{timeout:30000});
await page.click("text=\u8ba1\u7b97\u9898\u4e13\u9879");
await page.waitForTimeout(700);
await page.click('button[aria-label="\u96be\u5ea6"]');
await page.waitForSelector('[role="option"]',{timeout:10000});
const anim = await page.evaluate(()=>{
  const el=document.querySelector('[role="listbox"]')||document.querySelector('[data-slot="select-content"]');
  if(!el) return null;
  const cs=getComputedStyle(el);
  return {anim: cs.animationName, dur: cs.animationDuration, transform: cs.transform};
});
console.log("\u4e0b\u62c9\u5f39\u5c42\u52a8\u6548:", JSON.stringify(anim));
await page.waitForTimeout(400);
await page.screenshot({path:"build/shot-select-anim.png"});
await browser.close();
