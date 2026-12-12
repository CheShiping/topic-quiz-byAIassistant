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
const info = await page.evaluate(()=>{
  const el=document.querySelector("[data-slot=sheet-content]");
  const ov=document.querySelector("[data-slot=sheet-overlay]");
  const cs=getComputedStyle(el), os=getComputedStyle(ov);
  return {
    sheetAnim: cs.animationName + " / " + cs.animationDuration,
    sheetTransform: cs.transform,
    overlayAnim: os.animationName + " / " + os.animationDuration,
  };
});
console.log(JSON.stringify(info,null,1));
await page.waitForTimeout(700);
const after = await page.evaluate(()=>{
  const cs=getComputedStyle(document.querySelector("[data-slot=sheet-content]"));
  return {anim: cs.animationName, transform: cs.transform, opacity: cs.opacity};
});
console.log("动画结束后:", JSON.stringify(after));
await page.screenshot({path:"build/shot-sheet-anim.png"});
await browser.close();
