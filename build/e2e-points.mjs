import { chromium } from "playwright";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { homedir } from "node:os";
function cached(){const b=join(process.env.LOCALAPPDATA||join(homedir(),"AppData","Local"),"ms-playwright");if(!existsSync(b))return[];return readdirSync(b).filter(d=>/^chromium-\d+$/.test(d)).sort((a,c)=>Number(c.split("-")[1])-Number(a.split("-")[1])).map(d=>join(b,d,"chrome-win64","chrome.exe")).filter(p=>existsSync(p));}
let browser;for(const p of [null,...cached()]){try{browser=await chromium.launch(p?{executablePath:p}:{});break;}catch{}}
const page=await browser.newPage({viewport:{width:1280,height:900}});
const errs=[]; page.on("pageerror",e=>errs.push("pageerror: "+e.message));
page.on("console",m=>{if(m.type()==="error")errs.push("console: "+m.text());});

// 1) 快速测验：选册 → 勾考点 → 出题
await page.goto("http://127.0.0.1:4173/quiz",{waitUntil:"networkidle"});
await page.waitForSelector("text=选专题册",{timeout:15000});
await page.click("text=计算题专项");
await page.waitForSelector("text=勾要练的考点",{timeout:15000});
await page.click("text=进制转换");
await page.waitForTimeout(300);
await page.screenshot({path:"build/shot-points-pick.png",fullPage:true});
const t0=Date.now();
await page.click("text=在选中的");
await page.waitForSelector("text=第 1 题",{timeout:120000});
console.log("出题耗时",((Date.now()-t0)/1000).toFixed(1),"秒");
const badges = await page.locator("text=进制转换").count();
console.log("题卡上的考点标签数量:", badges);
await page.screenshot({path:"build/shot-points-quiz.png",fullPage:true});

// 2) 专题库：插图
await page.click("text=专题库");
await page.waitForSelector("text=简答题专项",{timeout:10000});
await page.click("text=简答题专项");
await page.waitForTimeout(900);
await page.click("text=查看本节要点题");
await page.waitForTimeout(900);
const imgs = await page.locator('img[src*="/figures/"]').count();
console.log("专题库里加载到的插图数:", imgs);
await page.screenshot({path:"build/shot-library-figs.png",fullPage:true});
console.log(errs.length?`错误: ${errs.slice(0,4).join(" | ")}`:"无控制台错误");
await browser.close();
