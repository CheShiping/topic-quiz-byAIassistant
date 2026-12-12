import { chromium } from "playwright";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { homedir } from "node:os";
function cached(){const b=join(process.env.LOCALAPPDATA||join(homedir(),"AppData","Local"),"ms-playwright");if(!existsSync(b))return[];return readdirSync(b).filter(d=>/^chromium-\d+$/.test(d)).sort((a,c)=>Number(c.split("-")[1])-Number(a.split("-")[1])).map(d=>join(b,d,"chrome-win64","chrome.exe")).filter(p=>existsSync(p));}
let browser;for(const p of [null,...cached()]){try{browser=await chromium.launch(p?{executablePath:p}:{});break;}catch{}}
const page=await browser.newPage({viewport:{width:1280,height:900}});
await page.goto("http://127.0.0.1:4173/",{waitUntil:"networkidle"});
await page.waitForSelector("h1",{timeout:20000});
const c=await page.evaluate(()=>{
  const card=document.querySelector('[data-slot="card"]');
  const cs=getComputedStyle(document.documentElement);
  return {
    body: getComputedStyle(document.body).backgroundColor,
    canvasVar: cs.getPropertyValue("--canvas").trim(),
    cardVar: cs.getPropertyValue("--card").trim(),
    cardBg: card?getComputedStyle(card).backgroundColor:null,
    surfaceSoft: cs.getPropertyValue("--surface-soft").trim(),
  };
});
console.log(JSON.stringify(c,null,1));
await browser.close();
